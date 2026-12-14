import { LitElement, html, css, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './sw-button';
import './sw-card';
import './sw-field';
import './sw-icon';
import './sw-state-panel';
import './sw-toggle';
import { ApiError, describeError } from '../api/client';
import {
  saveSelfHeal, selfHealHistory, selfHealState,
  type SelfHealChanges, type SelfHealEvent, type SelfHealState, type SelfHealValues,
} from '../api/self-heal';
import { confirmDialog } from './confirm-dialog';
import {
  confirmLines, draftChanges, eventView, holdText, numError, quietError, recorderNotes, stateTone, statusText, summaryText, type Tone,
} from './self-heal-logic';
import { toggled } from './toggle-value';
import { tr } from '../i18n/msg/components';
import { uiLocale } from '../i18n/locale';
import { dateInputLang } from '../api/day-format';
import { hostBlockStyles } from '../styles/fragments';
import { settingsStyles } from '../styles/settings';

type NumKey = 'offline_min' | 'verify_min' | 'attempts_per_day' | 'site_per_hour';
const NUMS: { key: NumKey; label: () => string; unit: () => string }[] = [
  { key: 'offline_min', label: () => tr('ניתוק לפני אתחול'), unit: () => tr('דק׳') },
  { key: 'verify_min', label: () => tr('המתנה לבדיקה אחרי אתחול'), unit: () => tr('דק׳') },
  { key: 'attempts_per_day', label: () => tr('אתחולים למצלמה ב־24 שעות'), unit: () => '' },
  { key: 'site_per_hour', label: () => tr('אתחולים באתר בשעה'), unit: () => '' },
];
const PAGE = 10;

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(uiLocale(), { dateStyle: 'short', timeStyle: 'short' });
}

/**
 * SELF-HEAL-2660 (ideas page 12.12, idea 3): "מצלמה שנפלה חוזרת לבד" (Settings › system › health, after the camera picture check).
 * OFF by default - it writes to devices. The switch turns it on only after a confirmation that says what it will do and within which
 * limits; off is immediate (a safety action, no question). The installer's limits (minutes offline before a restart, the wait before
 * checking, restarts per camera per 24 h, restarts per site per hour), quiet hours, the department of the service ticket and the cameras
 * left out are a draft saved together. Under them: what is happening now, the recorders the system cannot act on (a vendor without a
 * camera restart, the writes switch off) and "מה המערכת ניסתה לבד" - the history, newest first, ten at a time ("עוד" adds the next ten
 * to the page; no inner scrolling). Read-only without the edit permissions; nothing at all for a user who may not read it (403).
 */
@customElement('self-heal-panel')
export class SelfHealPanel extends LitElement {
  @state() private st: SelfHealState | null = null;
  @state() private noAccess = false;
  @state() private loadError = '';
  @state() private draft: Partial<SelfHealValues> = {};
  @state() private busy = false;
  @state() private msg: { tone: Tone; text: string } | null = null;
  @state() private excOpen = false;
  @state() private events: SelfHealEvent[] = [];
  @state() private nextBefore: string | null = null;
  @state() private histState: 'loading' | 'ready' | 'error' = 'loading';
  @state() private histError = '';
  @state() private moreBusy = false;

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }

  private async load() {
    try {
      this.st = await selfHealState();
      this.loadError = '';
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) this.noAccess = true;
      else this.loadError = describeError(err);
      return;
    }
    void this.loadHistory();
  }

  private async loadHistory() {
    this.histState = 'loading';
    try {
      const h = await selfHealHistory({ limit: PAGE });
      this.events = h.items;
      this.nextBefore = h.next_before;
      this.histState = 'ready';
    } catch (err) {
      this.histError = describeError(err);
      this.histState = 'error';
    }
  }

  private async more() {
    if (!this.nextBefore || this.moreBusy) return;
    this.moreBusy = true;
    try {
      const h = await selfHealHistory({ limit: PAGE, before: this.nextBefore });
      const seen = new Set(this.events.map((e) => e.id));
      this.events = [...this.events, ...h.items.filter((e) => !seen.has(e.id))];
      this.nextBefore = h.next_before;
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
    } finally {
      this.moreBusy = false;
    }
  }

  private set<K extends keyof SelfHealValues>(key: K, value: SelfHealValues[K]) {
    this.draft = { ...this.draft, [key]: value };
    this.msg = null;
  }

  private get values(): SelfHealValues | null {
    return this.st ? { ...this.st.values, ...this.draft } : null;
  }

  private get dirty() {
    return Object.keys(this.draft).length > 0;
  }

  private get invalid(): boolean {
    const st = this.st;
    const v = this.values;
    if (!st || !v) return true;
    return NUMS.some((n) => numError(v[n.key], st.ranges[n.key]) !== '') || quietError(v.quiet_enabled, v.quiet_start, v.quiet_end) !== '';
  }

  private async send(changes: SelfHealChanges, okText: string) {
    this.busy = true;
    this.msg = null;
    try {
      this.st = await saveSelfHeal(changes);
      this.msg = { tone: 'ok', text: okText };
      return true;
    } catch (err) {
      this.msg = { tone: 'err', text: describeError(err) };
      return false;
    } finally {
      this.busy = false;
    }
  }

  private async onSwitch(e: Event) {
    const want = toggled(e);
    const st = this.st;
    if (!st || this.busy || want === st.values.enabled) return;
    if (!want) {
      await this.send({ enabled: false }, tr('האתחול האוטומטי כובה · המערכת לא תשלח עוד פקודות'));
      void this.loadHistory();
      return;
    }
    if (this.invalid) {
      this.msg = { tone: 'err', text: tr('יש לתקן את הערכים המסומנים לפני ההפעלה') };
      return;
    }
    const v = this.values!;
    const ok = await confirmDialog({
      heading: tr('להפעיל אתחול אוטומטי של מצלמות?'),
      body: html`<ul>${confirmLines(v, st.tickets.module_on, st.offline_now, st.limits.mass_handover_min).map((l) => html`<li>${l}</li>`)}</ul>`,
      confirmLabel: tr('הפעל'),
      focusCancel: true,
    });
    if (!ok || !this.st) return;
    if (await this.send({ ...draftChanges(this.draft, this.st.values.excluded), enabled: true, confirm: true }, tr('האתחול האוטומטי פעיל'))) this.draft = {};
  }

  private async save() {
    if (!this.dirty || this.invalid || this.busy) return;
    if (!this.st) return;
    if (await this.send(draftChanges(this.draft, this.st.values.excluded), tr('נשמר'))) this.draft = {};
  }

  private renderNums(v: SelfHealValues, st: SelfHealState, ro: boolean) {
    return html`<div class="nums" data-self-heal-numbers>
      ${NUMS.map((n) => {
        const rg = st.ranges[n.key];
        const err = numError(v[n.key], rg);
        return html`<sw-field label=${n.label()} unit=${n.unit()} hint=${err ? '' : tr('{min} עד {max}', { min: rg.min, max: rg.max })}>
          <input type="number" inputmode="numeric" step="1" min=${rg.min} max=${rg.max} data-self-heal-field=${n.key} ?disabled=${ro}
            aria-invalid=${err ? 'true' : 'false'} .value=${String(v[n.key])}
            @input=${(e: Event) => { const x = (e.target as HTMLInputElement).valueAsNumber; this.set(n.key, Number.isFinite(x) ? x : Number.NaN); }} />
          ${err ? html`<div class="field-error" data-self-heal-error=${n.key}>${err}</div>` : nothing}
        </sw-field>`;
      })}
    </div>`;
  }

  private renderQuiet(v: SelfHealValues, ro: boolean) {
    const err = quietError(v.quiet_enabled, v.quiet_start, v.quiet_end);
    return html`<div class="row" data-self-heal-quiet=${v.quiet_enabled ? 'on' : 'off'}>
      <div class="lbl">${tr('שעות שקטות')}<span class="muted">${tr('בשעות האלה לא מאתחלים; מצלמה שעדיין מנותקת תאותחל כשיסתיימו')}</span></div>
      <div class="end">
        ${v.quiet_enabled
          ? html`<sw-field label=${tr('מ־')} inline><input type="time" lang=${dateInputLang()} class="ltr" data-self-heal-quiet-start ?disabled=${ro} .value=${v.quiet_start}
                @change=${(e: Event) => this.set('quiet_start', (e.target as HTMLInputElement).value)} /></sw-field>
              <sw-field label=${tr('עד')} inline><input type="time" lang=${dateInputLang()} class="ltr" data-self-heal-quiet-end ?disabled=${ro} .value=${v.quiet_end}
                @change=${(e: Event) => this.set('quiet_end', (e.target as HTMLInputElement).value)} /></sw-field>`
          : nothing}
        <sw-toggle size="sm" label=${tr('שעות שקטות')} .labelHidden=${true} data-self-heal-quiet-toggle .checked=${v.quiet_enabled} ?disabled=${ro}
          @change=${(e: Event) => this.set('quiet_enabled', toggled(e))}></sw-toggle>
      </div>
      ${err ? html`<div class="field-error wide" data-self-heal-error="quiet">${err}</div>` : nothing}
    </div>`;
  }

  private renderTicket(v: SelfHealValues, st: SelfHealState, ro: boolean) {
    const t = st.tickets;
    if (!t.module_on) {
      return html`<div class="row" data-self-heal-ticket="off"><div class="lbl">${tr('קריאת שירות כשהאתחול לא עזר')}<span class="muted">${tr('מודול הקריאות כבוי · תישלח התראה בלבד')}</span></div></div>`;
    }
    const known = t.departments.some((d) => d.id === v.ticket_department_id);
    const missing = !v.ticket_department_id;
    return html`<div class="row" data-self-heal-ticket=${missing ? 'none' : 'set'}>
      <div class="lbl">${tr('קריאת שירות כשהאתחול לא עזר')}<span class="muted">${missing
        ? tr('לא נבחרה מחלקה · תישלח התראה בלבד, בלי קריאה')
        : tr('קריאה אחת למצלמה; אם כבר פתוחה קריאה על המצלמה, נוסף אליה עדכון')}</span></div>
      <div class="ctl">
        ${ro && !t.departments.length
          ? html`<span class="hint" data-self-heal-department-ro>${missing ? tr('ללא') : t.department_ok === false ? tr('המחלקה שנבחרה לא פעילה') : tr('נבחרה מחלקה')}</span>`
          : html`<sw-field label=${tr('מחלקה')}><select data-self-heal-department ?disabled=${ro}
              @change=${(e: Event) => { const x = (e.target as HTMLSelectElement).value; this.set('ticket_department_id', x || null); }}>
              <option value="" ?selected=${missing}>${tr('ללא קריאה')}</option>
              ${t.departments.map((d) => html`<option value=${d.id} ?selected=${d.id === v.ticket_department_id}>${d.name}</option>`)}
              ${!missing && !known ? html`<option value=${v.ticket_department_id ?? ''} selected>${tr('מחלקה שאינה פעילה')}</option>` : nothing}
            </select></sw-field>`}
      </div>
    </div>`;
  }

  private renderExcluded(v: SelfHealValues, st: SelfHealState, ro: boolean) {
    if (!st.cameras.length) return nothing;
    const excluded = v.excluded;
    return html`<details class="exc" data-self-heal-excluded ?open=${this.excOpen} @toggle=${(e: Event) => (this.excOpen = (e.target as HTMLDetailsElement).open)}>
      <summary><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${tr('מצלמות שלא יאותחלו אוטומטית')}${excluded.length ? html` <span class="n">(${excluded.length})</span>` : nothing}</summary>
      ${this.excOpen
        ? html`<div class="chips">${st.cameras.map((c) => {
            const on = excluded.includes(c.id);
            return html`<button type="button" class="chip" aria-pressed=${on ? 'true' : 'false'} ?disabled=${ro || !c.supported} data-self-heal-exclude=${c.id}
              title=${c.supported ? nothing : holdText('not_supported')}
              @click=${() => this.set('excluded', on ? excluded.filter((x) => x !== c.id) : [...excluded, c.id])}>${c.name}</button>`;
          })}</div>`
        : nothing}
    </details>`;
  }

  private renderNow(st: SelfHealState) {
    const active = st.cameras.filter((c) => c.state !== 'none');
    if (!active.length) return nothing;
    return html`<ul class="now" data-self-heal-now>
      ${active.map((c) => html`<li class=${`chip-st ${stateTone(c.state, c.hold_reason)}`} data-self-heal-cam=${c.id} data-state=${c.state}>
        <i class="dot" aria-hidden="true"></i><span class="nm">${c.name}</span>
        <span>${c.state === 'escalated' ? tr('הועבר לטיפול') : c.state === 'rebooting' ? tr('נשלח אתחול') : c.hold_reason ? holdText(c.hold_reason) : tr('מנותקת')}</span>
      </li>`)}
    </ul>`;
  }

  private renderHistory() {
    const head = html`<div class="grouplabel" id="self-heal-history">${tr('מה המערכת ניסתה לבד')}</div>`;
    if (this.histState === 'loading') return html`${head}<sw-state-panel compact bare state="loading" heading=${tr('קורא את ההיסטוריה…')} data-self-heal-history="loading"></sw-state-panel>`;
    if (this.histState === 'error') {
      return html`${head}<sw-state-panel compact bare state="error" heading=${tr('ההיסטוריה לא נקראה')} hint=${this.histError}
        .actionLabel=${tr('נסה שוב')} @action=${() => void this.loadHistory()} data-self-heal-history="error"></sw-state-panel>`;
    }
    if (!this.events.length) {
      return html`${head}<sw-state-panel icon="refresh" compact bare state="empty" heading=${tr('המערכת עוד לא ניסתה דבר לבד')}
        hint=${tr('כאן יופיעו האתחולים האוטומטיים, ההמתנות והקריאות שנפתחו')} data-self-heal-history="empty"></sw-state-panel>`;
    }
    return html`${head}<ol class="hist" aria-labelledby="self-heal-history" data-self-heal-history="ready">
        ${this.events.map((ev) => {
          const v = eventView(ev);
          return html`<li class=${`ev ${v.tone}`} data-self-heal-event=${ev.kind}>
            <i class="dot" aria-hidden="true"></i>
            <time datetime=${ev.at}>${when(ev.at)}</time>
            <span class="nm">${ev.camera_name ?? ev.camera_id}</span>
            <span class="what">${v.title}${v.detail ? html`<span class="det"> · ${v.detail}</span>` : nothing}</span>
          </li>`;
        })}
      </ol>
      ${this.nextBefore
        ? html`<sw-button size="sm" variant="ghost" data-self-heal-more ?disabled=${this.moreBusy} @click=${() => void this.more()}>${this.moreBusy ? tr('טוען…') : tr('עוד')}</sw-button>`
        : nothing}`;
  }

  render() {
    if (this.noAccess) return nothing;
    const heading = tr('מצלמה שנפלה חוזרת לבד');
    const st = this.st;
    if (!st) {
      return this.loadError
        ? html`<sw-card heading=${heading}><sw-state-panel compact state="error" heading=${tr('ההגדרה לא נקראה')} hint=${this.loadError} .actionLabel=${tr('נסה שוב')}
            @action=${() => { this.loadError = ''; void this.load(); }} data-self-heal-error></sw-state-panel></sw-card>`
        : html`<sw-card heading=${heading}><sw-state-panel compact state="loading" heading=${tr('קורא…')} data-self-heal-loading></sw-state-panel></sw-card>`;
    }
    const v = this.values!;
    const ro = !st.can_edit || this.busy;
    const summary = summaryText(st.summary);
    const notes = recorderNotes(st);
    return html`<sw-card heading=${heading} data-self-heal data-enabled=${st.values.enabled ? 'true' : 'false'}>
      <div class="row main">
        <div class="lbl">${tr('אתחול אוטומטי של מצלמה מנותקת')}
          <span class="muted" data-self-heal-status>${statusText(st, when)}</span>
          ${st.can_edit ? nothing : html`<span class="muted" data-self-heal-readonly>${tr('צפייה בלבד · שינוי דורש מנהל מערכת עם הרשאת אתחול מצלמות')}</span>`}
        </div>
        <sw-toggle controlled label=${tr('אתחול אוטומטי של מצלמה מנותקת')} .labelHidden=${true} data-self-heal-toggle .checked=${st.values.enabled}
          ?disabled=${!st.can_edit || this.busy} @change=${(e: Event) => void this.onSwitch(e)}></sw-toggle>
      </div>
      ${notes.length ? html`<ul class="notes" data-self-heal-recorders>${notes.map((n) => html`<li data-self-heal-recorder=${n.id}><sw-icon name="warning" size=${13}></sw-icon>${n.text}</li>`)}</ul>` : nothing}
      ${summary ? html`<p class="hint sum" data-self-heal-summary>${summary}</p>` : nothing}
      ${this.renderNow(st)}
      <div class="grouplabel">${tr('מגבלות')}</div>
      ${this.renderNums(v, st, ro)}
      ${this.renderQuiet(v, ro)}
      ${this.renderTicket(v, st, ro)}
      ${this.renderExcluded(v, st, ro)}
      ${st.can_edit || this.msg
        ? html`<div class="foot">
            ${st.can_edit ? html`<sw-button size="sm" variant="primary" data-self-heal-save ?disabled=${this.busy || !this.dirty || this.invalid} @click=${() => void this.save()}>${tr('שמור')}</sw-button>` : nothing}
            ${this.dirty && st.can_edit ? html`<span class="hint" data-self-heal-dirty>${tr('יש שינויים שלא נשמרו')}</span>` : nothing}
            ${this.msg ? html`<span class=${`msg ${this.msg.tone === 'muted' ? 'warn' : this.msg.tone}`} role=${this.msg.tone === 'err' ? 'alert' : 'status'} data-self-heal-msg=${this.msg.tone}>${this.msg.text}</span>` : nothing}
          </div>`
        : nothing}
      ${this.renderHistory()}
    </sw-card>`;
  }

  static styles = [
    settingsStyles,
    css`
      ${hostBlockStyles}
      .row.main {
        margin-block-end: var(--sw-s-2);
      }
      .row .ctl {
        inline-size: min(100%, 16rem);
      }
      .row .field-error.wide {
        flex-basis: 100%;
      }
      .row {
        flex-wrap: wrap;
      }
      .nums {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
        gap: var(--sw-s-2) var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
      }
      .nums input,
      .ctl select {
        inline-size: 100%;
        box-sizing: border-box;
      }
      .notes {
        margin: 0 0 var(--sw-s-2);
        padding: 0;
        list-style: none;
        display: grid;
        gap: var(--sw-s-1);
        font-size: var(--sw-fs-sm);
        color: var(--sw-warning-text);
      }
      .notes li {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1);
      }
      .sum {
        margin: 0 0 var(--sw-s-2);
      }
      .now,
      .hist {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: var(--sw-s-1);
        min-inline-size: 0;
      }
      .now {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
      }
      .chip-st,
      .ev {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        min-inline-size: 0;
      }
      .ev {
        padding-block: var(--sw-s-1);
        border-block-end: thin solid var(--sw-border);
      }
      .ev:last-child {
        border-block-end: 0;
      }
      .ev time {
        font-variant-numeric: tabular-nums;
        color: var(--sw-text-3, var(--sw-text-2));
        flex: none;
      }
      .nm {
        color: var(--sw-text);
        font-weight: var(--sw-fw-semibold);
      }
      .what {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .det {
        color: var(--sw-text-2);
      }
      .dot {
        inline-size: var(--sw-s-2);
        block-size: var(--sw-s-2);
        border-radius: 50%;
        background: var(--sw-text-3, var(--sw-text-2));
        flex: none;
        align-self: center;
      }
      .ok .dot {
        background: var(--sw-success, var(--sw-live));
      }
      .warn .dot {
        background: var(--sw-warning, var(--sw-warning-text));
      }
      .err .dot {
        background: var(--sw-danger);
      }
      .ev.err .what,
      .chip-st.err {
        color: var(--sw-danger-text, var(--sw-danger));
      }
      .ev.ok,
      .ev.warn,
      .ev.err,
      .chip-st.ok,
      .chip-st.warn,
      .chip-st.err {
        background: none;
        font-size: var(--sw-fs-sm);
      }
      .ev.ok .what,
      .ev.warn .what {
        color: var(--sw-text-2);
      }
      details.exc {
        margin-block: var(--sw-s-2);
      }
      details.exc summary {
        cursor: pointer;
        list-style: none;
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-block-size: var(--sw-s-8);
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
      }
      details.exc summary::-webkit-details-marker {
        display: none;
      }
      details.exc summary:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      details.exc[open] .chev {
        transform: rotate(90deg);
      }
      .n {
        color: var(--sw-accent-text, var(--sw-accent));
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1);
        margin-block-start: var(--sw-s-1);
      }
      .chip {
        min-block-size: var(--sw-s-8);
        padding-inline: var(--sw-s-3);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        cursor: pointer;
      }
      .chip[aria-pressed='true'] {
        background: var(--sw-accent-soft, var(--sw-surface-3));
        border-color: var(--sw-accent);
        color: var(--sw-accent-text, var(--sw-accent));
      }
      .chip:disabled {
        opacity: var(--sw-disabled-opacity);
        cursor: not-allowed;
      }
      .chip:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      @media (pointer: coarse) {
        .chip,
        details.exc summary {
          min-block-size: var(--sw-check-touch);
        }
      }
      sw-button[data-self-heal-more] {
        margin-block-start: var(--sw-s-1);
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    'self-heal-panel': SelfHealPanel;
  }
}
