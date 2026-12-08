# qa-tdd green step: claude/states-m2-2 (PR B)

Start commit 505879c. One test edit, no source edit.

- Spec-driven test change (commit `[qa:post]`): `statesDisabledMore.test.tsx` CS-20 expected the disabled fill on the OtpInput input. CS2-18 (BUG-5) moved it to the 6 boxes and made the input transparent, so the OtpInput case now asserts that (input transparent, every box has disabledFill); the other fields keep the old assertion. OtpInput got a testID to find the boxes. This is a change to an existing test because the spec changed, not to make a failure pass. `qa-cycle` accepted it as `[qa:post]` (test files only).
- typecheck: pass. lint: pass.
- Full jest 3x (`qa-run3`): 9751/0 9751/0 9751/0. Not flaky.
- gen-llms drift: none. check-private: clean. `qa-cycle verify --base main`: exit 0.
- Not covered: Storybook/device runs; no number or date inputs in this change.

Findings: none new.

```agentrun
date: 2026-12-03
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green step for PR B on claude/states-m2-2, CS-20 OtpInput assertion updated for CS2-18
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | checked disabled otp fill against past findings (QA-R2 of the red run)
tool: Bash | ok | typecheck, lint, jest --ci 3x via qa-run3, gen-llms, check-private, qa-cycle verify --base main
verdict: green
findings: 0
p0: 0
artifact: src/native/__tests__/statesDisabledMore.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
