import { useEffect, useRef, type ReactNode } from 'react';

interface QuizFeedbackProps {
  correct: boolean;
  last: boolean;
  onNext: () => void;
  children: ReactNode;
}

export default function QuizFeedback({ correct, last, onNext, children }: QuizFeedbackProps) {
  const feedback = useRef<HTMLDivElement>(null);

  useEffect(() => {
    feedback.current?.focus();
  }, []);

  return (
    <div ref={feedback} tabIndex={-1} role="group" aria-labelledby="quiz-verdict" className="mt-4 scroll-mb-24 rounded-xl">
      <div className="ds-card space-y-2 p-4 text-sm leading-relaxed">
        <h2 id="quiz-verdict" className={`text-base font-semibold ${correct ? 'text-success' : 'text-highlight'}`}>
          {correct ? 'Correct!' : 'Not quite'}
        </h2>
        {children}
      </div>
      <button className="ds-btn-success mt-4 w-full py-4 text-lg" onClick={onNext}>
        {last ? 'See Results' : 'Next Question'}
      </button>
    </div>
  );
}
