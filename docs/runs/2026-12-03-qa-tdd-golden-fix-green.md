# qa-tdd: golden drift fix (PR #102)

Reviewed `git diff origin/main -- src/native/__tests__ docs/design`.

- SEM-15 expectation now `[0, 120, 150, 200, 320]`. It is a hand-written literal, which matches `MOTION.duration` in `src/native/tokensExtra.ts` (`instant 0, fast 120, fade 150, base 200, slow 320`). The literal is the right source and independent of the generator, so it still catches a change.
- Goldens gained only `motion/duration/fade` = 150 (figma-variables.json, semantic-tokens.json). Nothing else changed.
- Mutation check: set `fade` to 151 locally. SEM-10 semantic-tokens.json, SEM-10 figma-variables.json and SEM-15 went red (3 failed, 26 passed). Reverted with git checkout; tree clean.
- No implementation changed.

Runs (`npx jest --ci`): 198 suites, 8927 tests, passed 3 of 3. `npm run typecheck` clean. `npm run lint` clean.

Not run: `node scripts/agent-guard.mjs` kill and only-tests guards (the first guard call was denied by the permission classifier, so no guard line is recorded); `qa-run3` wrapper not used (plain 3 jest runs).

QA-R1 | P2 | SEM-15 test | duration list is a literal, so every new MOTION key needs a manual edit here; acceptable (it is the independent check) | none

```qa
verdict: green
suite: jest | npx jest --ci | 8927/0 8927/0 8927/0
QA-R1 | P2 | src/native/__tests__/semanticGen.test.ts SEM-15 | duration list is a hand-written literal, needs an edit for each new MOTION key | none
```
