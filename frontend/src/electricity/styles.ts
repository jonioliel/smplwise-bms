import { css } from 'lit';

/**
 * CR-023 electricity: the ONE stylesheet of every electricity element - the meters half (meters overview, meter card, meter picker, retention
 * settings, permission rows) and the billing half (accounts, wizard, formula editor, bills, customers, billing settings) - so both halves look the
 * same. Ported from the approved mockup (docs/design/mockups/electricity/styles.css) onto the product tokens; design tokens only (`--sw-*`): a
 * palette or a skin changes everything. Responsive by the viewport: phone <= 767 px, tablet <= 1100 px.
 *
 * ONE hit-area variable, `--elec-touch`: 32 px on a desktop, the touch dial (`--sw-touch-desktop`) in the bubble skin, 44 px from 1100 px down (the
 * layout guard's rule). The bubble rules key on the host's `data-skin`, mirrored by design/skin.ts SkinController, so every element that adopts this
 * sheet carries a SkinController; screens that need the shared bubble chrome add `bubbleChrome` next to it.
 */
export const elecCss = css`
  :host {
    display: block;
    color: var(--sw-text);
    font-size: var(--sw-fs-md);
    min-inline-size: 0;
    /* the smallest hit area: 32 px on a desktop, the touch dial in the bubble skin, 44 px from 1100 px down (the layout guard's rule) */
    --elec-touch: 32px;
    /* AUDIT30-E1 (round-30 audit #8): every key of the module sits on the shared button scale AND keeps the module's 32 px minimum hit
       area (tests/layout-electricity.spec.ts): the small key is drawn at the default control height (34 px in classic) - the local
       keys (links styled as buttons, split and menu keys, the segmented control's thumb) through --elec-key-sm, the shared
       <sw-button size="sm"> by mapping its small height to the default one inside these screens - and grows to the touch size where
       the module asks for it (bubble, 1100 px and below) */
    --elec-key-md: max(var(--sw-ctl-h-md), var(--elec-touch));
    --elec-key-sm: var(--elec-key-md);
  }
  sw-button {
    --sw-ctl-h-sm: var(--elec-key-md);
    --sw-ctl-h-md: var(--elec-key-md);
    /* a skin that draws the key at a fixed height (crystal 34 / 30 px) still gets the hit area: the host is an inline flex box, so its
       inner button stretches to this height */
    min-block-size: var(--elec-key-md);
  }
  sw-chip-choice {
    --sw-chipc-h: var(--elec-key-md);
  }
  /* the switch is drawn at its own size; a press on the box around it flips it too, so that box is the hit area */
  sw-toggle {
    min-block-size: var(--elec-touch);
  }
  :host([data-skin='bubble']) {
    --elec-touch: var(--sw-touch-desktop);
  }
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  .page {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-inline-size: 0;
    padding: var(--sw-s-4) var(--sw-page-pad) var(--sw-s-8);
  }
  .row {
    display: flex;
    gap: 10px;
    align-items: center;
    flex-wrap: wrap;
    min-inline-size: 0;
  }
  .sp {
    flex: 1;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-inline-size: 0;
  }
  .cols {
    display: grid;
    gap: 16px;
    min-inline-size: 0;
  }
  .cols.side-l {
    grid-template-columns: minmax(0, 1fr) 340px;
  }
  .cols.side-r {
    grid-template-columns: 240px minmax(0, 1fr);
  }
  h2,
  h3 {
    margin: 0;
    color: var(--sw-heading);
  }
  /* R5-MEDIA-ENERGY-297 (HOMEFABLE type scale): headings read as headings - 20 px / 800 and 17 px / 700 in the heading ink */
  .h2 {
    font-size: var(--sw-fs-2xl);
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--sw-heading);
  }
  .h3 {
    font-size: var(--sw-fs-lg);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
  }
  .mut {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
  }
  .num {
    direction: ltr;
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
  }
  td.num,
  th.num {
    text-align: left;
  }
  .b {
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
  }
  .bad {
    color: var(--sw-danger-text);
  }
  .sr {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  /* cards, tiles */
  /* R5-MEDIA-ENERGY-297 (HOMEFABLE tiers): the card is the hero tier - the ladder's second step and a lit top edge; the number tiles step
     DOWN (surface-2, a hairline, no shadow); rows and list items are wells */
  .card {
    background: var(--sw-surface);
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-lg);
    box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
    -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
    backdrop-filter: var(--sw-glass-blur-sheet);
    padding: 16px 18px;
    min-inline-size: 0;
  }
  .card.flush {
    padding: 0;
    overflow: hidden;
  }
  .card.soft {
    background: var(--sw-surface-2);
  }
  .card > .hd {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-block-end: 10px;
    flex-wrap: wrap;
  }
  .card.flush > .hd {
    padding: 14px 16px 0;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  }
  /* POLISH-CONTROL-297: the number tile sits on the same elevation as the cards beside it (it was flat); the label keeps one line */
  /* loop 2 (visible-difference test): surface-2 read as "another white card"; the tile is a surface-3 well with no outline and no shadow;
     the not-reporting tile is a filled warning field when it is not zero (impeccable detect flagged the first try - a 6 px side border -
     as the "side-tab accent border" tell; replaced by the field) */
  .tile {
    background: var(--sw-surface-3);
    border: 1px solid transparent;
    border-radius: var(--sw-r-lg);
    box-shadow: none;
    padding: 12px 16px;
    min-inline-size: 0;
  }
  .tile[data-warn] {
    background: color-mix(in srgb, var(--sw-warning) 18%, var(--sw-surface));
  }
  .tile[data-warn] .k {
    color: var(--sw-heading);
    font-weight: var(--sw-fw-semibold);
  }
  .tile .k {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
    overflow: hidden;
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    line-height: 1.25;
  }
  /* the number and its unit have no break opportunity between them (digits glued to letters), so with the skins' larger value type
     (tesla 30px) a narrow tile would push the unit out; flex-wrap lets the unit drop to its own line, and a too-long number may break */
  /* round 2 (dataviz hero number): display size, heavy, tight, tabular; the unit a quiet step beside it */
  .tile .v {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    font-size: var(--sw-fs-4xl);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
    color: var(--sw-heading);
    margin-block-start: 2px;
  }
  /* METERS-WIDTH-2820: a long number is written smaller and never broken, and a shekel sign stays beside its amount */
  .tile .v[data-long] {
    font-size: var(--sw-fs-2xl);
  }
  .tile .v[data-long='2'] {
    font-size: var(--sw-fs-xl);
  }
  .tile .v[data-money],
  .tile .v[data-long] .num {
    white-space: nowrap;
  }
  .tile .v[data-money] {
    flex-wrap: nowrap;
  }
  .tile .u {
    min-inline-size: 0;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    font-weight: var(--sw-fw-medium);
    letter-spacing: 0;
    margin-inline-start: 6px;
  }
  /* what stands under the number, in parts. The dot stands in the gap before its part: at the start of a line it is out of the box, so no line begins with it */
  .tile .below {
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.9em;
    overflow: hidden;
    overflow-wrap: anywhere;
  }
  .tile .virtual {
    color: var(--sw-text);
    font-size: var(--sw-fs-sm);
  }
  .tile .below > span {
    position: relative;
    min-inline-size: 0;
  }
  .tile .below i {
    position: absolute;
    inset-inline-end: 100%;
    inline-size: 0.9em;
    font-style: normal;
    text-align: center;
  }
  .prog {
    block-size: 8px;
    border-radius: var(--sw-r-2xs);
    background: var(--sw-surface-3);
    overflow: hidden;
  }
  .prog i {
    display: block;
    block-size: 100%;
    background: var(--sw-accent);
  }

  /* buttons and fields */
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-block-size: var(--elec-key-md);
    padding: 0 16px;
    border-radius: var(--sw-r-sm);
    border: 1px solid var(--sw-border);
    background: var(--sw-surface-solid);
    color: var(--sw-heading);
    font: inherit;
    font-weight: var(--sw-fw-semibold);
    cursor: pointer;
    white-space: nowrap;
    text-decoration: none;
    /* R5-MEDIA-ENERGY-297 (HOMEFABLE keys): a raised key - the first shadow and a lit top edge - that sinks on pointer-down (the press token) */
    box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  /* POLISH-CONTROL-297: a button answers the press (transform only, token durations - zero under reduced motion), hover is for fine
     pointers only (a touch never leaves it lit), and the keyboard gets the product's focus ring (there was none) */
  .btn {
    transition: background-color var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  .btn:active:not([disabled]) {
    transform: scale(var(--sw-press-scale));
    box-shadow: none;
    background: var(--sw-surface-3);
  }
  .btn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  @media (hover: hover) and (pointer: fine) {
    .btn:hover {
      background: var(--sw-surface-2);
    }
  }
  .btn.pri {
    background: var(--sw-accent);
    border-color: var(--sw-accent);
    color: var(--sw-text-inverse);
    box-shadow: var(--sw-shadow-primary), inset 0 1px 0 color-mix(in srgb, var(--sw-text-inverse) 20%, transparent);
  }
  .btn.pri:active:not([disabled]) {
    background: var(--sw-accent);
  }
  @media (hover: hover) and (pointer: fine) {
    .btn.pri:hover {
      background: var(--sw-accent-hover);
    }
  }
  .btn.dng {
    color: var(--sw-danger-text);
    border-color: var(--sw-danger);
  }
  .btn.dng.pri {
    background: var(--sw-danger);
    color: var(--sw-text-inverse);
  }
  .btn.ghost {
    background: transparent;
    border-color: transparent;
    color: var(--sw-accent-text);
    box-shadow: none;
  }
  .btn.sm {
    min-block-size: var(--elec-key-sm);
    padding: 0 10px;
    font-size: var(--sw-fs-sm);
  }
  .btn[disabled] {
    opacity: 0.45;
    cursor: not-allowed;
  }
  /* an icon-only button (✕, ←, →): square, never narrower than the hit area */
  .btn.ic {
    min-inline-size: var(--elec-key-sm);
    padding: 0 6px;
  }
  input,
  select,
  textarea {
    font: inherit;
    color: var(--sw-text);
    background: var(--sw-surface-solid);
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    min-block-size: max(38px, var(--elec-touch));
    padding: 0 12px;
    min-inline-size: 0;
    inline-size: 100%;
  }
  textarea {
    padding: 8px 12px;
    resize: vertical;
    min-block-size: 70px;
  }
  /* a line with a key of its own, and the next one: the key is beside its text, on a phone under it */
  .row:has(> [data-take-off], > [data-put-back]) {
    flex-wrap: nowrap;
  }
  .row:has(> [data-take-off], > [data-put-back]) > .grow {
    flex: 1;
    min-inline-size: 0;
  }
  .row:has(> [data-take-off], > [data-put-back]) + .row {
    margin-block-start: 0.5em;
  }
  /* BILL-NO-PAY-DETAILS-2830: one short sentence, so its key stays beside it on a phone too. Under it, the dialog of the issue scrolled */
  .row:has(> [data-pay-missing-go]) {
    flex-wrap: nowrap;
  }
  .row:has(> [data-pay-missing-go]) > .grow {
    flex: 1;
    min-inline-size: 0;
  }
  .row > [data-pay-missing-go] {
    flex: none;
  }
  input:focus,
  select:focus,
  textarea:focus {
    outline: none;
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 3px var(--sw-accent-soft);
  }
  input[type='color'] {
    padding: 2px;
    inline-size: 44px;
    min-inline-size: 44px;
    cursor: pointer;
  }
  label.li {
    position: relative;
  }
  label.li > input {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    min-block-size: 0;
    opacity: 0;
    margin: 0;
    padding: 0;
    cursor: pointer;
    border-radius: inherit;
  }
  .ind {
    inline-size: 18px;
    block-size: 18px;
    border-radius: var(--sw-r-2xs);
    border: 1.5px solid var(--sw-border-strong);
    display: inline-grid;
    place-items: center;
    flex: none;
    background: var(--sw-surface-solid);
  }
  input[type='radio'] + .ind {
    border-radius: 50%;
  }
  input:checked + .ind {
    background: var(--sw-accent);
    border-color: var(--sw-accent);
    color: var(--sw-text-inverse);
  }
  /* R5-MEDIA-ENERGY-297 (taste lint: no glyph as an icon): the check is drawn, not a ✓ character */
  input[type='checkbox']:checked + .ind::after {
    content: '';
    inline-size: 5px;
    block-size: 9px;
    border: solid currentColor;
    border-width: 0 2px 2px 0;
    transform: translateY(-1px) rotate(45deg);
  }
  /* a bare checkbox or radio (outside label.li) keeps its own size: the field rules above are for text controls */
  input[type='checkbox']:not(label.li > input),
  input[type='radio']:not(label.li > input) {
    inline-size: 18px;
    block-size: 18px;
    min-block-size: 0;
    padding: 0;
    accent-color: var(--sw-accent);
  }
  input[type='radio']:checked + .ind {
    background: var(--sw-surface-solid);
    border: 5px solid var(--sw-accent);
  }
  input:disabled + .ind,
  .li.dis > .ind {
    opacity: 0.4;
  }
  input:focus-visible + .ind {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 2px;
  }
  input.err,
  select.err,
  textarea.err {
    border-color: var(--sw-danger);
    box-shadow: 0 0 0 3px var(--sw-danger-soft);
  }
  input[type='search'] {
    inline-size: 260px;
    max-inline-size: 100%;
  }
  .ltr {
    direction: ltr;
    text-align: start;
  }
  .fld {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-inline-size: 0;
  }
  .fld > label,
  .fld > .lbl {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    font-weight: var(--sw-fw-medium);
  }
  .fld .msg {
    font-size: var(--sw-fs-sm);
    color: var(--sw-danger-text);
  }
  .fld .msg.warn-msg {
    color: var(--sw-warning-text);
  }
  /* CR-FIELD-UNIT-2470: a shared field in a module form (sw-field class="fld") reads as the module's own .fld - the .fld rules above give
     its column, gap and message, this its label; the control keeps the module's input look (the module's input rules outrank the
     field's ::slotted ones); a unit inside the frame sits on the module's inset (12 px padding + the 1 px frame) */
  sw-field.fld::part(label) {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
    font-weight: var(--sw-fw-medium);
  }
  sw-field {
    --sw-field-unit-inset: 13px;
  }
  .names {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .fld .unit {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .fld .unit > span {
    color: var(--sw-text-3);
    white-space: nowrap;
  }
  .form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px 16px;
  }
  .form .wide {
    grid-column: 1 / -1;
  }
  .seg {
    display: inline-flex;
    padding: 3px;
    gap: 2px;
    background: var(--sw-surface-3);
    /* AUDIT30-E1: a pill track with pill thumbs (the shared sw-view-switch shape); the thumb is the small key (34 px in classic, on
       the button scale and above the module's 32 px hit area) - it was 32 px with a radius of r-sm minus 2 (8 px), off the scale */
    border-radius: var(--sw-r-pill);
    max-inline-size: 100%;
    flex-wrap: wrap;
  }
  .seg button {
    padding: 0 12px;
    border-radius: var(--sw-r-pill);
    color: var(--sw-text-2);
    cursor: pointer;
    font: inherit;
    font-size: var(--sw-fs-sm);
    white-space: nowrap;
    border: 0;
    background: transparent;
    min-block-size: var(--elec-key-sm);
  }
  .seg button[aria-pressed='true'] {
    background: var(--sw-seg-key, var(--sw-surface-solid));
    color: var(--sw-seg-key-ink, var(--sw-text));
    font-weight: var(--sw-fw-semibold);
    box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
  }
  .seg button[disabled] {
    opacity: 0.5;
    cursor: not-allowed;
  }
  /* CR-CMP2-SEGMENTED-B-2450 (owner N11): the segmented controls of the electricity and water pages are sw-segmented; these knobs keep
     the module's key above (AUDIT30-E1: the pill track and pill thumbs, the small key height, 13 px labels, the chosen key semibold)
     through its shadow root. The .seg rules stay for the cards / table switch of the meters (screens/meters-page-base.ts). */
  sw-segmented {
    --sw-seg-radius: var(--sw-r-pill);
    --sw-seg-btn-radius: var(--sw-r-pill);
    --sw-seg-h: var(--elec-key-sm);
    --sw-seg-key-pad: 12px;
    --sw-seg-fs: var(--sw-fs-sm);
    --sw-seg-fw: var(--sw-fw-regular);
    --sw-seg-on-fw: var(--sw-fw-semibold);
    --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface-solid));
    --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-text));
  }
  /* ELEC-ONE-PLACE-2780: a row of tabs of these pages (shell/tab-row.ts) keeps the same key */
  sw-tabs[data-tab-row] {
    --sw-tabs-key-h: var(--elec-key-sm);
    --sw-tabs-track-r: var(--sw-r-pill);
    --sw-tabs-key-r: var(--sw-r-pill);
    --sw-tabs-on-fg: var(--sw-text);
  }

  /* chips */
  /* R5-MEDIA-ENERGY-297 (status as a filled field): a status chip is a 24 px field of its colour at 24 % with the deep status text, 700 */
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 2px 11px;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-bold);
    white-space: nowrap;
    line-height: 20px;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .chip::before {
    content: '';
    inline-size: 7px;
    block-size: 7px;
    border-radius: 50%;
    background: currentColor;
  }
  .chip.nodot::before {
    display: none;
  }
  .c-ok {
    background: color-mix(in srgb, var(--sw-success) 24%, var(--sw-surface));
    color: var(--sw-success-text);
  }
  .c-warn {
    background: color-mix(in srgb, var(--sw-warning) 26%, var(--sw-surface));
    color: var(--sw-warning-text);
  }
  .c-err {
    background: color-mix(in srgb, var(--sw-danger) 22%, var(--sw-surface));
    color: var(--sw-danger-text);
  }
  .c-mut {
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .c-acc {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }

  /* tables and lists */
  .scrollx {
    overflow-x: auto;
  }
  table.t {
    inline-size: 100%;
    border-collapse: collapse;
    font-size: var(--sw-fs-md);
  }
  table.t th {
    text-align: start;
    font-weight: var(--sw-fw-bold);
    font-size: var(--sw-fs-xs);
    letter-spacing: 0.01em;
    color: var(--sw-heading);
    padding: 10px 12px;
    border-block-end: 1px solid var(--sw-border-strong);
    white-space: nowrap;
    background: var(--sw-surface-2);
  }
  table.t td .rowlink,
  table.t td.b {
    font-size: var(--sw-fs-md);
  }
  table.t td {
    padding: 12px;
    border-block-end: 1px solid var(--sw-border);
    vertical-align: middle;
  }
  table.t tbody tr:last-child td {
    border-block-end: 0;
  }
  table.t tbody tr.go {
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    table.t tbody tr.go:hover td {
      background: var(--sw-surface-2);
    }
  }
  table.t tbody tr.go:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: -2px;
  }
  table.t tfoot td {
    font-weight: var(--sw-fw-bold);
    border-block-start: 1px solid var(--sw-border-strong);
  }
  table.t td.ell {
    max-inline-size: 260px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  /* CR-CMP2-TABLES-CONSUMPTION-2450 (owner N10): the module's data tables are the shared sw-table. It keeps the module's header band, reading
     size and row height (12 px cells, as table.t: the pages sized to the screen keep their room), is never wider than its card, and its
     row links sit on the module's hit area. A table that is the card itself carries "card flush" (the module's card wins over the
     table's own frame); one inside a card is "bare". */
  sw-table.t {
    --sw-table-min: 0;
    --sw-table-head-bg: var(--sw-surface-2);
    --sw-table-cell-pad: 12px;
    --sw-table-fs: var(--sw-fs-md);
    --sw-table-link-h: var(--elec-touch);
  }
  /* METERS-WIDTH-2820: the hours of a time-of-use bill stand in the narrow column beside it, four columns wide; below this width the column is as wide as the page */
  @media (min-width: 1101px) {
    sw-table.t[data-tou-bands] {
      --sw-table-cell-pad: 12px 6px;
      --sw-table-fs: var(--sw-fs-sm);
    }
  }
  :host([data-skin='bubble']) sw-table.t {
    --sw-table-head-bg: transparent;
  }
  /* the cells wrap as table.t's did (a card that is the table clips: a long name takes a second line, never a cut); figures and the row's
     keys stay on one line. A state cell wraps too (RELEASE-2450-TRAIN phase 1): a chip never breaks, but what sits beside it - the last
     bill's number, a stale meter's "since" note - takes a second line when the card is narrow (at 768 / 1024 px the tables were 37-65 px
     wider than their cards, layout-electricity) */
  sw-table.t::part(cell) {
    white-space: normal;
  }
  sw-table.t::part(cell-num),
  sw-table.t::part(cell-actions) {
    white-space: nowrap;
  }
  /* a shared field in a cell (sw-field part="field") keeps the module's control height: 38 px, the touch dial from 1100 px down */
  sw-table.t::part(field) {
    --sw-ctl-h-md: max(38px, var(--elec-touch));
  }
  /* a figure that is wrong (a negative formula result) keeps the danger ink inside the table */
  sw-table.t::part(bad) {
    color: var(--sw-danger-text);
  }
  .rowlink {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--elec-touch);
    min-inline-size: var(--elec-touch);
    color: var(--sw-heading);
    font-weight: var(--sw-fw-semibold);
    text-decoration: none;
  }
  @media (hover: hover) and (pointer: fine) {
    .rowlink:hover {
      text-decoration: underline;
    }
  }
  a.lnk {
    display: inline-flex;
    align-items: center;
    min-block-size: var(--elec-touch);
    min-inline-size: var(--elec-touch);
    color: var(--sw-accent-text);
    text-decoration: none;
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    a.lnk:hover {
      text-decoration: underline;
    }
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .li {
    flex: none; /* a row never shrinks inside a scrolling list (rows overlapped on the phone without it) */
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 12px 14px;
    /* R5-MEDIA-ENERGY-297: a list row is a well (a tone step, no outline), never an outlined box inside the card */
    background: var(--sw-surface-2);
    border: 1px solid transparent;
    border-radius: var(--sw-r-md);
    min-inline-size: 0;
    color: inherit;
    text-decoration: none;
    font: inherit;
    text-align: start;
    min-block-size: var(--elec-touch);
  }
  button.li,
  a.li,
  label.li {
    cursor: pointer;
  }
  button.li {
    inline-size: 100%;
  }
  .li .grow {
    flex: 1;
    min-inline-size: 0;
  }
  .li .t1 {
    font-weight: var(--sw-fw-bold);
    font-size: var(--sw-fs-md);
    color: var(--sw-heading);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .li .t2 {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-3);
  }
  .li .t2.wrap {
    white-space: normal;
  }
  .li.sel {
    border-color: var(--sw-accent);
    background: var(--sw-accent-soft);
  }
  .li.dis {
    opacity: 0.7;
    cursor: default;
  }
  .grid-cards {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  /* R5-MEDIA-ENERGY-297 (display numerals): the card's key figure is 24 px / 800, tabular; the amount sits in the heading ink */
  .big {
    font-size: var(--sw-fs-3xl);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.05;
    color: var(--sw-heading);
    font-variant-numeric: tabular-nums;
  }
  .kv {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    gap: 6px 14px;
    font-size: var(--sw-fs-md);
    margin: 0;
  }
  .kv dt {
    color: var(--sw-text-3);
  }
  .kv dd {
    margin: 0;
    color: var(--sw-heading);
    font-weight: var(--sw-fw-semibold);
    overflow-wrap: anywhere;
  }
  .ver {
    display: flex;
    gap: 8px;
    align-items: center;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .ver .num:first-child {
    font-weight: var(--sw-fw-semibold);
  }

  /* states */
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 10px;
    padding: 56px 20px;
  }
  .empty .ic {
    inline-size: 56px;
    block-size: 56px;
    border-radius: 50%;
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
    display: grid;
    place-items: center;
  }
  .empty.err .ic {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .empty h3 {
    font-size: var(--sw-fs-xl);
  }
  .alert {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    padding: 10px 12px;
    border-radius: var(--sw-r-md);
    font-size: var(--sw-fs-md);
    border: 1px solid transparent;
  }
  .alert > div {
    min-inline-size: 0;
    flex: 1;
  }
  .alert.err {
    background: var(--sw-danger-soft);
    border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent);
  }
  .alert.warn {
    background: var(--sw-warning-soft);
    border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
  }
  .alert.ok {
    background: var(--sw-success-soft);
    border-color: color-mix(in srgb, var(--sw-success) 35%, transparent);
  }
  .alert.info {
    background: var(--sw-accent-soft);
  }
  .alert .x {
    font-weight: var(--sw-fw-bold);
    flex: none;
  }
  /* METER-CATCH-UP-HOLD-2820: other bills and readings together before a bill is issued. The dialog has to hold both and the reason below them */
  :is([data-same-days]:has(~ [data-odd-readings]), [data-same-days] ~ [data-odd-readings]) .alert {
    padding-block: var(--sw-s-2);
    font-size: var(--sw-fs-sm);
  }
  [data-same-days] ~ [data-odd-readings] ~ [data-pay-missing] .alert {
    padding-block: var(--sw-s-2);
  }
  .alert.err .x {
    color: var(--sw-danger-text);
  }
  .alert.warn .x {
    color: var(--sw-warning-text);
  }
  .alert.ok .x {
    color: var(--sw-success-text);
  }
  .skl {
    background: linear-gradient(90deg, var(--sw-surface-3), var(--sw-surface-2), var(--sw-surface-3));
    border-radius: var(--sw-r-xs);
    block-size: 14px;
    animation: elec-pulse 1.4s ease-in-out infinite;
  }
  @keyframes elec-pulse {
    50% {
      opacity: 0.5;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .skl {
      animation: none;
    }
  }

  /* wizard */
  .wiz {
    display: grid;
    grid-template-columns: 250px minmax(0, 1fr);
    gap: 18px;
    align-items: start;
  }
  .steps {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .steps button {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 9px 10px;
    border-radius: var(--sw-r-md);
    color: var(--sw-text-2);
    cursor: pointer;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: start;
    min-block-size: var(--elec-touch);
  }
  .steps button .n {
    inline-size: 24px;
    block-size: 24px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-bold);
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
    flex: none;
  }
  .steps button.done .n {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  /* R5-MEDIA-ENERGY-297: the current step is a filled accent field (status as a field), its number a light disc on it */
  .steps button.on {
    background: var(--sw-accent);
    color: var(--sw-text-inverse);
    font-weight: var(--sw-fw-bold);
    box-shadow: var(--sw-shadow-primary);
  }
  .steps button.on .n {
    background: var(--sw-text-inverse);
    color: var(--sw-accent);
  }
  .steps button[disabled] {
    opacity: 0.55;
    cursor: default;
  }
  .pstep {
    display: none;
    align-items: center;
    gap: 10px;
  }
  .pstep .bar {
    flex: 1;
    block-size: 4px;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface-3);
    overflow: hidden;
  }
  .pstep .bar i {
    display: block;
    block-size: 100%;
    background: var(--sw-accent);
  }
  .wfoot {
    display: flex;
    gap: 8px;
    justify-content: space-between;
    padding-block-start: 14px;
    border-block-start: 1px solid var(--sw-border);
    margin-block-start: 6px;
  }

  /* formula editor */
  .presets {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }
  .preset {
    min-block-size: var(--elec-touch);
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-md);
    padding: 10px 12px;
    cursor: pointer;
    background: var(--sw-surface-solid);
    font: inherit;
    color: inherit;
    text-align: start;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .preset[aria-pressed='true'] {
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 2px var(--sw-accent-soft);
  }
  .preset b {
    color: var(--sw-heading);
  }
  .preset span {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-3);
  }
  .expr {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    min-block-size: 64px;
    padding: 10px;
    border: 1.5px solid var(--sw-accent);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-solid);
    box-shadow: 0 0 0 3px var(--sw-accent-soft);
    direction: rtl;
  }
  .expr.err {
    border-color: var(--sw-danger);
    box-shadow: 0 0 0 3px var(--sw-danger-soft);
  }
  .tok {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    padding: 4px 10px;
    border-radius: var(--sw-r-sm);
    line-height: 1.25;
    font: inherit;
    border: 1px solid transparent;
    background: transparent;
    color: inherit;
    cursor: pointer;
    min-block-size: max(36px, var(--elec-touch));
    min-inline-size: var(--elec-touch);
    justify-content: center;
  }
  .tok.m {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
    font-weight: var(--sw-fw-semibold);
    border-color: color-mix(in srgb, var(--sw-accent) 30%, transparent);
  }
  .tok.m small {
    font-weight: var(--sw-fw-medium);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  .tok.op {
    font-size: var(--sw-fs-2xl);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    padding: 0 8px;
  }
  .tok.k {
    background: var(--sw-surface-3);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
  }
  .tok.bad {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
    border-color: var(--sw-danger);
  }
  .tok.swatch {
    inline-size: var(--elec-touch);
    block-size: var(--elec-touch);
    min-inline-size: var(--elec-touch);
    padding: 0;
    border-radius: 50%;
  }
  .tok.sel {
    outline: 2px solid var(--sw-accent);
  }
  .pal {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .pal .btn {
    min-inline-size: 44px;
  }
  .menu {
    display: flex;
    flex-direction: column;
    gap: 2px;
    padding: 6px;
    background: var(--sw-menu-surface);
    border: 1px solid var(--sw-menu-border);
    border-radius: var(--sw-r-md);
    max-block-size: 260px;
    overflow: auto;
  }
  .menu button {
    text-align: start;
    border: 0;
    background: transparent;
    padding: 8px 10px;
    border-radius: var(--sw-r-sm);
    font: inherit;
    color: var(--sw-text);
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    gap: 10px;
    min-block-size: max(36px, var(--elec-touch));
    align-items: center;
  }
  @media (hover: hover) and (pointer: fine) {
    .menu button:hover {
      background: var(--sw-surface-2);
    }
  }
  .code {
    font-family: var(--sw-font-mono);
    direction: ltr;
    text-align: left;
  }

  /* chart */
  .chart {
    inline-size: 100%;
    block-size: auto;
    display: block;
  }
  .chart text {
    fill: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
    font-family: var(--sw-font);
  }
  .chart .bar {
    fill: var(--sw-accent);
  }
  .chart .bar2 {
    fill: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
  }
  .chart .ly {
    fill: none;
    stroke: var(--sw-text-2);
    stroke-width: 1.6;
    stroke-dasharray: 4 3;
  }
  .chart .part {
    fill: url(#hatch);
  }
  .chart .grid {
    stroke: var(--sw-border);
  }
  .legend {
    display: flex;
    gap: 14px;
    flex-wrap: wrap;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .legend i {
    display: inline-block;
    inline-size: 12px;
    block-size: 12px;
    border-radius: var(--sw-r-2xs);
    margin-inline-end: 5px;
    vertical-align: -1px;
  }

  /* bill paper (always light: a print style, not the skin) */
  .paperwrap {
    display: flex;
    justify-content: center;
    background: var(--sw-surface-3);
    border-radius: var(--sw-r-lg);
    padding: 20px;
    overflow: hidden;
  }

  /* POLISH4-WP5 (emil-design-eng): the interactive primitives that had no answer to a touch. Press sinks them (transform only, the token
     duration - none under reduced motion), hover is for a pointer that hovers, the keyboard gets the product's ring. */
  .seg button,
  .steps button,
  .preset,
  .tok,
  button.li,
  a.li,
  .menu button {
    transition: background-color var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .seg button:active:not([disabled]),
  .steps button:active:not([disabled]),
  .preset:active,
  .tok:active,
  button.li:active,
  a.li:active,
  .menu button:active {
    transform: scale(var(--sw-press-scale));
  }
  .seg button:focus-visible,
  .steps button:focus-visible,
  .preset:focus-visible,
  .tok:focus-visible,
  button.li:focus-visible,
  a.li:focus-visible,
  .menu button:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: -2px;
  }
  @media (hover: hover) and (pointer: fine) {
    .seg button:not([aria-pressed='true']):not([disabled]):hover {
      color: var(--sw-text);
      background: color-mix(in srgb, var(--sw-text) 6%, transparent);
    }
    .steps button:not(.on):not([disabled]):hover {
      background: var(--sw-surface-2);
    }
    .preset:not([aria-pressed='true']):hover {
      border-color: var(--sw-accent);
    }
    .tok:not(.swatch):hover {
      background: var(--sw-surface-3);
    }
    button.li:hover,
    a.li:hover,
    .li.pick:hover {
      background: var(--sw-surface-3);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .seg button,
    .steps button,
    .preset,
    .tok,
    button.li,
    a.li,
    .menu button,
    .btn {
      transition: none;
    }
  }

  @media (max-width: 1100px) {
    :host,
    :host([data-skin='bubble']) {
      --elec-touch: 44px;
    }
    /* the reason of issuing anyway, and of taking a jump off: one line, because the dialog needs its height for what it says */
    textarea[data-issue-reason],
    textarea[data-jump-reason] {
      block-size: var(--elec-touch);
      min-block-size: var(--elec-touch);
    }
    /* other bills and readings together: the key follows the last word of its line, or stands under it */
    .kv:has(~ [data-same-days] ~ [data-odd-readings]) {
      row-gap: 2px;
    }
    [data-same-days] ~ [data-odd-readings] .row:has(> [data-take-off]) {
      display: block;
    }
    [data-same-days] ~ [data-odd-readings] .row:has(> [data-take-off]) > .grow {
      display: inline;
      margin-inline-end: var(--sw-s-2);
    }
    [data-same-days] ~ [data-odd-readings] .row > [data-take-off] {
      vertical-align: middle;
    }

    .page {
      padding-inline: var(--sw-page-pad);
    }
    .cols.side-l,
    .cols.side-r {
      grid-template-columns: minmax(0, 1fr);
    }
    .grid-cards {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .wiz {
      grid-template-columns: 200px minmax(0, 1fr);
    }
    .presets {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .hide-tablet {
      display: none !important;
    }
    label.li {
      min-block-size: 44px;
    }
  }
  /* POLISH4-WP5: four number tiles stay four down to a small tablet, then two by two (a 3 + 1 split between 800 and 900 px looked broken) */
  @media (max-width: 900px) {
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 767px) {
    .row:has(> [data-take-off], > [data-put-back]) {
      flex-wrap: wrap;
    }
    .row:has(> [data-take-off], > [data-put-back]) > .grow {
      flex: 0 1 auto;
    }
    .page {
      padding: 12px 14px 20px;
      gap: 12px;
    }
    .tiles {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .tile .v {
      font-size: var(--sw-fs-2xl);
    }
    .tile .v[data-long] {
      font-size: var(--sw-fs-xl);
    }
    .tile .v[data-long='2'] {
      font-size: var(--sw-fs-lg);
    }
    .grid-cards {
      grid-template-columns: minmax(0, 1fr);
    }
    .form {
      grid-template-columns: minmax(0, 1fr);
    }
    .wiz {
      grid-template-columns: minmax(0, 1fr);
      gap: 10px;
    }
    .steps {
      display: none;
    }
    .pstep {
      display: flex;
    }
    .hide-phone {
      display: none !important;
    }
    .presets {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    input[type='search'] {
      inline-size: 100%;
    }
    .paperwrap {
      padding: 8px;
    }
  }

  /* meters screens (page-meters, meter picker, meter card, retention settings): the parts only they use */
  table.t th.n,
  table.t td.n {
    text-align: end;
  }
  table.t tbody tr.pick {
    cursor: pointer;
  }
  table.t tbody tr.sel td {
    background: var(--sw-accent-soft);
  }
  @media (hover: hover) and (pointer: fine) {
    table.t tbody tr.pick:hover td {
      background: var(--sw-surface-2);
    }
  }
  table.t tbody tr.pick:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: -2px;
  }
  .li.pick {
    cursor: pointer;
  }
  /* a field with an icon or a unit inside one frame (the meters' search, the retention values); the bare control inside loses its own frame */
  .inp {
    display: flex;
    align-items: center;
    gap: 8px;
    min-block-size: max(38px, var(--elec-touch));
    padding: 0 12px;
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface-solid);
    color: var(--sw-text);
    min-inline-size: 0;
  }
  .inp:focus-within {
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 3px var(--sw-accent-soft);
  }
  .inp.err {
    border-color: var(--sw-danger);
    box-shadow: 0 0 0 3px var(--sw-danger-soft);
  }
  .inp input,
  .inp select,
  .inp input:focus,
  .inp select:focus {
    flex: 1;
    inline-size: auto;
    min-inline-size: 0;
    min-block-size: max(36px, var(--elec-touch)); /* the control itself is the hit target (44 px in touch layouts) */
    padding: 0;
    border: 0;
    border-radius: 0;
    outline: 0;
    box-shadow: none;
    background: transparent;
    color: inherit;
  }
  .inp select {
    cursor: pointer;
  }

  /* skins */
  :host([data-skin='domus']) .card {
    box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
  }
  :host([data-skin='tesla']) .btn {
    border-radius: var(--sw-r-2xs);
  }
  :host([data-skin='bubble']) .btn,
  :host([data-skin='bubble']) .chip,
  :host([data-skin='bubble']) input,
  :host([data-skin='bubble']) select,
  :host([data-skin='bubble']) .inp,
  :host([data-skin='bubble']) .seg {
    border-radius: var(--sw-r-pill);
  }
  :host([data-skin='bubble']) textarea {
    border-radius: var(--sw-r-lg);
  }
  :host([data-skin='bubble']) .inp input,
  :host([data-skin='bubble']) .inp select {
    border-radius: 0;
  }
  :host([data-skin='bubble']) .btn {
    border-color: transparent;
    background: var(--sw-surface-2);
  }
  :host([data-skin='bubble']) .btn.pri {
    background: var(--sw-accent);
  }
  :host([data-skin='bubble']) .btn.dng {
    border-color: var(--sw-danger);
  }
  :host([data-skin='bubble']) .btn.ghost {
    background: transparent;
  }
  :host([data-skin='bubble']) .seg {
    padding: 0;
    gap: 2px;
  }
  :host([data-skin='bubble']) .seg button {
    border-radius: var(--sw-r-pill);
    min-inline-size: var(--elec-touch);
  }
  :host([data-skin='bubble']) sw-segmented {
    --sw-seg-pad: 0;
    --sw-seg-key-min-w: var(--elec-touch);
  }
  :host([data-skin='bubble']) .li,
  :host([data-skin='bubble']) .tile,
  :host([data-skin='bubble']) .card {
    border-color: transparent;
  }
  :host([data-skin='bubble']) table.t th {
    background: transparent;
  }
  :host([data-skin='bubble']) table.t td {
    border-block-end-color: color-mix(in srgb, var(--sw-border-strong) 45%, transparent);
  }
`;
