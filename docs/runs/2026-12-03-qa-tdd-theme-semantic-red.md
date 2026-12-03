# qa-tdd red: theme.semantic (2026-12-03)

Test file: `src/native/__tests__/themeSemantic.test.tsx` (TS-1..TS-5). No implementation written, no other tests touched.

Run: `npx jest src/native/__tests__/themeSemantic` -> 17 failed, 17 total, 0 passed.

Red reasons (the right one):
- TS-1 (10 themes x dark x highContrast x os): `buildTheme().semantic` is undefined, so it differs from `semanticFor(os, dark, theme, theme.highContrast)`.
- TS-2, TS-3, TS-4: `useTheme().semantic` / `buildTheme().semantic` is undefined (expected the 43 ROLE_NAMES, Paper light fallback, plain strings, unshared state).
- TS-5: `docs/design/SEMANTIC-TOKENS.md` does not contain `theme.semantic`.

Contract for the engineer: add `semantic: Record<RoleName,string>` to `Theme`, filled in `buildTheme` from `semanticFor(os, dark, theme, highContrast)`; give each call its own object (a fresh copy or frozen); document `theme.semantic` in `docs/design/SEMANTIC-TOKENS.md`.

Not run here: the kill-switch/guard commands (`tools/agent-guard.mjs`) and git start-commit capture were denied by the environment in this session, so they are unrecorded.

```agentrun
date: 2026-12-03
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for theme.semantic (TS-1..TS-5)
tool: Bash | ok | ran jest themeSemantic, 17 red
tool: agent-guard | failed | kill guard command was denied by the environment, not run
verdict: red
findings: 0
p0: 0
artifact: src/native/__tests__/themeSemantic.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
