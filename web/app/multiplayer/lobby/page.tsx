import { pageMetadata } from '@/lib/siteMetadata';
import RoomEntry from '@/components/online/RoomEntry';

export const metadata = pageMetadata({
  title: 'Play Mahjong with friends',
  description: 'Invite a friend, join a private room or find a casual hand. NPCs fill any open seats.',
  path: '/multiplayer/lobby',
  noindex: true,
});

export default async function MultiplayerLobbyPage({
  searchParams,
}: { searchParams: Promise<{ mode?: string }> }) {
  const casual = (await searchParams).mode === 'casual';
  return <RoomEntry key={casual ? 'casual' : 'private'} casual={casual} />;
}
