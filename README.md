# 16-Bit Mahjong

Learn Hong Kong Mahjong, play solo or share a room with friends and NPCs. Live at [16bitmahjong.co](https://16bitmahjong.co).

The product centers on a deterministic, dependency-free game engine: dealing, drawing, discarding, claims (chow, pung, kong, win), Hong Kong fan scoring, and three AI difficulties. The web app adds learning paths, practice drills, an immersive solo table, cosmetics (tile palettes and table felts), tutor hints, a live faan meter, glossary tooltips, and match persistence across reloads.

Start with **Play now** for an untimed guided hand or **Learn** for a playable chow lesson. Share a Daily Hand by UTC date. Replays leave your first score intact. Seasonal tiles and solo progress stay on this device.

**Invite friends** opens a private room for one to four people. Play single hands, run a four-hand Club Cup or download a weekly calendar invite. **Find players** searches for guests and fills empty seats with NPCs. No account is required. Standings belong to the room. Public ratings and account recovery remain deferred.

## Stack

**Web app** (`web/`): Next.js 16 (App Router), React 19, TypeScript 6, Redux Toolkit (settings/progress), Tailwind CSS v4, Sentry, Vercel Analytics.

**Game engine** (`web/engine/`): Pure TypeScript, no runtime dependencies, no side effects. Framework-agnostic and fully unit-tested.

## Running locally

**Requires Node.js 22.22.2+ (22.x) or 24.15.0+ (24.x).**

```bash
git clone https://github.com/jelrod27/16bitmahjong.git
cd 16bitmahjong/web
npm ci
cp .env.example .env.local   # optional
npm run dev
```

The app runs on `localhost:3000`. Solo play works offline. To try multiplayer locally, open `/multiplayer/lobby`, create a private room and open its invite in another browser profile. Without Redis, restarting the development server clears these rooms.

Production rooms require both `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` on the server. Use separate databases for previews and production. Without these variables, room requests return 503 and solo play remains available. See [room storage and rollout checks](docs/adr/0004-guest-rooms.md).

## Commands

All commands run from `web/`.

| Command | What it does |
|---------|-------------|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run test:search` | Crawl the production build on port 3197 after building |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run test:watch` | Vitest watch mode |
| `npm run test:coverage` | Coverage report |
| `npm run test:e2e` | Playwright (starts Next on port 3100) |
| `npm run test:e2e:ui` | Playwright UI mode |

## Testing

Unit tests across the engine, components, hooks, and app routes run with Vitest. Engine tests live under `web/engine/__tests__/`. Playwright covers end-to-end flows under `web/e2e/`.

For pushes to `main` and pull requests targeting `main`, [CI](.github/workflows/ci.yml) runs lint, typecheck, unit tests with coverage, a production build, a crawl of its public pages and Playwright against a local dev server. A separate workflow can run e2e against Vercel previews on demand.

## Architecture

Game flow is driven by `applyAction(state, playerId, action)` in `web/engine/turnManager.ts`, which returns a new `GameState` or `null` for illegal actions. The `useGameController` hook in `web/components/game/useGameController.ts` bridges the engine to React: it owns hand state, schedules AI moves, handles claim timers, persists in-progress matches via `web/lib/matchStorage.ts`, and coordinates sound and optional tile voice.

```
User action -> engine.applyAction() -> new GameState -> React state -> re-render
```

Core engine modules:

- **turnManager.ts** -- Hand-level state machine: deal, draw, discard, declare kong, self-draw win, claim phase, wall exhaustion, robbing-the-kong path.
- **matchManager.ts** -- Multi-hand match: rounds, dealer rotation, score totals between hands.
- **winDetection.ts** -- Winning shapes (standard melds + pair, thirteen orphans, seven pairs), `canPlayerWin` with exposed melds, shanten helpers.
- **scoring.ts** -- Hong Kong fan scoring; payment uses base points times powers of two, capped at the limit hand payment.
- **claiming.ts** -- Valid claims on a discard and priority ordering.
- **tutor.ts** -- Learning-mode suggestions and tile classifications.
- **reviewAnalyzer.ts** -- Post-hand review over turn history.
- **ai/** -- Easy, medium, and hard opponents plus shared utilities.

Routing highlights: learning and practice under `web/app/(main)/`, solo play under `web/app/play/`. Guest rooms live under `web/app/multiplayer/` with authority in `web/online/`. The leaderboard links back to private standings.

## Security and reliability tracking

`SECURITY_REMEDIATION.md` at the repo root tracks follow-ups from the security audit (snapshot validation, deterministic RNG for future competitive features, dependency watch items) and a separate **reliability and correctness** section (engine and controller issues, optional HK rule extensions, small hardening items). Contributors should check it when touching persistence, the engine boundary, or scoring.

## License

MIT
