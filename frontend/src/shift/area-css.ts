import { css } from 'lit';

/** SHIFT-SCREENS-2820: what the shift area's screens share. */
export const areaScreenCss = css`
  :host { display: flex; flex-direction: column; inline-size: 100%; block-size: 100%; min-block-size: 0; box-sizing: border-box; }
  sw-page { flex: 1; min-block-size: 0; display: flex; flex-direction: column; }
  .rows { margin-block-end: var(--sw-s-3); }
  .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); }
  .col { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; min-inline-size: 0; }
  .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; min-block-size: 0; }
  .grow { flex: 1; min-block-size: 0; }
  h2 { margin: 0; display: flex; align-items: baseline; gap: var(--sw-s-2); font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  h2 small { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
  .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); overflow: hidden; }
  .stale { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); margin-block-end: var(--sw-s-3); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); }
  .stale > sw-icon { flex: none; color: var(--sw-warning-text); }
  .stale > span { flex: 1; min-inline-size: 0; }
  .sk { flex: 1; min-block-size: 8rem; border-radius: var(--sw-r-lg); background: var(--sw-surface-3); }
  .toast { position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
`;
/** Names, tags and people to choose from, in the screens and in the dialogs. */
export const areaPartsCss = css`
  .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
  /* a name in the other script loses its end, not its beginning, and still stands at the line's start */
  .cut[dir='auto'] { text-align: -webkit-match-parent; text-align: match-parent; }
  .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0.125rem var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
  .tag[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .tag[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .tag[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .form { display: grid; gap: var(--sw-s-4); }
  .group { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
  .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  .note { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .err { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
  .bad { color: var(--sw-danger-text); }
  .tx { display: grid; min-inline-size: 0; flex: 1; }
  .tx strong { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
  .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
  .tx small[data-tone='warn'] { color: var(--sw-warning-text); }
  .tx small[data-tone='bad'] { color: var(--sw-danger-text); }
  .pick { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(13.5rem, 100%), 1fr)); gap: var(--sw-s-2); }
  .pick button { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); min-block-size: 3.25rem; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; text-align: start; cursor: pointer; min-inline-size: 0; transition: transform var(--sw-t-fast) var(--sw-ease); }
  .pick button:active:not(:disabled) { transform: scale(0.98); }
  .pick button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
  .pick button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 0.0625rem var(--sw-accent); }
  .pick button:disabled { color: var(--sw-text-2); background: var(--sw-surface-2); cursor: default; }
  .turn { display: flex; justify-content: center; }
  .sk { min-block-size: 8rem; border-radius: var(--sw-r-md); background: var(--sw-surface-3); }
`;
