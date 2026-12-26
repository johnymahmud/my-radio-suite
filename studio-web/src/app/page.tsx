import { ListenerStudio } from '@/components/ListenerStudio';
import {
  DEFAULT_STATION_SETTINGS,
  DEMO_SHOUTBOX_MESSAGES,
  DEMO_SONG_REQUESTS,
} from '@/lib/defaults';
import { getSupabaseServerClient } from '@/lib/supabase/server';
import type {
  AutoDjSchedule,
  AutoDjTrack,
  ShoutboxMessage,
  SongRequest,
  StationSettings,
} from '@/types/radio';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let settings: StationSettings = DEFAULT_STATION_SETTINGS;
  let tracks: AutoDjTrack[] = [];
  let schedules: AutoDjSchedule[] = [];
  let messages: ShoutboxMessage[] = DEMO_SHOUTBOX_MESSAGES;
  let requests: SongRequest[] = DEMO_SONG_REQUESTS;

  const supabase = await getSupabaseServerClient();

  if (supabase) {
    const [settingsRes, tracksRes, schedRes, msgRes, reqRes] = await Promise.all([
      supabase.from('station_settings').select('*').eq('id', 1).maybeSingle(),
      supabase
        .from('autodj_tracks')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true }),
      supabase.from('autodj_schedules').select('*').eq('is_active', true),
      supabase
        .from('shoutbox_messages')
        .select('*')
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(40),
      supabase
        .from('song_requests')
        .select('*')
        .neq('status', 'rejected')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (settingsRes.data) settings = settingsRes.data as StationSettings;
    if (tracksRes.data) tracks = tracksRes.data as AutoDjTrack[];
    if (schedRes.data) schedules = schedRes.data as AutoDjSchedule[];
    if (msgRes.data) messages = msgRes.data as ShoutboxMessage[];
    if (reqRes.data) requests = reqRes.data as SongRequest[];
  }

  return (
    <ListenerStudio
      initialSettings={settings}
      initialTracks={tracks}
      initialSchedules={schedules}
      initialMessages={messages}
      initialRequests={requests}
    />
  );
}
