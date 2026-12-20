# qa-tdd 2026-12-20: post-build QA of the visual baselines (queue item 386, branch duet/i386-visual-baselines)

Start commit 5ef0e2c (green build). Pre-build red 2ecfb5d (`test: red ...`): 16 of 17 VB tests failed because the list, lib, PNG helper, browser test, update script and doc did not exist; the stray/oversize check passed vacuously (no folder yet). The VB-1 id-naming test (LongWrapped320 -> long-wrapped-320) was written with its fix after the lib was checked against a real Storybook build (every listed Light and Dark story resolves in the built index.json); it was not red first.
Post-build review of the diff: BUG-1 red 22a3c3d `[qa:red BUG-1]` (VB-2 tested a missingBaselines helper the runner never called, so the rule that a missing baseline fails lived only in browser code no test runs here), fix 2c0f335 `[qa:fix BUG-1]` (shotPlan: update writes, else missing fails, else compare; the runner follows it; no test file touched). Browser-only change f63e9b8: the shot is the page from the top, at least one window tall, so Modal and BottomSheet layers drawn outside the story root are in the image.
Boundaries covered in unit tests: RGBA and RGB, all five PNG row filters, not-a-PNG, interlaced, 16-bit, a size change, 0, 5 (0.05%) and 500 (5%) differing pixels, channel noise of 20 (under 24), missing light and dark files, stray and oversize images, update flag exactly "1". Not covered: the capture itself (no Chromium here; QA-R3), a palette PNG (Chromium writes RGB or RGBA).
typecheck, lint, jest 14486/0 and test:scripts 280/0 green 3x each with qa-run3 at f63e9b8. qa-cycle verify --base 6e7d6ed passed.

QA-R1 | P1 | tests/visual/visual.browser.test.mjs | BUG-1 the missing-baseline rule lived only in untested browser code; now shotPlan, tested and used by the runner | tests/visual/visual.test.ts
QA-R2 | P1 | tests/visual/baselines | 0 of 40 baselines exist, so "20 components x light/dark committed" is not met until the first Mac dispatch with update_baselines | none
QA-R3 | P1 | tests/visual/visual.browser.test.mjs | never run in a real browser (no Chromium in this sandbox); the first Mac dispatch may show capture bugs | none
QA-R4 | P2 | tests/visual/visual.browser.test.mjs | shots stop at 1600 px; a change further down a long story is not caught | none
QA-R5 | P2 | tests/visual/visual.browser.test.mjs | Modal and BottomSheet layers outside the story root were outside the first clip; now the page is shot from the top (f63e9b8), browser-only, no unit test | none
QA-R6 | P2 | tests/visual/components.mjs | most-used counts this repo's src only (consumer apps not counted); ties at 2 uses broken by name | none
QA-R7 | P2 | tests/visual/visual-lib.mjs compareImages | 24 per channel and 0.1% can hide a 1 px border or focus colour change on a small component | none
QA-R8 | P2 | commit 2ecfb5d | the VB-1 id-naming test was added with its fix after checking a real build, so it was not red first | none

```agentrun
date: 2026-12-20
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build QA of the visual baselines (VB-0..VB-7), red check, PNG reader and comparison boundaries, missing-baseline rule, skip path
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched screenshot baseline visual; component-capture QA-R3 (no behaviour for a story that fails to render) noted: the runner fails such a shot
tool: Bash | ok | red commit re-run; jest, test:scripts, typecheck and lint 3x each with qa-run3
tool: qa-cycle | ok | verify --base 6e7d6ed passed (BUG-1 red then fixed)
verdict: green
findings: 8
p0: 0
artifact: tests/visual/visual.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
