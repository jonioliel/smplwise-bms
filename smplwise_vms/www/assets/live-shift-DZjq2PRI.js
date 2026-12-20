import{n as k,E as O,o as d,a as C,nv as G,c as A,z as y,A as l,bc as $,fN as f,b as r,q as I,g as X,nw as Y,b0 as K,nx as J,ny as M,nz as Q,nA as D}from"./index-CQh2j6WJ.js";import{l as L}from"./live-Bku8htxj.js";import"./sw-pager-CgfQpIAH.js";import{d as tt,c as N,I as F,s as e,p as S,o as et,a as st,b as E,e as at,f as it,N as P,g as rt,h as nt,i as j,m as ot,F as b,j as lt,k as dt,l as H,w as ht,n as ct,M as pt,q as wt,r as mt,t as ut,u as vt,v as gt}from"./shift-handover-DFl4IMLQ.js";import{T as ft}from"./toast-controller-BPX0Tkjm.js";import"./sw-logo-art-PLtEZJxU.js";var bt=Object.defineProperty,yt=Object.getOwnPropertyDescriptor,m=(t,s,a,n)=>{for(var i=n>1?void 0:n?yt(s,a):s,h=t.length-1,c;h>=0;h--)(c=t[h])&&(i=(n?c(s,a,i):c(i))||i);return n&&i&&bt(s,a,i),i};let p=class extends C{constructor(){super(...arguments),this.open=!1,this.current=null,this.start=12,this.notes="",this.carried=[],this.done=new Set,this.added=[],this.newItem="",this.rowPage=1,this.error="",this.sending=!1,this.drawnFrom=void 0}willUpdate(t){if((t.has("current")||t.has("open"))&&this.open&&this.current&&this.current.draft.previous_id!==this.drawnFrom){const s=this.drawnFrom===void 0;this.drawnFrom=this.current.draft.previous_id,this.carried=[...this.current.draft.items],this.done=new Set([...this.done].filter(a=>this.carried.includes(a))),this.start=tt(this.current),s&&(this.error="")}t.has("open")&&!this.open&&(this.drawnFrom=void 0,this.notes="",this.added=[],this.done=new Set,this.newItem="",this.error="",this.rowPage=1)}toggleDone(t,s){const a=new Set(this.done);s?a.add(t):a.delete(t),this.done=a}addItem(){const t=N(this.newItem);if(t){if(t.length>F){this.error=e("esItemLong");return}!this.added.includes(t)&&!this.carried.includes(t)&&(this.added=[...this.added,t],this.rowPage=S(this.carried.length+this.added.length,b)),this.newItem="",this.error=""}}removeAdded(t){this.added=this.added.filter(s=>s!==t),this.rowPage=Math.min(this.rowPage,S(this.carried.length+this.added.length,b))}items(){return et([...this.carried,...this.added],[...this.done])}async send(t){t?.preventDefault();const s=this.current;if(!s||this.sending)return;const a=this.items(),n=st(this.notes,a);if(n){this.error=n==="notes"?e("esTooLong"):n==="items"?e("esTooMany",{n:E}):e("esItemLong");return}this.sending=!0,this.error="";try{const i=await G({start:at(this.start),notes:this.notes,items:a,closed:[...this.done],previous_id:s.draft.previous_id});this.dispatchEvent(new CustomEvent("sent",{detail:i,bubbles:!0,composed:!0}))}catch(i){i instanceof A&&i.body.code==="shift_handover_moved"?(this.error=e("esMoved"),this.dispatchEvent(new CustomEvent("moved",{bubbles:!0,composed:!0}))):this.error=y(i)||e("esError")}finally{this.sending=!1}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const t=this.current;if(!this.open||!t)return l;const s=$(["en"]),a=Date.now(),n=it(this.start,t,a),i=this.items(),h=this.notes.length>P,c=i.length>E,z=[...this.carried.map(o=>({t:o,carried:!0})),...this.added.map(o=>({t:o,carried:!1}))],_=S(z.length,b),x=Math.min(this.rowPage,_),T=z.slice((x-1)*b,x*b),U=rt(this.start,t);return r`<sw-sheet open solid heading=${e("endShift")} @close=${()=>this.close()} data-shift-end-sheet>
      <form @submit=${o=>void this.send(o)} novalidate>
        <div class="start">
          <span class="lbl">${e("esStart")}</span>
          <sw-segmented size="sm" label=${e("esStart")} value=${String(this.start)} data-shift-start
            .options=${nt(t).map(o=>({value:String(o),label:o==="since_last"?e("esSinceLast"):e("esHours",{n:o}),attrs:{"data-start":String(o)}}))}
            @change=${o=>{this.start=o.detail.value==="since_last"?"since_last":Number(o.detail.value)}}></sw-segmented>
          <p class="when" data-shift-when>${U?e("esClamped"):e("esUntilNow",{start:f(n,{timeZone:t.zone,lang:s}),dur:j(ot(n,a))})}</p>
        </div>
        <label class="notes">
          <span class="nh"><span class="lbl">${e("esNotes")}</span>${this.notes.length>P*.9?r`<span class="count" ?data-over=${h}>${this.notes.length}/${P}</span>`:l}</span>
          <textarea dir="auto" .value=${L(this.notes)} placeholder=${e("esNotesPh")} aria-invalid=${h?"true":"false"} data-shift-notes
            @input=${o=>{this.notes=o.target.value}}></textarea>
        </label>
        <div class="items" role="group" aria-labelledby="es-items-h" data-shift-items data-rows=${z.length} data-row-page=${x}>
          <div class="ih">
            <span class="lbl" id="es-items-h">${e("itemsTitle")}</span>
            ${_>1?r`<sw-pager .page=${x} .pages=${_} data-shift-rows-pager @page-change=${o=>{this.rowPage=o.detail.page}}></sw-pager>`:l}
          </div>
          ${T.length?r`<ul data-shift-rows>${T.map(o=>o.carried?r`<li data-carried ?data-done=${this.done.has(o.t)} title=${o.t}>
                  <sw-checkbox .checked=${this.done.has(o.t)} label=${o.t} data-item=${o.t}
                    @change=${V=>this.toggleDone(o.t,V.detail.checked)}></sw-checkbox>
                  ${this.done.has(o.t)?r`<span class="tag">${e("esDone")}</span>`:l}</li>`:r`<li data-added title=${o.t}><span class="t" dir="auto">${o.t}</span>
                  <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${e("esRemove",{t:o.t})} data-remove=${o.t}
                    @click=${()=>this.removeAdded(o.t)}></sw-button></li>`)}</ul>`:l}
          <div class="add">
            <input class="new" dir="auto" type="text" maxlength=${F} .value=${L(this.newItem)} placeholder=${e("esNew")} aria-label=${e("esNew")} data-shift-new-item
              @input=${o=>{this.newItem=o.target.value}}
              @keydown=${o=>{o.key==="Enter"&&(o.preventDefault(),this.addItem())}} />
            <sw-button icon="plus" ?disabled=${!N(this.newItem)||c} data-shift-add @click=${()=>this.addItem()}>${e("esAdd")}</sw-button>
          </div>
        </div>
      </form>
      <div class="foot" slot="footer">
        <span class="msg" role="alert">${this.error||(c?e("esTooMany",{n:E}):"")}</span>
        <sw-button data-shift-cancel @click=${()=>this.close()}>${e("esCancel")}</sw-button>
        <sw-button variant="primary" data-shift-submit ?disabled=${this.sending||h||c} @click=${()=>void this.send()}>${e("esSubmit")}</sw-button>
      </div>
    </sw-sheet>`}};p.styles=k`
    :host { display: contents; }
    form { display: grid; gap: var(--sw-s-4); }
    .start { display: grid; gap: var(--sw-s-2); }
    .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .when { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    label.notes { display: grid; gap: var(--sw-s-2); }
    /* the counter sits on the label's row (it appears only near the limit), never a line of its own */
    .nh { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .nh .lbl { flex: 1; min-inline-size: 0; }
    textarea, input.new {
      font: inherit; font-size: var(--sw-fs-base); color: var(--sw-text); background: var(--sw-surface); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-md); padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; inline-size: 100%;
    }
    /* a fixed height (review M3): the sheet never grows with the notes */
    textarea { block-size: 7.5rem; resize: none; line-height: 1.5; }
    textarea:focus-visible, input.new:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    textarea[aria-invalid='true'] { border-color: var(--sw-danger); }
    .count { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .count[data-over] { color: var(--sw-danger-text); }
    .items { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .ih { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .ih .lbl { flex: 1; min-inline-size: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    li { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-s-10); padding: var(--sw-s-1) var(--sw-s-3); box-sizing: border-box; border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    /* a row is at most two lines: the page holds FORM_ROWS rows whatever their length (the whole text is the row's title) */
    li .t, li sw-checkbox::part(label) { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
    li .t { flex: 1; min-inline-size: 0; color: var(--sw-text); }
    li[data-done] .t { color: var(--sw-text-3); text-decoration: line-through; }
    li sw-checkbox { flex: 1; min-inline-size: 0; }
    li .tag { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); white-space: nowrap; }
    .add { display: flex; gap: var(--sw-s-2); align-items: center; }
    .add input { flex: 1; min-inline-size: 0; min-block-size: var(--sw-s-10); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .msg { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    /* density step (gate 2640r1): a short window takes the compact layout - a phone's bottom sheet (88 %) and the centred sheet of a
       1024 x 768 tablet or a 1366 x 768 laptop (86vh = 660 px) hold the worst case (2,000 characters, a page of five two-line rows,
       the start choice) without scrolling; a tall window keeps the roomy one */
    @media (max-width: 47.9375em), (max-height: 60em) {
      form { gap: var(--sw-s-2); }
      .start > .lbl { display: none; }
      textarea { block-size: 5rem; }
      label.notes, .items { gap: var(--sw-s-1); }
      li { padding-block: calc(var(--sw-s-1) / 2); }
    }
  `;m([O({type:Boolean,reflect:!0})],p.prototype,"open",2);m([O({attribute:!1})],p.prototype,"current",2);m([d()],p.prototype,"start",2);m([d()],p.prototype,"notes",2);m([d()],p.prototype,"carried",2);m([d()],p.prototype,"done",2);m([d()],p.prototype,"added",2);m([d()],p.prototype,"newItem",2);m([d()],p.prototype,"rowPage",2);m([d()],p.prototype,"error",2);m([d()],p.prototype,"sending",2);p=m([I("shift-end-sheet")],p);const B=k`
  .hv { display: grid; gap: var(--sw-s-3); min-inline-size: 0; align-content: start; }
  .hv-meta { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .hv-who { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-when { color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
  .hv-state {
    display: inline-flex; align-items: center; gap: var(--sw-s-1); border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2);
    font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; margin-inline-start: auto;
  }
  .hv-state[data-state='waiting'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .hv-state[data-state='read'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .hv-notes { margin: 0; white-space: pre-line; overflow-wrap: anywhere; color: var(--sw-text); line-height: 1.5; }
  .hv-notes[data-empty] { color: var(--sw-text-3); }
  .hv[data-clamp] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-lines, 6); line-clamp: var(--hv-lines, 6); overflow: hidden; }
  .hv-h { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
  .hv-items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
  .hv-items li { display: flex; gap: var(--sw-s-2); align-items: baseline; min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-items li::before { content: ''; flex: none; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: 50%; background: var(--sw-warning); transform: translateY(-0.1em); }
  .hv[data-clamp] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; line-clamp: 1; overflow: hidden; }
  .hv-more, .hv-closed, .hv-reads { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .hv-reads .who { color: var(--sw-text); }
  .hv[data-clamp] .hv-reads { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  /* a page of the history's detail: the text was cut to fit (textPages / itemPages); the clamp is only the safety net */
  .hv[data-page] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
  .hv[data-page] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
`;function $t(t,s,a,n){return Math.abs(Date.parse(t)-Date.parse(s))<20*36e5?X(t,{timeZone:a}):f(t,{timeZone:a,lang:n})}function W(t,s){const a=$(["en"]);return r`<p class="hv-reads" data-reads>${e("readsLabel")}: ${t.reads.map((n,i)=>r`${i?" · ":""}<span class="who" dir=${n.me?l:"auto"} data-reader>${n.me?e("meInList"):n.name}</span>
    <bdi>${$t(n.at,t.created_at,s,a)}</bdi>`)}</p>`}function Z(t,s){const a=$(["en"]);return r`<div class="hv-meta">
    <span class="hv-who" dir=${t.author.me?l:"auto"} data-author>${t.author.me?e("me"):t.author.name}</span>
    <span class="hv-when" data-created><bdi>${f(t.created_at,{timeZone:s,lang:a})}</bdi></span>
    <span class="hv-state" data-state=${t.state}>${t.state==="read"?e("stRead"):e("stWaiting")}</span>
  </div>`}function R(t){return t.closed.length?r`<p class="hv-closed" data-closed>${t.closed.length===1?e("closedOne"):e("closedN",{n:t.closed.length})}</p>`:l}function xt(t,s,a,n){return r`<div class="hv" data-page data-handover=${t.id}>
    ${Z(t,s)}
    ${a.notes!==null?r`${a.notesCont?r`<h4 class="hv-h" data-cont>${e("notesCont")}</h4>`:l}
          <p class="hv-notes" ?data-empty=${!a.notes} dir=${a.notes?"auto":l} data-notes>${a.notes||e("noNotes")}</p>`:l}
    ${a.items?r`<h4 class="hv-h">${e("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${a.items.map(i=>r`<li><span dir="auto">${i}</span></li>`)}</ul>`:l}
    ${n?R(t):l}
    ${n&&t.reads.length?W(t,s):l}
  </div>`}function kt(t,s,a={}){const n=t.items.slice(0,a.maxItems??4);return r`<div class="hv" data-clamp data-handover=${t.id}>
    ${Z(t,s)}
    <p class="hv-notes" ?data-empty=${!t.notes} dir=${t.notes?"auto":l} data-notes>${t.notes||e("noNotes")}</p>
    ${t.items.length?r`<h4 class="hv-h">${e("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${n.map(i=>r`<li><span dir="auto">${i}</span></li>`)}</ul>
          ${t.items.length>n.length?r`<p class="hv-more" data-more>${e("moreItems",{n:t.items.length-n.length})}</p>`:l}`:l}
    ${R(t)}
    ${t.reads.length?W(t,s):l}
  </div>`}function q(t,s){const a=$(["en"]);return`${f(t.window.from,{timeZone:s,lang:a})} – ${f(t.window.to,{timeZone:s,lang:a})}`}var zt=Object.defineProperty,_t=Object.getOwnPropertyDescriptor,g=(t,s,a,n)=>{for(var i=n>1?void 0:n?_t(s,a):s,h=t.length-1,c;h>=0;h--)(c=t[h])&&(i=(n?c(s,a,i):c(i))||i);return n&&i&&zt(s,a,i),i};const St=6,Et={chars:36,lines:14},Pt={chars:70,lines:14},Ot="(max-width: 47.9375em)";let v=class extends C{constructor(){super(...arguments),this.open=!1,this.data=null,this.error="",this.page=1,this.chosen=null,this.detailPart=1}willUpdate(t){t.has("open")&&this.open&&(this.page=1,this.chosen=null,this.load())}zone(){return this.data?.zone??""}async load(){this.error="";try{this.data=await Y(this.page,St)}catch(t){this.error=y(t)||e("loadError")}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pages(t){const s=typeof window.matchMedia=="function"&&window.matchMedia(Ot).matches;return lt(t.notes,t.items,s?Et:Pt)}openDetail(t){this.chosen=t,this.detailPart=1}itemsText(t){return t===0?e("hItemsZero"):t===1?e("hItemsOne"):e("hItemsN",{n:t})}body(){if(this.error)return r`<sw-state-panel compact state="error" heading=${e("loadError")} hint=${this.error} actionLabel=${e("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return r`<sw-state-panel compact state="loading"></sw-state-panel>`;if(this.chosen){const t=this.chosen,s=this.pages(t),a=Math.min(this.detailPart,s.length);return r`<div class="detail" data-history-detail=${t.id} data-part=${a} data-parts=${s.length}>
        <div class="span"><bdi>${q(t,this.zone())}</bdi></div>
        ${xt(t,this.zone(),s[a-1],a===s.length)}
      </div>`}return this.data.handovers.length?r`<ul class="list" data-history-list>${this.data.handovers.map(t=>r`<li>
      <button class="row" type="button" data-history-row=${t.id} @click=${()=>this.openDetail(t)}>
        <span class="top"><span class="span"><bdi>${q(t,this.zone())}</bdi></span>
          <span class="who" dir=${t.author.me?l:"auto"}>${t.author.me?e("me"):t.author.name}</span>
          <span class="hv-state" data-state=${t.state}>${t.state==="read"?e("stRead"):e("stWaiting")}</span></span>
        <span class="line"><span class="n" dir=${t.notes?"auto":l}>${t.notes.split(`
`)[0]||e("noNotes")}</span><span class="c">${this.itemsText(t.items.length)}</span></span>
      </button></li>`)}</ul>`:r`<sw-state-panel icon="history" compact state="empty" heading=${e("emptyHandover")}></sw-state-panel>`}foot(){if(this.chosen){const s=this.chosen,a=this.pages(s).length;return r`<div class="foot" slot="footer">
        <sw-button icon="list" iconOnly label=${e("hBack")} data-history-back @click=${()=>{this.chosen=null}}></sw-button>
        ${a>1?r`<sw-pager .page=${Math.min(this.detailPart,a)} .pages=${a} data-history-parts @page-change=${n=>{this.detailPart=n.detail.page}}></sw-pager>`:l}
        <span class="sp"></span>
        ${s.summary_available?r`<sw-button variant="primary" data-history-show @click=${()=>this.dispatchEvent(new CustomEvent("show-summary",{detail:s,bubbles:!0,composed:!0}))}>${e("hShow")}</sw-button>`:l}
      </div>`}const t=this.data?.pages??1;return r`<div class="foot" slot="footer">
      ${t>1?r`<sw-pager .page=${this.page} .pages=${t} data-history-pager @page-change=${s=>{this.page=s.detail.page,this.load()}}></sw-pager>`:l}
      <span class="sp"></span>
      <sw-button data-history-close @click=${()=>this.close()}>${e("hClose")}</sw-button>
    </div>`}render(){return this.open?r`<sw-sheet open wide heading=${e("hTitle")} @close=${()=>this.close()} data-shift-history>${this.body()}${this.foot()}</sw-sheet>`:l}};v.styles=[B,k`
    :host { display: contents; }
    ul.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    button.row {
      all: unset; box-sizing: border-box; inline-size: 100%; display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-surface-2); cursor: pointer; min-block-size: var(--sw-s-10);
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    button.row:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    button.row:active { transform: scale(0.99); }
    @media (hover: hover) and (pointer: fine) { button.row:hover { background: var(--sw-surface-3); } }
    .top { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .span { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .who { color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line { display: flex; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .line .n { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line .c { flex: none; }
    .detail { display: grid; gap: var(--sw-s-3); }
    .detail .span { font-size: var(--sw-fs-lg); }
    .detail .hv { --hv-page-lines: 16; }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .sp { flex: 1; }
  `];g([O({type:Boolean,reflect:!0})],v.prototype,"open",2);g([d()],v.prototype,"data",2);g([d()],v.prototype,"error",2);g([d()],v.prototype,"page",2);g([d()],v.prototype,"chosen",2);g([d()],v.prototype,"detailPart",2);v=g([I("shift-history-sheet")],v);var Ct=Object.defineProperty,It=Object.getOwnPropertyDescriptor,u=(t,s,a,n)=>{for(var i=n>1?void 0:n?It(s,a):s,h=t.length-1,c;h>=0;h--)(c=t[h])&&(i=(n?c(s,a,i):c(i))||i);return n&&i&&Ct(s,a,i),i};const Tt=6e4,Mt={tickets:"ticket",alarms:"bell",incidents:"warning",doors:"door",devices:"offline",temperature:"thermometer",elevators:"elevator",generator:"bolt"};let w=class extends C{constructor(){super(...arguments),this.bubbleSkin=new K(this),this.toaster=new ft(this,{ms:2600}),this.status="loading",this.error="",this.cur=null,this.period="current",this.summary=null,this.sumError="",this.pane="summary",this.endOpen=!1,this.histOpen=!1,this.acking=!1,this.young=!1,this.shown=new Map,this.seq=0,this.timer=0,this.wake=0,this.readFor="",this.onVisible=()=>{document.visibilityState==="visible"&&this.status==="ready"&&this.poll()}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible),this.load(!0)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),window.clearTimeout(this.timer),window.clearTimeout(this.wake)}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>{document.visibilityState==="visible"&&this.poll(),this.schedule()},Tt)}async load(t=!1){await this.fetchCurrent(t)&&await this.loadSummary(!0)}async poll(){await this.fetchCurrent(!1)&&await this.loadSummary(!1)}async fetchCurrent(t){try{return this.cur=await J(),this.status="ready",this.error="",t?(this.period=dt(this.cur),this.pane=this.cur.pending&&this.cur.access==="site"?"handover":"summary"):this.period==="previous"&&!H(this.cur).includes("previous")&&(this.period="current"),this.cur.access!=="site"&&(this.pane="summary"),this.schedule(),!0}catch(s){return s instanceof A&&s.status===403?this.status="forbidden":this.cur||(this.status="error",this.error=y(s)),!1}}async loadSummary(t=!0){const s=Date.now(),a=ht(this.period,this.cur,new Map([...this.shown].map(([h,c])=>[h,c.window])),s);this.young=this.period==="current"&&ct(this.cur,s),window.clearTimeout(this.wake),this.young&&this.cur&&(this.wake=window.setTimeout(()=>void this.loadSummary(!1),Date.parse(this.cur.draft.from)+pt-s+1e3));const n=wt(a);if(!a){this.summary=null,this.readFor="";return}if(!t&&n===this.readFor&&(this.summary||this.sumError))return;const i=++this.seq;this.summary||(this.sumError="");try{const h="hours"in a?await M({hours:24}):await M(a);if(i!==this.seq)return;this.summary=h,this.sumError="",this.readFor=n}catch(h){if(i!==this.seq)return;this.sumError=y(h),this.readFor=n}}choose(t){t!==this.period&&(this.period=t,this.summary=null,this.sumError="",this.loadSummary(!0))}async copy(){const t=this.summary?.text??"";try{if(!t||!navigator.clipboard)throw new Error("no clipboard");await navigator.clipboard.writeText(t),this.toaster.show(e("copied"))}catch{this.toaster.show(e("copyFailed"))}}async acknowledge(){const t=this.cur?.latest;if(!(!t||this.acking)){this.acking=!0;try{await Q(t.id),this.toaster.show(e("acked")),await this.load(),D()}catch(s){this.toaster.show(y(s)||e("ackError"))}finally{this.acking=!1}}}async sent(){this.endOpen=!1,this.toaster.show(e("esSent")),this.period="current",this.summary=null,await this.load(),D()}showHandover(t){this.shown.set(t.id,t),this.histOpen=!1,this.pane="summary",this.choose(`h:${t.id}`)}periodLabel(t){if(t==="previous")return e("pPrevious");if(t==="current")return e("pCurrent");if(t==="day")return e("pDay");const s=this.shown.get(t.slice(2));return e("pHandover",{t:s?f(s.created_at,{timeZone:this.cur?.zone,lang:$(["en"])}):""})}subheading(){const t=this.summary;if(!t)return"";const s=t.window,a=this.period==="current"&&this.cur?.draft.source==="clamped"?` · ${e("clamped")}`:"";return`${s.start_label} – ${s.end_label} · ${s.duration_text}${a}${t.quiet?` · ${e("quiet")}`:""}`}tile(t,s){const a=mt(t),n=new Set(ut(t,2).map(i=>i.key));return r`<article class="tile" data-section=${t.key} data-tone=${a} aria-label=${t.title}>
      <header class="th">
        <span class="ico" aria-hidden="true"><sw-icon name=${Mt[t.key]??"info"} size="18"></sw-icon></span>
        <h3>${t.title}</h3>
        ${t.truncated?r`<span class="part" data-truncated>${e("truncated")}</span>`:l}
      </header>
      <dl>${vt(t).map(i=>r`<div class="fig" data-fig=${i.key} data-tone=${i.tone||l} ?data-zero=${i.n===0} ?data-lead=${n.has(i.key)}>
        <dt>${gt(t.key,i.key,s)}</dt><dd>${i.minutes?i.n?j(i.n):"0":i.n}</dd></div>`)}</dl>
    </article>`}summaryPane(){if(this.young&&!this.summary)return r`<sw-state-panel icon="clock" compact state="empty" heading=${e("justBegan")} data-state="young"></sw-state-panel>`;if(this.sumError&&!this.summary)return r`<sw-state-panel compact state="error" heading=${e("loadError")} hint=${this.sumError} actionLabel=${e("retry")} @action=${()=>void this.loadSummary()} data-state="error"></sw-state-panel>`;if(!this.summary)return r`<div class="tiles" data-state="loading" role="status" aria-busy="true" aria-label=${e("title")}>${[0,1,2,3,4,5].map(()=>r`<div class="sk" aria-hidden="true"></div>`)}</div>`;if(!this.summary.sections.length)return r`<sw-state-panel icon="activity" compact state="empty" heading=${e("nothing")} data-state="empty"></sw-state-panel>`;const t=!this.summary.window.ends_now;return r`<div class="tiles" data-state="ready" ?data-quiet=${this.summary.quiet} ?data-past=${t}>${this.summary.sections.map(s=>this.tile(s,t))}</div>`}handoverPane(){const t=this.cur,s=t?.latest??null;return t?r`<section class="hand" ?data-for-me=${!!s?.can_read&&t.pending} data-state=${s?s.state:"empty"} aria-labelledby="hand-h">
      <h2 id="hand-h">${e("handoverTitle")}</h2>
      ${s?kt(s,t.zone):r`<sw-state-panel icon="history" bare compact state="empty" heading=${e("emptyHandover")} data-state="empty"></sw-state-panel>`}
      ${s?.can_read?r`<sw-button variant="primary" icon="check" ?disabled=${this.acking} data-shift-ack @click=${()=>void this.acknowledge()}>${e("ack")}</sw-button>`:l}
    </section>`:r`<div class="sk sk-hand" aria-hidden="true"></div>`}render(){if(this.status==="forbidden")return r`<sw-page heading=${e("title")} data-shift-page><sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel></sw-page>`;if(this.status==="error")return r`<sw-page heading=${e("title")} data-shift-page><sw-state-panel state="error" heading=${e("loadError")} hint=${this.error} actionLabel=${e("retry")} @action=${()=>{this.status="loading",this.load(!0)}} data-state="error"></sw-state-panel></sw-page>`;const s=[...H(this.cur),...this.period.startsWith("h:")?[this.period]:[]],a=!!this.cur?.pending,n=this.cur?.access!=="scoped";return r`<sw-page heading=${e("title")} subheading=${this.subheading()} data-shift-page data-period=${this.period}>
      <div class="actions" slot="actions">
        <sw-segmented size="sm" label=${e("periodLabel")} value=${this.period} data-shift-period ?disabled=${!this.cur}
          .options=${s.map(i=>({value:i,label:this.periodLabel(i),attrs:{"data-period":i.startsWith("h:")?"handover":i}}))}
          @change=${i=>this.choose(i.detail.value)}></sw-segmented>
        <sw-button icon="copy" iconOnly label=${e("copy")} ?disabled=${!this.summary} data-shift-copy @click=${()=>void this.copy()}></sw-button>
        ${n?r`<sw-button icon="history" ?disabled=${!this.cur} data-shift-history @click=${()=>{this.histOpen=!0}}>${e("history")}</sw-button>`:l}
      </div>
      ${n?r`<sw-button slot="primary" variant="primary" icon="check" ?disabled=${!this.cur} data-shift-end @click=${()=>{this.endOpen=!0}}>${e("endShift")}</sw-button>`:l}
      ${n?this.panes(a):l}
      <div class="body" ?data-scoped=${!n}>
        ${n?r`<div ?data-pane-hidden=${this.pane!=="handover"} data-pane-body="handover">${this.handoverPane()}</div>`:l}
        <div ?data-pane-hidden=${this.pane!=="summary"} data-pane-body="summary">
          ${n?l:r`<p class="scoped" data-shift-scoped>${e("scopedLine")}</p>`}
          ${this.summaryPane()}
        </div>
      </div>
    </sw-page>
    ${n?r`<shift-end-sheet .open=${this.endOpen} .current=${this.cur} @close=${()=>{this.endOpen=!1}}
          @sent=${()=>void this.sent()} @moved=${()=>void this.load()}></shift-end-sheet>
        <shift-history-sheet .open=${this.histOpen} @close=${()=>{this.histOpen=!1}}
          @show-summary=${i=>this.showHandover(i.detail)}></shift-history-sheet>`:l}
    ${this.toaster.text?r`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>`:l}`}panes(t){return r`<div class="panes">
        <sw-segmented block label=${e("panesLabel")} value=${this.pane} data-shift-panes
          .options=${[{value:"summary",label:e("paneSummary"),attrs:{"data-pane":"summary"}},{value:"handover",label:e("paneHandover"),attrs:{"data-pane":"handover"},...t?{badge:e("newBadge"),badgeAttrs:{"data-pane-new":""}}:{}}]}
          @change=${s=>{this.pane=s.detail.value}}></sw-segmented>
      </div>`}};w.styles=[B,k`
    :host { display: flex; flex-direction: column; inline-size: 100%; box-sizing: border-box; }
    sw-page { flex: 1 1 auto; min-block-size: 0; }
    .actions { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .panes { display: none; margin-block-end: var(--sw-s-3); }
    .body { display: grid; gap: var(--sw-s-4); grid-template-columns: minmax(0, 1fr); align-items: start; }
    @media (min-width: 75em) {
      .body { grid-template-columns: 22rem minmax(0, 1fr); }
    }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      [data-pane-hidden] { display: none; }
    }

    /* the handover card: the page's object on the start side; a handover that waits for this reader is a warm field */
    .hand {
      display: grid; gap: var(--sw-s-3); align-content: start; padding: var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
      --hv-lines: 7;
    }
    .hand[data-for-me] { background: color-mix(in srgb, var(--sw-warning) 7%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .hand h2 { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .hand sw-button[data-shift-ack] { justify-self: stretch; }
    /* a holder bound to floors: no card, one quiet line (the handovers speak of the whole site) */
    .body[data-scoped] { grid-template-columns: minmax(0, 1fr); }
    .scoped { margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-3); }

    /* the summary tiles: a ledger of figures per section */
    .tiles { display: grid; gap: var(--sw-s-3); grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr)); align-content: start; min-inline-size: 0; }
    .tile {
      display: grid; gap: var(--sw-s-2); align-content: start; padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
    }
    .tile[data-tone='alarm'] { background: color-mix(in srgb, var(--sw-danger) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-danger) 55%, transparent); }
    .tile[data-tone='warn'] { background: color-mix(in srgb, var(--sw-warning) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .tile[data-tone='quiet'] { background: var(--sw-surface-2); box-shadow: none; }
    .th { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .ico { inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-md); display: grid; place-items: center; flex: none; background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tile[data-tone='alarm'] .ico { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tile[data-tone='warn'] .ico { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .th h3 { margin: 0; flex: 1; min-inline-size: 0; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .part { font-size: var(--sw-fs-state); color: var(--sw-text-3); white-space: nowrap; }
    dl { margin: 0; display: grid; gap: var(--sw-s-1); }
    .fig { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .fig dt { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fig dd { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); line-height: 1.2; color: var(--sw-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .fig:first-child dd { font-size: var(--sw-fs-2xl); letter-spacing: -0.02em; }
    .fig[data-zero] dd { color: var(--sw-text-3); font-weight: var(--sw-fw-medium); }
    .fig[data-tone='alarm'] dt, .fig[data-tone='alarm'] dd { color: var(--sw-danger-text); }
    .fig[data-tone='warn'] dt, .fig[data-tone='warn'] dd { color: var(--sw-warning-text); }
    .fig[data-tone] dt { font-weight: var(--sw-fw-semibold); }

    /* loading: the shapes of the page in still wells (a soft pulse where motion is welcome) */
    .sk { border-radius: var(--sw-r-lg); background: var(--sw-surface-3); min-block-size: 8.5rem; }
    .sk-hand { min-block-size: 16rem; }
    @media (prefers-reduced-motion: no-preference) {
      .sk { animation: sk-pulse 1.4s var(--sw-ease) infinite alternate; }
    }
    @keyframes sk-pulse { from { opacity: 1; } to { opacity: 0.55; } }

    .toast {
      position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw;
      background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
      transform: translateY(0); transition: transform var(--sw-t-med) var(--sw-ease);
    }
    @starting-style { .toast { transform: translateY(var(--sw-s-2)); } }

    /* a phone: two tiles a row, each with its leading figure and what is still going on (the rest is in the copied text) */
    @media (max-width: 47.9375em) {
      .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
      .tile { padding: var(--sw-s-2) var(--sw-s-3) var(--sw-s-3); gap: var(--sw-s-1); }
      .ico { inline-size: var(--sw-s-6); block-size: var(--sw-s-6); }
      .fig:not([data-lead]) { display: none; }
      .fig:first-child dd { font-size: var(--sw-fs-xl); }
      /* the worst card (long notes, ten items, readers) fits a 390 x 844 phone under the pane switch without scrolling */
      .hand { --hv-lines: 4; padding: var(--sw-s-3); gap: var(--sw-s-2); }
    }
  `];u([d()],w.prototype,"status",2);u([d()],w.prototype,"error",2);u([d()],w.prototype,"cur",2);u([d()],w.prototype,"period",2);u([d()],w.prototype,"summary",2);u([d()],w.prototype,"sumError",2);u([d()],w.prototype,"pane",2);u([d()],w.prototype,"endOpen",2);u([d()],w.prototype,"histOpen",2);u([d()],w.prototype,"acking",2);u([d()],w.prototype,"young",2);w=u([I("live-shift")],w);export{w as LiveShift};
