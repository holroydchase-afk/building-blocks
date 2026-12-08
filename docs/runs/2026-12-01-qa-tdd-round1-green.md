# qa-tdd round 1 green (issue #76: UX-R6/R7/R8/R9/R11/R14)

Start commit 7b135961df76db20097fba273eb893e1e17f619b. Kill switch: clear. Product code untouched by this run (tests only).
Decision (staff-pm): the reviewed findings win over older pins; no accessibility floor relaxed (FRUIT-5 stays 4.5:1).

## Tests updated (what each pinned before, and now)
- src/native/__tests__/parityKit.test.tsx A11Y-2 (now "A11Y-2 / UX-R7"): before, On thumb == c.surface in light and dark. Now: thumb is not web teal; light thumb == c.surface; dark thumb >= 3:1 against the page.
- parityKit.test.tsx A11Y-3 (now "A11Y-3 / UX-R7"): before, tracks were exactly { on: c.accent, off: c.muted } and Off >= 3:1 on the surface. Now: both tracks >= 3:1 against the page, and in dark >= 3:1 against the thumb.
- src/native/__tests__/parityPalettes.test.ts RD-3 (now "RD-3 / UX-R14"): before, safe, danger, onDanger, scrim identical to Paper on every theme in both modes. Now: scrim, safe, onDanger shared in both modes; danger shared in light; dark danger may differ per theme but is >= 4.5:1 on bg, surface and fill (FRUIT-5) and not lighter than the accent (UX-R14). Dark dangerText expectation unchanged.

## Results
npm test 3x via qa-run3: 84/0 84/0 84/0, green. eslint clean. tsc clean. check-private: clean.
Not covered: the dark-danger "not lighter than primary" check uses the theme accent as the primary fill proxy (uxReview1 tests the real button).
Note: git shows tests/fixtures/seed-themes.css and seed-tokens.json modified, not by this run (engineer's regenerated fixtures); reviewers should confirm intent.

tool: agent-guard | ok | kill qa-tdd

```qa
verdict: green
suite: npm-test | npm test | 84/0 84/0 84/0
```
