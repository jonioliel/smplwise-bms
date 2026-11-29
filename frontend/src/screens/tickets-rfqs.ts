import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-page'; // AUDIT30-C-TICKETS (#6): the one page frame
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { repeat } from 'lit/directives/repeat.js';
import '../tickets/rfq-new';
import '../tickets/rfq-board';
import '../tickets/rfq-compare';
import { automationsStyles } from '../styles/automations-glass';
import { mediaPageStyles } from '../styles/media-page';
import { liftRef } from '../components/top-layer';
import { applyAutomationsGlass } from '../styles/glass';
import { bubbleChrome } from '../styles/bubble-chrome';
import { SkinController } from '../design/skin';
import { bidi } from '../i18n/bidi';
import { ApiError } from '../api/client';
import { replaceRoute, type RouteState } from '../router';
import { ticketsApi } from '../api/tickets';
import { RFQ_FILTERS, rfqUnavailable, ticketsRfqApi, type RfqCounts, type RfqMeta, type RfqSummary } from '../api/tickets-rfq';
import { onTicketNames, setTicketNames } from '../tickets/naming';
import { formatMoney } from '../tickets/cost-model';
import { tIcon } from '../tickets/icons';
import { rt, type RfqTextKey } from '../tickets/rfq-text';
import { rfqStyles } from '../tickets/rfq-styles';
import { dateTime, duePassed, parseRfqRoute, RFQ_SEARCH_MAX, rfqHref, rfqStateTone, serverFilter, statusBar, type RfqRoute } from '../tickets/rfq-model';
import { rfqError } from '../tickets/rfq-new';
import { questionBadge } from '../tickets/rfq-questions';
import { rIcon } from '../tickets/rfq-icons';
import { tt, ticketsLang } from '../tickets/text';
import { Latest, PageCount, readPages } from '../tickets/late-answer'; // TK2-02, FIX-TK3-2571
import { loct } from '../tickets/org-locations-text';
import { showOnMapHref } from '../tickets/org-locations-model'; // ORGPLAN2-291
import { ticketChipSelected } from '../tickets/chip-selected'; // AUDIT30-C-TICKETS: one selected chip look (#4)

type Screen = 'loading' | 'ready' | 'error' | 'forbidden' | 'off' | 'unavailable';

/** RFQ-FIX6-2580 (R6RA-03): what a list read asks the server for - a read that lands after the route moved is read again. */
const filterKey = (r: RfqRoute): string => `${r.state}|${r.dept}|${r.q}`;

function go(href: string, replace = false): void {
  if (!replace) {
    window.location.hash = href;
    return;
  }
  const [path, query = ''] = href.replace(/^#/, '').split('?');
  replaceRoute(path, new URLSearchParams(query));
}

/**
 * TKRFQ2 (release 2.6.1) "בקשות הצעת מחיר" (#/tickets/rfqs): the manager's requests for quotation - a request sent to SEVERAL vendors
 * with no commitment to award. The page frame of the module (large title, department chips, the state strip with counts, search, "+"),
 * the KPI glass tiles, and one row per request with its vendors' status (invited / opened / quoted / declined / no reply) as a bar.
 * `?rfq=<id>` opens one request's vendors board (tickets/rfq-board.ts), `&view=compare` its comparison and award
 * (tickets/rfq-compare.ts), `?new=1[&from=<ticket id>]` the new-request sheet (tickets/rfq-new.ts). The server's visibility rule decides
 * every row; actions follow its `can` flags. States: loading, empty, no match, error, forbidden, the module off, and "not available on
 * this server" (before the RFQ routes are deployed).
 */
@customElement('tickets-rfqs')
export class TicketsRfqsPage extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) route: RouteState | null = null;
  @state() private r: RfqRoute = parseRfqRoute(new URLSearchParams());
  @state() private screen: Screen = 'loading';
  @state() private meta: RfqMeta | null = null;
  @state() private items: RfqSummary[] = [];
  @state() private next: string | null = null;
  /** RFQ-SERVER-LIST-2580: the strip, tile and question numbers the server counted over EVERY visible request (not the loaded pages). */
  @state() private counts: RfqCounts | null = null;
  /** TK2-02: how many pages of the list are on screen / wanted (a quiet refresh re-reads that many, FIX-TK3-2571) and the newest-read guard. */
  private readonly pages = new PageCount();
  private readonly loads = new Latest();
  /** FIX-TK3-2571: a "load more" read is on its way (its button waits instead of starting a second one). */
  @state() private moreBusy = false;
  /** RFQ-FIX6-2580 (R6RA-03 / R6RA-09): a read for another chip / department / search is on its way. The screen stays as it is (the
   * header, the chips and the search box keep their place and the box its focus), the list is marked busy, and "load more" waits: its
   * cursor belongs to the list on screen, not to the new filter. */
  @state() private filtering = false;
  @state() private failed = '';
  @state() private q = '';
  @state() private toast: { text: string; tone: 'ok' | 'bad' } | null = null;
  @state() private phone = window.matchMedia('(max-width: 767px)').matches;
  private phoneMq = window.matchMedia('(max-width: 767px)');
  private onPhone = () => (this.phone = this.phoneMq.matches);
  private toastTimer = 0;
  private qTimer = 0;
  private offNames: (() => void) | null = null;

  /**
   * TKSET-POLISH-2331: the list screen's own rules after the module's sheet (tickets/rfq-styles.ts stays shared with the board, the
   * comparison and the new-request sheet): the KPI tiles never leave one tile alone on a row, are compact on a phone so the requests
   * start in the first screen, the failed toast's mark is red, the error state says why, "load more" sits under the list's centre.
   */
  static styles = [bubbleChrome, ...automationsStyles, mediaPageStyles, rfqStyles, css`
    /* AUDIT30-C-TICKETS (#6): sw-page is the frame; the controls row under its header neither sticks nor compacts */
    .newbtn {
      flex: none;
    }
    .dh {
      position: static;
      padding-block-start: 0;
    }
    .crumbs {
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
      margin-block-end: 2px;
    }
    .statebox .why {
      max-inline-size: 52ch;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
      text-align: center;
      overflow-wrap: anywhere;
    }
    .more {
      display: flex;
      justify-content: center;
    }
    /* A11Y-POLISHED-2342: the shared failure icon recipe (styles/media-page.ts) - the bare red read 2.8-3.0:1 on the light toast pill */
    .toast.bad .ic {
      color: color-mix(in srgb, var(--sw-danger) 70%, var(--sw-toast-text));
    }
    /* six tiles (with "questions waiting") or five: one row on a wide page, three per row between a phone and a wide page */
    @media (min-width: 768px) and (max-width: 1279px) {
      .kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    @media (max-width: 767px) {
      .kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--sw-s-2);
      }
      .kpi {
        gap: 2px;
        padding: 10px 12px;
        border-radius: var(--sw-r-lg);
      }
      .kpi small {
        font-size: var(--sw-fs-xs);
        line-height: 1.3;
      }
      .kpi b {
        font-size: var(--sw-fs-lg);
      }
    }
  `, ticketChipSelected];

  connectedCallback(): void {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.phoneMq.addEventListener('change', this.onPhone);
    this.offNames = onTicketNames(() => this.requestUpdate());
    void this.boot();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.phoneMq.removeEventListener('change', this.onPhone);
    this.offNames?.();
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.qTimer);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('route') && this.route) {
      const prev = this.r;
      this.r = parseRfqRoute(this.route.params);
      if (prev.q !== this.r.q) this.q = this.r.q;
      // RFQ-SERVER-LIST-2580: the state chip, the department and the search are asked of the server - another one is a fresh read from page 1
      if (this.screen === 'ready' && this.r.view === 'list' && prev.view === 'list' && (prev.state !== this.r.state || prev.dept !== this.r.dept || prev.q !== this.r.q)) {
        this.pages.settled(1); // a new filter starts from page 1: a quiet refresh during its read re-reads one page (FIX-TK3-2571's count)
        void this.load(false);
        return;
      }
      // back on the list after a request changed: a quiet re-read
      if (this.screen === 'ready' && this.r.view === 'list' && prev.view !== 'list') void this.load(true);
    }
  }

  private async boot(): Promise<void> {
    try {
      const m = await ticketsApi().module();
      setTicketNames(m.name);
      if (!m.enabled) {
        this.screen = 'off';
        return;
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 404 && e.code === 'feature_disabled') {
        this.screen = 'off';
        return;
      }
    }
    try {
      this.meta = await ticketsRfqApi().meta();
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) this.screen = 'forbidden';
      else if (e instanceof ApiError && e.code === 'feature_disabled') this.screen = 'off';
      else if (rfqUnavailable(e)) this.screen = 'unavailable';
      else {
        this.failed = rfqError(e);
        this.screen = 'error';
      }
      return;
    }
    await this.updateComplete; // the route is parsed (first update) before the first read: the read asks for the screen's own filter
    await this.load(false);
  }

  /** RFQ-SERVER-LIST-2580: the pages of the requests that match the state chip, the department and the search (the server filters), and the
   * counts over every visible request. */
  private async load(quiet: boolean, more = false): Promise<void> {
    if (more && this.filtering) return; // R6RA-09: the cursor on screen is the old filter's - the new filter's first page is on its way
    // R6RA-03: the skeleton only before the first answer; once the list was shown, another filter keeps the screen (the search box keeps its focus)
    if (!quiet && !more) {
      if (this.screen === 'ready') this.filtering = true;
      else this.screen = 'loading';
    }
    const token = this.loads.begin();
    const asked = filterKey(this.r);
    try {
      const { state: chip, dept, q } = this.r;
      const fetchPage = (cursor: string | null) => ticketsRfqApi().list({ state: serverFilter(chip), department_id: dept || undefined, q, limit: 200, cursor });
      if (more) {
        this.pages.more(); // FIX-TK3-2571: wanted before the read - a quiet refresh that makes it stale reads this page too
        this.moreBusy = true;
        const page = await fetchPage(this.next);
        if (!this.loads.current(token) || filterKey(this.r) !== asked) return;
        this.items = [...this.items, ...page.items];
        this.next = page.next_cursor;
        this.pages.settled(this.pages.loaded + 1);
      } else {
        // a quiet refresh keeps the pages the viewer loaded (or asked for) with "load more" (TK2-02, FIX-TK3-2571); a first / loud read starts from page 1
        const [got, counts] = await Promise.all([readPages(fetchPage, quiet ? this.pages.refreshPages() : 1, () => this.loads.current(token)),
          ticketsRfqApi().counts({ department_id: dept || undefined })]);
        if (!got || !this.loads.current(token)) return;
        // R6RA-03: the route moved while this read was on its way and no newer read started (willUpdate reads again only on a ready
        // screen): this answer is the old filter's - read the one on screen instead of showing it under the new chip / search
        if (filterKey(this.r) !== asked) {
          void this.load(false);
          return;
        }
        this.counts = counts;
        this.items = got.items;
        this.next = got.next;
        this.pages.settled(got.pages);
      }
      this.screen = 'ready';
    } catch (e) {
      if (more && this.loads.current(token)) this.pages.moreFailed();
      if (quiet || !this.loads.current(token)) return;
      if (e instanceof ApiError && e.status === 403) this.screen = 'forbidden';
      else {
        this.failed = rfqError(e);
        this.screen = 'error';
      }
    } finally {
      if (more) this.moreBusy = false;
      if (this.loads.current(token)) this.filtering = false; // the newest read ended: nothing older is still being waited for
    }
  }

  private say(text: string, tone: 'ok' | 'bad' = 'ok'): void {
    this.toast = { text, tone };
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast = null), tone === 'bad' ? 7000 : 3500);
  }

  private onNotice = (e: CustomEvent<{ ok?: string; error?: string }>) => {
    if (e.detail.error) this.say(e.detail.error, 'bad');
    else if (e.detail.ok) this.say(e.detail.ok);
    void this.load(true);
  };

  private onSearch(v: string): void {
    this.q = v;
    window.clearTimeout(this.qTimer);
    this.qTimer = window.setTimeout(() => go(rfqHref({ ...this.r, q: v, id: '', creating: false }), true), 250);
  }

  private canCreate(): boolean {
    return !!this.meta?.departments.some((d) => d.can_create);
  }

  private money(minor: number | null, currency: string | null): string {
    return minor === null ? '' : formatMoney(minor, currency ?? 'ILS', ticketsLang() === 'en' ? 'en' : 'he');
  }

  // ---------------------------------------------------------------- the list

  private visible(): RfqSummary[] {
    return this.items; // RFQ-SERVER-LIST-2580: already the server's answer for the chip, the department and the search
  }

  private header(): TemplateResult {
    const depts = this.meta?.departments ?? [];
    const c = this.counts?.filters;
    const strip = RFQ_FILTERS.map((id) => ({ id, count: c ? c[id === 'collecting' ? 'waiting' : id] ?? 0 : 0 })).filter((s) => s.id === 'open' || s.id === 'all' || s.count > 0 || s.id === this.r.state);
    // AUDIT30-C-TICKETS (#6): the title is sw-page's, its crumb (a link back) in the frame's crumbs slot, "+ חדשה" in its actions (#8 / B6:
    // the `primary` slot once branch B adds it); this header is the controls row under the frame's header
    return html`<div class="crumbs" slot="crumbs"><a href="#/tickets">${tt('area')}</a></div>
      ${this.screen === 'ready' && this.canCreate() ? html`<button type="button" slot="actions" class="btn primary newbtn" data-rfq-new-btn @click=${() => go(rfqHref({ ...this.r, creating: true }))}>${tIcon('plus')}${rt('newShort')}</button>` : nothing}
      <header class="dh" data-rfq-header>
      ${this.screen === 'ready' ? html`<div class="dh-det">
        ${depts.length > 1 ? html`<div class="rooms" role="group" aria-label=${rt('departmentsGroup')} data-rfq-depts>
          <button type="button" class="rc" aria-pressed=${String(!this.r.dept)} data-dept="" @click=${() => go(rfqHref({ ...this.r, dept: '' }))}>${rt('allDepartments')}</button>
          ${depts.map((d) => html`<button type="button" class="rc" aria-pressed=${String(this.r.dept === d.id)} data-dept=${d.id} @click=${() => go(rfqHref({ ...this.r, dept: d.id }))}>${bidi(d.name)}</button>`)}
        </div>` : nothing}
        <sw-segmented class="stf" radio size="sm" label=${rt('stateStrip')} data-rfq-strip value=${this.r.state}
          @change=${(e: CustomEvent<SegmentedChange>) => go(rfqHref({ ...this.r, state: e.detail.value as typeof this.r.state }))}
          .options=${strip.map((s) => ({ value: s.id, label: rt(`st_${s.id}` as RfqTextKey), count: String(s.count), attrs: { 'data-state': s.id } }))}></sw-segmented>
        <span class="grow"></span>
        <label class="search">${tIcon('search')}<span class="vh">${rt('searchShort')}</span><input type="search" data-rfq-search maxlength=${RFQ_SEARCH_MAX}
          placeholder=${this.phone ? rt('searchShort') : rt('searchPh')} .value=${this.q} @input=${(e: Event) => this.onSearch((e.target as HTMLInputElement).value)} /></label>
      </div>` : nothing}
    </header>`;
  }

  private tiles(): TemplateResult {
    const t = this.counts?.tiles ?? { open: 0, collecting: 0, decide: 0, quotes: 0, no_reply: 0 };
    const tile = (label: RfqTextKey, n: number, attr: string, warn = false) => html`<div class=${`kpi${warn ? ' warn' : ''}`} data-kpi=${attr}><small>${rt(label)}</small><b>${n}</b></div>`;
    const questions = this.counts?.questions ?? 0;
    return html`<div class="kpis" data-rfq-tiles>
      ${questions ? tile('qSection', questions, 'questions', true) : nothing}
      ${tile('tileOpen', t.open, 'open')}${tile('tileCollecting', t.collecting, 'collecting')}${tile('tileDecide', t.decide, 'decide', t.decide > 0)}
      ${tile('tileQuotes', t.quotes, 'quotes')}${tile('tileNoReply', t.no_reply, 'no_reply')}
    </div>`;
  }

  private bar(i: RfqSummary): TemplateResult {
    const parts = statusBar(i.kpis);
    const label = (k: string) => rt(`vs_${k === 'opened' ? 'opened' : k}` as RfqTextKey);
    const color: Record<string, string> = { quoted: 'seg-q', declined: 'seg-d', opened: 'seg-o', no_reply: 'seg-n' };
    if (!i.kpis.invited) return html`<div class="vbar"><span class="mut">${rt('noVendorsYet')}</span></div>`;
    return html`<div class="vbar" data-rfq-vbar>
      <div class="track" role="img" aria-label=${parts.map((p) => `${label(p.key)} ${p.n}`).join(', ')}>${parts.map((p) => html`<span class=${color[p.key]} style=${`inline-size:${p.pct}%`}></span>`)}</div>
      <div class="legend">
        <span>${rt('vendorsLine', { n: i.kpis.invited })}</span>
        ${parts.map((p) => html`<span data-vb=${p.key}><i class=${color[p.key]}></i>${label(p.key)} ${p.n}</span>`)}
      </div>
    </div>`;
  }

  private row(i: RfqSummary, now: Date): TemplateResult {
    const late = duePassed(i.due_at, now);
    return html`<li><a class="rrow" href=${rfqHref({ id: i.id })} data-rfq-row=${i.id} data-rstate=${i.state}>
      <div class="t">
        <span class="meta"><span class="ref">${i.ref}</span><span class=${`chip ${rfqStateTone(i.state)}`} data-rfq-row-state>${rt(`st_${i.state}` as RfqTextKey)}</span>${this.qBadge(i)}</span>
        <b>${bidi(i.title)}</b>
        <span class="meta"><span>${bidi(i.department.name)}</span>${i.place_text ? html`<span>${bidi(i.place_text)}</span>` : nothing}
          <span>${i.due_at ? (late ? rt('duePassed', { when: dateTime(i.due_at) }) : rt('dueIn', { when: dateTime(i.due_at) })) : rt('noDue')}</span>
          ${i.internal_owner.name ? html`<span>${rt('owner')}: ${bidi(i.internal_owner.name)}</span>` : nothing}</span>
      </div>
      ${this.bar(i)}
      <div class="end">${i.kpis.lowest_total_minor !== null ? html`<span class="num" data-rfq-lowest><b>${rt('lowestLine', { amount: this.money(i.kpis.lowest_total_minor, i.kpis.currency) })}</b></span>` : nothing}
        <span class="chip">${rt('vs_quoted')} ${i.kpis.quoted}</span></div>
    </a>${this.mapLink(i)}</li>`;
  }

  /** ORGPLAN2-291: "show on map" under the row (a sibling of the row link: anchors do not nest); only when the server sent `plan_area`. */
  private mapLink(i: RfqSummary): TemplateResult | typeof nothing {
    const href = showOnMapHref(i.plan_area);
    return href ? html`<a class="rmap" href=${href} data-rfq-row-on-map=${i.id}>${tIcon('link')}${loct('showOnMap')}</a>` : nothing;
  }

  /** RFQQUESTIONS: the row's "N questions waiting" badge (red while one is new). */
  private qBadge(i: RfqSummary): TemplateResult | typeof nothing {
    const b = questionBadge(i.questions);
    if (!b) return nothing;
    return html`<span class=${`qbadge${b.fresh ? '' : ' seen'}`} aria-label=${rt('qBadgeAria', { n: b.n })} data-rfq-q-badge="row" data-n=${b.n}>${rIcon('chat')}${b.n === 1 ? rt('qBadgeOne') : rt('qBadge', { n: b.n })}${b.fresh ? ` · ${rt('qBadgeNew')}` : ''}</span>`;
  }

  private stateBox(icon: Parameters<typeof tIcon>[0], title: string, kind: string, action?: TemplateResult): TemplateResult {
    return html`<div class="statebox glass" role="status" data-rfq-state=${kind}><span class="ring">${tIcon(icon)}</span><b>${title}</b>${action ?? nothing}</div>`;
  }

  private list(): TemplateResult {
    switch (this.screen) {
      case 'loading':
        return html`<div data-rfq-state="loading" aria-busy="true" class="stack"><div class="kpis">${[1, 2, 3, 4, 5].map(() => html`<span class="skl" style="block-size:76px"></span>`)}</div>
          ${[1, 2, 3].map(() => html`<span class="skl" style="block-size:88px"></span>`)}</div>`;
      case 'off':
        return this.stateBox('ticket', rt('moduleOff'), 'off');
      case 'forbidden':
        return this.stateBox('lock', rt('forbidden'), 'forbidden');
      case 'unavailable':
        return this.stateBox('clock', rt('unavailable'), 'unavailable');
      case 'error':
        return this.stateBox('warning', rt('loadFailed'), 'error', html`${this.failed ? html`<span class="why" data-rfq-error-why>${this.failed}</span>` : nothing}<button type="button" class="btn sm" data-rfq-retry
          @click=${() => { this.screen = 'loading'; void this.boot(); }}>${tIcon('refresh')}${rt('retry')}</button>`);
      default:
        break;
    }
    const now = new Date();
    const rows = this.visible();
    // R6RA-15: the counts follow the department, so "no requests at all" only without a department and a search - else "no match" + "clear filters"
    if (!this.items.length && (this.counts?.filters.all ?? 0) === 0 && !this.r.dept && !this.r.q.trim()) {
      return html`${this.stateBox('note', rt('emptyAll'), 'empty', this.canCreate() ? html`<button type="button" class="btn sm primary" @click=${() => go(rfqHref({ creating: true }))}>${tIcon('plus')}${rt('newShort')}</button>` : undefined)}`;
    }
    return html`${this.tiles()}
      ${rows.length ? html`<ul class="rlist" aria-label=${rt('listAria')} aria-busy=${this.filtering ? 'true' : 'false'} ?data-rfq-filtering=${this.filtering} data-rfq-list>${repeat(rows, (i) => i.id, (i) => this.row(i, now))}</ul>`
        : this.stateBox('search', rt('emptyFiltered'), 'no-match', html`<button type="button" class="btn sm" data-rfq-clear @click=${() => { this.q = ''; go(rfqHref({})); }}>${rt('clearFilters')}</button>`)}
      ${this.next && !this.filtering /* R6RA-09: the cursor is the list on screen's - no "more" while another filter is read */ ? html`<div class="more"><button type="button" class="btn sm" data-rfq-more ?disabled=${this.moreBusy} aria-busy=${this.moreBusy ? 'true' : 'false'} @click=${() => void this.load(true, true)}>${rt('loadMore')}</button></div>` : nothing}`;
  }

  private onSaved = (e: CustomEvent<{ id: string; sent: boolean; manual?: boolean }>) => {
    this.say(e.detail.sent ? (e.detail.manual ? rt('sendMarked') : rt('sendDone')) : rt('draftSaved'));
    void this.load(true);
    go(rfqHref({ id: e.detail.id }));
  };

  render() {
    const r = this.r;
    const ready = this.screen === 'ready';
    const body = ready && r.view === 'board'
      ? html`<tickets-rfq-board .rfqId=${r.id} .meta=${this.meta} @notice=${this.onNotice} @gone=${() => go(rfqHref({}))}></tickets-rfq-board>`
      : ready && r.view === 'compare'
        ? html`<tickets-rfq-compare .rfqId=${r.id} .meta=${this.meta} @notice=${this.onNotice}></tickets-rfq-compare>`
        : html`<sw-page wide class="page" data-screen="tickets-rfqs" heading=${rt('navTitle')} data-rfq-page-title=${rt('navTitle')}>${this.header()}${this.list()}</sw-page>`;
    return html`${body}
      ${ready && this.canCreate() ? html`<tickets-rfq-new .open=${r.creating} .meta=${this.meta} .sourceTicket=${r.from}
        @close=${() => go(rfqHref({ ...r, creating: false, from: '' }), true)} @rfq-saved=${this.onSaved}></tickets-rfq-new>` : nothing}
      ${this.toast ? html`<div class=${`toast ${this.toast.tone}`} role=${this.toast.tone === 'bad' ? 'alert' : 'status'} data-rfq-toast ${liftRef() /* DIALOG-TOPLAYER-2381: above the board's open sw-dialog */}>${tIcon(this.toast.tone === 'bad' ? 'warning' : 'check')}${this.toast.text}</div>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-rfqs': TicketsRfqsPage;
  }
}
