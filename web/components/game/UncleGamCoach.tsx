'use client';

import { useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import type { HandReviewSummary } from '@/engine/reviewAnalyzer';
import type { CoachResponse } from '@/app/api/coach/route';

interface PostHandProps {
  mode: 'post-hand';
  summary: HandReviewSummary;
}

export interface LiveTipCoachContext {
  tutorMessage: string;
  adviceType: 'discard' | 'claim' | 'general';
  handTiles: string[];
  exposedMelds?: string[];
  seatWind?: string;
  prevailingWind?: string;
  recentDiscards?: string[];
  projectedFaan?: number;
}

interface LiveTipProps {
  mode: 'live-tip';
  context: LiveTipCoachContext;
}

type UncleGamCoachProps = PostHandProps | LiveTipProps;

export default function UncleGamCoach(props: UncleGamCoachProps) {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<CoachResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState('');

  const requestCoaching = async (customQuestion?: string) => {
    setLoading(true);
    setError(null);
    try {
      const payload = props.mode === 'post-hand'
        ? { mode: 'post-hand', summary: props.summary, question: customQuestion || undefined }
        : { mode: 'live-tip', ...props.context, question: customQuestion || undefined };

      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Uncle Gam is away from the table right now.');
        return;
      }

      const data = (await res.json()) as CoachResponse;
      setResponse(data);
    } catch {
      setError('Could not reach Uncle Gam right now — your deterministic hand notes above still apply.');
    } finally {
      setLoading(false);
    }
  };

  if (props.mode === 'live-tip') {
    return (
      <div className={response || error ? 'col-span-full' : 'col-start-2 row-start-1'} data-testid="uncle-gam-live-coach">
        {!response ? (
          <button
            type="button"
            onClick={() => void requestCoaching()}
            disabled={loading}
            className="inline-flex min-h-9 roomy:min-h-7 items-center gap-1.5 rounded-md border border-highlight/30 bg-highlight/10 px-2 py-1 font-sans text-xs font-medium text-highlight transition-colors hover:bg-highlight/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight disabled:opacity-60"
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            {loading ? 'Asking Uncle Gam…' : 'Ask Uncle Gam why'}
          </button>
        ) : (
          <div className="rounded-lg border border-highlight/25 bg-surface/70 p-2.5 text-left">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-[9px] uppercase tracking-wider text-highlight">
                Uncle Gam · {response.headline}
              </span>
              <span className="font-sans text-[10px] text-muted-foreground">
                {response.source === 'gemini' ? 'AI Coach' : 'Offline notes'}
              </span>
            </div>
            <p className="mt-1 font-sans text-xs leading-relaxed text-foreground/95">
              {response.explanation}
            </p>
            <p className="mt-1 font-sans text-[11px] text-info">
              Tip: {response.nextTip}
            </p>
          </div>
        )}
        {error && (
          <p className="mt-1 font-sans text-[11px] text-accent" role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div
      className="mt-3 rounded-lg border border-highlight/30 bg-surface/60 p-3"
      data-testid="uncle-gam-post-hand-coach"
    >
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <CharacterPortrait character="gam" emotion={response ? 'smug' : 'idle'} size="sm" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-[10px] uppercase tracking-wider text-highlight">
              Uncle Gam&apos;s Breakdown
            </p>
            {response && (
              <span className="rounded-full border border-border/40 bg-elevated px-2 py-0.5 font-sans text-[10px] text-muted-foreground">
                {response.source === 'gemini' ? 'Gemini Coach' : 'Offline Mentor'}
              </span>
            )}
          </div>
          {!response && (
            <p className="mt-0.5 font-sans text-xs text-muted-foreground">
              Want a plain-English breakdown of how this hand played out?
            </p>
          )}
        </div>
      </div>

      {!response && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void requestCoaching()}
            disabled={loading}
            className="ds-btn-accent inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 font-sans text-xs font-medium"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden />
            {loading ? 'Analyzing hand…' : 'Ask Uncle Gam'}
          </button>
        </div>
      )}

      {response && (
        <div className="mt-2.5 space-y-1.5 border-t border-border/20 pt-2.5">
          <p className="font-sans text-xs font-semibold text-foreground md:text-sm">
            {response.headline}
          </p>
          <p className="font-sans text-xs leading-relaxed text-foreground/90 md:text-sm">
            {response.explanation}
          </p>
          <p className="font-sans text-xs text-info">
            Next hand: {response.nextTip}
          </p>
        </div>
      )}

      <form
        className="mt-2.5 flex gap-2"
        onSubmit={e => {
          e.preventDefault();
          if (!question.trim() || loading) return;
          void requestCoaching(question.trim());
          setQuestion('');
        }}
      >
        <label htmlFor="uncle-gam-question" className="sr-only">
          Ask Uncle Gam a follow-up question
        </label>
        <input
          id="uncle-gam-question"
          type="text"
          value={question}
          onChange={e => setQuestion(e.target.value)}
          placeholder="Ask about a discard, fan count, or claim…"
          maxLength={240}
          className="min-w-0 flex-1 rounded-md border border-border/40 bg-background/80 px-2.5 py-1.5 font-sans text-xs text-foreground placeholder:text-muted-foreground focus:border-highlight focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          aria-label="Send question to Uncle Gam"
          className="inline-flex items-center gap-1 rounded-md border border-border/40 bg-elevated px-2.5 py-1.5 font-sans text-xs text-foreground transition-colors hover:border-highlight/50 disabled:opacity-50"
        >
          <Send className="h-3.5 w-3.5" aria-hidden />
        </button>
      </form>

      {error && (
        <p className="mt-2 font-sans text-xs text-accent" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
