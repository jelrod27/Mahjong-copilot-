import { describe, expect, it } from 'vitest';
import { calculatePayment, calculateScore, meetsMinFaan } from '@/engine/scoring';
import { bam, dot, dragonTile, flowerTile, windTile } from '@/engine/__tests__/testHelpers';
import { DragonTile, WindTile } from '@/models/Tile';
import { Level4, Level5 } from '../index';
import { findGlossaryEntry } from '../glossary';
import { BASE_POINTS, paymentForFan } from '../scoringReference';

describe('rules in the public course', () => {
  it('matches zero-faan eligibility to the selected minimum', () => {
    const hand = [
      dot(1, 1), dot(2, 1), dot(3, 1), dot(5, 1), dot(6, 1), dot(7, 1),
      bam(4, 1), bam(4, 2), bam(4, 3), bam(8, 1), bam(8, 2), bam(8, 3), dot(9, 1),
    ];
    const text = Level4.lessons[0].content.join(' ');
    for (const minFaan of [0, 1, 3]) {
      expect(meetsMinFaan(hand, [], {
        minFaan, winningTile: dot(9, 2), isSelfDrawn: false, isConcealed: false,
        seatWind: WindTile.EAST, prevailingWind: WindTile.SOUTH, flowers: [flowerTile('Orchid', 2)],
      })).toBe(minFaan === 0);
    }
    expect(text).toMatch(/Casual and online rooms allow a complete zero-faan/i);
    expect(text).toMatch(/Family requires at least 1 faan.*Standard requires at least 3 faan/);
    expect(findGlossaryEntry('Chicken Hand')?.definition).toContain(`base payment of ${BASE_POINTS} points`);
  });

  it('explains the actual payments for both ways to win at three final faan', () => {
    const text = Level4.lessons.find(l => l.id === '4-6')!.content.join(' ');
    const result = { fans: [], totalFan: 3, basePoints: BASE_POINTS, totalPoints: paymentForFan(3), melds: [], pair: [] };
    for (const selfDraw of [false, true]) {
      const { payments } = calculatePayment(result, 0, selfDraw ? undefined : 1, selfDraw);
      const amounts = payments.map(payment => payment.amount);
      expect(text).toContain(`${amounts.join(' + ')} = ${amounts.reduce((a, b) => a + b)}`);
    }
    expect(text).not.toMatch(/nobody pays/i);
  });

  it('recognizes seven pairs of honors as another All Honors shape', () => {
    const tiles = [
      ...Object.values(WindTile).flatMap(wind => [windTile(wind), windTile(wind, 2)]),
      ...Object.values(DragonTile).flatMap(dragon => [dragonTile(dragon), dragonTile(dragon, 2)]),
    ];
    const score = calculateScore(tiles.slice(0, 13), [], {
      winningTile: tiles[13], isConcealed: true, isSelfDrawn: true,
      seatWind: WindTile.WEST, prevailingWind: WindTile.SOUTH, flowers: [],
    });
    expect(score.handName).toBe('All Honors');
    expect(Level5.lessons[1].content.join(' ')).toContain('Seven Pairs also qualifies for All Honors');
  });

  it('teaches pure terminals and shows the 14-tile Thirteen Orphans example', () => {
    const terminals = Level5.lessons[2].quiz![0];
    expect(terminals.correctAnswer).toBe('Only suited 1s and 9s (no honors)');
    expect(terminals.options).toContain(terminals.correctAnswer);
    const orphans = Level5.lessons[4].tiles!;
    expect(orphans).toHaveLength(14);
    expect(new Set(orphans).size).toBe(13);
  });
});
