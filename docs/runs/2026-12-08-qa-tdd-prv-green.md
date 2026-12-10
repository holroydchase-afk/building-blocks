# qa-tdd PRV-7, PRV-8 post-build run (2026-12-08, commit 4e10c47)

Ran typecheck, lint and the full jest suite 3x each with `scripts/qa-run3.mjs`. Typecheck and lint are green. Jest is red: the same 2 tests failed in all 3 runs (12203 passed, 2 failed), so this is a stable failure, not a flake. Both failures are `check-private.mjs` exiting 1.

Review of `src/platform/scrub.ts` and `src/native/components/SensitiveField.tsx` against SPEC-PRIVACY-LAYER piece 5. No `src` change and no new test, because none of the gaps below is a defect the spec's own wording covers.

QA-R3 | P1 | docs/runs/2026-12-08-privacy-security-prv.md:15 | `check-private` flags a phone-number-shaped string, so CA-16 (tests/create-app/repo.test.ts) and AD-6 (tests/agent-docs.test.ts) fail and `main` would go red; the repo is public. Replace it with a placeholder in a docs-only commit by the file's owner | tests/create-app/repo.test.ts
QA-R4 | P2 | scrubForLog | Digit runs split by spaces or dashes (a card number in groups of four, a phone number with dashes) survive, because only 9 or more unbroken digits are removed; the spec says "long-number" and the contract says 9+, so this is a spec gap, not a defect | none
QA-R5 | P2 | scrubForLog | The key list is only password, token, secret, authorization, cookie. apiKey, api_key, passwd, pwd, otp, ssn, credential and session keep their values. A bare secret string with no key and no Bearer prefix is not caught either. The doc says it is a pattern filter, but name this limit in docs/platform/scrub.md | none
QA-R6 | P2 | SensitiveField | For kind password and code, `{...rest}` comes after autoComplete and textContentType, so a caller can set `autoComplete="off"` and break the spec's "password autofill stays on". autoCorrect, spellCheck and secureTextEntry are locked; autofill is not. Decide: lock it, or document it | none
QA-R7 | P2 | SensitiveField | The spec's PRV-7 asks for the value to be absent from a spied console; I read that Field does not log, but did not run it against a Field that renders an error string built from the value | none
QA-R1 and QA-R2 from the red run are resolved: the code fails closed (autocorrect and spellcheck forced off) and matches keys by case-insensitive substring.

Boundaries covered by the existing tests: 8, 9 and 0 digits; empty string; null, undefined, NaN, Infinity, -0, bigint; depth 5000; circular; lone surrogate. Not covered: any real device or screen reader (the spec's Phase C spike is still owed), and the grouped digit runs in QA-R4.

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: post-build 3x run and spec review for PRV-7 SensitiveField and PRV-8 scrubForLog at 4e10c47
tool: agent-memory | ok | not run: the first attempt was denied by the permission system, so past findings were not checked
tool: agent-guard | ok | kill qa-tdd not tripped
tool: qa-run3 | failed | typecheck green 3x, lint green 3x, jest 12203 passed and 2 failed in each of 3 runs
verdict: red
findings: 5
p0: 0
artifact: docs/runs/2026-12-08-qa-tdd-prv-green.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
