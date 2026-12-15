# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 2 check (#166)

Branch claude/site-a11y-notes-batch-2, HEAD 1e32402; start commit (merge base with claude/site-a11y-notes) d809bf9. Diff reviewed d809bf9..1e32402: Standards lists for Avatar, AvatarTile, BackButton, Badge, Banner, BatchReview, BottomSheet, ButtonGroup; AvatarTile props rewritten as bullets; BatchReview gains a Stories line; Avatar prose gains one sentence; pending line rewritten to "- Batch 2 landed." (A11Y-7).

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 42/0 42/0 42/0, green. 102 tests, 60 skipped (pending batches 3+ and the A11Y-6 browser suite). All 8 batch-2 docs now run A11Y-4 and pass.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- No tests written or committed (caller's scope: run log only).

## Citation review
Each WCAG item, HIG page and Material 3 component was read against the doc's Accessibility prose and the source in src/native.
- Avatar (components/Avatar.tsx): 1.1.1 (picture hidden, element named by name), 1.4.1 (status word in label), 1.4.3 (4.5/7:1 fill search), 2.4.7 (useWebFocusRing), 2.5.8 (minTarget both ways), 4.1.2 backed. HIG Image views fits. Gap: QA-R3.
- AvatarTile (kit.tsx): 1.4.1 (tick plus spoken "picked"), 2.5.8, 4.1.2 backed on phones; HIG Buttons, M3 Cards fit. Prose wrong on web and on size: QA-R2. Rewritten props bullets match the inline TS signature (6 required, `unit` optional with that default; up to 3 discs; last word's initial).
- BackButton (kit.tsx): 1.4.4 (Text uncapped), 2.4.6 ("Back to <to>"), 2.5.8, 4.1.2 backed. HIG Navigation bars, M3 Top app bar fit.
- Badge (kit.tsx): 1.4.1 (number or word always shown), 1.4.3 (stated 4.5:1), 1.4.4 (LABEL_SCALE_CAP = 2, so 200%) backed. M3 Badges fits.
- Banner (components/Banner.tsx): 1.4.1 (tone word), 1.4.3, 1.4.11 (muted outline 3:1, Props prose plus uxReview1 UX-R6 test), 2.5.8, 4.1.2, 4.1.3 (live region) backed. HIG Feedback fits.
- BatchReview (components/BatchReview.tsx): 1.3.1 (header, checkboxes), 2.5.8, 3.3.2 (Field label, nobody line), 3.3.6 (the screen is the review step; Send off until every chosen id is named), 4.1.2, 4.1.3 backed. HIG Buttons, M3 Buttons and Checkbox fit. The empty-state "Go back" button is named "Go back" because Button applies label-in-name, so no finding. Props table: QA-R5.
- BottomSheet (kit.tsx): 2.3.3 (fade with Reduce Motion), 2.5.1 and 2.5.7 (visible Close as the alternative to the swipe), 2.5.8 backed. 4.1.2 only half backed: QA-R1. HIG Sheets, M3 Bottom sheets fit.
- ButtonGroup (components/ButtonGroup.tsx): 1.3.1 (radiogroup/radio, group/button), 1.4.1 (fill plus heavier word), 2.1.1 (roving tab stop, arrows, Home/End), 2.4.7 (web ring), 2.5.8, 4.1.2 backed. HIG Segmented controls, M3 Button groups and Segmented buttons fit.

## Findings
QA-R1 | P2 | src/native/kit.tsx BottomSheet; docs/components/BottomSheet.md | cites 4.1.2 and says "The sheet has an accessible name and is marked modal", but the container (SafeAreaView) has no role: no role="dialog" as Modal.tsx and ImageViewer.tsx set, so on the web aria-modal and aria-label sit on a role-less div that screen readers do not announce, and on iOS a non-accessible container's label is not read; the name is unproven on any platform | none
QA-R2 | P2 | docs/components/AvatarTile.md Accessibility | prose says "Role button, selected state" and "At least 48 pt", but on the web the source sets aria-pressed (a toggle button), not selected, and it only enforces theme.minTarget (44 pt) | none
QA-R3 | P2 | src/native/components/Avatar.tsx | with both `decorative` and `onPress` the hide props are spread onto the Pressable, so a working button is hidden from screen readers; contradicts the 4.1.2 citation and "With onPress it is a button named by name", and the props bullet does not warn | none
QA-R4 | P2 | src/native/kit.tsx AvatarTile count, across | still unguarded (first filed 2026-11-28 QA-R3): count NaN, negative or 1.5 is spoken "NaN people", "-1 people", "1.5 people" (Badge guards the same input); across 0 gives width "Infinity%"; the rewritten `count` bullet gives no range | none
QA-R5 | P2 | docs/components/BatchReview.md Props (page leaves pending in this batch) | propsOf gives malformed rows: `notes` buried in the `summary` row, "`onSend`, `onCancel`, `busy`, `sendLabel` (required). Send is off..." all in the name column with an empty description; `destinations`, `chosen`, `onToggle` are required in BatchReviewProps but not marked; Avatar "`testID`." and BottomSheet "`children`." rows also have empty descriptions | none

Boundaries: AvatarTile count and across read from source only (0, negative, NaN, fraction); none run, because no test could be added in this scope. No date inputs in this batch.
Not run: A11Y-6 and SITE-9 browser cases (no Chromium; known, tracked on PR 165 as QA-R2, not re-filed).

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: check batch 2 accessibility notes (#166, A11Y-4, A11Y-7), diff d809bf9..1e32402, citations against prose and src/native
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y citation, BottomSheet dialog role, Avatar decorative, AvatarTile count and selected, BatchReview props (AvatarTile count/across known as 2026-11-28 QA-R3)
tool: qa-run3 | ok | site-a11y-notes 42/0 x3, site-a11y-notes-post 23/0 x3
tool: qa-cycle | ok | verify --base d809bf9 exit 0
tool: agent-guard | failed | only-tests --base d809bf9 trips on the builder's doc commits 07fb6e5 and 1e32402, not this run; this run made no commits and wrote only this log
tool: agent-guard | ok | cost
verdict: green
findings: 5
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-2.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
