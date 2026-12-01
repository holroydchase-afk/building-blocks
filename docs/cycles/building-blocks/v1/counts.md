# v1 hard counts: building-blocks (cycle building-blocks-1, step 2)

Measured 2026-12-01 on branch claude/project-thread-51l710, HEAD 324d763. `git diff 8b242d8 -- src create-app` is empty (checked, 0 lines), so src and create-app equal v1 (origin/main 8b242d8). Raw output for each line is in `raw/`. Every line is tagged `observed` (I ran the command in this step). Nothing here is `viewed` or `inferred`. Kill guard `node scripts/agent-guard.mjs kill qa-tdd` exited 0.

Not part of v1: the working tree also has uncommitted edits I did not make (`.storybook/main.ts`, `scripts/component-capture.mjs`, `scripts/tests/component-capture.test.mjs`, untracked `.storybook/expo-symbols-web.tsx`). They are outside src and create-app. The Storybook build below used the working-tree `.storybook/main.ts`, so the storybook numbers carry that caveat.

## Headline counts

| Measure | Value | Tag | Raw |
|---|---|---|---|
| Jest (`npx jest --ci`), run 1 / 2 / 3 | 7510 passed / 0 failed, 175 of 175 suites, all 3 runs | observed | raw/jest-run1..3.txt |
| Jest flaky runs | 0 of 3 (runs identical) | observed | same |
| Jest wall time | 52.0 s, 35.6 s, 34.2 s | observed | same |
| `npm run test:scripts` | excluded as asked, not run | n/a | |
| Typecheck (`npm run typecheck`) | exit 0, 0 errors, 7.4 s | observed | raw/typecheck.txt |
| Lint (`npm run lint`) | exit 0, 0 errors, 0 warnings, 12.1 s | observed | raw/lint.txt |
| `eslint-disable` lines in src + create-app | 23 total: 13 product source, 5 stories, 5 tests; create-app 0 | observed | raw/eslint-disable.txt |
| Files over 400 lines (src + create-app) | 8 total: 3 source (kit.tsx 940, queue.ts 599, cleanVideo.ts 451), 5 tests | observed | raw/files-over-400.txt |
| Raw `style={{` in product source (no tests/stories) | 15: kit.tsx 3, components/ 11 (of which _internal 1), chat 1, create-app 0, app-kit 0 | observed | raw/style-pressable.txt, raw/per-dir-counts.txt |
| `Pressable` in product source | kit.tsx 29 mentions / 14 `<Pressable` elements; components/ 62 / 22 (of which _internal 5 / 2); chat 0 | observed | raw/per-dir-counts.txt |
| Units with a story file named for them | 53 of 60 components; chat has `Chat.stories.tsx`; 57 story files in all | observed | raw/per-unit-coverage.txt |
| Units with a docs page (`docs/components/<Name>.md`) | 60 of 60 components (chat, create-app, tokens-themes: no page in that folder) | observed | same |
| Components with accessibilityLabel/role/accessible in own source | see "Accessibility in source" below | observed | raw/components-a11y.txt, raw/kit-a11y-per-component.txt |
| Target size: `MIN_TARGET` (48) vs `minTarget` (44) | `MIN_TARGET`: kit.tsx 19 refs + chat/Composer.tsx 2, defined = 48 in tokens.ts:178. `minTarget`/BASE_TARGET (44): 22 files in components/ plus theme.ts | observed | raw/targets.txt |
| Other hardcoded sizes | kit.tsx `headerBar minHeight: 44` (line 892), `stamp minWidth: 44` (925), Avatar `md: 44` (Avatar.tsx:11); kit Easy view `60` literals at 4 sites | observed | raw/targets.txt |
| `allowFontScaling={false}` in src | 2, both DateStamp STAMP_MARK texts (kit.tsx:458, 459); create-app 0 | observed | raw/font-scaling.txt |
| Product words in src (`hearth|family|grandparent|photo`, case-insensitive) | 213 lines in 47 files: hearth 14, family 74, grandparent 8, photo 175 occurrences. Excluding `__tests__`: 27 lines (hearth 0, grandparent 0, family 8, photo 23) | observed | raw/product-words.txt, raw/product-words-nontest.txt |
| Product words in create-app | 0 | observed | raw/product-words.txt |
| Storybook build (`storybook build`) | success, 14.0 s wall (Vite 12.2 s); output 9,313,849 bytes (9.2 MB), 92 files; largest chunk iframe 1,573.64 kB (453 kB gzip), Vite chunk-over-500 kB warning | observed | raw/storybook-build.txt, raw/storybook-size.txt |
| CI workflows | 8 files, 9 job ids (see below) | observed | raw/ci-jobs.txt, raw/ci-steps.txt |
| `npm pack --dry-run` | 807 files, 1.1 MB packed, 3.7 MB unpacked, v0.2.0 | observed | raw/npm-pack.txt |

## Commands (exact, as run from the repo root)

```
git diff 8b242d8 -- src create-app | wc -l                          # 0
npx jest --ci                                                       # x3
npm run typecheck
npm run lint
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
The files-over-400 header in `raw/files-over-400.txt` omits `-o -name "*.mts"` from its printed text; the command that ran included it (no .mts file in src/create-app, so the result is the same). Per-unit loops (coverage, tests) are the shell loops printed at the head of each `raw/per-unit-*.txt` file's columns; they use `rg -l "<Name\b"` and `rg -c` only.

## Units with no story of their own

Caller listed 8. Observed: 7 units have no story file named for them, and chat is not one of them (`src/chat/stories/Chat.stories.tsx` exists, title `Chat/ChatScreen`).

| Unit | Own story file | Rendered in another story (observed by `rg -l "<Name\b"`) |
|---|---|---|
| AddCard | none | Tiles.stories.tsx |
| AddTile | none | Tiles.stories.tsx |
| AvatarTile | none | Tiles.stories.tsx (it is the story's `component`) |
| DateStamp | none | Tiles.stories.tsx |
| MenuLine | none | MenuRow.stories.tsx, ListRow.stories.tsx |
| create-app | none (not a component) | none |
| tokens-themes | none (not a component) | none |

So the five kit units all appear in a story but share one; none is wholly uncovered. Toast has its own story but the grep `<Toast` finds 0 uses because the story renders `ToastProvider` (the story's `component`); counted as covered. If the caller's 8 comes from another list (for example chat counted), that list does not match this grep.

## Accessibility in source (per component; counts are lines matching `accessibilityLabel|accessibilityRole|role=|accessible=`)

Components dir (30 files), 0 matches: Divider, KeyboardAvoidingForm, PasswordField, PullToRefresh, Skeleton. Of those, Divider, Skeleton and KeyboardAvoidingForm are not tappable; PasswordField likely delegates to Field and PullToRefresh to RN RefreshControl (that reading is `inferred`, not counted). 25 of 30 have 1 or more.
Kit (kit.tsx, 30 units): 0 matches for Row, Stack, Card, GroupedSection, Screen, Loading, Mosaic, MenuLine (MenuLine is a tappable row; it likely passes through to MenuRow/ListRow, `inferred`). Others 1 to 3. Full list in `raw/kit-a11y-per-component.txt` (the awk splits on `export function/const` so helper exports such as SystemIcon and NoticeBox appear too).
This is a presence grep, not proof that every tappable control has both a label and a visible word.

## Contrast and target tests

- Shared helpers exist in `src/native/__tests__/modes.tsx`: `expectTargets` (used in 26 test files), `expectLabelled` (28), `expectScalable` (32) (raw/helper-usage.txt). Contrast is checked globally in `parityPalettes.test.ts` and in per-component files that call `contrast(` (13 test files list it).
- Per component (name mention in a test file, then contrast call / target reference in those files; raw/per-unit-tests.txt): every one of the 60 components is mentioned in at least 1 test file. No contrast call in a test file naming: Accordion, KeyboardAvoidingForm, PasswordField, PullToRefresh, Skeleton, Textarea. No target reference in a test file naming: Progress, Spinner, StickySectionList. This is a name-mention grep (a file naming a component may test something else), so treat the gaps as leads, not findings.

## CI job names (.github/workflows)

ci: `checks` (steps: npm ci, check-private, typecheck, lint, npm test [jest plus test:scripts], build-storybook, `expo export --platform ios`). lint: `eslint`. smoke-create-app: `smoke`. security: `secrets`, `audit`. codeql: `analyze`. handoff-check: `handoff`. agents-check: `agents`. dependabot-automerge: `automerge`. No workflow runs `check-findings` over docs/cycles (matches Gap 3 in the cycle doc; `rg` of the workflows for that name was not run, so this is stated from the job list only).

## Findings from the counts (for the staff PM, not fixed)

QA-R1 | P2 | src/native/kit.tsx, src/chat/Composer.tsx | two target regimes confirmed in code: 48 (`MIN_TARGET`, 21 refs) vs 44 (`minTarget`, 22 component files); rubric line 1 reads 44 | none yet
QA-R2 | P2 | src/native/kit.tsx:892, 925 | literal `44` for headerBar and stamp instead of a token | none yet
QA-R3 | P2 | src/native, 6 components | no contrast call in tests that name Accordion, KeyboardAvoidingForm, PasswordField, PullToRefresh, Skeleton, Textarea; 3 have no target reference in tests (Progress, Spinner, StickySectionList) (name-mention grep, lead only) | none yet
QA-R4 | P2 | src/native/kit.tsx 940 lines | one file holds 30 units and is the only product source file over 400 lines besides queue.ts (599) and cleanVideo.ts (451) | none yet
QA-R5 | P2 | src + tests | 27 non-test lines match product words; all inspected are generic token or API names (`RADIUS.photo`, `c.photo`, `photoShadow`, EXIF scrub strings, font `family`), none is a product name; the rubric line 5 "no product words" is only met if those are accepted | none yet
QA-R6 | P2 | cycle premise | the "8 units with no story" is 7 observed (chat has a story) | none

Not run: `npm run test:scripts`, a phone, VoiceOver, TalkBack, a browser view of Storybook, `check-findings`, blind pairwise.
