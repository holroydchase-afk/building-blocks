// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Tuning UX fix round 1 (PR 158, docs/runs/2026-12-11-ux-reviewer-tuning-panel.md): UXR-R1..R7. Written first (red) by qa-tdd, 2026-12-11.
// UXR-R8..R10 are deferred.
//
// ===== CONTRACT for the engineer =====
// R1 RoleMapper: one line per distinct pair, "<role label> on <against label>: Pass 15.98:1 (needs 7:1)" or
//    "<role label> on <against label>: Too faint 3.1:1 (needs 7:1)". Two roles that check each other give ONE line, under the LAST field of the pair
//    (testID `${id}-${role.id}-check`). Labels, never ids (an `against` that is not a role keeps its id). Missing colour: "Pick <role label> first".
// R2 TuningPanel takes an optional `preview?: ReactNode`, rendered before every control.
// R3 Panel story (Light and Dark): preview words (title and card text, testID of the frame stays `phone-frame`) meet the role need (7:1) against the
//    preview page (the first coloured view inside the frame), in both modes, also after the Words knob changes.
// R4 LiveSlider shows its label once (the Slider's own row); no "<label>: <value>" headline.
// R5 ColorField Copy: spoken and visible "Copy hex" (testID `${id}-copy`); status text (testID `${id}-copy-status`, live region) "Copied <HEX>"
//    or "Couldn't copy. Allow clipboard access and try again." without the caller wiring onCopied; onCopied is still told. RoleMapper passes
//    onCopied so its fields say so too. ResetExport status: "Copied CSS" / "Copied JSON".
// R6 OptionTabs and ViewerSwitch show their group label as visible text above the group (still the accessible name).
// R7 LiveSlider Reset: name "Reset <label>", visible "Reset", compact (not stretched across the row), still >= theme.minTarget tall.
import { act, fireEvent, render, type RenderResult } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ThemeProvider, contrast } from '../../native';
import { createTuning, LiveSlider, OptionTabs, ResetExport, RoleMapper, TuningPanel, ViewerSwitch, ColorField, type TuningSpec } from '../index';
import { Dark, Light } from '../stories/Panel.stories';
import { expectTargets } from './modes';

const noop = () => {};
const wrap = (ui: React.ReactElement, dark = false) => <ThemeProvider dark={dark}>{ui}</ThemeProvider>;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
type Node = RenderResult['root'];
const hostsInOrder = (t: RenderResult): Node[] => t.root.findAll((n) => typeof n.type === 'string');
const textOf = (n: Node): string => n.findAll((x) => String(x.type) === 'Text').map((x) => [x.props.children].flat(9).filter((c) => typeof c === 'string' || typeof c === 'number').join('')).join('');

describe('UXR-R1 RoleMapper says which pair it judges', () => {
  const roles = [
    { id: 'fg', label: 'Words colour', need: 7, against: 'bg' },
    { id: 'bg', label: 'Page colour', need: 7, against: 'fg' },
  ];
  it('UXR-R1 two roles that check each other give one line with both labels, the ratio and the need', () => {
    const t = render(wrap(<RoleMapper roles={roles} colors={{ fg: '#1E1B17', bg: '#F7F7F4' }} onChange={noop} testID="rm" />));
    const lines = t.queryAllByText(/Pass |Too faint /);
    expect(lines).toHaveLength(1);
    expect(textOf(lines[0] as Node)).toMatch(/^Words colour on Page colour: Pass \d+(\.\d+)?:1 \(needs 7:1\)$/);
  });
  it('UXR-R1 the shared line sits under the last field of the pair', () => {
    const t = render(wrap(<RoleMapper roles={roles} colors={{ fg: '#1E1B17', bg: '#F7F7F4' }} onChange={noop} testID="rm" />));
    expect(textOf(t.getByTestId('rm-bg-check'))).toMatch(/^Words colour on Page colour: Pass /);
    expect(t.queryByTestId('rm-fg-check')).toBeNull();
  });
  it('UXR-R1 a failing pair names both colours, the ratio and the need', () => {
    const t = render(wrap(<RoleMapper roles={roles} colors={{ fg: '#C8C8C0', bg: '#F7F7F4' }} onChange={noop} testID="rm" />));
    const lines = t.queryAllByText(/Too faint /);
    expect(lines).toHaveLength(1);
    expect(textOf(lines[0] as Node)).toMatch(/^Words colour on Page colour: Too faint \d+(\.\d+)?:1 \(needs 7:1\)$/);
    expect(t.queryByText(/Pass /)).toBeNull();
  });
  it('UXR-R1 no word line shows a role id; a missing colour is asked for by its label', () => {
    const t = render(wrap(<RoleMapper roles={roles} colors={{ fg: '#1E1B17' }} onChange={noop} testID="rm" />));
    expect(t.getByText('Pick Page colour first')).toBeTruthy();
    for (const n of t.queryAllByText(/\b(fg|bg)\b/)) throw new Error(`id shown in words: ${textOf(n)}`);
  });
  it('UXR-R1 roles that do not check each other keep their own line each', () => {
    const own = [{ id: 'fg', label: 'Words colour', need: 7, against: 'bg' }, { id: 'ac', label: 'Accent colour', need: 3, against: 'bg' }];
    const t = render(wrap(<RoleMapper roles={own} colors={{ fg: '#000000', ac: '#AD371D', bg: '#FFFFFF' }} onChange={noop} testID="rm" />));
    expect(t.getByText(/^Words colour on bg: Pass 21:1 \(needs 7:1\)$/)).toBeTruthy();
    expect(t.getByText(/^Accent colour on bg: Pass /)).toBeTruthy();
  });
});

describe('UXR-R2 TuningPanel preview comes first', () => {
  const spec: TuningSpec = { knobs: [
    { id: 'layout', label: 'Layout', kind: 'option', options: [{ key: 'a', label: 'Tall' }, { key: 'b', label: 'Wide' }], default: 'a' },
    { id: 'gap', label: 'Gap', kind: 'number', min: 0, max: 100, step: 10, unit: 'px', default: 50 },
  ] };
  it('UXR-R2 a preview prop renders before the first control', () => {
    const t = render(wrap(<TuningPanel spec={spec} store={createTuning(spec)} preview={<View testID="pv"><Text>Made-up preview</Text></View>} testID="tp" />));
    const order = hostsInOrder(t).map((n) => String(n.props.testID ?? ''));
    expect(order).toContain('pv');
    expect(order.indexOf('pv')).toBeLessThan(order.indexOf('tp-layout'));
    expect(order.indexOf('pv')).toBeLessThan(order.indexOf('tp-gap'));
    expect(order.indexOf('pv')).toBeLessThan(order.indexOf('tp-export-reset'));
  });
  it('UXR-R2 without a preview prop nothing extra renders', () => {
    const t = render(wrap(<TuningPanel spec={spec} store={createTuning(spec)} testID="tp" />));
    expect(t.queryByTestId('pv')).toBeNull();
    expect(t.getByTestId('tp-layout')).toBeTruthy();
  });
});

describe('UXR-R3 the Panel story preview is readable on its own page, rendered from the story', () => {
  const NEED = 7;
  const WORDS = ['Sample screen', /^Made-up text for the/];
  const check = (t: RenderResult, label: string) => {
    const frame = t.getByTestId('phone-frame');
    // The preview page is the first coloured view INSIDE the frame; the frame's own theme background is not the page.
    const inside = frame.findAll((n) => typeof n.type === 'string' && n.props.testID !== 'phone-frame');
    const page = inside.map((n) => flat(n.props.style).backgroundColor).find((b) => typeof b === 'string' && /^#[0-9a-f]{6}$/i.test(b));
    expect(page).toBeDefined();
    for (const w of WORDS) {
      const node = t.getByText(w);
      const fg = flat(node.props.style).color;
      expect(typeof fg === 'string' && /^#[0-9a-f]{6}$/i.test(fg)).toBe(true);
      const ratio = contrast(String(fg), String(page));
      if (ratio < NEED) throw new Error(`${label}: "${textOf(node)}" ${String(fg)} on ${String(page)} is ${ratio.toFixed(2)}:1, needs ${NEED}:1`);
    }
  };
  it.each([['Light', Light, false], ['Dark', Dark, true]] as const)('UXR-R3 %s story preview words reach 7:1 on the preview page', (name, story, dark) => {
    const t = render(wrap(story.render(), dark));
    check(t, name);
  });
  it.each([['Light', Light, false], ['Dark', Dark, true]] as const)('UXR-R3 %s story: after the Words knob changes the preview words follow it', (name, story, dark) => {
    const t = render(wrap(story.render(), dark));
    fireEvent.changeText(t.getByLabelText('Words colour'), '#000000');
    check(t, `${name} after change`);
    expect(flat(t.getByText('Sample screen').props.style).color).toBe('#000000');
    expect(flat(t.getByText(/^Made-up text for the/).props.style).color).toBe('#000000');
  });
});

describe('UXR-R4 LiveSlider shows its label once', () => {
  it('UXR-R4 the label text appears once and no "<label>: <value>" headline remains', () => {
    const t = render(wrap(<LiveSlider label="Air" value={16} onChange={noop} min={0} max={40} step={4} unit="px" defaultValue={16} testID="ls" />));
    expect(t.getAllByText('Air')).toHaveLength(1);
    expect(t.getAllByText('16px')).toHaveLength(1);
    expect(t.queryByText('Air: 16px')).toBeNull();
    expect(t.queryByText(/Air:/)).toBeNull();
  });
});

describe('UXR-R5 Copy says what it copied and whether it worked', () => {
  const press = async (t: RenderResult, id: string) => { await act(async () => { fireEvent.press(t.getByTestId(id)); }); };
  it('UXR-R5 the Copy button is named and shown as "Copy hex"', () => {
    const t = render(wrap(<ColorField label="Page colour" value="#1e1b17" onChange={noop} testID="cf" />));
    expect(t.getByTestId('cf-copy').props.accessibilityLabel).toBe('Copy hex');
    expect(t.getByText('Copy hex')).toBeTruthy();
  });
  it('UXR-R5 ColorField alone says "Copied <hex>" after a good copy, with no onCopied from the caller', async () => {
    const t = render(wrap(<ColorField label="Page colour" value="#1E1B17" onChange={noop} onCopy={() => true} testID="cf" />));
    expect(t.queryByText(/Copied/)).toBeNull();
    await press(t, 'cf-copy');
    expect(t.getByText('Copied #1E1B17')).toBeTruthy();
    expect(t.queryByText(/Couldn't copy/)).toBeNull();
  });
  it('UXR-R5 ColorField alone says how to fix a failed copy, in words', async () => {
    const t = render(wrap(<ColorField label="Page colour" value="#1E1B17" onChange={noop} onCopy={() => false} testID="cf" />));
    await press(t, 'cf-copy');
    expect(t.getByText("Couldn't copy. Allow clipboard access and try again.")).toBeTruthy();
    expect(t.queryByText(/^Copied/)).toBeNull();
  });
  it('UXR-R5 the status is in a polite live region and onCopied is still told', async () => {
    const onCopied = jest.fn();
    const t = render(wrap(<ColorField label="Page colour" value="#1E1B17" onChange={noop} onCopy={() => true} onCopied={onCopied} testID="cf" />));
    await press(t, 'cf-copy');
    expect(onCopied).toHaveBeenCalledWith(true);
    expect(t.getByTestId('cf-copy-status').props.accessibilityLiveRegion ?? t.getByTestId('cf-copy-status').parent?.parent?.props.accessibilityLiveRegion).toBe('polite');
  });
  it('UXR-R5 a RoleMapper field says Copied <hex> without any wiring by the caller', async () => {
    const roles = [{ id: 'fg', label: 'Words colour', need: 7, against: 'bg' }];
    const t = render(wrap(<RoleMapper roles={roles} colors={{ fg: '#1E1B17', bg: '#F7F7F4' }} onChange={noop} onCopy={() => true} testID="rm" />));
    await press(t, 'rm-fg-copy');
    expect(t.getByText('Copied #1E1B17')).toBeTruthy();
  });
  it('UXR-R5 ResetExport says what was copied: Copied CSS, then Copied JSON', async () => {
    const t = render(wrap(<ResetExport onReset={noop} onCopyCss={() => 'c'} onCopyJson={() => 'j'} onCopy={() => true} testID="re" />));
    await press(t, 're-css');
    expect(t.getByText('Copied CSS')).toBeTruthy();
    await press(t, 're-json');
    expect(t.getByText('Copied JSON')).toBeTruthy();
    expect(t.queryByText('Copied CSS')).toBeNull();
  });
});

describe('UXR-R6 segmented groups show their label', () => {
  it('UXR-R6 OptionTabs shows its group label as visible text and keeps it as the accessible name', () => {
    const t = render(wrap(<OptionTabs label="Layout" options={[{ key: 'a', label: 'Tall' }, { key: 'b', label: 'Wide' }]} value="a" onChange={noop} testID="ot" />));
    expect(t.getByText('Layout')).toBeTruthy();
    expect(t.getByLabelText('Layout')).toBeTruthy();
  });
  it('UXR-R6 ViewerSwitch shows its default label "Who is looking" as visible text', () => {
    const t = render(wrap(<ViewerSwitch viewers={[{ id: 'dad', label: 'Dad' }, { id: 'mom', label: 'Mom' }]} value="mom" onChange={noop} testID="vs" />));
    expect(t.getByText('Who is looking')).toBeTruthy();
    expect(t.getByLabelText('Who is looking')).toBeTruthy();
  });
  it('UXR-R6 a custom ViewerSwitch label is the caption', () => {
    const t = render(wrap(<ViewerSwitch label="Viewer" viewers={[{ id: 'dad', label: 'Dad' }]} value="dad" onChange={noop} testID="vs" />));
    expect(t.getByText('Viewer')).toBeTruthy();
  });
  it('UXR-R6 no options still renders nothing, caption included', () => {
    const t = render(wrap(<OptionTabs label="Layout" options={[]} value="" onChange={noop} testID="ot" />));
    expect(t.queryByText('Layout')).toBeNull();
  });
});

describe('UXR-R7 LiveSlider Reset is compact', () => {
  const ui = () => wrap(<LiveSlider label="Air" value={20} onChange={noop} min={0} max={40} step={4} unit="px" defaultValue={16} testID="ls" />);
  it('UXR-R7 Reset is named "Reset Air", reads "Reset" and stays a 44 pt target', () => {
    const t = render(ui());
    const b = t.getByTestId('ls-reset');
    expect(b.props.accessibilityLabel).toBe('Reset Air');
    expect(t.getByText('Reset')).toBeTruthy();
    expect(Number(flat(b.props.style).minHeight)).toBeGreaterThanOrEqual(44);
    expectTargets(t, 44);
  });
  it('UXR-R7 Reset is not stretched across the row', () => {
    const t = render(ui());
    const b = t.getByTestId('ls-reset');
    const own = flat(b.props.style);
    expect(own.width).not.toBe('100%');
    expect(Number(own.flexGrow ?? 0) + Number(own.flex ?? 0)).toBe(0);
    // Compact = it aligns itself to an edge, or sits in a row with the label (not the default column stretch).
    let inRow = false;
    for (let n: Node | null = b.parent; n && n.props?.testID !== 'ls'; n = n.parent) if (n.props?.testID !== 'ls-reset' && flat(n.props?.style).flexDirection === 'row') inRow = true; // the button's own row layout does not count
    const align = own.alignSelf;
    expect(inRow || align === 'flex-end' || align === 'flex-start' || align === 'center').toBe(true);
  });
});
