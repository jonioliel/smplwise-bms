import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';
import '../components/sw-sheet';
import '../components/sw-button';
import '../components/sw-checkbox';
import { checkedOf } from '../components/sw-checkbox-logic';
import '../components/sw-pager';
import '../components/sw-table';
import type { TableColumn } from '../components/sw-table';
import type { ShiftDeliveryConfig, ShiftDeliveryEdit, ShiftDeliveryRecipient, ShiftDeliveryRow, ShiftDeliveryView } from '../api/shift-handover';
import { deliveryWhy, pageOf, rowView, spanText, toggledIn } from '../api/shift-delivery-logic';
import { docLang } from '../i18n/core';
import { ix, type IxKey } from '../i18n/insights';
import { sh } from '../i18n/shift-handover';

const sheetCss = css`
  :host { display: contents; }
  .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow-wrap: anywhere; }
  .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); overflow-wrap: anywhere; }
  .pick { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  .note { margin: var(--sw-s-2) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .chip { display: inline-flex; border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2); font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
  .chip[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .chip[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .chip[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
  .foot .sp { flex: 1; }
  /* a phone keeps the three columns (name, e-mail, WhatsApp): narrower cells, so a long name and a masked address still fit the sheet */
  @media (max-width: 47.9375em) {
    sw-table { --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-1); }
  }
`;
const asRows = (rows: readonly unknown[]) => rows as Record<string, unknown>[];
const asCols = (cols: readonly unknown[]) => cols as TableColumn[];

/**
 * SHIFT-AUTO-2670: who gets the shift summary - everyone who may read it (the server lists only them, and people already chosen who no longer
 * may), each by e-mail and / or WhatsApp, 6 a page. Picks are drafts of the card: `pick` {email_users | whatsapp_users}; `close`.
 */
@customElement('shift-delivery-people')
export class ShiftDeliveryPeople extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) data: ShiftDeliveryView | null = null;
  @property({ attribute: false }) config: ShiftDeliveryConfig | null = null;
  @state() private page = 1;

  static styles = sheetCss;

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('open') && this.open) this.page = 1;
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  private pick(list: 'email_users' | 'whatsapp_users', id: string, on: boolean) {
    if (!this.config) return;
    this.dispatchEvent(new CustomEvent<ShiftDeliveryEdit>('pick', { detail: { [list]: toggledIn(this.config[list], id, on) }, bubbles: true, composed: true }));
  }

  render() {
    const { data, config } = this;
    if (!this.open || !data || !config) return nothing;
    const at = pageOf(data.recipients, this.page);
    const cols: TableColumn<ShiftDeliveryRecipient>[] = [
      { key: 'name', label: sh('dColName'), render: (u) => html`<span class="t1"><bdi>${u.name}</bdi></span>${u.roles.length ? html`<span class="t2">${u.roles.join(' · ')}</span>` : nothing}` },
      {
        key: 'mail', label: sh('dTestMail'),
        render: (u) => {
          const on = config.email_users.includes(u.id);
          const why = u.email_reach === 'no_permission' ? sh('dNoRight') : ix(`mailReach_${u.email_reach}` as IxKey);
          return html`<span class="pick"><sw-checkbox data-pick-mail=${u.id} .checked=${on} ?disabled=${u.email_reach !== 'ok' && !on} label=${sh('dPickMail', { name: u.name })} labelHidden
            @change=${(e: Event) => this.pick('email_users', u.id, checkedOf(e))}></sw-checkbox>
            <span class="t2">${u.email_reach === 'ok' ? html`<bdi>${u.email_hint}</bdi>` : why}</span></span>`;
        },
      },
      {
        key: 'wa', label: sh('dTestWa'),
        render: (u) => {
          const on = config.whatsapp_users.includes(u.id);
          const why = u.reach === 'ok' ? '' : u.reach === 'no_permission' ? sh('dNoRight') : ix(`reach_${u.reach}` as IxKey);
          return html`<span class="pick"><sw-checkbox data-pick-wa=${u.id} .checked=${on} ?disabled=${u.reach !== 'ok' && !on} label=${sh('dPickWa', { name: u.name })} labelHidden
            @change=${(e: Event) => this.pick('whatsapp_users', u.id, checkedOf(e))}></sw-checkbox>${why ? html`<span class="t2">${why}</span>` : nothing}</span>`;
        },
      },
    ];
    const others = data.ineligible;
    return html`<sw-sheet open wide heading=${sh('dWho')} @close=${() => this.close()} data-delivery-people>
      <sw-table bare static-rows keep-columns .columns=${asCols(cols)} .rows=${asRows(at.rows)} .rowAttrs=${(r: Record<string, unknown>) => ({ 'data-person': String(r.id) })}></sw-table>
      ${others ? html`<p class="note" data-ineligible>${others === 1 ? sh('dIneligibleOne') : sh('dIneligible', { n: others })}</p>` : nothing}
      <div class="foot" slot="footer">
        ${at.pages > 1 ? html`<sw-pager .page=${at.page} .pages=${at.pages} data-people-pager @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
        <span class="sp"></span>
        <sw-button variant="primary" data-people-done @click=${() => this.close()}>${sh('dDone')}</sw-button>
      </div>
    </sw-sheet>`;
  }
}

/** SHIFT-AUTO-2670: the last shift's messages, person by person: the channel, what happened and why, 6 a page. Event: `close`. */
@customElement('shift-delivery-result')
export class ShiftDeliveryResult extends LitElement {
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false }) data: ShiftDeliveryView | null = null;
  @state() private page = 1;

  static styles = sheetCss;

  protected willUpdate(changed: PropertyValues<this>) {
    if (changed.has('open') && this.open) this.page = 1;
  }

  private close() {
    this.dispatchEvent(new CustomEvent('close', { bubbles: true, composed: true }));
  }

  render() {
    const last = this.data?.last;
    if (!this.open || !this.data || !last) return nothing;
    const at = pageOf(last.rows, this.page);
    const cols: TableColumn<ShiftDeliveryRow>[] = [
      { key: 'name', label: sh('dColName'), render: (r) => html`<span class="t1"><bdi>${r.recipient ?? deliveryWhy('no_user')}</bdi></span><span class="t2">${r.channel === 'email' ? sh('dTestMail') : sh('dTestWa')}</span>` },
      {
        key: 'state', label: sh('dColState'),
        render: (r) => {
          const v = rowView(r);
          return html`<span class="chip" data-tone=${v.tone} data-status=${v.status}>${ix(`st_${v.status}` as IxKey)}</span>${v.detail ? html`<span class="t2">${v.detail}</span>` : nothing}`;
        },
      },
    ];
    return html`<sw-sheet open wide heading=${sh('dLast')} @close=${() => this.close()} data-delivery-result>
      <p class="note" style="margin-block:0 var(--sw-s-2)"><bdi>${spanText(last, this.data.zone, docLang(['en']))}</bdi></p>
      <sw-table bare static-rows keep-columns .columns=${asCols(cols)} .rows=${asRows(at.rows.map((r, i) => ({ ...r, id: String(i) })))}></sw-table>
      <div class="foot" slot="footer">
        ${at.pages > 1 ? html`<sw-pager .page=${at.page} .pages=${at.pages} data-result-pager @page-change=${(e: CustomEvent<{ page: number }>) => { this.page = e.detail.page; }}></sw-pager>` : nothing}
        <span class="sp"></span>
        <sw-button data-result-close @click=${() => this.close()}>${sh('hClose')}</sw-button>
      </div>
    </sw-sheet>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'shift-delivery-people': ShiftDeliveryPeople;
    'shift-delivery-result': ShiftDeliveryResult;
  }
}
