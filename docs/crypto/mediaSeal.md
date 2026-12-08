# mediaSeal

## What it is for
The client-side format `aes-256-gcm-chunked-v1` for media bytes kept in an object store: 64 KiB chunks, each `nonce(12) || ciphertext || tag(16)`, nonce = 7 random bytes per file, the chunk index and a last-chunk flag. Reordering, dropping or truncating chunks fails authentication.

## Usage
```ts
import { decryptMediaAsync, encryptMediaAsync, encryptedSize } from '@holroyd/building-blocks/crypto';

const sealed = await encryptMediaAsync(bytes, keyBase64OrBytes);
const plain = await decryptMediaAsync(sealed, keyBase64OrBytes);
encryptedSize(bytes.length); // the stored size, known before sealing
```
`encryptMedia` and `decryptMedia` are the same format in plain JavaScript.

## Do and don't
**Do**
- Make one new random key per item.
- Keep the key somewhere other than next to the ciphertext.

**Don't**
- Don't accept a key that is not 32 bytes (it throws).
- Don't treat a decrypt error as "try again with no check": it means tampering or a wrong key.
