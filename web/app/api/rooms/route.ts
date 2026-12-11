import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';
import { parseRequest, RoomError } from '@/online/requests';
import { roomStore, serveRoom } from '@/online/store';

export const runtime = 'nodejs';

const headers = { 'Cache-Control': 'no-store' };

const MAX_BYTES = 2048;

async function readBody(request: Request) {
  const overflow = new RoomError('Room request too large.', 413);
  if (Number(request.headers.get('content-length')) > MAX_BYTES) throw overflow;
  const reader = request.body?.getReader();
  if (!reader) throw new RoomError('Invalid JSON.', 400);

  const bytes = new Uint8Array(MAX_BYTES);
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (length + value.byteLength > MAX_BYTES) {
        void reader.cancel().catch(() => {});
        throw overflow;
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder().decode(bytes.subarray(0, length));
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    if (!checkRateLimit('rooms:' + ip, 2400, 60_000).allowed) {
      throw new RoomError('Too many requests. Please wait a moment.', 429);
    }
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      throw new RoomError('JSON request required.', 415);
    }
    const input = parseRequest(JSON.parse(await readBody(request)));
    if ((input.op === 'create' || input.op === 'find' || input.op === 'join')
      && !checkRateLimit('rooms:join:' + ip, 30, 60_000).allowed) {
      throw new RoomError('Too many room attempts. Try again in one minute.', 429);
    }
    return Response.json(await serveRoom(input, roomStore()), { headers });
  } catch (err) {
    const fault = err instanceof RoomError ? err : err instanceof SyntaxError
      ? new RoomError('Invalid JSON.', 400)
      : new RoomError('Room service unavailable. Try again shortly.', 503);
    return Response.json({ error: fault.message }, { status: fault.status, headers });
  }
}
