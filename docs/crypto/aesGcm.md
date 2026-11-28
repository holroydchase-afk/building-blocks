# aesGcm

## What it is for
AES-256-GCM providers that all produce the same bytes (ciphertext then 16-byte tag): `nobleAesGcm` (JavaScript, the only option in Expo Go), `webCryptoAesGcm(subtle)` (the browser) and a native one an app registers with `registerNativeAesGcm`. `pickAesGcm()` returns the fastest the runtime has.

## Usage
```ts
import { pickAesGcm } from '@holroyd/building-blocks/crypto';

const aes = pickAesGcm();
const sealed = await aes.encrypt(key32, nonce12, plain);
```

## Do and don't
**Do**
- Use a fresh 12-byte nonce for every message under one key.
- Call `forKey` once per file when sealing many chunks.

**Don't**
- Never reuse a nonce with the same key. `encryptMediaAsync` builds nonces for you.

## Security note
Providers are interchangeable only because they are tested against the NIST known-answer vector and a tampered tag is rejected.
