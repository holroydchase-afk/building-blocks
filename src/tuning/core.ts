// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Tuning kit core (TK-1..TK-6): a spec of knobs, a store that holds the chosen values, and exports. Pure data in, data out: no React, no I/O.
import { contrast } from '../native/tokens';

export type TuningValue = string | number | boolean;
export interface TuningOption { key: string; label: string }
interface KnobBase { id: string; label: string }
export type OptionKnob = KnobBase & { kind: 'option'; options: readonly TuningOption[]; default: string };
export type NumberKnob = KnobBase & { kind: 'number'; min: number; max: number; step: number; default: number; unit?: string };
export type ToggleKnob = KnobBase & { kind: 'toggle'; default: boolean };
export type ColorKnob = KnobBase & { kind: 'color'; default: string };
export type AppearanceKnob = KnobBase & { kind: 'appearance'; default: 'light' | 'dark' | 'system' };
export type ViewerKnob = KnobBase & { kind: 'viewer'; options: readonly TuningOption[]; default: string; easyView: boolean };
export type Knob = OptionKnob | NumberKnob | ToggleKnob | ColorKnob | AppearanceKnob | ViewerKnob;
export interface TuningSpec { knobs: readonly Knob[] }
export type TuningValues = Record<string, TuningValue>;
export type ExportFormat = 'json' | 'css' | 'tokens';

export interface Tuning {
  get(): TuningValues;
  set(id: string, value: TuningValue): boolean;
  reset(id?: string): void;
  subscribe(fn: (values: TuningValues) => void): () => void;
  isDefault(): boolean;
}

/** The BB readability rules: ink on page 7, accent text 4.5, edges 3. */
export const READABILITY_RULES = [
  { id: 'ink', need: 7 },
  { id: 'accent', need: 4.5 },
  { id: 'edge', need: 3 },
] as const;

const APPEARANCES: readonly string[] = ['light', 'dark', 'system'];
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** `#abc`, `abc`, `#aabbcc` in any case with spaces around become `#AABBCC`; anything else is null. */
export function normalizeHex(text: string): string | null {
  if (typeof text !== 'string') return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim());
  if (!m) return null;
  let h = m[1]!.toUpperCase();
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return `#${h}`;
}

/** Contrast of two hex colours against a need. `ratio` is rounded for display; `pass` uses the exact ratio. */
export function checkReadability(fg: string, bg: string, need: number): { ratio: number; need: number; pass: boolean } {
  const a = normalizeHex(fg);
  const b = normalizeHex(bg);
  if (!a || !b) return { ratio: 0, need, pass: false };
  const exact = contrast(a, b);
  return { ratio: Math.round(exact * 100) / 100, need, pass: exact >= need };
}

const clean = (n: number): number => parseFloat(n.toFixed(10));

function snap(k: NumberKnob, v: number): number {
  const c = Math.min(k.max, Math.max(k.min, v));
  let n = k.min + Math.round((c - k.min) / k.step) * k.step;
  if (n > k.max) n -= k.step;
  return clean(Math.min(k.max, Math.max(k.min, n)));
}

function fail(id: string, why: string): never {
  throw new Error(`tuning knob "${id}": ${why}`);
}

function validate(spec: TuningSpec): Knob[] {
  const seen = new Set<string>();
  const out: Knob[] = [];
  for (const raw of spec.knobs) {
    const k = raw as Knob;
    const id = String(k.id);
    if (!KEBAB.test(id)) fail(id, 'id must be kebab-case');
    if (seen.has(id)) fail(id, 'duplicate id');
    seen.add(id);
    switch (k.kind) {
      case 'option':
      case 'viewer':
        if (!k.options.length) fail(id, 'options must not be empty');
        if (!k.options.some((o) => o.key === k.default)) fail(id, 'default is not in options');
        break;
      case 'number':
        if (!(k.min < k.max)) fail(id, 'min must be below max');
        if (!(k.step > 0)) fail(id, 'step must be above 0');
        if (!(k.default >= k.min && k.default <= k.max)) fail(id, 'default is outside the range');
        break;
      case 'toggle':
        if (typeof k.default !== 'boolean') fail(id, 'default must be true or false');
        break;
      case 'color': {
        const h = normalizeHex(k.default);
        if (!h) fail(id, 'default is not a hex colour');
        out.push({ ...k, default: h });
        continue;
      }
      case 'appearance':
        if (!APPEARANCES.includes(k.default)) fail(id, 'default must be light, dark or system');
        break;
      default:
        fail(id, 'unknown kind');
    }
    out.push(k);
  }
  return out;
}

/** Coerce a candidate value for one knob, or undefined when it must be refused. */
function accept(k: Knob, v: unknown): TuningValue | undefined {
  switch (k.kind) {
    case 'option':
    case 'viewer':
      return typeof v === 'string' && k.options.some((o) => o.key === v) ? v : undefined;
    case 'number':
      return typeof v === 'number' && Number.isFinite(v) ? snap(k, v) : undefined;
    case 'toggle':
      return typeof v === 'boolean' ? v : undefined;
    case 'color':
      return typeof v === 'string' ? (normalizeHex(v) ?? undefined) : undefined;
    case 'appearance':
      return typeof v === 'string' && APPEARANCES.includes(v) ? v : undefined;
  }
}

export function createTuning(spec: TuningSpec): Tuning {
  const knobs = validate(spec);
  const byId = new Map(knobs.map((k) => [k.id, k] as const));
  const defaults = (): TuningValues => Object.fromEntries(knobs.map((k) => [k.id, k.default]));
  let values = defaults();
  const subs = new Set<(v: TuningValues) => void>();
  const notify = () => {
    for (const fn of [...subs]) fn({ ...values });
  };
  return {
    get: () => ({ ...values }),
    set(id, value) {
      const k = byId.get(id);
      if (!k) return false;
      const v = accept(k, value);
      if (v === undefined) return false;
      if (values[id] !== v) {
        values = { ...values, [id]: v };
        notify();
      }
      return true;
    },
    reset(id) {
      const base = defaults();
      let next = base;
      if (id !== undefined) {
        if (!byId.has(id)) return;
        next = { ...values, [id]: base[id]! };
      }
      if (knobs.some((k) => next[k.id] !== values[k.id])) {
        values = next;
        notify();
      }
    },
    subscribe(fn) {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    isDefault: () => knobs.every((k) => values[k.id] === k.default),
  };
}

const ordered = (spec: TuningSpec, values: TuningValues): Array<[Knob, TuningValue]> =>
  (spec.knobs as readonly Knob[]).filter((k) => has(values, k.id)).map((k) => [k, values[k.id]!]);

/** Export only the chosen values: `json` { id: value }, `css` :root custom properties, `tokens` { id: { value, type } }. */
export function exportValues(spec: TuningSpec, values: TuningValues, format: ExportFormat): string {
  const rows = ordered(spec, values).map(([k, raw]) => [k, k.kind === 'color' && typeof raw === 'string' ? (normalizeHex(raw) ?? raw) : raw] as const);
  if (format === 'json') return JSON.stringify(Object.fromEntries(rows.map(([k, v]) => [k.id, v])), null, 2);
  if (format === 'tokens') return JSON.stringify(Object.fromEntries(rows.map(([k, v]) => [k.id, { value: v, type: k.kind }])), null, 2);
  const lines = rows.map(([k, v]) => {
    const text = typeof v === 'boolean' ? (v ? '1' : '0') : k.kind === 'number' && k.unit ? `${v}${k.unit}` : String(v);
    return `  --${k.id}: ${text};`;
  });
  return `:root {\n${lines.join('\n')}\n}\n`;
}

/** Plain JSON an agent can read: every knob with its id, kind, range or options, default and label. */
export function describeTuning(spec: TuningSpec): { knobs: Array<Record<string, unknown>> } {
  const knobs = validate(spec).map((k) => {
    const d: Record<string, unknown> = { id: k.id, label: k.label, kind: k.kind, default: k.default };
    if (k.kind === 'number') Object.assign(d, { min: k.min, max: k.max, step: k.step, ...(k.unit ? { unit: k.unit } : {}) });
    if (k.kind === 'option' || k.kind === 'viewer') d.options = k.options.map((o) => ({ key: o.key, label: o.label }));
    if (k.kind === 'viewer') d.easyView = k.easyView;
    if (k.kind === 'appearance') d.options = [...APPEARANCES];
    return d;
  });
  return { knobs };
}

/** Set many values from an exported `json`. Returns the ids it refused; the rest are applied. Malformed input changes nothing. */
export function applyValues(store: Pick<Tuning, 'set'>, json: string): string[] {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return [];
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return [];
  const refused: string[] = [];
  for (const [id, v] of Object.entries(data)) if (!store.set(id, v as TuningValue)) refused.push(id);
  return refused;
}
