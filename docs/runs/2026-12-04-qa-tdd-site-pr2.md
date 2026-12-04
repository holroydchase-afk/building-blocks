# qa-tdd 2026-12-04: SITE-4..SITE-6 checks first (SPEC-SITE-REUSABLES PR 2)

Start commit 3e19508. Red tests e3f517c (20 of 21 failed: scripts missing; check-private exited 0 on a committed ref-*.png). Build cf468a7 (qa-tdd owns this tooling): `scripts/site-code-check.mjs`, `scripts/site-shots.mjs`, ref-*.png rule in `scripts/check-private.mjs`. Post-build tests 3 [qa:post]. npm test green 3x (113/0 each, qa-run3).
SITE-4 on today's built Storybook (separate run, not in npm test): FAIL all 4. Checkbox: no docs page. Button, Accordion, Toast: docs render, 0 visible code blocks (code only behind "Show code").
Example side-by-side (outside the repo): /mnt/project-files/bb-feedback/shots/native-choice--docs-vs-ref-reusables-checkbox-dark.png (3802x837).
Boundaries covered: empty index, stories-only index, missing build, missing page, empty/hidden/no-"<" code blocks, missing and non-PNG refs, zero and oversize PNG, out-dir inside repo via ../ and via symlink, sibling folder with repo-prefix name, ref shot in subfolder, other letter case, staged, config skip. Not covered: refs with a device pixel ratio above 1 (captured at pixel size).

QA-R1 | P1 | SITE-4 Checkbox | no Checkbox docs page exists (Checkbox lives in Native/Choice); spec silent on whether Choice counts | scripts/tests/site-code-check.test.mjs
QA-R2 | P1 | scripts/site-shots.mjs --mode dark | docs pages ignore the mode global, so a dark side-by-side shows our page light | none
QA-R3 | P2 | CI npm test | no Playwright on CI, so 7 browser fixture cases skip there (run locally only) | scripts/tests/site-shots.test.mjs
QA-R4 | P2 | scripts/check-private.mjs | studio-synced file; a re-sync drops the ref-*.png rule until upstreamed to studio-agents | scripts/tests/check-private-ref-shots.test.mjs
QA-R5 | P2 | git ledger | [qa:pre] tag sat at the end of the subject, so qa-cycle ledger counts 0 pre tests (history not rewritten) | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: SITE-4..SITE-6 failing tests, then the check scripts (PR 2 checks first)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched site-shots docs code check reference screenshots, no prior finding covers it
tool: Bash | ok | ran npm test 3x with qa-run3, typecheck, lint, site-code-check on built Storybook
tool: qa-cycle | ok | verify --base 3e19508 passed
verdict: green
findings: 5
p0: 0
artifact: scripts/tests/site-code-check.test.mjs
escalated: yes
escalation_reason: harness showed no token or cost count
```
