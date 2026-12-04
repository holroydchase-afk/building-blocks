// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-54: a whole sign-in screen made from Screen, Txt and SignInForm only. It adds no token, no component and no edit to the block.
import React from 'react';
import { SignInForm } from '..';
import { Screen, Txt } from '../../native';

export default { title: 'Blocks/SignInScreen', component: SignInForm };

const render = () => (
  <Screen>
    <Txt variant="largeTitle" role="header">Sign in</Txt>
    <SignInForm onSubmit={() => {}} onForgotPassword={() => {}} onCreateAccount={() => {}} />
  </Screen>
);

export const Light = { render, globals: { mode: 'light', easy: 'off' } };
export const Dark = { render, globals: { mode: 'dark', easy: 'off' } };
