/** VIRTUAL-METER-UI-2810: the two marks of a virtual meter - the word "virtual" beside its name, and how many of its meters are in the number. */
import { html, nothing, type TemplateResult } from 'lit';
import type { VirtualSum } from '../api/electricity-virtual';
import { vt } from '../i18n/virtual-meters';
import { isPart } from './model';
import { countedShort, countedText, lackText } from './words';

const DOT = 'flex:none;inline-size:0.5em;block-size:0.5em;margin-inline-end:0.45em;border-radius:50%;background:currentColor';
const PILL = 'flex:none;display:inline-flex;align-items:center;padding:0.1em 0.6em;border-radius:var(--sw-r-pill);font-size:var(--sw-fs-xs);font-weight:var(--sw-fw-semibold);line-height:1.6;white-space:nowrap';
/** Drawn inside the shared table and tree too, whose own styles do not reach here: it brings its look along. */
export const virtualMark = (): TemplateResult => html`<span data-virtual-mark style="${PILL};background:var(--sw-accent-soft);color:var(--sw-accent-text)">${vt('virtual')}</span>`;

/** `table`: a cell of the shared table, which draws its own chip; `short`: in a narrow column that is titled "state". */
export function countedMark(s: VirtualSum, { table = false, short = false } = {}): TemplateResult {
  const part = isPart(s);
  const tone = part ? 'warn' : 'ok';
  const text = short ? countedShort(s) : countedText(s);
  const say = part ? lackText(s) : nothing;
  if (table) return html`<span class="chip" data-tone=${tone} data-counted=${`${s.counted}/${s.of}`} title=${say}>${text}</span>`;
  return html`<span data-tone=${tone} data-counted=${`${s.counted}/${s.of}`} title=${say}
    style="${PILL};${part ? 'background:var(--sw-warning-soft);color:var(--sw-warning-text)' : 'background:var(--sw-success-soft);color:var(--sw-success-text)'}"><i style=${DOT}></i>${text}</span>`;
}
