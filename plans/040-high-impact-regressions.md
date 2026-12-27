# Six high-impact regressions

Reproduce each failure at its public boundary before making the corresponding fix.
Retain the existing save format, scoring rules, claim priority and coverage gates.

| Scenario | Expected result |
| --- | --- |
| Open Play with Hints, then discard | Practice starts fresh and leaves the solo save unchanged. |
| Exhaust the wall holding all four copies of a possible wait | No payment or ready badge depends on a fifth copy, including copies in melds. |
| Claim the dealer’s opening discard | Earthly Hand counts toward the minimum when the claim window opens. |
| Loop one track at maximum danger | The number of scheduled events stays bounded. |
| Deny access to browser storage | Solo play works in memory and offers no resume. |
| Build sets in 2-6 and a hand in 3-7 | Physical copies select independently. A single set cannot satisfy the whole-hand exercise. |

## Verification

Each fix followed a failing test. Replaying the revised unit tests against
`22b20c5` produced 12 failures in seven files. Chromium also reproduced a
changed solo save after a practice discard on the original implementation.

- The production browser check saw no reads, writes or removals of the solo
  save during practice. Resume returned the original game and turn history.
- The storage check denied the getter itself. Starting a match and discarding
  still worked in a local production build.
- Both lessons worked at 375 pixels wide. Lesson 3-7 requires a standard
  14-tile shape with four chows or pungs and a pair. The separate set exercise
  in 2-6 supports kongs.
- Checks across all 34 faces rejected a fifth copy in concealed and exposed
  hands. A separate kong case distinguishes a blocked wait from a live one
  before discard. The payment test retains a legal fourth-copy wait.
- The opening discard admitted a nondealer with a two-faan ordinary hand
  at a three-faan table and preserved Earthly Hand through settlement.
- Mock Web Audio counted 27, 38, 58 and 94 voices over four loops before
  the fix and 27 on every pass afterward.

Node 22.24 ran 1,388 passing tests across 123 Vitest suites with 76.85% line
coverage on the configured subset. Type checking, production build and the
search crawl passed for 80 canonical pages and five cards. Lint reported
zero errors and eight existing warnings. All 88 Chromium tests passed,
including the visual snapshots. An earlier run lost an in-memory room during
a development server recompile. The affected test passed on restart and
again in the full run against a stable copy of the final sources.
