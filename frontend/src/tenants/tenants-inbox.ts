import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { customersOn } from '../customer-card/switch';
import { parseRoute } from '../router';
import {
  cannedReplies, closeInquiry, createCannedReply, deleteCannedReply, updateCannedReply, inquiriesPage, inquiryDetail, inquiryPhotoStorage, inquiryPhotoUrl, inquiryToTicket, purgeInquiryPhotos,
  replyInquiry, ticketDepartments,
  type InquiryStateFilter, type TenantInquiry, type TenantInquiryDetail, type TenantInquiryMessage, type TenantInquiryPage, type TenantInquiryPhotoStorage, type TenantInquiryReply,
  type TicketDepartmentChoice,
} from '../api/tenants-inquiries';
import { BYTE_UNITS_EN, BYTE_UNITS_HE, formatByteSize } from '../format/bytes';
import { tenantsWord } from '../i18n/tenants';
import { ti } from '../i18n/tenants-inbox';
import { uiLocale } from '../i18n/locale';
import { tenantsKind } from './shell';
import { unitName } from '../i18n/unit-name';

/** Rows of the inbox on one page, and messages of the conversation shown at once (control screens never scroll: both page). */
const PAGE = 7;
const MESSAGES = 5;
const FILTERS = ['active', 'new', 'closed'] as const;
const PURGE_DEFAULT = 90;

const size = (n: number) => formatByteSize(n, { gb: true, units: document.documentElement.lang === 'en' ? BYTE_UNITS_EN : BYTE_UNITS_HE });

/**
 * TENANTS-INBOX-2690: the inquiries tab of Tenant Relations - the inbox of the committee and the management. The list holds only the
 * inquiries this user may see (the server judges each building and addressee); an inquiry is "new" until one of its addressees opens
 * it. Opening one shows the conversation (the latest messages; earlier ones page), the answer box with the canned replies, "close" and
 * - when the tickets module is on and this user may open tickets - "open a service ticket", which opens a ticket through the tickets
 * module and shows "in handling" with its number. Two columns on a wide screen; on a phone the list, then the conversation with a way
 * back. Nothing scrolls inside the tab. When the photo storage of inquiries is near full, full, or photos were refused this week, a
 * warning line says so; the management frees space there (the photos of inquiries closed long ago; the conversations stay).
 */
@customElement('tenants-inbox')
export class TenantsInbox extends LitElement {
  @state() private filter: InquiryStateFilter = 'active';
  @state() private page: TenantInquiryPage | null = null;
  @state() private pageNo = 1;
  @state() private detail: TenantInquiryDetail | null = null;
  @state() private openId = '';
  @state() private error = '';
  @state() private forbidden = false;
  @state() private note = '';
  @state() private text = '';
  @state() private cannedId = '';
  @state() private canned: TenantInquiryReply[] = [];
  @state() private canEdit = false;
  @state() private busy = false;
  @state() private confirmClose = false;
  @state() private shown = MESSAGES;
  @state() private photos: Record<string, string> = {};
  @state() private ticketOpen = false;
  @state() private departments: TicketDepartmentChoice[] | null = null;
  @state() private ticket = { department_id: '', category_id: '', title: '', description: '', place_text: '' };
  @state() private cannedOpen = false;
  @state() private cannedDraft = { title: '', body: '' };
  /** Q45: the canned reply being edited in the form ('' = the form adds a new one) */
  @state() private cannedEdit: TenantInquiryReply | null = null;
  @state() private storage: TenantInquiryPhotoStorage | null = null;
  @state() private storageNote = '';
  @state() private purgeOpen = false;
  @state() private purgeDays = PURGE_DEFAULT;
  private cursors: (string | null)[] = [null];
  private seq = 0;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .top .grow { flex: 1 1 auto; }
    .counts { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cols { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: var(--sw-gap-lg); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    li.row { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; cursor: pointer; border: thin solid transparent; }
    li.row:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    li.row[aria-current='true'] { border-color: var(--sw-accent); }
    li.row.new b { font-weight: var(--sw-fw-bold, 700); }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .line b { flex: 1 1 auto; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs, 0.75rem); white-space: nowrap; border: thin solid var(--sw-border); color: var(--sw-text-2); }
    .tag[data-state='new'] { border-color: var(--sw-accent); color: var(--sw-accent); }
    .tag[data-state='ticket'] { border-color: var(--sw-warning); color: var(--sw-warning-text); }
    .dot { inline-size: 0.5rem; block-size: 0.5rem; border-radius: 50%; background: currentColor; }
    h2 { margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow-wrap: anywhere; }
    .msgs { display: grid; gap: var(--sw-s-2); margin-block: var(--sw-s-3); }
    .msg { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); max-inline-size: 85%; justify-self: start; }
    .msg.user { justify-self: end; background: var(--sw-accent-soft, var(--sw-surface-2)); }
    .msg p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 6; -webkit-box-orient: vertical; overflow: hidden; }
    .msg img { max-inline-size: 12rem; max-block-size: 9rem; border-radius: var(--sw-r-sm); object-fit: contain; background: var(--sw-surface); }
    .who { color: var(--sw-text-2); font-size: var(--sw-fs-xs, 0.75rem); }
    .answer { display: grid; gap: var(--sw-s-2); }
    textarea { inline-size: 100%; box-sizing: border-box; min-block-size: 4.5rem; resize: none; font: inherit; color: var(--sw-text); background: var(--sw-input-bg, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); padding: var(--sw-s-2); }
    select, input { font: inherit; }
    .actions { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; }
    .actions .grow { flex: 1 1 auto; }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0; }
    .form { display: grid; gap: var(--sw-s-3); }
    .canned li { display: flex; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .canned li span { flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .storage { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1) var(--sw-s-3); margin-block-end: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border: thin solid var(--sw-warning); border-radius: var(--sw-r-md); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .storage[data-storage='ok'] { border-color: var(--sw-border); color: var(--sw-text-2); }
    .storage .grow { flex: 1 1 auto; }
    .back { display: none; }
    @media (max-width: 63.9375em) {
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols.reading .list { display: none; }
      .cols:not(.reading) .reader { display: none; }
      .back { display: inline-flex; }
      .msg { max-inline-size: 100%; }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
    const asked = customersOn() && parseRoute().params.get('inquiry'); // CUSTOMER-CARD-2780: the inquiry an address names (from the customer's card)
    if (asked) void this.open(asked);
    void this.loadCanned();
    void this.loadStorage();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this.dropPhotos();
  }

  private dropPhotos() {
    for (const url of Object.values(this.photos)) URL.revokeObjectURL(url);
    this.photos = {};
  }

  private async load(cursor: string | null = this.cursors[this.pageNo - 1] ?? null) {
    const mine = ++this.seq;
    this.error = '';
    try {
      const p = await inquiriesPage({ state: this.filter, cursor, limit: PAGE });
      if (mine !== this.seq) return;
      this.page = p;
      this.cursors[this.pageNo] = p.next;
    } catch (err) {
      if (mine !== this.seq) return;
      if (err instanceof ApiError && err.status === 403) this.forbidden = true;
      else this.error = describeError(err) || ti('loadError');
    }
  }

  private async loadCanned() {
    try {
      const r = await cannedReplies();
      this.canned = r.replies;
      this.canEdit = r.can_edit;
    } catch {
      this.canned = [];
    }
  }

  private async loadStorage() {
    try {
      this.storage = await inquiryPhotoStorage();
    } catch {
      this.storage = null; // the warning is a help, never a blocker
    }
  }

  private async purge() {
    this.busy = true;
    try {
      const r = await purgeInquiryPhotos(this.purgeDays);
      this.purgeOpen = false;
      this.storageNote = r.failed ? ti('purgedSome', { n: r.photos, failed: r.failed }) : ti('purged', { n: r.photos, size: size(r.bytes) });
      await this.loadStorage();
      if (this.openId && this.detail) this.show(await inquiryDetail(this.openId));
    } catch (err) {
      this.storageNote = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private setFilter(f: InquiryStateFilter) {
    this.filter = f;
    this.pageNo = 1;
    this.cursors = [null];
    this.page = null;
    void this.load(null);
  }

  private turn(page: number) {
    if (page === this.pageNo + 1 && this.page?.next) this.pageNo = page;
    else if (page === this.pageNo - 1 && page >= 1) this.pageNo = page;
    else return;
    void this.load();
  }

  private async open(id: string) {
    this.openId = id;
    this.detail = null;
    this.note = '';
    this.text = '';
    this.cannedId = '';
    this.confirmClose = false;
    this.shown = MESSAGES;
    this.dropPhotos();
    try {
      this.show(await inquiryDetail(id));
      void this.load();
    } catch (err) {
      this.note = describeError(err) || ti('loadError');
    }
  }

  private show(d: TenantInquiryDetail) {
    if (d.inquiry.id !== this.openId) return;
    this.detail = d;
    for (const m of d.messages) if (m.photo && !this.photos[m.photo.id]) void this.loadPhoto(d.inquiry.id, m.photo.id);
  }

  private async loadPhoto(inquiryId: string, photoId: string) {
    try {
      const url = await inquiryPhotoUrl(inquiryId, photoId);
      if (inquiryId !== this.openId) URL.revokeObjectURL(url);
      else this.photos = { ...this.photos, [photoId]: url };
    } catch {
      this.photos = { ...this.photos, [photoId]: '' };
    }
  }

  /** A write: on a stale revision the conversation is read again and the user is told; anything else is shown as the server says. */
  private async write(fn: (d: TenantInquiryDetail) => Promise<TenantInquiryDetail>, done?: () => void) {
    const d = this.detail;
    if (!d || this.busy) return;
    this.busy = true;
    this.note = '';
    try {
      this.show(await fn(d));
      done?.();
      void this.load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        try {
          this.show(await inquiryDetail(d.inquiry.id));
        } catch { /* the note below says what happened */ }
        this.note = err.code === 'tenants_inquiry_moved' ? ti('moved') : describeError(err);
      } else {
        this.note = describeError(err) || ti('loadError');
      }
    } finally {
      this.busy = false;
    }
  }

  private send() {
    const text = this.text.trim();
    if (!text) return;
    void this.write((d) => replyInquiry(d.inquiry.id, d.inquiry.revision, text, this.cannedId || null), () => {
      this.text = '';
      this.cannedId = '';
      this.shown = MESSAGES;
    });
  }

  private close() {
    if (!this.confirmClose) {
      this.confirmClose = true;
      return;
    }
    this.confirmClose = false;
    void this.write((d) => closeInquiry(d.inquiry.id, d.inquiry.revision));
  }

  private pickCanned(id: string) {
    this.cannedId = id;
    const r = this.canned.find((x) => x.id === id);
    if (r) this.text = r.body;
  }

  private async openTicket() {
    const d = this.detail;
    if (!d) return;
    const first = d.messages.find((m) => m.author_kind === 'resident');
    this.ticket = { department_id: '', category_id: '', title: d.inquiry.subject, description: first?.body ?? '', place_text: `${d.inquiry.building} · ${unitName(d.inquiry)}` };
    this.ticketOpen = true;
    this.departments = null;
    try {
      const list = await ticketDepartments();
      this.departments = list;
      if (list.length) this.ticket = { ...this.ticket, department_id: list[0].id };
    } catch (err) {
      this.departments = [];
      this.note = describeError(err);
    }
  }

  private createTicket() {
    const t = this.ticket;
    if (!t.department_id || !t.title.trim()) return;
    void this.write((d) => inquiryToTicket(d.inquiry.id, {
      revision: d.inquiry.revision, department_id: t.department_id, title: t.title.trim(), description: t.description,
      category_id: t.category_id || null, place_text: t.place_text.slice(0, 200),
    }), () => {
      this.ticketOpen = false;
      const n = this.detail?.inquiry.ticket?.number;
      if (n) this.note = ti('ticketOpened', { n });
    });
  }

  private async addCanned() {
    const { title, body } = this.cannedDraft;
    if (!title.trim() || !body.trim()) return;
    const editing = this.cannedEdit;
    try {
      if (editing) await updateCannedReply(editing.id, editing.revision, { title: title.trim(), body: body.trim() });
      else await createCannedReply({ title: title.trim(), body: body.trim(), lang: document.documentElement.lang === 'en' ? 'en' : 'he' });
      this.cannedDraft = { title: '', body: '' };
      this.cannedEdit = null;
      await this.loadCanned();
    } catch (err) {
      this.note = describeError(err);
      if (editing && err instanceof ApiError && err.status === 409) {  // changed meanwhile: the note says so; the list shows the new text
        this.editCanned(null);
        await this.loadCanned();
      }
    }
  }

  /** Q45: open a canned reply in the form for editing (the same form as adding; "cancel" returns to adding). */
  private editCanned(r: TenantInquiryReply | null) {
    this.cannedEdit = r;
    this.cannedDraft = r ? { title: r.title, body: r.body } : { title: '', body: '' };
  }

  private async removeCanned(r: TenantInquiryReply) {
    try {
      await deleteCannedReply(r.id, r.revision);
    } catch (err) {
      this.note = describeError(err);
    }
    await this.loadCanned();
  }

  private stateTag(q: TenantInquiry) {
    if (q.ticket && q.state !== 'closed') {
      return q.ticket.final
        ? html`<span class="tag" data-state="ticket-closed">${ti('st.ticketClosed', { n: q.ticket.number })}</span>`
        : html`<span class="tag" data-state="ticket"><span class="dot" aria-hidden="true"></span>${ti('st.ticket', { n: q.ticket.number })}</span>`;
    }
    return html`<span class="tag" data-state=${q.state}>${q.state === 'new' ? html`<span class="dot" aria-hidden="true"></span>` : nothing}${ti(`st.${q.state}`)}</span>`;
  }

  private to(q: TenantInquiry) {
    return q.addressed_to === 'committee' ? ti('to.committee', { committee: tenantsWord('committee', tenantsKind()) }) : ti('to.management');
  }

  private place(q: TenantInquiry) {
    return ti('row', { building: q.building, unit: unitName(q) });
  }

  private row(q: TenantInquiry) {
    const pick = () => void this.open(q.id);
    return html`<li class="row ${q.new ? 'new' : ''}" tabindex="0" role="button" aria-current=${q.id === this.openId ? 'true' : 'false'} data-inquiry=${q.id}
      @click=${pick} @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } }}>
      <div class="line"><b title=${q.subject}>${q.subject}</b>${this.stateTag(q)}</div>
      <div class="meta"><span>${q.card_removed && !q.card_name ? ti('formerResident') : q.card_name}</span><span>${this.place(q)}</span>
        <span>${this.to(q)}</span>${q.photos ? html`<span>${ti('photo')}</span>` : nothing}</div></li>`;
  }

  private message(m: TenantInquiryMessage, q: TenantInquiry) {
    const who = m.author_kind === 'resident' ? (q.card_name || ti('by.resident')) : ti('by.user', { name: m.author_name });
    const url = m.photo ? this.photos[m.photo.id] : undefined;
    return html`<div class="msg ${m.author_kind}" data-message=${m.id} data-author=${m.author_kind}>
      <span class="who">${who} · ${new Date(m.at).toLocaleString(uiLocale(), { dateStyle: 'short', timeStyle: 'short' })}${m.canned ? html` · ${ti('canned')}` : nothing}</span>
      <p>${m.body}</p>
      ${m.photo ? (url ? html`<img src=${url} alt=${ti('photoAlt')} width=${m.photo.width} height=${m.photo.height} data-photo=${m.photo.id}>`
        : url === '' ? html`<span class="hint">${ti('photoError')}</span>` : nothing) : nothing}</div>`;
  }

  private reader() {
    if (!this.openId) return html`<p class="hint">${ti('pick')}</p>`;
    const d = this.detail;
    if (!d) return this.note ? html`<p class="note" role="status">${this.note}</p>` : html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    const q = d.inquiry;
    const from = Math.max(0, d.messages.length - this.shown);
    return html`
      <sw-button class="back" variant="ghost" size="sm" @click=${() => { this.openId = ''; this.detail = null; }}>${ti('back')}</sw-button>
      <h2>${q.subject}</h2>
      <div class="meta">${this.stateTag(q)}<span>${q.card_removed && !q.card_name ? ti('formerResident') : q.card_name}</span><span>${this.place(q)}</span><span>${this.to(q)}</span></div>
      ${from > 0 ? html`<sw-button variant="ghost" size="sm" data-earlier @click=${() => (this.shown += MESSAGES)}>${ti('earlier')}</sw-button>` : nothing}
      <div class="msgs" data-conversation>${d.messages.slice(from).map((m) => this.message(m, q))}</div>
      ${this.shown > MESSAGES ? html`<sw-button variant="ghost" size="sm" @click=${() => (this.shown = MESSAGES)}>${ti('later')}</sw-button>` : nothing}
      ${this.note ? html`<p class="note" role="status" data-note>${this.note}</p>` : nothing}
      ${d.actions.reply ? html`<div class="answer" data-answer>
        ${this.canned.length ? html`<sw-field label=${ti('cannedPick')}><select data-canned .value=${this.cannedId} @change=${(e: Event) => this.pickCanned((e.target as HTMLSelectElement).value)}>
          <option value="">${ti('cannedNone')}</option>${this.canned.map((r) => html`<option value=${r.id} ?selected=${r.id === this.cannedId}>${r.title}</option>`)}</select></sw-field>` : nothing}
        <sw-field label=${ti('answer')} hint=${ti('answerHint')}><textarea data-reply maxlength="2000" .value=${this.text} @input=${(e: Event) => (this.text = (e.target as HTMLTextAreaElement).value)}></textarea></sw-field>
        <div class="actions">
          <sw-button variant="primary" ?disabled=${this.busy || !this.text.trim()} data-send @click=${() => this.send()}>${this.busy ? ti('sending') : ti('send')}</sw-button>
          <span class="grow"></span>
          ${d.actions.ticket ? html`<sw-button data-ticket @click=${() => void this.openTicket()}>${ti('ticketAction')}</sw-button>` : nothing}
          ${d.actions.close ? html`<sw-button variant=${this.confirmClose ? 'danger' : 'secondary'} data-close @click=${() => this.close()}>${this.confirmClose ? ti('closeConfirm') : ti('closeAction')}</sw-button>` : nothing}
        </div></div>` : html`<p class="hint" data-closed>${ti('closedNote')}</p>`}`;
  }

  private ticketDialog() {
    if (!this.ticketOpen) return nothing;
    const t = this.ticket;
    const deps = this.departments;
    const dep = deps?.find((x) => x.id === t.department_id);
    const set = (k: keyof typeof t) => (e: Event) => (this.ticket = { ...this.ticket, [k]: (e.target as HTMLInputElement).value });
    return html`<sw-dialog open wide heading=${ti('ticketTitle')} subheading=${ti('ticketHint')} @close=${() => (this.ticketOpen = false)} data-ticket-dialog>
      ${deps === null ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
        : !deps.length ? html`<p class="hint">${ti('noDepartments')}</p>`
          : html`<div class="form">
            <sw-field label=${ti('department')}><select data-department .value=${t.department_id} @change=${(e: Event) => (this.ticket = { ...t, department_id: (e.target as HTMLSelectElement).value, category_id: '' })}>
              ${deps.map((x) => html`<option value=${x.id} ?selected=${x.id === t.department_id}>${x.name}</option>`)}</select></sw-field>
            ${dep?.categories.length ? html`<sw-field label=${ti('category')}><select .value=${t.category_id} @change=${set('category_id')}>
              <option value="">${ti('categoryNone')}</option>${dep.categories.map((c) => html`<option value=${c.id}>${c.name}</option>`)}</select></sw-field>` : nothing}
            <sw-field label=${ti('title')}><input data-ticket-title maxlength="200" .value=${t.title} @input=${set('title')}></sw-field>
            <sw-field label=${ti('description')}><textarea maxlength="4000" .value=${t.description} @input=${set('description')}></textarea></sw-field>
            <sw-field label=${ti('place')}><input maxlength="200" .value=${t.place_text} @input=${set('place_text')}></sw-field>
          </div>`}
      <sw-button slot="footer" @click=${() => (this.ticketOpen = false)}>${ti('cancel')}</sw-button>
      <sw-button slot="footer" variant="primary" data-create ?disabled=${this.busy || !deps?.length || !t.title.trim()} @click=${() => this.createTicket()}>${ti('create')}</sw-button>
    </sw-dialog>`;
  }

  private storageLine() {
    const s = this.storage;
    if (!s || (s.level === 'ok' && !s.refused_7d && !this.storageNote)) return nothing;
    const text = ti(s.level === 'full' ? 'storageFull' : s.level === 'near' ? 'storageNear' : 'storageOk', { used: size(s.used), cap: size(s.cap) });
    return html`<div class="storage" role="status" data-storage=${s.level}>
      ${s.level !== 'ok' || s.refused_7d ? html`<span class="dot" aria-hidden="true"></span>` : nothing}
      <span>${text}${s.refused_7d ? html` · <span data-storage-refused>${ti('storageRefused', { n: s.refused_7d })}</span>` : nothing}</span>
      ${this.storageNote ? html`<span data-storage-note>${this.storageNote}</span>` : nothing}
      <span class="grow"></span>
      ${s.can_purge ? html`<sw-button size="sm" data-purge-open @click=${() => { this.purgeDays = PURGE_DEFAULT; this.purgeOpen = true; }}>${ti('purgeAction')}</sw-button>`
        : html`<span data-purge-ask>${ti('purgeAsk')}</span>`}
    </div>`;
  }

  private purgeDialog() {
    const s = this.storage;
    if (!this.purgeOpen || !s) return nothing;
    const pick = s.purgeable.find((x) => x.days === this.purgeDays);
    return html`<sw-dialog open heading=${ti('purgeTitle')} subheading=${ti('purgeHint')} @close=${() => (this.purgeOpen = false)} data-purge-dialog>
      <div class="form">
        <sw-segmented size="sm" label=${ti('purgeClosed')} value=${String(this.purgeDays)} data-purge-days
          .options=${s.purgeable.map((x) => ({ value: String(x.days), label: ti('purgeDays', { n: x.days }), attrs: { 'data-days': String(x.days) } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => (this.purgeDays = Number(e.detail.value))}></sw-segmented>
        <p class="note" data-purge-count>${pick?.photos ? ti('purgeWill', { n: pick.photos, size: size(pick.bytes) }) : ti('purgeNone')}</p>
      </div>
      <sw-button slot="footer" @click=${() => (this.purgeOpen = false)}>${ti('cancel')}</sw-button>
      <sw-button slot="footer" variant="danger" data-purge ?disabled=${this.busy || !pick?.photos} @click=${() => void this.purge()}>${ti('purgeConfirm')}</sw-button>
    </sw-dialog>`;
  }

  private cannedDialog() {
    if (!this.cannedOpen) return nothing;
    const c = this.cannedDraft;
    return html`<sw-dialog open heading=${ti('cannedManage')} @close=${() => { this.cannedOpen = false; this.editCanned(null); }} data-canned-dialog>
      ${this.canned.length ? html`<ul class="canned">${this.canned.slice(0, 8).map((r) => html`<li data-canned-reply=${r.id}><span title=${r.body}>${r.title}</span>
        <sw-button size="sm" variant="ghost" data-canned-edit=${r.id} ?disabled=${this.cannedEdit?.id === r.id} @click=${() => this.editCanned(r)}>${ti('cannedEdit')}</sw-button>
        <sw-button size="sm" variant="ghost" @click=${() => void this.removeCanned(r)}>${ti('cannedDelete')}</sw-button></li>`)}</ul>` : html`<p class="hint">${ti('cannedEmpty')}</p>`}
      <div class="form">
        <sw-field label=${ti('cannedTitle')}><input maxlength="60" .value=${c.title} @input=${(e: Event) => (this.cannedDraft = { ...c, title: (e.target as HTMLInputElement).value })}></sw-field>
        <sw-field label=${ti('cannedBody')}><textarea maxlength="1000" .value=${c.body} @input=${(e: Event) => (this.cannedDraft = { ...c, body: (e.target as HTMLTextAreaElement).value })}></textarea></sw-field>
      </div>
      ${this.cannedEdit ? html`<sw-button slot="footer" data-canned-edit-cancel @click=${() => this.editCanned(null)}>${ti('cannedEditCancel')}</sw-button>`
        : html`<sw-button slot="footer" @click=${() => (this.cannedOpen = false)}>${ti('close')}</sw-button>`}
      <sw-button slot="footer" variant="primary" data-canned-save ?disabled=${!c.title.trim() || !c.body.trim()} @click=${() => void this.addCanned()}>${this.cannedEdit ? ti('cannedSave') : ti('cannedAdd')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    if (this.forbidden) return html`<sw-state-panel icon="lock" state="empty" forbidden heading=${ti('forbidden')}></sw-state-panel>`;
    if (this.error && !this.page) return html`<sw-state-panel state="error" heading=${ti('loadError')} hint=${this.error} actionLabel=${ti('retry')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.page) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const c = this.page.counts;
    const total = this.filter === 'active' ? c.new + c.open + c.answered : this.filter === 'new' ? c.new : c.closed;
    const pages = Math.max(1, Math.ceil(total / PAGE));
    const top = html`<div class="top">
      <sw-segmented size="sm" label=${ti('filter')} value=${this.filter} data-inbox-filter
        .options=${FILTERS.map((f) => ({ value: f, label: f === 'new' && c.new ? `${ti('f.new')} (${c.new})` : ti(`f.${f}`), attrs: { 'data-filter': f } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => this.setFilter(String(e.detail.value) as InquiryStateFilter)}></sw-segmented>
      <span class="grow"></span>
      ${this.canEdit ? html`<sw-button size="sm" data-canned-manage @click=${() => (this.cannedOpen = true)}>${ti('cannedManage')}</sw-button>` : nothing}
    </div>`;
    const list = this.page.inquiries;
    return html`${top}${this.storageLine()}<div class="cols ${this.openId ? 'reading' : ''}">
      <section class="panel list" data-inbox-list>
        ${list.length ? html`<ul>${list.map((q) => this.row(q))}</ul>
          <sw-pager .page=${this.pageNo} .pages=${Math.max(pages, this.page.next ? this.pageNo + 1 : this.pageNo)} @page-change=${(e: CustomEvent<{ page: number }>) => this.turn(e.detail.page)}></sw-pager>`
          : html`<sw-state-panel icon="inbox" state="empty" compact heading=${ti('empty')} hint=${ti('emptyHint')} data-inbox-state="empty"></sw-state-panel>`}
      </section>
      <section class="panel reader" data-inbox-reader>${this.reader()}</section>
    </div>${this.ticketDialog()}${this.cannedDialog()}${this.purgeDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-inbox': TenantsInbox;
  }
}
