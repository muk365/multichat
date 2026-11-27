import React from 'react';
import {
  Flame,
  Sparkles,
  Star,
  Pin,
  Reply,
  Trash2,
  Clock,
  Ban,
  Gift,
  Heart,
  Megaphone,
  Radio,
  DollarSign,
  CornerDownRight,
} from 'lucide-react';
import type { ChatMessage, Preferences } from '../types';
import { PLATFORM_META } from '../types';
import { BadgeChip, PlatformIcon } from './PlatformIcons';

interface Props {
  message: ChatMessage;
  preferences: Preferences;
  index: number;
  isOverlay?: boolean;
  isMentionMatch?: boolean;
  onReply?: (msg: ChatMessage) => void;
  onPin?: (msg: ChatMessage) => void;
  onModerate?: (msg: ChatMessage, action: 'delete' | 'timeout' | 'ban') => void;
}

function formatTime(ts: number, format: '12h' | '24h') {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: format === '12h',
  });
}

function safeHttpsUrl(url?: string) {
  if (!url || typeof url !== 'string') return '';
  return url.startsWith('https://') ? url : '';
}

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(145, 70, 255, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const ChatMessageItem = React.memo(function ChatMessageItem({
  message,
  preferences,
  index,
  isOverlay = false,
  isMentionMatch = false,
  onReply,
  onPin,
  onModerate,
}: Props) {
  const meta = PLATFORM_META[message.platform];
  const hl = preferences.highlights;
  const hc = preferences.highlightColors;

  const isWatchStreak = message.eventType === 'watch_streak' || message.highlights.watchStreak;
  const isFirstMsg = Boolean(message.highlights.firstMessage) && hl.firstMessage;
  const isHighlightedMsg = Boolean(message.highlights.highlighted) && hl.highlightedMessage;
  const isReturning = Boolean(message.highlights.returningChatter) && hl.returningChatter;
  const isMonetized = Boolean(message.highlights.monetized) && hl.monetized;
  const isSuperChat = message.eventType === 'superchat' || message.eventType === 'supersticker';
  const isRaid = message.eventType === 'raid';
  const isAnnouncement = message.eventType === 'announcement';
  const isGift = message.eventType === 'gift' || message.eventType === 'gift_sub';
  const isSub =
    message.eventType === 'subscription' ||
    message.eventType === 'resub' ||
    message.eventType === 'membership';

  const densityPad =
    preferences.density === 'compact'
      ? 'px-2.5 py-1'
      : preferences.density === 'spacious'
      ? 'px-3.5 py-2.5'
      : 'px-3 py-1.5';

  // Determine highlight card styling
  let bgStyle: React.CSSProperties = {};
  let borderColor = 'transparent';
  let leftAccentColor = preferences.showPlatformAccentBar ? meta.color : 'transparent';

  if (preferences.messageStyle === 'cards' && !isOverlay) {
    bgStyle.backgroundColor = 'var(--mc-surface)';
    borderColor = 'var(--mc-border)';
  } else if (preferences.messageStyle === 'alternating' && !isOverlay && index % 2 === 1) {
    bgStyle.backgroundColor = 'rgba(255,255,255,0.025)';
  } else if (isOverlay && !preferences.overlay.transparent) {
    bgStyle.backgroundColor = 'rgba(9, 9, 13, 0.78)';
  }

  if (isWatchStreak && hl.watchStreak) {
    bgStyle.background = `linear-gradient(135deg, ${hexToRgba(hc.watchStreak, 0.22)}, rgba(145, 70, 255, 0.14))`;
    borderColor = hexToRgba(hc.watchStreak, 0.65);
    leftAccentColor = hc.watchStreak;
  } else if (isSuperChat && isMonetized) {
    const accent = message.eventData?.accentColor || hc.monetized;
    bgStyle.background = hexToRgba(accent, 0.18);
    borderColor = hexToRgba(accent, 0.6);
    leftAccentColor = accent;
  } else if (isFirstMsg) {
    bgStyle.background = `linear-gradient(135deg, ${hexToRgba(hc.firstMessage, 0.18)}, ${hexToRgba(hc.firstMessage, 0.05)})`;
    borderColor = hexToRgba(hc.firstMessage, 0.52);
    leftAccentColor = hc.firstMessage;
  } else if (isHighlightedMsg || isRaid || isAnnouncement) {
    bgStyle.background = hexToRgba(hc.highlightedMessage, 0.18);
    borderColor = hexToRgba(hc.highlightedMessage, 0.55);
    leftAccentColor = hc.highlightedMessage;
  } else if (isMonetized) {
    bgStyle.background = hexToRgba(hc.monetized, 0.15);
    borderColor = hexToRgba(hc.monetized, 0.5);
    leftAccentColor = hc.monetized;
  } else if (isMentionMatch && hl.mentions) {
    bgStyle.background = hexToRgba(hc.mentions, 0.17);
    borderColor = hexToRgba(hc.mentions, 0.55);
    leftAccentColor = hc.mentions;
  }

  // Render message segments (text, native emotes, 7TV/BTTV/FFZ/Kick emotes, mentions)
  const renderSegments = () => {
    if (message.deleted) {
      return <span className="italic opacity-45 line-through">&lt;message deleted by moderator&gt;</span>;
    }

    return message.segments.map((seg, i) => {
      if (seg.type === 'emote' && preferences.showEmotes && safeHttpsUrl(seg.url)) {
        const isThirdParty = seg.provider === '7tv' || seg.provider === 'bttv' || seg.provider === 'ffz';
        if (isThirdParty && !preferences.showThirdPartyEmotes) {
          return <span key={i}>{seg.name}</span>;
        }
        return (
          <img
            key={i}
            src={safeHttpsUrl(seg.url)}
            alt={seg.name || 'emote'}
            title={`${seg.name} (${seg.provider || message.platform})`}
            className="mx-0.5 inline-block h-[1.65em] max-h-8 w-auto align-middle object-contain"
            loading="lazy"
          />
        );
      }
      if (seg.type === 'mention') {
        return (
          <span
            key={i}
            className="rounded px-1 py-0.5 font-semibold"
            style={{
              backgroundColor: hexToRgba(hc.mentions, 0.2),
              color: '#f9a8d4',
            }}
          >
            {seg.text}
          </span>
        );
      }
      return <React.Fragment key={i}>{seg.text}</React.Fragment>;
    });
  };

  return (
    <div
      className={`mc-msg-enter group relative rounded-xl transition-all duration-150 ${densityPad} ${
        isWatchStreak && hl.watchStreak ? 'mc-streak-glow' : ''
      } ${isOverlay && preferences.overlay.dropShadow ? 'overlay-shadow' : ''}`}
      style={{
        ...bgStyle,
        border: `1px solid ${borderColor}`,
        borderLeft:
          leftAccentColor !== 'transparent'
            ? `3px solid ${leftAccentColor}`
            : `1px solid ${borderColor}`,
        fontSize: `${preferences.fontSize}px`,
        fontFamily: preferences.fontFamily,
      }}
    >
      {/* Special Event Header Banner (Watch Streak, First-Time Chatter, Super Chat, Subs, Gifts, Raid) */}
      {isWatchStreak && hl.watchStreak && (
        <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 ring-1 ring-amber-400/40">
            <Flame size={12} className="text-amber-400 fill-amber-400" />
            {message.eventData?.streakCount || 2}-Stream Watch Streak
          </span>
          {Boolean(message.eventData?.channelPointsReward) && (
            <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-violet-200 ring-1 ring-violet-400/30">
              +{message.eventData?.channelPointsReward} Channel Pts
            </span>
          )}
        </div>
      )}

      {isFirstMsg && !isWatchStreak && (
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-cyan-300">
          <Sparkles size={12} className="text-cyan-400" />
          <span>First-Time Chatter</span>
        </div>
      )}

      {isHighlightedMsg && !isRaid && !isAnnouncement && !isWatchStreak && !isFirstMsg && (
        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300">
          <Star size={12} className="text-purple-400 fill-purple-400" />
          <span>Highlighted Message</span>
        </div>
      )}

      {isSuperChat && (
        <div
          className="mb-1.5 -mx-1 flex items-center justify-between rounded-lg px-2.5 py-1 text-xs font-bold text-white"
          style={{ backgroundColor: message.eventData?.headerColor || '#E65100' }}
        >
          <span className="inline-flex items-center gap-1">
            <DollarSign size={13} />
            {message.eventType === 'supersticker' ? 'Super Sticker' : 'Super Chat'}
          </span>
          <span className="rounded bg-black/25 px-1.5 py-0.5 font-mono">
            {message.eventData?.amountDisplay}
          </span>
        </div>
      )}

      {(isSub || isGift || message.eventType === 'bits' || isRaid || isAnnouncement) && (
        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider">
          {isSub && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-emerald-300 ring-1 ring-emerald-400/40">
              <Star size={11} className="fill-emerald-400 text-emerald-400" />
              {message.eventType === 'membership'
                ? `YouTube Member${message.eventData?.months ? ` • ${message.eventData.months} mo` : ''}`
                : message.eventType === 'resub'
                ? `Resub • ${message.eventData?.months || 2} Months`
                : 'New Subscriber'}
              {message.eventData?.tier ? ` (${message.eventData.tier})` : ''}
            </span>
          )}
          {isGift && (
            <span className="inline-flex items-center gap-1 rounded-full bg-pink-500/20 px-2 py-0.5 text-pink-200 ring-1 ring-pink-400/40">
              {safeHttpsUrl(message.eventData?.giftIcon) ? (
                <img src={safeHttpsUrl(message.eventData?.giftIcon)} alt="" className="h-3.5 w-3.5 object-contain" />
              ) : (
                <Gift size={11} />
              )}
              {message.eventType === 'gift'
                ? `${message.eventData?.giftCount || 1}x ${message.eventData?.giftName || 'Gift'} • ${message.eventData?.amountDisplay || ''}`
                : `Gifted ${message.eventData?.giftCount || 1} Sub${(message.eventData?.giftCount || 1) > 1 ? 's' : ''}`}
            </span>
          )}
          {message.eventType === 'bits' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-sky-300 ring-1 ring-sky-400/40">
              <Sparkles size={11} />
              Cheered {message.eventData?.amountDisplay}
            </span>
          )}
          {isRaid && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/25 px-2 py-0.5 text-violet-200 ring-1 ring-violet-400/40">
              <Radio size={11} />
              Incoming Raid • {message.eventData?.viewerCount || 0} Viewers
            </span>
          )}
          {isAnnouncement && (
            <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-fuchsia-200 ring-1 ring-fuchsia-400/40">
              <Megaphone size={11} />
              Announcement
            </span>
          )}
        </div>
      )}

      {/* Reply Context Line */}
      {message.replyTo && (
        <div className="mb-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
          <CornerDownRight size={11} className="shrink-0 opacity-70" />
          <span className="truncate">
            Replying to <strong className="text-zinc-300">@{message.replyTo.displayName}</strong>:{' '}
            {message.replyTo.text}
          </span>
        </div>
      )}

      {/* Main Message Row */}
      <div className="leading-[1.45] break-words">
        {/* Inline Header Cluster */}
        <span className="mr-1.5 inline-flex flex-wrap items-center gap-1.5 align-middle">
          {preferences.showTimestamps && (
            <span className="font-mono text-[0.76em] opacity-45 select-none">
              {formatTime(message.timestamp, preferences.timeFormat)}
            </span>
          )}

          {preferences.showPlatformIcons && (
            <span
              className="inline-flex h-[20px] w-[20px] items-center justify-center rounded-md shrink-0"
              style={{ backgroundColor: meta.softBg }}
              title={`${meta.name}${message.channel ? ` • ${message.channel}` : ''}`}
            >
              <PlatformIcon platform={message.platform} size={13} />
            </span>
          )}

          {preferences.showAvatars && safeHttpsUrl(message.author.avatar) && (
            <img
              src={safeHttpsUrl(message.author.avatar)}
              alt=""
              className="h-[18px] w-[18px] rounded-full object-cover ring-1 ring-white/15 shrink-0"
              loading="lazy"
            />
          )}

          {preferences.showBadges &&
            message.author.badges.map((b, idx) => <BadgeChip key={`${b.id}-${idx}`} badge={b} />)}

          <span
            className="font-bold tracking-tight"
            style={{ color: message.author.color || '#e4e4e7' }}
          >
            {message.author.displayName}
          </span>

          {isReturning && !isFirstMsg && (
            <span className="rounded bg-zinc-700/70 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
              Returning
            </span>
          )}

          {message.eventType === 'follow' && (
            <Heart size={12} className="text-pink-400 fill-pink-400" />
          )}

          <span className="opacity-45 font-semibold">:</span>
        </span>

        {/* Message Body */}
        <span
          className={`${message.highlights.action ? 'italic opacity-90' : ''}`}
          style={{ color: 'var(--mc-text)' }}
        >
          {renderSegments()}
        </span>
      </div>

      {/* Hover Action Toolbar (Hidden in OBS Overlay) */}
      {!isOverlay && !message.deleted && (
        <div
          className="pointer-events-none absolute right-2 top-1.5 flex items-center gap-0.5 rounded-lg border px-1 py-0.5 opacity-0 shadow-lg backdrop-blur-md transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100"
          style={{
            backgroundColor: 'rgba(12, 12, 18, 0.92)',
            borderColor: 'var(--mc-border)',
          }}
        >
          {onReply && message.platform !== 'tiktok' && (
            <button
              onClick={() => onReply(message)}
              title="Reply to message"
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <Reply size={13} />
            </button>
          )}
          {onPin && (
            <button
              onClick={() => onPin(message)}
              title="Pin to top of chat"
              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-amber-300 cursor-pointer"
            >
              <Pin size={13} />
            </button>
          )}
          {onModerate && message.platform !== 'tiktok' && (
            <>
              <button
                onClick={() => onModerate(message, 'delete')}
                title="Delete message"
                className="rounded p-1 text-zinc-400 hover:bg-red-500/20 hover:text-red-400 cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
              <button
                onClick={() => onModerate(message, 'timeout')}
                title="Timeout user (10m)"
                className="rounded p-1 text-zinc-400 hover:bg-amber-500/20 hover:text-amber-300 cursor-pointer"
              >
                <Clock size={13} />
              </button>
              <button
                onClick={() => onModerate(message, 'ban')}
                title="Ban user"
                className="rounded p-1 text-zinc-400 hover:bg-red-500/25 hover:text-red-400 cursor-pointer"
              >
                <Ban size={13} />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
});
