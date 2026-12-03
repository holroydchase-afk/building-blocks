# Component states audit, 2026-12-03

Read-only audit of every interactive or stateful component in `src/native/kit.tsx` and `src/native/components/*.tsx`. Read from source by search and by reading the code; nothing was run, so "gap" means the code does not do it and "ok" means the code does it (a test may or may not pin it; see the last section). Baseline tokens: `STATE` (pressedOpacity 0.7, disabledOpacity 0.4, hoverLayer 0.08, focusLayer 0.1, pressedLayer 0.1), `FOCUS` (width 2, offset 2) and `extras.focusRing`, `focusRingOnAccent`, `disabledInk`, `disabledFill`, `pressedFill`, `hoverFill` from `src/native/tokensExtra.ts`. The rule that fixes the gaps is `docs/product/SPEC-COMPONENT-STATES.md`.

Inputs also read: `docs/design/STANDARDS.md`, `docs/design/TOKENS-EXTRA.md`, `docs/design/FOUNDATION-REVIEW-2026-12-01.md` and the accessibility map on the PR 91 branch (`docs/design/ACCESSIBILITY-MAP.md`).

Key: kit = `src/native/kit.tsx`, comp = `src/native/components/`. "n/a" means the state does not apply to that component. "none" means a real gap.

## Findings that change what the docs say

- `STATE.disabledOpacity` (0.4) is read nowhere in `src` outside tests. Every disabled look in the kit is a solid grey fill or muted ink (never faded; Slider's test pins "stays readable"), not an opacity. The token and the code disagree.
- `STATE.pressedOpacity` (0.7) is read in three places (AppTabBar, FAB, Toast). The same value is a literal `0.7` in 13 other pressables.
- `STATE.hoverLayer`, `focusLayer`, `pressedLayer` and `extras.disabledFill` are read nowhere outside tests. `extras.disabledInk` is read once (Slider fill).
- `useWebFocusRing` (kit:520) draws a literal 2 px border in `c.accent`, not `FOCUS.width` in `extras.focusRing` (the token that is checked 3:1 against page and surface). Only Tabs, Menu, Select rows, FAB and Toast use the real tokens.

## Table

| Component (file:line) | Pressed | Disabled | Busy | Focus (web) | Error |
|---|---|---|---|---|---|
| Button (kit:79) | literal 0.7 at :124, none on Android (ripple :119), none while disabled | grey fill and muted ink :104-105, `accessibilityState.disabled` :114, Pressable `disabled` :116; `softDisabled` keeps onPress by design | `busy` :114, spinner :129, press blocked :116 (ok) | none: no kit ring (browser default outline, unverified) | n/a |
| IconButton (kit:142) | literal 0.7 :153, also drawn on Android over the ripple | none | none | none | n/a |
| MenuRow (kit:166) | literal 0.7 :176 | none | none | none | n/a |
| ListRow (kit:~250-291) | literal 0.7 :291 | none | none | none | n/a |
| BackButton (kit:~335) | literal 0.7 :341 | none | n/a | none | n/a |
| ImageTile picker (kit:~375) | literal 0.7 :386; selected via `aria-pressed` :383 | none | n/a | none | n/a |
| AddTile (kit:~414) | literal 0.7 :415 | none | none | none | n/a |
| Choice (kit:477) | literal 0.7 :495 | `disabled` :489,492 sets state and blocks press, but checkbox and radio look unchanged (title stays headline ink); only the switch kind dims, natively :510 | none | none (and no ring on the row) | n/a |
| Field (kit:532) | n/a | no `disabled`; `editable={false}` passes through `...rest` with no look and no state | none | ring is a literal 2 px `c.accent` border :522, :550, not FOCUS or extras.focusRing; web only; at rest clear so no shift (ok) | words in an alert node :566 (ok), `aria-invalid` :558, 2 px `dangerText` border :552 (not colour alone, ok); error is not linked to the input (no describedby or hint) |
| Chip (kit:674) | literal 0.7 :684 | none | n/a | none | n/a |
| SearchField (kit:694) | literal 0.7 :703, no Android guard | none | n/a | none | n/a |
| AlertDialog buttons (kit:713) | `c.fill` background :720 (ok pattern, not a token) | n/a | n/a | none | n/a |
| ErrorState (kit:648) | via Button | n/a | retry Button has no way to show `busy`, so a second tap can retry twice | via Button (none) | alert twice (outer :650, inner :651); words, not colour |
| Notice / Banner (kit:622, comp/Banner:28) | via Button | n/a | n/a | via Button | alert :626 / :34 (assertive for danger); tone word shown, not colour only (ok) |
| Loading (kit:608) | n/a | n/a | live region only; no `busy` state | n/a | n/a |
| Switch (comp/Switch:31) | none on the row; native switch animates itself | `disabled` :42,44, label and word go muted :36; fill unchanged | none | `useWebFocusRing` :35 (accent literal) | n/a |
| Select (comp/Select:56) | trigger: none (ripple :163 only); rows: `pressedFill` :135 (ok) | options ok :128-129, muted :139; trigger has no `disabled` | none | trigger `useWebFocusRing` :61; rows FOCUS and focusRing :134 (ok) | alert :170, `aria-invalid` :158, `bad` border; not linked |
| Menu (comp/Menu:41) | trigger literal 0.7 :117; rows `pressedFill` :94 (ok) | items ok :89-90, muted :97; trigger has no `disabled` | none | rows ok :94; trigger `useWebFocusRing` :45 | n/a |
| Popover (comp/Popover:39) | trigger literal 0.7 :83 | none | none | trigger `useWebFocusRing` :42 | n/a |
| Tabs (comp/Tabs:92) | literal 0.7 :99 | none | n/a | own inset ring with FOCUS and focusRing :32,:103 (ok, cannot clip) | n/a |
| Slider (comp/Slider:35) | none (no thumb feedback while dragging) | `disabled`: `aria-disabled` :91, state :105, `tabIndex` -1, no pan :66-67, fill and thumb `disabledInk` :86 (ok) | n/a | `useWebFocusRing` :39 on the whole area | n/a |
| Textarea (comp/Textarea:29) | n/a | via Field (none) | none | via Field | via Field; counter and limit are a polite live region :61-65 (ok) |
| PasswordField (comp/PasswordField:16) | via Button | via Field (none); Show toggle stays active | none | via Field and Button | via Field |
| Accordion (comp/Accordion:74) | header `c.fill` background :98 (ok pattern) | none | n/a | `useWebFocusRing` :75 | n/a |
| Rating (comp/Rating:42) | none on a mark | `readOnly` renders an image :80-82; no disabled for an editable rating | n/a | `useWebFocusRing` :45 | n/a |
| OtpInput (comp/OtpInput:38) | n/a | none (no `editable`, no look) | none | active box ring is a literal 2 px `c.accent` on every platform :61 | alert :87, `aria-invalid` :72, `dangerText` ring :60; not linked |
| DatePicker (comp/DatePicker:71) | trigger: none (ripple :183 only); day cells `pressedFill` (ok) | cells ok (CalendarGrid:100-101), month buttons via Button; trigger none | none | trigger `useWebFocusRing` :72 | alert :190, `aria-invalid` :179; not linked |
| FAB (comp/FAB:30) | `STATE.pressedOpacity` :59 (ok), ripple :52 | none | none | own ring, FOCUS and `focusRingOnAccent` :37 (ok) | n/a |
| Link (comp/Link:28) | none | none | n/a | `useWebFocusRing` :31 | n/a |
| SwipeableRow (comp/SwipeableRow:37,57) | n/a (drag); "More" button via ring | none | n/a | `useWebFocusRing` :38,:58 | n/a |
| Toast buttons (comp/Toast:104) | `STATE.pressedOpacity` :115 (ok) | n/a | n/a | FOCUS and `inverseAccent` :107 (ok) | danger tone is an alert :93 |
| Carousel NavButton (comp/Carousel:40) | none | `disabled` :49-51, muted ink, never faded :57 (ok) | n/a | `useWebFocusRing` :43 | n/a |
| ImageViewer Button (comp/ImageViewer:51) | none | state :58 and muted look :60,:62, but not Pressable `disabled`; guards in onPress :59 | n/a | none | n/a |
| AppTabBar (comp/AppTabBar:46) | `STATE.pressedOpacity` :65 (ok), ripple :61 | n/a | n/a | `useWebFocusRing` :47 | n/a |
| Avatar (comp/Avatar:42) | none | n/a | n/a | `useWebFocusRing` :43 | n/a |
| Modal (comp/Modal:39) | Close is a Button | n/a | n/a | focus moves in and is trapped (`focusInto`, `nextTabIndex`) | n/a |
| Spinner / Progress / Skeleton | n/a | n/a | Spinner `busy: true` :41 (ok) | n/a | n/a |

## Ad-hoc values found

- Literal `0.7` pressed opacity, 13 sites: kit:124, 153, 176, 291, 341, 386, 415, 495, 684, 703; comp/Tabs:99; comp/Menu:117; comp/Popover:83.
- Literal focus width 2 and `c.accent`: kit:522 (`useWebFocusRing`), comp/OtpInput `EDGE_ACTIVE` (:61).
- `opacity: 0.5` that is not a state: kit:922 (sheet grabber, decorative), comp/Skeleton:10 (pulse low point, gated by Reduce Motion), kit:308 (header title fade start). Left alone.
- `STATE.disabledOpacity` has no use. Nothing in `src` fades a disabled control by opacity today.

## Disabled readability

WCAG exempts disabled controls from contrast. The kit's choice (Slider contract, Carousel comment, Button comment "never a see-through one") is to keep them readable.

- Button: ink is `c.muted` on `c.fill`. The tests assert `c.muted` against the page, not against `c.fill`, so muted-on-fill is not proven (unverified).
- `extras.disabledInk` is 3:1 against `c.bg` only (foundation FND-6). Against `c.surface` and `c.fill` it is not asserted.
- Opacity 0.4 or 0.5 over a text control would drop its ink below 3:1 in most themes; that is why the token is unused. The Untitled UI study card (disabled = opacity 50 plus disabled tokens) is not adopted for text controls for that reason; see the spec.

## Existing test coverage that the fixes must not break

Per-component tests in `src/native/__tests__` (the `components/__tests__` folder does not exist) use `eachTheme` and `expectLabelled`, `expectScalable`, `expectTargets` from `modes.tsx`. Its `flat()` helper calls a style function with `{ pressed: false }` only, so no existing test reads a pressed style. Slider pins disabled fill and thumb to `extras.disabledInk`. Accordion, Avatar, Carousel and Divider pin hidden-from-reader props. `SystemIcon` (kit:25-33) already hides the default drawing from screen readers.

## Gaps, ranked

No P0: nothing here loses data, breaks privacy or crashes the core loop.

**P1 (a core persona gets stuck or cannot see where they are; fix before the next milestone)**

1. GAP-1 No kit focus ring on Button, IconButton, MenuRow, ListRow, BackButton, ImageTile, AddTile, Choice, Chip, SearchField, AlertDialog buttons (WCAG 2.4.7). `useWebFocusRing` uses a literal and `c.accent`, not `FOCUS` and `extras.focusRing`.
2. GAP-2 `disabled` is missing on IconButton, MenuRow, ListRow, Chip, SearchField, FAB, Link, Tabs, Select, DatePicker, Menu and Popover triggers, Field, Textarea, PasswordField, OtpInput, Rating, Accordion.
3. GAP-3 Disabled Choice (checkbox and radio) looks enabled; disabled Switch changes only its text.
4. GAP-4 `busy` exists only on Button (plus Spinner and PullToRefresh). Missing: IconButton, FAB, MenuRow, Switch, Choice, ErrorState retry. A slow action can be tapped twice.
5. GAP-5 An error is announced but not tied to its input in Field, Select, DatePicker, OtpInput (and so Textarea, PasswordField). A screen reader on the input does not hear why it is invalid.
6. GAP-6 Toast self-dismisses at 5 s even with an action or a danger tone (comp/Toast:14,:65), and ignores a running screen reader.

**P2 (everything else)**

7. GAP-7 Pressed uses 13 literal `0.7` values; one rule and one helper replace them.
8. GAP-8 No pressed feedback on Select and DatePicker triggers, Switch, Link, Rating marks, Slider thumb, ImageViewer buttons, Avatar. IconButton and SearchField also fade on Android on top of the ripple.
9. GAP-9 `STATE.disabledOpacity`, `hoverLayer`, `focusLayer`, `pressedLayer` and `extras.disabledFill` are unused: either use or delete (decision in the spec).
10. GAP-10 Reduce Motion: translations, rotations and scale are snapped instead of faded (SwipeableRow, Accordion chevron and body, ImageViewer stage, Progress, kit tile scale). The accessibility map counts 6; this audit read the code but did not reproduce that count. Depends on the system-accessibility work.
11. GAP-11 `LABEL_SCALE_CAP` 1.5 in 14 places (kit 7, AppTabBar 3, Avatar 2, ImageViewer 2) stops labels short of 200 percent. Owned by the accessibility thread; this audit only records it.
12. GAP-12 ErrorState announces twice (outer and inner alert, kit:650-651). Disabled ink contrast is not asserted against fill or surface (see above).
13. GAP-13 Loading has a live region but no busy state.
