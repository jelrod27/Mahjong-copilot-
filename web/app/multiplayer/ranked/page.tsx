import { pageMetadata } from '@/lib/siteMetadata';
import ClubStandings from '@/app/leaderboard/ClubStandings';

export const metadata = pageMetadata({
  title: 'Club Cup',
  description: 'Play a four-hand Hong Kong Mahjong tournament with your group in a private room.',
  path: '/multiplayer/ranked',
  noindex: true,
});

export default function RankedPage() {
  return <ClubStandings />;
}
