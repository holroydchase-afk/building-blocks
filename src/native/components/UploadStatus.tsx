// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// UploadStatus: the shares that have not finished, over the /upload queue. A bulk batch is one line ("Sending 12 of 48 items…"), every
// other job is one card with its progress, a wait line while it retries, or what went wrong with Try again and Remove. Every sentence,
// noun and button word is an option; the defaults are neutral and never show an error code.
import React, { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { Button, Card, Txt } from '../kit';
import { useTheme } from '../theme';
import { SPACE } from '../tokens';
import { announce } from './_internal/announce';

/** The words and nouns, the same shape as the /upload layer's `UploadWords` (this layer imports no other layer, so it is restated). */
export interface UploadStatusWords {
  noun: { one: string; many: string };
  draft: string;
  sending: string;
  finalizing: string;
  sent: string;
  waiting: string;
  failed: string;
}
/** The part of an /upload `Job` this list reads; a `Job` fits. */
export interface UploadStatusJob {
  id: string;
  state: 'draft' | 'uploading' | 'finalizing' | 'published' | 'failed-retryable' | 'failed';
  items: readonly unknown[];
  progress: { done: number; total: number };
  batchId?: string | undefined;
  itemGone?: boolean | undefined;
  errorCode?: string | undefined;
}
type Job = UploadStatusJob;
type UploadWords = UploadStatusWords;

const DEFAULTS: UploadWords = {
  noun: { one: 'item', many: 'items' }, draft: 'Getting ready…', sending: 'Sending', finalizing: 'Almost done…', sent: 'Sent',
  waiting: 'Waiting to send', failed: "Didn't send",
};
const merge = (w?: Partial<UploadWords>): UploadWords => ({ ...DEFAULTS, ...w, noun: { ...DEFAULTS.noun, ...w?.noun } });
/** "Sending 12 of 48 items…" across a batch; "Sent 48 items" when done. The count never reads "0 of n" and never passes the total. */
function batchLabel(p: { done: number; total: number }, words?: Partial<UploadWords>): string {
  const w = merge(words);
  if (p.done >= p.total) return `${w.sent} ${p.total} ${p.total === 1 ? w.noun.one : w.noun.many}`;
  return `${w.sending} ${Math.min(p.done + 1, p.total)} of ${p.total} ${w.noun.many}…`;
}
function jobLabel(j: Pick<Job, 'state' | 'progress'>, words?: Partial<UploadWords>): string {
  const w = merge(words);
  switch (j.state) {
    case 'draft': return w.draft;
    case 'uploading': return j.progress.total > 1 ? `${w.sending} ${Math.min(j.progress.done + 1, j.progress.total)} of ${j.progress.total}…` : `${w.sending}…`;
    case 'finalizing': return w.finalizing;
    case 'published': return w.sent;
    case 'failed-retryable': return w.waiting;
    case 'failed': return w.failed;
  }
}

export interface UploadStatusQueue {
  batchProgress: (batchId: string) => { done: number; total: number };
  retry: (id: string) => void;
  remove: (id: string) => void;
}

export interface UploadStatusProps {
  jobs: readonly UploadStatusJob[];
  queue: UploadStatusQueue;
  words?: Partial<UploadStatusWords>;
  /** The name of one job in its card. Default: the item count with the noun. */
  titleFor?: (job: UploadStatusJob) => string;
  /** The line under a waiting batch or job (the jobs it is about). Return null for none. */
  waitLine?: (jobs: readonly UploadStatusJob[]) => string | null;
  /** What went wrong with a failed job. Never show the code by default. */
  failureLine?: (job: UploadStatusJob) => string;
  /** The saved copy is gone and cannot come back. */
  goneLine?: string;
  /** Extra content under a failed job's line, such as a "problem details" disclosure. */
  details?: (job: UploadStatusJob) => ReactNode;
  /** A line above the cards. */
  notice?: string;
  retryLabel?: string;
  removeLabel?: string;
  testID?: string;
}

const count = (n: number, w?: Partial<UploadWords>) => `${n} ${n === 1 ? (w?.noun?.one ?? 'item') : (w?.noun?.many ?? 'items')}`;

export function UploadStatus({
  jobs: all, queue, words, titleFor, waitLine, failureLine, goneLine = "This item is no longer saved here, so it can't be sent. Pick it again.",
  details, notice, retryLabel = 'Try again to send this', removeLabel = 'Remove this from the list', testID,
}: UploadStatusProps) {
  const { os } = useTheme();
  const jobs = all.filter((j) => j.state !== 'published');
  const batches = [...new Set(jobs.filter((j) => j.batchId && j.state !== 'failed').map((j) => j.batchId!))];
  const single = jobs.filter((j) => !j.batchId || j.state === 'failed');
  const wait = (of: readonly UploadStatusJob[]) => waitLine?.(of) ?? null;
  const fail = failureLine ?? (() => 'It did not send.');
  const batchRows = batches.map((b) => {
    const p = queue.batchProgress(b);
    const mine = jobs.filter((j) => j.batchId === b);
    const waiting = mine.some((j) => j.state === 'failed-retryable');
    const noun = merge(words).noun;
    const many = p.total === 1 ? noun.one : noun.many;
    const line = !waiting ? batchLabel(p, words)
      : p.done > 0 ? `${words?.sent ?? 'Sent'} ${p.done} of ${p.total} ${many}. Waiting to send the rest.`
      : `${p.total} ${many} ${(words?.waiting ?? 'Waiting to send').toLowerCase()}`;
    const note = waiting ? wait(mine.filter((j) => j.state === 'failed-retryable')) : null;
    return { b, line, note };
  });
  const jobLine = (j: UploadStatusJob) => `${titleFor ? titleFor(j) : count(j.items.length, words)}: ${jobLabel(j, words)}`;
  // The headline words of every card, as one sentence. Android reads the live region below; VoiceOver ignores live regions and
  // on the web the region mounts already filled, so iPhone and the web announce these words once per change (not per card,
  // not on a re-render with the same words). The web drops the region so the words are read once.
  const headline = [...batchRows.map((r) => r.line), ...single.map(jobLine)].map((l) => (/[.…!?]$/.test(l) ? l : `${l}.`)).join(' ');
  useEffect(() => { if (os !== 'android') announce(headline, os); }, [headline, os]);
  if (jobs.length === 0) return null;
  return (
    <View testID={testID} style={{ gap: SPACE.md }} accessibilityLiveRegion={os === 'web' ? undefined : 'polite'}>
      {notice ? <Txt tone="muted">{notice}</Txt> : null}
      {batchRows.map(({ b, line, note }) => (
        <Card key={b} testID={`batch-${b}`}>
          <Txt variant="headline">{line}</Txt>
          {note ? <Txt tone="muted">{note}</Txt> : null}
        </Card>
      ))}
      {single.map((j) => {
        const note = j.state === 'failed-retryable' ? wait([j]) : null;
        return (
          <Card key={j.id} testID={`job-${j.id}`}>
            <Txt variant="headline">{jobLine(j)}</Txt>
            {note ? <Txt tone="muted">{note}</Txt> : null}
            {j.state === 'failed' && j.itemGone ? (
              <>
                <Txt>{goneLine}</Txt>
                <Button variant="secondary" label={removeLabel} onPress={() => queue.remove(j.id)} />
              </>
            ) : null}
            {j.state === 'failed' && !j.itemGone ? (
              <>
                <Txt>{fail(j)}</Txt>
                {details?.(j)}
                <Button variant="secondary" label={retryLabel} onPress={() => queue.retry(j.id)} />
                <Button variant="secondary" label={removeLabel} onPress={() => queue.remove(j.id)} />
              </>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}
