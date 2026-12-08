# qa-tdd post-build run, 2026-12-03: component-states stack (S1..S4, top claude/states-m1-5)

Start commit fa4fc22. Verify: `qa-cycle verify` exits 1 (fix commits edited tests; see QA-R5). Red-first tags exist for CS-S1..S4.

QA-R1 | P1 | src/native/components/Switch.tsx | CS-9 names Switch as taking busy; Switch has no busy prop, so a busy Switch can be pressed and says nothing; stateCoverage marks it "n/a: never busy" | src/native/__tests__/statesQaGaps.test.tsx
QA-R2 | P1 | src/native/components/Tabs.tsx | CS-4 lists Tabs item as a covered disabled control; TabItem has no disabled; stateCoverage says "cannot be disabled" | src/native/__tests__/statesQaGaps.test.tsx
QA-R3 | P2 | src/native/kit.tsx ImageTile | CS-4/CS-6 disabled ImageTile; ImageTile has no disabled prop | src/native/__tests__/statesQaGaps.test.tsx
QA-R4 | P1 | src/native/stateCoverage.ts and statesPressedFocus CS-28 | drift guard checks a hard-coded list, so a new export never fails it; 14 interactive exports have no row (AddCard, Avatar, AvatarTile, Banner, BottomSheet, Carousel, EmptyState, ImageViewer, Modal, Mosaic, Notice, PullToRefresh, Stepper, StickySectionList). origin/main is 23 commits ahead and adds Combobox, ButtonGroup, InputGroup, which will also be missing after merge | src/native/__tests__/statesQaGaps.test.tsx
QA-R5 | P2 | fix commits 6e03f0a, 792dfc5, 4123fe4 | three [qa:fix] commits edited test files and CS-S1, CS-S4 were fixed twice, so verify fails; the edits look legitimate (test bugs: Toast export name, Show Secret label, literal-0.7 assertion) but were not in separate test commits | none (process)
QA-R6 | P2 | src/native/kit.tsx useErrorLink | web branch reads Platform.OS while everything else reads theme os, so ThemeProvider os="web" alone gives no aria-describedby; only matters if a host sets os without Platform.OS web | src/native/__tests__/statesQaPost.test.tsx (passes with Platform.OS mocked)
QA-R7 | P2 | spec gaps | spec silent on: Switch/Tabs/ImageTile disabled looks, Textarea and PasswordField as separate error cases (covered by post tests, pass), CS-6 image opacity (ImageTile children are arbitrary, untestable as written), CS-12 for fields (only Field tested), CS-16 border assertion only in post test | none

Covered boundaries: disabled+busy together, busy then idle, error cleared (undefined and empty string), ios/android/web. Not covered: phone with a screen reader, web Storybook Tab ring (CS-14 manual), CS-21..CS-26 out of scope.

Guards: kill ok. only-tests not run (post-build uses verify, which fails on QA-R5). Branch is 23 commits behind origin/main; the "clean merge" was not retested here. Not pushed, HANDOFF.md untouched.

```agentrun
date: 2026-12-03
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: post-build review of the component-states stack S1..S4
tool: agent-memory | ok | checked states busy disabled coverage
tool: agent-guard | ok | kill qa-tdd
tool: Bash | ok | qa-cycle verify and ledger, qa-run3 jest 3x, typecheck, lint
verdict: red
findings: 7
p0: 0
artifact: src/native/__tests__/statesQaGaps.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
