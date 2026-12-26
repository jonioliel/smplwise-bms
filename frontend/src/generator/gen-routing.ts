import { LitElement, html, nothing } from 'lit';
import { live } from 'lit/directives/live.js';
import '../components/sw-button';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-table';
import '../components/sw-toggle';
import type { TableColumn } from '../components/sw-table';
import '../components/sw-icon';
import '../components/sw-drawer';
import '../components/sw-field';
import '../components/sw-state-panel';
import { getPolicies, previewPolicy, putPolicy, putSettings, putSeverityRouting, resetPolicies, type GenDevice, type PoliciesResponse, type PolicyBodyValue, type PolicyItem, type Severity } from '../api/generator';
import { listUsers, type DirectoryUser } from '../api/access';
import { ApiError, describeError } from '../api/client';
import { GEN, GEN_SETTINGS, genServerWord } from './gen-text';
import { elecCss } from '../electricity/styles';
import { SkinController } from '../design/skin';
import { genCss } from './gen-styles';
import { effectiveRecipients, fill, hasRecipients, routeGroups, routingEmpty } from './gen-logic';
import { grt, grtServer } from '../i18n/generator-routing';
import { counted } from '../i18n/core';
import './gen-escalation';
import { confirmDialog } from '../components/confirm-dialog';
import { conflictBox } from '../components/edit-conflict-box';
import { SharedEdit, type EditFields } from '../components/shared-edit';

// GEN-UNITS-FIELD-2520: the texts of the ACTIVE language (English where the English catalogue has the key, else Hebrew), resolved on read;
// a Hebrew page reads the Hebrew catalogue itself (its output is unchanged)
const G = GEN;
const S = GEN_SETTINGS;
/** an alert type's title in the page language: the server sends the Hebrew and the English (`title_en`) */
const typeTitle = (i: PolicyItem) => genServerWord(i.title, i.title_en);
/** GEN-SENSOR-NAMES-EN-2520: the "requires sensor" names in the page language (the server's `needs_en` beside the Hebrew `needs`) */
const needsText = (i: PolicyItem) => fill(S.needs, { n: genServerWord(i.needs, i.needs_en) ?? '' });
const SEVS: Severity[] = ['critical', 'alert', 'info'];
const DEFAULT_POLICY: PolicyBodyValue = { enabled: true, severity: null, recipients: { roles: [], users: [] }, channels: [], quiet_mode: 'matrix', escalate: false, after_s: 0, escalate_after_s: 0, row_version: 0 };
const chLabel = (c: string) => (S.ch as Record<string, string>)[c] ?? c;
/** CR-CMP2-GEN-REST-2460 (owner N10): a severity in the shared tables is a shared tone chip (the phone list keeps `.sev`) */
const SEV_TONE: Record<Severity, 'bad' | 'warn' | 'info'> = { critical: 'bad', alert: 'warn', info: 'info' };
const sevChip = (s: Severity) => html`<span class="chip" data-tone=${SEV_TONE[s]}>${G.alerts.sev[s]}</span>`;
/** a row of the alert-type matrix: an alert type, or the heading of its group (`grp`) */
type MatrixRow = { key: string; grp?: string; item?: PolicyItem };

interface SevValues { roles: string[]; users: string[]; channels: string[]; delay: string }
const SEV_PARTS: EditFields<SevValues, keyof SevValues> = { roles: { of: ['roles'], list: true }, users: { of: ['users'], list: true }, channels: { of: ['channels'], list: true }, delay: { of: ['delay'] } };

/**
 * הגדרות › תשתיות › גנרטור › ניתוב התראות (CR-031 GEN1): per generator and per alert type - recipients (roles and named users), channels, severity, quiet hours,
 * escalation and the message text with a live preview. The routing STARTS EMPTY (no recipients anywhere) and the screen says so. Types whose sensors the controller
 * does not expose are greyed with the sensor they need and are never emitted; a group with no available type is hidden. These are Arx alert settings only: nothing is
 * ever sent to the controller. The text editor writes `template_he` (a variable whose sensor is missing is dropped from the sentence).
 */
@customElement('gen-routing')
export class GenRouting extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @property({ attribute: false }) device!: GenDevice;
  @state() private data: PoliciesResponse | null = null;
  @state() private phase: 'loading' | 'ready' | 'error' = 'loading';
  @state() private error = '';
  @state() private editing: PolicyItem | null = null;
  @state() private sevEdit: Severity | null = null;
  /** LOST-EDITS-2820: the open drawer, beside what somebody else may save meanwhile; `sevRev` is the version it stands on (0: nothing was set). */
  private sevForm: SharedEdit<SevValues, keyof SevValues> | null = null;
  private sevRev = 0;
  /** The server said that somebody saved meanwhile, and nothing was typed or sent since: only then is the person asked to save again. */
  @state() private sevStale = false;
  @state() private draft: PolicyBodyValue = { ...DEFAULT_POLICY };
  @state() private text = '';
  @state() private users: DirectoryUser[] = [];
  @state() private userQ = '';
  @state() private q = '';
  @state() private busy = false;
  @state() private msg = '';
  @state() private fail = '';
  @state() private tplError = '';
  @state() private previewText = '';
  private seq = 0;
  private previewTimer = 0;

  static styles = [elecCss, genCss];

  protected updated(c: Map<string, unknown>) {
    if (c.has('device')) {
      this.editing = null;
      this.sevEdit = null; // the routing is per generator: never carry an editor, a message or a draft across generators
      this.msg = '';
      this.fail = '';
      this.data = null;
      void this.load();
    }
  }
  connectedCallback() {
    super.connectedCallback();
    void listUsers().then((r) => (this.users = r.users.filter((u) => u.active))).catch(() => undefined);
  }

  private async load() {
    if (!this.device) return;
    const my = ++this.seq;
    this.phase = 'loading';
    try {
      const r = await getPolicies(this.device.id);
      if (my !== this.seq) return;
      this.data = r;
      this.phase = 'ready';
    } catch (e) {
      if (my !== this.seq) return;
      this.error = describeError(e);
      this.phase = 'error';
    }
  }

  private edit(i: PolicyItem) {
    if (!i.available) return;
    this.editing = i;
    this.draft = { ...DEFAULT_POLICY, ...(i.policy ?? {}), recipients: { roles: [...(i.policy?.recipients.roles ?? [])], users: [...(i.policy?.recipients.users ?? [])] }, channels: [...(i.policy?.channels ?? [])] };
    this.text = i.policy?.template_he || i.message;
    this.fail = '';
    this.tplError = '';
    this.previewText = i.message_sample ?? '';
  }
  private tplInput(v: string) {
    this.text = v;
    window.clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => void this.refreshPreview(), 300);
  }
  private async refreshPreview() {
    const i = this.editing;
    if (!i) return;
    try {
      this.previewText = (await previewPolicy(this.device.id, i.key, this.text.trim() || null)).text;
      this.tplError = '';
    } catch (e) {
      this.tplError = this.templateMessage(e);
    }
  }
  private templateMessage(e: unknown): string {
    if (e instanceof ApiError && e.body.code === 'template_invalid') {
      const d = (e.body.details ?? {}) as { unknown?: string[]; allowed?: string[] };
      const bad = (d.unknown ?? []).map((x) => `{${x}}`).join(' ');
      return `${S.tplInvalid}${bad ? `: ${bad}` : ''}${d.allowed?.length ? `. ${S.tplAllowed}: ${d.allowed.map((x) => `{${x}}`).join(' ')}` : ''}`;
    }
    return describeError(e);
  }
  private patch(p: Partial<PolicyBodyValue>) {
    this.draft = { ...this.draft, ...p };
  }
  private toggle(list: string[], v: string): string[] {
    return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
  }

  private async save() {
    const i = this.editing;
    if (!i) return;
    this.busy = true;
    this.fail = '';
    const d = this.draft;
    const body: Record<string, unknown> = { enabled: d.enabled, severity: d.severity ?? i.default_severity, recipients: d.recipients, channels: d.channels, quiet_mode: d.quiet_mode, escalate: d.escalate, escalate_after_s: d.escalate_after_s, row_version: i.policy?.row_version };
    const t = this.text.trim();
    if (t !== (i.policy?.template_he || i.message).trim()) body.template_he = !t || t === i.message.trim() ? null : t;
    try {
      const saved = await putPolicy(this.device.id, i.key, body);
      this.data = { ...this.data!, items: this.data!.items.map((x) => (x.key === i.key ? { ...x, policy: saved } : x)) };
      this.editing = null;
      this.msg = S.routeSaved;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        this.fail = S.conflict;
        await this.load();
      } else if (e instanceof ApiError && e.body.code === 'template_invalid') this.tplError = this.templateMessage(e);
      else this.fail = describeError(e);
    } finally {
      this.busy = false;
    }
  }
  private editSeverity(sev: Severity) {
    const cur = this.data?.severity_defaults?.[sev];
    this.editing = null;
    this.sevEdit = sev;
    this.sevForm = new SharedEdit(SEV_PARTS, this.sevValues(sev));
    this.sevStale = false;
    this.sevRev = cur?.row_version ?? 0;
    this.fail = '';
  }
  private sevValues(sev: Severity): SevValues {
    const cur = this.data?.severity_defaults?.[sev];
    return { roles: cur?.recipients.roles ?? [], users: cur?.recipients.users ?? [], channels: cur?.channels ?? [], delay: String(this.data?.critical_escalate_after_min ?? 5) };
  }
  private sevSet(p: Partial<SevValues>) {
    this.sevForm?.set(p);
    this.sevStale = false;
    this.requestUpdate();
  }
  private sevMeanwhile(form: SharedEdit<SevValues, keyof SevValues>) {
    const label = { roles: S.recRoles, users: S.recUsers, channels: S.channels, delay: grt('criticalDelay') };
    const name = (f: keyof SevValues, id: string) => (f === 'roles' ? this.data?.roles.find((r) => r.id === id)?.label : f === 'users' ? this.users.find((u) => u.id === id)?.name : chLabel(id)) || id;
    return conflictBox(form, { label: (f) => label[f], value: (f, v) => (f === 'delay' ? counted(v.delay, grt('unitMin')) : v[f].map((id) => name(f, id)).join(', ')), disabled: this.busy, refused: this.sevStale, chosen: () => { this.fail = ''; this.requestUpdate(); } });
  }
  private async saveSeverity() {
    const sev = this.sevEdit;
    const form = this.sevForm;
    if (!sev || !form || !this.data || form.both.length) return;
    this.busy = true;
    this.fail = '';
    this.sevStale = false;
    try {
      const { roles, users, channels, delay } = form.draft;
      const minutes = form.changed.includes('delay');
      if (form.changed.some((f) => f !== 'delay')) {
        const saved = await putSeverityRouting(this.device.id, sev, { recipients: { roles, users }, channels, row_version: this.sevRev });
        this.data = { ...this.data, severity_defaults: { ...this.data.severity_defaults, [sev]: saved } };
        form.saved({ roles, users, channels, delay: form.base.delay }, this.sevValues(sev));
        this.sevRev = saved.row_version;
      }
      const m = Math.round(Number(delay));
      if (sev === 'critical' && minutes && Number.isFinite(m) && m >= 1 && m <= 1440) this.data = { ...this.data, critical_escalate_after_min: (await putSettings({ critical_escalate_after_min: m })).critical_escalate_after_min };
      this.sevEdit = null;
      this.msg = grt('saved');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        this.fail = S.conflict;
        const before = this.data;
        await this.load();
        if (this.data !== before && this.sevForm === form) {
          form.moved(this.sevValues(sev));
          this.sevStale = true;
          this.sevRev = this.data.severity_defaults?.[sev]?.row_version ?? 0;
        }
      } else this.fail = describeError(e);
    } finally {
      this.busy = false;
    }
  }
  private async reset() {
    if (!(await confirmDialog({ body: S.confirmReset, danger: true }))) return;
    this.busy = true;
    try {
      await resetPolicies(this.device.id);
      this.msg = S.resetDone;
      await this.load();
    } catch (e) {
      this.fail = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private chips(rec: { roles: string[]; users: string[] }, inherited = false) {
    if (rec.roles.length === 0 && rec.users.length === 0) return html`<span class="mut">${S.noRec}</span>`;
    const names = new Map(this.users.map((u) => [u.id, u.name || u.username]));
    return html`<span class="rec ${inherited ? 'mut' : ''}" part="rec" title=${inherited ? grt('inheritedFrom') : ''}>${rec.roles.map((r) => html`<span part="rec-item">${(S.roleNames as Record<string, string>)[r] ?? r}</span>`)}${rec.users.map((u) => html`<span class="usr" part="rec-item usr">${names.get(u) ?? u}</span>`)}</span>`;
  }
  private recChips(i: PolicyItem) {
    const e = effectiveRecipients(i, this.data?.severity_defaults);
    return this.chips(e, e.inherited);
  }
  private chIconsOf(channels: string[]) {
    const on = new Set(['inbox', ...channels]);
    return this.chList(['inbox', ...(this.data?.severity_channels ?? [])], on);
  }
  /** the channel chips (inbox first, always on): classes for the phone list, parts for the shared tables */
  private chList(all: string[], on: Set<string>) {
    return html`<span class="chs" part="chs">${all.map((c) => html`<span class="ch ${on.has(c) ? 'on' : ''}" part=${on.has(c) ? 'ch on' : 'ch'} title=${c === 'inbox' ? S.inboxAlways : chLabel(c)}>${c === 'inbox' ? html`<sw-icon name="bell" size="14"></sw-icon>` : chLabel(c)}</span>`)}</span>`;
  }
  private chIcons(i: PolicyItem) {
    const p = i.policy;
    const dflt = this.data?.severity_defaults?.[p?.severity ?? i.default_severity];
    const on = new Set(['inbox', ...(p?.channels.length ? p.channels : (dflt?.channels ?? []))]);
    return this.chList(['inbox', ...(this.data?.channels ?? [])], on);
  }

  private severityTable(data: PoliciesResponse) {
    const dflt = data.severity_defaults ?? { critical: null, alert: null, info: null };
    const note = (sev: Severity) => (sev === 'critical' ? html`<span class="t2" data-critical-note>${grt('criticalNote', { n: data.critical_escalate_after_min })}</span>` : nothing);
    // CR-CMP2-GEN-REST-2460 (owner N10): the shared table (module skin data-gen-table); a row opens the severity's default (row-select:
    // a tab stop, Enter / Space, the arrow walk)
    const columns: TableColumn<{ key: Severity }>[] = [
      { key: 'sev', label: S.colSev, kind: 'status', render: (r) => html`${sevChip(r.key)}${note(r.key)}` },
      { key: 'rec', label: S.colRec, render: (r) => this.chips(dflt[r.key]?.recipients ?? { roles: [], users: [] }) },
      { key: 'ch', label: S.colCh, render: (r) => this.chIconsOf(dflt[r.key]?.channels ?? []) },
    ];
    return html`<div class="row"><span class="h3">${grt('defaultsTitle')}</span><span class="mut">${grt('defaultsSub')}</span></div>
      <div class="card flush" data-severity-defaults><sw-table bare data-gen-table data-gen-routing-table rowKey="key" .columns=${columns as unknown as TableColumn[]}
        .rows=${SEVS.map((key) => ({ key }))} .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-severity-row': String(r.key) })}
        @row-select=${(e: CustomEvent<{ id: string }>) => this.editSeverity(e.detail.id as Severity)}></sw-table></div>`;
  }

  private sevDrawer() {
    const sev = this.sevEdit;
    const data = this.data;
    const form = this.sevForm;
    const d = form?.draft;
    const chk = (label: string, on: boolean, fn: () => void) => html`<label class="${on ? 'on' : ''}"><input type="checkbox" .checked=${live(on)} @change=${fn} /> ${label}</label>`;
    const users = this.users.filter((u) => !this.userQ || (u.name || u.username).toLowerCase().includes(this.userQ.toLowerCase()));
    return html`<sw-drawer modal .open=${!!sev} heading=${sev ? fill(grt('editDefault'), { name: G.alerts.sev[sev] }) : ''} @close=${() => (this.sevEdit = null)} data-drawer="severity">
      ${sev && data && form && d ? html`<div class="drawer-body">
        ${this.sevMeanwhile(form)}
        <div class="fld"><label>${S.recRoles}</label><div class="chooser" data-roles>${data.roles.map((r) => chk(r.label, d.roles.includes(r.id), () => this.sevSet({ roles: this.toggle(d.roles, r.id) })))}</div></div>
        ${this.users.length ? html`<div class="fld"><label>${S.recUsers}</label>
          ${this.users.length > 6 ? html`<input type="search" placeholder=${G.history.search} .value=${this.userQ} @input=${(e: Event) => (this.userQ = (e.target as HTMLInputElement).value)} />` : nothing}
          <div class="chooser users" data-users>${users.map((u) => chk(u.name || u.username, d.users.includes(u.id), () => this.sevSet({ users: this.toggle(d.users, u.id) })))}</div></div>` : nothing}
        <div class="fld"><label>${S.channels}</label><div class="chooser" data-channels><label class="on dis"><input type="checkbox" checked disabled /> ${S.inboxAlways}</label>${data.severity_channels.map((c) => chk(chLabel(c), d.channels.includes(c), () => this.sevSet({ channels: this.toggle(d.channels, c) })))}</div></div>
        ${sev === 'critical' ? html`<div class="fld"><label for="crit-min">${grt('criticalDelay')}</label><sw-field style="inline-size:132px" unit=${grt('unitMin')}><input id="crit-min" class="ltr" type="number" min="1" max="1440" .value=${d.delay} @input=${(e: Event) => this.sevSet({ delay: (e.target as HTMLInputElement).value })} data-critical-delay /></sw-field><div class="mut" data-critical-note>${grt('criticalNote', { n: d.delay })}</div></div>` : nothing}
        ${this.fail ? html`<div class="alert err" role="alert"><span class="x">!</span><div>${this.fail}</div></div>` : nothing}
        <div class="row"><sw-button variant="primary" ?disabled=${this.busy || form.both.length > 0} @click=${() => this.saveSeverity()} data-save-severity>${S.save}</sw-button><sw-button @click=${() => (this.sevEdit = null)}>${S.cancel}</sw-button></div>
      </div>` : nothing}</sw-drawer>`;
  }

  private drawer() {
    const i = this.editing;
    const d = this.draft;
    const data = this.data!;
    const ph = data.placeholders ?? {};
    const max = data.template_max ?? 500;
    const critical = (d.severity ?? i?.default_severity) === 'critical';
    const eff = i ? effectiveRecipients({ ...i, policy: { ...d, severity: d.severity ?? i.default_severity } }, data.severity_defaults) : { roles: [], users: [], inherited: true };
    const users = this.users.filter((u) => !this.userQ || (u.name || u.username).toLowerCase().includes(this.userQ.toLowerCase()));
    const chk = (label: string, on: boolean, fn: () => void, dis = false, extra = '') => html`<label class="${on ? 'on' : ''} ${dis ? 'dis' : ''}"><input type="checkbox" .checked=${on} ?disabled=${dis} @change=${fn} /> ${label}${extra ? html` <span class="mut">${extra}</span>` : nothing}</label>`;
    return html`<sw-drawer modal .open=${!!i} heading=${i ? fill(S.editTitle, { name: typeTitle(i) }) : ''} @close=${() => (this.editing = null)} data-drawer="routing">
      ${i ? html`<div class="drawer-body">
        <label class="row"><sw-toggle size="sm" labelHidden in-label label=${S.active} .checked=${d.enabled} @change=${() => this.patch({ enabled: !d.enabled })} data-enabled></sw-toggle> <span>${S.active}</span></label>
        <div class="fld"><label>${S.severity}</label><sw-segmented data-severity value=${d.severity ?? i.default_severity} @change=${(e: CustomEvent<SegmentedChange>) => this.patch({ severity: e.detail.value as Severity })}
          .options=${SEVS.map((s) => ({ value: s, label: G.alerts.sev[s] }))}></sw-segmented></div>
        ${eff.roles.length + eff.users.length > 0 ? nothing : html`<div class="notice warnbox" data-empty-note>${S.routingEmpty}: ${S.routingEmptyShort}</div>`}
        ${hasRecipients(d) || eff.roles.length + eff.users.length === 0 ? nothing : html`<div class="mut" data-inherited>${grt('inheritedFrom')}: ${this.chips(eff, true)}</div>`}
        <div class="fld"><label>${S.recRoles}</label><div class="chooser" data-roles>${data.roles.map((r) => chk(r.label, d.recipients.roles.includes(r.id), () => this.patch({ recipients: { ...d.recipients, roles: this.toggle(d.recipients.roles, r.id) } })))}</div></div>
        ${this.users.length ? html`<div class="fld"><label>${S.recUsers}</label>
          ${this.users.length > 6 ? html`<input type="search" placeholder=${G.history.search} .value=${this.userQ} @input=${(e: Event) => (this.userQ = (e.target as HTMLInputElement).value)} />` : nothing}
          <div class="chooser users" data-users>${users.map((u) => chk(u.name || u.username, d.recipients.users.includes(u.id), () => this.patch({ recipients: { ...d.recipients, users: this.toggle(d.recipients.users, u.id) } })))}</div></div>` : nothing}
        <div class="fld"><label>${S.channels}</label><div class="chooser" data-channels>${chk(S.inboxAlways, true, () => undefined, true)}${data.channels.map((c) => chk(chLabel(c), d.channels.includes(c), () => this.patch({ channels: this.toggle(d.channels, c) })))}${data.channels_reserved.map((c) => chk(chLabel(c), false, () => undefined, true, S.soon))}</div></div>
        <div class="fld"><label>${S.quietHours}</label>${critical ? html`<div class="mut" data-quiet-critical>${grt('criticalQuiet')}</div>` : html`<sw-segmented data-quiet value=${d.quiet_mode} @change=${(e: CustomEvent<SegmentedChange>) => this.patch({ quiet_mode: e.detail.value as 'pass' | 'matrix' | 'hold' })}
          .options=${(data.quiet_modes as ('pass' | 'matrix' | 'hold')[]).map((m) => ({ value: m, label: S.quietLong[m] }))}></sw-segmented>`}</div>
        <div class="fld"><label>${S.escalate}</label>${critical ? html`<div class="mut" data-escalate-critical>${grt('criticalNote', { n: data.critical_escalate_after_min })}</div>` : html`<div class="row"><sw-toggle size="sm" labelHidden label=${S.escalate} .checked=${d.escalate} @change=${() => this.patch({ escalate: !d.escalate })} data-escalate></sw-toggle>
          ${d.escalate ? html`<sw-field style="inline-size:132px" unit=${grt('unitMin')}><input class="ltr" type="number" min="1" aria-label=${grt('escalateAfter')} .value=${String(Math.round((d.escalate_after_s || data.critical_escalate_after_min * 60) / 60))} @change=${(e: Event) => this.patch({ escalate_after_s: Math.max(1, Number((e.target as HTMLInputElement).value) || 1) * 60 })} data-escalate-min /></sw-field> <span class="mut">${grt('escalateUntil')}</span>` : nothing}</div>`}</div>
        <div class="fld"><label for="tpl">${S.message}</label>
          <textarea id="tpl" class="note" dir="rtl" .value=${this.text} maxlength=${max} @input=${(e: Event) => this.tplInput((e.target as HTMLTextAreaElement).value)} data-template></textarea>
          <div class="row mut"><span data-counter>${fill(S.tplCounter, { n: this.text.length, max })}</span><span>${S.tplClip}</span></div>
          <div class="mut vars" data-vars>${S.vars}: ${Object.entries(ph).map(([k, d]) => { const w = grtServer(`ph_${k}`, d); return html`<code title=${w}>{${k}}</code> <span>${w}</span> `; })}<div>${S.tplDetailNote}</div></div>
          ${this.tplError ? html`<div class="alert err" role="alert" data-tpl-error><span class="x">!</span><div>${this.tplError}</div></div>` : nothing}
          <div class="preview" data-preview><div class="mut">${S.preview}</div><b>${typeTitle(i)}</b><div>${this.previewText}</div></div></div>
        ${this.fail ? html`<div class="alert err" role="alert"><span class="x">!</span><div>${this.fail}</div></div>` : nothing}
        <div class="row"><sw-button variant="primary" ?disabled=${this.busy} @click=${() => this.save()} data-save>${S.save}</sw-button><sw-button @click=${() => (this.editing = null)}>${S.cancel}</sw-button><sw-button variant="ghost" @click=${() => { this.text = i.message; void this.refreshPreview(); }} data-restore>${S.tplRestore}</sw-button></div>
      </div>` : nothing}</sw-drawer>`;
  }

  render() {
    if (this.phase === 'loading' && !this.data) return html`<div class="col" data-state="loading"><div class="skl" style="block-size:60px"></div><div class="skl" style="block-size:240px"></div></div>`;
    if (this.phase === 'error' && !this.data) return html`<sw-state-panel state="error" heading=${G.loadError} hint=${this.error} data-state="error"></sw-state-panel>`;
    const data = this.data!;
    const groups = routeGroups(data.groups, data.items);
    const q = this.q.trim().toLowerCase();
    const match = (i: PolicyItem) => !q || typeTitle(i).toLowerCase().includes(q);
    const active = data.items.filter((i) => i.available && (i.policy?.enabled ?? true)).length;
    // CR-CMP2-GEN-REST-2460 (owner N10): the alert-type matrix is the shared table - a group heading row per group (groupHeading), the "on"
    // switch a sw-toggle (it saves at once and never opens the row), the recipient / channel chips the module's look through parts, a
    // type that is off dimmed (part "off"), a type without its sensor muted with the sensor it needs. A row opens the type's editor.
    // CR-CMP2-POLISH-2470: a type without its sensor opens nothing, so its row is still (rowFocusable: no tab stop, no pointer).
    const dim = (on: boolean, v: unknown) => html`<span part=${on ? nothing : 'off'}>${v}</span>`;
    const setOn = async (i: PolicyItem, v: boolean) => {
      try {
        const saved = await putPolicy(this.device.id, i.key, { enabled: v, row_version: i.policy?.row_version });
        this.data = { ...this.data!, items: this.data!.items.map((x) => (x.key === i.key ? { ...x, policy: saved } : x)) };
      } catch (er) {
        this.fail = describeError(er);
        await this.load();
      }
    };
    const sevOf = (i: PolicyItem) => i.policy?.severity ?? i.default_severity;
    const columns: TableColumn<MatrixRow>[] = [
      {
        key: 'on',
        label: S.colOn,
        align: 'center',
        render: ({ item: i }) => {
          const on = i!.available && (i!.policy?.enabled ?? true);
          return html`<sw-toggle .checked=${live(on)} ?disabled=${!i!.available} labelHidden label=${`${S.colOn}: ${typeTitle(i!)}`} data-type-on
            @click=${(e: Event) => e.stopPropagation()} @change=${(e: CustomEvent<{ checked: boolean }>) => void setOn(i!, e.detail.checked)}></sw-toggle>`;
        },
      },
      {
        key: 'title',
        label: S.colAlert,
        render: ({ item: i }) => (i!.available ? dim(i!.policy?.enabled ?? true, html`<span class="t1">${typeTitle(i!)}</span>`) : html`<span class="mut">${typeTitle(i!)}</span><span class="t2" data-needs>${needsText(i!)}</span>`),
      },
      { key: 'sev', label: S.colSev, kind: 'status', render: ({ item: i }) => (i!.available ? dim(i!.policy?.enabled ?? true, sevChip(sevOf(i!))) : nothing) },
      { key: 'rec', label: S.colRec, render: ({ item: i }) => (i!.available ? dim(i!.policy?.enabled ?? true, this.recChips(i!)) : nothing) },
      { key: 'ch', label: S.colCh, render: ({ item: i }) => (i!.available ? dim(i!.policy?.enabled ?? true, this.chIcons(i!)) : nothing) },
      { key: 'quiet', label: S.colQuiet, align: 'center', render: ({ item: i }) => (i!.available ? dim(i!.policy?.enabled ?? true, html`<span class="mut">${S.quiet[i!.policy?.quiet_mode ?? 'matrix']}</span>`) : nothing) },
      {
        key: 'esc',
        label: S.escalateShort,
        align: 'center',
        render: ({ item: i }) =>
          !i!.available
            ? nothing
            : dim(
                i!.policy?.enabled ?? true,
                sevOf(i!) === 'critical'
                  ? html`<span class="chip" data-tone="ok" data-nodot title=${grt('criticalNote', { n: data.critical_escalate_after_min })}>${grt('always')}</span>`
                  : i!.policy?.escalate
                    ? html`<span class="chip" data-tone="ok" data-nodot>v</span>`
                    : html`<span class="mut">-</span>`,
              ),
      },
    ];
    const matrixRows: MatrixRow[] = groups.flatMap((g) => [{ key: `group:${g.key}`, grp: grtServer(`group_${g.key}`, g.title) }, ...g.items.filter(match).map((i) => ({ key: i.key, item: i }))]);
    const matrixHooks = (r: Record<string, unknown>) => {
      const m = r as MatrixRow;
      if (!m.item) return { 'data-group': m.key.slice(6) };
      return { 'data-type': m.item.key, 'data-na': !m.item.available, 'data-off': m.item.available && !(m.item.policy?.enabled ?? true) };
    };
    const phoneRow = (i: PolicyItem) => !i.available
      ? html`<div class="li dis"><div class="grow"><div class="t1">${typeTitle(i)}</div><div class="t2" data-needs>${needsText(i)}</div></div></div>`
      : html`<button class="li" data-type=${i.key} @click=${() => this.edit(i)}><div class="grow"><div class="t1">${typeTitle(i)}</div><div class="t2">${this.recChips(i)}</div><div style="margin-block-start:6px">${this.chIcons(i)}</div></div><span class="sev ${i.policy?.severity ?? i.default_severity}">${G.alerts.sev[i.policy?.severity ?? i.default_severity]}</span></button>`;
    return html`<div class="col" data-gen-routing>
      ${routingEmpty(data.items, data.severity_defaults) ? html`<div class="notice warnbox" data-routing-empty role="status"><sw-icon name="info" size="18"></sw-icon><span><b>${grt('emptyTitle')}.</b> ${grt('emptyCritical', { n: data.critical_escalate_after_min })}</span></div>` : nothing}
      <gen-escalation .minutes=${data.critical_escalate_after_min}></gen-escalation>
      ${this.severityTable(data)}
      <div class="notice"><sw-icon name="info" size="18"></sw-icon><span>${S.routingNote}</span></div>
      <div class="row"><span class="h3">${S.subs.routing}</span><span class="mut">${fill(S.activeCount, { n: active })}${data.total - data.available ? ` · ${fill(S.noSensor, { n: data.total - data.available })}` : ''}</span><div class="sp"></div>
        <input type="search" placeholder=${G.history.search} aria-label=${G.history.search} .value=${this.q} @input=${(e: Event) => (this.q = (e.target as HTMLInputElement).value)} /></div>
      <div class="card flush hide-phone" data-routing-matrix><sw-table bare data-gen-table data-gen-routing-table rowKey="key" .columns=${columns as unknown as TableColumn[]}
        .rows=${matrixRows as unknown as Record<string, unknown>[]} .groupHeading=${(r: Record<string, unknown>) => (r as MatrixRow).grp ?? null} .rowAttrs=${matrixHooks}
        .rowFocusable=${(r: Record<string, unknown>) => !!(r as MatrixRow).item?.available}
        @row-select=${(e: CustomEvent<{ row: MatrixRow }>) => e.detail.row.item && this.edit(e.detail.row.item)}></sw-table></div>
      <div class="list only-phone" style="flex-direction:column">${groups.map((g) => html`<div class="h3">${grtServer(`group_${g.key}`, g.title)}</div>${g.items.filter(match).map(phoneRow)}`)}</div>
      ${this.msg ? html`<div class="mut" role="status" data-saved>${this.msg}</div>` : nothing}${!this.editing && this.fail ? html`<div class="bad" role="alert">${this.fail}</div>` : nothing}
      <div class="row"><sw-button ?disabled=${this.busy} @click=${() => this.reset()} data-reset>${S.reset}</sw-button></div>
      ${this.drawer()}${this.sevDrawer()}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'gen-routing': GenRouting;
  }
}
