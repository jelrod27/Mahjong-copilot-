import { renderCard } from '@/components/ShareCard';
import { cards, type Card } from '@/lib/shareCards';

export const dynamic = 'force-static';
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(cards).filter(key => key !== 'home').map(card => ({ card }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ card: string }> }) {
  const { card } = await params;
  if (!Object.hasOwn(cards, card) || card === 'home') return new Response(null, { status: 404 });
  return renderCard(card as Card);
}
