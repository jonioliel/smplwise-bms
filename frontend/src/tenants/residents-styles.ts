import { css } from 'lit';

/**
 * TENANTS-RESIDENTS-2690: the sheet of the residents screen and its parts - the look of the approved mockup (branch mockup/TENANTS-2690,
 * the infrastructure screens' look: the big title with its quiet line, counters as surface-3 wells, panels on the card surface with a
 * hairline, pill controls, status as a filled field, tokens only). A control screen never scrolls: the screen takes the room the
 * category page (`<sw-page>` of tenants-index) leaves under its heading and its columns clip; long lists page (sw-pager) or, with the installation's long lists set to `scroll`, scroll inside their
 * own panel only (`:host([data-long-lists='scroll']) .scrollable`). Breakpoints: below 1100 the tree folds away; below 900 one column
 * at a time, switched by the step keys (never a scrolling stack).
 */
export const residentsCss = css`
  :host {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    inline-size: 100%;
    box-sizing: border-box;
    min-block-size: 0;
    overflow: hidden;
    color: var(--sw-text);
  }
  .sp { flex: 1; }
  .bar { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; flex: none; min-inline-size: 0; }
  .bar sw-field[type='search'] { flex: 1 1 calc(var(--sw-tree-w) * 0.8); min-inline-size: 0; max-inline-size: calc(var(--sw-tree-w) * 1.4); }
  /* the figures stand in one row, whatever their number (LOW-SCREEN-CUTS-2810: the sixth used to fall to a row of its own, which took the height of the columns) */
  .kpis { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(min-content, 1fr); gap: var(--sw-s-3); flex: none; }
  .kpi {
    display: flex; align-items: center; gap: var(--sw-s-3h); padding: var(--sw-s-2) var(--sw-s-4); border-radius: var(--sw-r-lg); border: 0;
    background: var(--sw-surface-3); min-inline-size: 0; font: inherit; color: inherit; text-align: start;
  }
  button.kpi { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .kpi[aria-pressed='true'] { background: color-mix(in srgb, var(--c, var(--sw-accent)) 16%, var(--sw-surface)); }
  .kpi .dot { inline-size: var(--sw-s-4h); block-size: var(--sw-s-4h); border-radius: 50%; background: var(--c, var(--sw-unknown)); flex: none; box-shadow: 0 0 0 var(--sw-s-1) color-mix(in srgb, var(--c, var(--sw-unknown)) 22%, transparent); }
  .kpi b { display: block; font-size: var(--sw-fs-2xl); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--sw-heading); }
  .kpi span.l { display: block; margin-block-start: var(--sw-s-1); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); color: var(--sw-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .kpi > div { min-inline-size: 0; }

  .cols { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: var(--sw-tree-w) minmax(0, 1.1fr) minmax(0, 1fr); }
  .panel {
    display: flex; flex-direction: column; gap: var(--sw-s-3); padding: var(--sw-s-4); border-radius: var(--sw-r-lg); min-inline-size: 0; min-block-size: 0; overflow: hidden;
    background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1);
  }
  .panel > h2 { margin: 0; display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-lg); font-weight: 800; color: var(--sw-heading); flex: none; min-inline-size: 0; }
  .panel > h2 .t { flex: none; white-space: nowrap; }
  .panel > h2 small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .panel > h2 .sp { flex: 1; }
  .panel.tree { padding: var(--sw-s-1h); gap: var(--sw-s-1); }
  .grow { flex: 1; min-block-size: 0; }
  .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .row { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  .wrap { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); flex: none; min-block-size: var(--sw-ctl-h-lg); }

  .pill {
    display: inline-flex; align-items: center; gap: var(--sw-s-1h); min-block-size: var(--sw-ctl-h-lg); padding: 0 var(--sw-s-3h); border-radius: var(--sw-r-pill); box-sizing: border-box;
    border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-base);
    font-weight: var(--sw-fw-medium); cursor: pointer; white-space: nowrap; text-decoration: none; -webkit-user-select: none; user-select: none;
    touch-action: manipulation; -webkit-tap-highlight-color: transparent; flex: none;
    transition: background-color var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  .pill:active { transform: scale(0.97); }
  .pill[aria-pressed='true'], .pill[aria-current='true'] { background: var(--sw-accent-soft); border-color: color-mix(in srgb, var(--sw-accent) 45%, transparent); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
  .pill.primary { background: var(--sw-accent); border-color: transparent; color: var(--sw-text-inverse); font-weight: var(--sw-fw-semibold); }
  .pill.danger { color: var(--sw-danger-text); border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent); }
  .pill.mini { min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-2); font-size: var(--sw-fs-sm); }
  .pill:disabled { opacity: 0.5; cursor: default; }
  .pill:focus-visible, button:focus-visible, a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
  @media (hover: hover) and (pointer: fine) {
    .pill:not(.primary):not(:disabled):hover { border-color: var(--sw-border-strong); }
    .pill.primary:hover { background: var(--sw-accent-hover); }
  }

  .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); min-block-size: var(--sw-s-5); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); flex: none; }
  .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .tag.acc { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
  .tag.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .tag.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }

  .well { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
  button.well { border: 0; font: inherit; color: inherit; text-align: start; cursor: pointer; inline-size: 100%; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  button.well[aria-current='true'] { background: var(--sw-accent-soft); }
  .well .tx { flex: 1; min-inline-size: 0; }
  .well .tx b { display: block; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-base); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .well .tx small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .list { display: flex; flex-direction: column; gap: var(--sw-s-1h); min-block-size: 0; }
  .num { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; }
  .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h) var(--sw-s-3h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; }
  .legend i { display: inline-block; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: var(--sw-r-2xs); background: var(--c); margin-inline-end: var(--sw-s-1); }
  .legend i.dash { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); }

  /* the residents screen's middle column (the picture beside the open floor) and the card editor's form: here, so the breakpoints below win */
  .mid { flex: 1; min-block-size: 0; display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: var(--sw-s-3); }
  .floor { display: flex; flex-direction: column; gap: var(--sw-s-1h); min-block-size: 0; }
  .floor h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); flex: none; }
  .form { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-s-3); }

  /* the installation's long lists set to scroll: every item is drawn and the list scrolls inside its own panel (api/long-lists.ts) */
  :host([data-long-lists='scroll']) .scrollable { overflow-y: auto; overscroll-behavior: contain; }

  @media (max-width: 74.9375em) { /* 1199px: six figures in English have no room for their words side by side */
    .kpis { gap: var(--sw-s-2); grid-auto-columns: minmax(0, auto); } /* by its words: a long one takes from a short one, and the row never leaves its place */
    .kpi { gap: var(--sw-s-2); padding-inline: var(--sw-s-2); }
    .kpi span.l { white-space: normal; line-height: 1.35; } /* words that do not fit beside each other stand in two lines, so none of them is cut */
  }
  .steps { display: none; flex: none; }
  @media (max-width: 68.6875em) { /* 1099px */
    .cols { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-s-2); }
    .mid { grid-template-columns: minmax(0, 1fr); }
    .mid .floor { display: none; }
    .cols > .tree { display: none; }
    .panel { padding: var(--sw-s-3); }
  }
  @media (max-width: 56.1875em) { /* 899px */
    :host { gap: var(--sw-s-2); }
    .steps { display: block; }
    .cols { grid-template-columns: minmax(0, 1fr); }
    .cols > [data-step] { display: none; }
    .cols > [data-step][data-on] { display: flex; }
    .kpis { display: none; }
    .bar .lb { display: none; }
    .bar .wide-only { display: none; }
    .pill { min-block-size: var(--sw-touch-desktop); }
    .pill.mini { min-block-size: var(--sw-ctl-h-lg); }
    .bar .filters-lb { display: none; }
    .form { grid-template-columns: minmax(0, 1fr); }
  }
  /* LOW-SCREEN-CUTS-2810: a low phone gives the lines of the card the row that the last key of the bar used to take alone */
  @media (max-width: 56.1875em) and (max-height: 47.5em) {
    .bar sw-field[type='search'] { flex-basis: calc(var(--sw-tree-w) * 0.5); }
  }
  @media (prefers-reduced-motion: no-preference) {
    .panel { animation: rs-in var(--sw-t-slow, 280ms) var(--sw-ease-out) both; }
  }
  @keyframes rs-in { from { transform: translateY(var(--sw-s-2)); } } /* transform only: a panel that holds text never fades in (OVERLAY-FADE-2520) */
`;
