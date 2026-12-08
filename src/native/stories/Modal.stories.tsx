// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Button, Modal, Stack, Txt } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Modal', component: Modal };

function Demo() {
  const [open, setOpen] = useState(false);
  return (
    <Stack align="flex-start">
      <Button label="Edit details" onPress={() => setOpen(true)} />
      <Modal visible={open} onClose={() => setOpen(false)} title="Edit details" footer={<Button label="Save" onPress={() => setOpen(false)} />}>
        <Txt>Change the name and the note, then save. Close leaves everything as it was.</Txt>
      </Modal>
    </Stack>
  );
}

const render = () => (
  <Modal visible onClose={noop} title="Edit details" footer={<Button label="Save" onPress={noop} />}>
    <Txt>Change the name and the note, then save. Close leaves everything as it was.</Txt>
  </Modal>
);

/** One button that opens the modal (the docs page shows this one). */
export const Example = { render: () => <Demo />, globals: LIGHT };
export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
