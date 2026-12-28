import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-toggle';
import { toggled } from '../components/sw-toggle';
import type { SegmentedChange } from '../components/sw-segmented';
import { SharedEdit, type EditFields } from '../components/shared-edit';
import { shiftArea, type EndBy, type ShiftAreaSettings, type WhoMay } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { refreshShiftAccess } from './area-store';
import { failText, isConflict } from './area-text';
import { hasNews, newsView } from './edit-conflict';
import { shiftFormCss } from './form-css';
import { navigate } from '../router';
import './need-stepper';

const WHO: readonly { id: keyof WhoMay; name: string; hint: string }[] = [
  { id: 'on_shift', name: tr('מי שבמשמרת עכשיו'), hint: tr('כל העובדים של המשמרת הפעילה') }, { id: 'manager', name: tr('מנהל הצוות'), hint: tr('גם מחוץ למשמרת') },
  { id: 'backup', name: tr('הגיבוי'), hint: tr('מי שהתראה עוברת אליו') }, { id: 'members', name: tr('שאר העובדים בצוות'), hint: tr('גם כשהם לא במשמרת') },
];

/** What is written on this page, one thing to a person each. */
interface Form { enabled: boolean; tell_changes: boolean; tell_nobody: boolean | undefined; remind_workers: boolean | undefined; max_open: number | undefined; end_by: EndBy | undefined; record: WhoMay; close: WhoMay; warn: boolean; hours: number }
const FIELDS: EditFields<Form, keyof Form> = { enabled: { of: ['enabled'] }, tell_changes: { of: ['tell_changes'] }, tell_nobody: { of: ['tell_nobody'] }, remind_workers: { of: ['remind_workers'] }, max_open: { of: ['max_open'] }, end_by: { of: ['end_by'] }, record: { of: ['record'] }, close: { of: ['close'] }, warn: { of: ['warn'] }, hours: { of: ['hours'] } };
const LABELS: Readonly<Record<keyof Form, string>> = { enabled: tr('צוותים, לוח ואירועים'), tell_changes: tr('הודעה לעובד כשהשיבוץ שלו משתנה'), tell_nobody: tr('הודעה למנהל הצוות כשאין מי שיבצע משימה'), remind_workers: tr('תזכורת גם לעובדים בלי הרשאת תחזוקה'), max_open: tr('בקשות החלפה פתוחות לעובד'), end_by: tr('מי יכול לסיים משמרת'), record: tr('מי רושם אירועים'), close: tr('מי סוגר אירועים'), warn: tr('אזהרה כשאין מספיק מנוחה'), hours: tr('שעות מנוחה לפחות') };
const formOf = (d: ShiftAreaSettings): Form => ({ enabled: d.enabled, tell_changes: d.tell_changes, tell_nobody: d.tasks?.tell_nobody, remind_workers: d.tasks?.remind_workers, max_open: d.swaps?.max_open, end_by: d.end_by, record: d.events.record, close: d.events.close, warn: d.rest.warn, hours: d.rest.hours });
function say(k: keyof Form, f: Form): string {
  if (k === 'record' || k === 'close') return WHO.filter((w) => f[k][w.id]).map((w) => w.name).join(', ');
  if (k === 'end_by') return f.end_by === 'manager' ? tr('רק מנהל הצוות') : tr('כל מי שבמשמרת');
  return k === 'hours' || k === 'max_open' ? String(f[k]) : f[k] ? tr('פועל') : tr('כבוי');
}

/**
 * SHIFT-SCREENS-2820: the settings of the teams, on the page of the shift's settings: the area's switch, who writes events and who closes
 * them, the rest between shifts (a warning, with its hours), and how an alert goes through a shift. Side by side from 1200 px, below that
 * one card at a time. Somebody else saved meanwhile: the page reads again, what was changed here stands on it,
 * and what both changed waits for a choice (LOST-EDITS-2820).
 */
@customElement('shift-area-settings')
export class ShiftAreaSettingsCards extends LitElement {
  @state() private data: ShiftAreaSettings | null = null;
  private edit: SharedEdit<Form, keyof Form> | null = null;
  @state() private pane: 'team' | 'events' | 'alerts' = 'team';
  @state() private message = '';
  @state() private failed = false;
  @state() private busy = false;

  static styles = [shiftFormCss, css`
    .panes { display: none; margin-block-end: var(--sw-s-3); }
    [hidden] { display: none !important; }
    sw-edit-conflict { margin-block-end: var(--sw-s-3); }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    .card { max-inline-size: none; }
    [data-card='summary'] { grid-column: 1 / -1; padding-block: var(--sw-s-1); }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='team'] [data-card='alerts'], .cards[data-pane='events'] [data-card='alerts'], .cards[data-pane='alerts'] [data-card='team'], .cards[data-pane='team'] [data-of='events'], .cards[data-pane='events'] [data-of='team'] { display: none; }
      .cards[data-pane='events'] h2 { border-block-start: 0; }
    }
    h2 { margin: 0; padding-block: var(--sw-s-2); font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); border-block-start: thin solid var(--sw-border); }
    .may { display: grid; grid-template-columns: minmax(0, 1fr) 4.5rem 4.5rem; align-items: center; }
    .may > * { padding-block: var(--sw-s-1); }
    .may > .h { font-size: var(--sw-fs-xs); color: var(--sw-text-2); text-align: center; padding: 0; }
    .may > .c { display: grid; place-items: center; }
    .tx span { color: var(--sw-text-2); }
    .effect { margin: 0; padding-block: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .effect b { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .srow > a { color: var(--sw-accent-text); font-size: var(--sw-fs-sm); padding: var(--sw-s-2); }
    .off { opacity: 0.55; }
    .bar { display: flex; align-items: center; justify-content: flex-end; gap: var(--sw-s-3); padding-block-start: var(--sw-s-3); }
    .bar span { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-2); text-align: end; }
    .bar [data-bad] { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) { .wrap { flex-wrap: wrap; } .wrap .tx { flex-basis: 100%; } }
  `];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }
  private async load(keep = false) {
    try {
      const d = await shiftArea.settings();
      this.data = d;
      if (keep && this.edit) this.edit.moved(formOf(d));
      else this.edit = new SharedEdit(FIELDS, formOf(d));
    } catch (e) {
      this.message = failText(e);
      this.failed = true;
    }
  }
  /** The settings as they are written here. */
  private get draft(): ShiftAreaSettings | null {
    const { data: d, edit } = this;
    if (!d || !edit) return null;
    const { enabled, tell_changes, tell_nobody, remind_workers, max_open, end_by, record, close, warn, hours } = edit.draft;
    return { ...d, enabled, tell_changes, ...(tell_nobody === undefined ? {} : { tasks: { tell_nobody, remind_workers } }), ...(max_open === undefined ? {} : { swaps: { max_open } }), ...(end_by ? { end_by } : {}), events: { record, close }, rest: { ...d.rest, warn, hours } };
  }
  private set(next: Partial<ShiftAreaSettings>) {
    if (this.draft) this.edit?.set(formOf({ ...this.draft, ...next }));
    this.requestUpdate();
    this.message = '';
    this.failed = false;
  }
  private async save() {
    const { draft: d, edit } = this;
    if (!d || !edit?.ready || this.busy) return;
    const is = (...k: (keyof Form)[]) => k.some((x) => edit.changed.includes(x));
    const sent = edit.draft;
    this.busy = true;
    try {
      this.data = await shiftArea.saveSettings({ revision: d.revision, ...(is('enabled') ? { enabled: d.enabled } : {}), ...(is('tell_changes') ? { tell_changes: d.tell_changes } : {}), ...(is('tell_nobody', 'remind_workers') && d.tasks ? { tasks: { ...(is('tell_nobody') ? { tell_nobody: d.tasks.tell_nobody } : {}), ...(is('remind_workers') ? { remind_workers: d.tasks.remind_workers } : {}) } } : {}), ...(is('max_open') && d.swaps ? { swaps: d.swaps } : {}), ...(is('end_by') && d.end_by ? { end_by: d.end_by } : {}),
        ...(is('record', 'close') ? { events: d.events } : {}), ...(is('warn', 'hours') ? { rest: d.rest } : {}) }); // only what was changed here
      edit.saved(sent, formOf(this.data));
      this.message = tr('נשמר');
      this.failed = false;
      void refreshShiftAccess();
    } catch (e) {
      this.message = failText(e);
      this.failed = true;
      if (!isConflict(e)) return;
      await this.load(true);
      if (!this.edit?.both.length) return;
      this.message = ''; // the choice says it, and what to do
      this.failed = false;
    } finally {
      this.busy = false;
    }
  }
  private box(d: ShiftAreaSettings, w: (typeof WHO)[number], act: 'record' | 'close') {
    const may = d.events[act];
    const last = may[w.id] && WHO.filter((x) => may[x.id]).length === 1; // somebody must always be able to
    return html`<span class="c"><sw-checkbox label=${`${w.name}, ${act === 'record' ? tr('רישום') : tr('סגירה')}`} labelHidden .checked=${may[w.id]} ?disabled=${last} data-may=${`${w.id}.${act}`}
      @change=${() => this.set({ events: { ...d.events, [act]: { ...may, [w.id]: !may[w.id] } } })}></sw-checkbox></span>`;
  }

  render() {
    const d = this.draft;
    if (!d) return this.failed ? html`<sw-state-panel state="error" heading=${tr('ההגדרות לא נטענו')} hint=${this.message} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.failed = false; void this.load(); }}></sw-state-panel>` : html`<sw-state-panel state="loading"></sw-state-panel>`;
    const edit = this.edit;
    const dirty = !!edit?.changed.length || !!edit?.both.length;
    const toggle = (id: string, label: string, on: boolean, set: (v: boolean) => void) => html`<sw-toggle .checked=${on} label=${label} labelHidden data-setting=${id} @change=${(e: Event) => set(toggled(e))}></sw-toggle>`;
    const n = d.short_rest_next_14_days;
    const news = hasNews(edit);
    const alone = news && matchMedia('(max-width: 74.9375em), (max-height: 68em)').matches; // below the width of the two cards, or on a screen that the cards alone fill, there is no room for both
    const same = d.rest.hours === this.data?.rest.hours && d.rest.warn === this.data.rest.warn;
    return html`<div class="panes" ?hidden=${alone}><sw-segmented block label=${tr('צוותים, אירועים והתראות')} value=${this.pane} data-area-panes .options=${[{ value: 'team', label: tr('צוותים') }, { value: 'events', label: tr('אירועים') }, { value: 'alerts', label: tr('מנוחה והתראות') }]}
        @change=${(e: CustomEvent<SegmentedChange>) => { this.pane = e.detail.value as 'team' | 'events' | 'alerts'; }}></sw-segmented></div>
      ${edit && news ? newsView(edit, { labels: LABELS, say, busy: this.busy, alone, changed: () => this.requestUpdate() }) : nothing}
      <div class="cards" data-pane=${this.pane} ?hidden=${alone} data-shift-area-settings>
      <section class="card" data-card="team">
        <div class="srow" data-of="team"><div class="tx"><b>${tr('צוותים, לוח ואירועים')}</b><span>${tr('כבוי: נשארים רק הסיכום והמסירה')}</span></div>${toggle('area', tr('צוותים, לוח ואירועים'), d.enabled, (enabled) => this.set({ enabled }))}</div>
        <div class="srow" data-of="team"><div class="tx"><b>${tr('הודעה לעובד כשהשיבוץ שלו משתנה')}</b></div>${toggle('tell', tr('הודעה לעובד כשהשיבוץ שלו משתנה'), d.tell_changes, (tell_changes) => this.set({ tell_changes }))}</div>
        ${d.tasks ? html`<div class="srow" data-of="team"><div class="tx"><b>${tr('הודעה למנהל הצוות כשאין מי שיבצע משימה')}</b><span>${tr('משימת תחזוקה בשעה שאין בה איש במשמרת')}</span></div>${toggle('tell_nobody', tr('הודעה למנהל הצוות כשאין מי שיבצע משימה'), d.tasks.tell_nobody, (tell_nobody) => this.set({ tasks: { ...d.tasks, tell_nobody } }))}</div>` : nothing}
        ${d.tasks?.remind_workers === undefined ? nothing : html`<div class="srow" data-of="team"><div class="tx"><b>${tr('תזכורת גם לעובדים בלי הרשאת תחזוקה')}</b><span>${tr('עובד במשמרת יקבל הודעה על משימה של הצוות שלו. ההודעה לא פותחת לו גישה לתחזוקה. פועל רק כשתזכורות התחזוקה דלוקות.')}</span></div>${toggle('remind_workers', tr('תזכורת גם לעובדים בלי הרשאת תחזוקה'), d.tasks.remind_workers, (remind_workers) => this.set({ tasks: { ...d.tasks!, remind_workers } }))}</div>`}
        <h2 data-of="events">${tr('מי רושם וסוגר אירועים')}</h2>
        <div class="may" data-of="events"><span class="h"></span><span class="h">${tr('רישום')}</span><span class="h">${tr('סגירה')}</span>
          ${WHO.map((w) => html`<div class="tx"><b>${w.name}</b><span>${w.hint}</span></div>${this.box(d, w, 'record')}${this.box(d, w, 'close')}`)}</div>
        ${d.end_by ? html`<div class="srow wrap" data-of="events"><div class="tx"><b>${tr('מי יכול לסיים משמרת')}</b><span>${tr('מנהל הצוות יכול תמיד')}</span></div><sw-segmented size="sm" label=${tr('מי יכול לסיים משמרת')} value=${d.end_by} data-setting="end_by" .options=${[{ value: 'on_shift', label: tr('כל מי שבמשמרת') }, { value: 'manager', label: tr('רק מנהל הצוות') }]}
          @change=${(e: CustomEvent<SegmentedChange>) => this.set({ end_by: e.detail.value as EndBy })}></sw-segmented></div>` : nothing}
        ${d.swaps ? html`<div class="srow" data-of="team"><div class="tx"><b>${tr('בקשות החלפה פתוחות לעובד')}</b></div>
          <need-stepper .value=${d.swaps.max_open} .min=${d.ranges.swaps_open?.[0] ?? 1} .max=${d.ranges.swaps_open?.[1] ?? 100} label=${tr('בקשות החלפה פתוחות לעובד')} data-setting="swaps_open" @value=${(e: CustomEvent<number>) => this.set({ swaps: { max_open: e.detail } })}></need-stepper></div>` : nothing}</section>
      <section class="card" data-card="alerts">
        <div class="srow"><div class="tx"><b>${tr('אזהרה כשאין מספיק מנוחה')}</b><span>${tr('המשבץ רואה אזהרה ויכול לשמור בכל זאת')}</span></div>${toggle('rest', tr('אזהרה כשאין מספיק מנוחה'), d.rest.warn, (warn) => this.set({ rest: { ...d.rest, warn } }))}</div>
        <div class="srow ${d.rest.warn ? '' : 'off'}"><div class="tx"><b>${tr('שעות מנוחה לפחות')}</b><span>${tr('מסוף משמרת אחת עד תחילת הבאה')}</span></div>
          <need-stepper .value=${d.rest.hours} .min=${d.ranges.rest_hours[0]} .max=${d.ranges.rest_hours[1]} label=${tr('שעות מנוחה')} ?disabled=${!d.rest.warn} data-setting="rest_hours" @value=${(e: CustomEvent<number>) => this.set({ rest: { ...d.rest, hours: e.detail } })}></need-stepper></div>
        ${same ? html`<p class="effect">${!d.rest.warn ? tr('הבדיקה כבויה. אפשר לשבץ משמרת אחרי משמרת בלי אזהרה.') : n ? html`<b>${n === 1 ? tr('שיבוץ אחד עם אזהרה בשבועיים הקרובים.') : tr('{n} שיבוצים עם אזהרה בשבועיים הקרובים.', { n })}</b>` : tr('בשבועיים הקרובים אין שיבוץ שמקבל אזהרה.')}</p>` : nothing}
        <h2>${tr('התראה לכל המשמרת')}</h2>
        <div class="srow" data-setting="steps"><div class="tx"><b>${tr('שלבי ההתראה')}</b><span>${tr('אילו התראות, למי, ואחרי כמה דקות')}</span></div><a href="#/system/notifications?section=esc">${tr('הסלמה')}</a></div>
        <div class="srow wrap"><div class="tx"><b>${tr('מי שמקבל היום ולא במשמרת')}</b><span>${tr('רואה את ההתראה באפליקציה, בלי צלצול')}</span></div></div>
        <div class="srow" data-setting="ring_everyone"><div class="tx"><b>${tr('מצלצלות לכולם, גם למי שלא במשמרת')}: ${d.alerts.ring_everyone.length}</b><span>${tr('מסמנים ליד ההתראה או ליד החוק')}</span></div>
          <a href="#/system/notifications">${tr('התראות')}</a><a href="#/investigate/rules">${tr('חוקים')}</a></div></section>
      <section class="card" data-card="summary"><div class="srow"><div class="tx"><b>${tr('סיכום ומסירת משמרת')}</b><span>${tr('אורך המשמרת בסיכום, שליחה אוטומטית וכמה זמן נשמרת ההיסטוריה')}</span></div>
        <sw-button size="sm" description=${tr('סיכום ומסירת משמרת')} data-open-summary @click=${() => navigate('/system/shift', { pane: 'summary' })}>${tr('פתיחה')}</sw-button></div></section></div>
      <div class="bar"><span role="status" ?data-bad=${this.failed}>${this.message || (dirty ? tr('יש שינויים שלא נשמרו') : '')}</span><sw-button variant="primary" ?disabled=${!edit?.ready || this.busy} data-area-save @click=${() => void this.save()}>${tr('שמירה')}</sw-button></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-area-settings': ShiftAreaSettingsCards;
  }
}
