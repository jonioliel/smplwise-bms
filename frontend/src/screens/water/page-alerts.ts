import { LitElement, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../../components/sw-icon';
import '../../components/sw-segmented';
import type { SegmentedChange } from '../../components/sw-segmented';
import '../../components/sw-button';
import '../../components/sw-state-panel';
import '../../components/sw-table';
import type { TableColumn } from '../../components/sw-table';
import '../../water/meter-card';
import { describeError } from '../../api/client';
import { readableAlerts, viewerNight, water, type EventsSummary, type LeakRules, type WaterEvent } from '../../api/water';
import type { SnoozeSettings } from '../../api/water-billing';
import { navigate } from '../../router';
import { onWaterAccess, waterAccess, waterZone, type WaterAccess } from '../../water/access';
import { waterCss } from '../../water/styles';
import { durationWords, eventChip, eventKindLabel, eventValue } from '../../water/ui';
import { snoozedToast } from '../../water/billing-format';
import { wt, wtLang } from '../../water/i18n';
import { SkinController } from '../../design/skin';
import { bubbleChrome } from '../../styles/bubble-chrome';
import { PollController } from '../../components/poll-controller';
import { ToastController } from '../../components/toast-controller';

const POLL_MS = 60_000;
const p2 = (n: number) => String(n).padStart(2, '0');
const dm = (iso: string | null) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
const csvSafe = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);
const csvCell = (s: string) => `"${csvSafe(s).replace(/"/g, '""')}"`; // i18n-keep: the quote in this regex makes the report read the next lines as a string (no text here)

/**
 * תשתיות › מים › התראות (CR-WATER78 sections 5.3 and 16): the alert log in the meters page's shape - the head row (פתוחות / הכול, ייצוא CSV,
 * "כללי דליפה" for managers), four tiles (פתוחות, נסגרו השבוע, מנודנדות, the rule in force), the table (מונה, אזור, סוג, מאז, ערך, מצב, the
 * actions: אישור + the snooze split button for water.ack) and phone rows. An open row opens the meter card.
 */
@customElement('water-alerts-page')
export class WaterAlertsPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private items: WaterEvent[] = [];
  @state() private summary: EventsSummary | null = null;
  /** FIX-FE4-2572 (FE4-08): the stored rules when readable (water.manage); null otherwise - never the built-in defaults as if stored */
  @state() private rules: LeakRules | null = null;
  @state() private snooze: SnoozeSettings | null = null;
  @state() private phase: 'loading' | 'ready' | 'error' = 'loading';
  @state() private error = '';
  @state() private actionError = '';
  /** the last refresh failed after a good one: the rows shown are the last ones read */
  @state() private stale = false;
  private readonly toaster = new ToastController(this, { ms: 4000 }); // CR-CMP2-SELECTS-2450 (07:F12 adoption)
  private get notice(): string {
    return this.toaster.text;
  }
  @state() private filter: 'open' | 'all' = 'open';
  @state() private busy = false;
  @state() private access: WaterAccess = waterAccess();
  private stop?: () => void;
  private poller = new PollController(this); // CR-POLL-SCREENS-B-2440 (D2): the shared poll - visible only, never two reads at once, one catch-up read on return

  static styles = [waterCss, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onWaterAccess((a) => (this.access = a));
    void this.load(true);
    this.poller.every('rows', POLL_MS, () => this.load(false));
    void readableAlerts().then((c) => {
      if (c) {
        this.rules = c.rules;
        this.snooze = c.snooze;
      }
    });
  }

  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private async load(initial: boolean) {
    if (initial) this.phase = 'loading';
    try {
      const r = await water.events('all');
      this.items = r.items;
      this.summary = r.summary;
      this.phase = 'ready';
      this.stale = false;
    } catch (err) {
      if (initial || this.phase !== 'ready') {
        this.error = describeError(err);
        this.phase = 'error';
      } else {
        this.stale = true; // FIX-CU5-2573 (review CU5-13): the last rows stay, marked - a new alert may be missing from them
      }
    }
  }

  private flash(t: string) {
    this.toaster.show(t);
  }

  private async act<R>(run: () => Promise<R>, done: string | ((r: R) => string)) {
    if (this.busy) return;
    this.busy = true;
    this.actionError = '';
    try {
      const r = await run();
      this.flash(typeof done === 'string' ? done : done(r));
      await this.load(false);
    } catch (err) {
      this.actionError = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** FIX-FE3-2571 (FE3-03): `minutes` null = the plain key (the settings are not readable): the server applies its default. The toast
   * says the end the server returned, never one computed from a duration the server may not have applied. */
  private snoozeEv(e: WaterEvent, minutes: number | null) {
    const exact = this.snooze && minutes !== null ? minutes : undefined;
    void this.act(() => water.snooze(e.id, exact), (r) => snoozedToast(r, exact, new Date(), waterZone()));
  }

  private openMeter(e: WaterEvent) {
    if (e.closed_at) return;
    const rec: Record<string, string> = {};
    this.params.forEach((v, k) => (rec[k] = v));
    navigate('/infra/water/alerts', { ...rec, meter: e.meter_id });
  }

  /** Enter or Space on an open alert's row opens its meter (not when the key belongs to a button inside the row). */
  private onKey(ev: KeyboardEvent, e: WaterEvent) {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === ev.currentTarget) {
      ev.preventDefault();
      this.openMeter(e);
    }
  }

  private closeMeter() {
    const rec: Record<string, string> = {};
    this.params.forEach((v, k) => k !== 'meter' && (rec[k] = v));
    navigate('/infra/water/alerts', rec);
  }

  /** The visible rows as CSV (UTF-8 with BOM, formula-safe), built from what the page shows. */
  private exportCsv(rows: WaterEvent[]) {
    const he = wtLang() === 'he';
    const head = [wt('colMeter'), wt('colArea'), wt('colKind'), wt('colSince'), he ? 'עד' : 'Until', wt('colValue'), wt('colState')]; // i18n-keep: the Hebrew side of a table that has its English beside it
    const state = (e: WaterEvent) => (e.closed_at ? wt('asClosed') : e.snoozed_until ? wt('snoozedUntil', { t: dm(e.snoozed_until) }) : e.ack_at ? wt('asAcked', { who: e.ack_by_display ?? '' }) : wt('asOpen'));
    const lines = [head, ...rows.map((e) => [e.meter_name, [e.area_name, e.floor_name].filter(Boolean).join(' · '), eventKindLabel(e.kind), dm(e.opened_at), e.closed_at ? dm(e.closed_at) : '', eventValue(e), state(e)])];
    const blob = new Blob(['﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `water-alerts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    this.flash(wt('csvDone'));
  }

  /** CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the alerts as the shared sw-table - the meter, the area (its floor steps out below
   * 1024 px), the kind, since when (until when, once closed), the value (an LTR figure at the reading end), the state chip (eventChip
   * carries the shared tone) and the acknowledge / snooze keys packed at the reading end. The table is the list's card and its scroll box
   * under the tiles (the header row stays in place). An open alert's row opens its meter (click, Enter / Space; a key on a button inside
   * is the button's); a closed one does nothing - CR-CMP2-POLISH-2470: and is no tab stop either (`rowFocusable`). Row hooks `data-alert`
   * (+ `data-closed`). */
  private tableColumns(): TableColumn<WaterEvent>[] {
    return [
      { key: 'meter', label: wt('colMeter'), render: (e) => html`<b>${e.meter_name}</b>` },
      { key: 'area', label: wt('colArea'), render: (e) => html`${e.area_name ?? '-'}<span class="mut hb-tablet">${e.floor_name ? ` · ${e.floor_name}` : ''}</span>` },
      { key: 'kind', label: wt('colKind'), render: (e) => eventKindLabel(e.kind) },
      {
        key: 'since',
        label: wt('colSince'),
        render: (e) => html`<span class="num">${dm(e.opened_at)}</span>${e.closed_at ? html`<span class="mut"> - <span class="num">${dm(e.closed_at)}</span></span>` : nothing}`,
      },
      { key: 'value', label: wt('colValue'), align: 'end', render: (e) => eventValue(e) },
      { key: 'state', label: wt('colState'), kind: 'status', render: (e) => eventChip(e) },
      { key: 'act', label: '', kind: 'actions', render: (e) => this.actionKeys(e) },
    ];
  }

  private actions(e: WaterEvent) {
    if (e.closed_at || !this.access.ack) return nothing;
    return html`<span class="acts">${this.actionKeys(e)}</span>`;
  }

  /** the acknowledge / snooze keys of an open alert (the phone row wraps them in its own .acts; the table's actions column packs them) */
  private actionKeys(e: WaterEvent) {
    if (e.closed_at || !this.access.ack) return nothing;
    return html`${e.can_ack ? html`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${(ev: Event) => { ev.stopPropagation(); void this.act(() => water.ack(e.id), wt('acked')); }}>${wt('ack')}</sw-button>` : nothing}
      ${e.can_snooze ? html`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${(ev: CustomEvent<{ minutes: number | null }>) => this.snoozeEv(e, ev.detail.minutes)}></water-snooze>` : nothing}`;
  }

  render() {
    if (!this.access.view) return html`<sw-state-panel state="forbidden" data-water="alerts" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'loading') {
      return html`<div data-water="alerts" data-state="loading" aria-busy="true"><div class="card">${Array.from({ length: 7 }, () => html`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div></div>`;
    }
    if (this.phase === 'error') {
      return html`<div data-water="alerts" data-state="error"><sw-state-panel state="error" heading=${wt('loadAlertsError')} hint=${this.error} actionLabel=${wt('retry')} @action=${() => void this.load(true)}></sw-state-panel></div>`;
    }
    const weekAgo = Date.now() - 7 * 86_400_000;
    const closedWeek = this.items.filter((e) => e.closed_at && Date.parse(e.closed_at) >= weekAgo).length;
    const rows = this.filter === 'all' ? this.items : this.items.filter((e) => !e.closed_at);
    const s = this.summary;
    const r = this.rules;
    const night = viewerNight(r ? { rules: r } : null, this.access.night); // the stored window: the rules, else the status's
    const meterId = this.params.get('meter') ?? '';
    const head = html`<div class="row head">
      <sw-segmented label=${wt('filter')} data-alert-filter value=${this.filter} @change=${(e: CustomEvent<SegmentedChange>) => (this.filter = e.detail.value as 'open' | 'all')}
        .options=${[{ value: 'open', label: wt('fOpen'), attrs: { 'data-f': 'open' } }, { value: 'all', label: wt('fAll'), attrs: { 'data-f': 'all' } }]}></sw-segmented>
      <span class="sp"></span>
      <sw-button icon="download" data-csv ?disabled=${!rows.length} @click=${() => this.exportCsv(rows)}>${wt('csv')}</sw-button>
      ${this.access.manage || this.access.configure ? html`<sw-button data-leak-rules @click=${() => navigate('/infra/water/settings', { set: 'alerts' })}>${wt('leakRules')}</sw-button>` : nothing}
    </div>`;
    const tiles = html`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${wt('tOpen')}</div><div class="v ${s?.open ? 'alarm' : ''}"><span class="num" data-t-open>${s?.open ?? 0}</span></div></div>
      <div class="tile"><div class="k">${wt('tClosedWeek')}</div><div class="v"><span class="num" data-t-closed>${closedWeek}</span></div></div>
      <div class="tile"><div class="k">${wt('tSnoozed')}</div><div class="v"><span class="num" data-t-snz>${s?.snoozed ?? 0}</span></div></div>
      <div class="tile"><div class="k">${wt('tRule')}</div><div class="v"><span class="num nw" data-t-rule>${night ? `${night.night_from}-${night.night_to}` : '-'}</span>${r ? html`<span class="u">${wt('ruleValue', { lph: r.night_min_lph, dur: durationWords(r.night_min_intervals * 15) })}</span>` : nothing}</div></div>
    </div>`;
    const body = !rows.length
      ? html`<sw-state-panel icon="check" state="empty" heading=${wt('emptyAlerts')} data-no-alerts></sw-state-panel>`
      : html`<sw-table class="t card flush desk-only fitbox" data-alerts-table .columns=${this.tableColumns() as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}
          .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-alert': String(r.id), 'data-closed': !!r.closed_at })}
          .rowFocusable=${(r: Record<string, unknown>) => !r.closed_at}
          @row-select=${(ev: CustomEvent<{ row: Record<string, unknown> }>) => this.openMeter(ev.detail.row as unknown as WaterEvent)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-alerts-rows>${rows.map((e) => html`<div class="li ${e.closed_at ? 'dis' : 'pick'}" role=${e.closed_at ? nothing : 'button'} tabindex=${e.closed_at ? nothing : 0} data-alert=${e.id} @click=${() => this.openMeter(e)} @keydown=${(ev: KeyboardEvent) => this.onKey(ev, e)}>
          <div class="grow"><div class="t1">${e.meter_name} · ${eventKindLabel(e.kind)}</div><div class="t2 wrap">${e.area_name ?? ''} · ${wt('colSince')} <span class="num">${dm(e.opened_at)}</span> · ${eventValue(e)}</div></div>${eventChip(e)}${this.actions(e)}</div>`)}</div>`;
    return html`<div class="page fit" data-water="alerts" data-state=${rows.length ? 'ready' : 'empty'}>
      ${head}
      ${this.notice ? html`<div class="notice" role="status" data-notice>${this.notice}</div>` : nothing}
      ${this.actionError ? html`<div class="alert err" role="alert">${this.actionError}</div>` : nothing}
      ${this.stale ? html`<div class="mut" role="status" data-alerts-stale>${wt('staleList')}</div>` : nothing}
      ${tiles}${body}
      ${meterId ? html`<water-meter-card .meterId=${meterId} ?canManage=${this.access.manage} ?canAck=${this.access.ack} .rules=${night} .snooze=${this.snooze} @close=${() => this.closeMeter()} @changed=${() => void this.load(false)}></water-meter-card>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'water-alerts-page': WaterAlertsPage;
  }
}
