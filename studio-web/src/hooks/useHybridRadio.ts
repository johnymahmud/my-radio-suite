'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { resolveAutoDjState } from '@/lib/autodj-clock';
import type {
  ActiveAutoDjSelection,
  AutoDjSchedule,
  AutoDjTrack,
  BroadcastMode,
  IcecastTelemetry,
  StationSettings,
  UpNextSelection,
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
  upNextAutoDj: UpNextSelection | null;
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

  // Resolve current & up-next AutoDJ tracks every second
  const autoDjState = useMemo(() => {
    if (!settings.autodj_enabled) {
      return { current: null, upNext: null };
    }
    return resolveAutoDjState(tracks, schedules, settings, new Date(clockTick));
  }, [settings, tracks, schedules, clockTick]);

  const activeAutoDj = autoDjState.current;
  const upNextAutoDj = autoDjState.upNext;

  // Determine active broadcast mode (Live Mixxx/BUTT always overrides Cloud AutoDJ)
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

  // Smooth 1-second Virtual Live Clock tick for live progress bar & instant track handoff
  useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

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
        const fresh = resolveAutoDjState(tracks, schedules, settings, new Date()).current || activeAutoDj;
        const sourceKey = fresh.playSessionKey;
        if (!forceReconnect && activeSourceKeyRef.current === sourceKey && !audio.paused) {
          return;
        }
        activeSourceKeyRef.current = sourceKey;
        pendingSeekRef.current = fresh.offsetSeconds;
        setIsBuffering(true);

        audio.src = fresh.track.public_url;
        audio.load();
        audio.play().catch(() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg('AutoDJ অডিও চালু করতে আবার Play চাপুন।');
        });
        return;
      }

      audio.pause();
      audio.src = '';
      activeSourceKeyRef.current = '';
      setIsPlaying(false);
      setIsBuffering(false);
      wantPlayingRef.current = false;
      setErrorMsg('এই মুহূর্তে কোনো লাইভ শো বা AutoDJ ট্র্যাক চালু নেই।');
    },
    [mode, settings, activeAutoDj, tracks, schedules]
  );

  // Initialize single native HTML5 Audio element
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
      setClockTick(Date.now());
      activeSourceKeyRef.current = '';
    };

    const onError = () => {
      setIsBuffering(false);
      setIsPlaying(false);
      if (wantPlayingRef.current) {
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

  // Seamless Live <-> Cloud AutoDJ and RJ Manual Play Now / Skip handoff
  useEffect(() => {
    if (!wantPlayingRef.current) return;
    connectCurrentSource(false);
  }, [mode, activeAutoDj?.playSessionKey, connectCurrentSource]);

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
        ? activeAutoDj.source === 'manual_override'
          ? `RJ স্টুডিও সিলেকশন • ${activeAutoDj.track.artist}`
          : activeAutoDj.source === 'scheduled_show'
            ? `নির্ধারিত অনুষ্ঠান: ${activeAutoDj.scheduleTitle} • ${activeAutoDj.track.artist}`
            : `২৪/৭ ক্লাউড AutoDJ • ${activeAutoDj.track.artist}`
        : 'RJ কানেক্ট করলে বা AutoDJ ট্র্যাক আপলোড করলে সম্প্রচার শুরু হবে';

  return {
    mode,
    telemetry,
    activeAutoDj,
    upNextAutoDj,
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
