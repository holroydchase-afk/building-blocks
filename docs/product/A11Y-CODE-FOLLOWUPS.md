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

## P3 and product calls
- Fixed (duet/i375-screen-tabbar-padding, web scroll padding; the content already ended with the bar's room on every platform): Screen with a floating tab bar: no scroll padding, so a focused control at the bottom can sit behind the bar. iOS and Android have no scroll padding, so there only the end of the content clears the bar.
- VideoPlayer (Android): supportedOrientations works only on iOS.
- Fixed (duet/i376-a11y-gauges-citations): scripts/a11y-standards.mjs: Apple's Gauges page is missing from HIG_PAGES; RangeBar and FactorMeter would cite it. Gauges is now allowed, and RangeBar and FactorMeter cite it in place of the general Accessibility page.
- Fixed (duet/i376-a11y-gauges-citations): scripts/tests/site-a11y-notes-post.test.mjs: the citation-backing checks cover batch 1 only. They now run over every doc with a Standards list (all ten batches). The patterns take the other wordings the batches use for the same fact; 7 docs that cited a criterion without saying it got one true sentence each, read from the code (AvatarTile, Badge, Banner, ButtonGroup, InputGroup, RangeBar, VideoPoster). No citation was dropped.
