// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-1..A11Y-P2-6 (docs/product/A11Y-CODE-FOLLOWUPS.md, P2): role and state semantics that never reached a screen reader.
// Written first (red) by qa-tdd, 2026-12-15. Platform comes from the ThemeProvider `os` prop. The jest renderer is React Native's,
// not react-native-web's, so "what reaches the DOM" is proven two ways: the props a component hands its Pressable or View, and
// react-native-web's own createDOMProps run on those props (the function its View uses to build the DOM attributes).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { BottomSheet, ThemeProvider } from '..';

type OS = 'ios' | 'android' | 'web';
const P = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <P os={os}>{children}</P>;
const noop = () => {};
type Props = Record<string, unknown>;
/** The role a screen reader is given: the ARIA `role` prop wins over accessibilityRole, as in react-native and react-native-web. */
const roleOf = (p: Props): unknown => p.role ?? p.accessibilityRole;

let say: jest.SpyInstance;
beforeEach(() => { say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { say.mockRestore(); });

// ---------- A11Y-P2-1 BottomSheet ----------
describe('A11Y-P2-1 BottomSheet is a named dialog', () => {
  const sheet = (os: OS) => render(<In os={os}><BottomSheet testID="sheet" label="Sort options" onClose={noop}><Text>Body</Text></BottomSheet></In>);
  it.each(['web', 'ios', 'android'] as const)('A11Y-P2-1 %s: the sheet container has role dialog, is modal and is named by label', (os) => {
    sheet(os);
    const el = screen.getByTestId('sheet');
    expect(roleOf(el.props)).toBe('dialog');
    expect(el.props.accessibilityLabel).toBe('Sort options');
    expect(el.props['aria-modal']).toBe(true);
    expect(el.props.accessibilityViewIsModal).toBe(true);
  });
  it('A11Y-P2-1 web: the dialog role and its name reach the DOM (react-native-web createDOMProps)', () => {
    sheet('web');
    const dom = domOf(screen.getByTestId('sheet').props);
    expect(dom.role).toBe('dialog');
    expect(dom['aria-label']).toBe('Sort options');
    expect(dom['aria-modal']).toBe(true);
  });
  it('A11Y-P2-1 iPhone: VoiceOver never reads a container label, so the sheet name is announced once when it opens', () => {
    const t = sheet('ios');
    t.rerender(<In os="ios"><BottomSheet testID="sheet" label="Sort options" onClose={noop}><Text>Body</Text></BottomSheet></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith('Sort options');
  });
  it('A11Y-P2-1 web and Android: no extra announcement (the web dialog is named; Android is left as it was)', () => {
    sheet('web');
    sheet('android');
    act(() => {});
    expect(say).not.toHaveBeenCalled();
  });
});

/** react-native-web's createDOMProps on these props: the attributes its View would put on the DOM element. */
function domOf(props: Props, element = 'div'): Record<string, unknown> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const createDOMProps = require('react-native-web/dist/cjs/modules/createDOMProps') as (e: string, p: Props) => Record<string, unknown>;
  const plain: Props = {};
  for (const [k, v] of Object.entries(props)) if (k !== 'style' && k !== 'children' && typeof v !== 'function') plain[k] = v;
  return createDOMProps(element, plain);
}
void fireEvent;
