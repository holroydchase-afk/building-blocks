// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-31..BLK-34 UserMenu: an Avatar button that opens who is signed in, the app's items and a last "Sign out". It owns no
// session: it calls the item's `onPress` and `onSignOut`.
import React, { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Avatar, Menu, SPACE, Txt, useTheme, type MenuItem } from '../native';

export interface UserMenuLabels {
  /** The trigger's spoken name; gets the person's name (or email when there is no name). Default "Account menu, {name}". */
  trigger?: (name: string) => string;
  triggerHint?: string;
  signOut?: string;
  close?: string;
}

export interface UserMenuProps {
  name: string;
  email: string;
  /** The app's own items, shown in order between the header and "Sign out". */
  items?: MenuItem[];
  onSignOut: () => void;
  labels?: UserMenuLabels;
  /** Start open (a story or a test; a person opens it by tapping the avatar). */
  defaultOpen?: boolean;
  testID?: string;
}

const WORDS = {
  trigger: (n: string) => `Account menu, ${n}`,
  triggerHint: 'Opens a menu',
  signOut: 'Sign out',
  close: 'Close',
};

export function UserMenu({ name, email, items = [], onSignOut, labels, defaultOpen = false, testID = 'user-menu' }: UserMenuProps) {
  const { os } = useTheme();
  const words = { ...WORDS, ...labels };
  const who = name.trim() || email.trim();
  const [open, setOpen] = useState(defaultOpen);

  // Android's back button closes the menu first, before it leaves the screen.
  useEffect(() => {
    if (!open || os !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpen(false); return true; });
    return () => sub.remove();
  }, [open, os]);

  const header = name.trim() || email.trim() ? (
    <View testID="user-menu-header" style={styles.header}>
      {name.trim() ? <Txt variant="headline">{name.trim()}</Txt> : null}
      {email.trim() ? <Txt tone="muted">{email.trim()}</Txt> : null}
    </View>
  ) : null;

  return (
    <Menu
      testID={testID}
      label={words.trigger(who)}
      triggerHint={words.triggerHint}
      closeLabel={words.close}
      open={open}
      onOpenChange={setOpen}
      header={header}
      trigger={() => <Avatar name={who} decorative />}
      items={[...items, 'separator', { label: words.signOut, tone: 'danger', onPress: onSignOut }]}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: SPACE.xs, paddingHorizontal: SPACE.lg, paddingVertical: SPACE.sm },
});
