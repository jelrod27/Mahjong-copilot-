import { pageMetadata } from '@/lib/siteMetadata';
import ReferenceClient from './ReferenceClient';

export const metadata = pageMetadata({
  title: 'Hong Kong Mahjong Tiles and Quick Reference',
  description: 'Identify all 144 Mahjong tiles by suit, name and Chinese character. Search the scoring table, look up winning hands or review the rules of play.',
  path: '/reference',
});

export default function Page() {
  return <ReferenceClient />;
}
