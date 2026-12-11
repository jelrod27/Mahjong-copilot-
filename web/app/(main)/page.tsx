import { pageMetadata } from '@/lib/siteMetadata';
import { AllLevels } from '@/content';
import HomeClient from './HomeClient';

export const metadata = pageMetadata({
  title: 'Play Hong Kong Mahjong Online Free',
  description: 'Play free Hong Kong Mahjong online with friends or computer opponents. Learn with an untimed guided hand or start a private room. No sign-up required.',
  path: '/',
});

export default function Page() {
  const totalLessons = AllLevels.reduce((sum, level) => sum + level.lessons.length, 0);
  return <HomeClient totalLessons={totalLessons} levelCount={AllLevels.length} />;
}
