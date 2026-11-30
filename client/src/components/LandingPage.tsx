import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Sparkles,
  Flame,
  Layers,
  Columns2,
  Send,
  ShieldCheck,
  Palette,
  Tv,
  Zap,
  Lock,
  Radio,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  Gift,
  Star,
  Volume2,
  Play,
  Download,
  Monitor,
  Infinity as InfinityIcon,
} from 'lucide-react';
import type { Platform } from '../types';
import { PlatformIcon } from './PlatformIcons';
import { SiteFooter, type LegalTab } from './LegalPages';
import { SupportWidget } from './SupportWidget';

interface Props {
  downloadUrl: string;
  tipUrl?: string;
  version: string;
  onOpenDownload: () => void;
  onLaunchStudio: (withDemo?: boolean) => void;
  onNavigateLegal: (tab: LegalTab) => void;
}

interface PreviewMsg {
  id: number;
  platform: Platform;
  user: string;
  color: string;
  badge?: string;
  text: string;
  tag?: {
    label: string;
    icon: 'flame' | 'sparkle' | 'dollar' | 'gift' | 'star';
    bg: string;
    border: string;
    text: string;
  };
}

const DEMO_STREAM: PreviewMsg[] = [
  {
    id: 1,
    platform: 'twitch',
    user: 'Loyal_Kai',
    color: '#F59E0B',
    badge: 'VIP',
    text: 'Never miss a stream! Let’s get this W today 🔥',
    tag: {
      label: '14-Stream Watch Streak • +450 pts',
      icon: 'flame',
      bg: 'rgba(245, 158, 11, 0.16)',
      border: 'rgba(245, 158, 11, 0.55)',
      text: '#FCD34D',
    },
  },
  {
    id: 2,
    platform: 'twitch',
    user: 'FreshViewer99',
    color: '#22D3EE',
    text: 'First time catching you live, love the overlay and audio quality!',
    tag: {
      label: 'First-Time Chatter',
      icon: 'sparkle',
      bg: 'rgba(6, 182, 212, 0.16)',
      border: 'rgba(6, 182, 212, 0.52)',
      text: '#67E8F9',
    },
  },
  {
    id: 3,
    platform: 'youtube',
    user: 'Maya Creative',
    color: '#FACC15',
    badge: 'Member',
    text: 'Huge congrats on the new multistream studio! Keep crushing it!',
    tag: {
      label: 'Super Chat • $25.00',
      icon: 'dollar',
      bg: 'rgba(234, 88, 12, 0.2)',
      border: 'rgba(249, 115, 22, 0.6)',
      text: '#FDBA74',
    },
  },
  {
    id: 4,
    platform: 'kick',
    user: 'NeonDrifter',
    color: '#53FC18',
    badge: 'OG',
    text: 'Gifted 5 subscriptions to the Kick community! 💚',
    tag: {
      label: 'Gifted 5 Subs',
      icon: 'star',
      bg: 'rgba(83, 252, 24, 0.14)',
      border: 'rgba(83, 252, 24, 0.45)',
      text: '#86EFAC',
    },
  },
  {
    id: 5,
    platform: 'tiktok',
    user: 'Zephyr',
    color: '#25F4EE',
    badge: 'Top #1',
    text: 'Sent 5x Galaxy (5,000 diamonds) 🚀',
    tag: {
      label: '5x Galaxy • 5,000 💎',
      icon: 'gift',
      bg: 'rgba(254, 44, 85, 0.18)',
      border: 'rgba(254, 44, 85, 0.52)',
      text: '#FDA4AF',
    },
  },
  {
    id: 6,
    platform: 'twitch',
    user: 'NovaPulse',
    color: '#C084FC',
    badge: 'Sub',
    text: 'Wait this chat studio switches from Unified to Split in one click?!',
  },
];

const HERO_THEMES = {
  obsidian: {
    label: 'Obsidian',
    bg: 'rgba(13, 13, 22, 0.88)',
    border: 'rgba(145, 70, 255, 0.35)',
    glow: 'rgba(145, 70, 255, 0.25)',
  },
  neon: {
    label: 'Neon Pulse',
    bg: 'rgba(18, 8, 36, 0.9)',
    border: 'rgba(236, 72, 153, 0.48)',
    glow: 'rgba(236, 72, 153, 0.28)',
  },
  oled: {
    label: 'OLED Black',
    bg: 'rgba(4, 4, 6, 0.95)',
    border: 'rgba(83, 252, 24, 0.38)',
    glow: 'rgba(83, 252, 24, 0.18)',
  },
  cyber: {
    label: 'Cyan Drift',
    bg: 'rgba(7, 15, 29, 0.9)',
    border: 'rgba(37, 244, 238, 0.4)',
    glow: 'rgba(37, 244, 238, 0.22)',
  },
};

const MARQUEE_ITEMS = [
  'Twitch Watch Streaks',
  'First-Time Chatters',
  '7TV • BTTV • FFZ Emotes',
  'YouTube Super Chats',
  'Kick OAuth 2.1 PKCE',
  'TikTok LIVE Gifts & Emotes',
  'Multi-Platform Send & Reply',
  'OBS Transparent Overlay',
  'Native Twitch Embed Toggle',
  'AES-256-GCM Encrypted Vault',
  'Zero-Lag Auto-Scroll',
  'Synthesized Sound Alerts',
];

const FAQS = [
  {
    q: 'Does MultiChat Studio support native Twitch Watch Streaks and First-Time Chatters?',
    a: 'Yes! MultiChat Studio parses live Twitch IRCv3 tags and USERNOTICE events directly — automatically highlighting First-Time Chatters (first-msg=1), Watch Streak milestones (consecutive streams + bonus points), Channel Point Highlights, Bits, Subs, and Raids with customizable colors and audio chimes. You can even toggle the Twitch column to the official Twitch iframe in Split view anytime.',
  },
  {
    q: 'Can I send messages to multiple platforms at the same time?',
    a: 'Yes. Sign in via official OAuth 2.0/2.1 for Twitch, YouTube, and Kick, then pick one or all platforms in the composer bar to broadcast simultaneously, reply inline to viewers, or send Twitch /announce banners. Moderation actions (delete, timeout, ban) are built directly into message hover controls.',
  },
  {
    q: 'How does TikTok LIVE integration work without API keys?',
    a: 'TikTok does not offer a public third-party chat write API, so MultiChat Studio connects directly to any live TikTok @username webcast stream — delivering real-time chat, TikTok sub-emotes, gifts with diamond counts, follows, likes, and live viewer counts with zero OAuth setup.',
  },
  {
    q: 'How do I add MultiChat Studio to OBS Studio?',
    a: 'Open the Customize drawer inside the Studio and copy your live OBS Browser Source URL (/?overlay=1). Every theme, font size, highlight color, and platform icon change syncs automatically to OBS with optional transparent background and drop shadow.',
  },
  {
    q: 'Is my account data and OAuth credentials safe?',
    a: 'MultiChat Studio runs 100% locally on your machine (bound to 127.0.0.1), encrypts all OAuth tokens and API secrets at rest using AES-256-GCM, enforces strict local CORS/Origin checks against browser tab hijacking, and never sends your tokens to third-party servers.',
  },
];

export function LandingPage({
  tipUrl,
  version,
  onOpenDownload,
  onLaunchStudio,
  onNavigateLegal,
}: Props) {
  const [heroTheme, setHeroTheme] = useState<keyof typeof HERO_THEMES>('obsidian');
  const [heroSplit, setHeroSplit] = useState(false);
  const [visibleFeed, setVisibleFeed] = useState<PreviewMsg[]>(DEMO_STREAM.slice(0, 4));
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Smoothly cycle animated live messages inside the hero preview
  useEffect(() => {
    let cursor = 4;
    const interval = setInterval(() => {
      const nextTemplate = DEMO_STREAM[cursor % DEMO_STREAM.length];
      cursor++;
      setVisibleFeed((prev) => [
        ...prev.slice(-3),
        { ...nextTemplate, id: Date.now() + cursor },
      ]);
    }, 2400);
    return () => clearInterval(interval);
  }, []);

  const currentHeroTheme = HERO_THEMES[heroTheme];

  const renderTagIcon = (kind: NonNullable<PreviewMsg['tag']>['icon']) => {
    switch (kind) {
      case 'flame':
        return <Flame size={11} className="fill-amber-400 text-amber-400" />;
      case 'sparkle':
        return <Sparkles size={11} className="text-cyan-300" />;
      case 'dollar':
        return <DollarSign size={11} className="text-orange-300" />;
      case 'gift':
        return <Gift size={11} className="text-pink-300" />;
      case 'star':
        return <Star size={11} className="fill-lime-400 text-lime-400" />;
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#06060b] text-zinc-100">
      {/* ======================== ANIMATED AURORA & CYBER GRID BACKGROUND ======================== */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="lp-aurora-1 absolute -top-36 -left-24 h-[520px] w-[520px] rounded-full opacity-35 blur-[130px]"
          style={{ background: 'radial-gradient(circle, #9146FF 0%, transparent 70%)' }}
        />
        <div
          className="lp-aurora-2 absolute top-16 -right-24 h-[480px] w-[480px] rounded-full opacity-28 blur-[130px]"
          style={{ background: 'radial-gradient(circle, #FE2C55 0%, #FF0033 40%, transparent 72%)' }}
        />
        <div
          className="lp-aurora-1 absolute bottom-[-140px] left-1/3 h-[440px] w-[560px] rounded-full opacity-20 blur-[140px]"
          style={{ background: 'radial-gradient(circle, #53FC18 0%, #25F4EE 50%, transparent 75%)' }}
        />
        <div className="lp-grid-bg absolute inset-0" />
      </div>

      {/* ======================== STICKY GLASS NAVBAR ======================== */}
      <header className="lp-glass sticky top-0 z-40 border-b border-white/[0.07]">
        <nav
          aria-label="Primary Navigation"
          className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 lg:px-8"
        >
          <a href="#top" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-cyan-500 shadow-lg shadow-violet-600/30">
              <Radio size={18} className="text-white" />
            </span>
            <span className="font-display text-lg font-extrabold tracking-tight text-white">
              MultiChat <span className="text-violet-400">Studio</span>
            </span>
          </a>

          <div className="hidden items-center gap-7 text-sm font-medium text-zinc-300 md:flex">
            <a href="#platforms" className="transition hover:text-white">
              Platforms
            </a>
            <a href="#features" className="transition hover:text-white">
              Features
            </a>
            <a href="#security" className="transition hover:text-white">
              Security
            </a>
            <a href="#faq" className="transition hover:text-white">
              FAQ
            </a>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onLaunchStudio(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10 sm:inline-flex cursor-pointer"
            >
              <Play size={12} className="fill-current" />
              Web Demo
            </button>
            <button
              type="button"
              onClick={onOpenDownload}
              className="lp-gradient-btn lp-shimmer-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-lg shadow-violet-600/30 transition hover:scale-[1.03] cursor-pointer"
            >
              <Download size={14} />
              <span>Download Windows</span>
            </button>
          </div>
        </nav>
      </header>

      {/* ======================== MAIN CONTENT ======================== */}
      <main id="top" className="relative z-10">
        {/* ======================== HERO SECTION ======================== */}
        <section className="mx-auto max-w-7xl px-5 pt-16 pb-20 lg:px-8 lg:pt-24 lg:pb-28">
          <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
            {/* Left Copy */}
            <div className="lg:col-span-6">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/10 px-3.5 py-1.5 text-xs font-semibold text-violet-200 shadow-[0_0_24px_rgba(145,70,255,0.22)]">
                <Monitor size={13} className="text-violet-300" />
                <span>Windows Desktop App v{version} • Free, Local &amp; Unlimited</span>
              </div>

              <h1 className="font-display text-4xl leading-[1.06] font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Every Live Chat.{' '}
                <span className="lp-gradient-text">One Fluid Studio.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-300 sm:text-lg">
                Unite <strong className="text-purple-300">Twitch</strong>,{' '}
                <strong className="text-red-300">YouTube Live</strong>,{' '}
                <strong className="text-lime-300">Kick</strong>, and{' '}
                <strong className="text-cyan-300">TikTok LIVE</strong> in a native Windows app that
                runs locally on your streaming PC — built for 12+ hour marathons, thousands of
                messages, your own private API keys, and 0ms OBS overlays.
              </p>

              {/* CTA Row */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onOpenDownload}
                  className="lp-gradient-btn lp-shimmer-btn inline-flex items-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_12px_40px_-8px_rgba(145,70,255,0.65)] transition hover:scale-[1.03] cursor-pointer"
                >
                  <Download size={16} />
                  <span>Download for Windows</span>
                </button>
                <button
                  onClick={() => onLaunchStudio(true)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-3.5 text-sm font-bold text-white backdrop-blur-md transition hover:border-violet-400/50 hover:bg-white/10 cursor-pointer"
                >
                  <Sparkles size={15} className="text-amber-300" />
                  <span>Try Interactive Browser Demo</span>
                </button>
              </div>
              <p className="mt-2.5 text-[11px] text-zinc-400">
                Includes both <strong className="text-zinc-200">Windows Setup Installer</strong> and{' '}
                <strong className="text-zinc-200">Zero-Install Portable (.exe)</strong>
              </p>

              {/* Trust / Capability Micro-Stats */}
              <div className="mt-9 grid grid-cols-3 gap-4 border-t border-white/10 pt-6">
                <div>
                  <div className="font-display flex items-center gap-1 text-2xl font-extrabold text-white">
                    <InfinityIcon size={24} className="text-violet-400" />
                  </div>
                  <div className="text-xs text-zinc-400">24h+ Streams &amp; Own Quotas</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-emerald-400">0ms</div>
                  <div className="text-xs text-zinc-400">Local OBS Overlay</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-violet-300">AES-256</div>
                  <div className="text-xs text-zinc-400">Encrypted %APPDATA% Vault</div>
                </div>
              </div>
            </div>

            {/* Right Interactive Live Chat Preview */}
            <div className="relative lg:col-span-6">
              {/* Floating Platform Accent Badges */}
              <div
                className="lp-float pointer-events-none absolute -top-5 -left-4 z-20 hidden items-center gap-2 rounded-2xl border border-purple-500/40 bg-[#120d1f]/90 px-3 py-2 text-xs font-bold text-purple-200 shadow-xl backdrop-blur-md sm:flex"
                aria-hidden="true"
              >
                <PlatformIcon platform="twitch" size={16} />
                <span>7TV + Watch Streaks</span>
              </div>
              <div
                className="lp-float-slow pointer-events-none absolute -right-3 -bottom-5 z-20 hidden items-center gap-2 rounded-2xl border border-lime-400/40 bg-[#0b160c]/90 px-3 py-2 text-xs font-bold text-lime-300 shadow-xl backdrop-blur-md sm:flex"
                aria-hidden="true"
              >
                <Tv size={15} />
                <span>OBS Overlay Synced</span>
              </div>

              {/* Interactive Glassmorphic Studio Window */}
              <div
                className="relative overflow-hidden rounded-3xl border p-4 shadow-2xl backdrop-blur-xl transition-all duration-300"
                style={{
                  backgroundColor: currentHeroTheme.bg,
                  borderColor: currentHeroTheme.border,
                  boxShadow: `0 30px 90px -20px ${currentHeroTheme.glow}`,
                }}
              >
                {/* Fake Window Topbar + Interactive Theme & Layout Controls */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    <span className="ml-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                      LIVE PREVIEW
                    </span>
                  </div>

                  {/* Interactive Theme Switcher right inside Hero! */}
                  <div className="flex items-center gap-1">
                    {(Object.keys(HERO_THEMES) as Array<keyof typeof HERO_THEMES>).map((key) => (
                      <button
                        key={key}
                        onClick={() => setHeroTheme(key)}
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer ${
                          heroTheme === key
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {HERO_THEMES[key].label}
                      </button>
                    ))}
                    <button
                      onClick={() => setHeroSplit((v) => !v)}
                      title="Toggle Unified vs Split preview"
                      className="ml-1 inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold text-zinc-200 hover:bg-white/10 cursor-pointer"
                    >
                      {heroSplit ? <Layers size={11} /> : <Columns2 size={11} />}
                      {heroSplit ? 'Unified' : 'Split'}
                    </button>
                  </div>
                </div>

                {/* Live Cycling Chat Feed */}
                <div
                  className={
                    heroSplit
                      ? 'grid min-h-[325px] grid-cols-2 gap-2'
                      : 'flex min-h-[325px] flex-col justify-end gap-2'
                  }
                >
                  {visibleFeed.map((m) => (
                    <div
                      key={m.id}
                      className="mc-msg-enter rounded-xl border px-3 py-2 text-xs transition"
                      style={{
                        backgroundColor: m.tag ? m.tag.bg : 'rgba(255,255,255,0.035)',
                        borderColor: m.tag ? m.tag.border : 'rgba(255,255,255,0.08)',
                      }}
                    >
                      {m.tag && (
                        <div
                          className="mb-1 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: m.tag.text }}
                        >
                          {renderTagIcon(m.tag.icon)}
                          <span>{m.tag.label}</span>
                        </div>
                      )}
                      <div className="flex items-start gap-1.5 leading-relaxed">
                        <span className="mt-0.5 shrink-0">
                          <PlatformIcon platform={m.platform} size={14} />
                        </span>
                        <div className="min-w-0">
                          {m.badge && (
                            <span className="mr-1.5 rounded bg-white/12 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                              {m.badge}
                            </span>
                          )}
                          <span className="mr-1.5 font-bold" style={{ color: m.color }}>
                            {m.user}:
                          </span>
                          <span className="text-zinc-100">{m.text}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mock Composer Bar */}
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                  <div className="flex items-center gap-1">
                    <PlatformIcon platform="twitch" size={13} />
                    <PlatformIcon platform="youtube" size={13} />
                    <PlatformIcon platform="kick" size={13} />
                  </div>
                  <span className="flex-1 truncate text-xs text-zinc-500">
                    Send to Twitch + YouTube + Kick simultaneously...
                  </span>
                  <button
                    onClick={() => onLaunchStudio(true)}
                    className="rounded-lg bg-violet-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-violet-500 cursor-pointer"
                  >
                    Try It
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================== ANIMATED FEATURE MARQUEE ======================== */}
        <div
          className="overflow-hidden border-y border-white/[0.07] bg-white/[0.02] py-3.5"
          aria-label="Key capabilities"
        >
          <div className="lp-marquee-track gap-4">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-xs font-semibold text-zinc-300"
              >
                <Zap size={12} className="text-violet-400" />
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* ======================== 4 PLATFORMS SHOWCASE ======================== */}
        <section id="platforms" className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-violet-400">
              Native Platform Engines
            </span>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Built Around Each Platform’s Real API
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-400 sm:text-base">
              Not a fragile screen-scraper. MultiChat Studio speaks native protocols for all four
              streaming giants.
            </p>
          </div>

          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                platform: 'twitch' as Platform,
                name: 'Twitch',
                color: '#9146FF',
                glow: 'rgba(145, 70, 255, 0.22)',
                subtitle: 'Helix API + IRCv3 Tags',
                perks: [
                  'Watch Streaks & First-Time Chatters',
                  '7TV, BTTV & FFZ third-party emotes',
                  'Send, Reply, /announce & Mod actions',
                  'Optional Native Twitch Iframe toggle',
                ],
              },
              {
                platform: 'youtube' as Platform,
                name: 'YouTube Live',
                color: '#FF0033',
                glow: 'rgba(255, 0, 51, 0.2)',
                subtitle: 'YouTube Data API v3',
                perks: [
                  'Auto-detects your active live stream',
                  'Colored Super Chats & Super Stickers',
                  'Channel Memberships & Milestones',
                  'Send messages, Delete & Ban via OAuth',
                ],
              },
              {
                platform: 'kick' as Platform,
                name: 'Kick',
                color: '#53FC18',
                glow: 'rgba(83, 252, 24, 0.16)',
                subtitle: 'OAuth 2.1 PKCE + Pusher WS',
                perks: [
                  'Sub-second real-time chat WebSocket',
                  'Native Kick custom emotes & badges',
                  'Subscriptions & Gifted Sub alerts',
                  'Official Public v1 Chat Send & Bans',
                ],
              },
              {
                platform: 'tiktok' as Platform,
                name: 'TikTok LIVE',
                color: '#25F4EE',
                glow: 'rgba(37, 244, 238, 0.2)',
                subtitle: 'Direct Webcast Protocol',
                perks: [
                  'Connect any @username — no API key',
                  'Live chat + TikTok sub-emotes',
                  'Gift combos with icons & diamonds',
                  'Follows, Likes & Live viewer counter',
                ],
              },
            ].map((card) => (
              <article
                key={card.platform}
                className="lp-card flex flex-col rounded-3xl p-6"
                style={{
                  boxShadow: `inset 0 1px 0 0 rgba(255,255,255,0.06)`,
                }}
              >
                <div
                  className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: card.glow,
                    border: `1px solid ${card.color}55`,
                  }}
                >
                  <PlatformIcon platform={card.platform} size={26} />
                </div>
                <h3 className="font-display text-lg font-extrabold text-white">{card.name}</h3>
                <p className="mb-4 font-mono text-[11px]" style={{ color: card.color }}>
                  {card.subtitle}
                </p>
                <ul className="mt-auto space-y-2 text-xs text-zinc-300">
                  {card.perks.map((perk) => (
                    <li key={perk} className="flex items-start gap-2">
                      <CheckCircle2
                        size={13}
                        className="mt-0.5 shrink-0"
                        style={{ color: card.color }}
                      />
                      <span>{perk}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ======================== BENTO FEATURE GRID ======================== */}
        <section id="features" className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-fuchsia-400">
              Pro Streamer Workflow
            </span>
            <h2 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Designed for High-Speed Live Streams
            </h2>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Flame,
                accent: '#f59e0b',
                title: 'Smart Event Highlights & Alerts Dock',
                desc: 'Watch Streaks, First-Time Chatters, Super Chats, Bits, Subs, and TikTok Gifts get custom colored banners, audio chimes, and stay pinned in your dedicated Highlights dock.',
              },
              {
                icon: Layers,
                accent: '#a855f7',
                title: 'Unified, Split, or 2×2 Studio Grid',
                desc: 'Switch layouts instantaneously without losing a single message. Smart auto-scroll keeps up effortlessly even during 50+ msg/sec TikTok & Twitch raids.',
              },
              {
                icon: Send,
                accent: '#38bdf8',
                title: 'One Composer, Every Chat',
                desc: 'Broadcast to Twitch, YouTube, and Kick simultaneously or target one platform. Reply inline, pin questions to the top of chat, and run mod actions on hover.',
              },
              {
                icon: Palette,
                accent: '#ec4899',
                title: 'Live Customization Studio',
                desc: '6 curated themes (Obsidian, OLED Black, Neon Pulse, Twitch Studio & more), custom fonts, spacing density, custom highlight colors, and keyword mention triggers.',
              },
              {
                icon: Tv,
                accent: '#53fc18',
                title: 'Zero-Config OBS Browser Source',
                desc: 'Paste /?overlay=1 into OBS Studio for a crisp, transparent, drop-shadowed chat overlay that reflects every theme & highlight tweak in real time.',
              },
              {
                icon: Volume2,
                accent: '#25f4ee',
                title: 'Built-In Synthesized Audio Chimes',
                desc: 'Distinct Web Audio cues for Watch Streaks, First-Time Chatters, Monetized events, and custom keyword mentions — zero external sound files required.',
              },
            ].map(({ icon: Icon, accent, title, desc }) => (
              <article key={title} className="lp-card rounded-3xl p-6">
                <div
                  className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: `${accent}1f`,
                    border: `1px solid ${accent}4d`,
                    color: accent,
                  }}
                >
                  <Icon size={20} />
                </div>
                <h3 className="font-display text-base font-extrabold text-white">{title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ======================== SECURITY ARCHITECTURE SECTION ======================== */}
        <section id="security" className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
          <div className="lp-card overflow-hidden rounded-3xl border-emerald-500/25 p-8 lg:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/30">
                  <ShieldCheck size={13} />
                  Hardened Security Architecture
                </div>
                <h2 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                  Your OAuth Tokens Never Leave Your Machine
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">
                  Unlike hosted SaaS chat aggregators that store your broadcast keys in the cloud,
                  MultiChat Studio runs strictly on <code className="text-emerald-300">127.0.0.1</code>{' '}
                  with defense-in-depth protections built in.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:col-span-5">
                {[
                  { icon: Lock, label: 'AES-256-GCM Encrypted Secrets at Rest' },
                  { icon: ShieldCheck, label: 'Strict Local Origin & CSRF Protection' },
                  { icon: CheckCircle2, label: 'CSP, XSS-Safe OAuth & IRC Injection Guard' },
                  { icon: Zap, label: 'Sliding-Window API Rate Limiting' },
                ].map(({ icon: Icon, label }) => (
                  <div
                    key={label}
                    className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-3 text-xs font-semibold text-zinc-200"
                  >
                    <Icon size={15} className="shrink-0 text-emerald-400" />
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ======================== SEO FAQ ACCORDION ======================== */}
        <section id="faq" className="mx-auto max-w-4xl px-5 py-16 lg:px-8">
          <div className="mb-10 text-center">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-400">
              Frequently Asked Questions
            </span>
            <h2 className="font-display mt-2 text-3xl font-extrabold text-white">
              Everything Streamers Ask
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025] transition hover:border-violet-500/40"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      size={16}
                      className={`shrink-0 text-zinc-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-violet-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/[0.06] px-5 py-4 text-xs leading-relaxed text-zinc-300">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* ======================== FINAL CTA BANNER ======================== */}
        <section className="mx-auto max-w-6xl px-5 pt-8 pb-24 lg:px-8">
          <div className="relative overflow-hidden rounded-[2rem] border border-violet-500/35 bg-gradient-to-br from-violet-950/80 via-[#120b24] to-fuchsia-950/70 px-6 py-14 text-center shadow-[0_30px_100px_-20px_rgba(145,70,255,0.45)] sm:px-12">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Ready to Upgrade Your Multistream Chat?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-zinc-300 sm:text-base">
              Install MultiChat Studio on Windows for unlimited 24/7 streams, your own private API
              quotas, and instant local OBS overlays — or preview the studio right now in your
              browser.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenDownload}
                className="lp-gradient-btn lp-shimmer-btn inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-extrabold text-white shadow-xl transition hover:scale-[1.03] cursor-pointer"
              >
                <Download size={16} />
                <span>Download for Windows</span>
              </button>
              <button
                onClick={() => onLaunchStudio(true)}
                className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/15 cursor-pointer"
              >
                <Sparkles size={15} className="text-amber-300" />
                <span>Try Browser Demo</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ======================== FOOTER ======================== */}
      <SiteFooter
        onNavigate={(dest) => {
          if (dest === 'studio') onLaunchStudio(false);
          else if (dest !== 'landing') onNavigateLegal(dest);
        }}
      />

      {/* ======================== FLOATING SUPPORT / TIP WIDGET ======================== */}
      <SupportWidget variant="floating" tipUrl={tipUrl} />
    </div>
  );
}
