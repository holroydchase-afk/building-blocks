# privacy-security 2026-12-08: agent-native CLI (branch claude/project-thread-0cs59x vs origin/main)

Scope: cli/mcp.mjs, cli/registry.mjs, cli/index.mjs (addForAgent), cli/brand.mjs, tests. No code edited. Baseline: `npx jest tests/cli tests/agent-native-docs.test.ts` = 13 suites, 214 tests, all green.
Bar: CLI and local tools (no network unless documented, least-privilege file access, nothing sensitive in output), ASVS L2 V5 input validation for the JSON-RPC surface.
Trust model: the MCP client (an agent, possibly steered by prompt injection from files it read) is untrusted; the user's app folder and the installed package are trusted.

## Verdict
No P0, no P1. Safe to ship to the next people. Three P2 and three P3, all non-blocking.

## Confirmed good (probed, not assumed)
- Network and processes: no http/net/fetch/child_process in registry.mjs, mcp.mjs, brand.mjs (AN-14 test greps it; I grepped the diff too). No new dependencies.
- Path traversal: `dir` goes through resolveDir (rejects empty, NUL, `..`, absolute, the app root). Destinations are checked by assertInside before planning and again before each write; symlinked dirs and symlinked files are refused. Writes are temp file with `wx` then rename, so hard links are replaced, not written through. `name` is only ever used as a lookup key against the manifest, never as a path.
- Overwrite: the agent path hard-codes `overwrite: false`; differing files are reported "kept". No `overwrite` argument exists in the tool schema.
- get_component: reads only manifest files under the package `src`; closure refuses relative imports leaving src; the shipped package excludes tests, stories, fixtures and docs/runs. It never reads the user's app.
- Output: stdout carries JSON-RPC only. Tool results show app-relative paths. Unexpected errors return a generic text to the client and the stack (which holds absolute paths) goes to stderr only.
- JSON-RPC: malformed JSON gives -32700, batches and non-objects give -32600, unknown tool/method are rejected, `__proto__` or `constructor` as a tool name cannot reach the handler table, argument types are checked, notifications get no reply, no code is evaluated.
- Personal data and secrets: none found in the diff (no emails, tokens, keys, home paths). The only name is the existing MIT copyright line, which is public by design. Commit author is the generic `Claude <noreply@anthropic.com>`.

## Findings

- PS-R1 (P2) `dir` may point at any sub-folder, including `.git`, `.github/workflows`, `.claude`, `.husky`, `node_modules`. Reproduced: `add_component {name:"Button", dir:".github/workflows"}` in a fresh Expo app wrote `.github/workflows/native/*.ts` and persisted `"dir": ".github/workflows"` in building-blocks.json. Impact is bounded (fixed package-owned .ts/.tsx names under `native/` and `easy-view/`, never overwrites, no executable names), but a prompt-injected agent can plant code in tool-trusted folders (for example `node_modules/native/...` shadowing a package named `native`). Standard: least-privilege file access. Suggested fix, for the engineer: in the MCP path only, refuse a `dir` whose first segment is `.git`, `.github`, `.claude`, `.husky`, `node_modules` or begins with `.` (the CLI keeps `--dir` as typed by a human), plus a test per segment.
- PS-R2 (P2) Unbounded input size. A 3 MB `name` made the server busy for about 68 s (editDistance in suggest() allocates length-by-length tables) and echoed the 3 MB back in the error text. The stdin line buffer also has no cap. Impact is a self-inflicted hang of a local stdio server, so P2. Standard: ASVS V5.1 (input length limits). Suggested fix: reject strings over about 200 characters for `name`, `query` and `dir` in checkArgs, and cap a line at about 1 MB (answer -32600 and drop it). Test first with a 100 KB name that must return within a second.
- PS-R3 (P2) add_component persists the agent's `dir` into building-blocks.json (init path) with no confirmation, so one injected call fixes the folder for later human runs too. Same remedy as PS-R1 (an allow-list makes the persisted value safe); noted separately because it outlives the session. Accepted if PS-R1 is fixed.
- PS-R4 (P3) If a destination path is an existing directory, isFile is false so it is planned as "new" and the rename fails mid-run (internal error, earlier files already written). Only reachable in a hostile or odd app tree. Suggested fix: plan check refuses a directory at a file destination before any write.
- PS-R5 (P3) cmdInit writes building-blocks.json with writeFileSync after assertInside. Symlinks are refused, but a hard link at that name would be written through. Needs a prepared app folder; use the same temp-and-rename as copyFiles.
- PS-R6 (P3) readRegistry resolves export-from paths without the inside-src check that closure() has. Only the package author controls index.ts, so supply-chain only; add the same `..` refusal for symmetry.

## Remaining risks
- Fixed: none (read-only review by instruction).
- Needs engineer then qa-tdd (failing test first): PS-R1, PS-R2, PS-R3 (P2); PS-R4..R6 (P3).
- Accepted: stderr stack traces contain absolute paths. stderr goes to the local MCP host's log, not the model, and the hard rule on paths concerns ccwatts, not this repo.
- Needs Chase: nothing.
- Scheduled: AN-16 real-client check stays manual; `npm audit` and lockfile review remain in the CI supply-chain item.
