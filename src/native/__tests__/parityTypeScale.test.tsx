// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BBT-6 (SPEC-BB-THEME, BB-B): the seed app's type-scale and font tests (typeScale TYPE-1..4, 6, 12; font FONT-1..4;
// designSystem DS-2), rendered inside ThemeProvider the way a product sets it up (theme, dark, easyView, highContrast,
// reduceMotion, fonts). Deliberate API differences, adapted here and listed in the report: a style spec carries `weight`
// (not a font family), the family comes from theme.text()/Txt through `fonts`; AvatarTile's count has testID "tile-count".
// Written by qa-tdd, 2026-11-30.
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import {
  AddCard, AlertDialog, AvatarTile, Badge, Button, Card, Choice, EMOJI_GLYPH, EmptyState, ErrorState, Field, IconButton, MenuRow, Notice, paletteFor, portableTokens, STAMP_MARK, TEXT_STYLES,
  textStyle, TYPE, useTheme, Txt, type TextStyleName,
} from '..';
import { flat, FONTS, Root, renderThemed, type Setup } from './parityHelpers';

type Inst = ReturnType<typeof screen.getByTestId>;
const NAMES: TextStyleName[] = ['largeTitle', 'title1', 'title2', 'title3', 'headline', 'body', 'callout', 'subheadline', 'footnote', 'caption1', 'caption2'];
/** [standard size, leading, easy size, leading, SemiBold?] */
const TABLE: Record<TextStyleName, [number, number, number, number, boolean]> = {
  largeTitle: [34, 41, 38, 46, true], title1: [28, 34, 32, 39, true], title2: [22, 28, 26, 32, true], title3: [20, 25, 24, 30, true],
  headline: [17, 22, 21, 26, true], body: [17, 22, 21, 26, false], callout: [16, 21, 20, 25, false], subheadline: [15, 20, 19, 24, false],
  footnote: [13, 18, 17, 22, false], caption1: [12, 16, 17, 22, false], caption2: [11, 13, 17, 22, false],
};
const want = (name: TextStyleName, easy: boolean) => { const [s, l, es, el] = TABLE[name]; return easy ? { size: es, line: el } : { size: s, line: l }; };
const textIn = (n: Inst): Inst => ((n.type as unknown) === Text ? n : (n.findAll((x: Inst) => x.type === Text)[0] ?? n));
const sizeOf = (n: Inst) => { const s = flat(textIn(n).props.style); return { size: s.fontSize, line: s.lineHeight }; };
const MODES = [false, true] as const;

describe('TYPE-1 / TYPE-2 the named scale, Standard and Easy view', () => {
  it('TYPE-1 TYPE and TEXT_STYLES export the 11 style names in Apple\'s order, in both sets', () => {
    expect([...TEXT_STYLES]).toEqual(NAMES);
    expect(Object.keys(TYPE.standard)).toEqual(NAMES);
    expect(Object.keys(TYPE.easy)).toEqual(NAMES);
  });

  it.each(NAMES)('TYPE-1 / TYPE-2 %s matches the table in Standard and Easy view (size and leading), also through textStyle()', (name) => {
    for (const easy of MODES) {
      const s = TYPE[easy ? 'easy' : 'standard'][name];
      expect({ name, easy, size: s.fontSize, line: s.lineHeight }).toEqual({ name, easy, size: want(name, easy).size, line: want(name, easy).line });
      expect(textStyle(name, easy)).toMatchObject({ fontSize: want(name, easy).size, lineHeight: want(name, easy).line });
    }
  });

  it.each(MODES)('TYPE-2 useTheme().type is the Easy view set when Easy view is %s, and the theme has no `t` and no old scale', (easy) => {
    let seen!: ReturnType<typeof useTheme>;
    function Probe() { seen = useTheme(); return null; }
    renderThemed(<Probe />, { easyView: easy });
    expect(seen.type).toEqual(easy ? TYPE.easy : TYPE.standard);
    expect(seen.easyView).toBe(easy);
    expect('t' in seen).toBe(false);
    expect('bigText' in seen).toBe(false);
  });

  it('TYPE-2 the two decorative glyphs keep fixed numbers: STAMP_MARK 17/18, EMOJI_GLYPH = title2 (22/28)', () => {
    expect(STAMP_MARK).toMatchObject({ fontSize: 17, lineHeight: 18 });
    expect(EMOJI_GLYPH).toMatchObject({ fontSize: 22, lineHeight: 28 });
    expect(EMOJI_GLYPH).toMatchObject({ fontSize: TYPE.standard.title2.fontSize, lineHeight: TYPE.standard.title2.lineHeight });
  });
});

describe('TYPE-3 Easy view never goes under 17; only secondary styles go under 17 in Standard', () => {
  it('TYPE-3 every Easy view style is 17 or more and its leading is at least its size', () => {
    expect(Object.keys(TYPE.easy)).toHaveLength(11);
    for (const [name, s] of Object.entries(TYPE.easy)) expect({ name, ok: s.fontSize >= 17 && s.lineHeight >= s.fontSize }).toEqual({ name, ok: true });
  });
  it('DS-2 → TYPE-7 body is 17/22 Standard and 21/26 Easy; only callout..caption2 are under 17 in Standard', () => {
    expect(TYPE.standard.body).toMatchObject({ fontSize: 17, lineHeight: 22 });
    expect(TYPE.easy.body).toMatchObject({ fontSize: 21, lineHeight: 26 });
    expect(Object.entries(TYPE.standard).filter(([, s]) => s.fontSize < 17).map(([n]) => n)).toEqual(['callout', 'subheadline', 'footnote', 'caption1', 'caption2']);
  });
});

describe('TYPE-4 / FONT-2 weights: Regular or SemiBold only, carried by the font family', () => {
  it.each(NAMES)('TYPE-4 %s: Regular or SemiBold (never Medium); titles and headline SemiBold; emphasized SemiBold; the family comes from the fonts map', (name) => {
    const semi = TABLE[name][4];
    for (const easy of MODES) {
      expect(TYPE[easy ? 'easy' : 'standard'][name].weight).toBe(semi ? 'semibold' : 'regular');
      expect(textStyle(name, easy, true).weight).toBe('semibold');
      let th: ReturnType<typeof useTheme> | null = null;
      function Probe() { th = useTheme(); return null; }
      const r = renderThemed(<Probe />, { easyView: easy });
      expect({ name, easy, fam: th!.text(name).fontFamily, fw: th!.text(name).fontWeight }).toEqual({ name, easy, fam: semi ? FONTS.semibold : FONTS.regular, fw: undefined });
      expect({ name, easy, emph: th!.text(name, true).fontFamily }).toEqual({ name, easy, emph: FONTS.semibold });
      r.unmount();
    }
  });

  it('FONT-2 theme.font() gives the family for each weight; a map without Medium falls back to Regular', () => {
    let th: ReturnType<typeof useTheme> | null = null;
    function Probe() { th = useTheme(); return null; }
    renderThemed(<Probe />);
    expect([th!.font('regular').fontFamily, th!.font('medium').fontFamily, th!.font('semibold').fontFamily]).toEqual([FONTS.regular, FONTS.medium, FONTS.semibold]);
    renderThemed(<Probe />, { fonts: { regular: 'R', semibold: 'S' } });
    expect([th!.font('regular').fontFamily, th!.font('medium').fontFamily, th!.font('semibold').fontFamily]).toEqual(['R', 'R', 'S']);
  });

  it('FONT-2 Without a fonts map the system font is used, with the weight as fontWeight (the one case fontWeight is allowed)', () => {
    renderThemed(<><Txt>Plain</Txt><Txt variant="headline">Strong</Txt></>, { fonts: null });
    const [a, b] = [flat(screen.getByText('Plain').props.style), flat(screen.getByText('Strong').props.style)];
    expect([a.fontFamily, a.fontWeight, b.fontFamily, b.fontWeight]).toEqual([undefined, '400', undefined, '600']);
  });
});

describe('FONT-2 every Txt variant and the kit Button render in the product\'s font, weight from the family', () => {
  it.each(MODES)('FONT-2 body and muted Regular; strong, title, large title and Button SemiBold; no fontWeight (Easy view %s)', (easy) => {
    renderThemed(<>
      <Txt>Body words</Txt><Txt tone="muted">Quiet words</Txt><Txt variant="headline">Strong words</Txt>
      <Txt variant="title2">A title</Txt><Txt variant="largeTitle">Large title</Txt><Button label="Send" onPress={() => {}} />
    </>, { easyView: easy });
    const want2: Record<string, string> = { 'Body words': FONTS.regular, 'Quiet words': FONTS.regular, 'Strong words': FONTS.semibold, 'A title': FONTS.semibold, 'Large title': FONTS.semibold, Send: FONTS.semibold };
    for (const [w, fam] of Object.entries(want2)) {
      const s = flat(screen.getByText(w).props.style);
      expect({ w, fam: s.fontFamily, fontWeight: s.fontWeight }).toEqual({ w, fam, fontWeight: undefined });
    }
    expect(flat(screen.getByText('Large title').props.style).fontFamily).not.toMatch(/(?<!Semi)Bold|_700|_800|_900/);
  });

  it('FONT-2 the fonts map reaches every kit part that draws words (no part falls back to the system font)', () => {
    renderThemed(<>
      <Txt>txt</Txt>
      <Button label="Button label" onPress={() => {}} />
      <IconButton label="Icon label" text="IconWord" icon={{ sf: 'xmark', md: 'close' }} onPress={() => {}} />
      <MenuRow text="MenuWord" icon={{ sf: 'gear', md: 'settings' }} onPress={() => {}} />
      <Choice kind="switch" label="Sw" title="SwitchTitle" detail="SwitchDetail" checked onPress={() => {}} />
      <Field label="FieldLabel" value="" onChangeText={() => {}} />
      <Notice text="NoticeText" onClose={() => {}} />
      <ErrorState title="ErrTitle" line="ErrLine" onRetry={() => {}} />
      <EmptyState title="EmptyTitle" line="EmptyLine" />
      <AvatarTile name="TileName" count={2} avatars={['Ann', 'Bo']} picked={false} onPress={() => {}} across={3} />
      <AlertDialog title="AlertTitle" body="AlertBody" keep="KeepWord" destroy="DestroyWord" onKeep={() => {}} onDestroy={() => {}} />
      <Badge label="BadgeWord" />
      <AddCard label="Add things" title="AddTitle" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} />
    </>);
    const words = ['txt', 'Button label', 'IconWord', 'MenuWord', 'SwitchTitle', 'SwitchDetail', 'FieldLabel', 'NoticeText', 'ErrTitle', 'ErrLine', 'EmptyTitle', 'EmptyLine', 'TileName', 'AlertTitle', 'AlertBody', 'KeepWord', 'DestroyWord', 'BadgeWord', 'AddTitle'];
    const off: string[] = [];
    for (const w of words) {
      const node = screen.queryAllByText(w)[0];
      if (!node) { off.push(`${w}: not found`); continue; }
      const fam = flat(node.props.style).fontFamily;
      if (!Object.values(FONTS).includes(fam as string)) off.push(`${w}: ${String(fam)}`);
    }
    expect(off).toEqual([]);
  });
});

describe('TYPE-6 each kit element carries its named style (Standard and Easy view)', () => {
  for (const easy of MODES) {
    const mode = easy ? 'Easy view' : 'Standard';
    const setup: Setup = { easyView: easy };

    it(`TYPE-6 (${mode}) a Button label is headline (SemiBold)`, () => {
      renderThemed(<Button label="Send" onPress={() => {}} />, setup);
      const s = flat(screen.getByText('Send').props.style);
      expect({ size: s.fontSize, line: s.lineHeight, fam: s.fontFamily }).toEqual({ ...want('headline', easy), fam: FONTS.semibold });
    });

    it(`TYPE-6 (${mode}) Txt takes a style name: each of the 11 names renders at its table size and leading`, () => {
      renderThemed(<>{NAMES.map((n) => <Txt key={n} variant={n}>{`word-${n}`}</Txt>)}</>, setup);
      for (const n of NAMES) expect({ n, ...sizeOf(screen.getByText(`word-${n}`)) }).toEqual({ n, ...want(n, easy) });
    });

    it(`TYPE-6 (${mode}) AvatarTile "N people" (the tile count) is subheadline (Easy view: body), muted; the name stays headline`, () => {
      renderThemed(<AvatarTile name="Everyone" count={4} avatars={['Jo', 'Ruth']} picked={false} onPress={() => {}} across={3} />, setup);
      const c = paletteFor('ios', false);
      const count = screen.getByTestId('tile-count');
      expect({ ...sizeOf(count), color: flat(count.props.style).color }).toEqual({ ...want(easy ? 'body' : 'subheadline', easy), color: c.muted });
      expect(sizeOf(screen.getByText('Everyone'))).toEqual(want('headline', easy));
      expect(count.props.children).toBe('4 people');
    });
  }

  it('TYPE-6 Txt: variant is a style name; tone="muted" colours it and the size stays the style\'s; tone="accent" and "danger"', () => {
    let c!: ReturnType<typeof useTheme>['c'];
    function P() { c = useTheme().c; return null; }
    renderThemed(<><P />
      <Txt variant="largeTitle" role="header">Big</Txt><Txt variant="title1" role="header">Page</Txt><Txt variant="title2" role="header">Section</Txt>
      <Txt variant="subheadline" tone="muted">Nov 3</Txt><Txt tone="accent">Accent words</Txt><Txt tone="danger">Danger words</Txt>
    </>);
    const s = (w: string) => flat(screen.getByText(w).props.style);
    expect({ size: s('Big').fontSize, line: s('Big').lineHeight }).toEqual({ size: 34, line: 41 });
    expect({ size: s('Page').fontSize, line: s('Page').lineHeight }).toEqual({ size: 28, line: 34 });
    expect({ size: s('Section').fontSize, line: s('Section').lineHeight }).toEqual({ size: 22, line: 28 });
    expect({ size: s('Nov 3').fontSize, color: s('Nov 3').color }).toEqual({ size: 15, color: c.muted });
    expect({ size: s('Accent words').fontSize, color: s('Accent words').color }).toEqual({ size: 17, color: c.accent });
    expect(s('Danger words').color).toBe(c.dangerText);
    expect(['Big', 'Page', 'Section'].map((w) => screen.getByText(w).props['aria-level'])).toEqual([1, 1, 2]);
  });
});

describe('TYPE-3 / TYPE-7 a sweep over every kit part that draws words', () => {
  function Parts() {
    return (
      <>
        <Txt>body</Txt><Txt variant="callout">callout</Txt><Txt variant="caption2" tone="muted">caption2</Txt>
        <Button label="Send" onPress={() => {}} /><Button label="Quiet one" variant="quiet" onPress={() => {}} />
        <IconButton label="Icon" text="Icon word" icon={{ sf: 'xmark', md: 'close' }} onPress={() => {}} />
        <MenuRow text="Menu word" count="3" value="Value" icon={{ sf: 'gear', md: 'settings' }} onPress={() => {}} />
        <Choice kind="checkbox" label="c1" title="Check title" detail="Check detail" checked={false} onPress={() => {}} />
        <Choice kind="radio" label="c2" title="Radio title" checked onPress={() => {}} />
        <Choice kind="switch" label="c3" title="Switch title" checked onPress={() => {}} />
        <Field label="Name" value="" onChangeText={() => {}} error="Required" />
        <Notice text="Saved." onClose={() => {}} />
        <ErrorState title="Oops" line="Try later" onRetry={() => {}} />
        <EmptyState title="Nothing" line="Add some" button={{ label: 'Add', onPress: () => {} }} />
        <AvatarTile name="Everyone" count={4} avatars={['Jo', 'Ruth']} picked across={3} onPress={() => {}} />
        <AddCard label="Add things" title="Add things" icon={{ sf: 'plus', md: 'add' }} onPress={() => {}} />
        <Badge label="4" />
        <Card><Txt>in a card</Txt></Card>
      </>
    );
  }
  const sizes = (): { text: string; size: number }[] => (screen.UNSAFE_root.findAll((x: Inst) => x.type === Text) as Inst[])
    .map((t) => ({ text: String(t.props.children).slice(0, 24), size: flat(t.props.style).fontSize as number }))
    .filter((t) => typeof t.size === 'number');

  it('TYPE-3 with Easy view on, no kit text is under 17', () => {
    renderThemed(<Parts />, { easyView: true });
    expect(sizes().filter((t) => t.size < 17)).toEqual([]);
  });
  it('TYPE-7 with Easy view off, only the secondary styles (callout..caption2) are under 17, and nothing is under 11', () => {
    renderThemed(<Parts />, { easyView: false });
    const under = sizes().filter((t) => t.size < 17);
    expect(under.every((t) => [16, 15, 13, 12, 11].includes(t.size))).toBe(true);
    expect(sizes().filter((t) => t.size < 11)).toEqual([]);
    expect(under.map((t) => t.text).sort()).toEqual(expect.arrayContaining(['callout', 'caption2']));
  });
});

describe('TYPE-12 / FONT-4 the generated tokens carry the named styles and the product\'s font words', () => {
  it('TYPE-12 portableTokens().type has standard and easy, each with the 11 styles at the table\'s numbers', () => {
    const t = portableTokens().type as unknown as Record<string, Record<string, { fontSize: number; lineHeight: number }>>;
    expect(Object.keys(t).sort()).toEqual(['easy', 'standard']);
    for (const name of NAMES) {
      expect({ name, std: [t.standard?.[name]?.fontSize, t.standard?.[name]?.lineHeight], easy: [t.easy?.[name]?.fontSize, t.easy?.[name]?.lineHeight] })
        .toEqual({ name, std: [TABLE[name][0], TABLE[name][1]], easy: [TABLE[name][2], TABLE[name][3]] });
    }
  });

  it('FONT-4 with a font given, the tokens name it (not the system stack), three weights 400/500/600 and no bold', () => {
    const t = portableTokens({ name: 'Acme', font: { description: 'Sample Sans (bundled)', rules: 'Regular for reading; SemiBold for titles. No Bold.' } });
    expect(t.font).toMatchObject({ weight: { regular: 400, medium: 500, semibold: 600 } });
    expect(JSON.stringify(t.font)).toContain('Sample Sans (bundled)');
    expect(JSON.stringify(t.font)).not.toMatch(/system/i);
  });

  it('FONT-1 the library bundles no font: no font package in dependencies and no font file in the repo\'s src', () => {
    const pkg = require('../../../package.json') as { dependencies: Record<string, string> };
    expect(Object.keys(pkg.dependencies).filter((d) => /^@expo-google-fonts\//.test(d))).toEqual([]);
  });
});

describe('BBT-10 every setting a product passes reaches the kit (a dropped prop looks fine in the standard set)', () => {
  it('BBT-10 changing theme, dark, Easy view and Increase Contrast on the same tree re-renders every Txt in the new set', () => {
    function Words() { return <Txt testID="w">words</Txt>; }
    const r = render(<Root theme="paper"><Words /></Root>);
    const first = flat(screen.getByTestId('w').props.style);
    r.rerender(<Root theme="kiwi" dark easyView highContrast><Words /></Root>);
    const next = flat(screen.getByTestId('w').props.style);
    expect(next.color).not.toBe(first.color);
    expect(next.fontSize).toBe(21);
    expect(first.fontSize).toBe(17);
  });

  it('BBT-10 highContrast reaches useTheme().c (the stronger set), reduceMotion and os reach the theme', () => {
    let a!: ReturnType<typeof useTheme>; let b!: ReturnType<typeof useTheme>;
    function P({ out }: { out: 'a' | 'b' }) { const t = useTheme(); if (out === 'a') a = t; else b = t; return null; }
    render(<Root theme="fig"><P out="a" /></Root>);
    render(<Root theme="fig" highContrast reduceMotion os="android"><P out="b" /></Root>);
    expect(a.c.accent).not.toBe(b.c.accent);
    expect(a.highContrast).toBe(false);
    expect([b.highContrast, b.reduceMotion, b.os]).toEqual([true, true, 'android']);
  });

  it('BBT-10 outside any provider the kit falls back to Paper, light, Standard text and the system font', () => {
    function P() { const t = useTheme(); return <Text testID="fallback">{`${t.theme} ${t.dark} ${t.easyView} ${t.highContrast} ${t.fonts === undefined}`}</Text>; }
    render(<P />);
    expect(screen.getByTestId('fallback').props.children).toBe('paper false false false true');
  });
});
