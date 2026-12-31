import{n as u,E as w,o as c,a as g,K as v,L as f,M as x,N as b,O as m,A as h,b as i,Q as k,q as y}from"./index-Ih1h_j1B.js";import{v as $,s as z,a as O,n as q,b as S,p as C}from"./system-index-BBQvPeY7.js";import{o as R,g as E,l as A}from"./readiness-Blk04BQQ.js";import{t as l}from"./system-b-bOuWRcwj.js";import"./sw-logo-art-PLtEZJxU.js";import"./text-BGIlNhFp.js";import"./handover-eeN0-hkQ.js";import"./viewing-report-tkxJ0arM.js";var D=Object.defineProperty,F=Object.getOwnPropertyDescriptor,p=(s,e,r,t)=>{for(var a=t>1?void 0:t?F(e,r):e,o=s.length-1,d;o>=0;o--)(d=s[o])&&(a=(t?d(e,r,a):d(a))||a);return t&&a&&D(e,r,a),a};let n=class extends g{constructor(){super(...arguments),this.skin=new v(this),this.compact=!1,this.groups=[],this.route=null,this.q="",this.cursor=-1,this.opened=null,this.offRoute=null,this.offSession=null,this.offChip=null}connectedCallback(){super.connectedCallback(),this.refresh(),this.offRoute=f(s=>{this.route=s,this.opened=null}),this.offSession=x(()=>this.refresh()),this.offChip=R(()=>this.requestUpdate())}disconnectedCallback(){super.disconnectedCallback(),this.offRoute?.(),this.offSession?.(),this.offChip?.()}refresh(){this.groups=$(b(),k),this.route=m()}results(){return z(this.groups,this.q)}onKey(s){const e=this.results();if(s.key==="Escape"){this.q="",this.cursor=-1;return}if(e.length){if(s.key==="ArrowDown"||s.key==="ArrowUp"){s.preventDefault();const r=s.key==="ArrowDown"?1:-1;this.cursor=(this.cursor+r+e.length)%e.length}else if(s.key==="Enter"){s.preventDefault();const r=e[this.cursor<0?0:this.cursor];r&&this.open(r.entry)}}}open(s){this.q="",this.cursor=-1,window.location.hash=s.href}link(s,e,r=!1,t=""){const a=!!e&&e.href===s.href,o=s.href==="#/system/readiness"?E():null;return i`<a href=${s.href} class=${s.sub&&!t?"sub":""} aria-current=${a?"page":"false"} data-settings-link=${s.href} data-cursor=${r?"true":"false"} @click=${()=>{this.q="",this.cursor=-1}}>${s.label}${t?i`<span class="crumb">${t}</span>`:h}${o?i`<span class="score-chip" data-tone=${A(o.level)} data-readiness-chip dir="ltr">${o.score}</span>`:h}</a>`}render(){const s=O(this.groups,this.route),e=q(this.groups,s),r=this.q.trim()?this.results():null;return i`<div class="search" role="search">
        <sw-icon name="search" size=${15}></sw-icon>
        <input type="search" placeholder=${l("חיפוש בהגדרות")} aria-label=${l("חיפוש בהגדרות")} autocomplete="off" data-settings-search .value=${this.q} @input=${t=>{this.q=t.target.value,this.cursor=-1}} @keydown=${t=>this.onKey(t)} />
        ${this.q?i`<button type="button" class="clear" aria-label=${l("נקה חיפוש")} @click=${()=>{this.q="",this.cursor=-1}}><sw-icon name="close" size=${13}></sw-icon></button>`:h}
      </div>
      ${r?r.length?i`<div class="results" role="list" aria-label=${l("תוצאות")} data-settings-results>${r.map(({group:t,entry:a},o)=>this.link(a,s,o===this.cursor,this.where(t,a)))}</div>`:i`<div class="none" data-settings-no-results>${l('לא נמצא דבר ב"{q}"',{q:this.q})}</div>`:i`<nav aria-label=${l("הגדרות")} data-settings-nav>${this.groups.map(t=>{const a=this.isOpen(t,s);return i`<div class="grp" data-settings-group=${t.id} data-open=${a?"true":"false"}><b><button type="button" class="gh" aria-expanded=${a?"true":"false"} data-settings-group-toggle=${t.id} @click=${()=>this.toggle(t,s)}><sw-icon name=${t.icon} size=${13}></sw-icon>${t.label}<sw-icon class="chev" name="chevronDown" size=${12}></sw-icon></button></b>${a?S(t,s).map(o=>this.link(o,e)):h}</div>`})}</nav>`}`}groupOf(s){return s?this.groups.find(e=>e.entries.includes(s)):void 0}isOpen(s,e){return this.opened===null?this.groupOf(e)?.id===s.id:this.opened===s.id}toggle(s,e){this.opened=this.isOpen(s,e)?"":s.id}parentOf(s,e){return C(s,e)}where(s,e){if(!e.sub)return s.label;const r=this.parentOf(s,e);return r?l("{group} ‹ {parent}",{group:s.label,parent:r.label}):s.label}};n.styles=u`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      inline-size: var(--sw-settings-nav-w); /* design/tokens.ts - the shell's placeholder and failed state read the same token */
      flex: none;
      box-sizing: border-box;
      position: sticky;
      inset-block-start: 0;
      align-self: flex-start;
      max-block-size: 100dvh;
      overflow: auto;
      scrollbar-width: thin;
      padding: 16px 0 24px var(--sw-page-pad);
      /* LOGOFIX-295: the developer / installer logos at the page's start sit over this column's first rows - it starts below them (0 without logos) */
      padding-block-start: calc(16px + var(--sw-lead-reserve-h, 0px));
      padding-inline-end: 0;
      padding-inline-start: var(--sw-page-pad);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    :host([compact]) {
      position: static;
      inline-size: auto;
      max-block-size: none;
      overflow: visible;
      padding: var(--sw-settings-nav-row-pad-compact) 12px 0;
      gap: 0;
    }
    .search {
      position: relative;
      display: flex;
      align-items: center;
    }
    .search sw-icon {
      position: absolute;
      inset-inline-start: 10px;
      color: var(--sw-text-3);
      pointer-events: none;
    }
    .search input {
      inline-size: 100%;
      box-sizing: border-box;
      /* the large control height on a desktop; a skin whose desktop targets follow the touch dial (bubble) sets
         --sw-settings-search-h on the shell; touch layouts (below) always get 44 px */
      min-block-size: var(--sw-settings-search-h, var(--sw-ctl-h-lg));
      padding: 0 32px 0 10px;
      padding-inline-start: 32px;
      padding-inline-end: 30px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    .search input::placeholder {
      color: var(--sw-text-3);
    }
    .search input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .search .clear {
      position: absolute;
      inset-inline-end: 4px;
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border: 0;
      border-radius: var(--sw-r-xs);
      background: transparent;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .search .clear:hover {
        background: var(--sw-hover-wash);
        color: var(--sw-text);
      }
    }
    .search .clear:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
    }
    nav {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .grp {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    /* R5-SYSTEM-297: a group label is a heading of the column (12.5/700, the heading ink), not a 10 px uppercase smudge */
    .grp > b {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.005em;
      color: var(--sw-heading, var(--sw-text));
    }
    .grp > b sw-icon {
      color: var(--sw-text-2);
    }
    /* the group label is the button that opens / closes its entries (the whole column has to fit the screen without a scroll) */
    .grp > b .gh {
      flex: 1;
      display: flex;
      align-items: center;
      gap: 6px;
      min-block-size: max(28px, var(--sw-settings-row-h, 0px));
      padding: 0 10px;
      border: 0;
      border-radius: var(--sw-r-sm);
      background: transparent;
      color: inherit;
      font: inherit;
      letter-spacing: inherit;
      text-transform: inherit;
      text-align: start;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .grp > b .gh:hover {
        background: var(--sw-hover-wash);
      }
    }
    .grp > b .gh:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .grp > b .gh .chev {
      margin-inline-start: auto;
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    .grp > b .gh[aria-expanded='true'] .chev {
      transform: rotate(180deg);
    }
    .grp[data-open='true'] > b {
      margin-block-end: 2px;
    }
    /* R5-SYSTEM-297: the entries read at a glance (13.5/500), the current one is a filled field in 600; a press gives (transform only) */
    a {
      display: flex;
      align-items: center;
      gap: 8px;
      min-block-size: max(32px, var(--sw-settings-row-h, 0px));
      padding: 4px 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      text-decoration: none;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
      line-height: 1.3;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    a:active {
      transform: scale(var(--sw-press-scale));
    }
    .grp > b .gh {
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
    }
    .grp > b .gh:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (prefers-reduced-motion: reduce) {
      a,
      .grp > b .gh {
        transition-duration: 0ms;
      }
    }
    .score-chip {
      margin-inline-start: auto;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: var(--sw-fs-2xs);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.5;
      font-variant-numeric: tabular-nums;
    }
    .score-chip[data-tone='danger'] {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .score-chip[data-tone='warning'] {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .score-chip[data-tone='success'] {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    a.sub {
      margin-inline-start: 14px;
      min-block-size: max(28px, var(--sw-settings-row-h, 0px));
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-sm);
      border-inline-start: 2px solid var(--sw-border);
      border-radius: 0 var(--sw-r-sm) var(--sw-r-sm) 0;
      border-start-start-radius: 0;
      border-end-start-radius: 0;
    }
    @media (hover: hover) and (pointer: fine) {
      a:hover {
        background: var(--sw-hover-wash);
        color: var(--sw-text);
      }
    }
    a[aria-current='page'] {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-accent) 22%, transparent);
    }
    a.sub[aria-current='page'] {
      border-inline-start-color: var(--sw-accent);
    }
    a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .crumb {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-xs);
    }
    /* the results: the same links, flat, with where they live */
    .results {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .results a {
      flex-direction: column;
      align-items: flex-start;
      gap: 1px;
    }
    .results a[data-cursor='true'] {
      background: var(--sw-hover-wash);
      color: var(--sw-text);
    }
    .none {
      padding: 8px 10px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    :host([compact]) .results,
    :host([compact]) .none {
      margin-block-start: 6px;
      padding: 6px;
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-menu-surface);
      box-shadow: var(--sw-shadow-2);
    }
    :host([compact]) nav {
      display: none;
    }
    /* Owner decision 402: on a short desktop screen the open group is drawn denser so the whole column fits without a scroll; the
       overflow:auto on :host stays only as the last resort below about 700 px of height. FEED-SSRF-NAVFIT-2600: the two 2.60 rows overflowed
       1440x900 by 8 px, so a link row here is 26 px (was 28; a sub-row 24, was 26) - same type, ink, radius and current-row field, only the
       row pitch is tighter. SETTINGS-NAV-ROOM-2610: the 19-row ‘system’ group was split (system-index.ts, ‘maintenance’), so the longest
       group is 9 rows and every group keeps room for 8 more (layout-settings-nav-fit-402, headroom) */
    @media (min-width: 1101px) and (max-height: 960px) {
      :host {
        gap: var(--sw-s-2);
        padding-block: 10px 10px;
        padding-block-start: calc(10px + var(--sw-lead-reserve-h, 0px)); /* LOGOFIX-295 */
      }
      nav {
        gap: var(--sw-s-2);
      }
      a {
        min-block-size: max(26px, var(--sw-settings-row-h, 0px));
        padding-block: 2px;
      }
      a.sub {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
      }
      .grp > b .gh {
        min-block-size: max(26px, var(--sw-settings-row-h, 0px));
      }
    }
    @media (min-width: 1101px) and (max-height: 800px) {
      :host {
        gap: 6px;
        padding-block: 6px 6px;
        padding-block-start: calc(6px + var(--sw-lead-reserve-h, 0px)); /* LOGOFIX-295 */
      }
      nav {
        gap: 4px;
      }
      a {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
        padding-block: 0;
        font-size: var(--sw-fs-xs);
      }
      a.sub {
        min-block-size: max(22px, var(--sw-settings-row-h, 0px));
      }
      .grp > b .gh {
        min-block-size: max(24px, var(--sw-settings-row-h, 0px));
      }
      .search input {
        min-block-size: max(32px, var(--sw-settings-row-h, 0px));
      }
    }
    /* a tablet gets the search row too (the shell stacks the column above the page up to 1100 px, the reference tablet width included) */
    @media (max-width: 1100px) {
      :host {
        position: static;
        inline-size: auto;
        max-block-size: none;
        overflow: visible;
        padding: var(--sw-settings-nav-row-pad) var(--sw-page-pad) 0;
        /* LOGOFIX-295: stacked above the page, the search row is the page's first row: it keeps the logos' width free at its start */
        padding-inline-start: calc(var(--sw-page-pad) + var(--sw-lead-reserve, 0px));
        gap: 0;
      }
      :host([compact]) {
        padding: var(--sw-settings-nav-row-pad-compact) 12px 0;
      }
      nav {
        display: none;
      }
      .results,
      .none {
        margin-block-start: 6px;
        padding: 6px;
        border: 1px solid var(--sw-menu-border);
        border-radius: var(--sw-r-md);
        background: var(--sw-menu-surface);
        box-shadow: var(--sw-shadow-2);
      }
      .search {
        max-inline-size: 420px;
        margin-inline-start: auto;
      }
      :host([compact]) .search {
        max-inline-size: none;
      }
      /* the search row is a touch target on a phone and a tablet (the layout guard's 44 px) */
      .search input {
        min-block-size: var(--sw-settings-nav-field-h);
      }
    }
  `;p([w({type:Boolean,reflect:!0})],n.prototype,"compact",2);p([c()],n.prototype,"groups",2);p([c()],n.prototype,"route",2);p([c()],n.prototype,"q",2);p([c()],n.prototype,"cursor",2);p([c()],n.prototype,"opened",2);n=p([y("system-nav")],n);
