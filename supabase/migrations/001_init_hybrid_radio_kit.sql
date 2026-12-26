-- ==============================================================================
-- My Radio Suite (V2) - Hybrid Self-Hosted Radio Kit
-- Default Pilot Station: Radio Friday (রেডিও ফ্রাইডে)
-- 100% White-Label: Station owners customize name, tagline, logo, colors & URLs
-- directly from the RJ Admin Dashboard (/admin) without editing code.
-- Supabase PostgreSQL Initial Migration (001_init_hybrid_radio_kit.sql)
-- Follows Supabase Postgres Best Practices:
--   * Explicit timestamptz / text / integer / bigint / uuid types
--   * Indexed query & filter columns
--   * Row-Level Security (RLS) enabled on every table with cached (select auth.uid())
--   * Input length constraints for public shoutbox & song request spam protection
--   * Realtime publication enabled for live audience & RJ synchronization
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. Utility Trigger Function for updated_at
-- ------------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ------------------------------------------------------------------------------
-- 1. station_settings (Single-row white-label station identity, theme & ticker)
-- ------------------------------------------------------------------------------
create table if not exists public.station_settings (
  id integer primary key default 1 check (id = 1),
  station_name text not null default 'রেডিও ফ্রাইডে',
  station_name_en text not null default 'Radio Friday',
  tagline text not null default 'কথা, গান ও মানুষের সংযোগ • Powered by My Radio Suite',
  location text not null default 'Dhaka, Bangladesh',
  logo_url text not null default '',
  primary_color text not null default '#0E7A3D',
  accent_color text not null default '#F37021',
  timezone text not null default 'Asia/Dhaka',
  live_stream_url text not null default 'http://localhost:8000/live',
  live_status_url text not null default 'http://localhost:8000/status-json.xsl',
  broadcast_host_hint text not null default 'localhost',
  broadcast_port_hint integer not null default 8000 check (broadcast_port_hint between 1 and 65535),
  broadcast_mount text not null default '/live',
  autodj_enabled boolean not null default true,
  ticker_enabled boolean not null default false,
  ticker_text text not null default 'রেডিও ফ্রাইডে-তে স্বাগতম! আপনার পছন্দের গানের অনুরোধ পাঠান শাউটবক্সে।',
  facebook_url text not null default '',
  youtube_url text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_station_settings_updated_at on public.station_settings;
create trigger trg_station_settings_updated_at
  before update on public.station_settings
  for each row execute function public.set_updated_at();

-- Seed default single-row station configuration
insert into public.station_settings (id)
values (1)
on conflict (id) do nothing;

-- ------------------------------------------------------------------------------
-- 2. autodj_tracks (Cloudflare R2 MP3/Podcast library for 24/7 Cloud AutoDJ)
-- ------------------------------------------------------------------------------
create table if not exists public.autodj_tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  artist text not null default 'Station Archive' check (char_length(artist) <= 150),
  category text not null default 'music' check (category in ('music', 'podcast', 'jingle', 'show')),
  r2_key text not null unique,
  public_url text not null,
  duration_seconds integer not null check (duration_seconds > 0 and duration_seconds <= 43200),
  file_size_bytes bigint not null default 0 check (file_size_bytes >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_autodj_tracks_active_order
  on public.autodj_tracks (is_active, sort_order, created_at);

drop trigger if exists trg_autodj_tracks_updated_at on public.autodj_tracks;
create trigger trg_autodj_tracks_updated_at
  before update on public.autodj_tracks
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. autodj_schedules (Time-based pre-recorded show & podcast scheduler)
-- ------------------------------------------------------------------------------
create table if not exists public.autodj_schedules (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 200),
  track_id uuid not null references public.autodj_tracks(id) on delete cascade,
  -- 0 = Sunday .. 6 = Saturday; null means one-off date schedule using scheduled_date
  day_of_week smallint check (day_of_week is null or (day_of_week >= 0 and day_of_week <= 6)),
  scheduled_date date,
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time),
  check (day_of_week is not null or scheduled_date is not null)
);

create index if not exists idx_autodj_schedules_active_time
  on public.autodj_schedules (is_active, day_of_week, scheduled_date, start_time);

create index if not exists idx_autodj_schedules_track_id
  on public.autodj_schedules (track_id);

drop trigger if exists trg_autodj_schedules_updated_at on public.autodj_schedules;
create trigger trg_autodj_schedules_updated_at
  before update on public.autodj_schedules
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 4. shoutbox_messages (Realtime Listener & RJ Live Chat)
-- ------------------------------------------------------------------------------
create table if not exists public.shoutbox_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 60),
  message text not null check (char_length(trim(message)) between 1 and 500),
  is_rj boolean not null default false,
  is_pinned boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_shoutbox_visible_recent
  on public.shoutbox_messages (created_at desc)
  where is_deleted = false;

-- ------------------------------------------------------------------------------
-- 5. song_requests (Listener Song Request Queue & RJ Moderation)
-- ------------------------------------------------------------------------------
create table if not exists public.song_requests (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null check (char_length(trim(requester_name)) between 1 and 60),
  song_title text not null check (char_length(trim(song_title)) between 1 and 150),
  artist_name text not null default '' check (char_length(artist_name) <= 120),
  dedication_note text not null default '' check (char_length(dedication_note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'playing', 'played', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_song_requests_status_created
  on public.song_requests (status, created_at desc);

drop trigger if exists trg_song_requests_updated_at on public.song_requests;
create trigger trg_song_requests_updated_at
  before update on public.song_requests
  for each row execute function public.set_updated_at();

-- ==============================================================================
-- 6. Row-Level Security (RLS) Policies
--    * Public (anon) can read public station state, active AutoDJ library, visible chat & requests.
--    * Public (anon) can submit non-RJ shoutbox messages and pending song requests.
--    * Authenticated RJ Admin users ((select auth.uid()) is not null) have full studio control.
-- ==============================================================================

alter table public.station_settings enable row level security;
alter table public.autodj_tracks enable row level security;
alter table public.autodj_schedules enable row level security;
alter table public.shoutbox_messages enable row level security;
alter table public.song_requests enable row level security;

-- station_settings
drop policy if exists "station_settings_public_read" on public.station_settings;
create policy "station_settings_public_read"
  on public.station_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "station_settings_rj_update" on public.station_settings;
create policy "station_settings_rj_update"
  on public.station_settings for update
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

-- autodj_tracks
drop policy if exists "autodj_tracks_public_read" on public.autodj_tracks;
create policy "autodj_tracks_public_read"
  on public.autodj_tracks for select
  to anon
  using (is_active = true);

drop policy if exists "autodj_tracks_rj_all" on public.autodj_tracks;
create policy "autodj_tracks_rj_all"
  on public.autodj_tracks for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

-- autodj_schedules
drop policy if exists "autodj_schedules_public_read" on public.autodj_schedules;
create policy "autodj_schedules_public_read"
  on public.autodj_schedules for select
  to anon
  using (is_active = true);

drop policy if exists "autodj_schedules_rj_all" on public.autodj_schedules;
create policy "autodj_schedules_rj_all"
  on public.autodj_schedules for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

-- shoutbox_messages
drop policy if exists "shoutbox_public_read" on public.shoutbox_messages;
create policy "shoutbox_public_read"
  on public.shoutbox_messages for select
  to anon
  using (is_deleted = false);

drop policy if exists "shoutbox_public_insert" on public.shoutbox_messages;
create policy "shoutbox_public_insert"
  on public.shoutbox_messages for insert
  to anon
  with check (is_rj = false and is_pinned = false and is_deleted = false);

drop policy if exists "shoutbox_rj_all" on public.shoutbox_messages;
create policy "shoutbox_rj_all"
  on public.shoutbox_messages for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

-- song_requests
drop policy if exists "song_requests_public_read" on public.song_requests;
create policy "song_requests_public_read"
  on public.song_requests for select
  to anon
  using (status <> 'rejected');

drop policy if exists "song_requests_public_insert" on public.song_requests;
create policy "song_requests_public_insert"
  on public.song_requests for insert
  to anon
  with check (status = 'pending');

drop policy if exists "song_requests_rj_all" on public.song_requests;
create policy "song_requests_rj_all"
  on public.song_requests for all
  to authenticated
  using ((select auth.uid()) is not null)
  with check ((select auth.uid()) is not null);

-- ==============================================================================
-- 7. Enable Supabase Realtime Publications
-- ==============================================================================
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'station_settings'
  ) then
    alter publication supabase_realtime add table public.station_settings;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'shoutbox_messages'
  ) then
    alter publication supabase_realtime add table public.shoutbox_messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'song_requests'
  ) then
    alter publication supabase_realtime add table public.song_requests;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'autodj_tracks'
  ) then
    alter publication supabase_realtime add table public.autodj_tracks;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'autodj_schedules'
  ) then
    alter publication supabase_realtime add table public.autodj_schedules;
  end if;
end $$;
