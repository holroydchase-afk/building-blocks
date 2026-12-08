// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// LN-1..LN-9 (docs/product/SPEC-CHAT-LAYER.md, "Label in name"): WCAG 2.5.3. A button's accessible name always contains
// its visible text; SimpleForm's submit button follows its text to "Sent". axe `label-content-name-mismatch`. Written first, red, by qa-tdd.
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import React from 'react';
import { AddTile, Button, EmptyState, Notice, PasswordField, ThemeProvider } from '../../native';
import { createComponentRegistry, registerBuiltIns } from '../index';

const themed = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const noop = () => undefined;
const norm = (s: string) => s.trim().toLowerCase();
/** Visible words of a control: its string Text children, joined. */
const visible = (el: Parameters<typeof within>[0]): string => within(el).queryAllByText(/.+/).map((n) => [n.props.children].flat().join('')).join(' ');
const nameOf = (el: { props: { accessibilityLabel?: string } }) => el.props.accessibilityLabel ?? '';
const expectNameHasVisible = (btn: Parameters<typeof within>[0] & { props: { accessibilityLabel?: string } }) => {
  const v = visible(btn);
  expect(v).not.toBe('');
  expect(norm(nameOf(btn))).toContain(norm(v));
};

const payload = { title: 'Your size', submitLabel: 'Save', fields: [{ id: 'name', label: 'Name', type: 'text' }] };
const form = () => {
  const send = jest.fn(); const r = createComponentRegistry(); registerBuiltIns(r);
  themed(<>{r.resolve({ type: 'component', kind: 'SimpleForm', payload, fallbackText: 'f' }, { send })}</>);
  return send;
};
const submit = () => { fireEvent.changeText(screen.getByLabelText('Name'), 'Sam'); fireEvent.press(screen.getByRole('button', { name: 'Save' })); };

describe('LN-1..LN-4 SimpleForm submit button', () => {
  it('LN-1 (guard) before saving, the name is the submit label and shows the same words', () => {
    form();
    const b = screen.getByRole('button', { name: 'Save' });
    expect(visible(b)).toBe('Save');
  });
  it('LN-2 after saving, the visible text is "Sent" and the accessible name is "Sent" too', () => {
    const send = form(); submit();
    expect(send).toHaveBeenCalledTimes(1);
    expect(visible(screen.getByRole('button'))).toBe('Sent');
    expect(nameOf(screen.getByRole('button'))).toBe('Sent'); // the label itself: RNTL's name matcher also matches visible text
  });
  it('LN-3 after saving, no button is still named "Save"', () => {
    form(); submit();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
  it('LN-4 after saving the button stays disabled and does not send twice', () => {
    const send = form(); submit();
    const b = screen.getByRole('button');
    expect(nameOf(b)).toBe('Sent');
    expect(b.props.accessibilityState.disabled).toBe(true);
    fireEvent.press(b);
    expect(send).toHaveBeenCalledTimes(1);
  });
});

describe('LN-5..LN-6 Button itself', () => {
  it('LN-5 a text that is not part of the label still ends up in the name (label "Save", text "Sent")', () => {
    themed(<Button label="Save" text="Sent" onPress={noop} />);
    expectNameHasVisible(screen.getByRole('button'));
  });
  it('LN-6 (guard) a text that is a part of a longer label keeps the longer, more helpful name', () => {
    themed(<Button label="Save changes" text="Save" onPress={noop} />);
    expectNameHasVisible(screen.getByRole('button'));
    expect(norm(nameOf(screen.getByRole('button')))).toContain('changes');
  });
});

describe('LN-7..LN-9 other label/text pairs in the kit', () => {
  it('LN-7 EmptyState button whose text differs from its label', () => {
    themed(<EmptyState title="Nothing here" line="Add one." button={{ label: 'Add an item', text: 'Start', onPress: noop }} />);
    expectNameHasVisible(screen.getByRole('button'));
  });
  it('LN-8 (guard) PasswordField toggle, both states', () => {
    themed(<PasswordField label="Password" value="x" onChangeText={noop} />);
    expectNameHasVisible(screen.getByRole('button'));
    fireEvent.press(screen.getByRole('button'));
    expectNameHasVisible(screen.getByRole('button'));
  });
  it('LN-9 (guard) Notice close and AddTile', () => {
    themed(<><Notice text="Saved." onClose={noop} /><AddTile label="Invite people" text="Invite" onPress={noop} /></>);
    for (const b of screen.getAllByRole('button')) expectNameHasVisible(b);
  });
});
