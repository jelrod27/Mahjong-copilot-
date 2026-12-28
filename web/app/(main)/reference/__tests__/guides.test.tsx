import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calculatePayment } from '@/engine/scoring';
import { BASE_POINTS, LIMIT_FAN, LIMIT_HANDS, paymentForFan } from '@/content/scoringReference';
import Reference from '../page';
import Rules from '../rules/page';
import Scoring from '../scoring/page';
import Hands from '../hands/page';
import Glossary from '../glossary/page';
import Daily from '../../daily/page';
import About from '../../about/page';
import Credits from '../../credits/page';
import Contact from '../../contact/page';
import Privacy from '../../privacy/page';

describe('Public guides', () => {
  it('links to each guide without a tab change or client JavaScript', () => {
    const html = renderToStaticMarkup(<Reference />);
    for (const slug of ['scoring', 'hands', 'glossary', 'rules']) {
      expect(html).toContain('href="/reference/' + slug + '"');
    }
  });

  it.each([
    [Rules, 'minimum'],
    [Scoring, 'Self-Drawn Win'],
    [Hands, 'Thirteen Orphans'],
    [Glossary, 'Chow'],
    [Daily, '/play/game?daily=1'],
    [About, '/contact'],
    [Credits, 'samoheen/mahjong-tiles'],
    [Credits, 'https://github.com/jelrod27/16bitmahjong/blob/main/web/engine/scoring.ts'],
    [Contact, 'https://github.com/jelrod27/16bitmahjong/issues'],
    [Privacy, 'Sentry'],
  ] as const)('renders public content in initial HTML (%s)', (Page, content) => {
    const html = renderToStaticMarkup(<Page />);
    expect(html).toContain(content);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it('shows exactly fourteen tiles for Thirteen Orphans, with one duplicated type', () => {
    const tiles = LIMIT_HANDS.find(hand => hand.name === 'Thirteen Orphans')?.example.split(' ');
    expect(tiles).toHaveLength(14);
    expect(new Set(tiles).size).toBe(13);
  });

  it('compares payouts at the same final faan using the table rules', () => {
    render(<Scoring />);
    const select = screen.getByLabelText('Final faan');
    const discard = screen.getByRole('group', { name: 'Win on a discard' });
    const draw = screen.getByRole('group', { name: 'Win on a self-draw' });
    for (let totalFan = 0; totalFan <= LIMIT_FAN; totalFan++) {
      fireEvent.change(select, { target: { value: String(totalFan) } });
      const score = { totalFan, basePoints: BASE_POINTS, totalPoints: paymentForFan(totalFan), fans: [], melds: [], pair: [] };
      for (const selfDraw of [true, false]) {
        if (selfDraw && !totalFan) {
          expect(draw).toHaveTextContent('A self-draw earns at least one faan');
          expect(draw).not.toHaveTextContent('48 points');
          continue;
        }
        const { payments } = calculatePayment(score, 0, selfDraw ? undefined : 1, selfDraw);
        const total = payments.reduce((sum, payment) => sum + payment.amount, 0);
        const [first, other] = payments.map(payment => payment.amount.toLocaleString('en-US'));
        const panel = selfDraw ? draw : discard;
        expect(panel.querySelector('strong')).toHaveTextContent(total.toLocaleString('en-US') + ' points');
        expect(panel).toHaveTextContent(selfDraw
          ? `All three opponents pay ${first} each.`
          : `The discarder pays ${first}. The other two pay ${other} each.`);
      }
    }
  });
});
