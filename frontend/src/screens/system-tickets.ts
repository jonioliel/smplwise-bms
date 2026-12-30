import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { LiveRefresh } from '../tickets/live-refresh';
import '../components/sw-card';
import '../components/sw-page'; // AUDIT30-C-TICKETS (#16, #18): the one page frame
import '../components/sw-tabs';
import '../components/sw-icon';
import '../components/sw-toggle';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-button';
import '../components/sw-state-panel';
import { drawerSettingsRows } from '../tickets/settings-drawer'; // TKUI1: the request drawer's display rows
import { tableMidRow } from '../tickets/settings-table'; // TICKETS-1440-COLUMN-SETTING-2360: the table's medium-width column
import '../tickets/settings-dept';
import '../tickets/public-settings';
import '../tickets/work-calendar-card'; // SLACAL: the working-hours calendar of the ticket timers
import '../tickets/settings-channel'; // slice 5b: ערוץ הודעות
import '../tickets/settings-message-templates'; // slice 5b: תבניות הודעה (D26)
import '../tickets/settings-costs'; // slice 9b: costs (11A.14)
import '../tickets/settings-locations'; // CR-ORG-LOCATIONS: the organisation's locations
import '../tickets/settings-rules'; // TKRULES-291: tickets opened automatically from alerts
import { rlt } from '../tickets/rules-text';
import { loct } from '../tickets/org-locations-text';
import '../tickets/board-settings'; // slice 6: the board's rows (the display tab)
import '../tickets/notify-matrix'; // TKNOTIFMATRIX: the notification matrix and the daily digest
import '../tickets/settings-visits'; // VENDORARRIVAL126B-295: the vendor visits, the "I have arrived" tap and the missed-arrival detector
import { vst } from '../tickets/visits-settings-text';
import type { NotifyDoc } from '../tickets/notify-matrix-model';
import { nmt } from '../i18n/notify-matrix';
import { ct } from '../tickets/cost-text';
import { qst } from '../tickets/rfq-settings-text'; // RFQQSET
import { mtt } from '../tickets/messages-text';
import { ApiError, describeError, patch } from '../api/client';
import { productSettings, invalidateSettings } from '../api/prefs';
import { can, canAnywhere, isApi, insideOnly } from '../api/session';
import { createBinding, revokeBinding } from '../api/access';
import { loadTree } from '../api/catalog';
import { replaceRoute } from '../router';
import { applyTicketsHidden, TICKETS_HANDLERS_HREF } from '../shell/nav';
import { settingsStyles } from '../styles/settings';
import { automationsStyles } from '../styles/automations-glass';
import { mediaPageStyles } from '../styles/media-page';
import { applyAutomationsGlass } from '../styles/glass';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { bidi } from '../i18n/bidi';
import { t } from '../i18n/he';
import {
  ticketsApi, type AdminDepartment, type DeletedDepartment, type DetailMode, type HoldersResponse, type InstallationDefaults, type NameEntries, type NewTicketMode, type SettingsDoc,
  type SettingsPatch, type RfqVendorUploadSettings, type UiSettings,
} from '../api/tickets';
import type { RfqTextKey } from '../tickets/rfq-text';

// RFQ-VENDOR-UPLOAD (contract 19.10): the limit fields and the server's hard caps (the settings document validates them again)
type VuKey = 'max_files' | 'max_uploads' | 'max_image_mb' | 'max_doc_mb' | 'max_total_mb';
const VENDOR_UPLOAD_FIELDS: { key: VuKey; label: RfqTextKey; max: number; mb: boolean }[] = [
  { key: 'max_files', label: 'stVuFiles', max: 10, mb: false }, { key: 'max_uploads', label: 'stVuUploads', max: 30, mb: false },
  { key: 'max_image_mb', label: 'stVuImage', max: 8, mb: true }, { key: 'max_doc_mb', label: 'stVuDoc', max: 10, mb: true },
  { key: 'max_total_mb', label: 'stVuTotal', max: 50, mb: true },
];
import { DEFAULT_TICKET_NAMES, TICKET_GENDERS, TICKET_LANGS, moduleDefault, nameProblem, onTicketNames, renderName, setTicketNames, type TicketLang, type TicketName } from '../tickets/naming';
import { intIn, windowProblem } from '../tickets/durations';
import { rt } from '../tickets/rfq-text'; // CR-RFQ-PAYMENT-SCHEDULE: the RFQ terms card
import { ticketSettingsCss } from '../tickets/settings-styles';
import { SETTINGS_TABS, isSettingsTab, visibleTabs } from '../tickets/settings-tabs';
import { tt, type TicketTextKey } from '../tickets/text';
import { ticketPermLabel } from '../tickets/perm-label';
import '../tickets/board-settings'; // CR-038 slice 6: the D19-D21 rows of the display card
import '../tickets/overview-settings'; // MGRDASH: the manager overview card of the display tab
import { ot } from '../tickets/overview-text';
import type { BoardSettingsDoc } from '../api/tickets-board';
import { dt } from '../tickets/device-text'; // CR-038 slice 3: the D17 row
import { setLongPressMode } from '../tickets/device-entry';
import { dateInputLang, dayText, isoZ } from '../api/day-format';
import { ticketChipSelected } from '../tickets/chip-selected'; // AUDIT30-C-TICKETS: one selected chip look (#4)
import { tr } from '../i18n/msg/system-b';
import '../components/sw-field';

type Tab = (typeof SETTINGS_TABS)[number];
const TABS = SETTINGS_TABS;
const PERMS = ['view', 'create', 'manage', 'external', 'all_departments', 'configure'] as const;
type Perm = (typeof PERMS)[number];
const SENSITIVE_PERMS: readonly Perm[] = ['external', 'all_departments', 'configure'];
type Grant = HoldersResponse['users'][number]['grants'][number];
interface ScopeOption { type: string; id: string; label: string }

/**
 * CR-038 Settings › the tickets module (`#/system/tickets?tab=general|departments|permissions`, section 14.2; the label is the module's
 * configured name, D33).
 *   כללי     the module switch (`tickets.enabled`, system.configure), the module's display name (D33, tickets.configure), the display
 *            settings D18 / D22 and - slice 2 - the installation values the departments fall back to: link lifetime (D5), vendor send
 *            hours (D4) and urgent as critical (D28) (system.configure).
 *   מחלקות   slice 2: the department list and the editor of the chosen one (tickets/settings-dept.ts: details, categories, members,
 *            priorities, the department rules and overrides, the SLA grid, opening templates; tickets.configure - member edits also need
 *            to manage the department or tickets.all_departments, the server's escalation rule).
 *   ערוץ הודעות    slice 5b: the WhatsApp master switch, buttons, the reply window and the e-mail fallback (system.configure;
 *                  tickets/settings-channel.ts); the ticket uses' accounts are shown read-only (Settings › the message channel owns them).
 *   תבניות הודעה   slice 5b: message templates per purpose x language x department with a preview (D26, tickets.configure;
 *                  tickets/settings-message-templates.ts).
 *   הרשאות   "who may": every role with the ticket permissions it carries; the holders by person or by permission (a role, a group, a
 *            personal grant); and the personal grants of D25 (one single-permission built-in role bound to one user through the ordinary
 *            binding route, at a chosen scope and with an optional end date - rbac.assign and the delegation rules decide).
 * While the module is off only the switch is offered (every other tickets route answers 404 by design).
 */
@customElement('system-tickets')
export class SystemTickets extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private tab: Tab = 'general';
  @state() private enabled: boolean | null = null;
  @state() private switching = false;
  @state() private doc: SettingsDoc | null = null;
  @state() private names: (NameEntries & { revision: number }) | null = null;
  @state() private draft: NameEntries | null = null;
  @state() private moreLangs = false;
  @state() private departments: AdminDepartment[] | null = null;
  @state() private deletedDepts: DeletedDepartment[] = [];
  @state() private installation: InstallationDefaults | null = null;
  @state() private selected = '';
  @state() private directory: { users: { id: string; name: string }[]; groups: { id: string; name: string }[] } | null = null;
  @state() private holders: HoldersResponse | null = null;
  @state() private holdersBy: 'person' | 'perm' = 'person';
  @state() private permsFailed = false;
  @state() private grantUser = '';
  @state() private grantScope = 'installation:*';
  @state() private grantUntil = '';
  @state() private scopes: ScopeOption[] | null = null;
  @state() private busy = false;
  @state() private error = '';
  @state() private publicError = ''; // 2.5.3: the failed save of a public-address key, shown in its own card too
  @state() private ok = '';
  @state() private newDept = { name: '', key: '' };
  @state() private instDraft: { sliding?: string; cap?: string; grace?: string; from?: string; to?: string; arrHours?: string; qHours?: string; insHours?: string; lateHours?: string } = {};
  @state() private vuDraft: Partial<Record<VuKey, string>> = {}; // RFQ-VENDOR-UPLOAD: the limit fields being edited
  private okTimer = 0;
  private offNames: (() => void) | null = null;

  /**
   * TKUI6 (2.6.0): the page frame of the automations / multimedia pages - the glass backdrop, a centred tab pill, the title block, the
   * glass cards in two columns (one column below 900 px of the page's own width). The cards are the sw-card of every screen: the host
   * only sets the `--sw-card-*` knobs, which every nested card (the department editor, the channel, template and cost screens, the
   * handler page card) inherits; the rows, segments and inputs follow the `--sw-*` tokens the glass host bridges to its palette.
   */
  static styles = [bubbleChrome, ...automationsStyles, mediaPageStyles, settingsStyles, ticketSettingsCss, css`
    :host {
      --sw-card-bg: var(--mm-sheen), var(--dv-surface);
      --sw-card-radius: var(--sw-r-2xl);
      --sw-card-shadow: var(--dv-shadow-1);
      --sw-card-blur: var(--dv-surface-blur);
      --sw-card-pad: 16px 20px;
      --sw-card-title-fs: var(--sw-fs-lg);
      --sw-card-title-fw: 700;
      --sw-seg-border: transparent;
      --sw-seg-radius: 999px;
      --sw-seg-btn-radius: 999px;
      --sw-seg-track: var(--dv-surface-3);
      --sw-seg-pad: 3px;
      --sw-seg-gap: 2px;
      --sw-seg-h: var(--sw-touch-desktop);
      --sw-seg-divider: 0 solid transparent;
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-key-pad: 14px;
      --sw-seg-fs: var(--sw-fs-md);
      --sw-seg-fw: var(--sw-fw-semibold);
      /* AUDIT30-C-TICKETS (#3, #4, Q3 option 1): the chosen key of every segment on this page (the name's gender, the long press) is
         the Blue Wash pair - in dark the old light thumb under --dv-text read white on white (1:1) */
      --sw-seg-on-bg: var(--sw-accent-soft);
      /* SYS-AUDIT-QUICKFIX-2437 (audit round 30, finding 3): the label on the thumb is the thumb's own ink (--mm-seg-fg-on, POLISH2-295),
         as on every other glass segment - --dv-text is near-white in dark and the chosen tab / gender read white on white (1:1). In
         light both are --dv-text (no change). */
      --sw-seg-on-fg: var(--sw-accent-text);
      --sw-seg-on-shadow: none;
    }
    /* MGRDASH: the "busy" threshold fields of the manager overview card (tickets/overview-settings.ts) */
    .num-in {
      inline-size: 4.5em;
      min-block-size: 36px;
      box-sizing: border-box;
      padding-inline: 10px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--dv-border-strong);
      background: var(--dv-surface-2);
      color: var(--dv-text);
      font: inherit;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .num-in[aria-invalid='true'] {
      border-color: var(--dv-danger);
    }
    .busy-depts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      justify-content: flex-end;
    }
    .busy-dept {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
    }
    .page {
      max-inline-size: 1320px;
      margin-inline: auto;
      inline-size: 100%;
      box-sizing: border-box;
      gap: 16px;
    }
    /* AUDIT30-C-TICKETS (#18): the tabs are the underline row of sw-tabs (the centred sticky glass pill is gone: its chosen tab read
       white on white in dark, finding 3) */
    .stabs {
      display: block;
      min-inline-size: 0;
    }
    /* AUDIT30-C-TICKETS (#16, Q11 option 1): a card's save key shows only when the card has a change; its footer (the hairline and the
       room) goes with it */
    .foot:not(:has(> :not([hidden]))) {
      display: none;
    }
    .sgrid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 18px;
      align-items: start;
      min-inline-size: 0;
    }
    .sgrid.one {
      grid-template-columns: minmax(0, 640px);
    }
    .sgrid > .col {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-inline-size: 0;
    }
    .split,
    .stack {
      max-inline-size: none;
    }
    /* TKSET-POLISH-2331: the tab body is its own size container - the two card columns need ~1000 px of the PAGE (not of the shell
       around it): at 1024 the shell container was still above 900 px while each column was ~420 px, and a row's label broke one word
       per line beside its segmented control. Below 1000 px of the body the cards take one column. */
    .tbody {
      container: tkset / inline-size;
      min-inline-size: 0;
    }
    @container tkset (max-width: 999px) {
      .sgrid,
      .sgrid.one {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    /* a number field keeps its unit on its own line ("24 שעות", never the unit under the field) */
    .unit {
      flex-wrap: nowrap;
    }
    /* the card's own actions in its header (the holders' person / permission switch) instead of a row with an empty label */
    sw-card sw-segmented[slot='actions'] {
      flex: none;
    }
    sw-card[data-card='holders'] {
      --sw-card-head-wrap: wrap;
    }
    /* the permissions matrix: drawn marks instead of text glyphs; "no" is quiet, "yes" carries the success tone */
    .matrix td.yes sw-icon {
      color: var(--sw-success-text);
    }
    .matrix td.no sw-icon {
      color: var(--sw-text-3);
    }
    [data-grant] {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    [data-grant] sw-icon {
      flex: none;
    }
    /* the save receipt and the error of any card: a toast at the bottom of the viewport (the card that was saved may be far below the
       title, where the old inline line sat out of sight). The error stays until it is dismissed or the next action starts. */
    .toast sw-icon {
      flex: none;
      color: var(--sw-success);
    }
    /* A11Y-POLISHED-2342: the bare danger red read 2.8-3.0:1 on the light scheme's toast pill (domus, tesla); the shared failure icon
       recipe of styles/media-page.ts (the danger ink mixed toward the toast's own ink) holds >= 4.3:1 light and >= 3.3:1 dark */
    .toast.bad .ic,
    .toast.bad sw-icon {
      color: color-mix(in srgb, var(--sw-danger) 70%, var(--sw-toast-text));
    }
    .toast .tx {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .toast .x {
      display: inline-grid;
      place-items: center;
      flex: none;
      inline-size: 32px;
      block-size: 32px;
      margin-inline: 4px -8px;
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: inherit;
      cursor: pointer;
      position: relative;
    }
    .toast .x::after {
      content: '';
      position: absolute;
      inset: -6px;
    }
    .toast .x:hover {
      background: color-mix(in srgb, currentColor 12%, transparent);
    }
    .toast .x:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    /* TKNOTIFMATRIX: the picked users / roles of a department's digest (tickets/notify-matrix.ts, light DOM) */
    .nm-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
      justify-content: flex-end;
    }
    .nm-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding-inline: 10px 4px;
      min-block-size: 32px;
      border-radius: 999px;
      background: var(--dv-surface-3);
      color: var(--dv-text);
      font-size: var(--sw-fs-sm);
    }
    .nm-x {
      inline-size: 28px;
      block-size: 28px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: var(--dv-text-2);
      font: inherit;
      cursor: pointer;
    }
    .nm-x:hover {
      background: var(--dv-surface-2);
      color: var(--dv-text);
    }
    details[data-dept-deleted] summary {
      cursor: pointer;
      min-block-size: 44px;
      display: flex;
      align-items: center;
      font-weight: var(--sw-fw-medium);
    }
    .btnlink {
      display: inline-flex;
      align-items: center;
      flex: none;
      min-block-size: 44px;
      padding-inline: 16px;
      border-radius: var(--dv-radius-control);
      border: 1px solid var(--dv-border);
      background: var(--dv-surface-2);
      color: var(--dv-accent-text);
      font-weight: var(--sw-fw-medium);
      text-decoration: none;
    }
    .btnlink:hover {
      border-color: var(--dv-accent);
    }
    @media (max-width: 767px) {
      .page {
        padding: 0 14px 26px;
      }
      /* TKGATEFIX4: the display tab's choices on a phone - the row stacks, so the segmented control takes the line and its options
         share it; an option's text may wrap (the glass sheet's .seg button is nowrap, and "מגירה + מסך מלא" pushed the third option
         13-20 px out of its track at 320 px) */
      [data-display-tab] .row sw-segmented {
        display: flex;
        inline-size: 100%;
      }
      [data-display-tab] .row sw-segmented::part(key) {
        flex: 1 1 0;
        min-inline-size: 0;
        padding-inline: 8px;
        white-space: normal;
        text-align: center;
        line-height: 1.25;
      }
    }
  `, ticketChipSelected];

  connectedCallback() {
    super.connectedCallback();
    applyAutomationsGlass(this);
    this.readTab();
    window.addEventListener('hashchange', this.onHash);
    this.offNames = onTicketNames(() => this.requestUpdate());
    this.live.start();
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('hashchange', this.onHash);
    window.clearTimeout(this.okTimer);
    this.live.stop();
    this.offNames?.();
  }

  /** 2.5.5: the departments and the holders are re-read quietly while the tab is open (a change made by someone else shows without a reload). */
  private live = new LiveRefresh(() => {
    if (!this.enabled || this.busy) return;
    if (this.tab === 'departments') void this.loadDepartments().catch(() => undefined);
    else if (this.tab === 'permissions' && this.holders) void ticketsApi().holders().then((h) => (this.holders = h)).catch(() => undefined);
  });

  private onHash = () => {
    if (window.location.hash.startsWith('#/system/tickets')) {
      const before = this.tab;
      this.readTab();
      if (before !== this.tab) void this.loadTab();
    }
  };

  private readTab(): void {
    const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab');
    // owner request 2026-10-14: "ספקים ואנשי קשר" left Settings for the area's "מטפלים וספקים" page - the old address still lands there
    if (q === 'contacts') {
      queueMicrotask(() => window.location.replace(`${TICKETS_HANDLERS_HREF}?seg=vendors`));
      return;
    }
    this.tab = isSettingsTab(q) ? q : 'general';
  }

  /** The tab list is a roving-focus group: the arrow keys (the text direction decides which way is forward), Home and End. */
  private setTab(id: string): void {
    this.tab = TABS.includes(id as Tab) ? (id as Tab) : 'general';
    replaceRoute('/system/tickets', this.tab === 'general' ? undefined : new URLSearchParams({ tab: this.tab }));
    void this.loadTab();
  }

  private say(text: string): void {
    this.ok = text;
    this.error = '';
    window.clearTimeout(this.okTimer);
    this.okTimer = window.setTimeout(() => (this.ok = ''), 3000);
  }

  private fail(e: unknown): void {
    this.ok = '';
    this.error = typeof e === 'string' ? e : describeError(e);
  }

  // ---------------------------------------------------------------- loading

  private async load(): Promise<void> {
    this.error = '';
    try {
      if (isApi()) {
        const ps = await productSettings(true);
        this.enabled = String((ps as unknown as Record<string, unknown>)['tickets.enabled'] ?? 'false') === 'true';
      } else {
        this.enabled = true;
      }
    } catch (e) {
      this.enabled = false;
      this.fail(e);
    }
    if (this.enabled) await this.loadTab();
  }

  private async loadDepartments(): Promise<void> {
    const r = await ticketsApi().departments();
    this.departments = r.departments;
    this.deletedDepts = r.deleted ?? [];
    this.installation = r.installation ?? null;
    if (!r.departments.some((d) => d.id === this.selected)) this.selected = r.departments[0]?.id ?? '';
  }

  private async loadTab(): Promise<void> {
    if (!this.enabled) return;
    try {
      if (this.tab === 'general') {
        const m = await ticketsApi().module();
        this.names = { ...m.name, revision: m.name_revision };
        if (!this.draft) this.draft = structuredClone(m.name);
        if (!isApi() || can('system.configure')) this.doc = await ticketsApi().settings();
      } else if (this.tab === 'departments') {
        await this.loadDepartments();
        if (!this.directory) this.directory = await ticketsApi().directory();
      } else if (this.tab === 'display') {
        if (!isApi() || can('system.configure')) this.doc = await ticketsApi().settings();
      } else if (this.tab === 'channel' || this.tab === 'messages' || this.tab === 'costs' || this.tab === 'locations' || this.tab === 'rules') {
        // slice 5b: the components load their own data (tickets/settings-channel.ts, tickets/settings-message-templates.ts)
      } else {
        this.permsFailed = false;
        this.error = '';
        this.holders = await ticketsApi().holders();
        if (!this.directory) this.directory = await ticketsApi().directory();
        if (!this.scopes) void this.loadScopes();
      }
    } catch (e) {
      if (this.tab === 'permissions') {
        this.permsFailed = true; // the tab shows an error state with "try again" instead of loading forever
        console.error('tickets permissions tab: load failed', e instanceof ApiError ? `api ${e.status}` : e instanceof Error ? e.name : typeof e);
      }
      if (e instanceof ApiError && e.status === 403) this.error = tt('setNoPermission');
      else this.fail(e);
    }
  }

  private async loadScopes(): Promise<void> {
    const out: ScopeOption[] = [{ type: 'installation', id: '*', label: tt('permScopeAll') }];
    try {
      const tree = await loadTree();
      for (const s of tree.sites) {
        out.push({ type: 'site', id: s.id, label: s.name });
        for (const b of s.buildings ?? []) {
          out.push({ type: 'building', id: b.id, label: `${s.name} ‹ ${b.name}` });
          for (const f of b.floors ?? []) out.push({ type: 'floor', id: f.id, label: `${s.name} ‹ ${b.name} ‹ ${f.name}` });
        }
      }
    } catch {
      // the installation scope alone (the tree is optional here)
    }
    this.scopes = out;
  }

  // ---------------------------------------------------------------- the switch, the name, the display, the installation values

  private async setEnabled(on: boolean): Promise<void> {
    this.switching = true;
    this.error = '';
    try {
      if (isApi()) {
        await patch('settings', { 'tickets.enabled': String(on) });
        invalidateSettings();
      }
      this.enabled = on;
      applyTicketsHidden({ 'tickets.enabled': String(on) }); // the area appears / leaves the navigation at once
      this.say(tt('setSaved'));
      if (on) await this.loadTab();
    } catch (e) {
      this.fail(e);
    } finally {
      this.switching = false;
    }
  }

  private nameError(lang: TicketLang, field: 'one' | 'many' | 'module'): string {
    const v = this.draft?.[lang][field] ?? '';
    if (field === 'module' && !v.trim()) return ''; // optional: empty = derived from the item names
    const code = nameProblem(v);
    return code ? tt(`nameErr_${code}` as TicketTextKey) : '';
  }

  private setName(lang: TicketLang, p: Partial<TicketName>): void {
    if (!this.draft) return;
    this.draft = { ...this.draft, [lang]: { ...this.draft[lang], ...p } };
  }

  private async saveName(): Promise<void> {
    const d = this.draft;
    if (!d || this.busy) return;
    for (const lang of TICKET_LANGS) if (this.nameError(lang, 'one') || this.nameError(lang, 'many') || this.nameError(lang, 'module')) return;
    this.busy = true;
    this.error = '';
    try {
      const doc = await ticketsApi().saveName(this.names?.revision ?? 0, d);
      this.names = doc;
      const { revision: _r, ...entries } = doc;
      this.draft = structuredClone(entries) as NameEntries;
      setTicketNames(entries); // D33: every screen, the navigation and the settings index follow at once
      this.say(tt('setSaved'));
    } catch (e) {
      this.fail(e);
      if (e instanceof ApiError && e.status === 409) {
        const m = await ticketsApi().module().catch(() => null);
        if (m) this.names = { ...m.name, revision: m.name_revision };
      }
    } finally {
      this.busy = false;
    }
  }

  private async saveDoc(p: SettingsPatch, after?: () => void): Promise<void> {
    if (!this.doc || this.busy) return;
    this.busy = true;
    this.error = ''; // TKSET-POLISH-2331: a new save clears the previous failure's toast
    const isPublic = p.public !== undefined;
    if (isPublic) this.publicError = '';
    try {
      this.doc = await ticketsApi().saveInstallation(this.doc.revision, p);
      after?.();
      this.say(tt('setSaved'));
    } catch (e) {
      this.fail(e);
      if (isPublic) this.publicError = this.error;
      if (e instanceof ApiError && e.status === 409) this.doc = await ticketsApi().settings().catch(() => this.doc);
    } finally {
      this.busy = false;
    }
  }

  /** CR-038 slice 3, D17: what a long press on a device opens - the device window (default) or the short opaque menu. */
  private longPressRow(): TemplateResult {
    const cur = this.doc?.device_long_press ?? 'sheet';
    return html`<div class="row" data-long-press><span class="lbl">${dt('setLongPress')}<span class="muted">${dt('setLongPressSub')}</span></span>
      <sw-segmented radio label=${dt('setLongPress')} value=${cur} ?disabled=${this.busy} @change=${(e: CustomEvent<SegmentedChange>) => void this.saveLongPress(e.detail.value as 'sheet' | 'menu')}
        .options=${(['sheet', 'menu'] as const).map((v) => ({ value: v, label: dt(`lp_${v}`), attrs: { 'data-long-press-mode': v } }))}></sw-segmented></div>`;
  }

  private async saveLongPress(mode: 'sheet' | 'menu'): Promise<void> {
    if (!this.doc || this.doc.device_long_press === mode) return;
    // this tab follows at once; everyone else with their next /me
    await this.saveDoc({ device_long_press: mode }, () => setLongPressMode(this.doc?.device_long_press ?? mode));
  }


  private nameRow(lang: TicketLang): TemplateResult {
    const e = this.draft?.[lang] ?? DEFAULT_TICKET_NAMES[lang];
    const editable = !isApi() || can('tickets.configure');
    const oneErr = this.nameError(lang, 'one');
    const manyErr = this.nameError(lang, 'many');
    const moduleErr = this.nameError(lang, 'module');
    const genders = TICKET_GENDERS[lang].filter(Boolean);
    return html`<div class="names" data-name-lang=${lang} dir=${lang === 'en' || lang === 'ru' ? 'ltr' : 'rtl'}>
      <label>${tt('setNameModule')}<input class="in" maxlength="30" data-name-module=${lang} aria-invalid=${String(!!moduleErr)} ?disabled=${!editable} .value=${e.module ?? ''} @input=${(ev: Event) => this.setName(lang, { module: (ev.target as HTMLInputElement).value })} />${moduleErr ? html`<span class="field-error">${moduleErr}</span>` : nothing}</label>
      <label>${tt('setNameOne')}<input class="in" maxlength="30" data-name-one=${lang} aria-invalid=${String(!!oneErr)} ?disabled=${!editable} .value=${e.one} @input=${(ev: Event) => this.setName(lang, { one: (ev.target as HTMLInputElement).value })} />${oneErr ? html`<span class="field-error">${oneErr}</span>` : nothing}</label>
      <label>${tt('setNameMany')}<input class="in" maxlength="30" data-name-many=${lang} aria-invalid=${String(!!manyErr)} ?disabled=${!editable} .value=${e.many} @input=${(ev: Event) => this.setName(lang, { many: (ev.target as HTMLInputElement).value })} />${manyErr ? html`<span class="field-error">${manyErr}</span>` : nothing}</label>
      ${genders.length ? html`<label>${tt('setNameGender')}<sw-segmented radio label=${tt('setNameGender')} value=${e.gender ?? ''} ?disabled=${!editable}
        @change=${(ev: CustomEvent<SegmentedChange>) => this.setName(lang, { gender: ev.detail.value as (typeof genders)[number] })}
        .options=${genders.map((g) => ({ value: g, label: tt(`setGender_${g}` as TicketTextKey), attrs: { 'data-name-gender': `${lang}:${g}` } }))}></sw-segmented></label>` : html`<span></span>`}
    </div>`;
  }

  /** slice 2: the link lifetime card (D5) - the values every department without its own override uses. */
  private linksCard(doc: SettingsDoc): TemplateResult {
    const links = doc.links ?? { sliding_days: 14, cap_days: 90, grace_hours: 24 };
    const d = this.instDraft;
    const raw = { sliding: d.sliding ?? String(links.sliding_days), cap: d.cap ?? String(links.cap_days), grace: d.grace ?? String(links.grace_hours) };
    const sliding = intIn(raw.sliding, 1, 90);
    const cap = intIn(raw.cap, 7, 365);
    const grace = intIn(raw.grace, 0, 168);
    const err = Number.isNaN(sliding) || Number.isNaN(cap) || Number.isNaN(grace) ? 'range' : cap < sliding ? 'below_sliding' : null;
    const dirty = sliding !== links.sliding_days || cap !== links.cap_days || grace !== links.grace_hours;
    const row = (key: 'sliding' | 'cap' | 'grace', label: TicketTextKey, sub: TicketTextKey, unit: TicketTextKey, lo: number, hi: number, bad: boolean) => html`
      <div class="row"><span class="lbl">${tt(label)}<span class="muted">${tt(sub)}</span></span>
        <span class="unit"><input class="in num" type="number" min=${lo} max=${hi} data-inst-link=${key} aria-label=${tt(label)} aria-invalid=${String(bad)} .value=${raw[key]}
          @input=${(e: Event) => (this.instDraft = { ...this.instDraft, [key]: (e.target as HTMLInputElement).value })} /><span class="muted">${tt(unit)}</span></span></div>`;
    return html`<sw-card heading=${tt('setLinksCard')} data-card="links">
      ${row('sliding', 'setLinksSliding', 'setLinksSlidingSub', 'unit_d', 1, 90, Number.isNaN(sliding) || err === 'below_sliding')}
      ${row('cap', 'setLinksCap', 'setLinksCapSub', 'unit_d', 7, 365, Number.isNaN(cap) || err === 'below_sliding')}
      ${row('grace', 'setLinksGrace', 'setLinksGraceSub', 'unit_h', 0, 168, Number.isNaN(grace))}
      <div class="foot"><sw-button variant="primary" size="sm" data-inst-links-save ?hidden=${!dirty} ?disabled=${!dirty || !!err || this.busy}
        @click=${() => void this.saveDoc({ links: { sliding_days: sliding, cap_days: cap, grace_hours: grace } }, () => (this.instDraft = { ...this.instDraft, sliding: undefined, cap: undefined, grace: undefined }))}>${tt('save')}</sw-button>
        ${err ? html`<span class="field-error">${tt(`err_${err}` as TicketTextKey)}</span>` : nothing}</div>
    </sw-card>`;
  }

  /** slice 2: vendor send hours (D4) and urgent as critical (D28). */
  private hoursCard(doc: SettingsDoc): TemplateResult {
    const hours = doc.send_hours ?? { from: '07:00', to: '21:00' };
    const from = this.instDraft.from ?? hours.from;
    const to = this.instDraft.to ?? hours.to;
    const err = windowProblem(from, to);
    const dirty = from !== hours.from || to !== hours.to;
    return html`<sw-card heading=${tt('setHoursCard')} data-card="hours">
      <div class="row"><span class="lbl">${tt('setHoursRow')}<span class="muted">${tt('setHoursRowSub')}</span></span>
        <span class="end"><input class="in time" type="time" lang=${dateInputLang()} data-inst-hours="from" aria-label=${tt('setHoursRow')} aria-invalid=${String(!!err)} .value=${from} @input=${(e: Event) => (this.instDraft = { ...this.instDraft, from: (e.target as HTMLInputElement).value })} />
          <span class="muted">${tt('hoursTo')}</span>
          <input class="in time" type="time" lang=${dateInputLang()} data-inst-hours="to" aria-label=${`${tt('setHoursRow')} · ${tt('hoursTo')}`} aria-invalid=${String(!!err)} .value=${to} @input=${(e: Event) => (this.instDraft = { ...this.instDraft, to: (e.target as HTMLInputElement).value })} /></span></div>
      <div class="row"><span class="lbl">${tt('setUrgent')}<span class="muted">${tt('setUrgentSub')}</span></span>
        <sw-toggle controlled label=${tt('setUrgent')} labelHidden .checked=${doc.urgent_is_critical ?? true} ?disabled=${this.busy} data-inst-urgent
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveDoc({ urgent_is_critical: e.detail.checked })}></sw-toggle></div>
      <!-- TKSET-POLISH-2331: the hours' save sits in the card's footer like the link card's (it saves the two time fields only; the switch saves at once) -->
      <div class="foot"><sw-button size="sm" variant="primary" data-inst-hours-save ?hidden=${!dirty} ?disabled=${!dirty || !!err || this.busy}
          @click=${() => void this.saveDoc({ send_hours: { from, to } }, () => (this.instDraft = { ...this.instDraft, from: undefined, to: undefined }))}>${tt('save')}</sw-button>
        ${err ? html`<span class="field-error">${tt(`err_${err}` as TicketTextKey)}</span>` : nothing}</div>
    </sw-card>`;
  }

  /** CR-RFQ-PAYMENT-SCHEDULE: the installation switch (default OFF) and the reminder delay of the arrival confirmation. */
  private rfqTermsCard(doc: SettingsDoc): TemplateResult {
    const on = doc.rfq?.schedule_arrival === true;
    const hours = doc.rfq?.arrival_reminder_hours ?? 24;
    const raw = this.instDraft.arrHours ?? String(hours);
    const n = intIn(raw, 0, 168);
    const qHours = doc.rfq?.question_reminder_hours ?? 24;
    const qRaw = this.instDraft.qHours ?? String(qHours);
    const qn = intIn(qRaw, 0, 168);
    const qAll = doc.rfq?.question_badge_all_viewers === true;
    return html`<sw-card heading=${rt('stRfqCard')} data-card="rfq-terms">
      <div class="row"><span class="lbl">${rt('stScheduleArrival')}<span class="muted">${rt('stScheduleArrivalSub')}</span></span>
        <sw-toggle controlled label=${rt('stScheduleArrival')} labelHidden .checked=${on} ?disabled=${this.busy} data-inst-schedule-arrival
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveDoc({ rfq: { schedule_arrival: e.detail.checked } })}></sw-toggle></div>
      <div class="row"><span class="lbl">${rt('stArrivalHours')}<span class="muted">${rt('stArrivalHoursSub')}</span></span>
        <span class="unit"><input class="in num" type="number" min="0" max="168" data-inst-arrival-hours aria-label=${rt('stArrivalHours')} aria-invalid=${String(Number.isNaN(n))} .value=${raw}
          @input=${(e: Event) => (this.instDraft = { ...this.instDraft, arrHours: (e.target as HTMLInputElement).value })} /><span class="muted">${tt('unit_h')}</span>
          <sw-button size="sm" variant="primary" data-inst-arrival-save ?hidden=${n === hours} ?disabled=${Number.isNaN(n) || n === hours || this.busy}
            @click=${() => void this.saveDoc({ rfq: { arrival_reminder_hours: n } }, () => (this.instDraft = { ...this.instDraft, arrHours: undefined }))}>${tt('save')}</sw-button></span></div>
      <div class="row"><span class="lbl">${qst('qReminder')}<span class="muted">${qst('qReminderSub')}</span></span>
        <span class="unit"><input class="in num" type="number" min="0" max="168" data-inst-question-hours aria-label=${qst('qReminder')} aria-invalid=${String(Number.isNaN(qn))} .value=${qRaw}
          @input=${(e: Event) => (this.instDraft = { ...this.instDraft, qHours: (e.target as HTMLInputElement).value })} /><span class="muted">${tt('unit_h')}</span>
          <sw-button size="sm" variant="primary" data-inst-question-save ?hidden=${qn === qHours} ?disabled=${Number.isNaN(qn) || qn === qHours || this.busy}
            @click=${() => void this.saveDoc({ rfq: { question_reminder_hours: qn } }, () => (this.instDraft = { ...this.instDraft, qHours: undefined }))}>${tt('save')}</sw-button></span></div>
      <div class="row"><span class="lbl">${qst('qBadgeAll')}<span class="muted">${qst('qBadgeAllSub')}</span></span>
        <sw-toggle controlled label=${qst('qBadgeAll')} labelHidden .checked=${qAll} ?disabled=${this.busy} data-inst-question-badge-all
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveDoc({ rfq: { question_badge_all_viewers: e.detail.checked } })}></sw-toggle></div>
      ${this.instalmentHoursRow(doc)}
      ${this.awardNoticeRow(doc)}
      ${this.lateHoursRow(doc)}
    </sw-card>`;
  }

  /** CR-AWARD-NOTICE (owner 2026-10-17): the "late" tag threshold of a postponement notice (default 24 h, 0-720; 0 = only after the start). */
  private lateHoursRow(doc: SettingsDoc): TemplateResult {
    const hours = doc.rfq?.postpone_late_hours ?? 24;
    const raw = this.instDraft.lateHours ?? String(hours);
    const n = intIn(raw, 0, 720);
    return html`<div class="row"><span class="lbl">${qst('ppLateHours')}<span class="muted">${qst('ppLateHoursSub')}</span></span>
      <span class="unit"><input class="in num" type="number" min="0" max="720" data-inst-postpone-late aria-label=${qst('ppLateHours')}
        aria-invalid=${String(Number.isNaN(n))} .value=${raw}
        @input=${(e: Event) => (this.instDraft = { ...this.instDraft, lateHours: (e.target as HTMLInputElement).value })} /><span class="muted">${tt('unit_h')}</span>
        <sw-button size="sm" variant="primary" data-inst-postpone-late-save ?hidden=${n === hours} ?disabled=${Number.isNaN(n) || n === hours || this.busy}
          @click=${() => void this.saveDoc({ rfq: { postpone_late_hours: n } }, () => (this.instDraft = { ...this.instDraft, lateHours: undefined }))}>${tt('save')}</sw-button></span></div>`;
  }

  /** CR-AWARD-NOTICE (contract 20.16): how the "approved and binding" notice reaches the selected vendor - confirm (default) | auto | off. */
  private awardNoticeRow(doc: SettingsDoc): TemplateResult {
    const mode = doc.rfq?.award_notice ?? 'confirm';
    return html`<div class="row"><span class="lbl">${qst('anSetting')}<span class="muted">${qst('anSettingSub')}</span></span>
      <sw-field><select class="in" data-inst-award-notice aria-label=${qst('anSetting')} ?disabled=${this.busy}
        @change=${(e: Event) => {
          const el = e.target as HTMLSelectElement;
          // FIX-SA3-2571 (SA3-12 item 2): after the save the control shows the stored value (the new one, or the old one after a refusal)
          void this.saveDoc({ rfq: { award_notice: el.value as 'confirm' | 'auto' | 'off' } }).then(() => (el.value = this.doc?.rfq?.award_notice ?? 'confirm'));
        }}>
        ${(['confirm', 'auto', 'off'] as const).map((m) => html`<option value=${m} ?selected=${mode === m}>${qst(`anMode_${m}`)}</option>`)}
      </select></sw-field></div>`;
  }

  /** RFQPAY2 (owner 2026-10-17): hours between two reminders of the same overdue instalments (default 24; 0 = once only). */
  private instalmentHoursRow(doc: SettingsDoc): TemplateResult {
    const hours = doc.rfq?.instalment_reminder_hours ?? 24;
    const raw = this.instDraft.insHours ?? String(hours);
    const n = intIn(raw, 0, 168);
    return html`<div class="row"><span class="lbl">${rt('stInstalmentHours')}<span class="muted">${rt('stInstalmentHoursSub')}</span></span>
      <span class="unit"><input class="in num" type="number" min="0" max="168" data-inst-instalment-hours aria-label=${rt('stInstalmentHours')}
        aria-invalid=${String(Number.isNaN(n))} .value=${raw}
        @input=${(e: Event) => (this.instDraft = { ...this.instDraft, insHours: (e.target as HTMLInputElement).value })} /><span class="muted">${tt('unit_h')}</span>
        <sw-button size="sm" variant="primary" data-inst-instalment-save ?hidden=${n === hours} ?disabled=${Number.isNaN(n) || n === hours || this.busy}
          @click=${() => void this.saveDoc({ rfq: { instalment_reminder_hours: n } }, () => (this.instDraft = { ...this.instDraft, insHours: undefined }))}>${tt('save')}</sw-button></span></div>`;
  }

  private generalTab(): TemplateResult {
    const mayConfigure = !isApi() || can('system.configure');
    const mayName = !isApi() || can('tickets.configure');
    // owner 2026-10-14: the directory left Settings for the area's "מטפלים וספקים" page - a link card here (its readers only)
    const mayHandlers = !isApi() || can('tickets.configure') || canAnywhere('tickets.manage');
    const he = this.draft?.he ?? DEFAULT_TICKET_NAMES.he;
    const dirty = !!this.draft && !!this.names && TICKET_LANGS.some((l) => JSON.stringify(this.draft?.[l]) !== JSON.stringify(this.names?.[l]));
    const heOne = he.one || DEFAULT_TICKET_NAMES.he.one;
    const heMany = he.many || DEFAULT_TICKET_NAMES.he.many;
    const preview = ['{module}', '{ticket} {f:חדשה|m:חדש}', '{the_tickets} {f:פתוחות|m:פתוחים}'].map((tpl) => renderName(tpl, { one: heOne, many: heMany, gender: he.gender, module: he.module?.trim() || moduleDefault('he', heOne, heMany) })); // i18n-keep: Hebrew name templates rendered by renderName for the Hebrew preview
    const moduleCard = html`<sw-card heading=${tt('setModuleCard')} data-card="module">
        <div class="row"><span class="lbl">${tt('setModuleSwitch')}<span class="muted">${tt('setModuleSwitchSub')}</span></span>
          <sw-toggle controlled label=${tt('setModuleSwitch')} labelHidden .checked=${!!this.enabled} ?disabled=${!mayConfigure || this.switching} data-tickets-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => void this.setEnabled(e.detail.checked)}></sw-toggle></div>
        ${this.enabled && this.draft ? html`<div class="row stack" data-name-editor>
          <span class="lbl">${tt('setName')}<span class="muted">${tt('setNameSub')}</span></span>
          ${this.nameRow('he')}
          <div class="preview" data-name-preview aria-label=${tt('setNamePreview')}>${preview.map((p) => html`<span class="tag acc">${bidi(p)}</span>`)}</div>
          <div class="chipsrow"><button type="button" class="rc" aria-pressed=${String(this.moreLangs)} data-name-more @click=${() => (this.moreLangs = !this.moreLangs)}>${tt('setNameOtherLangs')}</button></div>
          ${this.moreLangs ? TICKET_LANGS.filter((l) => l !== 'he').map((l) => html`<div class="lang">${tt(`lang_${l}` as TicketTextKey)}</div>${this.nameRow(l)}`) : nothing}
          ${mayName ? html`<div class="foot"><sw-button variant="primary" size="sm" data-name-save ?hidden=${!dirty} ?disabled=${!dirty || this.busy} @click=${() => void this.saveName()}>${tt('save')}</sw-button>
            <sw-button size="sm" variant="ghost" data-name-default ?disabled=${this.busy} @click=${() => (this.draft = structuredClone(DEFAULT_TICKET_NAMES) as NameEntries)}>${tt('setNameDefault')}</sw-button></div>` : nothing}
        </div>` : nothing}
        ${!this.enabled ? html`<div class="row"><span class="muted" data-module-off>${tt('setModuleOff')}</span></div>` : nothing}
      </sw-card>`;
    const handlersCard = this.enabled && mayHandlers ? html`<sw-card heading=${tt('setHandlersCard')} data-card="handlers-link">
        <div class="row"><span class="lbl">${tt('hdSeg_handlers')} · ${tt('hdSeg_vendors')} · ${tt('hdSeg_contacts')}</span>
          <a class="btnlink" href=${TICKETS_HANDLERS_HREF} data-to-handlers>${tt('setHandlersOpen')}</a></div>
      </sw-card>` : nothing;
    if (!(this.enabled && this.doc && mayConfigure)) return html`<div class="sgrid one" data-settings-cols><div class="col">${moduleCard}${handlersCard}</div></div>`;
    return html`<div class="sgrid" data-settings-cols>
      <div class="col">
        ${moduleCard}
        ${handlersCard}
        <tickets-public-card .doc=${this.doc} ?busy=${this.busy} ?remote=${insideOnly('tickets_address')} .saveError=${this.publicError} @save-doc=${(e: CustomEvent<{ patch: SettingsPatch }>) => void this.saveDoc(e.detail.patch)}
          @notice=${this.onNotice}></tickets-public-card>
      </div>
      <div class="col">
        ${this.linksCard(this.doc)}
        ${this.hoursCard(this.doc)}
        ${isApi() && mayConfigure ? html`<sw-card heading=${nmt('card')} data-card="notify-matrix">
          <ticket-notify-matrix .doc=${this.doc as unknown as { revision: number; notify?: NotifyDoc }} ?disabled=${this.busy} @doc-changed=${(e: CustomEvent<SettingsDoc>) => { this.doc = e.detail; this.say(tt('setSaved')); }}></ticket-notify-matrix>
        </sw-card>` : nothing}
        <tickets-work-calendar-card .doc=${this.doc} ?busy=${this.busy} @save-doc=${(e: CustomEvent<{ patch: SettingsPatch }>) => void this.saveDoc(e.detail.patch)}></tickets-work-calendar-card>
        ${isApi() && mayConfigure ? html`<sw-card heading=${vst('card')} data-card="visits-settings">
          <ticket-visits-settings .doc=${this.doc as unknown as { revision: number }} ?disabled=${this.busy} @doc-changed=${(e: CustomEvent<SettingsDoc>) => { this.doc = e.detail; this.say(tt('setSaved')); }}></ticket-visits-settings>
        </sw-card>` : nothing}
        ${this.rfqTermsCard(this.doc)}
        ${this.vendorUploadsCard(this.doc)}
      </div>
    </div>`;
  }

  /** RFQ-VENDOR-UPLOAD (contract 19.10): the vendors' files switch (OFF by default) and the limits per vendor per request - each field
   * is bounded by the server's hard cap (the server validates again and enforces the caps whatever is stored). */
  private vendorUploadsCard(doc: SettingsDoc): TemplateResult {
    const vu = doc.rfq?.vendor_uploads;
    const cur = { max_files: vu?.max_files ?? 5, max_uploads: vu?.max_uploads ?? 10, max_image_mb: vu?.max_image_mb ?? 8, max_doc_mb: vu?.max_doc_mb ?? 10,
      max_total_mb: vu?.max_total_mb ?? 20 };
    const fields = VENDOR_UPLOAD_FIELDS.map((f) => {
      const raw = this.vuDraft[f.key] ?? String(cur[f.key]);
      return { ...f, raw, n: intIn(raw, 1, f.max) };
    });
    const bad = fields.some((f) => Number.isNaN(f.n)) || (fields[1].n < fields[0].n);
    const dirty = fields.some((f) => f.n !== cur[f.key]);
    const patch = Object.fromEntries(fields.map((f) => [f.key, f.n])) as Partial<RfqVendorUploadSettings>;
    return html`<sw-card heading=${rt('stVendorUploads')} data-card="rfq-vendor-uploads">
      <div class="row"><span class="lbl">${rt('stVendorUploadsOn')}<span class="muted">${rt('stVendorUploadsOnSub')}</span></span>
        <sw-toggle controlled label=${rt('stVendorUploadsOn')} labelHidden .checked=${vu?.enabled === true} ?disabled=${this.busy} data-inst-vendor-uploads
          @change=${(e: CustomEvent<{ checked: boolean }>) => void this.saveDoc({ rfq: { vendor_uploads: { enabled: e.detail.checked } } })}></sw-toggle></div>
      ${fields.map((f) => html`<div class="row"><span class="lbl">${rt(f.label)}<span class="muted">${rt('stVuMax', { n: f.max })}</span></span>
        <span class="unit"><input class="in num" type="number" min="1" max=${f.max} data-inst-vu=${f.key} aria-label=${rt(f.label)} aria-invalid=${String(Number.isNaN(f.n))}
          .value=${f.raw} @input=${(e: Event) => (this.vuDraft = { ...this.vuDraft, [f.key]: (e.target as HTMLInputElement).value })} />${f.mb ? html`<span class="muted">MB</span>` : nothing}</span></div>`)}
      <div class="foot"><sw-button size="sm" variant="primary" data-inst-vu-save ?hidden=${!dirty} ?disabled=${bad || !dirty || this.busy}
        @click=${() => void this.saveDoc({ rfq: { vendor_uploads: patch } }, () => (this.vuDraft = {}))}>${tt('save')}</sw-button>
        ${fields[1].n < fields[0].n ? html`<span class="field-error">${rt('stVuUploadsBelow')}</span>` : nothing}</div>
    </sw-card>`;
  }

  /**
   * TKUI6: the tab "תצוגה" - what used to be the display card of the general tab, in the cards of mock-up v5: how a request opens (D18 /
   * D22), the manager board (D19 / D20 / D21: the floors, the grouping, the closed strip), the device tab (D17). Every row is an
   * existing installation setting; the mock-up's rows with no key behind them (the "today" row, the card options, the calendar, the
   * detail size names) are not drawn.
   */
  private displayTab(): TemplateResult {
    if (!this.doc) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const doc = this.doc;
    return html`<div class="sgrid" data-settings-cols data-display-tab>
      <div class="col">
        <sw-card heading=${tt('u6CardOpen')} data-card="display">
          <div class="row"><span class="lbl">${tt('setDetail')}<span class="muted">${tt('setDetailSub')}</span></span>
            <sw-segmented radio label=${tt('setDetail')} value=${doc.ui.detail} ?disabled=${this.busy} @change=${(e: CustomEvent<SegmentedChange>) => void this.saveDoc({ ui: { detail: e.detail.value as DetailMode } })}
              .options=${(['drawer', 'fullscreen', 'drawer_fullscreen'] as DetailMode[]).map((v) => ({ value: v, label: tt(`d_${v}` as TicketTextKey), attrs: { 'data-ui-detail': v } }))}></sw-segmented></div>
          <div class="row"><span class="lbl">${tt('setNewTicket')}<span class="muted">${tt('setNewTicketSub')}</span></span>
            <sw-segmented radio label=${tt('setNewTicket')} value=${doc.ui.new_ticket} ?disabled=${this.busy} @change=${(e: CustomEvent<SegmentedChange>) => void this.saveDoc({ ui: { new_ticket: e.detail.value as NewTicketMode } })}
              .options=${(['sheet', 'dialog'] as NewTicketMode[]).map((v) => ({ value: v, label: tt(`n_${v}` as TicketTextKey), attrs: { 'data-ui-new': v } }))}></sw-segmented></div>
          ${this.requestDrawerRows(doc)}
        </sw-card>
      </div>
      <div class="col">
        <sw-card heading=${tt('u6CardBoard')} data-card="display-board">
          <ticket-board-settings .doc=${doc as unknown as BoardSettingsDoc} ?disabled=${this.busy} @doc-changed=${(e: CustomEvent<BoardSettingsDoc>) => { this.doc = e.detail as unknown as SettingsDoc; this.say(tt('setSaved')); }}></ticket-board-settings>
        </sw-card>
        <sw-card heading=${tt('u6CardDevice')} data-card="display-device">${this.longPressRow()}</sw-card>
        <sw-card heading=${ot('setCard')} data-card="display-overview">
          <ticket-overview-settings .doc=${doc as unknown as BoardSettingsDoc} ?disabled=${this.busy} @doc-changed=${(e: CustomEvent<BoardSettingsDoc>) => { this.doc = e.detail as unknown as SettingsDoc; this.say(tt('setSaved')); }}></ticket-overview-settings>
        </sw-card>
      </div>
    </div>`;
  }

  /**
   * TKUI6 -> TKUI1 hook: the two display settings of the request drawer ("the tab it opens on", "how it opens: half sheet / full screen")
   * are owned by the drawer rebuild (branch pilot/TKUI1-drawer), which adds their keys to the installation document. The place is here,
   * at the end of the "פתיחה והצגה" card; nothing is drawn until those keys exist (no setting is invented on this side).
   */
  private requestDrawerRows(doc: SettingsDoc): TemplateResult | typeof nothing {
    // integration: TKUI1 owns the rows (tab, size, phone sheet); TKUI6 only places them in the display tab
    if ((doc.ui as unknown as Record<string, string | undefined>).detail_tab === undefined) return nothing;
    const save = (ui: Partial<UiSettings>) => void this.saveDoc({ ui });
    return html`${drawerSettingsRows(doc.ui as never, this.busy, save)}${tableMidRow(doc.ui as never, this.busy, save)}`;
  }

  // ---------------------------------------------------------------- departments (slice 2: list + editor)

  private async addDepartment(): Promise<void> {
    // owner 2026-10-14: a name only - the server makes the identifier from it
    const name = this.newDept.name.trim();
    if (!name || this.busy) return;
    this.busy = true;
    try {
      const d = await ticketsApi().createDepartment({ name });
      this.departments = [...(this.departments ?? []), d];
      this.selected = d.id;
      this.newDept = { name: '', key: '' };
      this.say(tt('setSaved'));
      void this.loadDepartments().catch(() => undefined); // 2.5.5: the list is re-read after the change
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
  }

  private onDeptChanged = (e: CustomEvent<{ dept: AdminDepartment; saved?: boolean }>) => {
    const d = e.detail.dept;
    this.departments = (this.departments ?? []).map((x) => (x.id === d.id ? d : x));
    if (e.detail.saved) this.say(tt('setSaved'));
  };

  private onDeptDeleted = (e: CustomEvent<{ id: string }>) => {
    this.departments = (this.departments ?? []).filter((x) => x.id !== e.detail.id);
    this.selected = this.departments[0]?.id ?? '';
    void this.loadDepartments().catch(() => undefined); // the deleted one joins "מחלקות שנמחקו"
  };

  /** owner 2026-10-14: a deleted department back with everything under it (tickets.configure; the server audits it). */
  private async restoreDepartment(id: string): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const d = await ticketsApi().restoreDepartment(id);
      await this.loadDepartments();
      this.selected = d.id;
      this.say(tt('depRestored'));
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
  }

  private deletedCard(): TemplateResult | typeof nothing {
    if (!this.deletedDepts.length) return nothing;
    return html`<sw-card data-card="dept-deleted"><details data-dept-deleted>
      <summary>${tt('depDeletedList')} · ${this.deletedDepts.length}</summary>
      <div class="people">${repeat(this.deletedDepts, (d) => d.id, (d) => html`<div class="person" data-dept-deleted-item=${d.id}>
        <span class="who">${bidi(d.name)} <span class="muted">${dayText(new Date(d.deleted_at))}</span></span>
        <sw-button size="sm" data-dept-restore=${d.id} ?disabled=${this.busy} @click=${() => void this.restoreDepartment(d.id)}>${tt('depRestore')}</sw-button>
      </div>`)}</div>
    </details></sw-card>`;
  }

  private onNotice = (e: CustomEvent<{ ok?: string; error?: string }>) => {
    if (e.detail.error) this.fail(e.detail.error);
    else if (e.detail.ok) this.say(e.detail.ok);
  };

  private departmentsTab(): TemplateResult {
    if (!this.departments) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const sel = this.departments.find((d) => d.id === this.selected) ?? null;
    return html`<div class="split" data-dept-split>
      <div class="stack">
        <sw-card heading=${tt('depListTitle')} data-card="dept-list">
          ${this.departments.length ? html`<div class="dlist" role="list">${repeat(this.departments, (d) => d.id, (d) => html`<button type="button" role="listitem" class=${`ditem ${d.active ? '' : 'off'}`}
            aria-current=${String(d.id === this.selected)} data-dept-item=${d.id} @click=${() => (this.selected = d.id)}>
            <span class="txt"><span class="nm">${bidi(d.name)}</span>
              <span class="sub">${tt('depSummary', { c: d.categories.filter((c) => c.active).length, p: d.priorities.filter((p) => p.active).length, m: d.members.length })}</span></span>
            ${d.active ? nothing : html`<span class="tag">${tt('depInactive')}</span>`}</button>`)}</div>`
            : html`<sw-state-panel icon="ticket" state="empty" heading=${tt('depNone')}></sw-state-panel>`}
          <div class="foot">
            <input class="in" maxlength="40" data-dept-new-name placeholder=${tt('depName')} aria-label=${tt('depAdd')} .value=${this.newDept.name} @input=${(e: Event) => (this.newDept = { ...this.newDept, name: (e.target as HTMLInputElement).value })}
              @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') void this.addDepartment(); }} />
            <sw-button size="sm" variant="primary" icon="plus" data-dept-add ?disabled=${this.busy || !this.newDept.name.trim()} @click=${() => void this.addDepartment()}>${tt('depNewShort')}</sw-button>
          </div>
        </sw-card>
        ${this.deletedCard()}
      </div>
      ${sel ? html`<tickets-dept-editor .dept=${sel} .directory=${this.directory} .installation=${this.installation}
        @dept-changed=${this.onDeptChanged} @dept-deleted=${this.onDeptDeleted} @notice=${this.onNotice} @dept-reload=${() => void this.loadDepartments().catch(() => undefined)}></tickets-dept-editor>` : nothing}
    </div>`;
  }

  // ---------------------------------------------------------------- permissions (section 8.2)

  /** FIX-SA3-2571 (third deep review SA3-07): the person's own grant of `perm` AT the chosen scope - a grant held at another scope is not
   * this chip's state (before, pressing "manage" for building B revoked the grant at site A, and a second scope could never be added). */
  private grantOf(uid: string, perm: Perm): Grant | undefined {
    const [type, ...rest] = this.grantScope.split(':');
    const id = rest.join(':');
    return this.holders?.users.find((u) => u.id === uid)?.grants.find((g) => g.via === 'grant' && g.role_id === `tickets_${perm}`
      && g.scope_type === type && (type === 'installation' || g.scope_id === id));
  }

  /** SA3-07: a sensitive permission (configure, all departments, external) is granted on a second press, never on one click. */
  @state() private grantArmed: Perm | '' = '';

  private pressGrant(perm: Perm, on: boolean): void {
    if (on && SENSITIVE_PERMS.includes(perm) && this.grantArmed !== perm) {
      this.grantArmed = perm;
      return;
    }
    this.grantArmed = '';
    void this.toggleGrant(perm, on);
  }

  private async toggleGrant(perm: Perm, on: boolean): Promise<void> {
    const uid = this.grantUser;
    if (!uid || this.busy) return;
    this.busy = true;
    try {
      const role = `tickets_${perm}`;
      if (on) {
        const [scopeType, ...rest] = this.grantScope.split(':');
        const until = this.grantUntil ? isoZ(new Date(`${this.grantUntil}T23:59:59`)) : null;
        await createBinding({ subject_kind: 'user', subject_id: uid, role_id: role, scope_type: scopeType, scope_id: rest.join(':'), ...(until ? { expires_at: until } : {}) });
      } else {
        const grant = this.grantOf(uid, perm);
        if (grant) await revokeBinding(grant.binding_id);
      }
      this.holders = await ticketsApi().holders();
      this.say(tt('setSaved'));
    } catch (e) {
      this.fail(e);
    } finally {
      this.busy = false;
    }
  }

  private viaText(g: Grant): string {
    const via = g.via === 'grant' ? tt('via_grant') : g.via === 'group' ? tt('via_group', { group: g.group_name ?? '' }) : tt('via_role', { role: g.role_name });
    // 2.5.0: a scope whose place was removed has no name - its id stands in (never "null")
    const scope = g.scope_type !== 'installation' ? ` · ${tt('permScope', { scope: g.scope_name || g.scope_id || '–' })}` : '';
    const until = g.expires_at ? ` · ${tt('permUntil', { date: dayText(new Date(g.expires_at)) })}` : '';
    return via + scope + until;
  }

  private matrixCard(): TemplateResult {
    const roles = this.holders?.roles ?? [];
    if (!roles.length) return html``;
    return html`<sw-card heading=${tt('permHolders')} data-card="matrix">
      <div class="gridwrap" data-perm-matrix>
        <table class="matrix">
          <thead><tr><th>${tt('permMatrixRole')}</th>${PERMS.map((p) => html`<th>${tt(`p_${p}` as TicketTextKey)}${SENSITIVE_PERMS.includes(p) ? html`<br /><span class="tag warn">${tt('sensitive')}</span>` : nothing}</th>`)}</tr></thead>
          <tbody>${roles.map((r) => html`<tr data-role=${r.id}><td>${bidi(r.name ?? r.id)}${r.builtin ? nothing : html` <span class="tag">${tt('permCustom')}</span>`}</td>
            ${PERMS.map((p) => r.permissions.includes(`tickets.${p}`) ? html`<td class="yes" aria-label=${tt('yes')}><sw-icon name="check" size="18"></sw-icon></td>` : html`<td class="no" aria-label=${tt('no')}><sw-icon name="minus" size="16"></sw-icon></td>`)}</tr>`)}</tbody>
        </table>
      </div>
      <div class="pcards">${roles.map((r) => html`<div class="pcard" data-role-card=${r.id}><h4>${bidi(r.name ?? r.id)}</h4>
        <div class="chipsrow">${(r.permissions ?? []).length ? (r.permissions ?? []).map((p) => html`<span class="tag">${ticketPermLabel(p)}</span>`) : html`<span class="muted">–</span>`}</div></div>`)}</div>
      <div class="foot"><a href="#/system/access" data-to-roles>${tt('permToRoles')}</a></div>
    </sw-card>`;
  }

  private holdersCard(): TemplateResult {
    const h = this.holders!;
    const label = ticketPermLabel; // 2.5.0: the cost permissions have their words in the cost catalogue
    const byPerson = html`${h.users.length ? html`<div class="people">${repeat(h.users, (u) => u.id, (u) => html`<div class="person" data-holder=${u.id}>
        <span class="who">${bidi(u.name ?? u.id)}${u.active ? nothing : html` <span class="tag warn">${tt('permInactive')}</span>`}</span>
        ${u.grants.map((g) => html`<span class="chipsrow">${g.permissions.map((p) => html`<span class=${`tag ${SENSITIVE_PERMS.includes(p.replace(/^tickets\./, '') as Perm) ? 'warn' : ''}`}>${label(p)}</span>`)}${g.effect === 'deny' ? html`<span class="tag warn">${tt('permDeny')}</span>` : nothing}<span class="via">${this.viaText(g)}</span></span>`)}
      </div>`)}</div>` : html`<span class="muted">${tt('permNone')}</span>`}`;
    const byPerm = html`<div class="people">${PERMS.map((p) => {
      const who = h.users.filter((u) => u.grants.some((g) => g.effect === 'allow' && g.permissions.includes(`tickets.${p}`)));
      return html`<div class="person" data-holder-perm=${p}><span class="who">${tt(`p_${p}` as TicketTextKey)}${SENSITIVE_PERMS.includes(p) ? html` <span class="tag warn">${tt('sensitive')}</span>` : nothing}</span>
        <span class="chipsrow">${who.length ? who.map((u) => html`<span class="tag">${bidi(u.name ?? u.id)}</span>`) : html`<span class="muted">${tt('permNobody')}</span>`}</span></div>`;
    })}</div>`;
    return html`<sw-card heading=${tt('permPeople')} data-card="holders">
      <sw-segmented radio size="sm" slot="actions" label=${tt('permPeople')} value=${this.holdersBy} @change=${(e: CustomEvent<SegmentedChange>) => (this.holdersBy = e.detail.value as 'person' | 'perm')}
        .options=${(['person', 'perm'] as const).map((v) => ({ value: v, label: v === 'person' ? tt('permByPerson') : tt('permByPerm'), attrs: { 'data-holders-by': v } }))}></sw-segmented>
      ${this.holdersBy === 'person' ? byPerson : byPerm}
      <div class="foot"><a href="#/system/access" data-to-users>${tt('permToUsers')}</a></div>
    </sw-card>`;
  }

  private grantCard(): TemplateResult {
    const mayAssign = !isApi() || canAnywhere('rbac.assign');
    // SA3-12 item 6: the local calendar day (the UTC day is yesterday between midnight and 02:00/03:00 here)
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    return html`<sw-card heading=${tt('permGrantCard')} data-card="grant">
      ${mayAssign ? html`
        <div class="row"><span class="lbl">${tt('permGrantUser')}</span>
          <sw-field><select class="in" data-grant-user aria-label=${tt('permGrantPick')} @change=${(e: Event) => { this.grantUser = (e.target as HTMLSelectElement).value; this.grantArmed = ''; }}>
            <option value="" ?selected=${!this.grantUser}>${tt('permGrantPick')}</option>
            ${(this.directory?.users ?? []).map((u) => html`<option value=${u.id} ?selected=${u.id === this.grantUser}>${u.name}</option>`)}
          </select></sw-field></div>
        ${this.grantUser ? html`
          <div class="row"><span class="lbl">${tt('permGrantScope')}</span>
            <sw-field><select class="in" data-grant-scope aria-label=${tt('permGrantScope')} @change=${(e: Event) => { this.grantScope = (e.target as HTMLSelectElement).value; this.grantArmed = ''; }}>
              ${(this.scopes ?? [{ type: 'installation', id: '*', label: tt('permScopeAll') }]).map((s) => html`<option value=${`${s.type}:${s.id}`} ?selected=${this.grantScope === `${s.type}:${s.id}`}>${s.label}</option>`)}
            </select></sw-field></div>
          <div class="row"><span class="lbl">${tt('permGrantUntil')}</span>
            <input class="in" type="date" lang=${dateInputLang()} min=${today} data-grant-until aria-label=${tt('permGrantUntil')} .value=${this.grantUntil} @input=${(e: Event) => (this.grantUntil = (e.target as HTMLInputElement).value)} /></div>
          <div class="chipsrow" data-grant-perms>${PERMS.map((p) => {
            const g = this.grantOf(this.grantUser, p);
            const armed = this.grantArmed === p;
            return html`<button type="button" class="rc" aria-pressed=${String(!!g)} data-grant=${p} data-grant-armed=${armed ? 'true' : nothing} ?disabled=${this.busy} title=${g ? this.viaText(g) : ''} @click=${() => this.pressGrant(p, !g)}><sw-icon name=${g ? 'check' : armed ? 'warning' : 'plus'} size="16"></sw-icon>${tt(`p_${p}` as TicketTextKey)}${armed ? ` · ${tt('permGrantConfirm')}` : SENSITIVE_PERMS.includes(p) ? ` · ${tt('sensitive')}` : ''}</button>`;
          })}</div>` : nothing}`
        : html`<div class="row"><span class="muted">${tt('permGrantNoAssign')}</span><a href="#/system/access">${tt('permToUsers')}</a></div>`}
    </sw-card>`;
  }

  private permissionsTab(): TemplateResult {
    // 2.5.0 (14.10): never a spinner forever - a failed load or a render error is a clean error state with "try again"
    if (this.permsFailed) return this.permsError();
    if (!this.holders) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    try {
      return html`<div class="sgrid" data-settings-cols><div class="col">${this.matrixCard()}</div><div class="col">${this.holdersCard()}${this.grantCard()}</div></div>`;
    } catch (e) {
      console.error('tickets permissions tab: render failed', e instanceof Error ? e.name : typeof e);
      return this.permsError();
    }
  }

  private permsError(): TemplateResult {
    return html`<sw-state-panel state="error" heading=${tt('permLoadFailed')} data-perms-error>
      <sw-button size="sm" data-perms-retry @click=${() => { this.permsFailed = false; this.holders = null; void this.loadTab(); }}>${tt('permRetry')}</sw-button>
    </sw-state-panel>`;
  }

  // ---------------------------------------------------------------- page

  render() {
    const heading = tt('area');
    // AUDIT30-C-TICKETS (#16, #18, Q11 option 1): the settings page is the one structure - sw-page (crumb, title, one sub line), the tabs as
    // the underline row of every settings page, the cards under it
    if (this.enabled === null) return html`<sw-page wide class="page" data-tickets-settings heading=${heading} crumbs=${tr('הגדרות')}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    const labels: Record<Tab, string> = { general: tt('setTabGeneral'), departments: tt('setTabDepartments'), locations: loct('tab'), display: tt('u6TabDisplay'), channel: mtt('tabChannel'), messages: mtt('tabTemplates'), costs: ct('setTab'), rules: rlt('tab'), permissions: tt('setTabPermissions') };
    const items = visibleTabs({ api: isApi(), can }).map((id) => ({ id, label: labels[id] }));
    const tabs = this.enabled ? html`<sw-tabs class="stabs" variant="underline" group-label=${heading} data-tickets-settings-tabs .items=${items} .active=${this.tab}
      @change=${(e: CustomEvent<{ id: string }>) => this.setTab(e.detail.id)}></sw-tabs>` : nothing;
    const body = !this.enabled || this.tab === 'general' ? this.generalTab() : this.tab === 'departments' ? this.departmentsTab()
      : this.tab === 'display' ? this.displayTab()
      : this.tab === 'channel' ? html`<tickets-channel-settings @notice=${this.onNotice}></tickets-channel-settings>` // slice 5b
      : this.tab === 'messages' ? html`<tickets-message-templates @notice=${this.onNotice}></tickets-message-templates>` // slice 5b
      : this.tab === 'costs' ? html`<tickets-costs-settings @notice=${this.onNotice}></tickets-costs-settings>` // slice 9b
      : this.tab === 'locations' ? html`<tickets-locations-settings @notice=${this.onNotice}></tickets-locations-settings>` // CR-ORG-LOCATIONS
      : this.tab === 'rules' ? html`<tickets-rules-settings @notice=${this.onNotice}></tickets-rules-settings>` // TKRULES-291
      : this.permissionsTab();
    return html`<sw-page wide class="page" data-tickets-settings data-tab=${this.tab} heading=${heading} crumbs=${tr('הגדרות')} subheading=${tt('setSub')}>
      ${tabs}
      <div class="tbody">${body}</div>
      ${this.error ? html`<div class="toast bad" role="alert" data-tickets-settings-error><sw-icon name="warning" size="18"></sw-icon><span class="tx">${this.error}</span>
        <button type="button" class="x" aria-label=${t('actions.close')} data-tickets-settings-error-close @click=${() => (this.error = '')}><sw-icon name="close" size="16"></sw-icon></button></div>`
        : this.ok ? html`<div class="toast" role="status" data-tickets-settings-ok><sw-icon name="check" size="18"></sw-icon><span class="tx">${this.ok}</span></div>` : nothing}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-tickets': SystemTickets;
  }
}
