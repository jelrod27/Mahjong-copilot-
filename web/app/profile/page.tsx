import { pageMetadata } from '@/lib/siteMetadata';
import DeferredFeaturePage from '@/components/DeferredFeaturePage';

export const metadata = pageMetadata({
  title: 'Profile — deferred',
  description: 'Solo progress stays in this browser. To check your Club Cup results, return to the private room where you played.',
  path: '/profile',
  noindex: true,
});

export default function ProfilePage() {
  return (
    <main className="min-h-dvh flex items-center justify-center">
      <DeferredFeaturePage
        title="Profiles are deferred"
        eyebrow="GUEST PLAY"
        description="Solo progress stays in this browser. To check your Club Cup results, return to the private room where you played."
        primaryHref="/progress"
        primaryLabel="LOCAL PROGRESS"
        secondaryHref="/leaderboard"
        secondaryLabel="CLUB STANDINGS"
      />
    </main>
  );
}
