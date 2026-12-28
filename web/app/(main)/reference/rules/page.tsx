import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../Guide';

export const metadata = pageMetadata({
  path: '/reference/rules',
  title: 'How to Play Hong Kong Mahjong | Rules for Beginners',
  description: 'Learn the four-player rules used in 16-Bit Mahjong. See how to draw, discard, claim tiles and check whether you have enough faan to win.',
});

export default function Page() {
  return (
    <Guide path="/reference/rules" title="How to play Hong Kong Mahjong"
      intro="Four players take turns drawing and discarding tiles. Build a winning hand before another player does or the wall runs out. These are the house rules for 16-Bit Mahjong.">
      <section>
        <h2>Start with the deal</h2>
        <p>Each player receives 13 tiles. The dealer draws first, bringing their hand to 14. Set flowers and seasons aside and draw replacements. The game does this automatically.</p>
        <p>On a normal turn, draw one tile from the wall. If you can win, declare it. Otherwise choose one tile to discard.</p>
        <Link href="/learn/7/7-2">Follow the deal step by step</Link>
      </section>
      <section>
        <h2>Claim a discard</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li><strong>Chow</strong> with three consecutive numbers in one suit. You can only take the preceding player’s discard.</li>
          <li><strong>Pung</strong> with three identical tiles. Any opponent can supply the third.</li>
          <li><strong>Kong</strong> with four identical tiles. After declaring a kong, draw a replacement.</li>
        </ul>
        <p>Claiming a chow or pung replaces your draw. Show the set and discard. If several players claim, a win takes priority, followed by kong, pung and chow. Ties go to the first eligible claimant in turn order after the discarder.</p>
        <Link href="/learn/7/7-5">See how competing claims resolve</Link>
      </section>
      <section>
        <h2>Check the minimum before declaring a win</h2>
        <p>A typical winning hand has four sets and a pair. Seven Pairs and Thirteen Orphans also count. You can win on your own draw or on an opponent’s discard.</p>
        <p>Online rooms and the Casual solo setting allow a zero-faan win. Family requires one faan. Standard requires three. A complete shape below the chosen minimum must keep playing.</p>
        <Link href="/play/game?table=guided">Try an untimed guided hand →</Link>
      </section>
      <p className="text-sm text-muted-foreground">Rules vary by group. See <Link href="/credits">our scoring and claim sources</Link> or <Link href="/contact">report a correction</Link>.</p>
    </Guide>
  );
}
