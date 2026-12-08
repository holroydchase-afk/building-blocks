// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// BatchReview: the one review screen before a bulk pick sends. A summary, who it goes to (picked once for the whole batch, in words),
// an optional title, anything that was set aside with a button to bring it back, then Send and a way out. Every word is an option; the
// app decides the default destination, so nothing goes to everyone silently.
import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Button, Card, Choice, Field, Loading, Screen, Txt } from '../kit';
import { SPACE } from '../tokens';

export interface BatchDestination { id: string; name: string; detail?: string }
export interface BatchAsideLine { text: string; action?: { label: string; onPress: () => void } }
export interface BatchAsideItem { id: string; uri: string; putBackLabel: string; onPutBack: (id: string) => void }

export interface BatchReviewProps {
  summary: string;
  /** Short lines under the summary, such as what was skipped. */
  notes?: string[];
  /** Nothing to send: the summary is the title, and only a way back shows. */
  empty?: boolean;
  /** `null` while they load. */
  destinations: BatchDestination[] | null;
  chosen: string[];
  onToggle: (id: string) => void;
  onSend: () => void;
  onCancel: () => void;
  busy: boolean;
  sendLabel: string;
  sendToLabel?: string;
  nobodyLine?: string;
  changeLabel?: string;
  changeText?: string;
  doneText?: string;
  cancelLabel?: string;
  cancelText?: string;
  loadingWords?: string;
  title?: string;
  onTitle?: (title: string) => void;
  titleLabel?: string;
  titlePlaceholder?: string;
  aside?: { lines: BatchAsideLine[]; items: BatchAsideItem[]; showLabel: string; hideLabel: string };
  /** A polite progress line, such as "Getting 12 of 48 ready…". */
  status?: string | null;
}

export function BatchReview({
  summary, notes, empty, destinations, chosen, onToggle, onSend, onCancel, busy, sendLabel, sendToLabel = 'Send to',
  nobodyLine = `${sendToLabel}: nobody yet. Pick who should see these.`, changeLabel = 'Change who these go to', changeText = 'Change',
  doneText = 'Done choosing', cancelLabel = "Don't send these", cancelText = "Don't send", loadingWords = 'Loading…',
  title, onTitle, titleLabel = 'Title (optional)', titlePlaceholder, aside, status,
}: BatchReviewProps) {
  // With nobody picked yet, the choices are already open (no hidden step).
  const [changing, setChanging] = useState(chosen.length === 0);
  const [showAside, setShowAside] = useState(false);
  const names = (destinations ?? []).filter((d) => chosen.includes(d.id)).map((d) => d.name);
  // Send only to what the screen names: every chosen id must be a loaded destination.
  const named = destinations !== null && chosen.length > 0 && chosen.every((id) => destinations.some((d) => d.id === id));
  return (
    <Screen>
      <Txt variant="title1" role="header">{summary}</Txt>
      {notes?.map((n, i) => <Txt key={`${i}:${n}`}>{n}</Txt>)}
      {empty ? null : (
        <Card>
          <Txt variant="headline">{names.length ? `${sendToLabel}: ${names.join(' and ')}` : nobodyLine}</Txt>
          <Button label={changeLabel} text={changing ? doneText : changeText} variant="secondary" onPress={() => setChanging((v) => !v)} />
          {destinations === null ? <Loading words={loadingWords} /> : null}
          {changing ? (destinations ?? []).map((d) => (
            <Choice key={d.id} kind="checkbox" label={d.name} title={d.name} {...(d.detail ? { detail: d.detail } : {})}
              checked={chosen.includes(d.id)} onPress={() => onToggle(d.id)} />
          )) : null}
        </Card>
      )}
      {empty || !onTitle ? null : (
        <Field label={titleLabel} {...(titlePlaceholder ? { placeholder: titlePlaceholder } : {})} value={title ?? ''} onChangeText={onTitle} maxLength={80} />
      )}
      {aside?.lines.length ? (
        <Card>
          {aside.lines.map((l, i) => (
            <View key={`${i}:${l.text}`} style={{ gap: SPACE.sm }}>
              <Txt>{l.text}</Txt>
              {l.action ? <Button label={l.action.label} variant="secondary" onPress={l.action.onPress} /> : null}
            </View>
          ))}
          {aside.items.length ? (
            <Button label={showAside ? aside.hideLabel : aside.showLabel} variant="secondary" onPress={() => setShowAside((v) => !v)} />
          ) : null}
          {showAside ? (
            <View style={styles.wrap}>
              {aside.items.map((a) => (
                <View key={a.id} style={styles.thumb}>
                  <Image source={{ uri: a.uri }} style={styles.pic} accessibilityIgnoresInvertColors />
                  <Button label={a.putBackLabel} text="Put back" variant="secondary" onPress={() => a.onPutBack(a.id)} />
                </View>
              ))}
            </View>
          ) : null}
        </Card>
      ) : null}
      {status ? <View accessibilityLiveRegion="polite"><Txt tone="muted">{status}</Txt></View> : null}
      {empty ? null : <Button variant="secondary" label={sendLabel} onPress={onSend} disabled={!named} busy={busy} />}
      <Button label={cancelLabel} text={empty ? 'Go back' : cancelText} variant="secondary" onPress={onCancel} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACE.md },
  thumb: { width: 120, gap: SPACE.sm },
  pic: { width: 120, height: 120, borderRadius: 12 },
});
