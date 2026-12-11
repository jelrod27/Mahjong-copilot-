'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { track } from '@vercel/analytics';
import type { RoomRequest, RoomView } from '@/online/protocol';
import { forgetSeat } from './roomStorage';
import { requestRoom, RoomError } from './requestRoom';

type Command<T> = T extends { token: string } ? Omit<T, 'token' | 'code'> : never;
export type RoomCommand = Command<RoomRequest>;

export function useRoom(code: string, token: string, onExpired: () => void) {
  const router = useRouter();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<{ polling: boolean; controller: AbortController } | null>(null);
  const lastPhase = useRef<RoomView['phase'] | null>(null);
  const retryAt = useRef(0);
  const disconnected = useRef(false);

  const send = useCallback(async (command: RoomCommand) => {
    const polling = command.op === 'poll';
    // Never apply an older poll over an action or replay an action after a
    // timeout. Only the server knows whether the first request succeeded.
    if (active.current && (polling || !active.current.polling)) return;
    if (polling && Date.now() < retryAt.current) return;
    active.current?.controller.abort();
    const controller = new AbortController();
    active.current = { polling, controller };
    if (!polling) {
      setBusy(true);
      setMessage('');
    }
    try {
      const next = await requestRoom({ code, token, ...command }, controller.signal);
      if (controller.signal.aborted) return;
      if (command.op === 'leave') {
        forgetSeat(code);
        router.replace('/multiplayer/lobby');
        return;
      }
      if (disconnected.current) {
        track('Room reconnected');
        setMessage('');
      }
      if (command.op === 'report') setMessage('Report recorded for this room.');
      if (command.op === 'start' && next.handNumber > 1) track('Room rematch');
      if (next.phase === 'finished' && lastPhase.current === 'playing' && next.game) {
        track('Room hand finished', { humans: next.humansAtDeal, public: next.public });
      }
      lastPhase.current = next.phase;
      disconnected.current = false;
      setOffline('');
      setRoom(next);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof RoomError && [403, 404].includes(error.status)) {
        forgetSeat(code);
        onExpired();
        return;
      }
      if (error instanceof RoomError && !polling) setMessage(error.message);
      if (polling || !(error instanceof RoomError) || error.status >= 500) {
        disconnected.current = true;
        retryAt.current = Date.now() + 3000;
        setOffline(error instanceof RoomError ? error.message : 'Connection interrupted.');
      }
    } finally {
      if (!controller.signal.aborted) {
        active.current = null;
        if (!polling) setBusy(false);
      }
    }
  }, [code, token, router, onExpired]);

  useEffect(() => {
    const poll = () => void send({ op: 'poll' });
    poll();
    const timer = window.setInterval(poll, 1000);
    window.addEventListener('online', poll);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', poll);
      active.current?.controller.abort();
      active.current = null;
    };
  }, [send]);

  return { room, send, message, offline, busy };
}
