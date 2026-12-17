import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-tabs';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-icon';
import '../components/sw-avatar';
import './residents-card';
import type { TabItem } from '../components/sw-tabs';
import type { IconName } from '../components/sw-icon';
import { ApiError, describeError } from '../api/client';
import { LongListsController } from '../api/long-lists';
import { docLang } from '../i18n/core';
import type { TenantCard, TenantCardDetail } from '../api/generated/wire-tenants';
import type { TenantFile, TenantFileHidden, TenantFilePage, TenantFileRow, TenantUnitFile } from '../api/generated/wire-tenants-file';
import { tenantsUnitCards } from '../api/tenants';
import { cardOf } from './residents-api';
import * as api from './file-api';
import { changeLines, fileHref, moneyText, PAGE_MAX, pagesOf, rowsThatFit, spanOf, whenText, WHO_ORDER, type FileScope, type PartId, type Who } from './file-logic';
import { actionText, ADDRESSED_TEXT, fieldText, MEANS_TEXT, PART_TEXT, stateTag, stateText, WHO_TEXT } from './file-words';
import { CONSENT_TEXT, ROLE_TEXT } from './residents-words';
import { residentsCss } from './residents-styles';
import { tenantsWordFor } from './shell';
import { tr } from '../i18n/msg/tenants-file';

/** Rows of the side list per page (the unit's residents). */
const SIDE_PER_PAGE = 6;
/** The details part on a narrow screen: the card or its history, one at a time (never a scrolling stack). */
type DetailsView = 'card' | 'history';
/** RELEASE-2690-TRAIN (UXFIX-A11Y-295): the empty list of each part names its own topical icon, never the neutral tray. */
const EMPTY_ICON: Record<PartId, IconName> = { details: 'history', inquiries: 'ticket', access: 'door', payments: 'list', messages: 'mail', activity: 'activity' };

/**
 * TENANTS-FILE-2690 `<tenants-file>`: the resident file (`scope` card) and the apartment file (`scope` unit) of Tenant Relations
 * (design docs/changes/CR-TENANTS-2690.md sections 2.1, 6, 7.3, 13 "Resident file"; the approved mockup's file screens). Opened from the
 * resident card and from the unit on the residents screen: `#/tenants/residents/file/<card|unit>/<id>`.
 *
 *  - the head: the resident (or the apartment) with its place, role, the masked number, the app and the WhatsApp consent; "the resident /
 *    the whole apartment"; export to a file (the management; the server logs it before the file leaves); back to the residents;
 *  - the six parts the SERVER lists for this caller (the committee sees exactly what the settings allow): details and the change history
 *    (who, when, from -> to), inquiries and tickets (a ticket only while the tickets module is on), access (the empty state until the
 *    door phase and the logged "show" of a hidden value), payments, messages (delivery and read only where the setting gives names) and
 *    the activity log in both directions with the "who" filter;
 *  - beside it, on a wide screen, the apartment's residents and the line that says who sees the file and that every show and export is
 *    logged.
 *
 * The screen never scrolls: every list is one server page of what its panel holds (measured), turned with `sw-pager`; with the
 * installation's long lists set to `scroll`, a list takes the server's largest page and scrolls inside its own panel only.
 */
@customElement('tenants-file')
export class TenantsFile extends LitElement {
  @property() scope: FileScope = 'card';
  @property() subjectId = '';
  @state() private head: TenantFile | null = null;
  @state() private unitHead: TenantUnitFile | null = null;
  @state() private headError = '';
  @state() private gone = false;
  @state() private tab: PartId = 'details';
  @state() private page = 1;
  @state() private who: Who = 'all';
  @state() private rows: TenantFilePage | null = null;
  @state() private rowsError = '';
  @state() private fit = -1;
  @state() private detail: TenantCardDetail | null = null;
  @state() private detailsView: DetailsView = 'card';
  @state() private side: TenantCard[] | null = null;
  @state() private sidePage = 1;
  @state() private exporting = false;
  @state() private exportError = '';
  @state() private notice = '';
  @state() private shownCode = '';
  @state() private codeError = '';
  @state() private revealing = false;
  private lists = new LongListsController(this, () => {
    this.page = 1;
    void this.loadPart();
  });
  private seq = { head: 0, part: 0 };
  private ro: ResizeObserver | null = null;
  private watched: Element | null = null;
  private frame = 0;
  private codeTimer = 0;
  private noticeTimer = 0;

  static styles = [residentsCss, css`
    :host { flex: 1 1 0; contain: size; }
    .fhead { flex: none; flex-direction: row; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-3); }
    .fhead .who { flex: 1; min-inline-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .fhead .who h2 { margin: 0; display: flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-xl); font-weight: 800; color: var(--sw-heading); min-inline-size: 0; }
    .fhead .who h2 .nm { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fhead .meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1h) var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .fhead .meta .ph { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; letter-spacing: 0.04em; color: var(--sw-heading); }
    .fhead .acts { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; }
    .fhead .acts sw-segmented { flex: none; }
    .fcols { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: minmax(0, 1fr) calc(var(--sw-tree-w) * 1.1); }
    .fmain { gap: var(--sw-s-2); }
    .tabs-narrow { display: none; }
    .tools { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; min-inline-size: 0; }
    .tools .muted { margin-inline-start: auto; }
    .pagerow .span { font-variant-numeric: tabular-nums; }
    .item .tx small .who-n { display: none; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; overflow: hidden; }
    :host([data-long-lists='scroll']) .rows { overflow-y: auto; overscroll-behavior: contain; }
    .item { flex: none; block-size: var(--sw-ctl-h-lg); box-sizing: content-box; }
    .item .ic { color: var(--sw-text-2); flex: none; }
    .item .tx b .by { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .item .end { display: flex; align-items: center; gap: var(--sw-s-1); flex: none; }
    .item .when { font-size: var(--sw-fs-xs); color: var(--sw-text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .pagerow { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); flex: none; min-block-size: var(--sw-ctl-h-lg); }
    .details { flex: 1; min-block-size: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sw-s-3); }
    .details > * { min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .details h3, .fside h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); flex: none; }
    .dview { display: none; flex: none; }
    .access { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .access .code { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; letter-spacing: 0.2em; font-weight: 800; color: var(--sw-heading); }
    .fside { gap: var(--sw-s-2); }
    .fside .list { flex: 1; min-block-size: 0; overflow: hidden; }
    .fside a.well { text-decoration: none; color: inherit; }
    .fside a.well[aria-current='true'] { background: var(--sw-accent-soft); }
    .foot-note { flex: none; margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: 1.5; }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    sw-state-panel { flex: 1; min-block-size: 0; }
    .people-narrow { display: none; }
    @media (max-width: 68.6875em) { /* 1099px */
      .fcols { grid-template-columns: minmax(0, 1fr); }
      .fside { display: none; }
      .people-narrow { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    }
    @media (max-width: 56.1875em) { /* 899px */
      .fhead { flex-wrap: wrap; padding: var(--sw-s-2) var(--sw-s-3); gap: var(--sw-s-2); }
      .fhead sw-avatar { display: none; }
      .fhead .who h2 { font-size: var(--sw-fs-lg); }
      .fhead .acts { inline-size: 100%; }
      .fhead .acts sw-segmented { flex: 1; }
      .fhead .acts .lb { display: none; }
      .tabs-wide { display: none; }
      .tabs-narrow { display: block; flex: none; }
      .details { grid-template-columns: minmax(0, 1fr); }
      .dview { display: block; }
      .details > [data-dv] { display: none; }
      .details > [data-dv][data-on] { display: flex; }
      .tools .muted { display: none; }
      /* a phone row keeps its words: who moves into the second line, the end keeps the time only */
      .item .end .tag[data-actor-tag] { display: none; }
      .item .tx small .who-n { display: inline; }
    }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    this.ro = new ResizeObserver(() => this.measureSoon());
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.ro?.disconnect();
    this.ro = null;
    this.watched = null;
    window.clearTimeout(this.codeTimer);
    window.clearTimeout(this.noticeTimer);
    cancelAnimationFrame(this.frame);
  }

  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('scope') || changed.has('subjectId')) {
      this.tab = 'details';
      this.page = 1;
      this.who = 'all';
      this.rows = null;
      this.detail = null;
      this.side = null;
      this.sidePage = 1;
      this.shownCode = '';
      this.codeError = '';
      this.exportError = '';
      this.detailsView = 'card';
      void this.loadHead();
    }
  }

  protected updated(): void {
    const box = this.renderRoot.querySelector('[data-file-rows]');
    if (box !== this.watched) {
      if (this.watched) this.ro?.unobserve(this.watched);
      this.watched = box;
      if (box) this.ro?.observe(box);
      this.measureSoon();
    }
  }

  // ---------------------------------------------------------------------------------------------- loading

  private get parts(): { id: PartId; count: number }[] {
    return (this.scope === 'card' ? this.head?.parts : this.unitHead?.parts) ?? [];
  }

  private get kind(): string | undefined {
    return (this.scope === 'card' ? this.head?.kind : this.unitHead?.kind) ?? undefined;
  }

  private async loadHead(): Promise<void> {
    const n = ++this.seq.head;
    this.headError = '';
    this.gone = false;
    this.head = null;
    this.unitHead = null;
    try {
      if (this.scope === 'card') {
        const h = await api.cardFile(this.subjectId);
        if (n !== this.seq.head) return;
        this.head = h;
        void this.loadSide(h.card.unit_id);
        void this.loadDetail(h.card.id);
      } else {
        const h = await api.unitFile(this.subjectId);
        if (n !== this.seq.head) return;
        this.unitHead = h;
        this.side = h.residents;
      }
      if (!this.parts.some((p) => p.id === this.tab)) this.tab = this.parts[0]?.id ?? 'details';
      void this.loadPart();
    } catch (e) {
      if (n !== this.seq.head) return;
      if (e instanceof ApiError && (e.status === 404 || e.status === 403)) this.gone = true;
      else this.headError = describeError(e);
    }
  }

  private async loadSide(unitId: string): Promise<void> {
    try {
      const r = await tenantsUnitCards(unitId);
      this.side = r.cards;
    } catch {
      this.side = [];
    }
  }

  private async loadDetail(cardId: string): Promise<void> {
    try {
      this.detail = (await cardOf(cardId)).card;
    } catch {
      this.detail = null;
    }
  }

  /** Rows per page: what the rows box holds (measured), or the server's largest page with the long lists set to scroll. */
  private get per(): number {
    return this.lists.paged ? this.fit : PAGE_MAX;
  }

  private async loadPart(): Promise<void> {
    if (!this.parts.length || !this.subjectId) return;
    const part = this.tab;
    if (part === 'access') return void this.loadAccess();
    const per = this.per;
    if (per < 1) return; // not measured yet: updated() measures and comes back
    const n = ++this.seq.part;
    this.rowsError = '';
    try {
      const r = await api.filePart(this.scope, this.subjectId, part, { offset: (this.page - 1) * per, limit: per, who: part === 'activity' ? this.who : undefined });
      if (n !== this.seq.part) return;
      this.rows = r;
      const pages = pagesOf(r.total, per);
      if (this.page > pages) {
        this.page = pages;
        void this.loadPart();
      }
    } catch (e) {
      if (n !== this.seq.part) return;
      this.rows = null;
      this.rowsError = describeError(e);
    }
  }

  private async loadAccess(): Promise<void> {
    const n = ++this.seq.part;
    this.rowsError = '';
    try {
      const r = await api.filePart(this.scope, this.subjectId, 'access', { offset: 0, limit: 1 });
      if (n === this.seq.part) this.rows = r;
    } catch (e) {
      if (n === this.seq.part) this.rowsError = describeError(e);
    }
  }

  private measureSoon(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.measure());
  }

  /** A page is what the rows box holds: its height over one row's (the first drawn row, else the row token) and the gap. */
  private measure(): void {
    const box = this.renderRoot.querySelector<HTMLElement>('[data-file-rows]');
    if (!box) return;
    const cs = getComputedStyle(box);
    const gap = parseFloat(cs.rowGap) || 0;
    const first = box.querySelector<HTMLElement>('.item');
    const rowH = first?.offsetHeight || this.rowToken(box);
    const fit = rowsThatFit(box.clientHeight, rowH, gap);
    if (fit !== this.fit) {
      const firstRow = this.fit > 0 ? (this.page - 1) * this.fit : 0;
      this.fit = fit;
      this.page = Math.floor(firstRow / fit) + 1;
      void this.loadPart();
    }
  }

  private rowToken(box: HTMLElement): number {
    const probe = document.createElement('div');
    probe.className = 'well item';
    probe.style.visibility = 'hidden';
    box.appendChild(probe);
    const h = probe.offsetHeight;
    probe.remove();
    return h || 52;
  }

  // ---------------------------------------------------------------------------------------------- actions

  private pick(part: string): void {
    if (part === this.tab || !this.parts.some((p) => p.id === part)) return;
    this.tab = part as PartId;
    this.page = 1;
    this.rows = null;
    this.rowsError = '';
    void this.loadPart();
  }

  private turn(page: number): void {
    this.page = page;
    void this.loadPart();
  }

  private setWho(who: Who): void {
    if (who === this.who) return;
    this.who = who;
    this.page = 1;
    void this.loadPart();
  }

  private async exportNow(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    this.exportError = '';
    try {
      await api.exportFile(this.scope, this.subjectId, docLang(['en']) === 'en' ? 'en' : 'he');
      this.say(tr('התיק יוצא לקובץ. הייצוא נרשם ביומן הפעילות.'));
      if (this.tab === 'activity') void this.loadPart();
    } catch (e) {
      this.exportError = describeError(e);
    } finally {
      this.exporting = false;
    }
  }

  private async revealCode(): Promise<void> {
    if (this.revealing || this.scope !== 'card') return;
    this.revealing = true;
    this.codeError = '';
    try {
      const r = await api.revealHidden(this.subjectId, 'code');
      this.shownCode = r.shown;
      window.clearTimeout(this.codeTimer);
      this.codeTimer = window.setTimeout(() => (this.shownCode = ''), Math.max(1, r.hide_after_s) * 1000);
    } catch (e) {
      this.codeError = describeError(e);
    } finally {
      this.revealing = false;
    }
  }

  private say(text: string): void {
    this.notice = text;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (this.notice = ''), 6000);
  }

  // ---------------------------------------------------------------------------------------------- the head

  private unitWord(): string {
    return tenantsWordFor('unit', this.kind);
  }

  private headPanel() {
    const h = this.head;
    const u = this.unitHead;
    const unitId = h ? h.card.unit_id : u?.unit.id ?? '';
    const canExport = !!(h?.can.export || u?.can.export);
    const scopeSwitch = html`<sw-segmented size="sm" label=${tr('תיק')} data-file-scope .value=${this.scope}
      .options=${[{ value: 'card', label: tenantsWordFor('resident', this.kind), disabled: this.scope === 'unit' }, { value: 'unit', label: tr('כל ה{unit}', { unit: this.unitWord() }) }]}
      @change=${(e: CustomEvent<{ value: string }>) => { if (e.detail.value === 'unit' && unitId) window.location.hash = fileHref('unit', unitId).slice(1); }}></sw-segmented>`;
    const acts = html`<div class="acts">
      ${scopeSwitch}
      ${canExport ? html`<button type="button" class="pill" data-file-export ?disabled=${this.exporting} @click=${() => void this.exportNow()}>
        <sw-icon name="download" size="16"></sw-icon><span class="lb">${tr('ייצוא לקובץ')}</span></button>` : nothing}
      <a class="pill" data-file-back href="#/tenants/residents"><sw-icon name="chevron" size="16"></sw-icon><span class="lb">${tr('חזרה לדיירים')}</span></a>
    </div>`;
    if (h) {
      const c = h.card;
      return html`<section class="panel fhead" data-file-head="card">
        <sw-avatar decorative name=${c.name} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name title=${c.name}>${c.name}</span><span class="tag">${ROLE_TEXT()[c.role]}</span>
            ${h.level !== 'full' ? html`<span class="tag warn" data-file-level=${h.level}>${tr('תצוגת ועד')}</span>` : nothing}</h2>
          <div class="meta">
            <span>${tr('{unit} {label} · {floor} · {building}', { unit: this.unitWord(), label: c.unit_label, floor: c.floor_name, building: c.building_name })}</span>
            ${c.phone_masked ? html`<span>${tr('נייד')} <span class="ph" data-file-phone>${c.phone_masked}</span></span>` : nothing}
            <span>${tr('אפליקציה')}: ${c.app.state === 'paired' ? tr('מחוברת') : c.app.state === 'link_sent' ? tr('קישור נשלח') : tr('לא מחוברת')}</span>
            ${c.wa_consent ? html`<span>${tr('וואטסאפ')}: ${CONSENT_TEXT()[c.wa_consent]}</span>` : nothing}
          </div>
        </div>
        ${acts}
      </section>`;
    }
    if (u) {
      return html`<section class="panel fhead" data-file-head="unit">
        <sw-avatar decorative name=${u.unit.label} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name>${tr('תיק {unit} {label}', { unit: this.unitWord(), label: u.unit.label })}</span>
            ${u.level !== 'full' ? html`<span class="tag warn" data-file-level=${u.level}>${tr('תצוגת ועד')}</span>` : nothing}</h2>
          <div class="meta">
            <span>${tr('{floor} · {building}', { floor: u.unit.floor_name, building: u.unit.building_name })}</span>
            <span data-file-residents>${tr('{n} דיירים', { n: u.residents.length })}</span>
            ${u.former ? html`<span>${tr('{n} דיירים לשעבר', { n: u.former })}</span>` : nothing}
          </div>
          <div class="people-narrow">${u.residents.map((r) => html`<a class="pill mini" data-file-resident=${r.id} href=${fileHref('card', r.id)}>${r.name}</a>`)}</div>
        </div>
        ${acts}
      </section>`;
    }
    return nothing;
  }

  // ---------------------------------------------------------------------------------------------- the parts

  private tabs() {
    const words = PART_TEXT();
    const items: TabItem[] = this.parts.map((p) => ({ id: p.id, label: words[p.id], ...(p.id !== 'access' && p.id !== 'details' ? { pill: p.count } : {}), attrs: { 'data-part-tab': p.id } }));
    return html`<sw-tabs class="tabs-wide" variant="underline-compact" controlled data-file-tabs .items=${items} .active=${this.tab}
        @change=${(e: CustomEvent<{ id: string }>) => this.pick(e.detail.id)}></sw-tabs>
      <sw-tabs class="tabs-narrow" variant="dropdown" block controlled data-file-tabs-narrow .items=${items} .active=${this.tab}
        @change=${(e: CustomEvent<{ id: string }>) => this.pick(e.detail.id)}></sw-tabs>`;
  }

  private pager() {
    // the row is drawn before the first page arrives too, so the rows box keeps the height it was measured at
    if (!this.lists.paged) return nothing;
    const r = this.rows?.part === this.tab ? this.rows : null;
    const per = Math.max(1, this.per);
    const total = r?.total ?? 0;
    const pages = pagesOf(total, per);
    const { from, to } = spanOf(this.page, per, total);
    return html`<div class="pagerow" data-file-pager>
      <span class="muted span" data-file-span>${total ? tr('{from}–{to} מתוך {total}', { from, to, total }) : ''}</span>
      ${pages > 1 ? html`<sw-pager .page=${Math.min(this.page, pages)} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => this.turn(e.detail.page)}></sw-pager>` : nothing}
    </div>`;
  }

  private list(empty: string) {
    const r = this.rows;
    const body = this.rowsError
      ? html`<sw-state-panel state="error" compact heading=${tr('החלק לא נטען')} hint=${this.rowsError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadPart()}></sw-state-panel>`
      : !r || r.part !== this.tab ? nothing
      : !r.rows.length ? html`<sw-state-panel icon=${EMPTY_ICON[this.tab]} state="empty" compact quiet heading=${empty} data-file-empty></sw-state-panel>`
      : r.rows.map((row) => this.rowOf(row));
    return html`<div class="rows" data-file-rows>${body}</div>${this.pager()}`;
  }

  private whose(row: TenantFileRow) {
    return this.scope === 'unit' && row.card_name ? html` <span class="by">· ${row.card_name}</span>` : nothing;
  }

  private rowOf(row: TenantFileRow) {
    switch (this.tab) {
      case 'inquiries': {
        const t = row.ticket;
        return html`<div class="well item" data-file-row=${row.id}><sw-icon class="ic" name="inbox" size="18"></sw-icon>
          <div class="tx"><b>${row.subject}${this.whose(row)}</b><small>${ADDRESSED_TEXT()[row.addressed_to ?? ''] ?? ''} · ${whenText(row.at)}</small></div>
          <span class="end">${t ? html`<span class="tag acc" data-ticket=${t.number}>${tr('קריאה {n}', { n: t.number })}${t.status ? ` · ${t.status}` : ''}</span>` : nothing}
            <span class="tag ${stateTag(row.state)}">${stateText(row.state)}</span></span></div>`;
      }
      case 'payments':
        return html`<div class="well item" data-file-row=${row.id}><sw-icon class="ic" name="case" size="18"></sw-icon>
          <div class="tx"><b>${row.title}${this.whose(row)}</b><small>${row.unit_label ? html`<span data-row-unit>${tr('יחידה {u}', { u: row.unit_label })}</span> · ` : nothing}${row.period} · ${tr('לתשלום עד {d}', { d: whenText(row.due_date) })}${row.means ? ` · ${MEANS_TEXT()[row.means] ?? ''}` : ''}</small></div>
          <span class="end"><span class="num">${moneyText(row.amount_minor)} ${row.currency === 'ILS' ? '₪' : row.currency ?? ''}</span>
            <span class="tag ${stateTag(row.state)}">${stateText(row.state)}</span></span></div>`;
      case 'messages': {
        const seen = row.read_at ? 'read' : row.delivered_at ? 'delivered' : '';
        return html`<div class="well item" data-file-row=${row.id}><sw-icon class="ic" name="mail" size="18"></sw-icon>
          <div class="tx"><b>${row.title}${this.whose(row)}</b><small>${whenText(row.at)}${row.read_at ? ` · ${tr('נקראה {d}', { d: whenText(row.read_at) })}` : row.delivered_at ? ` · ${tr('התקבלה {d}', { d: whenText(row.delivered_at) })}` : ''}</small></div>
          <span class="end">${row.urgent ? html`<span class="tag bad">${tr('דחופה')}</span>` : nothing}
            <span class="tag ${stateTag(seen || row.state)}">${stateText(seen || row.state)}</span></span></div>`;
      }
      default:
        return this.eventRow(row);
    }
  }

  private eventRow(row: TenantFileRow) {
    const who = row.actor_kind === 'user' ? row.actor_name || tr('משתמש') : row.actor_kind === 'resident' ? tenantsWordFor('resident', this.kind) : tr('המערכת');
    const lines = changeLines(row.detail);
    const arrow = tr('←'); // the way the change reads: from the old value to the new one, in the page's direction
    const change = lines.map((l) => (l.bare ? fieldText(l.field) : `${fieldText(l.field)}: ${l.from || '—'} ${arrow} ${l.to || '—'}`)).join(' · ');
    // each value isolated (<bdi>): a masked number ("··77") or an English name keeps its own direction inside the Hebrew line
    const changeHtml = lines.map((l, i) => html`${i ? ' · ' : ''}${l.bare ? fieldText(l.field) : html`${fieldText(l.field)}: <bdi>${l.from || '—'}</bdi> ${arrow} <bdi>${l.to || '—'}</bdi>`}`);
    const about = row.about ? `: ${row.about}` : '';
    return html`<div class="well item" data-file-row=${row.id} data-action=${row.action ?? ''} data-actor=${row.actor_kind ?? ''}>
      <sw-icon class="ic" name=${row.sensitive ? 'eye' : row.actor_kind === 'resident' ? 'user' : row.actor_kind === 'user' ? 'users' : 'system'} size="18"></sw-icon>
      <div class="tx"><b>${actionText(row.action)}${about}${this.whose(row)}</b><small title=${change}>${change ? html`<span class="who-n">${who} · </span>${changeHtml}` : who}</small></div>
      <span class="end"><span class="tag ${row.actor_kind === 'user' ? 'acc' : ''}" data-actor-tag>${who}</span><span class="when">${whenText(row.at)}</span></span></div>`;
  }

  private details() {
    const r = this.rows;
    const limited = !!r?.limited;
    const first = this.scope === 'card'
      ? html`<div data-dv="card" ?data-on=${this.detailsView === 'card'}><h3>${tr('פרטים')}</h3>
          ${this.detail ? html`<tenants-resident-card .card=${this.detail} ?seesPhones=${!!this.head?.can.reveal_phone}></tenants-resident-card>`
            : html`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>`
      : html`<div data-dv="card" ?data-on=${this.detailsView === 'card'}><h3>${tr('הדיירים ב{unit}', { unit: this.unitWord() })}</h3>
          <div class="list">${(this.unitHead?.residents ?? []).slice(0, SIDE_PER_PAGE).map((c) => this.residentLink(c))}</div></div>`;
    return html`<sw-segmented class="dview" block size="sm" label=${tr('תצוגה')} .value=${this.detailsView}
        .options=${[{ value: 'card', label: tr('פרטים') }, { value: 'history', label: tr('היסטוריית שינויים') }]}
        @change=${(e: CustomEvent<{ value: string }>) => (this.detailsView = e.detail.value as DetailsView)}></sw-segmented>
      <div class="details">
        ${first}
        <div data-dv="history" ?data-on=${this.detailsView === 'history'}><h3>${tr('היסטוריית שינויים')}</h3>
          ${limited ? html`<sw-state-panel icon="lock" state="empty" compact quiet heading=${tr('היסטוריית השינויים מוצגת להנהלה')} data-file-limited></sw-state-panel>`
            : this.list(tr('אין שינויים רשומים'))}</div>
      </div>`;
  }

  private access() {
    const a = this.rows?.part === 'access' ? this.rows.access : null;
    const canReveal = this.scope === 'card' && !!this.head?.can.reveal;
    const hiddenRow = (h: TenantFileHidden) => {
      const shown = h.state === 'hidden' && this.shownCode;
      const note = h.state === 'never' ? tr('ההגדרות לא מאפשרות להציג קודים') : h.state === 'none' ? tr('אין קוד שמור')
        : shown ? tr('הקוד מוצג לכמה שניות. ההצגה נרשמה ביומן.') : tr('הקוד מוסתר. הצגה נרשמת ביומן.');
      return html`<div class="well" data-hidden=${h.value} data-state=${h.state}><sw-icon class="ic" name="lock" size="18"></sw-icon>
        <div class="tx"><b>${tr('קוד אישי')}</b><small>${note}</small></div>
        ${h.state === 'hidden' ? html`<span class="code" data-code-shown=${shown ? 'yes' : 'no'}>${shown || '••••'}</span>` : nothing}
        ${h.state === 'hidden' && canReveal ? html`<button type="button" class="pill mini" data-reveal-code ?disabled=${this.revealing || !!shown} @click=${() => void this.revealCode()}>
          <sw-icon name="eye" size="15"></sw-icon>${tr('הצגה')}</button>` : nothing}</div>`;
    };
    return html`<div class="access" data-file-access>
      ${this.rowsError ? html`<sw-state-panel state="error" compact heading=${tr('החלק לא נטען')} hint=${this.rowsError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadPart()}></sw-state-panel>`
        : !a ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
        : html`${this.scope === 'card' ? a.hidden.map(hiddenRow) : nothing}
          ${this.codeError ? html`<div class="err" role="alert" data-code-error>${this.codeError}</div>` : nothing}
          <sw-state-panel icon="door" state="empty" heading=${tr('הרשאות לדלתות יופיעו כאן')} hint=${tr('בשלב הדלתות יוצגו כאן ההרשאות, הקודים והיסטוריית הכניסות.')} data-file-door-phase></sw-state-panel>`}
    </div>`;
  }

  private body() {
    switch (this.tab) {
      case 'details': return this.details();
      case 'access': return this.access();
      case 'activity':
        return html`<div class="tools"><sw-segmented size="sm" label=${tr('מי')} data-file-who .value=${this.who}
            .options=${WHO_ORDER.map((w) => ({ value: w, label: w === 'resident' ? tenantsWordFor('resident', this.kind) : WHO_TEXT()[w] }))}
            @change=${(e: CustomEvent<{ value: string }>) => this.setWho(e.detail.value as Who)}></sw-segmented>
          <span class="muted">${tr('הפעולות של הדייר ושל ההנהלה')}</span></div>
          ${this.list(tr('אין פעולות רשומות'))}`;
      case 'inquiries':
        return html`${!(this.head?.tickets_on ?? this.unitHead?.tickets_on) ? html`<p class="muted" data-tickets-off>${tr('מודול הקריאות כבוי: מוצגות הפניות בלבד.')}</p>` : nothing}
          ${this.list(tr('אין פניות'))}`;
      case 'payments': return this.list(tr('אין דרישות תשלום'));
      case 'messages': return this.list(tr('אין הודעות'));
    }
  }

  // ---------------------------------------------------------------------------------------------- the side column

  private residentLink(c: TenantCard) {
    const current = this.scope === 'card' && c.id === this.subjectId;
    return html`<a class="well" data-file-resident=${c.id} href=${fileHref('card', c.id)} aria-current=${current ? 'true' : 'false'}>
      <sw-avatar decorative name=${c.name} size="28"></sw-avatar>
      <span class="tx"><b>${c.name}</b><small>${ROLE_TEXT()[c.role]}</small></span></a>`;
  }

  private sidePanel() {
    const all = this.side ?? [];
    const pages = pagesOf(all.length, SIDE_PER_PAGE);
    const page = Math.min(this.sidePage, pages);
    const unitLabel = this.head?.card.unit_label ?? this.unitHead?.unit.label ?? '';
    return html`<aside class="panel fside" data-file-side>
      <h3>${tr('הדיירים ב{unit} {label}', { unit: this.unitWord(), label: unitLabel })}</h3>
      <div class="list">${!this.side ? html`<sw-state-panel state="loading" compact></sw-state-panel>` : all.slice((page - 1) * SIDE_PER_PAGE, page * SIDE_PER_PAGE).map((c) => this.residentLink(c))}</div>
      ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.sidePage = e.detail.page)}></sw-pager>` : nothing}
      <p class="foot-note">${tr('התיק המלא מוצג לחברת הניהול ולמנהל המערכת. ועד הבית רואה רק מה שהותר לו בהגדרות. כל הצגת קוד וכל ייצוא נרשמים ביומן.')}</p>
    </aside>`;
  }

  render() {
    if (this.gone) {
      return html`<sw-state-panel icon="users" state="empty" heading=${tr('התיק לא זמין')} hint=${tr('הדייר או הדירה לא נמצאו, או שאין לכם הרשאה לראות את התיק.')} data-file-gone
        actionLabel=${tr('חזרה לדיירים')} @action=${() => (window.location.hash = '/tenants/residents')}></sw-state-panel>`;
    }
    if (this.headError) return html`<sw-state-panel state="error" heading=${tr('התיק לא נטען')} hint=${this.headError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadHead()}></sw-state-panel>`;
    if (!this.head && !this.unitHead) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    return html`
      ${this.headPanel()}
      ${this.notice ? html`<div class="notice" role="status" data-notice>${this.notice}</div>` : nothing}
      ${this.exportError ? html`<div class="err" role="alert" data-export-error>${this.exportError}</div>` : nothing}
      <div class="fcols">
        <section class="panel fmain" data-file-part=${this.tab}>${this.tabs()}${this.body()}</section>
        ${this.sidePanel()}
      </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-file': TenantsFile;
  }
}
