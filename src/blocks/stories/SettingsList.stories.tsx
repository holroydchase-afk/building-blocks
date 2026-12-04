// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { SettingsList } from '..';

// The same three globals the other stories use (the toolbar in .storybook/preview.tsx reads them).
const LIGHT = { mode: 'light', easy: 'off' } as const;
const DARK = { mode: 'dark', easy: 'off' } as const;
const noop = () => {};

export default { title: 'Blocks/SettingsList', component: SettingsList };

const sections = [
  { title: 'General', rows: [
    { kind: 'link' as const, label: 'Account', onPress: noop },
    { kind: 'toggle' as const, label: 'Alerts', value: true, onValueChange: noop },
    { kind: 'value' as const, label: 'Language', value: 'English' },
  ] },
  { title: 'More', rows: [{ kind: 'link' as const, label: 'Locked', onPress: noop, disabled: true }] },
];
const render = () => <SettingsList sections={sections} footerAction={{ label: 'Sign out', onPress: noop }} />;
const renderConfirm = () => (
  <SettingsList
    sections={sections}
    footerAction={{ label: 'Delete account', confirm: { title: 'Delete account?', body: 'This cannot be undone.', cancel: 'Cancel', confirm: 'Delete' }, onConfirm: noop }}
  />
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
/** The destructive footer action; press it to see the confirmation dialog. */
export const ErrorsConfirmLight = { render: renderConfirm, globals: LIGHT };
export const ErrorsConfirmDark = { render: renderConfirm, globals: DARK };
