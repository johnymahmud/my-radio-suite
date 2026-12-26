'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Disc3,
  Loader2,
  MessageSquare,
  Mic,
  Music2,
  Pause,
  Pin,
  Play,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
  Users,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { ScrollingTicker } from '@/components/ScrollingTicker';
import { useHybridRadio } from '@/hooks/useHybridRadio';
import { formatDuration } from '@/lib/autodj-clock';
import { SUITE_NAME } from '@/lib/defaults';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';
import type {
  AutoDjSchedule,
  AutoDjTrack,
  ShoutboxMessage,
  SongRequest,
  StationSettings,
} from '@/types/radio';

interface ListenerStudioProps {
  initialSettings: StationSettings;
  initialTracks: AutoDjTrack[];
  initialSchedules: AutoDjSchedule[];
  initialMessages: ShoutboxMessage[];
  initialRequests: SongRequest[];
}

export function ListenerStudio({
  initialSettings,
  initialTracks,
  initialSchedules,
  initialMessages,
  initialRequests,
}: ListenerStudioProps) {
  const [settings, setSettings] = useState<StationSettings>(initialSettings);
  const [tracks, setTracks] = useState<AutoDjTrack[]>(initialTracks);
  const [schedules, setSchedules] = useState<AutoDjSchedule[]>(initialSchedules);
  const [messages, setMessages] = useState<ShoutboxMessage[]>(initialMessages);
  const [requests, setRequests] = useState<SongRequest[]>(initialRequests);
  const [activeTab, setActiveTab] = useState<'shoutbox' | 'requests'>('shoutbox');

  // Shoutbox form state
  const [senderName, setSenderName] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [sendingChat, setSendingChat] = useState(false);

  // Song request form state
  const [reqName, setReqName] = useState('');
  const [reqSong, setReqSong] = useState('');
  const [reqArtist, setReqArtist] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [sendingReq, setSendingReq] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cloudReady = isSupabaseConfigured();
  const radio = useHybridRadio(settings, tracks, schedules);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Subscribe to Supabase Realtime updates (station settings/ticker, shoutbox, requests, AutoDJ)
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const channel = supabase
      .channel('my-radio-suite-listener')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'station_settings' },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            setSettings((prev) => ({ ...prev, ...(payload.new as StationSettings) }));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'shoutbox_messages' },
        async () => {
          const { data } = await supabase
            .from('shoutbox_messages')
            .select('*')
            .eq('is_deleted', false)
            .order('created_at', { ascending: false })
            .limit(40);
          if (data) setMessages(data as ShoutboxMessage[]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'song_requests' },
        async () => {
          const { data } = await supabase
            .from('song_requests')
            .select('*')
            .neq('status', 'rejected')
            .order('created_at', { ascending: false })
            .limit(20);
          if (data) setRequests(data as SongRequest[]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'autodj_tracks' },
        async () => {
          const { data } = await supabase
            .from('autodj_tracks')
            .select('*')
            .eq('is_active', true)
            .order('sort_order', { ascending: true });
          if (data) setTracks(data as AutoDjTrack[]);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'autodj_schedules' },
        async () => {
          const { data } = await supabase
            .from('autodj_schedules')
            .select('*')
            .eq('is_active', true);
          if (data) setSchedules(data as AutoDjSchedule[]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Update browser tab title dynamically
  useEffect(() => {
    if (radio.isPlaying) {
      document.title = `▶ ${radio.nowPlayingTitle} | ${settings.station_name}`;
    } else {
      document.title = `${settings.station_name} — ${SUITE_NAME}`;
    }
  }, [radio.isPlaying, radio.nowPlayingTitle, settings.station_name]);

  const handleSendShout = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = senderName.trim() || 'শ্রোতা';
    const text = chatInput.trim();
    if (!text) return;

    setSendingChat(true);
    const supabase = getSupabaseBrowserClient();

    if (supabase) {
      const { error } = await supabase.from('shoutbox_messages').insert({
        sender_name: name.slice(0, 60),
        message: text.slice(0, 500),
        is_rj: false,
        is_pinned: false,
        is_deleted: false,
      });
      if (error) {
        showToast('বার্তা পাঠানো যায়নি। আবার চেষ্টা করুন।');
      } else {
        setChatInput('');
        showToast('আপনার বার্তা শাউটবক্সে যুক্ত হয়েছে!');
      }
    } else {
      // Local preview fallback when Supabase keys aren't added yet
      setMessages((prev) => [
        {
          id: `local-${Date.now()}`,
          sender_name: name,
          message: text,
          is_rj: false,
          is_pinned: false,
          is_deleted: false,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setChatInput('');
      showToast('প্রিভিউ মোডে বার্তা যুক্ত হয়েছে (Supabase যুক্ত করলে সবার কাছে যাবে)।');
    }
    setSendingChat(false);
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const requester = reqName.trim() || 'শ্রোতা';
    const song = reqSong.trim();
    if (!song) return;

    setSendingReq(true);
    const supabase = getSupabaseBrowserClient();

    if (supabase) {
      const { error } = await supabase.from('song_requests').insert({
        requester_name: requester.slice(0, 60),
        song_title: song.slice(0, 150),
        artist_name: reqArtist.trim().slice(0, 120),
        dedication_note: reqNote.trim().slice(0, 300),
        status: 'pending',
      });
      if (error) {
        showToast('গানের অনুরোধ পাঠানো যায়নি।');
      } else {
        setReqSong('');
        setReqArtist('');
        setReqNote('');
        showToast('আপনার গানের অনুরোধ RJ প্যানেলে পৌঁছে গেছে!');
      }
    } else {
      setRequests((prev) => [
        {
          id: `local-req-${Date.now()}`,
          requester_name: requester,
          song_title: song,
          artist_name: reqArtist.trim(),
          dedication_note: reqNote.trim(),
          status: 'pending',
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setReqSong('');
      setReqArtist('');
      setReqNote('');
      showToast('প্রিভিউ মোডে গানের অনুরোধ যুক্ত হয়েছে!');
    }
    setSendingReq(false);
  };

  const primaryColor = settings.primary_color || '#0E7A3D';
  const accentColor = settings.accent_color || '#F37021';

  return (
    <div
      className="min-h-screen px-4 py-6 sm:px-6 lg:px-8"
      style={{
        backgroundImage: `radial-gradient(circle at 12% 15%, ${primaryColor}40 0%, transparent 45%), radial-gradient(circle at 88% 82%, ${accentColor}26 0%, transparent 42%)`,
      }}
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-5">
        {/* Top Station Header */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-500/20 bg-emerald-950/60 px-5 py-4 shadow-xl backdrop-blur-xl">
          <div className="flex items-center gap-3.5">
            {settings.logo_url ? (
              <img
                src={settings.logo_url}
                alt={settings.station_name}
                className="h-12 w-12 rounded-xl object-cover ring-2 ring-amber-400/40"
              />
            ) : (
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-lg"
                style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
              >
                <Radio className="h-6 w-6" />
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                {settings.station_name}
              </h1>
              <p className="text-xs text-emerald-200/80 sm:text-sm">{settings.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Dynamic Broadcast Mode Pill */}
            {radio.mode === 'LIVE_ON_AIR' && (
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-3.5 py-1.5 text-xs font-bold tracking-wider text-emerald-300 shadow">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400" />
                LIVE ON AIR
              </div>
            )}
            {radio.mode === 'CLOUD_AUTODJ' && (
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold tracking-wider text-amber-200 shadow">
                <Disc3 className="h-3.5 w-3.5 animate-spin" />
                AUTO DJ 24/7
              </div>
            )}
            {radio.mode === 'OFFLINE' && (
              <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/15 px-3.5 py-1.5 text-xs font-bold tracking-wider text-rose-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                OFF AIR
              </div>
            )}

            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/10"
            >
              <Mic className="h-3.5 w-3.5 text-amber-400" />
              <span>RJ প্যানেল</span>
            </Link>
          </div>
        </header>

        {/* Live Scrolling Announcement Ticker */}
        <ScrollingTicker
          enabled={settings.ticker_enabled}
          text={settings.ticker_text}
          accentColor={accentColor}
        />

        {/* Main 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Telemetry + Hybrid Player */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* 3 Telemetry Cards */}
            <section className="grid grid-cols-3 gap-3" aria-label="সম্প্রচার পরিসংখ্যান">
              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/50 p-4 backdrop-blur-md">
                <div className="flex items-center gap-1.5 text-xs text-emerald-200/70">
                  <Wifi className="h-3.5 w-3.5" />
                  <span>সম্প্রচার মোড</span>
                </div>
                <p className="mt-1.5 text-sm font-bold text-white sm:text-base">
                  {radio.mode === 'LIVE_ON_AIR'
                    ? 'লাইভ স্টুডিও'
                    : radio.mode === 'CLOUD_AUTODJ'
                      ? 'ক্লাউড AutoDJ'
                      : 'অফলাইন'}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/50 p-4 backdrop-blur-md">
                <div className="flex items-center gap-1.5 text-xs text-emerald-200/70">
                  <Users className="h-3.5 w-3.5" />
                  <span>লাইভ শ্রোতা</span>
                </div>
                <p className="mt-1.5 text-sm font-bold text-emerald-300 sm:text-base">
                  {radio.mode === 'LIVE_ON_AIR' ? `${radio.telemetry.listeners} জন` : '24/7 Cloud'}
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-500/20 bg-emerald-950/50 p-4 backdrop-blur-md">
                <div className="flex items-center gap-1.5 text-xs text-emerald-200/70">
                  <Music2 className="h-3.5 w-3.5" />
                  <span>কোয়ালিটি</span>
                </div>
                <p className="mt-1.5 text-sm font-bold text-amber-300 sm:text-base">
                  {radio.mode === 'LIVE_ON_AIR'
                    ? radio.telemetry.bitrate
                    : radio.mode === 'CLOUD_AUTODJ'
                      ? 'R2 HQ MP3'
                      : '--'}
                </p>
              </div>
            </section>

            {/* Main Hybrid Audio Player Card */}
            <section className="rounded-2xl border border-emerald-500/25 bg-emerald-950/60 p-6 shadow-2xl backdrop-blur-xl">
              <div className="text-center">
                <span className="inline-block rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300">
                  এখন শুনছেন
                </span>
                <h2 className="mt-3 text-xl font-bold text-white sm:text-2xl">
                  {radio.nowPlayingTitle}
                </h2>
                <p className="mt-1 text-xs text-emerald-200/75 sm:text-sm">
                  {radio.nowPlayingSubtitle}
                </p>

                {/* Live Cloud AutoDJ Progress & Up Next */}
                {radio.mode === 'CLOUD_AUTODJ' && radio.activeAutoDj && (
                  <div className="mx-auto mt-4 max-w-md">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-1000"
                        style={{
                          width: `${radio.activeAutoDj.progressPercent}%`,
                          backgroundColor: accentColor,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-emerald-200/70">
                      <span>{formatDuration(radio.activeAutoDj.offsetSeconds)}</span>
                      {radio.upNextAutoDj && (
                        <span className="max-w-[60%] truncate font-sans text-amber-200/85">
                          পরবর্তী: {radio.upNextAutoDj.track.title}
                        </span>
                      )}
                      <span>{formatDuration(radio.activeAutoDj.track.duration_seconds)}</span>
                    </div>
                  </div>
                )}
              </div>

              {radio.errorMsg && (
                <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2.5 text-center text-xs text-rose-200">
                  {radio.errorMsg}
                </div>
              )}

              {/* Controls */}
              <div className="mt-7 flex flex-wrap items-center justify-center gap-5">
                <button
                  type="button"
                  onClick={radio.reload}
                  title="স্ট্রিম রিলোড করুন"
                  aria-label="স্ট্রিম রিলোড"
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/25 bg-white/5 text-emerald-100 transition hover:bg-white/15"
                >
                  <RefreshCw className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={radio.togglePlay}
                  aria-label={radio.isPlaying ? 'পজ করুন' : 'প্লে করুন'}
                  className="flex h-20 w-20 items-center justify-center rounded-full text-white shadow-xl transition hover:scale-105 active:scale-95"
                  style={{
                    background: radio.isPlaying
                      ? `linear-gradient(135deg, #16a34a, ${primaryColor})`
                      : `linear-gradient(135deg, ${accentColor}, #d97706)`,
                  }}
                >
                  {radio.isBuffering ? (
                    <Loader2 className="h-9 w-9 animate-spin" />
                  ) : radio.isPlaying ? (
                    <Pause className="h-9 w-9 fill-current" />
                  ) : (
                    <Play className="ml-1 h-9 w-9 fill-current" />
                  )}
                </button>

                <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-white/5 px-3 py-2">
                  <button
                    type="button"
                    onClick={radio.toggleMute}
                    aria-label="মিউট টগল"
                    className="text-emerald-200 hover:text-white"
                  >
                    {radio.isMuted || radio.volume === 0 ? (
                      <VolumeX className="h-5 w-5" />
                    ) : (
                      <Volume2 className="h-5 w-5" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={radio.isMuted ? 0 : Math.round(radio.volume * 100)}
                    onChange={(e) => radio.setVolume(Number(e.target.value) / 100)}
                    aria-label="ভলিউম"
                    className="h-1.5 w-24 cursor-pointer accent-amber-400"
                  />
                </div>
              </div>

              {/* Failover Info Strip */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/15 pt-4 text-xs text-emerald-200/70">
                <span>
                  হাইব্রিড ফেইলওভার:{' '}
                  <strong className="text-emerald-200">
                    {settings.autodj_enabled ? 'চালু (২৪/৭ ক্লাউড AutoDJ)' : 'শুধু লাইভ'}
                  </strong>
                </span>
                <span>
                  ক্লাউড সিঙ্ক:{' '}
                  <strong className={cloudReady ? 'text-emerald-300' : 'text-amber-300'}>
                    {cloudReady ? 'Supabase Realtime যুক্ত' : 'লোকাল প্রিভিউ মোড'}
                  </strong>
                </span>
              </div>
            </section>
          </div>

          {/* Right Column: Live Shoutbox & Song Requests */}
          <section className="flex flex-col rounded-2xl border border-emerald-500/20 bg-emerald-950/60 shadow-xl backdrop-blur-xl lg:col-span-5">
            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-emerald-500/20 p-2">
              <button
                type="button"
                onClick={() => setActiveTab('shoutbox')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                  activeTab === 'shoutbox'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-emerald-200/60 hover:text-white'
                }`}
              >
                <MessageSquare className="h-4 w-4" />
                <span>লাইভ শাউটবক্স</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('requests')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
                  activeTab === 'requests'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-emerald-200/60 hover:text-white'
                }`}
              >
                <Music2 className="h-4 w-4" />
                <span>গানের অনুরোধ ({requests.filter((r) => r.status === 'pending').length})</span>
              </button>
            </div>

            {activeTab === 'shoutbox' ? (
              <div className="flex flex-1 flex-col p-4">
                {/* Chat Feed */}
                <div className="mb-4 flex max-h-80 flex-1 flex-col gap-2.5 overflow-y-auto pr-1">
                  {messages.length === 0 ? (
                    <p className="py-8 text-center text-xs text-emerald-200/60">
                      এখনো কোনো বার্তা নেই। প্রথম বার্তাটি আপনিই পাঠান!
                    </p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                          m.is_rj
                            ? 'border-emerald-400/35 bg-emerald-500/15'
                            : 'border-white/10 bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-white">{m.sender_name}</span>
                            {m.is_rj && (
                              <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                <ShieldCheck className="h-3 w-3" /> RJ
                              </span>
                            )}
                            {m.is_pinned && <Pin className="h-3 w-3 text-amber-400" />}
                          </div>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
                          {m.message}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Chat Input Form */}
                <form onSubmit={handleSendShout} className="flex flex-col gap-2">
                  <input
                    type="text"
                    placeholder="আপনার নাম (যেমন: তন্ময়)"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    maxLength={60}
                    className="rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-emerald-400 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="আপনার বার্তা লিখুন..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      maxLength={500}
                      required
                      className="flex-1 rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-emerald-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sendingChat}
                      className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                      style={{ backgroundColor: accentColor }}
                    >
                      <Send className="h-4 w-4" />
                      <span>পাঠান</span>
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="flex flex-1 flex-col p-4">
                <form onSubmit={handleSendRequest} className="mb-4 flex flex-col gap-2">
                  <input
                    type="text"
                    placeholder="আপনার নাম"
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    maxLength={60}
                    required
                    className="rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="গানের নাম *"
                    value={reqSong}
                    onChange={(e) => setReqSong(e.target.value)}
                    maxLength={150}
                    required
                    className="rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="শিল্পীর নাম (ঐচ্ছিক)"
                    value={reqArtist}
                    onChange={(e) => setReqArtist(e.target.value)}
                    maxLength={120}
                    className="rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-amber-400 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="কারো জন্য উৎসর্গ / নোট (ঐচ্ছিক)"
                    value={reqNote}
                    onChange={(e) => setReqNote(e.target.value)}
                    maxLength={300}
                    className="rounded-xl border border-emerald-400/20 bg-black/30 px-3.5 py-2 text-sm text-white placeholder:text-emerald-200/40 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sendingReq}
                    className="mt-1 rounded-xl py-2.5 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                    style={{ backgroundColor: primaryColor }}
                  >
                    🎵 গানের অনুরোধ পাঠান
                  </button>
                </form>

                {/* Recent Requests */}
                <div className="flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
                  {requests.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm text-white">{r.song_title}</strong>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            r.status === 'playing'
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : r.status === 'played'
                                ? 'bg-slate-500/30 text-slate-300'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-emerald-200/75">
                        {r.artist_name ? `${r.artist_name} • ` : ''}অনুরোধে: {r.requester_name}
                      </p>
                      {r.dedication_note && (
                        <p className="mt-1 italic text-amber-200/80">“{r.dedication_note}”</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <footer className="pb-4 text-center text-xs text-emerald-200/60">
          <p>
            &copy; 2026 <strong className="text-emerald-100">{settings.station_name}</strong> (
            {settings.station_name_en}) • {settings.location}
          </p>
          <p className="mt-1">
            Powered by <strong className="text-amber-300">{SUITE_NAME}</strong> — Hybrid Live
            Icecast + 24/7 Cloud AutoDJ
          </p>
        </footer>
      </div>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className="fixed right-4 bottom-4 z-50 rounded-xl border border-emerald-400/30 bg-emerald-950/95 px-4 py-3 text-sm font-medium text-emerald-100 shadow-2xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
