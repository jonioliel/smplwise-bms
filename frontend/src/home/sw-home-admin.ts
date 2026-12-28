// HOME-SIMPLE-2420: user management > "ממשק ביתי" - for each person: which interface opens, whether they may switch, home only
// (also enforced by the server), the wall-panel lock with its room, and which rooms / categories the home interface shows. Plus the
// wall panels' exit code and the starting favourites (the administrator's own favourites, copied for everyone who never edited theirs).
// rbac.assign (the role assigner's own permission); every change is audited by the server. Never touches the home system's users.
// HOME-SIMPLE-2421: three sub-tabs - people, the installation settings (default interface of new people, wall-panel exit, room
// wallpaper) and the switch classification (light / not a light / protected: the system suggests by name, the administrator approves;
// many at once, filtered by suggestion / class / room). The classification needs system.configure (its stores are Settings').
// HOME-WALL-NIGHT-2500: a fourth sub-tab, "מסכי קיר" - the wall panels' rest screen, night mode and screen takeover (installation settings,
// the same PUT /home/settings; owner 22.11 Q70 / Q71 / Q73 / Q74). Drawn in this tab's own look: cards, switch rows and option lists.
// HOME-PERMS-WARN-2550 (LOWS-BACKEND-2550 finding D-11, question 3 = a): a read-only warning under a person's categories when the electricity
// bill, electricity or water category is on and the person's permission reads that data for the whole site (`site_wide`), on a site with
// more than one billing customer (`shared_scope.customers`; unknown = shown). There is no person -> customer / meter binding yet. Changes nothing.
// HOME-PERMS-WARN-2550 (owner Q2 = a): one line under the room list - it hides rooms on the home main screen only; cameras, recordings and
// device actions follow the person's permissions (the server filters the home overview by it, nothing else).
import { P3_MODULE_LABEL } from './home-p3-logic'; // HOME-V3-P3-2432
import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { fill } from '../i18n/core';
import { live } from 'lit/directives/live.js';
import { ApiError, api, apiUrl, describeError, get, patch, post, put } from '../api/client';
import type * as V3Wire from '../api/generated/wire-home-v3';
import type * as HiWire from '../api/generated/wire-home-interface';
import { session } from '../api/session';
import { dateInputLang } from '../api/day-format';
import { GALLERY, galleryCss } from './home-wall';
import { getHomePrefs, getOverview, type HomeModule, type Overview } from './home-api';
import { policyChange, type PolicyEdit } from './policy-change';
import '../components/sw-button';
import '../components/sw-toggle';
import '../components/sw-view-switch';
import '../components/sw-segmented'; // HOME-WALL-NIGHT-2500: the rest time keys
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-tabs';
import '../components/sw-state-panel';
import { ReadBack } from '../components/read-back';
import '../components/sw-dropdown'; // MULTI-BUILDING-HOME-2500: the person's building
import '../components/sw-icon'; // HOME-PERMS-WARN-2550: the site-wide warning
import { tr } from '../i18n/msg/home';

/* The page's rows are the backend's response models (wire/home_interface.py, ../api/generated/wire-home-interface.ts); narrowed on
 * purpose: a row's room keys and categories. HOME-V3-P1-2430: `guests` = may invite a guest from the home interface; `can_invite` = holds
 * the visitor-invite permission somewhere. */
type PolicyRow = Omit<HiWire.HomeUserPolicy, 'rooms' | 'modules'> & { rooms: string[] | null; modules: HomeModule[] | null };
type SwitchClass = 'light' | 'not_light' | 'protected';
type SwitchRow = HiWire.SwitchClassRow;
type InstallSettings = HiWire.HomeInstallSettings;
/** HOME-V3-FOLLOWUP-A-2431 (owner answer 2): the visitor-invitation switch (GET|PUT access/visitors/settings, system administrator only;
 *  OFF at install). `effective` is false while the installation's external access is off too. 'denied' = the viewer may not change it. */
interface VisitorSwitch { visitors: 'on' | 'off'; effective: boolean; external_grants: 'on' | 'off' }
const CLASS_LABEL: Record<SwitchClass, string> = { light: tr('תאורה'), not_light: tr('לא תאורה'), protected: tr('מוגן') };
const LOCKED_LABEL: Record<string, string> = { alarm_managed: tr('נשלט ממסך האזעקה'), media_managed: tr('נשלט ממסך המולטימדיה'), doors_layer: tr('בשכבת הדלתות') };
const PAGE = 20;

type Policies = Omit<HiWire.HomePolicies, 'users' | 'modules'> & { users: PolicyRow[]; modules: HomeModule[] };

const MODULE_LABEL: Record<HomeModule, string> = {
  lights: tr('תאורה'), climate: tr('אקלים'), shades: tr('תריסים'), doors: tr('דלתות'), cameras: tr('מצלמות'), energy: tr('חשמל'), alerts: tr('התראות'), scenes: tr('סצנות'), security: tr('אבטחה'),
  presence: tr('מי בבית'), calendar: tr('יומן וחדרים משותפים'), notices: tr('לוח הודעות'), tickets: tr('פניות שירות'), schedules: tr('תזמונים'), // HOME-V3-P2-2431
  ...P3_MODULE_LABEL, // HOME-V3-P3-2432
  recordings: tr('הקלטות'), log: tr('יומן הבית'), intercom: tr('אינטרקום'), // HOME-V3-FOLLOWUP-A-2431 (owner answer 1)
};

@customElement('sw-home-admin')
export class SwHomeAdmin extends LitElement {
  static styles = css`
    /* HOME-V3-P1-2430: a room's wallpaper for everyone */
    .walls { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); margin-block-start: 10px; }
    .wopt { display: grid; gap: var(--sw-s-1); justify-items: center; inline-size: 88px; padding: var(--sw-s-1h); border: 1px solid var(--sw-border); border-radius: 10px; background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: 13px; cursor: pointer; min-block-size: 44px; }
    .wopt[aria-pressed="true"] { outline: 2px solid var(--sw-accent); outline-offset: 1px; }
    .wpv { inline-size: 72px; block-size: 44px; border-radius: 6px; background: var(--sw-surface-2); }
    .up { display: inline-flex; align-items: center; min-block-size: 40px; padding: 0 var(--sw-s-3h); border-radius: 8px; border: 1px solid var(--sw-border); cursor: pointer; }

    :host { display: block; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: var(--sw-gap-lg); align-items: start; }
    @media (max-width: 900px) { .grid { grid-template-columns: minmax(0, 1fr); } }
    .card { background: var(--sw-surface); border: 1px solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3); min-inline-size: 0; }
    .users { display: grid; gap: 2px; padding: var(--sw-s-1h); }
    .u { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-block-size: 44px; padding: 0 10px; border: 0; border-radius: var(--sw-r-md); background: none; color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; }
    .u[aria-current='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .u b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
    .chip { font-size: var(--sw-fs-xs); padding: 2px var(--sw-s-2); border-radius: 999px; background: var(--sw-surface-2); color: var(--sw-text-2); white-space: nowrap; }
    .chip.home { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    h3 { margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-lg); color: var(--sw-heading); }
    .srow { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-3); align-items: center; padding-block: 10px; border-block-start: 1px solid var(--sw-border); }
    .note { color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    .cols { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sw-s-4); border-block-start: 1px solid var(--sw-border); padding-block-start: 10px; }
    @media (max-width: 600px) { .cols { grid-template-columns: 1fr; } }
    .chk { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 32px; font-size: var(--sw-fs-sm); }
    .chk input { inline-size: var(--sw-check-size); block-size: var(--sw-check-size); accent-color: var(--sw-accent); }
    .grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr)); gap: var(--sw-gap-lg); align-items: start; }
    .srow.stack { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); }
    .times { display: flex; gap: var(--sw-s-3); flex-wrap: wrap; align-items: center; }
    .times label { display: inline-flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    select, input[type='password'], input[type='time'] { font: inherit; min-block-size: 36px; border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-md); background: var(--sw-surface); color: var(--sw-text); padding: 0 10px; }
    .msg { margin-block: var(--sw-s-2); font-size: var(--sw-fs-sm); } .msg.err { color: var(--sw-danger); } .msg.ok { color: var(--sw-success); }
    .extra { display: grid; gap: 10px; margin-block-start: var(--sw-s-4); }
    .inline { display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; }
    .subtabs { margin-block-end: var(--sw-s-4); }
    .opts { display: grid; gap: var(--sw-s-1h); }
    .opt { display: flex; gap: 10px; align-items: flex-start; padding: var(--sw-s-2) 10px; border-radius: var(--sw-r-md); cursor: pointer; }
    .opt:hover { background: var(--sw-surface-2); }
    .opt input { margin-block-start: 3px; accent-color: var(--sw-accent); inline-size: 16px; block-size: 16px; }
    .opt b { display: block; font-weight: 600; }
    .filters { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-block-end: 10px; }
    .bulk { position: sticky; inset-block-start: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-2) 10px; margin-block-end: var(--sw-s-2);
      border-radius: var(--sw-r-md); background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .bulk[hidden] { display: none; }
    .bulk .count { font-weight: 600; margin-inline-end: auto; }
    table { inline-size: 100%; border-collapse: collapse; font-size: var(--sw-fs-sm); }
    th, td { text-align: start; padding: var(--sw-s-2) var(--sw-s-1h); border-block-end: 1px solid var(--sw-border); vertical-align: middle; }
    th { color: var(--sw-text-3); font-weight: 600; font-size: var(--sw-fs-xs); }
    td.c { inline-size: 32px; }
    td input, th input { inline-size: 16px; block-size: 16px; accent-color: var(--sw-accent); }
    tr[aria-selected='true'] td { background: var(--sw-surface-2); }
    .cls { font-size: var(--sw-fs-xs); padding: 2px var(--sw-s-2); border-radius: 999px; background: var(--sw-surface-2); color: var(--sw-text-2); white-space: nowrap; }
    .cls.light { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .cls.protected { background: var(--sw-surface-3, var(--sw-surface-2)); color: var(--sw-heading); font-weight: 600; }
    .sug { display: inline-flex; gap: var(--sw-s-1h); align-items: center; flex-wrap: wrap; }
    .sug .why { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    /* HOME-PERMS-WARN-2550: the site-wide data warning (the access screens' callout, warning tone) */
    .warn { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--sw-s-2); align-items: start; margin-block-start: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .warn > sw-icon { color: var(--sw-warning-text); }
    .warn b { display: block; color: var(--sw-warning-text); }
    .warn ul { margin: var(--sw-s-1) 0; padding-inline-start: var(--sw-s-4); display: grid; gap: var(--sw-s-1); }
    .warn .note { color: var(--sw-text-2); }
    .pager { display: flex; gap: var(--sw-s-2); align-items: center; justify-content: flex-end; margin-block-start: var(--sw-s-2); color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
  `;

  @state() private data: Policies | null = null;
  @state() private rooms: Overview['rooms'] = [];
  @state() private sel = '';
  @state() private error = '';
  @state() private message = '';
  @state() private busy = false;
  @state() private code = '';
  @state() private sub: 'users' | 'install' | 'wall' | 'switches' = 'users';
  @state() private inst: InstallSettings | null = null;
  @state() private vis: VisitorSwitch | 'denied' | null = null;
  @state() private sw: SwitchRow[] | null = null;
  @state() private swError = '';
  @state() private swSel = new Set<string>();
  @state() private swFilter: 'all' | 'suggested' | SwitchClass = 'all';
  @state() private swArea = '';
  @state() private swPage = 0;

  connectedCallback(): void {
    super.connectedCallback();
    void this.load();
  }

  /** '' when the data was read, else why it was not. */
  private async load(): Promise<string> {
    try {
      const [p, ov, st] = await Promise.all([get<Policies>('home/policies'), getOverview().catch(() => null), get<HiWire.HomeSettingsView>('home/settings').catch(() => null)]);
      this.data = p;
      this.inst = st?.settings ?? null;
      this.rooms = ov?.rooms ?? [];
      if (!this.sel && p.users[0]) this.sel = p.users[0].user_id;
      this.error = '';
      this.back.landed();
    } catch (err) {
      this.error = describeError(err);
    }
    void this.loadVisitors();
    return this.error;
  }

  /** SCREEN-FIXES-2780: "saved" only with the saved state on the screen - the switches stay where the server's last answer put them. */
  private readonly back = new ReadBack(this, async () => {
    const failed = await this.load();
    this.error = '';
    return failed;
  });

  private async loadVisitors() {
    // only a system administrator reads the switch (asking otherwise would only write a refused read to the audit)
    const me = this.data?.users.find((x) => x.user_id === session.me?.user.id);
    if (!me?.system_admin) {
      this.vis = this.data ? 'denied' : null;
      return;
    }
    try {
      this.vis = await get<VisitorSwitch>('access/visitors/settings');
    } catch {
      this.vis = 'denied'; // only a system administrator reads / changes the switch (the route says so, audited)
    }
  }

  private async saveVisitors(on: boolean) {
    this.message = '';
    this.busy = true;
    try {
      this.vis = await put<VisitorSwitch>('access/visitors/settings', { visitors: on ? 'on' : 'off' });
      this.message = on ? (this.vis.effective ? tr('הזמנת אורחים הופעלה.') : tr('נשמר. הזמנת אורחים תפעל רק כשגם הגישה החיצונית מופעלת.')) : tr('הזמנת אורחים כובתה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private visitorsCard() {
    const v = this.vis;
    if (v === null) return nothing;
    const on = v !== 'denied' && v.visitors === 'on';
    const note = v === 'denied' ? tr('רק מנהל מערכת יכול להפעיל או לכבות.') : !on ? tr('כבוי (ברירת המחדל בהתקנה). כשמופעל, רק מי שסומן "רשאי להזמין אורחים" ויש לו הרשאה יכול להזמין.')
      : v.effective ? tr('מופעל. רק מי שסומן "רשאי להזמין אורחים" ויש לו הרשאה יכול להזמין. קוד האורח לא מוצג למזמין.') : tr('מופעל, אבל לא פועל עדיין: צריך להפעיל גם את הגישה החיצונית בהגדרות הגישה.');
    return html`<section class="card" aria-label="${tr('הזמנת אורחים')}" data-home-visitors><h3>${tr('הזמנת אורחים')}</h3>
      <div class="srow"><div><b>${tr('הזמנת אורחים מהממשק הביתי')}</b><div class="note">${note}</div></div><sw-toggle controlled label="${tr('הזמנת אורחים מהממשק הביתי')}" labelHidden data-home-visitors-switch ?checked=${on} ?disabled=${v === 'denied' || this.busy} @change=${(e: CustomEvent<{ checked: boolean }>) => this.saveVisitors(e.detail.checked)}></sw-toggle></div></section>`;
  }

  // FIX-FE-2570 (deep review FE-02): every switch on this page saves at once, so each is `controlled`: a press only asks (the handlers read
  // `detail.checked`) and the switch moves when the saved answer re-renders it; a refused or failed save leaves it on the server's state.
  // LOST-EDITS-REST-2830: only what the press changed goes out, with the value it was pressed on. When somebody else changed the same thing
  // meanwhile nothing is saved, the card shows what is saved now, and the message asks to look and press again.
  private async save(u: PolicyRow, press: PolicyEdit) {
    const body = policyChange(u, press);
    if (!body) return this.requestUpdate();
    // what is pressed is off while it is saved, and loses the keyboard; in a switch or a list it is the button inside
    const at = (this.renderRoot as ShadowRoot).activeElement;
    const key = (at?.shadowRoot?.activeElement ?? at) as HTMLElement | null;
    this.busy = true;
    this.message = '';
    try {
      await patch(`home/policies/${encodeURIComponent(u.user_id)}`, body);
      await this.back.confirm(() => (this.message = tr('נשמר.')));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'changed_meanwhile') await this.load();
      this.error = describeError(err);
    } finally {
      this.busy = false;
      await this.updateComplete;
      await (at as Partial<LitElement> | null)?.updateComplete;
      // the choice of a list is gone with the list: its button then. Nowhere when the person went on to another place
      if (document.activeElement === document.body) (key?.isConnected ? key : at?.shadowRoot?.querySelector('button'))?.focus();
    }
  }

  private async saveCode() {
    try {
      const r = await put<HiWire.KioskCodeSet>('home/kiosk-code', { code: this.code || null });
      this.code = '';
      this.message = r.kiosk_code_set ? tr('קוד היציאה של מסכי הקיר נשמר.') : tr('קוד היציאה נמחק.');
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async seedFromMine() {
    try {
      const mine = await getHomePrefs();
      await put('home/seed', { seed: mine.favourites });
      this.message = tr('המועדפים שלך נשמרו כמועדפי ההתחלה של כולם.');
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async loadSwitches() {
    try {
      this.sw = (await get<HiWire.SwitchClasses>('home/switches')).switches;
      this.swError = '';
    } catch (err) {
      this.swError = describeError(err);
    }
  }

  private async saveInstall(patch: Partial<InstallSettings>, done = tr('נשמר. משתמשים קיימים לא הושפעו.')) {
    this.message = '';
    this.error = '';
    try {
      this.inst = (await put<HiWire.HomeSettingsSaved>('home/settings', patch)).settings;
      this.message = done;
    } catch (err) {
      this.error = describeError(err);
      // FIX-MH4-2572 (MH4-10): the options are drawn `live` from the saved settings - this redraw puts the pressed radio back on the
      // saved option (Lit alone saw the same value and left the unsaved choice on the screen)
      this.requestUpdate();
    }
  }

  private swVisible(): SwitchRow[] {
    return (this.sw ?? []).filter((r) => (this.swFilter === 'all' ? true : this.swFilter === 'suggested' ? !!r.suggest : r.class === this.swFilter) && (!this.swArea || (r.area_id ?? '') === this.swArea));
  }

  private async mark(mark: SwitchClass, ids: string[]) {
    if (!ids.length) return;
    this.busy = true;
    this.message = '';
    try {
      const r = await post<HiWire.SwitchClassesSaved>('home/switches', { entity_ids: ids, mark });
      this.message = tr('סומנו {changed} כ"{v1}".{v2}', { changed: r.changed, v1: CLASS_LABEL[mark], v2: r.refused ? tr(' {refused} לא שונו (שליטה ממסך אחר).', { refused: r.refused }) : '' });
      this.swSel = new Set();
      await this.loadSwitches();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async approveSelected() {
    const rows = (this.sw ?? []).filter((r) => this.swSel.has(r.entity_id) && r.suggest);
    for (const c of ['light', 'protected', 'not_light'] as SwitchClass[]) {
      const ids = rows.filter((r) => r.suggest === c).map((r) => r.entity_id);
      if (ids.length) await this.mark(c, ids);
    }
  }

  private installPane() {
    const i = this.inst;
    if (!i) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const opt = <K extends keyof InstallSettings>(k: K, v: InstallSettings[K], title: string, note: string) => html`<label class="opt"><input type="radio" name=${k} .checked=${live(i[k] === v)} data-install=${`${k}:${v}`} @change=${() => this.saveInstall({ [k]: v } as Partial<InstallSettings>)}><span><b>${title}</b><span class="note">${note}</span></span></label>`;
    return html`<div class="grid">
      <section class="card" aria-label="${tr('ממשק למשתמשים חדשים')}"><h3>${tr('ממשק למשתמשים חדשים')}</h3><p class="note">${tr('חל רק על מי שעוד לא הוגדר. משתמשים קיימים נשארים עם מה שיש להם.')}</p><div class="opts">
        ${opt('default_mode', 'full_all', tr('ממשק מלא לכולם'), tr('ברירת המחדל. כל אחד יכול לעבור לממשק הביתי מהתפריט האישי.'))}
        ${opt('default_mode', 'home_regular', tr('ביתי למשתמשים רגילים, מלא למנהלים'), tr('מנהל = מנהל מערכת או מי שרשאי להגדיר את המערכת.'))}
        ${opt('default_mode', 'choose', tr('בחירה בכניסה הראשונה'), tr('בכניסה הראשונה מוצג מסך בחירה בין שני הממשקים, והבחירה נשמרת.'))}
      </div></section>
      <section class="card" aria-label="${tr('מסכי קיר ורקע')}"><h3>${tr('מסכי קיר')}</h3><div class="opts">
        ${opt('kiosk_exit', 'code', tr('נעול, יציאה בקוד מנהל'), tr('ברירת המחדל. לחיצה ארוכה על השעון מבקשת את הקוד.'))}
        ${opt('kiosk_exit', 'none', tr('נעול לממשק הביתי ולחדר שלו, בלי יציאה'), tr('אין תפריט אישי ואין דרך לצאת מהמסך עצמו. משנים רק מכאן.'))}
      </div>
      <h3 style="margin-block-start:var(--sw-s-4)">${tr('רקע לחדרים')}</h3><div class="opts">
        ${opt('wallpaper', 'none', tr('בלי רקע'), tr('ברירת המחדל: מסך נקי.'))}
        ${opt('wallpaper', 'gallery', tr('גלריה מוכנה'), tr('כל משתמש בוחר רקע מעומעם לכל חדר מתוך גלריה מובנית.'))}
        ${opt('wallpaper', 'gallery_image', tr('גלריה ותמונה אישית'), tr('בנוסף אפשר להעלות תמונה לחדר (JPEG או PNG, עד 2 MB). התמונה נשמרת בשרת ונראית רק למי שהעלה אותה.'))}
      </div></section>${this.buildingsCard(opt)}${this.roomWallPane()}${this.visitorsCard()}</div>`;
  }

  /** MULTI-BUILDING-HOME-2500 (owner Q64): only on a multi-building site - whether the home interface offers "כל הבניינים". */
  private buildingsCard(opt: (k: 'building_all', v: InstallSettings['building_all'], title: string, note: string) => unknown) {
    if (!this.data?.buildings?.length) return nothing;
    return html`<section class="card" aria-label="${tr('ריבוי בניינים')}" data-home-buildings><h3>${tr('ריבוי בניינים')}</h3><p class="note">${tr('בכל אתר עם כמה בניינים, הממשק הביתי מציג בניין אחד בכל פעם.')}</p><div class="opts">
        ${opt('building_all', 'hide', tr('בניין אחד בכל פעם'), tr('ברירת המחדל. מחליפים בניין בכפתור הבניין שליד שם החדר.'))}
        ${opt('building_all', 'allow', tr('גם "כל הבניינים"'), tr('מוסיף לבחירה את כל הבניינים יחד. "כבה הכל" לא מוצע במצב הזה: הוא תמיד של בניין אחד.'))}
      </div></section>`;
  }

  // ---------------------------------------------------------------- HOME-WALL-NIGHT-2500: the wall panels' rest screen, night and takeover

  private wallPane() {
    const i = this.inst;
    if (!i) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const done = tr('נשמר. מסכי הקיר יקבלו את השינוי בטעינה הבאה של הנתונים.');
    const save = (patch: Partial<InstallSettings>) => this.saveInstall(patch, done);
    const opt = <K extends 'wall_night_dim' | 'wall_takeover'>(k: K, v: InstallSettings[K], title: string, note: string) => html`<label class="opt"><input type="radio" name=${k} .checked=${live(i[k] === v)} data-install=${`${k}:${v}`} ?disabled=${k === 'wall_night_dim' && i.wall_night === 'off'} @change=${() => save({ [k]: v } as Partial<InstallSettings>)}><span><b>${title}</b><span class="note">${note}</span></span></label>`;
    const mins = (['1', '2', '5', '10', '15'] as const).map((m) => ({ value: m, label: m === '1' ? tr('דקה') : tr('{m} דק׳', { m }), attrs: { 'data-rest-after': m } }));
    const time = (k: 'wall_night_start' | 'wall_night_end', label: string) => html`<label>${label}<input type="time" lang=${dateInputLang()} step="60" dir="ltr" data-install-time=${k} .value=${i[k]} ?disabled=${i.wall_night === 'off'} @change=${(e: Event) => { const v = (e.target as HTMLInputElement).value; if (/^\d{2}:\d{2}$/.test(v) && v !== i[k]) void save({ [k]: v }); }}></label>`;
    const empty = i.wall_night === 'on' && i.wall_night_start === i.wall_night_end;
    // HOME-NEXT-2500 (owner 22.11, Q72): a shared wall panel has no "קראתי"; a notice is "new" for 48 hours (or 24 / 72 hours, a week, or
    // the panel's own "קראתי" as before). An urgent notice takes the screen over only while it is new.
    const fresh: [InstallSettings['wall_notice_new'], string][] = [['24', tr('יממה')], ['48', tr('יומיים')], ['72', tr('3 ימים')], ['168', tr('שבוע')], ['read', tr('לפי «קראתי»')]];
    const freshOpts = fresh.map(([value, label]) => ({ value, label, attrs: { 'data-notice-new': value } }));
    return html`<p class="note">${tr('חל על כל המשתמשים שמוגדרים כמסך קיר (בלשונית «משתמשים», «מצב מסך קיר»).')}</p><div class="grid3" data-home-wall-settings>
      <section class="card" aria-label="${tr('מסך מנוחה')}"><h3>${tr('מסך מנוחה')}</h3>
        <div class="srow"><div><b>${tr('מסך מנוחה')}</b><div class="note">${tr('שעה, מזג אוויר, מה יש היום, דלתות ואזעקה. הנגיעה הראשונה רק מעירה את המסך.')}</div></div><sw-toggle controlled label="${tr('מסך מנוחה')}" labelHidden data-wall-rest-toggle ?checked=${i.wall_rest === 'on'} @change=${(e: CustomEvent<{ checked: boolean }>) => save({ wall_rest: e.detail.checked ? 'on' : 'off' })}></sw-toggle></div>
        <div class="srow stack"><div><b>${tr('אחרי כמה זמן בלי נגיעה')}</b><div class="note">${tr('ברירת המחדל: 2 דקות. כשמסך המנוחה כבוי, זה הזמן שאחריו המסך מוחשך בלילה.')}</div></div><sw-segmented size="sm" label="${tr('אחרי כמה זמן בלי נגיעה')}" data-wall-rest-after .options=${mins} value=${i.wall_rest_after} @change=${(e: CustomEvent<SegmentedChange>) => { if (e.detail.value !== i.wall_rest_after) void save({ wall_rest_after: e.detail.value as InstallSettings['wall_rest_after'] }); }}></sw-segmented></div>
      </section>
      <section class="card" aria-label="${tr('מצב לילה')}"><h3>${tr('מצב לילה')}</h3>
        <div class="srow"><div><b>${tr('מצב לילה')}</b><div class="note">${tr('בשעות הלילה רק מחשיכים את המסך. זה עובד בכל טאבלט, בלי לגעת בתאורה האחורית של המכשיר.')}</div></div><sw-toggle controlled label="${tr('מצב לילה')}" labelHidden data-wall-night-toggle ?checked=${i.wall_night === 'on'} @change=${(e: CustomEvent<{ checked: boolean }>) => save({ wall_night: e.detail.checked ? 'on' : 'off' })}></sw-toggle></div>
        <div class="srow stack"><div><b>${tr('שעות הלילה')}</b><div class="note">${empty ? tr('שעת ההתחלה ושעת הסיום זהות, ולכן אין לילה.') : tr('ברירת המחדל: 23:00 עד 06:00, לפי השעון של הבניין.')}</div></div><div class="times">${time('wall_night_start', tr('מ-'))}${time('wall_night_end', tr('עד'))}</div></div>
        <div class="opts" style="margin-block-start:var(--sw-s-2)">
          ${opt('wall_night_dim', 'soft', tr('החשכה קלה'), tr('המסך עדיין קריא מרחוק.'))}
          ${opt('wall_night_dim', 'medium', tr('החשכה בינונית'), tr('ברירת המחדל.'))}
          ${opt('wall_night_dim', 'strong', tr('החשכה חזקה'), tr('לחדר שינה או למסדרון חשוך.'))}
        </div>
      </section>
      <section class="card" aria-label="${tr('השתלטות על המסך')}"><h3>${tr('השתלטות על המסך')}</h3><p class="note">${tr('מה מעיר את המסך ומופיע על כולו, גם בלילה. שיחת דלת תמיד קודמת.')}</p><div class="opts">
        ${opt('wall_takeover', 'alarm_urgent', tr('אזעקה והודעה דחופה'), tr('ברירת המחדל. הודעה דחופה מלוח ההודעות מופיעה פעם אחת בכל מסך, כל עוד היא חדשה.'))}
        ${opt('wall_takeover', 'alarm', tr('רק אזעקה'), tr('הודעות דחופות מופיעות רק בלוח ההודעות.'))}
        ${opt('wall_takeover', 'call_only', tr('רק שיחת דלת, כמו קודם'), tr('אזעקה והודעות לא משתלטות על המסך.'))}
      </div>
        <div class="srow stack" data-wall-notice-new style="margin-block-start:var(--sw-s-3)"><div><b>${tr('כמה זמן הודעה מסומנת «חדש»')}</b><div class="note">${i.wall_notice_new === 'read' ? tr('כמו קודם: כל מסך קיר מסמן «קראתי» לעצמו, וההודעה כבר לא חדשה אחרי שמישהו קרא אותה בו.') : tr('מסך קיר משותף לכל הבית, ולכן אין בו «קראתי». הודעה מסומנת «חדש» מרגע הפרסום. ברירת המחדל: יומיים.')}</div></div><sw-segmented size="sm" label="${tr('כמה זמן הודעה מסומנת «חדש»')}" .options=${freshOpts} value=${i.wall_notice_new} @change=${(e: CustomEvent<SegmentedChange>) => { if (e.detail.value !== i.wall_notice_new) void save({ wall_notice_new: e.detail.value as InstallSettings['wall_notice_new'] }); }}></sw-segmented></div>
      </section></div>`;
  }

  // ---------------------------------------------------------------- HOME-V3-P1-2430: a room's wallpaper for everyone (owner decision 16b)

  @state() private walls: Record<string, string> | null = null;
  @state() private wallRoom = '';
  @state() private wallStamp = 0;

  private wallsLoading = false;

  private async loadWalls() {
    if (this.wallsLoading) return;
    this.wallsLoading = true;
    try {
      this.walls = (await get<V3Wire.RoomWallpaperList>('home/room-wallpapers')).walls;
    } catch {
      this.walls = {};
    }
    this.wallsLoading = false;
  }

  private async setWall(room: string, value: string) {
    this.busy = true;
    try {
      this.walls = (await put<V3Wire.RoomWallpapers>(`home/room-wallpapers/${encodeURIComponent(room)}`, { value })).walls;
      this.message = tr('הרקע נשמר');
    } catch (err) {
      this.message = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async uploadWall(room: string, e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (!/^image\/(jpeg|png)$/.test(f.type) || f.size > 2_000_000) { this.message = tr('אפשר להעלות JPEG או PNG עד 2 MB.'); return; }
    const form = new FormData();
    form.append('file', f);
    try {
      this.walls = (await api<V3Wire.RoomWallpaperImage>(`home/room-wallpapers/${encodeURIComponent(room)}/image`, { method: 'PUT', body: form })).walls;
      this.wallStamp = Date.now();
      this.message = tr('התמונה נשמרה כרקע לכולם');
    } catch (err) {
      this.message = describeError(err);
    }
  }

  private roomWallPane() {
    const mode = this.inst?.wallpaper ?? 'none';
    if (mode === 'none') return nothing;
    if (this.walls == null) { void this.loadWalls(); return html`<section class="card"><sw-state-panel state="loading"></sw-state-panel></section>`; }
    const room = this.wallRoom || this.rooms[0]?.id || '';
    const cur = this.walls[room] ?? '';
    const opts: [string, string, string][] = [['', tr('בלי רקע'), ''], ...GALLERY.map((g) => ['g:' + g.id, g.name, galleryCss(g.id)] as [string, string, string])];
    return html`<section class="card" aria-label="${tr('רקע לחדר לכולם')}" data-home-room-walls><h3>${tr('רקע לחדר לכולם')}</h3><p class="note">${tr('למשל למסכי קיר. רקע שאדם בחר לעצמו גובר על זה, חוץ ממסך קיר: שם הרקע שנבחר כאן תמיד מוצג.')}</p>
      <div class="inline"><select aria-label="${tr('חדר')}" @change=${(e: Event) => { this.wallRoom = (e.target as HTMLSelectElement).value; }}>${this.rooms.map((r) => html`<option value=${r.id} ?selected=${r.id === room}>${r.name}${this.walls![r.id] ? ' ·' : ''}</option>`)}</select>
      ${mode === 'gallery_image' && room ? html`<label class="up"><input type="file" accept="image/jpeg,image/png" hidden data-home-room-wall-upload @change=${(e: Event) => this.uploadWall(room, e)}><span>${cur === 'img' ? tr('החלפת התמונה') : tr('תמונה לחדר')}</span></label>` : nothing}</div>
      <div class="walls">${opts.map(([id, name, bg]) => html`<button class="wopt" aria-pressed=${String(id === cur)} data-home-room-wall=${id || 'none'} ?disabled=${this.busy || !room} @click=${() => this.setWall(room, id)}><span class="wpv" style=${bg ? `background:${bg}` : nothing}></span>${name}</button>`)}${cur === 'img' ? html`<button class="wopt" aria-pressed="true"><span class="wpv" style=${`background:url("${apiUrl('home/room-wallpapers/' + encodeURIComponent(room) + '/image')}?v=${this.wallStamp}") center / cover`}></span>${tr('תמונה')}</button>` : nothing}</div></section>`;
  }

  private switchesPane() {
    if (this.swError) return html`<sw-state-panel state="error" hint=${this.swError} actionLabel="${tr('נסה שוב')}" @action=${() => this.loadSwitches()}></sw-state-panel>`;
    if (!this.sw) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const vis = this.swVisible();
    const pages = Math.max(1, Math.ceil(vis.length / PAGE));
    const pg = Math.min(this.swPage, pages - 1);
    const rows = vis.slice(pg * PAGE, pg * PAGE + PAGE);
    const areas = [...new Map(this.sw.filter((r) => r.area_id).map((r) => [r.area_id!, r.area_name ?? r.area_id!])).entries()];
    const sel = this.swSel;
    const allVis = vis.length > 0 && vis.every((r) => sel.has(r.entity_id));
    const suggested = this.sw.filter((r) => r.suggest).length;
    const setSel = (next: Set<string>) => { this.swSel = next; };
    const toggle = (id: string, on: boolean) => { const n = new Set(sel); if (on) n.add(id); else n.delete(id); setSel(n); };
    const selSuggested = [...sel].filter((id) => this.sw!.find((r) => r.entity_id === id)?.suggest).length;
    return html`<section class="card" aria-label="${tr('סיווג מפסקים')}" data-home-switches>
      <h3>${tr('סיווג מפסקים')}</h3>
      <p class="note">${tr('תאורה נכבית ב"כיבוי החדר" וב"כיבוי הכל". "לא תאורה" (דוד, מקרר, משאבה...) לא נכבה בכיבוי כללי. "מוגן" גם מבקש אישור לפני כיבוי ידני ולא נכלל בשום פעולה קבוצתית. המערכת מציעה לפי השם, ואתם מאשרים.')}</p>
      <div class="filters">
        <sw-tabs segmented group-label="${tr('סינון')}" data-sw-filter .items=${[{ id: 'all', label: tr('הכל'), count: this.sw.length }, { id: 'suggested', label: tr('הצעות'), count: suggested }, { id: 'light', label: tr('תאורה') }, { id: 'not_light', label: tr('לא תאורה') }, { id: 'protected', label: tr('מוגן') }]} .active=${this.swFilter} @change=${(e: CustomEvent<{ id: string }>) => { this.swFilter = e.detail.id as typeof this.swFilter; this.swPage = 0; }}></sw-tabs>
        <select aria-label="${tr('חדר')}" data-sw-area @change=${(e: Event) => { this.swArea = (e.target as HTMLSelectElement).value; this.swPage = 0; }}><option value="">${tr('כל החדרים')}</option>${areas.map(([id, name]) => html`<option value=${id} ?selected=${this.swArea === id}>${name}</option>`)}</select>
      </div>
      <div class="bulk" ?hidden=${!sel.size} role="toolbar" aria-label="${tr('פעולה על המסומנים')}" data-sw-bulk>
        <span class="count">${fill(`{n} ${tr('מסומנים')}`, { n: sel.size })}</span>
        ${selSuggested ? html`<sw-button size="sm" variant="primary" ?disabled=${this.busy} data-sw-approve @click=${() => this.approveSelected()}>${tr('אישור ההצעות (')}${selSuggested})</sw-button>` : nothing}
        <sw-button size="sm" ?disabled=${this.busy} data-sw-mark="light" @click=${() => this.mark('light', [...sel])}>${tr('תאורה')}</sw-button>
        <sw-button size="sm" ?disabled=${this.busy} data-sw-mark="not_light" @click=${() => this.mark('not_light', [...sel])}>${tr('לא תאורה')}</sw-button>
        <sw-button size="sm" ?disabled=${this.busy} data-sw-mark="protected" @click=${() => this.mark('protected', [...sel])}>${tr('מוגן')}</sw-button>
        <sw-button size="sm" variant="ghost" @click=${() => setSel(new Set())}>${tr('ניקוי')}</sw-button>
      </div>
      ${vis.length ? html`<table>
        <thead><tr><th class="c"><input type="checkbox" aria-label="${tr('סמן את כל המוצגים')}" data-sw-all .checked=${allVis} @change=${(e: Event) => { const on = (e.target as HTMLInputElement).checked; const n = new Set(sel); for (const r of vis) { if (on) n.add(r.entity_id); else n.delete(r.entity_id); } setSel(n); }}></th><th>${tr('שם')}</th><th>${tr('חדר')}</th><th>${tr('עכשיו')}</th><th>${tr('הצעה')}</th></tr></thead>
        <tbody>${rows.map((r) => html`<tr data-sw-row=${r.entity_id} aria-selected=${String(sel.has(r.entity_id))}>
          <td class="c"><input type="checkbox" aria-label=${tr('סמן ') + r.name} .checked=${sel.has(r.entity_id)} @change=${(e: Event) => toggle(r.entity_id, (e.target as HTMLInputElement).checked)}></td>
          <td><b>${r.name}</b>${r.locked ? html`<div class="note">${LOCKED_LABEL[r.locked] ?? ''}</div>` : nothing}</td>
          <td>${r.area_name ?? html`<span class="note">${tr('בלי חדר')}</span>`}</td>
          <td><span class="cls ${r.class}">${CLASS_LABEL[r.class]}</span></td>
          <td>${r.suggest ? html`<span class="sug"><sw-button size="sm" ?disabled=${this.busy} data-sw-accept=${r.entity_id} @click=${() => this.mark(r.suggest!, [r.entity_id])}>${CLASS_LABEL[r.suggest]}</sw-button><span class="why">${r.suggest_reason ?? ''}</span></span>` : html`<span class="note">—</span>`}</td>
        </tr>`)}</tbody></table>
        ${pages > 1 ? html`<div class="pager"><sw-button size="sm" variant="ghost" ?disabled=${pg === 0} @click=${() => { this.swPage = pg - 1; }}>${tr('הקודם')}</sw-button><span>${pg + 1} ${tr('מתוך')} ${pages}</span><sw-button size="sm" variant="ghost" ?disabled=${pg >= pages - 1} @click=${() => { this.swPage = pg + 1; }}>${tr('הבא')}</sw-button></div>` : nothing}`
        : html`<p class="note">${tr('אין מפסקים שמתאימים לסינון.')}</p>`}
    </section>`;
  }

  render() {
    if (this.error && !this.data) return html`<sw-state-panel state="error" hint=${this.error} actionLabel="${tr('נסה שוב')}" @action=${() => this.load()}></sw-state-panel>`;
    if (!this.data) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const u = this.data.users.find((x) => x.user_id === this.sel) ?? this.data.users[0];
    const tabs = html`<div class="subtabs"><sw-tabs variant="underline-compact" group-label="${tr('ממשק ביתי')}" data-home-subtabs .items=${[{ id: 'users', label: tr('משתמשים') }, { id: 'install', label: tr('הגדרות התקנה') }, { id: 'wall', label: tr('מסכי קיר') }, { id: 'switches', label: tr('סיווג מפסקים') }]} .active=${this.sub}
      @change=${(e: CustomEvent<{ id: string }>) => { this.sub = e.detail.id as typeof this.sub; this.message = ''; this.error = ''; if (this.sub === 'switches' && !this.sw) void this.loadSwitches(); }}></sw-tabs></div>`;
    const msgs = html`${this.message ? html`<p class="msg ok" role="status">${this.message}</p>` : nothing}${this.error ? html`<p class="msg err" role="alert">${this.error}</p>` : nothing}${this.back.note()}`;
    if (this.sub === 'install') return html`${tabs}${msgs}${this.installPane()}`;
    if (this.sub === 'wall') return html`${tabs}${msgs}${this.wallPane()}`;
    if (this.sub === 'switches') return html`${tabs}${msgs}${this.switchesPane()}`;
    return html`${tabs}
      ${msgs}
      <div class="grid">
        <section class="card" aria-label="${tr('משתמשים')}"><div class="users">${this.data.users.map((x) => html`<button class="u" data-home-user=${x.user_id} aria-current=${String(x.user_id === u?.user_id)} @click=${() => { this.sel = x.user_id; this.message = ''; }}><b>${x.display_name}</b><span class="chip ${x.default_interface === 'home' ? 'home' : ''}">${x.kiosk ? tr('מסך קיר') : x.home_only ? tr('ביתי בלבד') : x.default_interface === 'home' ? tr('ביתי') : tr('מלא')}</span><span class="note">${x.home_only || !x.may_switch ? tr('נעול') : tr('מחליף')}</span></button>`)}</div></section>
        ${u ? this.detail(u) : nothing}
      </div>
      <section class="card extra">
        <h3>${tr('מסכי קיר ומועדפי התחלה')}</h3>
        <div class="srow"><div><b>${tr('קוד יציאה ממסך קיר')}</b><div class="note">${this.data.kiosk_code_set ? tr('מוגדר. לחיצה ארוכה על השעון במסך הקיר מבקשת אותו.') : tr('לא מוגדר: מסך קיר לא ייפתח בלי קוד.')}</div></div>
          <div class="inline"><input type="password" inputmode="numeric" autocomplete="off" maxlength="8" placeholder="${tr('4 עד 8 ספרות')}" aria-label="${tr('קוד יציאה')}" .value=${this.code} @input=${(e: Event) => { this.code = (e.target as HTMLInputElement).value.replace(/\D/g, ''); }}><sw-button size="sm" @click=${() => this.saveCode()}>${this.code ? tr('שמירה') : tr('מחיקת הקוד')}</sw-button></div></div>
        <div class="srow"><div><b>${tr('מועדפי התחלה')}</b><div class="note">${tr('מי שעוד לא סידר מועדפים בחדר רואה את אלה. משתמשים יכולים לשנות לעצמם.')}</div></div><sw-button size="sm" data-home-seed @click=${() => this.seedFromMine()}>${tr('העתק את המועדפים שלי')}</sw-button></div>
      </section>`;
  }

  private detail(u: PolicyRow) {
    const rooms = this.rooms;
    const roomOn = (id: string) => u.rooms == null || u.rooms.includes(id);
    const modOn = (m: HomeModule) => u.modules == null || u.modules.includes(m);
    const toggleList = (cur: string[] | null, all: string[], id: string, on: boolean) => {
      const base = cur ?? all;
      const next = on ? [...new Set([...base, id])] : base.filter((x) => x !== id);
      return next.length === all.length ? null : next;
    };
    return html`<section class="card" aria-label=${u.display_name} data-home-detail>
      <h3>${u.display_name}</h3>
      <div class="srow"><div><b>${tr('ממשק ברירת מחדל')}</b><div class="note">${tr('הממשק שנפתח בכניסה')}</div></div>
        <sw-view-switch label="${tr('ממשק ברירת מחדל')}" .options=${[{ id: 'home', label: tr('ביתי') }, { id: 'full', label: tr('מלא') }]} value=${u.home_only ? 'home' : u.default_interface} ?disabled=${u.home_only || this.busy} @change=${(e: CustomEvent<string>) => this.save(u, { default_interface: e.detail })}></sw-view-switch></div>
      <div class="srow"><div><b>${tr('רשאי להחליף ממשק')}</b><div class="note">${tr('מציג את הבחירה בתפריט האישי')}</div></div><sw-toggle controlled label="${tr('רשאי להחליף ממשק')}" labelHidden ?checked=${u.may_switch} ?disabled=${u.home_only || this.busy} @change=${(e: CustomEvent<{ checked: boolean }>) => this.save(u, { may_switch: e.detail.checked })}></sw-toggle></div>
      <div class="srow"><div><b>${tr('ממשק ביתי בלבד')}</b><div class="note">${u.system_admin ? tr('מנהל מערכת תמיד רשאי לממשק המלא.') : tr('לא יכול לפתוח את הממשק המלא. השרת מסרב גם לבקשות שלו לאזורים של הממשק המלא.')}</div></div><sw-toggle controlled label="${tr('ממשק ביתי בלבד')}" labelHidden ?checked=${u.home_only} ?disabled=${u.system_admin || this.busy} @change=${(e: CustomEvent<{ checked: boolean }>) => this.save(u, { home_only: e.detail.checked, ...(e.detail.checked ? {} : { kiosk: false }) })}></sw-toggle></div>
      <div class="srow"><div><b>${tr('מצב מסך קיר')}</b><div class="note">${tr('נשאר תמיד בממשק הביתי ובחדר שלו, בלי תפריט אישי. יוצאים עם קוד המנהל.')}</div></div>
        <div class="inline">${u.kiosk || rooms.length ? html`<select aria-label="${tr('החדר של מסך הקיר')}" ?disabled=${u.system_admin || this.busy} @change=${(e: Event) => { const v = (e.target as HTMLSelectElement).value; if (v) void this.save(u, { kiosk: true, kiosk_area_id: v }); }}><option value="">${u.kiosk ? tr('חדר') : tr('בחרו חדר')}</option>${rooms.map((r) => html`<option value=${r.id} .selected=${live(u.kiosk_area_id === r.id)}>${r.name}</option>`)}</select>` : nothing}<sw-toggle controlled label="${tr('מצב מסך קיר')}" labelHidden ?checked=${u.kiosk} ?disabled=${u.system_admin || this.busy || (!u.kiosk && !u.kiosk_area_id)} @change=${(e: CustomEvent<{ checked: boolean }>) => this.save(u, { kiosk: e.detail.checked, kiosk_area_id: u.kiosk_area_id })}></sw-toggle></div></div>
      ${this.data?.buildings?.length ? html`<div class="srow" data-home-building><div><b>${tr('הבניין שנפתח')}</b><div class="note">${tr('הבניין שהממשק הביתי מציג בכניסה. בלי בחירה: הבניין שנבחר לאחרונה במכשיר. לא משנה הרשאות.')}</div></div>
        <sw-dropdown label="${tr('הבניין שנפתח')}" .items=${[{ id: '', label: tr('האחרון שנבחר במכשיר') }, ...this.data.buildings.map((b) => ({ id: b.id, label: b.name }))]} .value=${u.building_id ?? ''} ?disabled=${this.busy} @change=${(e: CustomEvent<{ id: string }>) => this.save(u, { building_id: e.detail.id })}></sw-dropdown></div>` : nothing}
      <div class="srow"><div><b>${tr('רשאי להזמין אורחים')}</b><div class="note">${u.can_invite ? tr('מופיע בממשק הביתי תחת אינטרקום: אורח מקבל קוד זמני לדלת. דורש שהזמנת מבקרים מופעלת בהתקנה.') : tr('הסימון לבדו לא מספיק: צריך גם הרשאה להזמנת מבקרים (משתמשים והרשאות), והזמנת מבקרים מופעלת בהתקנה.')}</div></div><sw-toggle controlled label="${tr('רשאי להזמין אורחים')}" labelHidden data-home-guests ?checked=${!!u.guests} ?disabled=${this.busy} @change=${(e: CustomEvent<{ checked: boolean }>) => this.save(u, { guests: e.detail.checked })}></sw-toggle></div>
      <div class="cols">
        <div><b>${tr('מה מופיע בממשק הביתי')}</b>${this.data!.modules.map((m) => html`<label class="chk"><input type="checkbox" .checked=${live(modOn(m))} ?disabled=${this.busy} @change=${(e: Event) => { const next = toggleList(u.modules, this.data!.modules, m, (e.target as HTMLInputElement).checked); void this.save(u, { modules: next }); }}><span>${MODULE_LABEL[m]}</span></label>`)}</div>
        <div><b>${tr('חדרים שהמשתמש רואה')}</b><div class="note" data-home-rooms-note>${tr('הרשימה רק מסתירה חדרים במסך הראשי של הממשק הביתי. היא לא מגבילה מצלמות, הקלטות או פעולות על מכשירים: אותן קובעות ההרשאות.')}</div>${rooms.length ? rooms.map((r) => html`<label class="chk"><input type="checkbox" .checked=${live(roomOn(r.id))} ?disabled=${this.busy} @change=${(e: Event) => { const next = toggleList(u.rooms, rooms.map((x) => x.id), r.id, (e.target as HTMLInputElement).checked); void this.save(u, { rooms: next }); }}><span>${r.name}</span></label>`) : html`<p class="note">${tr('עוד אין חדרים.')}</p>`}</div>
      </div>
      ${this.siteWideWarning(u, modOn)}
    </section>`;
  }

  /** HOME-PERMS-WARN-2550 (D-11): which of the person's shown categories read the whole site's data, in plain words. Display only. */
  private siteWideWarning(u: PolicyRow, modOn: (m: HomeModule) => boolean) {
    const sc = this.data?.shared_scope;
    const wide = new Set(u.site_wide ?? []);
    if (u.system_admin || !wide.size || (sc?.customers != null && sc.customers <= 1)) return nothing;
    const known = (...n: (number | null | undefined)[]) => n.every((x) => x != null);
    const lines: string[] = [];
    if (wide.has('bills') && modOn('bills')) {
      lines.push(known(sc?.customers, sc?.bill_accounts)
        ? tr('חשבון חשמל: החשבונות והסכומים של כל הלקוחות באתר (לקוחות: {c}, קבוצות מונים פעילות: {a}), לא רק של הבית שלו.', { c: sc!.customers!, a: sc!.bill_accounts! })
        : tr('חשבון חשמל: החשבונות והסכומים של כל הלקוחות באתר, לא רק של הבית שלו.'));
    }
    if (wide.has('energy') && modOn('energy')) {
      lines.push(known(sc?.energy_meters) ? tr('חשמל: הצריכה של כל מוני החשמל באתר (מונים: {n}).', { n: sc!.energy_meters! }) : tr('חשמל: הצריכה של כל מוני החשמל באתר.'));
    }
    if (wide.has('water') && modOn('water')) {
      lines.push(known(sc?.water_meters) ? tr('מים: הצריכה של כל מוני המים באתר (מונים: {n}). הרשאת מים לפי קומה מגבילה אותו לקומות שלו.', { n: sc!.water_meters! })
        : tr('מים: הצריכה של כל מוני המים באתר. הרשאת מים לפי קומה מגבילה אותו לקומות שלו.'));
    }
    if (!lines.length) return nothing;
    return html`<div class="warn" role="note" data-home-site-wide><sw-icon name="warning" size="18"></sw-icon><div>
      <b>${tr('{name} יראה בממשק הביתי נתונים של כל האתר', { name: u.display_name })}</b>
      <ul>${lines.map((l) => html`<li>${l}</li>`)}</ul>
      <div class="note">${tr('עדיין אין קישור בין אדם ללקוח החשבון או למונה שלו. ההרשאות עצמן נקבעות במשתמשים והרשאות; כאן אפשר רק להסתיר את המסך מהממשק הביתי.')}</div>
    </div></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-home-admin': SwHomeAdmin;
  }
}
