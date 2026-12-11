import { pageMetadata } from '@/lib/siteMetadata';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd, courseListJsonLd } from '@/lib/structuredData';
import LearnClient from './LearnClient';

export const metadata = pageMetadata({
  title: 'How to Play Hong Kong Mahjong for Beginners',
  description: 'Learn Hong Kong Mahjong for free. Identify the tiles, build sets, count faan and follow a hand from the deal to the last discard. Try a quiz at your own pace.',
  path: '/learn',
});

export default function Page() {
  return (
    <>
      <JsonLd
        data={[
          courseListJsonLd(),
          breadcrumbJsonLd([{ name: 'Learn', path: '/learn' }]),
        ]}
      />
      <LearnClient />
    </>
  );
}
