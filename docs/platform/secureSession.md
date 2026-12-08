# secureSession

> **The web twin is sealed, and its options differ from the phone's.** On web each value is sealed with AES-256-GCM into localStorage; the key is a non-extractable WebCrypto key kept in IndexedDB. When IndexedDB, WebCrypto or localStorage is unavailable, values live in memory for the visit and nothing is written in plain text. The web factory takes `{ keys, legacyKeys? }`, not the phone's `{ kv, keys, prefix }`.

## What it is for
Keeping a sign-in session on the device. Sessions can be bigger than a secure store likes (about 2 KB), so the value is encrypted with AES-256-GCM into a `KV` and only the 32-byte key lives in the secure store.

## Usage
```ts
import { createSecureSessionStorage, secureSessionStorage, memoryKV } from '@holroyd/building-blocks/platform';

// Phone default: blob in AsyncStorage, key in expo-secure-store, names prefixed `bb_`.
await secureSessionStorage.setItem('session', json);

// Tests or custom wiring: inject the KV and key store.
const store = createSecureSessionStorage({ kv: memoryKV(), keys, prefix: 'app_' });
```
The blob is stored as base64 of nonce (12) + ciphertext + tag (16) under `<prefix>s_<name>`; the key under `<prefix>k_<name>`. In the key name `_` becomes `__` and any other character outside letters, digits, `.` and `-` becomes `_x<hex>_`, so two different item names never share a key (expo-secure-store only accepts letters, digits, `.`, `-` and `_`). Names with a `_` get a new key name compared with the first build (`my_key` was `bb_k_my_key`, now `bb_k_my__key`); the library is at 0.0.0 with no adopters yet, so no fallback read is kept. Each item is also handled one operation at a time, so a write and a remove that overlap never leave an orphan key or blob.

To set when a key may be read (for example keep it out of backups and device transfers), build the key store yourself: `createSecureSessionStorage({ kv, keys: secureStoreKeys({ keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }) })`. Left out, expo-secure-store's own default applies.

## Do and don't
**Do**
- Use one prefix per app so two stores never collide.
- Expect `null` from `getItem` for a missing, moved or tampered value.

**Don't**
- Don't pass the phone's options to the web factory; the two signatures differ.
- Don't log the value or the key.

## Security note
Each item has its own random AES-256-GCM key, created on first write and kept in the Keychain or Keystore through expo-secure-store; each write uses a fresh 12-byte nonce. A tampered or moved blob fails authentication and reads as `null`. This does not protect a phone that is unlocked and compromised, a rooted or jailbroken device, or the value after your code has read it into memory. Removing an item deletes both the blob and its key. 
### Web twin
```ts
// Inside the library (secureSession.web.ts); the entry's `createSecureSessionStorage` resolves to this one on web.
const store = createSecureSessionStorage({ keys: indexedDbKeyStore(undefined, 'my-app.session'), legacyKeys: /^old_/ });
```
- Values are sealed under the `hs.` prefix with the value's name bound as additional data; the key is created on first write and never leaves WebCrypto.
- `legacyKeys` is a pattern for plain-text names an older build wrote through this store. On first use every match is sealed and its plain copy removed, even when sealing fails (then the value lives in memory for the visit).
- `sealBytes(name, bytes)` and `openBytes(name, sealed)` use the same key for byte stores such as queued uploads. `sealBytes` returns `null` rather than plain bytes when it cannot seal.
- `clear()` also removes every localStorage name `legacyKeys` matches, so keep that pattern narrow. It needs no `g` or `y` flag (they are ignored).
- `clear()` removes every sealed value and deletes the key, so bytes sealed earlier can no longer be opened.
- `indexedDbKeyStore(idb, dbName)`: pass the database name an earlier build used so an existing key is found again.
- Losing the key (for example cleared IndexedDB) makes every sealed value unreadable: they are purged and read as signed out.
- The `hs.` prefix is kept for compatibility with data an earlier build already wrote.
- A value that will not open (tampered, wrong name, key gone) reads as `null`.
- Not protected: a page script that can already call WebCrypto with the key while the page is open.

## Web entries
The root `@holroyd/building-blocks/platform` entry is typed as the phone build. An app's own `.web.ts` file imports the web twin from `@holroyd/building-blocks/platform/secure-session.web` (`createSecureSessionStorage({ keys, legacyKeys })`, `indexedDbKeyStore(idb?, dbName?)`, the `SessionKeyStore` and `SecureSessionStorage` types) and the web upload store from `@holroyd/building-blocks/platform/upload-store.web`.
