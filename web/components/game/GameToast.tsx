'use client';

import { useState, useEffect } from 'react';

interface GameToastProps {
  message: string | null;
  /** Increments for every game action, even when consecutive messages match. */
  eventId: number;
  /** Compact tables pin the latest discard beside the turn indicator. */
  shownInBanner?: boolean;
}

/**
 * A brief visual toast plus a persistent live region for opponent actions.
 * Appears at the top of the game board.
 */
export default function GameToast({ message, eventId, shownInBanner }: GameToastProps) {
  const [dismissedEventId, setDismissedEventId] = useState<number | null>(null);
  const dismissed = dismissedEventId === eventId;

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setDismissedEventId(eventId), 2000);
    return () => clearTimeout(timer);
  }, [eventId, message]);

  return (
    <>
      <div
        className="sr-only"
        data-testid="game-action-announcement"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {message && <span key={eventId}>{message}</span>}
      </div>
      {message && !dismissed && (
        <div
          key={eventId}
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-30 pointer-events-none ${shownInBanner ? 'hidden roomy:block' : ''}`}
          aria-hidden="true"
        >
          <div className="max-w-md rounded-xl border border-white/15 bg-background/85 px-4 py-2.5 shadow-ds-md backdrop-blur-md animate-fade-in">
            <span className="font-sans text-sm text-foreground">
              {message}
            </span>
          </div>
        </div>
      )}
    </>
  );
}
