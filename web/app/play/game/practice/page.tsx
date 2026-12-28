import { pageMetadata } from '@/lib/siteMetadata';
import PracticeGame from './PracticeGame';

export const metadata = pageMetadata({
  title: 'Play with Hints',
  description: 'Practise an untimed hand of Hong Kong Mahjong with discard guidance.',
  path: '/play/game/practice',
  sharePath: '/practice',
  noindex: true,
});

export default function Page() {
  return <PracticeGame />;
}
