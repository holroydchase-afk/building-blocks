# qa-tdd green run, PR E (claude/states-m2-5), 2026-12-04

Start commit 109810a (rerun of the green step; the first green run started at 4f6c622). No source or test edits. A scope-cut run for this PR was started earlier and stopped; nothing from it ships. All three items ship: Stepper web focus ring (BUG-11), focused error Field look (BUG-12), the UX-R4 stories. Typecheck and lint clean (exit 0). Full jest 10767 passed, 3 of 3 identical. gen-llms up to date, check-private clean, `qa-cycle verify --base main` exit 0 (ledger: BUG-11 red, fixes for BUG-11 and BUG-12 present, 0 removed tests).

SB-10, SB-11, SB-13 in `scripts/tests/storybook-front-door.test.mjs` (4 failures in `npm run test:scripts`): checked, not fixed. Cause is a stale, gitignored `storybook-static/` in this working copy (index.json dated Dec 3, 239 entries, built before the front door existed): "0 of 2 front-door entries found". Those tests skip when `storybook-static/index.json` is absent. CI (`.github/workflows/ci.yml`) does run them: `npm test` includes `test:scripts`, and it runs before `build-storybook`, but on a fresh checkout there is no storybook-static, so they skip there. Main CI is green (last completed runs #115, #113, #108, #112, #111 all success; #114 in progress). With the stale dir moved aside, test:scripts is 86 passed, 0 failed, 3 of 3. The dir was restored afterwards. Consequence: these 4 tests are never exercised in CI (they only run where someone has built Storybook first), so CI cannot catch a front-door index regression through them. That is QA-R1.

Boundaries: no number or date input in this change, none covered. Not run: build-storybook and expo export (CI-only jobs, not in the task list).

QA-R1 | P2 | scripts/tests/storybook-front-door.test.mjs SB-10/SB-11/SB-13 | skip in CI (no storybook-static before build-storybook) and fail on a stale local build; the front-door index guard never runs in CI | none
QA-R2 | P2 | local working copy storybook-static | stale gitignored build makes `npm test` red locally with no hint to rebuild | none

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green step for PR E on claude/states-m2-5 (typecheck, lint, jest 3x, test:scripts, gen-llms, check-private, qa-cycle verify)
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | read prior front door findings
tool: Bash | ok | qa-run3 on jest and test:scripts; typecheck, lint, gen-llms, check-private, qa-cycle verify
verdict: green
findings: 2
p0: 0
artifact: docs/runs/2026-12-04-qa-tdd-states-m2-5-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
