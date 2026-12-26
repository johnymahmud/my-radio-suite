# My Radio Suite — Business Plan & White-Label Hybrid Self-Hosted Radio Kit Strategy

- **Last Updated**: 2026-12-26
- **Product / Kit Name**: **My Radio Suite** (100% White-Label)
- **Default Pilot / Demo Station**: **Radio Friday** (`রেডিও ফ্রাইডে`)
- **Strategic Model**: **Hybrid Self-Hosted Radio-in-a-Box (BYO-Server + Zero-Cost Cloud AutoDJ)**
- **Target Evolution**: Launch **Radio Friday** as the flagship live showcase → Package & sell white-label **My Radio Suite** to independent RJs, community stations, campuses, podcasters, news portals, and regional brands (each customer sets their own station name, logo, colors & stream URLs directly from `/admin`).

---

## 1. Executive Decision: Why Hybrid Self-Hosted Kit Beats Complex Multi-Tenant SaaS (Now)

In December 2026, we audited two strategic paths:
1. **Complex Multi-Tenant SaaS (Caster.fm / Radio.co clone):** Requires managing multi-node Liquidsoap workers, high monthly cloud egress/VPS bandwidth costs, dynamic Icecast auth orchestration, multi-tenant port/abuse isolation, and global music copyright liability.
2. **Hybrid Self-Hosted Radio Kit (Selected Model):** Combines a **1-click Docker Live Broadcast Engine** (run by each station owner on their own PC or $6/mo VPS) with a **24/7 Cloud Web/AutoDJ Layer** (Next.js + Supabase Free Tier + Cloudflare R2 10GB Zero-Egress Storage + Vercel Free Hosting).

### Strategic Advantages of the Selected Model
- **$0 Monthly Fixed Operating Cost** for starter stations (and zero ongoing bandwidth risk for us as the vendor).
- **Zero-Downtime 24/7 Broadcast Guarantee:** Even if the RJ's local PC loses electricity, internet disconnects, or Docker stops, the **Cloud Web App stays online 24/7** and seamlessly falls back to **Cloud AutoDJ (Virtual Live Clock)** playing uploaded songs, podcasts, and pre-recorded shows from Cloudflare R2.
- **Zero Multi-Tenant Security / Copyright Liability:** Every buyer owns their own server, own Supabase DB, own Cloudflare R2 bucket, and own music licensing responsibility.
- **Proven 1,000+ Listener Scalability:** The exact same `docker-compose.yml` scales from 10–50 listeners (home PC + Cloudflare Tunnel) to **1,000–5,000+ concurrent listeners** simply by running it on a $6–$12/month Cloud VPS (1 Gbps port, 20–32 TB bandwidth, Let's Encrypt SSL).

---

## 2. Zero-Cost Starter Stack Economics (Per Station)

| Layer | Platform | Free Tier Allowance | Monthly Cost | Role |
| :--- | :--- | :--- | :--- | :--- |
| **Web Frontend & RJ Studio** | **Vercel** (or Cloudflare Pages) | 100 GB bandwidth / Unlimited static | **$0** | Hosts Next.js Listener App + RJ Admin Control Room |
| **Database, Auth & Realtime** | **Supabase Free Tier** | 500 MB Postgres, 50k MAU, Realtime WebSockets | **$0** | RJ login, playlist metadata, schedules, live shoutbox chat, song requests, scrolling ticker |
| **Audio Media Storage (AutoDJ)** | **Cloudflare R2 Free Tier** | **10 GB Storage** (~1,500–2,000 MP3s) + **ZERO Egress Fees** (10M reads/mo) | **$0** | MP3 songs, pre-recorded podcasts, station jingles, show archives |
| **Live Broadcast Engine** | **Docker Icecast2** (Local PC or VPS) | Self-hosted | **$0** (Home PC) / **$6–$12** (1,000+ listener VPS) | Live Mixxx / BUTT / OBS broadcasting over `/live` |

> **Critical Engineering Rule:** NEVER stream MP3 audio directly from Supabase Storage Free Tier (5 GB/mo egress limit exhausts in ~85 listener-hours). Always store and stream MP3/podcast files from **Cloudflare R2** ($0 egress).

---

## 3. Product Packaging & Revenue Model

Once **Radio Friday** (our pilot showcase) passes full production verification, we package the entire repository as a commercial white-label **My Radio Suite** Kit:

### Tier 1: Self-Hosted Radio Starter Kit (One-Time License — e.g. $49–$99 / ৳3,500–৳7,500)
- Complete Docker Icecast2 Live Engine (`docker-compose.yml` + 1-click setup scripts).
- Next.js + Tailwind Branded Listener Web App & PWA (customizable logo, colors, station identity).
- Next.js RJ Admin Dashboard (Mixxx/BUTT guide, R2 MP3/Podcast uploader, AutoDJ playlist & schedule manager, live shoutbox moderation, song request queue, live scrolling announcement ticker).
- Step-by-step Bangla & English setup handbook + Supabase SQL migration script.

### Tier 2: Done-For-You Pro Launch Package (e.g. $149–$299 / ৳15,000–৳30,000)
- Everything in Tier 1 + Complete hands-on deployment onto the client's own Vercel + Supabase + Cloudflare R2 + Cloud VPS (1,000+ listener ready with custom domain & SSL).
- Custom brand theme setup + Mixxx/BUTT remote onboarding call.

### Tier 3: Radio Pro + Native Mobile App Package (e.g. $399+ / ৳40,000+)
- Everything in Tier 2 + White-labeled **Flutter Android/iOS Mobile App** (`mobile_app/`) connected to their Live Stream + Cloud AutoDJ + Realtime Shoutbox, ready for Google Play / App Store submission.

### Future Expansion (Phase 12+ — Optional Managed Hosting Upsell)
- After onboarding 20+ paying Self-Hosted Kit customers and validating market demand, optionally offer a recurring **Managed Cloud VPS Add-On ($15–$25/mo)** for non-technical clients who don't want to touch Docker or VPS servers at all.

---

## 4. Target Customer Segments
1. **Bangladeshi & Global Community Radio Initiatives** (University clubs, cultural organizations, Charukola/art collectives, diaspora communities).
2. **Independent Podcasters & Storytelling Channels** (24/7 loop of recorded episodes + weekly live Q&A via Mixxx).
3. **Online News Portals & Local Digital Media Brands** (Adding a 24/7 audio stream + breaking-news live ticker).
4. **Religious, Educational & Niche Music Stations** (Scheduled recitations/lectures + automated playlists).

---

## 5. Competitive Moat
- **No monthly lock-in** (unlike Caster.fm / Radio.co / Live365 charging $20–$100+/month forever).
- **Electricity/Internet-proof Hybrid Failover** (Unique Virtual Live Clock Cloud AutoDJ built specifically for regions like Bangladesh where home power/ISP outages happen).
- **First-class Bangla + English UI** with built-in interactive listener community (live chat, song requests, scrolling ticker).
