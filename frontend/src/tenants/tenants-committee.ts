import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { html as shtml, unsafeStatic } from 'lit/static-html.js';
import '../components/sw-state-panel';
import '../components/sw-segmented';
import '../components/sw-field';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-pager';
import '../components/sw-toggle';
import '../components/sw-avatar';
import '../components/sw-icon';
import '../components/sw-dropdown';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import type { DropdownChange } from '../components/sw-dropdown';
import { ApiError, describeError } from '../api/client';
import { tenantsWord, type TenantsKind } from '../i18n/tenants';
import { uiLocale } from '../i18n/locale';
import {
  addMember, approvePhone, changeMember, committeeActivity, committeeView, endMember, findCards, revokePhone, saveCommitteeSetting,
  type Capacity, type TenantCommitteeActivityRow, type TenantCommitteeMember, type TenantCommitteeSetting, type TenantCommitteeView,
} from './committee-api';
import {
  CAPACITIES, COMMITTEE_STEPS, POWER_GROUPS, POWER_ROWS, lockOf, mayApprove, pageOf, phoneState, powersOn, rowsFor,
  type CommitteeStep, type PowerGroup, type PowerRow,
} from './committee-logic';
import {
  actionText, actorText, capacityText, choiceText, detailText, groupText, headingText, lockText, phoneText, rowText, tr, wordsKind,
} from './committee-words';
import { committeePanels } from './committee-panels';
import './committee-items-register'; // TENANTS-COMMITTEE-SCHEDULES-UI-2750: the schedule-values panel (its module loads with the column)
import type { TenantResidentRow } from '../api/generated/wire-tenants-residents';

const ROLES_HREF = '#/system/access';
const FIND_LIMIT = 6;
const NARROW = '(max-width: 63.9375em)';
const isNarrow = (): boolean => typeof matchMedia === 'function' && matchMedia(NARROW).matches;
const when = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(uiLocale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const CARD_LABEL_ROLES: Readonly<Record<string, Capacity>> = { committee: 'member', committee_chair: 'chair', committee_treasurer: 'treasurer' };

/**
 * TENANTS-COMMITTEE-SCREEN-2740: "ועד והרשאות" (or "נציגות והרשאות") - the committee tab of Tenant Relations phase 1B (design
 * docs/changes/CR-TENANTS-1B-2740.md section 9). Three columns on a wide screen, three steps on a phone, nothing scrolls:
 *  1. the committee: its members with their capacity and the state of their phones, adding a member from the building's cards, and
 *     "recently done" (paged). A role on a card is a label only - a member exists only once a manager enables the membership here;
 *  2. what the committee may do: the building's committee settings (one group at a time), each switch saying who may change it when
 *     this user may not; the two role permissions are shown read-only with a link to the roles screen; the door rows are locked;
 *  3. the items the committee may change: a panel registry (committee-panels.ts); row SCHEDULES-UI fills it with the schedule values
 *     (committee-items-panel.ts) for a holder of expose or approve; anyone else reads "no exposed items".
 * A member opens in a dialog: capacity, suspend or resume, the phones of the card's number to approve for committee mode, and ending
 * the membership. Settings are saved through the module's settings route with the document's revision.
 */
@customElement('tenants-committee')
export class TenantsCommittee extends LitElement {
  @state() private data: TenantCommitteeView | null = null;
  @state() private error = '';
  @state() private forbidden = false;
  @state() private note = '';
  @state() private busy = false;
  @state() private memberPage = 1;
  @state() private group: PowerGroup = 'app';
  @state() private step: CommitteeStep = 'committee';
  @state() private rows = rowsFor(900, false);
  @state() private activity: TenantCommitteeActivityRow[] | null = null;
  @state() private activityTotal = 0;
  @state() private activityPage = 1;
  @state() private openId = '';
  @state() private ending: TenantCommitteeMember | null = null;
  @state() private adding = false;
  @state() private q = '';
  @state() private found: TenantResidentRow[] | null = null;
  @state() private addAs: Capacity = 'member';
  @state() private panelsLoaded = 0;
  private seq = 0;
  private findSeq = 0;
  private findTimer: ReturnType<typeof setTimeout> | undefined;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .top .grow { flex: 1 1 auto; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0 0 var(--sw-s-2); }
    .cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-gap-lg, var(--sw-s-4)); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
      padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; display: grid; gap: var(--sw-s-2); align-content: start; }
    .head { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    h3 { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    .count { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; }
    .head .grow { flex: 1 1 auto; }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    button.member { all: unset; box-sizing: border-box; inline-size: 100%; display: flex; align-items: center; gap: var(--sw-s-2); cursor: pointer;
      padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    button.member:hover { background: var(--sw-surface-3); }
    button.member:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .who { flex: 1 1 auto; min-inline-size: 0; display: grid; }
    .who b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); min-block-size: var(--sw-s-5); border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs, 0.75rem); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); flex: none; }
    .tag[data-capacity='chair'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-capacity='treasurer'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .act { display: grid; gap: 0; padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .act b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .act span { color: var(--sw-text-2); font-size: var(--sw-fs-xs, 0.75rem); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .prow { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .prow[data-lock='door'] { background: transparent; border: thin dashed var(--sw-border); }
    .prow .tx { flex: 1 1 auto; min-inline-size: 0; display: grid; }
    .prow .tx b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .prow .tx span { color: var(--sw-text-2); font-size: var(--sw-fs-xs, 0.75rem); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-flex; align-items: center; gap: var(--sw-s-1); }
    .prow .tx span.lock { color: var(--sw-text-3); }
    .prow sw-dropdown { flex: none; max-inline-size: 10rem; min-inline-size: 0; }
    .prow input { flex: none; inline-size: 4.5rem; font-variant-numeric: tabular-nums; }
    .prow .val { flex: none; color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; max-inline-size: 10rem; overflow: hidden; text-overflow: ellipsis; }
    .prow a { color: var(--sw-accent); font-size: var(--sw-fs-sm); white-space: nowrap; }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text); overflow-wrap: anywhere; }
    .phone { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .phone .who span { white-space: normal; }
    .pick { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    input { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); box-sizing: border-box; min-inline-size: 0; }
    input:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[type='search'] { inline-size: 100%; }
    .steps { display: none; }
    @media (max-width: 63.9375em) {
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols > section { display: none; }
      .cols[data-step='committee'] > .committee, .cols[data-step='powers'] > .powers, .cols[data-step='items'] > .items { display: grid; }
      .steps { display: inline-flex; }
    }
  `;

  private readonly onResize = () => this.fit();

  connectedCallback() {
    super.connectedCallback();
    this.fit();
    window.addEventListener('resize', this.onResize);
    void this.load();
  }

  disconnectedCallback() {
    window.removeEventListener('resize', this.onResize);
    clearTimeout(this.findTimer);
    super.disconnectedCallback();
  }

  private fit() {
    const next = rowsFor(window.innerHeight, isNarrow());
    if (next.members !== this.rows.members || next.activity !== this.rows.activity) {
      this.rows = next;
      this.activityPage = 1;
      if (this.data?.building_id && this.data.can.manage) void this.loadActivity();
    }
  }

  private get kind(): TenantsKind {
    return this.data?.kind ?? 'residential';
  }

  private async load(buildingId?: string) {
    const mine = ++this.seq;
    this.error = '';
    try {
      const d = await committeeView(buildingId ?? this.data?.building_id ?? undefined);
      if (mine !== this.seq) return;
      this.data = d;
      this.loadPanels(d);
      if (d.building_id && d.can.manage) void this.loadActivity();
    } catch (err) {
      if (mine !== this.seq) return;
      if (err instanceof ApiError && err.status === 403) this.forbidden = true;
      else this.error = describeError(err) || tr('לא ניתן לטעון את מסך הוועד');
    }
  }

  private loadPanels(d: TenantCommitteeView) {
    for (const p of committeePanels(d.can)) {
      if (!customElements.get(p.tag)) void p.load().then(() => { this.panelsLoaded += 1; }, () => undefined);
    }
  }

  private async loadActivity() {
    const b = this.data?.building_id;
    if (!b) return;
    const limit = this.rows.activity;
    try {
      const r = await committeeActivity(b, (this.activityPage - 1) * limit, limit);
      if (b !== this.data?.building_id) return;
      this.activity = r.rows;
      this.activityTotal = r.total;
    } catch {
      this.activity = []; // a help beside the members, never a blocker
    }
  }

  private pickBuilding(id: string) {
    if (!this.data || id === this.data.building_id) return;
    this.memberPage = 1;
    this.activityPage = 1;
    this.activity = null;
    void this.load(id);
  }

  private async run(work: () => Promise<unknown>, done: string) {
    this.busy = true;
    this.note = '';
    try {
      await work();
      this.note = done;
    } catch (err) {
      this.note = describeError(err);
    } finally {
      this.busy = false;
      await this.load();
    }
  }

  private member(id: string): TenantCommitteeMember | undefined {
    return this.data?.members.find((m) => m.id === id);
  }

  // ------------------------------------------------------------------ the committee column

  private memberRow(m: TenantCommitteeMember) {
    const unit = tenantsWord('unit', this.kind);
    const ps = phoneState(m);
    return html`<li><button class="member" type="button" data-member=${m.id} data-state=${m.state} title=${m.name}
        @click=${() => { this.note = ''; this.openId = m.id; }}>
      <sw-avatar decorative name=${m.name || '?'} size="32"></sw-avatar>
      <span class="who"><b>${m.name || tenantsWord('formerResident', this.kind)}</b>
        <span>${unit} ${m.unit_label} · <span data-phones=${ps}>${phoneText(ps)}</span></span></span>
      ${m.state === 'suspended' ? html`<span class="tag warn" data-suspended>${tr('מושהה')}</span>` : nothing}
      <span class="tag" data-capacity=${m.capacity}>${capacityText(m.capacity as Capacity)}</span>
    </button></li>`;
  }

  private committeePanel(d: TenantCommitteeView) {
    const committee = tenantsWord('committee', this.kind);
    const pg = pageOf(d.members, this.memberPage, this.rows.members);
    const actPages = Math.max(1, Math.ceil(this.activityTotal / this.rows.activity));
    const unit = tenantsWord('unit', this.kind);
    return html`<section class="panel committee" data-committee-members>
      <div class="head"><h2>${committee}</h2><span class="count" data-member-count>${d.counts.members === 1 ? tr('חבר אחד') : tr('{n} חברים', { n: d.counts.members })}${d.counts.suspended ? ` · ${d.counts.suspended === 1 ? tr('אחד מושהה') : tr('{n} מושהים', { n: d.counts.suspended })}` : ''}</span>
        <span class="grow"></span>
        ${d.can.manage ? html`<sw-button size="sm" icon="plus" data-add-member ?disabled=${this.busy} @click=${() => this.openAdd()}>${tr('הוספת חבר')}</sw-button>` : nothing}</div>
      ${pg.rows.length ? html`<ul data-member-list>${pg.rows.map((m) => this.memberRow(m))}</ul>
        ${pg.pages > 1 ? html`<sw-pager data-member-pager .page=${pg.page} .pages=${pg.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.memberPage = e.detail.page)}></sw-pager>` : nothing}`
        : html`<sw-state-panel icon="users" state="empty" compact data-committee-state="empty" heading=${tr('עדיין אין חברים')}
          hint=${tr('תפקיד בכרטיס הוא תווית בלבד. חבר נוסף רק כאן, בידי מנהל.')}></sw-state-panel>`}
      ${d.can.manage ? html`<h3>${tr('נעשה לאחרונה')}</h3>
      ${this.activity === null ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
        : this.activity.length ? html`<ul data-activity>${this.activity.map((a) => {
          const extra = detailText(a.detail, unit);
          return html`<li class="act" data-action=${a.action}><b>${actionText(a.action)}${a.card?.name ? `: ${a.card.name}` : ''}${extra ? ` · ${extra}` : ''}</b>
            <span>${actorText(a.actor)} · ${when(a.at)}</span></li>`;
        })}</ul>${actPages > 1 ? html`<sw-pager data-activity-pager .page=${this.activityPage} .pages=${actPages}
          @page-change=${(e: CustomEvent<{ page: number }>) => { this.activityPage = e.detail.page; void this.loadActivity(); }}></sw-pager>` : nothing}`
          : html`<p class="hint" data-activity-empty>${tr('עוד לא נעשה כאן דבר.')}</p>`}` : nothing}
    </section>`;
  }

  // ------------------------------------------------------------------ what the committee may do

  private setting(key: string): TenantCommitteeSetting | undefined {
    return this.data?.settings.find((s) => s.key === key);
  }

  private async save(s: TenantCommitteeSetting, value: unknown) {
    const d = this.data;
    if (!d?.building_id || value === s.value) return;
    await this.run(() => saveCommitteeSetting(d.settings_revision, d.building_id as string, s.key, value, s.per_building), tr('נשמר.'));
  }

  private control(s: TenantCommitteeSetting, locked: boolean, title: string) {
    if (locked && s.type !== 'bool') {
      // a key this user may not change shows its value as text (the row already says who changes it)
      const shown = s.type === 'choice' ? choiceText(s.key, String(s.value)) : String(s.value ?? '');
      return html`<span class="val" data-setting-value=${s.key} title=${shown}>${shown}</span>`;
    }
    if (s.type === 'bool') {
      return html`<sw-toggle size="sm" controlled label=${title} labelHidden .checked=${live(s.value === true)} ?disabled=${locked || this.busy}
        data-setting-control=${s.key} @change=${(e: Event) => void this.save(s, toggled(e))}></sw-toggle>`;
    }
    if (s.type === 'choice') {
      return html`<sw-dropdown dd-size="sm" label=${title} data-setting-control=${s.key} .value=${String(s.value)}
        .items=${(s.choices ?? []).map((c) => ({ id: c, label: choiceText(s.key, c) }))}
        @change=${(e: CustomEvent<DropdownChange>) => { if (!this.busy) void this.save(s, e.detail.id); }}></sw-dropdown>`;
    }
    return html`<input type="number" inputmode="numeric" aria-label=${title} data-setting-control=${s.key} min=${s.min ?? 0} max=${s.max ?? 999}
      ?disabled=${this.busy} .value=${live(String(s.value))} @change=${(e: Event) => {
        const el = e.target as HTMLInputElement;
        const n = Number(el.value);
        if (!Number.isInteger(n) || (s.min != null && n < s.min) || (s.max != null && n > s.max)) {
          this.note = tr('ערך בין {min} ל־{max}', { min: s.min ?? 0, max: s.max ?? 0 });
          el.value = String(s.value);
          return;
        }
        void this.save(s, n);
      }}>`;
  }

  private powerRow(row: PowerRow) {
    const unit = tenantsWord('unit', this.kind);
    const t = rowText(row, unit);
    if (row.kind === 'role') {
      return html`<div class="prow" data-role-row=${row.id}><div class="tx"><b>${t.title}</b><span>${t.sub}</span></div>
        <a href=${ROLES_HREF} data-roles-link>${tr('לתפקידים')}</a></div>`;
    }
    if (row.kind === 'door') {
      return html`<div class="prow" data-lock="door" data-door-row=${row.id}><div class="tx"><b>${t.title}</b><span>${t.sub}</span></div>
        <span class="tag"><sw-icon name="lock" size="12"></sw-icon>${lockText('door')}</span></div>`;
    }
    const s = this.setting(row.key);
    if (!s) return nothing;
    const lock = lockOf(s);
    return html`<div class="prow" data-setting=${s.key} data-lock=${lock || nothing} title=${t.sub}>
      <div class="tx"><b>${t.title}</b>${lock ? html`<span class="lock" data-lock-who=${lock}><sw-icon name="lock" size="12"></sw-icon>${lockText(lock)}</span>` : html`<span>${t.sub}</span>`}</div>
      ${this.control(s, !!lock, t.title)}</div>`;
  }

  private powersPanel(d: TenantCommitteeView) {
    const committee = tenantsWord('committee', this.kind);
    const n = powersOn(d.settings);
    const rows = POWER_ROWS[this.group];
    const out: unknown[] = [];
    let heading = '';
    for (const r of rows) {
      if (r.heading !== heading) {
        heading = r.heading;
        out.push(html`<h3>${headingText(heading)}</h3>`);
      }
      out.push(this.powerRow(r));
    }
    return html`<section class="panel powers" data-committee-powers>
      <div class="head"><h2>${tr('הרשאות {committee}', { committee })}</h2><span class="grow"></span>
        <span class="count" data-powers-on>${tr('{on} מתוך {of} פעילות', { on: n.on, of: n.of })}</span></div>
      <sw-segmented size="sm" block label=${tr('קבוצה')} value=${this.group} data-power-group
        .options=${POWER_GROUPS.map((g) => ({ value: g, label: groupText(g), attrs: { 'data-group': g } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => (this.group = String(e.detail.value) as PowerGroup)}></sw-segmented>
      ${out}
    </section>`;
  }

  // ------------------------------------------------------------------ the items column (the registry; row SCHEDULES)

  private itemsPanel(d: TenantCommitteeView) {
    const committee = tenantsWord('committee', this.kind);
    const panels = committeePanels(d.can).filter((p) => customElements.get(p.tag));
    return html`<section class="panel items" data-committee-items>
      <div class="head"><h2>${tr('פריטים לשינוי בידי {committee}', { committee })}</h2></div>
      <p class="hint">${tr('רק מה שמנהל המערכת חשף כאן, בגבולות שנקבעו. כל שינוי נרשם וניתן לביטול.')}</p>
      ${panels.length ? panels.map((p) => {
        const tag = unsafeStatic(p.tag);
        return shtml`<${tag} data-committee-panel=${p.id} building-id=${d.building_id ?? ''} .members=${d.members}></${tag}>`;
      }) : html`<sw-state-panel icon="lock" state="empty" compact data-items-state="empty" heading=${tr('אין פריטים חשופים')}
        hint=${tr('פריט שמנהל המערכת יחשוף יופיע כאן, עם הגבולות שלו.')}></sw-state-panel>`}
    </section>`;
  }

  // ------------------------------------------------------------------ dialogs

  private memberDialog() {
    const m = this.member(this.openId);
    if (!m || !this.data) return nothing;
    const can = this.data.can.manage;
    const unit = tenantsWord('unit', this.kind);
    const off = this.busy || !can;
    return html`<sw-dialog open heading=${m.name || tenantsWord('formerResident', this.kind)} subheading=${`${unit} ${m.unit_label}`}
        @close=${() => (this.openId = '')} data-member-dialog=${m.id}>
      <div class="form">
        <sw-field label=${tr('תפקיד בוועד')}>
          <sw-segmented size="sm" label=${tr('תפקיד בוועד')} value=${m.capacity} ?disabled=${off} data-capacity-pick
            .options=${CAPACITIES.map((c) => ({ value: c, label: capacityText(c), attrs: { 'data-capacity': c } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => void this.run(() => changeMember(m.id, m.revision, { capacity: String(e.detail.value) as Capacity }), tr('התפקיד עודכן.'))}></sw-segmented>
        </sw-field>
        ${m.role && CARD_LABEL_ROLES[m.role] ? html`<p class="hint">${tr('בכרטיס רשום "{label}". זו תווית בלבד.', { label: capacityText(CARD_LABEL_ROLES[m.role]) })}</p>` : nothing}
        <h3>${tr('טלפונים למצב ועד')}</h3>
        ${m.devices.length ? html`<ul data-phones-list>${m.devices.map((p) => html`<li class="phone" data-phone=${p.id} data-committee=${p.committee}>
            <span class="who"><b>${p.label || (p.kind === 'android' ? tr('אפליקציה') : tr('דפדפן'))}</b>
              <span>${p.state === 'pending_approval' ? tr('ממתין לאישור החיבור') : tr('מחובר מ־{date}', { date: when(p.paired_at ?? '') })}</span></span>
            ${p.committee === 'approved' ? html`<span class="tag ok">${tr('מאושר')}</span>`
              : p.committee === 'pending' ? html`<span class="tag warn">${tr('ביקש אישור')}</span>` : nothing}
            ${can && p.committee !== 'none' ? html`<sw-button size="sm" variant="ghost" data-revoke ?disabled=${this.busy}
              @click=${() => void this.run(() => revokePhone(m.id, p.id), p.committee === 'pending' ? tr('הבקשה נדחתה. הטלפון נשאר מחובר לאפליקציה.')
                : tr('האישור בוטל. הטלפון נשאר מחובר לאפליקציה.'))}>${p.committee === 'pending' ? tr('לדחות') : tr('לבטל אישור')}</sw-button>` : nothing}
            ${can && mayApprove(p) ? html`<sw-button size="sm" variant="primary" data-approve ?disabled=${this.busy || m.state !== 'active'}
              @click=${() => void this.run(() => approvePhone(m.id, p.id), tr('הטלפון אושר למצב ועד.'))}>${tr('לאשר')}</sw-button>` : nothing}
          </li>`)}</ul>`
          : html`<p class="hint" data-no-phones>${tr('אין טלפון מחובר למספר של הכרטיס. אחרי שהחבר יתחבר לאפליקציה, אפשר יהיה לאשר אותו כאן.')}</p>`}
      </div>
      ${can ? html`<sw-button slot="footer" variant="danger" data-end ?disabled=${this.busy} @click=${() => { this.ending = m; this.openId = ''; }}>${tr('לסיים חברות')}</sw-button>
        <sw-button slot="footer" data-suspend ?disabled=${this.busy}
          @click=${() => void this.run(() => changeMember(m.id, m.revision, { state: m.state === 'active' ? 'suspended' : 'active' }),
            m.state === 'active' ? tr('החברות הושהתה.') : tr('החברות חודשה.'))}>${m.state === 'active' ? tr('להשהות') : tr('לחדש')}</sw-button>` : nothing}
      <sw-button slot="footer" @click=${() => (this.openId = '')}>${tr('סגירה')}</sw-button>
    </sw-dialog>`;
  }

  private endDialog() {
    const m = this.ending;
    if (!m) return nothing;
    return html`<sw-dialog open heading=${tr('סיום חברות')} @close=${() => (this.ending = null)} data-end-dialog>
      <div class="form"><p>${tr('החברות של {name} תסתיים, ואישורי הטלפונים שלו יבוטלו. הכרטיס נשאר, והפעולה נרשמת ביומן. אפשר להוסיף אותו שוב אחר כך.', { name: m.name })}</p></div>
      <sw-button slot="footer" @click=${() => (this.ending = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="danger" data-end-run @click=${() => { this.ending = null; void this.run(() => endMember(m.id, m.revision), tr('החברות הסתיימה.')); }}>${tr('לסיים')}</sw-button>
    </sw-dialog>`;
  }

  private openAdd() {
    this.note = '';
    this.adding = true;
    this.q = '';
    this.addAs = 'member';
    this.found = null;
    void this.find();
  }

  private queueFind(q: string) {
    this.q = q;
    clearTimeout(this.findTimer);
    this.findTimer = setTimeout(() => void this.find(), 250);
  }

  private async find() {
    const b = this.data?.building_id;
    if (!b) return;
    const mine = ++this.findSeq;
    try {
      const r = await findCards(b, this.q.trim(), FIND_LIMIT);
      if (mine === this.findSeq) this.found = r.rows;
    } catch (err) {
      if (mine === this.findSeq) { this.found = []; this.note = describeError(err); }
    }
  }

  private addDialog() {
    if (!this.adding || !this.data) return nothing;
    const d = this.data;
    const unit = tenantsWord('unit', this.kind);
    const members = new Set(d.members.map((m) => m.card_id));
    const add = (c: TenantResidentRow) => {
      this.adding = false;
      void this.run(() => addMember(d.building_id as string, c.id, this.addAs), tr('נוספה חברות: {name}.', { name: c.name }));
    };
    return html`<sw-dialog open heading=${tr('הוספת חבר')} @close=${() => (this.adding = false)} data-add-dialog>
      <div class="form">
        <sw-field label=${tr('תפקיד בוועד')}>
          <sw-segmented size="sm" label=${tr('תפקיד בוועד')} value=${this.addAs} data-add-capacity
            .options=${CAPACITIES.map((c) => ({ value: c, label: capacityText(c), attrs: { 'data-capacity': c } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => (this.addAs = String(e.detail.value) as Capacity)}></sw-segmented>
        </sw-field>
        <sw-field label=${tr('חיפוש לפי שם או {unit}', { unit })}><input type="search" data-add-search autocomplete="off" .value=${live(this.q)}
          @input=${(e: Event) => this.queueFind((e.target as HTMLInputElement).value)}></sw-field>
        ${this.found === null ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
          : this.found.length ? html`<ul data-add-results>${this.found.map((c) => html`<li class="pick" data-card=${c.id}>
              <span class="who"><b title=${c.name}>${c.name}</b><span>${unit} ${c.unit_label}${c.role && CARD_LABEL_ROLES[c.role] ? ` · ${tr('תווית: {label}', { label: capacityText(CARD_LABEL_ROLES[c.role]) })}` : ''}</span></span>
              ${members.has(c.id) ? html`<span class="tag">${tr('כבר חבר')}</span>`
                : html`<sw-button size="sm" data-add-card ?disabled=${this.busy} @click=${() => add(c)}>${tr('להוסיף')}</sw-button>`}
            </li>`)}</ul>`
            : html`<p class="hint" data-add-none>${tr('לא נמצאו כרטיסים.')}</p>`}
      </div>
      <sw-button slot="footer" @click=${() => (this.adding = false)}>${tr('סגירה')}</sw-button>
    </sw-dialog>`;
  }

  // ------------------------------------------------------------------

  private buildingPicker(d: TenantCommitteeView) {
    if (d.buildings.length < 2) return nothing;
    if (d.buildings.length <= 4) {
      return html`<sw-segmented size="sm" label=${tr('בניין')} value=${d.building_id ?? ''} data-building-pick
        .options=${d.buildings.map((b) => ({ value: b.id, label: b.name, attrs: { 'data-building': b.id } }))}
        @change=${(e: CustomEvent<SegmentedChange>) => this.pickBuilding(String(e.detail.value))}></sw-segmented>`;
    }
    return html`<sw-dropdown dd-size="sm" label=${tr('בניין')} data-building-pick .value=${d.building_id ?? ''}
      .items=${d.buildings.map((b) => ({ id: b.id, label: b.name }))}
      @change=${(e: CustomEvent<DropdownChange>) => this.pickBuilding(e.detail.id)}></sw-dropdown>`;
  }

  render() {
    if (this.forbidden) return html`<sw-state-panel icon="lock" state="empty" forbidden heading=${tr('אין לך הרשאה לנהל את הוועד')}></sw-state-panel>`;
    if (this.error && !this.data) return html`<sw-state-panel state="error" heading=${tr('לא ניתן לטעון את מסך הוועד')} hint=${this.error}
      actionLabel=${tr('נסה שוב')} @action=${() => void this.load()}></sw-state-panel>`;
    const d = this.data;
    if (!d) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    wordsKind(d.kind);
    if (!d.building_id) return html`<sw-state-panel icon="building" state="empty" heading=${tr('אין בניין להצגה')}></sw-state-panel>`;
    const committee = tenantsWord('committee', this.kind);
    const stepText = (s: CommitteeStep) => s === 'committee' ? committee : s === 'powers' ? tr('מה מותר') : tr('פריטים');
    return html`<div class="top">
        ${this.buildingPicker(d)}
        <span class="grow"></span>
        <sw-segmented class="steps" size="sm" label=${tr('שלב')} value=${this.step} data-step-pick
          .options=${COMMITTEE_STEPS.map((s) => ({ value: s, label: stepText(s), attrs: { 'data-step': s } }))}
          @change=${(e: CustomEvent<SegmentedChange>) => (this.step = String(e.detail.value) as CommitteeStep)}></sw-segmented>
      </div>
      ${this.note ? html`<p class="note" role="status" data-committee-note>${this.note}</p>` : nothing}
      <div class="cols" data-step=${this.step}>
        ${this.committeePanel(d)}${this.powersPanel(d)}${this.itemsPanel(d)}
      </div>${this.memberDialog()}${this.endDialog()}${this.addDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-committee': TenantsCommittee;
  }
}
