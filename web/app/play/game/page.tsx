import { pageMetadata } from '@/lib/siteMetadata';
import GameShell from './GameShell';

// Never put challenge results or a saved match identifier in a preview.
export async function generateMetadata({
  searchParams,
}: { searchParams: Promise<{ daily?: string | string[] }> }) {
  const { daily: value } = await searchParams;
  const daily = (Array.isArray(value) ? value[0] : value) === '1';
  return pageMetadata({
    title: daily ? 'Daily Mahjong Challenge' : 'Play Hong Kong Mahjong',
    description: daily
      ? 'Play the same deal as a friend and compare your Daily Hand results.'
      : 'Play a hand of Hong Kong Mahjong against computer opponents.',
    path: '/play/game',
    sharePath: daily ? '/daily' : '/play',
    noindex: true,
  });
}

export default function Page() {
  return <GameShell />;
}
