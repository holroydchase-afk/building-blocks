# Text-scale and right-to-left sweep: results (Dec 19)

The Baseline says every component's text scales with the phone's text size. `src/native/__tests__/scale-rtl-sweep.test.tsx` checks that for every component `src/native/index.ts` exports, and checks right-to-left layout while it is there.

## How it runs
- Every story file in `src/native/stories` is rendered at 200% text (the theme, the window and the system font scale all at 2), once left-to-right and once right-to-left. Light and Dark share one render, so each is swept once. The VideoPlayer story opens the player only on a press, so the sweep also renders the open player and its error state (row VideoPlayerOpen).
- SR-1 fails if any exported component is not rendered by some story (ThemeProvider and IconProvider are providers and draw nothing of their own).
- Checks on every element: S1 no `allowFontScaling={false}`; S2 no `maxFontSizeMultiplier` cap below 2; S3 no fixed height on text; S4 no `numberOfLines` on text inside a control; S5 no fixed height on a control that holds text; R1 no one-sided physical left or right style; R2 no opting out of mirroring (a row that turns `row-reverse` only in right-to-left, or a forced left-to-right direction).
- Why R1: react-native-web 0.21 mirrors only start and end styles in right-to-left. iPhone and Android swap left and right by themselves (the default), so a one-sided `right: 0` stays on the right on the web, and a component that already flips itself with `left` flips twice on phones. `start`, `end`, `marginStart`, `paddingEnd`, `borderEndWidth` mirror the same way everywhere.
- A finding passes only when it is on the allowlist (a gap, filed below as an A11Y-SR id, owned, may only shrink) or on the opt-outs (deliberate, owned, with a reason). An entry that no longer matches a finding fails the sweep, so a fixed gap has to leave the list.
- Not covered: what a real screen does at 200% (these are rendered style checks, not pixels), `textAlign` left or right, components outside `/native` (blocks, tuning, chat), and stories that only show a component closed. Nothing here was checked with real VoiceOver, TalkBack, a phone in a right-to-left language or a browser with `dir="rtl"`.

## Fixed in this change (start and end in place of left and right)
AlertDialog's button divider, AppTabBar's badge, Avatar's status dot, AvatarTile's overlap and tick, DateStamp's corner, DemoBar's divider, padding and push, Modal's header padding, Toast's button push and VideoPoster's corner. On iPhone and Android nothing changes (they already swapped these); on the web they now mirror. An app that turns the swap off with `I18nManager.swapLeftAndRightInRTL(false)` now sees these mirror on phones too.

## Gaps (allowlist) and opt-outs
| Entry id | Component | Check | Owner | Next step |
|---|---|---|---|---|
| A11Y-SR-1 | Accordion | R1 | Building Blocks a11y queue | Chevron drawn with a right edge; check on a phone in right-to-left before changing it |
| A11Y-SR-2 | MenuLine (in MenuRow, ListRow) | R1 | Building Blocks a11y queue | marginStart, and update CL-22 and UX-R3 with it |
| A11Y-SR-3 | PasswordField (in KeyboardAvoidingForm) | R1 | Building Blocks a11y queue | end and paddingEnd, and update passwordFieldLayout.test.tsx with it |
| A11Y-SR-4 | Slider | R1 | Building Blocks a11y queue | Flips itself and then phones flip it again; check on a phone, then use start or stop self-flipping |
| A11Y-SR-5 | RangeSlider | R1 | Building Blocks a11y queue | Same as A11Y-SR-4 |
| A11Y-SR-6 | Progress | R1 | Chase (product call) | Should a progress bar fill from the right in right-to-left? |
| A11Y-SR-7 | RangeBar | R1 | Chase (product call) | Should a range of numbers mirror in right-to-left? |
| A11Y-SR-8 | DateStamp (in Tiles) | S1 | Chase (product call) | Keep the TYPE-8 exception, or let the stamp scale |
| A11Y-SR-9 | AppTabBar | S4 | Chase (product call) | Let tab labels wrap to two lines at large text? |
| A11Y-SR-10 | Chip | S4 | Chase (product call) | Lift the two-line limit when the text is enlarged? |
| SR-OPT-1 | Carousel | R2 | Building Blocks maintainers | Deliberate: left-to-right scroller, slides laid out reversed |
| SR-OPT-2 | OtpInput | R2 | Building Blocks maintainers | Deliberate: a code reads left to right in every language |
| SR-OPT-3 | Avatar | S4 | Building Blocks maintainers | Deliberate: one or two initials, the name is the spoken label |
| SR-OPT-4 | Mosaic, ImageTile | S4 | Building Blocks maintainers | Deliberate: the +N count is one line (UX-R5) and spoken in the label |

## Result per story file
"pass" means no finding at all. An id means every finding there is listed under that id. SR-5 fails if this table and the sweep disagree.

| Story | 200% text | Right-to-left | Note |
|---|---|---|---|
| Accordion | pass | A11Y-SR-1 |  |
| AddCard | pass | pass |  |
| AddTile | pass | pass |  |
| AlertDialog | pass | pass | fixed: divider uses borderEnd |
| AppTabBar | A11Y-SR-9 | pass | fixed: badge uses end |
| Avatar | SR-OPT-3 | pass | fixed: status dot uses end |
| AvatarTile | pass | pass | fixed: overlap uses marginStart, tick uses end |
| BackButton | pass | pass |  |
| Badge | pass | pass |  |
| Banner | pass | pass |  |
| BatchReview | pass | pass |  |
| BottomSheet | pass | pass |  |
| Button | pass | pass |  |
| ButtonGroup | pass | pass |  |
| Card | pass | pass |  |
| Carousel | pass | SR-OPT-1 |  |
| Checkbox | pass | pass |  |
| Chip | A11Y-SR-10 | pass |  |
| Choice | pass | pass |  |
| Combobox | pass | pass |  |
| DatePicker | pass | pass |  |
| DateStamp | A11Y-SR-8 | pass | fixed: stamp uses end |
| DemoBar | pass | pass | fixed: divider, padding and push use start/end |
| Divider | pass | pass |  |
| EmptyState | pass | pass |  |
| ErrorState | pass | pass |  |
| FAB | pass | pass |  |
| FactorMeter | pass | pass |  |
| FeedCard | pass | pass |  |
| Field | pass | pass |  |
| GroupedSection | pass | pass |  |
| IconButton | pass | pass |  |
| ImageTile | SR-OPT-4 | pass |  |
| ImageViewer | pass | pass |  |
| InputGroup | pass | pass |  |
| KeyboardAvoidingForm | pass | A11Y-SR-3 |  |
| Link | pass | pass |  |
| ListRow | pass | A11Y-SR-2 |  |
| Loading | pass | pass |  |
| Menu | pass | pass |  |
| MenuLine | pass | A11Y-SR-2 |  |
| MenuRow | pass | A11Y-SR-2 |  |
| Modal | pass | pass | fixed: header padding uses start/end |
| Mosaic | SR-OPT-4 | pass |  |
| Notice | pass | pass |  |
| OtpInput | pass | SR-OPT-2 |  |
| PasswordField | pass | A11Y-SR-3 |  |
| PinPad | pass | pass |  |
| Popover | pass | pass |  |
| Progress | pass | A11Y-SR-6 |  |
| PullToRefresh | pass | pass |  |
| RangeBar | pass | A11Y-SR-7 |  |
| RangeSlider | pass | A11Y-SR-5 |  |
| Rating | pass | pass |  |
| Row | pass | pass |  |
| Screen | pass | pass |  |
| ScreenHeader | pass | pass |  |
| SearchField | pass | pass |  |
| Select | pass | pass |  |
| SensitiveField | pass | pass |  |
| Skeleton | pass | pass |  |
| Slider | pass | A11Y-SR-4 |  |
| Spinner | pass | pass |  |
| Stack | pass | pass |  |
| StatusAction | pass | pass |  |
| StepScale | pass | pass |  |
| Stepper | pass | pass |  |
| StickySectionList | pass | pass |  |
| SwipeableRow | pass | pass |  |
| Switch | pass | pass |  |
| Tabs | pass | pass |  |
| Textarea | pass | pass |  |
| Tiles | A11Y-SR-8 | pass | fixed: overlap, tick and stamp use start/end |
| Toast | pass | pass | fixed: buttons pushed with marginStart |
| Txt | pass | pass |  |
| UploadStatus | pass | pass |  |
| VideoPlayer | pass | pass |  |
| VideoPlayerOpen | pass | pass | sweep fixture: the story opens the player only on a press |
| VideoPoster | pass | pass | fixed: corner uses start |
