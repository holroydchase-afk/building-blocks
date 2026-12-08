// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-6 (SPEC-BB-THEME, BB-B): the seed app's kit tests (designSystem DS-1/3/11, a11ySweep A11Y-1..3, redesignLook RD-3/RD-8,
// lintStrictRefs LINT-STRICT-1/3), rendered inside ThemeProvider as a product sets it up. Differences from the seed that
// are deliberate are adapted and listed in the report: the sheet's swipe lives on the grabber strip (`<testID>-grab`), not
// on the whole sheet. Written by qa-tdd, 2026-11-30.
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import React from 'react';
import { Modal, Platform, Switch, Text } from 'react-native';
import {
  AddCard, AlertDialog, AvatarTile, BackButton, Badge, BottomSheet, Button, Card, Choice, contrast, DateStamp, EmptyState, ErrorState, Field, GroupedSection, IconButton, IconProvider, MenuRow, BASE_TARGET, Notice,
  paletteFor, RADIUS, SHOW_AGAIN_MS, STAMP_MARK, Txt, useTheme, useTyping, useTypingField, type ThemeName,
} from '..';
import { flat, FONTS, Root, THEME_ORDER, renderThemed } from './parityHelpers';

type Inst = ReturnType<typeof screen.getByTestId>;
const MODES = [false, true] as const;
const noop = () => {};

describe('DS-1 / DS-3 a button with an icon still shows its word and is 48 pt', () => {
  it.each(MODES)('DS-1 Button with icon: the word is visible, the label is spoken, the target is 48 pt (Easy view %s)', (easy) => {
    renderThemed(<Button label="Close" icon={{ sf: 'xmark', md: 'close' }} onPress={noop} />, { easyView: easy });
    expect(screen.getByText('Close')).toBeTruthy();
    const b = screen.getByRole('button', { name: 'Close' });
    const st = flat(b.props.style);
    expect(Number(st.minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
    expect(Number(st.minWidth)).toBeGreaterThanOrEqual(BASE_TARGET);
  });

  it('DS-3 an icon-only drawing is never the only thing: IconButton shows its word and keeps a 48 pt target', () => {
    renderThemed(<IconButton label="Close this" text="Close" icon={{ sf: 'xmark', md: 'close' }} onPress={noop} />);
    expect(screen.getByText('Close')).toBeTruthy();
    expect(Number(flat(screen.getByRole('button', { name: 'Close this' }).props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
  });
});

describe('DS-11 a button that is waiting is a clear grey, not a see-through accent', () => {
  it.each(THEME_ORDER.flatMap((n) => MODES.map((dark) => [n, dark] as const)))('DS-11 %s dark=%s: softDisabled is the fill with muted words, opacity 1, and a tap still arrives', (n, dark) => {
    const c = paletteFor('ios', dark, n);
    const onPress = jest.fn();
    renderThemed(<Button label="Send" softDisabled onPress={onPress} />, { theme: n, dark });
    const btn = screen.getByRole('button', { name: 'Send' });
    expect(flat(btn.props.style)).toMatchObject({ backgroundColor: c.fill, opacity: 1 });
    expect(flat(screen.getByText('Send').props.style)).toMatchObject({ color: c.muted });
    fireEvent.press(btn);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('RD-3 → RD-97 the palette reaches components from the one ThemeProvider', () => {
  it.each(THEME_ORDER.flatMap((n) => MODES.flatMap((dark) => MODES.map((high) => [n, dark, high] as const))))('useTheme().c and a filled Button are the %s palette (dark=%s, high=%s)', (n, dark, high) => {
    const c = paletteFor('ios', dark, n as ThemeName, high);
    let seen!: ReturnType<typeof useTheme>;
    function P() { seen = useTheme(); return null; }
    renderThemed(<><P /><Button label="Go" onPress={noop} /></>, { theme: n, dark, highContrast: high });
    expect(seen.c).toEqual(c);
    expect(flat(screen.getByRole('button', { name: 'Go' }).props.style)).toMatchObject({ backgroundColor: c.accent });
    expect(flat(screen.getByText('Go').props.style)).toMatchObject({ color: c.accentInk });
    expect(contrast(c.accentInk, c.accent)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('A11Y-1 the screen title is the only level-1 heading', () => {
  it('A11Y-1 largeTitle and title1 headers are level 1; every other style is level 2; plain text has no level; level can be overridden', () => {
    renderThemed(<>
      <Txt variant="largeTitle" role="header">Photos</Txt>
      <Txt variant="title1" role="header">Page title</Txt>
      <Txt variant="title2" role="header">Section</Txt>
      <Txt variant="headline" role="header">Small header</Txt>
      <Txt variant="title1" role="header" level={2}>Lowered</Txt>
      <Txt>Plain words</Txt>
    </>);
    expect(['Photos', 'Page title', 'Section', 'Small header', 'Lowered'].map((w) => screen.getByText(w).props['aria-level'])).toEqual([1, 1, 2, 2, 2]);
    expect(screen.getByText('Plain words').props['aria-level']).toBeUndefined();
    expect(screen.getAllByRole('header')).toHaveLength(5);
  });
});

describe('A11Y-2 / A11Y-3 the switch', () => {
  // Before UX-R7: A11Y-2 pinned the On thumb to c.surface in both modes; A11Y-3 pinned the Off track to c.muted (and On to c.accent).
  // Now (UX-R7): the thumb must show against the page (3:1) in dark, and every track is 3:1 against the page and, in dark, the thumb.
  it.each(MODES)('A11Y-2 / UX-R7 an On switch thumb is not the web default teal, is the surface in light and shows 3:1 against the page in dark (dark %s)', (dark) => {
    const c = paletteFor('web', dark);
    renderThemed(<Choice kind="switch" label="Bigger text" title="Bigger text" checked onPress={noop} />, { dark });
    const thumb = screen.UNSAFE_getByType(Switch).props.activeThumbColor as string;
    expect(thumb).not.toBe('#009688');
    if (dark) expect(contrast(thumb, c.bg)).toBeGreaterThanOrEqual(3);
    else expect(thumb).toBe(c.surface);
  });

  it.each(MODES)('A11Y-3 / UX-R7 both switch tracks are 3:1 against the page, and in dark 3:1 against the thumb too (dark %s)', (dark) => {
    const c = paletteFor('web', dark);
    renderThemed(<Choice kind="switch" label="Bigger text" title="Bigger text" checked={false} onPress={noop} />, { dark });
    const sw = screen.UNSAFE_getByType(Switch);
    const { true: on, false: off } = sw.props.trackColor as { true: string; false: string };
    for (const t of [on, off]) expect(contrast(t, c.bg)).toBeGreaterThanOrEqual(3);
    if (dark) for (const t of [on, off]) expect(contrast(t, sw.props.thumbColor as string)).toBeGreaterThanOrEqual(3);
  });

  it('A11Y-2 the switch shows the words On and Off beside it (never colour alone)', () => {
    const r = renderThemed(<Choice kind="switch" label="Bigger text" title="Bigger text" checked onPress={noop} />);
    expect(screen.getByText('On', { includeHiddenElements: true })).toBeTruthy();
    r.rerender(<Root><Choice kind="switch" label="Bigger text" title="Bigger text" checked={false} onPress={noop} /></Root>);
    expect(screen.getByText('Off', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('RD-8 corners: 12 for rows and cards, 14 for iPhone dialogs and 28 for Android', () => {
  it('RD-8 a grouped section has 12 pt corners on iPhone, and on Android too with an outline', () => {
    renderThemed(<GroupedSection testID="row"><Txt>Row</Txt></GroupedSection>, { os: 'ios' });
    expect(flat(screen.getByTestId('row').props.style)).toMatchObject({ borderRadius: RADIUS.medium, borderWidth: 0 });
    renderThemed(<GroupedSection testID="row2"><Txt>Row</Txt></GroupedSection>, { os: 'android' });
    expect(flat(screen.getByTestId('row2').props.style)).toMatchObject({ borderRadius: 12, borderWidth: 1 });
  });

  it('RD-8 a bottom sheet\'s top corners are the phone\'s dialog corner (iOS 14, Android 28)', () => {
    for (const [os, corner] of [['ios', 14], ['android', 28]] as const) {
      const r = renderThemed(<BottomSheet testID="sh" label="Sheet" onClose={noop}><Txt>hi</Txt></BottomSheet>, { os });
      expect(flat(screen.getByTestId('sh').props.style)).toMatchObject({ borderTopLeftRadius: corner, borderTopRightRadius: corner });
      r.unmount();
    }
  });

  it('RD-8 no card inside a card: GroupedSection and Card nest without adding a second box (Card is plain)', () => {
    renderThemed(<Card testID="plain"><Txt>in</Txt></Card>);
    const st = flat(screen.getByTestId('plain').props.style);
    expect(st.borderRadius).toBeUndefined();
    expect(st.backgroundColor).toBeUndefined();
  });
});

describe('A11Y contract: every tappable thing is labeled, has a visible word and a 48 pt target', () => {
  function Everything() {
    return (
      <>
        <Button label="Primary" onPress={noop} /><Button label="Quiet" variant="quiet" onPress={noop} /><Button label="Danger" variant="danger" onPress={noop} />
        <Button label="Tinted" variant="tinted" onPress={noop} /><Button label="Second" variant="secondary" icon={{ sf: 'xmark', md: 'close' }} onPress={noop} />
        <Button label="Link" role="link" onPress={noop} />
        <IconButton label="Icon label" text="Icon word" icon={{ sf: 'xmark', md: 'close' }} onPress={noop} />
        <MenuRow text="Menu word" icon={{ sf: 'gear', md: 'settings' }} onPress={noop} />
        <Choice kind="checkbox" label="Check label" title="Check" checked={false} onPress={noop} />
        <Choice kind="radio" label="Radio label" title="Radio" checked onPress={noop} />
        <Choice kind="switch" label="Switch label" title="Switch" checked onPress={noop} />
        <AvatarTile name="Everyone" count={4} avatars={['Jo', 'Ruth']} picked={false} across={3} onPress={noop} />
        <AddCard label="Add things" title="Add things" icon={{ sf: 'plus', md: 'add' }} onPress={noop} />
        <Notice text="Saved." onClose={noop} />
        <ErrorState title="Oops" line="Later" onRetry={noop} />
        <EmptyState title="None" line="Add some" button={{ label: 'Add one', onPress: noop }} />
        <BackButton onPress={noop} label="Back to list" to="List" />
        <AlertDialog title="Sure?" body="It goes." keep="Keep it" destroy="Delete it" onKeep={noop} onDestroy={noop} />
      </>
    );
  }
  const pressables = () => screen.UNSAFE_root.findAll((n: Inst) => typeof n.type === 'string' && (n.props.onClick || n.props.onResponderRelease) && n.props.accessible !== false);

  it.each([[false, 'ios'], [true, 'ios'], [false, 'android'], [true, 'android']] as const)('every tappable thing: a spoken label, a 48 pt minimum in both directions (Easy view %s, %s)', (easy, os) => {
    renderThemed(<Everything />, { easyView: easy, os });
    const bad: string[] = [];
    const list = pressables();
    expect(list.length).toBeGreaterThan(14);
    for (const n of list) {
      const label = n.props.accessibilityLabel ?? n.props['aria-label'];
      const st = flat(n.props.style);
      if (!label) bad.push('no label');
      if (!(Number(st.minHeight) >= BASE_TARGET || Number(st.height) >= BASE_TARGET)) bad.push(`${String(label)}: height ${String(st.minHeight ?? st.height)}`);
      if (!(Number(st.minWidth) >= BASE_TARGET || st.alignSelf === 'stretch' || st.flex === 1 || st.width !== undefined || st.minWidth === undefined)) bad.push(`${String(label)}: width ${String(st.minWidth)}`);
    }
    expect(bad).toEqual([]);
  });

  it('every button shows a word, not an icon alone', () => {
    renderThemed(<Everything />);
    for (const w of ['Primary', 'Quiet', 'Danger', 'Tinted', 'Second', 'Link', 'Icon word', 'Menu word', 'Check', 'Radio', 'Switch', 'Everyone', 'Add things', 'Keep it', 'Delete it']) {
      expect({ w, shown: screen.queryAllByText(w).length > 0 }).toEqual({ w, shown: true });
    }
  });

  it('a Field has its label as its spoken name and a 48 pt target', () => {
    renderThemed(<Field label="Your name" value="" onChangeText={noop} />);
    const f = screen.getByLabelText('Your name');
    expect(Number(flat(f.props.style).minHeight)).toBeGreaterThanOrEqual(BASE_TARGET);
  });
});

describe('TYPE-8 the date stamp is a fixed decorative mark (17/18, never scaled), in Standard and Easy view', () => {
  it.each(MODES)('TYPE-8 the stamp\'s month and day are 17 pt with 18 leading, allowFontScaling off, hidden from screen readers (Easy view %s)', (easy) => {
    renderThemed(<DateStamp date={new Date(2026, 10, 30)} testID="stamp" />, { easyView: easy });
    const marks = screen.UNSAFE_root.findAll((n: Inst) => n.type === Text);
    expect(marks.map((m) => String(m.props.children))).toEqual(['Nov', '30']);
    for (const m of marks) {
      expect({ size: flat(m.props.style).fontSize, line: flat(m.props.style).lineHeight, scaling: m.props.allowFontScaling }).toEqual({ size: STAMP_MARK.fontSize, line: STAMP_MARK.lineHeight, scaling: false });
    }
    expect(screen.getByTestId('stamp', { includeHiddenElements: true }).props.pointerEvents).toBe('none');
  });
});

describe('EF-HE-2 Choice draws its marks: radio is an empty ring or a filled accent ring; checkbox is a circle or a checked circle', () => {
  type Seen = { icon: { sf: string; md: string }; color: string };
  function drawn(kind: 'radio' | 'checkbox', checked: boolean, dark = false): Seen[] {
    const seen: Seen[] = [];
    render(
      <Root dark={dark} theme="fig">
        <IconProvider render={(icon, o) => { seen.push({ icon: { ...icon }, color: o.color }); return <Text>glyph</Text>; }}>
          <Choice kind={kind} label="Pick" title="Pick" checked={checked} onPress={noop} />
        </IconProvider>
      </Root>,
    );
    return seen;
  }
  it.each(MODES)('EF-HE-2 an unpicked radio shows an empty ring in muted and a picked one a filled ring in the accent (dark %s)', (dark) => {
    const c = paletteFor('ios', dark, 'fig');
    expect(drawn('radio', false, dark)).toEqual([{ icon: { sf: 'circle', md: 'radio_button_unchecked' }, color: c.muted }]);
    expect(drawn('radio', true, dark)).toEqual([{ icon: { sf: 'checkmark.circle.fill', md: 'radio_button_checked' }, color: c.accent }]);
    expect(contrast(c.muted, c.surface)).toBeGreaterThanOrEqual(3);
  });
  it.each(MODES)('GUX-R2 a checkbox shows an empty circle (muted) and, when checked, a circle with an accent check (dark %s)', (dark) => {
    const c = paletteFor('ios', dark, 'fig');
    expect(drawn('checkbox', false, dark)).toEqual([{ icon: { sf: 'circle', md: 'check_box_outline_blank' }, color: c.muted }]);
    expect(drawn('checkbox', true, dark)).toEqual([{ icon: { sf: 'checkmark.circle', md: 'check_box' }, color: c.accent }]);
  });
});

describe('FaceTile → AvatarTile: the tile\'s letters, count words, spoken name and picked state', () => {
  // The seed app's tile draws the FIRST letter of the LAST word ("Grandma Jo" is J); its separate two-letter helper is
  // not used by the tile. Adopting the app-kit helper at the call site would change the letters.
  it.each([['Grandma Jo', 'J'], ['Grandpa Earl', 'E'], ['The Millers', 'M'], ['Sam', 'S'], ['  nana  ruth ', 'R'], ['', '?']])('the avatar for %p shows %p', (name, letter) => {
    renderThemed(<AvatarTile name="Everyone" count={1} avatars={[name]} picked={false} across={3} onPress={noop} />);
    expect(screen.getByTestId('tile-dot').findAll((n: Inst) => n.type === Text)[0]!.props.children).toBe(letter);
  });

  it('a tile shows up to 3 avatars, says "1 person" or "N people", and is spoken as "name, count, picked / not picked"', () => {
    const r = renderThemed(<AvatarTile name="Everyone" count={1} avatars={['A', 'B', 'C', 'D']} picked={false} across={3} onPress={noop} />);
    expect(screen.getAllByTestId('tile-dot')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Everyone, 1 person, not picked' })).toBeTruthy();
    r.rerender(<Root><AvatarTile name="Everyone" count={4} avatars={['A']} picked across={2} onPress={noop} /></Root>);
    expect(screen.getByRole('button', { name: 'Everyone, 4 people, picked' })).toBeTruthy();
    expect(screen.getByTestId('tile-tick')).toBeTruthy();
  });
});

describe('Badge keeps the font rules (weight comes from the font family, never fontWeight)', () => {
  it('FONT-3 a Badge draws no fontWeight when the product passed fonts, and no bold anywhere', () => {
    renderThemed(<Badge label="4" />);
    const t = screen.UNSAFE_root.findAll((n: Inst) => n.type === Text)[0]!;
    const st = flat(t.props.style);
    expect({ fontWeight: st.fontWeight, fam: st.fontFamily }).toEqual({ fontWeight: undefined, fam: FONTS.semibold });
  });
});

describe('Reduce Motion reaches the sheet', () => {
  it.each([[false, 'slide'], [true, 'fade']] as const)('a bottom sheet with reduceMotion=%s animates as "%s"', (reduce, anim) => {
    renderThemed(<BottomSheet testID="sh" label="Sheet" onClose={noop}><Txt>hi</Txt></BottomSheet>, { reduceMotion: reduce });
    expect(screen.UNSAFE_getByType(Modal).props.animationType).toBe(anim);
  });
});

describe('LINT-STRICT-1 a sheet built once still calls the latest onClose', () => {
  it('LINT-STRICT-1 after a re-render with a new onClose, a drag down of 100 pt on the grabber closes through the new one', () => {
    const first = jest.fn();
    const second = jest.fn();
    const view = renderThemed(<BottomSheet testID="sheet" label="Sheet" onClose={first}><Text>hi</Text></BottomSheet>);
    view.rerender(<Root><BottomSheet testID="sheet" label="Sheet" onClose={second}><Text>hi</Text></BottomSheet></Root>);
    const grab = screen.getByTestId('sheet-grab');
    const at = (y: number, active: boolean) => ({
      touchHistory: {
        indexOfSingleActiveTouch: 0, numberActiveTouches: active ? 1 : 0, mostRecentTimeStamp: 1,
        touchBank: [{ touchActive: active, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: 0, currentPageY: y, currentTimeStamp: 1, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }],
      },
      nativeEvent: { touches: [] },
    });
    act(() => { grab.props.onResponderGrant(at(0, true)); });
    act(() => { grab.props.onResponderMove(at(100, true)); });
    act(() => { grab.props.onResponderRelease(at(100, false)); });
    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
  });

  it('LINT-STRICT-1 a slow small drag (30 pt over a second) does not close; the visible Close button always does', () => {
    const onClose = jest.fn();
    renderThemed(<BottomSheet testID="sheet" label="Sheet" onClose={onClose}><Text>hi</Text></BottomSheet>);
    const grab = screen.getByTestId('sheet-grab');
    const at = (y: number, active: boolean) => ({
      touchHistory: {
        indexOfSingleActiveTouch: 0, numberActiveTouches: active ? 1 : 0, mostRecentTimeStamp: 1000,
        touchBank: [{ touchActive: active, startPageX: 0, startPageY: 0, startTimeStamp: 0, currentPageX: 0, currentPageY: y, currentTimeStamp: 1000, previousPageX: 0, previousPageY: 0, previousTimeStamp: 0 }],
      },
      nativeEvent: { touches: [] },
    });
    act(() => { grab.props.onResponderGrant(at(0, true)); });
    act(() => { grab.props.onResponderMove(at(30, true)); });
    act(() => { grab.props.onResponderRelease(at(30, false)); });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('LINT-STRICT-3 a text field keeps one id across re-renders', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });
  it('LINT-STRICT-3 focus, re-render, blur: the tab bar comes back after SHOW_AGAIN_MS, not before', () => {
    const typing = renderHook(() => useTyping());
    const field = renderHook(() => useTypingField());
    act(() => { field.result.current.onFocus(); });
    expect(typing.result.current).toBe(true);
    field.rerender({});
    act(() => { field.result.current.onBlur(); });
    expect(typing.result.current).toBe(true);
    act(() => { jest.advanceTimersByTime(SHOW_AGAIN_MS); });
    expect(typing.result.current).toBe(false);
  });
  it('LINT-STRICT-3 a field that unmounts while focused never leaves the tab bar hidden', () => {
    const typing = renderHook(() => useTyping());
    const field = renderHook(() => useTypingField());
    act(() => { field.result.current.onFocus(); });
    field.rerender({});
    expect(typing.result.current).toBe(true);
    field.unmount();
    expect(typing.result.current).toBe(false);
  });
});

describe('screens read the same theme at every depth (BBT-10 risk 2: a tree outside the provider silently goes light)', () => {
  it('a nested ThemeProvider overrides the outer one for its subtree only', () => {
    renderThemed(<>
      <Txt testID="outer">outer</Txt>
      <Root dark theme="beet"><Txt testID="inner">inner</Txt></Root>
    </>, { theme: 'paper' });
    expect(flat(screen.getByTestId('outer').props.style).color).toBe(paletteFor('ios', false, 'paper').ink);
    expect(flat(screen.getByTestId('inner').props.style).color).toBe(paletteFor('ios', true, 'beet').ink);
  });

  it('Platform.OS is the default os when none is given (tests run as ios)', () => {
    let os = '';
    function P() { os = useTheme().os; return null; }
    render(<Root><P /></Root>);
    expect(os).toBe(Platform.OS);
  });
});
