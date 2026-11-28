# SPEC-MEDIA-KEYS: per-item keys, the chunked media format, and the media cache (task C)

Source: moved in full from Hearth's `app/src/crypto/{aesGcm,media}.ts` and `app/src/media/{cache,diskCache}.ts` (Chase, Nov 28: Building Blocks is all MIT, nothing generic stays in a product). Product words became options. `platform/mediaStore` and `platform/videoFiles` were already covered by `createFileFolder` and `createBlobUrls` on main; this task adds nothing for them but a test that the cache works with both.

Layers: `@holroyd/building-blocks/crypto` and `@holroyd/building-blocks/media-cache`.
Done when: every criterion has a passing test, suite green 3x, typecheck and lint clean, privacy-security reviewed.
Stop rule: no product words, no product API types; the app supplies a `MediaSource` (`signView`, `getObject`).

## Acceptance criteria

- MK-1 `nobleAesGcm`, `webCryptoAesGcm(subtle)` and any registered native provider give identical bytes (ciphertext then 16-byte tag), proven against the NIST AES-256-GCM known-answer vector; a tampered tag is rejected.
- MK-2 `pickAesGcm()` prefers a registered native provider, then `crypto.subtle`, then JavaScript (the only option in Expo Go); `registerNativeAesGcm(null)` removes the native one.
- MK-3 `encryptMediaAsync` is byte-for-byte equal to `encryptMedia` for the same key and nonce prefix (0, 1000, 64 KiB, 2 chunks and a bit), on every provider; `decryptMediaAsync` refuses reordered chunks.
- MK-4 Chunked format `aes-256-gcm-chunked-v1`: 64 KiB chunks, nonce = 7 random bytes, index, last flag; round-trips 0..3 chunks plus 17 bytes, predictable `encryptedSize`, accepts a base64 key, rejects a wrong key, a flipped bit, a dropped final chunk, swapped chunks, and keys that are not 32 bytes.
- MK-5 Ciphertext hides the plaintext (no JPEG magic, no plaintext run) and two encryptions of the same bytes differ.
- MK-6 Randomness only from `randomBytes` (never Math.random).
- MC-1 `MediaCache.uri` returns a `data:` URI of the decrypted item, reuses one grant, and `bytes` returns plaintext for "save" actions.
- MC-2 A server refusal or an item missing from the grant throws the not-found error: code `P0002` by default, or the app's own through `notFound`.
- MC-3 The grant is re-requested close to expiry.
- MC-4 Kept ciphertext opens with no network after a cold start. MC-5 kept files are ciphertext only and keys exist only in the keychain-backed store. MC-6 `prune` removes files and keys no longer wanted. MC-7 `clearDisk` wipes every file and key. MC-8 a damaged file is ignored and fetched again.
- MC-9 The key store name is `<keyPrefix>.<userId>`; `keyPrefix` is an option (default `bb.mediaKeys.v1`) so an app keeps its old stored keys. MC-10 only `maxFiles` are kept, oldest first. MC-11 unreadable stored keys start fresh.
- MC-12 A video whose caller aborts stops, writes nothing, rejects with `AbortError`, and a later call fetches again.
- MC-13 A decrypted video file never stays after a caller lets go (abort then release, or abort mid-write). MC-14 one caller's abort never breaks another caller sharing the download.
- MC-15 No product words (same grep as CL-10), MIT SPDX header on every source file, no network except the `MediaSource` the app passes, no telemetry, nothing logged.
- MC-17 (also: key store of the wrong JSON shape starts fresh; `clearDisk` waits for the video files to clear; an abandoned download never deletes a newer one's file) `clearDisk` aborts videos still downloading or being written: nothing is written after it, and a file mid-write is removed once the write settles. MC-18 a download still running at sign-out keeps no file and no key afterwards. MC-19 the in-memory grants and decoded items go at sign-out, so the next viewer is checked again. MC-20 a failed video write is removed. MC-21 a grant's mime type is trusted only as `image/*` or `video/*`; anything else becomes `application/octet-stream`. MC-22 neither layer uses Math.random, fetch or console.

## App duties (privacy-security review, accepted P2s)
- Use one `MediaCache` per signed-in session and call `clearDisk()` at sign-out; call `clearVideos()` once at start-up for files a crash left behind (PS-R5).
- Pass a keychain-backed store as `keys` (PS-R9: the type is a plain `KV`; the doc says so).
- A key must be new for every item. `encryptMedia`'s `random` parameter is for tests only (PS-R7).
