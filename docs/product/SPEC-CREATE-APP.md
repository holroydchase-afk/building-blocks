# SPEC-CREATE-APP: `create-app`, a new studio Expo app in one command (task 1h, step 0 of the standard stack)

Source: pm-tools `docs/PLAN-STANDARD-STACK.md` step 0 ("create-app boots on a phone"). The dad app (lane D) waits on it. Style follows `SPEC-NATIVE-LAYER.md`.

Job: one command makes a new Expo + TypeScript strict app that imports `@holroyd/building-blocks` only from the `/native`, `/platform` and `/app-kit` single entries, passes its own CI on the first push, and shows an Easy-view-aware first screen.
Done when: every CA criterion below has a passing test, the suite is green 3x, and the PR is merged. "Merged" is not "boots on a phone": the phone proof is its own state (CA-M1.3), recorded in HANDOFF.md, and README may not say "boots on a phone" before it.
Stop rule: nothing product-specific. No Supabase, no `/web`, no MVP-o-matic hook in this PR.

## Shape

- `create-app/bin/create-app.mjs`: thin CLI. Reads args, calls `createApp`, prints the next steps. No prompts, so it runs in CI and in agents.
- `src/create-app/createApp.ts`: pure function `createApp(opts) -> { files: Record<path, string> }` plus a small writer. Pure means no network, no clock, no randomness: same options, same bytes.
- `create-app/template/`: the template folder (plain files with `{{name}}`, `{{slug}}`, `{{libDependency}}` tokens only).
- CLI: `create-app <name> [--out-dir <dir>] [--slug <slug>] [--lib-dependency <spec>]`; it runs `src/create-app/createApp.ts` with Node's type stripping (Node 22.18 or newer).
- Options: `name` (required), `slug` (default from name), `libDependency` (default `github:holroydchase-afk/building-blocks`; a path, version or git spec overrides), `outDir`.
- Versions in the template are copied from this repo's `package.json` (Expo `~58.0.19`, React Native `0.88.0`, React `19.3.0`, TypeScript `~6.0.3`, jest-expo `~58.0.12`) and never typed from memory. A test reads `package.json` and compares.

## What the generated app contains

package.json, tsconfig (strict, `noUncheckedIndexedAccess`, as here), `eslint.config.mjs` (studio strict) with `eslint.studio-local.mjs`, Prettier config, jest config and one passing test, `app.json`, `.nvmrc`, `.gitignore`, `HANDOFF.md` (with the status block `handoff-check` reads), `README.md`, `src/App.tsx` first screen, and `.github/workflows/` for SS-1..SS-5:

- SS-1 typecheck, lint (`STUDIO_LINT_STRICT=1`) and tests run 3 times in a row.
- SS-2 gitleaks full-history scan (pinned version and SHA256, as `security.yml` here).
- SS-3 CodeQL.
- SS-4 `npm audit --omit=dev --audit-level=high`.
- SS-5 every Action pinned to a commit SHA; `expo-doctor` runs in CI.

## Acceptance criteria

- CA-1 (auto) Given `createApp({ name: "Sample App" })`, then the result has every file in the list above, and the call makes no network request and reads no clock (run twice with a stubbed `Date` and `fetch` that throw: byte-identical output).
- CA-2 (auto) Given the default options, then the generated `package.json` has `@holroyd/building-blocks` = `github:holroydchase-afk/building-blocks`; given `libDependency: "file:../bb"`, then it is exactly `file:../bb` and nothing else changes.
- CA-3 (auto) Given every generated `.ts`/`.tsx` file, then each import of `@holroyd/building-blocks` is exactly `/native`, `/platform` or `/app-kit` (a deep import like `/native/kit` or `/src/...` -> 0 allowed), and there are no relative imports into the library.
- CA-4 (auto) Given the generated `tsconfig.json`, then `strict` and `noUncheckedIndexedAccess` are true; given the generated project is installed against this repo (`file:` option) and `tsc --noEmit` runs -> exit 0.
- CA-5 (auto) Given the generated project, then `eslint .` with `STUDIO_LINT_STRICT=1` -> 0 findings, Prettier `--check` -> exit 0, and `jest --ci` -> 1 passing test.
- CA-6 (auto) Given the generated `package.json` versions for expo, react, react-native, typescript and jest-expo, then each equals this repo's `package.json` value (a pinned-from-source test; a mismatch fails).
- CA-7 (auto) Given the generated workflows, then SS-1..SS-5 are present, and every `uses:` line ends in a 40-hex SHA with a version comment (a tag like `@v4` -> fail).
- CA-8 (auto) Given the generated workflows, then SS-1 runs the three commands 3 times, and `expo-doctor` and `npm audit --omit=dev --audit-level=high` are steps.
- CA-9 (auto) Given the generated first screen rendered with Testing Library inside `ThemeProvider`, then it uses `Screen`, `Txt` and `Button`; the `Button` has a role, a label, a visible word and a 48 pt hit area; with Easy view on, every rendered text style is 17 or more.
- CA-10 (auto) Given the generated first screen, then toggling Easy view changes the body size from 17 to 21 and back, and the text scales with the phone's text size (no `allowFontScaling={false}`).
- CA-11 (auto) Given every generated file, then a grep for "hearth", "grandparent", "postcard", "family" and "circle" -> 0 matches, and the user-given `name` is the only product word in the output.
- CA-12 (auto) Given every generated source file, then there is no import or dependency on a network, analytics, crash-reporting or telemetry package, no `fetch`, no CDN URL, and no font fetched at runtime.
- CA-13 (auto) Given `createApp({ name: "" })`, `{ name: "../x" }` and a slug with spaces or a leading dot, then it throws a clear error naming the bad option and writes 0 files.
- CA-14 (auto) Given an `outDir` that already exists and is not empty, then the bin exits non-zero, names the folder, and leaves its contents untouched; running the bin twice in a row -> the second run fails the same way, never overwrites.
- CA-15 (auto) Given the generated `HANDOFF.md`, then it has the status block (stage, goal, milestone, now, next, waiting_on_chase, blockers) and the repo's `check-handoff-status.sh` -> exit 0; the README has the one-line "run it on a phone" steps and names the library option.
- CA-16 (auto) Given this repo's own CI, then the create-app tests run in `ci.yml` and `src/create-app` and `create-app/` pass `check-private.mjs`; the template folder is not matched by the library's own jest `testMatch` or lint (no template file runs as this repo's code).
- CA-18 (auto) Given the first screen at 360px by 640px with Easy view on, then it is at most 2 screens tall; given an empty name or empty options, then 0 files are written.
- CA-17 (manual) Given the generated app on Chase's iPhone in Expo Go (or a dev build) -> the first screen opens, Easy view switches the text size, and the Button responds to a tap. Recorded in HANDOFF.md as "booted on a phone" with the date. Until then the status line says "merged, not phone-proved".

## Edge cases the tests must cover

Empty and odd names (CA-13), existing folder (CA-14), the same call twice (CA-1), a pinned clock (CA-1), `libDependency` as a path (CA-2), names with a leading digit (slug gets a safe prefix, asserted in CA-13), Windows path separators in `outDir` (bin normalizes; not a manual test).

## Rounding and numbers

None in the output. The only numbers that must agree are the Expo and library versions (CA-6, single source: this repo's `package.json`).

## Undo

The generator only writes into a new folder (CA-14), so a bad run is `rm -rf` of that folder. A bad template release is reverted as a normal PR; apps already generated are unaffected (they hold their own copy).

## Deferred (intakes, not this PR)

- Phone boot proof on Chase's device (CA-17, M1.3).
- Supabase option (`--backend supabase`): own spec when the dad app needs it.
- `/web` layer and a web target.
- MVP-o-matic hook (plan step 1g): it generates from `createApp` later; file an intake in studio-agents asking MVP-o-matic to call `createApp` as a library, with the options above as its contract.
- Publishing the package or a Storybook: waits for Chase's go.

## Published and stale after merge

Update in the same PR: `README.md` (add the command), `HANDOFF.md` (now, next, the three states merged, checked on CI, phone-proved), `NOTICE` if template files are seeded from Hearth, and `docs/product/` index lines. The pm-tools plan row for step 0 changes only after CA-17.

```spec
verdict: ready
bet: The dad app (lane D) starts from one command instead of hand copying; it worked when a fresh generated app passes its own CI green and boots on Chase's phone with no edits
step: M1.1 | Failing tests for CA-1..CA-16 against an empty createApp | all red for the right reason | 1 session
step: M1.2 | createApp, bin script and template folder, Expo versions read from package.json | CA-1..CA-16 green 3x, build-storybook and lint unchanged | 1 session
step: M1.3 | Generate an app, push it to a scratch repo, watch SS-1..SS-5 run, open it in Expo Go on Chase's phone | CA-17 recorded in HANDOFF.md | 0.5 session
criterion: CA-1 | auto | Given createApp for "Sample App" run twice with Date and fetch stubbed to throw, then the two outputs are byte-identical and include all 14 listed files
criterion: CA-2 | auto | Given default options then the library dependency is "github:holroydchase-afk/building-blocks"; given libDependency "file:../bb" then it is exactly that value
criterion: CA-3 | auto | Given all generated source files then 0 imports of the library use a path other than /native, /platform or /app-kit
criterion: CA-4 | auto | Given the generated app installed against this repo then tsc --noEmit exits 0 with strict and noUncheckedIndexedAccess true
criterion: CA-5 | auto | Given the generated app then strict eslint reports 0 findings, prettier --check exits 0 and jest runs 1 passing test
criterion: CA-6 | auto | Given the generated package.json then expo "~58.0.19", react-native "0.88.0" and react "19.3.0" equal this repo's package.json values, and 5 of 5 pinned versions match
criterion: CA-7 | auto | Given the generated workflows then every uses line ends in a 40-hex SHA and a tag like "@v4" fails the test
criterion: CA-8 | auto | Given the generated workflows then SS-1 runs typecheck, lint and tests 3 times and expo-doctor and npm audit are steps
criterion: CA-9 | auto | Given the first screen rendered in ThemeProvider then it uses Screen, Txt and Button, the Button hit area is 48 or more and Easy view keeps every text style at 17 or more
criterion: CA-10 | auto | Given Easy view toggled then body size goes 17 then 21 then 17 and allowFontScaling is never false
criterion: CA-11 | auto | Given all generated files then a grep for hearth, grandparent, postcard, family and circle returns 0 matches
criterion: CA-12 | auto | Given all generated sources then 0 network, analytics, telemetry or fetch uses and 0 CDN URLs
criterion: CA-13 | auto | Given name "" or "../x" or a slug with spaces then createApp throws an error naming the option and writes 0 files
criterion: CA-14 | auto | Given a non-empty outDir then the bin exits 1, names the folder and leaves its 0 files changed, and a second run does the same
criterion: CA-15 | auto | Given the generated HANDOFF.md then check-handoff-status.sh exits 0 and the README names the library option
criterion: CA-16 | auto | Given this repo's CI then create-app tests run in ci.yml and check-private.mjs exits 0 with create-app/template excluded from this repo's jest and lint
criterion: CA-18 | auto | Given the first screen at 360px by 640px with Easy view on then it is at most 2 screens tall, and given an empty files list or an empty name then 0 files are written
criterion: CA-17 | manual | Open the generated app in Expo Go on Chase's phone -> the first screen opens, Easy view switches 17 to 21 and the Button responds to one tap
cut: Supabase option | the dad app does not need it for step 0; own spec later
cut: /web target | not on the step 0 path; deferred intake
cut: MVP-o-matic hook | belongs to studio-agents; becomes an intake there
cut: npm publish | waits for Chase's go
cut: Interactive prompts | agents and CI need flags only
risk: Template drifts from the library (versions, exports) and a fresh app breaks | CA-6
risk: Merged but never opened on a phone, then claimed as working | CA-17
risk: Template files run as this repo's own code or trip the product-word check | CA-16
decision: Pin the generated library dependency to a tag or SHA instead of the moving main branch | Default to main for step 0, pin when the first tag exists; one line in README
decision: Who runs the phone proof (M1.3) | Chase, one tap on a generated link, scheduled for the next evening session
handoff: qa-tdd | failing tests for CA-1..CA-16 | red for the right reason, then green 3x
handoff: engineer | build M1.2 | CA-1..CA-16 green 3x
handoff: privacy-security | review CA-11, CA-12 and the workflow pins | no P0 or P1
handoff: architect | confirm git dependency default and template layout | one line, no schema change
lane: logic
touches: non-live
```

## Decisions

- Git dependency default (0.1.0, CA-19): the generated app depends on `github:holroydchase-afk/building-blocks#v<version>`, the tag of the version that generated it (version read from this repo's package.json). Closes privacy-security-R1, architect-R5.
- Template layout: plain files in `create-app/template/`, tokens `{{name}}`, `{{slug}}`, `{{libDependency}}` only; an unknown token throws. Default path resolves through `import.meta.url`.
- Node floor: 22.18 or newer for the CLI (type stripping); the generated app says `>=22.12`.
- Lockfile (0.1.0, CA-21, CA-22): the bin runs `npm install --package-lock-only` after writing (skip with `--no-lockfile`; a failure is a warning) and generated CI uses `npm ci`. Closes privacy-security-R2.
- Peers (0.1.0, CA-20): react, react-dom, react-native, expo, expo-font, expo-symbols, react-native-safe-area-context and react-native-web are peer dependencies (same ranges kept in devDependencies); react-dom and react-native-web are optional. An app now never gets a second copy of React. Closes architect-R2.
