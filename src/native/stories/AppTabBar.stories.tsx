// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppTabBar, Card, Txt } from '..';
import { DARK, LIGHT } from './helpers';

export default { title: 'Native/AppTabBar', component: AppTabBar };

const HOME = { sf: 'house', md: 'home' };
const MAIL = { sf: 'envelope', md: 'mail' };
const PERSON = { sf: 'person', md: 'person' };
const TABS = [
  { key: 'home', label: 'Home', icon: HOME },
  { key: 'inbox', label: 'Inbox', icon: MAIL, badge: 3 },
  { key: 'me', label: 'Me', icon: PERSON },
];

function Demo({ iconOnly }: { iconOnly?: boolean }) {
  const [value, setValue] = useState('home');
  return (
    <View style={styles.frame}>
      <AppTabBar tabs={TABS} value={value} onChange={setValue} iconOnly={iconOnly}>
        <View style={styles.screen}><Card><Txt variant="headline">{`Showing: ${value}`}</Txt></Card></View>
      </AppTabBar>
    </View>
  );
}

const render = () => <Demo />;
const iconOnly = () => <Demo iconOnly />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
export const IconOnlyLight = { render: iconOnly, globals: LIGHT };

const styles = StyleSheet.create({ frame: { height: 420 }, screen: { flex: 1, padding: 16 } });
