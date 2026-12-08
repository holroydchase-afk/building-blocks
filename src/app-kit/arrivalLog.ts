// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// When did each notice reach this phone? Kept on the phone only (never sent anywhere). The report has delays in
// seconds and no ids. Nothing here throws.
import type { KV } from '../platform';

export interface Arrival { id: string; arrived_at: number }

export interface ArrivalLog {
  load(userId: string): Promise<Arrival[]>;
  /** Keeps the first arrival per id (a later tap on the same notice does not count) and the last `max`. */
  record(userId: string, id: string, arrivedAt: number): Promise<void>;
  /** For sign-out: nothing about notices stays on a shared phone. */
  clear(userId: string): Promise<void>;
}

export function createArrivalLog(o: { kv: KV; keyPrefix: string; max?: number }): ArrivalLog {
  const max = o.max ?? 200;
  const key = (u: string): string => `${o.keyPrefix}.${u}`;
  const load: ArrivalLog['load'] = async (userId) => {
    try {
      const raw = await o.kv.getItem(key(userId));
      const a: unknown = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(a)) return [];
      return a.filter((x): x is Arrival => typeof x?.id === 'string' && typeof x?.arrived_at === 'number')
        .map((x) => ({ id: x.id, arrived_at: x.arrived_at }));
    } catch {
      return [];
    }
  };
  return {
    load,
    async record(userId, id, arrivedAt) {
      const a = await load(userId);
      if (a.some((x) => x.id === id)) return;
      a.push({ id, arrived_at: arrivedAt });
      try { await o.kv.setItem(key(userId), JSON.stringify(a.slice(-max))); } catch { /* best effort */ }
    },
    async clear(userId) {
      try { await o.kv.removeItem(key(userId)); } catch { /* best effort */ }
    },
  };
}

export interface TimingReport { count: number; p50s: number | null; p90s: number | null; text: string }

export function timingReport(
  arrivals: Arrival[],
  items: { id: string; published_at: string }[],
  opts: { title: string; goalSeconds?: number; minSamples?: number },
): TimingReport {
  const goal = opts.goalSeconds ?? 60;
  const need = opts.minSamples ?? 10;
  const published = new Map(items.map((p) => [p.id, Date.parse(p.published_at)]));
  const delays: number[] = [];
  for (const a of arrivals) {
    const at = published.get(a.id);
    if (at === undefined || Number.isNaN(at)) continue;
    const d = Math.round((a.arrived_at - at) / 1000);
    if (!Number.isFinite(d)) continue;
    delays.push(Math.max(0, d));
  }
  delays.sort((x, y) => x - y);
  const pct = (q: number): number | null => (delays.length ? delays[Math.ceil(q * delays.length) - 1]! : null);
  const p50s = pct(0.5);
  const p90s = pct(0.9);
  const verdict = delays.length === 0 || delays.length < need ? `not enough samples yet (need ${need})` : p90s! <= goal ? 'yes' : 'no';
  const text = [
    opts.title,
    `Measured: ${delays.length}`,
    `Half arrived within: ${p50s ?? '-'} seconds`,
    `90% arrived within: ${p90s ?? '-'} seconds`,
    `Meets the ${goal}-second goal: ${verdict}`,
    `Each delay (seconds): ${delays.join(', ') || '-'}`,
  ].join('\n');
  return { count: delays.length, p50s, p90s, text };
}
