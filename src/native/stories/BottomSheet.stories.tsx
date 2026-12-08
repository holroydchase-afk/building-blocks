// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { BottomSheet, Button, MenuRow, Stack } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/BottomSheet', component: BottomSheet };

function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <Stack align="flex-start">
      <Button label="Sort options" onPress={() => setOpen(true)} />
      {open ? (
        <BottomSheet testID="sheet" label="Sort options" onClose={() => setOpen(false)}>
          <MenuRow text="Newest first" icon={{ sf: 'arrow.down', md: 'arrow_downward' }} onPress={() => setOpen(false)} />
          <MenuRow text="Oldest first" icon={{ sf: 'arrow.up', md: 'arrow_upward' }} onPress={() => setOpen(false)} />
        </BottomSheet>
      ) : null}
    </Stack>
  );
}

const render = () => (
  <BottomSheet testID="sheet" label="Sort options" onClose={noop}>
    <MenuRow text="Newest first" icon={{ sf: 'arrow.down', md: 'arrow_downward' }} onPress={noop} />
    <MenuRow text="Oldest first" icon={{ sf: 'arrow.up', md: 'arrow_upward' }} onPress={noop} />
  </BottomSheet>
);

/** One button that opens the sheet (the docs page shows this one). */
export const Example = { render: () => <Demo />, globals: LIGHT };
export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };

/** Twenty rows: the sheet stops at 88% of the screen, the rows scroll and Close stays in view. */
export const LongContent = {
  render: () => (
    <BottomSheet testID="sheet" label="Many options" onClose={noop}>
      {Array.from({ length: 20 }, (_v, i) => <MenuRow key={i} text={`Option ${i + 1}`} icon={{ sf: 'star', md: 'star' }} onPress={noop} />)}
    </BottomSheet>
  ),
  globals: LIGHT,
};
