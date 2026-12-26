'use client';

import { Megaphone } from 'lucide-react';

interface ScrollingTickerProps {
  enabled: boolean;
  text: string;
  accentColor?: string;
}

export function ScrollingTicker({ enabled, text, accentColor = '#F37021' }: ScrollingTickerProps) {
  if (!enabled || !text.trim()) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative flex items-center overflow-hidden rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-500/15 via-emerald-950/70 to-amber-500/15 shadow-lg backdrop-blur-md"
    >
      <div
        className="z-10 flex shrink-0 items-center gap-1.5 px-3 py-2 text-xs font-bold tracking-wide text-white uppercase shadow"
        style={{ backgroundColor: accentColor }}
      >
        <Megaphone className="h-3.5 w-3.5" aria-hidden="true" />
        <span>ঘোষণা</span>
      </div>
      <div className="relative flex-1 overflow-hidden py-2">
        <div className="ticker-animate text-sm font-medium text-amber-100">
          {text}
        </div>
      </div>
    </div>
  );
}
