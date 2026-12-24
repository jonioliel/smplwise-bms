import { href } from '../electricity/elec-routes';
import { html, nothing, svg, type ReactiveController, type ReactiveControllerHost, type TemplateResult } from 'lit';
import '../components/sw-icon';
import '../components/sw-state-panel';
import type { IconName } from '../components/sw-icon';
import { parseRoute } from '../router';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import { clock, dayMonth } from './chart';
import { STATUS_LABEL } from '../electricity/meter-card';
import type { History } from './history';
import { UNITS, fixed, isLate, isLive, isOld, show, stands, type AlertKind, type ControlMeter, type MeterAlert, type Pt, type Reading, type ValueKey } from './model';
import { now } from './time';

/** What a view of the screen asks from the page: a change of the address (`null` takes a word out). `push` makes a history entry. */
export interface GoDetail {
  patch: Record<string, string | null>;
  push: boolean;
}
export const go = (el: HTMLElement, patch: Record<string, string | null>, push = false): void => {
  el.dispatchEvent(new CustomEvent<GoDetail>('mc-go', { detail: { patch, push }, bubbles: true, composed: true }));
};
const PATH = '/infra/electricity/control';
/** The address of the meter control page with these words. */
export const controlHref = (words: Record<string, string> = {}): string => `#${PATH}${Object.keys(words).length ? `?${new URLSearchParams(words).toString()}` : ''}`;
/** The address of a meter's page (every name of a meter is a real link). Inside the meter control page it keeps the words of the view it was
 * opened from, so "back" returns to the same filter, board or choice; from another page `from` says where back goes. */
export function meterHref(id: string, from?: string): string {
  if (from) return href.meter(id, from);
  const here = parseRoute();
  const q = new URLSearchParams(here.segments[2] === 'control' ? here.params : undefined);
  q.set('meter', id);
  q.delete('part');
  return `#${PATH}?${q.toString()}`;
}

export const vname = (key: ValueKey): string => mt(`v_${key}` as MeterControlKey);
export const unitOf = (key: ValueKey): string => (key === 'energy_import' || key === 'energy_export' ? mt('kwh') : UNITS[key]);
export const alertName = (k: AlertKind): string => mt(`al_${k}` as MeterControlKey);
export const ALERT_ICON: Record<AlertKind, IconName> = { silent: 'offline', voltage: 'bolt', spread: 'signal', pf: 'activity', gap: 'route', limit: 'arrowUp', never: 'power' };

/** How long ago a reading was taken; from another day - its date and hour. */
export function ago(t: number | null): string {
  if (t === null) return mt('neverRead');
  const s = Math.max(1, Math.round((now() - t) / 1000));
  if (s < 60) return mt('agoS', { n: s });
  if (s < 90) return mt('agoM1');
  if (s < 3600) return mt('agoM', { n: Math.round(s / 60) });
  return sinceText(t);
}
/** The hour of today, or the date (with the hour, unless it is midnight) of another day. */
export function sinceText(t: number): string {
  const today = new Date(now()).toDateString() === new Date(t).toDateString();
  return today ? clock(t) : clock(t) === '00:00' ? dayMonth(t) : `${dayMonth(t)} ${clock(t)}`;
}

/** How long an alert stood. */
export function lasted(t: number): string {
  const m = Math.max(1, Math.round(t / 60_000));
  const [key, one, n] = m < 60 ? (['forM', 'forM1', m] as const) : m < 2880 ? (['forH', 'forH1', Math.round(m / 60)] as const) : (['forD', 'forD', Math.round(m / 1440)] as const);
  return mt(n === 1 ? one : key, { n });
}

/** When the values of a meter were read, for a line of a list: "2 min ago", or the hour of a reading that is late or old. */
export function readText(m: ControlMeter, t: number | null): string {
  if (m.status === 'paused' || (t === null && !isLive(m))) return '';
  return t !== null && isLate(m) ? mt('lateAt', { time: sinceText(t) }) : t !== null && isOld(m) ? mt('oldAt', { time: sinceText(t) }) : ago(t);
}
/** A sum that lacks the meters that do not answer says so. */
export const partSilent = (n: number): string => (n === 1 ? mt('partSilentOne') : mt('partSilent', { n }));

/** Why there is no value now, with the last value that was read. */
export function whyNot(r: Reading, key: ValueKey): string {
  const time = r.readAt ? sinceText(r.readAt) : '';
  const why = r.readAt === null ? mt('noRead') : mt(r.state === 'late' ? 'whyLate' : r.state === 'old' || r.reason === 'old_reading' ? 'whyOld' : 'whySilent', { time });
  return r.last === null ? why : `${why}. ${mt('lastWas', { v: `${show(key, r.last)} ${unitOf(key)}`.trim() })}`;
}

/** A share of the load above it; a small load is not "0%", and of a building that gives power back there is no share. */
export const share = (v: number | null, top: number | null): string => (v === null || !top || top < 0 ? '–' : v > 0 && v / top < 0.005 ? '<1%' : `${Math.round((v / top) * 100)}%`);

/** One value: a fresh 0 is a quiet 0; a late one stands as it was read, with its hour beside it; a missing one is a dash that says why. */
export function val(r: Reading, key: ValueKey, unit = false): TemplateResult {
  const v = stands(r) ? r.last : r.value;
  if (v === null) return html`<span class="num mut" style="color:var(--sw-text-3)" title=${whyNot(r, key)} aria-label=${whyNot(r, key)} role="img">–</span>`;
  const zero = Number(show(key, v).replace(/[^\d.]/g, '')) === 0;
  const u = unitOf(key);
  // a unit in Hebrew stands after the number in the reading order; a Latin one is part of the number
  if (unit && key.startsWith('energy')) return html`${val(r, key)}<span class="u">${u}</span>`;
  return html`<span class="num ${zero ? 'zero' : ''}" title=${stands(r) ? whyNot(r, key) : nothing} style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;white-space:nowrap${zero || r.state === 'old' ? ';color:var(--sw-text-3);font-weight:400' : ''}">${show(key, v)}${unit && u ? html`<span class="u">${u}</span>` : nothing}</span>`;
}

const TONE: Record<ControlMeter['status'], string> = { reporting: 'ok', stale: 'silent', paused: '' };
/** The state of a meter in the words of the meters page. */
export const stateChip = (m: ControlMeter): TemplateResult => html`<span class="chip ${TONE[m.status]}" data-status=${m.status}>${STATUS_LABEL[m.status]}</span>`;
/** The alerts of a meter in words, without "not reporting" (that is its state, already written). */
export function alertsText(alerts: readonly MeterAlert[]): string {
  const more = alerts.filter((a) => a.kind !== 'silent');
  return more[0] ? (more.length > 1 ? mt('moreAlerts', { name: alertName(more[0].kind), n: more.length - 1 }) : alertName(more[0].kind)) : '';
}
/** The state, and an alert when there is one: "reporting, low power factor". */
export const sayState = (m: ControlMeter, alerts: readonly MeterAlert[]): string => [STATUS_LABEL[m.status], alertsText(alerts)].filter(Boolean).join(', ');
export const calc = (short = false): TemplateResult => html`<span class="calc">${mt(short ? 'calcShort' : 'calc')}</span>`;
/** One rem in px: the skins and the phone set another size of the root text, and the rows of a page are counted from it. */
export const rem = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

const grouped = (n: number): string => Math.round(n).toLocaleString('en-US');
/** One line of an alert: the measured value and the limit it passed. */
export function alertText(a: MeterAlert): string {
  switch (a.kind) {
    case 'voltage': return mt('at_voltage', { slot: a.slot ? `L${a.slot}` : '', v: (a.value ?? 0).toFixed(1) });
    case 'spread': return mt('at_spread', { v: Math.round(a.value ?? 0) });
    case 'pf': return mt('at_pf', { v: (a.value ?? 0).toFixed(2) });
    case 'gap': return mt('at_gap', { v: fixed(a.value ?? 0, 1) });
    case 'limit': return mt('at_limit', { v: grouped(a.value ?? 0), l: grouped(a.limit ?? 0) });
    case 'never': return mt('at_never');
    default: return a.otherUnit ? mt('at_unit', { u: a.otherUnit }) : mt('at_silent');
  }
}

/** What to know first about an alert: a difference that holds the load of meters that do not answer, a counter that never moved. */
export const alertWhy = (a: MeterAlert): string => (a.kind === 'never' ? mt('lim_never') : a.kind === 'limit' ? mt('lim_limit') : a.kind === 'gap' && a.missing ? (a.missing === 1 ? mt('oneSilent') : mt('someSilent', { n: a.missing })) : '');

/** A line of the last hours without an axis; a gap stays a gap. */
export function spark(points: readonly Pt[], w = 96, h = 22): TemplateResult {
  const vals = points.flatMap((p) => (p.v === null ? [] : [p.v]));
  const max = Math.max(...vals, 0);
  const min = Math.min(...vals, 0);
  if (max - min <= 0) return html`<svg width=${w} height=${h} aria-hidden="true" style="display:block"><line x1="0" x2=${w} y1=${h - 2} y2=${h - 2} stroke="var(--sw-border-strong)" stroke-width="1.5" stroke-dasharray=${vals.length ? '' : '2 3'}></line></svg>`;
  const X = (i: number) => (i / Math.max(1, points.length - 1)) * w;
  const Y = (v: number) => h - 2 - ((v - min) / (max - min)) * (h - 4);
  let d = '';
  let open = false;
  points.forEach((p, i) => {
    if (p.v === null) open = false;
    else {
      // a reading between two gaps is a dot, not nothing
      d += `${open ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(p.v).toFixed(1)}${!open && points[i + 1]?.v == null ? 'h1.5' : ''}`;
      open = true;
    }
  });
  return html`<svg width=${w} height=${h} viewBox="0 0 ${w} ${h}" aria-hidden="true" style="display:block">${svg`<path d=${d} fill="none" stroke="color-mix(in oklab, var(--sw-circuit-1) 95%, black)" stroke-width="1.5" stroke-linejoin="round"></path>`}</svg>`;
}

/** Where a chart would stand when there is no history to draw: said, and never an empty axis. */
export const noHistory = (h: Pick<History, 'phase' | 'error'>): TemplateResult =>
  h.phase === 'loading' ? html`<sw-state-panel compact state="loading"></sw-state-panel>`
    : h.phase === 'error' ? html`<sw-state-panel compact state="error" heading=${mt('historyFailed')} hint=${h.error}></sw-state-panel>`
      : html`<sw-state-panel compact state="empty" icon="activity" heading=${mt(h.phase === 'off' ? 'historyOff' : 'noHistory')}></sw-state-panel>`;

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
