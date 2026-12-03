# qa-tdd green: theme.semantic (2026-12-03)

Changes (tests only):
- `src/native/__tests__/semantic.test.ts` SEM-17: "theme.ts does not mention semantic" replaced (superseded, accessibility PR merged) by "theme.ts imports semanticFor from './semantic'". The "semantic.ts imports no react/react-native/expo and not theme" assertion and the rest of SEM-17 are kept.
- `src/native/__tests__/themeSemantic.test.tsx`: fixed the react-hooks/immutability lint warning (Probe wrote to a prop object during render). Probe now reports the theme through a callback in `useEffect`; assertions unchanged.

Runs: `npx jest --ci` 3x: 195 suites, 8891 tests passed each time. `npm run typecheck` and `npm run lint` clean. No implementation touched.

Not run: agent-guard (kill, only-tests, cost) and `qa-cycle verify/gate`: not run in this session; no commits made.

```qa
verdict: green
suite: jest | npx jest --ci | 8891/0 8891/0 8891/0
suite: typecheck | npm run typecheck | 1/0
suite: lint | npm run lint | 1/0
```

```agentrun
date: 2026-12-03
agent: qa-tdd
product: building-blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: theme.semantic green 3x, SEM-17 supersede, lint fix
tool: Bash | ok | ran jest --ci 3x, typecheck, lint
tool: agent-guard | failed | guards not run in this session
verdict: green
findings: 0
p0: 0
artifact: src/native/__tests__/themeSemantic.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
