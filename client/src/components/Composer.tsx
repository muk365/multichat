import React, { useState } from 'react';
import { Send, Smile, X, CornerDownRight, Lock, Sparkles } from 'lucide-react';
import type { ChatMessage, Platform, PlatformStatus } from '../types';
import { PLATFORM_META } from '../types';
import { PlatformIcon } from './PlatformIcons';

const SENDABLE_PLATFORMS: Platform[] = ['twitch', 'youtube', 'kick'];

interface Props {
  platforms: Record<Platform, PlatformStatus>;
  simulatorRunning: boolean;
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  onSend: (targets: Platform[], text: string) => Promise<void>;
  onOpenConnect: () => void;
}

const QUICK_EMOTES = ['🔥', '💜', 'GG', 'PogChamp', 'KEKW', 'LUL', '❤️', '🙌', '⚡', '🎉', 'W', '👀'];

export function Composer({
  platforms,
  simulatorRunning,
  replyTo,
  onCancelReply,
  onSend,
  onOpenConnect,
}: Props) {
  const [text, setText] = useState('');
  const [selectedTargets, setSelectedTargets] = useState<Platform[]>([...SENDABLE_PLATFORMS]);
  const [sending, setSending] = useState(false);
  const [showEmotes, setShowEmotes] = useState(false);

  const effectiveTargets = replyTo ? [replyTo.platform] : selectedTargets;
  const allSelected = SENDABLE_PLATFORMS.every((p) => effectiveTargets.includes(p));

  const toggleTarget = (p: Platform) => {
    if (replyTo) return;
    setSelectedTargets((prev) =>
      prev.includes(p) ? (prev.length > 1 ? prev.filter((x) => x !== p) : prev) : [...prev, p]
    );
  };

  const selectAllTargets = () => {
    setSelectedTargets([...SENDABLE_PLATFORMS]);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSend(effectiveTargets, trimmed);
      setText('');
      setShowEmotes(false);
    } finally {
      setSending(false);
    }
  };

  const anySelectedCanSend = effectiveTargets.some(
    (p) => platforms[p]?.canSend || simulatorRunning
  );

  return (
    <div
      className="relative shrink-0 rounded-2xl border p-2.5"
      style={{
        backgroundColor: 'var(--mc-surface)',
        borderColor: 'var(--mc-border)',
      }}
    >
      {/* Reply Preview Banner */}
      {replyTo && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-violet-500/12 px-3 py-1.5 text-xs ring-1 ring-violet-500/30">
          <div className="flex min-w-0 items-center gap-1.5">
            <CornerDownRight size={13} className="shrink-0 text-violet-400" />
            <PlatformIcon platform={replyTo.platform} size={13} />
            <span className="truncate text-zinc-200">
              Replying to <strong className="text-white">{replyTo.author.displayName}</strong>:{' '}
              <span className="text-zinc-400">{replyTo.text}</span>
            </span>
          </div>
          <button
            onClick={onCancelReply}
            className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Platform Target Selector Row */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            Send to:
          </span>
          {SENDABLE_PLATFORMS.map((p) => {
            const st = platforms[p];
            const meta = PLATFORM_META[p];
            const active = effectiveTargets.includes(p);
            const canWrite = st?.canSend || simulatorRunning;

            return (
              <button
                key={p}
                type="button"
                onClick={() => toggleTarget(p)}
                title={
                  canWrite
                    ? `Send to ${meta.name}${st?.channel ? ` (#${st.channel})` : ''}`
                    : `Sign in to ${meta.name} OAuth to send messages`
                }
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold transition cursor-pointer ${
                  active
                    ? 'text-white shadow-sm'
                    : 'border-white/5 bg-white/[0.03] text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-300'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: meta.softBg,
                        borderColor: meta.border,
                      }
                    : undefined
                }
              >
                <PlatformIcon platform={p} size={13} />
                <span>{meta.name}</span>
                {!canWrite && <Lock size={10} className="opacity-60" />}
              </button>
            );
          })}
          {!replyTo && (
            <button
              type="button"
              onClick={selectAllTargets}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                allSelected
                  ? 'border-violet-500/60 bg-violet-500/20 text-violet-200'
                  : 'border-white/5 bg-white/[0.03] text-zinc-400 hover:bg-white/10 hover:text-zinc-200'
              }`}
            >
              All
            </button>
          )}
        </div>

        {!anySelectedCanSend && (
          <button
            type="button"
            onClick={onOpenConnect}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-400 hover:text-violet-300 cursor-pointer"
          >
            <Sparkles size={11} />
            Login via OAuth to send live
          </button>
        )}
      </div>

      {/* Quick Emote Bar */}
      {showEmotes && (
        <div
          className="mb-2 flex flex-wrap items-center gap-1.5 rounded-xl border p-2"
          style={{
            backgroundColor: 'var(--mc-surface-alt)',
            borderColor: 'var(--mc-border)',
          }}
        >
          {QUICK_EMOTES.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${em} `)}
              className="rounded-lg bg-white/5 px-2 py-1 text-xs font-medium text-zinc-200 transition hover:bg-violet-500/25 hover:text-white cursor-pointer"
            >
              {em}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setText('/announce ')}
            className="ml-auto rounded-lg bg-fuchsia-500/15 px-2 py-1 text-[11px] font-semibold text-fuchsia-300 ring-1 ring-fuchsia-500/30 hover:bg-fuchsia-500/25 cursor-pointer"
          >
            /announce
          </button>
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setShowEmotes((v) => !v)}
          title="Quick emotes & commands"
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition cursor-pointer ${
            showEmotes
              ? 'border-violet-500/60 bg-violet-500/20 text-violet-300'
              : 'border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Smile size={17} />
        </button>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && replyTo) onCancelReply();
          }}
          placeholder={
            simulatorRunning
              ? 'Send a message to chat (Demo Mode active — echoes instantly)...'
              : `Message ${effectiveTargets.map((p) => PLATFORM_META[p].name).join(' + ')}...`
          }
          className="h-10 min-w-0 flex-1 rounded-xl border px-3.5 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-violet-500/70 focus:ring-2 focus:ring-violet-500/20"
          style={{
            backgroundColor: 'var(--mc-bg)',
            borderColor: 'var(--mc-border)',
          }}
        />

        <button
          type="submit"
          disabled={!text.trim() || sending}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
        >
          <Send size={15} />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}
