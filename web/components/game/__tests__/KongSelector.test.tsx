import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import KongSelector, { type KongOption } from '../KongSelector';
import ActionBar from '../ActionBar';
import { Tile, TileSuit, TileType } from '@/models/Tile';

vi.mock('../RetroTile', () => ({
  default: ({ tile }: { tile: Tile }) => <div data-testid={`tile-${tile.id}`} />,
}));

function makeTile(suit: TileSuit, num: number, copy: number): Tile {
  return {
    id: `${suit}_${num}_${copy}`,
    suit,
    type: TileType.SUIT,
    number: num,
    nameEnglish: `${num} ${suit}`,
    nameChinese: '',
    nameJapanese: '',
    assetPath: '',
  };
}

const KONG_OPT_1: KongOption = {
  kind: 'concealed',
  tile: makeTile(TileSuit.DOT, 5, 1),
  tiles: [1, 2, 3, 4].map(c => makeTile(TileSuit.DOT, 5, c)),
};

const KONG_OPT_2: KongOption = {
  kind: 'addToPung',
  tile: makeTile(TileSuit.BAMBOO, 2, 4),
  tiles: [1, 2, 3, 4].map(c => makeTile(TileSuit.BAMBOO, 2, c)),
};

describe('KongSelector and ActionBar multi-kong flow', () => {
  it('renders every kong option and invokes onSelect with the chosen tile', () => {
    const onSelect = vi.fn();
    const onCancel = vi.fn();
    render(<KongSelector options={[KONG_OPT_1, KONG_OPT_2]} onSelect={onSelect} onCancel={onCancel} />);

    expect(screen.getByText('Concealed')).toBeInTheDocument();
    expect(screen.getByText('Add to Pung')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add-to-pung kong/i }));
    expect(onSelect).toHaveBeenCalledWith(KONG_OPT_2.tile);

    fireEvent.click(screen.getByTestId('kong-cancel-button'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('opens KongSelector from ActionBar when multiple kongs are available', () => {
    const onKong = vi.fn(() => true);
    render(
      <ActionBar
        canDiscard
        canDeclareKong
        kongOptions={[KONG_OPT_1, KONG_OPT_2]}
        canDeclareWin={false}
        claimOptions={[]}
        onDiscard={() => true}
        onKong={onKong}
        onWin={() => false}
        onClaimBest={() => false}
        onSubmitChow={() => false}
        onPass={() => false}
        turnPhase="discard"
        isHumanTurn
      />,
    );

    // Clicking Kong opens chooser instead of auto-declaring first option
    fireEvent.click(screen.getByRole('button', { name: /^Kong$/i }));
    expect(onKong).not.toHaveBeenCalled();
    expect(screen.getByTestId('kong-selector')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /concealed kong/i })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: /^Kong$/i })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: /^Kong$/i }));

    // Picking the second kong passes its exact tile
    fireEvent.click(screen.getByRole('button', { name: /add-to-pung kong/i }));
    expect(onKong).toHaveBeenCalledWith(KONG_OPT_2.tile);
    expect(screen.getByRole('button', { name: /^Kong$/i })).toHaveFocus();
  });

  it('resets kong picker when the human discard turn ends so it does not auto-reopen later', () => {
    const baseProps = {
      canDiscard: true,
      canDeclareKong: true,
      kongOptions: [KONG_OPT_1, KONG_OPT_2],
      canDeclareWin: false,
      claimOptions: [],
      onDiscard: () => true,
      onKong: () => true,
      onWin: () => false,
      onClaimBest: () => false,
      onSubmitChow: () => false,
      onPass: () => false,
    };

    const { rerender } = render(
      <ActionBar {...baseProps} turnPhase="discard" isHumanTurn turnTimer={15000} turnTimeout={20000} />,
    );

    // Open chooser and confirm a timer tick does not close it
    fireEvent.click(screen.getByRole('button', { name: /^Kong$/i }));
    rerender(
      <ActionBar {...baseProps} turnPhase="discard" isHumanTurn turnTimer={14000} turnTimeout={20000} />,
    );
    expect(screen.getByTestId('kong-selector')).toBeInTheDocument();

    // Turn expires / moves away from human discard turn
    rerender(
      <ActionBar {...baseProps} turnPhase="claim" isHumanTurn={false} turnTimer={0} turnTimeout={20000} />,
    );

    // Later human discard turn starts — normal action buttons show, not the stale chooser
    rerender(
      <ActionBar {...baseProps} turnPhase="discard" isHumanTurn turnTimer={20000} turnTimeout={20000} />,
    );
    expect(screen.queryByTestId('kong-selector')).toBeNull();
    expect(screen.getByTestId('discard-tile-button')).toBeInTheDocument();
  });
});
