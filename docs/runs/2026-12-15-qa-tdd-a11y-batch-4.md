# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 4 (#168) check

Branch claude/site-a11y-notes-batch-4 at c2ec182; base d809bf9 (merge-base with claude/site-a11y-notes); diff d809bf9..c2ec182 (EmptyState, ErrorState, FAB, FactorMeter, FeedCard, Field, GroupedSection, IconButton, the pending line and HANDOFF).

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green. 102 tests, 61 skipped: pending docs of other batches, plus A11Y-6 (no Chromium; known, PR 165 QA-R2, not re-filed). The 8 batch-4 A11Y-4 cases ran and passed.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- No new tests written: the batch is docs only and this run may edit only its own log.

## Citation review
Each Standards item checked against the doc's Accessibility prose and src/native (kit.tsx, components/FAB.tsx, FactorMeter.tsx, FeedCard.tsx). All names pass checkStandards. Backed: EmptyState (header role, Button label-in-name in kit.tsx, scaling text), ErrorState (alert plus polite live region for 4.1.3), FAB (role, name = visible word, web focus ring, accentInk on accent 4.5:1 tested in parityKit), FactorMeter (list/listitem/progressbar roles, number as text, track and bar contrast chosen in code), FeedCard (face hidden, More named by moreLabel, reactions "label, count", minTarget), Field (label name, alert error, aria-invalid, web focus edge), GroupedSection (surface contrast), IconButton (role, label, large content viewer). New prop lines match the TypeScript: FeedCard moreLabel (default "Post options") and FeedReaction label/count; Field autoComplete and textContentType pass through TextInputProps via ...rest. No Props-section bullets were rewritten in this batch.

## Findings
QA-R1 | P2 | docs/components/IconButton.md Accessibility | target stated as at least 60 by 60 pt; it is minTarget+12, 56 pt in the standard preset, 60 only in Easy view | none
QA-R2 | P2 | docs/components/EmptyState.md Accessibility | Button stated as 48 pt; it is theme.minTarget, 44 pt standard, 48 in Easy view | none
QA-R3 | P2 | docs/components/FAB.md Standards 2.4.11 | backed only for text fields; a small focused control under the floating FAB on the web can be fully covered; untested | none
QA-R4 | P2 | docs/components/IconButton.md Standards Material 3 | Icon buttons are icon-only in M3; this one never is; Toolbars is closer | none
QA-R5 | P2 | src/native/kit.tsx IconButton | no label-in-name guard (Button has one); a label without the caption fails WCAG 2.5.3 | none
QA-R6 | P2 | docs/components/FactorMeter.md Standards, scripts/a11y-standards.mjs | Progress indicators cover task progress; a read-only score is Apple's Gauges page, absent from HIG_PAGES; spec silent | none

## Guards
only-tests --base d809bf9 trips on the engineer's batch-4 doc commits (the work under review, not this run's edits); qa-cycle verify --base d809bf9 passes; this run changed only this log.

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: check SPEC-SITE-A11Y-NOTES batch 4 (#168) citations and prop lines, diff d809bf9..c2ec182
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked IconButton target, EmptyState 48, FAB 2.4.11, FactorMeter Gauges, Icon buttons, label in name (no past finding covers them)
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: agent-guard | failed | only-tests --base d809bf9 trips on the batch's own doc commits, not this run's edits
tool: qa-cycle | ok | verify --base d809bf9 exit 0; ideas: none
tool: check-qa-report | ok | report valid
tool: agent-guard | ok | cost
verdict: green
findings: 6
p0: 0
escalated: yes
escalation_reason: harness showed no token or cost count
```
