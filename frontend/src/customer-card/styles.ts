import { css } from 'lit';

/** CUSTOMER-CARD-2780: what the customer card's screens add to the residents' sheet (tenants/residents-styles.ts) - tokens only. */
export const customerCss = css`
  :host { flex: 1; block-size: 100%; }
  .panel { animation: none; }
  .panel.fill { flex: 1; }
  .turn { flex: none; }
  .strip { flex-direction: row; align-items: center; gap: var(--sw-s-4); flex: none; }
  .strip .id { flex: 1; min-inline-size: 0; }
  .strip h2 {
    margin: 0; font-size: var(--sw-fs-xl); font-weight: 800; line-height: 1.25; color: var(--sw-heading); overflow-wrap: anywhere;
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
  }
  .strip p { margin: var(--sw-s-1) 0 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--sw-s-1) var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .face { display: grid; place-items: center; inline-size: calc(var(--sw-s-6) * 2); block-size: calc(var(--sw-s-6) * 2); border-radius: 50%; background: var(--sw-accent-soft); color: var(--sw-accent-text); flex: none; }
  .face.sm { inline-size: var(--sw-s-8); block-size: var(--sw-s-8); }
  .reach { display: flex; flex-direction: column; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; max-inline-size: 22em; }
  .reach span { display: flex; align-items: center; gap: var(--sw-s-1h); min-inline-size: 0; }
  .reach bdi { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .reach sw-icon { flex: none; color: var(--sw-text-3); }
  .acts { display: flex; gap: var(--sw-s-2); flex: none; }

  .kpi b { white-space: nowrap; }
  /* a figure is never cut: a long one takes the room of its neighbours, and only the words under it may be shortened */
  .kpis { grid-template-columns: repeat(var(--n), minmax(min-content, 1fr)); }
  .kpi > div { flex: 1; }
  .kpi span.l { inline-size: 0; min-inline-size: 100%; }
  .kpi span.more { display: block; inline-size: 0; min-inline-size: 100%; font-size: var(--sw-fs-sm); color: var(--sw-text); font-variant-numeric: tabular-nums; }
  :host([data-layout='mid']) .kpi b { font-size: var(--sw-fs-xl); }
  .kpi b small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); color: var(--sw-text-2); }
  .board { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: minmax(0, 1.6fr) minmax(0, 1fr); }
  /* five parts: the consumption takes the room of two; fewer: no empty cell */
  .board[data-parts='5'] [data-part='use'] { grid-column: span 2; }
  .board[data-parts='4'], .board[data-parts='2'] { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .board[data-parts='3'], .board[data-parts='2'], .board[data-parts='1'] { grid-template-rows: minmax(0, 1fr); }
  .board[data-parts='1'] { grid-template-columns: minmax(0, 1fr); }
  /* a low window: what stands under a title in the lower panels stands beside it, so the row and the chart under it are whole */
  @media (max-height: 50rem) {
    :host([data-layout='wide']) [data-part='use'] > h2 { min-block-size: var(--sw-ctl-h-sm); }
    :host([data-layout='wide']) [data-part='use'] > customer-meter-use { margin-block-start: calc(-1 * (var(--sw-ctl-h-sm) + var(--sw-s-3))); }
    :host([data-layout='wide']) [data-part='inquiries'] { position: relative; }
    :host([data-layout='wide']) [data-part='inquiries'] > sw-pager { position: absolute; inset-block-start: var(--sw-s-3); inset-inline-end: var(--sw-s-3h); }
  }
  .board.two { grid-template-columns: repeat(2, minmax(0, 1fr)); grid-template-rows: minmax(0, 1fr); }
  .board.one { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); }
  .panel > h2 sw-icon { color: var(--sw-text-3); flex: none; }
  .panel > h2 .t { overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-inline-size: 0; }
  /* a number beside a title is never cut: the hint gives way first, and on a phone the keys go to the next line */
  .panel > h2 > small:not(.hint) { flex: none; }
  :host([data-layout='phone']) .panel > h2 { flex-wrap: wrap; }
  .fit { flex: 1 1 0; min-block-size: 0; overflow: hidden; display: flex; flex-direction: column; gap: var(--sw-s-1h); }
  .fit > * { flex: none; }
  .fit > .grow { flex: 1; }
  .well { min-block-size: calc(var(--sw-s-10) + var(--sw-s-1h)); box-sizing: border-box; }
  .well sw-icon { flex: none; color: var(--sw-text-3); }
  /* the second line of a row has dates: it takes another line and is never cut (the lists measure their tallest row) */
  .fit .well .tx small { white-space: normal; overflow-wrap: anywhere; }
  a.well { color: inherit; text-decoration: none; }
  /* a name in Latin letters is cut at its end, not at its start */
  .well .tx b { unicode-bidi: plaintext; text-align: -webkit-match-parent; text-align: match-parent; }
  a.well:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(-1 * var(--sw-focus-w)); }
  .well .ttl { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  .well .ttl .tag { flex: none; min-block-size: 0; }
  .well.past { background: transparent; border: thin dashed var(--sw-border-strong); }
  .well .sum { flex: none; font-variant-numeric: tabular-nums; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-base); }
  .well .sum + .tag { min-inline-size: 5.25em; box-sizing: border-box; justify-content: center; text-align: center; }
  /* a place that passed on, under its unit: the keys take a line of their own when the row is narrow */
  .turned { flex-wrap: wrap; background: var(--sw-surface-3); }
  .turned .tx { flex: 1 1 11em; }
  .turned .keys { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); }
  .turned .keys:empty { display: none; }
  /* one of his people, with what he sees in the residents' app: the line that says it leads to it, under the name and as wide as the row */
  .person { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 0 var(--sw-s-2); padding-block: var(--sw-s-1h); }
  .person > sw-avatar { grid-row: span 2; }
  .person .ttl b { display: inline; }
  .person .to { color: inherit; text-decoration: none; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-radius: var(--sw-r-xs); }
  .person .ttl small { flex: none; max-inline-size: 40%; }
  .fit .well.person .ttl small { white-space: nowrap; }
  .person .moved { grid-column: 2 / -1; white-space: normal; }
  .person .see { grid-column: 2 / -1; justify-self: start; font-weight: var(--sw-fw-medium); }
  .person .see > span { white-space: normal; overflow-wrap: anywhere; }
  .person .see[data-sees='calm'] { color: var(--sw-text-2); }
  .person .see[data-sees='warn'] { color: var(--sw-warning-text); }
  .person .see sw-icon { color: inherit; }
  @media (hover: hover) and (pointer: fine) { .person .to:hover b, .person .see:hover > span { text-decoration: underline; text-underline-offset: 0.2em; } }
  /* an amount that leaves no room for the name of the bill goes under it */
  [data-part='bills'] .well { flex-wrap: wrap; }
  [data-part='bills'] .well .tx { flex: 1 1 6em; }
  [data-part='bills'] .well .sum { margin-inline-start: auto; }
  .dim { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
  .none { display: grid; place-content: center; justify-items: center; gap: var(--sw-s-2); text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-wrap: balance; }
  .none > sw-icon { color: var(--sw-text-3); }
  .panel sw-segmented { flex: none; }
  h2 sw-segmented { margin-block: calc(-1 * var(--sw-s-1)); }

  /* the hub of a phone: every part of the card in one line each, with the figure that matters */
  .hub .well { min-block-size: calc(var(--sw-s-6) * 2 + var(--sw-s-1)); background: var(--sw-surface); border: thin solid var(--sw-border); }
  .hub .well .sum { font-size: var(--sw-fs-md); }
  .hub .well .tx b { white-space: normal; }
  .back { align-self: flex-start; }

  /* every meter leads to its one page (the live values, the graphs and the calibration are there and only there) */
  .meters { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1) var(--sw-s-2); flex: none; min-inline-size: 0; }
  .meter {
    display: inline-flex; align-items: center; gap: var(--sw-s-1); max-inline-size: 100%; min-block-size: var(--sw-s-6); padding: 0; border: 0; background: none; font: inherit; font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold); color: var(--sw-accent-text); cursor: pointer; text-align: start;
  }
  .meter > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .meter sw-icon { flex: none; }
  .meter:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); border-radius: var(--sw-r-xs); }
  :host([data-layout='phone']) .meter { min-block-size: var(--sw-ctl-h-lg); }

  .panel > h2 .hint { flex: 0 1000 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-xs); }
  .hintline { margin: 0; flex: none; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .note-box { display: flex; gap: var(--sw-s-2); align-items: center; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); font-size: var(--sw-fs-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .note-box.calm { background: var(--sw-surface-3); color: var(--sw-text-2); }
  .note-box.good { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .note-box sw-icon { flex: none; }
  .note-box > span { flex: 1; min-inline-size: 0; }

  :host([data-layout='phone']) .pill { min-block-size: var(--sw-touch-desktop); }
  :host([data-layout='phone']) .pill.mini { min-block-size: var(--sw-ctl-h-lg); }
  :host([data-layout='phone']) .strip { gap: var(--sw-s-3); padding: var(--sw-s-3); }
  /* a phone has no room for a hint over a cut name: all of it is there */
  :host([data-layout='phone']) .strip h2 { font-size: var(--sw-fs-lg); -webkit-line-clamp: none; }
  :host([data-layout='mid']) .kpis, :host([data-layout='wide']) .kpis { display: grid; }
  :host([data-layout='phone']) .kpis { display: none; }
`;

/** The two creation forms (create-dialog.ts, card-customer.ts). */
export const formCss = css`
  fieldset { border: 0; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
  legend, h3 { padding: 0; margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-md); font-weight: 800; color: var(--sw-heading); }
  h3 { margin: 0; }
  .side { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
  .step:focus { outline: none; }
  .pairf { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); align-items: start; }
  .choice { align-items: flex-start; }
  .choice .mark { inline-size: var(--sw-s-4h); block-size: var(--sw-s-4h); border-radius: 50%; border: var(--sw-focus-w) solid var(--sw-border-strong); flex: none; margin-block-start: 0.15em; box-sizing: border-box; }
  .choice[aria-checked='true'] { background: var(--sw-accent-soft); }
  .choice[aria-checked='true'] .mark { border-color: var(--sw-accent); border-width: calc(var(--sw-s-1) + var(--sw-focus-w)); }
  .choice .tx small, .choice .tx b, .meters .tx .left { white-space: normal; }
  .meters .tx { flex: 1 1 10rem; }
  .sum { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1h); color: var(--sw-text-2); font-size: var(--sw-fs-sm); flex: 1; min-inline-size: 0; }
  .foot { inline-size: 100%; }
  .foot .keys { display: flex; gap: var(--sw-s-2); flex: none; }
  .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); margin: 0; }
  :host([data-layout='phone']) .foot { flex-wrap: wrap; }
  :host([data-layout='phone']) .foot .keys { flex: 1; }
  :host([data-layout='phone']) .foot .primary { flex: 1; justify-content: center; }
  :host([data-layout='phone']) .sum { flex: 1 1 100%; }
`;
