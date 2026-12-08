// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-96 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: the manipulator adapter over expo-image-manipulator. It decodes with the
// orientation applied, writes a fresh JPEG, and lets go of every native image ref it made, on success and on error.
// Written first (red) by qa-tdd, 2026-11-28.
const mockState: { ctxs: Array<Record<string, jest.Mock>>; outs: Array<Record<string, jest.Mock | number>>; failSave: boolean; failRender: boolean } = {
  ctxs: [], outs: [], failSave: false, failRender: false,
};
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  ImageManipulator: {
    manipulate: jest.fn((source: unknown) => {
      const ctx: Record<string, jest.Mock> = {};
      ctx.source = source as never;
      ctx.resize = jest.fn(() => ctx);
      ctx.renderAsync = jest.fn(async () => {
        if (mockState.failRender) throw new Error('render failed for file:///secret/in.heic');
        const out = {
          width: 3000, height: 4000, release: jest.fn(),
          saveAsync: jest.fn(async (o: { compress: number; format: string }) => {
            if (mockState.failSave) throw new Error('save failed for file:///secret/out.jpg');
            return { uri: 'file:///cache/ImageManipulator/out.jpg', width: 1500, height: 2000, saved: o };
          }),
        };
        mockState.outs.push(out);
        return out;
      });
      mockState.ctxs.push(ctx);
      return ctx;
    }),
  },
}), { virtual: true });
import { ImageManipulator } from 'expo-image-manipulator';
import { expoManipulator } from '../expoManipulator';

const manipulate = ImageManipulator.manipulate as unknown as jest.Mock;
beforeEach(() => {
  jest.clearAllMocks();
  mockState.ctxs.length = 0;
  mockState.outs.length = 0;
  mockState.failSave = false;
  mockState.failRender = false;
});

describe('CL-96 expoManipulator.load', () => {
  it('CL-96 decodes the uri through the manipulator and reports the upright size, keeping the native ref as the handle', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    expect(manipulate).toHaveBeenCalledWith('file:///in/a.jpg');
    expect(img.width).toBe(3000);
    expect(img.height).toBe(4000);
    expect(img.handle).toBe(mockState.outs[0]);
  });

  it('CL-96 a decode failure rejects and leaves nothing half-made', async () => {
    mockState.failRender = true;
    await expect(expoManipulator.load('file:///in/a.jpg')).rejects.toBeInstanceOf(Error);
    expect(mockState.outs).toHaveLength(0);
  });
});

describe('CL-96 expoManipulator.render', () => {
  it('CL-96 writes a JPEG at the asked quality and returns the saved uri and size', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    const out = await expoManipulator.render(img, { width: 1500, height: 2000 }, 0.82);
    const saved = mockState.outs[1]!.saveAsync as jest.Mock;
    expect(saved).toHaveBeenCalledWith({ compress: 0.82, format: 'jpeg' });
    expect(out).toEqual({ uri: 'file:///cache/ImageManipulator/out.jpg', width: 1500, height: 2000 });
  });

  it('CL-96 resizes only when the size differs from the loaded image', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    await expoManipulator.render(img, { width: 3000, height: 4000 }, 0.9);
    expect(mockState.ctxs[1]!.resize).not.toHaveBeenCalled();
    await expoManipulator.render(img, { width: 600, height: 800 }, 0.5);
    expect(mockState.ctxs[2]!.resize).toHaveBeenCalledWith({ width: 600, height: 800 });
  });

  it('CL-96 the ref made for the output is released on success, and the loaded image is left for the next render', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    await expoManipulator.render(img, { width: 1500, height: 2000 }, 0.82);
    expect(mockState.outs[1]!.release).toHaveBeenCalledTimes(1);
    expect(mockState.outs[0]!.release).not.toHaveBeenCalled();
    await expoManipulator.render(img, { width: 600, height: 800 }, 0.5);
    expect(mockState.outs[2]!.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 the output ref is released when saving fails, and the failure still rejects', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    mockState.failSave = true;
    await expect(expoManipulator.render(img, { width: 1500, height: 2000 }, 0.82)).rejects.toBeInstanceOf(Error);
    expect(mockState.outs[1]!.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 never logs, even when the dependency throws with a uri in its message', async () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));
    const img = await expoManipulator.load('file:///in/a.jpg');
    mockState.failSave = true;
    await expoManipulator.render(img, { width: 1500, height: 2000 }, 0.82).catch(() => undefined);
    mockState.failRender = true;
    await expoManipulator.load('file:///in/b.jpg').catch(() => undefined);
    for (const s of spies) expect(s).not.toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
