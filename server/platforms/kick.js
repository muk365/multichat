import WebSocket from 'ws';
import crypto from 'node:crypto';
import { store } from '../store.js';
import { refreshKickToken } from '../auth.js';

const KICK_PUSHER_URL =
  'wss://ws-us2.pusher.com/app/32cbd69e4b950bf97679?protocol=7&client=js&version=8.4.0&flash=false';

const KICK_BADGE_MAP = {
  broadcaster: { id: 'broadcaster', label: 'Broadcaster', color: '#53FC18' },
  moderator: { id: 'moderator', label: 'Moderator', color: '#22c55e' },
  vip: { id: 'vip', label: 'VIP', color: '#f59e0b' },
  og: { id: 'og', label: 'OG', color: '#38bdf8' },
  founder: { id: 'founder', label: 'Founder', color: '#a855f7' },
  subscriber: { id: 'subscriber', label: 'Subscriber', color: '#53FC18' },
  sub_gifter: { id: 'sub-gifter', label: 'Sub Gifter', color: '#ec4899' },
  verified: { id: 'verified', label: 'Verified', color: '#53FC18' },
};

function parseKickSegments(content) {
  // Kick emotes look like [emote:37230:POLICE]
  const regex = /\[emote:(\d+):([^\]]+)\]/g;
  const segments = [];
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(content)) !== null) {
    if (match.index > lastIdx) {
      segments.push({ type: 'text', text: content.slice(lastIdx, match.index) });
    }
    segments.push({
      type: 'emote',
      name: match[2],
      url: `https://files.kick.com/emotes/${match[1]}/fullsize`,
      provider: 'kick',
    });
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < content.length) {
    segments.push({ type: 'text', text: content.slice(lastIdx) });
  }
  return segments.length ? segments : [{ type: 'text', text: content }];
}

export class KickConnector {
  constructor({ userId, onMessage, onDelete, onStatus }) {
    this.userId = userId;
    this.onMessage = onMessage;
    this.onDelete = onDelete;
    this.onStatus = onStatus;

    this.ws = null;
    this.channel = '';
    this.chatroomId = null;
    this.broadcasterUserId = null;
    this.status = 'disconnected';
    this.mode = 'none';
    this.viewerCount = null;
    this.error = null;
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.pingTimer = null;
    this.intentionalClose = false;
  }

  getStatus() {
    const acc = store.getAccount(this.userId, 'kick');
    return {
      platform: 'kick',
      status: this.status,
      channel: this.channel,
      chatroomId: this.chatroomId,
      mode: this.mode,
      canSend: Boolean(acc?.accessToken && this.broadcasterUserId),
      authenticatedAs: acc?.displayName || null,
      viewerCount: this.viewerCount,
      error: this.error,
    };
  }

  emitStatus() {
    this.onStatus(this.getStatus());
  }

  async ensureValidToken() {
    let acc = store.getAccount(this.userId, 'kick');
    if (!acc?.accessToken) return null;
    if (acc.expiresAt && acc.expiresAt < Date.now() + 60_000) {
      acc = (await refreshKickToken(this.userId)) || acc;
    }
    return acc;
  }

  async resolveChannelInfo(slug, acc) {
    // 1. Try Kick Official Public API v1 if authenticated
    if (acc?.accessToken) {
      try {
        const resp = await fetch(
          `https://api.kick.com/public/v1/channels?slug=${encodeURIComponent(slug)}`,
          { headers: { Authorization: `Bearer ${acc.accessToken}` } }
        );
        if (resp.ok) {
          const json = await resp.json();
          const ch = Array.isArray(json.data) ? json.data[0] : json.data;
          if (ch) {
            this.broadcasterUserId = ch.broadcaster_user_id || ch.user_id || this.broadcasterUserId;
            if (ch.stream?.viewer_count != null) this.viewerCount = ch.stream.viewer_count;
          }
        }
      } catch {}
    }

    // 2. Resolve chatroom ID via Kick public v2 endpoint (for Pusher WebSocket chatroom subscription)
    try {
      const resp = await fetch(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
      });
      if (resp.ok) {
        const data = await resp.json();
        this.chatroomId = data.chatroom?.id || this.chatroomId;
        this.broadcasterUserId = data.user_id || data.user?.id || this.broadcasterUserId;
        if (data.livestream?.viewer_count != null) {
          this.viewerCount = data.livestream.viewer_count;
        }
      }
    } catch {}
  }

  async connect(channelInput) {
    this.disconnect(true);
    const acc = await this.ensureValidToken();
    const cleaned = (channelInput || acc?.username || '')
      .trim()
      .toLowerCase()
      .replace(/^@/, '')
      .replace(/^https?:\/\/(www\.)?kick\.com\//, '')
      .split('/')[0];

    if (!cleaned || !/^[a-z0-9_-]{1,40}$/.test(cleaned)) {
      this.error = 'Please enter a valid Kick channel username (letters, numbers, -, _) or sign in with Kick.';
      this.status = 'error';
      this.emitStatus();
      return;
    }

    this.channel = cleaned;
    this.chatroomId = null;
    this.broadcasterUserId = null;
    this.error = null;
    this.intentionalClose = false;
    this.status = 'connecting';
    this.mode = acc?.accessToken ? 'oauth' : 'readonly';
    store.setLastChannel(this.userId, 'kick', cleaned);
    this.emitStatus();

    await this.resolveChannelInfo(cleaned, acc);

    // If user typed a numeric chatroom ID directly as fallback
    if (!this.chatroomId && /^\d+$/.test(cleaned)) {
      this.chatroomId = Number(cleaned);
    }

    if (!this.chatroomId) {
      this.status = 'error';
      this.error =
        'Could not resolve Kick chatroom ID (Kick may be rate-limiting public lookups). Tip: Sign in with Kick OAuth or enter the numeric chatroom ID directly.';
      this.emitStatus();
      return;
    }

    const ws = new WebSocket(KICK_PUSHER_URL);
    this.ws = ws;

    ws.on('open', () => {
      if (this.ws !== ws) return;
      this.reconnectAttempts = 0;
      ws.send(
        JSON.stringify({
          event: 'pusher:subscribe',
          data: { auth: '', channel: `chatrooms.${this.chatroomId}.v2` },
        })
      );
      this.status = 'connected';
      this.error = null;
      this.emitStatus();

      clearInterval(this.pingTimer);
      this.pingTimer = setInterval(() => {
        if (this.ws === ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ event: 'pusher:ping', data: {} }));
        }
      }, 30_000);
    });

    ws.on('message', (buf) => {
      if (this.ws !== ws) return;
      try {
        const frame = JSON.parse(buf.toString('utf8'));
        this.handlePusherFrame(frame);
      } catch {}
    });

    ws.on('close', () => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer);
      if (this.intentionalClose) return;
      this.status = 'reconnecting';
      this.emitStatus();
      const delay = Math.min(30_000, 4000 * Math.pow(1.6, this.reconnectAttempts++));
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

  handlePusherFrame(frame) {
    if (!frame?.event || frame.event.startsWith('pusher:')) return;
    let data = frame.data;
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data);
      } catch {
        return;
      }
    }

    if (frame.event === 'App\\Events\\ChatMessageEvent') {
      const sender = data.sender || {};
      const identity = sender.identity || {};
      const badges = (identity.badges || []).map((b) => {
        const meta = KICK_BADGE_MAP[b.type] || { id: b.type, label: b.text || b.type };
        return { ...meta, label: b.text || meta.label };
      });
      const content = data.content || '';
      const replyMeta = data.metadata?.original_message
        ? {
            id: data.metadata.original_message.id,
            displayName: data.metadata.original_sender?.username || 'User',
            text: data.metadata.original_message.content || '',
          }
        : undefined;

      this.onMessage({
        id: data.id || `kick-${crypto.randomUUID()}`,
        platform: 'kick',
        channel: this.channel,
        timestamp: data.created_at ? new Date(data.created_at).getTime() : Date.now(),
        author: {
          id: String(sender.id || sender.username || ''),
          username: sender.slug || sender.username || 'kick_user',
          displayName: sender.username || 'Kick User',
          color: identity.color || '#53FC18',
          badges,
          isBroadcaster: badges.some((b) => b.id === 'broadcaster'),
          isMod: badges.some((b) => b.id === 'moderator'),
          isVip: badges.some((b) => b.id === 'vip'),
          isSub: badges.some((b) => b.id === 'subscriber' || b.id === 'founder'),
        },
        text: content,
        segments: parseKickSegments(content),
        eventType: 'chat',
        highlights: {},
        replyTo: replyMeta,
      });
    } else if (frame.event === 'App\\Events\\SubscriptionEvent') {
      const username = data.username || 'Viewer';
      const months = Number(data.months || 1);
      this.onMessage({
        id: `kick-sub-${crypto.randomUUID()}`,
        platform: 'kick',
        channel: this.channel,
        timestamp: Date.now(),
        author: {
          id: username,
          username,
          displayName: username,
          color: '#53FC18',
          badges: [{ id: 'subscriber', label: 'Subscriber', color: '#53FC18' }],
          isSub: true,
        },
        text: months > 1 ? `Resubscribed for ${months} months!` : 'Subscribed to the channel!',
        segments: [
          {
            type: 'text',
            text: months > 1 ? `Resubscribed for ${months} months!` : 'Subscribed to the channel!',
          },
        ],
        eventType: months > 1 ? 'resub' : 'subscription',
        highlights: { monetized: true },
        eventData: { months },
      });
    } else if (frame.event === 'App\\Events\\GiftedSubscriptionsEvent') {
      const gifter = data.gifter_username || 'Anonymous';
      const count = Array.isArray(data.gifted_usernames) ? data.gifted_usernames.length : 1;
      this.onMessage({
        id: `kick-gsub-${crypto.randomUUID()}`,
        platform: 'kick',
        channel: this.channel,
        timestamp: Date.now(),
        author: {
          id: gifter,
          username: gifter,
          displayName: gifter,
          color: '#53FC18',
          badges: [{ id: 'sub-gifter', label: 'Sub Gifter', color: '#ec4899' }],
        },
        text: `Gifted ${count} subscription${count > 1 ? 's' : ''} to the community!`,
        segments: [
          { type: 'text', text: `Gifted ${count} subscription${count > 1 ? 's' : ''} to the community!` },
        ],
        eventType: 'gift_sub',
        highlights: { monetized: true },
        eventData: { giftCount: count },
      });
    } else if (frame.event === 'App\\Events\\MessageDeletedEvent') {
      if (data.message?.id) {
        this.onDelete?.('kick', { messageId: data.message.id });
      }
    }
  }

  async sendMessage(text, { replyToId } = {}) {
    const acc = await this.ensureValidToken();
    if (!acc?.accessToken) {
      throw new Error('Sign in with Kick OAuth 2.1 to send chat messages.');
    }
    if (!this.broadcasterUserId) {
      throw new Error('Connect to a Kick channel first.');
    }

    const payload = {
      broadcaster_user_id: Number(this.broadcasterUserId),
      content: text,
      type: 'user',
    };
    if (replyToId) payload.reply_to_message_id = replyToId;

    const resp = await fetch('https://api.kick.com/public/v1/chat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${acc.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`Kick chat send failed (${resp.status}): ${errText || 'Check chat:write scope.'}`);
    }
    return { ok: true };
  }

  async moderate({ action, userId, duration = 10, reason = 'Moderated via MultiChat Studio' }) {
    const acc = await this.ensureValidToken();
    if (!acc?.accessToken || !this.broadcasterUserId) {
      throw new Error('Kick OAuth login is required for moderation.');
    }
    if ((action === 'timeout' || action === 'ban') && userId) {
      const payload = {
        broadcaster_user_id: Number(this.broadcasterUserId),
        user_id: Number(userId),
        reason,
      };
      if (action === 'timeout') payload.duration = Math.max(1, Math.round(duration / 60)); // Kick duration is in minutes
      const resp = await fetch('https://api.kick.com/public/v1/moderation/bans', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${acc.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error(`Kick ${action} failed (${resp.status}).`);
      return { ok: true };
    }
    throw new Error('Kick Public API supports timeout/ban moderation.');
  }
}
