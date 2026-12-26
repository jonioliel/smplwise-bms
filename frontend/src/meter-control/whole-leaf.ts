/** METERS-DIAGRAM-ALL-2830: a meter at the bottom of the whole tree, and the words both forms of the tree say (whole.ts, whole-phone.ts). */
import { html, css, nothing, type TemplateResult } from 'lit';
import '../components/sw-icon';
import { STATUS_LABEL } from '../electricity/meter-card';
import { dt, metersText } from '../i18n/diagram-all';
import { mt } from '../i18n/meter-control';
import type { Control } from './data';
import { isLate, isLive, isOld, lookOf, showLoad, shown, toCheck, type Below, type ControlMeter, type Look } from './model';
import { calc, meterHref, readText, sayState } from './parts';
import { sinceText } from './when';
import { through, type Branch, type Through } from './whole-forest';

export const leafCss = css`
  .lf {
    display: grid;
    align-content: center;
    justify-items: center;
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: 0;
    padding: 0 0.2rem;
    border: thin solid var(--sw-border-strong);
    border-radius: var(--sw-r-xs, 0.45rem);
    background: var(--sw-surface);
    color: var(--sw-text);
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
  }
  .lf .cut {
    max-inline-size: 100%;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
  }
  .lf b {
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
  }
  .lf .u,
  .hd .u {
    font-size: 0.8em;
  }
  .lf b.word {
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-warning-text);
  }
  .lf[data-s='alert'] {
    border-color: var(--sw-warning);
  }
  .lf[data-s='silent'] {
    border-color: var(--sw-warning);
    background: var(--sw-warning-soft);
  }
  .lf.loose {
    border-style: dashed;
    background: transparent;
  }
  /* a board folded into a tile: a thicker foot, as the line its own meters hang from */
  .lf.board {
    border-block-end: 0.2rem solid var(--mc-line);
    font: inherit;
    cursor: pointer;
    container-type: inline-size;
  }
  @container (max-width: 4.5rem) {
    .lf .many sw-icon {
      display: none;
    }
  }
  .lf .two,
  .lf .many {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .lf .many {
    gap: 0.1rem;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
  }
  /* a sum says so before anything else: in a narrow tile the number of meters gives way to the word */
  @container (max-width: 8.5rem) {
    .lf .calc .w,
    .lf .calc ~ .many {
      display: none;
    }
  }
  @container (max-width: 5.5rem) {
    .lf .two:has(.calc) {
      gap: 0.15rem;
    }
    .lf .calc {
      padding: 0;
      background: none;
    }
  }
  .lf:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.08rem;
  }
  @media (hover: hover) and (pointer: fine) {
    .lf:hover {
      background: var(--sw-surface-2);
      border-color: var(--mc-1);
    }
    .lf[data-s='silent']:hover {
      background: color-mix(in oklab, var(--sw-warning-soft) 80%, var(--sw-surface-3));
    }
  }
`;

/** A meter at the bottom of the tree: its name and its load; a press opens its page. `tab`: whether the Tab key stops on it (the arrows reach every one). */
export function leaf(m: ControlMeter, look: Look, say: string, { unit = false, loose = false, tab = true }: { unit?: boolean; loose?: boolean; tab?: boolean } = {}): TemplateResult {
  const v = shown(m, 'power');
  const word = m.status !== 'reporting' ? (m.status === 'stale' && !unit ? dt('silent') : STATUS_LABEL[m.status]) : !isLive(m) ? '' : v === null ? mt('noRead') : null;
  return html`<a class="lf ${loose ? 'loose' : ''}" href=${meterHref(m.id)} tabindex=${tab ? nothing : '-1'} data-s=${look} data-leaf=${m.id} title=${say} aria-label=${say}><span class="cut" dir="auto">${m.name || '–'}</span>${
    word === '' ? html`<b class="mut">–</b>` : word !== null ? html`<b class="word" style=${m.status === 'paused' ? 'color:var(--sw-text-3)' : nothing}>${word}</b>`
      : html`<b class="num ${v === 0 ? 'zero' : ''}" style=${isOld(m) || isLate(m) ? 'color:var(--sw-text-3);font-weight:400' : nothing}>${v === 0 ? '0' : showLoad(v)}${unit ? html`<span class="u">kW</span>` : nothing}</b>`}</a>`;
}

/** A board that stands as one tile, because there is no room for another level of the tree: how much, how many are under it, and a press opens it. */
export function boardTile(m: ControlMeter, n: number, look: Look, say: string, open: () => void, tab: boolean): TemplateResult {
  const { value, worked } = through(m);
  return html`<button type="button" class="lf board" tabindex=${tab ? nothing : '-1'} data-s=${look} data-leaf=${m.id} data-folded title=${say} aria-label=${say} @click=${open}><span class="cut" dir="auto">${m.name || '–'}</span><span class="two"><b class="num ${value === null ? 'mut' : ''}">${showLoad(value)}</b>${worked ? sumMark(m) : nothing}${partOf(m) ? nothing : html`<span class="many num"><sw-icon name="route" size="11"></sw-icon>${n}</span>`}</span></button>`;
}

export const lookIn = (data: Control, m: ControlMeter): Look => lookOf(m, data.alerts.get(m.id) ?? []);
/** Whose a meter is, when somebody said it: its customer, or that it is in two accounts (it stands in the tree once, with all of its load). */
const whose = (m: ControlMeter): string | null => m.customer ?? (m.accounts.length > 1 ? m.whose : null);
export const sayMeter = (data: Control, m: ControlMeter): string => {
  const v = shown(m, 'power');
  return [m.name, whose(m), v !== null && m.status === 'reporting' ? `${showLoad(v)} kW` : null, sayState(m, data.alerts.get(m.id) ?? []), readText(m, m.powerReadAt)].filter(Boolean).join(', ');
};
/** What passes through a board, for a reader: a sum says that it is one. */
export const sayLoad = ({ value, worked }: Through): string => (value === null ? '' : `${showLoad(value)} kW${worked ? ` (${mt('calc')})` : ''}`);
/** What is measured under a board whose number is a sum with only some of the meters under it in it; null = the number is its own, or nothing is missing. */
export const partOf = (m: ControlMeter): Below | null => (through(m).worked && m.below && m.below.measured < m.below.count ? m.below : null);
/** The same in words. */
export const sayPart = ({ measured, count }: Below): string => dt('measured', { ok: measured, n: count });
/** The mark of a sum where no words stand beside it: "computed", and when some of the meters are not measured, how many of them are. `bare`: that number alone. */
export function sumMark(m: ControlMeter, bare = false): TemplateResult {
  const p = partOf(m);
  return p ? html`<span class="calc" data-part title=${`${mt('calc')}. ${sayPart(p)}`}>${bare ? nothing : html`<span class="w">${mt('calcShort')} </span>`}<bdi class="num">${p.measured}/${p.count}</bdi></span>` : calc(true);
}
/** Under this width the mark of a sum in the head of a board has no frame (whole-styles.ts). */
export const SLIM = 106;
const long = (text: string, size: number): number => [...text].reduce((a, c) => a + (/[.,/ ]/.test(c) ? 0.34 : 0.62) * size, 0);
/** What stands beside the sum of a board that is `px` wide: its unit, and its mark, whole or a sign in its place. Never a part of the mark: "17/18" without its
 * first digit is another number. The unit steps aside first. `part`: the mark says how many are measured. The letters are counted as in the largest look. */
export function besideSum(load: string, px: number, size: number, part: Below | null): { unit: boolean; mark: TemplateResult } {
  const words = part ? [`${part.measured}/${part.count}`] : px < 130 ? [mt('calcShort')] : [mt('calc'), mt('calcShort')];
  const say = part ? `${mt('calc')}. ${sayPart(part)}` : mt('calc');
  const free = px - 22 - long(load, size) - (px < SLIM ? 3 : 18);
  for (const unit of px < 130 ? [false] : [true, false]) {
    const word = words.find((w) => long(w, 11) <= free - (unit ? 20 : 0));
    if (word) return { unit, mark: html`<span class="calc" ?data-part=${!!part} title=${say}>${part ? html`<bdi class="num">${word}</bdi>` : word}</span>` };
  }
  return { unit: false, mark: sign(say, !!part) };
}
/** Where there is no room for how many are measured: that some are not, or that the number is a sum, with the words for a pointer; a reader has them in the name of the board. */
export const sign = (say: string, part: boolean): TemplateResult => html`<span class="calc sign" title=${say}><sw-icon name=${part ? 'warning' : 'info'} size="12"></sw-icon></span>`;
export const badUnder = (data: Control, b: Branch): number => toCheck(b.under, data.alerts);
/** How many meters are missing from a difference, beside it. */
export const lacking = (n: number): string => (n === 1 ? dt('lacks1') : dt('lacks', { n }));

/** A board that does not report, in words: since when, and how many of the meters under it are measured, as the server counts them. */
export interface Silent {
  since: string;
  sinceShort: string;
  under: string;
  short: string;
  tiny: string;
}
export function saySilent({ m }: Branch): Silent {
  const t = m.powerReadAt ? sinceText(m.powerReadAt) : '';
  const { count: n, measured: ok } = m.below ?? { count: 0, measured: 0 };
  const all = ok === n;
  return {
    since: t ? dt('since', { t }) : dt('never'), sinceShort: t ? dt('sinceShort', { t }) : dt('never'),
    under: !ok ? dt('measuredNone') : all ? (n === 1 ? dt('measuredOne') : dt('measuredAll', { n })) : dt('measured', { ok, n }),
    short: all ? dt('measuredShort', { n }) : dt('measuredPart', { ok, n }), tiny: all ? dt('measuredTiny', { n }) : dt('measuredPart', { ok, n }),
  };
}
export const sayFolded = (data: Control, m: ControlMeter, n: number): string => {
  const p = partOf(m);
  return `${[sayMeter(data, m), through(m).worked && sayLoad(through(m)), p && sayPart(p)].filter(Boolean).join(', ')}. ${dt('folded', { m: metersText(n) })}`;
};
/** How thick a line is: by its load against the largest one at the top. */
export const weight = (v: number | null, top: number): string => (!v || !top ? '0.12rem' : `${(0.14 + 0.5 * Math.sqrt(Math.min(1, Math.abs(v / top)))).toFixed(2)}rem`);
