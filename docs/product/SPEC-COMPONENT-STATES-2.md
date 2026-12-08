# SPEC-COMPONENT-STATES-2: close the open P2s and P3s from the states work

Written 2026-12-03 (staff-pm). Follows `docs/product/SPEC-COMPONENT-STATES.md` (CS-1..CS-28, merged as PR 101). Sources: HANDOFF.md (ENG-R1, ENG-R2, QA-R8..R10, three P3s), `docs/runs/2026-12-03-qa-tdd-pr101-gate.md`, `docs/runs/2026-12-03-staff-pm-pr101-gate.md`, `docs/design/STATES-AUDIT-2026-12-03.md`, `src/native/stateCoverage.ts`. Chase's go: Dec 3.

## Answer

Goal fit: this serves the CLAUDE.md baseline accessibility tier (a disabled control must not open, a focus stop must not sit on a dead control, contrast 3:1 or better for disabled ink) and the PR 101 rule that "merged is not checked". Today `STATE_COVERAGE` has 28 rows marked `todo`, so the CS-28 drift guard passes while CS-1, CS-4 and CS-12 are unproved for those components; the labels also name a batch (M1.3) that has already merged.

Buy, reuse, build or skip: reuse. No dependency. The preinstalled Playwright (1.63, browsers under /opt/pw-browsers) is reused for the web Tab pass if a static Storybook build runs here; if it does not, the pass is reported "not verified", never claimed.

## Decisions made here (Chase can reverse)

1. QA-R9 (`qa-cycle verify` exits 1): write a documented note, do not change the tool and do not rewrite history. The tool is synced from studio-agents, so a local waiver flag would drift. The four commits are named in QA-R5 and QA-R9; the note says the test edits were legitimate test bugs and gives the verify result for the rest of the range. From this spec on, every fix commit edits no test file (a test fix is its own `[qa:red]`-style commit), and CS2-21 proves it.
2. ENG-R2 look: a selected disabled segmented tab draws the disabled fill with `disabledInk`, not the accent pill. Reason: `disabledInk` is proven 3:1 on `disabledFill` and the page, not on the accent. The cost is that a selected disabled tab no longer shows "selected" by colour; `accessibilityState.selected` still says it, and the tab is rare.
3. `disabledFill` (P3): make it visibly different from the enabled `c.fill`, because today a disabled field fill equals an enabled one, so the fill adds no signal. This regenerates the semantic goldens (lesson in HANDOFF, Main fix Dec 3: regenerate in the same PR) and shows as a token diff to an app that syncs them.
4. QA-R8: a `todo` row becomes tested only where the component really has the prop or the focus stop. A component with no `disabled` prop (Accordion, Rating, SwipeableRow, Carousel) gets an honest `n/a` with a reason; adding a prop is a new feature and not in this round.

## Edge cases the tests must cover

Disabled and then opened by keyboard, by `defaultOpen` and by a direct `onPress` call on the trigger; the selected tab disabled, all tabs disabled, first tab disabled; 40 theme, mode and contrast sets for every contrast number; ios, android and web; the busy spinner at font scale 1 and 2; a `todo` string with different capitalisation; a new export with no coverage row (CS-28 still fails).

## Not doing

Adding `disabled` to components that lack it, a size set, hover and focus layer tints, Reduce Motion in `Modal`, any phone or screen reader claim.

## Biggest risk

CS2-17 may make `disabledInk` fail 3:1 on the new fill in some of the 40 sets. The fix is to derive `disabledInk` against the new fill (it already uses `reach` against a fill list); if no fill reaches 3:1 in a set, keep that set's fill equal to today's and record the set in the PR.

## Done definition (every public artifact this change makes stale)

`stateCoverage.ts` header comment (no `todo` any more), `docs/design/STATES-AUDIT-2026-12-03.md` (mark ENG-R1, ENG-R2 and the P3s closed), `docs/design/TOKENS-EXTRA.md` (`disabledFill` line), the regenerated `semantic-tokens.json`, `figma-variables.json` and `SEMANTIC-TOKENS` role table, the Tabs and Select docs pages and stories (a Disabled selected tab story), HANDOFF.md (Chase's session owns it, each PR updates it). Merged, web-checked and phone-checked are separate states: merged = jest 3x, typecheck, lint; web-checked = CS2-22 record; phone or screen reader = not verified, stays so.

## PR split (merge in this order, one task each, each its own revert)

1. PR A, ENG-R1 and ENG-R2: disabled correctness (CS2-1..CS2-6).
2. PR B, the three P3s: disabled fill, OtpInput gaps, spinner literals (CS2-17..CS2-19).
3. PR C, QA-R8: the todo rows (CS2-7..CS2-16).
4. PR D, QA-R9 note and QA-R10 passes (CS2-20..CS2-24), docs only plus run records.

PR A first because it fixes behaviour; B regenerates goldens so it should not race A; C is the largest and only changes tests and `stateCoverage.ts` unless a todo row finds a real defect (then that defect is a new `CS2` finding and its own test first); D is docs. Each PR: qa-tdd red commit, engineer fix commit touching no test file, qa-tdd green 3x, HANDOFF.md updated.

lint-ok: SL-1 the criteria are listed one per line in the block; prose ranges point to them.
lint-ok: SL-2 empty and zero cases are CS2-5 (all tabs disabled) and CS2-7 (zero todo rows); there is no list or total shown to a user.
lint-ok: SL-4 these are component and doc changes, not a screen; no page height applies.
lint-ok: SL-7 no README, landing or store claim changes; the done definition lists the docs that go stale.

```spec
verdict: ready
bet: A reviewer tabbing and tapping the kit never reaches a disabled trigger that opens, a dead tab stop or a coverage row that says "todo" while passing; it worked when the CS-28 map has 0 todo rows, every contrast case holds in 40 sets, and the web Tab pass and ux-reviewer pass are recorded.
step: M2.1 | PR A: qa-tdd red then engineer green for ENG-R1 and ENG-R2 (disabled guard on show and open, Tabs disabled selected look and tab stop) | CS2-1..CS2-6 green 3x, typecheck and lint clean | 1 session
step: M2.2 | PR B: qa-tdd red then engineer green for the P3s (distinct disabledFill with goldens regenerated, OtpInput fill per box, spinner box from the icon size) | CS2-17..CS2-19 green 3x, semantic drift test green | 1 session
step: M2.3 | PR C: qa-tdd red then engineer green for QA-R8 (each todo row tested or n/a with a reason, label fixed) | CS2-7..CS2-16 green 3x, 0 todo rows | 1 session
step: M2.4 | PR D: QA-R9 note in docs/runs, web Tab pass with Playwright on a Storybook build if it runs, real ux-reviewer pass, run records checked | CS2-20..CS2-24 met, not-verified items named | 1 session
criterion: CS2-1 | auto | Given os "web" and Select with options a and b and disabled true, when the trigger onKeyDown is called with key "ArrowDown" and then with key "ArrowUp" then accessibilityState.expanded is false and 0 option nodes render; the same for DatePicker when its trigger props.onPress is called directly, 0 calendar day nodes render
criterion: CS2-2 | auto | Given Menu with items and defaultOpen true and disabled true, then 0 menu item nodes render and the trigger accessibilityState.expanded is false; given Popover disabled true when its trigger props.onPress is called directly then 0 panel nodes render
criterion: CS2-3 | auto | Given Select, Menu, Popover and DatePicker each enabled, when the trigger is pressed then the panel renders 1 time and expanded is true (regression guard that the disabled check does not block the enabled path)
criterion: CS2-4 | auto | Given Tabs variant "segmented" with tabs a, b, c, value "b" and b disabled, in each of the 40 sets, then tab b has no c.accent fill, its fill is extras.disabledFill, and contrast of its label ink (extras.disabledInk) against that fill is at least 3
criterion: CS2-5 | auto | Given os "web" and Tabs a, b, c with value "b" and b disabled, then tab a has tabIndex 0 and tabs b and c have tabIndex -1; given all 3 tabs disabled then all 3 have tabIndex -1; given value "c" enabled then only c has tabIndex 0
criterion: CS2-6 | auto | Given os "web" and Tabs a, b, c with value "b" and b disabled, when ArrowRight is pressed on a then focus and onChange go to c and b is skipped (onChange called 1 time with "c"); given variant "underline" and the same tabs then b label ink is extras.disabledInk and its contrast against c.bg is at least 3
criterion: CS2-7 | auto | Given every value in STATE_COVERAGE, then 0 values start with "todo" (case-insensitive) and 0 values contain the text "batch M1"
criterion: CS2-8 | auto | Given every STATE_COVERAGE value that is not "n/a: ..." then it names a test ID such as "CS-1" or "CS2-11" that appears in at least 1 test title under src/native/__tests__
criterion: CS2-9 | auto | Given every "n/a: reason" value, then the reason has at least 10 characters after the colon; given a row with disabled marked "n/a" and the component source declaring a `disabled?: boolean` prop (Switch, Slider, Link, Select, DatePicker, Menu, Popover, FAB), then the test fails with the component name
criterion: CS2-10 | auto | Given components with no disabled prop (Accordion, Rating, SwipeableRow, Carousel, Avatar, Stepper), then their disabled entry is "n/a: " plus a reason that says no disabled prop exists, and a source scan of each file finds 0 `disabled?:` declarations
criterion: CS2-11 | auto | Given Switch, Slider and Link with disabled true, when pressed or changed once then onPress or onValueChange is called 0 times and accessibilityState.disabled is true; given os "ios" and Switch, Link and AlertDialog buttons enabled, when the style function is called with pressed true then opacity is 0.7 and with pressed false then 1; given os "android" then opacity is 1 for all 3
criterion: CS2-12 | auto | Given AddCard, AvatarTile, Avatar with onPress and ButtonGroup items on os "ios", when the style function is called with pressed true then opacity is 0.7 (through pressedStyle) and given os "android" then 1; a source scan of kit.tsx and components finds 0 style literals of 0.7
criterion: CS2-13 | auto | Given os "web" and each of Accordion header, Rating mark, Slider, SwipeableRow, Switch, ButtonGroup item, Combobox input, Carousel buttons, AvatarTile, AddCard and Avatar with onPress, when focused then a ring of width 2 in extras.focusRing (extras.focusRingOnAccent on a selected ButtonGroup item) is present and after blur the ring colour is transparent and the width is still 2; given os "ios" then no ring style
criterion: CS2-14 | auto | Given os "web" and Field focused, then its edge is 2 wide in c.accent and contrast of c.accent against c.bg is at least 3 in each of 40 sets (this is the documented focus indicator for fields, replacing the "todo: CS-12 accent edge" row)
criterion: CS2-15 | auto | Given Combobox and InputGroup each with error "Required", then 1 node with role alert shows "Required", the input has aria-invalid true and accessibilityHint "Required"; with error "" then 0 alert nodes; a component with no error prop gets "n/a: no error prop" and 0 `error?:` declarations
criterion: CS2-16 | auto | Given PullToRefresh with refreshing true, then its refresh button has accessibilityState.busy true and 2 presses call onRefresh 0 times; given ImageViewer with a disabled control then onPress is called 0 times; given Banner, BottomSheet, Modal, Notice, Mosaic, StickySectionList then their pressed and focus entries are "n/a: " with a reason naming the child that carries the state
criterion: CS2-17 | auto | Given each of the 40 sets, then extras.disabledFill is not equal to c.fill, contrast of extras.disabledInk against extras.disabledFill is at least 3, against c.bg is at least 3, and the semantic role disabled-foreground in semantic-tokens.json equals the derived value (semantic drift test green)
criterion: CS2-18 | auto | Given OtpInput length 6 with disabled true, then the real input backgroundColor is transparent and each of the 6 boxes has backgroundColor extras.disabledFill, so the gaps between boxes show the page colour; with disabled false the boxes have no disabled fill
criterion: CS2-19 | auto | Given IconButton busy at fontScale 1 and 2, then the spinner box width and height equal the icon size used when not busy (28 at scale 1 for IconButton, 26 for MenuRow and Choice, 2x those through iconSize at scale 2), taken from one named constant, and a source scan of kit.tsx finds 0 styles named spinBox26 or spinBox28 with literal width
criterion: CS2-20 | auto | Given docs/runs/2026-12-03-qa-r9-verify-note.md, then it names the 4 commits from QA-R5 and QA-R9 by their short subjects, says the test edits were test bugs, says no history was rewritten, and states the verify exit for the range with the note's own result
criterion: CS2-21 | auto | Given the follow-up branches from the merge base with main, when `node scripts/qa-cycle.mjs verify --base <that merge base>` runs on each PR then it exits 0, so 0 fix commits touch a test file
criterion: CS2-22 | manual | Build Storybook for web and Tab through Button, IconButton, Choice, Chip, Field, Select, Tabs (segmented, with one disabled selected tab) in a Card at the edge of a Screen with Playwright -> the ring is fully visible on all 4 edges, nothing is clipped, the disabled tab is skipped; the record lists each control with pass or fail and says "not verified" for any the build could not reach; if the build does not run here the record says so
criterion: CS2-23 | manual | Run ux-reviewer as a real agent (agent-prompt.sh) on the states stories (disabled, busy, error, selected disabled tab) -> a run record with a verdict and 0 P0 or P1; each P2 gets a CS2 follow-up line
criterion: CS2-24 | auto | Given the ux-reviewer and web-pass run records, then `node scripts/check-ux-run.mjs` and `node scripts/check-agent-run.mjs` exit 0 on them
cut: Adding disabled to Accordion, Rating, SwipeableRow, Carousel, Avatar | a new prop per component is a feature; an honest n/a is the call
cut: Size set, hover and focus layer tints | no persona asks; unchanged from SPEC-COMPONENT-STATES
cut: Phone, VoiceOver and TalkBack proof | not claimable from jest or a desktop browser; stays "not verified"
cut: A local waiver flag in qa-cycle | the tool is synced from studio-agents; a note is enough and nothing is rewritten
risk: A new disabledFill breaks 3:1 ink in some sets or drifts the semantic goldens | CS2-17
risk: A todo row turns out to hide a real defect when its test is written | CS2-8
risk: The Storybook web build does not run in the sandbox, so the Tab pass cannot be done | CS2-22
risk: Fix commits keep editing tests and verify stays red | CS2-21
decision: QA-R9 as a documented note, no waiver flag and no history rewrite | recommend the note; the tool is synced from studio-agents
decision: Selected disabled segmented tab uses the disabled fill, not the accent pill | recommend yes; it is the only look with proven 3:1 contrast
decision: Make disabledFill differ from the enabled fill, which shows as a token diff to synced apps | recommend yes; otherwise delete the token
handoff: qa-tdd | failing tests for each PR in order (A, B, C, D), fixes in separate commits that never touch tests | red for the right reason, then green 3x
handoff: engineer | fixes for CS2-1..CS2-6, CS2-17..CS2-19 and the rows that find a defect in CS2-8..CS2-16 | each PR green 3x with typecheck and lint clean
handoff: ux-reviewer | real agent run on the states stories and the Tab pass record | 0 P0 or P1, run record passes check-ux-run
lane: ui
touches: non-live
```
