// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-96 (QA-R3): the optional Manipulator.release hook. The pipeline lets go of what `load` made, once, on success and
// on error, and a manipulator without the hook (or whose hook throws) still works.
import { MediaError } from '../errors';
import { processImage, processPoster } from '../pipeline';
import { mockManipulator } from './helpers';

const SIZE = { width: 4000, height: 3000 };

describe('CL-96 Manipulator.release', () => {
  it('CL-96 processImage releases the loaded image once on success', async () => {
    const { m, readBytes } = mockManipulator(SIZE);
    m.release = jest.fn();
    await processImage({ uri: 'file:///a.jpg' }, { manipulator: m, readBytes });
    expect(m.release).toHaveBeenCalledTimes(1);
    expect((m.release as jest.Mock).mock.calls[0][0]).toMatchObject({ width: 4000, height: 3000 });
  });

  it('CL-96 processImage releases once when a render fails, and still rejects as UNREADABLE', async () => {
    const { m, readBytes } = mockManipulator(SIZE, { onRender: () => { throw new Error('boom file:///a.jpg'); } });
    m.release = jest.fn();
    await expect(processImage({ uri: 'file:///a.jpg' }, { manipulator: m, readBytes })).rejects.toBeInstanceOf(MediaError);
    expect(m.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 processImage releases once when the decoder size is refused', async () => {
    const { m, readBytes } = mockManipulator({ width: 0, height: 10 });
    m.release = jest.fn();
    await expect(processImage({ uri: 'file:///a.jpg' }, { manipulator: m, readBytes })).rejects.toMatchObject({ code: 'UNREADABLE' });
    expect(m.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 processPoster releases once on success and on failure', async () => {
    const ok = mockManipulator(SIZE);
    ok.m.release = jest.fn();
    await processPoster('file:///f.jpg', { manipulator: ok.m, readBytes: ok.readBytes });
    expect(ok.m.release).toHaveBeenCalledTimes(1);
    const bad = mockManipulator(SIZE, { onRender: () => { throw new Error('x'); } });
    bad.m.release = jest.fn();
    await expect(processPoster('file:///f.jpg', { manipulator: bad.m, readBytes: bad.readBytes })).rejects.toBeInstanceOf(MediaError);
    expect(bad.m.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 a release that throws (sync or async) never changes the result', async () => {
    for (const rel of [() => { throw new Error('file:///secret'); }, async () => { throw new Error('file:///secret'); }]) {
      const { m, readBytes } = mockManipulator(SIZE);
      m.release = rel;
      await expect(processImage({ uri: 'file:///a.jpg' }, { manipulator: m, readBytes })).resolves.toMatchObject({ kind: 'image' });
    }
  });

  it('CL-96 a manipulator with no release hook works as before', async () => {
    const { m, readBytes } = mockManipulator(SIZE);
    await expect(processImage({ uri: 'file:///a.jpg' }, { manipulator: m, readBytes })).resolves.toMatchObject({ kind: 'image' });
  });
});
