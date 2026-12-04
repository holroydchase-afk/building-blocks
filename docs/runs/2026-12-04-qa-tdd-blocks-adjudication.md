# qa-tdd, adjudication of ENG-R1..8 (engineer commit f9bea1a)

Result: all 8 claims were test defects, none a code defect. `npx jest src/blocks` 424/424 green 3x, `tests/contract` 57/57, tsc and eslint clean. No floor lowered, nothing skipped.

1. BLK-13 | test wrong | rerender without ThemeProvider remounted the tree (BLK-14 already wraps it). Wrapped.
2. BLK-23 | test wrong | jest-expo's mock is reused by spyOn, so calls from earlier tests piled up. `say.mockClear()` in beforeEach.
3. BLK-32 | test wrong | Menu rows are role menuitem on web and button elsewhere. Reads both roles, keeps the four known labels, order still asserted.
4. BLK-32 | test wrong | Avatar letters are hidden from screen readers on purpose; the test now looks through hiding with `includeHiddenElements`.
5. BLK-33 | test wrong | BackHandler callback changes state, so it runs inside `act`.
6. BLK-5 | test wrong, floor kept | The kit holds accentInk to 4.5:1 on accent (parityPalettes, strictness). The matrix now checks any text coloured accentInk against `accent` itself at 4.5 (it may not pass against some other surface); all other text is unchanged. A primary button stays held to 4.5:1 in all 40 sets.
7. BLK-5 | test wrong | the fontScale check counted the Avatar's initials (numberOfLines 1 in a fixed disc, hidden from screen readers, not a label; the spec bans it on label text). Excluded by that marker only; any other numberOfLines 1 still fails.
8. BLK-51 area | test wrong | CL-2 forbids deep imports from outside the layer. native/stories/helpers has no combos or checks (and also sits under native/, so importing it trips CL-2). Added `src/blocks/__tests__/modes.tsx`, the same logic built only from the public `../../native` entry; the palette now comes from `useTheme` instead of `buildTheme`.

QA-R6 | P2 | src/blocks/__tests__/modes.tsx | COMBOS and the three checks now exist twice (native and blocks); a future change must touch both, or the library should export them from a public test-support entry (product call) | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: adjudicate ENG-R1..8 claims against red blocks tests
tool: agent-guard | failed | scripts/agent-guard.mjs not run, caller said logged; tools/ dir absent
tool: agent-memory | ok | skipped, no prior findings for these tests
tool: Bash | ok | ran npx jest src/blocks 3x, tests/contract, tsc, eslint
verdict: green
findings: 1
p0: 0
artifact: src/blocks/__tests__/matrix.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
