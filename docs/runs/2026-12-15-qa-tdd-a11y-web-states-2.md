# qa-tdd run: QA-R10 and QA-R11, web selected and busy states (Chip, ListRow, FeedCard, MenuRow, Choice, Spinner)

Branch duet/a11y-web-states-2, start commit ad692c4d28a5f6b2b2d523f54941ca7bb4151010 (cut from duet/a11y-web-states, the top of the stacked a11y PRs 177-183). Run on 2026-12-16; the file name keeps the date the caller asked for. Source: QA-R10 and QA-R11, filed by the QA-R8 run (code reading only, not confirmed until this run). Root cause, confirmed in react-native-web 0.21.4: createDOMProps has no accessibilityState handling, so a selected or busy state reaches the DOM only through an aria-* prop.

## Cycle
- Red first, one `[qa:red <ID>]` commit per bug, in the new src/native/__tests__/a11yWebStates2.test.tsx, in the QA-R8 pattern (platform from the ThemeProvider `os` prop; the DOM checked on the props handed to the Pressable or View and on react-native-web's createDOMProps, with its Pressable aria-disabled step copied in).
  - 60b023a QA-R10: aria-pressed undefined on the web for a set and an unset Chip, a disabled set Chip, a selected and an unselected pressable ListRow, and FeedCard reactions (6 failed, 6 passed: the phone guards). The commit message says 8 passed; the run said 6 (see Misses).
  - ec3c10d QA-R11: aria-busy undefined on the web for a busy MenuRow, a busy Choice of each kind and a Spinner (5 more failed; 16 passed in the file: phone guards and not-busy cases).
- Fixes, one `[qa:fix]` commit each, no test file touched, each component's docs Accessibility section in the same commit:
  - 50e4a8c QA-R10: `aria-pressed` on the web on Chip (from `set`, always), on a pressable ListRow's button (only when `selected` was given), and on each FeedCard reaction (true for `mine`, false for the others). Phones keep accessibilityState.
  - 75d88bc QA-R11: `aria-busy: true` on the web on MenuRow and Choice only while busy (absent otherwise), and on Spinner always (it is busy for as long as it is shown). Phones keep accessibilityState.
- Stopped, not fixed: a static ListRow (no `onPress`) keeps `selected` only on its title Txt, which has no role on the web. aria-selected needs option, row, tab or gridcell; aria-pressed and aria-checked need a button or a checkbox-like role. No valid attribute fits without a role change, so it is filed as QA-R14 and the ListRow docs say the static row's selected state does not reach the page.
- Post-build `[qa:post]`: flips with no stale aria-pressed or aria-busy, disabled plus selected or busy (aria-disabled too, presses ignored), a ListRow with no selected and the FeedCard More button get no aria-pressed, a reaction press still calls onPress, dark, Easy view and high contrast keep the Chip state, Spinner sizes, inline, shown label and Reduce Motion keep aria-busy and its name, phone disabled rows add no aria-*, and evidence for QA-R14. All passed first time: no new bug.
- Every component has a phone guard (iOS and Android) proving the aria-* keys are exactly what they were (none, or only the existing aria-checked on Choice) and accessibilityState is unchanged.

## Decisions
- Selected on a role button is `aria-pressed` (the valid attribute for a button; aria-selected is not allowed there), as Button `selected` (QA-R8-7) and AvatarTile already do. A browser screen reader may now say these as toggle buttons. Chip and FeedCard reactions always carry a selected state on phones, so they always get aria-pressed on the web; ListRow only when `selected` was given, so a plain row stays a plain button.
- Static ListRow selected left unfixed (QA-R14): it needs a role decision.
- Out of scope and untouched: CalendarGrid (QA-R9), Button softDisabled (QA-R12), Select name wording (QA-R13), StepScale read-only (A11Y-P2-3), FAB.

## Runs
- npm run typecheck: clean. npm run lint: clean.
- jest x3 (qa-run3, --maxWorkers=4): 14109/0 14109/0 14109/0, green. a11yWebStates2.test.tsx x3: 45/0 x3. site-a11y-notes and site-a11y-notes-post x3: 125/0 x3.
- npm run test:scripts once: 277 pass, 3 fail, 143 skipped, 2 todo. The 3 failures are the known CL-5 tests in lean-core-wave1 (shallow clone).
- qa-cycle verify --base ad692c4: exit 0. Ledger: red QA-R10, QA-R11; fixed QA-R10, QA-R11; 0 removed tests; 0 untagged commits.

No number or date input was touched, so no boundary set applies. Not verifiable here: a real browser and screen reader (NVDA, VoiceOver on macOS) reading aria-pressed and aria-busy on these controls.

## Findings
QA-R14 | P2 | src/native/kit.tsx ListRow without onPress, web | selected is only on the title Txt, which has no role on the web, so no valid ARIA attribute can carry it without a role change; only the check and tint show it | src/native/__tests__/a11yWebStates2.test.tsx

## Misses (for the main session to merge into evals/agent-misses/qa-tdd-inbox.jsonl)
- pattern `commit-message-count-not-copied`: the [qa:red QA-R10] commit message says 8 passed; the red run said 6 failed, 6 passed. Copy counts from the run output, never from memory. Not amended (no history rewrites).
- pattern `role-lookup-on-roleless-text`: the first ListRow phone guard looked up the title with a helper that only returns elements carrying a role, so it threw before asserting (a test bug, fixed before the red commit). A Txt with no role needs a lookup by its own props.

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
input: QA-R10 web selected (Chip, ListRow, FeedCard reaction) and QA-R11 web busy (MenuRow, Choice, Spinner) on duet/a11y-web-states-2
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked aria-pressed, aria-busy, chip selected, spinner: only the QA-R10 and QA-R11 source findings and the AvatarTile aria-pressed precedent; nothing already fixed them
tool: Bash | ok | one red run per [qa:red] commit, outputs kept
tool: qa-run3 | ok | jest 14109/0 x3, a11yWebStates2 45/0 x3, site-a11y-notes 125/0 x3
tool: Bash | ok | typecheck and lint clean; test:scripts 3 known CL-5 failures from the shallow clone
tool: qa-cycle | ok | verify --base ad692c4
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: green
findings: 1
p0: 0
artifact: src/native/__tests__/a11yWebStates2.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
