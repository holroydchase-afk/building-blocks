// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-13, TK-14, TK-15, TK-17, TK-18, TK-19 tuning parts, PR C (SPEC-TUNING-KIT "PR C API"). Written first (red) by qa-tdd, 2026-12-11.
//
// ===== CONTRACT for the engineer (src/tuning/parts2.tsx, exported from src/tuning/index.ts) =====
// ASSUMED (spec silent), id = testID:
//   ColorField: text box found by label (accessibilityLabel = label), testID `${id}`; error text "Not a colour like #1A2B3C" (testID `${id}-error`);
//     swatch buttons `${id}-swatch-${hex}` spoken "Use <hex>"; Copy button `${id}-copy` spoken "Copy <label>". Valid hex is committed on each change event.
//   RoleMapper: ColorField per role with testID `${id}-${role.id}`, label = role.label; word line testID `${id}-${role.id}-check`.
//   ViewerSwitch: OptionTabs, items `${id}-item-${viewer.id}`; default label 'Who is looking'.
//   ResetExport: buttons `${id}-reset`, `${id}-css`, `${id}-json`; result text testID `${id}-status`.
//   PhoneFrame: View testID `${id}`, style width, accessibilityLabel label, accessibilityRole 'summary'.
//   TuningPanel: knob controls by testID `${id}-${knob.id}` (ColorField, OptionTabs, LiveSlider, EasyViewSwitch-style Switch, AppearanceSwitch, ViewerSwitch),
//     ResetExport at `${id}-export`. LiveSlider slider is `${id}-${knob.id}-slider`.
import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { ThemeProvider } from '../../native';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';
import { checkReadability, ColorField, createTuning, exportValues, PhoneFrame, ResetExport, RoleMapper, TuningPanel, ViewerSwitch, type TuningSpec } from '../index';

const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const noop = () => {};
const wrap = (ui: React.ReactElement) => <ThemeProvider>{ui}</ThemeProvider>;

describe('TK-2 ratio examples pinned for RoleMapper', () => {
  it('TK-14 #000000 on #FFFFFF is 21:1 and passes 4.5', () => {
    expect(checkReadability('#000000', '#FFFFFF', 4.5)).toEqual({ ratio: 21, need: 4.5, pass: true });
  });
  it('TK-14 #777777 on #FFFFFF is about 4.48:1 and fails 4.5', () => {
    const r = checkReadability('#777777', '#FFFFFF', 4.5);
    expect(r.ratio).toBeCloseTo(4.48, 2);
    expect(r.pass).toBe(false);
  });
});

describe('TK-13 ColorField', () => {
  eachTheme('TK-13 named text box, swatches "Use <hex>", Copy "Copy hex", 48 pt, scalable',
    () => <ColorField label="Page" value="#FFFFFF" onChange={noop} swatches={['#112233', '#AABBCC']} testID="cf" />,
    (t, theme) => {
      expect(t.getByLabelText('Page')).toBeTruthy();
      expect(t.getByDisplayValue('#FFFFFF')).toBeTruthy();
      expect(t.getByLabelText('Use #112233')).toBeTruthy();
      expect(t.getByLabelText('Use #AABBCC')).toBeTruthy();
      expect(t.getByLabelText('Copy hex')).toBeTruthy();
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-13 typing a valid hex reports the normalized value once', () => {
    const fn = jest.fn();
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={fn} testID="cf" />));
    fireEvent.changeText(t.getByLabelText('Page'), ' abc ');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('#AABBCC');
    expect(t.queryByText('Not a colour like #1A2B3C')).toBeNull();
  });
  it.each(['', '#abcd', '#ggg', 'red'])('TK-13 invalid input %p shows the message in words and never calls onChange', (bad) => {
    const fn = jest.fn();
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={fn} testID="cf" />));
    fireEvent.changeText(t.getByLabelText('Page'), bad);
    expect(fn).not.toHaveBeenCalled();
    expect(t.getByText('Not a colour like #1A2B3C')).toBeTruthy();
  });
  it('TK-13 a valid hex after an invalid one clears the message', () => {
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={noop} testID="cf" />));
    fireEvent.changeText(t.getByLabelText('Page'), 'zzz');
    expect(t.getByText('Not a colour like #1A2B3C')).toBeTruthy();
    fireEvent.changeText(t.getByLabelText('Page'), '#123456');
    expect(t.queryByText('Not a colour like #1A2B3C')).toBeNull();
  });
  it('TK-13 pressing a swatch reports that hex once', () => {
    const fn = jest.fn();
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={fn} swatches={['#112233']} testID="cf" />));
    fireEvent.press(t.getByLabelText('Use #112233'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('#112233');
  });
  it('TK-13 Copy sends the value to onCopy, then reports ok through onCopied', async () => {
    const onCopy = jest.fn().mockResolvedValue(true);
    const onCopied = jest.fn();
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={noop} onCopy={onCopy} onCopied={onCopied} testID="cf" />));
    await act(async () => { fireEvent.press(t.getByLabelText('Copy hex')); });
    expect(onCopy).toHaveBeenCalledWith('#FFFFFF');
    expect(onCopied).toHaveBeenCalledWith(true);
  });
  it('TK-13 Copy reports false when onCopy says false', async () => {
    const onCopied = jest.fn();
    const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={noop} onCopy={() => false} onCopied={onCopied} testID="cf" />));
    await act(async () => { fireEvent.press(t.getByLabelText('Copy hex')); });
    expect(onCopied).toHaveBeenCalledWith(false);
  });
  it('TK-13 with navigator absent and no onCopy, Copy reports false and does not throw', async () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    try {
      const onCopied = jest.fn();
      const t = render(wrap(<ColorField label="Page" value="#FFFFFF" onChange={noop} onCopied={onCopied} testID="cf" />));
      await act(async () => { fireEvent.press(t.getByLabelText('Copy hex')); });
      expect(onCopied).toHaveBeenCalledWith(false);
    } finally {
      if (saved) Object.defineProperty(globalThis, 'navigator', saved); else delete (globalThis as { navigator?: unknown }).navigator;
    }
  });
});

describe('TK-14 RoleMapper', () => {
  const roles = [
    { id: 'words', label: 'Words', need: 4.5, against: 'page' },
    { id: 'page', label: 'Page', need: 4.5, against: 'words' },
    { id: 'accent', label: 'Accent', need: 4.5, against: 'ghost' },
  ];
  const colors = { words: '#000000', page: '#FFFFFF' };
  eachTheme('TK-14 one named colour field per role and a word line, labelled, scalable, 48 pt',
    () => <RoleMapper roles={roles} colors={colors} onChange={noop} testID="rm" />,
    (t, theme) => {
      for (const r of roles) expect(t.getByLabelText(r.label)).toBeTruthy();
      expect(t.getAllByText('Words on Page: Pass 21:1 (needs 4.5:1)').length).toBe(1); // UXR-R1: one line per pair
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-14 a failing pair says Too faint with the ratio and what it needs', () => {
    const t = render(wrap(<RoleMapper roles={[{ id: 'words', label: 'Words', need: 4.5, against: 'page' }]} colors={{ words: '#777777', page: '#FFFFFF' }} onChange={noop} testID="rm" />));
    expect(t.getByText('Words on page: Too faint 4.48:1 (needs 4.5:1)')).toBeTruthy();
    expect(t.queryByText(/Pass /)).toBeNull();
  });
  it('TK-14 a role whose against colour is missing says Pick <against> first and shows no ratio', () => {
    const t = render(wrap(<RoleMapper roles={roles} colors={colors} onChange={noop} testID="rm" />));
    expect(t.getByText('Pick ghost first')).toBeTruthy();
    expect(t.getByTestId('rm-accent-check').props.children).not.toMatch(/:1/);
  });
  it('TK-14 changing a colour reports (id, hex) once', () => {
    const fn = jest.fn();
    const t = render(wrap(<RoleMapper roles={roles} colors={colors} onChange={fn} testID="rm" />));
    fireEvent.changeText(t.getByLabelText('Words'), '#777777');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('words', '#777777');
  });
  it('TK-14 the line flips from Pass to Too faint when the parent applies a failing colour', () => {
    const one = [{ id: 'words', label: 'Words', need: 4.5, against: 'page' }];
    const Host = () => {
      const [c, setC] = React.useState<Record<string, string>>({ words: '#000000', page: '#FFFFFF' });
      return <RoleMapper roles={one} colors={c} onChange={(id, hex) => setC((p) => ({ ...p, [id]: hex }))} testID="rm" />;
    };
    const t = render(wrap(<Host />));
    expect(t.getByTestId('rm-words-check')).toHaveTextContent('Words on page: Pass 21:1 (needs 4.5:1)');
    fireEvent.changeText(t.getByLabelText('Words'), '#777777');
    expect(t.getByTestId('rm-words-check')).toHaveTextContent('Words on page: Too faint 4.48:1 (needs 4.5:1)');
  });
});

describe('TK-15 ViewerSwitch', () => {
  const viewers = [{ id: 'dad', label: 'Dad', easyView: true }, { id: 'mom', label: 'Mom' }];
  eachTheme('TK-15 default name Who is looking, one button per viewer, selected marked, labelled, scalable, 48 pt',
    () => <ViewerSwitch viewers={viewers} value="dad" onChange={noop} testID="vs" />,
    (t, theme) => {
      expect(t.getByLabelText('Who is looking')).toBeTruthy();
      expect(t.getByText('Dad')).toBeTruthy();
      expect(t.getByTestId('vs-item-dad').props.accessibilityState.selected).toBe(true);
      expect(t.getByTestId('vs-item-mom').props.accessibilityState.selected).toBe(false);
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-15 picking a viewer reports its id and its easyView once; easyView is false when absent', () => {
    const fn = jest.fn();
    const t = render(wrap(<ViewerSwitch viewers={viewers} value="mom" onChange={fn} testID="vs" />));
    fireEvent.press(t.getByTestId('vs-item-dad'));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith('dad', true);
    fireEvent.press(t.getByTestId('vs-item-dad'));
    const t2 = render(wrap(<ViewerSwitch viewers={viewers} value="dad" onChange={fn} label="Viewer" testID="v2" />));
    expect(t2.getByLabelText('Viewer')).toBeTruthy();
    fireEvent.press(t2.getByTestId('v2-item-mom'));
    expect(fn).toHaveBeenLastCalledWith('mom', false);
  });
});

describe('TK-17 ResetExport', () => {
  eachTheme('TK-17 three named buttons, labelled, scalable, 48 pt',
    () => <ResetExport onReset={noop} onCopyCss={() => ':root {}'} onCopyJson={() => '{}'} testID="re" />,
    (t, theme) => {
      for (const w of ['Reset all', 'Copy as CSS', 'Copy as JSON']) expect(t.getByText(w)).toBeTruthy();
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-17 Reset all calls onReset once', () => {
    const fn = jest.fn();
    const t = render(wrap(<ResetExport onReset={fn} onCopyCss={() => ''} onCopyJson={() => ''} testID="re" />));
    fireEvent.press(t.getByText('Reset all'));
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('TK-17 Copy as CSS and Copy as JSON hand their own text to onCopy and say Copied in words', async () => {
    const onCopy = jest.fn().mockResolvedValue(true);
    const t = render(wrap(<ResetExport onReset={noop} onCopyCss={() => 'CSS-TEXT'} onCopyJson={() => 'JSON-TEXT'} onCopy={onCopy} testID="re" />));
    expect(t.queryByText('Copied')).toBeNull();
    await act(async () => { fireEvent.press(t.getByText('Copy as CSS')); });
    expect(onCopy).toHaveBeenLastCalledWith('CSS-TEXT');
    expect(t.getByText('Copied CSS')).toBeTruthy();
    await act(async () => { fireEvent.press(t.getByText('Copy as JSON')); });
    expect(onCopy).toHaveBeenLastCalledWith('JSON-TEXT');
    expect(onCopy).toHaveBeenCalledTimes(2);
  });
  it("TK-17 a false result says Couldn't copy and never Copied", async () => {
    const t = render(wrap(<ResetExport onReset={noop} onCopyCss={() => 'x'} onCopyJson={() => 'y'} onCopy={() => false} testID="re" />));
    await act(async () => { fireEvent.press(t.getByText('Copy as CSS')); });
    expect(t.getByText("Couldn't copy")).toBeTruthy();
    expect(t.queryByText('Copied')).toBeNull();
  });
  it('TK-17 with navigator absent and no onCopy it says Couldn\'t copy and does not throw', async () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: undefined, configurable: true });
    try {
      const t = render(wrap(<ResetExport onReset={noop} onCopyCss={() => 'x'} onCopyJson={() => 'y'} testID="re" />));
      await act(async () => { fireEvent.press(t.getByText('Copy as JSON')); });
      expect(t.getByText("Couldn't copy")).toBeTruthy();
    } finally {
      if (saved) Object.defineProperty(globalThis, 'navigator', saved); else delete (globalThis as { navigator?: unknown }).navigator;
    }
  });
});

describe('TK-18 PhoneFrame', () => {
  it('TK-18 defaults: 390 wide, named Phone preview, not a button, children inside', () => {
    const t = render(wrap(<PhoneFrame testID="pf"><Text>inside</Text></PhoneFrame>));
    const f = t.getByTestId('pf');
    expect(flat(f.props.style).width).toBe(390);
    expect(f.props.accessibilityLabel).toBe('Phone preview');
    expect(['none', 'summary']).toContain(f.props.accessibilityRole);
    expect(f.props.onPress ?? f.props.onClick).toBeUndefined();
    expect(t.getByText('inside')).toBeTruthy();
  });
  it('TK-18 width and label are options', () => {
    const t = render(wrap(<PhoneFrame width={320} label="Small phone" testID="pf"><Text>x</Text></PhoneFrame>));
    expect(flat(t.getByTestId('pf').props.style).width).toBe(320);
    expect(t.getByLabelText('Small phone')).toBeTruthy();
  });
  eachTheme('TK-18 renders in every theme with scalable text and no pressables',
    () => <PhoneFrame testID="pf"><Text>inside</Text></PhoneFrame>,
    (t) => { expectScalable(t); expectLabelled(t); expect(t.getByText('inside')).toBeTruthy(); });
});

describe('TK-19 TuningPanel', () => {
  const spec: TuningSpec = { knobs: [
    { id: 'layout', label: 'Layout', kind: 'option', options: [{ key: 'a', label: 'Tall' }, { key: 'b', label: 'Wide' }], default: 'a' },
    { id: 'gap', label: 'Gap', kind: 'number', min: 0, max: 100, step: 10, unit: 'px', default: 50 },
    { id: 'bold', label: 'Bold', kind: 'toggle', default: false },
    { id: 'page', label: 'Page colour', kind: 'color', default: '#FFFFFF' },
    { id: 'look', label: 'Look', kind: 'appearance', default: 'system' },
    { id: 'who', label: 'Who', kind: 'viewer', options: [{ key: 'dad', label: 'Dad' }, { key: 'mom', label: 'Mom' }], default: 'mom', easyView: false },
  ] };
  const mount = (onCopy?: (s: string) => boolean) => {
    const store = createTuning(spec);
    const sub = jest.fn();
    store.subscribe(sub);
    const Host = () => <TuningPanel spec={spec} store={store} onCopy={onCopy} testID="tp" />;
    return { store, sub, t: render(wrap(<Host />)) };
  };
  eachTheme('TK-19 a spec with every knob kind renders with every control named, scalable, 48 pt',
    () => <TuningPanel spec={spec} store={createTuning(spec)} testID="tp" />,
    (t, theme) => {
      expect(t.getByLabelText('Layout')).toBeTruthy();
      expect(t.getByText('Gap')).toBeTruthy();
      expect(t.getByText('50px')).toBeTruthy();
      expect(t.getByLabelText('Bold')).toBeTruthy();
      expect(t.getByLabelText('Page colour')).toBeTruthy();
      expect(t.getByLabelText('Appearance')).toBeTruthy();
      expect(t.getByText('Reset all')).toBeTruthy();
      expectLabelled(t); expectScalable(t); expectTargets(t, theme.minTarget);
    });
  it('TK-19 the slider is built from the knob min, max, step and unit', () => {
    const { t } = mount();
    expect(t.getByTestId('tp-gap-slider').props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 50, text: '50px' });
  });
  it('TK-19 each control changes the store exactly once per action', () => {
    const { store, sub, t } = mount();
    fireEvent.press(t.getByTestId('tp-layout-item-b'));
    expect(store.get().layout).toBe('b'); expect(sub).toHaveBeenCalledTimes(1);
    fireEvent(t.getByTestId('tp-gap-slider'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(store.get().gap).toBe(60); expect(sub).toHaveBeenCalledTimes(2);
    fireEvent.press(t.getByTestId('tp-bold'));
    expect(store.get().bold).toBe(true); expect(sub).toHaveBeenCalledTimes(3);
    fireEvent.changeText(t.getByLabelText('Page colour'), '#123456');
    expect(store.get().page).toBe('#123456'); expect(sub).toHaveBeenCalledTimes(4);
    fireEvent.press(t.getByText('Dark'));
    expect(store.get().look).toBe('dark'); expect(sub).toHaveBeenCalledTimes(5);
    fireEvent.press(t.getByTestId('tp-who-item-dad'));
    expect(store.get().who).toBe('dad'); expect(sub).toHaveBeenCalledTimes(6);
  });
  it('TK-19 invalid colour text never changes the store', () => {
    const { store, sub, t } = mount();
    fireEvent.changeText(t.getByLabelText('Page colour'), 'nope');
    expect(store.get().page).toBe('#FFFFFF');
    expect(sub).not.toHaveBeenCalled();
  });
  it('TK-19 the panel shows what the store holds after a change', () => {
    const { store, t } = mount();
    act(() => { store.set('gap', 20); });
    expect(t.getByText('20px')).toBeTruthy();
  });
  it('TK-19 Reset all returns every knob to its default', () => {
    const { store, t } = mount();
    act(() => { store.set('gap', 20); store.set('bold', true); });
    fireEvent.press(t.getByText('Reset all'));
    expect(store.isDefault()).toBe(true);
  });
  it('TK-19 Copy as CSS and Copy as JSON hand exportValues text to onCopy', async () => {
    const onCopy = jest.fn().mockResolvedValue(true);
    const { store, t } = mount(onCopy);
    act(() => { store.set('gap', 20); });
    await act(async () => { fireEvent.press(t.getByText('Copy as CSS')); });
    expect(onCopy).toHaveBeenLastCalledWith(exportValues(spec, store.get(), 'css'));
    await act(async () => { fireEvent.press(t.getByText('Copy as JSON')); });
    expect(onCopy).toHaveBeenLastCalledWith(exportValues(spec, store.get(), 'json'));
  });
  it('TK-19 an empty spec renders only Reset and export without error', () => {
    const store = createTuning({ knobs: [] });
    const t = render(wrap(<TuningPanel spec={{ knobs: [] }} store={store} testID="tp" />));
    expect(t.getByText('Reset all')).toBeTruthy();
  });
});
