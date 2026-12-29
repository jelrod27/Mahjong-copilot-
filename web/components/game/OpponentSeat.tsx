'use client';

import { useEffect, useRef, useState } from 'react';
import { Flower2, ChevronRight } from 'lucide-react';
import type { GameState, Player } from '@/models/GameState';
import { WindTile } from '@/models/Tile';
import ConcealedCount from './ConcealedCount';
import ExposedMelds from './ExposedMelds';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import { useNpcEmotion } from '@/components/npc/useNpcEmotion';
import { NPCS, NpcId, NpcEmotion } from '@/content/npcs';

/** Emotions that warrant a one-shot wiggle animation when entered. */
const REACTIVE_EMOTIONS: ReadonlySet<NpcEmotion> = new Set([
  'smug',
  'surprised',
  'triumphant',
  'frustrated',
]);

interface OpponentSeatProps {
  player: Player;
  position: 'left' | 'top' | 'right';
  isCurrentTurn: boolean;
  /** Which NPC character backs this seat. Determines portrait + voice. */
  npcId: NpcId;
  gameState: GameState;
  playerIndex: number;
  /** Mobile compact mode: three seats share the top of the table. */
  compact?: boolean;
  /** Cumulative match score shown on the desktop plaque. */
  score?: number;
}

const WIND_LABELS: Record<WindTile, string> = {
  [WindTile.EAST]: 'E',
  [WindTile.SOUTH]: 'S',
  [WindTile.WEST]: 'W',
  [WindTile.NORTH]: 'N',
};

export default function OpponentSeat({
  player,
  position,
  isCurrentTurn,
  npcId,
  gameState,
  playerIndex,
  compact = false,
  score,
}: OpponentSeatProps) {
  const npc = NPCS[npcId];
  const { emotion, voiceLine, eventNonce } = useNpcEmotion(gameState, playerIndex, npcId);
  const tileCount = player.hand.length;

  // Replay a one-shot wiggle animation on every reactive event — using an
  // incrementing key forces React to remount the wrapper so the CSS animation
  // restarts cleanly. We key on both emotion changes and the event nonce so
  // back-to-back same-emotion events (e.g. two claims in a row) still wiggle.
  const [reactKey, setReactKey] = useState(0);
  const prevEmotionRef = useRef<NpcEmotion>(emotion);
  const prevNonceRef = useRef(eventNonce);
  useEffect(() => {
    if (
      REACTIVE_EMOTIONS.has(emotion) &&
      (emotion !== prevEmotionRef.current || eventNonce !== prevNonceRef.current)
    ) {
      setReactKey(k => k + 1);
    }
    prevEmotionRef.current = emotion;
    prevNonceRef.current = eventNonce;
  }, [emotion, eventNonce]);

  const haloClass = isCurrentTurn ? 'animate-ai-thinking-halo' : '';
  // An opponent with 3+ exposed melds is one or two tiles from a win — make
  // the table feel it.
  const isDangerous = player.melds.length >= 3;
  const dangerRing = isDangerous ? 'ring-2 ring-destructive/50 shadow-[0_0_16px_rgba(199,91,74,0.4)]' : '';

  const seatLabel = `${npc.name}, ${player.seatWind} seat`;
  const count = <ConcealedCount count={tileCount} className="block whitespace-nowrap text-xs leading-5 text-foreground" />;
  const flowers = player.flowers.length > 0 && (
    <span className="flex items-center text-highlight">
      <Flower2 className="size-3" aria-hidden />
      {player.flowers.length}<span className="sr-only"> bonus</span>
    </span>
  );

  // In short landscape each seat can be only 70px wide. Keep the name
  // and count together, giving up the portrait before either line clips.
  if (compact) {
    return (
      <div
        role="group"
        aria-label={seatLabel}
        aria-current={isCurrentTurn || undefined}
        className={`@container flex min-w-0 flex-1 items-center justify-center gap-0.5 rounded-md bg-black/30 py-0.5 ${
          isCurrentTurn ? 'ring-2 ring-highlight' : dangerRing
        }`}
        data-testid={`opponent-seat-${npcId}`}
        data-seat-anchor={player.id}
      >
        <div className={`relative hidden shrink-0 @min-[102px]:block ${haloClass}`} data-testid={`portrait-wrapper-${npcId}`}>
          <div key={reactKey} className="animate-portrait-react [&>*]:size-7 @min-[115px]:[&>*]:size-8">
            <CharacterPortrait character={npcId} emotion={emotion} size="sm" framing="face" />
          </div>
        </div>
        {voiceLine && <span role="status" className="sr-only">{voiceLine}</span>}
        <div className="min-w-0 @min-[115px]:mx-1">
          <div className="flex items-center gap-0.5 text-xs font-semibold text-foreground @min-[115px]:gap-1">
            <span className="text-highlight">{WIND_LABELS[player.seatWind]}</span>
            {/* Drop Parlour titles (Auntie Pearl, Master Jin) on the small plaque. */}
            <span className="truncate">{npc.name.split(' ').at(-1)}</span>
          </div>
          {count}
        </div>
        <div className="flex shrink-0 flex-col items-end text-caption text-muted-foreground tabular-nums empty:hidden">
          {player.melds.length > 0 && (
            <span>
              {player.melds.length}<span aria-hidden>m</span>
              <span className="sr-only">{player.melds.length === 1 ? ' meld' : ' melds'}</span>
            </span>
          )}
          {flowers}
        </div>
      </div>
    );
  }

  // The desktop plaque is also the seat anchor for tile flights.
  return (
    <div
      role="group"
      aria-label={seatLabel}
      aria-current={isCurrentTurn || undefined}
      className={`seat-plaque relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2.5 transition-all duration-300 ${
        isCurrentTurn
          ? 'ring-2 ring-highlight/60 shadow-[0_0_18px_rgba(245,183,49,0.35)]'
          : dangerRing
      }`}
      data-testid={`opponent-seat-${npcId}`}
      data-seat-anchor={player.id}
    >
      {/* Anchor speech to the plaque edge so it cannot cover the count. */}
      {voiceLine && <SpeechBubble line={voiceLine} position={position} />}
      <div
        className={`seat-plaque-portrait ${position === 'top' ? 'row-span-2' : ''} ${haloClass}`}
        data-testid={`portrait-wrapper-${npcId}`}
      >
        <div key={reactKey} className="animate-portrait-react">
          <CharacterPortrait character={npcId} emotion={emotion} size="sm" framing="face" />
        </div>
      </div>

      <div className="min-w-0">
        {/* Name + wind + turn cue */}
        <div
          className={`flex items-center gap-1 font-display text-xs ${
            isCurrentTurn ? 'text-info ds-text-glow' : 'text-foreground'
          }`}
        >
          <span className="text-highlight">{WIND_LABELS[player.seatWind]}</span>
          <span className="truncate">{npc.name}</span>
          {isCurrentTurn && <ChevronRight className="h-3 w-3 shrink-0 animate-blink text-info" aria-hidden />}
        </div>

        {count}
        <div className="flex flex-wrap items-center gap-x-2 text-xs tabular-nums">
          {flowers}
          {typeof score === 'number' && (
            <span className="text-info">{score} pts</span>
          )}
        </div>
      </div>

      {/* Use the whole side plaque for two three-tile groups per row. */}
      {player.melds.length > 0 && (
        <div className={`mt-1 ${position === 'top' ? '' : 'col-span-2 [--tile-base-w:31px]'}`}>
          <ExposedMelds melds={player.melds} size="xs" anchorId={player.id} />
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────
   Speech bubbles
   ───────────────────────────────────────── */

function SpeechBubble({ line, position }: { line: string; position: OpponentSeatProps['position'] }) {
  const opensRight = position !== 'right';
  return (
    <div
      className={`absolute top-2 ${
        opensRight ? 'left-full ml-2' : 'right-full mr-2'
      } ${position === 'top' ? 'max-w-[180px]' : 'max-w-24'} z-20 w-max max-xl:sr-only animate-bubble-pop pointer-events-none`}
      role="status"
      aria-live="polite"
    >
      <div className="relative bg-background border-2 border-info/60 rounded-lg px-2 py-1.5 text-xs leading-snug text-foreground shadow-[0_0_12px_rgba(69,183,209,0.3)]">
        {line}
        <div
          className={`absolute top-3 ${
            opensRight ? '-left-1.5' : '-right-1.5'
          } w-3 h-3 bg-background border-l-2 border-b-2 border-info/60 ${
            opensRight ? 'rotate-45' : 'rotate-[-135deg]'
          }`}
        />
      </div>
    </div>
  );
}
