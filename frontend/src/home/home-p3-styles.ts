// HOME-V3-P3-2432: the styles of phase 3 (media, the announcement / remote / group sheets, the bill, water, the house systems, the map),
// ported mechanically from the approved round-27 mockup (private/design-system-2026-10-27/round27/home-full-v3/v3.css, the sections
// "media", "bill, water, systems", "the map", "v3 sheets" and their tablet / phone rules): --sw-* renamed --hs-*, #ovl -> .ovl,
// [data-theme="light"] -> :host([data-hs-scheme="light"]). Same tokens and rules as home-styles.ts: no scrolling on a control screen,
// green is status only, the plan and the progress bar are never mirrored.
import { css } from 'lit';

export const homeP3Styles = css`
  .foot-note { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); color: var(--hs-text-2); font-size: var(--f-sm); min-block-size: 28px; }
  .foot-note .hi { inline-size: 18px; block-size: 18px; flex: none; }
  .pane .mid, .vrow .mid { font-size: 22px; font-weight: 600; color: var(--hs-heading); line-height: 1.25; }
  .dst { max-inline-size: 100%; min-inline-size: 0; } .dst > .clamp1 { min-inline-size: 0; }
  .hs .rb.play, .ovl .rb.play { background: var(--hs-accent); color: var(--hs-on-accent, var(--hs-white)); }
  .hs .rb.play:disabled { background: var(--hs-surface-3); color: var(--hs-text-2); }
  .cur { font-size: .7em; font-weight: 500; color: var(--hs-text-2); } .huge .cur { font-size: .4em; }

  /* ---- media */
  .md-body { flex: 1; min-block-size: 0; display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: var(--sw-s-4); }
  .md-now { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) auto auto auto auto; align-items: center; gap: 10px var(--sw-s-5); padding: 18px var(--sw-s-5); overflow: hidden; }
  .art { inline-size: clamp(84px, 17vh, 168px); aspect-ratio: 1; border-radius: 20px; display: grid; place-items: center; background: var(--hs-accent-soft); color: var(--hs-accent-text); overflow: hidden; }
  .art .hi { inline-size: 40%; block-size: 40%; } .art img { inline-size: 100%; block-size: 100%; object-fit: cover; display: block; }
  .md-now:not(.is-on) .art { background: var(--hs-surface-3); color: var(--hs-text-2); }
  .md-t { display: grid; gap: var(--sw-s-1); min-inline-size: 0; } .md-t b { font-size: 26px; font-weight: 600; line-height: 1.2; color: var(--hs-heading); }
  .md-prog { grid-column: 1 / -1; block-size: 6px; border-radius: 3px; background: var(--hs-surface-3); overflow: hidden; }
  .md-prog i { display: block; block-size: 100%; background: var(--hs-accent-text); transform-origin: left; } .md-prog.none { visibility: hidden; }
  .md-ctl { grid-column: 1 / -1; display: flex; align-items: center; justify-content: center; gap: 22px; }
  .volr { grid-column: 1 / -1; display: grid; grid-template-columns: auto minmax(0, 1fr) 40px; align-items: center; gap: var(--sw-s-3); color: var(--hs-text-2); }
  .volr .vi .hi { inline-size: 24px; block-size: 24px; display: block; } .volr .vv { text-align: center; color: var(--hs-heading); font-weight: 600; }
  .volr input { -webkit-appearance: none; appearance: none; inline-size: 100%; block-size: var(--hit); margin: 0; background: transparent; cursor: pointer; }
  .volr input:disabled { cursor: default; opacity: .5; }
  .volr input::-webkit-slider-runnable-track { block-size: 10px; border-radius: 5px; background: linear-gradient(to left, var(--hs-accent-text) var(--v, 0%), var(--hs-surface-3) var(--v, 0%)); /* taste-skill-ignore: a hard-stop fill for the slider's value, not a decorative gradient */ }
  .volr input::-webkit-slider-thumb { -webkit-appearance: none; inline-size: 28px; block-size: 28px; border-radius: 50%; background: var(--hs-white); box-shadow: 0 1px 4px var(--hs-thumb-shadow); margin-block-start: -9px; }
  .volr input::-moz-range-track { block-size: 10px; border-radius: 5px; background: var(--hs-surface-3); } .volr input::-moz-range-thumb { inline-size: 28px; block-size: 28px; border: 0; border-radius: 50%; background: var(--hs-white); }
  .md-src { grid-column: 1 / -1; display: flex; gap: var(--sw-s-2); min-inline-size: 0; overflow: hidden; }
  .md-src .chip2, .chipset .chip2 { padding: 0 var(--sw-s-4) !important; gap: var(--sw-s-2); background: var(--hs-surface-3); flex: 0 1 auto; white-space: nowrap; min-inline-size: var(--hit); justify-content: center; }
  .md-src .chip2[aria-pressed="true"], .ovl .chipset .chip2[aria-pressed="true"] { background: var(--hs-accent-soft); color: var(--hs-accent-text); font-weight: 600; }
  .chip2 .hi { inline-size: 20px; block-size: 20px; flex: none; }
  .md-list { display: grid; grid-template-rows: repeat(4, minmax(0, 1fr)) auto; gap: var(--sw-s-3); min-block-size: 0; }
  .mrow2 { display: grid; grid-template-columns: var(--hit) minmax(0, 1fr) var(--hit); align-items: center; gap: var(--sw-s-3); padding: 0 14px; }
  .mrow2.cur { box-shadow: inset 0 0 0 2px var(--hs-accent-text); } .mrow2.is-on .ai { background: var(--hs-accent-soft); color: var(--hs-accent-text); }
  .mrow2 .at b { font-size: var(--f-body); }
  .mrow2 > .ai, .mrow2 > .at { position: relative; pointer-events: none; } .mrow2 > .rb { position: relative; z-index: 1; }

  /* ---- bill, water, systems */
  .en-body:has(.wbars), .en-body:has(.bill-now) { grid-template-rows: minmax(0, 1fr); }
  .bill-now { justify-content: center; gap: 10px; }
  .huge.fit { font-size: clamp(48px, 9vw, var(--f-huge)); }
  .mprog { block-size: 10px; border-radius: 5px; background: var(--hs-surface-3); overflow: hidden; flex: none; inline-size: 100%; }
  .mprog i { display: block; block-size: 100%; background: var(--viz-today); transform-origin: right; } .mprog.low i { background: var(--hs-warning); }
  .bill-fc { display: grid; gap: 2px; margin-block-start: 10px; padding-block-start: 14px; border-block-start: 1px solid var(--hs-border); }
  .blr { grid-template-columns: minmax(0, 1fr) auto; }
  .blr .at { display: grid; gap: var(--sw-s-1); min-inline-size: 0; }
  .blr .at .clamp1 { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.25; } /* BILL-YEAR-2870: two whole dates take a second line on a narrow phone, none of it is cut */
  .blr .at > .clamp1 { unicode-bidi: isolate; text-align: start; } /* a period in digits has no letter to take a direction from: the one of the page */
  /* HOME-V3-FOLLOWUP-A-2431: "הצג חשבון" (the latest bill in the card, an icon per previous bill) */
  .blr:has(.bill-open) { grid-template-columns: minmax(0, 1fr) auto auto; gap: 10px; }
  /* BILL-YEAR-2870: on a narrow phone the dates have a line of their own, and under it the state and the sum */
  @media (max-width: 380px) {
    .hs .vrow.blr:has(.bill-open) { gap: 2px 10px; align-content: center; min-block-size: auto; } .blr .at { display: contents; } .blr .at > .clamp1 { grid-column: 1 / 3; grid-row: 1; }
    .blr .at > :nth-child(2) { grid-column: 1; grid-row: 2; } .blr > .mid { grid-column: 2; grid-row: 2; } .blr > .bill-open { grid-column: 3; grid-row: 1 / 3; }
  }
  .bill-now .bill-open { align-self: flex-start; margin-block-start: var(--sw-s-1); }
  /* BILL-CARD-LOW-2870: a low phone shows the whole card of the running period; when it does not fit all the same, the sum is not what is cut */
  .hs .bill-now { justify-content: safe center; }
  @media (max-width: 700px) and (max-height: 760px) { .hs .en-body:has(.bill-now) .pane > .bar:not(:has(button)) { min-block-size: 0; } }
  @media (max-width: 700px) and (max-height: 700px) {
    .hs .bill-now { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-content: safe center; align-items: center; gap: var(--sw-s-1) 10px; padding-block: var(--sw-s-2); }
    .hs .bill-now > h2 { grid-area: 1 / 1; font-size: 15px; line-height: 1.2; } .hs .bill-now > .muted { grid-area: 2 / 1; } .hs .bill-now > .huge { grid-area: 1 / 2 / 3 / 4; font-size: 36px; }
    .hs .bill-now > .mprog, .hs .bill-now > .bill-fc, .hs .bill-now > .bill-open { grid-column: 1 / -1; } .hs .bill-now > .bill-open { justify-self: start; margin: 0; }
    .hs .bill-now > .bill-fc { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 var(--sw-s-3); margin: 0; padding-block-start: var(--sw-s-1); } .hs .bill-now .bill-fc > :last-child { grid-column: 1 / -1; }
  }
  /* the lowest: the button of the last bill is its icon, beside the forecast; the comparison has the whole line under them */
  @media (max-width: 700px) and (max-height: 600px) {
    .hs .bill-now { row-gap: 2px; padding-block: 6px; } .hs .bill-now > h2 { font-size: 14px; } .hs .bill-now > .huge { font-size: 32px; } .hs .bill-now > .mprog { block-size: 6px; } .hs .bill-now > .bill-fc { display: contents; }
    .hs .bill-now .bill-fc > * { grid-column: 1 / 3; line-height: 1.25; } .hs .bill-now .bill-fc > :first-child { grid-row: 4; align-self: end; font-size: 13px; } .hs .bill-now .bill-fc > .mid { grid-row: 5; align-self: start; } .hs .bill-now .bill-fc > :last-child { grid-area: 6 / 1 / 7 / 4; }
    .hs .bill-now > .bill-open { grid-area: 4 / 3 / 6 / 4; inline-size: 44px; block-size: 44px; min-block-size: 0; padding: 0 !important; border-radius: 50%; } .hs .bill-now > .bill-open .bt { display: none; }
  }
  .wbars { flex: 1; min-block-size: 0; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: minmax(0, 1fr); gap: 10px; }
  .wb { display: grid; grid-template-rows: 20px minmax(0, 1fr) 22px; justify-items: center; gap: var(--sw-s-1); min-block-size: 0; font-size: var(--f-sm); color: var(--hs-text-2); }
  .wb i { inline-size: min(64%, 56px); align-self: end; border-radius: 8px 8px 3px 3px; background: var(--viz-today); } .wb.future i { background: var(--hs-surface-3); block-size: 4px !important; }
  .wb .wv { font-size: 13px; }
  .leak { align-items: flex-start; justify-content: center; gap: 10px; } .leak h2 { font-size: 24px; } .leak .dlg-ic { --cs: var(--hs-surface-3); color: var(--ct); }
  .sys-grid { flex: 1; min-block-size: 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: minmax(0, 1fr); gap: 14px; margin-block-end: var(--sw-s-2); }
  .sys-grid.n1 { grid-template-columns: minmax(0, 1fr); } .sys-grid.n3 > :first-child { grid-row: span 2; }
  .sys { justify-content: center; gap: 6px; } .sys:has(.sysr) { gap: 0; justify-content: flex-start; } .sys .bar { margin-block-end: 2px; }
  .sys-k { display: flex; align-items: center; gap: var(--sw-s-2); color: var(--hs-text-2); font-size: var(--f-sm); font-weight: 500; } .sys-k .hi { inline-size: 22px; block-size: 22px; }
  .sysr { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-3); flex: 1 1 0; min-block-size: 44px; max-block-size: 64px; border-block-start: 1px solid var(--hs-border); min-inline-size: 0; }
  .sysr > b { flex: 1; min-inline-size: 0; font-weight: 500; color: var(--hs-heading); } .sysr .dst { flex: 0 1 auto; max-inline-size: 58%; }
  .sysr .st { display: inline-flex; align-items: center; gap: var(--sw-s-2); flex: none; } .sysr .st b { font-size: 20px; color: var(--hs-heading); }

  /* ---- the map (schematic plan, never mirrored) */
  .plan-wrap { flex: 1; min-block-size: 0; display: grid; }
  .plan { position: relative; background: var(--hs-surface); border-radius: var(--r-tile); min-block-size: 0; }
  .plan-in { position: absolute; inset: 14px; }
  .pr { position: absolute; display: grid; align-content: center; justify-items: center; gap: var(--sw-s-1); padding: 6px; border-radius: 14px; background: var(--hs-off-tile); color: var(--hs-text-2); box-shadow: inset 0 0 0 1px var(--hs-border-strong); text-align: center; overflow: hidden; text-decoration: none; transition: transform 120ms var(--hs-ease), background-color var(--hs-t-med) ease; }
  .pr:active { transform: scale(.98); }
  .pr b { font-size: var(--f-body); font-weight: 600; color: var(--hs-heading); line-height: 1.2; }
  .pr.lit { background: var(--hs-lamp-on); }
  .pm { display: inline-flex; align-items: center; gap: var(--sw-s-2); font-size: var(--f-sm); } .pm .hi { inline-size: 18px; block-size: 18px; } .pm .hi.lit { color: var(--hs-lit); }
  .plan-leg { flex: none; min-block-size: 44px; }
  .k.lit { inline-size: 14px; block-size: 14px; border-radius: 4px; background: var(--hs-lit); }
  .k.dark { inline-size: 14px; block-size: 14px; border-radius: 4px; background: var(--hs-off-tile); box-shadow: inset 0 0 0 1px var(--hs-border-strong); }

  /* ---- v3 sheets (short forms; nothing here scrolls) */
  .sheet.dialog.v3 { gap: 10px; max-block-size: calc(100dvh - 24px); }
  .sheet.v3 .menu-h { inline-size: 100%; } .sheet.v3 .menu-h > .hi { inline-size: 28px; block-size: 28px; color: var(--hs-text-2); flex: none; }
  .sheet.v3 .mh-t b { font-size: 22px; }
  .fld { display: grid; gap: 6px; inline-size: 100%; font-size: var(--f-sm); color: var(--hs-text-2); }
  .inp { min-block-size: var(--hit); inline-size: 100%; border: 0; border-radius: var(--r-ctl); background: var(--hs-surface-3); color: var(--hs-heading); padding: 0 var(--sw-s-4); font: inherit; font-size: max(16px, var(--f-body)); }
  .inp::placeholder { color: var(--hs-text-3); }
  .chipset { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); inline-size: 100%; }
  .ovl .chipset .chip2 { background: var(--hs-surface-3); }
  .sheet.v3 .setrow.flat { gap: 10px; }
  .dlg-acts.three { grid-template-columns: repeat(3, minmax(0, 1fr)); } .sheet.v3 .dlg-acts .hbtn { padding: 0 var(--sw-s-3); }
  .rm { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; justify-items: center; gap: 14px; margin-block: var(--sw-s-2); inline-size: 100%; }
  .rm-col { display: grid; gap: 10px; justify-items: center; } .dpad { display: grid; grid-template-columns: repeat(3, auto); gap: var(--sw-s-2); place-items: center; }
  .ovl .dpad .rb.xl { font-size: 16px; font-weight: 600; background: var(--hs-accent); color: var(--hs-on-accent, var(--hs-white)); }
  .grp-list { display: grid; gap: var(--sw-s-1); inline-size: 100%; }
  /* the tablet's 56 px target rule inside the phase 3 sheets too (the round-27 sheets drew 54) */
  @media (min-width: 900px), (min-width: 701px) and (orientation: landscape) { .sheet.v3 .rb { inline-size: 56px; block-size: 56px; } .sheet.v3 .hsw, .sheet.v3 .hbtn, .sheet.v3 .chip2 { min-block-size: 56px; } .sheet.v3 sw-segmented { --sw-seg-h: 56px; } }

  /* ---- 1024 tablets */
  @media (max-width: 1100px) and (min-width: 900px), (max-width: 1100px) and (min-width: 701px) and (orientation: landscape) {
    .md-t b { font-size: 22px; } .md-src .chip2 { padding: 0 var(--sw-s-3) !important; }
  }
  @media (max-height: 800px) and (min-width: 900px), (max-height: 800px) and (min-width: 701px) and (orientation: landscape) { .art { border-radius: 16px; } }

  /* ---- phone */
  @media (max-width: 700px), (max-width: 899px) and (orientation: portrait) {
    .md-body { display: flex; flex-direction: column; gap: var(--sw-s-2); } .md-now { flex: 1 1 auto; padding: 10px 14px; gap: 6px var(--sw-s-3); grid-template-rows: auto auto auto auto auto; }
    .art { inline-size: 60px; border-radius: 14px; } .md-t b { font-size: 18px; } .md-prog { display: none; }
    .md-ctl { gap: 18px; } .md-ctl .rb.xl { inline-size: 60px; block-size: 60px; } .md-src .chip2 { padding: 0 var(--sw-s-3) !important; font-size: 14px; min-block-size: 44px; } .volr input { block-size: 44px; }
    .md-list { flex: none; grid-template-rows: repeat(2, 60px) auto; gap: var(--sw-s-2); }
    .huge.fit { font-size: 56px; } .wbars { gap: var(--sw-s-1); } .wb .wv { font-size: 11px; } .leak h2 { font-size: 20px; } .bill-now { flex: 1.2 1 0; }
    .leak .dlg-ic { display: none; } .leak { gap: var(--sw-s-1); padding-block: 10px; } .en-body > .leak { flex: none; } .en-body > .pane:has(.wbars) { flex: 1.6 1 0; }
    .sys-grid, .sys-grid.n3 { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); } .sys-grid.n3 > :first-child { grid-row: auto; } .sys { padding: 6px var(--sw-s-3); } .pane .mid { font-size: 18px; }
    .sysr .dst { max-inline-size: 58%; font-size: 13px; } .sys .bar { min-block-size: 44px; }
    .pr { padding: 3px; border-radius: 10px; } .pr b { font-size: 13px; } .pm { font-size: 12px; gap: var(--sw-s-1); } .pm .hi { inline-size: 14px; block-size: 14px; } .plan-leg .muted { display: none; } .plan-in { inset: 8px; }
    .foot-note { font-size: 13px; }
    .sheet.dialog.v3 { padding: 18px var(--sw-s-4); gap: var(--sw-s-2); } .sheet.v3 .mh-t b { font-size: 19px; } .dlg-acts.three { gap: var(--sw-s-2); } .dlg-acts.three .hbtn .hi { display: none; }
    .sheet.v3 .dlg-acts .hbtn { padding: 0 var(--sw-s-2); font-size: 15px; } .sheet.v3 .setrow.flat { min-block-size: 56px; }
    .chipset .chip2 { min-block-size: 44px; padding: 0 var(--sw-s-3) !important; font-size: 15px; }
    .rm { gap: 6px; } .dpad { gap: 6px; } .ovl .dpad .rb.xl { inline-size: 68px; block-size: 68px; }
  }
  @media (hover: hover) and (pointer: fine) { .pr:not(.lit):hover { background: var(--hs-surface-2); } }
  @media (prefers-reduced-motion: reduce) { .pr { transition-property: background-color, color !important; transform: none !important; } }
`;
