# Screen reader check: the fixed accessibility lines

Every line marked Fixed in [A11Y-CODE-FOLLOWUPS.md](A11Y-CODE-FOLLOWUPS.md) was fixed test-first, but only unit tests have checked it. Nobody has listened with a real VoiceOver, TalkBack or browser screen reader yet (QA-R1 in [the announcement run](../runs/2026-12-15-qa-tdd-a11y-announce.md)). This page is the script for that check: one person, three screen readers, about 15 minutes once the catalogs are open. Write what you hear in the Pass/Fail and Notes cells, then fill in the [results template](#results-template).

`scripts/tests/screen-reader-check.test.mjs` (SRC-0..SRC-7) fails when a component on a Fixed line has no row here, so a new Fixed line needs a row in the same PR.

## Before you start (not counted in the 15 minutes)

1. Use a build from `main` that has the fixes (the Fixed lines landed Dec 15 to 19). On a computer with this repo: `npm ci`, then `npm run storybook` for the browser and `npm run storybook:device` for the phones ([ON-DEVICE-STORYBOOK.md](../ON-DEVICE-STORYBOOK.md): scan the code with Expo Go). The hosted catalog only counts if it was built after the fixes merged.
2. Open a story:
   - Phone: the Storybook menu at the bottom, then Native, the component, the story (for example Native, Loading, Light).
   - Browser: open the story on its own page, `http://localhost:6006/iframe.html?id=<id>&viewMode=story`, where the id is Storybook's own: the title and the story name in lower case, joined by `--` (Native/Loading, Light is `native-loading--light`; Native/UploadStatus, Light is `native-uploadstatus--light`; Native/BottomSheet, Example is `native-bottomsheet--example`). Reloading that page mounts the story fresh, which is how you hear an announcement again.
3. Turn the screen reader on and show its words on screen, so you can copy them:
   - VoiceOver (iPhone): Settings, Accessibility, VoiceOver; turn on Caption Panel there. Swipe right for the next item, double-tap to press.
   - TalkBack (Android): Settings, Accessibility, TalkBack; in TalkBack's developer settings turn on Display speech output. Swipe right for the next item, double-tap to press.
   - Browser: VoiceOver on a Mac with Safari (Command-F5; its caption panel is on by default), or NVDA with Firefox or Chrome on Windows (NVDA menu, Tools, Speech Viewer). Tab and Shift-Tab move between controls; the reader's own reading keys (VoiceOver keys, or NVDA browse mode arrows) reach text that is not a control.

## How to read a row

- **Expect to hear**: the words in quotes are the exact accessible name or announcement, read from the component code and its tests with the story's own values. After the quotes come the role and state the reader must convey; each reader says those in its own words (for example a switch's on state), so judge the meaning, not the wording.
- **Pass**: the quoted words are spoken once, and the role and state come across. **Fail**: words missing, different, cut off, or read twice. **Blocked**: the state cannot be reached from the story; say why.
- **Source**: the test ids that pin this behaviour, so a failure can be traced to the code.
- The Notes cell is for what you actually heard when it differs, and anything odd (order, focus jumping, a stale word).

## Pass 1: VoiceOver (iPhone), about 5 minutes

| # | Component | Device | Story | Do this | Expect to hear | Source | Pass/Fail | Notes |
|---|---|---|---|---|---|---|---|---|
| V1 | Loading | VoiceOver (iPhone) | Native/Loading, Light | Open the story and listen without touching. | "Loading your list" announced once by itself as the story opens. Swiping to the words reads them again; that is the text, not a second announcement. | A11Y-FIX-1 | | |
| V2 | UploadStatus | VoiceOver (iPhone) | Native/UploadStatus, Light | Open the story and listen, then swipe through. | Announced once, as one sentence: "Sending 13 of 48 items… 2 items: Waiting to send. 1 item: Didn't send." Then by swiping: "Keep this open until everything is sent.", "Sending 13 of 48 items…", "2 items: Waiting to send", "We'll keep trying while this stays open.", "1 item: Didn't send", "The server said no. Try again in a moment.", "Try again to send this" button, "Remove this from the list" button. | A11Y-FIX-3; QA-R3, QA-R4 | | |
| V3 | VideoPlayer | VoiceOver (iPhone) | Native/VideoPlayer, Light | Double-tap "Open the player", then swipe through the player. | "Open the player" button. Then "Close the video" button, "Video here (playing, sound on)", "Pause the video" button, "Turn sound off" button; each name holds its visible word (Close, Pause, Sound off). The error line is Blocked here: no story shows the failed state. When one does: "This video can't play right now." announced once as it appears, then "Try again" button. | A11Y-FIX-4, A11Y-P2-11 | | |
| V4 | BottomSheet | VoiceOver (iPhone) | Native/BottomSheet, Example | Double-tap "Sort options". Swipe through the sheet. Double-tap Close, then open it again. | On opening: "Sort options" announced once. Then "Newest first" button, "Oldest first" button, "Close" button; swiping never leaves the sheet for the page behind. Opening it again announces "Sort options" again. | A11Y-P2-1 | | |
| V5 | Avatar | VoiceOver (iPhone) | Native/Avatar, Light | Swipe through. | "Ada Lovelace" three times (small, medium, large), "Grace, Online", "Alan Turing" button. The Katherine Johnson picture is skipped; next is the text "Katherine Johnson (the name is drawn, so the avatar is hidden from screen readers)". A decorative avatar with onPress has no story; unit tests only. | A11Y-P2-7 | | |
| V6 | AvatarTile | VoiceOver (iPhone) | Native/AvatarTile, Light | Swipe through. | "Everyone, 8 people, picked" button, selected. "The Smiths, 3 people, not picked" button. Odd counts (1.5, -1, not a number) have no story; unit tests only. | A11Y-P2-8 | | |
| V7 | IconButton | VoiceOver (iPhone) | Native/IconButton, Light, then Disabled | Swipe through both stories. | Light: "Add an item" button, "Close this window" button. Disabled: "Add an item (unavailable)" and "Close this window (unavailable)", both dimmed. Each name holds its visible word (Add, Close). | A11Y-P2-9 | | |
| V8 | ImageTile | VoiceOver (iPhone) | Native/ImageTile, Light | Swipe through. | "Open the first image" button, "Open the last image, and 5 more" button (the "+5" is not read on its own), "Not tappable" image. A tile with onPress and no label (named "Open") has no story; unit tests only. | A11Y-P2-10 | | |
| V9 | ImageViewer | VoiceOver (iPhone) | Native/ImageViewer, Open | Swipe through. Double-tap Zoom in, swipe on, double-tap Pan left until it stops. | "1 of 3", "Close" button, "A red-to-orange gradient" image, "Previous" button dimmed, "Zoom out" button dimmed, "Zoom in" button, "Next" button. After Zoom in: "Zoom in" dimmed, "Zoom out" available, and four new buttons "Pan left", "Pan up", "Pan down", "Pan right". Each Pan left moves the picture; at the edge "Pan left" is dimmed but still read. | A11Y-P2-13 | | |
| V10 | StepScale (read-only) | VoiceOver (iPhone) | Native/StepScale, Light | Swipe to the second group. | "Impact, read-only", then "1, Low, Barely noticeable", "2, Medium, Some effect on the week", "3, High, A clear effect that needs a plan" selected, "4, Severe". On the phones the rows have no radio role and no double-tap action; the radio role with checked is the web's (B9). | A11Y-P2-3 | | |

## Pass 2: TalkBack (Android), about 3 minutes

| # | Component | Device | Story | Do this | Expect to hear | Source | Pass/Fail | Notes |
|---|---|---|---|---|---|---|---|---|
| T1 | VideoPlayer | TalkBack (Android) | Native/VideoPlayer, Light | Double-tap "Open the player", swipe through. | Same names as V3: "Close the video", "Video here (playing, sound on)", "Pause the video", "Turn sound off", all buttons except the video line. Error line Blocked (no failed story). When one exists: "This video can't play right now." exactly once. The code sets an assertive live region and also announces, so hearing it twice confirms QA-R1. | A11Y-FIX-4; QA-R1 | | |
| T2 | Spinner | TalkBack (Android) | Native/Spinner, Light | Open the story and listen, then swipe through. | Open question from the P2 list: Android has no announcement, only the polite live region. Write down whether "Loading messages" or "Saving" is said by itself as the story opens. Swiping: "Loading messages" progress bar, busy; "Saving" progress bar, busy. | Spinner (Android) P2 line | | |
| T3 | BottomSheet | TalkBack (Android) | Native/BottomSheet, Example | Double-tap "Sort options", swipe through. | Android was left as it was (no announcement in code). Write down whether "Sort options" is said on opening. Then "Newest first" button, "Oldest first" button, "Close" button. | A11Y-P2-1 | | |

## Pass 3: browser screen reader, about 7 minutes

| # | Component | Device | Story | Do this | Expect to hear | Source | Pass/Fail | Notes |
|---|---|---|---|---|---|---|---|---|
| B1 | Loading | Browser (VoiceOver on Mac or NVDA) | native-loading--light | Reload the page and listen. Then read to the very end of the page with the reader's reading keys. | "Loading your list" once, about a moment after the page loads. At the end of the page the hidden status region still holds "Loading your list": known, a product call (QA-R2). | A11Y-FIX-1; QA-R2 | | |
| B2 | Spinner | Browser (VoiceOver on Mac or NVDA) | native-spinner--light | Reload and listen, then read through. | "Saving" once. The story mounts two spinners together and the shared region keeps only the last words written within 150 ms, so "Loading messages" is not announced (the debounce the post-build tests pin). Reading through: "Loading messages" progress bar, busy; "Saving" progress bar, busy. | A11Y-FIX-2 | | |
| B3 | UploadStatus | Browser (VoiceOver on Mac or NVDA) | native-uploadstatus--light | Reload and listen. | "Sending 13 of 48 items… 2 items: Waiting to send. 1 item: Didn't send." once (not once per card, not twice). | A11Y-FIX-3 | | |
| B4 | VideoPlayer | Browser (VoiceOver on Mac or NVDA) | native-videoplayer--light | Press "Open the player", Tab through. | "Close the video" button, "Pause the video" button, "Turn sound off" button. Error line Blocked (no failed story). When one exists: "This video can't play right now." once; the line is an alert and also goes to the shared region, so twice confirms QA-R1. | A11Y-FIX-4, A11Y-P2-11; QA-R1 | | |
| B5 | SwipeableRow | Browser (VoiceOver on Mac or NVDA) | native-swipeablerow--light | Tab to the first More, press Enter, then Shift-Tab to the actions; press More again. | "More" button, collapsed. After Enter: expanded, and "Archive" and "Delete" buttons appear. The code draws them before the row, so they come before More in Tab order (reach them with Shift-Tab). Each focused action shows a ring you can see against its own fill. More again: collapsed. The second row has its own "More" button. | A11Y-FIX-5, A11Y-P2-2 | | |
| B6 | Switch | Browser (VoiceOver on Mac or NVDA) | native-switch--light | Tab to the switch, press Space twice, then Tab once more. | "Reminders" switch, on. Space: off, the visible word changes to "Off", the page does not scroll. Space again: on. The next Tab leaves the switch: one Tab stop, no hidden second control. | A11Y-FIX-6, A11Y-P2-2 | | |
| B7 | Tabs, segmented | Browser (VoiceOver on Mac or NVDA) | native-tabs--light | Tab into the second tab row (the filled pills), then press Right Arrow. | "Inbox, 3" tab, selected; the focused filled pill shows an outline you can see against the accent. Right Arrow: "Sent" tab, selected, and the outline moves with it; the panel reads "The sent panel". | A11Y-FIX-7 | | |
| B8 | StepScale | Browser (VoiceOver on Mac or NVDA) | native-stepscale--light | Tab into the first group, then press Down Arrow. | Group "Impact"; "2, Medium, Some effect on the week" radio, checked; the focused row looks different from the same row unfocused. Down Arrow: "3, High, A clear effect that needs a plan" radio, checked, and the look moves with focus. | A11Y-FIX-8 | | |
| B9 | StepScale (read-only) | Browser (VoiceOver on Mac or NVDA) | native-stepscale--light | Read the second group with the reading keys, then Tab past it. | Group "Impact, read-only", read-only; four radios with the names in V10, only "3, High, A clear effect that needs a plan" checked. Tab skips the rows. (Open PR 190 gives the group one Tab stop; if it has merged, Tab stops once on the checked row.) | A11Y-P2-3 | | |
| B10 | BottomSheet | Browser (VoiceOver on Mac or NVDA) | native-bottomsheet--example | Press "Sort options". | A dialog named "Sort options" (modal) is read on entering it, with no separate announcement. Then "Newest first" button, "Oldest first" button, "Close" button. | A11Y-P2-1 | | |
| B11 | FAB | Browser (VoiceOver on Mac or NVDA) | native-fab--light | Tab to the floating button. | "Add item" button. Whether a focused control can hide under the FAB is Blocked here: the story does not use Screen's fabSpace (see B12). | A11Y-P2-17 | | |
| B12 | Screen | Browser (VoiceOver on Mac or NVDA) | native-screen--light | Blocked until a story turns on fabSpace (with a FAB) or a floating tab bar. Then Tab down through every control. | No control that takes focus is fully covered by the FAB or the floating tab bar; each scrolls above it. The tab bar case comes with open PR 196. | A11Y-P2-17 | | |
| B13 | InputGroup | Browser (VoiceOver on Mac or NVDA) | native-inputgroup--light | Tab to the Search field. | "Search" edit text, invalid, described by "Type at least two letters."; a focus outline shows besides the red error border. | A11Y-P2-16 | | |
| B14 | OtpInput | Browser (VoiceOver on Mac or NVDA) | native-otpinput--light | Tab to each field; inspect each input in the browser's developer tools. | "Sign-in code, 6 digits" edit text. "PIN, 4 digits" edit text, invalid, described by "That PIN is not right.". Both inputs carry autocomplete="one-time-code". | A11Y-P2-14 | | |
| B15 | SensitiveField | Browser (VoiceOver on Mac or NVDA) | native-sensitivefield--light | Tab to each field; inspect each input. | "Password" secure (masked) edit text, autocomplete="current-password" (the browser may offer saved passwords). "Code from your text message" edit text, autocomplete="one-time-code". "Private note" edit text, invalid, described by "Keep this short.", autocomplete="off". | A11Y-P2-15 | | |
| B16 | Rating | Browser (VoiceOver on Mac or NVDA) | native-rating--light | Tab into Quality, press Right Arrow three times, then Tab. In Clearable, press Left Arrow until nothing is checked. | Radio group "Quality"; Tab lands on "3 of 5" radio, checked. Right Arrow: "4 of 5" checked, then "5 of 5", and the third press stays on "5 of 5" (no wrap). Tab leaves the group (one Tab stop). Clearable: Left Arrow from "1 of 5" leaves nothing checked (allowClear); the two groups share one value in the story, so Quality follows it. Then "Average review, 4 of 5" image and "Out of ten, 7 of 10" image, no radios. | A11Y-P2-6 | | |
| B17 | StatusAction | Browser (VoiceOver on Mac or NVDA) | native-statusaction--light | Read through with the reading keys (the last two are disabled, so Tab may skip them). | "Start the day" button, "Stop the day" button, "Pause" button, then "Start the day" button, busy and unavailable, then "Start the day" button, unavailable (not busy). | A11Y-P2-2 | | |
| B18 | Stepper | Browser (VoiceOver on Mac or NVDA) | native-stepper--light | Read both lists with the reading keys, then Tab through. | First list, 4 items: "Step 1 of 4, Account, complete" button, "Step 2 of 4, Profile, complete" button, "Step 3 of 4, Review, current", "Step 4 of 4, Done, upcoming". Second list, 4 items: "Step 1 of 4, Account, current", then Profile, Review and Done, upcoming. Tab reaches only the two finished-step buttons. | A11Y-P2-4 | | |
| B19 | StickySectionList | Browser (VoiceOver on Mac or NVDA) | native-stickysectionlist--light | Read the list with the reading keys. | A list whose items are the headings "Today", "Yesterday" and "Earlier" and the rows ("Today item 1" and on). The empty "Nothing here" section adds no item. The item count the reader gives matches what it can reach (rows load as you scroll). | A11Y-P2-5 | | |

## Not reachable from a story yet

Some fixed states have no story, so this script marks them Blocked or checks only the default state: the VideoPlayer error line (A11Y-FIX-4, QA-R1), Screen fabSpace and the floating tab bar (A11Y-P2-17, B11 and B12), an ImageTile with onPress and no label, a decorative Avatar with onPress, odd AvatarTile counts, an IconButton label without its word, translated VideoPlayer words, a busy Switch. The upload findings are not reachable either: the finish is silent because the list renders nothing once the last job is sent (QA-R3), and a batch of one reads "Sending 1 of 1 items" (QA-R4). Adding stories for these is code work outside this page.

QA-R5, QA-R6 and QA-R7 in the announcement run are about the test harness and the run ledger, not about what is spoken, so they have no row.

## Results template

Copy this block into `docs/runs/<date>-screen-reader-check.md`, one block per device, and open a PR with it. Each Fail or surprising Note becomes a line in [A11Y-CODE-FOLLOWUPS.md](A11Y-CODE-FOLLOWUPS.md) with its row number, and gets a failing test before its fix.

```
Date:
Tester:
Device and OS:            (for example iPhone 15, iOS 26.2; Pixel 8, Android 16; MacBook, macOS 26 with Safari 26)
Screen reader and version:
Build:                    (commit sha of main, or the catalog build date)
Time taken:

Row | Pass/Fail/Blocked | What I heard, when it differs
V1  |                   |
...

New findings (one per line):
SRC-R1 | P1 or P2 | row | component | what was heard | what the row expected
```
