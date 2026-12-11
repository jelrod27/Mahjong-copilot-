import { pageMetadata } from '@/lib/siteMetadata';
import HomeClient from './HomeClient';

export const metadata = pageMetadata({
  title: 'Learn and Play Hong Kong Mahjong',
  description: 'Play Hong Kong Mahjong with friends and computer rivals. Learn with an untimed guided hand or try the Daily Hand. Free, no account required.',
  path: '/',
});

export default function Page() {
  return <HomeClient />;
}
