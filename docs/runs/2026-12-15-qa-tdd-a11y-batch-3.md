# qa-tdd: SPEC-SITE-A11Y-NOTES batch 3 check (#167)

Branch claude/site-a11y-notes-batch-3, start commit d809bf9 (merge-base with claude/site-a11y-notes), HEAD 54ee6c3. Check only: no commits, no test or product edits.

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` via qa-run3: 41/0 x3, green (61 skipped: 60 pending docs from other batches, 1 A11Y-6 browser case). No batch 3 doc is skipped; A11Y-3/A11Y-4 pass for all 8.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` via qa-run3: 23/0 x3, green.
- pageData for all 8 pages: headings end with API Reference then Accessibility, no "Stories:" in the prose, standards groups as written.

## Citation review
Each WCAG 2.2, HIG and Material 3 item was read against the Accessibility prose, the props rows and the source in src/native.
- Card (kit.tsx Card): 1.3.1 via the header advice, 1.3.2 "adds nothing to the reading order". Backed (thin: Card itself exposes no group). HIG Layout, M3 Cards ok.
- Carousel (components/Carousel.tsx): 1.4.11 dots 3:1, 2.2.2 no timer in source and "never moves by itself" in the lead, 2.3.3 reduceMotion turns off animated scroll, 2.5.8 minTarget buttons, 4.1.2 region/group/button roles, 4.1.3 polite live region plus iOS announce. Backed.
- Chip (kit.tsx Chip): role button, label, selected from set, scaling Txt; backed. Prose target numbers are wrong (QA-R1).
- Combobox: new error sentence matches useErrorLink (aria-invalid, alert, polite live region). 2.1.1, 2.5.8 (rows minTarget 44), 3.3.1, 3.3.2 (visible label = accessible name), 4.1.2, 4.1.3 backed.
- DatePicker: 1.4.1 ring and bold, 1.4.3, 2.1.1, 2.5.8 (44 pt tall; 41 pt wide is still over 24), 3.3.1 (error prop row and source), 4.1.2 backed.
- DateStamp: new Props rows match the TS props `{ date?: Date; testID?: string }` and default `date-stamp`. 1.1.1 is a stretch (QA-R2). Stories pointer is stale (QA-R3).
- DemoBar: region "Demo", aria-expanded and aria-controls, Escape puts focus back (2.1.1, 2.4.3), minTarget row (2.5.8). Backed. HIG Disclosure controls ok.
- Divider: hidden rule (1.1.1), muted label at 4.5:1 (1.4.3), Txt label scales (1.4.4). Backed. M3 Divider ok.
- A11Y-7: the pending line now reads "- Batch 3 landed."; HANDOFF updated.

## Findings
QA-R1 | P2 | docs/components/Chip.md Accessibility | the prose says "At least 48 pt tall (60 in Easy view)" but Chip uses theme.minTarget, which is 44 standard and 48 in Easy view (kit.tsx; kitGaps1 CL-45 asserts 44 and 48). 2.5.8 still holds, but the public page overstates the target | none
QA-R2 | P2 | docs/components/DateStamp.md Standards | it cites only 1.1.1 Non-text Content, but the stamp is real text with allowFontScaling off, and 1.4.4 Resize Text has no exception for decoration. The prose is honest about this; the list makes it look covered. Product call: keep the list with a note, or name the gap | none
QA-R3 | P2 | docs/components/DateStamp.md Stories line | it points at Tiles.stories.tsx, but src/native/stories/DateStamp.stories.tsx exists (Light, Dark) | none
QA-R4 | P2 | scripts/tests/site-a11y-notes-post.test.mjs | its A11Y-4 and A11Y-6 post checks are hard-coded to BATCH_1, so no automated test backs batch 3's citations. A scratch run of its SUPPORT table over batch 3 flags DemoBar 2.1.1 (the prose says "Escape") and Divider 1.4.4 (it says "scalable"), so extending it unchanged gives 2 false reds. The table does not judge 1.1.1, 1.3.2, 1.4.11, 2.2.2, 2.4.3, 3.3.1 or 3.3.2 | none

Known and not re-filed: A11Y-6/SITE-9 browser cases can't run here (no Chromium), tracked on PR 165 as QA-R2.

Boundaries: DateStamp `date` is the only date input touched. Covered: missing (defaults to today, read in source). Not covered: the first and last day of a month, a Date built in UTC shown in a western time zone (it reads getMonth/getDate in local time), and invalid Date.

## Guards
- kill qa-tdd: ok.
- only-tests --base d809bf9: failed. It lists only the engineer's batch commits (docs/components/*.md, HANDOFF.md, pending list). This run made no commits; `git status` shows only this log and the untracked agent-runs log.
- qa-cycle verify --base d809bf9: exit 0.

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: check SPEC-SITE-A11Y-NOTES batch 3 (#167) citations and props, diff d809bf9..54ee6c3
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y notes batch, Card Carousel Chip Combobox DatePicker DateStamp DemoBar Divider (QA-R6 DateStamp inline Stories already fixed; QA-R2 Chromium known)
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: Bash | ok | read 8 docs against src/native; scratch SUPPORT-table run over batch 3 in /tmp
tool: agent-guard | failed | only-tests --base d809bf9 lists only the engineer's doc commits; no QA commits this run
tool: qa-cycle | ok | verify --base d809bf9 exit 0
tool: agent-guard | ok | cost
verdict: green
findings: 4
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-3.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
