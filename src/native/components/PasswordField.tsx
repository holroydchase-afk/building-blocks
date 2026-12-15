// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-21 PasswordField: Field with the text hidden, and a Show or Hide button with its word at the end of the box.
import React, { useState, type ComponentProps } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Button, Field } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';

export type PasswordFieldProps = ComponentProps<typeof Field> & {
  /** The word on the toggle while the text is hidden. Default "Show". */
  showLabel?: string;
  /** The word on the toggle while the text is shown. Default "Hide". */
  hideLabel?: string;
};

export function PasswordField({ showLabel = 'Show', hideLabel = 'Hide', label, style, onLayout, disabled, ...rest }: PasswordFieldProps) {
  const { os } = useTheme();
  const [shown, setShown] = useState(false);
  const [box, setBox] = useState<{ y: number; height: number } | null>(null);
  const [toggleWidth, setToggleWidth] = useState(0);
  const word = shown ? hideLabel : showLabel;
  return (
    <View>
      <Field
        // "password" is not an HTML autocomplete token; the web's sign-in token is current-password.
        autoComplete={os === 'web' ? 'current-password' : 'password'}
        textContentType="password"
        autoCapitalize="none"
        autoCorrect={false}
        {...rest}
        label={label}
        disabled={disabled}
        secureTextEntry={!shown}
        onLayout={(e: LayoutChangeEvent) => { const { y, height } = e.nativeEvent.layout; setBox({ y, height }); onLayout?.(e); }}
        style={[{ paddingRight: toggleWidth + SPACE.sm }, style]}
      />
      <View
        style={[styles.toggle, { top: box?.y ?? 0, height: box?.height }]}
        onLayout={(e: LayoutChangeEvent) => setToggleWidth(e.nativeEvent.layout.width)}
        pointerEvents="box-none"
      >
        <Button variant="quiet" label={`${word} ${label}`} text={word} disabled={disabled} onPress={() => setShown((v) => !v)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { position: 'absolute', right: 0, justifyContent: 'center' },
});
