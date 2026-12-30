import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import soundManager from '@/lib/soundManager';
import musicEngine from '@/lib/musicEngine';
import { store } from '@/store';
import { rootReducer } from '@/store/reducers/rootReducer';
import { SETTINGS_SET_MUSIC_ENABLED, SETTINGS_SET_MUSIC_VOLUME } from '@/store/actions/settingsActions';
import { newRoom, updateRoom } from '@/online/room';
import type { RoomView } from '@/online/protocol';
import { calendarLink } from '@/components/community/CalendarInvite';
import RoomEntry from '../RoomEntry';
import Room from '../Room';
import OnlineHand from '../OnlineHand';
import { readRooms, rememberSeat, roomTicket } from '../roomStorage';

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@vercel/analytics', () => ({ track: vi.fn() }));

vi.mock('@/lib/soundManager', () => ({
  default: { play: vi.fn(), resume: vi.fn() },
}));

vi.mock('@/lib/musicEngine', () => ({
  default: { setEnabled: vi.fn(), setVolume: vi.fn(), play: vi.fn(), stop: vi.fn(), resume: vi.fn() },
}));

const code = 'ABC12345';
const fetchMock = vi.fn();

function fixture() {
  const state = newRoom(code, false, 0);
  const host = updateRoom(state, { op: 'create', name: 'Lee' }, 0);
  const guest = updateRoom(state, { op: 'join', name: 'Zoe', code }, 1);
  const room = updateRoom(state, { op: 'poll', token: host.token, code }, 2);
  return { room, state, guest };
}

function renderRoom(code?: string, casual = false) {
  return render(<Provider store={store}><RoomEntry code={code} casual={casual} /></Provider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('accepts codes from the lobby, validating pasted input and never including seat credentials', () => {
  renderRoom();
  const open = screen.getByRole('button', { name: 'Open invitation' });
  expect(open).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/room code/), { target: { value: 'aBc 12345' } });
  fireEvent.click(open);
  expect(router.push).toHaveBeenCalledWith('/multiplayer/game/' + code);
});

it('creates a room, persists only the seat and navigates without exposing the token', async () => {
  const { room } = fixture();
  fetchMock.mockResolvedValueOnce(Response.json(room));
  renderRoom();
  fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: ' Lee ' } });
  fireEvent.click(screen.getByText('Create private room'));
  await waitFor(() => expect(router.push).toHaveBeenCalledWith('/multiplayer/game/' + code));
  const request = JSON.parse(fetchMock.mock.calls[0][1].body);
  expect(request).toEqual({ op: 'create', name: 'Lee', ticket: roomTicket(), requestId: expect.any(String) });
  expect(request.ticket).not.toBe(request.requestId);
  expect(readRooms()).toEqual([{ code, token: room.token, public: false, favorite: false }]);
});

it('keeps the seat without pulling the player back after leaving the lobby', async () => {
  const { room } = fixture();
  let respond!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>(resolve => { respond = resolve; }));
  const page = renderRoom();
  fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Lee' } });
  fireEvent.click(screen.getByText('Create private room'));
  page.unmount();
  await act(async () => { respond(Response.json(room)); });
  await waitFor(() => expect(readRooms()[0]?.token).toBe(room.token));
  expect(router.push).not.toHaveBeenCalled();
});

it('reports offline service errors and permits retrying a casual search', async () => {
  fetchMock.mockResolvedValueOnce(Response.json({ error: 'Service unavailable' }, { status: 503 }));
  renderRoom(undefined, true);
  fireEvent.click(screen.getByText('Find a match'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Service unavailable');
  expect(screen.getByText('Find a match')).toBeEnabled();
});

it('joins an invitation with a viewer-specific seat, and hides host privileges', async () => {
  const { guest } = fixture();
  fetchMock.mockImplementation(async () => Response.json(guest));
  renderRoom(code);
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Zoe' } });
  fireEvent.click(screen.getByText('Join room'));
  expect(musicEngine.resume).toHaveBeenCalled();
  expect(await screen.findByText('Zoe (you)')).toBeVisible();
  expect(screen.queryByText(/Deal now/)).toBeNull();
  expect(screen.getByText(/Waiting for Lee/)).toBeVisible();
});

it('restores a private seat, favorites the room and starts a hand using a revision', async () => {
  const { room, state } = fixture();
  rememberSeat(room);
  const started = updateRoom(state, { code, token: room.token, op: 'start', revision: room.revision }, 100);
  fetchMock.mockResolvedValueOnce(Response.json(room)).mockResolvedValueOnce(Response.json(started));
  renderRoom(code);
  await screen.findByRole('list', { name: 'Seat list' });
  fireEvent.click(screen.getByRole('button', { name: 'Favorite room' }));
  expect(readRooms()[0].favorite).toBe(true);
  fireEvent.click(screen.getByText(/Deal now/));
  expect(await screen.findByText('Choose a discard')).toBeVisible();
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
    code, token: room.token, op: 'start', revision: room.revision,
  });
  const tiles = screen.getAllByTestId('human-hand-tile');
  expect(tiles).toHaveLength(14);
  const discard = screen.getByRole('button', { name: 'Discard' });
  expect(discard).toBeDisabled();
  fireEvent.click(within(tiles[0]).getByRole('button'));
  fetchMock.mockResolvedValueOnce(Response.json({ error: 'Turn ended' }, { status: 409 }));
  fireEvent.click(discard);
  expect(await screen.findByRole('alert')).toHaveTextContent('Turn ended');
  expect(soundManager.play).not.toHaveBeenCalled();
  expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({
    code, token: room.token, op: 'act', revision: started.revision,
    action: { type: 'DISCARD', tileId: tiles[0].dataset.flightTile },
  });
});

it('plays a confirmed discard once for a guest and stays quiet on repeated polls', async () => {
  vi.useFakeTimers();
  const { room, state, guest } = fixture();
  const hand = updateRoom(state, { code, token: room.token, op: 'start', revision: room.revision }, 100);
  let snapshot = updateRoom(state, { code, token: guest.token, op: 'poll' }, 200);
  fetchMock.mockImplementation(async () => Response.json(snapshot));
  render(<Provider store={store}><Room code={code} token={guest.token}
    initialFavorite={false} onExpired={vi.fn()} /></Provider>);
  const poll = () => act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  await poll();
  expect(soundManager.play).not.toHaveBeenCalled();

  updateRoom(state, { code, token: room.token, op: 'act', revision: hand.revision,
    action: { type: 'DISCARD', tileId: hand.game!.players[hand.viewer].hand[0].id } }, 300);
  snapshot = updateRoom(state, { code, token: guest.token, op: 'poll' }, 400);
  await poll();
  await poll();
  expect(soundManager.play).toHaveBeenCalledExactlyOnceWith('tilePlace');
});

it('plays Parlour music for a guest only during their hand, without restarting on polls', async () => {
  vi.useFakeTimers();
  const { room, state, guest } = fixture();
  updateRoom(state, { code, token: room.token, op: 'start', revision: room.revision }, 100);
  const hand = updateRoom(state, { code, token: guest.token, op: 'poll' }, 200);
  let snapshot = guest;
  fetchMock.mockImplementation(async () => Response.json(snapshot));
  const page = render(<Provider store={store}><Room code={code} token={guest.token}
    initialFavorite={false} onExpired={vi.fn()} /></Provider>);
  const poll = () => act(async () => { await vi.advanceTimersByTimeAsync(1000); });
  await poll();
  fireEvent.pointerDown(window);
  expect(musicEngine.resume).toHaveBeenCalled();
  snapshot = { ...hand, game: null }; // Reserved seat, joining on the next deal.
  await poll();
  expect(musicEngine.play).not.toHaveBeenCalled();

  snapshot = hand;
  await poll();
  expect(musicEngine.play).toHaveBeenCalledExactlyOnceWith('parlour');
  vi.mocked(musicEngine.stop).mockClear();
  await poll();
  expect(musicEngine.play).toHaveBeenCalledTimes(1);
  expect(musicEngine.stop).not.toHaveBeenCalled();

  snapshot = { ...hand, phase: 'finished' };
  await poll();
  expect(musicEngine.stop).toHaveBeenCalledTimes(1);
  snapshot = { ...hand, handNumber: 2 };
  await poll();
  expect(musicEngine.play).toHaveBeenCalledTimes(2);
  page.unmount();
  expect(musicEngine.stop).toHaveBeenCalledTimes(2);
});

it('honours the local music switch and volume when restoring a host seat', async () => {
  const { room, state } = fixture();
  const hand = updateRoom(state, { code, token: room.token, op: 'start', revision: room.revision }, 100);
  fetchMock.mockImplementation(async () => Response.json(hand));
  const local = configureStore({ reducer: rootReducer });
  local.dispatch({ type: SETTINGS_SET_MUSIC_ENABLED, payload: false });
  local.dispatch({ type: SETTINGS_SET_MUSIC_VOLUME, payload: 35 });
  render(<Provider store={local}><Room code={code} token={room.token}
    initialFavorite={false} onExpired={vi.fn()} /></Provider>);
  await screen.findByText('Choose a discard');
  expect(musicEngine.setEnabled).toHaveBeenCalledWith(false);
  expect(musicEngine.play).not.toHaveBeenCalled();

  act(() => { local.dispatch({ type: SETTINGS_SET_MUSIC_ENABLED, payload: true }); });
  expect(musicEngine.play).toHaveBeenCalledExactlyOnceWith('parlour');
  expect(musicEngine.setVolume).toHaveBeenLastCalledWith(0.35);
  act(() => { local.dispatch({ type: SETTINGS_SET_MUSIC_VOLUME, payload: 50 }); });
  expect(musicEngine.setVolume).toHaveBeenLastCalledWith(0.5);
  expect(musicEngine.play).toHaveBeenCalledTimes(1);
});

it('forgets an expired seat and offers a fresh join', async () => {
  rememberSeat(fixture().room);
  fetchMock.mockResolvedValueOnce(Response.json({ error: 'Expired' }, { status: 403 }));
  renderRoom(code);
  expect(await screen.findByRole('alert')).toHaveTextContent('seat expired');
  expect(screen.getByText('Join room')).toBeDisabled();
  expect(readRooms()).toEqual([]);
});

it('retries a failed poll without repeating mutations', async () => {
  vi.useFakeTimers();
  const { room } = fixture();
  rememberSeat(room);
  fetchMock.mockRejectedValueOnce(new Error('No network')).mockResolvedValueOnce(Response.json(room));
  renderRoom(code);
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  expect(screen.getByRole('alert')).toHaveTextContent('Reconnecting');
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(screen.getByText('Lee (you)')).toBeVisible();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it('offers several chow combinations and submits only the permitted tile IDs', () => {
  const { room, state } = fixture();
  const view = updateRoom(state, { code, token: room.token, op: 'start', revision: room.revision }, 200);
  const game = view.game!;
  const player = game.players[0];
  const choices = [player.hand.slice(0, 2), player.hand.slice(2, 4)];
  const claiming: RoomView = {
    ...view,
    game: { ...game, turnPhase: 'claim', claimablePlayers: [player.id] },
    claims: [
      { playerId: player.id, claimType: 'chow', priority: 1, tilesFromHand: choices },
      { playerId: player.id, claimType: 'win', priority: 4, tilesFromHand: [player.hand] },
    ],
  };
  const act = vi.fn();
  render(<Provider store={store}><OnlineHand room={claiming} disabled={false} act={act} /></Provider>);
  fireEvent.click(screen.getAllByText(/Chow /)[1]);
  expect(act).toHaveBeenCalledWith({ type: 'CLAIM', claimType: 'chow', tileIds: choices[1].map(t => t.id) });
  fireEvent.click(screen.getByText('win'));
  expect(act).toHaveBeenCalledWith({ type: 'CLAIM', claimType: 'win', tileIds: [] });
  fireEvent.click(screen.getByText('Pass'));
  expect(act).toHaveBeenCalledWith({ type: 'PASS' });
});

it('reuses one browser ticket and one request id when room creation is retried', async () => {
  const { room } = fixture();
  fetchMock.mockRejectedValueOnce(new Error('Response lost')).mockResolvedValueOnce(Response.json(room));
  renderRoom();
  fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Lee' } });
  fireEvent.click(screen.getByText('Create private room'));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByText('Create private room'));
  await waitFor(() => expect(router.push).toHaveBeenCalled());
  const [first, second] = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body));
  expect(first.ticket).toEqual(roomTicket());
  expect(first.requestId).toEqual(expect.any(String));
  expect(first).toEqual(second);
});

it('shows the service error with an offline alternative while keeping the current seat', async () => {
  rememberSeat(fixture().room);
  fetchMock.mockResolvedValueOnce(Response.json({ error: 'Room service unavailable.' }, { status: 503 }));
  renderRoom(code);
  expect(await screen.findByRole('alert')).toHaveTextContent('Room service unavailable');
  expect(screen.getByRole('link', { name: 'Play solo' })).toHaveAttribute('href', '/play');
  expect(readRooms()).toHaveLength(1);
});

it('anchors a weekly club night to local time across the daylight saving transition', () => {
  const invite = decodeURIComponent(calendarLink(code, '2027-03-10T19:30', 'https://example.org', 'America/New_York')!);
  expect(invite).toContain('DTSTART;TZID=America/New_York:20270310T193000\r\n');
  expect(invite).toContain('RRULE:FREQ=WEEKLY');
  expect(invite).toContain('BEGIN:VTIMEZONE\r\nTZID:America/New_York');
  expect(invite).toContain('BEGIN:DAYLIGHT');
  expect(invite).toContain('TZOFFSETTO:-0400');
  expect(invite).toContain('RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU');
  expect(invite).toContain('BEGIN:STANDARD');
  expect(invite).toContain('TZOFFSETTO:-0500');
  expect(invite).toContain('RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU');
});

it('uses the same canonical zone in the definition and the meeting for a time zone alias', () => {
  const invite = decodeURIComponent(calendarLink(code, '2027-03-10T19:30', 'https://example.org', 'Asia/Calcutta')!);
  expect(invite).toContain('TZID:Asia/Kolkata\r\n');
  expect(invite).toContain('DTSTART;TZID=Asia/Kolkata:20270310T193000');
  expect(invite).toContain('TZOFFSETTO:+0530');
});

it('stops announcing reconnects while paused and refreshes before enabling room actions', async () => {
  vi.useFakeTimers();
  const { room } = fixture();
  fetchMock.mockImplementation(async () => Response.json({ ...room, phase: 'finished' }));
  render(<Provider store={store}><Room code={code} token={room.token} initialFavorite={false} onExpired={vi.fn()} /></Provider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(117_000); });
  fetchMock.mockRejectedValueOnce(new Error('Offline'));
  await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
  expect(screen.getByRole('alert')).toHaveTextContent('Reconnecting');
  await act(async () => { await vi.advanceTimersByTimeAsync(2_000); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText(/Rematch/)).toBeDisabled();
  await act(async () => { fireEvent.click(screen.getByText('Resume updates')); });
  expect(JSON.parse(fetchMock.mock.lastCall![1].body).op).toBe('poll');
  expect(screen.getByText(/Rematch/)).toBeEnabled();
});
