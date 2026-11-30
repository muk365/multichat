import React, { useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileText,
  Scale,
  Download,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Radio,
} from 'lucide-react';
import { PlatformIcon } from './PlatformIcons';

export type LegalTab = 'privacy' | 'terms' | 'legal';

export const DISCORD_URL = 'https://discord.com/users/116615033059803144';
export const OWNER_NAME = 'Muk365';

export function DiscordIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export function SiteFooter({
  onNavigate,
}: {
  onNavigate: (route: 'landing' | 'studio' | LegalTab) => void;
}) {
  const year = new Date().getFullYear();

  return (
    <footer
      role="contentinfo"
      className="relative z-10 border-t border-white/[0.08] bg-black/50 py-8 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400 sm:justify-start">
            <Radio size={14} className="text-violet-400" />
            <span className="font-semibold text-zinc-200">
              © {year} {OWNER_NAME} — MultiChat Studio
            </span>
            <span className="hidden text-zinc-600 sm:inline">•</span>
            <span>All rights reserved</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/15 px-3 py-1.5 text-xs font-semibold text-[#c7ceff] transition hover:bg-[#5865F2]/25 hover:text-white"
            >
              <DiscordIcon size={14} />
              <span>Contact {OWNER_NAME} on Discord</span>
              <ExternalLink size={11} className="opacity-70" />
            </a>

            <div className="hidden items-center gap-2.5 border-l border-white/10 pl-3 sm:flex">
              <PlatformIcon platform="twitch" size={14} />
              <PlatformIcon platform="youtube" size={14} />
              <PlatformIcon platform="kick" size={14} />
              <PlatformIcon platform="tiktok" size={14} />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-white/[0.06] pt-4 text-[11px] text-zinc-400 sm:justify-between">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <button
              type="button"
              onClick={() => onNavigate('privacy')}
              className="transition hover:text-white cursor-pointer"
            >
              Privacy Policy (RGPD / GDPR)
            </button>
            <button
              type="button"
              onClick={() => onNavigate('terms')}
              className="transition hover:text-white cursor-pointer"
            >
              Terms of Service
            </button>
            <button
              type="button"
              onClick={() => onNavigate('legal')}
              className="transition hover:text-white cursor-pointer"
            >
              Legal Notice (Mentions Légales)
            </button>
          </div>
          <span className="text-zinc-500">
            Zero tracking cookies • Strictly necessary session cookie only (CNIL exempt)
          </span>
        </div>
      </div>
    </footer>
  );
}

export function LegalPages({
  tab,
  onNavigate,
}: {
  tab: LegalTab;
  onNavigate: (route: 'landing' | 'studio' | LegalTab) => void;
}) {
  const [deleting, setDeleting] = useState(false);
  const [deletedMsg, setDeletedMsg] = useState('');

  const handleExport = async () => {
    try {
      const resp = await fetch('/api/account/export');
      if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'multichat-studio-data.json';
        a.click();
        URL.revokeObjectURL(url);
        return;
      }
    } catch {}
    // Static CDN mode fallback: export locally saved browser demo preferences
    const rawPrefs = localStorage.getItem('multichat_static_demo_prefs_v1');
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: 'static-browser-demo',
      note: 'No server-side personal data or OAuth tokens are stored on the static website.',
      preferences: rawPrefs ? JSON.parse(rawPrefs) : null,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'multichat-studio-demo-data.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAll = async () => {
    if (
      !window.confirm(
        'Permanently delete all your stored OAuth tokens, preferences, and session data? You will be signed out of all platforms.'
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      try {
        localStorage.removeItem('multichat_static_demo_prefs_v1');
      } catch {}
      const resp = await fetch('/api/account/delete-all', { method: 'POST' });
      if (resp.ok && (resp.headers.get('content-type') || '').includes('application/json')) {
        const data = await resp.json();
        setDeletedMsg(data.message || 'All your data has been permanently erased.');
      } else {
        setDeletedMsg(
          'All local browser demo preferences have been permanently erased. (The static website stores zero server-side data.)'
        );
      }
    } catch {
      setDeletedMsg('All local browser demo preferences have been permanently erased.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#06060b] text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0a0a12]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3.5">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-300 transition hover:text-white cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to Home</span>
          </button>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
            {(
              [
                ['privacy', 'Privacy (RGPD)', ShieldCheck],
                ['terms', 'Terms', FileText],
                ['legal', 'Mentions Légales', Scale],
              ] as Array<[LegalTab, string, typeof ShieldCheck]>
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  tab === id
                    ? 'bg-violet-600 text-white'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon size={12} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('studio')}
            className="rounded-xl bg-violet-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-500 cursor-pointer"
          >
            Open Studio
          </button>
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12">
        {tab === 'privacy' && (
          <article className="space-y-8">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 ring-1 ring-emerald-500/30">
                <ShieldCheck size={12} /> RGPD / GDPR &amp; Google API Compliant
              </span>
              <h1 className="font-display mt-3 text-3xl font-extrabold text-white">
                Privacy Policy / Politique de Confidentialité
              </h1>
              <p className="mt-2 text-xs text-zinc-400">
                Last updated: November 2026 • Applicable under EU Regulation (EU) 2016/679 (RGPD /
                GDPR) and French Law n°78-17 (Loi Informatique et Libertés).
              </p>
            </div>

            {/* Interactive RGPD Controls */}
            <section className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-5">
              <h2 className="text-sm font-bold text-white">
                Exercise Your RGPD Rights Instantly (Art. 15, 17 &amp; 20)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                Download a portable JSON copy of your session data or permanently erase all stored
                OAuth tokens, preferences, and session cookies in one click.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={handleExport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15 cursor-pointer"
                >
                  <Download size={13} />
                  Export My Data (JSON)
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDeleteAll}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-semibold text-red-200 hover:bg-red-500/25 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 size={13} />
                  {deleting ? 'Deleting...' : 'Delete All My Data'}
                </button>
              </div>
              {deletedMsg && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 size={14} />
                  <span>{deletedMsg}</span>
                </div>
              )}
            </section>

            <section className="space-y-3 text-sm leading-relaxed text-zinc-300">
              <h2 className="text-lg font-bold text-white">1. Data Controller (Responsable de traitement)</h2>
              <p>
                <strong>MultiChat Studio</strong> is published and operated by{' '}
                <strong>{OWNER_NAME}</strong> (France). For any privacy, RGPD, or data deletion
                request, contact {OWNER_NAME} directly on Discord:{' '}
                <a
                  href={DISCORD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline hover:text-violet-300"
                >
                  {DISCORD_URL}
                </a>
                .
              </p>

              <h2 className="pt-3 text-lg font-bold text-white">2. Data Collected &amp; Purpose</h2>
              <ul className="list-disc space-y-1.5 pl-5 text-zinc-300">
                <li>
                  <strong>OAuth Account Data (Twitch, YouTube, Kick):</strong> When you explicitly
                  sign in via OAuth, we store your public channel ID, display name, username,
                  profile avatar URL, and your OAuth access/refresh tokens strictly to read live
                  chat, send messages on your behalf, and perform moderation actions you initiate.
                </li>
                <li>
                  <strong>Windows Desktop App (Local-First Storage):</strong> When using the
                  installed Windows Desktop App, your own Twitch, YouTube, and Kick API credentials
                  and OAuth tokens are stored <strong>100% locally on your own computer</strong>{' '}
                  (inside <code>%APPDATA%\MultiChat Studio\data\</code>), encrypted at rest with
                  authenticated <strong>AES-256-GCM</strong> encryption, and are never transmitted
                  to any MultiChat Studio server.
                </li>
                <li>
                  <strong>Online Demo Website (Netlify Static CDN):</strong> The public website is
                  hosted as a 100% static frontpage and client-side interactive demo. No developer
                  OAuth keys are active, and no personal data is transmitted to or stored on any
                  MultiChat Studio backend server (demo theme preferences are saved solely inside
                  your browser&apos;s local storage).
                </li>
                <li>
                  <strong>Live Chat Messages:</strong> Incoming chat messages (from Twitch, YouTube,
                  Kick, and TikTok LIVE) are processed strictly in volatile server memory (RAM,
                  capped at 250 recent messages per active session), are <strong>never</strong>{' '}
                  written to disk or sold, and are purged automatically 2 minutes after you close
                  the studio and OBS overlay.
                </li>
                <li>
                  <strong>Customization Preferences:</strong> Your chosen theme, font size,
                  highlight settings, keywords, and private OBS overlay token.
                </li>
              </ul>

              <h2 className="pt-3 text-lg font-bold text-white">
                3. Legal Basis (Base légale — Art. 6 RGPD)
              </h2>
              <p>
                Data is processed solely on the basis of your explicit consent when connecting third-party
                streaming accounts (Art. 6(1)(a)) and for providing the requested chat dashboard
                functionality (Art. 6(1)(b)). We do <strong>not</strong> profile users, display
                targeted ads, or sell/share data with third parties.
              </p>

              <h2 className="pt-3 text-lg font-bold text-white">
                4. Cookies &amp; Trackers (Conformité CNIL)
              </h2>
              <p>
                MultiChat Studio uses <strong>zero</strong> analytics, marketing, or third-party
                tracking cookies. We set only <strong>one strictly necessary technical cookie</strong>:{' '}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs text-violet-300">
                  mc_sid
                </code>{' '}
                (<code>HttpOnly; SameSite=Lax; Secure</code>, max 90 days) to isolate your private
                chat session from other users. Under Article 82 of the French{' '}
                <em>Loi Informatique et Libertés</em> and CNIL guidelines, strictly necessary
                functional cookies are exempt from consent banners.
              </p>

              <h2 className="pt-3 text-lg font-bold text-white">
                5. Google / YouTube API Services — Limited Use Disclosure
              </h2>
              <p>
                MultiChat Studio uses the <strong>YouTube Data API v3</strong> (scope{' '}
                <code>youtube.force-ssl</code> and <code>userinfo.profile</code>) to display your
                YouTube channel name/avatar, read live chat &amp; Super Chats, send messages, and
                perform moderation actions you explicitly trigger.
              </p>
              <p className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs text-zinc-200">
                MultiChat Studio&apos;s use and transfer to any other app of information received
                from Google APIs will adhere to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline"
                >
                  Google API Services User Data Policy
                </a>
                , including the <strong>Limited Use</strong> requirements. By using YouTube features,
                you also agree to the{' '}
                <a
                  href="https://www.youtube.com/t/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline"
                >
                  YouTube Terms of Service
                </a>{' '}
                and{' '}
                <a
                  href="https://policies.google.com/privacy"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline"
                >
                  Google Privacy Policy
                </a>
                . You can revoke MultiChat Studio&apos;s access to your Google account at any time
                via{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline"
                >
                  Google Security Settings
                </a>{' '}
                or by clicking <strong>Logout</strong> / <strong>Delete All My Data</strong>.
              </p>

              <h2 className="pt-3 text-lg font-bold text-white">
                6. Data Retention, Hosting &amp; International Transfers
              </h2>
              <p>
                The public website is hosted as a static site on <strong>Netlify</strong> (Netlify,
                Inc., 512 2nd Street, Suite 200, San Francisco, CA 94107, USA — protected under EU
                Standard Contractual Clauses). Because the public demo runs 100% client-side in your
                browser, MultiChat Studio stores zero user accounts or chat messages on its servers.
                When using the Windows Desktop App, all settings and encrypted OAuth tokens remain
                strictly on your local PC. You can clear all local data immediately at any time
                using the button above.
              </p>

              <h2 className="pt-3 text-lg font-bold text-white">
                7. Your Rights &amp; Supervisory Authority (CNIL)
              </h2>
              <p>
                Under the RGPD, you have the right to access, rectify, export (portability),
                restrict, object to, and erase your personal data. If you believe your rights are
                not respected, you may lodge a complaint with the French supervisory authority:{' '}
                <a
                  href="https://www.cnil.fr/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 underline"
                >
                  CNIL (Commission Nationale de l&apos;Informatique et des Libertés)
                </a>
                .
              </p>
            </section>
          </article>
        )}

        {tab === 'terms' && (
          <article className="space-y-6 text-sm leading-relaxed text-zinc-300">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-white">
                Terms of Service / Conditions d&apos;Utilisation
              </h1>
              <p className="mt-2 text-xs text-zinc-400">
                Last updated: November 2026 • © {new Date().getFullYear()} {OWNER_NAME} — MultiChat
                Studio
              </p>
            </div>

            <h2 className="pt-2 text-lg font-bold text-white">1. Service Description</h2>
            <p>
              MultiChat Studio is a free real-time multi-platform live stream chat dashboard
              developed by <strong>{OWNER_NAME}</strong>, allowing creators to read, highlight,
              customize, moderate, and reply to live chat across Twitch, YouTube Live, Kick, and
              TikTok LIVE.
            </p>

            <h2 className="pt-2 text-lg font-bold text-white">2. Third-Party Platform Terms</h2>
            <p>
              By connecting your accounts through MultiChat Studio, you agree to comply with the
              respective Terms of Service and Community Guidelines of{' '}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-400 underline"
              >
                YouTube
              </a>
              ,{' '}
              <a
                href="https://www.twitch.tv/p/legal/terms-of-service/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-400 underline"
              >
                Twitch
              </a>
              , Kick, and TikTok. You are solely responsible for messages sent and moderation
              actions taken using your connected accounts.
            </p>

            <h2 className="pt-2 text-lg font-bold text-white">3. Acceptable Use</h2>
            <p>
              You agree not to abuse API rate limits, send automated spam, attempt unauthorized
              access to other users&apos; sessions, or use the service for unlawful activities.
            </p>

            <h2 className="pt-2 text-lg font-bold text-white">4. Disclaimer &amp; Availability</h2>
            <p>
              MultiChat Studio is provided &quot;as is&quot; without warranty of uninterrupted
              uptime. Third-party platform APIs (Twitch, YouTube, Kick, TikTok) and free cloud
              hosting limits may occasionally interrupt connectivity.
            </p>

            <h2 className="pt-2 text-lg font-bold text-white">5. Intellectual Property &amp; Law</h2>
            <p>
              MultiChat Studio&apos;s design and source code are © {new Date().getFullYear()}{' '}
              <strong>{OWNER_NAME}</strong>. Platform logos belong to their respective trademark
              owners. These terms are governed by French law. Contact:{' '}
              <a
                href={DISCORD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-400 underline"
              >
                {OWNER_NAME} on Discord
              </a>
              .
            </p>
          </article>
        )}

        {tab === 'legal' && (
          <article className="space-y-6 text-sm leading-relaxed text-zinc-300">
            <div>
              <h1 className="font-display text-3xl font-extrabold text-white">
                Mentions Légales / Legal Notice
              </h1>
              <p className="mt-2 text-xs text-zinc-400">
                Conformément à l&apos;article 6 de la loi n°2004-575 du 21 juin 2004 pour la
                confiance dans l&apos;économie numérique (LCEN).
              </p>
            </div>

            <div className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.025] p-6">
              <div>
                <h2 className="text-base font-bold text-white">Éditeur du site (Publisher)</h2>
                <p className="mt-1">
                  Projet personnel non commercial édité par <strong>{OWNER_NAME}</strong> (France).
                  <br />
                  Contact direct via Discord :{' '}
                  <a
                    href={DISCORD_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-violet-400 underline"
                  >
                    {DISCORD_URL}
                  </a>
                </p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <h2 className="text-base font-bold text-white">Hébergeur (Hosting Provider)</h2>
                <p className="mt-1">
                  <strong>Netlify, Inc.</strong>
                  <br />
                  512 2nd Street, Suite 200, San Francisco, CA 94107, États-Unis
                  <br />
                  Site web :{' '}
                  <a
                    href="https://www.netlify.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-violet-400 underline"
                  >
                    https://www.netlify.com
                  </a>
                </p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <h2 className="text-base font-bold text-white">Propriété intellectuelle</h2>
                <p className="mt-1">
                  © {new Date().getFullYear()} <strong>{OWNER_NAME} — MultiChat Studio</strong>.
                  Tous droits réservés. Twitch, YouTube, Kick et TikTok sont des marques déposées de
                  leurs propriétaires respectifs ; MultiChat Studio n&apos;est pas affilié à ces
                  plateformes.
                </p>
              </div>

              <div className="border-t border-white/10 pt-4">
                <h2 className="text-base font-bold text-white">Données personnelles (RGPD)</h2>
                <p className="mt-1">
                  Consultez notre{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('privacy')}
                    className="text-violet-400 underline cursor-pointer"
                  >
                    Politique de Confidentialité (RGPD)
                  </button>{' '}
                  pour exercer vos droits d&apos;accès, de portabilité et d&apos;effacement.
                </p>
              </div>
            </div>
          </article>
        )}
      </main>

      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}
