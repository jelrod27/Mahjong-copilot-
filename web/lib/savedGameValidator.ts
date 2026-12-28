import { DragonTile, FLOWER_NAMES, SEASON_NAMES, WindTile } from '@/models/Tile';

/**
 * Hand-rolled validator for saved-game snapshots.
 * Operates on raw parsed JSON (before *FromJson deserialisation).
 * Returns the first violation found; never throws.
 */

// Only phases that the solo controller can advance or settle are resumable.
const VALID_GAME_PHASES = new Set(['playing', 'finished']);
const VALID_TURN_PHASES = new Set(['draw', 'discard', 'claim']);

// Bonus suits — each unique bonus tile exists only once in the full set
const BONUS_SUITS = new Set(['flower', 'season']);

// The one save format. Older versions migrate forward on load; none is kept alongside it.
export const SAVE_VERSION = 2;
// Every version ever written, listed literally. Do NOT derive an entry from
// SAVE_VERSION: `[1, SAVE_VERSION]` would drop the outgoing version on the next
// bump, and the loader would delete every save in the field on that deploy.
// Adding a version here means teaching migrateSavedPayload to migrate it.
export const SUPPORTED_SAVE_VERSIONS: readonly number[] = [1, 2];

export interface ValidationFailure { ok: false; reason: string }
export interface ValidationOk { ok: true }
export type ValidationResult = ValidationOk | ValidationFailure;

/**
 * Optional decoration on a save: the presentation-event log a hand is replayed from.
 * Versioned independently of the save. Events stay untyped — nothing writes them yet.
 */
export interface PresentationLog {
  version: number;
  events: unknown[];
}

// A ceiling on what the reader will accept, sized well above one hand and in line
// with the turnHistory cap, so a corrupt or truncated blob cannot be handed on as a
// log. Retention — how many events are kept and what gets pruned — belongs to #120.
const MAX_PRESENTATION_LOG_EVENTS = 5000;

function fail(reason: string): ValidationFailure {
  return { ok: false, reason };
}

const ok: ValidationOk = { ok: true };

export function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function isTileShape(v: unknown): boolean {
  if (!isObject(v) || typeof v.id !== 'string' || !v.id) return false;
  const faces = [v.number, v.wind, v.dragon, v.flower, v.season];
  if (faces.filter(value => value !== undefined).length !== 1) return false;

  switch (v.suit) {
    case 'dot':
    case 'bamboo':
    case 'character':
      return typeof v.number === 'number' && Number.isInteger(v.number) && v.number >= 1 && v.number <= 9;
    case 'wind': return Object.values(WindTile).some(wind => wind === v.wind);
    case 'dragon': return Object.values(DragonTile).some(dragon => dragon === v.dragon);
    case 'flower': return FLOWER_NAMES.some(flower => flower === v.flower);
    case 'season': return SEASON_NAMES.some(season => season === v.season);
    default: return false;
  }
}

/**
 * Build a kind-key from a raw tile JSON object.
 * Mirrors tileKey() in web/models/Tile.ts but operates on raw JSON.
 */
function rawTileKey(t: Record<string, unknown>): string {
  const suit = t['suit'] as string;
  if (typeof t['number'] === 'number') return `${suit}_${t['number']}`;
  if (typeof t['wind'] === 'string') return `wind_${t['wind']}`;
  if (typeof t['dragon'] === 'string') return `dragon_${t['dragon']}`;
  if (typeof t['flower'] === 'string') return `flower_${t['flower']}`;
  if (typeof t['season'] === 'string') return `season_${t['season']}`;
  return t['id'] as string;
}

function validateTiles(tiles: unknown[], label: string): ValidationFailure | null {
  for (let i = 0; i < tiles.length; i++) {
    if (!isTileShape(tiles[i])) {
      return fail(`${label}[${i}] is not a valid tile object`);
    }
  }
  return null;
}

function validateGamePayload(game: Record<string, unknown>): ValidationResult {
  // Players: exactly 4
  const players = game['players'];
  if (!Array.isArray(players) || players.length !== 4) {
    return fail(`players must be an array of exactly 4 (got ${Array.isArray(players) ? players.length : typeof players})`);
  }

  for (let i = 0; i < 4; i++) {
    const p = players[i];
    if (!isObject(p)) return fail(`players[${i}] is not an object`);
    if (typeof p['id'] !== 'string') return fail(`players[${i}].id is not a string`);
    if (!Array.isArray(p['hand'])) return fail(`players[${i}].hand is not an array`);
    if (!Array.isArray(p['melds'])) return fail(`players[${i}].melds is not an array`);
    if (!Array.isArray(p['flowers'])) return fail(`players[${i}].flowers is not an array`);
    if ((p['hand'] as unknown[]).length > 14) {
      return fail(`players[${i}].hand.length ${(p['hand'] as unknown[]).length} exceeds cap of 14`);
    }
  }

  // currentPlayerIndex: integer 0..3
  const cpi = game['currentPlayerIndex'];
  if (!Number.isInteger(cpi) || (cpi as number) < 0 || (cpi as number) > 3) {
    return fail(`currentPlayerIndex must be integer 0–3 (got ${cpi})`);
  }

  // phase: must be a valid GamePhase
  const phase = game['phase'];
  if (typeof phase !== 'string' || !VALID_GAME_PHASES.has(phase)) {
    return fail(`phase '${phase}' is not a valid GamePhase`);
  }

  // turnPhase: if present, must be a valid TurnPhase
  const turnPhase = game['turnPhase'];
  if (turnPhase !== undefined && (typeof turnPhase !== 'string' || !VALID_TURN_PHASES.has(turnPhase))) {
    return fail(`turnPhase '${turnPhase}' is not a valid TurnPhase`);
  }

  // Array length caps
  const wall = game['wall'];
  if (Array.isArray(wall) && wall.length > 144) {
    return fail(`wall.length ${wall.length} exceeds cap of 144`);
  }
  const deadWall = game['deadWall'];
  if (Array.isArray(deadWall) && deadWall.length > 144) {
    return fail(`deadWall.length ${deadWall.length} exceeds cap of 144`);
  }
  const discardPile = game['discardPile'];
  if (Array.isArray(discardPile) && discardPile.length > 144) {
    return fail(`discardPile.length ${discardPile.length} exceeds cap of 144`);
  }
  const turnHistory = game['turnHistory'];
  if (Array.isArray(turnHistory) && turnHistory.length > 2000) {
    return fail(`turnHistory.length ${turnHistory.length} exceeds cap of 2000`);
  }
  if (Array.isArray(turnHistory)) {
    for (const turn of turnHistory) {
      if (!isObject(turn) || (turn.tile != null && !isTileShape(turn.tile))) {
        return fail('invalid turn history entry');
      }
    }
  }
  if (Array.isArray(game.pendingClaims)) {
    for (const claim of game.pendingClaims) {
      if (!isObject(claim) || (claim.tiles != null && (!Array.isArray(claim.tiles) || !claim.tiles.every(isTileShape)))) {
        return fail('invalid pending claim');
      }
    }
  }
  const playerIds = new Set(players.map(player => player.id));
  if (playerIds.size !== 4) return fail('duplicate player ID');
  const isSeatList = (list: unknown) => Array.isArray(list) && list.every(id => playerIds.has(id));
  if ((game.claimablePlayers != null && !isSeatList(game.claimablePlayers)) ||
      (game.passedPlayers != null && !isSeatList(game.passedPlayers))) {
    return fail('invalid claim seats');
  }
  const draw = game.drawResult;
  if (isObject(draw) && draw.reason === 'wallExhausted' &&
      (!isSeatList(draw.tenpaiPlayerIds) || !isSeatList(draw.notenPlayerIds))) {
    return fail('invalid draw seats');
  }
  const playerDiscards = game['playerDiscards'];
  if (isObject(playerDiscards)) {
    for (const [k, v] of Object.entries(playerDiscards)) {
      if (Array.isArray(v) && v.length > 144) {
        return fail(`playerDiscards['${k}'].length ${v.length} exceeds cap of 144`);
      }
    }
  }

  // Tile shape and physical-location accounting.
  //
  // A physical tile is *owned* by exactly one authoritative location: the wall, the
  // dead wall, a player's hand, a meld, a player's flowers, or the discard pile. The
  // remaining tile fields are aliases — playerDiscards indexes the discard pile by
  // player, and lastDrawnTile / lastDiscardedTile / winningTile point at a tile that
  // already sits somewhere authoritative. An alias may repeat an id freely; two
  // authoritative locations claiming one id is physically impossible and is rejected.
  const owners = new Map<string, string>();
  const tilesById = new Map<string, Record<string, unknown>>();

  const addOwned = (arr: unknown, label: string): ValidationFailure | null => {
    if (!Array.isArray(arr)) return null;
    const err = validateTiles(arr, label);
    if (err) return err;
    for (const t of arr) {
      const tile = t as Record<string, unknown>;
      const id = tile['id'] as string;
      const owner = owners.get(id);
      if (owner !== undefined) {
        return fail(
          owner === label
            ? `tile id '${id}' appears twice in ${label}`
            : `tile id '${id}' appears in both ${owner} and ${label}`
        );
      }
      owners.set(id, label);
      tilesById.set(id, tile);
    }
    return null;
  };

  const addAliasArr = (arr: unknown, label: string): ValidationFailure | null => {
    if (!Array.isArray(arr)) return null;
    const err = validateTiles(arr, label);
    if (err) return err;
    for (const t of arr) {
      const tile = t as Record<string, unknown>;
      if (!tilesById.has(tile['id'] as string)) tilesById.set(tile['id'] as string, tile);
    }
    return null;
  };

  const addAlias = (t: unknown, label: string): ValidationFailure | null => {
    if (t === undefined || t === null) return null;
    if (!isTileShape(t)) return fail(`${label} is not a valid tile object`);
    const tile = t as Record<string, unknown>;
    if (!tilesById.has(tile['id'] as string)) tilesById.set(tile['id'] as string, tile);
    return null;
  };

  let err: ValidationFailure | null;

  // Authoritative locations
  err = addOwned(wall, 'wall'); if (err) return err;
  err = addOwned(deadWall, 'deadWall'); if (err) return err;
  err = addOwned(discardPile, 'discardPile'); if (err) return err;

  for (let i = 0; i < 4; i++) {
    const p = players[i] as Record<string, unknown>;
    err = addOwned(p['hand'], `players[${i}].hand`); if (err) return err;
    err = addOwned(p['flowers'], `players[${i}].flowers`); if (err) return err;
    const melds = p['melds'] as unknown[];
    for (let m = 0; m < melds.length; m++) {
      const meld = melds[m];
      if (isObject(meld) && Array.isArray(meld['tiles'])) {
        err = addOwned(meld['tiles'], `players[${i}].melds[${m}].tiles`); if (err) return err;
      }
    }
  }

  // Aliases — references to tiles the locations above already own
  err = addAlias(game['lastDrawnTile'], 'lastDrawnTile'); if (err) return err;
  err = addAlias(game['lastDiscardedTile'], 'lastDiscardedTile'); if (err) return err;
  err = addAlias(game['winningTile'], 'winningTile'); if (err) return err;

  if (isObject(playerDiscards)) {
    for (const [k, v] of Object.entries(playerDiscards)) {
      err = addAliasArr(v, `playerDiscards['${k}']`); if (err) return err;
    }
  }

  // Multiset legality, over distinct physical tiles. A drawn tile is in its hand and
  // in lastDrawnTile; a discard is in discardPile, in that player's discards and in
  // lastDiscardedTile. Counting those references separately made every save after the
  // first draw look like it held five of a kind.
  if (tilesById.size > 144) {
    return fail(`total tile count ${tilesById.size} exceeds 144`);
  }

  const kindCounts = new Map<string, number>();
  for (const t of tilesById.values()) {
    const key = rawTileKey(t);
    const suit = t['suit'] as string;
    const prev = kindCounts.get(key) ?? 0;
    const next = prev + 1;
    kindCounts.set(key, next);

    const maxCopies = BONUS_SUITS.has(suit) ? 1 : 4;
    if (next > maxCopies) {
      return fail(`tile kind '${key}' appears ${next} times (max ${maxCopies})`);
    }
  }

  return ok;
}

function validateMatchPayload(match: Record<string, unknown>): ValidationResult {
  const playerScores = match['playerScores'];
  if (!Array.isArray(playerScores) || playerScores.length !== 4) {
    return fail(`playerScores must be an array of 4 (got ${Array.isArray(playerScores) ? playerScores.length : typeof playerScores})`);
  }
  for (let i = 0; i < 4; i++) {
    if (typeof playerScores[i] !== 'number' || !isFinite(playerScores[i] as number)) {
      return fail(`playerScores[${i}] is not a finite number (got ${playerScores[i]})`);
    }
  }

  const playerNames = match['playerNames'];
  if (!Array.isArray(playerNames) || playerNames.length !== 4) {
    return fail(`playerNames must be an array of 4`);
  }
  for (let i = 0; i < 4; i++) {
    if (typeof playerNames[i] !== 'string') {
      return fail(`playerNames[${i}] is not a string`);
    }
  }

  const { phase, difficulty, currentDealerIndex, humanPlayerId } = match;
  if (typeof currentDealerIndex !== 'number' || !Number.isInteger(currentDealerIndex) || currentDealerIndex < 0 || currentDealerIndex > 3) {
    return fail('invalid match dealer index');
  }
  if (typeof humanPlayerId !== 'string' || !humanPlayerId) {
    return fail('missing human player ID');
  }
  if (phase !== 'playing' && phase !== 'betweenHands' && phase !== 'finished') {
    return fail('invalid match phase');
  }
  if (difficulty !== 'easy' && difficulty !== 'medium' && difficulty !== 'hard') {
    return fail('invalid match difficulty');
  }

  // A present non-array reaches matchStateFromJson's `handResults?.map(...)`, where
  // optional chaining does not save it — it throws and the save is cleared.
  const handResults = match['handResults'];
  if (handResults !== undefined && handResults !== null) {
    if (!Array.isArray(handResults)) {
      return fail(`handResults must be an array (got ${typeof handResults})`);
    }
    if (handResults.length > 200) {
      return fail(`handResults.length ${handResults.length} exceeds cap of 200`);
    }
    // handResultFromJson dereferences each entry, so a null or primitive throws there.
    for (let i = 0; i < handResults.length; i++) {
      if (!isObject(handResults[i])) {
        return fail(`handResults[${i}] is not an object`);
      }
    }
  }

  return ok;
}

/**
 * Is this payload's stored version one the loader knows? Checked before migration,
 * so an unrecognised version is rejected without the shape rules of a newer format
 * ever being applied to an older payload.
 */
export function isSupportedSaveVersion(parsed: unknown): boolean {
  if (!isObject(parsed)) return false;
  const version = parsed['version'];
  return typeof version === 'number' && SUPPORTED_SAVE_VERSIONS.includes(version);
}

/**
 * Read the optional presentation log off a raw payload.
 * Anything absent or misshapen is discarded rather than failed — the log is
 * decoration, and a corrupt one may never cost a player their match.
 * validateSavedGamePayload ignores this key for the same reason.
 */
export function readPresentationLog(parsed: unknown): PresentationLog | undefined {
  if (!isObject(parsed)) return undefined;

  const log = parsed['presentationLog'];
  if (!isObject(log)) return undefined;

  const version = log['version'];
  const events = log['events'];
  if (!Number.isInteger(version) || (version as number) < 1) return undefined;
  if (!Array.isArray(events)) return undefined;
  if (events.length > MAX_PRESENTATION_LOG_EVENTS) return undefined;

  return { version: version as number, events };
}

/**
 * Validate a raw parsed JSON payload from localStorage before handing it to
 * gameStateFromJson / matchStateFromJson. Returns the first violation found.
 * Never throws.
 */
export function validateSavedGamePayload(parsed: unknown): ValidationResult {
  if (!isObject(parsed)) {
    return fail('payload is not an object');
  }

  const version = parsed['version'];
  if (typeof version !== 'number' || !SUPPORTED_SAVE_VERSIONS.includes(version)) {
    return fail(`version must be one of ${SUPPORTED_SAVE_VERSIONS.join(', ')} (got ${parsed['version']})`);
  }

  // savedAt is deliberately not required: no production code reads it, and rejecting
  // a payload over it would mean deleting a match that is otherwise fully restorable.
  // loadGame reads it defensively instead.

  const rawMatch = parsed['match'];
  const rawGame = parsed['game'];

  if (isObject(rawMatch) && rawMatch.phase === 'playing' && rawGame == null && rawMatch.currentHand == null) {
    return fail('playing match has no hand to resume');
  }

  // Check every hand that the loader may deserialise.
  const handPayloads: [unknown, string][] = [[rawGame, 'game']];
  if (isObject(rawMatch)) handPayloads.push([rawMatch['currentHand'], 'match.currentHand']);

  for (const [hand, label] of handPayloads) {
    if (hand === undefined || hand === null) continue;
    if (!isObject(hand)) {
      return fail(`${label} payload is not an object`);
    }
    if (isObject(rawMatch) && rawMatch.phase === 'betweenHands' && hand.phase !== 'finished') {
      return fail('between-hands recap must be a finished hand');
    }
    const result = validateGamePayload(hand);
    if (!result.ok) return result;
    if (isObject(rawMatch) && Array.isArray(hand.players)) {
      if (hand.players[0].id !== rawMatch.humanPlayerId || hand.players[0].isAI) {
        return fail('hand does not match the human seat');
      }
      if (hand.players.slice(1).some(player => player.isAI !== true)) {
        return fail('solo opponents must be AI players');
      }
    }
  }

  if (rawMatch !== undefined && rawMatch !== null) {
    if (!isObject(rawMatch)) {
      return fail('match payload is not an object');
    }
    const result = validateMatchPayload(rawMatch);
    if (!result.ok) return result;
  }

  return ok;
}
