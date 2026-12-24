import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-pager';
import '../components/sw-segmented';
import '../components/sw-skeleton';
import '../components/sw-state-panel';
import { ApiError, describeError } from '../api/client';
import { turnovers, type AccountRef, type TurnoverAsk, type TypedAsk, type UnitPerson } from '../api/customer-turnover';
import type { CustomerSame } from '../api/generated/wire-customer-doors';
import type { CustomerCard, CustomerHead, CustomerHolding } from '../api/generated/wire-customers';
import type { Turnover, TurnoverAccount, TurnoverIssue, TurnoverOpened, TurnoverPerson, TurnoverPreview, TurnoverUndone, TurnoverWho } from '../api/generated/wire-customer-turnover';
import { commandId } from '../api/request-id';
import { focusIfLost } from '../components/focus-return';
import { TabsModeController } from '../shell/tabs-mode';
import { addDays } from '../format/day-key';
import { tr } from '../i18n/msg/customer-turnover';
import { residentsCss } from '../tenants/residents-styles';
import type { Layout } from './base';
import type { Typed } from './doors';
import { customerCss } from './styles';
import type { TurnoverStart } from './turnover';
import { mayTurnOver } from './turnover-access';
import {
  accountsOfNext, askOf, changed as choiceWith, choosesAccounts, chosenAccounts, emptyDays, emptyUse, fixOfBlocker, following, freshChoice, hasLeft, idsOfSame, mayApprove, metersToRead, missingOf, needsReason, pageOf, problemsOf, readingOf, saidStart, stayOf,
  textsOf, together, turnoverOf, typedKey, typedOf, withAccount, withLeaving,
  type AskMeter, type Choice, type Empty, type Missing, type Problem, type Who,
} from './turnover-logic';
import { turnoverCss } from './turnover-styles';
import { accountHref, adviceText, amount, at, autoText, billHref, billState, day, emptyText, mediumIcon, mediumText, money, personText, placeLine, readingText, span } from './turnover-words';
import { own, placeText } from './words';

type Phase = 'loading' | 'error' | 'forbidden' | 'nowhere' | 'choose' | 'preview' | 'typed' | 'saved' | 'undone';
/** What was done, for whoever opened the dialog. It stays open and shows the result; `close` follows when the person is finished. */
type TurnoverDone = { kind: 'saved'; turnover: Turnover } | { kind: 'undone'; id: string };
/** The answers of a save after which only a new preview can say what is true now. */
const LOOK_AGAIN: readonly string[] = ['turnover_changed', 'turnover_blocked', 'turnover_missing', 'customer_same', 'request_reused'];
const MID_QUERY = '(max-width: 68.6875rem)';
/** A low screen: with something missing there is room for one person in a list. */
const LOW = '(max-height: 53.6875rem)';
const PHONE = '(max-width: 47.9375rem)'; // 767: shell/phone.ts

/**
 * CUSTOMER-TURNOVER-UI-2780 `<customer-turnover-dialog>`: one customer leaves a unit and the next one enters, in one action. Choose (the last
 * day, who enters and when), look at what will happen, approve; afterwards the drafts of the last bills and one undo.
 * `customerId`: who leaves. `unitId`: the unit (or the floor) that passes on. `start`: what another form already knows about who enters, read
 * once when the dialog opens. Events: `done` (TurnoverDone, after a save and after an undo)
 * and `close`. The server computes every figure and every sentence; this screen decides by `code` and shows `text`.
 */
@customElement('customer-turnover-dialog')
export class CustomerTurnoverDialog extends LitElement {
  @property({ type: Boolean }) open = false;
  @property() customerId = '';
  @property() unitId = '';
  @property({ attribute: false }) start: TurnoverStart | null = null;
  /** `undo`: opened from a card for a turnover that was made before, on the question before its undo. */
  @property() at: 'undo' | '' = '';
  @property({ reflect: true, attribute: 'data-layout' }) layout: Layout = 'wide';

  @state() private phase: Phase = 'loading';
  @state() private card: CustomerCard | null = null;
  @state() private stay: CustomerHolding | null = null;
  @state() private residents: readonly UnitPerson[] = [];
  /** Who shares the unit with whoever leaves, and stays. */
  @state() private others: readonly CustomerHead[] = [];
  /** New accounts with days that are over and on no bill, and the drafts made for them here (account -> bill). */
  @state() private byHand: readonly TurnoverOpened[] = [];
  @state() private made: Readonly<Record<string, string>> = {};
  private untold: Turnover | null = null;
  @state() private customers: readonly CustomerHead[] | 'loading' | 'error' = 'loading';
  @state() private choice: Choice = freshChoice('2000-01-02');
  @state() private startTouched = false;
  @state() private problems: readonly Problem[] = [];
  @state() private find = '';
  @state() private pages: Readonly<Record<string, number>> = {};
  @state() private view: TurnoverPreview | null = null;
  @state() private accepted = false;
  /** Why what was typed is far from the measurement, and what is being typed: by meter, as written. */
  @state() private reason = '';
  @state() private written: Readonly<Record<string, string>> = {};
  @state() private unread: readonly string[] = [];
  @state() private busy: '' | 'look' | 'save' | 'undo' | 'link' | 'bill' = '';
  /** A refusal that needs a word: what changed since, or what the server did not accept. */
  @state() private refusal = '';
  @state() private done: Turnover | null = null;
  @state() private undone: TurnoverUndone | null = null;
  @state() private askUndo = false;
  @state() private using = false; // the accounts behind the sum of the empty days are open
  @state() private hits: readonly CustomerSame[] = [];
  @state() private low = false;
  /** The confirmation of what is missing is not on the screen: with many meters and people it lies below the edge. */
  @state() private below = false;
  @state() private reading: Missing | null = null;
  private asked: TurnoverAsk | null = null;
  private requestId = '';
  private turn = 0;
  private widths: MediaQueryList[] = [];
  private readonly tabs = new TabsModeController(this, 'area');
  private watched: Element | null = null;
  private readonly sight = new IntersectionObserver((seen) => (this.below = (seen.at(-1)?.intersectionRatio ?? 1) < 0.9), { threshold: [0, 0.9] });
  private readonly onWidth = () => {
    this.layout = this.widths[1]?.matches ? 'phone' : this.widths[0]?.matches ? 'mid' : 'wide';
    this.low = !!this.widths[2]?.matches;
  };

  static styles = [residentsCss, customerCss, turnoverCss];

  connectedCallback() {
    super.connectedCallback();
    this.widths = [window.matchMedia(MID_QUERY), window.matchMedia(PHONE), window.matchMedia(LOW)];
    for (const w of this.widths) w.addEventListener('change', this.onWidth);
    this.onWidth();
  }

  disconnectedCallback() {
    for (const w of this.widths) w.removeEventListener('change', this.onWidth);
    this.watch(null);
    this.turn += 1;
    super.disconnectedCallback();
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (this.open && (changed.has('open') || changed.has('customerId') || changed.has('unitId'))) void this.load();
    else if (changed.has('open')) this.turn += 1;
  }

  private watch(tick: Element | null) {
    if (tick === this.watched) return;
    this.sight.disconnect();
    this.watched = tick;
    if (tick) this.sight.observe(tick);
  }

  protected updated(changed: Map<PropertyKey, unknown>) {
    this.watch(this.renderRoot.querySelector('[data-accept]'));
    if (!this.open) return;
    const stage = this.renderRoot.querySelector<HTMLElement>('.stage');
    // the pressed key is gone with its step: the reader (and the keyboard) goes on from the top of the new one
    if (changed.has('phase') && changed.get('phase') !== undefined) {
      stage?.focus({ preventScroll: true });
      if (this.layout === 'phone') stage?.scrollIntoView({ block: 'start' }); // a phone scrolls: a new step starts at its top
    } else if (this.refusal && changed.has('refusal')) this.bring('[data-refusal]'); // the key that was refused may stand far below it
    // a key that its own press took away (the undo and its question, a resident who was linked, a draft that was made)
    else if (['askUndo', 'view', 'made', 'busy'].some((k) => changed.has(k))) focusIfLost(this.renderRoot.querySelector<HTMLElement>('[data-undo-ask]') ?? stage);
  }

  /** The first thing to mend: a field that is marked, or the search of the customers (its input is in the shared field's own tree). */
  private mend() {
    const field = this.renderRoot.querySelector<HTMLElement>('[aria-invalid=true]') ?? this.renderRoot.querySelector('sw-field[data-find]')?.shadowRoot?.querySelector('input');
    field?.focus();
  }

  /** The reader and the screen go to a part of the step. */
  private bring(what: string) {
    const el = this.renderRoot.querySelector<HTMLElement>(what);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: 'start' });
  }

  // ------------------------------------------------------------------------------------------------ the steps

  private async load() {
    const my = ++this.turn;
    Object.assign(this, { card: null, stay: null, view: null, done: null, undone: null, refusal: '', busy: '', askUndo: false, hits: [], reading: null, pages: {}, find: '', customers: 'loading', problems: [], reason: '', written: {}, unread: [] });
    if (!mayTurnOver()) {
      this.phase = 'forbidden';
      return;
    }
    this.phase = 'loading';
    try {
      const [card, made] = await Promise.all([turnovers().card(this.customerId), turnovers().list(this.customerId)]);
      if (my !== this.turn) return;
      this.card = card;
      const stay = stayOf(card.holdings, this.unitId);
      if (stay) this.take(stay, turnoverOf(made, stay.id));
      else this.phase = 'nowhere';
    } catch (err) {
      if (my !== this.turn) return;
      this.refusal = describeError(err);
      this.phase = err instanceof ApiError && err.status === 403 ? 'forbidden' : 'error';
    }
  }

  private take(stay: CustomerHolding, made: Turnover | null) {
    this.stay = stay;
    const today = turnovers().today();
    this.choice = freshChoice(today, hasLeft(stay, today) ? stay.ends_on : null, this.start, (hasLeft(stay, today) && stay.ends_time) || '');
    this.startTouched = this.left || !!saidStart(this.start);
    this.done = made;
    this.phase = made && (made.starts_on || this.at === 'undo') ? 'saved' : 'choose';
    this.askUndo = this.at === 'undo' && !!made?.undo.possible;
    Object.assign(this, { residents: [], others: [], byHand: [], made: {} });
    if (made) void this.entered(made);
    if (stay.unit_id) {
      const my = this.turn;
      if (stay.running) turnovers().holders(stay.unit_id).then((all) => my === this.turn && (this.others = all.filter((c) => c.id !== this.customerId)), () => undefined);
      const his = new Set((this.card?.contacts ?? []).map((c) => c.card_id));
      turnovers().people(stay.unit_id).then((all) => my === this.turn && (this.residents = all.filter((p) => !his.has(p.id))), () => undefined); // without the list nobody is offered
    }
  }

  private get left(): boolean {
    return !!this.stay && hasLeft(this.stay, turnovers().today());
  }

  private set(more: Partial<Choice>) {
    const next = choiceWith(this.choice, more);
    this.choice = next.endsOn && !this.startTouched && ('endsOn' in more || 'endsTime' in more) ? choiceWith(next, following(next)) : next;
    if (this.problems.length) this.problems = problemsOf(this.choice);
  }

  private async needCustomers() {
    if (Array.isArray(this.customers)) return;
    this.customers = 'loading';
    try {
      this.customers = (await turnovers().customers()).filter((c) => c.id !== this.customerId);
    } catch {
      this.customers = 'error';
    }
  }

  /** Ask the server what would happen. `refusal` is kept when a save sent us here. */
  private async look(refusal = '') {
    if (!this.stay) return;
    this.problems = problemsOf(this.choice);
    if (this.problems.length) {
      this.phase = 'choose';
      void this.updateComplete.then(() => this.mend());
      return;
    }
    const my = ++this.turn;
    const ask = askOf(this.choice, this.stay.id, this.left);
    this.busy = 'look';
    this.refusal = refusal;
    try {
      const view = await turnovers().preview(this.customerId, ask);
      if (my !== this.turn) return;
      if (view.plan !== this.view?.plan || !this.requestId || refusal) this.requestId = commandId();
      Object.assign(this, { view, asked: ask, accepted: false, phase: 'preview', pages: {} });
      if (view.same.length) void this.askSame(view);
    } catch (err) {
      if (my !== this.turn) return;
      this.refusal = describeError(err);
      if (err instanceof ApiError && err.status === 403) this.phase = 'forbidden';
    } finally {
      if (my === this.turn) this.busy = '';
    }
  }

  private async save(e: MouseEvent) {
    // the second press of a double click on "preview" lands on this key: it approves nothing
    if (e.detail > 1 || this.busy || !this.view || !this.asked || !mayApprove(this.view, this.accepted, this.reason)) return;
    const my = ++this.turn;
    this.busy = 'save';
    this.refusal = '';
    try {
      const done = await turnovers().save(this.customerId, { ...this.asked, plan: this.view.plan, accept_missing: this.view.missing.length > 0 && this.accepted, client_request_id: this.requestId,
        ...(needsReason(this.view) ? { reason: this.reason.trim() } : {}) });
      if (my !== this.turn) return;
      Object.assign(this, { done, phase: 'saved', busy: '', stay: this.stay && { ...this.stay, running: false, ends_on: done.ends_on, ends_time: done.ends_time ?? null } });
      this.untold = done;
      const next = await this.entered(done);
      if (this.untold === done) this.tell(next);
    } catch (err) {
      if (my !== this.turn) return;
      this.busy = '';
      if (err instanceof ApiError && LOOK_AGAIN.includes(err.code)) return void this.look(describeError(err));
      this.refusal = describeError(err);
    }
  }

  /**
   * Who entered, found by this turnover on the cards of whoever holds the unit now: the answer of a save is told from the side of whoever left
   * and names nobody else. With it come the days that are over and on no bill (a turnover told late), which the automatic run never makes;
   * without an answer the sentence of the preview stays.
   */
  private async entered(t: Turnover): Promise<TurnoverWho | null> {
    if (!t.starts_on) return null;
    const my = this.turn;
    const known = this.view?.next?.id ? { id: this.view.next.id, name: this.view.next.name } : null;
    try {
      const cards = known ? [known] : this.stay?.unit_id ? (await turnovers().holders(this.stay.unit_id)).filter((c) => c.id !== this.customerId) : [];
      const all = await Promise.all(cards.map(async ({ id, name }) => ({ id, name, his: (await turnovers().list(id)).find((x) => x.id === t.id && x.side === 'entering') })));
      const hit = all.find((x) => x.his);
      if (my === this.turn) this.byHand = hit?.his?.opened.filter((o) => o.by_hand) ?? [];
      return hit ? { id: hit.id, name: hit.name } : known;
    } catch {
      return known;
    }
  }

  private async makeBill(o: TurnoverOpened) {
    if (!o.by_hand || this.busy) return;
    this.busy = 'bill';
    this.refusal = '';
    try {
      const { id } = await turnovers().bill({ medium: o.medium, id: o.account_id }, o.by_hand);
      this.made = { ...this.made, [o.account_id]: id };
    } catch (err) {
      this.refusal = describeError(err);
    } finally {
      this.busy = '';
    }
  }

  /** The place was left empty; who enters is chosen now. */
  private enterNext() {
    this.choice = freshChoice(turnovers().today(), this.done?.ends_on ?? null, null, this.done?.ends_time ?? '');
    Object.assign(this, { startTouched: true, problems: [], refusal: '', askUndo: false, view: null, phase: 'choose' });
  }

  private async undo() {
    if (!this.done || this.busy) return;
    const my = ++this.turn;
    this.busy = 'undo';
    this.refusal = '';
    try {
      const undone = await turnovers().undo(this.customerId, this.done.id);
      if (my !== this.turn) return;
      Object.assign(this, { undone, phase: 'undone', askUndo: false });
      this.tell();
      this.say({ kind: 'undone', id: undone.id });
    } catch (err) {
      if (my !== this.turn) return;
      this.askUndo = false;
      const why = err instanceof ApiError && err.code === 'turnover_kept' ? (err.body.details?.['why'] as TurnoverIssue[] | undefined) : undefined;
      if (why && this.done) this.done = { ...this.done, undo: { possible: false, why, permanent: [] } };
      else this.refusal = describeError(err);
    } finally {
      if (my === this.turn) this.busy = '';
    }
  }

  private say(detail: TurnoverDone) {
    this.dispatchEvent(new CustomEvent<TurnoverDone>('done', { detail, bubbles: true, composed: true }));
  }
  /** A save is told once: with who entered when that is found, and at the latest when the person goes on. */
  private tell(next: TurnoverWho | null = null) {
    if (this.untold) this.say({ kind: 'saved', turnover: { ...this.untold, next } });
    this.untold = null;
  }
  /** The server is asked to write (a save, an undo): the window stays until it answered, and nothing in it can be pressed. Left before that, the
   * card and the lists around it would keep what they had. */
  private get locked(): boolean {
    return this.busy === 'save' || this.busy === 'undo';
  }
  /** The way to a bill leaves the window. */
  private toBill(medium: TurnoverAccount['medium'], id: string, text: string, byHand = false) {
    if (this.locked) return html`<button type="button" class="pill mini" disabled>${text}</button>`;
    return html`<a class="pill mini" ?data-hand-bill=${byHand} href=${billHref(medium, id)} @click=${() => this.shut()}>${text}</a>`;
  }
  private shut() {
    this.tell();
    this.dispatchEvent(new CustomEvent('close'));
  }

  // ------------------------------------------------------------------------------------------------ "is it the same customer?"

  private async askSame(view: TurnoverPreview) {
    const my = this.turn;
    const cards = await Promise.all(view.same.map((s) => (s.id ? turnovers().card(s.id).catch(() => null) : null)));
    await import('./same-dialog');
    if (my !== this.turn) return;
    this.hits = view.same.map((s, i) => {
      const c = cards[i];
      return {
        id: s.id, energy_customer_id: s.energy_customer_id, card_id: null, name: s.name, customer_number: c?.billing?.customer_number ?? null, reasons: s.reasons as CustomerSame['reasons'], sure: true,
        can_link: !c?.billing?.closed, places: (c?.holdings ?? []).filter((h) => h.running), ...(c?.phone ? { phone: c.phone } : {}), ...(c?.tax_id ? { tax_id: c.tax_id } : {}),
      };
    });
  }

  /** '' : another customer; else the one it is. */
  private onSame(id: string) {
    const same = this.view?.same ?? [];
    this.hits = [];
    if (!id) this.set({ notSame: [...new Set([...this.choice.notSame, ...idsOfSame(same)])] });
    else if (same.some((s) => s.id === id)) {
      this.set({ who: 'known', customerId: id });
      void this.needCustomers();
    } else this.set({ billingId: id });
    void this.look();
  }

  private sameDialog() {
    const { name, phone, taxId } = this.choice;
    const typed: Typed = { name, phone, taxId, place: this.stay ? placeText(this.stay) : '' };
    return html`<customer-same-dialog .open=${this.hits.length > 0} .typed=${typed} .hits=${this.hits}
      @close=${(e: Event) => { e.stopPropagation(); this.hits = []; }} @answer=${(e: CustomEvent<{ id: string }>) => { e.stopPropagation(); this.onSame(e.detail.id); }}></customer-same-dialog>`;
  }

  // ------------------------------------------------------------------------------------------------ what is missing: the existing reading forms, or a resident's customer

  private async openReading(m: Missing) {
    await (m.medium === 'water' ? import('../water/meter-card') : import('../electricity/meter-readings'));
    this.reading = m;
  }
  /** After a manual reading the server is asked again: the figures and the plan are new. */
  private readingDone() {
    this.reading = null;
    void this.look();
  }

  private readingForm() {
    const m = this.reading;
    if (!m) return nothing;
    const stop = (e: Event) => e.stopPropagation();
    return m.medium === 'water'
      ? html`<water-meter-card .meterId=${m.meterId} canManage .readingAt=${m.manual?.read_at ?? ''} @reading-saved=${(e: Event) => { stop(e); this.readingDone(); }} @changed=${stop} @close=${(e: Event) => { stop(e); this.reading = null; }}></water-meter-card>`
      : html`<elec-reading-dialogs .meterId=${m.meterId} kind="reading" .presetWhen=${m.manual?.read_at ?? ''} @saved=${(e: Event) => { stop(e); this.readingDone(); }} @close=${(e: Event) => { stop(e); this.reading = null; }}></elec-reading-dialogs>`;
  }

  /** The resident becomes a contact of who leaves: saved on the card at once, and the preview is asked again. */
  private async link(cardId: string) {
    if (this.busy) return;
    this.busy = 'link';
    this.refusal = '';
    try {
      this.card = await turnovers().link(this.customerId, cardId);
      this.residents = this.residents.filter((p) => p.id !== cardId);
      this.busy = '';
      await this.look();
    } catch (err) {
      this.busy = '';
      this.refusal = describeError(err);
    }
  }

  // ------------------------------------------------------------------------------------------------ choosing

  private input(label: string, value: string, set: (v: string) => void, o: { ltr?: boolean; type?: string; error?: string; name: string; max?: string; min?: string; off?: boolean; most?: number }) {
    return html`<sw-field label=${label}><input data-field=${o.name} .value=${value} type=${o.type ?? 'text'} dir=${o.ltr ? 'ltr' : 'auto'} autocomplete="off" max=${o.max ?? nothing} min=${o.min ?? nothing} maxlength=${o.most ?? nothing} ?disabled=${o.off ?? false}
      aria-invalid=${o.error ? 'true' : nothing} aria-describedby=${o.error ? `err-${o.name}` : nothing} @input=${(e: Event) => set((e.target as HTMLInputElement).value)} />${o.error ? html`<span slot="message" class="err" id=${`err-${o.name}`}>${o.error}</span>` : nothing}</sw-field>`;
  }

  /** The keys of one list; `of` is the list, since two of them stand side by side. */
  private pager(id: string, at: { page: number; pages: number }, of: string) {
    return at.pages < 2 ? nothing : html`<sw-pager data-pager=${id} label=${of} .page=${at.page} .pages=${at.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.pages = { ...this.pages, [id]: e.detail.page })}></sw-pager>`;
  }
  private page<T>(id: string, all: readonly T[], per: number) {
    return pageOf(all, this.pages[id] ?? 1, this.layout === 'phone' ? Math.max(per, 4) : per);
  }

  private leaver() {
    const { choice: c, card, stay } = this;
    const gap = emptyDays(c);
    const bad = (p: Problem) => this.problems.includes(p);
    const starts = (more: Partial<Choice>) => { this.startTouched = true; this.set(more); };
    return html`<fieldset><legend>${tr('הלקוח היוצא')}</legend>
      <div class="well"><sw-avatar decorative name=${card?.name ?? ''} size="34"></sw-avatar><div class="tx"><b title=${card?.name ?? ''}>${card?.name}</b>
        <small>${[card?.billing ? tr('לקוח {n}', { n: card.billing.customer_number }) : '', stay?.starts_on ? tr('מחזיק במקום מ־{date}', { date: at(stay.starts_on, stay.starts_time) }) : ''].filter(Boolean).join(' · ')}</small></div></div>
      ${stay && !stay.unit_id ? html`<div class="note-box calm" data-whole><sw-icon name="floor" size="16"></sw-icon><span>${tr('מתחלפת כל הקומה, על כל היחידות שבה.')}</span></div>` : nothing}
      ${this.others.length ? html`<div class="note-box calm" data-others><sw-icon name="users" size="16"></sw-icon><span>${tr('מתחלף כאן רק הלקוח {name}. ביחידה נשארים גם: {names}.', { name: own(card?.name ?? ''), names: this.others.map((o) => own(o.name)).join(', ') })}</span></div>` : nothing}
      <div class="pairf hour">${this.input(tr('היום האחרון'), c.endsOn, (v) => this.set({ endsOn: v }), { name: 'ends', type: 'date', ltr: true, max: addDays(turnovers().today(), c.endsTime ? 0 : -1), off: this.left, error: bad('end') ? tr('בחרו תאריך.') : '' })}
        ${this.input(tr('עד שעה (רשות)'), c.endsTime, (v) => this.set({ endsTime: v }), { name: 'ends-time', type: 'time', ltr: true, off: this.left })}</div>
      ${c.who === 'none' ? nothing : html`<div class="pairf hour">${this.input(tr('היום הראשון של הלקוח הבא'), c.startsOn, (v) => starts({ startsOn: v }), { name: 'starts', type: 'date', ltr: true, min: !c.endsOn ? '' : c.endsTime ? c.endsOn : addDays(c.endsOn, 1), error: bad('start') ? tr('בחרו תאריך.') : bad('order') ? (c.endsTime || c.startsTime ? tr('הלקוח הבא נכנס לפני שהיוצא עזב.') : tr('היום הראשון חייב להיות אחרי היום האחרון.')) : '' })}
        ${this.input(tr('משעה (רשות)'), c.startsTime, (v) => starts({ startsTime: v }), { name: 'starts-time', type: 'time', ltr: true })}</div>`}
      ${this.left && this.done && !this.done.starts_on ? html`<div class="note-box calm" data-left><sw-icon name="info" size="16"></sw-icon><span>${tr('המקום פנוי מ־{date}. נשאר לבחור מי נכנס.', { date: c.endsTime ? at(c.endsOn, c.endsTime) : day(addDays(c.endsOn, 1)) })}</span><button type="button" class="pill mini" data-made @click=${() => (this.phase = 'saved')}>${tr('מה נעשה')}</button></div>`
        : gap ? html`<div class="note-box calm" data-gap><sw-icon name="calendar" size="16"></sw-icon><span>${this.nobodys(gap)}</span></div>`
          : html`<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${c.endsTime && c.who !== 'none' ? tr('היום מתחלק בשעה {time}: עד אז אצל היוצא, ומאז אצל הבא. קריאה אחת מסיימת אצל היוצא ומתחילה אצל הבא.', { time: c.endsTime }) : c.endsTime ? tr('החשבון הסופי מסתיים בשעה {time}.', { time: c.endsTime }) : tr('היום האחרון כלול בחשבון הסופי. בלי ימים ריקים, קריאה אחת מסיימת אצל היוצא ומתחילה אצל הבא.')}</span></div>`}
    </fieldset>`;
  }

  private nobodys(gap: Empty): string {
    return gap.from_time || gap.to_time ? tr('{span}: הצריכה בזמן הזה לא תהיה בחשבון של אף אחד.', { span: span(gap) })
      : tr('{days}: {span}. הצריכה בהם לא תהיה בחשבון של אף אחד.', { days: emptyText(gap.days), span: span(gap) });
  }

  private onWho(who: Who) {
    this.set({ who });
    if (who === 'known') void this.needCustomers();
  }

  private email() {
    return this.input(tr('דוא״ל לחשבונות (רשות)'), this.choice.email, (v) => this.set({ email: v }), { name: 'email', ltr: true });
  }

  private newcomer() {
    const c = this.choice;
    const company = c.kind === 'company';
    return html`<sw-segmented block label=${tr('סוג הלקוח')} .options=${[{ value: 'person', label: tr('אדם פרטי') }, { value: 'company', label: tr('עסק') }]} .value=${c.kind} @change=${(e: CustomEvent<{ value: string }>) => this.set({ kind: e.detail.value as Choice['kind'] })}></sw-segmented>
      ${this.input(company ? tr('שם העסק') : tr('שם'), c.name, (v) => this.set({ name: v }), { name: 'name', error: this.problems.includes('name') ? tr('חובה למלא שם.') : '' })}
      <div class="pairf">${this.input(tr('טלפון'), c.phone, (v) => this.set({ phone: v }), { name: 'phone', ltr: true })}
        ${this.input(company ? tr('ח.פ. או מספר עוסק') : tr('מספר זהות (רשות)'), c.taxId, (v) => this.set({ taxId: v }), { name: 'tax', ltr: true })}</div>
      ${company ? html`<div class="pairf">${this.email()}${this.input(tr('איש קשר לכרטיס דייר (רשות)'), c.residentName, (v) => this.set({ residentName: v }), { name: 'contact' })}</div>` : this.email()}`;
  }

  private known() {
    if (this.customers === 'loading') return html`<sw-skeleton variant="block" height="14rem"></sw-skeleton>`;
    if (this.customers === 'error') return html`<sw-state-panel state="error" bare compact heading=${tr('הלקוחות לא נטענו')} actionLabel=${tr('לנסות שוב')} @action=${() => void this.needCustomers()}></sw-state-panel>`;
    const q = this.find.trim().toLowerCase();
    const at = this.page('known', this.customers.filter((c) => !q || `${c.name} ${c.billing?.customer_number ?? ''} ${c.phone ?? ''}`.toLowerCase().includes(q)), this.layout === 'mid' ? 4 : 5);
    return html`<sw-field type="search" .value=${this.find} label=${tr('חיפוש לקוח')} placeholder=${tr('שם, מספר לקוח או טלפון')} data-find @input=${(e: Event) => { this.find = (e.target as HTMLInputElement).value; this.pages = { ...this.pages, known: 1 }; }}></sw-field>
      ${this.problems.includes('customer') ? html`<span class="err" role="alert">${tr('בחרו לקוח מהרשימה.')}</span>` : nothing}
      ${at.rows.length ? html`<div class="list" role="radiogroup" aria-label=${tr('הלקוח הבא')}>${at.rows.map((c) => html`<button type="button" class="well choice" role="radio" data-customer=${c.id} aria-checked=${c.id === this.choice.customerId ? 'true' : 'false'} @click=${() => this.set({ customerId: c.id })}>
          <span class="mark" aria-hidden="true"></span><div class="tx"><b title=${c.name}>${c.name}</b><small>${[c.billing ? tr('לקוח {n}', { n: c.billing.customer_number }) : tr('עוד בלי מספר לקוח'), c.phone ?? ''].filter(Boolean).join(' · ')}</small></div></button>`)}</div>`
        : html`<div class="none"><sw-icon name="search" size="22"></sw-icon><span>${tr('אין לקוחות שמתאימים לחיפוש.')}</span></div>`}
      ${this.pager('known', at, tr('הלקוח הבא'))}`;
  }

  /** Residents of the place who are nobody's: whoever is marked enters with the next customer. */
  private already() {
    if (!this.residents.length || this.choice.who === 'none') return nothing;
    const at = this.page('already', this.residents, this.choice.who === 'known' ? 1 : 2);
    const flip = (p: UnitPerson) => {
      const on = this.choice.contacts.includes(p.id);
      this.set({ contacts: on ? this.choice.contacts.filter((x) => x !== p.id) : [...this.choice.contacts, p.id], ...(!on && this.choice.who === 'new' && this.choice.kind === 'person' && !this.choice.name.trim() ? { name: p.name } : {}) });
    };
    return html`<div class="hd"><h3>${tr('כבר רשומים במקום')}</h3><span class="sp"></span>${this.pager('already', at, tr('כבר רשומים במקום'))}</div>
      <div class="list">${at.rows.map((p) => {
        const on = this.choice.contacts.includes(p.id);
        return html`<button type="button" class="well choice" data-resident=${p.id} aria-pressed=${on ? 'true' : 'false'} @click=${() => flip(p)}><sw-avatar decorative name=${p.name} size="28"></sw-avatar><div class="tx"><b title=${p.name}>${p.name}</b></div>
          <span class="tag ${on ? 'acc' : ''}">${on ? tr('נכנס עם הלקוח הבא') : tr('לצרף ללקוח הבא?')}</span></button>`;
      })}</div>`;
  }

  private choose() {
    const c = this.choice;
    const empty = this.stay?.unit_id ? tr('היחידה נשארת ריקה') : tr('הקומה נשארת ריקה');
    const options = [{ value: 'new', label: tr('לקוח חדש') }, { value: 'known', label: tr('לקוח קיים') }, ...(this.left ? [] : [{ value: 'none', label: empty }])];
    return html`${this.told()}<div class="two">${this.leaver()}
      <fieldset><legend>${tr('הלקוח הבא')}</legend>
        <sw-segmented block label=${tr('מי נכנס')} .options=${options} .value=${c.who} @change=${(e: CustomEvent<{ value: string }>) => this.onWho(e.detail.value as Who)}></sw-segmented>
        ${c.who === 'new' ? this.newcomer() : c.who === 'known' ? this.known() : html`<div class="note-box calm" data-empty><sw-icon name="info" size="16"></sw-icon><span>${tr('לא תיפתח קבוצת מונים חדשה, והצריכה לא תחויב עד שמישהו נכנס. אפשר להכניס את הלקוח הבא אחר כך, מהכרטיס של מי שעזב.')}</span></div>`}
        ${this.already()}</fieldset></div>`;
  }

  // ------------------------------------------------------------------------------------------------ what will happen

  private told() {
    return this.refusal ? html`<div class="issue bad" role="alert" tabindex="-1" data-refusal><sw-icon name="warning" size="18"></sw-icon><div class="say"><p>${this.refusal}</p></div></div>` : nothing;
  }

  /** The handover in one line. */
  private line(v: Pick<TurnoverPreview, 'ends_on' | 'starts_on' | 'ends_time' | 'starts_time'> & { out: string; into: string; empty: Pick<Empty, 'days'> & { from_time?: string | null; to_time?: string | null } | null; counted?: unknown }) {
    const days = v.empty?.days ?? 0;
    return html`<div class="over" data-over><div class="out"><small>${tr('הלקוח היוצא')}</small><b title=${v.out}>${v.out}</b><span class="when">${v.ends_time ? tr('עד {date}', { date: at(v.ends_on, v.ends_time) }) : tr('עד {date}, כולל', { date: day(v.ends_on) })}</span></div>
      <div class="gap" data-days=${days} @focusout=${this.onLeave}>${days ? html`<span>${v.empty?.from_time || v.empty?.to_time ? tr('זמן ריק') : emptyText(days)}</span>${v.counted ?? html`<span>${tr('בלי חשבון')}</span>`}` : nothing}</div>
      <div class="in ${v.starts_on ? '' : 'none-in'}"><small>${tr('הלקוח הבא')}</small><b title=${v.into}>${v.into || (v.starts_on ? tr('לקוח אחר') : tr('המקום נשאר ריק'))}</b><span class="when">${v.starts_on ? tr('מחויב מ־{date}', { date: at(v.starts_on, v.starts_time) }) : tr('אין חשבון')}</span></div></div>`;
  }

  /** What the empty days counted: a sum of electricity and one of water; behind it, when it holds several accounts, each by its name. */
  private used(v: TurnoverPreview) {
    const use = emptyUse(v.accounts);
    const sum = use.sums.map((s) => amount(s.quantity, s.unit).replace(' ', '\u00a0')).join(', ');
    const text = sum ? tr('{amount}, בלי חשבון', { amount: sum }) : tr('בלי חשבון');
    if (!use.many) {
      // one meter of a kind: what has no reading is said here, by its kind when the other one was read. Before the days are over nothing is missing
      const lacks = use.rows.filter((r) => r.quantity === null);
      const part = lacks.length > 0 && lacks.length < use.rows.length;
      if (!lacks.length || !(part || (v.empty?.to ?? '') < turnovers().today())) return html`<span>${text}</span>`;
      return html`<span>${text} · ${part ? `${mediumText(lacks[0]?.unit === 'm3' ? 'water' : 'energy')}: ` : ''}${tr('אין קריאה')}</span>`;
    }
    const list = this.page('uses', use.rows, 8);
    const label = v.empty?.from_time || v.empty?.to_time ? tr('זמן ריק') : tr('הצריכה בימים הריקים');
    return html`<button type="button" class="use" data-use aria-expanded=${this.using ? 'true' : 'false'} aria-controls="uses" @click=${() => (this.using = !this.using)}><span>${text}${use.silent ? html` · ${tr('חסרה קריאה')}` : nothing}</span><sw-icon name=${this.using ? 'chevronUp' : 'chevronDown'} size="16"></sw-icon></button>
      <div class="uses" id="uses" data-uses ?hidden=${!this.using}><div role="list" aria-label=${label}>${list.rows.map((r) => html`<div role="listitem"><sw-icon name=${mediumIcon(r.unit === 'm3' ? 'water' : 'energy')} size="16"></sw-icon><b>${r.name}</b><span class="nb">${r.quantity === null ? tr('אין קריאה') : amount(r.quantity, r.unit)}</span></div>`)}</div>${this.pager('uses', list, label)}</div>`;
  }

  /** The list of the empty days closes with Escape (the window stays), with a press elsewhere and when the keyboard goes on. */
  private readonly onUseKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !this.using) return;
    e.stopPropagation();
    this.using = false;
    this.renderRoot.querySelector<HTMLElement>('[data-use]')?.focus();
  };
  private readonly onLeave = (e: FocusEvent) => {
    const to = e.relatedTarget;
    if (this.using && to instanceof Node && !(e.currentTarget as HTMLElement).contains(to)) this.using = false;
  };
  private readonly onPress = (e: Event) => {
    if (this.using && !e.composedPath().some((x) => x instanceof Element && x.matches('.gap'))) this.using = false;
  };

  private blocker(b: TurnoverIssue) {
    const fix = fixOfBlocker(b.code);
    const back = (text: string) => html`<button type="button" class="pill mini" data-fix=${fix} @click=${() => (this.phase = 'choose')}>${text}</button>`;
    const out = (href: string, text: string) => html`<a class="pill mini" data-fix=${fix} href=${href} target="_blank" rel="noopener">${text}</a>`;
    const m = b.medium ?? 'energy';
    const again = this.again();
    const act = fix === 'dates' ? back(tr('שינוי תאריכים')) : fix === 'same' ? html`<button type="button" class="pill mini" data-fix="same" @click=${() => this.view && void this.askSame(this.view)}>${tr('השוואה')}</button>`
      : fix === 'bill' || fix === 'draft' ? html`${b.bill_id ? out(billHref(m, b.bill_id), fix === 'draft' ? tr('לטיוטה') : tr('פתיחת החשבון')) : nothing}${again}${back(tr('שינוי תאריכים'))}` : fix === 'account' ? html`${b.account_id ? out(accountHref(m, b.account_id), tr('פתיחת קבוצת המונים')) : nothing}${again}`
      : fix === 'enter' ? html`<button type="button" class="pill mini" data-fix="enter" @click=${() => void this.load()}>${tr('טעינה מחדש')}</button>` : fix === 'accounts' ? nothing : back(tr('חזרה לבחירה'));
    return html`<div class="issue bad" data-blocker=${b.code}><sw-icon name="lock" size="18"></sw-icon><div class="say"><p>${b.text}</p><p class="do">${adviceText(fix)}</p></div><div class="keys">${act}</div></div>`;
  }

  /** After something was put right elsewhere the same choices are checked again. */
  private again() {
    return html`<button type="button" class="pill mini" data-again ?disabled=${!!this.busy} @click=${() => void this.look()}>${tr('בדיקה שוב')}</button>`;
  }

  private lack(m: Missing) {
    const known = m.same ? this.view?.resident?.known.find((k) => k.card_id === m.cardId) : undefined;
    const keys = m.same
      ? html`<button type="button" class="pill mini" data-same-card=${m.cardId} ?disabled=${!!this.busy} @click=${() => { this.set({ resident: 'linked', residentId: m.cardId }); void this.look(); }}>${tr('זה אותו אדם')}</button>
          <button type="button" class="pill mini" data-no-card ?disabled=${!!this.busy} @click=${() => { this.set({ resident: 'none' }); void this.look(); }}>${tr('בלי כרטיס דייר')}</button>`
      : m.cardId
      ? html`<button type="button" class="pill mini" data-link="leaving" ?disabled=${!!this.busy} @click=${() => void this.link(m.cardId)}>${tr('שיוך ללקוח היוצא')}</button>
          ${this.choice.who === 'none' ? nothing : html`<button type="button" class="pill mini" data-link="entering" ?disabled=${!!this.busy} @click=${() => { this.set({ contacts: [...this.choice.contacts, m.cardId] }); void this.look(); }}>${tr('שיוך ללקוח הבא')}</button>`}`
      : m.opens ? html`<a class="pill mini" href=${'bill' in m.opens ? billHref(m.medium, m.opens.bill) : accountHref(m.medium, m.opens.account)} target="_blank" rel="noopener">${'bill' in m.opens ? tr('לטיוטה') : tr('פתיחת קבוצת המונים')}</a>${this.again()}`
      : m.differs ? html`<button type="button" class="pill mini" data-mend-reading ?disabled=${!!this.busy} @click=${() => this.toMeters()}><sw-icon name="edit" size="14"></sw-icon>${tr('תיקון מה שהוקלד')}</button>`
      : m.manual ? html`<button type="button" class="pill mini" data-manual=${m.meterId} ?disabled=${this.locked} @click=${() => void this.openReading(m)}><sw-icon name="edit" size="14"></sw-icon>${tr('קריאה ידנית')}</button>` : nothing;
    return html`<div class="issue" data-missing=${m.key}><sw-icon name=${m.cardId ? 'phone' : 'warning'} size="18"></sw-icon><div class="say">${m.texts.map((t) => html`<p>${t}</p>`)}${known ? html`<p class="do">${placeText({ ...known, label: known.unit_label, floor_name: null })}</p>` : nothing}</div><div class="keys">${keys}</div></div>`;
  }

  /** An account passes on, or stays; what was read on the meters goes with it. */
  private pass(ref: AccountRef, on: boolean) {
    const v = this.view;
    if (!v) return;
    const accounts = withAccount(this.choice.accounts ?? chosenAccounts(v), ref, on);
    this.set({ accounts, typed: typedOf(this.choice.typed, v, accounts) });
    void this.look();
  }

  private outAccount(a: TurnoverAccount, picks: boolean, stuck: boolean): TemplateResult {
    const f = a.final;
    const ref: AccountRef = { medium: a.medium, id: a.id };
    const closing = a.meters.map((m) => readingText(m.closing, a.medium === 'water' ? 'm3' : 'kWh')).join(', ');
    const pick = picks ? html`<sw-checkbox labelHidden label=${tr('קבוצת המונים {name} עוברת', { name: a.name })} .checked=${a.chosen} ?disabled=${!!this.busy} data-account=${a.id}
      @change=${(e: CustomEvent<{ checked: boolean }>) => { this.pass(ref, e.detail.checked); }}></sw-checkbox>` : nothing;
    return html`<div class="well" data-final=${a.id} ?data-off=${!a.chosen}>${pick}<sw-icon name=${mediumIcon(a.medium)} size="18"></sw-icon><div class="tx"><b title=${a.name}>${a.name}</b>
        ${!a.chosen ? html`<small>${tr('נשאר אצל הלקוח היוצא')}</small>` : f ? html`<small>${span(f.period)} · <span class="nb">${amount(f.quantity, f.unit)}</span></small><small title=${closing}>${a.replaces.length ? tr('במקום הטיוטה של {span}', { span: span(a.replaces[0]?.period ?? f.period) }) : tr('קריאת סיום: {value}', { value: closing || tr('אין קריאה') })}${this.typedText(a, 'closing')}</small>`
          : html`<small>${a.paused ? tr('מושהית. נסגרת בלי חשבון סופי') : stuck ? tr('עוד לא חושב') : tr('אין ימים לחייב')}</small>`}</div>
      ${f ? html`<div class="side"><span class="sum num">${money(f.total)}</span><span class="tag warn">${tr('טיוטה')}</span></div>` : nothing}</div>`;
  }

  /** The first day of an account, and the hour when the turnover is inside it. */
  private from(first: string): string {
    const t = this.phase === 'saved' ? this.done : this.view;
    return at(first, t?.starts_on === first ? t.starts_time : null);
  }

  private inAccount(a: TurnoverAccount): TemplateResult {
    const o = a.opens;
    const his = a.continues;
    if (his) {
      return html`<div class="well" data-continues=${his.account_id}><sw-icon name=${mediumIcon(a.medium)} size="18"></sw-icon><div class="tx"><b title=${his.name}>${his.name}</b><small>${tr('ממשיך עם קבוצת המונים הקיימת')} · ${tr('חשבונות מ־{date}', { date: this.from(his.first_period_start) })}</small></div>
        <span class="tag">${autoText(his.auto_mode)}</span></div>`;
    }
    if (!o) return html``;
    const opening = a.meters.map((m) => readingText(m.opening, a.medium === 'water' ? 'm3' : 'kWh')).join(', ');
    return html`<div class="well" data-opens=${a.id}><sw-icon name=${mediumIcon(a.medium)} size="18"></sw-icon><div class="tx"><b title=${o.name}>${o.name}</b><small title=${o.tariff_name}>${tr('חשבונות מ־{date}', { date: this.from(o.first_period_start) })} · ${o.tariff_name}</small>
      <small title=${opening}>${tr('קריאת פתיחה: {value}', { value: opening || tr('אין קריאה') })}${this.typedText(a, 'opening')}</small></div><span class="tag">${autoText(o.auto_mode)}</span></div>`;
  }

  /** What was typed beside what was measured. */
  private typedText(a: TurnoverAccount, side: TypedAsk['side']): string {
    const said = a.meters.flatMap((m) => { const x = m.typed?.[side]; return x ? [amount(x.value, a.medium === 'water' ? 'm3' : 'kWh')] : []; });
    return said.length ? ` · ${tr('הוקלד: {value}', { value: said.join(', ') })}` : '';
  }

  // ------------------------------------------------------------------------------------------------ what is written on the meters

  private toMeters() {
    this.written = Object.fromEntries(this.choice.typed.map((x) => [typedKey(x), x.value]));
    Object.assign(this, { unread: [], refusal: '', phase: 'typed' });
  }

  private typedDone() {
    const v = this.view;
    if (!v || this.busy) return;
    const all = metersToRead(v).map((m) => ({ m, value: readingOf(this.written[m.key] ?? '') }));
    this.unread = all.filter((x) => x.value === null).map((x) => x.m.key);
    if (this.unread.length) {
      const first = all.findIndex((x) => x.value === null);
      this.pages = { ...this.pages, typed: Math.floor(first / this.typedPer) + 1 };
      return void this.updateComplete.then(() => this.mend());
    }
    this.set({ typed: all.flatMap(({ m, value }) => (value ? [{ medium: m.medium, meter_id: m.meterId, side: m.side, value }] : [])) });
    this.reason = '';
    void this.look();
  }

  private get typedPer(): number {
    return this.layout === 'phone' ? 6 : 4;
  }

  private typedRow(m: AskMeter) {
    const v = this.view;
    const unit = m.medium === 'water' ? 'm3' as const : 'kWh' as const;
    const bad = this.unread.includes(m.key);
    const when = !v ? '' : m.side === 'closing' ? (v.ends_time ? at(v.ends_on, v.ends_time) : tr('סוף היום {date}', { date: day(v.ends_on) })) : v.starts_time ? at(v.starts_on ?? '', v.starts_time) : tr('תחילת היום {date}', { date: day(v.starts_on ?? '') });
    return html`<div class="well" data-meter=${m.key}><sw-icon name=${mediumIcon(m.medium)} size="18"></sw-icon><div class="tx"><b title=${m.name}>${m.name}</b><small>${when}</small><small>${tr('המדידה: {value}', { value: readingText(m.measured, unit) })}</small></div>
      <div class="read">${this.input(unit === 'm3' ? tr('על המונה, במ״ק') : tr('על המונה, בקוט״ש'), this.written[m.key] ?? '', (x) => { this.written = { ...this.written, [m.key]: x }; this.unread = this.unread.filter((k) => k !== m.key); },
        { name: `read-${m.key}`, ltr: true, error: bad ? tr('כתבו מספר, למשל 1234.5') : '' })}</div></div>`;
  }

  private meters() {
    const v = this.view;
    if (!v) return nothing;
    const rows = pageOf(metersToRead(v), this.pages['typed'] ?? 1, this.typedPer);
    return html`${this.told()}<div class="hd"><h3>${tr('מה כתוב על המונים')}</h3><span class="sp"></span>${this.pager('typed', rows, tr('מה כתוב על המונים'))}</div>
      <p class="dim">${tr('רשות. החשבון הוא לפי המדידה, והמספר שתקלידו נבדק מולה. אם ההפרש גדול צריך לכתוב סיבה.')}</p>
      <div class="list" data-typed>${rows.rows.map((m) => this.typedRow(m))}</div>`;
  }

  /** The clock was moved back that night, so the hour came twice. */
  private whichHour(v: TurnoverPreview) {
    if (!v.twice?.length) return nothing;
    const one = together(this.choice);
    const ask = one ? v.twice.slice(0, 1) : v.twice;
    return html`${ask.map((which) => {
      const ends = which === 'ends_time';
      const later = ends ? this.choice.endsLater : this.choice.startsLater;
      const pick = (second: boolean) => {
        if (second === later || this.busy) return;
        this.set({ ...(ends || one ? { endsLater: second } : {}), ...(!ends || one ? { startsLater: second } : {}) });
        void this.look();
      };
      return html`<div class="note-box calm" role="group" aria-label=${tr('איזו מהשעות')} data-twice=${which}><sw-icon name="clock" size="16"></sw-icon><span>${tr('השעה {time} הייתה פעמיים באותו לילה, כי השעון הוזז אחורה. לאיזו מהן הכוונה?', { time: (ends ? v.ends_time : v.starts_time) ?? '' })}</span>
        <button type="button" class="pill mini" data-hour="first" aria-pressed=${later ? 'false' : 'true'} ?disabled=${!!this.busy} @click=${() => pick(false)}>${tr('הראשונה')}</button>
        <button type="button" class="pill mini" data-hour="second" aria-pressed=${later ? 'true' : 'false'} ?disabled=${!!this.busy} @click=${() => pick(true)}>${tr('השנייה')}</button></div>`;
    })}`;
  }

  private person(p: TurnoverPerson): TemplateResult {
    const v = this.view;
    const goes = p.side === 'leaving' && p.action !== 'stay';
    const flip = p.side === 'leaving' && v ? html`<button type="button" class="pill mini" data-person-flip=${p.card_id} ?disabled=${!!this.busy} aria-label=${goes ? tr('{name}: להשאיר', { name: p.name }) : tr('{name}: לנתק', { name: p.name })}
      @click=${() => { this.set({ leaving: withLeaving(v, p.card_id, !goes) }); void this.look(); }}>${goes ? tr('להשאיר') : tr('לנתק')}</button>`
      : p.side === 'entering' && this.choice.resident === 'linked' && p.card_id === this.choice.residentId ? html`<button type="button" class="pill mini" data-unlink=${p.card_id} ?disabled=${!!this.busy}
      @click=${() => { this.set({ resident: 'proposed', residentId: '' }); void this.look(); }}>${tr('ביטול השיוך')}</button>` : nothing;
    return html`<div class="well" data-person=${p.card_id} data-action=${p.action}><sw-avatar decorative name=${p.name} size="28"></sw-avatar><div class="tx"><b title=${p.name}>${p.name}</b></div>
      <span class="tag ${goes ? 'warn' : p.action === 'start' || p.action === 'add_unit' ? 'ok' : ''}">${personText(p, v?.starts_on ?? null)}</span>${flip}</div>`;
  }

  /** TURNOVER-HOUR-AND-CARD-2800: the resident card that is made for who enters, unless the person says no. */
  private residentCard(v: TurnoverPreview): TemplateResult | null {
    const makes = v.resident?.action === 'make';
    if (!v.next || (!makes && this.choice.resident !== 'none')) return null;
    const name = (makes && v.resident?.name) || v.next.name;
    const from = v.starts_on ? day(v.starts_on) : '';
    return html`<div class="well" data-card=${makes ? 'make' : 'none'} ?data-off=${!makes}><sw-checkbox labelHidden label=${tr('לפתוח כרטיס דייר ל{name}', { name: own(name) })} .checked=${makes} ?disabled=${!!this.busy}
        @change=${(e: CustomEvent<{ checked: boolean }>) => { this.set({ resident: e.detail.checked ? 'proposed' : 'none' }); void this.look(); }}></sw-checkbox><div class="tx"><b title=${name}>${name}</b>
        <small class="said">${!makes ? tr('בלי כרטיס דייר') : v.resident?.with_phone ? tr('אפשר להתחבר לאפליקציה עם הטלפון הזה מ־{date}', { date: from }) : tr('בלי טלפון, ולכן בלי אפליקציה')}</small></div>
      ${makes ? html`<span class="tag ok">${tr('כרטיס חדש')}</span>` : nothing}</div>`;
  }

  private preview() {
    const v = this.view;
    if (!v) return nothing;
    const tight = this.layout !== 'phone' && v.blockers.length + v.missing.length > 0 && (this.low || v.blockers.length > 0 || !!v.twice);
    const missing = missingOf(v);
    const told = textsOf(v.notes);
    const full = tight || (this.layout === 'mid' && missing.length > 0); // what is said and what is missing share one screen that does not scroll
    const out = this.page('out', v.accounts, 2);
    const next = accountsOfNext(v);
    const into = this.page('in', next, 2);
    const opens = next.some((a) => a.opens);
    const folk = (side: TurnoverPerson['side']) => this.page(side, v.people.filter((p) => p.side === side), tight || (full && told.length) ? 1 : 2);
    const gone = folk('leaving');
    const card = this.residentCard(v);
    const come = this.page('entering', [...(card ? [card] : []), ...v.people.filter((p) => p.side === 'entering').map((p) => this.person(p))], tight || (full && told.length) ? 1 : 2);
    const stops = this.page('stops', v.blockers, 1);
    const lacks = this.page('lacks', missing, this.layout === 'mid' && missing.length > 2 ? 1 : 2);
    const permanent = textsOf(v.permanent);
    const first = full && permanent.length > 0;
    const notes = full ? this.page('notes', [permanent.join(' '), ...told].filter(Boolean), 1) : this.page('notes', told, 2); // what is not undone comes first
    return html`${this.told()}${this.line({ ends_on: v.ends_on, starts_on: v.starts_on, ends_time: v.ends_time, starts_time: v.starts_time, out: v.customer.name, into: v.next?.name ?? '', empty: v.empty, counted: this.used(v) })}
      ${this.whichHour(v)}
      ${v.blockers.length ? html`<div class="before" role="group" aria-label=${tr('מה עוצר את ההחלפה')}>${stops.rows.map((b) => this.blocker(b))}${this.pager('stops', stops, tr('מה עוצר את ההחלפה'))}</div>` : nothing}
      <div class="two"><section class="col" aria-label=${tr('הלקוח היוצא')}><div class="hd"><h3>${tr('חשבון סופי')}</h3>${v.accounts.length ? html`<span class="tag warn">${tr('טיוטה')}</span>` : nothing}<span class="sp"></span>${metersToRead(v).length ? html`<button type="button" class="pill mini" data-read-meters ?disabled=${!!this.busy} @click=${() => this.toMeters()}><sw-icon name="edit" size="14"></sw-icon>${tr('קריאה מהמונה')}</button>` : nothing}${this.pager('out', out, tr('חשבון סופי'))}</div>
          ${v.accounts.length ? html`<p class="dim">${tr('נשמר כטיוטה, ולא נשלח עד שאדם בודק ומפיק אותו.')}</p><div class="list">${out.rows.map((a) => this.outAccount(a, choosesAccounts(v), v.blockers.length > 0))}</div>` : html`<p class="dim">${tr('אין ללקוח קבוצות מונים במקום הזה.')}</p>`}
          ${gone.rows.length ? html`<div class="hd"><h3>${tr('באפליקציה')}</h3><span class="sp"></span>${this.pager('leaving', gone, `${tr('באפליקציה')}, ${tr('הלקוח היוצא')}`)}</div><div class="list">${gone.rows.map((p) => this.person(p))}</div>` : nothing}</section>
        <section class="col" aria-label=${tr('הלקוח הבא')}><div class="hd"><h3>${next.length && !opens ? tr('קבוצות מונים') : tr('קבוצות מונים חדשות')}</h3><span class="sp"></span>${this.pager('in', into, next.length && !opens ? tr('קבוצות מונים') : tr('קבוצות מונים חדשות'))}</div>
          ${into.rows.length ? html`<p class="dim">${opens ? tr('אותם מונים ואותו מחיר, מקריאת יום הכניסה.') : tr('אותם מונים. לא נפתחת קבוצה שנייה.')}</p><div class="list">${into.rows.map((a) => this.inAccount(a))}</div>` : html`<p class="dim">${v.next ? tr('לא נפתחת קבוצת מונים חדשה.') : tr('אין לקוח בא, ולכן לא נפתחת קבוצת מונים חדשה.')}</p>`}
          ${come.rows.length ? html`<div class="hd"><h3>${tr('באפליקציה')}</h3><span class="sp"></span>${this.pager('entering', come, `${tr('באפליקציה')}, ${tr('הלקוח הבא')}`)}</div><div class="list">${come.rows}</div>` : nothing}</section></div>
      ${permanent.length || missing.length || notes.rows.length ? html`<div class="before" role="group" aria-label=${tr('לפני האישור')} tabindex="-1" data-before>
        ${permanent.length && !full ? html`<div class="note-box calm" data-permanent><sw-icon name="info" size="16"></sw-icon><span>${permanent.join(' ')}</span></div>` : nothing}
        ${notes.rows.length ? html`<div class="note-box calm" data-notes ?data-permanent=${first && notes.page === 1}><sw-icon name=${first && notes.page === 1 ? 'info' : 'users'} size="16"></sw-icon><span>${notes.rows.join(' ')}</span>${this.pager('notes', notes, tr('הערות'))}</div>` : nothing}
        ${lacks.rows.map((m) => this.lack(m))}
        ${needsReason(v) ? html`<div class="why">${this.input(tr('הסיבה להפרש'), this.reason, (x) => (this.reason = x), { name: 'reason', most: 300 })}</div>` : nothing}
        ${missing.length ? html`<div class="row"><sw-checkbox data-accept label=${tr('ראיתי מה חסר, ואפשר להמשיך כך')} .checked=${this.accepted} ?disabled=${!!this.busy || v.blockers.length > 0} @change=${(e: CustomEvent<{ checked: boolean }>) => (this.accepted = e.detail.checked)}></sw-checkbox><span class="sp"></span>${this.pager('lacks', lacks, tr('מה חסר'))}</div>` : nothing}</div>` : nothing}`;
  }

  // ------------------------------------------------------------------------------------------------ after it was done

  private saved() {
    const t = this.done;
    if (!t) return nothing;
    const v = this.view;
    const gap = t.starts_on ? emptyDays({ endsOn: t.ends_on, endsTime: t.ends_time ?? '', startsOn: t.starts_on, startsTime: t.starts_time ?? '', who: 'known' }) : null;
    const opened = v ? accountsOfNext(v) : [];
    const kept = !t.undo.possible;
    return html`${this.told()}<div class="note-box good" role="status" data-saved><sw-icon name="check" size="16"></sw-icon><span>${t.starts_on ? tr('ההחלפה נשמרה.') : tr('העזיבה נשמרה, והמקום פנוי.')}</span></div>
      ${this.line({ ends_on: t.ends_on, starts_on: t.starts_on, ends_time: t.ends_time, starts_time: t.starts_time, out: t.customer?.name ?? this.card?.name ?? '', into: v?.next?.name ?? '', empty: gap })}
      ${t.reason ? html`<div class="note-box calm" data-reason><sw-icon name="edit" size="16"></sw-icon><span>${tr('הקריאה שהוקלדה הייתה רחוקה מהמדידה. הסיבה שנכתבה: {reason}', { reason: own(t.reason) })}</span></div>` : nothing}
      <div class="two"><section class="col"><div class="hd"><h3>${tr('חשבון סופי')}</h3></div>
          ${t.finals.length ? html`<p class="dim">${tr('הטיוטה מחכה לבדיקה ולהפקה במסך החשבונות.')}</p><div class="list">${t.finals.map((b) => html`<div class="well" data-bill=${b.bill_id}><sw-icon name=${mediumIcon(b.medium)} size="18"></sw-icon><div class="tx"><b>${mediumText(b.medium)}</b><small class="owes">${span(b.period)}${b.total ? html` · <span class="num nb">${money(b.total)}</span>` : nothing}</small></div>
              <span class="tag ${b.state === 'draft' ? 'warn' : ''}">${billState(b.state)}</span>${b.state ? this.toBill(b.medium, b.bill_id, b.state === 'draft' ? tr('לטיוטה') : tr('לחשבון')) : nothing}</div>`)}</div>` : html`<p class="dim">${v?.accounts.some((a) => a.final?.bill_id) ? tr('החשבון הסופי כבר קיים.') : tr('לא נוצר חשבון סופי.')}</p>`}</section>
        <section class="col"><div class="hd"><h3>${tr('הלקוח הבא')}</h3></div>
          ${!t.starts_on ? html`<p class="dim">${tr('עוד לא נבחר מי נכנס.')}</p>${this.left ? html`<div><button type="button" class="pill" data-enter ?disabled=${this.locked} @click=${() => this.enterNext()}>${tr('בחירת הלקוח הבא')}</button></div>` : nothing}`
            : html`${opened.length ? html`<div class="list">${opened.map((a) => this.inAccount(a))}</div>` : html`<p class="dim">${v ? tr('לא נפתחת קבוצת מונים חדשה.') : tr('קבוצות המונים שנפתחו נמצאות בכרטיס של הלקוח שנכנס.')}</p>`}${this.late()}`}</section></div>
      <div class="before" data-undo-box>${kept ? html`<div class="note-box calm" data-kept><sw-icon name="lock" size="16"></sw-icon><span>${tr('אי אפשר לבטל את ההחלפה.')} ${textsOf(t.undo.why).join(' ')}</span></div>`
        : this.askUndo ? html`<div class="issue" role="group" aria-label=${tr('ביטול ההחלפה')} data-undo-ask><sw-icon name="history" size="18"></sw-icon><div class="say"><p class="do">${tr('לבטל את ההחלפה? הטיוטות וקבוצות המונים החדשות יימחקו, והמקום יחזור ללקוח היוצא.')}</p>${textsOf(t.undo.permanent).map((x) => html`<p>${x}</p>`)}</div>
            <div class="keys"><button type="button" class="pill mini" ?disabled=${this.busy === 'undo'} data-undo-no @click=${() => (this.askUndo = false)}>${tr('לא לבטל')}</button><button type="button" class="pill mini danger" data-undo-yes ?disabled=${this.busy === 'undo'} @click=${() => void this.undo()}>${tr('ביטול ההחלפה')}</button></div></div>`
          : html`<div class="note-box calm"><sw-icon name="history" size="16"></sw-icon><span>${tr('אפשר לבטל את ההחלפה כל עוד אף חשבון שלה לא הופק.')}</span><button type="button" class="pill mini danger" data-undo @click=${() => (this.askUndo = true)}>${tr('ביטול ההחלפה')}</button></div>`}</div>`;
  }

  /** The days of who entered that wait for a bill made by hand. */
  private late() {
    const said = this.byHand.length ? [] : (this.view?.missing ?? []).filter((m) => m.code === 'first_bill_by_hand');
    return html`${this.byHand.map((o) => {
      const bill = this.made[o.account_id];
      return html`<div class="issue" data-by-hand=${o.account_id}><sw-icon name=${mediumIcon(o.medium)} size="18"></sw-icon><div class="say"><p>${tr('אין עדיין חשבון לימים {span}: {name}.', { span: o.by_hand ? span(o.by_hand) : '', name: own(o.name) })}</p></div>
        <div class="keys">${bill ? this.toBill(o.medium, bill, tr('לטיוטה'), true) : html`<button type="button" class="pill mini" data-make-bill ?disabled=${!!this.busy} @click=${() => void this.makeBill(o)}>${tr('יצירת טיוטה')}</button>`}</div></div>`;
    })}${said.map((m) => html`<div class="issue" data-by-hand-said><sw-icon name="warning" size="18"></sw-icon><div class="say"><p>${m.text}</p></div></div>`)}`;
  }

  private over() {
    const lost = textsOf(this.undone?.not_restored ?? []);
    return html`<div class="note-box good" role="status" data-undone><sw-icon name="check" size="16"></sw-icon><span>${tr('ההחלפה בוטלה, והמקום חזר ל{name}.', { name: own(this.card?.name ?? '') })}</span></div>
      ${lost.length ? html`<div class="hd"><h3>${tr('מה לא חזר')}</h3></div><div class="rows">${lost.map((x) => html`<div class="note-box"><sw-icon name="warning" size="16"></sw-icon><span>${x}</span></div>`)}</div>` : nothing}`;
  }

  // ------------------------------------------------------------------------------------------------ the dialog

  /** The customer does not hold this unit: another of his places is a choice of the person, never a guess. */
  private nowhere() {
    const now = (this.card?.holdings ?? []).filter((h) => h.running);
    const label = (h: CustomerHolding) => (h.unit_id ? placeLine(h) : tr('כל הקומה: {place}', { place: placeLine(h) }));
    const hint = now.some((h) => !h.unit_id) ? tr('הלקוח מחזיק בכל הקומה. ההחלפה אפשרית רק לכל הקומה, ולא ליחידה אחת ממנה.') : now.length ? tr('בחרו באיזה מקום מתחלף הלקוח.') : tr('אין ללקוח עכשיו יחידה או קומה.');
    return html`<div class="center"><sw-state-panel state="empty" bare icon="floor" heading=${tr('הלקוח לא מחזיק במקום הזה')} hint=${hint}></sw-state-panel>
      ${now.length ? html`<sw-dropdown block dd-style=${this.tabs.ddStyle} dd-size=${this.tabs.ddSize} dd-ring=${this.tabs.ddRing} dd-panel=${this.tabs.ddPanel} label=${tr('המקום')} placeholder=${tr('בחירת מקום')} .items=${now.map((h) => ({ id: h.id, label: label(h) }))} @change=${(e: CustomEvent<{ id: string }>) => { const h = now.find((x) => x.id === e.detail.id); if (h) this.take(h, null); }}></sw-dropdown>` : nothing}</div>`;
  }

  private body() {
    switch (this.phase) {
      case 'loading': return html`<div class="two" data-loading aria-label=${tr('טעינה')}><sw-skeleton variant="block" height="18rem"></sw-skeleton><sw-skeleton variant="block" height="18rem"></sw-skeleton></div>`;
      case 'error': return html`<div class="center"><sw-state-panel state="error" bare heading=${tr('הפרטים לא נטענו')} hint=${this.refusal} actionLabel=${tr('לנסות שוב')} @action=${() => void this.load()}></sw-state-panel></div>`;
      case 'forbidden': return html`<div class="center" data-forbidden><sw-state-panel state="empty" bare forbidden icon="lock" heading=${tr('אין הרשאה להחלפת לקוח')} hint=${this.refusal || tr('ההחלפה דורשת ניהול דיירים בבניין, ניהול קבוצות מונים וצפייה בסכומים.')}></sw-state-panel></div>`;
      case 'nowhere': return this.nowhere();
      case 'choose': return this.choose();
      case 'preview': return this.preview();
      case 'typed': return this.meters();
      case 'saved': return this.saved();
      default: return this.over();
    }
  }

  private outcome() {
    const v = this.view;
    if (!v) return nothing;
    const finals = v.accounts.filter((a) => a.final && !a.final.bill_id).length;
    const opens = v.accounts.filter((a) => a.opens).map((a) => (a.medium === 'water' ? tr('קבוצת מוני מים') : tr('קבוצת מוני חשמל')));
    const tags = [...(finals ? [finals === 1 ? tr('טיוטת חשבון סופי') : tr('{n} טיוטות של חשבון סופי', { n: finals })] : []), ...(v.next && !v.next.id ? [tr('לקוח')] : []), ...(v.resident?.action === 'make' ? [tr('כרטיס דייר')] : []), ...opens];
    return html`<div class="sum">${tags.length ? html`<span>${tr('ייווצר:')}</span>${tags.map((t) => html`<span class="tag acc">${t}</span>`)}` : nothing}</div>`;
  }

  /** On a phone what is missing lies below the first screen, and elsewhere when there is much to show: while it holds the approval, the way to it stands beside the locked key. */
  private waits() {
    const v = this.view;
    if ((this.layout !== 'phone' && !this.below) || !v || v.blockers.length || !v.missing.length || this.accepted) return null;
    const n = missingOf(v).length;
    return html`<button type="button" class="issue waits" data-waits @click=${() => this.bring('[data-before]')}><sw-icon name="warning" size="18"></sw-icon><span class="say">${n === 1 ? tr('חסר דבר אחד. לצפייה ולאישור') : tr('חסרים {n} דברים. לצפייה ולאישור', { n })}</span></button>`;
  }

  private footer() {
    const close = html`<button type="button" class="pill" data-shut ?disabled=${this.locked} @click=${() => this.shut()}>${tr('סגירה')}</button>`;
    if (this.phase === 'choose') {
      return html`<div class="foot" slot="footer"><div class="sum"></div><div class="keys"><button type="button" class="pill" data-shut @click=${() => this.shut()}>${tr('ביטול')}</button>
        <button type="button" class="pill primary" data-look ?disabled=${!!this.busy} @click=${() => void this.look()}>${this.busy ? tr('מחשבים...') : tr('לתצוגה המקדימה')}</button></div></div>`;
    }
    if (this.phase === 'typed') {
      return html`<div class="foot" slot="footer"><div class="sum"></div><div class="keys"><button type="button" class="pill" data-back ?disabled=${!!this.busy} @click=${() => { this.refusal = ''; this.phase = 'preview'; }}>${tr('חזרה')}</button>
        <button type="button" class="pill primary" data-typed-done ?disabled=${!!this.busy} @click=${() => this.typedDone()}>${this.busy ? tr('מחשבים...') : tr('לתצוגה המקדימה')}</button></div></div>`;
    }
    if (this.phase === 'preview' && this.view) {
      const ok = !this.busy && mayApprove(this.view, this.accepted, this.reason);
      return html`<div class="foot" slot="footer">${this.waits() || this.outcome()}<div class="keys"><button type="button" class="pill" data-back ?disabled=${this.busy === 'save'} @click=${() => { this.refusal = ''; this.phase = 'choose'; }}>${tr('חזרה')}</button>
        <button type="button" class="pill primary" data-approve ?disabled=${!ok} @click=${(e: MouseEvent) => void this.save(e)}><sw-icon name="check" size="16"></sw-icon>${this.busy === 'save' ? tr('שומרים...') : this.view.next ? tr('אישור ההחלפה') : tr('אישור העזיבה')}</button></div></div>`;
    }
    return html`<div class="foot" slot="footer"><span class="sp"></span><div class="keys">${close}</div></div>`;
  }

  render() {
    if (!this.open) return nothing;
    // while the existing reading form is up this dialog steps aside: one dialog at a time, and the choices stay
    return html`${this.reading ? this.readingForm() : html`<sw-dialog open xl heading=${tr('החלפת לקוח')} subheading=${this.stay ? placeLine(this.stay) : ''} .locked=${this.locked} data-phase=${this.phase} @close=${(e: Event) => { e.stopPropagation(); this.shut(); }}>
        <div class="stage" tabindex="-1" aria-busy=${this.busy ? 'true' : 'false'} data-stage=${this.phase} @pointerdown=${this.onPress} @keydown=${this.onUseKey}>${this.body()}</div>${this.footer()}</sw-dialog>`}${this.hits.length ? this.sameDialog() : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-turnover-dialog': CustomerTurnoverDialog;
  }
}
