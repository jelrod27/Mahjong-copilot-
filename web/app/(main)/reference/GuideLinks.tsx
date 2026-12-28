import Link from 'next/link';

const guides = [
  ['/reference/rules', 'How to play'],
  ['/reference/scoring', 'Scoring calculator'],
  ['/reference/hands', 'Winning hands'],
  ['/reference/glossary', 'Mahjong terms'],
];

export function GuideLinks({ current }: { current?: string }) {
  return (
    <nav aria-label="Mahjong guides" className="mt-4 flex flex-wrap gap-2">
      {guides.filter(([href]) => href !== current).map(([href, name]) => (
        <Link key={href} href={href} className="rounded-lg bg-info/10 px-3 py-2.5 text-sm font-semibold text-info hover:bg-info/20">
          {name}
        </Link>
      ))}
    </nav>
  );
}
