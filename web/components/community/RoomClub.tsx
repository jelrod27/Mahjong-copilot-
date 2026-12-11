'use client';

import { useState } from 'react';
import type { RoomView } from '@/online/protocol';

export default function RoomClub({ room }: { room: RoomView }) {
  const [start, setStart] = useState('');
  const players = room.seats.filter(s => s.guestId).sort((a, b) => b.points - a.points);
  return (
    <section className="mt-6 rounded-xl border border-white/20 p-4 text-sm">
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
        <p className="my-2">Add a weekly hour to your calendar and invite friends there. The room expires after seven days of inactivity.</p>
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

export function calendarLink(code: string, start: string, origin: string) {
  const invite = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//16-Bit Mahjong//Club//EN', 'BEGIN:VEVENT',
    'UID:' + code + '-' + start.replace(/[-:]/g, '') + '@16bitmahjong.co',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DTSTART:' + new Date(start).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z',
    'DURATION:PT1H', 'RRULE:FREQ=WEEKLY', 'SUMMARY:16-Bit Mahjong night',
    'URL:' + origin + '/multiplayer/game/' + code, 'END:VEVENT', 'END:VCALENDAR', '',
  ];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(invite.join('\r\n'));
}
