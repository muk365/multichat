import crypto from 'node:crypto';
import { store } from './store.js';
import { TwitchConnector } from './platforms/twitch.js';
import { YouTubeConnector } from './platforms/youtube.js';
import { KickConnector } from './platforms/kick.js';
import { TikTokConnector } from './platforms/tiktok.js';
import { ChatSimulator } from './simulator.js';

const MAX_HISTORY_PER_USER = 250;
const IDLE_CLEANUP_MS = 2 * 60 * 1000; // Disconnect idle upstream sockets 2 min after last tab/overlay closes
const MAX_ACTIVE_SESSIONS = Number(process.env.MAX_ACTIVE_SESSIONS || 50);
const MAX_WS_PER_USER = 8;

export class UserSession {
  constructor(userId, onEvict) {
    this.userId = userId;
    this.onEvict = onEvict;
    this.wsClients = new Set();
    this.messageHistory = [];
    this.pinnedMessage = null;
    this.idleTimer = null;
    this.lastActivityAt = Date.now();

    this.connectors = {
      twitch: new TwitchConnector({
        userId,
        onMessage: (m) => this.handleIncomingMessage(m),
        onDelete: (p, c) => this.handleMessageDelete(p, c),
        onStatus: (s) => this.broadcast({ type: 'platform_status', data: s }),
      }),
      youtube: new YouTubeConnector({
        userId,
        onMessage: (m) => this.handleIncomingMessage(m),
        onDelete: (p, c) => this.handleMessageDelete(p, c),
        onStatus: (s) => this.broadcast({ type: 'platform_status', data: s }),
      }),
      kick: new KickConnector({
        userId,
        onMessage: (m) => this.handleIncomingMessage(m),
        onDelete: (p, c) => this.handleMessageDelete(p, c),
        onStatus: (s) => this.broadcast({ type: 'platform_status', data: s }),
      }),
      tiktok: new TikTokConnector({
        userId,
        onMessage: (m) => this.handleIncomingMessage(m),
        onStatus: (s) => this.broadcast({ type: 'platform_status', data: s }),
      }),
    };

    this.simulator = new ChatSimulator({
      onMessage: (m) => this.handleIncomingMessage(m),
      onStatus: (running) => this.broadcast({ type: 'simulator_status', data: { running } }),
    });
  }

  touch() {
    this.lastActivityAt = Date.now();
    if (this.idleTimer && this.wsClients.size > 0) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  attachWebSocket(ws, { isOverlay = false } = {}) {
    clearTimeout(this.idleTimer);
    this.idleTimer = null;
    this.lastActivityAt = Date.now();

    // Prevent socket exhaustion per user (keep newest connections)
    if (this.wsClients.size >= MAX_WS_PER_USER) {
      const oldest = this.wsClients.values().next().value;
      if (oldest) {
        try {
          oldest.close(4002, 'Too many open tabs');
        } catch {}
        this.wsClients.delete(oldest);
      }
    }

    this.wsClients.add(ws);

    ws.send(JSON.stringify({ type: 'snapshot', data: this.getSnapshot({ isOverlay }) }));

    ws.on('close', () => {
      this.wsClients.delete(ws);
      if (this.wsClients.size === 0) {
        this.scheduleIdleShutdown();
      }
    });
  }

  scheduleIdleShutdown() {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      if (this.wsClients.size === 0) {
        this.destroy();
        this.onEvict?.(this.userId);
      }
    }, IDLE_CLEANUP_MS);
  }

  broadcast(payload) {
    const encoded = JSON.stringify(payload);
    for (const client of this.wsClients) {
      if (client.readyState === 1) {
        client.send(encoded);
      }
    }
  }

  handleIncomingMessage(msg) {
    this.lastActivityAt = Date.now();
    // Server-side noise drop: avoid flooding WS & evicting real chat during high-volume TikTok joins/likes
    const prefs = store.getPreferences(this.userId);
    if (!prefs?.showJoinsAndLikes && (msg.eventType === 'join' || msg.eventType === 'like')) {
      return;
    }

    this.messageHistory.push(msg);
    if (this.messageHistory.length > MAX_HISTORY_PER_USER) {
      this.messageHistory.shift();
    }
    this.broadcast({ type: 'message', data: msg });
  }

  handleMessageDelete(platform, criteria) {
    for (const m of this.messageHistory) {
      if (m.platform !== platform) continue;
      if (criteria.messageId && m.id === criteria.messageId) m.deleted = true;
      if (criteria.username && m.author.username.toLowerCase() === criteria.username.toLowerCase()) {
        m.deleted = true;
      }
    }
    this.broadcast({ type: 'delete', data: { platform, ...criteria } });
  }

  getSnapshot({ isOverlay = false } = {}) {
    return {
      publicMode: store.isPublicMode(),
      overlayToken: isOverlay ? '' : store.getOverlayToken(this.userId),
      platforms: {
        twitch: this.connectors.twitch.getStatus(),
        youtube: this.connectors.youtube.getStatus(),
        kick: this.connectors.kick.getStatus(),
        tiktok: this.connectors.tiktok.getStatus(),
      },
      accounts: isOverlay ? { twitch: null, youtube: null, kick: null, tiktok: null } : store.getSafeAccounts(this.userId),
      credentials: isOverlay ? {} : store.getSafeCredentialsSummary(),
      lastChannels: isOverlay ? { twitch: '', youtube: '', kick: '', tiktok: '' } : store.getLastChannels(this.userId),
      preferences: store.getPreferences(this.userId),
      pinnedMessage: this.pinnedMessage,
      simulatorRunning: this.simulator.isRunning(),
      messages: this.messageHistory.slice(-150),
    };
  }

  async sendMessage({ platforms, text, replyTo }) {
    const results = {};
    for (const p of platforms) {
      const conn = this.connectors[p];
      if (!conn) continue;
      const status = conn.getStatus();

      if (!status.canSend && this.simulator.isRunning()) {
        const acc = store.getAccount(this.userId, p);
        this.handleIncomingMessage({
          id: `self-${crypto.randomUUID()}`,
          platform: p,
          channel: status.channel || 'streamer_demo',
          timestamp: Date.now(),
          author: {
            id: acc?.id || 'streamer-self',
            username: acc?.username || 'streamer',
            displayName: acc?.displayName || 'You (Streamer)',
            color: p === 'twitch' ? '#a855f7' : p === 'youtube' ? '#ef4444' : p === 'kick' ? '#53FC18' : '#25F4EE',
            avatar: acc?.avatar || '',
            badges: [{ id: 'broadcaster', label: 'Broadcaster' }],
            isBroadcaster: true,
          },
          text,
          segments: [{ type: 'text', text }],
          eventType: text.startsWith('/announce ') ? 'announcement' : 'chat',
          highlights: text.startsWith('/announce ') ? { highlighted: true } : {},
          replyTo: replyTo && replyTo.platform === p ? replyTo : undefined,
          isSelf: true,
          isSimulated: true,
        });
        results[p] = { ok: true, simulated: true };
        continue;
      }

      try {
        const r = await conn.sendMessage(text, {
          replyToId: replyTo && replyTo.platform === p ? replyTo.id : undefined,
        });
        if (p === 'youtube') {
          const acc = store.getAccount(this.userId, 'youtube');
          this.handleIncomingMessage({
            id: r.id || `yt-self-${crypto.randomUUID()}`,
            platform: 'youtube',
            channel: status.channel,
            timestamp: Date.now(),
            author: {
              id: acc?.id || 'yt-self',
              username: acc?.username || 'You',
              displayName: acc?.displayName || 'You',
              color: '#facc15',
              avatar: acc?.avatar || '',
              badges: [{ id: 'broadcaster', label: 'Channel Owner', color: '#facc15' }],
              isBroadcaster: true,
            },
            text,
            segments: [{ type: 'text', text }],
            eventType: 'chat',
            highlights: {},
            isSelf: true,
          });
        }
        results[p] = { ok: true };
      } catch (err) {
        results[p] = { ok: false, error: err.message };
      }
    }
    return results;
  }

  destroy() {
    clearTimeout(this.idleTimer);
    this.simulator.stop();
    for (const conn of Object.values(this.connectors)) {
      try {
        conn.disconnect(true);
      } catch {}
    }
    for (const ws of this.wsClients) {
      try {
        ws.close();
      } catch {}
    }
    this.wsClients.clear();
  }
}

class SessionManager {
  constructor() {
    this.sessions = new Map(); // userId -> UserSession
  }

  getOrCreate(userId) {
    let session = this.sessions.get(userId);
    if (session) {
      session.touch();
      return session;
    }

    // Evict oldest idle session if cap is reached (protects Render Free 512MB RAM)
    if (this.sessions.size >= MAX_ACTIVE_SESSIONS) {
      let oldestKey = null;
      let oldestTime = Infinity;
      for (const [uid, s] of this.sessions.entries()) {
        if (s.wsClients.size === 0 && s.lastActivityAt < oldestTime) {
          oldestTime = s.lastActivityAt;
          oldestKey = uid;
        }
      }
      if (oldestKey) {
        this.sessions.get(oldestKey)?.destroy();
        this.sessions.delete(oldestKey);
      }
    }

    session = new UserSession(userId, (evictedId) => {
      this.sessions.delete(evictedId);
    });
    this.sessions.set(userId, session);
    return session;
  }

  getIfExists(userId) {
    return this.sessions.get(userId) || null;
  }

  destroySession(userId) {
    const session = this.sessions.get(userId);
    if (session) {
      session.destroy();
      this.sessions.delete(userId);
    }
  }

  broadcastAllCredentials(summary) {
    for (const session of this.sessions.values()) {
      session.broadcast({ type: 'credentials_update', data: summary });
    }
  }

  getStats() {
    let wsCount = 0;
    for (const s of this.sessions.values()) wsCount += s.wsClients.size;
    return { activeSessions: this.sessions.size, activeWebSockets: wsCount };
  }
}

export const sessionManager = new SessionManager();
