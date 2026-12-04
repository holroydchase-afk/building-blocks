# qa-tdd 2026-12-04: failing tests for SITE-9..SITE-15 (SPEC-SITE-REUSABLES PR 4, static docs site)

Start commit f1becb2. Red commit a861746 `[qa:pre]`. Base per ADR-001: the static Vite site in site/, checked on a fresh `npm run build-site` served under /building-blocks/.
Tests: scripts/tests/site-pages.test.mjs (SITE-9..15, SITE-25 pre-check), scripts/tests/site-code-check-static.test.mjs (SITE-4 `--site`), scripts/tests/site-deploy.test.mjs (pages.yml switch), helpers in scripts/tests/site-fixture.mjs.
Red: 42 of 44. Reasons: no page files at components/<name>/ (404), no scripts/site-pages.mjs (sectionsFor), site-code-check has no --site, pages.yml still builds Storybook, no Checkbox stories file. Measuring code checked against the spike page copied to components/button/ (scratch only): SITE-12 and SITE-14 pass there; headings, API Reference, Usage source, menu links and rail scroll fail for the right reasons.
Rest green: jest 236 suites 10929/0, typecheck 0, lint 0, other test:scripts 116/0 (6 skipped).

QA-R1 | P1 | scripts/site-code-check.mjs | SITE-4 not wired to the static site; non-test code, handed to the engineer (`--site DIR`) | scripts/tests/site-code-check-static.test.mjs
QA-R2 | P2 | CI npm test | no Playwright on CI, so 41 browser cases skip there; cheap fix is a playwright devDependency plus `npx playwright install --with-deps chromium` in a site job (architect call) | scripts/tests/site-pages.test.mjs
QA-R3 | P2 | SPEC-SITE-REUSABLES SITE-14 | spec silent on whether the mode is remembered across pages and reloads (returning visitor) | none
QA-R4 | P2 | SPEC-SITE-REUSABLES SITE-15 | greys pinned for chrome only; spec silent on black and white inside previews (danger red?) | none
QA-R5 | P2 | tests/storybookTheme.test.ts SB-2 | spec calls the emerald pin stale in PR 4; kept per caller because Storybook stays the developer catalog; needs a product call | tests/storybookTheme.test.ts

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: failing tests for SITE-9..SITE-15 (SPEC-SITE-REUSABLES PR 4) on the static docs site
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched site layout dark, PR 2 QA-R2 (dark mode) covered by SITE-14
tool: Bash | ok | ran new site tests, jest, typecheck, lint and test:scripts once
tool: agent-guard | ok | only-tests --base f1becb2 passed
verdict: red
findings: 5
p0: 0
artifact: scripts/tests/site-pages.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
