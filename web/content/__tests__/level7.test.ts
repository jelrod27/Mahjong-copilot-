import { describe, it, expect } from 'vitest';
import { getLevelById } from '../index';
import { Level7 } from '../level7';
import { NOTEN_PENALTY_PER_NOTEN } from '@/engine/turnManager';

const lessonText = (id: string): string => {
  const lesson = Level7.lessons.find(l => l.id === id)!;
  return [lesson.title, lesson.subtitle, ...lesson.content, ...(lesson.keyTakeaways ?? [])]
    .join(' ')
    .toLowerCase();
};

const allText = (): string =>
  Level7.lessons.map(l => lessonText(l.id)).join(' ');

describe('Level 7 — Playing a Hand', () => {
  it('is registered in AllLevels', () => {
    expect(getLevelById(7)).toBe(Level7);
  });

  it('numbers its lessons 7-1 through 7-8 in order', () => {
    const ids = Level7.lessons.map(l => l.id);
    expect(ids).toEqual(['7-1', '7-2', '7-3', '7-4', '7-5', '7-6', '7-7', '7-8']);
  });

  it('unlocks after Level 6', () => {
    expect(Level7.unlockRequirement).toBe('Complete Level 6');
  });
});

describe('Level 7 navigation chain', () => {
  // "nextLessonId points at a lesson that exists" would pass a Next button
  // that jumps to the wrong lesson. Assert the actual chain.
  it.each([
    ['7-1', '7-2'],
    ['7-2', '7-3'],
    ['7-3', '7-4'],
    ['7-4', '7-5'],
    ['7-5', '7-6'],
    ['7-6', '7-7'],
    ['7-7', '7-8'],
  ])('links %s to %s', (from, to) => {
    const lesson = Level7.lessons.find(l => l.id === from)!;
    expect(lesson.nextLessonId).toBe(to);
  });

  it('ends the chain at the final lesson', () => {
    const last = Level7.lessons.find(l => l.id === '7-8')!;
    expect(last.nextLessonId).toBeUndefined();
  });
});

describe('Level 7 lesson completeness', () => {
  it.each(Level7.lessons)('$id has key takeaways', lesson => {
    expect(lesson.keyTakeaways?.length ?? 0).toBeGreaterThan(0);
  });

  it.each(Level7.lessons)('$id has at least one quiz question', lesson => {
    expect(lesson.quiz?.length ?? 0).toBeGreaterThan(0);
  });
});

describe('Level 7 required topics', () => {
  it('teaches that pung and kong carry no seat restriction', () => {
    expect(lessonText('7-4')).toMatch(/any player|from anyone/);
  });

  it('teaches the full claim priority order', () => {
    // Mentioning all four words proves nothing — a lesson could list them
    // backwards and pass. Assert they appear in engine order (claiming.ts:
    // win 4 > kong 3 > pung 2 > chow 1).
    const text = lessonText('7-5');
    expect(text).toMatch(/win\s*>\s*kong\s*>\s*pung\s*>\s*chow/);
  });

  it('teaches the tie-break for equal-priority claims', () => {
    expect(lessonText('7-5')).toMatch(/closest to the discarder/);
  });

  it('teaches that claims skip the players in between', () => {
    expect(lessonText('7-6')).toMatch(/skip/);
  });

  it('teaches the draw-to-14, discard-to-13 turn loop', () => {
    const text = lessonText('7-1');
    expect(text).toContain('13');
    expect(text).toContain('14');
  });

  it('teaches that the dealer keeps the deal on a draw, not only on a win', () => {
    // The easy mistake is teaching "dealer stays on a win" alone. The engine
    // retains the dealer on a drawn hand too (matchManager: dealerWon || isDraw).
    // A bare /draw/ match would pass on any incidental use of the word, so
    // require the retention claim itself.
    const text = lessonText('7-7');
    expect(text).toMatch(/keeps the deal if the hand ends in a draw|retains the deal|dealer keeps the deal on a win and on a draw/);
  });
});

describe('Level 7 engine agreement', () => {
  it('quotes the noten penalty the engine actually applies', () => {
    expect(allText()).toContain(String(NOTEN_PENALTY_PER_NOTEN));
  });

  it.each([['7-1'], ['7-8']])(
    'keeps the minimum-fan caveat wherever %s describes winning',
    id => {
      // turnManager returns null from a win attempt when !meetsMinFaan, so a
      // lesson that presents four-sets-plus-a-pair as an automatic win teaches
      // an illegal declaration. This shipped once already: the caveat was added
      // to 7-1's opening paragraph but three other win passages kept the
      // unconditional wording. Both win-describing lessons are pinned.
      expect(lessonText(id)).toMatch(/minimum fan|meets the minimum|worth enough fan/);
    },
  );

  it('never presents a completed shape as an automatic win', () => {
    expect(allText()).not.toMatch(/14 is a winning hand|complete 14, and win/);
  });

  it('never states affirmatively that chow can be claimed from any player', () => {
    // Guards the single most common wrong statement about this rule.
    //
    // Must match affirmative constructions only. The lesson legitimately
    // contains the counterfactual "if you COULD chow from anyone, the turn
    // order would barely survive" as motivation for the restriction — a bare
    // /chow from any/ substring check flags that and is useless.
    expect(allText()).not.toMatch(
      /you can chow from any|chow can be (claimed|taken) from any|chow (?:it )?from any(?:one| player)(?:'s)? discard|chow is legal from any/,
    );
    // And the positive form must survive: the restriction has to be stated.
    expect(lessonText('7-4')).toMatch(/only chow from the player who plays immediately before you/);
  });
});
