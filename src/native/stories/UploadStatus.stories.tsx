// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
import React from 'react';
import { UploadStatus } from '..';
import type { Job } from '../../upload';
import { DARK, LIGHT, noop } from './helpers';

export default { title: 'Native/UploadStatus', component: UploadStatus };

const job = (over: Partial<Job> & { id: string }): Job => ({
  userId: 'u', clientId: over.id, meta: {}, items: [{ uri: 'x' }] as never, state: 'uploading', attempts: 0, restarts: 0,
  progress: { done: 1, total: 3 }, createdAt: 1, ...over,
});
const queue = { batchProgress: () => ({ done: 12, total: 48 }), retry: noop, remove: noop };

const render = () => (
  <UploadStatus
    queue={queue}
    notice="Keep this open until everything is sent."
    waitLine={() => "We'll keep trying while this stays open."}
    failureLine={() => 'The server said no. Try again in a moment.'}
    jobs={[
      job({ id: 'a', batchId: 'b1' }),
      job({ id: 'b', state: 'failed-retryable', items: [{ uri: 'x' }, { uri: 'y' }] as never }),
      job({ id: 'c', state: 'failed' }),
    ]}
  />
);

export const Light = { render, globals: LIGHT };
export const Dark = { render, globals: DARK };
