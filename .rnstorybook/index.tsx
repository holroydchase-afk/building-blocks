// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import AsyncStorage from '@react-native-async-storage/async-storage';
import { view } from './storybook.requires';

// Remembers the last story you opened on this phone (on-device storage only).
const StorybookUIRoot = view.getStorybookUI({
  storage: { getItem: AsyncStorage.getItem, setItem: AsyncStorage.setItem },
});

export default StorybookUIRoot;
