import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { AllLevels } from '@/content';
import { Guide } from '../reference/Guide';

export const metadata = pageMetadata({
  path: '/about',
  title: 'About Our Hong Kong Mahjong Game',
  description: 'Meet the project behind 16-Bit Mahjong, a free four-player Hong Kong Mahjong game with guided lessons, computer opponents and online guest rooms.',
});

export default function Page() {
  const lessonCount = AllLevels.reduce((count, level) => count + level.lessons.length, 0);
  return (
    <Guide path="/about" title="About 16-Bit Mahjong"
      intro="Justin Elrod created 16-Bit Mahjong to help people learn the four-player game and find a seat even when they don’t have three friends ready to play.">
      <section>
        <h2>Start with one decision</h2>
        <p>In a <Link href="/play/game?table=guided">guided hand</Link>, Copilot helps you choose a tile without a countdown. The <Link href="/learn">course of {lessonCount} lessons</Link> covers everything from recognizing the suits to resolving a contested discard.</p>
        <p>Try the <Link href="/daily">Daily Hand</Link> on your own or <Link href="/multiplayer/lobby">open a guest room</Link>. Computer players can fill empty seats. No account is required.</p>
      </section>
      <section>
        <h2>What decides a win?</h2>
        <p>The game engine applies our <Link href="/reference/rules">Hong Kong house rules</Link> to the tiles. The coach can explain a move, but the engine decides which claims are legal and how many points change hands.</p>
        <p>See the <Link href="/credits">code and artwork credits</Link>, read <Link href="/privacy">how game data is used</Link> or <Link href="/contact">send a correction</Link>.</p>
      </section>
    </Guide>
  );
}
