// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BR-1..BR-9 BatchReview: the one review screen before a bulk pick sends. Written first (red).
// The destination is picked once for the whole batch; the default is never a silent "everyone" (the app passes `chosen`).
//
// ===== CONTRACT =====
// BatchReview({ summary, notes?: string[], empty?, destinations: {id,name,detail?}[] | null, chosen: string[], onToggle(id), onSend, onCancel,
//   busy, sendLabel, sendToLabel? = 'Send to', nobodyLine?, changeLabel? = 'Change who these go to', changeText?, doneText?, cancelLabel?, cancelText?,
//   loadingWords?, title?, onTitle?, titleLabel?, titlePlaceholder?, aside?: { lines: {text, action?: {label,onPress}}[]; items: {id,uri,putBackLabel,onPutBack}[]; showLabel, hideLabel },
//   status? })
// in src/native/components/BatchReview.tsx, built on Screen. `empty` true: title is `summary`, no destination card, no Send, cancel text 'Go back'.
// Destinations open for choosing when none is chosen. Send is disabled unless chosen is non-empty and every id is a loaded destination.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { BatchReview, ThemeProvider } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const dests = [{ id: 'g1', name: 'Everyone', detail: '5 people: A, B' }, { id: 'g2', name: 'Cousins', detail: '2 people: C, D' }];
const base = () => ({ summary: '48 items from 3 days', destinations: dests, chosen: ['g1'], onToggle: jest.fn(), onSend: jest.fn(), onCancel: jest.fn(), busy: false, sendLabel: 'Send 48 items' });
const wrap = (props: Record<string, unknown> = {}) => { const p = { ...base(), ...props }; render(<ThemeProvider><BatchReview {...(p as unknown as React.ComponentProps<typeof BatchReview>)} /></ThemeProvider>); return p; };

describe('BR-1 the summary and the destination', () => {
  it('shows the summary as a header and who it goes to, in words', () => {
    wrap();
    expect(screen.getByText('48 items from 3 days')).toBeTruthy();
    expect(screen.getByRole('header', { name: '48 items from 3 days' })).toBeTruthy();
    expect(screen.getByText('Send to: Everyone')).toBeTruthy();
  });
  it('names several destinations with and', () => {
    wrap({ chosen: ['g1', 'g2'] });
    expect(screen.getByText('Send to: Everyone and Cousins')).toBeTruthy();
  });
  it('with nobody picked it says so and opens the choices', () => {
    wrap({ chosen: [], nobodyLine: 'Send to: nobody yet.' });
    expect(screen.getByText('Send to: nobody yet.')).toBeTruthy();
    expect(screen.getByText('Cousins')).toBeTruthy();
  });
});

describe('BR-2 changing the destination', () => {
  it('Change opens a checkbox per destination, Done closes them, a press toggles', () => {
    const p = wrap();
    expect(screen.queryByText('Cousins')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Change who these go to' }));
    fireEvent.press(screen.getByText('Cousins'));
    expect(p.onToggle).toHaveBeenCalledWith('g2');
    fireEvent.press(screen.getByRole('button', { name: 'Done choosing' }));
    expect(screen.queryByText('Cousins')).toBeNull();
  });
  it('shows Loading while the destinations are not loaded and Send stays off', () => {
    wrap({ destinations: null, chosen: ['g1'], loadingWords: 'Loading your groups…' });
    expect(screen.getByText('Loading your groups…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send 48 items' }).props.accessibilityState?.disabled ?? screen.getByRole('button', { name: 'Send 48 items' }).props['aria-disabled']).toBeTruthy();
  });
});

describe('BR-3 Send and cancel', () => {
  it('Send calls onSend; the cancel button calls onCancel', () => {
    const p = wrap();
    fireEvent.press(screen.getByRole('button', { name: 'Send 48 items' }));
    expect(p.onSend).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByRole('button', { name: "Don't send these" }));
    expect(p.onCancel).toHaveBeenCalledTimes(1);
  });
  it('Send is disabled when nobody is chosen, or a chosen id is not a loaded destination', () => {
    for (const chosen of [[], ['gone']]) {
      const p = wrap({ chosen });
      fireEvent.press(screen.getByRole('button', { name: 'Send 48 items' }));
      expect(p.onSend).not.toHaveBeenCalled();
      screen.unmount();
    }
  });
  it('busy marks Send busy', () => {
    wrap({ busy: true });
    expect(screen.getByRole('button', { name: 'Send 48 items' }).props.accessibilityState?.busy).toBe(true);
  });
  it('cancel words are options', () => {
    // The kit's label-in-name rule: a visible word the label does not contain becomes the name.
    wrap({ cancelLabel: 'Do not send these photos', cancelText: 'Cancel' });
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
    screen.unmount();
    wrap({ cancelLabel: 'Do not send these photos', cancelText: 'Do not send' });
    expect(screen.getByRole('button', { name: 'Do not send these photos' })).toBeTruthy();
  });
});

describe('BR-4 an empty pick', () => {
  it('shows the summary, no destination card, no Send, and Go back', () => {
    const p = wrap({ empty: true, summary: 'Nothing to send' });
    expect(screen.getByText('Nothing to send')).toBeTruthy();
    expect(screen.queryByText(/^Send to/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send 48 items' })).toBeNull();
    fireEvent.press(screen.getByText('Go back'));
    expect(p.onCancel).toHaveBeenCalled();
  });
});

describe('BR-5 notes, title and status', () => {
  it('shows each note once, under the summary', () => {
    wrap({ notes: ['2 videos were left out.', 'Only the first 100 are sent.'] });
    expect(screen.getByText('2 videos were left out.')).toBeTruthy();
    expect(screen.getByText('Only the first 100 are sent.')).toBeTruthy();
  });
  it('shows an optional title field only with onTitle, and reports typing', () => {
    const onTitle = jest.fn();
    wrap({ onTitle, title: '', titleLabel: 'Title (optional)' });
    fireEvent.changeText(screen.getByLabelText('Title (optional)'), 'Beach week');
    expect(onTitle).toHaveBeenCalledWith('Beach week');
  });
  it('has no title field without onTitle', () => {
    wrap({ titleLabel: 'Title (optional)' });
    expect(screen.queryByLabelText('Title (optional)')).toBeNull();
  });
  it('status is a polite live region', () => {
    wrap({ status: 'Getting 12 of 48 ready…' });
    let n = screen.getByText('Getting 12 of 48 ready…') as { parent: { props: Record<string, unknown>; parent: unknown } | null };
    let found: unknown;
    while (n.parent && !found) { found = n.parent.props.accessibilityLiveRegion; n = n.parent as typeof n; }
    expect(found).toBe('polite');
  });
});

describe('BR-6 what was set aside', () => {
  const aside = (onAction = jest.fn(), onPutBack = jest.fn()) => ({
    lines: [{ text: '3 are blurry.', action: { label: 'Send those too', onPress: onAction } }, { text: 'No action here.' }],
    items: [{ id: 'p1', uri: 'file://p1', putBackLabel: 'Put back item 1', onPutBack }],
    showLabel: 'Show what we left out', hideLabel: 'Hide what we left out',
  });
  it('shows each line, and an action button only where a line has one', () => {
    const onAction = jest.fn();
    wrap({ aside: aside(onAction) });
    expect(screen.getByText('3 are blurry.')).toBeTruthy();
    expect(screen.getByText('No action here.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Send those too' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
  it('Show reveals each left-out item with Put back; Hide hides again', () => {
    const onPutBack = jest.fn();
    wrap({ aside: aside(jest.fn(), onPutBack) });
    expect(screen.queryByRole('button', { name: 'Put back item 1' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Show what we left out' }));
    fireEvent.press(screen.getByRole('button', { name: 'Put back item 1' }));
    expect(onPutBack).toHaveBeenCalledWith('p1');
    fireEvent.press(screen.getByRole('button', { name: 'Hide what we left out' }));
    expect(screen.queryByRole('button', { name: 'Put back item 1' })).toBeNull();
  });
  it('no show button when nothing was left out', () => {
    wrap({ aside: { lines: [{ text: 'All good.' }], items: [], showLabel: 'Show', hideLabel: 'Hide' } });
    expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();
  });
});

eachTheme('BR-9 BatchReview in every theme: labelled, scalable, targets',
  () => <BatchReview {...(base() as unknown as React.ComponentProps<typeof BatchReview>)} chosen={[]} onTitle={() => {}} titleLabel="Title" notes={['A note.']} status="Working…"
    aside={{ lines: [{ text: 'Left out.', action: { label: 'Send too', onPress: () => {} } }], items: [{ id: 'p', uri: 'file://p', putBackLabel: 'Put back', onPutBack: () => {} }], showLabel: 'Show', hideLabel: 'Hide' }} />,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });

describe('QA-R4/R6 duplicates and edges', () => {
  it('duplicate notes and duplicate aside lines render without losing a row', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    wrap({ notes: ['Same.', 'Same.'], aside: { lines: [{ text: 'Dup' }, { text: 'Dup' }], items: [], showLabel: 'S', hideLabel: 'H' } });
    expect(screen.getAllByText('Same.')).toHaveLength(2);
    expect(screen.getAllByText('Dup')).toHaveLength(2);
    expect(spy.mock.calls.filter((c) => /same key|unique "key"/i.test(String(c[0])))).toEqual([]);
    spy.mockRestore();
  });
  it('the title field is capped at 80 characters', () => {
    wrap({ onTitle: () => {}, title: '', titleLabel: 'Title (optional)' });
    expect(screen.getByLabelText('Title (optional)').props.maxLength).toBe(80);
  });
  it('no destinations and nothing chosen: says nobody, Send stays off', () => {
    const p = wrap({ destinations: [], chosen: [] });
    fireEvent.press(screen.getByRole('button', { name: 'Send 48 items' }));
    expect(p.onSend).not.toHaveBeenCalled();
  });
  it('a busy Send ignores a second press', () => {
    const p = wrap({ busy: true });
    fireEvent.press(screen.getByRole('button', { name: 'Send 48 items' }));
    expect(p.onSend).not.toHaveBeenCalled();
  });
  it('empty with onTitle shows no title field', () => {
    wrap({ empty: true, onTitle: () => {}, titleLabel: 'Title (optional)' });
    expect(screen.queryByLabelText('Title (optional)')).toBeNull();
  });
});
