# Accessibility code follow-ups (from the docs-site notes reviews, Dec 15)

The qa-tdd reviews of PRs #165 to #174 checked every Standards citation against the code. Where the code fell short, the docs were corrected to say only what the code does, and the component gap was listed here. Each needs a failing test first; lines marked Fixed name the branch that fixed them. P1 means a core user gets a wrong result.

## P1
- Fixed (duet/a11y-announce): Loading (iPhone, web): the words are never announced; it sets only a polite live region. Call announceForAccessibility as Spinner does.
- Fixed (duet/a11y-announce): Spinner (web): announceForAccessibility is a no-op in react-native-web and the live region mounts already filled, so nothing is announced.
- Fixed (duet/a11y-announce): UploadStatus (iPhone): progress is never announced; VoiceOver ignores the polite live region.
- Fixed (duet/a11y-announce): VideoPlayer (iPhone, Android): the error line has only the alert role and is not announced when it appears.
- Fixed (duet/a11y-web-focus): SwipeableRow action buttons (web): the focus ring is the accent colour, the same as an accent or danger fill, so focus is invisible.
- Fixed (duet/a11y-web-focus): Switch (web): Space does nothing, and a hidden second input makes a second Tab stop.
- Fixed (duet/a11y-web-focus): Tabs, segmented (web): the focus outline is invisible on the accent pill.
- Fixed (duet/a11y-web-focus): StepScale (web): the selected row looks the same focused and unfocused.

## P2
- Fixed (duet/a11y-p2-semantics): BottomSheet (web, iOS): the container has no dialog role, so its name is not announced.
- Fixed (duet/a11y-p2-names): Avatar: decorative together with onPress hides a working button.
- Fixed (duet/a11y-p2-names): AvatarTile: count is not checked (NaN, -1, 1.5 are read out); across 0 gives an Infinity% width.
- Fixed (duet/a11y-p2-names): IconButton: no label-in-name guard like Button's (WCAG 2.5.3).
- Fixed (duet/a11y-decisions, opt-in Screen fabSpace; Chase can drop it): FAB (web): a small focused control under the floating FAB can be fully covered (2.4.11).
- Fixed (duet/a11y-p2-motion): InputGroup (web): with an error the danger border replaces the focus ring.
- Pan fixed (duet/a11y-p2-motion: Pan buttons while zoomed); fade not a bug (the motion rule keeps fades under Reduce Motion, MOTION-1 and AX-3): ImageViewer: panning a zoomed picture is drag only. The fade ignores Reduce Motion.
- Fixed (duet/a11y-p2-names): ImageTile: onPress without label gives a button with no name and no warning.
- Not a bug (the motion rule keeps fades under Reduce Motion, MOTION-1 and AX-3; no fade at all would be a product call): Modal: the fade ignores Reduce Motion.
- Fixed (duet/a11y-p2-motion): OtpInput (web): default autoComplete sms-otp is not the web one-time-code token.
- Fixed (duet/a11y-p2-motion): SensitiveField (web): default autoComplete password is not a valid token (current-password).
- Fixed (duet/a11y-p2-semantics): Rating (web): the adjustable role becomes role=slider, which hides its mark buttons and has no arrow keys.
- Fixed (duet/a11y-p2-semantics): SwipeableRow More, StatusAction busy, Switch busy (web): react-native-web drops accessibilityState, so no aria-expanded or aria-busy.
- Fixed (duet/a11y-decisions, read-only radio group, PP-3.5 contract changed; Chase can drop it): StepScale readOnly: rows have no radio role and say selected, not checked.
- Fixed (duet/a11y-p2-semantics): Stepper with onStepPress (web): buttons sit directly under role=list.
- Fixed (duet/a11y-p2-semantics): StickySectionList (web): role=list has no listitem children.
- Fixed (duet/a11y-p2-names): VideoPlayer: Pause, Play, Sound on and Sound off show fixed English words, so translated labels are never spoken (label-in-name).
- Spinner (Android): relies on the live region alone; check on a device whether TalkBack reads it when it appears.

## Text scale and right-to-left (the sweep, Dec 19)
Found by `src/native/__tests__/scale-rtl-sweep.test.tsx` (200% text, left-to-right and right-to-left, every story file). Each id is an allowlist entry there; fix it test-first, delete the entry and lower ALLOWLIST_MAX. Results table: docs/product/SCALE-RTL-RESULTS.md.
- A11Y-SR-1 Accordion (iPhone, Android, right-to-left): the chevron is a box with right and bottom edges turned 45 degrees; the phones swap the right edge to the left, so it may point sideways. Check on a phone first.
- A11Y-SR-2 MenuLine, so MenuRow and ListRow (web, right-to-left): the rule's inset is marginLeft and stays on the left. Use marginStart and update CL-22 and UX-R3 in kitMore.test.tsx with it.
- A11Y-SR-3 PasswordField, so KeyboardAvoidingForm (web, right-to-left): the Show button sits at right: 0 with paddingRight on the input. Use end and paddingEnd and update passwordFieldLayout.test.tsx with it.
- A11Y-SR-4 Slider (iPhone, Android, right-to-left): it flips its thumb and fill itself with left and right, and the phones swap left and right again, so it may draw unmirrored there. Check on a phone, then place with start or stop flipping itself.
- A11Y-SR-5 RangeSlider (iPhone, Android, right-to-left): the same double flip as A11Y-SR-4.
- A11Y-SR-6 Progress (web, right-to-left): the bar fills from left: 0 and the busy stripe slides on left. Product call: should it fill from the right?
- A11Y-SR-7 RangeBar (web, right-to-left): dot, ticks and fill sit at left percentages. Product call: should a range of numbers mirror? rangeBar.test.tsx pins left.
- A11Y-SR-8 DateStamp (every platform): its two words turn font scaling off. TYPE-8 allows it, the Baseline does not. Product call: keep the exception or let the stamp scale.
- A11Y-SR-9 AppTabBar (every platform): tab labels are one line, so a long one is cut at large text (still spoken whole). Product call: wrap to two lines, which changes the bar height.
- A11Y-SR-10 Chip (every platform): the label stops at two lines in the standard preset, so a long one is cut at large text (still spoken whole). Product call: lift the limit when the text is enlarged (kitGaps1Review pins two lines).
- Sweep gaps: the VideoPlayer story shows the player only after a press (the sweep renders it open itself); blocks, tuning and chat components are not swept yet; textAlign left or right is not checked.

## P3 and product calls
- Screen with a floating tab bar: no scroll padding, so a focused control at the bottom can sit behind the bar.
- VideoPlayer (Android): supportedOrientations works only on iOS.
- scripts/a11y-standards.mjs: Apple's Gauges page is missing from HIG_PAGES; RangeBar and FactorMeter would cite it.
- scripts/tests/site-a11y-notes-post.test.mjs: the citation-backing checks cover batch 1 only.
