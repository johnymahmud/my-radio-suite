# My Radio Suite: Project History & Decision Ledger

All architectural decisions, major implementation milestones, and key sessions are recorded here in reverse chronological order.

---

### [2026-12-27] - Phase 9C+: Live Broadcast Console Deck, Manual Queue, Browser Mic Studio & Rule 4 Gate (`v0.9.3`)
- **Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Author**: Antigravity Assistant & Product Owner
- **Context & User-Driven Enhancements**:
  - Live **Magic Test 1 (Mixxx Live ↔ 24/7 Cloud AutoDJ Failover)** passed cleanly using 4 Bengali MP3s uploaded to card-free **Supabase Storage (`autodj-media`)**.
  - User identified two essential studio-grade needs: (1) RJ Console must show real-time Now Playing, ticking progress bar, Up Next track, and manual `Play Now` / `Up Next` / `Skip` / Reorder controls; (2) RJ should be able to select any microphone / USB audio card right from the web console to record & broadcast RJ talk breaks or solo podcasts even when Mixxx/Docker is offline.
  - User established mandatory **Rule 4 (Human Verification Gate)** in `docs/AGENT_RULES.md`: never auto-sync Markdown docs, commit, or push without user testing & explicit approval.
- **Action Items Completed**:
  1. **Database Migration (`supabase/migrations/003_autodj_console_controls.sql`)**:
     - Added `manual_track_id`, `manual_started_at`, `next_track_id` to `station_settings` (replicated via Supabase Realtime to all listeners in <1s).
     - Added `audio/webm` and `video/webm` to `autodj-media` bucket MIME allowlist for browser `MediaRecorder` uploads.
  2. **Deterministic Manual Queue & Virtual Live Clock (`studio-web/src/lib/autodj-clock.ts`, `useHybridRadio.ts`)**:
     - Upgraded to `resolveAutoDjState()` returning both `current` (with `offsetSeconds`, `remainingSeconds`, `progressPercent`, `playSessionKey`) and `upNext`.
     - Chained `manual_track_id` → `next_track_id` → Scheduled Shows → 24/7 Virtual Live Clock loop so even if RJ closes the browser tab, queued tracks transition seamlessly with $0 server cost.
     - Anchoring current track cleanly when queueing `+ Up Next` prevents any playback jump for listeners.
  3. **Live Broadcast Console Deck (`studio-web/src/components/AdminStudio.tsx`)**:
     - Added dark broadcast deck showing Now Playing, 1-second progress bar (`চলছে / বাকি / মোট`), `Up Next` card, `🎧 Monitor শুনুন`, `⏭ Skip`, `🔄 Auto`, and per-track `▶ ON AIR` / `UP NEXT` badges, `▶ Play Now`, `+ Next`, and `↑/↓` reorder buttons.
     - Added live progress bar and `পরবর্তী: ...` indicator to `ListenerStudio.tsx`.
  4. **Browser Mic & Audio Input Studio (`studio-web/src/components/BrowserMicRecorder.tsx`)**:
     - Built device selector (`enumerateDevices`), live Web Audio API VU meter (`AnalyserNode`), `MediaRecorder`, local audio preview, and 1-click `Play Now` / `Queue Up Next` / `Save to Library` publishing to Supabase Storage (or R2 when configured).
  5. **Infrastructure & Hosting Research Logged**:
     - Evaluated free Docker hosting options (Render/Koyeb sleep & no raw TCP 8000; GCP 1 GB egress cap; Oracle Always Free requires card; Old Laptop / budget $12–$15/yr VPS recommended).
     - Mapped future real-time browser live mic options: **LiveKit Cloud Free** (5,000 mins/mo, zero Docker) vs **Docker WebDJ Bridge (`WebSocket → FFmpeg → Icecast`)** (unlimited).
  6. **Verification**:
     - `tsc --noEmit`: 0 errors; live verification screenshot confirmed Live Broadcast Console Deck (`05 Duare Aiachhe Palki`, `01:08 / 02:48`, `UP NEXT: 07 Amar Har Kala`), Browser Mic Studio, and 4-track playlist controls rendering cleanly on `http://localhost:3001/admin`.

---

### [2026-12-26] - Phase 9B & 9C: Next.js Hybrid Studio App, Cloud AutoDJ & R2 RJ Control Room (`v0.9.2`)
- **Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Author**: Antigravity Assistant & Systems Architect
- **Action Items Completed**:
  1. **Next.js 15.5.31 + TypeScript + Tailwind v4 Application (`studio-web/`)**:
     - Built **Hybrid Live ↔ Cloud AutoDJ Engine** (`src/hooks/useHybridRadio.ts` & `src/lib/autodj-clock.ts`): Polls live Icecast via server-side proxy `/api/icecast-status`, plays direct live Mixxx/BUTT streams when `LIVE_ON_AIR`, automatically fails over to Cloudflare R2 24/7 Cloud AutoDJ synced by a timezone-aware Virtual Live Clock & Priority Show Scheduler when Docker/power is offline, and auto-returns to live on reconnect.
     - Built **White-Label Listener Studio (`/` & `src/components/ListenerStudio.tsx`)**: Dynamic branding from Supabase `station_settings`, Live Scrolling Announcement Ticker (`prefers-reduced-motion` accessible), Realtime Shoutbox Chat (`RJ` badge & pins), and Song Request Queue.
     - Built **Secure RJ Admin Control Room (`/admin`, `/admin/login`, `src/components/AdminStudio.tsx`)**: Supabase Auth gate (with graceful local preview mode before keys are configured), 4 studio tabs (Live Console & Mixxx credentials, Cloudflare R2 Direct Presigned MP3 Uploader + Show Scheduler, Live Audience Moderation & Ticker Broadcast, and White-Label Branding Editor).
     - Built authenticated R2 API routes (`/api/r2/presign`, `/api/r2/delete`) and server-side Icecast proxy (`/api/icecast-status`).
  2. **Verification**:
     - Upgraded `next` to patched `15.5.31` (resolving CVE-2025-66478).
     - Verified `npm run typecheck` (`tsc --noEmit`: 0 errors) and `npm run build` (all 7 routes compiled cleanly).
  3. **Dual Cloud Storage Engine (`002_supabase_storage_autodj_bucket.sql` & `AdminStudio.tsx`)**:
     - Added card-free **Supabase Storage (`autodj-media` public bucket, 1 GB free)** as automatic fallback when Cloudflare R2 credentials are not yet configured, while keeping **Cloudflare R2 (10 GB, $0 egress)** ready to activate automatically as soon as `R2_*` keys are provided.
     - Verified live Supabase Postgres SSR (`200 OK`) and `/admin` Supabase Auth gate (`307 -> /admin/login`).

---

### [2026-12-26] - Master White-Label Refactoring: My Radio Suite & Pilot Station Radio Friday (`v0.9.1`)
- **Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Author**: Antigravity Assistant & Product Owner
- **Decision & Action Items Completed**:
  1. **Product vs Station Separation**:
     - Established **`My Radio Suite`** as the white-label Hybrid Self-Hosted Radio Kit brand (ready to sell/license to any station owner).
     - Set **`Radio Friday` (`রেডিও ফ্রাইডে`)** as the default pilot/showcase station (removing collisions with a separate Radio Charu project).
  2. **Dynamic White-Label Injection Everywhere**:
     - Upgraded `server/icecast/icecast.xml`, `entrypoint.sh`, `docker-compose.yml`, and `server/.env.example` to inject `STATION_NAME`, `STATION_DESCRIPTION`, `STATION_LOCATION`, and `STATION_URL` from `.env` via `envsubst`.
     - Upgraded `supabase/migrations/001_init_hybrid_radio_kit.sql` `station_settings` with `logo_url`, `primary_color`, `accent_color`, `location`, and broadcast hints so station owners customize branding directly from `/admin`.
  3. **Portable Docker Naming & Bridge Network**:
     - Renamed Compose project to `my-radio-suite` with containers `myradiosuite_icecast`, `myradiosuite_web_admin`, `myradiosuite_tunnel` on auto-provisioned `myradiosuite_network` (`driver: bridge` — eliminating manual `docker network create` setup).
  4. **Full Codebase & Docs Rebrand**:
     - Rebranded V1 Web/Admin (`web/`, `admin/`), Tunnel scripts (`tunnel/`, `server/tunnel/`), Flutter defaults & tests (`mobile_app/`), `README.md`, and all `docs/` Memory Kit files.

---

### [2026-12-26] - Phase 9A: Strategic Pivot to Hybrid Self-Hosted Radio Kit (`v0.9.0-hybrid-kit-plan`)
- **Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Author**: Antigravity Assistant & Product Owner
- **Strategic Decision & Rationale**:
  - Audited a complex Multi-Tenant SaaS model (Caster.fm clone) vs a **Hybrid Self-Hosted Radio-in-a-Box Kit**.
  - Selected the **Hybrid Self-Hosted Radio Kit** model to eliminate recurring vendor bandwidth/VPS costs, avoid multi-tenant port & music-copyright liabilities, guarantee **24/7 zero-downtime playback even during local electricity/Docker outages**, and create a clean commercial product sellable to RJs/communities (Self-Hosted License + Done-For-You VPS Launch).
  - Critical cost-engineering choice: Use **Supabase Free Tier** strictly for Auth, Postgres metadata, and Realtime Shoutbox/Requests/Ticker (tiny text bandwidth), and **Cloudflare R2 Free Tier** (10 GB storage, **$0 egress**) for all MP3/podcast AutoDJ audio files (avoiding Supabase's 5 GB/mo storage egress cap).
- **Action Items Completed**:
  1. Created clean feature branch `feature/08-hybrid-cloud-radio-kit` from verified `main`.
  2. Authored `docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md` (commercial tiers, zero-cost economics, 1,000+ listener VPS scaling math, target segments).
  3. Authored `docs/HYBRID_V2_ACTION_PLAN.md` (Virtual Live Clock AutoDJ algorithm, Live ↔ Cloud failover spec, Phase 9A–9E roadmap, user setup checklist).
  4. Upgraded `docs/MASTER_BLUEPRINT.md`, `docs/CURRENT_STATE.md`, and `docs/NEXT_STEPS.md`.
  5. Created production-grade Supabase SQL schema (`supabase/migrations/001_init_hybrid_radio_kit.sql`) with cached RLS policies and Realtime publications, plus `studio-web/.env.example`.

---

### [2026-12-26] - Audit Hardening, LAN Routing & Mobile Playback Tuning (`v0.8.1-audit-hardening`)
- **Branch**: `main`
- **Author**: Antigravity Assistant & Systems Architect
- **Action Items Completed**:
  1. **Icecast Runtime Secret Injection & Burst Tuning**:
     - Added `gettext` (`envsubst`) to `server/icecast/Dockerfile` with CRLF-safe entrypoint handling.
     - Converted `server/icecast/icecast.xml` to a secret-free template mounted read-only (`/etc/icecast2/icecast.xml.template:ro`) and rendered to ephemeral `/tmp/icecast.xml` (`chmod 600`) in `server/icecast/entrypoint.sh`.
     - Tested `ICECAST_BURST_SIZE=131072` and restored proven `65535` (64KB) after observing Android Chrome Mobile stalls with 128KB initial burst over chunked HTTP/1.1.
     - Disabled public Xiph YP directory pinging on localhost (`<public>0</public>`) to eliminate `Invalid listenurl` log errors.
  2. **Nginx CORS Header Deduplication (`web/nginx.conf`)**:
     - Added `proxy_hide_header` for upstream Icecast CORS headers on `/status-json.xsl` and `/live`, emitting a single clean CORS header set.
  3. **Same-Origin LAN/Tunnel Proxy Routing & RJ Admin Fixes (`web/`, `web/admin/`, `admin/`)**:
     - Updated `detectBaseStreamUrl()` (`web/js/config.js`) and `detectAdminBaseUrl()` (`admin-config.js`) to use `window.location.origin` when served via Nginx (enabling seamless LAN IP `:3000`, Cloudflare Tunnel, and custom domain listening without falling back to `localhost:8000`).
     - Bumped web assets & Service Worker cache (`radiocharu-v2.2.2`) and RJ Admin cache-busting (`?v=2.2.1`).
     - Fixed `DEFAULT_PORT` in `admin-config.js` to always default to `'8000'` (previously echoed `window.location.port` = `3000`).
     - Replaced literal LaTeX `$\rightarrow$` strings in BUTT and Mixxx setup guides with `&rarr;`.
  4. **End-to-End Live Verification**:
     - Verified live Mixxx broadcast (`48000 Hz`, Windows WASAPI) -> Icecast -> Nginx -> Mobile browser over LAN Wi-Fi (`ON AIR`, live listener count `1`, `192 kbps`, instant audio playback).
     - Verified single CORS header set on `http://localhost:3000/status-json.xsl` and `burst-size` = `65535` inside running Icecast container.
- **Architectural Rationale**: Eliminates committed Icecast passwords, prevents strict browser CORS rejections, enables seamless remote LAN/mobile/tunnel playback through Nginx reverse proxy, and reduces mobile audio startup latency.

---

### [2026-10-04] - Phase 8: Unified 3-Service Docker Architecture & Caster.fm Light UI Finalization
- **Branch**: `feature/07-dockerize-web-admin`
- **Author**: Antigravity Assistant & Systems Architect
- **Action Items Completed**:
  1. Verified End-to-End Live Streaming over Mobile Cellular Networks:
     - Verified `/live` audio delivery and `/status-json.xsl` live telemetry via zero-config TLS edge tunnel on mobile 4G/5G connections.
  2. Unified 3-Tier Microservice Compose Stack (`docker-compose.yml` & `server/docker-compose.yml`):
     - `radiocharu_icecast`: Core streaming engine on port `8000`.
     - `radiocharu_web_admin`: Lightweight `nginx:alpine` container serving listener player (`:3000`), RJ control panel (`:3000/admin/`), and reverse-proxying `/status-json.xsl` & `/live`.
     - `radiocharu_tunnel`: Zero-trust egress edge container (`cloudflare/cloudflared:latest`) on custom bridge network `radio_net`.
  3. Resolved Service Worker & CSS Cache Rollback Regressions:
     - Enforced aggressive cache-busting headers (`Cache-Control: no-cache, no-store, must-revalidate`) in Nginx.
     - Added query string versioning (`?v=2.2.0`) to CSS/JS tags and unregistration hooks for admin service worker scopes.
     - Redesigned `/admin/` stylesheet and DOM composition to match Caster.fm-inspired clean white light theme with a dark slate header, parameter table with 1-click clipboard copy, and responsive metrics cards.
  4. Packaging & Quality Assurance:
     - `flutter analyze` 0 issues, `flutter test` 100% passing across mobile, tablet, and desktop viewports.
     - Container restart policies set to `unless-stopped` for 24/7 uninterrupted operation.
- **Architectural Rationale**: Packaging all broadcasting components into a self-contained 3-service Docker ecosystem ensures true 1-click turnkey deployment on any dedicated 24/7 server without host runtime prerequisites.

---

### [2026-10-03] - Phase 7: Cloudflare Zero Trust Tunnel Integration & Edge Network Architecture
- **Branch**: `feature/06-cloudflare-tunnel`
- **Author**: Antigravity Assistant & Cloudflare DevSecOps Lead
- **Action Items Completed**:
  1. Updated Multi-Container Architecture (`server/docker-compose.yml` and root `docker-compose.yml`):
     - Integrated `cloudflared` tunnel container (`cloudflare/cloudflared:latest`) with dynamic environment token injection (`TUNNEL_TOKEN=${CLOUDFLARE_TUNNEL_TOKEN}`).
     - Connected `icecast` and `cloudflared` services on a unified custom bridge network (`radio_net`), allowing the tunnel container to communicate with `http://icecast:8000` internally without host port bindings.
  2. Environment & Central Configurations:
     - `server/.env.example`: Added `CLOUDFLARE_TUNNEL_TOKEN=your_cloudflare_zero_trust_tunnel_token_here` placeholder and public endpoint variables.
     - `web/js/config.js` & `admin/js/admin-config.js`: Added dynamic hostname and origin detection with automatic fallback to `localhost:8000` when running in local development mode.
     - `mobile_app/lib/core/constants/api_endpoints.dart`: Configured `useProductionEdge` toggle for seamless switching between Android emulator dev (`10.0.2.2:8000`) and Cloudflare HTTPS edge (`https://stream.yourdomain.com`).
  3. Ephemeral Quick Tunnel Verification:
     - Created and updated `tunnel/quick-tunnel.bat` and `tunnel/quick-tunnel.sh` (mirrored in `server/tunnel/`) configured with `http://icecast:8000` for testing live audio streams over `trycloudflare.com` without a custom domain.
  4. Quality & Compliance:
     - Verified Flutter app test pass (`3/3 tests passing`) and zero static analysis issues.
- **Architectural Rationale**: Cloudflare Zero Trust Tunnels eliminate public IP exposure, prevent inbound firewall/port-forwarding risks, and provision free global Anycast SSL certificates automatically for stable live audio delivery.

---

### [2026-10-03] - Phase 6: Multi-Platform Adaptive & Responsive Layout Architecture
- **Branch**: `feature/05-flutter-client`
- **Author**: Antigravity Assistant & Flutter Architect
- **Action Items Completed**:
  1. Built Responsive Architecture in `mobile_app/lib/core/utils/responsive_builder.dart`:
     - Breakpoints: Mobile (`<650px`), Tablet (`650-1100px`), Desktop / Web (`>=1100px`).
  2. Implemented Adaptive Layout Variants in `mobile_app/lib/features/radio_player/views/layouts/`:
     - `mobile_layout.dart`: Native vertical card stack with compact layout flexibility.
     - `tablet_layout.dart`: Balanced dual-column layout (`maxWidth: 960px`) optimized for landscape tablets.
     - `desktop_web_layout.dart`: Premium Studio 2-column layout (`maxWidth: 1140px`) with ambient festive backdrop and online studio connectivity info.
  3. Integrated `ResponsiveBuilder` in `radio_home_screen.dart` to automatically adapt across Mobile, Chrome/Web, and Desktop.
  4. Verified layout resilience: `flutter analyze` 0 issues, `flutter test` 100% passing across all 3 viewports.

---

### [2026-10-03] - Phase 6: Decoupled Flutter Mobile Client Scaffolding
- **Branch**: `feature/05-flutter-client`
- **Author**: Antigravity Assistant & Flutter Architect
- **Action Items Completed**:
  1. Built decoupled, feature-first Flutter mobile application in `mobile_app/`:
     - `mobile_app/lib/core/theme/app_theme.dart`: Authentic Bangladeshi Folk Festive design system (festiveGreen `#0E7A3D`, festiveAmber `#FF7A00` / `#F37021`, festiveYellow `#FFC107`, canvasCream `#FFFDEE`, cardBackground `#FFFFFF` with 2px amber borders & 16px radius, crimsonRed `#E53935`, Google Fonts `Hind Siliguri`).
     - `mobile_app/lib/core/constants/api_endpoints.dart`: Configured for localhost, `10.0.2.2` (Android emulator fallback), and public stream fallback.
     - `mobile_app/lib/core/constants/app_strings.dart`: Complete Bengali station strings, metadata labels, and greetings.
     - `mobile_app/lib/core/services/audio_handler.dart`: Dedicated background audio handler wrapping `just_audio` & `audio_session` with cache-busting timestamping and interruption handling.
     - `mobile_app/lib/core/services/telemetry_service.dart`: Resilient parser for Icecast `/status-json.xsl`.
     - `mobile_app/lib/features/radio_player/controllers/player_controller.dart`: Reactive `ChangeNotifier` orchestrating playback and 3s periodic telemetry polling.
     - `mobile_app/lib/features/radio_player/widgets/`:
       * `header_banner.dart`: Station branding, tagline, and animated ON/OFF Air pill.
       * `telemetry_cards.dart`: 3-card grid (Broadcast status, Listeners, Bitrate) in 2px amber bordered cards.
       * `live_player_card.dart`: Energetic spectrum wave animation, track ticker, master play/pause button, stream reload, and volume slider.
       * `social_follow_card.dart`: Facebook (`#0E7A3D`) and YouTube (`#E53935`) action buttons.
       * `shoutbox_card.dart`: Warm yellow festive card with community chat placeholder and live greeting feed.
       * `radio_home_screen.dart`: Main scrollable view with pull-to-refresh.
     - `mobile_app/lib/features/rj_panel/rj_panel_screen.dart`: Placeholder for future mobile RJ quick controls.
  2. Quality Assurance & Testing:
     - `flutter analyze`: 0 issues found across all packages and components.
     - `flutter test`: 100% test pass rate.
- **Architectural Rationale**: Decoupling the mobile client from the server infrastructure allows independent releases, native audio session management (handling interruptions like phone calls or unplugged headphones), and an authentic Bangladeshi Folk Festive UI.

---

### [2026-10-03] - Phase 5: Broadcaster / RJ Admin Control Panel Suite
- **Branch**: `feature/04-rj-admin-panel`
- **Author**: Antigravity Assistant & Full-Stack Architect
- **Action Items Completed**:
  1. Built dedicated Broadcaster Control Dashboard in `admin/` (and mirrored to `web/admin/` for unified static hosting):
     - `admin/index.html`: Executive dashboard with passkey security gate, live status badge, metrics grid (listeners, peaks, bitrate, stream uptime), track title ticker, and server diagnostics.
     - `admin/css/admin.css`: Control room clean Caster.fm layout with responsive tables, emerald status badges, and responsive layouts.
     - `admin/js/admin-config.js`: Centralized broadcast parameters (Host, Port, Mount `/live`, User, Source password) and admin passkey (`charuAdmin2026`).
     - `admin/js/admin.js`: Handles passkey authentication with session persistence, 1-click clipboard copy utility, password reveal/mask, and 3-second telemetry polling.
  2. Implemented Caster.fm parity setup guides:
     - Step-by-step connection instructions for BUTT, Mixxx, OBS, and mobile streaming encoders (Rocket Broadcaster, BroadcastMySelf).
  3. Integrated seamless cross-navigation between public Listener Web App (`/`) and RJ Panel (`/admin/`).
- **Architectural Rationale**: Providing an intuitive, self-hosted RJ control panel replaces commercial dependencies (such as Caster.fm) while keeping broadcast credentials securely guarded behind a passkey gate.

---

### [2026-10-03] - Phase 4: Listener Web App & PWA Implementation
- **Branch**: `feature/03-listener-web-app`
- **Author**: Antigravity Assistant & Frontend Architect
- **Action Items Completed**:
  1. Built modern, zero-dependency, mobile-first Web App in `web/`:
     - `web/index.html`: Semantic layout featuring header, dynamic ON AIR badge, 3-card metrics grid (Status, Listeners, Bitrate), Audio Spectrum Visualizer, player controls, community shoutbox preview, and RJ panel link.
     - `web/css/style.css`: Glassmorphic dark aesthetic with responsive layout.
     - `web/manifest.json` & `web/sw.js`: PWA support enabling offline caching for the application shell and network bypass for live streaming and telemetry.
     - `web/icons/logo.svg`: SVG brand identity badge with radio waves and microphone styling.
  2. Implemented Web Audio & Streaming Logic:
     - `web/js/config.js`: Central runtime endpoints (`/live`, `/status-json.xsl`) with query param override support.
     - `web/js/audio-player.js`: Resilient HTML5 Audio with auto-reconnect.
     - `web/js/telemetry.js`: Periodic Icecast JSON parser mapping real-time listener counts, song titles, bitrates, and live broadcast state.
     - `web/js/app.js`: Master UI coordinator with keyboard shortcuts and PWA install prompt handler.
  3. Scaffolding for Firebase Hosting:
     - Created root `firebase.json` and `.firebaserc.example` with cache-control headers and single-page routing.
  4. Resolved Cross-Origin Telemetry Synchronization:
     - Configured global `<http-headers>` with `Access-Control-Allow-Origin: *` in `server/icecast/icecast.xml` so status endpoints (`/status-json.xsl`) emit CORS headers.
  5. Streamlined Native HTML5 Audio Engine:
     - Direct native `Audio()` instance with timestamp cache-busting (`?t=${Date.now()}`), zero-latency stop/start, volume controls, and compact track info UI.
  6. Adopted Signal-Driven Radio Pipeline Architecture:
     - Eliminated duplicate CORS headers from `server/icecast/icecast.xml` to guarantee pristine single-header responses.
     - Generated standard PWA icons (`icon-192.png`, `icon-512.png`) to eliminate manifest 404s.
- **Architectural Rationale**: Decoupling the stream transport pipeline from stateful UI controls prevents autoplay race conditions and live buffer stalls, delivering rock-solid 24/7 playback stability.

---

### [2026-10-03] - Phase 2: Dockerized Icecast2 Core Server Environment
- **Branch**: `feature/01-docker-icecast`
- **Author**: Antigravity Assistant & Streaming Architect
- **Action Items Completed**:
  1. Created containerized Icecast 2.4 server on Alpine Linux in `server/icecast/`.
  2. Implemented template configuration substitution via `entrypoint.sh` and `server/.env`.
  3. Bound port `8000` with `/live` mountpoint and verified basic web admin functionality.
