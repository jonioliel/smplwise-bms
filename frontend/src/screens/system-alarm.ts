import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { savedValue } from '../components/saved-value';
import '../components/sw-card';
import '../components/sw-button';
import '../components/sw-state-panel';
import {
  alarmConfig,
  alarmSettingsPatch,
  clearPanelCode,
  clearUserPin,
  deleteOverride,
  putOverride,
  setNotAlarm,
  setPanelCode,
  setUserAlarmPolicy,
  setUserPin,
  userAlarmPolicy,
  type AlarmConfig,
  type ConfigPanel,
  type AlarmZone,
  type CodePolicy,
  type UserAlarmPolicy,
} from '../api/alarm';
import { ApiError, describeError } from '../api/client';
import { noteAlarmPanels } from '../api/alarm-presence';
import { invalidateSettings } from '../api/prefs';
import { isApi, session } from '../api/session';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { dayTimeText } from '../api/day-format';
import { confirmDialog } from '../components/confirm-dialog';
import '../components/sw-field';
import { tr } from '../i18n/msg/system-a';

const STRATEGY: Record<string, string> = {
  device: tr('אותו device'),
  zone_id: tr('מזהה אזור (unique id)'),
  entity_id: tr('שורש entity id'),
  unique_id: tr('שורש unique id'),
  name: tr('שם'),
  zone_number: tr('מספר אזור'),
  override: tr('שיוך ידני'),
};

const shared = css`
  :host {
    display: block;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;
    justify-content: space-between;
    padding: 10px 0;
    border-block-end: 1px solid var(--sw-border);
  }
  .row:last-child {
    border-block-end: 0;
  }
  /* R5-SECURITY: the setting's name 14/700 in the heading ink, its note 12.5 */
  .lbl {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading, var(--sw-text));
    min-inline-size: 0;
    flex: 1 1 260px;
  }
  .muted {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-regular);
  }
  .ltr {
    direction: ltr;
    unicode-bidi: isolate;
    font-family: var(--sw-font-mono);
    font-size: var(--sw-fs-xs);
  }
  /* NATIVE-SELECT-A-2480: the selects sit in the shared field (sw-field); the field keeps the select's own place in the line (a table
     cell, a row), the look below stays the screen's */
  sw-field {
    display: inline-flex;
    max-inline-size: 100%;
  }
  select,
  input {
    font: inherit;
    font-size: var(--sw-fs-sm);
    padding: 6px 8px;
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-text);
    max-inline-size: 100%;
  }
  input[type='password'] {
    direction: ltr;
    letter-spacing: 0.2em;
    inline-size: 140px;
  }
  select:focus-visible,
  input:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
  }
  /* POLISH4-WP7: the saved / error line is the same pill as the rest of the settings (--sw-*-soft ground, -text ink); a bare
     --sw-danger text did not reach contrast on a light card */
  .ok,
  .err {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-block-size: 28px;
    padding: 2px 12px;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    max-inline-size: 100%;
    overflow-wrap: anywhere;
  }
  .ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .err {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .inline {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  /* POLISH4-WP7 (D16): the phone layout, shared by the alarm settings and the per-user alarm card. A row stacks its name over its
     control, a control takes the whole line (a select or the code field at its natural width left a ragged edge at 390) and the
     buttons beside the code field stay on that line. */
  @media (max-width: 767px) {
    .row {
      flex-direction: column;
      align-items: stretch;
      gap: var(--sw-s-2);
    }
    .lbl {
      flex-basis: auto;
    }
    .row select,
    .row input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: var(--sw-ctl-h-lg);
    }
    .inline {
      flex-wrap: nowrap;
    }
    .inline input[type='password'] {
      inline-size: auto;
      flex: 1 1 0;
      min-inline-size: 0;
    }
    .inline sw-button {
      flex: none;
    }
  }
`;

/** הגדרות › אבטחה › ניהול אזעקה (CR-010): the discovered panels and their integration, the write-only panel code, the zone ↔
 * bypass pairing with manual overrides, the unpaired controls, and the remote / code settings. A settings screen - the
 * technical names are shown here on purpose (docs/design/UI_COPY_RULES.md). */
@customElement('system-alarm-settings')
export class SystemAlarmSettings extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @property({ type: Boolean }) canEdit = false;
  @state() private cfg: AlarmConfig | null = null;
  @state() private error = '';
  @state() private message = '';
  @state() private busy = false;
  @state() private codeDraft: Record<string, string> = {};

  static styles = [
    bubbleChrome,
    shared,
    css`
      .panels {
        display: grid;
        gap: 14px;
      }
      table {
        inline-size: 100%;
        border-collapse: collapse;
        font-size: var(--sw-fs-sm);
      }
      th,
      td {
        text-align: start;
        padding: 6px 6px;
        border-block-end: 1px solid var(--sw-border);
        vertical-align: middle;
      }
      th {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-medium);
        font-size: var(--sw-fs-xs);
      }
      .scroll {
        overflow-x: auto;
      }
      /* POLISH4-WP7 (D16): the pairing table keeps a readable width and scrolls sideways inside its own wrapper (never the page) */
      @media (max-width: 767px) {
        .scroll table {
          min-inline-size: 520px;
        }
        .scroll select {
          min-inline-size: 150px;
        }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    if (!isApi()) return;
    try {
      this.cfg = await alarmConfig();
      noteAlarmPanels(this.cfg.panels.length); // the navigation's "is there a panel" answer, refreshed for free
      this.error = '';
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async run(fn: () => Promise<unknown>, ok: string) {
    this.busy = true;
    this.message = '';
    this.error = '';
    try {
      await fn();
      this.message = ok;
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async setting(key: string, value: string) {
    await this.run(async () => {
      await alarmSettingsPatch({ [key]: value });
      // SELECT-REFUSED-2850: the lists show what is saved, so what was saved is known here even when the reading after it fails
      if (this.cfg) this.cfg = { ...this.cfg, settings: { ...this.cfg.settings, [key.replace('alarm.', '')]: key === 'alarm.code_mode' ? value : value === 'true' } };
      invalidateSettings();
    }, tr('נשמר'));
  }

  render() {
    if (!isApi()) return html`<sw-card heading=${tr('אזעקה')}><div class="muted">${tr('נתוני הדגמה: הגדרות האזעקה זמינות רק מול השרת.')}</div></sw-card>`;
    if (this.error && !this.cfg) return html`<sw-card heading=${tr('אזעקה')}><sw-state-panel state="error" heading=${tr('לא ניתן לטעון את הגדרות האזעקה')} hint=${this.error}></sw-state-panel></sw-card>`;
    if (!this.cfg) return html`<sw-card heading=${tr('אזעקה')}><sw-state-panel state="loading"></sw-state-panel></sw-card>`;
    const c = this.cfg;
    const ro = !this.canEdit || this.busy;
    const s = c.settings;
    const yesNo = (key: string, on: boolean, yes: string, no: string, attr: string) => html`<sw-field><select data-alarm-setting=${attr} ?disabled=${ro} @change=${(e: Event) => void this.setting(key, (e.target as HTMLSelectElement).value)}>
      <option value="true" .selected=${savedValue(this.busy, on)}>${yes}</option><option value="false" .selected=${savedValue(this.busy, !on)}>${no}</option></select></sw-field>`;
    return html`<div class="panels" data-alarm-settings>
      <sw-card heading=${tr('אזעקה · מדיניות')} subheading=${tr('מה מותר מחוץ לרשת המקומית (SmplWise Arx), ואיזה קוד מקליד משתמש שחייב קוד. ההרשאות (צפייה, דריכה, נטרול ועקיפה) נקבעות בתפקידים; המדיניות לכל משתמש - במשתמשים והרשאות.')}>
        <div class="row"><span class="lbl">${tr('שליטה מרחוק')}<span class="muted">${tr('alarm.remote_control - כבוי: אין דריכה, נטרול או עקיפה מחוץ לרשת המקומית.')}</span></span>${yesNo('alarm.remote_control', s.remote_control, tr('מותרת'), tr('חסומה'), 'remote_control')}</div>
        <div class="row"><span class="lbl">${tr('נטרול ועקיפה מרחוק')}<span class="muted">${tr('alarm.remote_disarm - כבוי: מבחוץ אפשר רק לדרוך ולהחזיר חיישן להגנה.')}</span></span>${yesNo('alarm.remote_disarm', s.remote_disarm, tr('מותרים'), tr('חסומים'), 'remote_disarm')}</div>
        <div class="row"><span class="lbl">${tr('ללא קוד גם מרחוק')}<span class="muted">${tr('alarm.remote_codeless - פעיל (ברירת מחדל, החלטת בעלים): משתמש "ללא קוד" דורך ומנטרל ללא קוד גם מבחוץ. נעילה ביומטרית קיימת רק באפליקציית האנדרואיד ורק אם הופעלה; בדפדפן אין נעילה כזו. כבוי: מבחוץ כל אחד מקליד קוד.')}</span></span>${yesNo('alarm.remote_codeless', s.remote_codeless, tr('פעיל'), tr('כבוי'), 'remote_codeless')}</div>
        <div class="row"><span class="lbl">${tr('הקוד שמקליד משתמש שחייב קוד')}<span class="muted">${tr('alarm.code_mode - קוד אישי (ברירת מחדל): לכל משתמש קוד Arx משלו, שמור כ-hash בלבד, והמערכת שולחת ללוח את קוד הלוח השמור; קוד הלוח: המשתמש מקליד את קוד הלוח עצמו.')}</span></span>
          <sw-field><select data-alarm-setting="code_mode" ?disabled=${ro} @change=${(e: Event) => void this.setting('alarm.code_mode', (e.target as HTMLSelectElement).value)}>
            <option value="personal_pin" .selected=${savedValue(this.busy, s.code_mode === 'personal_pin')}>${tr('קוד אישי לכל משתמש')}</option><option value="panel_code" .selected=${savedValue(this.busy, s.code_mode === 'panel_code')}>${tr('קוד הלוח')}</option></select></sw-field></div>
        ${this.message ? html`<div class="ok" role="status">${this.message}</div>` : nothing}${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
      </sw-card>
      ${c.fallback_controls?.length || c.not_alarm?.length
        ? html`<sw-card heading=${tr('מתגים דמויי עקיפה ללא שיוך למערכת')} subheading=${tr('מתגים עם סימן עקיפה (bypass) מאותה אינטגרציה כמו לוח אזעקה, שלא ידוע לאיזו התקנה שלה הם שייכים. הם מוחזקים כחלק מהאזעקה עד שמסמנים אותם \'אינו רכיב אזעקה\'.')} data-fallback-controls>
            ${(c.fallback_controls ?? []).map((id) => this.renderNotAlarmRow(id, false, ro))}${(c.not_alarm ?? []).map((id) => this.renderNotAlarmRow(id, true, ro))}
          </sw-card>`
        : nothing}
      ${c.panels.length
        ? c.panels.map((p) => this.renderPanel(p, ro))
        : html`<sw-card heading=${tr('לא נמצא לוח אזעקה')}><div class="muted">${tr('לא נמצאה ישות alarm_control_panel. חברו את האינטגרציה של מערכת האזעקה ב-Home Assistant (למשל Risco, Visonic, PIMA, Paradox), ואז רעננו.')}</div></sw-card>`}
    </div>`;
  }

  private renderPanel(p: ConfigPanel, ro: boolean) {
    const info = p.panel_code;
    const draft = this.codeDraft[p.entity_id] ?? '';
    const overrides = new Map((this.cfg?.overrides ?? []).map((o) => [o.zone_entity_id, o]));
    const controls = this.cfg?.candidates.controls ?? [];
    const otherPanels = (this.cfg?.panels ?? []).filter((x) => x.config_entry_id === p.config_entry_id && x.platform === p.platform);
    return html`<sw-card heading=${`${p.name}`} subheading=${p.integration} data-alarm-settings-panel=${p.entity_id}>
      <div class="row"><span class="lbl">${tr('שילוב')}<span class="muted">${tr('{v} · ישות', { v: p.integration_note || '—' })} <span class="ltr">${p.entity_id}</span> · config entry <span class="ltr">${p.config_entry_id ?? '—'}</span> ${tr('· מצבי דריכה: {join}{v} · קוד: {v2}{v3}', { join: p.arm_modes.join(', '), v: p.features_reported ? '' : tr(' (לא דווחו)'), v2: p.code_format ?? tr('לא נדרש'), v3: p.code_format ? tr(' · קוד לדריכה: {v}', { v: p.code_arm_required ? tr('כן') : tr('לא') }) : '' })}</span></span></div>
      <div class="row"><span class="lbl">${tr('קוד הלוח')}<span class="muted">${tr('נשמר מוצפן (AES-GCM, מפתח בתיקיית הנתונים של התוסף), לא מוצג ולא יוצא מהמערכת. משמש לשליחה ללוח עבור משתמשים מורשים.{v}', { v: info?.set ? tr(' מוגדר · {dayTimeText} · {v}', { dayTimeText: dayTimeText(new Date(info.set_at ?? ''), { seconds: true }), v: info.set_by ?? '' }) : tr(' לא מוגדר.') })}</span></span>
        <span class="inline">
          <input type="password" inputmode=${p.code_format === 'number' ? 'numeric' : 'text'} autocomplete="new-password" maxlength="32" placeholder=${tr('קוד חדש')} aria-label=${tr('קוד הלוח')} data-panel-code-input ?disabled=${ro}
            .value=${draft} @input=${(e: Event) => (this.codeDraft = { ...this.codeDraft, [p.entity_id]: (e.target as HTMLInputElement).value })} />
          <sw-button size="sm" variant="primary" data-panel-code-save ?disabled=${ro || !draft} @click=${() => { const v = draft; this.codeDraft = { ...this.codeDraft, [p.entity_id]: '' }; void this.run(() => setPanelCode(p.entity_id, v), tr('קוד הלוח נשמר')); }}>${tr('שמירה')}</sw-button>
          ${info?.set ? html`<sw-button size="sm" variant="ghost" data-panel-code-clear ?disabled=${ro} @click=${() => void this.run(() => clearPanelCode(p.entity_id), tr('קוד הלוח נמחק'))}>${tr('מחיקה')}</sw-button>` : nothing}
        </span></div>
      <div class="scroll"><table data-alarm-pairing>
        <thead><tr><th>${tr('חיישן')}</th><th>${tr('מתג עקיפה')}</th><th>${tr('שיוך לפי')}</th><th>${tr('לוח')}</th><th></th></tr></thead>
        <tbody>${p.zones.map((z) => this.renderZoneRow(p, z, overrides.get(z.entity_id), controls, otherPanels, ro))}</tbody>
      </table></div>
      ${p.unpaired_controls.length
        ? html`<div class="row" data-unpaired-controls><span class="lbl">${tr('ללא שיוך')}<span class="muted">${tr('מתגי עקיפה של המערכת שלא שויכו לחיישן. מתג שאינו חלק מהאזעקה: "אינו רכיב אזעקה" מחזיר אותו להיות מתג רגיל.')}</span></span></div>
            ${p.unpaired_controls.map((u) => this.renderNotAlarmRow(u.entity_id, false, ro))}`
        : nothing}
    </sw-card>`;
  }

  /** Final review item 3: "אינו רכיב אזעקה" releases a false positive (audited); "החזר לאזעקה" takes the mark back. */
  private renderNotAlarmRow(entityId: string, marked: boolean, ro: boolean) {
    return html`<div class="row" data-not-alarm-row=${entityId}><span class="lbl"><span class="ltr">${entityId}</span></span>
      <sw-button size="sm" variant="ghost" data-not-alarm=${entityId} ?disabled=${ro}
        @click=${() => void this.run(() => setNotAlarm(entityId, !marked), marked ? tr('הסימון בוטל') : tr('סומן כאינו רכיב אזעקה'))}>${marked ? tr('החזר לאזעקה') : tr('אינו רכיב אזעקה')}</sw-button></div>`;
  }

  private renderZoneRow(p: ConfigPanel, z: AlarmZone, o: { bypass_entity_id: string | null; panel_entity_id: string | null } | undefined, controls: { entity_id: string; name: string }[], panels: ConfigPanel[], ro: boolean) {
    const current = z.bypass?.entity_id ?? '';
    const pairValue = o?.bypass_entity_id === '' ? '__none' : o?.bypass_entity_id ? o.bypass_entity_id : '__auto';
    return html`<tr data-pair-row=${z.entity_id}>
      <td>${z.name}<div class="ltr">${z.entity_id}</div></td>
      <td><sw-field><select data-pair-select ?disabled=${ro} @change=${(e: Event) => {
        const v = (e.target as HTMLSelectElement).value;
        void this.run(async () => {
          if (v === '__auto') return deleteOverride(z.entity_id);
          const body = { bypass_entity_id: v === '__none' ? '' : v, panel_entity_id: o?.panel_entity_id ?? null };
          try {
            return await putOverride(z.entity_id, body);
          } catch (err) {
            // review L4: a switch with no bypass marker is paired only on an explicit confirmation
            if (err instanceof ApiError && err.body.code === 'not_bypass_like' && (await confirmDialog({ body: tr('הישות {v} אינה נראית כמו מתג עקיפה. אחרי השיוך היא תופעל רק ממסך האזעקה ותיעלם מפעולות רגילות ומרוכזות. לשייך בכל זאת?', { v }) })))
              return putOverride(z.entity_id, { ...body, confirm_not_bypass_like: true });
            throw err;
          }
        }, tr('השיוך נשמר'));
      }}>
        <option value="__auto" .selected=${savedValue(this.busy, pairValue === '__auto', z.entity_id)}>${tr('אוטומטי{v}', { v: current && pairValue === '__auto' ? ` (${current})` : '' })}</option>
        <option value="__none" .selected=${savedValue(this.busy, pairValue === '__none', z.entity_id)}>${tr('ללא עקיפה')}</option>
        ${controls.map((cc) => html`<option value=${cc.entity_id} .selected=${savedValue(this.busy, pairValue === cc.entity_id, z.entity_id)}>${cc.entity_id}</option>`)}
      </select></sw-field></td>
      <td>${z.bypass ? STRATEGY[z.bypass.strategy] ?? z.bypass.strategy : '—'}</td>
      <td>${panels.length > 1
        ? html`<sw-field><select data-zone-panel ?disabled=${ro} @change=${(e: Event) => {
            const v = (e.target as HTMLSelectElement).value;
            void this.run(() => putOverride(z.entity_id, { panel_entity_id: v || null, bypass_entity_id: o?.bypass_entity_id ?? null }), tr('השיוך נשמר'));
          }}><option value="" .selected=${savedValue(this.busy, z.shared, z.entity_id)}>${tr('משותף')}</option>${panels.map((x) => html`<option value=${x.entity_id} .selected=${savedValue(this.busy, !z.shared && x.entity_id === p.entity_id, z.entity_id)}>${x.name}</option>`)}</select></sw-field>`
        : '—'}</td>
      <td><sw-button size="sm" variant="ghost" data-zone-exclude ?disabled=${ro} @click=${() => void this.run(() => putOverride(z.entity_id, { excluded: true }), tr('החיישן הוצא מהרשימה'))}>${tr('הוצא')}</sw-button></td>
    </tr>`;
  }
}

/** משתמשים והרשאות › משתמש (CR-010): who may arm / disarm without a code, and the user's personal PIN (set or clear -
 * the PIN itself is never shown). system.configure; everything audited server-side without the value. */
@customElement('system-alarm-user')
export class SystemAlarmUser extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @property() userId = '';
  @property({ type: Boolean }) canEdit = false;
  @state() private pol: UserAlarmPolicy | null = null;
  @state() private error = '';
  @state() private message = '';
  @state() private busy = false;
  @state() private pin = '';
  /** Security review M3: administrators change their OWN policy / PIN only with their current PIN. */
  @state() private current = '';

  static styles = [bubbleChrome, shared];

  private get self(): boolean {
    return session.me?.user.id === this.userId;
  }

  /** ALARM-USER-CLEAN-2850: another user starts from a fresh card. */
  willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('userId')) return;
    this.pol = null;
    this.message = this.error = this.pin = this.current = '';
  }

  updated(changed: Map<string, unknown>) {
    if (changed.has('userId') && this.userId && isApi()) void this.load();
  }

  private async load() {
    const id = this.userId;
    try {
      const pol = await userAlarmPolicy(id);
      if (id !== this.userId) return;
      this.pol = pol;
      this.error = '';
    } catch (err) {
      if (id !== this.userId) return;
      this.pol = null;
      this.error = describeError(err);
    }
  }

  private async run(fn: () => Promise<unknown>, ok: string) {
    const id = this.userId;
    this.busy = true;
    this.message = '';
    this.error = '';
    try {
      await fn();
      if (id !== this.userId) return;
      this.message = ok;
      await this.load();
    } catch (err) {
      if (id === this.userId) this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  render() {
    if (!isApi()) return nothing;
    if (!this.pol) return this.error ? html`<div class="err">${this.error}</div>` : nothing;
    const p = this.pol;
    const ro = !this.canEdit || this.busy;
    const sel = (key: 'arm_policy' | 'disarm_policy', v: CodePolicy) => html`<sw-field><select data-alarm-policy=${key} ?disabled=${ro} @change=${(e: Event) => void this.run(() => setUserAlarmPolicy(this.userId, { [key]: (e.target as HTMLSelectElement).value as CodePolicy, ...(this.self && this.current ? { current_pin: this.current } : {}) }), tr('נשמר'))}>
      <option value="code_required" .selected=${savedValue(this.busy, v === 'code_required', this.userId)}>${tr('חייב קוד')}</option><option value="no_code" .selected=${savedValue(this.busy, v === 'no_code', this.userId)}>${tr('ללא קוד')}</option></select></sw-field>`;
    return html`<div data-alarm-user=${this.userId}>
      ${this.self
        ? html`<div class="row"><span class="lbl">${tr('הקוד האישי הנוכחי שלך')}<span class="muted">${tr('את המדיניות והקוד של עצמך משנים רק עם הקוד הנוכחי - או שמנהל מערכת אחר משנה אותם.')}</span></span>
            <input type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" aria-label=${tr('הקוד האישי הנוכחי')} data-user-pin-current .value=${this.current} @input=${(e: Event) => (this.current = (e.target as HTMLInputElement).value)} /></div>`
        : nothing}
      <div class="row"><span class="lbl">${tr('דריכה')}<span class="muted">${tr('ללא קוד: לחיצה אחת, והמערכת שולחת את קוד הלוח השמור')}</span></span>${sel('arm_policy', p.arm_policy)}</div>
      <div class="row"><span class="lbl">${tr('נטרול ועקיפה')}<span class="muted">${tr('עקיפת חיישן הולכת לפי מדיניות הנטרול')}</span></span>${sel('disarm_policy', p.disarm_policy)}</div>
      <div class="row"><span class="lbl">${tr('קוד אישי')}<span class="muted">${tr('{v} · 4–8 ספרות, נשמר כ-hash בלבד', { v: p.pin_set ? tr('מוגדר{v}{v2}', { v: p.pin_set_at ? ` · ${dayTimeText(new Date(p.pin_set_at), { seconds: true })}` : '', v2: p.pin_set_by ? ` · ${p.pin_set_by}` : '' }) : tr('לא מוגדר') })}</span></span>
        <span class="inline"><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder=${tr('קוד חדש')} aria-label=${tr('קוד אישי')} data-user-pin ?disabled=${ro} .value=${this.pin} @input=${(e: Event) => (this.pin = (e.target as HTMLInputElement).value)} />
          <sw-button size="sm" variant="primary" data-user-pin-save ?disabled=${ro || !/^\d{4,8}$/.test(this.pin)} @click=${() => { const v = this.pin; this.pin = ''; void this.run(() => setUserPin(this.userId, v, this.self ? this.current || undefined : undefined), tr('הקוד האישי נשמר')); }}>${tr('שמירה')}</sw-button>
          ${p.pin_set ? html`<sw-button size="sm" variant="ghost" data-user-pin-clear ?disabled=${ro} @click=${() => void this.run(() => clearUserPin(this.userId), tr('הקוד האישי נמחק'))}>${tr('מחיקה')}</sw-button>` : nothing}</span></div>
      ${this.message ? html`<div class="ok" role="status">${this.message}</div>` : nothing}${this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-alarm-settings': SystemAlarmSettings;
    'system-alarm-user': SystemAlarmUser;
  }
}
