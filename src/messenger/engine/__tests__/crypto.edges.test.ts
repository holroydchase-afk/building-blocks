// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// COV-MC (queue item 21, Dec 19, coverage floor): messenger/engine/crypto.ts was among the ten lowest-covered source
// files (branches 71%). These pin the suite's refusals (a MAC of the wrong length, a signature check with a malformed key)
// and the getRandomValues shim it installs for ts-mls when the runtime has no crypto.getRandomValues (Hermes).
import { messengerCiphersuite } from '../crypto';
import { randomBytes } from '../../../platform';

const realCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
afterEach(() => {
  if (realCrypto) Object.defineProperty(globalThis, 'crypto', realCrypto);
});
const enc = new TextEncoder();

describe('COV-MC-1 refusals', () => {
  it('COV-MC-1 verifyMac is true for the right MAC and false for a changed byte or a MAC of the wrong length', async () => {
    const cs = await messengerCiphersuite(randomBytes);
    const key = randomBytes(32);
    const data = enc.encode('message');
    const mac = await cs.hash.mac(key, data);
    expect(await cs.hash.verifyMac(key, mac, data)).toBe(true);
    const changed = Uint8Array.from(mac); changed[0] = changed[0]! ^ 1;
    expect(await cs.hash.verifyMac(key, changed, data)).toBe(false);
    expect(await cs.hash.verifyMac(key, mac.subarray(0, 16), data)).toBe(false);
    expect(await cs.hash.verifyMac(key, new Uint8Array([...mac, 0]), data)).toBe(false);
  });

  it('COV-MC-2 signature verify is false, not a throw, for a malformed public key or signature', async () => {
    const cs = await messengerCiphersuite(randomBytes);
    const { signKey, publicKey } = await cs.signature.keygen();
    const msg = enc.encode('hello');
    const sig = await cs.signature.sign(signKey, msg);
    expect(await cs.signature.verify(publicKey, msg, sig)).toBe(true);
    await expect(cs.signature.verify(new Uint8Array(5), msg, sig)).resolves.toBe(false);
    await expect(cs.signature.verify(publicKey, msg, new Uint8Array(3))).resolves.toBe(false);
  });
});

describe('COV-MC-3 the getRandomValues shim', () => {
  const counting = () => {
    let calls = 0;
    const random = (n: number) => { calls += 1; return Uint8Array.from({ length: n }, (_v, i) => (i + 1) & 0xff); };
    return { random, calls: () => calls };
  };

  it('COV-MC-3 a crypto object without getRandomValues gets one that fills from the suite\'s own random source', async () => {
    const { random, calls } = counting();
    const bare: { getRandomValues?: unknown } = {};
    Object.defineProperty(globalThis, 'crypto', { value: bare, configurable: true });
    await messengerCiphersuite(random);
    expect(typeof bare.getRandomValues).toBe('function');
    const buf = new Uint16Array(2);
    const out = (bare.getRandomValues as (a: Uint16Array) => Uint16Array)(buf);
    expect(out).toBe(buf);
    expect(Array.from(new Uint8Array(buf.buffer))).toEqual([1, 2, 3, 4]);
    expect(calls()).toBe(1);
  });

  it('COV-MC-3 no crypto object at all gets one defined with the shim', async () => {
    const { random } = counting();
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    await messengerCiphersuite(random);
    const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
    expect(Array.from(c!.getRandomValues!(new Uint8Array(3)))).toEqual([1, 2, 3]);
  });

  it('COV-MC-3 an existing getRandomValues is left alone', async () => {
    const own = jest.fn((a: Uint8Array) => a);
    const c = { getRandomValues: own };
    Object.defineProperty(globalThis, 'crypto', { value: c, configurable: true });
    await messengerCiphersuite(counting().random);
    expect(c.getRandomValues).toBe(own);
  });
});
