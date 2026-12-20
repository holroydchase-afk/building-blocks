# qa-tdd 2026-12-20: post-build QA of the keyboard reachability sweep (queue item 381, branch duet/i381-keyboard-sweep)

Start commit 2334f56 (green build). Pre-build red d262285 (`test: red ...`): 19 of 20 KB tests failed because the lib, the component lists and the browser runner did not exist; KB-7's REQUIRE case passed vacuously (a missing file also exits non-zero). After red, the KB-1 assertion was narrowed to the four list fields (classify also returns mustBeInteractive, which KB-2 checks), and the KB-3 id test (LongWrapped320 -> long-wrapped-320) was written with its fix after the lib was checked against a real Storybook build (all 61 interactive names and every story id resolve in the built index.json); neither was red first in d262285.
Post-build review of the diff: BUG-1 red c082701 `[qa:red BUG-1]` (judgeActivation counted any DOM change as the key's effect, so a story with a spinner or a timer would pass every Enter), fix 0558cd0 `[qa:fix BUG-1]` (a 300 ms quiet watch before the key; page changes are not counted when the page was already changing; no test file touched). Browser-only fix 81b0bd7: a layer the story draws outside #storybook-root (react-native-web Modal portals to the body) now counts as inside the story; without it Modal, BottomSheet and AlertDialog would read as unreachable (no unit test: the code only runs in a browser).
Boundaries covered in unit tests: 0 stops in the story, stops outside the story only, zero-size focus, three repeats (trap), empty name, key handled by stop, by preventDefault, by state, DOM or focus change, nothing handled, noisy page, typing fields, native a/button. Not covered: the browser runner itself (no Chromium here; QA-R6).
typecheck, lint, jest 14489/0 and test:scripts 280/0 green 3x each with qa-run3 at 81b0bd7. qa-cycle verify --base 6e7d6ed passed.

QA-R1 | P1 | tests/web-keyboard-lib.mjs judgeActivation | BUG-1 a page that changes on its own counted as activation; fixed | tests/web-keyboard.test.ts
QA-R2 | P2 | tests/web-keyboard.browser.test.mjs | roving groups (Tabs, ButtonGroup, radios) get one Tab stop; arrow keys inside a group are not checked | none
QA-R3 | P2 | tests/web-keyboard.browser.test.mjs focusVisible | any pixel change counts as visible focus; ring size and contrast (WCAG 2.4.11, 2.4.13) not measured; a blur side effect could also change pixels | none
QA-R4 | P2 | tests/web-keyboard.browser.test.mjs | only the first 3 stops per story get key checks | none
QA-R5 | P2 | tests/web-keyboard-lib.mjs classify | the component-file scan covers components/*.tsx only; kit.tsx parts rely on their story passing a handler | none
QA-R6 | P1 | tests/web-keyboard.browser.test.mjs | never run in a real browser (no Chromium in this sandbox); the first Mac dispatch may show runner bugs as well as product findings | none
QA-R7 | P2 | scope | Native Light stories only; dark mode, blocks, chat and tuning stories not swept | none
QA-R8 | P2 | commit d262285 | KB-1's assertion was narrowed after red and the KB-3 id test was added with its fix, so neither was red first | none
QA-R9 | P1 | tests/web-keyboard.browser.test.mjs | portal layers outside #storybook-root were treated as page chrome (Modal, BottomSheet, AlertDialog unreachable); fixed in 81b0bd7, browser-only, no unit test | none

```agentrun
date: 2026-12-20
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build QA of the web keyboard sweep (KB-0..KB-7), red check, activation and walk judgements, skip path
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched keyboard focus tab; StepScale read-only Tab stop (QA-R18, PR 190) and AddCard focus ring (Dec 3) noted, none covers the sweep
tool: Bash | ok | red commit re-run; jest, test:scripts, typecheck and lint 3x each with qa-run3
tool: qa-cycle | ok | verify --base 6e7d6ed passed (BUG-1 red then fixed)
verdict: green
findings: 9
p0: 0
artifact: tests/web-keyboard.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
