import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-sheet';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { dayMonthTimeText } from '../api/day-format';
import { writeHandover, type ShiftHandoverCurrent } from '../api/shift-handover';
import { FORM_ROWS, ITEMS_MAX, ITEM_MAX, NOTES_MAX, cleanItem, defaultStart, draftProblem, minutesBetween, openItems, pageCount, startChoices, startClamped, startOf, startParam, type StartChoice } from '../api/shift-handover-logic';
import { docLang } from '../i18n/core';
import { sh, shortDuration } from '../i18n/shift-handover';
import { endShift, shiftArea, type ShiftAlert, type ShiftEnd } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { clockIn, inOrder } from './area-text';

/** The row of an event: its id cannot be the text of an item. */
const EVENT = '\u0000event:';

/**
 * SHIFT-HANDOVER-2640: "סיום משמרת" - the outgoing operator hands the shift over: when it began (since the previous handover, or N hours
 * back - a choice; the server computes the instant, review L7), the notes for the next shift (a field of fixed height), the previous
 * shift's open items (each one marked done or carried on) and new open items - one list, FORM_ROWS rows a page (review M3: nothing
 * scrolls inside the sheet). One press sends it (POST /shift-handovers); the server checks every rule again and refuses a form drawn from
 * a handover that is no longer the latest (409 `shift_handover_moved`): the form then takes the new latest handover's items and keeps
 * what was typed. Events: `close`, `sent`, `team` (another team of the reader's, its id), `alerts` (the alert was closed or passed on), `moved` (the screen reloads its current state and hands it back).
 */
@customElement('shift-end-sheet')
export class ShiftEndSheet extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) current: ShiftHandoverCurrent | null = null;
  /** SHIFT-SCREENS-2820: with teams, the shift's open events stand in the list: one that is marked is closed with the handover, the others
   * go on to the next shift by themselves (the server keeps them with the handover; they are not written into its items). */
  @property({ attribute: false }) area: ShiftEnd | null = null;
  /** An open alert the reader took: said here, because the end of the shift does not close it. */
  @property({ attribute: false }) alert: ShiftAlert | null = null;
  /** What was planned for the shift and is not done: proposed as open items when the sheet opens; each can be taken off. */
  @property({ attribute: false }) tasks: readonly string[] = [];
  @state() private start: StartChoice = 12;
  @state() private notes = '';
  @state() private carried: string[] = [];
  @state() private done = new Set<string>();
  @state() private added: string[] = [];
  @state() private newItem = '';
  @state() private rowPage = 1;
  @state() private error = '';
  @state() private sending = false;
  @state() private settling = false;
  @state() private passing = false;
  @state() private heir = '';
  private drawnFrom: string | null | undefined = undefined;

  static styles = css`
    :host { display: contents; }
    form { display: grid; gap: var(--sw-s-4); }
    .start { display: grid; gap: var(--sw-s-2); }
    .warn { margin: 0; display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-warning-text); }
    .warn sw-icon { flex: none; }
    .keys { display: flex; align-items: end; gap: var(--sw-s-2); }
    .keys sw-field { flex: 1; min-inline-size: 0; }
    .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .when { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    label.notes { display: grid; gap: var(--sw-s-2); }
    /* the counter sits on the label's row (it appears only near the limit), never a line of its own */
    .nh { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .nh .lbl { flex: 1; min-inline-size: 0; }
    textarea, input.new {
      font: inherit; font-size: var(--sw-fs-base); color: var(--sw-text); background: var(--sw-surface); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-md); padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; inline-size: 100%;
    }
    /* a fixed height (review M3): the sheet never grows with the notes */
    textarea { block-size: 7.5rem; resize: none; line-height: 1.5; }
    textarea:focus-visible, input.new:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    textarea[aria-invalid='true'] { border-color: var(--sw-danger); }
    .count { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .count[data-over] { color: var(--sw-danger-text); }
    .items { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .ih { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .ih .lbl { flex: 1; min-inline-size: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    li { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-s-10); padding: var(--sw-s-1) var(--sw-s-3); box-sizing: border-box; border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    /* a row is at most two lines: the page holds FORM_ROWS rows whatever their length (the whole text is the row's title) */
    li .t, li sw-checkbox::part(label) { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
    li .t { flex: 1; min-inline-size: 0; color: var(--sw-text); }
    li[data-done] .t { color: var(--sw-text-3); text-decoration: line-through; }
    li sw-checkbox { flex: 1; min-inline-size: 0; }
    li .tag { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); white-space: nowrap; }
    .add { display: flex; gap: var(--sw-s-2); align-items: center; }
    .add input { flex: 1; min-inline-size: 0; min-block-size: var(--sw-s-10); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .msg { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    /* density step (gate 2640r1): a short window takes the compact layout - a phone's bottom sheet (88 %) and the centred sheet of a
       1024 x 768 tablet or a 1366 x 768 laptop (86vh = 660 px) hold the worst case (2,000 characters, a page of five two-line rows,
       the start choice) without scrolling; a tall window keeps the roomy one */
    @media (max-width: 47.9375em), (max-height: 60em) {
      form { gap: var(--sw-s-2); }
      .start > .lbl { display: none; }
      textarea { block-size: 5rem; }
      label.notes, .items { gap: var(--sw-s-1); }
      li { padding-block: calc(var(--sw-s-1) / 2); }
    }
  `;

  /** A short window that also says which team reads the notes holds one row less, and a low tablet or laptop two. */
  private get perPage() {
    if (!this.area?.team || this.short) return FORM_ROWS;
    return window.matchMedia('(min-width: 48em) and (max-height: 50em)').matches ? FORM_ROWS - 2 : window.matchMedia('(max-width: 47.9375em), (max-height: 60em)').matches ? FORM_ROWS - 1 : FORM_ROWS;
  }

  protected willUpdate(changed: PropertyValues<this>) {
    // a new draft (the sheet opened, or a handover was written meanwhile): its open items are carried; what was typed is kept
    if ((changed.has('current') || changed.has('open')) && this.open && this.current && this.current.draft.previous_id !== this.drawnFrom) {
      const first = this.drawnFrom === undefined;
      this.drawnFrom = this.current.draft.previous_id;
      this.carried = [...this.current.draft.items];
      this.done = new Set([...this.done].filter((d) => this.carried.includes(d) || d.startsWith(EVENT)));
      this.start = defaultStart(this.current);
      if (first) {
        this.error = '';
        this.added = this.short ? [] : [...new Set(this.tasks.map((t) => cleanItem(t).slice(0, ITEM_MAX)))].filter((t) => t && !this.carried.includes(t));
      }
    }
    if (changed.has('open') && !this.open) {
      this.drawnFrom = undefined;
      this.notes = '';
      this.added = [];
      this.done = new Set();
      this.newItem = '';
      this.error = '';
      this.rowPage = 1;
    }
  }

  private get which(): string {
    const s = this.area?.slot;
    return !s ? '' : s.over ? tr('משמרת {p} נגמרה ב־{t}, ועוד לא נמסרה.', { p: s.part_name, t: s.end }) : `${s.part_name}, ${s.start}–${s.end}`;
  }
  /** The alert of one's own, before the shift ends: closed or passed on from here, and the form stays as it is. */
  private async settle(run: () => Promise<unknown>) {
    if (this.settling) return;
    this.settling = true;
    this.error = '';
    try {
      await run();
      this.passing = false;
    } catch (err) {
      this.error = describeError(err) || sh('esError');
    } finally {
      this.settling = false;
      this.dispatchEvent(new CustomEvent('alerts'));
    }
  }
  private mine() {
    const a = this.alert;
    if (!a) return nothing;
    return html`<div class="start" role="status" data-my-alert><p class="warn"><sw-icon name="bell" size="18"></sw-icon><span>${tr('התראה פתוחה באחריותך: {n}', { n: a.title })}</span></p>
      <div class="keys">${a.can_pass && a.pass_to.length ? html`<sw-button size="sm" aria-expanded=${String(this.passing)} data-pass @click=${() => { this.passing = !this.passing; }}>${tr('העברה לאחר')}</sw-button>` : nothing}
        ${a.can_done ? html`<sw-button size="sm" icon="check" ?disabled=${this.settling} data-done @click=${() => void this.settle(() => shiftArea.done(a.notification_id))}>${tr('טופל')}</sw-button>` : nothing}</div>
      ${this.passing ? html`<div class="keys"><sw-field label=${tr('העברה לאחר')}><select data-pass-to @change=${(x: Event) => { this.heir = (x.target as HTMLSelectElement).value; }}><option value="">${tr('לבחור')}</option>${a.pass_to.map((p) => html`<option value=${p.user_id} ?selected=${p.user_id === this.heir}>${p.name}</option>`)}</select></sw-field>
        <sw-button ?disabled=${!this.heir || this.settling} data-pass-go @click=${() => void this.settle(() => shiftArea.pass(a.notification_id, this.heir))}>${tr('העברה')}</sw-button></div>` : nothing}</div>`;
  }
  /** Only the team's own handover is written: notes and the shift's events. */
  private get short(): boolean {
    return this.area?.site === false;
  }
  private toggleDone(item: string, on: boolean) {
    const next = new Set(this.done);
    if (on) next.add(item);
    else next.delete(item);
    this.done = next;
  }

  private addItem() {
    const s = cleanItem(this.newItem);
    if (!s) return;
    if (s.length > ITEM_MAX) {
      this.error = sh('esItemLong');
      return;
    }
    if (!this.added.includes(s) && !this.carried.includes(s)) {
      this.added = [...this.added, s];
      this.rowPage = pageCount((this.area?.events.length ?? 0) + this.carried.length + this.added.length, this.perPage); // the new row in sight
    }
    this.newItem = '';
    this.error = '';
  }

  private removeAdded(item: string) {
    this.added = this.added.filter((x) => x !== item);
    this.rowPage = Math.min(this.rowPage, pageCount((this.area?.events.length ?? 0) + this.carried.length + this.added.length, this.perPage));
  }

  private items(): string[] {
    return openItems([...this.carried, ...this.added], [...this.done]);
  }

  private async send(e?: Event) {
    e?.preventDefault();
    const cur = this.current;
    if (!cur || this.sending) return;
    const items = this.items();
    const problem = draftProblem(this.notes, items);
    if (problem) {
      this.error = problem === 'notes' ? sh('esTooLong') : problem === 'items' ? sh('esTooMany', { n: ITEMS_MAX }) : sh('esItemLong');
      return;
    }
    this.sending = true;
    this.error = '';
    try {
      await (async () => {
        const body = { start: startParam(this.start), notes: this.notes, items, closed: [...this.done].filter((d) => this.carried.includes(d)), previous_id: cur.draft.previous_id };
        const slot = this.area?.slot;
        const team = { ...(this.area?.team ? { team_id: this.area.team.id } : {}), ...(slot ? { slot: { day: slot.day, part: slot.part } } : {}) }; // the shift the form was drawn for, not the one that runs by now
        const closed_events = (this.area?.events ?? []).filter((x) => this.done.has(EVENT + x.id)).map((x) => ({ id: x.id, revision: x.revision }));
        if (this.short) return endShift({ ...team, notes: this.notes, items: [], closed: [], previous_id: null, closed_events });
        return this.area ? endShift({ ...body, ...team, closed_events }) : writeHandover(body);
      })();
      this.dispatchEvent(new CustomEvent('sent', { bubbles: true, composed: true }));
    } catch (err) {
      if (err instanceof ApiError && ['shift_handover_moved', 'shift_event_changed'].includes(err.body.code)) {
        this.error = err.body.code === 'shift_event_changed' ? tr('אירוע השתנה בינתיים. הרשימה נטענה מחדש.') : sh('esMoved');
        this.dispatchEvent(new CustomEvent('moved', { bubbles: true, composed: true }));
      } else this.error = describeError(err) || sh('esError');
    } finally {
      this.sending = false;
    }
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  render() {
    const cur = this.current;
    if (!this.open || !cur) return nothing;
    const lang = docLang(['en']);
    const now = Date.now();
    const from = startOf(this.start, cur, now);
    const items = this.items();
    const over = this.notes.length > NOTES_MAX;
    const tooMany = items.length > ITEMS_MAX;
    const events = inOrder(this.area?.events ?? []).map((e) => ({ id: EVENT + e.id, t: [e.title, e.place_name].filter(Boolean).join(', '), carried: e.can_close !== false, fixed: e.can_close === false, from: e.from_earlier_shift ? tr('אירוע מהמשמרת הקודמת') : tr('אירוע {t}', { t: clockIn(cur.zone, e.at) }) }));
    const rows = [...events, ...this.carried.map((t) => ({ id: t, t, carried: true, fixed: false, from: tr('פריט מהמסירה הקודמת') })), ...this.added.map((t) => ({ id: t, t, carried: false, fixed: false, from: this.tasks.some((x) => cleanItem(x).slice(0, ITEM_MAX) === t) ? tr('משימה מתוכננת') : tr('נוסף עכשיו') }))];
    const pages = pageCount(rows.length, this.perPage);
    const at = Math.min(this.rowPage, pages);
    const shown = rows.slice((at - 1) * this.perPage, at * this.perPage);
    const clamped = startClamped(this.start, cur);
    return html`<sw-sheet open solid heading=${sh('endShift')} @close=${() => this.close()} data-shift-end-sheet>
      <form @submit=${(e: Event) => void this.send(e)} novalidate>
        ${this.which ? html`<p class="when" data-which>${this.which}</p>` : nothing}${this.mine()}
        ${(this.area?.teams?.length ?? 0) > 1 ? html`<div class="start"><span class="lbl">${tr('איזו משמרת נגמרת')}</span><sw-segmented size="sm" label=${tr('איזו משמרת נגמרת')} value=${this.area?.team?.id ?? ''} data-end-team .options=${(this.area?.teams ?? []).map((t) => ({ value: t.id, label: t.name }))}
          @change=${(e: CustomEvent<SegmentedChange>) => this.dispatchEvent(new CustomEvent<string>('team', { detail: e.detail.value }))}></sw-segmented></div>` : nothing}
        ${this.short ? nothing : html`<div class="start">
          <span class="lbl">${sh('esStart')}</span>
          <sw-segmented size="sm" label=${sh('esStart')} value=${String(this.start)} data-shift-start
            .options=${startChoices(cur).map((c) => ({ value: String(c), label: c === 'since_last' ? sh('esSinceLast') : sh('esHours', { n: c }), attrs: { 'data-start': String(c) } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => { this.start = (e.detail.value === 'since_last' ? 'since_last' : Number(e.detail.value)) as StartChoice; }}></sw-segmented>
          <p class="when" data-shift-when>${clamped
            ? sh('esClamped')
            : sh('esUntilNow', { start: dayMonthTimeText(from, { timeZone: cur.zone, lang }), dur: shortDuration(minutesBetween(from, now)) })}</p>
        </div>`}
        <label class="notes">
          <span class="nh"><span class="lbl">${sh('esNotes')}</span>${this.notes.length > NOTES_MAX * 0.9 ? html`<span class="count" ?data-over=${over}>${this.notes.length}/${NOTES_MAX}</span>` : nothing}</span>
          <textarea dir="auto" .value=${live(this.notes)} placeholder=${sh('esNotesPh')} aria-invalid=${over ? 'true' : 'false'} data-shift-notes
            @input=${(e: Event) => { this.notes = (e.target as HTMLTextAreaElement).value; }}></textarea>
        </label>
        ${this.area?.team && !this.short ? html`<p class="when" data-team-reads>${tr('גם צוות {t} יקרא את ההערות.', { t: this.area.team.name })}</p>` : nothing}
        <div class="items" role="group" aria-labelledby="es-items-h" data-shift-items data-rows=${rows.length} data-row-page=${at}>
          <div class="ih">
            <span class="lbl" id="es-items-h">${sh('itemsTitle')}</span>
            ${pages > 1 ? html`<sw-pager .page=${at} .pages=${pages} data-shift-rows-pager @page-change=${(e: CustomEvent<{ page: number }>) => { this.rowPage = e.detail.page; }}></sw-pager>` : nothing}
          </div>
          ${shown.length
            ? html`<ul data-shift-rows>${shown.map((r) => r.carried
              ? html`<li data-carried ?data-done=${this.done.has(r.id)} title=${r.t}>
                  <sw-checkbox .checked=${this.done.has(r.id)} label=${r.t} data-item=${r.id}
                    @change=${(e: CustomEvent<{ checked: boolean }>) => this.toggleDone(r.id, e.detail.checked)}></sw-checkbox>
                  <span class="tag">${this.done.has(r.id) ? `${sh('esDone')} · ` : ''}${r.from}</span></li>`
              : r.fixed ? html`<li data-open title=${r.t}><span class="t" dir="auto">${r.t}</span><span class="tag">${r.from}</span></li>`
              : html`<li data-added title=${r.t}><span class="t" dir="auto">${r.t}</span><span class="tag">${r.from}</span>
                  <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${sh('esRemove', { t: r.t })} data-remove=${r.t}
                    @click=${() => this.removeAdded(r.t)}></sw-button></li>`)}</ul>`
            : this.short ? html`<p class="when">${tr('אין אירועים פתוחים.')}</p>` : nothing}
          ${this.short ? nothing : html`<div class="add">
            <input class="new" dir="auto" type="text" maxlength=${ITEM_MAX} .value=${live(this.newItem)} placeholder=${sh('esNew')} aria-label=${sh('esNew')} data-shift-new-item
              @input=${(e: Event) => { this.newItem = (e.target as HTMLInputElement).value; }}
              @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); this.addItem(); } }} />
            <sw-button icon="plus" ?disabled=${!cleanItem(this.newItem) || tooMany} data-shift-add @click=${() => this.addItem()}>${sh('esAdd')}</sw-button>
          </div>`}
        </div>
        ${this.area?.next_people.length ? html`<p class="when" data-shift-next>${tr('המשמרת הבאה: {n}', { n: this.area.next_people.join(', ') })}</p>` : nothing}
        ${this.area?.team ? html`<p class="when">${tr('ההתראות ממשיכות להגיע לעובדי המשמרת עד שעת הסיום שבלוח.')}</p>` : nothing}
      </form>
      <div class="foot" slot="footer">
        <span class="msg" role="alert">${this.error || (tooMany ? sh('esTooMany', { n: ITEMS_MAX }) : '')}</span>
        <sw-button data-shift-cancel @click=${() => this.close()}>${sh('esCancel')}</sw-button>
        <sw-button variant="primary" data-shift-submit ?disabled=${this.sending || over || tooMany} @click=${() => void this.send()}>${sh('esSubmit')}</sw-button>
      </div>
    </sw-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-end-sheet': ShiftEndSheet;
  }
}
