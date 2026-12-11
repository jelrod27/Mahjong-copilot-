# 038 — 16-Bit Mahjong, from first discard to a shared room

The first visit should reach an untimed deal in one tap. Two friends should
be able to finish a hand even when nobody else is online.

1. Retain the existing storage keys, lessons and story. Give Home a Harbour
   Arcade identity and Learn a playable Paper Club puzzle. Verify fresh and
   returning routes, keyboard use, mobile fit and updated screenshots.
2. Keep guided play separate from scored matches. Pause local decisions during
   blocking introductions. Pin the first manual discard and first claim.
3. Link Daily results to their UTC deal. Replay old deals without changing
   today's progress. Treat shared results as unverified.
4. Give one server owner control over each Night Shift room. Exercise private
   and casual play, all four human counts, AI coverage, redaction, deadlines,
   stale intents, rematches and reconnects. Preserve offline solo play.
5. Give groups room standings and a repeat invitation. Test scoring and guest
   isolation. Keep competitive records separate from unverified local results.
6. Run lint, types, coverage, build and local Chromium journeys before a draft PR.

The standing production gate is a shared room store. Never route real traffic
to independent in-memory instances. No external provisioning, repository move
or deployment as part of the code review.

## Result

The guest release covers guided and offline play, Daily Hand challenges,
seasonal tile unlocks, mixed rooms, private four-hand Club Cups and calendar
invites. Account recovery, global ratings, a moderation queue and sustained
capacity testing remain future work. See [ADR 0004](../docs/adr/0004-guest-rooms.md)
for storage, guest credentials and deployment checks.

Local verification included the coverage gate, production build and Chromium
journeys. Two local production servers also shared a disposable Valkey instance
through a local REST adapter. Six rooms with 24 guests issued 330 requests.
In each room two concurrent copies of one discard produced one success and one
conflict. This exercised the compare-and-set script, with hosted provider
latency and production load still to measure.
