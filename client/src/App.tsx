import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Layers,
  Columns2,
  LayoutGrid,
  SlidersHorizontal,
  PlugZap,
  Sparkles,
  Search,
  Trash2,
  Zap,
  X,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Home,
  Download,
  RefreshCw,
  ArrowUpCircle,
} from 'lucide-react';
import type {
  AppSnapshot,
  ChatMessage,
  LayoutMode,
  Platform,
  Preferences,
} from './types';
import { PLATFORMS, PLATFORM_META, THEMES } from './types';
import { PlatformIcon } from './components/PlatformIcons';
import { ChatFeed } from './components/ChatFeed';
import { Composer } from './components/Composer';
import { ActivityFeed } from './components/ActivityFeed';
import { ConnectionsModal } from './components/ConnectionsModal';
import { CustomizeDrawer } from './components/CustomizeDrawer';
import { LandingPage } from './components/LandingPage';
import {
  LegalPages,
  DiscordIcon,
  DISCORD_URL,
  OWNER_NAME,
  type LegalTab,
} from './components/LegalPages';
import { SupportWidget } from './components/SupportWidget';
import { DownloadModal, type ReleaseDownloads } from './components/DownloadModal';
import { playAlertSound } from './utils/sounds';
import {
  createInitialStaticSnapshot,
  createDemoMessage,
  createSelfDemoMessage,
  DEFAULT_DEMO_PREFERENCES,
  saveDemoPreferences,
} from './utils/staticDemo';

function isJsonResponse(resp: Response): boolean {
  return (
    resp.ok &&
    (resp.headers.get('content-type') || '').toLowerCase().includes('application/json')
  );
}

function formatBytesMb(bytes?: number): string | undefined {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const DEFAULT_RELEASES_URL = 'https://github.com/muk365/multichat/releases/latest';

function isNewerSemver(latest: string, current: string): boolean {
  const a = latest.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const b = current.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

type AppView = 'landing' | 'studio' | LegalTab;

function pathToView(pathname: string): AppView {
  if (pathname.startsWith('/studio')) return 'studio';
  if (pathname.startsWith('/privacy')) return 'privacy';
  if (pathname.startsWith('/terms')) return 'terms';
  if (pathname.startsWith('/legal')) return 'legal';
  return 'landing';
}

interface UpdateInfo {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  releaseName?: string;
  downloadUrl?: string;
  releasePageUrl?: string;
  error?: string;
}

interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

export function App() {
  const isOverlay = useMemo(
    () => new URLSearchParams(window.location.search).get('overlay') === '1',
    []
  );

  const [view, setView] = useState<AppView>(() => {
    if (new URLSearchParams(window.location.search).get('overlay') === '1') return 'studio';
    return pathToView(window.location.pathname);
  });

  useEffect(() => {
    const onPop = () => {
      if (new URLSearchParams(window.location.search).get('overlay') === '1') {
        setView('studio');
      } else {
        setView(pathToView(window.location.pathname));
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigateTo = useCallback((next: AppView) => {
    const pathMap: Record<AppView, string> = {
      landing: '/',
      studio: '/studio',
      privacy: '/privacy',
      terms: '/terms',
      legal: '/legal',
    };
    const nextPath = pathMap[next];
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [appMeta, setAppMeta] = useState<{
    downloadUrl: string;
    tipUrl: string;
    version: string;
    desktopMode: boolean;
    downloads: ReleaseDownloads;
  }>({
    downloadUrl: DEFAULT_RELEASES_URL,
    tipUrl: 'https://ko-fi.com/muk365',
    version: '1.0.2',
    desktopMode: false,
    downloads: {
      version: '1.0.2',
      releasesPageUrl: DEFAULT_RELEASES_URL,
      installerUrl: DEFAULT_RELEASES_URL,
      portableUrl: DEFAULT_RELEASES_URL,
    },
  });
  const [wsConnected, setWsConnected] = useState(false);
  const [staticMode, setStaticMode] = useState(false);
  const staticModeRef = useRef(false);

  useEffect(() => {
    const fetchGitHubReleaseAssets = () => {
      fetch('https://api.github.com/repos/muk365/multichat/releases/latest', {
        headers: { Accept: 'application/vnd.github+json' },
      })
        .then((gh) => (gh.ok ? gh.json() : null))
        .then((rel) => {
          if (!rel?.tag_name) return;
          const latestVer = String(rel.tag_name).replace(/^v/i, '');
          const assets: Array<{ name?: string; browser_download_url?: string; size?: number }> =
            Array.isArray(rel.assets) ? rel.assets : [];
          const installer = assets.find(
            (a) => typeof a.name === 'string' && /setup/i.test(a.name) && a.name.endsWith('.exe')
          );
          const portable = assets.find(
            (a) => typeof a.name === 'string' && /portable/i.test(a.name) && a.name.endsWith('.exe')
          );
          const releasePage = rel.html_url || DEFAULT_RELEASES_URL;
          setAppMeta((prev) => ({
            ...prev,
            version: latestVer || prev.version,
            downloadUrl: releasePage,
            downloads: {
              version: latestVer || prev.version,
              releasesPageUrl: releasePage,
              installerUrl: installer?.browser_download_url || releasePage,
              installerName: installer?.name,
              installerSize: formatBytesMb(installer?.size),
              portableUrl: portable?.browser_download_url || releasePage,
              portableName: portable?.name,
              portableSize: formatBytesMb(portable?.size),
            },
          }));
        })
        .catch(() => {});
    };

    fetch('/api/meta')
      .then((r) => (isJsonResponse(r) ? r.json() : null))
      .then((data) => {
        if (data) {
          const ver = data.version || '1.0.2';
          const fallbackUrl = data.downloadUrl || DEFAULT_RELEASES_URL;
          setAppMeta((prev) => ({
            ...prev,
            downloadUrl: fallbackUrl,
            tipUrl: data.tipUrl || 'https://ko-fi.com/muk365',
            version: ver,
            desktopMode: Boolean(data.desktopMode),
            downloads: {
              ...prev.downloads,
              version: ver,
              releasesPageUrl: fallbackUrl,
              installerUrl: fallbackUrl,
              portableUrl: fallbackUrl,
            },
          }));
          if (!data.desktopMode) fetchGitHubReleaseAssets();
          return;
        }
        // Static CDN mode (e.g. Netlify) — load both Installer & Portable URLs from GitHub Releases
        fetchGitHubReleaseAssets();
      })
      .catch(() => {
        fetchGitHubReleaseAssets();
      });
  }, []);
  const [connectionsOpen, setConnectionsOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightsOnly, setHighlightsOnly] = useState(false);
  const [demoBannerDismissed, setDemoBannerDismissed] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const prefsRef = useRef<Preferences | null>(null);
  if (snapshot?.preferences) prefsRef.current = snapshot.preferences;

  const pushToast = useCallback((kind: Toast['kind'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, kind, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // Apply CSS custom properties whenever theme changes
  useEffect(() => {
    if (!snapshot?.preferences) return;
    const t = THEMES[snapshot.preferences.theme] || THEMES.obsidian;
    const root = document.documentElement;
    root.style.setProperty('--mc-bg', isOverlay ? 'transparent' : t.bg);
    root.style.setProperty('--mc-surface', t.surface);
    root.style.setProperty('--mc-surface-alt', t.surfaceAlt);
    root.style.setProperty('--mc-border', t.border);
    root.style.setProperty('--mc-text', t.text);
    root.style.setProperty('--mc-muted', t.muted);
    if (isOverlay) {
      document.body.style.background = 'transparent';
    } else {
      document.body.style.background = t.bg;
    }
  }, [snapshot?.preferences?.theme, isOverlay]);

  // Play Web Audio chimes on incoming highlighted events
  const maybePlaySound = useCallback((msg: ChatMessage) => {
    const prefs = prefsRef.current;
    if (!prefs || !prefs.sounds.enabled || isOverlay) return;
    if (msg.isSelf) return;

    const vol = prefs.sounds.volume;
    if ((msg.eventType === 'watch_streak' || msg.highlights.watchStreak) && prefs.sounds.onWatchStreak) {
      playAlertSound('watch_streak', vol);
    } else if (msg.highlights.monetized && prefs.sounds.onMonetized) {
      playAlertSound('monetized', vol);
    } else if (msg.highlights.firstMessage && prefs.sounds.onFirstMessage) {
      playAlertSound('first_message', vol);
    } else if (prefs.sounds.onMention && prefs.keywords.length > 0) {
      const lower = msg.text.toLowerCase();
      if (prefs.keywords.some((kw) => kw && lower.includes(kw.toLowerCase()))) {
        playAlertSound('mention', vol);
      }
    }
  }, [isOverlay]);

  // Listen for OAuth popup completion messages (strictly verified origin)
  useEffect(() => {
    const allowedOrigins = new Set([
      window.location.origin,
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      'http://localhost:17432',
      'http://127.0.0.1:17432',
    ]);
    const handler = (ev: MessageEvent) => {
      if (!allowedOrigins.has(ev.origin)) return;
      if (ev.data?.type === 'MULTICHAT_OAUTH') {
        pushToast(
          ev.data.ok ? 'success' : 'error',
          ev.data.message || `${ev.data.platform} authentication ${ev.data.ok ? 'succeeded' : 'failed'}`
        );
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [pushToast]);

  const overlayTokenParam = useMemo(
    () => new URLSearchParams(window.location.search).get('token') || '',
    []
  );

  // Real-time WebSocket connection with session cookie bootstrap, rAF batching & automatic reconnect
  useEffect(() => {
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let flushFrame: number | null = null;
    let pendingMessages: ChatMessage[] = [];
    let disposed = false;

    const flushPendingMessages = () => {
      flushFrame = null;
      if (pendingMessages.length === 0) return;
      const batch = pendingMessages;
      pendingMessages = [];
      setSnapshot((prev) => {
        if (!prev) return prev;
        const next = prev.messages.concat(batch);
        if (next.length > 350) next.splice(0, next.length - 350);
        return { ...prev, messages: next };
      });
    };

    const connectWs = async () => {
      // Detect whether a live Node backend exists (Desktop App / local dev / Render)
      // or we are hosted as a 100% static CDN site (Netlify) where /api/* falls back to index.html.
      let hasBackend = false;
      try {
        const bootResp = await fetch('/api/bootstrap', { credentials: 'include' });
        if (isJsonResponse(bootResp)) {
          hasBackend = true;
          const bootData = await bootResp.json();
          if (!disposed && !isOverlay) setSnapshot(bootData);
        }
      } catch {}

      if (disposed) return;

      if (!hasBackend) {
        staticModeRef.current = true;
        setStaticMode(true);
        setWsConnected(true);
        setSnapshot((prev) => prev || createInitialStaticSnapshot(true));
        return;
      }

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs =
        isOverlay && overlayTokenParam
          ? `?overlayToken=${encodeURIComponent(overlayTokenParam)}`
          : '';
      const wsUrl = `${proto}//${window.location.host}/ws${qs}`;
      ws = new WebSocket(wsUrl);

      ws.onopen = () => setWsConnected(true);

      ws.onmessage = (event) => {
        try {
          const packet = JSON.parse(event.data);
          if (packet.type === 'snapshot') {
            pendingMessages = [];
            setSnapshot(packet.data);
          } else if (packet.type === 'message') {
            const msg: ChatMessage = packet.data;
            maybePlaySound(msg);
            pendingMessages.push(msg);
            if (flushFrame === null) {
              flushFrame = requestAnimationFrame(flushPendingMessages);
            }
          } else if (packet.type === 'delete') {
            const { platform, messageId, username } = packet.data;
            setSnapshot((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                messages: prev.messages.map((m) => {
                  if (m.platform !== platform) return m;
                  if (messageId && m.id === messageId) return { ...m, deleted: true };
                  if (username && m.author.username.toLowerCase() === username.toLowerCase()) {
                    return { ...m, deleted: true };
                  }
                  return m;
                }),
              };
            });
          } else if (packet.type === 'platform_status') {
            const st = packet.data;
            setSnapshot((prev) =>
              prev ? { ...prev, platforms: { ...prev.platforms, [st.platform]: st } } : prev
            );
          } else if (packet.type === 'accounts_update') {
            setSnapshot((prev) => (prev ? { ...prev, accounts: packet.data } : prev));
          } else if (packet.type === 'credentials_update') {
            setSnapshot((prev) => (prev ? { ...prev, credentials: packet.data } : prev));
          } else if (packet.type === 'preferences_update') {
            setSnapshot((prev) => (prev ? { ...prev, preferences: packet.data } : prev));
          } else if (packet.type === 'overlay_token_update') {
            setSnapshot((prev) =>
              prev ? { ...prev, overlayToken: packet.data.overlayToken } : prev
            );
          } else if (packet.type === 'pin_update') {
            setSnapshot((prev) => (prev ? { ...prev, pinnedMessage: packet.data } : prev));
          } else if (packet.type === 'simulator_status') {
            setSnapshot((prev) =>
              prev ? { ...prev, simulatorRunning: packet.data.running } : prev
            );
          } else if (packet.type === 'clear') {
            setSnapshot((prev) =>
              prev ? { ...prev, messages: [], pinnedMessage: null } : prev
            );
          }
        } catch {}
      };

      ws.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = setTimeout(connectWs, 2500);
        }
      };
    };

    connectWs();
    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      if (flushFrame !== null) cancelAnimationFrame(flushFrame);
      ws?.close();
    };
  }, [maybePlaySound, isOverlay, overlayTokenParam]);

  // Client-side Live Demo event stream when running on Static CDN (Netlify)
  useEffect(() => {
    if (!staticMode || !snapshot?.simulatorRunning) return;
    if (view !== 'studio' && !isOverlay) return;
    const timer = setInterval(() => {
      const msg = createDemoMessage();
      maybePlaySound(msg);
      setSnapshot((prev) => {
        if (!prev || !prev.simulatorRunning) return prev;
        const next = prev.messages.concat(msg);
        if (next.length > 350) next.splice(0, next.length - 350);
        return { ...prev, messages: next };
      });
    }, 2200);
    return () => clearInterval(timer);
  }, [staticMode, snapshot?.simulatorRunning, view, isOverlay, maybePlaySound]);

  // API helpers (with seamless local fallback in Static Demo Mode)
  const updatePreferences = useCallback(async (patch: Partial<Preferences>) => {
    setSnapshot((prev) => {
      if (!prev) return prev;
      const merged: Preferences = {
        ...prev.preferences,
        ...patch,
        highlights: patch.highlights
          ? { ...prev.preferences.highlights, ...patch.highlights }
          : prev.preferences.highlights,
        highlightColors: patch.highlightColors
          ? { ...prev.preferences.highlightColors, ...patch.highlightColors }
          : prev.preferences.highlightColors,
        sounds: patch.sounds
          ? { ...prev.preferences.sounds, ...patch.sounds }
          : prev.preferences.sounds,
        visiblePlatforms: patch.visiblePlatforms
          ? { ...prev.preferences.visiblePlatforms, ...patch.visiblePlatforms }
          : prev.preferences.visiblePlatforms,
        overlay: patch.overlay
          ? { ...prev.preferences.overlay, ...patch.overlay }
          : prev.preferences.overlay,
      };
      if (staticModeRef.current) saveDemoPreferences(merged);
      return { ...prev, preferences: merged };
    });
    if (staticModeRef.current) return;
    await fetch('/api/preferences', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  }, []);

  const resetPreferences = useCallback(async () => {
    if (staticModeRef.current) {
      const defaults = structuredClone(DEFAULT_DEMO_PREFERENCES);
      saveDemoPreferences(defaults);
      setSnapshot((prev) => (prev ? { ...prev, preferences: defaults } : prev));
      pushToast('info', 'Chat customization reset to defaults.');
      return;
    }
    await fetch('/api/preferences/reset', { method: 'POST' });
    pushToast('info', 'Chat customization reset to defaults.');
  }, [pushToast]);

  const connectChannel = useCallback(
    async (platform: Platform, channel: string) => {
      if (staticModeRef.current) {
        pushToast(
          'info',
          'Live platform connections run locally in the free Windows Desktop App!'
        );
        return;
      }
      const resp = await fetch(`/api/connect/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel }),
      });
      const data = await resp.json();
      if (!resp.ok) pushToast('error', data.error || `Failed to connect ${platform}`);
      else pushToast('success', `Connecting to ${PLATFORM_META[platform].name}...`);
    },
    [pushToast]
  );

  const disconnectChannel = useCallback(
    async (platform: Platform) => {
      if (staticModeRef.current) return;
      await fetch(`/api/disconnect/${platform}`, { method: 'POST' });
      pushToast('info', `Disconnected from ${PLATFORM_META[platform].name}.`);
    },
    [pushToast]
  );

  const saveCredentials = useCallback(
    async (platform: Platform, payload: Record<string, string>) => {
      if (staticModeRef.current) {
        pushToast(
          'info',
          'API keys are stored locally with AES-256-GCM in the Windows Desktop App.'
        );
        return;
      }
      const resp = await fetch(`/api/credentials/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) pushToast('success', `${PLATFORM_META[platform].name} API credentials saved!`);
    },
    [pushToast]
  );

  const logoutPlatform = useCallback(
    async (platform: Platform) => {
      if (staticModeRef.current) return;
      await fetch(`/api/accounts/${platform}/logout`, { method: 'POST' });
      pushToast('info', `Signed out of ${PLATFORM_META[platform].name}.`);
    },
    [pushToast]
  );

  const toggleSimulator = useCallback(async () => {
    if (staticModeRef.current) {
      let nextRunning = false;
      setSnapshot((prev) => {
        if (!prev) return prev;
        nextRunning = !prev.simulatorRunning;
        return { ...prev, simulatorRunning: nextRunning };
      });
      pushToast(
        'info',
        nextRunning
          ? 'Live Demo Mode started — testing all 4 platforms!'
          : 'Live Demo Mode paused.'
      );
      return;
    }
    const resp = await fetch('/api/simulator/toggle', { method: 'POST' });
    const data = await resp.json();
    pushToast(
      'info',
      data.running ? 'Live Demo Mode started — testing all 4 platforms!' : 'Live Demo Mode paused.'
    );
  }, [pushToast]);

  const triggerSimEvent = useCallback(
    async (kind: string) => {
      if (staticModeRef.current) {
        const msg = createDemoMessage(kind);
        maybePlaySound(msg);
        setSnapshot((prev) => {
          if (!prev) return prev;
          const next = prev.messages.concat(msg);
          if (next.length > 350) next.splice(0, next.length - 350);
          return { ...prev, messages: next };
        });
        return;
      }
      await fetch('/api/simulator/trigger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind }),
      });
    },
    [maybePlaySound]
  );

  const handleSend = useCallback(
    async (targets: Platform[], text: string) => {
      if (staticModeRef.current) {
        const dests: Platform[] = targets.length ? targets : ['twitch'];
        const sentMsgs = dests.map((p) => createSelfDemoMessage(p, text, replyTo));
        setSnapshot((prev) => {
          if (!prev) return prev;
          const next = prev.messages.concat(sentMsgs);
          if (next.length > 350) next.splice(0, next.length - 350);
          return { ...prev, messages: next };
        });
        setReplyTo(null);
        return;
      }
      const resp = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platforms: targets,
          text,
          replyTo: replyTo
            ? {
                id: replyTo.id,
                platform: replyTo.platform,
                displayName: replyTo.author.displayName,
                text: replyTo.text,
              }
            : undefined,
        }),
      });
      const data = await resp.json();
      setReplyTo(null);

      const entries = Object.entries(data.results || {}) as Array<
        [Platform, { ok: boolean; error?: string }]
      >;
      const succeeded = entries.filter(([, r]) => r.ok);
      const failed = entries.filter(([, r]) => !r.ok);
      // Avoid noisy TikTok-only toast when broadcasting to All and other platforms succeeded
      const importantFailures =
        succeeded.length > 0 ? failed.filter(([p]) => p !== 'tiktok') : failed;
      if (importantFailures.length > 0) {
        const [p, errObj] = importantFailures[0];
        pushToast('error', `${PLATFORM_META[p].name}: ${errObj.error || 'Could not send'}`);
      }
    },
    [replyTo, pushToast]
  );

  const handlePin = useCallback(async (message: ChatMessage | null) => {
    if (staticModeRef.current) {
      setSnapshot((prev) => (prev ? { ...prev, pinnedMessage: message } : prev));
      return;
    }
    await fetch('/api/pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
    });
  }, []);

  const handleModerate = useCallback(
    async (msg: ChatMessage, action: 'delete' | 'timeout' | 'ban') => {
      if (staticModeRef.current) {
        setSnapshot((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            messages: prev.messages.map((m) => {
              if (m.platform !== msg.platform) return m;
              if (action === 'delete' && m.id === msg.id) return { ...m, deleted: true };
              if (
                (action === 'timeout' || action === 'ban') &&
                m.author.username.toLowerCase() === msg.author.username.toLowerCase()
              ) {
                return { ...m, deleted: true };
              }
              return m;
            }),
          };
        });
        pushToast('success', `${action.toUpperCase()} previewed on ${msg.author.displayName} (Demo)`);
        return;
      }
      const resp = await fetch('/api/moderate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: msg.platform,
          action,
          messageId: msg.id,
          userId: msg.author.id,
          username: msg.author.username,
          duration: 600,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        pushToast('error', data.error || 'Moderation failed');
      } else {
        pushToast('success', `${action.toUpperCase()} applied on ${msg.author.displayName}`);
      }
    },
    [pushToast]
  );

  const clearMessages = useCallback(async () => {
    if (staticModeRef.current) {
      setSnapshot((prev) => (prev ? { ...prev, messages: [], pinnedMessage: null } : prev));
      return;
    }
    await fetch('/api/messages/clear', { method: 'POST' });
  }, []);

  const rotateOverlayToken = useCallback(async () => {
    if (staticModeRef.current) {
      pushToast(
        'info',
        'Private OBS Browser Source overlays run locally at 0ms in the Windows Desktop App.'
      );
      return;
    }
    const resp = await fetch('/api/overlay-token/rotate', { method: 'POST' });
    if (resp.ok) {
      pushToast('success', 'New private OBS Overlay URL generated! Update your OBS Browser Source.');
    }
  }, [pushToast]);

  const checkForUpdatesNow = useCallback(
    async (silent = false) => {
      if (checkingUpdates) return;
      setCheckingUpdates(true);
      try {
        if (staticModeRef.current) {
          const gh = await fetch('https://api.github.com/repos/muk365/multichat/releases/latest', {
            headers: { Accept: 'application/vnd.github+json' },
          });
          if (!gh.ok) {
            if (!silent) {
              pushToast('info', `Latest web demo is v${appMeta.version}. Check GitHub Releases for Windows builds.`);
            }
            return;
          }
          const rel = await gh.json();
          const latestVersion = String(rel.tag_name || appMeta.version).replace(/^v/i, '');
          const installer = Array.isArray(rel.assets)
            ? rel.assets.find(
                (a: { name?: string; browser_download_url?: string }) =>
                  typeof a.name === 'string' && /setup/i.test(a.name) && a.name.endsWith('.exe')
              )
            : null;
          const info: UpdateInfo = {
            ok: true,
            currentVersion: appMeta.version,
            latestVersion,
            updateAvailable: isNewerSemver(latestVersion, appMeta.version),
            releaseName: rel.name || `v${latestVersion}`,
            downloadUrl: installer?.browser_download_url || rel.html_url || appMeta.downloadUrl,
            releasePageUrl: rel.html_url || appMeta.downloadUrl,
          };
          setUpdateInfo(info);
          if (info.updateAvailable) {
            setUpdateBannerDismissed(false);
            if (!silent) pushToast('success', `Update v${latestVersion} is available!`);
          } else if (!silent) {
            pushToast('success', `Latest release is v${latestVersion}!`);
          }
          return;
        }
        const resp = await fetch(`/api/updates/check${silent ? '' : '?force=1'}`);
        const data: UpdateInfo = await resp.json();
        setUpdateInfo(data);
        if (data.updateAvailable) {
          setUpdateBannerDismissed(false);
          if (!silent) {
            pushToast('success', `Update v${data.latestVersion} is available!`);
          }
        } else if (!silent) {
          if (data.ok) {
            pushToast('success', `You're up to date! (v${data.currentVersion})`);
          } else {
            pushToast('error', data.error || 'Could not reach GitHub Releases.');
          }
        }
      } catch {
        if (!silent) pushToast('error', 'Failed to check for updates.');
      } finally {
        setCheckingUpdates(false);
      }
    },
    [checkingUpdates, pushToast, appMeta.version, appMeta.downloadUrl]
  );

  const installDesktopUpdate = useCallback(async () => {
    if (!appMeta.desktopMode) {
      if (updateInfo?.downloadUrl) {
        window.open(updateInfo.downloadUrl, '_blank', 'noopener,noreferrer');
      }
      return;
    }
    setInstallingUpdate(true);
    pushToast('info', `Downloading MultiChat Studio v${updateInfo?.latestVersion || ''} installer...`);
    try {
      const resp = await fetch('/api/updates/install', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) {
        pushToast('error', data.error || 'Download failed — opening GitHub Release page.');
        if (updateInfo?.releasePageUrl) {
          window.open(updateInfo.releasePageUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        pushToast('success', data.message || 'Launching installer...');
      }
    } catch {
      pushToast('error', 'Update download failed.');
    } finally {
      setInstallingUpdate(false);
    }
  }, [appMeta.desktopMode, updateInfo, pushToast]);

  // Automatic startup update check in Desktop App
  useEffect(() => {
    if (isOverlay || !appMeta.desktopMode) return;
    const timer = setTimeout(() => {
      checkForUpdatesNow(true);
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOverlay, appMeta.desktopMode]);

  // Filter messages according to search, platform visibility, joins/likes toggle, and highlights filter
  const filteredMessages = useMemo(() => {
    if (!snapshot) return [];
    const prefs = snapshot.preferences;
    const q = searchQuery.trim().toLowerCase();

    return snapshot.messages.filter((m) => {
      if (!prefs.visiblePlatforms[m.platform]) return false;
      if (!prefs.showJoinsAndLikes && (m.eventType === 'join' || m.eventType === 'like')) {
        return false;
      }
      if (highlightsOnly) {
        const isSpecial =
          m.highlights.firstMessage ||
          m.highlights.watchStreak ||
          m.highlights.highlighted ||
          m.highlights.monetized ||
          m.eventType !== 'chat';
        if (!isSpecial) return false;
      }
      if (q) {
        const match =
          m.text.toLowerCase().includes(q) ||
          m.author.displayName.toLowerCase().includes(q) ||
          m.author.username.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [snapshot, searchQuery, highlightsOnly]);

  const handleLaunchFromLanding = useCallback(
    async (withDemo = false) => {
      navigateTo('studio');
      if (withDemo && !snapshot?.simulatorRunning) {
        if (staticModeRef.current) {
          setSnapshot((prev) => (prev ? { ...prev, simulatorRunning: true } : prev));
          return;
        }
        await fetch('/api/simulator/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ running: true }),
        }).catch(() => {});
      }
    },
    [navigateTo, snapshot?.simulatorRunning]
  );

  // ======================== LANDING & LEGAL ROUTES ========================
  if (!isOverlay && view === 'landing') {
    return (
      <>
        <LandingPage
          downloadUrl={appMeta.downloadUrl}
          tipUrl={appMeta.tipUrl}
          version={appMeta.version}
          onOpenDownload={() => setDownloadModalOpen(true)}
          onLaunchStudio={handleLaunchFromLanding}
          onNavigateLegal={(tab) => navigateTo(tab)}
        />
        <DownloadModal
          open={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
          downloads={appMeta.downloads}
        />
      </>
    );
  }

  if (!isOverlay && (view === 'privacy' || view === 'terms' || view === 'legal')) {
    return <LegalPages tab={view} onNavigate={(dest) => navigateTo(dest)} />;
  }

  if (!snapshot) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#09090d] text-zinc-300">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
          <p className="text-sm font-medium text-zinc-400">Connecting to MultiChat Studio...</p>
        </div>
      </div>
    );
  }

  const { preferences, platforms, accounts, credentials, lastChannels, pinnedMessage, simulatorRunning } =
    snapshot;

  // ======================== OBS BROWSER SOURCE OVERLAY MODE ========================
  if (isOverlay) {
    return (
      <div className="flex h-screen w-full flex-col justify-end overflow-hidden p-3">
        <ChatFeed
          messages={filteredMessages.slice(-preferences.overlay.maxMessages)}
          preferences={preferences}
          isOverlay
        />
      </div>
    );
  }

  const activeSplitPlatforms = PLATFORMS.filter((p) => preferences.visiblePlatforms[p]);

  return (
    <div
      className="flex h-screen flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--mc-bg)',
        color: 'var(--mc-text)',
      }}
    >
      {/* ======================== TOP STUDIO COMMAND BAR ======================== */}
      <header
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          backgroundColor: 'var(--mc-surface)',
          borderColor: 'var(--mc-border)',
        }}
      >
        {/* Brand + Platform Status Pills */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              title="Back to Landing Page"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 shadow-lg shadow-violet-600/30 transition hover:scale-105 cursor-pointer"
            >
              <Radio size={17} className="text-white" />
            </button>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-white">
                MultiChat Studio
                <span
                  className={`h-2 w-2 rounded-full ${wsConnected ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'}`}
                  title={
                    staticMode
                      ? 'Interactive Browser Demo (Static CDN)'
                      : wsConnected
                      ? 'Real-time WebSocket Connected'
                      : 'Reconnecting...'
                  }
                />
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-medium text-zinc-400">
                <span>Twitch • YouTube • Kick • TikTok</span>
                <button
                  type="button"
                  onClick={() => navigateTo('landing')}
                  className="inline-flex items-center gap-0.5 text-violet-400 hover:text-violet-300 cursor-pointer"
                >
                  <Home size={9} /> Home
                </button>
              </div>
            </div>
          </div>

          <div className="hidden h-6 w-px bg-white/10 lg:block" />

          {/* Interactive Platform Visibility & Status Pills */}
          <div className="hidden items-center gap-1.5 md:flex">
            {PLATFORMS.map((p) => {
              const st = platforms[p];
              const meta = PLATFORM_META[p];
              const visible = preferences.visiblePlatforms[p];
              const isLive = st?.status === 'connected';

              return (
                <button
                  key={p}
                  onClick={() =>
                    updatePreferences({
                      visiblePlatforms: {
                        ...preferences.visiblePlatforms,
                        [p]: !visible,
                      },
                    })
                  }
                  onDoubleClick={() => setConnectionsOpen(true)}
                  title={`Click to ${visible ? 'hide' : 'show'} ${meta.name} • Double-click to configure`}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    visible ? 'text-white' : 'border-white/5 bg-white/[0.02] text-zinc-500 opacity-50'
                  }`}
                  style={
                    visible
                      ? {
                          backgroundColor: isLive ? meta.softBg : 'rgba(255,255,255,0.04)',
                          borderColor: isLive ? meta.border : 'var(--mc-border)',
                        }
                      : undefined
                  }
                >
                  <PlatformIcon platform={p} size={14} />
                  <span>{st?.channel || meta.name}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isLive
                        ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]'
                        : st?.status === 'connecting'
                        ? 'bg-amber-400 animate-pulse'
                        : 'bg-zinc-600'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Center Layout Switcher */}
        <div
          className="flex items-center gap-1 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--mc-bg)',
            borderColor: 'var(--mc-border)',
          }}
        >
          {(
            [
              ['unified', 'Unified', Layers],
              ['split', 'Split', Columns2],
              ['grid', '2×2 Grid', LayoutGrid],
            ] as Array<[LayoutMode, string, typeof Layers]>
          ).map(([mode, label, Icon]) => (
            <button
              key={mode}
              onClick={() => updatePreferences({ layout: mode })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                preferences.layout === mode
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
              }`}
            >
              <Icon size={13} />
              <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Right Action Controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleSimulator}
            title="Toggle simulated multi-platform chat to preview Watch Streaks, First-Time Chatters, Super Chats & Gifts"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              simulatorRunning
                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 shadow-sm shadow-emerald-500/20'
                : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Sparkles size={13} />
            <span>{simulatorRunning ? 'Demo Live' : 'Live Demo'}</span>
          </button>

          <button
            onClick={() =>
              updatePreferences({ showActivityFeed: !preferences.showActivityFeed })
            }
            title="Toggle Highlights & Alerts Dock"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
              preferences.showActivityFeed
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <Zap size={13} />
            <span className="hidden xl:inline">Alerts</span>
          </button>

          <button
            onClick={() => setConnectionsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow-md shadow-violet-600/25 transition hover:bg-violet-500 cursor-pointer"
          >
            <PlugZap size={13} />
            <span>Connect</span>
          </button>

          <button
            onClick={() => setCustomizeOpen(true)}
            title="Customize Chat Appearance, Highlights, Sounds & OBS Overlay"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 cursor-pointer"
          >
            <SlidersHorizontal size={13} />
            <span className="hidden lg:inline">Customize</span>
          </button>

          <SupportWidget variant="toolbar" tipUrl={appMeta.tipUrl} />
        </div>
      </header>

      {/* ======================== UPDATE AVAILABLE BANNER ======================== */}
      {updateInfo?.updateAvailable && !updateBannerDismissed && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-emerald-500/35 bg-gradient-to-r from-emerald-950/90 via-[#0b1f1a] to-cyan-950/80 px-4 py-2 text-xs text-emerald-100">
          <div className="flex items-center gap-2">
            <ArrowUpCircle size={15} className="shrink-0 text-emerald-400" />
            <span>
              <strong>New version available:</strong> MultiChat Studio{' '}
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono font-bold text-emerald-300">
                v{updateInfo.latestVersion}
              </span>{' '}
              <span className="text-zinc-400">(installed: v{updateInfo.currentVersion})</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={installingUpdate}
              onClick={installDesktopUpdate}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white shadow transition hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
            >
              {installingUpdate ? (
                <RefreshCw size={11} className="animate-spin" />
              ) : (
                <Download size={11} />
              )}
              {installingUpdate
                ? 'Downloading...'
                : appMeta.desktopMode
                ? 'Download & Install Update'
                : 'Download Update'}
            </button>
            {updateInfo.releasePageUrl && (
              <a
                href={updateInfo.releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/10"
              >
                Release Notes
              </a>
            )}
            <button
              type="button"
              onClick={() => setUpdateBannerDismissed(true)}
              aria-label="Dismiss update banner"
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

      {/* ======================== WEB DEMO DOWNLOAD STRIP (RENDER ONLY) ======================== */}
      {snapshot.publicMode && !demoBannerDismissed && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-violet-500/25 bg-gradient-to-r from-violet-950/80 via-[#150c28] to-fuchsia-950/70 px-4 py-1.5 text-xs text-violet-100">
          <div className="flex items-center gap-2">
            <Sparkles size={13} className="shrink-0 text-amber-300" />
            <span>
              <strong>Interactive Browser Demo</strong> — Connect your own Twitch, YouTube, Kick &amp;
              TikTok APIs for unlimited 24h+ streams in the Windows Desktop App.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-violet-500 cursor-pointer"
            >
              <Download size={11} />
              Download Windows (.exe)
            </button>
            <button
              type="button"
              onClick={() => setDemoBannerDismissed(true)}
              aria-label="Dismiss banner"
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

      {/* ======================== SEARCH & FILTER SUB-BAR ======================== */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1.5"
        style={{
          backgroundColor: 'var(--mc-surface-alt)',
          borderColor: 'var(--mc-border)',
        }}
      >
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex max-w-xs flex-1 items-center">
            <Search size={13} className="pointer-events-none absolute left-2.5 text-zinc-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages or usernames..."
              className="h-7 w-full rounded-lg border border-white/10 bg-black/25 pl-8 pr-7 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500/60"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          <button
            onClick={() => setHighlightsOnly((v) => !v)}
            className={`inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold transition cursor-pointer ${
              highlightsOnly
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-300'
                : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles size={11} />
            Highlights Only
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400">
          <span className="hidden sm:inline font-mono">
            {filteredMessages.length} msg{filteredMessages.length === 1 ? '' : 's'}
          </span>
          <button
            onClick={clearMessages}
            title="Clear local chat display"
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-zinc-400 hover:bg-white/5 hover:text-red-300 cursor-pointer"
          >
            <Trash2 size={12} />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* ======================== MAIN WORKSPACE ======================== */}
      <main className="flex min-h-0 flex-1 gap-3 p-3">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
          {/* Chat Area: Unified vs Split Columns vs 2x2 Grid */}
          <div className="min-h-0 flex-1">
            {preferences.layout === 'unified' ? (
              <ChatFeed
                messages={filteredMessages}
                pinnedMessage={pinnedMessage}
                preferences={preferences}
                onReply={setReplyTo}
                onPin={handlePin}
                onModerate={handleModerate}
                onOpenConnect={() => setConnectionsOpen(true)}
              />
            ) : (
              <div
                className={`grid h-full min-h-0 gap-3 ${
                  preferences.layout === 'grid'
                    ? 'grid-cols-1 md:grid-cols-2 grid-rows-2'
                    : activeSplitPlatforms.length <= 1
                    ? 'grid-cols-1'
                    : activeSplitPlatforms.length === 2
                    ? 'grid-cols-1 md:grid-cols-2'
                    : activeSplitPlatforms.length === 3
                    ? 'grid-cols-1 md:grid-cols-3'
                    : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
                }`}
              >
                {(activeSplitPlatforms.length ? activeSplitPlatforms : PLATFORMS).map((p) => (
                  <ChatFeed
                    key={p}
                    platform={p}
                    platformStatus={platforms[p]}
                    messages={filteredMessages.filter((m) => m.platform === p)}
                    pinnedMessage={pinnedMessage}
                    preferences={preferences}
                    onReply={setReplyTo}
                    onPin={handlePin}
                    onModerate={handleModerate}
                    onOpenConnect={() => setConnectionsOpen(true)}
                    onToggleNativeTwitch={
                      p === 'twitch'
                        ? () =>
                            updatePreferences({
                              useNativeTwitchEmbedInSplit: !preferences.useNativeTwitchEmbedInSplit,
                            })
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Multi-Platform Message Composer */}
          <Composer
            platforms={platforms}
            simulatorRunning={simulatorRunning}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
            onSend={handleSend}
            onOpenConnect={() => setConnectionsOpen(true)}
          />
        </div>

        {/* Optional Highlights & Events Activity Dock */}
        {preferences.showActivityFeed && (
          <div className="hidden lg:block">
            <ActivityFeed
              messages={snapshot.messages}
              simulatorRunning={simulatorRunning}
              onTriggerSim={triggerSimEvent}
              onPin={(m) => handlePin(m)}
            />
          </div>
        )}
      </main>

      {/* ======================== STUDIO MICRO-FOOTER (COPYRIGHT, DISCORD & RGPD) ======================== */}
      <footer
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-1 text-[11px] text-zinc-500"
        style={{
          backgroundColor: 'var(--mc-surface)',
          borderColor: 'var(--mc-border)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <span>
            © {new Date().getFullYear()} <strong className="text-zinc-300">{OWNER_NAME}</strong> —
            MultiChat Studio{' '}
            <span className="font-mono text-[10px] text-zinc-500">v{appMeta.version}</span>
          </span>
          <button
            type="button"
            disabled={checkingUpdates}
            onClick={() => checkForUpdatesNow(false)}
            title="Check GitHub Releases for a newer version"
            className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={10} className={checkingUpdates ? 'animate-spin' : ''} />
            <span>{checkingUpdates ? 'Checking...' : 'Check Updates'}</span>
          </button>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#9aa5ff] transition hover:text-white"
          >
            <DiscordIcon size={12} />
            <span>Discord ({OWNER_NAME})</span>
          </a>
          <button
            type="button"
            onClick={() => navigateTo('privacy')}
            className="transition hover:text-zinc-200 cursor-pointer"
          >
            Privacy (RGPD)
          </button>
          <button
            type="button"
            onClick={() => navigateTo('terms')}
            className="transition hover:text-zinc-200 cursor-pointer"
          >
            Terms
          </button>
          <button
            type="button"
            onClick={() => navigateTo('legal')}
            className="transition hover:text-zinc-200 cursor-pointer"
          >
            Mentions Légales
          </button>
        </div>
      </footer>

      {/* ======================== MODALS & DRAWERS ======================== */}
      <ConnectionsModal
        open={connectionsOpen}
        onClose={() => setConnectionsOpen(false)}
        publicMode={Boolean(snapshot.publicMode)}
        downloadUrl={appMeta.downloadUrl}
        onOpenDownload={() => {
          setConnectionsOpen(false);
          setDownloadModalOpen(true);
        }}
        platforms={platforms}
        accounts={accounts}
        credentials={credentials}
        lastChannels={lastChannels}
        onConnectChannel={connectChannel}
        onDisconnectChannel={disconnectChannel}
        onSaveCredentials={saveCredentials}
        onLogout={logoutPlatform}
      />

      <DownloadModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        downloads={appMeta.downloads}
      />

      <CustomizeDrawer
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        preferences={preferences}
        overlayToken={snapshot.overlayToken || ''}
        onUpdate={updatePreferences}
        onReset={resetPreferences}
        onRotateOverlayToken={rotateOverlayToken}
      />

      {/* ======================== TOAST NOTIFICATIONS ======================== */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed bottom-20 right-5 z-50 flex flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-2xl backdrop-blur-md ${
                t.kind === 'error'
                  ? 'border-red-500/40 bg-red-950/90 text-red-200'
                  : t.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-200'
                  : 'border-violet-500/40 bg-zinc-900/95 text-zinc-100'
              }`}
            >
              {t.kind === 'error' ? (
                <AlertTriangle size={14} className="shrink-0 text-red-400" />
              ) : (
                <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
