// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The sentences a screen shows for a job and for a batch. The clamp (never "Sending 0 of n", never a count past the total)
// lives here; the nouns and sentences are options, with neutral English as the default.
import type { Job } from './types';

export interface UploadWords {
  /** What one unit is called, for "Sent 1 item" and "Sent 48 items". */
  noun: { one: string; many: string };
  draft: string;
  /** The verb before a count: "Sending 2 of 5…". Alone, it makes "Sending…". */
  sending: string;
  finalizing: string;
  sent: string;
  waiting: string;
  failed: string;
}

export const defaultWords: UploadWords = {
  noun: { one: 'item', many: 'items' },
  draft: 'Getting ready…',
  sending: 'Sending',
  finalizing: 'Almost done…',
  sent: 'Sent',
  waiting: 'Waiting to send',
  failed: "Didn't send",
};

const merge = (w?: Partial<UploadWords>): UploadWords => ({ ...defaultWords, ...w, noun: { ...defaultWords.noun, ...w?.noun } });

/** "Sending 12 of 48 items…" across a whole batch; "Sent 48 items" when done. */
export function batchLabel(p: { done: number; total: number }, words?: Partial<UploadWords>): string {
  const w = merge(words);
  if (p.done >= p.total) return `${w.sent} ${p.total} ${p.total === 1 ? w.noun.one : w.noun.many}`;
  return `${w.sending} ${Math.min(p.done + 1, p.total)} of ${p.total} ${w.noun.many}…`;
}

/** The words a screen shows for one job. */
export function jobLabel(j: Pick<Job, 'state' | 'progress'>, words?: Partial<UploadWords>): string {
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
