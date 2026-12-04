// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { SignInForm } from '..';

// The same three globals the other stories use (the toolbar in .storybook/preview.tsx reads them).
const LIGHT = { mode: 'light', easy: 'off' } as const;
const DARK = { mode: 'dark', easy: 'off' } as const;
const noop = () => {};

export default { title: 'Blocks/SignInForm', component: SignInForm };

const render = () => <SignInForm onSubmit={noop} onForgotPassword={noop} onCreateAccount={noop} />;
const renderError = () => <SignInForm onSubmit={noop} onForgotPassword={noop} error="Wrong email or password" initialEmail="ada-test@example.test" />;
const renderBusy = () => <SignInForm onSubmit={noop} busy initialEmail="ada-test@example.test" />;
const LONG = `${'a'.repeat(193)}@x.test`; // 200 characters
const renderLongEmail = () => <SignInForm onSubmit={noop} initialEmail={LONG} />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const ErrorLight = { render: renderError, globals: LIGHT };
export const ErrorDark = { render: renderError, globals: DARK };
export const BusyLight = { render: renderBusy, globals: LIGHT };
export const BusyDark = { render: renderBusy, globals: DARK };
/** A 200-character email: the field keeps its box and the words stay readable (BLK-18, check at 320 pt and 200% text). */
export const LongEmailLight = { render: renderLongEmail, globals: LIGHT };
export const LongEmailDark = { render: renderLongEmail, globals: DARK };
