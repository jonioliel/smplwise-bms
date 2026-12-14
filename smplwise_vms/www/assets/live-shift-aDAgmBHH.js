import{j as P,z as I,k as c,a as L,oH as J,c as Z,q as z,A as l,b8 as _,fu as k,b as n,m as T,e as Q,oI as ee,aY as te,oJ as se,oK as F,oL as ae,oM as H}from"./index-DUYSY_1M.js";import{l as j}from"./live-D-GYNWhD.js";import"./sw-pager-CGDz9u46.js";import{s as i,a as B,f as ie}from"./shift-handover-CZ9jpM5t.js";import{T as re}from"./toast-controller-BPX0Tkjm.js";import"./sw-logo-art-PLtEZJxU.js";function q(e){return[...e?.previous?.summary_available?["previous"]:[],"current","day"]}function ne(e){return e?.pending&&e.previous?.summary_available?"previous":"current"}const W=6e4;function R(e,t){return!!e&&t-Date.parse(e.draft.from)<W}function oe(e,t,s=new Map,r=Date.now()){if(e==="day")return{hours:24};if(e==="current")return t&&!R(t,r)?{from:t.draft.from}:null;if(e==="previous")return t?.previous?{from:t.previous.from,to:t.previous.to}:null;const a=s.get(e.slice(2));return a?{from:a.from,to:a.to}:null}function le(e){return e?"hours"in e?`${e.hours}h`:`${e.from}|${e.to??"now"}`:""}const de={tickets:[{key:"opened"},{key:"closed"},{key:"open"},{key:"overdue",now:"warn"}],alarms:[{key:"raised"},{key:"active",now:"alarm"},{key:"safety"},{key:"safety_active",now:"alarm"}],incidents:[{key:"opened"},{key:"closed"},{key:"open",now:"alarm"}],doors:[{key:"emergency"},{key:"relock_unconfirmed"},{key:"window_not_started"},{key:"left_open"},{key:"rings"}],devices:[{key:"dropped"},{key:"unavailable_now",now:"warn"}],temperature:[{key:"excursions"},{key:"alarm"},{key:"ongoing",now:"warn"}],elevators:[{key:"affected"},{key:"down_minutes",minutes:!0},{key:"fire_service"},{key:"down_now",now:"warn"}],generator:[{key:"alerts"},{key:"critical"},{key:"active",now:"warn"}]};function N(e){const t=de[e.key]??Object.keys(e.counts).map(r=>({key:r})),s=[];for(const r of t){const a=e.counts[r.key];typeof a=="number"&&s.push({key:r.key,n:a,...r.minutes?{minutes:!0}:{},tone:r.now&&a>0?r.now:""})}return s}function he(e){const t=N(e);return t.some(s=>s.tone==="alarm")?"alarm":t.some(s=>s.tone==="warn")?"warn":e.attention===0?"quiet":""}function ce(e,t=3){const s=N(e);return s.length?[s[0],...s.slice(1).filter(a=>a.tone)].slice(0,t):[]}const S=2e3,M=200,E=10;function D(e){return e.replace(/\s+/g," ").trim()}function pe(e,t=[]){const s=[];for(const r of e){const a=D(r);a&&!s.includes(a)&&!t.includes(a)&&s.push(a)}return s}function ue(e,t){return e.length>S?"notes":t.length>E?"items":t.some(s=>s.length>M)?"item":""}function we(e){return[...e.draft.source!=="default"?["since_last"]:[],8,12,24]}function me(e){if(e.draft.source!=="default")return"since_last";const t=e.draft.default_hours;return t===8||t===24?t:12}function ve(e){return e==="since_last"?"since_last":`${e}h`}function fe(e,t,s){return e==="since_last"?t.draft.from:new Date(s-e*36e5).toISOString().replace(/\.\d{3}Z$/,"Z")}function ge(e,t){return e==="since_last"&&t.draft.source==="clamped"}const $=5;function C(e,t){return Math.max(1,Math.ceil(e/t))}function O(e,t){return Math.max(1,Math.ceil(e.length/t))}function be(e,t){const s=[];let r=[],a=0;const d=()=>{s.push(r.join(`
`)),r=[],a=0};for(const h of e.split(`
`)){let p=h;for(;;){const u=O(p,t.chars);if(a+u<=t.lines){r.push(p),a+=u;break}const g=(t.lines-a)*t.chars;if(g<t.chars){d();continue}let y=p.lastIndexOf(" ",g);y<g/2&&(y=g),r.push(p.slice(0,y).trimEnd()),d(),p=p.slice(y).trimStart()}}return(r.length||!s.length)&&d(),s}function ye(e,t,s=$){const r=[];let a=[],d=0;for(const h of e){const p=O(h,t.chars);a.length&&(d+p>t.lines||a.length>=s)&&(r.push(a),a=[],d=0),a.push(h),d+=p}return a.length&&r.push(a),r}function $e(e,t){const s=Date.parse(e),r=typeof t=="number"?t:Date.parse(t);return Number.isFinite(s)&&Number.isFinite(r)?Math.max(0,Math.floor((r-s)/6e4)):0}function xe(e,t,s,r=$){const a=e.split(`
`).reduce((p,u)=>p+O(u,s.chars),0),d=t.reduce((p,u)=>p+O(u,s.chars),0);if(a+(t.length?1+d:0)<=s.lines&&t.length<=r)return[{notes:e,notesCont:!1,items:t.length?[...t]:null,itemsCont:!1}];const h=be(e,s).map((p,u)=>({notes:p,notesCont:u>0,items:null,itemsCont:!1}));return ye(t,{chars:s.chars,lines:s.lines-1},r).forEach((p,u)=>h.push({notes:null,notesCont:!1,items:p,itemsCont:u>0})),h}var ke=Object.defineProperty,ze=Object.getOwnPropertyDescriptor,v=(e,t,s,r)=>{for(var a=r>1?void 0:r?ze(t,s):t,d=e.length-1,h;d>=0;d--)(h=e[d])&&(a=(r?h(t,s,a):h(a))||a);return r&&a&&ke(t,s,a),a};let w=class extends L{constructor(){super(...arguments),this.open=!1,this.current=null,this.start=12,this.notes="",this.carried=[],this.done=new Set,this.added=[],this.newItem="",this.rowPage=1,this.error="",this.sending=!1,this.drawnFrom=void 0}willUpdate(e){if((e.has("current")||e.has("open"))&&this.open&&this.current&&this.current.draft.previous_id!==this.drawnFrom){const t=this.drawnFrom===void 0;this.drawnFrom=this.current.draft.previous_id,this.carried=[...this.current.draft.items],this.done=new Set([...this.done].filter(s=>this.carried.includes(s))),this.start=me(this.current),t&&(this.error="")}e.has("open")&&!this.open&&(this.drawnFrom=void 0,this.notes="",this.added=[],this.done=new Set,this.newItem="",this.error="",this.rowPage=1)}toggleDone(e,t){const s=new Set(this.done);t?s.add(e):s.delete(e),this.done=s}addItem(){const e=D(this.newItem);if(e){if(e.length>M){this.error=i("esItemLong");return}!this.added.includes(e)&&!this.carried.includes(e)&&(this.added=[...this.added,e],this.rowPage=C(this.carried.length+this.added.length,$)),this.newItem="",this.error=""}}removeAdded(e){this.added=this.added.filter(t=>t!==e),this.rowPage=Math.min(this.rowPage,C(this.carried.length+this.added.length,$))}items(){return pe([...this.carried,...this.added],[...this.done])}async send(e){e?.preventDefault();const t=this.current;if(!t||this.sending)return;const s=this.items(),r=ue(this.notes,s);if(r){this.error=r==="notes"?i("esTooLong"):r==="items"?i("esTooMany",{n:E}):i("esItemLong");return}this.sending=!0,this.error="";try{const a=await J({start:ve(this.start),notes:this.notes,items:s,closed:[...this.done],previous_id:t.draft.previous_id});this.dispatchEvent(new CustomEvent("sent",{detail:a,bubbles:!0,composed:!0}))}catch(a){a instanceof Z&&a.body.code==="shift_handover_moved"?(this.error=i("esMoved"),this.dispatchEvent(new CustomEvent("moved",{bubbles:!0,composed:!0}))):this.error=z(a)||i("esError")}finally{this.sending=!1}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=this.current;if(!this.open||!e)return l;const t=_(["en"]),s=Date.now(),r=fe(this.start,e,s),a=this.items(),d=this.notes.length>S,h=a.length>E,p=[...this.carried.map(o=>({t:o,carried:!0})),...this.added.map(o=>({t:o,carried:!1}))],u=C(p.length,$),g=Math.min(this.rowPage,u),y=p.slice((g-1)*$,g*$),K=ge(this.start,e);return n`<sw-sheet open solid heading=${i("endShift")} @close=${()=>this.close()} data-shift-end-sheet>
      <form @submit=${o=>void this.send(o)} novalidate>
        <div class="start">
          <span class="lbl">${i("esStart")}</span>
          <sw-segmented size="sm" label=${i("esStart")} value=${String(this.start)} data-shift-start
            .options=${we(e).map(o=>({value:String(o),label:o==="since_last"?i("esSinceLast"):i("esHours",{n:o}),attrs:{"data-start":String(o)}}))}
            @change=${o=>{this.start=o.detail.value==="since_last"?"since_last":Number(o.detail.value)}}></sw-segmented>
          <p class="when" data-shift-when>${K?i("esClamped"):i("esUntilNow",{start:k(r,{timeZone:e.zone,lang:t}),dur:B($e(r,s))})}</p>
        </div>
        <label class="notes">
          <span class="nh"><span class="lbl">${i("esNotes")}</span>${this.notes.length>S*.9?n`<span class="count" ?data-over=${d}>${this.notes.length}/${S}</span>`:l}</span>
          <textarea dir="auto" .value=${j(this.notes)} placeholder=${i("esNotesPh")} aria-invalid=${d?"true":"false"} data-shift-notes
            @input=${o=>{this.notes=o.target.value}}></textarea>
        </label>
        <div class="items" role="group" aria-labelledby="es-items-h" data-shift-items data-rows=${p.length} data-row-page=${g}>
          <div class="ih">
            <span class="lbl" id="es-items-h">${i("itemsTitle")}</span>
            ${u>1?n`<sw-pager .page=${g} .pages=${u} data-shift-rows-pager @page-change=${o=>{this.rowPage=o.detail.page}}></sw-pager>`:l}
          </div>
          ${y.length?n`<ul data-shift-rows>${y.map(o=>o.carried?n`<li data-carried ?data-done=${this.done.has(o.t)} title=${o.t}>
                  <sw-checkbox .checked=${this.done.has(o.t)} label=${o.t} data-item=${o.t}
                    @change=${X=>this.toggleDone(o.t,X.detail.checked)}></sw-checkbox>
                  ${this.done.has(o.t)?n`<span class="tag">${i("esDone")}</span>`:l}</li>`:n`<li data-added title=${o.t}><span class="t" dir="auto">${o.t}</span>
                  <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${i("esRemove",{t:o.t})} data-remove=${o.t}
                    @click=${()=>this.removeAdded(o.t)}></sw-button></li>`)}</ul>`:l}
          <div class="add">
            <input class="new" dir="auto" type="text" maxlength=${M} .value=${j(this.newItem)} placeholder=${i("esNew")} aria-label=${i("esNew")} data-shift-new-item
              @input=${o=>{this.newItem=o.target.value}}
              @keydown=${o=>{o.key==="Enter"&&(o.preventDefault(),this.addItem())}} />
            <sw-button icon="plus" ?disabled=${!D(this.newItem)||h} data-shift-add @click=${()=>this.addItem()}>${i("esAdd")}</sw-button>
          </div>
        </div>
      </form>
      <div class="foot" slot="footer">
        <span class="msg" role="alert">${this.error||(h?i("esTooMany",{n:E}):"")}</span>
        <sw-button data-shift-cancel @click=${()=>this.close()}>${i("esCancel")}</sw-button>
        <sw-button variant="primary" data-shift-submit ?disabled=${this.sending||d||h} @click=${()=>void this.send()}>${i("esSubmit")}</sw-button>
      </div>
    </sw-sheet>`}};w.styles=P`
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
  `;v([I({type:Boolean,reflect:!0})],w.prototype,"open",2);v([I({attribute:!1})],w.prototype,"current",2);v([c()],w.prototype,"start",2);v([c()],w.prototype,"notes",2);v([c()],w.prototype,"carried",2);v([c()],w.prototype,"done",2);v([c()],w.prototype,"added",2);v([c()],w.prototype,"newItem",2);v([c()],w.prototype,"rowPage",2);v([c()],w.prototype,"error",2);v([c()],w.prototype,"sending",2);w=v([T("shift-end-sheet")],w);const U=P`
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
`;function _e(e,t,s,r){return Math.abs(Date.parse(e)-Date.parse(t))<20*36e5?Q(e,{timeZone:s}):k(e,{timeZone:s,lang:r})}function G(e,t){const s=_(["en"]);return n`<p class="hv-reads" data-reads>${i("readsLabel")}: ${e.reads.map((r,a)=>n`${a?" · ":""}<span class="who" dir=${r.me?l:"auto"} data-reader>${r.me?i("meInList"):r.name}</span>
    <bdi>${_e(r.at,e.created_at,t,s)}</bdi>`)}</p>`}function V(e,t){const s=_(["en"]);return n`<div class="hv-meta">
    <span class="hv-who" dir=${e.author.me?l:"auto"} data-author>${e.author.me?i("me"):e.author.name}</span>
    <span class="hv-when" data-created><bdi>${k(e.created_at,{timeZone:t,lang:s})}</bdi></span>
    <span class="hv-state" data-state=${e.state}>${e.state==="read"?i("stRead"):i("stWaiting")}</span>
  </div>`}function Y(e){return e.closed.length?n`<p class="hv-closed" data-closed>${e.closed.length===1?i("closedOne"):i("closedN",{n:e.closed.length})}</p>`:l}function Se(e,t,s,r){return n`<div class="hv" data-page data-handover=${e.id}>
    ${V(e,t)}
    ${s.notes!==null?n`${s.notesCont?n`<h4 class="hv-h" data-cont>${i("notesCont")}</h4>`:l}
          <p class="hv-notes" ?data-empty=${!s.notes} dir=${s.notes?"auto":l} data-notes>${s.notes||i("noNotes")}</p>`:l}
    ${s.items?n`<h4 class="hv-h">${i("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${s.items.map(a=>n`<li><span dir="auto">${a}</span></li>`)}</ul>`:l}
    ${r?Y(e):l}
    ${r&&e.reads.length?G(e,t):l}
  </div>`}function Ee(e,t,s={}){const r=e.items.slice(0,s.maxItems??4);return n`<div class="hv" data-clamp data-handover=${e.id}>
    ${V(e,t)}
    <p class="hv-notes" ?data-empty=${!e.notes} dir=${e.notes?"auto":l} data-notes>${e.notes||i("noNotes")}</p>
    ${e.items.length?n`<h4 class="hv-h">${i("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${r.map(a=>n`<li><span dir="auto">${a}</span></li>`)}</ul>
          ${e.items.length>r.length?n`<p class="hv-more" data-more>${i("moreItems",{n:e.items.length-r.length})}</p>`:l}`:l}
    ${Y(e)}
    ${e.reads.length?G(e,t):l}
  </div>`}function A(e,t){const s=_(["en"]);return`${k(e.window.from,{timeZone:t,lang:s})} – ${k(e.window.to,{timeZone:t,lang:s})}`}var Oe=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,x=(e,t,s,r)=>{for(var a=r>1?void 0:r?Pe(t,s):t,d=e.length-1,h;d>=0;d--)(h=e[d])&&(a=(r?h(t,s,a):h(a))||a);return r&&a&&Oe(t,s,a),a};const Ce=6,Me={chars:36,lines:14},De={chars:70,lines:14},Ie="(max-width: 47.9375em)";let b=class extends L{constructor(){super(...arguments),this.open=!1,this.data=null,this.error="",this.page=1,this.chosen=null,this.detailPart=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1,this.chosen=null,this.load())}zone(){return this.data?.zone??""}async load(){this.error="";try{this.data=await ee(this.page,Ce)}catch(e){this.error=z(e)||i("loadError")}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pages(e){const t=typeof window.matchMedia=="function"&&window.matchMedia(Ie).matches;return xe(e.notes,e.items,t?Me:De)}openDetail(e){this.chosen=e,this.detailPart=1}itemsText(e){return e===0?i("hItemsZero"):e===1?i("hItemsOne"):i("hItemsN",{n:e})}body(){if(this.error)return n`<sw-state-panel compact state="error" heading=${i("loadError")} hint=${this.error} actionLabel=${i("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return n`<sw-state-panel compact state="loading"></sw-state-panel>`;if(this.chosen){const e=this.chosen,t=this.pages(e),s=Math.min(this.detailPart,t.length);return n`<div class="detail" data-history-detail=${e.id} data-part=${s} data-parts=${t.length}>
        <div class="span"><bdi>${A(e,this.zone())}</bdi></div>
        ${Se(e,this.zone(),t[s-1],s===t.length)}
      </div>`}return this.data.handovers.length?n`<ul class="list" data-history-list>${this.data.handovers.map(e=>n`<li>
      <button class="row" type="button" data-history-row=${e.id} @click=${()=>this.openDetail(e)}>
        <span class="top"><span class="span"><bdi>${A(e,this.zone())}</bdi></span>
          <span class="who" dir=${e.author.me?l:"auto"}>${e.author.me?i("me"):e.author.name}</span>
          <span class="hv-state" data-state=${e.state}>${e.state==="read"?i("stRead"):i("stWaiting")}</span></span>
        <span class="line"><span class="n" dir=${e.notes?"auto":l}>${e.notes.split(`
`)[0]||i("noNotes")}</span><span class="c">${this.itemsText(e.items.length)}</span></span>
      </button></li>`)}</ul>`:n`<sw-state-panel icon="history" compact state="empty" heading=${i("emptyHandover")}></sw-state-panel>`}foot(){if(this.chosen){const t=this.chosen,s=this.pages(t).length;return n`<div class="foot" slot="footer">
        <sw-button icon="list" iconOnly label=${i("hBack")} data-history-back @click=${()=>{this.chosen=null}}></sw-button>
        ${s>1?n`<sw-pager .page=${Math.min(this.detailPart,s)} .pages=${s} data-history-parts @page-change=${r=>{this.detailPart=r.detail.page}}></sw-pager>`:l}
        <span class="sp"></span>
        ${t.summary_available?n`<sw-button variant="primary" data-history-show @click=${()=>this.dispatchEvent(new CustomEvent("show-summary",{detail:t,bubbles:!0,composed:!0}))}>${i("hShow")}</sw-button>`:l}
      </div>`}const e=this.data?.pages??1;return n`<div class="foot" slot="footer">
      ${e>1?n`<sw-pager .page=${this.page} .pages=${e} data-history-pager @page-change=${t=>{this.page=t.detail.page,this.load()}}></sw-pager>`:l}
      <span class="sp"></span>
      <sw-button data-history-close @click=${()=>this.close()}>${i("hClose")}</sw-button>
    </div>`}render(){return this.open?n`<sw-sheet open wide heading=${i("hTitle")} @close=${()=>this.close()} data-shift-history>${this.body()}${this.foot()}</sw-sheet>`:l}};b.styles=[U,P`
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
  `];x([I({type:Boolean,reflect:!0})],b.prototype,"open",2);x([c()],b.prototype,"data",2);x([c()],b.prototype,"error",2);x([c()],b.prototype,"page",2);x([c()],b.prototype,"chosen",2);x([c()],b.prototype,"detailPart",2);b=x([T("shift-history-sheet")],b);var Le=Object.defineProperty,Te=Object.getOwnPropertyDescriptor,f=(e,t,s,r)=>{for(var a=r>1?void 0:r?Te(t,s):t,d=e.length-1,h;d>=0;d--)(h=e[d])&&(a=(r?h(t,s,a):h(a))||a);return r&&a&&Le(t,s,a),a};const Ne=6e4,Fe={tickets:"ticket",alarms:"bell",incidents:"warning",doors:"door",devices:"offline",temperature:"thermometer",elevators:"elevator",generator:"bolt"};let m=class extends L{constructor(){super(...arguments),this.bubbleSkin=new te(this),this.toaster=new re(this,{ms:2600}),this.status="loading",this.error="",this.cur=null,this.period="current",this.summary=null,this.sumError="",this.pane="summary",this.endOpen=!1,this.histOpen=!1,this.acking=!1,this.young=!1,this.shown=new Map,this.seq=0,this.timer=0,this.wake=0,this.readFor="",this.onVisible=()=>{document.visibilityState==="visible"&&this.status==="ready"&&this.poll()}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible),this.load(!0)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),window.clearTimeout(this.timer),window.clearTimeout(this.wake)}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>{document.visibilityState==="visible"&&this.poll(),this.schedule()},Ne)}async load(e=!1){await this.fetchCurrent(e)&&await this.loadSummary(!0)}async poll(){await this.fetchCurrent(!1)&&await this.loadSummary(!1)}async fetchCurrent(e){try{return this.cur=await se(),this.status="ready",this.error="",e?(this.period=ne(this.cur),this.pane=this.cur.pending&&this.cur.access==="site"?"handover":"summary"):this.period==="previous"&&!q(this.cur).includes("previous")&&(this.period="current"),this.cur.access!=="site"&&(this.pane="summary"),this.schedule(),!0}catch(t){return t instanceof Z&&t.status===403?this.status="forbidden":this.cur||(this.status="error",this.error=z(t)),!1}}async loadSummary(e=!0){const t=Date.now(),s=oe(this.period,this.cur,new Map([...this.shown].map(([d,h])=>[d,h.window])),t);this.young=this.period==="current"&&R(this.cur,t),window.clearTimeout(this.wake),this.young&&this.cur&&(this.wake=window.setTimeout(()=>void this.loadSummary(!1),Date.parse(this.cur.draft.from)+W-t+1e3));const r=le(s);if(!s){this.summary=null,this.readFor="";return}if(!e&&r===this.readFor&&(this.summary||this.sumError))return;const a=++this.seq;this.summary||(this.sumError="");try{const d="hours"in s?await F({hours:24}):await F(s);if(a!==this.seq)return;this.summary=d,this.sumError="",this.readFor=r}catch(d){if(a!==this.seq)return;this.sumError=z(d),this.readFor=r}}choose(e){e!==this.period&&(this.period=e,this.summary=null,this.sumError="",this.loadSummary(!0))}async copy(){const e=this.summary?.text??"";try{if(!e||!navigator.clipboard)throw new Error("no clipboard");await navigator.clipboard.writeText(e),this.toaster.show(i("copied"))}catch{this.toaster.show(i("copyFailed"))}}async acknowledge(){const e=this.cur?.latest;if(!(!e||this.acking)){this.acking=!0;try{await ae(e.id),this.toaster.show(i("acked")),await this.load(),H()}catch(t){this.toaster.show(z(t)||i("ackError"))}finally{this.acking=!1}}}async sent(){this.endOpen=!1,this.toaster.show(i("esSent")),this.period="current",this.summary=null,await this.load(),H()}showHandover(e){this.shown.set(e.id,e),this.histOpen=!1,this.pane="summary",this.choose(`h:${e.id}`)}periodLabel(e){if(e==="previous")return i("pPrevious");if(e==="current")return i("pCurrent");if(e==="day")return i("pDay");const t=this.shown.get(e.slice(2));return i("pHandover",{t:t?k(t.created_at,{timeZone:this.cur?.zone,lang:_(["en"])}):""})}subheading(){const e=this.summary;if(!e)return"";const t=e.window,s=this.period==="current"&&this.cur?.draft.source==="clamped"?` · ${i("clamped")}`:"";return`${t.start_label} – ${t.end_label} · ${t.duration_text}${s}${e.quiet?` · ${i("quiet")}`:""}`}tile(e,t){const s=he(e),r=new Set(ce(e,2).map(a=>a.key));return n`<article class="tile" data-section=${e.key} data-tone=${s} aria-label=${e.title}>
      <header class="th">
        <span class="ico" aria-hidden="true"><sw-icon name=${Fe[e.key]??"info"} size="18"></sw-icon></span>
        <h3>${e.title}</h3>
        ${e.truncated?n`<span class="part" data-truncated>${i("truncated")}</span>`:l}
      </header>
      <dl>${N(e).map(a=>n`<div class="fig" data-fig=${a.key} data-tone=${a.tone||l} ?data-zero=${a.n===0} ?data-lead=${r.has(a.key)}>
        <dt>${ie(e.key,a.key,t)}</dt><dd>${a.minutes?a.n?B(a.n):"0":a.n}</dd></div>`)}</dl>
    </article>`}summaryPane(){if(this.young&&!this.summary)return n`<sw-state-panel icon="clock" compact state="empty" heading=${i("justBegan")} data-state="young"></sw-state-panel>`;if(this.sumError&&!this.summary)return n`<sw-state-panel compact state="error" heading=${i("loadError")} hint=${this.sumError} actionLabel=${i("retry")} @action=${()=>void this.loadSummary()} data-state="error"></sw-state-panel>`;if(!this.summary)return n`<div class="tiles" data-state="loading" role="status" aria-busy="true" aria-label=${i("title")}>${[0,1,2,3,4,5].map(()=>n`<div class="sk" aria-hidden="true"></div>`)}</div>`;if(!this.summary.sections.length)return n`<sw-state-panel icon="activity" compact state="empty" heading=${i("nothing")} data-state="empty"></sw-state-panel>`;const e=!this.summary.window.ends_now;return n`<div class="tiles" data-state="ready" ?data-quiet=${this.summary.quiet} ?data-past=${e}>${this.summary.sections.map(t=>this.tile(t,e))}</div>`}handoverPane(){const e=this.cur,t=e?.latest??null;return e?n`<section class="hand" ?data-for-me=${!!t?.can_read&&e.pending} data-state=${t?t.state:"empty"} aria-labelledby="hand-h">
      <h2 id="hand-h">${i("handoverTitle")}</h2>
      ${t?Ee(t,e.zone):n`<sw-state-panel icon="history" bare compact state="empty" heading=${i("emptyHandover")} data-state="empty"></sw-state-panel>`}
      ${t?.can_read?n`<sw-button variant="primary" icon="check" ?disabled=${this.acking} data-shift-ack @click=${()=>void this.acknowledge()}>${i("ack")}</sw-button>`:l}
    </section>`:n`<div class="sk sk-hand" aria-hidden="true"></div>`}render(){if(this.status==="forbidden")return n`<sw-page heading=${i("title")} data-shift-page><sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel></sw-page>`;if(this.status==="error")return n`<sw-page heading=${i("title")} data-shift-page><sw-state-panel state="error" heading=${i("loadError")} hint=${this.error} actionLabel=${i("retry")} @action=${()=>{this.status="loading",this.load(!0)}} data-state="error"></sw-state-panel></sw-page>`;const t=[...q(this.cur),...this.period.startsWith("h:")?[this.period]:[]],s=!!this.cur?.pending,r=this.cur?.access!=="scoped";return n`<sw-page heading=${i("title")} subheading=${this.subheading()} data-shift-page data-period=${this.period}>
      <div class="actions" slot="actions">
        <sw-segmented size="sm" label=${i("periodLabel")} value=${this.period} data-shift-period ?disabled=${!this.cur}
          .options=${t.map(a=>({value:a,label:this.periodLabel(a),attrs:{"data-period":a.startsWith("h:")?"handover":a}}))}
          @change=${a=>this.choose(a.detail.value)}></sw-segmented>
        <sw-button icon="copy" iconOnly label=${i("copy")} ?disabled=${!this.summary} data-shift-copy @click=${()=>void this.copy()}></sw-button>
        ${r?n`<sw-button icon="history" ?disabled=${!this.cur} data-shift-history @click=${()=>{this.histOpen=!0}}>${i("history")}</sw-button>`:l}
      </div>
      ${r?n`<sw-button slot="primary" variant="primary" icon="check" ?disabled=${!this.cur} data-shift-end @click=${()=>{this.endOpen=!0}}>${i("endShift")}</sw-button>`:l}
      ${r?this.panes(s):l}
      <div class="body" ?data-scoped=${!r}>
        ${r?n`<div ?data-pane-hidden=${this.pane!=="handover"} data-pane-body="handover">${this.handoverPane()}</div>`:l}
        <div ?data-pane-hidden=${this.pane!=="summary"} data-pane-body="summary">
          ${r?l:n`<p class="scoped" data-shift-scoped>${i("scopedLine")}</p>`}
          ${this.summaryPane()}
        </div>
      </div>
    </sw-page>
    ${r?n`<shift-end-sheet .open=${this.endOpen} .current=${this.cur} @close=${()=>{this.endOpen=!1}}
          @sent=${()=>void this.sent()} @moved=${()=>void this.load()}></shift-end-sheet>
        <shift-history-sheet .open=${this.histOpen} @close=${()=>{this.histOpen=!1}}
          @show-summary=${a=>this.showHandover(a.detail)}></shift-history-sheet>`:l}
    ${this.toaster.text?n`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>`:l}`}panes(e){return n`<div class="panes">
        <sw-segmented block label=${i("panesLabel")} value=${this.pane} data-shift-panes
          .options=${[{value:"summary",label:i("paneSummary"),attrs:{"data-pane":"summary"}},{value:"handover",label:i("paneHandover"),attrs:{"data-pane":"handover"},...e?{badge:i("newBadge"),badgeAttrs:{"data-pane-new":""}}:{}}]}
          @change=${t=>{this.pane=t.detail.value}}></sw-segmented>
      </div>`}};m.styles=[U,P`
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
  `];f([c()],m.prototype,"status",2);f([c()],m.prototype,"error",2);f([c()],m.prototype,"cur",2);f([c()],m.prototype,"period",2);f([c()],m.prototype,"summary",2);f([c()],m.prototype,"sumError",2);f([c()],m.prototype,"pane",2);f([c()],m.prototype,"endOpen",2);f([c()],m.prototype,"histOpen",2);f([c()],m.prototype,"acking",2);f([c()],m.prototype,"young",2);m=f([T("live-shift")],m);export{m as LiveShift};
