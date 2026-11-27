import React, { useState } from 'react';
import {
  X,
  Palette,
  Sparkles,
  Volume2,
  Tv,
  RotateCcw,
  Copy,
  Check,
  Plus,
  Play,
} from 'lucide-react';
import type { Density, MessageStyle, Preferences, ThemeId } from '../types';
import { THEMES } from '../types';
import { playAlertSound } from '../utils/sounds';

interface Props {
  open: boolean;
  onClose: () => void;
  preferences: Preferences;
  overlayToken?: string;
  onUpdate: (patch: Partial<Preferences>) => void;
  onReset: () => void;
  onRotateOverlayToken?: () => void;
}

const FONTS = ['Inter', 'Plus Jakarta Sans', 'Space Grotesk', 'JetBrains Mono', 'system-ui'];

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-1.5 hover:bg-white/[0.03]">
      <div>
        <div className="text-xs font-semibold text-zinc-200">{label}</div>
        {description && <div className="text-[11px] text-zinc-500">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition cursor-pointer ${
          checked ? 'bg-violet-600' : 'bg-zinc-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </label>
  );
}

export function CustomizeDrawer({
  open,
  onClose,
  preferences,
  overlayToken = '',
  onUpdate,
  onReset,
  onRotateOverlayToken,
}: Props) {
  const [tab, setTab] = useState<'look' | 'highlights' | 'alerts' | 'obs'>('look');
  const [keywordInput, setKeywordInput] = useState('');
  const [copiedObs, setCopiedObs] = useState(false);

  if (!open) return null;

  const overlayUrl = overlayToken
    ? `${window.location.origin}/?overlay=1&token=${encodeURIComponent(overlayToken)}`
    : `${window.location.origin}/?overlay=1`;

  const addKeyword = () => {
    const clean = keywordInput.trim();
    if (!clean) return;
    if (!preferences.keywords.includes(clean)) {
      onUpdate({ keywords: [...preferences.keywords, clean] });
    }
    setKeywordInput('');
  };

  const removeKeyword = (kw: string) => {
    onUpdate({ keywords: preferences.keywords.filter((k) => k !== kw) });
  };

  const copyOverlay = () => {
    navigator.clipboard.writeText(overlayUrl).catch(() => {});
    setCopiedObs(true);
    setTimeout(() => setCopiedObs(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]">
      <div className="flex-1" onClick={onClose} />
      <aside
        className="flex h-full w-full max-w-[390px] flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--mc-bg)',
          borderColor: 'var(--mc-border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{
            backgroundColor: 'var(--mc-surface)',
            borderColor: 'var(--mc-border)',
          }}
        >
          <div>
            <h2 className="text-base font-extrabold text-white">Customize Chat Studio</h2>
            <p className="text-[11px] text-zinc-400">All changes apply live &amp; sync to OBS overlay</p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onReset}
              title="Reset to defaults"
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw size={15} />
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          className="grid grid-cols-4 gap-1 border-b p-2"
          style={{
            backgroundColor: 'var(--mc-surface)',
            borderColor: 'var(--mc-border)',
          }}
        >
          {[
            { id: 'look', label: 'Style', icon: Palette },
            { id: 'highlights', label: 'Highlights', icon: Sparkles },
            { id: 'alerts', label: 'Sounds', icon: Volume2 },
            { id: 'obs', label: 'OBS', icon: Tv },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id as typeof tab)}
              className={`inline-flex items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === id
                  ? 'bg-violet-600 text-white shadow'
                  : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="mc-scroll flex-1 space-y-5 overflow-y-auto p-5">
          {tab === 'look' && (
            <>
              {/* Theme Picker */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Color Theme
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(THEMES) as ThemeId[]).map((tid) => {
                    const t = THEMES[tid];
                    const active = preferences.theme === tid;
                    return (
                      <button
                        key={tid}
                        onClick={() => onUpdate({ theme: tid })}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-violet-500 bg-violet-500/15 ring-1 ring-violet-500/40'
                            : 'border-white/10 bg-white/[0.03] hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="flex -space-x-1">
                          {t.preview.map((c, idx) => (
                            <span
                              key={idx}
                              className="h-4 w-4 rounded-full ring-1 ring-white/20"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <span className="truncate text-xs font-semibold text-zinc-200">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Typography & Size */}
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Typography &amp; Spacing
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-300">
                    Font Family
                  </label>
                  <select
                    value={preferences.fontFamily}
                    onChange={(e) => onUpdate({ fontFamily: e.target.value })}
                    className="h-9 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-white outline-none"
                  >
                    {FONTS.map((f) => (
                      <option key={f} value={f} className="bg-zinc-900">
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-semibold text-zinc-300">Font Size</span>
                    <span className="font-mono text-violet-300">{preferences.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={22}
                    value={preferences.fontSize}
                    onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
                    className="w-full accent-violet-500"
                  />
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold text-zinc-300">Density</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['compact', 'comfortable', 'spacious'] as Density[]).map((d) => (
                      <button
                        key={d}
                        onClick={() => onUpdate({ density: d })}
                        className={`rounded-xl py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                          preferences.density === d
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-zinc-400 hover:bg-white/10'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-semibold text-zinc-300">Message Style</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['cards', 'Elevated Cards'],
                        ['alternating', 'Alternating Rows'],
                        ['flat', 'Clean Flat'],
                        ['minimal', 'Minimal Stream'],
                      ] as Array<[MessageStyle, string]>
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        onClick={() => onUpdate({ messageStyle: id })}
                        className={`rounded-xl py-1.5 text-xs font-semibold transition cursor-pointer ${
                          preferences.messageStyle === id
                            ? 'bg-violet-600 text-white'
                            : 'bg-white/5 text-zinc-400 hover:bg-white/10'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visibility Toggles */}
              <div className="space-y-1">
                <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Elements
                </div>
                <Toggle
                  label="Platform Icons"
                  checked={preferences.showPlatformIcons}
                  onChange={(v) => onUpdate({ showPlatformIcons: v })}
                />
                <Toggle
                  label="Platform Accent Bar"
                  description="Color-coded left border per platform"
                  checked={preferences.showPlatformAccentBar}
                  onChange={(v) => onUpdate({ showPlatformAccentBar: v })}
                />
                <Toggle
                  label="Timestamps"
                  checked={preferences.showTimestamps}
                  onChange={(v) => onUpdate({ showTimestamps: v })}
                />
                <Toggle
                  label="User Badges"
                  description="Broadcaster, Mod, VIP, Sub, Founder, Member"
                  checked={preferences.showBadges}
                  onChange={(v) => onUpdate({ showBadges: v })}
                />
                <Toggle
                  label="User Avatars"
                  checked={preferences.showAvatars}
                  onChange={(v) => onUpdate({ showAvatars: v })}
                />
                <Toggle
                  label="3rd-Party Emotes (7TV / BTTV / FFZ)"
                  checked={preferences.showThirdPartyEmotes}
                  onChange={(v) => onUpdate({ showThirdPartyEmotes: v })}
                />
                <Toggle
                  label="Show TikTok Joins & Likes"
                  description="Keep off to reduce high-volume stream noise"
                  checked={preferences.showJoinsAndLikes}
                  onChange={(v) => onUpdate({ showJoinsAndLikes: v })}
                />
              </div>
            </>
          )}

          {tab === 'highlights' && (
            <>
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Twitch &amp; Multi-Platform Highlights
                </div>

                {[
                  {
                    key: 'watchStreak' as const,
                    label: 'Twitch Watch Streaks',
                    desc: 'Golden flame banner for consecutive streams watched',
                  },
                  {
                    key: 'firstMessage' as const,
                    label: 'First-Time Chatters',
                    desc: 'Highlight new viewers (Twitch first-msg tag)',
                  },
                  {
                    key: 'highlightedMessage' as const,
                    label: 'Channel Point Highlights & Raids',
                    desc: 'Highlighted message redemptions & announcements',
                  },
                  {
                    key: 'monetized' as const,
                    label: 'Subs, Super Chats, Bits & TikTok Gifts',
                    desc: 'Rich event cards for every monetized event',
                  },
                  {
                    key: 'mentions' as const,
                    label: 'Custom Keyword Mentions',
                    desc: 'Highlight messages matching your alert words below',
                  },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-white/[0.02] p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white">{item.label}</div>
                      <div className="text-[11px] text-zinc-500">{item.desc}</div>
                    </div>
                    <input
                      type="color"
                      value={preferences.highlightColors[item.key]}
                      onChange={(e) =>
                        onUpdate({
                          highlightColors: {
                            ...preferences.highlightColors,
                            [item.key]: e.target.value,
                          },
                        })
                      }
                      title="Accent color"
                      className="h-7 w-7 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          highlights: {
                            ...preferences.highlights,
                            [item.key]: !preferences.highlights[item.key],
                          },
                        })
                      }
                      className={`relative h-5 w-9 shrink-0 rounded-full transition cursor-pointer ${
                        preferences.highlights[item.key] ? 'bg-violet-600' : 'bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                          preferences.highlights[item.key] ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                ))}

                <Toggle
                  label="Returning Chatter Pill"
                  description="Subtle tag for viewers returning to Twitch chat"
                  checked={preferences.highlights.returningChatter}
                  onChange={(v) =>
                    onUpdate({ highlights: { ...preferences.highlights, returningChatter: v } })
                  }
                />
              </div>

              {/* Custom Keywords */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Keyword Alert Words
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={keywordInput}
                    onChange={(e) => setKeywordInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && addKeyword()}
                    placeholder="e.g. @yourname, !question"
                    className="h-9 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-violet-500"
                  />
                  <button
                    type="button"
                    onClick={addKeyword}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
                  >
                    <Plus size={13} /> Add
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {preferences.keywords.length === 0 ? (
                    <span className="text-[11px] text-zinc-500">No keywords added yet.</span>
                  ) : (
                    preferences.keywords.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1 rounded-full bg-pink-500/15 px-2.5 py-1 text-xs font-semibold text-pink-300 ring-1 ring-pink-500/30"
                      >
                        {kw}
                        <button
                          onClick={() => removeKeyword(kw)}
                          className="hover:text-white cursor-pointer"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'alerts' && (
            <div className="space-y-4">
              <Toggle
                label="Enable Audio Alerts"
                description="Clean synthesized chimes (no popups or external files)"
                checked={preferences.sounds.enabled}
                onChange={(v) => onUpdate({ sounds: { ...preferences.sounds, enabled: v } })}
              />

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="font-semibold text-zinc-300">Alert Volume</span>
                  <span className="font-mono text-violet-300">
                    {Math.round(preferences.sounds.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={preferences.sounds.volume}
                  onChange={(e) =>
                    onUpdate({ sounds: { ...preferences.sounds, volume: Number(e.target.value) } })
                  }
                  className="w-full accent-violet-500"
                />
              </div>

              <div className="space-y-1">
                <Toggle
                  label="Watch Streak Chime"
                  checked={preferences.sounds.onWatchStreak}
                  onChange={(v) =>
                    onUpdate({ sounds: { ...preferences.sounds, onWatchStreak: v } })
                  }
                />
                <Toggle
                  label="First-Time Chatter Chime"
                  checked={preferences.sounds.onFirstMessage}
                  onChange={(v) =>
                    onUpdate({ sounds: { ...preferences.sounds, onFirstMessage: v } })
                  }
                />
                <Toggle
                  label="Super Chat / Sub / Bits / Gift Chime"
                  checked={preferences.sounds.onMonetized}
                  onChange={(v) => onUpdate({ sounds: { ...preferences.sounds, onMonetized: v } })}
                />
                <Toggle
                  label="Keyword Mention Chime"
                  checked={preferences.sounds.onMention}
                  onChange={(v) => onUpdate({ sounds: { ...preferences.sounds, onMention: v } })}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => playAlertSound('watch_streak', preferences.sounds.volume)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Play size={12} /> Test Streak
                </button>
                <button
                  type="button"
                  onClick={() => playAlertSound('first_message', preferences.sounds.volume)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-300 ring-1 ring-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
                >
                  <Play size={12} /> Test First Msg
                </button>
                <button
                  type="button"
                  onClick={() => playAlertSound('monetized', preferences.sounds.volume)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500/15 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                >
                  <Play size={12} /> Test Monetized
                </button>
                <button
                  type="button"
                  onClick={() => playAlertSound('mention', preferences.sounds.volume)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-pink-500/15 py-2 text-xs font-semibold text-pink-300 ring-1 ring-pink-500/30 hover:bg-pink-500/25 cursor-pointer"
                >
                  <Play size={12} /> Test Mention
                </button>
              </div>
            </div>
          )}

          {tab === 'obs' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-xs leading-relaxed text-zinc-200">
                Add this URL as a <strong>Browser Source</strong> in OBS Studio (or as a Custom
                Browser Dock for the full dashboard). It automatically renders your unified chat
                with all highlights, badges, and live styling!
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Private OBS Browser Source URL
                  </span>
                  {onRotateOverlayToken && (
                    <button
                      type="button"
                      onClick={onRotateOverlayToken}
                      className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Regenerate Secret
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 truncate rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs text-violet-300">
                    {overlayUrl}
                  </code>
                  <button
                    onClick={copyOverlay}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-violet-600 px-3 text-xs font-semibold text-white hover:bg-violet-500 cursor-pointer"
                  >
                    {copiedObs ? <Check size={13} /> : <Copy size={13} />}
                    {copiedObs ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1.5 text-[10px] text-zinc-500">
                  Treat this link as private — it authenticates OBS strictly to your personal session.
                </p>
              </div>

              <Toggle
                label="Transparent Background"
                checked={preferences.overlay.transparent}
                onChange={(v) => onUpdate({ overlay: { ...preferences.overlay, transparent: v } })}
              />
              <Toggle
                label="Legible Drop Shadow"
                description="Crisp text shadow over bright gameplay"
                checked={preferences.overlay.dropShadow}
                onChange={(v) => onUpdate({ overlay: { ...preferences.overlay, dropShadow: v } })}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
