-- ==============================================================================
-- My Radio Suite (V2) - Live AutoDJ Broadcast Console & Manual Queue Controls
-- Migration: 003_autodj_console_controls.sql
-- Purpose:
--   1. Adds manual_track_id, manual_started_at, and next_track_id to station_settings
--      so RJs can trigger Play Now, Skip Next, and Queue Up Next in real time
--      across all connected listeners via Supabase Realtime.
--   2. Allows browser MediaRecorder audio formats (audio/webm, audio/ogg) in the
--      'autodj-media' Supabase Storage bucket for Browser Mic Talk/Podcast recording.
-- ==============================================================================

alter table public.station_settings
  add column if not exists manual_track_id uuid references public.autodj_tracks(id) on delete set null,
  add column if not exists manual_started_at timestamptz,
  add column if not exists next_track_id uuid references public.autodj_tracks(id) on delete set null;

-- Allow browser MediaRecorder formats (WebM/Opus, Ogg, MP4/M4A) in autodj-media bucket
update storage.buckets
set allowed_mime_types = array[
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/wav',
  'audio/x-m4a',
  'audio/webm',
  'video/webm'
]
where id = 'autodj-media';
