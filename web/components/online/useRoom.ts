'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { track } from '@vercel/analytics';
import type { RoomRequest, RoomView } from '@/online/protocol';
import { forgetSeat } from './roomStorage';
import { requestRoom, RoomError } from './requestRoom';

const PAUSE_MS = 120_000;
const WARN_MS = PAUSE_MS - 20_000;
type Idle = 'active' | 'warning' | 'paused' | 'refreshing';

type Command<T> = T extends { token: string } ? Omit<T, 'token' | 'code'> : never;
export type RoomCommand = Command<RoomRequest>;

export function useRoom(code: string, token: string, onExpired: () => void) {
  const router = useRouter();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [message, setMessage] = useState('');
  const [offline, setOffline] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef<{ polling: boolean; controller: AbortController } | null>(null);
  const latest = useRef<RoomView | null>(null);
  const lastActivity = useRef(0);
  const [idle, setIdle] = useState<Idle>('active');
  const idleRef = useRef<Idle>('active');
  const changeIdle = useCallback((next: Idle) => {
    if (idleRef.current === next) return;
    idleRef.current = next;
    setIdle(next);
  }, []);
  const retryAt = useRef(0);
  const disconnected = useRef(false);

  const send = useCallback(async (command: RoomCommand) => {
    const polling = command.op === 'poll';
    if (idleRef.current === 'paused' || (!polling && idleRef.current === 'refreshing')) return;
    // Never apply an older poll over an action or replay an action after a
    // timeout. Only the server knows whether the first request succeeded.
    if (active.current && (polling || !active.current.polling)) return;
    if (polling && Date.now() < retryAt.current) return;
    active.current?.controller.abort();
    const controller = new AbortController();
    active.current = { polling, controller };
    if (!polling) {
      lastActivity.current = Date.now();
      changeIdle('active');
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
      if (next.phase === 'finished' && latest.current?.phase === 'playing' && next.game) {
        track('Room hand finished', { humans: next.humansAtDeal, public: next.public });
      }
      if (latest.current?.phase !== next.phase || idleRef.current === 'refreshing') {
        lastActivity.current = Date.now();
        changeIdle('active');
      }
      latest.current = next;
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
  }, [code, token, router, onExpired, changeIdle]);

  const resume = useCallback(() => {
    lastActivity.current = Date.now();
    if (idleRef.current === 'warning') changeIdle('active');
    if (idleRef.current !== 'paused') return;
    changeIdle('refreshing');
    retryAt.current = 0;
    void send({ op: 'poll' });
  }, [changeIdle, send]);

  useEffect(() => {
    const poll = () => void send({ op: 'poll' });
    const tick = () => {
      if (active.current || idleRef.current === 'paused') return;
      const current = latest.current;
      // Active hands and casual lobbies rely on every tick to advance the game.
      if (current?.phase === 'finished' || (current?.phase === 'lobby' && !current.public && document.hidden)) {
        const elapsed = Date.now() - lastActivity.current;
        if (elapsed >= PAUSE_MS) return changeIdle('paused');
        if (elapsed >= WARN_MS) changeIdle('warning');
      }
      poll();
    };
    const visibility = () => {
      if (!document.hidden) resume();
      else if (latest.current?.phase === 'lobby') lastActivity.current = Date.now();
    };
    const online = () => {
      if (idleRef.current === 'paused') resume();
      else poll();
    };
    const activity = ['pointerdown', 'keydown', 'scroll', 'focus'];
    poll();
    const timer = window.setInterval(tick, 1000);
    for (const event of activity) window.addEventListener(event, resume);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', online);
    return () => {
      clearInterval(timer);
      for (const event of activity) window.removeEventListener(event, resume);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', online);
      active.current?.controller.abort();
      active.current = null;
    };
  }, [changeIdle, resume, send]);

  return { room, send, message, offline, busy: busy || idle === 'paused' || idle === 'refreshing', idle, resume };
}
