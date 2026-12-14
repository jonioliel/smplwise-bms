import { LitElement, html } from 'lit';
import { customElement } from 'lit/decorators.js';
import '../components/recording-certificates-card';
import { SkinController } from '../design/skin';
import { ix } from '../i18n/insights';
import { rpt } from '../i18n/recording-proof';
import { insightCss } from '../insights/styles';
import { bubbleChrome } from '../styles/bubble-chrome';
import { leadReserveStyles } from '../styles/lead-reserve';

/**
 * REPORTS-ACCESS-2660: סקירה ודוחות › תעודות הקלטה (`#/tickets/recordings`) - the signed monthly recording certificates for whoever reads the
 * building reports (reports.building at the installation) and does not configure the system: the list, one certificate's details and its
 * PDF. Read only. Issuing, the verification and the settings stay on הגדרות › אחסון ותוכנית הקלטה (system.configure). The card reads the
 * server, and the server decides who reads (routers/recording_certificate.py `_reader`).
 */
@customElement('reports-recordings')
export class ReportsRecordings extends LitElement {
  readonly bubbleSkin = new SkinController(this);

  static styles = [insightCss, bubbleChrome, leadReserveStyles];

  render() {
    return html`<div class="head lead-head"><div><div class="crumbs"><a href="#/tickets/reports">${ix('crumbArea')}</a> › <a href="#/tickets/reports">${ix('crumbSection')}</a></div>
        <h1 data-reports-recordings>${ix('pageCerts')}</h1><p class="sub">${rpt('rSub')}</p></div></div>
      <recording-certificates-card reader></recording-certificates-card>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'reports-recordings': ReportsRecordings;
  }
}
