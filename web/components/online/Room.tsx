'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { track } from '@vercel/analytics';
import { Copy, Star } from 'lucide-react';
import RoomClub from '@/components/community/RoomClub';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import { Button } from '@/components/ui/button';
import soundManager from '@/lib/soundManager';
import { useParlourMusic } from '@/hooks/useParlourMusic';
import { REACTIONS, type RoomView } from '@/online/protocol';
import OnlineHand from './OnlineHand';
import { rememberSeat } from './roomStorage';
import { useRoom, type RoomCommand } from './useRoom';

const portraits = ['riko', 'mei', 'hana', 'yuki'] as const;

function Roster({ room }: { room: RoomView }) {
  return (
    <ol aria-label="Seat list" className="night-seats">
      {room.seats.map((seat, i) => (
        <li key={i} className={seat.guestId && !seat.disconnected ? 'night-person' : undefined}>
          <div className="night-avatar" aria-hidden>
            {!seat.guestId
              ? <CharacterPortrait character={portraits[i]} emotion="idle" size="md" framing="face" showAura={false} />
              : seat.name[0]}
          </div>
          <b>{seat.name}{i === room.viewer && ' (you)'}</b>
          <small>Seat {i + 1} · {seat.disconnected ? 'NPC cover' : !seat.guestId ? 'NPC' : i === room.host ? 'Host' : 'Guest'}</small>
        </li>
      ))}
    </ol>
  );
}

function RoomSummary({ room }: { room: RoomView }) {
  const { seats, game, scoring, phase } = room;
  const humans = seats.filter(s => s.guestId && !s.disconnected).length;
  const winner = game?.players.find(p => p.id === game.winnerId);
  if (phase === 'finished' && game) {
    return (
      <section role="status">
        <h1>{winner ? winner.name + ' won!' : 'Hand drawn'}</h1>
        {scoring && <p>{scoring.totalFan} faan · {scoring.totalPoints} points
          {scoring.fans.length > 0 && ' · ' + scoring.fans.map(f => f.name).join(', ')}</p>}
        <p className="night-note">Hand {room.handNumber} · {room.humansAtDeal} human players at the deal</p>
      </section>
    );
  }
  if (phase === 'playing') {
    return <><h1>Your seat is reserved.</h1><p>You’ll join the next hand. An NPC is playing this one.</p></>;
  }
  return (
    <>
      <h1>{['', 'One player.', 'Two players.', 'Three players.', 'Four players.'][humans]}<br />
        <em>{['', 'Three NPCs.', 'Two NPCs.', 'One NPC.', 'Ready to play.'][humans]}</em>
      </h1>
      <p>{room.public && phase === 'lobby'
        ? <>Finding players. Dealing in <span role="timer">{Math.ceil(room.remainingMs / 1000)}s</span>.</>
        : 'NPCs fill open seats. Anyone joining during play starts on the next deal.'}</p>
    </>
  );
}

function SocialControls({ room, send, busy }: {
  room: RoomView; send: (command: RoomCommand) => void; busy: boolean;
}) {
  const [muted, setMuted] = useState<string[]>([]);
  const host = room.viewer === room.host && !room.public;
  return (
    <>
      <div className="night-reactions" role="status">
        {room.seats.map(({ guestId, reaction, name }) =>
          guestId && reaction && !muted.includes(guestId) && <span key={guestId}><b>{name}</b> · {reaction}</span>)}
      </div>
      <details className="night-controls">
        <summary>Reactions &amp; room controls</summary>
        <div className="night-actions">
          {REACTIONS.map(reaction => (
            <Button key={reaction} className="night-secondary"
              disabled={busy || !!room.seats[room.viewer].reaction} onClick={() => send({ op: 'react', reaction })}>
              {reaction}
            </Button>
          ))}
        </div>
        {host && <Button className="night-secondary" disabled={busy}
          onClick={() => send({ op: 'lock', locked: !room.locked })}>{room.locked ? 'Unlock room' : 'Lock room'}</Button>}
        {room.seats.map(({ name, guestId }, i) => {
          if (!guestId || i === room.viewer) return null;
          const silent = muted.includes(guestId);
          return (
            <div key={guestId} className="night-actions">
              <strong>{name} · Seat {i + 1}</strong>
              <Button className="night-secondary" onClick={() => setMuted(silent
                ? muted.filter(id => id !== guestId) : [...muted, guestId])}>
                {silent ? 'Unmute' : 'Mute'}
              </Button>
              {(['name', 'conduct'] as const).map(reason => (
                <Button key={reason} className="night-secondary" disabled={busy} onClick={() => {
                  if (confirm('Report this guest’s ' + reason + '? This records a report in the room.')) {
                    send({ op: 'report', guestId, reason });
                  }
                }}>Report {reason}</Button>
              ))}
              {host && <Button className="night-secondary" disabled={busy} onClick={() => {
                if (confirm('Remove ' + name + ' and lock the room against new guests?')) send({ op: 'kick', guestId });
              }}>Remove &amp; lock</Button>}
            </div>
          );
        })}
      </details>
    </>
  );
}

// Use the visible result of a move. A submitted claim can still lose priority,
// and several polls may describe the same discard.
function useRoomSounds(room: RoomView | null) {
  const previous = useRef<RoomView | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = room;
    if (document.hidden || !before?.game || before.phase !== 'playing' || !room?.game ||
        room.code !== before.code || room.handNumber !== before.handNumber || room.revision === before.revision) return;

    const prior = before.game;
    const game = room.game;
    if (room.phase === 'finished') {
      if (game.winnerId) soundManager.play('win');
    } else if (game.turnHistory.length > prior.turnHistory.length) {
      soundManager.play('tilePlace');
    } else if (game.players.some((player, i) =>
      player.melds.some((meld, j) => meld.type === 'kong' && prior.players[i].melds[j]?.type !== 'kong')
    )) {
      soundManager.play('kong');
    } else if (game.players.some((player, i) => player.melds.length > prior.players[i].melds.length)) {
      soundManager.play('claim');
    } else if (game.lastDrawnTile && game.lastDrawnTile.id !== prior.lastDrawnTile?.id) {
      soundManager.play('tileDraw');
    }
  }, [room]);
}

export default function Room({ code, token, initialFavorite, onExpired }: {
  code: string; token: string; initialFavorite: boolean; onExpired: () => void;
}) {
  const { room, send, busy, message, offline, idle, resume } = useRoom(code, token, onExpired);
  const [favorite, setFavorite] = useState(initialFavorite);
  const [invite, setInvite] = useState('');
  const inCup = room?.cup && room.cup.completed < 4;
  const playing = room?.phase === 'playing';
  const disabled = busy || !!offline;

  useParlourMusic(playing ? room.game?.phase : undefined);
  useRoomSounds(room);

  async function copyInvite() {
    const url = window.location.origin + '/multiplayer/game/' + code;
    track('Room invite clicked');
    try {
      await navigator.clipboard.writeText(url);
      setInvite('Link copied');
    } catch {
      setInvite(url);
    }
  }

  return (
    <div className="night-wrap">
      {idle !== 'paused' && (offline ? <p role="alert">{offline} Reconnecting… <Link href="/play" className="underline">Play solo</Link></p>
        : message && <p role="alert">{message}</p>)}
      {(idle === 'warning' || idle === 'paused') && <div role="status">
        <p>{idle === 'paused' ? 'Room updates paused.' : 'Room updates will pause soon due to inactivity.'}
          {' '}Another player may become host or take your seat while you’re away.</p>
        <button className="night-link" onClick={resume}>{idle === 'paused' ? 'Resume updates' : 'Stay active'}</button>
      </div>}
      {idle === 'refreshing' && !offline && <p role="status">Refreshing your seat…</p>}
      {!room && !offline && <p role="status">Taking your seat…</p>}
      {room && <>
        {playing && room.game && (
          <OnlineHand key={room.handNumber} room={room} disabled={disabled}
            act={action => send({ op: 'act', revision: room.revision, action })} />
        )}
        <div className="night-bar">
          <p className="night-label">{room.public ? 'Casual' : 'Private'} room · {code}{room.locked && ' · Locked'}</p>
          {!room.public && <div className="flex items-center gap-3">
            <button disabled={room.locked} onClick={copyInvite} className="night-link">
              <Copy size={16} aria-hidden /> Copy invite
            </button>
            <button className="night-link" onClick={() => {
              rememberSeat(room, !favorite);
              setFavorite(!favorite);
            }} aria-pressed={favorite} aria-label="Favorite room">
              <Star size={19} fill={favorite ? 'currentColor' : 'none'} aria-hidden />
            </button>
          </div>}
        </div>
        {invite && <p className="night-note break-all select-all" role="status">{invite}</p>}
        {!(playing && room.game) &&
          <>
            <RoomSummary room={room} />
            <Roster room={room} />
            <p className="night-note">{inCup ? 'Club Cup' : 'One hand'} · No minimum faan · 20 seconds to discard · 10 seconds to claim</p>
            {!playing && <div className="night-actions">
              {room.viewer === room.host ?
                <Button className="night-primary" disabled={disabled}
                  onClick={() => send({ op: 'start', revision: room.revision })}>
                  {inCup && room.cup ? 'Deal hand ' + (room.cup.completed + 1) + ' of 4'
                    : room.phase === 'lobby' ? 'Deal now' : 'Rematch'} →
                </Button> : <p>Waiting for {room.seats[room.host].name} to deal.</p>}
              {!room.public && !inCup && room.viewer === room.host && (
                <Button className="night-secondary" disabled={disabled}
                  onClick={() => send({ op: 'start', revision: room.revision, cup: true })}>
                  Start a four-hand Club Cup
                </Button>
              )}
            </div>}
            {!playing && !room.public && <RoomClub room={room} />}
          </>
        }
        <SocialControls room={room} send={send} busy={disabled} />
      </>}
      <div className="night-bar">
        <Link className="underline" href="/multiplayer/lobby">Back to rooms</Link>
        {room && <button className="night-link" disabled={disabled} onClick={() => {
          if (confirm('Leave this room and give up your seat and standings?')) send({ op: 'leave' });
        }}>Leave room</button>}
      </div>
    </div>
  );
}
