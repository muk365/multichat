import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '../.data');
const SESSION_KEY_FILE = path.join(DATA_DIR, '.session.key');
export const SESSION_COOKIE_NAME = 'mc_sid';
export const DESKTOP_USER_ID = '00000000-0000-4000-8000-000000000001';

export function isDesktopMode() {
  return process.env.DESKTOP_MODE === 'true';
}

function getSessionSecret() {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  if (fs.existsSync(SESSION_KEY_FILE)) {
    const saved = fs.readFileSync(SESSION_KEY_FILE, 'utf8').trim();
    if (saved.length >= 32) return saved;
  }
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(SESSION_KEY_FILE, secret, { encoding: 'utf8', mode: 0o600 });
  return secret;
}

const SESSION_SECRET = getSessionSecret();

function signUserId(userId) {
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(userId)
    .digest('base64url');
  return `${userId}.${sig}`;
}

function verifySignedToken(token) {
  if (!token || typeof token !== 'string') return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const userId = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!/^[a-f0-9-]{36}$/i.test(userId)) return null;

  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(userId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return userId;
}

export function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k) {
      try {
        map[k] = decodeURIComponent(v);
      } catch {
        map[k] = v;
      }
    }
  }
  return map;
}

export function getUserIdFromCookieHeader(cookieHeader) {
  if (isDesktopMode()) return DESKTOP_USER_ID;
  const cookies = parseCookies(cookieHeader);
  return verifySignedToken(cookies[SESSION_COOKIE_NAME]);
}

function buildCookieString(userId, isHttps) {
  const value = signUserId(userId);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 24 * 90}`, // 90 days
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function sessionMiddleware(req, res, next) {
  if (isDesktopMode()) {
    req.userId = DESKTOP_USER_ID;
    return next();
  }
  let userId = getUserIdFromCookieHeader(req.headers.cookie);
  if (!userId) {
    userId = crypto.randomUUID();
    const isHttps =
      req.secure ||
      req.headers['x-forwarded-proto'] === 'https' ||
      (process.env.APP_URL || '').startsWith('https://');
    res.append('Set-Cookie', buildCookieString(userId, isHttps));
  }
  req.userId = userId;
  next();
}
