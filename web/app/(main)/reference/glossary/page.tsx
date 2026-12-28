import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../Guide';
import { GlossaryTab } from '../Sections';

export const metadata = pageMetadata({
  path: '/reference/glossary',
  title: 'Mahjong Glossary and Chinese Tile Terms',
  description: 'Look up Hong Kong Mahjong terms in English and Chinese, including chow, pung, kong, fan, winds, dragons and winning hands.',
});

export default function Page() {
  return (
    <Guide path="/reference/glossary" title="Hong Kong Mahjong glossary"
      intro="A chow is a run of three numbers in one suit. A pung is three identical tiles and a kong is four. All three count as a single set.">
      <p>To see these terms in play, follow <Link href="/learn/7/7-8">a hand from start to finish</Link>.</p>
      <GlossaryTab />
    </Guide>
  );
}
