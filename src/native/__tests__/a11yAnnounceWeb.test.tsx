// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A11Y-FIX-1..4 on the web (docs/product/A11Y-CODE-FOLLOWUPS.md, P1). Written first (red) by qa-tdd, 2026-12-15.
// react-native-web's announceForAccessibility does nothing, and a live region that mounts already filled is not read, so the
// words must reach a live region in the page whose text changes AFTER the region exists. These tests read the real DOM
// (a jsdom page set as the global document; the RN jest preset cannot run under the jsdom environment itself): one shared, visually hidden role=status region, created empty, filled on a short timer, cleared and rewritten
// for a repeat of the same words. Fake timers; the region is removed between tests so each starts from a clean page.
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { JSDOM } from 'jsdom';
import { Loading, Spinner, ThemeProvider, UploadStatus, VideoPlayer, type UploadStatusJob, type VideoSurfaceProps } from '..';

const Web = ({ children }: { children: React.ReactNode }) => <ThemeProvider os="web">{children}</ThemeProvider>;
const regions = () => Array.from(document.querySelectorAll('[role="status"][aria-live="polite"]'));
const region = () => regions()[0] as HTMLElement | undefined;
const later = () => act(() => { jest.advanceTimersByTime(1000); });

const g = globalThis as { document?: Document };
let document: Document;
beforeEach(() => {
  jest.useFakeTimers();
  document = new JSDOM('<!doctype html><html><body></body></html>').window.document;
  g.document = document;
  jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
});
afterEach(() => { delete g.document; jest.useRealTimers(); jest.restoreAllMocks(); });

describe('A11Y-FIX-2 Spinner on the web reaches a live region', () => {
  it('A11Y-FIX-2 the region exists and is empty first, then the label is written into it', () => {
    render(<Web><Spinner label="Loading messages" /></Web>);
    const r = region();
    expect(r).toBeDefined();
    expect(r!.textContent).toBe('');
    later();
    expect(region()!.textContent).toBe('Loading messages');
  });
  it('A11Y-FIX-2 the region is polite, atomic, off screen and never takes focus', () => {
    render(<Web><Spinner label="Loading messages" /></Web>);
    later();
    const r = region()!;
    expect(r.getAttribute('aria-atomic')).toBe('true');
    expect(r.hasAttribute('tabindex')).toBe(false);
    expect(r.style.position).toBe('absolute');
    expect(r.style.width).toBe('1px');
    expect(r.style.height).toBe('1px');
    expect(r.style.overflow).toBe('hidden');
    expect(r.parentElement).toBe(document.body);
  });
  it('A11Y-FIX-2 two spinners share ONE region', () => {
    render(<Web><Spinner label="Loading messages" /><Spinner label="Loading people" /></Web>);
    later();
    expect(regions()).toHaveLength(1);
  });
  it('A11Y-FIX-2 the same label again (a new spinner) is cleared then rewritten, so it is heard again', () => {
    const t = render(<Web><Spinner label="Loading messages" /></Web>);
    later();
    t.unmount();
    render(<Web><Spinner label="Loading messages" /></Web>);
    expect(region()!.textContent).toBe('');
    later();
    expect(region()!.textContent).toBe('Loading messages');
  });
  it('A11Y-FIX-2 if the page removed the region, the next announcement makes a new one', () => {
    render(<Web><Spinner label="Loading messages" /></Web>);
    later();
    document.body.innerHTML = '';
    render(<Web><Spinner label="Loading people" /></Web>);
    later();
    expect(regions()).toHaveLength(1);
    expect(region()!.textContent).toBe('Loading people');
  });
});

describe('A11Y-FIX-1 Loading on the web reaches a live region', () => {
  it('A11Y-FIX-1 the words are written into the region after it exists', () => {
    render(<Web><Loading words="Loading your list" /></Web>);
    expect(region()?.textContent).toBe('');
    later();
    expect(region()!.textContent).toBe('Loading your list');
  });
  it('A11Y-FIX-1 new words replace the old; the same words on a re-render are not written again', () => {
    const t = render(<Web><Loading words="Loading your list" /></Web>);
    later();
    t.rerender(<Web><Loading words="Almost there" /></Web>);
    later();
    expect(region()!.textContent).toBe('Almost there');
    region()!.textContent = 'sentinel';
    t.rerender(<Web><Loading words="Almost there" /></Web>);
    later();
    expect(region()!.textContent).toBe('sentinel');
  });
});

const job = (over: Partial<UploadStatusJob> & { id: string }): UploadStatusJob => ({
  state: 'uploading', items: [{}], progress: { done: 0, total: 1 }, ...over,
});
const queue = (done = 0, total = 3) => ({ batchProgress: jest.fn(() => ({ done, total })), retry: jest.fn(), remove: jest.fn() });

describe('A11Y-FIX-3 UploadStatus on the web reaches a live region', () => {
  it('A11Y-FIX-3 the headline words are written into the region, and rewritten when progress changes them', () => {
    const jobs = [job({ id: 'a', batchId: 'b1' })];
    const t = render(<Web><UploadStatus jobs={jobs} queue={queue(0, 3)} /></Web>);
    later();
    expect(region()!.textContent).toContain('Sending 1 of 3 items…');
    t.rerender(<Web><UploadStatus jobs={jobs} queue={queue(2, 3)} /></Web>);
    later();
    expect(region()!.textContent).toContain('Sending 3 of 3 items…');
  });
  it('A11Y-FIX-3 the same words on a re-render are not written again', () => {
    const jobs = [job({ id: 'a', batchId: 'b1' })];
    const t = render(<Web><UploadStatus jobs={jobs} queue={queue(0, 3)} /></Web>);
    later();
    region()!.textContent = 'sentinel';
    t.rerender(<Web><UploadStatus jobs={[...jobs]} queue={queue(0, 3)} /></Web>);
    later();
    expect(region()!.textContent).toBe('sentinel');
  });
});

const Surface = (p: VideoSurfaceProps) => (
  <Text onPress={p.onError} accessibilityRole="button" accessibilityLabel="break the surface">surface:{p.uri}</Text>
);

describe('A11Y-FIX-4 VideoPlayer on the web reaches a live region', () => {
  it('A11Y-FIX-4 a surface error writes the error line into the region', () => {
    render(<Web><VideoPlayer uri="file://v.mp4" onRetry={() => {}} onClose={() => {}} surface={Surface} errorLine="The video stopped." /></Web>);
    later();
    expect(region()?.textContent ?? '').toBe('');
    act(() => { fireEvent.press(screen.getByLabelText('break the surface')); });
    later();
    expect(region()!.textContent).toBe('The video stopped.');
  });
});

describe('A11Y-FIX-2 the shared web region does not grow', () => {
  it('A11Y-FIX-2 fifty announcements in a row still make exactly one region, holding the last words', () => {
    for (let i = 0; i < 50; i++) {
      const t = render(<Web><Spinner label={`Loading part ${i}`} /></Web>);
      t.unmount();
    }
    later();
    expect(regions()).toHaveLength(1);
    expect(region()!.textContent).toBe('Loading part 49');
  });
});

describe('A11Y-FIX-4 failed from the start on the web', () => {
  it('A11Y-FIX-4 a player opened already failed writes the default error line into the region', () => {
    render(<Web><VideoPlayer uri={null} failed onRetry={() => {}} onClose={() => {}} surface={Surface} /></Web>);
    later();
    expect(region()?.textContent).toBe("This video can't play right now.");
  });
});

// Post-build (qa-tdd, 2026-12-15): what the fix diff revealed.
describe('A11Y-FIX post-build: web edges', () => {
  it('A11Y-FIX-1 web: Loading and UploadStatus carry no live region of their own, so the words are read once, not twice', () => {
    const t = render(<Web><Loading words="Loading your list" /><UploadStatus jobs={[job({ id: 'a' })]} queue={queue()} testID="us" /></Web>);
    const live = t.root.findAll((n) => typeof n.type === 'string' && !!(n.props.accessibilityLiveRegion || n.props['aria-live']));
    expect(live).toEqual([]);
  });
  it('A11Y-FIX-1 web: words that change faster than the delay write only the last words', () => {
    const t = render(<Web><Loading words="Step one" /></Web>);
    t.rerender(<Web><Loading words="Step two" /></Web>);
    t.rerender(<Web><Loading words="Step three" /></Web>);
    expect(region()!.textContent).toBe('');
    later();
    expect(region()!.textContent).toBe('Step three');
  });
  it('A11Y-FIX-1 web: empty words make no region and write nothing', () => {
    render(<Web><Loading words="" /></Web>);
    later();
    expect(regions()).toHaveLength(0);
  });
  it('A11Y-FIX-2 web: the region is a plain hidden element, outside the app tree, with no button or link role', () => {
    render(<Web><Spinner label="Loading messages" /></Web>);
    later();
    const r = region()!;
    expect(r.tagName).toBe('DIV');
    expect(r.children).toHaveLength(0);
    expect(r.getAttribute('aria-hidden')).toBeNull();
  });
});
