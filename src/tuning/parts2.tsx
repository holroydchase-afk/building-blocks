// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TK-13, TK-14, TK-15, TK-17, TK-18, TK-19 tuning parts (PR C): the colour field, role mapper, viewer switch, reset and export row,
// phone frame and the panel that builds all of them from a spec. Controlled, on the public /native entry plus ./parts and ./core.
import React, { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Field, Stack, Switch, Txt, useTheme } from '../native';
import { checkReadability, exportValues, normalizeHex, type Tuning, type TuningSpec } from './core';
import { AppearanceSwitch, LiveSlider, OptionTabs, useTuning, type AppearanceKey } from './parts';

/** Copy text for the user. Return true when it worked. May be async. */
export type CopyFn = (text: string) => boolean | Promise<boolean>;

/** The caller's copy function, else the web clipboard, else false. Never throws and never touches the network. */
async function copyText(text: string, onCopy?: CopyFn): Promise<boolean> {
  try {
    if (onCopy) return (await onCopy(text)) === true;
    const nav = typeof navigator === 'undefined' ? undefined : navigator;
    if (!nav?.clipboard?.writeText) return false;
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export interface ColorFieldProps {
  /** The field's accessible name and visible label. */
  label: string;
  value: string;
  /** Called once with the normalized `#AABBCC` for each valid edit. Never called for invalid text. */
  onChange: (hex: string) => void;
  swatches?: readonly string[];
  onCopy?: CopyFn;
  /** Told whether the copy worked. */
  onCopied?: (ok: boolean) => void;
  testID?: string;
}

/** A hex colour box with quick swatches and a Copy button. Bad text is explained in words and never reported. */
export function ColorField({ label, value, onChange, swatches = [], onCopy, onCopied, testID = 'color-field' }: ColorFieldProps) {
  const { c, text: type } = useTheme();
  const [text, setText] = useState(value);
  const [bad, setBad] = useState(false);
  const [seen, setSeen] = useState(value);
  const [status, setStatus] = useState('');
  // A value from outside (a swatch, a reset) replaces the typed text; the same colour typed another way is left alone.
  if (seen !== value) {
    setSeen(value);
    setBad(false);
    setStatus('');
    if (normalizeHex(text) === null || normalizeHex(text) !== normalizeHex(value)) setText(value);
  }
  const edit = (next: string) => {
    setText(next);
    setStatus('');
    const hex = normalizeHex(next);
    setBad(hex === null);
    if (hex !== null) onChange(hex);
  };
  return (
    <View style={styles.field}>
      <Field label={label} value={text} onChangeText={edit} error={bad ? 'Not a colour like #1A2B3C' : undefined} autoCapitalize="characters" autoCorrect={false} testID={testID} />
      <View style={styles.row}>
        {swatches.map((hex) => (
          <Button
            key={hex}
            label={`Use ${hex}`}
            variant="secondary"
            onPress={() => edit(hex)}
            testID={`${testID}-swatch-${hex}`}
            text={<View style={styles.swatch}><View style={[styles.chip, { backgroundColor: hex, borderColor: c.muted }]} /><Txt variant="callout">{hex}</Txt></View>}
          />
        ))}
        <Button
          label="Copy hex"
          variant="secondary"
          onPress={() => {
            const shown = normalizeHex(value) ?? value;
            void copyText(value, onCopy).then((ok) => {
              setStatus(ok ? `Copied ${shown}` : "Couldn't copy. Allow clipboard access and try again.");
              onCopied?.(ok);
            });
          }}
          testID={`${testID}-copy`}
        />
      </View>
      {status ? <Text accessibilityLiveRegion="polite" style={[type('callout'), { color: c.ink }]} testID={`${testID}-copy-status`}>{status}</Text> : null}
    </View>
  );
}

export interface RoleSpec {
  id: string;
  label: string;
  /** The contrast this role needs against `against`. */
  need: number;
  /** The id of the role it sits on. */
  against: string;
}
export interface RoleMapperProps {
  roles: readonly RoleSpec[];
  colors: Readonly<Record<string, string>>;
  onChange: (id: string, hex: string) => void;
  onCopy?: CopyFn;
  testID?: string;
}

/** The words for a colour that is not a role (an `against` that no role names) keep its id; a role is named by its label. */
function nameOf(roles: readonly RoleSpec[], id: string): string {
  return roles.find((r) => r.id === id)?.label ?? id;
}

/** The word line for one pair: "<role> on <against>: Pass 7.4:1 (needs 7:1)", "... Too faint 3.1:1 (needs 7:1)" or "Pick <colour> first". */
function readable(role: RoleSpec, roles: readonly RoleSpec[], colors: Readonly<Record<string, string>>, need: number): string {
  const on = colors[role.against];
  if (on === undefined || normalizeHex(on) === null) return `Pick ${nameOf(roles, role.against)} first`;
  const own = colors[role.id];
  if (own === undefined || normalizeHex(own) === null) return `Pick ${role.label} first`;
  const r = checkReadability(own, on, need);
  return `${role.label} on ${nameOf(roles, role.against)}: ${r.pass ? `Pass ${r.ratio}:1 (needs ${r.need}:1)` : `Too faint ${r.ratio}:1 (needs ${r.need}:1)`}`;
}

/** One colour field per role. Each distinct pair gets one word line saying whether the words are readable on the colour they sit on;
 *  two roles that check each other share one line, under the last field of the pair. */
export function RoleMapper({ roles, colors, onChange, onCopy, testID = 'role-mapper' }: RoleMapperProps) {
  return (
    <Stack testID={testID}>
      {roles.map((r, i) => {
        const partnerAt = roles.findIndex((x) => x.id === r.against && x.against === r.id);
        const partner = partnerAt >= 0 ? roles[partnerAt] : undefined;
        // The pair's line belongs to its later field; the earlier one shows none.
        const line = partner === undefined ? readable(r, roles, colors, r.need) : partnerAt < i ? readable(partner, roles, colors, Math.max(r.need, partner.need)) : null;
        return (
          <View key={r.id} style={styles.field}>
            <ColorField label={r.label} value={colors[r.id] ?? ''} onChange={(hex) => onChange(r.id, hex)} onCopy={onCopy} testID={`${testID}-${r.id}`} />
            {line === null ? null : <Txt variant="callout" testID={`${testID}-${r.id}-check`}>{line}</Txt>}
          </View>
        );
      })}
    </Stack>
  );
}

export interface Viewer { id: string; label: string; easyView?: boolean }
export interface ViewerSwitchProps {
  /** The group's accessible name. Default "Who is looking". */
  label?: string;
  viewers: readonly Viewer[];
  value: string;
  /** The picked viewer's id and whether that viewer uses Easy view (false when not said). */
  onChange: (id: string, easyView: boolean) => void;
  testID?: string;
}

/** Pick who is looking at the preview. */
export function ViewerSwitch({ label = 'Who is looking', viewers, value, onChange, testID = 'viewer-switch' }: ViewerSwitchProps) {
  return (
    <OptionTabs
      label={label}
      options={viewers.map((v) => ({ key: v.id, label: v.label }))}
      value={value}
      onChange={(id) => onChange(id, viewers.find((v) => v.id === id)?.easyView === true)}
      testID={testID}
    />
  );
}

export interface ResetExportProps {
  onReset: () => void;
  /** Return the CSS text to copy. */
  onCopyCss: () => string;
  /** Return the JSON text to copy. */
  onCopyJson: () => string;
  onCopy?: CopyFn;
  testID?: string;
}

/** Reset all, Copy as CSS, Copy as JSON, and a word line saying whether the copy worked. */
export function ResetExport({ onReset, onCopyCss, onCopyJson, onCopy, testID = 'reset-export' }: ResetExportProps) {
  const [status, setStatus] = useState('');
  const copy = (make: () => string, what: string) => { void copyText(make(), onCopy).then((ok) => setStatus(ok ? `Copied ${what}` : "Couldn't copy")); };
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <Button label="Reset all" variant="secondary" onPress={() => { setStatus(''); onReset(); }} testID={`${testID}-reset`} />
        <Button label="Copy as CSS" variant="secondary" onPress={() => copy(onCopyCss, 'CSS')} testID={`${testID}-css`} />
        <Button label="Copy as JSON" variant="secondary" onPress={() => copy(onCopyJson, 'JSON')} testID={`${testID}-json`} />
      </View>
      <View accessibilityLiveRegion="polite">{status ? <Txt variant="callout" testID={`${testID}-status`}>{status}</Txt> : null}</View>
    </View>
  );
}

export interface PhoneFrameProps {
  /** Default 390. */
  width?: number;
  /** Default "Phone preview". */
  label?: string;
  children?: ReactNode;
  testID?: string;
}

/** A phone-width box to show a preview in. Not interactive; it only holds its children. */
export function PhoneFrame({ width = 390, label = 'Phone preview', children, testID = 'phone-frame' }: PhoneFrameProps) {
  const { c } = useTheme();
  return (
    <View testID={testID} accessibilityRole="summary" accessibilityLabel={label} style={[styles.phone, { width, backgroundColor: c.bg, borderColor: c.line }]}>
      {children}
    </View>
  );
}

export interface TuningPanelProps {
  spec: TuningSpec;
  store: Tuning;
  /** Quick colours offered under every colour knob. */
  swatches?: readonly string[];
  /** Readability roles. Colour knobs whose id is a role id are shown by the mapper, with word lines, instead of alone. */
  roles?: readonly RoleSpec[];
  onCopy?: CopyFn;
  /** Shown before every control (a PhoneFrame with the thing being tuned), so a change is seen where it is made. */
  preview?: ReactNode;
  testID?: string;
}

/** Every knob of a spec as its own control, bound to the store, then Reset and export. */
export function TuningPanel({ spec, store, swatches, roles, onCopy, preview, testID = 'tuning-panel' }: TuningPanelProps) {
  const values = useTuning(store);
  const mapped = new Set((roles ?? []).map((r) => r.id));
  const colors = Object.fromEntries(Object.entries(values).filter((e): e is [string, string] => typeof e[1] === 'string'));
  return (
    <Stack testID={testID}>
      {preview ?? null}
      {spec.knobs.map((k) => {
        const id = `${testID}-${k.id}`;
        const v = values[k.id];
        switch (k.kind) {
          case 'option':
            return <OptionTabs key={k.id} label={k.label} options={k.options} value={String(v)} onChange={(x) => store.set(k.id, x)} testID={id} />;
          case 'number':
            return <LiveSlider key={k.id} label={k.label} value={Number(v)} onChange={(x) => store.set(k.id, x)} min={k.min} max={k.max} step={k.step} unit={k.unit} defaultValue={k.default} testID={id} />;
          case 'toggle':
            return <Switch key={k.id} label={k.label} value={v === true} onValueChange={(x) => store.set(k.id, x)} testID={id} />;
          case 'color':
            return mapped.has(k.id) ? null : <ColorField key={k.id} label={k.label} value={String(v)} onChange={(x) => store.set(k.id, x)} swatches={swatches} onCopy={onCopy} testID={id} />;
          case 'appearance':
            return <AppearanceSwitch key={k.id} value={v as AppearanceKey} onChange={(x) => store.set(k.id, x)} testID={id} />;
          case 'viewer':
            return <ViewerSwitch key={k.id} label={k.label} viewers={k.options.map((o) => ({ id: o.key, label: o.label }))} value={String(v)} onChange={(x) => store.set(k.id, x)} testID={id} />;
        }
      })}
      {roles && roles.length > 0 ? <RoleMapper roles={roles} colors={colors} onChange={(rid, hex) => store.set(rid, hex)} onCopy={onCopy} testID={`${testID}-roles`} /> : null}
      <ResetExport
        onReset={() => store.reset()}
        onCopyCss={() => exportValues(spec, store.get(), 'css')}
        onCopyJson={() => exportValues(spec, store.get(), 'json')}
        onCopy={onCopy}
        testID={`${testID}-export`}
      />
    </Stack>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { width: 16, height: 16, borderRadius: 4, borderWidth: 1 },
  phone: { borderWidth: 2, borderRadius: 32, overflow: 'hidden' },
});
