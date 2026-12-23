/**
 * METER-SETTINGS-2790: what a time on the page "data retention" means for the data that is already there. Pure: the page and the tests read it. The moments
 * are the server's (services/energy_sampler.retention, services/meter_watch.retention), which deletes once an hour.
 */
import { estimateBytes, type EnergySettings, type RetentionKey, type RetentionPatch } from '../api/electricity-meters';

const DAY = 86_400_000;
const DAYS_PER_MONTH = 30.44;

/** Everything of this class before the moment is deleted when the time is `value`. */
export function cutOf(key: RetentionKey, value: number, now: number): number {
  if (key === 'bill_retention_years') {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setFullYear(d.getFullYear() - value);
    return d.getTime();
  }
  return now - value * (key.endsWith('_months') ? DAYS_PER_MONTH : 1) * DAY;
}

/** The times of the patch that are shorter than they were and leave out something that is stored, each with the moment. A server that does not say what
 * is the oldest leaves no way to know, so a shorter time counts as one that deletes. */
export function cuts(d: EnergySettings, patch: RetentionPatch, now: number): { key: RetentionKey; before: number }[] {
  return (Object.entries(patch) as [RetentionKey, number][]).flatMap(([key, value]) => {
    if (value >= d[key]) return [];
    const before = cutOf(key, value, now);
    const oldest = d.oldest[key];
    return oldest === null || (oldest !== undefined && Date.parse(oldest) >= before) ? [] : [{ key, before }];
  });
}

/** What the files take when every time is full, with these times; the drafts are not counted. */
export const fullBytes = (d: EnergySettings, patch: RetentionPatch): number =>
  (Object.keys(d.usage) as RetentionKey[]).filter((k) => !d.unnamed.includes(k)).reduce((s, k) => {
    const value = patch[k] ?? d[k];
    const most = estimateBytes(k, value, d.meter_count);
    return s + (value < d[k] ? most : Math.max(most, d.usage[k] ?? 0)); // the files of the bills take more than their numbers
  }, 0);
export const usedBytes = (d: EnergySettings): number => Object.values(d.usage).reduce<number>((s, v) => s + (v ?? 0), 0);
