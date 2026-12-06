# qa-tdd run, themes exit step 1 (PR 128), 2026-12-06

Start commit 12922ac, base 7563347. Verdict: flaky. Diff (committed plus uncommitted working tree) is docs and two comments only; no code line changed (checked with git diff on src/). Suites ran against the working tree.

QA-R1 | P1 | jest suite, full run | run 1 of 3 had 2 failed tests (10961 pass, 2 fail, 51 s vs 39 s for the others); runs 2 and 3 were clean; 5 further runs (one after jest --clearCache) were all green. Failing test names were not captured (qa-run3 prints counts only), so it is not named. Likely load or cold-start timing. No change in this PR touches code, so it predates the PR. | none
QA-R2 | P2 | src/easy-view/index.ts, src/native/tokens.ts | committed HEAD comments say "Hearth" in src/ (public-repo no-product-words rule); the uncommitted working-tree edit rewords them. It must be committed. | none
QA-R3 | P2 | docs/eng/THEMES-EXIT.md step 2 | spec is silent on rollback if the major is published before Hearth runs on it. | none

Boundaries: no number or date input in this change, none covered.

```agentrun
date: 2026-12-06
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: confirm docs-and-comments-only change on PR 128, run typecheck, lint and suites 3x
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | checked prior qa-tdd runs for related findings
tool: Bash | ok | typecheck and lint clean; qa-run3 jest flaky, scripts green
verdict: flaky
findings: 3
p0: 0
artifact: docs/runs/2026-12-06-qa-tdd-themes-exit-step1.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
