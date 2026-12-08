# Plan review: SPEC-BLOCKS (Dec 4)

```plan-review
verdict: Fix first
seats: staff-pm-mentor, principal-engineer-mentor
reviewer: fresh-context
challenge: Everyone assumes these four blocks (sign-in, code entry, user menu, settings) are what app builders want first; no consumer screen is named and the bet is never measured by the plan's own tests.
good: Reuses existing components, keeps blocks callback-only with no auth or network, and pins hard cases (clock, rounding, double press, 320 pt at 200%). Checking Field prop gaps first (M3.1) stops block-level patches. Phone screen-reader checks are kept separate from "merged".
bad: 53 criteria across four blocks is about five sessions with no first user. The bet (unedited drop-in passes) has no test: criteria prove the blocks, not that anyone adopts them. Automated contrast and target checks can pass while real screen-reader use fails.
learn: Build one block against a named consumer first; adoption evidence, not criteria count, decides whether blocks 2 to 4 get built.
run: none: plan only, nothing runnable until M3.2 scaffolds src/blocks
PLN-R1 | Build SignInForm alone first, wired into one named MVP-o-matic screen, before VerifyCode, UserMenu, SettingsList | generated screen uses SignInForm unedited and passes a11y suite
PLN-R2 | Add a criterion measuring the bet: the consumer screen adds 0 new tokens or components and 0 edits to the block | criterion exists, automated, red first
```
