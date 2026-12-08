# SPEC-PORTED-PIECES: five generic pieces the kit lacks, ported to React Native

Job: add `PinPad`, `RangeBar`, `StepScale`, `FactorMeter` and `StatusAction` to `/native`, each accessible, themed (10 themes x light/dark plus high contrast) and tested, on our tokens, no new dependency.
Done when: every PP criterion below has a passing test, jest is green 3x, typecheck, lint and `build-storybook` are clean, each piece has stories (Light, Dark), `docs/components/<Name>.md`, one export line, and `node scripts/gen-llms.mjs --check` exits 0.
Stop rule: no product words in `src/` or `docs/` (an existing test greps them); no network; behaviour is read from plain web pieces in sibling product UIs, no code is copied and no sibling repo is touched. Skipped: map and payoff chart (out of scope, not generic enough yet).
Source of the bet: Chase, Dec 7 ("Ensure it's all TDD where makes sense"): every piece is red first. Pure maths (positions, clamping, spoken text) is tested as plain functions and again through the rendered component.

## Goal fit and call
Serves "Building Blocks ships what a generated app needs, on our tokens" (SPEC-COMPONENT-GAPS, Dec 1) and the rule "generic code lives here, product words become options" (CLAUDE.md). Call: **build** all five (a thin build each; the existing parts below are reused for press, focus, state and text, not rebuilt). Open PRs: none touch these names (searched the repo and HANDOFF; no PinPad, RangeBar, StepScale, FactorMeter, StatusAction anywhere). The site-rollout branch hardcodes 65 pages (SITE-26): five new pages make 70, so that count goes stale after both merge (flagged in the hand-off, not edited here).

## Why none is a duplicate
- PinPad vs `OtpInput` (CG-20): OtpInput is one real text input drawn as boxes, for typing or pasting an SMS code. PinPad has no text input at all: an on-screen keypad for a short secret on a shared or low-end phone, with no OS keyboard, no paste and no autofill.
- RangeBar vs `Progress`, `Slider`: Progress is amount done from zero, one bar. Slider is adjustable and picks a value. RangeBar is read-only and shows an estimate inside a low to high span with end labels.
- StepScale vs `Stepper`, `Choice`, `Rating`, `Tabs`: Stepper is a step indicator for a flow (not a picker). Choice is one option row with a title and a radio mark; it has no number, no ordering and no read-only form. Rating is stars with no words. Tabs switch views. StepScale is an ordered ladder of numbered, described levels where one is picked.
- FactorMeter vs `Progress`: Progress is one bar with a percent. FactorMeter is a labelled list of scored bars on one shared scale, with a number and an optional note per row.
- StatusAction vs `Button`, `FAB`: Button is a rectangle with variants. FAB is a small floating icon action. StatusAction is the one big round primary action of a screen whose label and tone say the current state (start or stop).

## Shared floor (applies to every piece; restated per piece as PP-n.k below)
- Targets: every pressable hit area at least `theme.minTarget` (44), never `MIN_TARGET` (CG-0.5). `CLAUDE.md` still says 48; the keypad and hero button below draw larger than 48 by their own constants, so both readings pass (no decision needed).
- Text scales (never `allowFontScaling={false}`); layouts use `minHeight`, never a fixed `height`, for text rows; verified by `expectScalable` and a 200 percent case.
- Colour is never the only signal; text 4.5:1, marks 3:1 on page and surface, in all 40 combinations, via `contrast` and `eachTheme` from `src/native/__tests__/modes.tsx`.
- Reduce Motion: no looping or sliding motion; state changes are instant.
- Pressed, focus (web ring), disabled and busy follow SPEC-COMPONENT-STATES: pressed via `pressedStyle`, focus via the shared web ring, disabled via `extras.disabledInk` and `disabledFill`. Each piece adds a `STATE_COVERAGE` row (every cell a test ID or "n/a: reason").
- Rounding rule for any number shown and spoken (FactorMeter, RangeBar defaults): display and speech use `Math.round(clamped)` of the same value; bar and dot positions use the unrounded clamped value. Case that proves it: scores 72.4, 72.4 and 72.5 show 72, 72 and 73, spoken the same, and the bar for 72.5 of 100 is 72.5 percent wide.

## PP-1 PinPad (build, 1 session)
Props: `{ label, length? = 4, value, onChange, onComplete?, error?, disabled?, secure? = true, deleteLabel? = 'Delete', testID? }`. Controlled; `value` is digits only. Layout: 3 x 4 grid, keys 1 to 9, a blank cell, 0, Delete; the dots row above shows digits typed. Key draw size 56 (a local constant), hit area at least `theme.minTarget`.
- PP-1.1 Given `length` 4 and value "12", when "3" is pressed, then `onChange("123")` fires once and `onComplete` does not.
- PP-1.2 Given value "123", when "4" is pressed, then `onChange("1234")` and `onComplete("1234")` each fire once; re-rendering with value "1234" and again with "1234" fires no second `onComplete`; deleting to "123" then pressing "4" fires it again.
- PP-1.3 Given value "1234" (full), when any digit key is pressed, then `onChange` is not called (no overflow); Delete calls `onChange("123")`.
- PP-1.4 Given value "", then Delete is disabled (state `disabled`, no call); the blank cell is not focusable and not announced.
- PP-1.5 Given value "12abc9" or "123456" with length 4, then it draws as "12" and "1234" (non-digits dropped, cut to length) and no crash; a value of undefined behaves as "".
- PP-1.6 Dots: Given value "12" and length 4, then 4 dot marks draw, 2 filled and 2 hollow (shape differs, not colour only); with `secure` false the filled dots draw their digit; with `secure` true no digit appears in the tree or in any accessibility string.
- PP-1.7 Spoken: the dots row is one element named "`label`, 2 of 4 digits typed" (live region polite, so each press is announced); with `secure` true it never says a digit. Each key's name is its digit ("5"); Delete's name and visible word are `deleteLabel`.
- PP-1.8 Given `error` "Wrong PIN", then it renders as an alert (role alert, polite) under the dots, the dots draw `c.dangerText` borders 2 wide (not colour alone: the words are drawn), and the keys stay pressable.
- PP-1.9 Given `disabled`, then all 11 keys report `disabled`, show the disabled look, and pressing calls nothing; `onComplete` cannot fire.
- PP-1.10 Two presses of "2" in one tick on stale value "1" call `onChange("12")` twice (controlled: the parent owns the value) and `onComplete` is never fired by a stale length.
- PP-1.11 Web: with focus in the pad, keys "0" to "9" press that digit and Backspace presses Delete; other keys do nothing. Arrow keys move between keys (roving focus) per the shared list-nav helper.
- PP-1.12 Targets and scale: all 11 pressables hit at least `theme.minTarget` at 320 pt wide and at 200 percent text; the 3 columns fit in 320 pt with no clipped key; labels and dots scale.
- PP-1.13 `eachTheme` (40 combos): key text 4.5:1 on key fill, key edge and filled dot 3:1 on page and surface.
- PP-1.14 Shipping: stories Light and Dark (empty, partly typed, full, error, disabled); `docs/components/PinPad.md`; one export line `PinPad, type PinPadProps`; llms drift check passes; STATE_COVERAGE row `PinPad` (pressed, disabled, focus, error; busy n/a).

## PP-2 RangeBar (build, 0.5 session)
Props: `{ low, high, value?, lowLabel?, highLabel?, label, valueText?, testID? }`. A track with a tick at each end and a dot at the best estimate; end labels under the ticks; the best estimate drawn as text. Read-only: no pressable, no hit area.
- PP-2.1 Position (pure and rendered): low 10, high 30, value 20 -> dot at 50 percent; value 5 -> 0; value 40 -> 100 (clamped).
- PP-2.2 low 30, high 10 is treated as low 10, high 30 (swap); low equal to high puts the dot at 50 percent with no divide by zero or NaN in any style.
- PP-2.3 value undefined or NaN draws no dot, speaks "no best estimate", and does not crash; low or high NaN draws the track with no ticks and speaks only the label.
- PP-2.4 Spoken: one accessible element named "`label`, between `lowLabel ?? low` and `highLabel ?? high`, best estimate `valueText ?? rounded value`"; example low 40, high 90, value 61.4, lowLabel "40 kWh", highLabel "90 kWh" -> "Energy, between 40 kWh and 90 kWh, best estimate 61".
- PP-2.5 Not adjustable: no `adjustable` role, no `accessibilityActions`, no `onPress`; its value is `{ min, max, now }` (rounded) so a reader does not offer to change it.
- PP-2.6 Not colour alone: both end ticks (shape) and both end labels (words) are drawn; the dot is a larger shape than the ticks; the best-estimate words are drawn, not only spoken.
- PP-2.7 With long labels ("1,250,000 estimated"), the two end labels wrap and never overlap or clip at 320 pt and 200 percent text.
- PP-2.8 `eachTheme`: track 3:1 on page and surface, dot 3:1 on the track, ticks 3:1; label text 4.5:1. Reduce Motion: nothing animates (there is no animation at all; asserted).
- PP-2.9 Shipping: stories Light and Dark (normal, dot at an end, equal ends, no estimate); `docs/components/RangeBar.md`; one export line; llms drift passes; STATE_COVERAGE row (all five states "n/a: read-only, never pressed").

## PP-3 StepScale (build, 1 session)
Props: `{ label, steps: { key, label, description? }[], value?, onChange?, readOnly?, disabled?, testID? }`. A ladder of rows, each with its number (position, 1-based), label and one-line description; one selected. Number badge and check differ from `Choice`; reuse the shared list-nav helper and `pressedStyle`.
- PP-3.1 Given 4 steps, then the group has role radiogroup named `label`; each row is a radio named "`n`, `label`, `description`" with `checked` true only for the row whose `key` equals `value`.
- PP-3.2 When row 3 is pressed with value "b" (row 2), then `onChange("c")` fires once; pressing the already selected row fires nothing.
- PP-3.3 value undefined, or a key not in `steps`, selects nothing (all unchecked) with no crash; `steps` empty renders the label only and no rows.
- PP-3.4 Selected is not colour alone: it draws a check mark, a filled number badge, a 2 wide border and bold label; unselected draws an outlined badge and a 1 wide border.
- PP-3.5 Given `readOnly`, then rows are not pressable (no press handler, no button-like role, not in tab order), the selected row is still announced "selected", and the look is normal text contrast, not the dimmed disabled look.
- PP-3.6 Given `disabled`, then every row reports `disabled`, uses the disabled look, and presses call nothing; `readOnly` and `disabled` are distinct (test renders both).
- PP-3.7 Web keys: with focus on the selected row, ArrowDown selects and focuses the next row, ArrowUp the previous, Home the first, End the last, and neither wraps past an end; only the selected row (or the first, when none) is in the tab order.
- PP-3.8 Each row is at least `theme.minTarget` tall and grows with a 2-line description at 200 percent text; the description wraps, never truncates.
- PP-3.9 `eachTheme`: label 4.5:1, description 4.5:1 (muted ink), badge and border 3:1 on page and surface; selected row fill still gives ink 4.5:1.
- PP-3.10 Shipping: stories Light and Dark (4 steps; read-only; disabled; none selected); `docs/components/StepScale.md`; one export line; llms drift passes; STATE_COVERAGE row (pressed, disabled, focus, error "n/a: no error state", busy "n/a: never busy").

## PP-4 FactorMeter (build, 0.5 session)
Props: `{ label, factors: { key, label, score, max?, note? }[], max? = 100, testID? }`. Rows of label, bar and number; a row's `max` overrides the list `max`. Read-only. Compose `Progress` per row only if it can draw the label above the bar; otherwise own rows (output tested, not structure).
- PP-4.1 Given score 72, max 100, then the row is one element with role progressbar, value `{ min: 0, max: 100, now: 72, text: "72 of 100" }`, named "`label`, 72 of 100".
- PP-4.2 Clamping: score -5 -> bar 0 and "0 of 100"; score 130 -> bar 100 percent and "100 of 100"; score 7 with row `max` 10 -> 70 percent and "7 of 10".
- PP-4.3 Rounding rule: scores 72.4, 72.4, 72.5 show and speak 72, 72, 73, and the 72.5 bar is 72.5 percent wide (display and bar may differ by design, see the shared rule); no total is drawn.
- PP-4.4 NaN or missing score draws an empty bar, the words "No score", and speaks "`label`, no score"; `max` of 0, negative or NaN falls back to 100.
- PP-4.5 A `note` draws under its bar (muted, wraps) and is appended to the spoken name after a full stop; no note adds no empty line.
- PP-4.6 `factors` empty renders only the `label` heading and no crash; 40 factors render in order with stable keys (the same list rendered twice has identical output).
- PP-4.7 Not colour alone: the numeric score is always drawn as text next to the bar; bars share one scale so equal scores draw equal widths.
- PP-4.8 The whole list is one group (role list) named `label`; each row is a list item; rows are not pressable (no hit area to size).
- PP-4.9 At 320 pt and 200 percent text, the label sits above its bar and the score at the right, no truncation or overlap; long label "Competitive position and moat" wraps.
- PP-4.10 `eachTheme`: bar fill 3:1 on the track and track 3:1 on page and surface; score text 4.5:1. Nothing animates (Reduce Motion trivially met; asserted).
- PP-4.11 Shipping: stories Light and Dark (five factors; with notes; extremes 0, 100, over-range; one row with `max` 10); `docs/components/FactorMeter.md`; one export line; llms drift passes; STATE_COVERAGE row (all "n/a: read-only").

## PP-5 StatusAction (build, 0.5 session)
Props: `{ label, tone: 'start' | 'stop' | 'neutral', onPress, icon?, busy?, disabled?, testID? }`. One large round button (draw size 160, a local constant, hit area at least `theme.minTarget`), label drawn in it, icon above the label. Stop is never red: it uses a calm non-danger tone from the palette.
- PP-5.1 Given tone "start", then it is a button named `label`, fill from the good (safe) token, ink 4.5:1 on that fill; tone "stop" uses a fill that is not `c.danger` and not `c.dangerText` in any of the 40 combinations (asserted by value); "neutral" uses the accent.
- PP-5.2 Not colour alone: the label is required and always drawn; start and stop differ by their words and icon, never by colour only (docs say so; the test renders both tones in greyscale-equivalent by checking the drawn label text differs when the app gives different labels).
- PP-5.3 Pressing calls `onPress` once; two presses in one tick call it twice while `busy` is false (the parent owns busy).
- PP-5.4 Given `busy`, then state `busy` is set, an indicator replaces the icon, `onPress` is not called (0 calls on two presses), the label stays drawn and spoken unchanged, and the size does not change.
- PP-5.5 Given `disabled`, then state `disabled`, `extras.disabledFill` and `disabledInk`, no press; `busy` and `disabled` together behave as disabled.
- PP-5.6 Icon slot: with no `icon` the label centres and nothing reserves space; an `icon` node is decoration (hidden from readers) so the name is only the label.
- PP-5.7 Pressed look through `pressedStyle` (opacity 0.7); no scale animation; with Reduce Motion the busy indicator shows the label as words and nothing else moves.
- PP-5.8 Web: focus ring on the round edge (2 wide, offset 2), Enter and Space press it.
- PP-5.9 At 320 pt wide and 200 percent text, a long label ("Clock out of the job") wraps inside the circle, the circle grows to fit, and nothing clips.
- PP-5.10 `eachTheme`: ink on every tone's fill 4.5:1 in all 40 combos; ring edge 3:1 on page.
- PP-5.11 Shipping: stories Light and Dark (start, stop, neutral, busy, disabled); `docs/components/StatusAction.md`; one export line; llms drift passes; STATE_COVERAGE row (pressed, disabled, busy, focus; error "n/a: no error state").

## Done list (every public artifact these changes make stale)
`src/native/index.ts` (five lines), five stories files, five docs pages, `llms.txt` regenerated by `node scripts/gen-llms.mjs`, `STATE_COVERAGE`, docs-site page count (65 to 70: SITE-26 and `site-pages-derived` tests), `docs/product/SPEC-COMPONENT-GAPS.md` index line, `HANDOFF.md` (seeded from product web UIs, one line, the only place it is said), and `docs/components/README` listing if one exists. Three states recorded in HANDOFF: merged, published to npm (Chase's go only), seen on a phone (VoiceOver and TalkBack, PinPad first).

## Order, owners, dates
1. Dec 8, qa-tdd: red tests PP-1 (pure digit logic first, then render), 1 session. Then engineer builds PP-1.
2. Dec 9, qa-tdd then engineer: PP-5 StatusAction, 0.5 session (smallest, unblocks the first product use).
3. Dec 9, same: PP-2 RangeBar, 0.5 session.
4. Dec 10, same: PP-3 StepScale, 1 session.
5. Dec 11, same: PP-4 FactorMeter, 0.5 session; then qa-tdd green 3x, ux-reviewer on stories, positioning for the five docs pages.
Not now: map and payoff chart; Easy view variants (set aside, Dec 1); migrating `MIN_TARGET` uses.
Biggest risk: PinPad's `onComplete` double fire or fire on stale value (PP-1.2, PP-1.10); a secret leaking into accessibility strings (PP-1.6, PP-1.7).

Rollback: each piece is additive (one export line, new files); revert the merge commit, nothing live changes until a publish, which waits for Chase.
lint-ok: SL-7 docs pages are checked by the llms drift check and ux-reviewer; no released version exists to compare until Chase approves a publish.

Block IDs: PP1-2 means PP-1.2 in the text above (the checker rejects dotted IDs).

```spec
verdict: ready
bet: Product apps swap their hand-built web pieces for five kit pieces without losing behaviour; it worked when each piece has green tests in 40 theme combos and a product opens a PR using one
step: M1.1 | PinPad red then green | PP-1.1 to PP-1.14 green 3x | 1 session
step: M1.2 | StatusAction red then green | PP-5.1 to PP-5.11 green 3x | 0.5 session
step: M1.3 | RangeBar red then green | PP-2.1 to PP-2.9 green 3x | 0.5 session
step: M1.4 | StepScale red then green | PP-3.1 to PP-3.10 green 3x | 1 session
step: M1.5 | FactorMeter red then green, then reviews | PP-4.1 to PP-4.11 green 3x, ux-reviewer no P0 or P1 | 0.5 session
criterion: PP1-2 | auto | Given value 123 and length 4, when 4 is pressed, then onComplete fires 1 time and not again on rerender with 1234
criterion: PP1-6 | auto | Given secure true and value 12, then 2 of 4 dots are filled and no digit is in any accessibility string
criterion: PP2-1 | auto | Given low 10 and high 30, then value 20 gives 50 percent, value 5 gives 0 and value 40 gives 100
criterion: PP3-2 | auto | Given value b, when row 3 is pressed, then onChange fires 1 time with c
criterion: PP4-3 | auto | Given scores 72.4 and 72.5, then they show and speak 72 and 73 and the second bar is 72.5 percent wide
criterion: PP5-4 | auto | Given busy true, when pressed 2 times, then onPress is called 0 times and the label is unchanged
criterion: PP5-10 | auto | Given all 40 theme combos, then ink on start, stop and neutral fills is at least 4.5
criterion: PP1-12 | manual | Open the story on a 320 pt phone at largest text -> all 11 keys visible, none clipped
cut: Map and payoff chart | out of scope, not generic yet
cut: Easy view variants | set aside Dec 1
cut: Migrating MIN_TARGET uses to minTarget | CG-0.5 follow-up PR
risk: onComplete fires twice or on a stale value | PP1-2
risk: A secret digit leaks into an accessibility string | PP1-6
handoff: qa-tdd | failing tests for PP-1 to PP-5, one piece per session | red for the right reason, then green 3x
handoff: engineer | build each piece once its test is red | all PP criteria green, typecheck, lint, storybook clean
handoff: ux-reviewer | review the ten stories and the five docs pages | no P0 or P1
handoff: positioning | the five docs pages copy | Do and Don't sections written
lane: ui
touches: non-live
```
