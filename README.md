# My Radio Suite — Hybrid Self-Hosted Online Radio Kit

- **Repository:** `https://github.com/johnymahmud/my-radio-suite`
- **Default Pilot Station:** `Radio Friday` (`রেডিও ফ্রাইডে`)
- **Architecture:** White-Label Self-Hosted Docker Live Engine (`Icecast2` + `Mixxx`/`BUTT`) + Always-Online 24/7 Cloud Studio & AutoDJ (`Next.js 15` + `Tailwind v4` + `Supabase` + `Cloudflare R2` dual storage) + `Flutter` Multi-Platform App.

## Key Capabilities
- **100% White-Label Station Branding:** Customize station name (Bangla & English), tagline, logo, theme colors, location, and stream endpoints directly from `/admin` and `.env` — zero code edits required.
- **Live Broadcast Engine (1,000+ Listener Ready on VPS):** Dockerized `Icecast2` + `Nginx` reverse proxy + `Cloudflare Zero Trust Tunnel` (`myradiosuite_*` containers on portable `myradiosuite_network`).
- **Zero-Downtime 24/7 Cloud AutoDJ Failover (`studio-web/`):** Even when local electricity, internet, or Docker goes offline, the cloud web app automatically switches to **24/7 Cloud AutoDJ** (Virtual Live Clock + Priority Show Scheduler).
- **Live RJ Broadcast Console Deck:** Real-time Now Playing + 1-second progress bar, `Up Next` queue, `🎧 Studio Monitor`, `▶ Play Now`, `+ Next`, `⏭ Skip`, playlist reorder, and **Browser Mic / Audio Card Studio** for instant RJ talk breaks & solo podcasts.
- **Dual Zero-Cost Cloud Storage:** Works 100% card-free on **Supabase Storage** (`1 GB free`) out of the box, and auto-upgrades to **Cloudflare R2** (`10 GB free, $0 egress`) the moment `R2_*` keys are added.
- **Realtime Community Suite:** Live Shoutbox Chat (with official `RJ` replies & moderation), Song Request Queue, and Live Scrolling Announcement Ticker via Supabase Realtime.

## Quick Start

### 1. Live Broadcast Engine (Docker — Port `8000` & `3000`)
```powershell
cp server/.env.example .env
docker compose up -d --build
```

### 2. V2 Hybrid Cloud Studio (Next.js — Port `3001`)
1. Run the 3 SQL migrations in Supabase SQL Editor in order:
   - [`supabase/migrations/001_init_hybrid_radio_kit.sql`](./supabase/migrations/001_init_hybrid_radio_kit.sql)
   - [`supabase/migrations/002_supabase_storage_autodj_bucket.sql`](./supabase/migrations/002_supabase_storage_autodj_bucket.sql)
   - [`supabase/migrations/003_autodj_console_controls.sql`](./supabase/migrations/003_autodj_console_controls.sql)
2. Copy [`studio-web/.env.example`](./studio-web/.env.example) to `studio-web/.env.local` and fill in your Supabase (and optional Cloudflare R2) keys.
3. Launch the studio:
   ```powershell
   npm install --prefix studio-web
   npm run dev --prefix studio-web
   ```
   - **V2 Listener Web App:** `http://localhost:3001/`
   - **V2 RJ Admin Control Room:** `http://localhost:3001/admin`

## Documentation & AI Memory Kit
- [`docs/AGENT_RULES.md`](./docs/AGENT_RULES.md) — Workflow Rules & Mandatory Human Verification Gate (Rule 4)
- [`docs/CURRENT_STATE.md`](./docs/CURRENT_STATE.md) — Cold-Start Ground-Truth System Health & Status
- [`docs/NEXT_STEPS.md`](./docs/NEXT_STEPS.md) — Cold-Start Commands & Next Session Roadmap
- [`docs/MASTER_BLUEPRINT.md`](./docs/MASTER_BLUEPRINT.md) — Complete V1 + V2 Hybrid System Architecture
- [`docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`](./docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md) — Commercial Product & Packaging Strategy
- [`docs/HYBRID_V2_ACTION_PLAN.md`](./docs/HYBRID_V2_ACTION_PLAN.md) — Technical Action Plan (Phase 9A–9E)
- [`docs/PROJECT_LOG.md`](./docs/PROJECT_LOG.md) — Reverse-Chronological Engineering & Decision Ledger
