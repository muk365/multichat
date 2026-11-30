import React, { useEffect, useState } from 'react';
import {
  X,
  LogIn,
  LogOut,
  Plug,
  Unplug,
  KeyRound,
  Copy,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Info,
  Download,
} from 'lucide-react';
import type {
  AccountSummary,
  CredentialsSummary,
  Platform,
  PlatformStatus,
} from '../types';
import { PLATFORMS, PLATFORM_META } from '../types';
import { PlatformIcon } from './PlatformIcons';

interface Props {
  open: boolean;
  onClose: () => void;
  publicMode?: boolean;
  downloadUrl?: string;
  onOpenDownload?: () => void;
  platforms: Record<Platform, PlatformStatus>;
  accounts: Record<Platform, AccountSummary | null>;
  credentials: Record<Platform, CredentialsSummary>;
  lastChannels: Record<Platform, string>;
  onConnectChannel: (platform: Platform, channel: string) => Promise<void>;
  onDisconnectChannel: (platform: Platform) => Promise<void>;
  onSaveCredentials: (platform: Platform, payload: Record<string, string>) => Promise<void>;
  onLogout: (platform: Platform) => Promise<void>;
}

export function ConnectionsModal({
  open,
  onClose,
  publicMode = false,
  downloadUrl = 'https://github.com/muk365/multichat/releases/latest',
  onOpenDownload,
  platforms,
  accounts,
  credentials,
  lastChannels,
  onConnectChannel,
  onDisconnectChannel,
  onSaveCredentials,
  onLogout,
}: Props) {
  const [channelInputs, setChannelInputs] = useState<Record<Platform, string>>({
    twitch: lastChannels.twitch || '',
    youtube: lastChannels.youtube || '',
    kick: lastChannels.kick || '',
    tiktok: lastChannels.tiktok || '',
  });
  const [expandedCreds, setExpandedCreds] = useState<Record<Platform, boolean>>({
    twitch: false,
    youtube: false,
    kick: false,
    tiktok: false,
  });
  const [credForms, setCredForms] = useState<
    Record<Platform, { id: string; secret: string; extra: string }>
  >({
    twitch: { id: credentials.twitch?.clientId || '', secret: '', extra: '' },
    youtube: { id: credentials.youtube?.clientId || '', secret: '', extra: '' },
    kick: { id: credentials.kick?.clientId || '', secret: '', extra: '' },
    tiktok: { id: credentials.tiktok?.clientKey || '', secret: '', extra: '' },
  });
  const [copiedUri, setCopiedUri] = useState<string | null>(null);
  const [busyPlatform, setBusyPlatform] = useState<Platform | null>(null);

  // Keep modal inputs synced with latest persisted channels & client IDs whenever reopened
  useEffect(() => {
    if (!open) return;
    setChannelInputs({
      twitch: lastChannels.twitch || '',
      youtube: lastChannels.youtube || '',
      kick: lastChannels.kick || '',
      tiktok: lastChannels.tiktok || '',
    });
    setCredForms((prev) => ({
      twitch: { ...prev.twitch, id: credentials.twitch?.clientId || '' },
      youtube: { ...prev.youtube, id: credentials.youtube?.clientId || '' },
      kick: { ...prev.kick, id: credentials.kick?.clientId || '' },
      tiktok: prev.tiktok,
    }));
  }, [open, lastChannels, credentials]);

  if (!open) return null;

  const backendOrigin =
    window.location.port === '5173' ? 'http://localhost:3001' : window.location.origin;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedUri(key);
    setTimeout(() => setCopiedUri(null), 1800);
  };

  const openOAuthPopup = (platform: Platform) => {
    const w = 540;
    const h = 680;
    const left = window.screenX + (window.outerWidth - w) / 2;
    const top = window.screenY + (window.outerHeight - h) / 2;
    window.open(
      `${backendOrigin}/auth/${platform}`,
      `multichat-oauth-${platform}`,
      `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
  };

  const handleConnect = async (p: Platform) => {
    setBusyPlatform(p);
    try {
      await onConnectChannel(p, channelInputs[p] || accounts[p]?.username || '');
    } finally {
      setBusyPlatform(null);
    }
  };

  const handleSaveCreds = async (p: Platform) => {
    if (p === 'tiktok') return;
    setBusyPlatform(p);
    try {
      const f = credForms[p];
      const payload: Record<string, string> = {
        clientId: f.id,
        clientSecret: f.secret || '__UNCHANGED__',
      };
      if (p === 'youtube' && f.extra) payload.apiKey = f.extra;
      await onSaveCredentials(p, payload);
      setCredForms((prev) => ({
        ...prev,
        [p]: { ...prev[p], secret: '', extra: '' },
      }));
    } finally {
      setBusyPlatform(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--mc-bg)',
          borderColor: 'var(--mc-border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{
            backgroundColor: 'var(--mc-surface)',
            borderColor: 'var(--mc-border)',
          }}
        >
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-white">
              Accounts &amp; Live Chat Connections
            </h2>
            <p className="text-xs text-zinc-400">
              Sign in via official OAuth APIs to send messages &amp; moderate, or quick-connect any
              live channel to read chat instantly.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Web Demo Notice Banner (on Render public showcase) */}
        {publicMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-500/25 bg-violet-500/10 px-6 py-3 text-xs text-violet-100">
            <div className="flex items-center gap-2">
              <Info size={15} className="shrink-0 text-violet-300" />
              <span>
                <strong>Browser Preview Demo:</strong> No developer API keys are active on this web
                demo. Download the <strong>Windows Desktop App</strong> to enter your own private
                Twitch, YouTube &amp; Kick API keys with unlimited quotas.
              </span>
            </div>
            {onOpenDownload ? (
              <button
                type="button"
                onClick={onOpenDownload}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow transition hover:bg-violet-500 cursor-pointer"
              >
                <Download size={13} />
                Download Windows (.exe)
              </button>
            ) : (
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white shadow transition hover:bg-violet-500"
              >
                <Download size={13} />
                Download Windows (.exe)
              </a>
            )}
          </div>
        )}

        {/* Platform Cards Grid */}
        <div className="mc-scroll grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-2">
          {PLATFORMS.map((p) => {
            const meta = PLATFORM_META[p];
            const st = platforms[p];
            const acc = accounts[p];
            const cred = credentials[p];
            const redirectUri = `${backendOrigin}/auth/${p}/callback`;
            const isConnected = st?.status === 'connected';
            const isConnecting = st?.status === 'connecting' || busyPlatform === p;
            const credsOpen = expandedCreds[p];

            return (
              <div
                key={p}
                className="flex flex-col rounded-2xl border p-4 transition"
                style={{
                  backgroundColor: 'var(--mc-surface)',
                  borderColor: isConnected ? meta.border : 'var(--mc-border)',
                }}
              >
                {/* Card Top */}
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{ backgroundColor: meta.softBg, border: `1px solid ${meta.border}` }}
                    >
                      <PlatformIcon platform={p} size={22} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{meta.name}</h3>
                        {isConnected && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/30">
                            <CheckCircle2 size={10} /> Live
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-400">
                        {acc
                          ? `Signed in as ${acc.displayName}`
                          : p === 'tiktok'
                          ? 'Real-time Live Webcast (No OAuth needed to read)'
                          : 'Not signed in — Quick Read available'}
                      </p>
                    </div>
                  </div>

                  {/* OAuth Login / Logout (TikTok is direct read-only LIVE, no OAuth needed) */}
                  {p === 'tiktok' ? (
                    <span className="inline-flex items-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300">
                      Direct Live • Read-Only
                    </span>
                  ) : acc ? (
                    <button
                      onClick={() => onLogout(p)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
                    >
                      <LogOut size={12} /> Logout
                    </button>
                  ) : publicMode ? (
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="OAuth login uses your own API keys in the Windows Desktop App"
                      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
                      style={{
                        backgroundColor: p === 'kick' ? '#16a34a' : meta.color,
                      }}
                    >
                      <LogIn size={13} />
                      Sign in (Desktop)
                    </a>
                  ) : (
                    <button
                      onClick={() => {
                        if (!cred?.configured) {
                          setExpandedCreds((prev) => ({ ...prev, [p]: true }));
                        } else {
                          openOAuthPopup(p);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                      style={{
                        backgroundColor: p === 'kick' ? '#16a34a' : meta.color,
                      }}
                    >
                      <LogIn size={13} />
                      {cred?.configured ? `Sign in` : `Setup OAuth`}
                    </button>
                  )}
                </div>

                {/* Signed-in User Badge */}
                {acc && (
                  <div className="mb-3 flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-3 py-2">
                    {acc.avatar && (
                      <img
                        src={acc.avatar}
                        alt=""
                        className="h-7 w-7 rounded-full object-cover ring-1 ring-white/15"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold text-white">{acc.displayName}</div>
                      <div className="truncate text-[11px] text-zinc-400">
                        @{acc.username} • {acc.canSend !== false ? 'Read + Send + Mod API' : 'Profile Login'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Quick Live Channel Connect */}
                <div className="mb-2 flex items-center gap-2">
                  <input
                    type="text"
                    value={channelInputs[p]}
                    onChange={(e) =>
                      setChannelInputs((prev) => ({ ...prev, [p]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleConnect(p);
                    }}
                    placeholder={meta.placeholder}
                    className="h-9 min-w-0 flex-1 rounded-xl border px-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500/70"
                    style={{
                      backgroundColor: 'var(--mc-bg)',
                      borderColor: 'var(--mc-border)',
                    }}
                  />
                  {isConnected ? (
                    <button
                      onClick={() => onDisconnectChannel(p)}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-semibold text-zinc-200 hover:bg-red-500/20 hover:text-red-300 cursor-pointer"
                    >
                      <Unplug size={13} /> Stop
                    </button>
                  ) : (
                    <button
                      onClick={() => handleConnect(p)}
                      disabled={isConnecting}
                      className="inline-flex h-9 items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50 cursor-pointer"
                    >
                      {isConnecting ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Plug size={13} />
                      )}
                      Connect
                    </button>
                  )}
                </div>

                {/* Error Message */}
                {st?.error && (
                  <div className="mb-2 flex items-start gap-1.5 rounded-xl bg-red-500/10 px-2.5 py-2 text-[11px] text-red-300 ring-1 ring-red-500/25">
                    <AlertCircle size={13} className="mt-0.5 shrink-0" />
                    <span>{st.error}</span>
                  </div>
                )}

                {/* Platform Capability Note */}
                {p === 'tiktok' && (
                  <div className="mb-2 flex items-start gap-1.5 rounded-xl bg-cyan-500/10 px-2.5 py-2 text-[11px] text-cyan-200 ring-1 ring-cyan-500/20">
                    <Info size={13} className="mt-0.5 shrink-0" />
                    <span>
                      Enter any live <strong>@username</strong> above to stream real-time chat,
                      gifts, follows &amp; likes instantly. TikTok restricts sending chat messages
                      via public third-party APIs.
                    </span>
                  </div>
                )}

                {/* Collapsible OAuth App Credentials (hidden in Public Multi-Tenant mode & on TikTok) */}
                {p !== 'tiktok' && !publicMode && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCreds((prev) => ({ ...prev, [p]: !prev[p] }))
                      }
                      className="mt-auto flex items-center justify-between rounded-xl px-2 py-1.5 text-[11px] font-semibold text-zinc-400 hover:bg-white/5 hover:text-zinc-200 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <KeyRound size={12} />
                        API / OAuth Credentials
                        {cred?.configured && (
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                            Configured
                          </span>
                        )}
                      </span>
                      {credsOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    {credsOpen && (
                      <div
                        className="mt-2 space-y-2 rounded-xl border p-3 text-xs"
                        style={{
                          backgroundColor: 'var(--mc-bg)',
                          borderColor: 'var(--mc-border)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold text-zinc-400">
                            Redirect URI (paste in dev portal)
                          </span>
                          <a
                            href={meta.devPortalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-400 hover:underline"
                          >
                            {meta.devPortalLabel} <ExternalLink size={10} />
                          </a>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <code className="flex-1 truncate rounded-lg bg-white/5 px-2 py-1.5 font-mono text-[10px] text-zinc-300">
                            {redirectUri}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyText(p, redirectUri)}
                            className="rounded-lg bg-white/10 p-1.5 text-zinc-300 hover:bg-white/15 cursor-pointer"
                            title="Copy Redirect URI"
                          >
                            {copiedUri === p ? (
                              <Check size={12} className="text-emerald-400" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </div>

                        <input
                          type="text"
                          value={credForms[p].id}
                          onChange={(e) =>
                            setCredForms((prev) => ({
                              ...prev,
                              [p]: { ...prev[p], id: e.target.value },
                            }))
                          }
                          placeholder={`${meta.name} Client ID`}
                          className="h-8 w-full rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                        />
                        <input
                          type="password"
                          value={credForms[p].secret}
                          onChange={(e) =>
                            setCredForms((prev) => ({
                              ...prev,
                              [p]: { ...prev[p], secret: e.target.value },
                            }))
                          }
                          placeholder={
                            cred?.hasClientSecret
                              ? 'Client Secret saved (leave blank to keep)'
                              : `${meta.name} Client Secret`
                          }
                          className="h-8 w-full rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                        />
                        {p === 'youtube' && (
                          <input
                            type="password"
                            value={credForms.youtube.extra}
                            onChange={(e) =>
                              setCredForms((prev) => ({
                                ...prev,
                                youtube: { ...prev.youtube, extra: e.target.value },
                              }))
                            }
                            placeholder={
                              cred?.hasApiKey
                                ? 'Optional API Key saved (for read-only URLs)'
                                : 'Optional YouTube Data API Key (for read-only URLs)'
                            }
                            className="h-8 w-full rounded-lg border border-white/10 bg-white/5 px-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                          />
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleSaveCreds(p)}
                            className="rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
                          >
                            Save Credentials
                          </button>
                          {cred?.configured && !acc && (
                            <button
                              type="button"
                              onClick={() => openOAuthPopup(p)}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                            >
                              Login Now
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
