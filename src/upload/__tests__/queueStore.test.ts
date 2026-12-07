// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// QS-1..QS-4: queueStoreFrom adapts the platform byte store to the queue's saved-copy guard. Coverage gap closed (was 0%).
import { queueStoreFrom } from '../queueStore';
import type { Job } from '../types';
import type { UploadStore } from '../../platform';

const fake = () => {
  const calls: Array<[string, unknown]> = [];
  const store = {
    has: jest.fn(async (uri: string) => { calls.push(['has', uri]); return uri === 'q:yes'; }),
    release: jest.fn(async (uris: string[]) => { calls.push(['release', uris]); }),
    sweep: jest.fn(async (uris: string[]) => { calls.push(['sweep', uris]); }),
  };
  return { store: store as unknown as UploadStore, calls, raw: store };
};
const job = { id: 'j1', items: [{ uri: 'q:a' }, { uri: 'q:b' }] } as unknown as Job;

describe('queueStoreFrom', () => {
  it('QS-1 has() asks the store about that uri and returns its answer', async () => {
    const { store, raw } = fake();
    const q = queueStoreFrom(store);
    await expect(q.has('q:yes')).resolves.toBe(true);
    await expect(q.has('q:no')).resolves.toBe(false);
    expect(raw.has).toHaveBeenCalledWith('q:yes');
  });
  it('QS-2 release(job) frees every item uri of the job, in order, and nothing else', async () => {
    const { store, raw } = fake();
    await queueStoreFrom(store).release(job);
    expect(raw.release).toHaveBeenCalledTimes(1);
    expect(raw.release).toHaveBeenCalledWith(['q:a', 'q:b']);
  });
  it('QS-3 release of a job with no items frees an empty list (no throw)', async () => {
    const { store, raw } = fake();
    await queueStoreFrom(store).release({ ...job, items: [] } as unknown as Job);
    expect(raw.release).toHaveBeenCalledWith([]);
  });
  it('QS-4 sweep passes the live uris through untouched', async () => {
    const { store, raw } = fake();
    await queueStoreFrom(store).sweep(['q:a']);
    expect(raw.sweep).toHaveBeenCalledWith(['q:a']);
  });
});
