'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Flower2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import ConcealedCount from '@/components/game/ConcealedCount';
import DiscardPool from '@/components/game/DiscardPool';
import { useTileVoiceCallouts, useTileVoicePreference } from '@/components/game/useTileVoiceCallouts';
import TableAudioControls from '@/components/game/TableAudioControls';
import PlayerHand from '@/components/game/PlayerHand';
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
  const header = useRef<HTMLElement>(null);
  const [pick, setPick] = useState<{ turn: number; id: string }>();
  const { game, viewer, seats, claims } = room;
  const voice = useTileVoicePreference();
  useTileVoiceCallouts(game, voice, game?.players[viewer].id ?? '');
  // The lobby's Deal button can be below the fold on a short phone.
  useLayoutEffect(() => {
    if (window.scrollY) window.scrollTo(0, 0);
  }, []);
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
          <header ref={header}>
            <h1 className="night-label">
              {room.cup ? 'Cup ' + (room.cup.completed + 1) + '/4' : 'Hand ' + room.handNumber}
              <span> · </span>
              <span className="whitespace-nowrap">Wall {game.wall.length}</span>
            </h1>
            <span className="night-self">
              <b>{player.name} (you)</b>
              <span title={player.flowers.map(t => t.nameEnglish).join(', ')}>
                {player.seatWind} · {player.hand.length} {player.hand.length === 1 ? 'tile' : 'tiles'} · {player.flowers.length} bonus
              </span>
            </span>
            <TableAudioControls header={header} />
          </header>
          <div className="night-opponents">
            {game.players.map((p, i) => i !== viewer && (
              <div key={p.id} className="night-row" role="group" aria-label={p.name + ', ' + p.seatWind + ' seat'}
                aria-current={(i === game.currentPlayerIndex && game.turnPhase !== 'claim') || undefined}>
                <b title={p.name}>{p.name}</b>
                <ConcealedCount className="night-count" count={p.hand.length} />
                <span className="night-seat">
                  {p.seatWind[0].toUpperCase()} · {seats[i].waiting ? 'NPC' : seats[i].disconnected ? 'NPC cover' : seats[i].npc ? 'NPC' : 'Guest'}
                </span>
                {p.flowers.length > 0 && (
                  <span className="night-bonus" title={p.flowers.map(t => t.nameEnglish).join(', ')}>
                    <Flower2 size={14} aria-hidden />{p.flowers.length}<span className="sr-only"> bonus</span>
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="night-board" data-discard-scroller tabIndex={0} role="group" aria-label="Discard pool">
            <DiscardPool
              discards={game.discardPile}
              lastDiscardedTile={game.lastDiscardedTile}
              claimHighlight={claiming}
              playerDiscards={game.playerDiscards}
              playerNames={Object.fromEntries(game.players.map(p => [p.id, p.name]))}
              players={game.players}
            />
          </div>
          <div className="night-decision">
            <div aria-live="polite">
              <strong>{status}</strong>
              {last && game.lastDiscardedTile &&
                <p className="night-note">
                  <span>{last.name}</span> {game.isRobKongOpportunity ? 'declared kong on' : 'discarded'}{' '}
                  {voice !== 'off' && game.lastDiscardedTile.nameChinese + ' '}{game.lastDiscardedTile.nameEnglish}
                </p>}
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
        <p className="night-note">{room.humansAtDeal} human{room.humansAtDeal === 1 ? '' : 's'} · {4 - room.humansAtDeal} NPC{room.humansAtDeal === 3 ? '' : 's'} at deal</p>
        {room.lastResult && (
          <p className="night-note">
            Hand {room.lastResult.hand} · {room.lastResult.winner
              ? room.lastResult.winner + ' won with ' + room.lastResult.faan + ' faan' : 'Draw'}
            {' · Seat change '}{room.lastResult.changes[viewer]} pts
          </p>
        )}
      </TileDisplayProvider>
    </TilePaletteProvider>
  );
}
