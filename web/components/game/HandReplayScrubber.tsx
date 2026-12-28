'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Rewind, FastForward } from 'lucide-react';
import { GameResultsSectionLabel } from './GameResultsChrome';
import { GameState, GameTurn, PlayerAction } from '@/models/GameState';
import { buildVisualReplay } from '@/engine/handReplay';
import RetroTile from './RetroTile';
import ExposedMelds from './ExposedMelds';

/** Standard HK Mahjong deal: every player draws 13 tiles at hand start. */
const PRE_DEAL_DRAWS_PER_PLAYER = 13;

interface HandReplayScrubberProps {
  gameState: GameState;
  /** Viewer seat id for deterministic board reconstruction (defaults to human-player). */
  humanPlayerId?: string;
}

function formatShantenBadge(shanten: number): { label: string; cls: string } {
  if (shanten <= -1) return { label: 'Winning', cls: 'border-success/40 bg-success/15 text-success' };
  if (shanten === 0) return { label: 'Tenpai', cls: 'border-info/40 bg-info/15 text-info' };
  return {
    label: `${shanten}-shanten`,
    cls: 'border-border/40 bg-surface/60 text-muted-foreground',
  };
}

/**
 * Post-hand visual timeline scrubber.
 * When `seed` + `actionLog` are present, reconstructs the exact board state
 * (your hand, melds, recent discards, wall count, shanten, and key turning
 * points) deterministically via `buildVisualReplay`. Falls back cleanly to the
 * text `turnHistory` timeline for legacy saved hands.
 */
export default function HandReplayScrubber({
  gameState,
  humanPlayerId = 'human-player',
}: HandReplayScrubberProps) {
  const visualReplay = useMemo(
    () => buildVisualReplay(gameState, humanPlayerId),
    [gameState, humanPlayerId],
  );

  const playerCount = gameState.players.length;
  const fallbackTurns = useMemo(
    () => filterMeaningfulTurns(gameState.turnHistory, playerCount),
    [gameState.turnHistory, playerCount],
  );

  const totalSteps = visualReplay ? visualReplay.frames.length : fallbackTurns.length;
  const [expanded, setExpanded] = useState(false);
  const [cursor, setCursor] = useState(totalSteps > 0 ? totalSteps - 1 : 0);
  const [seenSource, setSeenSource] = useState<unknown>(visualReplay ?? fallbackTurns);

  const currentSource = visualReplay ?? fallbackTurns;
  if (currentSource !== seenSource) {
    setSeenSource(currentSource);
    setCursor(Math.max(0, totalSteps - 1));
  }

  if (totalSteps === 0) return null;

  const cursorSafe = Math.min(cursor, totalSteps - 1);
  const scrubberInert = totalSteps <= 1;

  const step = (delta: number) => {
    setCursor(c => Math.max(0, Math.min(totalSteps - 1, c + delta)));
  };

  const playerName = (playerId: string) =>
    gameState.players.find(p => p.id === playerId)?.name ?? playerId;

  const activeFrame = visualReplay ? visualReplay.frames[cursorSafe] : null;
  const activeTurn = !visualReplay ? fallbackTurns[cursorSafe] : null;

  return (
    <div className="mb-4" data-testid="hand-replay-scrubber">
      <GameResultsSectionLabel>Hand replay</GameResultsSectionLabel>
      <button
        type="button"
        onClick={() => setExpanded(v => !v)}
        className="mb-2 flex w-full items-center justify-between gap-2 rounded-lg border border-border/25 bg-surface/30 px-2 py-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-info/50"
        aria-expanded={expanded}
        aria-controls="hand-replay-body"
      >
        <span className="font-sans text-xs font-medium text-foreground">
          {visualReplay ? 'Visual board replay' : 'Timeline'}
        </span>
        <span className="flex items-center gap-2 font-sans text-[11px] text-muted-foreground">
          <span>{totalSteps} {totalSteps === 1 ? 'step' : 'steps'}</span>
          {expanded ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
        </span>
      </button>

      {expanded && (
        <div id="hand-replay-body" className="space-y-2.5">
          {/* Key turning points quick-jump bar */}
          {visualReplay && visualReplay.turningPoints.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" data-testid="replay-turning-points">
              <span className="font-display text-[9px] uppercase tracking-wider text-muted-foreground">
                Key moments:
              </span>
              {visualReplay.turningPoints.slice(-6).map(tp => {
                const isActive = cursorSafe === tp.frameIndex;
                const tone =
                  tp.kind === 'shantenDrop'
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : tp.kind === 'tenpai'
                      ? 'border-info/40 bg-info/10 text-info'
                      : 'border-success/40 bg-success/10 text-success';
                return (
                  <button
                    key={`${tp.kind}-${tp.frameIndex}`}
                    type="button"
                    onClick={() => setCursor(tp.frameIndex)}
                    className={`rounded-full border px-2 py-0.5 font-sans text-[10px] font-medium transition-colors ${tone} ${
                      isActive ? 'ring-1 ring-highlight' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {tp.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active turn header */}
          <div className="game-hud-surface flex items-center gap-3 rounded-lg p-2">
            <div className="w-10 shrink-0 text-center">
              <div className="font-display text-[8px] uppercase tracking-widest text-highlight">Turn</div>
              <div className="font-sans text-sm text-foreground">
                {activeFrame ? activeFrame.turnNumber : activeTurn!.turnNumber}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-sans text-xs text-info truncate">
                {activeFrame ? activeFrame.actorName : playerName(activeTurn!.playerId)}
              </div>
              <div className="font-sans text-[11px] text-muted-foreground leading-snug">
                {activeFrame ? activeFrame.actionSummary : describeAction(activeTurn!)}
              </div>
            </div>
            {(activeFrame?.tile ?? activeTurn?.tile) && (
              <div className="shrink-0">
                <RetroTile tile={(activeFrame?.tile ?? activeTurn?.tile)!} size="sm" />
              </div>
            )}
          </div>

          {/* Visual reconstructed hand & table state */}
          {activeFrame && (
            <div
              className="rounded-lg border border-border/30 bg-surface/40 p-2.5 space-y-2"
              data-testid="replay-visual-board"
            >
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <span className="font-display text-[9px] uppercase tracking-wider text-muted-foreground">
                  Your hand at turn {activeFrame.turnNumber}
                </span>
                <div className="flex items-center gap-1.5">
                  {(() => {
                    const badge = formatShantenBadge(activeFrame.viewerShanten);
                    return (
                      <span
                        data-testid="replay-shanten-badge"
                        className={`rounded-full border px-2 py-0.5 font-sans text-[10px] font-medium ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    );
                  })()}
                  <span className="rounded-full border border-border/30 bg-background/40 px-2 py-0.5 font-sans text-[10px] text-info">
                    Wall {activeFrame.wallRemaining}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-0.5">
                {activeFrame.viewerHand.map(tile => (
                  <RetroTile key={tile.id} tile={tile} size="sm" />
                ))}
              </div>

              {activeFrame.viewerMelds.length > 0 && (
                <div className="pt-1 border-t border-border/20">
                  <ExposedMelds melds={activeFrame.viewerMelds} size="sm" />
                </div>
              )}

              {activeFrame.turningPoint?.kind === 'shantenDrop' && (
                <p className="font-sans text-[11px] text-accent">
                  Shanten worsened by +{activeFrame.shantenDelta} on this move — a tighter discard may have kept your hand closer to tenpai.
                </p>
              )}
            </div>
          )}

          {/* Scrubber controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursor(0)}
              disabled={cursorSafe === 0}
              aria-label="Jump to first turn"
              className="ds-btn font-display text-[8px] px-2 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Rewind size={12} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={cursorSafe === 0}
              aria-label="Previous turn"
              className="ds-btn px-2 py-1 font-display text-[8px] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft size={14} aria-hidden />
            </button>
            <input
              type="range"
              min={0}
              max={Math.max(0, totalSteps - 1)}
              value={cursorSafe}
              onChange={e => setCursor(Number(e.target.value))}
              disabled={scrubberInert}
              aria-label="Replay turn scrubber"
              className="flex-1 accent-info disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => step(1)}
              disabled={scrubberInert || cursorSafe >= totalSteps - 1}
              aria-label="Next turn"
              className="ds-btn px-2 py-1 font-display text-[8px] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight size={14} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => setCursor(totalSteps - 1)}
              disabled={scrubberInert || cursorSafe >= totalSteps - 1}
              aria-label="Jump to final turn"
              className="ds-btn font-display text-[8px] px-2 py-1 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <FastForward size={12} aria-hidden />
            </button>
          </div>

          {/* Compact full timeline — click any row to jump */}
          <ol className="max-h-36 divide-y divide-border/20 overflow-y-auto rounded-lg border border-border/25 bg-surface/25">
            {visualReplay
              ? visualReplay.frames.map((frame, i) => (
                  <li key={`${frame.turnNumber}-${i}`}>
                    <button
                      type="button"
                      onClick={() => setCursor(i)}
                      aria-current={i === cursorSafe ? 'true' : undefined}
                      className={`w-full flex items-center gap-2 px-2 py-1 text-left text-[11px] font-sans hover:bg-background/60 ${
                        i === cursorSafe ? 'bg-info/10 text-info' : 'text-foreground'
                      }`}
                    >
                      <span className="w-6 text-right text-muted-foreground tabular-nums">{frame.turnNumber}</span>
                      <span className="w-16 truncate text-muted-foreground">{frame.actorName}</span>
                      <span className="flex-1 truncate">{frame.actionSummary}</span>
                    </button>
                  </li>
                ))
              : fallbackTurns.map((turn, i) => (
                  <li key={`${turn.turnNumber}-${i}`}>
                    <button
                      type="button"
                      onClick={() => setCursor(i)}
                      aria-current={i === cursorSafe ? 'true' : undefined}
                      className={`w-full flex items-center gap-2 px-2 py-1 text-left text-[11px] font-sans hover:bg-background/60 ${
                        i === cursorSafe ? 'bg-info/10 text-info' : 'text-foreground'
                      }`}
                    >
                      <span className="w-6 text-right text-muted-foreground tabular-nums">{turn.turnNumber}</span>
                      <span className="w-16 truncate text-muted-foreground">{playerName(turn.playerId)}</span>
                      <span className="flex-1 truncate">{describeAction(turn)}</span>
                    </button>
                  </li>
                ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function filterMeaningfulTurns(history: GameTurn[], playerCount: number): GameTurn[] {
  const cutoff = Math.max(0, playerCount) * PRE_DEAL_DRAWS_PER_PLAYER;
  const hasPreDealDrawBlock =
    cutoff > 0 &&
    history.length >= cutoff &&
    history.slice(0, cutoff).every(t => t.action === PlayerAction.DRAW);
  const preDealCutoff = hasPreDealDrawBlock ? cutoff : 0;
  const firstDiscardIdx = history.findIndex(t => t.action === PlayerAction.DISCARD);
  const anchor = firstDiscardIdx >= 0
    ? Math.max(preDealCutoff, firstDiscardIdx - 1)
    : preDealCutoff;
  return history.slice(Math.min(anchor, history.length));
}

function describeAction(turn: GameTurn): string {
  const tileName = turn.tile?.nameEnglish;
  switch (turn.action) {
    case PlayerAction.DRAW:
      return tileName ? `drew ${tileName}` : 'drew a tile';
    case PlayerAction.DISCARD:
      return tileName ? `discarded ${tileName}` : 'discarded a tile';
    case PlayerAction.CHOW:
      return tileName ? `claimed chow with ${tileName}` : 'claimed chow';
    case PlayerAction.PUNG:
      return tileName ? `claimed pung with ${tileName}` : 'claimed pung';
    case PlayerAction.KONG:
      return tileName ? `declared kong with ${tileName}` : 'declared kong';
    case PlayerAction.WIN:
      return tileName ? `won with ${tileName}` : 'won the hand';
    case PlayerAction.PASS:
      return 'passed';
    default:
      return (turn.action as string) ?? 'unknown action';
  }
}
