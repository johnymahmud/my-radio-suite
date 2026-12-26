'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  Check,
  Copy,
  Disc3,
  ExternalLink,
  Headphones,
  ListPlus,
  Loader2,
  LogOut,
  Megaphone,
  MessageSquare,
  Mic,
  Music2,
  Palette,
  Pause,
  Pin,
  Play,
  Radio,
  RotateCcw,
  Send,
  ShieldCheck,
  SkipForward,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { BrowserMicRecorder, type RecorderPublishAction } from '@/components/BrowserMicRecorder';
import { useHybridRadio } from '@/hooks/useHybridRadio';
import { formatDuration } from '@/lib/autodj-clock';
import { SUITE_NAME } from '@/lib/defaults';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  AutoDjSchedule,
  AutoDjTrack,
  IcecastTelemetry,
  ShoutboxMessage,
  SongRequest,
  SongRequestStatus,
  StationSettings,
  TrackCategory,
} from '@/types/radio';

interface AdminStudioProps {
  initialSettings: StationSettings;
  initialTracks: AutoDjTrack[];
  initialSchedules: AutoDjSchedule[];
  initialMessages: ShoutboxMessage[];
  initialRequests: SongRequest[];
  r2Configured: boolean;
  userEmail: string | null;
}

const WEEKDAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

const INITIAL_TELEMETRY: IcecastTelemetry = {
  serverOnline: false,
  isLiveOnAir: false,
  title: '',
  listeners: 0,
  peakListeners: 0,
  bitrate: '--',
  audioInfo: 'Waiting for source stream',
  serverId: 'My Radio Suite Broadcast Engine/2.4.4',
  location: 'Dhaka, Bangladesh',
  streamStartIso: null,
};

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const secs = Number.isFinite(audio.duration) ? Math.max(1, Math.round(audio.duration)) : 180;
      URL.revokeObjectURL(url);
      resolve(secs);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(180);
    };
    audio.src = url;
  });
}

export function AdminStudio({
  initialSettings,
  initialTracks,
  initialSchedules,
  initialMessages,
  initialRequests,
  r2Configured,
  userEmail,
}: AdminStudioProps) {
  const router = useRouter();
  const supabaseReady = isSupabaseConfigured();

  const [tab, setTab] = useState<'live' | 'autodj' | 'audience' | 'branding'>('live');
  const [settings, setSettings] = useState<StationSettings>(initialSettings);
  const [tracks, setTracks] = useState<AutoDjTrack[]>(initialTracks);
  const [schedules, setSchedules] = useState<AutoDjSchedule[]>(initialSchedules);
  const [messages, setMessages] = useState<ShoutboxMessage[]>(initialMessages);
  const [requests, setRequests] = useState<SongRequest[]>(initialRequests);
  const [uptimeStr, setUptimeStr] = useState('--:--:--');
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Unified Hybrid Radio Console State (Live Icecast + 24/7 Cloud AutoDJ + 1s progress tick + Studio Monitor)
  const radio = useHybridRadio(settings, tracks, schedules);
  const telemetry = radio.telemetry;

  // Upload / Add track state
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadArtist, setUploadArtist] = useState('');
  const [uploadCategory, setUploadCategory] = useState<TrackCategory>('music');
  const [manualUrl, setManualUrl] = useState('');
  const [manualDuration, setManualDuration] = useState('180');
  const [uploading, setUploading] = useState(false);

  // Schedule state
  const [schedTitle, setSchedTitle] = useState('');
  const [schedTrackId, setSchedTrackId] = useState(initialTracks[0]?.id || '');
  const [schedDay, setSchedDay] = useState<string>('5'); // Friday default
  const [schedStart, setSchedStart] = useState('21:00');
  const [schedEnd, setSchedEnd] = useState('22:00');

  // Audience / RJ reply state
  const [rjName, setRjName] = useState('RJ Studio');
  const [rjReply, setRjReply] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Live Uptime Counter
  useEffect(() => {
    if (!telemetry.isLiveOnAir || !telemetry.streamStartIso) {
      setUptimeStr('--:--:--');
      return;
    }
    const startMs = new Date(telemetry.streamStartIso).getTime();
    if (Number.isNaN(startMs)) return;

    const update = () => {
      const diff = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, '0');
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, '0');
      const s = String(diff % 60).padStart(2, '0');
      setUptimeStr(`${h}:${m}:${s}`);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [telemetry.isLiveOnAir, telemetry.streamStartIso]);

  // Realtime Subscription for Settings, Audience Chat & Song Requests
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel('my-radio-suite-admin')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'station_settings' }, (payload) => {
        if (payload.new && typeof payload.new === 'object') {
          setSettings((prev) => ({ ...prev, ...(payload.new as StationSettings) }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shoutbox_messages' }, async () => {
        const { data } = await supabase
          .from('shoutbox_messages')
          .select('*')
          .eq('is_deleted', false)
          .order('created_at', { ascending: false })
          .limit(50);
        if (data) setMessages(data as ShoutboxMessage[]);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_requests' }, async () => {
        const { data } = await supabase
          .from('song_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(40);
        if (data) setRequests(data as SongRequest[]);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      showToast('ক্লিপবোর্ডে কপি হয়েছে!');
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      showToast('কপি করা যায়নি।');
    }
  };

  const handleSaveSettings = async (patch: Partial<StationSettings>, successMsg = 'সেটিংস সেভ হয়েছে!') => {
    const updated = { ...settings, ...patch };
    setSettings(updated);
    setSavingSettings(true);

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from('station_settings').update(patch).eq('id', 1);
      if (error) {
        if (error.message.includes('manual_track_id') || error.message.includes('next_track_id')) {
          showToast('আগে Supabase SQL Editor-এ 003_autodj_console_controls.sql রান করুন!');
        } else {
          showToast(`সেভ ব্যর্থ: ${error.message}`);
        }
      } else {
        showToast(successMsg);
      }
    } else {
      showToast(`${successMsg} (প্রিভিউ মোড)`);
    }
    setSavingSettings(false);
  };

  // --- RJ Console Live Deck Controls (Play Now, Queue Up Next, Skip, Auto Loop, Reorder) ---
  const handlePlayTrackNow = async (track: AutoDjTrack) => {
    await handleSaveSettings(
      {
        autodj_enabled: true,
        manual_track_id: track.id,
        manual_started_at: new Date().toISOString(),
        next_track_id: settings.next_track_id === track.id ? null : settings.next_track_id ?? null,
      },
      `▶ এখনই অন-এয়ারে চলছে: ${track.title}`
    );
  };

  const handleQueueUpNext = async (track: AutoDjTrack) => {
    // Anchor currently playing track seamlessly so listeners don't experience any jump
    const current = radio.activeAutoDj;
    const patch: Partial<StationSettings> = {
      next_track_id: track.id,
    };
    if (current && current.source !== 'manual_override') {
      patch.manual_track_id = current.track.id;
      patch.manual_started_at = new Date(Date.now() - current.offsetSeconds * 1000).toISOString();
    }
    await handleSaveSettings(patch, `⏭ পরবর্তী কিউতে (Up Next) বসানো হয়েছে: ${track.title}`);
  };

  const handleClearUpNext = async () => {
    await handleSaveSettings({ next_track_id: null }, 'ম্যানুয়াল Up Next কিউ ক্লিয়ার করা হয়েছে।');
  };

  const handleSkipNext = async () => {
    const nextTrack = radio.upNextAutoDj?.track;
    if (!nextTrack) {
      showToast('পরবর্তী কোনো অ্যাক্টিভ ট্র্যাক নেই।');
      return;
    }
    await handleSaveSettings(
      {
        autodj_enabled: true,
        manual_track_id: nextTrack.id,
        manual_started_at: new Date().toISOString(),
        next_track_id: null,
      },
      `⏭ স্কিপ করে চালু হলো: ${nextTrack.title}`
    );
  };

  const handleReturnToAutoLoop = async () => {
    await handleSaveSettings(
      {
        manual_track_id: null,
        manual_started_at: null,
        next_track_id: null,
      },
      '🔄 ২৪/৭ অটো লুপ শিডিউলে ফিরে গেছে।'
    );
  };

  const handleMoveTrack = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= tracks.length) return;

    const reordered = [...tracks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);

    const updated = reordered.map((t, i) => ({ ...t, sort_order: i }));
    setTracks(updated);

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await Promise.all(
        updated.map((t) => supabase.from('autodj_tracks').update({ sort_order: t.sort_order }).eq('id', t.id))
      );
      showToast('প্লেলিস্ট অর্ডার আপডেট হয়েছে!');
    }
  };

  // Shared Audio Upload Core (used by both File Uploader & Browser Mic Recorder)
  const uploadAudioAndInsertTrack = async (params: {
    file: File;
    title: string;
    artist: string;
    category: TrackCategory;
    durationSeconds: number;
  }): Promise<{ track: AutoDjTrack; providerLabel: string }> => {
    const supabase = getSupabaseBrowserClient();
    let storageKey = '';
    let publicUrl = '';
    let providerLabel = 'Cloudflare R2';

    if (r2Configured) {
      const presignRes = await fetch('/api/r2/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          filename: params.file.name,
          contentType: params.file.type || 'audio/mpeg',
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || 'R2 Presign failed');
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': params.file.type || 'audio/mpeg' },
        body: params.file,
      });
      if (!putRes.ok) {
        throw new Error(`R2 upload failed (HTTP ${putRes.status}). Check R2 bucket CORS for PUT.`);
      }

      storageKey = presignData.r2Key;
      publicUrl = presignData.publicUrl;
    } else if (supabase) {
      providerLabel = 'Supabase Storage';
      const sanitized = params.file.name
        .toLowerCase()
        .replace(/[^a-z0-9.\-_]+/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 80);
      const objectPath = `tracks/${Date.now()}-${sanitized || 'track.mp3'}`;

      const { error: uploadErr } = await supabase.storage
        .from('autodj-media')
        .upload(objectPath, params.file, {
          contentType: params.file.type || 'audio/mpeg',
          upsert: false,
        });

      if (uploadErr) {
        throw new Error(
          `Supabase Storage আপলোড এরর: ${uploadErr.message} (আগে SQL Editor-এ 002 ও 003 মাইগ্রেশন রান করুন)`
        );
      }

      const { data: urlData } = supabase.storage.from('autodj-media').getPublicUrl(objectPath);
      storageKey = `supabase:${objectPath}`;
      publicUrl = urlData.publicUrl;
    } else {
      throw new Error('আগে studio-web/.env.local-এ Supabase বা Cloudflare R2 কী সেট করুন।');
    }

    const trackPayload = {
      title: params.title,
      artist: params.artist,
      category: params.category,
      r2_key: storageKey,
      public_url: publicUrl,
      duration_seconds: params.durationSeconds,
      file_size_bytes: params.file.size,
      is_active: true,
      sort_order: tracks.length,
    };

    if (supabase) {
      const { data, error } = await supabase
        .from('autodj_tracks')
        .insert(trackPayload)
        .select()
        .single();
      if (error) throw new Error(error.message);
      const created = data as AutoDjTrack;
      setTracks((prev) => [...prev, created]);
      return { track: created, providerLabel };
    }

    const localTrack: AutoDjTrack = { id: `local-${Date.now()}`, ...trackPayload };
    setTracks((prev) => [...prev, localTrack]);
    return { track: localTrack, providerLabel };
  };

  const handleMediaFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const durationSec = await readAudioDuration(file);
      const { providerLabel } = await uploadAudioAndInsertTrack({
        file,
        title: uploadTitle.trim() || file.name.replace(/\.[^.]+$/, ''),
        artist: uploadArtist.trim() || settings.station_name_en,
        category: uploadCategory,
        durationSeconds: durationSec,
      });

      setUploadTitle('');
      setUploadArtist('');
      showToast(`অডিও ফাইল ${providerLabel}-এ আপলোড এবং ২৪/৭ AutoDJ-তে যুক্ত হয়েছে!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'আপলোড ব্যর্থ হয়েছে।');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePublishMicRecording = async (params: {
    file: File;
    title: string;
    artist: string;
    category: TrackCategory;
    durationSeconds: number;
    action: RecorderPublishAction;
  }) => {
    const { track, providerLabel } = await uploadAudioAndInsertTrack(params);
    if (params.action === 'play_now') {
      await handlePlayTrackNow(track);
    } else if (params.action === 'queue_next') {
      await handleQueueUpNext(track);
    } else {
      showToast(`ভয়েস/পডকাস্ট ${providerLabel}-এ সেভ হয়েছে!`);
    }
  };

  const handleAddExternalTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualUrl.trim() || !uploadTitle.trim()) return;

    const durationSec = Math.max(10, parseInt(manualDuration, 10) || 180);
    const trackPayload = {
      title: uploadTitle.trim(),
      artist: uploadArtist.trim() || settings.station_name_en,
      category: uploadCategory,
      r2_key: `external/${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      public_url: manualUrl.trim(),
      duration_seconds: durationSec,
      file_size_bytes: 0,
      is_active: true,
      sort_order: tracks.length,
    };

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('autodj_tracks')
        .insert(trackPayload)
        .select()
        .single();
      if (error) {
        showToast(`ট্র্যাক যুক্ত ব্যর্থ: ${error.message}`);
        return;
      }
      if (data) setTracks((prev) => [...prev, data as AutoDjTrack]);
    } else {
      setTracks((prev) => [...prev, { id: `local-${Date.now()}`, ...trackPayload }]);
    }

    setUploadTitle('');
    setUploadArtist('');
    setManualUrl('');
    showToast('AutoDJ প্লেলিস্টে ট্র্যাক যুক্ত হয়েছে!');
  };

  const handleToggleTrack = async (track: AutoDjTrack) => {
    const nextVal = !track.is_active;
    setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, is_active: nextVal } : t)));
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('autodj_tracks').update({ is_active: nextVal }).eq('id', track.id);
    }
  };

  const handleDeleteTrack = async (track: AutoDjTrack) => {
    setTracks((prev) => prev.filter((t) => t.id !== track.id));
    const supabase = getSupabaseBrowserClient();

    if (track.r2_key.startsWith('autodj/')) {
      fetch('/api/r2/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ r2Key: track.r2_key }),
      }).catch(() => {});
    } else if (track.r2_key.startsWith('supabase:') && supabase) {
      const objectPath = track.r2_key.replace(/^supabase:/, '');
      await supabase.storage.from('autodj-media').remove([objectPath]);
    }

    if (supabase) {
      await supabase.from('autodj_tracks').delete().eq('id', track.id);
    }
    showToast('ট্র্যাক ডিলিট করা হয়েছে।');
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTitle.trim() || !schedTrackId) {
      showToast('শো-এর নাম এবং ট্র্যাক সিলেক্ট করুন।');
      return;
    }

    const payload = {
      title: schedTitle.trim(),
      track_id: schedTrackId,
      day_of_week: parseInt(schedDay, 10),
      scheduled_date: null,
      start_time: `${schedStart}:00`,
      end_time: `${schedEnd}:00`,
      is_active: true,
    };

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('autodj_schedules')
        .insert(payload)
        .select()
        .single();
      if (error) {
        showToast(`শিডিউল এরর: ${error.message}`);
        return;
      }
      if (data) setSchedules((prev) => [...prev, data as AutoDjSchedule]);
    } else {
      setSchedules((prev) => [...prev, { id: `local-s-${Date.now()}`, ...payload }]);
    }

    setSchedTitle('');
    showToast('প্রি-রেকর্ডেড শো শিডিউল যুক্ত হয়েছে!');
  };

  const handleDeleteSchedule = async (id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('autodj_schedules').delete().eq('id', id);
    }
    showToast('শিডিউল মুছে ফেলা হয়েছে।');
  };

  const handleSendRjReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rjReply.trim()) return;

    const payload = {
      sender_name: rjName.trim() || 'RJ Studio',
      message: rjReply.trim(),
      is_rj: true,
      is_pinned: false,
      is_deleted: false,
    };

    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      const { error } = await supabase.from('shoutbox_messages').insert(payload);
      if (error) {
        showToast(`রিপ্লাই ব্যর্থ: ${error.message}`);
        return;
      }
    } else {
      setMessages((prev) => [
        { id: `local-rj-${Date.now()}`, ...payload, created_at: new Date().toISOString() },
        ...prev,
      ]);
    }

    setRjReply('');
    showToast('RJ বার্তা পাঠানো হয়েছে!');
  };

  const handleModerateMessage = async (id: string, patch: Partial<ShoutboxMessage>) => {
    if (patch.is_deleted) {
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } else {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    }
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('shoutbox_messages').update(patch).eq('id', id);
    }
  };

  const handleUpdateRequestStatus = async (id: string, status: SongRequestStatus) => {
    setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.from('song_requests').update({ status }).eq('id', id);
    }
    showToast(`অনুরোধ "${status}" হিসেবে আপডেট হয়েছে।`);
  };

  const handleSignOut = async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
      router.push('/admin/login');
      router.refresh();
    }
  };

  const activeTrackCount = tracks.filter((t) => t.is_active).length;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Dark Slate Caster.fm-style Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 px-4 py-3 text-white shadow-md sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-amber-500 text-white shadow">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold leading-tight">{settings.station_name_en}</h1>
              <p className="text-xs text-slate-400">
                {SUITE_NAME} • RJ Studio Control Room {userEmail ? `(${userEmail})` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Dual Status Pills */}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                telemetry.serverOnline
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${telemetry.serverOnline ? 'bg-emerald-400' : 'bg-rose-400'}`}
              />
              SERVER: {telemetry.serverOnline ? 'Online' : 'Offline'}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                telemetry.isLiveOnAir
                  ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                  : activeTrackCount > 0 && settings.autodj_enabled
                    ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40'
                    : 'bg-slate-800 text-slate-300 ring-1 ring-slate-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  telemetry.isLiveOnAir
                    ? 'animate-pulse bg-emerald-400'
                    : activeTrackCount > 0 && settings.autodj_enabled
                      ? 'bg-amber-400'
                      : 'bg-slate-500'
                }`}
              />
              {telemetry.isLiveOnAir
                ? 'LIVE ON AIR'
                : activeTrackCount > 0 && settings.autodj_enabled
                  ? 'CLOUD AUTODJ'
                  : 'OFF AIR'}
            </span>

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Listener Page</span>
            </Link>

            {supabaseReady && userEmail && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {/* Cloud Status Banner */}
        {!supabaseReady ? (
          <div className="mb-5 flex flex-wrap items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="flex-1">
              <p className="font-bold">ক্লাউড সেটআপ বাকি আছে (লোকাল প্রিভিউ মোডে চলছে):</p>
              <p className="mt-0.5 text-xs text-amber-900">
                • Supabase কী (<code>studio-web/.env.local</code>) যুক্ত করলে রিয়েল-টাইম চ্যাট, লগইন, সেটিংস ও কার্ড-ফ্রি অডিও আপলোড চালু হবে।
              </p>
            </div>
          </div>
        ) : !r2Configured ? (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
            <span>
              <strong>অডিও স্টোরেজ মোড:</strong> Supabase Storage (কার্ড-ফ্রি ১ GB) সক্রিয় আছে। ভবিষ্যতে বড় ট্রাফিকের জন্য <code>R2_*</code> কী বসালেই অটোমেটিক Cloudflare R2 (১০ GB ফ্রি) চালু হবে।
            </span>
          </div>
        ) : null}

        {/* Navigation Tabs */}
        <nav className="mb-6 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
          {[
            { id: 'live', label: 'লাইভ কনসোল ও Mixxx', icon: Mic },
            { id: 'autodj', label: `২৪/৭ Cloud AutoDJ (${activeTrackCount})`, icon: Disc3 },
            {
              id: 'audience',
              label: `চ্যাট, রিকুয়েস্ট ও স্ক্রোল (${requests.filter((r) => r.status === 'pending').length})`,
              icon: MessageSquare,
            },
            { id: 'branding', label: 'White-Label ব্র্যান্ডিং', icon: Palette },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: LIVE BROADCAST CONSOLE */}
        {tab === 'live' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Connection Credentials Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-bold text-slate-900">Streaming Server (Mixxx / BUTT)</h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    telemetry.serverOnline
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {telemetry.serverOnline ? 'Online' : 'Offline'}
                </span>
              </div>

              <div className="divide-y divide-slate-100 text-sm">
                {[
                  { key: 'type', label: 'Server Type', value: 'Icecast 2' },
                  { key: 'host', label: 'Host', value: settings.broadcast_host_hint || 'localhost' },
                  { key: 'port', label: 'Port', value: String(settings.broadcast_port_hint || 8000) },
                  { key: 'mount', label: 'Mountpoint', value: settings.broadcast_mount || '/live' },
                  { key: 'user', label: 'Username', value: 'source' },
                  {
                    key: 'pass',
                    label: 'Source Password',
                    value: 'Configured in server/.env (ICECAST_SOURCE_PASSWORD)',
                    noCopy: true,
                  },
                ].map((row) => (
                  <div key={row.key} className="flex items-center justify-between py-2.5">
                    <span className="text-slate-500">{row.label}</span>
                    <div className="flex items-center gap-2">
                      <code className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {row.value}
                      </code>
                      {!row.noCopy && (
                        <button
                          type="button"
                          onClick={() => copyValue(row.key, row.value)}
                          className="rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          {copiedKey === row.key ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                <strong>নিরাপত্তা নোট:</strong> V2 আর্কিটেকচারে Source Password কখনোই ব্রাউজারের কোডে হার্ডকোড থাকে না — এটি শুধু আপনার Docker সার্ভারের <code>.env</code> ফাইলে সুরক্ষিত থাকে।
              </div>
            </section>

            {/* Live Telemetry Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-bold text-slate-900">Live Broadcast Telemetry</h2>
                <span className="text-xs font-medium text-slate-500">{telemetry.location}</span>
              </div>

              <div className="rounded-xl bg-slate-900 p-4 text-white">
                <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                  Current Live Track
                </p>
                <p className="mt-1 text-lg font-bold text-emerald-300">
                  {telemetry.isLiveOnAir
                    ? telemetry.title
                    : 'No live Mixxx/BUTT source (Cloud AutoDJ active if tracks uploaded)'}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Listeners</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-600">{telemetry.listeners}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Peak</p>
                  <p className="mt-1 text-2xl font-bold text-slate-900">{telemetry.peakListeners}</p>
                </div>
                <div className="rounded-xl border border-slate-200 p-3 text-center">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Bitrate</p>
                  <p className="mt-1 text-xl font-bold text-blue-600">{telemetry.bitrate}</p>
                </div>
              </div>

              <div className="mt-4 divide-y divide-slate-100 text-sm">
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">Stream Uptime</span>
                  <span className="font-mono font-semibold">{uptimeStr}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-500">Engine</span>
                  <span className="font-semibold text-slate-700">{telemetry.serverId}</span>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: CLOUD AUTODJ & R2 MEDIA LIBRARY */}
        {tab === 'autodj' && (
          <div className="flex flex-col gap-6">
            {/* LIVE AUTODJ BROADCAST CONSOLE DECK */}
            <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-xl">
              <div className="flex flex-wrap items-start justify-between gap-4">
                {/* Now Playing + Live Progress Bar */}
                <div className="min-w-[260px] flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        radio.mode === 'LIVE_ON_AIR'
                          ? 'bg-emerald-500/25 text-emerald-300'
                          : radio.mode === 'CLOUD_AUTODJ'
                            ? 'bg-amber-500/25 text-amber-200'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          radio.mode === 'LIVE_ON_AIR'
                            ? 'animate-pulse bg-emerald-400'
                            : radio.mode === 'CLOUD_AUTODJ'
                              ? 'animate-pulse bg-amber-400'
                              : 'bg-slate-500'
                        }`}
                      />
                      {radio.mode === 'LIVE_ON_AIR'
                        ? 'Mixxx Live On Air (Overrides AutoDJ)'
                        : radio.activeAutoDj?.source === 'manual_override'
                          ? 'Cloud AutoDJ • RJ Manual Control'
                          : radio.activeAutoDj?.source === 'scheduled_show'
                            ? `Scheduled Show: ${radio.activeAutoDj.scheduleTitle}`
                            : radio.mode === 'CLOUD_AUTODJ'
                              ? 'Cloud AutoDJ • 24/7 Virtual Loop'
                              : 'Studio Offline'}
                    </span>
                  </div>

                  <h2 className="mt-2.5 text-xl font-bold text-white sm:text-2xl">
                    {radio.nowPlayingTitle}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300">{radio.nowPlayingSubtitle}</p>

                  {/* Live 1-second Progress Bar */}
                  {radio.mode === 'CLOUD_AUTODJ' && radio.activeAutoDj && (
                    <div className="mt-4">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-1000"
                          style={{ width: `${radio.activeAutoDj.progressPercent}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between font-mono text-xs text-slate-300">
                        <span>চলছে: {formatDuration(radio.activeAutoDj.offsetSeconds)}</span>
                        <span className="text-amber-300">
                          বাকি: -{formatDuration(radio.activeAutoDj.remainingSeconds)}
                        </span>
                        <span>মোট: {formatDuration(radio.activeAutoDj.track.duration_seconds)}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Up Next Card + Master Console Controls */}
                <div className="flex w-full flex-col gap-3 lg:w-80">
                  <div className="rounded-xl border border-slate-700/80 bg-slate-900/90 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                        Up Next (পরবর্তী ট্র্যাক)
                      </span>
                      {radio.upNextAutoDj?.source === 'manual_queue' && (
                        <button
                          type="button"
                          onClick={handleClearUpNext}
                          className="inline-flex items-center gap-0.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
                        >
                          <X className="h-3 w-3" /> Clear
                        </button>
                      )}
                    </div>
                    {radio.upNextAutoDj ? (
                      <div className="mt-1.5">
                        <p className="truncate text-sm font-bold text-white">
                          {radio.upNextAutoDj.track.title}
                        </p>
                        <p className="text-xs text-slate-400">
                          {radio.upNextAutoDj.track.artist} •{' '}
                          {formatDuration(radio.upNextAutoDj.track.duration_seconds)}
                          {radio.upNextAutoDj.source === 'manual_queue' ? ' • RJ Queued' : ''}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400">কোনো পরবর্তী ট্র্যাক নেই</p>
                    )}
                  </div>

                  {/* Console Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={radio.togglePlay}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold shadow transition ${
                        radio.isPlaying
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                          : 'bg-white text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      {radio.isBuffering ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : radio.isPlaying ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Headphones className="h-4 w-4" />
                      )}
                      <span>{radio.isPlaying ? 'Monitor বন্ধ' : '🎧 Monitor শুনুন'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSkipNext}
                      disabled={radio.mode === 'LIVE_ON_AIR' || !radio.upNextAutoDj}
                      title="পরবর্তী গানে স্কিপ করুন"
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-40"
                    >
                      <SkipForward className="h-4 w-4" />
                      <span>Skip</span>
                    </button>

                    {(settings.manual_track_id || settings.next_track_id) && (
                      <button
                        type="button"
                        onClick={handleReturnToAutoLoop}
                        title="ম্যানুয়াল কন্ট্রোল রিসেট করে অটো লুপে ফিরুন"
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Auto</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* BROWSER MIC & AUDIO INPUT STUDIO (Instant RJ Talk / Solo Podcast) */}
            <BrowserMicRecorder
              stationName={settings.station_name_en}
              onPublishRecording={handlePublishMicRecording}
            />

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Upload to Cloudflare R2 */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="flex items-center gap-2 font-bold text-slate-900">
                    <UploadCloud className="h-5 w-5 text-emerald-600" />
                    <span>
                      {r2Configured
                        ? 'Cloudflare R2-এ গান / পডকাস্ট আপলোড'
                        : 'ক্লাউডে গান / পডকাস্ট আপলোড (Supabase Storage)'}
                    </span>
                  </h2>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
                    <input
                      type="checkbox"
                      checked={settings.autodj_enabled}
                      onChange={(e) =>
                        handleSaveSettings(
                          { autodj_enabled: e.target.checked },
                          e.target.checked ? 'Cloud AutoDJ চালু করা হয়েছে!' : 'Cloud AutoDJ বন্ধ করা হয়েছে।'
                        )
                      }
                      className="h-4 w-4 accent-emerald-600"
                    />
                    <span>AutoDJ চালু</span>
                  </label>
                </div>

                <div className="flex flex-col gap-3">
                  <input
                    type="text"
                    placeholder="ট্র্যাক বা অনুষ্ঠানের নাম *"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="শিল্পী / উপস্থাপক"
                      value={uploadArtist}
                      onChange={(e) => setUploadArtist(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value as TrackCategory)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="music">Music (গান)</option>
                      <option value="podcast">Podcast (পডকাস্ট)</option>
                      <option value="show">Pre-recorded Show</option>
                      <option value="jingle">Station Jingle</option>
                    </select>
                  </div>

                  {/* Direct Cloud Upload Box (Auto-selects Cloudflare R2 or Card-Free Supabase Storage) */}
                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
                      r2Configured || supabaseReady
                        ? 'border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50'
                        : 'border-slate-300 bg-slate-50'
                    }`}
                  >
                    <UploadCloud className="h-7 w-7 text-emerald-600" />
                    <span className="mt-2 text-sm font-semibold text-slate-800">
                      {uploading
                        ? r2Configured
                          ? 'Cloudflare R2-তে আপলোড হচ্ছে...'
                          : 'Supabase Storage-এ আপলোড হচ্ছে...'
                        : 'MP3 / AAC ফাইল সিলেক্ট করে ক্লাউডে আপলোড করুন'}
                    </span>
                    <span className="mt-0.5 text-xs text-slate-500">
                      {r2Configured
                        ? 'সক্রিয় স্টোরেজ: Cloudflare R2 (১০ GB, জিরো ব্যান্ডউইথ চার্জ)'
                        : supabaseReady
                          ? 'সক্রিয় স্টোরেজ: Supabase Storage (কার্ড-ফ্রি ১ GB • সর্বোচ্চ ৫০ MB/ফাইল)'
                          : 'আগে Supabase বা R2 কী সেট করুন'}
                    </span>
                    <input
                      type="file"
                      accept="audio/*"
                      disabled={uploading}
                      onChange={handleMediaFileUpload}
                      className="hidden"
                    />
                  </label>

                  {/* Optional Direct Audio URL Form (Works even before R2 keys!) */}
                  <form onSubmit={handleAddExternalTrack} className="mt-2 border-t border-slate-100 pt-3">
                    <p className="mb-2 text-xs font-semibold text-slate-600">
                      অথবা সরাসরি পাবলিক MP3 URL যুক্ত করুন:
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        placeholder="https://.../song.mp3"
                        value={manualUrl}
                        onChange={(e) => setManualUrl(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-emerald-500 focus:outline-none"
                      />
                      <input
                        type="number"
                        min={10}
                        max={43200}
                        placeholder="সেকেন্ড"
                        value={manualDuration}
                        onChange={(e) => setManualDuration(e.target.value)}
                        className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        title="ট্র্যাকের দৈর্ঘ্য (সেকেন্ডে)"
                      />
                      <button
                        type="submit"
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        যুক্ত করুন
                      </button>
                    </div>
                  </form>
                </div>
              </section>

              {/* Show Scheduler */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
                  <CalendarClock className="h-5 w-5 text-amber-600" />
                  <span>প্রি-রেকর্ডেড শো / পডকাস্ট শিডিউলার ({settings.timezone})</span>
                </h2>

                <form onSubmit={handleCreateSchedule} className="flex flex-col gap-3">
                  <input
                    type="text"
                    placeholder="অনুষ্ঠানের নাম (যেমন: শুক্রবার রাতের স্পেশাল পডকাস্ট)"
                    value={schedTitle}
                    onChange={(e) => setSchedTitle(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  />

                  <select
                    value={schedTrackId}
                    onChange={(e) => setSchedTrackId(e.target.value)}
                    required
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  >
                    <option value="">-- কোন অডিও ফাইল বাজবে? --</option>
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({formatDuration(t.duration_seconds)})
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={schedDay}
                      onChange={(e) => setSchedDay(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    >
                      {WEEKDAYS.map((day, idx) => (
                        <option key={day} value={idx}>
                          প্রতি {day}
                        </option>
                      ))}
                    </select>
                    <input
                      type="time"
                      value={schedStart}
                      onChange={(e) => setSchedStart(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    />
                    <input
                      type="time"
                      value={schedEnd}
                      onChange={(e) => setSchedEnd(e.target.value)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 py-2 text-sm font-bold text-white transition hover:bg-amber-500"
                  >
                    + শিডিউল সেভ করুন
                  </button>
                </form>

                {/* Active Schedules List */}
                <div className="mt-4 flex flex-col gap-2">
                  {schedules.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      এখনো কোনো টাইম-শিডিউল নেই। শিডিউল না থাকলে অ্যাক্টিভ সব গান ২৪/৭ লুপে চলবে।
                    </p>
                  ) : (
                    schedules.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-800">{s.title}</p>
                          <p className="text-slate-500">
                            {s.day_of_week !== null ? `প্রতি ${WEEKDAYS[s.day_of_week]}` : s.scheduled_date} •{' '}
                            {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSchedule(s.id)}
                          className="text-rose-600 hover:text-rose-800"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>

            {/* Playlist Track Table */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
                <Music2 className="h-5 w-5 text-emerald-600" />
                <span>AutoDJ প্লেলিস্ট লাইব্রেরি ({tracks.length} ট্র্যাক)</span>
              </h2>

              {tracks.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  কোনো AutoDJ ট্র্যাক নেই। উপরের ফর্ম থেকে MP3 আপলোড করলে Docker বন্ধ থাকলেও ২৪/৭ গান বাজবে!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <tr>
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">ট্র্যাক</th>
                        <th className="py-2 pr-3">ক্যাটাগরি</th>
                        <th className="py-2 pr-3">দৈর্ঘ্য</th>
                        <th className="py-2 pr-3">অবস্থা</th>
                        <th className="py-2 text-right">স্টুডিও কন্ট্রোল</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tracks.map((t, index) => {
                        const isCurrentlyPlaying =
                          radio.mode === 'CLOUD_AUTODJ' && radio.activeAutoDj?.track.id === t.id;
                        const isQueuedNext = radio.upNextAutoDj?.track.id === t.id;

                        return (
                          <tr
                            key={t.id}
                            className={
                              isCurrentlyPlaying
                                ? 'bg-emerald-50/80'
                                : isQueuedNext
                                  ? 'bg-amber-50/50'
                                  : ''
                            }
                          >
                            <td className="py-2.5 pr-2">
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => handleMoveTrack(index, -1)}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                  title="উপরে তুলুন"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === tracks.length - 1}
                                  onClick={() => handleMoveTrack(index, 1)}
                                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                  title="নিচে নামান"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="py-2.5 pr-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="font-semibold text-slate-900">{t.title}</p>
                                {isCurrentlyPlaying && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                    ▶ ON AIR
                                  </span>
                                )}
                                {!isCurrentlyPlaying && isQueuedNext && (
                                  <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                                    UP NEXT
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">{t.artist}</p>
                            </td>
                            <td className="py-2.5 pr-3">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                {t.category}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-xs text-slate-600">
                              {formatDuration(t.duration_seconds)}
                            </td>
                            <td className="py-2.5 pr-3">
                              <button
                                type="button"
                                onClick={() => handleToggleTrack(t)}
                                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                  t.is_active
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-200 text-slate-500'
                                }`}
                              >
                                {t.is_active ? 'Active' : 'Paused'}
                              </button>
                            </td>
                            <td className="py-2.5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handlePlayTrackNow(t)}
                                  disabled={radio.mode === 'LIVE_ON_AIR'}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
                                  title="এখনই সব শ্রোতাকে এই গান শোনান"
                                >
                                  <Play className="h-3 w-3 fill-current" />
                                  <span>Play Now</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleQueueUpNext(t)}
                                  disabled={radio.mode === 'LIVE_ON_AIR'}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-40"
                                  title="পরবর্তী কিউতে (Up Next) যুক্ত করুন"
                                >
                                  <ListPlus className="h-3.5 w-3.5" />
                                  <span>Next</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTrack(t)}
                                  className="rounded p-1.5 text-rose-600 hover:bg-rose-50"
                                  title="ডিলিট করুন"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3: LIVE AUDIENCE, SHOUTBOX, SONG REQUESTS & SCROLLING TICKER */}
        {tab === 'audience' && (
          <div className="flex flex-col gap-6">
            {/* Live Scrolling Ticker Broadcast Box */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-bold text-slate-900">
                  <Megaphone className="h-5 w-5 text-amber-600" />
                  <span>লাইভ স্ক্রোলিং টেক্সট / অ্যানাউন্সমেন্ট ব্রডকাস্ট</span>
                </h2>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.ticker_enabled}
                    onChange={(e) =>
                      handleSaveSettings(
                        { ticker_enabled: e.target.checked },
                        e.target.checked ? 'স্ক্রোলিং টেক্সট চালু হয়েছে!' : 'স্ক্রোলিং টেক্সট বন্ধ করা হয়েছে।'
                      )
                    }
                    className="h-4 w-4 accent-amber-600"
                  />
                  <span>লিসেনার অ্যাপে দেখাও</span>
                </label>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={settings.ticker_text}
                  onChange={(e) => setSettings({ ...settings, ticker_text: e.target.value })}
                  placeholder="যেকোনো ঘোষণা, ব্রেকিং নিউজ বা শাউটআউট লিখুন..."
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() =>
                    handleSaveSettings(
                      { ticker_text: settings.ticker_text, ticker_enabled: settings.ticker_enabled },
                      'লাইভ স্ক্রোলিং টেক্সট সব শ্রোতার স্ক্রিনে ব্রডকাস্ট হয়েছে!'
                    )
                  }
                  className="rounded-xl bg-amber-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-amber-500 disabled:opacity-50"
                >
                  📢 Broadcast করুন
                </button>
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Shoutbox Moderation + RJ Reply */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-bold text-slate-900">লাইভ শাউটবক্স মডারেশন ও RJ রিপ্লাই</h2>

                <form onSubmit={handleSendRjReply} className="mb-4 flex flex-col gap-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={rjName}
                      onChange={(e) => setRjName(e.target.value)}
                      placeholder="RJ নাম"
                      className="w-32 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={rjReply}
                      onChange={(e) => setRjReply(e.target.value)}
                      placeholder="অফিশিয়াল RJ হিসেবে রিপ্লাই লিখুন..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>RJ</span>
                    </button>
                  </div>
                </form>

                <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex items-start justify-between gap-2 rounded-xl border p-3 text-sm ${
                        m.is_rj ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900">{m.sender_name}</span>
                          {m.is_rj && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              <ShieldCheck className="h-3 w-3" /> RJ
                            </span>
                          )}
                          {m.is_pinned && <Pin className="h-3 w-3 text-amber-600" />}
                        </div>
                        <p className="mt-1 text-xs text-slate-700">{m.message}</p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          onClick={() => handleModerateMessage(m.id, { is_pinned: !m.is_pinned })}
                          className="rounded p-1 text-slate-500 hover:bg-white hover:text-amber-600"
                          title="Pin/Unpin"
                        >
                          <Pin className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModerateMessage(m.id, { is_deleted: true })}
                          className="rounded p-1 text-slate-500 hover:bg-white hover:text-rose-600"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Song Requests Queue */}
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="mb-3 font-bold text-slate-900">গানের অনুরোধ কিউ ({requests.length})</h2>
                <div className="flex max-h-96 flex-col gap-2.5 overflow-y-auto">
                  {requests.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">কোনো গানের অনুরোধ নেই।</p>
                  ) : (
                    requests.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900">{r.song_title}</p>
                            <p className="text-xs text-slate-600">
                              {r.artist_name ? `${r.artist_name} • ` : ''}অনুরোধ: {r.requester_name}
                            </p>
                            {r.dedication_note && (
                              <p className="mt-1 text-xs italic text-amber-800">“{r.dedication_note}”</p>
                            )}
                          </div>
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                            {r.status}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {(['playing', 'played', 'rejected'] as SongRequestStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => handleUpdateRequestStatus(r.id, st)}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Mark {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 4: WHITE-LABEL STATION BRANDING & SETTINGS */}
        {tab === 'branding' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="mb-1 text-lg font-bold text-slate-900">
              White-Label স্টেশন ব্র্যান্ডিং ও সার্ভার সেটিংস
            </h2>
            <p className="mb-5 text-xs text-slate-500">
              যেকোনো রেডিও ওনার কোডে হাত না দিয়েই এখান থেকে তার নিজস্ব রেডিওর নাম, লোগো, কালার ও Icecast URL সেট করতে পারবেন।
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveSettings(settings, 'হোয়াইট-লেবেল স্টেশন ব্র্যান্ডিং সেভ হয়েছে!');
              }}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">স্টেশনের নাম (বাংলা)</label>
                <input
                  type="text"
                  value={settings.station_name}
                  onChange={(e) => setSettings({ ...settings, station_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Station Name (English)</label>
                <input
                  type="text"
                  value={settings.station_name_en}
                  onChange={(e) => setSettings({ ...settings, station_name_en: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">ট্যাগলাইন</label>
                <input
                  type="text"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">লোকেশন</label>
                <input
                  type="text"
                  value={settings.location}
                  onChange={(e) => setSettings({ ...settings, location: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">লোগো URL (ঐচ্ছিক)</label>
                <input
                  type="url"
                  value={settings.logo_url}
                  onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })}
                  placeholder="https://.../logo.png"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Primary Theme Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.primary_color}
                    onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-300"
                  />
                  <input
                    type="text"
                    value={settings.primary_color}
                    onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.accent_color}
                    onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                    className="h-9 w-12 cursor-pointer rounded border border-slate-300"
                  />
                  <input
                    type="text"
                    value={settings.accent_color}
                    onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Live Icecast Stream URL</label>
                <input
                  type="url"
                  value={settings.live_stream_url}
                  onChange={(e) => setSettings({ ...settings, live_stream_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Live Icecast Status JSON URL</label>
                <input
                  type="url"
                  value={settings.live_status_url}
                  onChange={(e) => setSettings({ ...settings, live_status_url: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  {savingSettings ? 'সেভ হচ্ছে...' : '💾 সব ব্র্যান্ডিং ও সেটিংস সেভ করুন'}
                </button>
              </div>
            </form>
          </section>
        )}
      </main>

      {toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
