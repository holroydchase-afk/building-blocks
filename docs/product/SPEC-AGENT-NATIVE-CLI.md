# SPEC-AGENT-NATIVE-CLI: one registry, lowercase names, and an MCP server

Source: Chase via coordinator (Dec 8): always the most modern, agent-native option, and never give developers or agents steps they won't bother with. Builds on SPEC-COPY-IN-CLI (`init`, `add`, `list`, `create`, PR 114). Goal fit: "other projects can adopt it without help" (HANDOFF stopping point); an agent in an Expo app should find and add a component with no human typing a command.

Call: **build**, small. Reuse the existing registry reader and closure walker in `cli/index.mjs`; buy nothing (the MCP wire format is a few JSON-RPC methods, so the official SDK would be a runtime dependency for 5 methods; rejected, CLAUDE.md wants a one-line reason for any dependency and offline). Scope is name-free: no npm publish, no package rename or scope work, nothing that depends on the npm name.

## Design

- `cli/registry.mjs` (plain JS, imported by the CLI and the MCP server; the walker moves here, `index.mjs` keeps the commands). Per component: `{name, slug, source, files, packages, docs}`. `slug` is kebab-case (`DatePicker` -> `date-picker`; runs of capitals like `FAQ` stay one word, `faq`). `source` is the export file, `files` the closure (same walker, same exclusions), `packages` the bare imports minus `react` and `react-native`, `docs` is `docs/components/<Name>.md` or null. kit.tsx names share one `source` and say so.
- The manifest (Chase's showcase plan, step 3): `cli/registry.mjs` is THE per-component manifest and the single source. It exports `buildManifest()` -> `{manifestVersion: 1, package, version, components}` and `checkManifest(manifest)` -> a list of problems (empty when fine). `package` is `PACKAGE_NAME` from `cli/brand.mjs`, the one constant for the package name and scope: no `@holroyd` string anywhere else in `cli/` except `brand.mjs` and its test, so a rename is one edit. Each entry has `name, slug, source, files, packages, docs` and a reserved optional `privacy` key, `null` by default; another thread defines its shape, so the schema and `checkManifest` pass any value through untouched and never reject it. `registry`, the MCP tools and `scripts/gen-llms.mjs` all read `buildManifest()`; nothing else parses `src/native/index.ts`.
- `building-blocks registry` prints the manifest `{manifestVersion, package, version, components: [...]}` as JSON on stdout and nothing else (version from package.json). Exit 0.
- Name matching: exact, then case-insensitive, then slug (`button`, `date-picker`, `DATE-PICKER`). Two names that collide after lowering are listed and refused, never guessed. Unknown name keeps up to 3 did-you-mean suggestions. Applies to the CLI and the MCP tools.
- `building-blocks mcp`: stdio server, newline-delimited JSON-RPC 2.0, no dependency, no network, no child process. Methods: `initialize` (echoes the client's protocolVersion when supported, else the newest it knows; capabilities `{tools: {}}`; serverInfo name and version), `notifications/initialized` (no reply), `ping`, `tools/list`, `tools/call`. Unknown method with an id -> error -32601; bad JSON -> -32700 with id null; a notification never gets a reply. stdout carries protocol only; logs go to stderr.
- Tools (each with a JSON Schema, a description an agent can pick from, and a read-only or writes hint):
  - `list_components`: slug, name, one-line summary, docs yes or no.
  - `search_components(query)`: case-insensitive over name, slug and the docs lead line; max 10, best first; empty query -> isError.
  - `get_component(name)`: `{name, slug, files: [{path, text}], packages, docs}` where `docs` is the markdown text or null.
  - `add_component(name, dir?, dry_run?)`: writes into the server's cwd app by calling the CLI's own add path (one code path, not a copy): inside the target folder only, a differing edited file is kept and reported, never overwritten, never installs; returns the files written, kept, identical, the import line and the `npx expo install` line as text. If `building-blocks.json` is missing, the tool runs the CLI's own init path first (same code path as `init`, idempotent, same safety: inside the app only, never overwrites an edited file, never installs) and says so in its result, because Chase's rule is never to give developers or agents steps they won't bother with. The CLI `add` keeps refusing with "run init first" (CLI-11 unchanged).
- Errors are tool results `{isError: true, content: [{type: "text", text}]}`. A throw inside a handler becomes one; the process never exits on a bad call. Reading stdin ends cleanly on EOF.
- MCP config snippet for docs (cwd is the app root): `{"mcpServers": {"building-blocks": {"command": "node", "args": ["../building-blocks/cli/bin.mjs", "mcp"]}}}`, plus the bare `building-blocks mcp` form for after a release.

## Acceptance criteria (tests in `tests/cli`; temp Expo app as in CLI-1; no network; pinned clock not needed, no dates involved)

- AN-1 registry shape: every exported component has name, slug (matches `^[a-z0-9]+(-[a-z0-9]+)*$`), source, files (non-empty, no tests, stories or mocks), packages (no `react`, `react-native`) and docs; `DatePicker` -> slug `date-picker`, packages exclude `react`; slugs are unique across the registry.
- AN-2 `registry` prints valid JSON whose `version` equals package.json (0.2.0 today) and whose component count equals `list`; stdout holds 0 other bytes.
- AN-3 `add button`, `add date-picker` and `add BUTTON` behave exactly like `add Button` and `add DatePicker` (same files, same exit 0); `add Buton` still exits 1 and suggests `Button`; `add date_picker` exits 1 with a suggestion.
- AN-4 two names that collide after lowering, planted in a temp index.ts, exit 1 naming both and write 0 files.
- AN-5 `initialize` with protocolVersion "2025-03-26" returns that version, `tools` capability and serverInfo; with an unknown version "1999-01-01" it returns the newest supported; `notifications/initialized` produces 0 output bytes; `ping` returns `{}`.
- AN-6 `tools/list` returns exactly 4 tools with names `list_components`, `search_components`, `get_component`, `add_component`, each with an object inputSchema and a description.
- AN-7 `get_component` `{name: "Badge"}` returns text of kit.tsx and its closure, the packages list and docs markdown when present; with `date-picker` the files include `app-kit/dateMath`; an unknown name -> isError true with a did-you-mean.
- AN-8 `search_components` `{query: "date"}` puts DatePicker in the first 3 results; query "" and a missing query -> isError true; 0 matches -> a normal result "0 components".
- AN-9 `add_component` `{name: "badge"}` in an inited temp app writes the same files as CLI `add Badge` (hash equal) and never runs a child process or opens a socket; `dry_run: true` leaves the tree hash unchanged; a second call writes 0 files; an edited copied file is kept and listed.
- AN-10 `add_component` `{dir: "../x"}`, a config dir `../../etc` and an outside symlink -> isError true, 0 files written outside the app (same rules as CLI-12).
- AN-11 `add_component` before init initializes the app first (same files as CLI `init`, building-blocks.json written) and then adds the component, and the result text says init ran; it is not an error. The same call on an already inited app does not mention init. In a folder that is not an Expo app it is isError true, 0 files written. CLI `add` before init still exits 1 with "run init first" and writes 0 files (CLI-11 unchanged).
- AN-12 robustness: invalid JSON line -> -32700 reply and the server keeps answering; unknown method -> -32601; `tools/call` for an unknown tool or arguments of the wrong type -> a result with isError true or -32602, never a crash; 100 requests on one pipe get 100 replies in order; a request split across 2 stdin chunks is handled; closing stdin exits 0.
- AN-13 stdout hygiene: across all of AN-5..AN-12, every stdout line parses as JSON-RPC 2.0; a forced handler throw writes its text to stderr only.
- AN-14 no network, telemetry or extra dependency: `cli/registry.mjs` and the mcp code import no `http`, `https`, `net`, `fetch` or `child_process` (CLI-16 grep extended), and package.json `dependencies` is unchanged.
- AN-15 docs: README, AGENT.md and `gen-llms.mjs` output (llms.txt regenerated) mention `registry`, `mcp`, a lowercase example (`add date-picker`) and the config snippet; tests/agent-docs.test.ts fails if any is missing and AD-1..AD-6 plus CLI-17 stay green. Stale after this change: the CLI line in llms.txt, the AGENT.md "Copy into an existing app" section, GETTING-STARTED, HANDOFF. Claims stay "works from a clone" until a tag ships.
- AN-17 empty registry: a temp index.ts with 0 exports makes `registry` print `components: []`, `list_components` and `search_components` return "0 components" (not an error), and `get_component` of any name isError true.
- AN-18 manifest schema: `buildManifest()` and `registry` give `manifestVersion` 1 (a number), `package` equal to `PACKAGE_NAME`, and every entry has the six fields plus `privacy: null`; `checkManifest` returns no problems for it, for entries whose `privacy` is an object, a string, an array or a number (passed through, the manifest is not changed), and does report a problem for a missing `slug`, a duplicate slug and `manifestVersion` 2.
- AN-19 one name constant: `cli/brand.mjs` exports `PACKAGE_NAME` (`@holroyd/building-blocks` today, equal to package.json `name`); no other file in `cli/` contains the string `@holroyd`; in a temp copy where `brand.mjs` is the only edit (`@acme/blocks`), `registry` prints `package: "@acme/blocks"` and the self-import refusal message names `@acme/blocks`.
- AN-20 drift, one test per consumer: the component names in llms.txt (its Components section) equal the manifest entries that have docs; the `registry` command output equals `buildManifest()`; MCP `list_components` names and slugs equal the manifest. `scripts/gen-llms.mjs` reads the manifest (imports `cli/registry.mjs`) and does not parse `index.ts` itself. The drift tests ignore `privacy`.
- AN-21 the manifest is the only source: no `cli/` file other than `registry.mjs` reads `native/index.ts` or walks the closure; the MCP code imports the manifest; in a temp copy with extra planted exports the CLI `registry` and the MCP tools agree on the same list.
- AN-16 manual: a real MCP client (Claude Code with the snippet) lists the 4 tools, `get_component` Badge returns source, and `add_component` button adds it to a fresh create-expo-app app that then renders. Not claimed done until a person or a networked machine runs it.

Done states: merged (tests green 3x) is not released and not checked in a real client; HANDOFF records each separately. Rollback: revert the PR; no data, config or published package changes.

Rounding rule: none needed, no numbers are summed or shown.

```spec
verdict: ready
bet: an agent in an existing Expo app can find and add a Building Blocks component with no human typing a command; it worked when a real MCP client adds Button to a fresh app and it renders
step: M1.1 | failing tests AN-1..AN-15 and AN-17..AN-21 on a temp Expo app with a piped MCP client | red for the right reason | 1 session
step: M1.2 | cli/registry.mjs, registry command, case and slug matching | AN-1..AN-4 and AN-18..AN-21 green 3x | 0.5 session
step: M1.3 | mcp command with 4 tools, errors as results | AN-5..AN-14 green 3x | 1 session
step: M1.4 | README, AGENT.md, gen-llms, config snippet, drift test, HANDOFF | AN-15 green and AN-16 run by hand | 0.5 session
criterion: AN-1 | auto | Given the registry, then every component has slug, files and packages, and DatePicker has slug "date-picker" and 0 slug duplicates
criterion: AN-2 | auto | Given registry, then stdout is JSON with version "0.2.0" and a count equal to list
criterion: AN-3 | auto | Given add button, add date-picker and add BUTTON, then exit is 0 and files equal add Button; given add Buton, then exit is 1 and "Button" is suggested
criterion: AN-4 | auto | Given two names that collide when lowered, when add runs, then exit is 1 and 0 files are written
criterion: AN-5 | auto | Given initialize with "2025-03-26", then the reply echoes it with a tools capability; given "1999-01-01", then the newest version; initialized then writes 0 bytes
criterion: AN-6 | auto | Given tools/list, then exactly 4 tools are returned, each with a description and an object schema
criterion: AN-7 | auto | Given get_component Badge, then files include "kit.tsx" text, packages and docs; given date-picker, then "app-kit/dateMath" is included; given an unknown name, then isError is true
criterion: AN-8 | auto | Given search_components "date", then DatePicker is in the first 3; given "", then isError is true
criterion: AN-9 | auto | Given add_component badge, then the files hash equal CLI add Badge, dry_run changes 0 files, and a second call writes 0 files
criterion: AN-10 | auto | Given dir "../x", a config dir "../../etc" or an outside symlink, then isError is true and 0 files are written outside the app
criterion: AN-11 | auto | Given add_component before init, then init runs first, the component is added and the result says init ran; given a non-Expo folder, then isError is true and 0 files are written; given CLI add before init, then exit is 1 with "run init first" (CLI-11 unchanged)
criterion: AN-12 | auto | Given bad JSON, an unknown method, a bad tool call, 100 requests and a split chunk, then replies are -32700, -32601, isError and 100 in order, and EOF exits 0
criterion: AN-13 | auto | Given every scenario above, then 100% of stdout lines are JSON-RPC and a forced throw prints to stderr only
criterion: AN-14 | auto | Given the cli and mcp source, then 0 network or child_process imports exist and dependencies are unchanged
criterion: AN-15 | auto | Given README, AGENT.md and llms.txt, then registry, mcp, "add date-picker" and the config snippet appear in all 3 and AD-1..AD-6 stay green
criterion: AN-17 | auto | Given an empty registry (none exported, 0 exports), then registry prints 0 components, list_components says "0 components" and get_component is isError true
criterion: AN-18 | auto | Given buildManifest and registry, then manifestVersion is 1, package is PACKAGE_NAME, every entry has 6 fields and privacy null, and checkManifest passes any privacy value untouched but rejects a missing slug, a duplicate slug and manifestVersion 2
criterion: AN-19 | auto | Given cli/, then PACKAGE_NAME is exported from brand.mjs, 0 other cli files contain "@holroyd", and changing only brand.mjs changes the registry package field and the refusal message
criterion: AN-20 | auto | Given the manifest, then llms.txt names, the registry command and list_components each equal it (3 tests), and gen-llms reads the manifest, not index.ts
criterion: AN-21 | auto | Given the cli source, then only registry.mjs reads native/index.ts, the mcp code imports the manifest, and CLI and MCP agree on planted exports
criterion: AN-16 | manual | Given Claude Code with the config snippet, when it lists tools and adds button to a fresh create-expo-app app, then 4 tools show and the first screen renders with 0 red boxes
cut: npm publish, package rename and scope | Chase's call, and nothing here depends on the npm name
cut: official MCP SDK dependency | 5 methods do not justify a runtime dependency
cut: HTTP or SSE transport | stdio is what editors and agents launch
cut: MCP resources, prompts and a remote registry | tools alone prove the bet, and a remote registry needs network
cut: init as its own MCP tool | add_component runs init itself when needed and says so, so there is no separate init step to ask for
cut: update and diff | --overwrite stays the upgrade path
risk: a stray stdout write corrupts the protocol stream | AN-13
risk: add_component writes outside the app or over edits | AN-10
risk: two code paths for add drift apart | AN-9
risk: a client sends a protocol version or framing we do not expect | AN-5
risk: lowercase matching picks the wrong component silently | AN-4
risk: docs and llms.txt say a command that does not exist | AN-15
decision: package.json version for the registry output | read package.json at run time so a release bump needs no code change
decision: add_component without init | init first, idempotent and same safety, and say so in the result (Chase's rule: never give developers or agents steps they won't bother with); the CLI add keeps refusing (CLI-11)
handoff: qa-tdd | failing tests AN-1..AN-15 with a piped JSON-RPC client | red for the right reason
handoff: engineer | build M1.2 and M1.3 after the tests exist | AN-1..AN-14 green 3x
handoff: ux-reviewer | read the tool descriptions, error text and the AGENT.md section as an agent would | no P0 or P1
handoff: privacy-security | confirm no network, no telemetry, writes only inside the app | no P0 or P1
lane: logic
touches: non-live
```
