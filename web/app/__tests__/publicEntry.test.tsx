import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import StoreProvider from '@/store/provider';
import Home from '../(main)/page';
import Play from '../play/page';
import Lobby, { metadata as lobbyMetadata } from '../multiplayer/lobby/page';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));

function initialHtml(page: React.ReactNode) {
  return new DOMParser().parseFromString(renderToStaticMarkup(page), 'text/html');
}

it('offers a responsive hero and public guides before any local progress loads', () => {
  const doc = initialHtml(<Home />);
  const picture = doc.querySelector('picture');
  expect(picture?.querySelector('source')?.getAttribute('srcset')).toBe('/harbour/mobile.png');
  expect(picture?.querySelector('img')?.getAttribute('src')).toBe('/harbour/night.png');
  expect(picture?.querySelector('img')?.getAttribute('fetchpriority')).toBe('high');
  expect(doc.querySelector('link[rel="preload"][href="/harbour/night.png"]')).toBeNull();
  expect(doc.querySelector('a[href="/daily"]')).not.toBeNull();
  expect(doc.querySelector('a[href="/play/game?table=guided"]')).not.toBeNull();
  expect(doc.querySelector('a[href="/reference/rules"]')).not.toBeNull();
});

it('explains the solo minimum and special hands before play', () => {
  const doc = initialHtml(<Play />);
  expect(doc.body.textContent).toMatch(/minimum faan/i);
  expect(doc.body.textContent).toMatch(/seven pairs/i);
  expect(doc.body.textContent).toMatch(/thirteen orphans/i);
  expect(doc.querySelector('a[href="/reference/rules"]')).not.toBeNull();
});

it.each([{}, { mode: 'casual' }])('offers an indexable public lobby with a single canonical in mode %o', async params => {
  const lobby = await Lobby({ searchParams: Promise.resolve(params) });
  const doc = initialHtml(<StoreProvider>{lobby}</StoreProvider>);
  expect(lobbyMetadata.robots).toBeUndefined();
  expect(lobbyMetadata.alternates?.canonical).toBe('/multiplayer/lobby');
  expect(doc.body.textContent).toMatch(/Hong Kong Mahjong/i);
  expect(doc.body.textContent).toMatch(/12 seconds/);
  expect(doc.body.textContent).toMatch(/four-hand Club Cup/i);
  expect(doc.querySelector('a[href="/reference/rules"]')).not.toBeNull();
});
