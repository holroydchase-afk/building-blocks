// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// VP-1..VP-7 VideoPlayer and VideoPoster. Written first (red). Carried from the seed app's video tests, with the decrypting and the
// video engine left to the app: the app hands in a `uri` and a `surface` component, so this layer adds no dependency.
//
// ===== CONTRACT =====
// VideoPlayer({ uri: string | null, failed?, onRetry, onClose, surface, errorLine?, loadingWords?, closeLabel?, closeText?, playLabel?, pauseLabel?,
//   soundOnLabel?, soundOffLabel?, retryLabel?, testID? }) in src/native/components/VideoPlayer.tsx. A full-screen Modal on the dark palette.
//   `uri` null = still getting it (loadingWords). `failed` or the surface's onError = errorLine (role alert) and a retry button that calls onRetry
//   and clears the surface error. Otherwise `surface` is mounted with { uri, playing, muted, onPlayingChange, onError }: starts playing with sound
//   (the person already tapped Play). Controls are word buttons: Pause/Play follows `playing`, sound off/on follows `muted`, Close always.
// VideoPoster({ image, onPlay, playLabel? = 'Play video', playText? = 'Play', onOpen?, openLabel?, still?, testID? }) in components/VideoPoster.tsx.
//   No onOpen: the whole poster is ONE button named playLabel with the word on it. With onOpen: the picture opens (openLabel) and a SEPARATE
//   sibling Play button sits over its corner (never nested). `still`: the picture only, nothing pressable.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Text } from 'react-native';
import { ThemeProvider, VideoPlayer, VideoPoster, type VideoSurfaceProps } from '..';
import { eachTheme, expectLabelled, expectScalable, expectTargets } from './modes';

const seen: { last: VideoSurfaceProps | null } = { last: null };
const Surface = (p: VideoSurfaceProps) => {
  React.useEffect(() => { seen.last = p; });
  return <Text>surface:{p.uri}:{p.playing ? 'playing' : 'paused'}:{p.muted ? 'muted' : 'sound'}</Text>;
};
const wrap = (props: Record<string, unknown> = {}) => {
  const p = { uri: 'file://v.mp4', onRetry: jest.fn(), onClose: jest.fn(), surface: Surface, ...props };
  render(<ThemeProvider><VideoPlayer {...(p as unknown as React.ComponentProps<typeof VideoPlayer>)} /></ThemeProvider>);
  return p;
};
beforeEach(() => { seen.last = null; });

describe('VP-1 loading, playing, failing', () => {
  it('with no uri yet it says it is getting the video ready and mounts no surface', () => {
    wrap({ uri: null, loadingWords: 'Getting the video ready…' });
    expect(screen.getByText('Getting the video ready…')).toBeTruthy();
    expect(seen.last).toBeNull();
  });
  it('with a uri it mounts the surface, playing with sound, and offers Pause and Sound off', () => {
    wrap();
    expect(screen.getByText('surface:file://v.mp4:playing:sound')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pause the video' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn sound off' })).toBeTruthy();
  });
  it('failed shows the error line as an alert with Try again, no surface', () => {
    const p = wrap({ failed: true, errorLine: 'This video will not play. Call Mom.' });
    expect(screen.getByText('This video will not play. Call Mom.')).toBeTruthy();
    expect(seen.last).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
  });
  it('the default error line is neutral', () => {
    wrap({ failed: true });
    expect(screen.getByText(/can.t play/i)).toBeTruthy();
  });
});

describe('VP-2 controls', () => {
  it('Pause pauses and the button becomes Play; Play plays again', () => {
    wrap();
    fireEvent.press(screen.getByRole('button', { name: 'Pause the video' }));
    expect(screen.getByText('surface:file://v.mp4:paused:sound')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Play the video' }));
    expect(screen.getByText('surface:file://v.mp4:playing:sound')).toBeTruthy();
  });
  it('the surface reporting it stopped flips the button to Play', () => {
    wrap();
    act(() => seen.last!.onPlayingChange(false));
    expect(screen.getByRole('button', { name: 'Play the video' })).toBeTruthy();
  });
  it('sound off mutes and the button becomes Turn sound on', () => {
    wrap();
    fireEvent.press(screen.getByRole('button', { name: 'Turn sound off' }));
    expect(screen.getByText('surface:file://v.mp4:playing:muted')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Turn sound on' }));
    expect(screen.getByText('surface:file://v.mp4:playing:sound')).toBeTruthy();
  });
  it('Close calls onClose, in every state', () => {
    for (const props of [{}, { uri: null }, { failed: true }]) {
      const p = wrap(props);
      fireEvent.press(screen.getByRole('button', { name: 'Close the video' }));
      expect(p.onClose).toHaveBeenCalledTimes(1);
      screen.unmount();
    }
  });
});

describe('VP-3 a surface error', () => {
  it('shows the error line and Try again; Try again calls onRetry and brings the surface back', () => {
    const p = wrap();
    act(() => seen.last!.onError());
    expect(screen.queryByText(/^surface:/)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(p.onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText('surface:file://v.mp4:playing:sound')).toBeTruthy();
  });
  it('a new uri starts playing again with sound, whatever the last one was set to', () => {
    const p = { onRetry: jest.fn(), onClose: jest.fn(), surface: Surface };
    const r = render(<ThemeProvider><VideoPlayer uri="file://a.mp4" {...p} /></ThemeProvider>);
    fireEvent.press(screen.getByRole('button', { name: 'Turn sound off' }));
    r.rerender(<ThemeProvider><VideoPlayer uri="file://b.mp4" {...p} /></ThemeProvider>);
    expect(screen.getByText('surface:file://b.mp4:playing:sound')).toBeTruthy();
  });
});

describe('VP-4 it is a full-screen modal on the dark palette', () => {
  it('renders in a visible Modal', () => {
    wrap({ testID: 'vp' });
    const modal = screen.UNSAFE_root.findAll((n) => (n.type as unknown as { displayName?: string; name?: string })?.displayName === 'Modal' || (n.type as unknown as { name?: string })?.name === 'Modal');
    expect(modal.length).toBeGreaterThan(0);
    expect(modal[0]!.props.visible).toBe(true);
  });
  it('button words are options', () => {
    // The kit's label-in-name rule: a label that holds the visible word is kept as the name.
    wrap({ pauseLabel: 'Pause this clip for now', soundOffLabel: 'Turn the sound off for this clip' });
    expect(screen.getByRole('button', { name: 'Pause this clip for now' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Turn the sound off for this clip' })).toBeTruthy();
  });
});

eachTheme('VP-5 VideoPlayer in every theme: labelled, scalable, targets',
  () => <VideoPlayer uri="file://v.mp4" onRetry={() => {}} onClose={() => {}} surface={Surface} />,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });

describe('VP-6 VideoPoster as one button', () => {
  const picture = <Text>the picture</Text>;
  it('with no onOpen the whole poster is one Play video button with the word on it', () => {
    const onPlay = jest.fn();
    render(<ThemeProvider><VideoPoster image={picture} onPlay={onPlay} /></ThemeProvider>);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getByText('Play')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Play video' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });
  it('with onOpen the picture opens and a separate sibling Play button plays, never nested', () => {
    const onPlay = jest.fn(); const onOpen = jest.fn();
    render(<ThemeProvider><VideoPoster image={picture} onPlay={onPlay} onOpen={onOpen} openLabel="Open the post" /></ThemeProvider>);
    expect(screen.getAllByRole('button')).toHaveLength(2);
    fireEvent.press(screen.getByRole('button', { name: 'Open the post' }));
    expect(onOpen).toHaveBeenCalledTimes(1); expect(onPlay).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Play video' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
    const open = screen.getByRole('button', { name: 'Open the post' }) as unknown as { findAll: (f: (n: unknown) => boolean) => { props: Record<string, unknown> }[] };
    expect(open.findAll((n) => (n as { props: Record<string, unknown> }).props?.accessibilityLabel === 'Play video')).toHaveLength(0);
  });
  it('still shows the picture only: nothing to press', () => {
    render(<ThemeProvider><VideoPoster image={picture} onPlay={() => {}} still /></ThemeProvider>);
    expect(screen.getByText('the picture')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('the Play words are options', () => {
    render(<ThemeProvider><VideoPoster image={picture} onPlay={() => {}} playLabel="Watch the clip" playText="Watch" /></ThemeProvider>);
    expect(screen.getByRole('button', { name: 'Watch the clip' })).toBeTruthy();
    expect(screen.getByText('Watch')).toBeTruthy();
  });
});

eachTheme('VP-7 VideoPoster in every theme: labelled, scalable, targets (both shapes)',
  () => <><VideoPoster image={<Text>a</Text>} onPlay={() => {}} /><VideoPoster image={<Text>b</Text>} onPlay={() => {}} onOpen={() => {}} openLabel="Open" /></>,
  (tree) => { expectLabelled(tree); expectScalable(tree); expectTargets(tree, 44); });

describe('QA-R1 a new video after a surface error', () => {
  it('shows the new video, not the old error', () => {
    const p = { onRetry: jest.fn(), onClose: jest.fn(), surface: Surface };
    const r = render(<ThemeProvider><VideoPlayer uri="file://a.mp4" {...p} /></ThemeProvider>);
    act(() => seen.last!.onError());
    expect(screen.queryByText(/^surface:/)).toBeNull();
    r.rerender(<ThemeProvider><VideoPlayer uri="file://b.mp4" {...p} /></ThemeProvider>);
    expect(screen.getByText('surface:file://b.mp4:playing:sound')).toBeTruthy();
  });
});

// VP-8 (queue issue 377, A11Y-CODE-FOLLOWUPS P3): the player asks React Native's Modal for portrait and landscape with
// `supportedOrientations`, which only iPhone and iPad read; Android's Modal ignores it and follows the app's own orientation setting.
// The smaller honest fix (no orientation dependency): keep the iOS option, say what Android does in the doc, and in a development
// build on Android warn once per app session (not per mount or render), never on iOS or the web, never in a production build.
describe('VP-8 orientation on Android: documented, and a one-time development warning', () => {
  const g = globalThis as unknown as { __DEV__: boolean };
  const realDev = g.__DEV__;
  let warn: jest.SpyInstance;
  beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { warn.mockRestore(); g.__DEV__ = realDev; jest.restoreAllMocks(); });

  /** A fresh copy of the library, so the once-per-session flag starts clean, rendered `times` times (mount, change file, unmount).
   *  The fresh copy brings its own React and React Native, so everything it renders (the surface too) comes from that copy. */
  const mountFresh = (os: 'ios' | 'android' | 'web', times = 1) => {
    const skip = process.env.RNTL_SKIP_AUTO_CLEANUP;
    process.env.RNTL_SKIP_AUTO_CLEANUP = 'true'; // the fresh testing library must not add hooks inside a test; each render is unmounted here
    try {
      jest.isolateModules(() => {
        const R = require('react') as typeof import('react');
        const RN = require('react-native') as typeof import('react-native');
        jest.replaceProperty(RN.Platform, 'OS', os);
        const lib = require('..') as typeof import('..');
        const rtl = require('@testing-library/react-native') as typeof import('@testing-library/react-native');
        const FreshSurface = (p: VideoSurfaceProps) => R.createElement(RN.Text, null, `surface:${p.uri}`);
        const player = (uri: string) => R.createElement(lib.ThemeProvider, null,
          R.createElement(lib.VideoPlayer, { uri, onRetry: () => {}, onClose: () => {}, surface: FreshSurface }));
        for (let i = 0; i < times; i++) {
          const r = rtl.render(player('file://v.mp4'));
          r.rerender(player('file://w.mp4'));
          r.unmount();
        }
      });
    } finally {
      if (skip === undefined) delete process.env.RNTL_SKIP_AUTO_CLEANUP; else process.env.RNTL_SKIP_AUTO_CLEANUP = skip;
    }
  };
  const orientationWarnings = () => warn.mock.calls.filter((c) => /VideoPlayer/.test(String(c[0])) && /orientation/i.test(String(c[0])));

  it('in a development build on Android it warns once per session, however many players open', () => {
    g.__DEV__ = true;
    mountFresh('android', 3);
    expect(orientationWarnings()).toHaveLength(1);
    const words = String(orientationWarnings()[0]![0]);
    expect(words).toMatch(/Android/);
    expect(words).toMatch(/supportedOrientations/);
    expect(words).toMatch(/app's own orientation/i);
  });
  it('never warns on iOS or the web, where there is nothing to say', () => {
    g.__DEV__ = true;
    mountFresh('ios', 2);
    mountFresh('web', 2);
    expect(orientationWarnings()).toHaveLength(0);
  });
  it('never warns in a production build on Android', () => {
    g.__DEV__ = false;
    mountFresh('android', 2);
    expect(orientationWarnings()).toHaveLength(0);
  });
  it('still asks the Modal for portrait and landscape, which iPhone and iPad honour', () => {
    wrap();
    const modal = screen.UNSAFE_root.findAll((n) => (n.type as unknown as { displayName?: string; name?: string })?.displayName === 'Modal' || (n.type as unknown as { name?: string })?.name === 'Modal');
    expect(modal[0]!.props.supportedOrientations).toEqual(['portrait', 'landscape']);
  });
  it('the doc says what Android does and that it warns once in development, so behaviour and docs agree', () => {
    const fs = require('fs') as typeof import('fs');
    const path = require('path') as typeof import('path');
    const doc = fs.readFileSync(path.join(__dirname, '../../../docs/components/VideoPlayer.md'), 'utf8');
    const androidLine = doc.split('\n').find((l) => /Android/.test(l) && /orientation/i.test(l));
    expect(androidLine).toBeDefined();
    expect(androidLine).toMatch(/ignores/);
    expect(androidLine).toMatch(/app's own orientation/i);
    expect(androidLine).toMatch(/warns once/i);
  });
});
