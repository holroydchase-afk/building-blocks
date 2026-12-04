// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BLK-41..BLK-45 SettingsList: titled groups of rows (a link, a toggle or a read-only value) and an optional footer action,
// with a confirmation dialog when the action is destructive. It owns no settings: every row calls back.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AlertDialog, Button, GroupedSection, ListRow, SPACE, Switch, Txt } from '../native';

export interface SettingsLinkRow { kind: 'link'; label: string; onPress: () => void; value?: string; disabled?: boolean }
export interface SettingsToggleRow { kind: 'toggle'; label: string; value: boolean; onValueChange: (next: boolean) => void; disabled?: boolean }
export interface SettingsValueRow { kind: 'value'; label: string; value: string }
export type SettingsRow = SettingsLinkRow | SettingsToggleRow | SettingsValueRow;
export interface SettingsSection { title: string; rows: SettingsRow[] }

export interface SettingsConfirm {
  title: string;
  body?: string;
  /** The safe button; it has the focus when the dialog opens. */
  cancel: string;
  /** The destructive button. */
  confirm: string;
}

export interface SettingsFooterAction {
  label: string;
  /** Called at once when there is no `confirm`. */
  onPress?: () => void;
  /** Asks first. `onConfirm` runs only when the person picks the destructive button. */
  confirm?: SettingsConfirm;
  onConfirm?: () => void;
}

export interface SettingsListProps {
  sections: SettingsSection[];
  footerAction?: SettingsFooterAction;
  testID?: string;
}

/** A row's words as one spoken name, "Language, English". */
const spoken = (label: string, value: string) => `${label}, ${value}`;

/** Shows the change at once and tells the app; follows `value` again whenever the app sends a new one. */
function ToggleRow({ row }: { row: SettingsToggleRow }) {
  const [local, setLocal] = useState({ from: row.value, on: row.value });
  const on = local.from === row.value ? local.on : row.value;
  return <Switch label={row.label} value={on} onValueChange={(next) => { setLocal({ from: row.value, on: next }); row.onValueChange(next); }} disabled={row.disabled} />;
}

function Row({ row }: { row: SettingsRow }) {
  if (row.kind === 'toggle') return <ToggleRow row={row} />;
  if (row.kind === 'value') {
    return (
      <View accessible accessibilityLabel={spoken(row.label, row.value)}>
        <ListRow title={row.label} value={row.value} />
      </View>
    );
  }
  return <ListRow title={row.label} value={row.value} onPress={row.onPress} disabled={row.disabled} />;
}

export function SettingsList({ sections, footerAction, testID }: SettingsListProps) {
  const [asking, setAsking] = useState(false);
  const shown = sections.filter((s) => s.rows.length > 0);
  const act = () => {
    if (!footerAction) return;
    if (footerAction.confirm) setAsking(true);
    else footerAction.onPress?.();
  };
  return (
    <View testID={testID} style={styles.list}>
      {shown.map((s, i) => (
        <View key={`${s.title}-${i}`} style={styles.section}>
          <Txt variant="subheadline" tone="muted" role="header">{s.title}</Txt>
          <GroupedSection>
            {s.rows.map((r, j) => <Row key={`${r.label}-${j}`} row={r} />)}
          </GroupedSection>
        </View>
      ))}
      {footerAction ? <Button
          variant="secondary"
          label={footerAction.label}
          text={footerAction.confirm ? <Txt variant="headline" tone="danger">{footerAction.label}</Txt> : undefined}
          onPress={act}
        /> : null}
      {asking && footerAction?.confirm ? (
        <AlertDialog
          title={footerAction.confirm.title}
          body={footerAction.confirm.body}
          keep={footerAction.confirm.cancel}
          destroy={footerAction.confirm.confirm}
          onKeep={() => setAsking(false)}
          onDestroy={() => { setAsking(false); footerAction.onConfirm?.(); }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { alignSelf: 'stretch', gap: SPACE.lg },
  section: { gap: SPACE.xs },
});
