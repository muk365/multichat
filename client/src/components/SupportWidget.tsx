import React, { useEffect, useRef, useState } from 'react';
import { Heart, Sparkles, X, ExternalLink, Wand2, Coffee } from 'lucide-react';
import { DISCORD_URL, DiscordIcon, OWNER_NAME } from './LegalPages';

interface Props {
  variant: 'floating' | 'toolbar';
  tipUrl?: string;
}

export function SupportWidget({ variant, tipUrl = '' }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const panel = open && (
    <div
      role="dialog"
      aria-label="Support & Custom Requests"
      className={`mc-msg-enter z-50 w-[310px] overflow-hidden rounded-2xl border border-pink-500/35 bg-[#10101a]/95 p-4 text-left shadow-[0_24px_70px_-12px_rgba(0,0,0,0.85)] backdrop-blur-xl ${
        variant === 'floating'
          ? 'absolute right-0 bottom-13'
          : 'absolute right-0 top-10'
      }`}
    >
      {/* Top glow accent */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: 'linear-gradient(90deg, #ec4899, #a855f7, #f59e0b)',
        }}
      />

      <div className="mb-2.5 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500/25 to-amber-500/25 text-pink-300 ring-1 ring-pink-400/35">
            <Heart size={14} className="fill-pink-400 text-pink-400" />
          </span>
          <div>
            <h3 className="text-xs font-extrabold text-white">
              Support &amp; Customizations
            </h3>
            <p className="text-[10px] text-zinc-400">Built independently by {OWNER_NAME}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Close panel"
          className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X size={13} />
        </button>
      </div>

      <p className="text-xs leading-relaxed text-zinc-300">
        Enjoying <strong className="text-white">MultiChat Studio</strong>? Want a{' '}
        <strong className="text-pink-200">custom feature</strong>, personalized overlay, or tailored
        stream setup? Leave a tip to support development or message{' '}
        <strong className="text-white">{OWNER_NAME}</strong> directly!
      </p>

      {/* Feature / Custom Request Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {['Custom Features', 'App Personalization', 'Custom Overlays'].map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300"
          >
            <Wand2 size={9} className="text-violet-400" />
            {tag}
          </span>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="mt-3.5 space-y-2">
        {tipUrl && (
          <a
            href={tipUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-600 via-fuchsia-600 to-amber-500 px-3 py-2 text-xs font-bold text-white shadow-lg shadow-pink-600/25 transition hover:brightness-110"
          >
            <Coffee size={13} />
            <span>Leave a Tip to {OWNER_NAME}</span>
            <ExternalLink size={11} className="opacity-80" />
          </a>
        )}

        <a
          href={DISCORD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition ${
            tipUrl
              ? 'border border-[#5865F2]/45 bg-[#5865F2]/20 text-[#d8ddff] hover:bg-[#5865F2]/30'
              : 'bg-[#5865F2] shadow-lg shadow-[#5865F2]/25 hover:brightness-110'
          }`}
        >
          <DiscordIcon size={13} />
          <span>
            {tipUrl ? `Contact ${OWNER_NAME} on Discord` : `Tip or Request Customizations on Discord`}
          </span>
          <ExternalLink size={11} className="opacity-80" />
        </a>
      </div>

      <p className="mt-2.5 flex items-center justify-center gap-1 text-center text-[10px] text-zinc-500">
        <Sparkles size={10} className="text-amber-400" />
        <span>100% free app — tips &amp; custom requests are optional</span>
      </p>
    </div>
  );

  if (variant === 'floating') {
    return (
      <div ref={wrapRef} className="fixed right-5 bottom-5 z-40">
        {panel}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          title={`Support ${OWNER_NAME} or request custom features`}
          aria-expanded={open}
          className={`group flex h-11 w-11 items-center justify-center rounded-2xl border shadow-2xl backdrop-blur-md transition duration-200 hover:scale-105 cursor-pointer ${
            open
              ? 'border-pink-400/70 bg-pink-600 text-white shadow-pink-600/40'
              : 'border-pink-400/40 bg-[#141020]/90 text-pink-300 shadow-pink-600/25 hover:border-pink-400/75 hover:bg-pink-600/25 hover:text-white'
          }`}
        >
          <Heart
            size={18}
            className={`transition-transform duration-200 group-hover:scale-110 ${
              open ? 'fill-white' : 'fill-pink-400/80 text-pink-300'
            }`}
          />
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Support ${OWNER_NAME} or request a custom feature`}
        aria-expanded={open}
        className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition cursor-pointer ${
          open
            ? 'border-pink-400/70 bg-pink-500/25 text-pink-200'
            : 'border-pink-500/30 bg-pink-500/10 text-pink-300 hover:border-pink-400/60 hover:bg-pink-500/20 hover:text-white'
        }`}
      >
        <Heart size={14} className="fill-pink-400/80" />
      </button>
      {panel}
    </div>
  );
}
