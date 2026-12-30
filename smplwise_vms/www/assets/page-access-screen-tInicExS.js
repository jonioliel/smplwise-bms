import{n as N,E as g,o as u,a as L,b as n,A as d,q as H,Q as Y,ft as ae,c as Z,z as R,p9 as D,dT as ie,y as re,am as ne}from"./index-DMovrgfE.js";import"./sw-chip-choice-mlSv-gto.js";import{c as G}from"./confirm-dialog-Bb5HDm6b.js";import{T as oe}from"./toast-controller-BPX0Tkjm.js";import{listUsers as le,listRoles as ce}from"./access-Bkp8EZ8o.js";import{t as de,p as k,a as i,s as he,f as pe,b as ee,r as M,c as J,d as we,R as B,W as fe,V as ue,e as ve,g as I,u as E,h as W,i as me,j as ge,k as be,A as $e,l as A,m as ye,n as xe,o as ke,q as ze,v as Oe,w as q,x as T,y as U,z as se,B as te,C as je,D as _e,E as Pe}from"./draft-iiInh-Te.js";import"./sw-pager-BRz2w_Ml.js";import"./sw-logo-art-PLtEZJxU.js";import"./system-index-Teh-tP8Z.js";import"./text-Bw0xv1mf.js";import"./system-b-BrAKFSPe.js";import"./handover-CTADe2Kf.js";import"./viewing-report-kXMaoCFc.js";var Se=Object.defineProperty,Re=Object.getOwnPropertyDescriptor,z=(e,s,t,a)=>{for(var r=a>1?void 0:a?Re(s,t):s,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(s,t,r):c(r))||r);return a&&r&&Se(s,t,r),r};const V={need:"tagNeed",grant:"tagGrant",new:"tagNew",off:"tagOff",shut:"tagShut"};let y=class extends L{constructor(){super(...arguments),this.areas=[],this.rowOf=()=>({on:!1,locked:!0}),this.area="",this.query="",this.noSearch=!1,this.narrow=!1,this.rows=0,this.cols=1,this.sheet=1,this.observed=null}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}willUpdate(e){(e.has("area")||e.has("query"))&&(this.sheet=1)}updated(){this.toggleAttribute("data-narrow",this.narrow);const e=this.renderRoot.querySelector(".grid");e!==this.observed&&(this.observed&&this.ro?.unobserve(this.observed),e&&this.ro?.observe(e),this.observed=e)}measure(){const e=this.getBoundingClientRect().width<520;if(e!==this.narrow){this.narrow=e;return}const s=this.renderRoot.querySelector(".grid");if(!s)return;const t=parseFloat(getComputedStyle(this).getPropertyValue("--row"))||36,a=Math.min(30,Math.max(2,Math.floor(s.clientHeight/t))),r=Math.max(1,Math.floor((s.clientWidth+16)/(e?240:196)));(a!==this.rows||r!==this.cols)&&(this.rows=a,this.cols=r)}fire(e,s){this.dispatchEvent(new CustomEvent("pages-toggle",{detail:{hrefs:e,open:s},bubbles:!0,composed:!0}))}pick(e){this.dispatchEvent(new CustomEvent("area-change",{detail:{id:e},bubbles:!0,composed:!0}))}setBox(e,s,t=!0){const a=e.filter(o=>!this.rowOf(o).locked),r=de(a.length?a:e,o=>this.rowOf(o).on);return n`<sw-checkbox ?labelHidden=${t} label=${s} ?checked=${r==="all"} ?indeterminate=${r==="some"} ?disabled=${!a.length}
      @change=${o=>this.fire(a,o.detail.checked)}></sw-checkbox>`}areaRow(e){const s=k(e).map(r=>r.href),t=s.filter(r=>this.rowOf(r).on).length,a=e.id===this.area&&!this.query;return this.narrow?n`<button type="button" class="atile" role="listitem" data-area=${e.id} @click=${()=>this.pick(e.id)}>
        <span class="nm">${e.label}</span><span class="n">${t}/${s.length}</span>
      </button>`:n`<div class="arow" aria-current=${a?"true":"false"} data-area=${e.id}>
      ${this.setBox(s,`${i("allOf")}: ${e.label}`)}
      <button type="button" @click=${()=>this.pick(e.id)}>
        ${this.narrow?d:n`<sw-icon .name=${e.icon} size=${16}></sw-icon>`}
        <span class="nm">${e.label}</span>
        ${this.narrow?n`<span class="n">${t}/${s.length}</span>`:d}
      </button>
      ${this.narrow?d:n`<span class="n">${t}/${s.length}</span>`}
    </div>`}cell(e){if(e.kind==="head")return n`<div class="cell head" data-group=${e.group.id}>${this.setBox(e.group.pages.map(t=>t.href),e.group.label)}<span class="gname">${e.group.label}</span>${this.groupTag(e.group)}</div>`;const s=this.rowOf(e.page.href);return n`<div class="cell" data-page=${e.page.href} title=${e.page.label}>
      <sw-checkbox label=${e.page.label} ?checked=${s.on} ?disabled=${s.locked} @change=${t=>this.fire([e.page.href],t.detail.checked)}></sw-checkbox>
      ${s.tag==="need"||s.tag==="grant"?n`<span class="tag ${s.tag} icon" role="img" aria-label=${i(V[s.tag])} title=${i(V[s.tag])}><sw-icon name=${s.tag==="need"?"warning":"lock"} size=${13}></sw-icon></span>`:s.tag&&!this.groupOff(e.page.href)?n`<span class="tag ${s.tag}">${i(V[s.tag])}</span>`:d}
    </div>`}groupOff(e){const s=this.shownGroups().find(t=>t.pages.some(a=>a.href===e));return!!s?.label&&s.pages.every(t=>this.rowOf(t.href).tag==="off")}groupTag(e){return e.pages.every(s=>this.rowOf(s.href).tag==="off")?n`<span class="tag off">${i("tagOff")}</span>`:d}shownGroups(){return this.query.trim()?he(this.areas,this.query):this.areas.find(e=>e.id===this.area)?.groups??[]}renderPages(){const e=this.shownGroups(),t=e.length>1||!!this.query.trim()?e.map(l=>l.label?l:{...l,label:this.areas.find(p=>p.id===this.area)?.label??""}):e.map(l=>({...l,label:""})),a=this.rows?pe(t,this.rows,this.cols):[[]],r=Math.min(this.sheet,a.length),o=a[r-1]??[],c=this.areas.find(l=>l.id===this.area);return n`<section class="pages" aria-label=${c?.label??i("search")}>
      ${this.narrow&&c&&!this.query.trim()?n`<div class="phead">
            <sw-button variant="ghost" size="sm" iconOnly icon="chevronBack" label=${i("back")} @click=${()=>this.pick("")}></sw-button>
            <b>${c.label}</b>${this.setBox(k(c).map(l=>l.href),`${i("allOf")}: ${c.label}`)}
          </div>`:d}
      ${!e.length&&this.query.trim()?n`<div class="empty">${i("noHit")}</div>`:n`<div class="grid" style=${`grid-template-columns: repeat(${Math.max(1,this.cols)}, minmax(0, 1fr))`}>
            ${o.map(l=>n`<div class="col">${l.map(p=>this.cell(p))}</div>`)}
          </div>`}
      ${a.length>1?n`<div class="foot"><sw-pager .page=${r} .pages=${a.length} @page-change=${l=>this.sheet=l.detail.page}></sw-pager></div>`:d}
    </section>`}renderSearch(){return n`<sw-field class="find" type="search" placeholder=${i("search")} .value=${this.query} data-search
      @input=${e=>this.dispatchEvent(new CustomEvent("query-change",{detail:{q:e.target.value},bubbles:!0,composed:!0}))}
      @search-clear=${()=>this.dispatchEvent(new CustomEvent("query-change",{detail:{q:""},bubbles:!0,composed:!0}))}></sw-field>`}render(){const e=!!this.query.trim();return this.narrow?n`${this.renderSearch()}${e||this.area?this.renderPages():n`<div class="agrid" role="list" aria-label=${i("areas")}>${this.areas.map(s=>this.areaRow(s))}</div>`}`:n`<div class="two">
      <div class="side">${this.noSearch?d:this.renderSearch()}<nav class="areas" aria-label=${i("areas")}>${this.areas.map(s=>this.areaRow(s))}</nav></div>
      ${this.renderPages()}
    </div>`}};y.styles=N`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      --row: var(--sw-ctl-h-lg);
      --tree-gap: var(--sw-s-4);
    }
    @media (pointer: coarse) {
      :host {
        --row: var(--sw-touch-desktop);
      }
    }
    .two {
      flex: 1 1 0;
      min-block-size: 0;
      display: grid;
      grid-template-columns: minmax(calc(var(--sw-s-10) * 5), calc(var(--sw-s-10) * 6.25)) minmax(0, 1fr);
      gap: var(--tree-gap);
    }
    .side {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      min-block-size: 0;
    }
    .side .areas {
      flex: 1 1 0;
    }
    .find {
      flex: none;
    }
    :host([data-narrow]) {
      gap: var(--sw-s-2);
    }
    :host([data-narrow]) > .pages,
    :host([data-narrow]) > .agrid {
      flex: 1 1 0;
      min-block-size: 0;
    }
    /* the areas: a quiet well, the chosen one lifted */
    .areas {
      display: flex;
      flex-direction: column;
      gap: min(0.25vh, calc(var(--sw-s-1) / 2));
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      min-block-size: 0;
      overflow: hidden auto; /* no scroll at the sizes we lay out for; in a lower window every area can still be reached */
    }
    @media (max-height: 740px) {
      .areas {
        gap: 0; /* the shift made one area more: a low window gives it the gaps, never a row under 24 px */
        padding-block: var(--pa-line);
        margin-block: calc(var(--sw-s-1) / -2); /* the last four pixels come from the room around it */
      }
    }
    .arow {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: 0 1 var(--row);
      min-block-size: var(--sw-s-6);
      padding-inline: var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      transition: background var(--sw-t-hover) var(--sw-ease-color);
    }
    .arow[aria-current='true'] {
      background: var(--sw-surface-solid);
      box-shadow: var(--sw-shadow-1);
    }
    .arow button {
      flex: 1;
      min-inline-size: 0;
      align-self: stretch;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      border: 0;
      background: none;
      padding: 0;
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      cursor: pointer;
      text-align: start;
      -webkit-tap-highlight-color: transparent;
    }
    .arow[aria-current='true'] button {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .arow button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) / 2);
      border-radius: var(--sw-r-2xs);
    }
    @media (hover: hover) and (pointer: fine) {
      .arow:not([aria-current='true']):hover {
        background: var(--sw-hover-wash);
      }
    }
    .arow sw-icon {
      color: var(--sw-text-3);
      flex: none;
    }
    .arow .nm {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .n {
      flex: none;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
      direction: ltr;
    }
    /* the phone: the areas are a grid of tiles (name and count); a press opens the area, its box is in the area's header */
    .agrid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      grid-auto-rows: minmax(var(--sw-ctl-h-lg), calc(var(--sw-s-6) * 2)); /* a low phone: lower tiles, all of them in the room */
      gap: var(--sw-s-2);
      min-block-size: 0;
      overflow: hidden;
      align-content: start;
    }
    .atile {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: var(--pa-line);
      min-inline-size: 0;
      padding-inline: var(--sw-s-2);
      border: var(--pa-line) solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-solid);
      font: inherit;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
      text-align: start;
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
    }
    .atile .nm {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: var(--sw-fw-semibold);
    }
    .atile:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) / 2);
    }
    /* the pages */
    .pages {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      min-inline-size: 0;
    }
    .phead {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      flex: none;
    }
    .phead b {
      flex: 1;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .grid {
      flex: 1 1 0;
      min-block-size: 0;
      overflow: hidden;
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: var(--tree-gap);
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
    }
    .cell {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      block-size: var(--row);
      min-inline-size: 0;
      border-block-end: var(--pa-line) solid var(--sw-border);
    }
    .cell.head {
      border-block-end-color: var(--sw-border-strong);
    }
    .gname {
      flex: 1;
      min-inline-size: 0;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold, 700);
      color: var(--sw-text-3);
      letter-spacing: 0.02em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cell sw-checkbox {
      flex: 1;
      min-inline-size: 0;
      --sw-check-fs: var(--sw-fs-sm);
    }
    .cell sw-checkbox::part(label) {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cell.head sw-checkbox {
      flex: none;
    }
    .tag {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--pa-line) var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
      white-space: nowrap;
    }
    /* "a permission is missing" is a small mark on the row: the notice above the tree says it in words */
    .tag.icon {
      padding: calc(var(--sw-s-1) / 2) var(--sw-s-1h);
    }
    .tag.need {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .tag.new {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .tag.shut {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .tag.grant,
    .tag.off {
      background: var(--sw-surface-3);
      color: var(--sw-text-3);
    }
    .empty {
      padding: var(--sw-s-6) var(--sw-s-2);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .foot {
      flex: none;
      display: flex;
      align-items: center;
      justify-content: flex-end;
      min-block-size: var(--sw-s-8);
      padding-block-start: var(--sw-s-2);
    }
  `;z([g({attribute:!1})],y.prototype,"areas",2);z([g({attribute:!1})],y.prototype,"rowOf",2);z([g()],y.prototype,"area",2);z([g()],y.prototype,"query",2);z([g({type:Boolean})],y.prototype,"noSearch",2);z([u()],y.prototype,"narrow",2);z([u()],y.prototype,"rows",2);z([u()],y.prototype,"cols",2);z([u()],y.prototype,"sheet",2);y=z([H("page-access-tree")],y);var De=Object.defineProperty,Ae=Object.getOwnPropertyDescriptor,O=(e,s,t,a)=>{for(var r=a>1?void 0:a?Ae(s,t):s,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(s,t,r):c(r))||r);return a&&r&&De(s,t,r),r};let x=class extends L{constructor(){super(...arguments),this.sources=[],this.fresh=[],this.place="",this.access={mode:"all",all:{live:!0,rec:!0,exp:!0},each:{}},this.recordingsShut=!1,this.locked=!1,this.everything=!1,this.fits=100,this.sheet=1}firstUpdated(){this.ro=new ResizeObserver(()=>this.measure());const e=this.renderRoot.querySelector(".room");e&&this.ro.observe(e)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}updated(){this.measure()}measure(){const e=this.renderRoot.querySelector(".room"),s=this.renderRoot.querySelector("[data-recorder]")?.offsetHeight??0;if(!e||!s||!e.clientHeight)return;const t=(this.renderRoot.querySelector(".th")?.offsetHeight??0)+(this.renderRoot.querySelector(".allrow .td")?.offsetHeight??0)+14,a=o=>Math.max(1,Math.floor((o-t)/s)),r=a(e.clientHeight);this.fits=this.sources.length<=r?this.sources.length:a(e.clientHeight-52)}fire(e){this.dispatchEvent(new CustomEvent("recorders-change",{detail:e,bubbles:!0,composed:!0}))}setMode(e){const s=this.access;if(e===s.mode)return;const t=e==="list"?Object.fromEntries(this.sources.map(a=>[a.id,s.each[a.id]??s.all])):s.each;this.fire({...s,mode:e,each:t})}setOne(e,s,t){const a=this.access;if(e===null){this.fire({...a,all:ee(a.all,s,t)});return}this.fire({...a,each:{...a.each,[e]:ee(M(a,e),s,t)}})}box(e,s,t,a,r){const o=this.recordingsShut&&a!=="live";return n`<div class="td c"><sw-checkbox labelHidden label=${`${s} · ${i(a)}`} data-right=${`${e??"all"}:${a}`} ?checked=${!o&&(this.everything||t[a])} ?disabled=${r||o||this.locked}
      @change=${c=>this.setOne(e,a,c.detail.checked)}></sw-checkbox></div>`}line(e){const s=this.access,t=M(s,e.id),a=this.everything||t.live||t.rec?e.in_place:0,r=J(e),o=we(e);return n`<div class="td name" data-recorder=${e.id}><b title=${r}>${r}${this.fresh.includes(e.id)?n` <i class="new">${i("tagNew")}</i>`:d}</b><span><span class="ph"><bdi>${i("seesOf",{n:a,m:e.cameras})}</bdi>${o?" · ":""}</span><bdi>${o}</bdi></span></div>
      <div class="td seescol"><span class="sees ${a?"":"zero"}">${i("seesOf",{n:a,m:e.cameras})}</span></div>
      ${B.map(c=>this.box(e.id,r,t,c,s.mode==="all"))}`}render(){const e=this.access,s=[...this.sources.filter(l=>l.name!==null),...this.sources.filter(l=>l.name===null)],t=Math.max(1,Math.ceil(s.length/Math.max(1,this.fits))),a=Math.min(this.sheet,t),r=s.slice((a-1)*this.fits,a*this.fits),o=r.filter(l=>l.name!==null),c=r.filter(l=>l.name===null);return n`
      <div class="top">
        <sw-segmented label=${i("recMode")} .options=${[{value:"all",label:i("recAll")},{value:"list",label:i("recList")}]} value=${e.mode} ?disabled=${this.locked}
          @change=${l=>this.setMode(l.detail.value)}></sw-segmented>
        <div class="and" data-rec-and><sw-icon name="info" size=${16}></sw-icon><span title=${this.place}>${i("recAnd")} <b>${this.place}</b></span></div>
      </div>
      ${this.recordingsShut?n`<div class="note" role="status" data-rec-shut><sw-icon name="lock" size=${15}></sw-icon>${i("recShut")}</div>`:d}
      <div class="room"><div class="table" role="group" aria-label=${i("recMode")}>
        <div class="th">${i("source")}</div><div class="th seescol">${i("sees")}</div>
        ${B.map(l=>n`<div class="th c">${i(l)}</div>`)}
        ${e.mode==="all"?n`<div class="allrow" style="display: contents"><div class="td name"><b>${i("recAllRow")}</b></div><div class="td seescol"></div>${B.map(l=>this.box(null,i("recAllRow"),e.all,l,!1))}</div>`:d}
        ${o.map(l=>this.line(l))}
        ${c.length&&o.length?n`<div class="sep" aria-hidden="true"></div>`:d}
        ${c.map(l=>this.line(l))}
      </div>
      ${t>1?n`<div class="foot"><sw-pager .page=${a} .pages=${t} @page-change=${l=>this.sheet=l.detail.page}></sw-pager></div>`:d}</div>
    `}};x.styles=N`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      min-block-size: 0;
    }
    .room {
      flex: 1 1 0;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .foot {
      flex: none;
      display: flex;
      justify-content: flex-end;
      padding-block-start: var(--sw-s-2);
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-4);
    }
    .and {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-inline-size: 0;
    }
    .and sw-icon {
      flex: none;
      color: var(--sw-accent-text);
    }
    .and span {
      min-inline-size: 0;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      overflow: hidden;
    }
    .and b {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .table {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(calc(var(--sw-s-8) * 2.75), auto) repeat(3, minmax(calc(var(--sw-s-8) * 2), calc(var(--sw-s-8) * 3)));
      align-items: center;
      column-gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .th {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
      padding-block: var(--sw-s-2);
      border-block-end: var(--pa-line) solid var(--sw-border-strong);
    }
    .th.c,
    .c {
      text-align: center;
      justify-self: stretch;
      display: flex;
      justify-content: center;
    }
    .td {
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-4));
      display: flex;
      align-items: center;
      border-block-end: var(--pa-line) solid var(--sw-border);
      min-inline-size: 0;
    }
    .name {
      flex-direction: column;
      align-items: flex-start;
      justify-content: center;
      gap: calc(var(--sw-s-1) / 2);
    }
    .name b {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 100%;
    }
    .name .new {
      margin-inline-start: var(--sw-s-1h);
      padding: calc(var(--sw-s-1) / 2) var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-style: normal;
    }
    .name span {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-inline-size: 100%;
    }
    .sees {
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    .sees.zero {
      color: var(--sw-text-3);
    }
    /* the line of every source: the one the recorder lines follow while "all recorders" is chosen */
    .allrow .td {
      border-block-end: var(--pa-line) solid var(--sw-border-strong);
    }
    .allrow .name b {
      color: var(--sw-accent-text);
    }
    /* the line of the sources without a recorder stands apart from the recorders */
    .sep {
      grid-column: 1 / -1;
      block-size: var(--sw-s-3);
    }
    .name .ph {
      display: none;
    }
    @media (max-width: 599px) {
      .table {
        grid-template-columns: minmax(0, 1fr) repeat(3, var(--sw-touch-desktop));
        column-gap: var(--sw-s-2);
      }
      .seescol {
        display: none;
      }
      .name .ph {
        display: inline;
      }
    }
  `;O([g({attribute:!1})],x.prototype,"sources",2);O([g({attribute:!1})],x.prototype,"fresh",2);O([g()],x.prototype,"place",2);O([g({attribute:!1})],x.prototype,"access",2);O([g({type:Boolean})],x.prototype,"recordingsShut",2);O([g({type:Boolean})],x.prototype,"locked",2);O([g({type:Boolean})],x.prototype,"everything",2);O([u()],x.prototype,"fits",2);O([u()],x.prototype,"sheet",2);x=O([H("page-access-recorders")],x);var Ee=Object.defineProperty,qe=Object.getOwnPropertyDescriptor,P=(e,s,t,a)=>{for(var r=a>1?void 0:a?qe(s,t):s,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(s,t,r):c(r))||r);return a&&r&&Ee(s,t,r),r};const Te=["entrance","lobby","corridor","parking","hall","driveway","warehouse","building","backyard"];let j=class extends L{constructor(){super(...arguments),this.areas=[],this.home="",this.views=[],this.shape="desk",this.shut=!1,this.cameras=0}homePage(){for(const t of this.areas){const a=k(t).find(r=>r.href===this.home);if(a)return{area:t,page:a}}const e=this.areas[0],s=e?k(e)[0]:void 0;return e&&s?{area:e,page:s}:null}tiles(e,s){return n`<div class="tiles" style=${`--c: ${e}`}>${Te.slice(0,s).map(t=>n`<div class="tile"><sw-scene kind=${t}></sw-scene></div>`)}</div>`}content(e){const s=this.shape==="phone";if(e.href===fe)return this.tiles(s?2:3,Math.min(this.cameras,s?6:9));if(e.href===ue){const t=this.views[0];return t?n`<div class="vname">${t.name}${this.views.length>1?n` · ${i("more",{n:this.views.length-1})}`:d}</div>${this.tiles(2,Math.min(t.cameras,s?4:6))}`:n`<div class="blocks"><i></i><i></i><i></i></div>`}return n`<div class="blocks"><i></i><i></i><i></i></div>`}rail(e,s){if(s)return d;const t=this.shape==="phone"?5:6,a=this.areas.length>t,r=this.areas.slice(0,a?t-1:t);return n`<nav aria-label=${i("pvMenu")}>
      <i class="mark" aria-hidden="true"></i>
      ${r.map(o=>n`<div class=${o.id===e?.area.id?"item on":"item"}><sw-icon .name=${o.icon} size=${15}></sw-icon><span>${o.label}</span></div>`)}
      ${a?n`<div class="item more"><b>+${this.areas.length-r.length}</b></div>`:d}
      <div class="grow"></div>
      <i class="me" aria-hidden="true"></i>
    </nav>`}render(){const e=this.homePage(),s=this.areas.reduce((c,l)=>c+k(l).length,0),t=s<=1&&!this.shut;if(!e&&!this.shut)return n`<div class="frame bare"><div class="empty"><b>${i("pvNone")}</b><span>${i("pvNoneHint")}</span></div></div>`;if(this.shut)return n`<div class=${s<=1?"frame bare":"frame"}>${this.rail(null,s<=1)}
        <div class="body"><div class="shutpane" data-frame-shut>
          <span class="ic"><sw-icon name="lock" size=${20}></sw-icon></span><b>${i("shutTitle")}</b><span>${i("shutHint")}</span><span class="btn">${i("shutHome")}</span>
        </div></div></div>`;const a=e,r=k(a.area),o=this.shape==="phone"?2:3;return n`<div class=${t?"frame bare":"frame"} data-frame>
      ${this.rail(a,t)}
      <div class="body">
        ${t||r.length<2?d:n`<div class="tabs">${r.slice(0,o).map(c=>n`<span class=${c.href===a.page.href?"tab on":"tab"}>${c.label}</span>`)}${r.length>o?n`<span class="tab more">${i("more",{n:r.length-o})}</span>`:d}</div>`}
        <div class="title"><b>${a.page.label}</b>${this.cameras?n`<span>${i("pvCams",{n:this.cameras})}</span>`:d}</div>
        ${this.content(a.page)}
      </div>
    </div>`}};j.styles=N`
    :host {
      display: flex;
      min-block-size: 0;
      min-inline-size: 0;
      --f-line: var(--sw-border);
      --u: 1px; /* the frame is a miniature: one unit draws what the spacing scale has no step for */
    }
    .frame {
      flex: 1;
      min-block-size: 0;
      min-inline-size: 0;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
      border: var(--u) solid var(--sw-border-strong);
      border-radius: var(--sw-r-lg);
      background: var(--sw-bg, var(--sw-surface-2));
      overflow: hidden;
      box-shadow: var(--sw-shadow-1);
    }
    :host([shape='phone']) .frame {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr) auto;
      border-radius: var(--sw-r-2xl);
      max-inline-size: calc(var(--u) * 300);
      margin-inline: auto;
      inline-size: 100%;
    }
    .frame.bare {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: minmax(0, 1fr);
    }
    nav {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2) calc(var(--u) * 5);
      background: var(--sw-rail-bg, var(--sw-surface));
      border-inline-end: var(--u) solid var(--sw-rail-border, var(--f-line));
      min-block-size: 0;
      overflow: hidden;
    }
    :host([shape='phone']) nav {
      grid-row: 2;
      flex-direction: row;
      justify-content: space-around;
      border-inline-end: 0;
      border-block-start: var(--u) solid var(--f-line);
      padding: var(--sw-s-1h) var(--sw-s-1) var(--sw-s-2);
    }
    .mark {
      inline-size: calc(var(--u) * 22);
      block-size: calc(var(--u) * 22);
      border-radius: calc(var(--u) * 7);
      background: var(--sw-accent);
      margin-block-end: var(--sw-s-1h);
      flex: none;
    }
    :host([shape='phone']) .mark {
      display: none;
    }
    .item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: calc(var(--u) * 2);
      inline-size: calc(var(--u) * 50);
      padding-block: calc(var(--u) * 5);
      border-radius: var(--sw-r-sm);
      color: var(--sw-rail-text, var(--sw-text-2));
      font-size: calc(var(--u) * 9.5);
      line-height: 1.1;
      text-align: center;
      flex: none;
    }
    .item span {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .item.more b {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-6);
      block-size: var(--sw-s-5);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-2xs);
    }
    .item.on {
      background: var(--sw-rail-active-bg, var(--sw-accent-soft));
      color: var(--sw-rail-active, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
    }
    .grow {
      flex: 1;
    }
    :host([shape='phone']) .grow {
      display: none;
    }
    .me {
      inline-size: calc(var(--u) * 22);
      block-size: calc(var(--u) * 22);
      border-radius: 50%;
      background: var(--sw-surface-3);
      flex: none;
    }
    :host([shape='phone']) .me {
      display: none;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding: calc(var(--u) * 10);
      min-block-size: 0;
      min-inline-size: 0;
      overflow: hidden;
    }
    .tabs {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      overflow: hidden;
      flex: none;
    }
    .tab {
      padding: calc(var(--u) * 3) calc(var(--u) * 9);
      border-radius: var(--sw-r-pill);
      font-size: calc(var(--u) * 10.5);
      color: var(--sw-text-2);
      white-space: nowrap;
      flex: none;
    }
    .tab.on {
      background: var(--sw-surface-solid);
      color: var(--sw-text);
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-shadow-1);
    }
    .tab.more {
      color: var(--sw-text-3);
    }
    .title {
      display: flex;
      align-items: baseline;
      gap: var(--sw-s-1h);
      flex: none;
      min-inline-size: 0;
    }
    .title b {
      font-size: var(--sw-fs-base);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .title span {
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .tiles {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: repeat(var(--c, 3), minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: calc(var(--u) * 5);
    }
    .tile {
      position: relative;
      border-radius: var(--sw-r-xs);
      overflow: hidden;
      min-block-size: 0;
      background: var(--sw-video-bg);
    }
    .tile sw-scene {
      position: absolute;
      inset: 0;
    }
    .vname {
      font-size: calc(var(--u) * 10.5);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
      flex: none;
    }
    .blocks {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: 2fr 1fr;
      grid-template-rows: 1fr 1fr;
      gap: var(--sw-s-1h);
    }
    .blocks i {
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-solid);
      border: var(--u) solid var(--f-line);
    }
    .blocks i:first-child {
      grid-row: span 2;
    }
    .empty,
    .shutpane {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-2);
      text-align: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-state);
      padding: var(--sw-s-3);
    }
    .shutpane .ic {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      border-radius: 50%;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .shutpane b,
    .empty b {
      font-size: var(--sw-fs-base);
      color: var(--sw-heading, var(--sw-text));
    }
    .shutpane .btn {
      margin-block-start: var(--sw-s-1);
      padding: calc(var(--u) * 5) var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
  `;P([g({attribute:!1})],j.prototype,"areas",2);P([g()],j.prototype,"home",2);P([g({attribute:!1})],j.prototype,"views",2);P([g({reflect:!0})],j.prototype,"shape",2);P([g({type:Boolean,reflect:!0})],j.prototype,"shut",2);P([g({type:Number})],j.prototype,"cameras",2);j=P([H("page-access-frame")],j);var Ce=Object.defineProperty,Me=Object.getOwnPropertyDescriptor,m=(e,s,t,a)=>{for(var r=a>1?void 0:a?Me(s,t):s,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(s,t,r):c(r))||r);return a&&r&&Ce(s,t,r),r};const C="/system/access",F={live:!0,rec:!0,exp:!0},K=e=>`recorder:${e}`,Q=new Map;let f=class extends L{constructor(){super(...arguments),this.kind="user",this.subjectId="",this.doc=null,this.draft=null,this.roleDocs=[],this.failed=null,this.refusal="",this.busy="",this.conflict=null,this.users=[],this.roles=[],this.tab="pages",this.area="security",this.query="",this.pvShut=!1,this.layout="wide",this.viewsDlg=null,this.needDlg=!1,this.needError="",this.areas=ve(),this.toaster=new oe(this,{ms:3e3}),this.short=!1,this.low=!1,this.turn=0,this.asking=!1,this.onHash=()=>{const{path:e,params:s}=Y();if(!e.startsWith("/system/access/pages"))return;const t=s.get("tab");this.tab=t==="recorders"||t==="preview"?t:"pages"},this.onBeforeUnload=e=>{this.dirty&&(e.preventDefault(),e.returnValue="")},this.onDocClick=e=>{if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||!this.dirty)return;const s=e.composedPath(),t=s.find(o=>o instanceof HTMLAnchorElement&&(o.getAttribute("href")??"").startsWith("#/")),r=s.some(o=>o instanceof HTMLElement&&o.hasAttribute("data-page-back"))?`#${C}`:t?.getAttribute("href");!r||r.split("?")[0]===window.location.hash.split("?")[0]||(e.preventDefault(),e.stopPropagation(),this.leave(r))},this.meId=""}connectedCallback(){super.connectedCallback(),this.offTabs=ae(()=>this.requestUpdate()),this.onHash(),window.addEventListener("hashchange",this.onHash),window.addEventListener("beforeunload",this.onBeforeUnload),document.addEventListener("click",this.onDocClick,!0),this.ro=new ResizeObserver(([e])=>{const s=e?.contentRect.width??1200,t=s<600?"phone":s<1e3?"mid":"wide",a=e?.contentRect.height??900;this.short=a<640,this.low=t!=="phone"&&a<760,this.toggleAttribute("data-short",this.short),this.toggleAttribute("data-low",this.low),t!==this.layout&&(this.layout=t,t==="wide"&&this.tab==="preview"&&(this.tab="pages"),t==="phone"?this.area="":this.area||(this.area="security"))}),this.ro.observe(this),this.loadPeople()}disconnectedCallback(){this.offTabs?.(),window.removeEventListener("hashchange",this.onHash),window.removeEventListener("beforeunload",this.onBeforeUnload),document.removeEventListener("click",this.onDocClick,!0),this.ro?.disconnect(),this.keep(),this.turn+=1,super.disconnectedCallback()}willUpdate(e){!e.has("kind")&&!e.has("subjectId")||(this.keep(),this.query="",this.layout==="phone"&&(this.area=""),this.load())}updated(){this.dataset.layout=this.layout}get key(){return`${this.kind}/${this.subjectId}`}async loadPeople(){const[e,s]=await Promise.allSettled([le(),ce()]),t=(a,r)=>a.name.localeCompare(r.name);e.status==="fulfilled"&&(this.users=e.value.users.filter(a=>a.active).map(a=>({id:a.id,name:a.name||a.username})).sort(t)),s.status==="fulfilled"&&(this.roles=s.value.roles.map(a=>({id:a.id,name:a.name})).sort(t))}async load(){const e=++this.turn,s=this.key;this.doc=this.draft=this.conflict=this.failed=this.viewsDlg=null,this.roleDocs=[],this.refusal=this.needError=this.busy="",this.needDlg=!1;try{const t=await I(this.kind,this.subjectId),a=await this.rolesOf(t);if(e!==this.turn)return;this.show(t,a);const r=Q.get(s);if(Q.delete(s),!r||!t.can_edit||!E(r.draft,t))return;r.revision===t.revision?this.draft=r.draft:this.conflict={showing:"saved",other:r.draft,by:t.updated_by??""}}catch(t){if(e!==this.turn)return;const a=t instanceof Z?t.status:0;this.failed={state:a===404?"missing":a===403?"forbidden":"error",text:R(t)}}}async rolesOf(e){return e.own||e.subject.admin||!e.subject.roles.some(s=>s.choice)?[]:Promise.all([...new Set(e.subject.roles.map(s=>s.id))].map(s=>I("role",s)))}show(e,s=[]){this.doc=e,this.roleDocs=s,this.draft=W(e)}get dirty(){return!!this.doc&&!!this.draft&&this.doc.can_edit&&E(this.draft,this.doc)}get empty(){const e=this.draft?.access;return!!e&&e.mode==="only"&&!e.open.size}async save(){const{doc:e,draft:s}=this;if(!e||!s||this.busy||this.empty)return!1;const t=this.turn;this.busy="save",this.refusal="";try{const a=await me(this.kind,this.subjectId,ge(s,e));return t!==this.turn?!1:(this.conflict=null,this.show(a),this.toaster.show(i("saved")),!0)}catch(a){return t!==this.turn||(a instanceof Z&&a.code==="stale_revision"?await this.meet(s,t):this.refusal=R(a)),!1}finally{t===this.turn&&(this.busy="")}}async meet(e,s){try{const t=await I(this.kind,this.subjectId),a=await this.rolesOf(t);if(s!==this.turn)return;this.show(t,a),this.conflict=E(e,t)?{showing:"saved",other:e,by:t.updated_by??""}:null}catch(t){s===this.turn&&(this.refusal=R(t))}}swap(){const{conflict:e,draft:s}=this;!e||!s||(this.draft=e.other,this.conflict={...e,other:s,showing:e.showing==="saved"?"mine":"saved"})}clearText(e){const s=e?i("clearRoleText",{role:e}):i("clearPermText");return this.kind==="user"?`${s} ${i("clearTakes")}`:s}async clear(){const{doc:e}=this;if(!e||this.busy)return;const s=this.deciding(e);if(!await G({heading:i("clearAsk",{name:e.subject.name}),body:this.clearText(s),confirmLabel:i("clearGo"),cancelLabel:i("clearStay"),danger:!0})||this.doc!==e)return;const a=this.turn;this.busy="clear",this.refusal="";try{const r=await be(this.kind,this.subjectId),o=await this.rolesOf(r);if(a!==this.turn)return;this.conflict=null,this.show(r,o),this.toaster.show(i("cleared"))}catch(r){a===this.turn&&(this.refusal=R(r))}finally{a===this.turn&&(this.busy="")}}alarmElsewhere(){const{doc:e}=this,s=this.shown.access;return!e||e.subject.admin||s.mode==="perm"||!e.permissions_any.includes("alarm.view")||$e.some(t=>A(s,t))?null:e.alarm_elsewhere.filter(t=>A(s,t)&&!D(t))}async changeAlarmRule(){const{doc:e}=this;if(!e||this.busy)return;const s=e.alarm_pages==="everywhere";if(!await G({heading:i(s?"alKeepAsk":"alGoneAsk"),body:i(s?"alKeepText":"alGoneText"),confirmLabel:i(s?"alKeepGo":"alGoneGo"),cancelLabel:i("cancel"),danger:!s})||this.doc!==e)return;const a=this.turn;this.busy="alarm",this.refusal="";try{const r=await ye({alarm_pages:s?"pages":"everywhere"});if(a!==this.turn)return;this.doc={...e,...r},this.toaster.show(i("saved"))}catch(r){a===this.turn&&(this.refusal=R(r))}finally{a===this.turn&&(this.busy="")}}async addPermissions(){const e=this.missing();if(this.busy||!e.length)return;this.needError="";const s=this.turn;if(this.dirty&&!await this.save()){if(s!==this.turn)return;this.conflict?this.needDlg=!1:this.needError=this.refusal;return}this.busy="add";try{const t=await xe(this.kind,this.subjectId,e);if(s!==this.turn)return;this.show(t.document),this.needDlg=!1,this.toaster.show(i("added"))}catch(t){s===this.turn&&(this.needError=R(t))}finally{s===this.turn&&(this.busy="")}}keep(){const{doc:e,draft:s}=this;e&&s&&this.dirty&&Q.set(`${e.subject.kind}/${e.subject.id}`,{draft:s,revision:e.revision})}async leave(e){this.dirty&&!await this.mayLeave()||(window.location.hash=e)}async mayLeave(){if(this.asking)return!1;this.asking=!0;const e=await G({heading:i("leaveTitle"),body:i("leaveText",{name:this.doc?.subject.name??""}),confirmLabel:i("leaveGo"),cancelLabel:i("leaveStay"),danger:!0,focusCancel:!0});return this.asking=!1,e&&this.doc&&(this.draft=W(this.doc)),e}async pickWho(e){const s=e.value;e.value=this.key,s!==this.key&&await this.leave(`#${C}/pages/${s.split("/").map(encodeURIComponent).join("/")}`)}pickTab(e){this.tab=e;const s=Y();e==="pages"?s.params.delete("tab"):s.params.set("tab",e),ie(s.path,s.params)}get shown(){const{doc:e,draft:s}=this;return e&&s&&!s.own&&this.roleDocs.length?ke(e,this.roleDocs)??s:s??{own:!1,access:{mode:"perm",open:new Set,closed:new Set,home:"",views:[]},recorders:{mode:"all",all:F,each:{}},decided:new Set}}get byRole(){return!!this.roleDocs.length&&!this.draft?.own}get locked(){return!this.doc?.can_edit||this.byRole||!!this.busy}deciding(e){return[...new Set(e.subject.roles.filter(s=>s.choice).map(s=>s.name))].join(", ")}setDraft(e){if(!this.doc||!this.draft||this.locked)return;const s={...this.draft,...e,own:this.doc.own};this.draft={...s,own:this.doc.own||this.draft.own&&!!this.roleDocs.length||E(s,this.doc)},this.refusal=""}setAccess(e){this.setDraft({access:e})}barred(e){return!this.doc?.subject.admin&&!this.byRole&&ze(e)&&Oe(this.shown)}isOpen(e){const{doc:s}=this;return s?s.subject.admin?!0:!D(e)&&!this.barred(e)&&A(this.shown.access,e)&&q(e,T(s)):!1}rowOf(e){const{doc:s,locked:t}=this;if(!s||s.subject.admin)return{on:!0,locked:!0};if(D(e))return{on:!1,locked:!0,tag:"off"};const a=this.shown,r=a.access,o=q(e,T(s)),c=this.barred(e);if(r.mode==="perm")return c&&o?{on:!1,locked:!0,tag:"grant"}:{on:o,locked:!0};const l=A(r,e);if(c&&(r.mode==="only"?l:o))return r.mode==="only"?{on:l,locked:t,tag:"grant"}:{on:!1,locked:!0,tag:"grant"};const p=s.new_pages.includes(e)&&!a.decided.has(e);return r.mode==="except"?o?{on:l,locked:t,tag:p?"new":l?void 0:"shut"}:{on:!1,locked:!0}:{on:l,locked:t,tag:l&&!o?"need":p?"new":void 0}}openAreas(){return this.areas.map(e=>({...e,groups:e.groups.map(s=>({...s,pages:s.pages.filter(t=>this.isOpen(t.href))})).filter(s=>s.pages.length)})).filter(e=>e.groups.length)}homeOf(e){const s=e.flatMap(k),t=this.shown.access.home;return s.some(a=>a.href===t)?t:s[0]?.href??""}viewsOf(){const e=this.shown.access.views;return(this.doc?.views??[]).filter(s=>e.length?e.includes(s.id):s.shared)}cameras(){const{doc:e}=this;if(!e)return 0;const s=this.shown,t=e.sources.reduce((a,r)=>{const o=e.subject.admin?F:M(s.recorders,r.id);return a+(o.live||o.rec?r.in_place:0)},0);return!e.subject.admin&&s.access.views.length?Math.min(t,this.viewsOf().reduce((a,r)=>a+r.cameras,0)):t}missing(){const{doc:e}=this;if(!e||e.subject.admin||this.shown.access.mode!=="only")return[];const s=T(e);return U(this.areas).filter(t=>this.shown.access.open.has(t.href)&&!D(t.href)&&!this.barred(t.href)&&!q(t.href,s)).map(t=>t.href)}label(e){return U(this.areas).find(s=>s.href===e||s.also.includes(e))?.label??e}viewName(e){return this.doc?.views.find(s=>s.id===e)?.name??i("viewGone")}notes(e,s){const{doc:t,conflict:a}=this;if(!t)return[];const r=this.shown,o=!this.locked,c=[],l=(v,w,$="secondary")=>n`<sw-button size="sm" variant=${$} @click=${w}>${v}</sw-button>`;if(this.refusal&&c.push({id:"error",tone:"err",icon:"warning",text:this.refusal,always:!0}),a){const v=a.showing==="mine";c.push({id:"conflict",tone:"warn",icon:"warning",always:!0,text:v?i("cfMine"):a.by?i("cfSaved",{name:a.by}):i("cfSavedAnon"),actions:l(i(v?"cfToSaved":"cfToMine"),()=>this.swap())})}if(t.subject.admin?c.push({id:"admin",tone:"info",icon:"shield",text:i("admin")}):t.can_edit||c.push({id:"readonly",tone:"info",icon:"lock",text:i(this.isMe(t)?"roOwn":"roOther")}),this.byRole&&c.push({id:"role",tone:"info",icon:"users",text:i("byRole",{role:this.deciding(t)}),actions:t.can_edit?l(i("byRoleOwn"),()=>this.draft={...r,own:!0}):void 0}),e==="pages"){const v=this.missing();this.empty&&c.push({id:"empty",tone:"warn",icon:"warning",text:`${i("pvNone")}. ${i("pvNoneHint")}`}),v.length&&c.push({id:"need",tone:"warn",icon:"warning",text:v.length===1?i("needOne",{name:this.label(v[0]??"")}):i("needMany",{n:v.length}),actions:o?n`<sw-button size="sm" variant="secondary" data-need-add @click=${()=>this.askNeed()}>${i("needAdd")}</sw-button>`:void 0});const w=r.access.mode==="only"?U(this.areas).find(b=>r.access.open.has(b.href)&&!D(b.href)&&this.barred(b.href)):void 0;w&&c.push({id:"grant",tone:"info",icon:"lock",text:i("grantNote",{name:w.label})});const $=this.alarmElsewhere();$?.length&&c.push({id:"alarm",tone:"info",icon:"info",text:t.alarm_pages==="everywhere"?i("alGone"):i("alKept",{names:$.map(b=>this.label(b)).join(", ")}),actions:t.can_edit?l(i("alChange"),()=>void this.changeAlarmRule()):void 0});const _=r.access.mode==="perm"||!o?void 0:t.new_pages.find(b=>!r.decided.has(b)&&!D(b)&&!this.barred(b)&&q(b,T(t)));if(_){const b=h=>this.setDraft({access:se(r.access,[_],h),decided:new Set([...r.decided,_])});c.push({id:"new",tone:"info",icon:"info",text:i(A(r.access,_)?"newPageOpen":"newPage",{name:this.label(_)}),actions:n`${l(i("newOpen"),()=>b(!0))}${l(i("newShut"),()=>b(!1),"ghost")}`})}}if(e==="recorders"&&o&&r.recorders.mode==="list"){const v=t.sources.find(w=>this.newRecorders().includes(w.id));if(v){const w=$=>this.setDraft({recorders:{...r.recorders,each:{...r.recorders.each,[v.id]:$?{...r.recorders.all,live:!0}:{live:!1,rec:!1,exp:!1}}},decided:new Set([...r.decided,K(v.id)])});c.push({id:"new-recorder",tone:"info",icon:"info",text:i("newRec",{name:J(v)}),actions:n`${l(i("newOpen"),()=>w(!0))}${l(i("newShut"),()=>w(!1),"ghost")}`})}}const p=t.subject.kind==="user"&&this.draft?.own?this.deciding(t):"";return p&&!t.subject.admin&&c.push({id:"over-role",tone:"info",icon:"users",text:i("overRole",{role:p})}),c.filter(v=>v.always||!s).slice(0,this.layout==="phone"||this.low?1:2)}isMe(e){return e.subject.kind==="user"&&e.subject.id===this.meId}newRecorders(){return(this.doc?.new_recorders??[]).filter(e=>!this.shown.decided.has(K(e)))}toggle(e){const s=this.shown,t=e.detail.hrefs.filter(a=>this.doc?.new_pages.includes(a));this.setDraft({access:se(s.access,e.detail.hrefs,e.detail.open),decided:new Set([...s.decided,...t])})}pickTemplate(e){if(e==="view"){this.askViews();return}this.setAccess(te(this.shown.access,e))}askViews(){const e=this.shown.access.views,s=this.doc?.views.find(t=>t.shared)?.id;this.viewsDlg=e.length?[...e]:s?[s]:[]}askNeed(){this.needError="",this.needDlg=!0}cancel(){this.doc&&(this.draft=W(this.doc),this.conflict=null,this.refusal="")}setRecorders(e){const s=this.shown,t=s.recorders.each,a=this.newRecorders().filter(r=>e.each[r]&&e.each[r]!==t[r]).map(K);this.setDraft({recorders:e,decided:new Set([...s.decided,...a])})}renderWho(){const e=this.doc?.subject,s=this.key,t=(c,l)=>e&&e.kind===c&&e.id===this.subjectId&&!l.some(p=>p.id===e.id)?[{id:e.id,name:e.name},...l]:[...l],a=(c,l)=>l.map(p=>n`<option value=${`${c}/${p.id}`} .selected=${`${c}/${p.id}`===s}>${p.name}</option>`),r=t("user",this.users),o=t("role",this.roles);return n`<sw-field class="who"><select aria-label=${i("who")} title=${i("who")} data-who .value=${s} @change=${c=>void this.pickWho(c.target)}>
      ${r.length?n`<optgroup label=${i("users")}>${a("user",r)}</optgroup>`:d}
      ${o.length?n`<optgroup label=${i("roles")}>${a("role",o)}</optgroup>`:d}
    </select></sw-field>`}placeOf(e){return[...new Set(e.subject.roles.map(s=>s.scope_name).filter(Boolean))].join(", ")}renderStrip(e){const s=e.subject,t=[{value:"pages",label:i("tabPages")},{value:"recorders",label:i("tabRecorders")},...this.layout==="wide"?[]:[{value:"preview",label:this.layout==="phone"?i("pvShort"):i("tabPreview")}]],a=n`<sw-segmented label=${i("title")} data-tabs .options=${t} value=${this.tab} ?block=${this.layout==="phone"}
      @change=${c=>this.pickTab(c.detail.value)}></sw-segmented>`;if(this.layout==="phone")return a;const r=[...new Set(s.roles.map(c=>c.name))].join(", "),o=s.kind==="role"?i("r_role"):[r||i("noRole"),this.placeOf(e)].filter(Boolean).join(" · ");return n`<div class="strip">${s.kind==="role"?n`<span class="rolechip"><sw-icon name="users" size=${16}></sw-icon></span>`:n`<sw-avatar name=${s.name} size=${36}></sw-avatar>`}
      <div class="id"><b title=${s.name}>${s.name}</b><span title=${o}>${o}</span></div>
      ${this.low&&this.tab!=="recorders"&&!(this.tab==="preview"&&this.layout==="mid")?n`<sw-field class="search" type="search" placeholder=${i("search")} .value=${this.query} data-search
            @input=${c=>this.query=c.target.value} @search-clear=${()=>this.query=""}></sw-field>`:d}${a}</div>`}renderNotes(e){return e.length?n`<div class="notes">${e.map(s=>n`<div class="note ${s.tone}" role=${s.tone==="err"?"alert":"status"} data-note=${s.id} ?data-error=${s.tone==="err"}><sw-icon name=${s.icon} size=${16}></sw-icon><span class="t">${s.text}</span>${s.actions?n`<span class="acts">${s.actions}</span>`:d}</div>`)}</div>`:d}renderPages(e){const s=this.shown.access,t=this.layout==="phone",a=this.locked,r=this.layout!=="wide"||this.low,o=["perm","only","except"].map(h=>({value:h,label:i(r?`m_${h}_s`:`m_${h}`)})),c=this.openAreas(),l=c.flatMap(k),p=je(s),v=n`<sw-segmented label=${i("mode")} data-mode .options=${o} value=${e.subject.admin?"perm":s.mode} ?disabled=${a} ?block=${t} size=${t?"sm":"md"}
      @change=${h=>this.setAccess({...s,mode:h.detail.value})}></sw-segmented>`,w=n`${t?d:n`<span class="lbl">${i("home")}</span>`}<sw-field label=${t?i("home"):""}><select aria-label=${i("home")} data-home ?disabled=${a||!l.length} @change=${h=>this.setAccess({...s,home:h.target.value})}>
      ${l.length?n`<option value="" .selected=${!l.some(h=>h.href===s.home)}>${i("homeAuto")}</option>`:n`<option value="">${i("homeNone")}</option>`}
      ${c.map(h=>n`<optgroup label=${h.label}>${k(h).map(S=>n`<option value=${S.href} .selected=${S.href===s.home}>${S.label}</option>`)}</optgroup>`)}
    </select></sw-field>`,$=t?n`<sw-field label=${i("templates")}><select data-templates ?disabled=${a} @change=${h=>{const S=h.target,X=S.value;S.value=p,X&&this.pickTemplate(X)}}>
          <option value="" .selected=${!p}>${i("t_none")}</option>
          ${["live","view","norec"].map(h=>n`<option value=${h} .selected=${p===h}>${i(`t_${h}`)}</option>`)}
        </select></sw-field>`:n`<span class="lbl">${i("templates")}</span><sw-chip-choice label=${i("templates")} data-templates value=${p} ?disabled=${a} .options=${["live","view","norec"].map(h=>({value:h,label:i(`t_${h}`)}))}
          @change=${h=>this.pickTemplate(h.detail.value)}></sw-chip-choice>`,_=s.views.length?n`<sw-button size="sm" variant="ghost" icon="edit" data-views-edit ?disabled=${a} @click=${()=>this.askViews()}>${i("viewsOf",{names:s.views.length>2?i("mk_views",{n:s.views.length}):s.views.map(h=>this.viewName(h)).join(", ")})}</sw-button>`:d,b=t&&(!!this.area||!!this.query.trim());return n`<div class="main" data-pages>
      ${b?d:t?n`${v}<div class="two">${$}${w}</div>${_}`:n`<div class="row">${v}<div class="home push">${w}</div></div>
            <div class="row">${$}${_}</div>`}
      ${this.renderNotes(this.notes("pages",b))}
      <page-access-tree .areas=${this.areas} .rowOf=${h=>this.rowOf(h)} area=${this.area} query=${this.query} ?noSearch=${this.low} data-tree
        @pages-toggle=${h=>this.toggle(h)} @area-change=${h=>this.area=h.detail.id}
        @query-change=${h=>this.query=h.detail.q}></page-access-tree>
    </div>`}renderRecorders(e){const s=this.shown,t=e.subject.admin,a=this.placeOf(e);return n`<div class="main" data-recorders>
      ${this.renderNotes(this.notes("recorders",!1))}
      <page-access-recorders .sources=${e.sources} .fresh=${this.newRecorders()} place=${e.subject.kind==="role"?i("placeRole"):a?i("recPlace",{place:a}):""} .access=${t?{mode:"all",all:F,each:{}}:s.recorders}
        ?locked=${this.locked} ?everything=${t} ?recordingsShut=${!t&&_e(s.access)}
        @recorders-change=${r=>this.setRecorders(r.detail)}></page-access-recorders>
    </div>`}renderPreview(e,s){const t=this.openAreas(),a=this.homeOf(t),r=this.layout==="phone",o=n`<sw-segmented size="sm" label=${i("tabPreview")} data-pv .options=${[{value:"home",label:i("pvHomeTag")},{value:"shut",label:i("shutPage")}]} value=${this.pvShut?"shut":"home"}
      @change=${c=>this.pvShut=c.detail.value==="shut"}></sw-segmented>`;return n`<div class="pv" data-preview>
      ${s?d:this.renderNotes(this.notes("preview",!0))}
      <div class="pvhead">${s?n`<b title=${i("pvOf",{name:e.subject.name})}>${i("pvOf",{name:e.subject.name})}</b>`:n`<span style="flex: 1"></span>`}${o}</div>
      <page-access-frame .areas=${t} home=${a} .views=${this.viewsOf()} ?shut=${this.pvShut} .cameras=${this.cameras()} shape=${r?"phone":"desk"}></page-access-frame>
      ${this.renderFacts(e,t,a)}
    </div>`}renderFacts(e,s,t){const a=e.subject.admin,r=this.shown.recorders,o=s.reduce((w,$)=>w+k($).length,0),c=Pe.some(w=>this.isOpen(w)),l=w=>(a?e.sources:e.sources.filter($=>M(r,$.id)[w])).map(J),p=e.sources.reduce((w,$)=>w+$.cameras,0),v=w=>c&&w.length?n`<dd title=${w.join(", ")}>${w.length===e.sources.length?i("recAll"):w.join(", ")}</dd>`:n`<dd class="none">${i("f_none")}</dd>`;return n`<dl class="facts" data-facts>
      <dt>${i("f_menu")}</dt><dd>${o===1?i("onePage"):o?i("f_menuV",{a:s.length,n:o}):i("pvNone")}</dd>
      <dt>${i("home")}</dt><dd>${t?this.label(t):i("homeNone")}</dd>
      <dt>${i("f_cams")}</dt><dd>${i("seesOf",{n:this.cameras(),m:p})}</dd>
      <dt>${i("rec")}</dt>${v(l("rec"))}
      <dt>${i("exp")}</dt>${v(l("exp"))}
    </dl>`}renderViewsDialog(e){const s=this.viewsDlg??[],t=(l,p)=>this.viewsDlg=p?[...new Set([...s,l])]:s.filter(v=>v!==l),a=this.shown.access,r=a.views.filter(l=>!e.views.some(p=>p.id===l)).map(l=>({id:l,name:i("viewGone"),cameras:0})),o=[...e.views,...r],c=()=>{const l=o.map(p=>p.id).filter(p=>s.includes(p));this.setAccess(l.length?a.views.length?{...a,views:l}:te(a,"view",l):{...a,views:l}),this.viewsDlg=null};return n`<sw-dialog ?open=${this.viewsDlg!==null} heading=${i("viewsTitle")} @close=${()=>this.viewsDlg=null} data-views-dialog>
      <p class="dtext">${o.length?i("viewsText",{name:e.subject.name}):i("viewsNone")}</p>
      <div class="vlist">${o.map(l=>n`<label class="vitem" data-view=${l.id}><sw-checkbox label=${l.name} ?checked=${s.includes(l.id)} @change=${p=>t(l.id,p.detail.checked)}></sw-checkbox><span>${i("viewCams",{n:l.cameras})}</span></label>`)}</div>
      ${a.views.length&&!s.length?n`<p class="dnote">${i("viewsFree")}</p>`:d}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.viewsDlg=null}>${i("cancel")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-views-apply ?disabled=${!s.length&&!a.views.length} @click=${c}>${i("apply")}</sw-button>
    </sw-dialog>`}renderNeedDialog(e){const s=this.missing(),t=e.can_add_permission,a=!!this.busy;return n`<sw-dialog ?open=${this.needDlg&&s.length>0} heading=${i("needAsk",{name:e.subject.name})} @close=${()=>this.needDlg=!1} data-need-dialog>
      <p class="dtext">${i(t?"needAskText":e.subject.kind==="user"?"needLocal":"needBuiltin")}</p>
      <ul class="needlist">${s.map(r=>n`<li>${this.label(r)}</li>`)}</ul>
      ${t&&this.dirty?n`<p class="dnote" data-need-save>${i("needSave")}</p>`:d}
      ${this.needError?n`<p class="dnote err" role="alert">${this.needError}</p>`:d}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.needDlg=!1}>${i("cancel")}</sw-button>
      ${t?n`<sw-button slot="footer" variant="primary" icon="check" data-need-go ?disabled=${a} @click=${()=>void this.addPermissions()}>${i(this.dirty?"needSaveGo":"add")}</sw-button>`:d}
    </sw-dialog>`}renderState(){const e=this.failed;if(!e)return n`<div class="state"><sw-state-panel state="loading"></sw-state-panel></div>`;if(e.state==="error")return n`<div class="state"><sw-state-panel state="error" hint=${e.text} actionLabel=${re("states.retry")} @action=${()=>void this.load()}></sw-state-panel></div>`;const s=e.state==="missing";return n`<div class="state"><sw-state-panel icon=${s?"users":"lock"} state=${s?"empty":"forbidden"} heading=${i(s?"notFound":"noRight")} actionLabel=${i("backAll")} ?data-not-found=${s}
      @action=${()=>ne(C)}></sw-state-panel></div>`}renderFoot(e,s){const a=e.can_edit&&e.own;return n`<div class="foot">
      <sw-button variant="primary" icon="check" ?disabled=${!this.dirty||this.empty||!!this.busy} data-save @click=${()=>void this.save()}>${i("save")}</sw-button>
      <sw-button variant="ghost" ?disabled=${!this.dirty||!!this.busy} data-cancel @click=${()=>this.cancel()}>${i("cancel")}</sw-button>
      ${this.toaster.visible?n`<span class="saved" role="status" data-saved><sw-icon name="check" size=${14}></sw-icon>${this.toaster.text}</span>`:d}
      <span class="push"></span>
      ${s==="pages"&&this.layout!=="phone"?n`<span class="legend"><i><sw-icon name="check" size=${11}></sw-icon></i>${i("ticked")}</span>`:d}
      ${a?n`<sw-button variant="ghost" ?disabled=${!!this.busy} data-clear @click=${()=>void this.clear()}>${i(this.deciding(e)?"clearRole":"clearPerm")}</sw-button>`:d}
    </div>`}render(){const{doc:e}=this,s=this.layout==="wide",t=s&&this.tab==="preview"?"pages":this.tab;return n`<sw-page heading=${i("title")} backHref=${C}>
      <span slot="actions">${this.renderWho()}</span>
      ${e?n`<div class="grid">
            <sw-card fill clip data-card>
              <div class="main">
                ${this.renderStrip(e)}
                ${this.layout==="phone"?d:n`<div class="hr"></div>`}
                ${t==="pages"?this.renderPages(e):t==="recorders"?this.renderRecorders(e):this.renderPreview(e,!1)}
                ${this.renderFoot(e,t)}
              </div>
            </sw-card>
            ${s?n`<sw-card fill clip data-side>${this.renderPreview(e,!0)}</sw-card>`:d}
          </div>
          ${this.renderViewsDialog(e)}${this.renderNeedDialog(e)}`:this.renderState()}
    </sw-page>`}};f.styles=N`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      block-size: 100%;
      overflow: hidden;
      --pa-gap: var(--sw-s-4);
      --pa-line: 1px; /* the hairline of the whole screen: the tree and the recorder lines read it too */
    }
    sw-page {
      flex: 1;
      block-size: 100%;
      min-block-size: 0;
      padding-block-end: 0;
      display: flex;
      flex-direction: column;
    }
    .who {
      min-inline-size: calc(var(--sw-s-10) * 5.5);
    }
    select {
      text-overflow: ellipsis;
    }
    .who select {
      font-weight: var(--sw-fw-semibold);
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(calc(var(--sw-s-10) * 8.5), calc(var(--sw-s-10) * 10));
      gap: var(--pa-gap);
      padding-block-end: var(--sw-s-4);
    }
    :host([data-layout='mid']) .grid,
    :host([data-layout='phone']) .grid {
      grid-template-columns: minmax(0, 1fr);
    }
    sw-card {
      min-block-size: 0;
    }
    .main > * {
      flex: none;
    }
    .main > page-access-tree,
    .main > page-access-recorders,
    .main > .main {
      flex: 1 1 0;
    }
    .foot .push {
      margin-inline-start: auto;
    }
    .main {
      flex: 1;
      block-size: 100%;
      box-sizing: border-box;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    /* the person: avatar, name, role and place; the tabs at the end */
    .strip {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex: none;
      min-inline-size: 0;
    }
    .strip .id {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      flex: 1;
    }
    .strip b {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .strip .id span {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .rolechip {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-8);
      block-size: var(--sw-s-8);
      border-radius: 50%;
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      flex: none;
    }
    .hr {
      block-size: var(--pa-line);
      background: var(--sw-border);
      flex: none;
      margin-inline: calc(-1 * var(--sw-card-pad, var(--sw-s-4h)));
    }
    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-4);
      flex: none;
      min-inline-size: 0;
    }
    .row .push {
      margin-inline-start: auto;
    }
    .lbl {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      white-space: nowrap;
    }
    .home {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .home sw-field {
      min-inline-size: calc(var(--sw-s-10) * 5);
    }
    .search {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 5.25);
    }
    .legend {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .legend i {
      display: inline-grid;
      place-items: center;
      inline-size: var(--sw-s-3h);
      block-size: var(--sw-s-3h);
      border-radius: var(--sw-r-2xs);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .notes {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      flex: none;
    }
    .note {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      min-block-size: var(--sw-s-10);
      padding-block: var(--sw-s-1);
      padding-inline: var(--sw-s-3) var(--sw-s-1h);
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .note.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .note.info {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .note sw-icon {
      flex: none;
    }
    .note .t {
      flex: 1;
      min-inline-size: 0;
    }
    .note .acts {
      display: flex;
      gap: var(--sw-s-1);
      flex: none;
    }
    page-access-tree {
      flex: 1;
      min-block-size: 0;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: none;
      padding-block-start: var(--sw-s-3);
      border-block-start: var(--pa-line) solid var(--sw-border);
    }
    .saved {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-ctl-h-sm);
      padding-inline: var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    /* the preview */
    .pv {
      flex: 1;
      block-size: 100%;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .pv page-access-frame {
      flex: none;
      aspect-ratio: 10 / 9;
    }
    :host([data-layout='mid']) .pv page-access-frame,
    :host([data-layout='phone']) .pv page-access-frame,
    :host([data-low]) .pv page-access-frame {
      flex: 1 1 0;
      min-block-size: 0;
      aspect-ratio: auto;
    }
    dl.facts {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      margin: 0;
      font-size: var(--sw-fs-sm);
      flex: none;
    }
    dl.facts dt,
    dl.facts dd {
      margin: 0;
      padding-block: var(--sw-s-2);
      border-block-end: var(--pa-line) solid var(--sw-border);
    }
    dl.facts dt {
      color: var(--sw-text-3);
      padding-inline-end: var(--sw-s-4);
      white-space: nowrap;
    }
    dl.facts dd {
      color: var(--sw-text);
      font-weight: var(--sw-fw-semibold);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    dl.facts dd.none {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .pvhead {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      flex: none;
    }
    .pvhead b {
      flex: 1 0 auto;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* the views dialog */
    .vlist {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
    }
    .vitem {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: calc(var(--sw-s-6) * 2);
      padding: var(--sw-s-1h) var(--sw-s-3);
      border: var(--pa-line) solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .vitem span {
      margin-inline-start: auto;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .dtext {
      margin: 0 0 var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .dnote {
      margin: var(--sw-s-3) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .dnote.err {
      color: var(--sw-danger-text);
    }
    .needlist {
      margin: 0;
      padding-inline-start: var(--sw-s-4h);
      display: grid;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-base);
    }
    .state {
      flex: 1;
      display: grid;
      place-items: center;
      min-block-size: 0;
    }
    /* the phone: a narrower head, the rows stack */
    :host([data-layout='phone']) {
      --pa-gap: var(--sw-s-3);
    }
    :host([data-layout='phone']) .main {
      gap: var(--sw-s-2);
    }
    :host([data-layout='phone']) .note {
      font-size: var(--sw-fs-xs);
      line-height: 1.35;
    }
    :host([data-layout='phone']) .who {
      min-inline-size: 0;
      inline-size: calc(var(--sw-s-10) * 3.9); /* beside the title: the longest name in the list never pushes it to a row of its own */
    }
    /* a very low phone (under about 740 px): the tiles keep a height a finger can press, the rows above them scroll and save stays in view */
    :host([data-layout='phone'][data-short]) .main > .pv,
    :host([data-layout='phone'][data-short]) .main > .main {
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    :host([data-layout='phone'][data-short]) .main > page-access-tree {
      flex: 1 0 calc(var(--sw-s-10) * 5.9);
    }
    :host([data-layout='phone'][data-short]) .main > page-access-recorders {
      flex: 1 0 calc(var(--sw-s-10) * 7.5);
    }
    :host([data-layout='phone'][data-short]) .pv page-access-frame {
      flex: 1 0 calc(var(--sw-s-10) * 7);
    }
    /* long words with two buttons: the buttons take the next line */
    :host([data-layout='phone']) .note {
      flex-wrap: wrap;
    }
    :host([data-layout='phone']) .note .t {
      flex-basis: calc(var(--sw-s-10) * 3.25);
    }
    :host([data-layout='phone']) .note .acts {
      margin-inline-start: auto;
    }
    :host([data-layout='phone']) .vlist {
      grid-template-columns: minmax(0, 1fr);
    }
    :host([data-layout='phone']) .two {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
      flex: none;
    }
  `;m([g()],f.prototype,"kind",2);m([g()],f.prototype,"subjectId",2);m([u()],f.prototype,"doc",2);m([u()],f.prototype,"draft",2);m([u()],f.prototype,"roleDocs",2);m([u()],f.prototype,"failed",2);m([u()],f.prototype,"refusal",2);m([u()],f.prototype,"busy",2);m([u()],f.prototype,"conflict",2);m([u()],f.prototype,"users",2);m([u()],f.prototype,"roles",2);m([u()],f.prototype,"tab",2);m([u()],f.prototype,"area",2);m([u()],f.prototype,"query",2);m([u()],f.prototype,"pvShut",2);m([u()],f.prototype,"layout",2);m([u()],f.prototype,"viewsDlg",2);m([u()],f.prototype,"needDlg",2);m([u()],f.prototype,"needError",2);m([u()],f.prototype,"short",2);m([u()],f.prototype,"low",2);m([g()],f.prototype,"meId",2);f=m([H("page-access-screen")],f);export{f as PageAccessScreen};
