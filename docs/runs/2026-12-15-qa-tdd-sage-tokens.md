# qa-tdd 2026-12-15: review of SAGE-1..9 (SPEC-SAGE-TOKENS, branch duet/sage-tokens)

Start commit 2a5e38c (build). Pre-build red 1e1fdb7 `[qa:red]`: 191 fail, 2 pass (SAGE-4 focus width, SAGE-6 type sizes guard existing tokens); every failure is a missing export (SAGE_PALETTE undefined, paletteCss not a function, palettes.ts ENOENT, package export undefined), so red for the right reason.
Post-build a767d2f `[qa:post]`: 64 cascade tests resolve the sheet by specificity and source order for device light/dark x data-mode none/light/dark/auto x data-contrast none/more, for :root, .app, #shell and main; all pass, and dropping the dark high-contrast media block makes 8 fail.
BUG-1 red acc35ec `[qa:red BUG-1]` (5 fail), fix 9758d20 `[qa:fix BUG-1]` in src/native/palettes.ts only. sage.css golden unchanged.
Contrast: SAGE-2..4 cover light, dark and both high-contrast sets; a wider sweep found only disabled-foreground under 3:1 on muted, accent and popover, which WCAG exempts for inactive parts. Ring equals primary, but the 2px offset puts it on the page, where it is 8:1 or more.
typecheck, lint, jest 13645/0 x3 green. npm run test:scripts 277/3 x3: the 3 CL-5 tests need the archive commit (shallow clone); with CL-5 skipped 276/0 x3.

QA-R1 | P2 | src/native/palettes.ts paletteCss fontFamily | an unclosed quote or a blank font passed the safety check; the unclosed string makes a browser drop --bb-font-body and the first text size (fixed BUG-1) | src/native/__tests__/sageTokens.test.ts
QA-R2 | P2 | SPEC-SAGE-TOKENS paletteCss header | header is written as-is; spec silent on a header that is not one CSS comment or holds */, which breaks or injects CSS | none
QA-R3 | P2 | SPEC-SAGE-TOKENS high contrast | spec silent on the device increased-contrast setting (prefers-contrast: more); only data-contrast="more" gives the high-contrast set, so the OS setting alone does nothing | none
QA-R4 | P2 | scripts/tests/lean-core-wave1.test.mjs CL-5 | 3 CL-5 tests need the archive commit 7563347; in this shallow clone npm run test:scripts is 277/3 on all 3 runs | scripts/tests/lean-core-wave1.test.mjs

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: review of SAGE-1..9 tests and build (SPEC-SAGE-TOKENS), cascade, unsafe options, contrast
tool: agent-guard | ok | kill switch not tripped
tool: agent-memory | ok | searched palette contrast css cascade and font quote header; past BBT-3 header-shape note relates to QA-R2, nothing covers quote pairing
tool: Bash | ok | red commit checked in a worktree; typecheck, lint, jest and test:scripts 3x each with qa-run3
tool: qa-cycle | ok | verify --base 2a5e38c passed (post 1, BUG-1 red then fixed)
verdict: green
findings: 4
p0: 0
artifact: src/native/__tests__/sageTokens.test.ts
escalated: yes
escalation_reason: harness showed no token or cost count
```
