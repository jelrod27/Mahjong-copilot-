'use client';

import { useState } from 'react';
import type { RoomView } from '@/online/protocol';

export default function RoomClub({ room }: { room: RoomView }) {
  const [start, setStart] = useState('');
  const active = room.cup && room.cup.completed < 4 ? room.cup : null;
  const standings = active ?? room.lastCup;
  const players = room.seats.filter(s => s.guestId).sort((a, b) => b.points - a.points);
  return (
    <section className="mt-6 rounded-xl border border-white/20 p-4 text-sm">
      {standings && (
        <div className="mb-5">
          <h2 className="text-lg font-bold">{active ? 'Club Cup' : 'Last Club Cup'} · {active?.completed ?? 4} of 4 hands</h2>
          <ol className="my-2">
            {standings.points.map((points, i) => ({ points, i }))
              .sort((a, b) => b.points - a.points)
              .map(({ points, i }) => (
                <li key={i} className="flex justify-between gap-3 border-t border-white/15 py-2">
                  <span>Seat {i + 1} · {active ? room.seats[i].name : room.lastCup?.names[i]}</span>
                  <strong>{!active && points === Math.max(...standings.points) && 'Winner · '}{points} pts</strong>
                </li>
              ))}
          </ol>
        </div>
      )}
      <p className="mb-4">In a Club Cup each seat deals once. Highest total wins. A new occupant inherits that seat’s cup points.</p>
      <h2 className="mb-2 text-lg font-bold">Club standings</h2>
      <table className="w-full text-right tabular-nums">
        <thead><tr><th className="text-left">Guest</th><th>Hands</th><th>Wins</th><th>Points</th></tr></thead>
        <tbody>{players.map(s => (
          <tr key={s.guestId} className="border-t border-white/15">
            <th className="max-w-32 py-2 text-left wrap-anywhere">{s.name}</th>
            <td>{s.hands}</td><td>{s.wins}</td><td>{s.points}</td>
          </tr>
        ))}</tbody>
      </table>
      <p className="mt-2 text-xs">Room totals include hands with NPCs. Leaving your seat resets your record.</p>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">Plan a weekly Mahjong night</summary>
        <p className="my-2">Add a weekly hour to your calendar and invite friends there. The room expires after eight days of inactivity.</p>
        <label className="block">First meeting in your time zone
          <input type="datetime-local" value={start} onChange={e => setStart(e.target.value)}
            className="mt-1 block max-w-full rounded-md bg-white p-2 text-black" />
        </label>
        {start && Number.isFinite(Date.parse(start)) && (
          <a className="mt-3 inline-block underline" download="mahjong-night.ics"
            href={calendarLink(room.code, start, window.location.origin)}>Download weekly calendar invite</a>
        )}
      </details>
    </section>
  );
}

export function calendarLink(code: string, start: string, origin: string, zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  const invite = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//16-Bit Mahjong//Club//EN', 'BEGIN:VEVENT',
    'UID:' + code + '-' + start.replace(/[-:]/g, '') + '@16bitmahjong.co',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART;TZID=' + zone + ':' + start.slice(0, 16).replace(/[-:]/g, '') + '00',
    'DURATION:PT1H', 'RRULE:FREQ=WEEKLY', 'SUMMARY:16-Bit Mahjong night',
    'URL:' + origin + '/multiplayer/game/' + code, 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(invite.join('\r\n'));
}
