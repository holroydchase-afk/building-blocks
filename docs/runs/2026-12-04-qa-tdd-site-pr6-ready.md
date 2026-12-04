# qa-tdd: docs site PR 6 ready check after the UXR-R1/UXR-R2 fix (2026-12-04)

Start commit 4e61c55 (`[qa:fix UXR-R1]`, also closes UXR-R2). Red commits 80721a1 and 1ee7fdc.

- No test weakened: `git diff 1ee7fdc 4e61c55` touches no test, snapshot or fixture file; `qa-cycle verify --base ea66458` ok (0 removed test declarations).
- Fresh build: storybook-static and site-dist deleted and rebuilt from 4e61c55; Playwright browsers present, so the browser suites ran.
- All 8 suites green 3x (block below). test:scripts skips only SB-11 (needs SB_BUILD_LOG); run once with the saved Storybook build log: 6/0, no skips. Site tests: 0 skipped; site-toast-layout 8/8 (was 2 pass, 6 fail).
- Toast 12 -> 16 px side margin: toast.test.tsx, toastWeb.test.tsx and the other Toast/ToastProvider tests pass; the bottom padding stays SPACE.md, as they pin. No snapshot files exist; parityGoldens covers tokens only and passes. No snapshot or golden was updated.
- Not tested: native Toast at the largest text size (TEXT_MIN wrap), on a device.

QA-R13 | P2 | ux-reviewer AC-R2 | still open: spec silent at 390 px; not tested | none
QA-R14 | P2 | qa ledger | 4e61c55 tagged [qa:fix UXR-R1] only; ledger shows UXR-R2 red, not fixed | none
QA-R15 | P2 | src/native/components/Toast.tsx | new native layout (SPACE.lg margin, max 420, TEXT_MIN wrap) proven only by the web browser test | none

```qa
verdict: green
suite: typecheck | npm run typecheck | 1/0 1/0 1/0
suite: lint | npm run lint | 1/0 1/0 1/0
suite: jest | npx jest --ci | 10953/0 10953/0 10953/0
suite: test:scripts | npm run test:scripts | 226/0 226/0 226/0
suite: build-site | npm run build-site | 1/0 1/0 1/0
suite: site-tests | SITE_DIST=site-dist node --test scripts/tests/site-*.test.mjs | 130/0 130/0 130/0
suite: site-code-check | node scripts/site-code-check.mjs --site site-dist | 1/0 1/0 1/0
suite: check-private | node scripts/check-private.mjs | 1/0 1/0 1/0
```

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: docs site PR 6 green 3x after engineer fix 4e61c55 (UXR-R1, UXR-R2)
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-memory | ok | toast margin snapshot: no past finding on Toast width or snapshots
tool: Bash | ok | qa-cycle verify --base ea66458 ok, no test file changed since 1ee7fdc
tool: Bash | ok | fresh storybook and site build, 8 suites 3x with qa-run3, all green
verdict: green
findings: 3
p0: 0
artifact: docs/runs/2026-12-04-qa-tdd-site-pr6-ready.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
