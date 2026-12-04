# qa-tdd 2026-12-04: docs site PR 6 green check (SITE-19..SITE-23, B1 and B2)

Start commit bdda047 (the engineer's build); red tests f6720fe `[qa:pre]`. `git diff f6720fe bdda047` touches no test file, and
`qa-cycle verify --base 921cfe5` passes (15 pre-build tests, none removed), so no test was weakened.

Suites 3x on a fresh `npm run build-site` (qa-run3): typecheck, lint, jest (10948 each run), test:scripts (210), the site
tests (119), build-site plus site-code-check, check-private: all green, identical runs.

Browser checks (Playwright Chromium, built Storybook served locally, site-dist served under /building-blocks/):
- B1 VerifyCode, story blocks-verifycode--light and --dark at 390 px, clock pinned with page.clock: from 12 s to 8 s the
  words "Resend code in " stay at x 112.20 w 129.95 and " s" at x 264.16 w 13.63 in every second, including 10 to 9
  (0.00 px shift both sides; the number sits in a 22 px slot, "10" w 22, "9" w 11 centred). QA-R4 closed.
  At 1 to 0 the label becomes "Resend code" and, centred, moves from x 112.20 to x 141.73 (29.5 px). Spec is silent:
  QA-R5 stays open as a product call.
- B2 Toast on the docs site (components/toast/, 1280 and 390 px): each press adds a toast node, but none is visible.
  The toast is drawn above the window (y -437 at 1280 px, y -746 at 390 px; the toast layer gets about 1105 px of bottom
  padding) and it never goes away (checked every second for 14 s, in the site and in Storybook's native-toast--default).
  Cause of the second: react-native-web's `AccessibilityInfo.isScreenReaderEnabled()` always resolves true, so on the
  web every toast is held as "screen reader on"; presses 2 and 3 queue behind the first. The jest SITE-22 tests pass
  because they run on iOS with the native mock (screen reader off). This is library-wide for web users of Toast, not
  only the docs site.

Red tests (scripts/tests/site-toast-live.test.mjs, Playwright, skips where missing): 79089bf `[qa:red BUG-1]` (QA-R6),
30d8af3 `[qa:red BUG-2]` (QA-R7). Red output: 3 of 3 fail ("toasts still on screen 6 s after each press: 1, 1, 1";
"the toast is outside the window (y -437)" and "(y -746)"). test:scripts with them: 210 passed, 3 failed. Not fixed here:
both need a product fix in src/native (Toast or the system-accessibility source on web) and the site preview frame;
handed to the engineer.

Not tested: fontScale above 1 for the B1 slot in a browser (react-native-web reports fontScale 1); a real phone.

QA-R4 | P1 | SITE-23 proxy | closed: browser measurement shows 0.00 px shift of the words before and after the number from 12 to 8 s, light and dark | src/blocks/__tests__/verifyCodeShift.test.tsx
QA-R5 | P2 | SITE-23 at 0 s | "Resend code" moves 29.5 px when the number goes (centred, shorter label); spec silent, product call | src/blocks/__tests__/verifyCodeShift.test.tsx
QA-R6 | P1 | src/native Toast on web | react-native-web always reports a screen reader on, so web toasts never leave and later presses never show | scripts/tests/site-toast-live.test.mjs
QA-R7 | P1 | docs site Toast preview | the toast layer gets about 1105 px bottom padding, so the toast is drawn above the window at 1280 and 390 px | scripts/tests/site-toast-live.test.mjs
QA-R8 | P2 | SITE-22 jest tests | ran only on iOS with native mocks, so they passed while the site was broken; logged as miss web-platform-mock | tests/site-live-examples.test.tsx

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: docs site PR 6 green check (SITE-19..SITE-23, B1 and B2) on bdda047
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | searched toast screen reader web; no past finding covers react-native-web screen reader or the off-screen layer
tool: qa-cycle | ok | verify --base 921cfe5 passes before and after the red commits; no test changed since f6720fe
tool: Bash | ok | ran 7 suites 3x with qa-run3, all green; test:scripts once more with the new red file, 210/3
tool: Bash | ok | Playwright measured VerifyCode 12 to 0 s and clicked the docs-site Toast 3 times at 1280 and 390 px
verdict: red
findings: 5
p0: 0
artifact: scripts/tests/site-toast-live.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
