export interface StationSettings {
  id: number;
  station_name: string;
  station_name_en: string;
  tagline: string;
  location: string;
  logo_url: string;
  primary_color: string;
  accent_color: string;
  timezone: string;
  live_stream_url: string;
  live_status_url: string;
  broadcast_host_hint: string;
  broadcast_port_hint: number;
  broadcast_mount: string;
  autodj_enabled: boolean;
  ticker_enabled: boolean;
  ticker_text: string;
  facebook_url: string;
  youtube_url: string;
  manual_track_id?: string | null;
  manual_started_at?: string | null;
  next_track_id?: string | null;
  updated_at?: string;
}

export type TrackCategory = 'music' | 'podcast' | 'jingle' | 'show';

export interface AutoDjTrack {
  id: string;
  title: string;
  artist: string;
  category: TrackCategory;
  r2_key: string;
  public_url: string;
  duration_seconds: number;
  file_size_bytes: number;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
}

export interface AutoDjSchedule {
  id: string;
  title: string;
  track_id: string;
  day_of_week: number | null; // 0 (Sun) - 6 (Sat), null for one-off date
  scheduled_date: string | null; // YYYY-MM-DD
  start_time: string; // HH:MM:SS or HH:MM
  end_time: string; // HH:MM:SS or HH:MM
  is_active: boolean;
  created_at?: string;
}

export interface ShoutboxMessage {
  id: string;
  sender_name: string;
  message: string;
  is_rj: boolean;
  is_pinned: boolean;
  is_deleted: boolean;
  created_at: string;
}

export type SongRequestStatus = 'pending' | 'playing' | 'played' | 'rejected';

export interface SongRequest {
  id: string;
  requester_name: string;
  song_title: string;
  artist_name: string;
  dedication_note: string;
  status: SongRequestStatus;
  created_at: string;
}

export interface IcecastTelemetry {
  serverOnline: boolean;
  isLiveOnAir: boolean;
  title: string;
  listeners: number;
  peakListeners: number;
  bitrate: string;
  audioInfo: string;
  serverId: string;
  location: string;
  streamStartIso: string | null;
}

export type BroadcastMode = 'LIVE_ON_AIR' | 'CLOUD_AUTODJ' | 'OFFLINE';

export interface ActiveAutoDjSelection {
  track: AutoDjTrack;
  offsetSeconds: number;
  remainingSeconds: number;
  progressPercent: number;
  source: 'manual_override' | 'scheduled_show' | 'playlist_loop';
  scheduleTitle?: string;
  playSessionKey: string;
}

export interface UpNextSelection {
  track: AutoDjTrack;
  source: 'manual_queue' | 'playlist_loop';
}

export interface ResolvedAutoDjState {
  current: ActiveAutoDjSelection | null;
  upNext: UpNextSelection | null;
}
