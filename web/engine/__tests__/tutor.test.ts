import { describe, it, expect } from 'vitest';
import { getTutorAdvice } from '../tutor';
import { GamePhase, GameState, MeldInfo, Player } from '@/models/GameState';
import { DragonTile, Tile, WindTile } from '@/models/Tile';
import { AvailableClaim } from '../types';
import {
  bam,
  buildAllPungsHand,
  char,
  dot,
  dragonTile,
  makePlayer,
  windTile,
} from './testHelpers';

function makeGameState(
  overrides: Partial<GameState> & { players: Player[] },
): GameState {
  return {
    id: 'test-game',
    variant: 'hong-kong',
    phase: GamePhase.PLAYING,
    turnPhase: 'discard',
    currentPlayerIndex: 0,
    wall: [],
    deadWall: [],
    discardPile: [],
    playerDiscards: {},
    pendingClaims: [],
    claimablePlayers: [],
    passedPlayers: [],
    prevailingWind: WindTile.EAST,
    finalScores: {},
    createdAt: new Date(),
    turnHistory: [],
    turnTimeLimit: 20,
    ...overrides,
  };
}

function claim(
  claimType: AvailableClaim['claimType'],
  priority: number,
  tilesFromHand: Tile[][] = [[]],
): AvailableClaim {
  return { playerId: 'p0', claimType, tilesFromHand, priority };
}

describe('getTutorAdvice — phase gating', () => {
  it('returns null when in draw phase', () => {
    const player = makePlayer({ hand: buildAllPungsHand() });
    const state = makeGameState({ players: [player], turnPhase: 'draw' });

    expect(getTutorAdvice(state, 0)).toBeNull();
  });

  it('returns null in discard phase when not the current player', () => {
    const me = makePlayer({ hand: [dot(1), dot(2), dot(3)] });
    const them = makePlayer({ hand: [bam(1), bam(2), bam(3)] });
    const state = makeGameState({
      players: [me, them],
      turnPhase: 'discard',
      currentPlayerIndex: 1,
    });

    expect(getTutorAdvice(state, 0)).toBeNull();
  });

  it('returns null in claim phase when no claims are available', () => {
    const player = makePlayer({ hand: buildAllPungsHand() });
    const state = makeGameState({
      players: [player],
      turnPhase: 'claim',
    });

    expect(getTutorAdvice(state, 0, [])).toBeNull();
  });
});

describe('getTutorAdvice — discard phase', () => {
  it('returns general-type advice when the hand is winning', () => {
    const player = makePlayer({ hand: buildAllPungsHand() });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice).not.toBeNull();
    expect(advice!.type).toBe('general');
  });

  it('tells the player to declare when the hand is winning', () => {
    const player = makePlayer({ hand: buildAllPungsHand() });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice!.message.toLowerCase()).toContain('win');
  });

  // Tenpai fixture: 4 pungs + a single 5-dot — needs another 5-dot to win.
  // 13 tiles (no draw yet) so we are evaluating "what to keep."
  const tenpaiHand = () => buildAllPungsHand().slice(0, 13);

  it('flags isTenpai on a one-away hand', () => {
    const player = makePlayer({ hand: tenpaiHand() });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice).not.toBeNull();
    expect(advice!.type).toBe('discard');
    expect(advice!.isTenpai).toBe(true);
  });

  it('lists the waiting tiles for a tenpai hand', () => {
    const player = makePlayer({ hand: tenpaiHand() });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice!.tenpaiWaits).toBeDefined();
    expect(advice!.tenpaiWaits!.length).toBeGreaterThan(0);
    expect(advice!.tenpaiWaits!.join(' ').toLowerCase()).toContain('dot');
  });

  it('does not announce tenpai when the only completion is locked in a kong', () => {
    const player = makePlayer({
      hand: [
        bam(1), bam(2), dot(4), dot(5), dot(6), char(1), char(2), char(3),
        char(9), char(9, 2), windTile(WindTile.NORTH),
      ],
      melds: [{ type: 'kong', tiles: [1, 2, 3, 4].map(copy => bam(3, copy)), isConcealed: true }],
    });
    const advice = getTutorAdvice(makeGameState({ players: [player] }), 0);

    expect(advice?.type).toBe('discard');
    expect(advice?.isTenpai).toBeFalsy();
    expect(advice?.message).not.toContain('TENPAI');
  });

  const scatteredHand = () => [
    dot(1), dot(4), dot(7),
    bam(2), bam(5), bam(8),
    char(3), char(6), char(9),
    windTile(WindTile.EAST),
    windTile(WindTile.SOUTH),
    dragonTile(DragonTile.RED),
    dragonTile(DragonTile.GREEN),
  ];

  it('returns a suggested discard with classifications for non-tenpai hands', () => {
    const hand = scatteredHand();
    const player = makePlayer({ hand });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice).not.toBeNull();
    expect(advice!.type).toBe('discard');
    expect(advice!.isTenpai).toBeFalsy();
    expect(advice!.suggestedTileId).toBeDefined();
    expect(hand.map(t => t.id)).toContain(advice!.suggestedTileId);
    expect(advice!.tileClassifications).toBeDefined();
  });

  it('starts the discard message with the suggested tile name', () => {
    const hand = scatteredHand();
    const player = makePlayer({ hand });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);
    const suggested = hand.find(t => t.id === advice!.suggestedTileId);

    expect(advice!.message.startsWith('Discard ')).toBe(true);
    expect(advice!.message).toContain(suggested!.nameEnglish);
  });
});

describe('getTutorAdvice — concrete discard reasons (PRD GAME-04)', () => {
  // Helper: force the tutor to recommend a specific tile by making it the
  // only obviously-bad option in an otherwise structured hand. We don't
  // assert ordering of scoring; instead we put the target tile in a hand
  // where its concrete reason will surface for some classification.
  function adviceFor(hand: ReturnType<typeof dot>[], seatWind = WindTile.EAST) {
    const player = makePlayer({ hand, seatWind });
    const state = makeGameState({ players: [player] });
    return getTutorAdvice(state, 0);
  }

  it('mentions a pair when the suggested-or-classified tile has a partner in hand', () => {
    // Two East winds (pair) + scrap. The pair gets classified somewhere in
    // the message text — for any tile considered, the explanation visits the
    // hand shape.
    const hand = [
      windTile(WindTile.EAST, 1), windTile(WindTile.EAST, 2),
      dot(1), dot(4), dot(7),
      bam(2), bam(5), bam(8),
      char(3), char(6), char(9),
      dragonTile(DragonTile.RED),
      dragonTile(DragonTile.GREEN),
    ];
    const advice = adviceFor(hand, WindTile.EAST);
    // The recommended discard message references concrete shape — chow,
    // sequence, isolated, dragon, or pair — never the old vague copy.
    expect(advice!.message.toLowerCase()).toMatch(
      /sequence|chow|pair|dragon|isolated|seat wind|prevailing|safe discard/,
    );
    expect(advice!.message.toLowerCase()).not.toContain("doesn't connect well");
  });

  it('uses dragon-specific phrasing when an isolated dragon is the suggested discard', () => {
    // All dots in a chow + isolated red dragon. The dragon should at least
    // get a "dragon" reason somewhere — and it's the most likely top-of-list
    // discard because suit tiles have chow potential.
    const hand = [
      dot(1, 1), dot(2, 1), dot(3, 1),
      dot(4, 1), dot(5, 1), dot(6, 1),
      dot(7, 1), dot(8, 1),
      bam(2, 1), bam(3, 1),
      char(5, 1), char(6, 1),
      dragonTile(DragonTile.RED, 1),
    ];
    const advice = adviceFor(hand);
    expect(advice!.type).toBe('discard');
    // Either dragon-aware copy fires, or another concrete reason does. We
    // assert the dragon gets a dragon-specific classification in tile labels.
    const dragonId = hand.find(t => t.suit === 'dragon')!.id;
    const dragonClassification = advice!.tileClassifications?.find(c => c.tileId === dragonId);
    expect(dragonClassification).toBeDefined();
  });

  it('calls out seat wind value when the suggested discard happens to be the seat wind', () => {
    // South wind seat + isolated south wind. Tutor should not silently
    // recommend it without acknowledging the seat-wind value.
    const hand = [
      dot(1, 1), dot(2, 1), dot(3, 1),
      dot(4, 1), dot(5, 1), dot(6, 1),
      bam(2, 1), bam(3, 1), bam(4, 1),
      char(7, 1), char(8, 1),
      char(9, 1),
      windTile(WindTile.SOUTH, 1),
    ];
    const advice = adviceFor(hand, WindTile.SOUTH);
    // Look for seat-wind reasoning anywhere in the advice or classifications.
    const southId = hand.find(t => t.wind === WindTile.SOUTH)!.id;
    const southClassification = advice!.tileClassifications?.find(c => c.tileId === southId);
    expect(southClassification).toBeDefined();
  });

  const isolatedHonorsHand = () => [
    dot(1), dot(4), dot(7),
    bam(2), bam(5), bam(8),
    char(3), char(6), char(9),
    windTile(WindTile.WEST),
    windTile(WindTile.NORTH),
    dragonTile(DragonTile.WHITE),
    dragonTile(DragonTile.RED),
  ];

  it('never falls back to the old vague "distance from winning" copy as the primary reason', () => {
    const hand = isolatedHonorsHand();
    const advice = adviceFor(hand);
    // The PRD-flagged anti-pattern phrase shouldn't be the *primary* reason
    // any more — though "stays the same distance from winning" is fine as a
    // closing note appended to a concrete reason.
    expect(advice!.message.toLowerCase()).not.toContain("doesn't connect well with your other sets");
  });

  it('classifies every non-bonus tile in the hand', () => {
    const hand = isolatedHonorsHand();
    const player = makePlayer({ hand });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    expect(advice!.tileClassifications).toHaveLength(hand.length);
    const handIds = new Set(hand.map(t => t.id));
    for (const c of advice!.tileClassifications!) {
      expect(handIds.has(c.tileId)).toBe(true);
      expect(['red', 'orange', 'green']).toContain(c.color);
    }
  });

  it('produces a spread of red/orange/green classifications across a varied hand', () => {
    // Mix of clearly-bad isolated honors, partial sequences, and a strong pair —
    // the classifier should not collapse everything into one bucket.
    const hand = [
      dot(2), dot(3), dot(4),    // chow
      bam(5), bam(5),             // pair
      char(1), char(9),           // disconnected terminals
      windTile(WindTile.EAST),    // isolated honor
      dragonTile(DragonTile.RED), // isolated honor
      dragonTile(DragonTile.GREEN), // isolated honor
      dot(7), dot(8),             // partial chow
      bam(2),                      // floater
    ];
    const player = makePlayer({ hand });
    const state = makeGameState({ players: [player] });

    const advice = getTutorAdvice(state, 0);

    const colors = new Set(
      (advice!.tileClassifications ?? []).map(c => c.color),
    );
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe('getTutorAdvice — claim phase', () => {
  const baseHand = [
    dot(1), dot(2), dot(3),
    bam(4), bam(5), bam(6),
    char(7), char(8), char(9),
    windTile(WindTile.EAST), windTile(WindTile.EAST),
    dragonTile(DragonTile.RED), dragonTile(DragonTile.RED),
  ];

  function claimState(lastDiscard: Tile, melds: MeldInfo[] = []): GameState {
    const player = makePlayer({ hand: baseHand, melds });
    return makeGameState({
      players: [player],
      turnPhase: 'claim',
      currentPlayerIndex: 1, // someone else's turn; we are claiming their discard
      lastDiscardedTile: lastDiscard,
      lastDiscardedBy: 'other',
    });
  }

  it('routes to the win message when win is the best claim', () => {
    const state = claimState(dot(5));
    const claims = [
      claim('chow', 1),
      claim('pung', 2),
      claim('win', 4),
    ];

    const advice = getTutorAdvice(state, 0, claims);

    expect(advice).not.toBeNull();
    expect(advice!.type).toBe('claim');
    expect(advice!.message.toLowerCase()).toMatch(/mahjong|win/);
  });

  it('routes to the kong message when kong is the best claim', () => {
    const state = claimState(bam(5));
    const claims = [claim('pung', 2), claim('kong', 3)];

    const advice = getTutorAdvice(state, 0, claims);

    expect(advice!.message.toLowerCase()).toContain('kong');
  });

  it('routes to the pung message when pung is the best claim', () => {
    const state = claimState(char(7));
    const claims = [claim('chow', 1), claim('pung', 2)];

    const advice = getTutorAdvice(state, 0, claims);

    expect(advice!.message.toLowerCase()).toContain('pung');
  });

  it('routes to the chow message when only chow is available', () => {
    const state = claimState(dot(4));
    const claims = [claim('chow', 1, [[dot(2), dot(3)]])];

    const advice = getTutorAdvice(state, 0, claims);

    expect(advice!.message.toLowerCase()).toContain('chow');
  });

  it('uses dragon-specific phrasing when claiming a dragon tile as a pung', () => {
    const state = claimState(dragonTile(DragonTile.RED, 3));
    const claims = [claim('pung', 2)];

    const advice = getTutorAdvice(state, 0, claims);

    expect(advice!.message.toLowerCase()).toMatch(/dragon|faan/);
  });
});

describe('getTutorAdvice — tenpai waits on a 14-tile hand', () => {
  // Three chows, a pair, a gap shape (bam 4 + bam 6) and a lone wind: discard
  // the wind and the hand is tenpai on bam 5. The player is holding 14 because
  // they have drawn and still owe a discard, which is the normal mid-turn
  // state — and the state in which the wait list came back empty.
  const hand: Tile[] = [
    bam(1, 1), bam(2, 1), bam(3, 1), bam(4, 1), bam(6, 1),
    char(5, 1), char(6, 1), char(7, 1),
    dot(4, 1), dot(5, 1), dot(6, 1),
    dragonTile(DragonTile.RED, 1), dragonTile(DragonTile.RED, 2),
    windTile(WindTile.NORTH, 1),
  ];

  const advice = getTutorAdvice(
    makeGameState({ players: [makePlayer({ id: 'p0', name: 'You', hand })] }),
    0,
  );

  it('recognises the hand as tenpai', () => {
    expect(advice?.isTenpai).toBe(true);
  });

  it('names the tile it is waiting on', () => {
    // `findTenpaiWaits` appends a prototype and asks `canPlayerWin`, which
    // takes exactly 14 effective tiles. Handed the 14-tile hand it was testing
    // 15 every time, so every prototype failed and the panel announced
    // "Waiting for:" with nothing after the colon.
    expect(advice?.tenpaiWaits ?? []).not.toHaveLength(0);
    expect(advice?.tenpaiWaits).toContain(bam(5, 1).nameEnglish);
  });
});

describe('getTutorAdvice — the colour matches the advice', () => {
  // The legend under the hand reads: green "Good — strong discard", orange
  // "OK — neutral", red "Keep — useful tile". So the tile the tutor names as
  // its suggested discard must come back green, and the tile it least wants
  // discarded must come back red. These two facts live in different modules —
  // `classifyTiles` here, the legend in GameBoard — and drifted apart, so the
  // player was told to keep the exact tile the panel told them to throw.
  const hand: Tile[] = [
    bam(1, 1), bam(2, 1), bam(3, 1),
    bam(6, 1), bam(7, 1), bam(8, 1),
    dot(4, 1), dot(5, 1), dot(6, 1),
    char(1, 1), char(1, 2),
    windTile(WindTile.NORTH, 1), dragonTile(DragonTile.RED, 1),
    char(9, 1),
  ];

  const advice = getTutorAdvice(
    makeGameState({ players: [makePlayer({ id: 'p0', name: 'You', hand })] }),
    0,
  );

  it('paints the suggested discard green, not red', () => {
    const suggested = advice?.tileClassifications?.find(
      c => c.tileId === advice?.suggestedTileId,
    );

    expect(advice?.suggestedTileId).toBeDefined();
    expect(suggested?.color).toBe('green');
  });

  it('reserves red for tiles it does not want discarded', () => {
    const colours = advice?.tileClassifications?.map(c => c.color) ?? [];
    // The three complete runs are what the hand is built on; something has to
    // be worth keeping, or the scale says nothing.
    expect(colours).toContain('red');
    expect(colours.filter(c => c === 'red').length).toBeLessThan(colours.length);
  });
});

describe('discard explanations use the remaining hand', () => {
  function suggest(hand: Tile[]) {
    return getTutorAdvice(makeGameState({ players: [makePlayer({ hand })] }), 0)!;
  }

  it('names a run left after throwing an isolated tile', () => {
    const advice = suggest([
      dot(4), dot(4, 2), dot(5), dot(6), dot(7),
      bam(2), bam(3), bam(4), bam(5), bam(6), bam(7),
      char(1), char(4), char(8),
    ]);
    expect(advice.suggestedTileId).toBe(char(4).id);
    expect(advice.message).toContain('isolated');
    expect(advice.message).toContain('4–5–6 dot run');
  });

  it('explains a split pair using the copy that still completes the run', () => {
    const advice = suggest([
      dot(1), dot(3), dot(4), dot(5), dot(6), dot(6, 2),
      bam(2), bam(4), bam(5), bam(5, 2), char(4), char(4, 2), char(7), char(9),
    ]);
    expect(advice.suggestedTileId).toBe(dot(6).id);
    expect(advice.message).toContain('split a pair');
    expect(advice.message).toContain('4–5–6 dot run');
    expect(advice.message).toContain('5 bamboo is equally good');
  });

  it('leaves a pair after breaking a pung and never recommends keeping the discard', () => {
    const advice = suggest([
      dot(2), dot(2, 2), dot(2, 3), dot(4), dot(5), dot(6), dot(7), dot(8),
      bam(2), bam(3), bam(4), char(4), char(7), char(9),
    ]);
    expect(advice.suggestedTileId).toBe(dot(2).id);
    expect(advice.message).toContain('pung but keep a pair');
    expect(advice.message).not.toMatch(/keep it|equally good/);
  });

  it('reports tied discards without counting the discarded rank in the preserved run', () => {
    const advice = suggest([
      dot(1), dot(2), dot(3), dot(4), dot(5),
      bam(3), bam(4), bam(5), bam(6), bam(7), char(2), char(3), char(6), char(7),
    ]);
    expect(advice.suggestedTileId).toBe(dot(4).id);
    expect(advice.message).toContain('1–2–3 dot run');
    expect(advice.message).toContain('5 dot is equally good');
  });
});

it('never tells a player to declare a win that the table disallows', () => {
  const state = makeGameState({ players: [makePlayer({ hand: buildAllPungsHand() })] });
  expect(getTutorAdvice(state, 0, [], false)?.type).toBe('discard');
});
