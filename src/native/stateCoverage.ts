// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES CS-28, SPEC-COMPONENT-STATES-2 CS2-7..CS2-10, CS2-16: for every interactive component, where each state is
// proved. A value is a test ID ("CS-1"), or "n/a: reason" when the state does not apply (the reason says why). There are no "todo"
// rows. A cell that names a shared helper ("via pressedStyle", "via its Button") means the component draws that state through the
// helper or child the cited test renders, and the component itself is not rendered by that test. A cell that says "own ..., not
// rendered" cites the nearest test but names a look no test renders yet. Internal: not exported from the entry. Tests in
// `__tests__/statesPressedFocus.test.tsx` and `statesFollowupsCMap.test.tsx` read it.
type Entry = { pressed: string; disabled: string; busy: string; focus: string; error: string };

const NA_ERR = 'n/a: no error state';
const NA_BUSY = 'n/a: never busy';
const NA_OFF = 'n/a: cannot be disabled';
const NA_RO = 'n/a: read-only, never pressed';
const NA_TEXT = 'n/a: a text input, not a pressed control';
const NO_PROP = (who: string) => `n/a: ${who} has no disabled prop`;
const PRESS = 'CS-1 via pressedStyle';
const RING = 'CS-12 via the shared web focus ring';
const base = (over: Partial<Entry>): Entry => ({ pressed: 'CS-1', disabled: NA_OFF, busy: NA_BUSY, focus: 'CS-12', error: NA_ERR, ...over });

export const STATE_COVERAGE: Record<string, Entry> = {
  AddTile: base({ pressed: PRESS, focus: RING }),
  AlertDialog: base({ pressed: 'CS2-11', focus: RING }),
  BackButton: base({ pressed: PRESS, focus: RING }),
  Button: base({ disabled: 'CS-4', busy: 'CS-9', focus: 'CS-12' }),
  Chip: base({ disabled: 'CS-4' }),
  Choice: base({ disabled: 'CS-7', busy: 'CS-9' }),
  ErrorState: base({ pressed: 'n/a: not itself pressable (its Button is)', busy: 'CS-10', focus: 'n/a: not itself focusable (its Button is)' }),
  Field: base({ pressed: NA_TEXT, disabled: 'CS-20', focus: 'CS2-14', error: 'CS-15' }),
  IconButton: base({ disabled: 'CS-4', busy: 'CS-9' }),
  ImageTile: base({ pressed: PRESS, disabled: 'CS-4', focus: RING }),
  ListRow: base({ disabled: 'CS-4' }),
  MenuRow: base({ disabled: 'CS-4', busy: 'CS-9' }),
  SearchField: base({ disabled: 'CS-4' }),
  Accordion: base({ pressed: 'n/a: its header dims with its own fill, not pressedStyle, and no state test renders it yet', disabled: NO_PROP('Accordion'), focus: 'CS2-13' }),
  AppTabBar: base({ pressed: PRESS, focus: RING }),
  DatePicker: base({ pressed: PRESS, disabled: 'CS-4', focus: RING, error: 'CS-15' }),
  FAB: base({ pressed: PRESS, disabled: 'CS-4', busy: 'CS-9', focus: 'CS-12 (own ring, not rendered)' }),
  Link: base({ pressed: 'CS2-11', disabled: 'CS-4', focus: RING }),
  Menu: base({ pressed: PRESS, disabled: 'CS-4', focus: RING }),
  OtpInput: base({ pressed: NA_TEXT, disabled: 'CS-20', focus: 'CS-12 (own box edge, not rendered)', error: 'CS-15' }),
  PasswordField: base({ pressed: NA_TEXT, disabled: 'CS-20', focus: 'CS2-14', error: 'CS-15' }),
  SensitiveField: base({ pressed: NA_TEXT, disabled: 'CS-20', focus: 'CS2-14', error: 'CS-15' }),
  Popover: base({ pressed: PRESS, disabled: 'CS-4', focus: RING }),
  Rating: base({ pressed: 'n/a: draws no pressed look today (no test, a gap)', disabled: NO_PROP('Rating'), focus: 'CS2-13' }),
  Select: base({ pressed: PRESS, disabled: 'CS-4', focus: RING, error: 'CS-15' }),
  RangeSlider: base({ pressed: 'n/a: the handles are dragged, there is no press look', disabled: 'CS2-11 (same rule as Slider; RangeSlider\'s own TK-34 tests)', focus: 'CS2-13 (same ring as Slider; RangeSlider\'s own TK-31 tests)' }),
  Slider: base({ pressed: 'n/a: the thumb is dragged, there is no press look', disabled: 'CS2-11', focus: 'CS2-13' }),
  SwipeableRow: base({ pressed: 'n/a: draws no pressed look today (no test, a gap)', disabled: NO_PROP('SwipeableRow'), focus: 'CS2-13' }),
  Switch: base({ pressed: 'CS2-11', disabled: 'CS2-11', busy: 'CS-9', focus: 'CS2-13' }),
  Tabs: base({ pressed: PRESS, disabled: 'CS-4', focus: 'CS-12 (own ring, not rendered)' }),
  Textarea: base({ pressed: NA_TEXT, disabled: 'CS-20', focus: 'CS2-14', error: 'CS-15' }),
  ToastProvider: base({ pressed: 'CS-1 via STATE.pressedOpacity (its close button, not rendered)', focus: 'CS-12 (own ring, not rendered)' }),
  AddCard: base({ pressed: 'CS2-12', focus: 'CS2-13' }),
  Avatar: base({ pressed: 'CS2-12', disabled: NO_PROP('Avatar'), focus: 'CS2-13' }),
  AvatarTile: base({ pressed: 'CS2-12', focus: 'CS2-13' }),
  Banner: base({ pressed: 'n/a: not itself pressable (its close and action are)', focus: 'n/a: not itself focusable (its close and action are)' }),
  FeedCard: base({ pressed: PRESS, focus: RING }),
  VideoPlayer: base({ pressed: PRESS, focus: RING }),
  VideoPoster: base({ pressed: PRESS, focus: RING }),
  BatchReview: base({ disabled: 'n/a: Send is disabled through its Button', busy: 'n/a: Send is busy through its Button', pressed: PRESS, focus: RING }),
  UploadStatus: base({ pressed: PRESS, focus: RING }),
  DemoBar: base({ pressed: PRESS, focus: RING }),
  BottomSheet: base({ pressed: 'n/a: not itself pressable (its close is)', focus: 'n/a: not itself focusable (its close is)' }),
  ButtonGroup: base({ pressed: 'CS2-12', disabled: 'n/a: only its items take disabled, the group has no disabled prop', focus: 'CS2-13' }),
  Carousel: base({ pressed: 'n/a: swiped, and its Next and Previous draw no pressed look today (a gap)', disabled: NO_PROP('Carousel'), focus: 'CS2-13' }),
  Combobox: base({ pressed: NA_TEXT, disabled: 'n/a: only its options take disabled, the field has no disabled prop', focus: 'CS2-13', error: 'CS2-15' }),
  EmptyState: base({ pressed: 'n/a: not itself pressable (its Button is)', busy: 'CS-9 via its Button', focus: 'n/a: not itself focusable (its Button is)' }),
  ImageViewer: base({ pressed: 'n/a: pinch and drag gestures, and its Buttons carry the press', disabled: 'CS2-16', focus: 'CS-12 via its Buttons' }),
  InputGroup: base({ pressed: NA_TEXT, disabled: 'n/a: no disabled prop, the input takes editable false', focus: 'CS-12 (own box ring, not rendered)', error: 'CS2-15' }),
  Modal: base({ pressed: 'n/a: not itself pressable (its close is)', focus: 'n/a: not itself focusable (its close is)' }),
  Mosaic: base({ pressed: 'n/a: not itself pressable (its ImageTiles are)', disabled: 'n/a: its ImageTiles take disabled, the grid does not', focus: 'n/a: not itself focusable (its ImageTiles are)' }),
  Notice: base({ pressed: 'n/a: not itself pressable (its close is)', focus: 'n/a: not itself focusable (its close is)' }),
  PullToRefresh: base({ pressed: 'n/a: pulled by a drag, and its refresh Button carries the press', busy: 'CS2-16', focus: 'n/a: not itself focusable (its refresh Button is)' }),
  Stepper: base({ pressed: 'n/a: draws no pressed look today (no test, a gap)', disabled: NO_PROP('Stepper'), focus: 'n/a: draws no web focus ring today (no test, a gap)' }),
  StickySectionList: base({ pressed: 'n/a: not itself pressable (its rows are)', focus: 'n/a: not itself focusable (its rows are)' }),
  PinPad: base({ pressed: PRESS, disabled: 'CS-4', focus: RING, error: 'CS-15' }),
  RangeBar: base({ pressed: NA_RO, disabled: NA_RO, busy: NA_RO, focus: NA_RO }),
  StepScale: base({ pressed: PRESS, disabled: 'CS-4', focus: RING }),
  FactorMeter: base({ pressed: NA_RO, disabled: NA_RO, busy: NA_RO, focus: NA_RO }),
  StatusAction: base({ pressed: PRESS, disabled: 'CS-4', busy: 'CS-9', focus: 'CS-12 (own ring, not rendered)' }),
};
