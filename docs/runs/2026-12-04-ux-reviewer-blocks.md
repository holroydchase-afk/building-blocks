# ux-reviewer, 2026-12-04: the 4 blocks (SignInForm, VerifyCode, UserMenu, SettingsList)

Hi Chase, I'm the ux-reviewer. I looked at the four new blocks and their stories (SPEC-BLOCKS M3.6) in Light and Dark.

**How it was seen.** Built Storybook (`storybook build`), served it locally and shot every non-docs Blocks story with the installed Chrome through Playwright: 320 pt wide, and "320 pt at 200%" emulated as a 640 px viewport with `body{zoom:2}` (this doubles layout, targets and text, but it is not the phone's own text-size setting, so every 200% claim is inferred, not seen on a device). Light and dark, full page. Shots: `docs/runs/shots-blocks/` (`<story>_320.png`, `<story>_320-200.png`, plus interaction shots). Interaction run: Delete account then Escape, Escape on the open menu, typed paste into the code boxes, empty submit. `scripts/ux-rules.mjs` ran on four stories: the only failure on each is G9 (0 h1), which does not apply to a block that sits inside an app's screen; no other rule failed. Measured: 0 sideways scroll in all 48 renders; 0 interactive element under 44 px tall; trigger 72x48. Pixel-sampled: Field fill vs page 1.10:1 light, 1.18:1 dark. Everything else (text contrast, spacing) is by eye and marked as such.

Personas (least tech-savvy first): a first-time signer-in on a cheap small phone with large text; an app builder (human or MVP-o-matic) dropping the block in unedited; the harshest critic (a designer who has used shadcn and Apple's sign-in screens).

## Verdict
Needs changes, visual score 7/10 (the 8/10 bar is missed by two P1s, both small and one-line fixes).
- First-time signer-in: can do every task; at 320 and 200% nothing clips or scrolls; the empty boxes are hard to find in light (UXR-R1).
- App builder: the blocks are drop-in; the Delete account button in SettingsList ships loud by default (UXR-R2).
- Harshest critic: "The sign-in boxes vanish and the delete button shouts. Otherwise it looks like somebody cared."

## Numbered walk, SignInForm at 320 pt (lowest-ranked persona)
1. Opens the screen, sees Email, Password, Forgot password, Sign in, Create account. Will they know what to do: yes, verb labels.
2. Looks for where to type. The Email and Password boxes are fill-only, 1.10:1 against the page in light; the label above carries it. Hesitation point (UXR-R1).
3. Taps Sign in empty: both boxes get a red edge and "Enter your email" / "Enter your password", focus lands in Email (confirmed in the run). Error is words plus edge, not color alone. Pass.
4. Wrong password: a Banner reads "Problem / Wrong email or password" above Sign in, in view of the button. Pass; the word "Problem" is generic (UXR-R5).
5. Busy: button greys, spinner, label stays "Sign in". Pass.

## Changes
| ID | Pri | Rule | Where | Problem | Fix |
|---|---|---|---|---|---|
| UXR-R1 | P1 | CONTRAST-2 + G4 + CLEAN-5 | SignInForm (Field and PasswordField), Light 320 and Dark 320 | The empty Email and Password boxes have no outline: pixel-sampled fill vs page is 1.10:1 light and 1.18:1 dark, under the 3:1 non-text edge that BLK-5 and CLAUDE.md require. VerifyCode's boxes are outlined, so two blocks on the same page look like different products | Give Field and PasswordField a 1 pt border in an edge token that is 3:1 against the page (the one OtpInput already uses); test at 3:1 over the 40 sets for the Field fill/edge |
| UXR-R2 | P1 | G2 + V1 + D3 | SettingsList footer "Delete account" (confirm set), both modes | A destructive action is drawn as the screen's one filled, full-width, salmon (dark) or red (light) button: the first thing the eye reads on a settings list is deletion. G2 says a destructive action is never the primary button | When `confirm` is set, use the secondary look with `c.danger` text ("Delete account" in danger ink on the quiet fill); keep the filled danger button only inside the AlertDialog. Dialog is fine as built: Cancel (Keep) has the focus on open (confirmed), title names the thing |
| UXR-R3 | P2 | V6 | SettingsList toggle, Dark and Light | The On switch has a teal thumb on a terracotta track: a third hue on a screen that otherwise has one accent. Seen in dark; inferred for light | Thumb takes the page or `accentInk` color, track keeps the accent |
| UXR-R4 | P2 | V4 + CLEAN-4 | SettingsList "Language" row (value kind) and SignInForm "Forgot password?" | "Language" starts 2 px left of "Account" and "Alerts" (x=30 vs 32 at 320; 60 vs 65 at 200%), "Forgot password?" starts 2 px right of the field edge (x=18 vs 16): two shared left edges broken | Value rows go through the same ListRow padding as the other kinds (the extra accessible View wrapper loses the inset); Link takes a negative start margin or the block gives it the field's gutter |
| UXR-R5 | P2 | G6 + D3 | UserMenu stories and panel | No story shows the closed Avatar trigger, which is the block's main visual (the shots show only the open panel, which hides it); on web the panel ends with a "Close" button below "Sign out", so Sign out is not the visual last item | Add `Closed` Light and Dark stories; on web with `os==='web'` hide the Close row (Escape and click-away already close it) |
| UXR-R6 | P2 | G6 | SignInForm Banner | A wrong password shows the title "Problem" over the message: a generic word for a person who only needs the message | Banner without a title, or a `labels.errorTitle` default of "Could not sign in" |
| UXR-R7 | P2 | W3 (BLK-18 manual) | SignInForm stories | BLK-18 asks for a 200-character email at 320 pt and 200%; no story has one (the stories use a short email), so the manual item cannot be run from Storybook. UserMenu's long-email story exists and passes (wraps, panel on screen) | Add a `LongEmail` story with a 200-character `initialEmail` |

## Cut list
- The web "Close" row in the menu (UXR-R5): remove on web; buys a clean last item, loses nothing (Escape and click-away).
- The "Problem" banner title (UXR-R6): remove; buys one fewer word.
- Nothing else: each block is one job, 3 to 5 groups on a first screen, 0 elements at 24 px or larger (the larger 34 px title is the SignInScreen story, not a block).

## Not seen (confirm with a real person or device, owed to M3.6)
VoiceOver and TalkBack reading order and the one-time announcements; focus returning to the trigger after Escape (menu closed, but I did not measure where focus went); the on-screen keyboard covering the Password field or Verify button (D1); real text-size 200% (emulated here); the real OTP autofill on a phone.

## For Chase
UXR-R1 and UXR-R2 are the only blockers; both are small. A phone check with VoiceOver and TalkBack is still owed before Hearth or MVP-o-matic adopt.

Hard rules checked: DARK-1 not verifiable (follows ThemeProvider; needs the system setting on a device), DARK-2 pass (dark palette is its own: coral accent, grey surfaces, not an inversion), DARK-3 pass (no images in the 4 blocks), DARK-4 pass (page rgb 19,18,16 and off-white text, no pure black or white), DARK-5 pass (menu panel and cards are told apart by a lighter surface and a hairline, not a shadow, in dark), DARK-6 pass (accent is a softened coral in dark vs the deep red in light), CLEAN-1 pass (SPACE tokens, roomy gaps, nothing touches an edge), CLEAN-2 pass (1 text family, Inter, from the theme), CLEAN-3 pass (accent terracotta, neutral greys, danger red; the teal switch thumb is the exception, UXR-R3), CLEAN-4 fail (UXR-R4), CLEAN-5 fail (UXR-R1, UXR-R2), CONTRAST-1 pass (ux-rules found no text-contrast failure in 4 stories; eyeballed error red and muted text read clearly on both pages), CONTRAST-2 fail (UXR-R1), CONTRAST-3 pass (errors carry words as well as red edges; Sign out and Delete carry words)

```findings
verdict: Needs changes
score: 7/10
UXR-R1 | P1 | CONTRAST-2+G4 | SignInForm Email and Password boxes, light and dark | Fill-only boxes measure 1.10:1 light and 1.18:1 dark against the page, below 3:1, while VerifyCode boxes are outlined | Add a 1 pt edge at 3:1 to Field and PasswordField and test it across the 40 sets
UXR-R2 | P1 | G2+V1+D3 | SettingsList footer Delete account, both modes | The destructive action is the screen's one filled full-width button and the first thing the eye reads | With confirm set use the secondary look with danger ink; keep the filled danger button in the dialog only
UXR-R3 | P2 | V6 | SettingsList toggle | Teal thumb on a terracotta track adds a third hue | Thumb in page or accentInk color, track stays accent
UXR-R4 | P2 | V4+CLEAN-4 | SettingsList value row and SignInForm Forgot password link | Left edges are 2 px off the shared edge | Route value rows through the same ListRow padding and give the Link the field gutter
UXR-R5 | P2 | G6+D3 | UserMenu stories and web panel | No closed-trigger story, and Close sits below Sign out on web | Add Closed Light and Dark stories and hide the Close row on web
UXR-R6 | P2 | G6 | SignInForm Banner | Generic title "Problem" above the message | Drop the title or default it to "Could not sign in"
UXR-R7 | P2 | W3 | SignInForm stories | BLK-18 manual check has no 200-character email story | Add a LongEmail story
```

```uxrun
date: 2026-12-04
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
flow: SignInForm, VerifyCode, UserMenu, SettingsList stories | phone |  docs/runs/shots-blocks
finding: UXR-R1 | P1 | CONTRAST-2+G4 | docs/runs/shots-blocks/signinform--light_320.png | Fill-only fields 1.10:1 light and 1.18:1 dark vs page | Add a 3:1 edge to Field and PasswordField
finding: UXR-R2 | P1 | G2+V1+D3 | docs/runs/shots-blocks/settingslist--errors-confirm-dark_320.png | Destructive action is the loudest filled button | Secondary look with danger ink when confirm is set
finding: UXR-R3 | P2 | V6 | docs/runs/shots-blocks/settingslist--dark_320.png | Teal switch thumb on terracotta track | Thumb in page or accentInk color
finding: UXR-R4 | P2 | V4+CLEAN-4 | docs/runs/shots-blocks/settingslist--dark_320-200.png | Value row and Forgot link 2 px off the left edge | Share ListRow padding and the field gutter
finding: UXR-R5 | P2 | G6+D3 | docs/runs/shots-blocks/usermenu--dark_320.png | No closed-trigger story; Close below Sign out on web | Add Closed stories and hide Close on web
finding: UXR-R6 | P2 | G6 | docs/runs/shots-blocks/signinform--error-light_320-200.png | Generic Problem title in the banner | Drop the title
finding: UXR-R7 | P2 | W3 | src/blocks/stories/SignInForm.stories.tsx | No 200-character email story for BLK-18 | Add a LongEmail story
verdict: Needs changes
rechecked: no
escalated: no
```

```agentrun
date: 2026-12-04
agent: ux-reviewer
product: Building Blocks
tier: advisory
model: claude-sonnet-5-5
tokens: 0
cost_usd: 0
input: SignInForm, VerifyCode, UserMenu and SettingsList stories, light and dark, 320 pt and 200% emulated, plus the additive native edits
tool: agent-guard | ok | kill ux-reviewer not tripped
tool: ux-rules | ok | 4 stories, only G9 (no h1) which does not apply to a block
verdict: Needs changes
findings: 7
p0: 0
artifact: docs/runs/2026-12-04-ux-reviewer-blocks.md
escalated: yes
escalation_reason: harness showed no token or cost count
```
