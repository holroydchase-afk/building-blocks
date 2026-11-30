// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Push wiring. Without a project id every call is a no-op, and so is web.
// A notice's payload is read for one field only, data[dataKey] (an id): never a title, body, caption or URL.
// createPush imports no native module; the default `push` requires expo-constants, expo-notifications and
// react-native lazily, so importing /platform works in an app that lacks the optional peers.
import { useEffect } from 'react';

export type PushStatus = 'granted' | 'undetermined' | 'denied' | 'off';

type Notice = { date?: unknown; request?: { content?: { data?: Record<string, unknown> | null } } };
type Response = { notification: Notice } | null | undefined;
type Sub = { remove(): void };

/** The slice of expo-notifications this file uses. */
export type NotificationsLike = {
  getPermissionsAsync(): Promise<{ granted: boolean; canAskAgain?: boolean; status?: string }>;
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  getExpoPushTokenAsync(o: { projectId: string }): Promise<{ data: string }>;
  addNotificationReceivedListener(cb: (n: never) => void): Sub;
  addNotificationResponseReceivedListener(cb: (r: never) => void): Sub;
  getPresentedNotificationsAsync(): Promise<unknown[]>;
  getLastNotificationResponseAsync(): Promise<unknown>;
};

export type PushOptions = {
  projectId: string | null;
  platformOs: string;
  notifications: NotificationsLike;
  /** The one payload field read. Default 'id'. */
  dataKey?: string;
};

export type Push = {
  /** What the phone says about notices, without asking. 'off': push isn't set up here (web, no project). */
  pushStatus(): Promise<PushStatus>;
  /** An Expo push token, or null when push is off, not allowed or anything fails. The phone's prompt shows only with ask: true. */
  register(o?: { ask?: boolean }): Promise<string | null>;
  /** Calls back (id, time the phone got the notice) for each notice seen, including ones still in the tray. Returns an unsubscribe. */
  listenForArrivals(onArrival: (id: string, at: number) => void): () => void;
  /** Hook: opens the id of a tapped notice, including the tap that launched the app. */
  useNotificationTaps(open: (id: string) => void): void;
};

type Config = Omit<PushOptions, 'dataKey'>;

function build(config: () => Config, dataKey: string): Push {
  const idOf = (n: Notice | undefined): string | undefined => {
    const v = n?.request?.content?.data?.[dataKey];
    return typeof v === 'string' ? v : undefined;
  };
  const active = (c: Config) => !!c.projectId && c.platformOs !== 'web';

  return {
    async pushStatus() {
      const c = config();
      if (!active(c)) return 'off';
      try {
        const p = await c.notifications.getPermissionsAsync();
        if (p.granted) return 'granted';
        return p.canAskAgain === false || p.status === 'denied' ? 'denied' : 'undetermined';
      } catch {
        return 'off';
      }
    },

    async register({ ask = false } = {}) {
      const c = config();
      if (!active(c) || !c.projectId) return null;
      try {
        let granted = (await c.notifications.getPermissionsAsync()).granted;
        if (!granted && ask) granted = (await c.notifications.requestPermissionsAsync()).granted;
        if (!granted) return null;
        return (await c.notifications.getExpoPushTokenAsync({ projectId: c.projectId })).data;
      } catch {
        return null;
      }
    },

    listenForArrivals(onArrival) {
      const c = config();
      if (!active(c)) return () => {};
      const take = (n: Notice | undefined) => {
        const id = idOf(n);
        if (id !== undefined && typeof n?.date === 'number') onArrival(id, n.date);
      };
      const a = c.notifications.addNotificationReceivedListener(take as (n: never) => void);
      const b = c.notifications.addNotificationResponseReceivedListener(((r: Response) => take(r?.notification)) as (r: never) => void);
      // notices that arrived while the app was closed and are still in the tray
      c.notifications.getPresentedNotificationsAsync().then((ns) => ns.forEach((n) => take(n as Notice))).catch(() => {});
      return () => { a.remove(); b.remove(); };
    },

    useNotificationTaps(open) {
      useEffect(() => {
        const c = config();
        if (!active(c)) return;
        const handle = (r: Response) => {
          const id = idOf(r?.notification);
          if (id !== undefined) open(id);
        };
        c.notifications.getLastNotificationResponseAsync().then((r) => handle(r as Response)).catch(() => {});
        const sub = c.notifications.addNotificationResponseReceivedListener(handle as (r: never) => void);
        return () => sub.remove();
      }, [open]);
    },
  };
}

/** Push with everything injected: no native module is imported here. */
export function createPush(o: PushOptions): Push {
  return build(() => o, o.dataKey ?? 'id');
}

// Default wiring, resolved on first use. Without the optional peers it degrades to 'off' / null.
const UNAVAILABLE: NotificationsLike = {
  getPermissionsAsync: async () => ({ granted: false }),
  requestPermissionsAsync: async () => ({ granted: false }),
  getExpoPushTokenAsync: async () => { throw new Error('expo-notifications is not installed'); },
  addNotificationReceivedListener: () => ({ remove() {} }),
  addNotificationResponseReceivedListener: () => ({ remove() {} }),
  getPresentedNotificationsAsync: async () => [],
  getLastNotificationResponseAsync: async () => null,
};

let cached: Config | undefined;
function defaultConfig(): Config {
  if (cached) return cached;
  let platformOs = 'web';
  let projectId: string | null = null;
  let notifications = UNAVAILABLE;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    platformOs = (require('react-native') as { Platform: { OS: string } }).Platform.OS;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-constants') as { default?: unknown } & Record<string, unknown>;
    const constants = (mod.default ?? mod) as { expoConfig?: { extra?: { eas?: { projectId?: string } } } };
    projectId = constants.expoConfig?.extra?.eas?.projectId ?? null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    notifications = require('expo-notifications') as NotificationsLike;
  } catch {
    projectId = null; // a missing peer turns push off
  }
  cached = { projectId, platformOs, notifications };
  return cached;
}

/** The default push: expo-constants project id, the platform's OS and expo-notifications. */
export const push: Push = build(defaultConfig, 'id');
