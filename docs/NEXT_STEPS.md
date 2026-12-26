# My Radio Suite: Next Actionable Steps & Hybrid V2 Roadmap

## Current Milestone: Phase 9A Complete & White-Label Refactored ✅ (`feature/08-hybrid-cloud-radio-kit`)
- **Product / Kit**: **My Radio Suite** | **Default Pilot Station**: **Radio Friday** (`রেডিও ফ্রাইডে`)
- **V1 Live Engine**: White-label 3-service Docker ecosystem (`myradiosuite_icecast`, `myradiosuite_web_admin`, `myradiosuite_tunnel` on portable `myradiosuite_network`).
- **V2 Hybrid Strategy & Schema**:
  - Business Plan: [`docs/BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md`](./BUSINESS_PLAN_AND_PRODUCT_STRATEGY.md)
  - Technical Action Plan: [`docs/HYBRID_V2_ACTION_PLAN.md`](./HYBRID_V2_ACTION_PLAN.md)
  - Database Migration: [`supabase/migrations/001_init_hybrid_radio_kit.sql`](../supabase/migrations/001_init_hybrid_radio_kit.sql)
  - Cloud Env Template: [`studio-web/.env.example`](../studio-web/.env.example)

---

## Step-by-Step Action Plan (Immediate Next Steps)

### Step 1: User Cloud Account Preparation (~10 minutes — Free Tier $0)
1. **Supabase** ([supabase.com](https://supabase.com)):
   - Create project `my-radio-suite` (Region: `ap-southeast-1` Singapore).
   - Paste & run [`supabase/migrations/001_init_hybrid_radio_kit.sql`](../supabase/migrations/001_init_hybrid_radio_kit.sql) in **SQL Editor**.
   - Create 1 RJ Admin account in **Authentication → Users**.
   - Collect `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
2. **Cloudflare R2** ([dash.cloudflare.com](https://dash.cloudflare.com)):
   - Create bucket `my-radio-suite-media`, enable Public URL + CORS (`GET, PUT, HEAD`).
   - Create API Token (Object Read & Write for `my-radio-suite-media`).
   - Collect `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_BASE_URL`.
3. **Vercel** ([vercel.com](https://vercel.com)):
   - Sign in with GitHub (`johnymahmud`) for 1-click deployment of `studio-web/`.

### Step 2: Phase 9B — Build Next.js + Tailwind Studio App (`studio-web/`)
- Scaffold Next.js App Router (TypeScript + Tailwind CSS) in `studio-web/`.
- Implement **Smart Hybrid Player** (`LIVE_ON_AIR` Icecast ↔ `CLOUD_AUTODJ` R2 Virtual Live Clock failover).
- Build **Listener Page (`/`)**: Live/AutoDJ player, Live Scrolling Announcement Ticker, Realtime Shoutbox Chat, and Song Request Form.

### Step 3: Phase 9C — Build Secure RJ Admin Control Room (`/admin`)
- Supabase Auth protected login (no hardcoded JS passkeys).
- Mixxx/BUTT Live Console + Dual Telemetry.
- Cloudflare R2 MP3/Podcast Uploader + AutoDJ Playlist & Show Scheduler.
- Live Shoutbox Moderation (`RJ` replies, pin/delete), Song Request Queue, and Instant Live Scrolling Ticker Broadcast.

### Step 4: Phase 9D — Deploy to Vercel & Run Power-Cut Failover E2E Test
- Deploy `studio-web/` to Vercel with env variables.
- Test live Mixxx → Stop Docker → Automatic 24/7 Cloud AutoDJ takeover → Restart Mixxx → Automatic return to Live!

### Step 5: Phase 9E — Flutter Sync & Commercial Radio Kit Packaging
- Sync `mobile_app/` Flutter app with Supabase Realtime & R2 Cloud AutoDJ + Android background playback (`audio_service`).
- Package 1-click buyer onboarding & VPS 1,000-listener scaling handbook.

---

## Quick Reference: Current V1 Local Verification Endpoints
- **Listener Web Player (V1)**: `http://localhost:3000` (LAN: `http://192.168.0.100:3000`)
- **RJ Broadcaster Control Room (V1)**: `http://localhost:3000/admin/`
- **Icecast Direct Stream**: `http://localhost:8000/live`
- **Icecast JSON Telemetry**: `http://localhost:3000/status-json.xsl`
