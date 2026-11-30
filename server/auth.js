import crypto from 'node:crypto';
import express from 'express';
import { store } from './store.js';

const pendingStates = new Map();

function getBaseUrls(req) {
  const proto = req.headers['x-forwarded-proto']?.toString().split(',')[0] || req.protocol;
  const derivedAppUrl = `${proto}://${req.get('host')}`;
  const appUrl = (process.env.APP_URL || derivedAppUrl).replace(/\/$/, '');
  const clientUrl = (process.env.CLIENT_URL || appUrl).replace(/\/$/, '');
  return { appUrl, clientUrl };
}

function generatePKCE() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

function createState(platform, userId, extra = {}) {
  const state = crypto.randomBytes(16).toString('hex');
  pendingStates.set(state, { platform, userId, createdAt: Date.now(), ...extra });
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [k, v] of pendingStates.entries()) {
    if (v.createdAt < cutoff) pendingStates.delete(k);
  }
  return state;
}

function consumeState(state, expectedPlatform) {
  const entry = pendingStates.get(state);
  if (!entry || entry.platform !== expectedPlatform) return null;
  pendingStates.delete(state);
  return entry;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(val) {
  return JSON.stringify(val ?? '').replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function sendPopupResult(res, { ok, platform, message, clientUrl }) {
  const allowedPlatforms = new Set(['twitch', 'youtube', 'kick', 'tiktok']);
  const cleanPlatform = allowedPlatforms.has(platform) ? platform : 'platform';
  const cleanMessage = String(message || '').slice(0, 400);

  let targetOrigin = 'http://localhost:3001';
  let safeRedirect = '/studio';
  try {
    const parsed = new URL(clientUrl || 'http://localhost:3001');
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      targetOrigin = parsed.origin;
      safeRedirect = `${parsed.origin}/studio`;
    }
  } catch {}

  const safeMsgJson = safeJsonForScript(cleanMessage);
  const safePlatformJson = safeJsonForScript(cleanPlatform);
  const safeOriginJson = safeJsonForScript(targetOrigin);
  const safeRedirectJson = safeJsonForScript(safeRedirect);

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>MultiChat Studio — ${escapeHtml(cleanPlatform.toUpperCase())} Login</title>
    <style>
      body { font-family: Inter, system-ui, sans-serif; background: #09090d; color: #f4f4f5; display: grid; place-items: center; min-height: 100vh; margin: 0; }
      .card { background: #12121a; border: 1px solid #27272a; border-radius: 16px; padding: 28px 32px; max-width: 420px; text-align: center; box-shadow: 0 20px 60px rgba(0,0,0,0.6); }
      .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; margin-bottom: 12px; background: ${ok ? '#052e16' : '#450a0a'}; color: ${ok ? '#4ade80' : '#f87171'}; }
      h2 { margin: 0 0 8px; font-size: 18px; }
      p { margin: 0 0 18px; color: #a1a1aa; font-size: 14px; line-height: 1.5; }
      button { background: #7c3aed; color: white; border: 0; border-radius: 10px; padding: 10px 18px; font-weight: 600; cursor: pointer; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="badge">${ok ? 'Connected' : 'Authentication Failed'}</div>
      <h2>${escapeHtml(ok ? `${cleanPlatform.toUpperCase()} account connected!` : `${cleanPlatform.toUpperCase()} login error`)}</h2>
      <p>${escapeHtml(cleanMessage || (ok ? 'You can return to MultiChat Studio.' : 'Please check your OAuth credentials and redirect URI.'))}</p>
      <button onclick="window.close()">Close Window</button>
    </div>
    <script>
      try {
        if (window.opener) {
          window.opener.postMessage({ type: 'MULTICHAT_OAUTH', ok: ${Boolean(ok)}, platform: ${safePlatformJson}, message: ${safeMsgJson} }, ${safeOriginJson});
          setTimeout(() => window.close(), ${ok ? 900 : 3500});
        } else if (${Boolean(ok)} && ${process.env.DESKTOP_MODE !== 'true'}) {
          setTimeout(() => { window.location.href = ${safeRedirectJson}; }, 1200);
        }
      } catch (e) {}
    </script>
  </body>
</html>`);
}

export async function refreshTwitchToken(userId) {
  const acc = store.getAccount(userId, 'twitch');
  const creds = store.getCredentials('twitch');
  if (!acc?.refreshToken || !creds.clientId || !creds.clientSecret) return null;

  const resp = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: acc.refreshToken,
    }),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const updated = {
    ...acc,
    accessToken: data.access_token,
    refreshToken: data.refresh_token || acc.refreshToken,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  store.setAccount(userId, 'twitch', updated);
  return updated;
}

export async function refreshYouTubeToken(userId) {
  const acc = store.getAccount(userId, 'youtube');
  const creds = store.getCredentials('youtube');
  if (!acc?.refreshToken || !creds.clientId || !creds.clientSecret) return null;

  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: acc.refreshToken,
    }),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const updated = {
    ...acc,
    accessToken: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  store.setAccount(userId, 'youtube', updated);
  return updated;
}

export async function refreshKickToken(userId) {
  const acc = store.getAccount(userId, 'kick');
  const creds = store.getCredentials('kick');
  if (!acc?.refreshToken || !creds.clientId || !creds.clientSecret) return null;

  const resp = await fetch('https://id.kick.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      grant_type: 'refresh_token',
      refresh_token: acc.refreshToken,
    }),
  });
  if (!resp.ok) return null;
  const data = await resp.json();
  const updated = {
    ...acc,
    accessToken: data.access_token,
    refreshToken: data.refresh_token || acc.refreshToken,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
  };
  store.setAccount(userId, 'kick', updated);
  return updated;
}

export function createAuthRouter({ onAccountConnected }) {
  const router = express.Router();

  // ======================== TWITCH OAUTH 2.0 ========================
  router.get('/twitch', (req, res) => {
    const creds = store.getCredentials('twitch');
    const { appUrl, clientUrl } = getBaseUrls(req);
    if (!creds.clientId || !creds.clientSecret) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'twitch',
        message: 'Twitch OAuth is not configured on this server yet.',
        clientUrl,
      });
    }
    const redirectUri = `${appUrl}/auth/twitch/callback`;
    const state = createState('twitch', req.userId, { redirectUri, clientUrl });
    const scopes = [
      'chat:read',
      'chat:edit',
      'user:read:chat',
      'user:write:chat',
      'moderator:manage:chat_messages',
      'moderator:manage:banned_users',
      'moderator:manage:announcements',
      'channel:read:redemptions',
      'channel:read:subscriptions',
      'bits:read',
    ].join(' ');

    const url = new URL('https://id.twitch.tv/oauth2/authorize');
    url.searchParams.set('client_id', creds.clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', scopes);
    url.searchParams.set('state', state);
    url.searchParams.set('force_verify', 'true');
    res.redirect(url.toString());
  });

  router.get('/twitch/callback', async (req, res) => {
    const { code, state, error, error_description } = req.query;
    const saved = consumeState(String(state || ''), 'twitch');
    const clientUrl = saved?.clientUrl || process.env.CLIENT_URL || '/';

    if (error || !code || !saved || saved.userId !== req.userId) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'twitch',
        message: String(error_description || error || 'Invalid OAuth state or session mismatch. Please try signing in again.'),
        clientUrl,
      });
    }

    try {
      const creds = store.getCredentials('twitch');
      const tokenResp = await fetch('https://id.twitch.tv/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code: String(code),
          grant_type: 'authorization_code',
          redirect_uri: saved.redirectUri,
        }),
      });
      const tokenData = await tokenResp.json();
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.message || 'Failed to exchange Twitch authorization code');
      }

      const userResp = await fetch('https://api.twitch.tv/helix/users', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Client-Id': creds.clientId,
        },
      });
      const userData = await userResp.json();
      const user = userData.data?.[0];
      if (!user) throw new Error('Unable to load Twitch user profile');

      const account = {
        id: user.id,
        username: user.login,
        displayName: user.display_name || user.login,
        avatar: user.profile_image_url,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        scopes: tokenData.scope || [],
        canSend: true,
        connectedAt: Date.now(),
      };
      store.setAccount(saved.userId, 'twitch', account);
      onAccountConnected?.(saved.userId, 'twitch', account);

      return sendPopupResult(res, {
        ok: true,
        platform: 'twitch',
        message: `Signed in as ${account.displayName} (@${account.username}). Connecting to your Twitch chat...`,
        clientUrl,
      });
    } catch (err) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'twitch',
        message: err.message,
        clientUrl,
      });
    }
  });

  // ======================== YOUTUBE (GOOGLE) OAUTH 2.0 ========================
  router.get('/youtube', (req, res) => {
    const creds = store.getCredentials('youtube');
    const { appUrl, clientUrl } = getBaseUrls(req);
    if (!creds.clientId || !creds.clientSecret) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'youtube',
        message: 'YouTube (Google) OAuth is not configured on this server yet.',
        clientUrl,
      });
    }
    const redirectUri = `${appUrl}/auth/youtube/callback`;
    const state = createState('youtube', req.userId, { redirectUri, clientUrl });
    // youtube.force-ssl covers reading channels/liveBroadcasts/liveChat + posting & moderating (single sensitive scope for easier Google OAuth verification)
    const scopes = [
      'https://www.googleapis.com/auth/youtube.force-ssl',
      'https://www.googleapis.com/auth/userinfo.profile',
    ].join(' ');

    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.searchParams.set('client_id', creds.clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', scopes);
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('prompt', 'consent');
    url.searchParams.set('state', state);
    res.redirect(url.toString());
  });

  router.get('/youtube/callback', async (req, res) => {
    const { code, state, error } = req.query;
    const saved = consumeState(String(state || ''), 'youtube');
    const clientUrl = saved?.clientUrl || process.env.CLIENT_URL || '/';

    if (error || !code || !saved || saved.userId !== req.userId) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'youtube',
        message: String(error || 'Invalid OAuth state or session mismatch. Please try signing in again.'),
        clientUrl,
      });
    }

    try {
      const creds = store.getCredentials('youtube');
      const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code: String(code),
          grant_type: 'authorization_code',
          redirect_uri: saved.redirectUri,
        }),
      });
      const tokenData = await tokenResp.json();
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'YouTube token exchange failed');
      }

      const chResp = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
      );
      const chData = await chResp.json();
      const ch = chData.items?.[0];

      const account = {
        id: ch?.id || 'youtube-user',
        channelId: ch?.id,
        username: ch?.snippet?.customUrl?.replace(/^@/, '') || ch?.snippet?.title || 'YouTubeCreator',
        displayName: ch?.snippet?.title || 'YouTube Creator',
        avatar: ch?.snippet?.thumbnails?.default?.url || '',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        scopes: (tokenData.scope || '').split(' ').filter(Boolean),
        canSend: true,
        connectedAt: Date.now(),
      };
      store.setAccount(saved.userId, 'youtube', account);
      onAccountConnected?.(saved.userId, 'youtube', account);

      return sendPopupResult(res, {
        ok: true,
        platform: 'youtube',
        message: `Signed in as ${account.displayName}. Ready for YouTube Live chat!`,
        clientUrl,
      });
    } catch (err) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'youtube',
        message: err.message,
        clientUrl,
      });
    }
  });

  // ======================== KICK OAUTH 2.1 (PKCE S256) ========================
  router.get('/kick', (req, res) => {
    const creds = store.getCredentials('kick');
    const { appUrl, clientUrl } = getBaseUrls(req);
    if (!creds.clientId || !creds.clientSecret) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'kick',
        message: 'Kick OAuth is not configured on this server yet.',
        clientUrl,
      });
    }
    const redirectUri = `${appUrl}/auth/kick/callback`;
    const { verifier, challenge } = generatePKCE();
    const state = createState('kick', req.userId, { redirectUri, clientUrl, verifier });
    const scopes = 'user:read channel:read chat:write moderation:ban';

    const url = new URL('https://id.kick.com/oauth/authorize');
    url.searchParams.set('client_id', creds.clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', scopes);
    url.searchParams.set('state', state);
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 'S256');
    res.redirect(url.toString());
  });

  router.get('/kick/callback', async (req, res) => {
    const { code, state, error, error_description } = req.query;
    const saved = consumeState(String(state || ''), 'kick');
    const clientUrl = saved?.clientUrl || process.env.CLIENT_URL || '/';

    if (error || !code || !saved || saved.userId !== req.userId) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'kick',
        message: String(error_description || error || 'Invalid Kick OAuth state or session mismatch. Please try signing in again.'),
        clientUrl,
      });
    }

    try {
      const creds = store.getCredentials('kick');
      const tokenResp = await fetch('https://id.kick.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: creds.clientId,
          client_secret: creds.clientSecret,
          code: String(code),
          grant_type: 'authorization_code',
          redirect_uri: saved.redirectUri,
          code_verifier: saved.verifier,
        }),
      });
      const tokenData = await tokenResp.json();
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.message || 'Kick token exchange failed');
      }

      const userResp = await fetch('https://api.kick.com/public/v1/users', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const userData = await userResp.json();
      const user = Array.isArray(userData.data) ? userData.data[0] : userData.data || userData;

      const account = {
        id: String(user?.user_id || user?.id || ''),
        username: user?.name || user?.username || 'kick_user',
        displayName: user?.name || user?.username || 'Kick Streamer',
        avatar: user?.profile_picture || '',
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        expiresAt: Date.now() + (tokenData.expires_in || 3600) * 1000,
        scopes: (tokenData.scope || '').split(' ').filter(Boolean),
        canSend: true,
        connectedAt: Date.now(),
      };
      store.setAccount(saved.userId, 'kick', account);
      onAccountConnected?.(saved.userId, 'kick', account);

      return sendPopupResult(res, {
        ok: true,
        platform: 'kick',
        message: `Signed in as ${account.displayName}. Connecting to Kick chat...`,
        clientUrl,
      });
    } catch (err) {
      return sendPopupResult(res, {
        ok: false,
        platform: 'kick',
        message: err.message,
        clientUrl,
      });
    }
  });

  return router;
}
