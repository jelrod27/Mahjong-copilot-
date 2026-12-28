import { pageMetadata } from '@/lib/siteMetadata';
import DeferredFeaturePage from '@/components/DeferredFeaturePage';

export const metadata = pageMetadata({
  title: 'Sign up — paused',
  description: 'Choose a nickname and invite friends to a private room. NPCs fill the remaining seats, so you can start right away.',
  path: '/signup',
  noindex: true,
});

export default function SignupPage() {
  return (
    <main className="min-h-dvh flex items-center justify-center">
      <DeferredFeaturePage
        title="Account creation is paused"
        eyebrow="GUEST PLAY"
        description="Choose a nickname and invite friends to a private room. NPCs fill the remaining seats, so you can start right away."
        primaryHref="/multiplayer/lobby"
        primaryLabel="PLAY WITH FRIENDS"
        secondaryHref="/learn"
        secondaryLabel="START LEARNING"
      />
    </main>
  );
}
