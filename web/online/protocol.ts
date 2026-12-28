import type { RedactedState } from '@/engine/redaction';
import type { AvailableClaim, ClaimType, ScoringResult } from '@/engine/types';

export const REACTIONS = ['Hello', 'Nice hand', 'Good luck', 'Well played'] as const;
export type Reaction = typeof REACTIONS[number];

export type Intent =
  | { type: 'DISCARD' | 'DECLARE_KONG'; tileId: string }
  | { type: 'DECLARE_WIN' | 'PASS' }
  | { type: 'CLAIM'; claimType: ClaimType; tileIds: string[] };

export type RoomRequest =
  | { op: 'create' | 'find'; name: string; ticket?: string; requestId?: string }
  | { op: 'join'; code: string; name: string; ticket?: string }
  | ({ code: string; token: string } & (
      | { op: 'poll' | 'leave' }
      | { op: 'lock'; locked: boolean }
      | { op: 'kick'; guestId: string }
      | { op: 'report'; guestId: string; reason: 'name' | 'conduct' }
      | { op: 'react'; reaction: Reaction }
      | { op: 'start'; revision: number; cup?: boolean }
      | { op: 'act'; revision: number; action: Intent }
    ));

export interface ClubCup {
  completed: number;
  points: number[];
}

export interface HandSummary {
  hand: number;
  winner: string | null;
  faan: number;
  changes: number[];
}

export interface RoomView {
  cup: ClubCup | null;
  lastCup: { names: string[]; points: number[] } | null;
  lastResult: HandSummary | null;
  code: string;
  token: string;
  public: boolean;
  host: number;
  viewer: number;
  locked: boolean;
  createdAt: number;
  seats: {
    name: string;
    npc: boolean;
    disconnected: boolean;
    waiting: boolean;
    guestId: string | null;
    wins: number;
    hands: number;
    points: number;
    reaction: Reaction | null;
  }[];
  revision: number;
  handNumber: number;
  humansAtDeal: number;
  /** Milliseconds left for this decision or public lobby countdown. */
  remainingMs: number;
  /** Null in lobby and for late arrivals. Date fields serialize to ISO strings. */
  game: RedactedState | null;
  phase: 'lobby' | 'playing' | 'finished';
  claims: AvailableClaim[];
  scoring: ScoringResult | null;
}
