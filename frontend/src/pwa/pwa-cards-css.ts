import { css } from 'lit';

/**
 * The PWA's bottom cards, shared by arx-pwa-prompts (the update card, in the top layer) and arx-pwa-hints (the install banner and the
 * iPhone guide, in the page layer; XBROWSER-FIX-2620). Both hosts are a fixed column at the bottom of the screen, above the phone's
 * navigation bar; `--pwa-dock-end` is that distance from the bottom edge.
 *
 * KIOSK polish (2026-10-11): the cards rise in (off under reduced motion), every button is a 44 px target on a touch screen, and the
 * actions drop under the text on a narrow phone.
 */
export const pwaDock = css`
  :host {
    --pwa-dock-end: calc(16px + env(safe-area-inset-bottom, 0px));
    position: fixed;
    inset-inline: 0;
    inset-block-end: var(--pwa-dock-end);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--sw-s-2);
    pointer-events: none;
    padding-inline: max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-left, 0px));
  }
  @media (max-width: 767px) {
    :host {
      --pwa-dock-end: calc(76px + env(safe-area-inset-bottom, 0px));
    }
  }
`;

export const pwaCards = css`
  .card {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 12px;
    inline-size: min(520px, 100%);
    box-sizing: border-box;
    background: var(--sw-surface-solid);
    color: var(--sw-text);
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-xl);
    box-shadow: var(--sw-shadow-3);
    padding: 12px 14px;
    font-size: var(--sw-fs-sm);
    animation: card-rise var(--sw-t-sheet) var(--sw-ease-dialog) both;
  }
  .card img {
    inline-size: 44px;
    block-size: 44px;
    border-radius: var(--sw-r-md);
    flex-shrink: 0;
  }
  .card > sw-icon {
    flex-shrink: 0;
    color: var(--sw-accent-text);
  }
  .text {
    flex: 1;
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .text b {
    font-weight: var(--sw-fw-semibold);
    font-size: var(--sw-fs-md);
  }
  .text span {
    color: var(--sw-text-2);
    line-height: 1.45;
  }
  .actions {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }
  .x {
    border: 0;
    background: transparent;
    color: var(--sw-text-3);
    cursor: pointer;
    padding: 0;
    inline-size: 36px;
    block-size: 36px;
    border-radius: var(--sw-r-pill);
    display: inline-grid;
    place-items: center;
    flex-shrink: 0;
    margin-inline-end: -6px;
  }
  .x:hover {
    background: var(--sw-hover-wash);
  }
  .x:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .share {
    display: inline-block;
    vertical-align: -3px;
  }
  /* a touch screen: 44 px targets, and on a narrow phone the actions drop under the text so neither is squeezed */
  @media (pointer: coarse) {
    .x {
      inline-size: 44px;
      block-size: 44px;
    }
  }
  @media (max-width: 479px) {
    .card {
      flex-wrap: wrap;
    }
    .card .actions {
      flex: 1 0 100%;
      justify-content: flex-end;
    }
    .card .actions sw-button {
      flex: 1;
    }
  }
  /* OVERLAY-FADE-2520: the cards arrive by transform only - their texts are at full contrast from the first frame (the fill mode stays:
     a delayed start keeps the start transform, never an invisible card) */
  @keyframes card-rise {
    from {
      transform: translateY(12px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card {
      animation: none;
    }
  }
`;
