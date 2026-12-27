import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-button';
import '../components/sw-toggle';
import '../components/sw-field';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import './system-building-presence';
import { SharedEdit, part } from '../components/shared-edit';
import { readAgain } from '../components/shared-rows';
import { conflictBox } from '../components/edit-conflict-box';
import { yesNo } from '../components/edit-words';
import { PRESENCE_FIELDS, presenceForm, withPresenceForm, type PresenceForm, type PresenceKey } from './system-presence-edit';
import { ApiError, describeError } from '../api/client';
import { dayTimeText } from '../api/day-format';
import {
  RETENTION_CHOICES, SENSOR_KEYS, SENSOR_LABEL, VALUE_CHECK_MODES, breakGlass, valueCheckOf, getPresenceSettings, listPresenceDevices, policyBlocker, policyProblem, changePresenceSettings,
  type PresenceDevice, type PresenceSettings, type SensorKey, type ValueCheck,
} from '../api/presence';
import { can, isApi } from '../api/session';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { parseRoute, replaceRoute } from '../router';
import { pt } from '../i18n/presence';
import { BP } from '../i18n/building-presence';
import { settingsWrapFootStyles } from '../styles/settings';
import { okLineStyles, errLineStyles } from '../styles/fragments';
import { tr } from '../i18n/msg/system-b';
import './system-presence-places'; // WHOIN034-295: the place editors and the "מי במבנה" thresholds

/** WHOIN034-295: the pages of הגדרות › אפליקציה לנייד. */
type Page = 'general' | 'places' | 'screen' | 'building';
const pageOf = (v: string | null): Page => (v === 'places' || v === 'screen' || v === 'building' ? v : 'general');

const DEMO: PresenceSettings = {
  enabled: false, mode: 'continuous', interval_s: 60, distance_filter_m: 50, notice_text: '', notice_version: 1, sensors_allowed: [...SENSOR_KEYS], intervals_s: {},
  sites: [], beacons: [], wifi_sites: [], wifi_match_mode: 'phone', retention_days: 30, required_sensors: { enabled: false, sensors: [], hardware_required: [], apply_to_web: false, max_stale_hours: 48, roles: [], users: [], exempt_users: [] },
  break_glass: { until: null, reason: '', by: null },
};

/**
 * CR-027: הגדרות › אפליקציה לנייד. The administrator's side of the phone app's data sharing (system.configure): the master
 * switch (off by default: the phones collect nothing and ask for no permission), which sensors the installation allows, the
 * employee notice (its version rises by itself when the text changes; every phone must acknowledge the new version), the
 * required-sensors policy with its break-glass, retention of the event log, and the registered devices (presence.sensors.view).
 * Short confirmations only; the explanations live in the change request. Without a backend the defaults are shown read-only.
 */
@customElement('system-presence')
export class SystemPresence extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @state() private saved: PresenceSettings = DEMO;
  /** LOST-EDITS-REST-B-2830: the general page's open form; it stands on `saved` as it was last read */
  private readonly form = new SharedEdit<PresenceForm, PresenceKey>(PRESENCE_FIELDS, presenceForm(DEMO));
  /** the last save was refused because somebody else saved meanwhile */
  @state() private stale = false;
  @state() private canEdit = false;
  @state() private busy = false;
  @state() private message = '';
  @state() private error = '';
  @state() private devices: PresenceDevice[] | null = null;
  @state() private glassReason = '';
  @state() private page: Page = pageOf(parseRoute().params.get('page'));

  static styles = [css`
    :host {
      display: grid;
      gap: 12px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    /* R5-SECURITY: the setting's name 14/700 in the heading ink */
    .lbl {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-regular);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 6px 16px;
      padding: 8px 0;
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 36px;
    }
    textarea {
      width: 100%;
      min-height: 120px;
      resize: vertical;
      font: inherit;
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: inherit;
      box-sizing: border-box;
    }
    ${settingsWrapFootStyles}
    /* POLISH4-WP8: the message inks are the -text tokens (the live-video dot and the bare state colours were below text contrast) */
    ${okLineStyles}
    ${errLineStyles}
    .warn {
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    textarea:focus-visible,
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    @media (pointer: coarse) {
      .chk {
        min-block-size: 44px;
      }
    }
    .glass {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .glass input {
      flex: 1 1 200px;
      min-width: 0;
    }
    /* CR-CMP2-TABLES-REST-2470 (owner N10): the registered devices are the shared table inside the card (no second card, never wider
       than the card: the shared sensors line is cut with an ellipsis, its full text the cell's title) */
    sw-table[data-presence-table] {
      --sw-table-min: 0;
      --sw-table-trunc: 220px;
    }
    /* CR-SEG-MODULE-LOOK-2470 (owner, 20.11): the presence pages draw sw-segmented's own default, the module look (their bordered
       pill track with the plain chosen key went) */
    sw-segmented {
      justify-self: start;
    }
    @media (max-width: 767px) {
      .row {
        flex-direction: column;
        align-items: stretch;
      }
      .row > :not(.lbl) {
        align-self: flex-end;
      }
      /* owner Q7: the policy card's save row stays in view on a phone while the long card scrolls under it (settings kit .foot.sticky look) */
      .foot {
        position: sticky;
        inset-block-end: var(--sw-s-2);
        z-index: 3;
        padding: 10px var(--sw-s-2);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-solid);
        box-shadow: var(--sw-shadow-3);
      }
    }
  `, bubbleChrome];

  connectedCallback() {
    super.connectedCallback();
    if (isApi()) {
      void getPresenceSettings()
        .then((r) => {
          this.read(r.settings);
          this.canEdit = true;
        })
        .catch((err) => {
          this.canEdit = false;
          // FIX-SA5-2573 / SA5-07: "no permission" by the answer's status, never by the text of the message (in English it read as an error)
          if (!(err instanceof ApiError && err.status === 403)) this.error = describeError(err);
        });
      if (can('presence.sensors.view')) {
        void listPresenceDevices()
          .then((r) => (this.devices = r.devices))
          .catch(() => (this.devices = []));
      }
    }
  }

  /** The settings as the page shows them: what is saved, with this page's own unsaved edits over it. */
  private get draft(): PresenceSettings {
    return withPresenceForm(this.saved, this.form.draft);
  }

  /** What is saved now, whenever it is read (also when one of the other pages saved): it comes in under the draft of this page. */
  private read(s: PresenceSettings) {
    this.saved = s;
    readAgain(this.form, presenceForm(s));
  }

  private patch(p: Partial<PresenceSettings>) {
    this.form.set(presenceForm({ ...this.draft, ...p }));
    this.stale = false;
    this.message = '';
    this.requestUpdate();
  }

  private toggleSensor(key: SensorKey, on: boolean) {
    const set = new Set(this.draft.sensors_allowed);
    if (on) set.add(key);
    else set.delete(key);
    this.patch({ sensors_allowed: SENSOR_KEYS.filter((k) => set.has(k)) });
  }

  private toggleRequired(key: SensorKey, on: boolean) {
    const set = new Set(this.draft.required_sensors.sensors);
    if (on) set.add(key);
    else set.delete(key);
    this.patch({ required_sensors: { ...this.draft.required_sensors, sensors: SENSOR_KEYS.filter((k) => set.has(k)) } });
  }

  private toggleHardware(key: SensorKey, on: boolean) {
    const set = new Set(this.draft.required_sensors.hardware_required ?? []);
    if (on) set.add(key);
    else set.delete(key);
    this.patch({ required_sensors: { ...this.draft.required_sensors, hardware_required: SENSOR_KEYS.filter((k) => set.has(k)) } });
  }

  private async save() {
    const blocker = policyBlocker(this.draft); // CU2-09: also a required sensor that is not approved - the server refuses it too
    if (blocker) {
      this.error = blocker;
      return;
    }
    const form = this.form;
    if (!form.ready || this.busy) return;
    const [sent, which] = [form.draft, form.changed];
    this.busy = true;
    this.stale = false;
    this.error = '';
    try {
      const r = await changePresenceSettings(part(PRESENCE_FIELDS, which, sent), part(PRESENCE_FIELDS, which, form.base));
      this.saved = r.settings;
      form.saved(sent, presenceForm(r.settings));
      this.message = tr('ההגדרות נשמרו');
      setTimeout(() => (this.message = ''), 2500);
    } catch (err) {
      const moved = err instanceof ApiError && err.code === 'changed_meanwhile';
      // also after "not valid": what somebody else saved meanwhile can be the reason
      const now = moved || (err instanceof ApiError && err.status === 422) ? await getPresenceSettings().catch(() => null) : null;
      if (now) this.read(now.settings);
      if (now && moved) this.stale = true; // the card says what was changed and what to choose
      else this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async glass(hours: number) {
    this.busy = true;
    this.error = '';
    try {
      const r = await breakGlass(hours, this.glassReason);
      this.saved = { ...this.saved, break_glass: r.break_glass };
      this.glassReason = '';
      this.message = hours ? tr('הדרישה הושעתה') : tr('ההשעיה הסתיימה');
      setTimeout(() => (this.message = ''), 2500);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderDevices() {
    if (this.devices === null) return nothing;
    const fmt = (iso: string | null | undefined) => (iso ? dayTimeText(iso) : '—');
    const sharing = (d: PresenceDevice) => SENSOR_KEYS.filter((k) => d.status.sensors[k] === 'on').map((k) => SENSOR_LABEL[k]).join(', ') || '—';
    // CR-CMP2-TABLES-REST-2470 (owner N10): the person, the device over its platform and version, what it shares, inside the building (a
    // shared tone chip: yes ok, no neutral), the last report, whether it takes push notifications. Read only.
    const cols: TableColumn<PresenceDevice>[] = [
      { key: 'user', label: tr('משתמש'), render: (d) => html`<span class="t1">${d.user?.display_name ?? ''}</span>` },
      { key: 'name', label: tr('מכשיר'), render: (d) => html`${d.name}<span class="t2">${d.platform === 'ios' ? 'iPhone' : 'Android'} · ${d.app_version ?? ''}</span>` },
      { key: 'sharing', label: tr('משתף'), kind: 'truncate', cellTitle: sharing, render: sharing },
      { key: 'inside', label: tr('במבנה'), kind: 'status',
        render: (d) => (d.presence.inside === null || d.presence.inside === undefined ? html`<span class="mut">—</span>` : html`<span class="chip" data-tone=${d.presence.inside ? 'ok' : nothing}>${d.presence.inside ? tr('כן') : tr('לא')}</span>`) },
      { key: 'last', label: tr('דיווח אחרון'), kind: 'muted', render: (d) => html`<span class="num">${fmt(d.last_event_at ?? d.last_seen_at)}</span>` },
      { key: 'push', label: tr('התראות'), render: (d) => (d.push.registered ? tr('רשום') : html`<span class="mut">—</span>`) },
    ];
    return html`<sw-card heading=${tr('מכשירים רשומים')} subheading=${this.devices.length ? tr('{n} מכשירים', { n: this.devices.length }) : tr('אין מכשירים רשומים')} data-presence-devices>
      ${this.devices.length
        ? html`<sw-table bare static-rows data-presence-table rowKey="device_id" .columns=${cols as unknown as TableColumn[]} .rows=${this.devices as unknown as Record<string, unknown>[]}
            .rowAttrs=${(d: Record<string, unknown>) => ({ 'data-presence-device': String(d.device_id) })}></sw-table>`
        : nothing}
    </sw-card>`;
  }

  /** WHOIN034-295: the page of this settings tab (`?tab=mobile&page=places|screen`, a deep link from "מי במבנה"). */
  private setPage(p: Page) {
    this.page = p;
    const params = new URLSearchParams(parseRoute().params);
    params.set('tab', 'mobile');
    if (p === 'general') params.delete('page');
    else params.set('page', p);
    replaceRoute('/system/diagnostics', params);
  }

  private meanwhile() {
    const f = this.form;
    if (!f.theirs.length && !f.both.length && !this.stale) return nothing;
    const label: Record<PresenceKey, string> = {
      enabled: tr('שיתוף פעיל'), notice_text: tr('הודעה לעובדים'), sensors_allowed: tr('חיישנים מאושרים'), retention_days: tr('שמירת יומן הדיווחים'), wifi_match_mode: tr('התאמת Wi-Fi לאתר'),
      value_check: pt('valueCheck'), 'required_sensors.enabled': tr('הדרישה פעילה'), 'required_sensors.sensors': tr('חיישנים נדרשים לשימוש מהאפליקציה'),
      'required_sensors.hardware_required': tr('חומרה שחובה בשרת זה'), 'required_sensors.apply_to_web': tr('גם בדפדפן'),
    };
    const value = (k: PresenceKey, v: PresenceForm): string => {
      const x = v[k];
      if (Array.isArray(x)) return x.map((s) => SENSOR_LABEL[s]).join(', ');
      if (k === 'wifi_match_mode') return x === 'server' ? tr('בשרת (גיבוב)') : tr('בטלפון (ברירת מחדל)');
      if (k === 'value_check') return pt(`valueCheck_${v.value_check}`);
      return typeof x === 'boolean' ? yesNo(x) : typeof x === 'number' ? tr('{n} ימים', { n: x }) : x;
    };
    return conflictBox(f, { label: (k) => label[k], value, disabled: this.busy, refused: this.stale, chosen: () => this.requestUpdate() });
  }

  render() {
    const editable = this.canEdit && isApi();
    const pages = html`<sw-segmented data-presence-pages value=${this.page} @change=${(e: CustomEvent<SegmentedChange>) => this.setPage(e.detail.value as Page)}
      .options=${[{ value: 'general', label: pt('segGeneral'), attrs: { 'data-presence-page': 'general' } }, { value: 'places', label: pt('segPlaces'), attrs: { 'data-presence-page': 'places' } }, { value: 'screen', label: pt('segScreen'), attrs: { 'data-presence-page': 'screen' } }, { value: 'building', label: BP.tab, attrs: { 'data-presence-page': 'building' } }]}></sw-segmented>`;
    if (this.page === 'building') return html`${pages}<system-building-presence ?editable=${editable}></system-building-presence>`;
    if (this.page === 'places') return html`${pages}<system-presence-places .settings=${this.saved} ?editable=${editable} @saved=${(e: CustomEvent<PresenceSettings>) => this.read(e.detail)}></system-presence-places>`;
    if (this.page === 'screen') return html`${pages}<system-presence-screen .settings=${this.saved} ?editable=${editable} @saved=${(e: CustomEvent<PresenceSettings>) => this.read(e.detail)}></system-presence-screen>`;
    return html`${pages}${this.renderGeneral(editable)}`;
  }

  private renderGeneral(editable: boolean) {
    const d = this.draft;
    const req = d.required_sensors;
    const problem = policyProblem(d);
    const glass = d.break_glass.until ? dayTimeText(d.break_glass.until) : null;
    return html`<sw-card heading=${tr('שיתוף נתונים מהאפליקציה')} subheading=${tr('כבוי כברירת מחדל; הטלפונים לא אוספים דבר עד ההפעלה')} data-presence-card>
        <div class="row" data-presence-row="enabled"><span class="lbl">${tr('שיתוף פעיל')}<span class="muted">${tr('מופעל רק אחרי שההודעה לעובדים נשלחה')}</span></span>
          <sw-toggle ?checked=${d.enabled} ?disabled=${!editable || this.busy} label=${tr('שיתוף פעיל')} labelHidden data-presence-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => this.patch({ enabled: e.detail.checked })}></sw-toggle></div>
        <div class="row" data-presence-row="sensors"><span class="lbl">${tr('חיישנים מאושרים')}<span class="muted">${tr('העובד בוחר באפליקציה מתוך הרשימה הזו בלבד')}</span></span></div>
        <div class="grid" data-presence-sensors>${SENSOR_KEYS.map((k) => html`<label class="chk"><input type="checkbox" data-presence-sensor=${k} .checked=${d.sensors_allowed.includes(k)} ?disabled=${!editable || this.busy} @change=${(e: Event) => this.toggleSensor(k, (e.target as HTMLInputElement).checked)} /> ${SENSOR_LABEL[k]}</label>`)}</div>
        <div class="row" data-presence-row="wifi-mode"><span class="lbl">${tr('התאמת Wi-Fi לאתר')}<span class="muted">${tr('בטלפון: הטלפון שולח רק "מחובר לרשת אתר"; בשרת: הטלפון שולח גיבוב של שם הרשת והשרת משווה')}</span></span>
          <sw-field><select data-presence-wifi-mode ?disabled=${!editable || this.busy} @change=${(e: Event) => this.patch({ wifi_match_mode: (e.target as HTMLSelectElement).value as 'phone' | 'server' })}>
            <option value="phone" ?selected=${(d.wifi_match_mode ?? 'phone') === 'phone'}>${tr('בטלפון (ברירת מחדל)')}</option>
            <option value="server" ?selected=${d.wifi_match_mode === 'server'}>${tr('בשרת (גיבוב)')}</option>
          </select></sw-field></div>
        <div class="row" data-presence-row="value-check"><span class="lbl">${pt('valueCheck')}<span class="muted">${pt('valueCheckHint')}</span></span>
          <sw-segmented label=${pt('valueCheck')} data-presence-value-check value=${valueCheckOf(d.value_check)} ?disabled=${!editable || this.busy} @change=${(e: CustomEvent<SegmentedChange>) => this.patch({ value_check: e.detail.value as ValueCheck })}
      .options=${VALUE_CHECK_MODES.map((m: ValueCheck) => ({ value: m, label: pt(`valueCheck_${m}`), attrs: { 'data-v': m } }))}></sw-segmented></div>
        <div class="row" data-presence-row="notice"><span class="lbl">${tr('הודעה לעובדים')}<span class="muted">${tr('גרסה {n}; שינוי בטקסט מעלה את הגרסה וכל מכשיר מאשר מחדש', { n: d.notice_version })}</span></span></div>
        <textarea data-presence-notice maxlength="8000" placeholder=${tr('טקסט ההודעה לעובדים (ניסוח משפטי של בעל המערכת)')} .value=${d.notice_text} ?disabled=${!editable || this.busy} @input=${(e: Event) => this.patch({ notice_text: (e.target as HTMLTextAreaElement).value })}></textarea>
        <div class="row" data-presence-row="retention"><span class="lbl">${tr('שמירת יומן הדיווחים')}</span>
          <sw-field><select data-presence-retention ?disabled=${!editable || this.busy} @change=${(e: Event) => this.patch({ retention_days: Number((e.target as HTMLSelectElement).value) })}>
            ${RETENTION_CHOICES.map((n) => html`<option value=${n} ?selected=${d.retention_days === n}>${tr('{n} ימים', { n })}</option>`)}
          </select></sw-field></div>
      </sw-card>
      <sw-card heading=${tr('חיישנים נדרשים לשימוש מהאפליקציה')} subheading=${tr('מי שלא הפעיל חיישן נדרש לא ייכנס מהאפליקציה; מנהלי מערכת לעולם לא נחסמים')} data-presence-policy>
        <div class="row" data-presence-row="policy"><span class="lbl">${tr('הדרישה פעילה')}<span class="muted">${tr('חלה על הפעלות מהאפליקציה בלבד, אלא אם סומן אחרת')}</span></span>
          <sw-toggle ?checked=${req.enabled} ?disabled=${!editable || this.busy} label=${tr('הדרישה פעילה')} labelHidden data-presence-policy-enabled @change=${(e: CustomEvent<{ checked: boolean }>) => this.patch({ required_sensors: { ...req, enabled: e.detail.checked } })}></sw-toggle></div>
        <div class="grid" data-presence-required>${SENSOR_KEYS.map((k) => html`<label class="chk"><input type="checkbox" data-presence-required-sensor=${k} .checked=${req.sensors.includes(k)} ?disabled=${!editable || this.busy || !req.enabled} @change=${(e: Event) => this.toggleRequired(k, (e.target as HTMLInputElement).checked)} /> ${SENSOR_LABEL[k]}</label>`)}</div>
        <div class="row" data-presence-row="hardware"><span class="lbl">${tr('חומרה שחובה בשרת זה')}</span></div>
        <div class="grid" data-presence-hardware>${SENSOR_KEYS.map((k) => html`<label class="chk"><input type="checkbox" data-presence-hardware-sensor=${k} .checked=${(req.hardware_required ?? []).includes(k)} ?disabled=${!editable || this.busy || !req.enabled} @change=${(e: Event) => this.toggleHardware(k, (e.target as HTMLInputElement).checked)} /> ${SENSOR_LABEL[k]}</label>`)}</div>
        <div class="row" data-presence-row="web"><span class="lbl">${tr('גם בדפדפן')}<span class="muted">${tr('משתמש בלי האפליקציה ייחסם גם בדפדפן')}</span></span>
          <sw-toggle ?checked=${req.apply_to_web} ?disabled=${!editable || this.busy || !req.enabled} label=${tr('גם בדפדפן')} labelHidden data-presence-policy-web @change=${(e: CustomEvent<{ checked: boolean }>) => this.patch({ required_sensors: { ...req, apply_to_web: e.detail.checked } })}></sw-toggle></div>
        ${problem && req.enabled ? html`<div class="warn" role="status" data-presence-policy-problem>${problem}</div>` : nothing}
        ${editable
          ? html`<div class="row" data-presence-row="glass"><span class="lbl">${tr('השעיה זמנית')}<span class="muted">${glass ? `${tr('מושעה עד {time}', { time: glass })}${this.saved.break_glass.reason ? ` · ${this.saved.break_glass.reason}` : ''}` : tr('פותח את הכניסה לכולם ל־24 שעות, עם סיבה')}</span></span>
              <span class="glass">${glass
                ? html`<sw-button size="sm" data-presence-glass-end ?disabled=${this.busy} @click=${() => void this.glass(0)}>${tr('סיים השעיה')}</sw-button>`
                : html`<input type="text" data-presence-glass-reason placeholder=${tr('סיבה')} maxlength="200" .value=${this.glassReason} @input=${(e: Event) => (this.glassReason = (e.target as HTMLInputElement).value)} /><sw-button size="sm" data-presence-glass ?disabled=${this.busy || this.glassReason.trim().length < 3} @click=${() => void this.glass(24)}>${tr('השעה ל־24 שעות')}</sw-button>`}</span></div>`
          : nothing}
        ${editable ? this.meanwhile() : nothing}
        ${editable
          ? html`<div class="foot">
              <sw-button variant="primary" size="sm" icon="check" data-presence-save ?disabled=${!this.form.ready || this.busy || !!policyBlocker(this.draft)} @click=${() => void this.save()}>${tr('שמור')}</sw-button>
              ${this.message ? html`<span class="ok" role="status" data-presence-message>${this.message}</span>` : nothing}
              ${this.error ? html`<span class="err" role="alert" data-presence-error>${this.error}</span>` : nothing}
            </div>`
          : nothing}
      </sw-card>
      ${this.renderDevices()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-presence': SystemPresence;
  }
}
