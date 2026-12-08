// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-89 (preview): a 160 px JPEG of a picked image, made and read on the phone for the look-alike and blur arithmetic.
// Ported from the seed's preview test, then extended. Written first (red) by qa-tdd, 2026-11-28.
import type { Manipulator } from '../pipeline';
import { PREVIEW_LONG_EDGE, makePreviewBytes } from '../preview';

const manipulator = (w: number, h: number) => {
  const render = jest.fn(async (_img: unknown, size: { width: number; height: number }, _quality: number) => ({ uri: 'file:///cache/p.jpg', ...size }));
  const m: Manipulator = { load: jest.fn(async (uri: string) => ({ width: w, height: h, handle: uri })), render };
  return { m, render };
};

describe('CL-89 preview', () => {
  it('CL-89 renders a 160 px preview on the phone and returns its bytes', async () => {
    const { m, render } = manipulator(4032, 3024);
    const read = jest.fn(async () => new Uint8Array([1, 2, 3]));
    const bytes = await makePreviewBytes(m, read)('file:///pick/IMG_1.HEIC');
    expect(PREVIEW_LONG_EDGE).toBe(160);
    expect(render.mock.calls[0]![1]).toEqual({ width: 160, height: 120 });
    expect(render.mock.calls[0]![2]).toBe(0.7);
    expect(read).toHaveBeenCalledWith('file:///cache/p.jpg');
    expect(bytes).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('CL-89 a portrait image keeps its shape, and an image smaller than 160 px is not upscaled', async () => {
    const a = manipulator(3024, 4032);
    await makePreviewBytes(a.m, async () => new Uint8Array(1))('file:///p.jpg');
    expect(a.render.mock.calls[0]![1]).toEqual({ width: 120, height: 160 });
    const b = manipulator(100, 50);
    await makePreviewBytes(b.m, async () => new Uint8Array(1))('file:///p.jpg');
    expect(b.render.mock.calls[0]![1]).toEqual({ width: 100, height: 50 });
  });

  it('CL-101 a failing manipulator or reader rejects and says nothing about the uri', async () => {
    const m: Manipulator = { load: async () => { throw new Error('cannot open file:///private/SECRETNAME.heic'); }, render: jest.fn() };
    const r = await makePreviewBytes(m, async () => new Uint8Array(1))('file:///private/SECRETNAME.heic').then(() => null, (e: unknown) => e);
    expect(r).not.toBeNull();
    expect(String((r as Error).message)).not.toContain('SECRETNAME');
  });

  it('CL-89 nothing is logged', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));
    const { m } = manipulator(4032, 3024);
    await makePreviewBytes(m, async () => new Uint8Array(1))('file:///p.jpg');
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
