import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import RoomEntry from '@/components/online/RoomEntry';

export const metadata = pageMetadata({
  title: 'Play Mahjong With Friends Online Free',
  description: 'Play Hong Kong Mahjong with up to three friends in a private room, or join a casual hand online. Computer players fill open seats. No account needed.',
  path: '/multiplayer/lobby',
});

export default async function MultiplayerLobbyPage({
  searchParams,
}: { searchParams: Promise<{ mode?: string }> }) {
  const casual = (await searchParams).mode === 'casual';
  return (
    <>
      <RoomEntry key={casual ? 'casual' : 'private'} casual={casual} />
      <section className="night-wrap">
        <div className="mt-8 border-t border-white/20 pt-6">
          <h2 className="text-xl font-bold">How to play Hong Kong Mahjong online</h2>
          <div className="mt-4 grid gap-5 text-sm leading-relaxed sm:grid-cols-2">
            <div>
              <h3 className="night-label mb-2">Private rooms</h3>
              <p>Pick a nickname and share your invite link or eight-character code with up to three friends.
                As host, deal a single hand or start a four-hand Club Cup. Computer players fill any empty seats.</p>
            </div>
            <div>
              <h3 className="night-label mb-2">Casual matching</h3>
              <p>Join as a guest with an assigned nickname. The hand starts when all four seats fill
                or after 12 seconds, whichever comes first. Computer players take the remaining seats.</p>
            </div>
          </div>
          <Link className="night-note mt-5 inline-block underline underline-offset-4" href="/reference/rules">
            Read the Hong Kong Mahjong rules
          </Link>
        </div>
      </section>
    </>
  );
}
