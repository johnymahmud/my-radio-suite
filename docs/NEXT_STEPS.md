# My Radio Suite: Next Actionable Steps & Cold-Start Playbook

> **Session Handoff Date:** 2026-12-27 | **Active Branch:** `feature/08-hybrid-cloud-radio-kit` | **Version:** `v0.9.3-studio-console-deck`  
> **Reminder (`AGENT_RULES.md` Rule 4):** NEVER auto-sync docs, commit, or push without user testing & explicit approval!

---

## 1. Cold-Start Commands (How to Resume in 30 Seconds Next Session)

1. **Start V1 Live Docker Stack (Icecast + Nginx + Tunnel):**
   ```powershell
   docker compose up -d
   ```
   *(Containers: `myradiosuite_icecast` on `:8000`, `myradiosuite_web_admin` on `:3000`, `myradiosuite_tunnel` on `myradiosuite_network`.)*

2. **Start V2 Next.js Hybrid Studio App (`studio-web/` on `:3001`):**
   ```powershell
   npm run dev --prefix studio-web
   ```
   - **V2 Listener Web App:** `http://localhost:3001/`
   - **V2 RJ Admin Control Room:** `http://localhost:3001/admin` *(Login via Supabase Auth: `radio.charu@gmail.com`)*
   - **V1 Legacy Player / Admin:** `http://localhost:3000/` & `http://localhost:3000/admin/`

3. **Live Mixxx Setup (Windows Realtek Host):**
   - Sound Hardware: `Windows WASAPI`, **`48000 Hz`**, Main: `Speakers (Realtek High Definition Audio)`.
   - Live Broadcasting: `Icecast 2`, Host `localhost`, Port `8000`, Mount `/live`, User `source`, Password from `.env`. Press `Ctrl + L`.

---

## 2. Immediate Pending Tasks for Next Session

### A. Pending Git Commit (Awaiting User Approval)
At the end of the 2026-12-27 session, the following uncommitted files are ready for review and commit on `feature/08-hybrid-cloud-radio-kit`:
- `docs/AGENT_RULES.md` (Rule 4 Human Verification Gate)
- `supabase/migrations/003_autodj_console_controls.sql` (already executed on Supabase!)
- `studio-web/` Phase 9C+ Console Deck + `BrowserMicRecorder.tsx` + `ListenerStudio.tsx` progress bar
- Synced Memory Kit docs (`CURRENT_STATE.md`, `PROJECT_LOG.md`, `HYBRID_V2_ACTION_PLAN.md`, `NEXT_STEPS.md`, `README.md`)

### B. Remaining Local E2E Tests (Before Vercel Deployment)
1. **Browser Mic Studio Test:** Select microphone in `/admin` → `২৪/৭ Cloud AutoDJ` → Record 10s voice break → Click `▶ এখনই অন-এয়ার (Play Now)` → Verify listeners hear it!
2. **Realtime Audience Tests:** Test Shoutbox Chat + RJ Reply + Pin/Delete, Song Request Queue, and Live Scrolling Announcement Ticker broadcast.
3. **White-Label Branding & Scheduler Tests:** Edit station tagline/colors in Tab 4 and test a time-based scheduled show in `Asia/Dhaka` timezone.

### C. Next Feature & Research Tracks (Pick Priority Together Next Session)
1. **Track 1 — Vercel 24/7 Cloud Deployment (Phase 9D):**
   - Connect `johnymahmud/my-radio-suite` (`studio-web/` root dir) to Vercel Free Tier.
   - Add Supabase env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) + public Cloudflare Tunnel stream URL.
   - Verify 24/7 playback on mobile 4G/5G even when local PC/Docker is completely powered off!
2. **Track 2 — Real-Time Browser Live RJ Mic Research & Prototype:**
   - **Zero-Docker Cloud Option:** **LiveKit Cloud Free** (5,000 participant-mins/mo, WebRTC real-time live audio directly from browser mic even with Docker OFF).
   - **Unlimited Self-Hosted Option:** **Docker WebDJ Bridge (`WebSocket → FFmpeg → Icecast /live`)** with Web Audio API Mic + Music ducking mixer (runs on local PC or $12–$15/yr VPS).
3. **Track 3 — Pro Broadcast Console Upgrades:**
   - Smooth audio crossfade between AutoDJ tracks, auto-jingle insertion every N songs, drag-and-drop playlist ordering, loudness normalization, and mobile RJ Console UX.
4. **Track 4 — Cloudflare R2 Scaling + Flutter V2 App (Phase 9E):**
   - Enable Cloudflare R2 (`10 GB free, $0 egress`) when moving to high listener traffic.
   - Refresh `mobile_app/` (`flutter pub get`), sync Flutter client with Supabase Realtime + Cloud AutoDJ, add `audio_service` lock-screen media controls, and package commercial **My Radio Suite** buyer kit.
