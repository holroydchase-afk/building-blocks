# qa-tdd PRV round 2 red run (2026-12-08, tests commit d2aca1b, base 5146b56)

Failing tests only, in sensitiveField.test.tsx and scrub.test.ts. 62 fail, 134 pass in those two files. UX-R1 Easy view tests pass already (code is right; the gap was only the missing test). UX-R2 "caller can turn edge off" passes vacuously today (no edge at all); its default-edge test is red.

QA-R7 | P1 | src/platform/scrub.ts | PS-R3 key list too narrow (apiKey, passwd, pwd, pin, otp, code, credential, session, jwt, private_key, refresh, ssn, lat, lng, gps keep values) | src/platform/__tests__/scrub.test.ts
QA-R8 | P1 | src/platform/scrub.ts | PS-R4 free-text secrets survive (password=, secret:, access_token= query, Basic, sk-ant-, ghp_, two-segment JWT, %40 and fullwidth at sign, split and fullwidth digit runs) | src/platform/__tests__/scrub.test.ts
QA-R9 | P1 | SensitiveField | QA-R6: caller can turn autofill off for password and code | src/native/__tests__/sensitiveField.test.tsx
QA-R10 | P1 | SensitiveField | unknown kind renders an unmasked box | src/native/__tests__/sensitiveField.test.tsx
QA-R11 | P1 | SensitiveField | UX-R2 no edge on the box (fill only) | src/native/__tests__/sensitiveField.test.tsx
QA-R12 | P1 | SensitiveField.md | PS-R1, PS-R2, UX-R5 doc overstates keyboard protection and logging, says 44 pt tall | src/native/__tests__/sensitiveField.test.tsx

Not covered: real device keyboard cache and autofill; web and Android platform branches of Field (jest runs the iPhone branch); the check-private false positive (left to the engineer by request).

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for PS-R1..R4, UX-R1/R2/R5, QA-R6 on SensitiveField and scrubForLog
tool: agent-memory | ok | searched scrub sensitive; only older app-kit scrub findings, none cover these
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | ok | only-tests --base 5146b56 passed
verdict: red
findings: 6
p0: 0
artifact: src/platform/__tests__/scrub.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
