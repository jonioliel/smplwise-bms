import { LitElement, html, css, type TemplateResult } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-segmented';
import '../components/sw-state-panel';
import type { SegmentedChange } from '../components/sw-segmented';
import { describeError } from '../api/client';
import { energyAccess, onEnergyAccess, type EnergyAccess } from '../electricity/access';
import { href } from '../electricity/elec-routes';
import { navigate, replaceRoute } from '../router';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import './overview';
import './meter-page';
import './compare';
import './diagram';
import './alerts';
import { loadControl, type Control } from './data';
import type { GoDetail } from './parts';

const PATH = '/infra/electricity/control';
const VIEWS = ['overview', 'diagram', 'compare', 'alerts'] as const;
type View = (typeof VIEWS)[number];
type Layout = 'wide' | 'mid' | 'phone';

/**
 * METER-CONTROL-2780 (MOCKUP): "meter control", the page of the electricity area beside "meters", "accounts", "bills" and "customers". It shows the
 * meters of the meters page with what they measure now: all of them, the electrical diagram, a comparison, and the alerts; and the page of one
 * meter, which every other page of the area opens too. Everything on the screen is in its address: view, meter, part, from, values, by, place,
 * only, q, dense, metric, range, board, kind, ids. A control screen: it takes the height it is given and never scrolls (only the readings and the
 * management of one meter are a document).
 */
@customElement('elec-control-page')
export class ElecControlPage extends LitElement {
  /** Set by the electricity screen, as for each of its pages. */
  @property({ attribute: false }) segments: string[] = [];
  @property({ attribute: false }) params: URLSearchParams = new URLSearchParams();
  @state() private data: Control | null = null;
  @state() private error = '';
  @state() private layout: Layout = 'wide';
  @state() private access: EnergyAccess = energyAccess();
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
      overflow: hidden;
    }
    .in[data-doc] {
      position: static;
      overflow: visible;
    }
    .in > sw-segmented {
      flex: none;
      align-self: flex-start;
    }
    :host([data-layout='phone']) .in > sw-segmented {
      align-self: stretch;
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
    void this.load();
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

  private async load(): Promise<void> {
    try {
      this.data = await loadControl();
      this.error = '';
      this.toggleAttribute('data-mc-ready', true);
    } catch (err) {
      this.error = describeError(err);
    }
  }

  private readonly onGo = (e: CustomEvent<GoDetail>): void => {
    const next = new URLSearchParams(this.params);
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

  /** Where a meter's page goes back to: the page it was opened from (`from`: meters, account:<id>, customer:<id>), else the list here. */
  private back(): string | null {
    const [kind, id = ''] = (this.params.get('from') ?? '').split(':');
    if (kind === 'meters') return '#/infra/electricity/meters';
    return id && kind === 'account' ? href.account(id) : id && kind === 'customer' ? href.customer(id) : null;
  }

  render() {
    const { data, params, layout } = this;
    if (this.error) return html`<sw-state-panel state="error" heading=${mt('noRead')} hint=${this.error} @action=${() => void this.load()}></sw-state-panel>`;
    if (!data) return html`<sw-state-panel state="loading"></sw-state-panel>`;
    const id = params.get('meter');
    if (id) {
      const meter = data.meters.find((m) => m.id === id) ?? null;
      const doc = ['readings', 'manage'].includes(params.get('part') ?? '');
      return html`<div class="in" ?data-doc=${doc}>${meter
        ? html`<elec-meter-page class="view" layout=${layout} .meterId=${meter.id} ?canManage=${this.access.manage} .meter=${meter} .meters=${data.meters} .alerts=${data.alerts.get(meter.id) ?? []} .params=${params} .back=${this.back()}
            @changed=${() => void this.load()} @close=${() => navigate(PATH)}></elec-meter-page>`
        : html`<sw-state-panel state="empty" icon="bolt" heading=${mt('gone')} actionLabel=${mt('vw_overview')} @action=${() => navigate(PATH)}></sw-state-panel>`}</div>`;
    }
    const view = VIEWS.includes(params.get('view') as View) ? (params.get('view') as View) : 'overview';
    const count = [...data.alerts.values()].flat().filter((a) => a.kind !== 'never').length;
    return html`<div class="in"><sw-segmented size="sm" ?block=${layout === 'phone'} label=${mt('views')} .value=${view} .options=${VIEWS.map((v) => ({ value: v, label: mt((layout === 'phone' ? `vs_${v}` : `vw_${v}`) as MeterControlKey), ...(v === 'alerts' && layout !== 'phone' ? { count } : {}) }))}
        @change=${(e: CustomEvent<SegmentedChange>) => navigate(PATH, e.detail.value === 'overview' ? {} : { view: e.detail.value })}></sw-segmented>
      <div class="view">${this.view(view, data)}</div></div>`;
  }

  private view(view: View, { list, meters, alerts, silentAfter }: Control): TemplateResult {
    const { params, layout } = this;
    if (view === 'diagram') return html`<mc-diagram layout=${layout} .meters=${meters} .alerts=${alerts} .params=${params}></mc-diagram>`;
    if (view === 'compare') return html`<mc-compare layout=${layout} .meters=${meters} .params=${params}></mc-compare>`;
    if (view === 'alerts') return html`<mc-alerts layout=${layout} .meters=${meters} .alerts=${alerts} .params=${params} .silentAfter=${silentAfter}></mc-alerts>`;
    return html`<mc-overview layout=${layout} .source=${list} .meters=${meters} .alerts=${alerts} .params=${params}></mc-overview>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'elec-control-page': ElecControlPage;
  }
}
