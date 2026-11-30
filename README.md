# MultiChat Studio — Twitch • YouTube • Kick • TikTok

A standalone **Windows Desktop App** (Electron) + **Render Landing Frontpage** uniting Twitch, YouTube Live, Kick, and TikTok LIVE chats into one fluid, customizable studio.

### Why Desktop App + Render Frontpage?
- **Unlimited 12–24h+ Streams & Thousands of Messages:** Runs natively on the streamer's own PC with zero cloud RAM limits, zero proxy disconnects, and 0ms local OBS Browser Source overlays (`http://localhost:17432/?overlay=1`).
- **Bring Your Own Keys (BYOK) — Zero Shared Quotas:** Every streamer uses their own Twitch, YouTube (full 10,000 units/day quota), and Kick OAuth keys — encrypted locally with **AES-256-GCM** in `%APPDATA%\MultiChat Studio\`.
- **Zero Cloud IP Blocks:** TikTok LIVE & Kick connect directly from the streamer's home IP.

---

## Build the Windows Installer & Portable `.exe`

```bash
npm install
npm run dist:win
```

This outputs two ready-to-distribute files inside `release/`:
- `MultiChat Studio Setup 1.0.0.exe` (Windows NSIS installer with Start Menu & Desktop shortcut)
- `MultiChat-Studio-Portable-1.0.0.exe` (Zero-install portable executable)

Upload either `.exe` to **GitHub Releases** (`https://github.com/muk365/multichat/releases/new`) or **Google Drive**, then set `DOWNLOAD_URL` on Render!

---

## Run Locally (Web or Electron Dev)

```bash
npm run dev          # Local web dev (API + Vite HMR)
npm run electron:dev # Build & launch Electron desktop app locally
```

---

## Render Frontpage Deployment

Render hosts the animated Landing Page, Interactive Browser Demo, and RGPD Legal Pages (`/privacy`, `/terms`, `/legal`):
- **Build Command:** `npm install --omit=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check:** `/healthz`
- **Env Vars:** `NODE_ENV=production`, `PUBLIC_MODE=true`, `HOST=0.0.0.0`, `APP_URL=https://<your-app>.onrender.com`, `DOWNLOAD_URL=<your-github-release-or-gdrive-link>`
