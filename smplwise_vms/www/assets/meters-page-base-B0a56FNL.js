import{A as h,a as b,K as k,n as g,E as u,b as i,f4 as z,q as S,eV as A,ho as B,hm as q,eZ as P,J as R,bl as O,o as c,bP as F,lY as N,lZ as I,z as D,am as K}from"./index-UZF2dixE.js";import{B as C}from"./electricity-billing-CuLWl6AG.js";import{e as j}from"./styles-D-6H56P4.js";import{t as U}from"./customer-card-fmT7OOCK.js";import{p as L}from"./words-B-UIbsGG.js";import{c as V,b as G}from"./tenants-DKTnB4Py.js";import{p as H}from"./doors-BgBEfcrL.js";import"./sw-place-tree-BzTbxO9z.js";import{T as J}from"./toast-controller-BPX0Tkjm.js";const W={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},Y=s=>W[s]??h;var Z=Object.defineProperty,X=Object.getOwnPropertyDescriptor,m=(s,e,t,a)=>{for(var r=a>1?void 0:a?X(e,t):e,o=s.length-1,d;o>=0;o--)(d=s[o])&&(r=(a?d(e,t,r):d(r))||r);return a&&r&&Z(e,t,r),r};class ce extends b{constructor(){super(...arguments),this.skin=new k(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[j]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const E={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},he=s=>i`<span class="chip ${E[s]}" data-bill-state=${s}>${C[s]}</span>`,pe=s=>i`<span class="chip" data-tone=${Y(E[s])} data-bill-state=${s}>${C[s]}</span>`;function ue(s,e,t,a){return i`<div class="card" data-elec-state=${s}>
    <div class="empty ${s==="error"?"err":""}" role=${s==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${e} size="28"></sw-icon></div>
      <h3>${t}</h3>
      ${a?i`<sw-button variant=${a.primary?"primary":"secondary"} @click=${a.run}>${a.label}</sw-button>`:h}
    </div>
  </div>`}function me(s=6){return i`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${z("טוען")}>
    ${Array.from({length:s},()=>i`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const we=(s,e,t=s==="ok"?"✓":s==="info"?"i":"!")=>i`<div class="alert ${s}" role=${s==="err"?"alert":"status"}><span class="x" aria-hidden="true">${t}</span><div>${e}</div></div>`;let f="";const fe=s=>{f=s},be=()=>{const s=f;return f="",s},ge=s=>i`<span class="num">${s}</span>`;let p=class extends b{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1}render(){return i`<sw-sheet solid ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};p.styles=g`
    :host {
      display: contents;
    }
    .act {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-inline-size: 0;
    }
    @media (max-width: 767px) {
      .act {
        flex-direction: column;
      }
    }
  `;m([u({type:Boolean,reflect:!0})],p.prototype,"open",2);m([u()],p.prototype,"heading",2);m([u({type:Boolean,reflect:!0})],p.prototype,"wide",2);m([u({type:Boolean})],p.prototype,"locked",2);p=m([S("elec-dialog")],p);class ve extends A{constructor(e,t){super(e,t),this.owner=e}hostConnected(){super.hostConnected(),this.off=B(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:e,label:t,items:a,at:r,panel:o=""}){const d=q(e,[...a]),w=a.find(_=>_.id===r),v=w&&!d.includes(w)?[...d,w]:d;if(!v.length)return h;const{variant:M,adaptive:T}=this.props(P(e));return i`<sw-tabs data-tab-row=${e} style="align-self:flex-start" .items=${v} .active=${r} .variant=${M} ?adaptive=${T} group-label=${t} panel=${o}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}function $e(s){const e=s.slice(0,3).map(L).join(", ");return s.length>3?U("{a} ועוד {n}",{a:e,n:s.length-3}):e}const $=s=>s==="water"?"infra/water/customers":"energy/customers",ye={buildings:async()=>(await G()).buildings,floors:async s=>[...(await V(s)).floors].sort((e,t)=>t.level-e.level).map(e=>({id:e.id,name:e.name,units:e.units.map(t=>({id:t.id,name:L({...t,unit_id:t.id,floor_name:e.name}),free:t.state!=="occupied"}))})),preview:H,number:async s=>(await O(`${$(s)}/next-number`)).customer_number,save:(s,e)=>R($(s),e)};var Q=Object.defineProperty,n=(s,e,t,a)=>{for(var r=void 0,o=s.length-1,d;o>=0;o--)(d=s[o])&&(r=d(e,t,r)||r);return r&&Q(e,t,r),r};function y(s,e){try{const t=localStorage.getItem(s);return t?JSON.parse(t):e}catch{return e}}function x(s,e){try{localStorage.setItem(s,JSON.stringify(e))}catch{}}const ee=6e4,xe=g`
  .cols {
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 12px;
  }
  .mcard {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: start;
    font: inherit;
    color: inherit;
    cursor: pointer;
    min-block-size: var(--elec-touch);
  }
  /* R5-MEDIA-ENERGY-297 (WKWATER-POLISH-2331 for water): today's figure is the card's display numeral; the card answers the press */
  .mcard .big {
    font-size: var(--sw-fs-4xl);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
    color: var(--sw-heading, var(--sw-text));
  }
  .mcard {
    transition: transform var(--sw-t-press) var(--sw-ease-out), box-shadow var(--sw-t-fast) var(--sw-ease);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .mcard:active {
    transform: scale(var(--sw-press-scale));
    box-shadow: var(--sw-shadow-1);
  }
  /* RELEASE-2450-TRAIN phase 1: the meters table fits its card at 1024 px (no sideways scroll, owner rule). As table.t's cells did, the
     state cell lets a stale meter's "since" note take a second line under its chip (the chip itself never breaks), and a long column
     title takes two lines; both only when the card is too narrow for one line. */
  sw-table.t[data-meters-table]::part(head),
  sw-table.t[data-meters-table]::part(cell-status) {
    white-space: normal;
  }
`,ke=g`
  @media (max-width: 899px) {
    .cols {
      grid-template-columns: minmax(0, 1fr);
    }
    .tree-card {
      display: none;
    }
    .head .inp {
      flex: 1 1 200px;
    }
    /* the phone's area select fills the row beside the add button (one tidy row instead of a short select and a shorter button) */
    .head .inp.phone-only {
      flex: 1 1 160px;
    }
  }
  /* NOSCROLL-297 (owner rule: a control screen fits the viewport on a desktop): the tree and the meters list take the height left
     under the head and the tiles; the table (its header row stays in place), the cards and the tree each scroll inside their own
     box, never the page. Below 240 px of room the row keeps that height and the page scrolls (a very short window). */
  @media (min-width: 900px) {
    [data-elec='meters'][data-state='ready'],
    [data-water='meters'][data-state='ready'] {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .cols {
      flex: 1 1 auto;
      min-block-size: 240px;
      grid-template-rows: minmax(0, 1fr);
    }
    .cols > .tree-card {
      max-block-size: 100%;
      box-sizing: border-box;
      overflow-y: auto;
      scrollbar-width: thin;
    }
    .cols > .mlist {
      display: flex;
      flex-direction: column;
      max-block-size: 100%;
      min-block-size: 0;
      min-inline-size: 0;
    }
    .mlist > .scrollx,
    .mlist > .cards {
      min-block-size: 0;
      overflow: auto;
      scrollbar-width: thin;
    }
    /* GATEFIX2240-297: in a box of fixed height the grid shared that height out among its rows (the cards are overflow-clipped, so
       their automatic minimum is 0): at 1024 px the meter cards were squeezed and their reading row spilled below the card, at 1440 px
       they were stretched. Rows keep their content height and start at the top; the box scrolls. */
    .mlist > .cards {
      padding: 2px;
      grid-auto-rows: max-content;
      align-content: start;
    }
    /* CR-CMP2-TABLES-CONSUMPTION-2450: the table is the shared sw-table, the list's scroll box itself; its header row sticks on its own */
  }
`;class l extends b{constructor(e){super(),this.cfg=e,this.bubbleSkin=new k(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.collapsed=[],this.building="",this.buildingMeta=null,this.toaster=new J(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.poller=new F(this),this.view=y(e.viewKey,"table"),this.collapsed=y(e.collapseKey,[]),this.access=e.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(e,t){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(e=>this.access=e),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.load(!0),this.poller.every("rows",ee,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.stopAccess?.(),super.disconnectedCallback()}async load(e){e&&(this.phase="loading");try{const t=await this.fetchMeters();this.meters=t;const a=this.readBuildingFilter();this.buildingMeta=a,this.building=N(a,this.building||I()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(e,t)}catch(t){(e||this.phase!=="ready")&&(this.error=D(t),this.phase="error")}}get areaFilter(){return this.params.get("area")??""}setParams(e){const t=new URLSearchParams(this.params);for(const[r,o]of Object.entries(e))o?t.set(r,o):t.delete(r);const a={};t.forEach((r,o)=>a[o]=r),K(this.cfg.route,a)}setView(e){this.view=e,x(this.cfg.viewKey,e)}toggleFloor(e){this.collapsed=this.collapsed.includes(e)?this.collapsed.filter(t=>t!==e):[...this.collapsed,e],x(this.cfg.collapseKey,this.collapsed)}scoped(){const e=this.building;return e?this.meters.filter(t=>this.inBuilding(t,e)):this.meters}visible(){const e=this.q.trim().toLowerCase(),t=this.areaFilter;return this.scoped().filter(a=>(!t||this.inArea(a,t))&&(!e||this.matchesSearch(a,e)))}renderBuildings(){return this.buildingMeta?i`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${e=>this.building=e.detail.value}></sw-building-filter>`:h}onKey(e,t){(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),this.openMeter(t))}placeRows(){const e=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null}];for(const t of this.areaTree()){const a=!this.collapsed.includes(t.floor_id);if(e.push({id:`floor:${t.floor_id}`,kind:"floor",name:t.name,depth:0,count:t.count,dot:null,open:a}),a)for(const r of t.areas)e.push({id:r.area_id,kind:"area",name:r.name,depth:1,count:r.count,dot:null})}return e}renderTree(){const e=this.texts();return i`<sw-place-tree data-area-tree heading=${e.areas} foldLabel=${e.fold} unfoldLabel=${e.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${t=>this.setParams({area:t.detail==="all"?null:t.detail})}
      @place-toggle=${t=>this.toggleFloor(t.detail.slice(6))}></sw-place-tree>`}addButton(){return this.access.manage?i`<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:h}renderHead(){const e=this.texts(),t=this.areaTree();return i`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${e.search} aria-label=${e.search} .value=${this.q} @input=${a=>this.q=a.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${e.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${e.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${e.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${e.area} @change=${a=>this.setParams({area:a.target.value||null})}>
        <option value="" ?selected=${!this.areaFilter}>${e.allAreas}</option>
        ${t.flatMap(a=>a.areas.map(r=>i`<option value=${r.area_id} ?selected=${r.area_id===this.areaFilter}>${r.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const e=this.params.get("meter")??"",t=e?this.renderCard(e):h;if(this.phase==="loading")return this.frame("loading",i`<div class="card">${Array.from({length:7},()=>this.skeletonRow(i`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const o=this.texts();return this.frame("error",i`<sw-state-panel state="error" heading=${o.loadError} hint=${this.error} actionLabel=${o.retry} @action=${()=>void this.load(!0)}></sw-state-panel>`)}if(!this.meters.length)return this.frame("empty",i`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const a=this.visible(),r=a.length?i`${this.view==="cards"?this.renderCards(a):this.renderTable(a)}${this.renderRows(a)}`:this.renderNoResults();return this.frame("ready",i`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?i`<div class="notice" role="status" data-notice>${this.notice}</div>`:h}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${r}</div></div>
      ${this.renderAdd()}${t}
    `)}}n([u({attribute:!1})],l.prototype,"segments");n([u({attribute:!1})],l.prototype,"params");n([c()],l.prototype,"meters");n([c()],l.prototype,"phase");n([c()],l.prototype,"error");n([c()],l.prototype,"q");n([c()],l.prototype,"view");n([c()],l.prototype,"collapsed");n([c()],l.prototype,"access");n([c()],l.prototype,"building");n([c()],l.prototype,"buildingMeta");n([c()],l.prototype,"narrow");export{ce as E,l as M,ve as T,ke as a,he as b,pe as c,ue as d,me as e,we as f,be as g,fe as h,xe as m,ge as n,$e as p,ye as s,Y as t};
