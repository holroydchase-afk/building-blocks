// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SPEC-COMPONENT-STATES CS-28: for every interactive component, where each state is proved. A value is a test ID
// ("CS-1"), or "n/a: reason" when the state does not apply, or "todo: ID batch" while it is still owed. Internal: not
// exported from the entry. Tests in `__tests__/statesPressedFocus.test.tsx` read it.
type Entry = { pressed: string; disabled: string; busy: string; focus: string; error: string };

const NA_ERR = 'n/a: no error state';
const NA_BUSY = 'n/a: never busy';
const NA_OFF = 'n/a: cannot be disabled';
const todo = (id: string) => `todo: ${id} batch M1.3`;
const base = (over: Partial<Entry>): Entry => ({ pressed: 'CS-1', disabled: NA_OFF, busy: NA_BUSY, focus: 'CS-12', error: NA_ERR, ...over });

export const STATE_COVERAGE: Record<string, Entry> = {
  AddTile: base({}),
  AlertDialog: base({ pressed: 'todo: CS-1 own fill, batch M1.3' }),
  BackButton: base({}),
  Button: base({ disabled: 'CS-4', busy: 'CS-9', focus: 'CS-12' }),
  Chip: base({ disabled: 'CS-4' }),
  Choice: base({ disabled: 'CS-7', busy: 'CS-9' }),
  ErrorState: base({ pressed: 'n/a: not itself pressable (its Button is)', busy: 'CS-10', focus: 'n/a: not itself focusable (its Button is)' }),
  Field: base({ pressed: 'n/a: text input', disabled: 'CS-20', focus: todo('CS-12 accent edge'), error: 'CS-15' }),
  IconButton: base({ disabled: 'CS-4', busy: 'CS-9' }),
  ImageTile: base({ disabled: 'CS-4' }),
  ListRow: base({ disabled: 'CS-4' }),
  MenuRow: base({ disabled: 'CS-4', busy: 'CS-9' }),
  SearchField: base({ disabled: 'CS-4' }),
  Accordion: base({ pressed: todo('CS-1'), disabled: todo('CS-4'), focus: todo('CS-12') }),
  AppTabBar: base({ pressed: 'CS-1' }),
  DatePicker: base({ pressed: todo('CS-1'), disabled: 'CS-4', error: 'CS-15' }),
  FAB: base({ pressed: 'CS-1', disabled: 'CS-4', busy: 'CS-9' }),
  Link: base({ pressed: todo('CS-1'), disabled: 'CS-4' }),
  Menu: base({ pressed: 'CS-1', disabled: 'CS-4' }),
  OtpInput: base({ pressed: 'n/a: text input', disabled: 'CS-20', error: 'CS-15' }),
  PasswordField: base({ pressed: 'n/a: text input', disabled: 'CS-20', error: 'CS-15' }),
  Popover: base({ pressed: 'CS-1', disabled: 'CS-4' }),
  Rating: base({ pressed: todo('CS-1'), disabled: todo('CS-4') }),
  Select: base({ pressed: todo('CS-1'), disabled: 'CS-4', error: 'CS-15' }),
  Slider: base({ pressed: 'n/a: drag', disabled: todo('CS-4') }),
  SwipeableRow: base({ pressed: todo('CS-1'), disabled: todo('CS-4') }),
  Switch: base({ pressed: todo('CS-1'), disabled: todo('CS-4'), busy: 'CS-9' }),
  Tabs: base({ pressed: 'CS-1', disabled: 'CS-4' }),
  Textarea: base({ pressed: 'n/a: text input', disabled: 'CS-20', error: 'CS-15' }),
  ToastProvider: base({ pressed: 'CS-1' }),
  // Added by QA-R4 (drift guard): every interactive export has a row. Honest: "todo" where the state applies but is not yet proved.
  AddCard: base({ pressed: todo('CS-1') }),
  Avatar: base({ pressed: todo('CS-1'), focus: todo('CS-12'), disabled: 'n/a: onPress only, no disabled prop' }),
  AvatarTile: base({ pressed: todo('CS-1'), focus: todo('CS-12') }),
  Banner: base({ pressed: 'n/a: not pressable (its close and action are)', focus: todo('CS-12') }),
  BottomSheet: base({ pressed: 'n/a: not itself pressable (its close is)', focus: todo('CS-12') }),
  ButtonGroup: base({ pressed: todo('CS-1'), disabled: todo('CS-4'), focus: todo('CS-12') }),
  Carousel: base({ pressed: 'n/a: swipe', disabled: todo('CS-4'), focus: todo('CS-12') }),
  Combobox: base({ pressed: todo('CS-1'), disabled: todo('CS-4'), focus: todo('CS-12'), error: todo('CS-15') }),
  EmptyState: base({ pressed: 'n/a: not itself pressable (its Button is)', busy: 'CS-10', focus: 'n/a: not itself focusable (its Button is)' }),
  ImageViewer: base({ pressed: 'n/a: gesture', disabled: todo('CS-4'), focus: todo('CS-12') }),
  InputGroup: base({ pressed: 'n/a: text input', disabled: todo('CS-20'), focus: todo('CS-12'), error: todo('CS-15') }),
  Modal: base({ pressed: 'n/a: not itself pressable (its close is)', focus: todo('CS-12') }),
  Mosaic: base({ pressed: todo('CS-1'), disabled: 'n/a: its ImageTiles take disabled, the grid does not', focus: todo('CS-12') }),
  Notice: base({ pressed: 'n/a: not itself pressable (its close is)', focus: todo('CS-12') }),
  PullToRefresh: base({ pressed: 'n/a: drag', busy: todo('CS-9'), focus: 'n/a: not focusable' }),
  Stepper: base({ pressed: todo('CS-1'), disabled: todo('CS-4'), focus: todo('CS-12') }),
  StickySectionList: base({ pressed: 'n/a: not itself pressable (its rows are)', focus: 'n/a: not itself focusable (its rows are)' }),
};
