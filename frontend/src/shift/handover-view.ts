import { css, html, nothing, type TemplateResult } from 'lit';
import { dayMonthTimeText, timeText } from '../api/day-format';
import type { ShiftHandover } from '../api/shift-handover';
import type { DetailPage } from '../api/shift-handover-logic';
import { docLang } from '../i18n/core';
import { sh } from '../i18n/shift-handover';

/**
 * SHIFT-HANDOVER-2640: one handover drawn the same way on the screen's card and in the history's detail: who handed over and when, the
 * state for this reader (waiting to be read / read), the notes, the open items handed on, how many of the previous shift's items were
 * closed and who acknowledged it, each reader with the time (review M1). `clamp` = the card (notes and items cut to fit the screen
 * without scrolling); the history detail shows them whole, one page at a time (`handoverPage`, review M3).
 */
export const handoverCss = css`
  .hv { display: grid; gap: var(--sw-s-3); min-inline-size: 0; align-content: start; }
  .hv-meta { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .hv-who { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-when { color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
  .hv-state {
    display: inline-flex; align-items: center; gap: var(--sw-s-1); border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2);
    font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; margin-inline-start: auto;
  }
  .hv-state[data-state='waiting'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .hv-state[data-state='read'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .hv-notes { margin: 0; white-space: pre-line; overflow-wrap: anywhere; color: var(--sw-text); line-height: 1.5; }
  .hv-notes[data-empty] { color: var(--sw-text-3); }
  .hv[data-clamp] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-lines, 6); line-clamp: var(--hv-lines, 6); overflow: hidden; }
  .hv-h { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
  .hv-items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
  .hv-items li { display: flex; gap: var(--sw-s-2); align-items: baseline; min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-items li::before { content: ''; flex: none; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: 50%; background: var(--sw-warning); transform: translateY(-0.1em); }
  .hv[data-clamp] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; line-clamp: 1; overflow: hidden; }
  .hv-more, .hv-closed, .hv-reads { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .hv-reads .who { color: var(--sw-text); }
  .hv[data-clamp] .hv-reads { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  /* a page of the history's detail: the text was cut to fit (textPages / itemPages); the clamp is only the safety net */
  .hv[data-page] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
  .hv[data-page] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
`;

/** The time of a reading: the time alone on the handover's own day, else the day too. */
function readAt(at: string, created: string, zone: string, lang: 'he' | 'en'): string {
  return Math.abs(Date.parse(at) - Date.parse(created)) < 20 * 3600_000 ? timeText(at, { timeZone: zone }) : dayMonthTimeText(at, { timeZone: zone, lang });
}

/** "אישורי קריאה: בן 15:05 · אני 15:06" - every reader with the time, in the order they read it. */
function readsLine(h: ShiftHandover, zone: string): TemplateResult {
  const lang = docLang(['en']);
  return html`<p class="hv-reads" data-reads>${sh('readsLabel')}: ${h.reads.map((r, i) => html`${i ? ' · ' : ''}<span class="who" dir=${r.me ? nothing : 'auto'} data-reader>${r.me ? sh('meInList') : r.name}</span>
    <bdi>${readAt(r.at, h.created_at, zone, lang)}</bdi>`)}</p>`;
}

function metaLine(h: ShiftHandover, zone: string): TemplateResult {
  const lang = docLang(['en']);
  return html`<div class="hv-meta">
    <span class="hv-who" dir=${h.author.me ? nothing : 'auto'} data-author>${h.author.me ? sh('me') : h.author.name}</span>
    <span class="hv-when" data-created><bdi>${dayMonthTimeText(h.created_at, { timeZone: zone, lang })}</bdi></span>
    <span class="hv-state" data-state=${h.state}>${h.state === 'read' ? sh('stRead') : sh('stWaiting')}</span>
  </div>`;
}

function closedLine(h: ShiftHandover): TemplateResult | typeof nothing {
  return h.closed.length ? html`<p class="hv-closed" data-closed>${h.closed.length === 1 ? sh('closedOne') : sh('closedN', { n: h.closed.length })}</p>` : nothing;
}

/** One page of the history's detail (review M3; api/shift-handover-logic.ts detailPages): the notes (cut to fit; a later page of them
 * is "continued"), the open items, or both; the closed count and the readers on the last page. */
export function handoverPage(h: ShiftHandover, zone: string, page: DetailPage, last: boolean): TemplateResult {
  return html`<div class="hv" data-page data-handover=${h.id}>
    ${metaLine(h, zone)}
    ${page.notes !== null
      ? html`${page.notesCont ? html`<h4 class="hv-h" data-cont>${sh('notesCont')}</h4>` : nothing}
          <p class="hv-notes" ?data-empty=${!page.notes} dir=${page.notes ? 'auto' : nothing} data-notes>${page.notes || sh('noNotes')}</p>`
      : nothing}
    ${page.items
      ? html`<h4 class="hv-h">${sh('itemsTitle')}</h4>
          <ul class="hv-items" data-items>${page.items.map((it) => html`<li><span dir="auto">${it}</span></li>`)}</ul>`
      : nothing}
    ${last ? closedLine(h) : nothing}
    ${last && h.reads.length ? readsLine(h, zone) : nothing}
  </div>`;
}

/** The screen's card: notes and items clamped to fit (`maxItems` items, then "ועוד N"; 0: how many there are, and none of them). `brief`: only what was handed over, without who read it already. */
export function handoverView(h: ShiftHandover, zone: string, o: { maxItems?: number; brief?: boolean } = {}): TemplateResult {
  const shown = h.items.slice(0, o.maxItems ?? 4);
  return html`<div class="hv" data-clamp data-handover=${h.id}>
    ${metaLine(h, zone)}
    <p class="hv-notes" ?data-empty=${!h.notes} dir=${h.notes ? 'auto' : nothing} data-notes>${h.notes || sh('noNotes')}</p>
    ${h.items.length && !shown.length ? html`<p class="hv-h" data-count>${sh('itemsTitle')}: ${h.items.length}</p>` : h.items.length
      ? html`<h4 class="hv-h">${sh('itemsTitle')}</h4>
          <ul class="hv-items" data-items>${shown.map((it) => html`<li><span dir="auto">${it}</span></li>`)}</ul>
          ${h.items.length > shown.length ? html`<p class="hv-more" data-more>${sh('moreItems', { n: h.items.length - shown.length })}</p>` : nothing}`
      : nothing}
    ${o.brief ? nothing : html`${closedLine(h)}
    ${h.reads.length ? readsLine(h, zone) : nothing}`}
  </div>`;
}

/** A handover's shift as "11.10 15:00 – 12.10 03:00" in the installation's zone. */
export function shiftSpan(h: ShiftHandover, zone: string): string {
  const lang = docLang(['en']);
  return `${dayMonthTimeText(h.window.from, { timeZone: zone, lang })} – ${dayMonthTimeText(h.window.to, { timeZone: zone, lang })}`;
}
