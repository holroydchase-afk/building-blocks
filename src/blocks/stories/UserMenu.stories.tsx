// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { UserMenu } from '..';

// The same three globals the other stories use (the toolbar in .storybook/preview.tsx reads them).
const LIGHT = { mode: 'light', easy: 'off' } as const;
const DARK = { mode: 'dark', easy: 'off' } as const;
const noop = () => {};

export default { title: 'Blocks/UserMenu', component: UserMenu };

const items = [{ label: 'Profile', onPress: noop }, { label: 'Billing', onPress: noop }, { label: 'Locked', onPress: noop, disabled: true }];
const render = () => <UserMenu name="Ada Test" email="ada-test@example.test" items={items} onSignOut={noop} defaultOpen />;
const renderLong = () => <UserMenu name="" email="a-very-long-address-for-a-wrapping-check@example.test" items={items} onSignOut={noop} defaultOpen />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
/** A long email with no name: the header wraps instead of clipping (BLK-34, check at 320 pt and 200% text). */
export const ErrorsLongEmailLight = { render: renderLong, globals: LIGHT };
export const ErrorsLongEmailDark = { render: renderLong, globals: DARK };
