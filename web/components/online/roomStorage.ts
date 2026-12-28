import type { RoomView } from '@/online/protocol';

const KEY = '16bit-mahjong-rooms';
type Seat = { code: string; token: string; favorite: boolean; public: boolean };

// A private browser may disable storage. Keep a seat through client-side
// navigation in that case, but never put its credentials in the invite URL.
let temporary: Seat[] | undefined;

export function readRooms(): Seat[] {
  if (temporary) return temporary;
  try {
    const seats: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (Array.isArray(seats)) {
      return seats.filter(s => s && typeof s.code === 'string' && /^[A-Z0-9]{8}$/.test(s.code)
        && typeof s.token === 'string' && typeof s.favorite === 'boolean' && typeof s.public === 'boolean');
    }
  } catch { /* Missing storage or corrupt history. */ }
  return [];
}

function save(seats: Seat[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(seats));
    temporary = undefined;
  } catch {
    temporary = seats;
  }
}

export function rememberSeat({ code, token, public: isPublic }: RoomView, favorite = false) {
  const others = readRooms().filter(s => s.code !== code);
  const seats = [{ code, token, favorite, public: isPublic }, ...others];
  save(seats.filter((s, i) => s.favorite || i < 10));
}

export function forgetSeat(code: string) {
  save(readRooms().filter(s => s.code !== code));
}

const TICKET_KEY = '16bit-mahjong-room-ticket';
let privateTicket: string | undefined;

/** Identify retries and duplicate tabs without putting a credential in an invite. */
export function roomTicket(): string {
  try {
    const saved = localStorage.getItem(TICKET_KEY);
    if (saved && /^[a-f0-9-]{36}$/i.test(saved)) return saved;
    const ticket = crypto.randomUUID();
    localStorage.setItem(TICKET_KEY, ticket);
    return ticket;
  } catch {
    return privateTicket ??= crypto.randomUUID();
  }
}
