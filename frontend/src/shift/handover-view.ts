import { css, html, nothing, type TemplateResult } from 'lit';
import { dayMonthTimeText, timeText } from '../api/day-format';
import type { ShiftHandover } from '../api/shift-handover';
import { docLang } from '../i18n/core';
import { sh } from '../i18n/shift-handover';

/**
 * SHIFT-HANDOVER-2640: one handover drawn the same way on the screen's card and in the history's detail: who handed over and when, the
 * state (waiting to be read / read), the notes, the open items handed on, how many of the previous shift's items were closed and who
 * read it. `clamp` = the card (notes and items cut to fit the screen without scrolling); the history detail shows them whole.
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
`;

export function handoverView(h: ShiftHandover, zone: string, o: { clamp?: boolean; maxItems?: number } = {}): TemplateResult {
  const lang = docLang(['en']);
  const max = o.clamp ? (o.maxItems ?? 4) : h.items.length;
  const shown = h.items.slice(0, max);
  // the reader is "you" in the sentence ("קראת" / "ועל ידך"), never "read by me"
  const others = h.reads.filter((r) => !r.me).map((r) => r.name);
  const mine = h.reads.some((r) => r.me);
  const readLine = !others.length ? sh('readByMe') : mine ? sh('readByMeAnd', { names: others.join(', ') }) : sh('readBy', { names: others.join(', ') });
  return html`<div class="hv" ?data-clamp=${!!o.clamp} data-handover=${h.id}>
    <div class="hv-meta">
      <span class="hv-who" dir=${h.author.me ? nothing : 'auto'} data-author>${h.author.me ? sh('me') : h.author.name}</span>
      <span class="hv-when" data-created><bdi>${dayMonthTimeText(h.created_at, { timeZone: zone, lang })}</bdi></span>
      <span class="hv-state" data-state=${h.state}>${h.state === 'read' ? sh('stRead') : sh('stWaiting')}</span>
    </div>
    <p class="hv-notes" ?data-empty=${!h.notes} dir=${h.notes ? 'auto' : nothing} data-notes>${h.notes || sh('noNotes')}</p>
    ${h.items.length
      ? html`<h4 class="hv-h">${sh('itemsTitle')}</h4>
          <ul class="hv-items" data-items>${shown.map((it) => html`<li><span dir="auto">${it}</span></li>`)}</ul>
          ${h.items.length > shown.length ? html`<p class="hv-more" data-more>${sh('moreItems', { n: h.items.length - shown.length })}</p>` : nothing}`
      : nothing}
    ${h.closed.length ? html`<p class="hv-closed" data-closed>${h.closed.length === 1 ? sh('closedOne') : sh('closedN', { n: h.closed.length })}</p>` : nothing}
    ${h.reads.length
      ? html`<p class="hv-reads" data-reads>${readLine} · <bdi>${timeText(h.reads[0].at, { timeZone: zone })}</bdi></p>`
      : nothing}
  </div>`;
}

/** A handover's shift as "11.10 15:00 – 12.10 03:00" in the installation's zone. */
export function shiftSpan(h: ShiftHandover, zone: string): string {
  const lang = docLang(['en']);
  return `${dayMonthTimeText(h.window.from, { timeZone: zone, lang })} – ${dayMonthTimeText(h.window.to, { timeZone: zone, lang })}`;
}
