/**
 * HEALTH-WARN-2620 (owner 10.12) - which health problems raise the shell's top banner, and the user's "הסתר".
 *
 * - Only BLOCKING problems (level `error`) raise the banner. A non-blocking one (level `warning`, orange) shows in Health, in the
 *   bell and as the orange status dot - never the permanent top banner - unless the administrator turned on the setting
 *   `health.banner_warnings` ("הצג אזהרות לא משביתות בראש המסך"); then the warnings join the banner (orange when there is no error).
 * - "הסתר" hides the banner for this user until the problems shown change (another item, another level) or 24 hours pass. Kept on the
 *   server in /me/prefs `health.banner_hidden` = {sig, at}, so it follows the user to another device; without a backend (the static
 *   demo) or when the write fails it holds for the page only.
 * Pure helpers (Node unit spec tests/unit-health-warn-2620.spec.ts); the store is shell/health-banner.ts.
 */
// Node-safe: no import that reaches the browser (the unit spec loads this file in Node)

/** HEALTH-WARN-2620: the three levels beside every status - ok (green), warning (orange: degraded, nothing blocking), error (red:
 * blocking). An older server sends no level: it is derived from the status. */
export type HealthLevel = 'ok' | 'warning' | 'error';
export const levelOf = (x: { status: string; level?: string | null }): HealthLevel =>
  x.level === 'ok' || x.level === 'warning' || x.level === 'error' ? x.level : x.status === 'error' ? 'error' : x.status === 'warn' ? 'warning' : 'ok';

interface Item {
  id: string;
  status: string;
  level?: string | null;
  label: string;
}

export type BannerTone = 'error' | 'warning';
export interface BannerHidden {
  sig: string;
  at: string;
}

export const HIDE_MS = 24 * 3600 * 1000;

/** The items the banner shows and its tone, or null when there is no banner. */
export function bannerOf<T extends Item>(s: { items: T[] } | null, showWarnings: boolean): { tone: BannerTone; items: T[] } | null {
  if (!s || !Array.isArray(s.items)) return null;
  const errors = s.items.filter((i) => levelOf(i) === 'error');
  const warnings = showWarnings ? s.items.filter((i) => levelOf(i) === 'warning') : [];
  if (!errors.length && !warnings.length) return null;
  return { tone: errors.length ? 'error' : 'warning', items: [...errors, ...warnings] };
}

/** What the banner shows, as one comparable word: the item ids with their levels, sorted (labels are not in it - a language switch
 * or a reworded label is not a new problem). Only the characters the server's validator accepts. */
export function bannerSig(items: Item[]): string {
  return items
    .map((i) => `${i.id}:${levelOf(i)}`.replace(/[^A-Za-z0-9_.:=-]/g, '_'))
    .sort()
    .join('|')
    .slice(0, 400);
}

export function parseHidden(raw: unknown): BannerHidden | null {
  if (!raw || typeof raw !== 'object') return null;
  const { sig, at } = raw as Record<string, unknown>;
  return typeof sig === 'string' && typeof at === 'string' && Number.isFinite(Date.parse(at)) ? { sig, at } : null;
}

/** Hidden while the same problems are shown and for at most 24 hours after "הסתר" (a clock moved back counts as not hidden). */
export function isHidden(h: BannerHidden | null, sig: string, now: number): boolean {
  if (!h || h.sig !== sig) return false;
  const age = now - Date.parse(h.at);
  return age >= 0 && age < HIDE_MS;
}

