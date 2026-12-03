# qa-tdd red record: SPEC-SEMANTIC-TOKENS (SEM-1 to SEM-17, SEM-19), 2026-12-03

Nothing committed. No implementation written. Existing files untouched (theme.ts, kit.tsx, tokens.ts, tokensExtra.ts, index.ts, existing tests).

## Files (new, all under src/native/__tests__/)
- `semanticFixture.ts`: not a test. The 43 role names, the 40 sets, the spec's default mapping resolved independently over `paletteFor` and `paletteExtrasFor`, and the CONTRACT comment (names the spec left open are marked ASSUMED).
- `semantic.test.ts`: SEM-1 to SEM-6, SEM-17.
- `semanticGen.test.ts`: SEM-7 to SEM-16 (CSS, JSON and Figma generators, goldens, motion recipes). Goldens `docs/design/semantic.css`, `semantic-tokens.json`, `figma-variables.json` are written with `UPDATE_TOKENS=1 npx jest semantic` only after the tests above them are green.
- `semanticDocs.test.ts`: SEM-5 docs role table, SEM-19 wording. SEM-18 is manual (below).

## Red result: `npx jest src/native/__tests__/semantic`
3 suites failed, 91 tests: 84 failed, 7 passed.
- 75 fail with `TypeError: ... is not a function` for `semanticFor` (51), `figmaVariables` (12), `semanticCss` (8), `semanticTokens` (3), `cssEasing` (1): the exports from semantic.ts and tokensExtra.ts do not exist yet. This is the expected reason.
- 9 fail because a file or export is absent: SEM-17 semantic.ts missing (2), SEM-16 `MOTION_RECIPES` undefined (2), SEM-5 and SEM-19 docs (SEMANTIC-TOKENS.md, FIGMA.md missing; the claims phrase count is 0 not 1) (5).
- No failure is a typo or a harness error. Describe-level generator calls sit in `beforeAll`, so each test reports on its own.

## The 7 that pass now (regression guards, not red, by design)
SEM-1 fixture has 43 roles and 40 sets; SEM-7 tokens.json and themes.css unchanged and free of semantic names; SEM-14 all 256 bytes round-trip (pure arithmetic); SEM-17 theme.ts does not mention semantic, package.json has the same 5 dependencies, no product words; SEM-19 "works in Figma" count is 0. They only stay green if the build does not break them.

## Manual: SEM-18
Reviewer opens docs/design/SEMANTIC-TOKENS.md and FIGMA.md. Expected: every shadcn name mapped or marked different (accent, destructive-soft), and the line "not imported into a real Figma file" present. (The automated check for that FIGMA.md line is in semanticDocs.test.ts.)

## Spec gaps and assumptions (the engineer or staff-pm must confirm)
1. Generator name for semantic-tokens.json is not given: tests assume `semanticTokens()`.
2. Shape of semantic-tokens.json: tests only require `roles` keyed by the 10 themes with 40 full 43-role maps beneath, plus `motion.duration`, `motion.recipes`, `space`, `radius`, `target.min/base`, `z`, `state`.
3. `MOTION_RECIPES[k]` shape assumed `{ duration, easing, properties: string[] }`.
4. Figma naming assumed: theme collection named by theme name, `Foundation`; variable id `bb:<collectionName>:<variableName>`; Foundation names `space/<k>`, `motion/duration/<k>`, `motion/easing/<k>`, `z/<k>`, `state/<k>`; mode ids unconstrained beyond unique and referenced.
5. SEM-2 says "the three -text roles"; `success-text` is tested as a fourth (it is a role with -text). Drop it from the test if staff-pm means three.
6. SEM-5 pins the spec's DEFAULT mapping. If SEM-2 to SEM-4 force a derived role (spec: "the tests decide"), that role's expectation in `semanticFixture.ts` changes by agreement. The doc-table test assumes one row per role starting `| \`role\``, containing the Paper light and Paper dark values.
7. SEM-19 scope is README.md plus docs/design/*.md only, because the spec itself quotes both phrases.
8. Untestable here: "0 changed bytes" for tokens.json, themes.css and tests/fixtures against the base commit (no base given; covered only by the unchanged-generator check plus the existing parityGoldens); "theme.ts unchanged" is checked as a proxy (it has no mention of semantic); "no new dependency" pins the 5 current ones. Figma import is unverifiable by anyone here (owed step).
9. Guard note: `node tools/agent-guard.mjs kill qa-tdd` was blocked by the permission classifier, so I checked `.claude/*.off` directly (none exist). Not run: only-tests guard, cost guard, check-agent-run (caller to run).
10. Environment: `node_modules` did not exist; I ran `npm ci --ignore-scripts` (untracked, gitignored) to be able to run jest.
