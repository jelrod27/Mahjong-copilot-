import { useLayoutEffect, useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Meter } from '@/components/ui/meter';

interface PracticeHeaderProps {
  title: string;
  onBack: () => void;
  quiz?: {
    index: number;
    total: number;
    score: number;
    answered: boolean;
  };
}

function usePracticeHeading(index?: number) {
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  return heading;
}

export default function PracticeHeader({ title, onBack, quiz }: PracticeHeaderProps) {
  const heading = usePracticeHeading(quiz?.index);
  const answered = quiz ? quiz.index + Number(quiz.answered) : 0;

  return (
    <header>
      <div className="flex items-center gap-3 border-b border-border bg-elevated px-3 py-1 sm:px-5 sm:py-2">
        <button type="button" onClick={onBack} className="flex min-h-11 items-center text-info">
          <ChevronLeft size={18} aria-hidden />Back
        </button>
        <h1 ref={heading} tabIndex={-1} className="font-display text-base font-semibold focus:outline-none sm:text-xl">
          {title}
        </h1>
      </div>
      {quiz && (
        <div className="mx-auto max-w-3xl px-3 pt-2 sm:px-6 sm:pt-4">
          <div className="mb-2 flex items-baseline justify-between gap-2 text-sm tabular-nums">
            <p className="text-muted-foreground">Question {quiz.index + 1} of {quiz.total}</p>
            <p className="font-semibold">{answered ? `${quiz.score}/${answered}` : '0'} correct</p>
          </div>
          <Meter value={quiz.index + 1} max={quiz.total} tone="info" label="Quiz progress" />
        </div>
      )}
    </header>
  );
}

interface QuizResultProps {
  score: number;
  total: number;
  message: string;
  onRetry: () => void;
  onBack: () => void;
}

export function QuizResult({ score, total, message, onRetry, onBack }: QuizResultProps) {
  const heading = usePracticeHeading();

  return (
    <div className="ds-card mx-auto mt-6 w-full max-w-sm p-6 text-center">
      <h1 ref={heading} tabIndex={-1} className="font-display text-xl text-highlight focus:outline-none">
        Quiz Complete
      </h1>
      <p className="my-2 text-3xl font-bold tabular-nums">{score}/{total}</p>
      <p className="mb-6 text-muted-foreground">{message}</p>
      <button className="ds-btn-success w-full py-3 text-lg" onClick={onRetry}>
        Try Again
      </button>
      <button className="ds-btn mt-2 w-full bg-elevated py-3 text-lg" onClick={onBack}>
        Back to Practice
      </button>
    </div>
  );
}
