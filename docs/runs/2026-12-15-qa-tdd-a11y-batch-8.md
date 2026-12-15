# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 8 check (#172)

Branch claude/site-a11y-notes-batch-8, HEAD 1d37f50, start commit (merge-base with claude/site-a11y-notes) d809bf95a33b6babc93f4148cbac8f9bf54c5f5c. Diff d809bf9..HEAD: 8 component docs gain a Standards list (ScreenHeader, SearchField, Select, SensitiveField, Skeleton, Slider, Spinner, Stack), one added prose sentence (SensitiveField autofill), pending line rewritten to "- Batch 8 landed.", HANDOFF line. No props bullets were rewritten in this batch.

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- Scratch red proofs (outside the repo, not committed, per caller scope): /tmp/qa-b8-scratch/batch8.test.mjs, 0/4, red: one test each for QA-R8 to QA-R11.

## Citation review
Backed by prose or src/native source: ScreenHeader 1.3.1 (Txt role header level 1), 1.4.4 (no fixed height); SearchField 1.4.3 (kitGaps1 test muted on fill >= 4.5), 1.4.4, 2.5.3 (label = visible words), 2.5.8, 4.1.2; Select all six (check mark, useListNav keys, focusNode on open/close, error alert, results live region, combobox/expanded); SensitiveField 2.5.8 (minTarget + 12), 3.3.1, 3.3.2, 3.3.8 (autofill kept on, no paste block), 4.1.2; Skeleton 1.1.1 (hidden), 2.2.2 (Reduce Motion stops the loop; loading exception); Slider all five (tap on grant = single-pointer path for 2.5.7, keys, 3:1 tested); Spinner 1.1.1, 1.4.11 (accent 3:1 tested on page), 4.1.2; Stack 1.3.2. Every HIG and Material 3 name is on the allowed list and fits the component.
Not backed: see findings.

## Findings
QA-R8 | P1 | src/native/components/Spinner.tsx on web, docs/components/Spinner.md | cites 4.1.3 Status Messages and says the label is "announced explicitly on iPhone and the web", but react-native-web 0.21 announceForAccessibility is an empty function and the polite live region mounts with its label already in aria-label, so a web screen reader hears nothing; spinner.test.tsx mocks the announcer so the web path is never exercised | /tmp/qa-b8-scratch/batch8.test.mjs (scratch)
QA-R9 | P2 | docs/components/Stack.md Accessibility | prose lists `space-between` as an `align` (alignItems) value; FlexAlignType is flex-start, flex-end, center, stretch, baseline, so TypeScript rejects it; pre-existing (PR 88) but now shown on the page's new Accessibility section | /tmp/qa-b8-scratch/batch8.test.mjs (scratch)
QA-R10 | P2 | docs/components/Spinner.md Accessibility | "What gluestack calls it: Spinner." sits inside the Accessibility section, so accessibilityOf returns it and the live page shows it under Accessibility (same shape as QA-R6 DateStamp) | /tmp/qa-b8-scratch/batch8.test.mjs (scratch)
QA-R11 | P2 | src/native/components/SensitiveField.tsx kind password, web | cites 1.3.5 Identify Input Purpose, but the default autoComplete "password" passes through react-native-web as autocomplete="password", which is not an HTML autofill token (current-password is); backed on iPhone (textContentType password) and Android only | /tmp/qa-b8-scratch/batch8.test.mjs (scratch)
QA-R12 | P2 | docs/components/ScreenHeader.md | cites 2.3.3 Animation from Interactions for an opacity crossfade; WCAG's Understanding 2.3.3 excludes opacity changes from motion animation, so the citation is not what the component does (harmless, it honours Reduce Motion) | none

Known, not re-filed: A11Y-6 / SITE-9 browser cases cannot run (no Chromium), QA-R2 on PR 165.

## Guards and cycle
- agent-guard kill qa-tdd: exit 0.
- agent-guard only-tests --base d809bf9: exit 1, trips on the batch's own doc commits (8 component docs, HANDOFF, pending list) made by the builder, not this run; this run changed no tracked file (git status clean apart from an untracked agent-runs log it did not write).
- qa-cycle verify --base d809bf9: exit 0. Ledger: 0 pre, 0 post, 0 red, 0 fixed, 2 untagged commits (the batch commits).
- qa-cycle ideas: "no ideas yet". No miss added: caller scope allows writing only this run log.

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: batch 8 accessibility-notes check (#172), diff d809bf9..1d37f50, citations against prose and src/native
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y batch, Stack align, Spinner announce web, SensitiveField autocomplete, 2.3.3 opacity: none already filed
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: Bash | ok | scratch red proofs /tmp/qa-b8-scratch/batch8.test.mjs 0/4
tool: agent-guard | failed | only-tests --base d809bf9 trips on the batch builder's doc commits, not this run
tool: qa-cycle | ok | verify --base d809bf9 exit 0
tool: agent-guard | ok | cost
verdict: red
findings: 5
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-8.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
