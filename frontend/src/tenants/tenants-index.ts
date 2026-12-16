import { LitElement, html, css } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import { html as shtml, unsafeStatic } from 'lit/static-html.js';
import '../components/sw-page';
import '../components/sw-state-panel';
import type { RouteState } from '../router';
import { canNav, isApi } from '../api/session';
import { visibleTabs } from '../shell/nav';
import { ts } from '../i18n/tenants-screens';
import { TENANTS_SCREENS, TENANTS_TABS, onTenants, tenantsAreaLabel, tenantsModuleOn, tenantsSectionOf, type TenantsSectionId } from './shell';

/**
 * TENANTS-CORE-2690: the Tenant Relations category's page (#/tenants/<section>) - one page heading in the site kind's words, and the
 * section's screen from the registry (tenants/shell.ts TENANTS_SCREENS), loaded on first use and drawn once its chunk landed (never
 * upgraded in place). The shell draws the category's tab row; the notice board tab (#/tenants/board) is drawn by the shell itself
 * (TENANTS-BOARD-2690: the board's own screen, exactly as at #/devices/notices).
 * A bare #/tenants, or a section this user is not offered, opens the first tab he is offered; the module switched off answers with
 * the "off" state (the server answers its uniform "not found" anyway).
 */
@customElement('tenants-index')
export class TenantsIndex extends LitElement {
  @property({ attribute: false }) route: RouteState | null = null;
  @state() private loaded = new Set<string>();
  @state() private failed = '';
  private stop?: () => void;

  static styles = css`
    :host { display: block; min-inline-size: 0; }
  `;

  connectedCallback() {
    super.connectedCallback();
    this.stop = onTenants(() => this.requestUpdate());
  }

  disconnectedCallback() {
    this.stop?.();
    super.disconnectedCallback();
  }

  private ensure(id: Exclude<TenantsSectionId, 'board'>) {
    const screen = TENANTS_SCREENS[id];
    if (!screen || this.loaded.has(screen.tag) || customElements.get(screen.tag)) return;
    screen.load().then(
      () => (this.loaded = new Set([...this.loaded, screen.tag])),
      () => (this.failed = screen.tag),
    );
  }

  render() {
    const heading = tenantsAreaLabel();
    if (!tenantsModuleOn()) return html`<sw-page heading=${heading}><sw-state-panel state="empty" icon="users" heading=${ts('offTitle')} hint=${ts('offHint')} data-tenants-state="off"></sw-state-panel></sw-page>`;
    const offered = visibleTabs(TENANTS_TABS, isApi(), canNav);
    const id = tenantsSectionOf(this.route?.segments ?? []);
    const tab = offered.find((t) => t.id === id);
    if (!tab || id === null || id === 'board') {
      const first = offered[0]?.href;
      if (first) queueMicrotask(() => window.location.replace(first));
      return first ? html`<sw-page heading=${heading}><sw-state-panel state="loading"></sw-state-panel></sw-page>`
        : html`<sw-page heading=${heading}><sw-state-panel state="forbidden" heading=${ts('forbidden')} data-tenants-state="forbidden"></sw-state-panel></sw-page>`;
    }
    const screen = TENANTS_SCREENS[id];
    if (!screen) return html`<sw-page heading=${heading}><sw-state-panel state="forbidden" heading=${ts('forbidden')}></sw-state-panel></sw-page>`;
    this.ensure(id);
    if (this.failed === screen.tag) return html`<sw-page heading=${heading}><sw-state-panel state="error" heading=${ts('loadError')} actionLabel=${ts('retry')} @action=${() => { this.failed = ''; this.ensure(id); }}></sw-state-panel></sw-page>`;
    if (!customElements.get(screen.tag)) return html`<sw-page heading=${heading}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;
    const tag = unsafeStatic(screen.tag);
    return html`<sw-page heading=${heading} data-tenants-section=${id}>${shtml`<${tag} .route=${this.route}></${tag}>`}</sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'tenants-index': TenantsIndex;
  }
}
