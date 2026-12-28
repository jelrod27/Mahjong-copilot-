// These are fixed, public share images. Never include guest names, challenge
// results or invite codes in the image or its URL.
export const cards = {
  home: { heading: 'Hong Kong Mahjong', sub: 'Free to play · No sign-up' },
  solo: { heading: 'Play solo', sub: 'Three AI levels · Guided first hand' },
  friends: { heading: 'Play with friends', sub: 'Invite guests · Fill open seats with NPCs' },
  learn: { heading: 'Learn Mahjong', sub: 'Tiles, hands and scoring · Hong Kong rules' },
  daily: { heading: 'The Daily Hand', sub: 'The same deal for everyone · A new hand each day' },
} as const;
export type Card = keyof typeof cards;

export function shareImage(path?: string) {
  let key: Card = 'home';
  if (path === '/play' || path === '/parlour') key = 'solo';
  if (path === '/multiplayer/lobby') key = 'friends';
  if (path === '/daily') key = 'daily';
  if (path?.startsWith('/learn') || path?.startsWith('/reference') || path === '/practice') key = 'learn';

  return {
    url: key === 'home' ? '/opengraph-image' : `/share/${key}`,
    width: 1200,
    height: 630,
    alt: `16-Bit Mahjong — ${cards[key].heading}. ${cards[key].sub}`,
  };
}
