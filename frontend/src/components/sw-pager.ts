import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import './sw-icon';
import { pl } from '../i18n/polish';

/**
 * POLISH-295 `<sw-pager .page .pages>`: the pages of a long list on a control screen (owner rule 2026-10-24: control screens never
 * scroll; owner 2026-10-25: long lists use pages, as many rows per page as the installation's setting says). "‹ 2 / 5 ›": the
 * previous and next buttons and where we are. The chevrons follow the reading direction (sw-icon flips them in RTL). Draws nothing
 * for a single page. Fires `page-change` {page} (bubbles, composed); the screen owns the page number.
 */
@customElement('sw-pager')
export class SwPager extends LitElement {
  @property({ type: Number }) page = 1;
  @property({ type: Number }) pages = 1;
  /** What it turns, for a screen with several lists (a screen reader hears it with the word for paging). */
  @property() label = '';

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    :host([hidden]) {
      display: none;
    }
    .at {
      min-inline-size: 3.5em;
      text-align: center;
      unicode-bidi: isolate;
      direction: ltr;
      pointer-events: none; /* the area of the first key reaches under it */
    }
    /* PAGER-TOUCH-2850: the button is what is pressed: never smaller than a pointer needs (32), nor than a finger needs (44) where a finger is
       likely. The key that is drawn (.key) keeps its size, and the button takes no more room than the key: a larger one made the row of the
       pager higher, and a screen that fits its window no longer did. What is over the key goes up and towards the number between the keys,
       never down or out: there it counts as content that is cut off, in a list whose last line is the pager */
    button {
      --key: var(--sw-ctl-h-md);
      --press: max(var(--sw-s-8), var(--key));
      display: grid;
      align-items: end;
      justify-items: start;
      flex: none;
      inline-size: var(--press);
      block-size: var(--press);
      margin: 0;
      margin-block-start: calc(var(--key) - var(--press));
      margin-inline-end: calc(var(--key) - var(--press));
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-text-2);
      cursor: pointer;
    }
    .at + button {
      justify-items: end;
      margin-inline: calc(var(--key) - var(--press)) 0;
    }
    .key {
      box-sizing: border-box;
      display: grid;
      place-items: center;
      inline-size: var(--key);
      block-size: var(--key);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      transition: background-color var(--sw-t-fast) ease, color var(--sw-t-fast) ease, transform var(--sw-t-fast) var(--sw-ease);
    }
    button:active:not(:disabled) .key {
      transform: scale(0.97);
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    button:focus-visible {
      outline: none;
    }
    button:focus-visible .key {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      button:hover:not(:disabled) .key {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    @media (pointer: coarse), (max-width: 68.75em) {
      button {
        --press: max(var(--sw-check-touch), var(--key));
      }
    }
    @media (pointer: coarse) {
      button {
        --key: var(--sw-ctl-h-lg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .key {
        transition: none;
      }
    }
  `;

  private go(page: number) {
    const p = Math.min(Math.max(1, page), this.pages);
    if (p === this.page) return;
    this.dispatchEvent(new CustomEvent('page-change', { detail: { page: p }, bubbles: true, composed: true }));
  }

  render() {
    if (this.pages <= 1) return nothing;
    const page = Math.min(Math.max(1, this.page), this.pages);
    return html`<nav role="navigation" aria-label=${this.label ? `${pl('pages')}, ${this.label}` : pl('pages')} data-pager>
        <span style="display:inline-flex;align-items:center;gap:var(--sw-s-1)">
          <button type="button" data-pager-prev aria-label=${pl('prev')} title=${pl('prev')} ?disabled=${page <= 1} @click=${() => this.go(page - 1)}><span class="key"><sw-icon name="chevronBack" size=${16}></sw-icon></span></button>
          <span class="at" aria-live="polite" aria-label=${pl('pageOf', { n: page, m: this.pages })} data-pager-at>${page} / ${this.pages}</span>
          <button type="button" data-pager-next aria-label=${pl('next')} title=${pl('next')} ?disabled=${page >= this.pages} @click=${() => this.go(page + 1)}><span class="key"><sw-icon name="chevron" size=${16}></sw-icon></span></button>
        </span>
      </nav>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-pager': SwPager;
  }
}
