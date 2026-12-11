'use client';

import { useState } from 'react';
import { GLOSSARY } from '@/content/glossary';
import { FAN_TABLE, LIMIT_HANDS } from '@/content/scoringReference';
import { ScoringTab, HandsTab, GlossaryTab } from './Sections';
import { GuideLinks } from './GuideLinks';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';

type TabKey = 'tiles' | 'scoring' | 'hands' | 'glossary';

export default function ReferencePage() {
  const [activeTab, setActiveTab] = useState<TabKey>('tiles');
  const [searchQuery, setSearchQuery] = useState('');
  const searchResults = getReferenceSearchResults(searchQuery);

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'tiles', label: 'Tiles' },
    { key: 'scoring', label: 'Scoring' },
    { key: 'hands', label: 'Hands' },
    { key: 'glossary', label: 'Glossary' },
  ];

  return (
    <div className="min-h-screen">
      {/* Header */}
      <PageHeader
        eyebrow="REFERENCE"
        title="Quick Reference"
        description="Browse all 144 tiles or look up a scoring pattern, hand or Mahjong term."
        descriptionSpacing
      >
        <label className="sr-only" htmlFor="reference-search">Search reference</label>
        <input
          id="reference-search"
          type="search"
          value={searchQuery}
          onChange={event => setSearchQuery(event.target.value)}
          placeholder="Search tiles, scoring, hands, glossary..."
          className="w-full rounded-lg border-2 border-border/30 bg-elevated px-3 py-3 font-sans text-sm text-foreground placeholder:text-muted-foreground focus:border-info focus:outline-hidden"
        />
        <GuideLinks />
      </PageHeader>

      {/* Tab Bar — the active tab was conveyed by colour and a bottom border
          only, so assistive tech saw four identical buttons. */}
      <div
        role="tablist"
        aria-label="Reference sections"
        className="flex border-b border-border/20 bg-elevated sticky top-0 z-10"
      >
        {tabs.map(tab => (
          <button
            key={tab.key}
            role="tab"
            id={`reference-tab-${tab.key}`}
            aria-selected={activeTab === tab.key}
            aria-controls="reference-tabpanel"
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-3 text-sm font-sans transition-colors ${
              activeTab === tab.key
                ? 'text-info border-b-2 border-info'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div
        id="reference-tabpanel"
        role="tabpanel"
        aria-labelledby={`reference-tab-${activeTab}`}
        className="p-4"
      >
        {searchQuery.trim() ? (
          <SearchResults query={searchQuery} results={searchResults} />
        ) : (
          <>
            {activeTab === 'tiles' && <TilesTab />}
            {activeTab === 'scoring' && <ScoringTab />}
            {activeTab === 'hands' && <HandsTab />}
            {activeTab === 'glossary' && <GlossaryTab />}
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────
   Tiles Tab
   ───────────────────────────────────────── */

interface TileInfo {
  id: string;
  name: string;
  chinese: string;
}

const SUIT_TILES: { suit: string; color: string; tiles: TileInfo[] }[] = [
  {
    suit: 'Dots (筒子)',
    color: 'text-blue-400',
    tiles: Array.from({ length: 9 }, (_, i) => ({
      id: `dot-${i + 1}`,
      name: `${i + 1} Dot`,
      chinese: `${['一', '二', '三', '四', '五', '六', '七', '八', '九'][i]}筒`,
    })),
  },
  {
    suit: 'Bamboo (索子)',
    color: 'text-green-400',
    tiles: Array.from({ length: 9 }, (_, i) => ({
      id: `bamboo-${i + 1}`,
      name: i === 0 ? '1 Bamboo (Bird)' : `${i + 1} Bamboo`,
      chinese: `${['一', '二', '三', '四', '五', '六', '七', '八', '九'][i]}索`,
    })),
  },
  {
    suit: 'Characters (萬子)',
    color: 'text-red-400',
    tiles: Array.from({ length: 9 }, (_, i) => ({
      id: `char-${i + 1}`,
      name: `${i + 1} Character`,
      chinese: `${['一', '二', '三', '四', '五', '六', '七', '八', '九'][i]}萬`,
    })),
  },
];

const HONOR_TILES: TileInfo[] = [
  { id: 'wind-e', name: 'East Wind', chinese: '東' },
  { id: 'wind-s', name: 'South Wind', chinese: '南' },
  { id: 'wind-w', name: 'West Wind', chinese: '西' },
  { id: 'wind-n', name: 'North Wind', chinese: '北' },
  { id: 'dragon-r', name: 'Red Dragon', chinese: '中' },
  { id: 'dragon-g', name: 'Green Dragon', chinese: '發' },
  { id: 'dragon-w', name: 'White Dragon', chinese: '白' },
];

const BONUS_TILES: TileInfo[] = [
  { id: 'flower-1', name: 'Plum', chinese: '梅' },
  { id: 'flower-2', name: 'Orchid', chinese: '蘭' },
  { id: 'flower-3', name: 'Chrysanthemum', chinese: '菊' },
  { id: 'flower-4', name: 'Bamboo', chinese: '竹' },
  { id: 'season-1', name: 'Spring', chinese: '春' },
  { id: 'season-2', name: 'Summer', chinese: '夏' },
  { id: 'season-3', name: 'Autumn', chinese: '秋' },
  { id: 'season-4', name: 'Winter', chinese: '冬' },
];

function TileChip({ tile, color }: { tile: TileInfo; color?: string }) {
  return (
    <div className="ds-card p-2 text-center min-w-[70px]">
      <p className={`text-lg font-bold font-sans ${color || 'text-foreground'}`}>
        {tile.chinese}
      </p>
      <p className="text-[10px] text-muted-foreground font-sans mt-0.5 leading-tight">
        {tile.name}
      </p>
    </div>
  );
}

function TilesTab() {
  return (
    <div className="space-y-6">
      {/* Suit overview */}
      <div className="ds-card p-4">
        <p className="font-display text-[10px] text-highlight tracking-wider mb-2">TILE COUNT</p>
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

      {/* Suit tiles */}
      {SUIT_TILES.map(group => (
        <div key={group.suit}>
          <h2 className="font-display text-xs text-info mb-3">{group.suit.toUpperCase()}</h2>
          <p className="text-xs text-muted-foreground font-sans mb-2">9 tiles, 4 copies each (36 total)</p>
          <div className="flex flex-wrap gap-2">
            {group.tiles.map(tile => (
              <TileChip key={tile.id} tile={tile} color={group.color} />
            ))}
          </div>
        </div>
      ))}

      {/* Honor tiles */}
      <div>
        <h2 className="font-display text-xs text-info mb-3">HONOR TILES</h2>
        <p className="text-xs text-muted-foreground font-sans mb-2">7 types, 4 copies each (28 total)</p>
        <div className="flex flex-wrap gap-2">
          {HONOR_TILES.map(tile => (
            <TileChip
              key={tile.id}
              tile={tile}
              color={tile.id.startsWith('dragon') ? 'text-highlight' : 'text-purple-400'}
            />
          ))}
        </div>
      </div>

      {/* Bonus tiles */}
      <div>
        <h2 className="font-display text-xs text-info mb-3">BONUS TILES</h2>
        <p className="text-xs text-muted-foreground font-sans mb-2">8 unique tiles (1 copy each)</p>
        <div className="flex flex-wrap gap-2">
          {BONUS_TILES.map(tile => (
            <TileChip key={tile.id} tile={tile} color="text-success" />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ReferenceSearchResult {
  title: string;
  category: string;
  description: string;
}

function getReferenceSearchResults(query: string): ReferenceSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  const tileResults = [
    ...SUIT_TILES.flatMap(group => group.tiles.map(tile => ({
      title: tile.name,
      category: group.suit,
      description: `${tile.chinese} — ${group.suit} tile.`,
    }))),
    ...HONOR_TILES.map(tile => ({
      title: tile.name,
      category: 'Honor Tiles',
      description: `${tile.chinese} — wind or dragon honor tile.`,
    })),
    ...BONUS_TILES.map(tile => ({
      title: tile.name,
      category: 'Bonus Tiles',
      description: `${tile.chinese} — flower or season bonus tile.`,
    })),
  ];

  const scoringResults = FAN_TABLE.map(entry => ({
    title: entry.name,
    category: 'Scoring',
    description: `${entry.fan} fan — ${entry.description}`,
  }));

  const handResults = LIMIT_HANDS.map(hand => ({
    title: hand.name,
    category: 'Limit Hands',
    description: `${hand.chinese} — ${hand.description}`,
  }));

  const glossaryResults = GLOSSARY.map(entry => ({
    title: entry.term,
    category: 'Glossary',
    description: `${entry.chinese} — ${entry.definition}`,
  }));

  return [...tileResults, ...scoringResults, ...handResults, ...glossaryResults]
    .filter(item => `${item.title} ${item.category} ${item.description}`.toLowerCase().includes(normalized))
    .slice(0, 12);
}

function SearchResults({ query, results }: { query: string; results: ReferenceSearchResult[] }) {
  return (
    <div className="space-y-3">
      <p className="font-display text-[10px] text-info tracking-wider">
        Search results for &quot;{query.trim()}&quot;
      </p>
      {results.length === 0 ? (
        <div className="ds-card">
          <EmptyState
            title="No reference entries found."
            body="Try “dragon”, “fan”, “kong”, or “wall”."
            className="px-4 py-6"
          />
        </div>
      ) : (
        results.map(result => (
          <div key={`${result.category}-${result.title}`} className="ds-card p-4">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="font-sans text-base text-foreground font-bold">{result.title}</h2>
              <span className="rounded bg-info/10 px-2 py-0.5 font-display text-[8px] text-info">
                {result.category}
              </span>
            </div>
            <p className="font-sans text-sm text-muted-foreground leading-relaxed">{result.description}</p>
          </div>
        ))
      )}
    </div>
  );
}
