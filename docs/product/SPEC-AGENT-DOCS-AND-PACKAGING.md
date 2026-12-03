# SPEC-AGENT-DOCS-AND-PACKAGING: AGENT.md, llms.txt and a clean package

Source: project gap study (private), P0 "AGENT.md and llms.txt" and P1 "package it as a real library", plus intake #54 point 2 (decide dist or say source-only). Chase's overnight go (Dec 2, 11:57 PM): build the cheap P0s and the packaging fixes. No npm publish, no blocks layer.

Decision recorded here, not new: the package stays **source-only** (exports point at `src`, no `dist`). It stays `private: true` until Chase says go to publish. Reason: every consumer is an Expo or Metro app that compiles the source, the create-app bin already strips types itself, and a dist build would add a second code path to keep in step.

Two different checks go by "conformance gate" and this spec builds only the first. (1) A docs-drift test (AD-3, AD-4): fails when AGENT.md or llms.txt disagree with the code, so an agent never reads a stale rule. (2) The first consuming app's own tests must pass against each new Building Blocks version (QA-R12 in the master plan, per the coordinator); that needs a script that clones that app and runs its tests with this build, and is a separate item, not part of these two PRs. Chase (Dec 3): that app breaking for a day is acceptable, so (2) is lower priority than the accessibility work.

## PR 1: AGENT.md and llms.txt (AD-1..AD-6)

- AD-1 `AGENT.md` at the repo root: what the package is, install by tag, a table of every layer (one row per non-package.json `exports` subpath), how to theme, and the rules an agent must follow.
- AD-2 `llms.txt` at the repo root, written by `node scripts/gen-llms.mjs` (one line per layer and per `docs/components/*.md` page, summary taken from the page's "What it is for" paragraph). `node scripts/gen-llms.mjs --check` exits 1 when the committed file differs.
- AD-3 Conformance gate: a jest test checks that every `exports` subpath appears in AGENT.md, every component name exported from `src/native/index.ts` that has a docs page appears in llms.txt, and the generated file equals the committed one.
- AD-4 AGENT.md states the targets as 44 pt baseline and 48 pt with Easy view, and a test compares both numbers with `STANDARD_PRESET.minTarget` and the Easy view preset in `src/easy-view`.
- AD-5 No product words (the banned list in CLAUDE.md hard rules) and no advice to turn off font scaling in AGENT.md or llms.txt.
- AD-6 Both files carry no secrets or personal data (`scripts/check-private.mjs` passes) and are linked from README.md.

## PR 2: packaging (PK-1..PK-6)

- PK-1 `package.json` gets a `files` allowlist: `src` (without `__tests__`, stories and test fixtures), `create-app`, `docs` (without runs, reviews and cycles), `AGENT.md`, `llms.txt`, `README.md`, `LICENSE`, `NOTICE`. `npm pack --dry-run --json` lists nothing from `tests/`, `.storybook/`, `.rnstorybook/`, `.claude/`, `.github/`, `scripts/` or `index.js`.
- PK-2 The root `main` no longer points at the on-device catalog entry. The catalog app still starts (`expo export` as in CI passes).
- PK-3 A jest test runs `npm pack --dry-run --json` and asserts PK-1, plus that every `exports` target file is in the tarball.
- PK-4 The create-app smoke script installs the library through the allowlist (it already does with `--install-links`) and still passes.
- PK-5 `docs/GETTING-STARTED.md` gains "Publishing and local development": source-only and why, the two Metro settings for a sibling-folder setup, the publish steps (build is not needed; `private` stays until Chase's go).
- PK-6 HANDOFF.md records the version field and the tag in step (0.2.0 manifest, v0.3.0 release in notes) as an open item, because the tag could not be checked from the cloud.

```spec
verdict: ready
bet: agents and outside engineers can read, install and trust Building Blocks without surprises; proved by tests that fail on any drift
step: M1.1 | AGENT.md, gen-llms script, llms.txt, conformance test | AD-1..AD-6 green 3x | 1 session
step: M1.2 | files allowlist, entry point, pack test, getting-started section | PK-1..PK-6 green 3x and smoke passes | 1 session
criterion: AD-1 | auto | Given AGENT.md, then every non-package.json exports subpath appears in it (20 of 20)
criterion: AD-2 | auto | Given a changed docs/components page, when gen-llms --check runs, then it exits 1
criterion: AD-3 | auto | Given src/native/index.ts, then each component with a docs page appears in llms.txt (0 missing)
criterion: AD-4 | auto | Given the presets, then AGENT.md says 44 and 48 and both equal the code values
criterion: AD-5 | auto | Given both files, then 0 banned words appear
criterion: PK-1 | auto | Given npm pack --dry-run, then 0 files come from tests, .storybook, .rnstorybook, .claude, .github, scripts or index.js
criterion: PK-2 | auto | Given main removed, when expo export runs as in CI, then it exits 0
criterion: PK-3 | auto | Given the tarball list, then every exports target (20 of 20) is present
criterion: PK-4 | manual | Given scripts/smoke-create-app.sh, then it prints OK and exits 0
risk: an allowlist drops a file create-app or a layer needs | PK-3
risk: removing main breaks the on-device catalog | PK-2
risk: AGENT.md goes stale as layers are added | AD-3
cut: npm publish | waits for Chase's go
cut: dist build | source-only decision above
cut: blocks layer | no verdict from Chase yet
decision: Build the first consuming app gate (QA-R12) now or later? | later, after the accessibility work
handoff: qa-tdd | failing tests for AD-1..AD-6 | red for the right reason
```
