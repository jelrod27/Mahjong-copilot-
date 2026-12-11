'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameMode } from '@/models/MatchState';
import { canResume as hasResumableGame, clearSavedGame } from '@/lib/matchStorage';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

type Difficulty = 'easy' | 'medium' | 'hard';
type MinFaan = 0 | 1 | 3;

const MIN_FAAN_OPTIONS: { value: MinFaan; label: string; description: string }[] = [
  { value: 3, label: 'STANDARD (3 FAAN)', description: 'Win with at least 3 faan' },
  { value: 1, label: 'FAMILY (1 FAAN)', description: 'Beginner-friendly — any scoring hand wins' },
  { value: 0, label: 'CASUAL (0 FAAN)', description: 'Chicken hands allowed — pure learning mode' },
];

export default function PlayPage() {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [mode, setMode] = useState<GameMode>('quick');
  // Family is the default. Training and guided play have their own presets.
  const [minFaan, setMinFaan] = useState<MinFaan>(1);
  const [pendingGameUrl, setPendingGameUrl] = useState<string | null>(null);
  // hasSavedGame() only checks that a blob exists; canResume() also rejects
  // a match whose phase is 'finished'. Using the weaker one showed "Resume
  // saved game" after a completed match and routed to a dead game.
  const canResume = useBrowserValue(hasResumableGame, false);

  const startGame = (url: string) => {
    clearSavedGame();
    setPendingGameUrl(null);
    router.push(url);
  };

  const requestStart = (url: string) => {
    // Storage can change in another tab after the page's initial snapshot.
    if (hasResumableGame()) {
      setPendingGameUrl(url);
      return;
    }
    startGame(url);
  };

  const handleStart = () => {
    requestStart(`/play/game?difficulty=${difficulty}&mode=${mode}&minFaan=${minFaan}`);
  };

  const handleResume = () => {
    router.push('/play/game');
  };

  const handleTrainingTable = () => {
    requestStart('/play/game?table=training&mode=quick&difficulty=easy&minFaan=0');
  };

  return (
    <div className="flex flex-col items-center p-3 md:p-4">
      {/* Title */}
      <div className="text-center mb-4 md:mb-8">
        {/* One title, two visual lines. Two <h1>s gave screen readers two
            competing document titles and muddied the heading outline. */}
        <h1 className="font-display ds-text-glow-strong mb-2 md:mb-4">
          <span className="block text-base md:text-xl text-accent mb-1 md:mb-2">
            SOLO HONG KONG{' '}
          </span>
          <span className="block text-xl md:text-2xl text-highlight">
            MAHJONG
          </span>
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Play against three AI opponents. Try a guided hand or set your difficulty and minimum faan.
        </p>
      </div>

      <div className="flex w-full max-w-xs flex-col">
        {canResume && (
          <button
            type="button"
            data-testid="resume-game-button"
            onClick={handleResume}
            className="ds-btn mt-2 min-h-[48px] border-highlight/50 px-8 py-3 font-display text-sm font-semibold text-highlight md:text-base"
          >
            Resume saved game
          </button>
        )}
        <Link href="/play/game?table=guided" className="ds-btn-accent my-2 min-h-12 font-semibold">
          Play a guided hand
        </Link>
        <p className="mb-3 text-center text-xs text-muted-foreground">
          One untimed hand with Copilot. Your saved match stays safe.
        </p>
        <button
          type="button"
          data-testid="training-table-button"
          onClick={handleTrainingTable}
          className="ds-btn min-h-12 px-4 py-3 font-display text-sm font-semibold md:text-base"
        >
          Training table
        </button>
        <p className="mb-3 mt-1 max-w-xs text-center font-sans text-[11px] text-muted-foreground">
          Easy AI, 0-faan wins, 20s claim window.
        </p>
        {/* Start button */}
        <button
          type="button"
          data-testid="start-game-button"
          onClick={handleStart}
          className="ds-btn-success min-h-[48px] px-8 py-3 font-display text-sm font-bold tracking-wide md:text-base"
        >
          Start game
        </button>
      </div>

      <Link href="/multiplayer/lobby" className="ds-btn mt-2 min-h-12 w-full max-w-xs font-semibold">
        Play with friends
      </Link>

      <details className="mt-3 w-full max-w-xs">
        <summary className="ds-panel min-h-11 cursor-pointer px-3 py-3 font-display text-sm text-info">
          Customize game
        </summary>
        <div className="mt-3 space-y-2">
          {/* Game mode selector */}
          <div className="ds-panel p-3 md:p-4 mb-3 md:mb-4 w-full max-w-xs">
            <div className="font-display text-xs text-info mb-3 text-center">
              GAME MODE
            </div>
            <div className="flex flex-col gap-2">
              <SelectableButton
                selected={mode === 'quick'}
                onClick={() => setMode('quick')}
                primary="QUICK GAME"
                secondary="East round only (~4 hands)"
              />
              <SelectableButton
                selected={mode === 'full'}
                onClick={() => setMode('full')}
                primary="FULL GAME"
                secondary="All 4 rounds (~16 hands)"
              />
            </div>
          </div>

          {/* Difficulty selector */}
          <div className="ds-panel p-3 md:p-4 mb-3 md:mb-4 w-full max-w-xs">
            <div className="font-display text-xs text-info mb-3 text-center">
              SELECT DIFFICULTY
            </div>
            <div className="flex flex-col gap-2">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => {
                const primary: Record<Difficulty, string> = {
                  easy: 'EASY — Random AI',
                  medium: 'MEDIUM — Smart AI',
                  hard: 'HARD — Strategic AI',
                };
                return (
                  <SelectableButton
                    key={d}
                    selected={difficulty === d}
                    onClick={() => setDifficulty(d)}
                    primary={primary[d]}
                  />
                );
              })}
            </div>
          </div>

          {/* Faan minimum (table rule) selector */}
          <div className="ds-panel p-3 md:p-4 mb-4 md:mb-6 w-full max-w-xs">
            <div className="font-display text-xs text-info mb-3 text-center">
              TABLE RULE
            </div>
            <div className="flex flex-col gap-2">
              {MIN_FAAN_OPTIONS.map((opt) => (
                <SelectableButton
                  key={opt.value}
                  selected={minFaan === opt.value}
                  onClick={() => setMinFaan(opt.value)}
                  primary={opt.label}
                  secondary={opt.description}
                />
              ))}
            </div>
          </div>
        </div>
      </details>

      <button
        type="button"
        data-testid="parlour-button"
        onClick={() => router.push('/parlour')}
        className="ds-btn mt-2 min-h-[48px] border-highlight/50 px-8 py-3 font-display text-sm font-semibold text-highlight md:text-base"
      >
        The Jade Parlour
      </button>
      <p className="mt-1 max-w-xs text-center font-sans text-[11px] text-muted-foreground">
        Story mode — climb nine floors of rivals and wake the house.
      </p>

      {/* Quick reference */}
      <div className="mt-4 md:mt-8 ds-panel p-3 w-full max-w-xs">
        <h2 className="font-display text-xs text-highlight mb-2">QUICK RULES</h2>
        <ul className="list-disc pl-4 font-sans text-sm text-muted-foreground space-y-2">
          <li>Draw a tile, then discard one unless you win or declare a kong.</li>
          <li>Chow only from the player to your left. You can pung or kong from any opponent.</li>
          <li>Build four sets and a pair, or a special hand such as Seven Pairs or Thirteen Orphans.</li>
          <li>To win, your hand must also meet the minimum faan. Family requires one, Standard three and Casual zero.</li>
        </ul>
        <Link className="mt-3 inline-block text-sm text-info underline" href="/reference/rules">
          Hong Kong Mahjong rules
        </Link>
      </div>

      <Modal
        open={pendingGameUrl !== null}
        onOpenChange={open => { if (!open) setPendingGameUrl(null); }}
        ariaLabelledBy="replace-match-title"
        ariaDescribedBy="replace-match-description"
        className="items-center"
      >
        <div className="ds-panel w-full max-w-sm p-5">
          <h2 id="replace-match-title" className="font-display text-sm text-highlight">
            Replace your saved match?
          </h2>
          <p id="replace-match-description" className="mt-3 font-sans text-sm text-muted-foreground">
            You have a match in progress. Starting a new match will replace it. Your progress in the saved match will be lost.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button size="lg" variant="outline" onClick={() => setPendingGameUrl(null)}>
              Cancel
            </Button>
            <Button
              size="lg"
              className="bg-destructive/80 hover:bg-destructive/70"
              onClick={() => { if (pendingGameUrl) startGame(pendingGameUrl); }}
            >
              Replace saved match
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/**
 * Reusable selector button — distinguishes selected state with both color
 * AND a leading checkmark / arrow glyph + ARIA, satisfying PRD A11Y-02
 * (no color-only state). Used by all three Play-screen selectors.
 */
function SelectableButton({
  selected,
  onClick,
  primary,
  secondary,
}: {
  selected: boolean;
  onClick: () => void;
  primary: string;
  secondary?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`text-left w-full focus-visible:ring-accent ${selected ? 'ds-btn-accent' : 'ds-btn'}`}
    >
      <div className="flex items-start gap-2">
        <span
          className={`font-display text-xs mt-0.5 shrink-0 ${
            selected ? 'text-accent-foreground' : 'text-muted-foreground'
          }`}
          aria-hidden
        >
          {selected ? '✓' : '►'}
        </span>
        <div className="flex-1 min-w-0">
          <div>{primary}</div>
          {secondary && (
            <div className={`mt-0.5 font-sans text-xs font-normal ${
              selected ? 'text-accent-foreground' : 'text-muted-foreground'
            }`}>{secondary}</div>
          )}
        </div>
        {selected && (
          <span
            className="font-display text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-accent-foreground text-accent shrink-0"
            data-testid="selected-badge"
          >
            Selected
          </span>
        )}
      </div>
    </button>
  );
}
