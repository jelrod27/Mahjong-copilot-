import { pageMetadata } from '@/lib/siteMetadata';
import ClubStandings from './ClubStandings';

export const metadata = pageMetadata({
  title: 'Club standings',
  description: 'Return to your private room for standings or start a four-hand Club Cup with friends.',
  path: '/leaderboard',
  noindex: true,
});

export default function LeaderboardPage() {
  return <main className="min-h-dvh"><ClubStandings /></main>;
}
