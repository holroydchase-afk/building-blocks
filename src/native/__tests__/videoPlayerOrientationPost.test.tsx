// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VP-8 post-build (qa-tdd, queue issue 377): what the build revealed. The Android orientation warning lives in a module-level
// once-per-session flag and runs from a mount effect, guarded by Platform.OS and `typeof __DEV__`. These tests pin the paths the
// build chose: warn on opening a player (not on importing the library), stay quiet when __DEV__ is missing, warn once under
// StrictMode's doubled effects, warn in every state the player opens in, keep the player fully usable on Android, use
// console.warn (never console.error, which shows a red screen in development), and never echo the video's address.
import type { VideoSurfaceProps } from '..';

type Fresh = {
  R: typeof import('react');
  RN: typeof import('react-native');
  lib: typeof import('..');
  rtl: typeof import('@testing-library/react-native');
};

const g = globalThis as unknown as { __DEV__: boolean | undefined };
const realDev = g.__DEV__;
let warn: jest.SpyInstance;
let error: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => { warn.mockRestore(); error.mockRestore(); g.__DEV__ = realDev; jest.restoreAllMocks(); });

/** A fresh copy of the library on the given platform, so the once-per-session flag starts clean. The fresh copy brings its own React,
 *  React Native and testing library, so everything rendered inside `body` must come from it. Each render must be unmounted by `body`. */
const fresh = (os: 'ios' | 'android' | 'web', body: (f: Fresh) => void) => {
  const skip = process.env.RNTL_SKIP_AUTO_CLEANUP;
  process.env.RNTL_SKIP_AUTO_CLEANUP = 'true';
  try {
    jest.isolateModules(() => {
      const R = require('react') as typeof import('react');
      const RN = require('react-native') as typeof import('react-native');
      jest.replaceProperty(RN.Platform, 'OS', os);
      const lib = require('..') as typeof import('..');
      const rtl = require('@testing-library/react-native') as typeof import('@testing-library/react-native');
      body({ R, RN, lib, rtl });
    });
  } finally {
    if (skip === undefined) delete process.env.RNTL_SKIP_AUTO_CLEANUP; else process.env.RNTL_SKIP_AUTO_CLEANUP = skip;
  }
};
const player = ({ R, RN, lib }: Fresh, props: Record<string, unknown> = {}) => {
  const Surface = (p: VideoSurfaceProps) => R.createElement(RN.Text, null, `surface:${p.uri}`);
  return R.createElement(lib.ThemeProvider, null, R.createElement(lib.VideoPlayer, {
    uri: 'file://private/grandma-birthday.mp4', onRetry: () => {}, onClose: () => {}, surface: Surface, ...props,
  } as unknown as Parameters<typeof lib.VideoPlayer>[0]));
};
const isOrientation = (c: unknown[]) => /VideoPlayer/.test(String(c[0])) && /orientation/i.test(String(c[0]));
const orientationWarnings = () => warn.mock.calls.filter(isOrientation);

describe('VP-8 post: when the Android development warning fires', () => {
  it('importing the library on Android without opening a player says nothing (the warning is about opening one)', () => {
    g.__DEV__ = true;
    fresh('android', () => { /* imported only */ });
    expect(orientationWarnings()).toHaveLength(0);
  });
  it('with __DEV__ missing on Android (another bundler) it stays quiet and the player still opens', () => {
    g.__DEV__ = undefined;
    fresh('android', (f) => {
      const r = f.rtl.render(player(f));
      expect(r.getByRole('button', { name: /close/i })).toBeTruthy();
      r.unmount();
    });
    expect(orientationWarnings()).toHaveLength(0);
  });
  it('under React StrictMode, whose effects run twice in development, it still warns once', () => {
    g.__DEV__ = true;
    fresh('android', (f) => {
      const r = f.rtl.render(f.R.createElement(f.R.StrictMode, null, player(f)));
      r.unmount();
    });
    expect(orientationWarnings()).toHaveLength(1);
  });
  it.each([
    ['still getting the video (uri null)', { uri: null }],
    ['failed', { failed: true, errorLine: 'This video will not play.' }],
  ])('opening the player while %s on Android warns once too', (_state, props) => {
    g.__DEV__ = true;
    fresh('android', (f) => { const r = f.rtl.render(player(f, props)); r.unmount(); });
    expect(orientationWarnings()).toHaveLength(1);
  });
});

describe('VP-8 post: what the warning is, and what it is not', () => {
  it('is a console.warn, never a console.error (which shows a red screen in development)', () => {
    g.__DEV__ = true;
    fresh('android', (f) => { const r = f.rtl.render(player(f)); r.unmount(); });
    expect(orientationWarnings()).toHaveLength(1);
    expect(error.mock.calls.filter(isOrientation)).toHaveLength(0);
  });
  it("never echoes the video's address, which can name a private family file", () => {
    g.__DEV__ = true;
    fresh('android', (f) => { const r = f.rtl.render(player(f)); r.unmount(); });
    const words = orientationWarnings().map((c) => c.map(String).join(' ')).join('\n');
    expect(words).not.toMatch(/grandma|birthday|file:\/\//i);
  });
});

describe('VP-8 post: the player on Android is unchanged apart from the warning', () => {
  it('on Android in development every control is there, Close calls onClose, and the Modal still gets the orientations', () => {
    g.__DEV__ = true;
    const onClose = jest.fn();
    fresh('android', (f) => {
      const r = f.rtl.render(player(f, { onClose }));
      expect(r.getByText('surface:file://private/grandma-birthday.mp4')).toBeTruthy();
      expect(r.getByRole('button', { name: 'Pause the video' })).toBeTruthy();
      expect(r.getByRole('button', { name: 'Turn sound off' })).toBeTruthy();
      f.rtl.fireEvent.press(r.getByRole('button', { name: /close/i }));
      const modal = r.UNSAFE_root.findAll((n) => (n.type as unknown as { displayName?: string })?.displayName === 'Modal'
        || (n.type as unknown as { name?: string })?.name === 'Modal');
      expect(modal[0]!.props.supportedOrientations).toEqual(['portrait', 'landscape']);
      r.unmount();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('in a production build on Android the player opens and plays with no console output of its own', () => {
    g.__DEV__ = false;
    fresh('android', (f) => {
      const r = f.rtl.render(player(f));
      expect(r.getByText('surface:file://private/grandma-birthday.mp4')).toBeTruthy();
      r.unmount();
    });
    expect(warn.mock.calls.filter((c) => /VideoPlayer/.test(String(c[0])))).toHaveLength(0);
    expect(error.mock.calls.filter((c) => /VideoPlayer/.test(String(c[0])))).toHaveLength(0);
  });
});
