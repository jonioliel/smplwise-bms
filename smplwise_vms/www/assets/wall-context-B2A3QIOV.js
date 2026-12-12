import{j as n}from"./index-DD6VPovn.js";const b=n`
  /* the pager: a raised tray, a key at each end and the place between them */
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
  /* an icon key: a 44 px touch target on a phone (the desktop form is below) */
  .tbkey {
    inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
    block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    border: thin solid var(--sw-border);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface);
    box-shadow: var(--sw-shadow-1);
  }
  .pager .pg:active {
    transform: scale(var(--sw-press-scale, 0.94));
  }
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
  /* a key that is on (a mode, an open panel or menu) */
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
    .tbkey[aria-expanded='true']:hover,
    .tbkey[aria-pressed='true']:hover {
      background: var(--sw-accent-soft);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pager .pg:active,
    .tbkey:active {
      transform: none;
    }
  }
  /* ---- the desktop / tablet toolbar row (CAMWALL-ONE-ROW-2600): compact, never stretched ---- */
  @media (min-width: 768px) {
    .tb {
      flex: none;
    }
    .pager.tb {
      padding: 0;
    }
    /* REVIEW-2600C M4: the keys and the pager arrows are DRAWN 38 px (--_key, the ::before) inside a hit box of the touch target
       (--_hit: the installation's desktop touch size, 44 px by default; always 44 px under a coarse pointer - the wall tablet, an iPad),
       as the small capsules draw their pill inside a 44 px select. The negative margin keeps the layout footprint at 38 px, so the
       one-row fit and the row's height are unchanged; the hit boxes of two neighbours still do not meet (the actions' gap is wider than
       the 2 x 3 px they grow). */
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
    /* the "on" look sits on the drawn key, never on the larger hit box */
    .tbkey[aria-expanded='true'],
    .tbkey[aria-pressed='true'] {
      background: transparent;
    }
    .tbkey[aria-expanded='true']::before,
    .tbkey[aria-pressed='true']::before {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
    }
    /* the keyboard ring sits on the drawn key, not on the larger hit box */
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
    .pager.tb .pg:hover,
    .tbkey[aria-expanded='true']:hover,
    .tbkey[aria-pressed='true']:hover {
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
`,o="sw.wall.origin",i=12*36e5;function p(e,t=Date.now()){try{sessionStorage.setItem(o,JSON.stringify({...e,ids:e.ids.slice(0,2e3),at:t}))}catch{}}function c(e=Date.now()){try{return d(sessionStorage.getItem(o),e)}catch{return null}}function d(e,t){if(!e)return null;let r;try{r=JSON.parse(e)}catch{return null}if(!r||typeof r!="object")return null;const a=r;return typeof a.href!="string"||!a.href.startsWith("#/")||!Array.isArray(a.ids)||typeof a.at!="number"||t-a.at>i||a.at>t+6e4?null:{href:a.href,page:Number.isInteger(a.page)&&a.page>=0?a.page:0,ids:a.ids.filter(s=>typeof s=="string"),label:typeof a.label=="string"?a.label:"",at:a.at}}function h(e,t){const r=e.indexOf(t);return r<0||e.length<2?r<0?null:{prev:"",next:"",index:1,total:1}:{prev:e[(r-1+e.length)%e.length],next:e[(r+1)%e.length],index:r+1,total:e.length}}function u(e,t=Date.now()){const r=c(t);return r&&r.href===e?r.page:0}export{p as a,c as b,b as c,h as n,u as r};
