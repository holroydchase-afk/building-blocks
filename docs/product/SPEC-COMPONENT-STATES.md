# SPEC-COMPONENT-STATES: one states rule for every interactive component

Written 2026-12-03 (staff-pm). Evidence: `docs/design/STATES-AUDIT-2026-12-03.md` (gap IDs GAP-1..GAP-13). Item 2 of Chase's gap study ("component states").

## Answer

Goal fit: this serves the CLAUDE.md contract "accessibility is the contract, not polish" (baseline tier: a label on every tappable control, visible word, 44 pt, text scaling, 4.5:1) and the Dec 1 direction change that the base kit is judged against Apple, Material and WCAG 2.2 for polish. A control that has no focus ring, looks enabled when it is not, or can be double-submitted fails that grader.

Buy, reuse, build or skip: reuse. The tokens (`STATE`, `FOCUS`, `extras.*`) and the test kit (`eachTheme`, `expectLabelled` in `src/native/__tests__/modes.tsx`) already exist; no library is added. The Untitled UI study card is reused for ideas only: `busy` on every interactive component (adopted), decorative icons hidden from screen readers (already true, `SystemIcon` kit:25-33, guarded by CS-27), disabled as opacity 50 (adopted in part, see below), size set sm/md/lg/xl (skipped, see Not doing).

## The rule (CS-1..CS-28)

One rule, applied to every interactive component in `src/native/kit.tsx` and `src/native/components/*.tsx`. "Covered controls" are the list in the per-component table below.

1. Pressed (CS-1..CS-3). iOS and web: opacity `STATE.pressedOpacity` (0.7), or, on a row or list surface, background `extras.pressedFill`. Android: ripple only, opacity stays 1. A disabled or busy control shows nothing when pressed. No literal `0.7` remains; one helper in `kit.tsx` supplies the style.
2. Disabled (CS-4..CS-8, CS-20). Every covered control takes `disabled`. It sets `accessibilityState.disabled`, removes `onPress` (Pressable `disabled`, so it also gives no haptic), and changes the look: fill `extras.disabledFill` where it has a fill, ink `c.muted` or `extras.disabledInk`, at 3:1 or better against its own fill and the page. No opacity on anything that carries text. `STATE.disabledOpacity` (0.4) applies only to non-text media (an image tile, an icon with no word). `softDisabled` (looks off, still reaches `onPress`) stays on Button only.
3. Busy (CS-9..CS-10). Action controls take `busy`: Button (has it), IconButton, FAB, MenuRow, Switch, Choice, and ErrorState's retry. Busy sets `accessibilityState.busy`, ignores presses, keeps the label and the size (no layout jump), shows the spinner. Fields do not take `busy`: the form's submit control does.
4. Focus (CS-12..CS-14). On web every covered pressable and field draws a ring through one hook: a `FOCUS.width` (2) border in `extras.focusRing`, or `extras.focusRingOnAccent` on an accent fill, clear at rest so focusing never shifts the words. Phones draw none (the phone has its own).
5. Error (CS-15..CS-19). Words, never colour alone: an alert node with the message, a 2 px `dangerText` edge, `aria-invalid`, and the message tied to the input so a screen reader on the input hears it (CS-15 states the exact props).
6. Toast time-boxing (CS-21, CS-22). A toast with an action or a danger tone stays until dismissed; one without lasts 5 s unless a screen reader is on.
7. Motion and scale (CS-23..CS-26). Under Reduce Motion nothing translates, rotates or scales; position changes cross-fade. Labels scale to 200 percent.
8. Drift guard (CS-28). A coverage test fails if a component exported from the components index is neither in the states table nor marked `n/a` with a reason.

Why not opacity 0.5 for disabled (the Untitled UI value): the kit has pinned "disabled stays readable" since the Slider contract (CG-12.5) and 40 theme-mode sets are contrast-tested; 50 percent over `c.muted` text falls under 3:1 in most sets. I kept the existing 0.4 token, not 0.5, and limited it to non-text media where there is nothing to read.

Rounding: no number is summed or shown in two places in this spec, so no rounding rule is needed.

## Edge cases the tests must cover

Disabled and busy together (busy wins, presses ignored); the same press twice in one render pass while busy (0 calls); `busy` going false then press (1 call); `disabled` toggled while pressed (no call on release); error set then cleared (alert gone, `aria-invalid` false, no hint); empty error string (no alert); all 40 theme/mode/contrast sets; Android and web as well as iOS; fake timers for the toast (never a real 5 s wait); a pinned system clock is not needed (no dates).

## Per-component fix list (mapped to audit gaps)

Split: Independent = touches only `kit.tsx`, `components/*.tsx` and tests, never `theme.ts` or `ThemeProvider`, and is visible without the system-accessibility plumbing. After-a11y = needs the phone's Reduce Motion, screen-reader or font-scale setting to matter.

| Component | Fix | Gap | Split |
|---|---|---|---|
| kit helpers | `pressedStyle`, `useFocusRing(focused, onAccent?)` (rewrite `useWebFocusRing` to FOCUS and extras), `disabledLook` | 1, 7, 9 | Independent |
| Button | focus ring, pressed helper, disabled fill from `extras.disabledFill` | 1, 7 | Independent |
| IconButton, MenuRow, ListRow, BackButton, ImageTile, AddTile, Chip, SearchField | `disabled` (and `busy` for IconButton, MenuRow), ring, pressed helper, Android no double feedback | 1, 2, 4, 7, 8 | Independent |
| Choice | visible disabled look for checkbox and radio, `busy`, ring | 1, 3, 4 | Independent |
| Switch | `busy`, pressed, disabled fill, ring tokens | 2, 4, 8 | Independent |
| Field, Textarea, PasswordField | `disabled`, error tied to input, ring tokens | 2, 5 | Independent |
| Select, DatePicker | trigger `disabled`, trigger pressed, error tied to input | 2, 5, 8 | Independent |
| OtpInput | `disabled`, error tied to input, ring tokens | 2, 5 | Independent |
| Menu, Popover trigger; Tabs; Link; Rating; Accordion; FAB | `disabled`, pressed helper (Tabs, Menu, Popover literal 0.7), FAB `busy` | 2, 4, 7, 8 | Independent |
| ErrorState | `retrying` prop wired to Button `busy`; one alert, not two | 4, 12 | Independent |
| Toast | action or danger stays until dismissed | 6 | Independent |
| Toast (screen reader on stays) | read `AccessibilityInfo.isScreenReaderEnabled` | 6 | After-a11y |
| SwipeableRow, Accordion, ImageViewer, Progress, kit tile | Reduce Motion: no transform animation, cross-fade instead | 10 | After-a11y (the setting must be read first; the code reads `theme.reduceMotion`, so it can be written and tested with the provider prop, but ships after) |
| `LABEL_SCALE_CAP` 2 (tokens.ts), 14 call sites | cap to 2, check layout at fontScale 2 | 11 | After-a11y (the accessibility series lists it; avoid a conflict) |
| Carousel, ImageViewer buttons, Avatar | ImageViewer Pressable `disabled`, pressed on ImageViewer buttons | 2, 8 | Independent |

## Not doing

- Size set sm/md/lg/xl (study card): the kit has one 44 pt baseline plus the opt-in Easy view preset; a size set means new target rules and a design review. Backlog, not now.
- A `busy` prop on fields: the submit control carries busy.
- Hover and focus-layer tinting (`hoverLayer`, `focusLayer`, `pressedLayer`, `disabledFill` fill states beyond what rows use): no persona asks for it; remove or keep as data, decided in M1.6.
- Edits to `theme.ts`, `ThemeProvider`, or the Reduce Motion and screen-reader plumbing: owned by the accessibility thread (SPEC-SYSTEM-ACCESSIBILITY).
- Device proof on VoiceOver and TalkBack: not claimable from jest; it stays "not yet verified".

## Biggest risk

Muted ink on `c.fill` may be under 3:1 in some of the 40 sets today (the existing test checks muted against the page only), so CS-5 may go red on Button itself. That is the point of the test; the fix is a token tweak in `extras.disabledInk` or `disabledFill`, which changes the seed token golden and so shows as a token diff to any app that syncs it: say so in the PR. (CS-11 and CS-19 are unused numbers, folded into CS-9 and CS-18.)

## Done definition (every public artifact the change makes stale)

`docs/design/STANDARDS.md` section 8 (Focus visible and Reduced motion rows), `docs/design/TOKENS-EXTRA.md` (`STATE` and `FOCUS` lines: say what uses them), the docs component pages and stories (add Disabled, Busy and Error stories per control), `docs/design/STATES-AUDIT-2026-12-03.md` (mark gaps closed), `HANDOFF.md` (Chase's). Three states, each recorded in HANDOFF: merged (jest 3x green, typecheck, lint), checked on web Storybook by hand (CS-14), checked on a phone with a screen reader (not yet; do not claim). Undo: each batch is its own PR, so a bad one is a revert PR.

## Next step

qa-tdd writes the failing tests for batch S1 (CS-1..CS-3, CS-12, CS-13, CS-28), session of 2026-12-04. Owner after that: engineer, same session cadence, one batch per PR.

lint-ok: SL-1 the rule's prose lists criteria by ID range; each ID has its own criterion line in the block.
lint-ok: SL-2 the empty case is covered by CS-18 (empty error string) and the busy-then-idle edge case; there is no list or total in this spec.
lint-ok: SL-4 this is a component rule, not a screen; no page height applies, and CS-24 covers the 200 percent text size by hand.
lint-ok: SL-7 no README, landing or store claim changes; the done definition lists the docs pages that go stale.

```spec
verdict: ready
bet: A staff-PM-grade reviewer tabbing and tapping through the kit on web and phone never meets a control with no focus ring, a disabled control that looks enabled, a double-submittable action or an error not tied to its input; it worked when the next scored reviewer round finds 0 states findings.
step: M1.1 | qa-tdd red tests and shared states helper in modes.tsx for pressed, focus and the coverage map (CS-1..CS-3, CS-12, CS-13, CS-28) | tests red for the right reason in all 40 sets | 1 session
step: M1.2 | engineer batch S1 pressed helper and one focus-ring hook across kit.tsx and components, literal 0.7 removed | CS-1..CS-3, CS-12, CS-13, CS-28 green 3x | 1 session
step: M1.3 | qa-tdd red then engineer green: disabled on every covered control and the disabled look (CS-4..CS-8, CS-20) | green 3x, CS-5 contrast holds in 40 sets | 1 session
step: M1.4 | qa-tdd red then engineer green: busy on IconButton, FAB, MenuRow, Switch, Choice, ErrorState retry (CS-9, CS-10) | green 3x | 1 session
step: M1.5 | qa-tdd red then engineer green: error tied to input in Field, Select, DatePicker, OtpInput (CS-15..CS-19), toast action and danger stay (CS-21) | green 3x | 1 session
step: M1.6 | ux-reviewer pass on web Storybook with Tab (CS-14) and decision on unused STATE layers | ux-reviewer finds 0 P1 on states | 0.5 session
step: M1.7 | after the accessibility series merges: Reduce Motion fades, screen-reader toast, label cap 2 (CS-22..CS-26) | green 3x with the provider flag, manual check at 200 percent | 1 session
criterion: CS-1 | auto | Given Chip, IconButton, MenuRow, ListRow, Tabs item, Menu trigger and Popover trigger enabled on iOS, when the style function is called with pressed true then opacity is 0.7 (STATE.pressedOpacity) and with pressed false then opacity is 1; a source scan finds 0 style literals of 0.7 in kit.tsx and components
criterion: CS-2 | auto | Given os "android", when Chip, IconButton and SearchField are pressed then opacity stays 1 and android_ripple is set
criterion: CS-3 | auto | Given a disabled Chip and a busy Button, when the style function is called with pressed true then opacity is 1 and 0 onPress calls follow fireEvent.press
criterion: CS-4 | auto | Given disabled on each covered control (IconButton, MenuRow, ListRow, Chip, SearchField, FAB, Link, Tabs item, Select, DatePicker, Menu and Popover triggers), when it is pressed then accessibilityState.disabled is true and onPress is called 0 times
criterion: CS-5 | auto | Given a disabled Button, IconButton and Chip in each of the 40 theme, mode and contrast sets, then contrast of its ink against its fill and against theme.c.bg is at least 3
criterion: CS-6 | auto | Given a disabled Button, Chip and Link, then the root and its Text have opacity 1; given a disabled ImageTile, then its image has opacity 0.4 (STATE.disabledOpacity)
criterion: CS-7 | auto | Given Choice kind "checkbox" and "radio" with disabled, then the title Text color is c.muted and accessibilityState is checked plus disabled true
criterion: CS-8 | auto | Given Button softDisabled with onPress as jest.fn, when pressed once then onPress is called 1 time and accessibilityState.disabled is true
criterion: CS-9 | auto | Given busy on Button, IconButton, FAB, MenuRow, Switch and Choice, when pressed twice then onPress is called 0 times, accessibilityState.busy is true and the label text is still in the tree
criterion: CS-10 | auto | Given ErrorState with retrying true, then its retry Button has busy true and 2 presses call onRetry 0 times; with retrying false one press calls onRetry 1 time and only 1 alert node exists
criterion: CS-12 | auto | Given os "web", when each covered pressable and field is focused then borderWidth is 2 (FOCUS.width) and borderColor is extras.focusRing (extras.focusRingOnAccent on the primary Button); after blur borderColor is transparent and borderWidth is still 2; given os "ios" then no ring style is present
criterion: CS-13 | auto | Given each of the 40 sets, then contrast of extras.focusRing against c.bg and c.surface is at least 3 and of extras.focusRingOnAccent against c.accent is at least 3
criterion: CS-14 | manual | Open web Storybook, press Tab through Button, IconButton, Choice, Chip, Field, Select inside a Card at the edge of a Screen -> the ring is fully visible on all 4 edges and nothing is clipped
criterion: CS-15 | auto | Given Field with error "Enter an email", then one node with role alert shows "Enter an email", the input has aria-invalid true and accessibilityHint "Enter an email", and on web aria-describedby equals the alert node id (the exact RN prop names are checked against the vendor page by the engineer before the test is final)
criterion: CS-16 | auto | Given Field with error, then borderWidth is 2 in c.dangerText and the words are visible, so the error is not colour alone; contrast of c.dangerText against c.bg is at least 4.5 in 40 sets
criterion: CS-17 | auto | Given Select, DatePicker, OtpInput, Textarea and PasswordField each with error "Required", then each repeats CS-15 with its own input
criterion: CS-18 | auto | Given Field rerendered with error "" or undefined, then 0 alert nodes exist, aria-invalid is false and accessibilityHint is undefined
criterion: CS-20 | auto | Given Field, Textarea, PasswordField and OtpInput with disabled, then, for all 4, editable is false, accessibilityState.disabled is true, the fill is extras.disabledFill, and PasswordField's Show button is disabled too
criterion: CS-21 | auto | Given fake timers and a Toast with an action, when 60000 ms pass then it is still shown; with tone "danger" and no action it is still shown; with no action and tone "info" it is gone at 5000 ms; with an action and durationMs 3000 it is gone at 3000 ms
criterion: CS-22 | auto | Given AccessibilityInfo.isScreenReaderEnabled resolves true, when 60000 ms pass then an info Toast without an action is still shown (after the accessibility series)
criterion: CS-23 | auto | Given LABEL_SCALE_CAP, then it is 2 and every label Text in IconButton, AppTabBar, Avatar and ImageViewer has maxFontSizeMultiplier of at least 2 (after the accessibility series)
criterion: CS-24 | manual | Set phone text size to 200 percent and open a story of IconButton and AppTabBar -> no label is clipped and every target is at least 44 pt
criterion: CS-25 | auto | Given ThemeProvider reduceMotion true, when SwipeableRow opens, Accordion toggles and Progress renders indeterminate then no Animated.timing call drives a transform or left value and the end state is reached with 0 ms duration
criterion: CS-26 | manual | With Reduce Motion on, open Accordion and swipe a row -> content cross-fades or appears at once, and 0 elements slide, rotate or scale
criterion: CS-27 | auto | Given each covered control with an icon, then the 1 icon host in each has accessibilityElementsHidden true (regression guard for the decorative-icon rule)
criterion: CS-28 | auto | Given the components index exports, then every exported interactive component is a key in STATE_COVERAGE with its pressed, disabled, busy, focus and error entries each set to a test name or "n/a: reason"; a new export with no entry makes the test fail
cut: Size set sm/md/lg/xl | needs new target rules and a design review; baseline 44 plus the Easy view preset covers the personas
cut: busy on fields | the submit control carries busy; fields use disabled
cut: Hover and focus layer tints | no persona asks for them; decide keep-as-data or delete in M1.6
cut: Edits to theme.ts and ThemeProvider | owned by the accessibility thread
risk: Muted ink on the disabled fill is under 3:1 in some of the 40 sets, so the disabled look must change | CS-5
risk: The accessibility pull request edits the same component files and the label cap | M1.7
risk: The RN prop that ties an error to an input is unverified on native | CS-15
risk: Merged is not checked: green jest does not prove focus or a screen reader on a device | CS-14
decision: Keep disabled readable (grey fill and muted ink, opacity 0.4 only on media) instead of the study card's opacity 50 on everything | recommend keep readable; I chose it, it matches the pinned Slider contract
handoff: qa-tdd | failing tests and the shared states helper for CS-1..CS-3, CS-12, CS-13, CS-28 first, then each later batch | red for the right reason in all 40 sets before any build
handoff: engineer | build batches M1.2 to M1.5 one PR each, then M1.7 after the accessibility series | each batch green 3x with typecheck and lint clean
handoff: ux-reviewer | tab and tap pass on web Storybook against CS-14 and the disabled and error looks | no P1 on states
handoff: architect | confirm the new helper hook and the optional busy and disabled props are additive in the public API | no breaking change in the export list
lane: ui
touches: non-live
```
