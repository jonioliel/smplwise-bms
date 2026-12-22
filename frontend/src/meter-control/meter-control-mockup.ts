import { LitElement, html, css, nothing, type TemplateResult } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import '../components/sw-tabs';
import '../components/sw-segmented';
import type { SegmentedChange } from '../components/sw-segmented';
import type { TabItem } from '../components/sw-tabs';
import { ToastController } from '../components/toast-controller';
import { navigate, parseRoute, replaceRoute } from '../router';
import { INFRA_ELECTRICITY_PAGES, tabStyleOf } from '../shell/nav';
import { mt, type MeterControlKey } from '../i18n/meter-control';
import './overview';
import './meter-page';
import './compare';
import './diagram';
import './alerts';
import { METERS, rescale, sinceOf, worstOf } from './fixtures';
import { alertsOf, type ControlMeter, type MeterAlert } from './model';
import type { GoDetail } from './parts';

const PATH = '/mockup/meter-control';
const VIEWS = ['overview', 'diagram', 'compare', 'alerts'] as const;
type View = (typeof VIEWS)[number];
type Layout = 'wide' | 'mid' | 'phone';

/**
 * METER-CONTROL-2780 (MOCKUP, for the owner's approval; every number is invented and nothing reaches a server): the meter control screen, the
 * fifth page of the electricity area. `#/mockup/meter-control`, not in the menu, fetched only when its address is opened
 * (shell/lazy-screens.ts). Everything the screen shows is in its address: view (overview | diagram | compare | alerts), meter, values, by,
 * place, only, q, dense, metric, range, board, kind, ids; `data=worst` loads the values that break a screen, `data=one` a building of one
 * meter. A control screen: it never scrolls.
 */
@customElement('meter-control-mockup')
export class MeterControlMockup extends LitElement {
  @state() private params = new URLSearchParams();
  @state() private layout: Layout = 'wide';
  private meters: readonly ControlMeter[] = METERS;
  private alerts: ReadonlyMap<string, readonly MeterAlert[]> = new Map();
  private set = '';
  private readonly toaster = new ToastController(this, { ms: 3000 });
  private ro?: ResizeObserver;
  private readonly onHash = () => this.readRoute();

  static styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      block-size: 100%;
      position: relative;
      overflow: hidden;
    }
    sw-page {
      flex: 1;
      block-size: 100%;
      min-block-size: 0;
      padding-block-end: 0;
      display: flex;
      flex-direction: column;
    }
    .demo {
      padding: 0.2rem 0.65rem;
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .rows {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2) var(--sw-s-4);
      min-inline-size: 0;
    }
    :host([data-layout='phone']) .rows {
      flex-direction: column;
      align-items: stretch;
    }
    .body {
      flex: 1 1 0;
      min-block-size: 0;
      padding-block-end: var(--sw-s-4);
    }
    .toast {
      position: absolute;
      inset-block-end: var(--sw-s-5);
      inset-inline: 0;
      z-index: 5;
      inline-size: fit-content;
      max-inline-size: 90%;
      margin-inline: auto;
      padding: var(--sw-s-2) var(--sw-s-4);
      border-radius: var(--sw-r-pill);
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      font-size: var(--sw-fs-sm);
    }
    :host([data-layout='phone']) .body {
      padding-block-end: var(--sw-s-2);
    }
  `;

  connectedCallback() {
    super.connectedCallback();
    window.addEventListener('hashchange', this.onHash);
    this.addEventListener('mc-go', this.onGo as EventListener);
    this.readRoute();
    this.ro = new ResizeObserver(([e]) => {
      const w = e?.contentRect.width ?? 0;
      const next: Layout = w < 600 ? 'phone' : w < 1080 ? 'mid' : 'wide';
      this.dataset.layout = next;
      this.layout = next;
      this.toggleAttribute('data-mc-ready', w > 0);
    });
    this.ro.observe(this);
  }
  disconnectedCallback() {
    window.removeEventListener('hashchange', this.onHash);
    this.removeEventListener('mc-go', this.onGo as EventListener);
    this.ro?.disconnect();
    super.disconnectedCallback();
  }

  private readRoute(): void {
    this.params = parseRoute().params;
    const set = this.params.get('data') ?? '';
    if (this.alerts.size && set === this.set) return;
    this.set = set;
    rescale(set === 'worst');
    this.meters = set === 'worst' ? worstOf(METERS) : set === 'one' ? METERS.filter((m) => m.role === 'main') : METERS;
    this.alerts = new Map(this.meters.map((m) => [m.id, alertsOf(m, this.meters, sinceOf)]));
  }

  private readonly onGo = (e: CustomEvent<GoDetail>): void => {
    const next = new URLSearchParams(this.params);
    for (const [k, v] of Object.entries(e.detail.patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (e.detail.push) {
      navigate(PATH, Object.fromEntries(next));
      return;
    }
    replaceRoute(PATH, next);
    this.params = next;
  };

  render() {
    const p = this.params;
    const meter = this.meters.find((m) => m.id === p.get('meter')) ?? null;
    const view = VIEWS.includes(p.get('view') as View) ? (p.get('view') as View) : 'overview';
    const faults = [...this.alerts.values()].flat().filter((a) => a.kind !== 'never').length;
    // the new page stands beside the four the area has today
    const tabs: TabItem[] = [INFRA_ELECTRICITY_PAGES[0] as TabItem, { id: 'control', label: mt('tab'), href: `#${PATH}` }, ...INFRA_ELECTRICITY_PAGES.slice(1)];
    return html`<sw-page heading=${mt('area')}><span slot="actions" class="demo">${mt('demo')}</span>
      <div class="rows"><sw-tabs .items=${tabs} active="control" .variant=${tabStyleOf('infra.electricity')}></sw-tabs>
        ${meter ? nothing : html`<sw-segmented size="sm" ?block=${this.layout === 'phone'} label=${mt('views')} .value=${view} .options=${VIEWS.map((v) => ({ value: v, label: mt((this.layout === 'phone' ? `vs_${v}` : `vw_${v}`) as MeterControlKey), ...(v === 'alerts' && this.layout !== 'phone' ? { count: faults } : {}) }))}
          @change=${(e: CustomEvent<SegmentedChange>) => navigate(PATH, { ...(e.detail.value === 'overview' ? {} : { view: e.detail.value }), ...(this.set ? { data: this.set } : {}) })}></sw-segmented>`}</div>
      <div class="body" @mc-customer=${() => this.toaster.show(mt('customerDemo'))}>${this.view(view, meter)}</div>${this.toaster.visible ? html`<div class="toast" role="status">${this.toaster.text}</div>` : nothing}</sw-page>`;
  }

  private view(view: View, meter: ControlMeter | null): TemplateResult {
    const { meters, alerts, params, layout } = this;
    if (meter) return html`<mc-meter-page layout=${layout} .meter=${meter} .meters=${meters} .alerts=${alerts} .params=${params}></mc-meter-page>`;
    if (view === 'diagram') return html`<mc-diagram layout=${layout} .meters=${meters} .alerts=${alerts} .params=${params}></mc-diagram>`;
    if (view === 'compare') return html`<mc-compare layout=${layout} .meters=${meters} .params=${params}></mc-compare>`;
    if (view === 'alerts') return html`<mc-alerts layout=${layout} .meters=${meters} .alerts=${alerts} .params=${params}></mc-alerts>`;
    return html`<mc-overview layout=${layout} .meters=${meters} .alerts=${alerts} .params=${params}></mc-overview>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'meter-control-mockup': MeterControlMockup;
  }
}
