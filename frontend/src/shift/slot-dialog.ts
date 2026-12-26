import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-button';
import '../components/sw-dialog';
import '../components/sw-field';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { shiftArea, type Candidate, type SlotDetail, type SlotPerson, type SlotRef } from '../api/shift-area';
import { tr } from '../i18n/msg/shift-area';
import { areaPartsCss } from './area-css';
import { candidateText, failText, farText, isConflict, offText, slotText, warningsText } from './area-text';
import './need-stepper';

/**
 * SHIFT-SCREENS-2820: one shift of one day. Who manages the team changes it: who is in it, how many it needs, and whether the change holds
 * once or from this day on. Everybody else reads who works, and from a shift of his own asks somebody to take it.
 * Another manager saved meanwhile: the slot is read again and the choices stay. Fires `done` (a sentence for the screen, '' = nothing changed).
 */
@customElement('shift-slot-dialog')
export class ShiftSlotDialog extends LitElement {
  @property({ attribute: false }) of: SlotRef | null = null;
  @property() team = '';
  /** Opens on the request to swap the reader's own shift. */
  @property({ type: Boolean }) swap = false;
  @property({ type: Boolean, reflect: true }) phone = false;
  /** The shifts a swap may be asked for, when the board opened the request; another choice fires `which`. */
  @property({ attribute: false }) shifts: readonly (SlotRef & { label: string })[] = [];
  @state() private data: SlotDetail | null = null;
  @state() private added: readonly Candidate[] = [];
  @state() private gone: readonly string[] = [];
  @state() private need = 0;
  @state() private apply: 'once' | 'onward' = 'once';
  @state() private page = 1;
  @state() private error = '';
  @state() private busy = false;
  @state() private asking = false;
  @state() private taker = '';
  @state() private giver = '';
  @state() private note = '';
  private read = 0;

  static styles = [areaPartsCss, css`
    .in { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--sw-s-2); }
    .in li { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 3.25rem; padding-inline: var(--sw-s-3) var(--sw-s-1); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; box-sizing: border-box; }
    :host([phone]) .in li { min-block-size: 2.75rem; } /* three people, four to choose from and the pager fit a phone */
    .in li[data-miss] { background: none; border: thin dashed var(--sw-danger); color: var(--sw-danger-text); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); }
    .in li[data-fresh] { background: var(--sw-accent-soft); }
    .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(13.5rem, 100%), 1fr)); gap: var(--sw-s-3); }
    .far { color: var(--sw-warning-text); }
    .line { display: flex; align-items: center; gap: var(--sw-s-3); }
    .line .lbl { flex: 1; }
    .line small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (!changed.has('of')) return;
    Object.assign(this, { data: null, added: [], gone: [], need: 0, apply: 'once', page: 1, error: '', asking: this.swap, taker: '', giver: '', note: '' });
    if (this.of) void this.load();
  }
  private async load() {
    const of = this.of;
    if (!of) return;
    const n = ++this.read;
    try {
      const d = await shiftArea.slot(of);
      if (n !== this.read) return;
      this.data = d;
      const inside = d.slot.people.map((p) => p.user_id);
      this.added = this.added.filter((c) => !inside.includes(c.user_id));
      this.gone = this.gone.filter((id) => inside.includes(id));
    } catch (e) {
      if (n === this.read) this.error = failText(e);
    }
  }
  private done(text = '') {
    this.dispatchEvent(new CustomEvent<string>('done', { detail: text }));
  }
  private async act(run: () => Promise<string>) {
    if (this.busy) return;
    this.busy = true;
    this.error = '';
    try {
      this.done(await run());
    } catch (e) {
      this.error = failText(e);
      if (isConflict(e)) await this.load();
    } finally {
      this.busy = false;
    }
  }
  private save(d: SlotDetail, people: string[], need: number) {
    return this.act(async () => {
      const r = await shiftArea.saveSlot(d.slot, { version: d.slot.version, people, need, apply: this.apply });
      const warn = warningsText(r.warnings);
      return [warn ? tr('המשמרת עודכנה. שימו לב: {w}.', { w: warn }) : tr('המשמרת עודכנה.'), farText(r.warnings)].filter(Boolean).join(' ');
    });
  }

  private choices(list: readonly Candidate[], label: string, chosen: string | null, pick: (c: Candidate) => void) {
    const per = this.phone ? 4 : 6;
    const pages = Math.max(1, Math.ceil(list.length / per));
    const at = Math.min(this.page, pages);
    return html`<div class="pick" role="group" aria-label=${label} data-choices>${list.slice((at - 1) * per, at * per).map((c) => {
      const s = candidateText(c);
      return html`<button type="button" aria-pressed=${chosen === null ? nothing : String(chosen === c.user_id)} ?disabled=${c.state === 'busy' || c.state === 'absent'} data-user=${c.user_id} @click=${() => pick(c)}><sw-avatar name=${c.name} size="32" decorative></sw-avatar>
        <span class="tx"><span class="cut" dir="auto">${c.name}</span><small class="cut" data-tone=${s.short ? 'warn' : nothing}>${s.text}</small></span></button>`;
    })}</div>${pages > 1 ? html`<div class="turn"><sw-pager .page=${at} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager></div>` : nothing}`;
  }

  private edit(d: SlotDetail) {
    const here = d.slot.people.filter((p) => !this.gone.includes(p.user_id));
    const inside = [...here.map((p) => ({ id: p.user_id, name: p.name, off: offText(p), fresh: false })), ...this.added.map((c) => ({ id: c.user_id, name: c.name, off: '', fresh: true }))];
    const need = this.need || d.slot.need;
    const have = inside.filter((p) => !p.off).length;
    const missing = Math.max(0, need - have);
    const back = d.slot.people.filter((p) => this.gone.includes(p.user_id)).map((p): Candidate => ({ user_id: p.user_id, name: p.name, state: 'free', rest_hours: p.rest_hours, backup: false, reach: 'app' }));
    const free = [...back, ...d.can_join.filter((c) => !inside.some((p) => p.id === c.user_id) && !back.some((b) => b.user_id === c.user_id))];
    const out = (id: string) => () => { if (this.added.some((c) => c.user_id === id)) this.added = this.added.filter((c) => c.user_id !== id); else this.gone = [...this.gone, id]; };
    const join = (c: Candidate) => { if (this.gone.includes(c.user_id)) this.gone = this.gone.filter((x) => x !== c.user_id); else this.added = [...this.added, c]; };
    const far = farText(d.warnings);
    // a user who is no longer active cannot be sent again: saving takes him out
    const people = inside.filter((p) => !p.off).map((p) => p.id);
    return { changed: this.added.length > 0 || this.gone.length > 0 || need !== d.slot.need, save: () => void this.save(d, people, need), body: html`
      <div class="group"><div class="line"><span class="lbl">${tr('במשמרת')} <span class=${missing ? 'bad' : ''} data-count>${tr('{a} מתוך {b}', { a: have, b: need })}</span></span><small>${tr('כמה צריך')}</small>
          <need-stepper .value=${need} label=${tr('כמה עובדים צריך במשמרת הזו')} @value=${(e: CustomEvent<number>) => { this.need = e.detail; }}></need-stepper></div>
        <ul class="in">${inside.map((p) => html`<li ?data-fresh=${p.fresh}><sw-avatar name=${p.name} size="32" decorative></sw-avatar><span class="tx"><span class="cut" dir="auto">${p.name}</span>${p.off ? html`<small data-tone="bad">${p.off}</small>` : nothing}</span>
          <sw-button iconOnly size="sm" variant="ghost" icon="close" label=${tr('הוצאה מהמשמרת: {n}', { n: p.name })} data-out=${p.id} @click=${out(p.id)}></sw-button></li>`)}
          ${missing ? html`<li data-miss>${missing === 1 ? tr('חסר עובד אחד') : tr('{n} עובדים חסרים', { n: missing })}</li>` : nothing}</ul></div>
      ${free.length ? html`<div class="group"><span class="lbl">${tr('מי יכול להצטרף')}</span>${this.choices(free, tr('מי יכול להצטרף'), null, join)}</div>` : nothing}
      <div class="group"><span class="lbl">${tr('השינוי חל')}</span><sw-segmented label=${tr('השינוי חל')} value=${this.apply} .options=${[{ value: 'once', label: tr('רק הפעם') }, { value: 'onward', label: tr('מכאן והלאה') }]} @change=${(e: CustomEvent<SegmentedChange>) => { this.apply = e.detail.value as 'once' | 'onward'; }}></sw-segmented>
        ${this.apply === 'onward' ? html`<p class="note">${tr('משמרות ששונו ביד מהיום הזה והלאה נשארות כמו שהן.')}</p>` : nothing}
        ${far ? html`<p class="note far" role="status" data-far>${far}</p>` : html`<p class="note">${d.tells ? tr('מי שנוסף או יצא מקבל הודעה. השינוי נרשם בהיסטוריה.') : tr('השינוי נרשם בהיסטוריה.')}</p>`}</div>` };
  }

  /** The request itself: whose shift, who comes instead, and a word to them. */
  private asks(of: SlotRef, d: SlotDetail, giver: SlotPerson, givers: readonly SlotPerson[], head: string, problem: unknown) {
    const close = () => this.done();
    const refKey = (s: SlotRef) => `${s.team_id} ${s.day} ${s.part}`;
    const list = d.can_join.filter((c) => c.user_id !== giver.user_id && !d.slot.people.some((p) => p.user_id === c.user_id));
    const name = list.find((c) => c.user_id === this.taker)?.name ?? '';
    const send = () => void this.act(async () => {
      await shiftArea.askSwap({ team_id: of.team_id, day: of.day, part: of.part, from_user_id: giver.me ? null : giver.user_id, to_user_id: this.taker, note: this.note.trim() });
      return tr('הבקשה נשלחה.');
    });
    return html`<sw-dialog wide open heading=${tr('חילוף חדש')} subheading=${head} data-shift-swap @close=${close}><div class="form">
      ${this.shifts.length > 1 || givers.length > 1 || !giver.me ? html`<div class="two">
        ${this.shifts.length > 1 ? html`<sw-field label=${tr('איזו משמרת')}><select data-which @change=${(e: Event) => { const s = this.shifts.find((x) => refKey(x) === (e.target as HTMLSelectElement).value); if (s) this.dispatchEvent(new CustomEvent<SlotRef>('which', { detail: s })); }}>${this.shifts.map((s) => html`<option value=${refKey(s)} ?selected=${refKey(s) === refKey(of)}>${s.label}</option>`)}</select></sw-field>` : nothing}
        ${givers.length > 1 || !giver.me ? html`<sw-field label=${tr('את מי מחליפים')}><select data-giver @change=${(e: Event) => { this.giver = (e.target as HTMLSelectElement).value; }}>${givers.map((p) => html`<option value=${p.user_id} ?selected=${p.user_id === giver.user_id}>${p.name}</option>`)}</select></sw-field>` : nothing}</div>` : nothing}
      <div class="group"><span class="lbl">${tr('מי מחליף')}</span>${list.length ? this.choices(list, tr('מי מחליף'), this.taker, (c) => { this.taker = c.user_id; }) : html`<p class="note">${tr('אין בצוות עוד מי שיכול להחליף.')}</p>`}</div>
      <sw-field label=${tr('הערה (לא חובה)')}><input maxlength="200" dir="auto" .value=${this.note} data-note @input=${(e: Event) => { this.note = (e.target as HTMLInputElement).value; }}></sw-field>
      <p class="note">${tr('עד שתהיה הסכמה, הלוח לא משתנה.')}</p>${problem}</div>
      <sw-button slot="footer" @click=${close}>${tr('ביטול')}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${!name || this.busy} data-send @click=${send}>${name ? tr('שליחת בקשה אל {n}', { n: name }) : tr('שליחת בקשה')}</sw-button></sw-dialog>`;
  }

  render() {
    const of = this.of;
    if (!of) return nothing;
    const d = this.data;
    const mine = d?.slot.people.find((p) => p.me);
    const close = () => this.done();
    const head = d ? `${this.team}, ${slotText(d.slot)}, ${d.slot.start}–${d.slot.end}` : this.team;
    const problem = this.error ? html`<p class="err" role="alert">${this.error}</p>` : nothing;
    const givers = d?.manage ? d.slot.people.filter((p) => p.active) : mine ? [mine] : [];
    const giver = givers.find((p) => p.user_id === this.giver) ?? givers.find((p) => p.me) ?? givers[0];
    if (this.asking && d && giver) return this.asks(of, d, giver, givers, head, problem);
    const edit = d?.manage && d.slot.state !== 'past' ? this.edit(d) : null;
    const readOnly = () => html`<ul class="in">${d?.slot.people.map((p) => html`<li><sw-avatar name=${p.name} size="32" decorative></sw-avatar><span class="cut" dir="auto">${p.name}</span></li>`)}
      ${d?.slot.missing ? html`<li data-miss>${d.slot.missing === 1 ? tr('חסר עובד אחד') : tr('{n} עובדים חסרים', { n: d.slot.missing })}</li>` : nothing}</ul>`;
    return html`<sw-dialog wide open heading=${edit ? tr('שינוי משמרת') : tr('משמרת')} subheading=${head} data-shift-slot @close=${close}>
      ${d ? html`<div class="form">${edit ? edit.body : readOnly()}${problem}</div>`
        : this.error ? html`<sw-state-panel bare compact state="error" heading=${this.error} actionLabel=${tr('ניסיון נוסף')} @action=${() => { this.error = ''; void this.load(); }}></sw-state-panel>`
          : html`<div class="sk" role="status" aria-busy="true" aria-label=${tr('משמרת')}></div>`}
      ${giver && d?.slot.state === 'future' ? html`<sw-button slot="footer" icon="refresh" data-ask-swap @click=${() => { this.asking = true; this.page = 1; this.error = ''; }}>${tr('בקשת חילוף')}</sw-button>` : nothing}
      <sw-button slot="footer" @click=${close}>${edit ? tr('ביטול') : tr('סגירה')}</sw-button>
      ${edit ? html`<sw-button slot="footer" variant="primary" ?disabled=${!edit.changed || this.busy} data-save @click=${edit.save}>${tr('שמירה')}</sw-button>` : nothing}</sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-slot-dialog': ShiftSlotDialog;
  }
}
