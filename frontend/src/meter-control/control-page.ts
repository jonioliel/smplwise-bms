import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-state-panel';
import '../components/sw-building-filter';
import '../components/sw-icon';
import { focusIfLost } from '../components/focus-return';
import { focusLost } from '../components/modal-stack';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../electricity/access';
import { href } from '../electricity/elec-routes';
import { navigate, replaceRoute } from '../router';
import { INFRA_CONTROL_VIEWS } from '../shell/nav';
import { mt } from '../i18n/meter-control';
import './overview';
import './meter-page';
import './compare';
import './whole';
import './alerts';
import type { Control } from './data';
import type { GoDetail } from './parts';
import { ControlData, controlStore } from './store';
import { partOf, viewsOf, type Layout } from './tab-items';
import { TabRows } from './tabs';
import { sinceText } from './when';
import { isVirtual } from '../api/electricity-virtual';
import '../virtual-meters/dialog';
import '../virtual-meters/page';
import { VirtualData, virtualStore } from '../virtual-meters/store';

const PATH = '/infra/electricity/control';

/**
 * METER-CONTROL-2780: "meter control", the page of the electricity area beside "meters", "accounts", "bills" and "customers". It shows the
 * meters of the meters page with what they measure now: all of them, the electrical diagram, a comparison, and the alerts; and the page of one
 * meter, which every other page of the area opens too. Everything on the screen is in its address: view, meter, part, from, values, by, place,
 * only, q, dense, metric, range, board, tree, open, kind, ids. A control screen: it takes the height it is given and never scrolls (only the readings and the
 * management of one meter are a document).
 */
@customElement('elec-control-page')
export class ElecControlPage extends LitElement {
  /** Set by the electricity screen, as for each of its pages. */
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private layout: Layout = 'wide';
  @state() private access: EnergyAccess = energyAccess();
  private readonly rows = new TabRows(this);
  protected readonly control = new ControlData(this, true);
  protected readonly virtual = new VirtualData(this);
  private stop?: () => void;
  private ro?: ResizeObserver;

  /* the inner box is out of the flow, so the page never asks for more height than the screen has; a document (readings, management) is in it */
  static styles = css`
    :host {
      display: block;
      position: relative;
      min-block-size: 30rem;
    }
    .in {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .in[data-doc] {
      position: static;
    }
    .in > sw-tabs {
      flex: none;
      align-self: flex-start;
    }
    :host([data-layout='phone']) .in > sw-tabs {
      align-self: stretch;
    }
    .old {
      flex: none;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0;
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    sw-building-filter {
      flex: none;
      align-self: flex-start;
    }
    .view {
      flex: 1 1 0;
      min-block-size: 0;
    }
    .in[data-doc] .view {
      flex: none;
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.stop = onEnergyAccess((a) => (this.access = a));
    this.addEventListener('mc-go', this.onGo as EventListener);
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      const next: Layout = w < 600 ? 'phone' : w < 1080 ? 'mid' : 'wide';
      this.dataset.layout = next;
      this.layout = next;
    });
    this.ro.observe(this);
  }
  disconnectedCallback() {
    this.stop?.();
    this.removeEventListener('mc-go', this.onGo as EventListener);
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private readonly onGo = (e: CustomEvent<GoDetail>): void => {
    const next = new URLSearchParams(this.params);
    // another filter or board begins at its first page; into a meter and back, the page stays
    if (!next.has('meter') && !['meter', 'page', 'bus'].some((k) => k in e.detail.patch)) for (const k of ['page', 'bus']) next.delete(k);
    for (const [k, v] of Object.entries(e.detail.patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (e.detail.push) navigate(PATH, Object.fromEntries(next));
    else {
      replaceRoute(PATH, next);
      this.params = next;
    }
  };

  private go(patch: GoDetail['patch']): void {
    this.dispatchEvent(new CustomEvent<GoDetail>('mc-go', { detail: { patch, push: false } }));
  }

  /** The meter was removed: the page says so itself. The dialogs of the page tell their own closing the same way, and that is no reason to leave. */
  private readonly onRemoved = (e: Event): void => {
    if (e.composedPath()[0] === e.currentTarget) navigate(PATH);
  };

  /** Where a meter's page goes back to: the page it was opened from (`from`: meters, account:<id>, customer:<id>), else the list here. */
  private back(): string | null {
    const [kind, id = ''] = (this.params.get('from') ?? '').split(':');
    if (kind === 'meters') return '#/infra/electricity/meters';
    return id && kind === 'account' ? href.account(id) : id && kind === 'customer' ? href.customer(id) : null;
  }

  updated(changed: Map<string, unknown>) {
    this.toggleAttribute('data-mc-ready', !!controlStore.data);
    const before = changed.get('params') as URLSearchParams | undefined;
    if (before && before.get('meter') !== this.params.get('meter')) void this.follow(before.get('meter'));
  }

  /** The link that opened a meter is gone with its list, and so is "back": the focus goes to the name of the meter, and on the way back to its link. */
  private async follow(from: string | null): Promise<void> {
    const to = this.params.get('meter');
    const find = (root: ParentNode): HTMLElement | null => {
      for (const e of root.querySelectorAll<HTMLElement>('*')) {
        if (to ? e.hasAttribute('data-meter-name') : e.localName === 'a' && e.tabIndex >= 0 && new URLSearchParams((e.getAttribute('href') ?? '').split('?')[1]).get('meter') === from) return e;
        const inner = e.shadowRoot && find(e.shadowRoot);
        if (inner) return inner;
      }
      return null;
    };
    // the lists are drawn after they are measured
    for (let i = 0; i < 40 && this.isConnected && this.params.get('meter') === to && focusLost(); i += 1) {
      await new Promise(requestAnimationFrame);
      focusIfLost(find(this.renderRoot));
    }
  }

  render() {
    const { params, layout } = this;
    const { data, lines, phase, error } = controlStore;
    if (phase === 'off') return html`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${mt('off')} hint=${mt('offHint')} actionLabel=${mt('toMeters')} @action=${() => navigate('/infra/electricity/meters')}></sw-state-panel>`;
    if (!data) return phase === 'error' ? html`<sw-state-panel state="error" heading=${mt('failed')} hint=${error} @action=${() => void controlStore.again()}></sw-state-panel>` : html`<sw-state-panel state="loading"></sw-state-panel>`;
    if (!data.list.length && !controlStore.building) return html`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${mt('noMeters')} hint=${mt(this.access.manage ? 'noMetersHint' : 'noMetersAsk')} actionLabel=${mt('toMeters')} @action=${() => navigate('/infra/electricity/meters')}></sw-state-panel>`;
    // what was read before a read that failed, or before the connection dropped, stays on the screen and says from when it is
    const old = phase === 'error' || data.reason === 'disconnected' ? html`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${mt(phase === 'error' ? 'stoodStill' : 'cutOff', { t: sinceText(data.at) })}</p>` : nothing;
    const id = params.get('meter');
    if (id && isVirtual(id)) return html`<div class="in">${old}<vm-page class="view" layout=${layout} .meterId=${id} .data=${data} .params=${params} .back=${this.back()}></vm-page></div>`;
    if (id) {
      const meter = data.meters.find((m) => m.id === id) ?? null;
      const doc = ['readings', 'manage'].includes(partOf(params));
      return html`<div class="in" ?data-doc=${doc}>${old}${meter
        ? html`<elec-meter-page class="view" layout=${layout} .meterId=${meter.id} ?canManage=${this.access.manage} .meter=${meter} .data=${data} .lines=${lines} .params=${params} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`
        : html`<sw-state-panel state="empty" icon="bolt" heading=${mt('gone')} actionLabel=${INFRA_CONTROL_VIEWS[0]?.label ?? ''} @action=${() => navigate(PATH)}></sw-state-panel>`}</div>`;
    }
    const { items, at } = viewsOf(params);
    const count = [...data.alerts.values()].flat().filter((a) => a.kind !== 'never').length;
    const phone = layout === 'phone';
    const building = (data.buildings?.buildings.length ?? 0) > 1 ? html`<sw-building-filter .filter=${data.buildings} value=${controlStore.building} @building-change=${(e: CustomEvent<{ value: string }>) => controlStore.choose(e.detail.value)}></sw-building-filter>` : nothing;
    return html`<div class="in">${old}${this.rows.bar({ section: 'infra.electricity.control', label: mt('views'), at, phone, items: items.map((t) => (t.id === 'alerts' && count && (!phone || this.rows.asMenu(items.length)) ? { ...t, count } : t)) })}${building}
      <div class="view">${this.view(at, data)}</div>${params.get('dlg') === 'virtual' && virtualStore.canManage ? html`<vm-dialog .meters=${data.building ? null : data.list} @saved=${(e: CustomEvent<{ id: string }>) => this.go({ dlg: null, meter: e.detail.id })} @close=${() => this.go({ dlg: null })}></vm-dialog>` : nothing}</div>`;
  }

  private view(view: string, data: Control): TemplateResult {
    const { params, layout } = this;
    const { lines } = controlStore;
    const { manage } = this.access;
    // the server says who may see the whole tree and keeps its numbers from everyone else, whatever the address asks for
    if (view === 'diagram') return data.wholeTree ? html`<mc-whole layout=${layout} .data=${data} .lines=${lines} .params=${params} ?canManage=${manage}></mc-whole>`
      : html`<mc-diagram layout=${layout} .data=${data} .lines=${lines} .params=${params} ?canManage=${manage}></mc-diagram>`;
    if (view === 'compare') return html`<mc-compare layout=${layout} .data=${data} .params=${params}></mc-compare>`;
    if (view === 'alerts') return html`<mc-alerts layout=${layout} .data=${data} .params=${params} ?canManage=${manage}></mc-alerts>`;
    return html`<mc-overview layout=${layout} .data=${data} .lines=${lines} .params=${params} ?canManage=${manage}></mc-overview>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-control-page': ElecControlPage;
  }
}
