# qa-tdd run: A11Y-P2-1..6, web and iPhone role and state semantics (BottomSheet, SwipeableRow, StatusAction, Switch, StepScale, Stepper, StickySectionList, Rating)

Branch duet/a11y-p2-semantics, start commit 54ee2cfc0dbd46fae9ea1cd4c48fc79a039e42ef (duet/a11y-web-focus, which holds duet/a11y-announce). Source: six P2 lines in docs/product/A11Y-CODE-FOLLOWUPS.md.

## Cycle
- Red first, one `[qa:red <ID>]` commit per bug, all in src/native/__tests__/a11yP2Semantics.test.tsx. Platform from the ThemeProvider `os` prop. What reaches the DOM is checked twice: the props handed to the Pressable or View, and react-native-web's own createDOMProps run on them.
  - 90e7ba9 A11Y-P2-1: 5 failed, 1 passed (role undefined on web, iOS and Android; no iPhone announcement).
  - f40baa4 A11Y-P2-2: 3 failed (web aria-expanded and aria-busy undefined); phones-unchanged guards pass.
  - ad21d9d A11Y-P2-3: 4 failed as plain `it` (role undefined on every platform); committed as `it.failing` (see QA-R1).
  - 0ba7fd5 A11Y-P2-4: the list owned ["button", "button"] besides its list items.
  - fd1372b A11Y-P2-5: the list owned ["header", "header"] and bare rows.
  - 617ad4e A11Y-P2-6: 11 failed (root "adjustable", which react-native-web maps to slider; marks "button"; no onKeyDown).
- Fixes, one `[qa:fix]` commit each, no test file touched, the component's docs Accessibility section in the same commit:
  - 792265c A11Y-P2-1 BottomSheet: `role="dialog"` on the container (as Modal and ImageViewer); on iPhone the label is announced once on open through the shared announce helper. Android unchanged.
  - a61c077 A11Y-P2-2: web only, `aria-expanded` on SwipeableRow More, `aria-busy` on a busy StatusAction and a busy Switch. Phones keep accessibilityState only.
  - c881d5e A11Y-P2-4 Stepper: on the web each finished-step button sits in a `role="listitem"` wrapper (flex 1). Phones unchanged.
  - 5ba2d8d A11Y-P2-5 StickySectionList: on the web every row and section header sits in a `role="listitem"` wrapper. Phones unchanged.
  - f612812 A11Y-P2-6 Rating: on the web a radiogroup of radios (aria-checked, one Tab stop, ArrowRight/Up next, ArrowLeft/Down previous, Home, End, no wrap, focus follows, Space picks, Enter left to the press). Phones keep adjustable plus buttons.
  - A11Y-P2-3 StepScale readOnly: NOT fixed. The ticket asks for radio rows with a checked state; the PP-3.5 contract in stepScale.test.tsx asserts the opposite (no radio role, `queryAllByRole('radio')` empty, says selected). Stopped on that bug as instructed.
- Post-build `[qa:post]` 2861873: 19 tests (iPhone re-announces per open, a Select sheet announces its label, More returns to false, aria-busy clears, Stepper without onStepPress, wrapper not a second stop, phones unchanged for Stepper and StickySectionList, empty section adds no item, header keeps its page colour, Rating focus target, value past max, NaN and negative, Tab stop follows the value, 10 marks across rows, Space on the checked mark, other keys ignored, web read-only stays one image).
- Bug found post-build: d55c8ea `[qa:red BUG-1]` StickySectionList on the web gave a row drawn as null an empty list item (screen reader count off by one); bb47537 `[qa:fix BUG-1]` skips the wrapper for null.

## Decisions
- A11Y-P2-1: the iPhone fix is an announcement of the existing `label` on open (no new visible word). Every phone sheet (Select, Menu, Combobox on iPhone) now says its label when it opens.
- A11Y-P2-2: aria-busy is set only when busy (absent, not false, otherwise). All three are web only so phones are byte-for-byte as before.
- A11Y-P2-5: section headers are list items too, so a screen reader's item count includes them; the other valid shape (one list per section) needs a SectionList rewrite.
- A11Y-P2-6: radiogroup, not slider. A slider's children are presentational, so the marks would have to leave the accessibility tree and the tab order; the radiogroup keeps each mark a named, pointer-pressable choice, matches the drawn marks, and leaves every existing Rating test (they run on iOS) and the CS2-13 web focus-ring test on a mark untouched. Home picks 1 and End picks max; ArrowLeft from 1 reaches 0 only with allowClear, and focus then stays on mark 1.

## Runs
- npm run typecheck: clean. npm run lint: 0 errors, 1 warning (Switch.tsx:65 inline style, same line on 54ee2cf).
- jest x3 (qa-run3, --maxWorkers=1): 13829/0 13829/0 13829/0, green. The 4 A11Y-P2-3 `it.failing` tests count as passed while the bug stays.
- a11yP2Semantics.test.tsx x3: 57/0 x3. site-a11y-notes and site-a11y-notes-post x3: 125/0 x3.
- npm run test:scripts once: 277 pass, 3 fail, 143 skipped, 2 todo. The 3 failures are the known CL-5 tests in lean-core-wave1.test.mjs (shallow clone).
- qa-cycle verify --base 54ee2cf: exit 1, one reason: "A11Y-P2-3: red commit ad21d9d adds no test". The commit adds 4 tests, written as `it.failing.each(` and `it.failing(`, which the ledger's DECL pattern does not count (QA-R3). Ledger: post 15 (19 written; `it.each` not counted), red A11Y-P2-1..6 and BUG-1, fixed A11Y-P2-1, 2, 4, 5, 6 and BUG-1.
- qa-cycle gate: fails on HANDOFF.md unchanged (the main session owns it on this branch) and the verify reason above.

Boundaries covered (Rating, the one number input touched): 0, negative (-2), NaN, past max (7 of 5), first and last mark, both ends with and without allowClear, max 10 across two rows. Not covered: right-to-left arrow direction (QA-R4), fractional values (rounded by the existing code, tested before), real screen readers (no device or browser here).

## Findings
QA-R1 | P2 | src/native/components/StepScale.tsx readOnly (A11Y-P2-3) | not fixed: the ticket (radio rows, checked) contradicts the PP-3.5 contract in stepScale.test.tsx (no radio role, says selected); Chase picks one, then PP-3.5 changes in the same PR and the it.failing tests flip | src/native/__tests__/a11yP2Semantics.test.tsx
QA-R2 | P2 | src/native/components/StepScale.tsx readOnly root | a read-only scale is still role radiogroup with no radio children (invalid on the web), and the docs open with "A radio group" | none
QA-R3 | P2 | scripts/qa-cycle.mjs DECL | the ledger counts only lines starting `it(` or `test(`, so `it.each`, `it.failing` and `describe.each` tests are missed: verify fails a real red commit (ad21d9d) and post counts 15 of 19 | none
QA-R4 | P2 | src/native/components/Rating.tsx web keys | ArrowRight always picks the next mark; on a right-to-left page it should pick the previous; spec silent | none
QA-R5 | P2 | src/native/kit.tsx BottomSheet, Android | the sheet's name is still neither read nor announced on Android (left as it was); needs a TalkBack check | none
QA-R6 | P2 | src/native/kit.tsx BottomSheet, iPhone | the open announcement may be cut short when VoiceOver moves focus into the new modal; needs a device | none
QA-R7 | P2 | src/native/components/StickySectionList.tsx web | the screen reader item count includes the section headers (decision above) | none
QA-R8 | P2 | Accordion, Menu, Select, Popover, DatePicker triggers (expanded); FAB and kit Button and IconButton (busy) | same root cause as A11Y-P2-2: react-native-web drops accessibilityState, and these pass no aria-expanded or aria-busy, so the web never hears those states (by code read and grep, not probed); not in this ticket | none

## Misses (for the main session to merge into evals/agent-misses/qa-tdd-inbox.jsonl)
- pattern `ledger-misses-it-failing`: a red test committed as it.failing (to keep the suite green while a fix is blocked) is not counted by qa-cycle, so verify reports "adds no test"; write at least one plain `it(` per red commit or fix DECL.
- pattern `outer-props-not-the-pressable`: the first helper took the outermost element with the testID, which is the component itself, not its Pressable; pick the first element with a role. Caught before commit.

## qa-cycle ideas
No ideas yet

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-P2-1..6 from docs/product/A11Y-CODE-FOLLOWUPS.md P2 (BottomSheet, SwipeableRow More, StatusAction and Switch busy, StepScale readOnly, Stepper, StickySectionList, Rating), red tests then fixes on duet/a11y-p2-semantics
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked aria-expanded, aria-busy, radio, listitem, dialog, slider: batch-9 QA-R12 and QA-R13 and batch-2 QA-R1 are the source findings of these lines; nothing already fixed them
tool: Bash | ok | one red run per [qa:red] commit, outputs kept
tool: qa-run3 | ok | jest 13829/0 x3, a11yP2Semantics 57/0 x3, site-a11y-notes 125/0 x3
tool: Bash | ok | typecheck clean, lint 0 errors; test:scripts 3 known CL-5 failures from the shallow clone
tool: qa-cycle | failed | verify --base 54ee2cf: A11Y-P2-3 red commit counted as adding no test (it.failing not matched, QA-R3)
tool: qa-cycle | failed | gate --base 54ee2cf: HANDOFF.md unchanged (main session's) plus the verify reason
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: green
findings: 8
p0: 0
artifact: src/native/__tests__/a11yP2Semantics.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
