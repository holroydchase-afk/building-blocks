# qa-tdd run: A11Y-P2-12..17, motion, autofill and focus (Modal, ImageViewer, OtpInput, SensitiveField, InputGroup, FAB)

Branch duet/a11y-p2-motion, start commit 54ee2cf (cut from duet/a11y-web-focus, PR 178). Source: the P2 lines in docs/product/A11Y-CODE-FOLLOWUPS.md. Tests: src/native/__tests__/a11yP2MotionFixes.test.tsx (platform from the ThemeProvider os prop).

## Cycle
- A11Y-P2-12 Modal fade and the fade half of A11Y-P2-13 ImageViewer: not reproduced as bugs. `motionFor` keeps the `fade` kind under Reduce Motion (an opacity change, which Apple asks for), and existing tests MOTION-1 (smartInvertAndModalMotion.test.tsx) and AX-3 (imageViewer.test.tsx, systemAccessibility2.test.tsx) require `animationType: 'fade'` with Reduce Motion. Both docs pages already say so. Changing it would contradict those tests, so no test or fix (QA-R4).
- A11Y-P2-13 pan: red 60a57e1 (6 failed, 1 passed: no Pan buttons), fix 3624fc8.
- A11Y-P2-14 OtpInput web token: red 655da35 (expected one-time-code, got sms-otp), fix cb1fea2.
- A11Y-P2-15 SensitiveField web token: red 7dcc0f5 (2 failed, expected current-password, got password), fix 683440a. code and private were already valid web tokens (one-time-code, off).
- A11Y-P2-16 InputGroup: red 3fd1125 (40 of 40 combos: no outline when focused with an error), fix 049af6b.
- Post-build [qa:post] 65f504b: pan buttons in all 40 combos (4.5:1 word, edge 3:1), 200 percent text and Easy view, reset on a new picture, each edge disables only its own direction; autofill both directions (caller sms-otp kept on web, code off falls back); error outline: none without error (accent ring unchanged), none on phones, none when only the button addon is focused, label and error words gap at least outline width plus offset, size kept at 200 percent and Easy view.
- QA-R1 found post-build: PasswordField hard-coded autoComplete "password" on the web too; red a515137, fix 96e7136 (web default current-password, caller kept, phones unchanged).
- A11Y-P2-17 FAB: confirmed red by running the test unskipped (scrollPaddingBottom 0, wanted at least 60), then committed as it.skip with the options in its comment, ecb3d34 and fe361a6 (QA-R2). Not fixed: Screen and FAB are siblings with no shared provider, so a fix adds public API.

## Decisions (conservative, for Chase to confirm)
- ImageViewer pan words: "Pan left", "Pan right", "Pan up", "Pan down", new props panLeftLabel..panDownLabel. Shown only while zoomed, a row under Previous/Zoom/Next. "Pan left" shows more of the left side (the picture moves right). A quarter of the screen per press, three presses reach the edge; the button for a reached edge is disabled but readable. No web arrow keys (buttons are reached with Tab).
- OtpInput, SensitiveField, PasswordField: only the default changes on the web; a hint the caller passes is kept as given.
- InputGroup: the outline is added only when focused with an error; focus without an error keeps the accent border ring.

## Runs
- npm run typecheck: clean. npm run lint: 0 errors, 1 warning (Switch.tsx inline style, present on the start commit).
- jest x3 (qa-run3, --maxWorkers=1): 13883/0 13883/0 13883/0, green. A first qa-run3 attempt was stopped by the background time limit before printing; not a test result.
- site-a11y-notes x3 (qa-run3): 125/0 x3, green.
- npm run test:scripts once: 277 pass, 3 fail (CL-5 in lean-core-wave1, needs archive commit 7563347; shallow clone), 143 skipped.
- qa-cycle verify --base 54ee2cf: exit 1 on one reason only, "A11Y-P2-16: red commit 3fd1125 adds no test": the commit adds one it.each over 40 combos, which the DECL pattern does not count (QA-R3). History not rewritten.

Boundaries covered: pan at each of the four edges, pressing a disabled pan button, zoom out and a new picture reset the offset, 200 percent text, Easy view, all 40 theme combos, web vs iOS vs Android for every autofill default, caller hint kept and caller off replaced. Not covered: a window resize while panned (QA-R5), a real browser's autofill (no browser here), real VoiceOver and TalkBack reading of the pan buttons, right-to-left layout of the pan row.

## Misses (for the main session to log; miss add not run on this branch)
- pattern red-commit-it-each-uncounted: the A11Y-P2-16 red commit used only it.each, which qa-cycle verify does not count; next time put one plain it( beside an it.each in a red commit.

## Findings
QA-R1 | P2 | src/native/components/PasswordField.tsx | web default autoComplete was "password" (not an HTML token), same bug as A11Y-P2-15; fixed | src/native/__tests__/a11yP2MotionFixes.test.tsx
QA-R2 | P2 | src/native/components/FAB.tsx with kit Screen (web) | A11Y-P2-17 open: a small control focused under the FAB can be fully covered; needs an API decision (Screen fab prop, FabSpaceContext, or a ThemeProvider registry) plus scroll-padding-bottom; same root as the P3 floating tab bar line | src/native/__tests__/a11yP2MotionFixes.test.tsx
QA-R3 | P2 | scripts/qa-cycle.mjs DECL | verify counts only plain it( and test(, so an it.each-only red commit reads as "adds no test" | none
QA-R4 | P2 | docs/product/A11Y-CODE-FOLLOWUPS.md Modal and ImageViewer lines | A11Y-P2-12 and the fade half of A11Y-P2-13 contradict the repo motion rule and its tests; close or make a product call | none
QA-R5 | P2 | src/native/components/ImageViewer.tsx | a window that shrinks while panned keeps the old offset past the new edge until the next press or drag (pre-existing for drag) | none

```agentrun
date: 2026-12-15
agent: qa-tdd
product: Building Blocks
tier: supervised
model: claude-opus-5-5
tokens: 0
cost_usd: 0
input: A11Y-P2-12..17 from docs/product/A11Y-CODE-FOLLOWUPS.md (Modal and ImageViewer fade, ImageViewer pan, OtpInput and SensitiveField web autofill, InputGroup error focus, FAB focus obscured) on duet/a11y-p2-motion
tool: agent-guard | ok | kill
tool: agent-memory | ok | checked motion, reduce, fade, autocomplete, focus, FAB: batch 5 and 6 QA-R lines on the fade docs; nothing covered pan, autofill tokens or the error outline
tool: Bash | ok | red runs per bug, kept in the run notes above
tool: qa-run3 | ok | jest 13883/0 x3, site-a11y-notes 125/0 x3
tool: Bash | ok | typecheck clean, lint 0 errors; test:scripts 3 CL-5 failures from the shallow clone
tool: qa-cycle | failed | verify --base 54ee2cf: it.each-only red commit counted as no test (QA-R3)
tool: qa-cycle | failed | gate --base 54ee2cf: the QA-R3 verify reason and HANDOFF.md unchanged (the main session owns it)
tool: agent-guard | ok | cost
tool: check-agent-run | ok | this run log
verdict: green
findings: 5
p0: 0
artifact: src/native/__tests__/a11yP2MotionFixes.test.tsx
escalated: yes
escalation_reason: harness showed no token or cost count
```
