import { gameStateFromJson } from '@/models/GameState';
import type { RoomRequest, RoomView } from '@/online/protocol';

export class RoomError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function requestRoom(request: RoomRequest, signal?: AbortSignal): Promise<RoomView> {
  const timeout = AbortSignal.timeout(10_000);
  const response = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  const payload = await response.json();
  if (!response.ok) throw new RoomError(response.status, payload.error ?? 'Could not reach the room.');
  if (!payload || typeof payload.token !== 'string' || !/^[A-Z0-9]{8}$/.test(payload.code)
    || !Array.isArray(payload.seats) || payload.seats.length !== 4 || !payload.seats[payload.viewer]
    || !Array.isArray(payload.claims) || !['lobby', 'playing', 'finished'].includes(payload.phase)) {
    throw new RoomError(503, 'Could not read the room. Reconnecting…');
  }
  if (payload.game) payload.game = gameStateFromJson(payload.game);
  return payload;
}
