import{as as nt,n as G,E as f,o as v,a as H,b3 as E,A as h,b as r,dd as Gt,q as Y,er as At,ap as It,K as je,c as q,z as F,q5 as Ht,q6 as U,N as qe,kN as Mt,O as Fe,q7 as rt,aj as Yt,i9 as Jt,y as Ke,q0 as Ve,q8 as Ge,q9 as He}from"./index-CW9WyD-c.js";import{K as Ye}from"./editor-guards-CEHbVbIV.js";import{$ as Ce,q as K,f as Ee,C as wt,a as Je,M as Xe,P as Ze,e as Xt,a3 as Qe,J as ts,a4 as es,g as ss,H as Zt,r as W,D as X,a5 as ot,a6 as is,z as Z,h as as,a7 as mt,a8 as ns,i as bt,a1 as lt,a2 as j,w as $t,j as rs,k as os,n as ls,x as ds}from"./schedules-DuBbsD1E.js";import{C as cs,f as hs,g as Qt,h as yt,d as P,D as dt,e as ct,o as te,j as Wt,t as $,k as De,l as Te,n as Ne,p as ps,q as ee,u as us,v as Bt,x as Lt,y as vs,z as L,A as fs,B as gt,E as Rt,F as Pe,G as gs,H as se,I as ws,J as ms,K as Ae,L as ie,M as bs,N as $s,O as ys,P as ks,Q as xs,R as zs,S as _s,T as ht,U as I,V as ae,W as Os,b as kt,X as ne,Y as Ss,Z as re,_ as xt,$ as oe,a0 as le,a1 as pt,a2 as de,a3 as zt,a4 as B,a5 as Q,a6 as Cs,a7 as Es,a8 as Ds,a9 as ce,aa as Ts,ab as he,ac as pe,ad as Ns,ae as ut,af as Ps,ag as _t,ah as ue,ai as ve,aj as tt,s as As,ak as fe,al as Is,m as Ms,am as Ws}from"./schedule-edit-logic-D_ZF12D6.js";import"./schedules-week-view-BRye1NrU.js";import{l as R}from"./live-BFijSsEH.js";import{a as Ut}from"./devices-BgRJmtmx.js";import{a9 as A,X as Bs,aa as jt,ab as Ie,ac as Me,ad as We,ae as qt,Z as Ls,Y as Be,m as it,a2 as Rs,a3 as Us,af as js,a5 as ge,ag as qs,ah as vt,ai as Fs,aj as Ot,ak as we,al as St,am as Ks,an as Vs,ao as Gs,ap as me,f as Hs,e as Ys,aq as Js,ar as Xs,as as Zs,a7 as be,a8 as Qs,at as ti}from"./schedules-logic-CslOk8K6.js";import{t as n}from"./automation-QBLG-lYZ.js";import{b as ei}from"./bubble-chrome-Cds3oSzW.js";import{a as si}from"./activate-keys-CrBsenYs.js";import{c as Le,b as Ft,s as ft,g as ii,p as $e,i as Ct}from"./schedule-targets-Cw49r1-_.js";import{w as ai,p as ni,g as ri,s as ye,d as oi,c as Et,a as ke,b as xe}from"./automation-ext-dialogs-C30r1z8g.js";import{N as ze,t as li,T as di,w as ci}from"./schedule-create-dialog-3ARksujB.js";import{DEMO_SUN as hi}from"./schedules-mock-D-J4FHA8.js";import{i as Dt,s as Tt}from"./schedule-unknown-C5C0klSp.js";import{a as pi}from"./glass-BuqLa6iM.js";import"./sw-logo-art-PLtEZJxU.js";import"./memo-CyxK7byc.js";import"./confirm-words-hpp482FC.js";import"./sw-chip-choice-DsKeT8EN.js";import"./entity-label-C2RFs_Li.js";import"./automations-JZi0_iz3.js";import"./ha-Zspy5Qc3.js";import"./confirm-dialog-BBQ8_J4J.js";var ui=Object.defineProperty,vi=Object.getOwnPropertyDescriptor,T=(t,e,s,i)=>{for(var a=i>1?void 0:i?vi(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&ui(e,s,a),a};const _e={thermo:nt`<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>`,sun:nt`<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>`,fan:nt`<circle cx="12" cy="12" r="1.6"/><path d="M12 10.4C12 6 9 3.5 6.5 5.2 4.7 6.5 6.5 10 10.6 11.2M13.6 12c4.4 0 6.9 3 5.2 5.5-1.3 1.8-4.8 0-6-4.1M12 13.6C12 18 15 20.5 17.5 18.8c1.8-1.3 0-4.8-4.1-6"/>`,blinds:nt`<path d="M4 4h16M4 8h16M4 12h16M4 16h9M12 16v5"/>`},J=(t,e=14)=>t in _e?r`<svg class="ic" width=${e} height=${e} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${_e[t]}</svg>`:r`<sw-icon .name=${t} size=${e}></sw-icon>`;let C=class extends H{constructor(){super(...arguments),this.rows=[],this.snap=15,this.editable=!1,this.sun=null,this.now=null,this.selected="",this.orientation="horizontal",this.compact=!1,this.sunNote=E("משוער להיום"),this.ghost=null,this.live="",this.drag=null,this.trackW=0,this.ro=null,this.onDown=t=>{if(t.button!==0)return;const e=t.target;if(!this.editable){const u=e.closest(".slot");u?.dataset.key&&this.emit("slot-select",{key:u.dataset.key,row:u.dataset.row??""});return}const s=e.closest(".track");if(!s)return;const i=this.rows.find(u=>u.key===s.dataset.track);if(!i||!i.active||i.readOnly||e.closest(".add"))return;const a=e.closest(".slot"),o=e.closest("[data-handle]");if(t.pointerType==="touch"&&this.vertical&&!o)return;const l=s.getBoundingClientRect(),c=this.minuteAt(t,l);let d;if(a){const u=i.slots.find(S=>S.key===a.dataset.key);if(!u)return;d={kind:o?o.dataset.handle:"move",row:i.key,key:u.key,pointerId:t.pointerId,rect:l,anchor:c,x0:t.clientX,y0:t.clientY,orig:{start:u.start,end:u.end},locked:!!u.locked,point:!!u.point,moved:!1}}else d={kind:"create",row:i.key,key:null,pointerId:t.pointerId,rect:l,anchor:c,x0:t.clientX,y0:t.clientY,orig:null,moved:!1};this.drag=d,t.currentTarget.setPointerCapture(t.pointerId),d.kind!=="move"&&t.preventDefault()},this.onMove=t=>{const e=this.drag;if(!e||t.pointerId!==e.pointerId||!e.moved&&Math.hypot(t.clientX-e.x0,t.clientY-e.y0)<4)return;e.moved=!0;const s=this.rows.find(d=>d.key===e.row);if(!s)return;const i=this.minuteAt(t,e.rect),{spans:a,points:o}=this.spansOf(s),l=this.snap;if(e.kind==="create"){const d=hs(a,e.anchor,i,l);this.ghost=d?{key:null,row:e.row,start:d.start,end:d.end,kind:"create"}:null;return}const c=s.slots.findIndex(d=>d.key===e.key);if(!(c<0||!e.orig||e.locked))if(e.kind==="move"){const d=Qt(a,c,i-e.anchor,l);this.ghost={key:e.key,row:e.row,start:d,end:d+(e.orig.end-e.orig.start),kind:"move",point:e.point}}else{const d=yt(a,o,c,e.kind,i,l,t.altKey);this.ghost=e.kind==="end"?{key:e.key,row:e.row,start:e.orig.start,end:d,kind:"end"}:{key:e.key,row:e.row,start:d,end:e.orig.end,kind:"start"}}},this.onUp=t=>{const e=this.drag;if(!e||t.pointerId!==e.pointerId)return;this.drag=null;const s=this.ghost;if(this.ghost=null,!e.moved){e.kind==="create"?this.emit("slot-create",{row:e.row,from:e.anchor,to:e.anchor+60}):e.key&&this.emit("slot-select",{key:e.key,row:e.row});return}s&&(e.kind==="create"?this.emit("slot-create",{row:e.row,from:s.start,to:s.end}):e.kind==="move"&&e.orig?s.start!==e.orig.start?this.emit("slot-move",{key:e.key,row:e.row,delta:s.start-e.orig.start}):this.emit("slot-select",{key:e.key,row:e.row}):(e.kind==="start"||e.kind==="end")&&this.emit("slot-resize",{key:e.key,row:e.row,edge:e.kind,minute:e.kind==="start"?s.start:s.end,detach:t.altKey}))},this.onCancel=()=>{this.drag=null,this.ghost=null},this.onKey=t=>{const e=t.target.closest(".slot");if(!e)return;const s=e.dataset.key??"",i=e.dataset.row??"",a=this.rows.find(u=>u.key===i),o=a?.slots.find(u=>u.key===s);if(!a||!o)return;if(t.key==="Escape"&&this.drag){this.onCancel();return}const l=this.vertical?["ArrowUp","ArrowDown"]:["ArrowLeft","ArrowRight"],c=this.vertical?["ArrowLeft","ArrowRight"]:["ArrowUp","ArrowDown"],d=t.key==="ArrowRight"||t.key==="ArrowDown";if(t.key==="Enter"||t.key===" ")t.preventDefault(),this.emit("slot-select",{key:s,row:i});else if(l.includes(t.key)){if(t.preventDefault(),!this.editable||a.readOnly||o.locked)return;const u=this.snap*(d?1:-1),{spans:m,points:S}=this.spansOf(a),k=a.slots.findIndex(p=>p.key===s);t.shiftKey&&!o.point?(this.emit("slot-resize",{key:s,row:i,edge:"end",minute:o.end+u,detach:t.altKey}),this.announce(E("סיום {time}",{time:P(yt(m,S,k,"end",o.end+u,this.snap,t.altKey))}))):(t.ctrlKey||t.metaKey)&&!o.point?(this.emit("slot-resize",{key:s,row:i,edge:"start",minute:o.start+u,detach:t.altKey}),this.announce(E("התחלה {time}",{time:P(yt(m,S,k,"start",o.start+u,this.snap,t.altKey))}))):(this.emit("slot-move",{key:s,row:i,delta:u}),this.announce(E("התחלה {time}",{time:P(Qt(m,k,u,this.snap))})))}else if(t.key==="Delete"||t.key==="Backspace")t.preventDefault(),this.editable&&!a.readOnly&&!o.locked&&this.emit("slot-remove",{key:s,row:i});else if(c.includes(t.key))t.preventDefault(),this.focusNeighbour(i,s,d?1:-1,o.start);else if(t.key==="Home"||t.key==="End"){t.preventDefault();const u=a.slots.slice().sort((m,S)=>m.start-S.start);this.focusSlot(i,(t.key==="Home"?u[0]:u[u.length-1]).key)}}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>{const e=this.renderRoot.querySelector(".track")?.clientWidth??0;Math.abs(e-this.trackW)>2&&(this.trackW=e)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null}pinFlips(t){return!t.point||this.vertical||!this.trackW?!1:(dt-t.start)/dt*this.trackW-34<8*t.title.length+22}announce(t){this.live="",requestAnimationFrame(()=>this.live=t)}get vertical(){return this.orientation==="vertical"}pos(t){return`${ct(t)}%`}slotStyle(t,e=t.start,s=t.end){if(t.point)return this.vertical?`top:${this.pos(e)}`:`left:${this.pos(e)}`;const i=ct(Math.max(0,s-e));return this.vertical?`top:${this.pos(e)};height:${i}%`:`left:${this.pos(e)};width:${i}%`}minuteAt(t,e){return this.vertical?te(t.clientY-e.top,e.height):te(t.clientX-e.left,e.width)}spansOf(t){return{spans:t.slots.map(e=>({start:e.start,end:e.end})),points:t.slots.map(e=>!!e.point)}}emit(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}focusSlot(t,e){this.renderRoot.querySelector(`.slot[data-row="${CSS.escape(t)}"][data-key="${CSS.escape(e)}"]`)?.focus()}focusNeighbour(t,e,s,i){const a=this.rows.findIndex(o=>o.key===t);for(let o=a+s;o>=0&&o<this.rows.length;o+=s){const l=this.rows[o];if(!l.active||!l.slots.length)continue;const c=l.slots.find(d=>d.key===e)??l.slots.slice().sort((d,u)=>Math.abs(d.start-i)-Math.abs(u.start-i))[0];this.focusSlot(l.key,c.key);return}}renderSlot(t,e){const s=this.ghost&&this.ghost.key===e.key&&this.drag?.row===t.key,i=["slot",`cat-${e.category}`,e.point?"point":"",e.key===this.selected?"sel":"",s?"dragging":"",e.locked?"locked":"",e.invalid?"invalid":"",e.conflict?"conflict":"",this.pinFlips(e)?"flip":"",e.lowering?"lowering":e.sensitive?"sensitive":""].filter(Boolean).join(" ");return r`<div
      class=${i}
      role="button"
      tabindex="0"
      style=${this.slotStyle(e)}
      data-key=${e.key}
      data-row=${t.key}
      aria-label=${e.aria}
      aria-pressed=${e.key===this.selected?"true":"false"}
      aria-describedby="kbhelp"
      title=${`${e.title} · ${e.timeLabel}`}
    >
      <span class="handle s" data-handle="start"></span>
      <div class="body">
        ${J(e.locked?"lock":e.icon)}
        <span class="txt"><b>${e.title}</b><small><bdi dir="ltr">${e.timeLabel}</bdi></small></span>
        <span class="flags">
          ${e.sunStart||e.sunEnd?r`<span class="flag" title=${E("לפי שמש")}>${J("sun",11)}</span>`:h}
          ${e.lowering?r`<span class="flag warn" title=${E("פותח או מנטרל")}>${J("warning",11)}</span>`:e.sensitive?r`<span class="flag" title=${E("פעולה רגישה")}>${J("shield",11)}</span>`:h}
        </span>
      </div>
      <span class="handle e" data-handle="end"></span>
    </div>`}renderRow(t){const e=["row",t.today?"today":"",t.active?"":"off",t.readOnly?"ro":""].filter(Boolean).join(" "),s=this.ghost,i=!!s&&t.active&&!t.readOnly,a=r`<button class="rowlabel" type="button" @click=${()=>this.emit("row-select",{row:t.key})}><b>${t.label}</b>${t.sub?r`<small>${t.sub}</small>`:h}</button>`;return r`<div class=${e}>
      <div class="track" data-track=${t.key}>
        ${t.active?t.slots.length===0&&this.editable&&!t.readOnly?r`<div class="empty-hint">${E("גררו כדי ליצור משבצת")}</div>`:h:r`<button class="add" type="button" ?disabled=${!this.editable||!!t.readOnly} @click=${()=>this.emit("row-add",{row:t.key})}>${t.addLabel??E("הוספה לתזמון")} ${J("plus",13)}</button>`}
        ${Gt(t.active?t.slots:[],o=>o.key,o=>this.renderSlot(t,o))}
        ${i&&s?r`<div class="ghost ${s.point?"point":""}" style=${this.slotStyle({start:s.start,end:s.end,point:s.point},s.start,s.end)}><span>${P(s.start)}–${P(s.end)}</span></div>`:h}
      </div>
      ${a}
    </div>`}render(){const t=this.sun??Ce,e=this.vertical?Array.from({length:24},(a,o)=>o+1):Array.from({length:13},(a,o)=>o*2),s=[{min:t.sunrise,label:this.vertical?P(t.sunrise):E("זריחה {time}",{time:P(t.sunrise)}),cls:""},{min:t.sunset,label:this.vertical?P(t.sunset):E("שקיעה {time}",{time:P(t.sunset)}),cls:""}],i=a=>this.vertical?`top:${this.pos(a)}`:`left:${this.pos(a)}`;return r`<div class="board">
      <div class="head">
        <div class="axis">
          ${e.map(a=>r`<span class="hour" style=${i(a*60)}>${String(a%24===0&&a>0&&!this.vertical?24:a).padStart(2,"0")}</span>`)}
          ${s.map(a=>r`<span class="mark" style=${i(a.min)} title=${this.sunNote}>${J("sun",11)}${a.label}</span>`)}
          ${this.now!==null?r`<span class="mark now" style=${i(this.now)}>${this.vertical?"":`${E("עכשיו")} `}${P(this.now)}</span>`:h}
        </div>
      </div>
      <div class="tracks" @pointerdown=${this.onDown} @pointermove=${this.onMove} @pointerup=${this.onUp} @pointercancel=${this.onCancel} @keydown=${this.onKey}>
        <div class="overlay" aria-hidden="true">
          <div class="night" style=${this.vertical?`top:0;height:${this.pos(t.sunrise)}`:`left:0;width:${this.pos(t.sunrise)}`}></div>
          <div class="night" style=${this.vertical?`top:${this.pos(t.sunset)};height:${ct(dt-t.sunset)}%`:`left:${this.pos(t.sunset)};width:${ct(dt-t.sunset)}%`}></div>
          ${Array.from({length:23},(a,o)=>o+1).map(a=>r`<div class="grid-line ${a%6===0?"major":""}" style=${i(a*60)}></div>`)}
          <div class="vline" style=${i(t.sunrise)}></div>
          <div class="vline" style=${i(t.sunset)}></div>
          ${this.now!==null?r`<div class="vline now" style=${i(this.now)}></div>`:h}
        </div>
        ${Gt(this.rows,a=>a.key,a=>this.renderRow(a))}
      </div>
    </div>
    <p class="sr" id="kbhelp">${E("חצים: הזזת המשבצת. Shift וחצים: שינוי שעת הסיום. Ctrl וחצים: שינוי שעת ההתחלה. Delete: מחיקה. Enter: בחירה.")}</p>
    <div class="sr" aria-live="polite" role="status">${this.live}</div>`}};C.styles=G`
    :host {
      /* COLOR-LITERAL-A-2480: the dashed marker line of both orientations, written once (the same literal) */
      --sg-vline: rgba(217, 119, 6, 0.7);
      display: block;
      direction: ltr;
      font-size: var(--sw-fs-xs);
      user-select: none;
      -webkit-user-select: none;
      --label-w: 64px;
      --row-h: 46px;
      --axis-h: 22px;
      /* DU1: the slot colours are the product's state tokens (so dark mode and the skins reach the grid); the fills are the same colours at a low share */
      --sc-on: var(--sw-success-text);
      --sc-on-bg: color-mix(in srgb, var(--sw-success) 16%, transparent);
      --sc-off: var(--sw-text-2);
      --sc-off-bg: color-mix(in srgb, var(--sw-text-3) 15%, transparent);
      --sc-level: var(--sw-warning-text);
      --sc-level-bg: color-mix(in srgb, var(--sw-warning) 18%, transparent);
      --sc-climate: var(--sw-accent-text);
      --sc-climate-bg: color-mix(in srgb, var(--sw-accent) 14%, transparent);
      --sc-cover: var(--sw-circuit-6);
      --sc-cover-bg: color-mix(in srgb, var(--sw-circuit-6) 16%, transparent);
      --sc-secure: var(--sw-purple);
      --sc-secure-bg: color-mix(in srgb, var(--sw-purple) 15%, transparent);
      --sc-custom: var(--sw-text-2);
      --sc-custom-bg: color-mix(in srgb, var(--sw-text-2) 12%, transparent);
      --sc-empty: var(--sw-text-3);
      --sc-empty-bg: color-mix(in srgb, var(--sw-text-3) 10%, transparent);
      --sc-night: color-mix(in srgb, var(--sw-text) 4.5%, transparent);
    }
    :host([compact]) {
      --row-h: 32px;
      --label-w: 56px;
    }
    .sr {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    /* ------------------------------------------------------------------ horizontal */
    .board {
      display: flex;
      flex-direction: column;
    }
    .head {
      display: grid;
      grid-template-columns: 1fr var(--label-w);
      block-size: calc(var(--axis-h) + 16px);
    }
    .axis {
      position: relative;
    }
    .hour {
      position: absolute;
      inset-block-end: 2px;
      transform: translateX(-50%);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs);
      font-variant-numeric: tabular-nums;
    }
    .hour:first-child {
      transform: none;
    }
    .mark {
      position: absolute;
      inset-block-start: 0;
      transform: translateX(-50%);
      display: inline-flex;
      align-items: center;
      gap: 3px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-2xs);
      white-space: nowrap;
      direction: rtl;
    }
    .mark.now {
      color: var(--sw-danger);
      font-weight: var(--sw-fw-semibold);
    }
    .tracks {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr var(--label-w);
      align-items: stretch;
      min-inline-size: 0;
    }
    .rowlabel {
      direction: rtl;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: flex-start;
      padding-inline-start: 8px;
      border: 0;
      background: none;
      font: inherit;
      color: var(--sw-text);
      text-align: start;
      cursor: pointer;
      border-radius: var(--sw-r-xs);
      min-inline-size: 0;
    }
    .rowlabel:hover {
      background: var(--sw-surface-3);
    }
    .rowlabel b {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .rowlabel small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs);
    }
    .row.today .rowlabel b,
    .row.today .rowlabel small {
      color: var(--sw-accent-text);
    }
    .row.off .rowlabel b {
      color: var(--sw-text-3);
    }
    .track {
      position: relative;
      block-size: var(--row-h);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      border: 1px solid var(--sw-border);
      overflow: hidden;
      touch-action: pan-y;
      cursor: crosshair;
    }
    :host(:not([editable])) .track,
    .row.ro .track {
      cursor: default;
    }
    .row.off .track {
      background: repeating-linear-gradient(135deg, transparent 0 6px, rgba(148, 163, 184, 0.14) 6px 8px);
      cursor: default;
    }
    .row.ro .track {
      opacity: 0.72;
    }
    .add {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 0;
      background: none;
      font: inherit;
      color: var(--sw-text-2);
      cursor: pointer;
      direction: rtl;
    }
    .add:hover,
    .add:focus-visible {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .empty-hint {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      pointer-events: none;
      direction: rtl;
    }
    .overlay {
      position: absolute;
      inset-block: 0;
      inset-inline: 0 var(--label-w);
      pointer-events: none;
      z-index: 2;
    }
    .night {
      position: absolute;
      inset-block: 0;
      background: var(--sc-night);
    }
    .vline {
      position: absolute;
      inset-block: 0;
      inline-size: 0;
      border-inline-start: 1px dashed var(--sg-vline);
    }
    .vline.now {
      border-inline-start: 2px solid var(--sw-danger);
    }
    .grid-line {
      position: absolute;
      inset-block: 0;
      inline-size: 1px;
      background: rgba(30, 46, 71, 0.06);
    }
    .grid-line.major {
      background: rgba(30, 46, 71, 0.12);
    }
    /* ------------------------------------------------------------------ slots */
    .slot {
      --c: var(--sc-custom);
      --bg: var(--sc-custom-bg);
      position: absolute;
      inset-block: 4px;
      box-sizing: border-box;
      border-radius: var(--sw-r-xs);
      border: 1px solid color-mix(in srgb, var(--c) 45%, transparent);
      border-inline-start: 4px solid var(--c);
      background: var(--bg);
      color: color-mix(in srgb, var(--c) 72%, #000);
      cursor: grab;
      container-type: inline-size;
      display: flex;
      align-items: center;
      z-index: 1;
      outline: none;
      touch-action: pan-y;
    }
    .slot.cat-on {
      --c: var(--sc-on);
      --bg: var(--sc-on-bg);
    }
    .slot.cat-off {
      --c: var(--sc-off);
      --bg: var(--sc-off-bg);
    }
    .slot.cat-level {
      --c: var(--sc-level);
      --bg: var(--sc-level-bg);
    }
    .slot.cat-climate {
      --c: var(--sc-climate);
      --bg: var(--sc-climate-bg);
    }
    .slot.cat-cover {
      --c: var(--sc-cover);
      --bg: var(--sc-cover-bg);
    }
    .slot.cat-secure {
      --c: var(--sc-secure);
      --bg: var(--sc-secure-bg);
    }
    .slot.cat-empty {
      --c: var(--sc-empty);
      --bg: var(--sc-empty-bg);
      border-style: dashed;
    }
    .slot.sel {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
      z-index: 3;
    }
    .slot:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
      z-index: 4;
    }
    .slot.dragging {
      opacity: 0.35;
    }
    .slot.invalid {
      box-shadow: 0 0 0 2px var(--sw-danger);
    }
    .slot.conflict {
      outline: 2px dashed var(--sw-warning);
      outline-offset: 1px;
    }
    /* the marker of a sensitive / lowering slot stays visible on a narrow bar too (the flags inside hide there) */
    .slot.lowering::after,
    .slot.sensitive::after {
      content: '';
      position: absolute;
      inset-block-start: -4px;
      inset-inline-end: -4px;
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--sw-danger);
      border: 2px solid var(--sw-surface);
      z-index: 3;
      pointer-events: none;
    }
    .slot.sensitive::after {
      background: var(--sc-secure);
    }
    .slot.locked {
      cursor: default;
      background-image: repeating-linear-gradient(135deg, transparent 0 5px, rgba(71, 85, 105, 0.1) 5px 7px);
    }
    .slot .body {
      direction: rtl;
      display: flex;
      align-items: center;
      gap: 5px;
      padding-inline: 6px;
      min-inline-size: 0;
      inline-size: 100%;
      overflow: hidden;
      pointer-events: none;
    }
    .slot .txt {
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      line-height: 1.2;
    }
    .slot .txt b {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .slot .txt small {
      font-size: var(--sw-fs-2xs);
      opacity: 0.85;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .slot .flags {
      display: inline-flex;
      gap: 3px;
      margin-inline-start: auto;
      flex: none;
    }
    .slot .flag {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      inline-size: 16px;
      block-size: 16px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--c) 18%, #fff);
      color: var(--c);
    }
    .slot .flag.warn {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
    @container (max-inline-size: 84px) {
      .slot .txt small,
      .slot .flags {
        display: none;
      }
    }
    @container (max-inline-size: 46px) {
      .slot .txt {
        display: none;
      }
      .slot .body {
        justify-content: center;
        padding-inline: 0;
      }
    }
    .handle {
      position: absolute;
      inset-block: 0;
      inline-size: 9px;
      cursor: ew-resize;
      z-index: 2;
      touch-action: none;
    }
    .handle.s {
      inset-inline-start: -4px;
    }
    .handle.e {
      inset-inline-end: -3px;
    }
    .handle::after {
      content: '';
      position: absolute;
      inset-block: 30%;
      inset-inline-start: 4px;
      inline-size: 2px;
      border-radius: 2px;
      background: color-mix(in srgb, var(--c) 55%, transparent);
      opacity: 0;
      transition: opacity var(--sw-t-fast) var(--sw-ease);
    }
    .slot:hover .handle::after,
    .slot.sel .handle::after,
    .slot:focus-visible .handle::after {
      opacity: 1;
    }
    :host(:not([editable])) .handle,
    .row.ro .handle,
    .slot.locked .handle {
      display: none;
    }
    @media (pointer: coarse) {
      .handle {
        inline-size: 18px;
      }
      .handle.s {
        inset-inline-start: -8px;
      }
      .handle.e {
        inset-inline-end: -8px;
      }
    }
    /* a point action: a pin with its label beside it */
    .slot.point {
      border-inline-start-width: 1px;
      border-radius: var(--sw-r-lg);
      inset-block: 8px;
      inline-size: 28px;
      min-inline-size: 28px;
      justify-content: center;
      overflow: visible;
    }
    .slot.point .body {
      padding: 0;
      justify-content: center;
      overflow: visible;
    }
    .slot.point .txt {
      display: flex;
      position: absolute;
      /* physical sides: the bar sits on an LTR axis, its label goes to the later side (the flipped one, near the end of the
         day, to the earlier side) whatever the direction of the text inside */
      left: calc(100% + 5px);
      inline-size: max-content;
      max-inline-size: 240px;
      background: color-mix(in srgb, var(--bg) 70%, var(--sw-surface));
      padding: 1px 6px;
      border-radius: var(--sw-r-xs);
    }
    .slot.point.flip .txt {
      left: auto;
      right: calc(100% + 5px);
    }
    .slot.point .flags {
      display: none;
    }
    .slot.point .handle {
      display: none;
    }
    .ghost {
      position: absolute;
      inset-block: 2px;
      border-radius: var(--sw-r-xs);
      border: 2px dashed var(--sw-accent);
      background: rgba(39, 103, 237, 0.1);
      z-index: 5;
      pointer-events: none;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      box-sizing: border-box;
    }
    .ghost.point {
      inline-size: 28px;
    }
    .ghost span {
      transform: translateY(-115%);
      background: var(--sw-toast-bg);
      color: var(--sw-toast-text);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
      font-size: var(--sw-fs-2xs);
      white-space: nowrap;
      direction: ltr;
      font-variant-numeric: tabular-nums;
    }
    /* ------------------------------------------------------------------ vertical (phone day view) */
    :host([orientation='vertical']) .board {
      display: grid;
      grid-template-columns: 34px 1fr;
      gap: 0;
    }
    :host([orientation='vertical']) .head {
      display: block;
      block-size: auto;
      position: relative;
    }
    :host([orientation='vertical']) .axis {
      position: relative;
      block-size: 100%;
    }
    :host([orientation='vertical']) .hour {
      inset-block-end: auto;
      inset-inline-start: 0;
      transform: translateY(-50%);
      inline-size: 28px;
      text-align: end;
    }
    :host([orientation='vertical']) .hour:first-child {
      transform: none;
    }
    :host([orientation='vertical']) .mark {
      inset-block-start: auto;
      inset-inline: 0 auto;
      inline-size: 32px;
      justify-content: flex-end;
      transform: translateY(-100%);
      font-size: var(--sw-fs-2xs);
    }
    :host([orientation='vertical']) .mark sw-icon,
    :host([orientation='vertical']) .mark svg {
      display: none;
    }
    :host([orientation='vertical']) .tracks {
      flex-direction: row;
      gap: 6px;
      block-size: calc(24 * var(--hour-h, 44px));
    }
    :host([orientation='vertical']) .row {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-inline-size: 0;
    }
    :host([orientation='vertical']) .rowlabel {
      display: none;
    }
    :host([orientation='vertical']) .track {
      flex: 1;
      block-size: auto;
      touch-action: auto;
    }
    :host([orientation='vertical']) .overlay {
      inset: 0;
      inset-block-start: 0;
    }
    :host([orientation='vertical']) .grid-line {
      inset-block: auto;
      inset-inline: 0;
      inline-size: auto;
      block-size: 1px;
    }
    :host([orientation='vertical']) .vline {
      inset-block: auto;
      inset-inline: 0;
      inline-size: auto;
      block-size: 0;
      border-inline-start: 0;
      border-block-start: 1px dashed var(--sg-vline);
    }
    :host([orientation='vertical']) .vline.now {
      border-block-start: 2px solid var(--sw-danger);
    }
    :host([orientation='vertical']) .night {
      inset-block: auto;
      inset-inline: 0;
    }
    :host([orientation='vertical']) .slot {
      inset-block: auto;
      inset-inline: 6px;
      border-inline-start-width: 1px;
      border-block-start: 4px solid var(--c);
      touch-action: auto;
      align-items: flex-start;
    }
    :host([orientation='vertical']) .slot .body {
      padding-block: 4px;
      align-items: flex-start;
    }
    :host([orientation='vertical']) .handle {
      inset-block: auto;
      inset-inline: 0;
      inline-size: auto;
      block-size: 16px;
      cursor: ns-resize;
    }
    :host([orientation='vertical']) .handle.s {
      inset-block-start: -8px;
      inset-inline-start: 0;
    }
    :host([orientation='vertical']) .handle.e {
      inset-block-end: -8px;
      inset-inline-end: 0;
    }
    :host([orientation='vertical']) .handle::after {
      inset-block: 7px auto;
      inset-inline: 30%;
      inline-size: auto;
      block-size: 2px;
    }
    :host([orientation='vertical']) .slot.point {
      inline-size: auto;
      min-inline-size: 0;
      block-size: 28px;
      min-block-size: 28px;
      inset-inline: 6px;
      border-radius: var(--sw-r-lg);
      justify-content: flex-start;
    }
    :host([orientation='vertical']) .slot.point .body {
      justify-content: flex-start;
      padding-inline: 8px;
    }
    :host([orientation='vertical']) .slot.point .txt {
      position: static;
      inline-size: auto;
      background: none;
      padding: 0;
      flex-direction: row;
      gap: 6px;
      align-items: center;
    }
    :host([orientation='vertical']) .ghost {
      inset-block: auto;
      inset-inline: 6px;
    }
    :host([orientation='vertical']) .ghost span {
      transform: none;
      align-self: center;
    }
    :host([orientation='vertical']) .empty-hint {
      align-items: start;
      padding-block-start: 30%;
    }
    @media (prefers-reduced-motion: reduce) {
      .handle::after {
        transition: none;
      }
    }
  `;T([f({attribute:!1})],C.prototype,"rows",2);T([f({type:Number})],C.prototype,"snap",2);T([f({type:Boolean,reflect:!0})],C.prototype,"editable",2);T([f({attribute:!1})],C.prototype,"sun",2);T([f({type:Number})],C.prototype,"now",2);T([f()],C.prototype,"selected",2);T([f({reflect:!0})],C.prototype,"orientation",2);T([f({type:Boolean,reflect:!0})],C.prototype,"compact",2);T([f()],C.prototype,"sunNote",2);T([v()],C.prototype,"ghost",2);T([v()],C.prototype,"live",2);T([v()],C.prototype,"trackW",2);C=T([Y("sw-schedule-grid")],C);const fi=["on","off","level","climate","cover","secure"].map(t=>({cat:t,label:cs[t]}));var gi=Object.defineProperty,wi=Object.getOwnPropertyDescriptor,at=(t,e,s,i)=>{for(var a=i>1?void 0:i?wi(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&gi(e,s,a),a};let V=class extends H{constructor(){super(...arguments),this.value=null,this.now=null,this.required=!1,this.readonly=!1}set(t){this.dispatchEvent(new CustomEvent("wish-change",{detail:{value:t},bubbles:!0,composed:!0}))}select(t,e,s,i,a,o){return r`<sw-field label=${e}>
      <select data-air=${t} ?disabled=${this.readonly} @change=${l=>o(l.target.value)}>
        <option value="" .selected=${R(!s)}>${i}</option>
        ${a.map(l=>r`<option value=${l.value} .selected=${R(l.value===s)}>${l.label}</option>`)}
      </select></sw-field>`}render(){const t=this.value,e=this.now?.climate??null,s=e?.count??0,i=Wt(e?.fan_modes??[],s,t?.fan_mode??null,a=>Ut("fan",a));return r`<div class="row">
        ${this.select("mode",$("מצב המזגנים"),t?.hvac_mode??"",this.required?$("בוחרים מצב"):$("ללא שינוי"),Wt(e?.modes??[],s,t?.hvac_mode??null,a=>Ut("hvac",a)),a=>this.set(De(t,a)))}
        ${t&&Te(t.hvac_mode)&&(!e||e.temperature_count||t.temperature!==null)?r`<sw-field label=${$("טמפרטורה")} unit="°"><input data-air="temperature" type="number" inputmode="decimal" min=${e?.min_temp??5} max=${e?.max_temp??35} step=${e?.step??1}
              placeholder=${$("ללא שינוי")} ?disabled=${this.readonly} .value=${R(t.temperature===null?"":String(t.temperature))} @change=${a=>{const o=Ne(a.target.value,e);this.set({...t,temperature:o}),this.requestUpdate()}} /></sw-field>`:h}
        ${t&&i.length?this.select("fan",$("מהירות מאוורר"),t.fan_mode??"",$("ללא שינוי"),i,a=>this.set({...t,fan_mode:a||null})):h}
      </div>
      <div role="status">${ps(this.now,t).map(a=>r`<div class="note" data-air-note>${a}</div>`)}</div>`}};V.styles=G`
    :host {
      display: block;
    }
    /* the look of the fields above them in the hour's panel (schedule-slot-panel) */
    .row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      gap: var(--sw-s-3);
      align-items: end;
      max-inline-size: 720px;
    }
    sw-field::part(label) {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    select,
    input {
      min-block-size: var(--sw-touch);
    }
    @media (max-width: 1100px), (pointer: coarse) {
      select,
      input {
        min-block-size: var(--sw-touch-desktop);
      }
    }
    .note {
      margin-block-start: var(--sw-s-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
  `;at([f({attribute:!1})],V.prototype,"value",2);at([f({attribute:!1})],V.prototype,"now",2);at([f({type:Boolean})],V.prototype,"required",2);at([f({type:Boolean})],V.prototype,"readonly",2);V=at([Y("schedule-air-fields")],V);var mi=Object.defineProperty,bi=Object.getOwnPropertyDescriptor,_=(t,e,s,i)=>{for(var a=i>1?void 0:i?bi(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&mi(e,s,a),a};const Oe=new Set(["cover.stop_cover","cover.set_cover_tilt_position","cover.open_cover_tilt","cover.close_cover_tilt","climate.set_fan_mode","climate.set_preset_mode","climate.set_swing_mode","climate.set_humidity","fan.set_percentage"]),$i={brightness:n("בהירות"),brightness_pct:n("בהירות"),position:n("מיקום"),tilt_position:n("הטיה"),temperature:n("טמפרטורה"),hvac_mode:n("מצב פעולה"),percentage:n("עוצמה"),fan_mode:n("מצב מאוורר"),preset_mode:n("מצב מוגדר"),swing_mode:n("מצב נדנוד"),humidity:n("לחות"),mode:n("מצב"),value:n("ערך"),option:n("אפשרות")},yi={cool:n("קירור"),heat:n("חימום"),heat_cool:n("אוטומטי"),auto:n("אוטומטי"),dry:n("ייבוש"),fan_only:n("מאוורר"),off:n("כבוי")},ki={fixed:n("שעה קבועה"),sunrise:n("זריחה"),sunset:n("שקיעה"),end:n("סוף היום"),none:n("ללא (פעולה חד־פעמית)")};let x=class extends H{constructor(){super(...arguments),this.slotData=null,this.index=0,this.count=0,this.meta=new Map,this.entityIds=[],this.onPlace="",this.kinds=[],this.who=null,this.allowNegativeSun=!1,this.readOnly=!1,this.locked=[],this.errors=[],this.paired=!1,this.canPair=!1,this.canCopyDays=!0}change(t){this.dispatchEvent(new CustomEvent("slot-change",{detail:{slot:t},bubbles:!0,composed:!0}))}fire(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}setTime(t,e){const s=this.slotData;if(!s)return;const i=ee(t==="start"?s.start:s.stop,t==="stop");let a={...i,...e};e.kind&&e.kind!==i.kind&&e.kind==="fixed"&&i.kind!=="fixed"&&(a={...a,time:t==="stop"?this.nextTime(s.start):"08:00"}),a.offset<0&&!this.allowNegativeSun&&(a={...a,offset:0});const o=us(a);this.change(t==="start"?{...s,start:o??s.start}:{...s,stop:o})}nextTime(t){const e=/^(\d{2}):(\d{2})/.exec(t);if(!e)return"09:00";const s=Math.min(1439,Number(e[1])*60+Number(e[2])+60);return`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}timeField(t){const e=this.slotData,s=ee(t==="start"?e.start:e.stop,t==="stop"),i=t==="start"?["fixed","sunrise","sunset"]:["fixed","sunrise","sunset","end","none"],a=`${t}-${e.uid}`;return r`<div class="f">
      <label for=${a}>${t==="start"?n("משעה (רגע הביצוע)"):n("עד שעה (סוף חלון)")}</label>
      <select id=${a} ?disabled=${this.readOnly} data-time-kind=${t} @change=${o=>this.setTime(t,{kind:o.target.value})}>
        ${i.map(o=>r`<option value=${o} ?selected=${s.kind===o}>${ki[o]}</option>`)}
      </select>
      ${s.kind==="fixed"?r`<input type="time" lang=${At()} step="60" ?disabled=${this.readOnly} data-time=${t} aria-label=${t==="start"?n("שעת התחלה"):n("שעת סיום")} .value=${s.time} @change=${o=>o.target.value&&this.setTime(t,{time:o.target.value})} />`:s.kind==="sunrise"||s.kind==="sunset"?r`<div class="pair">
              <input type="number" min=${this.allowNegativeSun?-720:0} max="720" step="5" ?disabled=${this.readOnly} data-offset=${t} aria-label=${s.kind==="sunrise"?n("דקות אחרי הזריחה"):n("דקות אחרי השקיעה")} .value=${String(s.offset)} @change=${o=>this.setTime(t,{offset:Number(o.target.value)||0})} />
              <span class="unit">${n("דקות אחרי")}</span>
            </div>`:h}
    </div>`}updateGroup(t,e,s){const i=this.slotData;i&&this.change({...i,actions:Bt(i.actions,t,e,s)})}onService(t,e){const s=t.entities.find(o=>!!o),i=s?this.meta.get(s):void 0,a=i?.actions.find(o=>o.service===e)?.args??[];this.updateGroup(t,e,Lt(a,i))}removeEntity(t){const e=this.slotData;!e||!t||this.change({...e,actions:vs(e.actions,t)})}addEntity(t){const e=this.slotData,s=this.meta.get(t);if(!e||!s)return;const i=L(e.actions);let a=null;for(const o of i){const l=e.actions.find(c=>c.entity_id===o.entities[0]);if(l&&(a=fs(l,s),a))break}a??=s.actions[0]?{service:s.actions[0].service,entity_id:t,data:Lt(s.actions[0].args,s)}:null,a&&this.change({...e,actions:[...e.actions,a]})}setArg(t,e,s){const i={...t.data};s===void 0||s===""||typeof s=="number"&&Number.isNaN(s)?delete i[e]:i[e]=s,this.updateGroup(t,t.service,i)}setVar(t,e,s){const i={...t.data.variables??{}};s===void 0||s===""||typeof s=="number"&&Number.isNaN(s)?delete i[e]:i[e]=s;const a={...t.data};Object.keys(i).length?a.variables=i:delete a.variables,this.updateGroup(t,t.service,a)}renderVars(t,e){const s=this.readOnly,i=t.data.variables??{};return r`<div class="vars" data-arg="variables">
      <span class="lbl">${e.label??n("משתני הסקריפט")}</span>
      ${(e.fields??[]).map(a=>{const o=i[a.name],l=`${t.key}:var:${a.name}`,c=`${a.label??a.name}${a.required?" *":""}`;return a.type==="bool"?r`<label class="pair" data-var=${a.name}><sw-toggle size="sm" labelHidden in-label label=${c} ?disabled=${s} .checked=${o===!0} @change=${d=>this.setVar(t,a.name,It(d))}></sw-toggle>${c}</label>`:a.choices&&a.choices.length?r`<div class="arg" data-var=${a.name}><label for=${l}>${c}</label>
            <select id=${l} ?disabled=${s} @change=${d=>this.setVar(t,a.name,d.target.value)}>
              ${a.required?h:r`<option value="" ?selected=${o===void 0}>${n("ללא")}</option>`}
              ${a.choices.map(d=>r`<option value=${d} ?selected=${o===d}>${d}</option>`)}
            </select></div>`:a.type==="int"||a.type==="float"?r`<div class="arg" data-var=${a.name}><label for=${l}>${c}</label>
            <div class="row"><input id=${l} type="number" step=${a.step??(a.type==="int"?1:.5)} min=${a.min??h} max=${a.max??h} ?disabled=${s} .value=${o===void 0?"":String(o)}
              @change=${d=>this.setVar(t,a.name,d.target.value===""?void 0:Number(d.target.value))} /><span class="unit">${a.unit??""}</span></div></div>`:r`<div class="arg" data-var=${a.name}><label for=${l}>${c}</label>
          <input id=${l} type="text" maxlength=${a.max??200} ?disabled=${s} .value=${o===void 0?"":String(o)} @change=${d=>this.setVar(t,a.name,d.target.value)} /></div>`})}
    </div>`}renderArg(t,e){if(e.type==="vars")return this.renderVars(t,e);const s=this.readOnly,i=t.data[e.name],a=e.label??$i[e.name]??e.name,o=`${t.key}:${e.name}`;if(e.name==="brightness_pct"&&t.data.brightness_pct===void 0)return h;if(e.name==="brightness"&&t.data.brightness_pct!==void 0)return h;if(e.name==="brightness"||e.name==="brightness_pct"){const l=e.name==="brightness",c=typeof i=="number"?l?Math.round(i/255*100):i:null,d=u=>this.setArg(t,e.name,l?Math.round(u/100*255):u);return r`<div class="arg" data-arg=${e.name}>
        <span class="lbl">${a}</span>
        ${c===null?r`<div class="row"><sw-button size="sm" ?disabled=${s} @click=${()=>d(80)}>${n("הגדרת בהירות")}</sw-button></div>`:r`<div class="row">
              <input type="range" min="1" max="100" step="1" ?disabled=${s} aria-label=${a} .value=${String(c)} @input=${u=>d(Number(u.target.value))} />
              <input type="number" min="1" max="100" ?disabled=${s} aria-label=${n("{label} באחוזים",{label:a})} .value=${String(c)} @change=${u=>d(Math.min(100,Math.max(1,Number(u.target.value)||1)))} />
              <span class="unit">%</span>
              ${s?h:r`<sw-button size="sm" variant="ghost" iconOnly icon="close" label=${n("ללא בהירות")} @click=${()=>this.setArg(t,e.name,void 0)}></sw-button>`}
            </div>`}
      </div>`}if(e.choices&&e.choices.length)return r`<div class="arg" data-arg=${e.name}>
        <label for=${o}>${a}</label>
        <select id=${o} ?disabled=${s} @change=${l=>this.setArg(t,e.name,l.target.value)}>
          ${e.required?h:r`<option value="" ?selected=${i===void 0}>${n("ללא שינוי")}</option>`}
          ${e.choices.map(l=>r`<option value=${l} ?selected=${i===l}>${e.name==="hvac_mode"?yi[l]??l:l}</option>`)}
        </select>
      </div>`;if(e.type==="bool")return r`<div class="arg" data-arg=${e.name}>
        <label class="pair"><sw-toggle size="sm" labelHidden in-label label=${a} ?disabled=${s} .checked=${i===!0} @change=${l=>this.setArg(t,e.name,It(l))}></sw-toggle>${a}</label>
      </div>`;if(e.type==="int"&&e.min!==void 0&&e.max!==void 0){if(!e.required&&typeof i!="number")return r`<div class="arg" data-arg=${e.name}>
          <span class="lbl">${a}</span>
          <div class="row"><sw-button size="sm" ?disabled=${s} @click=${()=>this.setArg(t,e.name,Math.min(e.max,Math.max(e.min,50)))}>${n("הגדרת {label}",{label:a})}</sw-button></div>
        </div>`;const l=typeof i=="number"?i:e.min;return r`<div class="arg" data-arg=${e.name}>
        <label for=${o}>${a}</label>
        <div class="row">
          <input id=${o} type="range" min=${e.min} max=${e.max} step="1" ?disabled=${s} .value=${String(l)} @input=${c=>this.setArg(t,e.name,Number(c.target.value))} />
          <input type="number" min=${e.min} max=${e.max} ?disabled=${s} aria-label=${a} .value=${String(l)} @change=${c=>this.setArg(t,e.name,Number(c.target.value))} />
          <span class="unit">${e.name==="position"||e.name==="tilt_position"||e.name==="percentage"?"%":""}</span>
          ${s||e.required?h:r`<sw-button size="sm" variant="ghost" iconOnly icon="close" label=${n("ללא {label}",{label:a})} @click=${()=>this.setArg(t,e.name,void 0)}></sw-button>`}
        </div>
      </div>`}return e.type==="int"||e.type==="float"?r`<div class="arg" data-arg=${e.name}>
        <label for=${o}>${a}</label>
        <div class="row">
          <input id=${o} type="number" step=${e.step??(e.type==="float"&&e.name!=="temperature"?"0.5":"1")} min=${e.min??h} max=${e.max??h} ?disabled=${s} .value=${i===void 0?"":String(i)} @change=${l=>this.setArg(t,e.name,l.target.value===""?void 0:Number(l.target.value))} />
          <span class="unit">${e.name==="temperature"?"°":""}</span>
        </div>
      </div>`:r`<div class="arg" data-arg=${e.name}>
      <label for=${o}>${a}</label>
      <input id=${o} type="text" ?disabled=${s} .value=${i===void 0?"":String(i)} @change=${l=>this.setArg(t,e.name,l.target.value)} />
    </div>`}renderGroup(t,e){const s=t.entities.find(m=>!!m),a=(s?this.meta.get(s):void 0)?.actions??[],o=a.find(m=>m.service===t.service)?.args??[],l=a.filter(m=>!Oe.has(m.service)),c=a.filter(m=>Oe.has(m.service)),d=a.some(m=>m.service===t.service),u=`svc-${this.slotData?.uid}-${e}`;return r`<div class="group" data-action-group=${e}>
      <div class="ents">
        ${t.entities.map(m=>r`<span class="ent">${m?this.meta.get(m)?.name??m:n("ללא התקן")}${this.readOnly||!m?h:r`<button type="button" aria-label=${n("הסרת {name} מהפעולה",{name:this.meta.get(m)?.name??m})} @click=${()=>this.removeEntity(m)}><sw-icon name="close" size="12"></sw-icon></button>`}</span>`)}
      </div>
      <div class="f">
        <label for=${u}>${n("פעולה")}</label>
        <select id=${u} ?disabled=${this.readOnly||!a.length} data-service @change=${m=>this.onService(t,m.target.value)}>
          ${d||!a.length?h:r`<option value=${t.service} selected>${K({service:t.service})}</option>`}
          ${a.length?h:r`<option value=${t.service} selected>${K({service:t.service,data:t.data})}</option>`}
          ${l.map(m=>r`<option value=${m.service} ?selected=${m.service===t.service}>${gt(m.service,m.label)}</option>`)}
          ${c.length?r`<optgroup label=${n("מתקדם")}>${c.map(m=>r`<option value=${m.service} ?selected=${m.service===t.service}>${gt(m.service,m.label)}</option>`)}</optgroup>`:h}
        </select>
      </div>
      ${o.map(m=>this.renderArg(t,m))}
    </div>`}renderTurn(t){const e=this.kinds.map(a=>a.value),s=A(t),i=Bs(e,this.kinds);return r`<div data-slot-turn><sw-segmented label=${n("פעולה")} value=${s} ?disabled=${this.readOnly}
        .options=${["on","off"].map(a=>({value:a,label:Ie(a),disabled:a==="on"&&s!=="on"&&jt(e,this.kinds),attrs:{"data-turn":a}}))}
        @change=${a=>this.change({...t,turn:a.detail.value==="on"?"on":"off"})}></sw-segmented>
      ${i?r`<div class="unit" data-turn-note>${i}</div>`:h}</div>
      ${s==="on"&&e.includes("climate")?r`<schedule-air-fields .value=${t.climate??null} .now=${this.who} ?required=${Me(e,this.kinds)} ?readonly=${this.readOnly}
            @wish-change=${a=>this.change({...t,turn:"on",climate:a.detail.value})}></schedule-air-fields>`:h}`}render(){const t=this.slotData;if(!t)return h;const e=L(t.actions),s=t.actions.some(c=>Rt(c,c.entity_id?this.meta.get(c.entity_id)?.class??null:null,c.entity_id?this.meta.get(c.entity_id):void 0)),i=t.actions.some(c=>{const d=c.entity_id?this.meta.get(c.entity_id):void 0;return Pe(c,d?.class??null,d?.actions)}),a=new Set(t.actions.map(c=>c.entity_id)),o=this.entityIds.filter(c=>!a.has(c)&&this.meta.has(c)),l=(t.stop??"")!==""&&t.stop!=="00:00:00";return r`<section class="panel" aria-label=${n("עריכת משבצת")} data-slot-panel>
      <header>
        <div class="ttl">
          <span class="top"><h3>${n("משבצת {n} מתוך {count}",{n:this.index+1,count:this.count})}</h3><sw-schedule-markers .sensitive=${s} .lowering=${i}></sw-schedule-markers></span>
          <span class="sum">${this.onPlace?`${We(A(t),this.kinds.some(c=>c.value==="climate")?t.climate:null)} · ${this.onPlace}`:gs(t,this.meta)}</span>
        </div>
        <div class="tools">
          ${this.readOnly?h:r`
                ${this.canCopyDays?r`<sw-button size="sm" icon="calendar" data-slot-copy-days @click=${()=>this.fire("slot-copy-days")}>${n("העתקה לימים…")}</sw-button>`:h}
                <sw-button size="sm" icon="layers" data-slot-duplicate @click=${()=>this.fire("slot-duplicate")}>${n("שכפול")}</sw-button>
                <sw-button size="sm" variant="danger" icon="trash" data-slot-delete @click=${()=>this.fire("slot-delete")}>${n("מחיקה")}</sw-button>
              `}
          <sw-button size="sm" variant="ghost" iconOnly icon="close" label=${n("סגירת העריכה")} @click=${()=>this.fire("slot-close")}></sw-button>
        </div>
      </header>
      ${this.locked.length?r`<div class="lockmsg" data-slot-locked><sw-icon name="lock" size="16"></sw-icon><div>${this.locked.map(c=>r`<div>${c.message}</div>`)}<div><b>${n("לעריכה")}:</b> ${n("ברכיב התזמונים המקורי.")}</div></div></div>`:r`
            <div class="fields">
              ${this.timeField("start")} ${this.timeField("stop")}
              <div class="groups">
                ${this.onPlace?this.renderTurn(t):e.length?e.map((c,d)=>this.renderGroup(c,d)):r`<div class="empty" data-slot-empty><sw-icon name="info" size="16"></sw-icon>${n('בחרו פעולה: הוסיפו התקנים לתזמון בכפתור "בחירת התקנים".')}</div>`}
                ${!this.readOnly&&o.length?r`<select class="add-ent" aria-label=${n("הוספת התקן לפעולה")} data-add-entity @change=${c=>{const d=c.target;d.value&&this.addEntity(d.value),d.value=""}}>
                      <option value="">${n("הוספת התקן למשבצת…")}</option>
                      ${o.map(c=>r`<option value=${c}>${this.meta.get(c)?.name??c}</option>`)}
                    </select>`:h}
              </div>
            </div>
            ${this.errors.length?r`<ul class="errs" role="status" data-slot-errors>${this.errors.map(c=>r`<li><sw-icon name="warning" size="14"></sw-icon><span>${c.message}</span></li>`)}</ul>`:h}
            ${this.canPair||this.paired?r`<div class="off">
                  <sw-toggle .checked=${this.paired} ?disabled=${this.readOnly||!this.paired&&!l} label=${n("כיבוי בסיום החלון")} @change=${c=>this.fire("pair-off",{on:c.detail.checked})}></sw-toggle>
                  <span class="unit">${l||this.paired?n("מוסיף משבצת כיבוי בשעת הסיום"):n("נדרשת שעת סיום קבועה")}</span>
                </div>`:h}
          `}
    </section>`}};x.styles=G`
    :host {
      display: block;
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    /* SCHED-POLISH-2331: the header reads like the editor's side panel (R5-DEVICES-297): a heading in the heading ink, the summary
       under it, the slot's actions grouped at the end (they wrap below the title on a narrow card instead of crowding it) */
    header {
      display: flex;
      align-items: flex-start;
      gap: 8px 12px;
      flex-wrap: wrap;
    }
    .ttl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1 1 260px;
      min-inline-size: 0;
    }
    .ttl .top {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.01em;
    }
    .sum {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      overflow-wrap: anywhere;
    }
    .tools {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
      align-items: start;
    }
    .f {
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-inline-size: 0;
    }
    .f > label,
    .lbl,
    .arg > label {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-semibold);
    }
    .pair {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .pair input {
      inline-size: 96px;
      flex: none;
    }
    .pair .unit {
      white-space: nowrap;
    }
    input,
    select {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: 36px;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    input:focus,
    select:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    input[type='time'],
    input[type='number'] {
      font-variant-numeric: tabular-nums;
    }
    input[type='range'] {
      padding: 0;
      min-block-size: 24px;
      accent-color: var(--sw-accent);
    }
    input[type='time'],
    input[type='number'] {
      direction: ltr;
      text-align: start;
    }
    input[disabled],
    select[disabled] {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .groups {
      display: flex;
      flex-direction: column;
      gap: 10px;
      grid-column: 1 / -1;
    }
    .group {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      padding: 12px 14px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 10px;
      background: var(--sw-surface-2);
    }
    .ents {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .ent {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-block-size: 28px;
      padding-block: 2px;
      padding-inline: 10px 4px;
      font-weight: var(--sw-fw-medium);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      border: 1px solid var(--sw-border-strong);
      font-size: var(--sw-fs-sm);
    }
    .ent button {
      display: grid;
      place-items: center;
      inline-size: 24px;
      block-size: 24px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .ent button:hover {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    .ent button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .arg {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .vars {
      grid-column: 1 / -1;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 10px;
      align-items: end;
    }
    .vars > .lbl {
      grid-column: 1 / -1;
    }
    .arg .row {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .arg .row input[type='number'] {
      inline-size: 84px;
      flex: none;
    }
    .unit {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .lockmsg {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    .lockmsg sw-icon {
      margin-block-start: 1px;
    }
    .errs {
      margin: 0;
      padding: 10px 12px;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
      border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .errs li {
      display: flex;
      gap: 6px;
      align-items: flex-start;
    }
    .errs sw-icon {
      flex: none;
      margin-block-start: 2px;
    }
    .off {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      border-block-start: 1px solid var(--sw-border);
      padding-block-start: 12px;
      font-size: var(--sw-fs-sm);
    }
    .off b {
      font-weight: var(--sw-fw-semibold);
    }
    .add-ent {
      max-inline-size: 260px;
    }
    .empty {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 12px 14px;
      border: 1px dashed var(--sw-border-strong);
      border-radius: var(--sw-r-lg);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    /* mobile-native: a finger needs 44 px; the mouse keeps the denser 36 */
    @media (pointer: coarse) {
      input:not([type='range']),
      select {
        min-block-size: 44px;
      }
      .ent button {
        inline-size: 32px;
        block-size: 32px;
      }
    }
    @media (max-width: 640px) {
      .tools {
        inline-size: 100%;
      }
      .add-ent {
        max-inline-size: none;
      }
      .pair input {
        flex: 1;
      }
    }
  `;_([f({attribute:!1})],x.prototype,"slotData",2);_([f({type:Number})],x.prototype,"index",2);_([f({type:Number})],x.prototype,"count",2);_([f({attribute:!1})],x.prototype,"meta",2);_([f({attribute:!1})],x.prototype,"entityIds",2);_([f()],x.prototype,"onPlace",2);_([f({attribute:!1})],x.prototype,"kinds",2);_([f({attribute:!1})],x.prototype,"who",2);_([f({type:Boolean})],x.prototype,"allowNegativeSun",2);_([f({type:Boolean})],x.prototype,"readOnly",2);_([f({attribute:!1})],x.prototype,"locked",2);_([f({attribute:!1})],x.prototype,"errors",2);_([f({type:Boolean})],x.prototype,"paired",2);_([f({type:Boolean})],x.prototype,"canPair",2);_([f({type:Boolean})],x.prototype,"canCopyDays",2);x=_([Y("schedule-slot-panel")],x);var xi=Object.defineProperty,zi=Object.getOwnPropertyDescriptor,O=(t,e,s,i)=>{for(var a=i>1?void 0:i?zi(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&xi(e,s,a),a};const _i={cool:n("קירור"),heat:n("חימום"),heat_cool:n("אוטומטי"),auto:n("אוטומטי"),dry:n("ייבוש"),fan_only:n("מאוורר")},Nt=new Set(["cover.stop_cover","cover.set_cover_tilt_position","climate.set_fan_mode","climate.set_preset_mode","fan.set_percentage"]);let z=class extends H{constructor(){super(...arguments),this.bubbleSkin=new je(this),this.slots=[],this.meta=new Map,this.sun=null,this.snap=15,this.allowNegativeSun=!1,this.readOnly=!1,this.selected="",this.lockedUids={},this.errorsByUid={},this.nextByUid={},this.onPlace="",this.offOnly=!1,this.air=null,this.pairOf=()=>null,this.cellError=null}fire(t,e){this.dispatchEvent(new CustomEvent(t,{detail:e,bubbles:!0,composed:!0}))}commit(t,e,s){const i=this.slots.findIndex(l=>l.uid===t.uid),a=e==="from"?se(t.start):se(t.stop,!0);if(s.trim()===a){this.cellError=null;return}const o=ws(this.slots,i,e,s,{step:this.snap,sun:this.sun,allowNegativeSun:this.allowNegativeSun});if("error"in o){this.cellError={uid:t.uid,field:e,message:o.error};return}this.cellError=null,this.fire("slots-change",{slots:o.slots,uid:t.uid})}setService(t,e){const s=L(t.actions)[0];if(!s)return;const i=s.entities.find(l=>!!l),a=i?this.meta.get(i):void 0,o=a?.actions.find(l=>l.service===e)?.args??[];this.fire("slot-change",{slot:{...t,actions:Bt(t.actions,s,e,Lt(o,a))}})}renderTurn(t,e,s){const i=A(t);return r`<sw-field><select ?disabled=${e} data-cell="turn" aria-label=${n("פעולה, משבצת {n}",{n:s})} @click=${a=>a.stopPropagation()}
      @change=${a=>this.fire("slot-change",{slot:{...t,turn:a.target.value==="on"?"on":"off"}})}>
      ${["on","off"].map(a=>r`<option value=${a} .selected=${R(a===i)} ?disabled=${a==="on"&&this.offOnly}>${Ie(a)}</option>`)}
    </select></sw-field>`}renderAir(t,e,s){const i=t.climate??null,a=s.now?.climate??null,o=l=>this.fire("slot-change",{slot:{...t,turn:"on",climate:l}});return r`<div class="val"><sw-field><select ?disabled=${e} data-cell="air-mode" aria-label=${n("מצב פעולה")} @change=${l=>o(De(i,l.target.value))}>
        <option value="" .selected=${R(!i)}>${s.required?n("בחרו פעולה"):n("ללא שינוי")}</option>
        ${Wt(a?.modes??[],a?.count??0,i?.hvac_mode??null,l=>Ut("hvac",l)).map(l=>r`<option value=${l.value} .selected=${R(l.value===i?.hvac_mode)}>${l.label}</option>`)}
      </select></sw-field>${i&&Te(i.hvac_mode)?r`<input class="num" type="number" step=${a?.step??1} min=${a?.min_temp??5} max=${a?.max_temp??35} ?disabled=${e} data-cell="air-temperature" aria-label=${n("טמפרטורה")} .value=${i.temperature===null?"":String(i.temperature)}
            @change=${l=>{const c=l.target,d=Ne(c.value,a);c.value=d===null?"":String(d),o({...i,temperature:d})}} /><span class="unit">°</span>`:h}</div>`}setArg(t,e,s){const i=L(t.actions)[0];if(!i)return;const a={...i.data};s===void 0||s===""||typeof s=="number"&&Number.isNaN(s)?delete a[e]:a[e]=s,this.fire("slot-change",{slot:{...t,actions:Bt(t.actions,i,i.service,a)}})}renderValue(t,e){const s=L(t.actions)[0];if(!s)return r`<span class="unit">—</span>`;const i=s.data,a=s.entities.find(c=>!!c),o=(a?this.meta.get(a):void 0)?.actions.find(c=>c.service===s.service)?.args??[],l=[];for(const c of o){const d=i[c.name];if(c.name==="hvac_mode"&&c.choices?.length)l.push(r`<select ?disabled=${e} aria-label=${n("מצב פעולה")} @change=${u=>this.setArg(t,"hvac_mode",u.target.value)}>
          ${c.required?h:r`<option value="" ?selected=${d===void 0}>${n("ללא שינוי")}</option>`}
          ${c.choices.map(u=>r`<option value=${u} ?selected=${d===u}>${_i[u]??u}</option>`)}
        </select>`);else if(c.name==="temperature")l.push(r`<input class="num" type="number" step="0.5" min=${c.min??h} max=${c.max??h} ?disabled=${e} aria-label=${n("טמפרטורה")} .value=${d===void 0?"":String(d)} @change=${u=>this.setArg(t,"temperature",u.target.value===""?void 0:Number(u.target.value))} /><span class="unit">°</span>`);else if(c.name==="brightness"||c.name==="brightness_pct"){if(c.name==="brightness_pct"&&i.brightness_pct===void 0||c.name==="brightness"&&i.brightness_pct!==void 0)continue;const u=c.name==="brightness",m=typeof d=="number"?u?Math.round(d/255*100):d:"";l.push(r`<input class="num" type="number" min="1" max="100" placeholder=${n("בהירות")} ?disabled=${e} aria-label=${n("בהירות באחוזים")} .value=${String(m)} @change=${S=>{const k=S.target.value;this.setArg(t,c.name,k===""?void 0:u?Math.round(Math.min(100,Math.max(1,Number(k)))/100*255):Math.min(100,Math.max(1,Number(k))))}} /><span class="unit">%</span>`)}else(c.name==="position"||c.name==="tilt_position"||c.name==="percentage")&&c.type==="int"&&l.push(r`<input class="num" type="number" min=${c.min??0} max=${c.max??100} ?disabled=${e} aria-label=${c.name==="position"?n("מיקום"):c.name==="percentage"?n("עוצמה"):n("הטיה")} .value=${d===void 0?"":String(d)} @change=${u=>this.setArg(t,c.name,u.target.value===""?void 0:Number(u.target.value))} /><span class="unit">%</span>`)}return l.length?r`<div class="val">${l}</div>`:r`<span class="unit">—</span>`}renderRow(t,e){const s=this.slots[t.index],i=this.lockedUids[s.uid],a=this.readOnly||!!i,o=this.errorsByUid[s.uid]??[],l=L(s.actions),c=l[0],d=c?.entities.find(p=>!!p),u=(d?this.meta.get(d):void 0)?.actions??[],m=[...new Set(s.actions.map(p=>p.entity_id?this.meta.get(p.entity_id)?.name??p.entity_id:n("ללא התקן")))],S=this.pairOf(t.index),k=this.cellError?.uid===s.uid?this.cellError:null;return r`<tr class="${s.uid===this.selected?"sel":""} ${o.length?"bad":""}" data-row=${s.uid} tabindex="0" @click=${()=>this.fire("slot-select",{uid:s.uid})} @keydown=${si(()=>this.fire("slot-select",{uid:s.uid}))}>
      <td class="n" title=${o.map(p=>p.message).join(" · ")}>${o.length?r`<sw-icon name="warning" size="14" role="img" aria-label=${`${n("משבצת {n}",{n:e})}: ${o.map(p=>p.message).join(" · ")}`}></sw-icon>`:e}</td>
      <td data-label=${n("משעה")}>
        <input class="t ${k?.field==="from"?"err":""}" data-cell="from" ?disabled=${a} .value=${t.from} aria-label=${n("משעה, משבצת {n}",{n:e})} @change=${p=>this.commit(s,"from",p.target.value)} @keydown=${p=>p.key==="Enter"&&p.target.blur()} @click=${p=>p.stopPropagation()} />
        ${k?.field==="from"?r`<div class="msg" role="alert">${k.message}</div>`:h}
      </td>
      <td data-label=${n("עד שעה (סוף חלון)")}>
        <input class="t ${k?.field==="to"?"err":""}" data-cell="to" ?disabled=${a} placeholder=${n("ללא")} .value=${t.to} aria-label=${n("עד שעה, משבצת {n}",{n:e})} @change=${p=>this.commit(s,"to",p.target.value)} @keydown=${p=>p.key==="Enter"&&p.target.blur()} @click=${p=>p.stopPropagation()} />
        ${k?.field==="to"?r`<div class="msg" role="alert">${k.message}</div>`:h}
      </td>
      <td class="act-cell" data-label=${n("פעולה")}>
        ${i?r`<span class="chip lock"><sw-icon name="lock" size="12"></sw-icon>${c?K({service:c.service,data:c.data}):n("לא נתמך")}</span>`:this.onPlace?this.renderTurn(s,a,e):c?l.length>1?r`<span class="chip">${n("{n} פעולות",{n:l.length})}</span>`:r`<select ?disabled=${a||!u.length} data-cell="service" aria-label=${n("פעולה, משבצת {n}",{n:e})} @click=${p=>p.stopPropagation()} @change=${p=>this.setService(s,p.target.value)}>
                  ${u.length?h:r`<option selected>${K({service:c.service,data:c.data})}</option>`}
                  ${u.filter(p=>!Nt.has(p.service)).map(p=>r`<option value=${p.service} ?selected=${p.service===c.service}>${gt(p.service,p.label)}</option>`)}
                  ${u.some(p=>Nt.has(p.service))?r`<optgroup label=${n("מתקדם")}>${u.filter(p=>Nt.has(p.service)).map(p=>r`<option value=${p.service} ?selected=${p.service===c.service}>${gt(p.service,p.label)}</option>`)}</optgroup>`:h}
                </select>`:r`<span class="unit">${n("בחרו פעולה")}</span>`}
        ${S!==null?r`<span class="chip" title=${n("משבצת כיבוי בסיום")}>${n("כיבוי בסיום")}</span>`:h}
      </td>
      <td class="val-cell" data-label=${n("ערך")} @click=${p=>p.stopPropagation()}>${this.onPlace&&this.air&&!i&&A(s)==="on"?this.renderAir(s,a,this.air):l.length===1&&!i?this.renderValue(s,a):r`<span class="unit">—</span>`}</td>
      <td class="who ents" data-label=${n("התקנים")}>${this.onPlace||m.join(", ")||"—"}</td>
      <td class="next" data-label=${n("הרצה הבאה")}>${this.nextByUid[s.uid]??"—"}</td>
      <td class="acts">
        ${this.readOnly?h:r`<div class="btns"><sw-button size="sm" variant="ghost" iconOnly icon="layers" label=${n("שכפול משבצת {n}",{n:e})} @click=${p=>(p.stopPropagation(),this.fire("slot-duplicate",{uid:s.uid}))}></sw-button>
              <sw-button size="sm" variant="ghost" iconOnly icon="trash" label=${n("מחיקת משבצת {n}",{n:e})} @click=${p=>(p.stopPropagation(),this.fire("slot-delete",{uid:s.uid}))}></sw-button></div>`}
      </td>
    </tr>`}render(){const t=ms(this.slots,this.sun,this.pairOf);return r`<div class="wrap"><table data-schedule-table>
        <thead>
          <tr>
            <th>#</th>
            <th>${n("משעה")}</th>
            <th>${n("עד שעה (סוף חלון)")}</th>
            <th>${n("פעולה")}</th>
            <th>${n("ערך")}</th>
            <th>${n("התקנים")}</th>
            <th>${n("הרצה הבאה")}</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          ${t.length?t.map((e,s)=>this.renderRow(e,s+1)):r`<tr><td colspan="8" class="empty" data-table-empty>${n("אין משבצות עדיין.")}${this.readOnly?"":` ${n('"משבצת חדשה" מוסיפה את הראשונה.')}`}</td></tr>`}
        </tbody>
      </table></div>
      ${this.readOnly?h:r`<div class="foot"><sw-button size="sm" icon="plus" data-table-add @click=${()=>this.fire("slot-add")}>${n("משבצת חדשה")}</sw-button></div>`}`}};z.styles=[G`
    :host {
      display: block;
    }
    /* SCHED-POLISH-2331: a narrow editor column scrolls the table sideways inside the card, never the page */
    .wrap {
      overflow-x: auto;
      overscroll-behavior-x: contain;
    }
    table {
      inline-size: 100%;
      border-collapse: separate;
      border-spacing: 0;
      font-size: var(--sw-fs-sm);
    }
    th {
      text-align: start;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      padding: 8px;
      border-block-end: 1px solid var(--sw-border-strong);
      white-space: nowrap;
    }
    td {
      padding: 8px;
      border-block-end: 1px solid var(--sw-border);
      vertical-align: middle;
      transition: background var(--sw-t-hover) var(--sw-ease-color);
    }
    tbody tr[data-row] {
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      tbody tr[data-row]:not(.sel):hover td {
        background: var(--sw-hover-wash);
      }
    }
    tr.sel td {
      background: var(--sw-accent-soft);
    }
    tr.bad td.n {
      color: var(--sw-danger-text);
    }
    td.n {
      color: var(--sw-text-3);
      inline-size: 32px;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
    }
    input,
    select {
      box-sizing: border-box;
      min-block-size: 34px;
      padding: 3px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      max-inline-size: 100%;
    }
    input:focus,
    select:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    input.t {
      inline-size: 116px;
      direction: rtl;
      text-align: start;
      font-variant-numeric: tabular-nums;
    }
    input.t.err {
      border-color: var(--sw-danger);
    }
    input.num {
      inline-size: 68px;
      direction: ltr;
    }
    input[disabled],
    select[disabled] {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .val {
      display: flex;
      gap: var(--sw-s-1h);
      align-items: center;
      flex-wrap: wrap;
    }
    .unit {
      color: var(--sw-text-3);
    }
    .ents {
      color: var(--sw-text-2);
    }
    td.next {
      color: var(--sw-text-2);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    .msg {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      margin-block-start: var(--sw-s-1);
    }
    .chip {
      display: inline-flex;
      gap: var(--sw-s-1);
      align-items: center;
      padding: 0 var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
    }
    .chip.lock {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    /* SCHED-POLISH-2331: the flex box is a div inside the cell - a td with display: flex leaves the table model, and its bottom rule
       stepped out of line with the rest of the row */
    .acts .btns {
      display: flex;
      gap: 2px;
      justify-content: flex-end;
    }
    td.acts {
      inline-size: 1%;
      white-space: nowrap;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 10px;
      padding-block-start: var(--sw-s-3);
    }
    td.empty {
      padding: 28px 16px;
      text-align: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
      cursor: default;
    }
    @media (pointer: coarse) {
      input,
      select {
        min-block-size: 44px;
      }
    }
    @media (max-width: 720px) {
      table,
      tbody {
        display: block;
      }
      thead {
        display: none;
      }
      tr {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px 12px;
        padding: 12px 14px;
        margin-block-end: 10px;
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface);
      }
      tr td,
      tbody tr[data-row]:hover td {
        background: transparent;
      }
      tr.sel {
        border-color: var(--sw-accent);
        background: var(--sw-accent-soft);
      }
      td {
        display: block;
        border: 0;
        padding: 0;
      }
      td.n,
      td.who,
      td.val-cell,
      td.next,
      td.act-cell,
      td.acts {
        grid-column: 1 / -1;
      }
      td.acts {
        inline-size: auto;
        border-block-start: 1px solid var(--sw-border);
        padding-block-start: 6px;
      }
      td.n {
        display: none;
      }
      td[data-label]::before {
        content: attr(data-label);
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
        margin-block-end: 4px;
      }
      td.next {
        white-space: normal;
      }
      input.t {
        inline-size: 100%;
      }
    }
  `,ei];O([f({attribute:!1})],z.prototype,"slots",2);O([f({attribute:!1})],z.prototype,"meta",2);O([f({attribute:!1})],z.prototype,"sun",2);O([f({type:Number})],z.prototype,"snap",2);O([f({type:Boolean})],z.prototype,"allowNegativeSun",2);O([f({type:Boolean})],z.prototype,"readOnly",2);O([f()],z.prototype,"selected",2);O([f({attribute:!1})],z.prototype,"lockedUids",2);O([f({attribute:!1})],z.prototype,"errorsByUid",2);O([f({attribute:!1})],z.prototype,"nextByUid",2);O([f()],z.prototype,"onPlace",2);O([f({type:Boolean})],z.prototype,"offOnly",2);O([f({attribute:!1})],z.prototype,"air",2);O([f({attribute:!1})],z.prototype,"pairOf",2);O([v()],z.prototype,"cellError",2);z=O([Y("schedule-table-view")],z);var Oi=Object.defineProperty,Si=Object.getOwnPropertyDescriptor,y=(t,e,s,i)=>{for(var a=i>1?void 0:i?Si(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&Oi(e,s,a),a};const Ci={light:"light",switch:"power",cover:"coverOpen",climate:"activity",fan:"aperture",alarm:"shield",lock:"lock",door:"door",script:"route",scene:"sparkle",helper:"power",humidifier:"thermometer",vacuum:"move",siren:"bell",media:"volume",number:"ruler",select:"list"},Pt=8,Ei=["ha_unavailable","component_missing","bridge_missing","bridge_unpaired"],Se={places:[],kinds:["lighting"],excluded:[]};let b=class extends H{constructor(){super(...arguments),this.open=!1,this.selected=[],this.problem=()=>"",this.acts=()=>!0,this.joins=()=>!0,this.areaOffered=!1,this.areaAble=!1,this.areaBlock="",this.target=null,this.placeNames=[],this.kindNames=[],this.turns=[],this.scheduleId="",this.startMembers=!1,this.mode="devices",this.who=!1,this.places=null,this.placesError="",this.choice=Se,this.now=null,this.nowError="",this.refused=!1,this.asking=!1,this.nowToken=0,this.nowTimer=0,this.entities=[],this.loading=!1,this.error="",this.picked=new Set,this.q="",this.by="area",this.cut=!1,this.wholeUsed=!1,this.wasOpen=!1,this.known=new Map}willUpdate(t){(t.has("open")||t.has("acts")||t.has("joins")||t.has("entities"))&&(this.known=new Map),t.has("open")&&this.open&&!this.wasOpen&&(this.picked=new Set(this.selected),this.q="",this.wholeUsed=!1,this.places=null,this.now=null,this.choice=this.target??Se,this.mode=this.target?"area":"devices",this.who=this.startMembers&&!!this.target,this.target?this.openArea():this.load()),t.has("open")&&(this.wasOpen=this.open)}async load(){this.loading=!0,this.error="";try{const t=await Ee();this.entities=t.entities,this.cut=t.truncated}catch(t){this.error=t instanceof Error?t.message:n("לא הצלחנו לטעון את ההתקנים.")}this.loading=!1}toggle(t){const e=new Set(this.picked);e.has(t)?e.delete(t):e.add(t),this.picked=e}mark(t){return ai(t,this.picked,e=>e.selectable,e=>e.sensitive||this.ask(e).acts&&(e.one_by_one||!this.ask(e).joins),e=>this.ask(e).acts)}ask(t){let e=this.known.get(t.entity_id);return e||this.known.set(t.entity_id,e={acts:this.acts(t),joins:this.joins(t)}),e}notIncluded(t){return Ae(this.entities.filter(e=>t.includes(e.entity_id)))}press(t){t.on<t.ids.length&&(this.wholeUsed=!0),this.picked=new Set(ni([...this.picked],t))}heading(t,e,s,i,a=!1){const o=this.mark(i),l=a?"floor":"",c=a?h:this.leftLines(o);if(!o.ids.length)return r`<h4 class=${l}>${e}<span>${i.length}</span></h4>${c}`;const d=o.on===o.ids.length&&!o.out.length;return r`<h4 class=${l}><label class="whole" data-whole=${t}>
        <sw-checkbox in-label labelHidden label=${s} .checked=${R(d)} .indeterminate=${R(!d&&o.on>0)} @change=${()=>this.press(o)}></sw-checkbox>
        <b>${e}</b><span>${n("{n} מתוך {count}",{n:o.on,count:o.ids.length})}</span>
      </label></h4>
      ${c}`}leftLines(t){return r`${t.left?r`<p class="left" data-whole-left>${t.left===1?n("התקן אחד לא נכלל. מסמנים אותו בנפרד."):n("{n} התקנים לא נכללו. מסמנים אותם אחד אחד.",{n:t.left})}</p>`:h}
      ${t.out.length?r`<p class="left" data-whole-out>${this.notIncluded(t.out)}</p>`:h}`}byPlace(t){const e=ri(t,i=>({floor:i.floor_id?{id:i.floor_id,name:i.floor_name??i.floor_id}:null,room:i.area_id?{id:i.area_id,name:i.area_name??i.area_id}:null})),s=e.filter(i=>i.floor).length;return e.map(i=>r`${i.floor&&ye(s,i.rooms.length)?this.heading(i.floor.id,i.floor.name,n("כל ההתקנים: {name}",{name:i.floor.name}),i.rooms.flatMap(a=>a.items),!0):h}
      ${i.rooms.map(a=>r`${a.room?this.heading(a.room.id,a.room.name,n("כל ההתקנים: {name}",{name:a.room.name}),a.items):r`<h4>${n("ללא אזור")}<span>${a.items.length}</span></h4>${i.floor&&ye(s,i.rooms.length)?this.leftLines(this.mark(a.items)):h}`}${a.items.map(o=>this.item(o))}`)}`)}byClass(t){const e=new Map;for(const s of t)e.set(wt[s.class],[...e.get(wt[s.class])??[],s]);return[...e.entries()].map(([s,i])=>r`<h4>${s}<span>${i.length}</span></h4>${i.map(a=>this.item(a))}`)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}confirm(){const t=[...this.picked];this.dispatchEvent(new CustomEvent("confirm",{detail:{ids:t,entities:this.entities.filter(e=>this.picked.has(e.entity_id))},bubbles:!0,composed:!0}))}nameOf(t){return this.entities.find(e=>e.entity_id===t)?.name??t}item(t){const e=t.selectable||this.picked.has(t.entity_id);return r`<label class="item ${e?"":"no"}" data-picker-item=${t.entity_id}>
      <input type="checkbox" ?disabled=${!e} .checked=${this.picked.has(t.entity_id)} @change=${()=>this.toggle(t.entity_id)} />
      <span class="nm"><sw-icon name=${Ci[t.class]} size="16"></sw-icon>${t.name}${this.by==="class"&&t.area_name?r`<small>${t.area_name}</small>`:h}</span>
      <small class="${t.sensitive?"sens":""}">${t.sensitive?r`<sw-icon name="shield" size="12"></sw-icon> `:h}${this.by==="area"?wt[t.class]:""}</small>
      ${!t.selectable&&t.reason?r`<span class="why"><sw-icon name="lock" size="12"></sw-icon>${t.reason.message}</span>`:h}
    </label>`}renderDevices(){const t=this.q.trim().toLowerCase(),e=this.entities.filter(o=>!t||o.name.toLowerCase().includes(t)||(o.area_name??"").toLowerCase().includes(t)||o.entity_id.toLowerCase().includes(t)),s=this.entities.filter(o=>this.picked.has(o.entity_id)&&!this.ask(o).acts).map(o=>o.entity_id),i=[...this.picked].filter(o=>!s.includes(o)),a=this.loading?"":this.problem([...this.picked],this.entities.filter(o=>this.picked.has(o.entity_id)));return{body:r`<div class="tools">
        <div class="search"><input type="search" data-picker-search placeholder=${n("חיפוש התקן או אזור")} aria-label=${n("חיפוש התקן")} .value=${this.q} @input=${o=>this.q=o.target.value} /><sw-icon name="search" size="15"></sw-icon></div>
        <sw-segmented size="sm" label=${n("קיבוץ")} value=${this.by} @change=${o=>this.by=o.detail.value==="class"?"class":"area"}
          .options=${[{value:"area",label:n("אזור")},{value:"class",label:n("סוג"),attrs:{"data-picker-by-class":""}}]}></sw-segmented>
      </div>
      <div class="chosen" data-picker-chosen>
        ${i.length?r`${i.slice(0,Pt).map(o=>r`<span class="chip">${this.nameOf(o)}<button type="button" aria-label=${n("הסרת {name}",{name:this.nameOf(o)})} @click=${()=>this.toggle(o)}><sw-icon name="close" size="12"></sw-icon></button></span>`)}${i.length>Pt?r`<span class="none" data-more>${n("ועוד {n}",{n:i.length-Pt})}</span>`:h}`:r`<span class="none">${n("לא נבחר דבר")}</span>`}
      </div>
      ${this.cut?r`<p class="note" data-cut>${n("מוצגים {n} ההתקנים הראשונים. סימון של חדר או קומה כולל רק אותם.",{n:this.entities.length})}</p>`:h}
      ${this.loading?r`<div class="state">${n("טוען…")}</div>`:this.error?r`<div class="state err">${this.error}</div>`:e.length?this.by==="area"?this.byPlace(e):this.byClass(e):r`<div class="state">${n("לא נמצאו התקנים")}</div>`}`,foot:r`<div slot="footer" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;inline-size:100%">
        ${a?r`<span class="foot over" role="alert" data-over>${a}</span>`:s.length?r`<span class="foot" role="status" data-not-included>${this.notIncluded(s)}</span>`:this.wholeUsed?r`<span class="foot" role="status" data-fixed-list>${n("נבחרו ההתקנים שיש שם עכשיו. התקן חדש לא יצטרף לבד.")}</span>`:h}
        <sw-button data-picker-cancel @click=${this.close}>${n("ביטול")}</sw-button>
        <sw-button variant="primary" data-picker-ok ?disabled=${!!a||!!this.target&&!i.length} @click=${this.confirm}>${n("אישור ({n})",{n:i.length})}</sw-button>
      </div>`}}renderTabs(){if(!this.areaOffered)return h;const t=!this.areaAble&&this.mode==="devices";return r`<div class="how"><sw-segmented label=${$("איך בוחרים")} value=${this.mode} data-pick-mode @change=${e=>this.setMode(e.detail.value==="area"?"area":"devices")}
        .options=${[{value:"devices",label:$("התקנים"),attrs:{"data-mode":"devices"}},{value:"area",label:$("אזור שלם"),disabled:t,attrs:{"data-mode":"area"}}]}></sw-segmented>
      ${t?r`<p class="note" data-area-why>${Ei.includes(this.areaBlock)?$("רכיב החיבור לא מחובר, ולכן אי אפשר עכשיו לתזמן אזור שלם."):$("נדרש עדכון של רכיב החיבור כדי לתזמן אזור שלם. עד אז בוחרים התקנים.")}</p>`:h}</div>`}setMode(t){this.mode=t,t==="area"?this.openArea():!this.entities.length&&!this.loading&&this.load()}openArea(){this.places?this.askNow(0):this.loadPlaces()}async loadPlaces(){this.placesError="";try{this.places=await Le(),this.askNow(0)}catch(t){this.placesError=t instanceof q?F(t):$("לא הצלחנו לטעון את המקומות.")}}setChoice(t){this.choice=t,this.askNow()}askNow(t=250){window.clearTimeout(this.nowTimer);const e=++this.nowToken;this.nowError="",this.refused=!1;const{places:s,kinds:i}=this.choice;if(!s.length||!i.length||this.lost.length||this.closed.length){this.now=null,this.asking=!1;return}this.asking=!0,this.nowTimer=window.setTimeout(()=>void this.readNow(e),t)}async readNow(t){try{const e=await Ft(qt({...this.choice,slots:this.turns},this.places?.kinds??[]),this.scheduleId||null);t===this.nowToken&&(this.now=e)}catch(e){t===this.nowToken&&(this.now=null,this.refused=e instanceof q&&e.status>=400&&e.status<500,this.nowError=this.refused?F(e):$("לא הצלחנו לבדוק מי נכלל עכשיו."))}t===this.nowToken&&(this.asking=!1)}get lost(){return this.places?Ls(this.places.places,this.choice.places,this.placeNames):[]}get closed(){return this.places?Be(this.choice.kinds,this.places.kinds):[]}showWho(t){this.who=t,this.updateComplete.then(()=>{const e=this.renderRoot.querySelector("schedule-target-panel");t?e?.updateComplete.then(()=>e.focusBack()):this.renderRoot.querySelector("[data-area-members]")?.focus()})}areaLine(){if(!this.choice.places.length)return $("עוד לא נבחר מקום");if(!this.choice.kinds.length)return $("בוחרים לפחות סוג אחד.");if(this.lost.length)return r`<span class="bad" data-area-lost>${$("מסירים קודם את המקום שלא נמצא.")}</span>`;if(this.closed.length)return r`<span class="bad" data-area-closed>${$("מסירים קודם את הסוג שנסגר.")}</span>`;if(this.nowError)return r`<span class="bad" role="alert" data-area-error>${this.nowError}</span>`;if(!this.now||this.asking)return $("בודקים מי נכלל…");const t=it(this.now),e=t.filter(i=>i.on).length,s=t.filter(i=>i.on===null).length;return Rs(this.now)||r`<b>${Us(t.length)}</b> · ${js(e,t.length,s)}`}confirmArea(){const t=s=>i=>i.kind===s.kind&&i.id===s.id,e=this.choice.places.map(s=>{const i=this.places?.places.find(t(s))?.name;return i===void 0?this.placeNames.find(t(s))??{...s,name:s.id}:{...s,name:i}});this.dispatchEvent(new CustomEvent("confirm-area",{detail:{choice:this.choice,places:e,kinds:this.places?.kinds??[]},bubbles:!0,composed:!0}))}renderArea(){const t=this.choice,e=t.places.length>0&&t.kinds.length>0;return{body:r`${this.placesError?r`<div class="state err"><p>${this.placesError}</p><sw-button size="sm" @click=${()=>void this.loadPlaces()}>${$("ניסיון נוסף")}</sw-button></div>`:this.places?r`<schedule-target-panel .places=${this.places} .value=${t} .now=${this.now} .names=${this.placeNames} .kindNames=${this.kindNames} ?members=${this.who} aria-busy=${this.asking?"true":"false"}
              @target-change=${s=>this.setChoice(s.detail.value)} @members-close=${()=>this.showWho(!1)}></schedule-target-panel>`:r`<div class="state">${n("טוען…")}</div>`}`,foot:r`<div slot="footer" class="areafoot">
        ${e&&this.now&&!this.who&&ge(this.now)?r`<p class="loud" data-area-players><sw-icon name="warning" size="14"></sw-icon>${ge(this.now)}</p>`:h}
        <div class="sum"><span role="status" data-area-line>${this.areaLine()}</span>
          ${e&&this.now&&!this.who&&(this.now.members.length||this.now.left_out.length)?r`<sw-button size="sm" data-area-members @click=${()=>this.showWho(!0)}>${$("מי נכלל")}</sw-button>`:h}
          ${e&&this.nowError&&!this.refused?r`<sw-button size="sm" data-area-retry @click=${()=>this.askNow(0)}>${$("ניסיון נוסף")}</sw-button>`:h}</div>
        <div class="btns"><sw-button data-picker-cancel @click=${this.close}>${n("ביטול")}</sw-button>
          <sw-button variant="primary" data-picker-ok ?disabled=${!e||this.refused||!this.places||this.lost.length>0||this.closed.length>0} @click=${()=>this.confirmArea()}>${$("אישור")}</sw-button></div>
      </div>`}}render(){const t=this.mode==="area",{body:e,foot:s}=t?this.renderArea():this.renderDevices();return r`<sw-drawer modal ?open=${this.open} heading=${t&&this.who?$("מי נכלל בתזמון"):n("בחירת התקנים")}
      subheading=${t?$("התזמון יפעל רק על התקנים שמותר לך להפעיל."):n("התקנים ברשותכם בלבד. התקנים שאינם ניתנים לתזמון מסומנים עם הסיבה.")} data-entity-picker @close=${this.close}>
      ${t&&this.who?h:this.renderTabs()}
      ${e}${s}
    </sw-drawer>`}};b.styles=G`
    :host {
      display: contents;
    }
    .tools {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-block-end: 10px;
    }
    .search {
      flex: 1;
      position: relative;
    }
    .search input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: 34px;
      padding: 4px 34px 4px 12px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      font: inherit;
      font-size: var(--sw-fs-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .search input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .search sw-icon {
      position: absolute;
      inset-inline-start: 10px;
      inset-block-start: 9px;
      color: var(--sw-text-3);
    }
    /* CR-CMP2-SEGMENTED-C-2450: the grouping switch is sw-segmented - its small 2 px track and plain-weight keys through the knobs */
    sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-gap: 0px;
      --sw-seg-key-pad: 12px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-xs);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-regular);
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-accent-text));
    }
    .chosen {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-end: 12px;
    }
    .chosen .none {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 4px 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
    }
    .chip button {
      display: grid;
      place-items: center;
      inline-size: 20px;
      block-size: 20px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    h4 {
      display: flex;
      justify-content: space-between;
      margin: 16px 0 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    h4 span {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    /* the box stands in the column of the devices' own boxes; the whole heading is the target */
    label.whole {
      flex: 1;
      display: grid;
      grid-template-columns: calc(var(--sw-s-4) + var(--sw-s-1h)) 1fr auto;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
      min-block-size: calc(var(--sw-s-8) + var(--sw-s-1));
      padding-inline: var(--sw-s-1);
      border-radius: var(--sw-r-sm);
      cursor: pointer;
    }
    label.whole b {
      font-weight: inherit;
      overflow-wrap: anywhere;
    }
    h4:has(label.whole) {
      margin-block: calc(var(--sw-s-1) + var(--sw-s-1h)) 0;
    }
    h4.floor {
      margin-block-start: var(--sw-s-4h);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-bold);
    }
    .left {
      margin: 0 0 var(--sw-s-1);
      padding-inline-start: calc(var(--sw-s-4) + var(--sw-s-4h));
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .note {
      margin: 0 0 var(--sw-s-2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    /* what has to be known before the confirmation stands beside it, so the list does not move under the finger */
    .foot {
      flex: 1;
      min-inline-size: 0;
      align-self: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .foot.over {
      color: var(--sw-danger);
    }
    @media (hover: hover) and (pointer: fine) {
      label.whole:hover {
        background: var(--sw-surface-2);
      }
    }
    @media (max-width: 48em), (pointer: coarse) {
      label.whole {
        min-block-size: var(--sw-check-touch);
      }
      .foot {
        flex-basis: 100%;
      }
    }
    label.item {
      display: grid;
      grid-template-columns: 22px 1fr auto;
      align-items: center;
      gap: 8px;
      padding: 8px 4px;
      border-block-end: 1px solid var(--sw-border);
      cursor: pointer;
      font-size: var(--sw-fs-sm);
    }
    label.item.no {
      cursor: not-allowed;
      color: var(--sw-text-3);
    }
    label.item input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
      margin: 0;
    }
    .nm {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
    }
    .nm small {
      color: var(--sw-text-3);
    }
    .why {
      grid-column: 2 / -1;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      display: flex;
      gap: 4px;
      align-items: center;
    }
    .sens {
      color: var(--sw-purple);
    }
    .how {
      margin-block-end: var(--sw-s-4);
    }
    .how .note {
      margin: var(--sw-s-2) 0 0;
    }
    .areafoot {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      inline-size: 100%;
    }
    .areafoot .sum {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
      font-size: var(--sw-fs-sm);
    }
    .areafoot .loud {
      display: flex;
      gap: var(--sw-s-1);
      margin: 0;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .areafoot .bad {
      color: var(--sw-danger);
    }
    .areafoot .btns {
      display: flex;
      justify-content: flex-end;
      gap: var(--sw-s-2);
    }
    .state {
      padding: 24px 0;
      text-align: center;
      color: var(--sw-text-3);
    }
    .state.err {
      color: var(--sw-danger);
    }
  `;y([f({type:Boolean,reflect:!0})],b.prototype,"open",2);y([f({attribute:!1})],b.prototype,"selected",2);y([f({attribute:!1})],b.prototype,"problem",2);y([f({attribute:!1})],b.prototype,"acts",2);y([f({attribute:!1})],b.prototype,"joins",2);y([f({type:Boolean})],b.prototype,"areaOffered",2);y([f({type:Boolean})],b.prototype,"areaAble",2);y([f()],b.prototype,"areaBlock",2);y([f({attribute:!1})],b.prototype,"target",2);y([f({attribute:!1})],b.prototype,"placeNames",2);y([f({attribute:!1})],b.prototype,"kindNames",2);y([f({attribute:!1})],b.prototype,"turns",2);y([f()],b.prototype,"scheduleId",2);y([f({type:Boolean})],b.prototype,"startMembers",2);y([v()],b.prototype,"mode",2);y([v()],b.prototype,"who",2);y([v()],b.prototype,"places",2);y([v()],b.prototype,"placesError",2);y([v()],b.prototype,"choice",2);y([v()],b.prototype,"now",2);y([v()],b.prototype,"nowError",2);y([v()],b.prototype,"refused",2);y([v()],b.prototype,"asking",2);y([v()],b.prototype,"entities",2);y([v()],b.prototype,"loading",2);y([v()],b.prototype,"error",2);y([v()],b.prototype,"picked",2);y([v()],b.prototype,"q",2);y([v()],b.prototype,"by",2);y([v()],b.prototype,"cut",2);y([v()],b.prototype,"wholeUsed",2);b=y([Y("schedule-entity-picker")],b);var Di=Object.defineProperty,Ti=Object.getOwnPropertyDescriptor,N=(t,e,s,i)=>{for(var a=i>1?void 0:i?Ti(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&Di(e,s,a),a};const Ni=["is","not"],Pi=["above","below","is","not"];let D=class extends H{constructor(){super(...arguments),this.conditions={items:[],type:null,track:!1},this.views=[],this.sensor=null,this.canConfigure=!1,this.warnings=[],this.readOnly=!1,this.adding=!1,this.cands=[],this.loading=!1,this.q="",this.asked=!1}emit(t){const e={};for(const s of t.items)e[s.entity_id]=this.nameOf(s.entity_id);this.dispatchEvent(new CustomEvent("conditions-change",{detail:{conditions:t,names:e},bubbles:!0,composed:!0}))}get lockedIds(){return this.views.filter(t=>t.locked).map(t=>t.entity_id)}viewOf(t){return this.views.find(e=>e.entity_id===t.entity_id&&e.attribute===t.attribute&&e.match_type===t.match_type&&e.value===t.value)}nameOf(t){return this.views.find(e=>e.entity_id===t)?.name??this.cands.find(e=>e.entity_id===t)?.name??(this.sensor?.entity_id===t?this.sensor.name:t)}candOf(t){return this.cands.find(e=>e.entity_id===t)}preset(t){if(!this.sensor||this.readOnly)return;const e=ie(this.conditions,this.sensor.entity_id);this.emit(e===t?bs(this.conditions,this.lockedIds):$s(this.conditions,t,this.sensor.entity_id,this.lockedIds))}async loadCands(){if(!this.asked){this.asked=!0,this.loading=!0;try{this.cands=(await Je()).entities}catch{this.cands=[]}this.loading=!1}}willUpdate(){!this.asked&&this.conditions.items.length&&!this.readOnly&&this.loadCands()}async openAdd(){this.adding=!0,this.q="",await this.loadCands()}pick(t){this.adding=!1,this.emit(ys(this.conditions,ks(t)))}renderCondition(t,e){const s=this.viewOf(t),i=!!s?.locked,a=this.nameOf(t.entity_id);if(i)return r`<div class="cond locked" data-condition-locked=${t.entity_id}>
        <div class="nm"><sw-icon name="lock" size="14"></sw-icon>${xs(t,a)}</div>
        <span class="lock">${n("מחוץ להרשאתך")}</span>
      </div>`;const o=this.candOf(t.entity_id),l=o?.numeric||t.match_type==="above"||t.match_type==="below"||typeof t.value=="number",c=l?Pi:Ni,d=zs(o??(l?void 0:{entity_id:t.entity_id,domain:t.entity_id.startsWith("sun.")?"sun":"binary_sensor",numeric:!1}));return r`<div class="cond" data-condition=${t.entity_id}>
      <div class="nm">${a}${t.attribute!=="state"?r`<small>${t.attribute}</small>`:h}${s?.readable&&s.state!==null?r`<small>${n("כרגע: {state}",{state:s.state})}</small>`:h}</div>
      ${this.readOnly?h:r`<sw-button size="sm" variant="ghost" iconOnly icon="close" label=${n("הסרת התנאי")} data-condition-remove @click=${()=>this.emit(_s(this.conditions,e))}></sw-button>`}
      <div class="ctl">
        <select ?disabled=${this.readOnly} aria-label=${n("סוג ההשוואה")} data-condition-op @change=${u=>this.emit(ht(this.conditions,e,{match_type:u.target.value}))}>
          ${c.map(u=>r`<option value=${u} ?selected=${t.match_type===u}>${Xe[u]}</option>`)}
        </select>
        ${l?r`<input class="val" type="number" ?disabled=${this.readOnly} aria-label=${n("ערך")} data-condition-value .value=${String(t.value)} @change=${u=>this.emit(ht(this.conditions,e,{value:Number(u.target.value)}))} />`:d.length?r`<select ?disabled=${this.readOnly} aria-label=${n("ערך")} data-condition-value @change=${u=>this.emit(ht(this.conditions,e,{value:u.target.value}))}>
                ${d.some(u=>u.value===t.value)?h:r`<option value=${String(t.value)} selected>${String(t.value)}</option>`}
                ${d.map(u=>r`<option value=${u.value} ?selected=${t.value===u.value}>${u.label}</option>`)}
              </select>`:r`<input class="val" type="text" ?disabled=${this.readOnly} aria-label=${n("ערך")} data-condition-value .value=${String(t.value)} @change=${u=>this.emit(ht(this.conditions,e,{value:u.target.value}))} />`}
      </div>
    </div>`}renderAdd(){const t=this.q.trim().toLowerCase(),e=i=>({binary_sensor:0,sensor:1,input_boolean:2,sun:3})[i.domain],s=this.cands.filter(i=>!t||i.name.toLowerCase().includes(t)||i.entity_id.toLowerCase().includes(t)).sort((i,a)=>Number(a.suggested_shabbat)-Number(i.suggested_shabbat)||e(i)-e(a));return r`<div class="add" data-condition-add>
      <input type="search" placeholder=${n("חיפוש חיישן")} aria-label=${n("חיפוש חיישן לתנאי")} .value=${this.q} @input=${i=>this.q=i.target.value} />
      <div class="cands">
        ${this.loading?r`<div class="hint">${n("טוען…")}</div>`:s.length?s.map(i=>r`<button type="button" class="cand" data-candidate=${i.entity_id} @click=${()=>this.pick(i)}><span>${i.name}</span><small>${i.state??""}${i.unit?` ${i.unit}`:""}</small></button>`):r`<div class="hint">${n("לא נמצאו חיישנים")}</div>`}
      </div>
      <div class="row"><sw-button size="sm" @click=${()=>this.adding=!1}>${n("ביטול")}</sw-button></div>
    </div>`}render(){const t=this.conditions,e=this.sensor?ie(t,this.sensor.entity_id):null;return r`<div data-conditions>
      ${this.sensor?r`<div class="presets" role="group" aria-label=${n("תנאים מוכנים")}>
            ${["only_holy_days","not_holy_days"].map(s=>r`<button type="button" class="preset" data-preset=${s} aria-pressed=${e===s} ?disabled=${this.readOnly} @click=${()=>this.preset(s)}>${Ze[s]}</button>`)}
            <button type="button" class="preset" data-preset="motzash" ?disabled=${this.readOnly} @click=${()=>this.dispatchEvent(new CustomEvent("preset-motzash",{bubbles:!0,composed:!0}))}>${n("מוצאי שבת")}</button>
          </div>`:this.canConfigure?r`<div class="hint" data-preset-hint>${n("בחרו חיישן שבת וחג בהגדרות ‹ תזמונים כדי לקבל תנאים מוכנים.")}</div>`:h}
      <div class="list">${t.items.map((s,i)=>this.renderCondition(s,i))}</div>
      ${t.items.length>1?r`<div class="row"><span>${n("יתקיימו")}</span><sw-segmented size="sm" label=${n("חיבור התנאים")} value=${t.type==="or"?"or":"and"} ?disabled=${this.readOnly}
            @change=${s=>this.emit({...t,type:s.detail.value==="or"?"or":"and"})}
            .options=${[{value:"and",label:n("כל התנאים"),attrs:{"data-cond-type":"and"}},{value:"or",label:n("אחד מהם"),attrs:{"data-cond-type":"or"}}]}></sw-segmented></div>`:h}
      ${t.items.length?r`<div class="row"><label class="check"><sw-toggle size="sm" labelHidden in-label label=${n("המשך לבדוק עד סוף החלון")} data-cond-track ?disabled=${this.readOnly} .checked=${t.track} @change=${s=>this.emit({...t,track:It(s)})}></sw-toggle>${n("המשך לבדוק עד סוף החלון")}</label></div>`:h}
      ${this.adding?this.renderAdd():this.readOnly?h:r`<div class="row"><sw-button size="sm" icon="plus" data-condition-new @click=${()=>this.openAdd()}>${n("תנאי")}</sw-button></div>`}
      ${this.warnings.length?r`<ul class="warn" data-cond-warnings>${this.warnings.map(s=>r`<li>${s.message}</li>`)}</ul>`:h}
    </div>`}};D.styles=G`
    :host {
      display: block;
    }
    .presets {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-end: 10px;
    }
    .preset {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      border-radius: var(--sw-r-sm);
      padding: 4px 10px;
      min-block-size: 30px;
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .preset[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .preset:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .hint {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      margin-block-end: 8px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .cond {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 6px 8px;
      align-items: center;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: 8px 10px;
      background: var(--sw-surface-2);
    }
    .cond.locked {
      background: var(--sw-surface-3);
    }
    .nm {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      min-inline-size: 0;
    }
    .nm small {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .ctl {
      grid-column: 1 / -1;
      display: flex;
      gap: 6px;
    }
    select,
    input {
      min-block-size: 30px;
      box-sizing: border-box;
      padding: 3px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    select {
      flex: 1;
    }
    input.val {
      flex: 1;
      direction: ltr;
      text-align: start;
    }
    select:focus,
    input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
      flex-wrap: wrap;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the and / or switch is sw-segmented - its small 2 px track and plain-weight keys through the knobs */
    sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-gap: 0px;
      --sw-seg-h: 26px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-xs);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-regular);
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-accent-text));
    }
    label.check {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
    }
    label.check input {
      min-block-size: 0;
      accent-color: var(--sw-accent);
    }
    .lock {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .add {
      margin-block-start: 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: 8px;
      background: var(--sw-surface);
    }
    .add input {
      inline-size: 100%;
    }
    .cands {
      max-block-size: 220px;
      overflow: auto;
      margin-block-start: 6px;
    }
    .cand {
      display: flex;
      justify-content: space-between;
      align-items: center;
      inline-size: 100%;
      border: 0;
      background: none;
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-align: start;
      padding: 7px 8px;
      border-radius: var(--sw-r-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .cand:hover,
    .cand:focus-visible {
      background: var(--sw-accent-soft);
      outline: none;
    }
    .cand small {
      color: var(--sw-text-3);
    }
    .warn {
      margin: 8px 0 0;
      padding: 0;
      list-style: none;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
  `;N([f({attribute:!1})],D.prototype,"conditions",2);N([f({attribute:!1})],D.prototype,"views",2);N([f({attribute:!1})],D.prototype,"sensor",2);N([f({type:Boolean})],D.prototype,"canConfigure",2);N([f({attribute:!1})],D.prototype,"warnings",2);N([f({type:Boolean})],D.prototype,"readOnly",2);N([v()],D.prototype,"adding",2);N([v()],D.prototype,"cands",2);N([v()],D.prototype,"loading",2);N([v()],D.prototype,"q",2);D=N([Y("schedule-conditions")],D);var Ai=Object.defineProperty,Ii=Object.getOwnPropertyDescriptor,w=(t,e,s,i)=>{for(var a=i>1?void 0:i?Ii(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(a=(i?l(e,s,a):l(a))||a);return i&&a&&Ai(e,s,a),a};const et=t=>({...t,path:t.path??""}),Re="sw.schedules.editor_view",st="sw.schedules.stash.";function Mi(){const t=Mt(Re);return t==="week"||t==="day"||t==="table"?t:null}const Wi={on:"power",off:"power",level:"light",climate:"thermo",cover:"blinds",secure:"shield",custom:"lock",empty:"plus"};let g=class extends H{constructor(){super(...arguments),this.scheduleId="",this.template="",this.preset="",this.entity="",this.sun=null,this.loading=!0,this.loadError="",this.forbidden=!1,this.status=null,this.schedule=null,this.draft={...Xt(),slots:[]},this.override=null,this.meta=new Map,this.lockedUids={},this.enabledNew=!0,this.view="week",this.day="sun",this.selected="",this.snap=15,this.phone=!1,this.phoneTab="board",this.preview=null,this.kavConflicts=[],this.kavSaveWithWarnings=!0,this.kavOn=!1,this.kavDry=!1,this.kavDevTest=!1,this.kavDevTestEnd="ask",this.kavDevOpen=!1,this.showErrors=!1,this.saving=!1,this.saveError="",this.unsure="",this.note="",this.pickerOpen=!1,this.copyOpen=!1,this.copyPick=[],this.splitDialog=null,this.lowering=null,this.conflict=null,this.compareOpen=!1,this.leave=null,this.gone=!1,this.stash=null,this.nowMin=0,this.condNames={},this.chosen=[],this.places=[],this.kinds=[],this.who=null,this.whoBefore=null,this.whoFailed=!1,this.whoRefused="",this.savedWho=null,this.savedWhoFor="",this.held=null,this.taking=null,this.pickerMembers=!1,this.whoFor="",this.whoToken=0,this.whoTimer=0,this.baseline=Xt(),this.baseRevision="",this.previewToken=0,this.previewTimer=0,this.previewFor=null,this.stopSub=null,this.clockTimer=0,this.mq=null,this.loadedFor="",this.loadedKey="\0",this.savedOk=!1,this.onMq=t=>{this.phone=t.matches,t.matches&&this.view==="week"&&(this.view="day")},this.dirtyMemo=new Ye,this.valCache=null,this.ebuCache=null,this.onBeforeUnload=t=>{this.dirty&&(t.preventDefault(),t.returnValue="")},this.onDocClick=t=>{if(!this.dirty||t.defaultPrevented)return;const e=t.composedPath().find(i=>i instanceof HTMLAnchorElement&&(i.getAttribute("href")??"").startsWith("#/"));if(!e)return;const s=e.getAttribute("href")??"";s.split("?")[0]!==window.location.hash.split("?")[0]&&(t.preventDefault(),t.stopPropagation(),this.leave={href:s})},this.pairOf=t=>this.draft.target?qs(this.work,t):Qe(I(this.work),t),this.acts=t=>ae(this.onDevices(this.draft.slots),t)||!!this.override&&ae(this.onDevices(this.override.slots),t),this.joins=t=>Os(this.onDevices([...this.draft.slots,...this.override?.slots??[]]),t),this.pickProblem=(t,e)=>{const s=kt(e,new Map(this.meta)),i=this.applierOf(t,s),a=t.filter(o=>{const l=s.get(o);return!l||this.acts(l)});return ne(i(this.draft.slots),a)||(this.override?ne(i(this.override.slots),a):"")},this.viewCache=null}connectedCallback(){super.connectedCallback(),pi(this),this.mq=window.matchMedia("(max-width: 767px)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),window.addEventListener("beforeunload",this.onBeforeUnload),document.addEventListener("click",this.onDocClick,!0),this.tick(),this.clockTimer=window.setInterval(()=>this.tick(),3e4),this.stopSub=ts(()=>void this.refreshRemote())}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),window.removeEventListener("beforeunload",this.onBeforeUnload),document.removeEventListener("click",this.onDocClick,!0),window.clearInterval(this.clockTimer),window.clearTimeout(this.previewTimer),window.clearTimeout(this.whoTimer),this.stopSub?.(),this.stopSub=null,this.dirty&&!this.savedOk&&this.loadedFor&&Ht(st+this.loadedFor,JSON.stringify({draft:this.currentDraft()}),U())}tick(){const t=new Date;this.nowMin=t.getHours()*60+t.getMinutes()}willUpdate(){this.valCache=null,this.ebuCache=null,this.viewCache=null;const t=`${this.scheduleId}|${this.template}|${this.preset}`;t!==this.loadedKey&&(this.loadedKey=t,this.loadedFor=this.creating?"new":this.scheduleId,this.load())}updated(){this.askWho()}get creating(){return!this.scheduleId||this.scheduleId==="new"}get sunBase(){return this.sun??(qe()?Ce:hi)}get sunNow(){return this.preview?Ss({slots:this.draft.slots},this.preview.upcoming,this.sunBase):this.sunBase}get allowNegativeSun(){return!!this.status?.capabilities.negative_sun_offset}get opts(){return{step:this.snap,sun:this.sunNow,allowNegativeSun:this.allowNegativeSun}}get readOnly(){return this.creating?!this.status?.can.manage||this.status.writable===!1:!this.schedule||!this.schedule.can.edit}get work(){return this.override?this.override.slots:this.draft.slots}currentDraft(){const{target:t,...e}=this.draft;return{...e,name:(e.name??"").trim()===""?this.creating?"":e.name??"":e.name,slots:I(e.slots),...t?{target:vt(t,e.slots)}:{}}}sent(t=this.currentDraft()){return Fs(t,this.creating?null:this.held)}async askPreview(t){const{draft:e,shown:s}=this.sent(t),i=await es(e,this.creating?null:this.scheduleId,6);return{...i,errors:Ot(i.errors,s),warnings:Ot(i.warnings,s),upcoming:i.upcoming.map(a=>({...a,slot_index:s[a.slot_index]??a.slot_index}))}}get dirty(){if(this.loading||!this.loadedFor)return!1;if(this.override)return!0;const{draft:t,baseline:e,creating:s}=this;return this.dirtyMemo.get([t,e,s],()=>!re(this.currentDraft(),e))}get classOf(){return t=>xt(this.meta,t)}get validation(){return this.valCache??=this.computeValidation()}computeValidation(){const t=oe(this.currentDraft(),{creating:this.creating,meta:this.meta,sun:this.sunNow,original:this.baseline,lockedConditions:this.schedule?.conditions.items??[]}),e=this.currentDraft().target;let s=[...t.errors,...e?we(e,this.kinds):[]].map(et);const i=t.warnings.map(et);if(this.override){const o=e?vt(e,this.override.slots):null,l=oe({...this.currentDraft(),weekdays:le(this.override.days),slots:I(this.override.slots),target:o},{creating:!1,meta:this.meta,sun:this.sunNow,original:this.baseline,lockedConditions:this.schedule?.conditions.items??[]});s=[...s,...[...l.errors,...o?we(o,this.kinds):[]].map(et).filter(c=>c.path.startsWith("slots")).map(c=>({...c,path:`override.${c.path}`}))]}const a=this.previewOfThisDraft;for(const o of(a?.errors??[]).map(et))s.some(l=>l.path===o.path&&l.message===o.message)||(s=[...s,o]);for(const o of(a?.warnings??[]).map(et))i.some(l=>l.path===o.path&&l.message===o.message)||i.push(o);return{errors:s,warnings:i}}get previewOfThisDraft(){return this.preview&&this.previewFor&&re(this.previewFor,this.currentDraft())?this.preview:null}errorsByUid(){return this.ebuCache??=this.computeErrorsByUid()}computeErrorsByUid(){const t={};for(const e of this.validation.errors){const s=e.path.startsWith("override."),i=pt(s?e.path.slice(9):e.path),a=i>=0?s?this.override?.slots[i]:this.draft.slots[i]:void 0;a&&(t[a.uid]??=[]).push(e)}return t}async load(){this.loading=!0,this.loadError="",this.forbidden=!1,this.override=null,this.selected="",this.conflict=null,this.gone=!1,this.savedOk=!1,this.previewToken+=1,this.preview=null,this.previewFor=null,this.stash=null;const t=this.scheduleId,e=this.loadedKey;try{const[s,i,a]=await Promise.all([ss().catch(()=>null),this.creating?Promise.resolve(null):Zt(t),Ee().catch(()=>null)]);if(e!==this.loadedKey)return;this.status=s,this.snap=s?.settings.snap_minutes??15;const o=a?.entities??[],l=Mi();this.view=this.phone?"day":l??"week";let c=de(i);c=kt(o,c),this.meta=c,i?this.adopt(i):this.startNew(s,c);const d=Mt(st+this.loadedFor,U());if(d)try{this.stash=JSON.parse(d)}catch{this.stash=null}const u=W(this.draft.weekdays)??[],m=X[new Date().getDay()];this.day=u.includes(m)?m:u[0]??"sun",this.loading=!1,this.schedulePreview(0),this.creating&&this.draft.slots.length&&!zt(this.draft.slots).length&&!this.readOnly&&(this.pickerOpen=!0)}catch(s){if(e!==this.loadedKey)return;this.loading=!1,s instanceof q&&(s.status===403||s.status===404)&&(this.forbidden=!0),this.loadError=F(s)}}adopt(t){this.schedule=t,t.revision!==this.baseRevision&&(this.savedWho=null),this.baseRevision=t.revision;const e=ot(t),s=St(e.slots,e.target).map(B),i={};t.slots.forEach((a,o)=>{a.supported||(i[s[o].uid]=a.unsupported.length?a.unsupported:[{code:"unsupported_content",message:n("התזמון כולל תוכן שהמערכת אינה מציגה במלואו.")}])}),this.lockedUids=i,this.chosen=[],this.meta=de(t,new Map(this.meta)),this.places=t.target?.places??[],this.kinds=t.target?.kinds??[],this.draft={...e,slots:Q(s,this.sunNow).slots},this.baseline=this.currentDraft(),this.held=e.target?e:null,this.taking=null,this.override=null,this.conflict=null,this.draft.slots.some(a=>a.uid===this.selected)||(this.selected="")}startNew(t,e){const s=Fe().params,i=t?.settings.shabbat_sensor?.entity_id??null,a=t?.settings.default_repeat??"repeat";let o=null;if(s.get("draft")){const d=Mt(ze,U());if(rt(ze,U()),d)try{const u=JSON.parse(d);o={...u,slots:u.slots}}catch{o=null}}if(!o){o=(li(this.template||s.get("template"))??di.find(m=>m.id==="blank")).build({sensor:i,defaultRepeat:a,now:new Date});const u=this.preset||s.get("preset");o=ci(o,u==="only_holy_days"||u==="not_holy_days"?u:null,i)}this.schedule=null,this.baseRevision="",this.meta=e,this.lockedUids={};const l=this.entity||s.get("entity")||"";this.chosen=l&&e.has(l)?[l]:[];const c=St(o.slots,o.target).map(B);this.places=[],this.kinds=[],this.draft={...o,slots:Q(c,this.sunNow).slots},this.baseline=this.currentDraft(),this.held=null,this.enabledNew=!0}async refreshRemote(){if(this.creating||!this.scheduleId||this.loading||this.saving)return;const t=this.scheduleId,e=()=>this.scheduleId===t&&this.loadedFor===t&&!this.loading;try{const s=await Zt(t);if(!e()||s.revision===this.baseRevision)return;this.dirty?this.conflict={current:s}:this.adopt(s)}catch(s){e()&&s instanceof q&&s.status===404&&(this.gone=!0)}}cancel(){const t=this.creating||!this.scheduleId?"#/devices/schedules":`#/devices/schedules/${encodeURIComponent(this.scheduleId)}`;if(this.dirty){this.leave={href:t};return}this.go(t)}go(t){this.savedOk=!0,rt(st+this.loadedFor,U()),t.startsWith("#")?Yt(t.slice(1).split("?")[0],Object.fromEntries(new URLSearchParams(t.split("?")[1]??""))):window.location.assign(t)}mark(){this.valCache=null,this.ebuCache=null,this.viewCache=null,this.saveError="",this.savedOk=!1,this.previewToken+=1,this.schedulePreview()}setWork(t,e){const s=Q(t,this.sunNow).slots;this.override?this.override={...this.override,slots:s}:this.draft={...this.draft,slots:s},e&&(this.selected=e),this.mark()}patch(t){this.draft={...this.draft,...t},this.mark()}idxOf(t,e=this.work){return e.findIndex(s=>s.uid===t)}grid(){return this.renderRoot.querySelector("sw-schedule-grid")}say(t){this.grid()?.announce(t)}onCreate(t,e){const s=this.work,i=Cs(s,t,e,this.opts,B);if(!i)return this.say(n("אין מקום פנוי כאן."));const a=i.slots[i.index].uid;this.setWork(i.slots.map(o=>o.uid===a?this.filled(o,s):o),a),this.reveal(),this.say(n("נוצרה משבצת {n}.",{n:(i.index??0)+1}))}onAddButton(){const t=this.work,e=Es(t,this.opts,480,B);if(!e)return this.say(n("אין מקום למשבצת נוספת."));const s=e.slots[e.index].uid;this.setWork(e.slots.map(i=>i.uid===s?this.filled(i,t):i),s),this.reveal()}filled(t,e){const s=i=>ut(i,this.sunNow)?.start??0;if(this.draft.target){const i=Ks(e,s,jt(this.draft.target.kinds,this.kinds));return{...t,actions:[],turn:i,climate:i==="on"&&t.turn==="on"?t.climate:null}}return t.actions.length?t:{...t,actions:Ds(I(e),this.meta,s,this.chosen)}}reveal(){this.phone&&this.updateComplete.then(()=>requestAnimationFrame(()=>this.renderRoot.querySelector("[data-panel-card]")?.scrollIntoView({block:"nearest",behavior:"smooth"})))}onGrid(t,e){const s=this.work,i=String(e.key??""),a=this.idxOf(i,s);switch(t){case"slot-select":this.selected=i,this.reveal();break;case"slot-create":this.onCreate(Number(e.from),Number(e.to));break;case"slot-move":{if(a<0)return;const o=he(s,a,Number(e.delta),this.opts);this.setWork(o.slots,i);break}case"slot-resize":{if(a<0)return;const o=Ts(s,a,e.edge,Number(e.minute),{...this.opts,detach:!!e.detach});this.setWork(o.slots,i);break}case"slot-remove":a>=0&&this.removeAt(a);break;case"row-add":this.override||(this.patch({weekdays:ce(this.draft.weekdays,e.row)}),this.day=e.row);break;case"row-select":X.includes(e.row)&&(this.day=e.row);break}}removeAt(t){const e=this.work[t];if(!e)return;const s=this.slotEntityIds;this.setWork(pe(this.work,t)),this.slotEntityIds.length&&this.leaveChoice(s),this.selected===e.uid&&(this.selected=""),this.say(n("המשבצת נמחקה."))}onSlotChange(t){const e=this.idxOf(t.uid);if(e<0)return;const s=this.work.slice();s[e]=t;const i=this.slotEntityIds;this.setWork(s,t.uid),this.leaveChoice(i)}leaveChoice(t){const e=new Set(this.slotEntityIds);this.chosen=this.chosen.filter(s=>e.has(s)||!t.includes(s))}onDuplicate(t){const e=this.idxOf(t);if(e<0)return;const s=Ns(this.work,e,this.opts,B);if(!s)return this.say(n("אין מקום לשכפול."));this.setWork(s.slots,s.slots[s.index].uid)}offFor(t){return this.draft.target?Vs(this.work[t]):is(I(this.work)[t])}onPairOff(t){const e=this.idxOf(this.selected);if(e<0)return;const s=this.work;if(!t){const o=this.pairOf(e);o!==null&&this.setWork(pe(s,o),s[e].uid);return}const i=this.offFor(e);if(!i)return;const a=[...s,B(i)];if(Q(a,this.sunNow).slots.some((o,l,c)=>c.slice(l+1).some(d=>this.overlapIdx(c[l],d)))){this.saveError="",this.note=n("אין מקום לכיבוי בסיום: קיימת משבצת בשעה הזו.");return}this.setWork(a,s[e].uid)}overlapIdx(t,e){const s=ut(t,this.sunNow),i=ut(e,this.sunNow);return!!s&&!!i&&s.start<i.end&&i.start<s.end}setView(t){this.view=t,Ht(Re,t)}get canSplit(){if(this.creating||this.readOnly||this.override)return!1;const t=W(this.draft.weekdays);return!!t&&t.length>=2}startOverride(t){this.override={days:t,slots:Ps(this.draft.slots)},this.selected="",this.mark()}cancelOverride(){this.override=null,this.selected="",this.mark()}openCopyDays(){this.copyPick=this.override?[...this.override.days]:[],this.copyOpen=!0}applyCopyDays(){if(this.override){const t=W(this.draft.weekdays)??[],e=t.filter(s=>this.copyPick.includes(s));e.length&&e.length<t.length&&(this.override={...this.override,days:e})}else if(this.copyPick.length){const t=W(this.draft.weekdays)??[];this.patch({weekdays:le([...new Set([...t,...this.copyPick])])})}this.copyOpen=!1}get slotEntityIds(){return[...new Set([...zt(this.draft.slots),...this.override?zt(this.override.slots):[]])]}get entityIds(){return[...new Set([...this.slotEntityIds,...this.chosen.filter(t=>this.meta.has(t))])]}onDevices(t){return this.draft.target?Gs(t):t}get idleIds(){const t=this.draft.slots.length>0,e=new Set(this.slotEntityIds);return this.entityIds.filter(s=>!e.has(s)&&(t||!this.acts(this.meta.get(s))))}applierOf(t,e){const s=this.slotEntityIds,i=t.filter(o=>!s.includes(o)).map(o=>e.get(o)).filter(o=>!!o),a=s.filter(o=>!t.includes(o));return o=>a.reduce((l,c)=>_t(l,c),ue(this.onDevices(o),i))}onPicked(t,e){this.pickerOpen=!1;const s=kt(e,new Map(this.meta));this.meta=s;const i=this.applierOf(t,s);this.chosen=t;const a=i(this.draft.slots);this.override&&(this.override={...this.override,slots:i(this.override.slots)}),this.draft={...this.draft,slots:a,target:null},this.mark()}openPicker(t=!1){this.pickerMembers=t,this.pickerOpen=!0}onArea(t){this.pickerOpen=!1,this.places=t.places,this.kinds=t.kinds,this.chosen=[],this.setTarget(t.choice)}setTarget(t){const e=me(this.draft.slots);this.override&&(this.override={...this.override,slots:me(this.override.slots)}),this.draft={...this.draft,slots:e,target:vt(t,e)},this.mark()}removePlace(t){const e=this.draft.target;e&&this.setTarget({...e,places:e.places.filter(s=>s.kind!==t.kind||s.id!==t.id)})}targetWords(t){return{places:t.places.map(s=>{const i=this.places.find(a=>a.kind===s.kind&&a.id===s.id);return{...s,name:i?.name??"",state:i?.state}}),kinds:this.kinds.filter(s=>t.kinds.includes(s.value))}}askWho(){const t=this.loading?null:this.sent().draft.target??null,e=!!t&&!this.creating&&ft(t,this.held?.target),s=t?`${this.loadedFor}|${e?this.baseRevision:""}|${JSON.stringify(t)}`:"";if(s===this.whoFor)return;this.whoFor=s,window.clearTimeout(this.whoTimer);const i=++this.whoToken;if(this.who=null,this.whoFailed=!1,this.whoRefused="",!t?.places.length||!t.kinds.length)return void(this.whoBefore=null);this.whoTimer=window.setTimeout(()=>void this.readWho(t,e,i),250)}async readWho(t,e,s){try{if(t.places.some(o=>!this.places.some(l=>l.kind===o.kind&&l.id===o.id))||!this.kinds.length){const o=await Le();if(s!==this.whoToken)return;this.places=[...this.places,...o.places];const l=Be(this.kinds.map(c=>c.value),o.kinds);this.kinds=[...o.kinds,...this.kinds.filter(c=>l.includes(c.value))]}const i=await this.readSaved();if(s!==this.whoToken)return;const a=e&&i?i:await Ft(qt(t,this.kinds),this.creating?null:this.scheduleId);s===this.whoToken&&(this.who=this.whoBefore=a)}catch(i){if(s!==this.whoToken)return;i instanceof q&&i.status>=400&&i.status<500?(this.whoRefused=F(i),this.savedWhoFor="",this.readSaved().catch(()=>{})):this.whoFailed=!0}}async readSaved(){if(this.creating||!this.held)return this.savedWho=null;const t=`${this.scheduleId}|${this.baseRevision}`;if(this.savedWho&&this.savedWhoFor===t)return this.savedWho;const e=await ii(this.scheduleId);if(t!==`${this.scheduleId}|${this.baseRevision}`)return e;this.savedWho=e,this.savedWhoFor=t;const s=new Map(e.places.map(i=>[$e(i),i.state]));return this.places=this.places.map(i=>({...i,state:s.get($e(i))??i.state})),e}wishes(t){return this.draft.target?vt(this.draft.target,t).climate??[]:[]}turnText(t){return We(A(t),this.wishes([t])[0])}async takeover(t){const e=this.held&&!this.creating?t.find(i=>!!i&&!ft(i,this.held?.target)):null;if(!e)return null;let s=this.savedWho;try{if(this.savedWhoFor="",s=await this.readSaved(),s&&Ct(s.saved_by))return null;const i=await Ft(qt(e,this.kinds),this.scheduleId);return{by:s?.saved_by??null,before:s?it(s).length:null,after:it(i).length}}catch(i){return s&&i instanceof q&&i.status>=400&&i.status<500?null:{by:s?.saved_by??null,before:null,after:null}}}get takes(){const t=this.draft.target,e=this.savedWho;return this.creating||this.readOnly||!t||!e||!this.held||Ct(e.saved_by)||ft(this.sent().draft.target,this.held.target)||!this.who||this.who===e?null:{by:e.saved_by,before:it(e).length,after:it(this.who).length}}get lostPlace(){return this.schedule&&!this.draft.target?Hs(this.schedule):void 0}renderTarget(t){const{places:e,kinds:s}=this.targetWords(t);return r`<div class="sec" data-devices data-target>
      <h4>${n("התקנים")}</h4>
      <schedule-target-section .places=${e} .kinds=${s} .now=${this.who} ?failed=${this.whoFailed} .refusal=${this.whoRefused} ?readonly=${this.readOnly}
        .by=${this.savedWho?Ys(this.savedWho.saved_by,Ct(this.savedWho.saved_by)):""} .takes=${this.takes} @retry=${()=>{this.whoFor="",this.askWho()}}
        @edit=${()=>this.openPicker()} @members=${()=>this.openPicker(!0)} @remove-place=${i=>this.removePlace(i.detail.place)}></schedule-target-section>
    </div>`}removeEntity(t){this.chosen=this.chosen.filter(e=>e!==t),this.draft={...this.draft,slots:_t(this.draft.slots,t)},this.override&&(this.override={...this.override,slots:_t(this.override.slots,t)}),this.mark()}schedulePreview(t=450){window.clearTimeout(this.previewTimer),this.previewTimer=window.setTimeout(()=>void this.runPreview(),t)}async runPreview(){if(this.loading||this.readOnly&&!this.creating){this.preview=null,this.previewFor=null;return}const t=this.currentDraft();if(!t.slots.length){this.preview=null,this.previewFor=null;return}const e=++this.previewToken;try{const s=await this.askPreview(t);e===this.previewToken&&(this.previewFor=t,this.preview=s),oi("schedule",this.creating?null:this.scheduleId,t).then(i=>{e===this.previewToken&&(this.kavOn=!!i.enabled,this.kavDevTest=!!i.device_test,this.kavDevTestEnd=i.device_test_end??"ask",this.kavConflicts=i.enabled?i.conflicts:[],this.kavSaveWithWarnings=i.save_with_warnings!==!1)}).catch(()=>{e===this.previewToken&&(this.kavConflicts=[],this.kavOn=!1,this.kavDevTest=!1)})}catch{e===this.previewToken&&(this.preview=null,this.previewFor=null)}}sensitiveSig(t){return t.slots.flatMap(e=>e.actions.filter(s=>Rt(s,xt(this.meta,s.entity_id))).map(s=>`${s.service}|${s.entity_id}`)).sort().join(",")}async onSave(){if(this.readOnly||this.saving)return;this.showErrors=!0,this.note="";const{errors:t}=this.validation;if(t.length){const e=t.find(s=>pt(s.path.replace(/^override\./,""))>=0);if(e){const a=(e.path.startsWith("override.")?this.override?.slots:this.draft.slots)?.[pt(e.path.replace(/^override\./,""))];a&&(this.selected=a.uid)}this.phoneTab="settings";return}if(this.override){const e=I(this.override.slots),s=i=>this.draft.target?JSON.stringify([i.map(A),this.wishes(i)]):"";if(JSON.stringify(e)===JSON.stringify(I(this.draft.slots))&&s(this.override.slots)===s(this.draft.slots))this.override=null;else{const i=ve(this.currentDraft(),this.baseline,{days:this.override.days,slots:I(this.override.slots),turns:this.override.slots.map(A),climate:this.wishes(this.override.slots)});await this.askTakeover(i.ok?[i.created,i.originalUpdate].map(a=>a&&this.sent(a).draft.target):[],!0),this.splitDialog={name:`${(this.draft.name??"").trim()||n("תזמון")} · ${this.override.days.map(a=>Z[a]).join(", ")}`};return}}await this.askTakeover([this.sent().draft.target],!1)||await this.persist()}async askTakeover(t,e){this.taking=null,this.saving=!0;const s=await this.takeover(t);return this.saving=!1,this.taking=s&&{...s,split:e},!!s}async persist(t=!1,e=null){const s=this.currentDraft();this.saving=!0,this.saveError=this.unsure="";try{const i=await this.askPreview(s);if(this.previewFor=s,this.preview=i,!i.valid){this.showErrors=!0,this.saving=!1;return}const a=tt(s,this.meta),o=this.creating||this.sensitiveSig(s)!==this.sensitiveSig(this.baseline);if(!t&&(i.requires.confirm_lowering||a.lowering||a.sensitive&&o||i.requires.alarm_code)){this.lowering={summary:a,needsCode:i.requires.alarm_code,kind:"save",error:""},this.saving=!1;return}const l={confirm_lowering:a.lowering||i.requires.confirm_lowering,alarm_code:e};if(this.creating){const c=await as(s,{enabled:this.enabledNew,...l});this.lowering=null,Dt(c)?this.unsure=Tt():(this.savedOk=!0,this.dispatchEvent(new CustomEvent("saved",{detail:{id:c.schedule.id},bubbles:!0,composed:!0})),this.note=n("התזמון נוצר."),this.go(`#/devices/schedules/${encodeURIComponent(c.schedule.id)}`))}else{const c=await mt(this.scheduleId,this.sent(s).draft,this.baseRevision,l);this.lowering=null,this.savedOk=!0,this.adopt(c.schedule),this.note=n("השינויים נשמרו."),this.dispatchEvent(new CustomEvent("saved",{detail:{id:c.schedule.id},bubbles:!0,composed:!0})),this.go(`#/devices/schedules/${encodeURIComponent(c.schedule.id)}`)}}catch(i){this.handleSaveError(i,"save")}this.saving=!1}handleSaveError(t,e){if(e==="save"&&this.creating&&Dt(t)){this.lowering=null,this.unsure=Tt();return}if(t instanceof q){const s=t.body.details??{};if(t.code==="schedule_changed"&&s.current){this.lowering=null,this.conflict={current:s.current};return}if(t.code==="lowering_confirmation_required"||t.code==="code_required"){this.lowering={summary:tt(this.currentDraft(),this.meta),needsCode:t.code==="code_required",kind:e,error:""};return}if(t.code==="wrong_code"&&this.lowering){this.lowering={...this.lowering,error:t.message};return}if(t.code==="validation"||t.code==="slots_overlap"){const i=e==="save"?Ot(Jt(t),this.sent().shown):Jt(t);this.previewFor=this.currentDraft(),this.preview={...this.preview??{valid:!1,warnings:[],upcoming:[],conditional:!1,sensitive:!1,lowering:!1,requires:{sensitive_permission:!1,confirm_lowering:!1,alarm_code:!1}},valid:!1,errors:i.length?i:[{path:"",code:t.code,message:t.message}]},this.showErrors=!0,this.lowering=null;return}}this.lowering&&(this.lowering={...this.lowering,error:F(t)}),this.saveError=F(t)}async persistSplit(t,e=!1,s=null){if(!this.override)return;const i=ve(this.currentDraft(),this.baseline,{days:this.override.days,slots:I(this.override.slots),turns:this.override.slots.map(A),climate:this.wishes(this.override.slots)});if(!i.ok){this.saveError=i.error,this.splitDialog=null;return}const a=[tt(i.created,this.meta),tt(i.originalUpdate??i.afterSplit,this.meta)],o=a.some(d=>d.lowering);if(!e&&(o||a.some(d=>d.sensitive&&this.sensitiveSig(i.created)!==this.sensitiveSig(this.baseline)))){const d={entities:[...new Set(a.flatMap(u=>u.entities))],kinds:[...new Set(a.flatMap(u=>u.kinds))],times:a.map(u=>u.times).filter(Boolean).join(", "),sensitive:a.some(u=>u.sensitive),lowering:o};this.splitDialog={name:t},this.lowering={summary:d,needsCode:!1,kind:"split",error:""};return}this.saving=!0,this.saveError=this.unsure="";const l={confirm_lowering:o,alarm_code:s};let c="split";try{const d=await ns(this.scheduleId,this.baseRevision,i.days,t.trim()||null);if(Dt(d)){this.lowering=this.splitDialog=null,this.unsure=Tt(),this.saving=!1;return}c="update",i.originalUpdate&&await mt(d.original.id,this.sent(i.originalUpdate).draft,d.original.revision,l),await mt(d.created.id,{...this.sent(i.created).draft,name:t.trim()||d.created.name},d.created.revision,l),this.lowering=null,this.splitDialog=null,this.savedOk=!0,this.override=null,this.dispatchEvent(new CustomEvent("saved",{detail:{id:d.original.id},bubbles:!0,composed:!0})),this.go(`#/devices/schedules/${encodeURIComponent(d.original.id)}`)}catch(d){this.splitDialog=null,this.handleSaveError(d,"split"),c==="update"&&(this.saveError=n("הפיצול בוצע, אך שמירת השינויים בתזמון נכשלה: {error} בדקו את שני התזמונים ברשימה.",{error:this.saveError||F(d)}))}this.saving=!1}onLoweringConfirm(t){this.lowering?.kind==="split"?this.persistSplit(this.splitDialog?.name??"",!0,t):this.persist(!0,t)}keepMine(){if(!this.conflict)return;this.baseRevision=this.conflict.current.revision;const t=ot(this.conflict.current);this.held=t.target?t:null,this.savedWho=null,this.conflict=null,this.onSave()}loadLatest(){this.conflict&&(this.adopt(this.conflict.current),this.mark())}restoreStash(){if(!this.stash)return;const t=this.stash.draft;this.draft={...t,slots:Q(St(t.slots,t.target).map(B),this.sunNow).slots},this.stash=null,rt(st+this.loadedFor,U()),this.mark()}dropStash(){this.stash=null,rt(st+this.loadedFor,U())}slotView(t,e,s){const i=ut(t,this.sunNow)??{start:0,end:1},a=this.draft.target?A(t):As(t,this.classOf),o=L(t.actions),l=!!this.lockedUids[t.uid],c=o[0],d=this.draft.target?this.turnText(t):c?`${K({service:c.service,data:c.data})}${o.length>1?` +${o.length-1}`:""}`:n("בחרו פעולה"),u=bt(t.start),m=t.stop?bt(t.stop):null,S=M=>ds(M).replace(/ ([+−])/," ‎$1"),k=`${S(u)}${t.stop?`–${t.stop==="00:00:00"?"00:00":S(m)}`:""}`,p=t.actions.some(M=>{const Vt=M.entity_id?this.meta.get(M.entity_id):void 0;return Pe(M,Vt?.class??null,Vt?.actions)}),Kt=t.actions.some(M=>Rt(M,xt(this.meta,M.entity_id))),Ue=!!this.errorsByUid()[t.uid]?.length;return{key:t.uid,start:i.start,end:i.end,category:l?"custom":a,title:d,timeLabel:k,icon:Wi[a],point:t.stop==null,sunStart:fe(t.start),sunEnd:fe(t.stop),locked:l,sensitive:Kt,lowering:p,invalid:this.showErrors&&Ue,conflict:this.views().conflicts.has(t.uid),aria:`${n("משבצת {n} מתוך {count}",{n:e+1,count:s})}: ${d}, ${k}${p?`, ${n("פותח או מנטרל")}`:Kt?`, ${n("פעולה רגישה")}`:""}${l?`, ${n("לקריאה בלבד")}`:""}`}}kavConflictUids(){const t=new Set;for(const e of this.kavConflicts){const s=Et(e),i=s===null?void 0:this.draft.slots[s];i&&t.add(i.uid)}return t}moveConflictSlot(t){const e=Et(t),s=ke(t),i=e===null?void 0:this.draft.slots[e];if(!i||!s||this.override)return;const a=this.draft.slots.findIndex(l=>l.uid===i.uid),o=he(this.draft.slots,a,s.delta,this.opts);this.setWork(o.slots,i.uid)}views(){return this.viewCache??={conflicts:this.kavConflictUids(),bySlots:new Map}}slotViews(t){const e=this.views().bySlots;let s=e.get(t);return s||e.set(t,s=t.map((i,a)=>this.slotView(i,a,t.length))),s}gridRows(){const t=Is(this.draft.weekdays),e=X[new Date().getDay()],s=this.override;return t?t.map(i=>{const a=!!s&&s.days.includes(i.day),o=a?s.slots:this.draft.slots;return{key:i.day,label:j[i.day],sub:i.active?i.day===e?n("היום"):s?a?n("פיצול"):n("מקושר"):i.linked>1?n("מקושר"):"":i.day===e?n("היום"):"",today:i.day===e,active:i.active,slots:i.active?this.slotViews(o):[],addLabel:n("הוספת {day} לתזמון",{day:j[i.day]}),readOnly:!!s&&!a}}):[{key:"all",label:lt(this.draft.weekdays),active:!0,slots:this.slotViews(this.draft.slots)}]}nextByUid(){const t={},e=this.preview?.upcoming??[],s=this.draft.conditions.items.length>0;for(const i of e){const a=this.draft.slots[i.slot_index];a&&!t[a.uid]&&(t[a.uid]=`${$t(i.at)}${s?` · ${n("בתנאי")}`:""}`)}return t}renderBanners(){const t=this.schedule?.read_only?.reasons??[];return r`
      ${this.readOnly&&!this.creating&&this.schedule?r`<div class="banner warn" data-readonly-banner><sw-icon name="lock" size="16"></sw-icon><div>${n("מצב צפייה.")}${t.length?r` ${t.map(e=>r`<div>${e.message}</div>`)}`:h}</div></div>`:this.creating&&this.readOnly?r`<div class="banner warn" data-readonly-banner><sw-icon name="lock" size="16"></sw-icon><div>${n("שמירת תזמונים אינה זמינה כרגע.")}</div></div>`:h}
      ${this.gone?r`<div class="banner err" data-gone-banner><sw-icon name="warning" size="16"></sw-icon><span>${n("התזמון נמחק במקום אחר.")}</span></div>`:h}
      ${this.conflict?r`<div class="banner err" role="alert" data-conflict-banner>
            <sw-icon name="warning" size="16"></sw-icon>
            <span><b>${n("התזמון שונה במקום אחר")}</b> (${n("גרסה {from} ← {to}",{from:this.baseRevision.slice(0,4),to:this.conflict.current.revision.slice(0,4)})}). ${n("השינויים שלכם עדיין לא נשמרו.")}</span>
            <span class="sp"></span>
            <sw-button size="sm" data-conflict-compare @click=${()=>this.compareOpen=!0}>${n("השוואה")}</sw-button>
            <sw-button size="sm" data-conflict-latest @click=${()=>this.loadLatest()}>${n("טעינת הגרסה החדשה")}</sw-button>
            <sw-button size="sm" variant="danger" data-conflict-mine @click=${()=>this.keepMine()}>${n("שמירה בכל זאת")}</sw-button>
          </div>`:h}
      ${this.saveError?r`<div class="banner err" role="alert" data-save-error><sw-icon name="warning" size="16"></sw-icon><span><b>${n("השמירה לא הושלמה.")}</b> ${this.saveError}</span><span class="sp"></span><sw-button size="sm" data-save-retry @click=${()=>this.onSave()}>${n("ניסיון נוסף")}</sw-button></div>`:h}
      ${this.unsure?r`<div class="banner warn" role="alert" data-save-unsure><sw-icon name="warning" size="16"></sw-icon><span>${this.unsure}</span></div>`:h}
      ${this.note?r`<div class="banner ok" role="status" data-note>${this.note}</div>`:h}
      ${this.stash?r`<div class="banner info" data-stash-banner><sw-icon name="info" size="16"></sw-icon><span>${n("נמצאה טיוטה שלא נשמרה מהעריכה הקודמת.")}</span><span class="sp"></span><sw-button size="sm" data-stash-restore @click=${()=>this.restoreStash()}>${n("שחזור")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.dropStash()}>${n("התעלמות")}</sw-button></div>`:h}
      ${this.override?r`<div class="banner info" data-override-banner><sw-icon name="link" size="16"></sw-icon><span>${n("עורכים רק את {days}. בשמירה יפוצל תזמון נפרד ליום הזה.",{days:this.override.days.map(e=>j[e]).join(", ")})}</span><span class="sp"></span><sw-button size="sm" data-override-cancel @click=${()=>this.cancelOverride()}>${n("ביטול הפיצול")}</sw-button></div>`:h}
      ${this.status&&!this.status.writable&&!this.readOnly?r`<div class="banner warn"><sw-icon name="offline" size="16"></sw-icon><span>${n("שמירת שינויים אינה זמינה כרגע.")}</span></div>`:h}`}renderLegend(){return r`<div class="legend" aria-label=${n("מקרא צבעים")}>
      ${fi.map(t=>r`<span class="k"><span class="sw c-${t.cat}"></span>${t.label}</span>`)}
      <span class="k"><sw-icon name="clock" size="12"></sw-icon>${n("זריחה / שקיעה (משוער)")}</span>
      <span class="k"><span class="now"></span>${n("עכשיו")}</span>
    </div>`}renderBoard(){const t=this.gridRows(),e=W(this.draft.weekdays),s=e?.length??0,i=this.readOnly,a=t.find(d=>d.key===this.day)??t[0],o=this.phone&&this.view==="day",l=this.work,c=this.override?this.override.days:null;return r`<div class="card" data-board>
      <div class="toolbar">
        <sw-segmented label=${n("תצוגה")} value=${this.view} @change=${d=>this.setView(d.detail.value)}
          .options=${[{value:"week",label:n("שבוע"),icon:r`<sw-icon name="calendar" size="14"></sw-icon>`,attrs:{"data-view-btn":"week"}},{value:"day",label:n("יום"),icon:r`<sw-icon name="clock" size="14"></sw-icon>`,attrs:{"data-view-btn":"day"}},{value:"table",label:n("טבלה"),icon:r`<sw-icon name="list" size="14"></sw-icon>`,attrs:{"data-view-btn":"table"}}]}></sw-segmented>
        <span class="sp"></span>
        ${this.view==="table"?h:r`<label class="snap">${n("הצמדה")} <select data-snap aria-label=${n("הצמדת זמן")} .value=${String(this.snap)} @change=${d=>this.snap=Number(d.target.value)}>
              ${[5,15,30].map(d=>r`<option value=${d} ?selected=${this.snap===d}>${n("{n} דק׳",{n:d})}</option>`)}
            </select></label>`}
        ${i||this.view==="table"?h:r`<sw-button size="sm" icon="plus" data-add-slot @click=${()=>this.onAddButton()}>${n("משבצת")}</sw-button>`}
      </div>
      ${this.view==="table"?h:this.renderLegend()}
      ${this.view==="table"||!e?h:r`<div class="linked">
            ${s>1&&!this.override?r`<span class="chip" data-linked-chip><sw-icon name="link" size="12"></sw-icon>${n("{n} ימים מקושרים",{n:s})}</span><span>${n("כל שינוי במשבצת חל על כל הימים: {days}.",{days:lt(this.draft.weekdays)})}</span>`:h}
            ${this.canSplit?r`<sw-button size="sm" icon="link" data-split-start @click=${()=>this.startOverride([this.day])}>${n("עריכה רק ל{day}…",{day:j[this.day]})}</sw-button>`:h}
            ${c?r`<span class="chip" data-override-chip>${n("עורכים: {days}",{days:c.map(d=>Z[d]).join(", ")})}</span>`:h}
          </div>`}
      ${this.view==="day"&&e?r`<div class="dayrow" role="group" aria-label=${n("בחירת יום")}>${t.map(d=>r`<button type="button" class=${d.active?"":"off"} data-day-btn=${d.key} aria-pressed=${this.day===d.key} @click=${()=>this.day=d.key}><b>${Z[d.key]}</b><small>${d.today?n("היום"):d.active?n("בתזמון"):n("לא בתזמון")}</small></button>`)}</div>`:h}
      ${this.view==="table"?r`<schedule-table-view
            .slots=${l}
            .meta=${this.meta}
            .sun=${this.sunNow}
            .snap=${this.snap}
            .allowNegativeSun=${this.allowNegativeSun}
            .readOnly=${i}
            .selected=${this.selected}
            .lockedUids=${this.lockedUids}
            .errorsByUid=${this.errorsByUid()}
            .nextByUid=${this.nextByUid()}
            .pairOf=${this.pairOf}
            .onPlace=${this.placeName()}
            .offOnly=${jt(this.draft.target?.kinds??[],this.kinds)}
            .air=${this.draft.target?.kinds.includes("climate")?{now:this.who??this.whoBefore,required:Me(this.draft.target.kinds,this.kinds)}:null}
            @slots-change=${d=>this.setWork(d.detail.slots,d.detail.uid)}
            @slot-change=${d=>this.onSlotChange(d.detail.slot)}
            @slot-select=${d=>this.selected=d.detail.uid}
            @slot-delete=${d=>this.removeAt(this.idxOf(d.detail.uid))}
            @slot-duplicate=${d=>this.onDuplicate(d.detail.uid)}
            @slot-add=${()=>this.onAddButton()}
          ></schedule-table-view>`:r`<sw-schedule-grid
            data-grid
            .rows=${this.view==="day"&&a?[a]:t}
            .snap=${this.snap}
            .editable=${!i}
            .sun=${this.sunNow}
            .now=${this.nowMin}
            .selected=${this.selected}
            .orientation=${o?"vertical":"horizontal"}
            @slot-select=${d=>this.onGrid("slot-select",d.detail)}
            @slot-create=${d=>this.onGrid("slot-create",d.detail)}
            @slot-move=${d=>this.onGrid("slot-move",d.detail)}
            @slot-resize=${d=>this.onGrid("slot-resize",d.detail)}
            @slot-remove=${d=>this.onGrid("slot-remove",d.detail)}
            @row-add=${d=>this.onGrid("row-add",d.detail)}
            @row-select=${d=>this.onGrid("row-select",d.detail)}
          ></sw-schedule-grid>
          ${i?h:r`<div class="foot">${n("גררו על ציר ריק ליצירה · גררו משבצת להזזה · משכו קצה לשינוי אורך · הצמדה ל־{n} דקות · הקצה העבה הוא רגע הביצוע",{n:this.snap})}</div>`}`}
    </div>`}renderPanel(){const t=this.idxOf(this.selected),e=t>=0?this.work[t]:null;if(!e)return h;const s=this.pairOf(t)!==null,i=this.errorsByUid()[e.uid]??[];return r`<div class="card panelcard" data-panel-card>
      <schedule-slot-panel
        .slotData=${e}
        .index=${t}
        .count=${this.work.length}
        .meta=${this.meta}
        .entityIds=${this.entityIds}
        .allowNegativeSun=${this.allowNegativeSun}
        .readOnly=${this.readOnly}
        .locked=${this.lockedUids[e.uid]??[]}
        .errors=${i}
        .paired=${s}
        .canPair=${!!this.offFor(t)}
        .onPlace=${this.placeName()}
        .kinds=${this.draft.target?this.targetWords(this.draft.target).kinds:[]}
        .who=${this.who??this.whoBefore}
        .canCopyDays=${!!W(this.draft.weekdays)}
        @slot-change=${a=>this.onSlotChange(a.detail.slot)}
        @slot-delete=${()=>this.removeAt(t)}
        @slot-duplicate=${()=>this.onDuplicate(e.uid)}
        @slot-copy-days=${()=>this.openCopyDays()}
        @slot-close=${()=>this.selected=""}
        @pair-off=${a=>this.onPairOff(a.detail.on)}
      ></schedule-slot-panel>
    </div>`}renderKavConflicts(){const t=this.kavConflicts;return!t.length||this.readOnly?h:r`<div class="kav-vbox" role="status" data-kav-conflicts><b><sw-icon name="warning" size="16"></sw-icon>${xe(t.length)}<small>· ${this.kavSaveWithWarnings?n("אפשר לשמור עם אזהרות"):n("יש לטפל באזהרות לפני השמירה")}</small></b>
      ${t.map(e=>r`<div class="kav-iss" data-kav-conflict=${e.other.id}><b>${e.title}</b><span>${e.detail}</span>
        ${(()=>{const s=ke(e),i=Et(e),a=i===null?void 0:this.draft.slots[i],o=!!a&&bt(a.start)?.kind==="fixed";return s&&o&&!this.override&&!this.readOnly?r`<sw-button size="sm" data-kav-move-slot @click=${()=>this.moveConflictSlot(e)}>${n("הזזת המשבצת ל־{time}",{time:s.to})}</sw-button>`:h})()}
        <sw-button size="sm" data-kav-open-other @click=${()=>Yt(e.other.kind==="schedule"?`/devices/schedules/${encodeURIComponent(e.other.id)}/edit`:`/devices/automations/${encodeURIComponent(e.other.id)}`)}>${e.other.kind==="schedule"?n("פתיחת התזמון"):n("פתיחת האוטומציה")}</sw-button></div>`)}
    </div>`}renderSide(){const t=this.validation,e=this.readOnly,s=this.draft,i=W(s.weekdays),a=this.idleIds,o=this.entityIds.filter(p=>!a.includes(p)),l=this.preview?.upcoming?.length?this.preview.upcoming:this.schedule?.upcoming?.length?this.schedule.upcoming:rs(this.currentDraft(),new Date,this.sunNow),c=s.conditions.items.length>0,d=this.status?.settings.shabbat_sensor??null,u=t.warnings.filter(p=>p.path.startsWith("conditions")),m=this.lostPlace,S=!!s.target&&!this.whoFailed&&Js(this.who),k=p=>this.runSummary(p);return r`<aside class="card side" data-side>
      ${this.renderKavConflicts()}
      <div class="status ${t.errors.length&&this.showErrors?"bad":t.errors.length?"":"ok"}" data-validation-status style=${m||S&&!t.errors.length||t.errors.length&&!this.showErrors?"display:none":""}>
        <sw-icon name=${t.errors.length?"warning":"check"} size="16"></sw-icon>
        ${t.errors.length?r`<ul>${t.errors.map(p=>r`<li><button type="button" @click=${()=>this.jumpTo(p)}>${p.message}</button></li>`)}</ul>`:r`<span>${e?n("התזמון תקין."):n("התזמון תקין ומוכן לשמירה.")}${t.warnings.filter(p=>!p.path.startsWith("conditions")).map(p=>r`<div>${p.message}</div>`)}${s.target&&this.who&&!this.whoFailed&&s.slots.length?Xs(this.who).map(p=>r`<div data-target-effect>${p}</div>`):h}</span>`}
      </div>
      <div class="sec">
        <h4>${n("פרטים")} ${this.schedule?.sensitive||this.entityIds.some(p=>this.meta.get(p)?.sensitive)?r`<span class="chip sens"><sw-icon name="shield" size="12"></sw-icon>${n("רגיש")}</span>`:h}</h4>
        <div class="field"><label for="name">${n("שם")}</label><input id="name" type="text" data-editor-name maxlength="80" ?disabled=${e} .value=${s.name??""} placeholder=${this.creating?n("שם התזמון"):""} @input=${p=>this.patch({name:p.target.value})} /></div>
        ${this.creating&&!e?r`<div class="field"><sw-toggle .checked=${this.enabledNew} label=${n("התזמון פעיל")} @change=${p=>this.enabledNew=p.detail.checked}></sw-toggle></div>`:h}
        ${s.tags.length||this.status?.capabilities.tags?r`<div class="tags" data-tags>${s.tags.map(p=>r`<span class="chip">${p}</span>`)}</div>`:h}
      </div>
      ${s.target?this.renderTarget(s.target):m?r`<div class="sec" data-devices><h4>${n("התקנים")}</h4><p class="idle" role="status" data-place-unknown>${m.message}</p></div>`:r`<div class="sec" data-devices>
        <h4>${n("התקנים")} <small>(${o.length})</small></h4>
        <div class="tags">${o.map(p=>r`<span class="ent">${this.meta.get(p)?.name??p}${e?h:r`<button type="button" aria-label=${n("הסרת {name}",{name:this.meta.get(p)?.name??p})} @click=${()=>this.removeEntity(p)}><sw-icon name="close" size="12"></sw-icon></button>`}</span>`)}</div>
        ${a.length?r`<p class="idle" role="status" data-not-included>${Ae(a.map(p=>this.meta.get(p)))}</p>`:h}
        ${e?h:r`<div style="margin-block-start:8px"><sw-button size="sm" icon="plus" data-open-picker @click=${()=>this.openPicker()}>${n("בחירת התקנים…")}</sw-button></div>`}
      </div>`}
      <div class="sec" data-days>
        <h4>${n("ימים")}</h4>
        <div class="days" role="group" aria-label=${n("ימי התזמון")}>
          ${X.map(p=>r`<button type="button" data-day-chip=${p} aria-pressed=${!!i?.includes(p)} aria-label=${j[p]} ?disabled=${e||!!this.override} @click=${()=>this.patch({weekdays:ce(s.weekdays,p)})}>${Z[p]}</button>`)}
        </div>
        ${i?h:r`<div class="chip">${lt(s.weekdays)}</div>`}
        ${e?h:r`<div class="quick">
          <button type="button" data-days-preset="daily" ?disabled=${!!this.override} @click=${()=>this.patch({weekdays:["daily"]})}>${n("כל יום")}</button>
          <button type="button" data-days-preset="work" ?disabled=${!!this.override} @click=${()=>this.patch({weekdays:["sun","mon","tue","wed","thu"]})}>${n("א׳–ה׳")}</button>
          <button type="button" data-days-preset="weekend" ?disabled=${!!this.override} @click=${()=>this.patch({weekdays:["fri","sat"]})}>${n("סוף שבוע")}</button>
        </div>`}
      </div>
      <div class="sec" data-repeat>
        <h4>${n("חזרה")}</h4>
        <div class="repeat" role="group" aria-label=${n("חזרה")}>
          ${["repeat","pause","single"].map(p=>r`<button type="button" data-repeat-btn=${p} aria-pressed=${s.repeat===p} ?disabled=${e} @click=${()=>this.patch({repeat:p})}>${{repeat:n("חוזר"),pause:n("פעם אחת, מושהה"),single:n("פעם אחת, נמחק")}[p]}</button>`)}
        </div>
        ${s.repeat==="single"?r`<div class="hint" style="color:var(--sw-warning-text)" data-single-warning>${n("התזמון יימחק אחרי ההרצה האחרונה.")}</div>`:h}
      </div>
      <div class="sec" data-period>
        <h4>${n("תקופה")}</h4>
        <div class="dates">
          <div class="field"><label for="from">${n("מתאריך")}</label><input id="from" type="date" lang=${At()} data-date-from ?disabled=${e} .value=${s.start_date??""} @change=${p=>this.patch({start_date:p.target.value||null})} /></div>
          <div class="field"><label for="to">${n("עד תאריך")}</label><input id="to" type="date" lang=${At()} data-date-to ?disabled=${e} .value=${s.end_date??""} @change=${p=>this.patch({end_date:p.target.value||null})} /></div>
        </div>
      </div>
      <div class="sec" data-conditions-sec>
        <h4>${n("תנאים")} <small>${c?"":n("ללא תנאים")}</small></h4>
        <schedule-conditions
          .conditions=${s.conditions}
          .views=${this.schedule?.conditions.items??[]}
          .sensor=${d}
          .canConfigure=${!!this.status?.can.configure}
          .warnings=${u}
          .readOnly=${e}
          @conditions-change=${p=>{p.detail.names&&(this.condNames={...this.condNames,...p.detail.names}),this.patch({conditions:p.detail.conditions})}}
          @preset-motzash=${()=>this.applyMotzash()}
        ></schedule-conditions>
      </div>
      <div class="sec" data-upcoming>
        <h4>${n("ההרצות הבאות")}</h4>
        ${l.length?r`<ul class="runs">${l.slice(0,5).map(p=>r`<li><span>${$t(p.at)}${c?r` <span class="cond">· ${n("בתנאי")}</span>`:h}</span><span>${k(p)}</span></li>`)}</ul>`:r`<div class="hint">${n("אין הרצה קרובה.")}</div>`}
      </div>
    </aside>`}condView(){const t=this.draft.conditions,e=this.status?.settings.shabbat_sensor?.entity_id??null,s={...this.condNames};for(const i of this.schedule?.conditions.items??[])s[i.entity_id]=i.name;return this.status?.settings.shabbat_sensor&&(s[this.status.settings.shabbat_sensor.entity_id]=this.status.settings.shabbat_sensor.name),{items:t.items.map(i=>({...i,name:s[i.entity_id]??i.entity_id,readable:!0,state:null,available:null,locked:!1})),type:t.type,track:t.track,uniform:!0,summary:ls(t,s,e),preset:os(t,e)}}placeName(){return this.draft.target?Zs(this.targetWords(this.draft.target).places.map(t=>t.name))||$("עוד לא נבחר מקום"):""}runSummary(t){return this.draft.target?this.slotSummaryText(t.slot_index):t.summary??this.slotSummaryText(t.slot_index)}slotSummaryText(t){const e=this.draft.slots[t];if(!e)return"";if(this.draft.target)return`${this.turnText(e)} · ${this.placeName()}`;const s=L(e.actions)[0];return s&&this.lostPlace?`${K({service:s.service})} · ${ti()}`:s?`${K({service:s.service,data:s.data})} · ${s.entities.map(i=>i?this.meta.get(i)?.name??i:"").join(", ")}`:""}applyMotzash(){const t=this.status?.settings.shabbat_sensor?.entity_id;if(!t||this.readOnly)return;const e=Ms(t),s={weekdays:e.weekdays,conditions:e.conditions};if(!this.draft.slots.length){const i=B({start:e.start,stop:null,actions:[]});this.draft.target?s.slots=[{...i,turn:"off"}]:s.slots=ue([{...i,intent:{kind:"off"}}],this.entityIds.map(a=>this.meta.get(a)).filter(a=>!!a))}this.override=null,this.patch(s)}jumpTo(t){const e=t.path.startsWith("override."),s=pt(t.path.replace(/^override\./,"")),i=e?this.override?.slots:this.draft.slots;s>=0&&i?.[s]&&(this.selected=i[s].uid,this.phoneTab="board",this.reveal())}compareTargets(t){const e=this.draft.target,s=ot(t).target,i=l=>l?{...l,slots:[],climate:[]}:null;if(ft(i(e),i(s)))return[];const a=(l,c,d)=>`${Qs(l,c)}${d?` · ${$("הוחרגו {n}",{n:d})}`:""}`,o=e?this.targetWords(e):null;return[{label:$("אזור שלם"),mine:o&&e?a(o.places,o.kinds,e.excluded.length):$("לא"),theirs:t.target?a(t.target.places,t.target.kinds,t.target.excluded.length):$("לא")}]}renderDialogs(){const t=this.conflict?Ws(this.currentDraft(),ot(this.conflict.current),s=>s?this.meta.get(s)?.name??s:n("ללא התקן"),lt):[];this.conflict&&t.push(...this.compareTargets(this.conflict.current));const e=new Set(W(this.draft.weekdays)??[]);return r`
      <schedule-entity-picker ?open=${this.pickerOpen} ?areaOffered=${!!this.status} ?areaAble=${this.status?.capabilities.area_target===!0} .areaBlock=${this.status?.write_block??""} .target=${this.draft.target??null} .placeNames=${this.places} .kindNames=${this.kinds} .turns=${this.draft.slots.map(A)}
        .scheduleId=${this.creating?"":this.scheduleId} ?startMembers=${this.pickerMembers} @confirm-area=${s=>this.onArea(s.detail)}
        .selected=${this.entityIds} .problem=${this.pickProblem} .acts=${this.acts} .joins=${this.joins} @close=${()=>this.pickerOpen=!1} @confirm=${s=>this.onPicked(s.detail.ids,s.detail.entities)}></schedule-entity-picker>
      <schedule-lowering-dialog
        ?open=${!!this.lowering}
        .summary=${this.lowering?.summary??{entities:[],kinds:[],times:"",sensitive:!0,lowering:!0}}
        .needsCode=${this.lowering?.needsCode??!1}
        .busy=${this.saving}
        .error=${this.lowering?.error??""}
        @confirm=${s=>this.onLoweringConfirm(s.detail.alarm_code)}
        @close=${()=>this.lowering=null}
      ></schedule-lowering-dialog>
      <sw-dialog ?open=${!!this.splitDialog&&!this.lowering} heading=${n("פיצול התזמון")} data-split-dialog @close=${()=>this.splitDialog=null}>
        ${this.override?r`<div>${n("נפצל לשני תזמונים:")} <b>${this.override.days.map(s=>j[s]).join(", ")}</b> ${n("יהיו תזמון נפרד, ו")}<b>${n("שאר הימים")}</b> ${n("יישארו בתזמון הנוכחי. שני התזמונים יכללו את אותם התקנים, תנאים ותקופה.")}</div>
              <div class="field" style="margin-block-start:10px"><label for="split-name">${n("שם התזמון החדש")}</label><input id="split-name" type="text" data-split-name style="inline-size:100%" .value=${this.splitDialog?.name??""} @input=${s=>this.splitDialog={name:s.target.value}} /></div>`:h}
        ${this.taking?.split?r`<div style="margin-block-start:var(--sw-s-2)" data-split-takes>${be(this.taking).map(s=>r`<div>${s}</div>`)}</div>`:h}
        <div slot="footer" style="display:contents">
          <sw-button ?disabled=${this.saving} @click=${()=>this.splitDialog=null}>${n("ביטול")}</sw-button>
          <sw-button variant="primary" data-split-ok ?disabled=${this.saving} @click=${()=>void this.persistSplit(this.splitDialog?.name??"")}>${this.saving?n("מפצל…"):n("פיצול ושמירה")}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${!!this.taking&&!this.taking.split} heading=${$("התזמון יפעל לפי ההרשאות שלך")} data-takes-dialog @close=${()=>this.taking=null}>
        ${this.taking?be(this.taking).map(s=>r`<p style="margin:0 0 var(--sw-s-2)">${s}</p>`):h}
        <div slot="footer" style="display:contents">
          <sw-button data-takes-cancel @click=${()=>this.taking=null}>${n("ביטול")}</sw-button>
          <sw-button variant="primary" data-takes-ok @click=${()=>{this.taking=null,this.persist()}}>${$("שמירה")}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${this.copyOpen} heading=${this.override?n("העתקת הסידור לימים"):n("העתקה לימים")} data-copy-dialog @close=${()=>this.copyOpen=!1}>
        <div class="days" role="group" aria-label=${n("ימים")}>
          ${X.map(s=>{const i=e.has(s),a=this.copyPick.includes(s)||!this.override&&i,o=this.override?!i:i;return r`<button type="button" data-copy-day=${s} aria-pressed=${a} ?disabled=${o} aria-label=${j[s]} @click=${()=>this.copyPick=this.copyPick.includes(s)?this.copyPick.filter(l=>l!==s):[...this.copyPick,s]}>${Z[s]}</button>`})}
        </div>
        <div class="hint">${this.override?n("הימים שיקבלו את הסידור הזה (כולם יפוצלו יחד לתזמון נפרד)."):n("הימים שנוספים לתזמון יקבלו את אותן משבצות, כמו שאר הימים המקושרים.")}</div>
        <div slot="footer" style="display:contents">
          <sw-button @click=${()=>this.copyOpen=!1}>${n("ביטול")}</sw-button>
          <sw-button variant="primary" data-copy-ok @click=${()=>this.applyCopyDays()}>${n("אישור")}</sw-button>
        </div>
      </sw-dialog>
      <sw-dialog ?open=${this.kavDry} heading=${n("בדיקה בלי הפעלה")} data-kav-dry-dialog @close=${()=>this.kavDry=!1}>
        <div class="hint">${n("לא מופעל דבר. כך התזמון יפעל בפעמים הקרובות לפי מה שמוצג עכשיו, כולל שינויים שעוד לא נשמרו.")}</div>
        ${(this.preview?.upcoming??[]).length?r`<ul class="runs">${(this.preview?.upcoming??[]).slice(0,10).map(s=>r`<li><span>${$t(s.at)}</span><span>${this.runSummary(s)}</span></li>`)}</ul>`:r`<div>${n("אין הרצה קרובה.")}</div>`}
        ${this.kavConflicts.length?r`<div class="hint" data-kav-dry-conflicts>${xe(this.kavConflicts.length)} ${n("בהתנגשות עם פריטים אחרים (מוצגות בתיבה שמעל הלוח).")}</div>`:h}
        <div slot="footer" style="display:contents"><sw-button variant="primary" @click=${()=>this.kavDry=!1}>${n("סגירה")}</sw-button></div>
      </sw-dialog>
      <sw-dialog ?open=${this.kavDevOpen} heading=${n("בדיקה על ההתקן")} data-kav-devtest-dialog @close=${()=>this.kavDevOpen=!1}>
        ${this.kavDevOpen?r`<kav-device-test source="schedule" .itemId=${this.scheduleId} .draft=${this.currentDraft()} .flags=${{device_test_end:this.kavDevTestEnd}}
          @test-close=${()=>this.kavDevOpen=!1}></kav-device-test>`:h}
      </sw-dialog>
      <sw-dialog ?open=${this.compareOpen} heading=${n("השוואה לגרסה החדשה")} data-compare-dialog @close=${()=>this.compareOpen=!1}>
        ${t.length?r`<table style="inline-size:100%;border-collapse:collapse;font-size:var(--sw-fs-sm)">
              <thead><tr><th style="text-align:start;padding:4px">${n("שדה")}</th><th style="text-align:start;padding:4px">${n("אצלכם")}</th><th style="text-align:start;padding:4px">${n("בגרסה החדשה")}</th></tr></thead>
              <tbody>${t.map(s=>r`<tr style="vertical-align:top"><td style="padding:4px;font-weight:600">${s.label}</td><td style="padding:4px;white-space:pre-line">${s.mine}</td><td style="padding:4px;white-space:pre-line">${s.theirs}</td></tr>`)}</tbody>
            </table>`:r`<div>${n("אין הבדלים בתוכן.")}</div>`}
        <div slot="footer" style="display:contents"><sw-button variant="primary" @click=${()=>this.compareOpen=!1}>${n("סגירה")}</sw-button></div>
      </sw-dialog>
      <sw-dialog ?open=${!!this.leave} heading=${n("יש שינויים שלא נשמרו")} data-leave-dialog @close=${()=>this.leave=null}>
        <div>${n("אם תצאו עכשיו, השינויים שערכתם יאבדו.")}</div>
        <div slot="footer" style="display:contents">
          <sw-button data-leave-stay @click=${()=>this.leave=null}>${n("הישארות")}</sw-button>
          <sw-button variant="danger" data-leave-go @click=${()=>this.leave&&this.go(this.leave.href)}>${n("יציאה בלי לשמור")}</sw-button>
        </div>
      </sw-dialog>`}render(){if(this.loading)return r`<sw-page wide heading=${n("עריכת תזמון")}><sw-state-panel state="loading" data-editor-state="loading"></sw-state-panel></sw-page>`;if(this.forbidden||this.loadError&&!this.schedule&&!this.creating)return r`<sw-page wide heading=${n("עריכת תזמון")} crumbs=${`${n("תזמונים")}|${n("עריכה")}`}><sw-state-panel icon="calendar" data-editor-state=${this.forbidden?"forbidden":"error"} state=${this.forbidden?"forbidden":"error"} heading=${this.forbidden?n("התזמון לא נמצא"):""} hint=${this.forbidden?n("ייתכן שנמחק, או שאינו בהרשאתכם."):this.loadError} actionLabel=${this.forbidden?"":n("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;if(this.creating&&!this.status?.can.manage&&this.status)return r`<sw-page wide heading=${n("תזמון חדש")} crumbs=${`${n("תזמונים")}|${n("חדש")}`}><sw-state-panel data-editor-state="forbidden" state="forbidden" hint=${n("אין הרשאה ליצור תזמונים.")}></sw-state-panel></sw-page>`;const t=(this.draft.name??"").trim()||(this.schedule?.display_name??(this.creating?n("תזמון חדש"):n("תזמון"))),e=this.readOnly,s=this.entityIds.some(i=>this.meta.get(i)?.sensitive)||!!this.schedule?.sensitive;return r`<sw-page wide heading=${t} crumbs=${`${n("תזמונים")}|${this.creating?n("חדש"):n("עריכה")}`} data-editor data-editor-mode=${e?"view":this.creating?"new":"edit"}>
      <div slot="actions" class="actions">
        ${this.schedule?r`<span class="ver" title=${n("גרסה")}>${n("גרסה {rev}",{rev:this.schedule.revision.slice(0,4)})}</span>`:h}
        <schedule-condition-chip data-condition-chip .conditions=${this.condView()}></schedule-condition-chip>
        ${s?r`<sw-schedule-markers data-sensitive-badge .sensitive=${!0} .lowering=${tt(this.currentDraft(),this.meta).lowering}></sw-schedule-markers>`:h}
        ${this.kavOn&&!e?r`<sw-button icon="play" data-kav-dry @click=${()=>this.kavDry=!0}>${n("בדיקה בלי הפעלה")}</sw-button>`:h}
        ${this.kavDevTest&&!e&&!this.creating&&!this.draft.target?r`<sw-button icon="play" data-kav-devtest @click=${()=>this.kavDevOpen=!0}>${n("בדיקה על ההתקן")}</sw-button>`:h}
        <sw-button data-editor-cancel @click=${()=>this.cancel()}>${e?Ke("actions.back"):n("ביטול")}</sw-button>
        ${e?h:this.kavConflicts.length?r`<sw-button icon="warning" data-editor-save data-editor-save-warnings ?disabled=${!this.dirty||this.saving||!this.kavSaveWithWarnings} @click=${()=>void this.onSave()}>${this.saving?n("שומר…"):n("שמירה עם אזהרות")}</sw-button>`:r`<sw-button variant="primary" icon="check" data-editor-save ?disabled=${!this.dirty||this.saving} @click=${()=>void this.onSave()}>${this.saving?n("שומר…"):n("שמירה")}</sw-button>`}
      </div>
      ${this.renderBanners()}
      <div class="tabs" role="tablist">
        <button type="button" role="tab" aria-selected=${this.phoneTab==="board"} data-phone-tab="board" @click=${()=>this.phoneTab="board"}>${n("לוח זמנים")}</button>
        <button type="button" role="tab" aria-selected=${this.phoneTab==="settings"} data-phone-tab="settings" @click=${()=>this.phoneTab="settings"}>${n("הגדרות")}</button>
      </div>
      <div class="layout" data-tab=${this.phoneTab} ?inert=${this.saving}>
        <div class="col boardcol">${this.renderBoard()}${this.renderPanel()}</div>
        ${this.renderSide()}
      </div>
      ${this.renderDialogs()}
    </sw-page>`}};g.styles=[...Ve,Ge,He,G`
    /* KAV079-295: the conflict box of the schedule editor (mockup r079 state 7) */
    .kav-vbox { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border-radius: var(--sw-r-lg); margin-block-end: 10px;
      background: color-mix(in srgb, var(--dv-warning) 10%, transparent); border: 1px solid color-mix(in srgb, var(--dv-warning) 35%, transparent); }
    .kav-vbox > b { display: flex; gap: 8px; align-items: center; }
    .kav-vbox > b small { font-weight: var(--sw-fw-regular); color: var(--dv-text-2, var(--sw-text-2)); }
    .kav-iss { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; }
    .kav-iss span { font-size: var(--sw-fs-sm); color: var(--dv-text-2, var(--sw-text-2)); }
    :host {
      display: block;
      min-block-size: 100%;
    }
    .actions {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    .ver {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-pill);
      padding: 1px 8px;
      font-family: var(--sw-font-mono);
    }
    .banner {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      border: 1px solid transparent;
    }
    .banner .sp {
      flex: 1;
      min-inline-size: 8px;
    }
    .banner.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      border-color: color-mix(in srgb, var(--sw-warning) 40%, transparent);
    }
    .banner.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      border-color: color-mix(in srgb, var(--sw-danger) 40%, transparent);
    }
    .banner.info {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .banner.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .banner ul {
      margin: 0;
      padding-inline-start: 18px;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 340px;
      gap: 14px;
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-inline-size: 0;
    }
    /* R5-DEVICES-297: the editor's panels are the top step (shadow 2, larger radius) */
    .card {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-2xl);
      padding: 16px 18px;
      box-shadow: var(--sw-shadow-2);
      min-inline-size: 0;
    }
    .toolbar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 10px;
    }
    .toolbar .sp {
      flex: 1;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the view switch is sw-segmented - its 2 px track, 36 px keys and bold chosen label through the knobs */
    .toolbar sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-gap: 0px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-sm);
      --sw-seg-h: 36px;
      --sw-seg-fs: var(--sw-fs-base);
      --sw-seg-fw: var(--sw-fw-semibold);
      --sw-seg-on-fw: var(--sw-fw-bold);
    }
    label.snap {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    select,
    input[type='text'],
    input[type='date'] {
      min-block-size: 32px;
      box-sizing: border-box;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    select:focus,
    input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      align-items: center;
      margin-block-end: 8px;
    }
    .legend .k {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .legend .sw {
      inline-size: 14px;
      block-size: 10px;
      border-radius: 3px;
      border-inline-start: 4px solid var(--c);
      background: var(--bg);
    }
    .legend .now {
      display: inline-block;
      inline-size: 14px;
      block-size: 2px;
      background: var(--sw-danger);
    }
    /* DU1: the same state tokens as sw-schedule-grid's --sc-* knobs, so the legend and the grid agree in every scheme and skin */
    .c-on {
      --c: var(--sw-success-text);
      --bg: color-mix(in srgb, var(--sw-success) 16%, transparent);
    }
    .c-off {
      --c: var(--sw-text-2);
      --bg: color-mix(in srgb, var(--sw-text-3) 15%, transparent);
    }
    .c-level {
      --c: var(--sw-warning-text);
      --bg: color-mix(in srgb, var(--sw-warning) 18%, transparent);
    }
    .c-climate {
      --c: var(--sw-accent-text);
      --bg: color-mix(in srgb, var(--sw-accent) 14%, transparent);
    }
    .c-cover {
      --c: var(--sw-circuit-6);
      --bg: color-mix(in srgb, var(--sw-circuit-6) 16%, transparent);
    }
    .c-secure {
      --c: var(--sw-purple);
      --bg: color-mix(in srgb, var(--sw-purple) 15%, transparent);
    }
    .linked {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 9px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
    }
    .chip.sens {
      background: rgba(139, 92, 246, 0.14);
      color: var(--sw-purple);
    }
    .chip.warn {
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
    .foot {
      margin-block-start: 8px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .dayrow {
      display: flex;
      gap: 6px;
      margin-block-end: 10px;
    }
    .dayrow button {
      flex: 1;
      min-block-size: 46px;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      border-radius: var(--sw-r-md);
      font: inherit;
      color: var(--sw-text);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1px;
    }
    .dayrow button b {
      font-size: var(--sw-fs-md);
    }
    .dayrow button small {
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
    }
    .dayrow button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .dayrow button[aria-pressed='true'] small {
      color: rgba(255, 255, 255, 0.85);
    }
    .dayrow button.off {
      border-style: dashed;
      color: var(--sw-text-3);
    }
    /* ------------------------------------------------------------------ side */
    /* R5-DEVICES-297 loop 2: the side panel's section titles are headings (lg/700, heading ink), not grey labels */
    .side h4 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 8px;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.01em;
    }
    .side h4 small {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .sec {
      padding-block: 14px;
      border-block-start: 1px solid var(--sw-border);
    }
    .sec:first-child {
      border-block-start: 0;
      padding-block-start: 0;
    }
    .status {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      padding: 10px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
      margin-block-end: 14px;
    }
    .status.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .status.bad {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .status ul {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .status button {
      border: 0;
      background: none;
      font: inherit;
      color: inherit;
      text-align: start;
      padding: 0;
      cursor: pointer;
      text-decoration: underline;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 5px;
      margin-block-end: 8px;
    }
    .field > label {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    .field input[type='text'] {
      inline-size: 100%;
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .idle {
      margin: var(--sw-s-1h) 0 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .ent {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 4px 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-sm);
    }
    .ent button {
      display: grid;
      place-items: center;
      inline-size: 20px;
      block-size: 20px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    .ent button:hover {
      background: var(--sw-border);
      color: var(--sw-text);
    }
    .days {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      margin-block-end: 8px;
    }
    .days button {
      inline-size: 34px;
      block-size: 34px;
      border-radius: 50%;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .days button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .days button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .quick {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .quick button {
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      border-radius: var(--sw-r-sm);
      padding: 4px 10px;
      min-block-size: 30px;
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      color: var(--sw-text);
    }
    .quick button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .hint {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      margin-block-start: 6px;
    }
    .repeat {
      display: flex;
    }
    .repeat button {
      flex: 1;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      font: inherit;
      font-size: var(--sw-fs-xs);
      padding: 6px 4px;
      cursor: pointer;
      color: var(--sw-text);
    }
    .repeat button:first-child {
      border-start-start-radius: var(--sw-r-sm);
      border-end-start-radius: var(--sw-r-sm);
    }
    .repeat button:last-child {
      border-start-end-radius: var(--sw-r-sm);
      border-end-end-radius: var(--sw-r-sm);
    }
    .repeat button[aria-pressed='true'] {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .dates {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .dates .field {
      margin: 0;
    }
    .dates input {
      inline-size: 100%;
    }
    .runs {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .runs li {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      padding: 6px 10px;
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-sm);
    }
    .runs li span:last-child {
      color: var(--sw-text-2);
    }
    .runs .cond {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .tabs {
      display: none;
    }
    .panelcard {
      margin-block-start: 14px;
    }
    .empty-board {
      padding: 26px 12px;
      text-align: center;
      color: var(--sw-text-3);
    }
    .weekhead {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    @media (max-width: 1100px) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    @media (max-width: 767px) {
      .tabs {
        display: flex;
        background: var(--sw-surface);
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        overflow: hidden;
      }
      .tabs button {
        flex: 1;
        border: 0;
        background: none;
        font: inherit;
        font-weight: var(--sw-fw-medium);
        padding: 10px;
        color: var(--sw-text-2);
        cursor: pointer;
      }
      .tabs button[aria-selected='true'] {
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
      }
      .layout[data-tab='board'] .side,
      .layout[data-tab='settings'] .boardcol {
        display: none;
      }
      .card {
        padding: 12px;
      }
      .toolbar sw-segmented {
        --sw-seg-key-pad: 9px;
      }
    }
  `];w([f()],g.prototype,"scheduleId",2);w([f()],g.prototype,"template",2);w([f()],g.prototype,"preset",2);w([f()],g.prototype,"entity",2);w([f({attribute:!1})],g.prototype,"sun",2);w([v()],g.prototype,"loading",2);w([v()],g.prototype,"loadError",2);w([v()],g.prototype,"forbidden",2);w([v()],g.prototype,"status",2);w([v()],g.prototype,"schedule",2);w([v()],g.prototype,"draft",2);w([v()],g.prototype,"override",2);w([v()],g.prototype,"meta",2);w([v()],g.prototype,"lockedUids",2);w([v()],g.prototype,"enabledNew",2);w([v()],g.prototype,"view",2);w([v()],g.prototype,"day",2);w([v()],g.prototype,"selected",2);w([v()],g.prototype,"snap",2);w([v()],g.prototype,"phone",2);w([v()],g.prototype,"phoneTab",2);w([v()],g.prototype,"preview",2);w([v()],g.prototype,"kavConflicts",2);w([v()],g.prototype,"kavSaveWithWarnings",2);w([v()],g.prototype,"kavOn",2);w([v()],g.prototype,"kavDry",2);w([v()],g.prototype,"kavDevTest",2);w([v()],g.prototype,"kavDevTestEnd",2);w([v()],g.prototype,"kavDevOpen",2);w([v()],g.prototype,"showErrors",2);w([v()],g.prototype,"saving",2);w([v()],g.prototype,"saveError",2);w([v()],g.prototype,"unsure",2);w([v()],g.prototype,"note",2);w([v()],g.prototype,"pickerOpen",2);w([v()],g.prototype,"copyOpen",2);w([v()],g.prototype,"copyPick",2);w([v()],g.prototype,"splitDialog",2);w([v()],g.prototype,"lowering",2);w([v()],g.prototype,"conflict",2);w([v()],g.prototype,"compareOpen",2);w([v()],g.prototype,"leave",2);w([v()],g.prototype,"gone",2);w([v()],g.prototype,"stash",2);w([v()],g.prototype,"nowMin",2);w([v()],g.prototype,"condNames",2);w([v()],g.prototype,"chosen",2);w([v()],g.prototype,"places",2);w([v()],g.prototype,"kinds",2);w([v()],g.prototype,"who",2);w([v()],g.prototype,"whoFailed",2);w([v()],g.prototype,"whoRefused",2);w([v()],g.prototype,"savedWho",2);w([v()],g.prototype,"taking",2);w([v()],g.prototype,"pickerMembers",2);g=w([Y("schedule-editor")],g);export{g as ScheduleEditor};
