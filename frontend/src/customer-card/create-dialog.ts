import { LitElement, css, html, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-checkbox';
import '../components/sw-chip-choice';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-segmented';
import type { ChipChoiceChange } from '../components/sw-chip-choice';
import { checkedOf } from '../components/sw-checkbox-logic';
import { CUSTOMER_EMAIL } from '../components/customer-form';
import { dateInputLang } from '../api/day-format';
import { describeError } from '../api/client';
import { CUSTOMERS_MANAGE, holdsCustomers } from '../electricity/access';
import type { CustomerPreview } from '../api/generated/wire-customer-doors';
import { TabsModeController } from '../shell/tabs-mode';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import type { Layout } from './base';
import { accountsOf, savingCustomer, type Ask, type BillsSaid, type Medium } from './doors';
import type { DoorFloor, DoorSource, Made } from './door-source';
import { customerCss, formCss } from './styles';
import { accountsList, madeTags } from './door-parts';
import { canTurnover, turnoverDialog, turnoverNext, type TurnoverEnd } from './turnover';
import { own } from './words';

export type Where = 'one' | 'some' | 'floor' | 'none';
/** What the form is opened with. */
export interface DoorStart {
  kind?: 'company' | 'person';
  name?: string;
  phone?: string;
  tax_id?: string;
  email?: string;
  where?: Where;
  floor?: string;
  units?: readonly string[];
  from?: string;
}
type Text = 'name' | 'phone' | 'tax_id' | 'email' | 'customer_number' | 'address' | 'notes';
const EMPTY: Record<Text, string> = { name: '', phone: '', tax_id: '', email: '', customer_number: '', address: '', notes: '' };
type Holder = CustomerPreview['customers'][number];
/** A phone fills the form in three steps. */
const STEPS = 3;
const PREVIEW_MS = 300;

/**
 * CUSTOMER-CARD-2780 `<customer-create-dialog>`: a new customer from the electricity or the water bills. Who he is (every detail of the
 * customer form of before), and where: a unit, several, a whole floor, or no unit yet. Whoever is registered there is offered as the
 * customer; the meters of the place are offered an account. What one press makes is said beside it, and nothing is worked out here: the
 * server answers for the choices as they are now (`preview`), and asks about the same customer before it saves.
 * A unit that is taken says by whom before it is chosen, and choosing it goes on in the turnover: this form never ends another customer's stay.
 * Events: `saved` {made}, `turned` {id} (the customer who came in through the turnover), `close`.
 */
@customElement('customer-create-dialog')
export class CustomerCreateDialog extends LitElement {
  private readonly tabsMode = new TabsModeController(this, 'area');
  @property({ type: Boolean }) open = false;
  @property() door: 'electricity' | 'water' = 'electricity';
  @property({ attribute: false }) source!: DoorSource;
  @property({ attribute: false }) start: DoorStart = {};
  @property({ reflect: true, attribute: 'data-layout' }) layout: Layout = 'wide';
  @property({ type: Number }) step = 1;
  /** Asks "is it the same customer?"; the default is the dialog itself. */
  @property({ attribute: false }) ask?: Ask;
  @state() private kind: 'company' | 'person' = 'company';
  @state() private text = { ...EMPTY };
  @state() private more = false;
  @state() private buildings: readonly { id: string; name: string }[] = [];
  @state() private building = '';
  @state() private floors: readonly DoorFloor[] = [];
  @state() private where: Where = 'one';
  @state() private floor = '';
  @state() private picked: readonly string[] = [];
  @state() private from = '';
  @state() private together = false;
  @state() private him: ReadonlySet<string> = new Set();
  @state() private on: ReadonlySet<Medium> = new Set();
  @state() private tariffs: Partial<Record<Medium, string>> = {};
  @state() private preview: CustomerPreview | null = null;
  @state() private missing: Partial<Record<Text, boolean>> = {};
  @state() private error = '';
  @state() private busy = false;
  /** Who holds each unit of the chosen floor on the chosen day. */
  @state() private held: readonly Holder[] = [];
  @state() private turning: Holder | null = null;
  /** Something was chosen or typed since the last answer about it: what the form shows is not what would be saved. */
  private stale = true;
  private seq = 0;
  private heldSeq = 0;
  private timer = 0;

  static styles = [residentsCss, customerCss, formCss, css`
    :host { display: contents; }
    .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sw-s-6); align-items: start; }
    :host([data-layout='mid']) .two { gap: var(--sw-s-4); }
    .him[aria-pressed='true'] { background: var(--sw-accent-soft); }
    .him[aria-pressed='true'] sw-avatar { background: var(--sw-surface); }
  `];

  disconnectedCallback() {
    super.disconnectedCallback();
    window.clearTimeout(this.timer);
  }

  protected willUpdate(changed: PropertyValues<this>) {
    if (this.open && (changed.has('open') || changed.has('start'))) void this.begin();
    // "they are both there together" was said about who is in the place that was chosen then, and not about another place
    const at = changed as Map<PropertyKey, unknown>;
    if (['picked', 'floor', 'where', 'building'].some((k) => at.has(k))) this.together = false;
  }

  private async begin() {
    const s = this.start;
    this.kind = s.kind ?? 'company';
    this.text = { ...EMPTY, name: s.name ?? '', phone: s.phone ?? '', tax_id: s.tax_id ?? '', email: s.email ?? '' };
    this.where = s.where ?? 'one';
    this.from = s.from ?? '';
    this.more = this.together = this.busy = false;
    this.him = new Set();
    this.on = new Set([this.door]);
    this.tariffs = {};
    this.preview = null;
    this.missing = {};
    this.error = '';
    this.held = [];
    this.turning = null;
    void this.source.number(this.door).then((n) => { if (!this.text.customer_number) this.text = { ...this.text, customer_number: n }; }).catch(() => undefined);
    try {
      this.buildings = await this.source.buildings();
    } catch {
      this.buildings = []; // the residents are not for this person, or are not used here: a customer without a unit
    }
    if (!this.buildings.length) this.where = 'none';
    await this.onBuilding(this.buildings[0]?.id ?? '', s);
  }

  private async onBuilding(id: string, s: DoorStart = {}) {
    this.building = id;
    this.floors = [];
    this.floor = '';
    this.picked = [];
    try {
      if (id) this.floors = await this.source.floors(id);
    } catch (e) {
      this.error = describeError(e);
    }
    if (this.building !== id) return;
    this.floor = this.floors.find((f) => f.id === s.floor)?.id ?? this.floors.find((f) => f.units.some((u) => u.free))?.id ?? this.floors[0]?.id ?? '';
    this.picked = s.units ?? [];
    this.changed();
    void this.askHeld();
  }

  /** The units of the floor that are taken on that day, in the server's own answer for the whole floor. */
  private async askHeld() {
    const mine = ++this.heldSeq;
    const floor = this.floor;
    if (!floor) return;
    try {
      const p = await this.source.preview({ door: this.door, name: '', phone: '', tax_id: '', customer: { kind: this.kind, place: { floor_id: floor, ...(this.from ? { starts_on: this.from } : {}) } } });
      if (mine === this.heldSeq) this.held = p.customers;
    } catch {
      if (mine === this.heldSeq) this.held = []; // a chosen unit still gets its own answer
    }
  }
  private holdersOf(unit: string): Holder[] {
    return this.held.filter((h) => (h.unit_id ? h.unit_id === unit : h.floor_id === this.floor));
  }

  private get units() {
    return this.floors.find((f) => f.id === this.floor)?.units ?? [];
  }
  private get place(): string {
    if (this.where === 'none') return '';
    const floor = this.floors.find((f) => f.id === this.floor);
    return this.where === 'floor' ? (floor?.name ?? '') : this.units.filter((u) => this.picked.includes(u.id)).map((u) => u.name).join(', ');
  }
  private get placed(): boolean {
    return this.where === 'floor' ? !!this.floor : this.where !== 'none' && this.picked.length > 0;
  }

  /** The one customer of the chosen place, when the new one can only come in his place. */
  private get swaps(): Holder | null {
    const [h, ...more] = this.preview?.customers ?? [];
    if (!this.placed || this.together || !h || more.length || !canTurnover(!!this.preview?.can_contact || holdsCustomers(CUSTOMERS_MANAGE))) return null;
    return (h.unit_id ?? h.floor_id) === (this.where === 'floor' ? this.floor : this.picked.length === 1 ? this.picked[0] : '') ? h : null;
  }
  private fromTurnover(end: TurnoverEnd, next: string) {
    this.turning = null;
    if (end === 'saved') this.dispatchEvent(new CustomEvent('turned', { detail: { id: next } }));
    else if (end) {
      this.changed();
      void this.askHeld();
    }
  }

  /** The choices as they are now, in the server's words. */
  private said(): BillsSaid {
    const p = this.preview;
    const contacts = [...this.him].filter((id) => p?.people.some((x) => x.card_id === id));
    const accounts = accountsOf(p?.accounts ?? [], this.on, this.tariffs, this.place);
    return {
      kind: this.kind,
      ...(this.placed ? { place: { ...(this.where === 'floor' ? { floor_id: this.floor } : { unit_ids: [...this.picked] }), ...(this.from ? { starts_on: this.from } : {}), ...(this.together ? { together: true } : {}) } } : {}),
      ...(contacts.length ? { contacts } : this.placed && p?.can_contact ? { contact: {} } : {}),
      ...(this.placed && accounts.length ? { accounts } : {}),
    };
  }

  /** Something was chosen or typed: what one press would make is asked again, once the typing stops. */
  private changed(wait = 0) {
    window.clearTimeout(this.timer);
    this.stale = true;
    this.timer = window.setTimeout(() => void this.look(), wait);
  }
  /** false: there is no answer, and `error` says why. */
  private async look(again = true): Promise<boolean> {
    window.clearTimeout(this.timer);
    this.timer = 0;
    const mine = ++this.seq;
    const t = this.text;
    try {
      const p = await this.source.preview({ door: this.door, name: t.name, phone: t.phone, tax_id: t.tax_id, customer: this.said() });
      if (mine !== this.seq || !this.open) return true;
      const first = JSON.stringify(this.said());
      this.preview = p;
      if (this.timer) return true; // something else was chosen or typed meanwhile: it is asked about on its own turn, in both steps
      if (again && JSON.stringify(this.said()) !== first) return await this.look(false); // the first answer says which meters and people there are; the second what they make
      this.stale = false;
      return true;
    } catch (e) {
      if (mine !== this.seq) return true;
      this.error = describeError(e);
      return false;
    }
  }
  /** Waits for the answer about what is chosen now: which meters and people are there is known only from it. */
  private async answered(): Promise<boolean> {
    while (this.stale && this.open && this.isConnected) if (!(await this.look())) return false;
    return this.open && this.isConnected;
  }

  private async save() {
    let t = this.text;
    this.missing = { name: !t.name.trim(), email: !!t.email.trim() && !CUSTOMER_EMAIL.test(t.email.trim()), customer_number: !!t.customer_number.trim() && !/^\d{1,9}$/.test(t.customer_number.trim()) };
    if (this.missing.name || this.missing.email || this.missing.customer_number || this.busy) {
      if (this.missing.customer_number) this.more = true;
      if (this.layout === 'phone') this.step = 1;
      const first = (['name', 'email', 'customer_number'] as const).find((k) => this.missing[k]);
      await this.updateComplete;
      this.renderRoot.querySelector<HTMLElement>(`[data-f="${first}"]`)?.focus();
      return;
    }
    if (this.where !== 'none' && !this.placed) {
      this.error = tr('צריך לבחור יחידה, או "בלי יחידה".');
      if (this.layout === 'phone') void this.toStep(2);
      return;
    }
    this.busy = true;
    this.error = '';
    try {
      if (!(await this.answered())) return;
      t = this.text;
      const body = Object.fromEntries((Object.keys(EMPTY) as Text[]).map((k) => [k, t[k].trim()]).filter(([, v]) => v));
      const made: Made | null = await savingCustomer({ name: t.name, phone: t.phone, taxId: t.tax_id, place: this.place },
        (answers) => this.source.save(this.door, { ...body, customer: { ...this.said(), ...answers } }), this.ask);
      if (made) this.dispatchEvent(new CustomEvent('saved', { detail: { made } }));
    } catch (e) {
      this.error = describeError(e);
      this.changed();
    } finally {
      this.busy = false;
    }
  }

  /** A step of a phone: the pressed key may be gone with it, so the focus goes to the step itself, which says its number. */
  private async toStep(n: number) {
    this.step = n;
    await this.updateComplete;
    this.renderRoot.querySelector<HTMLElement>('[data-step]')?.focus();
  }

  private input(k: Text, label: string, o: { ltr?: boolean; error?: string } = {}) {
    return html`<sw-field label=${label}><input data-f=${k} .value=${this.text[k]} dir=${o.ltr ? 'ltr' : 'auto'} autocomplete="off"
        @input=${(e: Event) => { this.text = { ...this.text, [k]: (e.target as HTMLInputElement).value }; this.missing = { ...this.missing, [k]: false }; if (k === 'name' || k === 'phone' || k === 'tax_id') this.changed(PREVIEW_MS); }} />
      ${o.error && this.missing[k] ? html`<span slot="message" class="err" role="alert" data-field-error=${k}>${o.error}</span>` : nothing}</sw-field>`;
  }

  private who() {
    const company = this.kind === 'company';
    return html`<fieldset><legend>${tr('הלקוח')}</legend>
      <sw-segmented block label=${tr('סוג הלקוח')} .options=${[{ value: 'company', label: tr('עסק') }, { value: 'person', label: tr('אדם פרטי') }]} .value=${this.kind} @change=${(e: CustomEvent<{ value: string }>) => { this.kind = e.detail.value as 'company' | 'person'; this.changed(); }}></sw-segmented>
      ${this.input('name', company ? tr('שם העסק') : tr('שם'), { error: tr('חובה למלא שם.') })}
      <div class="pairf">${this.input('phone', tr('טלפון'), { ltr: true })}${this.input('tax_id', company ? tr('ח.פ. או מספר עוסק') : tr('מספר זהות (רשות)'), { ltr: true })}</div>
      ${this.input('email', tr('דוא״ל לחשבונות (רשות)'), { ltr: true, error: tr('כתובת דוא״ל לא תקינה.') })}
      ${this.more ? html`<div class="pairf">${this.input('customer_number', tr('מספר לקוח'), { ltr: true, error: tr('מספר לקוח הוא ספרות בלבד.') })}${this.input('address', tr('כתובת למשלוח החיוב'))}</div>${this.input('notes', tr('הערות'))}`
        : html`<button type="button" class="pill mini" data-more @click=${() => (this.more = true)}><sw-icon name="plus" size="14"></sw-icon>${tr('מספר לקוח, כתובת והערות')}</button>`}
    </fieldset>`;
  }

  private onWhere(where: Where) {
    this.where = where;
    if (where === 'one') this.picked = this.picked.slice(0, 1);
    this.changed();
  }
  private onUnit(d: ChipChoiceChange) {
    this.picked = this.where === 'one' ? [d.value] : d.pressed ? [...this.picked, d.value] : this.picked.filter((x) => x !== d.value);
    this.changed();
  }

  /** A unit to choose. A taken one says who is there. */
  private chip(u: { id: string; name: string }) {
    const [first, ...more] = this.holdersOf(u.id);
    if (!first) return { value: u.id, label: u.name };
    const name = more.length ? tr('{name} ועוד {n}', { name: own(first.name), n: more.length }) : first.name;
    return { value: u.id, label: u.name, note: name, icon: html`<sw-icon name="user" size="14"></sw-icon>`, title: `${u.name}. ${tr('הלקוח הנוכחי: {name}', { name })}`, attrs: { 'data-held-unit': u.id } };
  }

  private located() {
    const units = this.units;
    const p = this.placed ? this.preview : null;
    const nameOf = (id: string | null) => this.floors.flatMap((f) => f.units).find((u) => u.id === id)?.name ?? this.floors.find((f) => f.id === this.floor)?.name ?? '';
    const all = [{ value: 'one', label: tr('יחידה') }, { value: 'some', label: tr('כמה יחידות') }, { value: 'floor', label: tr('קומה שלמה') }, { value: 'none', label: tr('בלי יחידה') }];
    const dd = (label: string, items: { id: string; label: string }[], value: string, choose: (id: string) => void) => html`<sw-field label=${label}><sw-dropdown block ?tall=${this.layout === 'phone'} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing}
      dd-panel=${this.tabsMode.ddPanel} label=${label} .items=${items} .value=${value} @change=${(e: CustomEvent<{ id: string }>) => choose(e.detail.id)}></sw-dropdown></sw-field>`;
    return html`<fieldset><legend>${tr('איפה הוא נמצא')}</legend>
      ${this.buildings.length ? html`<sw-segmented block label=${tr('איפה הלקוח')} .options=${all} .value=${this.where} @change=${(e: CustomEvent<{ value: string }>) => this.onWhere(e.detail.value as Where)}></sw-segmented>` : nothing}
      ${this.where === 'none' ? html`<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${tr('הלקוח יסומן "לא משויך ליחידה". אפשר לשייך אותו בכל זמן מהכרטיס שלו.')}</span></div>` : html`
        ${this.buildings.length > 1 ? dd(tr('בניין'), this.buildings.map((b) => ({ id: b.id, label: b.name })), this.building, (id) => void this.onBuilding(id)) : nothing}
        <div class="pairf">${dd(tr('קומה'), this.floors.map((f) => ({ id: f.id, label: f.name })), this.floor, (id) => { this.floor = id; this.picked = []; this.changed(); void this.askHeld(); })}
          <sw-field label=${tr('מתאריך')}><input type="date" data-f="from" dir="ltr" lang=${dateInputLang()} .value=${this.from} @input=${(e: Event) => { this.from = (e.target as HTMLInputElement).value; this.changed(); void this.askHeld(); }} /></sw-field></div>
        ${this.where === 'floor' ? html`<div class="note-box calm"><sw-icon name="layers" size="16"></sw-icon><span>${tr('כל {floor}: {list}.', { floor: this.place, list: units.length > 6 ? tr('{a} ועוד {n}', { a: units.slice(0, 5).map((u) => u.name).join(', '), n: units.length - 5 }) : units.map((u) => u.name).join(', ') })}</span></div>`
          : html`<sw-chip-choice ?multi=${this.where === 'some'} label=${tr('בחירת יחידה')} .options=${units.map((u) => this.chip(u))} .value=${this.picked[0] ?? ''} .values=${this.picked}
              @change=${(e: CustomEvent<ChipChoiceChange>) => this.onUnit(e.detail)}></sw-chip-choice>`}
        ${p?.customers.length ? html`<div class="note-box" data-held><sw-icon name="history" size="16"></sw-icon><span>${p.customers.length > 1 ? tr('כאן רשומים כבר {n} לקוחות אחרים. כדי להחליף אותם פותחים את הכרטיס שלהם.', { n: p.customers.length })
            : this.swaps ? tr('ב{unit} רשום כבר לקוח אחר: {name}. אפשר להמשיך ישר להחלפת לקוח, בלי למלא את שאר הטופס.', { unit: nameOf(p.customers[0]?.unit_id ?? null), name: own(p.customers[0]?.name ?? '') })
              : tr('ב{unit} רשום כבר לקוח אחר: {name}. כדי להחליף אותו פותחים את הכרטיס שלו.', { unit: nameOf(p.customers[0]?.unit_id ?? null), name: own(p.customers[0]?.name ?? '') })}</span></div>
          <sw-checkbox data-together label=${tr('שניהם נמצאים שם יחד')} .checked=${this.together} @change=${(e: Event) => { this.together = checkedOf(e); this.changed(); }}></sw-checkbox>` : nothing}
        ${p?.more ? html`<div class="note-box calm" data-more-there><sw-icon name="lock" size="16"></sw-icon><span>${tr('ייתכן שכבר רשום כאן מישהו שאין לכם הרשאה לראות.')}</span></div>` : nothing}
        ${(p?.people ?? []).filter((x) => !x.customer_ids.length).slice(0, 3).map((x) => {
          const on = this.him.has(x.card_id);
          return html`<button type="button" class="well him" data-person=${x.card_id} aria-pressed=${on ? 'true' : 'false'} @click=${() => { this.him = on ? new Set() : new Set([x.card_id]); this.changed(); }}>
            <sw-avatar decorative name=${x.name} size="30"></sw-avatar><div class="tx"><b title=${x.name}>${x.name}</b><small>${tr('כבר רשום ב{unit}', { unit: nameOf(x.unit_id) })}</small></div>
            <span class="tag ${on ? 'acc' : ''}">${on ? tr('זה הלקוח') : tr('זה הלקוח?')}</span></button>`;
        })}`}
    </fieldset>`;
  }

  private meters() {
    if (!this.placed || this.swaps || !this.preview?.accounts.length) return nothing;
    return accountsList(this.preview.accounts, {
      place: this.place, on: this.on, tariffs: this.tariffs, tabs: this.tabsMode, tall: this.layout === 'phone',
      flip: (m, on) => { const next = new Set(this.on); if (on) next.add(m); else next.delete(m); this.on = next; this.changed(); },
      tariff: (m, id) => { this.tariffs = { ...this.tariffs, [m]: id }; this.changed(); },
    });
  }

  private shut() {
    this.dispatchEvent(new CustomEvent('close'));
  }

  render() {
    if (!this.open) return nothing;
    if (this.turning) {
      const t = this.text;
      return turnoverDialog({
        unitId: this.turning.unit_id ?? this.turning.floor_id ?? '', customerId: this.turning.id,
        start: { name: t.name, phone: t.phone, startsOn: this.from, kind: this.kind, taxId: t.tax_id, email: t.email }, close: (end, next) => this.fromTurnover(end, next),
      });
    }
    const phone = this.layout === 'phone';
    const swaps = !phone || this.step > 1 ? this.swaps : null;
    const next = phone && this.step < STEPS && !swaps;
    const back = phone && this.step > 1;
    const everywhere = tr('הלקוח יופיע מיד גם במסך הדיירים והעסקים, בחשמל ובמים.');
    return html`<sw-dialog open xl heading=${tr('לקוח חדש')} subheading=${phone ? tr('שלב {n} מתוך {m}', { n: this.step, m: STEPS }) : everywhere} ?locked=${this.busy} data-new-customer-form @close=${() => this.shut()}>
      ${!phone ? html`<div class="two">${this.who()}<div class="side">${this.located()}${this.meters()}</div></div>`
        : html`<div class="step" role="group" tabindex="-1" data-step=${this.step} aria-label=${tr('שלב {n} מתוך {m}', { n: this.step, m: STEPS })}>${this.step === 1 ? this.who() : this.step === 2 ? this.located()
          : html`<div class="side">${this.meters()}<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${everywhere}</span></div></div>`}</div>`}
      ${this.error ? html`<p class="err" role="alert" data-form-error>${this.error}</p>` : nothing}
      <div class="foot" slot="footer">${next || swaps ? html`<span class="sp"></span>` : madeTags(this.preview?.makes ?? ['customer'])}<div class="keys">
        <button type="button" class="pill" ?disabled=${this.busy} @click=${() => (back ? void this.toStep(this.step - 1) : this.shut())}>${back ? tr('חזרה') : tr('ביטול')}</button>
        ${next ? html`<button type="button" class="pill primary" data-next @click=${() => void this.toStep(this.step + 1)}>${tr('המשך')}</button>`
          : swaps ? turnoverNext(() => (this.turning = swaps))
          : html`<button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${() => void this.save()}><sw-icon name="check" size="16"></sw-icon>${tr('יצירת הלקוח')}</button>`}</div></div>
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-create-dialog': CustomerCreateDialog;
  }
}
