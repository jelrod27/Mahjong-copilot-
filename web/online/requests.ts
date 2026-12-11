import { REACTIONS, type Intent, type RoomRequest } from './protocol';

export class RoomError extends Error {
  constructor(message: string, readonly status = 409) {
    super(message);
  }
}

function validIntent(intent: Intent): boolean {
  switch (intent?.type) {
    case 'PASS':
    case 'DECLARE_WIN':
      return true;
    case 'DISCARD':
    case 'DECLARE_KONG':
      return typeof intent.tileId === 'string';
    case 'CLAIM':
      return ['chow', 'pung', 'kong', 'win'].includes(intent.claimType)
        && Array.isArray(intent.tileIds)
        && intent.tileIds.length <= 3
        && intent.tileIds.every(id => typeof id === 'string')
        && (intent.claimType !== 'win' || intent.tileIds.length === 0);
    default:
      return false;
  }
}

export function parseRequest(value: unknown): RoomRequest {
  const input = value as RoomRequest;
  if (!input || typeof input !== 'object') throw new RoomError('Invalid request.', 400);
  if ('code' in input && (typeof input.code !== 'string' || !/^[A-Z0-9]{8}$/.test(input.code))) {
    throw new RoomError('Enter an eight-character room code.', 400);
  }
  if (input.op === 'create' || input.op === 'find' || (input.op === 'join' && 'code' in input)) {
    for (const key of [input.ticket, 'requestId' in input ? input.requestId : undefined]) {
      if (key !== undefined && (typeof key !== 'string' || !/^[a-f0-9-]{32,64}$/i.test(key))) {
        throw new RoomError('Invalid guest credential.', 400);
      }
    }
    if (typeof input.name !== 'string' || !/^[\p{L}\p{N} _-]{1,16}$/u.test(input.name.trim())) {
      throw new RoomError('Choose a name with 1–16 letters, numbers, spaces, underscores or dashes.', 400);
    }
    return { ...input, name: input.name.trim() };
  }
  if ('token' in input && 'code' in input && typeof input.token === 'string') {
    switch (input.op) {
      case 'poll':
      case 'leave':
        return input;
      case 'lock':
        if (typeof input.locked === 'boolean') return input;
        break;
      case 'kick':
        if (typeof input.guestId === 'string') return input;
        break;
      case 'report':
        if (typeof input.guestId === 'string' && ['name', 'conduct'].includes(input.reason)) return input;
        break;
      case 'react':
        if (REACTIONS.includes(input.reaction)) return input;
        break;
      case 'act':
        if (Number.isSafeInteger(input.revision) && validIntent(input.action)) return input;
        break;
      case 'start':
        if (Number.isSafeInteger(input.revision) &&
            (input.cup === undefined || typeof input.cup === 'boolean')) return input;
        break;
    }
  }
  throw new RoomError('Invalid room request.', 400);
}
