import { css } from 'lit';

/**
 * CAMWALL-REDESIGN-2630 step 2 (owner approved the round-2 mockup, 10.12; decisions 12-18): the single-camera screen's frame - one
 * toolbar row under the title (live / recordings, previous / next, the settings key, "עוד"), the picture as large as the room allows at
 * 16:9 with its keys ON it, the day timeline under it, the camera's events and its neighbours beside it, and the settings in a side
 * drawer. The screen never scrolls: the frame is as tall as the window allows (measured) and every row inside it has a known height
 * (screens/camera-frame.ts FRAME).
 *
 * Composed AFTER the older sheets (live-camera-css.ts), which still dress what lives inside the drawer (the settings rows, the zone
 * editors) and the picture's stamps. The toolbar keys, the pager, the side card, the event rows and the "עוד" rows are the camera wall's
 * own look (screens/live-wall.ts, step 1) - the same rules, so the two screens of the module read as one.
 */
export const liveCameraFrameStyles = css`
  :host {
    display: block;
    --cw-row: calc(var(--sw-s-10) + var(--sw-s-3));
    /* the settings drawer: a little wider than the system default on a large screen (the week grid, the zone editor) */
    --sw-drawer-w: clamp(360px, 30vw, 460px);
    /* a phone: the settings sheet leaves the top of the picture in sight */
    --sw-drawer-sheet-h: auto;
    --sw-drawer-sheet-max-h: 88dvh;
  }
  /* ---- the toolbar row (the wall's keys) ---- */
  .tb {
    flex: none;
  }
  .pager {
    display: inline-flex;
    align-items: center;
    gap: calc(var(--sw-s-1) / 2);
    padding: var(--sw-s-1);
    border-radius: var(--sw-r-lg);
    background: var(--sw-surface);
    box-shadow: var(--sw-shadow-1);
  }
  .pager .pg,
  .tbkey {
    display: grid;
    place-items: center;
    padding: 0;
    color: var(--sw-heading);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  .pager .pg {
    inline-size: var(--sw-touch);
    block-size: var(--sw-touch);
    border: 0;
    border-radius: var(--sw-r-md);
    background: transparent;
  }
  .tbkey {
    inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
    block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    border: thin solid var(--sw-border);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface);
    box-shadow: var(--sw-shadow-1);
  }
  .pager .pg:active,
  .tbkey:active {
    transform: scale(var(--sw-press-scale, 0.95));
  }
  .pager .pg:focus-visible,
  .tbkey:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .pager .pgtext {
    min-inline-size: calc(var(--sw-s-10) * 2.3);
    padding-inline: calc(var(--sw-s-1) * 1.5);
    text-align: center;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .tbkey[aria-expanded='true'],
  .tbkey[aria-pressed='true'] {
    color: var(--sw-accent-text);
    background: var(--sw-accent-soft);
    border-color: var(--sw-accent);
  }
  @media (hover: hover) and (pointer: fine) {
    .pager .pg:hover,
    .tbkey:hover {
      background: var(--sw-surface-2);
    }
  }
  /* the wall's desktop keys: drawn 38 px inside a hit box of the touch target (REVIEW-2600C M4) */
  @media (min-width: 768px) {
    .pager.tb {
      padding: 0;
    }
    .tbkey,
    .pager.tb .pg {
      --_key: calc(var(--sw-s-10) - var(--sw-s-1) / 2);
      --_hit: max(var(--sw-touch-desktop), var(--_key));
      position: relative;
      isolation: isolate;
      inline-size: var(--_hit);
      block-size: var(--_hit);
      margin: calc((var(--_key) - var(--_hit)) / 2);
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      box-shadow: none;
    }
    .tbkey::before,
    .pager.tb .pg::before {
      content: '';
      position: absolute;
      z-index: -1;
      inset: calc((var(--_hit) - var(--_key)) / 2);
      box-sizing: border-box;
      border-radius: var(--sw-r-md);
      pointer-events: none;
      transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    .tbkey::before {
      border: thin solid var(--sw-border);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
    }
    .tbkey[aria-expanded='true'],
    .tbkey[aria-pressed='true'] {
      background: transparent;
    }
    .tbkey[aria-expanded='true']::before,
    .tbkey[aria-pressed='true']::before {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
    }
    .tbkey:focus-visible,
    .pager.tb .pg:focus-visible {
      outline: none;
    }
    .tbkey:focus-visible::before,
    .pager.tb .pg:focus-visible::before {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
  }
  @media (min-width: 768px) and (pointer: coarse) {
    .tbkey,
    .pager.tb .pg {
      --_hit: max(var(--sw-check-touch), var(--_key));
    }
  }
  @media (min-width: 768px) and (hover: hover) and (pointer: fine) {
    .tbkey:hover,
    .pager.tb .pg:hover {
      background: transparent;
    }
    .tbkey:hover::before,
    .pager.tb .pg:hover::before {
      background: var(--sw-surface-2);
    }
    .tbkey[aria-expanded='true']:hover::before,
    .tbkey[aria-pressed='true']:hover::before {
      background: var(--sw-accent-soft);
    }
  }
  /* the phone: the keys share one row under the title; the spacer pushes the settings key and "עוד" to the far end */
  .sp {
    flex: 1;
    min-inline-size: 0;
  }

  /* ---- the frame: as tall as the window allows, never scrolls ---- */
  .cfit {
    position: relative;
    display: flex;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    min-block-size: 0;
    overflow: hidden;
    /* the picture's shadow and the keys' focus ring are drawn inside the clip */
    padding: 2px;
    margin: -2px;
  }
  .cfit > * {
    min-inline-size: 0;
    min-block-size: 0;
  }
  /* decision 13: the settings open in a side drawer; the picture moves aside and stays in sight */
  @media (min-width: 768px) {
    .cfit[data-gear] {
      padding-inline-start: calc(min(var(--sw-drawer-w), 100%) + var(--sw-s-3));
    }
  }
  .cmain {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
  }
  .cstage {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    min-block-size: 0;
  }
  /* the picture: its size is set in pixels by the frame (16:9, as large as the room allows) */
  .cstage > .video {
    flex: none;
    max-block-size: none;
    aspect-ratio: auto;
    margin: 0;
  }
  .cstate {
    flex: 1;
    display: grid;
    place-items: center;
  }

  /* ---- the keys on the picture (decision 15): snapshot, full screen, floating window, audio, zoom, record ---- */
  .vbar {
    position: absolute;
    inset-block-end: var(--sw-s-3);
    inset-inline: 0;
    margin-inline: auto;
    inline-size: max-content;
    max-inline-size: calc(100% - var(--sw-s-4));
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: var(--sw-s-1);
    border-radius: var(--sw-r-pill);
    background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
    color: var(--sw-on-video);
    box-shadow: var(--sw-shadow-2);
    /* the picture's own gestures (pinch, drag) never start on the bar */
    touch-action: manipulation;
  }
  .vbar button,
  .pkeys button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--sw-s-1);
    min-inline-size: var(--sw-s-10);
    block-size: var(--sw-s-10);
    padding: 0 var(--sw-s-2);
    border: 0;
    border-radius: var(--sw-r-pill);
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  .vbar button:active:not(:disabled),
  .pkeys button:active:not(:disabled) {
    transform: scale(var(--sw-press-scale, 0.95));
  }
  .vbar button:disabled,
  .pkeys button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .vbar button:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-on-video);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .vbar button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--sw-on-video) 22%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .vbar button:hover:not(:disabled) {
      background: var(--sw-video-hover, color-mix(in srgb, var(--sw-on-video) 16%, transparent));
    }
  }
  .vbar .sep {
    flex: none;
    inline-size: 1px;
    block-size: var(--sw-s-5);
    background: color-mix(in srgb, var(--sw-on-video) 30%, transparent);
    margin-inline: var(--sw-s-1);
  }
  .vbar .zv {
    min-inline-size: calc(var(--sw-s-10) + var(--sw-s-2));
    font-weight: var(--sw-fw-semibold);
  }
  .vbar .rec,
  .pkeys .rec {
    color: var(--sw-danger);
    font-weight: var(--sw-fw-semibold);
  }
  .vbar .rec[data-active] {
    background: var(--sw-danger);
    color: var(--sw-on-video);
  }
  .vbar .rec[data-active] i,
  .pkeys .rec[data-active] i {
    inline-size: var(--sw-s-2);
    block-size: var(--sw-s-2);
    border-radius: 50%;
    background: currentColor;
    animation: cw-rec 1.6s var(--sw-ease) infinite;
  }
  @keyframes cw-rec {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vbar .rec[data-active] i,
    .pkeys .rec[data-active] i {
      animation: none;
    }
  }
  /* the phone: the keys are a row under the picture (a thumb reaches them; the picture stays clear) */
  .pkeys {
    flex: none;
    display: flex;
    justify-content: space-between;
    gap: var(--sw-s-1);
    box-sizing: border-box;
    block-size: calc(var(--sw-s-10) + var(--sw-s-3));
    padding: var(--sw-s-1);
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface);
    border: thin solid var(--sw-border);
    box-shadow: var(--sw-shadow-1);
    color: var(--sw-heading);
  }
  .pkeys button {
    flex: 1;
    block-size: 100%;
  }
  .pkeys button:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .pkeys button[aria-pressed='true'] {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  /* previous / next on the picture itself (the phone has no room for the pager in its toolbar) */
  .vnav {
    position: absolute;
    inset-block-start: 50%;
    translate: 0 -50%;
    z-index: 3;
    display: grid;
    place-items: center;
    inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
    block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--sw-video-bg) 62%, transparent);
    color: var(--sw-on-video);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .vnav.prev {
    inset-inline-start: var(--sw-s-2);
  }
  .vnav.next {
    inset-inline-end: var(--sw-s-2);
  }
  .vnav:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-on-video);
    outline-offset: 2px;
  }
  /* what the viewer must know about the picture, on the picture: my cast of this camera, a manual recording that runs, a short note */
  .vtop {
    position: absolute;
    inset-block-start: var(--sw-s-3);
    inset-inline: var(--sw-s-3);
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-2);
    pointer-events: none;
  }
  .vtop > * {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    max-inline-size: 100%;
    box-sizing: border-box;
    min-block-size: var(--sw-s-8);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
    color: var(--sw-on-video);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
    margin: 0;
    border: 0;
  }
  .vtop .cast-status .low {
    color: var(--sw-warning);
  }

  /* ---- the day timeline (decision 16) ---- */
  .tl {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    block-size: 82px;
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-lg);
    background: var(--sw-surface);
    border: thin solid var(--sw-border);
    box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight, transparent);
    overflow: hidden;
  }
  .tl sw-timeline {
    flex: 1;
    min-inline-size: 0;
  }
  .tl .now {
    flex: none;
    font-variant-numeric: tabular-nums;
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    font-size: var(--sw-fs-lg);
  }
  .tl .livemark {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    border: thin solid var(--sw-border);
    background: var(--sw-surface);
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
  }
  .tl .livemark i {
    inline-size: var(--sw-s-2);
    block-size: var(--sw-s-2);
    border-radius: 50%;
    background: var(--sw-live);
  }
  .tl .livemark[data-off] i {
    background: var(--sw-offline);
  }
  .tl .tlnote {
    flex: 1;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  @media (max-width: 767px) {
    .tl {
      gap: var(--sw-s-2);
      padding-inline: var(--sw-s-2);
    }
    /* a phone: the timeline's own cursor already carries the hour; the room goes to the day */
    .tl .now {
      display: none;
    }
  }

  /* ---- beside the picture: the camera's events (a large screen) and its neighbours ---- */
  sw-card.side {
    flex: none;
    box-sizing: border-box;
    inline-size: 300px;
    overflow: hidden;
  }
  .sidein {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    block-size: 100%;
    min-block-size: 0;
    overflow: hidden;
  }
  .sidehead {
    flex: none;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--sw-s-2);
    min-block-size: 26px;
  }
  .sidehead h2 {
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .sidehead .hnote {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
    font-variant-numeric: tabular-nums;
  }
  .evlist {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-1);
  }
  .evrow {
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    block-size: 56px;
    padding: var(--sw-s-1);
    border: 0;
    border-radius: var(--sw-r-md);
    background: transparent;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-align: start;
    -webkit-tap-highlight-color: transparent;
    transition: background-color var(--sw-t-fast) var(--sw-ease);
  }
  @media (hover: hover) and (pointer: fine) {
    .evrow:hover {
      background: var(--sw-surface-2);
    }
  }
  .evrow:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .evrow img,
  .evrow .noimg {
    flex: none;
    inline-size: calc(var(--sw-s-10) * 1.8);
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface-3);
  }
  .evrow > span {
    min-inline-size: 0;
    flex: 1;
  }
  .evrow .n {
    display: block;
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .evrow .k {
    display: block;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    font-variant-numeric: tabular-nums;
  }
  .evnone {
    flex: none;
    display: grid;
    align-content: center;
    box-sizing: border-box;
    min-block-size: 56px;
    padding: var(--sw-s-1);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  a.all {
    flex: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    min-block-size: var(--sw-s-10);
    padding: 0 var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    border: thin solid var(--sw-border);
    color: var(--sw-accent-text);
    text-decoration: none;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
  }
  a.all:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  /* decision 17: the place kept for moving the camera - drawn only on a camera that can move, nothing to press until it is approved */
  .ptzpad {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-2);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    line-height: 1.35;
  }
  .ptzpad .ring {
    flex: none;
    display: grid;
    place-items: center;
    inline-size: var(--sw-s-10);
    block-size: var(--sw-s-10);
    border-radius: 50%;
    border: thin dashed var(--sw-border-strong);
    color: var(--sw-text-3);
  }
  .ptzpad b {
    display: block;
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
  }
  /* the neighbours: tiles that fill their cells (the wall's tile, no label row) */
  .strip {
    flex: none;
    inline-size: 208px;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    overflow: hidden;
  }
  .cells {
    display: grid;
    gap: var(--sw-s-2);
    grid-template-columns: repeat(var(--c), minmax(0, 1fr));
    grid-template-rows: repeat(var(--r), minmax(0, 1fr));
    min-block-size: 0;
  }
  .strip .cells,
  .cmain > .cells {
    flex: 1;
  }
  .tw {
    position: relative;
    min-inline-size: 0;
    min-block-size: 0;
    border-radius: var(--sw-r-md);
  }
  .tw sw-camera-tile {
    position: absolute;
    inset: 0;
    aspect-ratio: auto;
    inline-size: 100%;
    block-size: 100%;
  }
  .beside-phone {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    min-block-size: 0;
    overflow: hidden;
  }
  .beside-phone .cells {
    flex: 1;
  }

  /* ---- "עוד" (inside sw-player-pop: a card beside the key, a sheet on a phone) ---- */
  .menu {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-1);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text);
  }
  .mrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-3);
    min-block-size: var(--sw-s-10);
  }
  .mrow > span:first-child {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    color: var(--sw-heading);
    font-weight: var(--sw-fw-medium);
    white-space: nowrap;
  }
  .mrow[data-awake]:not([data-awake='on']) > span:first-child {
    color: var(--sw-text-2);
  }
  .menu hr {
    border: 0;
    border-block-start: thin solid var(--sw-border);
    margin: var(--sw-s-1) 0;
    inline-size: 100%;
  }
  /* a separator with nothing under it (no technical note to show) is not drawn */
  .menu hr:last-child {
    display: none;
  }
  .menu button.mrow {
    border: 0;
    background: transparent;
    font: inherit;
    color: inherit;
    cursor: pointer;
    padding: 0 var(--sw-s-2);
    margin-inline: calc(var(--sw-s-2) * -1);
    border-radius: var(--sw-r-md);
    text-align: start;
    -webkit-tap-highlight-color: transparent;
  }
  @media (hover: hover) and (pointer: fine) {
    .menu button.mrow:hover {
      background: var(--sw-surface-2);
    }
  }
  .menu button.mrow:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .menu .note {
    margin: 0;
    padding-block-start: var(--sw-s-1);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    line-height: 1.45;
  }
  .menu .note + .note {
    padding-block-start: 0;
  }

  /* ---- the settings drawer (decision 13) ---- */
  sw-drawer::part(body) {
    padding-block-start: var(--sw-s-2);
  }
  .facts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--sw-s-2);
    margin: 0 0 var(--sw-s-2);
  }
  .facts > div {
    min-inline-size: 0;
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-2);
  }
  .facts dt {
    display: block;
    margin: 0;
    padding: 0;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-regular);
  }
  .facts dd {
    margin: 0;
    padding: 0;
    color: var(--sw-heading);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    overflow-wrap: anywhere;
  }
  .namerow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-2);
    margin-block-end: var(--sw-s-2);
  }
  .namerow .nm {
    min-inline-size: 0;
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
    overflow-wrap: anywhere;
  }
  /* inside the drawer the settings rows are the drawer's own list: no outer card, no outer toggle */
  .dbody {
    display: flex;
    flex-direction: column;
  }
  .dbody > .acc:first-of-type {
    border-block-start: 0;
  }
  .dbody .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;
