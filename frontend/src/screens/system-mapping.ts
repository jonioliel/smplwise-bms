import { uiLocale } from '../i18n/locale';
import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-card';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import '../components/sw-button';
import '../components/sw-icon';
import '../components/sw-dialog';
import { confirmDialog } from '../components/confirm-dialog';
import '../xsection/sw-floor-home-link';
import { describeError } from '../api/client';
import { isApi } from '../api/session';
import { loadTree, type HomeLinks } from '../api/catalog';
import type { Floor } from '../api/types';
import { loadXsData, type XsData } from '../xsection/xs-data';
import { detect, health, levelWaiting, MAPPING_SETTING_CHOICES, resolve, summarize, tableRows, type MappingSettings, type Target } from '../api/mapping-engine';
import { AREA_RULES, BUILDING_REACH_CHOICES, BUILDING_REACH_TEXT, loadMapping, restoreVersion, saveSettings, setAreaRule, setAreaRuleDoors, setBuildingReach, setMultiBuilding, type AreaRule, type BuildingReach, type MappingData, type MappingVersion } from '../api/mapping';
import { tr } from '../i18n/msg/system-b';
import { FILTER_MODES, needsCheck, REVIEW_MODES, setFilterMode, setReview, type FilterMode, type ReviewMode } from '../api/mb-safety';
import './mb-enable-check';
import './sub-areas-editor';
import '../components/sw-toggle';
import { switchPress } from '../components/sw-toggle';
import { live } from 'lit/directives/live.js';

/** CR-HOME-LAZY-2440 (review 07:F4 d): the assistant with its slices - "החלטות" (mapping-decide) and "מתקדם" (mapping-rules), which
 * register on its class - is one chunk, fetched when it is first opened. A failed fetch may be tried again by the next press. */
let assistantChunk: Promise<void> | null = null;
function loadAssistant(): Promise<void> {
  assistantChunk ??= Promise.all([import('./mapping-assistant'), import('./mapping-decide'), import('./mapping-rules')]).then(
    () => undefined,
    (err: unknown) => {
      assistantChunk = null;
      throw err;
    },
  );
  return assistantChunk;
}

const SETTING_TEXT: { [K in keyof MappingSettings]: { label: string; hint: string; options: Record<MappingSettings[K], string> } } = {
  floor_inherit: { label: tr('אזור בלי סימון בקומה של בניין ברור'), hint: tr('למשל "חדר אשפה" בקומה "א · קרקע"'), options: { on: tr('לפי הקומה'), off: tr('לשאול') } },
  auto_insert: { label: tr('שם חדש עם סימון מוכר, אחרי ההחלה'), hint: tr('למשל "ב · חדר אופניים" שנוסף במערכת הבית'), options: { off: tr('לחכות ל"אשר"'), on: tr('להכניס לבד') } },
  new_token: { label: tr('סימון שאין לו בניין - מה להציע ראשון'), hint: tr('למשל "ה · קומה 1" כשאין בניין ה'), options: { new_first: tr('בניין חדש'), existing_first: tr('בניין קיים'), unassigned_first: tr('לא משויך') } },
};
const KIND_TEXT: Record<MappingVersion['kind'], string> = { apply: tr('החלה מהאשף'), confirm: tr('אישור שמות חדשים'), auto: tr('הוכנסו לבד'), restore: tr('חזרה לגרסה') };

/**
 * MAPPING-ASSIST-2330 `<system-mapping>` - הגדרות › בניינים ומיפוי (owner 31.10): the multi-building switch (OFF by default; the assistant may
 * prepare a mapping while it is off - nothing changes on the home screen until it is on), the buildings as the current mapping reads them,
 * the versions with "חזרה לגרסה זו", the assistant's three changeable behaviours, and the entry to the assistant. A site of one building
 * collapses to the existing per-floor "קישור למערכת הבית" dialog. Editable only with site.content.configure (the server says 403 otherwise).
 * `compact` = the setup wizard's short form (the switch and the assistant entry only).
 */
@customElement('system-mapping')
export class SystemMapping extends LitElement {
  @property({ type: Boolean }) compact = false;
  @state() private data: MappingData | null = null;
  @state() private error = '';
  @state() private forbidden = false;
  @state() private busy = false;
  @state() private assistant: { start: 'mark' | 'table' | 'decide' | 'summary'; advanced: boolean } | null = null;
  /** CR-HOME-LAZY-2440: the assistant's chunk landed - <mapping-assistant> is rendered only then (never upgraded in place). */
  @state() private assistantReady = false;
  @state() private confirmRestore: MappingVersion | null = null;
  @state() private floorDialog: Floor | null = null;
  @state() private singleFloors: Floor[] = [];
  @state() private xs: XsData | null = null;
  @state() private message = '';
  /** The single-building view can be left for the assistant ("יש לכם כמה בניינים?"). */
  @state() private forceFull = false;
  /** MULTI-BUILDING-SAFETY-2500 (owner 22.11, Q63): the check before turning the switch on is open. */
  @state() private checkOpen = false;
  /** FIX-SA4-2572 (SA4-07 item 6): the "building permission by" choice waiting for its confirmation. */
  @state() private pendingReach: BuildingReach | null = null;

  static styles = css`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: var(--sw-gap-lg, 16px);
      align-items: start;
    }
    .col {
      display: grid;
      gap: var(--sw-gap-lg, 16px);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      margin-block-end: var(--sw-gap-lg, 16px);
    }
    .head p {
      margin: 0;
      flex: 1 1 320px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      max-inline-size: 75ch;
    }
    .sw {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .sw .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: grid;
      gap: 4px;
    }
    .sw .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .sw .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .state {
      display: inline-flex;
      gap: 6px;
      align-items: center;
      font-size: var(--sw-fs-xs);
      padding: 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      inline-size: fit-content;
    }
    .state.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .rows {
      display: grid;
      gap: 6px;
    }
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
    }
    .row .g {
      flex: none;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-md);
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      color: var(--sw-heading);
    }
    .row .g.sh {
      background: var(--sw-shared-soft);
      color: var(--sw-shared-text);
    }
    .row .g.un {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-bold);
    }
    .row .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .row .t b {
      color: var(--sw-heading);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .vr.cur {
      background: var(--sw-accent-soft);
    }
    .k {
      flex: none;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      font-size: var(--sw-fs-xs);
    }
    .pill {
      flex: none;
      font-size: var(--sw-fs-xs);
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .set {
      display: grid;
      gap: 6px;
      padding-block: 8px;
      border-block-end: 1px solid var(--sw-border);
    }
    .set:last-child {
      border-block-end: 0;
    }
    .set .l {
      font-size: var(--sw-fs-sm);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-medium);
    }
    .set .h {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .msg {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-size: var(--sw-fs-sm);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .health {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-warning-soft);
      color: var(--sw-text);
    }
    .health.ok {
      background: var(--sw-accent-soft);
    }
    .health > sw-icon {
      color: var(--sw-warning-text);
      flex: none;
    }
    .health.ok > sw-icon {
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .health .t {
      flex: 1 1 280px;
      min-inline-size: 0;
      display: grid;
      gap: 2px;
      font-size: var(--sw-fs-sm);
    }
    .health .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .health .t span {
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    @media (max-width: 1100px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      const cat = await loadTree();
      const site = cat.sites[0];
      if (!site) {
        this.error = tr('אין עדיין אתר. צרו אתר ובניין במפה ‹ אתרים.');
        return;
      }
      this.data = await loadMapping(isApi() ? site.id : 'site1');
      this.singleFloors = (site.buildings ?? []).flatMap((b) => (b as { floors?: Floor[] }).floors ?? []);
      this.error = '';
    } catch (err) {
      const e = err as { status?: number };
      if (e?.status === 403) this.forbidden = true;
      else this.error = describeError(err);
    }
  }

  private get single(): boolean {
    return !!this.data && this.data.buildings.length < 2 && !this.forceFull;
  }

  private async toggleMulti() {
    if (!this.data || this.busy) return;
    if (!this.data.multi_building && needsCheck(this.data.review_mode)) {
      this.message = '';
      this.checkOpen = true; // turning on goes through the check (owner 22.11, Q63); turning off stays one press
      return;
    }
    this.busy = true;
    this.message = '';
    try {
      const r = await setMultiBuilding(!this.data.multi_building);
      this.data = { ...this.data, multi_building: r.enabled };
      this.message = r.enabled ? tr('תצוגת ריבוי הבניינים פעילה במסך הראשי.') : tr('תצוגת ריבוי הבניינים כבויה: המסך הראשי מציג בניין אחד, כמו קודם. המיפוי נשמר.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async setSetting<K extends keyof MappingSettings>(k: K, v: MappingSettings[K]) {
    if (!this.data) return;
    try {
      const r = await saveSettings(this.data.site.id, { [k]: v } as Partial<MappingSettings>);
      this.data = { ...this.data, settings: r.settings };
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private async restore(v: MappingVersion) {
    if (!this.data) return;
    this.busy = true;
    try {
      const r = await restoreVersion(this.data.site.id, v.number);
      this.confirmRestore = null;
      this.message = tr('נוצרה גרסה {n} עם התוכן של גרסה {from}.', { n: r.version, from: v.number });
      await this.load();
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private bName(t: Target | null | undefined): string {
    if (!t || t.t === 'none') return tr('לא משויך');
    if (t.t === 'new') return t.name;
    return this.data?.buildings.find((b) => b.id === t.id)?.name ?? '';
  }

  /** The buildings as the stored mapping reads the current names; and the health of the last apply (slice 2). */
  private computed() {
    const d = this.data!;
    const refs = d.buildings.map((b) => ({ id: b.id, name: b.name, shared: b.is_shared }));
    const res = resolve(d.mapItems, d.parsed, { buildings: refs, settings: d.settings });
    const det = detect(d.mapItems, d.parsed.spec);
    const sum = summarize(d.mapItems, res, refs, tableRows(det, d.parsed, refs));
    return { res, sum, health: health(d.mapItems, res, d.seen, levelWaiting(d.mapItems, res, refs, d.ourFloors, d.links, d.parsed.levels)) };
  }

  render() {
    if (this.forbidden) return html`<sw-card heading=${tr('בניינים ומיפוי')}><div class="msg">${tr('רק מי שמנהל את תוכן האתר יכול לראות ולשנות את המיפוי.')}</div></sw-card>`;
    if (!this.data) return this.error ? html`<div class="err" role="alert">${this.error}</div>` : html`<div class="msg">${tr('טוען…')}</div>`;
    const d = this.data;
    const assistant = this.assistant && this.assistantReady
      ? html`<mapping-assistant .data=${d} start=${this.assistant.start} ?advancedOpen=${this.assistant.advanced}
          @close=${() => { this.assistant = null; void this.load(); }} @applied=${() => void 0}></mapping-assistant>`
      : nothing;
    if (this.single) return html`${this.renderSwitch()}${this.renderSingle()}${this.compact ? nothing : this.renderSubAreas()}${assistant}${this.renderFloorDialog()}${this.renderCheck()}`;
    const c = this.computed();
    if (this.compact)
      return html`${this.renderSwitch()}<div class="head" style="margin-block-start:12px"><p>${d.versions.length ? tr('המיפוי הוחל (גרסה {n}).', { n: d.versions[0].number }) : tr('עדיין לא מופה: איזה שם במערכת הבית שייך לאיזה בניין אצלנו.')}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${() => (this.assistant = { start: 'mark', advanced: false })}>${d.versions.length ? tr('פתח את האשף מחדש') : tr('פתח את אשף המיפוי')}</sw-button></div>${assistant}${this.renderCheck()}`;
    return html`
      <div class="head"><p>${tr('איזה שם במערכת הבית שייך לאיזה בניין אצלנו. האשף קורא את כל השמות, מציע, ושואל רק על החריגים. שום דבר לא משתנה במערכת הבית עצמה.')}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${() => (this.assistant = { start: 'mark', advanced: false })}>${d.versions.length ? tr('פתח את האשף מחדש') : tr('פתח את אשף המיפוי')}</sw-button>
        <sw-button variant="ghost" icon="filter" data-mapping-advanced @click=${() => (this.assistant = { start: 'mark', advanced: true })}>${tr('מתקדם')}</sw-button></div>
      ${this.message ? html`<div class="msg" role="status" style="margin-block-end:12px">${this.message}</div>` : nothing}
      ${this.error ? html`<div class="err" role="alert" style="margin-block-end:12px">${this.error}</div>` : nothing}
      <div class="grid">
        <div class="col">${this.renderHealth(c.health)}${this.renderSwitch()}${this.renderBuildings(c.sum)}</div>
        <div class="col">${this.renderVersions()}${this.renderSettings()}</div>
      </div>
      ${this.renderSubAreas()}
      ${assistant}${this.renderRestoreDialog()}${this.renderReachConfirm()}${this.renderCheck()}`;
  }

  /** FLOOR-SUBAREAS-2850: dividing a large floor into groups of rooms, on a site of one building as well as of several. Not in the start wizard
   * (its short form), and not in the demo, which has no server to keep a division. */
  private renderSubAreas() {
    return isApi() ? html`<sub-areas-editor></sub-areas-editor>` : nothing;
  }

  /** FIX-SA4-2572 (fourth deep review SA4-07 item 6): "building permission by" decides who reaches devices through the area mapping -
   * the change is confirmed in a dialog that says what it does, never saved on one press of the control. */
  private renderReachConfirm() {
    const mode = this.pendingReach;
    if (!mode) return nothing;
    const text = mode === 'map_and_mapping'
      ? tr('מי שקיבל הרשאה לבניין ישלוט גם בהתקנים שהאזור שלהם ממופה לבניין, ולא רק בהתקנים שמוצבים במפות הקומות שלו.')
      : tr('מי שקיבל הרשאה לבניין ישלוט רק בהתקנים שמוצבים במפות הקומות שלו. התקנים שמגיעים אליו רק דרך המיפוי ייצאו מההרשאה.');
    return html`<sw-dialog open heading=${tr('לשנות את הרשאת הבניין?')} subheading=${BUILDING_REACH_TEXT[mode]} data-mapping-reach-confirm @close=${() => (this.pendingReach = null)}>
      <div class="msg">${text} ${tr('חל רק כשריבוי בניינים פעיל.')}</div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.pendingReach = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" data-mapping-reach-apply ?disabled=${this.busy} @click=${() => { this.pendingReach = null; void this.setReach(mode); }}>${tr('שנה')}</sw-button>
    </sw-dialog>`;
  }

  /** MULTI-BUILDING-SAFETY-2500: the check before turning multi-building on (screens/mb-enable-check.ts). */
  private renderCheck() {
    if (!this.checkOpen) return nothing;
    return html`<mb-enable-check open @close=${() => (this.checkOpen = false)}
      @enabled=${() => { this.checkOpen = false; if (this.data) this.data = { ...this.data, multi_building: true }; this.message = tr('תצוגת ריבוי הבניינים פעילה במסך הראשי.'); }}></mb-enable-check>`;
  }

  private renderSwitch() {
    const d = this.data!;
    const on = d.multi_building;
    return html`<sw-card data-mapping-switch><div class="sw">
      <div class="t"><b>${tr('הפעל ריבוי בניינים')}</b>
        <span>${on ? tr('פעיל: המסך הראשי מציג את האתר לפי בניינים, עם מעבר בין בניינים ו"כבה הכל" לכל בניין.') : tr('כבוי: המסך הראשי מציג בניין אחד, בדיוק כמו היום. אפשר להכין את המיפוי כבר עכשיו - שום דבר לא משתנה במסך הראשי עד שמפעילים.')}</span>
        ${d.can_toggle ? nothing : html`<span class="muted">${tr('רק מי שמנהל את התוכן של כל האתרים יכול להפעיל או לכבות.')}</span>`}
        <span class="state ${on ? 'on' : ''}" data-mapping-switch-state=${on ? 'on' : 'off'}>${on ? tr('פעיל') : tr('כבוי')}</span></div>
      <sw-toggle .checked=${live(on)} label=${tr('ריבוי בניינים')} labelHidden data-mapping-toggle ?disabled=${!d.can_toggle || this.busy} @change=${switchPress(on, () => void this.toggleMulti())}></sw-toggle>
    </div></sw-card>`;
  }

  private renderHealth(h: ReturnType<typeof health>) {
    if (!SystemMapping.healthCard) return nothing;
    return SystemMapping.healthCard(this, h);
  }

  /** Slice 2 registers the health card here (screens/mapping-health.ts); absent = no card. */
  static healthCard: ((host: SystemMapping, h: ReturnType<typeof health>) => unknown) | null = null;

  /** For the health card: the current data and a reload. */
  get mapping(): MappingData | null {
    return this.data;
  }
  reload() {
    return this.load();
  }
  showError(msg: string) {
    this.error = msg;
  }

  /** CR-HOME-LAZY-2440: an assistant was asked for - bring its chunk (once); a failed fetch closes the request and says so. */
  protected willUpdate() {
    if (!this.assistant || this.assistantReady) return;
    void loadAssistant().then(
      () => (this.assistantReady = true),
      (err: unknown) => {
        this.assistant = null;
        this.error = describeError(err);
      },
    );
  }
  openAssistant(start: 'mark' | 'table' | 'decide' | 'summary') {
    this.assistant = { start, advanced: false };
  }

  private renderBuildings(sum: ReturnType<typeof summarize>) {
    const d = this.data!;
    const applied = d.versions.length > 0;
    return html`<sw-card heading=${tr('הבניינים')} subheading=${applied ? tr('לפי המיפוי של גרסה {n}', { n: d.versions[0].number }) : tr('עדיין לא הוחל מיפוי - כך האשף היה קורא את השמות')} data-mapping-buildings>
      <div class="rows">
        ${sum.buildings.filter((b) => b.target.t === 'b').map((b) => {
          const shared = b.target.t === 'b' && d.buildings.find((x) => x.id === (b.target as { id: string }).id)?.is_shared;
          return html`<div class="row"><span class="g ${shared ? 'sh' : ''}"><sw-icon name=${shared ? 'sparkle' : 'building'} size=${16}></sw-icon></span>
            <span class="t"><b>${this.bName(b.target)}</b><span>${tr('{n} קומות', { n: b.floors })} · ${tr('{n} אזורים', { n: b.areas })}${b.tokens.length ? ` · ${b.tokens.map((t) => `"${t}"`).join(', ')}` : ''}${b.manual ? ` · ${tr('{n} החלטות ידניות', { n: b.manual })}` : ''}</span></span></div>`;
        })}
        <div class="row"><span class="g un">?</span><span class="t"><b>${tr('לא משויך')}</b><span>${tr('{n} קומות', { n: sum.unassigned.floors })} · ${tr('{n} אזורים', { n: sum.unassigned.areas })}${sum.open ? ` · ${tr('{n} מחכים להחלטה', { n: sum.open })}` : ''}</span></span>
          ${sum.open ? html`<sw-button size="sm" data-mapping-decide @click=${() => (this.assistant = { start: 'decide', advanced: false })}>${tr('החלט עכשיו')}</sw-button>` : nothing}</div>
      </div></sw-card>`;
  }

  private renderVersions() {
    const d = this.data!;
    const when = (iso: string) => {
      const t = new Date(iso);
      return Number.isNaN(t.getTime()) ? iso : t.toLocaleString(uiLocale(), { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    };
    return html`<sw-card heading=${tr('גרסאות')} subheading=${tr('חזרה לגרסה ישנה יוצרת גרסה חדשה עם התוכן שלה. שום דבר לא נמחק.')} data-mapping-versions>
      ${d.versions.length
        ? html`<div class="rows">${d.versions.slice(0, 8).map((v) => html`<div class="row vr ${v.current ? 'cur' : ''}" data-mapping-version=${v.number}>
            <span class="k">${v.number}</span>
            <span class="t"><b>${tr('גרסה {n}', { n: v.number })}${v.current ? ` · ${tr('נוכחית')}` : ''}</b><span>${when(v.created_at)}${v.by ? ` · ${v.by}` : ''} · ${KIND_TEXT[v.kind]}${v.restored_from ? ` ${v.restored_from}` : ''}</span></span>
            ${v.current ? html`<span class="pill">${tr('פעילה')}</span>` : html`<sw-button size="sm" icon="history" data-mapping-restore=${v.number} @click=${() => (this.confirmRestore = v)}>${tr('חזרה לגרסה זו')}</sw-button>`}</div>`)}</div>`
        : html`<div class="msg">${tr('אין עדיין גרסאות. כל "החל" באשף יוצר גרסה.')}</div>`}
    </sw-card>`;
  }

  private renderSettings() {
    const d = this.data!;
    const row = <K extends keyof MappingSettings>(k: K) => html`<div class="set" data-mapping-setting=${k}>
      <span class="l">${SETTING_TEXT[k].label}</span><span class="h">${SETTING_TEXT[k].hint}</span>
      <sw-segmented label=${SETTING_TEXT[k].label} value=${String(d.settings[k])}
        @change=${(e: CustomEvent<SegmentedChange>) => { const v = (MAPPING_SETTING_CHOICES[k] as readonly MappingSettings[K][]).find((x) => String(x) === e.detail.value); if (v !== undefined) void this.setSetting(k, v); }}
        .options=${(MAPPING_SETTING_CHOICES[k] as readonly MappingSettings[K][]).map((v) => ({ value: String(v), label: (SETTING_TEXT[k].options as Record<string, string>)[v as string], attrs: { 'data-mapping-option': String(v) } }))}></sw-segmented></div>`;
    return html`<sw-card heading=${tr('איך המיפוי מתנהג')} data-mapping-settings>${row('floor_inherit')}${row('auto_insert')}${row('new_token')}${this.renderReach()}${this.renderAreaRule()}${this.renderAreaRuleDoors()}${this.renderReview()}${this.renderFilter()}</sw-card>`;
  }

  /** Round 14 (owner 02.11): what a building-scoped role binding reaches while the multi-building switch is on - an installation setting,
   * changed only by an administrator of roles (the server checks it again and audits it). */
  private renderReach() {
    const d = this.data!;
    const cur: BuildingReach = d.building_reach ?? 'map_and_mapping';
    const can = d.can_set_reach === true && !this.busy;
    return html`<div class="set" data-mapping-setting="building_reach">
      <span class="l">${tr('הרשאת בניין לפי')}</span>
      <span class="h">${cur === 'map_and_mapping' ? tr('מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו, וגם בהתקנים שהאזור שלהם ממופה לבניין.') : tr('מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו בלבד.')} ${tr('חל רק כשריבוי בניינים פעיל.')}${d.can_set_reach ? '' : ` ${tr('רק מנהל מערכת יכול לשנות.')}`}</span>
      <sw-segmented label=${tr('הרשאת בניין לפי')} value=${cur} ?disabled=${!can} @change=${(e: CustomEvent<SegmentedChange>) => { const v = e.detail.value as (typeof BUILDING_REACH_CHOICES)[number]; if (v !== cur) this.pendingReach = v; }}
        .options=${BUILDING_REACH_CHOICES.map((v) => ({ value: v, label: BUILDING_REACH_TEXT[v], attrs: { 'data-mapping-option': v } }))}></sw-segmented></div>`;
  }

  /** AREA-RULE-2830: a device that is marked on a floor a person may use, while its area belongs to a place that is denied to him. */
  private renderAreaRule() {
    const d = this.data!;
    const cur: AreaRule = d.area_rule ?? 'map';
    const can = d.can_set_reach === true && !this.busy;
    const text: Record<AreaRule, string> = { map: tr('הסימון במפה'), area: tr('האזור') };
    const label = tr('התקן שמסומן בקומה מותרת, והאזור שלו חסום');
    return html`<div class="set" data-mapping-setting="area_rule">
      <span class="l">${label}</span>
      <span class="h">${cur === 'map' ? tr('הסימון במפה קובע: מי שהקומה מותרת לו רואה את ההתקן ומפעיל אותו לפי ההרשאות.') : tr('האזור קובע: מי שהאזור חסום לו לא רואה את ההתקן, גם כשהוא מסומן בקומה שמותרת לו.')}${d.can_set_reach ? '' : ` ${tr('רק מנהל מערכת יכול לשנות.')}`}</span>
      <sw-segmented label=${label} .value=${live(cur)} ?disabled=${!can} @change=${(e: CustomEvent<SegmentedChange>) => void this.setAreaRule(e.detail.value as AreaRule)}
        .options=${AREA_RULES.map((v) => ({ value: v, label: text[v], attrs: { 'data-mapping-option': v } }))}></sw-segmented></div>`;
  }

  /** AREA-RULE-DOORS-2830: the same about opening a door; asked only while it changes anything (the mark decides, and the mapping counts). */
  private renderAreaRuleDoors() {
    const d = this.data!;
    if ((d.area_rule ?? 'map') !== 'map' || !d.area_rule_doors || !d.multi_building || d.building_reach === 'map') return nothing;
    const cur = d.area_rule_doors;
    const can = d.can_set_reach === true && !this.busy;
    const text: Record<AreaRule, string> = { area: tr('האזור'), map: tr('הסימון במפה') };
    const label = tr('פתיחת דלתות ומנעולים כאלה');
    return html`<div class="set" data-mapping-setting="area_rule_doors">
      <span class="l">${label}</span>
      <span class="h">${cur === 'area' ? tr('האזור קובע: דלתות ומנעולים שהאזור החסום סגר למשתמש נשארים סגורים לו.') : tr('הסימון במפה קובע: מי שהקומה מותרת לו פותח גם דלתות ומנעולים, לפי ההרשאות.')}</span>
      <sw-segmented label=${label} .value=${live(cur)} ?disabled=${!can} @change=${(e: CustomEvent<SegmentedChange>) => void this.setAreaRuleDoors(e.detail.value as AreaRule)}
        .options=${(['area', 'map'] as const).map((v) => ({ value: v, label: text[v], attrs: { 'data-mapping-option': v } }))}></sw-segmented></div>`;
  }

  private async setAreaRuleDoors(mode: AreaRule) {
    if (!this.data || this.busy || this.data.area_rule_doors === mode) return;
    const ok = await confirmDialog({
      heading: tr('לשנות מי פותח את הדלתות האלה?'),
      body: mode === 'map' ? tr('דלתות ומנעולים שהאזור החסום סגר ייפתחו למי שהקומה מותרת לו, לפי ההרשאות שלו.') : tr('דלתות ומנעולים שהאזור החסום סוגר ייסגרו שוב למשתמש, גם כשהם מסומנים בקומה שמותרת לו.'),
      confirmLabel: tr('שנה'), cancelLabel: tr('ביטול'),
    });
    if (!ok || !this.data) {
      this.requestUpdate();
      return;
    }
    this.busy = true;
    this.message = '';
    try {
      const r = await setAreaRuleDoors(mode);
      this.data = { ...this.data, area_rule_doors: r.mode };
      this.message = tr('ההגדרה נשמרה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** It decides who reaches a device, so it is confirmed, as the building permission above. */
  private async setAreaRule(mode: AreaRule) {
    if (!this.data || this.busy || (this.data.area_rule ?? 'map') === mode) return;
    const ok = await confirmDialog({
      heading: tr('לשנות מה קובע לגבי ההתקנים האלה?'),
      body: mode === 'map' ? tr('מי שהקומה מותרת לו יראה ויפעיל גם התקנים שהאזור שלהם חסום לו, אם הם מסומנים בקומה.') : tr('התקנים שהאזור שלהם חסום למשתמש ייצאו מההרשאה שלו, גם כשהם מסומנים בקומה שמותרת לו.'),
      confirmLabel: tr('שנה'), cancelLabel: tr('ביטול'),
    });
    if (!ok || !this.data) {
      this.requestUpdate();
      return;
    }
    this.busy = true;
    this.message = '';
    try {
      const r = await setAreaRule(mode);
      this.data = { ...this.data, area_rule: r.mode };
      this.message = tr('ההגדרה נשמרה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  /** MULTI-BUILDING-SAFETY-2500 (owner 22.11, Q63): whether turning the switch on needs the check - an installation setting, changed only by
   * an administrator of roles (the server checks it again and audits it). */
  private renderReview() {
    const d = this.data!;
    const cur: ReviewMode = d.review_mode ?? 'required';
    const can = d.can_set_review === true && !this.busy;
    const text: Record<ReviewMode, string> = { required: tr('חובה'), skip: tr('לדלג') };
    return html`<div class="set" data-mapping-setting="review">
      <span class="l">${tr('בדיקה לפני הפעלת ריבוי בניינים')}</span>
      <span class="h">${cur === 'required' ? tr('לפני ההפעלה מוצגת בדיקה של המיפוי ושל ההרשאות שישתנו, ורק אחריה אפשר להפעיל.') : tr('ההפעלה מיידית, בלי בדיקה. תוצאות הבדיקה נרשמות ביומן הפעולות.')}${d.can_set_review ? '' : ` ${tr('רק מנהל מערכת יכול לשנות.')}`}</span>
      <sw-segmented label=${tr('בדיקה לפני הפעלת ריבוי בניינים')} value=${cur} ?disabled=${!can} @change=${(e: CustomEvent<SegmentedChange>) => void this.setReviewMode(e.detail.value as ReviewMode)}
        .options=${REVIEW_MODES.map((v) => ({ value: v, label: text[v], attrs: { 'data-mapping-option': v } }))}></sw-segmented></div>`;
  }

  /** MULTI-BUILDING-NEXT-2500 (owner 22.11, Q69 "the filtering"): whether the lists (energy meters, schedules, shared rooms, the plan
   * editor's device search, the global search) offer a building filter while multi-building is on. Display only; the switch's own
   * permission (the server checks it again and audits it). */
  private renderFilter() {
    const d = this.data!;
    const cur: FilterMode = d.filter_mode ?? 'on';
    const can = (d.can_set_filter ?? d.can_toggle) === true && !this.busy;
    const text: Record<FilterMode, string> = { on: tr('מוצג'), off: tr('מוסתר') };
    return html`<div class="set" data-mapping-setting="filter">
      <span class="l">${tr('סינון לפי בניין ברשימות')}</span>
      <span class="h">${cur === 'on' ? tr('כשריבוי בניינים פועל, מוני החשמל, התזמונים, החדרים המשותפים, חיפוש ההתקנים בעורך התוכנית, החיפוש הכללי, ובממשק הביתי גם לוח ההודעות והחדרים המשותפים, מציעים בחירת בניין. רק תצוגה: זה לא משנה מי רואה מה.') : tr('הרשימות מוצגות לכל האתר, בלי בחירת בניין.')}</span>
      <sw-segmented label=${tr('סינון לפי בניין ברשימות')} value=${cur} ?disabled=${!can} @change=${(e: CustomEvent<SegmentedChange>) => void this.setFilter(e.detail.value as FilterMode)}
        .options=${FILTER_MODES.map((v) => ({ value: v, label: text[v], attrs: { 'data-mapping-option': v } }))}></sw-segmented></div>`;
  }

  private async setFilter(mode: FilterMode) {
    if (!this.data || this.busy || (this.data.filter_mode ?? 'on') === mode) return;
    this.busy = true;
    this.message = '';
    try {
      const r = await setFilterMode(mode);
      this.data = { ...this.data, filter_mode: r.mode };
      this.message = tr('הגדרת הסינון לפי בניין עודכנה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async setReviewMode(mode: ReviewMode) {
    if (!this.data || this.busy || (this.data.review_mode ?? 'required') === mode) return;
    this.busy = true;
    this.message = '';
    try {
      const r = await setReview(mode);
      this.data = { ...this.data, review_mode: r.mode };
      this.message = tr('ההגדרה של הבדיקה לפני ההפעלה עודכנה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private async setReach(mode: BuildingReach) {
    if (!this.data || this.busy || this.data.building_reach === mode) return;
    this.busy = true;
    this.message = '';
    try {
      const r = await setBuildingReach(mode);
      this.data = { ...this.data, building_reach: r.mode };
      this.message = tr('הרשאת הבניין עודכנה.');
    } catch (err) {
      this.error = describeError(err);
    } finally {
      this.busy = false;
    }
  }

  private renderRestoreDialog() {
    const v = this.confirmRestore;
    if (!v) return nothing;
    return html`<sw-dialog open heading=${tr('חזרה לגרסה {n}', { n: v.number })} subheading=${tr('המיפוי יחזור לשורות של הגרסה הזו')} @close=${() => (this.confirmRestore = null)}>
      <div class="msg">${tr('תיווצר גרסה חדשה עם התוכן של גרסה {n}. הגרסה הנוכחית נשמרת ואפשר לחזור אליה. בניינים וקומות שנוצרו לא יימחקו, ושום דבר לא משתנה במערכת הבית.', { n: v.number })}</div>
      <sw-button slot="footer" variant="ghost" @click=${() => (this.confirmRestore = null)}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" icon="history" data-mapping-restore-confirm ?disabled=${this.busy} @click=${() => void this.restore(v)}>${tr('חזרה לגרסה {n}', { n: v.number })}</sw-button>
    </sw-dialog>`;
  }

  // ---------------------------------------------------------------------------------------------------------------------- one building

  private renderSingle() {
    const d = this.data!;
    const b = d.buildings[0];
    return html`<sw-card heading=${b ? b.name : tr('בניין אחד')} subheading=${tr('באתר יש בניין אחד: כל קומה מקושרת לקומה במערכת הבית בנפרד')} data-mapping-single style="margin-block-start:16px">
      <div class="rows">${this.singleFloors.map((f) => html`<div class="row"><span class="g"><sw-icon name="floor" size=${16}></sw-icon></span>
          <span class="t"><b>${f.name}</b><span>${(d.links.floors.filter((r) => r.floor_id === f.id).length ? tr('מקושרת') : tr('לפי המפלס או השם'))}</span></span>
          <sw-button size="sm" icon="link" data-mapping-floor-link=${f.id} @click=${() => void this.openFloor(f)}>${tr('קישור למערכת הבית')}</sw-button></div>`)}</div>
      <div class="head" style="margin:14px 0 0"><p>${tr('יש לכם כמה בניינים באותה מערכת בית? האשף יזהה אותם לפי השמות וייצור אותם.')}</p>
        <sw-button variant="ghost" icon="play" data-mapping-open @click=${() => { this.forceFull = true; this.assistant = { start: 'mark', advanced: false }; }}>${tr('פתח את אשף המיפוי')}</sw-button></div>
    </sw-card>`;
  }

  private async openFloor(f: Floor) {
    this.xs = await loadXsData();
    this.floorDialog = f;
  }

  private renderFloorDialog() {
    const f = this.floorDialog;
    if (!f) return nothing;
    return html`<sw-floor-home-link .floor=${f} .floors=${this.singleFloors} .floorNames=${new Map(this.singleFloors.map((x) => [x.id, x.name]))} .tree=${this.xs?.tree ?? null} .links=${this.xs?.links ?? null}
      singleBuilding ?demo=${!isApi()} @close=${() => (this.floorDialog = null)}
      @saved=${(e: CustomEvent<{ links: HomeLinks }>) => { this.floorDialog = null; if (this.xs) this.xs = { ...this.xs, links: e.detail.links }; void this.load(); }}></sw-floor-home-link>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-mapping': SystemMapping;
  }
}
