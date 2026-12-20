// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// A small hand-written IndexedDB stand-in for the raw-IndexedDB adapters (indexedDbUploadDb, indexedDbKeyStore). Jest has
// no IndexedDB and the repo installs no fake, so this models only what those adapters touch: open (upgradeneeded once per
// new database, success, error, blocked), versionchange, one object store per database, get/put/delete/getAllKeys in a
// transaction that completes, errors or aborts, and deleteDatabase (success, error, blocked). Events fire on a later
// macrotask, as in a browser. Test helper only; not shipped.

type Handler = (() => void) | null;
interface Req<T> { result: T; error: unknown; onsuccess: Handler; onerror: Handler; onblocked: Handler; onupgradeneeded: Handler }

export interface FakeIdbControls {
  /** Every database: name -> store name -> key -> value. */
  dbs: Map<string, Map<string, Map<IDBValidKey, unknown>>>;
  /** Names passed to open() and deleteDatabase(), in order. */
  opened: string[];
  deleted: string[];
  upgrades: number;
  closed: number;
  /** The next open() fails this way. */
  nextOpen: 'error' | 'blocked' | null;
  /** The next transaction fails this way (abortNoError: abort with no error set). */
  nextTxn: 'error' | 'abort' | 'abortNoError' | null;
  /** The next deleteDatabase() ends this way. */
  nextDelete: 'success' | 'error' | 'blocked';
  /** Fires versionchange on every open connection (another tab deleting or upgrading the database). */
  versionChange(): void;
}

const later = (f: () => void) => { setTimeout(f, 0); };

export function fakeIndexedDb(): { idb: IDBFactory; c: FakeIdbControls } {
  const conns = new Set<{ onversionchange: Handler; close(): void }>();
  const c: FakeIdbControls = {
    dbs: new Map(), opened: [], deleted: [], upgrades: 0, closed: 0,
    nextOpen: null, nextTxn: null, nextDelete: 'success',
    versionChange() { for (const d of [...conns]) d.onversionchange?.(); },
  };

  function connection(name: string) {
    const stores = c.dbs.get(name)!;
    const conn = {
      onversionchange: null as Handler,
      close() { c.closed += 1; conns.delete(conn); },
      createObjectStore(s: string) { stores.set(s, new Map()); return {}; },
      transaction(storeName: string, _mode: IDBTransactionMode) {
        const data = stores.get(storeName);
        if (!data) throw new Error(`no object store ${storeName}`);
        const fail = c.nextTxn;
        c.nextTxn = null;
        const t = { error: null as unknown, oncomplete: null as Handler, onerror: null as Handler, onabort: null as Handler,
          objectStore: () => store };
        const request = <T>(f: () => T) => {
          const r = { result: undefined as T | undefined };
          later(() => {
            if (fail === 'error') { t.error = new Error('transaction failed'); t.onerror?.(); return; }
            if (fail === 'abort') { t.error = new Error('quota'); t.onabort?.(); return; }
            if (fail === 'abortNoError') { t.onabort?.(); return; }
            r.result = f();
            t.oncomplete?.();
          });
          return r;
        };
        const store = {
          get: (k: IDBValidKey) => request(() => data.get(k)),
          put: (v: unknown, k: IDBValidKey) => request(() => { data.set(k, v); return k; }),
          delete: (k: IDBValidKey) => request(() => { data.delete(k); return undefined; }),
          getAllKeys: () => request(() => [...data.keys()]),
        };
        return t;
      },
    };
    conns.add(conn);
    return conn;
  }

  const idb = {
    open(name: string, _version?: number) {
      c.opened.push(name);
      const r: Req<unknown> = { result: undefined, error: null, onsuccess: null, onerror: null, onblocked: null, onupgradeneeded: null };
      const fail = c.nextOpen;
      c.nextOpen = null;
      later(() => {
        if (fail === 'error') { r.error = new Error('open failed'); r.onerror?.(); return; }
        if (fail === 'blocked') { r.onblocked?.(); return; }
        const fresh = !c.dbs.has(name);
        if (fresh) c.dbs.set(name, new Map());
        r.result = connection(name);
        if (fresh) { c.upgrades += 1; r.onupgradeneeded?.(); }
        r.onsuccess?.();
      });
      return r;
    },
    deleteDatabase(name: string) {
      c.deleted.push(name);
      const r: Req<undefined> = { result: undefined, error: null, onsuccess: null, onerror: null, onblocked: null, onupgradeneeded: null };
      const how = c.nextDelete;
      c.nextDelete = 'success';
      later(() => {
        if (how === 'error') { r.onerror?.(); return; }
        if (how === 'blocked') { r.onblocked?.(); return; }
        c.dbs.delete(name);
        r.onsuccess?.();
      });
      return r;
    },
  };
  return { idb: idb as unknown as IDBFactory, c };
}
