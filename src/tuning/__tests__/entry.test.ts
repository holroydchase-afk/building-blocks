// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// TUNE-X-1..3 (intake #162): a consumer can import the tuning kit, RangeSlider, SensitiveField and scrubForLog.
import * as fs from 'fs';
import * as path from 'path';
import * as tuning from '../index';
import * as native from '../../native';
import * as platform from '../../platform';

const ROOT = path.resolve(__dirname, '..', '..', '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { exports: Record<string, unknown> };

describe('TUNE-X tuning kit entry', () => {
  it('TUNE-X-1 package exports ./tuning as one src entry, and ./native and ./platform exist', () => {
    expect(pkg.exports['./tuning']).toEqual({ types: './src/tuning/index.ts', default: './src/tuning/index.ts' });
    expect(pkg.exports['./native']).toBeDefined();
    expect(pkg.exports['./platform']).toBeDefined();
  });
  it('TUNE-X-2 the tuning entry exports its pure functions and parts', () => {
    for (const name of ['createTuning', 'exportValues', 'describeTuning', 'applyValues', 'checkReadability', 'normalizeHex', 'OptionTabs', 'AppearanceSwitch', 'LiveSlider', 'EasyViewSwitch', 'useTuning']) {
      expect({ name, type: typeof (tuning as Record<string, unknown>)[name] }).toEqual({ name, type: 'function' });
    }
  });
  it('TUNE-X-3 native exports RangeSlider and SensitiveField, platform exports scrubForLog', () => {
    expect(native.RangeSlider).toBeDefined();
    expect(native.SensitiveField).toBeDefined();
    expect(typeof platform.scrubForLog).toBe('function');
  });
});
