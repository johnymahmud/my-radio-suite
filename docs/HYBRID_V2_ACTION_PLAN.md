# My Radio Suite (V2) — White-Label Hybrid Self-Hosted Radio Kit Action Plan

- **Product / Kit Name**: **My Radio Suite** (100% White-Label)
- **Default Pilot Station**: **Radio Friday** (`রেডিও ফ্রাইডে`)
- **Active Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Architecture**: White-Label Docker Icecast2 Live Engine + Next.js App Router (`studio-web/`) + Supabase (Postgres + Auth + Realtime) + Cloudflare R2 (Zero-Egress MP3/Podcast AutoDJ Storage)
- **Date**: 2026-12-26

---

## 1. System Architecture Overview (Hybrid Live + 24/7 Cloud AutoDJ)

### Two-Layer Design
1. **Live Layer (`server/icecast/` — Existing V1 Docker Engine):**
   - Runs locally via Docker Desktop (or on a $6/mo VPS for 1,000+ concurrent listeners).
   - Receives real-time audio from Mixxx / BUTT / OBS on port `8000` (`/live`).
   - Exposes real-time telemetry JSON at `/status-json.xsl`.
2. **Always-Online Cloud Layer (`studio-web/` — New Next.js App + Supabase + Cloudflare R2):**
   - Hosted 24/7 on **Vercel / Cloudflare Pages** (stays online even when local PC/Docker is off!).
   - **Smart Failover Engine:**
     - Polls Icecast `/status-json.xsl` every 3–5 seconds.
     - **State A (`LIVE_ON_AIR`):** Icecast `/live` has an active Mixxx/BUTT source → Plays direct live MP3 stream with `LIVE ON AIR` badge.
     - **State B (`CLOUD_AUTODJ`):** Icecast is offline, Docker is stopped, or power is out → Automatically switches to **Cloud AutoDJ Mode** using the active playlist/scheduled show stored in Supabase + MP3 files streamed directly from **Cloudflare R2**!
     - **Virtual Live Clock Sync Algorithm:**
       - Given ordered active playlist tracks `[T1, T2, ..., Tn]` with durations `[d1, d2, ..., dn]` and `totalDuration = sum(di)`:
       - Calculate `cyclePos = (Math.floor(Date.now() / 1000)) % totalDuration`.
       - Walk cumulative durations to find exact active track `Tk` and exact seek offset `offsetSec`.
       - Every listener globally hears the **same track at the same second**, simulating a true 24/7 live radio broadcast with **$0 AutoDJ server CPU cost**!
     - **Priority Show Scheduling:** Before falling back to the default repeat-loop playlist, check `autodj_schedules` for any active time window (`start_time <= now < end_time` in `Asia/Dhaka` or station timezone) to automatically broadcast pre-recorded podcasts/special programs on schedule!
     - **Auto Return to Live:** As soon as Mixxx reconnects to Icecast, listeners automatically crossfade/switch back to `LIVE_ON_AIR` within 3–5 seconds!

---

## 2. Database Schema Design (`supabase/migrations/001_init_hybrid_radio_kit.sql`)

All tables follow Supabase Postgres Best Practices (`uuid` primary keys, `timestamptz`, indexed foreign/filter columns, strict Row-Level Security with cached `(select auth.uid())`, and Realtime publications):

1. **`station_settings`**: Single-row station configuration (name, tagline, theme colors, live stream URL, live status URL, active live ticker/announcement text, ticker enabled flag, AutoDJ enabled flag, social links, station timezone).
2. **`autodj_tracks`**: Uploaded MP3/AAC tracks, podcasts, and jingles stored in Cloudflare R2 (`title`, `artist`, `category` (`music` | `podcast` | `jingle` | `show`), `r2_key`, `public_url`, `duration_seconds`, `file_size_bytes`, `is_active`, `sort_order`).
3. **`autodj_schedules`**: Time-based scheduled broadcasts for pre-recorded shows/podcasts (`title`, `track_id`, `day_of_week` (0–6 or null for one-off), `start_time`, `end_time`, `scheduled_date`, `is_active`).
4. **`shoutbox_messages`**: Realtime listener & RJ chat (`sender_name`, `message`, `is_rj`, `is_pinned`, `is_deleted`, `created_at`).
5. **`song_requests`**: Listener song request queue (`requester_name`, `song_title`, `artist_name`, `dedication_note`, `status` (`pending` | `playing` | `played` | `rejected`), `created_at`).

---

## 3. Phased Implementation Roadmap (Phase 9A → 9E)

### Phase 9A: Foundation, Docs Sync & Supabase SQL Schema (Current — Completed in this sprint)
- [x] Create feature branch `feature/08-hybrid-cloud-radio-kit`.
- [x] Document Business Plan (`docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`) and Technical Action Plan (`docs/HYBRID_V2_ACTION_PLAN.md`).
- [x] Sync `MASTER_BLUEPRINT.md`, `CURRENT_STATE.md`, `PROJECT_LOG.md`, `NEXT_STEPS.md`.
- [x] Author production-ready SQL migration `supabase/migrations/001_init_hybrid_radio_kit.sql` + `studio-web/.env.example`.

### Phase 9B: Next.js + Tailwind Studio App Scaffolding (`studio-web/`) — Completed ✅
- [x] Scaffold Next.js App Router (TypeScript + Tailwind CSS + Lucide Icons) in `studio-web/`.
- [x] Build **Smart Hybrid Audio Engine** (`LIVE_ON_AIR` ↔ `CLOUD_AUTODJ` with Virtual Live Clock Sync + graceful offline/demo mode when env keys are not yet configured).
- [x] Build **Branded Listener Web Page (`/`)**:
  - Station header, dynamic badge (`LIVE ON AIR` / `AUTO DJ 24/7` / `OFFLINE`), live metrics.
  - **Live Scrolling Announcement Ticker Bar** (real-time via Supabase Realtime).
  - Audio player with seamless Live ↔ Cloud AutoDJ transitions.
  - Interactive **Shoutbox Chat** & **Song Request Form** (real-time via Supabase Realtime).

### Phase 9C: Secure RJ Admin Control Room (`/admin`) — Completed ✅
- [x] Replace client-side JS passkey with **Supabase Auth (Email/Password)** protected `/admin` routes (`/admin/login` + server `getUser()` gate).
- [x] **Tab 1 — Live Broadcast & Mixxx/BUTT Console:** Caster.fm-style connection credentials, dual status (`SERVER` & `BROADCAST`), live telemetry, and uptime.
- [x] **Tab 2 — Cloud Media Library & AutoDJ Manager:** Direct presigned upload of MP3/podcast files to **Cloudflare R2** (`/api/r2/presign` using `@aws-sdk/client-s3`), automatic browser-side audio duration extraction, active/mute toggle, delete, and **Time-Based Show Scheduler**.
- [x] **Tab 3 — Live Audience Control:** Real-time Shoutbox moderation (reply with `RJ` badge, pin, delete), Song Request queue (`Pending` → `Playing` → `Played` / `Rejected`), and **Live Scroll / Ticker Broadcast** control.
- [x] **Tab 4 — Station Branding & Settings:** Edit station name, tagline, location, logo URL, theme colors, stream URLs, and AutoDJ toggle directly from `/admin`.

### Phase 9C+: Broadcast Console Deck, Dual Storage & Browser Mic Studio — Built & Locally Verified ✅
- [x] **Dual Cloud Storage (`002_supabase_storage_autodj_bucket.sql`):** Card-free Supabase Storage (`autodj-media`, 1 GB free) active by default; Cloudflare R2 (`r2.ts`, 10 GB free, $0 egress) pre-wired to auto-activate whenever `R2_*` env keys are added.
- [x] **Live AutoDJ Broadcast Console Deck (`003_autodj_console_controls.sql`, `autodj-clock.ts`, `AdminStudio.tsx`):**
  - Real-time Now Playing + 1-second progress bar (`চলছে / বাকি / মোট`) + `Up Next` card + `🎧 Studio Monitor`.
  - Manual RJ controls synced globally via Supabase Realtime: `▶ Play Now`, `+ Next (Up Next)`, `⏭ Skip`, `🔄 Auto Loop`, and `↑/↓` playlist reorder.
- [x] **Browser Mic & Audio Input Studio (`BrowserMicRecorder.tsx`):** Select local mic/USB audio interface, live VU level meter, record RJ talk breaks or solo podcasts, preview, and 1-click publish to `Play Now` / `Up Next` / Library (works 100% in cloud even when Docker is off).

### Phase 9D: Full E2E Testing, Cloud Deployment & Real-Time Web-Mic Research (Next Sprint)
- [ ] Run remaining live tests: Browser Mic Recording + Upload + Play Now, Realtime Shoutbox & RJ Moderation, Song Requests, Live Scrolling Ticker, White-Label Branding, and Time-Based Show Scheduler.
- [ ] Deploy `studio-web/` to **Vercel Free Tier** (`https://my-radio-suite.vercel.app` or custom domain) with Supabase env vars.
- [ ] Run full external **4G/5G Mobile Power-Cut Failover Test** (Vercel URL on phone → Live Mixxx → Stop Docker → Automatic Cloud AutoDJ takeover → Restart Mixxx → Return to Live).
- [ ] **Research & Design — Real-Time Browser Live RJ Mic (Mixxx-free):**
  - Evaluate & prototype **LiveKit Cloud Free** (5,000 participant-mins/mo, WebRTC live audio even when Docker is OFF) vs **Docker WebDJ Bridge** (`WebSocket → FFmpeg → Icecast /live`, unlimited hours when Docker/VPS is ON).
- [ ] **Research & Design — Pro Broadcast Console Polish:** AutoDJ track crossfading, automatic station jingle insertion (every N songs), drag-and-drop playlist sorting, audio loudness normalization, listener history/analytics, and Cloudflare R2 migration when scaling beyond 5 GB/mo.

### Phase 9E: Flutter Sync & Turnkey Commercial Radio Kit Packaging
- [ ] Refresh Flutter SDK packages (`cd mobile_app && flutter pub get`), fix Android `INTERNET` permission + `audio_service` lock-screen background controls.
- [ ] Connect `mobile_app/` Flutter client to Supabase Realtime (Shoutbox, Song Requests, Ticker) + Cloud AutoDJ fallback.
- [ ] Package commercial **My Radio Suite** turnkey onboarding kit (`INSTALL_GUIDE.md`, `.env` setup wizard, and 1,000+ listener VPS guide for Hetzner/RackNerd/Oracle Cloud).

---

## 4. User Prerequisites Checklist (আপনার করণীয় — মাত্র ১০ মিনিট)

To connect the real cloud layer (Phase 9B/9C), you will need 3 free accounts:

1. **Supabase Free Account** ([supabase.com](https://supabase.com)):
   - Create 1 new project (e.g., `my-radio-suite`, Region: Singapore `ap-southeast-1` for lowest latency to Bangladesh).
   - Run `supabase/migrations/001_init_hybrid_radio_kit.sql` in **SQL Editor**.
   - Create 1 RJ Admin user in **Authentication → Users**.
   - Copy: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. **Cloudflare R2 Free Bucket** (inside your existing [dash.cloudflare.com](https://dash.cloudflare.com) account):
   - Go to **R2 Object Storage → Create bucket** (e.g., `my-radio-suite-media`).
   - Enable **Public Development URL** (or attach custom subdomain like `media.yourdomain.com`) + configure CORS for `GET, PUT, HEAD`.
   - Create an **R2 API Token** (Object Read & Write for `my-radio-suite-media`).
   - Copy: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL`.
3. **Vercel Free Account** ([vercel.com](https://vercel.com)):
   - Sign in with your GitHub account (`johnymahmud`) to deploy `studio-web/` in 1 click when ready.
