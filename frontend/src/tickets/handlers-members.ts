import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { repeat } from 'lit/directives/repeat.js';
import { LiveRefresh } from './live-refresh';
import '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-button';
import '../components/sw-state-panel';
import './phone-verify';
import { settingsStyles } from '../styles/settings';
import { automationsStyles } from '../styles/automations-glass';
import { applyAutomationsGlass } from '../styles/glass';
import { bubbleChrome } from '../styles/bubble-chrome';
import { SkinController } from '../design/skin';
import { bidi } from '../i18n/bidi';
import { ApiError, describeError } from '../api/client';
import { ticketsApi, type AdminDepartment, type AdminMember } from '../api/tickets';
import { deptHandlersApi, type ManagedDepartment } from '../api/tickets-dept-handlers';
import { memberRemovable, mobileEditable } from './dept-handlers-model';
import { ticketSettingsCss } from './settings-styles';
import { handlersGlass } from './handlers-glass';
import { seesLoad, type MemberLoad } from './handler-load';
import { tIcon } from './icons';
import { tt } from './text';
import { hostBlockStyles } from '../styles/fragments';
import { avatarInitials } from '../components/avatar-initials';

type Role = 'manager' | 'member';
type Lang = 'he' | 'en' | 'ar' | 'ru';
const LANGS: Lang[] = ['he', 'ar', 'ru', 'en'];
type Directory = { users: { id: string; name: string }[]; groups: { id: string; name: string }[] };

interface Person { key: string; kind: 'user' | 'group'; id: string; name: string; ms: { d: AdminDepartment; m: AdminMember }[] }
/** The tile letters: the one product rule (components/avatar-initials.ts), CR-INITIALS-2443 (review 08:F09, owner O6=a). */
const initials = avatarInitials;

/** CR-DEPT-MANAGER-HANDLERS: the manager view's department in the shape the cards read (no policy fields: only the cards use it). */
function fromManaged(d: ManagedDepartment): AdminDepartment {
  return {
    id: d.id, name: d.name, active: d.active, can_edit_members: d.can_manage,
    members: d.members.map((m) => ({ kind: m.kind, id: m.id, name: m.name, role: m.role, notify_new: false, added_at: '', mobile: m.mobile ?? null,
      mobile_confirmed: m.mobile_confirmed, notify_whatsapp: m.notify_whatsapp, lang: m.lang, mobile_full: m.mobile_full, mobile_editable: m.mobile_editable })),
  } as unknown as AdminDepartment;
}

/**
 * CR-038 owner request 2026-10-14: "מטפלים וספקים" › מטפלים › "עם חשבון במערכת" - the handlers who have an Arx account are the members
 * of a department (slice 2's member routes; the server's rules are unchanged: tickets.configure, and a member edit also needs to manage
 * the department or tickets.all_departments - `can_edit_members`; nobody makes themself a manager). TKUI6 (2.6.0, mock-up v5): one card
 * per member (a tile, the name, the role chip, the three counts of the load - ONLY for the manager of that department -, the mobile state,
 * "ניהול" that opens the card's own panel: role, the new-request alert of a manager, the mobile line and "הסרה"), the departments as
 * sections (the page's department chip narrows them; the page's search narrows by name), and a panel to add a user or a group
 * (opened by the page's "+ מטפל"). Without tickets.configure the department list answers 403 and nothing is shown (a manager reads the
 * employees and vendors below).
 * TKSTAFF1 (owner 2026-10-16): every user member has a mobile line - the number (the server validates E.164), the language of the
 * messages and the user's "WhatsApp on assignment" switch (PUT /tickets/admin/staff/{user_id}, tickets.configure). With a mobile, an
 * assignment sends the employee a WhatsApp message with a personal no-login link (services/tickets/staff_links.py) - once the employee
 * confirmed the number in their own account (security review F3; until then the card says so). A manager may only turn the switch off.
 * CR-DEPT-MANAGER-HANDLERS (owner 2026-10-17): without tickets.configure a department MANAGER reads his departments' members through
 * GET /tickets/dept-handlers (phones masked unless the installation setting allows); with the capability he adds a user as a plain member
 * and removes plain members. Manager rows, groups, roles and alerts stay the configurer's (the card shows them read-only). Owner answer
 * 2026-10-17 (DEPTMGR2): he also sets a PLAIN member's mobile and language (the server's `mobile_editable`; also of one who manages another department, never the
 * all-departments manager's or a system administrator's,
 * never the WhatsApp / verification switches) - the shown number stays masked, a new one is typed.
 * Events: `notice` {ok | error}, `add-done` (the add panel did its work).
 */
@customElement('tickets-handlers-members')
export class TicketsHandlersMembers extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  /** the page's department chip ('' = all) and search text */
  @property() dept = '';
  @property() query = '';
  /** the load by assignee key (`user:<id>`), from the board; null = not available (the viewer manages no department) */
  @property({ attribute: false }) loads: Map<string, MemberLoad> | null = null;
  /** HANDLERLOAD: the period label of the "handled" number ("7 ימים"); null = the count is not available -> no fourth number */
  @property({ attribute: false }) handledLabel: string | null = null;
  /** the departments the viewer manages: only there the load is shown (owner decision TKUI6) */
  @property({ attribute: false }) managed: readonly string[] = [];
  /** the page's "+ מטפל": the add panel is open */
  @property({ type: Boolean }) adding = false;
  @state() private depts: AdminDepartment[] | null = null;
  @state() private directory: Directory | null = null;
  @state() private addDept = '';
  @state() private pick = '';
  @state() private newRole: Role = 'member';
  @state() private busy = false;
  @state() private denied = false;
  @state() private open = new Set<string>();
  @state() private drafts: Record<string, { phone: string; lang: Lang }> = {};
  /** CR-DEPT-MANAGER-HANDLERS: the department manager's view (not a configurer) */
  @state() private manager = false;

  static styles = [bubbleChrome, ...automationsStyles, settingsStyles, ticketSettingsCss, handlersGlass, css`
    ${hostBlockStyles}
    :host([hidden]) {
      display: none;
    }
    .sec {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .dsec {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .dsec > h3 {
      margin: 0;
      padding-inline: 4px;
      font-size: var(--sw-fs-md);
      font-weight: 700;
      color: var(--dv-text-2);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .hcard.open {
      grid-column: 1 / -1;
    }
    .manage .in,
    .addp .in {
      min-block-size: 44px;
      border-radius: var(--dv-radius-control);
      border-color: var(--dv-border);
      background: var(--dv-surface-2);
    }
    .manage .tel {
      inline-size: 14em;
      max-inline-size: 100%;
      min-inline-size: 0;
    }
    .manage sw-segmented {
      --sw-seg-h: 36px;
    }
    .manage sw-segmented::part(key):disabled {
      cursor: default;
    }
    .rb.sm {
      inline-size: 40px;
      block-size: 40px;
    }
    /* A11Y-AUDIT-2490: a 44 px hit area on a touch screen (the key keeps its drawn 40 px) */
    @media (pointer: coarse) {
      .rb.sm { position: relative; }
      .rb.sm::after { content: ''; position: absolute; inset: -2px; }
    }
  `];

  private live = new LiveRefresh(() => {
    if (!this.busy && !this.hidden) void this.load();
  });

  connectedCallback(): void {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.live.start();
    void this.load();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    this.live.stop();
  }

  private notice(detail: { ok?: string; error?: string }): void {
    this.dispatchEvent(new CustomEvent('notice', { detail, bubbles: true, composed: true }));
  }

  private async load(): Promise<void> {
    try {
      if (this.manager) {
        await this.loadManager();
        return;
      }
      const r = await ticketsApi().departments();
      this.depts = r.departments.filter((d) => d.active);
      if (!this.depts.some((d) => d.id === this.addDept)) this.addDept = this.depts.find((d) => d.can_edit_members)?.id ?? this.depts[0]?.id ?? '';
      if (!this.directory) this.directory = await ticketsApi().directory();
    } catch (e) {
      if (e instanceof ApiError && (e.status === 403 || e.status === 404) && !this.manager) {
        // CR-DEPT-MANAGER-HANDLERS: not a configurer - a department manager reads (and, with the capability, edits) his own departments
        this.manager = true;
        try {
          await this.loadManager();
        } catch {
          this.denied = true;
          this.hidden = true; // neither a configurer nor a department manager: the section is not shown
        }
      } else if (e instanceof ApiError && (e.status === 403 || e.status === 404)) {
        this.denied = true;
        this.hidden = true;
      } else {
        this.depts = [];
        this.notice({ error: describeError(e) });
      }
    }
  }

  private async loadManager(): Promise<void> {
    const r = await deptHandlersApi().overview();
    this.depts = r.departments.filter((d) => d.active).map(fromManaged);
    if (!this.depts.some((d) => d.id === this.addDept)) this.addDept = this.depts.find((d) => d.can_edit_members)?.id ?? '';
    if (!this.directory && r.can_manage) this.directory = { users: (await deptHandlersApi().people()).users, groups: [] };
  }

  private async act(fn: () => Promise<AdminDepartment>, after?: () => void): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const d = await fn();
      this.depts = (this.depts ?? []).map((x) => (x.id === d.id ? d : x));
      after?.();
      this.notice({ ok: tt('setSaved') });
      void this.load(); // 2.5.5: re-read after every change
    } catch (e) {
      this.notice({ error: describeError(e) });
      if (e instanceof ApiError && e.status === 409) await this.load();
    } finally {
      this.busy = false;
    }
  }

  private draftOf(m: AdminMember): { phone: string; lang: Lang } {
    return this.drafts[m.id] ?? { phone: m.mobile ?? '', lang: m.lang ?? 'he' };
  }

  private setDraft(m: AdminMember, patch: Partial<{ phone: string; lang: Lang }>): void {
    this.drafts = { ...this.drafts, [m.id]: { ...this.draftOf(m), ...patch } };
  }

  private async saveStaff(m: AdminMember, body: { phone?: string | null; lang?: Lang; notify_whatsapp?: boolean; phone_verify?: boolean }): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await ticketsApi().putStaffMobile(m.id, body);
      const { [m.id]: _gone, ...rest } = this.drafts;
      this.drafts = rest;
      this.notice({ ok: tt('setSaved') });
      await this.load();
    } catch (e) {
      this.notice({ error: describeError(e) });
    } finally {
      this.busy = false;
    }
  }

  private mobileOf(m: AdminMember): TemplateResult {
    const dr = this.draftOf(m);
    const dirty = dr.phone.trim() !== (m.mobile ?? '') || dr.lang !== (m.lang ?? 'he');
    return html`<div class="line" data-member-mobile=${m.id}>
      <span class="lbl">${tt('hdMobile')}</span>
      <input class="in tel" type="tel" dir="ltr" inputmode="tel" autocomplete="off" maxlength="40" aria-label=${`${tt('hdMobile')} · ${m.name}`}
        placeholder=${tt('hdMobile')} .value=${dr.phone} ?disabled=${this.busy} data-member-mobile-input
        @input=${(e: Event) => this.setDraft(m, { phone: (e.target as HTMLInputElement).value })}>
      <select class="in" aria-label=${tt('hdMobileLang')} ?disabled=${this.busy} data-member-mobile-lang
        @change=${(e: Event) => this.setDraft(m, { lang: (e.target as HTMLSelectElement).value as Lang })}>
        ${LANGS.map((l) => html`<option value=${l} ?selected=${dr.lang === l}>${tt(`lang_${l}`)}</option>`)}
      </select>
      <sw-button size="sm" ?disabled=${this.busy || !dirty} data-member-mobile-save
        @click=${() => void this.saveStaff(m, { phone: dr.phone.trim() || null, lang: dr.lang })}>${tt('hdMobileSave')}</sw-button>
      ${m.mobile && m.mobile_confirmed === false ? html`<span class="chip warn" data-member-mobile-pending>${tt('hdMobilePending')}</span>` : nothing}
      ${m.mobile ? html`<sw-toggle controlled label=${tt('hdMobileWhatsapp')} .checked=${m.notify_whatsapp !== false} ?disabled=${this.busy || m.notify_whatsapp === false} data-member-whatsapp
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveStaff(m, { notify_whatsapp: e.detail.checked })}></sw-toggle>` : nothing}
    </div>
    ${m.mobile ? html`<div class="line" data-member-phone-verify=${m.id}>
      <sw-toggle controlled label=${tt('otpRowSwitch')} .checked=${!!m.phone_verify} ?disabled=${this.busy} data-member-phone-verify-switch
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveStaff(m, { phone_verify: e.detail.checked })}></sw-toggle>
      <tickets-phone-verify .contactId=${m.contact_id ?? null} hasPhone userLinked ?required=${!!m.verify_required} ?confirmed=${!!m.mobile_confirmed}
        .confirmToken=${m.mobile_confirm ?? null} @changed=${() => void this.load()}></tickets-phone-verify>
    </div>` : nothing}`;
  }

  private add(): void {
    const d = (this.depts ?? []).find((x) => x.id === this.addDept);
    const [kind, ...rest] = this.pick.split(':');
    if (!d || !this.pick) return;
    const id = rest.join(':');
    const call = this.manager
      ? async () => fromManaged(await deptHandlersApi().addMember(d.id, id))
      : () => ticketsApi().putMember(d.id, kind as 'user' | 'group', id, this.newRole);
    void this.act(call, () => {
      this.pick = '';
      this.dispatchEvent(new CustomEvent('add-done', { bubbles: true, composed: true }));
    });
  }

  private toggle(key: string): void {
    const next = new Set(this.open);
    if (!next.delete(key)) next.add(key);
    this.open = next;
  }

  /** The count line of a user member; only for a manager of one of the person's departments, and only when the board answered. */
  private statsOf(p: Person): TemplateResult | typeof nothing {
    if (p.kind !== 'user' || !this.loads || !seesLoad(this.managed, p.ms.map((x) => x.d.id))) return nothing;
    const l = this.loads.get(`user:${p.id}`) ?? { open: 0, waiting: 0, stuck: 0 };
    return html`<div class="stats" data-member-stats>
      <div><b data-stat="open">${l.open}</b>${tt('u6Open')}</div>
      <div><b class=${l.waiting ? 'warn' : ''} data-stat="waiting">${l.waiting}</b>${tt('u6WaitingHim')}</div>
      <div><b class=${l.stuck ? 'bad' : ''} data-stat="stuck">${l.stuck}</b>${tt('u6Stuck')}</div>
      ${this.handledLabel === null ? nothing : html`<div data-stat-cell="handled"><b data-stat="handled">${l.handled ?? 0}</b>${tt('u6Handled')}<small data-stat-period>${this.handledLabel}</small></div>`}
    </div>`;
  }

  /** One department's membership of the person: the role, the new-request alert of a manager, "הסרה". */
  private membership(d: AdminDepartment, m: AdminMember, many: boolean): TemplateResult {
    if (this.manager) return this.managerMembership(d, m, many);
    const edit = d.can_edit_members;
    return html`<div class="line" data-member-membership=${d.id}>
      <span class="lbl">${many ? bidi(d.name) : tt('u6MemberRole')}</span>
      <sw-segmented radio label=${`${m.name} · ${d.name}`} value=${m.role} ?disabled=${this.busy || !edit}
        @change=${(e: CustomEvent<SegmentedChange>) => { const r = e.detail.value as 'manager' | 'member'; if (r !== m.role) void this.act(() => ticketsApi().putMember(d.id, m.kind, m.id, r)); }}
        .options=${(['manager', 'member'] as const).map((r) => ({ value: r, label: r === 'manager' ? tt('hdRole_manager') : tt('hdRole_member'), disabled: m.role === r, attrs: { 'data-member-role': r } }))}></sw-segmented>
      ${m.role === 'manager' && edit ? html`<sw-toggle controlled label=${tt('depNotifyNew')} .checked=${m.notify_new} ?disabled=${this.busy} data-member-notify
        @change=${(e: CustomEvent<{ checked: boolean }>) => void this.act(() => ticketsApi().putMember(d.id, m.kind, m.id, m.role, e.detail.checked))}></sw-toggle>` : nothing}
      ${edit ? html`<button type="button" class="rm" data-member-remove ?disabled=${this.busy} @click=${() => void this.act(() => ticketsApi().deleteMember(d.id, m.kind, m.id))}>${tt('depRemove')}</button>` : nothing}
    </div>`;
  }

  /** CR-DEPT-MANAGER-HANDLERS: a manager's line - the role as text, "הסרה" for a plain member with an account only. */
  private managerMembership(d: AdminDepartment, m: AdminMember, many: boolean): TemplateResult {
    return html`<div class="line" data-member-membership=${d.id}>
      <span class="lbl">${many ? bidi(d.name) : tt('u6MemberRole')}</span>
      <span class="chip" data-member-role-text>${m.role === 'manager' ? tt('hdRole_manager') : tt('hdRole_member')}</span>
      ${m.role === 'manager' ? html`<span class="mut" data-member-manager-fixed>${tt('dmManagerFixed')}</span>` : nothing}
      ${memberRemovable(m, d.can_edit_members) ? html`<button type="button" class="rm" data-member-remove ?disabled=${this.busy}
        @click=${() => void this.act(async () => fromManaged(await deptHandlersApi().removeMember(d.id, m.id)))}>${tt('dmMemberRemove')}</button>` : nothing}
    </div>`;
  }

  /** Owner 2026-10-17: a plain member's mobile and language, set by a capable manager (the number is typed anew - the shown one is masked). */
  private async saveManagerMobile(d: AdminDepartment, m: AdminMember, body: { phone?: string | null; lang?: Lang }): Promise<void> {
    await this.act(async () => fromManaged(await deptHandlersApi().memberMobile(d.id, m.id, body)), () => {
      const { [m.id]: _gone, ...rest } = this.drafts;
      this.drafts = rest;
    });
  }

  /** CR-DEPT-MANAGER-HANDLERS: the mobile as the server gave it (masked unless allowed); editable for a plain member (server's flag). */
  private managerMobile(m: AdminMember, d: AdminDepartment | undefined): TemplateResult | typeof nothing {
    const mm = m as AdminMember & { mobile_editable?: boolean; mobile_full?: boolean };
    if (d && mobileEditable({ kind: m.kind, role: m.role, mobile_editable: mm.mobile_editable })) {
      const dr = this.drafts[m.id] ?? { phone: mm.mobile_full ? m.mobile ?? '' : '', lang: m.lang ?? 'he' };
      const dirty = dr.phone.trim() !== (mm.mobile_full ? m.mobile ?? '' : '') || dr.lang !== (m.lang ?? 'he');
      return html`<div class="line" data-member-mobile=${m.id} data-member-mobile-editable>
        <span class="lbl">${tt('hdMobile')}</span>
        <input class="in tel" type="tel" dir="ltr" inputmode="tel" autocomplete="off" maxlength="40" aria-label=${`${tt('hdMobile')} · ${m.name}`}
          placeholder=${m.mobile ?? tt('hdMobile')} .value=${dr.phone} ?disabled=${this.busy} data-member-mobile-input
          @input=${(e: Event) => (this.drafts = { ...this.drafts, [m.id]: { ...dr, phone: (e.target as HTMLInputElement).value } })}>
        <select class="in" aria-label=${tt('hdMobileLang')} ?disabled=${this.busy} data-member-mobile-lang
          @change=${(e: Event) => (this.drafts = { ...this.drafts, [m.id]: { ...dr, lang: (e.target as HTMLSelectElement).value as Lang } })}>
          ${LANGS.map((l) => html`<option value=${l} ?selected=${dr.lang === l}>${tt(`lang_${l}`)}</option>`)}
        </select>
        <sw-button size="sm" ?disabled=${this.busy || !dirty} data-member-mobile-save
          @click=${() => void this.saveManagerMobile(d, m, { ...(dr.phone.trim() !== (mm.mobile_full ? m.mobile ?? '' : '') ? { phone: dr.phone.trim() || null } : {}), lang: dr.lang })}>${tt('hdMobileSave')}</sw-button>
        ${m.mobile && !mm.mobile_full ? html`<span class="chip xs" data-member-mobile-masked>${tt('dmMasked')}</span>` : nothing}
        ${m.mobile && m.mobile_confirmed === false ? html`<span class="chip warn" data-member-mobile-pending>${tt('hdMobilePending')}</span>` : nothing}
      </div>`;
    }
    if (!m.mobile) return nothing;
    return html`<div class="line" data-member-mobile=${m.id}><span class="lbl">${tt('hdMobile')}</span>
      <span dir="ltr" data-member-mobile-text>${m.mobile}</span>${m.mobile.startsWith('••') ? html`<span class="chip xs" data-member-mobile-masked>${tt('dmMasked')}</span>` : nothing}</div>`;
  }

  private card(p: Person): TemplateResult {
    const open = this.open.has(p.key);
    const group = p.kind === 'group';
    const first = p.ms[0].m;
    const manager = p.ms.some((x) => x.m.role === 'manager');
    const pending = !group && !!first.mobile && first.mobile_confirmed === false;
    // owner 2026-10-17: the membership through which a manager may edit the person's mobile (a plain member of one of his departments)
    const editableIn = this.manager && !group ? p.ms.find((x) => mobileEditable(x.m as Parameters<typeof mobileEditable>[0])) : undefined;
    return html`<article class=${`glass hcard ${open ? 'open' : ''}`} data-member=${p.key}>
      <header>
        <span class=${`tile ${group ? 'grp' : 'int'}`} aria-hidden="true">${group ? tIcon('users') : initials(p.name)}</span>
        <div class="t"><h3>${bidi(p.name)}</h3>
          <div class="role">${group ? tt('u6Group') : tt('hdRole_member')}${manager ? html`<span class="chip xs info" data-member-manager-chip>${tt('u6Manager')}</span>` : nothing}</div></div>
        <button type="button" class="rb sm" data-member-toggle aria-expanded=${String(open)} aria-label=${`${open ? tt('u6CloseManage') : tt('u6Manage')} · ${p.name}`} title=${open ? tt('u6CloseManage') : tt('u6Manage')}
          @click=${() => this.toggle(p.key)}>${open ? tIcon('x') : tIcon('dots')}</button>
      </header>
      ${this.statsOf(p)}
      <footer>
        ${p.ms.map((x) => html`<span class="chip">${bidi(x.d.name)}</span>`)}
        ${!group && first.mobile && first.notify_whatsapp !== false ? html`<span class="chip wa" data-member-wa>${tIcon('send')}${tt('ch_whatsapp')}</span>` : nothing}
        ${pending ? html`<span class="chip warn" data-member-pending-chip>${tt('hdMobilePending')}</span>` : nothing}
      </footer>
      ${open ? html`<div class="manage" data-member-panel>
        ${p.ms.map((x) => this.membership(x.d, x.m, p.ms.length > 1))}
        ${group ? nothing : this.manager ? this.managerMobile(editableIn?.m ?? first, editableIn?.d) : this.mobileOf(first)}
      </div>` : nothing}
    </article>`;
  }

  private addPanel(): TemplateResult | typeof nothing {
    const depts = (this.depts ?? []).filter((d) => d.can_edit_members);
    const d = depts.find((x) => x.id === this.addDept) ?? depts[0];
    if (!d) return nothing;
    const options = [
      ...(this.directory?.users ?? []).filter((u) => !d.members.some((m) => m.kind === 'user' && m.id === u.id)).map((u) => ({ v: `user:${u.id}`, label: u.name })),
      ...(this.directory?.groups ?? []).filter((g) => !d.members.some((m) => m.kind === 'group' && m.id === g.id)).map((g) => ({ v: `group:${g.id}`, label: `${g.name} (${tt('depGroupTag')})` })),
    ];
    return html`<div class="glass addp" data-members-add role="group" aria-label=${tt('u6AddMember')}>
      ${depts.length > 1 ? html`<select class="in" data-member-dept-pick aria-label=${tt('hdDepartment')} @change=${(e: Event) => { this.addDept = (e.target as HTMLSelectElement).value; this.pick = ''; }}>
        ${depts.map((x) => html`<option value=${x.id} ?selected=${x.id === d.id}>${bidi(x.name)}</option>`)}</select>` : nothing}
      <select class="in" data-member-pick aria-label=${tt('hdMemberPick')} @change=${(e: Event) => (this.pick = (e.target as HTMLSelectElement).value)}>
        <option value="" .selected=${live(!this.pick)}>${tt('hdMemberPick')}</option>
        ${options.map((o) => html`<option value=${o.v} .selected=${live(this.pick === o.v)}>${o.label}</option>`)}
      </select>
      ${this.manager ? nothing : html`<select class="in" data-member-new-role aria-label=${tt('depMembers')} @change=${(e: Event) => (this.newRole = (e.target as HTMLSelectElement).value as Role)}>
        <option value="member" ?selected=${this.newRole === 'member'}>${tt('hdRole_member')}</option>
        <option value="manager" ?selected=${this.newRole === 'manager'}>${tt('hdRole_manager')}</option>
      </select>`}
      <button type="button" class="btn primary" data-member-add ?disabled=${this.busy || !this.pick} @click=${() => this.add()}>${tIcon('plus')}${tt('depMemberAdd')}</button>
    </div>`;
  }

  /** The people of the shown departments: one card per person (a user or a group), with every membership of it. */
  private people(): Person[] {
    const q = this.query.trim().toLowerCase();
    const out = new Map<string, Person>();
    for (const d of (this.depts ?? []).filter((x) => !this.dept || x.id === this.dept)) {
      for (const m of d.members) {
        if (q && !m.name.toLowerCase().includes(q)) continue;
        const key = `${m.kind}:${m.id}`;
        const p = out.get(key) ?? { key, kind: m.kind, id: m.id, name: m.name, ms: [] };
        p.ms.push({ d, m });
        out.set(key, p);
      }
    }
    return [...out.values()];
  }

  render() {
    if (this.denied) return nothing;
    if (this.depts === null) return html`<div class="sec"><div class="glass" style="padding:18px"><span class="skl" style="block-size:20px;inline-size:40%"></span></div></div>`;
    const people = this.people();
    const empty = this.query.trim() ? tt('u6NoMatch') : tt('hdMembersEmpty');
    return html`<div class="sec" data-card="handlers-members" data-handlers-members>
      <div class="sh"><h2>${tt('u6SecMembers')}<span class="n">${people.length}</span></h2><small>${tt('u6SecMembersSub')}</small></div>
      ${this.adding ? this.addPanel() : nothing}
      ${this.depts.length
        ? (people.length ? html`<div class="cgrid" data-members-grid>${repeat(people, (p) => p.key, (p) => this.card(p))}</div>` : html`<span class="mut" data-members-empty>${empty}</span>`)
        : html`<sw-state-panel icon="users" state="empty" heading=${tt('hdNoDepartments')}></sw-state-panel>
          <div class="foot"><a href="#/system/tickets?tab=departments" data-to-departments>${tt('setTabDepartments')}</a></div>`}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tickets-handlers-members': TicketsHandlersMembers;
  }
}
