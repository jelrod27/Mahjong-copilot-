'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import ExposedMelds from '@/components/game/ExposedMelds';
import PlayerHand from '@/components/game/PlayerHand';
import RetroTile from '@/components/game/RetroTile';
import { TileDisplayProvider } from '@/components/game/TileDisplayContext';
import { TilePaletteProvider } from '@/components/game/TilePaletteContext';
import { canActInClaimWindow, canDeclareSelfDrawnWin } from '@/engine/turnManager';
import { tileKey, tilesMatch } from '@/models/Tile';
import type { Intent, RoomView } from '@/online/protocol';

interface Props {
  room: RoomView;
  act: (action: Intent) => void;
  disabled: boolean;
}

export default function OnlineHand({ room, act, disabled }: Props) {
  const [pick, setPick] = useState<{ turn: number; id: string }>();
  const { game, viewer, seats, claims } = room;
  if (!game) return null;

  const player = game.players[viewer];
  const discarding = game.turnPhase === 'discard' && game.currentPlayerIndex === viewer;
  const claiming = canActInClaimWindow(game, player.id);
  const turn = room.revision;
  const selected = discarding && pick?.turn === turn && player.hand.find(t => t.id === pick.id);
  const kongs = discarding ? player.hand.filter((tile, index) =>
    player.hand.findIndex(t => tilesMatch(t, tile)) === index && (
      player.hand.filter(t => tilesMatch(t, tile)).length === 4 ||
      player.melds.some(m => m.type === 'pung' && tilesMatch(m.tiles[0], tile))
    )) : [];
  const status = claiming ? 'Claim or pass' : discarding ? 'Choose a discard'
    : game.turnPhase === 'claim' ? 'Waiting for claims'
      : game.players[game.currentPlayerIndex].name + ' is playing';
  const last = game.players.find(p => p.id === game.lastDiscardedBy);
  const hand = [...player.hand].sort((a, b) => {
    if (a.id === game.lastDrawnTile?.id) return 1;
    if (b.id === game.lastDrawnTile?.id) return -1;
    return tileKey(a).localeCompare(tileKey(b));
  });

  return (
    <TilePaletteProvider>
      <TileDisplayProvider showNumerals>
        <section className="night-hand">
          <header>
            <h1 className="night-label">{room.cup ? 'Cup ' + (room.cup.completed + 1) + '/4' : 'Hand ' + room.handNumber} · {game.wall.length} in wall</h1>
            <span className="night-note">{room.humansAtDeal} human{room.humansAtDeal === 1 ? '' : 's'} · {4 - room.humansAtDeal} NPC{room.humansAtDeal === 3 ? '' : 's'} at deal</span>
          </header>
          {room.lastResult && (
            <p className="night-note">
              Hand {room.lastResult.hand} · {room.lastResult.winner
                ? room.lastResult.winner + ' won with ' + room.lastResult.faan + ' faan' : 'Draw'}
              {' · Seat change '}{room.lastResult.changes[viewer]} pts
            </p>
          )}
          <div className="night-board">
            {game.players.map((p, i) => (
              <div key={p.id} className="night-row" aria-current={i === game.currentPlayerIndex && game.turnPhase !== 'claim'}>
                <div>
                  <b>{p.name}{viewer === i && ' (you)'}</b>
                  <p>{p.seatWind} · {seats[i].waiting ? 'NPC' : seats[i].disconnected ? 'NPC cover' : seats[i].npc ? 'NPC' : 'Guest'}</p>
                  <p title={p.flowers.map(t => t.nameEnglish).join(', ')}>{p.hand.length} tiles · {p.flowers.length} bonus</p>
                </div>
                <div>
                  <ExposedMelds melds={p.melds} />
                  <div className="night-discards" role="group" aria-label={p.name + ' discards'}>
                    {game.playerDiscards[p.id]?.map(tile => <RetroTile key={tile.id} tile={tile}
                      isLastDiscarded={tile.id === game.lastDiscardedTile?.id} />)}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="night-decision">
            <div aria-live="polite">
              <strong>{status}</strong>
              {last && game.lastDiscardedTile &&
                <p className="night-note">{last.name} {game.isRobKongOpportunity ? 'declared kong on' : 'discarded'} {game.lastDiscardedTile.nameEnglish}</p>}
            </div>
            {(discarding || claiming) && <b role="timer">{Math.ceil(room.remainingMs / 1000)}s</b>}
          </div>
          <div className="night-actions">
            {claiming && <>
              {claims.flatMap(({ claimType, tilesFromHand }) =>
                tilesFromHand.map((tiles, i) => (
                  <Button key={claimType + i} className="night-primary" disabled={disabled}
                    onClick={() => act({ type: 'CLAIM', claimType, tileIds: claimType === 'win' ? [] : tiles.map(t => t.id) })}>
                    {claimType === 'chow' ? 'Chow ' + tiles.map(t => t.number).join(' + ') : claimType}
                  </Button>
                )))}
              <Button className="night-secondary" disabled={disabled} onClick={() => act({ type: 'PASS' })}>Pass</Button>
            </>}
            {discarding && <>
              {canDeclareSelfDrawnWin(game, viewer) && <Button className="night-primary" disabled={disabled}
                onClick={() => act({ type: 'DECLARE_WIN' })}>Declare win</Button>}
              {kongs.map(tile => <Button key={tile.id} className="night-secondary" disabled={disabled}
                onClick={() => act({ type: 'DECLARE_KONG', tileId: tile.id })}>Kong · {tile.nameEnglish}</Button>)}
              <Button className="night-primary" disabled={disabled || !selected}
                onClick={() => selected && act({ type: 'DISCARD', tileId: selected.id })}>
                Discard {selected && selected.nameEnglish}
              </Button>
            </>}
          </div>
          <PlayerHand tiles={hand} disabled={disabled || !discarding} lastDrawnTileId={game.lastDrawnTile?.id}
            selectedTileId={selected ? selected.id : undefined} onTileSelect={tile => setPick({ turn, id: tile.id })} />
        </section>
      </TileDisplayProvider>
    </TilePaletteProvider>
  );
}
