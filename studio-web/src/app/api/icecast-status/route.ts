import { NextRequest, NextResponse } from 'next/server';
import type { IcecastTelemetry } from '@/types/radio';

const OFFLINE_TELEMETRY: IcecastTelemetry = {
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

function isAllowedStatusUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const queryUrl = request.nextUrl.searchParams.get('url');
  const statusUrl =
    queryUrl ||
    process.env.NEXT_PUBLIC_DEFAULT_LIVE_STATUS_URL ||
    'http://localhost:8000/status-json.xsl';

  if (!isAllowedStatusUrl(statusUrl)) {
    return NextResponse.json(OFFLINE_TELEMETRY, { status: 200 });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    const res = await fetch(`${statusUrl}${statusUrl.includes('?') ? '&' : '?'}_t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      return NextResponse.json(OFFLINE_TELEMETRY, { status: 200 });
    }

    const data = await res.json();
    const icestats = data?.icestats;

    if (!icestats) {
      return NextResponse.json(OFFLINE_TELEMETRY, { status: 200 });
    }

    let sources = icestats.source;
    if (sources && !Array.isArray(sources)) {
      sources = [sources];
    }

    const liveSource = Array.isArray(sources)
      ? sources.find((s: Record<string, unknown>) => {
          const mount = String(s.mount || '');
          const listenurl = String(s.listenurl || '');
          return mount === '/live' || mount.endsWith('/live') || listenurl.endsWith('/live');
        }) || sources[0]
      : null;

    if (!liveSource) {
      return NextResponse.json<IcecastTelemetry>(
        {
          ...OFFLINE_TELEMETRY,
          serverOnline: true,
          serverId: String(icestats.server_id || 'My Radio Suite Broadcast Engine'),
          location: String(icestats.location || 'Dhaka, Bangladesh'),
        },
        { status: 200 }
      );
    }

    let title = '';
    if (liveSource.artist && liveSource.title) {
      title = `${liveSource.artist} - ${liveSource.title}`;
    } else if (liveSource.title) {
      title = String(liveSource.title);
    } else if (liveSource.server_name) {
      title = String(liveSource.server_name);
    }
    title = title.replace(/^[\s\-_~:|]+/, '').trim() || 'Live Studio Broadcast';

    const bitrateNum = liveSource.bitrate || (liveSource.audio_bitrate ? Math.round(liveSource.audio_bitrate / 1000) : 192);

    const payload: IcecastTelemetry = {
      serverOnline: true,
      isLiveOnAir: true,
      title,
      listeners: parseInt(String(liveSource.listeners ?? 0), 10) || 0,
      peakListeners: parseInt(String(liveSource.listener_peak ?? 0), 10) || 0,
      bitrate: `${bitrateNum} kbps`,
      audioInfo: String(liveSource.audio_info || `${bitrateNum} kbps MP3`),
      serverId: String(icestats.server_id || 'My Radio Suite Broadcast Engine'),
      location: String(icestats.location || 'Dhaka, Bangladesh'),
      streamStartIso: liveSource.stream_start_iso8601 || liveSource.stream_start || null,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch {
    return NextResponse.json(OFFLINE_TELEMETRY, { status: 200 });
  }
}
