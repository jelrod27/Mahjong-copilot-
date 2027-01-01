'use client';

import { useState, useCallback, useMemo } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { quizCompleted } from '@/store/actions/progressActions';
import PracticeHeader, { QuizResult } from './PracticeHeader';
import QuizFeedback from './QuizFeedback';
import AdaptiveQuizCoach from '@/components/practice/AdaptiveQuizCoach';
import { shuffle } from './shuffle';

interface ScoringQuestion {
  description: string;
  details: string[];
  options: string[];
  answer: string;
  explanation: string;
}

const SCORING_QUESTIONS: ScoringQuestion[] = [
  {
    description: 'Mixed hand with 1 dragon pung. Won by discard. Concealed. No flowers.',
    details: ['Dragon Pung: +1', 'Concealed: +1', 'No Flowers: +1'],
    options: ['1 fan', '2 fan', '3 fan', '4 fan'],
    answer: '3 fan',
    explanation: 'Dragon Pung (1) + Concealed (1) + No Flowers (1) = 3 fan.',
  },
  {
    description: 'All Pungs hand. Self-drawn. 1 flower tile matching their seat wind. Seat wind pung included.',
    details: ['All Pungs: +3', 'Self-drawn: +1', 'Seat Wind: +1', 'Seat Flower: +1'],
    options: ['4 fan', '5 fan', '6 fan', '7 fan'],
    answer: '6 fan',
    explanation: 'All Pungs (3) + Self-drawn (1) + Seat Wind (1) + Seat Flower (1) = 6 fan.',
  },
  {
    description: 'Chicken hand. Won by discard. No special patterns. No flowers.',
    details: ['No scoring elements', 'No Flowers: +1'],
    options: ['0 fan', '1 fan', '2 fan', '3 fan'],
    answer: '1 fan',
    explanation: 'The only scoring element is No Flowers (1). Total: 1 fan. Not quite a chicken hand!',
  },
  {
    description: 'Pure One Suit (all Dots). Self-drawn. Concealed. No flowers.',
    details: ['Pure One Suit: +7', 'Self-drawn: +1', 'Concealed: +1', 'No Flowers: +1'],
    options: ['7 fan', '9 fan', '10 fan (limit)', '8 fan'],
    answer: '10 fan (limit)',
    explanation: 'Pure One Suit (7) + Self-drawn (1) + Concealed (1) + No Flowers (1) = 10 fan = Limit hand!',
  },
  {
    description: 'Mixed One Suit hand (all Characters + Green Dragon pung). Won by discard. Not concealed. Holds the flower AND season matching their seat wind.',
    details: ['Mixed One Suit: +3', 'Dragon Pung: +1', 'Seat Flower: +1', 'Seat Season: +1'],
    options: ['4 fan', '5 fan', '6 fan', '7 fan'],
    answer: '6 fan',
    explanation: 'Mixed One Suit (3) + Green Dragon (1) + matching flower (1) + matching season (1) = 6 fan.',
  },
  {
    description: 'Seven Pairs hand. Self-drawn. No flowers.',
    details: ['Seven Pairs: +4', 'Self-drawn: +1', 'No Flowers: +1'],
    options: ['4 fan', '5 fan', '6 fan', '7 fan'],
    answer: '6 fan',
    explanation: 'Seven Pairs (4) + Self-drawn (1) + No Flowers (1) = 6 fan.',
  },
  {
    description: 'Hand with pungs of Red Dragon and White Dragon. Won by discard. Not concealed. No flowers.',
    details: ['Red Dragon Pung: +1', 'White Dragon Pung: +1', 'No Flowers: +1'],
    options: ['2 fan', '3 fan', '4 fan', '5 fan'],
    answer: '3 fan',
    explanation: 'Red Dragon (1) + White Dragon (1) + No Flowers (1) = 3 fan.',
  },
  {
    description: 'All Pungs hand with prevailing wind pung (East round). Won by self-draw. Holds a complete set of all 4 flowers, plus the season matching their seat.',
    details: ['All Pungs: +3', 'Prevailing Wind: +1', 'Self-drawn: +1', 'All Four Flowers: +2', 'Seat Season: +1'],
    options: ['6 fan', '7 fan', '8 fan', '9 fan'],
    answer: '8 fan',
    explanation: 'All Pungs (3) + Prevailing Wind (1) + Self-drawn (1) + All Four Flowers (2) + Seat Season (1) = 8 fan.',
  },
  {
    description: 'Mixed hand. Self-drawn. Concealed. Seat wind AND prevailing wind pung (same wind). No flowers.',
    details: ['Seat Wind: +1', 'Prevailing Wind: +1', 'Self-drawn: +1', 'Concealed: +1', 'No Flowers: +1'],
    options: ['3 fan', '4 fan', '5 fan', '6 fan'],
    answer: '5 fan',
    explanation: 'Seat Wind (1) + Prevailing Wind (1) + Self-drawn (1) + Concealed (1) + No Flowers (1) = 5 fan.',
  },
  {
    description: 'Basic hand with a seat-matching flower. No other bonuses. Not concealed.',
    details: ['Seat Flower: +1'],
    options: ['0 fan', '1 fan', '2 fan', '3 fan'],
    answer: '1 fan',
    explanation: 'The seat-matching flower gives 1 fan. This scores 16 base points, but cannot be declared at a table that requires 3 fan.',
  },
];

const QUESTIONS_PER_ROUND = 10;
const LS_KEY = '16bit-mahjong-practice';

export default function ScoringQuiz({ onBack }: { onBack: () => void }) {
  const questions = useMemo(() => shuffle(SCORING_QUESTIONS).slice(0, QUESTIONS_PER_ROUND), []);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const dispatch = useAppDispatch();

  const current = questions[index];

  const handleSelect = useCallback((answer: string) => {
    if (selected) return;
    setSelected(answer);
    if (answer === current.answer) {
      setScore(s => s + 1);
    }
  }, [selected, current]);

  const handleNext = useCallback(() => {
    if (index + 1 >= QUESTIONS_PER_ROUND) {
      try {
        const stored = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
        if (!stored['scoring-quiz'] || score > stored['scoring-quiz']) {
          stored['scoring-quiz'] = score;
          localStorage.setItem(LS_KEY, JSON.stringify(stored));
        }
      } catch { /* ignore */ }
      void dispatch(quizCompleted({ mode: 'scoring-quiz', score }));
      setFinished(true);
    } else {
      setIndex(i => i + 1);
      setSelected(null);
    }
  }, [index, score, dispatch]);

  if (finished) {
    return (
      <QuizResult
        score={score}
        total={QUESTIONS_PER_ROUND}
        message={score >= 9 ? 'Scoring expert!' : score >= 7 ? 'Solid fan counting!' : score >= 5 ? 'Getting there.' : 'Review the scoring rules!'}
        onRetry={() => { setIndex(0); setSelected(null); setScore(0); setFinished(false); }}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PracticeHeader
        title="Scoring Quiz"
        onBack={onBack}
        quiz={{ index, total: QUESTIONS_PER_ROUND, score, answered: selected !== null }}
      />
      <div className="mx-auto w-full max-w-3xl flex-1 px-2 py-4 sm:p-6">
        <div className="ds-card p-3 sm:p-5 mb-4">
          <p className="font-display text-xs text-highlight tracking-wider mb-2">HOW MANY FANS?</p>
          <p className="text-base leading-6 sm:text-lg">{current.description}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {current.options.map(option => {
            const isSelected = selected === option;
            const isCorrect = option === current.answer;
            const showResult = selected !== null;

            return (
              <button
                key={option}
                className={`w-full min-h-12 rounded-lg border-2 p-2 text-left text-base sm:p-4 sm:text-lg transition-colors
                  ${!showResult ? 'bg-elevated border-border/30 text-foreground hover:border-info/50' : ''}
                  ${showResult && isCorrect ? 'bg-success/10 border-success text-foreground' : ''}
                  ${showResult && isSelected && !isCorrect ? 'bg-accent/10 border-accent text-foreground' : ''}
                  ${showResult && !isCorrect && !isSelected ? 'bg-elevated border-border/20 text-muted-foreground' : ''}
                `}
                onClick={() => handleSelect(option)}
                disabled={selected !== null}
              >
                <div className="flex items-center justify-between">
                  <span>{option}</span>
                  {showResult && isCorrect && <span className="text-xl text-success font-bold">&#x2713;</span>}
                  {showResult && isSelected && !isCorrect && <span className="text-xl text-accent font-bold">&#x2717;</span>}
                </div>
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <QuizFeedback
            correct={selected === current.answer}
            last={index + 1 >= QUESTIONS_PER_ROUND}
            onNext={handleNext}
          >
            <ul className="text-info">
              {current.details.map(detail => <li key={detail}>{detail}</li>)}
            </ul>
            <p>{current.explanation}</p>
            {selected !== current.answer && (
              <AdaptiveQuizCoach
                key={index}
                quizType="scoring-quiz"
                prompt={`${current.description} (${current.details.join(', ')})`}
                selectedAnswer={selected}
                correctAnswer={current.answer}
                staticExplanation={current.explanation}
              />
            )}
          </QuizFeedback>
        )}
      </div>
    </div>
  );
}
