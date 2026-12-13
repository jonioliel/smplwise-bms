import { LitElement, html, css, nothing, type PropertyValues } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import '../components/sw-dialog';
import '../components/sw-button';
import type { ConfirmModel } from './nvr-cameras-edit';
import { tr } from '../i18n/msg/media';
import { changeArrow } from '../i18n/bidi';

/**
 * CR-020 S2: the ONE confirmation of every stream change (owner Q3 = A): the heading, one line naming the camera and the stream,
 * the number of changes and two buttons; the field-by-field list is collapsed under "פרטים" (open, with a warning line and the focus
 * on "ביטול", when the model says so - "החזרת הערכים הנותרים", PROVISION-H265-PROFILES-2640 re-review R1). Renders only text (device strings
 * such as the codec or the profile are values, never markup). It sits inside the editor drawer when that is open (a modal drawer
 * makes everything outside its top layer inert) and at the screen level for the SVC toggle.
 * Events: `confirm`, `cancel` (also for Escape / the backdrop / the X).
 */
@customElement('nvr-confirm')
export class NvrConfirm extends LitElement {
  @property({ attribute: false }) model: ConfirmModel | null = null;

  static styles = css`
    :host {
      display: contents;
    }
    p {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .count {
      color: var(--sw-text);
      font-weight: var(--sw-fw-medium);
    }
    details {
      font-size: var(--sw-fs-sm);
    }
    summary {
      cursor: pointer;
      color: var(--sw-accent-text);
      min-block-size: 32px;
      display: flex;
      align-items: center;
    }
    summary:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
      border-radius: var(--sw-r-2xs);
    }
    ul {
      list-style: none;
      margin: 4px 0 0;
      padding: 0;
      display: grid;
      gap: 4px;
    }
    .extra {
      display: flex;
      justify-content: flex-start;
    }
    /* a multi-camera change lists every camera: hundreds scroll inside the list, the dialog keeps its size */
    ul.names {
      max-block-size: min(36dvh, 240px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    ul.names li {
      display: block;
      overflow-wrap: anywhere;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: baseline;
    }
    li .k {
      color: var(--sw-text-3);
    }
    bdi {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .arrow {
      color: var(--sw-text-3);
    }
    /* re-review R1: the plain warning of the restore dialog, and the mark of a value that may be another administrator's */
    .warn {
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .mark {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-medium);
    }
    /* R5-LIVE-297 (the HOMEFABLE type scale in the one confirmation): the lead line 14 px in the reading ink, the number of changes a
       WELL with a 17 px bold line - the one thing the owner must read before he presses - and the change list as wells */
    p {
      font-size: var(--sw-fs-md);
      line-height: 1.45;
    }
    .count {
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      color: var(--sw-heading);
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.01em;
    }
    summary {
      font-weight: var(--sw-fw-semibold);
    }
    ul:not(.names) li {
      padding: 7px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    /* R5-LIVE-297 Fable pass (the Opus count well sat in the dialog's own grey): the number of changes is a 20 px / 800 line in a
       14 % accent field with a 4 px accent bar - the one thing read before the press; the lead 15 px in the reading ink */
    p {
      font-size: var(--sw-fs-lg);
      color: var(--sw-text);
    }
    .count {
      padding: 12px 16px;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-accent) 14%, var(--sw-surface));
      box-shadow: inset -4px 0 0 var(--sw-accent); /* the start edge in RTL (offsets are physical) */
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    :host-context([dir='ltr']) .count {
      box-shadow: inset 4px 0 0 var(--sw-accent);
    }
    summary {
      font-size: var(--sw-fs-md);
      min-block-size: 36px;
    }
    ul:not(.names) li {
      font-size: var(--sw-fs-md);
      padding: 9px 14px;
    }
  `;

  private cancel = () => this.dispatchEvent(new CustomEvent('cancel', { bubbles: true, composed: true }));

  /** Re-review R1: `focusCancel` - sw-dialog moves the focus on the next frame and skips footer buttons; this puts it on "ביטול" after that. */
  protected updated(changed: PropertyValues<this>) {
    if (!changed.has('model') || !this.model?.focusCancel) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const b = this.renderRoot.querySelector<HTMLElement>('[data-nvr-cancel]');
        (b?.shadowRoot?.querySelector<HTMLElement>('button') ?? b)?.focus({ preventScroll: true });
      }),
    );
  }

  private list(m: NonNullable<NvrConfirm['model']>) {
    return m.names
      ? html`<ul class="names" data-nvr-confirm-names tabindex="0" aria-label=${tr('המצלמות')}>${m.names.map((n) => html`<li>${n}</li>`)}</ul>`
      : html`<ul data-nvr-confirm-list>${m.details.map(
          (d) =>
            html`<li data-field=${d.field} data-mark=${d.mark ?? nothing}><span class="k">${d.label}</span><bdi>${d.from}</bdi><span class="arrow" aria-hidden="true">${changeArrow()}</span><bdi>${d.to}</bdi>${d.mark
              ? html`<span class="mark">${tr('לא אושר שזה שלנו')}</span>`
              : nothing}</li>`,
        )}</ul>`;
  }

  render() {
    const m = this.model;
    return html`<sw-dialog ?open=${!!m} heading=${m?.heading ?? ''} data-nvr-confirm-dialog @close=${(e: Event) => {
      e.stopPropagation();
      this.cancel();
    }}>
      ${m
        ? html`<p data-nvr-confirm-lead>${m.lead}</p>
            <p class="count" data-nvr-confirm-count>${m.count}</p>
            ${m.warning ? html`<p class="warn" role="note" data-nvr-confirm-warning>${m.warning}</p>` : nothing}
            ${m.expanded
              ? this.list(m)
              : html`<details data-nvr-confirm-details>
                  <summary>${tr('פרטים')}</summary>
                  ${this.list(m)}
                </details>`}
            ${m.extraLabel
              ? html`<div class="extra"><sw-button variant="ghost" size="sm" data-nvr-extra @click=${() => this.dispatchEvent(new CustomEvent('extra', { bubbles: true, composed: true }))}>${m.extraLabel}</sw-button></div>`
              : nothing}
            <sw-button slot="footer" variant="ghost" data-nvr-cancel @click=${this.cancel}>${tr('ביטול')}</sw-button>
            <sw-button slot="footer" variant="primary" data-nvr-confirm @click=${() => this.dispatchEvent(new CustomEvent('confirm', { bubbles: true, composed: true }))}>${m.confirmLabel}</sw-button>`
        : nothing}
    </sw-dialog>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'nvr-confirm': NvrConfirm;
  }
}
