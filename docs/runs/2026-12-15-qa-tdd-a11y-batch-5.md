# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 5 citation check (#169)

Branch claude/site-a11y-notes-batch-5, HEAD 2e52e98; diff reviewed d809bf9 (merge base with claude/site-a11y-notes)..HEAD.
Docs: ImageTile, ImageViewer, InputGroup, KeyboardAvoidingForm, Link, ListRow, Loading, Menu. Check only: no test, doc or source edits, no commits.

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green. 102 tests, 61 skipped (batches 2-4 and 6+ pending docs, plus A11Y-6: no Chromium). All 8 batch-5 A11Y-4 cases ran and passed (not skipped).
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- `qa-cycle verify --base d809bf9`: exit 0. `qa-cycle ideas`: no ideas yet.
- propsOf() probe on the 8 docs: the rewritten ImageTile bullets parse into 7 rows that match the TypeScript props in src/native/kit.tsx (children, onPress, label, extra, compact, disabled, testID).

## Citation review
Backed by the Accessibility prose or the source: ImageTile (1.1.1, 1.4.3 chip 7:1, 2.5.8 minTarget; HIG Image views), ImageViewer (1.1.1, 1.4.3, 2.5.1 buttons for swipe and pinch, 2.5.8, 4.1.2; Image views, Modality, Dialogs), InputGroup (2.5.8, 3.3.1, 3.3.2, 4.1.2, 4.1.3 alert; Text fields), KeyboardAvoidingForm (2.3.3 reduceMotion, 2.4.3; Virtual keyboards, Entering data), Link (all six; contrast proven in link.test.tsx; HIG Buttons is the closest page), ListRow (all four; Lists and tables, Lists), Menu (all six; Menus, Bottom sheets). Gaps below.

## Findings
QA-R1 | P1 | docs/components/Loading.md, src/native/kit.tsx Loading | cites 4.1.3 Status Messages and says a screen reader announces the words when the spinner appears, but Loading only sets accessibilityLiveRegion, which VoiceOver ignores and which does not announce on mount on the web; Spinner and PullToRefresh call announceForAccessibility off Android for this reason, Loading does not | none
QA-R2 | P2 | docs/components/ImageViewer.md | prose says "With Reduce Motion the viewer opens without a fade", but the Modal is always animationType "fade" and imageViewer.test.tsx:84 asserts the fade with Reduce Motion; this batch puts the wrong sentence on the live page | none
QA-R3 | P2 | docs/components/ImageViewer.md, src/native/components/ImageViewer.tsx | cites 2.5.7 Dragging Movements, but panning a zoomed picture is drag only; Zoom in and Zoom out have buttons, panning has no single-pointer alternative | none
QA-R4 | P2 | docs/components/InputGroup.md, src/native/components/InputGroup.tsx | cites 2.4.7 Focus Visible and says the ring is drawn while the input has focus on the web, but with an error the danger border (later in the style array) replaces the accent ring, so a focused and an unfocused error field look the same; Field adds an outer ring for this case, InputGroup does not | none
QA-R5 | P2 | docs/components/ImageTile.md (rewritten label bullet), src/native/kit.tsx ImageTile | 4.1.2 Name, Role, Value holds only when label is passed: onPress without label renders a button named "" and the optional type allows it, with no dev warning (Mosaic warns, ImageTile alone does not) | none
QA-R6 | P2 | docs/components/KeyboardAvoidingForm.md | 1.4.4 and 2.4.11 prose is unconditional, but with scroll={false} the contents do not scroll and the keyboard listener returns early, so the focused field is not brought into view; the prose does not say this | none
QA-R7 | P2 | docs/components/Menu.md Props | the API table is built from the doc's Props bullets and omits five TypeScript props (defaultOpen, open, onOpenChange, header, triggerHint), so the page misses "every prop"; Props not rewritten in this batch | none

Not re-filed: A11Y-6 and SITE-9 browser cases cannot run here (no Chromium), tracked on PR 165 as QA-R2.

## Boundaries
ImageTile `extra`: 0, -2, NaN and missing are covered by imageMosaic.test.tsx; Infinity and a fraction (floored) are not. ImageViewer `index` out of range is clamped in source; not re-checked here. No date inputs in this batch.

## Guards
- kill qa-tdd: ok.
- only-tests --base d809bf9 (the merge base given): trips on the builder's batch commits (HANDOFF.md, 8 docs, A11Y-NOTES-PENDING.md), none of them this run's. only-tests --base 2e52e98 (this run's start): ok; this run adds only this log.

## Miss
pending-flip-unchecked-prose: when a batch leaves the pending list, pre-existing Accessibility prose goes public with no check against source (QA-R2). Not added with `qa-cycle miss add` because this run may edit only this log; suggested for Chase.

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: batch 5 citation and props check for SPEC-SITE-A11Y-NOTES (#169), diff d809bf9..2e52e98
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked Loading live region, ImageViewer reduce motion, InputGroup focus ring, Menu props, ImageTile label, KeyboardAvoidingForm scroll (none already filed)
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: qa-cycle | ok | verify --base d809bf9 exit 0; ideas none
tool: agent-guard | failed | only-tests --base d809bf9 trips on the builder's doc commits; --base 2e52e98 ok
tool: agent-guard | ok | cost
verdict: green
findings: 7
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-5.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
