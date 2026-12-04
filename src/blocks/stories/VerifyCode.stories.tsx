// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { VerifyCode } from '..';

// The same three globals the other stories use (the toolbar in .storybook/preview.tsx reads them).
const LIGHT = { mode: 'light', easy: 'off' } as const;
const DARK = { mode: 'dark', easy: 'off' } as const;
const noop = () => {};

export default { title: 'Blocks/VerifyCode', component: VerifyCode };

const render = () => <VerifyCode onSubmit={noop} onResend={noop} />;
const renderError = () => <VerifyCode onSubmit={noop} onResend={noop} error="That code is not right" resendSeconds={0} />;
const renderBusy = () => <VerifyCode onSubmit={noop} onResend={noop} busy resendSeconds={0} />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const ErrorLight = { render: renderError, globals: LIGHT };
export const ErrorDark = { render: renderError, globals: DARK };
export const BusyLight = { render: renderBusy, globals: LIGHT };
export const BusyDark = { render: renderBusy, globals: DARK };
