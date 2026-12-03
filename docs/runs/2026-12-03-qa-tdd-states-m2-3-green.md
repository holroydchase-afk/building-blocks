# qa-tdd green run, PR C (M2.3), branch claude/states-m2-3 (2026-12-03)

Start commit 9be04e0. One test edit, committed `[qa:post]` as 128cc6f: `compoundFieldsReview.test.tsx` UXR-1 now reads the web ring from `borderColor` instead of `outlineColor`, because CS2-13 (engineer, BUG-9) replaced the ButtonGroup outline with an always-2-wide border that is transparent when blurred. This is a spec-driven assertion change, not an edit to pass: the same rule is asserted (selected focused item rings with `focusRingOnAccent`, other items with `focusRing`, nothing left on a blurred selected item, contrast of the ring on the accent at least 3). It made the 40 red sets (one per theme/mode combo) green; the file is 47 passed. qa-cycle did not refuse the commit. The new border ring is separately proved by CS2-13 in `statesFollowupsCFocus.test.tsx`. No product file touched.

Checks: typecheck clean, lint clean, `gen-llms --check` up to date, `check-private` clean, `qa-cycle verify --base main` exit 0. Full jest 10176 passed x3 (qa-run3, identical), scripts 86 passed x3.

Not tested here: a real browser, phone or screen reader (jest only). Boundaries: no numeric or date input changed in this run, so none covered.

Findings (run log body, for the next run's memory). These are the `STATE_COVERAGE` cells the engineer reported as shared-helper or borrowed citations that no test renders (`src/native/stateCoverage.ts`; HANDOFF component states 2 PR C line). They cite a real test but the component itself is not rendered by it. Tracked, not hidden:

QA-R8 | P2 | stateCoverage pressed: AddTile, BackButton, ImageTile, AppTabBar, DatePicker, FAB, Menu, Popover, Select, Tabs | cite "CS-1 via pressedStyle": CS-1 renders the helper, no test renders these components pressed | none
QA-R9 | P2 | stateCoverage focus: AddTile, AlertDialog, BackButton, ImageTile, AppTabBar, DatePicker, Link, Menu, Popover, Select, ImageViewer (via its Buttons) | cite "CS-12 via the shared web focus ring": the hook is tested, these components are not rendered focused | none
QA-R10 | P2 | stateCoverage own looks "not rendered": FAB, Tabs, OtpInput, InputGroup, ToastProvider focus (own ring or box edge); ToastProvider pressed (via STATE.pressedOpacity, its close button) | the cited test names a look no test renders | none
QA-R11 | P1 | Stepper focus; Accordion, Rating, SwipeableRow, Stepper, Carousel Next/Previous pressed | marked "n/a ... a gap": Stepper draws no web focus ring, so a keyboard user cannot see focus (same class as QA-R4); the pressed ones draw no pressed look and no test renders them | none
QA-R12 | P2 | stateCoverage EmptyState busy | cites "CS-9 via its Button": EmptyState itself not rendered busy | none
QA-R13 | P2 | compoundFieldsReview UXR-1 | after the edit, "no ring left on blurred" checks only `not.toBe(focusRingOnAccent)`; a stronger check (blurred border is transparent and still 2 wide) lives only in CS2-13, not here (disclosure of the test edit, low risk) | src/native/__tests__/statesFollowupsCFocus.test.tsx

```agentrun
date: 2026-12-03
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: PR C green step, UXR-1 moved to the CS2-13 borderColor ring, full suites 3x
tool: agent-memory | ok | checked past QA-R5 ButtonGroup ring and QA-R8 todo rows
tool: agent-guard | ok | kill qa-tdd, not tripped
tool: qa-cycle | ok | verify --base main exit 0, one [qa:post] commit
tool: qa-run3 | ok | jest 10176 x3 and scripts 86 x3, identical each time
tool: gen-llms | ok | --check up to date
tool: check-private | ok | clean
verdict: green
findings: 6
p0: 0
artifact: src/native/__tests__/compoundFieldsReview.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
