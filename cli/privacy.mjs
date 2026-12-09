// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The closed vocabulary for privacy labels (docs/product/SPEC-PRIVACY-LAYER.md piece 1, docs/product/PRIVACY-LABELS.md).
// A label says what a component's code does with data; it makes no compliance claim. Pure, offline, no I/O.

/** Data types a component may declare. Aligned with the Apple privacy-label and Google Data safety categories, plus text_input, credentials and other. */
export const DATA_TYPES = [
  'contact_info', 'health_fitness', 'financial_info', 'location', 'sensitive_info', 'contacts', 'user_content',
  'photos_videos', 'audio', 'search_history', 'identifiers', 'usage_data', 'diagnostics', 'credentials', 'text_input', 'other',
];

const KEYS = ['dataTypes', 'purpose', 'leavesDevice', 'retention', 'consentNeeded'];
const blank = (v) => typeof v !== 'string' || v.trim() === '';
/** Longest purpose or retention text. */
export const MAX_TEXT = 200;
const hasControl = (v) => [...v].some((ch) => { const n = ch.codePointAt(0); return n < 0x20 || (n >= 0x7f && n <= 0x9f) || n === 0x2028 || n === 0x2029; });
/** Words a label must never use: it is a declaration, not a compliance or security claim (docs/product/PRIVACY-LABELS.md). */
const CLAIM = /\b(compliant|compliance|gdpr|ccpa|hipaa|secure[ds]?|securely|security)\b/i;

/** Problems with one label ([] when fine). Never throws, never mutates. */
export function validatePrivacy(label) {
  if (label === null || typeof label !== 'object' || Array.isArray(label)) return ['privacy label must be an object'];
  const proto = Object.getPrototypeOf(label);
  if (proto !== Object.prototype && proto !== null) return ['privacy label must be a plain object (no class instance, no inherited fields)'];
  const problems = [];
  const own = Reflect.ownKeys(label);
  const extra = own.filter((k) => typeof k !== 'string' || !KEYS.includes(k));
  if (extra.length) problems.push(`privacy has unknown keys: ${extra.map(String).join(', ')}`);
  for (const k of own) {
    const desc = Object.getOwnPropertyDescriptor(label, k);
    if (desc && ('get' in desc || 'set' in desc)) problems.push(`privacy.${String(k)} must be a plain value, not a getter or setter`);
  }
  if (problems.some((p) => p.includes('getter'))) return problems;
  const d = Object.hasOwn(label, 'dataTypes') ? label.dataTypes : undefined;
  if (!Array.isArray(d)) problems.push('privacy.dataTypes must be a list');
  else {
    if (d.length === 0) problems.push('privacy.dataTypes must not be empty');
    const seen = new Set();
    for (let i = 0; i < d.length; i += 1) {
      if (!(i in d)) { problems.push(`privacy.dataTypes has a gap at position ${i}`); continue; }
      const t = d[i];
      if (typeof t !== 'string' || !DATA_TYPES.includes(t)) problems.push(`privacy.dataTypes has unknown data type ${JSON.stringify(t)}; allowed: ${DATA_TYPES.join(', ')}`);
      else if (seen.has(t)) problems.push(`privacy.dataTypes has a duplicate data type ${JSON.stringify(t)}`);
      else seen.add(t);
    }
  }
  const val = (k) => (Object.hasOwn(label, k) ? label[k] : undefined);
  for (const k of ['purpose', 'retention']) {
    const v = val(k);
    if (blank(v)) { problems.push(`privacy.${k} must be a non-empty string`); continue; }
    if (v.length > MAX_TEXT) problems.push(`privacy.${k} is longer than ${MAX_TEXT} characters`);
    if (hasControl(v)) problems.push(`privacy.${k} must not contain line breaks, tabs or other control characters`);
    const claim = CLAIM.exec(v);
    if (claim) problems.push(`privacy.${k} must not make a compliance or security claim (found ${JSON.stringify(claim[0])})`);
  }
  if (typeof val('leavesDevice') !== 'boolean') problems.push('privacy.leavesDevice must be true or false');
  if (typeof val('consentNeeded') !== 'boolean') problems.push('privacy.consentNeeded must be true or false');
  if (val('leavesDevice') === true) {
    if (Array.isArray(d) && d.length === 0) problems.push('privacy.leavesDevice is true but privacy.dataTypes is empty: say what leaves the device');
    if (typeof val('retention') === 'string' && val('retention').trim().toLowerCase() === 'none' && val('consentNeeded') === false) problems.push('privacy.leavesDevice is true: state a retention other than "none" or set consentNeeded to true');
  }
  return problems;
}

/** The data types of a label as a display string, only values from the closed vocabulary (so a bad value can never reach output). */
export function dataTypesText(label) {
  const d = label && Array.isArray(label.dataTypes) ? label.dataTypes : [];
  return d.filter((t) => DATA_TYPES.includes(t)).join(', ');
}
