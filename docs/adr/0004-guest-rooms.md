# 0004 — Guest rooms on the existing Next.js service

**Status** Proposed for the Harbour Arcade release. Supersedes the deployment
choice in [0002](0002-durable-objects-for-room-authority.md) for guest play.

## Decision

Run the engine in the Node route at `POST /api/rooms`. The server validates
intents, resolves tile IDs from the acting hand, and returns a per-seat
projection through `redactFor`. Each online shuffle uses 143 independent
Fisher-Yates choices. The seed stays on the server until settlement, when
participants may see the whole wall. Older solo seeds are unchanged.

Use one shared Upstash Redis REST database per environment. Each mutation
compares the entire prior snapshot in a Redis script and retries on conflict.
A decision revision alone cannot capture simultaneous claim responses or
presence updates. As in [0003](0003-simultaneous-claim-window.md), the server
collects eligible responses under one deadline and resolves by claim priority.
Each request advances due decisions before accepting a move. Without connected
players no process advances a hand. Clients poll once a second while in a room.

## Guest experience and data

- A browser stores a random guest ticket and seat credentials locally. An invite
  carries only the eight-character room code. The ticket allows idempotent
  retries. Each seat has a room-specific credential whose hash is stored on
  the server. Unlike [0001](0001-guest-identity-with-claimable-player-tokens.md),
  these guests cannot claim an account or transfer a record across devices.
- Casual matching waits up to 12 seconds. NPCs fill vacancies at the deal,
  cover absent players after 15 seconds and yield on reconnect. A late guest
  waits for the next deal. A full room can reuse a seat after 90 seconds of
  absence. Discards allow 20 seconds and claims 10 seconds.
- Private hosts may lock a room or remove a guest and lock it. Reactions use
  presets. Reports are limited to the latest 25 in the room snapshot.
  There is no external moderation inbox. Public nicknames are assigned.
- Room snapshots expire after eight days of inactivity to allow weekly play.
  They include the current hand, guest names, presence, scores, reports,
  the last hand summary and the last completed Cup. Club Cups score seats
  across four deals, one per dealer. These results have no global rating.

## Rollout checks

Set the Redis variables listed in `web/.env.example` in the deployment's
secret settings or an untracked `web/.env.local`. Leave placeholders in the
example. Use a dedicated database for each environment. A missing production store returns 503. The
development memory store is process-local and disposable. Check an invitation
in two independent browser profiles across separate server instances, race
a claim, reconnect a guest, then interrupt the store and verify recovery.

Deploy the dual-format room reader with `MAHJONG_ROOM_COMPRESSION` unset.
Once all servers sharing the database can read JSON and `gz1:` snapshots,
set this server variable to `1` and redeploy. Verify a pre-existing room can
deal and reconnect. Writes compress only when smaller. Queue and assignment
values stay plain room codes.

To roll back writes, unset the variable and redeploy the dual-format reader.
Keep that reader for at least eight days after the last compressed write so
remaining compressed rooms can expire or return to JSON on their next change.

Before a broad launch, measure request volume, snapshot bandwidth, storage
cost and turn latency under sustained load. Rate limits are per instance.
Add distributed abuse controls and a moderation workflow before opening
competitive play. If polling cost or contention dominates, reassess the
per-room WebSocket owner in 0002. Keep the projection and intent boundary.
