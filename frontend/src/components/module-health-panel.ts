import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-badge';
import './sw-button';
import './sw-card';
import './sw-pager';
import './sw-state-panel';
import { ApiError, describeError } from '../api/client';
import { STATUS_KIND, STATUS_LABEL } from '../api/health';
import { asStatus, fmtMs, loadModuleHealth, pageOf, phaseBars, readyDelta, sortModules, statusCounts, type ModuleHealth, type ModuleRow } from '../api/module-health';
import { dayTimeText } from '../api/day-format';
import { mht, mhtId } from '../i18n/module-health';
import { SkinController } from '../design/skin';

const when = (iso: string | null | undefined): string => (iso ? dayTimeText(new Date(iso)) : '—');
const dur = (ms: number | null | undefined): string => fmtMs(ms, { ms: mht('uMs'), s: mht('uS'), min: mht('uMin') });
const W_KIND: Record<string, 'live' | 'offline' | 'neutral'> = { running: 'live', stopped: 'offline', idle: 'neutral' };
const W_LABEL = (s: string) => (s === 'running' ? mht('wRunning') : s === 'stopped' ? mht('wStopped') : mht('wIdle'));
const HISTORY_PER_PAGE = 5;

/**
 * MODULE-HEALTH-2610 (owner plan 2026-12-07 item 8): הגדרות › בריאות ועבודות - three cards under the health report:
 *  1. "בריאות לפי מודול": one tile per module (status, "active since", checks and background tasks), the ones that need a look first,
 *     eight to a page (control screens page, they do not grow); a tile opens the module's own page (its checks and background tasks)
 *     in place, with a way back.
 *  2. "זמני עלייה": when the system answered after this start, what is still loading, the slowest phases as bars, and the earlier starts
 *     (kept on the server), with "slower / faster than usual".
 *  3. "רכיבים במערכת הבית שאנחנו תלויים בהם": read only - the state of each integration, how long it took to start, since when we have
 *     seen it active.
 * Shown by <system-diagnostics> to a user who may edit the system settings (the server also checks system.configure). Every tile, row
 * and bar carries a data-* hook for the specs.
 */
@customElement('module-health-panel')
export class ModuleHealthPanel extends LitElement {
  readonly skin = new SkinController(this);
  @state() private doc: ModuleHealth | null = null;
  @state() private busy = false;
  @state() private error = '';
  @state() private page = 1;
  @state() private histPage = 1;
  @state() private open: string | null = null;

  static styles = css`
    :host {
      display: grid;
      gap: var(--sw-gap);
    }
    .strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-end: var(--sw-s-3);
    }
    .grow {
      flex: 1;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 6)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    .tile {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      position: relative;
      overflow: hidden;
      padding: var(--sw-s-2) var(--sw-s-3);
      padding-inline-start: calc(var(--sw-s-3) + var(--sw-s-1));
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-glass-sheen), var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      transition: border-color var(--sw-t-state) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .tile:hover {
      border-color: var(--sw-border-strong);
    }
    .tile:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .tile::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: var(--sw-s-1);
      background: var(--sw-live);
    }
    .tile[data-status='off']::before {
      background: var(--sw-unknown);
    }
    .tile[data-status='warn'] {
      border-color: color-mix(in srgb, var(--sw-stale) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-stale) 5%, var(--sw-surface));
    }
    .tile[data-status='warn']::before {
      background: var(--sw-stale);
    }
    .tile[data-status='error'] {
      border-color: color-mix(in srgb, var(--sw-danger) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface));
    }
    .tile[data-status='error']::before {
      background: var(--sw-danger);
    }
    .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .hh > span {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .foot {
      display: flex;
      justify-content: center;
      margin-block-start: var(--sw-s-3);
    }
    .rows {
      display: grid;
      gap: var(--sw-s-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      flex-wrap: wrap;
      padding-block: var(--sw-s-1h);
      border-block-end: thin solid var(--sw-border);
      min-inline-size: 0;
    }
    .row:last-child {
      border-block-end: none;
    }
    .row .name {
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-sm);
    }
    .row .detail {
      flex-basis: 100%;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      overflow-wrap: anywhere;
    }
    h4 {
      margin: var(--sw-s-3) 0 var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    .head {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .head strong {
      font-size: var(--sw-fs-md);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .kpis {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2) var(--sw-s-4);
      align-items: baseline;
    }
    .kpi {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .two {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 8)), 1fr));
      gap: var(--sw-s-3) var(--sw-s-5);
    }
    .bar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--sw-s-1) var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      padding-block: var(--sw-s-1);
    }
    .bar .track {
      grid-column: 1 / -1;
      block-size: var(--sw-s-1h);
      border-radius: var(--sw-r-pill);
      background: var(--sw-well);
      overflow: hidden;
    }
    .bar .track i {
      display: block;
      block-size: 100%;
      inline-size: var(--p);
      border-radius: inherit;
      background: var(--sw-accent);
    }
    .bar[data-group='background'] .track i {
      background: var(--sw-recorded);
    }
    .num {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
    }
    .tag {
      font-size: var(--sw-fs-2xs);
      padding: 0 var(--sw-s-1h);
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .delta[data-dir='slower'] {
      color: var(--sw-warning-text);
    }
    .delta[data-dir='faster'] {
      color: var(--sw-success-text);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
  `;

  connectedCallback(): void {
    super.connectedCallback();
    if (!this.doc) void this.load();
  }

  private async load(fresh = false) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      this.doc = await loadModuleHealth(fresh);
    } catch (err) {
      this.error = err instanceof ApiError && err.status === 403 ? mht('forbidden') : describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderTile(m: ModuleRow) {
    const st = asStatus(m.status);
    const running = m.workers.filter((w) => w.state === 'running').length;
    const since = st === 'off' ? (m.on === false ? mht('switchedOff') : mht('offLine'))
      : m.active_since ? mht(m.since_kind === 'seen' ? 'seenSince' : 'activeSince', { when: when(m.active_since) }) : '';
    const parts = [m.checks.length ? mht('checksN', { n: m.checks.length }) : '', m.workers.length ? mht('workersN', { running, n: m.workers.length }) : ''].filter(Boolean);
    return html`<button class="tile" data-status=${st} data-module-tile=${m.id} aria-label=${`${mhtId('m_', m.id)} · ${STATUS_LABEL[st]}`} @click=${() => { this.open = m.id; }}>
      <div class="hh"><span>${mhtId('m_', m.id)}</span><sw-badge kind=${STATUS_KIND[st]} label=${STATUS_LABEL[st]}></sw-badge></div>
      <div class="meta" data-module-since>${since}</div>
      ${parts.length ? html`<div class="meta">${parts.join(' · ')}</div>` : nothing}
    </button>`;
  }

  private renderModules(doc: ModuleHealth) {
    const counts = statusCounts(doc.modules);
    const open = this.open ? doc.modules.find((m) => m.id === this.open) : undefined;
    const strip = html`<div class="strip" data-module-counts>
      ${counts.error ? html`<sw-badge kind="offline" label=${mht('countError', { n: counts.error })}></sw-badge>` : nothing}
      ${counts.warn ? html`<sw-badge kind="stale" label=${mht('countWarn', { n: counts.warn })}></sw-badge>` : nothing}
      <sw-badge kind="live" label=${mht('countOk', { n: counts.ok })}></sw-badge>
      ${counts.off ? html`<sw-badge kind="neutral" label=${mht('countOff', { n: counts.off })}></sw-badge>` : nothing}
      <span class="grow"></span>
      <sw-button size="sm" icon="refresh" data-module-refresh ?disabled=${this.busy} @click=${() => void this.load(true)}>${this.busy ? mht('checking') : mht('refresh')}</sw-button>
    </div>`;
    if (open) return html`${strip}${this.renderModule(open)}`;
    const p = pageOf(sortModules(doc.modules), this.page);
    return html`${strip}
      <div class="grid" data-module-grid data-page=${p.page}>${p.rows.map((m) => this.renderTile(m))}</div>
      ${p.pages > 1 ? html`<div class="foot"><sw-pager data-module-pager .page=${p.page} .pages=${p.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager></div>` : nothing}`;
  }

  private renderModule(m: ModuleRow) {
    const st = asStatus(m.status);
    return html`<div data-module-page=${m.id}>
      <div class="head">
        <sw-button size="sm" variant="ghost" data-module-back @click=${() => { this.open = null; }}>${mht('back')}</sw-button>
        <strong>${mhtId('m_', m.id)}</strong><sw-badge kind=${STATUS_KIND[st]} label=${STATUS_LABEL[st]}></sw-badge>
        ${m.active_since && st !== 'off' ? html`<span class="muted">${mht(m.since_kind === 'seen' ? 'seenSince' : 'activeSince', { when: when(m.active_since) })}</span>` : nothing}
        ${m.on === false ? html`<span class="muted">${mht('switchedOff')}</span>` : nothing}
      </div>
      <h4>${mht('checksTitle')}</h4>
      ${m.checks.length ? html`<ul class="rows">${m.checks.map((c) => html`<li class="row" data-module-check=${c.id}><span class="name">${c.label}</span><sw-badge kind=${STATUS_KIND[asStatus(c.status)]} label=${c.status === 'unknown' ? mht('notKnown') : STATUS_LABEL[asStatus(c.status)]}></sw-badge>${c.detail ? html`<span class="detail">${c.detail}</span>` : nothing}</li>`)}</ul>`
        : html`<div class="muted">${mht('noChecks')}</div>`}
      ${m.workers.length ? html`<h4>${mht('workersTitle')}</h4>
        <ul class="rows">${m.workers.map((w) => html`<li class="row" data-module-worker=${w.id} data-state=${w.state}><span class="name">${mhtId('w_', w.id)}</span><sw-badge kind=${W_KIND[w.state] ?? 'neutral'} label=${W_LABEL(w.state)}></sw-badge>${w.since ? html`<span class="meta">${mht('wSince', { when: when(w.since) })}</span>` : nothing}</li>`)}</ul>` : nothing}
    </div>`;
  }

  private renderBoot(doc: ModuleHealth) {
    const b = doc.boot;
    const delta = readyDelta(b.history);
    const hist = pageOf(b.history, this.histPage, HISTORY_PER_PAGE);
    return html`<sw-card heading=${mht('bootTitle')} subheading=${mht('bootSubtitle')} data-boot>
      <div class="kpis">
        <span class="kpi" data-boot-ready>${b.ready_ms != null ? mht('readyIn', { ms: dur(b.ready_ms) }) : mht('notReady')}</span>
        ${delta != null && b.ready_ms != null ? html`<span class="delta muted" data-boot-delta data-dir=${Math.abs(delta) < 250 ? 'same' : delta > 0 ? 'slower' : 'faster'}>${Math.abs(delta) < 250 ? mht('asUsual') : mht(delta > 0 ? 'slowerThanUsual' : 'fasterThanUsual', { ms: dur(Math.abs(delta)) })}</span>` : nothing}
        <span class="muted">${mht('startedAt', { when: when(b.started_at) })}</span>
      </div>
      <div class="two">
        <div>
          <h4>${mht('loadingNow')}</h4>
          ${b.loading.length ? html`<ul class="rows">${b.loading.map((l) => html`<li class="row" data-boot-loading=${l.id}><span class="name">${mhtId('p_', l.id)}</span><span class="tag">${l.group === 'background' ? mht('gBackground') : mht('gStart')}</span><span class="meta">${mht('runningFor', { ms: dur(l.running_ms) })}</span></li>`)}</ul>`
            : html`<div class="muted" data-boot-loading-none>${mht('nothingLoading')}</div>`}
          <h4>${mht('slowest')}</h4>
          ${phaseBars(b.phases).map((p) => html`<div class="bar" data-boot-phase=${p.id} data-group=${p.group}><span>${mhtId('p_', p.id)}</span><span class="num">${dur(p.ms)}</span><span class="track"><i style=${`--p:${p.pct}%`}></i></span></div>`)}
        </div>
        <div>
          <h4>${mht('history')}</h4>
          ${b.history.length ? html`<ul class="rows">${hist.rows.map((h) => html`<li class="row" data-boot-history=${h.at}><span class="name">${mht('historyRow', { when: when(h.at), ms: dur(h.ready_ms) })}</span>${h.slowest ? html`<span class="detail">${mht('historySlow', { phase: mhtId('p_', h.slowest.id), ms: dur(h.slowest.ms) })}</span>` : nothing}</li>`)}</ul>
            ${hist.pages > 1 ? html`<div class="foot"><sw-pager data-boot-history-pager .page=${hist.page} .pages=${hist.pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.histPage = e.detail.page; }}></sw-pager></div>` : nothing}`
            : html`<div class="muted">${mht('historyNone')}</div>`}
        </div>
      </div>
    </sw-card>`;
  }

  private renderHa(doc: ModuleHealth) {
    const ha = doc.ha;
    const body = !ha.available
      ? html`<div class="muted" data-ha-components=${ha.reason ?? 'unavailable'}>${ha.reason === 'not_configured' ? mht('haNotConfigured') : mht('haUnreachable')}</div>`
      : html`<ul class="rows" data-ha-components="ok">${ha.components.map((c) => {
        const st = asStatus(c.status);
        return html`<li class="row" data-ha-component=${c.domain} data-state=${c.state}>
          <span class="name">${mhtId('c_', c.domain)}</span>${c.required ? html`<span class="tag">${mht('haRequired')}</span>` : nothing}
          <sw-badge kind=${STATUS_KIND[st]} label=${mhtId('s_', c.state)}></sw-badge>
          <span class="detail">${[c.entries ? mht('haEntries', { loaded: c.loaded, n: c.entries }) : '', c.setup_s != null ? mht('haSetup', { s: c.setup_s.toFixed(1) }) : '',
            c.seen_up_since ? mht('haSeen', { when: when(c.seen_up_since) }) : ''].filter(Boolean).join(' · ')}</span>
        </li>`;
      })}</ul>`;
    return html`<sw-card heading=${mht('haTitle')} subheading=${mht('haSubtitle')} data-ha-card>
      ${body}
      <div class="meta" style="margin-block-start:var(--sw-s-2)">${ha.checked_at ? `${mht('haChecked', { when: when(ha.checked_at) })} · ` : ''}${mht('haSeenNote')}</div>
    </sw-card>`;
  }

  render() {
    const doc = this.doc;
    if (!doc) {
      return html`<sw-card heading=${mht('title')} subheading=${mht('subtitle')} data-module-health>${this.error
        ? html`<sw-state-panel compact state="error" heading=${mht('loadFailed')} hint=${this.error} actionLabel=${mht('retry')} @action=${() => void this.load(true)}></sw-state-panel>`
        : html`<sw-state-panel compact state="loading" heading=${mht('loading')}></sw-state-panel>`}</sw-card>`;
    }
    return html`<sw-card heading=${mht('title')} subheading=${mht('subtitle')} data-module-health>
        ${this.renderModules(doc)}
        ${this.error ? html`<div class="err" role="alert" data-module-error>${this.error}</div>` : nothing}
      </sw-card>
      ${this.renderBoot(doc)}
      ${this.renderHa(doc)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'module-health-panel': ModuleHealthPanel;
  }
}
