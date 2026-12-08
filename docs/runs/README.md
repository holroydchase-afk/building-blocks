# docs/runs

Run logs written by staff-pm, qa-tdd, ux-reviewer and the other agents. This folder stays: `agent-memory` and `agent-scorecard` read the md logs here, and agents write new ones here.

## Archive

On 2026-12-06 all of `docs/cycles` and the existing files in `docs/reviews` left the tree (agents keep writing new reviews to `docs/reviews`, and those stay) (the screenshots in this folder stay) (item 6 of the lean-core assessment, SPEC-LEAN-CORE-WAVE1). Git history is the archive. Every removed file is still reachable at this commit:

    7563347ed6f2e778ddea3975406ea859efe15ad5

Old links in the md logs and in HANDOFF.md that point into those folders no longer open in the tree. Read one with:

```sh
git show 7563347ed6f2e778ddea3975406ea859efe15ad5:<path>
```

Restore a whole folder (for example the cycles) with:

```sh
git checkout 7563347ed6f2e778ddea3975406ea859efe15ad5 -- docs/cycles
```

A shallow clone may not hold that commit: run `git fetch --unshallow` first.

## Removed paths (examples)

- `docs/cycles/building-blocks-2/CYCLE.md` (the closed v1/v2 cycle; its `frozen.json` went with it)
- `docs/cycles/building-blocks/CYCLE.md` (the v1 cycle file)
- `docs/reviews/2026-12-01-select-menu-ux.md` (early ux reviews; their P2 findings are in HANDOFF.md)
