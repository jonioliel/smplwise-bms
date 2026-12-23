import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-page';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-card';
import '../components/sw-dialog';
import '../components/sw-button';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-toggle';
import '../components/sw-badge';
import '../components/sw-state-panel';
import '../components/sw-list-display-settings';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import { ApiError, patch } from '../api/client';
import { isApi } from '../api/session';
import { invalidateSettings, productSettings } from '../api/prefs';
import { navigate } from '../router';
import { scheduleErrorText } from './schedules-logic';
import { applySchedulesHidden } from '../shell/nav';
import { demoStore } from '../api/schedules-mock';
import {
  ALL_CLASSES,
  CLASS_LABEL,
  SCHEDULE_SETTINGS_DEFAULT,
  SENSITIVE_CLASSES,
  getConditionCandidates,
  getScheduleStatus,
  listScheduleScripts,
  markScheduleScript,
  saveScheduleSettings,
  scheduleSettingsOf,
  scheduleSettingsPatch,
  whenLabel,
  type ConditionCandidate,
  type RepeatType,
  type ScheduleClass,
  type ScheduleScriptItem,
  type ScheduleSettings,
  type ScheduleStatus,
} from '../api/schedules';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { settingsStyles } from '../styles/settings';
import { tr } from '../i18n/msg/system-b';
import { confirmWord, confirmWordMatches } from '../i18n/confirm-words';
import { canOpen } from '../shell/can-open';

/** The technical name of each class as the settings page shows it (a settings screen keeps the exact names). */
const CLASS_DOMAIN: Record<ScheduleClass, string> = {
  light: 'light',
  switch: 'switch',
  cover: 'cover',
  climate: 'climate',
  fan: 'fan',
  alarm: 'alarm_control_panel',
  lock: 'lock',
  door: 'cover · door layer',
  script: 'script',
  scene: 'scene',
  helper: 'input_boolean · input_number · input_select',
  humidifier: 'humidifier',
  vacuum: 'vacuum',
  siren: 'siren',
  media: 'media_player',
  number: 'number',
  select: 'select',
};

const CLASS_NOTE: Partial<Record<ScheduleClass, string>> = {
  switch: tr('רק מתגים שסומנו "בטוחים להפעלה מרוכזת"'),
  cover: tr('לא שערים, דלתות ומה שמסומן בשכבת הדלתות'),
  alarm: tr('דריכה ונטרול (מנהל מערכת יכול להגביל נטרול למטה); דורש הרשאה לתזמון פעולות רגישות'),
  lock: tr('נעילה ופתיחה; דורש הרשאה לתזמון פעולות רגישות'),
  door: tr('דלתות ושערים; דורש הרשאה לתזמון פעולות רגישות'),
  script: tr('כל סקריפט, כולל סקריפט אזעקה; סקריפט שמנטרל או פותח מותר רק אחרי סימון של מנהל מערכת למטה'),
  scene: tr('הפעלת סצנה'),
  humidifier: tr('רק מה שההתקן מדווח שהוא תומך בו'),
  vacuum: tr('התחלת ניקוי וחזרה לעמדה, לפי מה שהשואב תומך'),
  siren: tr('הפעלה וכיבוי, צליל ומשך רק לפי מה שהצופר מדווח; דורש הרשאה לתזמון פעולות רגישות'),
  media: tr('רק נגנים ומסכים מאושרים בהגדרות המולטימדיה, לפי הרשאות המולטימדיה ותקרת העוצמה'),
  number: tr('רק בטווח ובקפיצות של ההתקן; לא ערכי הגדרה של התקנים'),
  select: tr('רק האפשרויות שההתקן מציע; לא ערכי הגדרה של התקנים'),
};

const REPEAT_OPTIONS: { value: RepeatType; label: string }[] = [
  { value: 'repeat', label: tr('חוזר') },
  { value: 'pause', label: tr('פעם אחת ואז מושהה (נשמר)') },
  { value: 'single', label: tr('פעם אחת ואז נמחק') },
];

const RETENTION = [30, 90, 180, 365];

/** "0.3.0" before "0.10.0": numeric, part by part. */
function versionLess(a: string, b: string): boolean {
  const pa = a.split('.').map((x) => parseInt(x, 10) || 0);
  const pb = b.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0;
  }
  return false;
}

/** The three permissions per built-in role, as the contract defaults (docs/architecture/SCHEDULER_API.md §4.1). Read only:
 * the owner grants them per user or role in משתמשים והרשאות. */
const ROLE_ROWS: { role: string; view: boolean; manage: boolean; sensitive: boolean; scoped?: boolean }[] = [
  { role: tr('צופה'), view: false, manage: false, sensitive: false },
  { role: tr('מפעיל'), view: false, manage: false, sensitive: false },
  { role: tr('עורך מפות ותצוגות'), view: false, manage: false, sensitive: false },
  { role: tr('מנהל אתר / מבנה / קומה'), view: true, manage: true, sensitive: false, scoped: true },
  { role: tr('מנהל מערכת'), view: true, manage: true, sensitive: true },
];

/**
 * CR-014 הגדרות › תזמונים (`#/system/schedules`): the connection to the scheduler component and the Arx bridge, the
 * feature switch (`schedules.enabled`), the Shabbat / holiday sensor the presets use, the editor's defaults, the device
 * classes that may be scheduled, and who may do what (read only, with the way to change it). system.configure only; the
 * server checks it again on every write. Exact technical names are allowed here (docs/design/UI_COPY_RULES.md: settings
 * screens keep them).
 */
@customElement('system-schedules')
export class SystemSchedules extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private status: ScheduleStatus | null = null;
  @state() private saved: ScheduleSettings = { ...SCHEDULE_SETTINGS_DEFAULT };
  @state() private draft: ScheduleSettings = { ...SCHEDULE_SETTINGS_DEFAULT };
  @state() private sensors: ConditionCandidate[] = [];
  @state() private error = '';
  @state() private note = '';
  @state() private busy = false;
  @state() private help = false;
  @state() private confirmSensor = false;
  @state() private loaded = false;
  @state() private scripts: ScheduleScriptItem[] = [];
  @state() private canMark = false;
  private checking = false;
  private noteTimer = 0;

  static styles = [settingsStyles, css`
    .cols {
      display: grid;
      grid-template-columns: minmax(0, 1.7fr) minmax(280px, 1fr);
      gap: var(--sw-s-3);
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
    }
    .who {
      display: flex;
      gap: var(--sw-s-3);
      align-items: center;
      min-inline-size: 0;
    }
    .mono {
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      direction: ltr;
      unicode-bidi: isolate;
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 34px;
      block-size: 34px;
      border-radius: var(--sw-r-md);
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
      flex: none;
    }
    .ic.warn {
      background: var(--sw-stale-soft);
      color: var(--sw-warning-text);
    }
    .ic.mute {
      background: var(--sw-surface-3);
      color: var(--sw-text-3);
    }
    ol {
      margin: 8px 0 0;
      padding: 12px 16px;
      padding-inline-start: 34px;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      line-height: 1.5;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    /* SCHED-POLISH-2331: the help disclosure is a real control (aria-expanded, a drawn chevron, a focus ring, a 32 px target), not a
       text link with a unicode arrow */
    .link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 32px;
      margin-block-start: var(--sw-s-2);
      padding: 0 4px;
      color: var(--sw-accent-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
      background: none;
      border: 0;
      border-radius: var(--sw-r-sm);
    }
    .link sw-icon {
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    .link[aria-expanded='true'] sw-icon {
      transform: rotate(180deg);
    }
    .link:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .cardnote {
      margin: 6px 0 0;
    }
    .dlgtext {
      margin: 0;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .dlgtext + sw-field {
      margin-block-start: 10px;
    }
    /* the device classes: two columns of wells where the column is wide enough, the sensitive ones grouped under their own label */
    .classgrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
      gap: 8px;
    }
    .classgrid .row + .row {
      margin-block-start: 0;
    }
    .classgrid + .grouplabel {
      margin-block-start: var(--sw-s-4);
    }
    .rolesnote {
      margin: 12px 0 10px;
    }
    .savebar {
      max-inline-size: none;
    }
    /* SCHED-POLISH-2331 -> SHARED-POLISH-2342: a column narrower than a label plus a 240 px control stacks its rows (the label above
       the control) - the shared .set-col of styles/settings.ts (the side column at 1440 / 1180) */
    @media (max-width: 1023px) {
      .cols {
        grid-template-columns: 1fr;
      }
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.noteTimer);
  }

  private async load() {
    this.error = '';
    try {
      this.status = await getScheduleStatus();
      if (!this.status.can.configure) {
        this.loaded = true;
        return;
      }
      const current = isApi() ? scheduleSettingsOf((await productSettings(true)) as unknown as Record<string, unknown>) : { ...demoStore().settings, classes: [...demoStore().settings.classes] };
      // the sensor name the status carries is authoritative when the settings map has not been read yet
      this.saved = current;
      this.draft = { ...current, classes: [...current.classes] };
      try {
        this.sensors = (await getConditionCandidates({ domain: 'binary_sensor' })).entities;
      } catch {
        this.sensors = [];
      }
      await this.loadScripts();
    } catch (err) {
      // /schedules/status answers only holders of schedule.view: without it this page has nothing to read
      if (err instanceof ApiError && err.status === 403) this.status = null;
      else this.error = scheduleErrorText(err);
    } finally {
      this.loaded = true;
    }
  }

  /** "בדיקה מחדש": the server asks the component again before it answers. Only the status is read, so changes not saved yet stay. */
  private async recheck() {
    if (this.checking) return;
    this.checking = true;
    this.error = '';
    try {
      this.status = await getScheduleStatus(true);
    } catch (err) {
      this.error = scheduleErrorText(err);
    } finally {
      this.checking = false;
    }
  }

  /** The sensor the draft picks is not one of the suggested (Jewish calendar / issur melacha) candidates. */
  private get unsuggestedPick(): ConditionCandidate | null {
    const id = this.draft.shabbatSensor;
    if (!id || id === this.saved.shabbatSensor) return null;
    const c = this.sensors.find((x) => x.entity_id === id);
    return !c || !c.suggested_shabbat ? (c ?? { entity_id: id, name: id, domain: 'binary_sensor', device_class: null, state: null, unit: null, numeric: false, suggested_shabbat: false }) : null;
  }

  /** Save: a sensor that is not a calendar sensor is confirmed first (`schedules.shabbat_sensor_force`, never stored). */
  private requestSave() {
    if (this.unsuggestedPick) this.confirmSensor = true;
    else void this.save(false);
  }

  /** The PATCH with the override flag: the typed client's `saveScheduleSettings` sends what differs, this adds the flag. */
  private async persist(force: boolean): Promise<ScheduleSettings> {
    if (!force || !isApi()) return saveScheduleSettings(this.saved, this.draft);
    const r = await patch<{ settings: Record<string, unknown> }>('settings', { ...scheduleSettingsPatch(this.saved, this.draft), 'schedules.shabbat_sensor_force': true });
    invalidateSettings();
    return scheduleSettingsOf(r.settings);
  }

  private get dirty(): boolean {
    const a = this.saved;
    const b = this.draft;
    return a.enabled !== b.enabled || a.snapMinutes !== b.snapMinutes || a.defaultRepeat !== b.defaultRepeat || a.runsRetentionDays !== b.runsRetentionDays || a.shabbatSensor !== b.shabbatSensor || JSON.stringify(a.classes) !== JSON.stringify(b.classes);
  }

  private patch(p: Partial<ScheduleSettings>) {
    this.draft = { ...this.draft, ...p };
    this.note = '';
  }

  private setClass(c: ScheduleClass, on: boolean) {
    const set = new Set(this.draft.classes);
    if (on) set.add(c);
    else set.delete(c);
    this.patch({ classes: ALL_CLASSES.filter((x) => set.has(x)) });
  }

  @state() private disarmAsk = false;
  @state() private disarmWord = '';

  /** `schedules.allow_disarm` is saved on its own (a system administrator's typed decision, audited on its own row): switching it on
   * asks for the word first; switching it off needs none. */
  private async setAllowDisarm(on: boolean, word = '') {
    this.busy = true;
    this.error = '';
    try {
      const to = await saveScheduleSettings(this.saved, { ...this.saved, allowDisarm: on }, word);
      this.saved = { ...this.saved, allowDisarm: to.allowDisarm };
      this.draft = { ...this.draft, allowDisarm: to.allowDisarm };
      this.disarmAsk = false;
      this.disarmWord = '';
      this.note = on ? tr('נטרול אזעקה בתזמונים מותר.') : tr('נטרול אזעקה בתזמונים הוגבל.');
      window.clearTimeout(this.noteTimer);
      this.noteTimer = window.setTimeout(() => (this.note = ''), 4000);
    } catch (err) {
      this.error = scheduleErrorText(err);
    } finally {
      this.busy = false;
    }
  }

  private async loadScripts() {
    try {
      const r = await listScheduleScripts();
      this.scripts = r.scripts.filter((x) => x.approval.required);
      this.canMark = r.can_mark;
    } catch {
      this.scripts = [];
      this.canMark = false;
    }
  }

  /** Owner decision 2026-10-04: a script that disarms / unlocks (or whose content is not known) is schedulable only once a system administrator
   * marked it; the mark is bound to the script's content (a changed script loses it) and audited with who and when. */
  private async setMark(eid: string, on: boolean) {
    this.busy = true;
    this.error = '';
    try {
      const r = await markScheduleScript(eid, !on);
      this.scripts = this.scripts.map((x) => (x.entity_id === eid ? { ...x, approval: r.approval } : x));
      this.note = on ? tr('הסקריפט סומן כמותר בתזמונים.') : tr('הסימון הוסר.');
      window.clearTimeout(this.noteTimer);
      this.noteTimer = window.setTimeout(() => (this.note = ''), 4000);
    } catch (err) {
      this.error = scheduleErrorText(err);
    } finally {
      this.busy = false;
    }
  }

  private renderScripts() {
    return html`<sw-card heading=${tr('סקריפטים שמנטרלים או פותחים')} data-sched-scripts>
      ${this.scripts.length
        ? this.scripts.map((x) => {
            const a = x.approval;
            const why = x.effects_known ? tr('מנטרל אזעקה או פותח נעילה') : tr('תוכן הסקריפט אינו ידוע למערכת');
            const state = a.approved
              ? `${tr('מותר בתזמונים')} · ${a.by?.display_name || a.by?.username || ''}${a.at ? ` · ${whenLabel(a.at)}` : ''}`
              : a.stale ? tr('הסימון בוטל: הסקריפט השתנה') : tr('לא מסומן: אי אפשר לתזמן אותו');
            return html`<div class="row" data-script-row=${x.entity_id}>
              <span class="lbl">${x.name}<span class="muted">${why} · ${state}</span></span>
              <span class="end"><sw-badge kind=${a.approved ? 'live' : 'stale'} label=${a.approved ? tr('מותר') : tr('חסום')}></sw-badge>
                <sw-toggle label=${`${x.name}: ${tr('מותר בתזמונים')}`} labelHidden .checked=${live(a.approved)} ?disabled=${this.busy || !this.canMark} data-script-mark=${x.entity_id}
                  @change=${(e: CustomEvent<{ checked: boolean }>) => void this.setMark(x.entity_id, e.detail.checked)}></sw-toggle></span>
            </div>`;
          })
        : html`<p class="muted cardnote" data-scripts-empty>${tr('אין סקריפטים שמנטרלים או פותחים.')}</p>`}
    </sw-card>`;
  }

  private renderDisarm() {
    const on = this.saved.allowDisarm;
    return html`<sw-card heading=${tr('נטרול אזעקה בתזמונים')} data-sched-disarm>
      <div class="row">
        <span class="lbl" data-disarm-state>${on ? tr('נטרול אזעקה בתזמונים: מותר (ניתן להגביל)') : tr('נטרול אזעקה בתזמונים: מוגבל')}<span class="muted">${on ? tr('עם הרשאת נטרול, הרשאה לפעולות רגישות ואישור מפורש בעורך. נטרול שדורש קוד לעולם אינו ניתן לתזמון.') : tr('מנהל מערכת הגביל. תזמון קיים נשמר כפי שהוא.')}</span></span>
        <span class="end"><sw-badge kind="stale" label=${tr('רגיש')}></sw-badge><sw-toggle label=${tr('נטרול אזעקה בתזמונים')} labelHidden .checked=${live(on)} ?disabled=${this.busy} data-allow-disarm
          @change=${(e: CustomEvent<{ checked: boolean }>) => { if (e.detail.checked) { this.disarmAsk = true; this.requestUpdate(); } else void this.setAllowDisarm(false); }}></sw-toggle></span>
      </div>
    </sw-card>`;
  }

  private async save(force: boolean) {
    this.busy = true;
    this.error = '';
    this.confirmSensor = false;
    try {
      const to = await this.persist(force);
      this.saved = to;
      this.draft = { ...to, classes: [...to.classes] };
      applySchedulesHidden({ 'schedules.enabled': String(to.enabled) }); // the "תזמונים" tab follows at once
      this.note = tr('ההגדרות נשמרו.');
      window.clearTimeout(this.noteTimer);
      this.noteTimer = window.setTimeout(() => (this.note = ''), 4000);
      void getScheduleStatus().then((s) => (this.status = s)).catch(() => undefined);
    } catch (err) {
      this.error = scheduleErrorText(err);
      // the server does not take the sensor for a calendar one: the same confirmation, then the override
      if (err instanceof ApiError && err.code === 'not_calendar_sensor' && !force) this.confirmSensor = true;
    } finally {
      this.busy = false;
    }
  }

  private cancel() {
    this.draft = { ...this.saved, classes: [...this.saved.classes] };
    this.error = '';
  }

  // ---------------------------------------------------------------------------- render

  private renderConnection(s: ScheduleStatus) {
    const a = s.admin;
    // SCHEDULES-OFF-HINT-2790: while the schedules are switched off the server does not ask the component, so what it knew is not said, and a
    // new check could not change it: the card says what to do instead
    const off = !s.feature_enabled || s.available === 'feature_disabled';
    const found = !off && a?.component === 'found';
    const missing = !off && a?.component === 'missing';
    const bridgeOld = !!a && !!a.bridge_version && versionLess(a.bridge_version, a.bridge_required);
    const bridgeMissing = !!a && !a.bridge_version;
    return html`<sw-card heading=${tr('חיבור')} data-sched-connection>
      <div class="row">
        <span class="who"><span class=${found ? 'ic' : missing ? 'ic warn' : 'ic mute'}><sw-icon name=${found ? 'check' : 'warning'} size=${16}></sw-icon></span>
          <span class="lbl">${tr('רכיב התזמונים (Scheduler)')}<span class="muted" data-component-line>${found ? `${tr('נמצא')} · ${tr('גרסה {n}', { n: a?.component_version ?? '?' })} · ${tr('דורש Home Assistant 2024.11.0 ומעלה')}${a?.ha_version ? ` · ${tr('מותקן {version}', { version: a.ha_version })}` : ''}` : missing ? tr('לא נמצא') : off ? tr('התזמונים כבויים. מדליקים בכרטיס "הפעלה" ושומרים') : tr('לא נבדק')}</span></span></span>
        ${off ? nothing : html`<sw-button size="sm" icon="refresh" data-recheck @click=${() => void this.recheck()}>${tr('בדיקה מחדש')}</sw-button>`}
      </div>
      <div class="row">
        <span class="who"><span class=${bridgeOld || bridgeMissing ? 'ic warn' : 'ic'}><sw-icon name=${bridgeOld || bridgeMissing ? 'warning' : 'check'} size=${16}></sw-icon></span>
          <span class="lbl">${tr('גשר Arx')}<span class="muted">${bridgeMissing ? tr('לא מותקן (נדרש {version} ומעלה לשמירת תזמונים)', { version: a?.bridge_required ?? '' }) : `${tr('גרסה {n} (נדרש {required} ומעלה)', { n: a?.bridge_version ?? '?', required: a?.bridge_required ?? '?' })}${bridgeOld ? ` · ${tr('נדרש עדכון של רכיב החיבור')}` : ''}`}</span></span></span>
      </div>
      <div class="row">
        <span class="who"><span class="ic mute"><sw-icon name="clock" size=${16}></sw-icon></span>
          <span class="lbl">${tr('סנכרון אחרון')}<span class="muted">${s.last_sync_at ? whenLabel(s.last_sync_at) : tr('עדיין לא')} · ${tr('{n} תזמונים', { n: s.counts.visible })}${s.counts.hidden ? ` · ${tr('{n} מוסתרים מהמשתמש הנוכחי', { n: s.counts.hidden })}` : ''}${s.stale ? ` · ${tr('אין חיבור נוכחי')}` : ''}</span></span></span>
      </div>
      <button type="button" class="link" aria-expanded=${this.help ? 'true' : 'false'} aria-controls="sched-help" data-help-toggle @click=${() => (this.help = !this.help)}>${tr('הרכיב לא מותקן? הוראות התקנה')}<sw-icon name="chevronDown" size=${14}></sw-icon></button>
      ${this.help
        ? html`<ol id="sched-help" data-help>
            <li>${tr('מתקינים את האינטגרציה המותאמת "Scheduler" (ב־HACS: "scheduler component"), או מעתיקים ידנית את התיקייה')} <code>custom_components/scheduler</code>.</li>
            <li>${tr('מפעילים מחדש את Home Assistant.')}</li>
            <li>${tr('בהגדרות ‹ מכשירים ושירותים ‹ הוספת אינטגרציה, בוחרים "Scheduler".')}</li>
            <li>${tr('מדליקים את התזמונים בכרטיס "הפעלה" ושומרים.')}</li>
            <li>${tr('דרושה גרסת Home Assistant 2024.11.0 ומעלה. אחרי ההתקנה לוחצים "בדיקה מחדש".')}</li>
          </ol>`
        : nothing}
    </sw-card>`;
  }

  private renderOperation() {
    const d = this.draft;
    const sensor = this.sensors.find((c) => c.entity_id === d.shabbatSensor);
    const known = !d.shabbatSensor || !!sensor;
    const suggested = this.sensors.filter((c) => c.suggested_shabbat);
    const others = this.sensors.filter((c) => !c.suggested_shabbat);
    return html`<sw-card heading=${tr('הפעלה')} data-sched-operation>
      <div class="row"><span class="lbl">${tr('הצגת הטאב "תזמונים" במסך הראשי')}<span class="muted">${tr('כבוי = הטאב אינו מוצג לאף משתמש והתזמונים ממשיכים לפעול ברכיב')}</span></span><sw-toggle label=${tr('הצגת הטאב תזמונים')} labelHidden .checked=${d.enabled} data-set-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => this.patch({ enabled: e.detail.checked })}></sw-toggle></div>
      <div class="row">
        <span class="lbl">${tr('חיישן שבת וחג')}<span class="muted">${sensor?.state ? tr('מצב נוכחי: {state}', { state: sensor.state === 'on' ? tr('איסור מלאכה בתוקף') : sensor.state === 'off' ? tr('איסור מלאכה אינו בתוקף') : sensor.state }) : tr('משמש את התבניות "רק בשבת ובחג" ו"לא בשבת ובחג"')}</span></span>
        <sw-field class="ctl"><select aria-label=${tr('חיישן שבת וחג')} data-shabbat-sensor @change=${(e: Event) => this.patch({ shabbatSensor: (e.target as HTMLSelectElement).value })}>
          <option value="" .selected=${!d.shabbatSensor}>${tr('ללא חיישן')}</option>
          ${!known ? html`<option value=${d.shabbatSensor} selected>${d.shabbatSensor} ${tr('(לא נמצא)')}</option>` : nothing}
          ${suggested.length ? html`<optgroup label=${tr('לוח שנה יהודי (מומלצים)')}>${suggested.map((c) => html`<option value=${c.entity_id} .selected=${c.entity_id === d.shabbatSensor}>${c.name}</option>`)}</optgroup>` : nothing}
          ${others.length ? html`<optgroup label=${tr('חיישנים אחרים')}>${others.map((c) => html`<option value=${c.entity_id} .selected=${c.entity_id === d.shabbatSensor}>${c.name}</option>`)}</optgroup>` : nothing}
        </select></sw-field>
      </div>
    </sw-card>`;
  }

  private renderClasses() {
    const d = this.draft;
    const row = (c: ScheduleClass) => html`<div class="row"><span class="lbl">${CLASS_LABEL[c]}<span class="muted"><code>${CLASS_DOMAIN[c]}</code>${CLASS_NOTE[c] ? ` · ${CLASS_NOTE[c]}` : ''}</span></span>
          <span class="end">${SENSITIVE_CLASSES.includes(c) ? html`<sw-badge kind="stale" label=${tr('רגיש')}></sw-badge>` : nothing}<sw-toggle label=${CLASS_LABEL[c]} labelHidden .checked=${d.classes.includes(c)} data-class=${c} @change=${(e: CustomEvent<{ checked: boolean }>) => this.setClass(c, e.detail.checked)}></sw-toggle></span></div>`;
    // SCHED-POLISH-2331: the ordinary classes first, the sensitive ones (their own permission) under their own label; same toggles, same order inside each group
    const plain = ALL_CLASSES.filter((c) => !SENSITIVE_CLASSES.includes(c));
    const sensitive = ALL_CLASSES.filter((c) => SENSITIVE_CLASSES.includes(c));
    const on = (list: ScheduleClass[]) => list.filter((c) => d.classes.includes(c)).length;
    return html`<sw-card heading=${tr('סוגי התקנים מותרים בתזמון')} data-sched-classes>
      <div class="grouplabel">${tr('רגילים')} · ${tr('{n} מתוך {total}', { n: on(plain), total: plain.length })}</div>
      <div class="classgrid">${plain.map(row)}</div>
      ${sensitive.length
        ? html`<div class="grouplabel">${tr('רגישים: דורשים הרשאה לתזמון פעולות רגישות')} · ${tr('{n} מתוך {total}', { n: on(sensitive), total: sensitive.length })}</div>
            <div class="classgrid">${sensitive.map(row)}</div>`
        : nothing}
    </sw-card>`;
  }

  private renderDefaults() {
    const d = this.draft;
    const retention = RETENTION.includes(d.runsRetentionDays) ? RETENTION : [...RETENTION, d.runsRetentionDays].sort((a, b) => a - b);
    return html`<sw-card heading=${tr('ברירות מחדל לעורך')} data-sched-defaults>
      <div class="row"><span class="lbl">${tr('הצמדת זמן')}</span><sw-segmented label=${tr('הצמדת זמן')} value=${String(d.snapMinutes)} @change=${(e: CustomEvent<SegmentedChange>) => this.patch({ snapMinutes: Number(e.detail.value) as 5 | 15 | 30 })}
      .options=${([5, 15, 30] as const).map((m) => ({ value: String(m), label: tr('{n} דק׳', { n: m }), attrs: { 'data-snap': String(m) } }))}></sw-segmented></div>
      <div class="row"><span class="lbl">${tr('סוג חזרה')}</span><sw-field class="ctl"><select aria-label=${tr('סוג חזרה')} data-default-repeat @change=${(e: Event) => this.patch({ defaultRepeat: (e.target as HTMLSelectElement).value as RepeatType })}>${REPEAT_OPTIONS.map((o) => html`<option value=${o.value} .selected=${o.value === d.defaultRepeat}>${o.label}</option>`)}</select></sw-field></div>
      <div class="row"><span class="lbl">${tr('שמירת הרצות אחרונות')}</span><sw-field class="ctl"><select aria-label=${tr('שמירת הרצות אחרונות')} data-retention @change=${(e: Event) => this.patch({ runsRetentionDays: Number((e.target as HTMLSelectElement).value) })}>${retention.map((n) => html`<option value=${n} .selected=${n === d.runsRetentionDays}>${tr('{n} ימים', { n })}</option>`)}</select></sw-field></div>
    </sw-card>`;
  }

  private renderRoles() {
    type RoleRow = (typeof ROLE_ROWS)[number];
    const cell = (on: boolean, scoped = false) =>
      on
        ? html`<sw-icon part="yes" name="check" size=${16} role="img" aria-label=${tr('כן')}></sw-icon>${scoped ? html`<span class="mut"> ${tr('בהיקף')}</span>` : nothing}`
        : html`<span part="no" aria-label=${tr('לא')}>—</span>`;
    // CR-CMP2-TABLES-REST-2470 (owner N10): the role (its name in the heading ink), then one centred column per right
    const cols: TableColumn<RoleRow>[] = [
      { key: 'role', label: tr('תפקיד'), render: (r) => html`<span class="t1">${r.role}</span>` },
      { key: 'view', label: tr('צפייה'), align: 'center', render: (r) => cell(r.view) },
      { key: 'manage', label: tr('ניהול'), align: 'center', render: (r) => cell(r.manage, r.scoped) },
      { key: 'sensitive', label: tr('רגיש'), align: 'center', render: (r) => cell(r.sensitive) },
    ];
    return html`<sw-card heading=${tr('מי רשאי מה')} data-sched-roles>
      <sw-table class="set-matrix" bare static-rows keep-columns data-sched-roles-table rowKey="role" .columns=${cols as unknown as TableColumn[]} .rows=${ROLE_ROWS as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-sched-role': String(r.role) })}></sw-table>
      <p class="muted rolesnote">${tr('ברירות המחדל. ניהול תזמונים ותזמון פעולות רגישות (אזעקה, צופרים, מנעולים, דלתות ושערים) ניתנים במפורש לכל משתמש או תפקיד, בהיקף שבחרתם.')}</p>
      ${canOpen('#/system/access') ? html`<sw-button size="sm" data-open-access @click=${() => navigate('/system/access')}>${tr('משתמשים והרשאות')}</sw-button>` : nothing}
    </sw-card>`;
  }

  render() {
    if (!this.loaded) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('תזמונים')}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    if (this.error && !this.status) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('תזמונים')}><sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסו שוב')} @action=${() => void this.load()}></sw-state-panel></sw-page>`;
    const s = this.status;
    if (!s || !s.can.configure) return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('תזמונים')}><sw-state-panel state="forbidden" data-schedules-settings-forbidden></sw-state-panel></sw-page>`;
    const pick = this.unsuggestedPick;
    return html`<sw-page crumbs=${tr('הגדרות')} heading=${tr('תזמונים')} subheading=${tr('רק למנהל מערכת. מסך התזמונים של המשתמשים אינו מציג הגדרות אלה.')} wide data-schedules-settings>
      ${this.confirmSensor
        ? html`<sw-dialog open heading=${tr('חיישן שבת וחג')} data-sensor-confirm @close=${() => (this.confirmSensor = false)}>
            <p class="dlgtext">${tr('חיישן שאינו לוח שנה יהודי - להשתמש בו בכל זאת?')}${pick ? html`<br /><b>${pick.name}</b> <code>${pick.entity_id}</code>` : nothing}</p>
            <sw-button slot="footer" variant="ghost" data-sensor-cancel @click=${() => (this.confirmSensor = false)}>${tr('ביטול')}</sw-button>
            <sw-button slot="footer" variant="primary" data-sensor-force @click=${() => void this.save(true)}>${tr('כן, להשתמש בו')}</sw-button>
          </sw-dialog>`
        : nothing}
      ${this.disarmAsk
        ? html`<sw-dialog open heading=${tr('להסיר את ההגבלה על נטרול אזעקה בתזמונים?')} data-disarm-confirm @close=${() => { this.disarmAsk = false; this.disarmWord = ''; }}>
            <p class="dlgtext">${tr('תזמון יוכל לנטרל לוח אזעקה בלי שאיש נמצא במקום. רק מנהל מערכת, נרשם ביומן. להמשך הקלידו')} <b data-disarm-word-shown>${confirmWord('schedules_allow_disarm')}</b></p>
            <sw-field><input aria-label=${tr('אישור מוקלד')} data-disarm-word .value=${this.disarmWord} @input=${(e: Event) => (this.disarmWord = (e.target as HTMLInputElement).value)} /></sw-field>
            <sw-button slot="footer" variant="ghost" data-disarm-cancel @click=${() => { this.disarmAsk = false; this.disarmWord = ''; }}>${tr('ביטול')}</sw-button>
            <sw-button slot="footer" variant="danger" data-disarm-ok ?disabled=${!confirmWordMatches('schedules_allow_disarm', this.disarmWord) || this.busy} @click=${() => void this.setAllowDisarm(true, this.disarmWord)}>${tr('אפשר')}</sw-button>
          </sw-dialog>`
        : nothing}
      <div class="cols">
        <div class="col set-col">${this.renderConnection(s)}${this.renderOperation()}${this.renderClasses()}${this.renderDisarm()}${this.renderScripts()}</div>
        <div class="col set-col">${this.renderDefaults()}<sw-list-display-settings list="schedules"></sw-list-display-settings>${this.renderRoles()}</div>
      </div>
      ${this.dirty || this.note || this.error
        ? html`<div class="savebar" data-settings-bar>
            ${this.error ? html`<span class="msg err" role="alert" data-settings-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>` : this.note ? html`<span class="msg ok" role="status" data-settings-saved><sw-icon name="check" size=${13}></sw-icon>${this.note}</span>` : html`<span class="dirty">${tr('יש שינויים שלא נשמרו.')}</span>`}
            <span class="grow"></span>
            ${this.dirty ? html`<sw-button variant="ghost" data-settings-cancel @click=${() => this.cancel()}>${tr('ביטול')}</sw-button><sw-button variant="primary" icon="check" data-settings-save ?disabled=${this.busy} @click=${() => this.requestSave()}>${this.busy ? tr('שומר…') : tr('שמירה')}</sw-button>` : nothing}
          </div>`
        : nothing}
    </sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-schedules': SystemSchedules;
  }
}
