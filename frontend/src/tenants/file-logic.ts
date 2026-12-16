/**
 * TENANTS-FILE-2690: the pure parts of the resident file and the apartment file - the address, the page a panel holds, the "from -> to"
 * lines of a history row. No DOM and no words here (file-words.ts reads the words at render time), so the unit spec reads them in Node.
 */
import { dayText, dayTimeText } from '../api/day-format';

export type FileScope = 'card' | 'unit';
export type PartId = 'details' | 'inquiries' | 'access' | 'payments' | 'messages' | 'activity';
export type Who = 'all' | 'resident' | 'management' | 'system';

export const PART_ORDER: readonly PartId[] = ['details', 'inquiries', 'access', 'payments', 'messages', 'activity'];
export const WHO_ORDER: readonly Who[] = ['all', 'resident', 'management', 'system'];
/** The server's page limit (services/tenants/file.py PAGE_MAX). */
export const PAGE_MAX = 50;

/** `#/tenants/residents/file/<card|unit>/<id>`: the file this address opens, or null. */
export function fileRouteOf(segments: readonly string[] | undefined): { scope: FileScope; id: string } | null {
  const s = segments ?? [];
  if (s[0] !== 'tenants' || s[1] !== 'residents' || s[2] !== 'file') return null;
  const scope = s[3];
  const id = s[4] ?? '';
  return (scope === 'card' || scope === 'unit') && id ? { scope, id } : null;
}

export const fileHref = (scope: FileScope, id: string): string => `#/tenants/residents/file/${scope}/${encodeURIComponent(id)}`;

/** How many rows of `rowH` (with `gap` between them) a box of `height` holds - at least one, at most the server's page. */
export function rowsThatFit(height: number, rowH: number, gap: number): number {
  if (!(height > 0) || !(rowH > 0)) return 1;
  return Math.max(1, Math.min(PAGE_MAX, Math.floor((height + Math.max(0, gap)) / (rowH + Math.max(0, gap)))));
}

export const pagesOf = (total: number, per: number): number => Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, per)));

/** The first and last row of a page, 1-based, for "{from}-{to} of {total}" (0-0 when the part is empty). */
export function spanOf(page: number, per: number, total: number): { from: number; to: number } {
  if (total <= 0) return { from: 0, to: 0 };
  const from = (Math.max(1, page) - 1) * per + 1;
  return { from: Math.min(from, total), to: Math.min(total, from + per - 1) };
}

export interface ChangeLine {
  field: string;
  from: string;
  to: string;
  /** A field that changed without its values in the log (a note): the line names the field only. */
  bare: boolean;
}

/** The "from -> to" lines of a history row's detail (`{field: {from, to}}`, or `{note: {changed: true}}`). */
export function changeLines(detail: Readonly<Record<string, unknown>> | null | undefined): ChangeLine[] {
  const out: ChangeLine[] = [];
  for (const [field, v] of Object.entries(detail ?? {})) {
    if (!v || typeof v !== 'object') continue;
    const o = v as Record<string, unknown>;
    if ('from' in o || 'to' in o) out.push({ field, from: o.from == null ? '' : String(o.from), to: o.to == null ? '' : String(o.to), bare: false });
    else if (o.changed === true) out.push({ field, from: '', to: '', bare: true });
  }
  return out;
}

/** A bare day (`YYYY-MM-DD`: a payment's due day) as the day alone, an instant as the day and the time (api/day-format.ts: the
 * installation's look, dd.mm.yyyy HH:MM; `lang: 'en'` only changes the separator). */
export function whenText(at: string | null | undefined, lang?: string): string {
  if (!at) return '';
  return /^\d{4}-\d{2}-\d{2}$/.test(at) ? dayText(at, { lang }) : dayTimeText(at, { lang });
}

/** Minor units -> "250" / "250.50" (the currency's sign is the caller's). */
export function moneyText(minor: number | null | undefined): string {
  const n = Number(minor ?? 0) / 100;
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
