import type { ActiveAutoDjSelection, AutoDjSchedule, AutoDjTrack } from '@/types/radio';

/**
 * Parse "HH:MM" or "HH:MM:SS" into seconds since midnight.
 */
function timeToSeconds(timeStr: string): number {
  const parts = timeStr.split(':').map((n) => parseInt(n, 10) || 0);
  const [hours = 0, minutes = 0, seconds = 0] = parts;
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Extract local calendar parts (YYYY-MM-DD, weekday 0..6, seconds since midnight)
 * in the station's configured IANA timezone (e.g. "Asia/Dhaka").
 */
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

/**
 * Virtual Live Clock & Priority Scheduler for 24/7 Cloud AutoDJ.
 * Ensures every listener globally hears the exact same track at the exact same second
 * with $0 server-side streaming CPU cost.
 */
export function resolveCurrentAutoDjTrack(
  tracks: AutoDjTrack[],
  schedules: AutoDjSchedule[],
  timeZone = 'Asia/Dhaka',
  now: Date = new Date()
): ActiveAutoDjSelection | null {
  const activeTracks = tracks
    .filter((t) => t.is_active && t.duration_seconds > 0 && t.public_url)
    .sort((a, b) => a.sort_order - b.sort_order);

  if (activeTracks.length === 0) {
    return null;
  }

  // 1. Priority check: Is there an active scheduled pre-recorded show/podcast right now?
  const activeSchedules = schedules.filter((s) => s.is_active);
  if (activeSchedules.length > 0) {
    const { dateStr, dayOfWeek, secondsSinceMidnight } = getStationLocalClock(now, timeZone);

    for (const sched of activeSchedules) {
      const matchesDate = sched.scheduled_date ? sched.scheduled_date === dateStr : false;
      const matchesWeekday = sched.day_of_week !== null ? sched.day_of_week === dayOfWeek : false;

      if (!matchesDate && !matchesWeekday) continue;

      const startSec = timeToSeconds(sched.start_time);
      const endSec = timeToSeconds(sched.end_time);

      if (secondsSinceMidnight >= startSec && secondsSinceMidnight < endSec) {
        const track = tracks.find((t) => t.id === sched.track_id && t.public_url);
        if (track && track.duration_seconds > 0) {
          const elapsed = secondsSinceMidnight - startSec;
          return {
            track,
            offsetSeconds: elapsed % track.duration_seconds,
            source: 'scheduled_show',
            scheduleTitle: sched.title,
          };
        }
      }
    }
  }

  // 2. Default 24/7 Virtual Live Clock across the repeat-loop playlist
  const totalDuration = activeTracks.reduce((sum, t) => sum + t.duration_seconds, 0);
  if (totalDuration <= 0) return null;

  const epochSeconds = Math.floor(now.getTime() / 1000);
  let cyclePos = epochSeconds % totalDuration;

  for (const track of activeTracks) {
    if (cyclePos < track.duration_seconds) {
      return {
        track,
        offsetSeconds: cyclePos,
        source: 'playlist_loop',
      };
    }
    cyclePos -= track.duration_seconds;
  }

  return {
    track: activeTracks[0],
    offsetSeconds: 0,
    source: 'playlist_loop',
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
