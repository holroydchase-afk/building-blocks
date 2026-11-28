// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-96 (docs/product/SPEC-MEDIA-LAYER.md), PR 2: makePoster grabs one frame of a video with expo-video and writes it as a
// local JPEG with expo-image-manipulator. The frame, the image ref and the player are released on success and on every
// error; the uri is never logged; on the web it returns null instead of throwing to the caller of prepareItem.
// Written first (red) by qa-tdd, 2026-11-28.
const mockState: { player: Record<string, jest.Mock>; frame: Record<string, jest.Mock>; img: Record<string, jest.Mock>; frames: unknown[]; failThumbs: boolean; failRender: boolean; failSave: boolean; failPlayer: boolean } = {
  player: {}, frame: {}, img: {}, frames: [], failThumbs: false, failRender: false, failSave: false, failPlayer: false,
};
jest.mock('expo-video', () => ({
  createVideoPlayer: jest.fn(() => {
    if (mockState.failPlayer) throw new Error('video thumbnails are not supported here: file:///picked/clip.mov');
    mockState.player.release = jest.fn();
    mockState.player.generateThumbnailsAsync = jest.fn(async () => {
      if (mockState.failThumbs) throw new Error('generator failed for file:///picked/clip.mov');
      return mockState.frames;
    });
    return mockState.player;
  }),
}), { virtual: true });
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: {
    manipulate: jest.fn(() => ({
      renderAsync: jest.fn(async () => {
        if (mockState.failRender) throw new Error('render failed');
        mockState.img.release = jest.fn();
        mockState.img.saveAsync = jest.fn(async () => {
          if (mockState.failSave) throw new Error('save failed for file:///cache/frame.jpg');
          return { uri: 'file:///cache/VideoThumbnails/frame.jpg' };
        });
        return mockState.img;
      }),
    })),
  },
}), { virtual: true });
import { Platform } from 'react-native';
import { ImageManipulator } from 'expo-image-manipulator';
import { createVideoPlayer } from 'expo-video';
import { makePoster } from '../expoPoster';

const URI = 'file:///picked/clip.mov';
const quiet = () => (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => jest.spyOn(console, k).mockImplementation(() => {}));

beforeEach(() => {
  jest.clearAllMocks();
  mockState.player = {};
  mockState.img = {};
  mockState.frame = { release: jest.fn() };
  mockState.frames = [mockState.frame];
  mockState.failThumbs = false;
  mockState.failRender = false;
  mockState.failSave = false;
  mockState.failPlayer = false;
});
afterEach(() => jest.restoreAllMocks());

describe('CL-96 makePoster', () => {
  it('CL-96 asks the player for the frame at atMs in seconds and returns the saved JPEG uri', async () => {
    const uri = await makePoster(URI, 1000);
    expect(createVideoPlayer).toHaveBeenCalledWith(URI);
    expect(mockState.player.generateThumbnailsAsync).toHaveBeenCalledWith(1);
    expect(ImageManipulator.manipulate).toHaveBeenCalledWith(mockState.frame);
    expect(mockState.img.saveAsync).toHaveBeenCalledWith({ compress: 0.9, format: 'jpeg' });
    expect(uri).toBe('file:///cache/VideoThumbnails/frame.jpg');
  });

  it('CL-96 the first frame of a short clip is asked for at 0 s', async () => {
    await makePoster(URI, 0);
    expect(mockState.player.generateThumbnailsAsync).toHaveBeenCalledWith(0);
  });

  it('CL-96 on success the image ref, the frame and the player are each released once', async () => {
    await makePoster(URI, 1000);
    expect(mockState.img.release).toHaveBeenCalledTimes(1);
    expect(mockState.frame.release).toHaveBeenCalledTimes(1);
    expect(mockState.player.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 when no frame comes back it returns null and still releases the player', async () => {
    mockState.frames = [];
    await expect(makePoster(URI, 1000)).resolves.toBeNull();
    expect(mockState.player.release).toHaveBeenCalledTimes(1);
    expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
  });

  it('CL-96 when the player cannot make thumbnails the player is released and the error is not turned into a uri', async () => {
    mockState.failThumbs = true;
    await expect(makePoster(URI, 1000)).rejects.toBeInstanceOf(Error);
    expect(mockState.player.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 when the frame cannot be rendered, the frame and the player are released', async () => {
    mockState.failRender = true;
    await expect(makePoster(URI, 1000)).rejects.toBeInstanceOf(Error);
    expect(mockState.frame.release).toHaveBeenCalledTimes(1);
    expect(mockState.player.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 when saving fails, the image ref, the frame and the player are all released', async () => {
    mockState.failSave = true;
    await expect(makePoster(URI, 1000)).rejects.toBeInstanceOf(Error);
    expect(mockState.img.release).toHaveBeenCalledTimes(1);
    expect(mockState.frame.release).toHaveBeenCalledTimes(1);
    expect(mockState.player.release).toHaveBeenCalledTimes(1);
  });

  it('CL-96 never logs, on success or on any failure, so the uri cannot reach a console', async () => {
    const spies = quiet();
    await makePoster(URI, 1000);
    for (const f of ['failThumbs', 'failRender', 'failSave'] as const) {
      mockState[f] = true;
      await makePoster(URI, 1000).catch(() => undefined);
      mockState[f] = false;
    }
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it('CL-96 on the web it returns null instead of throwing, whether the player is refused or not, and logs nothing', async () => {
    const spies = quiet();
    jest.replaceProperty(Platform, 'OS', 'web');
    mockState.failPlayer = true;
    await expect(makePoster(URI, 1000)).resolves.toBeNull();
    mockState.failPlayer = false;
    mockState.failThumbs = true;
    await expect(makePoster(URI, 1000)).resolves.toBeNull();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it('CL-96 a player that was made is released even when the web path gives null', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    mockState.failThumbs = true;
    await makePoster(URI, 1000);
    if (mockState.player.release) expect(mockState.player.release).toHaveBeenCalledTimes(1);
  });
});
