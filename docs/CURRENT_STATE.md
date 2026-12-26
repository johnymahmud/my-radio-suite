# My Radio Suite: Current State & System Health (AI Cold-Start Snapshot)

> **For Future AI Agents / Developers:** Read this file + [`docs/AGENT_RULES.md`](./AGENT_RULES.md) + [`docs/NEXT_STEPS.md`](./NEXT_STEPS.md) before touching any code.  
> **MANDATORY RULE 4:** NEVER auto-sync docs, `git commit`, or `git push` without the user testing first and giving explicit permission!

- **Product / Kit Name**: **My Radio Suite** (100% White-Label Hybrid Self-Hosted Online Radio Kit)
- **Default Pilot / Showcase Station**: **Radio Friday** (`রেডিও ফ্রাইডে`)
- **GitHub Repository**: `https://github.com/johnymahmud/my-radio-suite.git` *(renamed from `radiocharu-web-app` on 2026-12-26; local folder still `f:\Vibecoding\radiocharu-web-app`)*
- **Current Version**: `v0.9.3-studio-console-deck`
- **Active Branch**: `feature/08-hybrid-cloud-radio-kit` *(Stable hardened V1 remains untouched on `main`)*
- **Current Phase**: **Phase 9C+ Complete — Next.js V2 Hybrid Studio, Live AutoDJ Broadcast Console Deck, Dual Cloud Storage & Browser Mic Recorder Built & Locally Verified**
- **Next Milestone**: **Phase 9D — Remaining E2E Tests (Mic Recording, Shoutbox/Ticker, Branding), Vercel 24/7 Cloud Deployment & Real-Time Web-Mic Research (LiveKit vs Docker WebDJ)**
- **Last Updated**: 2026-12-27

---

## 1. Complete System Status Matrix (Ground Truth)

| Component | Location | Status | Verified / Notes |
| :--- | :--- | :--- | :--- |
| **V1 Live Docker Engine (Icecast2)** | [`server/icecast/`](../server/icecast/) & [`docker-compose.yml`](../docker-compose.yml) | 🟢 **Live & Hardened** | Container `myradiosuite_icecast` (`:8000`) on portable `myradiosuite_network`. Dynamic `.env` injection (`envsubst`) for `STATION_NAME` & passwords. Proven `ICECAST_BURST_SIZE=65535` (do NOT raise to `131072` — causes Android Chrome stall). |
| **V1 Nginx Web & Legacy Admin** | [`web/`](../web/) & [`web/nginx.conf`](../web/nginx.conf) | 🟢 **Live & Verified** | Container `myradiosuite_web_admin` (`:3000`). Single deduplicated CORS headers (`proxy_hide_header`), same-origin LAN/domain proxy routing (`192.168.0.100:3000` tested live on Android mobile with Mixxx!). |
| **Cloudflare Zero Trust Tunnel** | `myradiosuite_tunnel` & [`tunnel/`](../tunnel/) | 🟢 **Connected** | Connected via QUIC to Dhaka (`dac07`) & Mumbai (`bom08`) edge using token in `.env`. Public custom domain routing deferred until custom domain is ready. |
| **V2 Next.js Hybrid Studio App** | [`studio-web/`](../studio-web/) (`:3001`) | 🟢 **Built & Verified** | Next.js `15.5.31` (patched CVE-2025-66478), React 19, TypeScript (`0 errors`), Tailwind v4. Runs locally on `http://localhost:3001` (`/` Listener, `/admin` RJ Studio, `/admin/login` Auth). |
| **Supabase Cloud (Auth + Postgres + Realtime + Storage)** | [`supabase/migrations/`](../supabase/migrations/) & `studio-web/.env.local` | 🟢 **Connected & Migrated** | Live Supabase project `my-radio-suite` (`ap-southeast-1`). All 3 SQL migrations (`001`, `002`, `003`) executed cleanly. RJ user (`radio.charu@gmail.com`) logged in via real Supabase Auth (`307 -> /admin/login` verified). |
| **24/7 Cloud AutoDJ & Failover Engine** | [`autodj-clock.ts`](../studio-web/src/lib/autodj-clock.ts) & [`useHybridRadio.ts`](../studio-web/src/hooks/useHybridRadio.ts) | 🟢 **Verified Live** | **Magic Test 1 PASSED:** Live Mixxx (`LIVE ON AIR`) automatically switched to `CLOUD AUTODJ` when Mixxx stopped, playing 4 uploaded MP3s from Supabase Storage (`autodj-media` bucket, card-free 1 GB) with Virtual Live Clock sync. |
| **Live AutoDJ Broadcast Console Deck** | [`AdminStudio.tsx`](../studio-web/src/components/AdminStudio.tsx) | 🟢 **Verified Live** | Shows live Now Playing, 1-second progress bar (`চলছে / বাকি / মোট`), `Up Next` card, `🎧 Monitor শুনুন`, `▶ Play Now`, `+ Next`, `⏭ Skip`, `🔄 Auto`, and `↑/↓` playlist reorder. |
| **Browser Mic / Audio Card Studio** | [`BrowserMicRecorder.tsx`](../studio-web/src/components/BrowserMicRecorder.tsx) | 🟡 **Built (Needs Live Mic Test)** | Audio input device selector + live VU meter + `MediaRecorder` + preview + 1-click `Play Now` / `Up Next` / `Save`. UI verified live; actual microphone recording & upload test pending next session. |
| **Cloudflare R2 Audio Storage** | [`r2.ts`](../studio-web/src/lib/r2.ts) & `/api/r2/*` | 🟡 **Code Ready (Deferred)** | Pre-built presigned PUT/DELETE API routes ready to auto-activate as soon as `R2_*` keys are added to `.env.local`. Deferred for now to remain 100% card-free during development. |
| **Flutter Multi-Platform App** | [`mobile_app/`](../mobile_app/) | 🟡 **V1 Rebranded (Needs V2 Sync)** | Rebranded defaults to `Radio Friday` / `My Radio Suite`. Needs `flutter pub get` (SDK updated on host), Android `INTERNET` + `audio_service` lock-screen controls, and Phase 9E sync with Supabase Realtime + Cloud AutoDJ. |

---

## 2. What Was Planned vs What Remains Open

### Completed & Verified
- [x] V1 3-Service Docker Ecosystem (`myradiosuite_icecast`, `myradiosuite_web_admin`, `myradiosuite_tunnel`) hardened & live-tested with Mixxx (`48000 Hz` WASAPI) + Android phone playback.
- [x] Strategic decision documented: **Hybrid Self-Hosted Radio Kit (`My Radio Suite`)** instead of complex Multi-Tenant SaaS ([`BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`](./BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md)).
- [x] Master white-label refactoring (`My Radio Suite` product + `Radio Friday` pilot station + dynamic `.env` & Supabase branding).
- [x] V2 Next.js 15.5.31 Studio (`studio-web/`) built with Hybrid Live ↔ Cloud AutoDJ, Live Broadcast Console Deck, Manual Queue (`Play Now` / `Up Next` / `Skip` / Reorder), Dual Cloud Storage (Card-Free Supabase Storage now + Cloudflare R2 ready), Realtime Shoutbox/Requests/Ticker, and Browser Mic Recorder.
- [x] `docs/AGENT_RULES.md` Rule 4 enforced: Human Verification Gate before docs sync, commit, or push.

### Still Pending / Next Sessions & Research
- [ ] **Manual Testing Pending:** Browser Mic Recorder live recording & upload test, Shoutbox/Song Request/Scrolling Ticker Realtime E2E test, White-Label Branding live update test, and Time-Based Show Scheduler test.
- [ ] **Vercel 24/7 Cloud Deployment (Phase 9D):** Deploy `studio-web/` to Vercel Free Tier with Supabase env vars and run full external 4G/5G power-cut failover test.
- [ ] **Deep Research & Build — Real-Time Browser Live RJ Mic (Mixxx-free):**
  - *Option 1 (Zero-Docker Cloud Real-Time Mic):* **LiveKit Cloud Free** (5,000 participant-mins/mo, no card) WebRTC live audio room when Docker is off.
  - *Option 2 (Unlimited Self-Hosted Live Mic):* **Docker WebDJ Bridge (`WebSocket → FFmpeg → Icecast /live`)** with Web Audio API Mic + Background Music ducking mixer.
- [ ] **Advanced Broadcast Console Polish (Research & UX):** Crossfade between AutoDJ tracks, drag-and-drop playlist sorting, automatic station jingle insertion every N songs, audio loudness normalization, listener analytics history, and mobile-optimized RJ Console.
- [ ] **Cloudflare R2 Production Upgrade:** Enable R2 (10 GB free, $0 egress) once ready for high listener volume (replacing 5 GB/mo Supabase Storage egress cap).
- [ ] **Flutter Mobile App V2 Sync (Phase 9E):** `flutter pub get`, connect to Supabase Realtime & Cloud AutoDJ fallback, add `audio_service` lock-screen controls, build release APK/IPA.
- [ ] **Commercial Turnkey Packaging (Phase 9E):** 1-click buyer onboarding wizard, VPS 1,000+ listener deployment script (`Hetzner`/`RackNerd`/`Oracle Free`), and Bangla/English buyer handbook.

---

## 3. Critical Technical Facts (Never Forget!)
1. **Icecast Burst Size:** Keep `ICECAST_BURST_SIZE=65535` (64 KB). Increasing to `131072` caused Android Chrome HTML5 `<audio>` to stall over chunked HTTP/1.1.
2. **Mixxx on this Windows Host:** Realtek Audio uses **`48000 Hz`** with **`Windows WASAPI`** (`44100 Hz` gives `Invalid sample rate` error).
3. **Free Cloud Hosting Reality:** No card-free cloud hosts 24/7 Docker Icecast (Render/Koyeb sleep & block port 8000; GCP has only 1 GB free egress). Only **Oracle Cloud Always Free** (requires card) or budget VPS ($12–$15/yr RackNerd / €4.5/mo Hetzner) hosts 24/7 Docker Icecast for 1,000+ listeners. Until then, **Vercel + Supabase (24/7 Cloud AutoDJ) + Local PC/Old Laptop Docker (Live Mixxx)** gives true $0 card-free 24/7 uptime.
4. **Storage Egress Rule:** Supabase Storage Free Tier (1 GB storage / 5 GB monthly egress) is great for dev & testing without a card, but **Cloudflare R2** (10 GB / $0 egress — already wired in `studio-web/src/lib/r2.ts`) should be enabled before high-traffic public launch.
