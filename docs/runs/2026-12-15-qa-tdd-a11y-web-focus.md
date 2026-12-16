# qa-tdd run: A11Y-FIX-5..A11Y-FIX-8 web keyboard and focus fixes

Branch duet/a11y-web-focus, start commit 659db81 (main). Tickets from docs/product/A11Y-CODE-FOLLOWUPS.md (P1). Tests in src/native/__tests__/a11yWebFocusFixes.test.tsx, every web check run in all 40 theme, mode and contrast combinations, phones checked unchanged.

## Red (before any fix)
`npx jest --ci --maxWorkers=2 src/native/__tests__/a11yWebFocusFixes.test.tsx`: 170 failed, 5 passed (the 5 are the unchanged-phone guards and the switch minTarget guard). All four bugs reproduced:
- A11Y-FIX-5: ring on fill 1.00:1 (accent) and 1.04:1 (danger) in paper light; same pattern in every combo.
- A11Y-FIX-6: the switch has no onKeyDown (Space does nothing); the web still renders the native Switch (RCTSwitch, a checkbox input on the web).
- A11Y-FIX-7: the active segmented pill's outline is the accent itself, 1.00:1, in all 40 combos.
- A11Y-FIX-8: selected row border #AD371D -> #AD371D on focus (no change); an unselected row's border grows 1 -> 2 (size change).
Test bug found while fixing A11Y-FIX-6 (QA-R2): the track and thumb tests queried inside the aria-hidden box without includeHiddenElements. Corrected in its own [qa:pre] commit before the fix; still red there (50 failed, 2 passed).

## Fixes (each its own [qa:fix] commit, no test file touched)
- SwipeableRow action button: web ring is the button's word colour (accentInk or onDanger), clear at rest, same width.
- Switch: web onKeyDown handles Space and Spacebar (preventDefault, ignores key repeat, ignores disabled and busy); Enter left to the Pressable; web draws the track and thumb with plain views in switchColors, no native Switch, so one Tab stop. iOS and Android unchanged.
- Tabs: focused active segmented tab outline uses extras.focusRingOnAccent; inactive tabs and underline keep extras.focusRing.
- StepScale: focused web row keeps its edge width, turns the edge extras.focusRing and adds a FOCUS.width outline FOCUS.offset outside it.

## Post-build tests ([qa:post], all passing)
Disabled web switch keeps its colours and is not faded; busy switch still prevents page scroll on Space; Space after a rerender toggles back; the web switch row keeps the shared ring. Tabs: a focused inactive tab that becomes active switches to the on-accent outline (roving); the inactive segmented outline is 3:1 on the accentSoft track (40 combos). StepScale: row gap is at least outline width plus offset; read-only draws no outline; at 200 percent text and in Easy view focus keeps minHeight and edge width. SwipeableRow More keeps extras.focusRing, 3:1 on the page.
Boundaries: no number or date input is touched by these fixes.

## Runs
- `node scripts/qa-run3.mjs --name jest -- npx jest --ci --maxWorkers=2`: 13723/0 x3, green.
- `npm run typecheck`: ok. `npm run lint`: 0 errors, 1 warning (QA-R1).
- `npm run test:scripts` once: 277 pass, 3 fail, 143 skipped. The 3 failures are CL-5 in scripts/tests/lean-core-wave1.test.mjs: the archive sha in docs/runs/README.md is not in this shallow clone (git rev-parse --is-shallow-repository: true); this branch changes nothing under scripts/ or docs/runs/README.md (QA-R4).
- `node --test scripts/tests/site-a11y-notes*.test.mjs` after the doc edits: 125 pass, 0 fail.
- `qa-cycle verify --base 659db81`: exit 0.

## Findings
QA-R1 | P2 | src/native/components/Switch.tsx:65 | the A11Y-FIX-6 fix puts justifyContent in an inline style; eslint react-native/no-inline-styles warns (lint still exits 0); move it to two StyleSheet entries | none
QA-R2 | P2 | src/native/__tests__/a11yWebFocusFixes.test.tsx | test bug: the red track and thumb tests queried a testID inside the aria-hidden box without includeHiddenElements, so they could not pass; fixed in a separate [qa:pre] commit before the fix, logged as an eval miss | src/native/__tests__/a11yWebFocusFixes.test.tsx
QA-R3 | P2 | web, real browser | Space, Enter, the single Tab stop, the outline outside the StepScale row (and whether an overflow-hidden parent clips it) and right-to-left thumb direction are proven only in the jest renderer and by reading react-native-web's PressResponder and Pressable source; no Chromium here | none
QA-R4 | P2 | scripts/tests/lean-core-wave1.test.mjs CL-5 | needs full git history; fails in a shallow worktree whatever the branch changes | none
QA-R5 | P2 | SwipeableRow, Tabs with ThemeProvider palette | the on-fill rings use the palette's own accentInk and onDanger; a custom palette whose words fail contrast on their fill would also lose the ring; not tested for custom palettes | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-FIX-5..A11Y-FIX-8 web focus and keyboard fixes (SwipeableRow, Switch, Tabs, StepScale), red tests, fixes, docs
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked focus ring, Switch Space, Tabs, StepScale, SwipeableRow (QA-R9 and QA-R11 of batch 9 describe the same gaps; no fix yet)
tool: Bash | ok | red run 170 failed 5 passed before any fix
tool: qa-run3 | ok | jest 13723/0 x3
tool: Bash | ok | typecheck ok, lint 0 errors 1 warning, test:scripts 3 CL-5 failures from the shallow clone, site-a11y-notes 125/0
tool: qa-cycle | ok | verify --base 659db81 exit 0
tool: agent-guard | ok | cost
verdict: green
findings: 5
p0: 0
artifact: src/native/__tests__/a11yWebFocusFixes.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
