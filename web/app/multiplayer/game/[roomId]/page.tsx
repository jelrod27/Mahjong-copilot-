import { pageMetadata } from '@/lib/siteMetadata';
import RoomEntry from '@/components/online/RoomEntry';

export const metadata = pageMetadata({
  title: 'Join a Mahjong room',
  description: 'Sit down for a hand of Hong Kong Mahjong. Guests welcome.',
  sharePath: '/multiplayer/lobby',
  noindex: true,
});

export default async function MultiplayerGamePage({
  params,
}: { params: Promise<{ roomId: string }> }) {
  const code = (await params).roomId.toUpperCase();
  return <RoomEntry key={code} code={code} />;
}
