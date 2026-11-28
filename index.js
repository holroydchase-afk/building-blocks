// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Entry for the on-device catalog app (a tiny Expo app that only shows the Storybook). Not part of the library's exports.
import 'react-native-gesture-handler';
import { registerRootComponent } from 'expo';
import StorybookUIRoot from './.rnstorybook';

registerRootComponent(StorybookUIRoot);
