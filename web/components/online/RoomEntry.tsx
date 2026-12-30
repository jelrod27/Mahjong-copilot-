'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { track } from '@vercel/analytics';
import { ArrowRight, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import soundManager from '@/lib/soundManager';
import musicEngine from '@/lib/musicEngine';
import { useAppSelector } from '@/store/hooks';
import { readRooms, rememberSeat, roomTicket } from './roomStorage';
import { RoomError, requestRoom } from './requestRoom';

const Room = dynamic(() => import('./Room'), {
  loading: () => <p className="night-wrap" role="status">Opening your room…</p>,
});

export default function RoomEntry({ code, casual = false }: { code?: string; casual?: boolean }) {
  const router = useRouter();
  const musicEnabled = useAppSelector(s => s.settings.musicEnabled);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const seats = useBrowserValue(readRooms, null);
  const requestId = useRef<string | null>(null);
  const [name, setName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [joined, setJoined] = useState('');
  const seat = seats?.find(s => s.code === code);
  const token = joined || (!expired && seat?.token);
  const onExpired = useCallback(() => {
    setExpired(true);
    setJoined('');
    setBusy(false);
  }, []);

  if (code && !/^[A-Z0-9]{8}$/.test(code)) {
    return (
      <div className="night-wrap">
        <h1>Check the invite.</h1>
        <p>Room codes contain eight letters or digits.</p>
        <Link className="underline" href="/multiplayer/lobby">Go to the lobby</Link>
      </div>
    );
  }

  if (code && !seats) return <p className="night-wrap" role="status">Checking your seat…</p>;
  if (code && token) {
    return <Room code={code} token={token} initialFavorite={seat?.favorite ?? false}
      onExpired={onExpired} />;
  }

  async function enter(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    // Joining may be the last gesture before another player or the timer deals.
    musicEngine.setEnabled(musicEnabled);
    musicEngine.resume();
    soundManager.resume();
    setBusy(true);
    setError('');
    try {
      const ticket = roomTicket();
      const room = await requestRoom(code
        ? { op: 'join', name: name.trim(), code, ticket }
        : { op: casual ? 'find' : 'create', name: casual ? 'Guest' : name.trim(),
            ticket, requestId: requestId.current ??= crypto.randomUUID() });
      // The room may already exist even if the player has since left this page.
      rememberSeat(room);
      if (!active.current) return;
      track('Room entered', { method: code ? 'invite' : casual ? 'casual' : 'host' });
      if (code) setJoined(room.token);
      else router.push('/multiplayer/game/' + room.code);
    } catch (err) {
      if (!active.current) return;
      setError(err instanceof RoomError ? err.message : 'Unable to reach the room. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <div className="night-wrap night-entry">
      <section>
        <p className="night-label">{code ? 'Invitation · ' + code : 'Night Shift · Hong Kong rules'}</p>
        <h1>{code ? 'Join the room' : casual ? 'Find a casual hand' : 'Play with friends'}</h1>
        <p>{casual
          ? 'Join other guests for a free hand. After 12 seconds, computer players fill any open seats.'
          : code ? 'If the hand has started, you’ll join the next deal.'
            : 'Invite up to three friends and play for free. No account needed. Computer players fill any empty seats.'}</p>
        <p className="night-note">{casual ? 'One hand' : 'Single hands or a four-hand Club Cup'} · No minimum faan · 20 seconds to discard · 10 seconds to claim</p>
        {expired && <p role="alert">Your seat expired. Join again or return to the lobby.</p>}
        <form onSubmit={enter}>
          {!casual && (
            <label>Nickname
              <input value={name} onChange={e => setName(e.target.value)} required maxLength={16}
                autoComplete="off" placeholder="Your name at the table" />
            </label>
          )}
          <Button className="night-primary" type="submit" disabled={busy || (!casual && !name.trim())}>
            {busy ? 'Taking a seat…' : code ? 'Join room' : casual ? 'Find a match' : 'Create private room'}
            <ArrowRight aria-hidden />
          </Button>
          {error && <p role="alert">{error} <Link href="/play" className="underline">Play solo</Link></p>}
        </form>
        <Link className="underline" href={casual || code ? '/multiplayer/lobby' : '/multiplayer/lobby?mode=casual'}>
          {casual || code ? 'Back to private rooms' : 'Find a casual hand'}
        </Link>
      </section>
      {!code && <aside>
        <form onSubmit={event => {
          event.preventDefault();
          router.push('/multiplayer/game/' + joinCode);
        }}>
          <label>Have a room code?
            <input placeholder="8 characters" autoComplete="off" value={joinCode}
              onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))} />
          </label>
          <Button type="submit" className="night-secondary" disabled={joinCode.length !== 8}>Open invitation</Button>
        </form>
        {!!seats?.length && <>
          <h2 className="night-label mt-7">Recent rooms on this device</h2>
          {[...seats].sort((a, b) => Number(b.favorite) - Number(a.favorite)).map(s =>
            <Link key={s.code} className="night-recent" href={'/multiplayer/game/' + s.code}>
              {s.favorite && <Star size={16} aria-label="Favorite" />} {s.code}
              <span>{s.public ? 'Casual' : 'Private'} →</span>
            </Link>)}
        </>}
      </aside>}
    </div>
  );
}
