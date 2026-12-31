# 048 · Coaching and controls

Phase 2 covers F6–F10 of the UI review.

1. Recheck the active save slot on exit. Keep unreadable saves intact and warn before abandoning progress in disposable hands.
2. Explain discards using the remaining hand. Identify tied choices and distinguish the coach’s recommendation from lower claim risk in practice.
3. Make the offline rack a single Tab stop. Use arrows to move focus, Space or Enter to select, and Tab to reach Discard. Keep multiplayer controls unchanged.
4. Verify compact layouts, exit and resume behaviour, and keyboard play through a full Daily Hand.

## Regression coverage

- Engine fixtures cover isolated tiles, pairs, pungs, competing runs, tied scores and a win blocked by the faan minimum.
- Component and controller tests cover repeated tile faces, sorting, unavailable storage and Daily Hand rollover.
- Chromium tests cover every rack position in solo, Guided and Play with Hints, a failed save followed by a successful resume, and leaving Guided before and after a move.
- The mobile checks use Chromium touch emulation. Physical phones and screen readers remain untested.
