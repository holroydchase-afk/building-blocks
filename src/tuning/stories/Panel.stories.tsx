// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Txt } from '../../native';
import { createTuning, PhoneFrame, TuningPanel, useTuning, type RoleSpec, type TuningSpec } from '..';

export default { title: 'Tuning/Panel' };

// Made-up content only: the kit never reads app data.
const SPEC: TuningSpec = { knobs: [
  { id: 'layout', label: 'Layout', kind: 'option', options: [{ key: 'tall', label: 'Tall' }, { key: 'wide', label: 'Wide' }], default: 'tall' },
  { id: 'air', label: 'Air', kind: 'number', min: 0, max: 40, step: 4, unit: 'px', default: 16 },
  { id: 'bold', label: 'Bold title', kind: 'toggle', default: false },
  { id: 'words', label: 'Words colour', kind: 'color', default: '#1E1B17' },
  { id: 'page', label: 'Page colour', kind: 'color', default: '#F7F7F4' },
  { id: 'look', label: 'Look', kind: 'appearance', default: 'system' },
  { id: 'who', label: 'Who is looking', kind: 'viewer', options: [{ key: 'dad', label: 'Dad' }, { key: 'mom', label: 'Mom' }], default: 'mom', easyView: false },
] };
const ROLES: RoleSpec[] = [
  { id: 'words', label: 'Words colour', need: 7, against: 'page' },
  { id: 'page', label: 'Page colour', need: 7, against: 'words' },
];
const SWATCHES = ['#1E1B17', '#F7F7F4', '#AD371D'];

function Demo({ roles }: { roles?: RoleSpec[] }) {
  const store = useMemo(() => createTuning(SPEC), []);
  const v = useTuning(store);
  return (
    <TuningPanel
      spec={SPEC}
      store={store}
      swatches={SWATCHES}
      roles={roles}
      // The preview comes first and stays in view while a knob is dragged (UXR-R2). Its words and page follow the knobs (UXR-R3), so the
      // readability line and what you see agree in Light and Dark.
      preview={(
        <View style={styles.sticky}>
          <PhoneFrame>
            <View style={[styles.screen, { padding: Number(v.air), backgroundColor: String(v.page) }]}>
              <Txt variant="title2" emphasized={v.bold === true} style={{ color: String(v.words) }}>Sample screen</Txt>
              <Card><Txt style={{ color: String(v.words) }}>Made-up text for the {String(v.who)} view, {String(v.layout)} layout.</Txt></Card>
            </View>
          </PhoneFrame>
        </View>
      )}
    />
  );
}

// The mode globals the Storybook toolbar reads (same values as the native stories' helpers).
const LIGHT = { mode: 'light' } as const;
const DARK = { mode: 'dark' } as const;
// `position: 'sticky'` is web only (Storybook); native ignores it and shows the preview first, in flow.
const styles = StyleSheet.create({ sticky: { position: 'sticky', top: 0, zIndex: 1, maxHeight: 340, overflow: 'hidden' } as never, screen: { minHeight: 200, gap: 12 }, pad: { padding: 16 }, bar: { height: 48 } });
const render = () => <Demo roles={ROLES} />;

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };

// A design tester assembled only from a spec: the panel, the preview and the export come from the spec alone.
function DesignTester() {
  const spec: TuningSpec = useMemo(() => ({ knobs: [
    { id: 'radius', label: 'Corner', kind: 'number', min: 0, max: 32, step: 4, unit: 'px', default: 12 },
    { id: 'brand', label: 'Brand colour', kind: 'color', default: '#AD371D' },
    { id: 'look', label: 'Look', kind: 'appearance', default: 'system' },
  ] }), []);
  const store = useMemo(() => createTuning(spec), [spec]);
  const v = useTuning(store);
  return (
    <TuningPanel
      spec={spec}
      store={store}
      swatches={['#AD371D', '#2255AA']}
      preview={(
        <View style={styles.sticky}>
          <PhoneFrame width={320} label="Card preview">
            <View style={[styles.screen, styles.pad]}>
              <View style={[styles.bar, { backgroundColor: String(v.brand), borderRadius: Number(v.radius) }]} />
              <Txt>Made-up card</Txt>
            </View>
          </PhoneFrame>
        </View>
      )}
    />
  );
}
export const DesignTesterFromSpec = { render: () => <DesignTester />, globals: LIGHT };
