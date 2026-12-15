// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-P2-7..A11Y-P2-11 (docs/product/A11Y-CODE-FOLLOWUPS.md, P2): names and labels a screen reader got wrong. Written first
// (red) by qa-tdd, 2026-12-15. Platform comes from the ThemeProvider `os` prop.
//   A11Y-P2-7  Avatar: `decorative` with `onPress` must never hide a working button (decorative is ignored, dev warning once).
//   A11Y-P2-8  AvatarTile: only whole numbers above 0 are shown and spoken as the count (Tabs badgeText rule); `across` that is
//              0, negative or not a number never gives an Infinity or NaN width.
//   A11Y-P2-9  IconButton: the spoken name contains the visible word (WCAG 2.5.3), the same guard as Button.
//   A11Y-P2-10 ImageTile: `onPress` without `label` is a button with a fallback name and a dev warning, never a nameless button.
//   A11Y-P2-11 VideoPlayer: Pause, Play, Sound on and Sound off are props (pauseText, playText, soundOnText, soundOffText) with
//              the English words as defaults, so a translated label and its visible word match.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Avatar, AvatarTile, Button, IconButton, ImageTile, ThemeProvider, VideoPlayer } from '..';

type OS = 'ios' | 'android' | 'web';
const OSES: OS[] = ['ios', 'android', 'web'];
const In = ({ os = 'ios', children }: { os?: OS; children: React.ReactNode }) => <ThemeProvider os={os}>{children}</ThemeProvider>;
const HIDDEN = { includeHiddenElements: true } as const;
const flat = (s: unknown) => (StyleSheet.flatten((typeof s === 'function' ? (s as (p: object) => unknown)({ pressed: false }) : s) as never) ?? {}) as Record<string, unknown>;
let warn: jest.SpyInstance;
beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warn.mockRestore(); });

// ---------- A11Y-P2-7 Avatar ----------
describe('A11Y-P2-7 Avatar: decorative never hides a pressable avatar', () => {
  it.each(OSES)('A11Y-P2-7 %s: decorative with onPress is still a reachable button named by the name', (os) => {
    const onPress = jest.fn();
    render(<In os={os}><Avatar name="Ada Lovelace" decorative onPress={onPress} testID="a" /></In>);
    const btn = screen.getByRole('button', { name: 'Ada Lovelace' });
    expect(btn.props.accessibilityElementsHidden).not.toBe(true);
    expect(btn.props.importantForAccessibility).not.toBe('no-hide-descendants');
    expect(btn.props['aria-hidden']).not.toBe(true);
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('A11Y-P2-7 a dev build warns once that decorative is ignored on a pressable avatar', () => {
    const t = render(<In><Avatar name="Ada" decorative onPress={() => {}} /></In>);
    t.rerender(<In><Avatar name="Ada" decorative onPress={() => {}} /></In>);
    const mine = warn.mock.calls.filter((c) => /Avatar/.test(String(c[0])));
    expect(mine).toHaveLength(1);
    expect(String(mine[0]?.[0])).toMatch(/decorative/);
  });
  it('A11Y-P2-7 the other direction: decorative without onPress is still hidden, and no warning', () => {
    render(<In><Avatar name="Ada Lovelace" decorative testID="a" /></In>);
    expect(screen.queryByLabelText('Ada Lovelace')).toBeNull();
    expect(screen.getByTestId('a', HIDDEN).props.accessibilityElementsHidden).toBe(true);
    expect(warn.mock.calls.filter((c) => /Avatar/.test(String(c[0])))).toHaveLength(0);
  });
});

// ---------- A11Y-P2-8 AvatarTile ----------
describe('A11Y-P2-8 AvatarTile: only a whole count above 0 is shown and spoken; across never gives an Infinity or NaN width', () => {
  const tile = (count: number, across = 3) => (
    <In><AvatarTile name="Team" count={count} avatars={['Ann Ray']} picked={false} across={across} onPress={() => {}} /></In>
  );
  it.each([[NaN], [-1], [0], [Infinity], [-Infinity]])('A11Y-P2-8 count %p: no count is drawn or spoken', (count) => {
    render(tile(count));
    expect(screen.queryByTestId('tile-count')).toBeNull();
    expect(screen.getByRole('button').props.accessibilityLabel).toBe('Team, not picked');
  });
  it('A11Y-P2-8 count 1.5 is shown and spoken as the whole number 1 (the Tabs badge rule), never 1.5', () => {
    render(tile(1.5));
    expect(screen.getByTestId('tile-count').props.children).toBe('1 person');
    expect(screen.getByRole('button').props.accessibilityLabel).toBe('Team, 1 person, not picked');
  });
  it.each([[1, '1 person'], [3, '3 people'], [120, '120 people']])('A11Y-P2-8 the other direction: count %p still reads %p', (count, words) => {
    render(tile(count));
    expect(screen.getByTestId('tile-count').props.children).toBe(words);
    expect(screen.getByRole('button').props.accessibilityLabel).toBe(`Team, ${words}, not picked`);
  });
  it.each([[0], [-2], [NaN], [Infinity], [0.5]])('A11Y-P2-8 across %p gives a finite width between 0 and 100%%', (across) => {
    const t = render(tile(2, across));
    // The tile's width is on the box around its button: the nearest ancestor whose style sets a width.
    let width = '';
    for (let n = t.getByRole('button').parent; n && !width; n = n.parent) {
      const w = flat(n.props?.style).width;
      if (w !== undefined) width = String(w);
    }
    const n = Number.parseFloat(width);
    expect(width).toMatch(/%$/);
    expect(Number.isFinite(n)).toBe(true);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(100);
  });
});

// ---------- A11Y-P2-9 IconButton ----------
describe('A11Y-P2-9 IconButton: the spoken name contains the visible word (WCAG 2.5.3), the same guard as Button', () => {
  const ICON = { sf: 'square.and.arrow.up', md: 'share' };
  const nameOf = (ui: React.ReactElement) => {
    const t = render(<In>{ui}</In>);
    const n = String(t.getByRole('button').props.accessibilityLabel);
    t.unmount();
    return n;
  };
  it('A11Y-P2-9 a label that leaves out the visible word is replaced by the word', () => {
    expect(nameOf(<IconButton label="Share this item" text="Send" icon={ICON} onPress={() => {}} />)).toBe('Send');
  });
  it.each([
    ['Share this item', 'Send'], ['Compartir', 'Share'], ['Close this window', 'Close'], ['close this window', 'Close'],
    ['Close', 'Close'], ['Close this window', ' Close '], ['Save', 'Save changes'],
  ])('A11Y-P2-9 label %p with word %p gets the same name as Button would', (label, text) => {
    const icon = nameOf(<IconButton label={label} text={text} icon={ICON} onPress={() => {}} />);
    const button = nameOf(<Button label={label} text={text} onPress={() => {}} />);
    expect(icon).toBe(button);
    expect(icon.toLowerCase()).toContain(text.trim().toLowerCase());
  });
  it('A11Y-P2-9 the other direction: a longer label that contains the word is kept as the name', () => {
    expect(nameOf(<IconButton label="Close this window" text="Close" icon={ICON} onPress={() => {}} />)).toBe('Close this window');
  });
});

// ---------- A11Y-P2-10 ImageTile ----------
describe('A11Y-P2-10 ImageTile: onPress without a label is never a nameless button', () => {
  const mine = () => warn.mock.calls.filter((c) => /ImageTile/.test(String(c[0])));
  it.each([[undefined], [''], ['   ']])('A11Y-P2-10 label %p with onPress: a button with a spoken name, and one dev warning', (label) => {
    const onPress = jest.fn();
    const t = render(<In><ImageTile label={label} onPress={onPress} testID="t"><Text>x</Text></ImageTile></In>);
    t.rerender(<In><ImageTile label={label} onPress={onPress} testID="t"><Text>x</Text></ImageTile></In>);
    const btn = t.getByTestId('t');
    expect(btn.props.accessibilityRole).toBe('button');
    expect(String(btn.props.accessibilityLabel ?? '').trim()).not.toBe('');
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(mine()).toHaveLength(1);
    expect(String(mine()[0]?.[0])).toMatch(/label/);
  });
  it('A11Y-P2-10 the other direction: with a label the button is named by it and nothing warns', () => {
    render(<In><ImageTile label="Open the first" onPress={() => {}} testID="t"><Text>x</Text></ImageTile></In>);
    expect(screen.getByTestId('t').props.accessibilityLabel).toBe('Open the first');
    expect(mine()).toHaveLength(0);
  });
  it('A11Y-P2-10 without onPress and without a label it stays a plain decorative view, and nothing warns', () => {
    render(<In><ImageTile testID="t"><Text>x</Text></ImageTile></In>);
    const v = screen.getByTestId('t');
    expect(v.props.accessibilityRole).toBeUndefined();
    expect(v.props.accessible).toBeFalsy();
    expect(mine()).toHaveLength(0);
  });
});

// ---------- A11Y-P2-11 VideoPlayer ----------
describe('A11Y-P2-11 VideoPlayer: the visible control words are props, so a translated label and its word match', () => {
  const Surface = () => <Text>surface</Text>;
  const player = (os: OS, props: Record<string, unknown> = {}) => (
    <In os={os}>
      <VideoPlayer {...({ uri: 'file://v.mp4', onRetry: () => {}, onClose: () => {}, surface: Surface, ...props } as unknown as React.ComponentProps<typeof VideoPlayer>)} />
    </In>
  );
  const ES = {
    pauseLabel: 'Pausar el video', pauseText: 'Pausar', playLabel: 'Reproducir el video', playText: 'Reproducir',
    // Each label contains its word, as a translator following label-in-name would write it.
    soundOffLabel: 'Silenciar el video', soundOffText: 'Silenciar', soundOnLabel: 'Activar el sonido del video', soundOnText: 'Activar el sonido',
  };
  it.each(OSES)('A11Y-P2-11 %s: translated words are drawn and are the spoken names of Pause, Play, Sound off and Sound on', (os) => {
    render(player(os, ES));
    for (const w of ['Pause', 'Play', 'Sound on', 'Sound off']) expect(screen.queryByText(w)).toBeNull();
    expect(screen.getByText('Pausar')).toBeTruthy();
    expect(screen.getByText('Silenciar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pausar el video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Silenciar el video' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Pausar el video' }));
    fireEvent.press(screen.getByRole('button', { name: 'Silenciar el video' }));
    expect(screen.getByText('Reproducir')).toBeTruthy();
    expect(screen.getByText('Activar el sonido')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reproducir el video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Activar el sonido del video' })).toBeTruthy();
  });
  it('A11Y-P2-11 the other direction: with no props the English words and labels are as before', () => {
    render(player('ios'));
    expect(screen.getByText('Pause')).toBeTruthy();
    expect(screen.getByText('Sound off')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause the video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn sound off' })).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Pause the video' }));
    fireEvent.press(screen.getByRole('button', { name: 'Turn sound off' }));
    expect(screen.getByText('Play')).toBeTruthy();
    expect(screen.getByText('Sound on')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Play the video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn sound on' })).toBeTruthy();
  });
});

// ---------- Post-build (qa-tdd, from what the fixes revealed) ----------
/** Runs `fn` as a production build would (__DEV__ false), then puts the flag back. */
const asProduction = (fn: () => void) => {
  const g = globalThis as { __DEV__?: boolean };
  const was = g.__DEV__;
  g.__DEV__ = false;
  try { fn(); } finally { g.__DEV__ = was; }
};

describe('A11Y-P2-7 post: Avatar decorative and onPress over time, and in a production build', () => {
  it('A11Y-P2-7 post: a production build does not warn, and the button is still reachable', () => {
    asProduction(() => {
      render(<In><Avatar name="Ada" decorative onPress={() => {}} /></In>);
      expect(screen.getByRole('button', { name: 'Ada' })).toBeTruthy();
    });
    expect(warn.mock.calls.filter((c) => /Avatar/.test(String(c[0])))).toHaveLength(0);
  });
  it('A11Y-P2-7 post: dropping onPress hides a decorative avatar again; adding it back makes it reachable', () => {
    const t = render(<In><Avatar name="Ada" decorative onPress={() => {}} testID="a" /></In>);
    expect(screen.getByRole('button', { name: 'Ada' })).toBeTruthy();
    t.rerender(<In><Avatar name="Ada" decorative testID="a" /></In>);
    expect(screen.queryByLabelText('Ada')).toBeNull();
    t.rerender(<In><Avatar name="Ada" decorative onPress={() => {}} testID="a" /></In>);
    expect(screen.getByRole('button', { name: 'Ada' })).toBeTruthy();
  });
  it('A11Y-P2-7 post: a pressable avatar without decorative does not warn', () => {
    render(<In><Avatar name="Ada" onPress={() => {}} /></In>);
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('A11Y-P2-8 post: AvatarTile count and width edges', () => {
  const tile = (count: number, across = 3) => (
    <In><AvatarTile name="Team" count={count} avatars={['Ann Ray']} picked across={across} onPress={() => {}} /></In>
  );
  const widthOf = (t: ReturnType<typeof render>) => {
    for (let n = t.getByRole('button').parent; n; n = n.parent) {
      const w = flat(n.props?.style).width;
      if (w !== undefined) return String(w);
    }
    return '';
  };
  it.each([[0.999], [1e-9], [-0.5]])('A11Y-P2-8 post: count %p (under 1 once whole) draws and speaks no count', (count) => {
    render(tile(count));
    expect(screen.queryByTestId('tile-count')).toBeNull();
    expect(screen.getByRole('button').props.accessibilityLabel).toBe('Team, picked');
  });
  it.each([[99.9, '99 people'], [2.0, '2 people'], [1e6, '1000000 people']])('A11Y-P2-8 post: count %p reads %p, drawn and spoken alike', (count, words) => {
    render(tile(count));
    expect(screen.getByTestId('tile-count').props.children).toBe(words);
    expect(screen.getByRole('button').props.accessibilityLabel).toBe(`Team, ${words}, picked`);
  });
  it('A11Y-P2-8 post: a count passed as a string (untyped caller) is not read out', () => {
    render(<In><AvatarTile {...({ name: 'Team', count: '3', avatars: [], picked: false, across: 3, onPress: () => {} } as unknown as React.ComponentProps<typeof AvatarTile>)} /></In>);
    expect(screen.queryByTestId('tile-count')).toBeNull();
  });
  it.each([[1, '100.000%'], [2.9, '50.000%'], [3, '33.333%'], [4, '25.000%']])('A11Y-P2-8 post: across %p gives %p (whole numbers unchanged)', (across, width) => {
    const t = render(tile(2, across));
    expect(widthOf(t)).toBe(width);
  });
});

describe('A11Y-P2-9 post: IconButton name edges', () => {
  const ICON = { sf: 'xmark', md: 'close' };
  it.each([[''], ['   ']])('A11Y-P2-9 post: a blank word %p never becomes the name; the label stays', (text) => {
    render(<In><IconButton label="Close this window" text={text} icon={ICON} onPress={() => {}} /></In>);
    expect(screen.getByRole('button').props.accessibilityLabel).toBe('Close this window');
  });
  it.each(OSES)('A11Y-P2-9 post %s: disabled and busy keep the guarded name', (os) => {
    const t = render(<In os={os}><IconButton label="Share this item" text="Send" icon={ICON} onPress={() => {}} disabled /></In>);
    expect(t.getByRole('button').props.accessibilityLabel).toBe('Send');
    t.rerender(<In os={os}><IconButton label="Share this item" text="Send" icon={ICON} onPress={() => {}} busy /></In>);
    expect(t.getByRole('button').props.accessibilityLabel).toBe('Send');
  });
  it('A11Y-P2-9 post: the large content viewer title is still the visible word', () => {
    render(<In><IconButton label="Share this item" text="Send" icon={ICON} onPress={() => {}} /></In>);
    expect(screen.getByRole('button').props.accessibilityLargeContentTitle).toBe('Send');
  });
});

describe('A11Y-P2-10 post: ImageTile fallback name edges', () => {
  const mine = () => warn.mock.calls.filter((c) => /ImageTile/.test(String(c[0])));
  it('A11Y-P2-10 post: the fallback name is "Open", the default word the kit uses for an open action', () => {
    render(<In><ImageTile onPress={() => {}} testID="t"><Text>x</Text></ImageTile></In>);
    expect(screen.getByTestId('t').props.accessibilityLabel).toBe('Open');
  });
  it('A11Y-P2-10 post: a disabled tile with no label is named and reports disabled', () => {
    render(<In><ImageTile onPress={() => {}} disabled testID="t"><Text>x</Text></ImageTile></In>);
    const t = screen.getByTestId('t');
    expect(t.props.accessibilityLabel).toBe('Open');
    expect(t.props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('A11Y-P2-10 post: a new onPress on every render still warns once', () => {
    const t = render(<In><ImageTile onPress={() => {}} testID="t"><Text>x</Text></ImageTile></In>);
    t.rerender(<In><ImageTile onPress={() => {}} testID="t"><Text>x</Text></ImageTile></In>);
    t.rerender(<In><ImageTile onPress={() => {}} extra={3} testID="t"><Text>x</Text></ImageTile></In>);
    expect(mine()).toHaveLength(1);
  });
  it('A11Y-P2-10 post: a production build names the tile "Open" and does not warn', () => {
    asProduction(() => {
      render(<In><ImageTile onPress={() => {}} testID="t"><Text>x</Text></ImageTile></In>);
      expect(screen.getByTestId('t').props.accessibilityLabel).toBe('Open');
    });
    expect(mine()).toHaveLength(0);
  });
  it('A11Y-P2-10 post: a blank label without onPress is a plain decorative view, not an image stop named by spaces', () => {
    render(<In><ImageTile label="   " testID="t"><Text>x</Text></ImageTile></In>);
    const v = screen.getByTestId('t');
    expect(v.props.accessibilityRole).toBeUndefined();
    expect(v.props.accessible).toBeFalsy();
    expect(mine()).toHaveLength(0);
  });
});

describe('A11Y-P2-11 post: VideoPlayer word props', () => {
  const Surface = () => <Text>surface</Text>;
  const player = (props: Record<string, unknown> = {}) => (
    <In>
      <VideoPlayer {...({ uri: 'file://v.mp4', onRetry: () => {}, onClose: () => {}, surface: Surface, ...props } as unknown as React.ComponentProps<typeof VideoPlayer>)} />
    </In>
  );
  it('A11Y-P2-11 post: a word with an untranslated English label is spoken as the word (label in name still holds)', () => {
    render(player({ pauseText: 'Pausar' }));
    expect(screen.getByText('Pausar')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy();
  });
  it('A11Y-P2-11 post: a new file starts playing again and keeps the translated words', () => {
    const t = render(player({ pauseText: 'Pausar', playText: 'Reproducir', pauseLabel: 'Pausar el video', playLabel: 'Reproducir el video' }));
    fireEvent.press(screen.getByRole('button', { name: 'Pausar el video' }));
    expect(screen.getByText('Reproducir')).toBeTruthy();
    t.rerender(player({ uri: 'file://w.mp4', pauseText: 'Pausar', playText: 'Reproducir', pauseLabel: 'Pausar el video', playLabel: 'Reproducir el video' }));
    expect(screen.getByText('Pausar')).toBeTruthy();
  });
  it('A11Y-P2-11 post: the error state (A11Y-FIX-4) is untouched: Try again and Close keep their words', () => {
    render(player({ failed: true, closeText: 'Cerrar', closeLabel: 'Cerrar el video' }));
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar el video' })).toBeTruthy();
    expect(screen.queryByText('Pause')).toBeNull();
  });
  it.each([['pauseText'], ['soundOffText']])('A11Y-P2-11 post: QA-R1 A11Y-P2-11 a blank %s never leaves a control with no visible word', (prop) => {
    render(player({ [prop]: '' }));
    const bad: string[] = [];
    for (const name of ['Pause the video', 'Turn sound off']) {
      const btn = screen.getByRole('button', { name });
      const words = btn.findAll((n) => typeof n.type === 'string' && /Text/.test(String(n.type)))
        .map((n) => [n.props.children].flat().filter((x: unknown) => typeof x === 'string').join(''))
        .join('').trim();
      if (!words) bad.push(`${name} shows no word`);
    }
    expect(bad).toEqual([]);
  });
  it('QA-R1 post: blank playText, soundOnText and closeText (whitespace) show their labels as the words', () => {
    render(player({ playText: ' ', soundOnText: '', closeText: '  ' }));
    expect(screen.getByText('Close the video')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Pause the video' }));
    fireEvent.press(screen.getByRole('button', { name: 'Turn sound off' }));
    expect(screen.getByText('Play the video')).toBeTruthy();
    expect(screen.getByText('Turn sound on')).toBeTruthy();
  });
});
