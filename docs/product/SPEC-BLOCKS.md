# SPEC-BLOCKS: a first set of 4 ready-made blocks (CL-M3, planning code BLK)

Source: Chase via the coordinator (Dec 4): shadcn and RN Reusables ship BLOCKS (sign-in, user menu, settings screen) built from their components; Building Blocks has none. Read first: `CLAUDE.md` ("Accessibility is the contract", "Tokens are pure data", "no product words", "No network"), `docs/product/SPEC-NATIVE-LAYER.md`, `AGENT.md`, `scripts/gen-llms.mjs`, `docs/design/ACCESSIBILITY-MAP.md`.

**Goal fit:** serves the Dec 1 direction change (base kit targets mainstream consumer apps: HIG 44, Material 3 48, WCAG 2.2) and the MVP-o-matic need for a first screen without hand-wiring; it does not touch Easy view. Today's HANDOFF line "No blocks layer" (Dec 3) becomes stale and is replaced.
**Call: build** (nothing to buy or reuse; shadcn and RN Reusables blocks are web or NativeWind code). Reuse every existing component: `Field`, `PasswordField`, `Link`, `Button`, `Banner`, `OtpInput`, `Avatar`, `Menu`, `GroupedSection`, `ListRow`, `Switch`, `AlertDialog`.
**Bet:** an app builder (human or MVP-o-matic agent) believes a block is safe to drop in without an accessibility review. It worked when a generated app uses a block unedited and passes the same a11y suite as the kit, and the 4 blocks add 0 new tokens or components.

## Shape (decided, challenged, kept)
- New layer `src/blocks/`, one self-contained file per block, `index.ts` exports all. Exposed as `@holroyd/building-blocks/blocks`. Each block has exactly one import line from `'../native'` (a copy-in CLI later copies one file). Blocks take callbacks, own no auth logic, no network, no navigation.
- All words are props with plain English defaults. Colors and sizes only from `theme.c`, `theme.extras`, `theme.minTarget` and `SPACE`; no literals.
- Challenge, one: "Enter submits on web" and autofill hints depend on what `Field` and `PasswordField` already forward (`autoComplete`, `textContentType`, `returnKeyType`, `onSubmitEditing`). Step M3.1 checks this first. If a prop is missing, the block cannot patch around it inside a block file; the gap goes to a one-line `Field` change in its own PR (not built here).
- Challenge, two: the VerifyCode cooldown needs an injectable clock (`now` or a ticking hook prop) so tests pin time; the default uses real timers.
- Rounding rule: the countdown shows whole seconds, rounded up (`ceil`), 0 shows "Resend code" enabled. Announcements are text strings, never numbers composed from two roundings.

## Critical path
Sizes are one-hour sessions. Plan sanity check (M3.1) comes before any test is written.

## Acceptance criteria (each needs a failing test first; matrix = the 40 theme sets x light/dark x normal/high contrast, as `themes.test.ts` CL-7)
**Layer and contract (BLK-1 to BLK-6)**
- BLK-1 `@holroyd/building-blocks/blocks` resolves in package.json exports and `index.ts` exports `SignInForm`, `VerifyCode`, `UserMenu`, `SettingsList`.
- BLK-2 Source scan of each `src/blocks/*.tsx` (not tests, not stories): exactly one import from `'../native'`, no other relative or package import except `react` and `react-native`; it fails on `from '../native/components/Field'`.
- BLK-3 Scan finds 0 color literals (`#fff`, `rgb(`), 0 numeric `fontSize`, `width`, `height`, `padding`, `margin`, `borderRadius` literals other than 0 and 1 hairline, 0 `allowFontScaling={false}`, 0 `fetch`/`XMLHttpRequest`, 0 `hearth|family|photo|grandparent`.
- BLK-4 Every tappable (`Pressable`, `Button`, `Link`, `Switch`, menu item) rendered in each block has a non-empty `accessibilityLabel` or a visible name, and a hit area of at least `theme.minTarget` (44 base, 48 Easy) in all 40 sets.
- BLK-5 Text and icon contrast in each block at 4.5:1 text, 3:1 non-text edges, in the whole matrix; a render at fontScale 2.0 and width 320 has 0 clipped labels (no `numberOfLines={1}` on label text) and no horizontal overflow.
- BLK-6 With `reduceMotion` on, 0 animations start (no timing or spring call); with it off, motion uses `theme.motion` durations only.

**SignInForm (BLK-11 and up)**
- BLK-11 Given empty email and password, when Sign in is pressed, then `onSubmit` is not called and an error "Enter your email" shows on the email field and "Enter your password" on the password field, and focus moves to the email field.
- BLK-12 Given email "ab" (no domain dot), when submitted, then error "Enter a valid email" shows and `onSubmit` is called 0 times; given " ada-test.example " (spaces), then `onSubmit` receives `{ email: "ada-test.example", password }` trimmed.
- BLK-13 Given valid input, when Sign in is pressed twice quickly, then `onSubmit` is called 1 time while `busy` is true; the button shows a spinner, has `accessibilityState.busy` true and `disabled` true, and fields are not editable.
- BLK-14 Given `error="Wrong email or password"`, then a Banner with that text renders above the button with role alert and announces once; given a rerender with the same text, 0 new announcements.
- BLK-15 Email field has `keyboardType="email-address"`, `autoCapitalize="none"`, `autoCorrect={false}`, `textContentType="username"`, `autoComplete="username"`; password field has `textContentType="password"`, `autoComplete="current-password"`, `secureTextEntry` true until the show control is pressed; show/hide has the label "Show password" / "Hide password".
- BLK-16 On web, pressing Enter in either field when valid calls `onSubmit` once; Enter in the email field moves to the password field first on native (`returnKeyType="next"` then `"go"`).
- BLK-17 "Forgot password?" renders only when `onForgotPassword` is given and calls it; "Create account" renders only when `onCreateAccount` is given; with neither, 0 extra tappables. All labels overridable by `labels` prop (a `labels={{ submit: "Entrar" }}` renders "Entrar").
- BLK-18 `initialEmail` of 200 characters at 320 pt width and 200% text wraps or scrolls inside the field and the button label stays whole (manual story check too).

**VerifyCode (BLK-21 and up)**
- BLK-21 Given `length=6`, when the 6th digit is entered, then `onSubmit("123456")` fires once; Verify button is disabled with fewer than 6 digits; pasting "12 34-56" fills "123456".
- BLK-22 Given `resendSeconds=30` and a pinned clock, then Resend shows "Resend code in 30 s" and is disabled at t=0; at t=29.1 s it shows "Resend code in 1 s"; at t=30 s it is enabled and `onResend` can fire; pressing it restarts the cooldown at 30 and calls `onResend` once, a second press during cooldown calls 0 times.
- BLK-23 Accessibility announcements: exactly 1 polite announcement at cooldown start ("You can ask for a new code in 30 seconds") and 1 when it ends ("You can ask for a new code now"); across a 30 s pinned run there are 2 announcements, never one per tick; the visible number updates but the node is not a live region.
- BLK-24 Given `error="That code is not right"`, then the error line renders with role alert, the boxes show the error edge (not color alone: icon or text present), and entering a digit clears the error state via `onChange`.
- BLK-25 `busy` disables Verify and the boxes; `autoComplete="one-time-code"` and `textContentType="oneTimeCode"` are set on the input; `resendSeconds=0` makes Resend enabled at once; negative or NaN values are treated as 0.

**UserMenu (BLK-31 and up)**
- BLK-31 The trigger is an Avatar with `accessibilityLabel` "Account menu, {name}" (default pattern, overridable), `accessibilityRole="button"`, `accessibilityHint` "Opens a menu", and target at least `theme.minTarget`.
- BLK-32 Opening shows a header with name and email (both text, not buttons), then `items` in order, then "Sign out" last with the danger tone (`theme.c.danger`, not color alone: label text). Given `name=""`, the Avatar shows initials from the email's first letter and the header shows only the email; given both empty, the header is omitted.
- BLK-33 Escape (web) and Android back close the menu and return focus to the trigger; selecting an item calls its `onPress` once and closes the menu; a disabled item calls 0 times.
- BLK-34 A long email address at 320 pt and 200% text wraps inside the menu panel with no clipping and the panel stays on screen.

**SettingsList (BLK-41 and up)**
- BLK-41 `sections=[{ title, rows }]` renders one GroupedSection per section with the title as a header (accessibility header role) and rows in order; zero sections renders nothing and an empty `rows` section is skipped.
- BLK-42 Row kinds: `link` (chevron, role button, calls `onPress`), `toggle` (Switch, label bound, `value` and `onValueChange`, accessibilityState checked), `value` (label plus read-only value, one combined accessibility label "Language, English"). Toggling twice calls `onValueChange(true)` then `onValueChange(false)`.
- BLK-43 Given `footerAction={{ label: "Delete account", confirm: {...}, onConfirm }}`, then pressing it opens an AlertDialog with a Cancel and a danger confirm button; Cancel calls `onConfirm` 0 times, confirm calls it once, and the dialog closes; Cancel is the default focus.
- BLK-44 A footer action without `confirm` (Sign out) calls `onPress` directly once; a 50-row list scrolls (virtualized or ScrollView) with no row under `theme.minTarget` tall.
- BLK-45 Every row is at least `theme.minTarget` tall at 200% text, and a disabled row is dimmed through `disabledFill`/`disabledInk` and not focusable.

**Stories, docs, drift (BLK-51 and up)**
- BLK-51 Each block has a Storybook story file exporting Light and Dark stories (the `DARK`, `LIGHT` helpers in `src/native/stories/helpers`), plus a story for the error and busy states; a test fails when a block has no story or no Dark story.
- BLK-52 `docs/blocks/<Name>.md` exists for each block with the headings the components pages use (`## What it is for`, props, accessibility, example); `node scripts/gen-llms.mjs --check` exits 0 and `llms.txt` has a `## Blocks` section with 4 lines, and `./blocks` appears in the layers list; `AGENT.md` layers table has one row for `./blocks` (agent-docs test AD-x must pass for it).
- BLK-53 `HANDOFF.md` has a dated Blocks entry, the stale "No blocks layer" line is removed or reworded, and the `files` allowlist test (PK) still passes with `src/blocks` shipped but stories and tests excluded.

## Edge cases the tests must pin
Empty, whitespace-only and over-long text; the same press twice; `busy` flipping mid-input; a pinned clock (never today's date); RTL (chevron and start addons mirror); web without a native modal; failed or empty callbacks (a throwing `onSubmit` must not unmount the form); a long localized label at 200%; zero, one and 50 rows.

## Not now
No auth providers, no OAuth or "Continue with" buttons, no profile editing, no navigation or routing, no sign-up form, no password-strength meter, no avatar upload, no copy-in CLI (blocks stay CLI-ready only), no Easy-view variants beyond what `theme.minTarget` gives.

## Release gates (merged, built, checked are different)
Merged: all BLK criteria green 3x, lint, typecheck, `check-private`. Documented: docs pages, AGENT.md, llms.txt, HANDOFF. Not claimed until a person does it: VoiceOver and TalkBack on a phone for all 4 blocks, real-keyboard Enter on web, 200% text on a small phone. Hearth and MVP-o-matic adopt only after that; no npm publish.

## Rollback and waivers
Rollback: revert the merge commit; no npm publish happens, so nothing live changes. Pinned apps are unaffected until they bump.
lint-ok: SL-6 blocks hold no auth logic and no accounts; they only call callbacks, so a signed-out or other-user case does not exist here
lint-ok: SL-7 no README or landing claim changes; AGENT.md and llms.txt are checked by BLK-52


Plan review (docs/runs/2026-12-04-plan-review-blocks.md, Fix first): PLN-R2 taken (BLK-54 measures the bet). PLN-R1 taken in order, not in scope: SignInForm is built, proved by BLK-54 and merged-ready first (M3.2), then the other three; Chase's ask names 3 to 4 blocks, so scope stays.

```spec
verdict: ready
lane: ui
touches: non-live
bet: App builders and MVP-o-matic believe a block can be dropped in unedited without an accessibility review; it worked when a generated app uses a block unedited and passes the same a11y suite, with 0 new tokens or components added
step: M3.1 | Plan sanity check: confirm Field, PasswordField, Button busy, Banner, OtpInput, Menu, GroupedSection, Switch, AlertDialog forward the props the criteria need; list any gap; confirm the theme test matrix helper can be reused | gap list written in the PR body, 0 gaps built inside blocks | 0.5 session
step: M3.2 | Layer scaffold: src/blocks index, package.json exports, one-import contract and source-scan tests, stories helper | BLK-1 to BLK-3 green | 1 session
step: M3.3 | SignInForm and VerifyCode with tests, stories, docs pages | BLK-11 to BLK-18, BLK-21 to BLK-25 green 3x | 1 session
step: M3.4 | UserMenu and SettingsList with tests, stories, docs pages | BLK-31 to BLK-34, BLK-41 to BLK-45 green 3x | 1 session
step: M3.5 | Matrix a11y tests, AGENT.md, gen-llms Blocks section, llms.txt, HANDOFF | BLK-4 to BLK-6 and BLK-51 to BLK-53 green, gen-llms --check exits 0 | 1 session
step: M3.6 | ux-reviewer pass on the 4 stories in Light and Dark, then device check by a person | no P0 or P1; VoiceOver and TalkBack checked on a phone | 1 session
criterion: BLK-1 | auto | Given package.json exports, then "./blocks" resolves to src/blocks/index.ts and the index exports 4 names: SignInForm, VerifyCode, UserMenu, SettingsList
criterion: BLK-2 | auto | Given each src/blocks source file, then it has 1 import from "../native" and 0 other relative imports; a file importing "../native/components/Field" fails
criterion: BLK-3 | auto | Given the block sources, then the scan finds 0 color literals, 0 numeric size literals, 0 allowFontScaling false, 0 fetch calls and 0 product words
criterion: BLK-4 | auto | Given all 40 theme sets in light and dark, then every tappable in each block has a label and a hit area of at least theme.minTarget
criterion: BLK-5 | auto | Given the matrix, then text is 4.5:1 and non-text edges 3:1, and at fontScale 2.0 and width 320 there are 0 clipped labels
criterion: BLK-6 | auto | Given reduceMotion on, then 0 animations start in any block
criterion: BLK-11 | auto | Given empty email and password, when Sign in is pressed, then onSubmit is called 0 times and "Enter your email" and "Enter your password" show
criterion: BLK-12 | auto | Given " ada-test.example " and a password, when submitted, then onSubmit gets email "ada-test.example"; given "ab", then "Enter a valid email" shows and onSubmit is called 0 times
criterion: BLK-13 | auto | Given valid input and busy true, when Sign in is pressed twice, then onSubmit is called 1 time and the button is disabled with busy state
criterion: BLK-14 | auto | Given error "Wrong email or password", then a Banner with that text announces 1 time and a rerender with the same text announces 0 more times
criterion: BLK-15 | auto | Given the form renders, then the email field has textContentType "username" and keyboardType "email-address" and the password field has autoComplete "current-password"
criterion: BLK-16 | auto | Given valid input on web, when Enter is pressed in the password field, then onSubmit is called 1 time
criterion: BLK-17 | auto | Given labels={{ submit: "Entrar" }} and no onForgotPassword, then "Entrar" renders and 0 Forgot password links exist
criterion: BLK-18 | manual | Open the story at 320 pt with 200% text and a 200-character email -> the button label and error text stay whole, no horizontal scroll
criterion: BLK-21 | auto | Given length 6, when "123456" is pasted as "12 34-56", then onSubmit is called with "123456" 1 time
criterion: BLK-22 | auto | Given resendSeconds 30 and a pinned clock, then at t=29.1 s the label is "Resend code in 1 s" and at t=30 s Resend is enabled and a press calls onResend 1 time
criterion: BLK-23 | auto | Given a 30 s pinned run, then exactly 2 polite announcements are made, never 1 per second
criterion: BLK-24 | auto | Given error "That code is not right", then the error line has role alert and the boxes show the error edge with text, not color alone
criterion: BLK-25 | auto | Given resendSeconds NaN or -5, then Resend is enabled at t=0; given busy, then Verify and the boxes are disabled
criterion: BLK-31 | auto | Given name "Ada", then the trigger has label "Account menu, Ada", role button and a hit area of at least theme.minTarget
criterion: BLK-32 | auto | Given the menu is open, then the header shows name and email, items follow in order and "Sign out" is last with the danger tone; given name "" the Avatar shows 1 initial from the email
criterion: BLK-33 | auto | Given the menu is open, when Escape is pressed, then it closes and focus returns to the trigger; a disabled item calls its onPress 0 times
criterion: BLK-34 | manual | Open the menu at 320 pt and 200% text with a 50-character email -> the email wraps and the panel stays on screen
criterion: BLK-41 | auto | Given 2 sections and 1 empty section, then 2 GroupedSections render with header roles and the empty one is skipped
criterion: BLK-42 | auto | Given a toggle row, when pressed twice, then onValueChange is called with true then false; a value row reads "Language, English" as 1 label
criterion: BLK-43 | auto | Given a footer action with confirm, when pressed then Cancel, then onConfirm is called 0 times; when pressed then confirm, then it is called 1 time
criterion: BLK-44 | auto | Given a footer action without confirm, when pressed, then onPress is called 1 time; given 50 rows, then each row is at least theme.minTarget tall
criterion: BLK-45 | auto | Given a disabled row at 200% text, then it uses disabledFill and disabledInk, is not focusable and calls onPress 0 times
criterion: BLK-51 | auto | Given the 4 blocks, then each has a story file with a Light and a Dark story, and a block with no Dark story fails the test
criterion: BLK-52 | auto | Given docs/blocks has 4 pages, then gen-llms --check exits 0 and llms.txt has a "## Blocks" section with 4 lines
criterion: BLK-54 | auto | Given a sample SignInScreen story composed of Screen, Txt and SignInForm only, then it adds 0 new tokens or components, makes 0 edits to the block, and passes the BLK-3 a11y matrix
criterion: BLK-53 | auto | Given the packaging test, then src/blocks ships and its stories and tests do not; HANDOFF.md has a Blocks entry and no "No blocks layer" line
cut: Auth providers and OAuth buttons | auth logic and vendors are out of scope; blocks take callbacks
cut: Profile editing and avatar upload | needs media and a backend, not a first-set block
cut: Navigation and routing | blocks never own routes; the app wires callbacks
cut: Copy-in CLI | no CLI exists yet; the one-file, one-import shape keeps blocks CLI-ready
cut: Sign-up form and password-strength meter | not asked; a 5th block waits for adoption evidence
risk: Field or PasswordField lacks a forwarded autofill, returnKeyType or submit prop, tempting a patch inside a block | M3.1
risk: Countdown tests flake on real timers or announce every second | BLK-23
risk: A block passes in light but fails contrast or 44 pt in one of the 40 sets or high contrast | BLK-5
risk: Blocks pass tests but nobody has used them on a phone with a screen reader | M3.6
decision: Resend cooldown default | 30 seconds, overridable by a prop
decision: Is "Create account" in SignInForm a plain Link or a secondary Button | a secondary Button (44 pt target), label overridable
handoff: qa-tdd | failing tests for BLK-1 to BLK-53 incl. source scans and the matrix | red for the right reason, no weakened floors
handoff: engineer | build M3.2 to M3.5 once red | BLK criteria green 3x, lint, typecheck, check-private clean
handoff: ux-reviewer | review the 4 stories in Light and Dark at 320 pt and 200% text | no P0 or P1 in docs/runs
handoff: privacy-security | confirm no network, storage or logging in blocks | none needed beyond a scan, 0 findings
```
