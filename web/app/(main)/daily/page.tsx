import Image from 'next/image';
import Link from 'next/link';
import { tileSvgSrc } from '@/lib/tileArt';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../reference/Guide';

export const metadata = pageMetadata({
  path: '/daily',
  title: 'Daily Mahjong Challenge | Play the Daily Hand',
  description: 'Play one free Hong Kong Mahjong hand against computer opponents. Everyone starts with the same deal each UTC day. Compare results with a friend.',
});

export default function Page() {
  return (
    <Guide path="/daily" title="Daily Mahjong challenge"
      intro="Same deal, different decisions. Play a single hand of Hong Kong Mahjong against three computer opponents. A new deal arrives at midnight UTC.">
      <Link href="/play/game?daily=1" className="inline-block rounded-lg bg-accent px-5 py-3 font-bold text-accent-foreground! no-underline! hover:bg-highlight">
        Play today’s Daily Hand →
      </Link>
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2>Warm up with a practice discard</h2>
        <p>Suppose these are the last three loose tiles in your hand. You want to keep the two dots that can form a run. Which tile do you discard?</p>
        <div className="flex gap-2 py-3">
          {['20-circles-4', '21-circles-5', '25-circles-9'].map(tile => (
            <Image key={tile} unoptimized src={tileSvgSrc(tile)} width={54} height={76}
              alt={tile.slice(-1) + ' of dots'} className="rounded-md bg-tile-bg p-1 shadow-tile-rest" />
          ))}
        </div>
        <details>
          <summary className="cursor-pointer font-semibold text-highlight">Reveal the answer</summary>
          <p className="mt-2">Discard the 9. A 3 or a 6 completes the 4–5 run. The 9 is too far from both tiles to form a chow with either.</p>
        </details>
      </section>
      <section>
        <h2>Keep your streak or challenge a friend</h2>
        <p>Finish a hand each UTC day to extend your streak, even if you lose. This browser saves your first result for the day. Replays leave it intact.</p>
        <p>Share the challenge link after playing. It includes the deal date and your result, so a friend can try the same opening hand. For a live game together, <Link href="/multiplayer/lobby">invite them to a room</Link>.</p>
      </section>
      <p>New to the game? <Link href="/reference/rules">Learn the rules</Link> or <Link href="/learn/6/6-2">practice choosing a discard</Link>.</p>
    </Guide>
  );
}
