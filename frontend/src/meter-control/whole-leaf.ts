/** METERS-DIAGRAM-ALL-2830: a meter at the bottom of the whole tree, and the words both forms of the tree say (whole.ts, whole-phone.ts). */
import { html, css, nothing, type TemplateResult } from 'lit';
import '../components/sw-icon';
import { STATUS_LABEL } from '../electricity/meter-card';
import { dt, metersText } from '../i18n/diagram-all';
import { mt } from '../i18n/meter-control';
import type { Control } from './data';
import { isLate, isLive, isOld, lookOf, showLoad, shown, toCheck, type Below, type ControlMeter, type Look } from './model';
import { meterHref, readText, rem, sayState } from './parts';
import { sinceText } from './when';
import { SIGN, TILE_SLIM, roomIn, sumIn, widthOf, type Said, type Sum } from './whole-fit';
import { through, type Branch, type Through } from './whole-forest';

/** The size of the load in a tile. */
const TILE_LOAD = 14;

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
  /* one line: when the letters are larger than the tile counted on, "kW" goes to a second line, which is not shown, and the number stays whole */
  .lf > b.num {
    max-inline-size: 100%;
    max-block-size: 1.2em;
    overflow: hidden;
    white-space: normal; /* .num keeps its words together, and a part of the unit was seen */
  }
  .lf .u,
  .hd .u {
    font-size: 0.8em;
  }
  .lf .u {
    margin-inline-start: 0; /* a space of the text is there, so that what is seen is a part of the name of the tile */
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
  .lf[data-slim] .two {
    --g: 0.15rem;
  }
  /* whole or not at all, as in the lines of an open board (whole-styles.ts) */
  .lf .two {
    --g: 0.35rem;
    gap: 3rem var(--g);
    flex-wrap: wrap;
    justify-content: center;
    max-inline-size: 100%;
    max-block-size: 1.5rem;
    overflow: hidden;
  }
  .lf[data-slim] .calc {
    padding: 0;
    background: none;
  }
  .sum {
    display: inline-flex;
    align-items: baseline;
    gap: var(--g, 0.5rem);
  }
  .calc.sign {
    align-self: center;
    display: inline-flex;
    padding: 0;
    background: none;
  }
  .calc.sign:has([name='warning']) {
    color: var(--sw-warning-text);
  }
  /* a sum that has no room after all (whole.ts, 'guard'): the sign alone */
  .sum > .lost,
  .sum[data-lost] > :not(.lost) {
    display: none;
  }
  .sum[data-lost] > .lost {
    display: inline-flex;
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
  // what is seen is a part of what is heard, letter by letter: also a shorter word, and a zero that is one digit here
  const heard = word && !say.includes(word) ? say.replace(m.name, () => `${m.name || '–'}, ${word}`) : v === 0 && word === null ? say.replace(`${showLoad(0)} kW`, '0 kW') : say;
  return html`<a class="lf ${loose ? 'loose' : ''}" href=${meterHref(m.id)} tabindex=${tab ? nothing : '-1'} data-s=${look} data-leaf=${m.id} title=${say} aria-label=${heard}><span class="cut" dir="auto">${m.name || '–'}</span> ${
    word === '' ? html`<b class="mut">–</b>` : word !== null ? html`<b class="word" style=${m.status === 'paused' ? 'color:var(--sw-text-3)' : nothing}>${word}</b>`
      : html`<b class="num ${v === 0 ? 'zero' : ''}" style=${isOld(m) || isLate(m) ? 'color:var(--sw-text-3);font-weight:400' : nothing}>${v === 0 ? '0' : showLoad(v)}${unit ? html` <span class="u">kW</span>` : nothing}</b>`}</a>`;
}

/** A board that stands as one tile, because there is no room for another level of the tree: how much, how many are under it, and a press opens it. */
export function boardTile(m: ControlMeter, n: number, px: number, look: Look, say: string, open: () => void, tab: boolean): TemplateResult {
  const { value, worked } = through(m);
  const free = roomIn(px, rem(), 0.4);
  const gap = px < TILE_SLIM ? 2.4 : 5.6;
  const load = showLoad(value);
  const sum = worked ? sumOf(m) : null;
  const said = sum && sumIn(free, sum, gap, TILE_LOAD, false);
  const fits = widthOf(load, TILE_LOAD) <= free;
  const used = said ? said.w : fits ? widthOf(load, TILE_LOAD) : SIGN;
  const many = !partOf(m) && used + gap + 13 + widthOf(String(n)) <= free;
  return html`<button type="button" class="lf board" tabindex=${tab ? nothing : '-1'} data-s=${look} data-leaf=${m.id} data-folded ?data-slim=${px < TILE_SLIM} title=${say} aria-label=${say} @click=${open}><span class="cut" dir="auto">${m.name || '–'}</span><span class="two"><span class="sum">${(said ? said.load : fits) ? html`<b class="num ${value === null ? 'mut' : ''}">${load}</b>` : nothing}${said ? sumMark(m, said) : fits ? nothing : sign(say, false)}${sign(say, !!partOf(m), true)}</span>${many ? html`<span class="many num"><sw-icon name="route" size="11"></sw-icon>${n}</span>` : nothing}</span></button>`;
}

export const lookIn = (data: Control, m: ControlMeter): Look => lookOf(m, data.alerts.get(m.id) ?? []);
/** Whose a meter is, when somebody said it: its customer, or that it is in two accounts (it stands in the tree once, with all of its load). */
const whose = (m: ControlMeter): string | null => m.customer ?? (m.accounts.length > 1 ? m.whose : null);
export const sayMeter = (data: Control, m: ControlMeter): string => {
  const v = shown(m, 'power');
  // as it is on the screen first: the name and the load, so that who says what is seen finds it
  return [m.name, v !== null && m.status === 'reporting' ? `${showLoad(v)} kW` : null, sayState(m, data.alerts.get(m.id) ?? []), readText(m, m.powerReadAt), whose(m)].filter(Boolean).join(', ');
};
/** What passes through a board, for a reader: a sum says that it is one. */
export const sayLoad = ({ value, worked }: Through): string => (value === null ? '' : `${showLoad(value)} kW${worked ? ` (${mt('calc')})` : ''}`);
/** What is measured under a board whose number is a sum with only some of the meters under it in it; null = the number is its own, or nothing is missing. */
export const partOf = (m: ControlMeter): Below | null => (through(m).worked && m.below && m.below.measured < m.below.count ? m.below : null);
/** The same in words. */
export const sayPart = ({ measured, count }: Below): string => dt('measured', { ok: measured, n: count });
/** What passes through a board as a sum, for the room there is (whole-fit.ts); null = there is no number. `told`: words beside it say how many are measured. */
export function sumOf(m: ControlMeter, told = false): Sum | null {
  const { value } = through(m);
  const p = told ? null : partOf(m);
  return value === null ? null : { load: showLoad(value), part: p ? `${p.measured}/${p.count}` : '', words: [mt('calc'), mt('calcShort')] };
}
/** Where there is no room: that some of the meters are not measured, or that there is more to say, with the words for a pointer; a reader has them in the name of the board. */
export const sign = (say: string, part: boolean, lost = false): TemplateResult => html`<span class="calc sign ${lost ? 'lost' : ''}" title=${say}><sw-icon name=${part ? 'warning' : 'info'} size="12"></sw-icon></span>`;
/** The mark of a sum: "computed", and when some of the meters are not measured, how many of them are. */
export function sumMark(m: ControlMeter, said: Said): TemplateResult {
  const p = partOf(m);
  const say = [said.load ? mt('calc') : sayLoad(through(m)), p && sayPart(p)].filter(Boolean).join('. ');
  return said.sign ? sign(say, !!p) : html`<span class="calc" ?data-part=${!!said.part} title=${say}>${said.word}${said.word && said.part ? ' ' : ''}${said.part ? html`<bdi class="num">${said.part}</bdi>` : nothing}</span>`;
}
export const badUnder = (data: Control, b: Branch): number => toCheck(b.under, data.alerts);
/** How many meters are missing from a difference, beside it. */
export const lacking = (n: number): string => (n === 1 ? dt('lacks1') : dt('lacks', { n }));

/** A board that does not report, in words: since when, and how many of the meters under it are measured, as the server counts them. */
export interface Silent {
  since: string;
  sinceShort: string;
  /** The same without the hour; '' = it was today. */
  sinceDay: string;
  under: string;
  short: string;
  tiny: string;
}
export function saySilent({ m }: Branch): Silent {
  const t = m.powerReadAt ? sinceText(m.powerReadAt) : '';
  const { count: n, measured: ok } = m.below ?? { count: 0, measured: 0 };
  const all = ok === n;
  return {
    since: t ? dt('since', { t }) : dt('never'), sinceShort: t ? dt('sinceShort', { t }) : dt('never'), sinceDay: t.includes(' ') ? dt('sinceShort', { t: t.split(' ')[0] as string }) : '',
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
