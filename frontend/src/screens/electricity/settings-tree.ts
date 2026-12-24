import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../../components/sw-button';
import '../../components/sw-dropdown';
import '../../components/sw-icon';
import '../../components/sw-pager';
import '../../components/sw-segmented';
import '../../components/sw-state-panel';
import { confirmDialog } from '../../components/confirm-dialog';
import { focusIfLost } from '../../components/focus-return';
import { toggled } from '../../components/sw-toggle';
import type { DropdownItem } from '../../components/sw-dropdown';
import type { SegmentedChange } from '../../components/sw-segmented';
import { ApiError, describeError } from '../../api/client';
import { controlApi, notReady, type MeterTree } from '../../api/electricity-control';
import { SkinController } from '../../design/skin';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../../electricity/access';
import { boardsOf, changesOf, feedersFor, isPlaced, parentOf, proposals, rowsOf, takeAll, weakOf, type TreeDraft, type TreeRow } from '../../electricity/meter-tree-model';
import { elecCss } from '../../electricity/styles';
import { mt, type MeterControlKey } from '../../i18n/meter-control';
import { matches } from '../../meter-control/model';
import { bubbleChrome } from '../../styles/bubble-chrome';
import './settings-sums';

/** The answer "nothing feeds it": a main meter, fed from the street. */
const TOP = '_top';
/** With the two choices about the sums under it (settings-sums.ts), the page of a desktop does not scroll. */
const PER = 9;
/** The names a question lists; the rest are counted, and are in the list behind it. */
const NAMED = 12;

/**
 * Settings, electricity, "which meter feeds which" (METER-CONTROL-2780): every meter under the one that feeds it. The server proposes a place by the main
 * meter, the names and the floors; a proposal counts for nothing until a person takes it, and the weak ones are never taken together unseen. The whole
 * change is saved at once, with the revision it was read at, so two people never write over each other, and a circle cannot be chosen.
 */
@customElement('elec-settings-meter-tree')
export class ElecSettingsMeterTree extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  @state() private data: MeterTree | null = null;
  @state() private phase: 'loading' | 'ready' | 'off' | 'error' = 'loading';
  @state() private error = '';
  @state() private draft: TreeDraft = new Map();
  @state() private picked: ReadonlySet<string> = new Set();
  /** Several meters are being chosen: each row has its switch. */
  @state() private many = false;
  @state() private only: 'all' | 'left' = 'all';
  @state() private q = '';
  @state() private page = 1;
  @state() private saving = false;
  @state() private note: { text: string; bad: boolean } | null = null;
  @state() private access: EnergyAccess = energyAccess();
  private stop?: () => void;

  static styles = [
    elecCss,
    css`
      :host {
        display: block;
        max-inline-size: 60rem;
      }
      .top,
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .top {
        margin-block-end: var(--sw-s-3);
      }
      .top input {
        flex: 1 1 12rem;
        min-inline-size: 0;
      }
      .rows {
        display: grid;
      }
      .r {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(12rem, 17rem);
        align-items: center;
        gap: var(--sw-s-3);
        min-block-size: 2.5rem;
        padding: var(--sw-s-1) var(--sw-s-2);
        border-block-start: 1px solid var(--sw-border);
      }
      .r[data-changed] {
        background: var(--sw-accent-soft);
      }
      .who {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .who b,
      .who small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .who sw-toggle {
        flex: none;
      }
      .who b {
        /* the branch of the tree: a step per level, so who is under whom is read down the page */
        margin-inline-start: calc(var(--d) * 1.4rem);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .r sw-dropdown {
        inline-size: 100%;
      }
      .sug {
        max-inline-size: 14rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .left {
        padding: var(--sw-s-4) var(--sw-s-2) var(--sw-s-2);
        color: var(--sw-warning-text);
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-sm);
      }
      .foot {
        margin-block-start: var(--sw-s-3);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      sw-pager {
        margin-inline: auto;
      }
      @media (max-width: 767px) {
        .r {
          grid-template-columns: minmax(0, 1fr);
          padding-block: var(--sw-s-2);
        }
        .gapcell:empty {
          display: none;
        }
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
    `,
    bubbleChrome,
  ];

  connectedCallback() {
    super.connectedCallback();
    this.stop = onEnergyAccess((a) => (this.access = a));
    void this.load();
  }
  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private async load(): Promise<void> {
    if (!this.data) this.phase = 'loading';
    try {
      this.data = await controlApi().tree();
      this.phase = 'ready';
    } catch (err) {
      this.phase = notReady(err) ? 'off' : 'error';
      this.error = describeError(err);
    }
  }
  private nameOf(id: string): string {
    return this.data?.items.find((i) => i.meter_id === id)?.name ?? '';
  }

  private async save(): Promise<void> {
    const { data, saving } = this;
    if (!data || saving) return;
    const items = changesOf(data.items, this.draft);
    if (!items.length) return;
    this.saving = true;
    this.note = null;
    try {
      this.data = await controlApi().saveTree(data.revision, items);
      this.draft = new Map();
      this.picked = new Set();
      this.note = { text: mt('saved'), bad: false };
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // somebody saved in between: the list is read again and what was changed here stays on it, still not saved
        await this.load();
        this.note = { text: mt('treeConflict'), bad: true };
      } else {
        const ids = err instanceof ApiError ? (err.body.details as { meter_ids?: string[] }).meter_ids : undefined;
        this.note = { text: ids?.length && err instanceof ApiError && err.code === 'tree_cycle' ? mt('treeCycle', { names: ids.map((id) => this.nameOf(id)).join(', ') }) : describeError(err), bad: true };
      }
    } finally {
      this.saving = false;
    }
  }

  private feed(ids: readonly string[], parent: string): void {
    const next = new Map(this.draft);
    for (const id of ids) next.set(id, parent === TOP ? null : parent);
    this.draft = next;
    this.note = null;
  }
  /** The button goes with the offer it took: the focus stays on the row, at the board that was just written. */
  private take(id: string, offer: string | null, e: Event): void {
    const row = (e.currentTarget as HTMLElement).closest('.r');
    this.feed([id], offer ?? TOP);
    void this.updateComplete.then(() => focusIfLost(row?.querySelector('sw-dropdown')?.shadowRoot?.querySelector('button')));
  }
  /** Every proposal at once. What rests only on there being one main meter is asked first: how many meters, which, and under which one. */
  private async takeOffers(): Promise<void> {
    const items = this.data?.items ?? [];
    const weak = weakOf(items, this.draft);
    const top = weak[0]?.suggested_parent_id;
    if (top) {
      const [n, name] = [weak.length, this.nameOf(top)];
      const names = weak.slice(0, NAMED).map((i) => i.name).join(', ');
      const body = [mt('weakWhy', { name }), n > NAMED ? mt('weakMore', { names, n: n - NAMED }) : names, ...(proposals(items, this.draft).get(top) === null ? [mt('weakTop', { name })] : [])].join('\n\n');
      if (!(await confirmDialog({ heading: n === 1 ? mt('weakOne', { name }) : mt('weakN', { n, name }), body, confirmLabel: mt('weakYes') }))) return;
    }
    this.draft = takeAll(items, this.draft);
    this.note = null;
  }
  private pick(id: string, on: boolean): void {
    const next = new Set(this.picked);
    if (on) next.add(id);
    else next.delete(id);
    this.picked = next;
  }

  /** The meters that may feed these: the boards first, and for several rows at once every other meter after them. */
  private options(ids: readonly string[], all: boolean): DropdownItem[] {
    const items = this.data?.items ?? [];
    const boards = boardsOf(items, this.draft);
    const may = feedersFor(items, this.draft, ids);
    const item = (group: string) => (i: (typeof may)[number]): DropdownItem => ({ id: i.meter_id, label: i.name, group });
    return [
      { id: TOP, label: mt('fromOutside') },
      ...may.filter((i) => boards.has(i.meter_id)).map(item(mt('boards'))),
      ...(all ? may.filter((i) => !boards.has(i.meter_id)).map(item(mt('otherMeters'))) : []),
    ];
  }

  private row({ item, depth, placed }: TreeRow, offers: ReadonlyMap<string, string | null>, editable: boolean): TemplateResult {
    const id = item.meter_id;
    const offer = offers.get(id);
    const at = parentOf(item, this.draft);
    const where = [item.place?.floor_name, item.status === 'paused' ? mt('paused') : null].filter(Boolean).join(', ');
    const label = mt('feederOf', { name: item.name });
    const taken = offer === undefined ? '' : mt('offer', { name: offer ? this.nameOf(offer) : mt('fromOutside') });
    return html`<div class="r" data-tree-row=${id} ?data-changed=${this.draft.has(id)}>
      <label class="who" style="--d:${this.q ? 0 : Math.min(depth, 5)}">${editable && this.many ? html`<sw-toggle size="sm" labelHidden in-label label=${item.name} data-tree-pick .checked=${this.picked.has(id)} @change=${(e: Event) => this.pick(id, toggled(e))}></sw-toggle>` : nothing}<b title=${item.name}>${item.name}</b>${where ? html`<small>${where}</small>` : nothing}</label>
      ${offer === undefined || !editable ? html`<span class="gapcell"></span>` : html`<button class="btn sm sug" type="button" data-tree-offer title=${`${mt('takeOffer')}: ${offer ? this.nameOf(offer) : mt('fromOutside')}${item.suggestion ? ` (${mt(`sg_${item.suggestion}` as MeterControlKey)})` : ''}`} aria-label=${`${item.name}: ${taken}`} @click=${(e: Event) => this.take(id, offer, e)}>${taken}</button>`}
      ${editable ? html`<sw-dropdown block label=${label} placeholder=${mt('notChosen')} .items=${this.options([id], false)} .value=${placed ? (at ?? TOP) : ''} @change=${(e: CustomEvent<{ id: string }>) => this.feed([id], e.detail.id)}></sw-dropdown>` : html`<span>${placed ? (at ? this.nameOf(at) : mt('fromOutside')) : mt('notChosen')}</span>`}
    </div>`;
  }

  render() {
    if (!this.access.manage) return html`<sw-state-panel state="forbidden" data-elec="meter-tree" data-state="forbidden"></sw-state-panel>`;
    if (this.phase === 'loading') return html`<sw-state-panel state="loading" data-elec="meter-tree" data-state="loading"></sw-state-panel>`;
    if (this.phase === 'off') return html`<sw-state-panel state="empty" icon="route" data-elec="meter-tree" data-state="off" heading=${mt('off')} hint=${mt('offSettings')}></sw-state-panel>`;
    const { data } = this;
    if (this.phase === 'error' || !data) return html`<sw-state-panel state="error" data-elec="meter-tree" data-state="error" heading=${mt('failed')} hint=${this.error} @action=${() => void this.load()}></sw-state-panel>`;
    if (!data.items.length) return html`<sw-state-panel state="empty" icon="bolt" data-elec="meter-tree" data-state="empty" heading=${mt('noMeters')} hint=${mt('noMetersHint')} actionLabel=${mt('toMeters')} @action=${() => (window.location.hash = '#/infra/electricity/meters')}></sw-state-panel>`;
    const { draft, q } = this;
    const editable = data.editable;
    const offers = proposals(data.items, draft);
    const left = data.items.filter((i) => !isPlaced(i, draft)).length;
    const rows = rowsOf(data.items, draft).filter((r) => (this.only === 'all' || !r.placed) && (!q || matches([r.item.name, r.item.place?.floor_name ?? null, r.item.place?.unit_label ?? null], q)));
    const pages = Math.max(1, Math.ceil(rows.length / PER));
    const page = Math.min(this.page, pages);
    const here = rows.slice((page - 1) * PER, page * PER);
    const changes = changesOf(data.items, draft).length;
    const picked = [...this.picked];
    const firstLeft = here.findIndex((r) => !r.placed);
    return html`<div class="card" data-elec="meter-tree" data-state="ready">
      <div class="top"><h3>${mt('treeTitle')}</h3><span class="mut" data-tree-left>${left ? (left === 1 ? mt('leftOne') : mt('leftN', { n: left })) : mt('allPlaced')}</span><span class="sp"></span>
        ${editable && !this.many ? html`<sw-button variant="ghost" size="sm" data-tree-many @click=${() => (this.many = true)}>${mt('pickMany')}</sw-button>` : nothing}
        ${offers.size && editable ? html`<sw-button variant="primary" size="sm" data-tree-take-all @click=${() => void this.takeOffers()}>${mt('takeAll', { n: offers.size })}</sw-button>` : nothing}</div>
      <div class="top"><input type="search" placeholder=${mt('search')} aria-label=${mt('search')} .value=${q} @input=${(e: Event) => { this.q = (e.target as HTMLInputElement).value; this.page = 1; }} />
        <sw-segmented size="sm" label=${mt('treeTitle')} .value=${this.only} .options=${[{ value: 'all', label: `${mt('all')} (${data.items.length})` }, { value: 'left', label: `${mt('notPlacedShort')} (${left})` }]}
          @change=${(e: CustomEvent<SegmentedChange>) => { this.only = e.detail.value as 'all' | 'left'; this.page = 1; }}></sw-segmented></div>
      <div class="rows">${here.length ? here.map((r, i) => html`${i === firstLeft && this.only === 'all' && !q ? html`<div class="left">${mt('notPlacedYet')}</div>` : nothing}${this.row(r, offers, editable)}`) : html`<sw-state-panel compact state="empty" icon="check" heading=${mt(q ? 'nothingFound' : 'allPlaced')}></sw-state-panel>`}</div>
      ${this.note?.bad ? html`<div class="alert err" role="alert" data-save-error style="margin-block-start:var(--sw-s-3)">${this.note.text}</div>` : nothing}
      <div class="foot" ?data-tree-bulk=${this.many}>${this.many
          ? html`<b>${!picked.length ? mt('pickSome') : picked.length === 1 ? mt('pickedOne') : mt('pickedN', { n: picked.length })}</b>${picked.length ? html`<span>${mt('fedBy')}</span>
            <sw-dropdown label=${mt('fedBy')} placeholder=${mt('notChosen')} .items=${this.options(picked, true)} .value=${''} @change=${(e: CustomEvent<{ id: string }>) => { this.feed(picked, e.detail.id); this.picked = new Set(); }}></sw-dropdown>` : nothing}`
          : html`${changes ? html`<span class="mut" data-tree-changes>${changes === 1 ? mt('changesOne') : mt('changesN', { n: changes })}</span>` : nothing}${this.note && !this.note.bad ? html`<span class="ok" role="status" data-saved>${this.note.text}</span>` : nothing}`}
        ${pages > 1 ? html`<sw-pager .page=${page} .pages=${pages} @page-change=${(e: CustomEvent<{ page: number }>) => (this.page = e.detail.page)}></sw-pager>` : html`<span class="sp"></span>`}
        ${this.many
          ? html`<sw-button data-tree-many-done @click=${() => { this.many = false; this.picked = new Set(); }}>${mt('pickDone')}</sw-button>`
          : editable ? html`${changes ? html`<sw-button variant="ghost" ?disabled=${this.saving} @click=${() => { this.draft = new Map(); this.note = null; }}>${mt('undo')}</sw-button>` : nothing}
          <sw-button variant="primary" data-tree-save ?disabled=${!changes || this.saving} @click=${() => void this.save()}>${mt('save')}</sw-button>` : nothing}</div>
    </div><elec-settings-meter-sums></elec-settings-meter-sums>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-settings-meter-tree': ElecSettingsMeterTree;
  }
}
