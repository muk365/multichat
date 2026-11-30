import 'dotenv/config';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';

import { store } from './store.js';
import {
  sessionMiddleware,
  getUserIdFromCookieHeader,
  SESSION_COOKIE_NAME,
  isDesktopMode,
  DESKTOP_USER_ID,
} from './session.js';
import { sessionManager } from './sessionManager.js';
import { createAuthRouter } from './auth.js';
import { getAppVersion, checkForUpdates, downloadLatestInstaller } from './updater.js';

let desktopInstallHandler = null;
export function setDesktopInstallHandler(fn) {
  desktopInstallHandler = fn;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3001);
const IS_DESKTOP = isDesktopMode();
const IS_CLOUD = !IS_DESKTOP && Boolean(process.env.RENDER || process.env.PUBLIC_MODE === 'true');
const HOST = process.env.HOST || (IS_CLOUD ? '0.0.0.0' : '127.0.0.1');
const DOWNLOAD_URL =
  process.env.DOWNLOAD_URL || 'https://github.com/muk365/multichat/releases/latest';
const TIP_URL = (process.env.TIP_URL || 'https://ko-fi.com/muk365').trim();

const ALLOWED_PLATFORMS = new Set(['twitch', 'youtube', 'kick', 'tiktok']);
const ALLOWED_MOD_ACTIONS = new Set(['delete', 'timeout', 'ban']);

// Build strict allowlist of permitted origins (local + Render/custom domain)
const ALLOWED_ORIGINS = new Set([
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
for (const envUrl of [
  process.env.APP_URL,
  process.env.CLIENT_URL,
  process.env.RENDER_EXTERNAL_URL,
]) {
  if (!envUrl) continue;
  try {
    ALLOWED_ORIGINS.add(new URL(envUrl).origin);
  } catch {}
}

function isAllowedOrigin(origin, reqHost) {
  if (!origin) return true; // Same-origin navigations or native OBS browser source
  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (reqHost) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === reqHost) return true;
    } catch {}
  }
  return false;
}

// Lightweight sliding-window rate limiter per user/IP + bucket (with periodic pruning)
const rateBuckets = new Map();
setInterval(() => {
  const cutoff = Date.now() - 120_000;
  for (const [key, list] of rateBuckets.entries()) {
    const fresh = list.filter((ts) => ts > cutoff);
    if (fresh.length === 0) rateBuckets.delete(key);
    else rateBuckets.set(key, fresh);
  }
}, 5 * 60_000).unref();

function createRateLimiter(bucket, maxRequests, windowMs) {
  return (req, res, next) => {
    const key = `${bucket}:${req.userId || req.ip || 'local'}`;
    const now = Date.now();
    const list = (rateBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please slow down.' });
    }
    list.push(now);
    rateBuckets.set(key, list);
    next();
  };
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Strict HTTP security headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('X-XSS-Protection', '0');

  if (req.query.overlay !== '1') {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }

  if (!req.path.startsWith('/auth/')) {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: https://static-cdn.jtvnw.net https://cdn.7tv.app https://cdn.betterttv.net https://cdn.frankerfacez.com https://files.kick.com https://yt3.ggpht.com https://yt3.googleusercontent.com https://*.tiktokcdn.com https://*.tiktokcdn-us.com https://*.tiktokcdn-eu.com https://api.dicebear.com https://*.googleusercontent.com",
        "connect-src 'self' ws: wss:",
        "frame-src 'self' https://www.twitch.tv",
        "object-src 'none'",
        "base-uri 'self'",
      ].join('; ')
    );
  }
  next();
});

app.use((req, res, next) => {
  cors({
    origin: (origin, cb) => {
      if (isAllowedOrigin(origin, req.headers.host)) return cb(null, true);
      cb(new Error('Origin not allowed by MultiChat Studio CORS policy'));
    },
    credentials: true,
    methods: ['GET', 'POST'],
  })(req, res, next);
});

app.use(express.json({ limit: '64kb' }));

// Health check endpoint for Render / uptime monitors (minimal info in public mode)
app.get('/healthz', (_req, res) => {
  if (store.isPublicMode()) {
    return res.json({ ok: true });
  }
  res.json({ ok: true, mode: 'local', ...sessionManager.getStats() });
});

// Serve static assets BEFORE sessionMiddleware so bots/crawlers hitting assets don't mint cookies
const clientDist = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
}

// Public metadata endpoint (no session cookie minted; powers Download CTA on Landing Page)
app.get('/api/meta', (_req, res) => {
  res.json({
    desktopMode: IS_DESKTOP,
    publicMode: store.isPublicMode(),
    downloadUrl: DOWNLOAD_URL,
    tipUrl: TIP_URL,
    version: getAppVersion(),
  });
});

// Check GitHub Releases for newer MultiChat Studio version
app.get('/api/updates/check', createRateLimiter('updates', 12, 60_000), async (req, res) => {
  const force = req.query.force === '1';
  const info = await checkForUpdates({ force });
  res.json(info);
});

// Attach signed HttpOnly per-user session cookie on interactive routes (/api, /auth)
app.use(['/api', '/auth'], (req, res, next) => {
  if (req.path === '/meta' || req.path === '/updates/check') return next();
  return sessionMiddleware(req, res, next);
});

// Origin & CSRF verification for ALL /api mutations (including /api/updates/install!)
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin, req.headers.host)) {
    return res.status(403).json({ error: 'Blocked cross-origin request.' });
  }
  if (req.method === 'POST') {
    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'none') {
      return res.status(403).json({ error: 'Cross-site API request rejected.' });
    }
  }
  next();
});

// Desktop-only 1-click installer download & launch (now strictly protected by Origin/CSRF middleware!)
app.post('/api/updates/install', createRateLimiter('update-install', 3, 60_000), async (_req, res) => {
  if (!IS_DESKTOP || typeof desktopInstallHandler !== 'function') {
    return res.status(400).json({
      error: 'In-app installation is only available inside the Windows Desktop App.',
    });
  }
  try {
    const { destPath, version } = await downloadLatestInstaller();
    res.json({ ok: true, version, message: `Installer v${version} downloaded. Launching setup...` });
    setTimeout(() => {
      desktopInstallHandler(destPath);
    }, 350);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 8 * 1024, // 8KB max client frame (protects against WS memory DoS)
  verifyClient: ({ origin, req }) => isAllowedOrigin(origin, req.headers.host),
});

// 25s WebSocket heartbeat keeps 12h+ streams alive through Render's load balancer & prunes zombie sockets
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {}
  }
}, 25_000).unref();

// ======================== MULTI-TENANT OAUTH ROUTES ========================
app.use(
  '/auth',
  createAuthRouter({
    onAccountConnected: (userId, platform, account) => {
      const session = sessionManager.getOrCreate(userId);
      session.broadcast({ type: 'accounts_update', data: store.getSafeAccounts(userId) });
      if (platform === 'twitch' && account?.username) {
        session.connectors.twitch.connect(account.username);
      } else if (platform === 'kick' && account?.username) {
        session.connectors.kick.connect(account.username);
      } else if (platform === 'youtube') {
        session.connectors.youtube.connect('');
      }
    },
  })
);

// ======================== MULTI-TENANT REST API ========================
app.get('/api/bootstrap', (req, res) => {
  const session = sessionManager.getOrCreate(req.userId);
  res.json(session.getSnapshot());
});

app.post('/api/credentials/:platform', createRateLimiter('creds', 20, 60_000), (req, res) => {
  if (store.isPublicMode()) {
    return res.status(403).json({
      error: 'Server OAuth credentials cannot be modified from the browser in public mode.',
    });
  }
  const { platform } = req.params;
  if (!ALLOWED_PLATFORMS.has(platform)) {
    return res.status(400).json({ error: 'Unknown platform' });
  }
  store.setCredentials(platform, req.body || {});
  const summary = store.getSafeCredentialsSummary();
  sessionManager.broadcastAllCredentials(summary);
  res.json({ ok: true, credentials: summary });
});

app.post('/api/accounts/:platform/logout', (req, res) => {
  const { platform } = req.params;
  if (!ALLOWED_PLATFORMS.has(platform)) return res.status(400).json({ error: 'Unknown platform' });
  store.clearAccount(req.userId, platform);
  const session = sessionManager.getOrCreate(req.userId);
  session.connectors[platform].disconnect();
  const safeAccounts = store.getSafeAccounts(req.userId);
  session.broadcast({ type: 'accounts_update', data: safeAccounts });
  res.json({ ok: true, accounts: safeAccounts });
});

app.post('/api/connect/:platform', createRateLimiter('connect', 15, 60_000), async (req, res) => {
  const { platform } = req.params;
  const channel = typeof req.body?.channel === 'string' ? req.body.channel.trim().slice(0, 200) : '';
  if (!ALLOWED_PLATFORMS.has(platform)) return res.status(400).json({ error: 'Unknown platform' });

  const session = sessionManager.getOrCreate(req.userId);
  try {
    await session.connectors[platform].connect(channel);
    res.json({ ok: true, status: session.connectors[platform].getStatus() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/disconnect/:platform', (req, res) => {
  const { platform } = req.params;
  if (!ALLOWED_PLATFORMS.has(platform)) return res.status(400).json({ error: 'Unknown platform' });
  const session = sessionManager.getOrCreate(req.userId);
  session.connectors[platform].disconnect();
  res.json({ ok: true, status: session.connectors[platform].getStatus() });
});

app.post('/api/send', createRateLimiter('send', 40, 60_000), async (req, res) => {
  const { platforms, text, replyTo } = req.body || {};
  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Message text is required.' });
  }
  const trimmed = text.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 500);
  if (!trimmed) {
    return res.status(400).json({ error: 'Message text is required.' });
  }
  const targets =
    Array.isArray(platforms) && platforms.length
      ? platforms.filter((p) => ALLOWED_PLATFORMS.has(p))
      : ['twitch'];

  const session = sessionManager.getOrCreate(req.userId);
  const results = await session.sendMessage({ platforms: targets, text: trimmed, replyTo });
  res.json({ ok: Object.values(results).some((r) => r.ok), results });
});

app.post('/api/moderate', createRateLimiter('moderate', 30, 60_000), async (req, res) => {
  const { platform, action, messageId, userId: targetUserId, username, duration } = req.body || {};
  if (!ALLOWED_PLATFORMS.has(platform)) return res.status(400).json({ error: 'Unknown platform' });
  if (!ALLOWED_MOD_ACTIONS.has(action)) return res.status(400).json({ error: 'Invalid moderation action' });

  const safeDuration = Math.max(1, Math.min(1_209_600, Number(duration || 600) || 600));
  const session = sessionManager.getOrCreate(req.userId);
  const conn = session.connectors[platform];

  if (messageId?.startsWith('sim-') || session.simulator.isRunning()) {
    if (action === 'delete' && messageId) {
      session.handleMessageDelete(platform, { messageId });
      return res.json({ ok: true, simulated: true });
    }
    if ((action === 'timeout' || action === 'ban') && username) {
      session.handleMessageDelete(platform, { username });
      return res.json({ ok: true, simulated: true });
    }
  }

  try {
    if (typeof conn.moderate !== 'function') {
      throw new Error(`Moderation is not supported via public API on ${platform}.`);
    }
    const result = await conn.moderate({ action, messageId, userId: targetUserId, duration: safeDuration });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/preferences', (req, res) => {
  const updated = store.updatePreferences(req.userId, req.body || {});
  const session = sessionManager.getOrCreate(req.userId);
  session.broadcast({ type: 'preferences_update', data: updated });
  res.json({ ok: true, preferences: updated });
});

app.post('/api/preferences/reset', (req, res) => {
  const reset = store.resetPreferences(req.userId);
  const session = sessionManager.getOrCreate(req.userId);
  session.broadcast({ type: 'preferences_update', data: reset });
  res.json({ ok: true, preferences: reset });
});

app.post('/api/overlay-token/rotate', createRateLimiter('rotate', 10, 60_000), (req, res) => {
  const token = store.rotateOverlayToken(req.userId);
  const session = sessionManager.getOrCreate(req.userId);
  session.broadcast({ type: 'overlay_token_update', data: { overlayToken: token } });
  res.json({ ok: true, overlayToken: token });
});

// RGPD Art. 15 & 20 — Data Access & Portability Export
app.get('/api/account/export', createRateLimiter('export', 10, 60_000), (req, res) => {
  const payload = store.exportUserData(req.userId);
  res.setHeader('Content-Disposition', 'attachment; filename="multichat-studio-my-data.json"');
  res.setHeader('Cache-Control', 'no-store');
  res.json(payload);
});

// RGPD Art. 17 — Right to Erasure (disconnects all streams, wipes all stored data & clears session cookie)
app.post('/api/account/delete-all', createRateLimiter('delete', 5, 60_000), (req, res) => {
  sessionManager.destroySession(req.userId);
  store.deleteUser(req.userId);
  if (IS_DESKTOP) {
    store.clearAllCredentials();
  }
  const isHttps =
    req.secure ||
    req.headers['x-forwarded-proto'] === 'https' ||
    (process.env.APP_URL || '').startsWith('https://');
  const clearCookie = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    ...(isHttps ? ['Secure'] : []),
  ].join('; ');
  res.setHeader('Set-Cookie', clearCookie);
  res.json({ ok: true, message: 'All your stored session data, tokens, and preferences have been permanently deleted.' });
});

app.post('/api/pin', (req, res) => {
  const session = sessionManager.getOrCreate(req.userId);
  const raw = req.body?.message;
  if (raw === null) {
    session.pinnedMessage = null;
  } else if (raw && typeof raw === 'object' && typeof raw.id === 'string') {
    // Prefer exact server-verified message from user's own history; fallback to strictly sanitized minimal fields
    const existing = session.messageHistory.find((m) => m.id === raw.id);
    if (existing) {
      session.pinnedMessage = existing;
    } else if (typeof raw.text === 'string' && ALLOWED_PLATFORMS.has(raw.platform)) {
      session.pinnedMessage = {
        id: raw.id.slice(0, 128),
        platform: raw.platform,
        channel: String(raw.channel || '').slice(0, 80),
        timestamp: Date.now(),
        author: {
          id: String(raw.author?.id || '').slice(0, 128),
          username: String(raw.author?.username || 'viewer').slice(0, 64),
          displayName: String(raw.author?.displayName || 'Viewer').slice(0, 64),
          color: /^#[0-9a-f]{3,6}$/i.test(raw.author?.color || '') ? raw.author.color : '#a855f7',
          badges: [],
        },
        text: raw.text.slice(0, 500),
        segments: [{ type: 'text', text: raw.text.slice(0, 500) }],
        eventType: 'chat',
        highlights: {},
      };
    }
  }
  session.broadcast({ type: 'pin_update', data: session.pinnedMessage });
  res.json({ ok: true, pinnedMessage: session.pinnedMessage });
});

app.post('/api/messages/clear', (req, res) => {
  const session = sessionManager.getOrCreate(req.userId);
  session.messageHistory.length = 0;
  session.pinnedMessage = null;
  session.broadcast({ type: 'clear' });
  res.json({ ok: true });
});

app.post('/api/simulator/toggle', (req, res) => {
  const session = sessionManager.getOrCreate(req.userId);
  const desired = req.body?.running;
  if (desired === true || (desired === undefined && !session.simulator.isRunning())) {
    session.simulator.start();
  } else {
    session.simulator.stop();
  }
  res.json({ ok: true, running: session.simulator.isRunning() });
});

app.post('/api/simulator/trigger', (req, res) => {
  const session = sessionManager.getOrCreate(req.userId);
  const kind = typeof req.body?.kind === 'string' ? req.body.kind.slice(0, 40) : 'random';
  session.simulator.triggerEvent(kind);
  res.json({ ok: true });
});

// ======================== MULTI-TENANT WEBSOCKET HUB ========================
wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
  const overlayToken = url.searchParams.get('overlayToken');

  let userId = null;
  let isOverlay = false;

  if (overlayToken) {
    userId = store.findUserIdByOverlayToken(overlayToken);
    isOverlay = true;
  }
  if (!userId && IS_DESKTOP) {
    userId = DESKTOP_USER_ID;
  }
  if (!userId) {
    userId = getUserIdFromCookieHeader(req.headers.cookie);
  }

  if (!userId) {
    ws.close(4001, 'Session required');
    return;
  }

  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  const session = sessionManager.getOrCreate(userId);
  session.attachWebSocket(ws, { isOverlay });
});

// ======================== SPA FALLBACK ========================
if (fs.existsSync(clientDist)) {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/auth/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// Global error handler — never leak stack traces or internal paths
app.use((err, _req, res, _next) => {
  if (err?.message?.includes('CORS policy')) {
    return res.status(403).json({ error: 'Cross-origin request blocked.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Payload too large.' });
  }
  return res.status(400).json({ error: 'Invalid request.' });
});

function isPortOccupied(host, port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    socket.setTimeout(350);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      resolve(false);
    });
  });
}

export async function startServer() {
  if (!IS_CLOUD && !IS_DESKTOP) {
    const [ipv4InUse, ipv6InUse] = await Promise.all([
      isPortOccupied('127.0.0.1', PORT),
      isPortOccupied('::1', PORT),
    ]);

    if (ipv4InUse || ipv6InUse) {
      console.error(`\n❌ Port ${PORT} is already in use by another process (${ipv6InUse ? '[::1]' : '127.0.0.1'}:${PORT}).`);
      console.error(`   Opening http://localhost:${PORT} would load that other app instead of MultiChat Studio.`);
      console.error(`   Fix: Stop the other app on port ${PORT}, or start on another port (e.g. $env:PORT=3005; npm start).\n`);
      process.exit(1);
    }
  }

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(PORT, HOST, () => {
      const displayUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`;
      console.log(
        `\n🚀 MultiChat Studio (${IS_DESKTOP ? 'DESKTOP' : store.isPublicMode() ? 'PUBLIC MULTI-TENANT' : 'LOCAL'}) running on ${HOST}:${PORT}`
      );
      console.log(`   Landing: ${displayUrl}/`);
      console.log(`   Studio:  ${displayUrl}/studio`);
      console.log(`   Health:  ${displayUrl}/healthz\n`);
      resolve({ server, port: PORT, host: HOST, url: displayUrl });
    });
  });
}

export function stopServer() {
  try {
    store.flushPendingSave();
  } catch {}
  try {
    wss.close();
  } catch {}
  try {
    server.close();
  } catch {}
}

// Auto-start when invoked directly via `node server/index.js`
const isDirectRun =
  process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isDirectRun) {
  startServer();
}
