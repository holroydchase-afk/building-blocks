// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { ErrorBoundary } from '@holroyd/building-blocks/app-kit';
import { IconProvider, ThemeProvider, type IconRender } from '@holroyd/building-blocks/native';
import { Text } from 'react-native';

import HomeScreen from './src/screens/HomeScreen';

// Icons are decorative; draw the first letter of the Material name. Swap in your own icon set here.
const renderIcon: IconRender = (icon) => <Text>{icon.md.charAt(0).toUpperCase()}</Text>;

export default function App() {
  return (
    <ThemeProvider>
      <IconProvider render={renderIcon}>
        <ErrorBoundary>
          <HomeScreen />
        </ErrorBoundary>
      </IconProvider>
    </ThemeProvider>
  );
}
