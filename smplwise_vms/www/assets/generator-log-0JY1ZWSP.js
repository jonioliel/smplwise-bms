import{n as A,a$ as T,bI as I,g as P,kZ as L,k_ as G,k$ as x,b0 as _,b1 as j,b2 as F}from"./index-BnthiMMC.js";const X=A`
  :host {
    --gen-flow: var(--sw-accent);
    --gen-gen: var(--sw-success);
    --gen-grid: var(--sw-accent);
    /* POLISH4-WP5: the diagram's three private colours are tokens now (each scheme has its own value in the token sheet, so the
       per-scheme overrides are gone): the load is the product's purple, the wire's base a tint of the ink, the node shadow the
       overlay ink */
    --gen-load: var(--sw-purple);
    --gen-shadow: var(--sw-overlay);
    --gen-base: color-mix(in srgb, var(--sw-text) 18%, transparent);
    --gen-surface: var(--sw-surface-solid, var(--sw-surface));
  }
  .hero {
    display: grid;
    grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
    gap: 16px;
  }
  .hero.one {
    grid-template-columns: minmax(0, 1fr);
  }
  .status-strip {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .status-strip .big {
    font-size: var(--sw-fs-3xl);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }
  .pulse {
    inline-size: 12px;
    block-size: 12px;
    border-radius: 50%;
    background: var(--sw-success);
    color: var(--sw-success);
    animation: gen-pulse 1.6s ease-out infinite;
  }
  .pulse.warn {
    background: var(--sw-warning);
    color: var(--sw-warning);
  }
  .pulse.err {
    background: var(--sw-danger);
    color: var(--sw-danger);
  }
  .pulse.off {
    background: var(--sw-text-3);
    animation: none;
  }
  @keyframes gen-pulse {
    0% {
      box-shadow: 0 0 0 0 color-mix(in srgb, currentColor 45%, transparent);
    }
    100% {
      box-shadow: 0 0 0 12px transparent;
    }
  }
  .sev {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 2px 10px;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-bold);
    line-height: 20px;
    white-space: nowrap;
  }
  /* POLISH-CONTROL-297: the severity chip's word is the theme's readable text token of its tone (the raw status colour on its soft tint
     fell under 4.5:1 for the warning and the cleared chips, light and dark) */
  .sev.critical {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .sev.alert {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .sev.info {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  .sev.cleared {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .sev.mut {
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  /* CR-CMP2-TABLES-GENMAINT-2450 (owner N10): the generator's data tables are the shared sw-table (data-gen-table). It keeps the module's
     header band, reading size and 12 px cells (table.t), is never wider than its card (no sideways scroll), and its cells wrap as table.t's
     did - figures, status chips and the row's keys stay on one line. A table inside a card is "bare". */
  sw-table[data-gen-table] {
    --sw-table-min: 0;
    --sw-table-head-bg: var(--sw-surface-2);
    --sw-table-cell-pad: 12px;
    --sw-table-fs: var(--sw-fs-md);
  }
  :host([data-skin='bubble']) sw-table[data-gen-table] {
    --sw-table-head-bg: transparent;
  }
  sw-table[data-gen-table]::part(cell) {
    white-space: normal;
  }
  sw-table[data-gen-table]::part(cell-num),
  sw-table[data-gen-table]::part(cell-status),
  sw-table[data-gen-table]::part(cell-actions) {
    white-space: nowrap;
  }

  /* power flow */
  svg.flow {
    direction: ltr;
    inline-size: 100%;
    block-size: auto;
    display: block;
  }
  svg.flow.vert {
    max-inline-size: 360px;
    margin-inline: auto;
  }
  .hero-card {
    padding: 20px 18px 10px;
  }
  .flow .w-base {
    fill: none;
    stroke: var(--gen-base);
    stroke-width: 2;
    stroke-linecap: round;
  }
  .flow .w-glow {
    fill: none;
    stroke-width: 9;
    stroke-linecap: round;
    opacity: 0.35;
  }
  .flow .w-glow.gen {
    stroke: var(--gen-gen);
  }
  .flow .w-glow.grid {
    stroke: var(--gen-grid);
  }
  .flow .w-on {
    fill: none;
    stroke-width: 3;
    stroke-linecap: round;
  }
  .flow .w-dot {
    fill: var(--sw-text-inverse);
    stroke-width: 1.5;
  }
  .flow .w-dot.gen {
    stroke: var(--gen-gen);
  }
  .flow .w-dot.grid {
    stroke: var(--gen-grid);
  }
  .flow .fcard {
    fill: var(--gen-surface);
  }
  .flow .fring {
    fill: none;
    stroke: var(--sw-border-strong, var(--sw-border));
    stroke-width: 1;
    opacity: 0.7;
  }
  .flow .fnode.gen:not(.dim) .fring {
    stroke: var(--gen-gen);
    opacity: 0.55;
  }
  .flow .fnode.grid:not(.dim) .fring {
    stroke: var(--gen-grid);
    opacity: 0.55;
  }
  .flow .fnode.load:not(.dim) .fring {
    stroke: var(--gen-load);
    opacity: 0.55;
  }
  .flow .fico-bg {
    fill: var(--sw-surface-3);
  }
  .flow .fnode.gen:not(.dim) .fico-bg {
    fill: color-mix(in srgb, var(--gen-gen) 16%, transparent);
  }
  .flow .fnode.grid:not(.dim) .fico-bg {
    fill: color-mix(in srgb, var(--gen-grid) 16%, transparent);
  }
  .flow .fnode.load:not(.dim) .fico-bg {
    fill: color-mix(in srgb, var(--gen-load) 16%, transparent);
  }
  .flow .fico {
    fill: none;
    stroke: var(--sw-text-3);
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .flow .fnode.gen:not(.dim) .fico {
    stroke: var(--gen-gen);
  }
  .flow .fnode.grid:not(.dim) .fico {
    stroke: var(--gen-grid);
  }
  .flow .fnode.load:not(.dim) .fico {
    stroke: var(--gen-load);
  }
  .flow text {
    font-family: var(--sw-font);
  }
  .flow .ft {
    font-size: var(--sw-fs-sm);
    fill: var(--sw-text-2);
  }
  .flow .fv {
    font-size: var(--sw-fs-lg);
    font-weight: 700;
    fill: var(--sw-heading);
  }
  .flow .fs {
    font-size: var(--sw-fs-xs);
    fill: var(--sw-text-3);
  }
  .flow .fnode.dim .fv {
    fill: var(--sw-text-3);
    font-weight: 600;
  }
  .flow .fpill rect {
    fill: var(--sw-surface-3);
  }
  .flow .fpill text {
    font-size: var(--sw-fs-2xs);
    font-weight: 700;
    fill: var(--sw-text-2);
  }
  .flow .fpill circle {
    fill: var(--sw-text-3);
  }
  .flow .fpill.gen rect {
    fill: var(--sw-success-soft);
  }
  .flow .fpill.gen text,
  .flow .fpill.gen circle {
    fill: var(--gen-gen);
  }
  .flow .fpill.grid rect {
    fill: var(--sw-accent-soft);
  }
  .flow .fpill.grid text,
  .flow .fpill.grid circle {
    fill: var(--gen-grid);
  }
  .flow .fpill.err rect {
    fill: var(--sw-danger-soft);
  }
  .flow .fpill.err text,
  .flow .fpill.err circle {
    fill: var(--sw-danger);
  }
  .flow .fpill.mut circle {
    display: none;
  }
  .flow .fats .fp.grid {
    fill: var(--gen-grid);
  }
  .flow .fats .fp.gen {
    fill: var(--gen-gen);
  }
  .flow .fblade {
    stroke: var(--sw-accent);
    stroke-width: 3.2;
    stroke-linecap: round;
  }
  .flow .fats.gen .fblade {
    stroke: var(--gen-gen);
  }
  .flow .fats.grid .fblade {
    stroke: var(--gen-grid);
  }
  .flow .fblade.off {
    stroke: var(--sw-text-3);
  }
  .flow .fpivot {
    fill: var(--gen-surface);
    stroke: var(--sw-text-2);
    stroke-width: 2;
  }
  .flow .fs.c {
    fill: var(--sw-text-3);
  }
  @media (prefers-reduced-motion: reduce) {
    .flow .w-dot,
    .pulse {
      display: none;
      animation: none;
    }
  }

  /* gauges */
  .gauges {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
  }
  .gauge {
    background: var(--sw-surface);
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-lg);
    padding: 10px 12px 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    min-inline-size: 0;
  }
  .gauge svg {
    inline-size: 100%;
    max-inline-size: 150px;
    block-size: auto;
    display: block;
    direction: ltr;
  }
  .gauge .track {
    fill: none;
    stroke: var(--sw-surface-3);
    stroke-width: 10;
    stroke-linecap: round;
  }
  .gauge .arc {
    fill: none;
    stroke: var(--sw-accent);
    stroke-width: 10;
    stroke-linecap: round;
  }
  .gauge .arc.ok {
    stroke: var(--sw-success);
  }
  .gauge .arc.warn {
    stroke: var(--sw-warning);
  }
  .gauge .arc.err {
    stroke: var(--sw-danger);
  }
  .gauge .gv {
    font-size: var(--sw-fs-3xl);
    font-weight: 700;
    fill: var(--sw-heading);
    font-family: var(--sw-font);
  }
  .gauge .gu {
    font-size: var(--sw-fs-xs);
    fill: var(--sw-text-3);
    font-family: var(--sw-font);
  }
  .gauge .k {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    font-weight: 500;
    text-align: center;
  }
  .gauge .lim {
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-3);
  }
  .stale {
    opacity: 0.55;
    filter: grayscale(0.5);
  }
  .last-seen {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-3);
    display: inline-flex;
    gap: 6px;
    align-items: center;
  }
  .kpi-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
    gap: 8px;
  }
  .kpi {
    background: var(--sw-surface);
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-md);
    box-shadow: var(--sw-shadow-1);
    padding: 8px 10px;
    min-inline-size: 0;
  }
  /* POLISH-CONTROL-297: the small number's label in the secondary text colour, one line (it was the faintest tier at the smallest size) */
  .kpi .k {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .kpi .v {
    font-size: var(--sw-fs-2xl);
    font-weight: 800;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    color: var(--sw-heading);
  }

  /* picker, notices, banners */
  .gpick {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .notice {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 14px;
    border-radius: var(--sw-r-md);
    background: var(--sw-accent-soft);
    color: var(--sw-text);
    border: 1px solid color-mix(in srgb, var(--sw-accent) 30%, transparent);
  }
  .notice.warnbox {
    background: var(--sw-warning-soft);
    border-color: color-mix(in srgb, var(--sw-warning) 35%, transparent);
  }
  .banner {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 10px 14px;
    border-radius: var(--sw-r-md);
    background: var(--sw-warning-soft);
    border: 1px solid color-mix(in srgb, var(--sw-warning) 40%, transparent);
    flex-wrap: wrap;
  }
  .banner.err {
    background: var(--sw-danger-soft);
    border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent);
  }

  /* charts */
  .charts {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 12px;
  }
  .chartcard {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-inline-size: 0;
  }
  .chartcard.clickable {
    cursor: pointer;
    transition: transform var(--sw-t-press) var(--sw-ease-out);
  }
  .chartcard.clickable:active {
    transform: scale(var(--sw-press-scale));
  }
  .chartcard.clickable:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .chartcard .cur {
    font-weight: 700;
    color: var(--sw-heading);
  }
  .plot {
    position: relative;
  }
  .plot svg.chart {
    inline-size: 100%;
    block-size: 120px;
    display: block;
  }
  .plot svg.chart.big {
    block-size: 300px;
  }
  .plot .axy {
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-3);
    pointer-events: none;
    direction: ltr;
  }
  .axx {
    display: flex;
    justify-content: space-between;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-3);
    direction: ltr;
  }
  .stats {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    font-size: var(--sw-fs-sm);
  }
  .nodata {
    display: grid;
    place-items: center;
    block-size: 120px;
    color: var(--sw-text-3);
  }

  /* alerts */
  .al {
    display: flex;
    gap: 12px;
    align-items: flex-start;
    padding: 12px 14px;
    background: var(--sw-surface);
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-md);
    cursor: pointer;
    text-align: start;
    inline-size: 100%;
    font: inherit;
    color: inherit;
  }
  /* round 2 (impeccable detector: no side-tab stripe): an alert row is a flat tinted field of its severity with its icon tile */
  .al {
    transition: background-color var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .al:active {
    transform: scale(var(--sw-press-scale));
  }
  /* A11Y-FOLLOWUPS-2560: the title row is the card's one button; its ::after covers the card (a click anywhere opens it) and carries the focus ring */
  .al {
    position: relative;
  }
  .al .open {
    background: none;
    border: 0;
    padding: 0;
    margin: 0;
    font: inherit;
    color: inherit;
    text-align: start;
    cursor: pointer;
    inline-size: 100%;
  }
  .al .open::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--sw-r-md);
  }
  .al .open:focus-visible {
    outline: none;
  }
  .al .open:focus-visible::after {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .al sw-button {
    position: relative;
    z-index: 1;
  }
  .al.critical {
    background: color-mix(in srgb, var(--sw-danger) 7%, var(--sw-surface));
    border-color: color-mix(in srgb, var(--sw-danger) 35%, transparent);
  }
  .al.alert {
    background: color-mix(in srgb, var(--sw-warning) 7%, var(--sw-surface));
    border-color: color-mix(in srgb, var(--sw-warning) 35%, transparent);
  }
  .al.info {
    background: color-mix(in srgb, var(--sw-accent) 5%, var(--sw-surface));
  }
  @media (hover: hover) and (pointer: fine) {
    .al.info:hover {
      border-color: var(--sw-border-strong);
    }
    .al.critical:hover {
      border-color: var(--sw-danger);
    }
    .al.alert:hover {
      border-color: var(--sw-warning);
    }
  }
  .al .ic {
    inline-size: 36px;
    block-size: 36px;
    border-radius: var(--sw-r-md);
    display: grid;
    place-items: center;
    flex: none;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .al.critical .ic {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .al.alert .ic {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .al.info .ic {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  .al .grow {
    flex: 1;
    min-inline-size: 0;
  }
  .al .t1 {
    font-weight: 700;
    color: var(--sw-heading);
    display: flex;
    gap: 8px;
    align-items: center;
    flex-wrap: wrap;
  }
  .al .t2 {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-3);
    margin-block-start: 4px;
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
  }
  .filters {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .tl {
    display: flex;
    flex-direction: column;
  }
  .tl .ev {
    display: grid;
    grid-template-columns: 22px 1fr;
    gap: 10px;
    padding-block-end: 14px;
    position: relative;
  }
  .tl .ev::before {
    content: '';
    position: absolute;
    inset-inline-start: 10px;
    top: 20px;
    bottom: 0;
    inline-size: 2px;
    background: var(--sw-border-strong, var(--sw-border));
  }
  .tl .ev:last-child::before {
    display: none;
  }
  .tl .dot {
    inline-size: 22px;
    block-size: 22px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
    position: relative;
    z-index: 1;
  }
  .tl .dot.err {
    background: var(--sw-danger-soft);
    color: var(--sw-danger);
  }
  .tl .dot.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success);
  }
  .tl .dot.acc {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  .tl .dot.warn {
    background: var(--sw-warning-soft);
    color: var(--sw-warning);
  }
  .tl .ev b {
    color: var(--sw-heading);
    font-weight: 600;
  }
  .tl .ev small {
    display: block;
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
  }
  .snap {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 8px;
  }
  .snap div {
    background: var(--sw-surface-2);
    border-radius: var(--sw-r-sm);
    padding: 8px 10px;
  }
  .snap div span {
    display: block;
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  .snap div b {
    font-size: var(--sw-fs-lg);
    color: var(--sw-heading);
  }
  .drawer-body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 4px 2px 12px;
  }
  textarea.note {
    min-block-size: 64px;
    inline-size: 100%;
    resize: vertical;
  }

  /* routing - CR-CMP2-GEN-REST-2460 (owner N10): the severity defaults and the alert-type matrix are the shared sw-table (group heading rows,
     the "on" switch a sw-toggle). The recipient / channel chips keep the module look: the phone list and the drawers reach them by class,
     the tables (a module class does not reach their shadow root) by part. A type that is off is dimmed (part "off"); the toggle is not. */
  sw-table[data-gen-routing-table] {
    --sw-table-group-pad: 7px 12px;
  }
  sw-table[data-gen-routing-table]::part(off) {
    opacity: 0.5;
  }
  .chs,
  sw-table[data-gen-routing-table]::part(chs) {
    display: inline-flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .ch,
  sw-table[data-gen-routing-table]::part(ch) {
    min-inline-size: 28px;
    block-size: 28px;
    padding-inline: 8px;
    border-radius: var(--sw-r-sm);
    display: inline-grid;
    place-items: center;
    background: var(--sw-surface-3);
    color: var(--sw-text-3);
    border: 1px solid transparent;
    font-size: var(--sw-fs-xs);
    font-weight: 600;
  }
  .ch.on,
  sw-table[data-gen-routing-table]::part(ch on) {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
    border-color: color-mix(in srgb, var(--sw-accent) 35%, transparent);
  }
  .ch.soon {
    opacity: 0.4;
    border-style: dashed;
    border-color: var(--sw-border-strong, var(--sw-border));
  }
  .rec,
  sw-table[data-gen-routing-table]::part(rec) {
    display: inline-flex;
    gap: 4px;
    flex-wrap: wrap;
  }
  .rec span,
  sw-table[data-gen-routing-table]::part(rec-item) {
    padding: 1px 8px;
    border-radius: var(--sw-r-pill);
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
    font-size: var(--sw-fs-xs);
    font-weight: 600;
    white-space: nowrap;
  }
  .rec span.usr,
  sw-table[data-gen-routing-table]::part(rec-item usr) {
    background: var(--sw-success-soft);
    color: var(--sw-success);
  }
  /* PAGING-SETTING-2439 (code review 08:F23): the two pickers of the settings drawers (the users of a route, the devices to register)
     scroll inside their own box - an inner panel with a search above it, not a page (the inline styles moved here) */
  .chooser.users {
    max-block-size: 220px;
    overflow: auto;
  }
  .list.picklist {
    flex-direction: column;
    margin-block-start: 8px;
    max-block-size: 300px;
    overflow: auto;
  }
  .chooser {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .chooser label {
    display: flex;
    gap: 8px;
    align-items: center;
    padding: 8px 10px;
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-sm);
    background: var(--gen-surface);
    min-block-size: var(--elec-touch);
  }
  .chooser label.on {
    border-color: var(--sw-accent);
    background: var(--sw-accent-soft);
  }
  .chooser label.dis {
    opacity: 0.45;
  }
  .preview {
    border: 1px dashed var(--sw-border-strong, var(--sw-border));
    border-radius: var(--sw-r-sm);
    padding: 8px 10px;
    background: var(--sw-surface-2);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .vars code {
    background: var(--sw-surface-3);
    border-radius: var(--sw-r-2xs);
    padding: 0 4px;
    direction: ltr;
    unicode-bidi: isolate;
  }
  .det {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 14px;
    align-items: center;
  }
  .det .ic {
    inline-size: 44px;
    block-size: 44px;
    border-radius: var(--sw-r-md);
    display: grid;
    place-items: center;
    background: var(--sw-success-soft);
    color: var(--sw-success);
  }
  .det .ic.err {
    background: var(--sw-danger-soft);
    color: var(--sw-danger);
  }
  .det b {
    display: block;
    color: var(--sw-heading);
  }
  .det small {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
  }
  .only-phone {
    display: none !important;
  }
  .th-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
  }
  .map-row {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.6fr) auto;
    gap: 10px;
    align-items: center;
    padding: 8px 12px;
    border-block-end: 1px solid var(--sw-border);
  }

  /* NOSCROLL-1366-2437 (owner rule: a control screen never scrolls; audit round 30 measured the live page 307 px over at 1366x768 and 192 px
     at 1440x900): from 1101 px (where the hero is two columns) the page is two aligned columns - the flow diagram over the meters, the engine
     card over the phase table - instead of four full-width bands. The engine facts read in two pairs per row, the flow diagram is capped to the
     row's height, the dials are one denser row. Up to 1100 px (tablet, phone) the bands stay as they were (.lower is display: contents). */
  .lower {
    display: contents;
  }
  .meters {
    display: contents;
  }
  @media (min-width: 1101px) {
    .lower {
      display: grid;
      grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
      gap: 16px;
      align-items: start;
    }
    .lower.one {
      grid-template-columns: minmax(0, 1fr);
    }
    .meters {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: 0;
    }
    .hero-card svg.flow {
      max-block-size: clamp(180px, calc(100dvh - 560px), 320px);
    }
    [data-card='engine'] .kv {
      grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr);
      gap: 8px 12px;
      font-size: var(--sw-fs-sm);
    }
    .gauges {
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 10px;
    }
    .gauge {
      padding: 6px 10px 6px;
    }
    .gauge svg {
      max-inline-size: 120px;
    }
    sw-table[data-gen-phase] {
      --sw-table-cell-pad: 8px 12px;
    }
  }
  @media (max-width: 1100px) {
    .hero {
      grid-template-columns: minmax(0, 1fr);
    }
    .gauges {
      grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    }
  }
  @media (max-width: 767px) {
    .status-strip .big {
      font-size: var(--sw-fs-xl);
    }
    .hero-card {
      padding: 14px 10px 6px;
    }
    .gauges {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .gauges.n1,
    .gauges.n3 {
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
    }
    .gauge .gv {
      font-size: var(--sw-fs-2xl);
    }
    .plot svg.chart.big {
      block-size: 220px;
    }
    .charts {
      grid-template-columns: minmax(0, 1fr);
    }
    .only-phone {
      display: flex !important;
    }
    .al {
      flex-wrap: wrap;
    }
    .al .grow {
      flex-basis: calc(100% - 50px);
    }
    .al > .btn,
    .al > sw-button {
      margin-inline-start: auto;
    }
    .chooser {
      grid-template-columns: minmax(0, 1fr);
    }
    .det {
      grid-template-columns: auto 1fr;
    }
    /* POLISH4-WP5: the history filters were a sideways-scrolling strip of full-width fields on a phone (each select took the whole row's
       width); they are a two-column grid now - the search and the window switch take the full row, the selects pair up - so every
       filter is in view without a sideways scroll */
    .filters {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .filters > input[type='search'],
    .filters > .seg,
    .filters > .btn,
    .filters > sw-button {
      grid-column: 1 / -1;
    }
    .filters > .seg {
      display: flex;
      flex-wrap: nowrap;
    }
    .filters > .seg > button {
      flex: 1 1 0;
      min-inline-size: 0;
    }
    .map-row {
      grid-template-columns: minmax(0, 1fr);
    }
    /* CR-CMP2-GEN-REST-2460: the phase table keeps its columns on a phone (keep-columns; the load bar steps out: hideBelow) */
    sw-table[data-gen-phase] {
      --sw-table-cell-pad: 12px 8px;
    }
  }
`,D=["gen_a_l1","gen_a_l2","gen_a_l3"],ee=["1h","24h","7d","30d","custom"],te=e=>new G(Array.isArray(e)?e:e.capabilities.roles),re=e=>e==="running"?"ok":e==="stopped"?"off":e==="starting"||e==="cooling"?"warn":"err",k=e=>Math.max(0,Math.min(100,e)),V=16;function B(e,t){return e===12||e===24?e:t>V?24:12}function ae(e,t,r,a,i,d=null){const l=[],s=x(e,"fuel_pct");if(t.has("fuel_pct")&&s!==null){const c=r.fuel_low_pct??25;l.push({role:"fuel_pct",value:s,unit:"%",pct:k(s),tone:s<c?"err":s<c+15?"warn":"ok",limit:{kind:"min",a:c},digits:0})}const p=x(e,"battery_v");if(t.has("battery_v")&&p!==null){const c=B(d,p)===24,n=c?20:10,u=c?30:15,w=c?r.battery_min_24v??23.2:r.battery_min_12v??11.6;l.push({role:"battery_v",value:p,unit:"V",pct:k((p-n)/(u-n)*100),tone:p<w?"err":p<w+1.2?"warn":"ok",limit:{kind:"min",a:w},digits:1})}const f=x(e,"coolant_temp");if(t.has("coolant_temp")&&f!==null){const c=r.coolant_max_c??95;l.push({role:"coolant_temp",value:f,unit:"°C",pct:k(f/110*100),tone:f>c?"err":f>c-6?"warn":"ok",limit:{kind:"max",a:c},digits:0})}const g=x(e,"oil_pressure");if(t.has("oil_pressure")&&g!==null){const c=r.oil_min_bar??1,n=a==="running";l.push({role:"oil_pressure",value:g,unit:"bar",pct:k(g/6*100),tone:n?g<c?"err":g<c+1?"warn":"ok":"ok",limit:n?{kind:"min",a:c}:{kind:"idle"},digits:1})}const m=x(e,"load_pct");if(!t.has("fuel_pct")&&t.has("load_pct")&&m!==null){const c=r.overload_pct??100;l.push({role:"load_pct",value:m,unit:"%",pct:k(m),tone:m>c?"err":m>c*.8?"warn":"ok",limit:i?{kind:"max",a:i}:null,digits:0})}return l}function se(e,t,r){const a=t.phases;if(!a.length)return null;const i=a.length>1,d=a.some(n=>t.has(D[n])),l=x(e,"pf"),s=d&&t.has("pf"),p=r?r*1e3/690:null,f=["v"];d&&f.push("a"),s&&f.push("kw"),d&&p&&f.push("bar");const g=a.map(n=>{const u=x(e,L[n]),w=x(e,D[n]);return{label:i?n+1:null,v:u,a:w,kw:u!==null&&w!==null&&l!==null?u*w*l/1e3:null,pct:w!==null&&p?w/p*100:null}}),m=g.map(n=>n.v).filter(n=>n!==null),c=g.map(n=>n.a).filter(n=>n!==null);return{cols:f,rows:g,multi:i,avgV:m.length?m.reduce((n,u)=>n+u,0)/m.length:null,sumA:c.length?c.reduce((n,u)=>n+u,0):null,totalKw:x(e,"gen_kw"),hz:x(e,"gen_hz"),pf:l}}function ne(e){const t=["state"];return e.has("controller_mode")&&t.push("mode"),e.has("run_hours")&&t.push("hours"),e.has("rpm")&&t.push("rpm"),e.has("last_start_at")&&t.push("last_start"),e.has("last_test_at")&&t.push("last_test"),e.has("next_test_at")&&t.push("next_test"),e.has("service_hours_left")&&t.push("service"),t}function oe(e,t){const r=[],a=(i,d,l=0)=>{const s=x(e,i);t.has(i)&&s!==null&&r.push({role:i,value:s,unit:d,digits:l})};return a("load_pct","%"),a("gen_kw","kW"),t.has("fuel_pct")&&x(e,"fuel_pct")!==null?a("fuel_pct","%"):a("battery_v","V",1),r}const H=[{role:"load_pct",unit:"%",digits:0,fixed:[0,100]},{role:"gen_kw",unit:"kW",digits:0},{role:"gen_v_l1",unit:"V",digits:0},{role:"fuel_pct",unit:"%",digits:0,fixed:[0,100]},{role:"battery_v",unit:"V",digits:1},{role:"coolant_temp",unit:"°C",digits:0},{role:"oil_pressure",unit:"bar",digits:1}];function ie(e){const t=[];for(const r of H)if(r.role==="gen_v_l1"){const a=L.find(i=>e.has(i));a&&t.push({...r,role:a})}else e.has(r.role)&&t.push(r);return t}const le=e=>e.map(t=>t.role);function W(e,t,r){if(r)return r;if(!(t>e)){const s=Math.max(1,Math.abs(e)*.05);return[e-s,t+s]}const a=(t-e)*.12,i=(t-e+2*a)/4,d=10**Math.floor(Math.log10(i)),l=[1,2,2.5,5,10].map(s=>s*d).find(s=>s>=i)??i;return[Math.floor((e-a)/l)*l,Math.ceil((t+a)/l)*l]}function ce(e,t,r,a,i,d,l,s=8){if(!e.length)return{lines:[],areas:[],lo:l?.[0]??0,hi:l?.[1]??1,min:null,avg:null,max:null,last:null,n:0};const p=Math.min(...e.map(o=>o.min)),f=Math.max(...e.map(o=>o.max)),[g,m]=W(p,f,l),c=Math.max(1,r-t),n=o=>s+(o-t)/c*(i-2*s),u=o=>s+(1-(Math.min(m,Math.max(g,o))-g)/(m-g||1))*(d-2*s),w=[];let h=[];for(const o of e)h.length&&o.t-h[h.length-1].t>a*2.5&&(w.push(h),h=[]),h.push(o);h.length&&w.push(h);const v=o=>o.toFixed(1),R=w.map(o=>o.length===1?`M${v(n(o[0].t)-1)} ${v(u(o[0].v))} L${v(n(o[0].t)+1)} ${v(u(o[0].v))}`:o.map((b,y)=>`${y?"L":"M"}${v(n(b.t))} ${v(u(b.v))}`).join(" ")),O=w.filter(o=>o.length>1).map(o=>`${o.map((b,y)=>`${y?"L":"M"}${v(n(b.t))} ${v(u(b.v))}`).join(" ")} L${v(n(o[o.length-1].t))} ${v(d-s)} L${v(n(o[0].t))} ${v(d-s)} Z`),N=e.map(o=>o.v);return{lines:R,areas:O,lo:g,hi:m,min:p,avg:N.reduce((o,b)=>o+b,0)/N.length,max:f,last:e[e.length-1].v,n:e.length}}function de(e,t,r,a=Date.now()){const i=Date.parse(e),d=Date.parse(t);return Number.isNaN(i)||Number.isNaN(d)?"missing":d<=i?"order":i>a?"future":d-i>r*864e5?"span":null}function pe(e,t,r="he"){const a=new Set;for(const s of t)for(const p of e.series[s]??[])a.add(p.t);const i=s=>(r==="en"?e.labels_en?.[s]:void 0)??e.labels[s]??s,d=["time",...t.map(s=>`${i(s)} (${e.units[s]??""})`)],l=[...a].sort((s,p)=>s-p).map(s=>[new Date(s*1e3).toISOString(),...t.map(p=>e.series[p]?.find(f=>f.t===s)?.v??"")].join(","));return[d.map(s=>`"${s.replace(/"/g,'""')}"`).join(","),...l].join(`
`)}const S={critical:0,alert:1,info:2};function fe(e){const t=e.filter(a=>a.state==="open"),r=t.filter(a=>!a.acknowledged).length;return{open:t.length,unacked:r,acked:t.length-r}}function ge(e){return[...e].sort((t,r)=>Number(t.acknowledged)-Number(r.acknowledged)||S[t.severity]-S[r.severity]||r.raised_at.localeCompare(t.raised_at))}const ue={window:"30d",severity:"",type:"",ack:"",state:"",from:"",to:"",text:""};function K(e,t=new Date){const r=new Date(t);return e==="today"?r.setHours(0,0,0,0):r.setDate(r.getDate()-(e==="7d"?7:30)),r}function we(e,t,r=new Date){return{device_id:t,severity:e.severity||void 0,type:e.type||void 0,ack:e.ack==="yes"?!0:e.ack==="no"?!1:void 0,state:e.state||void 0,from:e.window==="custom"?e.from?new Date(e.from).toISOString():void 0:K(e.window,r).toISOString(),to:e.window==="custom"&&e.to?new Date(e.to).toISOString():void 0,limit:100}}const me=e=>[e.severity,e.type,e.ack,e.state].filter(Boolean).length,ve=(e,t)=>!t.trim()||`${e.title} ${e.ack_note??""}`.toLowerCase().includes(t.trim().toLowerCase());function xe(e,t=Date.now()){const r=e.cleared_at?Date.parse(e.cleared_at):t;return Math.max(0,Math.round((r-Date.parse(e.raised_at))/6e4))}function he(e,t){return e.map(r=>({...r,items:t.filter(a=>a.group===r.key)})).filter(r=>r.items.some(a=>a.available))}function U(e,t){const r=e.policy?.recipients;if(r&&(r.roles.length>0||r.users.length>0))return{...r,inherited:!1};const a=t?.[e.policy?.severity??e.default_severity]?.recipients;return{roles:a?.roles??[],users:a?.users??[],inherited:!0}}const be=(e,t)=>e.filter(r=>r.available&&(r.policy?.enabled??!0)).every(r=>{const a=U(r,t);return a.roles.length===0&&a.users.length===0}),ke=e=>!!e&&(e.recipients.roles.length>0||e.recipients.users.length>0);function ye(e,t=0){return e==null||Number.isNaN(e)?"-":e.toLocaleString("en-US",{minimumFractionDigits:t,maximumFractionDigits:t})}function M(e){if(e==null||e==="")return"-";const t=typeof e=="number"?new Date(e):new Date(e);return Number.isNaN(t.getTime())?"-":P(t)}function _e(e,t=new Date){if(!e)return"-";const r=new Date(e);return Number.isNaN(r.getTime())?"-":r.toDateString()===t.toDateString()?M(e):`${I(r)} ${M(e)}`}function ze(e){if(e<1)return"<1";if(e<60)return`${e}`;const t=Math.floor(e/60),r=e%60;return r?`${t}:${String(r).padStart(2,"0")}`:`${t}`}function Ne(e,t=Date.now()){if(!e)return null;const r=Math.max(0,Math.round((t-Date.parse(e))/1e3));return Number.isNaN(r)?null:r<90?["s",r]:r<5400?["m",Math.round(r/60)]:r<129600?["h",Math.round(r/3600)]:["d",Math.round(r/86400)]}const Y=(e,t)=>T(e,t);function De(e,t){return e?Y(t[e[0]],{n:e[1]}):""}const z={page:"יומן הפעלות",title:"יומן הפעלות הגנרטור",sub:"כל הפעלה של המנוע, נגזרת מקריאות הבקר. צפייה בלבד.",r7d:"7 ימים",r30d:"30 יום",r90d:"90 יום",r365d:"שנה",kindAll:"כל הסוגים",kind_test:"מבחן",kind_mains_failure:"הפסקת רשת",kind_manual:"ידני",kind_other:"אחר",kpiRuns:"הפעלות",kpiHours:"שעות עבודה",kpiFuel:"דלק שנצרך",kpiRefills:"מילויי דלק",kpiLastTest:"מבחן אחרון",kpiCounter:"מונה שעות הבקר",byKind:"{t} מבחנים · {m} הפסקות רשת · {o} אחרות",noTest:"לא נרשם מבחן",testOverdue:"מבחן באיחור",testDue:"הבא עד {t}",runningNow:"הגנרטור פועל עכשיו · {kind} · {d}",colStart:"התחלה",colKind:"סוג",colDur:"משך",colHours:"שעות",colFuel:"דלק",colLoad:"עומס",colEnd:"סיום",open:"פועל",noLoad:"ללא עומס",loadPeak:"שיא {n}%",loaded:"בעומס",short:"מבחן קצר",noData:"נסגר ללא נתונים",empty:"לא נרשמו הפעלות בטווח",emptyBody:"היומן מתמלא אוטומטית מרגע שהגנרטור פועל.",page_of:"עמוד {p} מתוך {n}",prev:"הקודם",next:"הבא",fuelTitle:"אירועי דלק",fuelRefill:"מילוי {a}% ← {b}%",fuelDrop:"ירידה במנוחה {a}% ← {b}%",fuelNone:"אין אירועי דלק בטווח",min:"דק׳",h:"ש׳",why_mode_test:"הבקר במצב מבחן",why_start_reason:"לפי סיבת ההתנעה בבקר",why_mains_lost:"הרשת נפלה",why_mode_manual:"הבקר במצב ידני",why_unloaded:"ריצה ללא עומס כשהרשת תקינה",why_none:"ללא סימן מזהה",loadError:"לא ניתן לטעון את יומן ההפעלות",off:"יומן ההפעלות כבוי",setSub:"יומן הפעלות",setIntro:"יומן ההפעלות נגזר מקריאות הבקר ואינו שולח דבר לבקר. כל הספים והחלונות כאן.",setEnabled:"הצגת יומן ההפעלות במסך הגנרטור",set_min_run_s:"ריצה קצרה מזה אינה נרשמת",set_mains_lookback_s:"הרשת נפלה עד כך לפני ההתנעה = הפסקת רשת",set_test_min_minutes:'מבחן קצר מזה מסומן "מבחן קצר"',set_test_max_minutes:"ריצה ללא עומס ארוכה מזה אינה מבחן",set_classify_unloaded_as_test:"ריצה ללא עומס כשהרשת תקינה נחשבת מבחן",set_test_interval_days:"מרווח המבחנים הצפוי (0 = ללא מעקב)",set_no_data_close_min:"ריצה ללא קריאות נסגרת אחרי",set_refill_min_pct:"עלייה במפלס שנחשבת מילוי",set_refill_settle_min:"המילוי נסגר אחרי שהמפלס יציב",set_drop_min_pct:"ירידה במנוחה שנרשמת לבדיקה",set_fuel_window_h:"חלון ההשוואה של מפלס הדלק",set_retention_days:"שמירת היומן"},$=_("en","i18n/generator-log","en"),E=_("ar","i18n/generator-log","ar"),C=_("ru","i18n/generator-log","ru");function Z(){return j(["en","ar","ru"])}const q={he:z,en:$,ar:E,ru:C},Q=["ar","ru"];function Se(e,t,r=Z()){const a=q[r][e]??z[e]??e;return T(a,t)}F("i18n/generator-log",{he:z,en:$,ar:E,ru:C},Q);export{U as A,ke as B,he as C,be as D,ue as E,ee as R,ye as a,Y as b,te as c,_e as d,ne as e,M as f,X as g,De as h,Ne as i,ae as j,se as k,oe as l,ie as m,de as n,le as o,ce as p,pe as q,we as r,ge as s,re as t,fe as u,ve as v,me as w,xe as x,ze as y,Se as z};
