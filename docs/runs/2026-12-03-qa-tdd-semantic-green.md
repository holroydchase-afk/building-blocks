# qa-tdd green record: SPEC-SEMANTIC-TOKENS, 2026-12-03

Test bug fixed (mine): semanticFixture.ts pinned `disabled-foreground` to `x.disabledInk`, which cannot reach 3:1 on the darker `disabledFill` (SEM-4). The fixture now derives it with a local `reach` (same rule as tokensExtra): `reach(x.disabledInk, c.ink, [x.disabledFill, c.bg], 3)`. This caused the 40 SEM-5 failures. Also removed the unused SETS import in semanticGen.test.ts. No implementation touched.

Results:
- `npx jest src/native/__tests__/semantic`: 3 suites, 91/91 passed.
- `npm run typecheck`: clean. `npm run lint`: clean.
- Full `npx jest --ci` x3: run1 192 suites 8833/8833, run2 192 suites 8833/8833, run3 192 suites 8833/8833. No flake.

Not done: Figma import (owed to a person with REST access); SEM-18 manual review; the "0 changed bytes against a base commit" check (no base). Guards (only-tests, cost, check-agent-run) not run by me.

```qa
verdict: green
suite: semantic | npx jest src/native/__tests__/semantic | 91/0 91/0 91/0
suite: full | npx jest --ci | 8833/0 8833/0 8833/0
QA-R1 | P2 | SPEC-SEMANTIC-TOKENS | semantic-tokens.json generator name and shape, MOTION_RECIPES shape and Figma naming were unspecified; tests pinned assumptions (now matched by the build) | src/native/__tests__/semanticGen.test.ts
QA-R5 | P2 | semanticFixture.ts | test bug: disabled-foreground expectation was the raw disabledInk, unreachable for SEM-4; fixed with a derived expectation | src/native/__tests__/semanticFixture.ts
QA-R6 | P2 | SEM-18 and Figma | manual SEM-18 review and a real Figma import are not done | none
```
