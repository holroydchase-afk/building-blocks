# qa-tdd 2026-12-04: docs site PR 6 final green check on 3b7ef47 (QA-R6, QA-R7 fixes)

Start commit 3b7ef47. Earlier run: docs/runs/2026-12-04-qa-tdd-site-pr6-green.md.

Tests not weakened: `git diff 30d8af3 3b7ef47` touches no test file (only HANDOFF.md, the earlier run log, the miss inbox,
site/main.tsx, src/native/components/Toast.tsx); the red tests from f6720fe, 79089bf and 30d8af3 are unchanged and 0 test
declarations were removed (qa-cycle ledger). `qa-cycle verify --base 921cfe5` fails on one thing only: 3b7ef47 is tagged
`[qa:fix QA-R6 QA-R7]` (two ids, and not the BUG-1/BUG-2 ids of the red commits), so the ledger reads "fixed: none" (QA-R9).
The fix commit touches no test file.

Post-build: 4e23388 `[qa:post]` src/native/__tests__/toastWeb.test.tsx, 5 tests, Platform.OS 'web' with screenReader true:
a plain toast is there at 4999 ms and gone at 5000; durationMs 1000 leaves at 1000; focus pauses for 60 s and blur resumes
with the 3000 ms left; durationMs 0, danger and an action still stay; the queue advances on its own. All passed first run.
The native hold with a screen reader (CS-22) is still covered by systemAccessibility2.test.tsx and passes.

Suites 3x (qa-run3) on a fresh `npm run build-site`: typecheck, lint, jest 10953 (with the 5 new), test:scripts 213/0 (the
3 Playwright cases in site-toast-live.test.mjs ran and passed, 5 SB cases skipped for lack of storybook-static), the site
tests 122/0, build-site plus site-code-check, check-private: all green, identical runs.
After building Storybook (`npm run build-storybook -- -o storybook-static`, for the VerifyCode check) test:scripts runs the
SB cases and is red 217/1 every run: SB-11 "index.json still lists every story id from before the front door" lists 27
`*--easy-view` ids lost. Those stories were removed on purpose in c3b874f (SITE-1..3, before this PR); the baseline fixture
was never updated and the test skips on CI, so nobody saw it (QA-R10). Not PR 6's change; hand to the engineer.

Browser (Playwright Chromium, site-dist under /building-blocks/, Storybook static build):
- Toast, components/toast/, 3 presses of "Show toast" at 1280x900 and 390x844: each press shows one toast at y 656, h 98,
  inside the preview box and the window, visible; each leaves on its own after about 5.2 s (5226, 5223, 5232 ms at 1280;
  5219, 5224, 5223 ms at 390). QA-R6 and QA-R7 closed.
- VerifyCode blocks-verifycode--light and --dark at 390 px, page.clock: at 10 s "Resend code in " x 112.20 w 129.95, "10"
  x 242.16 w 22, " s" x 264.16 w 13.63; at 9 s the same words at the same x, "9" x 247.66 w 11. 0.00 px shift both sides.

Not tested: a real web screen reader (NVDA, VoiceOver for Mac) on the toast (QA-R11 is a product call); fontScale above 1
in a browser; a real phone.

QA-R5 | P2 | SITE-23 at 0 s | "Resend code" moves 29.5 px when the number goes; spec silent, product call (still open) | src/blocks/__tests__/verifyCodeShift.test.tsx
QA-R6 | P1 | src/native Toast on web | closed: 3 presses each leave after about 5.2 s at 1280 and 390 px | scripts/tests/site-toast-live.test.mjs
QA-R7 | P1 | docs site Toast preview | closed: toast at y 656 inside the preview and window at 1280 and 390 px | scripts/tests/site-toast-live.test.mjs
QA-R9 | P2 | commit 3b7ef47 | tagged [qa:fix QA-R6 QA-R7] instead of one [qa:fix BUG-n] per bug, so qa-cycle verify fails and the ledger shows fixed: none | none
QA-R10 | P2 | scripts/tests/fixtures/storybook-story-ids.txt | baseline still lists 27 Easy View story ids dropped on purpose in c3b874f, so SB-11 fails whenever Storybook is built | scripts/tests/storybook-front-door.test.mjs
QA-R11 | P2 | src/native Toast on web | after the QA-R6 fix a real web screen-reader user's toast leaves after 5 s unless focus or hover reaches it; spec silent | src/native/__tests__/toastWeb.test.tsx

## Addendum: QA-R10 closed (8472cc8)

8472cc8 `[qa:fix QA-R10]` drops exactly the 27 `*--easy-view` ids from scripts/tests/fixtures/storybook-story-ids.txt
(checked first: those 27 were the only baseline ids missing from storybook-static/index.json; SITE-2,
docs/product/SPEC-SITE-REUSABLES.md, c3b874f). The other 212 ids are unchanged. The fixture gains a 3-line `#` header
saying why, so the SB-11 reader in storybook-front-door.test.mjs now skips `#` lines (one filter, plus its comment); no
assertion changed. With storybook-static present, `qa-run3 --name scripts -- npm run test:scripts`: 218/0 218/0 218/0, no
skips (was 217/1). Other suites' inputs did not change (only the fixture and the test reader), so this morning's 3x results
stand for typecheck, lint, jest, the site tests, build-site plus site-code-check and check-private.
`qa-cycle verify --base 921cfe5` still fails: QA-R9 as before, and 8472cc8 has no red commit for QA-R10 and touches test
paths (the fixture is test data, so a `[qa:post]` tag would have fit; the caller asked for `[qa:fix QA-R10]`) (QA-R12).

QA-R10 | P2 | scripts/tests/fixtures/storybook-story-ids.txt | closed in 8472cc8: test:scripts 218/0 x3 with storybook-static | scripts/tests/storybook-front-door.test.mjs
QA-R12 | P2 | commit 8472cc8 | tagged [qa:fix QA-R10] but changes only test paths and has no [qa:red] partner, so qa-cycle verify flags it | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: docs site PR 6 final green check on 3b7ef47 (QA-R6, QA-R7 fixes)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | ok | only-tests --base 3b7ef47
tool: agent-memory | ok | searched toast safe area; QA-R2 (VoiceOver live regions) is related, none covers the web screen-reader signal
tool: qa-cycle | failed | verify --base 921cfe5: 3b7ef47 names two ids in one [qa:fix] tag (QA-R9); no test removed or edited since the red commits
tool: Bash | ok | ran 7 suites 3x with qa-run3, green; test:scripts with storybook-static 217/1 x3 (QA-R10, pre-existing)
tool: Bash | ok | QA-R10: qa-run3 test:scripts with storybook-static after 8472cc8, 218/0 x3
tool: agent-memory | ok | searched storybook baseline easy-view; only QA-R10 itself matched
tool: Bash | ok | Playwright clicked the docs-site Toast 3 times at 1280 and 390 px and measured VerifyCode 10 to 9 s
verdict: green
findings: 4
p0: 0
artifact: src/native/__tests__/toastWeb.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
