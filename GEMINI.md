# 16 Bit Mahjong — Gemini Agent Guidance

Follow [AGENTS.md](./AGENTS.md) as the single source of truth for repository architecture, commands, testing, coverage thresholds, branching, and GitHub workflow.

Follow [CONTEXT.md](./CONTEXT.md) for domain vocabulary (`Hand`, `Round`, `Match`, `Seat`, `Player`, `Occupant`, `Assists` — avoid `Game` as a domain term) and [web/AGENTS.md](./web/AGENTS.md) for Next.js 16 guidance.

## Quick Summary

- **Active codebase:** `web/` only — Next.js 16 (App Router), React 19, TypeScript 6, Redux Toolkit (settings and progress only), Tailwind CSS v4 (`@theme` in `web/app/globals.css`), Vitest, Playwright, Sentry.
- **Pure seams:** `web/engine/` → `web/presentation/` & `web/scene/` → React UI. Never import React, Redux, three.js, DOM APIs, or network/AI clients inside `web/engine/`, `web/presentation/`, or `web/scene/`.
- **Live play state:** Owned by `useGameController` (`web/components/game/useGameController.ts`) and persisted via `web/lib/matchStorage.ts` — do not move match state into Redux.
- **Verification (from `web/`):** `npm run lint`, `npm run typecheck`, `npm run test:coverage`, `npm run build`.
