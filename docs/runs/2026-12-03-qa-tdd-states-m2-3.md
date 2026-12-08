# qa-tdd run, PR C (M2.3): red tests for CS2-7..CS2-16 (2026-12-03)

Start commit 68e4b57. Tests only, 5 new files `src/native/__tests__/statesFollowupsC{Map,Pressed,Focus,Error,Behaviour}.test.tsx`; no source edited. The red tests are for the engineer.

Findings (run log body, for the next run's memory):

QA-R1 | P2 | src/native/stateCoverage.ts | 28 cells still `todo`, 2 labels say "batch M1.3" (a batch that already merged) | src/native/__tests__/statesFollowupsCMap.test.tsx
QA-R2 | P2 | src/native/stateCoverage.ts | 4 n/a reasons are under 10 characters (Slider, PullToRefresh, ImageViewer pressed "n/a: drag"/"n/a: gesture", Carousel "n/a: swipe"); Accordion, Rating, SwipeableRow, Carousel, Stepper disabled has no "no disabled prop" reason | src/native/__tests__/statesFollowupsCMap.test.tsx
QA-R3 | P2 | Switch, Link, AlertDialog buttons, AddCard, Avatar, ButtonGroup | no pressed dim on iOS and web (static style or own fill, not pressedStyle) | src/native/__tests__/statesFollowupsCPressed.test.tsx
QA-R4 | P1 | AddCard (kit.tsx) | no web focus ring at all: a keyboard user cannot see where focus is on the empty-state action | src/native/__tests__/statesFollowupsCFocus.test.tsx
QA-R5 | P2 | ButtonGroup items | focus is an outline drawn only while focused, not the always-2-wide ring in extras.focusRing / focusRingOnAccent | src/native/__tests__/statesFollowupsCFocus.test.tsx
QA-R6 | P1 | Combobox, InputGroup | error words are not the input's accessibilityHint (InputGroup uses the addon text; Combobox none), so a screen reader user is not told why the field is invalid; no aria-describedby on the web Combobox | src/native/__tests__/statesFollowupsCError.test.tsx
QA-R7 | P2 | spec CS2-8 | it only proves the cited ID appears in some test title, not that the test covers that component; a wrong ID passes | none

```agentrun
date: 2026-12-03
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for SPEC-COMPONENT-STATES-2 PR C (CS2-7..CS2-16)
tool: agent-memory | ok | checked past QA-R8 (28 todo rows) and QA-R4 (Tabs tab stop) findings
tool: agent-guard | ok | kill qa-tdd, not tripped
tool: agent-guard | ok | only-tests --base 68e4b57 passed
tool: qa-cycle | ok | verify exit 0, red BUG-7..BUG-10, 1 post commit
tool: qa-run3 | ok | 5 suites run 3x, identical each time
verdict: red
findings: 7
p0: 0
artifact: src/native/__tests__/statesFollowupsCMap.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
