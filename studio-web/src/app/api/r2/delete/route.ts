import { NextRequest, NextResponse } from 'next/server';
import { deleteR2Object, isR2Configured } from '@/lib/r2';
import { getSupabaseServerClient, isSupabaseServerConfigured } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  if (!isR2Configured()) {
    return NextResponse.json({ ok: true, skipped: true }, { status: 200 });
  }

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
    const r2Key = String(body?.r2Key || '').trim();

    if (!r2Key || !r2Key.startsWith('autodj/')) {
      return NextResponse.json({ error: 'Invalid R2 object key.' }, { status: 400 });
    }

    await deleteR2Object(r2Key);
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to delete R2 object';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
