import { LitElement, html, css, nothing } from 'lit';
import { customElement, property } from 'lit/decorators.js';
import './sw-icon';
import type { ArrivalAction, ArrivalFacts } from './player-arrival';
import { tr } from '../i18n/msg/components';

/**
 * PLAYER-HA2612-2590 (owner decision 2, 08.12): the content of the "how the video arrives" panel (inside sw-player-pop) - a lead sentence
 * in plain words, the route drawing (camera → the system → this screen, the last leg solid green for the direct line, dashed amber for
 * the regular channel, dotted grey for pictures), quality / estimated delay / method (the only place the technical name is shown), the
 * reason of a fallback, and the actions that apply (retry the direct line, refresh now, switch to the economy stream).
 * A press on an action fires `arrival-action` { action } (bubbles, composed).
 */
@customElement('sw-arrival-panel')
export class SwArrivalPanel extends LitElement {
  @property({ attribute: false }) facts: ArrivalFacts | null = null;

  static styles = css`
    :host {
      display: grid;
      gap: 12px;
    }
    p {
      margin: 0;
    }
    .lead {
      color: var(--sw-text-2);
    }
    .route {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px;
      padding: 12px;
      border-radius: var(--sw-r-md, 12px);
      background: var(--sw-surface-3);
    }
    .nd {
      display: grid;
      justify-items: center;
      gap: 3px;
      font-size: var(--sw-fs-xs, 11.5px);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium, 500);
      text-align: center;
    }
    .nd span {
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      background: var(--sw-menu-surface, var(--sw-surface-solid));
      display: grid;
      place-items: center;
      color: var(--sw-heading);
      border: 1px solid var(--sw-menu-border, var(--sw-border));
    }
    .ln {
      block-size: 0;
      border-block-start: 2.5px solid var(--sw-success);
      position: relative;
    }
    .route[data-tone='warn'] .ln.b {
      border-block-start-style: dashed;
      border-block-start-color: var(--sw-warning);
    }
    .route[data-tone='still'] .ln.b,
    .route[data-tone='idle'] .ln.b {
      border-block-start-style: dotted;
      border-block-start-color: var(--sw-offline);
    }
    .ln em {
      position: absolute;
      inset-inline: -8px;
      inset-block-end: 5px;
      text-align: center;
      font-style: normal;
      font-size: 10.5px;
      font-weight: var(--sw-fw-semibold, 600);
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    dl {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 6px 14px;
      margin: 0;
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
      font-weight: var(--sw-fw-semibold, 600);
      color: var(--sw-heading);
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
    }
    .why {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      border-radius: var(--sw-r-md, 12px);
      padding: 8px 12px;
    }
    .acts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    button {
      min-block-size: 44px;
      padding: 0 16px;
      border-radius: var(--sw-r-pill, 999px);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-weight: var(--sw-fw-semibold, 600);
      cursor: pointer;
      transition: transform 120ms var(--sw-ease-out, ease);
      touch-action: manipulation;
    }
    button.pri {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    button:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    button:focus-visible {
      outline: var(--sw-focus-w, 2px) solid var(--sw-focus, var(--sw-accent));
      outline-offset: var(--sw-focus-offset, 2px);
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        transition: none;
      }
      button:active {
        transform: none;
      }
    }
  `;

  private act(action: ArrivalAction) {
    this.dispatchEvent(new CustomEvent('arrival-action', { detail: { action }, bubbles: true, composed: true }));
  }

  render() {
    const f = this.facts;
    if (!f) return nothing;
    return html`<p class="lead" data-arrival-lead>${f.lead}</p>
      <div class="route" data-tone=${f.tone} aria-hidden="true">
        <div class="nd"><span><sw-icon name="camera" size=${18}></sw-icon></span>${tr('המצלמה')}</div>
        <i class="ln"></i>
        <div class="nd"><span><sw-icon name="storage" size=${18}></sw-icon></span>${tr('המערכת')}</div>
        <i class="ln b"><em>${f.link}</em></i>
        <div class="nd"><span><sw-icon name="screen" size=${18}></sw-icon></span>${tr('המסך הזה')}</div>
      </div>
      <dl>
        <dt>${tr('איכות')}</dt><dd data-arrival-quality>${f.quality}</dd>
        <dt>${tr('עיכוב משוער')}</dt><dd>${f.delay}</dd>
        <dt>${tr('שיטה')}</dt><dd><span class="ltr" data-arrival-method>${f.method}</span></dd>
      </dl>
      ${f.why ? html`<p class="why" data-arrival-why>${f.why}</p>` : nothing}
      ${f.actions.length
        ? html`<div class="acts">${f.actions.map((a) => html`<button type="button" class=${a.primary ? 'pri' : ''} data-arrival-action=${a.action} @click=${() => this.act(a.action)}>${a.label}</button>`)}</div>`
        : nothing}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'sw-arrival-panel': SwArrivalPanel;
  }
}
