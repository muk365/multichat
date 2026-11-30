import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../.data');
const STATE_FILE = path.join(DATA_DIR, 'users.json');
const LEGACY_STATE_FILE = path.join(DATA_DIR, 'state.json');
const KEY_FILE = path.join(DATA_DIR, '.secret.key');

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ENCRYPTED_PREFIX = 'enc:v1:';
const SECRET_CRED_FIELDS = ['clientSecret', 'apiKey', 'signApiKey'];
const SECRET_ACCOUNT_FIELDS = ['accessToken', 'refreshToken'];
const PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok'];

export const DEFAULT_PREFERENCES = {
  theme: 'obsidian',
  layout: 'unified', // 'unified' | 'split' | 'grid'
  fontFamily: 'Inter',
  fontSize: 14,
  density: 'comfortable', // 'compact' | 'comfortable' | 'spacious'
  messageStyle: 'cards', // 'flat' | 'cards' | 'alternating' | 'minimal'
  showTimestamps: true,
  timeFormat: '24h',
  showPlatformIcons: true,
  showPlatformAccentBar: true,
  showBadges: true,
  showAvatars: true,
  showEmotes: true,
  showThirdPartyEmotes: true,
  showJoinsAndLikes: false,
  showActivityFeed: true,
  useNativeTwitchEmbedInSplit: false,
  highlights: {
    firstMessage: true,
    watchStreak: true,
    highlightedMessage: true,
    returningChatter: true,
    monetized: true,
    mentions: true,
  },
  highlightColors: {
    firstMessage: '#06b6d4',
    watchStreak: '#f59e0b',
    highlightedMessage: '#a855f7',
    monetized: '#10b981',
    mentions: '#ec4899',
  },
  keywords: [],
  blockedUsers: [],
  sounds: {
    enabled: true,
    volume: 0.35,
    onFirstMessage: true,
    onWatchStreak: true,
    onMonetized: true,
    onMention: true,
  },
  visiblePlatforms: {
    twitch: true,
    youtube: true,
    kick: true,
    tiktok: true,
  },
  overlay: {
    transparent: true,
    maxMessages: 25,
    fadeAfterSeconds: 0,
    dropShadow: true,
  },
};

function createEmptyUserRecord() {
  return {
    overlayToken: crypto.randomBytes(24).toString('hex'),
    createdAt: Date.now(),
    lastSeenAt: Date.now(),
    accounts: {
      twitch: null,
      youtube: null,
      kick: null,
      tiktok: null,
    },
    lastChannels: {
      twitch: '',
      youtube: '',
      kick: '',
      tiktok: '',
    },
    preferences: structuredClone(DEFAULT_PREFERENCES),
  };
}

function createEmptyServerCredentials() {
  return {
    twitch: { clientId: '', clientSecret: '' },
    youtube: { clientId: '', clientSecret: '', apiKey: '' },
    kick: { clientId: '', clientSecret: '' },
    tiktok: { clientKey: '', clientSecret: '', signApiKey: '' },
  };
}

// Prototype-pollution-safe deep merge
function deepMerge(target, source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return target;
  const result = { ...target };
  for (const [key, val] of Object.entries(source)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      target[key] &&
      typeof target[key] === 'object' &&
      !Array.isArray(target[key])
    ) {
      result[key] = deepMerge(target[key], val);
    } else if (val !== undefined) {
      result[key] = val;
    }
  }
  return result;
}

function getOrCreateEncryptionKey() {
  // Prefer ENCRYPTION_KEY / SESSION_SECRET env var in cloud deployments (e.g. Render)
  const envSeed = process.env.ENCRYPTION_KEY || process.env.SESSION_SECRET;
  if (envSeed && envSeed.length >= 16) {
    return crypto.createHash('sha256').update(envSeed).digest();
  }

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  if (fs.existsSync(KEY_FILE)) {
    const hex = fs.readFileSync(KEY_FILE, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(hex)) {
      return Buffer.from(hex, 'hex');
    }
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key.toString('hex'), { encoding: 'utf8', mode: 0o600 });
  return key;
}

function encryptSecret(plaintext, key) {
  if (!plaintext || typeof plaintext !== 'string') return plaintext;
  if (plaintext.startsWith(ENCRYPTED_PREFIX)) return plaintext;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENCRYPTED_PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(value, key) {
  if (!value || typeof value !== 'string') return value;
  if (!value.startsWith(ENCRYPTED_PREFIX)) return value;
  try {
    const payload = value.slice(ENCRYPTED_PREFIX.length);
    const [ivHex, tagHex, dataHex] = payload.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

class MultiTenantStore {
  constructor() {
    this.encKey = getOrCreateEncryptionKey();
    this.serverCredentials = createEmptyServerCredentials();
    this.users = new Map(); // userId -> userRecord
    this.overlayIndex = new Map(); // overlayToken -> userId
    this.saveTimer = null;
    this.load();
    // Prune stale anonymous records (> 30 days inactive with no connected accounts) every 6 hours
    setInterval(() => this.pruneStaleUsers(), 6 * 60 * 60 * 1000).unref();
  }

  pruneStaleUsers() {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    let removed = 0;
    for (const [uid, user] of this.users.entries()) {
      const hasAnyAccount = PLATFORMS.some((p) => Boolean(user.accounts?.[p]));
      if (!hasAnyAccount && (user.lastSeenAt || 0) < cutoff) {
        if (user.overlayToken) this.overlayIndex.delete(user.overlayToken);
        this.users.delete(uid);
        removed++;
      }
    }
    if (removed > 0) this.scheduleSave();
  }

  isPublicMode() {
    if (process.env.DESKTOP_MODE === 'true') return false;
    return (
      process.env.PUBLIC_MODE === 'true' ||
      process.env.NODE_ENV === 'production' ||
      Boolean(process.env.RENDER)
    );
  }

  load() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      }

      if (fs.existsSync(STATE_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        if (parsed.serverCredentials) {
          this.serverCredentials = deepMerge(createEmptyServerCredentials(), parsed.serverCredentials);
          for (const p of PLATFORMS) {
            for (const f of SECRET_CRED_FIELDS) {
              if (this.serverCredentials[p]?.[f]) {
                this.serverCredentials[p][f] = decryptSecret(this.serverCredentials[p][f], this.encKey);
              }
            }
          }
        }
        for (const [uid, rawUser] of Object.entries(parsed.users || {})) {
          if (FORBIDDEN_KEYS.has(uid)) continue;
          const user = deepMerge(createEmptyUserRecord(), rawUser);
          for (const p of PLATFORMS) {
            if (user.accounts[p]) {
              for (const f of SECRET_ACCOUNT_FIELDS) {
                if (user.accounts[p][f]) {
                  user.accounts[p][f] = decryptSecret(user.accounts[p][f], this.encKey);
                }
              }
            }
          }
          this.users.set(uid, user);
          if (user.overlayToken) this.overlayIndex.set(user.overlayToken, uid);
        }
      } else if (fs.existsSync(LEGACY_STATE_FILE)) {
        // Migrate legacy single-user server credentials smoothly (without leaking personal tokens to other users)
        const legacy = JSON.parse(fs.readFileSync(LEGACY_STATE_FILE, 'utf8'));
        if (legacy.credentials) {
          this.serverCredentials = deepMerge(createEmptyServerCredentials(), legacy.credentials);
          for (const p of PLATFORMS) {
            for (const f of SECRET_CRED_FIELDS) {
              if (this.serverCredentials[p]?.[f]) {
                this.serverCredentials[p][f] = decryptSecret(this.serverCredentials[p][f], this.encKey);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error('[Store] Failed to load state:', err.message);
    }

    this.applyEnvCredentials();
  }

  applyEnvCredentials() {
    // In Public Web Demo mode (Render), never load owner API keys so zero personal quotas can be consumed
    if (this.isPublicMode()) {
      this.serverCredentials = createEmptyServerCredentials();
      return;
    }
    const c = this.serverCredentials;
    if (process.env.TWITCH_CLIENT_ID) c.twitch.clientId = process.env.TWITCH_CLIENT_ID.trim();
    if (process.env.TWITCH_CLIENT_SECRET) c.twitch.clientSecret = process.env.TWITCH_CLIENT_SECRET.trim();
    if (process.env.YOUTUBE_CLIENT_ID) c.youtube.clientId = process.env.YOUTUBE_CLIENT_ID.trim();
    if (process.env.YOUTUBE_CLIENT_SECRET) c.youtube.clientSecret = process.env.YOUTUBE_CLIENT_SECRET.trim();
    if (process.env.YOUTUBE_API_KEY) c.youtube.apiKey = process.env.YOUTUBE_API_KEY.trim();
    if (process.env.KICK_CLIENT_ID) c.kick.clientId = process.env.KICK_CLIENT_ID.trim();
    if (process.env.KICK_CLIENT_SECRET) c.kick.clientSecret = process.env.KICK_CLIENT_SECRET.trim();
    if (process.env.TIKTOK_SIGN_API_KEY) c.tiktok.signApiKey = process.env.TIKTOK_SIGN_API_KEY.trim();
  }

  scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 300);
  }

  flushPendingSave() {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
      this.saveNow();
    }
  }

  clearAllCredentials() {
    this.serverCredentials = createEmptyServerCredentials();
    this.saveNow();
  }

  saveNow() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
      }
      const encCreds = structuredClone(this.serverCredentials);
      for (const p of PLATFORMS) {
        for (const f of SECRET_CRED_FIELDS) {
          if (encCreds[p]?.[f]) encCreds[p][f] = encryptSecret(encCreds[p][f], this.encKey);
        }
      }

      const encUsers = {};
      for (const [uid, user] of this.users.entries()) {
        const copy = structuredClone(user);
        for (const p of PLATFORMS) {
          if (copy.accounts[p]) {
            for (const f of SECRET_ACCOUNT_FIELDS) {
              if (copy.accounts[p][f]) {
                copy.accounts[p][f] = encryptSecret(copy.accounts[p][f], this.encKey);
              }
            }
          }
        }
        encUsers[uid] = copy;
      }

      fs.writeFileSync(
        STATE_FILE,
        JSON.stringify({ serverCredentials: encCreds, users: encUsers }, null, 2),
        { encoding: 'utf8', mode: 0o600 }
      );
    } catch (err) {
      console.error('[Store] Failed to save state:', err.message);
    }
  }

  ensureUser(userId) {
    let user = this.users.get(userId);
    if (!user) {
      user = createEmptyUserRecord();
      this.users.set(userId, user);
      this.overlayIndex.set(user.overlayToken, userId);
      this.scheduleSave();
    } else {
      user.lastSeenAt = Date.now();
    }
    return user;
  }

  findUserIdByOverlayToken(token) {
    if (!token || typeof token !== 'string') return null;
    return this.overlayIndex.get(token) || null;
  }

  getOverlayToken(userId) {
    return this.ensureUser(userId).overlayToken;
  }

  rotateOverlayToken(userId) {
    const user = this.ensureUser(userId);
    if (user.overlayToken) this.overlayIndex.delete(user.overlayToken);
    user.overlayToken = crypto.randomBytes(24).toString('hex');
    this.overlayIndex.set(user.overlayToken, userId);
    this.scheduleSave();
    return user.overlayToken;
  }

  // Server-wide OAuth application credentials (never leaked to browsers)
  getCredentials(platform) {
    return this.serverCredentials[platform] || {};
  }

  getSafeCredentialsSummary() {
    const publicMode = this.isPublicMode();
    const summary = {};
    for (const platform of PLATFORMS) {
      const c = this.serverCredentials[platform] || {};
      summary[platform] = {
        clientId: publicMode ? '' : c.clientId || '',
        clientKey: publicMode ? '' : c.clientKey || '',
        hasClientSecret: Boolean(c.clientSecret),
        hasApiKey: Boolean(c.apiKey),
        hasSignApiKey: Boolean(c.signApiKey),
        configured:
          platform === 'tiktok'
            ? !publicMode
            : !publicMode && Boolean(c.clientId && c.clientSecret),
      };
    }
    return summary;
  }

  setCredentials(platform, data) {
    if (this.isPublicMode()) {
      throw new Error('OAuth application credentials are managed via server environment variables in public mode.');
    }
    if (!this.serverCredentials[platform] || !data || typeof data !== 'object') return;
    const allowedFields = new Set(['clientId', 'clientSecret', 'apiKey', 'clientKey', 'signApiKey']);
    const current = this.serverCredentials[platform];
    for (const [k, v] of Object.entries(data)) {
      if (!allowedFields.has(k) || typeof v !== 'string') continue;
      if ((k === 'clientSecret' || k === 'apiKey' || k === 'signApiKey') && v === '__UNCHANGED__') {
        continue;
      }
      current[k] = v.trim().slice(0, 512);
    }
    this.scheduleSave();
  }

  // Per-user OAuth accounts (strictly isolated by userId)
  getAccount(userId, platform) {
    return this.ensureUser(userId).accounts[platform] || null;
  }

  getSafeAccounts(userId) {
    const user = this.ensureUser(userId);
    const result = {};
    for (const platform of PLATFORMS) {
      const acc = user.accounts[platform];
      if (!acc) {
        result[platform] = null;
      } else {
        result[platform] = {
          id: acc.id,
          username: acc.username,
          displayName: acc.displayName,
          avatar: acc.avatar,
          scopes: acc.scopes || [],
          connectedAt: acc.connectedAt,
          canSend: acc.canSend ?? true,
          channelId: acc.channelId,
        };
      }
    }
    return result;
  }

  setAccount(userId, platform, account) {
    const user = this.ensureUser(userId);
    user.accounts[platform] = account;
    if (account?.username) {
      user.lastChannels[platform] = account.username;
    }
    this.scheduleSave();
  }

  clearAccount(userId, platform) {
    const user = this.ensureUser(userId);
    user.accounts[platform] = null;
    this.scheduleSave();
  }

  setLastChannel(userId, platform, channel) {
    const user = this.ensureUser(userId);
    user.lastChannels[platform] = String(channel || '').slice(0, 128);
    this.scheduleSave();
  }

  getLastChannels(userId) {
    return { ...this.ensureUser(userId).lastChannels };
  }

  getPreferences(userId) {
    return this.ensureUser(userId).preferences;
  }

  updatePreferences(userId, patch) {
    const user = this.ensureUser(userId);
    if (!patch || typeof patch !== 'object') return user.preferences;
    user.preferences = deepMerge(user.preferences, patch);
    if (Array.isArray(patch.keywords)) {
      user.preferences.keywords = patch.keywords
        .filter((k) => typeof k === 'string')
        .map((k) => k.trim().slice(0, 64))
        .filter(Boolean)
        .slice(0, 50);
    }
    if (Array.isArray(patch.blockedUsers)) {
      user.preferences.blockedUsers = patch.blockedUsers
        .filter((u) => typeof u === 'string')
        .map((u) => u.trim().slice(0, 64))
        .filter(Boolean)
        .slice(0, 200);
    }
    this.scheduleSave();
    return user.preferences;
  }

  resetPreferences(userId) {
    const user = this.ensureUser(userId);
    user.preferences = structuredClone(DEFAULT_PREFERENCES);
    this.scheduleSave();
    return user.preferences;
  }

  // RGPD Art. 15 & 20 — Export all user data (excluding raw secret tokens)
  exportUserData(userId) {
    const user = this.users.get(userId);
    if (!user) {
      return { userId, exists: false, exportedAt: new Date().toISOString() };
    }
    return {
      exportedAt: new Date().toISOString(),
      userId,
      createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null,
      lastSeenAt: user.lastSeenAt ? new Date(user.lastSeenAt).toISOString() : null,
      connectedAccounts: this.getSafeAccounts(userId),
      lastChannels: { ...user.lastChannels },
      preferences: structuredClone(user.preferences),
      note: 'OAuth access/refresh tokens are encrypted at rest with AES-256-GCM and omitted from export for your security. Chat messages are held strictly in volatile RAM and never written to disk.',
    };
  }

  // RGPD Art. 17 — Right to Erasure: permanently delete all stored user data
  deleteUser(userId) {
    const user = this.users.get(userId);
    if (user?.overlayToken) {
      this.overlayIndex.delete(user.overlayToken);
    }
    this.users.delete(userId);
    this.saveNow();
  }
}

export const store = new MultiTenantStore();
