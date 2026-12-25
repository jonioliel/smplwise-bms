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
import { tenantsWord } from '../i18n/tenants';
import { tr } from '../i18n/msg/tenants-privacy';
import { uiLocale } from '../i18n/locale';
import {
  declineRequest, fulfilRequest, privacyRequests, retentionView, saveCopy,
  type DeclineReason, type PrivacyFilter, type TenantPrivacyRequest, type TenantRetention,
} from './privacy-api';
import { TENANTS_SETTINGS_HREF, tenantsKind } from './shell';
import { residentCardHref } from '../customer-card/routes';
import { tenantsSummary } from '../api/tenants';
import type { TenantsBuilding } from '../api/generated/wire-tenants';
import { behalfBuildings, behalfSource } from './privacy-behalf-logic';
import './privacy-behalf';
import type { BehalfRecorded } from './privacy-behalf';
import { unitName } from '../i18n/unit-name';

/** Rows of the list on one page (control screens never scroll: the list pages; an open row is three lines, so five fit a tablet). */
const PAGE = 5;
const REASONS: readonly DeclineReason[] = ['not_verified', 'records_kept', 'duplicate', 'other'];
const reasonText = (r: string | null): string => r === 'not_verified' ? tr('לא ניתן לאמת את המבקש') : r === 'records_kept' ? tr('יש רישומים שחובה לשמור')
  : r === 'duplicate' ? tr('בקשה כפולה') : tr('סיבה אחרת');
const stateText = (s: TenantPrivacyRequest['state']): string => s === 'open' ? tr('פתוחה') : s === 'ready' ? tr('מוכנה') : s === 'done' ? tr('בוצעה')
  : s === 'declined' ? tr('נדחתה') : tr('בוטלה');

/** TENANTS-PRIVACY-ON-BEHALF (owner M1): how the resident was told of a request recorded on their behalf ('' for a request from the app).
 * Round 3 (re-review L1, L2, M2): the page notice is posted on the resident's page (not read); a WhatsApp notice is queued until its
 * sending is confirmed, or held by the one-a-day limit. */
const noticeText = (n: TenantPrivacyRequest['notice'], resident: string, former = false): string => {
  if (n === 'none' && former) return tr('לא נשלחה הודעה: אין דף ל{former}', { former: resident }); // TENANTS-FORMER-RESIDENT-UI-2730
  if (n === 'none') return tr('לא נשלחה הודעה: אין ל{resident} ערוץ', { resident });
  if (n === 'off') return tr('ההודעה ל{resident} כבויה בהגדרות', { resident });
  const wa = n.replace(/^page_?/, '');
  return [n.startsWith('page') ? tr('פורסמה ל{resident} בדף שלו', { resident }) : '',
    wa === 'whatsapp_queued' ? tr('הודעת וואטסאפ בתור, טרם אושרה') : wa === 'whatsapp_sent' ? tr('נשלחה הודעה ל{resident} בוואטסאפ', { resident })
      : wa === 'whatsapp_failed' ? tr('הודעת הוואטסאפ לא נשלחה') : wa === 'whatsapp_limited' ? tr('וואטסאפ לא נשלח: כבר נשלחה הודעה ב־24 השעות האחרונות') : '',
  ].filter(Boolean).join(' · ');
};

/** TENANTS-PRIVACY-PHONE-SWAP-2730 (review fix 1, 19.12): whether the card's PREVIOUS number was told of the number change that opened
 * the watch week - told by WhatsApp, a notice on its way, or nobody told it. */
const numberNoticeText = (n: NonNullable<TenantPrivacyRequest['number_notice']>): string =>
  n === 'sent' ? tr('המספר הקודם קיבל הודעה בוואטסאפ על השינוי') : n === 'pending' ? tr('ההודעה למספר הקודם בדרך, טרם אושרה')
    : tr('המספר הקודם לא קיבל הודעה על השינוי');

const day = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'numeric', year: 'numeric' });
};

/**
 * TENANTS-PRIVACY-2690: the privacy tab of Tenant Relations (design docs/changes/CR-TENANTS-2690.md sections 5.7-5.9). The requests of
 * the residents of the buildings this user manages - a copy of everything kept about them, or erasure - asked in the residents' app
 * or recorded by the management: "prepare the copy" makes it ready for the resident's app (and downloadable here, logged), "erase"
 * carries an erasure out after a typed confirmation, "decline" closes a request with a reason. A request this user recorded in the
 * management is carried out by another manager (`second_needed`: the row says so instead of offering the action). Beside it, the retention periods the
 * hourly pass applies and how many rows are due now (the periods are changed in the module's settings). Two columns on a wide screen;
 * on a phone the list, and the retention as its own view. Nothing scrolls inside the tab: the list pages.
 * TENANTS-PRIVACY-ON-BEHALF: "a request on behalf of a resident" (privacy-behalf.ts) records one for a resident without the app or who
 * asked for help - offered where this user manages a building; a row the management recorded names who recorded it.
 */
@customElement('tenants-privacy')
export class TenantsPrivacy extends LitElement {
  @state() private filter: PrivacyFilter = 'open';
  @state() private list: TenantPrivacyRequest[] | null = null;
  @state() private pageNo = 1;
  @state() private retention: TenantRetention | null = null;
  @state() private error = '';
  @state() private forbidden = false;
  @state() private note = '';
  /** After an erasure: the customers that still have a detail the system does not know whose it is. */
  @state() private leftOver: readonly string[] = [];
  @state() private busy = '';
  @state() private erasing: TenantPrivacyRequest | null = null;
  @state() private typed = '';
  @state() private declining: TenantPrivacyRequest | null = null;
  @state() private reason: DeclineReason = 'not_verified';
  @state() private narrowView: 'requests' | 'retention' = 'requests';
  /** TENANTS-PRIVACY-ON-BEHALF: the buildings this user manages (a request on a resident's behalf is offered only then). */
  @state() private managed: TenantsBuilding[] = [];
  @state() private behalfOpen = false;
  private seq = 0;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .top .grow { flex: 1 1 auto; }
    .cols { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--sw-gap-lg); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-2); font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    li.row { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; flex-wrap: wrap; }
    .line b { flex: 1 1 auto; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 6rem; }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs, 0.75rem); white-space: nowrap; border: thin solid var(--sw-border); color: var(--sw-text-2); }
    .tag[data-kind='erase'] { border-color: var(--sw-danger, var(--sw-warning)); color: var(--sw-danger-text, var(--sw-warning-text)); }
    .tag[data-state='open'] { border-color: var(--sw-accent); color: var(--sw-accent); }
    .tag[data-state='ready'] { border-color: var(--sw-success, var(--sw-accent)); color: var(--sw-success-text, var(--sw-accent)); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0 0 var(--sw-s-2); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    dl { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1) var(--sw-s-3); margin: var(--sw-s-2) 0; }
    dt { color: var(--sw-text-2); }
    dd { margin: 0; color: var(--sw-heading); text-align: end; white-space: nowrap; }
    dd small { display: block; color: var(--sw-text-3); font-size: var(--sw-fs-xs, 0.75rem); }
    a.settings { color: var(--sw-accent); font-size: var(--sw-fs-sm); }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text); overflow-wrap: anywhere; }
    input, select { font: inherit; }
    .switch { display: none; }
    @media (max-width: 63.9375em) {
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols[data-view='requests'] .retention { display: none; }
      .cols[data-view='retention'] .requests { display: none; }
      .switch { display: inline-flex; }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
    void this.loadRetention();
    void this.loadBuildings();
  }

  private async loadBuildings() {
    try {
      this.managed = behalfBuildings((await tenantsSummary()).buildings);
    } catch {
      this.managed = []; // the on-behalf button waits for the buildings; the list itself does not
    }
  }

  private recorded(e: CustomEvent<BehalfRecorded>) {
    const { outcome, name } = e.detail;
    this.behalfOpen = false;
    this.note = outcome === 'recorded' ? tr('הבקשה נרשמה בשם {name}. מנהל נוסף או מנהל המערכת יטפל בה.', { name })
      : outcome === 'open_app' ? tr('ל{name} כבר יש בקשה פתוחה כזו מהאפליקציה. לא נרשמה בקשה נוספת.', { name })
        : tr('ל{name} כבר יש בקשה פתוחה כזו שנרשמה בהנהלה. לא נרשמה בקשה נוספת.', { name });
    this.pageNo = 1;
    void this.load();
  }

  private source(r: TenantPrivacyRequest): string {
    const s = behalfSource(r);
    if (s.by === 'app') return tr('מהאפליקציה');
    const resident = tenantsWord('resident', tenantsKind()).toLowerCase(); // inside an English sentence (Hebrew has no case)
    return s.name ? tr('הוגשה בשם ה{resident} על ידי {name}', { resident, name: s.name }) : tr('הוגשה בשם ה{resident} על ידי ההנהלה', { resident });
  }

  private async load() {
    const mine = ++this.seq;
    this.error = '';
    try {
      const r = await privacyRequests(this.filter);
      if (mine !== this.seq) return;
      this.list = r.requests;
      const pages = Math.max(1, Math.ceil(r.requests.length / PAGE));
      if (this.pageNo > pages) this.pageNo = pages;
    } catch (err) {
      if (mine !== this.seq) return;
      if (err instanceof ApiError && err.status === 403) this.forbidden = true;
      else this.error = describeError(err) || tr('לא ניתן לטעון את בקשות הפרטיות');
    }
  }

  private async loadRetention() {
    try {
      this.retention = await retentionView();
    } catch {
      this.retention = null; // a help beside the list, never a blocker
    }
  }

  private setFilter(f: PrivacyFilter) {
    this.filter = f;
    this.pageNo = 1;
    this.list = null;
    void this.load();
  }

  private async act(r: TenantPrivacyRequest, run: () => Promise<unknown>, done: string) {
    this.busy = r.id;
    this.note = '';
    this.leftOver = [];
    try {
      await run();
      this.note = done;
      await this.load();
      void this.loadRetention();
    } catch (err) {
      this.note = describeError(err);
      if (err instanceof ApiError && err.status === 409) await this.load();
    } finally {
      this.busy = '';
    }
  }

  private prepare(r: TenantPrivacyRequest) {
    void this.act(r, () => fulfilRequest(r.id, r.revision), tr('העותק מוכן ומופיע באפליקציה. אפשר גם להוריד אותו כאן.'));
  }

  private download(r: TenantPrivacyRequest) {
    void this.act(r, () => saveCopy(r.id), tr('העותק הורד ונרשם ביומן.'));
  }

  private erase() {
    const r = this.erasing;
    if (!r || this.typed !== 'ERASE') return;
    this.erasing = null;
    void this.act(r, async () => (this.leftOver = (await fulfilRequest(r.id, r.revision, 'ERASE')).left_over ?? []), tr('הפרטים נמחקו. רישומי הבניין נשארו בלי פרטים מזהים.'));
  }

  private decline() {
    const r = this.declining;
    if (!r) return;
    this.declining = null;
    void this.act(r, () => declineRequest(r.id, r.revision, this.reason), tr('הבקשה נדחתה.'));
  }

  private who(r: TenantPrivacyRequest): string {
    return r.card.name || tenantsWord('formerResident', tenantsKind());
  }

  private row(r: TenantPrivacyRequest) {
    const off = !!this.busy;
    const resident = tenantsWord('resident', tenantsKind()).toLowerCase();
    return html`<li class="row" data-request=${r.id} data-kind=${r.kind} data-state=${r.state}>
      <div class="line">
        <b>${this.who(r)}</b>
        ${r.card.removed ? html`<span class="tag" data-former>${r.card.purged ? tr('הפרטים נמחקו') : tenantsWord('formerResident', tenantsKind())}</span>` : nothing}
        <span class="tag" data-kind=${r.kind}>${r.kind === 'copy' ? tr('עותק של המידע') : tr('מחיקה')}</span>
        <span class="tag" data-state=${r.state}>${stateText(r.state)}</span>
      </div>
      <div class="meta">
        <span>${r.building}${r.card.unit ? ` · ${unitName(r.card)}` : ''}</span>
        <span data-source=${r.via}>${this.source(r)}</span>
        <span>${tr('התקבלה {date}', { date: day(r.created_at) })}</span>
        ${r.state === 'ready' && r.ready_until ? html`<span>${tr('אפשר לצפות עד {date}', { date: day(r.ready_until) })}</span>` : nothing}
        ${r.state === 'declined' && r.reason ? html`<span>${reasonText(r.reason)}</span>` : nothing}
        ${r.withdrawn_why === 'not_requested' ? html`<span data-withdrawn="not_requested">${tr('ה{resident} ביטל: לא ביקש', { resident })}</span>` : nothing}
        ${r.via === 'management' && r.notice ? html`<span data-notice=${r.notice}>${noticeText(r.notice, r.card.removed ? tenantsWord('formerResident', tenantsKind()).toLowerCase() : resident, r.card.removed)}</span>` : nothing}
        ${r.number_changed_at ? html`<span data-number-watch>${tr('המספר בכרטיס שונה בידי ההנהלה ב־{date}', { date: day(r.number_changed_at) })}</span>` : nothing}
        ${r.number_notice ? html`<span data-number-notice=${r.number_notice}>${numberNoticeText(r.number_notice)}</span>` : nothing}
        ${r.kind === 'copy' && r.copy_from ? html`<span data-copy-from>${tr('העותק יכלול רק מה שנרשם מאז שינוי המספר ב־{date}, אלא אם מנהל אחר יאשר שזה אותו {resident}', { date: day(r.copy_from), resident })}</span>` : nothing}
      </div>
      ${r.state === 'open' || r.state === 'ready' ? html`<div class="actions">
        ${r.on_hold ? html`<span class="hint" data-hold>${r.number_changed_at ? tr('ממתינה עד {date}: שבוע השגחה אחרי שינוי המספר', { date: day(r.hold_until) })
          : tr('ממתינה עד {date}, כדי שה{resident} יוכל לבטל', { date: day(r.hold_until), resident })}</span>` : nothing}
        ${r.second_needed ? html`<span class="hint" data-second=${r.second_why ?? 'recorded'}>${r.second_why === 'number_changed'
          ? tr('מנהל אחר או מנהל המערכת יבצע אותה: את המספר בכרטיס שינית לאחרונה')
          : tr('ממתינה לאישור של מנהל נוסף או של מנהל המערכת: מי שרשם את הבקשה לא מבצע אותה')}</span>` : nothing}
        ${r.kind === 'copy' && r.state === 'open' && !r.second_needed && !r.on_hold ? html`<sw-button size="sm" variant="primary" data-prepare ?disabled=${off} @click=${() => this.prepare(r)}>${tr('להכין עותק')}</sw-button>` : nothing}
        ${r.kind === 'copy' && r.state === 'ready' ? html`<sw-button size="sm" data-download ?disabled=${off} @click=${() => this.download(r)}>${tr('להוריד את העותק')}</sw-button>` : nothing}
        ${r.kind === 'erase' && r.state === 'open' && !r.second_needed && !r.on_hold ? html`<sw-button size="sm" variant="danger" data-erase ?disabled=${off} @click=${() => { this.typed = ''; this.erasing = r; }}>${tr('למחוק')}</sw-button>` : nothing}
        ${r.state === 'open' ? html`<sw-button size="sm" variant="ghost" data-decline ?disabled=${off} @click=${() => { this.reason = 'not_verified'; this.declining = r; }}>${tr('לדחות')}</sw-button>` : nothing}
      </div>` : nothing}
    </li>`;
  }

  private retentionPanel() {
    const t = this.retention;
    if (!t) return html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    const v = t.values;
    const d = t.due;
    const o = t.opt_out;
    const months = (n: number) => tr('{n} חודשים', { n });
    const line = (label: string, value: string, due: number, key: string) => html`<dt>${label}</dt><dd data-retention=${key}>${value}
      ${due ? html`<small>${tr('למחיקה עכשיו: {n}', { n: due })}</small>` : nothing}</dd>`;
    return html`<h2>${tr('שמירת מידע')}</h2>
      <p class="hint">${tr('המערכת מוחקת מידע ישן פעם בשעה, לפי משכי השמירה. אפשר לשנות אותם בהגדרות המודול.')}</p>
      <dl>
        ${line(tr('הודעות'), months(v.messages_months), d.messages, 'messages')}
        ${line(tr('פניות סגורות'), months(v.inquiries_months), d.inquiries, 'inquiries')}
        ${line(tr('תשלומים סגורים'), months(v.payments_months), d.payments, 'payments')}
        ${line(tr('יומן פעולות'), months(v.activity_months), d.activity, 'activity')}
        ${line(tr('שליחות קישור'), months(v.link_sends_months), d.link_sends, 'link_sends')}
        ${line(tenantsWord('formerResidents', tenantsKind()), tr('{n} ימים אחרי העזיבה', { n: v.former_resident_days }), d.former_residents, 'former')}
      </dl>
      <p class="hint">${tr('חשיפות וייצוא: {n} חודשים', { n: v.activity_sensitive_months })}</p>
      ${o.received || o.dropped ? html`<p class="hint" data-opt-out>${tr('מילת ההסרה מאז ההפעלה: התקבלו {r}, הוחלו {a}, לא טופלו {x}', { r: o.received + o.dropped, a: o.applied, x: o.failed + o.dropped })}</p>` : nothing}
      <a class="settings" href=${TENANTS_SETTINGS_HREF}>${tr('להגדרות')}</a>`;
  }

  private eraseDialog() {
    const r = this.erasing;
    if (!r) return nothing;
    const resident = tenantsWord('resident', tenantsKind());
    return html`<sw-dialog open heading=${tr('מחיקת פרטי {resident}', { resident })} @close=${() => (this.erasing = null)} data-erase-dialog>
      <div class="form">
        <p>${tr('המחיקה מסירה את השם, הטלפון, ההערה, הפניות, ההודעות ודיווחי התשלום של {name}, ומנתקת את הטלפונים שלו. נשארים: שורות התשלום של היחידה עם הערות הגזבר, קריאות שירות שנפתחו מפנייה בנוסח שכתב הצוות, ויומן הפעולות בלי ערכים. גיבויים מלפני המחיקה שומרים את הפרטים עד שיוחלפו, ושחזור מהם מוחק אותם שוב. אי אפשר לבטל את המחיקה.', { name: this.who(r) })}</p>
        <p data-erase-bills>${tr('אם יש לו כרטיס לקוח בחשבונות החשמל או המים, השם והפרטים נשארים בו ובחשבונות שהופקו.')}</p>
        <sw-field label=${tr('כדי לאשר, הקלידו ERASE')}><input data-erase-confirm dir="ltr" autocomplete="off" .value=${this.typed}
          @input=${(e: Event) => (this.typed = (e.target as HTMLInputElement).value.trim())}></sw-field>
      </div>
      <sw-button slot="footer" @click=${() => (this.erasing = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="danger" data-erase-run ?disabled=${this.typed !== 'ERASE'} @click=${() => this.erase()}>${tr('למחוק לצמיתות')}</sw-button>
    </sw-dialog>`;
  }

  private declineDialog() {
    if (!this.declining) return nothing;
    return html`<sw-dialog open heading=${tr('דחיית הבקשה')} @close=${() => (this.declining = null)} data-decline-dialog>
      <div class="form">
        <sw-field label=${tr('סיבה')}><select data-decline-reason .value=${this.reason}
          @change=${(e: Event) => (this.reason = (e.target as HTMLSelectElement).value as DeclineReason)}>
          ${REASONS.map((x) => html`<option value=${x} ?selected=${x === this.reason}>${reasonText(x)}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" @click=${() => (this.declining = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-decline-run @click=${() => this.decline()}>${tr('לדחות')}</sw-button>
    </sw-dialog>`;
  }

  render() {
    if (this.forbidden) return html`<sw-state-panel icon="lock" state="empty" forbidden heading=${tr('אין לך הרשאה לנהל בקשות פרטיות')}></sw-state-panel>`;
    if (this.error && !this.list) return html`<sw-state-panel state="error" heading=${tr('לא ניתן לטעון את בקשות הפרטיות')} hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    if (!this.list) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const pages = Math.max(1, Math.ceil(this.list.length / PAGE));
    const shown = this.list.slice((this.pageNo - 1) * PAGE, this.pageNo * PAGE);
    const residents = tenantsWord('residents', tenantsKind());
    const top = html`<div class="top">
      <sw-segmented size="sm" label=${tr('סינון')} value=${this.filter} data-privacy-filter
        .options=${[{ value: 'open', label: tr('פתוחות'), attrs: { 'data-filter': 'open' } }, { value: 'all', label: tr('הכול'), attrs: { 'data-filter': 'all' } }]}
        @change=${(e: CustomEvent<SegmentedChange>) => this.setFilter(String(e.detail.value) as PrivacyFilter)}></sw-segmented>
      <span class="grow"></span>
      ${this.managed.length ? html`<sw-button size="sm" icon="plus" data-behalf-open ?disabled=${!!this.busy}
        @click=${() => { this.note = ''; this.behalfOpen = true; }}>${tr('בקשה בשם {resident}', { resident: tenantsWord('resident', tenantsKind()).toLowerCase() })}</sw-button>` : nothing}
      <sw-button class="switch" size="sm" variant="ghost" data-privacy-view
        @click=${() => (this.narrowView = this.narrowView === 'requests' ? 'retention' : 'requests')}>${this.narrowView === 'requests' ? tr('שמירת מידע') : tr('בקשות פרטיות')}</sw-button>
    </div>`;
    return html`${top}${this.note ? html`<p class="note" role="status" data-privacy-note>${this.note}</p>` : nothing}
      ${this.leftOver.length ? html`<p class="note" role="status" data-left-over>${tr('נשארו פרטים שהמערכת לא יודעת אם הם של מי שנמחק')}
        ${this.leftOver.map((id) => html`<a class="settings" href=${residentCardHref(id)}>${tr('לכרטיס הלקוח')}</a> `)}</p>` : nothing}
      <div class="cols" data-view=${this.narrowView}>
        <section class="panel requests" data-privacy-list>
          <h2>${tr('בקשות פרטיות')}</h2>
          ${shown.length ? html`<ul>${shown.map((r) => this.row(r))}</ul>
            ${pages > 1 ? html`<sw-pager .page=${this.pageNo} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.pageNo = e.detail.page)}></sw-pager>` : nothing}`
            : html`<sw-state-panel icon="shield" state="empty" compact heading=${this.filter === 'open' ? tr('אין בקשות פתוחות') : tr('אין בקשות')}
              hint=${tr('בקשות של {residents} לעותק של המידע עליהם או למחיקתו יופיעו כאן.', { residents })} data-privacy-state="empty"></sw-state-panel>`}
        </section>
        <section class="panel retention" data-privacy-retention>${this.retentionPanel()}</section>
      </div>${this.eraseDialog()}${this.declineDialog()}
      ${this.behalfOpen ? html`<tenants-privacy-behalf .buildings=${this.managed} @close=${() => (this.behalfOpen = false)}
        @recorded=${(e: CustomEvent<BehalfRecorded>) => this.recorded(e)}></tenants-privacy-behalf>` : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-privacy': TenantsPrivacy;
  }
}
