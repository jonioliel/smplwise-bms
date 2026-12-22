import { css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-avatar';
import '../components/sw-pager';
import '../components/sw-place-tree';
import '../tenants/residents-picture';
import { CUSTOMER_PLACE_VIEWS, configureTabs } from '../shell/nav';
import { treePageOf, treePerPage, treeRows, type TreeInput } from '../tenants/residents-logic';
import { residentsCss } from '../tenants/residents-styles';
import { tr } from '../i18n/msg/customer-card';
import { CustomerScreen } from './base';
import { BUILDING, floorOf, floorsOf, meterName, peopleIn, placeIcon, reachOf, unitById, unitCustomer, unitName } from './fixtures';
import { lastUse, toPay, unpaid, type Contact } from './model';
import { customerCss } from './styles';
import { money, numberText, own, reachText, roleText, spanText, whole } from './words';

/**
 * CUSTOMER-CARD-2780 `<customer-place-view>`: the way to the customer from the building - the residents screen's tree and picture, and the
 * unit's panel with its customer first (who he is, what is to pay, his people) and one key to his card. Who was in the unit before is one
 * quiet line for the management: his bills and inquiries are on his own card and never on the new customer's.
 */
@customElement('customer-place-view')
export class CustomerPlaceView extends CustomerScreen {
  @property() unit = 'u412';
  @property() step: 'building' | 'unit' = 'unit';
  /** The open floor of the tree ('' : the chosen unit's). */
  @state() private floor = '';
  @state() private treePage = 0;
  @state() private treeFit = -1;

  static styles = [residentsCss, customerCss, css`
    .owner { display: flex; flex-direction: column; gap: var(--sw-s-3); padding: var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); flex: none; }
    .owner .top { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .owner .top > div { flex: 1; min-inline-size: 0; }
    .owner .top b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: var(--sw-fs-lg); font-weight: 800; color: var(--sw-heading); line-height: 1.25; }
    .owner .top small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .owner sw-avatar, .owner .face { background: var(--sw-surface); }
    .owner dl { display: grid; grid-template-columns: repeat(3, auto); justify-content: space-between; gap: var(--sw-s-3); margin: 0; }
    .owner dt { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .owner dd { margin: 0; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .owner .pill { align-self: stretch; justify-content: center; }
    h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); flex: none; }
    .cols.mid2 { grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); }
    .cols.one { grid-template-columns: minmax(0, 1fr); }
    .cols > .tree { display: flex; }
    .tree-pager { display: flex; justify-content: center; flex: none; }
    /* a building of a few floors fills its panel: the floors may grow taller than the picture's own ceiling */
    tenants-residents-picture { --sw-s-10: 9rem; }
  `];

  /** The residents screen's own tree of the building; its pages hold what the panel holds, so every unit of a floor can be reached. */
  private treeInput(): Omit<TreeInput, 'page'> {
    return { buildingId: 'b', buildingName: BUILDING, structure: { floors: [...floorsOf(this.data)] }, reach: reachOf(this.data), openFloor: this.openFloor(), selectedUnit: this.unit,
      perPage: this.treeFit < 0 ? 12 : this.treeFit, unitName: (u) => { const t = unitById(u.id); return t ? unitName(t) : u.label; }, floorName: (f) => f.name };
  }

  private openFloor(): string {
    return this.floor || (floorOf(this.unit)?.id ?? '');
  }

  private rows() {
    const input = this.treeInput();
    const t = treeRows({ ...input, page: this.treePage || treePageOf(input) });
    const floors = floorsOf(this.data);
    const people = (id: string) => peopleIn(floors.filter((f) => id === 'b:b' || `f:${f.id}` === id).flatMap((f) => f.units), this.data);
    return { ...t, rows: t.rows.map((r) => (r.kind === 'area' ? r : { ...r, count: people(r.id) })) };
  }

  protected updated() {
    super.updated();
    const panel = this.renderRoot.querySelector<HTMLElement>('.panel.tree');
    const tree = panel?.querySelector('sw-place-tree');
    if (panel && tree) void tree.updateComplete.then(() => this.measureTree(panel, tree));
  }

  /** As on the residents screen: the panel's inner height, the tree's heading, one row and its gap, and the pager's row. */
  private measureTree(panel: HTMLElement, tree: HTMLElement) {
    const lines = tree.shadowRoot?.querySelectorAll<HTMLElement>('.line');
    if (!lines || lines.length < 2 || !panel.offsetParent) return;
    const look = getComputedStyle(panel);
    const nav = tree.shadowRoot?.querySelector('nav');
    const a = lines[0].getBoundingClientRect();
    const b = lines[1].getBoundingClientRect();
    const pager = panel.querySelector('.tree-pager');
    const fit = treePerPage({
      room: panel.clientHeight - parseFloat(look.paddingTop) - parseFloat(look.paddingBottom),
      chrome: a.top - tree.getBoundingClientRect().top + (nav ? parseFloat(getComputedStyle(nav).paddingBottom) : 0),
      step: b.top - a.top,
      gap: b.top - a.bottom,
      pager: pager ? pager.getBoundingClientRect().height + (parseFloat(look.rowGap) || 0) : b.top - a.top,
    }, treeRows({ ...this.treeInput(), perPage: 0, page: 1 }).rows.length - 1);
    if (b.top > a.top && fit !== this.treeFit) this.treeFit = fit;
  }

  private onTree(id: string) {
    if (id.startsWith('u:')) return this.pick(id.slice(2));
    if (!id.startsWith('f:')) return;
    this.floor = id.slice(2);
    this.treePage = 0;
  }

  private pick(id: string) {
    this.unit = id;
    this.floor = '';
    this.treePage = 0;
    this.step = 'unit';
    this.say('unit-pick', { id });
  }

  /** The link to the one page of a meter, by its name or as "the meter's page". */
  private meter(name: string, id = name) {
    return html`<button type="button" class="meter" title=${tr('לדף המונה "{meter}"', { meter: id })} @click=${() => this.say('open-meter', { meter: id })}>${name ? html`<sw-icon name="bolt" size="14"></sw-icon><span>${tr('מונה "{meter}"', { meter: name })}</span>` : tr('לדף המונה')}</button>`;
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
            <div><small>${tr('הלקוח של {unit}', { unit: name })}</small><b title=${c.name}>${c.name}</b><small>${numberText(c)}</small></div></div>
          <dl><div><dt>${tr('לתשלום')}</dt><dd><bdi>${money(toPay(c.bills))}</bdi></dd></div>
            <div><dt>${tr('חשבונות פתוחים')}</dt><dd>${unpaid(c.bills).length}</dd></div>
            <div><dt>${tr('חשמל בחודש האחרון')}</dt><dd>${use ? html`<bdi>${whole(use.value)}</bdi> ${tr('קוט״ש')}` : '-'}</dd></div></dl>
          ${unit ? this.meter(meterName(unit)) : nothing}
          <button type="button" class="pill primary" data-open-card @click=${() => this.say('open-card', { id: c.id })}><sw-icon name="case" size="16"></sw-icon>${tr('לכרטיס הלקוח')}</button></div>
        <h3>${tr('אנשי קשר')}</h3>
        ${this.list('unit-people', c.contacts, (p: Contact) => html`<div class="well" role="listitem"><sw-avatar decorative name=${p.name} size="28"></sw-avatar>
          <div class="tx"><b title=${p.name}>${p.name}</b><small>${roleText(p.role)}</small></div><span class="tag ${p.app ? 'acc' : p.phone ? 'ok' : ''}">${reachText(p)}</span></div>`)}`
        : html`<div class="none grow"><sw-icon name=${placeIcon(unit?.typeKey ?? '')} size="24"></sw-icon><span>${tr('אין כאן לקוח כרגע. לקוח חדש ייפתח יחד עם איש הקשר הראשון שלו.')}</span>
          <button type="button" class="pill primary" @click=${() => this.say('new-person', { unit: this.unit })}><sw-icon name="plus" size="16"></sw-icon>${tr('לקוח חדש כאן')}</button></div>
          ${unit ? html`<div class="note-box calm"><sw-icon name="bolt" size="16"></sw-icon><span>${tr('מונה "{meter}" מותקן כאן. אפשר לפתוח עליו חשבון חשמל באותו טופס.', { meter: meterName(unit) })}</span>${this.meter('', meterName(unit))}</div>` : nothing}`}
      ${before[0] ? html`<div class="note-box calm" data-before><sw-icon name="history" size="16"></sw-icon><span>${tr('לפני כן: {name}, {span}. זה כרטיס נפרד, והלקוח הנוכחי לא רואה אותו.', { name: own(before[0].name), span: spanText(before[0]) })}</span></div>` : nothing}
    </section>`;
  }

  render() {
    const t = this.rows();
    const tree = html`<section class="panel tree"><sw-place-tree class="grow" heading=${tr('קומות ויחידות')} foldLabel=${tr('קיפול')} unfoldLabel=${tr('פתיחה')} .rows=${t.rows} selected=${`u:${this.unit}`}
        @place-select=${(e: CustomEvent<string>) => this.onTree(e.detail)} @place-toggle=${(e: CustomEvent<string>) => this.onTree(e.detail)}></sw-place-tree>
      ${t.pages > 1 ? html`<div class="tree-pager"><sw-pager .page=${t.page} .pages=${t.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.treePage = e.detail.page)}></sw-pager></div>` : nothing}</section>`;
    const picture = html`<section class="panel"><tenants-residents-picture .structure=${{ floors: [...floorsOf(this.data)] }} .reach=${reachOf(this.data)} name=${BUILDING} selected=${this.unit} floor=${this.openFloor()}
        @floor-pick=${(e: CustomEvent<{ id: string }>) => { e.stopPropagation(); this.onTree(`f:${e.detail.id}`); }}
        @unit-pick=${(e: CustomEvent<{ id: string }>) => { e.stopPropagation(); this.pick(e.detail.id); }}></tenants-residents-picture>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${tr('טלפון מצומד')}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${tr('וואטסאפ בלבד')}</span>
        <span><i class="dash"></i>${tr('ללא ערוץ קשר')}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${tr('פנוי')}</span></div></section>`;
    if (this.layout === 'wide') return html`<div class="cols">${tree}${picture}${this.panel()}</div>`;
    if (this.layout === 'mid') return html`<div class="cols mid2">${picture}${this.panel()}</div>`;
    const name = unitName(unitById(this.unit) ?? { type: tr('יחידה'), label: '' });
    const views = configureTabs('customers.place', CUSTOMER_PLACE_VIEWS).map((v) => (v.id === 'unit' ? { ...v, label: name } : v));
    return html`${this.partTabs('customers.place', tr('תצוגה'), views, this.step, (id) => (this.step = id as 'building' | 'unit'), 'view')}
      <div class="cols one" id="view">${this.step === 'building' ? picture : this.panel()}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'customer-place-view': CustomerPlaceView;
  }
}
