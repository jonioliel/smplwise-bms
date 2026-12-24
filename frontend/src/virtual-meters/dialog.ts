/**
 * VIRTUAL-METER-UI-2810: making and changing a virtual meter. Two boxes say everything: what is added and what is subtracted. "All the shops" is the first box
 * alone, "the main meter less the units" is one meter in the first and the units in the second. The server works the result out while it is built
 * (`POST /energy/virtual-meters/check`) and says what would be counted twice; nothing is kept until "save".
 * Fires `saved` ({ id, name }), `removed` ({ id }) and `close`.
 */
import { LitElement, css, html, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-button';
import '../components/sw-checkbox';
import '../components/sw-dialog';
import '../components/sw-dropdown';
import '../components/sw-field';
import '../components/sw-icon';
import '../components/sw-state-panel';
import { confirmDialog } from '../components/confirm-dialog';
import { checkedOf } from '../components/sw-checkbox-logic';
import type { DropdownChange, DropdownItem } from '../components/sw-dropdown';
import { describeError, fieldsOf } from '../api/client';
import { connectPlaces, type ConnectPlaces } from '../api/electricity-connect';
import { listMeters, type Meter } from '../api/electricity-meters';
import { refusal, virtualApi, type VirtualBody, type VirtualChange, type VirtualCheck, type VirtualMeters, type VirtualOffer, type VirtualOne } from '../api/electricity-virtual';
import { coefficients, type FormulaAst } from '../electricity/elec-formula';
import { fmtKwh } from '../electricity/format';
import { vt } from '../i18n/virtual-meters';
import { showLoad } from '../meter-control/model';
import { mcCss } from '../meter-control/styles';
import { TabRows } from '../meter-control/tabs';
import { countedMark } from './marks';
import { choose, groupsOf, isOffer, isPart, putOn, takeOff, type Sides } from './model';
import { virtualStore } from './store';
import { lackNow, named, outOf, twiceText } from './words';

/** The formula of an account that is shown as a virtual meter. */
export interface FromFormula {
  name: string;
  ast: unknown;
  sentence: string;
}
const NONE: Sides = { add: [], subtract: [] };
/** Chips of one side before "and 81 more", and offers before "more". */
const SHOWN = 6;
const IDEAS = 5;
const GROUP = 'group:';
const SIDES = ['add', 'subtract'] as const;
type Side = (typeof SIDES)[number];

@customElement('vm-dialog')
export class VmDialog extends LitElement {
  /** The virtual meter that is changed; null = a new one. */
  @property() edit: string | null = null;
  /** The meters, when the host holds them already. */
  @property({ attribute: false }) meters: readonly Meter[] | null = null;
  @property({ attribute: false }) from: FromFormula | null = null;
  @state() private phase: 'loading' | 'ready' | 'failed' = 'loading';
  @state() private error = '';
  @state() private list: readonly Meter[] = [];
  @state() private offers: readonly VirtualOffer[] = [];
  @state() private places: ConnectPlaces | null = null;
  @state() private one: VirtualOne | null = null;
  @state() private name = '';
  /** '' = the whole site or building, `b:<id>` = a building of several, `f:<id>` = a floor. */
  @state() private place = '';
  private placeWas = '';
  @state() private sides: Sides = NONE;
  /** A formula that multiplies a meter: it stands as it is until the meters are chosen anew. */
  @state() private formula: { ast: unknown; sentence: string } | null = null;
  @state() private offer: VirtualOffer | null = null;
  @state() private result: VirtualCheck | null = null;
  @state() private checking = false;
  /** Why there is no result: the refusal of the server, in words. */
  @state() private noResult = '';
  @state() private wrong: { name: string; meters: string; all: string; again: boolean } = { name: '', meters: '', all: '', again: false };
  @state() private busy = false;
  @state() private open: Record<Side, boolean> = { add: false, subtract: false };
  @state() private allIdeas = false;
  /** The name an offer gave: another offer may replace it, a name a person typed stays. */
  private given = '';
  private seq = 0;
  private timer = 0;
  private readonly rows = new TabRows(this);

  static styles = [
    mcCss,
    css`
      :host {
        display: contents;
      }
      .two {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
        gap: var(--sw-s-5);
        align-items: start;
      }
      .form {
        display: grid;
        gap: var(--sw-s-4);
        min-inline-size: 0;
      }
      .pair {
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
        gap: var(--sw-s-3);
        align-items: start;
      }
      .offers {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .offers button {
        min-block-size: 2.25rem;
        max-inline-size: 100%;
        padding-inline: var(--sw-s-3);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        font-weight: var(--sw-fw-medium);
        cursor: pointer;
      }
      .offers button[aria-pressed='true'] {
        border-color: var(--sw-accent);
        background: var(--sw-accent-soft);
        color: var(--sw-accent-text);
      }
      button:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.1rem;
      }
      @media (hover: hover) and (pointer: fine) {
        .offers button:hover {
          background: var(--sw-hover-wash);
        }
      }
      .box {
        display: grid;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        padding: var(--sw-s-3);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface-2);
      }
      .bh {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-weight: var(--sw-fw-semibold);
      }
      .bh .push {
        margin-inline-start: auto;
      }
      .sign {
        display: grid;
        place-items: center;
        inline-size: 1.5rem;
        block-size: 1.5rem;
        border-radius: 50%;
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
        line-height: 1;
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-2);
        min-block-size: 2.25rem;
        align-items: center;
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .one {
        display: inline-flex;
        align-items: center;
        min-inline-size: 0;
        max-inline-size: 100%;
        padding-inline-start: var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font-weight: var(--sw-fw-medium);
      }
      .one small {
        flex: none;
        margin-inline-start: 0.4em;
        color: var(--sw-text-3);
        font-size: inherit;
        font-weight: var(--sw-fw-regular);
      }
      .one button {
        display: grid;
        flex: none;
        place-items: center;
        inline-size: 2.1rem;
        block-size: 2.1rem;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: none;
        color: var(--sw-text-3);
        cursor: pointer;
      }
      .shared {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .see {
        display: grid;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        padding: var(--sw-s-4);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-2);
        border: thin solid var(--sw-border);
      }
      .see h3 {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-2);
        min-block-size: 1.6rem;
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .big {
        justify-self: start;
        max-inline-size: 100%;
        font-size: 2.2rem;
        font-weight: var(--sw-fw-semibold);
        line-height: 1.1;
        letter-spacing: -0.02em;
      }
      dl {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: var(--sw-s-1) var(--sw-s-3);
        margin: 0;
        font-size: var(--sw-fs-md);
      }
      dt {
        color: var(--sw-text-2);
      }
      dd {
        margin: 0;
        justify-self: end;
        font-weight: var(--sw-fw-semibold);
      }
      p {
        margin: 0;
        font-size: var(--sw-fs-sm);
        line-height: 1.5;
        color: var(--sw-text-2);
        overflow-wrap: anywhere;
      }
      p.no {
        margin-block-start: var(--sw-s-1);
        color: var(--sw-danger-text);
      }
      .warn {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: var(--sw-s-1) var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .warn[data-maybe] {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      .link {
        justify-self: start;
        min-block-size: 2.25rem;
        padding: 0;
        border: 0;
        background: none;
        color: var(--sw-accent-text);
        font: inherit;
        font-weight: var(--sw-fw-semibold);
        text-align: start;
        text-decoration: underline;
        text-underline-offset: 0.2em;
        cursor: pointer;
      }
      .warn .link {
        grid-column: 2;
        color: inherit;
      }
      @media (max-width: 760px) {
        .two,
        .pair {
          grid-template-columns: minmax(0, 1fr);
        }
        .two {
          gap: var(--sw-s-4);
        }
        /* under the two sides, before the numbers: seen without scrolling down to the end of them */
        .see .warn {
          order: -1;
        }
        .one button {
          inline-size: 2.75rem;
          block-size: 2.75rem;
        }
        .offers button,
        .link {
          min-block-size: 2.75rem;
        }
      }
    `,
  ];

  connectedCallback() {
    super.connectedCallback();
    void this.load();
  }
  disconnectedCallback() {
    window.clearTimeout(this.timer);
    super.disconnectedCallback();
  }

  private async load(): Promise<void> {
    this.phase = 'loading';
    const api = virtualApi();
    try {
      // without the offers or the floors a sum can still be made
      const [one, list, offers, places] = await Promise.all([
        this.edit ? api.one(this.edit) : null, this.meters ?? listMeters(), api.offers().then((o) => o.items).catch(() => []), connectPlaces().catch(() => null),
      ]);
      this.list = list;
      this.offers = offers;
      this.places = places;
      this.one = one;
      this.wrong = { name: '', meters: '', all: '', again: false };
      if (one) {
        this.name = one.name;
        this.place = one.place?.floor_id ? `f:${one.place.floor_id}` : one.place && this.several ? `b:${one.place.building_id}` : '';
        this.sides = { add: one.add, subtract: one.subtract };
        this.formula = one.plain ? null : { ast: one.formula.ast, sentence: one.formula.sentence_he };
        this.result = one;
      } else if (this.from) {
        this.name = this.from.name;
        const k = Object.entries(coefficients(this.from.ast as FormulaAst)).filter(([, x]) => x);
        this.sides = { add: k.filter(([, x]) => x > 0).map(([id]) => id), subtract: k.filter(([, x]) => x < 0).map(([id]) => id) };
        if (k.some(([, x]) => Math.abs(x) !== 1)) this.formula = { ast: this.from.ast, sentence: this.from.sentence };
        this.look(0);
      }
      this.placeWas = this.place;
      this.phase = 'ready';
    } catch (err) {
      this.error = describeError(err);
      this.phase = 'failed';
    }
  }

  /** Whether the installation has several buildings, so a place names its building. */
  private get several(): boolean {
    return new Set((this.places?.floors ?? []).map((f) => f.building_id)).size > 1;
  }
  private meterName(id: string): string {
    return this.list.find((m) => m.id === id)?.name || this.one?.terms.find((t) => t.meter_id === id)?.name || vt('gone');
  }
  private get chosen(): VirtualMeters {
    return this.formula ? { formula: { ast: this.formula.ast } } : this.sides;
  }

  /** The last mark of a side and the offer of the warning go with their own press: the keyboard stays in the dialog. */
  updated(changed: Map<string, unknown>): void {
    const had = changed.get('sides') as Sides | undefined;
    if ((had && had.add.length + had.subtract.length > 0) || changed.get('result')) void this.renderRoot.querySelector('sw-dialog')?.holdFocus();
  }

  /** The meters changed: the result is asked for once the person stops choosing. */
  private set(sides: Sides): void {
    this.sides = sides;
    this.formula = null;
    this.wrong = { ...this.wrong, meters: '', all: '' };
    this.look(300);
  }
  private look(after: number): void {
    window.clearTimeout(this.timer);
    const seq = ++this.seq;
    const { add, subtract } = this.sides;
    // one meter alone is not a sum yet: there is nothing to ask
    if (!this.formula && (!add.length || add.length + subtract.length < 2)) {
      this.result = null;
      this.noResult = '';
      this.checking = false;
      return;
    }
    this.checking = true;
    this.timer = window.setTimeout(() => void this.check(seq), after);
  }
  private async check(seq: number): Promise<void> {
    try {
      const got = await virtualApi().check(this.edit, this.chosen);
      if (seq !== this.seq) return;
      this.result = got;
      this.noResult = '';
    } catch (err) {
      if (seq !== this.seq) return;
      this.result = null;
      this.noResult = describeError(err);
    }
    this.checking = false;
  }

  private take(offer: VirtualOffer, name: string): void {
    if (!this.name.trim() || this.name === this.given) this.name = name;
    this.given = name;
    this.offer = offer;
    this.wrong = { ...this.wrong, name: '' };
    this.place = offer.place?.floor_id ? `f:${offer.place.floor_id}` : offer.place && this.several ? `b:${offer.place.building_id}` : '';
    this.set({ add: offer.add, subtract: offer.subtract });
  }

  private placeIds(): VirtualBody['place'] {
    const floors = this.places?.floors ?? [];
    const id = this.place.slice(2);
    const floor = this.place.startsWith('f:') ? floors.find((f) => f.id === id) : undefined;
    if (floor) return { building_id: floor.building_id, floor_id: floor.id };
    if (this.place.startsWith('b:')) return { building_id: id, floor_id: null };
    // the floors could not be read: a place that was given stays
    if (!floors.length) return this.one?.place ? { building_id: this.one.place.building_id, floor_id: this.place ? this.one.place.floor_id : null } : null;
    return this.several || !floors[0] ? null : { building_id: floors[0].building_id, floor_id: null };
  }

  private async save(): Promise<void> {
    if (this.busy) return;
    const name = this.name.trim();
    const { add, subtract } = this.sides;
    const meters = this.formula ? '' : !add.length ? vt('no_virtual_nothing_added') : add.length + subtract.length < 2 ? vt('no_virtual_one_meter') : '';
    this.wrong = { name: name ? '' : vt('needName'), meters, all: '', again: false };
    if (!name) this.renderRoot.querySelector<HTMLInputElement>('[data-vm-name]')?.focus();
    if (!name || meters) return;
    this.busy = true;
    try {
      const api = virtualApi();
      const { one } = this;
      const place = this.placeIds();
      let saved: VirtualOne;
      if (one) {
        const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id) => b.includes(id));
        const change: VirtualChange = { revision: one.revision };
        if (name !== one.name) change.name = name;
        if (this.place !== this.placeWas) change.place = place;
        if (!this.formula && (!one.plain || !same(add, one.add) || !same(subtract, one.subtract))) Object.assign(change, { add, subtract });
        saved = Object.keys(change).length > 1 ? await api.change(one.id, change) : one;
      } else {
        const { offer } = this;
        saved = await api.create({ name, place, ...this.chosen, ...(offer && !this.formula && isOffer(offer, this.sides) ? { source: { kind: offer.kind, ref: offer.ref } } : {}) });
      }
      await virtualStore.again();
      this.tell('saved', { id: saved.id, name: saved.name });
    } catch (err) {
      const text = describeError(err);
      const fields = fieldsOf(err);
      const on = fields.includes('name') ? 'name' : fields.includes('add') || refusal(err) === 'virtual_both_sides' ? 'meters' : 'all';
      this.wrong = { name: '', meters: '', all: '', [on]: text, again: refusal(err) === 'revision_conflict' };
    } finally {
      this.busy = false;
    }
  }
  private async erase(): Promise<void> {
    const { one } = this;
    if (!one || this.busy) return;
    if (!(await confirmDialog({ heading: vt('removeTitle'), body: vt('removeAsk', { name: one.name }), confirmLabel: vt('remove'), danger: true }))) return;
    this.busy = true;
    try {
      await virtualApi().remove(one.id, one.revision);
      await virtualStore.again();
      this.tell('removed', { id: one.id, name: one.name });
    } catch (err) {
      this.wrong = { name: '', meters: '', all: describeError(err), again: refusal(err) === 'revision_conflict' };
    } finally {
      this.busy = false;
    }
  }
  private tell(type: string, detail?: { id: string; name: string }): void {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }

  render() {
    const heading = vt(this.edit ? 'makeEdit' : 'makeNew');
    return html`<sw-dialog open xl data-vm-dialog heading=${heading} subheading=${vt('makeSub')} ?locked=${this.busy} @close=${(e: Event) => { e.stopPropagation(); this.tell('close'); }}>
      ${this.phase === 'loading' ? html`<sw-state-panel compact state="loading"></sw-state-panel>`
        : this.phase === 'failed' ? html`<sw-state-panel compact state="error" heading=${vt('failed')} hint=${this.error} actionLabel=${vt('retry')} @action=${() => void this.load()}></sw-state-panel>`
          : html`<div class="two">${this.form()}${this.see()}</div>`}
      ${this.wrong.all ? html`<div slot="footer" style="flex:1 1 100%;min-inline-size:0" role="alert" data-vm-error><p class="no">${this.wrong.all}${this.wrong.again ? html` <button type="button" class="link" data-vm-reload @click=${() => void this.load()}>${vt('reload')}</button>` : nothing}</p></div>` : nothing}
      ${this.edit ? html`<sw-button slot="footer" variant="ghost" icon="trash" data-vm-remove ?disabled=${this.busy || !this.one} @click=${() => void this.erase()}>${vt('remove')}</sw-button>` : nothing}
      <sw-button slot="footer" variant="primary" data-vm-save ?disabled=${this.busy || this.phase !== 'ready'} @click=${() => void this.save()}>${vt('save')}</sw-button>
      <sw-button slot="footer" ?disabled=${this.busy} @click=${() => this.tell('close')}>${vt('cancel')}</sw-button></sw-dialog>`;
  }

  private form(): TemplateResult {
    const ideas = this.edit || this.from ? [] : named(this.offers.filter((o) => !o.made_as));
    const shown = this.allIdeas || ideas.length <= IDEAS + 1 ? ideas : ideas.slice(0, IDEAS);
    const { wrong } = this;
    return html`<div class="form">
      ${ideas.length ? html`<div class="offers" data-vm-offers><span>${vt('ideas')}</span>${shown.map(({ offer, name }) => html`<button type="button" data-offer=${`${offer.kind}:${offer.ref}`} aria-pressed=${String(this.offer === offer)} title=${name} @click=${() => this.take(offer, name)}>${name}</button>`)}
        ${shown.length < ideas.length ? html`<button type="button" class="more" data-vm-more-offers @click=${() => (this.allIdeas = true)}>${vt('allIdeas')}</button>` : nothing}</div>` : nothing}
      <div class="pair"><div><sw-field label=${vt('name')}><input data-vm-name autocomplete="off" maxlength="120" .value=${this.name} placeholder=${vt('nameLike')} aria-invalid=${wrong.name ? 'true' : nothing}
          @input=${(e: Event) => { this.name = (e.target as HTMLInputElement).value; if (wrong.name) this.wrong = { ...wrong, name: '' }; }} /></sw-field>${wrong.name ? html`<p class="no" role="alert" data-vm-name-error>${wrong.name}</p>` : nothing}</div>
        ${this.placeField()}</div>
      ${this.formula ? html`<div class="box" data-vm-formula><p>${vt('fromFormula')}</p><bdi>${this.formula.sentence}</bdi><button type="button" class="link" @click=${() => this.set(NONE)}>${vt('chooseAgain')}</button></div>`
        : html`${this.side('add')}${this.sharedToo()}${this.side('subtract')}`}
      ${wrong.meters ? html`<p class="no" role="alert" data-vm-meters-error>${wrong.meters}</p>` : nothing}</div>`;
  }

  private placeField(): TemplateResult {
    const floors = this.places?.floors ?? [];
    const { several } = this;
    const buildings = [...new Map(floors.map((f) => [f.building_id, f.building_name]))];
    const option = (value: string, label: string) => html`<option value=${value} ?selected=${value === this.place}>${label}</option>`;
    const here = this.one?.place;
    // a floor that is not offered any more is still where this one stands
    const old = this.place.startsWith('f:') && !floors.some((f) => f.id === this.place.slice(2)) ? option(this.place, here?.floor_name ?? '') : nothing;
    return html`<sw-field label=${vt('place')}><select data-vm-place @change=${(e: Event) => (this.place = (e.target as HTMLSelectElement).value)}>
      ${option('', vt(several ? 'wholeSite' : 'wholeBuilding'))}${old}
      ${several ? buildings.map(([id, name]) => html`<optgroup label=${name}>${option(`b:${id}`, `${name}, ${vt('wholeBuilding')}`)}${floors.filter((f) => f.building_id === id).map((f) => option(`f:${f.id}`, `${f.name}, ${name}`))}</optgroup>`) : floors.map((f) => option(`f:${f.id}`, f.name))}</select></sw-field>`;
  }

  /** The other meters of the floor that was offered: each is added by a tick of its own. */
  private sharedToo(): TemplateResult | typeof nothing {
    const shared = this.offer?.shared ?? [];
    if (!shared.length) return nothing;
    return html`<div class="shared" data-vm-shared><span>${vt('sharedToo')}</span>${shared.map((m) => html`<sw-checkbox label=${m.name} data-shared=${m.meter_id} ?checked=${this.sides.add.includes(m.meter_id)}
      @change=${(e: CustomEvent) => this.set(checkedOf(e) ? putOn(this.sides, 'add', [m.meter_id]) : takeOff(this.sides, [m.meter_id]))}></sw-checkbox>`)}</div>`;
  }

  private side(side: Side): TemplateResult {
    const plus = side === 'add';
    const mine = this.sides[side];
    const other = this.sides[plus ? 'subtract' : 'add'];
    const groups = named(groupsOf(this.offers)).map((g, i) => ({ ...g, id: `${GROUP}${i}` }));
    // a group stands as one chip while all of it is here; a meter that two groups hold is in the first of them
    const whole = groups.filter((g) => g.offer.add.every((id) => mine.includes(id)));
    const said = new Set<string>();
    const chips = whole.filter((g) => {
      if (g.offer.add.every((id) => said.has(id))) return false;
      g.offer.add.forEach((id) => said.add(id));
      return true;
    });
    const rest = mine.filter((id) => !said.has(id));
    const shown = this.open[side] || rest.length <= SHOWN + 1 ? rest : rest.slice(0, SHOWN);
    const chip = (label: string, count: number, ids: readonly string[]) => html`<span class="one"><span class="cut" title=${label}>${label}</span>${count > 1 ? html`<small>${count}</small>` : nothing}<button type="button" aria-label=${vt('takeOut', { name: label })} title=${vt('takeOut', { name: label })}
      @click=${() => this.set(takeOff(this.sides, ids))}><sw-icon name="close" size="13"></sw-icon></button></span>`;
    const floors = [...new Map(this.list.map((m) => [m.floor_id ?? m.floor_name ?? '', m.floor_name ?? '']))];
    const items: DropdownItem[] = [
      ...groups.map((g) => ({ id: g.id, label: g.name, group: vt('groups'), note: String(g.offer.add.length) })),
      ...floors.flatMap(([key, name]) => this.list.filter((m) => (m.floor_id ?? m.floor_name ?? '') === key).map((m) => ({ id: m.id, label: m.name, group: name || vt('wholeBuilding'), ...(other.includes(m.id) ? { note: vt(plus ? 'onOther' : 'onPlus') } : {}) }))),
    ];
    const pick = (e: CustomEvent<DropdownChange>): void => {
      const { id, ids = [] } = e.detail;
      const group = groups.find((g) => g.id === id);
      if (group) this.set(ids.includes(id) ? putOn(this.sides, side, group.offer.add) : takeOff(this.sides, group.offer.add));
      else this.set(choose(this.sides, side, id ? (ids.includes(id) ? [...mine, id] : mine.filter((x) => x !== id)) : []));
    };
    const { ddStyle, ddSize, ddRing, ddPanel } = this.rows;
    return html`<div class="box" data-side=${side}><div class="bh"><span class="sign" aria-hidden="true">${plus ? '+' : '\u2212'}</span>${vt(plus ? 'plus' : 'minus')}<span class="push"></span>
        <sw-dropdown multiple icon="plus" label=${`${vt('addMeters')}, ${vt(plus ? 'plus' : 'minus')}`} chip-text=${vt('addMeters')} .items=${items} .values=${[...whole.map((g) => g.id), ...mine]} .countBase=${-whole.length}
          dd-style=${ddStyle} dd-size=${ddSize} dd-ring=${ddRing} dd-panel=${ddPanel} @change=${pick}></sw-dropdown></div>
      <div class="chips">${mine.length ? nothing : vt(plus ? 'plusHint' : 'minusHint')}${chips.map((g) => chip(g.name, g.offer.add.length, g.offer.add))}${shown.map((id) => chip(this.meterName(id), 1, [id]))}
        ${rest.length > SHOWN + 1 ? html`<button type="button" class="link" data-vm-all=${side} @click=${() => (this.open = { ...this.open, [side]: !this.open[side] })}>${this.open[side] ? vt('showLess') : vt('more', { n: rest.length - SHOWN })}</button>` : nothing}</div></div>`;
  }

  private see(): TemplateResult {
    const r = this.result;
    const value = r?.now.value ?? null;
    return html`<div class="see" data-vm-see aria-busy=${String(this.checking)}><h3>${vt('resultNow')}${r ? countedMark(r.now) : nothing}</h3>
      ${r ? html`<span class="num big ${value === null ? 'mut' : ''}" data-vm-value>${showLoad(value)}<span class="u">kW</span></span>
        <dl><dt>${vt('today')}</dt><dd><span class="num">${fmtKwh(r.today.value)}</span><span class="u">${vt('kwh')}</span></dd><dt>${vt('month')}</dt><dd><span class="num">${fmtKwh(r.month.value)}</span><span class="u">${vt('kwh')}</span></dd></dl>
        ${isPart(r.now) ? html`<p data-vm-lack>${lackNow(r.now)}.</p>` : nothing}
        ${twiceText(r.overlaps).map((t) => html`<div class="warn" role=${t.sure ? 'alert' : 'status'} ?data-maybe=${!t.sure} data-vm-twice><sw-icon name=${t.sure ? 'warning' : 'info'} size="16"></sw-icon><span>${t.text}</span>
          ${this.formula ? nothing : ((out) => html`<button type="button" class="link" data-vm-fix @click=${() => this.set(takeOff(this.sides, out.ids))}>${out.text}</button>`)(outOf(this.sides, t, r.overlaps))}</div>`)}`
        : html`<p role="status" class=${this.noResult ? 'no' : ''}>${this.noResult || vt(this.checking ? 'checking' : 'pickFirst')}</p>`}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'vm-dialog': VmDialog;
  }
}
