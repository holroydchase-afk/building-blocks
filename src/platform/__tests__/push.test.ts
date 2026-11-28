// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// SH-9..SH-12 (docs/product/SPEC-SMALL-HELPERS.md, PR 2). Written first (red) by qa-tdd, 2026-11-28.
// Contract, src/platform/push.ts:
//   createPush({ projectId: string | null, platformOs: string, notifications: NotificationsLike, dataKey?: string })
//     -> { pushStatus(), register({ ask? }), listenForArrivals(cb), useNotificationTaps(open) }
//   export const push = createPush(default wiring, expo modules required lazily); exported from src/platform/index.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderHook } from '@testing-library/react-native';
import { createPush } from '../push';

const ROOT = join(__dirname, '..', '..', '..');

type Fn = jest.Mock;
function fake(over: Record<string, unknown> = {}) {
  const removeReceived = jest.fn();
  const removeResponse = jest.fn();
  const n = {
    getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true, status: 'undetermined' })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[abc]' })),
    addNotificationReceivedListener: jest.fn(() => ({ remove: removeReceived })),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove: removeResponse })),
    getPresentedNotificationsAsync: jest.fn(async () => [] as unknown[]),
    getLastNotificationResponseAsync: jest.fn(async () => null as unknown),
    ...over,
  };
  return { n, removeReceived, removeResponse };
}
const make = (o: { projectId?: string | null; platformOs?: string; dataKey?: string; n?: Record<string, unknown> } = {}) => {
  const f = fake(o.n);
  const push = createPush({
    projectId: o.projectId === undefined ? 'proj-1' : o.projectId,
    platformOs: o.platformOs ?? 'ios',
    notifications: f.n as never,
    ...(o.dataKey ? { dataKey: o.dataKey } : {}),
  });
  return { push, ...f };
};
// Test-helper fix: a default parameter turned an explicit undefined date into 1000, so a missing date could never be tested.
    const notice = (data: unknown, ...rest: unknown[]) => ({ date: rest.length > 0 ? rest[0] : 1000, request: { content: { data } } });
const flush = () => new Promise((r) => setTimeout(r, 0));

describe('SH-9 pushStatus', () => {
  it('SH-9 is off on web without touching the phone', async () => {
    const { push, n } = make({ platformOs: 'web' });
    expect(await push.pushStatus()).toBe('off');
    expect(n.getPermissionsAsync).not.toHaveBeenCalled();
  });
  it('SH-9 is off without a projectId', async () => {
    const { push, n } = make({ projectId: null });
    expect(await push.pushStatus()).toBe('off');
    expect(n.getPermissionsAsync).not.toHaveBeenCalled();
  });
  it('SH-9 an empty-string projectId counts as none', async () => {
    expect(await make({ projectId: '' }).push.pushStatus()).toBe('off');
  });
  it('SH-9 granted', async () => {
    const { push } = make({ n: { getPermissionsAsync: jest.fn(async () => ({ granted: true })) } });
    expect(await push.pushStatus()).toBe('granted');
  });
  it('SH-9 undetermined when not granted and can ask again', async () => {
    expect(await make().push.pushStatus()).toBe('undetermined');
  });
  it('SH-9 denied when canAskAgain is false', async () => {
    const { push } = make({ n: { getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: false, status: 'undetermined' })) } });
    expect(await push.pushStatus()).toBe('denied');
  });
  it('SH-9 denied when status is denied', async () => {
    const { push } = make({ n: { getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true, status: 'denied' })) } });
    expect(await push.pushStatus()).toBe('denied');
  });
  it('SH-9 is off when the phone call throws', async () => {
    const { push } = make({ n: { getPermissionsAsync: jest.fn(async () => { throw new Error('boom'); }) } });
    expect(await push.pushStatus()).toBe('off');
  });
  it('SH-9 never asks the phone to prompt', async () => {
    const { push, n } = make();
    await push.pushStatus();
    expect(n.requestPermissionsAsync).not.toHaveBeenCalled();
  });
});

describe('SH-10 register', () => {
  it('SH-10 never asks unless ask: true (no args and ask: false)', async () => {
    const { push, n } = make();
    expect(await push.register()).toBeNull();
    expect(await push.register({ ask: false })).toBeNull();
    expect(n.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });
  it('SH-10 already granted gives the token without asking', async () => {
    const { push, n } = make({ n: { getPermissionsAsync: jest.fn(async () => ({ granted: true })) } });
    expect(await push.register()).toBe('ExponentPushToken[abc]');
    expect(n.requestPermissionsAsync).not.toHaveBeenCalled();
    expect(n.getExpoPushTokenAsync).toHaveBeenCalledWith({ projectId: 'proj-1' });
  });
  it('SH-10 ask: true prompts once and returns the token when allowed', async () => {
    const { push, n } = make();
    expect(await push.register({ ask: true })).toBe('ExponentPushToken[abc]');
    expect(n.requestPermissionsAsync).toHaveBeenCalledTimes(1);
  });
  it('SH-10 ask: true but declined gives null and no token call', async () => {
    const { push, n } = make({ n: { requestPermissionsAsync: jest.fn(async () => ({ granted: false })) } });
    expect(await push.register({ ask: true })).toBeNull();
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });
  it('SH-10 null on web and without a projectId, with no phone calls', async () => {
    const w = make({ platformOs: 'web' });
    const p = make({ projectId: null });
    expect(await w.push.register({ ask: true })).toBeNull();
    expect(await p.push.register({ ask: true })).toBeNull();
    for (const x of [w, p]) {
      expect(x.n.getPermissionsAsync).not.toHaveBeenCalled();
      expect(x.n.requestPermissionsAsync).not.toHaveBeenCalled();
    }
  });
  it.each(['getPermissionsAsync', 'requestPermissionsAsync', 'getExpoPushTokenAsync'])('SH-10 a throw in %s gives null, not a rejection', async (k) => {
    const { push } = make({ n: { [k]: jest.fn(async () => { throw new Error('boom'); }) } });
    await expect(push.register({ ask: true })).resolves.toBeNull();
  });
});

describe('SH-10 listenForArrivals', () => {
  it('SH-10 is a no-op returning a function on web or without a projectId', () => {
    for (const o of [{ platformOs: 'web' }, { projectId: null }]) {
      const { push, n } = make(o);
      const off = push.listenForArrivals(jest.fn());
      expect(typeof off).toBe('function');
      expect(() => off()).not.toThrow();
      expect(n.addNotificationReceivedListener).not.toHaveBeenCalled();
      expect(n.addNotificationResponseReceivedListener).not.toHaveBeenCalled();
      expect(n.getPresentedNotificationsAsync).not.toHaveBeenCalled();
    }
  });
  it('SH-10 a received notice calls back (id, date), default dataKey is id', () => {
    const { push, n } = make();
    const cb = jest.fn();
    push.listenForArrivals(cb);
    (n.addNotificationReceivedListener as Fn).mock.calls[0][0](notice({ id: 'p1' }, 1234));
    expect(cb).toHaveBeenCalledWith('p1', 1234);
  });
  it('SH-10 a tapped notice calls back from the response listener', () => {
    const { push, n } = make();
    const cb = jest.fn();
    push.listenForArrivals(cb);
    (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0]({ notification: notice({ id: 'p2' }, 55) });
    expect(cb).toHaveBeenCalledWith('p2', 55);
  });
  it('SH-10 notices already in the tray are delivered', async () => {
    const { push } = make({ n: { getPresentedNotificationsAsync: jest.fn(async () => [notice({ id: 'a' }, 1), notice({ id: 'b' }, 2)]) } });
    const cb = jest.fn();
    push.listenForArrivals(cb);
    await flush();
    expect(cb.mock.calls).toEqual([['a', 1], ['b', 2]]);
  });
  it('SH-10 a rejected tray read is swallowed', async () => {
    const { push } = make({ n: { getPresentedNotificationsAsync: jest.fn(async () => { throw new Error('boom'); }) } });
    const cb = jest.fn();
    expect(() => push.listenForArrivals(cb)).not.toThrow();
    await flush();
    expect(cb).not.toHaveBeenCalled();
  });
  it('SH-10 non-string ids and missing or non-numeric dates are ignored', () => {
    const { push, n } = make();
    const cb = jest.fn();
    push.listenForArrivals(cb);
    const take = (n.addNotificationReceivedListener as Fn).mock.calls[0][0];
    take(notice({ id: 42 }));
    take(notice({ id: null }));
    take(notice({ id: ['x'] }));
    take(notice({}));
    take(notice(undefined));
    take(notice({ id: 'ok' }, undefined));
    take(notice({ id: 'ok' }, '1000'));
    take(undefined);
    expect(cb).not.toHaveBeenCalled();
    take(notice({ id: 'ok' }, 0)); // date 0 is still a number
    expect(cb).toHaveBeenCalledWith('ok', 0);
  });
  it('SH-10 reads only data[dataKey]: a custom key is honoured and the default key is then ignored', () => {
    const { push, n } = make({ dataKey: 'post_id' });
    const cb = jest.fn();
    push.listenForArrivals(cb);
    const take = (n.addNotificationReceivedListener as Fn).mock.calls[0][0];
    take(notice({ id: 'wrong' }));
    expect(cb).not.toHaveBeenCalled();
    take(notice({ post_id: 'right', id: 'wrong' }));
    expect(cb).toHaveBeenCalledWith('right', 1000);
  });
  it('SH-10 nothing else of the notice is read (title, body, other data keys, identifier)', () => {
    const { push, n } = make();
    const cb = jest.fn();
    push.listenForArrivals(cb);
    const touched: string[] = [];
    const spy = (o: Record<string, unknown>, path: string) => new Proxy(o, { get(t, k) { touched.push(`${path}.${String(k)}`); return t[k as string]; } });
    const content = spy({ title: 'T', body: 'B', data: spy({ id: 'z', caption: 'secret', url: 'http://x' }, 'data') }, 'content');
    const req = spy({ identifier: 'i', content }, 'request');
    const nn = spy({ date: 9, request: req }, 'notice');
    (n.addNotificationReceivedListener as Fn).mock.calls[0][0](nn);
    expect(cb).toHaveBeenCalledWith('z', 9);
    const all = touched.join(' ');
    expect(all).not.toMatch(/title|body|identifier|caption|url/);
  });
  it('SH-10 unsubscribe removes both listeners', () => {
    const { push, removeReceived, removeResponse } = make();
    const off = push.listenForArrivals(jest.fn());
    expect(removeReceived).not.toHaveBeenCalled();
    off();
    expect(removeReceived).toHaveBeenCalledTimes(1);
    expect(removeResponse).toHaveBeenCalledTimes(1);
  });
});

describe('SH-10 useNotificationTaps', () => {
  it('SH-10 opens the id of the tap that launched the app', async () => {
    const { push } = make({ n: { getLastNotificationResponseAsync: jest.fn(async () => ({ notification: notice({ id: 'launch' }) })) } });
    const open = jest.fn();
    renderHook(() => push.useNotificationTaps(open));
    await flush();
    expect(open).toHaveBeenCalledWith('launch');
  });
  it('SH-10 opens the id of a later tap, and ignores non-string ids', async () => {
    const { push, n } = make();
    const open = jest.fn();
    renderHook(() => push.useNotificationTaps(open));
    await flush();
    const handle = (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0];
    handle({ notification: notice({ id: 'later' }) });
    handle({ notification: notice({ id: 7 }) });
    handle(null);
    expect(open.mock.calls).toEqual([['later']]);
  });
  it('SH-10 a custom dataKey is the only field read', async () => {
    const { push, n } = make({ dataKey: 'post_id' });
    const open = jest.fn();
    renderHook(() => push.useNotificationTaps(open));
    await flush();
    const handle = (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0];
    handle({ notification: notice({ id: 'no' }) });
    handle({ notification: notice({ post_id: 'yes' }) });
    expect(open.mock.calls).toEqual([['yes']]);
  });
  it('SH-10 unmount removes the response listener', async () => {
    const { push, removeResponse } = make();
    const { unmount } = renderHook(() => push.useNotificationTaps(jest.fn()));
    await flush();
    unmount();
    expect(removeResponse).toHaveBeenCalledTimes(1);
  });
  it('SH-10 does nothing on web or without a projectId', async () => {
    for (const o of [{ platformOs: 'web' }, { projectId: null }]) {
      const { push, n } = make(o);
      const open = jest.fn();
      const { unmount } = renderHook(() => push.useNotificationTaps(open));
      await flush();
      expect(n.getLastNotificationResponseAsync).not.toHaveBeenCalled();
      expect(n.addNotificationResponseReceivedListener).not.toHaveBeenCalled();
      expect(() => unmount()).not.toThrow();
      expect(open).not.toHaveBeenCalled();
    }
  });
  it('SH-10 a rejected last-response read is swallowed and the listener is still added', async () => {
    const { push, n } = make({ n: { getLastNotificationResponseAsync: jest.fn(async () => { throw new Error('boom'); }) } });
    renderHook(() => push.useNotificationTaps(jest.fn()));
    await flush();
    expect(n.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
  });
  it('SH-10 a null last response opens nothing', async () => {
    const { push } = make();
    const open = jest.fn();
    renderHook(() => push.useNotificationTaps(open));
    await flush();
    expect(open).not.toHaveBeenCalled();
  });
});

describe('SH-11 optional peers and docs', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { peerDependencies?: Record<string, string>; peerDependenciesMeta?: Record<string, { optional?: boolean }> };
  it.each(['expo-notifications', 'expo-constants'])('SH-11 %s is an optional peer dependency', (p) => {
    expect(pkg.peerDependencies?.[p]).toBeDefined();
    expect(pkg.peerDependenciesMeta?.[p]?.optional).toBe(true);
  });
  it('SH-11 docs/platform/push.md exists, says why each peer is needed and that payloads carry an id only', () => {
    const f = join(ROOT, 'docs', 'platform', 'push.md');
    expect(existsSync(f)).toBe(true);
    const d = readFileSync(f, 'utf8');
    expect(d).toMatch(/expo-notifications/);
    expect(d).toMatch(/expo-constants/);
    expect(d).toMatch(/optional/i);
    expect(d).toMatch(/\bid\b/i);
    expect(d).toMatch(/payload/i);
    expect(d).toMatch(/useNotificationTaps/);
    expect(d).toMatch(/ask: true/);
  });
});

describe('SH-10 post-build gaps', () => {
  it('SH-10 a tap with no date still opens its id (only arrivals need a date)', async () => {
    const { push, n } = make();
    const open = jest.fn();
    renderHook(() => push.useNotificationTaps(open));
    await flush();
    const handle = (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0];
    handle({ notification: notice({ id: 'nodate' }, undefined) });
    expect(open).toHaveBeenCalledWith('nodate');
  });
  it('SH-10 a tapped response with a missing date is ignored by listenForArrivals', () => {
    const { push, n } = make();
    const cb = jest.fn();
    push.listenForArrivals(cb);
    (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0]({ notification: notice({ id: 'x' }, undefined) });
    (n.addNotificationResponseReceivedListener as Fn).mock.calls[0][0](null);
    expect(cb).not.toHaveBeenCalled();
  });
  it('SH-10 register({ ask: true }) when already denied still never returns a token without a grant', async () => {
    const { push, n } = make({ n: { requestPermissionsAsync: jest.fn(async () => ({ granted: false })) } });
    expect(await push.register({ ask: true })).toBeNull();
    expect(n.getExpoPushTokenAsync).not.toHaveBeenCalled();
  });
});

describe('SH-12 lazy wiring and one public entry', () => {
  it('SH-12 importing src/platform/index.ts works when expo-notifications and expo-constants throw on require', () => {
    jest.isolateModules(() => {
      jest.doMock('expo-notifications', () => { throw new Error('expo-notifications is not installed'); });
      jest.doMock('expo-constants', () => { throw new Error('expo-constants is not installed'); });
      // Test bug fix: haptics -> expo-haptics -> expo -> expo-asset requires expo-constants, so that unrelated chain is stubbed.
      jest.doMock('expo-haptics', () => ({}));
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const platform = require('../index') as Record<string, unknown>;
      expect(typeof platform.createPush).toBe('function');
      expect(platform.push).toBeDefined();
    });
  });
  it('SH-12 the default push without the peers degrades to off/null instead of throwing', async () => {
    let status: unknown; let token: unknown;
    const p = (async () => {
      let pushed: { pushStatus(): Promise<string>; register(o?: { ask?: boolean }): Promise<string | null> } | undefined;
      jest.isolateModules(() => {
        jest.doMock('expo-notifications', () => { throw new Error('missing'); });
        jest.doMock('expo-constants', () => { throw new Error('missing'); });
        jest.doMock('expo-haptics', () => ({}));
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        pushed = (require('../index') as { push: typeof pushed }).push;
      });
      status = await pushed!.pushStatus();
      token = await pushed!.register({ ask: true });
    })();
    await expect(p).resolves.toBeUndefined();
    expect(status).toBe('off');
    expect(token).toBeNull();
  });
  it('SH-12 index exports createPush and push; createPush itself imports neither expo module', () => {
    const src = readFileSync(join(ROOT, 'src', 'platform', 'push.ts'), 'utf8');
    expect(src).not.toMatch(/^\s*import[^;]*from\s+['"]expo-(notifications|constants)['"]/m);
    expect(src).not.toMatch(/^\s*import\s+['"]expo-(notifications|constants)['"]/m);
    expect(readFileSync(join(ROOT, 'src', 'platform', 'index.ts'), 'utf8')).toMatch(/createPush/);
  });
});

describe('SH-12 licence, no product words, no private data', () => {
  const FILES = ['src/platform/push.ts', 'docs/platform/push.md'];
  it('SH-12 src/platform/push.ts has the MIT SPDX header on line 1', () => {
    expect(readFileSync(join(ROOT, 'src', 'platform', 'push.ts'), 'utf8').split('\n')[0]).toBe('// SPDX-License-Identifier: MIT');
  });
  // Test bug fix: the words are spelled in pieces so this file never contains them (the old self-check matched its own title and regex).
  const WORDS = new RegExp(['hear' + 'th', 'fam' + 'ily', 'pho' + 'to', 'grand' + 'parent'].join('|'), 'i');
  it.each(FILES)('SH-12 %s has no product words', (f) => {
    expect(readFileSync(join(ROOT, f), 'utf8')).not.toMatch(WORDS);
  });
  it.each(FILES)('SH-12 %s has no email-like addresses', (f) => {
    const t = readFileSync(join(ROOT, f), 'utf8');
    expect(t).not.toMatch(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
  });
  it('SH-12 the push test itself has no product words', () => {
    expect(readFileSync(__filename, 'utf8')).not.toMatch(WORDS);
  });
});
