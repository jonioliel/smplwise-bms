import { css, html, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-place-tree';
import '../components/sw-segmented';
import '../tenants/residents-picture';
import type { PlaceRow } from '../screens/wiskey-stations-logic';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { BUILDING, FLOORS, REACH, floorOf, meterName, unitById, unitCustomer, unitName } from './fixtures';
import { lastUse, toPay, unpaid, type Contact } from './model';
import { customerCss } from './styles';
import { money, numberText, roleText, spanText, whole } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-place-view>`: the way to the customer from the building - the residents screen's tree and picture, and the
 * unit's panel with its customer first (who he is, what is to pay, his people) and one key to his card. Who was in the unit before is one
 * quiet line for the management: his bills and inquiries are on his own card and never on the new customer's.
 */
@customElement('customer-place-view')
export class CustomerPlaceView extends CustomerScreen {
  @property() unit = 'u412';
  @property() step: 'building' | 'unit' = 'unit';

  static styles = [residentsCss, customerCss, css`
    .owner { display: flex; flex-direction: column; gap: var(--sw-s-3); padding: var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); flex: none; }
    .owner .top { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .owner .top > div { flex: 1; min-inline-size: 0; }
    .owner .top b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: var(--sw-fs-lg); font-weight: 800; color: var(--sw-heading); line-height: 1.25; }
    .owner .top small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .owner dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2); margin: 0; }
    .owner dt { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .owner dd { margin: 0; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .owner .pill { align-self: stretch; justify-content: center; }
    h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); flex: none; }
    .cols.mid2 { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); }
    .cols.one { grid-template-columns: minmax(0, 1fr); }
    .cols > .tree { display: flex; }
  `];

  private rows(): PlaceRow[] {
    const floor = floorOf(this.unit) ?? FLOORS[0];
    const out: PlaceRow[] = [{ id: 'b', kind: 'all', name: BUILDING, depth: 0, count: FLOORS.flatMap((f) => f.units).length, dot: null }];
    for (const f of FLOORS) {
      out.push({ id: `f:${f.id}`, kind: 'floor', name: f.name, depth: 0, count: f.units.length, dot: null, open: f === floor });
      if (f === floor) for (const u of f.units.slice(f.units.length > 8 ? 5 : 0, 14)) out.push({ id: `u:${u.id}`, kind: 'area', name: unitName(u), depth: 1, count: u.cards, dot: u.cards ? 'live' : 'off' });
    }
    return out;
  }

  private pick(id: string) {
    this.unit = id;
    this.step = 'unit';
    this.say('unit-pick', { id });
  }

  private panel() {
    const unit = unitById(this.unit);
    const name = unit ? unitName(unit) : '';
    const { customer: c, before } = unitCustomer(this.unit, this.data);
    const use = c ? lastUse(c.power) : null;
    return html`<section class="panel" data-unit=${this.unit}>
      <h2><span class="t">${name}</span><small>${floorOf(this.unit)?.name} · ${BUILDING}</small><span class="sp"></span>
        ${c ? html`<button type="button" class="pill mini" @click=${() => this.say('new-person', { unit: this.unit })}><sw-icon name="plus" size="14"></sw-icon>${tr('איש קשר')}</button>` : nothing}</h2>
      ${c ? html`<div class="owner" data-owner=${c.id}>
          <div class="top">${c.kind === 'company' ? html`<span class="face" aria-hidden="true"><sw-icon name="building" size="22"></sw-icon></span>` : html`<sw-avatar decorative name=${c.name} size="44"></sw-avatar>`}
            <div><small>${tr('הלקוח של {unit}', { unit: name })}</small><b title=${c.name}>${c.name}</b><small class="num">${numberText(c)}</small></div></div>
          <dl><div><dt>${tr('לתשלום')}</dt><dd><bdi>${money(toPay(c.bills))}</bdi></dd></div>
            <div><dt>${tr('חשבונות פתוחים')}</dt><dd>${unpaid(c.bills).length}</dd></div>
            <div><dt>${tr('חשמל בחודש האחרון')}</dt><dd>${use ? html`<bdi>${whole(use.value)}</bdi> ${tr('קוט״ש')}` : '-'}</dd></div></dl>
          <button type="button" class="pill primary" data-open-card @click=${() => this.say('open-card', { id: c.id })}><sw-icon name="case" size="16"></sw-icon>${tr('לכרטיס הלקוח')}</button></div>
        <h3>${tr('אנשי קשר')}</h3>
        ${this.list('unit-people', c.contacts, (p: Contact) => html`<div class="well" role="listitem"><sw-avatar decorative name=${p.name} size="28"></sw-avatar>
          <div class="tx"><b title=${p.name}>${p.name}</b><small>${roleText(p.role)}</small></div><span class="tag ${p.app ? 'acc' : ''}">${p.app ? tr('באפליקציה') : tr('לא מחובר')}</span></div>`)}`
        : html`<div class="none grow"><sw-icon name="door" size="24"></sw-icon><span>${tr('אין כאן לקוח כרגע. לקוח חדש ייפתח יחד עם איש הקשר הראשון שלו.')}</span>
          <button type="button" class="pill primary" @click=${() => this.say('new-person', { unit: this.unit })}><sw-icon name="plus" size="16"></sw-icon>${tr('לקוח חדש כאן')}</button></div>
          ${unit ? html`<div class="note-box calm"><sw-icon name="bolt" size="16"></sw-icon><span>${tr('מונה "{meter}" מותקן כאן. אפשר לפתוח עליו חשבון חשמל באותו טופס.', { meter: meterName(unit) })}</span></div>` : nothing}`}
      ${before[0] ? html`<div class="note-box calm" data-before><sw-icon name="history" size="16"></sw-icon><span>${tr('לפני כן: {name}, {span}. הכרטיס שלו נפרד, והלקוח הנוכחי לא רואה אותו.', { name: before[0].name, span: spanText(before[0]) })}</span></div>` : nothing}
    </section>`;
  }

  render() {
    const tree = html`<section class="panel tree"><sw-place-tree class="grow" heading=${tr('קומות ויחידות')} foldLabel=${tr('קיפול')} unfoldLabel=${tr('פתיחה')} .rows=${this.rows()} selected=${`u:${this.unit}`}
      @place-select=${(e: CustomEvent<string>) => e.detail.startsWith('u:') && this.pick(e.detail.slice(2))}></sw-place-tree></section>`;
    const picture = html`<section class="panel"><h2><span class="t">${BUILDING}</span></h2>
      <tenants-residents-picture .structure=${{ floors: [...FLOORS] }} .reach=${REACH} name=${BUILDING} selected=${this.unit} floor=${floorOf(this.unit)?.id ?? ''}
        @unit-pick=${(e: CustomEvent<{ id: string }>) => { e.stopPropagation(); this.pick(e.detail.id); }}></tenants-residents-picture></section>`;
    if (this.layout === 'wide') return html`<div class="cols">${tree}${picture}${this.panel()}</div>`;
    if (this.layout === 'mid') return html`<div class="cols mid2">${picture}${this.panel()}</div>`;
    return html`<sw-segmented block label=${tr('תצוגה')} .options=${[{ value: 'building', label: tr('הבניין') }, { value: 'unit', label: unitName(unitById(this.unit) ?? { type: tr('יחידה'), label: '' }) }]} .value=${this.step}
        @change=${(e: CustomEvent<{ value: string }>) => (this.step = e.detail.value as 'building' | 'unit')}></sw-segmented>
      <div class="cols one">${this.step === 'building' ? picture : this.panel()}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-place-view': CustomerPlaceView;
  }
}
