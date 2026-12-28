import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import TileFlightLayer from '../TileFlightLayer';
import { GamePhase, type GameState } from '@/models/GameState';
import { TileSuit, TileType, WindTile, type Tile } from '@/models/Tile';

vi.mock('../RetroTile', () => ({
  default: () => <div data-testid="retro-tile" />,
}));

function makeTile(id: string): Tile {
  return {
    id,
    suit: TileSuit.DOT,
    type: TileType.SUIT,
    number: 1,
    nameEnglish: '1 Dot',
    nameChinese: '一筒',
    nameJapanese: '一筒',
    assetPath: '',
  };
}

function makeGameState(handTile: Tile, lastDiscardedTile: Tile): GameState {
  return {
    id: 'g1',
    variant: 'Hong Kong Mahjong',
    phase: GamePhase.PLAYING,
    turnPhase: 'discard',
    players: [
      {
        id: 'human',
        name: 'You',
        isAI: false,
        hand: [handTile],
        melds: [],
        score: 0,
        seatWind: WindTile.EAST,
        isDealer: true,
        flowers: [],
      },
    ],
    currentPlayerIndex: 0,
    wall: [],
    deadWall: [],
    discardPile: [makeTile('old_discard_1'), lastDiscardedTile],
    playerDiscards: { human: [makeTile('old_discard_1'), lastDiscardedTile] },
    lastDiscardedTile,
    lastDiscardedBy: 'human',
    pendingClaims: [],
    claimablePlayers: [],
    passedPlayers: [],
    prevailingWind: WindTile.EAST,
    finalScores: {},
    createdAt: new Date(),
    turnHistory: [],
    turnTimeLimit: 20,
  };
}

describe('TileFlightLayer bounded DOM measurements', () => {
  let media: EventTarget & { matches: boolean };
  beforeEach(() => {
    media = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', () => media);
    document.body.innerHTML = '';
  });

  afterEach(() => vi.unstubAllGlobals());

  it('primes hand and discard positions when reduced motion ends without a game update', () => {
    media.matches = true;
    const measure = vi.fn(() => new DOMRect(0, 0, 30, 40));
    for (const id of ['hand_1', 'last_discard']) {
      const tile = document.createElement('div');
      tile.dataset.flightTile = id;
      tile.getBoundingClientRect = measure;
      document.body.append(tile);
    }
    const game = makeGameState(makeTile('hand_1'), makeTile('last_discard'));
    render(<TileFlightLayer gameState={game} humanPlayerId="human" />);
    expect(measure).not.toHaveBeenCalled();
    act(() => {
      media.matches = false;
      media.dispatchEvent(new Event('change'));
    });
    expect(measure).toHaveBeenCalledTimes(2);
    expect(document.querySelector('.tile-flight-layer')).toBeNull();
  });

  it('measures only human hand tiles and lastDiscardedTile, skipping older discard pool tiles', () => {
    const handTile = makeTile('hand_1');
    const lastDiscard = makeTile('last_discard');

    const oldEl = document.createElement('div');
    oldEl.setAttribute('data-flight-tile', 'old_discard_1');
    const oldRectSpy = vi.fn(() => ({ left: 0, top: 0, width: 30, height: 40 } as DOMRect));
    oldEl.getBoundingClientRect = oldRectSpy;

    const handEl = document.createElement('div');
    handEl.setAttribute('data-flight-tile', 'hand_1');
    const handRectSpy = vi.fn(() => ({ left: 10, top: 20, width: 30, height: 40 } as DOMRect));
    handEl.getBoundingClientRect = handRectSpy;

    const lastEl = document.createElement('div');
    lastEl.setAttribute('data-flight-tile', 'last_discard');
    const lastRectSpy = vi.fn(() => ({ left: 50, top: 60, width: 30, height: 40 } as DOMRect));
    lastEl.getBoundingClientRect = lastRectSpy;

    document.body.append(oldEl, handEl, lastEl);

    render(<TileFlightLayer gameState={makeGameState(handTile, lastDiscard)} humanPlayerId="human" />);

    expect(handRectSpy).toHaveBeenCalledTimes(1);
    expect(lastRectSpy).toHaveBeenCalled();
    expect(oldRectSpy).not.toHaveBeenCalled();
  });
});
