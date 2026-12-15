import { css } from 'lit';

/** The look of the shift settings page's cards (SHIFT-HANDOVER-2640; shared since SHIFT-AUTO-2670 put a second card beside the first). */
export const shiftFormCss = css`
  :host { display: block; }
  .card {
    background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
    padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-3); box-shadow: var(--sw-shadow-1); max-inline-size: 48rem;
  }
  .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
  .srow:first-child { border-block-start: 0; }
  .tx { flex: 1; min-inline-size: 0; }
  .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
  .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
  .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block-start: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
  .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .foot .err { color: var(--sw-danger-text); }
  /* a short window (a tablet, a phone, a 1366x768 laptop): the rows sit closer, so a card ends above the fold (no scrolling) */
  @media (max-height: 54em) {
    .srow { padding-block: var(--sw-s-1); }
  }
`;
