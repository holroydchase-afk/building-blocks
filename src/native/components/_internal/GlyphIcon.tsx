// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A decorative system icon for Select and Menu rows: drawn by the IconProvider's renderer or the default one, hidden from
// screen readers (the words beside it carry the meaning). Not exported from the package.
import React from 'react';
import { View } from 'react-native';
import { defaultIconRender, useIconRender, type Icon } from '../../IconProvider';
import { useTheme } from '../../theme';

export function GlyphIcon({ icon, color, size }: { icon: Icon; color: string; size: number }) {
  const { os } = useTheme();
  const custom = useIconRender();
  const opts = { color, size };
  return custom
    ? <>{custom(icon, opts)}</>
    : <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>{defaultIconRender(os)(icon, opts)}</View>;
}
