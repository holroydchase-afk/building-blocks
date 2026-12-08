# qa-tdd PRV-7, PRV-8 red run (2026-12-08)

QA-R1 | P2 | SensitiveField | Spec silent on whether callers may re-enable autocorrect, and on kind private keyboard flags; tests assume fail-closed | src/native/__tests__/sensitiveField.test.tsx
QA-R2 | P2 | scrubForLog | Spec silent on marker text, Map/Set, error cause and key-name matching (substring assumed); tests assume substring, case-insensitive | src/platform/__tests__/scrub.test.ts

```agentrun
date: 2026-12-08
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for PRV-7 SensitiveField and PRV-8 scrubForLog
tool: agent-memory | ok | searched SensitiveField scrubForLog, no matches
tool: agent-guard | ok | kill qa-tdd not tripped
tool: agent-guard | ok | only-tests --base ce4bbcb
verdict: red
findings: 2
p0: 0
artifact: src/platform/__tests__/scrub.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
