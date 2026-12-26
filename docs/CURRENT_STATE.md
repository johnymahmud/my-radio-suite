# My Radio Suite: Current State & System Health

- **Product / Kit Name**: **My Radio Suite** (100% White-Label)
- **Default Pilot Station**: **Radio Friday** (`রেডিও ফ্রাইডে`)
- **Current Version**: `v0.9.2-nextjs-hybrid-studio`
- **Active Branch**: `feature/08-hybrid-cloud-radio-kit`
- **Current Phase**: **Phase 9B & 9C Complete: Next.js Hybrid Studio App (`studio-web/`) Built & Verified**
- **Next Milestone**: **Phase 9D: Connect Supabase + Cloudflare R2 Keys, Deploy to Vercel & Run Power-Cut Failover E2E Test**
- **Last Updated**: 2026-12-26
- **Overall Health**: 🟢 White-Label 3-Service Docker Stack (`myradiosuite_*`), Next.js 15.5.31 Hybrid Studio (`studio-web/` on `:3001`), and Supabase SQL Migration Ready

---

## Active Status & System Snapshot

| Component | Status | Target Host / Port | Details |
| :--- | :--- | :--- | :--- |
| **Directory Scaffolding** | ✅ Completed | Local workspace | `docs/`, `server/icecast/`, `server/tunnel/`, `web/`, `admin/`, `mobile_app/`, `tunnel/`, `shared/` initialized |
| **AI Memory Kit** | ✅ Completed & Synced | `docs/` | `AGENT_RULES.md`, `MASTER_BLUEPRINT.md`, `CURRENT_STATE.md`, `PROJECT_LOG.md`, `NEXT_STEPS.md`, `BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`, `HYBRID_V2_ACTION_PLAN.md` |
| **V2 Supabase SQL Schema** | ✅ Authored & Ready | `supabase/migrations/` | `001_init_hybrid_radio_kit.sql` (Settings, R2 AutoDJ Tracks, Schedules, Realtime Shoutbox, Song Requests + optimized RLS) |
| **V2 Next.js Studio App** | 🟢 Built & Verified (`0 errors`) | `studio-web/` (`:3001`) | Next.js 15.5.31 + Tailwind v4: White-Label Listener App (`/`), Hybrid Live↔Cloud AutoDJ (Virtual Live Clock), Realtime Shoutbox/Requests/Ticker, Secure RJ Admin (`/admin`), Cloudflare R2 Uploader |
| **Root Git Configuration** | ✅ Completed | `.gitignore` | Configured for Node, Docker logs, OS metadata, Flutter/Dart, and environment secrets |
| **Icecast Engine Docker** | 🟢 Running & Healthy | `localhost:8000` (`icecast:8000`) | Verified Alpine Icecast 2.4 container, `.env` runtime template rendering (`envsubst`), proven 64KB burst (`65535`), `/live` & `/status-json.xsl` live |
| **Web & RJ Admin Docker** | 🟢 Running & Healthy | `localhost:3000` (`web_admin:80`) | Nginx Alpine container serving Listener Web Player (`/`), RJ Admin (`/admin/`), same-origin LAN/domain proxy routing, single clean CORS header |
| **Cloudflare Tunnel Gateway** | 🟢 COMPLETED & Production Ready | `stream.yourdomain.com` / `radio_net` | `radiocharu_tunnel` container configured on `radio_net` bridge with dynamic token injection; mobile cellular E2E streaming verified |
| **Quick Ephemeral Tunnel** | 🟢 Test Scripts Ready | `*.trycloudflare.com` / `*.lhr.life` | Verified `tunnel/quick-tunnel.bat` & `tunnel/public-tunnel.bat` routing directly to `icecast:8000` |
| **Signal-Driven Web App & PWA** | 🟢 Verified & Stable | `web/` & Port 3000 | Direct HTML5 audio streaming, reverse proxy to Icecast, real-time ON AIR telemetry |
| **RJ Admin Control Panel** | 🟢 Caster.fm Parity & Light Theme | `admin/` & Port 3000/admin/ | Caster.fm clean white light theme permanently integrated, 1-click clipboard copy, PWA & Nginx cache-busting |
| **Multi-Platform Adaptive Flutter App** | 🟢 Adaptive & Tested | `mobile_app/` (Android/iOS/Web/Desktop) | Breakpoint-driven (`<650px`, `650-1100px`, `>1100px`) layouts, 0 lint errors, 100% test pass |

---

## Phase 8 Architecture (Unified White-Label 3-Service Docker Ecosystem)

* **Multi-Container Compose Stack (`docker-compose.yml` & `server/docker-compose.yml` — project: `my-radio-suite`)**:
  - `icecast`: Container `myradiosuite_icecast` (Port 8000), internal hostname `icecast` on `myradiosuite_network`. Dynamically injects `STATION_NAME`, `STATION_DESCRIPTION`, `STATION_LOCATION`, and credentials from `.env` via `envsubst`.
  - `web_admin`: Container `myradiosuite_web_admin` (Port 3000 -> 80), `web/Dockerfile` with `nginx:alpine` base. Serves Listener Web App at `/`, RJ Dashboard at `/admin/`, and reverse proxies `/status-json.xsl` & `/live` directly to `http://icecast:8000`.
  - `cloudflared`: Container `myradiosuite_tunnel` (`cloudflare/cloudflared:latest`), depends on `icecast` and `web_admin`, runs `tunnel --no-autoupdate run` with environment variable `TUNNEL_TOKEN=${CLOUDFLARE_TUNNEL_TOKEN}`.
  - Portable bridge network `radio_net` (`myradiosuite_network`, `driver: bridge`) auto-created by Docker Compose on any fresh host.
* **Nginx Configuration & Cache-Busting (`web/nginx.conf`)**:
  - Reverse proxies `/status-json.xsl` with CORS headers (`Access-Control-Allow-Origin: *`).
  - Reverse proxies `/live` with `proxy_buffering off;` and `proxy_read_timeout 86400s;` for live continuous audio streaming.
  - Aggressive cache-busting headers (`Cache-Control: no-cache, no-store, must-revalidate`) preventing stale UI or CSS rollback.
* **RJ Broadcaster Control Panel (`/admin/`)**:
  - Full Caster.fm aesthetic with clean white cards, dark slate header (`#0d1527`), live connection credentials table, and responsive 2-column grid.
  - Live ground-truth telemetry displaying ON/OFF AIR states, track titles, listener metrics, and bitrate in real-time.
* **Quality Assurance**:
  - `curl http://localhost:3000/` -> HTTP 200 OK.
  - `curl http://localhost:3000/admin/` -> HTTP 200 OK.
  - `curl http://localhost:3000/status-json.xsl` -> HTTP 200 OK with live track metadata.
  - `curl http://localhost:8000/status-json.xsl` -> HTTP 200 OK.
  - `flutter test` & `flutter analyze`: 3/3 tests passed, 0 lint issues.

---

## Completed Milestones
- [x] Repository created and cloned locally.
- [x] Antigravity IDE workspace initialized with AI Memory Kit.
- [x] `server/.env.example` & `server/.env` configured with broadcast credentials and limits.
- [x] `server/icecast/icecast.xml` created with Dhaka location, clean global CORS headers, and `/live` mountpoint.
- [x] `server/icecast/Dockerfile` & `server/icecast/entrypoint.sh` created with lightweight Alpine base.
- [x] `web/Dockerfile` & `web/nginx.conf` created for Dockerized Web App, RJ Panel, and reverse proxy.
- [x] Root `docker-compose.yml` configured for 3-service unified stack (`icecast`, `web_admin`, `cloudflared`).
- [x] Phase 4 Signal-Driven Listener Web App, PWA shell, PWA PNG icons, and Firebase hosting configuration verified and stable.
- [x] Phase 5 Broadcaster Admin Control Panel (Caster.fm parity suite) implemented and accessible.
- [x] Phase 6 Multi-Platform Adaptive Flutter Client implemented and verified on Mobile, Tablet, and Desktop.
- [x] Phase 7 Cloudflare & Public Streaming Pipeline COMPLETED: Zero Trust tunnel container, dynamic token injection, and mobile cellular E2E streaming verified.
- [x] Phase 8 Unified 3-Service Docker Ecosystem COMPLETED: Ready for 1-click 24/7 dedicated broadcast machine deployment.
- [x] Audit Hardening (`v0.8.1`): Removed hardcoded secrets from `icecast.xml` via `envsubst` template rendering (`entrypoint.sh`), kept proven `ICECAST_BURST_SIZE=65535` (64KB) for reliable Android Chrome playback, updated `config.js` & `admin-config.js` for same-origin LAN/domain Nginx proxy routing, fixed RJ Admin Port (`8000`) & arrow rendering (`&rarr;`), deduplicated Nginx CORS headers (`proxy_hide_header`), and disabled localhost YP directory spam.
- [x] Phase 9A Hybrid Self-Hosted Radio Kit Foundation (`v0.9.1`): Master white-label refactoring to **My Radio Suite** (default pilot station: **Radio Friday**), dynamic `.env` station identity injection in Icecast, portable `myradiosuite_network` bridge (`myradiosuite_*` containers), white-label Supabase SQL schema (`logo_url`, `primary_color`, `accent_color`), and full Memory Kit & Business Plan sync.
- [x] Phase 9B & 9C Next.js Hybrid Studio (`v0.9.2`): Built `studio-web/` (Next.js 15.5.31 + TypeScript + Tailwind v4 + Supabase SSR + Cloudflare R2 SDK) with Hybrid `LIVE_ON_AIR` ↔ `CLOUD_AUTODJ` Virtual Live Clock engine, Live Scrolling Ticker, Realtime Shoutbox & Song Requests, Secure Supabase-Auth RJ Admin Studio (`/admin`), R2 Presigned Uploader & Show Scheduler, and verified 0-error `tsc` & `next build`.

---

## Active Blockers & Known Issues
- None. Ready for 1-click clone and deployment on dedicated 24/7 broadcast server.
