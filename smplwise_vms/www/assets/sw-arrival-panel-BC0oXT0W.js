import{a as u,A as n,cN as t,b as e,j as p,z as v,m as b}from"./index-CszqL6SV.js";import"./sw-logo-art-PLtEZJxU.js";var m=Object.defineProperty,f=Object.getOwnPropertyDescriptor,w=(a,s,l,i)=>{for(var r=i>1?void 0:i?f(s,l):s,d=a.length-1,c;d>=0;d--)(c=a[d])&&(r=(i?c(s,l,r):c(r))||r);return i&&r&&m(s,l,r),r};let o=class extends u{constructor(){super(...arguments),this.facts=null,this.note=""}act(a){this.dispatchEvent(new CustomEvent("arrival-action",{detail:{action:a},bubbles:!0,composed:!0}))}render(){const a=this.facts;return a?e`<p class="lead" data-arrival-lead>${a.lead}</p>
      <div class="route" data-tone=${a.tone} aria-hidden="true">
        <div class="nd"><span><sw-icon name="camera" size=${18}></sw-icon></span>${t("המצלמה")}</div>
        <i class="ln"></i>
        <div class="nd"><span><sw-icon name="storage" size=${18}></sw-icon></span>${t("המערכת")}</div>
        <i class="ln b"><em>${a.link}</em></i>
        <div class="nd"><span><sw-icon name="screen" size=${18}></sw-icon></span>${t("המסך הזה")}</div>
      </div>
      <dl>
        <dt>${t("איכות")}</dt><dd data-arrival-quality>${a.quality}</dd>
        <dt>${t("עיכוב משוער")}</dt><dd>${a.delay}</dd>
        <dt>${t("שיטה")}</dt><dd><span class="ltr" data-arrival-method>${a.method}</span></dd>
      </dl>
      ${a.why?e`<p class="why" data-arrival-why>${a.why}</p>`:n}
      ${this.note?e`<p class="note" data-arrival-note>${this.note}</p>`:n}
      ${a.actions.length?e`<div class="acts">${a.actions.map(s=>e`<button type="button" class=${s.primary?"pri":""} data-arrival-action=${s.action} @click=${()=>this.act(s.action)}>${s.label}</button>`)}</div>`:n}`:n}};o.styles=p`
    :host {
      display: grid;
      gap: var(--sw-s-3);
    }
    p {
      margin: 0;
    }
    .lead {
      color: var(--sw-text-2);
    }
    .route {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--sw-s-1h);
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-3);
    }
    .nd {
      display: grid;
      justify-items: center;
      gap: calc(var(--sw-s-1) * 0.75);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium, 500);
      text-align: center;
    }
    .nd span {
      inline-size: calc(var(--sw-s-1) * 9);
      block-size: calc(var(--sw-s-1) * 9);
      border-radius: 50%;
      background: var(--sw-menu-surface, var(--sw-surface-solid));
      display: grid;
      place-items: center;
      color: var(--sw-heading);
      border: calc(var(--sw-s-1) * 0.25) solid var(--sw-menu-border);
    }
    .ln {
      block-size: 0;
      border-block-start: calc(var(--sw-s-1) * 0.625) solid var(--sw-success);
      position: relative;
    }
    .route[data-tone='warn'] .ln.b {
      border-block-start-style: dashed;
      border-block-start-color: var(--sw-warning);
    }
    .route[data-tone='still'] .ln.b,
    .route[data-tone='idle'] .ln.b {
      border-block-start-style: dotted;
      border-block-start-color: var(--sw-offline);
    }
    .ln em {
      position: absolute;
      inset-inline: calc(-1 * var(--sw-s-2));
      inset-block-end: calc(var(--sw-s-1) * 1.25);
      text-align: center;
      font-style: normal;
      font-size: calc(var(--sw-s-1) * 2.625);
      font-weight: var(--sw-fw-semibold, 600);
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    dl {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--sw-s-1h) var(--sw-s-3h);
      margin: 0;
    }
    dt {
      color: var(--sw-text-3);
    }
    dd {
      margin: 0;
      font-weight: var(--sw-fw-semibold, 600);
      color: var(--sw-heading);
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
    }
    .why {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
    }
    .note {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .acts {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    button {
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0 var(--sw-s-4);
      border-radius: var(--sw-r-pill);
      border: calc(var(--sw-s-1) * 0.25) solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-weight: var(--sw-fw-semibold, 600);
      cursor: pointer;
      transition: transform 120ms var(--sw-ease-out, ease);
      touch-action: manipulation;
    }
    button.pri {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    button:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        transition: none;
      }
      button:active {
        transform: none;
      }
    }
  `;w([v({attribute:!1})],o.prototype,"facts",2);w([v()],o.prototype,"note",2);o=w([b("sw-arrival-panel")],o);export{o as SwArrivalPanel};
