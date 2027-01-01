'use client';

import { useState, useCallback, useMemo } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { quizCompleted } from '@/store/actions/progressActions';
import PracticeHeader, { QuizResult } from './PracticeHeader';
import QuizFeedback from './QuizFeedback';
import AdaptiveQuizCoach from '@/components/practice/AdaptiveQuizCoach';
import { getTileById, type Tile } from '@/models/Tile';
import RetroTile from '@/components/game/RetroTile';
import { shuffle } from './shuffle';

interface HandQuestion {
  groups: Tile[][];
  isValid: boolean;
  explanation: string;
}

function group(...ids: string[]) {
  return ids.map(id => {
    const tile = getTileById(id);
    if (!tile) throw new Error(`Unknown tile in hand recognition question: ${id}`);
    return tile;
  });
}

function dots(...ranks: number[]) {
  return group(...ranks.map(rank => `dot-${rank}`));
}

function bamboo(...ranks: number[]) {
  return group(...ranks.map(rank => `bamboo-${rank}`));
}

function characters(...ranks: number[]) {
  return group(...ranks.map(rank => `character-${rank}`));
}

function pung(id: string) {
  return group(id, id, id);
}

export const HAND_QUESTIONS: HandQuestion[] = [
  // Valid hands
  {
    groups: [pung('dragon-red'), bamboo(2, 3, 4), dots(5, 6, 7), pung('wind-east'), characters(8, 8)],
    isValid: true,
    explanation: 'Valid: 2 Pungs + 2 Chows + 1 Pair = 4 sets + pair. Standard winning hand.',
  },
  {
    groups: [dots(1, 1, 1), bamboo(3, 3, 3), characters(7, 7, 7), pung('wind-north'), dots(5, 5)],
    isValid: true,
    explanation: 'Valid: 4 Pungs + 1 Pair. This is an All Pungs hand (3 fan).',
  },
  {
    groups: [dots(1, 2, 3), dots(4, 5, 6), dots(7, 8, 9), bamboo(2, 3, 4), characters(6, 6)],
    isValid: true,
    explanation: 'Valid: 4 Chows + 1 Pair. This is a standard All Chows hand.',
  },
  {
    groups: [
      dots(1, 9), bamboo(1, 9), characters(1, 9),
      group('wind-east', 'wind-south', 'wind-west', 'wind-north'),
      group('dragon-red', 'dragon-green', 'dragon-white', 'dragon-white'),
    ],
    isValid: true,
    explanation: 'Valid: Thirteen Orphans. One of each terminal and honor, plus one duplicate. A limit hand!',
  },
  {
    groups: [
      dots(2, 2), bamboo(4, 4), characters(6, 6), group('wind-east', 'wind-east'),
      group('dragon-red', 'dragon-red'), dots(8, 8), bamboo(1, 1),
    ],
    isValid: true,
    explanation: 'Valid: Seven Pairs (7 distinct pairs). An alternative winning structure worth 4 fan.',
  },
  {
    groups: [pung('dragon-red'), pung('dragon-green'), pung('dragon-white'), characters(5, 6, 7), dots(2, 2)],
    isValid: true,
    explanation: 'Valid: Big Three Dragons limit hand. Pungs of all 3 dragons + 1 set + pair.',
  },
  // Invalid hands
  {
    groups: [dots(1, 2, 3), dots(4, 5, 6), dots(7, 8, 9), pung('dragon-red')],
    isValid: false,
    explanation: 'Invalid: Only 3 sets + 1 Pung = 4 sets but NO PAIR. You must have a pair to win.',
  },
  {
    groups: [dots(1, 2, 3), bamboo(4, 5, 6), characters(7, 8), pung('wind-east'), dots(5, 5)],
    isValid: false,
    explanation: 'Invalid: 7-8 Character is only 2 tiles, not a complete set. Need 3 tiles for a chow.',
  },
  {
    groups: [group('wind-east', 'wind-south', 'wind-west'), dots(1, 2, 3), bamboo(5, 5, 5), characters(9, 9, 9), dots(4, 4)],
    isValid: false,
    explanation: 'Invalid: East-South-West is NOT a valid chow. Winds cannot form sequences, only pungs.',
  },
  {
    groups: [group('dragon-red', 'dragon-green', 'dragon-white'), dots(1, 2, 3), bamboo(4, 5, 6), characters(7, 8, 9), dots(5, 5)],
    isValid: false,
    explanation: 'Invalid: Red-Green-White is NOT a valid set. Dragons cannot form sequences, only pungs.',
  },
  {
    groups: [dots(1, 1, 1), dots(3, 3, 3), dots(5, 5, 5), dots(7, 7, 7), dots(9, 9, 9)],
    isValid: false,
    explanation: 'Invalid: 5 Pungs = 15 tiles but no pair. A winning hand is 4 sets + 1 pair (14 tiles).',
  },
  {
    groups: [bamboo(1, 3, 5), dots(2, 4, 6), pung('wind-east'), pung('dragon-red'), characters(8, 8)],
    isValid: false,
    explanation: 'Invalid: 1-3-5 and 2-4-6 are not consecutive sequences. Chows must be consecutive (e.g. 1-2-3).',
  },
  {
    groups: [dots(1, 2, 3), group('bamboo-1', 'bamboo-2', 'dot-3'), characters(5, 5, 5), pung('wind-north'), dots(7, 7)],
    isValid: false,
    explanation: 'Invalid: A chow must be from the SAME suit. You cannot mix Bamboo and Dots in one chow.',
  },
  {
    groups: [group('flower-1', 'flower-2', 'flower-3'), dots(2, 3, 4), bamboo(6, 7, 8), pung('wind-east'), characters(5, 5)],
    isValid: false,
    explanation: 'Invalid: Flower tiles cannot form melds. They are bonus tiles set aside when drawn.',
  },
];

const QUESTIONS_PER_ROUND = 10;
const LS_KEY = '16bit-mahjong-practice';

export default function HandRecognition({ onBack }: { onBack: () => void }) {
  const questions = useMemo(() => shuffle(HAND_QUESTIONS).slice(0, QUESTIONS_PER_ROUND), []);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const dispatch = useAppDispatch();

  const current = questions[index];
  const groupNames = current.groups.map(tiles => tiles.map(tile => tile.nameEnglish).join(', '));

  const handleSelect = useCallback((answer: boolean) => {
    if (selected !== null) return;
    setSelected(answer);
    if (answer === current.isValid) {
      setScore(s => s + 1);
    }
  }, [selected, current]);

  const handleNext = useCallback(() => {
    if (index + 1 >= QUESTIONS_PER_ROUND) {
      try {
        const stored = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
        if (!stored['hand-recognition'] || score > stored['hand-recognition']) {
          stored['hand-recognition'] = score;
          localStorage.setItem(LS_KEY, JSON.stringify(stored));
        }
      } catch { /* ignore */ }
      void dispatch(quizCompleted({ mode: 'hand-recognition', score }));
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
        message={score >= 9 ? 'Sharp eye!' : score >= 7 ? 'Good hand recognition!' : score >= 5 ? 'Keep practicing.' : 'Review hand structure rules!'}
        onRetry={() => { setIndex(0); setSelected(null); setScore(0); setFinished(false); }}
        onBack={onBack}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <PracticeHeader
        title="Hand Recognition"
        onBack={onBack}
        quiz={{ index, total: QUESTIONS_PER_ROUND, score, answered: selected !== null }}
      />
      <div className="mx-auto w-full max-w-3xl flex-1 px-2 py-2 sm:p-6">
        <div className="ds-card px-2 pt-2 sm:p-5 mb-2 sm:mb-4">
          <h2 className="mb-2 text-base font-semibold sm:mb-4 sm:text-lg">Is this a valid winning hand?</h2>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 [--tile-base-w:2rem] sm:[--tile-base-w:2.5rem]">
            {current.groups.map((tiles, i) => (
              <div key={i} className="flex gap-px">
                {tiles.map((tile, j) => <RetroTile key={j} tile={tile} />)}
              </div>
            ))}
          </div>
          <details className="mt-0.5 text-sm">
            <summary className="cursor-pointer py-3 text-info">Tile names</summary>
            <ul className="space-y-1">
              {groupNames.map((names, i) => <li key={i}>{names}</li>)}
            </ul>
          </details>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[true, false].map(answer => {
            const label = answer ? 'Valid' : 'Invalid';
            const isSelected = selected === answer;
            const isCorrect = answer === current.isValid;
            const showResult = selected !== null;

            return (
              <button
                key={label}
                className={`py-2 sm:py-4 rounded-lg border-2 text-center font-sans text-xl font-bold transition-colors
                  ${!showResult ? `bg-elevated border-border/30 ${answer ? 'text-success hover:border-success/50' : 'text-red-400 hover:border-red-400/50'}` : ''}
                  ${showResult && isCorrect ? 'bg-success/10 border-success text-success' : ''}
                  ${showResult && isSelected && !isCorrect ? 'bg-accent/10 border-accent text-accent' : ''}
                  ${showResult && !isCorrect && !isSelected ? 'bg-elevated border-border/20 text-muted-foreground' : ''}
                `}
                onClick={() => handleSelect(answer)}
                disabled={selected !== null}
              >
                {label}
                {showResult && isCorrect && <span className="ml-2">&#x2713;</span>}
                {showResult && isSelected && !isCorrect && <span className="ml-2">&#x2717;</span>}
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <QuizFeedback
            correct={selected === current.isValid}
            last={index + 1 >= QUESTIONS_PER_ROUND}
            onNext={handleNext}
          >
            <p>{current.explanation}</p>
            {selected !== current.isValid && (
              <AdaptiveQuizCoach
                key={index}
                quizType="hand-recognition"
                prompt={groupNames.join(' | ')}
                selectedAnswer={selected ? 'Valid' : 'Invalid'}
                correctAnswer={current.isValid ? 'Valid' : 'Invalid'}
                staticExplanation={current.explanation}
              />
            )}
          </QuizFeedback>
        )}
      </div>
    </div>
  );
}
