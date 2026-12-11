import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../reference/Guide';

const project = 'https://github.com/jelrod27/Mahjong-copilot-';

export const metadata = pageMetadata({
  path: '/credits',
  title: 'Game Credits, Artwork and Rules Sources',
  description: 'Find the code behind our Hong Kong Mahjong rules and scoring examples, the source of the tile illustrations, the game fonts and how the audio works.',
});

export default function Page() {
  return (
    <Guide path="/credits" title="Credits and rules sources"
      intro="Justin Elrod’s open-source project uses the Mahjong Copilot repository name. The game and its lessons are published as 16-Bit Mahjong.">
      <section>
        <h2>House rules and scoring</h2>
        <p>Our <Link href="/reference/rules">rules guide</Link> describes this game’s Hong Kong variant. Compare the <a href={project + '/blob/main/web/engine/claiming.ts'}>claim order</a>, <a href={project + '/blob/main/web/engine/winDetection.ts'}>winning shapes</a> and <a href={project + '/blob/main/web/engine/scoring.ts'}>scoring code</a> with the conventions at your own table.</p>
        <p>The <Link href="/reference/scoring">payment calculator</Link> uses the <a href={project + '/blob/main/web/content/scoringReference.ts'}>scoring reference</a>. The <a href={project + '/blob/main/web/online/room.ts'}>room code</a> defines online timers and the minimum faan.</p>
      </section>
      <section>
        <h2>Tiles, type and sound</h2>
        <p>The 42 tile faces come from <a href="https://github.com/samoheen/mahjong-tiles">samoheen’s Hong Kong Mahjong tiles</a>, released under <a href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>.</p>
        <p>The site uses <a href="https://fonts.google.com/noto/specimen/Noto+Sans+SC">Noto Sans SC</a> and <a href="https://fonts.google.com/noto/specimen/Noto+Serif+SC">Noto Serif SC</a>. The browser synthesizes the music and tile sounds with Web Audio.</p>
      </section>
      <p>Explore the <a href={project}>project on GitHub</a>, read its <a href={project + '/blob/main/LICENSE'}>MIT license</a> or <Link href="/contact">suggest a correction</Link>.</p>
    </Guide>
  );
}
