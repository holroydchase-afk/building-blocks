# qa-tdd 2026-12-04: SITE-7/SITE-8 architect spike verified, green 3x (SPEC-SITE-REUSABLES PR 3)

Start commit 277cdda (architect 8a730a3 merged with main). SITE-8 test and site/ came in one commit (no [qa:pre]); red shown now by setting `base: '/'` in site/vite.config.ts: test 3 failed (no asset under /building-blocks/assets/), 2 of 3 passed; base restored, no product edit kept.
Green 3x with qa-run3: typecheck, lint, jest (10889), test:scripts (116), build-site + check-site-base.
site/: no product words (Hearth, family, photo, grandparent), no network calls (only Vite's same-origin modulepreload fetch; w3.org and react.dev are strings), no screenshots added, check-private clean. pages.yml unchanged vs origin/main and build-storybook still builds, so Pages still deploys Storybook.

QA-R1 | P2 | commit 8a730a3 | SITE-8 test landed in the same commit as site/ (no [qa:pre] red commit); red shown only after the fact by flipping base | scripts/tests/site-base-check.test.mjs
QA-R2 | P2 | scripts/site-base-check.mjs | checks only index.html src/href/srcset; root-absolute url() in built CSS or lazy-chunk paths in JS would pass unchecked (none today) | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: verify SITE-7/SITE-8 spike (8a730a3), SITE-8 red, all suites 3x, public-repo checks on site/
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched site base vite, no past finding covers SITE-8
tool: Bash | ok | SITE-8 red with base "/", green restored; typecheck, lint, jest, test:scripts, build-site 3x each with qa-run3
tool: Bash | ok | grep site/ for product words and network calls, check-private clean, build-storybook ok
tool: qa-cycle | ok | verify --base 277cdda
verdict: green
findings: 2
p0: 0
artifact: scripts/tests/site-base-check.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
