// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useState } from 'react';
import { AppTabBar, Button, Screen, Txt } from '..';
import { DARK, LIGHT, Frame, noop } from './helpers';

export default { title: 'Native/Screen', component: Screen };

const render = () => (
  <Frame>
    <Screen footer={<Button label="Save changes" text="Save" onPress={noop} />}>
      <Txt variant="largeTitle" role="header">A screen</Txt>
      <Txt>Content scrolls; the footer stays put, always on screen.</Txt>
    </Screen>
  </Frame>
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };

// Under a floating tab bar: the content ends with the bar's room, and on the web Tab to the last buttons scrolls them above
// the bar, not behind it (scroll-padding-bottom).
const TABS = [
  { key: 'home', label: 'Home', icon: { sf: 'house', md: 'home' } },
  { key: 'me', label: 'Me', icon: { sf: 'person', md: 'person' } },
];
const ROWS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth'];
function UnderTabBar() {
  const [tab, setTab] = useState('home');
  return (
    <Frame>
      <AppTabBar tabs={TABS} value={tab} onChange={setTab}>
        <Screen>
          <Txt variant="largeTitle" role="header">Under a tab bar</Txt>
          <Txt>Tab through the buttons: the last ones scroll above the bar.</Txt>
          {ROWS.map((r) => <Button key={r} label={`${r} item`} text={`${r} item`} variant="secondary" onPress={noop} />)}
        </Screen>
      </AppTabBar>
    </Frame>
  );
}
const underTabBar = () => <UnderTabBar />;

export const UnderTabBarLight = { render: underTabBar, globals: LIGHT };
export const UnderTabBarDark = { render: underTabBar, globals: DARK };
