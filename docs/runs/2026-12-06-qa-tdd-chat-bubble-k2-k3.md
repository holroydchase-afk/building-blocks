# qa-tdd run: chat bubble K2 and K3 (2026-12-06)

Branch claude/chat-bubble-k2-k3, start commit 7563347. Not committed (caller's instruction).

- Lint fix: react-hooks warning at bubble-composer.test.tsx:18. The module variable reassigned inside `Grab` is gone. `Grab` now hands the theme to an `onTheme` callback and the test file keeps it in a holder object. No assertion was changed or weakened.
- K2 (user bubble 1 px c.line edge, no accent): CS-20..CS-23 pass in all 4 theme sets (light, dark, light HC, dark HC). The tests were red before the engineer's fix.
- K3 (composer growth): contract tests CS-26 and later pass on main (multiline, minHeight = 44 target, maxHeight = 6 body lines, no fixed height). Real-browser growth check is STILL OWED: jest only checks style props, not that the box really grows while typing. Nobody has opened a browser, so I did not verify that.
- Results: `npx jest src/chat` 3x: 19/19 suites, 430/430 tests each run. `npx tsc --noEmit` clean. `npx eslint src/chat` clean (0 errors, 0 warnings). `npx jest --ci` once: 242 suites passed, 10983 passed, 1 todo.

```agentrun
date: 2026-12-06
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: lint fix and 3x green for chat bubble K2 and K3
tool: agent-guard | ok | kill qa-tdd, not tripped
tool: agent-memory | ok | checked react-hooks globals test
verdict: green
findings: 1
p0: 0
artifact: src/chat/__tests__/bubble-composer.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```

QA-R1 | P2 | K3 composer growth | no real-browser check that the input grows to 6 lines; jest checks style props only | none
