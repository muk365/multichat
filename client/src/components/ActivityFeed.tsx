import React from 'react';
import {
  Flame,
  Sparkles,
  DollarSign,
  Gift,
  Radio,
  Star,
  Zap,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { PLATFORM_META } from '../types';
import { PlatformIcon } from './PlatformIcons';

interface Props {
  messages: ChatMessage[];
  simulatorRunning: boolean;
  onTriggerSim: (kind: string) => void;
  onPin: (msg: ChatMessage) => void;
}

export function ActivityFeed({ messages, simulatorRunning, onTriggerSim, onPin }: Props) {
  const events = messages
    .filter(
      (m) =>
        m.eventType === 'watch_streak' ||
        m.highlights.firstMessage ||
        m.highlights.monetized ||
        m.highlights.highlighted ||
        m.eventType === 'raid' ||
        m.eventType === 'subscription' ||
        m.eventType === 'resub' ||
        m.eventType === 'gift_sub' ||
        m.eventType === 'superchat' ||
        m.eventType === 'gift'
    )
    .slice(-40)
    .reverse();

  return (
    <aside
      className="flex h-full w-[290px] shrink-0 flex-col overflow-hidden rounded-2xl border"
      style={{
        backgroundColor: 'var(--mc-surface)',
        borderColor: 'var(--mc-border)',
      }}
    >
      <div
        className="flex items-center justify-between border-b px-3.5 py-2.5"
        style={{ borderColor: 'var(--mc-border)' }}
      >
        <div className="flex items-center gap-2">
          <Zap size={15} className="text-amber-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-200">
            Highlights & Alerts
          </span>
        </div>
        <span className="rounded-full bg-white/8 px-2 py-0.5 font-mono text-[11px] text-zinc-300">
          {events.length}
        </span>
      </div>

      {/* Quick Test Event Triggers (great for testing styles & alerts!) */}
      <div
        className="border-b px-3 py-2.5"
        style={{
          backgroundColor: 'var(--mc-surface-alt)',
          borderColor: 'var(--mc-border)',
        }}
      >
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            Test Alert Triggers
          </span>
          {simulatorRunning && (
            <span className="text-[10px] font-semibold text-emerald-400">Auto-Demo ON</span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => onTriggerSim('watch_streak')}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
          >
            <Flame size={11} /> Watch Streak
          </button>
          <button
            onClick={() => onTriggerSim('first_message')}
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500/15 px-2 py-1 text-[11px] font-semibold text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
          >
            <Sparkles size={11} /> First Msg
          </button>
          <button
            onClick={() => onTriggerSim('superchat')}
            className="inline-flex items-center gap-1 rounded-lg bg-red-500/15 px-2 py-1 text-[11px] font-semibold text-red-300 ring-1 ring-red-500/30 hover:bg-red-500/25 cursor-pointer"
          >
            <DollarSign size={11} /> Super Chat
          </button>
          <button
            onClick={() => onTriggerSim('tiktok_gift')}
            className="inline-flex items-center gap-1 rounded-lg bg-pink-500/15 px-2 py-1 text-[11px] font-semibold text-pink-300 ring-1 ring-pink-500/30 hover:bg-pink-500/25 cursor-pointer"
          >
            <Gift size={11} /> TikTok Gift
          </button>
          <button
            onClick={() => onTriggerSim('kick_gift')}
            className="inline-flex items-center gap-1 rounded-lg bg-lime-500/15 px-2 py-1 text-[11px] font-semibold text-lime-300 ring-1 ring-lime-500/30 hover:bg-lime-500/25 cursor-pointer"
          >
            <Star size={11} /> Kick Gift
          </button>
          <button
            onClick={() => onTriggerSim('raid')}
            className="inline-flex items-center gap-1 rounded-lg bg-violet-500/15 px-2 py-1 text-[11px] font-semibold text-violet-300 ring-1 ring-violet-500/30 hover:bg-violet-500/25 cursor-pointer"
          >
            <Radio size={11} /> Twitch Raid
          </button>
        </div>
      </div>

      {/* Live Highlighted Events List */}
      <div className="mc-scroll flex-1 space-y-2 overflow-y-auto p-2.5">
        {events.length === 0 ? (
          <div className="py-10 text-center text-xs text-zinc-500">
            Watch Streaks, First-Time Chatters, Subs, Super Chats, Bits &amp; Gifts will stay pinned
            here so you never miss a moment.
          </div>
        ) : (
          events.map((ev) => {
            const meta = PLATFORM_META[ev.platform];
            let label = 'Highlighted';
            let pillClass = 'bg-purple-500/20 text-purple-300';
            if (ev.eventType === 'watch_streak') {
              label = `🔥 ${ev.eventData?.streakCount || 2}-Stream Streak`;
              pillClass = 'bg-amber-500/20 text-amber-300';
            } else if (ev.highlights.firstMessage) {
              label = '✨ First-Time Chatter';
              pillClass = 'bg-cyan-500/20 text-cyan-300';
            } else if (ev.eventType === 'superchat') {
              label = `Super Chat ${ev.eventData?.amountDisplay || ''}`;
              pillClass = 'bg-orange-500/25 text-orange-200';
            } else if (ev.eventType === 'gift') {
              label = `${ev.eventData?.giftCount || 1}x ${ev.eventData?.giftName || 'Gift'}`;
              pillClass = 'bg-pink-500/20 text-pink-200';
            } else if (ev.eventType === 'bits') {
              label = ev.eventData?.amountDisplay || 'Bits';
              pillClass = 'bg-sky-500/20 text-sky-300';
            } else if (ev.eventType === 'raid') {
              label = `Raid (${ev.eventData?.viewerCount || 0})`;
              pillClass = 'bg-violet-500/25 text-violet-200';
            } else if (ev.eventType === 'gift_sub') {
              label = `Gifted ${ev.eventData?.giftCount || 1} Subs`;
              pillClass = 'bg-lime-500/20 text-lime-300';
            } else if (ev.eventType === 'subscription' || ev.eventType === 'resub' || ev.eventType === 'membership') {
              label = ev.eventData?.months ? `Sub • ${ev.eventData.months}m` : 'New Sub';
              pillClass = 'bg-emerald-500/20 text-emerald-300';
            }

            return (
              <div
                key={ev.id}
                onClick={() => onPin(ev)}
                title="Click to pin to top of chat"
                className="cursor-pointer rounded-xl border p-2.5 transition hover:brightness-110"
                style={{
                  backgroundColor: 'var(--mc-bg)',
                  borderColor: 'var(--mc-border)',
                  borderLeft: `3px solid ${meta.color}`,
                }}
              >
                <div className="mb-1 flex items-center justify-between gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${pillClass}`}>
                    {label}
                  </span>
                  <PlatformIcon platform={ev.platform} size={13} />
                </div>
                <div className="text-xs font-bold" style={{ color: ev.author.color }}>
                  {ev.author.displayName}
                </div>
                {ev.text && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-zinc-300">{ev.text}</p>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
