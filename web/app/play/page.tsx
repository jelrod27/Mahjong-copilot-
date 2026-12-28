import { pageMetadata } from '@/lib/siteMetadata';
import PlayClient from './PlayClient';

export const metadata = pageMetadata({
  title: 'Play Hong Kong Mahjong Solo Against AI',
  description: 'Practice Hong Kong Mahjong with three AI opponents. Start an untimed guided hand or choose a quick or full match with your own difficulty and scoring minimum.',
  path: '/play',
});

export default function Page() {
  return <PlayClient />;
}
