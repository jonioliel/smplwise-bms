/**
 * REPORT-STICKER-2820: the pure rules of the stickers page (maintenance/stickers-page.ts) and of its printed sheet - the team's tags and the
 * stickers everybody may scan as one list, and an A4 page with every sticker at its size in real millimetres. The paper is its own document
 * (access-control/events-print.ts printHtml): plain print colours, its own stylesheet, every value escaped.
 */
import { LABEL_INK } from '../design/print-ink';
import type { PublicSticker, StickerKind, StickerList, Tag } from '../api/maintenance';
import type { IconName } from '../components/sw-icon';
import { escapeHtml } from '../access-control/events-print';
import { STICKER_CALL } from '../i18n/msg/stickers';
import { qrPath } from '../tenants/invite-logic';

export interface Row { id: string; scan: 'team' | 'all'; name: string; place: string; icon: IconName; url: string | null; on: boolean; last: string | null; reports: number; sticker: PublicSticker | null; tag: Tag | null }

const KIND_ICONS: Record<StickerKind, IconName> = { elevator: 'elevator', gate: 'doorOpen', light: 'light', power: 'bolt', water: 'drop', waste: 'trash', climate: 'fan', other: 'wrench' };
export const kindIcon = (kind: string): IconName => KIND_ICONS[kind as StickerKind] ?? 'wrench';

/** The page with public stickers opens only when the requests module and the stickers' own setting are on; otherwise the tags page stays as it was. */
export function stickersOn(list: StickerList | null): list is StickerList {
  return !!list && !list.missing.includes('tickets_off') && !list.missing.includes('stickers_off');
}

/** What stops the reports although the setting is on: the intake itself, or the public page (its address, its listener). */
export function blockedBy(missing: readonly string[]): 'intake' | 'page' | null {
  return missing.includes('intake_off') ? 'intake' : missing.length ? 'page' : null;
}

export function rowsOf(stickers: readonly PublicSticker[], tags: readonly Tag[], tagUrl: (t: Tag) => string, target: (t: Tag) => string): Row[] {
  return [
    ...stickers.map((s): Row => ({ id: s.id, scan: 'all', name: s.name, place: s.place, icon: kindIcon(s.kind), url: s.url, on: s.on, last: s.last_scan_at, reports: s.reports_month, sticker: s, tag: null })),
    ...tags.filter((t) => !t.revoked_at).map((t): Row => {
      const about = target(t);
      const name = t.label || about;
      return { id: `tag:${t.id}`, scan: 'team', name, place: about === name ? '' : about, icon: 'qr', url: tagUrl(t), on: true, last: t.last_scan_at, reports: 0, sticker: null, tag: t };
    }),
  ];
}

/** A sticker that is off, or that has no address, would be a dead label on a wall. */
export const printable = (r: Row): boolean => r.on && !!r.url;

// ---------------------------------------------------------------- the paper

/** The sizes in millimetres, and how many of them an A4 sheet takes. */
export const SIZES = [
  { id: 's', w: 60, h: 40, cols: 3, rows: 6 },
  { id: 'm', w: 90, h: 60, cols: 2, rows: 4 },
  { id: 'l', w: 180, h: 125, cols: 1, rows: 2 },
] as const;
export type Size = (typeof SIZES)[number];
export type Words = 'he' | 'both';
export const GAP = 5;
export const topOf = (z: Size): number => (297 - z.rows * z.h - (z.rows - 1) * GAP) / 2;
export const sheetsOf = (count: number, z: Size): number => Math.ceil(count / (z.cols * z.rows));

export const STICKER_CSS = `
@page { size: A4 portrait; margin: 0; }
html, body { margin: 0; padding: 0; background: ${LABEL_INK.paper}; color: ${LABEL_INK.ink}; font-family: "Heebo", "Segoe UI", Arial, sans-serif; line-height: 1.25; }
.a4 { box-sizing: border-box; inline-size: 210mm; block-size: 297mm; overflow: hidden; display: grid; justify-content: center; align-content: start; gap: ${GAP}mm; break-after: page; }
.a4:last-child { break-after: auto; }
.label { box-sizing: border-box; overflow: hidden; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; border: 0.2mm dashed ${LABEL_INK.cut}; break-inside: avoid; }
.label svg { display: block; }
.n { font-weight: 700; overflow-wrap: anywhere; }
.n, .p { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.p { color: ${LABEL_INK.muted}; overflow-wrap: anywhere; -webkit-line-clamp: 2; }
.a { font-weight: 700; white-space: nowrap; }
.a bdi { display: block; }
.n, .p, .a bdi { text-align: right; }
${SIZES.map((z) => `.${z.id} .a4 { grid-template-columns: repeat(${z.cols}, ${z.w}mm); grid-auto-rows: ${z.h}mm; padding-block-start: ${topOf(z)}mm; }
.${z.id} .label { inline-size: ${z.w}mm; block-size: ${z.h}mm; padding: ${z.h * 0.05}mm; gap: ${z.h * 0.05}mm; border-radius: ${z.h * 0.05}mm; font-size: ${z.h * 0.075}mm; }
.${z.id} .label svg { inline-size: ${z.h * 0.72}mm; block-size: ${z.h * 0.72}mm; }
.${z.id} .n { font-size: ${z.h * 0.095}mm; }
.${z.id} .a { margin-block-start: ${z.h * 0.04}mm; font-size: ${z.h * 0.085}mm; }`).join('\n')}
`;

function labelHtml(r: Row, words: Words): string {
  const q = qrPath(r.url ?? '');
  const call = r.scan === 'all' ? `<div class="a"><bdi lang="he" dir="rtl">${STICKER_CALL.he}</bdi>${words === 'both' ? `<bdi lang="en" dir="ltr">${STICKER_CALL.en}</bdi>` : ''}</div>` : '';
  return `<div class="label"><svg viewBox="0 0 ${q.size} ${q.size}" shape-rendering="crispEdges"><rect width="${q.size}" height="${q.size}" fill="${LABEL_INK.paper}"/><path d="${q.d}" fill="${LABEL_INK.code}"/></svg>`
    + `<div><div class="n" dir="auto">${escapeHtml(r.name)}</div>${r.place ? `<div class="p" dir="auto">${escapeHtml(r.place)}</div>` : ''}${call}</div></div>`;
}

export function sheetHtml(rows: readonly Row[], z: Size, words: Words): string {
  const on = rows.filter(printable);
  const per = z.cols * z.rows;
  const pages = Array.from({ length: sheetsOf(on.length, z) }, (_, i) => `<section class="a4">${on.slice(i * per, (i + 1) * per).map((r) => labelHtml(r, words)).join('')}</section>`);
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title> </title></head><body class="${z.id}">${pages.join('')}</body></html>`;
}
