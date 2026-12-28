import { LitElement, html, css, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-place-tree';
import '../components/sw-pager';
import '../components/sw-field';
import '../components/sw-dropdown';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import '../components/sw-dialog';
import '../components/sw-icon';
import '../components/sw-avatar';
import './residents-picture';
import './residents-card';
import './residents-editor';
import './tenants-invite'; // TENANTS-LINK-2690: the building's app link key
import './tenants-file'; // TENANTS-FILE-2690: the resident file and the unit file (#/tenants/residents/file/<card|unit>/<id>)
import type { RouteState } from '../router';
import { fileHref, fileRouteOf } from './file-logic';
import type { DropdownItem } from '../components/sw-dropdown';
import { confirmDialog } from '../components/confirm-dialog';
import { ApiError, describeError } from '../api/client';
import { LongListsController, perPageFor } from '../api/long-lists';
import type { TenantCardDetail, TenantCardList, TenantsStructure, TenantsSummary, TenantUnit } from '../api/generated/wire-tenants';
import type { TenantResidentRow, TenantsResidentsOverview, TenantsResidentsPage } from '../api/generated/wire-tenants-residents';
import * as api from './residents-api';
import { tenantsStructure, tenantsSummary, tenantsUnitCards } from '../api/tenants';
import {
  COMMITTEE_ROLES, extraUnitChoices, filterBody, filterCount, filtersActive, floorOfUnit, floorsTopDown, kpisOf, NO_FILTERS, pageCountOf, phoneCell, reachMap, refusalOf, ROLES,
  peopleOf, treePageOf, treePerPage, treeRows, unitById, unitLinkRefusal, type Filters, type Reach, type UnitLinkKey,
} from './residents-logic';
import { CHANNEL_TEXT, CONSENT_TEXT, ROLE_TEXT, STATUS_TEXT } from './residents-words';
import { FitRows, isHere, pageWith, rowsIn } from './fit-rows';
import { residentsCss } from './residents-styles';
import { tr } from '../i18n/msg/tenants-residents';
import { peopleCount, unitPeople } from './people-count';
import { tenantsWordFor } from './shell';
import { committeeRoleNote } from './committee-role-note';
import { customersOn } from '../customer-card/switch'; // CUSTOMER-CARD-2780: the customer of the unit, over its residents
import { customerRouteOf, residentCardHref } from '../customer-card/routes';
import { unitNames } from '../customer-card/unit-names';
import { unitName } from '../i18n/unit-name';

type Step = 'building' | 'unit';

/** Rows per page of the tree until its panel is measured (`measureTree`: a page is then what the panel holds). */
const TREE_PER_PAGE = 12;
const LIST_PER_PAGE = 7;
const FLOOR_PER_PAGE = 6;
const PEOPLE_PER_PAGE = 4;
const SEARCH_WAIT_MS = 300;

/**
 * TENANTS-RESIDENTS-2690 `<tenants-residents>`: the "דיירים" tab of Tenant Relations (design: docs/changes/CR-TENANTS-2690.md
 * section 8.1; look: the approved mockup, branch mockup/TENANTS-2690). Three columns that never scroll:
 *
 *  - the tree of the building: the building, its floors from the roof down, the open floor's units with a dot per contact channel
 *    (paged: the installation's long lists rule, api/long-lists.ts);
 *  - the building picture by contact channel with the open floor's units beside it - or, while a search or a filter is on, the
 *    matching cards of the building, one server page at a time (GET /tenants/buildings/{id}/cards, this row's route);
 *  - the unit: its residents (cards), the selected card in full (`<tenants-resident-card>`: masked number with a logged reveal,
 *    consent, dates, the app and its paired phones with "end pairing") and, for a manager, new / edit / move / remove.
 *
 * What a caller may do and see comes from the server: `can_manage` and `sees_phones` of the building (the committee follows the
 * "committee sees numbers" setting, on by default). A narrow screen shows one column at a time, switched by the step keys; the tree
 * folds away below 1100 px (the picture and the floor list pick the unit instead).
 */
@customElement('tenants-residents')
export class TenantsResidents extends LitElement {
  /** TENANTS-FILE-2690: the category page's route - `#/tenants/residents/file/<card|unit>/<id>` opens the file in place of the lists. */
  @property({ attribute: false }) route: RouteState | null = null;
  @state() private summary: TenantsSummary | null = null;
  @state() private loadError = '';
  /** The summary answered 404: the module is off on this installation (or this caller may not read it - the same answer). */
  @state() private off = false;
  @state() private buildingId = '';
  @state() private structure: TenantsStructure | null = null;
  @state() private overview: TenantsResidentsOverview | null = null;
  /** CUSTOMER-CARD-2780: the customer's name by unit; empty while the customer card is off. */
  @state() private customerNames: ReadonlyMap<string, string> = new Map();
  @state() private buildingError = '';
  @state() private openFloor = '';
  @state() private unitId = '';
  @state() private treePage = 1;
  /** Rows of the tree under the building row that one page takes in its panel, measured (`measureTree`); -1 until measured, 0 = all fit. */
  @state() private treeFit = -1;
  @state() private floorPage = 1;
  @state() private filters: Filters = NO_FILTERS;
  @state() private searchText = '';
  @state() private listFirst = 0; // RESULTS-FIT-2830: the first row of the page the person went to
  @state() private list: TenantsResidentsPage | null = null;
  @state() private listError = '';
  @state() private unitCards: TenantCardList | null = null;
  @state() private unitError = '';
  @state() private peoplePage = 1;
  @state() private cardId = '';
  @state() private card: TenantCardDetail | null = null;
  @state() private cardError = '';
  @state() private step: Step = 'building';
  @state() private editorOpen = false;
  @state() private editorCard: TenantCardDetail | null = null;
  @state() private moving: TenantCardDetail | null = null;
  @state() private moveTo = '';
  @state() private moveError = '';
  @state() private addingUnit: TenantCardDetail | null = null; // TENANTS-MULTI-UNIT: the "add an extra unit" dialog
  @state() private addUnitTo = '';
  @state() private addUnitError = '';
  @state() private filtersOpen = false;
  @state() private notice = '';
  private lists = new LongListsController(this, () => {
    this.treePage = 1;
    this.floorPage = 1;
    this.peoplePage = 1;
    this.listFirst = 0;
    void this.loadList();
  });
  private searchTimer = 0;
  private noticeTimer = 0;
  /** RESULTS-FIT-2830: a page of the results is what its panel holds, at most LIST_PER_PAGE. */
  private listFit = new FitRows(this, {
    cap: () => LIST_PER_PAGE,
    min: 1,
    key: () => this.buildingId,
    ...rowsIn(this, '[data-tenants-results]', '.rows', () => this.lists.paged),
    changed: () => {
      if (this.listDone !== this.seq.list || !isHere(this.list, this.list?.rows.length ?? 0, this.listFirst, this.listFit.rows)) void this.loadList();
    },
  });
  private listDone = 0; // the last read of the results that came back

  private get listPage(): number {
    return pageWith(this.listFirst, this.listFit.rows);
  }

  private treeRo: ResizeObserver | null = null;
  private treeSeen: Element | null = null;
  private treeFrame = 0;
  private seq = { building: 0, list: 0, unit: 0, card: 0 };
  /** LINK-OPENS-ITS-UNIT-2820: what the address names and is not here - its unit (or building), or its resident in that unit. Nobody else opens instead. */
  @state() private missed: '' | 'unit' | 'card' = '';
  /** The resident the address names in the unit that is being opened: "try again" asks for the same one. */
  private askedCard = '';
  /** The building that is being read follows the address when it is here. */
  private follow = false;

  static styles = [residentsCss, css`
    /* the room the category page leaves under its heading, whatever the content: size containment keeps the content from growing the
       page (the page never scrolls; every list inside pages), flex takes what is left */
    :host { flex: 1 1 0; contain: size; }
    /* the long lists set to scroll: the residents of a unit scroll inside two rows of names (the card below keeps its room) */
    :host([data-long-lists='scroll']) .people { max-block-size: calc(var(--sw-ctl-h-lg) * 2 + var(--sw-s-1h)); }
    .no { flex: none; inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-sm); display: grid; place-items: center; background: var(--sw-surface-3); color: var(--sw-heading); font-weight: 800; font-size: var(--sw-fs-sm); overflow: hidden; }
    /* the residents of a unit wrap inside the panel's width, two names to a line at most (a long name ends in an ellipsis; the whole
       name is its title and the card's heading below): a page of four is two lines, and the card keeps its room */
    .people { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); flex: 1 1 0; min-inline-size: 0; }
    .people .pill { max-inline-size: calc((100% - var(--sw-s-1h)) / 2); min-inline-size: 0; padding-inline: var(--sw-s-1) var(--sw-s-3); }
    .people .pill span { overflow: hidden; text-overflow: ellipsis; min-inline-size: 0; }
    .people .pill.former { opacity: 0.7; }
    /* RESIDENT-CARD-LOW-PHONE-2850: the card has no room for one line and the keys of its pages, so the rows over it stand closer */
    .panel:has(> tenants-resident-card[data-fit='3']) { gap: var(--sw-s-1); }
    .unit-top { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; min-inline-size: 0; }
    .unit-top sw-pager { flex: none; }
    /* the building's name gives way to its picker in the heading: it ends in an ellipsis (the whole name stays in its title and in the
       heading's text for a screen reader); the picker keeps its own width, at most half the heading, and fits its label inside */
    .panel > h2 .t.bn { flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .panel > h2 [data-building-picker] { flex: none; max-inline-size: 50%; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; }
    .rows .well .tags { display: flex; gap: var(--sw-s-1); flex: none; align-items: center; }
    .rows .well .ph { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .fgrid { display: grid; gap: var(--sw-s-3); }
    .tree-pager { display: flex; justify-content: center; flex: none; }
    /* TENANTS-FILE-2690: the apartment's file key keeps to its icon where the heading is narrow (its name stays its title) */
    @media (max-width: 68.6875em) { [data-open-unit-file] .lb { display: none; } }
    sw-state-panel { flex: 1; min-block-size: 0; }
  `];

  connectedCallback(): void {
    super.connectedCallback();
    void this.loadSummary();
  }

  disconnectedCallback(): void {
    super.disconnectedCallback();
    window.clearTimeout(this.searchTimer);
    window.clearTimeout(this.noticeTimer);
    cancelAnimationFrame(this.treeFrame);
    this.treeRo?.disconnect();
    this.treeRo = null;
    this.treeSeen = null;
  }

  protected updated(): void {
    // the tree's page is what its panel holds: measure when the panel changes size (the observer) and after every drawing (the rows
    // under the building change with the open floor, the building and the overview)
    const panel = this.renderRoot.querySelector('[data-tenants-tree]');
    if (panel !== this.treeSeen) {
      this.treeRo?.disconnect();
      this.treeSeen = panel;
      if (panel) {
        this.treeRo ??= new ResizeObserver(() => this.measureTree());
        this.treeRo.observe(panel);
      }
    }
    cancelAnimationFrame(this.treeFrame);
    if (panel) this.treeFrame = requestAnimationFrame(() => this.measureTree());
  }

  /** How many rows of the tree a page takes: the panel's inner height, the tree's own heading and padding, one row and its gap, and
   * the pager's row (before the pager is drawn, a row's room - more than it takes) - all read from the drawn tree, never guessed.
   * Nothing is measured while the tree is folded away (below 1100 px) or not drawn yet. */
  private measureTree(): void {
    const panel = this.renderRoot.querySelector<HTMLElement>('[data-tenants-tree]');
    const tree = panel?.querySelector('sw-place-tree');
    const lines = tree?.shadowRoot?.querySelectorAll<HTMLElement>('.line');
    if (!this.lists.paged || !panel || !tree || !panel.offsetParent || !lines || lines.length < 2) return;
    const ps = getComputedStyle(panel);
    const nav = tree.shadowRoot?.querySelector('nav');
    const top = tree.getBoundingClientRect().top;
    const a = lines[0].getBoundingClientRect();
    const b = lines[1].getBoundingClientRect();
    const step = b.top - a.top;
    const pagerRow = panel.querySelector('.tree-pager');
    const fit = treePerPage({
      room: panel.clientHeight - parseFloat(ps.paddingTop) - parseFloat(ps.paddingBottom),
      chrome: a.top - top + (nav ? parseFloat(getComputedStyle(nav).paddingBottom) : 0),
      step,
      gap: b.top - a.bottom,
      pager: pagerRow ? pagerRow.getBoundingClientRect().height + (parseFloat(ps.rowGap) || 0) : step,
    }, treeRows({ ...this.treeInput(), perPage: 0, page: 1 }).rows.length - 1);
    if (step > 0 && fit !== this.treeFit) {
      this.treeFit = fit;
      this.treePage = this.treePageNow();
    }
  }

  // ---------------------------------------------------------------------------------------------- loading

  private async loadSummary() {
    this.loadError = '';
    this.off = false;
    try {
      const s = await tenantsSummary();
      this.summary = s;
      const asked = customersOn() ? this.route?.params.get('building') : null;
      const first = (s.buildings.find((b) => b.id === asked) ?? s.buildings[0])?.id ?? '';
      if (first && !s.buildings.some((b) => b.id === this.buildingId)) await this.pickBuilding(first, true);
      else await this.openAsked();
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) this.off = true;
      else this.loadError = describeError(e);
    }
  }

  /** CUSTOMER-CARD-2780: the unit, and one of its residents, that the address names (`?building=…&unit=…&card=…`). */
  private async openAsked() {
    const q = customersOn() ? this.route?.params : undefined;
    if (!q || !this.summary) return;
    const b = q.get('building') ?? '';
    if (q.get('unit') && b !== this.buildingId && this.summary.buildings.some((x) => x.id === b)) await this.pickBuilding(b, true);
    else if (this.structure) await this.pickAsked();
    else this.follow = true; // the building is still read
  }

  /** The unit of the address, in the building on screen. False: the address names none. One that is not here closes the unit that is open: whoever
   * followed the link would take it for the one he asked for. */
  private async pickAsked(): Promise<boolean> {
    const q = customersOn() ? this.route?.params : undefined;
    const unit = q?.get('unit') ?? '';
    const b = q?.get('building') ?? '';
    const here = !b || !!this.summary?.buildings.some((x) => x.id === b);
    if (!q || (!unit && here)) return false;
    if (here && unitById(this.structure, unit)) await this.pickUnit(unit, { cardId: q.get('card') ?? '', asked: true });
    else {
      this.seq.unit++; // what is still on its way to the unit that was open is not drawn
      this.seq.card++;
      this.unitId = this.cardId = this.unitError = this.cardError = '';
      this.unitCards = null;
      this.card = null;
      this.missed = 'unit';
      this.step = 'unit';
    }
    return true;
  }

  protected willUpdate(changed: Map<string, unknown>): void {
    if (changed.has('route') && this.summary) void this.openAsked();
  }

  /** `asked`: the unit of the address opens at once (LINK-OPENS-ITS-UNIT-2820). The first unit is not opened on the way to it: its residents, their
   * phones and their bills would be read, and stand on the screen, though nobody asked for them. */
  private async pickBuilding(id: string, asked = false) {
    const n = ++this.seq.building;
    this.seq.unit++; // a unit, or a card, of the building before that is still on its way is not read on, and not drawn
    this.seq.card++;
    this.follow = asked;
    this.buildingId = id;
    this.missed = '';
    this.cardError = '';
    this.structure = null;
    this.overview = null;
    this.customerNames = new Map();
    this.buildingError = '';
    this.unitId = '';
    this.openFloor = '';
    this.unitCards = null;
    this.card = null;
    this.cardId = '';
    this.filters = NO_FILTERS;
    this.searchText = '';
    this.list = null;
    this.treePage = this.floorPage = 1;
    this.listFirst = 0;
    try {
      const [structure, overview] = await Promise.all([tenantsStructure(id), api.residentsOf(id)]);
      if (n !== this.seq.building) return;
      this.structure = structure;
      this.overview = overview;
      void this.nameUnits();
      const floors = floorsTopDown(structure);
      if (this.follow && (await this.pickAsked())) {
        if (n === this.seq.building) this.openFloor ||= floors[0]?.id ?? '';
        return;
      }
      // the first unit (from the roof down) that has a current resident opens; else the top floor
      const reach = reachMap(overview.units);
      const withPeople = floors.flatMap((f) => f.units).find((u) => (reach.get(u.id)?.cards ?? 0) > 0);
      this.openFloor = withPeople?.floor_id ?? floors[0]?.id ?? '';
      if (withPeople) await this.pickUnit(withPeople.id, { step: false });
      this.treePage = this.treePageNow();
    } catch (e) {
      if (n === this.seq.building) this.buildingError = describeError(e);
    }
  }

  /** The building's picture and counts again (after a write), keeping the selection. */
  private async refreshBuilding() {
    const id = this.buildingId;
    if (!id) return;
    try {
      const [structure, overview] = await Promise.all([tenantsStructure(id), api.residentsOf(id)]);
      if (id !== this.buildingId) return;
      this.structure = structure;
      this.overview = overview;
      void this.nameUnits();
    } catch {
      /* the next full load shows the error */
    }
  }

  /** CUSTOMER-CARD-2780: the customer of every unit, by name; whoever may not see customers keeps the general heading. */
  private async nameUnits() {
    const { structure } = this;
    if (!customersOn() || !structure) return;
    const names = await unitNames(structure).catch(() => new Map<string, string>());
    if (structure === this.structure) this.customerNames = names;
  }

  private async loadList() {
    if (!this.buildingId || !filtersActive(this.filters)) {
      this.list = null;
      this.listError = '';
      return;
    }
    const n = ++this.seq.list;
    const per = perPageFor(this.lists.paged, this.listFit.rows, 100);
    try {
      const page = await api.cardsPage(this.buildingId, filterBody(this.filters, this.lists.paged ? this.listPage : 1, per));
      if (n !== this.seq.list) return;
      if (!page.rows.length && page.total && this.listFirst) { // the last page lost its last row: the one before it
        this.listFirst = (pageCountOf(page.total, per) - 1) * per;
        return void this.loadList();
      }
      this.list = page;
      this.listDone = n;
      this.listError = '';
    } catch (e) {
      if (n !== this.seq.list) return;
      this.listDone = n;
      this.listError = describeError(e);
    }
  }

  /** `asked`: the address named `cardId`. When he is not in the unit, nobody opens in his place: after a turnover the first one is whoever came next. */
  private async pickUnit(unitId: string, opts: { step?: boolean; cardId?: string; asked?: boolean } = {}) {
    const n = ++this.seq.unit;
    this.seq.card++; // the card of the unit that was open, still on its way, is not drawn under this one
    if (customersOn()) void import('../customer-card/unit-strip');
    this.unitId = unitId;
    this.openFloor = floorOfUnit(this.structure, unitId) || this.openFloor;
    this.treePage = this.treePageNow(); // the tree's page that shows the unit (a pick in the picture or the results moves the tree with it)
    this.unitCards = null;
    this.unitError = '';
    this.cardError = '';
    this.missed = '';
    this.askedCard = (opts.asked && opts.cardId) || '';
    this.peoplePage = 1;
    this.card = null;
    this.cardId = '';
    if (opts.step !== false) this.step = 'unit';
    try {
      const list = await tenantsUnitCards(unitId);
      if (n !== this.seq.unit) return;
      this.unitCards = list;
      if (this.askedCard && !list.cards.some((c) => c.id === this.askedCard)) {
        this.missed = 'card';
        return;
      }
      const want = opts.cardId && list.cards.some((c) => c.id === opts.cardId) ? opts.cardId : list.cards[0]?.id ?? '';
      if (want) {
        const at = list.cards.findIndex((c) => c.id === want);
        this.peoplePage = this.lists.paged ? Math.floor(at / PEOPLE_PER_PAGE) + 1 : 1;
        await this.pickCard(want);
      }
    } catch (e) {
      if (n === this.seq.unit) this.unitError = describeError(e);
    }
  }

  private async pickCard(cardId: string) {
    const n = ++this.seq.card;
    this.missed = '';
    this.cardId = cardId;
    this.cardError = '';
    try {
      const r = await api.cardOf(cardId);
      if (n === this.seq.card) this.card = r.card;
    } catch (e) {
      if (n === this.seq.card) {
        this.card = null;
        this.cardError = describeError(e);
      }
    }
  }

  private say(text: string) {
    this.notice = text;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (this.notice = ''), 6000);
  }

  /** The site kind of the building on screen as the server sent it (`tenantsWordFor` reads it, else the installation's kind). */
  private buildingKind(): unknown {
    return this.summary?.buildings.find((x) => x.id === this.buildingId)?.kind;
  }

  // ---------------------------------------------------------------------------------------------- the tree and the filters

  private treePageNow(): number {
    return treePageOf(this.treeInput());
  }

  private treeInput() {
    const b = this.summary?.buildings.find((x) => x.id === this.buildingId);
    return {
      buildingId: this.buildingId, buildingName: b?.name ?? '', structure: this.structure, reach: reachMap(this.overview?.units), people: peopleOf(this.overview),
      openFloor: this.openFloor, selectedUnit: this.unitId, perPage: !this.lists.paged ? 0 : this.treeFit < 0 ? TREE_PER_PAGE : this.treeFit, page: this.treePage,
      unitName: (u: TenantUnit, n: number) => (n ? tr('{unit} · {n}', { unit: unitName(u), n }) : unitName(u)),
      floorName: (f: { name: string }) => f.name,
    };
  }

  private onTree(id: string, toggle: boolean) {
    if (id.startsWith('f:')) {
      const f = id.slice(2);
      this.openFloor = toggle && this.openFloor === f ? '' : f;
      this.floorPage = 1;
      return;
    }
    if (id.startsWith('u:')) void this.pickUnit(id.slice(2));
  }

  private setFilters(patch: Partial<Filters>) {
    this.filters = { ...this.filters, ...patch };
    this.listFirst = 0;
    void this.loadList();
  }

  private onSearch(value: string) {
    this.searchText = value;
    window.clearTimeout(this.searchTimer);
    this.searchTimer = window.setTimeout(() => this.setFilters({ q: value.trim() }), SEARCH_WAIT_MS);
  }

  private clearFilters() {
    window.clearTimeout(this.searchTimer);
    this.searchText = '';
    this.filters = NO_FILTERS;
    this.list = null;
    this.listFirst = 0;
  }

  // ---------------------------------------------------------------------------------------------- writes

  private openEditor(card: TenantCardDetail | null) {
    this.editorCard = card;
    this.editorOpen = true;
  }

  /** CUSTOMER-CARD-2780: another customer came into a unit. */
  private turned(unitId: string) {
    void this.refreshBuilding();
    void this.pickUnit(unitId, { step: false });
  }

  private async onSaved(card: TenantCardDetail) {
    const created = !this.editorCard;
    this.editorOpen = false;
    this.say(created ? tr('הכרטיס של {name} נוצר.', { name: card.name }) : tr('השינויים בכרטיס של {name} נשמרו.', { name: card.name }));
    await Promise.all([this.refreshBuilding(), this.pickUnit(card.unit_id, { step: false, cardId: card.id }), this.loadList()]);
  }

  private async move() {
    const c = this.moving;
    if (!c || !this.moveTo) return;
    this.moveError = '';
    try {
      const r = await api.moveCard(c.id, c.revision, this.moveTo);
      this.moving = null;
      const to = unitById(this.structure, r.card.unit_id);
      this.say(tr('{name} הועבר אל {unit}.', { name: r.card.name, unit: unitName(to) }));
      await Promise.all([this.refreshBuilding(), this.pickUnit(r.card.unit_id, { step: false, cardId: r.card.id }), this.loadList()]);
    } catch (e) {
      const r = e instanceof ApiError ? refusalOf(e.status, e.body.code, e.body.details as Record<string, unknown> | undefined) : null;
      this.moveError = r?.key === 'phone_limit'
        ? tr('ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.', { n: r.limit ?? this.overview?.limits.phones_per_unit ?? 0 })
        : r?.key === 'phone_taken' ? tr('המספר של הכרטיס כבר רשום בכרטיס אחר.')
        : r?.key === 'card_moved' ? tr('הכרטיס השתנה בינתיים. סגרו ופתחו שוב.')
        : e instanceof ApiError && e.body.code === 'tenants_card_has_units' ? this.unitLinkText('has_units', e)
        : describeError(e);
    }
  }

  /** TENANTS-MULTI-UNIT: the words of a refused add / remove of an extra unit. */
  private unitLinkText(key: UnitLinkKey, e: unknown): string {
    const texts: Partial<Record<UnitLinkKey, string>> = {
      phone_taken: tr('המספר של הכרטיס כבר רשום בכרטיס אחר באותה יחידה.'),
      phone_limit: tr('ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.', { n: this.overview?.limits.phones_per_unit ?? 0 }),
      is_home: tr('זו יחידת הבית של הכרטיס.'),
      linked: tr('היחידה הזו כבר רשומה בכרטיס.'),
      other_building: tr('יחידה נוספת חייבת להיות באותו בניין.'),
      vacant: tr('יחידה פנויה לא מקבלת דיירים.'),
      full: tr('בכרטיס כבר רשום המספר המרבי של יחידות נוספות.'),
      card_moved: tr('הכרטיס השתנה בינתיים. סגרו ופתחו שוב.'),
      has_units: tr('לכרטיס יש יחידות נוספות בבניין הזה. הסירו אותן לפני מעבר לבניין אחר.'),
    };
    return texts[key] ?? describeError(e);
  }

  private async addUnit() {
    const c = this.addingUnit;
    if (!c || !this.addUnitTo) return;
    this.addUnitError = '';
    try {
      const r = await api.addCardUnit(c.id, c.revision, this.addUnitTo);
      this.addingUnit = null;
      const to = unitById(this.structure, this.addUnitTo);
      this.say(tr('לכרטיס של {name} נוספה יחידה: {unit}.', { unit: unitName(to), name: r.card.name }));
      await Promise.all([this.refreshBuilding(), this.pickCard(r.card.id), this.loadList()]);
    } catch (e) {
      this.addUnitError = this.unitLinkText(e instanceof ApiError ? unitLinkRefusal(String(e.body.code)) : 'other', e);
    }
  }

  private async removeUnit(c: TenantCardDetail, unitId: string, unit: string) {
    const ok = await confirmDialog({
      heading: tr('הסרת יחידה נוספת'),
      body: tr('להסיר את {unit} מהכרטיס של {name}? הכרטיס, יחידת הבית והחיובים שכבר נפתחו לא משתנים.', { unit, name: c.name }),
      confirmLabel: tr('הסרה'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.removeCardUnit(c.id, c.revision, unitId);
      this.say(tr('מהכרטיס של {name} הוסרה יחידה: {unit}.', { unit, name: c.name }));
      const stay = this.unitId === unitId ? c.unit_id : this.unitId;
      await Promise.all([this.refreshBuilding(), this.pickUnit(stay, { step: false, cardId: c.id }), this.loadList()]);
    } catch (e) {
      this.say(this.unitLinkText(e instanceof ApiError ? unitLinkRefusal(String(e.body.code)) : 'other', e));
    }
  }

  private async removeResident(c: TenantCardDetail) {
    const body = tr('הכרטיס של {name} יוסר מהיחידה ויופיע ברשימה כדייר לשעבר. הטלפונים שצומדו לכרטיס יתנתקו, ולא יישלחו אליו עוד הודעות.', { name: c.name });
    const ok = await confirmDialog({
      heading: tr('הסרת כרטיס דייר'),
      body: COMMITTEE_ROLES.has(c.role) ? html`<p class="msg" style="margin: 0 0 var(--sw-s-3)">${body}</p>${committeeRoleNote(this.buildingKind())}` : body,
      confirmLabel: tr('הסרה'),
      danger: true,
    });
    if (!ok) return;
    try {
      await api.removeCard(c.id, c.revision);
      this.say(tr('הכרטיס של {name} הוסר.', { name: c.name }));
      await Promise.all([this.refreshBuilding(), this.pickUnit(c.unit_id, { step: false }), this.loadList()]);
    } catch (e) {
      this.cardError = describeError(e);
    }
  }

  // ---------------------------------------------------------------------------------------------- render

  private kpis() {
    const k = kpisOf(this.overview?.counts);
    const f = this.filters;
    // a figure that filters is a toggle key; the two plain figures are not keys
    const kpi = (id: string, c: string, value: string | number, label: string, pressed: boolean | null, on?: () => void) => {
      const inner = html`<span class="dot"></span><div><b class="num">${value}</b><span class="l">${label}</span></div>`;
      return on
        ? html`<button type="button" class="kpi" data-kpi=${id} style="--c:${c}" aria-pressed=${pressed ? 'true' : 'false'} @click=${on}>${inner}</button>`
        : html`<div class="kpi" data-kpi=${id} style="--c:${c}">${inner}</div>`;
    };
    const channel = (ch: 'app' | 'wa' | 'none') => () => this.setFilters({ channel: f.channel === ch ? '' : ch, status: 'current' });
    // WhatsApp-only (it tells the consent) and the former residents are the management's: the server answers them to a manager only
    const manage = !!this.overview?.can_manage;
    return html`<div class="kpis" role="group" aria-label=${tr('מספרי הבניין')}>
      ${kpi('units', 'var(--sw-unknown)', k.units, tr('יחידות'), null)}
      ${kpi('cards', 'var(--sw-unknown)', k.cards, tr('דיירים כעת'), null)}
      ${kpi('app', 'var(--sw-accent)', `${k.appPct}%`, tr('עם טלפון מצומד'), f.channel === 'app', channel('app'))}
      ${manage ? kpi('wa', 'var(--sw-success)', `${k.waPct}%`, tr('וואטסאפ בלבד'), f.channel === 'wa', channel('wa')) : nothing}
      ${kpi('none', 'var(--sw-text-3)', k.none, tr('ללא ערוץ קשר'), f.channel === 'none', channel('none'))}
      ${manage ? kpi('former', 'var(--sw-text-3)', k.former, tr('דיירים לשעבר'), f.status === 'former', () => this.setFilters({ status: f.status === 'former' ? 'current' : 'former', channel: '' })) : nothing}
    </div>`;
  }

  private tree() {
    const t = treeRows(this.treeInput());
    return html`<section class="panel tree" data-tenants-tree>
      <sw-place-tree class="grow scrollable" heading=${tr('קומות ויחידות')} foldLabel=${tr('קיפול')} unfoldLabel=${tr('פתיחה')} .rows=${t.rows}
        .selected=${this.unitId ? `u:${this.unitId}` : `b:${this.buildingId}`}
        @place-select=${(e: CustomEvent<string>) => this.onTree(e.detail, false)} @place-toggle=${(e: CustomEvent<string>) => this.onTree(e.detail, true)}></sw-place-tree>
      ${t.pages > 1 ? html`<div class="tree-pager"><sw-pager .page=${t.page} .pages=${t.pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.treePage = e.detail.page)}></sw-pager></div>` : nothing}
    </section>`;
  }

  /** `unit`: a unit that a customer holds is not empty (CUSTOMERS-2790: the turnover calls a place empty when nobody holds it), it has no residents. */
  private reachText(r: Reach, unit: string): string {
    return r === 'app' ? tr('טלפון מצומד') : r === 'wa' ? tr('וואטסאפ') : r === 'none' ? tr('ללא ערוץ') : this.customerNames.has(unit) ? tr('אין דיירים') : tr('ריקה');
  }

  private buildingPicker() {
    const bs = this.summary?.buildings ?? [];
    if (bs.length < 2) return nothing;
    const items: DropdownItem[] = bs.map((b) => ({ id: b.id, label: b.name, count: b.cards }));
    return html`<sw-dropdown dd-size="sm" label=${tr('בניין')} icon="building" .items=${items} .value=${this.buildingId} data-building-picker
      @change=${(e: CustomEvent<{ id: string }>) => void this.pickBuilding(e.detail.id)}></sw-dropdown>`;
  }

  private middle() {
    const b = this.summary?.buildings.find((x) => x.id === this.buildingId);
    const head = html`<h2><span class="t bn" title=${b?.name ?? ''}>${b?.name ?? ''}</span><span class="sp"></span>${this.buildingPicker()}</h2>`;
    if (filtersActive(this.filters)) return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-tenants-results>${head}${this.results()}</section>`;
    const floors = floorsTopDown(this.structure);
    const reach = reachMap(this.overview?.units);
    const floor = floors.find((f) => f.id === this.openFloor) ?? null;
    const units = floor?.units ?? [];
    const per = perPageFor(this.lists.paged, FLOOR_PER_PAGE, units.length);
    const pages = pageCountOf(units.length, per);
    const page = Math.min(this.floorPage, pages);
    return html`<section class="panel" data-step="building" ?data-on=${this.step === 'building'} data-tenants-building>
      ${head}
      <div class="mid">
        <tenants-residents-picture .structure=${this.structure} .reach=${reach} name=${b?.name ?? ''} selected=${this.unitId} floor=${this.openFloor}
          @unit-pick=${(e: CustomEvent<{ id: string }>) => void this.pickUnit(e.detail.id)}
          @floor-pick=${(e: CustomEvent<{ id: string }>) => { this.openFloor = e.detail.id; this.floorPage = 1; this.treePage = this.treePageNow(); }}></tenants-residents-picture>
        ${floor ? html`<div class="floor" data-floor-list=${floor.id}>
          <h3>${tr('{floor} · {n} יחידות', { floor: floor.name, n: units.length })}</h3>
          <div class="list scrollable grow">
            ${units.slice((page - 1) * per, page * per).map((u) => {
              const r = reach.get(u.id);
              const rc = r?.reach ?? 'empty';
              const people = u.kind === 'vacant' ? tr('פנויה') : r?.cards ? unitPeople(r.cards, u, this.buildingKind()) : tenantsWordFor('noResidents', this.buildingKind());
              const customer = this.customerNames.get(u.id);
              return html`<button type="button" class="well" data-unit-row=${u.id} aria-current=${u.id === this.unitId ? 'true' : 'false'} @click=${() => void this.pickUnit(u.id)}>
                <span class="no" title=${u.label}>${u.label}</span>
                <div class="tx">${customer ? html`<b data-unit-customer title=${`${customer} · ${people}`}>${customer}</b>` : html`<b title=${unitName(u)}>${unitName(u)}</b>`}
                  <small>${customer ? unitName(u) : html`<span data-unit-count>${people}</span>`} · ${r?.phones ? tr('{n} מספרים', { n: r.phones }) : tr('בלי מספר')}${r?.former ? ` · ${tr('{n} לשעבר', { n: r.former })}` : ''}</small></div>
                <span class="tag ${rc === 'app' ? 'acc' : rc === 'wa' ? 'ok' : ''}">${this.reachText(rc, u.id)}</span></button>`;
            })}
            ${!units.length ? html`<p class="muted">${tr('בקומה הזו אין יחידות.')}</p>` : nothing}
          </div>
          ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.floorPage = e.detail.page)}></sw-pager>` : nothing}
        </div>` : nothing}
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${tr('טלפון מצומד')}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${tr('וואטסאפ בלבד')}</span>
        <span><i class="dash"></i>${tr('ללא ערוץ קשר')}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${tenantsWordFor('noResidents', this.buildingKind())}</span>
      </div>
    </section>`;
  }

  private results() {
    if (this.listError) return html`<sw-state-panel state="error" compact heading=${tr('הרשימה לא נטענה')} hint=${this.listError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadList()}></sw-state-panel>`;
    const l = this.list;
    if (!l) return html`<sw-state-panel state="loading" compact></sw-state-panel>`;
    const per = this.lists.paged ? this.listFit.rows : l.limit;
    const pages = this.lists.paged ? pageCountOf(l.total, per) : 1;
    const sees = !!this.overview?.sees_phones;
    if (!l.rows.length) {
      return html`<sw-state-panel icon="search" state="empty" compact heading=${tr('אין כרטיסים שמתאימים')} hint=${tr('נסו מילה אחרת, או נקו את הסינון.')}
        actionLabel=${tr('ניקוי הסינון')} @action=${() => this.clearFilters()} data-no-results></sw-state-panel>`;
    }
    return html`<p class="muted" data-results-count>${peopleCount(l.people, l.businesses, this.buildingKind())}${!this.lists.paged && l.total > l.rows.length ? ` · ${tr('מוצגים {m} הראשונים', { m: new Set(l.rows.map((r) => r.id)).size })}` : ''}</p>
      <div class="rows scrollable" role="list" aria-label=${tr('תוצאות')}>
        ${l.rows.slice(0, per).map((r) => this.resultRow(r, sees))}
      </div>
      ${pages > 1 ? html`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${pages}
        @page-change=${(e: CustomEvent<{ page: number }>) => { this.listFirst = (e.detail.page - 1) * per; void this.loadList(); }}></sw-pager></div>` : nothing}`;
  }

  private resultRow(r: TenantResidentRow, sees: boolean) {
    const name = r.name || tr('כרטיס שנמחק');
    const cell = phoneCell(r, sees);
    const where = tr('{unit} · {floor}', { unit: unitName(r), floor: r.floor_name });
    const body = html`<sw-avatar decorative name=${name} size="28"></sw-avatar>
      <div class="tx"><b title=${name}>${name}</b><small>${where} · ${ROLE_TEXT()[r.role]}</small></div>
      <span class="tags">
        ${cell.kind === 'masked' ? html`<span class="ph num">${cell.text}</span>` : nothing}
        ${r.removed ? nothing : html`<span class="tag ${r.channel === 'app' ? 'acc' : r.channel === 'wa' ? 'ok' : ''}">${CHANNEL_TEXT()[r.channel]}</span>`}
        ${r.status !== 'current' ? html`<span class="tag ${r.status === 'former' ? 'bad' : 'warn'}">${STATUS_TEXT()[r.status]}</span>` : nothing}
        ${r.extra_unit ? html`<span class="tag" data-extra-row>${tr('יחידה נוספת')}</span>` : nothing}
      </span>`;
    return r.removed
      ? html`<div class="well" role="listitem" data-result=${r.id} data-removed>${body}</div>`
      : html`<div role="listitem"><button type="button" class="well" data-result=${r.id} ?data-extra-unit=${!!r.extra_unit} aria-current=${r.id === this.cardId && (!r.extra_unit || r.unit_id === this.unitId) ? 'true' : 'false'}
          @click=${() => void this.pickUnit(r.unit_id, { cardId: r.id })}>${body}</button></div>`;
  }

  private unitPanel() {
    const u = this.unitId ? unitById(this.structure, this.unitId) : null;
    const b = this.summary?.buildings.find((x) => x.id === this.buildingId);
    const o = this.overview;
    const manage = !!o?.can_manage;
    if (!u) {
      return html`<section class="panel" data-step="unit" ?data-on=${this.step === 'unit'} data-tenants-unit="">
        ${this.missed === 'unit' ? html`<sw-state-panel icon="building" state="empty" quiet data-link-missed="unit" heading=${tr('היחידה שבקישור לא נמצאה')} hint=${tr('בחרו יחידה')}></sw-state-panel>`
          : html`<sw-state-panel icon="building" state="empty" quiet heading=${tr('בחרו יחידה')} hint=${tr('בתמונת הבניין, ברשימת הקומה או בעץ.')}></sw-state-panel>`}</section>`;
    }
    const floor = this.structure?.floors.find((f) => f.id === u.floor_id);
    const r = reachMap(o?.units).get(u.id);
    const limit = o?.limits.phones_per_unit ?? 0;
    const phones = r?.phones ?? 0;
    const cards = this.unitCards?.cards ?? [];
    const per = perPageFor(this.lists.paged, PEOPLE_PER_PAGE, cards.length);
    const pages = pageCountOf(cards.length, per);
    const page = Math.min(this.peoplePage, pages);
    return html`<section class="panel" data-step="unit" ?data-on=${this.step === 'unit'} data-tenants-unit=${u.id}>
      <h2><span class="t" title=${unitName(u)}>${unitName(u)}</span><small title=${`${floor?.name ?? ''} · ${b?.name ?? ''}`}>${floor?.name ?? ''} · ${b?.name ?? ''}</small><span class="sp"></span>
        <span class="tag ${limit && phones >= limit ? 'warn' : ''}" data-unit-phones title=${limit && phones >= limit ? tr('היחידה הגיעה למגבלת המספרים') : tr('מספרי טלפון שונים ביחידה, מתוך המגבלה של הבניין')}>${tr('{used}/{limit} מספרים', { used: phones, limit })}</span>
        ${this.opensFiles() ? html`<a class="pill mini" data-open-unit-file href=${fileHref('unit', u.id)} title=${tr('תיק היחידה')}><sw-icon name="case" size="15"></sw-icon><span class="lb">${tr('תיק היחידה')}</span></a>` : nothing}
        ${manage ? html`<button type="button" class="pill mini" data-add-to-unit @click=${() => this.openEditor(null)}><sw-icon name="plus" size="15"></sw-icon><span class="lb">${tr('דייר ליחידה')}</span></button>` : nothing}</h2>
      ${customersOn() ? html`<customer-unit-strip unitId=${u.id} .hrefOf=${residentCardHref} @customer-turned=${() => this.turned(u.id)}></customer-unit-strip>` : nothing}
      ${this.unitError ? html`<sw-state-panel state="error" compact heading=${tr('היחידה לא נטענה')} hint=${this.unitError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.pickUnit(u.id, { step: false, cardId: this.askedCard, asked: !!this.askedCard })}></sw-state-panel>`
        : !this.unitCards ? html`<sw-state-panel state="loading" compact></sw-state-panel>`
        : !cards.length ? html`${this.missedCard()}<div class="well" data-empty-unit><div class="tx"><b>${u.kind === 'vacant' ? tr('היחידה מסומנת כפנויה') : this.customerNames.has(u.id) ? tr('אין דיירים') : tr('היחידה ריקה')}</b>
            <small>${manage ? tr('אין כרטיסי דייר. הוסיפו דייר כדי שיקבל הודעות ויוכל להתחבר לאפליקציה.') : tr('אין כרטיסי דייר.')}</small></div></div>`
        : html`<div class="unit-top">
            <div class="people scrollable" role="group" aria-label=${tr('הדיירים ביחידה')}>
              ${cards.slice((page - 1) * per, page * per).map((c) => html`<button type="button" class="pill who" data-person=${c.id} aria-current=${c.id === this.cardId ? 'true' : 'false'} title=${c.name}
                ?data-extra-unit=${!!c.extra_unit} @click=${() => void this.pickCard(c.id)}><sw-avatar decorative name=${c.name} size="24"></sw-avatar><span>${c.name}</span>${c.extra_unit ? html`<sw-icon name="link" size="13" title=${tr('יחידה נוספת')}></sw-icon>` : nothing}</button>`)}
            </div>
            ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.peoplePage = e.detail.page)}></sw-pager>` : nothing}
          </div>
          ${this.cardError ? html`<sw-state-panel state="error" compact heading=${tr('הכרטיס לא נטען')} hint=${this.cardError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.pickCard(this.cardId)}></sw-state-panel>`
            : this.card ? html`<tenants-resident-card .card=${this.card} ?seesPhones=${!!o?.sees_phones} ?canManage=${manage} fileHref=${this.opensFiles() ? fileHref('card', this.card.id) : ''}
                contextUnitId=${u.id}
                @card-unit-add=${() => { this.addingUnit = this.card; this.addUnitTo = ''; this.addUnitError = ''; }}
                @card-unit-remove=${(e: CustomEvent<{ card: TenantCardDetail; unitId: string; unit: string }>) => void this.removeUnit(e.detail.card, e.detail.unitId, e.detail.unit)}
                @card-edit=${() => this.openEditor(this.card)} @card-move=${() => { this.moving = this.card; this.moveTo = ''; this.moveError = ''; }}
                @card-remove=${() => this.card && void this.removeResident(this.card)} @card-changed=${() => void Promise.all([this.refreshBuilding(), this.pickCard(this.cardId)])}></tenants-resident-card>`
            : this.missedCard() || html`<sw-state-panel state="loading" compact></sw-state-panel>`}`}
    </section>`;
  }

  private missedCard() {
    return this.missed === 'card' ? html`<sw-state-panel icon="users" state="empty" compact data-link-missed="card" heading=${tr('הדייר שבקישור כבר לא רשום ביחידה הזאת')}></sw-state-panel>` : '';
  }

  private filtersDialog() {
    if (!this.filtersOpen) return nothing;
    const f = this.filters;
    const roles: DropdownItem[] = [{ id: '', label: tr('כל התפקידים') }, { id: 'committee_any', label: tr('כל חברי הוועד') }, ...ROLES.map((r) => ({ id: r, label: ROLE_TEXT()[r] }))];
    const floors: DropdownItem[] = [{ id: '', label: tr('כל הקומות') }, ...floorsTopDown(this.structure).map((x) => ({ id: x.id, label: x.name }))];
    const all = tr('הכול');
    const manage = !!this.overview?.can_manage; // the status, the consent and WhatsApp-only are the management's filters
    const channels: readonly ('app' | 'wa' | 'none')[] = manage ? ['app', 'wa', 'none'] : ['app', 'none'];
    return html`<sw-dialog open heading=${tr('סינון הדיירים')} @close=${() => (this.filtersOpen = false)}>
      <div class="fgrid" data-filters>
        ${manage ? html`<sw-segmented block label=${tr('מצב')} .options=${[{ value: 'current', label: STATUS_TEXT().current }, { value: 'former', label: STATUS_TEXT().former }, { value: 'all', label: all }]} .value=${f.status}
          data-filter="status" @change=${(e: CustomEvent<{ value: string }>) => this.setFilters({ status: e.detail.value as Filters['status'] })}></sw-segmented>` : nothing}
        <sw-segmented block label=${tr('ערוץ קשר')} .options=${[{ value: '', label: all }, ...channels.map((c) => ({ value: c, label: CHANNEL_TEXT()[c] }))]} .value=${f.channel}
          data-filter="channel" @change=${(e: CustomEvent<{ value: string }>) => this.setFilters({ channel: e.detail.value as Filters['channel'] })}></sw-segmented>
        ${manage ? html`<sw-segmented block label=${tr('הסכמה לוואטסאפ')} .options=${[{ value: '', label: all }, ...(['yes', 'no', 'unknown'] as const).map((c) => ({ value: c, label: CONSENT_TEXT()[c] }))]} .value=${f.consent}
          data-filter="consent" @change=${(e: CustomEvent<{ value: string }>) => this.setFilters({ consent: e.detail.value as Filters['consent'] })}></sw-segmented>` : nothing}
        <sw-dropdown block label=${tr('תפקיד')} .items=${roles} .value=${f.role} data-filter="role" @change=${(e: CustomEvent<{ id: string }>) => this.setFilters({ role: e.detail.id as Filters['role'] })}></sw-dropdown>
        <sw-dropdown block label=${tr('קומה')} .items=${floors} .value=${f.floorId} data-filter="floor" @change=${(e: CustomEvent<{ id: string }>) => this.setFilters({ floorId: e.detail.id, unitId: '' })}></sw-dropdown>
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" ?disabled=${!filtersActive(f)} @click=${() => this.clearFilters()}>${tr('ניקוי')}</button>
        <button type="button" class="pill primary" @click=${() => (this.filtersOpen = false)}>${tr('הצגת התוצאות')}</button>
      </div>
    </sw-dialog>`;
  }

  /** TENANTS-MULTI-UNIT: "add an extra unit" - a unit of the same building for the same person (the management only). */
  private unitDialog() {
    const c = this.addingUnit;
    if (!c) return nothing;
    const items: DropdownItem[] = extraUnitChoices(this.structure, c).map(({ floor, unit }) => ({ id: unit.id, label: unitName(unit), group: floor.name }));
    return html`<sw-dialog open heading=${tr('יחידה נוספת ל{name}', { name: c.name })} @close=${() => (this.addingUnit = null)}>
      <div class="fgrid" data-unit-dialog>
        <sw-dropdown block label=${tr('היחידה')} .items=${items} .value=${this.addUnitTo} placeholder=${tr('בחרו יחידה')} @change=${(e: CustomEvent<{ id: string }>) => (this.addUnitTo = e.detail.id)}></sw-dropdown>
        <p class="muted">${tr('אותו אדם, אותו כרטיס: הודעה תגיע אליו פעם אחת, וכל יחידה תקבל חיוב משלה. המגבלה של מספרים ליחידה נבדקת ביחידה שנבחרה.')}</p>
        ${this.addUnitError ? html`<div class="err" role="alert" data-unit-error>${this.addUnitError}</div>` : nothing}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${() => (this.addingUnit = null)}>${tr('ביטול')}</button>
        <button type="button" class="pill primary" data-unit-save ?disabled=${!this.addUnitTo} @click=${() => void this.addUnit()}>${tr('הוספה')}</button>
      </div>
    </sw-dialog>`;
  }

  private moveDialog() {
    const c = this.moving;
    if (!c) return nothing;
    const items: DropdownItem[] = floorsTopDown(this.structure).flatMap((f) =>
      f.units.filter((u) => u.id !== c.unit_id).map((u) => ({ id: u.id, label: unitName(u), group: f.name })));
    return html`<sw-dialog open heading=${tr('העברת {name} ליחידה אחרת', { name: c.name })} @close=${() => (this.moving = null)}>
      <div class="fgrid" data-move-dialog>
        <sw-dropdown block label=${tr('היחידה החדשה')} .items=${items} .value=${this.moveTo} placeholder=${tr('בחרו יחידה')} @change=${(e: CustomEvent<{ id: string }>) => (this.moveTo = e.detail.id)}></sw-dropdown>
        <p class="muted">${tr('המספר, ההסכמה והטלפונים המצומדים עוברים עם הכרטיס. המגבלה של מספרים ליחידה נבדקת ביחידה החדשה.')}</p>
        <p class="muted" data-move-start>${tr('אם תאריך המגורים מוקדם יותר, הוא יהיה יום ההעברה: הדייר לא יראה תשלומים של מי שגר ביחידה לפניו.')}</p>
        ${this.moveError ? html`<div class="err" role="alert" data-move-error>${this.moveError}</div>` : nothing}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${() => (this.moving = null)}>${tr('ביטול')}</button>
        <button type="button" class="pill primary" data-move-save ?disabled=${!this.moveTo} @click=${() => void this.move()}>${tr('העברה')}</button>
      </div>
    </sw-dialog>`;
  }

  /** TENANTS-FILE-2690: the caller may open a file on this building (the server decides what it shows: the full file, or the committee's). */
  private opensFiles(): boolean {
    const b = this.summary?.buildings.find((x) => x.id === this.buildingId);
    return !!(this.summary?.can.file || b?.committee);
  }

  render() {
    const file = fileRouteOf(this.route?.segments);
    if (file) return html`<tenants-file .scope=${file.scope} .subjectId=${file.id}></tenants-file>`;
    const customer = customersOn() ? customerRouteOf(this.route?.segments) : '';
    if (customer) {
      void import('../customer-card/card-page');
      return html`<customer-card-page customerId=${customer} back="#/tenants/residents"></customer-card-page>`;
    }
    if (this.off) return html`<sw-state-panel icon="users" state="empty" heading=${tr('ניהול הדיירים לא פעיל')} hint=${tr('המודול כבוי במערכת הזו, או שאין לכם הרשאה לראות דיירים.')} data-tenants-off></sw-state-panel>`;
    if (this.loadError) return html`<sw-state-panel state="error" heading=${tr('הדיירים לא נטענו')} hint=${this.loadError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.loadSummary()}></sw-state-panel>`;
    const s = this.summary;
    if (!s) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!s.buildings.length) {
      return html`<sw-state-panel icon="building" state="empty" heading=${tr('אין בניינים להצגה')} hint=${tr('אין בניין באתר שמותר לכם לראות בו דיירים, או שעוד לא הוגדרו בניינים בעץ המבנה של האתר.')} data-no-buildings></sw-state-panel>`;
    }
    const b = s.buildings.find((x) => x.id === this.buildingId);
    const o = this.overview;
    const nf = filterCount(this.filters);
    const placeholder = o?.sees_phones ? tr('חיפוש לפי שם, יחידה או מספר טלפון') : tr('חיפוש לפי שם או יחידה');
    const unit = this.unitId ? unitById(this.structure, this.unitId) : null;
    return html`
      <div class="bar">
        <sw-field type="search" .value=${this.searchText} placeholder=${placeholder} label=${tr('חיפוש דיירים')} data-search
          @input=${(e: Event) => this.onSearch((e.target as HTMLElement & { value: string }).value)} @search-clear=${() => this.onSearch('')}></sw-field>
        <button type="button" class="pill" data-open-filters aria-haspopup="dialog" aria-label=${nf ? `${tr('סינון')} ${nf}` : tr('סינון')} title=${tr('סינון')} @click=${() => (this.filtersOpen = true)}>
          <sw-icon name="filter" size="16"></sw-icon><span class="filters-lb">${tr('סינון')}</span>${nf ? html`<span class="tag acc num" data-filter-count>${nf}</span>` : nothing}</button>
        ${filtersActive(this.filters) ? html`<button type="button" class="pill" data-clear-filters @click=${() => this.clearFilters()}><sw-icon name="close" size="15"></sw-icon>${tr('ניקוי')}</button>` : nothing}
        <span class="sp"></span>
        ${o?.can_manage ? html`<tenants-invite-key buildingId=${this.buildingId} unitId=${this.unitId} .structure=${this.structure}></tenants-invite-key>` : nothing}
        ${o?.can_manage ? html`<button type="button" class="pill primary" data-new-card ?disabled=${!unit} aria-label=${tr('כרטיס דייר חדש')} title=${unit ? tr('כרטיס דייר חדש') : tr('בחרו יחידה קודם')} @click=${() => this.openEditor(null)}>
          <sw-icon name="plus" size="16"></sw-icon><span class="lb">${tr('כרטיס דייר חדש')}</span></button>` : nothing}
      </div>
      ${this.notice ? html`<div class="notice" role="status" data-notice>${this.notice}</div>` : nothing}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${tr('תצוגה')} .options=${[{ value: 'building', label: tr('הבניין') }, { value: 'unit', label: tr('היחידה') }]} .value=${this.step}
        @change=${(e: CustomEvent<{ value: string }>) => (this.step = e.detail.value as Step)}></sw-segmented>
      ${this.buildingError
        ? html`<sw-state-panel state="error" heading=${tr('הבניין לא נטען')} hint=${this.buildingError} actionLabel=${tr('לנסות שוב')} @action=${() => void this.pickBuilding(this.buildingId, true)}></sw-state-panel>`
        : !this.structure
          ? html`<sw-state-panel state="loading"></sw-state-panel>`
          : html`<div class="cols">${this.tree()}${this.middle()}${this.unitPanel()}</div>`}
      <tenants-resident-editor .open=${this.editorOpen} .card=${this.editorCard} unitId=${this.editorCard?.unit_id ?? this.unitId}
        unitName=${unit ? tr('{unit} · {building}', { unit: unitName(unit), building: b?.name ?? '' }) : ''}
        .unitPhones=${reachMap(o?.units).get(this.editorCard?.unit_id ?? this.unitId)?.phones ?? 0} .limit=${o?.limits.phones_per_unit ?? 0}
        @close=${() => (this.editorOpen = false)} @saved=${(e: CustomEvent<{ card: TenantCardDetail }>) => void this.onSaved(e.detail.card)} @customer-turned=${() => this.turned(this.unitId)}></tenants-resident-editor>
      ${this.filtersDialog()}
      ${this.moveDialog()}
      ${this.unitDialog()}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-residents': TenantsResidents;
  }
}
