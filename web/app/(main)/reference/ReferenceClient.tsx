'use client';

import { useState } from 'react';
import RetroTile from '@/components/game/RetroTile';
import TileExamples, { chineseName } from '@/components/TileExamples';
import { getAllTiles, tileKey, type Tile } from '@/models/Tile';
import { GLOSSARY } from '@/content/glossary';
import { FAN_TABLE, LIMIT_HANDS } from '@/content/scoringReference';
import { ScoringTab, HandsTab, GlossaryTab } from './Sections';
import { GuideLinks } from './GuideLinks';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';

const sections = ['Tiles', 'Scoring', 'Hands', 'Glossary'] as const;
type Section = typeof sections[number];

export default function ReferencePage() {
  const [section, setSection] = useState<Section>('Tiles');
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<Section | 'All'>('All');
  const searching = !!searchQuery.trim();
  const tabs = searching ? ['All' as const, ...sections] : sections;
  const activeTab = searching ? filter : section;

  function selectTab(tab: Section | 'All') {
    if (tab !== 'All') setSection(tab);
    if (searching) setFilter(tab);
  }

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow="REFERENCE"
        title="Quick Reference"
        description="Browse all 144 tiles or look up a scoring pattern, hand or Mahjong term."
        className="px-3 py-4 sm:px-6 sm:py-6"
        descriptionSpacing
      >
        <label className="sr-only" htmlFor="reference-search">Search reference</label>
        <input
          id="reference-search"
          type="search"
          value={searchQuery}
          onChange={event => {
            setSearchQuery(event.target.value);
            if (!event.target.value.trim()) setFilter('All');
          }}
          placeholder="Search reference"
          className="w-full rounded-lg border-2 border-border/30 bg-elevated px-3 py-3 font-sans text-base text-foreground placeholder:text-muted-foreground focus:border-info focus:outline-hidden"
        />
        {!searching && <GuideLinks />}
      </PageHeader>

      <div
        role="tablist"
        aria-label="Reference sections"
        className="flex border-b border-border/20 bg-elevated sticky top-0 z-10"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab}
            role="tab"
            id={`reference-tab-${tab}`}
            aria-selected={activeTab === tab}
            aria-controls="reference-tabpanel"
            tabIndex={activeTab === tab ? 0 : -1}
            onClick={() => selectTab(tab)}
            onKeyDown={event => {
              let next: number;
              switch (event.key) {
                case 'ArrowRight': next = (index + 1) % tabs.length; break;
                case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
                case 'Home': next = 0; break;
                case 'End': next = tabs.length - 1; break;
                default: return;
              }
              event.preventDefault();
              selectTab(tabs[next]);
              document.getElementById(`reference-tab-${tabs[next]}`)?.focus();
            }}
            className={`min-h-11 min-w-11 grow text-xs sm:text-sm font-sans transition-colors ${
              activeTab === tab
                ? 'text-info border-b-2 border-info'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div
        id="reference-tabpanel"
        tabIndex={0}
        role="tabpanel"
        aria-labelledby={`reference-tab-${activeTab}`}
        className="py-4 sm:px-4"
      >
        {searching ? (
          <SearchResults query={searchQuery} results={getReferenceSearchResults(searchQuery, filter)} />
        ) : (
          <>
            {activeTab === 'Tiles' && <TilesTab />}
            {activeTab === 'Scoring' && <ScoringTab />}
            {activeTab === 'Hands' && <HandsTab />}
            {activeTab === 'Glossary' && <GlossaryTab />}
          </>
        )}
      </div>
    </div>
  );
}

const faces = [...new Map(getAllTiles().map(tile => [tileKey(tile), tile])).values()];
const groups = [
  ['Dots (筒子)', 'dot'],
  ['Bamboo (索子)', 'bamboo'],
  ['Characters (萬子)', 'character'],
  ['Winds (風牌)', 'wind'],
  ['Dragons (三元牌)', 'dragon'],
  ['Flowers (花牌)', 'flower'],
  ['Seasons (季牌)', 'season'],
].map(([title, suit]) => ({ title, tiles: faces.filter(tile => tile.suit === suit) }));

function TilesTab() {
  return (
    <div className="space-y-6">
      <div className="ds-card p-4">
        <p className="font-display text-xs text-highlight tracking-wider mb-2">TILE COUNT</p>
        <p className="text-sm font-sans text-foreground leading-relaxed">
          3 suits x 9 tiles x 4 copies = <span className="text-highlight">108</span> suit tiles
          <br />
          4 winds x 4 copies = <span className="text-highlight">16</span> honor tiles
          <br />
          3 dragons x 4 copies = <span className="text-highlight">12</span> honor tiles
          <br />
          4 flowers + 4 seasons = <span className="text-highlight">8</span> bonus tiles
          <br />
          <span className="text-info font-bold">Total: 144 tiles</span>
        </p>
      </div>

      {groups.map(group => (
        <section key={group.title} className="border-t border-border pt-5">
          <h2 className="mb-4 font-display text-base text-info">{group.title.toUpperCase()}</h2>
          <TileExamples tiles={group.tiles} />
        </section>
      ))}
    </div>
  );
}

interface ReferenceSearchResult {
  title: string;
  section: Section;
  description: string;
  category?: string;
  aliases?: string[];
  tile?: Tile;
}

const entries: ReferenceSearchResult[] = [
  ...groups.flatMap(group => group.tiles.map(tile => ({
    title: tile.nameEnglish,
    section: 'Tiles' as const,
    description: [chineseName(tile), group.title, !tile.number && `${tile.type} tile`].filter(Boolean).join(' · '),
    category: tile.number ? group.title : `${tile.type} tiles`,
    aliases: [
      chineseName(tile),
      ...(tile.number ? [`${tile.number} ${tile.suit}`] : []),
      ...(tileKey(tile) === 'bamboo_1' ? ['bird', '1 Bamboo (Bird)'] : []),
    ],
    tile,
  }))),
  ...FAN_TABLE.map(entry => ({
    title: entry.name,
    section: 'Scoring' as const,
    description: `${entry.fan} fan — ${entry.description}`,
  })),
  ...LIMIT_HANDS.map(hand => ({
    title: hand.name,
    section: 'Hands' as const,
    category: 'Limit Hands',
    aliases: [hand.chinese],
    description: `${hand.chinese} — ${hand.description}`,
  })),
  ...GLOSSARY.map(entry => ({
    title: entry.term,
    aliases: [entry.chinese, ...(entry.aliases ?? [])],
    section: 'Glossary' as const,
    description: `${entry.chinese} — ${entry.definition}`,
  })),
];

function getReferenceSearchResults(query: string, filter: Section | 'All') {
  const term = query.trim().toLowerCase();
  const exact: ReferenceSearchResult[] = [];
  const names: ReferenceSearchResult[] = [];
  const related: ReferenceSearchResult[] = [];

  for (const item of entries) {
    if (filter !== 'All' && item.section !== filter) continue;
    const titles = [item.title, ...(item.aliases ?? [])].map(name => name.toLowerCase());
    if (titles.includes(term)) exact.push(item);
    else if (titles.some(name => name.includes(term))) names.push(item);
    else if (`${item.section} ${item.category ?? ''} ${item.description}`.toLowerCase().includes(term)) related.push(item);
  }
  return [...exact, ...names, ...related];
}

function SearchResults({ query, results }: { query: string; results: ReferenceSearchResult[] }) {
  return (
    <div className="space-y-3">
      <p role="status" className="wrap-anywhere text-sm text-info">
        Search results for &quot;{query.trim()}&quot; · {results.length}
      </p>
      {results.length === 0 ? (
        <EmptyState title="No reference entries found." body="Try a shorter term or choose All." className="px-4 py-6" />
      ) : (
        results.map(result => (
          <div key={`${result.section}-${result.title}`} className="flex items-center gap-4 border-b border-border pb-4 [--tile-base-w:2.75rem]">
            {result.tile && <RetroTile tile={result.tile} />}
            <div className="min-w-0">
              <div className="mb-1 flex flex-wrap items-baseline gap-x-3">
                <h2 className="text-base font-bold">{result.title}</h2>
                <span className="text-xs text-info">{result.section}</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{result.description}</p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
