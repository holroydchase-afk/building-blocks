// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// MK-1..MK-6 gap tests (docs/product/SPEC-MEDIA-KEYS.md) added by qa-tdd after the build: format layout, key-length
// boundaries, async refusals on every provider, provider fallback, and "randomness only from randomBytes".
import { webcrypto } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { toBase64 } from '../../platform';
import { nobleAesGcm, pickAesGcm, registerNativeAesGcm, webCryptoAesGcm, type AesGcm } from '../aesGcm';
import { CHUNK_SIZE, decryptMedia, decryptMediaAsync, encryptMedia, encryptMediaAsync, encryptedSize } from '../mediaSeal';

const subtle = webcrypto.subtle as unknown as SubtleCrypto;
const providers: [string, AesGcm][] = [['noble', nobleAesGcm], ['webcrypto', webCryptoAesGcm(subtle)]];
const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 0xff);
const key = (seed = 1) => Uint8Array.from({ length: 32 }, (_, i) => (i * 5 + seed) & 0xff);
const prefix = Uint8Array.from([9, 8, 7, 6, 5, 4, 3]);
const FULL = CHUNK_SIZE + 28;

describe('MK-4 the chunk layout is nonce(12) = 7-byte prefix || be32(index) || last flag', () => {
  it('MK-4 the prefix comes from one random(7) call and every chunk carries index and last flag', () => {
    const random = jest.fn((n: number) => (n === 7 ? prefix : new Uint8Array(n)));
    const ct = encryptMedia(bytes(2 * CHUNK_SIZE + 17), key(), random);
    expect(random).toHaveBeenCalledTimes(1);
    expect(random).toHaveBeenCalledWith(7);
    [0, 1, 2].forEach((i) => {
      const nonce = Array.from(ct.subarray(i * FULL, i * FULL + 12));
      expect(nonce).toEqual([...prefix, 0, 0, 0, i, i === 2 ? 1 : 0]);
    });
  });

  it('MK-4 an empty file is one chunk of 28 bytes (nonce plus tag) flagged last', () => {
    const ct = encryptMedia(new Uint8Array(0), key(), () => prefix);
    expect(ct.length).toBe(28);
    expect(encryptedSize(0)).toBe(28);
    expect(ct[11]).toBe(1);
  });

  it('MK-4 index boundary: chunk 256 (the second index byte) round-trips on the async path', async () => {
    const plain = new Uint8Array(256 * CHUNK_SIZE + 3); // zeros: fast to make, the layout is what is under test
    const aes = webCryptoAesGcm(subtle);
    const ct = await encryptMediaAsync(plain, key(), { aes, random: () => prefix });
    expect(Array.from(ct.subarray(256 * FULL + 7, 256 * FULL + 12))).toEqual([0, 0, 1, 0, 1]);
    expect(Buffer.compare(Buffer.from(await decryptMediaAsync(ct, key(), { aes })), Buffer.from(plain))).toBe(0);
  });
});

describe('MK-4 keys that are not 32 bytes are refused on every entry point', () => {
  it.each([0, 1, 31, 33, 64])('a %i byte key is refused by encrypt, decrypt, and their async twins', async (n) => {
    const bad = new Uint8Array(n);
    const good = encryptMedia(bytes(10), key());
    expect(() => encryptMedia(bytes(10), bad)).toThrow();
    expect(() => decryptMedia(good, bad)).toThrow();
    await expect(encryptMediaAsync(bytes(10), bad)).rejects.toThrow();
    await expect(decryptMediaAsync(good, bad)).rejects.toThrow();
  });

  it('a base64 key that decodes to 16 bytes is refused', () => {
    expect(() => encryptMedia(bytes(10), toBase64(new Uint8Array(16)))).toThrow();
  });
});

describe.each(providers)('MK-3/MK-4 decryptMediaAsync refusals on provider %s', (_n, aes) => {
  const ct = () => encryptMedia(bytes(2 * CHUNK_SIZE + 5), key(), () => prefix);

  it('rejects a wrong key', async () => {
    await expect(decryptMediaAsync(ct(), key(2), { aes })).rejects.toThrow();
  });

  it('rejects a flipped ciphertext bit in the first, a middle and the last chunk', async () => {
    for (const at of [20, FULL + 100, 2 * FULL + 14]) {
      const t = ct();
      t[at] = t[at]! ^ 1;
      await expect(decryptMediaAsync(t, key(), { aes })).rejects.toThrow();
    }
  });

  it('rejects a dropped final chunk, a truncated tail and a ciphertext shorter than one chunk overhead', async () => {
    await expect(decryptMediaAsync(ct().subarray(0, 2 * FULL), key(), { aes })).rejects.toThrow();
    await expect(decryptMediaAsync(ct().subarray(0, ct().length - 1), key(), { aes })).rejects.toThrow();
    await expect(decryptMediaAsync(new Uint8Array(27), key(), { aes })).rejects.toThrow();
    await expect(decryptMediaAsync(new Uint8Array(0), key(), { aes })).rejects.toThrow();
  });

  it('rejects a chunk spliced in from another encryption under the same key (different file prefix)', async () => {
    const other = encryptMedia(bytes(2 * CHUNK_SIZE + 5), key(), () => Uint8Array.from([1, 1, 1, 1, 1, 1, 1]));
    const spliced = ct();
    spliced.set(other.subarray(FULL, 2 * FULL), FULL);
    await expect(decryptMediaAsync(spliced, key(), { aes })).rejects.toThrow();
    expect(() => decryptMedia(spliced, key())).toThrow();
  });

  it('rejects bytes appended after a complete file', async () => {
    const extra = new Uint8Array(ct().length + 40);
    extra.set(ct());
    await expect(decryptMediaAsync(extra, key(), { aes })).rejects.toThrow();
  });
});

describe('MK-2 provider choice, the other directions', () => {
  afterEach(() => registerNativeAesGcm(null));

  it('MK-2 registerNativeAesGcm(null) puts crypto.subtle (then JavaScript) back in charge', () => {
    registerNativeAesGcm({ ...nobleAesGcm, name: 'native' });
    expect(pickAesGcm({ subtle }).name).toBe('native');
    registerNativeAesGcm(null);
    expect(pickAesGcm({ subtle }).name).toBe('webcrypto');
    expect(pickAesGcm({ subtle: undefined }).name).toBe('noble');
  });

  it('MK-2 a crypto.subtle without importKey (a partial polyfill) falls back to JavaScript', () => {
    expect(pickAesGcm({ subtle: {} as unknown as SubtleCrypto }).name).toBe('noble');
  });

  it('MK-2/MK-3 a registered native provider is the one the async path uses by default, and the bytes still match', async () => {
    const used = jest.fn();
    registerNativeAesGcm({ ...nobleAesGcm, name: 'native', forKey: async (k) => { used(); return nobleAesGcm.forKey(k); } });
    const plain = bytes(CHUNK_SIZE + 9);
    const ct = await encryptMediaAsync(plain, key(), { random: () => prefix });
    expect(used).toHaveBeenCalled();
    expect(Buffer.from(ct)).toEqual(Buffer.from(encryptMedia(plain, key(), () => prefix)));
  });
});

describe('MK-5 ciphertext hides the plaintext', () => {
  it('MK-5 no 16-byte window of a repetitive plaintext appears in the ciphertext, and a run of zeros does not stay zeros', () => {
    const plain = new Uint8Array(3000).fill(0);
    plain.set(bytes(200), 1000);
    const ct = Buffer.from(encryptMedia(plain, key()));
    for (let i = 0; i + 16 <= plain.length; i += 16) {
      expect(ct.includes(Buffer.from(plain.subarray(i, i + 16)))).toBe(false);
    }
  });

  it('MK-5 the same bytes under the same key and the same prefix are identical, but a different prefix changes every byte after the nonce', () => {
    const a = encryptMedia(bytes(500), key(), () => prefix);
    const b = encryptMedia(bytes(500), key(), () => Uint8Array.from([0, 0, 0, 0, 0, 0, 0]));
    expect(Buffer.from(a)).toEqual(Buffer.from(encryptMedia(bytes(500), key(), () => prefix)));
    let same = 0;
    for (let i = 12; i < a.length; i++) if (a[i] === b[i]) same++;
    expect(same).toBeLessThan(20); // chance level is about 2 of 500
  });

  it('MK-5 the async path with the default random also never repeats a file prefix', async () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) seen.add(Buffer.from((await encryptMediaAsync(bytes(10), key())).subarray(0, 7)).toString('hex'));
    expect(seen.size).toBe(20);
  });
});

describe('MK-6 randomness only from randomBytes, never Math.random', () => {
  it('MK-6 encrypting and decrypting on every provider never calls Math.random', async () => {
    const spy = jest.spyOn(Math, 'random').mockImplementation(() => { throw new Error('Math.random used'); });
    try {
      encryptMedia(bytes(CHUNK_SIZE + 1), key());
      for (const [, aes] of providers) {
        const ct = await encryptMediaAsync(bytes(CHUNK_SIZE + 1), key(), { aes });
        await decryptMediaAsync(ct, key(), { aes });
      }
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });

  it('MK-6 the file prefix is whatever the injected random returns (no hidden second source)', () => {
    const ct = encryptMedia(bytes(10), key(), () => prefix);
    expect(Array.from(ct.subarray(0, 7))).toEqual(Array.from(prefix));
  });

  it('MK-6 no source file in crypto or media-cache mentions Math.random outside a comment', () => {
    const roots = [path.join(__dirname, '..'), path.join(__dirname, '..', '..', 'media-cache')];
    const files = roots.flatMap((r) => fs.readdirSync(r).filter((f) => /\.ts$/.test(f)).map((f) => path.join(r, f)));
    expect(files.length).toBeGreaterThan(4);
    for (const f of files) {
      const code = fs.readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
      expect(`${f}: ${/Math\.random/.test(code)}`).toBe(`${f}: false`);
    }
  });
});
