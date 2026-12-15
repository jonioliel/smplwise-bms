import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-checkbox';
import '../components/sw-icon';
import '../components/sw-toggle';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import { ApiError } from '../api/client';
import { sendDeliveryTest, type DeliveryRecipient, type DeliveryTestResult, type DeliveryViewing } from '../api/insights';
import { SkinController } from '../design/skin';
import { ix, type IxKey } from '../i18n/insights';
import { bubbleChrome } from '../styles/bubble-chrome';
import { fmtWhen, reasonWords } from './model';
import { insightCss } from './styles';
import { lastMonthText, toggledIn, viewingTestError } from './viewing-delivery-logic';

const LIMIT = 6;

/**
 * SHIFT-AUTO-2670: the camera viewing report's part of the monthly delivery card (Settings > infrastructure > insights and reports). Same day,
 * hour and language as the building report, its own switch and its own readers: only people who may open that report, each at his own e-mail.
 * The parent owns the draft and the save (`viewing-users`, `viewing-switch`); the test goes to the caller alone and is sent from here
 * (`viewing-tested` = read the card again). Rendered only when the server sent this part - the caller may open the report himself.
 */
@customElement('viewing-delivery')
export class ViewingDelivery extends LitElement {
  readonly bubbleSkin = new SkinController(this);
  /** The part the server sent (named `info`: `part` is the element's own CSS-parts list). */
  @property({ attribute: false }) info!: DeliveryViewing;
  /** The draft of the list (the parent's, unsaved picks included). */
  @property({ attribute: false }) users: string[] = [];
  @property({ type: Boolean }) locked = false;
  @property({ type: Boolean }) canEnable = false;
  @property({ type: Boolean }) mailReady = false;
  @property({ attribute: false }) meEmail: string | null = null;
  @state() private all = false;
  @state() private busy = false;
  @state() private result: DeliveryTestResult | { error: string } | null = null;

  static styles = [insightCss, bubbleChrome, css`
    /* a section of the monthly delivery card, not a page: drop the screen sheet's page padding and width cap (insightCss :host) */
    :host { display: block; padding: 0; max-inline-size: none; }
    .ch-h h3 { margin: 0; }
  `];

  private async test() {
    if (this.busy) return;
    this.busy = true;
    this.result = null;
    try {
      this.result = await sendDeliveryTest('me', 'viewing');
      this.dispatchEvent(new CustomEvent('viewing-tested'));
    } catch (e) {
      this.result = { error: viewingTestError(e instanceof ApiError ? e.body.code : null) };
    } finally {
      this.busy = false;
    }
  }

  private table() {
    const people = this.info.recipients;
    const cols: TableColumn<DeliveryRecipient>[] = [
      { key: 'name', label: ix('deliveryRecipients'), render: (u) => html`<span class="t1">${u.name}</span>${u.roles.length ? html`<span class="t2">${u.roles.join(' · ')}</span>` : nothing}` },
      {
        key: 'mail', label: ix('colOwnMail'),
        render: (u) => {
          const picked = this.users.includes(u.id);
          return html`<sw-checkbox data-viewing-user=${u.id} .checked=${picked} ?disabled=${u.email_reach !== 'ok' && !picked} label=${ix('viewingMailOf', { name: u.name })} labelHidden
              @change=${() => this.dispatchEvent(new CustomEvent('viewing-users', { detail: { users: toggledIn(this.users, u.id) } }))}></sw-checkbox>
            ${u.email_reach === 'ok' ? html`<span class="num mut">${u.email_hint}</span>` : html`<span class="mut">${ix(`mailReach_${u.email_reach}` as IxKey)}</span>`}`;
        },
      },
    ];
    const shown = this.all ? people : people.slice(0, LIMIT);
    return html`<sw-table bare static-rows data-viewing-recipients .columns=${cols as unknown as TableColumn[]} .rows=${shown as unknown as Record<string, unknown>[]}
        .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-viewing-recipient': String(r.id) })}></sw-table>
      ${people.length > LIMIT || this.info.ineligible ? html`<div class="pad people-foot">
        ${people.length > LIMIT ? html`<button class="btn" data-viewing-all aria-expanded=${this.all ? 'true' : 'false'} @click=${() => (this.all = !this.all)}>${this.all ? ix('showFewer') : ix('showAllPeople', { n: people.length })}</button>` : nothing}
        ${this.info.ineligible ? html`<span class="muted" data-viewing-ineligible>${ix('peopleNoPermission', { n: this.info.ineligible })}</span>` : nothing}</div>` : nothing}`;
  }

  private testRow() {
    const r = this.result;
    const last = this.info.last_test;
    let line: unknown = nothing;
    if (!this.mailReady) line = html`<span class="muted">${ix('problem_email_not_configured')}</span>`;
    else if (!this.meEmail) line = html`<span class="muted">${ix('testNoTarget')}</span>`;
    else if (r && 'error' in r) line = html`<span class="ferr" role="alert" data-viewing-test-result="error">${ix(`testErr_${r.error}` as IxKey)}</span>`;
    else if (r) line = html`<span class=${r.status === 'sent' ? 'state s-ok' : 'state s-bad'} data-viewing-test-result=${r.status}>${r.status === 'sent' ? ix(r.attached ? 'testSentPdf' : 'testSentText', { a: r.to }) : ix('testFailed', { why: reasonWords(r.reason) })}</span>`;
    else if (last?.at) line = html`<span class="muted" data-viewing-test-last>${ix('testLast', { t: fmtWhen(last.at), by: last.by ?? '-', outcome: last.status === 'sent' ? ix('stSent') : ix('stFailed') })}</span>`;
    return html`<div class="pad test-row" data-viewing-test>
      <div class="test-ctl"><button class="btn" data-viewing-test-send ?disabled=${!this.mailReady || !this.meEmail || this.busy} aria-busy=${this.busy ? 'true' : 'false'} @click=${() => void this.test()}>
        <sw-icon name="mail" size="16"></sw-icon>${this.busy ? ix('testSending') : ix('viewingTestSend')}</button></div>
      <div class="test-out" aria-live="polite">${line}</div></div>`;
  }

  render() {
    const p = this.info;
    if (!p) return nothing;
    const on = p.enabled;
    return html`<div class="ch-h sub"><h3 id="vt">${ix('viewingTitle')}</h3>
        <span class="sw" style="padding:0"><span class="muted" data-viewing-state>${ix(on ? 'viewingOn' : 'deliveryOff')}</span>
          <sw-toggle controlled data-viewing-switch .checked=${on} ?disabled=${this.locked || (!on && (!this.canEnable || p.problems.length > 0))} label=${ix('viewingEnable')} labelHidden
            @change=${(e: CustomEvent<{ checked: boolean }>) => this.dispatchEvent(new CustomEvent('viewing-switch', { detail: { on: e.detail.checked } }))}></sw-toggle></span></div>
      <div class="pad muted" data-viewing-what>${ix('viewingWhat')}${on && p.next_send ? html` <span class="num" data-viewing-next>${ix('deliveryNext', { t: fmtWhen(p.next_send) })}</span>` : nothing}</div>
      ${!on && p.problems.length ? html`<div class="pad ferr" data-viewing-problems>${ix('deliverySetupMissing')} ${p.problems.map((x) => ix(`problem_${x}` as IxKey)).join(' · ')}</div>` : nothing}
      ${this.table()}${this.testRow()}
      <div class="pad muted" data-viewing-last>${lastMonthText(p.last)}</div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'viewing-delivery': ViewingDelivery;
  }
}
