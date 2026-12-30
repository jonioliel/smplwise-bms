import{n as j,E as B,o as S,a as J,K as Q,A as l,bl as c,b as r,at as v,q as K,dd as Z}from"./index-quW4A4Qy.js";import{T as tt,s as et,a as st,N as D,r as O,g as at,o as it,w as k,c as rt,f as ot,l as nt,b as lt,d as dt,e as q,p as ct,t as ht,h as pt,i as gt}from"./list-view-base-DuxXax9e.js";import{g as ut,w as mt}from"./map-text-CJF_Cfun.js";import{a as ft}from"./ticket-detail-DVl53BsD.js";import"./ticket-create-C1B4PM61.js";import{a as U}from"./automations-glass-totwnuwg.js";import{a as bt}from"./glass-D5tpmAXh.js";import{b as V}from"./bubble-chrome-E0fhNrC5.js";import{p as W,n as wt,a as A,b as w,c as F,d as $t,s as vt,e as yt,g as G,h as z}from"./board-model-DPfqGory.js";import{t as $}from"./icons-Bwin-6OH.js";import"./tickets-handlers-VVmQBjgu.js";import"./sw-pager-B3LOY2zA.js";import{L as kt}from"./long-lists-DylBGJgC.js";import{m as xt}from"./media-page-CXBIg-bd.js";import{t as St}from"./tickets-BEV0giX8.js";import{L as Ct,b as P,a as Tt}from"./tickets-board-DPTq36RG.js";import{l as Ht,r as _t,t as Ot,a as zt}from"./model-X-Wfmf4l.js";import{t as u}from"./text-C_qJvWqO.js";import{o as L}from"./overview-text-s2CCI9LL.js";import{d as Pt}from"./drawer-model-CElI4gI3.js";import{p as M,f as Mt,a as It,b as Bt,t as Dt}from"./list-toolbar-xeZk6IZ_.js";import{l as f}from"./list-text-Dgbk9E5o.js";import{t as qt}from"./chip-selected-BxOqntpB.js";import"./sw-logo-art-PLtEZJxU.js";import"./device-activity-logic-Dq9crEdK.js";import"./readiness-model-DGhavIGL.js";import"./lead-reserve-CMeP-ZJv.js";import"./read-back-eUMdqEI1.js";import"./tickets-costs-3BjoJxWp.js";import"./tickets-costs-mock-BvsaOZwE.js";import"./cost-model-DtSVx5cG.js";import"./bytes-YNH61tyU.js";import"./pad-CImDeuHV.js";import"./late-answer-By1nD8n-.js";import"./live-CwXAA-nC.js";import"./tickets-s4-BLiHJ-UO.js";import"./org-locations-text-DJfIz_Cg.js";import"./model-BWCGCfj1.js";import"./maintenance-DhYxpz8P.js";import"./maps-Bea8A2m4.js";import"./demo-DomLKFa7.js";import"./geometry-C0B-PIYd.js";import"./drawer-text-Dub24Lok.js";import"./unit-name-D0aZWd44.js";import"./location-picker-DoaRVfKb.js";import"./tickets-phone-verify-DeDgsLS_.js";import"./identity-card-BoSoco5g.js";import"./access-grants-mhnRuyoH.js";import"./access-people-5Q62urSR.js";import"./wiskey-format-BPZK4WSX.js";import"./wiskey-C089IwDA.js";import"./recordings-D0htXiwo.js";import"./day-key-CjpNVc6K.js";import"./access-external-DUWZ1_Dk.js";import"./confirm-words-CFVxWRZD.js";import"./settings-CF_N9cGd.js";import"./settings-styles-B4zNjCQi.js";import"./handler-load-BXHEF_X6.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./edit-words-BD518KC2.js";var At=Object.defineProperty,Ft=Object.getOwnPropertyDescriptor,H=(t,e,s,i)=>{for(var a=i>1?void 0:i?Ft(e,s):e,d=t.length-1,n;d>=0;d--)(n=t[d])&&(a=(i?n(e,s,a):n(a))||a);return i&&a&&At(e,s,a),a};let x=class extends J{constructor(){super(...arguments),this.bubbleSkin=new Q(this),this.nodes=[],this.selected="",this.total=0,this.closed=new Set}connectedCallback(){super.connectedCallback(),bt(this)}pick(t){this.dispatchEvent(new CustomEvent("place-pick",{detail:{key:t},bubbles:!0,composed:!0}))}toggle(t){const e=new Set(this.closed);e.has(t)?e.delete(t):e.add(t),this.closed=e}branch(t,e){const s=t.node,i=!this.closed.has(s.key),a=t.children.length>0,d=W(s);return r`<div role="treeitem" aria-level=${e+1} aria-expanded=${a?String(i):l} aria-selected=${String(this.selected===s.key)}>
      <div class=${`row l${Math.min(e,2)}`} role="button" tabindex="0" aria-pressed=${String(this.selected===s.key)} data-place=${s.key}
        @click=${()=>this.pick(s.key)} @keydown=${n=>{(n.key==="Enter"||n.key===" ")&&(n.preventDefault(),this.pick(s.key))}}>
        ${a?r`<button type="button" class="tw" aria-expanded=${String(i)} aria-label=${c(i?"collapse":"expand",{name:d})} data-twist=${s.key}
          @click=${n=>{n.stopPropagation(),this.toggle(s.key)}}>${$("chevronDown")}</button>`:r`<span></span>`}
        <span class="nm">${e===0?r`<b>${v(d)}</b>`:v(d)}</span>
        <span class="n">${s.count}</span>
      </div>
      ${a&&i?r`<div role="group">${t.children.map(n=>this.branch(n,e+1))}</div>`:l}
    </div>`}render(){const t=wt(this.nodes);return r`<nav class="tree glass" aria-label=${c("floors")} data-board-tree>
      <div role="tree" aria-label=${c("floors")}>
        <div class="row l0" role="button" tabindex="0" aria-pressed=${String(!this.selected)} data-place=""
          @click=${()=>this.pick("")} @keydown=${e=>{(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),this.pick(""))}}>
          <span></span><span class="nm"><b>${c("allFloors")}</b></span><span class="n">${this.total}</span>
        </div>
        ${t.map(e=>this.branch(e,0))}
      </div>
    </nav>`}};x.styles=[V,...U,j`
    :host { display: block; }
    .tree {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 10px;
      border-radius: var(--sw-r-2xl);
      box-sizing: border-box;
    }
    .row {
      all: unset;
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 24px minmax(0, 1fr) auto;
      align-items: center;
      gap: 6px;
      /* AUDIT30-C-TICKETS (#14): the tree row of every tree in the product - 36 px, the small radius (it was --sw-r-lg, 28 px on the
         glass host: a pill per row), the chosen row in the Blue Wash pair */
      min-block-size: 36px;
      padding-inline: 8px 12px;
      border-radius: var(--sw-r-sm);
      cursor: pointer;
      color: var(--dv-text);
      font-size: var(--sw-fs-base);
    }
    @media (hover: hover) and (pointer: fine) {
      .row:hover { background: var(--dv-hover, color-mix(in srgb, var(--dv-text) 6%, transparent)); }
    }
    .row[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: 700; }
    .row[aria-pressed='true'] .n { color: var(--sw-accent-text); }
    @media (pointer: coarse) {
      .row { min-block-size: 44px; }
    }
    .row:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: 1px; }
    .row.l0 b { font-weight: 700; }
    .row.l1 { padding-inline-start: 28px; color: var(--dv-text-2); }
    .row.l2 { padding-inline-start: 48px; color: var(--dv-text-2); }
    .row .n { font-variant-numeric: tabular-nums; color: var(--dv-accent-text); font-size: var(--sw-fs-sm); font-weight: 600; }
    .row .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tw {
      all: unset;
      display: inline-grid;
      place-items: center;
      inline-size: 24px;
      block-size: 24px;
      border-radius: var(--sw-r-sm);
      color: var(--dv-text-3);
      cursor: pointer;
    }
    .tw:focus-visible { outline: 2px solid var(--dv-focus); }
    .tw .ic { font-size: var(--sw-fs-lg); transition: transform var(--mm-motion, 160ms) ease; }
    .tw[aria-expanded='false'] .ic { transform: rotate(90deg); }
    :host(:dir(ltr)) .tw[aria-expanded='false'] .ic { transform: rotate(-90deg); }
  `];H([B({attribute:!1})],x.prototype,"nodes",2);H([B()],x.prototype,"selected",2);H([B({type:Number})],x.prototype,"total",2);H([S()],x.prototype,"closed",2);x=H([K("ticket-board-tree")],x);const Gt=2,Lt=["closed","cancelled"],N=t=>String(t).padStart(2,"0"),E=t=>`${N(t.getHours())}:${N(t.getMinutes())}`,R=(t,e)=>t.getFullYear()===e.getFullYear()&&t.getMonth()===e.getMonth()&&t.getDate()===e.getDate();function Nt(t,e,s){const i=t.filter(o=>!Lt.includes(o.status)),a=[],d=i.filter(o=>o.eta_at&&o.assignee).map(o=>({x:o,at:new Date(o.eta_at)})).filter(({at:o})=>!Number.isNaN(o.getTime())&&R(o,s)&&o.getTime()>=s.getTime()).sort((o,p)=>o.at.getTime()-p.at.getTime()).slice(0,Gt);for(const{x:o,at:p}of d)a.push({kind:"visit",time:E(p),label:`${f("bdVisit")} · ${o.assignee?.name??""}`,what:o.place_text||o.device_name,tone:"info",id:o.id});const n=i.filter(o=>o.sla_cell&&!o.sla_cell.over).map(o=>({x:o,at:new Date(o.sla_cell.at)})).filter(({at:o})=>!Number.isNaN(o.getTime())&&R(o,s)&&o.getTime()>=s.getTime()).sort((o,p)=>o.at.getTime()-p.at.getTime());if(n.length){const{x:o,at:p}=n[0];a.push({kind:"sla",time:E(p),label:f("bdSla"),what:`#${o.number} ${ft(o.title,28)}`,tone:"warn",id:o.id})}return e.waiting>0&&a.push({kind:"waiting",time:"",label:f(e.waiting===1?"bdWaitingMineOne":"bdWaitingMine",{n:e.waiting}),what:"",tone:"ok",id:""}),a}const I=4;function Et(t){return{on:Math.max(0,Math.min(I,t)),total:I,hot:t>=I}}var Rt=Object.defineProperty,jt=Object.getOwnPropertyDescriptor,C=(t,e,s,i)=>{for(var a=i>1?void 0:i?jt(e,s):e,d=t.length-1,n;d>=0;d--)(n=t[d])&&(a=(i?n(e,s,a):n(a))||a);return i&&a&&Rt(e,s,a),a};let y=class extends tt{constructor(){super(...arguments),this.r=A(new URLSearchParams),this.data=null,this.treeHidden=!1,this.showClosed=!1,this.key="",this.fit=null,this.lists=new kt(this,()=>{this.cardPage=1,this.onPaged()}),this.maxH={row:0,head:0,sub:0,cr:0},this.live=new Ct(()=>{this.now=new Date,this.screen==="ready"&&this.load(!0)}),this.pickMode=t=>{t!=="board"&&(et(t==="calendar"),t!=="calendar"&&st({view:t}),window.location.hash=Ht(zt()))},this.onGone=t=>{if(this.closeDrawer(),t.detail?.deleted){this.say(Pt("deletedOne"));const e=t.detail.id;this.data&&(this.data={...this.data,items:this.data.items.filter(s=>s.id!==e),closed:this.data.closed.filter(s=>s.id!==e)})}this.load(!0)},this.resetFilters=()=>{this.filters={...D},(this.r.dept||this.r.assignee)&&this.go({dept:"",assignee:void 0})}}resetFit(){this.fit=null,this.maxH={row:0,head:0,sub:0,cr:0},this.cardH.clear()}pagedBoard(){return this.paged&&this.lists.paged&&this.screen==="ready"&&this.r.pane!=="handlers"&&!!this.data?.items.length}fitTarget(){return this.pagedBoard()?this.renderRoot.querySelector("[data-board-pages]"):null}measureFit(){const t=this.fitBox;if(!t||!t.isConnected)return;const e=t.querySelector(".cgrid"),s=[...t.querySelectorAll(".cgrid > ticket-card")];if(!e||!s.length)return;const i=h=>Math.max(0,...[...t.querySelectorAll(h)].map(b=>b.offsetHeight)),a=this.maxH;a.row=Math.max(a.row,...s.map(h=>h.offsetHeight));const d=this.noteCardHeights(s);a.head=Math.max(a.head,i(".fsec > .sh")),a.sub=Math.max(a.sub,i(".assignee-block > .sub")),a.cr=Math.max(a.cr,i(".closedrows > .cr"));const n=t.querySelector(".closedrows"),o=n?(parseFloat(getComputedStyle(n).paddingBlockStart)||0)+(parseFloat(getComputedStyle(n).paddingBlockEnd)||0):8,p={room:t.clientHeight,cols:at(e),rowH:a.row,gap:O(e),headH:a.head||40,subH:a.sub||36,secGap:O(t.querySelector(":scope > .groups")),inGap:O(t.querySelector(".fsec")),blkGap:O(t.querySelector(".assignee-block"))||10,crH:a.cr||44,crPad:o},m=this.fit;(!m||d||Object.keys(p).some(h=>m[h]!==p[h]))&&(this.fit=p)}stripTip(t){const e=this.data;if(!e||t==="closed")return"";const s=t==="waiting"?i=>i.group==="waiting":t==="stuck"?i=>!!i.stuck:t==="unassigned"?i=>["new","returned"].includes(i.status):()=>!0;return it(e.items.filter(s),this.now)}willUpdate(t){t.has("route")&&this.route&&(this.r=A(this.route.params),this.r.ticketId&&(this.drawerUsed=!0),this.syncSearch(this.r.q),(this.screen==="ready"||this.screen==="error")&&this.reloadIfNeeded(),this.firstPageOn([this.r.q,this.r.dept,this.r.place,this.r.state,this.r.pane].join("|")));const e=t;(e.has("filters")||e.has("showClosed"))&&(this.cardPage=1)}async loadMeta(){const[t,e]=await Promise.all([St().meta(),P().treeHidden().catch(()=>!1)]);this.meta=t,this.treeHidden=e}queryKey(){return`${this.r.state}|${this.r.dept}|${this.r.place}|${this.r.q.trim()}|${this.r.assignee??""}`}reloadIfNeeded(t=!1){const e=this.queryKey();!t&&e===this.key||(this.key=e,this.load(!1))}async load(t){const e=++this.seq;!t&&!this.data&&(this.screen="loading");try{const s=await P().board({state:this.r.state,department_id:this.r.dept||void 0,place:this.r.place||void 0,q:this.r.q,assignee:this.r.assignee||void 0});if(e!==this.seq)return;this.data=s,this.now=new Date,this.screen="ready"}catch(s){if(e!==this.seq||t)return;this.fail(s)}}assigneeName(){const t=this.r.assignee??"";return t==="none"?c("noAssigneeGroup"):(this.data?.items.find(s=>s.assignee_key===t)??this.data?.closed.find(s=>s.assignee_key===t))?.assignee?.name??this.data?.handling.find(s=>s.key===t)?.name??L("ldTitle")}ui(){return Tt(this.data?{...this.module,ui:{...this.module?.ui??{},...this.data.ui}}:this.module)}go(t,e=!1){k(w({...this.r,...t},{t:this.r.ticketId||void 0}),e)}searchTo(t){this.go({q:t},!0)}openHref(t){return w(this.r,{t})}plainHref(){return w(this.r)}async setTreeHidden(t){this.treeHidden=t;try{await P().setTreeHidden(t)}catch{}}chips(){const t=this.data,e=[];if(this.r.dept){const s=t?.departments.find(i=>i.id===this.r.dept);e.push({key:"department",label:s?s.name:f("tbDept"),remove:()=>this.go({dept:""})})}return this.r.assignee&&e.push({key:"assignee",label:this.assigneeName(),remove:()=>this.go({assignee:void 0}),attrs:{"data-assignee-filter":this.r.assignee,"aria-label":L("clearHandler",{name:this.assigneeName()})}}),t&&e.push(...rt([...t.items,...t.closed],this.filters,s=>this.filters=s)),e}panelBody(t,e=l){const s=this.data,i=s?.departments??[];return r`
      ${e===l?l:M(c("stateStrip"),e,"state")}
      ${i.length>1?M(f("tbDept"),r`<div class="fchips" role="group" aria-label=${u("departmentsGroup")} data-dept-chips>
        <button type="button" class="rc" aria-pressed=${String(!this.r.dept)} data-dept="" @click=${()=>this.go({dept:""})}>${u("allDepartments")}<small>${i.reduce((a,d)=>a+d.count,0)}</small></button>
        ${i.map(a=>r`<button type="button" class="rc" aria-pressed=${String(this.r.dept===a.id)} data-dept=${a.id} @click=${()=>this.go({dept:a.id})}>${v(a.name)}<small>${a.count}</small></button>`)}
      </div>`,"department"):l}
      ${t.treeInFilter&&s?M(f("tbPlace"),this.tree(s),"place"):l}
      ${s?ot([...s.items,...s.closed],this.filters,a=>this.filters=a):l}`}tree(t){const e=t.tree.reduce((s,i)=>s+(i.parent?0:i.count),0);return r`<ticket-board-tree .nodes=${t.tree} .selected=${this.r.place} .total=${e} @place-pick=${s=>this.go({place:s.detail.key})}></ticket-board-tree>`}header(){const t=this.data,e=this.ui(),s=F(e.board_floors,this.treeHidden,this.phone),i=this.screen==="ready"||this.screen==="loading",a=!!this.meta?.can.create,d=t&&s.chips?$t(t.tree):[],n=this.r.pane==="handlers",o=this.chips(),p=this.meta?.can.manage?r`<sw-segmented radio size="sm" label=${u("dmPaneGroup")} data-board-pane value=${n?"handlers":"cards"}
          @change=${g=>this.go({pane:g.detail.value})}
          .options=${[{value:"cards",label:u("area"),attrs:{"data-pane":"cards"}},{value:"handlers",label:u("hdTitle"),attrs:{"data-pane":"handlers"}}]}></sw-segmented>`:l,m=r`<div class="pact" slot="actions">
      ${this.phone?l:p}
      ${i&&!n?r`${nt("board",!0,this.pickMode)}
        ${a?r`<button type="button" class="btn primary newbtn" data-new aria-label=${u("newTitle")} @click=${()=>k(w(this.r,{create:!0}),!1)}>${$("plus")}<span class="lbl">${u("newShort")}</span></button>`:l}`:l}
    </div>`,h=t?r`<sw-segmented class="stf" radio size="sm" label=${c("stateStrip")} data-state-strip value=${this.r.state} @change=${g=>this.go({state:g.detail.value})}
          .options=${vt(e.closed_strip,t.counts).map(g=>({value:g.id,label:g.label,count:String(g.count),title:this.stripTip(g.id),attrs:{"data-state":g.id}}))}></sw-segmented>`:l,b=this.filterOpen?Mt(this.panelBody(s,this.phone?h:l),o.length,this.resetFilters,()=>this.filterOpen=!1):l,_=d.length>0&&!n;return r`${m}<header class="dh" data-board-header>
      ${_||this.phone&&p!==l?r`<div class="dh-row">
        ${this.phone?p:l}
        ${_?r`<div class="rooms" role="group" aria-label=${c("floors")} data-floor-chips>
          <button type="button" class="rc" aria-pressed=${String(!this.r.place)} data-place="" @click=${()=>this.go({place:""})}>${c("allFloors")}</button>
          ${d.map(g=>r`<button type="button" class="rc" aria-pressed=${String(this.r.place===g.key)} data-place=${g.key} @click=${()=>this.go({place:g.key})}>${v(W(g))}<small>${g.count}</small></button>`)}
        </div>`:l}
      </div>`:l}
      ${i&&!n?r`<div class="dh-det tb" role="group" aria-label=${f("lfGroup")} data-toolbar>
        ${this.phone?l:h}
        <label class="search">${$("search")}<span class="vh">${u("searchShort")}</span><input type="search" data-search maxlength="80" placeholder=${this.phone?u("searchShort"):u("search")} .value=${this.q} @input=${g=>this.onSearch(g.target.value)} /></label>
        <span class="fanchor">
          ${It(this.filterOpen,o.length,()=>this.filterOpen=!this.filterOpen,s.treeInFilter?"board":"")}
          ${this.phone?l:b}
        </span>
        ${Bt(o,this.resetFilters)}
        ${s.toggle&&this.treeHidden?r`<button type="button" class="btn sm treeshow" aria-pressed="false" data-tree-toggle @click=${()=>void this.setTreeHidden(!1)}>${$("tree")}${c("treeShow")}</button>`:l}
        ${this.pagedBoard()?this.pagerRow():l}
        ${this.phone?b:l}
      </div>`:l}
    </header>`}card(t){const e=this.detailMode()!=="drawer";return r`<ticket-card .item=${t} .board=${!0} .role=${lt(t,this.meta)} .now=${this.now} .href=${this.hrefOf(t.id)} .timelineHref=${this.hrefOf(t.id,!0)} .fullScreen=${e} ?data-picked=${this.r.ticketId===t.id} @card-action=${this.onCardAction}></ticket-card>`}grid(t,e){return r`<div class="cgrid" data-cards=${e}>${Z(t,s=>s.id,s=>this.card(s))}</div>`}section(t,e,s,i,a){return r`<section class="fsec" data-section=${t}>
      <div class="sh"><h2>${e}</h2><span class="cnt" data-section-count>${i}</span><small>${s}</small></div>
      ${a}
    </section>`}handling(t,e=!1){const i=this.data.handling.filter(a=>t.some(d=>a.ids.includes(d.id)));return i.length<=1&&!e?this.grid(t,"handling"):r`${i.map(a=>{const d=t.filter(p=>a.ids.includes(p.id)),n=Et(d.length),o=dt(d[0])[0];return r`<div class="assignee-block" data-assignee=${a.key}>
        <div class="hgroup sub">${o&&a.name?r`<span class=${`av ${o.kind}`} aria-hidden="true">${o.ini}</span>`:l}<b>${a.name?v(a.name):c("noAssigneeGroup")}</b><span>${f("bdHandlingBy",{n:a.count,age:yt(a.oldest_at,this.now)})}</span>
          <span class="load" role="img" aria-label=${f("bdLoadLabel",{n:d.length})} data-load=${n.on}>${Array.from({length:n.total},(p,m)=>r`<i class=${m<n.on?n.hot&&m===n.total-1?"hot":"on":""}></i>`)}</span></div>
        ${this.grid(d,"handling")}
      </div>`})}`}today(t){const e=Nt(t.items,t.counts,this.now);return e.length?r`<div class="today glass" role="list" aria-label=${f("bdTodayGroup")} data-board-today><b>${f("bdToday")}</b>
      ${e.map(s=>s.id?r`<button type="button" class=${`up ${s.tone}`} role="listitem" data-today=${s.kind} @click=${()=>k(this.hrefOf(s.id),!1)}><i></i><time>${s.time}</time><span>${v(s.label)}</span>${s.what?r`<span class="what">${v(s.what)}</span>`:l}</button>`:r`<span class=${`up ${s.tone}`} role="listitem" data-today=${s.kind}><i></i><span>${s.label}</span></span>`)}
    </div>`:l}closedRows(t){return r`<div class="closedrows glass" data-cards="closed">${t.map(e=>r`<a class="cr" href=${this.hrefOf(e.id)} data-closed-row=${e.id} aria-label=${f("bdOpenRow",{n:e.number})}>
      <span class="num">#${e.number}</span><b>${e.title}</b><span class="hide-p">${e.assignee?.name?v(e.assignee.name):""}</span><span>${_t(e.closed_at??e.last_activity_at,this.now)}</span></a>`)}</div>`}cards(){const t=this.data,e=this.ui(),s=q(t.items,this.filters),i=q(t.closed,this.filters);if(!t.items.length)return this.r.q.trim()||this.r.dept||this.r.place||this.r.state!=="all"?this.stateBox("search",this.r.state!=="all"&&!this.r.q.trim()?c("emptyState"):u("emptyFiltered"),"no-match",r`<button type="button" class="btn sm" data-clear-filters @click=${()=>k(w({}),!1)}>${u("clearFilters")}</button>`):this.stateBox("ticket",c("emptyBoard"),"empty");if(!s.length&&!i.length)return this.stateBox("search",f("lfNoMatch"),"no-match-filters",r`<button type="button" class="btn sm" data-clear-card-filters @click=${()=>this.filters={...D}}>${$("x")}${f("lfClear")}</button>`);if(this.pagedBoard()&&this.fit)return this.pagedCards(s,i);if(!G(e.grouping,this.r.state))return this.grid(s,"flat");const a=z(s);return r`<div class="groups">
      ${a.waiting.length?this.section("waiting",c("grpWaiting"),c("grpWaitingSub"),a.waiting.length,this.grid(a.waiting,"waiting")):l}
      ${a.stuck.length?this.section("stuck",c("grpStuck"),c("grpStuckSub"),a.stuck.length,this.grid(a.stuck,"stuck")):l}
      ${a.handling.length?this.section("handling",c("grpHandling"),c("grpHandlingSub"),a.handling.length,this.handling(a.handling)):l}
      ${this.r.state==="all"&&e.closed_strip!=="hidden"&&i.length?r`<section class="fsec" data-section="closed">
        <div class="sh"><h2>${c("grpClosed")}</h2><span class="cnt">${i.length}</span>
          <button type="button" class="btn sm" aria-expanded=${String(this.showClosed)} data-closed-toggle @click=${()=>this.showClosed=!this.showClosed}>${this.showClosed?c("hideClosed"):c("showClosed")}</button></div>
        ${this.showClosed?this.closedRows(i):l}
      </section>`:l}
    </div>`}packSections(t,e){const s=this.data,i=this.ui(),a=this.fit,d=(p,m,h=!1)=>({key:p,sub:h,items:m,cols:a.cols,rowH:a.rowH,gap:a.gap,heightOf:b=>this.cardH.get(b.id)});if(!G(i.grouping,this.r.state))return[{id:"flat",head:!1,groups:[d("flat",t)]}];const n=z(t),o=[];if(n.waiting.length&&o.push({id:"waiting",head:!0,groups:[d("waiting",n.waiting)]}),n.stuck.length&&o.push({id:"stuck",head:!0,groups:[d("stuck",n.stuck)]}),n.handling.length){const p=s.handling.filter(m=>n.handling.some(h=>m.ids.includes(h.id)));o.push({id:"handling",head:!0,groups:p.length<=1?[d("handling",n.handling)]:p.map(m=>d(`h:${m.key}`,n.handling.filter(h=>m.ids.includes(h.id)),!0))})}return this.r.state==="all"&&i.closed_strip!=="hidden"&&e.length&&o.push({id:"closed",head:!0,groups:this.showClosed?[{key:"closed",sub:!1,items:e,cols:1,rowH:a.crH,gap:0,pad:a.crPad}]:[]}),o}pagedCards(t,e){const s=this.fit,i=this.packSections(t,e),a=ct(i,{room:s.room,headH:s.headH,subH:s.subH,secGap:s.secGap,inGap:s.inGap,blkGap:s.blkGap});this.pageCount=Math.max(1,a.length);const d=this.pageAt(),n=a[d-1]??[],o=z(t),p=h=>h==="waiting"?o.waiting.length:h==="stuck"?o.stuck.length:h==="handling"?o.handling.length:e.length;return n.length===1&&n[0].id==="flat"?this.grid(n[0].groups[0]?.items??[],"flat"):r`<div class="groups">${n.map(h=>{const b=h.groups.flatMap(T=>T.items);if(h.id==="closed")return r`<section class="fsec" data-section="closed">
          <div class="sh"><h2>${c("grpClosed")}</h2><span class="cnt">${e.length}</span>
            <button type="button" class="btn sm" aria-expanded=${String(this.showClosed)} data-closed-toggle @click=${()=>this.showClosed=!this.showClosed}>${this.showClosed?c("hideClosed"):c("showClosed")}</button></div>
          ${this.showClosed&&b.length?this.closedRows(b):l}
        </section>`;const _=i.find(T=>T.id===h.id)?.groups.some(T=>T.sub)??!1,g=h.id==="handling"?this.handling(b,_):this.grid(b,h.id),Y=h.id==="waiting"?c("grpWaiting"):h.id==="stuck"?c("grpStuck"):c("grpHandling"),X=h.id==="waiting"?c("grpWaitingSub"):h.id==="stuck"?c("grpStuckSub"):c("grpHandlingSub");return this.section(h.id,Y,X,p(h.id),g)})}</div>`}pagerRow(){if(this.pageCount<=1)return l;const t=this.pageAt();return r`<sw-pager class="bpager" data-board-pager .page=${t} .pages=${this.pageCount} @page-change=${e=>this.cardPage=e.detail.page}></sw-pager>`}body(){switch(this.screen){case"loading":{const a=r`<ticket-card skeleton .board=${!0}></ticket-card>`;return r`<div data-tickets-state="loading" aria-busy="true"><div class="cgrid">${Array.from({length:this.phone?3:6},()=>a)}</div></div>`}case"off":return this.stateBox("ticket",u("moduleOff"),"off");case"forbidden":return this.stateBox("lock",c("notManager"),"forbidden");case"error":return this.stateBox("warning",u("loadFailed"),"error",r`${this.failed?r`<span class="vh" data-error-detail>${this.failed}</span>`:l}<button type="button" class="btn sm" data-retry @click=${()=>{this.screen="loading",this.data=null,this.boot()}}>${$("refresh")}${u("retry")}</button>`)}if(this.r.pane==="handlers")return r`<tickets-handlers embedded data-board-handlers></tickets-handlers>`;const t=this.data,e=this.ui(),s=F(e.board_floors,this.treeHidden,this.phone),i=t.counts.stuck>0&&this.r.state!=="stuck"?r`<div class="banner warn" role="status" data-stuck-banner>${$("warning")}<div><b>${c("banner",{n:t.counts.stuck})}</b></div><button type="button" class="btn sm" data-stuck-go @click=${()=>this.go({state:"stuck"})}>${c("bannerGo")}</button></div>`:l;return r`
      ${this.today(t)}
      <div class=${`layout${s.tree?" with-tree":""}`}>
        ${s.tree?r`<aside class="side" aria-label=${f("tbTree")}>
          ${s.toggle?r`<div class="sidehead"><b>${c("floors")}</b><button type="button" class="btn sm" aria-pressed="true" data-tree-toggle @click=${()=>void this.setTreeHidden(!0)}>${$("tree")}${c("treeHide")}</button></div>`:l}
          ${this.tree(t)}
        </aside>`:l}
        <div class="groups" data-board-main>
          ${i}
          ${this.pagedBoard()?r`<div class="pgbox" data-board-pages data-page=${this.pageAt()} data-pages=${this.pageCount}>${this.cards()}</div>`:this.cards()}
          ${t.truncated?r`<div class="note" data-truncated>${c("truncated")}</div>`:l}
        </div>
      </div>`}render(){const t=this.module?.ui,e=!!this.r.ticketId&&this.screen==="ready";this.pageCount=1;const s=this.body();return r`<sw-page class="page" wide data-screen="tickets-board" heading=${u("area")} data-tickets-title=${u("area")}>
      ${this.header()}
      <div class=${`scr${this.pagedBoard()?" paged":""}`} data-board-scroll>${s}</div>
    </sw-page>
    ${this.drawerUsed&&this.module?.enabled?r`<ticket-detail mode="drawer" .open=${e} .ticketId=${this.r.ticketId} .detailMode=${t?.detail??"drawer_fullscreen"} .scope=${"department"} .focusTimeline=${this.route?.params.get("view")==="timeline"} .initialTab=${this.route?.params.get("tab")??""}
      .defaultTab=${t?.detail_tab??""} .sizeSetting=${t?.drawer_size??""} .sheetSetting=${t?.phone_sheet??""} .cameraViewfinder=${t?.camera_viewfinder===!0} .assignContact=${ut(this.route?.params.get("assign"))}
      @assign-consumed=${()=>k(w(this.r,{t:this.r.ticketId}),!0)}
      @drawer-close=${this.closeDrawer} @ticket-changed=${()=>void this.load(!0)} @ticket-gone=${this.onGone}></ticket-detail>`:l}
    ${this.module?.enabled&&this.meta?.can.create?r`<ticket-create .open=${this.r.creating&&this.screen==="ready"} .meta=${this.meta} .mode=${t?.new_ticket??"sheet"} .scope=${"department"} .detailMode=${t?.detail??"drawer_fullscreen"}
      @close=${()=>k(w(this.r),!1)} @created=${i=>{const a=i.detail;this.say(a.failedPhotos?u("photosFailed",{n:a.failedPhotos}):u(a.result==="absorbed"?"absorbed":"created",{n:a.number}),a.failedPhotos?"bad":"ok");const d=this.detailMode()==="fullscreen"?Ot(a.id):w(this.r,{t:a.id});k(a.assignContact&&a.result==="created"?mt(d,a.assignContact):d,!0),this.load(!1)}}></ticket-create>`:l}
    ${this.toastView()}`}};y.styles=[V,...U,xt,ht,pt,Dt,gt,j`
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: var(--dv-gap-lg, 16px);
      align-items: start;
    }
    .layout.with-tree {
      grid-template-columns: 280px minmax(0, 1fr);
    }
    .side {
      position: sticky;
      inset-block-start: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    /* TICKETS-POLISH-2331 (audit §7.5.9): the tree's own head carries its hide control (it was a third button on the title row) */
    .sidehead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding-inline: 6px 2px;
      min-block-size: 32px;
    }
    .sidehead b {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      color: var(--dv-text-2);
    }
    .sidehead .btn {
      box-shadow: none;
    }
    .treeshow {
      flex: none;
      margin-inline-start: auto;
    }
    .cnt {
      display: inline-grid;
      place-items: center;
      min-inline-size: 22px;
      block-size: 22px;
      padding-inline: 6px;
      box-sizing: border-box;
      border-radius: var(--sw-r-pill);
      background: var(--dv-warning-soft);
      color: var(--au-warn-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
    }
    .rc small {
      font-variant-numeric: tabular-nums;
      margin-inline-start: 6px;
    }
    /* a floor's count is a small badge, never read as part of the floor's own number ("קומה 1" + 2) */
    .rc small {
      display: inline-grid;
      place-items: center;
      min-inline-size: 18px;
      block-size: 18px;
      padding-inline: 5px;
      box-sizing: border-box;
      margin-inline-start: 8px;
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--dv-text) 8%, transparent);
      color: var(--dv-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
    }
    .rc[aria-pressed='true'] small {
      background: color-mix(in srgb, currentColor 18%, transparent);
      color: inherit;
    }
    .sub {
      display: flex;
      align-items: baseline;
      gap: 8px;
      padding-inline: 4px;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
    }
    .sub b {
      color: var(--dv-text);
      font-size: var(--sw-fs-md);
    }
    .assignee-block {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
      text-align: center;
    }
    /* NOSCROLL-297 + TICKETS-POLISH-2331 (owner rule: a control screen fits the viewport): from a tablet up, below the header the board (the
       today row, the tree, the groups of cards) scrolls in its own region - the page itself never scrolls and the controls stay in place;
       the tree stays beside the cards (sticky inside the region). On a phone the region is transparent and the page scrolls. */
    /* AUDIT30-C-TICKETS (#6): the page is sw-page (its own header row: the title and the actions slot). The frame's own gap and
       padding give way to the glass page's (.page, styles/media-page.ts); the toolbar header under it no longer sticks or compacts - the
       title it compacted moved into the frame (on a phone the page scrolls, the toolbar with it). */
    .dh:empty {
      display: none;
    }
    /* AUDIT30-C-TICKETS (#17): a group's heading is a section title (--sw-fs-xl), a clear step below the page title - it was
       --sw-fs-3xl / 800 (26 px) under a 30 px title */
    .fsec > .sh h2 {
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.01em;
    }
    /* NOSCROLL-1366-2437 (owner rule: a control screen never scrolls; audit round 30 #5): on a desktop the board is paged - the "today"
       row and the banner stay, the groups take the room left (.pgbox: its height set by the layout, never by the cards) and show what fits;
       the tree scrolls inside its own column; the pager is at the end of the toolbar row. The region keeps overflow: auto only as the
       fallback of a window shorter than one group header and one row of cards. */
    .bpager {
      flex: none;
      margin-inline-start: auto;
    }
    @media (min-width: 1024px) {
      .scr.paged {
        padding-block-end: 20px;
      }
      .scr.paged > .layout {
        flex: 1 1 0;
        min-block-size: 0;
        grid-template-rows: minmax(0, 1fr);
        align-items: stretch;
      }
      .scr.paged .side {
        position: static;
        min-block-size: 0;
        max-block-size: 100%;
        overflow-y: auto;
        scrollbar-width: thin;
      }
      .scr.paged [data-board-main] {
        min-block-size: 0;
        gap: 14px;
      }
      .scr.paged .pgbox {
        flex: 1 1 0;
        min-block-size: 0;
      }
      .scr.paged .pgbox > .groups {
        gap: 18px;
      }
      .scr.paged .pgbox .cgrid {
        align-content: start;
      }
    }
    @media (min-width: 768px) and (max-width: 1023px) {
      .layout.with-tree {
        grid-template-columns: 240px minmax(0, 1fr);
      }
      /* a portrait tablet: "סינון" and "+ חדשה" are icon buttons (their names stay in aria-label), and the toolbar may take a second line
         rather than run past the screen's edge (the layout guard found both labels cut by the board at 768) */
      .tb .filterbtn .lbl,
      .pact .newbtn .lbl {
        display: none;
      }
      .pact .newbtn {
        min-inline-size: 44px;
        justify-content: center;
      }
      .dh-det.tb {
        flex-wrap: wrap;
      }
    }
    @media (max-width: 767px) {
      .dh-row {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 10px;
      }
      .dh-row > [data-board-pane] {
        align-self: flex-start;
      }
      /* the state strip (in the "סינון" sheet on a phone): three a row (nothing hidden behind a scroll, every count readable).
         CR-CMP2-SEGMENTED-C-2450: sw-segmented - its wrapping track takes three keys a line through the key flex knob */
      .fpop sw-segmented.stf {
        display: flex;
        inline-size: 100%;
        --sw-seg-radius: var(--sw-r-xl);
        --sw-seg-h: 44px;
        --sw-seg-key-pad: 6px;
        --sw-seg-key-flex: 0 0 calc((100% - 2 * var(--sw-seg-gap, 2px)) / 3);
      }
      /* a key keeps its count inside it (the guard: a "3" escaped its key by 3-12 px at 320-390); the label truncates first */
      .fpop sw-segmented.stf::part(label) {
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  `,qt];C([S()],y.prototype,"r",2);C([S()],y.prototype,"data",2);C([S()],y.prototype,"treeHidden",2);C([S()],y.prototype,"showClosed",2);C([S()],y.prototype,"fit",2);y=C([K("tickets-board")],y);export{y as TicketsBoard};
