import { redirect } from 'next/navigation';
import { AdminStudio } from '@/components/AdminStudio';
import {
  DEFAULT_STATION_SETTINGS,
  DEMO_SHOUTBOX_MESSAGES,
  DEMO_SONG_REQUESTS,
} from '@/lib/defaults';
import { isR2Configured } from '@/lib/r2';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '@/lib/supabase/server';
import type {
  AutoDjSchedule,
  AutoDjTrack,
  ShoutboxMessage,
  SongRequest,
  StationSettings,
} from '@/types/radio';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  let settings: StationSettings = DEFAULT_STATION_SETTINGS;
  let tracks: AutoDjTrack[] = [];
  let schedules: AutoDjSchedule[] = [];
  let messages: ShoutboxMessage[] = DEMO_SHOUTBOX_MESSAGES;
  let requests: SongRequest[] = DEMO_SONG_REQUESTS;
  let userEmail: string | null = null;

  if (isSupabaseServerConfigured()) {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

    if (!user) {
      redirect('/admin/login');
    }
    userEmail = user.email ?? 'RJ Admin';

    if (supabase) {
      const [settingsRes, tracksRes, schedRes, msgRes, reqRes] = await Promise.all([
        supabase.from('station_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('autodj_tracks').select('*').order('sort_order', { ascending: true }),
        supabase.from('autodj_schedules').select('*').order('start_time', { ascending: true }),
        supabase
          .from('shoutbox_messages')
          .select('*')
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(50),
        supabase.from('song_requests').select('*').order('created_at', { ascending: false }).limit(40),
      ]);

      if (settingsRes.data) settings = settingsRes.data as StationSettings;
      if (tracksRes.data) tracks = tracksRes.data as AutoDjTrack[];
      if (schedRes.data) schedules = schedRes.data as AutoDjSchedule[];
      if (msgRes.data) messages = msgRes.data as ShoutboxMessage[];
      if (reqRes.data) requests = reqRes.data as SongRequest[];
    }
  }

  return (
    <AdminStudio
      initialSettings={settings}
      initialTracks={tracks}
      initialSchedules={schedules}
      initialMessages={messages}
      initialRequests={requests}
      r2Configured={isR2Configured()}
      userEmail={userEmail}
    />
  );
}
