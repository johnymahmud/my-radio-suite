import { NextRequest, NextResponse } from 'next/server';
import { createR2PresignedUploadUrl, isR2Configured } from '@/lib/r2';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/aac',
  'audio/ogg',
  'audio/wav',
  'audio/x-m4a',
  'audio/webm',
  'video/webm',
]);

export async function POST(request: NextRequest) {
  if (!isR2Configured()) {
    return NextResponse.json(
      { error: 'Cloudflare R2 is not configured yet. Add R2_* keys to studio-web/.env.local.' },
      { status: 503 }
    );
  }

  // Verify authenticated RJ Admin via Supabase Auth when Supabase is configured
  if (isSupabaseServerConfigured()) {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = (await supabase?.auth.getUser()) ?? { data: { user: null } };

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized: RJ login required.' }, { status: 401 });
    }
  }

  try {
    const body = await request.json();
    const filename = String(body?.filename || '').trim();
    const contentType = String(body?.contentType || 'audio/mpeg').trim().toLowerCase();

    if (!filename) {
      return NextResponse.json({ error: 'Filename is required.' }, { status: 400 });
    }

    if (!ALLOWED_AUDIO_TYPES.has(contentType)) {
      return NextResponse.json(
        { error: 'Unsupported audio file format. Please upload MP3, AAC, M4A, OGG, or WAV.' },
        { status: 400 }
      );
    }

    const signed = await createR2PresignedUploadUrl({ filename, contentType });
    return NextResponse.json(signed, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate upload URL';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
