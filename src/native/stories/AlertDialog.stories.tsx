// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { AlertDialog, Button, Stack } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/AlertDialog', component: AlertDialog };

function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <Stack align="flex-start">
      <Button label="Delete this item" onPress={() => setOpen(true)} />
      {open ? <AlertDialog title="Delete this item?" body="It cannot be undone." keep="Keep it" destroy="Delete" onKeep={() => setOpen(false)} onDestroy={() => setOpen(false)} /> : null}
    </Stack>
  );
}

const render = () => (
  <AlertDialog title="Delete this item?" body="It cannot be undone." keep="Keep it" destroy="Delete" onKeep={noop} onDestroy={noop} />
);

/** One button that opens the dialog (the docs page shows this one). */
export const Example = { render: () => <Demo />, globals: LIGHT };
export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
