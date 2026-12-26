import type {
  ActiveAutoDjSelection,
  AutoDjSchedule,
  AutoDjTrack,
  ResolvedAutoDjState,
  StationSettings,
  UpNextSelection,
} from '@/types/radio';

function timeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':').map((n) => parseInt(n, 10) || 0);
  const [hours = 0, minutes = 0, seconds = 0] = parts;
  return hours * 3600 + minutes * 60 + seconds;
}

function getStationLocalClock(now: Date, timeZone: string): {
  dateStr: string;
  dayOfWeek: number;
  secondsSinceMidnight: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });

    const parts = formatter.formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';

    const year = get('year');
    const month = get('month');
    const day = get('day');
    const weekdayStr = get('weekday');
    const hour = parseInt(get('hour'), 10) % 24;
    const minute = parseInt(get('minute'), 10) || 0;
    const second = parseInt(get('second'), 10) || 0;

    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };

    return {
      dateStr: `${year}-${month}-${day}`,
      dayOfWeek: weekdayMap[weekdayStr] ?? now.getDay(),
      secondsSinceMidnight: hour * 3600 + minute * 60 + second,
    };
  } catch {
    return {
      dateStr: now.toISOString().slice(0, 10),
      dayOfWeek: now.getDay(),
      secondsSinceMidnight: now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds(),
    };
  }
}

function buildSelection(
  track: AutoDjTrack,
  offsetSeconds: number,
  source: ActiveAutoDjSelection['source'],
  playSessionKey: string,
  scheduleTitle?: string
): ActiveAutoDjSelection {
  const safeOffset = Math.max(0, Math.min(offsetSeconds, Math.max(0, track.duration_seconds - 1)));
  const remaining = Math.max(0, track.duration_seconds - safeOffset);
  const progress =
    track.duration_seconds > 0
      ? Math.min(100, Math.max(0, (safeOffset / track.duration_seconds) * 100))
      : 0;

  return {
    track,
    offsetSeconds: safeOffset,
    remainingSeconds: remaining,
    progressPercent: progress,
    source,
    scheduleTitle,
    playSessionKey,
  };
}

function getNextLoopTrack(activeTracks: AutoDjTrack[], currentTrackId: string): UpNextSelection | null {
  if (activeTracks.length === 0) return null;
  const idx = activeTracks.findIndex((t) => t.id === currentTrackId);
  const nextTrack = idx >= 0 ? activeTracks[(idx + 1) % activeTracks.length] : activeTracks[0];
  return { track: nextTrack, source: 'playlist_loop' };
}

/**
 * Full 24/7 Cloud AutoDJ State Resolver (Virtual Live Clock + RJ Manual Console Controls).
 * Priority order:
 *   1. RJ Manual Override (`manual_track_id` + `manual_started_at`) & chained `next_track_id`
 *   2. Time-based Scheduled Show (`autodj_schedules`)
 *   3. Deterministic 24/7 Virtual Live Clock across active playlist loop
 */
export function resolveAutoDjState(
  tracks: AutoDjTrack[],
  schedules: AutoDjSchedule[],
  settings: Pick<StationSettings, 'timezone' | 'manual_track_id' | 'manual_started_at' | 'next_track_id'>,
  now: Date = new Date()
): ResolvedAutoDjState {
  const activeTracks = tracks
    .filter((t) => t.is_active && t.duration_seconds > 0 && t.public_url)
    .sort((a, b) => a.sort_order - b.sort_order);

  const validTracksMap = new Map(tracks.filter((t) => t.duration_seconds > 0 && t.public_url).map((t) => [t.id, t]));
  const queuedTrack = settings.next_track_id ? validTracksMap.get(settings.next_track_id) ?? null : null;

  // 1. Priority 1: RJ Manual Play Now / Skip / Queued Next chain
  if (settings.manual_track_id && settings.manual_started_at) {
    const manualTrack = validTracksMap.get(settings.manual_track_id);
    const startedMs = new Date(settings.manual_started_at).getTime();

    if (manualTrack && !Number.isNaN(startedMs)) {
      const elapsed = Math.floor((now.getTime() - startedMs) / 1000);

      if (elapsed >= 0 && elapsed < manualTrack.duration_seconds) {
        const upNext: UpNextSelection | null = queuedTrack
          ? { track: queuedTrack, source: 'manual_queue' }
          : getNextLoopTrack(activeTracks, manualTrack.id);

        return {
          current: buildSelection(
            manualTrack,
            elapsed,
            'manual_override',
            `MANUAL:${manualTrack.id}:${settings.manual_started_at}`,
            'RJ Studio Console'
          ),
          upNext,
        };
      }

      // Seamlessly chain into the RJ's manually queued Up Next track once manualTrack finishes
      if (queuedTrack && elapsed >= manualTrack.duration_seconds) {
        const queuedElapsed = elapsed - manualTrack.duration_seconds;
        if (queuedElapsed >= 0 && queuedElapsed < queuedTrack.duration_seconds) {
          return {
            current: buildSelection(
              queuedTrack,
              queuedElapsed,
              'manual_override',
              `QUEUED:${queuedTrack.id}:${settings.manual_started_at}`,
              'RJ Up Next Queue'
            ),
            upNext: getNextLoopTrack(activeTracks, queuedTrack.id),
          };
        }
      }
    }
  }

  if (activeTracks.length === 0) {
    return { current: null, upNext: null };
  }

  // 2. Priority 2: Scheduled Pre-Recorded Show / Podcast
  const activeSchedules = schedules.filter((s) => s.is_active);
  if (activeSchedules.length > 0) {
    const { dateStr, dayOfWeek, secondsSinceMidnight } = getStationLocalClock(
      now,
      settings.timezone || 'Asia/Dhaka'
    );

    for (const sched of activeSchedules) {
      const matchesDate = sched.scheduled_date ? sched.scheduled_date === dateStr : false;
      const matchesWeekday = sched.day_of_week !== null ? sched.day_of_week === dayOfWeek : false;

      if (!matchesDate && !matchesWeekday) continue;

      const startSec = timeToSeconds(sched.start_time);
      const endSec = timeToSeconds(sched.end_time);

      if (secondsSinceMidnight >= startSec && secondsSinceMidnight < endSec) {
        const track = validTracksMap.get(sched.track_id);
        if (track) {
          const elapsed = secondsSinceMidnight - startSec;
          return {
            current: buildSelection(
              track,
              elapsed % track.duration_seconds,
              'scheduled_show',
              `SCHED:${sched.id}:${track.id}`,
              sched.title
            ),
            upNext: queuedTrack
              ? { track: queuedTrack, source: 'manual_queue' }
              : getNextLoopTrack(activeTracks, track.id),
          };
        }
      }
    }
  }

  // 3. Priority 3: Default 24/7 Virtual Live Clock across active playlist loop
  const totalDuration = activeTracks.reduce((sum, t) => sum + t.duration_seconds, 0);
  if (totalDuration <= 0) return { current: null, upNext: null };

  const epochSeconds = Math.floor(now.getTime() / 1000);
  let cyclePos = epochSeconds % totalDuration;

  for (let i = 0; i < activeTracks.length; i++) {
    const track = activeTracks[i];
    if (cyclePos < track.duration_seconds) {
      const nextTrack = queuedTrack
        ? ({ track: queuedTrack, source: 'manual_queue' } as const)
        : ({ track: activeTracks[(i + 1) % activeTracks.length], source: 'playlist_loop' } as const);

      return {
        current: buildSelection(track, cyclePos, 'playlist_loop', `LOOP:${track.id}`),
        upNext: nextTrack,
      };
    }
    cyclePos -= track.duration_seconds;
  }

  return {
    current: buildSelection(activeTracks[0], 0, 'playlist_loop', `LOOP:${activeTracks[0].id}`),
    upNext: activeTracks.length > 1 ? { track: activeTracks[1], source: 'playlist_loop' } : null,
  };
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}
