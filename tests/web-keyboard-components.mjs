// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Which Native stories the keyboard sweep (tests/web-keyboard.browser.test.mjs) must reach by Tab, and which draw
// nothing to operate. KB-1 fails when a Native story is in neither list (a new component must be placed), and KB-2
// fails when a story passes a handler, or the component's file uses Pressable, TextInput or a key handler, but the
// name sits in STATIC. Names are the last part of the story title (Native/<Name>).

/** Every Native story with something to press, type in, pick or slide. */
export const INTERACTIVE = [
  'Accordion', 'AddCard', 'AddTile', 'AlertDialog', 'AppTabBar', 'Avatar', 'AvatarTile', 'BackButton', 'Banner',
  'BatchReview', 'BottomSheet', 'Button', 'ButtonGroup', 'Carousel', 'Checkbox', 'Chip', 'Choice', 'Combobox',
  'DatePicker', 'DemoBar', 'EmptyState', 'ErrorState', 'FAB', 'FeedCard', 'Field', 'IconButton', 'ImageTile',
  'ImageViewer', 'InputGroup', 'KeyboardAvoidingForm', 'Link', 'ListRow', 'Menu', 'MenuLine', 'MenuRow', 'Modal',
  'Mosaic', 'Notice', 'OtpInput', 'PasswordField', 'PinPad', 'Popover', 'PullToRefresh', 'RangeSlider', 'Rating',
  'Screen', 'SearchField', 'Select', 'SensitiveField', 'Slider', 'StatusAction', 'StepScale', 'Stepper',
  'SwipeableRow', 'Switch', 'Tabs', 'Textarea', 'Tiles', 'Toast', 'VideoPlayer', 'VideoPoster',
];

/** Native stories with nothing to operate, each with the reason. */
export const STATIC = {
  Badge: 'a count or word on a surface; not pressable',
  Card: 'a surface for other parts; its story has no control',
  DateStamp: 'a printed date',
  Divider: 'a rule between sections',
  FactorMeter: 'a read-only gauge',
  GroupedSection: 'a titled group around other parts; its story has no control',
  Loading: 'a busy indicator with words',
  Progress: 'a read-only bar',
  RangeBar: 'a read-only gauge',
  Row: 'a layout helper',
  ScreenHeader: 'a title block; its story passes no back action',
  Skeleton: 'a placeholder while loading',
  Spinner: 'a busy indicator',
  Stack: 'a layout helper',
  StickySectionList: 'a list with sticky headers; its story rows are words only',
  Txt: 'text',
  UploadStatus: 'a status line; its story passes no retry or cancel action',
};

/**
 * Findings filed rather than fixed: finding id (as the sweep prints it) -> reason and where it is tracked. The sweep
 * reports these as known instead of failing, and fails when one stops happening so the list can't go stale.
 * Empty until the first Mac run (abundance-town's mac-bb-browser dispatch) shows what fails.
 */
export const KNOWN = {};
