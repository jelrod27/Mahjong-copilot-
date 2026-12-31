'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { NPCS } from '@/content/npcs';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import { canActInClaimWindow } from '@/engine/turnManager';
import { TileType, tilesMatch, type Tile } from '@/models/Tile';
import type { GameState } from '@/models/GameState';
import type { GameController } from './useGameController';
import { useTileVoicePreference } from './useTileVoiceCallouts';
import ActionBar from './ActionBar';
import ConcealedCount from './ConcealedCount';
import DiscardPool from './DiscardPool';
import ExposedMelds from './ExposedMelds';
import TableAudioControls from './TableAudioControls';
import PlayerHand from './PlayerHand';
import RetroTile from './RetroTile';
import styles from './GuidedBoard.module.css';

function explainSuggestion(tile: Tile, hand: Tile[]) {
  const others = hand.filter(t => t.id !== tile.id);
  if (others.some(t => tilesMatch(t, tile))) {
    return 'You have another copy. Before deciding, check which pair you want to keep.';
  }
  if (tile.type === TileType.HONOR) {
    return 'It stands alone. Winds and dragons need matching tiles and cannot form runs.';
  }
  if (others.some(t => t.suit === tile.suit && Math.abs(t.number! - tile.number!) <= 2)) {
    return 'It has a possible partner. Look for other runs or matching groups you can keep together.';
  }
  return 'It has no match and no nearby number in its suit to start a run.';
}

/** Untimed solo practice. The controller still owns every draw, claim and discard. */
export default function GuidedBoard({ game, controller, onDiscard }: {
  game: GameState;
  controller: GameController;
  onDiscard: () => boolean;
}) {
  const header = useRef<HTMLElement>(null);
  const [showHint, setShowHint] = useState(false);
  const showTileVoice = useTileVoicePreference() !== 'off';
  const [you, ...rivals] = game.players;
  const actor = game.players[game.currentPlayerIndex];
  const discarder = game.players.find(p => p.id === game.lastDiscardedBy);
  const discardTurn = actor === you && game.turnPhase === 'discard';
  const canClaim = controller.claimOptions.length > 0 && canActInClaimWindow(game, you.id);
  const selected = you.hand.find(t => t.id === controller.selectedTileId);
  const suggestion = you.hand.find(t => t.id === controller.suggestedTileId);
  const headline = canClaim ? 'Take the discard?'
    : discardTurn ? controller.canDeclareWin ? 'You can win!' : 'Pick a tile to discard.'
    : game.turnPhase === 'claim' ? 'Checking for claims…'
    : actor === you ? 'Drawing a tile…' : `${actor.name}’s turn`;

  return (
    <div className={styles.paper} data-testid="game-board-root">
      <header ref={header} className="flex items-center justify-between gap-2 border-b px-4 py-3 text-sm font-semibold sm:px-8">
        <Link href="/play" className="shrink-0 py-2">← Play menu</Link>
        <span className="text-center text-balance">Guided hand · Untimed</span>
        <TableAudioControls header={header} />
      </header>
      <div className={`${styles.table} mx-auto w-full max-w-5xl space-y-4 px-3 py-4 text-center roomy:space-y-6 roomy:py-10`}>
        <div className="grid grid-cols-3 gap-1 text-xs font-medium sm:text-sm">
          {rivals.map(rival => {
            const npc = Object.values(NPCS).find(n => n.name === rival.name);
            return (
              <span key={rival.id} className="flex min-w-0 items-center justify-center gap-1" aria-current={rival === actor && game.turnPhase !== 'claim' ? true : undefined}>
                {npc && (
                  <span className="hidden overflow-hidden rounded-full bg-[#eedcbb] min-[390px]:block shrink-0 [&_svg]:size-7 sm:[&_svg]:size-10" aria-hidden>
                    <CharacterPortrait character={npc.id} emotion={rival === actor ? 'thinking' : 'idle'} framing="face" showAura={false} />
                  </span>
                )}
                <span className="min-w-0 text-left">
                  <span className="block truncate">{rival.name} · NPC</span>
                  <ConcealedCount count={rival.hand.length} />
                </span>
              </span>
            );
          })}
        </div>

        <div role="status" data-testid="game-phase-banner">
          <h1 className="font-display text-2xl font-semibold tracking-tight roomy:text-5xl">{headline}</h1>
          <p className="mx-auto mt-2 max-w-md text-sm sm:text-base">
            {canClaim ? 'Use this tile to complete a group or win. Pass to leave it on the table.'
              : discardTurn && controller.canDeclareWin ? 'Choose Mahjong to declare your winning hand.'
              : discardTurn ? 'Look for runs and pairs to keep. Tap one tile, then confirm.'
              : 'Aim for four groups of three and a pair. You draw automatically.'}
          </p>
          {game.lastDiscardedTile && discarder && (
            <div className="mt-3 flex items-center justify-center gap-2 text-sm">
              <RetroTile tile={game.lastDiscardedTile} size="lg" />
              {discarder.name} discarded {showTileVoice && `${game.lastDiscardedTile.nameChinese} `}{game.lastDiscardedTile.nameEnglish}
            </div>
          )}
        </div>

        <div className="pt-2">
          <PlayerHand
            tiles={you.hand}
            onTileSelect={controller.selectTile}
            selectedTileId={selected?.id}
            suggestedTileId={showHint && discardTurn ? suggestion?.id : undefined}
            lastDrawnTileId={game.lastDrawnTile?.id}
            disabled={!discardTurn}
          />
          {you.melds.length > 0 && (
            <div className="mt-3 flex justify-center"><ExposedMelds melds={you.melds} size="xs" /></div>
          )}
        </div>

        {(discardTurn || canClaim) && (
          <ActionBar
            canDiscard={!!selected}
            selectedTileName={selected?.nameEnglish}
            canDeclareKong={controller.canDeclareKong}
            kongOptions={controller.kongOptions}
            canDeclareWin={controller.canDeclareWin}
            claimOptions={controller.claimOptions}
            discardedTile={game.lastDiscardedTile}
            onDiscard={onDiscard}
            onKong={controller.declareKong}
            onWin={controller.declareWin}
            onClaimBest={controller.claimBest}
            onSubmitChow={controller.submitChow}
            onPass={controller.pass}
            turnPhase={game.turnPhase}
            isHumanTurn={actor === you}
            canClaimNow={canClaim}
            claimTimeout={controller.claimTimeoutMs}
            hintButton={suggestion && (
              <button
                type="button"
                className="min-h-11 px-2 text-sm font-semibold underline underline-offset-4"
                aria-expanded={showHint}
                onClick={() => setShowHint(!showHint)}
              >
                {showHint ? 'Hide hint' : 'Ask Copilot'}
              </button>
            )}
          />
        )}
        {showHint && discardTurn && suggestion && (
          <p role="status" className="mx-auto max-w-lg text-sm sm:text-base">
            <strong>Try {suggestion.nameEnglish}.</strong> {explainSuggestion(suggestion, you.hand)}
          </p>
        )}

        <div className="mx-auto flex max-w-lg justify-between gap-2 border-t pt-2 text-sm">
          <button type="button" onClick={controller.sortHand} className="min-h-11 px-2 font-semibold">Sort tiles</button>
          <span className="self-center">East · {game.wall.length} tiles left</span>
        </div>
        <section aria-label="Discards and exposed groups" className="mx-auto max-w-2xl text-left text-sm">
          <h2 className="py-2 text-center font-semibold">Discards and exposed groups</h2>
          <DiscardPool
            discards={game.discardPile}
            lastDiscardedTile={game.lastDiscardedTile}
            playerDiscards={game.playerDiscards}
            playerNames={Object.fromEntries(game.players.map(p => [p.id, p.name]))}
            players={rivals}
          />
        </section>
      </div>
    </div>
  );
}
