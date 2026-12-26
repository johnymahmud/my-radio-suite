-- ==============================================================================
-- My Radio Suite (V2) - Card-Free Supabase Storage Bucket for 24/7 Cloud AutoDJ
-- Migration: 002_supabase_storage_autodj_bucket.sql
-- Purpose:
--   Enables 100% card-free MP3/Podcast uploads in Supabase Free Tier (1 GB)
--   while keeping Cloudflare R2 (10 GB, $0 egress) ready as an automatic upgrade
--   whenever R2_* credentials are added to studio-web/.env.local.
-- ==============================================================================

-- 1. Create public audio bucket 'autodj-media' (50 MB per file limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'autodj-media',
  'autodj-media',
  true,
  52428800,
  array[
    'audio/mpeg',
    'audio/mp3',
    'audio/mp4',
    'audio/aac',
    'audio/ogg',
    'audio/wav',
    'audio/x-m4a'
  ]
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. RLS Policies on storage.objects for 'autodj-media'
--    Public listeners can stream (SELECT); authenticated RJ Admins can INSERT/UPDATE/DELETE.
drop policy if exists "autodj_media_public_read" on storage.objects;
create policy "autodj_media_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'autodj-media');

drop policy if exists "autodj_media_rj_insert" on storage.objects;
create policy "autodj_media_rj_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'autodj-media'
    and (select auth.uid()) is not null
  );

drop policy if exists "autodj_media_rj_update" on storage.objects;
create policy "autodj_media_rj_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'autodj-media'
    and (select auth.uid()) is not null
  )
  with check (
    bucket_id = 'autodj-media'
    and (select auth.uid()) is not null
  );

drop policy if exists "autodj_media_rj_delete" on storage.objects;
create policy "autodj_media_rj_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'autodj-media'
    and (select auth.uid()) is not null
  );
