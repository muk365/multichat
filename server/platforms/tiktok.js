import crypto from 'node:crypto';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { store } from '../store.js';

function pickImageUrl(img) {
  if (!img) return '';
  if (typeof img === 'string') return img;
  return img.urlList?.[0] || img.url?.[0] || img.openWebUrl || '';
}

function extractAuthor(data) {
  const user = data?.user || data || {};
  const identity = data?.userIdentity || {};
  const uniqueId = user.displayId || user.uniqueId || data?.uniqueId || 'tiktok_viewer';
  const displayName = user.nickname || data?.nickname || uniqueId;
  const avatar =
    pickImageUrl(user.avatarThumb) ||
    pickImageUrl(user.avatarMedium) ||
    pickImageUrl(user.profilePicture) ||
    data?.profilePictureUrl ||
    '';

  const isBroadcaster = Boolean(identity.isAnchor);
  const isMod = Boolean(identity.isModeratorOfAnchor || user.isModerator || data?.isModerator);
  const isSub = Boolean(identity.isSubscriberOfAnchor || user.isSubscribe || user.isSubscriber || data?.isSubscriber);
  const isGifter = Boolean(identity.isGiftGiverOfAnchor);

  const badges = [];
  if (isBroadcaster) badges.push({ id: 'broadcaster', label: 'Host', color: '#FE2C55' });
  if (isMod) badges.push({ id: 'moderator', label: 'Moderator', color: '#25F4EE' });
  if (isSub) badges.push({ id: 'subscriber', label: 'Subscriber', color: '#FE2C55' });
  if (user.verified) badges.push({ id: 'verified', label: 'Verified', color: '#38bdf8' });
  if (isGifter) badges.push({ id: 'gifter', label: 'Gifter', color: '#f59e0b' });

  return {
    id: String(user.idStr || user.id || user.userId || data?.userId || uniqueId),
    username: uniqueId,
    displayName,
    color: isBroadcaster ? '#FE2C55' : isMod ? '#38bdf8' : '#25F4EE',
    avatar,
    badges,
    isBroadcaster,
    isMod,
    isSub,
  };
}

function buildChatSegments(text, emotes = []) {
  const segments = [];
  if (text) {
    segments.push({ type: 'text', text });
  }
  if (Array.isArray(emotes) && emotes.length > 0) {
    for (const item of emotes) {
      const em = item?.emote || item;
      const url = pickImageUrl(em?.image);
      if (url) {
        if (segments.length > 0) segments.push({ type: 'text', text: ' ' });
        segments.push({
          type: 'emote',
          name: em?.emoteId || 'emote',
          url,
          provider: 'tiktok',
        });
      }
    }
  }
  return segments;
}

export class TikTokConnector {
  constructor({ userId, onMessage, onStatus }) {
    this.userId = userId;
    this.onMessage = onMessage;
    this.onStatus = onStatus;

    this.connection = null;
    this.channel = '';
    this.roomId = null;
    this.status = 'disconnected';
    this.mode = 'none';
    this.viewerCount = null;
    this.error = null;
    this.intentionalClose = false;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
  }

  getStatus() {
    return {
      platform: 'tiktok',
      status: this.status,
      channel: this.channel,
      roomId: this.roomId,
      mode: this.mode,
      canSend: false,
      authenticatedAs: null,
      viewerCount: this.viewerCount,
      error: this.error,
    };
  }

  emitStatus() {
    this.onStatus(this.getStatus());
  }

  async connect(usernameInput) {
    this.disconnect(true);
    const cleaned = (usernameInput || '')
      .trim()
      .replace(/^@/, '')
      .replace(/^https?:\/\/(www\.)?tiktok\.com\/@/, '')
      .split('/')[0];

    if (!cleaned || !/^[a-zA-Z0-9._]{1,40}$/.test(cleaned)) {
      this.error = 'Enter a valid live TikTok @username (letters, numbers, ., _) to connect.';
      this.status = 'error';
      this.emitStatus();
      return;
    }

    this.channel = cleaned;
    this.error = null;
    this.intentionalClose = false;
    this.status = 'connecting';
    this.mode = 'live-webcast';
    store.setLastChannel(this.userId, 'tiktok', cleaned);
    this.emitStatus();

    const creds = store.getCredentials('tiktok');
    const options = {
      enableExtendedGiftInfo: false,
      fetchRoomInfoOnConnect: true,
    };
    if (creds.signApiKey) {
      options.signApiKey = creds.signApiKey;
    }

    const conn = new TikTokLiveConnection(cleaned, options);
    this.connection = conn;

    // 1. Standard Chat Messages (v2.5.0 protobuf uses `data.content` + `data.emotes`)
    conn.on(WebcastEvent.CHAT, (data) => {
      const content = (data.content ?? data.comment ?? '').trim();
      const segments = buildChatSegments(content, data.emotes);
      if (!content && segments.length === 0) return;

      const author = extractAuthor(data);
      this.onMessage({
        id: data.common?.msgId || `tt-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text: content || '[Emote]',
        segments,
        eventType: 'chat',
        highlights: {},
      });
    });

    // 2. Standalone Subscriber Emote Messages (`WebcastEmoteChatMessage`)
    conn.on(WebcastEvent.EMOTE, (data) => {
      const segments = buildChatSegments('', data.emoteList || data.emotes || []);
      if (segments.length === 0) return;

      const author = extractAuthor(data);
      this.onMessage({
        id: data.common?.msgId || `tt-em-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text: '[TikTok Emote]',
        segments,
        eventType: 'chat',
        highlights: {},
      });
    });

    // 3. Gifts (`WebcastGiftMessage` — v2.5.0 uses `data.gift`)
    conn.on(WebcastEvent.GIFT, (data) => {
      const gift = data.gift || data.giftDetails || {};
      const giftType = gift.type ?? data.giftType;
      // Wait for streak completion on combo/repeatable gifts
      if (giftType === 1 && !data.repeatEnd) return;

      const author = extractAuthor(data);
      author.color = '#FE2C55';
      const count = Number(data.repeatCount || data.comboCount || 1);
      const giftName = gift.name || gift.giftName || data.giftName || 'Gift';
      const unitDiamonds = Number(gift.diamondCount || data.diamondCount || 1);
      const diamonds = unitDiamonds * count;
      const giftIcon =
        pickImageUrl(gift.image) ||
        pickImageUrl(gift.icon) ||
        pickImageUrl(gift.giftImage) ||
        data.giftPictureUrl ||
        '';

      const text = `Sent ${count}x ${giftName} (${diamonds.toLocaleString()} diamonds)`;
      this.onMessage({
        id: data.common?.msgId || `tt-gift-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text,
        segments: [{ type: 'text', text }],
        eventType: 'gift',
        highlights: { monetized: true },
        eventData: {
          giftName,
          giftCount: count,
          giftIcon,
          amountValue: diamonds,
          amountDisplay: `${diamonds.toLocaleString()} 💎`,
        },
      });
    });

    // 4. Follows & Shares
    const emitSocial = (data, isFollow) => {
      const author = extractAuthor(data);
      const text = isFollow ? 'Followed the creator!' : 'Shared the LIVE stream!';
      this.onMessage({
        id: data.common?.msgId || `tt-soc-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text,
        segments: [{ type: 'text', text }],
        eventType: 'follow',
        highlights: {},
      });
    };

    conn.on(WebcastEvent.FOLLOW, (data) => emitSocial(data, true));
    conn.on(WebcastEvent.SHARE, (data) => emitSocial(data, false));

    // 5. Likes (`WebcastLikeMessage` uses `data.count`)
    conn.on(WebcastEvent.LIKE, (data) => {
      const author = extractAuthor(data);
      author.color = '#FE2C55';
      const likes = Number(data.count || data.likeCount || 1);
      const text = `Sent ${likes} like${likes > 1 ? 's' : ''} ❤️`;
      this.onMessage({
        id: data.common?.msgId || `tt-like-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text,
        segments: [{ type: 'text', text }],
        eventType: 'like',
        highlights: {},
      });
    });

    // 6. Member Joins
    conn.on(WebcastEvent.MEMBER, (data) => {
      const author = extractAuthor(data);
      author.color = '#a1a1aa';
      this.onMessage({
        id: data.common?.msgId || `tt-join-${crypto.randomUUID()}`,
        platform: 'tiktok',
        channel: this.channel,
        timestamp: Date.now(),
        author,
        text: 'Joined the LIVE',
        segments: [{ type: 'text', text: 'Joined the LIVE' }],
        eventType: 'join',
        highlights: {},
      });
    });

    // 7. Live Viewer Count (`WebcastRoomUserSeqMessage` uses `data.total`)
    conn.on(WebcastEvent.ROOM_USER, (data) => {
      const count = data.total ?? data.viewerCount;
      if (count != null && !Number.isNaN(Number(count))) {
        this.viewerCount = Number(count);
        this.emitStatus();
      }
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      if (this.connection !== conn || this.intentionalClose) return;
      if (this.reconnectAttempts < 5 && this.channel) {
        this.status = 'reconnecting';
        this.emitStatus();
        const delay = Math.min(30_000, 4000 * Math.pow(1.6, this.reconnectAttempts++));
        this.reconnectTimer = setTimeout(() => {
          if (!this.intentionalClose && this.channel) {
            this.connect(this.channel);
          }
        }, delay);
      } else {
        this.status = 'disconnected';
        this.emitStatus();
      }
    });

    conn.on(ControlEvent.ERROR, (err) => {
      if (this.connection === conn) {
        this.error = err?.info || err?.message || 'TikTok LIVE connection error';
        this.emitStatus();
      }
    });

    try {
      const state = await conn.connect();
      this.reconnectAttempts = 0;
      this.roomId = state.roomId || null;
      this.status = 'connected';
      this.error = null;
      this.emitStatus();
    } catch (err) {
      this.status = 'error';
      this.error =
        err?.message ||
        `Could not connect to @${cleaned} on TikTok LIVE. Make sure the creator is currently live.`;
      this.emitStatus();
    }
  }

  disconnect(silent = false) {
    this.intentionalClose = true;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    if (this.connection) {
      try {
        this.connection.disconnect();
      } catch {}
      this.connection = null;
    }
    this.roomId = null;
    this.status = 'disconnected';
    this.mode = 'none';
    this.viewerCount = null;
    if (!silent) this.emitStatus();
  }

  async sendMessage() {
    throw new Error(
      'TikTok does not provide a public Live Chat send API for third-party apps. Chat reading, gifts, follows, and likes work in real time.'
    );
  }
}
