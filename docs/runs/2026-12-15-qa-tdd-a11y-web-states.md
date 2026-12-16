# qa-tdd run: QA-R8-1..7, web open/closed, busy and selected states (Accordion, Menu, Select, Popover, DatePicker, DemoBar, Button, IconButton, FAB)

Branch duet/a11y-web-states, start commit 3ebbadde55830ed07142ddaf66097c06984359d2 (top of the stacked a11y PRs 177-181). Source: QA-R8 from the A11Y-P2 semantics run (code reading only, not confirmed until this run). Root cause: react-native-web drops accessibilityState, so a state reaches the DOM only through an aria-* prop.

## Cycle
- Red first, one `[qa:red <ID>]` commit per bug, all in src/native/__tests__/a11yWebStates.test.tsx, in the A11Y-P2-2 pattern: platform from the ThemeProvider `os` prop; what reaches the DOM is checked on the props handed to the Pressable and on react-native-web's createDOMProps run on them (with its Pressable's `aria-disabled` override copied in).
  - 0b862bf QA-R8-1 Accordion header: aria-expanded undefined on the web (1 failed, 2 phone guards passed).
  - 23dbffa QA-R8-2 Menu trigger: aria-expanded undefined on the web.
  - 312e3f2 QA-R8-3 Select combobox trigger: aria-expanded undefined on the web.
  - f27aaa9 QA-R8-4 Popover trigger: aria-expanded undefined on the web.
  - e1b20c0 QA-R8-5 DatePicker trigger: aria-expanded undefined on the web.
  - 414a97e QA-R8-7: aria-busy undefined on busy Button, IconButton and FAB; no aria-pressed on a Button given selected (5 failed).
- Did not reproduce (probed before any fix, evidence kept as `[qa:post]` tests): QA-R8-6 DemoBar toggle already passes aria-expanded and aria-controls on every platform; QA-R8-2 menu items already reach the DOM as aria-disabled (they pass `disabled` to Pressable); QA-R8-3 options already pass role option and aria-selected, and aria-disabled through `disabled`.
- Fixes, one `[qa:fix]` commit each, no test file touched, the component's docs Accessibility section in the same commit:
  - aabcc36 QA-R8-1 Accordion, 8fc2aed QA-R8-2 Menu, 12b0a41 QA-R8-3 Select, f971d08 QA-R8-4 Popover, 276efdc QA-R8-5 DatePicker: `aria-expanded` on the trigger, web only.
  - 29f3ca0 QA-R8-7: `aria-busy: true` only while busy on Button, IconButton and FAB (web only, absent otherwise); `aria-pressed` on a Button with role button whose `selected` was given (web only). Phones keep accessibilityState only. FAB layout and props unchanged; StepScale untouched.
- Post-build `[qa:post]`: closing puts aria-expanded back to false (item pick, Close, option pick, Popover Close), defaultOpen and multiple Accordion, controlled Menu, function triggers, disabled Menu and DatePicker triggers (aria-disabled, stays false), busy flips back with no stale aria-busy, busy is also aria-disabled and ignores presses, disabled FAB has no aria-busy, link role gets no aria-pressed, selected plus busy, selected toggling, phone Button with no selected gets no aria-* state, plus the non-reproduction evidence above. All passed first time: no new bug.

## Decisions
- Button `selected` on the web is `aria-pressed` (a toggle button), set only when `selected` was passed and the role is button. aria-selected is not allowed on a button; a link gets neither. A Button with no `selected` stays a plain button.
- Select keeps its name "Label, choice, collapsed/expanded" on every platform (existing tests pin it); the web now also has aria-expanded, so the state may be said twice (QA-R13, for Chase).
- No other component with the same root cause was changed (QA-R9..QA-R12 filed instead), to keep the ticket's scope.

## Runs
- npm run typecheck: clean. npm run lint: clean.
- jest x3 (qa-run3, --maxWorkers=4): 14064/0 14064/0 14064/0, green. a11yWebStates.test.tsx x3: 56/0 x3. site-a11y-notes and site-a11y-notes-post x3: 125/0 x3.
- npm run test:scripts once: 277 pass, 3 fail, 143 skipped, 2 todo. The 3 failures are the known CL-5 tests in lean-core-wave1 (shallow clone).
- qa-cycle verify --base 3ebbadd: exit 0.

No number or date input was changed, so no boundary set applies; DatePicker was only checked open, closed and disabled. Not verifiable here: a real browser and screen reader (NVDA, VoiceOver on macOS) reading the new attributes; the DatePicker day cell aria-disabled claim in its docs is by code read (same Pressable `disabled` path as the tested Menu items).

## Findings
QA-R9 | P2 | src/native/components/_internal/CalendarGrid.tsx day cells, web | the chosen day's selected state never reaches the DOM (accessibilityState only, role button, so aria-selected is not allowed); needs a role decision; DatePicker docs now say so | none
QA-R10 | P2 | src/native/kit.tsx Chip (set), ListRow title (Txt state), src/native/components/FeedCard.tsx reaction (mine), web | selected is only in accessibilityState, so a web screen reader never hears which chip, row or reaction is on | none
QA-R11 | P2 | src/native/kit.tsx MenuRow and Choice busy, src/native/components/Spinner.tsx, web | busy is only in accessibilityState, so aria-busy never reaches the DOM | none
QA-R12 | P2 | src/native/kit.tsx Button softDisabled, web | not exposed on the web; react-native-web's Pressable overwrites a passed aria-disabled with its own disabled prop | none
QA-R13 | P2 | src/native/components/Select.tsx trigger, web | the name ends in collapsed or expanded and aria-expanded now says it too, so a web screen reader may say it twice | none

## Misses (for the main session to merge into evals/agent-misses/qa-tdd-inbox.jsonl)
- pattern `docs-overclaim-rnw-maps-state`: Accordion's docs and accordion.test.tsx said react-native-web turns accessibilityState.expanded into aria-expanded; it does not. A docs claim about what reaches the DOM needs a createDOMProps check, not a belief.
- pattern `createDOMProps-misses-pressable-disabled`: createDOMProps alone does not show aria-disabled for a Pressable (react-native-web's Pressable sets it from `disabled` and overwrites any passed aria-disabled); copy that step in before asserting disabled states.

## qa-cycle ideas
no ideas yet

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: QA-R8-1..7 web state follow-ups (Accordion, Menu, Select, Popover, DatePicker, DemoBar, Button, IconButton, FAB) on duet/a11y-web-states
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked aria-expanded, aria-busy, accessibilityState web, softDisabled, chip selected: only the P2 semantics QA-R8 source finding; nothing already fixed them
tool: Bash | ok | one red run per [qa:red] commit, outputs kept
tool: qa-run3 | ok | jest 14064/0 x3, a11yWebStates 56/0 x3, site-a11y-notes 125/0 x3
tool: Bash | ok | typecheck and lint clean; test:scripts 3 known CL-5 failures from the shallow clone
tool: qa-cycle | ok | verify --base 3ebbadd
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: green
findings: 5
p0: 0
artifact: src/native/__tests__/a11yWebStates.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
