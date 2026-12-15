# qa-tdd run: SPEC-SITE-A11Y-NOTES batch 6 citation check (#170)

Branch claude/site-a11y-notes-batch-6, HEAD 86f00a9; start commit (merge-base with claude/site-a11y-notes) d809bf95a33b6babc93f4148cbac8f9bf54c5f5c. Docs checked: MenuLine, MenuRow, Modal, Mosaic, Notice, OtpInput, PasswordField, PinPad (diff d809bf9..86f00a9). Check only: no tests written, no files changed except this log, nothing committed.

## Runs
- `node --test scripts/tests/site-a11y-notes.test.mjs` x3 (qa-run3): 41/0 41/0 41/0, green.
- `node --test scripts/tests/site-a11y-notes-post.test.mjs` x3 (qa-run3): 23/0 23/0 23/0, green.
- `qa-cycle verify --base d809bf9`: exit 0. `agent-guard only-tests --base d809bf9`: trips on the batch's own 10 doc files (the engineer's docs commit, not this run's; this run changed only this log).
- Not run (known, QA-R2 on PR 165): A11Y-6 / SITE-9 browser cases, no Chromium here.

## Citation review
Every WCAG 2.2, HIG and Material 3 item in the 8 Standards lists was read against the doc's Accessibility prose and the source (src/native/kit.tsx MenuRow, MenuLine, Notice, ImageTile, Mosaic; src/native/components/Modal.tsx, OtpInput.tsx, PasswordField.tsx, PinPad.tsx). Every cited item is backed by the source; no unsupported citation. Names are on the allowed lists (A11Y-3 green). Rewritten props: MenuLine "None" matches `MenuLine()`; Mosaic's six bullets match the TS signature (items/renderItem/labelFor/onOpen required, onError/testID optional, retry on items or id change). Five prose claims around the citations do not match the source (P2 each, below).
Boundaries: no number or date inputs in this batch (doc-only); the numeric claims checked were target heights (44 standard vs 48 Easy view) and box/dot sizes.

## Findings
QA-R1 | P2 | docs/components/Modal.md | prose says "With Reduce Motion on there is no fade", but Modal.tsx always passes animationType="fade" and never reads theme.reduceMotion (a fade under Reduce Motion is fine by Apple, so the prose is what's wrong) | none
QA-R2 | P2 | docs/components/MenuRow.md | prose says "at least 60 pt tall"; kit.tsx minHeight is minTarget + 12 = 56 pt in the standard preset (60 only with Easy view); 2.5.8 still backed | none
QA-R3 | P2 | docs/components/Mosaic.md | prose says "the 48 pt is a minimum"; ImageTile's minimum is theme.minTarget (44 standard, 48 Easy view); 2.5.8 still backed | none
QA-R4 | P2 | docs/components/PinPad.md | prose says filled and empty dots "differ by shape"; both are the same 24 pt circle, filled (c.ink) vs hollow; the 1.4.1 cite rests on fill, not shape | none
QA-R5 | P2 | docs/components/OtpInput.md | new sentence says the keyboard's one-time-code autofill lands in the field; default autoComplete "sms-otp" goes through react-native-web as autocomplete="sms-otp", not the HTML "one-time-code" token, so the docs site's live example gets no code autofill on the web (iOS textContentType and Android sms-otp fine); 3.3.8 still backed by paste | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: batch 6 accessibility notes citation and props check (#170), diff d809bf9..86f00a9
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked a11y standards batch props (QA-R2 browser, QA-R6 DateStamp; nothing on batch 6 docs)
tool: qa-run3 | ok | site-a11y-notes 41/0 x3, site-a11y-notes-post 23/0 x3
tool: qa-cycle | ok | verify --base d809bf9 exit 0
tool: agent-guard | failed | only-tests --base d809bf9 trips on the batch's own doc commit, not this run's
tool: agent-guard | ok | cost
verdict: green
findings: 5
p0: 0
artifact: docs/runs/2026-12-15-qa-tdd-a11y-batch-6.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
