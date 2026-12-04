# ux-reviewer: copy-in CLI and its docs (2026-12-04)

Hi, I'm the ux-reviewer. I ran `cli/bin.mjs` (init, add, list, errors, usage, did-you-mean, install line, licence note) against a temp fake Expo app (package.json with `expo`, `src/`), a root-level app, a non-Expo folder and an empty folder, then read the new README, AGENT.md and docs/GETTING-STARTED.md sections. Reviewed as the least tech-savvy person who still opens a terminal (an engineer who has an Expo app and has never seen this repo, or an agent following AGENT.md) and as the harshest critic ("did the engineer who wrote the tool also write the error text?"). Build reviewed: uncommitted working tree on branch claude/project-thread-l14y24. No screens, so no screenshots; everything below was run in a shell. Not checked: a real terminal with color or narrow width, Windows paths, a real `create-expo-app` app (CLI-18 stays manual).

Hard rules checked: CLEAN-1 pass (one blank line between every output block), CLEAN-2 not verifiable (terminal and docs fonts are the reader's), CLEAN-3 not verifiable (output is plain text, no color), CLEAN-4 pass (every file and command indented 2 spaces, same shape in init and add), CLEAN-5 fail (UX-R2, UX-R6)

## Verdict: Needs changes, 7/10 (bar is 8)
- Engineer with an existing Expo app: the happy path reads well (init, add, list), but the commands the docs lead with (`building-blocks init`) do not exist on any path yet, and the three docs give three different ways to run the fallback.
- Harshest critic: "I mistyped `inti` and it built me an app. Did your nephew write this?"
- An agent reading AGENT.md: step "From a clone use `node cli/bin.mjs`" fails unless run from the app root; it says "in an Expo app's root" one line above.

## What passes (evidence from the run)
- init in a folder with no `expo`: `This is not an Expo app (no "expo" in package.json dependencies).`, exit 1, names the cause.
- add before init: `No building-blocks.json here: run init first (building-blocks init).`, says what to do.
- `add Buton` gives `Did you mean: Button?`; three unknown names give one line each; `add` with no names prints usage, exit 1.
- `--dir ../x`: `The folder "../x" must be a sub-folder of your app; nothing was written.`, says the outcome.
- Second init: `0 written, 9 identical`; edited file: `kept (differs from the source, use --overwrite to replace): native/theme.ts` and `--overwrite` says `(replacing your copy)`. The result is in view (G10).
- Licence line is present in init and says MIT and who.
- Dry run prints the same list with `would write`.

## Findings
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UX-R1 | P1 | G6, D6 | `bin.mjs inti` (also `ad`, `lisst`, `ini`) | A mistyped command is treated as an app name: `building-blocks inti` created a folder `inti/` and printed `Next steps: cd ".../inti" npm install`, exit 0. The person wanted `init`. Also `bogus --flag` prints `Unknown option --flag. Usage: create-app <name> ...`, naming a tool they did not run. | Before delegating a bare name to create, if it is within edit distance 2 of `init`, `add`, `list` or `create` (reuse `suggest`), stop with exit 1: `"inti" looks like a mistyped command. Did you mean: init? To make an app with that name, run: building-blocks create inti`. Route create-app usage errors under the heading `building-blocks create`, or replace `Usage: create-app` with `Usage: building-blocks create`. |
| UX-R2 | P1 | D6, G12 | README "Copy into an existing app", AGENT.md section, GETTING-STARTED | Every doc leads with `building-blocks init`, but nothing puts that bin on the path today (no tag carries it; HANDOFF says works from a clone). The fallback is written three ways: README `node building-blocks/cli/bin.mjs init`, GETTING-STARTED `node ../building-blocks/cli/bin.mjs init`, AGENT.md `node cli/bin.mjs <command>` which run from the clone root fails with the Expo error because the command must run in the app's root. A person copying the first line they see gets "command not found". | One home: GETTING-STARTED holds the steps; README and AGENT.md point to it. Lead with the line that works now, in its own code block, run from the app root: `node ../building-blocks/cli/bin.mjs init` (say "assuming the clone sits next to your app"). Put `building-blocks init` second, labeled "once the bin is on your path". AGENT.md: replace `node cli/bin.mjs <command>` with `node <path-to-clone>/cli/bin.mjs <command>, run from the app's root`. |
| UX-R3 | P2 | G9, G12 | `list` | `list` prints 123 "components" including `BASE_TARGET`, `Z` and `useWebFocusRing`, a constant, a token and a hook, sorted among components; `add BASE_TARGET` succeeds and prints `import { BASE_TARGET } from ...`. The count is not true to the word. | Skip names that are not capitalized components (or lowercase `use*` hooks and ALL_CAPS or single-letter constants) in `list`, or label the footer `123 names (components, hooks and tokens)`. Prefer a second line group: `Components`, then `Hooks and tokens`. |
| UX-R4 | P2 | G6 | `list` piped (`list \| head`) | A closed pipe throws a raw Node stack (`Error: write EPIPE ... Unhandled 'error' event`). `list` is the command people pipe to `grep` or `head`. | In `out`, ignore EPIPE: `process.stdout.on('error', e => { if (e.code === 'EPIPE') process.exit(0); throw e; })`. |
| UX-R5 | P2 | G12 | `add Button Field` | The kit note prints once per name: `Button lives in native/kit.tsx: kit.tsx holds 32 components, copying all.` then the same for `Field`. | Print once per file: `Button and Field live in native/kit.tsx, which holds 32 components; copying all.` Also drop "kit.tsx" jargon for the person: `native/kit.tsx (32 components in one file)`. |
| UX-R6 | P2 | G10, V4 | init and add import lines | Printed paths are relative to the app root (`./src/building-blocks/native/ThemeProvider`) and `add` says "adjust the path for the file you import from". Expo Router apps put the layout in `app/_layout.tsx`, where this path is wrong, so the engineer does the work the tool could do. | Say where the line goes: `In your root file (App.tsx, or app/_layout.tsx with Expo Router)`, and print both forms when `app/` exists: `./src/building-blocks/...` and `../src/building-blocks/...`. Or drop "adjust the path" and name the base: `paths are from your app root`. |
| UX-R7 | P2 | G6 | invalid `building-blocks.json` | `building-blocks.json is not valid (expected {"dir": "...", "version": "..."}).` says what, not what to do. A missing `package.json` message likewise lacks "are you in a sub-folder of a monorepo?". | Append `Fix the file or delete it and run init again.` and, for the missing package.json case, `Run this from the folder that holds your app's package.json.` |
| UX-R8 | P2 | G6 | `--help` and bare run | Usage has no example, and `create <name> ...` hides its options (`--out-dir`, `--slug`, `--lib-dependency`, `--no-lockfile`), which only appear after an error. `building-blocks` with no args prints usage on stderr with exit 1 (fine) but the first screen is 13 lines of options before an example. | Add an `Examples:` block: `building-blocks init`, `building-blocks add Button Field`, `building-blocks add Select --dry-run`. Replace `create <name> ...` with `create <name> [--out-dir <folder>]` and point to `create-app --help` for the rest. |
| UX-R9 | P2 | G12, V8 | README, GETTING-STARTED | Each section is one dense paragraph (GETTING-STARTED's is 8 sentences) mixing steps, limits and an exception for apps named `init`. | GETTING-STARTED: three numbered steps (run init, run add, wrap and run the one `expo install` line), then a "Limits" list of three bullets. The `create` name clash goes in one line under Start a new app, where the person is naming an app. |
| UX-R10 | P2 | D6 | AGENT.md, HANDOFF | AGENT.md says "Node 22.18 or newer" for copy-in; the CLI is plain JS and the 22.18 need comes from `create` (strips types). A reader with Node 20 is told no for no reason. | Say it applies to `create` only, or state the true minimum for the CLI. (confirm the minimum by running it on the lowest supported Node.) |

## Cut list
- The `Next: building-blocks add <component>  (see: building-blocks list)` line after init: keep (it is the one next step), but drop `(see: ...)` since usage already names list. Buys one fewer sentence.
- AGENT.md bullet on `--dry-run` and `--overwrite` duplicates the README and `--help`: fold into one line that points to `--help`.
- The `Spec:` links in README and GETTING-STARTED: cut from user docs; they are for the team (HANDOFF is enough).
- Repeated "no `update` command" in README, AGENT.md and GETTING-STARTED: say once in GETTING-STARTED "Limits".

## Evidence
Measured by running: exit codes and every message above (command and output captured in the session); the `inti` run created `inti/` in the temp folder. Inferred (not run): behavior on Windows, a monorepo, a symlinked `src/`. No before/after shots: terminal output, no screens.

## Acceptance criteria
- AC-UX-R1: Given `inti`, `ad` or `lisst`, when run, then exit is 1, no folder is created, and the output suggests the real command and shows `create <name>`. Given `create inti`, then the app is generated. (auto)
- AC-UX-R2: Given README, AGENT.md and GETTING-STARTED, then the first runnable command in each is one that works from a clone today, run from the app root, and the three docs show the same path pattern. A docs test greps that `node cli/bin.mjs` does not appear without "app" context. (auto)
- AC-UX-R3: Given `list`, then no output name is a hook, token or constant, and the footer count equals the lines shown. (auto)
- AC-UX-R4: Given `list | head -1`, then exit is 0 and stderr is empty. (auto)
- AC-UX-R5: Given `add Button Field`, then the kit note appears once. (auto)
- AC-UX-R6: Given an Expo Router app (`app/` exists), then the printed snippet names the root file and its path resolves. (auto)
- AC-UX-R7: Given an invalid `building-blocks.json`, then the message contains "run init again". (auto)
- AC-UX-R8: Given `--help`, then it contains an Examples block and `create <name> [--out-dir`. (auto)

## For Chase
- Nothing blocks you: no P0. Two P1s to fix before anyone outside tries it: typo'd commands creating apps, and the docs leading with a command that is not on the path yet.
- Needs a person: CLI-18 (fresh create-expo-app, init, add Button Field, render under ThemeProvider) and a Windows terminal.
- Note: the checked-in review/run-log scripts (`check-ux-run`, `check-agent-run`) were not run; no run log block is written because this was a shell-only review.

```findings
verdict: Needs changes
score: 7/10
UX-R1 | P1 | G6+D6 | bin.mjs bare-name create path | A mistyped command (inti, ad, lisst) creates an app folder and prints create-app next steps, exit 0; bad flag shows "Usage: create-app" | If the first argument is within edit distance 2 of init, add, list or create, exit 1 with "Did you mean: init? To make an app with that name run: building-blocks create <name>"; show building-blocks usage not create-app usage
UX-R2 | P1 | D6+G12 | README, AGENT.md, GETTING-STARTED copy-in sections | Docs lead with building-blocks init, which is on no path yet, and give three different fallback paths; AGENT.md node cli/bin.mjs fails from the clone root | Lead with the working line node ../building-blocks/cli/bin.mjs init run from the app root, say building-blocks init works once the bin is on the path, keep the steps in GETTING-STARTED and link from README and AGENT.md
UX-R3 | P2 | G9+G12 | list output | list shows BASE_TARGET, Z and useWebFocusRing as components and counts 123 | Show only components, group hooks and tokens separately or label the count "names"
UX-R4 | P2 | G6 | list piped to head | Raw Node EPIPE stack trace | Ignore EPIPE on stdout and exit 0
UX-R5 | P2 | G12 | add Button Field | kit.tsx note printed once per name | Print once per file: "Button and Field live in native/kit.tsx (32 components in one file); copying all."
UX-R6 | P2 | G10+V4 | init and add import snippets | Paths are from the app root and are wrong for app/_layout.tsx; user must adjust | Name the root file, print the path for app/ when it exists, or say paths are from the app root
UX-R7 | P2 | G6 | invalid building-blocks.json and missing package.json errors | Say what is wrong, not what to do | Append "Fix the file or delete it and run init again" and "Run this from the folder that holds your app's package.json"
UX-R8 | P2 | G6 | --help | No examples; create options hidden behind "create <name> ..." | Add an Examples block and show create <name> [--out-dir <folder>]
UX-R9 | P2 | G12+V8 | README and GETTING-STARTED copy-in paragraphs | One dense paragraph mixing steps, limits and the app-name exception | GETTING-STARTED three numbered steps plus a three-bullet Limits list; move the name-clash line under Start a new app
UX-R10 | P2 | D6 | AGENT.md copy-in section | Says Node 22.18 or newer for copy-in though the CLI is plain JS and only create needs it | Say it applies to create only, or state the true CLI minimum after running on the lowest Node
```
