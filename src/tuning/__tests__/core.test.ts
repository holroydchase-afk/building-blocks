// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-1..TK-6 tuning kit core (written first, red, by qa-tdd 2026-12-11). Contract: docs/product/SPEC-TUNING-KIT.md, src/tuning/index.ts.
import { contrast } from '../../native/tokens';
import { applyValues, checkReadability, createTuning, describeTuning, exportValues, normalizeHex, READABILITY_RULES } from '../index';

const spec = {
  knobs: [
    { id: 'layout', label: 'Layout', kind: 'option', options: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }, { key: 'c', label: 'C' }], default: 'a' },
    { id: 'air', label: 'Air', kind: 'number', min: 0, max: 1, step: 0.1, default: 0.5 },
    { id: 'radius', label: 'Corner radius', kind: 'number', min: 0, max: 24, step: 2, default: 8, unit: 'px' },
    { id: 'dense', label: 'Dense rows', kind: 'toggle', default: false },
    { id: 'brand', label: 'Brand colour', kind: 'color', default: '#aabbcc' },
    { id: 'look', label: 'Look', kind: 'appearance', default: 'system' },
    { id: 'viewer', label: 'Who is looking', kind: 'viewer', options: [{ key: 'me', label: 'Me' }, { key: 'elder', label: 'Elder' }], default: 'me', easyView: false },
  ],
} as never;

const knob = (k: Record<string, unknown>) => ({ knobs: [k] }) as never;

describe('TK-1 normalizeHex', () => {
  it.each([
    ['#abc', '#AABBCC'], ['abc', '#AABBCC'], ['#aabbcc', '#AABBCC'], ['AABBCC', '#AABBCC'],
    ['  #AbC  ', '#AABBCC'], ['\t1e1b17\n', '#1E1B17'], ['#000', '#000000'], ['#FFF', '#FFFFFF'],
  ])('TK-1.1 %j becomes %j', (input, out) => {
    expect(normalizeHex(input)).toBe(out);
  });
  it.each([[''], ['   '], ['#'], ['#abcd'], ['#ggg'], ['red'], ['#aabbccd'], ['##abc'], ['#ab'], ['#12 345'], ['rgb(0,0,0)']])(
    'TK-1.2 %j is null', (input) => {
      expect(normalizeHex(input)).toBeNull();
    });
  it('TK-1.3 non-string input is null and never throws', () => {
    for (const v of [undefined, null, 5, {}, []]) expect(normalizeHex(v as never)).toBeNull();
  });
});

describe('TK-2 checkReadability', () => {
  it('TK-2.1 black on white is 21 and passes any need', () => {
    expect(checkReadability('#000000', '#FFFFFF', 7)).toEqual({ ratio: 21, need: 7, pass: true });
  });
  it('TK-2.2 ratio matches BB contrast, rounded to 2 places', () => {
    const r = checkReadability('#777777', '#FFFFFF', 4.5);
    expect(r.ratio).toBe(Math.round(contrast('#777777', '#FFFFFF') * 100) / 100);
    expect(r.need).toBe(4.5);
  });
  it('TK-2.3 pass uses the exact ratio, not the rounded one', () => {
    // #777777 on white is about 4.478: rounds to 4.48, still below 4.5.
    const r = checkReadability('#777777', '#FFFFFF', 4.5);
    expect(r.pass).toBe(false);
    // A need between the exact ratio and a rounded-up value must not pass.
    const exact = contrast('#777777', '#FFFFFF');
    const rounded = Math.round(exact * 100) / 100;
    if (rounded > exact) expect(checkReadability('#777777', '#FFFFFF', rounded).pass).toBe(false);
  });
  it('TK-2.4 accepts short and unprefixed hex in either slot', () => {
    expect(checkReadability('000', 'fff', 7).pass).toBe(true);
    expect(checkReadability('#FFF', '#000', 7).ratio).toBe(21);
  });
  it('TK-2.5 identical colours give 1 and fail', () => {
    expect(checkReadability('#123456', '#123456', 3)).toEqual({ ratio: 1, need: 3, pass: false });
  });
  it.each([['red', '#FFFFFF'], ['#000000', ''], ['#abcd', '#fff'], ['', '']])('TK-2.6 invalid hex %j / %j gives pass false, ratio 0', (fg, bg) => {
    expect(checkReadability(fg, bg, 3)).toEqual({ ratio: 0, need: 3, pass: false });
  });
  it('TK-2.7 READABILITY_RULES lists ink 7, accent 4.5, edge 3', () => {
    const rules = READABILITY_RULES as unknown as Array<Record<string, unknown>>;
    const byId = Object.fromEntries(rules.map((r) => [String(r.id), r.need]));
    expect(byId).toEqual({ ink: 7, accent: 4.5, edge: 3 });
    expect(rules).toHaveLength(3);
  });
});

describe('TK-3 createTuning validation', () => {
  it('TK-3.1 a valid spec of every kind creates and starts at defaults', () => {
    const t = createTuning(spec);
    expect(t.get()).toEqual({ layout: 'a', air: 0.5, radius: 8, dense: false, brand: '#AABBCC', look: 'system', viewer: 'me' });
    expect(t.isDefault()).toBe(true);
  });
  it('TK-3.2 duplicate ids throw', () => {
    const k = { id: 'x', label: 'X', kind: 'toggle', default: false };
    expect(() => createTuning({ knobs: [k, { ...k }] } as never)).toThrow();
  });
  it.each([['Bad'], ['has space'], ['snake_case'], ['-lead'], ['trail-'], ['dou--ble'], [''], ['a.b']])('TK-3.3 non-kebab id %j throws', (id) => {
    expect(() => createTuning(knob({ id, label: 'X', kind: 'toggle', default: false }))).toThrow();
  });
  it.each([['a'], ['air-gap'], ['t2'], ['a-1-b']])('TK-3.4 kebab id %j is accepted', (id) => {
    expect(() => createTuning(knob({ id, label: 'X', kind: 'toggle', default: false }))).not.toThrow();
  });
  it('TK-3.5 empty options throw (option and viewer)', () => {
    expect(() => createTuning(knob({ id: 'o', label: 'O', kind: 'option', options: [], default: 'a' }))).toThrow();
    expect(() => createTuning(knob({ id: 'v', label: 'V', kind: 'viewer', options: [], default: 'a', easyView: false }))).toThrow();
  });
  it('TK-3.6 default not in options throws', () => {
    expect(() => createTuning(knob({ id: 'o', label: 'O', kind: 'option', options: [{ key: 'a', label: 'A' }], default: 'z' }))).toThrow();
  });
  it.each([[1, 1], [5, 1], [0, -3]])('TK-3.7 number min %d max %d throws (min >= max)', (min, max) => {
    expect(() => createTuning(knob({ id: 'n', label: 'N', kind: 'number', min, max, step: 1, default: min }))).toThrow();
  });
  it.each([[0], [-1], [Number.NaN]])('TK-3.8 number step %d throws', (step) => {
    expect(() => createTuning(knob({ id: 'n', label: 'N', kind: 'number', min: 0, max: 10, step, default: 5 }))).toThrow();
  });
  it.each([[-1], [11], [Number.NaN]])('TK-3.9 number default %d outside range throws', (d) => {
    expect(() => createTuning(knob({ id: 'n', label: 'N', kind: 'number', min: 0, max: 10, step: 1, default: d }))).toThrow();
  });
  it('TK-3.10 number defaults at the exact bounds are accepted', () => {
    expect(() => createTuning(knob({ id: 'n', label: 'N', kind: 'number', min: 0, max: 10, step: 1, default: 0 }))).not.toThrow();
    expect(() => createTuning(knob({ id: 'n', label: 'N', kind: 'number', min: 0, max: 10, step: 1, default: 10 }))).not.toThrow();
  });
  it('TK-3.11 invalid colour default, bad appearance default and non-boolean toggle default throw', () => {
    expect(() => createTuning(knob({ id: 'c', label: 'C', kind: 'color', default: 'red' }))).toThrow();
    expect(() => createTuning(knob({ id: 'a', label: 'A', kind: 'appearance', default: 'sepia' }))).toThrow();
    expect(() => createTuning(knob({ id: 't', label: 'T', kind: 'toggle', default: 'yes' }))).toThrow();
  });
  it('TK-3.12 unknown kind and an empty knob list', () => {
    expect(() => createTuning(knob({ id: 'q', label: 'Q', kind: 'banana', default: 1 }))).toThrow();
    expect(() => createTuning({ knobs: [] } as never)).not.toThrow();
  });
});

describe('TK-4 store', () => {
  it('TK-4.1 set applies a valid value and returns true', () => {
    const t = createTuning(spec);
    expect(t.set('layout', 'b')).toBe(true);
    expect(t.set('dense', true)).toBe(true);
    expect(t.set('look', 'dark')).toBe(true);
    expect(t.get().layout).toBe('b');
    expect(t.get().dense).toBe(true);
    expect(t.get().look).toBe('dark');
    expect(t.isDefault()).toBe(false);
  });
  it('TK-4.2 numbers clamp at both ends', () => {
    const t = createTuning(spec);
    expect(t.set('radius', 100)).toBe(true);
    expect(t.get().radius).toBe(24);
    expect(t.set('radius', -50)).toBe(true);
    expect(t.get().radius).toBe(0);
  });
  it('TK-4.3 numbers snap to the step grid from min', () => {
    const t = createTuning(knob({ id: 'n', label: 'N', kind: 'number', min: 1, max: 10, step: 3, default: 1 }));
    t.set('n', 3); // grid: 1, 4, 7, 10
    expect(t.get().n).toBe(4);
    t.set('n', 2);
    expect(t.get().n).toBe(1);
    t.set('n', 8.6);
    expect(t.get().n).toBe(10);
  });
  it('TK-4.4 float noise is removed (0.1 steps give 0.3, not 0.30000000000000004)', () => {
    const t = createTuning(spec);
    t.set('air', 0.1 + 0.2);
    expect(t.get().air).toBe(0.3);
    t.set('air', 0.7000000000000001);
    expect(t.get().air).toBe(0.7);
    t.set('air', 0.99);
    expect(t.get().air).toBe(1);
  });
  it('TK-4.5 wrong types, unknown ids, unknown option keys and invalid hex are refused with no change and no throw', () => {
    const t = createTuning(spec);
    const before = { ...t.get() };
    const calls: Array<[string, unknown]> = [
      ['air', 'high'], ['air', Number.NaN], ['air', Infinity], ['air', null], ['dense', 1], ['dense', 'true'],
      ['layout', 'zzz'], ['layout', 2], ['look', 'sepia'], ['viewer', 'nobody'], ['brand', 'red'], ['brand', '#12'], ['brand', 5],
      ['nope', 1], ['', 1], ['__proto__', 1], ['constructor', 1],
    ];
    for (const [id, v] of calls) expect(t.set(id, v as never)).toBe(false);
    expect(t.get()).toEqual(before);
  });
  it('TK-4.6 colours are stored normalized', () => {
    const t = createTuning(spec);
    expect(t.set('brand', ' #f0c ')).toBe(true);
    expect(t.get().brand).toBe('#FF00CC');
  });
  it('TK-4.7 reset(id) returns one knob to its default, reset() returns all', () => {
    const t = createTuning(spec);
    t.set('air', 0.9); t.set('layout', 'c'); t.set('dense', true);
    t.reset('air');
    expect(t.get().air).toBe(0.5);
    expect(t.get().layout).toBe('c');
    t.reset();
    expect(t.get()).toEqual(createTuning(spec).get());
    expect(t.isDefault()).toBe(true);
  });
  it('TK-4.8 reset of an unknown id does not throw or change anything', () => {
    const t = createTuning(spec);
    t.set('air', 0.9);
    expect(() => t.reset('nope')).not.toThrow();
    expect(t.get().air).toBe(0.9);
  });
  it('TK-4.9 subscribe fires once per real change with the new values', () => {
    const t = createTuning(spec);
    const fn = jest.fn();
    t.subscribe(fn);
    t.set('layout', 'b');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn.mock.calls[0]?.[0]).toEqual(expect.objectContaining({ layout: 'b' }));
  });
  it('TK-4.10 subscribe stays quiet for a refused set and for a set to the same value', () => {
    const t = createTuning(spec);
    const fn = jest.fn();
    t.subscribe(fn);
    t.set('layout', 'zzz');
    t.set('air', 'high' as never);
    t.set('layout', 'a'); // already a
    t.set('air', 0.5); // already 0.5
    t.set('brand', '#abc'); // same colour once normalized: #AABBCC
    t.set('radius', 8.4); // snaps to the current 8
    t.set('air', 0.5000000001); // snaps to the same 0.5
    t.reset('layout'); // already default
    expect(fn).not.toHaveBeenCalled();
  });
  it('TK-4.11 reset only notifies when something changed', () => {
    const t = createTuning(spec);
    const fn = jest.fn();
    t.subscribe(fn);
    t.reset();
    expect(fn).not.toHaveBeenCalled();
    t.set('dense', true);
    fn.mockClear();
    t.reset();
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('TK-4.12 unsubscribe stops callbacks and is safe to call twice', () => {
    const t = createTuning(spec);
    const fn = jest.fn();
    const off = t.subscribe(fn);
    off();
    off();
    t.set('layout', 'c');
    expect(fn).not.toHaveBeenCalled();
  });
  it('TK-4.13 get returns a snapshot: mutating it does not change the store', () => {
    const t = createTuning(spec);
    const snap = t.get() as Record<string, unknown>;
    snap.layout = 'c';
    expect(t.get().layout).toBe('a');
  });
  it('TK-4.14 two stores from one spec are independent', () => {
    const a = createTuning(spec);
    const b = createTuning(spec);
    a.set('layout', 'c');
    expect(b.get().layout).toBe('a');
  });
  it('TK-4.15 setting back to the default makes isDefault true again', () => {
    const t = createTuning(spec);
    t.set('dense', true);
    expect(t.isDefault()).toBe(false);
    t.set('dense', false);
    expect(t.isDefault()).toBe(true);
  });
});

describe('TK-5 exportValues', () => {
  const values = () => {
    const t = createTuning(spec);
    t.set('layout', 'c'); t.set('air', 0.3); t.set('radius', 12); t.set('dense', true); t.set('brand', '#0a1b2c'); t.set('look', 'dark'); t.set('viewer', 'elder');
    return t.get();
  };
  it('TK-5.1 json holds only { id: value } in knob order, 2-space indent', () => {
    const out = exportValues(spec, values(), 'json');
    expect(out).toBe(JSON.stringify({ layout: 'c', air: 0.3, radius: 12, dense: true, brand: '#0A1B2C', look: 'dark', viewer: 'elder' }, null, 2));
    expect(Object.keys(JSON.parse(out))).toEqual(['layout', 'air', 'radius', 'dense', 'brand', 'look', 'viewer']);
  });
  it('TK-5.2 json order follows the spec, not the order of the values object', () => {
    const v = values();
    const shuffled = Object.fromEntries(Object.entries(v).reverse());
    expect(exportValues(spec, shuffled as never, 'json')).toBe(exportValues(spec, v, 'json'));
  });
  it('TK-5.3 css is :root with --id: value, units on numbers, toggles 1/0, colours uppercase', () => {
    const css = exportValues(spec, values(), 'css');
    expect(css.startsWith(':root {')).toBe(true);
    expect(css.trimEnd().endsWith('}')).toBe(true);
    expect(css).toContain('--air: 0.3;');
    expect(css).toContain('--radius: 12px;');
    expect(css).toContain('--dense: 1;');
    expect(css).toContain('--brand: #0A1B2C;');
    expect(css).toContain('--layout: c;');
    const off = exportValues(spec, { ...values(), dense: false }, 'css');
    expect(off).toContain('--dense: 0;');
  });
  it('TK-5.4 tokens is JSON of { id: { value, type } }', () => {
    const tok = JSON.parse(exportValues(spec, values(), 'tokens'));
    expect(Object.keys(tok)).toEqual(['layout', 'air', 'radius', 'dense', 'brand', 'look', 'viewer']);
    expect(tok.air.value).toBe(0.3);
    expect(tok.brand.value).toBe('#0A1B2C');
    for (const k of Object.keys(tok)) expect(typeof tok[k].type).toBe('string');
  });
  it('TK-5.5 same input gives byte-identical output in every format', () => {
    for (const f of ['json', 'css', 'tokens'] as const) expect(exportValues(spec, values(), f)).toBe(exportValues(spec, values(), f));
  });
  it('TK-5.6 no labels or free text from the spec appear in json or css', () => {
    for (const f of ['json', 'css'] as const) {
      const out = exportValues(spec, values(), f);
      for (const label of ['Layout', 'Corner radius', 'Brand colour', 'Who is looking', 'Dense rows', 'Elder']) expect(out).not.toContain(label);
    }
  });
  it('TK-5.7 default values export too (nothing omitted)', () => {
    const out = JSON.parse(exportValues(spec, createTuning(spec).get(), 'json'));
    expect(Object.keys(out)).toHaveLength(7);
  });
});

describe('TK-6 describeTuning and applyValues', () => {
  it('TK-6.1 describeTuning is plain JSON with ids, kinds, ranges, defaults and labels', () => {
    const d = describeTuning(spec);
    expect(JSON.parse(JSON.stringify(d))).toEqual(d);
    const text = JSON.stringify(d);
    for (const s of ['layout', 'air', 'radius', 'Corner radius', 'number', 'option', 'toggle', 'color', 'appearance', 'viewer', '"px"']) expect(text).toContain(s);
    expect(text).toContain('24');
    expect(text).toContain('#AABBCC');
  });
  it('TK-6.2 describeTuning lists every knob once, in order', () => {
    const text = JSON.stringify(describeTuning(spec));
    const order = ['layout', 'air', 'radius', 'dense', 'brand', 'look', 'viewer'].map((id) => text.indexOf(`"${id}"`));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('TK-6.3 applyValues sets many values from an exported json and returns no refusals', () => {
    const src = createTuning(spec);
    src.set('layout', 'b'); src.set('air', 0.8); src.set('dense', true); src.set('brand', '#112233');
    const json = exportValues(spec, src.get(), 'json');
    const dst = createTuning(spec);
    expect(applyValues(dst, json)).toEqual([]);
    expect(dst.get()).toEqual(src.get());
  });
  it('TK-6.4 applyValues returns the ids it refused and still applies the rest', () => {
    const t = createTuning(spec);
    const refused = applyValues(t, JSON.stringify({ layout: 'b', air: 'high', ghost: 1, brand: 'red', dense: true }));
    expect([...refused].sort()).toEqual(['air', 'brand', 'ghost']);
    expect(t.get().layout).toBe('b');
    expect(t.get().dense).toBe(true);
    expect(t.get().air).toBe(0.5);
  });
  it('TK-6.5 applyValues on malformed or non-object json refuses without throwing', () => {
    const t = createTuning(spec);
    for (const bad of ['', '{', 'null', '[]', '5', '"x"']) expect(() => applyValues(t, bad)).not.toThrow();
    expect(t.isDefault()).toBe(true);
  });
  it('TK-6.6 applyValues with an empty object changes nothing and notifies nobody', () => {
    const t = createTuning(spec);
    const fn = jest.fn();
    t.subscribe(fn);
    expect(applyValues(t, '{}')).toEqual([]);
    expect(fn).not.toHaveBeenCalled();
  });
});
