import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { LiveRefresh } from './live-refresh';
import { repeat } from 'lit/directives/repeat.js';
import { toggled } from '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-button';
import '../components/sw-drawer';
import '../components/sw-state-panel';
import './phone-verify';
import '../access-external/identity-card'; // SHAREDID-293: the access-control identity of a person (renders nothing without the right)
import { settingsStyles } from '../styles/settings';
import { automationsStyles } from '../styles/automations-glass';
import { applyAutomationsGlass } from '../styles/glass';
import { bubbleChrome } from '../styles/bubble-chrome';
import { SkinController } from '../design/skin';
import { bidi } from '../i18n/bidi';
import { ApiError, describeError, problemsOf } from '../api/client';
import { ticketsApi } from '../api/tickets';
import { CONTACT_CHANNELS, CONTACT_LANGS, ticketsS4Api, type Contact, type ContactBody, type ContactChannel, type ContactKind, type ContactLang } from '../api/tickets-s4';
import { canAnywhere, isApi } from '../api/session';
import { deptHandlersApi, type ManagerContactBody, type VendorMatch } from '../api/tickets-dept-handlers';
import { SHARED_BY_DEFAULT, createdLabel, creatableKinds, lookupReady, mayShare, rowActions } from './dept-handlers-model';
import { CURRENCIES, type CostMode } from '../api/tickets-costs';
import { ticketSettingsCss } from './settings-styles';
import { handlersGlass } from './handlers-glass';
import { tIcon } from './icons';
import { seesLoad, type MemberLoad } from './handler-load';
import { ct } from './cost-text';
import { decimalToMinor, minorToInput } from './cost-model';
import { tt, type TicketTextKey } from './text';
import { xt } from '../i18n/access-external';
import { avatarInitials } from '../components/avatar-initials';
import { MARKER_FILTERS, byMarker, carriesMarker, filterKey, markerView, type MarkerFilter } from './vendor-marker';
import { hostBlockStyles } from '../styles/fragments';

/** The languages by their own names (the page and the messages of a contact speak it). */
/** The tile / avatar letters: the one product rule (components/avatar-initials.ts), CR-INITIALS-2443 (review 08:F09, owner O6=a). */
const initials = avatarInitials;
// i18n-keep: the Hebrew language own name
const LANG_NAMES: Record<ContactLang, string> = { he: 'עברית', en: 'English', ar: 'العربية', ru: 'Русский' };
type KindFilter = 'all' | ContactKind;
interface Draft {
  kind: ContactKind; display_name: string; company: string; vendor_id: string; phone: string; email: string; preferred_channel: ContactChannel;
  require_code: boolean; share_history: 'default' | 'on' | 'off'; lang: ContactLang; notes: string; active: boolean; departments: string[];
  cost_claim: CostMode | ''; vat_exempt: boolean; vat_default: 'included' | 'excluded'; labor_rate: string; rate_currency: string;
  /** TKNOTIFOTP: "verify the number with a code" for this row */
  phone_verify: boolean;
  /** VENDMARK-295: permanent vendor / technician (false = temporary) */
  permanent_vendor: boolean;
}

function draftOf(c: Contact | null, kind: ContactKind = 'person'): Draft {
  return {
    kind: c?.kind ?? kind, display_name: c?.display_name ?? '', company: c?.company ?? '', vendor_id: c?.vendor_id ?? '',
    phone: c?.phone_full ? c.phone ?? '' : '', email: c?.phone_full ? c.email ?? '' : '', preferred_channel: c?.preferred_channel ?? 'whatsapp',
    require_code: c?.require_code ?? false, share_history: c?.share_history === null || c?.share_history === undefined ? 'default' : c.share_history ? 'on' : 'off',
    lang: c?.lang ?? 'he', notes: c?.notes ?? '', active: c?.active ?? true, departments: [...(c?.departments ?? [])],
    cost_claim: c?.cost_claim ?? '', vat_exempt: c?.vat_exempt ?? false, vat_default: c?.vat_default ?? 'excluded',
    labor_rate: minorToInput(c?.labor_rate_minor), rate_currency: c?.rate_currency ?? 'ILS',
    phone_verify: c?.phone_verify ?? false,
    permanent_vendor: c?.permanent_vendor ?? false,
  };
}

/**
 * CR-038 slice 4: Settings › the module › "ספקים ואנשי קשר" - the directory of people who are not users (spec 7.2 / 8 / 15.2). A list
 * at the start (search, the kind filter), the chosen row's card beside it (stacked on a narrow screen, like the departments tab).
 * Editing, erasing and exporting need `tickets.configure` (the server's `can_edit`); a department manager reads the rows allowed in
 * the departments they manage, with the full phone only when they may send outside (the server masks it otherwise - `phone_full`).
 * A phone or e-mail change revokes the contact's live links (the server says how many). Events: `notice` {ok | error}.
 * Owner request 2026-10-14: the directory moved out of Settings into the area's "מטפלים וספקים" page, one segment per kind - `kind`
 * locks the list and the new row to one kind (employee / vendor / person); an employee without an account keeps only the fields that
 * matter for him (name, phone, e-mail, channel, language, departments, notes).
 * CR-DEPT-MANAGER-HANDLERS (owner 2026-10-17): a department MANAGER with the capability (the list's `handler_departments`) creates a row
 * (in one of his departments, or - vendors / contacts - shared with every department), attaches / detaches the rows of his departments
 * and edits / erases the rows the server marks `manager_editable`; no notes, cost defaults, number verification, export or department
 * list for him. The server's dept-handlers routes decide every write.
 * Owner answers 2026-10-17 (DEPTMGR2): a manager's new vendor / contact is his department's only unless he turns "available to every
 * department" on; a new vendor starts with "already listed?" - the EXACT number finds the existing vendor (masked) to attach instead of
 * a duplicate; every card and the read-only card show the creating department (its name only where the server gives it).
 */
@customElement('tickets-contacts')
export class TicketsContacts extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  /** one kind only (the handlers page's segments); '' = every kind with the kind filter (the old settings tab) */
  @property() kind: ContactKind | '' = '';
  /** TKUI6: the page's department chip ('' = all) and search text (the page's own box; the old in-card search is gone) */
  @property() dept = '';
  @property() query = '';
  /** a section head (title, count, sub line); the page's "+" opens the new row of a vendor / person list, an employee list carries its own */
  @property({ type: Boolean }) head = false;
  @property({ type: Boolean }) newbtn = false;
  /** the load by assignee key (`contact:<id>` for an employee without an account), from the board - department managers only */
  @property({ attribute: false }) loads: Map<string, MemberLoad> | null = null;
  /** HANDLERLOAD: the period label of the "handled" number; null = the count is not available -> no fourth number */
  @property({ attribute: false }) handledLabel: string | null = null;
  /** the departments the viewer manages (the load of an employee is shown only to a manager of one of the employee's departments) */
  @property({ attribute: false }) managed: readonly string[] = [];
  @state() private rows: Contact[] | null = null;
  /** the vendors a person may work for, when the list itself is locked to persons */
  @state() private vendorRows: Contact[] = [];
  @state() private canEdit = false;
  /** TICKPERM-295: may edit handlers' rows (employees without an account); false for a directory-only holder (an older server: true) */
  @state() private canEditStaff = true;
  @state() private filter: KindFilter = 'all';
  /** VENDMARK-295: the permanent / temporary filter of the list (client side: the rows are already here) */
  @state() private marker: MarkerFilter = 'all';
  @state() private selected = '';
  @state() private creating = false;
  @state() private draft: Draft | null = null;
  @state() private departments: { id: string; name: string }[] = [];
  @state() private busy = false;
  @state() private erasing = false;
  @state() private eraseHistory = false;
  @state() private problem = '';
  @state() private liveLinks = 0;
  @state() private full: Contact | null = null;
  @state() private denied = false;
  /** CR-DEPT-MANAGER-HANDLERS: the departments in which the caller manages handlers without tickets.configure */
  @state() private mine: string[] = [];
  @state() private mgrDept = '';
  @state() private mgrShared = SHARED_BY_DEFAULT;
  /** owner 2026-10-17: the exact-phone lookup of an existing vendor (a manager's new vendor) */
  @state() private lkPhone = '';
  @state() private lkMatches: VendorMatch[] | null = null;
  private searchTimer = 0;
  private loadedKind: ContactKind | '' = '';

  static styles = [bubbleChrome, ...automationsStyles, settingsStyles, ticketSettingsCss, handlersGlass, css`
    ${hostBlockStyles}
    .sec {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .drawer-body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 14px;
    }
    .drawer-body .foot {
      margin-block-start: 6px;
    }
    .hcard .fchips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      min-inline-size: 0;
    }
    .form {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 12px;
      inline-size: 100%;
    }
    .form .wide {
      grid-column: 1 / -1;
    }
    /* the four cost-claim choices (slice 9b) wrap on a 320 px phone instead of leaving the card (2.5.0 gate): sw-segmented's track wraps */
    .form .fld > sw-segmented {
      align-self: flex-start;
    }
    .fld .in,
    .fld select.in {
      inline-size: 100%;
    }
    .fld > span {
      font-weight: var(--sw-fw-medium);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .ro {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 6px 14px;
      font-size: var(--sw-fs-sm);
    }
    .ro dt {
      color: var(--sw-text-3);
    }
    .ro dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .danger {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft);
      font-size: var(--sw-fs-sm);
    }
    .form .in,
    .form select.in,
    .form textarea.in {
      min-block-size: 44px;
      border-radius: var(--dv-radius-control);
      border-color: var(--dv-border);
      background: var(--dv-surface-2);
    }
    .form textarea.in {
      border-radius: var(--dv-radius-sm);
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 36px;
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    [data-vendor-lookup] .chipsrow .in {
      flex: 1 1 12em;
      inline-size: auto;
      min-inline-size: 0;
    }
  `, bubbleChrome];

  /** 2.5.5: the list is re-read quietly while nothing is open (no editor, no create form). */
  private live = new LiveRefresh(() => {
    if (!this.busy && !this.selected && !this.creating && !this.denied) void this.load();
  });

  connectedCallback(): void {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.live.start();
    void this.load();
    void ticketsApi().meta().then((m) => (this.departments = m.departments.map((d) => ({ id: d.id, name: d.name })))).catch(() => undefined);
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.live.stop();
    window.clearTimeout(this.searchTimer);
  }

  protected updated(changed: Map<string, unknown>): void {
    // the same element moved to another kind: a fresh list, nothing open
    if (changed.has('kind') && this.kind !== this.loadedKind && this.isConnected) {
      this.selected = '';
      this.creating = false;
      this.draft = null;
      this.rows = null;
      void this.load();
    } else if (changed.has('query') && changed.get('query') !== undefined && this.isConnected) {
      // the page's search box: a debounced re-read (the server filters by name / phone / company)
      window.clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => void this.load(), 250);
    }
  }

  /** The page's "+ ספק" / "+ איש קשר": the editor with a new row. */
  startNew(): void {
    if (this.canEdit || this.mgr || this.rows === null) this.open(null);
  }

  /** CR-DEPT-MANAGER-HANDLERS: a department manager's mode (not a configurer, the capability in at least one department). */
  private get mgr(): boolean {
    return !this.canEdit && this.mine.length > 0;
  }

  /** The department a manager's write on this row goes through: one of his departments the row is in (a shared row: his first). */
  private deptFor(c: Contact): string {
    return c.departments.find((d) => this.mine.includes(d)) ?? (this.dept && this.mine.includes(this.dept) ? this.dept : this.mine[0]);
  }

  private notice(detail: { ok?: string; error?: string }): void {
    this.dispatchEvent(new CustomEvent('notice', { detail, bubbles: true, composed: true }));
  }

  private async load(): Promise<void> {
    try {
      this.loadedKind = this.kind;
      const kind = this.kind || (this.filter === 'all' ? undefined : this.filter);
      const page = await ticketsS4Api().contacts({ q: this.query, kind });
      this.rows = page.contacts;
      this.canEdit = page.can_edit;
      this.canEditStaff = page.can_edit_staff ?? true;
      this.mine = page.handler_departments ?? [];
      if (this.kind === 'person' && page.can_edit && !this.vendorRows.length) {
        void ticketsS4Api().contacts({ kind: 'vendor' }).then((v) => (this.vendorRows = v.contacts)).catch(() => undefined);
      }
      this.denied = false;
      if (this.selected && !page.contacts.some((c) => c.id === this.selected)) this.selected = '';
    } catch (e) {
      this.rows = [];
      if (e instanceof ApiError && e.status === 403) this.denied = true;
      else this.notice({ error: describeError(e) });
    }
  }

  private open(c: Contact | null): void {
    this.selected = c?.id ?? '';
    this.creating = !c;
    const mgrEdit = this.mgr && (!c || c.manager_editable === true);
    this.draft = this.canEdit || mgrEdit ? draftOf(c, this.kind || 'person') : null;
    if (this.mgr && !c) {
      this.mgrDept = this.dept && this.mine.includes(this.dept) ? this.dept : this.mine[0];
      this.mgrShared = SHARED_BY_DEFAULT && mayShare(this.kind || 'person');
      this.lkPhone = '';
      this.lkMatches = null;
    }
    this.erasing = false;
    this.eraseHistory = false;
    this.problem = '';
    this.liveLinks = 0;
    // how many live links a phone / e-mail change would revoke (the row of the list does not carry it)
    this.full = null;
    if (c && this.canEdit) void this.loadFull(c.id);
  }

  /** the one-row answer (live links; TKNOTIFOTP: the verification facts and the manager-mark token) */
  private async loadFull(id: string): Promise<void> {
    try {
      const full = await ticketsS4Api().contact(id);
      if (this.selected === id) {
        this.liveLinks = full.live_links ?? 0;
        this.full = full;
      }
    } catch {
      /* the editor works without it */
    }
  }

  private set(p: Partial<Draft>): void {
    if (this.draft) this.draft = { ...this.draft, ...p };
    this.problem = '';
  }

  private body(c: Contact | null): ContactBody | null {
    const d = this.draft;
    if (!d) return null;
    const out: ContactBody = {};
    const before = draftOf(c, this.kind || 'person');
    if (!c || d.kind !== before.kind) out.kind = d.kind;
    if (!c || d.display_name.trim() !== before.display_name) out.display_name = d.display_name.trim();
    if (d.company.trim() !== before.company) out.company = d.company.trim();
    if (d.kind === 'person' && d.vendor_id !== before.vendor_id) out.vendor_id = d.vendor_id || null;
    // a masked number is never sent back: only what the editor typed replaces it
    if (d.phone.trim() !== before.phone) out.phone = d.phone.trim() || null;
    if (d.email.trim() !== before.email) out.email = d.email.trim() || null;
    if (d.preferred_channel !== before.preferred_channel) out.preferred_channel = d.preferred_channel;
    if (d.require_code !== before.require_code) out.require_code = d.require_code;
    if (d.phone_verify !== before.phone_verify) out.phone_verify = d.phone_verify;
    if (carriesMarker(d.kind) && d.permanent_vendor !== before.permanent_vendor) out.permanent_vendor = d.permanent_vendor;
    if (d.share_history !== before.share_history) out.share_history = d.share_history === 'default' ? null : d.share_history === 'on';
    if (d.lang !== before.lang) out.lang = d.lang;
    if (d.notes !== before.notes) out.notes = d.notes;
    if (d.active !== before.active) out.active = d.active;
    // slice 9 (11A.1 / 11A.2): the cost defaults; the rate and its currency travel together
    if (d.cost_claim !== before.cost_claim) out.cost_claim = d.cost_claim || null;
    if (d.vat_exempt !== before.vat_exempt) out.vat_exempt = d.vat_exempt;
    if (d.vat_default !== before.vat_default) out.vat_default = d.vat_default;
    if (d.labor_rate.trim() !== before.labor_rate || (d.labor_rate.trim() && d.rate_currency !== before.rate_currency)) {
      out.labor_rate = d.labor_rate.trim() || null;
      out.rate_currency = d.rate_currency;
    }
    if (JSON.stringify([...d.departments].sort()) !== JSON.stringify([...before.departments].sort())) out.departments = d.departments;
    return out;
  }

  /** CR-DEPT-MANAGER-HANDLERS: the fields a manager may send (the server refuses every other one). */
  private mgrBody(c: Contact | null, b: ContactBody): ManagerContactBody {
    const keep = ['display_name', 'company', 'vendor_id', 'phone', 'email', 'preferred_channel', 'require_code', 'share_history', 'lang', 'active'] as const;
    const out: ManagerContactBody = {};
    for (const k of keep) if (k in b) (out as Record<string, unknown>)[k] = (b as Record<string, unknown>)[k];
    if (!c) {
      out.kind = this.draft?.kind ?? (this.kind || 'person');
      if (mayShare(out.kind)) out.shared = this.mgrShared;
    }
    return out;
  }

  private async save(c: Contact | null): Promise<void> {
    const d = this.draft;
    const b = this.body(c);
    if (!d || !b || this.busy) return;
    if (!d.display_name.trim()) {
      this.problem = tt('required');
      return;
    }
    if (c && !Object.keys(b).length) return;
    if (d.labor_rate.trim() && decimalToMinor(d.labor_rate) === null) {
      this.problem = ct('invalid');
      return;
    }
    this.busy = true;
    try {
      const saved = this.mgr
        ? (c ? await deptHandlersApi().patchContact(this.deptFor(c), c.id, { ...this.mgrBody(c, b), revision: c.revision })
          : await deptHandlersApi().createContact(this.mgrDept, this.mgrBody(null, b)))
        : c ? await ticketsS4Api().patchContact(c.id, { ...b, revision: c.revision }) : await ticketsS4Api().createContact(b);
      const before = this.liveLinks;
      const revoked = c && before > 0 && (saved.live_links ?? 0) < before ? before - (saved.live_links ?? 0) : 0;
      this.notice({ ok: revoked ? `${tt('setSaved')} · ${tt('ctLinksRevoked', { n: revoked })}` : tt('setSaved') });
      await this.load();
      this.open(saved);
    } catch (e) {
      const fields = problemsOf(e); // ADR-019 (ADR019-FAMILY45-2520): the shared reader (`details.problems`, the legacy `fields` objects)
      this.problem = fields.length ? `${describeError(e)} (${fields.map((f) => f.field).join(', ')})` : describeError(e);
      if (e instanceof ApiError && e.status === 409) await this.load();
    } finally {
      this.busy = false;
    }
  }

  private async erase(c: Contact): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = this.mgr ? await deptHandlersApi().erase(this.deptFor(c), c.id) : await ticketsS4Api().eraseContact(c.id, this.eraseHistory);
      this.notice({ ok: r.links_revoked ? `${tt('ctErased')} · ${tt('ctLinksRevoked', { n: r.links_revoked })}` : tt('ctErased') });
      this.selected = '';
      this.draft = null;
      await this.load();
    } catch (e) {
      this.notice({ error: describeError(e) });
    } finally {
      this.busy = false;
      this.erasing = false;
    }
  }

  private async exportData(c: Contact): Promise<void> {
    try {
      const data = await ticketsS4Api().exportContact(c.id);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `contact-${c.id.slice(0, 8)}.json`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      this.notice({ error: describeError(e) });
    }
  }

  /** CR-DEPT-MANAGER-HANDLERS: attach / detach a row for one of the manager's departments. */
  private async attachment(c: Contact, deptId: string, attach: boolean): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      if (attach) await deptHandlersApi().attach(deptId, c.id);
      else await deptHandlersApi().detach(deptId, c.id);
      this.notice({ ok: tt('setSaved') });
      await this.load();
    } catch (e) {
      this.notice({ error: describeError(e) });
    } finally {
      this.busy = false;
    }
  }

  /** The manager's attachment section: his departments, attached or not, with the actions the rules leave him. */
  private attachments(c: Contact): TemplateResult {
    const a = rowActions(c, this.mine);
    return html`<div class="fld wide" data-contact-attachments><span>${tt('dmMyDepartments')}</span>
      ${a.shared ? html`<span class="chip" data-contact-shared>${tt('dmShared')}</span>` : html`<span class="chipsrow">${this.mine.map((id) => {
        const on = c.departments.includes(id);
        return html`<span class="chip ${on ? 'info' : ''}" data-attach-dept=${id}>${bidi(this.deptName(id))}
          ${on && a.detach.includes(id) ? html`<button type="button" class="rm" data-contact-detach=${id} ?disabled=${this.busy} @click=${() => void this.attachment(c, id, false)}>${tt('dmDetach')}</button>` : nothing}
          ${!on && a.attach.includes(id) ? html`<button type="button" class="rm" data-contact-attach=${id} ?disabled=${this.busy} @click=${() => void this.attachment(c, id, true)}>${tt('dmAttach')}</button>` : nothing}</span>`;
      })}</span>`}
      ${a.edit ? nothing : html`<span class="hint" data-contact-attachment-only>${tt('dmAttachmentOnly')}</span>`}
    </div>`;
  }

  /** A manager's new row: the department it is created in and, for a vendor / contact, whether every department gets it. */
  private mgrCreateFields(kind: ContactKind): TemplateResult {
    return html`${this.mine.length > 1 ? html`<label class="fld"><span>${tt('dmCreateIn')}</span><select class="in" data-field="mgr_department"
        @change=${(e: Event) => (this.mgrDept = (e.target as HTMLSelectElement).value)}>${this.mine.map((id) => html`<option value=${id} ?selected=${id === this.mgrDept}>${this.deptName(id)}</option>`)}</select></label>` : nothing}
      ${mayShare(kind) ? html`<div class="row wide"><span class="lbl">${tt('dmShared')}<span class="muted">${tt('dmSharedHint')}</span></span>
        <sw-toggle label=${tt('dmShared')} labelHidden .checked=${this.mgrShared} data-field="mgr_shared" @change=${(e: CustomEvent<{ checked: boolean }>) => (this.mgrShared = e.detail.checked)}></sw-toggle></div>` : nothing}`;
  }

  /** Owner 2026-10-17: the exact-phone lookup (the number in the request body; the answer masks it). */
  private async lookup(): Promise<void> {
    if (this.busy || !lookupReady(this.lkPhone)) return;
    this.busy = true;
    try {
      this.lkMatches = (await deptHandlersApi().lookup(this.mgrDept, this.lkPhone.trim())).matches;
    } catch (e) {
      this.lkMatches = null;
      this.notice({ error: describeError(e) });
    } finally {
      this.busy = false;
    }
  }

  private async attachFound(m: VendorMatch): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const saved = await deptHandlersApi().attachByPhone(this.mgrDept, m.id, this.lkPhone.trim());
      this.notice({ ok: tt('setSaved') });
      this.creating = false;
      this.draft = null;
      this.lkMatches = null;
      await this.load();
      this.open(saved);
    } catch (e) {
      this.notice({ error: describeError(e) });
    } finally {
      this.busy = false;
    }
  }

  /** A manager's new vendor: first, "already listed?" - the exact number finds the existing vendor to attach instead of a duplicate. */
  private lookupBlock(): TemplateResult {
    const found = this.lkMatches;
    return html`<div class="fld wide" data-vendor-lookup><span>${tt('dmLookupTitle')}</span>
      <span class="chipsrow"><input class="in tel" type="tel" dir="ltr" inputmode="tel" maxlength="40" autocomplete="off" data-vendor-lookup-phone
        aria-label=${tt('dmLookupTitle')} .value=${this.lkPhone} @input=${(e: Event) => { this.lkPhone = (e.target as HTMLInputElement).value; this.lkMatches = null; }}
        @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.lookup(); }} />
        <sw-button size="sm" data-vendor-lookup-find ?disabled=${this.busy || !lookupReady(this.lkPhone)} @click=${() => void this.lookup()}>${tt('dmLookupFind')}</sw-button></span>
      <span class="hint">${tt('dmLookupHint')}</span>
      ${found === null ? nothing : found.length ? html`<span class="chipsrow" data-vendor-lookup-results>${found.map((m) => html`<span class="chip" data-vendor-match=${m.id}>
          ${bidi(m.display_name)} <span dir="ltr">${m.phone ?? ''}</span>
          ${m.shared ? html`<span class="mut">${tt('dmShared')}</span>` : m.attached ? html`<span class="mut">${tt('dmLookupAttached')}</span>`
            : html`<button type="button" class="rm" data-vendor-match-attach ?disabled=${this.busy} @click=${() => void this.attachFound(m)}>${tt('dmLookupAttach')}</button>`}</span>`)}</span>`
        : html`<span class="hint" role="status" data-vendor-lookup-none>${tt('dmLookupNone')}</span>`}
    </div>`;
  }

  /** The "creating department" line of a row (0111); nothing for a row created in Settings. */
  private createdText(c: Contact): string | null {
    return createdLabel(c.created_department, (id) => this.deptName(id), tt('dmCreatedOther'));
  }

  // ---------------------------------------------------------------- render

  /** The rows the page's department chip leaves: a contact of no department belongs to all of them. */
  private shown(): Contact[] {
    const rows = this.kind === 'employee' ? (this.rows ?? []) : byMarker(this.rows ?? [], this.marker);
    return this.dept ? rows.filter((c) => !c.departments.length || c.departments.includes(this.dept)) : rows;
  }

  private deptName(id: string): string {
    return this.departments.find((d) => d.id === id)?.name ?? id;
  }

  private chIcon(c: ContactChannel): TemplateResult {
    return c === 'whatsapp' ? tIcon('send') : c === 'email' ? tIcon('note') : tIcon('copy');
  }

  /** The preferred channel of a card: three round choices (a quick edit for a holder of tickets.configure, a plain mark otherwise). */
  private channelSel(c: Contact): TemplateResult {
    return html`<span class="chsel" role="radiogroup" aria-label=${tt('u6ChannelPref')} data-contact-channels>${CONTACT_CHANNELS.map((ch) => html`<button type="button" role="radio"
      aria-checked=${String(c.preferred_channel === ch)} aria-label=${tt(`ch_${ch}` as TicketTextKey)} title=${tt(`ch_${ch}` as TicketTextKey)} data-contact-channel=${ch}
      ?disabled=${!this.canEdit || this.busy} @click=${() => void this.quickChannel(c, ch)}>${this.chIcon(ch)}</button>`)}</span>`;
  }

  private async quickChannel(c: Contact, ch: ContactChannel): Promise<void> {
    if (!this.canEdit || this.busy || c.preferred_channel === ch) return;
    this.busy = true;
    try {
      await ticketsS4Api().patchContact(c.id, { preferred_channel: ch, revision: c.revision });
      this.notice({ ok: tt('setSaved') });
      await this.load();
    } catch (e) {
      this.notice({ error: describeError(e) });
      if (e instanceof ApiError && e.status === 409) await this.load();
    } finally {
      this.busy = false;
    }
  }

  private loadOf(c: Contact): MemberLoad | null {
    if (!this.loads || !seesLoad(this.managed, c.departments)) return null;
    return this.loads.get(`contact:${c.id}`) ?? { open: 0, waiting: 0, stuck: 0 };
  }

  /** A vendor or an employee without an account: the handler card of mock-up v5. */
  private card(c: Contact): TemplateResult {
    const employee = c.kind === 'employee';
    const load = employee ? this.loadOf(c) : null;
    const created = this.createdText(c);
    const sub = employee ? [tt('u6NoAccount'), c.phone].filter(Boolean).join(' · ') : [c.phone, LANG_NAMES[c.lang]].filter(Boolean).join(' · ');
    return html`<article class=${`glass hcard ${c.active ? '' : 'off'}`} data-contact-card=${c.id}>
      <header>
        <button type="button" class="main" data-contact-item=${c.id} aria-current=${String(c.id === this.selected)} @click=${() => this.open(c)}>
          <span class=${`tile ${employee ? '' : 'int'}`} aria-hidden="true">${initials(c.display_name)}</span>
          <span class="t"><h3>${bidi(c.display_name)}</h3>
            <span class="role">${bidi(sub || '–')}${employee ? html`<span class="chip xs pur">${tIcon('link')}${tt('u6PersonalLink')}</span>` : nothing}${c.active ? nothing : html`<span class="chip xs">${tt('depInactive')}</span>`}</span></span>
        </button>
      </header>
      ${employee
        ? (load ? html`<div class="stats" data-contact-stats>
            <div><b data-stat="open">${load.open}</b>${tt('u6Open')}</div>
            <div><b class=${load.waiting ? 'warn' : ''} data-stat="waiting">${load.waiting}</b>${tt('u6WaitingHim')}</div>
            <div><b class=${load.stuck ? 'bad' : ''} data-stat="stuck">${load.stuck}</b>${tt('u6Stuck')}</div>
            ${this.handledLabel === null ? nothing : html`<div data-stat-cell="handled"><b data-stat="handled">${load.handled ?? 0}</b>${tt('u6Handled')}<small data-stat-period>${this.handledLabel}</small></div>`}</div>` : nothing)
        : html`<div class="stats" data-contact-stats><div><b data-stat="open">${c.open_tickets}</b>${tt('u6Open')}</div></div>`}
      <footer>
        <span class="fchips">${c.departments.map((id) => html`<span class="chip">${bidi(this.deptName(id))}</span>`)}
          ${created ? html`<span class="chip xs" title=${tt('dmCreatedIn')} data-contact-created>${tt('dmCreatedIn')}: ${bidi(created)}</span>` : nothing}</span>
        ${employee
          ? (c.preferred_channel === 'whatsapp' && c.has_phone ? html`<span class="chip wa">${tIcon('send')}${tt('ch_whatsapp')}</span>` : nothing)
          : html`<span class="push"></span>${this.channelSel(c)}<span class=${`chip ${c.require_code ? 'info' : ''}`} title=${tt('u6CodeTitle')} data-contact-code>${tIcon('lock')}${c.require_code ? tt('u6CodeOn') : tt('u6CodeOff')}</span>${this.markerChip(c)}`}
      </footer>
    </article>`;
  }

  /** A contact (a person): a row with the name, the vendor, the phone, the language and the channel marks. */
  private row(c: Contact): TemplateResult {
    return html`<button type="button" role="listitem" class=${`crow ${c.active ? '' : 'off'}`} aria-current=${String(c.id === this.selected)} data-contact-item=${c.id} @click=${() => this.open(c)}>
      <span class="av" aria-hidden="true">${initials(c.display_name)}</span>
      <span><b>${bidi(c.display_name)}</b><small>${bidi(c.vendor_name ?? c.company ?? '') || ' '}</small>${this.markerChip(c)}</span>
      <span class="ltr hide-p">${c.phone ?? '–'}</span>
      <span class="hide-p mut">${LANG_NAMES[c.lang]}</span>
      <span class="chs" aria-label=${tt(`ch_${c.preferred_channel}` as TicketTextKey)}>${CONTACT_CHANNELS.map((ch) => html`<span class=${c.preferred_channel === ch ? 'on' : ''}>${this.chIcon(ch)}</span>`)}</span>
    </button>`;
  }

  /** VENDMARK-295: the permanent / temporary chip of a vendor or an external person (nothing for an employee or an older server). */
  private markerChip(c: Contact): TemplateResult | typeof nothing {
    const v = carriesMarker(c.kind) ? markerView(c.permanent_vendor) : null;
    return v ? html`<span class=${`chip xs ${v.permanent ? 'info' : ''}`} data-contact-marker=${v.permanent ? 'permanent' : 'temporary'}>${xt(v.key)}</span>` : nothing;
  }

  /** VENDMARK-295: the filter above the vendor / contact list. */
  private markerBar(): TemplateResult | typeof nothing {
    if (this.kind === 'employee' || this.rows === null || !this.rows.length) return nothing;
    return html`<sw-segmented radio label=${xt('vm_kind')} data-contacts-marker-filter value=${this.marker} @change=${(e: CustomEvent<SegmentedChange>) => (this.marker = e.detail.value as typeof this.marker)}
      .options=${MARKER_FILTERS.map((f) => ({ value: f, label: xt(filterKey(f)), attrs: { 'data-marker-filter': f } }))}></sw-segmented>`;
  }

  private listCard(): TemplateResult {
    const rows = this.shown();
    const locked = this.kind;
    const title = locked === 'employee' ? tt('u6SecEmployees') : locked === 'vendor' ? tt('hdSeg_vendors') : tt('hdSeg_contacts');
    const sub = locked === 'employee' ? tt('u6SecEmployeesSub') : locked === 'vendor' ? tt('u6SecVendorsSub') : tt('u6SecContactsSub');
    const filtered = !!this.query.trim() || !!this.dept || this.marker !== 'all';
    let list: TemplateResult;
    if (this.rows === null) list = html`<div class="cgrid" data-contacts-loading aria-busy="true"><div class="glass hcard"><span class="skl" style="block-size:20px;inline-size:55%"></span><span class="skl" style="block-size:44px"></span></div></div>`;
    else if (!rows.length) list = html`<sw-state-panel icon="users" state="empty" heading=${filtered ? tt('ctNone') : locked ? tt(`ctEmpty_${locked}` as TicketTextKey) : tt('ctEmpty')}></sw-state-panel>`;
    else if (locked === 'person') list = html`<div class="glass crows" role="list" data-contacts-list>${repeat(rows, (c) => c.id, (c) => this.row(c))}</div>`;
    else list = html`<div class="cgrid" data-contacts-list>${repeat(rows, (c) => c.id, (c) => this.card(c))}</div>`;
    return html`<div class="sec" data-card="contacts" data-contacts-kind=${locked || 'all'}>
      ${this.head ? html`<div class="sh"><h2>${title}<span class="n" data-contacts-count>${rows.length}</span></h2><small>${sub}</small>
        <span class="grow"></span>
        ${this.newbtn && (this.canEdit || this.mgr) && (locked !== 'employee' || this.canEditStaff || this.mgr) ? html`<button type="button" class="btn sm" data-contact-new ?disabled=${this.busy} @click=${() => this.open(null)}>${tIcon('plus')}${tt(`ctNew_${locked || 'person'}` as TicketTextKey)}</button>` : nothing}</div>` : nothing}
      ${this.markerBar()}
      ${list}
    </div>`;
  }

  private readOnlyBody(c: Contact): TemplateResult {
    const deptNames = c.departments.length ? c.departments.map((id) => this.departments.find((d) => d.id === id)?.name ?? id).join(', ') : tt('ctDepartmentsAll');
    return html`<div class="drawer-body" data-card="contact" data-contact=${c.id}>
      <dl class="ro">
        ${c.company ? html`<dt>${tt('ctCompany')}</dt><dd>${bidi(c.company)}</dd>` : nothing}
        ${c.vendor_name ? html`<dt>${tt('ctVendor')}</dt><dd>${bidi(c.vendor_name)}</dd>` : nothing}
        <dt>${tt('ctPhone')}</dt><dd dir="ltr">${c.phone ?? '–'}${c.phone && !c.phone_full ? html` <span class="tag">${tt('ctMasked')}</span>` : nothing}</dd>
        <dt>${tt('ctLang')}</dt><dd>${LANG_NAMES[c.lang]}</dd>
        <dt>${tt('ctRequireCode')}</dt><dd>${c.require_code ? tt('ctYes') : tt('ctNo')}</dd>
        ${carriesMarker(c.kind) && markerView(c.permanent_vendor) ? html`<dt>${xt('vm_kind')}</dt><dd data-contact-marker-ro>${xt(markerView(c.permanent_vendor)!.key)}</dd>` : nothing}
        <dt>${tt('ctDepartments')}</dt><dd>${deptNames}</dd>
        ${this.createdText(c) ? html`<dt>${tt('dmCreatedIn')}</dt><dd data-contact-created-ro>${bidi(this.createdText(c) ?? '')}</dd>` : nothing}
      </dl>
      ${this.mgr ? this.attachments(c) : nothing}
      ${c.kind === 'person' ? html`<access-identity-card compact data-contact-identity contact-id=${c.id} name=${c.display_name}></access-identity-card>` : nothing}
    </div>`;
  }

  /** FIX-TK5-2573 (review R6MT-06): the name of the person's company when that company says "amounts include VAT" - the server then
   * reads "include" for him whatever his own row says (costs.vat_profile: the person OR the company), so his switch is not offered. */
  private companyIncludesVat(d: Draft): string | null {
    if (d.kind !== 'person' || !d.vendor_id) return null;
    const co = (this.kind === 'person' ? this.vendorRows : this.rows ?? []).find((x) => x.id === d.vendor_id);
    return co?.vat_default === 'included' ? co.display_name : null;
  }

  /** slice 9: the cost-claim defaults of the contact (11A.1 / 11A.2); the hourly rate only for holders of tickets.costs.view (11A.8). */
  private costFields(d: Draft): TemplateResult {
    const rates = !isApi() || canAnywhere('tickets.costs.view');
    const modes: readonly (CostMode | '')[] = ['', 'required', 'optional', 'off'];
    const rateBad = !!d.labor_rate.trim() && decimalToMinor(d.labor_rate) === null;
    return html`<div class="fld wide" data-section="costs"><span>${ct('ctCostSection')}</span>
      <sw-segmented radio label=${ct('ctCostClaim')} data-field="cost_claim" value=${d.cost_claim ?? ''} @change=${(e: CustomEvent<SegmentedChange>) => this.set({ cost_claim: e.detail.value as CostMode | '' })}
        .options=${modes.map((m) => ({ value: m, label: m ? ct(`m_${m}` as 'm_required') : ct('ctCostClaimDefault'), attrs: { 'data-field': `cost_claim:${m || 'default'}` } }))}></sw-segmented></div>
      <div class="row wide"><span class="lbl">${ct('ctVatExempt')}</span>
        <sw-toggle label=${ct('ctVatExempt')} labelHidden .checked=${d.vat_exempt} data-field="vat_exempt" @change=${(e: CustomEvent<{ checked: boolean }>) => this.set({ vat_exempt: e.detail.checked })}></sw-toggle></div>
      ${d.vat_exempt ? nothing : this.companyIncludesVat(d) ? html`<div class="fld wide" data-field="vat_default:company"><span>${ct('ctVatDefault')}</span>
        <small class="mut">${ct('ctVatFromCompany', { name: this.companyIncludesVat(d) ?? '' })}</small></div>` : html`<div class="fld wide"><span>${ct('ctVatDefault')}</span>
        <sw-segmented radio label=${ct('ctVatDefault')} value=${d.vat_default} @change=${(e: CustomEvent<SegmentedChange>) => this.set({ vat_default: e.detail.value as 'excluded' | 'included' })}
          .options=${(['excluded', 'included'] as const).map((v) => ({ value: v, label: v === 'excluded' ? ct('amountsExcl') : ct('amountsIncl'), attrs: { 'data-field': `vat_default:${v}` } }))}></sw-segmented></div>`}
      ${rates ? html`<label class="fld"><span>${ct('ctRate')}</span><input class="in" inputmode="decimal" dir="ltr" maxlength="20" data-field="labor_rate"
          aria-invalid=${String(rateBad)} .value=${d.labor_rate} @input=${(e: Event) => this.set({ labor_rate: (e.target as HTMLInputElement).value })} /></label>
        <label class="fld"><span>${ct('ctRateCurrency')}</span><select class="in" data-field="rate_currency" ?disabled=${!d.labor_rate.trim()}
          @change=${(e: Event) => this.set({ rate_currency: (e.target as HTMLSelectElement).value })}>${CURRENCIES.map((cur) => html`<option value=${cur} ?selected=${cur === d.rate_currency}>${cur}</option>`)}</select></label>` : nothing}`;
  }

  private editorCard(c: Contact | null): TemplateResult {
    const d = this.draft!;
    const vendors = (this.kind === 'person' ? this.vendorRows : this.rows ?? []).filter((x) => x.kind === 'vendor' && x.id !== c?.id && !x.erased);
    const employee = d.kind === 'employee'; // an employee without an account: name, phone, e-mail, channel, language, departments, notes
    const kinds: readonly ContactKind[] = this.kind ? [] : creatableKinds(this.canEditStaff, this.mgr);
    const seg = <T extends string>(label: string, values: readonly T[], current: T, text: (v: T) => string, on: (v: T) => void, attr: string) => html`
      <div class="fld"><span>${label}</span><sw-segmented radio label=${label} value=${current} @change=${(e: CustomEvent<SegmentedChange>) => on(e.detail.value as T)}
        .options=${values.map((v) => ({ value: v, label: text(v), attrs: { 'data-field': `${attr}:${v}` } }))}></sw-segmented></div>`;
    return html`<div class="drawer-body" data-card="contact-editor" data-contact=${c?.id ?? 'new'} data-contact-kind=${d.kind}>
      <div class="form">
        ${this.mgr && !c && d.kind === 'vendor' ? this.lookupBlock() : nothing}
        ${kinds.length ? seg(tt('ctColKind'), kinds, d.kind, (v) => tt(`ctKind_${v}` as TicketTextKey), (v) => this.set({ kind: v, vendor_id: v === 'person' ? d.vendor_id : '' }), 'kind') : nothing}
        <label class="fld"><span>${tt('ctName')} *</span><input class="in" maxlength="80" data-field="display_name" aria-invalid=${String(!!this.problem && !d.display_name.trim())}
          .value=${d.display_name} @input=${(e: Event) => this.set({ display_name: (e.target as HTMLInputElement).value })} /></label>
        ${employee ? nothing : html`<label class="fld"><span>${tt('ctCompany')}</span><input class="in" maxlength="80" data-field="company" .value=${d.company} @input=${(e: Event) => this.set({ company: (e.target as HTMLInputElement).value })} /></label>`}
        ${d.kind === 'person' ? html`<label class="fld"><span>${tt('ctVendor')}</span><select class="in" data-field="vendor_id" @change=${(e: Event) => this.set({ vendor_id: (e.target as HTMLSelectElement).value })}>
          <option value="" ?selected=${!d.vendor_id}>${tt('ctVendorNone')}</option>
          ${vendors.map((v) => html`<option value=${v.id} ?selected=${v.id === d.vendor_id}>${v.display_name}</option>`)}</select></label>` : nothing}
        <label class="fld"><span>${tt('ctPhone')}</span><input class="in" type="tel" dir="ltr" maxlength="40" autocomplete="off" data-field="phone"
          placeholder=${c && c.has_phone && !c.phone_full ? c.phone ?? '' : ''} .value=${d.phone} @input=${(e: Event) => this.set({ phone: (e.target as HTMLInputElement).value })} />
          <span class="hint">${tt('ctPhoneHint')}</span>
          ${c && this.liveLinks > 0 && (d.phone.trim() !== draftOf(c).phone || d.email.trim() !== draftOf(c).email)
            ? html`<span class="err" role="status" data-contact-links-warning>${tt('ctChangeRevokes', { n: this.liveLinks })}</span>` : nothing}</label>
        ${!this.mgr && c && this.full && this.full.id === c.id ? html`<div class="fld wide"><tickets-phone-verify data-contact-phone-verify .contactId=${c.id} ?hasPhone=${this.full.has_phone}
            ?userLinked=${this.full.user_linked} ?required=${!!this.full.phone_verify_required} ?confirmed=${!!this.full.phone_confirmed}
            .via=${this.full.phone_confirmed_via ?? null} .confirmToken=${this.full.phone_confirm_token ?? null}
            @changed=${() => void this.loadFull(c.id)}></tickets-phone-verify></div>` : nothing}
        ${this.mgr ? nothing : html`<div class="row wide"><span class="lbl">${tt('otpRowSwitch')}<span class="muted">${tt('otpSettingHint')}</span></span>
          <sw-toggle label=${tt('otpRowSwitch')} labelHidden .checked=${d.phone_verify} data-field="phone_verify"
            @change=${(e: CustomEvent<{ checked: boolean }>) => this.set({ phone_verify: e.detail.checked })}></sw-toggle></div>`}
        <label class="fld"><span>${tt('ctEmail')}</span><input class="in" type="email" dir="ltr" maxlength="254" autocomplete="off" data-field="email" .value=${d.email}
          @input=${(e: Event) => this.set({ email: (e.target as HTMLInputElement).value })} /></label>
        ${seg(tt('ctChannel'), CONTACT_CHANNELS, d.preferred_channel, (v) => tt(`ch_${v}` as TicketTextKey), (v) => this.set({ preferred_channel: v }), 'channel')}
        <label class="fld"><span>${tt('ctLang')}</span><select class="in" data-field="lang" @change=${(e: Event) => this.set({ lang: (e.target as HTMLSelectElement).value as ContactLang })}>
          ${CONTACT_LANGS.map((l) => html`<option value=${l} ?selected=${l === d.lang}>${LANG_NAMES[l]}</option>`)}</select></label>
        ${employee || this.mgr ? nothing : seg(xt('vm_kind'), ['temporary', 'permanent'] as const, d.permanent_vendor ? 'permanent' : 'temporary', (v) => xt(v === 'permanent' ? 'vm_permanent' : 'vm_temporary'), (v) => this.set({ permanent_vendor: v === 'permanent' }), 'marker')}
        ${employee ? nothing : html`${seg(tt('ctHistory'), ['default', 'on', 'off'] as const, d.share_history, (v) => tt(`hist_${v}` as TicketTextKey), (v) => this.set({ share_history: v }), 'history')}
        <div class="row wide"><span class="lbl">${tt('ctRequireCode')}<span class="muted">${tt('ctRequireCodeSub')}</span></span>
          <sw-toggle label=${tt('ctRequireCode')} labelHidden .checked=${d.require_code} data-field="require_code" @change=${(e: CustomEvent<{ checked: boolean }>) => this.set({ require_code: e.detail.checked })}></sw-toggle></div>
        ${this.mgr ? nothing : this.costFields(d)}`}
        ${this.mgr ? (c ? this.attachments(c) : this.mgrCreateFields(d.kind)) : html`<div class="fld wide"><span>${employee ? tt('ctDepartmentsOf') : tt('ctDepartments')}</span>
          <span class="chipsrow" data-field="departments">
            <button type="button" class="rc" aria-pressed=${String(!d.departments.length)} @click=${() => this.set({ departments: [] })}>${tt('ctDepartmentsAll')}</button>
            ${this.departments.map((dep) => html`<button type="button" class="rc" aria-pressed=${String(d.departments.includes(dep.id))} data-dept=${dep.id}
              @click=${() => this.set({ departments: d.departments.includes(dep.id) ? d.departments.filter((x) => x !== dep.id) : [...d.departments, dep.id] })}>${bidi(dep.name)}</button>`)}
          </span></div>
        <label class="fld wide"><span>${tt('ctNotes')}</span><textarea class="in" maxlength="1000" data-field="notes" .value=${d.notes}
          @input=${(e: Event) => this.set({ notes: (e.target as HTMLTextAreaElement).value })}></textarea></label>`}
        ${c ? html`<div class="row wide"><span class="lbl">${tt('ctActive')}</span>
          <sw-toggle label=${tt('ctActive')} labelHidden .checked=${d.active} data-field="active" @change=${(e: CustomEvent<{ checked: boolean }>) => this.set({ active: e.detail.checked })}></sw-toggle></div>` : nothing}
      </div>
      ${this.problem ? html`<div class="err" role="alert" data-contact-problem>${this.problem}</div>` : nothing}
      <div class="foot">
        <sw-button variant="primary" size="sm" data-contact-save ?disabled=${this.busy} @click=${() => void this.save(c)}>${tt('ctSave')}</sw-button>
        <sw-button size="sm" variant="ghost" data-contact-cancel ?disabled=${this.busy} @click=${() => { this.selected = ''; this.creating = false; this.draft = null; }}>${tt('ctCancel')}</sw-button>
        ${c ? html`<span class="grow"></span>
          ${this.mgr ? nothing : html`<sw-button size="sm" variant="ghost" data-contact-export ?disabled=${this.busy} @click=${() => void this.exportData(c)}>${tt('ctExport')}</sw-button>`}
          <sw-button size="sm" variant="ghost" data-contact-erase ?disabled=${this.busy || this.erasing} @click=${() => (this.erasing = true)}>${tt('ctErase')}</sw-button>` : nothing}
      </div>
      ${c && c.kind === 'person' ? html`<access-identity-card compact data-contact-identity contact-id=${c.id} name=${c.display_name}></access-identity-card>` : nothing}
      ${c && this.erasing ? html`<div class="danger" role="group" data-contact-erase-confirm>
        <span>${tt('ctEraseConfirm', { name: c.display_name })}</span>
        ${this.mgr ? nothing : html`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${tt('ctEraseHistory')} .checked=${this.eraseHistory} @change=${(e: Event) => (this.eraseHistory = toggled(e))}></sw-toggle>${tt('ctEraseHistory')}</label>`}
        <span class="chipsrow"><sw-button size="sm" variant="danger" data-contact-erase-ok ?disabled=${this.busy} @click=${() => void this.erase(c)}>${tt('ctErase')}</sw-button>
          <sw-button size="sm" variant="ghost" @click=${() => (this.erasing = false)}>${tt('ctCancel')}</sw-button></span>
      </div>` : nothing}
    </div>`;
  }

  render() {
    if (this.denied) return html`<sw-state-panel icon="users" state="empty" heading=${tt('ctNoPermission')} data-contacts-denied></sw-state-panel>`;
    const sel = (this.rows ?? []).find((c) => c.id === this.selected) ?? null;
    const editing = this.creating && !!this.draft;
    const shownC = editing ? null : sel;
    const fresh = this.kind ? tt(`ctNew_${this.kind}` as TicketTextKey) : tt('ctFormNew');
    const heading = editing ? fresh : shownC ? shownC.display_name : '';
    const body = editing ? this.editorCard(null) : shownC ? (this.draft ? this.editorCard(shownC) : this.readOnlyBody(shownC)) : nothing;
    return html`<div data-contacts>
      ${this.listCard()}
      <sw-drawer modal .open=${editing || !!shownC} heading=${bidi(heading)} subheading=${shownC && !this.kind ? tt(`ctKind_${shownC.kind}` as TicketTextKey) : ''} data-contact-drawer
        @close=${() => { this.selected = ''; this.creating = false; this.draft = null; }}>${body}</sw-drawer>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-contacts': TicketsContacts;
  }
}
