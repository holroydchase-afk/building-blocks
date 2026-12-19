# qa-tdd run: six web accessibility decisions (StepScale readOnly, Screen fabSpace, Select name, static ListRow, CalendarGrid, Button softDisabled)

Branch duet/a11y-decisions, start commit c5c72f4217fffd61ed6baa5b763d1ca40641a2c0 (cut from duet/a11y-web-states-2, the top of the stacked accessibility PRs 177-184). Run on 2026-12-16; the file name keeps the date the caller asked for. Source: the six items earlier runs left open because each needed a choice (A11Y-P2-3, A11Y-P2-17 from docs/product/A11Y-CODE-FOLLOWUPS.md; QA-R9, QA-R12, QA-R13 from the QA-R8 run; QA-R14 from the QA-R10 run).

Every item is self-contained so a reviewer can keep or drop it alone: its own test file (`src/native/__tests__/a11yDecision*.test.tsx`), its own `[qa:red]`, `[contract]` (two items only), `[qa:fix]` (code plus that component's docs Accessibility section) and `[qa:post]` commits, never two items in one commit. Platform from the ThemeProvider `os` prop. Web only; phones keep their props, each with a guard test.

## The six decisions (for the PR body)

| Item | Choice | Pattern or spec, and why | Commits | Contract |
|---|---|---|---|---|
| A11Y-P2-3 StepScale readOnly | Web: the group says `aria-readonly="true"`; each row is a `radio` with `aria-checked` (true only on the chosen row), `tabIndex -1`, no press, no keys. Phones unchanged (plain rows that say selected). | WAI-ARIA 1.2 radiogroup (supports aria-readonly) and radio (aria-checked). The current shape is not a valid standard pattern: a radiogroup that owns no radios is invalid ARIA, and the chosen row never reached the DOM (react-native-web drops accessibilityState). It is not the one-image read-only shape either (Rating's), so the read-only radio group applies. | red 3b61655, contract 403a616, fix 70d1dae, post 734a6bb | Yes: PP-3.5 in stepScale.test.tsx ("not radios", no radio role) and the A11Y-P2-3 web it.failing cases in a11yP2Semantics.test.tsx. Kept from PP-3.5: not pressable, not buttons, not Tab stops. Phone cases stay it.failing on purpose. |
| A11Y-P2-17 FAB covering focus | New optional `fabSpace?: boolean` on Screen, default false. Web only: the scroll container gets `scroll-padding-bottom` and the content the same bottom padding, both the FAB layer's height (bottom gap plus tab bar, button at minTarget or the word's line at the text size, compact caption line and gap). | WCAG 2.2 2.4.11 Focus Not Obscured (Minimum), with CSS scroll-padding so the browser scrolls any focused control above the FAB, not only the last row. Smallest additive public API of the three options (one boolean on one component, nothing rendered, no context or registry); no existing screen changes. | red 5aa0102, contract de27218, fix d1228af, post 1df5c5f | Yes: the skipped A11Y-P2-17 test in a11yP2MotionFixes.test.tsx is un-skipped; only its setup line changed (Screen gets fabSpace), the assertion is kept. Typecheck is red at de27218 alone (the prop lands in d1228af). |
| QA-R13 Select name | Web name "Label, choice"; the open state is in `aria-expanded` only. Phones keep "Label, choice, collapsed/expanded". | WAI-ARIA 1.2 combobox and the APG Select-Only Combobox: state belongs in aria-expanded, not in the accessible name, so it is said once. | red 01ddecd, fix e5d2d1a, post be317ee | No (existing name tests run on the phone OS). |
| QA-R14 static ListRow selected | Web: a selected static row (no onPress) carries `aria-current="true"`; an unselected one none. No role, no Tab stop, no new word, no visible change. Phones unchanged. | WAI-ARIA 1.2 aria-current: "the current item within a container or set of related elements", a global state allowed on any element, meant for sets that are not a widget with aria-selected. A static row is not a control and its parent is not a listbox, so option/aria-selected would need a role change, and hidden text would add an English word. | red c08dd00, fix 14ef223, post 3ac1cb3 | No (the QA-R14 evidence test pins no role, aria-selected or aria-pressed on the title; all still true). |
| QA-R9 CalendarGrid chosen day | Web: the APG date grid without a rewrite. The grid View is `grid` named by the month ("March 2026"), each week a `row`, each day a `gridcell` with `aria-selected="true"` on the chosen day only, `aria-disabled` kept out of range; blank days are empty gridcells (seven per row). A gridcell is not a button to react-native-web, so the grid's key handler picks the active day on Space (Enter still presses). Phones unchanged. | ARIA Authoring Practices Date Picker Dialog (grid, rows, gridcells, aria-selected on the selected date). The markup already had a grid View, week Views and day Pressables, so it carries the pattern. Weekday column headers are left hidden (each cell names its weekday), see QA-R20. | red 1eeb5d6, fix 5729e3a, post 22249c4 and c920874, BUG-1 red 7309a62, BUG-1 fix ddbf935 | No (existing DatePicker tests run on the phone OS or only check the grid exists). |
| QA-R12 Button softDisabled | Web: `aria-disabled="true"` on the `<button>`, which stays a Tab stop with no native `disabled` attribute and still takes the click. Set on the DOM node after React's update; never removed in a cleanup. Phones unchanged (no ref, no aria-*). | ARIA Authoring Practices on focusable disabled controls, and WAI-ARIA 1.2 aria-disabled. react-native-web's Pressable overwrites a passed aria-disabled, and its other route (accessibilityDisabled) also puts the native disabled attribute on the <button> it renders (proven in a real DOM), which drops focus and the click. No prop survives, so the attribute is written to the node. | red bd59340, fix 1429769, post 4d0a290 | No (existing softDisabled tests run on the phone OS). |

## Cycle and red output (kept)
- A11Y-P2-3 red: 3 failed (web: no aria-readonly on the group; rows with no radio role or aria-checked), 3 passed (phone and live-scale guards).
- A11Y-P2-17 red: 2 failed (web with fabSpace: scrollPaddingBottom 0 and content paddingBottom 32, want at least 60), 3 passed (default-off and phone guards).
- QA-R13 red: 2 failed (web name "Colour, Green, collapsed" and "Colour, Green, expanded"), 2 passed (phone guards).
- QA-R14 red: 1 failed (web: aria-current undefined on a selected static row), 3 passed (guards).
- QA-R9 red: 3 failed (web: day role button, grid with no grid, row or gridcell roles, no aria-selected), 2 passed (phone guards).
- QA-R12 red, in a real DOM (react-native-web and react-dom rendered into jsdom, react-native swapped for react-native-web in an isolated module registry): 1 failed (aria-disabled null on the softDisabled <button>), 4 passed (it stays a Tab stop with no disabled attribute and a click reaches onPress; plain and hard-disabled buttons; phone guards).
- BUG-1 (found by the first full jest run after the fixes, 14176/1 x3): the QA-R9 fix moved the day cell's role into a spread, so the AX-5 source scan (systemAccessibilityScan.test.ts) saw a Pressable with no role. Red 7309a62 (1 failed), fix ddbf935 (accessibilityRole on the tag again: button on phones, none on the web where role gridcell comes from the spread). Phones get the same props as before.
- Post-build: 31 tests counted by the ledger. All passed first time apart from two test bugs caught before commit (Misses). A real-DOM probe (not committed) also confirmed StepScale read-only radios, the static ListRow aria-current, Screen's `scroll-padding-bottom: 82px` and the Select name; the CalendarGrid real-DOM check (Space and Enter pick the active day) is committed in c920874.

## Runs
- npm run typecheck: clean. npm run lint: clean.
- jest x3 (qa-run3, --maxWorkers=4): 14178/0 14178/0 14178/0, green. The six a11yDecision files x3: 68/0 x3. site-a11y-notes and site-a11y-notes-post x3: 125/0 x3.
- npm run test:scripts once: 277 pass, 3 fail, 143 skipped, 2 todo. The 3 failures are the known CL-5 tests in lean-core-wave1 (shallow clone).
- qa-cycle verify --base c5c72f4: exit 0. Ledger: post 31; red and fixed A11Y-P2-3, A11Y-P2-17, QA-R13, QA-R14, QA-R9, QA-R12, BUG-1; 1 removed test declaration (the renamed PP-3.5 test); 2 untagged commits (the two [contract] commits, test files only).
- qa-cycle gate: fails only on HANDOFF.md unchanged (the main session owns it on this branch).

Boundaries covered. Dates (CalendarGrid): first and last day of a month with blanks at both ends (April 2026), a month with no leading blank (March 2026), a six-week month (May 2026), days before min, today, the next month with the chosen day not in it. Sizes (Screen fabSpace): text size 1, 2 and 3.1, Easy view, a tab bar of 80, a footer, a screen that does not scroll. StepScale: no value, an unknown value, an empty scale, value changes. Not covered: time zones (no date arithmetic changed), right-to-left, Enter on a native <button> in jsdom (jsdom makes no click from a key), a real browser and screen reader (NVDA, JAWS, VoiceOver on macOS), phones (unchanged by design).

## Misses (for the main session to merge into evals/agent-misses/qa-tdd-inbox.jsonl)
- pattern `rn-pressable-folds-aria-into-state`: a QA-R9 post helper looked for aria-selected on host elements; React Native's Pressable folds aria-* into accessibilityState on its host View, so it found none. Read the props handed to the Pressable. Caught before commit.
- pattern `effect-cleanup-strips-react-attribute`: the first QA-R12 fix removed aria-disabled in an effect cleanup, which runs after React has written a hard disabled's aria-disabled and would have stripped it. Caught in review before commit; the soft, disabled, soft, plain transition test now guards it.
- pattern `div-model-hides-native-button`: the createDOMProps helpers model a div; react-native-web renders role=button as a native <button> and adds the disabled attribute. The obvious QA-R12 route (accessibilityDisabled) passes a div-model test and breaks focus and click on the real element. Prove focus and click claims in a real DOM (QA-R15).
- pattern `source-scan-after-spread`: moving a prop into a spread hid it from the AX-5 source scan (BUG-1). Run the full suite before calling an item done, not only the item's files.
- pattern `guard-assumed-no-aria`: the first QA-R13 phone guard assumed no aria-* keys; the Select trigger already carries aria-invalid from its field link. Copy the current keys before writing a guard. Caught before the red commit.

## Findings
QA-R15 | P2 | src/native/__tests__ createDOMProps helpers (a11yWebStates, a11yWebStates2, a11yP2Semantics) | they model a div, but react-native-web renders a role=button Pressable as a native button and puts the disabled attribute on it, so they cannot see focus or click loss | none
QA-R16 | P2 | src/native/kit.tsx Screen fabSpace on iOS and Android | the opt-in does nothing on phones, so a FAB can still cover the last row or a focused control there | none
QA-R17 | P2 | src/native/kit.tsx Screen fabSpace room | estimated from theme sizes, not measured, and the app must pass fabSpace itself: a FAB placed elsewhere or a label wrapping to two lines is not covered | none
QA-R18 | P2 | src/native/components/StepScale.tsx readOnly, web | read-only radios are not Tab stops (kept from PP-3.5), so a sighted keyboard user cannot focus them; spec silent | none
QA-R19 | P2 | src/native/kit.tsx ListRow static selected, web | aria-current on a plain element: screen reader support varies, needs NVDA, JAWS and VoiceOver checks | none
QA-R20 | P2 | src/native/components/_internal/CalendarGrid.tsx, web | no columnheader row as in the APG grid; cells name their weekday instead, so column headers are not announced | none
QA-R21 | P2 | src/native/kit.tsx Button softDisabled, web | aria-disabled is written on the DOM node after React's commit, so server-rendered or static-exported HTML lacks it until hydration | none (fixed 2026-12-19, branch duet/a11y-r21: src/native/__tests__/a11yR21SoftDisabledSsr.test.tsx; run log docs/runs/2026-12-19-qa-tdd.md)
QA-R22 | P2 | src/native/components/_internal/CalendarGrid.tsx | BUG-1, fixed: the QA-R9 fix moved the day role into a spread and the AX-5 source scan failed | src/native/__tests__/a11yDecisionCalendarGrid.test.tsx

## qa-cycle ideas
no ideas yet

```agentrun
date: 2026-12-16
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: six web accessibility decisions on duet/a11y-decisions (A11Y-P2-3 StepScale readOnly, A11Y-P2-17 Screen fabSpace, QA-R13 Select name, QA-R14 static ListRow, QA-R9 CalendarGrid, QA-R12 Button softDisabled)
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked softDisabled, aria-current, gridcell, fabSpace scroll-padding, aria-readonly: only the source findings of these items (web-states QA-R12, p2-semantics QA-R1 and QA-R2, batch-9 QA-R13, p2-motion QA-R2, batch-7 QA-R8); nothing already fixed them
tool: Bash | ok | one red run per [qa:red] commit, outputs kept above
tool: qa-run3 | ok | jest 14178/0 x3, a11yDecision files 68/0 x3, site-a11y-notes 125/0 x3
tool: Bash | ok | typecheck and lint clean; test:scripts 3 known CL-5 failures from the shallow clone
tool: qa-cycle | ok | verify --base c5c72f4
tool: qa-cycle | failed | gate --base c5c72f4: HANDOFF.md unchanged (the main session owns it)
tool: check-qa-report | ok | the qa block
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: green
findings: 8
p0: 0
artifact: src/native/__tests__/a11yDecisionSoftDisabled.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
