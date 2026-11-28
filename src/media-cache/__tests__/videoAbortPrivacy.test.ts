// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MC-13, MC-14 (privacy): a decrypted video file must never stay on
// the phone after a quiet card lets it go, and one caller's abort must not break another caller's shared download.
import { MediaCache } from '../cache';
import { fakeSource } from './fakeSource';

const flush = () => new Promise((r) => setTimeout(r, 0));

async function setup(write?: (name: string) => Promise<string>) {
  const f = fakeSource({ video: true });
  const v = { id: f.parentId, mediaId: f.mediaIds[0]! };
  const api = f.source;
  const files = {
    write: jest.fn(write ?? (async (name: string) => `file:///cache/video/${name}`)),
    remove: jest.fn(async (_name: string) => {}),
  };
  const cache = new MediaCache(api, { videoFiles: files });
  return { v, files, cache };
}

describe('MC-13 the decrypted .mp4 is deleted when a quiet video is let go', () => {
  it('MC-13a downloaded with a signal, then aborted (scrolled past), then releaseVideo: the file is removed once', async () => {
    const { v, files, cache } = await setup();
    const ac = new AbortController();
    await expect(cache.videoUri(v.id, v.mediaId, { signal: ac.signal })).resolves.toMatch(/\.mp4$/);
    expect(files.write).toHaveBeenCalledWith(`${v.mediaId}.mp4`, expect.anything());
    ac.abort(); // the list item's cleanup aborts first…
    cache.releaseVideo(v.mediaId); // …then lets the file go
    await flush();
    expect(files.remove).toHaveBeenCalledTimes(1);
    expect(files.remove).toHaveBeenCalledWith(`${v.mediaId}.mp4`);
  });

  it('MC-13b aborted while the file is being written: AbortError, and the half-made file is removed', async () => {
    let finish!: (uri: string) => void;
    const { v, files, cache } = await setup((name) => new Promise<string>((r) => { finish = () => r(`file:///cache/video/${name}`); }));
    const ac = new AbortController();
    const p = cache.videoUri(v.id, v.mediaId, { signal: ac.signal });
    const settled = p.then(() => 'resolved', (e: { name?: string }) => e.name);
    for (let i = 0; i < 50 && !files.write.mock.calls.length; i++) await flush();
    expect(files.write).toHaveBeenCalledTimes(1);
    ac.abort();
    cache.releaseVideo(v.mediaId);
    finish('');
    expect(await settled).toBe('AbortError');
    await flush();
    expect(files.remove).toHaveBeenCalledWith(`${v.mediaId}.mp4`);
  });
});

describe('MC-14 one caller aborting does not break another caller sharing the download', () => {
  it('MC-14 a signalled caller starts the download, a no-signal caller (full-screen player) shares it; the abort rejects only the first', async () => {
    const { v, files, cache } = await setup();
    const ac = new AbortController();
    const quiet = cache.videoUri(v.id, v.mediaId, { signal: ac.signal });
    const full = cache.videoUri(v.id, v.mediaId);
    const quietDone = quiet.then(() => 'resolved', (e: { name?: string }) => e.name);
    ac.abort();
    await expect(full).resolves.toMatch(/\.mp4$/);
    expect(await quietDone).toBe('AbortError');
    await flush();
    expect(files.remove).not.toHaveBeenCalled(); // the full-screen player is still using it
  });

  it('MC-14 the other order: the no-signal caller first, then a signalled one that aborts', async () => {
    const { v, cache } = await setup();
    const ac = new AbortController();
    const full = cache.videoUri(v.id, v.mediaId);
    const quiet = cache.videoUri(v.id, v.mediaId, { signal: ac.signal });
    const quietDone = quiet.then(() => 'resolved', (e: { name?: string }) => e.name);
    ac.abort();
    await expect(full).resolves.toMatch(/\.mp4$/);
    expect(await quietDone).toBe('AbortError');
  });
});
