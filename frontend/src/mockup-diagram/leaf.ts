/** DIAGRAM-ALL-2810 (MOCKUP): a meter at the bottom of the tree, and the words both forms of the tree say (whole.ts, phone.ts). */
import { html, css, nothing, type TemplateResult } from 'lit';
import { STATUS_LABEL } from '../electricity/meter-card';
import { mt } from '../i18n/meter-control';
import type { Control } from '../meter-control/data';
import { isLive, isOld, lookOf, showLoad, shown, type ControlMeter, type Look } from '../meter-control/model';
import { meterHref, readText, sayState, sinceText } from '../meter-control/parts';
import type { Branch } from './forest';
import { dt } from './words';

export const chipCss = css`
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
  .lf:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.08rem;
  }
  @media (hover: hover) and (pointer: fine) {
    .lf:hover {
      background: var(--sw-surface-2);
      border-color: var(--mc-1);
    }
  }
`;

/** A meter at the bottom of the tree: its name and its load; a press opens its page. */
export function leaf(m: ControlMeter, look: Look, say: string, unit: boolean, loose = false): TemplateResult {
  const v = shown(m, 'power');
  const word = m.status !== 'reporting' ? (m.status === 'stale' && !unit ? dt('silent') : STATUS_LABEL[m.status]) : !isLive(m) ? '' : v === null ? mt('noRead') : null;
  return html`<a class="lf ${loose ? 'loose' : ''}" href=${meterHref(m.id)} data-s=${look} data-leaf=${m.id} title=${say} aria-label=${say}><span class="cut" dir="auto">${m.name || '–'}</span>${
    word === '' ? html`<b class="mut">–</b>` : word !== null ? html`<b class="word" style=${m.status === 'paused' ? 'color:var(--sw-text-3)' : nothing}>${word}</b>`
      : html`<b class="num ${v === 0 ? 'zero' : ''}" style=${isOld(m) ? 'color:var(--sw-text-3);font-weight:400' : nothing}>${v === 0 ? '0' : showLoad(v)}${unit ? html`<span class="u">kW</span>` : nothing}</b>`}</a>`;
}
export const lookIn = (data: Control, m: ControlMeter): Look => lookOf(m, data.alerts.get(m.id) ?? []);
export const sayMeter = (data: Control, m: ControlMeter): string => {
  const v = shown(m, 'power');
  return [m.name, m.customer, v !== null && m.status === 'reporting' ? `${showLoad(v)} kW` : null, sayState(m, data.alerts.get(m.id) ?? []), readText(m, m.powerReadAt)].filter(Boolean).join(', ');
};
export const badUnder = (data: Control, b: Branch): number => b.under.filter((k) => ['alert', 'silent'].includes(lookIn(data, k))).length;
/** A board that does not report, in words: since when, and that the meters under it are measured. */
export const saySilent = (b: Branch): { since: string; sinceShort: string; under: string; short: string; tiny: string } => {
  const t = b.m.powerReadAt ? sinceText(b.m.powerReadAt) : '–';
  const n = b.under.length;
  const ok = b.under.filter((m) => m.status === 'reporting' && shown(m, 'power') !== null).length;
  return { since: dt('since', { t }), sinceShort: dt('sinceShort', { t }), under: ok === n ? dt('measuredAll', { n }) : dt('measured', { ok, n }),
    short: ok === n ? dt('measuredShort', { n }) : dt('measuredPart', { ok, n }), tiny: ok === n ? dt('measuredTiny', { n }) : dt('measuredPart', { ok, n }) };
};
export const weight = (v: number | null, top: number): string => (!v || !top ? '0.12rem' : `${(0.14 + 0.5 * Math.sqrt(Math.min(1, Math.abs(v / top)))).toFixed(2)}rem`);
