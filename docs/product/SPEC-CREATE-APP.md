# SPEC-CREATE-APP: the `create-app` generator

Source: pm-tools `PLAN-STANDARD-STACK.md` SS-1..SS-7 (the standard-stack done test) was not in the sandbox, so the criteria below follow the list in Chase's ask: public entries only, Expo, TS strict, ESLint strict plus Prettier, CI with typecheck, lint, tests 3x, gitleaks, CodeQL, audit, SHA-pinned actions and expo-doctor, README, HANDOFF, no product words. Re-check against SS-1..SS-7 when the file is reachable.

Goal fit: serves the Chase Nov 26 rule that other products and pipelines pull from this library, and MVP-o-matic's `create-app` hook (SPEC-NATIVE-LAYER, out of scope there).
Call: build (a 150-line Node copier plus a template folder). Skip `npx create-expo-app` and publishing to npm: the template must carry the studio stack, and the package is private.

Job: one command copies a standard-stack Expo app into an empty folder, names it, and leaves it passing its own typecheck, lint and tests, importing building blocks only through `/native`, `/platform` and `/app-kit`.
Done when: every CA criterion below has a passing jest test in this repo, suite green 3x, strict lint and typecheck clean, and one generated app (default and `--supabase`) has been installed and run through its own `typecheck`, `lint`, `test` once by hand (CA-15, manual), and README, docs and changelog are updated for create-app (README section, docs/product index, NOTICE, HANDOFF.md).
Rollback: nothing deploys; revert the merge commit. Stale on merge: HANDOFF.md, README (add a create-app section), `docs/product/` index lines, NOTICE (template copyright), and SPEC-NATIVE-LAYER's "out of scope" mention of create-app.
lint-ok: SL-6 the generator has no sign-in or owner-only behavior; the Supabase stub only adds an RLS-test folder, and CA-13 asserts no keys are emitted.
Stop rule: no product words, no UI beyond one sample screen, no Expo Router, no `/chat`, no npm publish, no runtime dependency in `create-app/index.mjs` (Node built-ins only). If a template file needs a decision not in this spec, pick the simplest option and log it in HANDOFF.md.

## Shape

- `create-app/index.mjs`: `node create-app/index.mjs <target-dir> --name "Display Name" [--slug my-app] [--bundle-id com.example.myapp] [--supabase]`. Exports `createApp(opts)` so jest calls it without a subprocess.
- `create-app/template/`: the files copied. Placeholders `__APP_NAME__`, `__APP_SLUG__`, `__BUNDLE_ID__`. Optional Supabase files live in `create-app/template-supabase/` and are copied only with the flag.
- Generated app: `App.tsx` wrapped in `ThemeProvider`, `IconProvider` and `ErrorBoundary`; `src/screens/HomeScreen.tsx` using `Screen`, `Button`, `Card`; `src/env.ts` typed env parse; `__tests__/` with a jest-expo test; `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `.github/workflows/ci.yml`, `README.md`, `HANDOFF.md`, `CLAUDE.md`.

## Acceptance criteria

- CA-1 `createApp({ target, name: "Sample Notes" })` into a missing or empty temp dir creates `package.json`, `App.tsx`, `app.json`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `.github/workflows/ci.yml`, `README.md`, `HANDOFF.md`, `CLAUDE.md`, `src/env.ts`, `src/screens/HomeScreen.tsx` and one `*.test.tsx`; returns the list of written paths.
- CA-2 Substitution: with name "Sample Notes", slug default `sample-notes`, bundle id default `com.example.samplenotes`, then `package.json` name is `sample-notes`, `app.json` has `name` "Sample Notes", `slug` `sample-notes`, `ios.bundleIdentifier` and `android.package` `com.example.samplenotes`, and no file contains `__APP_NAME__`, `__APP_SLUG__` or `__BUNDLE_ID__`.
- CA-3 Bad input is rejected before anything is written: empty name, slug not matching `^[a-z][a-z0-9-]*$` (for example `Bad Slug`), bundle id not matching reverse-DNS (for example `notvalid`) each throw an error naming the field, and the target dir does not exist afterwards.
- CA-4 Refuses to overwrite: a target dir that already holds any file throws, leaves every existing file byte-identical and writes nothing; a path that is an existing file throws; running twice into the same target fails the second time. An empty existing dir is accepted.
- CA-5 Generated `tsconfig.json` extends `expo/tsconfig.base` and sets `strict: true` and `noUncheckedIndexedAccess: true`; no `any` escape (`skipLibCheck` allowed, `strict: false` not).
- CA-6 Generated `eslint.config.mjs` is flat config using `typescript-eslint` and `eslint-plugin-react-hooks`, sets every rule to `error` (no warn-by-default switch), and `package.json` has `lint` = `eslint .`, `format` = `prettier --check .`, `typecheck`, `test`, plus `.prettierrc` and `prettier` as a devDependency.
- CA-7 Generated `ci.yml` runs on pull_request and push to main, and contains steps for typecheck, lint, `format`, tests run 3 times, `gitleaks`, a CodeQL analyze job, `npm audit`, and `expo-doctor`.
- CA-8 Every `uses:` in generated workflows is pinned to a 40-hex commit SHA (a trailing `# vX.Y.Z` comment is allowed); no `@v4`-style or branch refs. `permissions:` is set at workflow level, default `contents: read`.
- CA-9 Public entries only: every `import ... from '@holroyd/building-blocks...'` in generated `.ts`/`.tsx` is exactly `/native`, `/platform` or `/app-kit` (a regex over all generated sources finds no deep path such as `/native/kit` or `src/`), and `package.json` depends on `@holroyd/building-blocks` and no copy of its source.
- CA-10 Wiring: generated `App.tsx` renders `ThemeProvider` then `IconProvider` then `ErrorBoundary` around the home screen (outermost to innermost, asserted by a render test run inside the template's own test), and `HomeScreen` imports `Screen`, `Button` and `Card` from `/native`.
- CA-11 Typed env: `parseEnv({})` returns defaults without throwing; `parseEnv({ EXPO_PUBLIC_API_URL: 'not a url' })` throws an error naming `EXPO_PUBLIC_API_URL`; unknown keys are ignored; the result is typed with no `any`. No file in the app reads `process.env` outside `src/env.ts`.
- CA-12 Versions: generated `package.json` pins `expo` `~58.0.x`, `react-native` `0.88.0`, `react` `19.3.0`, `typescript` `~6.0.x`, matching this repo's `package.json` (a test compares the two so the template cannot drift), and `engines.node` is `>=22.12`.
- CA-13 `--supabase` adds `src/supabase.ts` (client built from `parseEnv`, no hard-coded URL or key), `supabase/tests/rls/README.md` stub that says every table needs an RLS test before merge, adds `@supabase/supabase-js` to dependencies and two optional env keys to `src/env.ts`; without the flag none of these exist and `@supabase/supabase-js` is absent. No key or project ref appears in either output.
- CA-14 No product words and no personal data: a grep over `create-app/` and every file of both generated variants finds none of "hearth", "grandparent", "postcard", "family", "circle", "crew", "charlie", "chase" (the MIT header's copyright line excepted), and `scripts/check-private.mjs` passes on the generated tree.
- CA-15 (manual) README "How it's built" is true: it lists exactly the generated stack (Expo, TS strict, ESLint strict, Prettier, jest-expo, CI checks above, building-blocks entries), every command it names exists in `package.json` scripts, and one generated app per variant installs and passes its own `typecheck`, `lint` and `test`. HANDOFF.md is generated with the status block (stage, goal, milestone, now, next, waiting_on_chase, blockers) and CLAUDE.md points to HANDOFF.md and the studio-agents standard without copying it.
- CA-16 `create-app/index.mjs` imports only `node:` built-ins; invoked from the CLI with `--help` it prints usage and exits 0; with a missing target or name it prints usage and exits 1; a successful run prints the written paths and the next three commands (`cd`, `npm install`, `npm test`) and never a path outside the target.

## Edge cases the tests must cover

Name with quotes or `&` in JSON (CA-2 uses "Sample & Notes" once and the generated `app.json` still parses); name with a leading digit (slug falls back to a validation error, CA-3); target given with a trailing slash; target that is a symlink to a non-empty dir (CA-4); a second `createApp` with the flag after one without (CA-4 refuses); Windows-style path separators in the output list are normalized to `/`.

## Out of scope

`/chat`, Expo Router, UI beyond the one sample screen, publishing to npm or `npx`, auth screens, any product words, a CLI prompt flow, updating generated apps after the fact.

```spec
verdict: ready
bet: A studio pipeline can start a new app with one command and get a standard-stack project that is green on its own CI; it worked when a generated app passes typecheck, lint and tests untouched and a reviewer finds no product words or deep imports
step: M1.1 | Failing jest tests for CA-1..CA-14 and CA-16 against a stub createApp | all red for the right reason | 1 session
step: M1.2 | createApp copier and validation (CA-1..CA-4, CA-16) | CA-1..CA-4 and CA-16 green | 1 session
step: M1.3 | Template files: tsconfig, eslint, prettier, App, sample screen, env, jest test (CA-5, CA-6, CA-9..CA-12) | those criteria green | 1 session
step: M1.4 | CI workflow with SHA-pinned actions and the Supabase flag (CA-7, CA-8, CA-13) | CA-7, CA-8, CA-13 green | 1 session
step: M1.5 | README, HANDOFF, CLAUDE.md templates, no-product-words sweep, one real install of each variant (CA-14, CA-15) | suite green 3x and CA-15 checked by hand | 1 session
criterion: CA-1 | auto | Given an empty temp dir and name "Sample Notes", then createApp writes package.json, App.tsx, app.json, tsconfig.json, eslint.config.mjs, .prettierrc, ci.yml, README.md, HANDOFF.md, CLAUDE.md, src/env.ts, src/screens/HomeScreen.tsx and one test file
criterion: CA-2 | auto | Given name "Sample Notes" and no slug or bundle id, then slug is "sample-notes", bundle id is "com.example.samplenotes" in app.json and no __APP_ placeholder remains in any file
criterion: CA-3 | auto | Given slug "Bad Slug" or bundle id "notvalid" or an empty name, then createApp throws naming the field and the target dir does not exist
criterion: CA-4 | auto | Given a target dir holding one file "keep.txt", then createApp throws, "keep.txt" is byte-identical and the dir lists 1 entry
criterion: CA-5 | auto | Given a generated tsconfig.json, then it extends "expo/tsconfig.base" with strict true and noUncheckedIndexedAccess true
criterion: CA-6 | auto | Given a generated eslint.config.mjs and package.json, then no rule is "warn", scripts lint is "eslint ." and format is "prettier --check ."
criterion: CA-7 | auto | Given a generated ci.yml, then it has typecheck, lint, format, tests run 3 times, gitleaks, CodeQL, npm audit and expo-doctor steps
criterion: CA-8 | auto | Given every uses: line in generated workflows, then each ends in a 40-hex SHA and permissions defaults to contents read
criterion: CA-9 | auto | Given all generated .ts and .tsx sources, then every building-blocks import path is exactly "/native", "/platform" or "/app-kit" and deep-path matches are 0
criterion: CA-10 | auto | Given the generated App rendered in its own test, then the nesting order is "ThemeProvider", "IconProvider", "ErrorBoundary" and 1 Button is shown
criterion: CA-11 | auto | Given parseEnv with EXPO_PUBLIC_API_URL "not a url", then it throws naming "EXPO_PUBLIC_API_URL", and parseEnv({}) returns defaults
criterion: CA-12 | auto | Given the generated package.json, then expo, react-native, react and typescript versions equal this repo's package.json and engines.node is ">=22.12"
criterion: CA-13 | auto | Given the --supabase flag, then 2 files exist ("src/supabase.ts", "supabase/tests/rls/README.md") and supabase-js is a dependency; without it 0 exist
criterion: CA-14 | auto | Given create-app/ and both generated trees, then a grep for hearth, grandparent, postcard, family, circle, crew finds 0 matches and check-private passes
criterion: CA-15 | manual | Given one default and one --supabase app installed from a temp dir, then typecheck, lint and test each exit 0 and every command in the README exists in package.json scripts
criterion: CA-16 | auto | Given create-app/index.mjs, then it imports only node: modules, --help exits 0, a missing name exits 1 and success prints "npm install"
cut: npx and npm publishing | private package, one-command copy is enough to prove the bet
cut: Expo Router and extra screens | one sample screen proves the wiring; more is product work
cut: Interactive prompts | flags are testable, prompts are not
cut: Updating generated apps later | a second product need; not on the critical path
risk: Template drifts from the library's versions or exports | CA-12
risk: Generated app imports a deep path and breaks when the library moves files | CA-9
risk: Generated CI is green only here, never on a real install | CA-15
risk: Product words leak in from the Hearth seed | CA-14
decision: Where do generated apps get @holroyd/building-blocks while it is private and unpublished | Use a git dependency pinned to a commit SHA in the template; revisit when the package is published
decision: Is the missing PLAN-STANDARD-STACK SS-1..SS-7 text the source of truth over this spec | Yes; re-diff CA-5..CA-14 against it before M1.5 and fix drift
handoff: qa-tdd | failing jest tests for CA-1..CA-14 and CA-16 under tests/create-app | red for the right reason, then green 3x after the build
handoff: engineer | build create-app/index.mjs and create-app/template in steps M1.2 to M1.5 | CA-1..CA-16 green, strict lint and typecheck clean
handoff: privacy-security | review generated CI, Supabase stub and env handling | no P0 or P1, no secrets or project refs in any output
handoff: positioning | README "How it's built" wording | claims match what the template really does
lane: logic
touches: non-live
```
