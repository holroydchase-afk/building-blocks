// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { Button, Field, KeyboardAvoidingForm, PasswordField } from '..';
import { DARK, Frame, LIGHT, noop } from './helpers';

export default { title: 'Native/KeyboardAvoidingForm', component: KeyboardAvoidingForm };

function Demo() {
  const [name, setName] = useState('');
  const [pw, setPw] = useState('');
  return (
    <Frame>
      <KeyboardAvoidingForm footer={<Button label="Create account" onPress={noop} />}>
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Email" value="" onChangeText={noop} keyboardType="email-address" autoCapitalize="none" />
        <PasswordField label="Password" value={pw} onChangeText={setPw} />
      </KeyboardAvoidingForm>
    </Frame>
  );
}

const render = () => <Demo />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
