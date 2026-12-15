// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-FIX-1..4 (docs/product/A11Y-CODE-FOLLOWUPS.md, P1): status words a screen reader never heard. Written first (red) by
// qa-tdd, 2026-12-15. This file covers iPhone and Android (AccessibilityInfo); the web live region is in a11yAnnounceWeb.test.tsx.
// Platform comes from the ThemeProvider `os` prop. Both directions: where the words must be announced, and where they must not
// (Android keeps its live region for Loading and UploadStatus; same words again are not read twice; nothing while playing).
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { Loading, Spinner, ThemeProvider, UploadStatus, VideoPlayer, type UploadStatusJob, type VideoSurfaceProps } from '..';

type OS = 'ios' | 'android' | 'web';
let say: jest.SpyInstance;
beforeEach(() => { say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {}); });
afterEach(() => { say.mockRestore(); });

const In = ({ os, children }: { os: OS; children: React.ReactNode }) => <ThemeProvider os={os}>{children}</ThemeProvider>;
/** Walks up from a node and reports the first live region value on it or an ancestor. */
const liveOf = (n: ReturnType<typeof screen.getByText> | null): string | undefined => {
  for (let p = n; p; p = p.parent) {
    const v = p.props?.accessibilityLiveRegion ?? p.props?.['aria-live'];
    if (v) return String(v);
  }
  return undefined;
};

describe('A11Y-FIX-1 Loading announces its words on iPhone', () => {
  it('A11Y-FIX-1 iPhone: the words are announced once when Loading appears, not again on a re-render with the same words', () => {
    const t = render(<In os="ios"><Loading words="Loading your list" /></In>);
    t.rerender(<In os="ios"><Loading words="Loading your list" /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith('Loading your list');
  });
  it('A11Y-FIX-1 iPhone: new words are announced again', () => {
    const t = render(<In os="ios"><Loading words="Loading your list" /></In>);
    t.rerender(<In os="ios"><Loading words="Almost there" /></In>);
    expect(say).toHaveBeenCalledTimes(2);
    expect(say).toHaveBeenLastCalledWith('Almost there');
  });
  it('A11Y-FIX-1 Android: no explicit announcement; the polite live region stays', () => {
    render(<In os="android"><Loading words="Loading your list" /></In>);
    expect(say).not.toHaveBeenCalled();
    expect(liveOf(screen.getByText('Loading your list'))).toBe('polite');
  });
  it('A11Y-FIX-1 web: does not lean on announceForAccessibility (a no-op in react-native-web)', () => {
    render(<In os="web"><Loading words="Loading your list" /></In>);
    expect(say).not.toHaveBeenCalled();
    expect(screen.getByText('Loading your list')).toBeTruthy();
  });
});

describe('A11Y-FIX-2 Spinner keeps the iPhone announcement and stops leaning on the web no-op', () => {
  it('A11Y-FIX-2 iPhone: the label is still announced once on mount (CG-8.1)', () => {
    const t = render(<In os="ios"><Spinner label="Loading messages" /></In>);
    t.rerender(<In os="ios"><Spinner label="Loading messages" /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith('Loading messages');
  });
  it('A11Y-FIX-2 Android: no explicit announcement; the live region reads it', () => {
    render(<In os="android"><Spinner label="Loading messages" testID="sp" /></In>);
    expect(say).not.toHaveBeenCalled();
    expect(screen.getByTestId('sp').props.accessibilityLiveRegion).toBe('polite');
  });
  it('A11Y-FIX-2 web: announceForAccessibility (a no-op there) is not the route', () => {
    render(<In os="web"><Spinner label="Loading messages" /></In>);
    expect(say).not.toHaveBeenCalled();
  });
});

const job = (over: Partial<UploadStatusJob> & { id: string }): UploadStatusJob => ({
  state: 'uploading', items: [{}], progress: { done: 0, total: 1 }, ...over,
});
const queue = (done = 0, total = 3) => ({ batchProgress: jest.fn(() => ({ done, total })), retry: jest.fn(), remove: jest.fn() });

describe('A11Y-FIX-3 UploadStatus announces its headline words on iPhone', () => {
  it('A11Y-FIX-3 iPhone: the batch line is announced when the list appears', () => {
    render(<In os="ios"><UploadStatus jobs={[job({ id: 'a', batchId: 'b1' })]} queue={queue(0, 3)} /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(String(say.mock.calls[0]?.[0])).toContain('Sending 1 of 3 items…');
  });
  it('A11Y-FIX-3 iPhone: a re-render with the same words is not announced again', () => {
    const jobs = [job({ id: 'a', batchId: 'b1' })];
    const t = render(<In os="ios"><UploadStatus jobs={jobs} queue={queue(0, 3)} /></In>);
    t.rerender(<In os="ios"><UploadStatus jobs={[...jobs]} queue={queue(0, 3)} /></In>);
    t.rerender(<In os="ios"><UploadStatus jobs={[...jobs]} queue={queue(0, 3)} notice="Keep the app open" /></In>);
    expect(say).toHaveBeenCalledTimes(1);
  });
  it('A11Y-FIX-3 iPhone: progress that changes the words is announced again', () => {
    const jobs = [job({ id: 'a', batchId: 'b1' })];
    const t = render(<In os="ios"><UploadStatus jobs={jobs} queue={queue(0, 3)} /></In>);
    t.rerender(<In os="ios"><UploadStatus jobs={jobs} queue={queue(1, 3)} /></In>);
    expect(say).toHaveBeenCalledTimes(2);
    expect(String(say.mock.calls[1]?.[0])).toContain('Sending 2 of 3 items…');
  });
  it('A11Y-FIX-3 iPhone: a batch card and a job card make ONE announcement carrying both lines', () => {
    render(<In os="ios"><UploadStatus jobs={[job({ id: 'a', batchId: 'b1' }), job({ id: 's' })]} queue={queue(0, 3)} /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    const words = String(say.mock.calls[0]?.[0]);
    expect(words).toContain('Sending 1 of 3 items…');
    expect(words).toContain('1 item: Sending…');
  });
  it('A11Y-FIX-3 iPhone: a job that fails is announced with its new line', () => {
    const t = render(<In os="ios"><UploadStatus jobs={[job({ id: 's' })]} queue={queue()} /></In>);
    t.rerender(<In os="ios"><UploadStatus jobs={[job({ id: 's', state: 'failed' })]} queue={queue()} /></In>);
    expect(say).toHaveBeenCalledTimes(2);
    expect(String(say.mock.calls[1]?.[0])).toContain("1 item: Didn't send");
  });
  it('A11Y-FIX-3 iPhone: nothing unfinished renders nothing and announces nothing', () => {
    const t = render(<In os="ios"><UploadStatus jobs={[job({ id: 'a', state: 'published' })]} queue={queue()} /></In>);
    expect(t.toJSON()).toBeNull();
    expect(say).not.toHaveBeenCalled();
  });
  it('A11Y-FIX-3 Android: no explicit announcement; the polite live region stays', () => {
    render(<In os="android"><UploadStatus jobs={[job({ id: 'a', batchId: 'b1' })]} queue={queue(0, 3)} testID="us" /></In>);
    expect(say).not.toHaveBeenCalled();
    expect(screen.getByTestId('us').props.accessibilityLiveRegion).toBe('polite');
  });
  it('A11Y-FIX-3 web: announceForAccessibility (a no-op there) is not the route', () => {
    render(<In os="web"><UploadStatus jobs={[job({ id: 'a', batchId: 'b1' })]} queue={queue(0, 3)} /></In>);
    expect(say).not.toHaveBeenCalled();
  });
});

const Surface = (p: VideoSurfaceProps) => (
  <Text onPress={p.onError} accessibilityRole="button" accessibilityLabel="break the surface">surface:{p.uri}</Text>
);
const player = (os: OS, props: Record<string, unknown> = {}) => (
  <In os={os}>
    <VideoPlayer {...({ uri: 'file://v.mp4', onRetry: () => {}, onClose: () => {}, surface: Surface, ...props } as unknown as React.ComponentProps<typeof VideoPlayer>)} />
  </In>
);

describe('A11Y-FIX-4 VideoPlayer announces its error line', () => {
  for (const os of ['ios', 'android'] as const) {
    it(`A11Y-FIX-4 ${os}: entering the error state (failed) announces the error line once`, () => {
      const t = render(player(os, { failed: true }));
      t.rerender(player(os, { failed: true }));
      expect(say).toHaveBeenCalledTimes(1);
      expect(say).toHaveBeenCalledWith("This video can't play right now.");
    });
    it(`A11Y-FIX-4 ${os}: a surface error mid-playback announces the custom error line`, () => {
      render(player(os, { errorLine: 'The video stopped.' }));
      expect(say).not.toHaveBeenCalled();
      act(() => { fireEvent.press(screen.getByLabelText('break the surface')); });
      expect(say).toHaveBeenCalledTimes(1);
      expect(say).toHaveBeenCalledWith('The video stopped.');
    });
  }
  it('A11Y-FIX-4 iPhone: failing again after Try again is announced again', () => {
    const t = render(player('ios', { failed: true }));
    t.rerender(player('ios', { failed: false }));
    t.rerender(player('ios', { failed: true }));
    expect(say).toHaveBeenCalledTimes(2);
  });
  it('A11Y-FIX-4 nothing is announced while loading or playing', () => {
    render(player('ios', { uri: null }));
    render(player('android'));
    expect(say).not.toHaveBeenCalled();
  });
  it('A11Y-FIX-4 the error line sits in an assertive live region (Android reads it) and keeps the alert role', () => {
    render(player('android', { failed: true }));
    const line = screen.getByText("This video can't play right now.");
    expect(liveOf(line)).toBe('assertive');
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  it('A11Y-FIX-4 the assertive region holds only the error line, not the Try again button', () => {
    render(player('android', { failed: true }));
    const line = screen.getByText("This video can't play right now.");
    let region: typeof line | null = line;
    while (region && !region.props?.accessibilityLiveRegion) region = region.parent;
    expect(region).not.toBeNull();
    expect(region!.findAll((n) => n.props?.accessibilityRole === 'button' || n.props?.role === 'button')).toEqual([]);
  });
  it('A11Y-FIX-4 web: announceForAccessibility (a no-op there) is not the route', () => {
    render(player('web', { failed: true }));
    expect(say).not.toHaveBeenCalled();
  });
});

describe('A11Y-FIX-1 empty words', () => {
  it('A11Y-FIX-1 iPhone: empty words announce nothing; the words are announced once they arrive', () => {
    const t = render(<In os="ios"><Loading words="" /></In>);
    expect(say).not.toHaveBeenCalled();
    t.rerender(<In os="ios"><Loading words="Loading your list" /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(say).toHaveBeenCalledWith('Loading your list');
  });
});

describe('A11Y-FIX-3 waiting batch', () => {
  it('A11Y-FIX-3 iPhone: a batch that is waiting to send the rest is announced with its waiting line', () => {
    const jobs = [job({ id: 'a', batchId: 'b1', state: 'published' }), job({ id: 'b', batchId: 'b1', state: 'failed-retryable' })];
    render(<In os="ios"><UploadStatus jobs={jobs} queue={queue(1, 3)} /></In>);
    expect(say).toHaveBeenCalledTimes(1);
    expect(String(say.mock.calls[0]?.[0])).toContain('Sent 1 of 3 items. Waiting to send the rest.');
  });
});

// Post-build (qa-tdd, 2026-12-15): what the fix diff revealed.
describe('A11Y-FIX post-build: iPhone and Android edges', () => {
  it('A11Y-FIX-1 iPhone and Android keep the polite live region on Loading (only the web drops it)', () => {
    for (const os of ['ios', 'android'] as const) {
      const t = render(<In os={os}><Loading words="Loading your list" /></In>);
      expect(liveOf(screen.getByText('Loading your list'))).toBe('polite');
      t.unmount();
    }
  });
  it('A11Y-FIX-3 iPhone: the announcement uses the app title and words, exactly as the cards show them', () => {
    render(<In os="ios"><UploadStatus jobs={[job({ id: 's', items: [{}, {}] })]} queue={queue()} titleFor={() => 'Trip notes'}
      words={{ sending: 'Uploading' }} /></In>);
    expect(screen.getByText('Trip notes: Uploading…')).toBeTruthy();
    expect(say).toHaveBeenCalledWith('Trip notes: Uploading…');
  });
  it('A11Y-FIX-3 iPhone: a job leaving the list (sent) changes the words and announces what is left', () => {
    const t = render(<In os="ios"><UploadStatus jobs={[job({ id: 's' }), job({ id: 't', state: 'draft' })]} queue={queue()} /></In>);
    t.rerender(<In os="ios"><UploadStatus jobs={[job({ id: 's', state: 'published' }), job({ id: 't', state: 'draft' })]} queue={queue()} /></In>);
    expect(say).toHaveBeenCalledTimes(2);
    expect(say).toHaveBeenLastCalledWith('1 item: Getting ready…');
  });
  it('A11Y-FIX-3 iPhone: a batch at 0 of 1 never reads "0 of"', () => {
    render(<In os="ios"><UploadStatus jobs={[job({ id: 'a', batchId: 'b1' })]} queue={queue(0, 1)} /></In>);
    expect(String(say.mock.calls[0]?.[0])).not.toMatch(/\b0 of\b/);
  });
  it('A11Y-FIX-4 iPhone: new error words while still failed are announced; the same words are not', () => {
    const t = render(player('ios', { failed: true, errorLine: 'No connection.' }));
    t.rerender(player('ios', { failed: true, errorLine: 'No connection.' }));
    t.rerender(player('ios', { failed: true, errorLine: 'The file is damaged.' }));
    expect(say).toHaveBeenCalledTimes(2);
    expect(say).toHaveBeenLastCalledWith('The file is damaged.');
  });
  it('A11Y-FIX-4 a different file after an error starts clean and says nothing until it fails', () => {
    render(player('ios'));
    act(() => { fireEvent.press(screen.getByLabelText('break the surface')); });
    expect(say).toHaveBeenCalledTimes(1);
    screen.rerender(player('ios', { uri: 'file://w.mp4' }));
    expect(say).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
