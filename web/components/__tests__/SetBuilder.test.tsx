import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SetBuilder } from '../SetBuilder';
import { TileSuit, TileType, Tile } from '@/models/Tile';

function makeDot(n: number, copy = 1): Tile {
  return {
    id: `dot_${n}_${copy}`,
    suit: TileSuit.DOT,
    type: TileType.SUIT,
    number: n,
    nameEnglish: `${n} Dot`,
    nameChinese: '',
    nameJapanese: '',
    assetPath: '',
  };
}

const testTiles = [
  makeDot(1, 1), makeDot(1, 2), makeDot(1, 3), makeDot(1, 4),
  makeDot(2, 1), makeDot(3, 1),
];

function selectTiles(...indexes: number[]) {
  const tiles = screen.getAllByRole('button', { name: /^\d$/ });
  for (const index of indexes) fireEvent.click(tiles[index]);
}

describe('SetBuilder', () => {
  it('renders available tiles', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    expect(screen.getByText('Available Tiles')).toBeInTheDocument();
  });

  it('keeps the visible rank and suit available to assistive technology', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    const tile = screen.getAllByRole('button', { name: '1' })[0];
    expect(tile).toHaveAccessibleDescription('1 Dot');
    fireEvent.click(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'true');
  });

  it('check button is disabled when no tiles selected', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    const checkBtn = screen.getByText('Check Set');
    expect(checkBtn).toBeDisabled();
  });

  it('selecting a tile enables the check button', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    selectTiles(0);
    expect(screen.getByText('Check Set')).not.toBeDisabled();
  });

  it('validates a pung (3 identical tiles)', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    selectTiles(0, 1, 2);
    fireEvent.click(screen.getByText('Check Set'));
    expect(screen.getByText(/Valid Pung/)).toBeInTheDocument();
  });

  it('validates a chow (3 consecutive tiles)', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    selectTiles(0, 4, 5);
    fireEvent.click(screen.getByText('Check Set'));
    expect(screen.getByText(/Valid Chow/)).toBeInTheDocument();
  });

  it('shows error for invalid set', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    selectTiles(0, 1, 5);
    fireEvent.click(screen.getByText('Check Set'));
    expect(screen.getByText(/Not a valid set/)).toBeInTheDocument();
  });

  it('reset clears selection and validation', () => {
    render(<SetBuilder availableTiles={testTiles} />);
    selectTiles(0);
    fireEvent.click(screen.getByText('Check Set'));
    fireEvent.click(screen.getByText('Reset'));
    expect(screen.getByText('Check Set')).toBeDisabled();
  });

  it('calls onValidSet when set is valid', () => {
    const handler = vi.fn();
    render(<SetBuilder availableTiles={testTiles} onValidSet={handler} />);
    selectTiles(0, 1, 2);
    fireEvent.click(screen.getByText('Check Set'));
    expect(handler).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({ suit: TileSuit.DOT })]),
      'pung',
    );
  });

  it('shows target set type instruction when provided', () => {
    render(<SetBuilder availableTiles={testTiles} targetSetType="pung" />);
    expect(screen.getByText('Build a:')).toBeInTheDocument();
  });
});
