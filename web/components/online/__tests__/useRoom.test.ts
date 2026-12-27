import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { newRoom, updateRoom } from '@/online/room';
import type { RoomView } from '@/online/protocol';
import { useRoom } from '../useRoom';

const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@vercel/analytics', () => ({ track: vi.fn() }));

const fetchRoom = vi.fn();
const expired = vi.fn();
const seat = updateRoom(newRoom('ABC12345', false, 0), { op: 'create', name: 'June' }, 0);

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

async function open(phase: RoomView['phase'], isPublic = false) {
  fetchRoom.mockImplementation(async () => Response.json({ ...seat, phase, public: isPublic }));
  const { result } = renderHook(() => useRoom(seat.code, seat.token, expired));
  await advance(0);
  fetchRoom.mockClear(); // Count only scheduled polls after the initial read.
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', fetchRoom);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it('stops polling an abandoned result screen after two minutes', async () => {
  const room = await open('finished');
  await advance(600_000);
  expect(fetchRoom).toHaveBeenCalledTimes(119);
  expect(room.current.idle).toBe('paused');
});

it.each([
  ['playing', false, true],
  ['lobby', true, true],
  ['lobby', false, false],
] as const)('keeps polling a %s room every second (public %s, hidden %s)', async (phase, isPublic, hidden) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  const room = await open(phase, isPublic);
  await advance(180_000);
  expect(fetchRoom).toHaveBeenCalledTimes(180);
  expect(room.current.idle).toBe('active');
});

it('gives a private lobby two minutes from hiding the tab and refreshes it on return', async () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const room = await open('lobby');
  await advance(180_000);
  hidden.mockReturnValue(true);
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await advance(120_000);
  expect(fetchRoom).toHaveBeenCalledTimes(299);
  expect(room.current.idle).toBe('paused');
  hidden.mockReturnValue(false);
  act(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await advance(0);
  expect(fetchRoom).toHaveBeenCalledTimes(300);
  expect(room.current.idle).toBe('active');
});

it('starts a fresh grace period after play and dismisses the warning on local activity', async () => {
  const room = await open('playing');
  await advance(180_000);
  fetchRoom.mockImplementation(async () => Response.json({ ...seat, phase: 'finished' }));
  await advance(100_000);
  expect(room.current.idle).toBe('active');
  await advance(1_000);
  expect(room.current.idle).toBe('warning');
  act(() => { window.dispatchEvent(new Event('keydown')); });
  await advance(21_000);
  expect(room.current.idle).toBe('active');
  expect(fetchRoom).toHaveBeenCalledTimes(302);
});

it('blocks stale actions until the first poll on return succeeds', async () => {
  const room = await open('finished');
  await advance(120_000);
  let respond!: (response: Response) => void;
  fetchRoom.mockReturnValueOnce(new Promise<Response>(resolve => { respond = resolve; }));
  act(() => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('pointerdown'));
  });
  expect(room.current.busy).toBe(true);
  await act(async () => { await room.current.send({ op: 'start', revision: 0 }); });
  expect(fetchRoom).toHaveBeenCalledTimes(120);
  expect(JSON.parse(fetchRoom.mock.lastCall![1].body).op).toBe('poll');
  await act(async () => { respond(Response.json({ ...seat, phase: 'playing' })); });
  expect(room.current.busy).toBe(false);
  expect(room.current.room?.phase).toBe('playing');
});

it.each([403, 404])('offers re-entry if the resumed seat has expired (%i)', async status => {
  await open('finished');
  await advance(120_000);
  fetchRoom.mockResolvedValueOnce(Response.json({ error: 'Expired' }, { status }));
  act(() => { window.dispatchEvent(new Event('online')); });
  await advance(0);
  expect(expired).toHaveBeenCalledTimes(1);
});

it('keeps polling if an in-flight poll finds a rematch at the idle cutoff', async () => {
  const room = await open('finished');
  await advance(118_000);
  let respond!: (response: Response) => void;
  fetchRoom.mockReturnValueOnce(new Promise<Response>(resolve => { respond = resolve; }));
  await advance(2_000);
  fetchRoom.mockImplementation(async () => Response.json({ ...seat, phase: 'playing' }));
  await act(async () => { respond(Response.json({ ...seat, phase: 'playing' })); });
  await advance(2_000);
  expect(fetchRoom).toHaveBeenCalledTimes(121);
  expect(room.current.idle).toBe('active');
});
