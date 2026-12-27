'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import useGameController from '@/components/game/useGameController';
import GameBoard from '@/components/game/GameBoard';
import GameOverScreen from '@/components/game/GameOverScreen';
import HintOverlay from '@/components/game/HintOverlay';
import TileQuiz from './TileQuiz';
import ScoringQuiz from './ScoringQuiz';
import HandRecognition from './HandRecognition';
import PhotoHandScorer from './PhotoHandScorer';
import { loadStats, type GameStats, type QuizMode } from '@/lib/gameStats';
import { deriveMastery, getRecommendedQuiz, masteryLabel } from '@/lib/mastery';
import { PageHeader } from '@/components/ui/page-header';
import { useBrowserValue } from '@/hooks/useBrowserValue';

type Mode =
  | 'menu'
  | 'tile-quiz'
  | 'scoring-quiz'
  | 'hand-recognition'
  | 'photo-scorer'
  | 'practice-game';

export default function PracticePage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('menu');
  const [showHints, setShowHints] = useState(true);

  if (mode === 'menu') {
    return <PracticeMenu onSelect={setMode} />;
  }

  if (mode === 'tile-quiz') {
    return <TileQuiz onBack={() => setMode('menu')} />;
  }

  if (mode === 'scoring-quiz') {
    return <ScoringQuiz onBack={() => setMode('menu')} />;
  }

  if (mode === 'hand-recognition') {
    return <HandRecognition onBack={() => setMode('menu')} />;
  }

  if (mode === 'photo-scorer') {
    return <PhotoHandScorer onBack={() => setMode('menu')} />;
  }

  return (
    <PracticeGame
      showHints={showHints}
      onToggleHints={() => setShowHints(h => !h)}
      onBack={() => setMode('menu')}
    />
  );
}

/* ─────────────────────────────────────────
   Practice Menu
   ───────────────────────────────────────── */

interface ModeCard {
  key: Mode;
  title: string;
  desc: string;
  icon: string;
  color: string;
  meta: string;
  /** Quiz mode key for stats lookup, undefined for non-quiz modes (e.g. practice-game). */
  quizMode?: QuizMode;
  /** Optional custom CTA text for non-quiz cards. */
  ctaLabel?: string;
}

const MODES: ModeCard[] = [
  {
    key: 'tile-quiz',
    title: 'Tile Quiz',
    desc: 'Identify tile types from descriptions, names, and images. 10 questions per round.',
    icon: '?',
    color: 'text-info',
    meta: '10 questions · ~3 min',
    quizMode: 'tile-quiz',
  },
  {
    key: 'scoring-quiz',
    title: 'Scoring Quiz',
    desc: 'Calculate fan count for described hands. Test your scoring knowledge.',
    icon: '#',
    color: 'text-highlight',
    meta: '10 questions · fan practice',
    quizMode: 'scoring-quiz',
  },
  {
    key: 'hand-recognition',
    title: 'Hand Recognition',
    desc: 'Is this a valid winning hand? Yes or no. Quick-fire decisions.',
    icon: '!',
    color: 'text-success',
    meta: 'Fast drill · pattern recognition',
    quizMode: 'hand-recognition',
  },
  {
    key: 'photo-scorer',
    title: 'Photo Hand Scorer',
    desc: 'Snap a real Mahjong table hand with Gemini vision (or pick tiles) to compute exact HK fan & points.',
    icon: '*',
    color: 'text-highlight',
    meta: 'Camera + HK scoring engine',
    ctaLabel: 'SCAN',
  },
  {
    key: 'practice-game',
    title: 'Play with Hints',
    desc: 'Full game against Easy AI with shanten, safe tiles, and tutor advice.',
    icon: '>',
    color: 'text-accent',
    meta: 'Guided game · beginner assist',
  },
];

const MASTERY_BADGE_CLASS: Record<ReturnType<typeof deriveMastery>, string> = {
  new: 'bg-elevated text-muted-foreground border border-border/40',
  'needs-work': 'bg-accent/15 text-accent',
  improving: 'bg-highlight/15 text-highlight',
  mastered: 'bg-success/20 text-success',
};

function PracticeMenu({ onSelect }: { onSelect: (mode: Mode) => void }) {
  // The server render sees null so SSR and client markup agree.
  const stats = useBrowserValue<GameStats | null>(loadStats, null);

  const quizModes: QuizMode[] = MODES.flatMap(m => (m.quizMode ? [m.quizMode] : []));
  const recommendedMode = stats ? getRecommendedQuiz(stats, quizModes) : null;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <PageHeader
        eyebrow="PRACTICE"
        title="Sharpen Your Skills"
        description="Quizzes and guided play to reinforce what you've learned."
      />

      {/* Mode Cards */}
      <div className="p-4 space-y-3">
        {MODES.map(m => {
          const entry = m.quizMode ? stats?.quizzes?.[m.quizMode] : undefined;
          const mastery = m.quizMode ? deriveMastery(entry) : null;
          const isRecommended = m.quizMode != null && m.quizMode === recommendedMode;
          const hasAttempts = (entry?.played ?? 0) > 0;
          const ctaLabel = m.quizMode
            ? (hasAttempts ? 'CONTINUE' : 'START')
            : (m.ctaLabel ?? 'PLAY');

          return (
            <button
              key={m.key}
              onClick={() => onSelect(m.key)}
              data-testid={`practice-card-${m.key}`}
              className="w-full ds-card p-5 text-left hover:border-info/50 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center bg-elevated ${m.color}`}>
                  <span className="font-display text-lg">{m.icon}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <p className="text-[17px] font-sans text-foreground">{m.title}</p>
                    {mastery && (
                      <span
                        className={`rounded px-2 py-0.5 font-display text-[8px] uppercase tracking-wider shrink-0 ${MASTERY_BADGE_CLASS[mastery]}`}
                        data-testid={`mastery-badge-${m.key}`}
                      >
                        {masteryLabel(mastery)}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    {isRecommended && (
                      <span
                        className="rounded bg-info/15 px-2 py-0.5 font-display text-[8px] text-info"
                        data-testid={`recommended-${m.key}`}
                      >
                        Recommended
                      </span>
                    )}
                    <span className="text-xs font-sans text-highlight">{m.meta}</span>
                  </div>
                  <p className="text-sm font-sans text-muted-foreground">{m.desc}</p>
                  {entry && entry.played > 0 && (
                    <p className="text-xs font-sans text-highlight mt-1">
                      Best: {entry.best}/10 · Last: {entry.lastScore}/10 ·{' '}
                      {entry.played} {entry.played === 1 ? 'attempt' : 'attempts'}
                    </p>
                  )}
                </div>
                <span className="font-display text-[10px] text-info shrink-0">{ctaLabel} ›</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   Practice Game (existing)
   ───────────────────────────────────────── */

function PracticeGame({
  showHints,
  onToggleHints,
  onBack,
}: {
  showHints: boolean;
  onToggleHints: () => void;
  onBack: () => void;
}) {
  const controller = useGameController('easy', 'quick', true, true, undefined, 'off', 'practice');

  if (!controller.game) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="font-display text-info ds-text-glow text-sm">
          DEALING TILES<span className="animate-blink">...</span>
        </div>
      </div>
    );
  }

  const humanIndex = controller.game.players.findIndex(p => p.id === 'human-player');

  return (
    <>
      <GameBoard
        gameState={controller.game}
        humanPlayerId="human-player"
        selectedTileId={controller.selectedTileId}
        suggestedTileId={controller.suggestedTileId}
        tutorAdvice={controller.tutorAdvice}
        onTileSelect={controller.selectTile}
        onDiscard={controller.discardSelected}
        onKong={controller.declareKong}
        onWin={controller.declareWin}
        onClaimBest={controller.claimBest}
        onSubmitChow={controller.submitChow}
        onPass={controller.pass}
        canDeclareKong={controller.canDeclareKong}
        canDeclareWin={controller.canDeclareWin}
        hasClaimOptions={controller.claimOptions.length > 0}
        claimOptions={controller.claimOptions}
        claimTimer={controller.claimTimer}
      />

      <HintOverlay
        game={controller.game}
        humanPlayerIndex={humanIndex >= 0 ? humanIndex : 0}
        showHints={showHints}
        onToggle={onToggleHints}
      />

      {controller.isGameOver && (
        <GameOverScreen
          gameState={controller.game}
          scoringResult={controller.scoringResult}
          onPlayAgain={() => controller.startNewGame('easy')}
          onBackToMenu={onBack}
        />
      )}
    </>
  );
}
