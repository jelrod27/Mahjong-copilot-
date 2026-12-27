'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GameMode } from '@/models/MatchState';
import { canResume as hasResumableGame, clearSavedGame, soloSaveStatus } from '@/lib/matchStorage';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'EASY — Random AI' },
  { value: 'medium', label: 'MEDIUM — Smart AI' },
  { value: 'hard', label: 'HARD — Strategic AI' },
] as const;
type Difficulty = typeof DIFFICULTY_OPTIONS[number]['value'];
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
  // A finished match can still be in storage, but resuming it leads to a dead game.
  const canResume = useBrowserValue(hasResumableGame, false);

  const startGame = (url: string) => {
    clearSavedGame();
    setPendingGameUrl(null);
    router.push(url);
  };

  const requestStart = (url: string) => {
    // Storage can change in another tab after the page's initial snapshot.
    if (soloSaveStatus() !== 'empty') {
      setPendingGameUrl(url);
      return;
    }
    startGame(url);
  };

  return (
    <div className="flex flex-col items-center p-3 md:p-4">
      <div className="mb-4 w-full max-w-sm text-center md:mb-8">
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
        {/* Size the row to the taller option before browser storage is available. */}
        <div className="mt-3 grid place-items-center">
          <p className={`col-start-1 row-start-1 text-sm leading-relaxed text-muted-foreground ${canResume ? 'invisible' : ''}`}>
            Play against three AI opponents. Try a guided hand or set your difficulty and minimum faan.
          </p>
          <button
            type="button"
            data-testid="resume-game-button"
            disabled={!canResume}
            onClick={() => router.push('/play/game')}
            className="ds-btn col-start-1 row-start-1 min-h-12 w-full max-w-xs border-highlight/50 px-8 py-3 font-display text-sm font-semibold text-highlight disabled:invisible md:text-base"
          >
            Resume saved game
          </button>
        </div>
      </div>

      <div className="flex w-full max-w-xs flex-col">
        <Link href="/play/game?table=guided" className="ds-btn-accent my-2 min-h-12 font-semibold">
          Play a guided hand
        </Link>
        <p className="mb-3 text-center text-xs text-muted-foreground">
          One untimed hand with Copilot. Your saved match stays safe.
        </p>
        <button
          type="button"
          data-testid="training-table-button"
          onClick={() => requestStart('/play/game?table=training&mode=quick&difficulty=easy&minFaan=0')}
          className="ds-btn min-h-12 px-4 py-3 font-display text-sm font-semibold md:text-base"
        >
          Training table
        </button>
        <p className="mb-3 mt-1 max-w-xs text-center font-sans text-[11px] text-muted-foreground">
          Easy AI, 0-faan wins, 20s claim window.
        </p>
        <button
          type="button"
          data-testid="start-game-button"
          onClick={() => requestStart(`/play/game?difficulty=${difficulty}&mode=${mode}&minFaan=${minFaan}`)}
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

          <div className="ds-panel p-3 md:p-4 mb-3 md:mb-4 w-full max-w-xs">
            <div className="font-display text-xs text-info mb-3 text-center">
              SELECT DIFFICULTY
            </div>
            <div className="flex flex-col gap-2">
              {DIFFICULTY_OPTIONS.map(({ value, label }) => (
                <SelectableButton
                  key={value}
                  selected={difficulty === value}
                  onClick={() => setDifficulty(value)}
                  primary={label}
                />
              ))}
            </div>
          </div>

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
            Starting a new match will replace any saved match in this browser. You’ll lose progress in that match.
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
