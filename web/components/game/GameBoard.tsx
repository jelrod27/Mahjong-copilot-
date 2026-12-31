'use client';

import { useState, useEffect, useRef, useMemo, useReducer } from 'react';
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
import { discardLabel } from './discardLabel';
import GameHUD, { type PracticeControls } from './GameHUD';
import PracticeHints, { lowerRiskDiscards } from './PracticeHints';
import ActionBar from './ActionBar';
import { useDiscardFocus } from './useDiscardFocus';
import ExposedMelds from './ExposedMelds';
import TutorPanel from './TutorPanel';
import GlossaryTerm from './GlossaryTerm';
import FaanMeter from './FaanMeter';
import DiscardReadingPanel from './DiscardReadingPanel';
import MobileCoachDrawer from './MobileCoachDrawer';
import GameToast, { GameActionAnnouncement } from './GameToast';
import TileFlightLayer from './TileFlightLayer';
import { ArrowDownUp, Flower2 } from 'lucide-react';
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
  confirmLeave: () => boolean;
  gameState: GameState;
  match?: MatchState | null;
  practice?: PracticeControls;
  tableNotice?: string;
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
  claimOptions?: AvailableClaim[];
  claimTimer?: number;
  claimTimeoutMs?: number;
  turnTimer?: number;
  turnTimeoutMs?: number;
  /** Parlour floor matches pin specific NPCs to seats (overrides roster). */
  npcSeatsOverride?: Record<'left' | 'top' | 'right', NpcId>;
}

export default function GameBoard({
  gameState, match, practice, confirmLeave, tableNotice, humanPlayerId, selectedTileId, suggestedTileId, tutorAdvice,
  tenpaiStatus, tileClassifications, heatOverlays, faanProjection,
  onTileSelect, onSortHand, onDiscard, onKong, onWin, onClaimBest, onSubmitChow, onPass,
  canDeclareKong = false, kongOptions = [], canDeclareWin = false, winShortfall,
  claimOptions = [], claimTimer,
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
  const [toastNotification, announceToast] = useReducer(
    (prev: { id: number; message: string | null; discard: boolean }, event: { message: string; discard: boolean }) =>
      ({ id: prev.id + 1, ...event }),
    { id: 0, message: null, discard: false },
  );
  const prevDiscardRef = useRef<string | undefined>(undefined);
  const prevMeldCountsRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const lastTileId = gameState.lastDiscardedTile?.id;
    if (lastTileId && lastTileId !== prevDiscardRef.current) {
      prevDiscardRef.current = lastTileId;
      const discarder = gameState.players.find(p => p.id === gameState.lastDiscardedBy);
      if (discarder && discarder.id !== humanPlayerId) {
        // Announces a transition, not a derived value: this fires on the edge
        // where a discard first appears, tracked through the refs above. No
        // render-time expression reproduces "this just changed".
        const action = gameState.isRobKongOpportunity ? 'added to a Kong with' : 'discarded';
        announceToast({ message: `${discarder.name} ${action} ${gameState.lastDiscardedTile?.nameEnglish}`, discard: true });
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
        announceToast({ message: `${player.name} claimed ${meldName}${tileDescription}`, discard: false });
        break; // Only toast first new meld per render cycle
      }
    }
    prevMeldCountsRef.current = Object.fromEntries(
      gameState.players.map(p => [p.id, p.melds.length])
    );
  }, [
    gameState.lastDiscardedTile,
    gameState.lastDiscardedBy,
    gameState.isRobKongOpportunity,
    gameState.players,
    humanPlayerId,
  ]);

  const discardTurn = isHumanTurn && gameState.turnPhase === 'discard';
  const { rackRef, discard } = useDiscardFocus(discardTurn, onDiscard);
  const canDiscard = discardTurn && !!selectedTileId;
  const selectedTile = humanPlayer.hand.find(tile => tile.id === selectedTileId);
  // True while the human still owes an answer to an open claim window. The
  // window is simultaneous, so this is an eligibility question, not a turn
  // question — `currentPlayerIndex` names the seat that will draw if every
  // claim is declined. Derived here rather than in useGameController so there
  // is a single definition: it depends only on gameState + humanPlayerId, both
  // already props.
  const canHumanClaimNow =
    gameState.phase === GamePhase.PLAYING &&
    canActInClaimWindow(gameState, humanPlayerId);
  const showClaimHighlight = claimOptions.length > 0 && canHumanClaimNow;

  const opponents = useMemo(
    () => gameState.players.filter(p => p.id !== humanPlayerId),
    [gameState.players, humanPlayerId],
  );
  const playerNames = useMemo(
    () => Object.fromEntries(gameState.players.map(p => [p.id, p.name])),
    [gameState.players],
  );

  // Cosmetic preferences: which roster fills the seats, which felt paints the
  // table. Both fall back to defaults if settings aren't yet hydrated.
  const rosterId = useAppSelector(s => s.settings.npcRoster);
  const feltId = useAppSelector(s => s.settings.tableFelt);
  const showTileVoice = useAppSelector(s => s.settings.tileVoiceEnabled && s.settings.tileVoiceVolume > 0);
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
  const npcSeats = npcSeatsOverride ?? roster.seats;
  const seat = (position: 'left' | 'top' | 'right', offset: number) => {
    const playerIndex = (humanIndex + offset) % gameState.players.length;
    return { position, playerIndex, player: gameState.players[playerIndex], npcId: npcSeats[position] };
  };
  const seats = [seat('left', 3), seat('top', 2), seat('right', 1)];
  const [left, top, right] = seats;
  const renderSeat = (opponent: typeof left, compact = false) => (
    <OpponentSeat
      key={opponent.position}
      {...opponent}
      isCurrentTurn={gameState.turnPhase !== 'claim' && gameState.currentPlayerIndex === opponent.playerIndex}
      gameState={gameState}
      compact={compact}
      score={compact ? undefined : match?.playerScores?.[opponent.playerIndex]}
    />
  );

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

  const lowerRisk = useMemo(
    () => practice?.showHints ? lowerRiskDiscards(gameState, humanIndex) : undefined,
    [gameState, humanIndex, practice?.showHints],
  );
  const practiceHints = lowerRisk && (
    <PracticeHints lowerRiskIds={lowerRisk} game={gameState} humanPlayerIndex={humanIndex} canDeclareWin={canDeclareWin} />
  );
  const tutor = tutorAdvice && !winShortfall && (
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
  );
  const suggested = humanPlayer.hand.find(tile => tile.id === suggestedTileId);
  const lastDiscard = discardLabel(gameState, showTileVoice);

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
      {/* HUD strip — one slim bar on every breakpoint */}
      <div className="game-hud-row relative z-10 px-2 pt-1 md:px-3 md:pt-2" style={{ flex: '0 0 auto' }}>
        {tableNotice && <p className="pb-1 text-center text-[10px] text-highlight">{tableNotice}</p>}
        <GameHUD
          confirmLeave={confirmLeave}
          practice={practice}
          wallCount={gameState.wall.length}
          prevailingWind={gameState.prevailingWind}
          turnPhase={gameState.turnPhase}
          handNumber={match?.handNumber}
          matchMode={match?.mode}
        />
      </div>

      {/* Mobile: compact seat bar + collapsible coach drawer */}
      <div className="game-seat-row relative z-10 px-1 py-0.5 roomy:hidden" style={{ flex: '0 0 auto' }}>
        <div className="flex items-center justify-between gap-0.5" data-proto-mobile-seats /* PROTOTYPE */>
          {seats.map(opponent => renderSeat(opponent, true))}
        </div>
      </div>

      {/* The table: ONE surface holding seats, discard sea, and guidance.
          Desktop replaces the old three-column scatter (HUD card, vertical
          tile strips, floating pool) with rim plaques around a shared felt. */}
      <div className="game-table-region relative z-10 flex min-h-0 flex-1 px-1 pb-1 roomy:px-3 roomy:pb-2">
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
            npcSeats={protoVariant.three === 'max'
              ? Object.fromEntries(seats.map(({ player, npcId }) => [player.id, npcId]))
              : undefined}
          />
        )}
        {/* PROTOTYPE: seats follow their 3D position instead of the DOM rim,
            which is what stopped them clipping off the canvas edges. */}
        {protoVariant.three === 'max' && (
          <div className="proto-seat-layer">
            {seats.map(opponent => {
              const { player } = opponent;
              const at = protoSeatAnchors[player.id];
              if (!at) return null;
              return (
                <div key={player.id} style={{ left: at.x, top: at.y }}>
                  {renderSeat(opponent)}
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
          <div className="hidden roomy:flex justify-center pt-2" style={{ flex: '0 0 auto' }}>
            {renderSeat(top)}
          </div>
          )}

          <div className="flex min-h-0 flex-1 items-stretch gap-2 px-1 md:px-2">
            {/* Left rim seat */}
            {protoVariant.three !== 'max' && (
            <div className="hidden roomy:flex w-44 shrink-0 flex-col items-start justify-center">
              {renderSeat(left)}
            </div>
            )}

            {/* Center: phase pill + discard sea + tutor line */}
            <div className="game-table-center flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-1 roomy:gap-2">
              <GameActionAnnouncement message={toastNotification.message} eventId={toastNotification.id} />
              <MobileCoachDrawer
                game={gameState}
                humanPlayerId={humanPlayerId}
                faanProjection={faanProjection ?? null}
                suggestion={tutor ? suggested?.nameEnglish : undefined}
                lastDiscard={lastDiscard}
              >
                {tutor}
                {practiceHints}
              </MobileCoachDrawer>
              <div className="game-turn relative text-center" style={{ flex: '0 0 auto' }}>
                <GameToast
                  message={toastNotification.message}
                  eventId={toastNotification.id}
                  shownInBanner={toastNotification.discard && !!lastDiscard}
                />
                <div
                  data-testid="game-phase-banner"
                  role="status"
                  aria-live="polite"
                  className={`game-phase-pill max-w-[min(100%,22rem)] transition-all duration-normal ease-ds-out ${
                    isHumanTurn ? 'roomy:ring-2 roomy:ring-info/35 roomy:ring-offset-2 roomy:ring-offset-transparent' : ''
                  }`}
                >
                  <span className="font-display text-sm font-semibold text-highlight roomy:text-xs">
                    {phaseHeadline}
                  </span>
                  {lastDiscard && (
                    <span className="font-sans text-[13px] text-foreground roomy:hidden">
                      {lastDiscard}
                    </span>
                  )}
                  <span className="mt-0.5 hidden max-w-[18rem] font-sans text-[10px] leading-snug text-muted-foreground roomy:block">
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
                data-discard-scroller
                className="game-discards min-h-0 w-full max-w-2xl overflow-y-auto overscroll-contain"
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
                    players={opponents}
                  />
                )}
              </div>

              {tutor && (
                <div
                  tabIndex={0}
                  role="group"
                  aria-label="Discard tip"
                  className="hidden w-full max-w-xl max-h-24 overflow-y-auto roomy:block"
                  style={{ flex: '0 0 auto' }}
                  data-proto-tutor /* PROTOTYPE */
                >
                  {tutor}
                </div>
              )}
            </div>

            {/* Right rim seat + coach rail */}
            <div className="hidden roomy:flex w-44 shrink-0 min-h-0 flex-col items-end justify-center gap-2">
              {protoVariant.three !== 'max' && (
                <div className="max-w-full">{renderSeat(right)}</div>
              )}
              <div className="flex w-full min-h-0 flex-col gap-1 overflow-y-auto">
                {practiceHints}
                {faanProjection && <FaanMeter projection={faanProjection} minFaan={gameState.minFaan} />}
                <DiscardReadingPanel game={gameState} humanPlayerId={humanPlayerId} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom dock: actions, identity, hand */}
      <div
        className="game-dock-row relative z-10 mt-auto px-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 roomy:px-3"
        style={{ flex: '0 0 auto' }}
      >
        <div className="game-dock flex flex-col touch-manipulation gap-1 roomy:gap-3">
        {/* Player info bar */}
        <div className="game-player-info flex items-center justify-between border-b border-border/25 px-1 pb-1 roomy:px-2 roomy:pb-2">
          <div className="flex min-w-0 items-center gap-1 roomy:gap-3">
            <span className="shrink-0 rounded-md border border-highlight/35 bg-highlight/10 px-1.5 py-0.5 font-display text-[9px] font-bold text-highlight md:text-[10px]">
              {humanPlayer.seatWind.toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="game-player-name truncate font-sans text-sm font-semibold text-foreground md:text-base">{humanPlayer.name}</p>
              {humanPlayer.isDealer && (
                <p className="font-display text-[9px] font-semibold text-accent">Dealer</p>
              )}
            </div>
          </div>
          <div className="game-player-tools flex shrink-0 items-center gap-1 roomy:gap-4 font-sans text-xs roomy:text-sm">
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
                <span className="game-bonus rounded-full border border-highlight/25 bg-highlight/10 px-1 roomy:px-2 py-0.5 text-highlight">
                  <span>Bonus ×</span><Flower2 className="hidden size-3" aria-hidden />{humanPlayer.flowers.length}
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
          <div className="game-tile-legend flex flex-wrap justify-center gap-x-3 gap-y-1 px-1 text-center font-sans text-[9px] text-muted-foreground md:text-xs">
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
          <div className="game-tile-legend flex flex-wrap justify-center gap-x-3 gap-y-1 px-1 text-center font-sans text-[9px] text-muted-foreground md:text-xs">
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
          <div className="flex flex-wrap items-center justify-center gap-x-2 text-center roomy:block">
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

        {/* Player hand — wraps to two rows on narrow screens (PlayerHand.tsx) */}
        <div ref={rackRef} className="game-rack w-full max-w-full">
          <PlayerHand
            arrowNavigation
            lowerRiskIds={lowerRisk}
            tiles={humanPlayer.hand}
            selectedTileId={selectedTileId}
            suggestedTileId={suggestedTileId}
            onTileSelect={onTileSelect}
            lastDrawnTileId={gameState.lastDrawnTile?.id}
            disabled={!discardTurn}
            tileClassifications={tileClassifications}
            heatOverlays={heatOverlays}
          />

          {/* Player exposed melds */}
          {humanPlayer.melds.length > 0 && (
            <div className="game-exposed mt-1 roomy:mt-3 flex justify-center">
              <ExposedMelds melds={humanPlayer.melds} size="md" anchorId={humanPlayer.id} />
            </div>
          )}
        </div>

        {/* Put confirmation immediately after the rack in keyboard order.
            Keep the controls above it visually so they stay clear of the tiles. */}
        <div className="game-actions order-first empty:hidden">
          <ActionBar
            canDiscard={canDiscard}
            canDeclareKong={canDeclareKong}
            kongOptions={kongOptions}
            canDeclareWin={canDeclareWin}
            winShortfall={winShortfall}
            claimOptions={claimOptions}
            discardedTile={gameState.lastDiscardedTile}
            selectedTileName={selectedTile?.nameEnglish}
            onDiscard={discard}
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
        </div>
        </div>
      </div>
      </div>
    </div>
  );
}
