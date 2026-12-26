import type { ShoutboxMessage, SongRequest, StationSettings } from '@/types/radio';

export const SUITE_NAME = process.env.NEXT_PUBLIC_SUITE_NAME || 'My Radio Suite';

export const DEFAULT_STATION_SETTINGS: StationSettings = {
  id: 1,
  station_name: process.env.NEXT_PUBLIC_STATION_NAME || 'রেডিও ফ্রাইডে',
  station_name_en: process.env.NEXT_PUBLIC_STATION_NAME_EN || 'Radio Friday',
  tagline: process.env.NEXT_PUBLIC_STATION_TAGLINE || 'কথা, গান ও মানুষের সংযোগ • Powered by My Radio Suite',
  location: 'Dhaka, Bangladesh',
  logo_url: '',
  primary_color: '#0E7A3D',
  accent_color: '#F37021',
  timezone: 'Asia/Dhaka',
  live_stream_url: process.env.NEXT_PUBLIC_DEFAULT_LIVE_STREAM_URL || 'http://localhost:8000/live',
  live_status_url: process.env.NEXT_PUBLIC_DEFAULT_LIVE_STATUS_URL || 'http://localhost:8000/status-json.xsl',
  broadcast_host_hint: 'localhost',
  broadcast_port_hint: 8000,
  broadcast_mount: '/live',
  autodj_enabled: true,
  ticker_enabled: true,
  ticker_text: 'রেডিও ফ্রাইডে-তে স্বাগতম! লাইভ শো বন্ধ থাকলেও ২৪/৭ ক্লাউড অটো-ডিজে চালু থাকবে। পছন্দের গানের অনুরোধ পাঠান শাউটবক্সে।',
  facebook_url: '',
  youtube_url: '',
};

export const DEMO_SHOUTBOX_MESSAGES: ShoutboxMessage[] = [
  {
    id: 'demo-rj-welcome',
    sender_name: 'RJ Studio',
    message: 'স্বাগতম রেডিও ফ্রাইডে-তে! আপনি এখন My Radio Suite V2 প্রিভিউ মোডে আছেন। Supabase কানেক্ট করলেই সব শ্রোতার সাথে রিয়েল-টাইম চ্যাট চালু হবে।',
    is_rj: true,
    is_pinned: true,
    is_deleted: false,
    created_at: new Date().toISOString(),
  },
];

export const DEMO_SONG_REQUESTS: SongRequest[] = [
  {
    id: 'demo-req-1',
    requester_name: 'তন্ময় (ঢাকা)',
    song_title: 'আবার এলো যে সন্ধ্যা',
    artist_name: 'লাকী আখন্দ',
    dedication_note: 'শুক্রবারের আড্ডায় সকল বন্ধুদের জন্য!',
    status: 'pending',
    created_at: new Date().toISOString(),
  },
];
