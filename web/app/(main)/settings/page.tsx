import { pageMetadata } from '@/lib/siteMetadata';
import SettingsPageClient from './SettingsPageClient';

export const metadata = pageMetadata({
  title: 'Mahjong Settings',
  description: 'Set your sound, display and play preferences on this device.',
  path: '/settings',
  noindex: true,
});

export default function SettingsPage() {
  return <SettingsPageClient />;
}
