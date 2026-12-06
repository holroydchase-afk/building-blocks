# qa-tdd run: front door page, failing tests (FD-1..FD-8)

Pre-build run. Wrote tests/site-front-door.test.ts (15 tests); all 15 fail because site/public/front-door/index.html and three.min.js do not exist. No product code touched.

QA-R1 | P2 | site/public/front-door/index.html | spec silent on: no-JS fallback, the page's behaviour when three.min.js fails to load, and how the page is reached from the docs site nav (no link test written) | none
QA-R2 | P2 | tests/site-front-door.test.ts | FD-4 checks exports by text (regex), so a re-export that is renamed or a type-only export could pass; not covered | none

```agentrun
date: 2026-12-06
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for the glass-3D front door page (FD-1..FD-8)
tool: agent-guard | ok | kill qa-tdd
tool: agent-memory | ok | searched front-door three glass, no prior finding covers it
tool: agent-guard | ok | only-tests --base 8f7a99366435b4a2635ffebd678eaeee427caca7
tool: Bash | ok | npx jest --ci tests/site-front-door.test.ts: 15 failed, 15 total
verdict: red
findings: 2
p0: 0
artifact: tests/site-front-door.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
