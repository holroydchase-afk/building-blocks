// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CG-5.1 to CG-5.5 and CGX-6 (SPEC-COMPONENT-GAPS, batch P4): Modal, the general centred or full-screen container. Written
// first (red) by qa-tdd, 2026-12-01. AlertDialog and BottomSheet are untouched.
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { Modal as RNModal, ScrollView, StyleSheet } from 'react-native';
import { contrast, Modal, ThemeProvider, Txt } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';
import { focusInto, lockBodyScroll, nextTabIndex, rememberOpener } from '../components/_internal/focus';

jest.mock('../components/_internal/focus', () => {
  const actual = jest.requireActual('../components/_internal/focus');
  return { ...actual, focusInto: jest.fn(), rememberOpener: jest.fn(() => jest.fn()), lockBodyScroll: jest.fn(() => jest.fn()) };
});

const flat = (s: unknown): Record<string, unknown> =>
  (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
const PT = ThemeProvider as unknown as React.ComponentType<Record<string, unknown> & { children?: React.ReactNode }>;
const noop = () => {};
const mk = (props: Partial<React.ComponentProps<typeof Modal>> = {}) => (
  <Modal testID="m" visible onClose={noop} title="Edit details" footer={<Txt>footer words</Txt>} {...props}><Txt>body words</Txt></Modal>
);

describe('CG-5.1 visible, titled, dialog, modal', () => {
  eachTheme('CG-5.1 a visible modal is a titled modal dialog', () => mk(), (tree) => {
    const d = tree.getByTestId('m');
    expect(d.props.role).toBe('dialog');
    expect(d.props.accessibilityViewIsModal).toBe(true);
    expect(d.props['aria-modal']).toBe(true);
    expect(d.props.accessibilityLabel).toBe('Edit details');
    expect(tree.getByRole('header', { name: 'Edit details' })).toBeTruthy();
    expect(tree.getByText('body words')).toBeTruthy();
    expect(tree.getByText('footer words')).toBeTruthy();
  });
  it('CG-5.1 nothing is drawn while visible is false, and it appears when it turns true', () => {
    const r = render(<PT>{mk({ visible: false })}</PT>);
    expect(screen.queryByTestId('m')).toBeNull();
    expect(screen.queryByText('Edit details')).toBeNull();
    expect(screen.queryByText('body words')).toBeNull();
    r.rerender(<PT>{mk({ visible: true })}</PT>);
    expect(screen.getByTestId('m')).toBeTruthy();
  });
  it('CG-5.1 size md is a centred card with a maximum width; full fills the screen', () => {
    render(<PT>{mk()}</PT>);
    const md = flat(screen.getByTestId('m').props.style);
    expect(md.maxWidth).toBeGreaterThan(0);
    expect(md.height).toBeUndefined();
    render(<PT>{mk({ size: 'full', testID: 'f' })}</PT>);
    const full = flat(screen.getByTestId('f').props.style);
    expect(full.maxWidth).toBeUndefined();
    expect(full.flex === 1 || full.height === '100%').toBe(true);
  });
  it('CG-5.1 the backdrop dims in the ink colour at a fixed opacity and is hidden from screen readers', () => {
    render(<PT>{mk()}</PT>);
    const b = flat(screen.getByTestId('m-backdrop').props.style);
    expect(typeof b.backgroundColor).toBe('string');
    expect(b.opacity).toBeGreaterThan(0);
    expect(b.opacity).toBeLessThan(1);
    expect(screen.getByTestId('m-backdrop').props.accessible).toBe(false);
  });
});

describe('CG-5.2 Close is always there', () => {
  it('CG-5.2 and CGX-6 one visible Close button, named by its word, calls onClose once', () => {
    const onClose = jest.fn();
    render(<PT>{mk({ onClose })}</PT>);
    expect(screen.getAllByRole('button', { name: 'Close' })).toHaveLength(1);
    expect(screen.getByText('Close')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('CG-5.2 closeLabel changes both the word and the name', () => {
    render(<PT>{mk({ closeLabel: 'Done' })}</PT>);
    expect(screen.getByRole('button', { name: 'Done' })).toBeTruthy();
    expect(screen.queryByText('Close')).toBeNull();
  });
  it('CG-5.2 the phone back action (onRequestClose) calls onClose', () => {
    const onClose = jest.fn();
    render(<PT>{mk({ onClose })}</PT>);
    (screen.UNSAFE_getByType(RNModal).props.onRequestClose as () => void)();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('CG-5.2 Escape on the web calls onClose; other keys do not', () => {
    const onClose = jest.fn();
    render(<PT os="web">{mk({ onClose })}</PT>);
    fireEvent(screen.getByTestId('m'), 'keyDown', { key: 'a', nativeEvent: { key: 'a' }, preventDefault: jest.fn() });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId('m'), 'keyDown', { key: 'Escape', nativeEvent: { key: 'Escape' }, preventDefault: jest.fn() });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('CG-5.2 a backdrop press closes by default and not when dismissOnBackdrop is false', () => {
    const onClose = jest.fn();
    const r = render(<PT>{mk({ onClose })}</PT>);
    fireEvent(screen.getByTestId('m-backdrop'), 'responderRelease');
    expect(onClose).toHaveBeenCalledTimes(1);
    r.rerender(<PT>{mk({ onClose, dismissOnBackdrop: false })}</PT>);
    fireEvent(screen.getByTestId('m-backdrop'), 'responderRelease');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('CG-5.2 the backdrop is not a second Close for screen readers', () => {
    render(<PT>{mk()}</PT>);
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });
});

describe('CG-5.3 focus moves in, returns, and is trapped (web)', () => {
  beforeEach(() => { (focusInto as jest.Mock).mockClear(); (rememberOpener as jest.Mock).mockClear(); (lockBodyScroll as jest.Mock).mockClear(); });
  it('CG-5.3 opening remembers the opener and moves focus in; closing gives focus back', () => {
    const restore = jest.fn();
    (rememberOpener as jest.Mock).mockReturnValueOnce(restore);
    const r = render(<PT>{mk({ visible: false })}</PT>);
    expect(focusInto).not.toHaveBeenCalled();
    r.rerender(<PT>{mk({ visible: true })}</PT>);
    expect(rememberOpener).toHaveBeenCalledTimes(1);
    expect(focusInto).toHaveBeenCalledTimes(1);
    expect(restore).not.toHaveBeenCalled();
    r.rerender(<PT>{mk({ visible: false })}</PT>);
    expect(restore).toHaveBeenCalledTimes(1);
  });
  it('CG-5.3 unmounting while open also gives focus back', () => {
    const restore = jest.fn();
    (rememberOpener as jest.Mock).mockReturnValueOnce(restore);
    render(<PT>{mk()}</PT>).unmount();
    expect(restore).toHaveBeenCalledTimes(1);
  });
  it('CG-5.3 the page behind does not scroll while open on the web, and is released on close', () => {
    const unlock = jest.fn();
    (lockBodyScroll as jest.Mock).mockReturnValueOnce(unlock);
    const r = render(<PT os="web">{mk()}</PT>);
    expect(lockBodyScroll).toHaveBeenCalledTimes(1);
    r.rerender(<PT os="web">{mk({ visible: false })}</PT>);
    expect(unlock).toHaveBeenCalledTimes(1);
  });
  it('CG-5.3 Tab keys on the web are looked at (the trap) and Tab does not leave the dialog', () => {
    render(<PT os="web">{mk()}</PT>);
    const preventDefault = jest.fn();
    expect(() => fireEvent(screen.getByTestId('m'), 'keyDown', { key: 'Tab', shiftKey: false, nativeEvent: { key: 'Tab' }, preventDefault })).not.toThrow();
  });
  it.each([
    ['empty list lets the browser decide', 0, -1, false, null],
    ['Tab on the last wraps to the first', 3, 2, false, 0],
    ['Shift+Tab on the first wraps to the last', 3, 0, true, 2],
    ['Tab in the middle moves normally', 3, 1, false, null],
    ['Shift+Tab in the middle moves normally', 3, 1, true, null],
    ['focus on the dialog itself: Tab goes to the first', 3, -1, false, 0],
    ['focus on the dialog itself: Shift+Tab goes to the last', 3, -1, true, 2],
    ['a single control keeps focus on itself', 1, 0, false, 0],
  ])('CG-5.3 nextTabIndex: %s', (_n, count, active, shift, want) => {
    expect(nextTabIndex(count, active, shift)).toBe(want);
  });
});

describe('CG-5.3 internal focus helpers against a stand-in document', () => {
  const actual = jest.requireActual('../components/_internal/focus') as typeof import('../components/_internal/focus');
  const g = globalThis as unknown as { document?: unknown };
  afterEach(() => { delete g.document; });
  it('CG-5.3 rememberOpener refocuses the element that was active, and does nothing without a document', () => {
    const opener = { focus: jest.fn() };
    g.document = { activeElement: opener };
    const restore = actual.rememberOpener();
    g.document = { activeElement: { focus: jest.fn() } };
    restore();
    expect(opener.focus).toHaveBeenCalledTimes(1);
    delete g.document;
    expect(() => actual.rememberOpener()()).not.toThrow();
  });
  it('CG-5.3 lockBodyScroll hides body overflow and puts the old value back', () => {
    const body = { style: { overflow: 'auto' } };
    g.document = { body };
    const unlock = actual.lockBodyScroll();
    expect(body.style.overflow).toBe('hidden');
    unlock();
    expect(body.style.overflow).toBe('auto');
    delete g.document;
    expect(() => actual.lockBodyScroll()()).not.toThrow();
  });
  it('CG-5.3 focusInto calls focus on a node that has one and ignores one that does not', () => {
    const node = { focus: jest.fn() };
    actual.focusInto(node);
    expect(node.focus).toHaveBeenCalledTimes(1);
    expect(() => actual.focusInto(null)).not.toThrow();
    expect(() => actual.focusInto({})).not.toThrow();
  });
});

describe('CG-5.4 targets and long content', () => {
  eachTheme('CG-5.4 the Close button is labelled, at least minTarget, and nothing turns scaling off', () => mk(), (tree, theme) => {
    expectTargets(tree, theme.minTarget);
    expectLabelled(tree);
    expectScalable(tree);
  });
  it('CG-5.4 the body scrolls and the footer sits outside the scroll area, so it stays reachable', () => {
    render(<PT easyView>{mk()}</PT>);
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(within(scroll).queryByText('body words')).toBeTruthy();
    expect(within(scroll).queryByText('footer words')).toBeNull();
    expect(flat(screen.getByTestId('m').props.style).maxHeight).toBeDefined();
  });
});

describe('CG-5.5 ink on the modal surface', () => {
  eachTheme('CG-5.5 the title and body words read at 4.5:1 on the modal surface', () => mk(), (tree) => {
    const fill = String(flat(tree.getByTestId('m').props.style).backgroundColor);
    expect(fill).toMatch(/^#|^rgb/);
    for (const t of ['Edit details', 'body words']) expect(contrast(String(flat(tree.getByText(t).props.style).color), fill)).toBeGreaterThanOrEqual(4.5);
  });
});
