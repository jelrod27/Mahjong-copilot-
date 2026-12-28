import Link from 'next/link';
import { pageMetadata } from '@/lib/siteMetadata';
import { Guide } from '../Guide';
import { ScoringTab } from '../Sections';
import { PaymentCalculator } from './PaymentCalculator';

export const metadata = pageMetadata({
  path: '/reference/scoring',
  title: 'Hong Kong Mahjong Scoring Calculator',
  description: 'Convert faan to points, compare what each opponent pays on a discard or self-draw, and check the scoring patterns and limit in 16-Bit Mahjong.',
});

export default function Page() {
  return (
    <Guide path="/reference/scoring" title="Hong Kong Mahjong scoring calculator"
      intro="Faan (also called fan) measure the value of a winning hand. Each faan doubles its base payment until you reach the limit.">
      <PaymentCalculator />
      <p>Need help counting? Try <Link href="/learn/4/4-7">faan counting practice</Link> or follow a <Link href="/learn/4/4-6">worked payment example</Link>.</p>
      <ScoringTab />
    </Guide>
  );
}
