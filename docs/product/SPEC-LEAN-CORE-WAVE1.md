# SPEC-LEAN-CORE-WAVE1: archive old cycles and reviews, stop carrying studio-only scripts

Planning code CL. Source: the Dec 5 lean-core assessment (items 6 and 1 of 6; Chase picked all six, this is Wave 1 only). Scope shrank on Chase's call (Dec 6): the screenshots under `docs/runs` STAY; only `docs/cycles` and `docs/reviews` leave. Where text below says pngs or 6.4 MB leave, read it as not done. Not touched: themes, Easy view, PR 128, fruit-palettes. This spec changes no code.

## Goal fit
Serves the lean-core ask (smaller repo, less sync churn) and the hard rule that BB is the shared base, not the studio's tool shelf. Nothing here changes the published package (376 files, `files` already excludes both areas), so no consumer sees a difference. Done is judged on repo size and sync churn, not on consumer behaviour.

## Facts the assessment missed (checked in the repo)
- `docs/runs/` is the live write path: staff-pm, qa-tdd and ux-reviewer write run logs there, and `agent-memory` (and `agent-scorecard`, retired in PR B) read `docs/runs/*.md`. The folder must stay. Of its 6.9 MB, 6.4 MB is screenshots (`assets`, `shots-blocks`, `shots-site-pr4`, `shots-site-pr6`, one png); the 132 text logs are 656 KB.
- `.studio-sync.json` lists 43 scripts, not 53 (after PR B: 30 synced scripts, 11 BB-owned, 41 files in `scripts/`). Nine BB-own scripts are not in it: component-capture, component-packet, gen-llms, hearth-gate, site-base-check, site-code-check, site-pages, site-shots, smoke-create-app. The manifest also covers 11 non-script files (workflows, settings, ux references), out of scope.
- `check-private.mjs` carries a BB-only rule (fail on `ref-*.png`) that studio-agents does not have; the next sync overwrites it and a test goes red.
- No overlap: PR 128 and PR 129 touch no file under these folders or in `scripts/`.
- Real readers of the three folders: none in tests (comments only; `packaging.test.ts` PK-1 asserts they are absent from the pack). `docs/cycles/building-blocks/frozen.json` is verified by `eval-protocol verify`, which only the closed v1/v2 cycle uses. HANDOFF.md has 31 lines linking into them.

## Call: buy, reuse, build or skip
Item 6: **reuse git history** as the archive. A removal commit keeps every file reachable by sha; no second repo, no release asset (a 6 MB asset is a second thing to lose). Item 1: **skip building anything in BB**; the fix is a studio-agents manifest change plus one local delete.
I chose: remove the binaries, `docs/cycles` and `docs/reviews` (72 KB; the P2 findings in them are already in HANDOFF), keep the 132 text run logs and the `docs/runs/` folder (it is the agents' write path and the dedupe memory). That is a smaller cut than the ask: 6.9 MB of 7.5 MB goes.

## Item 1 split
**Stays in BB, synced (the agent kit the `.claude/agents` files and CI call):** agent-guard, agent-memory, agent-prompt.sh, check-agent-run, check-agent-runs.sh, check-agents.sh, log-agent-run.sh, check-handoff-status.sh, check-private, check-spec, spec-lint, check-qa-report, check-findings, check-story-entry, check-ux-run, stamp-run, qa-cycle, qa-run3, ux-flows, ux-issues, ux-recheck, ux-refs, ux-rules, ux-search, ux-shots, ux-state, and pipeline-run (named in the staff-pm agent text; kept until that text is edited upstream).
**Stays in BB, BB-owned (not synced):** site-base-check, site-code-check, site-pages, site-shots, component-capture, component-packet, gen-llms, smoke-create-app, hearth-gate.
**Studio-agents stops shipping (13; the first list had 16, and check-logs, check-triage and feedback-guard were kept shipped in studio-agents PR 256):** agent-scorecard, eval-miss-cases, eval-miss-score, eval-pipeline, eval-protocol, feedback-merge-check, portfolio-drift, product-review, release-train, studio-scorecard, studio-sync, triage-report, ux-build-eval. None is referenced by CI, tests, package.json or `.claude`; the only internal links are eval-pipeline to eval-protocol to studio-scorecard, all in the list.

## Paired studio-agents PR (opens first; BB's delete lands second)
1. Manifest: mark the 13 files studio-only so a new or existing target stops receiving them.
2. Sync: a `retired` list. On the next sync a target file on that list is deleted only if its hash equals the recorded hash, and removed from `.studio-sync.json`; a locally edited file is kept with a warning. Without this, BB's delete is restored by the next sync.
3. Upstream BB's `ref-*.png` rule into `check-private.mjs` and its test, so the hash matches.
4. The PR body lists, per product repo, what the next sync will delete (studio rule: say what a sync changes). Audit the other product repos for use of the 13 before merge; any user gets a named exception instead of deletion.
5. studio-agents `tests/check.sh` green. Not live, merges on green.

## Order (critical path)
1. M1.1 studio-agents PR above, merged. 1 session.
2. M1.2 qa-tdd writes the failing tests for CL-1..CL-6. 0.5 session.
3. M1.3 BB PR A (item 6): remove the binaries, `docs/cycles` and `docs/reviews`; add `docs/runs/README.md` and an archive note; repoint comments; HANDOFF pointer. 0.5 session. Independent of step 1, can go first.
4. M1.4 BB PR B (item 1): sync pulls the retired list, the 13 files go, `.studio-sync.json` drops them. After M1.1. 0.5 session.
5. M1.5 check after merge: a fresh sync run on BB is a no-op, release workflow still green. 0.5 session.
Next step: engineer or qa-tdd starts M1.2 on Mon 2026-12-07; the studio-agents PR is Chase-free.

## Acceptance criteria
| ID | Type | Given / when / then |
|---|---|---|
| CL-1 | auto | Given the tree after PR A, when files under `docs/cycles` and `docs/reviews` are counted, then 0 (pngs under `docs/runs` stay); `docs/runs/` still holds 132 md logs |
| CL-2 | auto | Given PR A, when `docs/runs` holds only README.md and one fixture log, then `agent-memory staff-pm pace` exits 0 with "no matches" (agent-scorecard was retired in PR B; `agent-memory` finding the one fixture log's finding replaces it) |
| CL-3 | auto | Given the full suite, when `npm test`, typecheck and lint run 3x, then 0 failures (PK-1, agent-docs, semanticDocs still pass) |
| CL-4 | auto | Given `llms.txt` and `AGENT.md`, when `gen-llms` regenerates them, then diff is empty and neither mentions `docs/runs`, `docs/cycles` or `docs/reviews` |
| CL-5 | auto | Given `git ls-tree` of the pre-removal commit recorded in `docs/runs/README.md`, when a listed removed path is read with `git show <sha>:<path>`, then exit 0 with non-empty output for 3 sampled paths (history reachable) |
| CL-6 | auto | Given PR B, when each of the 13 names is looked up in scripts, `.studio-sync.json`, CI, `package.json`, `.claude` and tests, then 0 hits, and the 9 BB-owned scripts plus the stay list all exist |
| CL-7 | auto | Given a target where a retired file's hash equals the recorded one, when studio-agents sync runs, then it is deleted and unlisted; given the file edited locally, then kept with a "kept, edited locally" warning (studio-agents test) |
| CL-8 | auto | Given BB after both PRs, when the sync runs twice, then run 2 reports 0 changes and `check-private` still fails a staged `ref-x.png` |
| CL-9 | manual | Open HANDOFF.md -> one line names the archive sha and says old links under the three folders resolve with `git show`; no new claim of device or live checks |

Rounding: no numbers are summed; sizes are quoted to 0.1 MB from `du`.

## Done means
- **Merged:** studio-agents PR, then BB PR A and PR B; each recorded in HANDOFF.md.
- **Checked after merge (separate state):** a sync run on BB is a no-op, the daily release run is green, the Pages deploy is unchanged. Until then HANDOFF says "merged, sync not yet verified".
- **Stale things updated:** HANDOFF.md (31 links and the pointer line), the PK-1 test comment, comments in tests and scripts naming `docs/cycles` or `docs/reviews`, `docs/RELEASING.md` if it names the folders, README.md of the cycle (moves with it), the assessment's "53 scripts" figure (it is 43 synced plus 9 BB-owned).
- Tag push is blocked from the cloud: the archive sha is recorded in the README; a tag is optional.

## Risks
- **Sync restores the deletes** (the main one): CL-7 and CL-8; BB PR B waits for the studio-agents merge.
- **Other product repos lose a script they use:** audit in the paired PR; named exceptions.
- **Lost dedupe memory:** kept, since the md logs stay (CL-2).
- **Dead links in old logs and HANDOFF:** accepted; CL-9 gives one recovery line.
- **A later `check-private` sync wipes the BB rule:** CL-8.

## Rollback
Revert the BB merge commit (files return from history); the studio-agents change reverts the same way and the next sync restores the 13 scripts. Nothing here is deployed by hand.

lint-ok: SL-2 the empty case is CL-2 (an empty docs/runs with one fixture log and 0 hits)

## Not doing (Wave 1)
Items 2 to 5 (single bin, token layers, optional peers, `blocks`), anything under themes or Easy view. Reason: they wait for PR 128 or are Chase's product calls.

```spec
verdict: ready
bet: Chase and the studio threads carry less in the repo; it worked when the repo drops 6.4 MB and 13 scripts and the next sync changes nothing
step: M1.1 | studio-agents PR: stop shipping 13 studio-only scripts, add the retired list, upstream the ref-png rule | CL-7 green and PR merged | 1 session
step: M1.2 | failing tests for CL-1 to CL-8 | red for the right reason | 0.5 session
step: M1.3 | BB PR A: remove binaries, cycles and reviews, keep run logs, add archive note | CL-1 to CL-5 green 3x | 0.5 session
step: M1.4 | BB PR B: pull the retired list, delete the 13 scripts | CL-6 and CL-8 green 3x | 0.5 session
step: M1.5 | after merge, verify a second sync is a no-op and the release run is green | CL-8 and HANDOFF line recorded | 0.5 session
criterion: CL-1 | auto | Given the tree after PR A, then files under docs/cycles and docs/reviews are 0, pngs under docs/runs stay, and 132 md logs remain
criterion: CL-2 | auto | Given an empty docs/runs (only README.md and one fixture log), then agent-memory exits 0 with "no matches" (agent-scorecard was retired in PR B)
criterion: CL-3 | auto | Given PR A, then npm test, typecheck and lint run 3x give 0 failures
criterion: CL-4 | auto | Given regenerated llms.txt and AGENT.md, then the diff is 0 lines and neither names docs/runs, docs/cycles or docs/reviews
criterion: CL-5 | auto | Given the archive sha in docs/runs/README.md, then git show of 3 sampled removed paths (cycles and reviews) exits 0 and prints a non-empty file
criterion: CL-6 | auto | Given PR B, then each of the 13 removed names has 0 references and the 9 BB-owned scripts exist
criterion: CL-7 | auto | Given a retired file whose hash equals the recorded one, then sync deletes it; given a locally edited copy, then it is kept with the warning "kept, edited locally"
criterion: CL-8 | auto | Given BB after both PRs, then a second sync reports 0 changes and check-private still fails a staged "ref-x.png"
criterion: CL-9 | manual | Open HANDOFF.md -> one line names the archive sha and the recovery command, with 0 claims of live or device checks
cut: Move run logs out of the repo | docs/runs is the agents' write path and the dedupe memory; nothing under docs/runs leaves
cut: Release asset or second archive repo | git history already keeps every file reachable
cut: Items 2 to 5 of the assessment | wait for PR 128 or need Chase's product call
cut: Deleting pipeline-run | named in the staff-pm agent text; revisit when that text changes upstream
risk: Next sync restores the deleted scripts | CL-7
risk: Another product repo uses one of the 13 | CL-6
risk: A later sync overwrites BB's check-private rule | CL-8
risk: Old links in HANDOFF and run logs go dead | CL-9
handoff: qa-tdd | failing tests CL-1 to CL-8 (BB side) and CL-7 (studio-agents side) | red for the right reason
handoff: engineer | studio-agents PR first, then BB PR A and PR B | CL-1 to CL-8 green 3x
handoff: privacy-security | confirm the archived screenshots held no personal data before they stay reachable only by sha | no P0 or P1
handoff: architect | review the sync-template change (manifest and retired list) | no P1
lane: config
touches: non-live
```
