# SPEC-COPY-IN-CLI: `building-blocks init` and `add`, copy the source into an existing Expo app

Source: Chase via coordinator (Dec 4): shadcn/ui, RN Reusables and gluestack ship a CLI that copies component source into your app so you own it. Building Blocks has only `create-app` (a new app that imports the package). Goal fit: "other projects can adopt it without help" (HANDOFF stopping point, Nov 30) and the studio goal of one shared base; it serves an outside engineer with an app already running. Not on the accessibility critical path, so it queues behind the open accessibility PRs (#108, #110 do not touch it; no thread claims a CLI).

Call: **build**, small. Nothing to buy or reuse: shadcn's CLI reads a hand-kept registry of JSON files over the network; ours derives the registry from the code, so it cannot drift and needs no network. Source-only packaging (SPEC-AGENT-DOCS-AND-PACKAGING) is what makes this cheap.

## Design, after challenge (changes to the proposal in bold)

- Plain-JS ESM in `cli/bin.mjs` and `cli/index.mjs`. Node refuses TypeScript under node_modules, so no TS at runtime. `cli` added to `files`; PK-1 and PK-3 tests updated to expect it (and still nothing from `scripts/` or `tests/`).
- Registry derived: parse the `export ... from './x'` lines of `src/native/index.ts` (name to file). kit.tsx names (Button, Card, Txt ...) map to `kit.tsx` and copy the whole file; `add Button` says so ("kit.tsx holds 30 components, copying all").
- Closure: follow relative imports and `export from` transitively, resolving `.ts`, `.tsx`, `/index.ts`, `/index.tsx`. **Also copy platform twins (`x.web.ts`, `x.native.ts`, `.ios`, `.android`) of every file reached, since Metro picks them by platform and the static import names only the base file.** Bare imports in the closure give the npm packages; print one `npx expo install <pkgs>` line, never run it.
- **The closure crosses layers, and that is expected.** Today `theme.ts` imports `../easy-view`, and DatePicker imports `../../app-kit/dateMath` and `dayPicker`. Layout is preserved under `<dir>/native`, `<dir>/easy-view`, `<dir>/app-kit`, so relative imports work with no rewriting. **No barrel is generated** (it would pull every component and defeat owning only what you add); `add` prints the import path to use.
- **A closure file that imports `@holroyd/building-blocks` (self-reference) fails the command with the file named, instead of copying a broken file.** None exists in `src/native` today; a test keeps it that way.
- **Never copied, enforced in the walker and not only by the allowlist:** `__tests__`, `*.stories.*`, `*.test.*`, `*.spec.*`, `fixtures`, `__mocks__`. A component with no docs page still adds (docs pages are not in the closure); `list` marks those "no docs page".
- **Default dir: `src/building-blocks` when `src/` exists, else `building-blocks` at the app root** (not `components/`, which clashes with Expo Router and existing app folders). `--dir` overrides; init stores it in `building-blocks.json` `{dir, version}`; add reads it.
- init: requires an Expo app (package.json with `expo` dependency, else error), copies the theme foundation (tokens, tokensExtra, theme, preset, semantic, systemAccessibility, ThemeProvider, IconProvider, easy-view), prints the `ThemeProvider` snippet, the `expo install` line and one line: "Source is MIT, copyright Chase Holroyd; each file keeps its SPDX header." Running init twice changes nothing.
- add: `add <component...>`, `--dry-run`, `--overwrite`, `--dir`. Identical files are skipped; a differing file is kept and listed unless `--overwrite`. `list` prints names. Unknown name: error with up to 3 did-you-mean names. No init: error "run init first". Every destination is resolved and must stay inside the target dir. No network, no telemetry, no prompts, no installs.
- **Bins and the npx line.** package.json `bin` gains `building-blocks` beside `create-app`. With two bins, `npx github:holroydchase-afk/building-blocks#<tag> <app-name>` picks the bin named like the unscoped package, which is `building-blocks`; if that bin did not exist or ignored a bare name, the documented create-app line would break. So: commands `init`, `add`, `list`, `create`; the first argument that is not a command and not a flag is treated as `create <name>`; `create` runs the existing create-app script as is (no logic copied). Cost: an app named `init`, `add`, `list` or `create` needs `create <name>`; documented.
- Known limit, stated in docs: copied files are strict TypeScript (`noUncheckedIndexedAccess`) and carry this repo's lint style; an app with looser or stricter settings may see its own errors. Edits stay with the owner; there is no `update` or `diff`, so re-adding with `--overwrite` is the only upgrade path.

## Acceptance criteria (tests use a temp copy of a fresh Expo app: package.json with `expo`, app.json, optional `src/`; no network)

- CLI-1 init on that app writes `building-blocks.json` with `{dir: "src/building-blocks", version: "0.2.0"}` and the foundation files, then exit 0; with no `src/` the dir is `building-blocks`.
- CLI-2 init in a folder with no `expo` dependency exits 1 with "not an Expo app" and writes 0 files.
- CLI-3 `add Badge` copies `native/kit.tsx` plus its closure; the copied tree typechecks with the repo's tsconfig and every relative import resolves.
- CLI-4 `add DatePicker` also copies `app-kit/dateMath` and `app-kit/dayPicker`; `add Select` copies `components/_internal/anchor`.
- CLI-5 no copied path matches `__tests__`, `.stories.`, `.test.`, `.spec.`, `fixtures` or `__mocks__`, for every one of the exported components (loop over `list`).
- CLI-6 a file that has a `.web.ts` or `.native.ts` twin is copied with the twin.
- CLI-7 the closure of every exported component contains 0 imports of `@holroyd/building-blocks`; a planted self-reference in a temp copy of `src` exits 1 naming the file.
- CLI-8 the printed `expo install` line lists exactly the bare imports of the closure (for example `react-native-safe-area-context` for Screen) and excludes `react` and `react-native`; add runs no child process.
- CLI-9 a second `add Badge` writes 0 files ("0 written, N identical"); after editing a copied file, add keeps the edit and lists it; with `--overwrite` the file equals the source again.
- CLI-10 `--dry-run` prints the file list and leaves the tree byte-identical (hash before and after).
- CLI-11 `add Buton` exits 1 and suggests `Button`; add before init exits 1 with "run init first".
- CLI-19 `add` with no names exits 1 with usage and writes 0 files; `list` on an empty registry (index.ts with 0 exports, temp copy) prints "0 components" and exits 0.
- CLI-12 `--dir ../x` and a `building-blocks.json` whose dir is `../../etc` both exit 1 and write nothing outside the app; a symlinked dir that points outside is refused.
- CLI-13 every copied file begins with the SPDX line and the Copyright line; init output contains "MIT".
- CLI-14 `bin.mjs "My App"` (bare name) and `bin.mjs create "My App"` both generate the same app as create-app; `bin.mjs --help` exits 0; an unknown flag exits 1.
- CLI-15 PK-1 and PK-3 expect `cli/` in the tarball and `bin` has both names; `npm pack` from a temp extract under a `node_modules` path runs `init` and `add Badge` successfully (no TypeScript executed).
- CLI-16 no network or telemetry: the CLI source imports no `http`, `https`, `net`, `fetch` or `child_process` except the `create` delegation (grep test).
- CLI-17 docs: README (fix line 62, which says there is no `bin`), AGENT.md (new "Copy into an existing app" section) and `gen-llms.mjs` output (one CLI line in llms.txt, regenerated) mention `init`, `add` and `list`; tests/agent-docs.test.ts gains a case that fails if any command is missing from AGENT.md or llms.txt, and AD-1..AD-6 still pass. HANDOFF.md updated. Also stale after this change: GETTING-STARTED (add a "Copy into an existing app" path) and PK-5 text.
- CLI-18 manual: on a fresh `create-expo-app` app, `init`, then `add Button Field`, then render under `ThemeProvider` with `npx expo start --web`: first screen shows, no red box. Not claimed done until a person or a networked machine runs it (cloud cannot reach the Expo install service).

Done states: merged (tests green 3x) is not released. Nothing is tagged or published; docs may say "works from a clone" until a tag carries the `bin`, same as the create-app caveat in HANDOFF.

```spec
verdict: ready
bet: an engineer with an existing Expo app can own Building Blocks components without a rewrite; it worked when init plus add of 2 components renders on a fresh app with no help
step: M1.1 | failing tests CLI-1..CLI-17 on a temp Expo app | red for the right reason | 1 session
step: M1.2 | registry, closure walker, init, add, list in cli/ | CLI-1..CLI-13 green 3x | 1 session
step: M1.3 | bins, create delegation, files allowlist, PK test updates | CLI-14..CLI-16 green 3x | 0.5 session
step: M1.4 | README, AGENT.md, gen-llms, getting-started, HANDOFF, drift test | CLI-17 green and CLI-18 run by hand | 0.5 session
criterion: CLI-1 | auto | Given a fresh Expo app with src, when init runs, then building-blocks.json holds dir "src/building-blocks" and exit is 0
criterion: CLI-2 | auto | Given a folder without an expo dependency, when init runs, then exit is 1 and 0 files are written
criterion: CLI-3 | auto | Given add Badge, then the copied tree typechecks and 0 relative imports are unresolved
criterion: CLI-4 | auto | Given add DatePicker, then 2 files, "app-kit/dateMath" and "app-kit/dayPicker", are copied
criterion: CLI-5 | auto | Given every exported component added in turn, then 0 copied paths are tests, stories, fixtures or mocks
criterion: CLI-6 | auto | Given a file with a .web twin, when added, then 2 files are copied
criterion: CLI-7 | auto | Given a planted self-import in a temp src, when add runs, then exit is 1 and the file is named
criterion: CLI-8 | auto | Given add Screen, then the expo install line lists "react-native-safe-area-context" and no child process runs
criterion: CLI-9 | auto | Given add Badge run twice and an edited copy, then the second run writes 0 files and keeps the edit until --overwrite
criterion: CLI-10 | auto | Given --dry-run, then the tree hash is unchanged (0 files written) and the file list is printed
criterion: CLI-11 | auto | Given add Buton, then exit is 1 and the output suggests "Button"; given no init, then "run init first"
criterion: CLI-19 | auto | Given add with an empty name list (none given), then exit is 1 with usage and 0 files are written; given a registry of 0 exports, then list prints "0 components"
criterion: CLI-12 | auto | Given --dir ../x or a config dir ../../etc or an outside symlink, then exit is 1 and 0 files are written outside the app
criterion: CLI-13 | auto | Given any copied file, then line 1 is the SPDX line and init prints "MIT"
criterion: CLI-14 | auto | Given a bare app name and the create command, then both produce the same app as create-app and --help exits 0
criterion: CLI-15 | auto | Given npm pack extracted under node_modules, then init and add Badge exit 0 and the tarball holds cli/
criterion: CLI-16 | auto | Given the cli source, then 0 network or child_process imports exist except the create delegation
criterion: CLI-17 | auto | Given AGENT.md and llms.txt, then init, add and list appear in both and AD-1..AD-6 stay green
criterion: CLI-18 | manual | Given a fresh create-expo-app app, when init and add Button Field run, then the web first screen renders with 0 red boxes
cut: registry JSON files | the registry is derived from index.ts and cannot drift
cut: update and diff commands | no versioned registry; --overwrite is the upgrade path
cut: interactive prompts | the commands are scriptable and agent-friendly
cut: npm publish and tagging | waits for Chase's go
cut: Storybook hook | not needed to prove the bet
cut: generated barrel file | defeats owning only what you add
risk: closure pulls in far more than the component (theme crosses into easy-view and app-kit) | CLI-4
risk: the bare-name npx create line breaks once a second bin exists | CLI-14
risk: strict-TS source clashes with the host app's lint or tsconfig | CLI-18
risk: a platform twin or a self-import is missed and the copy breaks on one platform | CLI-6
risk: path traversal through --dir or the config file | CLI-12
risk: the packed CLI runs TypeScript and fails under node_modules | CLI-15
handoff: qa-tdd | failing tests CLI-1..CLI-17 on a temp Expo app, including the packed-tarball case | red for the right reason
handoff: engineer | build M1.2 and M1.3 after the tests exist | CLI-1..CLI-16 green 3x
handoff: ux-reviewer | read the CLI output and error text and the AGENT.md section | no P0 or P1
handoff: privacy-security | confirm no network, no telemetry, no writes outside the target dir | no P0 or P1
lane: logic
touches: non-live
```
