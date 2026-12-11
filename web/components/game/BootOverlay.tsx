'use client';

import { useEffect } from 'react';

const BOOT_SESSION_KEY = 'mj_boot_shown';
const BOOT_DURATION_MS = 1600;

export function shouldPlayBoot(): boolean {
  if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return !window.sessionStorage.getItem(BOOT_SESSION_KEY);
  } catch {
    return false;
  }
}

/** The table stays paused until the animation finishes or the player skips it. */
export default function BootOverlay({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    try {
      window.sessionStorage.setItem(BOOT_SESSION_KEY, '1');
    } catch {
      // Session storage is optional.
    }
    const timer = setTimeout(onDone, BOOT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <button
      type="button"
      className="boot-overlay"
      onClick={onDone}
      data-testid="boot-overlay"
      aria-label="Skip introduction"
    >
      <span className="boot-screen" />
      <span className="boot-logo text-center">
        <span className="block font-display text-3xl text-highlight ds-text-glow-strong sm:text-5xl">
          16-BIT MAHJONG
        </span>
        <span className="mt-2 block font-sans text-xs text-muted-foreground">
          THE JADE PARLOUR AWAITS
        </span>
      </span>
    </button>
  );
}
