// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// DB-1..DB-7 DemoBar: a slim "this is a demo" bar with a Details drawer, a preset of Banner's family. Written first (red).
// Carried from the seed app's demoBar tests, with product words turned into options.
//
// ===== CONTRACT =====
// DemoBar({ backLabel?, onBack?, badge? = 'DEMO', note? , shortNote?, detailsLabel? = 'Details', detailsA11yLabel? = 'Demo details',
//           expanded?, defaultExpanded? = false, onExpandedChange?, restoredMessage?, children?, testID? = 'demo-bar' })
//   in src/native/components/DemoBar.tsx. Root = region labelled "Demo". One row, minHeight = theme.minTarget. Back link (only with onBack),
//   badge (real capitals), note (full from 600 wide, shortNote from 430, nothing under), and a Details toggle (role button, aria-expanded).
//   Expanded: a drawer (testID `${testID}-drawer`) shows restoredMessage (headline) then children. Escape (web) closes it.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet } from 'react-native';
import { DemoBar, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const toggle = (expanded: boolean) => screen.getByRole('button', { name: 'Demo details', expanded });
const bar = (props: Record<string, unknown> = {}) =>
  render(<ThemeProvider><DemoBar backLabel="Portfolio" onBack={() => {}} note="Sample data, changes stay in this browser" {...props}><></></DemoBar></ThemeProvider>);

describe('DB-1 collapsed on load', () => {
  it('shows the back link, the DEMO badge, the note and Details, and no drawer', () => {
    const onBack = jest.fn();
    bar({ onBack });
    expect(toggle(false)).toBeTruthy();
    expect(screen.getByText('DEMO')).toBeTruthy();
    expect(screen.getByText('Details')).toBeTruthy();
    expect(screen.queryByTestId('demo-bar-drawer')).toBeNull();
    fireEvent.press(screen.getByRole('link', { name: 'Portfolio' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
  it('has no back link without onBack', () => {
    bar({ onBack: undefined });
    expect(screen.queryByRole('link')).toBeNull();
  });
  it('is a named region and one row no taller than the touch target', () => {
    bar();
    const root = screen.getByTestId('demo-bar');
    expect(root.props.role ?? root.props.accessibilityRole).toMatch(/region|summary/);
    expect(root.props['aria-label'] ?? root.props.accessibilityLabel).toBe('Demo');
    const row = StyleSheet.flatten(screen.getByTestId('demo-bar-row').props.style);
    expect(row.minHeight).toBeGreaterThanOrEqual(44);
    expect(row.maxHeight).toBeLessThanOrEqual(48);
  });
  it('DB-2 the badge is real capitals, not small caps', () => {
    bar();
    const t = screen.getByText('DEMO');
    const flat = Object.assign({}, ...[t.props.style].flat(Infinity).filter(Boolean));
    expect(flat.fontVariant ?? []).not.toContain('small-caps');
  });
  it('DB-2 the badge word and the Details word are options', () => {
    bar({ badge: 'PREVIEW', detailsLabel: 'More', detailsA11yLabel: 'Preview details' });
    expect(screen.getByText('PREVIEW')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Preview details' })).toBeTruthy();
    expect(screen.getByText('More')).toBeTruthy();
  });
});

describe('DB-3 the drawer', () => {
  it('opens on Details, shows the children, closes on a second press', () => {
    render(<ThemeProvider><DemoBar note="n"><></></DemoBar></ThemeProvider>);
    fireEvent.press(toggle(false));
    expect(screen.getByTestId('demo-bar-drawer')).toBeTruthy();
    expect(toggle(true)).toBeTruthy();
    fireEvent.press(toggle(true));
    expect(screen.queryByTestId('demo-bar-drawer')).toBeNull();
  });
  it('renders the children and the restored message inside the drawer', () => {
    const { Text } = require('react-native');
    render(<ThemeProvider><DemoBar defaultExpanded restoredMessage="Sample data restored."><Text>Reset the demo</Text></DemoBar></ThemeProvider>);
    expect(screen.getByText('Sample data restored.')).toBeTruthy();
    expect(screen.getByText('Reset the demo')).toBeTruthy();
  });
  it('has no restored message unless asked', () => {
    render(<ThemeProvider><DemoBar defaultExpanded><></></DemoBar></ThemeProvider>);
    expect(screen.queryByText(/restored/i)).toBeNull();
  });
  it('DB-4 controlled: expanded wins and onExpandedChange hears the press', () => {
    const onExpandedChange = jest.fn();
    render(<ThemeProvider><DemoBar expanded={false} onExpandedChange={onExpandedChange}><></></DemoBar></ThemeProvider>);
    fireEvent.press(toggle(false));
    expect(onExpandedChange).toHaveBeenCalledWith(true);
    expect(screen.queryByTestId('demo-bar-drawer')).toBeNull();
  });
  it('DB-5 the toggle points at the drawer it controls', () => {
    render(<ThemeProvider><DemoBar defaultExpanded><></></DemoBar></ThemeProvider>);
    const t = toggle(true);
    expect(t.props['aria-controls']).toBe(screen.getByTestId('demo-bar-drawer').props.nativeID);
  });
});

describe('DB-6 the note shrinks with the bar width', () => {
  const at = (width: number) => fireEvent(screen.getByTestId('demo-bar'), 'layout', { nativeEvent: { layout: { width, height: 48 } } });
  it('full note from 600, short note from 430, none below', () => {
    render(<ThemeProvider><DemoBar note="Sample data, changes stay in this browser" shortNote="Sample data"><></></DemoBar></ThemeProvider>);
    at(700);
    expect(screen.getByText('Sample data, changes stay in this browser')).toBeTruthy();
    at(500);
    expect(screen.getByText('Sample data')).toBeTruthy();
    expect(screen.queryByText(/changes stay/)).toBeNull();
    at(400);
    expect(screen.queryByText(/Sample data/)).toBeNull();
  });
});

eachTheme('DB-7 DemoBar in every theme: labelled, scalable, targets at theme.minTarget, drawer open',
  () => <DemoBar backLabel="Portfolio" onBack={() => {}} note="Sample data" defaultExpanded restoredMessage="Restored."><></></DemoBar>,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });
