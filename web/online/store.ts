import { createHash, randomInt } from 'node:crypto';
import { gameStateFromJson } from '@/models/GameState';
import type { RoomRequest, RoomView } from './protocol';
import { hasTicket, newRoom, PUBLIC_WAIT_MS, type Room, updateRoom } from './room';
import { RoomError } from './requests';

const ROOM_TTL = 8 * 24 * 60 * 60;
const PREFIX = 'mahjong:rooms:v1:';
const QUEUE = PREFIX + 'casual';

// The original matchmaking key follows its seat for the room's rolling TTL.
// A duplicate tab may also need to record its own retry key in the same write.
interface Assignments {
  code: string;
  keys: string[];
}

export interface Store {
  read(key: string): Promise<string | null>;
  readPair(first: string, second: string): Promise<[string | null, string | null]>;
  swap(key: string, previous: string | null, value: string, ttlSeconds: number, assignments?: Assignments): Promise<boolean>;
}

export function memoryStore(): Store {
  const entries = new Map<string, { value: string; expiry: number }>();
  function read(key: string) {
    const entry = entries.get(key);
    if (!entry || entry.expiry <= Date.now()) return null;
    return entry.value;
  }
  return {
    async read(key) { return read(key); },
    async readPair(first, second) { return [read(first), read(second)]; },
    async swap(key, previous, value, ttl, assignments) {
      if (read(key) !== previous) return false;
      const keys = assignments?.keys ?? [];
      for (const mapping of keys) {
        const code = read(mapping);
        if (code && code !== assignments?.code) return false;
      }
      if (entries.size + keys.length + 1 > 500) {
        for (const [k, entry] of entries) if (entry.expiry <= Date.now()) entries.delete(k);
        const added = [key, ...keys].filter(k => !entries.has(k)).length;
        if (entries.size + added > 500) throw new RoomError('No free rooms. Try again later.', 503);
      }
      const expiry = Date.now() + ttl * 1000;
      entries.set(key, { value, expiry });
      if (assignments) for (const k of keys) entries.set(k, { value: assignments.code, expiry });
      return true;
    },
  };
}

// Compare the entire previous snapshot, including hidden claim responses and
// presence changes. The public turn revision alone cannot serialize writes.
const SWAP = `
  local current = redis.call('GET', KEYS[1]) or ''
  if current ~= ARGV[1] then return 0 end
  for i = 2, #KEYS do
    local assigned = redis.call('GET', KEYS[i])
    if assigned and assigned ~= ARGV[4] then return 0 end
  end
  redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3])
  for i = 2, #KEYS do
    redis.call('SET', KEYS[i], ARGV[4], 'EX', ARGV[3])
  end
  return 1
`;

function redisStore(url: string, token: string): Store {
  async function command(args: (string | number)[]) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), cache: 'no-store', signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error('Room store unavailable');
    const payload = await response.json();
    if (payload.error || !('result' in payload)) throw new Error('Room store command failed');
    return payload.result;
  }
  return {
    read: key => command(['GET', key]),
    readPair: (first, second) => command(['MGET', first, second]),
    async swap(key, previous, value, ttl, assignments) {
      if (!assignments?.keys.length) {
        const condition = previous === null ? ['NX'] : ['IFEQ', previous];
        return await command(['SET', key, value, ...condition, 'EX', ttl]) === 'OK';
      }
      const keys = [key, ...(assignments?.keys ?? [])];
      return await command(['EVAL', SWAP, keys.length, ...keys, previous ?? '', value, ttl, assignments?.code ?? '']) === 1;
    },
  };
}

const local = memoryStore();

export function roomStore(): Store {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return redisStore(url, token);
  if (process.env.NODE_ENV !== 'production' && !url && !token) return local;
  throw new RoomError('Online rooms are unavailable. Solo play is still available.', 503);
}

function roomCode(identity?: string) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = identity && createHash('sha256').update(identity).digest();
  return Array.from({ length: 8 }, (_, i) => alphabet[bytes ? bytes[i] % alphabet.length : randomInt(alphabet.length)]).join('');
}

function restore(raw: string): Room {
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.guests) || parsed.guests.length !== 4 ||
      !Number.isSafeInteger(parsed.revision) || typeof parsed.code !== 'string') {
    throw new RoomError('Invalid room snapshot.', 503);
  }
  if (parsed.game) parsed.game = gameStateFromJson(parsed.game);
  return parsed;
}

/** One public waiting room. The queue holds only its code, never any guest credentials. */
export async function serveRoom(input: RoomRequest, store: Store): Promise<RoomView> {
  const identity = input.op === 'create' && input.ticket && input.requestId
    ? input.ticket + ':' + input.requestId : undefined;
  // Save the match assignment separately from the short-lived lobby queue.
  // Retrying a lost fourth join must not send the guest to the next lobby.
  const assignment = input.op === 'find' && input.ticket && input.requestId
    ? PREFIX + 'request:' + createHash('sha256').update(input.ticket + ':' + input.requestId).digest('hex')
    : null;
  let collision = 0;
  for (let attempt = 0; attempt < 8; attempt++) {
    const [assigned, queued] = assignment
      ? await store.readPair(assignment, QUEUE)
      : [null, input.op === 'find' ? await store.read(QUEUE) : null];
    const pool = assigned ?? queued;
    const code = input.op === 'create' ? roomCode(identity && identity + ':' + collision)
      : input.op === 'find' ? pool ?? roomCode()
      : 'code' in input ? input.code : '';
    const key = PREFIX + code;
    const raw = await store.read(key);
    const now = Date.now();
    if (input.op !== 'create' && input.op !== 'find' && !raw) {
      throw new RoomError('Room not found or expired. Check your invite.', 404);
    }
    const room = raw ? restore(raw) : newRoom(code, input.op === 'find', now);
    if (input.op === 'create' && raw && (!identity || !hasTicket(room, input.ticket))) {
      collision++;
      continue;
    }
    if (assigned && input.op === 'find' && !hasTicket(room, input.ticket)) {
      throw new RoomError('This matchmaking request expired. Please reload.', 409);
    }
    if (input.op === 'find' && !hasTicket(room, input.ticket)) {
      if (!room.public || room.game || room.deadline <= now || room.guests.every(Boolean)) {
        await store.swap(QUEUE, pool, roomCode(), PUBLIC_WAIT_MS / 1000);
        continue;
      }
      if (!pool && !await store.swap(QUEUE, null, code, PUBLIC_WAIT_MS / 1000)) continue;
    }
    const response = updateRoom(room, input, now);
    if (assignment) room.guests[response.viewer]!.assignment ??= assignment;
    const value = JSON.stringify(room);
    if (value === raw && (!assignment || assigned)) return response;

    // Check the room and all mappings before writing either. A racing retry
    // that already joined another room wins, so re-read its assignment.
    const keys = new Set<string>();
    for (const guest of room.guests) if (guest?.assignment) keys.add(guest.assignment);
    if (assignment) keys.add(assignment);
    const mappings = keys.size ? { code, keys: [...keys] } : undefined;
    if (await store.swap(key, raw, value, ROOM_TTL, mappings)) return response;
  }
  throw new RoomError('The room is busy. Please try again.', 503);
}
