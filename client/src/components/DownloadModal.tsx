import React, { useEffect } from 'react';
import {
  X,
  Download,
  Monitor,
  FolderArchive,
  ExternalLink,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';

export interface ReleaseDownloads {
  version: string;
  releasesPageUrl: string;
  installerUrl: string;
  installerName?: string;
  installerSize?: string;
  portableUrl: string;
  portableName?: string;
  portableSize?: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  downloads: ReleaseDownloads;
}

export function DownloadModal({ open, onClose, downloads }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const installerHref = downloads.installerUrl || downloads.releasesPageUrl;
  const portableHref = downloads.portableUrl || downloads.releasesPageUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-violet-500/30 bg-[#0d0d16] shadow-[0_30px_90px_-15px_rgba(145,70,255,0.45)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-gradient-to-r from-violet-950/60 via-[#120d22] to-fuchsia-950/40 px-6 py-5">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-2 rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-bold text-violet-200">
              <Monitor size={12} />
              <span>Windows 10 / 11 (64-bit) • v{downloads.version}</span>
            </div>
            <h2
              id="download-modal-title"
              className="font-display text-xl font-extrabold text-white sm:text-2xl"
            >
              Choose Your Windows Download
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Both versions include the exact same features, local AES-256-GCM vault, and in-app update checker.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Two Option Cards */}
        <div className="grid gap-4 p-6 sm:grid-cols-2">
          {/* Option 1: Installer */}
          <div className="flex flex-col rounded-2xl border border-violet-500/40 bg-violet-500/[0.08] p-5 transition hover:border-violet-400/60">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/25 text-violet-300 ring-1 ring-violet-500/40">
                <Monitor size={20} />
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/30">
                Recommended
              </span>
            </div>

            <h3 className="font-display text-base font-extrabold text-white">
              Windows Installer
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-300">
              Classic setup wizard that installs cleanly on your PC with shortcuts and easy uninstallation.
            </p>

            <ul className="mt-3.5 space-y-1.5 text-[11px] text-zinc-300">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                <span>Start Menu &amp; Desktop shortcut</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                <span>1-click in-app auto-updater</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-emerald-400" />
                <span>Standard Windows Add/Remove</span>
              </li>
            </ul>

            <div className="mt-5 pt-2">
              <a
                href={installerHref}
                target="_blank"
                rel="noopener noreferrer"
                className="lp-gradient-btn lp-shimmer-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-violet-600/30 transition hover:scale-[1.02]"
              >
                <Download size={14} />
                <span>Download Setup (.exe)</span>
              </a>
              <div className="mt-2 truncate text-center font-mono text-[10px] text-zinc-400">
                {downloads.installerName || `MultiChat-Studio-Setup-${downloads.version}.exe`}
                {downloads.installerSize ? ` • ${downloads.installerSize}` : ''}
              </div>
            </div>
          </div>

          {/* Option 2: Portable */}
          <div className="flex flex-col rounded-2xl border border-white/12 bg-white/[0.03] p-5 transition hover:border-cyan-400/50 hover:bg-white/[0.045]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/35">
                <FolderArchive size={20} />
              </div>
              <span className="rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300 ring-1 ring-cyan-500/30">
                Zero Install
              </span>
            </div>

            <h3 className="font-display text-base font-extrabold text-white">
              Portable Version
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-300">
              Single standalone executable — launch straight from any folder or USB drive with no installer.
            </p>

            <ul className="mt-3.5 space-y-1.5 text-[11px] text-zinc-300">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-cyan-400" />
                <span>No installation wizard needed</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-cyan-400" />
                <span>Run from any folder or USB stick</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 size={12} className="shrink-0 text-cyan-400" />
                <span>Delete the .exe to remove anytime</span>
              </li>
            </ul>

            <div className="mt-5 pt-2">
              <a
                href={portableHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-4 py-2.5 text-xs font-extrabold text-cyan-100 transition hover:bg-cyan-500/25 hover:text-white"
              >
                <Download size={14} />
                <span>Download Portable (.exe)</span>
              </a>
              <div className="mt-2 truncate text-center font-mono text-[10px] text-zinc-400">
                {downloads.portableName || `MultiChat-Studio-Portable-${downloads.version}.exe`}
                {downloads.portableSize ? ` • ${downloads.portableSize}` : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Footer: SmartScreen tip + GitHub Releases link */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-black/35 px-6 py-3.5 text-[11px] text-zinc-400">
          <div className="flex items-center gap-2">
            <ShieldCheck size={14} className="shrink-0 text-emerald-400" />
            <span>
              Unsigned indie build: if Windows SmartScreen appears, click{' '}
              <strong className="text-zinc-200">More info → Run anyway</strong>.
            </span>
          </div>
          <a
            href={downloads.releasesPageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-violet-300 transition hover:text-white"
          >
            <span>All GitHub Releases</span>
            <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </div>
  );
}
