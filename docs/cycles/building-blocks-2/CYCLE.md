# Cycle: building-blocks-2 (2026-12-01)
Status: scope (rubric, grader prompt and units frozen Dec 1; nothing scored yet)
Target: holroydchase-afk/building-blocks. v1 = 8b242d8, v2 = 7729a26 (origin/main). Cycle id: building-blocks-2. Owner thread: the coordinator's v1-to-v2 thread. Process: studio-agents `docs/v1-to-v2-cycle.md`.

## Why a new cycle
Cycle 1 (`../building-blocks/`) asked "which would a senior product engineer rather ship", and its checks rewarded bigger controls. Earlier agents and evals ran mostly on Hearth, where Easy view was baked in, so the bias was in the question, not the components. Chase's bar (Dec 1): the judge is a 35-year-old staff PM hiring manager who opens the product for about 5 seconds to a few minutes; it should look like Apple, Anthropic and Figma made it together; 9 of 10 products are for ordinary consumers; Easy view is Hearth-only and is not the base. The 44 pt baseline is correct and is not penalised here. Held-out of cycle 1 is spent under the old rubric, so this cycle re-splits.

## Rubric (frozen, sha in frozen.json)
Source: studio-agents `docs/product/SPEC-TOP-BAR-RUBRIC.md` at commit d0a9f5d8d142d45d29c248692ddfbba661f460dd (branch claude/project-thread-7wocle). Persona (Reader A), bias rules TBR-R1..R6 and the anchors for the component lanes come from it. Full text: `rubric.txt`.
1. Visual design lane (1 to 10, its anchors).
2. Interaction and states lane (its anchors).
3. Accessibility, mainstream lane (its anchors; 44 pt via theme.minTarget).
4. Token consistency count (mine; not in the spec).
5. Code health commands (mine).
6. Completeness: stories, docs page, tests 3x (mine).
7. State coverage count (mine).
8. Blind pairwise grader, model-graded until Chase's marks reach the bar.

Standards status: WCAG 2.2 values (target 24 CSS px AA, 44 AAA; text 4.5:1; non-text 3:1) are verified. Apple HIG 44 pt and Material 3 48 dp are UNVERIFIED; a separate agent is verifying them into `docs/design/STANDARDS.md` (the spec cites `docs/design/standards.md`; same file, case differs; not in this branch yet).

Differences kept from the spec: (a) calibration needs 80 percent agreement (TBR-R5) and also kappa 0.6; the stricter of the two applies. (b) The spec's four lanes for contracts, tests, story and honesty are not scored per component; lines 5 and 6 cover the component-level parts. (c) The spec's 3 votes per pair is kept, per order (6 per unit).

## Grader prompt (frozen)
`grader-prompt.txt`, sha256 `01ba675d1e29f1472bbd733222da018dc2863e96bf74a9852bf203340f379e9d`. `eval-protocol freeze` takes only prompts and rubric files, so the sha is recorded here; `sha256sum` must match before every grading run. It names no arm, version or tag, tells the grader not to prefer larger controls, and judges against Apple, Anthropic and Figma quality.

## Units (63) and the new split
Same 63 units as cycle 1 (`units.txt` has 66 lines: 63 units plus 3 comment lines). Rule: sha256 of `building-blocks-2:` plus the unit id, first byte; divisible by 3 goes to held-out, all others to dev. Result: 41 dev, 22 held-out (35%). Held-out is scored once, at step 5, never tuned on.

Held-out (22), all components: AddCard, BottomSheet, Button, Carousel, Chip, DatePicker, FAB, ImageTile, ImageViewer, KeyboardAvoidingForm, ListRow, Loading, MenuLine, MenuRow, OtpInput, PullToRefresh, Rating, Row, Slider, Stack, StickySectionList, Txt. Eight carry over from cycle 1's held-out (AddCard, Carousel, Chip, KeyboardAvoidingForm, OtpInput, PullToRefresh, Stack, StickySectionList); that is fine because the rubric and grader changed. `chat`, `create-app` and `tokens-themes` land in dev by the rule.

## Packet format and votes
Needs the packet builder (cycle doc Gap 1), built test first; until then lines 1 to 7 and reviewer scores only, "no blind pairwise yet". One packet per unit per arm, two montages:
- Montage A, phone: 390 px wide, light and dark side by side (large text was not captured in this cycle, so TBR-R3 is not met: a stated limit), default state plus the unit's key states (rubric line 7).
- Montage B, laptop: 1280 px, light only, default state in a realistic screen context.
Arm, version, commit and file names stripped; X/Y position set by the order. Each packet is judged in both orders, 3 votes per order = 6 votes per unit, Opus graders. 63 units x 6 = 378 grader calls for the full set (dev during rounds, held-out once). Majority of 6 decides; 3-3 is a tie.

## Chase's marks (the key)
One choice card cannot hold 20 image pairs. Lightest mechanism: one static marks page (a single HTML page, phone-friendly, generated with the packet builder, sample or generated data only) showing 20 blind pairs one per screen, each with three big buttons X / Y / Tie; at the end it shows one copy string like `XYTXY...` that Chase pastes back in one message. About 10 minutes, no accounts. Fallback if the page cannot be hosted: a Claude Doc with 20 pairs and a line to answer. Pairs: 20 drawn from dev units, random position, set before v2 grading so he cannot be steered. Calibration bar: 20 marks, 80 percent agreement and kappa 0.6 against the model majority. Below that, every claim says "model-graded only".

## Tags
v1: `8b242d8`. v2: `7729a26`. Tag names `v1/building-blocks-2/<date>` pending the same push block as cycle 1.

## Evidence
Hard counts: `v1/` and `v2/` here (not yet). Reviews, evals, marks: none yet.

## Rounds
| Round | Findings | Fixed | Open P0-P2 | PRs |
|---|---|---|---|---|
| (none yet) | | | | |

## Decisions to review / next step / blockers
- Decision: use the marks page, not a choice card. Recommend keep.
- Decision: re-split rather than reuse cycle 1 held-out. Recommend keep.
- Next (qa-tdd, next session): failing tests for the packet builder, then the 20-pair marks page.
- Blocker: `docs/design/STANDARDS.md` (Apple 44 pt, Material 48 dp) unverified.
