# qa-tdd 2026-12-04: docs site PR 6 failing tests (SITE-19..SITE-23, bugs B1 and B2)

Start commit 921cfe5; red tests f6720fe `[qa:pre]`. Jest only (@testing-library/react-native); no Playwright case is the proof.
Files: `tests/site-live-examples.test.tsx` (SITE-19..22, first story per page read through `scripts/site-pages.mjs` siteData,
rendered as `site/main.tsx` Preview does) and `src/blocks/__tests__/verifyCodeShift.test.tsx` (SITE-23).

Red (npx jest on the two files, 3 runs identical): 9 failed, 10 passed, 19 total. Full `npx jest --ci`: only these 9 fail.
- SITE-19: Button first story has 7 buttons, Toast 3 triggers.
- SITE-22: no "Show toast" trigger; B2 reproduced: after "Show with an action" or "Show a problem" (durationMs 0) any second trigger's toast never shows within 15 s (6 of 9 pairs stuck).
- SITE-23: the seconds share one Text with the words; no tabular-nums, no reserved slot (structural proxy for 0 px shift).
Green on arrival (regression guards, not red first): SITE-20 Checkbox toggle, SITE-21 Accordion, SITE-23 at 0 s layout style.

QA-R1 | P2 | SITE-20, SITE-21 | already pass on the current Checkbox and Accordion stories, so they were never red | tests/site-live-examples.test.tsx
QA-R2 | P2 | SITE-20 aria-checked | the native renderer folds aria-checked into accessibilityState; jest reads either, the web attribute itself is unproven in jest | tests/site-live-examples.test.tsx
QA-R3 | P2 | SITE-22 spec wording | "3 toasts announced" read as announced in turn through the existing CG-6.2 queue (one on screen at a time), not 3 at once; stacking would break CG-6.2 and is a product call | tests/site-live-examples.test.tsx
QA-R4 | P1 | SITE-23 proxy | jest measures no pixels; proof is structural (tabular-nums digits, fixed-width slot, same words and styles at 30/10/9 s); a browser measurement is still owed | src/blocks/__tests__/verifyCodeShift.test.tsx
QA-R5 | P2 | SITE-23 at 0 s | the label becomes "Resend code" with no number, and the text is centred, so "Resend code" itself moves when " in N s" goes; spec is silent on whether that counts as shift | src/blocks/__tests__/verifyCodeShift.test.tsx

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for docs site PR 6 (SITE-19..SITE-23, bugs B1 and B2)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | searched toast countdown shift stuck; prior Toast Open story finding (QA-R4 round2) noted, no duplicate
tool: Bash | ok | ran the two new suites 3x red (9 failed each) and full jest once (only the new 9 fail)
tool: agent-guard | ok | only-tests against 921cfe5
verdict: red
findings: 5
p0: 0
artifact: tests/site-live-examples.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
