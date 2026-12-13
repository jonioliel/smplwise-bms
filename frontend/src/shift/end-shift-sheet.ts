import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import '../components/sw-sheet';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import { ApiError, describeError } from '../api/client';
import { dayMonthTimeText } from '../api/day-format';
import { writeHandover, type ShiftHandoverCurrent, type ShiftHandoverDetail } from '../api/shift-handover';
import { ITEMS_MAX, ITEM_MAX, NOTES_MAX, cleanItem, defaultStart, draftProblem, minutesBetween, openItems, startChoices, startOf, type StartChoice } from '../api/shift-handover-logic';
import { docLang } from '../i18n/core';
import { sh, shortDuration } from '../i18n/shift-handover';

/**
 * SHIFT-HANDOVER-2640: "סיום משמרת" - the outgoing operator hands the shift over: when it began (since the previous handover, or N hours
 * back), the notes for the next shift, the previous shift's open items (each one marked done or carried on) and new open items. One
 * press sends it (POST /shift-handovers); the server checks every rule again and refuses a form drawn from a handover that is no longer
 * the latest (409 `shift_handover_moved`): the form then takes the new latest handover's items and keeps what was typed.
 * Events: `close`, `sent` (detail: the written handover), `moved` (the screen reloads its current state and hands it back here).
 */
@customElement('shift-end-sheet')
export class ShiftEndSheet extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) current: ShiftHandoverCurrent | null = null;
  @state() private start: StartChoice = 12;
  @state() private notes = '';
  @state() private carried: string[] = [];
  @state() private done = new Set<string>();
  @state() private added: string[] = [];
  @state() private newItem = '';
  @state() private error = '';
  @state() private sending = false;
  private drawnFrom: string | null | undefined = undefined;

  static styles = css`
    :host { display: contents; }
    form { display: grid; gap: var(--sw-s-4); }
    .start { display: grid; gap: var(--sw-s-2); }
    .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .when { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    label.notes { display: grid; gap: var(--sw-s-2); }
    textarea, input.new {
      font: inherit; font-size: var(--sw-fs-base); color: var(--sw-text); background: var(--sw-surface); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-md); padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; inline-size: 100%;
    }
    textarea { min-block-size: 7.5rem; resize: vertical; line-height: 1.5; }
    /* a phone keeps the open items and the new-item row in sight above the keyboard: three lines, the field grows as one types */
    @media (max-width: 47.9375em) { textarea { min-block-size: 5rem; field-sizing: content; max-block-size: 12rem; } }
    textarea:focus-visible, input.new:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    textarea[aria-invalid='true'] { border-color: var(--sw-danger); }
    .count { justify-self: end; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .count[data-over] { color: var(--sw-danger-text); }
    fieldset { border: 0; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    legend { padding: 0; margin-block-end: var(--sw-s-2); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    li { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-s-10); padding-inline: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    li .t { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; color: var(--sw-text); }
    li[data-done] .t { color: var(--sw-text-3); text-decoration: line-through; }
    li sw-checkbox { flex: 1; min-inline-size: 0; }
    .add { display: flex; gap: var(--sw-s-2); align-items: center; }
    .add input { flex: 1; min-inline-size: 0; min-block-size: var(--sw-s-10); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .msg { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
  `;

  protected willUpdate(changed: PropertyValues<this>) {
    // a new draft (the sheet opened, or a handover was written meanwhile): its open items are carried; what was typed is kept
    if ((changed.has('current') || changed.has('open')) && this.open && this.current && this.current.draft.previous_id !== this.drawnFrom) {
      const first = this.drawnFrom === undefined;
      this.drawnFrom = this.current.draft.previous_id;
      this.carried = [...this.current.draft.items];
      this.done = new Set([...this.done].filter((d) => this.carried.includes(d)));
      this.start = defaultStart(this.current);
      if (first) this.error = '';
    }
    if (changed.has('open') && !this.open) {
      this.drawnFrom = undefined;
      this.notes = '';
      this.added = [];
      this.done = new Set();
      this.newItem = '';
      this.error = '';
    }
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
    if (!this.added.includes(s) && !this.carried.includes(s)) this.added = [...this.added, s];
    this.newItem = '';
    this.error = '';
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
      const r: ShiftHandoverDetail = await writeHandover({ from: startOf(this.start, cur, Date.now()), notes: this.notes, items, closed: [...this.done], previous_id: cur.draft.previous_id });
      this.dispatchEvent(new CustomEvent<ShiftHandoverDetail>('sent', { detail: r, bubbles: true, composed: true }));
    } catch (err) {
      if (err instanceof ApiError && err.body.code === 'shift_handover_moved') {
        this.error = sh('esMoved');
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
    return html`<sw-sheet open solid heading=${sh('endShift')} @close=${() => this.close()} data-shift-end-sheet>
      <form @submit=${(e: Event) => void this.send(e)} novalidate>
        <div class="start">
          <span class="lbl">${sh('esStart')}</span>
          <sw-segmented size="sm" label=${sh('esStart')} value=${String(this.start)} data-shift-start
            .options=${startChoices(cur).map((c) => ({ value: String(c), label: c === 'last' ? sh('esSinceLast') : sh('esHours', { n: c }), attrs: { 'data-start': String(c) } }))}
            @change=${(e: CustomEvent<SegmentedChange>) => { this.start = (e.detail.value === 'last' ? 'last' : Number(e.detail.value)) as StartChoice; }}></sw-segmented>
          <p class="when" data-shift-when>${sh('esUntilNow', { start: dayMonthTimeText(from, { timeZone: cur.zone, lang }), dur: shortDuration(minutesBetween(from, now)) })}</p>
        </div>
        <label class="notes">
          <span class="lbl">${sh('esNotes')}</span>
          <textarea dir="auto" .value=${live(this.notes)} rows="4" placeholder=${sh('esNotesPh')} aria-invalid=${over ? 'true' : 'false'} data-shift-notes
            @input=${(e: Event) => { this.notes = (e.target as HTMLTextAreaElement).value; }}></textarea>
          ${this.notes.length > NOTES_MAX * 0.9 ? html`<span class="count" ?data-over=${over}>${this.notes.length}/${NOTES_MAX}</span>` : nothing}
        </label>
        ${this.carried.length
          ? html`<fieldset data-shift-carried>
              <legend class="lbl">${sh('esCarried')}</legend>
              <ul>${this.carried.map((it) => html`<li ?data-done=${this.done.has(it)}>
                <sw-checkbox .checked=${this.done.has(it)} label=${it} data-item=${it}
                  @change=${(e: CustomEvent<{ checked: boolean }>) => this.toggleDone(it, e.detail.checked)}></sw-checkbox>
                <span class="lbl">${this.done.has(it) ? sh('esDone') : nothing}</span></li>`)}</ul>
            </fieldset>`
          : nothing}
        <fieldset data-shift-added>
          <legend class="lbl">${sh('itemsTitle')}</legend>
          ${this.added.length
            ? html`<ul>${this.added.map((it) => html`<li><span class="t" dir="auto">${it}</span>
                <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${sh('esRemove', { t: it })} data-remove=${it}
                  @click=${() => { this.added = this.added.filter((x) => x !== it); }}></sw-button></li>`)}</ul>`
            : nothing}
          <div class="add">
            <input class="new" dir="auto" type="text" maxlength=${ITEM_MAX} .value=${live(this.newItem)} placeholder=${sh('esNew')} aria-label=${sh('esNew')} data-shift-new-item
              @input=${(e: Event) => { this.newItem = (e.target as HTMLInputElement).value; }}
              @keydown=${(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); this.addItem(); } }} />
            <sw-button icon="plus" ?disabled=${!cleanItem(this.newItem) || tooMany} data-shift-add @click=${() => this.addItem()}>${sh('esAdd')}</sw-button>
          </div>
        </fieldset>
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
