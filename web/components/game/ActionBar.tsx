'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Tile } from '@/models/Tile';
import { TurnPhase } from '@/models/GameState';
import { AvailableClaim } from '@/engine/types';
import { getBestClaimSubmission } from '@/engine/claiming';
import type { WinShortfall } from './useGameController';
import ChowSelector from './ChowSelector';
import KongSelector, { type KongOption } from './KongSelector';
import TurnTimer from './TurnTimer';
import soundManager from '@/lib/soundManager';

interface ActionBarProps {
  canDiscard: boolean;
  canDeclareKong: boolean;
  /** Available self-kong choices; when > 1, clicking Kong opens an inline chooser. */
  kongOptions?: KongOption[];
  canDeclareWin: boolean;
  /** Set when a complete hand is below the table's faan minimum — explains why there's no Mahjong button. */
  winShortfall?: WinShortfall | null;
  claimOptions: AvailableClaim[];
  discardedTile?: Tile;
  selectedTileName?: string;
  hintButton?: ReactNode;
  /** Returns true when the discard was accepted, false when rejected. */
  onDiscard: (fromKeyboard: boolean) => boolean;
  onKong: (tile?: Tile) => boolean;
  onWin: () => boolean;
  /** Returns true when the claim was accepted, false when rejected. */
  onClaimBest: () => boolean;
  /** Returns true when the chow claim was accepted, false when rejected. */
  onSubmitChow: (tilesFromHand: Tile[]) => boolean;
  /** Returns true when the pass was accepted, false when rejected. */
  onPass: () => boolean;
  turnPhase: TurnPhase;
  isHumanTurn: boolean;
  /** True while the human is eligible to respond to the simultaneous claim window. */
  canClaimNow?: boolean;
  claimTimer?: number;
  claimTimeout?: number;
  turnTimer?: number;
  turnTimeout?: number;
}

/** Identifies which rendered button a rejection-shake should apply to. */
type ShakeTarget = 'discard' | 'claim' | 'pass' | 'kong' | 'win' | null;
const SHAKE_DURATION_MS = 550;

function claimSummaryLabel(claimType: AvailableClaim['claimType']): string {
  switch (claimType) {
    case 'win':
      return 'Win the hand';
    case 'kong':
      return 'Take as Kong (four of a kind)';
    case 'pung':
      return 'Take as Pung (three of a kind)';
    case 'chow':
      return 'Take as Chow (sequence)';
  }
}

function claimConsequence(claimType: AvailableClaim['claimType'], tileName: string | undefined): string {
  const tile = tileName ?? 'this tile';
  switch (claimType) {
    case 'win':
      return `${tile} completes a winning hand — declare Mahjong!`;
    case 'kong':
      return `You reveal all four tiles, then draw a replacement.`;
    case 'pung':
      return `You reveal the three matching tiles, then discard one from your hand.`;
    case 'chow':
      return `You reveal three consecutive numbers of the same suit, then discard one from your hand.`;
  }
}

export default function ActionBar({
  canDiscard,
  canDeclareKong,
  kongOptions = [],
  canDeclareWin,
  winShortfall,
  claimOptions,
  discardedTile,
  selectedTileName,
  hintButton,
  onDiscard,
  onKong,
  onWin,
  onClaimBest,
  onSubmitChow,
  onPass,
  turnPhase,
  isHumanTurn,
  canClaimNow = false,
  claimTimer = 0,
  claimTimeout = 10000,
  turnTimer = 0,
  turnTimeout = 0,
}: ActionBarProps) {
  const [shakingButton, setShakingButton] = useState<ShakeTarget>(null);
  const [pickingKong, setPickingKong] = useState(false);

  const isHumanDiscardTurn = turnPhase === 'discard' && isHumanTurn;
  const [prevHumanDiscardTurn, setPrevHumanDiscardTurn] = useState(isHumanDiscardTurn);
  if (isHumanDiscardTurn !== prevHumanDiscardTurn) {
    setPrevHumanDiscardTurn(isHumanDiscardTurn);
    if (!isHumanDiscardTurn && pickingKong) {
      setPickingKong(false);
    }
  }

  const showKongPicker = pickingKong && isHumanDiscardTurn && kongOptions.length > 1;

  const pickerWasOpen = useRef(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const kongButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (pickerWasOpen.current && !showKongPicker && isHumanDiscardTurn) {
      const actions = actionsRef.current;
      // The chosen Kong may have consumed the last option, leaving Discard disabled.
      (kongButtonRef.current ?? actions?.querySelector<HTMLButtonElement>('button:enabled') ?? actions)?.focus();
    }
    pickerWasOpen.current = showKongPicker;
  }, [showKongPicker, isHumanDiscardTurn]);

  // Give transient feedback even for a debounced tap.
  const handleActionResult = (button: Exclude<ShakeTarget, null>, accepted: boolean) => {
    if (accepted) return;
    // 'invalid', not 'pass' — 'pass' is the cue a SUCCESSFUL pass plays, so
    // using it here told the player their rejected tap had worked.
    soundManager.play('invalid');
    setShakingButton(button);
    window.setTimeout(() => {
      setShakingButton((current) => (current === button ? null : current));
    }, SHAKE_DURATION_MS);
  };

  if (turnPhase === 'discard' && isHumanTurn) {
    if (showKongPicker) {
      return (
        <div className="game-discard-controls space-y-1">
          <TurnTimer timeRemaining={turnTimer} totalTime={turnTimeout} />
          <KongSelector
            options={kongOptions}
            onSelect={(tile) => {
              setPickingKong(false);
              handleActionResult('kong', onKong(tile));
            }}
            onCancel={() => setPickingKong(false)}
          />
        </div>
      );
    }

    return (
      <div className="game-discard-controls space-y-1 py-1 roomy:space-y-0">
        {/* The phase pill on the table already carries this guidance on desktop */}
        {!hintButton && (
          <p className="sr-only">
            {selectedTileName ? (
              <>
                <span className="font-medium text-foreground">{selectedTileName}</span> is selected. Tap
                discard to send it out, or pick another tile.
              </>
            ) : (
              <>Select one tile from your hand, then confirm discard.</>
            )}
          </p>
        )}
        <TurnTimer timeRemaining={turnTimer} totalTime={turnTimeout} />
        <div ref={actionsRef} tabIndex={-1} className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            data-testid="discard-tile-button"
            className={`game-discard-button ds-btn-accent min-h-[48px] min-w-[140px] flex-col gap-0.5 px-4 py-1 md:min-w-[180px] ${
              shakingButton === 'discard' ? 'animate-screen-shake' : ''
            }`}
            onClick={event => handleActionResult('discard', onDiscard(
              event.detail === 0 && event.currentTarget === document.activeElement,
            ))}
            disabled={!canDiscard}
          >
            <span className="font-display text-sm font-bold tracking-wide">Discard</span>{' '}
            {selectedTileName ? (
              <span className="max-w-[220px] truncate font-sans text-xs font-medium">
                {selectedTileName}
              </span>
            ) : (
              <span className="font-sans text-xs font-normal">Choose a tile <span className="game-discard-suffix">first</span></span>
            )}
          </button>
          {hintButton}
          {canDeclareKong && (
            <button
              ref={kongButtonRef}
              type="button"
              className={`ds-btn-highlight min-h-[48px] px-5 py-2.5 font-display text-sm font-semibold ${
                shakingButton === 'kong' ? 'animate-screen-shake' : ''
              }`}
              onClick={() => {
                if (kongOptions.length > 1) {
                  setPickingKong(true);
                  return;
                }
                handleActionResult('kong', onKong(kongOptions[0]?.tile));
              }}
            >
              Kong
            </button>
          )}
          {canDeclareWin && (
            <button
              type="button"
              className={`ds-btn-success min-h-[48px] px-5 py-2.5 font-display text-sm font-semibold ${
                shakingButton === 'win' ? 'animate-screen-shake' : ''
              }`}
              onClick={() => handleActionResult('win', onWin())}
            >
              Mahjong
            </button>
          )}
        </div>
        {!canDeclareWin && winShortfall && (
          <div
            data-testid="win-short-notice"
            className="mx-auto max-w-88 rounded-lg border border-highlight/40 bg-highlight/10 px-3 py-2 text-center"
          >
            <p className="font-display text-xs font-semibold text-highlight">
              Complete hand — but only {winShortfall.currentFaan} faan
            </p>
            <p className="font-sans text-[11px] leading-snug text-muted-foreground">
              This table needs {winShortfall.minFaan}+ to win. Build value: go for one suit, all pungs, or a dragon/wind pung.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (turnPhase === 'claim' && claimOptions.length > 0) {
    const timerPct = claimTimeout > 0 ? (claimTimer / claimTimeout) * 100 : 0;
    const timerColor = timerPct > 50 ? 'bg-info' : timerPct > 20 ? 'bg-highlight' : 'bg-accent';
    const best = getBestClaimSubmission(claimOptions);
    const chowClaim = claimOptions.find((claim) => claim.claimType === 'chow');
    const hasMultipleChows = chowClaim && chowClaim.tilesFromHand.length > 1;
    const bestIsChow = best?.claimType === 'chow';
    const primaryLabel = best?.claimType === 'win' ? 'Declare Mahjong' : 'Take discard';
    const tileName = discardedTile?.nameEnglish;
    const spokenTileName = tileName
      ? `the ${tileName.charAt(0).toUpperCase()}${tileName.slice(1)}`
      : 'this discard';
    const bestClaimName = best
      ? best.claimType.charAt(0).toUpperCase() + best.claimType.slice(1)
      : null;
    const claimOpportunityText = bestIsChow && hasMultipleChows
      ? `A Chow is available for ${spokenTileName}. Choose a sequence or pass.`
      : best?.claimType === 'win'
        ? `You can win with ${spokenTileName}. Activate ${primaryLabel} to finish the hand, or Pass to decline.`
        : bestClaimName
          ? `A ${bestClaimName} claim is available for ${spokenTileName}. Activate ${primaryLabel} to submit it, or Pass to decline.`
          : `A claim is available for ${spokenTileName}. Activate ${primaryLabel} to submit it, or Pass to decline.`;
    const claimCountdown = claimTimeout > 0 && (
      <div
        className="mx-1 h-1.5 overflow-hidden rounded-full bg-elevated"
        role="progressbar"
        aria-label="Claim response time remaining"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.max(0, Math.min(100, Math.round(timerPct)))}
        aria-valuetext={`${Math.ceil(claimTimer / 1000)} seconds remaining`}
        aria-live="off"
      >
        <div
          className={`h-full rounded-full transition-all duration-100 ${timerColor}`}
          style={{ width: `${timerPct}%` }}
        />
      </div>
    );

    if (!canClaimNow) {
      return (
        <div className="space-y-1 py-1 roomy:space-y-4 roomy:py-2 roomy:px-1">
          {claimCountdown}
          <p
            data-testid="claim-waiting-state"
            role="status"
            aria-live="polite"
            className="text-center font-sans text-sm text-muted-foreground"
          >
            Opponents deciding<span className="animate-blink">…</span>
          </p>
        </div>
      );
    }

    const claimOpportunityAnnouncement = (
      <p
        className="sr-only"
        data-testid="claim-opportunity-announcement"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {claimOpportunityText}
      </p>
    );

    if (bestIsChow && hasMultipleChows && discardedTile) {
      return (
        <div className="space-y-1 roomy:space-y-3 roomy:py-2 roomy:px-1">
          {claimCountdown}
          {claimOpportunityAnnouncement}
          <ChowSelector
            options={chowClaim!.tilesFromHand}
            discardedTile={discardedTile}
            onSelect={(tiles) => handleActionResult('claim', onSubmitChow(tiles))}
            onPass={() => handleActionResult('pass', onPass())}
          />
        </div>
      );
    }

    return (
      <div className="space-y-1 py-1 roomy:space-y-4 roomy:py-2 roomy:px-1">
        {claimCountdown}
        {claimOpportunityAnnouncement}
        <div className="game-claim-options flex items-stretch justify-center gap-2 sm:items-center">
          <button
            type="button"
            data-testid="claim-best-button"
            className={`min-h-[52px] flex-1 rounded-xl border-2 px-6 py-3 font-display text-sm font-semibold transition-transform active:scale-[0.99] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-accent/50 roomy:flex-none roomy:px-10 ${
              best?.claimType === 'win'
                ? 'ds-btn-success border-success/40 shadow-ds-md'
                : 'border-accent/45 bg-accent/15 text-highlight shadow-ds-sm hover:bg-accent/25'
            } ${shakingButton === 'claim' ? 'animate-screen-shake' : ''}`}
            onClick={() => handleActionResult('claim', onClaimBest())}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            data-testid="claim-pass-button"
            className={`min-h-[52px] rounded-xl border border-border/50 bg-background/40 px-6 py-3 font-sans text-sm font-semibold text-muted-foreground backdrop-blur-xs transition-colors hover:border-border hover:text-foreground roomy:px-8 ${
              shakingButton === 'pass' ? 'animate-screen-shake' : ''
            }`}
            onClick={() => handleActionResult('pass', onPass())}
          >
            Pass
          </button>
        </div>
        {best && (
          <div className="space-y-1 px-1 text-center">
            <p className="font-sans text-xs leading-relaxed text-foreground roomy:text-sm" data-testid="claim-consequence">
              <span className="font-semibold text-info">{claimSummaryLabel(best.claimType)}.</span>{' '}
              <span className="sr-only roomy:not-sr-only">{claimConsequence(best.claimType, discardedTile?.nameEnglish)}</span>
            </p>
            {best.claimType !== 'win' && (
              <p className="sr-only roomy:not-sr-only font-sans text-xs leading-relaxed text-muted-foreground" data-testid="claim-pass-hint">
                <span className="font-semibold text-muted-foreground">Pass</span> to leave the tile if it would not improve your hand.
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  if (!isHumanTurn) {
    // Desktop: the table's phase pill already says whose turn it is —
    // don't spend a dock row repeating it.
    return (
      <div className="flex items-center justify-center py-3 md:hidden">
        <p className="text-center font-sans text-sm text-muted-foreground">
          Opponents are playing
          <span className="animate-blink">…</span>
        </p>
      </div>
    );
  }

  return null;
}
