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
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { TabsModeController } from '../shell/tabs-mode';
import type { Layout } from './base';
import { BUILDING, FLOORS, customersOf, floorOf, meterName, unitById, unitCustomer, unitName, type DataSet, type TypedUnit } from './fixtures';
import { sameCustomers, type ContactRole, type Customer, type SameHit } from './model';
import { customerCss } from './styles';
import { day, numberText, roleText, whole } from './words';

export type Door = 'bills' | 'people';
export type Where = 'one' | 'some' | 'floor' | 'none';
/** A phone fills the form of the bills in three steps. */
const STEPS = 3;

/**
 * CUSTOMER-CARD-2780 `<customer-create-dialog>`: one customer, two doors.
 *  - `bills`: opened from the electricity or the water bills. Who the customer is, and where: a unit, several, a whole floor, or no unit
 *    yet. Whoever is already registered there is offered as the customer; the meter of the place is offered an account.
 *  - `people`: opened from the residents and businesses screen for one unit. The customer is the apartment or the company, not each person:
 *    a second person joins the unit's customer as a contact; in an empty unit the person opens the customer and is its first contact.
 * Every place is named by its own type and number (apartment 412, shop 12, room 304, floor 5). Before saving, a customer with the same
 * phone, tax number or name is asked about (`same` event).
 */
@customElement('customer-create-dialog')
export class CustomerCreateDialog extends LitElement {
  private readonly tabsMode = new TabsModeController(this, 'area');
  @property({ type: Boolean }) open = false;
  @property() door: Door = 'bills';
  @property() unit = 'u412';
  @property({ reflect: true, attribute: 'data-layout' }) layout: Layout = 'wide';
  @property() data: DataSet = 'demo';
  @property() where: Where = 'one';
  @property({ type: Number }) step = 1;
  @state() private kind: 'company' | 'person' = 'company';
  @state() private name = '';
  @state() private phone = '';
  @state() private taxId = '';
  @state() private email = '';
  @state() private floor = 'f0';
  @state() private picked: readonly string[] = ['u14'];
  @state() private from = '2027-01-01';
  @state() private isHim = true;
  @state() private power = true;
  @state() private water = false;
  @state() private join: 'join' | 'new' = 'join';
  @state() private does: ContactRole = 'renter';
  @state() private missing = false;

  static styles = [residentsCss, customerCss, css`
    :host { display: contents; }
    .two { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sw-s-6); align-items: start; }
    :host([data-layout='mid']) .two { gap: var(--sw-s-4); }
    fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
    legend, h3 { padding: 0; margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-md); font-weight: 800; color: var(--sw-heading); }
    h3 { margin: 0; }
    .side { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
    .pairf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); align-items: start; }
    .him[aria-pressed='true'] { background: var(--sw-accent-soft); }
    .him[aria-pressed='true'] sw-avatar { background: var(--sw-surface); }
    .choice { align-items: flex-start; }
    .choice .mark { inline-size: var(--sw-s-4h); block-size: var(--sw-s-4h); border-radius: 50%; border: var(--sw-focus-w) solid var(--sw-border-strong); flex: none; margin-block-start: 0.15em; box-sizing: border-box; }
    .choice[aria-checked='true'] { background: var(--sw-accent-soft); }
    .choice[aria-checked='true'] .mark { border-color: var(--sw-accent); border-width: calc(var(--sw-s-1) + var(--sw-focus-w)); }
    .choice .tx small, .choice .tx b { white-space: normal; }
    .sum { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1h); color: var(--sw-text-2); font-size: var(--sw-fs-sm); flex: 1; min-inline-size: 0; }
    .foot { inline-size: 100%; }
    .foot .keys { display: flex; gap: var(--sw-s-2); flex: none; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    :host([data-layout='phone']) .foot { flex-wrap: wrap; }
    :host([data-layout='phone']) .foot .keys { flex: 1; }
    :host([data-layout='phone']) .foot .primary { flex: 1; justify-content: center; }
    :host([data-layout='phone']) .sum { flex: 1 1 100%; }
  `];

  protected willUpdate(changed: PropertyValues<this>) {
    if (this.open && (changed.has('open') || changed.has('data') || changed.has('door'))) this.fill();
  }

  /** The mockup opens the form already filled, so the owner sees the whole of it. */
  private fill() {
    const long = this.data === 'worst';
    this.missing = false;
    this.phone = '050-555-0183';
    if (this.door === 'bills') {
      this.kind = 'company';
      this.name = long ? tr('קבוצת אלכסנדרוביץ׳-ויסנייבסקי שיווק, הפצה ולוגיסטיקה בינלאומית (2009) בע״מ') : tr('סטודיו אופק');
      this.taxId = '510000183';
      this.email = long ? 'bartholomew.fitzgerald@northwind-industries-holdings.example.com' : 'hello@ofek-studio.example';
      if (this.where === 'floor') this.floor = 'f1';
      if (this.where === 'some') {
        this.floor = long ? 'f4' : 'f-1';
        this.picked = long ? this.units().map((u) => u.id) : ['u3', 'u22'];
      }
      return;
    }
    this.kind = 'person';
    this.name = long ? tr('אלכסנדרה ויסנייבסקה-קובלצ׳יק') : unitCustomer(this.unit, this.data).customer ? tr('עומר ברקת') : tr('תמר ניב');
    this.taxId = '';
    this.join = 'join';
  }

  private units(): TypedUnit[] {
    return FLOORS.find((f) => f.id === this.floor)?.units ?? [];
  }
  /** The units the form speaks about now. */
  private chosen(): TypedUnit[] {
    if (this.door === 'people') return [unitById(this.unit)].filter((u) => !!u);
    if (this.where === 'none') return [];
    return this.where === 'floor' ? this.units() : this.units().filter((u) => this.picked.includes(u.id));
  }
  /** What is being taken, in the site's own words. */
  get place(): string {
    if (this.where === 'floor' && this.door === 'bills') return FLOORS.find((f) => f.id === this.floor)?.name ?? '';
    return this.chosen().map(unitName).join(', ');
  }

  private get hits(): SameHit<Customer>[] {
    return sameCustomers({ name: this.name, phone: this.phone, taxId: this.taxId }, customersOf(this.data));
  }

  private save() {
    this.missing = !this.name.trim();
    if (this.missing) return;
    const detail = { name: this.name, phone: this.phone, taxId: this.taxId, place: this.place };
    this.dispatchEvent(new CustomEvent(this.hits.length ? 'same' : 'saved', { detail, bubbles: true, composed: true }));
  }

  private input(label: string, value: string, set: (v: string) => void, opts: { ltr?: boolean; type?: string; error?: string } = {}) {
    return html`<sw-field label=${label}><input .value=${value} type=${opts.type ?? 'text'} dir=${opts.ltr ? 'ltr' : 'auto'} autocomplete="off" @input=${(e: Event) => set((e.target as HTMLInputElement).value)} />
      ${opts.error ? html`<span slot="message" class="err" role="alert">${opts.error}</span>` : nothing}</sw-field>`;
  }

  // ------------------------------------------------------------------------------------------------ from the bills

  private who() {
    const company = this.kind === 'company';
    return html`<fieldset><legend>${tr('הלקוח')}</legend>
      <sw-segmented block label=${tr('סוג הלקוח')} .options=${[{ value: 'company', label: tr('עסק') }, { value: 'person', label: tr('אדם פרטי') }]} .value=${this.kind} @change=${(e: CustomEvent<{ value: string }>) => (this.kind = e.detail.value as 'company' | 'person')}></sw-segmented>
      ${this.input(company ? tr('שם העסק') : tr('שם'), this.name, (v) => (this.name = v), { error: this.missing ? tr('חובה למלא שם.') : '' })}
      <div class="pairf">${this.input(tr('טלפון'), this.phone, (v) => (this.phone = v), { ltr: true })}
        ${this.input(company ? tr('ח.פ. או מספר עוסק') : tr('מספר זהות (רשות)'), this.taxId, (v) => (this.taxId = v), { ltr: true })}</div>
      ${this.input(tr('דוא״ל לחשבונות (רשות)'), this.email, (v) => (this.email = v), { ltr: true })}
    </fieldset>`;
  }

  private onWhere(where: Where) {
    this.where = where;
    if (where === 'one') this.picked = this.picked.slice(0, 1);
  }
  private onFloor(id: string) {
    this.floor = id;
    this.picked = [this.units().find((u) => u.kind === 'vacant') ?? this.units()[0]].flatMap((u) => (u ? [u.id] : []));
  }
  private onUnit(d: ChipChoiceChange) {
    this.picked = this.where === 'one' ? [d.value] : d.pressed ? [...this.picked, d.value] : this.picked.filter((x) => x !== d.value);
  }

  private located() {
    const units = this.units();
    const long = this.data === 'worst';
    const one = this.where === 'one' ? this.chosen()[0] : undefined;
    const someone = one?.id === 'u14' ? { name: long ? tr('עבד אל-רחמן אבו-אלהיג׳א (משמרת לילה, קומה 11)') : tr('אופק מזור'), unit: unitName(one) } : null;
    const held = this.chosen().flatMap((u) => { const c = unitCustomer(u.id, 'demo').customer; return c ? [{ unit: unitName(u), name: c.name }] : []; });
    return html`<fieldset><legend>${tr('איפה הוא נמצא')}</legend>
      <sw-segmented block label=${tr('איפה הלקוח')} .options=${[{ value: 'one', label: tr('יחידה') }, { value: 'some', label: tr('כמה יחידות') }, { value: 'floor', label: tr('קומה שלמה') }, { value: 'none', label: tr('בלי יחידה') }]} .value=${this.where}
        @change=${(e: CustomEvent<{ value: string }>) => this.onWhere(e.detail.value as Where)}></sw-segmented>
      ${this.where === 'none' ? html`<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${tr('הלקוח יסומן "לא משויך ליחידה". אפשר לשייך אותו בכל זמן מהכרטיס שלו.')}</span></div>` : html`
        <div class="pairf"><sw-field label=${tr('קומה')}><sw-dropdown block ?tall=${this.layout === 'phone'} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${tr('קומה')} .items=${FLOORS.map((f) => ({ id: f.id, label: f.name }))} .value=${this.floor} @change=${(e: CustomEvent<{ id: string }>) => this.onFloor(e.detail.id)}></sw-dropdown></sw-field>
          ${this.input(tr('מתאריך'), this.from, (v) => (this.from = v), { type: 'date', ltr: true })}</div>
        ${this.where === 'floor' ? html`<div class="note-box calm"><sw-icon name="layers" size="16"></sw-icon><span>${tr('כל {floor}: {list}.', { floor: this.place, list: units.length > 6 ? tr('{a} ועוד {n}', { a: units.slice(0, 5).map(unitName).join(', '), n: units.length - 5 }) : units.map(unitName).join(', ') })}</span></div>`
          : html`<sw-chip-choice ?multi=${this.where === 'some'} label=${tr('בחירת יחידה')} .options=${units.map((u) => ({ value: u.id, label: unitName(u) }))} .value=${this.picked[0] ?? ''} .values=${this.picked}
              @change=${(e: CustomEvent<ChipChoiceChange>) => this.onUnit(e.detail)}></sw-chip-choice>`}
        ${held[0] ? html`<div class="note-box" data-held><sw-icon name="history" size="16"></sw-icon><span>${held.length > 1 ? tr('ב־{n} מהיחידות רשומים היום לקוחות אחרים. התקופות שלהם יסתיימו יום לפני הכניסה, והחשבונות נשארים בכרטיסים שלהם.', { n: held.length }) : tr('ב{unit} רשום היום לקוח אחר: {name}. התקופה שלו תסתיים יום לפני הכניסה, והחשבונות נשארים בכרטיס שלו.', held[0])}</span></div>` : nothing}
        ${someone ? html`<button type="button" class="well him" aria-pressed=${this.isHim ? 'true' : 'false'} @click=${() => (this.isHim = !this.isHim)}>
          <sw-avatar decorative name=${someone.name} size="30"></sw-avatar><div class="tx"><b title=${someone.name}>${someone.name}</b><small>${tr('כבר רשום ב{unit}', { unit: someone.unit })}</small></div>
          <span class="tag ${this.isHim ? 'acc' : ''}">${this.isHim ? tr('זה הלקוח') : tr('זה הלקוח?')}</span></button>` : nothing}`}
    </fieldset>`;
  }

  private meters() {
    const units = this.chosen();
    const [first] = units;
    if (!first) return nothing;
    const floor = this.door === 'bills' && this.where === 'floor';
    const power = floor || units.length > 1 ? tr('{n} מוני חשמל ב{place}', { n: units.length, place: units.length > 3 ? (floorOf(first.id)?.name ?? '') : units.map(unitName).join(', ') }) : tr('מונה חשמל "{meter}"', { meter: meterName(first) });
    const line = (icon: 'bolt' | 'drop', on: boolean, flip: () => void, title: string, text: string, label: string) => html`<div class="well"><sw-icon name=${icon} size="18"></sw-icon>
      <div class="tx"><b title=${title}>${title}</b><small>${text}</small></div><sw-checkbox label=${label} .checked=${on} @change=${flip}></sw-checkbox></div>`;
    return html`<div class="list" role="group" aria-label=${tr('מונים במקום הזה')}><h3>${tr('לפתוח חשבון על המונה?')}</h3>
      ${line('bolt', this.power, () => (this.power = !this.power), power, units.length > 1 ? tr('חשבון אחד לכולם יחד') : tr('הקריאה האחרונה {n} קוט״ש', { n: whole(this.data === 'worst' ? 9284310 : 84210) }), tr('לפתוח חשבון'))}
      ${line('drop', this.water, () => (this.water = !this.water), tr('מונה מים "{meter}"', { meter: meterName(first) }), tr('הקריאה האחרונה {n} מ״ק', { n: whole(1184) }), tr('לפתוח חשבון'))}</div>`;
  }

  /** What one press creates, so nobody is surprised by a second record. */
  private outcome() {
    const joins = this.door === 'people' && this.join === 'join' && !!unitCustomer(this.unit, this.data).customer;
    const placed = this.chosen().length > 0;
    const known = this.door === 'bills' && this.where === 'one' && this.isHim && this.picked[0] === 'u14';
    const tags = joins ? [tr('איש קשר')] : [tr('לקוח'), ...(known ? [tr('קישור לדייר הקיים')] : placed ? [tr('איש קשר')] : []), ...(placed && this.power ? [tr('חשבון חשמל')] : []), ...(placed && this.water ? [tr('חשבון מים')] : [])];
    return html`<div class="sum"><span>${tr('ייווצר:')}</span>${tags.map((t) => html`<span class="tag acc">${t}</span>`)}</div>`;
  }

  private bills() {
    const phone = this.layout === 'phone';
    const more = phone && this.step < STEPS;
    const everywhere = tr('הלקוח יופיע מיד גם במסך הדיירים והעסקים, בחשמל ובמים.');
    const back = phone && this.step > 1;
    return html`<sw-dialog open xl heading=${tr('לקוח חדש')} subheading=${phone ? tr('שלב {n} מתוך {m}', { n: this.step, m: STEPS }) : everywhere} @close=${() => this.shut()}>
      ${!phone ? html`<div class="two">${this.who()}<div class="side">${this.located()}${this.meters()}</div></div>`
        : this.step === 1 ? this.who() : this.step === 2 ? this.located()
        : html`<div class="side">${this.meters()}<div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${everywhere}</span></div></div>`}
      <div class="foot" slot="footer">${more ? nothing : this.outcome()}<div class="keys">
        <button type="button" class="pill" @click=${() => (back ? (this.step -= 1) : this.shut())}>${back ? tr('חזרה') : tr('ביטול')}</button>
        ${more ? html`<button type="button" class="pill primary" @click=${() => (this.step += 1)}>${tr('המשך')}</button>`
          : html`<button type="button" class="pill primary" data-save @click=${() => this.save()}><sw-icon name="check" size="16"></sw-icon>${tr('יצירת הלקוח')}</button>`}</div></div>
    </sw-dialog>`;
  }

  // ------------------------------------------------------------------------------------------------ from the residents and businesses

  private people() {
    const u = unitById(this.unit);
    const c = unitCustomer(this.unit, this.data).customer;
    const option = (id: 'join' | 'new', title: string, text: string) => html`<button type="button" class="well choice" role="radio" aria-checked=${this.join === id ? 'true' : 'false'} @click=${() => (this.join = id)}><span class="mark" aria-hidden="true"></span><div class="tx"><b>${title}</b><small>${text}</small></div></button>`;
    const date = this.input(tr('נכנס בתאריך'), this.from, (v) => (this.from = v), { type: 'date', ltr: true });
    const role = html`<sw-field label=${tr('תפקיד')}><sw-dropdown block ?tall=${this.layout === 'phone'} dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel} label=${tr('תפקיד')} .items=${(['renter', 'owner', 'main', 'accounts', 'staff'] as const).map((r) => ({ id: r, label: roleText(r) }))} .value=${this.does} @change=${(e: CustomEvent<{ id: string }>) => (this.does = e.detail.id as ContactRole)}></sw-dropdown></sw-field>`;
    return html`<sw-dialog open wide heading=${c ? tr('איש קשר חדש') : tr('לקוח חדש')} subheading=${u ? `${unitName(u)} · ${floorOf(u.id)?.name ?? ''} · ${BUILDING}` : ''} @close=${() => this.shut()}>
      <fieldset>
        ${c ? this.input(tr('שם'), this.name, (v) => (this.name = v), { error: this.missing ? tr('חובה למלא שם.') : '' })
          : html`<div class="pairf">${this.input(tr('שם'), this.name, (v) => (this.name = v), { error: this.missing ? tr('חובה למלא שם.') : '' })}${date}</div>`}
        <div class="pairf">${this.input(tr('טלפון'), this.phone, (v) => (this.phone = v), { ltr: true })}${role}</div>
        ${c ? html`<div class="list" role="radiogroup" aria-label=${tr('לאיזה לקוח הוא שייך')}><h3>${tr('לאיזה לקוח הוא שייך')}</h3>
            ${option('join', c.name, tr('{number}. אותו לקוח ואותם חשבונות, עם איש קשר נוסף.', { number: numberText(c) }))}
            ${option('new', tr('לקוח חדש במקומו'), tr('הלקוח הקודם יסתיים יום לפני הכניסה, והחשבונות שלו נשארים אצלו.'))}</div>
          ${this.join === 'new' ? date : nothing}`
          : html`${this.meters()}
            <div class="note-box calm"><sw-icon name="info" size="16"></sw-icon><span>${this.power || this.water ? tr('מספר לקוח יינתן עם פתיחת החשבון, והחיוב מתחיל ב־{from}.', { from: day(this.from) }) : tr('בלי חשבון אין עדיין מספר לקוח. הוא יינתן כשייפתח החשבון הראשון.')}</span></div>`}
      </fieldset>
      <div class="foot" slot="footer">${this.outcome()}<div class="keys"><button type="button" class="pill" @click=${() => this.shut()}>${tr('ביטול')}</button>
        <button type="button" class="pill primary" data-save @click=${() => this.save()}><sw-icon name="check" size="16"></sw-icon>${tr('שמירה')}</button></div></div>
    </sw-dialog>`;
  }

  private shut() {
    this.step = 1;
    this.dispatchEvent(new CustomEvent('close'));
  }

  render() {
    if (!this.open) return nothing;
    return this.door === 'bills' ? this.bills() : this.people();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-create-dialog': CustomerCreateDialog;
  }
}
