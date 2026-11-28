// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import { Button, Card, Screen, Txt } from '@holroyd/building-blocks/native';
import { useState } from 'react';

import app from '../../app.json';

export default function HomeScreen() {
  const [taps, setTaps] = useState(0);
  return (
    <Screen>
      <Txt variant="largeTitle" role="header">
        {app.expo.name}
      </Txt>
      <Card>
        <Txt>Your app is running on the standard stack.</Txt>
        <Txt tone="muted">Tapped {taps} times.</Txt>
      </Card>
      <Button label="Tap to count" onPress={() => setTaps((n) => n + 1)} />
    </Screen>
  );
}
