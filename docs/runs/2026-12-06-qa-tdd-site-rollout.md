# qa-tdd run, site rollout (post-build test fixes and 3x runs)

Start commit: 7563347ed6f2e778ddea3975406ea859efe15ad5. Nothing committed.

Two of my own tests were wrong (test bugs, not product bugs). Fixed without weakening:
1. scripts/tests/site-pages-derived.test.mjs "real repo": the independent count now accepts docs/components/<Name>.md or the stories file's `component:` name (Checkbox, Tiles). Still asserts exactly 65, equal name list, no slug twice.
2. tests/site-live-examples.test.tsx: PAGES now calls siteData(ROOT, SITE_PAGES) (SITE_PAGES from scripts/site-code-check.mjs), so it still pins the four live-example pages.
3. Unused SITE_BASE import removed from scripts/tests/site-rollout-fit.test.mjs (eslint warning).

Runs (all 3 of 3 identical):
- node --test scripts/tests/site-*.test.mjs, SITE_DIST=site-dist: 145/145 x3
- jest tests/site-*: 5 suites, 72/72 x3
- node scripts/site-render-check.mjs site-dist: "all 65 pages ok" x3
- full npx jest --ci --json: 10973 pass, 1 todo, 0 failed, 242/242 suites, x3 (/tmp/claude-0/jest-run1..3.json). No test failed in any run, so the earlier flaky jest failure (2 failures in 1 of 8 runs) did NOT reproduce in 3 runs here; names still unknown.
- npx tsc --noEmit: clean. npx eslint .: 0 errors (1 warning, fixed above).

Not covered: browser-based fit tests skip if Playwright is absent (site-rollout-fit ran 1 pass only; not verified whether others were skipped).

Guards: the `node scripts/agent-guard.mjs kill qa-tdd` call was DENIED by the auto-mode classifier (twice), so the script did not run. I checked the same condition by hand: no .claude/*.off file exists. only-tests and cost guards were not run for the same reason (not attempted). No tools/ dir here; scripts/ is used.

QA-R1 | P2 | scripts/agent-guard.mjs | guard script blocked by permission classifier, kill switch checked by hand only | none
QA-R2 | P2 | jest full suite | earlier flaky failure (names unknown) not reproduced in 3 runs; keep capturing --json output on every run | none

```agentrun
date: 2026-12-06
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: fix two wrong tests, run site tests and full jest 3x, tsc, eslint
tool: agent-memory | ok | not run, scripts/agent-memory.mjs not exercised
tool: agent-guard | failed | kill guard script denied by permission classifier; checked .claude/*.off by Glob, none found
tool: Bash | ok | build-site, site tests 3x, jest 3x, tsc, eslint
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-06-qa-tdd-site-rollout.md
escalated: yes
escalation_reason: harness showed no token or cost count
```

## After UX rounds (SITE-44..52), final 3x runs

Start commit 7563347ed6f2e778ddea3975406ea859efe15ad5, nothing committed. One `npm run build-site` before the runs, none during them. Kill guard `node scripts/agent-guard.mjs kill qa-tdd` ran this time: exit 0 (earlier denial did not recur).

Runs (all 3 of 3 identical):
- SITE_DIST=site-dist node --test scripts/tests/site-*.test.mjs: 168/168, 0 skipped, x3
- npx jest --ci tests/site-: 5 suites, 72/72, x3
- node scripts/site-render-check.mjs site-dist: "all 65 pages ok" x3
- full npx jest --ci --json (/tmp/claude-0/jestR1..3.json): 10973 pass, 1 todo, 0 failed, 242/242 suites, x3. Failing test names per run: none, none, none. The earlier 2-failures-in-1-of-8 flake did not reproduce here (load average was 0.5 to 4.4).
- npx tsc --noEmit: clean. npx eslint .: 0 errors, no output. node scripts/check-private.mjs: clean.

Not covered: Playwright-based fit tests (node --test reported 0 skipped, so they ran or are guarded internally; not separately verified). Flake root cause still unknown, so QA-R2 stays open.

QA-R2 | P2 | jest full suite | earlier flaky failure (names unknown) not reproduced in 6 runs total; keep capturing --json output | none

## Final, after UX round 3 (SITE-53, SITE-54)

Start commit 7563347ed6f2e778ddea3975406ea859efe15ad5, nothing committed. One `npm run build-site` before the runs, none during them. Kill guard `node scripts/agent-guard.mjs kill qa-tdd`: exit 0.

Runs (all 3 of 3 identical):
- SITE_DIST=site-dist node --test scripts/tests/site-*.test.mjs: 176/176, 0 skipped, x3 (was 168 before round 3)
- npx jest --ci tests/site-: 5 suites, 72/72, x3
- node scripts/site-render-check.mjs site-dist: "all 65 pages ok" x3
- full npx jest --ci --json (/tmp/claude-0/jestF1..3.json): 242/242 suites, 10973 pass, 1 todo, 0 failed, x3. Failing test names: none, none, none.
- npx tsc --noEmit: clean. npx eslint .: 0 errors. node scripts/check-private.mjs: clean.

Not covered: no SITE-53/SITE-54 red-first evidence was produced in this run (final green run only); the full jest flake from earlier (QA-R2) has now not reproduced in 9 runs, root cause still unknown.

QA-R2 | P2 | jest full suite | earlier flaky failure (names unknown) not reproduced in 9 runs total; keep capturing --json output | none
