import { css } from 'lit';

/**
 * METER-CONTROL-2780 (MOCKUP): the parts every view of the meter control screen shares. The series colours are the product's circuit colours a
 * step deeper (checked for colour blindness and contrast, light and dark: docs/changes/METER-CONTROL-2780.md): a phase or a compared meter
 * always comes with its name, never by its colour alone. The state colours stay for states.
 */
export const seriesCss = css`
  :host {
    --mc-1: color-mix(in oklab, var(--sw-circuit-1) 95%, black);
    --mc-2: color-mix(in oklab, var(--sw-circuit-2) 85%, black);
    --mc-3: color-mix(in oklab, var(--sw-circuit-6) 86%, black);
    --mc-4: color-mix(in oklab, var(--sw-circuit-4) 93%, black);
    --mc-soft: color-mix(in oklab, var(--sw-text-3) 60%, transparent);
  }
`;

/** The card of the electricity pages (electricity/styles.ts `.card`), for a box that lays itself out. */
export const cardLook = css`
  background: var(--sw-surface);
  border: thin solid var(--sw-border);
  border-radius: var(--sw-r-lg);
  box-shadow: var(--sw-shadow-2), inset 0 0.06rem 0 var(--sw-highlight);
  -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
  backdrop-filter: var(--sw-glass-blur-sheet);
`;
export const mcCss = css`
  .num {
    direction: ltr;
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .u {
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-regular);
    color: var(--sw-text-3);
    margin-inline-start: 0.25em;
  }
  .cut {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mut {
    color: var(--sw-text-3);
  }
  .zero {
    color: var(--sw-text-3);
    font-weight: var(--sw-fw-regular);
  }
  .key {
    display: inline-block;
    flex: none;
    inline-size: 0.6rem;
    block-size: 0.6rem;
    border-radius: 50%;
    background: var(--c, var(--mc-1));
  }
  .t1 {
    --c: var(--mc-1);
  }
  .t2 {
    --c: var(--mc-2);
  }
  .t3 {
    --c: var(--mc-3);
  }
  .t4 {
    --c: var(--mc-4);
  }
  /* a value the screen worked out itself */
  .calc {
    flex: none;
    padding-inline: 0.4em;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface-3);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-2xs);
    font-weight: var(--sw-fw-medium);
    line-height: 1.6;
    white-space: nowrap;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    max-inline-size: 100%;
    padding: 0.1em 0.65em;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    line-height: 1.6;
    white-space: nowrap;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .chip.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .chip.alert {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .chip.silent {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .bad {
    color: var(--sw-warning-text);
  }
  .linkbtn {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-1);
    min-inline-size: 0;
    max-inline-size: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--sw-accent-text);
    font: inherit;
    font-weight: var(--sw-fw-semibold);
    text-align: start;
    text-decoration: none;
    cursor: pointer;
  }
  .linkbtn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.15rem;
    border-radius: var(--sw-r-2xs);
  }
  @media (hover: hover) and (pointer: fine) {
    .linkbtn:hover {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }
  .sr {
    position: absolute;
    inline-size: 1em;
    block-size: 1em;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;
