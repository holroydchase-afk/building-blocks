// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// CL-84 (docs/product/SPEC-MEDIA-LAYER.md): the policy is ONE deeply frozen code object, with a version, no setter and no
// outside input. Ported from the seed's policy tests; changing a policy argument changes what the cleaner keeps.
// Written first (red) by qa-tdd, 2026-11-28.
'use strict'; // the jest-expo preset compiles modules sloppy; CL-84 is about what a strict caller sees
import fs from 'node:fs';
import path from 'node:path';
import * as media from '..';
import { cleanImage } from '../clean';
import { DISPLAY_LONG_EDGE, DISPLAY_QUALITY, THUMB_MAX_BYTES, THUMB_TARGET_BYTES, processImage, type Manipulator } from '../pipeline';
import { MEDIA_POLICY, type MediaPolicy } from '../policy';
import { iosReencode, segments, startsWith } from '../testing';

// Deeply frozen, as the pipeline now requires of any policy it is given (PS-R7).
const withFields = (f: Partial<MediaPolicy['fields']>): MediaPolicy => Object.freeze({ ...MEDIA_POLICY, fields: Object.freeze({ ...MEDIA_POLICY.fields, ...f }), compression: Object.freeze({ ...MEDIA_POLICY.compression }) });
const withCompression = (c: Partial<MediaPolicy['compression']>): MediaPolicy => Object.freeze({ ...MEDIA_POLICY, fields: Object.freeze({ ...MEDIA_POLICY.fields }), compression: Object.freeze({ ...MEDIA_POLICY.compression, ...c }) });
const SRC = path.join(__dirname, '..');

describe('CL-84 the default policy', () => {
  it('CL-84 location default is strip, and building a variant never changes the default', () => {
    expect(MEDIA_POLICY.fields.location).toBe('strip');
    const keep: MediaPolicy = withFields({ location: 'keep' });
    const extract: MediaPolicy = withFields({ location: 'extract' });
    expect([keep.fields.location, extract.fields.location]).toEqual(['keep', 'extract']);
    expect(MEDIA_POLICY.fields.location).toBe('strip');
  });

  it('CL-84 is deeply frozen and has version 1', () => {
    expect(MEDIA_POLICY.version).toBe(1);
    expect(Object.isFrozen(MEDIA_POLICY)).toBe(true);
    expect(Object.isFrozen(MEDIA_POLICY.fields)).toBe(true);
    expect(Object.isFrozen(MEDIA_POLICY.compression)).toBe(true);
  });

  it('CL-84 assignment, new properties and delete all throw in strict mode, at every level', () => {
    const p = MEDIA_POLICY as unknown as { version: number; fields: Record<string, string>; compression: Record<string, unknown>; extra?: unknown };
    expect(() => { p.version = 2; }).toThrow(TypeError);
    expect(() => { p.fields.location = 'keep'; }).toThrow(TypeError);
    expect(() => { p.fields.gps = 'keep'; }).toThrow(TypeError);
    expect(() => { p.compression.enabled = false; }).toThrow(TypeError);
    expect(() => { p.compression.quality = 1; }).toThrow(TypeError);
    expect(() => { p.extra = 1; }).toThrow(TypeError);
    expect(() => { delete (p.fields as { icc?: string }).icc; }).toThrow(TypeError);
    expect(MEDIA_POLICY.fields.location).toBe('strip');
    expect(MEDIA_POLICY.version).toBe(1);
  });

  it('CL-84 default field rules: date extracted, colour profile kept, everything else stripped', () => {
    expect(MEDIA_POLICY.fields).toEqual({
      location: 'strip', datetime: 'extract', camera: 'strip', orientation: 'strip', software: 'strip',
      makernote: 'strip', xmp: 'strip', icc: 'keep', faces: 'strip', other: 'strip',
    });
  });

  it('CL-84 default compression: on, JPEG, 2048 px long edge, quality 0.82, thumbnail 40 000 bytes (hard cap 48 000)', () => {
    expect(MEDIA_POLICY.compression).toEqual({
      enabled: true, format: 'jpeg', long_edge: 2048, quality: 0.82, thumb_target_bytes: 40_000, thumb_max_bytes: 48_000,
    });
    expect([DISPLAY_LONG_EDGE, DISPLAY_QUALITY, THUMB_TARGET_BYTES, THUMB_MAX_BYTES])
      .toEqual([2048, 0.82, 40_000, 48_000]);
  });

  it('CL-84 the public entry has no setter, loader or switch for the policy', () => {
    const api = media as Record<string, unknown>;
    expect(Object.keys(api).filter((k) => /(set|load|read|fetch|configure|override|enable|disable).*policy|policy.*(set|load|override)/i.test(k))).toEqual([]);
    expect(api.MEDIA_POLICY).toBe(MEDIA_POLICY);
  });

  it('CL-84 no source file reads the policy from storage, the network or the environment', () => {
    const files = fs.readdirSync(SRC).filter((f) => /\.ts$/.test(f)).map((f) => path.join(SRC, f));
    expect(files.length).toBeGreaterThan(5);
    const hits = files.filter((f) => /process\.env|__DEV__|localStorage|sessionStorage|AsyncStorage|\bfetch\s*\(|XMLHttpRequest|require\s*\(\s*['"][^.]/.test(fs.readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''))).map((f) => path.basename(f));
    expect(hits).toEqual([]);
  });
});

describe('CL-84 an argument policy changes the result; the library never reads one from anywhere else', () => {
  const icc = (b: Uint8Array) => segments(b).head.filter((s) => s.marker === 0xe2 && startsWith(s.payload, 'ICC_PROFILE'));

  it('CL-84 icc keep (default) keeps the colour profile; icc strip removes it', () => {
    const src = iosReencode();
    expect(icc(cleanImage(src))).toHaveLength(1);
    expect(icc(cleanImage(src, MEDIA_POLICY))).toHaveLength(1);
    expect(icc(cleanImage(src, withFields({ icc: 'strip' })))).toHaveLength(0);
  });

  function manipulator() {
    const calls: { size: { width: number; height: number }; quality: number }[] = [];
    const files = new Map<string, Uint8Array>();
    let n = 0;
    const m: Manipulator = {
      load: async (uri) => ({ width: 4032, height: 3024, handle: uri }),
      render: async (_img, size, quality) => {
        calls.push({ size, quality });
        const uri = `file:///cache/p-${++n}.jpg`;
        files.set(uri, iosReencode(size.width, size.height, 64));
        return { uri, ...size };
      },
    };
    return { m, calls, readBytes: async (u: string) => files.get(u)! };
  }

  it('CL-84 long edge and quality come from the policy (1024 px at 0.5; original = full size; default 2048 at 0.82)', async () => {
    const a = manipulator();
    await processImage({ uri: 'file:///pick/1.jpg' }, { manipulator: a.m, readBytes: a.readBytes, policy: withCompression({ long_edge: 1024, quality: 0.5 }) });
    expect(a.calls[0]).toEqual({ size: { width: 1024, height: 768 }, quality: 0.5 });

    const b = manipulator();
    await processImage({ uri: 'file:///pick/1.jpg' }, { manipulator: b.m, readBytes: b.readBytes, policy: withCompression({ long_edge: 'original' }) });
    expect(b.calls[0]!.size).toEqual({ width: 4032, height: 3024 });

    const c = manipulator();
    await processImage({ uri: 'file:///pick/1.jpg' }, { manipulator: c.m, readBytes: c.readBytes });
    expect(c.calls[0]).toEqual({ size: { width: 2048, height: 1536 }, quality: 0.82 });
  });

  it('CL-84 a variant that stops stripping a group is honoured by cleanImage (datetime, software and others set to keep keep their segment; location, camera, makernote and faces can never be kept, PS-R7)', () => {
    const src = iosReencode();
    const everythingKept = withFields({ datetime: 'keep', orientation: 'keep', software: 'keep', xmp: 'keep', other: 'keep' }) // location, camera, makernote and faces can never be kept (PS-R7);
    expect(segments(cleanImage(src, everythingKept)).head.some((s) => s.marker === 0xe1)).toBe(true);
    expect(segments(cleanImage(src, withFields({ other: 'strip' }))).head.some((s) => s.marker === 0xe1)).toBe(false);
  });
});
