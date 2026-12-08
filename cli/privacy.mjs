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

/** Problems with one label ([] when fine). Never throws, never mutates. */
export function validatePrivacy(label) {
  if (label === null || typeof label !== 'object' || Array.isArray(label)) return ['privacy label must be an object'];
  const problems = [];
  const extra = Object.keys(label).filter((k) => !KEYS.includes(k));
  if (extra.length) problems.push(`privacy has unknown keys: ${extra.join(', ')}`);
  const d = label.dataTypes;
  if (!Array.isArray(d)) problems.push('privacy.dataTypes must be a list');
  else {
    if (d.length === 0) problems.push('privacy.dataTypes must not be empty');
    for (const t of d) if (typeof t !== 'string' || !DATA_TYPES.includes(t)) problems.push(`privacy.dataTypes has unknown data type ${JSON.stringify(t)}; allowed: ${DATA_TYPES.join(', ')}`);
  }
  if (blank(label.purpose)) problems.push('privacy.purpose must be a non-empty string');
  if (typeof label.leavesDevice !== 'boolean') problems.push('privacy.leavesDevice must be true or false');
  if (blank(label.retention)) problems.push('privacy.retention must be a non-empty string');
  if (typeof label.consentNeeded !== 'boolean') problems.push('privacy.consentNeeded must be true or false');
  return problems;
}
