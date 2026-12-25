import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { confirmDialog } from '../components/confirm-dialog';
import { ApiError, describeError } from '../api/client';
import { confirmNewNumber, newNumberOf, withdrawNewNumber, type BillsNewNumber } from '../api/resident-bills';
import { canAnywhere } from '../api/session';
import { canOpen } from '../shell/can-open';
import { tr } from '../i18n/msg/customer-card';
import { residentsCss } from '../tenants/residents-styles';
import { askedToConfirm, askedToWithdraw, changedWords, numberWords } from './new-number-words';
import { residentBillsOn } from './switch';

/** What the row says of itself to the card around it: that it reads now, what was read, whether a row is drawn, and whether it was written here just now
 * (with a `value` also when the write was refused: whoever drew the row reads the card again). */
export interface NewNumberSaid { reading: boolean; read: BillsNewNumber | null; shown: boolean; written: boolean }

/**
 * RESIDENT-BILLS-PHONE-OK-2800: one row on a resident's card and on his customer's card - whether the bills of the days before a new phone number are
 * shown to that number, and the office's word that it is the same resident. The server says the state and who may say it (`may_confirm`,
 * `may_withdraw`). Without such a bill it says only that the number was changed, and when (CUSTOMER-NUMBER-CHANGED-2810). Nothing is drawn when no
 * number was replaced, or for whoever may not see it.
 */
@customElement('new-number-bills')
export class NewNumberBills extends LitElement {
  @property({ attribute: 'card-id' }) cardId = '';
  /** The revision of the card on the screen: another one reads again. */
  @property({ type: Number }) revision = 0;
  /** On the customer's card, where he has several people: whose number it is. */
  @property() name = '';
  /** The card around it says by itself that the number was changed: the row of the watch week. */
  @property({ type: Boolean }) watched = false;
  /** In the panel of one person: a box of its own, as on the customer's card, without the name that stands over it already. */
  @property({ type: Boolean, reflect: true }) box = false;
  /** CUSTOMER-CARD-RESIDENT-VIEW-2810: the server's answer, when whoever draws the row has it already (the customer's card reads all his people at
   * once): then the row asks nothing by itself. */
  @property({ attribute: false }) value?: BillsNewNumber | null;
  @state() private n: BillsNewNumber | null = null;
  @state() private failed = false;
  @state() private busy = false;
  @state() private error = '';
  /** Every reading and every answer of a write has its number: what was asked before a newer one is not taken. */
  private turn = 0;
  /** A reading was asked and did not answer yet. */
  private reading = false;
  /** The question is on the screen: a second press asks no second one. */
  private asking = false;

  static styles = [residentsCss, css`
    :host { display: contents; }
    .row { display: grid; grid-template-columns: calc(var(--sw-s-10) * 2) minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-ctl-h-lg); padding-block: var(--sw-s-1); font-size: var(--sw-fs-sm); line-height: 1.25; border-block-start: thin solid color-mix(in srgb, var(--sw-border) 60%, transparent); flex: none; }
    .row:focus { outline: none; }
    .k, small { color: var(--sw-text-2); }
    .k { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .v { min-inline-size: 0; overflow-wrap: anywhere; text-wrap: balance; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    small { display: block; font-size: inherit; font-weight: var(--sw-fw-regular); }
    .err { flex: none; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    /* on a small screen the card is as tall as the screen: the sentence says by itself that it is about bills, and with the whole width it takes fewer lines */
    @media (max-width: 45em), (max-height: 50em) {
      :host(:not([name], [box])) .row { padding-block: 0; }
      .row:not([data-new-number='failed'], [data-new-number='changed']) { grid-template-columns: minmax(0, 1fr) auto; }
      .row:not([data-new-number='failed'], [data-new-number='changed']) .k { display: none; }
    }
    :host(:is([name], [box])) .row { grid-template-columns: minmax(0, 1fr) auto; padding: var(--sw-s-2) var(--sw-s-3); border: 0; border-radius: var(--sw-r-md); background: var(--sw-surface-3); }
    :host(:is([name], [box])) .row:is([data-new-number='waiting'], [data-new-number='withdrawn']) { background: var(--sw-warning-soft); }
  `];

  protected willUpdate(changed: Map<string, unknown>) {
    if (changed.has('cardId')) {
      this.n = null;
      this.error = '';
      this.failed = this.reading = false;
      this.turn++;
    }
    if (this.value !== undefined) {
      if (changed.has('value') || changed.has('cardId')) [this.n, this.failed] = [this.value, false];
      return;
    }
    // the answer of a write already has the revision that the card around it reads now
    if ((changed.has('cardId') || changed.has('revision')) && !(this.n && this.n.revision === this.revision)) void this.read();
  }

  protected updated(changed: Map<string, unknown>) {
    if (changed.has('watched') && this.n && !this.reading) this.say(false); // the week is over, or began: the row came or went without a reading
  }

  /** Only that the number was changed: no bill is of the days before it. On the customer's card it is said in the person's own line. */
  private get changed() {
    return this.n && !this.watched && !this.name ? changedWords(this.n) : null;
  }

  private say(written: boolean, reading = false) {
    const shown = this.failed || !!(this.n && numberWords(this.n)) || !!this.changed;
    this.dispatchEvent(new CustomEvent<NewNumberSaid>('new-number', { detail: { reading, read: this.n, shown, written } }));
  }

  /** `written`: the revision that a write of here was answered with. The result is told only with a reading that has it. */
  private async read(again = false, written = 0): Promise<void> {
    const id = this.cardId;
    // the server answers whoever manages the residents of the building, has their page, and keeps the bills
    if (!id || !residentBillsOn() || !canAnywhere('tenants.manage') || !canOpen('#/tenants/residents') || !(canAnywhere('energy.bills') || canAnywhere('water.bills'))) return;
    const turn = ++this.turn;
    this.reading = true;
    this.say(false, true);
    try {
      const n = await newNumberOf(id);
      if (this.turn !== turn) return;
      // two readings at once share one answer, so this one can be from before the card moved
      if (n.revision < Math.max(this.revision, written) && !again) return await this.read(true, written);
      this.reading = this.failed = false;
      this.n = n;
    } catch (e) {
      if (this.turn !== turn) return;
      this.reading = false;
      this.n = null;
      this.failed = !(e instanceof ApiError && (e.status === 403 || e.status === 404)); // he may not see it, or residents get no bills here
    }
    this.say(written > 0 && !!this.n && this.n.revision >= written);
  }

  /** The row stays as it is until the answer, and the keyboard with it. */
  private async again() {
    const id = this.cardId;
    this.error = '';
    await this.read();
    if (this.cardId === id && !this.reading) await this.stay();
  }

  /** The pressed button went: the keyboard goes on from the one that came instead of it, or from the row. */
  private async stay() {
    await this.updateComplete;
    (this.renderRoot.querySelector<HTMLElement>('button') ?? this.renderRoot.querySelector<HTMLElement>('.row'))?.focus();
  }

  private async answer(n: BillsNewNumber, yes: boolean) {
    if (this.asking || this.busy) return;
    this.asking = true;
    const sure = await confirmDialog({ ...(yes ? askedToConfirm(n, Date.now()) : askedToWithdraw(n, Date.now())), focusCancel: true }).finally(() => (this.asking = false));
    if (!sure || this.cardId !== n.card_id) return;
    this.busy = true;
    this.error = '';
    try {
      const now = await (yes ? confirmNewNumber(n) : withdrawNewNumber(n));
      if (this.cardId !== n.card_id) return;
      if (this.value === undefined) await this.read(false, now.revision); // the row says the new state when it was read, and not before
      else { // the whole card is read again by whoever drew the row: here stands the server's answer of the write itself, which has the new revision
        this.turn++;
        this.n = now;
        this.say(true);
      }
    } catch (e) {
      if (this.cardId !== n.card_id) return;
      this.error = describeError(e);
      await this.read(); // somebody else wrote on the card, or it was written and the answer was lost: what is shown is what there is now
      if (this.n?.state === (yes ? 'confirmed' : 'withdrawn')) this.error = ''; // what was asked for is there, with the name of who said it
      if (this.value !== undefined) this.say(true);
    } finally {
      this.busy = false;
    }
    await this.stay();
  }

  render() {
    const { n } = this;
    const words = n && numberWords(n);
    const error = this.error ? html`<div class="err" role="alert">${this.error}</div>` : nothing;
    const { changed } = this;
    if (changed) {
      return html`<div class="row" data-new-number="changed"><span class="k">${changed.label}</span><span class="v">${changed.on}</span></div>${error}`;
    }
    if (!words || !n) {
      return this.failed ? html`<div class="row" data-new-number="failed"><span class="k">${this.name || tr('חשבונות ישנים')}</span><span class="v">${tr('המצב לא נטען')}</span>
        <button type="button" class="pill mini" @click=${() => void this.again()}>${tr('לנסות שוב')}</button></div>${error}` : error;
    }
    const act = n.may_confirm ? html`<button type="button" class="pill mini" data-number-confirm ?disabled=${this.busy} @click=${() => void this.answer(n, true)}>${tr('זה אותו דייר')}</button>`
      : n.may_withdraw ? html`<button type="button" class="pill mini" data-number-withdraw ?disabled=${this.busy} @click=${() => void this.answer(n, false)}>${tr('הסרת האישור')}</button>`
        : html`<span></span>`;
    return html`<div class="row" tabindex="-1" data-new-number=${n.state}>${this.name || this.box ? nothing : html`<span class="k">${tr('חשבונות ישנים')}</span>`}
      <span class="v">${this.name ? html`<bdi>${this.name}</bdi>: ` : nothing}${words.text}${words.more ? html`<small>${words.more}</small>` : nothing}</span>${act}</div>${error}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'new-number-bills': NewNumberBills;
  }
}
