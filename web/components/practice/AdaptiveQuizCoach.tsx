'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { PracticeExplainResponse } from '@/app/api/practice-explain/route';

interface AdaptiveQuizCoachProps {
  quizType: 'tile-quiz' | 'scoring-quiz' | 'hand-recognition';
  prompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  staticExplanation: string;
}

export default function AdaptiveQuizCoach({
  quizType,
  prompt,
  selectedAnswer,
  correctAnswer,
  staticExplanation,
}: AdaptiveQuizCoachProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PracticeExplainResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAsk = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/practice-explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quizType,
          prompt,
          selectedAnswer,
          correctAnswer,
          staticExplanation,
        }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? 'Could not load extra explanation right now.');
        return;
      }
      const data = (await res.json()) as PracticeExplainResponse;
      setResult(data);
    } catch {
      setError('Offline — use the explanation above for this question.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-3 border-t border-border/20 pt-2.5" data-testid="adaptive-quiz-coach">
      {!result ? (
        <button
          type="button"
          onClick={() => void handleAsk()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-md border border-highlight/35 bg-highlight/10 px-3 py-1.5 font-sans text-xs font-medium text-highlight transition-colors hover:bg-highlight/20 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {loading ? 'Thinking…' : 'Explain why my answer missed'}
        </button>
      ) : (
        <div className="space-y-1.5 rounded-lg border border-highlight/25 bg-surface/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-[9px] uppercase tracking-wider text-highlight">
              Adaptive Tutor
            </span>
            <span className="font-sans text-[10px] text-muted-foreground">
              {result.source === 'gemini' ? 'Gemini' : 'Offline tip'}
            </span>
          </div>
          <p className="font-sans text-xs leading-relaxed text-foreground">
            {result.explanation}
          </p>
          <p className="font-sans text-xs text-info">
            Memory hook: {result.memoryHook}
          </p>
        </div>
      )}
      {error && (
        <p className="mt-1.5 font-sans text-xs text-accent" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
