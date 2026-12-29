import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { repeat } from 'lit/directives/repeat.js';
import { countHtml } from '../i18n/count-html';
import '../components/sw-page';
import '../components/sw-dialog';
import '../components/sw-chip';
import '../components/sw-state-panel';
import { can, isApi } from '../api/session';
import { announceAreas, type AnnounceArea } from '../api/announcements';
import { ApiError, describeError } from '../api/client';
import { loadTree, type CatalogTree } from '../api/catalog';
import { listCameras } from '../api/maps';
import { listZones, type SpatialZone } from '../api/zones';
import { EVENT_LABEL, type EventKind } from '../api/events';
import { DAY_LABEL, SOURCE_LABEL_RULE, ackAlert, createRule, deleteRule, dryRunRule, emptyRule, listAlerts, listRules, ruleBody, ruleShown, updateRule, type DryRunResult, type Rule, type RuleAction, type RuleAlert, type RuleBody, type RuleTrigger } from '../api/rules';
import type { Camera } from '../api/types';
import '../components/sw-card';
import '../components/sw-badge';
import '../components/sw-button';
import { toggled } from '../components/sw-toggle';
import { rereadMarks } from '../shift/ring-mark'; // SHIFT-SCREENS-2820
import '../components/sw-field';
import '../components/sw-steps';
import '../components/sw-tabs';
import '../components/sw-icon';
import type { IconName } from '../components/sw-icon';
import { demoRules } from '../fixtures/catalog';
import { navigate } from '../router';
import { SkinController } from '../design/skin';
import { bubbleChrome } from '../styles/bubble-chrome';
import { INVESTIGATE_R5 } from './investigate-r5-css';
import { dateInputLang, dayTimeText } from '../api/day-format';
import { t as vt } from '../i18n/he';
import { tr } from '../i18n/msg/investigate';
import { ltrStyles } from '../styles/fragments';

/** POLISH4-WP2 (D7): the icon tile takes skin tokens, so it follows the scheme (the hex pairs of before were pastel tiles in dark).
    A rule's kind is a category, never a status, so none of them is green (green is for status only); "move" takes the neutral well. */
const RULE_ICON: Record<string, { icon: IconName; bg: string; fg: string }> = {
  'r-1': { icon: 'user', bg: 'var(--sw-accent-soft)', fg: 'var(--sw-accent-text)' },
  'r-2': { icon: 'move', bg: 'var(--sw-surface-3)', fg: 'var(--sw-text-2)' },
  'r-3': { icon: 'door', bg: 'var(--sw-warning-soft)', fg: 'var(--sw-warning-text)' },
  'r-4': { icon: 'offline', bg: 'var(--sw-danger-soft)', fg: 'var(--sw-danger-text)' },
};

/** SC21 — alerts & automation rules (board 3 screen 19): tabs, rule cards with icon square, toggle, Edit, ⋯. */

/** S5 (0.1.73): starting points for common rules - every field stays editable. */
const RULE_TEMPLATES: { id: string; label: string; body: Partial<RuleBody> }[] = [
  { id: 'person-night', label: tr('אדם בלילה'), body: { name: tr('אדם בלילה'), description: tr('זיהוי אדם בשעות הסגירה'), trigger: { types: ['person'], sources: [], severity_min: 'info' }, window: { days: [], from: '22:00', to: '06:00' }, cooldown_s: 300, actions: [{ kind: 'notify', message: tr('זוהה אדם בשעות הסגירה') }] } },
  { id: 'camera-offline', label: tr('מצלמה מנותקת'), body: { name: tr('מצלמה מנותקת'), description: tr('התראה כשמצלמה יורדת מהרשת'), trigger: { types: ['offline'], sources: [], severity_min: 'info' }, window: { days: [], from: null, to: null }, cooldown_s: 1800, actions: [{ kind: 'notify', message: tr('מצלמה מנותקת') }] } },
  { id: 'door-after-hours', label: tr('דלת נפתחה אחרי שעות'), body: { name: tr('דלת נפתחה אחרי שעות'), description: tr('פתיחת דלת מחוץ לשעות הפעילות'), trigger: { types: ['door'], sources: ['ha'], severity_min: 'info' }, window: { days: [], from: '20:00', to: '07:00' }, cooldown_s: 600, actions: [{ kind: 'notify', message: tr('דלת נפתחה מחוץ לשעות הפעילות') }] } },
];

@customElement('investigate-rules')
export class InvestigateRules extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  /** CR-013: the user menu's "התראות" opens this screen on its alerts (`?tab=alerts`). */
  @property() initialTab = '';
  @state() private tab = 'rules';
  /** A user who may read alerts (events.read) but not manage rules: the alerts only. */
  @state() private rulesForbidden = false;
  @state() private rules: Rule[] = [];
  @state() private alerts: RuleAlert[] = [];
  @state() private unacked = 0;
  @state() private meta: { types: string[]; sources: string[]; days: string[] } = { types: [], sources: [], days: [] };
  @state() private error = '';
  @state() private busy = false;
  @state() private loading = false;
  @state() private editing: { id: string | null; revision: number; shown: ReturnType<typeof ruleShown>; hidden: number; hiddenDevices: number; body: RuleBody } | null = null;
  @state() private dry: DryRunResult | null = null;
  @state() private dryBusy = false;
  @state() private tree: CatalogTree | null = null;
  @state() private cams: Camera[] = [];
  @state() private zones: SpatialZone[] = [];
  @state() private confirmDelete: Rule | null = null;
  @state() private speakAreas: AnnounceArea[] = []; // MU2: the rooms a rule may announce in (media.announce holders only)
  private tz = 'Asia/Jerusalem';

  connectedCallback() {
    super.connectedCallback();
    // rules need rules.manage at installation scope (routers/rules.py); without it this screen is the alerts inbox only,
    // decided before the first paint so the rules tab and "חוק חדש" never flash
    this.rulesForbidden = isApi() && !can('rules.manage');
    if (this.initialTab === 'alerts' || this.rulesForbidden) this.tab = isApi() ? 'alerts' : 'notif';
    if (isApi()) void this.load();
  }

  private async load() {
    this.loading = true;
    this.error = '';
    try {
      const noRules = Promise.reject(new ApiError(403, { code: 'forbidden', user_message: '', retryable: false, correlation_id: '', details: {} }));
      noRules.catch(() => undefined);
      const [rs, as] = await Promise.allSettled([this.rulesForbidden ? noRules : listRules(), listAlerts()]);
      if (as.status === 'rejected') throw as.reason;
      const a = as.value;
      this.alerts = a.alerts;
      this.unacked = a.unacked;
      if (rs.status === 'rejected') {
        // CR-013: the alerts inbox is reachable from the user menu with events.read alone; rules need rules.manage
        if (!(rs.reason instanceof ApiError && rs.reason.status === 403)) throw rs.reason;
        this.rulesForbidden = true;
        this.tab = 'alerts';
        return;
      }
      const r = rs.value;
      this.rules = r.rules;
      this.meta = { types: r.types, sources: r.sources, days: r.days };
      if (!this.tree) {
        const [tree, cams] = await Promise.all([loadTree(), listCameras()]);
        this.tree = tree;
        this.cams = cams.cameras.filter((c) => c.enabled);
      }
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.loading = false;
    }
  }

  private fmt(iso: string | null) {
    return iso ? dayTimeText(new Date(iso), { timeZone: this.tz }) : '—';
  }

  private get floors() {
    return (this.tree?.sites ?? []).flatMap((s) => (s.buildings ?? []).flatMap((b) => (b.floors ?? []).map((f) => ({ id: f.id, name: `${b.name} · ${f.name}` }))));
  }

  private async run(action: () => Promise<void>) {
    this.busy = true;
    this.error = '';
    try {
      await action();
      await this.load();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) await this.load();
      this.error = describeError(err); // after `load`, which starts with no error: the person is told why nothing was saved
    } finally {
      this.busy = false;
    }
  }

  private openEditor(r?: Rule) {
    if (isApi() && can('media.announce')) void announceAreas().then((a) => (this.speakAreas = a.areas)).catch(() => undefined);
    this.dry = null;
    this.zones = [];
    if (r) {
      this.editing = { id: r.id, revision: r.revision, shown: ruleShown(r), hidden: r.hidden_cameras ?? 0, hiddenDevices: r.hidden_entities ?? 0, body: ruleBody(r) };
      if (r.scope.floor_ids.length === 1) void this.loadZones(r.scope.floor_ids[0]);
    } else {
      this.editing = { id: null, revision: 0, shown: { camera_ids: [], entity_ids: [] }, hidden: 0, hiddenDevices: 0, body: emptyRule() };
    }
  }

  private async loadZones(floorId: string) {
    try {
      this.zones = (await listZones(floorId)).zones;
    } catch {
      this.zones = [];
    }
  }

  private edit(mut: (b: RuleBody) => void) {
    if (!this.editing) return;
    const body = JSON.parse(JSON.stringify(this.editing.body)) as RuleBody;
    mut(body);
    this.editing = { ...this.editing, body };
  }

  private toggleIn(list: string[], value: string) {
    const i = list.indexOf(value);
    if (i >= 0) list.splice(i, 1);
    else list.push(value);
  }

  private async dryRun() {
    if (!this.editing) return;
    this.dryBusy = true;
    this.error = '';
    try {
      this.dry = await dryRunRule(this.editing.body, 24, this.editing.id);
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.dryBusy = false;
    }
  }

  private save() {
    const e = this.editing;
    if (!e || !e.body.name.trim()) return;
    void this.run(async () => {
      if (e.id) await updateRule(e.id, { ...e.body, revision: e.revision, shown: e.shown });
      else await createRule(e.body);
      rereadMarks(); // a new rule, or one that begins to alert, can be marked at once
      this.editing = null;
      this.dry = null;
    });
  }

  /** CAMERA-DENY-REPORTS-2780: the cameras of the scope this person may not see, said without which. */
  private hiddenText(n: number): string {
    return n === 1 ? tr('מצלמה נוספת שאינה פתוחה לך') : tr('{n} מצלמות נוספות שאינן פתוחות לך', { n });
  }

  /** RULES-DEVICES-2830: the same for the devices of the scope. */
  private hiddenDevicesText(n: number): string {
    return n === 1 ? tr('התקן נוסף שאינו פתוח לך') : tr('{n} התקנים נוספים שאינם פתוחים לך', { n });
  }

  private summary(r: Rule) {
    const hidden = r.hidden_cameras ?? 0;
    const hiddenDevices = r.hidden_entities ?? 0;
    const devices = r.scope.entity_ids?.length ?? 0;
    const t = r.trigger.types.length ? r.trigger.types.map((x) => EVENT_LABEL[x as EventKind] ?? x).join(', ') : tr('כל הסוגים');
    const scope = r.scope.floor_ids.length || r.scope.zone_ids.length || r.scope.camera_ids.length || r.scope.building_ids.length || r.scope.site_ids.length || hidden || devices || hiddenDevices
      ? [r.scope.floor_ids.length ? tr('{n} קומות', { n: r.scope.floor_ids.length }) : '', r.scope.zone_ids.length ? tr('{n} אזורים', { n: r.scope.zone_ids.length }) : '', r.scope.camera_ids.length ? tr('{n} מצלמות', { n: r.scope.camera_ids.length }) : '', hidden ? this.hiddenText(hidden) : '', devices ? (devices === 1 ? tr('התקן אחד') : tr('{n} התקנים', { n: devices })) : '', hiddenDevices ? this.hiddenDevicesText(hiddenDevices) : ''].filter(Boolean).join(' · ')
      : tr('כל המתקן');
    const win = r.window.from || r.window.to || r.window.days.length ? `${r.window.days.map((d) => DAY_LABEL[d] ?? d).join('') || tr('כל יום')} ${r.window.from ?? '00:00'}–${r.window.to ?? '24:00'}` : tr('תמיד');
    return `${t} · ${scope} · ${win} · ${tr('השהיה {n} שנ׳', { n: r.cooldown_s })} · ${r.owner === 'ha' ? tr('בבעלות תשתית המערכת ({id})', { id: r.ha_automation_id ?? '' }) : tr('התראה במערכת')}`;
  }

  private renderEditor() {
    const e = this.editing;
    if (!e) return nothing;
    const b = e.body;
    const dry = this.dry;
    return html`<sw-dialog open heading=${e.id ? tr('עריכת חוק') : tr('חוק חדש')} subheading=${tr('מפעיל → היקף → חלון זמן → השהיה → התראה במערכת · הרצה יבשה לפני שמירה')} data-rule-dialog @close=${() => (this.editing = null)}>
      ${this.error ? html`<div class="err">${this.error}</div>` : nothing}
      ${!e.id ? html`<sw-field label=${tr('תבניות (ממלאות את הטופס; אפשר לשנות אחר כך)')}><div class="chips">${RULE_TEMPLATES.map((t) => html`<sw-chip data-rule-template=${t.id} @click=${() => this.edit((x) => Object.assign(x, JSON.parse(JSON.stringify(t.body))))}>${t.label}</sw-chip>`)}</div></sw-field>` : nothing}
      <sw-field label=${tr('שם')}><input data-rule-name .value=${b.name} @input=${(ev: Event) => this.edit((x) => (x.name = (ev.target as HTMLInputElement).value))} /></sw-field>
      <sw-field label=${tr('סוגי אירועים (ריק = הכל)')}><div class="chips">${this.meta.types.map((t) => html`<sw-chip data-rule-type=${t} ?selected=${b.trigger.types.includes(t)} @click=${() => this.edit((x) => this.toggleIn(x.trigger.types, t))}>${EVENT_LABEL[t as EventKind] ?? t}</sw-chip>`)}</div></sw-field>
      <sw-field label=${tr('מקורות (ריק = הכל)')}><div class="chips">${this.meta.sources.map((s) => html`<sw-chip ?selected=${b.trigger.sources.includes(s)} @click=${() => this.edit((x) => this.toggleIn(x.trigger.sources, s))}>${SOURCE_LABEL_RULE[s] ?? s}</sw-chip>`)}</div></sw-field>
      <div class="two">
        <sw-field label=${tr('חומרה מינימלית')}><select @change=${(ev: Event) => this.edit((x) => (x.trigger.severity_min = (ev.target as HTMLSelectElement).value as RuleTrigger['severity_min']))}>${(['info', 'alert', 'critical'] as const).map((s) => html`<option value=${s} .selected=${b.trigger.severity_min === s}>${s === 'info' ? tr('מידע') : s === 'alert' ? tr('התראה') : tr('קריטי')}</option>`)}</select></sw-field>
        <sw-field label=${tr('השהיה בין התראות (שניות)')}><input type="number" min="0" max="86400" data-rule-cooldown .value=${String(b.cooldown_s)} @input=${(ev: Event) => this.edit((x) => (x.cooldown_s = Math.max(0, Number((ev.target as HTMLInputElement).value) || 0)))} /></sw-field>
      </div>
      <sw-field label=${tr('היקף: קומות (ריק = כל המתקן)')}><div class="chips">${this.floors.map((f) => html`<sw-chip data-rule-floor=${f.id} ?selected=${b.scope.floor_ids.includes(f.id)} @click=${() => { this.edit((x) => this.toggleIn(x.scope.floor_ids, f.id)); const sel = this.editing?.body.scope.floor_ids ?? []; if (sel.length === 1) void this.loadZones(sel[0]); else this.zones = []; }}>${f.name}</sw-chip>`)}</div></sw-field>
      ${this.zones.length ? html`<sw-field label=${tr('חדרים / אזורים בקומה שנבחרה')}><div class="chips">${this.zones.map((z) => html`<sw-chip ?selected=${b.scope.zone_ids.includes(z.id)} @click=${() => this.edit((x) => this.toggleIn(x.scope.zone_ids, z.id))}>${z.name}</sw-chip>`)}</div></sw-field>` : nothing}
      <sw-field label=${tr('מצלמות ספציפיות (לא חובה)')}><div class="chips">${this.cams.map((c) => html`<sw-chip ?selected=${b.scope.camera_ids.includes(c.id)} @click=${() => this.edit((x) => this.toggleIn(x.scope.camera_ids, c.id))}>${c.name}</sw-chip>`)}</div>${e.hidden
        ? html`<div class="hint" data-rule-hidden-cameras>${this.hiddenText(e.hidden)} · ${tr('שמירת החוק לא תשנה זאת')}</div>`
        : nothing}${e.hiddenDevices
        ? html`<div class="hint" data-rule-hidden-devices>${this.hiddenDevicesText(e.hiddenDevices)} · ${tr('שמירת החוק לא תשנה זאת')}</div>`
        : nothing}</sw-field>
      <sw-field label=${tr('ימים (ריק = כל יום)')}><div class="chips">${this.meta.days.map((d) => html`<sw-chip ?selected=${b.window.days.includes(d)} @click=${() => this.edit((x) => this.toggleIn(x.window.days, d))}>${DAY_LABEL[d] ?? d}</sw-chip>`)}</div></sw-field>
      <div class="two">
        <sw-field label=${tr('משעה (זמן האתר)')}><input type="time" lang=${dateInputLang()} data-ltr .value=${b.window.from ?? ''} @change=${(ev: Event) => this.edit((x) => (x.window.from = (ev.target as HTMLInputElement).value || null))} /></sw-field>
        <sw-field label=${tr('עד שעה')}><input type="time" lang=${dateInputLang()} data-ltr .value=${b.window.to ?? ''} @change=${(ev: Event) => this.edit((x) => (x.window.to = (ev.target as HTMLInputElement).value || null))} /></sw-field>
      </div>
      <div class="two">
        <sw-field label=${tr('פעולה')}><select data-rule-action-kind @change=${(ev: Event) => this.edit((x) => (x.actions = [{ ...(x.actions[0] ?? { message: '' }), kind: (ev.target as HTMLSelectElement).value as RuleAction['kind'] }]))}>
          <option value="notify" .selected=${(b.actions[0]?.kind ?? 'notify') === 'notify'}>${tr('התראה במערכת')}</option><option value="ha_notify" .selected=${b.actions[0]?.kind === 'ha_notify'}>${tr('התראה דרך תשתית המערכת (notify)')}</option>
          ${can('media.announce') || b.actions[0]?.kind === 'announce' ? html`<option value="announce" .selected=${b.actions[0]?.kind === 'announce'}>${tr('הכרזה קולית')}</option>` : nothing}
        </select></sw-field>
        ${b.actions[0]?.kind === 'announce'
          ? html`<sw-field label=${tr('חדר להכרזה')}><select data-rule-announce-room @change=${(ev: Event) => this.edit((x) => (x.actions = [{ ...x.actions[0], scope: 'area', ref: (ev.target as HTMLSelectElement).value }]))}>
              <option value="" .selected=${!b.actions[0]?.ref}>—</option>${this.speakAreas.map((a) => html`<option value=${a.area_id} .selected=${b.actions[0]?.ref === a.area_id}>${[a.floor_name, a.name].filter(Boolean).join(' · ')}</option>`)}</select></sw-field>`
          : nothing}
        ${b.actions[0]?.kind === 'ha_notify'
          ? html`<sw-field label=${tr('שירות notify בתשתית המערכת (למשל mobile_app_phone)')}><input data-ltr data-rule-service placeholder="mobile_app_phone" .value=${b.actions[0]?.service ?? ''} @input=${(ev: Event) => this.edit((x) => (x.actions = [{ ...x.actions[0], service: (ev.target as HTMLInputElement).value.trim() }]))} /></sw-field>`
          : nothing}
      </div>
      <sw-field label=${tr('הודעת ההתראה')}><input data-rule-message .value=${b.actions[0]?.message ?? ''} @input=${(ev: Event) => this.edit((x) => (x.actions = [{ ...(x.actions[0] ?? { kind: 'notify' }), message: (ev.target as HTMLInputElement).value }]))} /></sw-field>
      ${b.actions[0]?.kind === 'ha_notify' ? html`<div class="hint">${tr('התראה דרך תשתית המערכת דורשת את ההרשאה הרגישה "חוקים: התראה דרך תשתית המערכת" (תפקיד מותאם). ההודעה נשלחת ל־notify.<שירות> עם הכותרת Arx.')}</div>` : nothing}
      <div class="two">
        <sw-field label=${tr('בעלות')}><select @change=${(ev: Event) => this.edit((x) => (x.owner = (ev.target as HTMLSelectElement).value as RuleBody['owner']))}><option value="local" .selected=${b.owner === 'local'}>${tr('מקומי (המערכת מפעילה)')}</option><option value="ha" .selected=${b.owner === 'ha'}>${tr('תשתית המערכת (הפניה בלבד)')}</option></select></sw-field>
        ${b.owner === 'ha' ? html`<sw-field label=${tr('מזהה אוטומציה בתשתית המערכת')}><input .value=${b.ha_automation_id ?? ''} @input=${(ev: Event) => this.edit((x) => (x.ha_automation_id = (ev.target as HTMLInputElement).value || null))} /></sw-field>` : html`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${tr('פעיל')} .checked=${b.enabled} @change=${(ev: Event) => this.edit((x) => (x.enabled = toggled(ev)))}></sw-toggle> ${tr('פעיל')}</label>`}
      </div>
      <div class="hint">${tr('הפעולה היחידה בפיילוט: התראה במערכת. אין פקודות למכשירים ואין webhooks; התראה אינה אירוע ולכן חוק לא יכול להזין את עצמו. חוק בבעלות תשתית המערכת אינו מופעל כאן (בעלים אחד לכל אוטומציה).')}</div>
      <div class="dryhead"><sw-button size="sm" icon="refresh" data-rule-dryrun ?disabled=${this.dryBusy} @click=${() => this.dryRun()}>${this.dryBusy ? tr('מריץ…') : tr('הרצה יבשה על 24 שעות')}</sw-button>${dry ? html`<span class="hint" data-dryrun-result>${tr('{n} אירועים נבדקו', { n: dry.evaluated })} · ${countHtml(dry.would_fire.length, tr('התראות היו נוצרות'), (v) => html`<strong>${v}</strong>`)} · ${tr('{n} נחסמו בהשהיה', { n: dry.suppressed.length })} · ${tr('{n} לא תאמו', { n: dry.not_matched })}</span>` : nothing}</div>
      ${dry
        ? html`<div class="dry">${[...dry.would_fire.map((r) => ({ ...r, fire: true })), ...dry.suppressed.map((r) => ({ ...r, fire: false }))].sort((a, b2) => a.occurred_at.localeCompare(b2.occurred_at)).slice(0, 40).map((r) => html`<div class="dryrow" data-dryrun-row data-fire=${r.fire ? 'true' : 'false'}><span class="ltr">${this.fmt(r.occurred_at)}</span><span>${EVENT_LABEL[r.type as EventKind] ?? r.type} · ${r.camera_name ?? '—'}</span><span class="hint">${r.fire ? r.reasons.join(' · ') : tr('נחסם: {reason}', { reason: r.suppressed ?? '' })}</span></div>`)}${dry.would_fire.length + dry.suppressed.length > 40 ? html`<div class="hint">${tr('מוצגות 40 הראשונות')}</div>` : nothing}<div class="hint">${dry.note}</div></div>`
        : nothing}
      <sw-button slot="footer" variant="ghost" @click=${() => (this.editing = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-rule-save ?disabled=${this.busy || !b.name.trim()} @click=${() => this.save()}>${e.id ? tr('שמירה') : tr('צור חוק')}</sw-button>
    </sw-dialog>`;
  }

  private renderApi() {
    if (this.error && !this.rules.length && !this.editing) return html`<sw-page heading=${tr('התראות וחוקי אוטומציה')}><sw-state-panel state="error" hint=${this.error} actionLabel=${tr('נסה שוב')} @action=${() => this.load()}></sw-state-panel></sw-page>`;
    return html`
      <sw-page heading=${tr('התראות וחוקי אוטומציה')} subheading=${tr('מפעיל → היקף → חלון זמן → השהיה → התראה במערכת · הרצה יבשה לפני הפעלה · אין פקודות למכשירים')}>
        ${this.rulesForbidden ? nothing : html`<sw-button slot="actions" variant="primary" icon="plus" data-rule-new @click=${() => this.openEditor()}>${tr('חוק חדש')}</sw-button>`}
        <sw-tabs .items=${this.rulesForbidden ? [{ id: 'alerts', label: tr('התראות'), count: this.unacked }] : [{ id: 'rules', label: tr('חוקים'), count: this.rules.length }, { id: 'alerts', label: tr('התראות'), count: this.unacked }]} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => (this.tab = e.detail.id)}></sw-tabs>
        ${this.error && !this.editing ? html`<div class="err">${this.error}</div>` : nothing}
        ${this.tab === 'rules'
          ? this.loading && !this.rules.length
            ? html`<sw-state-panel state="loading"></sw-state-panel>`
            : this.rules.length
              ? html`<sw-card class="rulecard list"><div class="list">${repeat(this.rules, (r) => r.id, (r) => html`<div class="rule" data-rule-row data-rule-id=${r.id} style="--bg:var(--sw-accent-soft);--fg:var(--sw-accent-text)">
                    <div class="ic"><sw-icon name=${r.owner === 'ha' ? 'home' : 'bell'} size=${16}></sw-icon></div>
                    <div class="txt"><b>${r.name}</b><small>${this.summary(r)}</small><small>${tr('התראות: {open} פתוחות מתוך {total}', { open: r.alerts.open, total: r.alerts.total })} · ${tr('שונה על ידי {user}', { user: r.updated_by_username ?? r.created_by_username ?? '—' })} ${this.fmt(r.updated_at)}</small><shift-ring-mark key=${`rule:${r.id}`} name=${r.name}></shift-ring-mark></div>
                    <span class="last">${tr('הופעל:')} ${r.last_fired_at ? this.fmt(r.last_fired_at) : '—'}</span>
                    <sw-toggle controlled ?checked=${r.enabled} ?disabled=${this.busy || r.owner === 'ha'} labelHidden label=${tr('פעיל')} data-rule-toggle @change=${(ev: CustomEvent<{ checked: boolean }>) => void this.run(async () => { await updateRule(r.id, { ...ruleBody(r), enabled: ev.detail.checked, revision: r.revision, shown: ruleShown(r) }); })}></sw-toggle>
                    <sw-button size="sm" data-rule-edit @click=${() => this.openEditor(r)}>${tr('עריכה')}</sw-button>
                    <sw-button variant="ghost" size="sm" iconOnly icon="trash" label=${tr('מחיקה')} data-rule-delete @click=${() => (this.confirmDelete = r)}></sw-button>
                  </div>`)}</div></sw-card>`
              : html`<sw-state-panel icon="rule" state="empty" heading=${tr('אין חוקים עדיין')} hint=${tr('חוק בודק אירועים שכבר נשמרו ומייצר התראה במערכת; הרץ הרצה יבשה לפני שמירה.')}></sw-state-panel>`
          : this.alerts.length
            ? html`<sw-card class="rulecard list"><div class="list">${this.alerts.map((a) => html`<div class="rule" data-alert-row data-acked=${a.acked_at ? 'true' : 'false'} style="--bg:${a.acked_at ? 'var(--sw-offline-soft)' : 'var(--sw-warning-soft)'};--fg:${a.acked_at ? 'var(--sw-offline-text)' : 'var(--sw-warning-text)'}">
                  <div class="ic"><sw-icon name="bell" size=${16}></sw-icon></div>
                  <div class="txt"><b>${a.message || a.rule_name}</b><small>${a.rule_name} · ${a.camera_id ? tr('מצלמה {id}', { id: a.camera_id }) : a.entity_id ?? ''} · <span class="ltr">${this.fmt(a.fired_at)}</span></small><small>${a.reasons.join(' · ')}</small></div>
                  <a href=${`#/investigate/events/${a.event_id}`}><sw-button size="sm" variant="ghost" icon="bell">${tr('לאירוע')}</sw-button></a>
                  ${a.acked_at ? html`<span class="last">${tr('טופל')} · ${a.acked_by_username ?? ''}</span>` : !can('events.ack') ? nothing : html`<sw-button size="sm" icon="check" data-alert-ack ?disabled=${this.busy} @click=${() => void this.run(async () => { await ackAlert(a.id); })}>${tr('סמן כטופל')}</sw-button>`}
                </div>`)}</div></sw-card>`
            : html`<sw-state-panel icon="rule" state="empty" heading=${tr('אין התראות')} hint=${tr('התראות נוצרות כשאירוע חדש תואם חוק פעיל.')}></sw-state-panel>`}
        ${this.renderEditor()}
        ${this.confirmDelete
          ? html`<sw-dialog open heading=${tr('מחיקת חוק')} subheading=${this.confirmDelete.name} @close=${() => (this.confirmDelete = null)}>
              <div class="hint">${tr('ההתראות של החוק יימחקו יחד איתו; האירועים עצמם נשארים.')}</div>
              <sw-button slot="footer" variant="ghost" @click=${() => (this.confirmDelete = null)}>${tr('ביטול')}</sw-button>
              <sw-button slot="footer" variant="danger" icon="trash" data-rule-delete-confirm @click=${() => { const r = this.confirmDelete!; this.confirmDelete = null; void this.run(async () => { await deleteRule(r.id); }); }}>${tr('מחק')}</sw-button>
            </sw-dialog>`
          : nothing}
      </sw-page>
    `;
  }

  static styles = [css`
    .list {
      display: flex;
      flex-direction: column;
      gap: 0;
      max-inline-size: 860px;
    }
    sw-card.rulecard {
      --sw-card-pad: 10px;
      max-inline-size: 860px;
    }
    /* R5-INVESTIGATE-297: a rule is one row - a well inside the hero list card (the sw-card of before put the slotted children in a
       block, so 60 % of a 130 px card was empty and the toggle fell under the text) */
    .rulecard {
      padding: 10px;
    }
    .rule {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 10px 14px;
      min-block-size: 64px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      transition: transform var(--sw-t-press) var(--sw-ease-out), background-color var(--sw-t-fast) var(--sw-ease);
    }
    .rule + .rule {
      margin-block-start: 6px;
    }
    @media (hover: hover) and (pointer: fine) {
      .rule:hover {
        background: var(--sw-surface-3);
      }
    }
    .rule:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (prefers-reduced-motion: reduce) {
      .rule {
        transition: none;
      }
      .rule:active {
        transform: none;
      }
    }
    .rule[data-off] {
      color: var(--sw-text-3);
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 42px;
      block-size: 42px;
      border-radius: 50%;
      background: var(--bg);
      color: var(--fg);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fg) 22%, transparent);
      flex-shrink: 0;
    }
    .txt {
      flex: 1;
      min-inline-size: 0;
    }
    .txt b {
      display: block;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-lg);
      color: var(--sw-heading);
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .txt small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .last {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    /* R5-INVESTIGATE-297 loop 2 (break-ui, 390 px): a rule name is what identifies it, so on the phone it wraps to two lines instead
       of "רכב באזור ..." after three words; the detail keeps one line */
    @media (max-width: 767px) {
      .txt b {
        white-space: normal;
        overflow-wrap: anywhere;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }
    }
    .empty {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      padding: 24px;
      text-align: center;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      align-self: end;
      padding-block-end: 8px;
    }
    .dryhead {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dry {
      display: flex;
      flex-direction: column;
      max-block-size: 220px;
      overflow: auto;
    }
    .dryrow {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr) minmax(0, 1.4fr);
      gap: 8px;
      padding: 4px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
    }
    .dryrow[data-fire='false'] {
      color: var(--sw-text-3);
    }
    ${ltrStyles}
    @media (max-width: 767px) {
      .last {
        display: none;
      }
      .two {
        grid-template-columns: 1fr;
      }
    }
  `, bubbleChrome, INVESTIGATE_R5];

  render() {
    if (isApi()) return this.renderApi();
    return html`
      <sw-page heading=${tr('התראות וחוקי אוטומציה')} subheading=${tr('מפעיל → היקף → תנאים → פעולה · בדיקה יבשה לפני הפעלה · נתוני הדגמה')}>
        <sw-button slot="actions" variant="primary" icon="plus" @click=${() => navigate('/investigate/rules/new')}>${tr('חוק חדש')}</sw-button>
        <sw-tabs .items=${[{ id: 'rules', label: tr('חוקים'), count: demoRules.length }, { id: 'notif', label: tr('התראות') }, { id: 'sched', label: tr('לוחות זמנים') }, { id: 'trig', label: vt('videoCopy.triggers') }]} .active=${this.tab} @change=${(e: CustomEvent<{ id: string }>) => (this.tab = e.detail.id)}></sw-tabs>
        ${this.tab === 'rules'
          ? html`<sw-card class="rulecard list"><div class="list">
              ${demoRules.map((r) => {
                const ic = RULE_ICON[r.id] ?? RULE_ICON['r-1'];
                return html`<div class="rule" ?data-off=${!r.enabled} style="--bg:${ic.bg};--fg:${ic.fg}">
                  <div class="ic"><sw-icon .name=${ic.icon} size=${18}></sw-icon></div>
                  <div class="txt"><b>${r.name}</b><small>${r.trigger} · ${r.scope} · ${r.action}</small></div>
                  <span class="last">${tr('הופעל:')} ${r.last}</span>
                  <sw-toggle ?checked=${r.enabled} labelHidden label=${`${tr('פעיל')} · ${r.name}`}></sw-toggle>
                  <sw-button size="sm" @click=${() => navigate(`/investigate/rules/${r.id}`)}>${tr('עריכה')}</sw-button>
                  <sw-button variant="ghost" size="sm" iconOnly icon="more" label=${tr('עוד')}></sw-button>
                </div>`;
              })}
            </div></sw-card>`
          : html`<sw-card><div class="empty">${this.tab === 'notif' ? tr('ערוצי התראה: Push דרך תשתית המערכת, מייל (Beta). ההגדרה מגיעה עם T063.') : this.tab === 'sched' ? vt('videoCopy.schedEmpty') : vt('videoCopy.triggersEmpty')}</div></sw-card>`}
      </sw-page>
    `;
  }
}

/** SC22 — rule editor with dry run and loop prevention. */
@customElement('investigate-rule-editor')
export class InvestigateRuleEditor extends LitElement {
  /** 0.1.157: the bubble skin's chrome keys on the host's data-skin (styles/bubble-chrome.ts). */
  readonly bubbleSkin = new SkinController(this);
  @property() ruleId = 'r-1';

  static styles = [css`
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* R5-INVESTIGATE-297: a dry-run hit is a well with a filled verdict */
    .dry {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      padding: 9px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
    }
    .dry + .dry {
      margin-block-start: 6px;
    }
    .dry[data-fire] {
      background: var(--sw-success-soft);
    }
    @media (max-width: 1023px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
  `, bubbleChrome, INVESTIGATE_R5];

  render() {
    const r = demoRules.find((x) => x.id === this.ruleId) ?? { name: tr('חוק חדש'), trigger: tr('זיהוי אדם'), scope: tr('חוץ'), action: tr('התראה') };
    return html`
      <sw-page heading=${r.name} subheading=${tr('עורך חוק · גרסה 2 · נתוני הדגמה')} crumbs=${`${tr('אירועים')} | ${tr('חוקים והתראות')}`}>
        <sw-button slot="actions" icon="play">${tr('בדיקה יבשה')}</sw-button>
        <sw-button slot="actions" variant="primary" icon="check">${tr('שמירה')}</sw-button>
        <sw-steps .steps=${[tr('מפעיל'), tr('היקף'), tr('תנאים'), tr('פעולה')]} .current=${1}></sw-steps>
        <div class="layout">
          <div class="stack">
            <sw-card heading=${tr('מפעיל')}>
              <div class="two">
                <sw-field label=${tr('מקור')}><select><option>${tr('אירוע מקליט')}</option><option>${tr('שינוי התקן')}</option></select></sw-field>
                <sw-field label=${tr('סוג')}><select><option>${r.trigger}</option><option>${tr('זיהוי רכב')}</option><option>${tr('תנועה')}</option></select></sw-field>
              </div>
            </sw-card>
            <sw-card heading=${tr('היקף')}>
              <div class="two">
                <sw-field label=${tr('היקף')}><select><option>${r.scope}</option><option>${tr('כל האתר')}</option></select></sw-field>
                <sw-field label=${tr('לוח זמנים (זמן האתר)')}><input value="22:00–06:00" data-ltr /></sw-field>
              </div>
            </sw-card>
            <sw-card heading=${tr('תנאים')}>
              <sw-field label=${tr('חלון סמיכות')}><input value=${tr('90 שניות')} /></sw-field>
              <div class="hint">${tr('״אירועים סמוכים בזמן ובאזור״, לא הוכחה סיבתית. החלון מתחשב באיחור שעון ובזמן קליטה.')}</div>
            </sw-card>
            <sw-card heading=${tr('פעולה')}>
              <div class="two">
                <sw-field label=${tr('פעולה')}><select><option>${r.action}</option><option>${tr('Push דרך תשתית המערכת')}</option><option>${tr('פתיחת תצוגת מצלמות')}</option></select></sw-field>
                <sw-field label="Cooldown"><input value=${tr('5 דקות')} /></sw-field>
              </div>
              <div class="hint">${tr('פתיחת נעילה וניטרול אזעקה אינם מופעלים על סמך תוצאת זיהוי. שליטה אוטומטית מופעלת רק בבחירה מפורשת, לפי רשימת התקנים מאושרים.')}</div>
            </sw-card>
          </div>
          <div class="stack">
            <sw-card heading=${tr('בדיקה יבשה על 24 שעות')}>
              <div class="dry" data-fire><span>${tr('10:14 · כניסה ראשית')}</span><sw-badge filled kind="live" label=${tr('היה מפעיל')}></sw-badge></div>
              <div class="dry"><span>${tr('09:42 · חצר')}</span><sw-badge filled kind="unknown" label=${tr('מחוץ ללוח הזמנים')}></sw-badge></div>
              <div class="dry" data-fire><span>${tr('אתמול 23:10 · לובי')}</span><sw-badge filled kind="live" label=${tr('היה מפעיל')}></sw-badge></div>
              <div class="hint" style="margin-block-start:8px">${tr('2 הפעלות · 0 כפילויות · מזהה קישור לכל אירוע · מניעת לולאה: פעולה שיצרה אירוע לא מפעילה את אותו חוק.')}</div>
            </sw-card>
          </div>
        </div>
      </sw-page>
    `;
  }
}
