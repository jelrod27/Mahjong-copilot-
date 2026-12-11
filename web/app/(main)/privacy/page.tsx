import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../reference/Guide';

export const metadata = pageMetadata({
  path: '/privacy',
  title: 'Privacy and Game Data',
  description: 'Learn where 16-Bit Mahjong stores solo progress, daily results and guest room data, what challenge links share, and how analytics and coaching work.',
});

export default function Page() {
  return (
    <Guide path="/privacy" title="Privacy and game data"
      intro="You can play without signing up. Solo saves live in your browser. Multiplayer needs a server to keep everyone’s view of the hand in sync.">
      <section>
        <h2>Stored in this browser</h2>
        <p>Local storage holds settings, progress, saved matches, daily results and guest credentials for rejoining rooms. A cookie remembers the sidebar layout. Clearing this site’s data can erase progress and access to a seat. It does not delete a room on the server.</p>
        <p>If you played on the previous Vercel address, your browser keeps those saves separate.
          Open <a href="https://mahjong-copilot.vercel.app/play">your previous solo game</a>,{' '}
          <a href="https://mahjong-copilot.vercel.app/learn">course progress</a> or{' '}
          <a href="https://mahjong-copilot.vercel.app/multiplayer/lobby">recent rooms</a> on the same device and browser.</p>
      </section>
      <section>
        <h2>Rooms and shared links</h2>
        <p>Room state includes nicknames, presence, moves, scores, reactions and reports. Room activity renews an eight-day expiry on the stored snapshot. Reports stay in the room record. Other players can see your nickname and public moves. At settlement they may see the full hand.</p>
        <p>Share a room invite only with people you want to join. A <Link href="/daily">Daily Hand</Link> challenge link can include the deal date, outcome and winning faan.</p>
      </section>
      <section>
        <h2>Coaching and photos</h2>
        <p>When enabled, coaching, quiz explanations, opponent commentary and photo recognition can send relevant game details, questions, answers or an uploaded image through our server to Google Gemini. Keep personal information out of questions and photos. You can enter tiles manually instead.</p>
      </section>
      <section>
        <h2>Site operation</h2>
        <p>Vercel hosts the site. Vercel Analytics records page views and game events such as completing a hand. When configured, Sentry collects errors, performance traces and sampled session replays to help diagnose problems.</p>
        <p><Link href="/contact">Project feedback</Link> uses a public GitHub tracker. Do not include private data in a report.</p>
      </section>
    </Guide>
  );
}
