// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-PU (queue item 21, Dec 19, coverage floor): platform/push.ts was among the ten lowest-covered source files
// (functions 71%). The earlier tests ran the default `push` only with both peers missing. These run it with the peers
// present: the project id is read from expo-constants (default export or the module itself), the wiring is read once,
// and a missing project id or a web platform keeps push off.
type Push = { pushStatus(): Promise<string>; register(o?: { ask?: boolean }): Promise<string | null> };

function notifications() {
  return {
    getPermissionsAsync: jest.fn(async () => ({ granted: true })),
    requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
    getExpoPushTokenAsync: jest.fn(async (o: { projectId: string }) => ({ data: `token-for-${o.projectId}` })),
    addNotificationReceivedListener: jest.fn(() => ({ remove() {} })),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove() {} })),
    getPresentedNotificationsAsync: jest.fn(async () => []),
    getLastNotificationResponseAsync: jest.fn(async () => null),
  };
}

/** The default push with expo-constants and expo-notifications mocked, required fresh. */
function defaultPush(constants: unknown, os = 'ios') {
  const n = notifications();
  const reads = { constants: 0 };
  // A fresh module registry each time: push.ts requires the peers lazily, on first use, so they must be mocked in the
  // registry that is current then (isolateModules would end before the first await).
  jest.resetModules();
  jest.doMock('react-native', () => ({ Platform: { OS: os } }));
  jest.doMock('expo-constants', () => { reads.constants += 1; return constants; });
  jest.doMock('expo-notifications', () => n);
  const push = (require('../push') as { push: Push }).push;
  return { push, n, reads };
}

afterAll(() => {
  jest.dontMock('react-native');
  jest.dontMock('expo-constants');
  jest.dontMock('expo-notifications');
  jest.resetModules();
});

describe('COV-PU-1 default wiring with the peers installed', () => {
  it('COV-PU-1 reads the project id from expo-constants\' default export and asks for a token with it', async () => {
    const { push, n } = defaultPush({ default: { expoConfig: { extra: { eas: { projectId: 'p-1' } } } } });
    expect(await push.pushStatus()).toBe('granted');
    expect(await push.register()).toBe('token-for-p-1');
    expect(n.getExpoPushTokenAsync).toHaveBeenCalledWith(expect.objectContaining({ projectId: 'p-1' }));
  });

  it('COV-PU-1 a module with no default export is read as the constants themselves', async () => {
    const { push } = defaultPush({ expoConfig: { extra: { eas: { projectId: 'p-2' } } } });
    expect(await push.register()).toBe('token-for-p-2');
  });

  it('COV-PU-2 no project id in the app config keeps push off and never touches the phone', async () => {
    const { push, n } = defaultPush({ default: { expoConfig: { extra: {} } } });
    expect(await push.pushStatus()).toBe('off');
    expect(await push.register({ ask: true })).toBeNull();
    expect(n.getPermissionsAsync).not.toHaveBeenCalled();
    expect(defaultPush({ default: {} }).push).toBeDefined();
    expect(await defaultPush({ default: {} }).push.pushStatus()).toBe('off');
  });

  it('COV-PU-3 the wiring is read once and reused', async () => {
    const { push, reads } = defaultPush({ default: { expoConfig: { extra: { eas: { projectId: 'p-3' } } } } });
    await push.pushStatus();
    await push.pushStatus();
    await push.register();
    expect(reads.constants).toBe(1);
  });

  it('COV-PU-4 on the web it stays off even with a project id', async () => {
    const { push, n } = defaultPush({ default: { expoConfig: { extra: { eas: { projectId: 'p-4' } } } } }, 'web');
    expect(await push.pushStatus()).toBe('off');
    expect(n.getPermissionsAsync).not.toHaveBeenCalled();
  });
});
