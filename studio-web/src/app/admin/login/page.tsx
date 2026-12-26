'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Radio } from 'lucide-react';
import { SUITE_NAME } from '@/lib/defaults';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const configured = isSupabaseConfigured();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      router.push('/admin');
      return;
    }

    const { error: authErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authErr) {
      setError(authErr.message);
      setLoading(false);
      return;
    }

    router.push('/admin');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-7 text-white shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-amber-500 shadow-lg">
            <Radio className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-bold">{SUITE_NAME}</h1>
          <p className="mt-1 text-xs text-slate-400">RJ Broadcaster Studio Login</p>
        </div>

        {!configured ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center text-xs text-amber-200">
            <p className="font-bold">Supabase এখনো কনফিগার করা হয়নি।</p>
            <p className="mt-1">প্রিভিউ মোডে সরাসরি RJ Studio দেখতে নিচে ক্লিক করুন।</p>
            <Link
              href="/admin"
              className="mt-3 inline-block rounded-lg bg-amber-500 px-4 py-2 font-bold text-slate-950"
            >
              Open Studio Preview
            </Link>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">RJ Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="rj@yourdomain.com"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? 'লগইন হচ্ছে...' : 'Unlock RJ Studio'}</span>
            </button>
          </form>
        )}

        <div className="mt-5 text-center">
          <Link href="/" className="text-xs text-slate-400 hover:text-emerald-300">
            ← লিসেনার পেজে ফিরে যান
          </Link>
        </div>
      </div>
    </div>
  );
}
