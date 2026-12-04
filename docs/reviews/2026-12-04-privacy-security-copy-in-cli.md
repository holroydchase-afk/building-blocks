# privacy-security: copy-in CLI (`init`, `add`, `list`, `create`), 2026-12-04

Scope: `cli/bin.mjs`, `cli/index.mjs`, `cli/create.mjs`, `docs/product/SPEC-COPY-IN-CLI.md`, `tests/cli/*`, the `src/easy-view/index.ts` and `src/native/theme.ts` edits, the `package.json` bin and files edits. Standard: CLI and local tools (no network unless documented, least-privilege file access, nothing sensitive in output or fixtures). Method: read the code, then attacked it in a temp dir (symlinks, hard links, odd config, traversal). Source not edited. Baseline: `npx tsc --noEmit` clean; `jest tests/cli tests/packaging.test.ts tests/agent-docs.test.ts` 7 suites, 110 tests green.

## Verdict: PASS (no P0, no P1). Three P2 hardening items, none blocking.

## Confirmed
- No network, no telemetry: only `node:fs`, `node:path`, `node:url`, `node:child_process`. No fetch, http, env reads, analytics words, no new runtime dependency (CLI-16 test also enforces this).
- One child process: `cli/create.mjs` `spawnSync(process.execPath, [create-app, ...args])`, argument array, no shell. `init`, `add` and `list` never import it. Bare names are validated by create-app (`../../evil` refused, nothing created).
- Writes stay inside the app: `--dir ../x`, `src/../../out/z`, absolute outside path, config `dir` of `../../etc`, `.`, empty, `..` are all refused before any write. A symlinked `building-blocks.json` pointing outside, or to a file inside the app, writes nothing. A symlinked dir or subfolder pointing outside is refused. Plan-then-write means a refusal on any file stops all writes. `--dry-run` writes nothing.
- Closure never writes tests, stories, fixtures or mocks (walker, not only allowlist). A self-import fails before any write.
- No secrets, emails, tokens or personal data in the new files, the run log or the spec (grep). Only the MIT copyright line, which is the intended notice.
- `src/easy-view/index.ts`: removing the type-only import and typing the frozen object `as const` changes no runtime behaviour; it is still consumed by `theme.ts` (line 81) where the shape is checked, and typecheck passes. `theme.ts` is a doc-comment edit only. Safe.

## Findings
- PS-R1 | P2 | Hard link write-through. If a destination file inside the copied folder is a hard link to a file outside the app, `add/init --overwrite` rewrites the shared inode, changing the outside file (reproduced: outside file replaced by the SPDX source). Needs prior local access to plant the link and `--overwrite`, so low. Fix: write to a temp name and rename, or refuse files with `nlink > 1`. Standard: CLI least-privilege file access.
- PS-R2 | P2 | Uncaught crash instead of a refusal. A dangling symlink at the dir or a destination file, or a symlinked `building-blocks.json` pointing at a missing file, makes `fs.realpathSync` throw an unhandled `ENOENT` with a Node stack trace (nothing is written, so it fails closed). A `building-blocks.json` dir containing a NUL byte crashes mid-run after `would write`/`write` lines for the first file (inside the app only). Fix: catch non-`Fail` errors in `main` and print one line; reject NUL in `resolveDir`; wrap the realpath in `assertInside`. Standard: ASVS-style fail closed with a clean error.
- PS-R3 | P2 | Defence in depth. `closure()` does not check that a resolved import stays under `src/`. A relative import like `../../package.json` in a source file would be copied to `<dir>/../package.json`, which is inside the app (outside the chosen folder). Today no source does this and the source is our own, but a one-line `rel.startsWith('..')` guard in `add()` (plus a test) removes the class. Also note: a config in a cloned repo can point `dir` at any app subfolder such as `.git/hooks`; files land under `<dir>/native/...` so it cannot place a named hook, accepted.

## Scheduled (not blocking)
- Add a test per PS-R1 to PS-R3 when fixed (failing test first).
- At release time (Chase's go): verify the tarball contents again after publish (SPEC cut: nothing published yet).

## Remaining risk
Fixed: none needed. Accepted: PS-R1 to PS-R3 (local, self-inflicted, fail closed or low impact). Needs Chase: nothing.

Safe to ship to the next people (merge to the branch): yes.
