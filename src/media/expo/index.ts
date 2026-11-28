// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one entry of the Expo adapters (`@holroyd/building-blocks/media/expo`). Needs the optional peers
// expo-image-manipulator, expo-image-picker, expo-media-library and expo-video; the pure core (`./media`) never loads this.
export { expoManipulator } from './expoManipulator';
export { makePoster } from './expoPoster';
export { pickMany, pickSome, pickedDurationMs, type PickResult, type PickedAsset, type PickedItem } from './pick';
