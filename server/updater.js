import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_OWNER = 'muk365';
const REPO_NAME = 'multichat';
const LATEST_RELEASE_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const ALLOWED_DOWNLOAD_PREFIXES = [
  `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/`,
  'https://objects.githubusercontent.com/',
  'https://release-assets.githubusercontent.com/',
];

let cachedCheck = null;
let cachedAt = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;

export function getAppVersion() {
  try {
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../package.json'), 'utf8')
    );
    return String(pkg.version || '1.0.0');
  } catch {
    return '1.0.0';
  }
}

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

export async function checkForUpdates({ force = false } = {}) {
  const currentVersion = getAppVersion();
  if (!force && cachedCheck && Date.now() - cachedAt < CACHE_TTL_MS) {
    return cachedCheck;
  }

  try {
    const resp = await fetch(LATEST_RELEASE_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `MultiChat-Studio/${currentVersion}`,
      },
    });

    if (resp.status === 404) {
      const result = {
        ok: true,
        currentVersion,
        latestVersion: currentVersion,
        updateAvailable: false,
        releaseName: '',
        releaseNotes: '',
        downloadUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
        releasePageUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases`,
        publishedAt: null,
      };
      cachedCheck = result;
      cachedAt = Date.now();
      return result;
    }

    if (!resp.ok) {
      throw new Error(`GitHub API responded with status ${resp.status}`);
    }

    const rel = await resp.json();
    const latestVersion = String(rel.tag_name || currentVersion).replace(/^v/i, '');
    const assets = Array.isArray(rel.assets) ? rel.assets : [];

    // Prefer the NSIS Setup installer .exe, fallback to Portable .exe, fallback to Release page
    const setupAsset =
      assets.find((a) => /setup.*\.exe$/i.test(a.name || '')) ||
      assets.find((a) => /\.exe$/i.test(a.name || ''));

    const updateAvailable = compareSemver(latestVersion, currentVersion) > 0;

    const result = {
      ok: true,
      currentVersion,
      latestVersion,
      updateAvailable,
      releaseName: rel.name || `v${latestVersion}`,
      releaseNotes: String(rel.body || '').slice(0, 1200),
      downloadUrl:
        setupAsset?.browser_download_url ||
        rel.html_url ||
        `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`,
      assetName: setupAsset?.name || '',
      assetSize: setupAsset?.size || 0,
      releasePageUrl: rel.html_url || `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`,
      publishedAt: rel.published_at || null,
    };

    cachedCheck = result;
    cachedAt = Date.now();
    return result;
  } catch (err) {
    return {
      ok: false,
      currentVersion,
      latestVersion: currentVersion,
      updateAvailable: false,
      error: err.message || 'Unable to check for updates right now.',
      releasePageUrl: `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`,
    };
  }
}

function isTrustedReleaseUrl(urlStr) {
  return (
    typeof urlStr === 'string' &&
    ALLOWED_DOWNLOAD_PREFIXES.some((prefix) => urlStr.startsWith(prefix))
  );
}

export async function downloadLatestInstaller() {
  const info = await checkForUpdates({ force: true });
  if (!info.ok || !info.downloadUrl || !info.downloadUrl.endsWith('.exe')) {
    throw new Error('No Windows installer (.exe) found in the latest GitHub Release yet.');
  }
  if (!isTrustedReleaseUrl(info.downloadUrl)) {
    throw new Error('Untrusted download URL blocked.');
  }

  const resp = await fetch(info.downloadUrl, {
    redirect: 'follow',
    headers: { 'User-Agent': `MultiChat-Studio/${info.currentVersion}` },
  });
  if (!resp.ok || !resp.body) {
    throw new Error(`Failed to download update installer (${resp.status}).`);
  }
  if (!isTrustedReleaseUrl(resp.url)) {
    throw new Error('Redirected update URL failed trust check.');
  }

  const safeFileName = `MultiChat-Studio-Setup-${info.latestVersion.replace(/[^0-9a-zA-Z.-]/g, '')}.exe`;
  const destPath = path.join(os.tmpdir(), safeFileName);
  await pipeline(Readable.fromWeb(resp.body), fs.createWriteStream(destPath));
  return { destPath, version: info.latestVersion };
}
