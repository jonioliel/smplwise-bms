/** METERS-DIAGRAM-ALL-2830: how the whole tree looks on a computer and a tablet (whole.ts). */
import { css } from 'lit';
import { GAP } from './whole-forest';

export const wholeCss = css`
  :host {
    --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    min-block-size: 0;
    block-size: 100%;
  }
  .top {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    min-inline-size: 0;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .top sw-segmented {
    flex: none;
  }
  .count b {
    color: var(--sw-text);
    font-weight: var(--sw-fw-semibold);
  }
  .push {
    margin-inline-start: auto;
  }
  .src {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-inline-size: 0;
  }
  /* the way to change the tree keeps its width: the words beside it are cut instead, and alone it is not squeezed at all */
  .src > .linkbtn,
  .src[data-alone] {
    flex: none;
  }
  mc-diagram,
  mc-whole-phone {
    flex: 1 1 0;
    min-block-size: 0;
  }
  .stage > mc-whole-phone {
    block-size: 100%;
  }
  .stage {
    position: relative;
    flex: 1 1 0;
    min-block-size: 0;
    overflow: hidden;
  }
  .forest {
    display: flex;
    align-items: flex-start;
    block-size: 100%;
  }
  .block {
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
  }
  .kids {
    display: flex;
    align-items: flex-start;
  }
  /* a meter that feeds others: its lower edge is the line everything under it hangs from */
  .hd {
    position: relative;
    box-sizing: border-box;
    display: grid;
    align-content: center;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.05rem;
    min-inline-size: 0;
    padding: 0 0.6rem 0.25rem;
    border: thin solid var(--sw-border-strong);
    border-block-end: 0;
    border-radius: var(--sw-r-sm) var(--sw-r-sm) 0.15rem 0.15rem;
    background: var(--sw-surface);
    line-height: 1.25;
  }
  .hd::after {
    content: '';
    position: absolute;
    inset-inline: -0.06rem;
    inset-block-end: 0;
    block-size: 0.3rem;
    border-radius: var(--sw-r-pill);
    background: var(--mc-line);
  }
  .hd[data-s='alert'] {
    border-color: var(--sw-warning);
  }
  .hd[data-s='silent'] {
    border-color: var(--sw-warning);
    background: var(--sw-warning-soft);
  }
  .hd .ln {
    display: flex;
    align-items: baseline;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    white-space: nowrap;
  }
  .hd .ln > * {
    flex: none;
  }
  .hd .ln > .cut {
    flex: 0 1000 auto; /* the name is the last to be cut */
  }
  .hd .ln > .nm {
    flex-shrink: 1;
  }
  .hd .ln.sub {
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
    --g: 0.5rem;
    gap: 3rem var(--g);
    /* whole or not at all: what has no room goes down to a line that is not shown, so no number is cut (whole-fit.ts says first what gives way) */
    flex-wrap: wrap;
    max-block-size: 1.5rem;
    overflow: hidden;
  }
  /* so that the first thing in the line can go down too */
  .hd .ln.sub::before {
    content: '';
    margin-inline-end: calc(-1 * var(--g));
  }
  .hd .ln.sub[data-only] > :not(.sum) {
    display: none;
  }
  .hd sw-icon {
    align-self: center;
  }
  .hd[data-slim] .ln.sub {
    --g: 0.15rem;
  }
  .hd[data-slim] .calc {
    padding: 0;
    background: none;
  }
  .nm {
    color: var(--sw-text);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    text-decoration: none;
  }
  /* the whole head is the way to the page of the meter */
  .nm::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .nm:focus-visible {
    outline: none;
  }
  .nm:focus-visible::before {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.08rem;
  }
  .hd b {
    font-size: var(--sw-fs-lg);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text);
  }
  .forest[data-tight] .hd b {
    font-size: var(--sw-fs-md);
  }
  .hd[data-rich] b {
    font-size: var(--sw-fs-3xl);
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
  .hd:is([data-rich], [data-root]):is([data-s='ok'], [data-s='late'], [data-s='old']) {
    border-color: var(--mc-1);
  }
  .hd[data-rich] .ln {
    align-items: center;
    gap: var(--sw-s-4);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .forest[data-tight] .hd[data-rich] b {
    font-size: var(--sw-fs-2xl);
  }
  .forest[data-tight] .hd {
    padding-inline: var(--sw-s-2);
  }
  .off {
    color: var(--sw-warning-text);
    font-weight: var(--sw-fw-semibold);
  }
  .solo {
    position: relative;
    z-index: 1;
    align-self: center;
    margin: -0.3rem auto -0.3rem 0;
    margin-inline: auto -0.4rem;
    display: grid;
    place-items: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: var(--sw-r-sm);
    background: transparent;
    color: var(--sw-text-3);
    cursor: pointer;
  }
  .solo[data-tight] {
    inline-size: 1.5rem;
    margin-inline: auto -0.45rem;
  }
  .ln:has(> .solo[data-tight]) {
    gap: 0.15rem;
  }
  .solo:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
  }
  @media (hover: hover) and (pointer: fine) {
    .solo:hover {
      background: var(--sw-surface-3);
      color: var(--sw-accent-text);
    }
    .hd:hover {
      background: var(--sw-surface-2);
    }
    .hd[data-s='silent']:hover {
      background: color-mix(in oklab, var(--sw-warning-soft) 80%, var(--sw-surface-3));
    }
  }
  /* pointing at a meter marks the way up to the top */
  .block:has(:is(.lf, .nm, .solo):is(:hover, :focus-visible)) > .hd {
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 0.06rem var(--sw-accent);
  }
  .wire {
    flex: none;
    align-self: center;
    inline-size: var(--w);
    background: var(--mc-line);
  }
  .ticks {
    display: grid;
  }
  .ticks i {
    justify-self: center;
    inline-size: 0.12rem;
    background: var(--mc-line);
  }
  .cells {
    display: grid;
    gap: ${GAP}px;
  }
  /* ---- the meters nobody placed */
  .box {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    padding: var(--sw-s-2);
    border: 0.09rem dashed var(--sw-border-strong);
    border-radius: var(--sw-r-md);
    background: color-mix(in oklab, var(--sw-surface) 45%, transparent);
  }
  .box h2 {
    display: flex;
    align-items: baseline;
    gap: var(--sw-s-2);
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    white-space: nowrap;
  }
  .box h2 .n {
    font-size: var(--sw-fs-xl);
  }
  .box .act {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--sw-s-1);
    box-sizing: border-box;
    min-block-size: var(--sw-ctl-h-md);
    padding: 0 var(--sw-s-3);
    border: thin solid var(--sw-border);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-accent-text);
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
  }
  .btn.main {
    background: var(--sw-accent);
    border-color: transparent;
    color: var(--sw-text-inverse);
  }
  .btn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.12rem;
  }
  .side {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 0;
  }
  .strip {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    flex-direction: row;
    align-items: center;
    gap: var(--sw-s-3);
  }
  .strip h2 {
    flex: none;
  }
  .strip .names {
    flex: 1 1 0;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .over {
    position: absolute;
    inset-inline: 0;
    z-index: 2;
    background: var(--sw-surface);
    border-style: solid;
    border-width: thin;
    box-shadow: var(--sw-shadow-2);
  }
  .over .act {
    justify-content: space-between;
  }
`;
