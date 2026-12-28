'use client';

import Link from 'next/link';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import { readRooms } from '@/components/online/roomStorage';

export default function ClubStandings() {
  // Polling a room would mark its guest present and could resume their turn.
  // Open the live standings only when the player chooses to return.
  const rooms = useBrowserValue(() => readRooms().filter(room => !room.public), []);
  return (
    <section className="mx-auto max-w-2xl px-5 py-12">
      <p className="font-mono text-sm tracking-widest text-highlight">PRIVATE ROOMS</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight">Club standings</h1>
      <p className="mt-4">Compete with friends in a four-hand Club Cup. Each seat deals once. The seat with the most points wins.</p>
      <p className="mt-3 text-sm text-foreground/80">The host can start a Cup from a private room. NPCs fill open seats. A new player inherits the seat’s Cup score.</p>
      <div className="my-7 flex flex-wrap items-center gap-5">
        <Link className="rounded-lg bg-highlight px-5 py-3 font-bold text-highlight-foreground" href="/multiplayer/lobby">Host or join a room</Link>
        <Link className="underline" href="/progress">Solo progress</Link>
      </div>
      {rooms.length > 0 && (
        <>
          <h2 className="text-xl font-bold">Recent private rooms</h2>
          <p className="my-2 text-sm">Return to your seat to see standings between hands. Rooms expire after eight days of inactivity.</p>
          <ul>
            {rooms.map(({ code, favorite }) => (
              <li key={code} className="border-t border-white/20">
                <Link className="flex flex-wrap justify-between gap-2 py-4" href={'/multiplayer/game/' + code}>
                  <span className="font-mono">{code}{favorite && ' · Favorite'}</span>
                  <span className="underline">Return to room →</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
