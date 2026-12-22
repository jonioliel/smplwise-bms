import { html, nothing, svg, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import { parseRoute } from '../router';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { clock, dayMonth } from './chart';
import { NOW } from './fixtures';
import { UNITS, fixed, show, type AlertKind, type MeterAlert, type MeterState, type Pt, type Reading, type ValueKey } from './model';

/** What a view of the screen asks from the page: a change of the address (`null` takes a word out). `push` makes a history entry. */
export interface GoDetail {
  patch: Record<string, string | null>;
  push: boolean;
}
export const go = (el: HTMLElement, patch: Record<string, string | null>, push = false): void => {
  el.dispatchEvent(new CustomEvent<GoDetail>('mc-go', { detail: { patch, push }, bubbles: true, composed: true }));
};
/** The address of a meter's page (every name of a meter on the screen is a real link). It keeps the words of the view it was opened from, so
 * "back" returns to the same filter, board or choice. */
export function meterHref(id: string): string {
  const q = new URLSearchParams(parseRoute().params);
  q.set('meter', id);
  q.delete('part');
  return `#/mockup/meter-control?${q.toString()}`;
}

export const vname = (key: ValueKey): string => mt(`v_${key}` as MeterControlKey);
export const alertName = (k: AlertKind): string => mt(`al_${k}` as MeterControlKey);
export const ALERT_ICON: Record<AlertKind, IconName> = { silent: 'offline', voltage: 'bolt', spread: 'signal', pf: 'activity', gap: 'route', never: 'power' };

/** How long ago a reading was taken; from another day - its date and hour. */
export function ago(t: number | null): string {
  if (t === null) return mt('neverRead');
  const s = Math.max(1, Math.round((NOW - t) / 1000));
  if (s < 60) return mt('agoS', { n: s });
  if (s < 3600) return mt('agoM', { n: Math.round(s / 60) });
  return sinceText(t);
}
/** The hour of today, or the date (with the hour, unless it is midnight) of another day. */
export function sinceText(t: number): string {
  const today = new Date(NOW).toDateString() === new Date(t).toDateString();
  return today ? clock(t) : clock(t) === '00:00' ? dayMonth(t) : `${dayMonth(t)} ${clock(t)}`;
}

/** A sum that lacks the meters that do not answer says so. */
export const partSilent = (n: number): string => (n === 1 ? mt('partSilentOne') : mt('partSilent', { n }));

/** Why there is no value now, with the last value that was read. */
export function whyNot(r: Reading, key: ValueKey): string {
  const why = r.reason === 'old_reading' ? mt('whyOld', { time: r.readAt ? sinceText(r.readAt) : '' }) : mt('whySilent', { time: r.readAt ? sinceText(r.readAt) : '' });
  return r.last === null ? why : `${why}. ${mt('lastWas', { v: `${show(key, r.last)} ${UNITS[key]}`.trim() })}`;
}

/** A share of the main meter's load; a small load is not "0%". */
export const share = (v: number | null, top: number): string => (v === null ? '–' : v > 0 && v / top < 0.005 ? '<1%' : `${Math.round((v / top) * 100)}%`);

/** One value: a fresh 0 is a quiet 0, a missing one a dash that says why. */
export function val(r: Reading, key: ValueKey, unit = false): TemplateResult {
  if (r.value === null) return html`<span class="num mut" style="color:var(--sw-text-3)" title=${whyNot(r, key)} aria-label=${whyNot(r, key)} role="img">–</span>`;
  const zero = Number(show(key, r.value).replace(/[^\d.]/g, '')) === 0;
  return html`<span class="num ${zero ? 'zero' : ''}" style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;white-space:nowrap${zero ? ';color:var(--sw-text-3);font-weight:400' : ''}">${show(key, r.value)}${unit && UNITS[key] ? html`<span class="u">${UNITS[key]}</span>` : nothing}</span>`;
}

const TONE: Record<MeterState, string> = { ok: 'ok', alert: 'alert', never: '', silent: 'silent' };
export const stateName = (s: MeterState): string => mt(`st_${s}` as MeterControlKey);
/** What a meter's chip says: the name of its first alert, else its state. */
export const chipText = (alerts: readonly MeterAlert[]): string => (alerts[0] ? alertName(alerts[0].kind) : mt('st_ok'));
export const chip = (state: MeterState, text: string): TemplateResult => html`<span class="chip ${TONE[state]}" data-state=${state}>${text}</span>`;
export const calc = (short = false): TemplateResult => html`<span class="calc">${mt(short ? 'calcShort' : 'calc')}</span>`;
/** One rem in px: the skins and the phone set another size of the root text, and the rows of a page are counted from it. */
export const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

/** One line of an alert: the measured value and the limit it passed. */
export function alertText(a: MeterAlert): string {
  switch (a.kind) {
    case 'voltage': return mt('at_voltage', { slot: `L${a.slot}`, v: (a.value ?? 0).toFixed(1) });
    case 'spread': return mt('at_spread', { v: Math.round(a.value ?? 0) });
    case 'pf': return mt('at_pf', { v: (a.value ?? 0).toFixed(2) });
    case 'gap': return mt('at_gap', { v: fixed(a.value ?? 0, 1) });
    case 'never': return mt('at_never');
    default: return mt('at_silent');
  }
}

/** What to know first about an alert: a difference that holds the load of meters that do not answer, a counter that never moved. */
export const alertWhy = (a: MeterAlert): string => (a.kind === 'never' ? mt('lim_never') : a.missing ? (a.missing === 1 ? mt('oneSilent') : mt('someSilent', { n: a.missing })) : '');

/** A line of the last hours without an axis; a gap stays a gap. */
export function spark(points: readonly Pt[], w = 96, h = 22): TemplateResult {
  const vals = points.flatMap((p) => (p.v === null ? [] : [p.v]));
  const max = Math.max(...vals, 0);
  if (!vals.length || max <= 0) return html`<svg width=${w} height=${h} aria-hidden="true" style="display:block"><line x1="0" x2=${w} y1=${h - 2} y2=${h - 2} stroke="var(--sw-border-strong)" stroke-width="1.5" stroke-dasharray=${vals.length ? '' : '2 3'}></line></svg>`;
  const X = (i: number) => (i / (points.length - 1)) * w;
  const Y = (v: number) => h - 2 - (v / max) * (h - 4);
  let d = '';
  let open = false;
  points.forEach((p, i) => {
    if (p.v === null) open = false;
    else {
      d += `${open ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}`;
      open = true;
    }
  });
  return html`<svg width=${w} height=${h} viewBox="0 0 ${w} ${h}" aria-hidden="true" style="display:block">${svg`<path d=${d} fill="none" stroke="color-mix(in oklab, var(--sw-circuit-1) 95%, black)" stroke-width="1.5" stroke-linejoin="round"></path>`}</svg>`;
}

/** The size of a region, watched: how many rows (or tiles) fit is worked out from it, so the screen pages instead of scrolling. */
export class BoxController implements ReactiveController {
  w = 0;
  h = 0;
  private el: Element | null = null;
  private ro?: ResizeObserver;
  constructor(private readonly host: ReactiveControllerHost & Element, private readonly selector: string) {
    host.addController(this);
  }
  hostConnected(): void {
    this.ro = new ResizeObserver(([e]) => {
      const w = Math.floor(e?.contentRect.width ?? 0);
      const h = Math.floor(e?.contentRect.height ?? 0);
      if (w === this.w && h === this.h) return;
      this.w = w;
      this.h = h;
      this.host.requestUpdate();
    });
  }
  hostUpdated(): void {
    const el = this.host.shadowRoot?.querySelector(this.selector) ?? null;
    if (el === this.el) return;
    if (this.el) this.ro?.unobserve(this.el);
    this.el = el;
    if (el) this.ro?.observe(el);
  }
  hostDisconnected(): void {
    this.ro?.disconnect();
    this.el = null;
  }
}

/** The groups of values the list can show. */
export type Group = 'power' | 'phases' | 'energy' | 'quality';
export const GROUPS: readonly Group[] = ['power', 'phases', 'energy', 'quality'];
