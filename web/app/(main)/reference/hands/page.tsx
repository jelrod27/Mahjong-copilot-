import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../Guide';
import { HandsTab } from '../Sections';

export const metadata = pageMetadata({
  path: '/reference/hands',
  title: 'Hong Kong Mahjong Winning Hands and Limit Hands',
  description: 'Recognize four sets and a pair, Seven Pairs and Thirteen Orphans. Check examples of Hong Kong Mahjong limit hands from Nine Gates to Big Four Winds.',
});

export default function Page() {
  return (
    <Guide path="/reference/hands" title="Winning hands in Hong Kong Mahjong"
      intro="A standard hand has four sets and one pair. To declare a win, the hand also needs to meet the minimum faan for your game.">
      <section>
        <h2>A standard hand</h2>
        <p>Take 1–2–3 of dots, 4–5–6 of dots, 6–7–8 of bamboo and three red dragons. Two East winds make the pair. That gives you three chows, one pung and a pair.</p>
        <p><Link href="/learn/2/2-7">Work through a complete hand</Link></p>
      </section>
      <section>
        <h2>Two special shapes</h2>
        <p>Seven Pairs uses seven distinct pairs. Thirteen Orphans uses all six suited terminals (the ones and nines), all seven honors and one duplicate of any of those thirteen tiles.</p>
        <p><Link href="/learn/5/5-5">See how to build Thirteen Orphans</Link></p>
      </section>
      <HandsTab />
    </Guide>
  );
}
