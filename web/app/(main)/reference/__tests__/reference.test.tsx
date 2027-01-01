import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import ReferencePage from '../page';

describe('ReferencePage', () => {
  it('renders all 4 tab buttons', () => {
    render(<ReferencePage />);
    expect(screen.getByText('Tiles')).toBeDefined();
    expect(screen.getByText('Scoring')).toBeDefined();
    expect(screen.getByText('Hands')).toBeDefined();
    expect(screen.getByText('Glossary')).toBeDefined();
  });

  it('default tab shows tiles content with "Bamboo"', () => {
    render(<ReferencePage />);
    expect(screen.getByText(/BAMBOO/)).toBeDefined();
  });

  it('clicking "Scoring" tab shows fan table with "Self-Drawn" entry', () => {
    render(<ReferencePage />);
    fireEvent.click(screen.getByText('Scoring'));
    expect(screen.getByText('Self-Drawn Win')).toBeDefined();
    expect(screen.getByText('FAN TABLE')).toBeDefined();
  });

  it('clicking "Glossary" tab shows term definitions', () => {
    render(<ReferencePage />);
    fireEvent.click(screen.getByText('Glossary'));
    expect(screen.getByText('Chow')).toBeDefined();
    expect(screen.getByText('Pung')).toBeDefined();
    expect(screen.getByText('Fan')).toBeDefined();
  });

  it('clicking "Hands" tab shows limit hands', () => {
    render(<ReferencePage />);
    fireEvent.click(screen.getByText('Hands'));
    expect(screen.getByText('Thirteen Orphans')).toBeDefined();
    expect(screen.getByText('LIMIT HANDS')).toBeDefined();
  });

  it('lists each of the 42 tile faces once with its English and Chinese name', () => {
    render(<ReferencePage />);
    const faces = screen.getAllByRole('img', { name: /Mahjong tile:/ });
    expect(faces).toHaveLength(42);
    expect(new Set(faces.map(face => face.getAttribute('aria-label'))).size).toBe(42);
    expect(screen.getByText('一索').closest('figure')).toHaveTextContent('One Bamboo');
    expect(screen.getByText('菊').closest('figure')).toHaveTextContent('Chrysanthemum Flower');
  });

  it('matches glossary aliases and recovers from an empty filtered search', () => {
    render(<ReferencePage />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'triplet' } });
    expect(screen.getByRole('heading', { name: 'Pung' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Tiles' }));
    expect(screen.getByText('No reference entries found.')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    expect(screen.getByRole('heading', { name: 'Pung' })).toBeVisible();
  });

  it.each([
    ['honor tiles', 'East Wind'],
    ['bonus tiles', 'Plum Flower'],
    ['limit hands', 'Thirteen Orphans'],
    ['bird', 'One Bamboo'],
    ['龍', 'Dragon'],
  ])('finds %s by its category or alternate name', (value, title) => {
    render(<ReferencePage />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value } });
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
  });

  it('searches across reference content in All', () => {
    render(<ReferencePage />);

    fireEvent.change(screen.getByRole('searchbox', { name: /search reference/i }), {
      target: { value: 'dragon' },
    });

    expect(screen.getByText(/Search results for "dragon"/i)).toBeInTheDocument();
    expect(screen.getByText('Red Dragon')).toBeInTheDocument();
    expect(screen.getByText('Dragon Pung')).toBeInTheDocument();
  });
});
