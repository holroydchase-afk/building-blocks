# qa-tdd 2026-12-20: post-build QA of the text-scale and right-to-left sweep (PR 198, branch duet/i380-scale-rtl-sweep, queue item abundance-town#380)

Start commit ade6a79 (build). Pre-build red 1da8792 (untagged, QA-R6): rerun in a scratch worktree at that commit, the sweep was 11 failed, 73 passed: SR-2 for the ten story files with one-sided left/right sides (AlertDialog, AppTabBar, Avatar, AvatarTile, DateStamp, DemoBar, Modal, Tiles, Toast, VideoPoster, for example "Toast/Open R1 View marginLeft auto") and SR-5 (results table not written), so red for the right reason. SR-0/1/3/4 are guards and passed before the build.
Post-build ff29284 `[qa:post]`: src/native/__tests__/scale-rtl-sweep-post.test.tsx, 14 tests. SR-POST-1/2 resolve every host style with react-native-web's own StyleSheet in both directions and require the physical sides to swap; on 1da8792 they fail for all ten fixed files (11 failed), on the build they pass. SR-POST-3 pins equal element counts in both directions so the sweep's row-reverse check never skips a story (it never did). SR-POST-4/5: 100% text and the Easy view preset at 200% find nothing the 200% standard run does not.
qa-cycle verify passes; gate fails only on the untagged build commit ade6a79 (QA-R6). No new bug needed a fix commit; the probe's findings below are product calls or sweep gaps.
Boundaries: text scale 100% and 200% covered (standard), 200% Easy view covered; above 200% (largest phone sizes) not covered; maxFontSizeMultiplier boundary is LABEL_SCALE_CAP = 2 (a cap of exactly 2 passes, below fails) as the sweep has it; not-a-number or negative caps not covered.
typecheck, lint, test:scripts (280/0) green 3x; sweep files 98/0 3x; full jest flaky: 14563/2 then 14565/0 twice (QA-R1), and 14565/0 in 2 extra runs.
Missing helpers: no tools/ directory; used scripts/ copies of qa-run3, qa-cycle, agent-guard, agent-memory, check-agent-run, check-qa-report (all present).

QA-R1 | P2 | jest full suite, qa-run3 run 1 | 2 tests failed in run 1 (14563/2, 395 s while other qa agents ran jest) and passed in runs 2 and 3 and in 2 extra runs with --json; qa-run3 keeps no failing test names, so the 2 tests are not identified; likely default 5 s timeouts under CPU load | none
QA-R2 | P2 | src/native/components/DemoBar.tsx row | the row is a plain View with maxHeight 44 (minTarget) holding the back link, the badge and Details; at 200% text the bordered badge needs about 46 and far more at the largest phone sizes, so words spill out of the bar; the sweep checks fixed heights only on Text and controls; demoBar.test.tsx pins maxHeight at most 48, so this is a product call | none
QA-R3 | P2 | PinPad dot 24, StepScale badge 32, Stepper mark 32 | fixed circles hold a digit or tick in footnote or subheadline text that outgrows the circle at 200% text; the sweep does not check a plain box with a fixed height; product call on the shape | none
QA-R4 | P2 | src/native/components/FeedCard author name | numberOfLines 1 outside a control, so a long name is cut at 200% text (still spoken whole); the sweep's S4 checks only text inside controls | none
QA-R5 | P2 | src/native/components/Textarea counter | textAlign right stays on the right on the web in right-to-left (react-native-web flips only start and end); a named instance of the filed gap that textAlign is not checked | none
QA-R6 | P2 | commits 1da8792 and ade6a79 | no [qa:pre] or [qa:fix] tags, so the ledger shows 0 pre-build tests and 2 untagged commits; red before the build was proven by rerunning the sweep at 1da8792 (11 failed for the right reason); not rewritten because both are on the remote | none
QA-R7 | P2 | iPhone, Android and a real browser in right-to-left | not run: start and end on phones and a dir=rtl page are unproven; jest proves react-native-web's own resolver only; needs a manual case on a device and a browser | none

```agentrun
date: 2026-12-20
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: post-build QA of PR 198 text-scale and right-to-left sweep (SR-0..SR-5), web mirroring, 100% and Easy view boundaries
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched scale rtl right-to-left start end; past Mosaic, Carousel, Tabs and Rating right-to-left notes, nothing covers web mirroring of start/end or fixed boxes at large text
tool: Bash | ok | pre-build red rerun at 1da8792 in a scratch worktree; probe over every story; typecheck, lint, test:scripts, sweep and full jest 3x each with qa-run3
tool: qa-cycle | ok | verify passed (post 4 declarations); 3 misses logged
tool: qa-cycle | failed | gate: untagged build commit ade6a79 touches product code and is on the remote, so it was not retagged (QA-R6)
verdict: flaky
findings: 7
p0: 0
artifact: src/native/__tests__/scale-rtl-sweep-post.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
