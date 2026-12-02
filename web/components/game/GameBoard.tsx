'use client';

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { GameState, GamePhase } from '@/models/GameState';
import { MatchState } from '@/models/MatchState';
import type { AvailableClaim } from '@/engine/types';
import { canActInClaimWindow } from '@/engine/turnManager';
import type { Tile } from '@/models/Tile';
import PlayerHand from './PlayerHand';
import OpponentSeat from './OpponentSeat';
import { useAppSelector } from '@/store/hooks';
import { getRoster, getTableFelt } from '@/lib/cosmetics';
import { NpcId } from '@/content/npcs';
import DiscardPool from './DiscardPool';
import GameHUD from './GameHUD';
import ActionBar from './ActionBar';
import ExposedMelds from './ExposedMelds';
import TutorPanel from './TutorPanel';
import GlossaryTerm from './GlossaryTerm';
import FaanMeter from './FaanMeter';
import DiscardReadingPanel from './DiscardReadingPanel';
import MobileCoachDrawer from './MobileCoachDrawer';
import GameToast from './GameToast';
import TileFlightLayer from './TileFlightLayer';
import { ArrowDownUp } from 'lucide-react';
import { TutorAdvice } from '@/engine/types';
import { TenpaiStatus, WinShortfall } from './useGameController';
import type { KongOption } from './KongSelector';
import { FaanProjection } from '@/engine/faanProjection';
import type { TileHeatOverlay } from '@/engine/shantenHeat';
// PROTOTYPE — remove with the prototype directory
import { useTileFaceVariant } from './prototype/PrototypeVariant';
import { useTilePalette } from './TilePaletteContext';
import type { SeatAnchors } from './prototype/ThreeTable';

/**
 * PROTOTYPE — loaded lazily, and that is load-bearing rather than tidiness.
 *
 * A static import put `three` (and `react-dom/server`, via portraitTexture) in
 * the FIRST-LOAD bundle for /play/game and /practice: 2.09MB against ~1.08MB for
 * every other route. PrototypeVariantProvider renders nothing in production, so
 * every real player on the DOM board was downloading and parsing ~1MB of WebGL
 * that could never run. Referenced from JSX and unconditional, so nothing could
 * tree-shake it either.
 *
 * `next/dynamic` puts it in its own chunk that is only requested when a variant
 * actually asks for it, which in production is never.
 */
const ThreeTable = dynamic(() => import('./prototype/ThreeTable'), { ssr: false });

interface GameBoardProps {
  gameState: GameState;
  match?: MatchState | null;
  humanPlayerId: string;
  selectedTileId?: string;
  suggestedTileId?: string;
  tutorAdvice?: TutorAdvice | null;
  tenpaiStatus?: TenpaiStatus | null;
  tileClassifications?: Map<string, 'green' | 'orange' | 'red'>;
  heatOverlays?: Map<string, TileHeatOverlay>;
  faanProjection?: FaanProjection | null;
  onTileSelect: (tile: Tile) => void;
  onSortHand?: () => void;
  /** Returns true when the discard was accepted, false when rejected. */
  onDiscard: () => boolean;
  /** Returns true when accepted, false when rejected (drives the shake cue). */
  onKong: (tile?: Tile) => boolean;
  /** Returns true when accepted, false when rejected (drives the shake cue). */
  onWin: () => boolean;
  /** Returns true when the claim was accepted, false when rejected. */
  onClaimBest: () => boolean;
  /** Returns true when the chow claim was accepted, false when rejected. */
  onSubmitChow: (tilesFromHand: Tile[]) => boolean;
  /** Returns true when the pass was accepted, false when rejected. */
  onPass: () => boolean;
  canDeclareKong?: boolean;
  kongOptions?: KongOption[];
  canDeclareWin?: boolean;
  winShortfall?: WinShortfall | null;
  hasClaimOptions?: boolean;
  claimOptions?: AvailableClaim[];
  claimTimer?: number;
  claimTimeoutMs?: number;
  turnTimer?: number;
  turnTimeoutMs?: number;
  /** Parlour floor matches pin specific NPCs to seats (overrides roster). */
  npcSeatsOverride?: Record<'left' | 'top' | 'right', NpcId>;
}

export default function GameBoard({
  gameState, match, humanPlayerId, selectedTileId, suggestedTileId, tutorAdvice,
  tenpaiStatus, tileClassifications, heatOverlays, faanProjection,
  onTileSelect, onSortHand, onDiscard, onKong, onWin, onClaimBest, onSubmitChow, onPass,
  canDeclareKong: canKongProp, kongOptions = [], canDeclareWin: canWinProp, winShortfall,
  hasClaimOptions: hasClaimsProp, claimOptions = [], claimTimer,
  claimTimeoutMs = 10000, turnTimer, turnTimeoutMs = 0, npcSeatsOverride,
}: GameBoardProps) {
  const humanIndex = gameState.players.findIndex(p => p.id === humanPlayerId);
  const humanPlayer = gameState.players[humanIndex];
  const isHumanTurn = gameState.currentPlayerIndex === humanIndex;
  const protoVariant = useTileFaceVariant(); // PROTOTYPE
  const protoPalette = useTilePalette(); // PROTOTYPE
  // PROTOTYPE: variant G places NPC plaques by projecting their 3D seat.
  const [protoSeatAnchors, setProtoSeatAnchors] = useState<SeatAnchors>({});

  // Toast system — track last discard for event messages
  const [toastNotification, setToastNotification] = useState<{ id: number; message: string | null }>({
    id: 0,
    message: null,
  });
  const toastEventIdRef = useRef(0);
  const announceToast = useCallback((message: string) => {
    const id = ++toastEventIdRef.current;
    setToastNotification({ id, message });
  }, []);
  const prevDiscardRef = useRef<string | undefined>(undefined);
  const prevMeldCountsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    // Track new discards
    const lastTileId = gameState.lastDiscardedTile?.id;
    if (lastTileId && lastTileId !== prevDiscardRef.current) {
      prevDiscardRef.current = lastTileId;
      const discarder = gameState.players.find(p => p.id === gameState.lastDiscardedBy);
      if (discarder && discarder.id !== humanPlayerId) {
        // Announces a transition, not a derived value: this fires on the edge
        // where a discard first appears, tracked through the refs above. No
        // render-time expression reproduces "this just changed".
        announceToast(`${discarder.name} discarded ${gameState.lastDiscardedTile?.nameEnglish}`);
      }
    }

    // Track new melds (claims) — check each player individually
    for (const player of gameState.players) {
      const prevCount = prevMeldCountsRef.current[player.id] ?? 0;
      if (player.melds.length > prevCount && player.id !== humanPlayerId) {
        const lastMeld = player.melds[player.melds.length - 1];
        const meldName = lastMeld.type.charAt(0).toUpperCase() + lastMeld.type.slice(1);
        const claimedTile = gameState.lastDiscardedTile;
        const tileDescription = claimedTile ? ` of ${claimedTile.nameEnglish}` : '';
        announceToast(`${player.name} claimed ${meldName}${tileDescription}`);
        break; // Only toast first new meld per render cycle
      }
    }
    // Update the ref with current counts
    prevMeldCountsRef.current = Object.fromEntries(
      gameState.players.map(p => [p.id, p.melds.length])
    );
  }, [
    gameState.lastDiscardedTile,
    gameState.lastDiscardedBy,
    gameState.players,
    humanPlayerId,
    announceToast,
  ]);

  // Map opponents to positions: right of human = right, across = top, left = left
  const getOpponent = (offset: number) => {
    const idx = (humanIndex + offset) % gameState.players.length;
    return gameState.players[idx];
  };

  const rightPlayer = getOpponent(1);
  const topPlayer = getOpponent(2);
  const leftPlayer = getOpponent(3);

  const canDiscard = isHumanTurn && gameState.turnPhase === 'discard' && !!selectedTileId;
  const selectedTile = humanPlayer.hand.find(tile => tile.id === selectedTileId);
  const canDeclareWin = canWinProp ?? false;
  const canDeclareKong = canKongProp ?? false;
  const hasClaimOptions = hasClaimsProp ?? false;
  // True while the human still owes an answer to an open claim window. The
  // window is simultaneous, so this is an eligibility question, not a turn
  // question — `currentPlayerIndex` names the seat that will draw if every
  // claim is declined. Derived here rather than in useGameController so there
  // is a single definition: it depends only on gameState + humanPlayerId, both
  // already props.
  const canHumanClaimNow =
    gameState.phase === GamePhase.PLAYING &&
    gameState.turnPhase === 'claim' &&
    canActInClaimWindow(gameState, humanPlayerId);
  const showClaimHighlight = hasClaimOptions && canHumanClaimNow;

  const playerNames = useMemo(
    () => Object.fromEntries(gameState.players.map(p => [p.id, p.name])),
    [gameState.players],
  );

  // Cosmetic preferences: which roster fills the seats, which felt paints the
  // table. Both fall back to defaults if settings aren't yet hydrated.
  const rosterId = useAppSelector(s => s.settings.npcRoster);
  const feltId = useAppSelector(s => s.settings.tableFelt);
  const crtEffect = useAppSelector(s => s.settings.crtEffect);

  // Tension treatment: the last stretch of the wall, or an opponent sitting
  // on three exposed melds, makes the whole table breathe danger.
  const wallLow = gameState.wall.length <= 8 && gameState.wall.length > 0;
  const opponentThreat = gameState.players.some(
    (p, i) => i !== humanIndex && p.melds.length >= 3,
  );
  const dangerMode = wallLow || opponentThreat;
  const roster = getRoster(rosterId);
  const felt = getTableFelt(feltId);
  const NPC_BY_POSITION: Record<'left' | 'top' | 'right', NpcId> = npcSeatsOverride ?? {
    left: roster.seats.left,
    top: roster.seats.top,
    right: roster.seats.right,
  };

  const currentActor = gameState.players[gameState.currentPlayerIndex];
  const phaseHeadline =
    gameState.turnPhase === 'claim'
      ? 'Claims open'
      : isHumanTurn
        ? 'Your turn'
        : `${currentActor?.name ?? 'Opponent'}'s turn`;
  const phaseSubline =
    gameState.turnPhase === 'claim'
      ? 'Call chow, pung, kong, or mahjong — or pass.'
      : isHumanTurn && gameState.turnPhase === 'discard'
        ? 'Select a tile, then tap Discard.'
        : isHumanTurn
          ? 'Draw from the wall when you are ready.'
          : 'Sit tight while they choose their move.';

  return (
    <div
      className={`game-board-root relative flex h-dvh max-h-dvh w-full flex-col overflow-hidden game-table-felt ${felt.className} ${dangerMode ? 'danger-vignette' : ''}`}
      data-testid="game-board-root"
    >
      <TileFlightLayer gameState={gameState} humanPlayerId={humanPlayerId} />
      {crtEffect && <div className="crt-overlay" aria-hidden />}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_85%_55%_at_50%_42%,transparent_0%,rgb(0_0_0/0.18)_78%,rgb(0_0_0/0.42)_100%)]"
        aria-hidden
      />

      <div className="game-board-scene relative z-10 mx-auto flex h-full w-full max-w-[min(100%,80rem)] min-h-0 flex-col">
      <GameToast message={toastNotification.message} eventId={toastNotification.id} />

      {/* HUD strip — one slim bar on every breakpoint */}
      <div className="relative z-10 px-2 pt-1 md:px-3 md:pt-2" style={{ flex: '0 0 auto' }}>
        <GameHUD
          wallCount={gameState.wall.length}
          prevailingWind={gameState.prevailingWind}
          currentPlayerIndex={gameState.currentPlayerIndex}
          players={gameState.players}
          turnPhase={gameState.turnPhase}
          handNumber={match?.handNumber}
          matchMode={match?.mode}
          playerScores={match?.playerScores}
          compact
        />
      </div>

      {/* Mobile: compact seat bar + collapsible coach drawer */}
      <div className="relative z-10 space-y-1 px-2 py-0.5 md:hidden" style={{ flex: '0 0 auto' }}>
        <div className="flex items-center justify-between gap-1 px-1" data-proto-mobile-seats /* PROTOTYPE */>
          <OpponentSeat
            player={leftPlayer}
            position="left"
            isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(leftPlayer)}
            npcId={NPC_BY_POSITION.left}
            gameState={gameState}
            playerIndex={gameState.players.indexOf(leftPlayer)}
            compact
          />
          <OpponentSeat
            player={topPlayer}
            position="top"
            isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(topPlayer)}
            npcId={NPC_BY_POSITION.top}
            gameState={gameState}
            playerIndex={gameState.players.indexOf(topPlayer)}
            compact
          />
          <OpponentSeat
            player={rightPlayer}
            position="right"
            isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(rightPlayer)}
            npcId={NPC_BY_POSITION.right}
            gameState={gameState}
            playerIndex={gameState.players.indexOf(rightPlayer)}
            compact
          />
        </div>
        <MobileCoachDrawer
          game={gameState}
          humanPlayerId={humanPlayerId}
          faanProjection={faanProjection ?? null}
        />
      </div>

      {/* The table: ONE surface holding seats, discard sea, and guidance.
          Desktop replaces the old three-column scatter (HUD card, vertical
          tile strips, floating pool) with rim plaques around a shared felt. */}
      <div className="relative z-10 flex min-h-0 flex-1 px-1 pb-1 md:px-3 md:pb-2">
        {/* PROTOTYPE: variant F puts the whole table in one WebGL layer, sized
            to the table region so the hand isn't hidden behind the dock. */}
        {(protoVariant.three === 'board' || protoVariant.three === 'max') && (
          <ThreeTable
            /* The scene is built once in a mount effect that captures `mode`.
               F and G occupy the same JSX slot, so without a key React would
               reconcile G into F's instance and show the F scene — no IBL, no
               AO, wrong pitch and exposure — which is exactly the comparison
               these variants exist to make. */
            key={protoVariant.three}
            game={gameState}
            humanPlayerId={humanPlayerId}
            palette={protoPalette}
            mode={protoVariant.three}
            onTileSelect={onTileSelect}
            selectedTileId={selectedTileId}
            className="proto-three-board"
            onSeatAnchors={protoVariant.three === 'max' ? setProtoSeatAnchors : undefined}
            tutorColors={tileClassifications}
            suggestedTileId={suggestedTileId}
            npcSeats={protoVariant.three === 'max' ? {
              [leftPlayer.id]: NPC_BY_POSITION.left,
              [topPlayer.id]: NPC_BY_POSITION.top,
              [rightPlayer.id]: NPC_BY_POSITION.right,
            } : undefined}
          />
        )}
        {/* PROTOTYPE: seats follow their 3D position instead of the DOM rim,
            which is what stopped them clipping off the canvas edges. */}
        {protoVariant.three === 'max' && (
          <div className="proto-seat-layer">
            {([
              [leftPlayer, 'left'],
              [topPlayer, 'top'],
              [rightPlayer, 'right'],
            ] as const).map(([player, position]) => {
              const at = protoSeatAnchors[player.id];
              if (!at) return null;
              return (
                <div key={player.id} style={{ left: at.x, top: at.y }}>
                  <OpponentSeat
                    player={player}
                    position={position}
                    isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(player)}
                    npcId={NPC_BY_POSITION[position]}
                    gameState={gameState}
                    playerIndex={gameState.players.indexOf(player)}
                    score={match?.playerScores?.[gameState.players.indexOf(player)]}
                  />
                </div>
              );
            })}
          </div>
        )}
        <div className="game-table-surface relative flex min-h-0 w-full flex-col">
          {/* Top rim: opposite seat (desktop only) */}
          {/* PROTOTYPE: unmounted under G, not merely CSS-hidden. G draws these
              seats in the projected layer above, and leaving the rim copies
              mounted gave every NPC two opponent-seat test ids, two seat
              anchors and two copies of OpponentSeat's reaction effect. */}
          {protoVariant.three !== 'max' && (
          <div className="hidden md:flex justify-center pt-2" style={{ flex: '0 0 auto' }} data-proto-rim-seat /* PROTOTYPE */>
            <OpponentSeat
              player={topPlayer}
              position="top"
              isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(topPlayer)}
              npcId={NPC_BY_POSITION.top}
              gameState={gameState}
              playerIndex={gameState.players.indexOf(topPlayer)}
              score={match?.playerScores?.[gameState.players.indexOf(topPlayer)]}
            />
          </div>
          )}

          <div className="flex min-h-0 flex-1 items-stretch gap-2 px-1 md:px-2">
            {/* Left rim seat */}
            {protoVariant.three !== 'max' && (
            <div className="hidden md:flex w-44 shrink-0 flex-col items-start justify-center" data-proto-rim-seat /* PROTOTYPE */>
              <OpponentSeat
                player={leftPlayer}
                position="left"
                isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(leftPlayer)}
                npcId={NPC_BY_POSITION.left}
                gameState={gameState}
                playerIndex={gameState.players.indexOf(leftPlayer)}
                score={match?.playerScores?.[gameState.players.indexOf(leftPlayer)]}
              />
            </div>
            )}

            {/* Center: phase pill + discard sea + tutor line */}
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-1 md:gap-2">
              <div className="text-center" style={{ flex: '0 0 auto' }}>
                <div
                  data-testid="game-phase-banner"
                  role="status"
                  aria-live="polite"
                  className={`game-phase-pill max-w-[min(100%,22rem)] transition-all duration-normal ease-ds-out ${
                    isHumanTurn ? 'ring-2 ring-info/35 ring-offset-2 ring-offset-transparent' : ''
                  }`}
                >
                  <span className="font-display text-[10px] font-semibold text-highlight md:text-xs">
                    {phaseHeadline}
                  </span>
                  <span className="mt-0.5 hidden max-w-[18rem] font-sans text-[10px] leading-snug text-muted-foreground sm:block">
                    {phaseSubline}
                  </span>
                </div>
              </div>

              {/* Scrolls once the sea fills up, so it needs its own tab stop:
                  a scrollable region that cannot be focused is unreachable by
                  keyboard everywhere except Chrome, which grants focus to
                  scrollers implicitly. Explicit tabIndex makes the existing
                  Chrome behaviour true in every browser. */}
              <div
                tabIndex={0}
                role="group"
                aria-label="Discard pool"
                className="flex min-h-0 w-full max-w-[min(100%,22rem)] flex-col justify-center overflow-y-auto md:max-w-2xl"
                data-proto-discard-sea /* PROTOTYPE — variant C tilt target */
              >
                {/* PROTOTYPE: variants D/E render the sea in WebGL. F AND G both
                    render the whole board and mount full-bleed further up — the
                    check has to name both, because testing `!== 'board'` alone
                    let G mount a second, hidden scene in here. */}
                {protoVariant.three === 'sea' || protoVariant.three === 'full' ? (
                  <ThreeTable
                    key={protoVariant.three}
                    game={gameState}
                    humanPlayerId={humanPlayerId}
                    palette={protoPalette}
                    mode={protoVariant.three}
                    onTileSelect={onTileSelect}
                    selectedTileId={selectedTileId}
                  />
                ) : protoVariant.three ? null : (
                  <DiscardPool
                    discards={gameState.discardPile}
                    lastDiscardedTile={gameState.lastDiscardedTile}
                    claimHighlight={showClaimHighlight}
                    playerDiscards={gameState.playerDiscards}
                    playerNames={playerNames}
                  />
                )}
              </div>

              {tutorAdvice && (
                <div
                  tabIndex={0}
                  role="group"
                  aria-label="Discard tip"
                  className="w-full max-w-[min(100%,20rem)] max-h-22 overflow-y-auto md:max-w-xl"
                  style={{ flex: '0 0 auto' }}
                  data-proto-tutor /* PROTOTYPE */
                >
                  <TutorPanel
                    advice={tutorAdvice}
                    coachContext={{
                      handTiles: humanPlayer.hand.map(t => t.nameEnglish),
                      exposedMelds: humanPlayer.melds
                        .filter(m => !m.isConcealed)
                        .map(m => `${m.type}: ${m.tiles.map(t => t.nameEnglish).join(', ')}`),
                      seatWind: humanPlayer.seatWind,
                      prevailingWind: gameState.prevailingWind,
                      recentDiscards: gameState.discardPile.slice(-8).map(t => t.nameEnglish),
                      projectedFaan: faanProjection?.projectedMin,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Right rim seat + coach rail */}
            <div className="hidden md:flex w-44 shrink-0 min-h-0 flex-col items-end justify-center gap-2">
              {protoVariant.three !== 'max' && (
              <div data-proto-rim-seat /* PROTOTYPE */>
              <OpponentSeat
                player={rightPlayer}
                position="right"
                isCurrentTurn={gameState.currentPlayerIndex === gameState.players.indexOf(rightPlayer)}
                npcId={NPC_BY_POSITION.right}
                gameState={gameState}
                playerIndex={gameState.players.indexOf(rightPlayer)}
                score={match?.playerScores?.[gameState.players.indexOf(rightPlayer)]}
              />
              </div>
              )}
              <div className="flex w-full min-h-0 flex-col gap-1 overflow-y-auto">
                {faanProjection && <FaanMeter projection={faanProjection} minFaan={gameState.minFaan} />}
                <DiscardReadingPanel game={gameState} humanPlayerId={humanPlayerId} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom dock: actions, identity, hand */}
      <div
        className="relative z-10 mt-auto px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 md:px-3"
        style={{ flex: '0 0 auto' }}
      >
        <div className="game-dock touch-manipulation space-y-1.5 md:space-y-3">
        {/* Action bar */}
        <ActionBar
          canDiscard={canDiscard}
          canDeclareKong={canDeclareKong}
          kongOptions={kongOptions}
          canDeclareWin={canDeclareWin}
          winShortfall={winShortfall}
          hasClaimOptions={hasClaimOptions}
          claimOptions={claimOptions}
          discardedTile={gameState.lastDiscardedTile}
          selectedTileName={selectedTile?.nameEnglish}
          onDiscard={onDiscard}
          onKong={onKong}
          onWin={onWin}
          onClaimBest={onClaimBest}
          onSubmitChow={onSubmitChow}
          onPass={onPass}
          turnPhase={gameState.turnPhase}
          isHumanTurn={isHumanTurn}
          canClaimNow={canHumanClaimNow}
          claimTimer={claimTimer}
          claimTimeout={claimTimeoutMs}
          turnTimer={turnTimer}
          turnTimeout={turnTimeoutMs}
        />

        {/* Player info bar */}
        <div className="flex items-center justify-between border-b border-border/25 px-1 pb-2 md:px-2">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <span className="shrink-0 rounded-md border border-highlight/35 bg-highlight/10 px-1.5 py-0.5 font-display text-[9px] font-bold text-highlight md:text-[10px]">
              {humanPlayer.seatWind.toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate font-sans text-sm font-semibold text-foreground md:text-base">{humanPlayer.name}</p>
              {humanPlayer.isDealer && (
                <p className="font-display text-[9px] font-semibold text-accent">Dealer</p>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4 font-sans text-xs md:text-sm">
            {onSortHand && (
              <button
                type="button"
                onClick={onSortHand}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-border/40 bg-surface/50 px-2.5 py-0.5 font-sans text-muted-foreground transition-colors duration-fast hover:text-foreground"
                aria-label="Sort hand by suit and number"
              >
                <ArrowDownUp className="h-3 w-3" aria-hidden />
                Sort
              </button>
            )}
            {humanPlayer.flowers.length > 0 && (
              <GlossaryTerm term="Bonus Tile">
                <span className="rounded-full border border-highlight/25 bg-highlight/10 px-2 py-0.5 text-highlight">
                  Bonus ×{humanPlayer.flowers.length}
                </span>
              </GlossaryTerm>
            )}
            <span className="rounded-full border border-info/25 bg-info/10 px-2.5 py-0.5 font-display tabular-nums text-info">
              {humanPlayer.score}
            </span>
          </div>
        </div>

        {/* Beginner Assist legend. Only Good and OK carry a printed label on
            the tile itself — Keep is the majority state, so its colour has to
            do the work alone. These three classes must stay in step with
            TUTOR_COLORS in RetroTile; both sides resolve the same tokens. */}
        {tileClassifications && tileClassifications.size > 0 && (
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-1 text-center font-sans text-[9px] text-muted-foreground md:text-xs">
            <span>
              <span className="font-semibold text-success">Good</span> strong discard
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="font-semibold text-accent">OK</span> neutral
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="font-semibold text-destructive">Keep</span> useful tile
            </span>
          </div>
        )}

        {/* Shanten Heat legend */}
        {heatOverlays && heatOverlays.size > 0 && (
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 px-1 text-center font-sans text-[9px] text-muted-foreground md:text-xs">
            <span>
              <span className="font-semibold" style={{ color: 'hsl(240, 70%, 50%)' }}>Blue</span> tenpai after discard
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="font-semibold" style={{ color: 'hsl(120, 70%, 50%)' }}>Green</span> close
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="font-semibold" style={{ color: 'hsl(0, 70%, 50%)' }}>Red</span> far from winning
            </span>
            <span className="text-border">·</span>
            <span>
              <span className="font-semibold text-muted-foreground">Grey</span> all equal
            </span>
          </div>
        )}

        {/* Tenpai badge — persistent across all phases in easy mode */}
        {tenpaiStatus?.isTenpai && (
          <div className="text-center">
            <GlossaryTerm term="Tenpai">
              <span className="inline-flex items-center gap-1 rounded-full border border-success/35 bg-success/10 px-3 py-1 font-display text-[9px] font-semibold text-success md:text-[10px]">
                Tenpai · one tile away
              </span>
            </GlossaryTerm>
            {tenpaiStatus.waits.length > 0 && tenpaiStatus.waits[0] !== 'Already winning!' && (
              <span className="mt-1 block font-sans text-[10px] text-info md:text-xs">
                Waiting: {tenpaiStatus.waits.slice(0, 3).join(', ')}
                {tenpaiStatus.waits.length > 3 && ` +${tenpaiStatus.waits.length - 3} more`}
              </span>
            )}
          </div>
        )}

        {/* Player hand — wraps to two rows on narrow portrait screens (PlayerHand.tsx) */}
        <div className="w-full max-w-full">
          <PlayerHand
            tiles={humanPlayer.hand}
            selectedTileId={selectedTileId}
            suggestedTileId={suggestedTileId}
            onTileSelect={onTileSelect}
            lastDrawnTileId={gameState.lastDrawnTile?.id}
            disabled={!isHumanTurn || gameState.turnPhase !== 'discard'}
            tileClassifications={tileClassifications}
            heatOverlays={heatOverlays}
          />
        </div>

        {/* Player exposed melds */}
        {humanPlayer.melds.length > 0 && (
          <div className="flex justify-center">
            <ExposedMelds melds={humanPlayer.melds} size="md" anchorId={humanPlayer.id} />
          </div>
        )}
        </div>
      </div>
      </div>
    </div>
  );
}
