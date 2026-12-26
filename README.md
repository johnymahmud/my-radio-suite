# My Radio Suite — Hybrid Self-Hosted Online Radio Kit

**Default Pilot Station:** `Radio Friday` (রেডিও ফ্রাইডে)  
**Architecture:** White-Label Self-Hosted Docker Live Engine (Icecast2 + Mixxx/BUTT) + 24/7 Zero-Downtime Cloud AutoDJ (Next.js + Supabase + Cloudflare R2) + Flutter Multi-Platform App.

## Key Capabilities
- **100% White-Label Station Branding:** Set your own station name (Bangla & English), tagline, logo, theme colors, and social links via `.env` and the RJ Admin Dashboard — zero code edits required.
- **Live Broadcasting (1,000+ Listener Ready on VPS):** Dockerized Icecast2 + Nginx reverse proxy + Cloudflare Zero Trust Tunnel. Broadcast from Mixxx, BUTT, OBS, or mobile encoders.
- **24/7 Cloud AutoDJ Failover (V2 — `feature/08-hybrid-cloud-radio-kit`):** Even when local electricity or Docker goes offline, the cloud web player automatically streams your uploaded MP3 songs, podcasts, and scheduled shows from Cloudflare R2 ($0 egress) synced via a Virtual Live Clock.
- **Interactive Listener Community:** Realtime Shoutbox Chat, Song Request Queue, and Live Scrolling Announcement Ticker powered by Supabase Realtime.

## Quick Start (V1 Local Live Stack)
```powershell
cp server/.env.example .env
docker compose up -d --build
```
- **Listener Web App:** `http://localhost:3000`
- **RJ Broadcaster Panel:** `http://localhost:3000/admin/`
- **Icecast Telemetry JSON:** `http://localhost:3000/status-json.xsl`

## Documentation & Memory Kit
- [`docs/MASTER_BLUEPRINT.md`](./docs/MASTER_BLUEPRINT.md) — Complete System Architecture (V1 + V2 Hybrid)
- [`docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`](./docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md) — Commercial Product & Packaging Strategy
- [`docs/HYBRID_V2_ACTION_PLAN.md`](./docs/HYBRID_V2_ACTION_PLAN.md) — Phase-by-Phase V2 Implementation Plan & Setup Checklist
- [`docs/CURRENT_STATE.md`](./docs/CURRENT_STATE.md) — Live System Health & Status
