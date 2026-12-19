// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-EM (queue item 21, Dec 19, coverage floor): media/expo/expoManipulator.ts was among the ten lowest-covered source
// files (functions 67%): release, the step the pipeline calls to let go of the loaded image, was never run.
const mockOut = { width: 10, height: 20, release: jest.fn(), saveAsync: jest.fn() };
jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { JPEG: 'jpeg' },
  ImageManipulator: { manipulate: jest.fn(() => ({ resize: jest.fn(), renderAsync: jest.fn(async () => mockOut) })) },
}), { virtual: true });
import { expoManipulator } from '../expoManipulator';

beforeEach(() => { mockOut.release.mockClear(); });

describe('COV-EM-1 expoManipulator.release', () => {
  it('COV-EM-1 releases the native ref that load made, once', async () => {
    const img = await expoManipulator.load('file:///in/a.jpg');
    expect(mockOut.release).not.toHaveBeenCalled();
    expoManipulator.release!(img);
    expect(mockOut.release).toHaveBeenCalledTimes(1);
  });

  it('COV-EM-1 releases exactly the handle it is given', () => {
    const handle = { release: jest.fn() };
    expoManipulator.release!({ width: 1, height: 1, handle });
    expect(handle.release).toHaveBeenCalledTimes(1);
    expect(mockOut.release).not.toHaveBeenCalled();
  });
});
