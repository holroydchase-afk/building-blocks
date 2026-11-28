# qa-tdd run: create-app green 3x and review (claude/create-app)

QA-R1 | P1 | create-app/template/.github/workflows/ci.yml | CI runs `npm ci` and setup-node `cache: npm` but the generated app ships no package-lock.json, so the first CI run fails | tests/create-app/review.test.ts
QA-R2 | P2 | create-app/index.mjs substitute() | chained split/join re-substitutes placeholder text inside a name ("Acme __APP_SLUG__ Notes" becomes "Acme zed Notes") | tests/create-app/review.test.ts
QA-R3 | P2 | create-app/template/HANDOFF.md | status key waiting_on_owner; scripts/check-handoff-status.sh requires waiting_on_chase and warns on every generated app (CA-14 bans the word, so this is a real spec conflict; studio checker should accept waiting_on_owner) | none
QA-R4 | P2 | create-app/index.mjs DEFAULT_BUILDING_BLOCKS_URL | placeholder owner example-org and REPLACE_WITH_COMMIT_SHA make a fresh app's npm install and CI fail until edited; a private repo also needs CI git credentials | none

```agentrun
date: 2026-11-28
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: green 3x and review for create-app
tool: agent-guard | ok | kill
tool: agent-guard | ok | only-tests --base 9c155ed
tool: agent-memory | ok | not run, no past findings checked
verdict: red
findings: 4
p0: 0
artifact: tests/create-app/review.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
