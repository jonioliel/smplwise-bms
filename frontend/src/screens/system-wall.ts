import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-badge';
import '../components/sw-icon';
import '../components/sw-toggle';
import '../components/sw-field';
import '../components/sw-dialog';
import '../components/sw-drawer';
import '../components/sw-state-panel';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import './wall-photo-sets';
import { ApiError, describeError } from '../api/client';
import { loadTree } from '../api/catalog';
import { listCameras } from '../api/maps';
import {
  WALL_STATUS_LABEL,
  createWallProfile,
  getWallAlarmChoices,
  listPhotoSets,
  listWallProfiles,
  patchWallProfile,
  patchWallSettings,
  removeWallProfile,
  wallCandidates,
  type PhotoSet,
  type WallAlarmPanel,
  type WallConfig,
  type WallFoldableOpen,
  type WallProfile,
  type WallWindow,
} from '../api/wall';
import { MAX_PER_PAGE } from '../wall/wall-logic';
import { FOLLOW_PLAN, type WallPlanSetting } from '../map/wall-plan-mode';
import { RUNG_HE } from '../map/quality-ladder';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { settingsLadderStyles } from '../styles/settings';
import { PollController } from '../components/poll-controller';
import { dateInputLang } from '../api/day-format';
import { tr } from '../i18n/msg/time'; // CR-I18N-DATES-2442: the relative-time and weekday words
import { srOnlyStyles } from '../styles/fragments';
import { tr as trMsg } from '../i18n/msg/system-b';
import { wax } from '../i18n/wall-alarm';

type CamLite = { id: string; name: string };
type FloorLite = { id: string; name: string };
const DAYS = [tr('א׳'), tr('ב׳'), tr('ג׳'), tr('ד׳'), tr('ה׳'), tr('ו׳'), tr('ש׳')];
const STRIP_CHIPS: { id: string; label: string }[] = [
  { id: 'clock', label: trMsg('שעון') },
  { id: 'date', label: trMsg('תאריך') },
  { id: 'health', label: trMsg('מצב המערכת') },
];
const ALERT_CATEGORIES: { id: string; label: string }[] = [
  { id: 'safety', label: trMsg('בטיחות') },
  { id: 'alerts', label: trMsg('התראות חוקים') },
  { id: 'doors', label: trMsg('דלתות') },
  { id: 'device_faults', label: trMsg('תקלות התקנים') },
  { id: 'security', label: trMsg('אבטחה') },
];
const POLL_MS = 15_000;

/** CR-030 section 8: הגדרות › מסכי קיר. A list of wall users (a table on desktop, cards on a phone), an add dialog that
 * picks an existing user, and a drawer with the user's wall configuration. The drawer also holds the alert tile
 * filter and the picture-frame settings (WDX); the photo sets are managed in `sw-wall-photo-sets`. */
@customElement('system-wall')
export class SystemWall extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private profiles: WallProfile[] | null = null;
  @state() private max = 20;
  @state() private error = '';
  @state() private busy = false;
  @state() private adding = false;
  @state() private candidates: { id: string; username: string; display_name: string }[] = [];
  @state() private pick = '';
  @state() private addTitle = '';
  @state() private addFloor = '';
  @state() private floors: FloorLite[] = [];
  @state() private cameras: CamLite[] = [];
  @state() private editing: WallProfile | null = null;
  /** FIX-SA3-2571 (third deep review SA3-11): a failed save is shown INSIDE the open drawer (the page toolbar is behind the modal);
   * `saveStale` = the 409 `stale_version` - the drawer offers to load the current version instead of failing every retry. */
  @state() private saveError = '';
  @state() private saveStale = false;
  @state() private draft: { title: string; enabled: boolean; remote: boolean; desktop: boolean; alarm: WallProfile['alarm_show']; panel: string | null; config: WallConfig } | null = null;
  /** WALL-ALARM-STATE-2870: the alarms that can be chosen for the display in the drawer; null until they are read */
  @state() private alarms: WallAlarmPanel[] | null = null;
  /** WALL-ANSWERS-2400: how an unfolded foldable is classified, for every wall display of the installation (admin only, audited). */
  @state() private foldable: WallFoldableOpen = 'tablet';
  @state() private foldableBusy = false;
  /** CR-CMP2-TABLES-REST-2470: the list is a table from 768 px (the shared phone edge), cards below it - one of them is drawn, never both
   * (a hidden card's keys came first for a page query: the table's keys sit in the shared table's own shadow root) */
  private readonly phoneMq = window.matchMedia('(max-width: 767px)');
  @state() private phone = this.phoneMq.matches;
  private readonly onPhone = () => (this.phone = this.phoneMq.matches);
  @state() private removing: WallProfile | null = null;
  @state() private photoSets: PhotoSet[] = [];
  @state() private managingPhotos = false;
  @state() private query = '';
  /** CR-POLL-SCREENS-A-2436: the quiet re-read of the profiles every 15 s (not while editing / adding) - paused while hidden, no overlap. */
  private poll = new PollController(this);

  static styles = [
    settingsLadderStyles,
    css`
      /* LOOK-POLISH-2331: the settings ladder (page > card > well) on the wall users page - the list sits in a card, the drawer's
         sections are headed groups, every toggle chip is a real keyboard control with its full name, and the hover stays with a
         pointer that hovers. Tokens only. */
      .toolbar { display: flex; gap: var(--sw-s-2) var(--sw-s-3); align-items: center; flex-wrap: wrap; margin-block-end: var(--sw-s-3); }
      .toolbar .grow { flex: 1; }
      .count { display: inline-flex; align-items: center; gap: 6px; min-block-size: 28px; padding: 2px 12px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; }
      .count.full { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
      .msg { display: inline-flex; align-items: center; gap: 6px; min-block-size: 28px; padding: 2px 12px; border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); max-inline-size: 100%; overflow-wrap: anywhere; }
      .msg.err { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .msg sw-icon { flex: none; }
      /* the list: CR-CMP2-TABLES-REST-2470 (owner N10) the shared table inside the card - the reading size and 12 / 16 px cells of the old
         list, never wider than the card (the cells wrap as the old ones did; badges, figures and keys stay on one line); the overload
         warning in the warning ink through the warn part */
      sw-table[data-wall-table] { --sw-table-min: 0; --sw-table-fs: var(--sw-fs-base); --sw-table-cell-pad: 12px 16px; }
      sw-table[data-wall-table]::part(cell) { white-space: normal; }
      sw-table[data-wall-table]::part(cell-status), sw-table[data-wall-table]::part(cell-actions) { white-space: nowrap; }
      sw-table[data-wall-table]::part(warn) { display: flex; align-items: center; gap: 6px; color: var(--sw-warning-text); }
      .who { min-inline-size: 0; }
      .who b { display: block; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow-wrap: anywhere; }
      .who span, .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .who span { direction: ltr; unicode-bidi: isolate; }
      .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
      .seen { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .acts { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
      ${srOnlyStyles}
      .cards { display: grid; gap: var(--sw-s-3); }
      .card { display: grid; gap: var(--sw-s-2); }
      .card .row { display: flex; justify-content: space-between; gap: var(--sw-s-2); align-items: center; min-inline-size: 0; }
      .card .acts { justify-content: flex-start; padding-block-start: var(--sw-s-2); border-block-start: 1px solid var(--sw-border); }
      /* the drawer: headed groups divided by a hairline; a setting line wraps its control under the label on a narrow drawer */
      .sec { display: grid; gap: var(--sw-s-2); padding-block: var(--sw-s-4); border-block-start: 1px solid var(--sw-border); }
      .sec:first-child { padding-block-start: 0; border-block-start: 0; }
      .sec h3 { margin: 0 0 2px; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); color: var(--sw-heading); letter-spacing: -0.005em; }
      .line { display: flex; justify-content: space-between; gap: var(--sw-s-2) var(--sw-s-3); align-items: center; flex-wrap: wrap; min-block-size: 40px; }
      .line > span:first-child { flex: 1 1 160px; min-inline-size: 0; color: var(--sw-text); }
      .line sw-field { flex: 0 1 220px; min-inline-size: 160px; }
      .sub { font-weight: var(--sw-fw-semibold); color: var(--sw-text); padding-block-start: var(--sw-s-1); }
      /* WALL-ANSWERS-2400: the installation-wide row under the list (one setting line in its own card) */
      .general { display: block; margin-block-start: var(--sw-s-3); }
      .cams { display: grid; gap: 4px; }
      .cam { display: grid; grid-template-columns: auto auto 1fr auto; gap: var(--sw-s-2); align-items: center; min-block-size: 40px; padding: 2px 10px; border-radius: var(--sw-r-sm); background: var(--sw-well, var(--sw-surface-2)); }
      .cam.on { background: var(--sw-accent-soft); }
      .cam input { inline-size: 18px; block-size: 18px; margin: 0; accent-color: var(--sw-accent); }
      .cam .ord { min-inline-size: 22px; text-align: center; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-bold); color: var(--sw-accent-text); font-variant-numeric: tabular-nums; }
      .cam label { min-inline-size: 0; overflow-wrap: anywhere; cursor: pointer; }
      .cam .acts { gap: 2px; }
      .win { display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; padding: 8px 10px; border-radius: var(--sw-r-sm); background: var(--sw-well, var(--sw-surface-2)); }
      .win sw-field { inline-size: 120px; }
      /* a toggle chip: the checkbox stays in the tab order (visually hidden), the chip carries its focus ring and its full name */
      .days, .chips { display: flex; gap: 6px; flex-wrap: wrap; }
      .days label, .chips label { position: relative; display: inline-flex; align-items: center; justify-content: center; min-block-size: 36px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; transition: background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease); }
      .days label { inline-size: 36px; }
      .chips label { padding: 0 14px; }
      .days input, .chips input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
      .days label:has(input:checked), .chips label:has(input:checked) { background: var(--sw-accent-soft); color: var(--sw-accent-text); box-shadow: inset 0 0 0 1px var(--sw-accent); }
      .days label:has(input:focus-visible), .chips label:has(input:focus-visible) { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
      .days label:active, .chips label:active { transform: scale(var(--sw-press-scale)); }
      @media (hover: hover) and (pointer: fine) { .days label:hover:not(:has(input:checked)), .chips label:hover:not(:has(input:checked)) { background: var(--sw-hover-wash); color: var(--sw-text); } }
      @media (prefers-reduced-motion: reduce) { .days label, .chips label, tbody tr { transition-duration: 0ms; } }
      .warn { display: flex; align-items: center; gap: 6px; color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
      .confirm { margin: 0; line-height: 1.5; }
      input[type='text'], input[type='time'], input[type='search'] { font: inherit; color: inherit; background: transparent; border: 0; outline: 0; inline-size: 100%; }
    `,
    bubbleChrome,
  ];

  connectedCallback(): void {
    super.connectedCallback();
    this.phoneMq.addEventListener('change', this.onPhone);
    this.phone = this.phoneMq.matches;
    void this.load();
    this.poll.every('profiles', POLL_MS, () => this.load(true), { when: () => !this.editing && !this.adding });
  }

  disconnectedCallback(): void {
    this.phoneMq.removeEventListener('change', this.onPhone);
    super.disconnectedCallback();
  }

  private async load(quiet = false): Promise<void> {
    try {
      const r = await listWallProfiles();
      this.profiles = r.profiles;
      this.max = r.max_profiles;
      if (!this.foldableBusy) this.foldable = r.foldable_open === 'phone' ? 'phone' : 'tablet';
      this.error = '';
    } catch (e) {
      if (!quiet || !this.profiles) this.error = describeError(e);
    }
  }

  private async openAdd(): Promise<void> {
    this.adding = true;
    this.pick = '';
    this.addTitle = '';
    this.addFloor = '';
    try {
      const [c, tree] = await Promise.all([wallCandidates(), loadTree()]);
      this.candidates = c.users;
      this.floors = tree.sites.flatMap((s) => ((s as unknown as { buildings?: { floors?: FloorLite[] }[] }).buildings ?? []).flatMap((b) => b.floors ?? []));
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async submitAdd(): Promise<void> {
    if (!this.pick || !this.addTitle.trim()) return;
    this.busy = true;
    try {
      const p = await createWallProfile({ user_id: this.pick, title: this.addTitle.trim(), floor_id: this.addFloor || null });
      this.adding = false;
      await this.load(true);
      await this.openDrawer(p);
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  private async openDrawer(p: WallProfile): Promise<void> {
    if (!this.cameras.length) {
      try {
        this.cameras = (await listCameras()).cameras.map((c) => ({ id: c.id, name: c.alias || c.name }));
      } catch (e) {
        this.error = describeError(e);
      }
    }
    void this.loadPhotoSets();
    void this.loadAlarms(p.user_id);
    this.saveError = '';
    this.saveStale = false;
    this.editing = p;
    const config = structuredClone(p.config);
    config.plan = { ...FOLLOW_PLAN, ...(config.plan ?? {}) }; // an answer from before the plan block reads as follow
    this.draft = { title: p.title, enabled: p.enabled, remote: p.remote_allowed, desktop: p.desktop === true, alarm: p.alarm_show ?? 'off', panel: p.alarm_panel_id ?? null, config };
  }

  private async loadAlarms(userId: string): Promise<void> {
    this.alarms = null;
    try {
      const { panels } = await getWallAlarmChoices(userId);
      if (this.editing?.user_id === userId) this.alarms = panels;
    } catch (e) {
      if (this.editing?.user_id === userId) this.saveError = describeError(e);
    }
  }

  private async loadPhotoSets(): Promise<void> {
    try {
      this.photoSets = (await listPhotoSets()).sets;
    } catch {
      this.photoSets = [];
    }
  }

  private async save(): Promise<void> {
    if (!this.editing || !this.draft) return;
    this.busy = true;
    try {
      // FIX-MAPS2-2570 (MH2-05): the version the dialog loaded - another administrator's save in between is a 409, never undone silently
      await patchWallProfile(this.editing.user_id, { title: this.draft.title.trim() || this.editing.title, enabled: this.draft.enabled, remote_allowed: this.draft.remote, desktop: this.draft.desktop, alarm_show: this.draft.alarm, alarm_panel_id: this.draft.panel, config: this.draft.config as unknown as Record<string, unknown>, version: this.editing.version });
      this.editing = null;
      this.draft = null;
      this.saveError = '';
      await this.load(true);
    } catch (e) {
      this.saveError = describeError(e);
      this.saveStale = e instanceof ApiError && e.status === 409;
    } finally {
      this.busy = false;
    }
  }

  /** SA3-11: after a 409 the drawer is opened again on the profile as it is now saved (this window's changes are discarded, said on the button). */
  private async reloadEditing(): Promise<void> {
    const id = this.editing?.user_id;
    if (!id) return;
    this.busy = true;
    try {
      await this.load(true);
      const fresh = this.profiles?.find((x) => x.user_id === id);
      if (fresh) await this.openDrawer(fresh);
      else this.closeDrawer();
    } finally {
      this.busy = false;
    }
  }

  private closeDrawer(): void {
    this.editing = null;
    this.draft = null;
    this.saveError = '';
    this.saveStale = false;
  }

  /** WALL-ANSWERS-2400: saved at once (one audited setting), like the list's enable / disable; a failure puts the old value back. */
  private async setFoldable(v: WallFoldableOpen, el?: HTMLSelectElement): Promise<void> {
    const before = this.foldable;
    this.foldable = v;
    this.foldableBusy = true;
    try {
      this.foldable = (await patchWallSettings({ foldable_open: v })).foldable_open;
      this.error = '';
    } catch (e) {
      this.foldable = before;
      if (el) el.value = before; // FIX-SA3-2571 (SA3-12 item 2): the control shows the stored value again, not the refused one
      this.error = describeError(e);
    } finally {
      this.foldableBusy = false;
    }
  }

  private renderGeneral() {
    return html`<sw-card class="general" data-wall-general>
      <div class="line">
        <span>${trMsg('טלפון מתקפל פתוח')}</span>
        <sw-field><select aria-label=${trMsg('טלפון מתקפל פתוח')} data-wall-foldable ?disabled=${this.foldableBusy} @change=${(e: Event) => { const el = e.target as HTMLSelectElement; void this.setFoldable(el.value === 'phone' ? 'phone' : 'tablet', el); }}>
          <option value="tablet" ?selected=${this.foldable === 'tablet'}>${trMsg('כמו טאבלט (מסך קיר)')}</option>
          <option value="phone" ?selected=${this.foldable === 'phone'}>${trMsg('כמו טלפון (המערכת הרגילה)')}</option>
        </select></sw-field>
      </div>
    </sw-card>`;
  }

  private async toggleEnabled(p: WallProfile): Promise<void> {
    try {
      await patchWallProfile(p.user_id, { enabled: !p.enabled, version: p.version }); // SA3-12 item 4: a profile saved meanwhile is a 409, not overwritten
      await this.load(true);
    } catch (e) {
      this.error = describeError(e);
    }
  }

  private async doRemove(): Promise<void> {
    if (!this.removing) return;
    this.busy = true;
    try {
      await removeWallProfile(this.removing.user_id);
      this.removing = null;
      await this.load(true);
    } catch (e) {
      this.error = describeError(e);
    } finally {
      this.busy = false;
    }
  }

  // ---- list
  private rel(iso: string | null): string {
    if (!iso) return '—';
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 1) return tr('הרגע');
    if (mins < 60) return tr('לפני {n} דק׳', { n: mins });
    if (mins < 1440) return tr('לפני {n} שע׳', { n: Math.round(mins / 60) });
    return tr('לפני {n} ימים', { n: Math.round(mins / 1440) });
  }

  private statusBadge(p: WallProfile) {
    const kind = p.status === 'connected' ? 'live' : p.status === 'disabled' ? 'offline' : 'stale';
    const label = p.status === 'connected' && p.connections > 1 ? `${WALL_STATUS_LABEL.connected} · ${p.connections}` : WALL_STATUS_LABEL[p.status];
    return html`<sw-badge kind=${kind} label=${label}></sw-badge>`;
  }

  private cams(p: WallProfile): string {
    const names = p.camera_names;
    if (!names.length) return p.config.scope === 'floor' ? trMsg('כל הקומה') : '0';
    return `${names.length} · ${names.slice(0, 2).join(', ')}`;
  }

  private actions(p: WallProfile) {
    return html`<span class="acts">
      <sw-button size="sm" icon="edit" data-wall-edit=${p.user_id} @click=${() => void this.openDrawer(p)}>${trMsg('עריכה')}</sw-button>
      <sw-button size="sm" variant="ghost" data-wall-toggle=${p.user_id} @click=${() => void this.toggleEnabled(p)}>${p.enabled ? trMsg('השבתה') : trMsg('הפעלה')}</sw-button>
      <sw-button size="sm" variant="ghost" icon="trash" data-wall-remove=${p.user_id} @click=${() => (this.removing = p)}>${trMsg('הסרה')}</sw-button>
    </span>`;
  }

  private seen(p: WallProfile) {
    return html`<span class="seen"><span class="num">${this.rel(p.last_seen_at)}</span>${p.last_channel === 'remote' ? html`<sw-badge kind="neutral" label=${trMsg('מרחוק')}></sw-badge>` : nothing}</span>`;
  }

  private renderList() {
    const rows = this.profiles ?? [];
    if (!rows.length) {
      // LOOK-POLISH-2331: the empty state carries the first step itself (the toolbar button stays for the full list)
      // (the state panel is its own hero card since R5-SYSTEM-297: no sw-card around it, or the card would sit in a card)
      return html`<sw-state-panel icon="grid" data-wall-empty state="empty" heading=${trMsg('אין מסכי קיר')} hint=${trMsg('משתמש מסך קיר הוא משתמש רגיל שמתחבר מטאבלט קבוע ורואה רק את המצלמות שנבחרו.')}
        actionLabel=${this.max > 0 ? trMsg('הוספת משתמש מסך') : ''} @action=${() => void this.openAdd()}></sw-state-panel>`;
    }
    const overload = (p: WallProfile) => (p.config.cameras.length > MAX_PER_PAGE ? html`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${trMsg('מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס', { MAX_PER_PAGE })}</div>` : nothing);
    // CR-CMP2-TABLES-REST-2470 (owner N10): the wall users on the shared table - the title over the user name (an LTR isolate), the
    // state badge, when last seen (+ "remote"), the cameras (+ the overload warning), the alerts, the row's three keys at the reading end
    const cols: TableColumn<WallProfile>[] = [
      { key: 'title', label: trMsg('משתמש'), render: (p) => html`<span class="t1">${p.title}</span><span class="t2"><bdi dir="ltr">${p.username}</bdi></span>` },
      { key: 'status', label: trMsg('מצב'), kind: 'status', render: (p) => this.statusBadge(p) },
      { key: 'seen', label: trMsg('נראה לאחרונה'), render: (p) => html`${this.rel(p.last_seen_at)}${p.last_channel === 'remote' ? html` <sw-badge kind="neutral" label=${trMsg('מרחוק')}></sw-badge>` : nothing}` },
      { key: 'cams', label: trMsg('מצלמות'), render: (p) => html`${this.cams(p)}${p.config.cameras.length > MAX_PER_PAGE ? html`<span class="t2" part="warn"><sw-icon name="warning" size=${14}></sw-icon>${trMsg('מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס', { MAX_PER_PAGE })}</span>` : nothing}` },
      { key: 'alerts', label: trMsg('התראות'), render: (p) => (p.config.alerts.enabled ? trMsg('פעילות') : html`<span class="mut">${trMsg('כבויות')}</span>`) },
      { key: 'acts', label: trMsg('פעולות'), kind: 'actions', render: (p) => this.actions(p) },
    ];
    if (!this.phone) return html`<sw-card flush class="table-card"><sw-table bare static-rows data-wall-table rowKey="user_id" .columns=${cols as unknown as TableColumn[]} .rows=${rows as unknown as Record<string, unknown>[]}
        .rowAttrs=${(p: Record<string, unknown>) => ({ 'data-wall-row': String(p.user_id) })}></sw-table></sw-card>`;
    return html`<div class="cards">${rows.map(
        (p) => html`<sw-card class="card" data-wall-card=${p.user_id}>
          <div class="row"><span class="who"><b>${p.title}</b><span>${p.username}</span></span>${this.statusBadge(p)}</div>
          <div class="row"><span class="muted">${this.seen(p)}</span><span class="muted num">${trMsg('מצלמות: {cams}', { cams: this.cams(p) })}</span></div>
          ${overload(p)}
          ${this.actions(p)}
        </sw-card>`,
      )}</div>`;
  }

  // ---- add dialog
  private renderAdd() {
    if (!this.adding) return nothing;
    const q = this.query.trim().toLowerCase();
    const users = this.candidates.filter((u) => !q || `${u.display_name} ${u.username}`.toLowerCase().includes(q));
    return html`<sw-dialog open heading=${trMsg('הוספת משתמש מסך')} data-wall-add @close=${() => (this.adding = false)}>
      <div class="sec">
        ${this.candidates.length
          ? html`<sw-field label=${trMsg('משתמש')}><input type="search" placeholder=${trMsg('חיפוש')} aria-label=${trMsg('חיפוש משתמש')} .value=${this.query} @input=${(e: Event) => (this.query = (e.target as HTMLInputElement).value)} /></sw-field>
              <sw-field label=${trMsg('בחירת משתמש')}><select data-wall-pick size="5" aria-label=${trMsg('משתמש')} @change=${(e: Event) => (this.pick = (e.target as HTMLSelectElement).value)}>${users.map((u) => html`<option value=${u.id} ?selected=${u.id === this.pick}>${u.display_name} (${u.username})</option>`)}</select></sw-field>`
          : html`<p class="muted">${trMsg('אין משתמשים פנויים. משתמש נוצר בתשתית המערכת.')}</p>`}
        <sw-field label=${trMsg('כותרת המסך')}><input type="text" maxlength="40" data-wall-title aria-label=${trMsg('כותרת')} .value=${this.addTitle} @input=${(e: Event) => (this.addTitle = (e.target as HTMLInputElement).value)} /></sw-field>
        <sw-field label=${trMsg('מקום')}><select data-wall-floor aria-label=${trMsg('מקום')} @change=${(e: Event) => (this.addFloor = (e.target as HTMLSelectElement).value)}><option value="">${trMsg('מצלמות נבחרות בלבד')}</option>${this.floors.map((f) => html`<option value=${f.id} ?selected=${f.id === this.addFloor}>${trMsg('כל הקומה: {name}', { name: f.name })}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.adding = false)}>${trMsg('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-wall-add-submit ?disabled=${this.busy || !this.pick || !users.some((u) => u.id === this.pick) || !this.addTitle.trim()} @click=${() => void this.submitAdd()}>${trMsg('הוספה')}</sw-button>
    </sw-dialog>`;
  }

  // ---- drawer
  private cfg(): WallConfig {
    return this.draft!.config;
  }

  private moveCam(id: string, d: -1 | 1): void {
    const list = [...this.cfg().cameras];
    const i = list.indexOf(id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    this.cfg().cameras = list;
    this.requestUpdate();
  }

  private toggleCam(id: string, on: boolean): void {
    const c = this.cfg();
    c.cameras = on ? [...c.cameras.filter((x) => x !== id), id].slice(0, 12) : c.cameras.filter((x) => x !== id);
    this.requestUpdate();
  }

  private renderWindows() {
    const w = this.cfg().schedule.windows;
    const set = (i: number, patch: Partial<WallWindow>) => {
      this.cfg().schedule.windows = w.map((x, k) => (k === i ? { ...x, ...patch } : x));
      this.requestUpdate();
    };
    return html`${w.map(
      (x, i) => html`<div class="win" data-wall-window=${i}>
        <span class="days" role="group" aria-label=${trMsg('ימים')}>${DAYS.map((d, n) => html`<label><input type="checkbox" aria-label=${trMsg('יום {d}', { d })} .checked=${x.days.includes(n)} @change=${(e: Event) => set(i, { days: (e.target as HTMLInputElement).checked ? [...x.days, n].sort() : x.days.filter((v) => v !== n) })} /><span aria-hidden="true">${d}</span></label>`)}</span>
        <sw-field><input type="time" lang=${dateInputLang()} aria-label=${trMsg('משעה')} .value=${x.from} @change=${(e: Event) => set(i, { from: (e.target as HTMLInputElement).value })} /></sw-field>
        <sw-field><input type="time" lang=${dateInputLang()} aria-label=${trMsg('עד שעה')} .value=${x.to} @change=${(e: Event) => set(i, { to: (e.target as HTMLInputElement).value })} /></sw-field>
        <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${trMsg('הסרת חלון הערות')} @click=${() => { this.cfg().schedule.windows = w.filter((_, k) => k !== i); this.requestUpdate(); }}></sw-button>
      </div>`,
    )}
    <span><sw-button size="sm" icon="plus" data-wall-add-window @click=${() => { this.cfg().schedule.windows = [...w, { days: [0, 1, 2, 3, 4], from: '07:00', to: '20:00' }]; this.requestUpdate(); }}>${trMsg('הוספת חלון ערות')}</sw-button></span>`;
  }

  /** WALL-ALARM-STATE-2870: off, a small tag or a large bar. The display's own user needs the permission to see the alarm as well. */
  private renderAlarmSection(d: NonNullable<SystemWall['draft']>, sel: (label: string, value: string | number, opts: [string | number, string][], on: (v: string) => void, attr?: string) => unknown) {
    const list = this.alarms;
    const on = d.alarm !== 'off';
    const chosen = list?.find((x) => x.id === d.panel);
    // the first line stays after a choice: a shorter list would move the browser's own choice to the next alarm
    const options: [string, string][] = [['', d.panel && !chosen ? wax('gone') : wax('choose')], ...(list ?? []).map((x): [string, string] => [x.id, x.name])];
    return html`<div class="sec" data-wall-section="alarm"><h3>${wax('title')}</h3>
        ${sel(wax('show'), d.alarm, [['off', wax('off')], ['chip', wax('chip')], ['bar', wax('bar')]], (v) => {
          d.alarm = v as WallProfile['alarm_show'];
          if (v !== 'off' && !d.panel && list?.length === 1) d.panel = list[0].id;
        }, 'alarm-show')}
        ${on ? html`<div class="muted" data-wall-alarm-seen>${wax('seen')}</div>` : nothing}
        ${on && list && (list.length > 1 || (list.length === 1 && !chosen)) ? sel(wax('which'), chosen ? chosen.id : '', options, (v) => (d.panel = v || null), 'alarm-panel') : nothing}
        ${on && list && !list.length ? html`<div class="warn" data-wall-alarm-none><sw-icon name="warning" size=${14}></sw-icon>${wax('none')}</div>` : nothing}
        ${on && chosen && !chosen.display_may_view ? html`<div class="warn" data-wall-alarm-not-allowed><sw-icon name="warning" size=${14}></sw-icon>${wax('notAllowed')}</div>` : nothing}
      </div>`;
  }

  private renderDrawer() {
    const p = this.editing;
    const d = this.draft;
    if (!p || !d) return nothing;
    const c = d.config;
    const sel = (label: string, value: string | number, opts: [string | number, string][], on: (v: string) => void, attr = '') =>
      html`<div class="line"><span>${label}</span><sw-field><select aria-label=${label} data-wall-field=${attr} @change=${(e: Event) => { on((e.target as HTMLSelectElement).value); this.requestUpdate(); }}>${opts.map(([v, l]) => html`<option value=${String(v)} ?selected=${String(v) === String(value)}>${l}</option>`)}</select></sw-field></div>`;
    const tog = (label: string, checked: boolean, on: (v: boolean) => void, attr = '') =>
      html`<div class="line"><span>${label}</span><sw-toggle label=${label} labelHidden .checked=${checked} data-wall-field=${attr} @change=${(e: CustomEvent<{ checked: boolean }>) => { on(e.detail.checked); this.requestUpdate(); }}></sw-toggle></div>`;
    // CR-029 S5-B: the map band of a portrait wall and how it draws the plan; each dial can follow the browser's pin / the installation
    const plan: WallPlanSetting = c.plan ?? (c.plan = { ...FOLLOW_PLAN });
    const FOLLOW_HE = trMsg('כמו בהגדרות המערכת');
    const mapSection = html`<div class="sec" data-wall-section="map"><h3>${trMsg('מפה')}</h3>
        ${tog(trMsg('להציג מפה (במסך לאורך)'), c.show_map, (v) => (c.show_map = v), 'show-map')}
        ${c.show_map && !p.floor_id ? html`<div class="warn" data-wall-map-nofloor>${trMsg('למסך הזה אין קומה, ולכן המפה לא תוצג')}</div>` : nothing}
        ${c.show_map
          ? html`${sel(trMsg('תצוגת התוכנית'), plan.mode, [['follow', FOLLOW_HE], ['live', trMsg('תלת־ממד חי')], ['stills', trMsg('תמונות מוכנות')]], (v) => (plan.mode = v as WallPlanSetting['mode']), 'plan-mode')}
              ${sel(trMsg('איכות התלת־ממד'), plan.quality, [['follow', FOLLOW_HE], ['auto', RUNG_HE.auto], ['realistic', RUNG_HE.realistic], ['lite', RUNG_HE.lite], ['full', RUNG_HE.full], ['schematic', RUNG_HE.schematic]], (v) => (plan.quality = v as WallPlanSetting['quality']), 'plan-quality')}
              ${sel(trMsg('מעבר לתמונה מוכנה בלי מגע ובלי שינוי'), plan.idle_s, [['follow', FOLLOW_HE], [0, trMsg('לעולם לא')], [10, trMsg('10 שנ׳')], [30, trMsg('30 שנ׳')], [120, trMsg('2 דקות')], [600, trMsg('10 דקות')]], (v) => (plan.idle_s = v === 'follow' ? 'follow' : (Number(v) as WallPlanSetting['idle_s'])), 'plan-idle')}`
          : nothing}
      </div>`;
    return html`<sw-drawer open modal heading=${p.title} subheading=${p.username} data-wall-drawer @close=${() => this.closeDrawer()}>
      <div class="sec" data-wall-section="user"><h3>${trMsg('משתמש')}</h3>
        <sw-field label=${trMsg('כותרת')}><input type="text" maxlength="40" aria-label=${trMsg('כותרת')} data-wall-field="title" .value=${d.title} @input=${(e: Event) => { d.title = (e.target as HTMLInputElement).value; }} /></sw-field>
        ${tog(trMsg('פעיל'), d.enabled, (v) => (d.enabled = v), 'enabled')}
        ${tog(trMsg('גישה מרחוק'), d.remote, (v) => (d.remote = v), 'remote')}
        ${tog(trMsg('מסך קיר גם במחשב'), d.desktop, (v) => (d.desktop = v), 'desktop')}
        ${d.desktop ? html`<div class="muted" data-wall-desktop-note>${trMsg('מחשב בלי מגע יציג את מסך הקיר במקום המערכת')}</div>` : nothing}
        <div class="muted">${trMsg('תפקיד: קיוסק (מפה ווידאו חי בלבד)')}</div>
      </div>
      <div class="sec"><h3>${trMsg('מצלמות ופריסה')}</h3>
        <div class="muted">${c.cameras.length ? trMsg('נבחרו {camerasCount} מצלמות (עד 12); המספר הוא הסדר במסך', { camerasCount: c.cameras.length }) : trMsg('לא נבחרו מצלמות')}</div>
        <div class="cams">${this.cameras.map((cam) => {
          const on = c.cameras.includes(cam.id);
          const i = c.cameras.indexOf(cam.id);
          const id = `wc-${cam.id}`;
          return html`<div class=${on ? 'cam on' : 'cam'} data-wall-cam=${cam.id}>
            <input type="checkbox" id=${id} aria-label=${cam.name} .checked=${on} @change=${(e: Event) => this.toggleCam(cam.id, (e.target as HTMLInputElement).checked)} />
            <span class="ord" aria-hidden="true">${on ? i + 1 : ''}</span>
            <label for=${id}>${cam.name}</label>
            <span class="acts">${on ? html`<sw-button size="sm" variant="ghost" icon="arrowUp" iconOnly label=${trMsg('הקדמה: {name}', { name: cam.name })} ?disabled=${i === 0} @click=${() => this.moveCam(cam.id, -1)}></sw-button><sw-button size="sm" variant="ghost" icon="arrowDown" iconOnly label=${trMsg('דחייה: {name}', { name: cam.name })} ?disabled=${i === c.cameras.length - 1} @click=${() => this.moveCam(cam.id, 1)}></sw-button>` : nothing}</span>
          </div>`;
        })}</div>
        ${c.cameras.length > MAX_PER_PAGE ? html`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${trMsg('מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס', { MAX_PER_PAGE })}</div>` : nothing}
        ${sel(trMsg('פריסה'), c.layout, [['auto', trMsg('אוטומטית')], ['tablet-landscape', trMsg('טאבלט לרוחב')], ['tablet-portrait', trMsg('טאבלט לאורך')], ['single', trMsg('מצלמה אחת')]], (v) => (c.layout = v as WallConfig['layout']), 'layout')}
        ${sel(trMsg('דפדוף'), c.rotate_s, [[0, trMsg('אוטומטי')], [15, trMsg('15 שנ׳')], [30, trMsg('30 שנ׳')], [60, trMsg('דקה')], [120, trMsg('2 דקות')]], (v) => (c.rotate_s = Number(v) as WallConfig['rotate_s']), 'rotate')}
        ${sel(trMsg('ערכה'), c.theme, [['dark', trMsg('כהה')], ['light', trMsg('בהירה')], ['follow', trMsg('כמו המערכת')]], (v) => (c.theme = v as WallConfig['theme']), 'theme')}
        <div class="line"><span>${trMsg('שורת מצב')}</span><span class="chips" role="group" aria-label=${trMsg('שורת מצב')}>${STRIP_CHIPS.map((s) => html`<label><input type="checkbox" data-wall-strip=${s.id} .checked=${c.strip.includes(s.id)} @change=${(e: Event) => { c.strip = (e.target as HTMLInputElement).checked ? [...c.strip, s.id] : c.strip.filter((x) => x !== s.id); this.requestUpdate(); }} /><span>${s.label}</span></label>`)}</span></div>
        <sw-field label=${trMsg('ישויות בשורת המצב (עד 8, מופרדות בפסיק)')}><input type="text" dir="ltr" data-wall-field="entities" .value=${c.state_entities.join(', ')} @change=${(e: Event) => { c.state_entities = (e.target as HTMLInputElement).value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8); this.requestUpdate(); }} /></sw-field>
      </div>
      ${mapSection}
      ${this.renderAlarmSection(d, sel)}
      <div class="sec" data-wall-section="alerts"><h3>${trMsg('התראות במסך')}</h3>
        ${tog(trMsg('להציג התראות'), c.alerts.enabled, (v) => (c.alerts.enabled = v), 'alerts-enabled')}
        <div class="sub">${trMsg('קטגוריות')}</div>
        <span class="chips" role="group" aria-label=${trMsg('קטגוריות')}>${ALERT_CATEGORIES.map((k) => html`<label><input type="checkbox" data-wall-alert-cat=${k.id} .checked=${c.alerts.categories.includes(k.id)} @change=${(e: Event) => { c.alerts.categories = (e.target as HTMLInputElement).checked ? [...c.alerts.categories, k.id] : c.alerts.categories.filter((x) => x !== k.id); this.requestUpdate(); }} /><span>${k.label}</span></label>`)}</span>
        ${c.alerts.categories.length ? nothing : html`<div class="muted" data-wall-no-cat>${trMsg('לא נבחרה קטגוריה')}</div>`}
        ${sel(trMsg('חומרה מינימלית'), c.alerts.min_severity, [['info', trMsg('מידע ומעלה')], ['alert', trMsg('התראה ומעלה')], ['critical', trMsg('קריטי בלבד')]], (v) => (c.alerts.min_severity = v), 'alerts-min')}
        ${sel(trMsg('התראה מתקפלת לשורת המצב אחרי'), c.alerts.takeover_timeout_s, [[60, trMsg('דקה')], [120, trMsg('2 דקות')], [300, trMsg('5 דקות')], [600, trMsg('10 דקות')]], (v) => (c.alerts.takeover_timeout_s = Number(v)), 'alerts-timeout')}
        ${tog(trMsg('אישור התראה מהמסך (לחיצה ארוכה)'), c.alerts.ack_allowed, (v) => (c.alerts.ack_allowed = v), 'alerts-ack')}
        ${sel(trMsg('להעיר מסך ישן בהתראה מחומרה'), c.schedule.wake_on_alert_severity, [['critical', trMsg('קריטית')], ['alert', trMsg('התראה ומעלה')]], (v) => (c.schedule.wake_on_alert_severity = v), 'alerts-wake')}
      </div>
      <div class="sec" data-wall-section="frame"><h3>${trMsg('מסגרת תמונות')}</h3>
        ${tog(trMsg('מסגרת תמונות כשהמסך במנוחה'), c.frame.enabled, (v) => (c.frame.enabled = v), 'frame-enabled')}
        ${sel(trMsg('תיקיית תמונות'), c.frame.folder ?? '', [['', trMsg('ללא')], ...this.photoSets.map((x): [string, string] => [x.id, `${x.name} (${x.count})`])], (v) => (c.frame.folder = v || null), 'frame-folder')}
        ${c.frame.enabled && !c.frame.folder ? html`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${trMsg('בחרו תיקייה כדי להפעיל את המסגרת')}</div>` : nothing}
        <span><sw-button size="sm" icon="image" data-wall-photos-open @click=${() => (this.managingPhotos = true)}>${trMsg('ניהול התמונות')}</sw-button></span>
        ${sel(trMsg('מופיעה אחרי'), c.frame.idle_min, [[5, trMsg('5 דק׳')], [10, trMsg('10 דק׳')], [30, trMsg('30 דק׳')], [60, trMsg('שעה')]], (v) => (c.frame.idle_min = Number(v)), 'frame-idle')}
        ${sel(trMsg('החלפת תמונה כל'), c.frame.interval_s, [[15, trMsg('15 שנ׳')], [30, trMsg('30 שנ׳')], [60, trMsg('דקה')], [300, trMsg('5 דק׳')]], (v) => (c.frame.interval_s = Number(v)), 'frame-interval')}
        ${sel(trMsg('התאמה'), c.frame.fit, [['contain', trMsg('כל התמונה')], ['cover', trMsg('מילוי המסך')]], (v) => (c.frame.fit = v), 'frame-fit')}
        ${tog(trMsg('שעון ותאריך'), c.frame.clock, (v) => (c.frame.clock = v), 'frame-clock')}
        ${tog(trMsg('תנועה איטית בתמונה'), c.frame.motion === 'slow', (v) => (c.frame.motion = v ? 'slow' : 'none'), 'frame-motion')}
      </div>
      <div class="sec"><h3>${trMsg('שעות והגנה על המסך')}</h3>
        ${tog(trMsg('הזזת פיקסלים'), c.burn_in.shift, (v) => (c.burn_in.shift = v), 'shift')}
        ${sel(trMsg('עמעום אחרי'), c.burn_in.dim_after_min, [[0, trMsg('לעולם לא')], [10, trMsg('10 דק׳')], [30, trMsg('30 דק׳')], [60, trMsg('שעה')]], (v) => (c.burn_in.dim_after_min = Number(v)), 'dim')}
        ${sel(trMsg('ערבוב סדר כל'), c.burn_in.shuffle_h, [[0, trMsg('כבוי')], [1, trMsg('שעה')], [6, trMsg('6 שעות')]], (v) => (c.burn_in.shuffle_h = Number(v)), 'shuffle')}
        ${sel(trMsg('וידאו תקוע - להציג כבוי אחרי'), c.offline.show_last_frame_s, [[30, trMsg('30 שנ׳')], [60, trMsg('דקה')], [120, trMsg('2 דקות')]], (v) => (c.offline.show_last_frame_s = Number(v)), 'offline')}
        ${tog(trMsg('נוגעים במסך מעירים אותו'), c.schedule.wake_on_touch, (v) => (c.schedule.wake_on_touch = v), 'wake')}
        <div class="sub">${trMsg('חלונות ערות')} <span class="muted">${trMsg('(בלי חלון = תמיד פעיל)')}</span></div>${this.renderWindows()}
      </div>
      ${this.saveError
        ? html`<div class="msg err" role="alert" data-wall-save-error><sw-icon name="warning" size=${13}></sw-icon><span>${this.saveError}</span></div>
          ${this.saveStale ? html`<span><sw-button size="sm" icon="refresh" data-wall-save-reload ?disabled=${this.busy} @click=${() => void this.reloadEditing()}>${trMsg('טעינת הגרסה השמורה (השינויים בחלון הזה יימחקו)')}</sw-button></span>` : nothing}`
        : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => this.closeDrawer()}>${trMsg('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-wall-save ?disabled=${this.busy} @click=${() => void this.save()}>${trMsg('שמירה')}</sw-button>
    </sw-drawer>`;
  }

  private renderRemove() {
    const p = this.removing;
    if (!p) return nothing;
    return html`<sw-dialog open heading=${trMsg('להסיר את מסך הקיר?')} data-wall-remove-dialog @close=${() => (this.removing = null)}>
      <p class="confirm">${trMsg('הגישה של המשתמש {username} תוסר והמסך יחזור למסך הכניסה.', { username: p.username })}</p>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.removing = null)}>${trMsg('ביטול')}</sw-button>
      <sw-button slot="footer" variant="danger" data-wall-remove-confirm ?disabled=${this.busy} @click=${() => void this.doRemove()}>${trMsg('הסרה')}</sw-button>
    </sw-dialog>`;
  }

  protected render() {
    if (this.error && !this.profiles) {
      return html`<sw-page crumbs=${trMsg('הגדרות')} heading=${trMsg('מסכי קיר')}><sw-state-panel state="error" hint=${this.error} actionLabel=${trMsg('נסה שוב')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    }
    const n = this.profiles?.length ?? 0;
    const full = n >= this.max;
    return html`<sw-page crumbs=${trMsg('הגדרות')} heading=${trMsg('מסכי קיר')}>
      <div class="toolbar">
        <sw-button variant="primary" icon="plus" data-wall-add-open ?disabled=${full} @click=${() => void this.openAdd()}>${trMsg('הוספת משתמש מסך')}</sw-button>
        <sw-button icon="image" data-wall-photos-manage @click=${() => (this.managingPhotos = true)}>${trMsg('תמונות למסכי קיר')}</sw-button>
        <span class="grow"></span>
        ${this.error ? html`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : nothing}
        <span class=${full ? 'count full' : 'count'} data-wall-count title=${full ? trMsg('הגעתם למספר המסכים המרבי') : ''}>${trMsg('{n} / {max} מסכים', { n, max: this.max })}</span>
      </div>
      ${this.profiles ? this.renderList() : html`<sw-state-panel state="loading"></sw-state-panel>`}
      ${this.profiles ? this.renderGeneral() : nothing}
      ${this.renderAdd()}${this.renderDrawer()}${this.renderRemove()}
      <sw-wall-photo-sets ?open=${this.managingPhotos} @close=${() => (this.managingPhotos = false)} @sets-changed=${() => void this.loadPhotoSets()}></sw-wall-photo-sets>
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-wall': SystemWall;
  }
}
