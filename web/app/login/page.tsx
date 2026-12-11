import { pageMetadata } from '@/lib/siteMetadata';
import DeferredFeaturePage from '@/components/DeferredFeaturePage';

export const metadata = pageMetadata({
  title: 'Sign in — paused',
  description: 'Join a private room with an invitation or choose a casual hand. You can play as a guest without signing in.',
  path: '/login',
  noindex: true,
});

export default function LoginPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center">
      <DeferredFeaturePage
        title="Accounts are paused"
        eyebrow="GUEST PLAY"
        description="Join a private room with an invitation or choose a casual hand. You can play as a guest without signing in."
        primaryHref="/multiplayer/lobby"
        primaryLabel="PLAY AS A GUEST"
        secondaryHref="/play"
        secondaryLabel="PLAY SOLO"
      />
    </main>
  );
}
