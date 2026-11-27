import WebSocket from 'ws';
import crypto from 'node:crypto';
import { store } from '../store.js';
import { refreshTwitchToken } from '../auth.js';

const TWITCH_IRC_URL = 'wss://irc-ws.chat.twitch.tv:443';

const FALLBACK_COLORS = [
  '#FF6B6B', '#4ECDC4', '#A78BFA', '#F59E0B', '#38BDF8',
  '#34D399', '#F472B6', '#FB923C', '#818CF8', '#22D3EE',
];

const BADGE_LABELS = {
  broadcaster: 'Broadcaster',
  moderator: 'Moderator',
  vip: 'VIP',
  subscriber: 'Subscriber',
  founder: 'Founder',
  partner: 'Verified Partner',
  premium: 'Prime Gaming',
  turbo: 'Turbo',
  staff: 'Twitch Staff',
  admin: 'Admin',
  'artist-badge': 'Artist',
  'hype-train': 'Hype Train',
  'sub-gifter': 'Sub Gifter',
  bits: 'Bits Cheer',
  'predictions': 'Predictions',
};

function pickColor(seed) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length];
}

function unescapeTagValue(val) {
  if (!val) return '';
  return val
    .replace(/\\s/g, ' ')
    .replace(/\\:/g, ';')
    .replace(/\\r/g, '\r')
    .replace(/\\n/g, '\n')
    .replace(/\\\\/g, '\\');
}

function parseIRCLine(rawLine) {
  let line = rawLine.trim();
  if (!line) return null;

  const tags = {};
  if (line.startsWith('@')) {
    const spaceIdx = line.indexOf(' ');
    const tagStr = line.slice(1, spaceIdx);
    line = line.slice(spaceIdx + 1);
    for (const part of tagStr.split(';')) {
      const eq = part.indexOf('=');
      if (eq !== -1) {
        tags[part.slice(0, eq)] = unescapeTagValue(part.slice(eq + 1));
      }
    }
  }

  let prefix = '';
  if (line.startsWith(':')) {
    const spaceIdx = line.indexOf(' ');
    prefix = line.slice(1, spaceIdx);
    line = line.slice(spaceIdx + 1);
  }

  let trailing = '';
  const trailingIdx = line.indexOf(' :');
  if (trailingIdx !== -1) {
    trailing = line.slice(trailingIdx + 2);
    line = line.slice(0, trailingIdx);
  }

  const parts = line.split(' ').filter(Boolean);
  const command = parts[0] || '';
  const params = parts.slice(1);

  return { tags, prefix, command, params, trailing };
}

export class TwitchConnector {
  constructor({ userId, onMessage, onDelete, onStatus }) {
    this.userId = userId;
    this.onMessage = onMessage;
    this.onDelete = onDelete;
    this.onStatus = onStatus;

    this.ws = null;
    this.channel = '';
    this.broadcasterId = '';
    this.status = 'disconnected';
    this.mode = 'none'; // 'oauth' | 'readonly' | 'none'
    this.error = null;
    this.viewerCount = null;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.pingTimer = null;
    this.viewerTimer = null;
    this.intentionalClose = false;

    this.badgeMap = new Map(); // "setId/version" -> url
    this.thirdPartyEmotes = new Map(); // code -> { url, provider }
  }

  getStatus() {
    const acc = store.getAccount(this.userId, 'twitch');
    return {
      platform: 'twitch',
      status: this.status,
      channel: this.channel,
      mode: this.mode,
      canSend: Boolean(acc?.accessToken),
      authenticatedAs: acc?.displayName || null,
      viewerCount: this.viewerCount,
      error: this.error,
      thirdPartyEmoteCount: this.thirdPartyEmotes.size,
    };
  }

  emitStatus() {
    this.onStatus(this.getStatus());
  }

  async ensureValidToken() {
    let acc = store.getAccount(this.userId, 'twitch');
    if (!acc?.accessToken) return null;
    if (acc.expiresAt && acc.expiresAt < Date.now() + 60_000) {
      acc = (await refreshTwitchToken(this.userId)) || acc;
    }
    return acc;
  }

  async connect(channelInput) {
    this.disconnect(true);
    const acc = await this.ensureValidToken();
    const cleaned = (channelInput || acc?.username || '')
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .replace(/^https?:\/\/(www\.)?twitch\.tv\//, '')
      .split('/')[0];

    if (!cleaned || !/^[a-z0-9_]{1,32}$/.test(cleaned)) {
      this.error = 'Please enter a valid Twitch channel name (letters, numbers, underscore) or sign in with Twitch.';
      this.status = 'error';
      this.emitStatus();
      return;
    }

    this.channel = cleaned;
    this.broadcasterId = '';
    this.error = null;
    this.intentionalClose = false;
    this.status = 'connecting';
    this.mode = acc?.accessToken ? 'oauth' : 'readonly';
    store.setLastChannel(this.userId, 'twitch', cleaned);
    this.emitStatus();

    // Load Helix broadcaster info, badges, and third-party emotes in background
    this.loadChannelMetadata(cleaned, acc).catch(() => {});

    const ws = new WebSocket(TWITCH_IRC_URL);
    this.ws = ws;

    ws.on('open', () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership');
      if (acc?.accessToken && acc?.username) {
        ws.send(`PASS oauth:${acc.accessToken}`);
        ws.send(`NICK ${acc.username.toLowerCase()}`);
      } else {
        ws.send('PASS SCHMOOPIIE');
        ws.send(`NICK justinfan${Math.floor(10000 + Math.random() * 89999)}`);
      }
      ws.send(`JOIN #${this.channel}`);

      // Keepalive PING every 60s for 12h+ stream stability
      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.ws === ws && ws.readyState === WebSocket.OPEN) {
          ws.send('PING :tmi.twitch.tv');
        }
      }, 60_000);
    });

    ws.on('message', (buf) => {
      if (this.ws !== ws) return;
      const text = buf.toString('utf8');
      for (const raw of text.split('\r\n')) {
        if (!raw) continue;
        this.handleIRCLine(raw);
      }
    });

    ws.on('close', () => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer);
      if (this.intentionalClose) return;
      this.status = 'reconnecting';
      this.emitStatus();
      const delay = Math.min(30_000, 3000 * Math.pow(1.6, this.reconnectAttempts++));
      this.reconnectTimer = setTimeout(() => {
        if (!this.intentionalClose && this.channel) {
          this.connect(this.channel);
        }
      }, delay);
    });

    ws.on('error', (err) => {
      if (this.ws !== ws) return;
      this.error = err.message;
      this.status = 'error';
      this.emitStatus();
    });
  }

  disconnect(silent = false) {
    this.intentionalClose = true;
    clearTimeout(this.reconnectTimer);
    clearInterval(this.pingTimer);
    clearInterval(this.viewerTimer);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {}
      this.ws = null;
    }
    this.status = 'disconnected';
    this.mode = 'none';
    this.viewerCount = null;
    if (!silent) this.emitStatus();
  }

  async loadChannelMetadata(channelLogin, acc) {
    const creds = store.getCredentials('twitch');

    // 1. Resolve broadcaster ID & load Twitch global + channel badges if OAuth present
    if (acc?.accessToken && creds.clientId) {
      const headers = {
        Authorization: `Bearer ${acc.accessToken}`,
        'Client-Id': creds.clientId,
      };
      try {
        const userResp = await fetch(
          `https://api.twitch.tv/helix/users?login=${encodeURIComponent(channelLogin)}`,
          { headers }
        );
        const userJson = await userResp.json();
        const broadcaster = userJson.data?.[0];
        if (broadcaster?.id) {
          this.broadcasterId = broadcaster.id;
          // Fetch global + channel badges
          const [gBadges, cBadges] = await Promise.all([
            fetch('https://api.twitch.tv/helix/chat/badges/global', { headers }).then((r) => r.json()).catch(() => null),
            fetch(`https://api.twitch.tv/helix/chat/badges?broadcaster_id=${broadcaster.id}`, { headers })
              .then((r) => r.json())
              .catch(() => null),
          ]);
          for (const source of [gBadges, cBadges]) {
            for (const set of source?.data || []) {
              for (const ver of set.versions || []) {
                this.badgeMap.set(
                  `${set.set_id}/${ver.id}`,
                  ver.image_url_2x || ver.image_url_1x
                );
              }
            }
          }
          // Start live viewer polling
          this.pollStreamStats(channelLogin);
          clearInterval(this.viewerTimer);
          this.viewerTimer = setInterval(() => this.pollStreamStats(channelLogin), 45_000);
        }
      } catch {}
    }

    // 2. Load 7TV / BTTV / FFZ third-party emotes (works even without OAuth!)
    await this.loadThirdPartyEmotes(channelLogin, this.broadcasterId);
    this.emitStatus();
  }

  async pollStreamStats(channelLogin) {
    const acc = await this.ensureValidToken();
    const creds = store.getCredentials('twitch');
    if (!acc?.accessToken || !creds.clientId) return;
    try {
      const resp = await fetch(
        `https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(channelLogin)}`,
        {
          headers: {
            Authorization: `Bearer ${acc.accessToken}`,
            'Client-Id': creds.clientId,
          },
        }
      );
      const data = await resp.json();
      const stream = data.data?.[0];
      this.viewerCount = stream ? stream.viewer_count : 0;
      this.emitStatus();
    } catch {}
  }

  async loadThirdPartyEmotes(channelLogin, broadcasterId) {
    this.thirdPartyEmotes.clear();
    try {
      // 7TV Global Emotes
      const g7 = await fetch('https://7tv.io/v3/emote-sets/global').then((r) => (r.ok ? r.json() : null)).catch(() => null);
      for (const e of g7?.emotes || []) {
        this.thirdPartyEmotes.set(e.name, {
          url: `https://cdn.7tv.app/emote/${e.id}/2x.webp`,
          provider: '7tv',
        });
      }
      // BTTV Global Emotes
      const gbttv = await fetch('https://api.betterttv.net/3/cached/emotes/global')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
      for (const e of gbttv || []) {
        this.thirdPartyEmotes.set(e.code, {
          url: `https://cdn.betterttv.net/emote/${e.id}/2x`,
          provider: 'bttv',
        });
      }

      // Resolve broadcaster ID via public IVR if not yet known
      let uid = broadcasterId;
      if (!uid) {
        const ivr = await fetch(`https://api.ivr.fi/v2/twitch/user?login=${encodeURIComponent(channelLogin)}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        uid = ivr?.[0]?.id || '';
        if (uid) this.broadcasterId = uid;
      }

      if (uid) {
        // 7TV Channel Emotes
        const c7 = await fetch(`https://7tv.io/v3/users/twitch/${uid}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        for (const e of c7?.emote_set?.emotes || []) {
          this.thirdPartyEmotes.set(e.name, {
            url: `https://cdn.7tv.app/emote/${e.id}/2x.webp`,
            provider: '7tv',
          });
        }
        // BTTV Channel Emotes
        const cbttv = await fetch(`https://api.betterttv.net/3/cached/users/twitch/${uid}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        for (const e of [...(cbttv?.channelEmotes || []), ...(cbttv?.sharedEmotes || [])]) {
          this.thirdPartyEmotes.set(e.code, {
            url: `https://cdn.betterttv.net/emote/${e.id}/2x`,
            provider: 'bttv',
          });
        }
        // FFZ Channel Emotes
        const ffz = await fetch(`https://api.frankerfacez.com/v1/room/id/${uid}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        for (const set of Object.values(ffz?.sets || {})) {
          for (const e of set.emoticons || []) {
            const url = e.urls?.['2'] || e.urls?.['1'];
            if (url) {
              this.thirdPartyEmotes.set(e.name, {
                url: url.startsWith('http') ? url : `https:${url}`,
                provider: 'ffz',
              });
            }
          }
        }
      }
    } catch {}
  }

  parseBadges(badgesTag) {
    if (!badgesTag) return [];
    const list = [];
    for (const pair of badgesTag.split(',').filter(Boolean)) {
      const [id, version] = pair.split('/');
      const url = this.badgeMap.get(`${id}/${version}`);
      list.push({
        id,
        label: BADGE_LABELS[id] || id,
        url,
      });
    }
    return list;
  }

  parseSegments(text, emotesTag) {
    // 1. Parse native Twitch emote positions (Unicode code point indices)
    const chars = [...text];
    const nativeRanges = [];
    if (emotesTag) {
      for (const group of emotesTag.split('/').filter(Boolean)) {
        const [id, positions] = group.split(':');
        if (!id || !positions) continue;
        for (const pos of positions.split(',')) {
          const [startStr, endStr] = pos.split('-');
          const start = Number(startStr);
          const end = Number(endStr);
          if (!Number.isNaN(start) && !Number.isNaN(end)) {
            nativeRanges.push({
              start,
              end,
              id,
              name: chars.slice(start, end + 1).join(''),
            });
          }
        }
      }
    }
    nativeRanges.sort((a, b) => a.start - b.start);

    const rawChunks = [];
    let cursor = 0;
    for (const r of nativeRanges) {
      if (r.start > cursor) {
        rawChunks.push({ type: 'text', text: chars.slice(cursor, r.start).join('') });
      }
      rawChunks.push({
        type: 'emote',
        name: r.name,
        url: `https://static-cdn.jtvnw.net/emoticons/v2/${r.id}/default/dark/2.0`,
        provider: 'twitch',
      });
      cursor = r.end + 1;
    }
    if (cursor < chars.length) {
      rawChunks.push({ type: 'text', text: chars.slice(cursor).join('') });
    }

    // 2. Expand remaining text chunks for 7TV/BTTV/FFZ emotes & @mentions
    const segments = [];
    for (const chunk of rawChunks) {
      if (chunk.type !== 'text') {
        segments.push(chunk);
        continue;
      }
      const tokens = chunk.text.split(/(\s+)/);
      for (const tok of tokens) {
        if (!tok) continue;
        const third = this.thirdPartyEmotes.get(tok);
        if (third) {
          segments.push({ type: 'emote', name: tok, url: third.url, provider: third.provider });
        } else if (tok.startsWith('@') && tok.length > 1) {
          segments.push({ type: 'mention', text: tok });
        } else {
          segments.push({ type: 'text', text: tok });
        }
      }
    }
    return segments;
  }

  handleIRCLine(raw) {
    if (raw.startsWith('PING')) {
      this.ws?.send(raw.replace('PING', 'PONG'));
      return;
    }

    const parsed = parseIRCLine(raw);
    if (!parsed) return;
    const { tags, prefix, command, trailing } = parsed;

    // Twitch periodically sends RECONNECT during long streams before server maintenance
    if (command === 'RECONNECT') {
      try {
        this.ws?.close();
      } catch {}
      return;
    }

    if (command === 'ROOMSTATE') {
      if (tags['room-id'] && !this.broadcasterId) {
        this.broadcasterId = tags['room-id'];
        this.loadThirdPartyEmotes(this.channel, this.broadcasterId).catch(() => {});
      }
      if (this.status !== 'connected') {
        this.status = 'connected';
        this.error = null;
        this.emitStatus();
      }
      return;
    }

    if (command === 'NOTICE' && trailing.toLowerCase().includes('login authentication failed')) {
      this.error = 'Twitch OAuth token expired. Please reconnect your Twitch account.';
      this.status = 'error';
      this.emitStatus();
      return;
    }

    if (command === 'CLEARMSG') {
      if (tags['target-msg-id']) {
        this.onDelete?.('twitch', { messageId: tags['target-msg-id'] });
      }
      return;
    }

    if (command === 'CLEARCHAT') {
      if (trailing) {
        this.onDelete?.('twitch', { username: trailing.toLowerCase() });
      }
      return;
    }

    if (command === 'PRIVMSG') {
      let text = trailing;
      let isAction = false;
      if (text.startsWith('\u0001ACTION ') && text.endsWith('\u0001')) {
        text = text.slice(8, -1);
        isAction = true;
      }

      const username = prefix.split('!')[0] || tags['display-name']?.toLowerCase() || 'viewer';
      const displayName = tags['display-name'] || username;
      const badges = this.parseBadges(tags.badges);
      const bitsAmount = tags.bits ? Number(tags.bits) : 0;
      const isFirstMsg = tags['first-msg'] === '1';
      const isReturning = tags['returning-chatter'] === '1';
      const isHighlighted =
        tags['msg-id'] === 'highlighted-message' || Boolean(tags['custom-reward-id']);

      const msg = {
        id: tags.id || `tw-${crypto.randomUUID()}`,
        platform: 'twitch',
        channel: this.channel,
        timestamp: tags['tmi-sent-ts'] ? Number(tags['tmi-sent-ts']) : Date.now(),
        author: {
          id: tags['user-id'] || username,
          username,
          displayName,
          color: tags.color || pickColor(username),
          badges,
          isBroadcaster: badges.some((b) => b.id === 'broadcaster'),
          isMod: tags.mod === '1' || badges.some((b) => b.id === 'moderator'),
          isVip: badges.some((b) => b.id === 'vip'),
          isSub: tags.subscriber === '1' || badges.some((b) => b.id === 'subscriber' || b.id === 'founder'),
        },
        text,
        segments: this.parseSegments(text, tags.emotes),
        eventType: bitsAmount > 0 ? 'bits' : 'chat',
        highlights: {
          firstMessage: isFirstMsg,
          returningChatter: isReturning,
          highlighted: isHighlighted,
          monetized: bitsAmount > 0,
          action: isAction,
        },
        eventData: bitsAmount > 0 ? { amountValue: bitsAmount, amountDisplay: `${bitsAmount} Bits` } : undefined,
        replyTo: tags['reply-parent-display-name']
          ? {
              id: tags['reply-parent-msg-id'],
              displayName: tags['reply-parent-display-name'],
              text: tags['reply-parent-msg-body'] || '',
            }
          : undefined,
      };

      this.onMessage(msg);
      return;
    }

    if (command === 'USERNOTICE') {
      const msgId = tags['msg-id'] || '';
      const username = tags.login || tags['display-name']?.toLowerCase() || 'viewer';
      const displayName = tags['display-name'] || username;
      const badges = this.parseBadges(tags.badges);
      const text = trailing || '';

      let eventType = 'system';
      const highlights = {};
      let eventData = {};

      if (msgId === 'viewermilestone' && tags['msg-param-category'] === 'watch-streak') {
        eventType = 'watch_streak';
        highlights.watchStreak = true;
        eventData = {
          streakCount: Number(tags['msg-param-value'] || 2),
          channelPointsReward: Number(tags['msg-param-copoReward'] || 0),
          systemMessage: tags['system-msg'] || '',
        };
      } else if (msgId === 'sub' || msgId === 'primepaidupgrade') {
        eventType = 'subscription';
        highlights.monetized = true;
        eventData = {
          tier: tags['msg-param-sub-plan'] === 'Prime' ? 'Prime' : `Tier ${(Number(tags['msg-param-sub-plan']) || 1000) / 1000}`,
          months: 1,
        };
      } else if (msgId === 'resub') {
        eventType = 'resub';
        highlights.monetized = true;
        eventData = {
          tier: tags['msg-param-sub-plan'] === 'Prime' ? 'Prime' : `Tier ${(Number(tags['msg-param-sub-plan']) || 1000) / 1000}`,
          months: Number(tags['msg-param-cumulative-months'] || 1),
          streakCount: Number(tags['msg-param-streak-months'] || 0),
        };
      } else if (msgId === 'subgift' || msgId === 'submysterygift') {
        eventType = 'gift_sub';
        highlights.monetized = true;
        eventData = {
          giftCount: Number(tags['msg-param-mass-gift-count'] || 1),
          recipient: tags['msg-param-recipient-display-name'] || '',
        };
      } else if (msgId === 'raid') {
        eventType = 'raid';
        highlights.highlighted = true;
        eventData = {
          viewerCount: Number(tags['msg-param-viewerCount'] || 0),
        };
      } else if (msgId === 'announcement') {
        eventType = 'announcement';
        highlights.highlighted = true;
        eventData = {
          accentColor: tags['msg-param-color'] || 'PRIMARY',
        };
      }

      const displayText = text || tags['system-msg'] || '';
      this.onMessage({
        id: tags.id || `tw-un-${crypto.randomUUID()}`,
        platform: 'twitch',
        channel: this.channel,
        timestamp: tags['tmi-sent-ts'] ? Number(tags['tmi-sent-ts']) : Date.now(),
        author: {
          id: tags['user-id'] || username,
          username,
          displayName,
          color: tags.color || pickColor(username),
          badges,
          isBroadcaster: badges.some((b) => b.id === 'broadcaster'),
          isMod: tags.mod === '1' || badges.some((b) => b.id === 'moderator'),
          isSub: true,
        },
        text: displayText,
        segments: this.parseSegments(displayText, tags.emotes),
        eventType,
        highlights,
        eventData,
      });
    }
  }

  async sendMessage(rawText, { replyToId } = {}) {
    // Strip CR/LF control characters to prevent IRC command injection
    const text = String(rawText || '').replace(/[\r\n\0]+/g, ' ').trim().slice(0, 500);
    const safeReplyId =
      typeof replyToId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(replyToId)
        ? replyToId
        : undefined;
    if (!text) throw new Error('Message text cannot be empty.');

    const acc = await this.ensureValidToken();
    const creds = store.getCredentials('twitch');
    if (!acc?.accessToken) {
      throw new Error('Sign in with Twitch OAuth to send messages.');
    }

    // Support /announce command natively via Helix Announcements API
    if (text.startsWith('/announce ') && this.broadcasterId && creds.clientId) {
      const announceMsg = text.slice('/announce '.length).trim();
      const resp = await fetch(
        `https://api.twitch.tv/helix/chat/announcements?broadcaster_id=${this.broadcasterId}&moderator_id=${acc.id}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${acc.accessToken}`,
            'Client-Id': creds.clientId,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message: announceMsg, color: 'purple' }),
        }
      );
      if (resp.ok) return { ok: true, via: 'helix-announcement' };
    }

    // Prefer Twitch Helix Chat Messages API (supports replies cleanly!)
    if (this.broadcasterId && creds.clientId) {
      const payload = {
        broadcaster_id: this.broadcasterId,
        sender_id: acc.id,
        message: text,
      };
      if (safeReplyId) payload.reply_parent_message_id = safeReplyId;

      const resp = await fetch('https://api.twitch.tv/helix/chat/messages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${acc.accessToken}`,
          'Client-Id': creds.clientId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        return { ok: true, via: 'helix' };
      }
    }

    // Fallback to IRC WebSocket
    if (this.ws && this.ws.readyState === WebSocket.OPEN && this.channel) {
      const tagPrefix = safeReplyId ? `@reply-parent-msg-id=${safeReplyId} ` : '';
      this.ws.send(`${tagPrefix}PRIVMSG #${this.channel} :${text}`);
      return { ok: true, via: 'irc' };
    }

    throw new Error('Not connected to a Twitch channel.');
  }

  async moderate({ action, messageId, userId, duration = 600, reason = 'Moderated via MultiChat Studio' }) {
    const acc = await this.ensureValidToken();
    const creds = store.getCredentials('twitch');
    if (!acc?.accessToken || !creds.clientId || !this.broadcasterId) {
      throw new Error('Twitch OAuth login is required for moderation actions.');
    }

    const headers = {
      Authorization: `Bearer ${acc.accessToken}`,
      'Client-Id': creds.clientId,
      'Content-Type': 'application/json',
    };

    if (action === 'delete' && messageId) {
      const resp = await fetch(
        `https://api.twitch.tv/helix/moderation/chat?broadcaster_id=${this.broadcasterId}&moderator_id=${acc.id}&message_id=${encodeURIComponent(messageId)}`,
        { method: 'DELETE', headers }
      );
      if (!resp.ok) throw new Error('Failed to delete Twitch message (requires moderator permission).');
      this.onDelete?.('twitch', { messageId });
      return { ok: true };
    }

    if ((action === 'timeout' || action === 'ban') && userId) {
      const data = { user_id: userId, reason };
      if (action === 'timeout') data.duration = duration;
      const resp = await fetch(
        `https://api.twitch.tv/helix/moderation/bans?broadcaster_id=${this.broadcasterId}&moderator_id=${acc.id}`,
        { method: 'POST', headers, body: JSON.stringify({ data }) }
      );
      if (!resp.ok) throw new Error(`Failed to ${action} user on Twitch.`);
      return { ok: true };
    }

    throw new Error('Invalid moderation request.');
  }
}
