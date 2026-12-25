import { LitElement, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import '../components/sw-page';
import { tr } from '../i18n/msg/shift-area';
import './settings-page';

/** SHIFT-SCREENS-2820: הגדרות › משמרת (`#/system/shift`), a page of its own. Until 2.82 it was a page of הגדרות › אבטחה. */
@customElement('system-shift')
export class SystemShift extends LitElement {
  render() {
    return html`<sw-page heading=${tr('משמרת')}><shift-settings-page></shift-settings-page></sw-page>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'system-shift': SystemShift;
  }
}
