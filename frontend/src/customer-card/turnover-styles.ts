import { css } from 'lit';

/** CUSTOMER-TURNOVER-UI-2780: what the turnover dialog adds to the residents' and the customer card's sheets - tokens only. */
export const turnoverCss = css`
  :host { display: contents; }
  .stage { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: calc(var(--sw-s-10) * 11); outline: none; }
  .stage[aria-busy='true'] { opacity: 0.6; }
  .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-6); align-items: start; flex: 1; }
  .col { display: flex; flex-direction: column; gap: var(--sw-s-2); min-inline-size: 0; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
  legend { padding: 0; margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-md); font-weight: 800; color: var(--sw-heading); }
  .hd { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-sm); }
  .hd h3 { margin: 0; font-size: var(--sw-fs-md); font-weight: 800; color: var(--sw-heading); }
  .hd + .dim { margin-block-start: calc(-1 * var(--sw-s-1)); }
  .col .hd:not(:first-child) { margin-block-start: var(--sw-s-2); }
  .pairf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); align-items: start; }
  .pairf.hour { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .read { flex: 0 1 calc(var(--sw-s-10) * 4); min-inline-size: 0; }
  .pill.mini[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
  .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
  .well .tx small + small { margin-block-start: 0; }
  .nb { white-space: nowrap; }
  /* an amount, a consumption and a day are never cut: with no room beside the dates they go to the next line, whole */
  .well .tx .owes, .well .tx .said, [data-final] .tx small, [data-opens] .tx small:last-child { white-space: normal; }
  .over b, .well .tx b { unicode-bidi: plaintext; text-align: -webkit-match-parent; text-align: match-parent; }
  .well .side { display: flex; flex-direction: column; align-items: flex-end; gap: var(--sw-s-1); flex: none; }
  .well[data-off] { background: transparent; border: thin dashed var(--sw-border-strong); }

  .choice .mark { inline-size: var(--sw-s-4h); block-size: var(--sw-s-4h); border-radius: 50%; border: var(--sw-focus-w) solid var(--sw-border-strong); flex: none; box-sizing: border-box; }
  .choice[aria-checked='true'], .choice[aria-pressed='true'] { background: var(--sw-accent-soft); }
  .choice[aria-checked='true'] .mark { border-color: var(--sw-accent); border-width: calc(var(--sw-s-1) + var(--sw-focus-w)); }

  /* the handover: who holds the place until when, the days of nobody, and who holds it from when */
  .over { display: grid; grid-template-columns: minmax(0, 1fr) fit-content(40%) minmax(0, 1fr); flex: none; }
  .over > div { display: flex; flex-direction: column; gap: var(--sw-s-1); min-inline-size: 0; padding-block-end: var(--sw-s-2); border-block-end: var(--sw-s-1) solid var(--sw-border-strong); }
  .over .in { text-align: end; border-block-end-color: var(--sw-accent); }
  .over .gap { align-items: center; justify-content: flex-end; text-align: center; padding-inline: var(--sw-s-5); border-block-end-style: dashed; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .over .gap:empty { padding-inline: 0; border-block-end: 0; }
  .over { position: relative; }
  .use { display: inline-flex; align-items: center; justify-content: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-1); border: 0; border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-accent-text); font: inherit; cursor: pointer; }
  .use > sw-icon { flex: none; }
  .uses { position: absolute; z-index: 1; inset-block-start: calc(100% + var(--sw-s-1)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 100%; display: grid; gap: var(--sw-s-2); padding: var(--sw-s-3) var(--sw-s-4); border: thin solid var(--sw-menu-border); border-radius: var(--sw-r-md); background: var(--sw-menu-surface); color: var(--sw-text); box-shadow: var(--sw-shadow-3); text-align: start; }
  .uses[hidden] { display: none; }
  .uses [role='list'] { display: grid; gap: var(--sw-s-2); }
  .uses [role='listitem'] { display: flex; align-items: center; gap: var(--sw-s-2); }
  .uses [role='listitem'] > :is(sw-icon, .nb) { flex: none; }
  .uses .nb { margin-inline-start: auto; padding-inline-start: var(--sw-s-3); }
  .over .uses b { font-size: inherit; font-weight: var(--sw-fw-semibold); color: inherit; overflow: visible; white-space: normal; overflow-wrap: anywhere; }
  .over .none-in { border-block-end-style: dashed; border-block-end-color: var(--sw-border-strong); }
  .over small, .over .when { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .over b { font-size: var(--sw-fs-lg); font-weight: 800; color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .over .when b { font-size: inherit; font-weight: var(--sw-fw-semibold); }

  .issue { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); font-size: var(--sw-fs-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .issue.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .issue > sw-icon { flex: none; }
  .issue .say { flex: 1; min-inline-size: 0; }
  .issue p { margin: 0; line-height: 1.45; }
  .issue .do { font-weight: var(--sw-fw-semibold); }
  .issue .keys { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: var(--sw-s-1h); flex: none; }
  .before { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: none; }

  .issue.waits { inline-size: 100%; border: 0; font: inherit; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); text-align: start; cursor: pointer; }
  .foot { inline-size: 100%; }
  .foot .keys { display: flex; gap: var(--sw-s-2); flex: none; }
  .sum { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1h); color: var(--sw-text-2); font-size: var(--sw-fs-sm); flex: 1; min-inline-size: 0; }
  .center { flex: 1; display: grid; place-content: center; }
  .rows { display: flex; flex-direction: column; gap: var(--sw-s-2); }

  :host([data-layout='mid']) .two { gap: var(--sw-s-4); }
  /* the whole preview on one screen of a tablet, also when something is missing and somebody moves on */
  :host([data-layout='mid']) .stage[data-stage='preview'] { gap: var(--sw-s-2); }
  :host([data-layout='mid']) .stage[data-stage='preview'] .col { gap: var(--sw-s-1h); }
  :host([data-layout='mid']) .stage[data-stage='preview'] .col .hd:not(:first-child) { margin-block-start: 0; }
  :host([data-layout='phone']) .stage { min-block-size: 0; scroll-margin-block-start: var(--sw-s-10); }
  :host([data-layout='phone']) .before { scroll-margin-block-start: var(--sw-s-3); }
  :host([data-layout='phone']) .well .tx small { white-space: normal; }
  :host([data-layout='phone']) .two { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-4); }
  :host([data-layout='phone']) .over .gap { padding-inline: var(--sw-s-3); }
  :host([data-layout='phone']) .over .uses b { font-size: inherit; }
  :host([data-layout='phone']) .use { min-block-size: var(--sw-touch-desktop); }
  :host([data-layout='phone']) .over b { font-size: var(--sw-fs-md); }
  :host([data-layout='phone']) .issue { flex-wrap: wrap; }
  :host([data-layout='phone']) .issue .say { flex: 1 1 60%; }
  :host([data-layout='phone']) .issue .keys { flex: 1 1 100%; justify-content: flex-start; }
  :host([data-layout='phone']) .foot { flex-wrap: wrap; }
  :host([data-layout='phone']) .sum { flex: 1 1 100%; }
  :host([data-layout='phone']) .foot .keys { flex: 1; }
  :host([data-layout='phone']) .foot .primary { flex: 1; justify-content: center; }
`;
