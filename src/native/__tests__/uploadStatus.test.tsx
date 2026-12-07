// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// US-1..US-8 UploadStatus: the list of shares that have not finished, over the /upload queue. Written first (red).
// Carried from the seed app's queue-status behaviour, with sentences and nouns turned into options.
//
// ===== CONTRACT =====
// UploadStatus({ jobs, queue: { batchProgress(batchId), retry(id), remove(id) }, words?: Partial<UploadWords>,
//   titleFor?(job) => string, waitLine?(jobs) => string|null, failureLine?(job) => string, goneLine?, details?(job) => ReactNode,
//   notice?, retryLabel?, removeLabel?, testID? })
// in src/native/components/UploadStatus.tsx. Published jobs are hidden; nothing unfinished renders null. Jobs sharing a batchId that have not
// failed make ONE card (testID `batch-<id>`) reading batchLabel, or "Sent n of t <many>. Waiting to send the rest." / "t <many> waiting to
// send" while any is failed-retryable. Everything else is one card per job (testID `job-<id>`): "<title>: <jobLabel>". A failed job shows
// failureLine, details and Try again + Remove; a failed job with itemGone shows goneLine and Remove only. A polite live region wraps all.
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { ThemeProvider, UploadStatus } from '..';
import type { Job } from '../../upload';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const job = (over: Partial<Job> & { id: string }): Job => ({
  userId: 'u', clientId: over.id, meta: {}, items: [{ uri: 'x' }] as never, state: 'uploading', attempts: 0, restarts: 0,
  progress: { done: 0, total: 1 }, createdAt: 1, ...over,
});
const queue = () => ({ batchProgress: jest.fn(() => ({ done: 12, total: 48 })), retry: jest.fn(), remove: jest.fn() });
const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('US-1 what shows', () => {
  it('renders nothing when every job is published or there are none', () => {
    const { toJSON } = wrap(<UploadStatus jobs={[job({ id: 'a', state: 'published' })]} queue={queue()} />);
    expect(toJSON()).toBeNull();
    const again = wrap(<UploadStatus jobs={[]} queue={queue()} />);
    expect(again.toJSON()).toBeNull();
  });
  it('one card per unfinished job, titled with the app words and the job label', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a' })]} queue={queue()} titleFor={() => 'Beach week'} />);
    expect(screen.getByTestId('job-a')).toBeTruthy();
    expect(screen.getByText('Beach week: Sending…')).toBeTruthy();
  });
  it('the default title counts the items with the nouns option', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', items: [{ uri: 'x' }, { uri: 'y' }] as never })]} queue={queue()} words={{ noun: { one: 'photo', many: 'photos' } }} />);
    expect(screen.getByText('2 photos: Sending…')).toBeTruthy();
  });
  it('US-2 the whole list is one polite live region', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a' })]} queue={queue()} testID="us" />);
    expect(screen.getByTestId('us').props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('US-3 a batch is one line', () => {
  const jobs = [job({ id: 'a', batchId: 'b1' }), job({ id: 'b', batchId: 'b1' })];
  it('shows "Sending 13 of 48 items…" once, not a card per job', () => {
    wrap(<UploadStatus jobs={jobs} queue={queue()} />);
    expect(screen.getAllByTestId(/^batch-/)).toHaveLength(1);
    expect(screen.queryByTestId('job-a')).toBeNull();
    expect(screen.getByText('Sending 13 of 48 items…')).toBeTruthy();
  });
  it('says what is waiting when a job in it is retrying, with the wait line', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', batchId: 'b1', state: 'failed-retryable' })]} queue={queue()} waitLine={() => 'We will keep trying.'} />);
    expect(screen.getByText('Sent 12 of 48 items. Waiting to send the rest.')).toBeTruthy();
    expect(screen.getByText('We will keep trying.')).toBeTruthy();
  });
  it('with nothing done yet it says how many are waiting', () => {
    const q = queue(); q.batchProgress.mockReturnValue({ done: 0, total: 48 });
    wrap(<UploadStatus jobs={[job({ id: 'a', batchId: 'b1', state: 'failed-retryable' })]} queue={q} />);
    expect(screen.getByText('48 items waiting to send')).toBeTruthy();
  });
  it('a failed job in a batch is pulled out into its own card', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', batchId: 'b1', state: 'failed' }), job({ id: 'b', batchId: 'b1' })]} queue={queue()} />);
    expect(screen.getByTestId('job-a')).toBeTruthy();
    expect(screen.getByTestId('batch-b1')).toBeTruthy();
  });
});

describe('US-4 retrying jobs say we will keep trying', () => {
  it('shows the app wait line under a retrying single job, and none for an uploading one', () => {
    const waitLine = jest.fn(() => 'Waiting for signal.');
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'failed-retryable' }), job({ id: 'b' })]} queue={queue()} waitLine={waitLine} />);
    expect(screen.getAllByText('Waiting for signal.')).toHaveLength(1);
  });
});

describe('US-5 a failed job', () => {
  it('shows the failure line and the details, and Try again and Remove call the queue', () => {
    const q = queue();
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'failed', errorCode: 'QUOTA' })]} queue={q}
      failureLine={(j) => `Problem ${j.errorCode}`} details={(j) => <Text>Details for {j.id}</Text>} />);
    expect(screen.getByText('Problem QUOTA')).toBeTruthy();
    expect(screen.getByText('Details for a')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Try again to send this' }));
    expect(q.retry).toHaveBeenCalledWith('a');
    fireEvent.press(screen.getByRole('button', { name: 'Remove this from the list' }));
    expect(q.remove).toHaveBeenCalledWith('a');
  });
  it('the default failure line is neutral and never leaks the code', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'failed', errorCode: 'SECRET_CODE' })]} queue={queue()} />);
    expect(screen.queryByText(/SECRET_CODE/)).toBeNull();
    expect(screen.getByText(/did not send/i)).toBeTruthy();
  });
  it('US-6 when the saved copy is gone: the gone line and Remove only, no Try again', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'failed', itemGone: true })]} queue={queue()} goneLine="That item is gone." />);
    expect(screen.getByText('That item is gone.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try again to send this' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove this from the list' })).toBeTruthy();
  });
  it('button words are options', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'failed' })]} queue={queue()} retryLabel="Send again" removeLabel="Drop it" />);
    expect(screen.getByRole('button', { name: 'Send again' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Drop it' })).toBeTruthy();
  });
});

describe('US-7 the notice', () => {
  it('shows an optional app notice above the cards', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a' })]} queue={queue()} notice="Keep this open until it is sent." />);
    expect(screen.getByText('Keep this open until it is sent.')).toBeTruthy();
  });
});

eachTheme('US-8 UploadStatus in every theme: labelled, scalable, targets',
  () => <UploadStatus jobs={[job({ id: 'a', state: 'failed' }), job({ id: 'b', batchId: 'x' }), job({ id: 'c', state: 'failed', itemGone: true })]} queue={queue()} notice="Keep open." />,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });

describe('QA-R3 boundaries', () => {
  it('a batch of one reads with the singular noun when sent, and the wait line may be null', () => {
    const q = queue(); q.batchProgress.mockReturnValue({ done: 1, total: 1 });
    wrap(<UploadStatus jobs={[job({ id: 'a', batchId: 'b1', state: 'failed-retryable' })]} queue={q} waitLine={() => null} />);
    expect(screen.getByText('Sent 1 of 1 item. Waiting to send the rest.')).toBeTruthy();
  });
  it('job labels: draft, finalizing and "n of m" while uploading', () => {
    wrap(<UploadStatus jobs={[job({ id: 'a', state: 'draft' }), job({ id: 'b', state: 'finalizing' }), job({ id: 'c', progress: { done: 1, total: 3 } })]} queue={queue()} />);
    expect(screen.getByText('1 item: Getting ready…')).toBeTruthy();
    expect(screen.getByText('1 item: Almost done…')).toBeTruthy();
    expect(screen.getByText('1 item: Sending 2 of 3…')).toBeTruthy();
  });
  it('a finished batch never reads "Sent 0 items" past the total', () => {
    const q = queue(); q.batchProgress.mockReturnValue({ done: 5, total: 3 });
    wrap(<UploadStatus jobs={[job({ id: 'a', batchId: 'b1' })]} queue={q} />);
    expect(screen.getByText('Sent 3 items')).toBeTruthy();
  });
});
