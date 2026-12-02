// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The built-in kinds: ChoiceButtons, InfoCard, SimpleForm, StepList. Hand-written validators, no dependency. Only known
// fields are copied into the validated value; keys that could carry code or markup reject the whole payload.
import React, { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Card, Choice, Field, RADIUS, SPACE, Stack, Txt, useTheme } from '../native';
import type { ChatComponentContext, ComponentRegistry, Validation } from './types';

const FORBIDDEN = new Set(['render', 'html', 'onPress', '__proto__', 'constructor', 'prototype', 'dangerouslySetInnerHTML']);
function clean(v: unknown, depth = 0): boolean {
  if (depth > 6) return false;
  if (Array.isArray(v)) return v.every((x) => clean(x, depth + 1));
  if (v !== null && typeof v === 'object') return Object.keys(v).every((k) => !FORBIDDEN.has(k) && clean((v as Record<string, unknown>)[k], depth + 1));
  return true;
}
const rec = (v: unknown): Record<string, unknown> | undefined => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const str = (v: unknown, min: number, max: number): string | undefined => (typeof v === 'string' && v.trim().length >= min && v.length <= max ? v : undefined);
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error });

// ChoiceButtons
export interface ChoiceButtonsValue { prompt: string; choices: { id: string; label: string; variant?: 'quiet'; primary?: true }[] }
function validateChoices(p: unknown): Validation<ChoiceButtonsValue> {
  const o = rec(p);
  if (!o || !clean(p)) return bad('not a ChoiceButtons payload');
  const prompt = str(o.prompt, 1, 300);
  if (prompt === undefined || !Array.isArray(o.choices) || o.choices.length < 1 || o.choices.length > 6) return bad('needs a prompt and 1 to 6 choices');
  const choices: ChoiceButtonsValue['choices'] = [];
  let havePrimary = false; // only the first choice with primary === true is filled
  for (const c of o.choices as unknown[]) {
    const r = rec(c);
    const id = r && str(r.id, 1, 64);
    const label = r && str(r.label, 1, 40);
    if (!id || !label) return bad('a choice needs an id and a label of 1 to 40 characters');
    const primary = r.primary === true && !havePrimary;
    if (primary) havePrimary = true;
    choices.push({ id, label, ...(r.variant === 'quiet' ? { variant: 'quiet' as const } : {}), ...(primary ? { primary: true as const } : {}) });
  }
  return { ok: true, value: { prompt, choices } };
}
function ChoiceButtons({ value, ctx }: { value: ChoiceButtonsValue; ctx: ChatComponentContext }) {
  const [chosen, setChosen] = useState<number | undefined>(undefined);
  const sent = useRef(false);
  const off = chosen !== undefined || !!ctx.readOnly;
  return (
    <Stack gap="sm">
      <Txt variant="headline">{value.prompt}</Txt>
      {value.choices.map((c, i) => (
        <Button
          key={i}
          label={c.label}
          variant={c.primary ? 'primary' : c.variant === 'quiet' ? 'quiet' : 'tinted'}
          selected={chosen === i}
          disabled={off}
          onPress={() => { if (sent.current || ctx.readOnly) return; sent.current = true; setChosen(i); ctx.send(c.label); }}
        />
      ))}
    </Stack>
  );
}

// InfoCard
type Tone = 'info' | 'warning' | 'success';
export interface InfoCardValue { title: string; body: string; tone: Tone; label?: string }
function validateInfo(p: unknown): Validation<InfoCardValue> {
  const o = rec(p);
  if (!o || !clean(p)) return bad('not an InfoCard payload');
  const title = str(o.title, 1, 80);
  const body = str(o.body, 1, 600);
  if (title === undefined || body === undefined) return bad('needs a title up to 80 and a body up to 600 characters');
  const tone: Tone = o.tone === 'warning' || o.tone === 'success' ? o.tone : 'info';
  const label = typeof o.label === 'string' && o.label.length <= 40 ? o.label : undefined;
  return { ok: true, value: label === undefined ? { title, body, tone } : { title, body, tone, label } };
}
const TONE_WORD: Record<Tone, string> = { info: 'Note', warning: 'Warning', success: 'Done' };
const CARD_EDGE = { borderWidth: 2, borderRadius: RADIUS.medium, borderStyle: 'solid' } as const;
const CARD_HAIRLINE = { ...CARD_EDGE, borderWidth: 1 } as const;
const CARD_DASHED = { ...CARD_EDGE, borderStyle: 'dashed' } as const;
function InfoCard({ value }: { value: InfoCardValue }) {
  const { c } = useTheme();
  // Page colour under the words keeps ink at 7:1 in every theme; the edge and the leading word carry the tone.
  // A warning is never red alone: its word says so and its edge is dashed ink.
  const edge = value.tone === 'success' ? c.safe : value.tone === 'warning' ? c.ink : c.line;
  return (
    <Card style={{ backgroundColor: c.bg, borderColor: edge, ...(value.tone === 'warning' ? CARD_DASHED : value.tone === 'success' ? CARD_EDGE : CARD_HAIRLINE) }}>
      {(value.label ?? TONE_WORD[value.tone]) === '' ? null : <Txt emphasized>{value.label ?? TONE_WORD[value.tone]}</Txt>}
      <Txt variant="headline" role="header">{value.title}</Txt>
      <Txt>{value.body}</Txt>
    </Card>
  );
}

// SimpleForm
export interface FormField { id: string; label: string; type: 'text' | 'choice'; options: string[]; defaultValue?: string; required: boolean }
export interface SimpleFormValue { title: string; submitLabel: string; fields: FormField[] }
function validateForm(p: unknown): Validation<SimpleFormValue> {
  const o = rec(p);
  if (!o || !clean(p)) return bad('not a SimpleForm payload');
  const title = str(o.title, 1, 80);
  const submitLabel = str(o.submitLabel, 1, 40);
  if (title === undefined || submitLabel === undefined || !Array.isArray(o.fields) || o.fields.length < 1 || o.fields.length > 6) return bad('needs a title, a submit label and 1 to 6 fields');
  const fields: FormField[] = [];
  for (const f of o.fields as unknown[]) {
    const r = rec(f);
    const id = r && str(r.id, 1, 40);
    const label = r && str(r.label, 1, 60);
    if (!r || !id || !label || (r.type !== 'text' && r.type !== 'choice')) return bad('a field needs an id, a label and a type of text or choice');
    let options: string[] = [];
    if (r.type === 'choice') {
      if (!Array.isArray(r.options) || r.options.length < 2 || r.options.length > 8) return bad('a choice field needs 2 to 8 options');
      for (const x of r.options as unknown[]) { const s = str(x, 1, 40); if (s === undefined) return bad('an option is 1 to 40 characters'); options.push(s); }
    } else options = [];
    let defaultValue: string | undefined;
    if (r.defaultValue !== undefined) {
      defaultValue = str(r.defaultValue, 1, 200);
      if (defaultValue === undefined || (r.type === 'choice' && !options.includes(defaultValue))) return bad('a defaultValue is 1 to 200 characters and, on a choice field, one of its options');
    }
    if (r.required !== undefined && typeof r.required !== 'boolean') return bad('required is true or false');
    fields.push({ id, label, type: r.type, options, ...(defaultValue === undefined ? {} : { defaultValue }), required: r.required !== false });
  }
  return { ok: true, value: { title, submitLabel, fields } };
}
function SimpleForm({ value, ctx }: { value: SimpleFormValue; ctx: ChatComponentContext }) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => Object.fromEntries(value.fields.flatMap((f) => (f.defaultValue === undefined ? [] : [[f.id, f.defaultValue]]))));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const sent = useRef(false);
  const off = done || !!ctx.readOnly;
  const set = (id: string, v: string) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    setErrors((e) => { if (!(id in e)) return e; const n = { ...e }; delete n[id]; return n; });
  };
  const submit = () => {
    if (sent.current || ctx.readOnly) return;
    const next: Record<string, string> = {};
    for (const f of value.fields) if (f.required && (answers[f.id] ?? '').trim() === '') next[f.id] = f.type === 'text' ? `Please fill in ${f.label}` : `Pick one for ${f.label}`;
    if (Object.keys(next).length > 0) { setErrors(next); return; }
    sent.current = true;
    setDone(true);
    ctx.send(value.fields.map((f) => `${f.label}: ${(answers[f.id] ?? '').trim() || f.defaultValue || ''}`).join('\n'));
  };
  // Field announces its own error. One alert is enough: a choice error is an alert only when no text field has one.
  const textAlert = value.fields.some((f) => f.type === 'text' && errors[f.id]);
  return (
    <Stack gap="md">
      <Txt variant="headline" role="header">{value.title}</Txt>
      {value.fields.map((f) => f.type === 'text' ? (
        <Stack key={f.id} gap="xs">
          <Field label={f.label} value={answers[f.id] ?? ''} editable={!off} maxLength={200} error={errors[f.id]} onChangeText={(t) => set(f.id, t)} />
          {f.required ? <Txt tone="muted">Required</Txt> : null}
        </Stack>
      ) : (
        <Stack key={f.id} gap="xs">
          <Txt variant="headline">{f.label}</Txt>
          {f.required ? <Txt tone="muted">Required</Txt> : null}
          {f.options.map((opt) => (
            <Choice key={opt} kind="radio" label={`${f.label}: ${opt}`} title={opt} checked={answers[f.id] === opt} disabled={off} onPress={() => set(f.id, opt)} />
          ))}
          {errors[f.id] ? <Txt tone="danger" role={textAlert ? undefined : 'alert'}>{errors[f.id]}</Txt> : null}
        </Stack>
      ))}
      <Txt tone="muted">Your answers are sent to the assistant</Txt>
      <Button label={done ? 'Sent' : value.submitLabel} text={done ? 'Sent' : undefined} disabled={off} onPress={submit} />
    </Stack>
  );
}

// StepList
type StepStatus = 'waiting' | 'working' | 'done' | 'stopped' | 'unreadable';
export interface StepListStep { id: string; label: string; status: StepStatus; note?: string }
export interface StepListValue { title: string; steps: StepListStep[]; tone: Tone; footer?: string }
const STATUS_WORD: Record<StepStatus, string> = { waiting: 'Waiting', working: 'Working', done: 'Done', stopped: 'Stopped', unreadable: 'Unreadable' };
const isStatus = (v: unknown): v is StepStatus => typeof v === 'string' && Object.prototype.hasOwnProperty.call(STATUS_WORD, v);
function validateSteps(p: unknown): Validation<StepListValue> {
  const o = rec(p);
  if (!o || !clean(p)) return bad('not a StepList payload');
  const title = str(o.title, 1, 80);
  if (title === undefined || !Array.isArray(o.steps) || o.steps.length < 1 || o.steps.length > 12) return bad('needs a title and 1 to 12 steps');
  const seen = new Set<string>();
  const steps: StepListStep[] = [];
  for (const s of o.steps as unknown[]) {
    const r = rec(s);
    const id = r && str(r.id, 1, 64);
    const label = r && str(r.label, 1, 80);
    if (!r || !id || !label || !isStatus(r.status) || seen.has(id)) return bad('a step needs a unique id, a label of 1 to 80 characters and a known status');
    seen.add(id);
    let note: string | undefined;
    if (r.note !== undefined) {
      if (typeof r.note !== 'string' || r.note.length > 120) return bad('a note is up to 120 characters');
      note = r.note === '' ? undefined : r.note;
    }
    steps.push(note === undefined ? { id, label, status: r.status } : { id, label, status: r.status, note });
  }
  let footer: string | undefined;
  if (o.footer !== undefined) {
    if (typeof o.footer !== 'string' || o.footer.length > 200) return bad('a footer is up to 200 characters');
    footer = o.footer === '' ? undefined : o.footer;
  }
  const tone: Tone = o.tone === 'warning' || o.tone === 'success' ? o.tone : 'info';
  return { ok: true, value: footer === undefined ? { title, steps, tone } : { title, steps, tone, footer } };
}
const MARK = 24;
const RING = { width: MARK - 8, height: MARK - 8, borderRadius: (MARK - 8) / 2, borderWidth: 3 } as const;
const STEP = StyleSheet.create({
  dot: { width: 10, height: 10, borderRadius: 5 },
  mark: { width: MARK, minHeight: MARK, alignItems: 'center', justifyContent: 'center' },
  row: { gap: SPACE.xs },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  label: { flexShrink: 1, flexGrow: 1 },
  word: { flexShrink: 0 },
});
function StepMark({ id, status }: { id: string; status: StepStatus }) {
  const { c, reduceMotion } = useTheme();
  const shape = `steplist-shape-${status}`;
  let inner: React.ReactNode;
  if (status === 'waiting') inner = <View testID={shape} style={[STEP.dot, { backgroundColor: c.muted }]} />;
  else if (status === 'working') inner = reduceMotion ? <View testID={shape} style={{ ...RING, borderColor: c.accent }} /> : <ActivityIndicator testID={shape} color={c.accent} />;
  else if (status === 'done') inner = <Txt testID={shape} emphasized style={{ color: c.safe }}>{'✓'}</Txt>;
  else if (status === 'stopped') inner = <Txt testID={shape} emphasized style={{ color: c.dangerText }}>{'⛔'}</Txt>;
  else inner = <Txt testID={shape} emphasized style={{ color: c.ink }}>?</Txt>;
  return (
    <View testID={`steplist-mark-${id}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={STEP.mark}>
      {inner}
    </View>
  );
}
function StepList({ value }: { value: StepListValue }) {
  const { c } = useTheme();
  const edge = value.tone === 'success' ? c.safe : value.tone === 'warning' ? c.ink : c.line;
  return (
    <Card style={{ backgroundColor: c.bg, borderColor: edge, ...(value.tone === 'warning' ? CARD_DASHED : value.tone === 'success' ? CARD_EDGE : CARD_HAIRLINE) }}>
      <Txt variant="headline" role="header">{value.title}</Txt>
      {value.steps.map((s) => (
        <View key={s.id} testID={`steplist-row-${s.id}`} accessible accessibilityLabel={`${s.label}, ${STATUS_WORD[s.status]}${s.note === undefined ? '' : `, ${s.note}`}`} style={STEP.row}>
          <View style={STEP.line}>
            <StepMark id={s.id} status={s.status} />
            <Txt numberOfLines={1} ellipsizeMode="tail" style={STEP.label}>{s.label}</Txt>
            <Txt emphasized style={STEP.word}>{STATUS_WORD[s.status]}</Txt>
          </View>
          {s.note === undefined ? null : <Txt tone="muted">{s.note}</Txt>}
        </View>
      ))}
      {value.footer === undefined ? null : <Txt tone="muted">{value.footer}</Txt>}
    </Card>
  );
}

/** Adds ChoiceButtons, InfoCard, SimpleForm and StepList. Call it once per registry. */
export function registerBuiltIns(registry: ComponentRegistry): void {
  registry.register<ChoiceButtonsValue>({ kind: 'ChoiceButtons', validate: validateChoices, render: (value, ctx) => <ChoiceButtons value={value} ctx={ctx} />, fallbackText: (p) => { const o = rec(p); return typeof o?.prompt === 'string' ? o.prompt.slice(0, 300) : '(choices not shown)'; } });
  registry.register<InfoCardValue>({ kind: 'InfoCard', validate: validateInfo, render: (value) => <InfoCard value={value} />, fallbackText: (p) => { const o = rec(p); return [o?.title, o?.body].filter((x): x is string => typeof x === 'string').join('. ').slice(0, 700) || '(card not shown)'; } });
  registry.register<SimpleFormValue>({ kind: 'SimpleForm', validate: validateForm, render: (value, ctx) => <SimpleForm value={value} ctx={ctx} />, fallbackText: (p) => { const o = rec(p); return typeof o?.title === 'string' ? o.title.slice(0, 80) : '(form not shown)'; } });
  registry.register<StepListValue>({ kind: 'StepList', validate: validateSteps, render: (value) => <StepList value={value} />, fallbackText: (p) => { const o = rec(p); return typeof o?.title === 'string' && o.title.trim() !== '' ? o.title.slice(0, 80) : '(steps not shown)'; } });
}
