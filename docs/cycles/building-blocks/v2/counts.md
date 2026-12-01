# v2 hard counts: building-blocks (cycle building-blocks-1, step 5)

Measured 2026-12-01 on branch claude/project-thread-51l710, HEAD 2960f12 (measurement began at 84d5120; HEAD moved while I ran because another thread committed docs only, `git diff 84d5120 2960f12 -- src create-app` is empty). Same commands as `v1/counts.md`, run from the repo root. Raw output is in `raw/`. Every line is tagged `observed` (I ran the command in this step); nothing is `viewed` or `inferred` unless marked. `git diff 8b242d8 -- src create-app` is 1005 insertions, 196 deletions in 47 files (v1 was 0), so this is a real change of source, not a re-measure. Kill guard `node scripts/agent-guard.mjs kill qa-tdd` exited 0. Working tree was clean apart from docs under `docs/cycles/`.

Scrubs: no absolute home path appears in any raw file (a grep for the home directory returns nothing; the Storybook temp dir is written as `<tmp>`). One test-fixture line quoted from `src/app-kit/__tests__/errors.test.ts:178` (a Windows drive path) had its drive letter replaced with `<drive>` in `raw/product-words.txt`, with a note at the end of that file. `node scripts/check-private.mjs` prints `clean`.

## Worse than v1 (first)

| Measure | v1 | v2 | Change |
|---|---|---|---|
| `eslint-disable` lines in src + create-app | 23 (13 product, 5 stories, 5 tests) | 25 (14 product, 6 stories, 5 tests) | +2 |
| `kit.tsx` length | 940 lines | 954 lines | +14 |
| Raw `style={{` in product source | 15 (kit 3) | 17 (kit 5) | +2, both in kit.tsx |
| Product-word lines in src (all) | 213 lines in 47 files; photo 175 | 214 lines in 48 files; photo 176 | +1 line, +1 file |
| Storybook output | 9,313,849 bytes, 92 files | 9,331,593 bytes, 97 files | +17,744 bytes, +5 files |
| Largest Storybook chunk | 1,573.64 kB (453.36 gzip) | 1,580.23 kB (455.36 gzip) | +6.59 kB; Vite 500 kB warning still present |
| Storybook build wall time | 14.0 s (Vite 12.2 s) | 15.3 s (Vite 13.25 s) | +1.3 s |
| `npm pack --dry-run` | 807 files, 1.1 MB packed, 3.7 MB unpacked | 856 files, 1.1 MB packed, 4.0 MB unpacked | +49 files, +0.3 MB unpacked (docs/ entries 231 to 269, +38) |
| Typecheck wall time | 7.4 s | 7.8 s | +0.4 s (noise) |
| Lint wall time | 12.1 s | 12.3 s | +0.2 s (noise) |
| First jest attempt | n/a | failed 1 test in all 3 runs, see QA-R1 | see below |

## Side by side, every measure

| Measure | v1 | v2 | Verdict |
|---|---|---|---|
| Jest `--ci` runs 1/2/3 (final set) | 7510 pass / 0 fail, 175 of 175 suites, x3 | 8516 pass / 0 fail, 179 of 179 suites, x3 | better (+1006 tests, +4 suites), 0 flaky |
| Jest wall time | 52.0, 35.6, 34.2 s | 33.6, 32.3, 35.4 s (jest "Time" 32.8, 31.5, 34.5) | same |
| `npm run test:scripts` | not run | 86 pass, 0 fail, 3.9 s | new |
| Typecheck | exit 0, 0 errors | exit 0, 0 errors | same |
| Lint | exit 0, 0 errors, 0 warnings | exit 0, 0 errors, 0 warnings | same |
| `eslint-disable` | 23 | 25 | worse |
| Files over 400 lines | 8 (3 source: kit 940, queue 599, cleanVideo 451; 5 tests) | 8 (3 source: kit 954, queue 599, cleanVideo 451; 5 tests, one is `fakeRunner.test.ts` 703 and `kitGaps2.test.tsx` 465) | same count, kit grew |
| Raw `style={{` product source | 15 | 17 | worse |
| `Pressable` in product source | kit 29 mentions / 14 elements; components 62 / 22; chat 0 | kit 29 / 14; components 61 / 22; chat 0 | same (components -1 mention) |
| Stories | 57 story files | 62 story files (60 units each have a file named for them, plus Tiles and Chat) | better |
| Units with own story file | 53 of 60 (7 had none: AddCard, AddTile, AvatarTile, DateStamp, MenuLine, create-app, tokens-themes) | 60 of 60 docs units | better |
| Docs pages (`docs/components/*.md`) | 60 | 60 | same |
| a11y presence, components dir (own source) | 25 of 30 have a match; none in Divider, KeyboardAvoidingForm, PasswordField, PullToRefresh, Skeleton | same 25 of 30; same 5 files | same |
| a11y presence, kit.tsx units | 0 matches for Row, Stack, Card, GroupedSection, Screen, Loading, Mosaic, MenuLine | 0 for Row, Stack, Card, GroupedSection, Screen, Loading, Mosaic, MenuLine (plus helper exports SystemIcon, NoticeBox, boxButtonStyle, useWebFocusRing, noWebOutline) | same |
| Units whose tests name them with no contrast call | 6 (Accordion, KeyboardAvoidingForm, PasswordField, PullToRefresh, Skeleton, Textarea) | 0 | better |
| Units whose tests name them with no target reference | 3 (Progress, Spinner, StickySectionList) | 0 | better |
| Units not named in any test | 0 | 0 | same |
| Test helpers: `expectTargets` / `expectLabelled` / `expectScalable` (files) | 26 / 28 / 32 | 27 / 28 / 32 | better (+1) |
| Target sizes: `MIN_TARGET` (48) | tokens 178; kit 19 refs; chat/Composer 2 | defined tokens.ts:185 = 48; refs only in tokens.ts (3), theme.ts (3), index.ts (1); kit 0, Composer 0 | changed |
| Target sizes: `minTarget` | components 22 files plus theme | 25 files: components 22, kit.tsx 33, chat/Composer 2; theme sets `minTarget = easyView ? MIN_TARGET : BASE_TARGET` (theme.ts:70), BASE_TARGET = 44 | changed: one token follows the preset, matching the CLAUDE.md two-tier rule |
| Other hard-coded sizes | headerBar 44 (kit:892), stamp minWidth 44 (925), Avatar md 44; Easy view `60` at 4 sites | stamp `minWidth: 44` (kit:939) remains; headerBar uses `minTarget`; Easy view `60` at 1 site (kit:426, `disc`); Avatar `md: 44` not matched by the same regex | better |
| `allowFontScaling={false}` in src | 2 (DateStamp STAMP_MARK, kit:458,459); create-app 0 | 2 (kit:463,464); create-app 0 | same |
| Product words in src (case-insensitive hearth/family/grandparent/photo) | 213 lines, 47 files: hearth 14, family 74, grandparent 8, photo 175 | 214 lines, 48 files: hearth 14, family 74, grandparent 8, photo 176 | worse by 1 (all in `__tests__`) |
| Product words, excluding `__tests__` | 27 lines (family 8, photo 23) | 27 lines (family 8, photo 23) | same |
| Product words in create-app | 0 | 0 | same |
| Storybook build | success, 14.0 s, 9,313,849 B, 92 files | success, 15.3 s, 9,331,593 B, 97 files | worse (small) |
| CI | 8 workflow files, 9 job ids: checks, eslint, smoke, secrets, audit, analyze, handoff, agents, automerge | same 8 files, same 9 job ids; `ci` steps: npm ci, check-private, typecheck, lint, npm test, build-storybook, expo export | same |
| `npm pack --dry-run` | 807 files | 856 files | worse |

## Commands (exact, from the repo root)

```
git diff 8b242d8 -- src create-app | wc -l
npx jest --ci                                                       # x3, bash `time` (no /usr/bin/time here)
npm run typecheck
npm run lint
npm run test:scripts
rg -c "eslint-disable" src create-app ; rg "eslint-disable" src create-app | wc -l
find src create-app -type f \( -name "*.ts" -o -name "*.tsx" -o -name "*.js" -o -name "*.mjs" -o -name "*.mts" \) -not -path "*/node_modules/*" | xargs wc -l | awk '$1>400 && $2!="total"'
rg -c 'style=\{\{' src create-app --glob '!**/__tests__/**' --glob '!**/stories/**'
rg -c 'Pressable' src create-app --glob '!**/__tests__/**' --glob '!**/stories/**'
rg -n "MIN_TARGET" src create-app --glob '!**/__tests__/**' ; rg -c "minTarget" src create-app --glob '!**/__tests__/**'
rg -n 'allowFontScaling=\{false\}' src create-app
rg -n -i 'hearth|family|grandparent|photo' src                      # and again with --glob '!**/__tests__/**'
STORYBOOK_DISABLE_TELEMETRY=1 npx storybook build -o <tmp> ; du -sb <tmp>
npm pack --dry-run
rg -n "^name:|^  [a-z0-9_-]+:$" .github/workflows/*.yml
```

Where v1 did not print its loop, I rebuilt it: per-unit story, docs, a11y and test tables use the 60 names in `docs/components/*.md` with `find -name "<Name>.stories.tsx"`, `rg -l "<Name\b"` and `rg -l "\bName\b"` in `__tests__` (same greps as v1's printed column headers). Those loops are my reconstruction, so small differences from v1's tables are possible; the headline per-unit gaps (7 and 6 and 3 in v1, 0 in v2) come out of that same reconstruction, so they are a name-mention lead, not proof. The "other hard-coded sizes" row uses one regex over src.

## Raw files

`raw/`: jest-run1..3 (final, all green), jest-attempt1-run1..3 (first set, 1 failure each, kept on purpose), typecheck, lint, test-scripts, tree, eslint-disable, files-over-400, style-pressable, per-dir-counts, targets, font-scaling, product-words, product-words-nontest, helper-usage, per-unit-coverage, per-unit-tests, components-a11y, kit-a11y-per-component, stories-docs, storybook-build, storybook-size, ci-jobs, ci-steps, npm-pack.

## Findings (not fixed)

QA-R1 | P2 | tests/create-app/repo.test.ts CA-16 | `check-private.mjs` runs inside jest, so a doc file under `docs/cycles/` that quotes a src test fixture (a Windows drive path) failed CA-16 in all 3 runs of my first attempt (`raw/jest-attempt1-run1..3.txt`: 1 failed, 8515 passed). It passed 3x after the scrub. A cycle's own raw evidence can turn the suite red, and the failure message does not name the offending file | tests/create-app/repo.test.ts
QA-R2 | P2 | src/native/kit.tsx | still the largest source file (954 lines, 30 units) and grew 14 lines | none
QA-R3 | P2 | src (eslint-disable) | 25 disables, 2 more than v1 (one product, one story) | none
QA-R4 | P2 | src/native/kit.tsx:939 | `stamp` still hard-codes `minWidth: 44` rather than the `minTarget` token | none
QA-R5 | P2 | package contents | `npm pack` now ships 856 files, 49 more than v1, 38 of them under `docs/`, so docs and agent logs go to npm consumers | none
QA-R6 | P2 | src (product words) | rubric "no product words": 27 non-test lines unchanged and 1 more test line mention (all inspected in v1 as generic names); the rule is met only if those are accepted | none

Not run: a phone, VoiceOver, TalkBack, a browser view of Storybook, `check-findings`, blind pairwise, `qa-cycle verify` and `gate` (no commit made, as asked). `agent-guard only-tests` not run for the same reason (nothing committed by me; my changes are untracked files under `docs/cycles/building-blocks/v2/`).
