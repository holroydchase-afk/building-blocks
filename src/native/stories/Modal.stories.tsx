// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { Button, Modal, Txt } from '..';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/Modal', component: Modal };

const render = () => (
  <Modal visible onClose={noop} title="Edit details" footer={<Button label="Save" onPress={noop} />}>
    <Txt>Change the name and the note, then save. Close leaves everything as it was.</Txt>
  </Modal>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
