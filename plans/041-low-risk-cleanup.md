# Low-risk cleanup

Start from the six regression fixes at `ecd3076`. Review all 446 accepted
low-risk audit entries against the current sources. Their estimated net
saving of 3,995 lines predates those fixes.

1. Split the work by file ownership. Preserve the corrected lessons, claims,
   saves, waits and audio scheduling, along with the existing API contracts.
2. Remove unused code and stale commentary. Consolidate repeated logic and
   tests only where the remaining checks cover the same behaviour.
3. Check the diff against the register. Run lint, type checking, coverage,
   a production build, the search crawl and Chromium including snapshots.

## Results

All 446 findings were addressed. Compared with `efbc147` plus the six fixes,
the cleanup removed 5,544 lines and added 1,227 across 211 files outside this
plan and tracker. The 4,317 net lines include 1,638 in tests and browser helpers.
The comment on snapshot generation reflects the new CI behaviour in #222.
No snapshots or coverage gates changed.

With Node 22.24 and a clean install, lint passed with two existing navigation
warnings. Type checking, all 1,341 tests in 123 suites, the production build
and the search crawl passed. Line coverage reached 78.64%. The crawl checked
80 canonical pages and five cards. All 88 Chromium tests passed, including
four visual comparisons.

Replaying 40 seeded hands against both revisions produced identical actions,
claim eligibility, hands and scoring results across 4,760 steps. All 56
lessons and 79 questions matched after excluding the unused quiz type.

A separate Chromium smoke check cycled through prototype variants A to G
and back to A. All four WebGL variants mounted with a live context under
SwiftShader. Three.js still warns about its deprecated soft shadow mode.
