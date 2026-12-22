import type { ConnectCheck, ConnectItem, ConnectPlaces, ConnectResults, FoundMeter } from '../api/electricity-connect';
import { checkMeterName } from './meter-name';

/** METERS-EASY-CONNECT-2780: what the wizard decides, without a screen (tests/unit-meters-connect-2780.spec.ts). */

/** A chosen place as a select's value: `u:<unit id>`, `f:<floor id>` (the whole floor = a shared meter) or '' (no place). */
export type PlaceKey = string;

export const placeKey = (p: { floor_id: string | null; unit_id: string | null } | null | undefined): PlaceKey => (p?.unit_id ? `u:${p.unit_id}` : p?.floor_id ? `f:${p.floor_id}` : '');

/** The ids a place key stands for; a unit brings its floor. A key that is not offered any more is no place. */
export function placeIds(key: PlaceKey, places: ConnectPlaces): { floor_id: string | null; unit_id: string | null } {
  const id = key.slice(2);
  if (key.startsWith('u:')) {
    const u = places.units.find((x) => x.id === id);
    return u ? { floor_id: u.floor_id, unit_id: u.id } : { floor_id: null, unit_id: null };
  }
  return { floor_id: key.startsWith('f:') && places.floors.some((f) => f.id === id) ? id : null, unit_id: null };
}

/** What the person set for one meter. A suggestion is only shown until it is approved or another value is chosen (`*Asked`). */
export interface Draft {
  name: string;
  place: PlaceKey;
  main: boolean;
  /** the current-transformer ratio as typed */
  ratio: string;
  suggestPlace: PlaceKey;
  suggestMain: boolean;
}

export const draftOf = (m: FoundMeter): Draft => ({ name: m.name, place: '', main: false, ratio: '1', suggestPlace: placeKey(m.place), suggestMain: m.main });

export const pendingPlace = (d: Draft): boolean => !!d.suggestPlace;
export const isPending = (d: Draft): boolean => pendingPlace(d) || d.suggestMain;

/** Take what was suggested for this meter. */
export const approve = (d: Draft): Draft => ({ ...d, place: d.suggestPlace || d.place, main: d.main || d.suggestMain, suggestPlace: '', suggestMain: false });

/** A ratio as typed ("40", "200/5" as printed on the transformer): the number, or null. */
export function ratioOf(text: string): number | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?)\s*)?$/.exec(text);
  if (!m) return null;
  const n = Number(m[1].replace(',', '.')) / (m[2] ? Number(m[2].replace(',', '.')) : 1);
  return Number.isFinite(n) && n > 0 && n <= 10_000 ? Math.round(n * 10_000) / 10_000 : null;
}

export type FoundFilter = 'new' | 'doubt' | 'connected' | 'blocked';

export function kindOf(m: FoundMeter): Exclude<FoundFilter, 'doubt'> {
  return m.already_meter_id ? 'connected' : m.blocked ? 'blocked' : 'new';
}

/** The meters that carry a note in the list (connect-words.ts `doubtText`): not sure it is the right one, or it gives no reading now. */
const doubtful = (m: FoundMeter): boolean => m.confidence !== 'high' || m.counter.value == null || !['ok', 'none'].includes(m.link.state);
export const inFilter = (m: FoundMeter, f: FoundFilter): boolean => (f === 'doubt' ? kindOf(m) === 'new' && doubtful(m) : kindOf(m) === f);

export const matches = (m: FoundMeter, needle: string): boolean => {
  const q = needle.trim().toLocaleLowerCase();
  return !q || [m.name, m.already_name, m.model, m.area_name, m.counter.ref].some((s) => (s ?? '').toLocaleLowerCase().includes(q));
};

/** The error of each chosen meter's name, by ref ('' = fine). Electricity and water names are apart. */
export function nameErrors(rows: readonly { ref: string; medium: string; name: string }[], existing: Readonly<Record<string, readonly string[]>>): Map<string, string> {
  const seen = new Map<string, number>();
  const key = (r: { medium: string; name: string }) => `${r.medium}|${r.name.trim().toLocaleLowerCase()}`;
  for (const [medium, names] of Object.entries(existing)) for (const name of names) seen.set(key({ medium, name }), (seen.get(key({ medium, name })) ?? 0) + 1);
  for (const r of rows) seen.set(key(r), (seen.get(key(r)) ?? 0) + 1);
  return new Map(rows.map((r) => [r.ref, checkMeterName(r.name, (seen.get(key(r)) ?? 0) > 1 ? [r.name] : []).error]));
}

export function itemOf(m: FoundMeter, d: Draft, places: ConnectPlaces, acceptNoReading: boolean, seen: ConnectCheck | undefined): ConnectItem {
  return {
    ref: m.counter.ref, medium: m.medium, name: d.name.trim(), ...placeIds(d.place, places), ratio: m.ratio_included || m.medium === 'water' ? 1 : (ratioOf(d.ratio) ?? 1),
    main: d.main, accept_no_reading: acceptNoReading, seen: seen?.value != null ? seen.raw : null,
  };
}

/** The checked meters with the ones that need a person first; the order of the building inside each group. */
export const byTrouble = (checks: readonly ConnectCheck[]): ConnectCheck[] => [...checks].sort((a, b) => rank(a) - rank(b));
const rank = (c: ConnectCheck): number => (!c.ok ? 0 : c.warnings.length ? 1 : 2);

/** What is left to connect after a save: the meters that failed. */
export const failedRefs = (r: ConnectResults): Set<string> => new Set(r.items.filter((i) => i.status === 'failed').map((i) => i.ref));

export const pagesOf = (n: number, per: number): number => Math.max(1, Math.ceil(n / Math.max(1, per)));
export const pageRows = <T>(rows: readonly T[], page: number, per: number): T[] => {
  const p = Math.min(Math.max(1, page), pagesOf(rows.length, per));
  return rows.slice((p - 1) * per, p * per);
};

export function partsOf<T>(rows: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(rows.length / size) }, (_x, i) => rows.slice(i * size, (i + 1) * size));
}

/** Saves part after part and answers for all of them. When a request breaks after an earlier one was saved, what was saved is not lost from
 *  the answer: the meters of the broken request and of the ones after it are the failed ones. */
export async function savedInParts(parts: readonly ConnectItem[][], save: (part: ConnectItem[]) => Promise<ConnectResults>): Promise<ConnectResults> {
  const all: ConnectResults = { items: [], created: 0, existing: 0, failed: 0 };
  let broken = false;
  for (const [i, part] of parts.entries()) {
    try {
      if (broken) throw new Error('not sent');
      const r = await save(part);
      all.items.push(...r.items);
      all.created += r.created;
      all.existing += r.existing;
      all.failed += r.failed;
    } catch (err) {
      if (!i) throw err;
      broken = true;
      all.items.push(...part.map((x) => ({ ref: x.ref, status: 'failed' as const, meter_id: null, problem: 'not_saved' })));
      all.failed += part.length;
    }
  }
  return all;
}
