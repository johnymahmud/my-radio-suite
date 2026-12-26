'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveCurrentAutoDjTrack } from '@/lib/autodj-clock';
import type {
  ActiveAutoDjSelection,
  AutoDjSchedule,
  AutoDjTrack,
  BroadcastMode,
  IcecastTelemetry,
  StationSettings,
} from '@/types/radio';

const INITIAL_TELEMETRY: IcecastTelemetry = {
  serverOnline: false,
  isLiveOnAir: false,
  title: '',
  listeners: 0,
  peakListeners: 0,
  bitrate: '--',
  audioInfo: 'Waiting for source stream',
  serverId: 'My Radio Suite Broadcast Engine',
  location: 'Dhaka, Bangladesh',
  streamStartIso: null,
};

export interface UseHybridRadioReturn {
  mode: BroadcastMode;
  telemetry: IcecastTelemetry;
  activeAutoDj: ActiveAutoDjSelection | null;
  nowPlayingTitle: string;
  nowPlayingSubtitle: string;
  isPlaying: boolean;
  isBuffering: boolean;
  volume: number;
  isMuted: boolean;
  errorMsg: string | null;
  togglePlay: () => void;
  reload: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
}

/**
 * Smart Hybrid Radio Player Hook:
 * - Polls Live Docker Icecast via `/api/icecast-status` every 3.5s
 * - LIVE_ON_AIR: Streams direct Icecast `/live` audio when Mixxx/BUTT is broadcasting
 * - CLOUD_AUTODJ: Automatically fails over to Cloudflare R2 24/7 Cloud AutoDJ
 *   using Virtual Live Clock synchronization whenever local PC/Docker/Mixxx is offline!
 * - Auto-returns to LIVE_ON_AIR as soon as Mixxx reconnects.
 */
export function useHybridRadio(
  settings: StationSettings,
  tracks: AutoDjTrack[],
  schedules: AutoDjSchedule[]
): UseHybridRadioReturn {
  const [telemetry, setTelemetry] = useState<IcecastTelemetry>(INITIAL_TELEMETRY);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const wantPlayingRef = useRef(false);
  const activeSourceKeyRef = useRef<string>('');
  const pendingSeekRef = useRef<number | null>(null);

  // Resolve current AutoDJ track via Virtual Live Clock
  const activeAutoDj = useMemo(() => {
    if (!settings.autodj_enabled) return null;
    return resolveCurrentAutoDjTrack(tracks, schedules, settings.timezone, new Date(clockTick));
  }, [settings.autodj_enabled, settings.timezone, tracks, schedules, clockTick]);

  // Determine active broadcast mode (Live always takes priority over Cloud AutoDJ)
  const mode: BroadcastMode = telemetry.isLiveOnAir
    ? 'LIVE_ON_AIR'
    : activeAutoDj
      ? 'CLOUD_AUTODJ'
      : 'OFFLINE';

  // Poll Icecast status via Next.js server proxy (zero CORS issues)
  const pollTelemetry = useCallback(async () => {
    try {
      const encoded = encodeURIComponent(settings.live_status_url || 'http://localhost:8000/status-json.xsl');
      const res = await fetch(`/api/icecast-status?url=${encoded}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data: IcecastTelemetry = await res.json();
      setTelemetry(data);
    } catch {
      setTelemetry((prev) => ({ ...prev, serverOnline: false, isLiveOnAir: false }));
    }
  }, [settings.live_status_url]);

  useEffect(() => {
    pollTelemetry();
    const timer = setInterval(pollTelemetry, 3500);
    return () => clearInterval(timer);
  }, [pollTelemetry]);

  // Advance Virtual Live Clock every 10s so AutoDJ metadata & schedule stay synced even when idle
  useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  // Start playing the currently active source (Live or Cloud AutoDJ)
  const connectCurrentSource = useCallback(
    (forceReconnect = false) => {
      const audio = audioRef.current;
      if (!audio) return;

      setErrorMsg(null);

      if (mode === 'LIVE_ON_AIR') {
        const sourceKey = `LIVE:${settings.live_stream_url}`;
        if (!forceReconnect && activeSourceKeyRef.current === sourceKey && !audio.paused) {
          return;
        }
        activeSourceKeyRef.current = sourceKey;
        pendingSeekRef.current = null;
        setIsBuffering(true);

        const sep = settings.live_stream_url.includes('?') ? '&' : '?';
        audio.src = `${settings.live_stream_url}${sep}t=${Date.now()}`;
        audio.load();
        audio.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg('লাইভ স্ট্রিম চালু করতে আবার Play চাপুন।');
        });
        return;
      }

      if (mode === 'CLOUD_AUTODJ' && activeAutoDj) {
        const freshSelection =
          resolveCurrentAutoDjTrack(tracks, schedules, settings.timezone, new Date()) || activeAutoDj;
        const sourceKey = `AUTODJ:${freshSelection.track.id}`;
        if (!forceReconnect && activeSourceKeyRef.current === sourceKey && !audio.paused) {
          return;
        }
        activeSourceKeyRef.current = sourceKey;
        pendingSeekRef.current = freshSelection.offsetSeconds;
        setIsBuffering(true);

        audio.src = freshSelection.track.public_url;
        audio.load();
        audio.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg('AutoDJ অডিও চালু করতে আবার Play চাপুন।');
        });
        return;
      }

      // Offline
      audio.pause();
      audio.src = '';
      activeSourceKeyRef.current = '';
      setIsPlaying(false);
      setIsBuffering(false);
      wantPlayingRef.current = false;
      setErrorMsg('এই মুহূর্তে কোনো লাইভ শো বা AutoDJ ট্র্যাক চালু নেই।');
    },
    [mode, settings.live_stream_url, settings.timezone, activeAutoDj, tracks, schedules]
  );

  // Initialize single native HTML5 Audio instance
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    audio.volume = 0.85;
    audioRef.current = audio;

    const onLoadedMetadata = () => {
      if (pendingSeekRef.current !== null && isFinite(audio.duration) && audio.duration > 2) {
        const target = Math.min(pendingSeekRef.current, Math.max(0, audio.duration - 2));
        audio.currentTime = target;
        pendingSeekRef.current = null;
      }
    };

    const onPlaying = () => {
      setIsPlaying(true);
      setIsBuffering(false);
      setErrorMsg(null);
    };

    const onWaiting = () => {
      if (wantPlayingRef.current) setIsBuffering(true);
    };

    const onPause = () => {
      setIsPlaying(false);
      setIsBuffering(false);
    };

    const onEnded = () => {
      // Advance immediately to next track in Virtual Live Clock when an AutoDJ file finishes
      setClockTick(Date.now());
      activeSourceKeyRef.current = '';
    };

    const onError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      if (wantPlayingRef.current) {
        // Trigger immediate status re-check so failover happens fast if Docker just went offline
        pollTelemetry();
        setClockTick(Date.now());
      }
    };

    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.src = '';
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [pollTelemetry]);

  // Seamless Live <-> Cloud AutoDJ handoff when listener is actively listening
  useEffect(() => {
    if (!wantPlayingRef.current) return;
    connectCurrentSource(false);
  }, [mode, activeAutoDj?.track.id, connectCurrentSource]);

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (wantPlayingRef.current || isPlaying || isBuffering) {
      wantPlayingRef.current = false;
      activeSourceKeyRef.current = '';
      audio.pause();
      audio.src = '';
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      wantPlayingRef.current = true;
      connectCurrentSource(true);
    }
  }, [isPlaying, isBuffering, connectCurrentSource]);

  const reload = useCallback(() => {
    wantPlayingRef.current = true;
    setClockTick(Date.now());
    connectCurrentSource(true);
  }, [connectCurrentSource]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
      audioRef.current.muted = clamped === 0;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.muted = next;
      }
      return next;
    });
  }, []);

  const nowPlayingTitle =
    mode === 'LIVE_ON_AIR'
      ? telemetry.title || `${settings.station_name} লাইভ সম্প্রচার`
      : mode === 'CLOUD_AUTODJ' && activeAutoDj
        ? activeAutoDj.track.title
        : `${settings.station_name} স্টুডিও নীরব`;

  const nowPlayingSubtitle =
    mode === 'LIVE_ON_AIR'
      ? 'সরাসরি লাইভ স্টুডিও সম্প্রচার (Mixxx / BUTT)'
      : mode === 'CLOUD_AUTODJ' && activeAutoDj
        ? activeAutoDj.source === 'scheduled_show'
          ? `নির্ধারিত অনুষ্ঠান: ${activeAutoDj.scheduleTitle} • ${activeAutoDj.track.artist}`
          : `২৪/৭ ক্লাউড AutoDJ • ${activeAutoDj.track.artist}`
        : 'RJ কানেক্ট করলে বা AutoDJ ট্র্যাক আপলোড করলে সম্প্রচার শুরু হবে';

  return {
    mode,
    telemetry,
    activeAutoDj,
    nowPlayingTitle,
    nowPlayingSubtitle,
    isPlaying,
    isBuffering,
    volume,
    isMuted,
    errorMsg,
    togglePlay,
    reload,
    setVolume,
    toggleMute,
  };
}
