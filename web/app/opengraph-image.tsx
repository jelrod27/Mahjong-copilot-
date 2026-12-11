import { renderCard } from '@/components/ShareCard';
import { shareImage } from '@/lib/shareCards';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = shareImage().alt;

export default function OpenGraphImage() {
  return renderCard('home');
}
