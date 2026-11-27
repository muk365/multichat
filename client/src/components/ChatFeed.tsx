import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Pin,
  X,
  Eye,
  ExternalLink,
  Sparkles,
  Wifi,
  WifiOff,
  Loader2,
  MessageSquareDashed,
} from 'lucide-react';
import type { ChatMessage, Platform, PlatformStatus, Preferences } from '../types';
import { PLATFORM_META } from '../types';
import { ChatMessageItem } from './ChatMessageItem';
import { PlatformIcon } from './PlatformIcons';

interface Props {
  title?: string;
  platform?: Platform;
  platformStatus?: PlatformStatus;
  messages: ChatMessage[];
  pinnedMessage?: ChatMessage | null;
  preferences: Preferences;
  isOverlay?: boolean;
  onReply?: (msg: ChatMessage) => void;
  onPin?: (msg: ChatMessage | null) => void;
  onModerate?: (msg: ChatMessage, action: 'delete' | 'timeout' | 'ban') => void;
  onToggleNativeTwitch?: () => void;
  onOpenConnect?: () => void;
}

export function ChatFeed({
  title,
  platform,
  platformStatus,
  messages,
  pinnedMessage,
  preferences,
  isOverlay = false,
  onReply,
  onPin,
  onModerate,
  onToggleNativeTwitch,
  onOpenConnect,
}: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // Refs prevent stale closures during high-throughput chats (e.g. fast TikTok / Twitch raids)
  const pausedRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const programmaticScrollRef = useRef(false);
  const lastSeenIdRef = useRef<string | null>(null);

  const [paused, setPaused] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const setPausedState = useCallback((next: boolean) => {
    pausedRef.current = next;
    setPaused(next);
    if (!next) setUnreadCount(0);
  }, []);

  const pinToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    programmaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    lastScrollTopRef.current = el.scrollTop;
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        lastScrollTopRef.current = scrollRef.current.scrollTop;
      }
      programmaticScrollRef.current = false;
    });
  }, []);

  const lastMessageId = messages.length > 0 ? messages[messages.length - 1].id : null;

  // Trigger whenever the newest message changes (works even once the 350-message rolling buffer is full!)
  useLayoutEffect(() => {
    if (!lastMessageId) {
      lastSeenIdRef.current = null;
      return;
    }

    let added = 0;
    if (lastSeenIdRef.current === null) {
      added = messages.length;
    } else if (lastSeenIdRef.current !== lastMessageId) {
      const prevIdx = messages.findIndex((m) => m.id === lastSeenIdRef.current);
      added = prevIdx === -1 ? 1 : Math.max(1, messages.length - 1 - prevIdx);
    }
    lastSeenIdRef.current = lastMessageId;

    if (!pausedRef.current) {
      pinToBottom();
    } else if (added > 0) {
      setUnreadCount((c) => c + added);
    }
  }, [lastMessageId, messages, pinToBottom]);

  // Keep pinned to bottom when async images/emotes/avatars finish loading and expand height
  useEffect(() => {
    const contentEl = contentRef.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (!pausedRef.current) {
        pinToBottom();
      }
    });
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, [pinToBottom]);

  // Explicit upward wheel gesture immediately pauses auto-scroll cleanly
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    if (e.deltaY < -4) {
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (distanceFromBottom > 24 && !pausedRef.current) {
        setPausedState(true);
      }
    }
  };

  // Scroll handler ignores programmatic scrolls and only pauses when user genuinely scrolls upward
  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;

    const currentTop = el.scrollTop;
    const distanceFromBottom = el.scrollHeight - currentTop - el.clientHeight;

    if (programmaticScrollRef.current) {
      lastScrollTopRef.current = currentTop;
      return;
    }

    // User scrolled back near the bottom -> resume live auto-scroll
    if (distanceFromBottom <= 44) {
      if (pausedRef.current) setPausedState(false);
    } else if (currentTop < lastScrollTopRef.current - 6) {
      // User actively scrolled upward (via scrollbar drag, touch, or keyboard)
      if (!pausedRef.current) setPausedState(true);
    }

    lastScrollTopRef.current = currentTop;
  };

  const jumpToBottom = () => {
    setPausedState(false);
    pinToBottom();
  };

  const meta = platform ? PLATFORM_META[platform] : null;
  const safeTwitchChannel =
    platformStatus?.channel && /^[a-zA-Z0-9_]{1,32}$/.test(platformStatus.channel)
      ? platformStatus.channel
      : '';
  const showNativeTwitchIframe =
    platform === 'twitch' &&
    preferences.useNativeTwitchEmbedInSplit &&
    Boolean(safeTwitchChannel);

  const keywordsLower = preferences.keywords.map((k) => k.toLowerCase()).filter(Boolean);

  const isMention = (msg: ChatMessage) => {
    if (!keywordsLower.length) return false;
    const lower = msg.text.toLowerCase();
    return keywordsLower.some((kw) => lower.includes(kw));
  };

  const parentHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

  return (
    <div
      className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border"
      style={{
        backgroundColor: isOverlay ? 'transparent' : 'var(--mc-bg)',
        borderColor: isOverlay ? 'transparent' : 'var(--mc-border)',
      }}
    >
      {/* Column Header (used in Split / Grid views) */}
      {!isOverlay && (title || platform) && (
        <div
          className="flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5"
          style={{
            backgroundColor: 'var(--mc-surface)',
            borderColor: 'var(--mc-border)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2">
            {platform && (
              <span
                className="flex h-7 w-7 items-center justify-center rounded-lg shrink-0"
                style={{ backgroundColor: meta?.softBg }}
              >
                <PlatformIcon platform={platform} size={16} />
              </span>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-bold tracking-tight">
                  {title || meta?.name}
                </span>
                {platformStatus?.channel && (
                  <span className="truncate rounded-md bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                    #{platformStatus.channel}
                  </span>
                )}
              </div>
              {platformStatus && (
                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  {platformStatus.status === 'connected' ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400">
                      <Wifi size={10} /> Live
                    </span>
                  ) : platformStatus.status === 'connecting' || platformStatus.status === 'reconnecting' ? (
                    <span className="inline-flex items-center gap-1 text-amber-400">
                      <Loader2 size={10} className="animate-spin" /> Connecting...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-zinc-500">
                      <WifiOff size={10} /> Disconnected
                    </span>
                  )}
                  {platformStatus.viewerCount != null && platformStatus.viewerCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-zinc-300">
                      <Eye size={10} /> {platformStatus.viewerCount.toLocaleString()}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {platform === 'twitch' && onToggleNativeTwitch && (
              <button
                onClick={onToggleNativeTwitch}
                title="Switch between Custom API Chat (customizable + highlights) and Official Twitch Iframe"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  preferences.useNativeTwitchEmbedInSplit
                    ? 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                    : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <ExternalLink size={11} />
                {preferences.useNativeTwitchEmbedInSplit ? 'Native Twitch' : 'API Mode'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Pinned Message Banner */}
      {!isOverlay && pinnedMessage && (!platform || pinnedMessage.platform === platform) && (
        <div
          className="flex shrink-0 items-start justify-between gap-2 border-b px-3.5 py-2 text-xs"
          style={{
            background: 'linear-gradient(90deg, rgba(245,158,11,0.16), rgba(145,70,255,0.1))',
            borderColor: 'rgba(245,158,11,0.35)',
          }}
        >
          <div className="flex min-w-0 items-start gap-2">
            <Pin size={13} className="mt-0.5 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <span className="mr-1.5 font-bold" style={{ color: pinnedMessage.author.color }}>
                {pinnedMessage.author.displayName}:
              </span>
              <span className="text-zinc-100">{pinnedMessage.text}</span>
            </div>
          </div>
          {onPin && (
            <button
              onClick={() => onPin(null)}
              className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
              title="Unpin message"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      {/* Optional Native Twitch Iframe Embed Mode */}
      {showNativeTwitchIframe ? (
        <div className="relative flex-1 bg-[#18181b]">
          <iframe
            title="Native Twitch Chat"
            src={`https://www.twitch.tv/embed/${encodeURIComponent(
              safeTwitchChannel
            )}/chat?darkpopout&parent=${encodeURIComponent(parentHost)}`}
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        /* Custom Real-Time API Chat Stream */
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          onWheel={handleWheel}
          className="mc-scroll flex-1 overflow-y-auto px-2.5 py-2.5"
          style={{ overflowAnchor: 'none' }}
        >
          <div
            ref={contentRef}
            className={
              messages.length === 0
                ? 'h-full'
                : preferences.density === 'compact'
                ? 'space-y-1'
                : preferences.density === 'spacious'
                ? 'space-y-2.5'
                : 'space-y-1.5'
            }
          >
            {messages.length === 0 ? (
              !isOverlay && (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/5 ring-1 ring-white/10">
                    {platform ? (
                      <PlatformIcon platform={platform} size={24} />
                    ) : (
                      <MessageSquareDashed size={22} className="text-zinc-400" />
                    )}
                  </div>
                  <p className="text-sm font-semibold text-zinc-200">
                    {platform ? `No ${meta?.name} messages yet` : 'Your unified studio chat is ready'}
                  </p>
                  <p className="mt-1 max-w-xs text-xs leading-relaxed text-zinc-400">
                    Connect your Twitch, YouTube, Kick, or TikTok channels — or toggle{' '}
                    <strong className="text-violet-300">Live Demo</strong> in the top bar to preview
                    Watch Streaks, First-Time Chatters, Super Chats, and TikTok Gifts.
                  </p>
                  {onOpenConnect && (
                    <button
                      onClick={onOpenConnect}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:bg-violet-500 cursor-pointer"
                    >
                      <Sparkles size={13} />
                      Connect Accounts
                    </button>
                  )}
                </div>
              )
            ) : (
              messages.map((msg, idx) => (
                <ChatMessageItem
                  key={msg.id}
                  message={msg}
                  preferences={preferences}
                  index={idx}
                  isOverlay={isOverlay}
                  isMentionMatch={isMention(msg)}
                  onReply={onReply}
                  onPin={onPin ? (m) => onPin(m) : undefined}
                  onModerate={onModerate}
                />
              ))
            )}
          </div>
        </div>
      )}

      {/* Floating Scroll-Paused Pill (only appears when user intentionally scrolled up) */}
      {paused && !showNativeTwitchIframe && !isOverlay && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <button
            onClick={jumpToBottom}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-zinc-950/90 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-violet-600 cursor-pointer"
          >
            <ArrowDown size={13} />
            {unreadCount > 0 ? `${unreadCount} new message${unreadCount > 1 ? 's' : ''}` : 'Chat paused — Resume'}
          </button>
        </div>
      )}
    </div>
  );
}
