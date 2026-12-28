# 042 · Mobile gameplay and practice

1. Reproduce clipped racks, disappearing discards and the practice countdown in Chromium and controller tests.
2. Read the solo discard preference when entering or resuming a hand. Keep Daily Hand, Parlour and multiplayer rules intact. Give Guided and Play with Hints unlimited time for discards and claims.
3. Fit the rack to its container, reserve table space and place practice on a full-screen table with coaching in reach. Preserve solo saves and the opponent rotation.
4. Verify touch, keyboard, portrait and short landscape layouts, timer expiry and multi-Kong selection.

## Verification

- Six controller tests failed on the original timer logic. Regression tests now cover timed expiry, invalid preferences, no-limit discards, separate claim clocks, untimed practice, Daily Hand and Jade Parlour.
- On a local production build with Chromium's simulated clock, new solo hands auto-discarded at 10, 20 and 30 seconds. With No limit, the selected tile stayed in hand until manual confirmation after 60 seconds.
- Browser tests cover both rows of seven, all 14 touch targets, the discard pool and claim controls through rotation, coach drawer focus, a changed timer on resume and practice save isolation. A seeded hand with two legal Kongs exposed an offscreen rack at 568×320. The compact picker keeps both choices and the rack visible. After a replacement draw, the exposed Kong sits below the rack so the remaining Kong action, coach and discard pool still fit.
- Review regressions cover 44px minimum tile targets, opponents’ public melds and concealed backs, the active claim tile during a robbable Kong, and retaining the same coach answer when reopening the drawer.
- Chromium checks used touch emulation. Physical iOS and Android testing remains open.
