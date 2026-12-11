import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../reference/Guide';

const issues = 'https://github.com/jelrod27/Mahjong-copilot-/issues';

export const metadata = pageMetadata({
  path: '/contact',
  title: 'Contact the Project and Report a Mahjong Rules Error',
  description: 'Report a game bug, suggest a feature or correct a lesson in the public 16-Bit Mahjong issue tracker. Find out what details to include and what to keep private.',
});

export default function Page() {
  return (
    <Guide path="/contact" title="Contact the project"
      intro="We track bugs, ideas and corrections in public GitHub issues. You can read existing reports without an account. Posting requires a GitHub account.">
      <section>
        <h2>Report a problem</h2>
        <p><a href={issues}>Search existing reports</a> first. If you find the same issue, add your experience there. Include your device, browser, game mode, what you tried and what happened.</p>
        <p>For a rules question, include the lesson title or public page, your tiles, the minimum faan and how you won. A <Link href="/reference/scoring">payment example</Link> can help explain a scoring discrepancy.</p>
        <a href={issues + '/new/choose'}>Open a new GitHub issue →</a>
      </section>
      <section className="rounded-xl border border-border bg-surface p-5">
        <h2>Keep private information out of reports</h2>
        <p>Leave out room links, seat credentials, names and personal details. Crop screenshots to show just the relevant tiles. Avoid posting sensitive issues publicly.</p>
        <Link href="/privacy">How the site handles game data</Link>
      </section>
    </Guide>
  );
}
