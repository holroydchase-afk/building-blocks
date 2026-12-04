# qa-tdd, SPEC-BLOCKS, pre-build red (BLK-1..BLK-54)

Start commit ca14844. Tests only, in `src/blocks/__tests__/` (helpers.tsx, layer.test.ts, signInForm, verifyCode, userMenu, settingsList, matrix). Commit tagged `[qa:red BLK]`. No block built, no product file touched. Blocks load through `require('..')` at call time so each test fails on its own with "Cannot find module", not one suite failure.

Red: 423 failed, 1 passed of 424 (the pass is BLK-52 `gen-llms --check`, which is true today). tsc and eslint clean (2 `any` warnings suppressed).
Covered: BLK-1..6, 11..17, 21..25, 31..33, 41..45, 51..54, with edges (whitespace-only, throwing onSubmit, busy mid-input, NaN and negative seconds, 0/1/50 rows, pinned clock). BLK-18 and BLK-34 are manual; only an automatic half is tested.
Not covered: RTL mirroring, real layout (jest has no layout, so BLK-5 "0 clipped" is the numberOfLines check only), real focus return, VoiceOver and TalkBack, real Enter on web.
Memory: tool: agent-memory not run (not needed for a first pass). Guard only-tests flags the untracked SPEC-BLOCKS.md from before this run, not my commit.

QA-R1 | P2 | SPEC-BLOCKS BLK-15 | "Show password" vs PasswordField's label `${word} ${label}` gives "Show Password"; tests match case-insensitively | src/blocks/__tests__/signInForm.test.tsx
QA-R2 | P2 | SPEC-BLOCKS props | prop names for labels, VerifyCode `now`/`onChange`, UserMenu `onSignOut`/`defaultOpen`, SettingsList row and footer shapes, story folder `src/blocks/stories/` are not in the spec; pinned in helpers.tsx | src/blocks/__tests__/helpers.tsx
QA-R3 | P2 | BLK-13 | spec does not say whether the block guards a double press itself when busy is not yet set; only busy true is tested | src/blocks/__tests__/signInForm.test.tsx
QA-R4 | P2 | BLK-24 | "entering a digit clears the error state via onChange" is ambiguous (controlled or not); tested only that onChange fires | src/blocks/__tests__/verifyCode.test.tsx
QA-R5 | P2 | BLK-11 | focus-to-email is asserted via TextInput.State.focusTextInput spy, which may not match how the mock input focuses | src/blocks/__tests__/signInForm.test.tsx

```agentrun
date: 2026-12-04
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: failing tests for SPEC-BLOCKS BLK-1..BLK-54
tool: agent-guard | ok | kill qa-tdd
tool: agent-guard | failed | only-tests flags the untracked SPEC-BLOCKS.md, not my commit
tool: agent-memory | ok | skipped, no prior blocks findings (new feature)
tool: Bash | ok | ran npx jest src/blocks (red), tsc, eslint
verdict: red
findings: 5
p0: 0
artifact: src/blocks/__tests__/signInForm.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
