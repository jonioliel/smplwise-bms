import { LitElement, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import '../components/sw-page';
import { tr } from '../i18n/msg/shift-area';
import { onTabsConfig } from '../shell/nav';
import { shiftAccess } from './area-store';
import './settings-page';

const asked = () => new URLSearchParams(window.location.hash.split('?')[1]).get('pane') === 'summary';

/**
 * SHIFT-SCREENS-2820: הגדרות › משמרת (`#/system/shift`), a page of its own. Until 2.82 it was a page of הגדרות › אבטחה.
 * Whoever may configure the teams sees their settings, and from the last card the summary and the handover (`?pane=summary`), with a way
 * back. For everybody else, and on a server without the area, the summary is the whole page.
 */
@customElement('system-shift')
export class SystemShift extends LitElement {
  @state() private summary = asked();
  private readonly follow = () => { this.summary = asked(); };
  private off?: () => void;

  connectedCallback() {
    super.connectedCallback();
    this.follow();
    window.addEventListener('hashchange', this.follow);
    this.off = onTabsConfig(() => this.requestUpdate()); // the shell may learn after this page who has the area
  }
  disconnectedCallback() {
    this.off?.();
    window.removeEventListener('hashchange', this.follow);
    super.disconnectedCallback();
  }

  render() {
    const area = !!shiftAccess()?.can_configure;
    const inner = area && this.summary;
    return html`<sw-page heading=${inner ? tr('סיכום ומסירת משמרת') : tr('משמרת')} backHref=${inner ? '/system/shift' : ''}>
      <shift-settings-page .area=${area} .summary=${this.summary || !area}></shift-settings-page></sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-shift': SystemShift;
  }
}
