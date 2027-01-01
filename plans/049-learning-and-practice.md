# 049 · Learning and practice

Phase 3 covers findings F11–F15 of the UI review.

1. Rank exact names and aliases above partial matches in Reference. Let keyboard users filter by section and keep category searches working.
2. Use the table artwork in Reference, lessons and Hand Recognition. Keep tile names and hand groupings accessible.
3. Separate lesson completion from reading ahead. Advance automatically only when the learner earns credit and the save succeeds. Keep the retry dialog and prerequisite checks for failed saves.
4. Focus the heading when a practice activity opens. Restore the previous card and scroll position when the learner returns.
5. Count submitted answers, explain the score after the learner answers and reset the count on retry.

## Regression coverage

- Reference tests check the 42 distinct tile faces, numeric and alternate names, category searches, empty results and keyboard navigation.
- Course tests cover sequential credit, skipped lessons, blocked storage, retries and the required quiz or hand exercise.
- The game engine checks all 14 Hand Recognition examples. Browser tests cover feedback and focus in each quiz, a complete scoring round, the photo scorer and the return to Practice.
- Mobile checks use Chromium touch emulation. Physical devices and screen readers remain untested.
