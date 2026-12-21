import{cx as me,bb as fe,n as H,E as x,a as W,b as n,A as c,q as N,o as p,z as $,c as j,bs as qe,bu as Me,an as Je,u as Qe,be as Z,cb as C,J as ee,bt as Ne,M as Ze,eB as $e,cc as Fe,G as et,aY as tt,bc as st,o_ as U}from"./index-bEJffKqj.js";import"./sw-place-tree-Bvf-8twS.js";import"./sw-pager-CShDBd8i.js";import{f as M,N as be,i as ye,m as it,j as at,a as nt,n as rt,b as V,d as ot,r as lt,p as dt,e as K,l as ct,g as pt,R as ht,h as Ae,k as ut,o as xe,q as mt,s as ne,t as ft,u as vt,C as wt,v as ke,w as _e,x as gt,y as $t,z as bt,A as yt,B as xt,D as kt,E as _t,F as De,G as Ee,H as ze,I as He,J as Et,K as zt,L as Tt,M as We,O as ce,P as Pt,Q as Te,S as Pe,T as Y,U as te,c as It,V as St,W as Ct,X as Ot,Y as Rt,Z as se,_ as Lt,$ as Ie,a0 as jt,a1 as Ut,a2 as Bt,a3 as qt,a4 as Mt}from"./residents-api-Q4HK3cNL.js";import{c as L}from"./confirm-dialog-CGyv08-8.js";import{c as Nt}from"./architect-request-reKefWrk.js";import{r as X}from"./residents-styles-5yOo0Cqg.js";import{q as Ft}from"./qrcode-CWKHzRGU.js";import{f as At,a as Dt,B as Ht}from"./bytes-QYSxC3WX.js";import{L as ve,p as re}from"./long-lists-BmlgyRvI.js";import{c as Xe,b as Wt,a as Se}from"./tenants-CxSF6KFM.js";import"./sw-logo-art-PLtEZJxU.js";const i=me("msg/tenants-residents",fe("en","i18n/msg/tenants-residents","en"));var Xt=Object.defineProperty,Gt=Object.getOwnPropertyDescriptor,G=(e,t,s,a)=>{for(var r=a>1?void 0:a?Gt(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&Xt(t,s,r),r};let B=class extends W{constructor(){super(...arguments),this.structure=null,this.reach=new Map,this.name="",this.selected="",this.floor=""}fire(e,t){this.dispatchEvent(new CustomEvent(e,{detail:{id:t},bubbles:!0,composed:!0}))}reachText(e){return i(e==="app"?"טלפון מצומד":e==="wa"?"וואטסאפ בלבד":e==="none"?"ללא ערוץ קשר":"אין דיירים")}render(){const e=M(this.structure),t=e.reduce((s,a)=>s+a.units.length,0);return e.length?n`<div class="b" role="group" aria-label=${i("תמונת הבניין לפי ערוץ קשר")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${i("{f} קומות · {u} יחידות",{f:e.length,u:t})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${e.map(s=>n`<div class="fl" data-floor=${s.id}>
          <button type="button" class="fno" aria-pressed=${s.id===this.floor?"true":"false"} aria-label=${i("קומה {name}",{name:s.name})} title=${s.name}
            @click=${()=>this.fire("floor-pick",s.id)}>${s.level}</button>
          ${s.units.length?s.units.map(a=>{const r=this.reach.get(a.id)?.reach??"empty";return n`<button type="button" class="u" data-unit=${a.id} data-s=${r} data-kind=${a.kind} aria-current=${a.id===this.selected?"true":"false"}
                  aria-label=${i("יחידה {label}, {floor}, {reach}",{label:a.label,floor:s.name,reach:this.reachText(r)})} title=${`${a.label} · ${this.reachText(r)}`}
                  @click=${()=>this.fire("unit-pick",a.id)}><span>${a.label}</span></button>`}):n`<span class="u" data-s="empty" aria-hidden="true"></span>`}
        </div>`)}
      </div>
      <div class="ground" aria-hidden="true">${i("כניסה")}</div>
    </div>${c}`:n`<p class="none">${i("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`}};B.styles=H`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    .fl { display: flex; align-items: stretch; gap: var(--sw-s-1); flex: 1 1 0; min-block-size: 0; max-block-size: var(--sw-s-10); }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .fno { flex: none; inline-size: var(--sw-s-8); border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    .fno[aria-pressed='true'] { color: var(--sw-accent-text); background: var(--sw-accent-soft); }
    .u {
      position: relative; flex: 1 1 0; min-inline-size: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden;
      white-space: nowrap; text-overflow: clip;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u span { overflow: hidden; max-inline-size: 100%; }
    .u:active, .fno:active { transform: scale(0.94); }
    .u:focus-visible, .fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='app'] { background: color-mix(in srgb, var(--sw-accent) 24%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='wa'] { background: color-mix(in srgb, var(--sw-success) 28%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='none'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); color: var(--sw-text-3); }
    .u[data-s='empty'] { background: var(--sw-surface-3); color: var(--sw-text-3); }
    .u[data-kind='vacant'] { opacity: 0.55; }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .ground { flex: none; display: grid; place-items: center; block-size: var(--sw-s-4); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: 0 0 var(--sw-r-xs) var(--sw-r-xs); background: var(--sw-surface-3); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .none { margin: auto; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    @media (hover: hover) and (pointer: fine) {
      .u:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); }
      .fno:hover { background: var(--sw-hover-wash); }
    }
  `;G([x({attribute:!1})],B.prototype,"structure",2);G([x({attribute:!1})],B.prototype,"reach",2);G([x()],B.prototype,"name",2);G([x()],B.prototype,"selected",2);G([x()],B.prototype,"floor",2);B=G([N("tenants-residents-picture")],B);function Vt(e){const t={building_id:e.buildingId,again:e.again};return e.scope==="floor"&&e.floorId&&(t.floor_ids=[e.floorId]),e.scope==="unit"&&e.unitId&&(t.unit_ids=[e.unitId]),t}function Kt(e){return{card_id:e,again:!0}}const Ce=["no_phone","no_consent","marketing_consent","sent_recently","sent_enough"];function Oe(e){const t=[...e.cannot].sort((a,r)=>Ce.indexOf(a.reason)-Ce.indexOf(r.reason)),s=t.reduce((a,r)=>a+r.n,0);return{gets:e.gets.length,again:e.again.length,cannot:s,paired:e.paired,recipients:e.recipients,canSend:e.recipients>0&&e.blockers.length===0,confirm:e.recipients>1,reasons:t}}function Yt(e,t,s){const a=Math.max(1,Math.ceil(e.length/Math.max(1,s))),r=Math.min(Math.max(1,t),a);return{items:e.slice((r-1)*s,r*s),page:r,pages:a}}function Jt(e,t="he"){return At(e,{units:t==="he"?Dt:Ht,minKb:1})}function Qt(e){return(e.match(/.{1,8}/g)??[]).join(" ")}function Ge(e){const t=Ft(0,"M");t.addData(e),t.make();const s=t.getModuleCount(),a=4;let r="";for(let d=0;d<s;d++)for(let l=0;l<s;l++)t.isDark(d,l)&&(r+=`M${l+a} ${d+a}h1v1h-1z`);return{d:r,size:s+a*2}}function Zt(e){return!e||!e.code?{kind:"none",code:"",lastMade:null}:{kind:e.stale?"stale":"current",code:e.code,lastMade:e.last_made_at}}function es(e,t){return{...e,last_made_at:t}}function ts(e){return/^[A-Z]{3}-[A-Z]{3}$/.test(e)?`lobby-poster-${e}.pdf`:"lobby-poster.pdf"}function ss(e){const t=!!e.privacy_notice_url;return["he","en"].map(s=>({...e[s],steps:[...e[s].steps],privacy:t?e[s].privacy:"",lang:s,dir:s==="he"?"rtl":"ltr"}))}const R={ink:"#102040",accent:"#2563eb",muted:"#546078",rule:"#d0d6e1"},is=`
@page { size: A4 portrait; margin: 0; }
@media print {
  html.tl-printing, html.tl-printing body { margin: 0 !important; padding: 0 !important; background: white !important; }
  html.tl-printing body > *:not(.tl-poster) { display: none !important; }
  html.tl-printing .tl-poster { display: flex !important; }
}
.tl-poster { display: none; box-sizing: border-box; inline-size: 210mm; block-size: 296mm; padding: 12mm 16mm 13mm; flex-direction: column;
  overflow: hidden; background: white; color: ${R.ink}; font-family: var(--sw-font, system-ui, Arial, sans-serif); text-align: center;
  line-height: 1.35; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.tl-poster * { box-sizing: border-box; }
.tl-poster .tlp-bar { block-size: 1.4mm; background: ${R.accent}; margin: 0 0 6mm; }
.tl-poster h1 { font-size: 30pt; line-height: 1.15; font-weight: 700; margin: 0 0 3mm; overflow-wrap: anywhere; text-wrap: balance; }
.tl-poster h2 { font-size: 21pt; line-height: 1.2; font-weight: 700; color: ${R.accent}; margin: 0 0 1mm; text-wrap: balance; }
.tl-poster .tlp-en-title { font-size: 15pt; margin: 0 0 3mm; }
.tl-poster .tlp-lead { font-size: 11pt; color: ${R.muted}; margin: 0; }
.tl-poster .tlp-lead[lang="en"] { font-size: 10pt; }
.tl-poster .tlp-qr { align-self: center; margin: 5mm 0 0; padding: 2mm; border: 0.3mm solid ${R.rule}; background: white; }
.tl-poster .tlp-qr svg { display: block; inline-size: 80mm; block-size: 80mm; }
.tl-poster .tl-site { font-size: 13pt; font-weight: 700; margin: 3mm 0 0; direction: ltr; unicode-bidi: isolate; overflow-wrap: anywhere; }
.tl-poster hr { border: 0; border-block-start: 0.3mm solid ${R.rule}; margin: 3.5mm 0; inline-size: 100%; }
.tl-poster section { text-align: start; margin: 0 0 3.5mm; }
.tl-poster section h3 { font-size: 14pt; font-weight: 700; margin: 0 0 1.5mm; }
.tl-poster section[lang="en"] h3 { font-size: 13pt; }
.tl-poster ol { list-style: none; counter-reset: tlp; margin: 0; padding: 0; }
.tl-poster li { counter-increment: tlp; display: grid; grid-template-columns: 8mm 1fr; align-items: baseline; font-size: 11.5pt; margin: 0 0 1.4mm; }
.tl-poster section[lang="en"] li { font-size: 10.5pt; }
.tl-poster li::before { content: counter(tlp); color: ${R.accent}; font-weight: 700; font-size: 1.1em; }
.tl-poster .tlp-note { font-size: 10pt; color: ${R.muted}; margin: 0 0 1mm; }
.tl-poster .tlp-note[lang="en"] { font-size: 9.5pt; }
.tl-poster .tlp-notice { font-size: 9pt; color: ${R.muted}; margin: 2mm 0 0; }
.tl-poster .tlp-notice .tl-site { font-size: 9pt; font-weight: 400; color: ${R.ink}; display: block; margin: 0.5mm 0 0; }
.tl-poster .tlp-foot { margin-block-start: auto; display: flex; justify-content: space-between; gap: 6mm; font-size: 9pt; color: ${R.muted}; }
`;let q=null;function _(e,t,s={},a){const r=e.createElement(t);for(const[d,l]of Object.entries(s))r.setAttribute(d,l);return a!==void 0&&(r.textContent=a),r}function as(e,t=document){const s="http://www.w3.org/2000/svg",a=_(t,"section",{class:"tl-poster",dir:"rtl",lang:"he","data-lobby-poster":"","data-invite-sheet":""}),[r,d]=ss(e);a.append(_(t,"div",{class:"tlp-bar","aria-hidden":"true"}),_(t,"h1",{},e.building.name),_(t,"h2",{},r.title),_(t,"p",{class:"tlp-en-title",lang:"en",dir:"ltr"},d.title),_(t,"p",{class:"tlp-lead"},r.lead),_(t,"p",{class:"tlp-lead",lang:"en",dir:"ltr"},d.lead));const l=Ge(e.url),u=_(t,"div",{class:"tlp-qr","data-poster-qr":""}),m=t.createElementNS(s,"svg");m.setAttribute("viewBox",`0 0 ${l.size} ${l.size}`),m.setAttribute("shape-rendering","crispEdges"),m.setAttribute("role","img"),m.setAttribute("aria-label",`QR · ${e.site}`);const w=t.createElementNS(s,"rect");w.setAttribute("width",String(l.size)),w.setAttribute("height",String(l.size)),w.setAttribute("fill","white");const T=t.createElementNS(s,"path");T.setAttribute("d",l.d),T.setAttribute("fill","black"),m.append(w,T),u.append(m),a.append(u,_(t,"p",{class:"tl-site","data-invite-sheet-site":""},e.site),_(t,"hr"));for(const g of[r,d]){const we=_(t,"section",{lang:g.lang,dir:g.dir,"data-poster-block":g.lang}),ge=_(t,"ol");for(const Ye of g.steps)ge.append(_(t,"li",{},Ye));we.append(_(t,"h3",{},g.how),ge),a.append(we)}a.append(_(t,"hr"));for(const g of[r,d])a.append(_(t,"p",{class:"tlp-note",lang:g.lang,dir:g.dir},g.note));if(r.privacy){const g=_(t,"p",{class:"tlp-notice","data-invite-sheet-notice":""});g.append(_(t,"span",{},r.privacy.replace(/:$/,""))," · ",_(t,"span",{lang:"en",dir:"ltr"},d.privacy.replace(/:$/,"")),_(t,"span",{class:"tl-site"},e.privacy_notice_url)),a.append(g)}const S=_(t,"div",{class:"tlp-foot","data-poster-foot":""});return S.append(_(t,"span",{lang:"he",dir:"rtl"},r.foot),_(t,"span",{lang:"en",dir:"ltr"},d.foot)),a.append(S),a}function ns(e,t=document){let s=!1;try{q||(q=new CSSStyleSheet,q.replaceSync(is)),t.adoptedStyleSheets.includes(q)||(t.adoptedStyleSheets=[...t.adoptedStyleSheets,q],s=!0)}catch{}t.querySelectorAll(".tl-poster").forEach(u=>u.remove());const a=as(e,t);t.body.append(a);const r=t.documentElement,d=t.defaultView??window,l=()=>{r.classList.remove("tl-printing"),a.remove(),s&&q&&(t.adoptedStyleSheets=t.adoptedStyleSheets.filter(u=>u!==q)),d.removeEventListener("afterprint",l)};d.addEventListener("afterprint",l),r.classList.add("tl-printing"),requestAnimationFrame(()=>d.print())}const h=me("msg/tenants-link",fe("en","i18n/msg/tenants-link","en"));var rs=Object.defineProperty,os=Object.getOwnPropertyDescriptor,z=(e,t,s,a)=>{for(var r=a>1?void 0:a?os(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&rs(t,s,r),r};const Re=e=>Z(C`tenants/buildings/${e}/link`),ls=e=>ee(C`tenants/buildings/${e}/link/replace`),ds=e=>ee("tenants/link/send/preview",e),cs=e=>ee("tenants/link/send",e),ps=e=>Z(C`tenants/buildings/${e}/link/poster`),hs=e=>Ne(C`tenants/buildings/${e}/link/poster.pdf`),us=(e,t)=>ee(C`tenants/buildings/${e}/link/posters-replaced`,{code:t}),ms=()=>({no_phone:h("אין מספר טלפון בכרטיס"),no_consent:h("אין הסכמה לקבל הודעות בוואטסאפ"),marketing_consent:h("באתר מסחרי או מעורב צריך הסכמה להודעות שיווק, ואין כזו"),sent_recently:h("הקישור כבר נשלח אליו היום כמספר ההזמנות שנקבע בהגדרות"),sent_enough:h("הקישור נשלח אליו כבר שלוש פעמים. אפשר לשלוח שוב רק מהכרטיס שלו")}),oe=()=>({gate_off:h("הכניסה של הדיירים כבויה בהגדרות. הקישור לא יפתח דבר עד שתופעל."),no_address:h("לאתר אין עדיין כתובת ציבורית (https). אפשר להגדיר אותה בהגדרות הדפים הציבוריים."),no_channel:h("אין מספר וואטסאפ שמשרת את הודעות הדיירים."),no_page:h("דף ההורדה של הדיירים עוד לא מותקן בגרסה הזו, ולכן הקישור עוד לא נשלח.")}),fs=()=>({no_folder:h("תיקיית ההורדות לא נמצאה."),absent:h("עוד לא הועלתה חבילת אפליקציה לדיירים."),too_large:h("קובץ החבילה גדול מהמותר."),sidecar_invalid:h("קובץ הפרטים שליד החבילה חסר או פגום."),wrong_app_id:h("החבילה אינה אפליקציית הדיירים."),hash_mismatch:h("החבילה אינה תואמת את קובץ הפרטים שלה."),manifest_mismatch:h("פרטי הגרסה בחבילה אינם תואמים את קובץ הפרטים."),unsigned:h("החבילה אינה חתומה."),debug_signed:h("החבילה חתומה במפתח פיתוח, לא במפתח השחרור."),cert_mismatch:h("החבילה חתומה במפתח אחר ממפתח השחרור."),not_release:h("החבילה אינה גרסת שחרור."),no_pin:h("מפתח השחרור של אפליקציית הדיירים עוד לא נרשם בגרסה הזו, ולכן לא מוצעת חבילה."),signer_mismatch:h("חתימות החבילה אינן של מפתח אחד: יותר מחותם אחד, החלפת מפתח, או שחסרה חתימה מסוג v2."),min_sdk:h("החבילה מתאימה גם לגרסאות אנדרואיד ישנות מ־7, ולכן אינה מוצעת."),unreadable:h("אי אפשר לקרוא את קובץ החבילה.")}),Ve=H`
  :host { display: contents; }
  .ivx { display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; }
  .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .link { display: grid; grid-template-columns: auto 1fr; gap: var(--sw-s-3); align-items: center; }
  .qr { inline-size: 8.25rem; block-size: 8.25rem; border-radius: var(--sw-r-md); background: white; padding: var(--sw-s-1); box-sizing: border-box; }
  .url { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-text-2); min-inline-size: 0; }
  .facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: var(--sw-s-2); }
  .fact { background: var(--sw-surface-2); border-radius: var(--sw-r-md); padding: var(--sw-s-2); text-align: center; }
  .fact b { display: block; font-size: var(--sw-fs-lg); }
  .fact small { color: var(--sw-text-2); }
  .rel { font-size: var(--sw-fs-sm); }
  .rel .sha { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; color: var(--sw-text-2); user-select: all; }
  .warn { color: var(--sw-warning-text); }
  .err { color: var(--sw-danger-text); }
  .poster { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; font-size: var(--sw-fs-sm); min-inline-size: 0;
    border: thin solid var(--sw-border); border-radius: var(--sw-r-md); padding: var(--sw-s-1) var(--sw-s-2); }
  .poster[data-poster-state='stale'] { border-color: var(--sw-warning-text); }
  .poster .pc { font-family: var(--sw-font-mono, ui-monospace, monospace); font-size: var(--sw-fs-xs); direction: ltr; unicode-bidi: isolate; letter-spacing: 0.04em; }
  .poster .pt { display: flex; flex-direction: column; min-inline-size: 0; flex: 1 1 14rem; }
  .poster .pt b { font-weight: 600; }
  /* TENANTS-LOBBY-POSTER-WARNING-2750: the "mark replaced" key sits beside the code it confirms, in the title line - no key row of its own */
  .poster .pth { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .groups { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-2); }
  .grp { border: thin solid var(--sw-border); border-radius: var(--sw-r-md); padding: var(--sw-s-2); display: flex; flex-direction: column; gap: var(--sw-s-1); min-inline-size: 0; }
  .grp h4 { margin: 0; font-size: var(--sw-fs-sm); display: flex; justify-content: space-between; gap: var(--sw-s-2); }
  .grp ul { margin: 0; padding: 0; list-style: none; font-size: var(--sw-fs-xs); }
  .grp li { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .grp .why { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
  .pg { display: flex; align-items: center; gap: var(--sw-s-1); font-size: var(--sw-fs-xs); }
  .sp { flex: 1; }
  @media (max-width: 56.1875em) {
    [data-invite-open] .lb { display: none; }
  }
  @media (max-width: 45em) {
    .groups, .facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    /* TENANTS-LOBBY-QR-2750: minmax(0, 1fr) - a bare 1fr grew to the address's one-line width and clipped the keys and the note */
    .link { grid-template-columns: minmax(0, 1fr); justify-items: center; }
    .link > .ivx { justify-self: stretch; }
  }
`,vs=5,ws=3,gs=()=>typeof matchMedia=="function"&&matchMedia("(max-width: 45em)").matches?ws:vs;class F extends W{constructor(){super(...arguments),this.preview=null,this.previewError="",this.busy=!1,this.done="",this.pages={}}async loadPreview(){this.previewError="",this.done="",this.busy=!0;try{this.preview=await ds(this.audience()),this.pages={}}catch(t){this.preview=null,this.previewError=$(t)}finally{this.busy=!1}}async send(){const t=this.preview;if(!t)return;const s=Oe(t);if(s.canSend&&!(s.confirm&&!await L({heading:h("שליחת הקישור לאפליקציה"),body:h("הקישור יישלח בוואטסאפ אל {n} אנשים. ההודעות יוצאות לאט, לפי חלק הדיירים במספר המשותף (כ־{m} דקות).",{n:s.recipients,m:t.whatsapp.minutes??"—"}),confirmLabel:h("שליחה")}))){this.busy=!0,this.previewError="";try{const a=await cs({...this.audience(),plan:t.plan});this.done=h("הקישור יצא אל {n} אנשים. הכרטיסים יתעדכנו כשההודעות יישלחו.",{n:a.queued}),this.preview=null,this.dispatchEvent(new CustomEvent("card-changed",{bubbles:!0,composed:!0}))}catch(a){a instanceof j&&a.code==="plan_changed"?(this.previewError=h("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב."),await this.loadPreview(),this.previewError=h("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.")):this.previewError=$(a)}finally{this.busy=!1}}}names(t,s){const a=Yt(s,this.pages[t]??1,gs());return n`<ul>${a.items.map(r=>n`<li title=${`${r.name} · ${r.unit}`}>${r.name} · ${r.unit}</li>`)}</ul>
      ${a.pages>1?n`<div class="pg"><sw-pager .page=${a.page} .pages=${a.pages}
          @page-change=${r=>this.pages={...this.pages,[t]:r.detail.page}}></sw-pager></div>`:c}`}previewView(){const t=this.preview;if(!t)return c;const s=Oe(t);return n`
      <div class="groups" data-invite-preview>
        <div class="grp" data-group="gets"><h4>${h("יקבלו את הקישור")}<span class="num">${s.gets}</span></h4>${this.names("gets",t.gets)}</div>
        <div class="grp" data-group="again"><h4>${h("קיבלו ולא התקינו")}<span class="num">${s.again}</span></h4>
          <span class="why" data-again-sends=${t.again_sends?"yes":"no"}>${t.again_sends?h("יקבלו אותו שוב"):h("לא יקבלו אותו שוב: השליחה החוזרת כבויה בהגדרות")}</span>${this.names("again",t.again)}</div>
        <div class="grp" data-group="cannot"><h4>${h("לא יכולים לקבל")}<span class="num">${s.cannot}</span></h4>
          ${s.reasons.map(a=>n`<span class="why" data-reason=${a.reason}>${ms()[a.reason]??a.reason} (${a.n})</span>`)}
          ${this.names("cannot",s.reasons.flatMap(a=>a.people))}</div>
      </div>
      ${s.paired?n`<p class="rel" data-paired>${h("{n} כבר מחוברים לאפליקציה ולא יקבלו את הקישור.",{n:s.paired})}</p>`:c}
      ${t.blockers.map(a=>n`<p class="warn" role="alert" data-blocker=${a}>${oe()[a]??a}</p>`)}
      <div class="row"><span class="sp"></span>
        <button type="button" class="pill primary" data-invite-send ?disabled=${!s.canSend||this.busy} @click=${()=>void this.send()}>
          <sw-icon name="share" size="16"></sw-icon>${s.recipients?h("שליחה אל {n}",{n:s.recipients}):h("אין למי לשלוח")}</button></div>`}}z([p()],F.prototype,"preview",2);z([p()],F.prototype,"previewError",2);z([p()],F.prototype,"busy",2);z([p()],F.prototype,"done",2);z([p()],F.prototype,"pages",2);let P=class extends F{constructor(){super(...arguments),this.buildingId="",this.structure=null,this.unitId="",this.open=!1,this.view=null,this.error="",this.copied=!1,this.scope="building",this.floorId="",this.pickedUnit="",this.tab="link",this.posterBusy=!1,this.posterError=""}audience(){return Vt({scope:this.scope,buildingId:this.buildingId,floorId:this.floorId,unitId:this.pickedUnit,again:!0})}async show(){this.open=!0,this.view=null,this.error="",this.preview=null,this.done="",this.posterError="";const e=M(this.structure);this.pickedUnit=this.unitId||"",this.floorId=e.find(t=>t.units.some(s=>s.id===this.unitId))?.id??e[0]?.id??"",this.scope="building",this.tab="link";try{this.view=await Re(this.buildingId)}catch(t){this.error=$(t)}}async copy(){this.view?.url&&(this.copied=await Nt(this.view.url),this.copied&&setTimeout(()=>this.copied=!1,2500))}async replace(){if(await L({heading:h("החלפת הקישור של הבניין"),body:h("הקישור הנוכחי יפסיק לעבוד מיד: גם הודעות שכבר נשלחו וגם כרזות ודפים מודפסים עם הקוד הישן. הודעות שעוד ממתינות לשליחה מבוטלות. טלפונים שכבר מחוברים ימשיכו לעבוד. אחרי ההחלפה צריך לשלוח מחדש ולהדפיס כרזה חדשה."),confirmLabel:h("החלפה"),danger:!0})){this.busy=!0;try{this.view=await ls(this.buildingId),this.done=h("הקישור הוחלף. הקישור הישן כבר לא פותח דבר. יש להדפיס כרזה חדשה לכל כניסה.")}catch(t){this.error=$(t)}finally{this.busy=!1}}}posterMade(e){this.view&&(this.view={...this.view,poster:es(this.view.poster,e)})}async markPostersReplaced(){const e=this.view?.poster.code??"";if(!e||!await L({heading:h("סימון שהכרזות הוחלפו"),body:h("סמנו רק אחרי שכרזה עם הקוד {code} תלויה בכל כניסה של הבניין. האזהרה תיעלם לכל המנהלים, והסימון יירשם ביומן.",{code:e}),confirmLabel:h("סימון")}))return;this.posterBusy=!0,this.posterError="";let s=!1;try{const a=await us(this.buildingId,e);this.view&&(this.view={...this.view,poster:a}),s=!0}catch(a){if(this.posterError=$(a),a instanceof j&&a.status===409)try{this.view=await Re(this.buildingId)}catch{}}finally{this.posterBusy=!1}s&&(await this.updateComplete,this.renderRoot.querySelector("[data-poster-print]")?.focus())}async printLobbyPoster(){this.posterBusy=!0,this.posterError="";try{const e=await ps(this.buildingId);ns(e),this.posterMade(e.made_at)}catch(e){this.posterError=$(e)}finally{this.posterBusy=!1}}async downloadPoster(){const e=this.view?.poster.code??"";this.posterBusy=!0,this.posterError="";try{const{blob:t,headers:s}=await hs(this.buildingId);qe(t,Me(s.get("Content-Disposition"),ts(e))),this.posterMade(new Date().toISOString())}catch(t){this.posterError=$(t)}finally{this.posterBusy=!1}}posterLine(e){const t=Zt(e.poster);if(t.kind==="none")return c;const s=a=>a?new Date(a).toLocaleDateString(Qe(),{day:"numeric",month:"numeric",year:"numeric"}):"";return n`<div class="poster" data-poster data-poster-state=${t.kind}>
      <sw-icon name=${t.kind==="stale"?"warning":"qr"} size="16" class=${t.kind==="stale"?"warn":""}></sw-icon>
      <span class="pt"><span class="pth"><span><b>${h("כרזה ללובי")}</b> · ${h("קוד")} <span class="pc" data-poster-code>${t.code}</span></span>
        ${t.kind==="stale"?n`<button type="button" class="pill mini" data-poster-replaced ?disabled=${this.posterBusy} @click=${()=>void this.markPostersReplaced()}>
              <sw-icon name="check" size="14"></sw-icon>${h("סימון שהוחלפו")}</button>`:c}</span>
        ${t.kind==="stale"?n`<span class="warn" role="status" data-poster-stale>${h("הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.")}</span>`:n`<span class="muted">${t.lastMade?h("כרזה אחרונה הוכנה ב־{d}, עם הקוד הזה.",{d:s(t.lastMade)}):h("כרזה בגודל A4 להדפסה, עם קוד ה־QR של הבניין.")}</span>`}</span>
      <button type="button" class="pill" data-poster-print data-invite-print ?disabled=${this.posterBusy} @click=${()=>void this.printLobbyPoster()}>
        <sw-icon name="qr" size="15"></sw-icon>${h("כרזה להדפסה")}</button>
      <button type="button" class="pill" data-poster-pdf ?disabled=${this.posterBusy} @click=${()=>void this.downloadPoster()}>
        <sw-icon name="download" size="15"></sw-icon>PDF</button>
    </div>
    ${this.posterError?n`<p class="err" role="alert" data-invite-error>${this.posterError}</p>`:c}`}qr(e){const t=Ge(e);return n`<svg class="qr" viewBox="0 0 ${t.size} ${t.size}" shape-rendering="crispEdges" role="img" aria-label=${h("קוד QR של הקישור")} data-invite-qr>${Je`<path d=${t.d} fill="black"></path>`}</svg>`}body(){if(this.error&&!this.view)return n`<p class="err" role="alert" data-invite-error>${this.error}</p>`;const e=this.view;if(!e)return n`<p class="muted">${h("טוען…")}</p>`;const t=e.release,s=M(this.structure),a=s.find(d=>d.id===this.floorId)?.units??[],r=n`<sw-segmented size="sm" block label=${h("הקישור לאפליקציית הדיירים")} data-invite-tabs .value=${this.tab}
      .options=${[{value:"link",label:h("הקישור")},{value:"send",label:h("שליחה לדיירים")}]}
      @change=${d=>this.tab=d.detail.value}></sw-segmented>`;return n`<div class="ivx" data-invite-dialog data-tab=${this.tab}>
      ${r}
      ${this.tab==="link"?n`
      ${e.url?n`<div class="link">${this.qr(e.url)}<div class="ivx">
            <span class="url" data-invite-url title=${e.url}>${e.url}</span>
            <div class="row">
              <button type="button" class="pill" data-invite-copy @click=${()=>void this.copy()}><sw-icon name="copy" size="15"></sw-icon>${this.copied?h("הועתק"):h("העתקה")}</button>
              ${e.can_replace?n`<button type="button" class="pill danger" data-invite-replace ?disabled=${this.busy} @click=${()=>void this.replace()}><sw-icon name="refresh" size="15"></sw-icon>${h("החלפת הקישור")}</button>`:c}
            </div>
            <span class="muted">${h("קישור אחד לבניין. הוא מציג רק את שם הבניין; כדי להיכנס צריך גם את מספר הטלפון הרשום וקוד חד־פעמי.")}</span></div></div>`:n`<p class="warn" role="alert" data-invite-no-address>${oe().no_address}</p>`}
      ${e.url?this.posterLine(e):c}
      ${e.gate_on?c:n`<p class="warn" role="alert" data-invite-gate-off>${oe().gate_off}</p>`}
      ${e.page_ready?c:n`<p class="warn" role="alert" data-invite-no-page>${oe().no_page}</p>`}
      <div class="facts" data-invite-counts>
        <div class="fact"><b>${e.counts.cards}</b><small>${h("כרטיסים")}</small></div>
        <div class="fact"><b>${e.counts.paired}</b><small>${h("מחוברים")}</small></div>
        <div class="fact"><b>${e.counts.sent_not_paired}</b><small>${h("קישור נשלח")}</small></div>
        <div class="fact"><b>${e.counts.not_sent}</b><small>${h("קישור לא נשלח")}</small></div>
      </div>
      <div class="rel" data-invite-release=${t.available?"available":t.problem??"none"}>
        ${t.available?n`${h("האפליקציה זמינה להורדה: גרסה {v} · {s}",{v:t.version_name??"",s:Jt(t.size??0)})}<br>
              <span class="sha" title="SHA-256">${Qt(t.sha256??"")}</span>`:n`<span class="warn">${h("אנדרואיד: האפליקציה לא מוצעת כרגע להורדה.")} ${fs()[t.problem??""]??""}</span>
              <span class="muted">${h("באייפון ובמחשב הקישור עובד בדפדפן גם בלי החבילה.")}</span>`}
      </div>
      `:n`
      <div class="row">
        <sw-segmented size="sm" label=${h("למי לשלוח")} data-invite-scope .value=${this.scope}
          .options=${[{value:"building",label:h("כל הבניין")},{value:"floor",label:h("קומה")},{value:"unit",label:h("דירה")}]}
          @change=${d=>{this.scope=d.detail.value,this.preview=null}}></sw-segmented>
        ${this.scope!=="building"?n`<sw-dropdown dd-size="sm" label=${h("קומה")} data-invite-floor .value=${this.floorId}
            .items=${s.map(d=>({id:d.id,label:d.name}))}
            @change=${d=>{this.floorId=d.detail.id,this.pickedUnit="",this.preview=null}}></sw-dropdown>`:c}
        ${this.scope==="unit"?n`<sw-dropdown dd-size="sm" label=${h("דירה")} placeholder=${h("בחרו דירה")} data-invite-unit .value=${this.pickedUnit}
            .items=${a.map(d=>({id:d.id,label:d.label}))}
            @change=${d=>{this.pickedUnit=d.detail.id,this.preview=null}}></sw-dropdown>`:c}
        <span class="sp"></span>
        <button type="button" class="pill" data-invite-check ?disabled=${this.busy||this.scope==="unit"&&!this.pickedUnit} @click=${()=>void this.loadPreview()}>
          <sw-icon name="users" size="15"></sw-icon>${h("מי יקבל?")}</button>
      </div>
      ${this.previewView()}
      `}
      ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
      ${this.error&&this.view?n`<p class="err" role="alert">${this.error}</p>`:c}
      ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}
    </div>`}render(){return n`<button type="button" class="pill" data-invite-open aria-label=${h("קישור לאפליקציה")} title=${h("קישור לאפליקציה")} ?disabled=${!this.buildingId} @click=${()=>void this.show()}>
        <sw-icon name="link" size="16"></sw-icon><span class="lb">${h("קישור לאפליקציה")}</span></button>
      <sw-dialog .open=${this.open} wide heading=${h("הקישור לאפליקציית הדיירים")} subheading=${this.view?.building.name??""}
        @close=${()=>this.open=!1}>${this.open?this.body():c}</sw-dialog>`}};P.styles=[X,Ve];z([x()],P.prototype,"buildingId",2);z([x({attribute:!1})],P.prototype,"structure",2);z([x()],P.prototype,"unitId",2);z([p()],P.prototype,"open",2);z([p()],P.prototype,"view",2);z([p()],P.prototype,"error",2);z([p()],P.prototype,"copied",2);z([p()],P.prototype,"scope",2);z([p()],P.prototype,"floorId",2);z([p()],P.prototype,"pickedUnit",2);z([p()],P.prototype,"tab",2);z([p()],P.prototype,"posterBusy",2);z([p()],P.prototype,"posterError",2);P=z([N("tenants-invite-key")],P);let Q=class extends F{constructor(){super(...arguments),this.card=null,this.open=!1}audience(){return Kt(this.card?.id??"")}show(){this.open=!0,this.preview=null,this.done="",this.loadPreview()}render(){const e=this.card;if(!e||e.app.state==="paired")return n`<span></span>`;const t=!!e.app.link_sent_at;return n`<button type="button" class="pill mini" data-invite-card=${t?"again":"send"} @click=${()=>this.show()}>
        <sw-icon name="share" size="14"></sw-icon>${h(t?"שליחה שוב":"שליחת קישור")}</button>
      <sw-dialog .open=${this.open} heading=${h("שליחת הקישור לאפליקציה")} subheading=${e.name} @close=${()=>this.open=!1}>
        ${this.open?n`<div class="ivx" data-invite-card-dialog>
          ${this.busy&&!this.preview?n`<p class="muted">${h("טוען…")}</p>`:c}
          ${this.previewView()}
          ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
          ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}</div>`:c}
      </sw-dialog>`}};Q.styles=[X,Ve];z([x({attribute:!1})],Q.prototype,"card",2);z([p()],Q.prototype,"open",2);Q=z([N("tenants-invite-card")],Q);const D=()=>({owner:i("בעל דירה"),tenant:i("שוכר"),committee:i("חבר ועד"),committee_chair:i("יו״ר ועד"),committee_treasurer:i("גזבר ועד"),business:i("עסק"),other:i("אחר")}),de=()=>({unknown:i("לא ידוע"),yes:i("הסכים"),no:i("סירב")}),$s=()=>({app:i("באפליקציה"),import:i("בייבוא"),inbound:i("בהודעה נכנסת"),management:i("בידי ההנהלה")}),le=()=>({current:i("גר כעת"),incoming:i("נכנס"),leaving:i("עוזב"),former:i("דייר לשעבר")}),Le=()=>({app:i("אפליקציה"),wa:i("וואטסאפ"),none:i("ללא ערוץ")});var bs=Object.defineProperty,ys=Object.getOwnPropertyDescriptor,k=(e,t,s,a)=>{for(var r=a>1?void 0:a?ys(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&bs(t,s,r),r};const xs=2;let b=class extends W{constructor(){super(...arguments),this.card=null,this.seesPhones=!1,this.canManage=!1,this.contextUnitId="",this.unitWord="",this.fileHref="",this.shown="",this.revealError="",this.revealing=!1,this.devices=null,this.devicesError="",this.devPage=1,this.busyDevice="",this.pairing=be,this.resuming=!1,this.joinCode=null,this.joinError="",this.joinBusy=!1,this.sameBusy=!1,this.sameError="",this.resumeBusy=!1,this.resumeError="",this.resumed="",this.joinTimer=0,this.lists=new ve(this,()=>this.devPage=1),this.hideTimer=0,this.loadedFor=""}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.hideTimer),window.clearTimeout(this.joinTimer),this.joinCode=null}async makeJoin(e){const t=i("המספר הזה סירב לקבל וואטסאפ, ולכן קוד החיבור לא נשלח אליו. אפשר ליצור קוד חד־פעמי ולמסור אותו לדייר באופן אישי. הקוד יוצג פעם אחת בלבד ויירשם ביומן. הסירוב לוואטסאפ נשאר בתוקף."),s=this.heldUntil(e);if(await L({heading:i("קוד חיבור ידני"),body:s?`${t}

${i("הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.",{time:ye(s)})}`:t,confirmLabel:i("יצירת קוד")})){this.joinBusy=!0,this.joinError="";try{const r=await it(e.id);if(this.card?.id!==e.id)return;this.joinCode={card:e.id,code:r.code,minutes:r.minutes},this.refreshPairing(e),window.clearTimeout(this.joinTimer),this.joinTimer=window.setTimeout(()=>this.joinCode=null,r.minutes*6e4),at(r)&&!this.heldUntil(this.card??e)&&this.fire("card-changed")}catch(r){this.joinError=$(r)}finally{this.joinBusy=!1}}}joinRow(e){if(e.wa_consent!=="no"||!e.phone_masked||!Ze("system.configure"))return c;const t=nt(this.pairing),s=!t&&this.joinCode?.card===e.id?this.joinCode:null,a=i("הניסיונות נוצלו, צרו קוד חדש"),r=t?n`<span class="v wrap"><span class="tag warn" data-join-spent>${a}</span></span>`:s?n`<span class="v ph" data-join-code>${s.code}</span>`:n`<span class="v muted">${i("לדייר שסירב לוואטסאפ")}</span>`,d=s?n`<span class="muted" data-join-valid>${i("בתוקף {n} דקות",{n:s.minutes})}</span>`:n`<button type="button" class="pill mini" data-join-make ?disabled=${this.joinBusy} @click=${()=>void this.makeJoin(e)}><sw-icon name="lock" size="14"></sw-icon>${i("יצירה")}</button>`;return n`<div class="kv" data-join-row><span class="k">${i("קוד חיבור ידני")}</span>${r}${d}</div>
      ${this.joinError?n`<div class="err" role="alert">${this.joinError}</div>`:c}`}watchRow(e){const t=e.number_watch,s=rt(t,this.canManage);if(!t||s==="none")return c;const a=s==="same"?n`<span class="v muted" data-number-watch="same">${i("אושר שזה אותו דייר")}</span>`:n`<span class="v muted" data-number-watch="open">${i("השגחה על בקשות פרטיות עד {d}",{d:V(t.until)})}</span>`,r=s==="mine"?n`<span class="muted" data-same-other>${i("מנהל אחר מאשר")}</span>`:s==="confirm"?n`<button type="button" class="pill mini" data-same-person ?disabled=${this.sameBusy} @click=${()=>void this.samePerson(e)}>${i("זה אותו דייר")}</button>`:n`<span></span>`;return n`<div class="kv" data-watch-row><span class="k">${i("המספר שונה")}</span>${a}${r}</div>
      ${this.sameError?n`<div class="err" role="alert">${this.sameError}</div>`:c}`}async samePerson(e){this.sameBusy=!0,this.sameError="";try{await ot(e.id,e.revision),this.fire("card-changed")}catch(t){this.sameError=$(t)}finally{this.sameBusy=!1}}async resumeHold(e){if(await L({heading:i("חידוש צימוד"),body:i("הצימוד של המספר הזה מושהה אחרי ניסיונות חוזרים, אולי של מישהו אחר. אחרי החידוש אפשר לנסות שוב מיד. הפעולה נרשמת ביומן."),confirmLabel:i("חידוש")})){this.resumeBusy=!0,this.resumeError="";try{if(await lt(e.id),this.card?.id!==e.id)return;this.resumed=e.id,this.loadDevices(),this.fire("card-changed")}catch(s){this.resumeError=$(s)}finally{this.resumeBusy=!1}}}heldUntil(e){return this.resumed===e.id?null:dt(e,this.canManage)}holdRow(e){const t=this.heldUntil(e);if(!t)return c;const s=i("מושהה עד {time}",{time:ye(t)});return n`<div class="kv" data-pairing-held><span class="k">${i("צימוד")}</span>
        <span class="v"><span class="tag warn" data-pairing-held-until title=${s}>${s}</span></span>
        <button type="button" class="pill mini" data-pairing-resume ?disabled=${this.resumeBusy} @click=${()=>void this.resumeHold(e)}>${i("חידוש צימוד")}</button></div>
      ${this.resumeError?n`<div class="err" role="alert">${this.resumeError}</div>`:c}`}willUpdate(e){if(e.has("card")||e.has("canManage")){const t=this.card?`${this.card.id}:${this.card.revision}:${this.card.app.devices}:${this.canManage?"m":""}`:"",s=e.get("card");e.has("card")&&(!s||!this.card||s.id!==this.card.id)&&(this.shown="",this.revealError="",this.sameError="",this.resumeError="",this.devPage=1,window.clearTimeout(this.hideTimer)),this.resumed="",t!==this.loadedFor&&(this.loadedFor=t,this.loadDevices())}}fire(e){this.dispatchEvent(new CustomEvent(e,{detail:{card:this.card},bubbles:!0,composed:!0}))}async loadDevices(){const e=this.card;if(this.devicesError="",this.pairing=be,!e||e.app.devices<=0&&!(this.canManage&&e.phone_masked)){this.devices=null;return}try{const t=await K().view(e.id);this.card?.id===e.id&&this.take(t)}catch(t){this.card?.id===e.id&&(this.devices=[],this.devicesError=$(t))}}async refreshPairing(e){try{const t=await K().view(e.id);this.card?.id===e.id&&this.take(t)}catch{}}take(e){this.devices=ct(e.devices),this.pairing=e.pairing}async approve(e){const t=this.card;if(!(!t||!await L({heading:i("אישור מכשיר"),body:i('הטלפון "{label}" ממתין לאישור ההנהלה. אחרי האישור הוא יקבל את עדכוני הבניין. אם הדייר כבר הגיע למספר המכשירים המותר, המכשיר שלא נעשה בו שימוש הכי הרבה זמן ינותק. האישור יירשם ביומן.',{label:e.label}),confirmLabel:i("אישור")}))){this.busyDevice=e.id,this.devicesError="";try{const a=await K().approve(t.id,e.id);this.card?.id===t.id&&this.take(a),this.fire("card-changed")}catch(a){this.devicesError=$(a)}finally{this.busyDevice=""}}}async resume(){const e=this.card;if(!(!e||this.resuming||!await L({heading:i("ביטול השהיה"),body:i("חיבור טלפונים למספר הזה הושהה אחרי ניסיונות כושלים. ביטול ההשהיה מאפס את הניסיונות, והדייר יוכל לבקש קוד חדש מיד. הפעולה תירשם ביומן."),confirmLabel:i("ביטול השהיה")}))){this.resuming=!0,this.devicesError="";try{const s=await K().resume(e.id);this.card?.id===e.id&&this.take(s)}catch(s){this.devicesError=$(s)}finally{this.resuming=!1}}}async reveal(){const e=this.card;if(!(!e||this.revealing)){this.revealing=!0,this.revealError="";try{const t=await pt(e.id);if(this.card?.id!==e.id)return;this.shown=t.display,window.clearTimeout(this.hideTimer),this.hideTimer=window.setTimeout(()=>this.shown="",ht)}catch(t){this.revealError=$(t)}finally{this.revealing=!1}}}async revoke(e){if(await L({heading:i("ניתוק טלפון מצומד"),body:i('הטלפון "{label}" יפסיק לקבל את עדכוני הבניין מהבקשה הבאה שלו. כדי לחזור, הדייר יתחבר שוב עם מספר הטלפון וקוד חד־פעמי.',{label:e.label}),confirmLabel:i("ניתוק"),danger:!0})){this.busyDevice=e.id,this.devicesError="";try{await K().revoke(e.id),this.devices=(this.devices??[]).filter(s=>s.id!==e.id),this.fire("card-changed")}catch(s){this.devicesError=$(s)}finally{this.busyDevice=""}}}phoneRow(e){const t=this.shown||e.phone_shown||"",s=Ae(e,this.seesPhones);let a,r=c;return t?(a=n`<span class="v ph" data-phone-shown>${t}</span>`,r=this.shown?n`<span class="tag" data-reveal-logged>${i("החשיפה נרשמה ביומן")}</span>`:n`<span class="tag">${i("מוצג לפי ההגדרות")}</span>`):s.kind==="masked"?(a=n`<span class="v ph" data-phone-masked>${s.text}</span>`,r=n`<button type="button" class="pill mini" data-reveal ?disabled=${this.revealing} @click=${()=>this.reveal()}><sw-icon name="eye" size="14"></sw-icon>${i("הצגה")}</button>`):s.kind==="hidden"?a=n`<span class="v muted" data-phone-hidden>${i("מוסתר לפי הגדרות הוועד")}</span>`:a=n`<span class="v muted" data-phone-none>${i("אין מספר")}</span>`,n`<div class="kv"><span class="k">${i("נייד")}</span>${a}${r}</div>
      ${this.revealError?n`<div class="err" role="alert">${this.revealError}</div>`:c}`}appRows(e){const t=ut(e.app),s=this.devices,r=xe(s,this.pairing,this.canManage).resume&&!this.heldUntil(e)?n`<div class="kv" data-pairing-paused><span class="k">${i("חיבור טלפונים")}</span>
          <span class="v">${this.pausedText()}</span>
          <button type="button" class="pill mini" data-resume ?disabled=${this.resuming} @click=${()=>void this.resume()}>${i("ביטול השהיה")}</button></div>`:c,d=this.devicesError?n`<div class="err" role="alert">${this.devicesError}</div>`:c;if(t.kind!=="paired"){const l=t.kind==="link_sent"?i("קישור נשלח {date} · אין טלפון מצומד",{date:V(t.at)||"—"}):i("הקישור לאפליקציה עוד לא נשלח");return n`<div class="kv" data-app-state=${t.kind}><span class="k">${i("אפליקציה")}</span><span class="v muted">${l}</span>${this.canManage?n`<tenants-invite-card .card=${e}></tenants-invite-card>`:n`<span></span>`}</div>
        ${s?.length?this.deviceList(s):c}${r}${d}`}return n`<div class="kv" data-app-state="paired"><span class="k">${i("אפליקציה")}</span>
        <span class="v">${i("{n} טלפונים מצומדים",{n:s?s.filter(l=>l.state==="active").length:t.devices})}</span><span></span></div>
      ${this.deviceList(s)}${r}${d}`}pausedText(){const e=this.pairing.paused_until,t=V(e),s=mt(e);return t?i("מושהה עד {date} {time}",{date:t,time:s}):i("מושהה")}deviceList(e){const t=re(this.lists.paged,xs,e?.length??0),s=ne(e?.length??0,t),a=Math.min(this.devPage,s),r=(e??[]).slice((a-1)*t,a*t),d=new Set(xe(e,this.pairing,this.canManage).approve);return n`<div class="devs scrollable" data-devices role="list" aria-label=${i("טלפונים מצומדים")}>
        ${e===null?n`<div class="dev"><span></span><small>${i("טוען…")}</small><span></span></div>`:c}
        ${e&&!e.length&&!this.devicesError?n`<div class="dev"><span></span><small>${i("אין טלפון מצומד פעיל.")}</small><span></span></div>`:c}
        ${r.map(l=>n`<div class="dev" role="listitem" data-device=${l.id}>
          <sw-icon name=${l.kind==="browser"?"globe":"phone"} size="15"></sw-icon>
          <span><b title=${l.label}>${l.label}</b><small>${this.deviceLine(l)}</small></span>
          ${this.canManage?n`<span class="acts">${d.has(l.id)?n`<button type="button" class="pill mini" data-approve=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>void this.approve(l)}>${i("אישור מכשיר")}</button>`:c}
              <button type="button" class="pill mini danger" data-revoke=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>this.revoke(l)}>${i("ניתוק")}</button></span>`:n`<span></span>`}
        </div>`)}
      </div>
      ${s>1?n`<div class="dpager"><sw-pager .page=${a} .pages=${s} @page-change=${l=>this.devPage=l.detail.page}></sw-pager></div>`:c}`}unitsRow(e){const t=e.extra_units??[];if(!t.length)return c;const s=this.unitWord||i("דירה");return n`<div class="kv" data-extra-units><span class="k">${i("יחידות נוספות")}</span>
      <span class="v units">${t.map(a=>n`<span class="tag acc" data-extra-unit=${a.unit_id}>${i("{unit} {label}",{unit:s,label:a.label})}
        ${this.canManage?n`<button type="button" data-remove-unit=${a.unit_id} aria-label=${i("הסרת {unit} {label} מהכרטיס",{unit:s,label:a.label})}
          @click=${()=>this.dispatchEvent(new CustomEvent("card-unit-remove",{detail:{card:e,unitId:a.unit_id,label:a.label},bubbles:!0,composed:!0}))}><sw-icon name="close" size="12"></sw-icon></button>`:c}</span>`)}</span>
      <span></span></div>`}deviceLine(e){const t=[];return e.state==="pending_approval"&&t.push(i("ממתין לאישור ההנהלה")),t.push(e.kind==="browser"?i("בדפדפן"):e.app_version?i("גרסה {v}",{v:e.app_version}):i("אפליקציה")),e.update_available&&t.push(i("יש עדכון")),e.last_seen_at&&t.push(i("פעיל {date}",{date:V(e.last_seen_at)})),t.push(i("צומד {date}",{date:V(e.paired_at)})),t.join(" · ")}render(){const e=this.card;if(!e)return c;const t=ft(e,vt()),s=e.lives_from||e.lives_until;return n`<div class="rcard" data-tenants-card=${e.id}>
      <h3><span class="nm" title=${e.name}>${e.name}</span><span class="tag ${wt.has(e.role)?"warn":""}">${D()[e.role]}</span>
        ${t!=="current"?n`<span class="tag ${t==="former"?"bad":"acc"}" data-status=${t}>${le()[t]}</span>`:c}
        ${this.contextUnitId&&this.contextUnitId!==e.unit_id?n`<span class="tag" data-extra-here>${i("יחידה נוספת")}</span>`:c}
        ${this.fileHref?n`<a class="pill mini icon" data-open-file href=${this.fileHref} aria-label=${i("תיק הדייר")} title=${i("תיק הדייר")}><sw-icon name="case" size="15"></sw-icon></a>`:c}
        ${this.canManage?n`<span class="acts">
          <button type="button" class="pill mini icon" data-edit aria-label=${i("עריכה")} title=${i("עריכה")} @click=${()=>this.fire("card-edit")}><sw-icon name="edit" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-move aria-label=${i("העברה")} title=${i("העברה")} @click=${()=>this.fire("card-move")}><sw-icon name="move" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-add-unit aria-label=${i("הוספת יחידה נוספת")} title=${i("הוספת יחידה נוספת")} @click=${()=>this.fire("card-unit-add")}><sw-icon name="link" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon danger" data-remove aria-label=${i("הסרה")} title=${i("הסרה")} @click=${()=>this.fire("card-remove")}><sw-icon name="trash" size="15"></sw-icon></button>
        </span>`:c}</h3>
      ${this.phoneRow(e)}
      ${this.watchRow(e)}
      ${e.wa_consent?n`<div class="kv"><span class="k">${i("וואטסאפ")}</span>
        <span class="v"><span class="tag ${e.wa_consent==="yes"?"ok":e.wa_consent==="no"?"bad":""}" data-consent=${e.wa_consent}>${de()[e.wa_consent]}</span></span>
        <span class="muted">${e.wa_consent_via?$s()[e.wa_consent_via]:""}</span></div>`:c}
      ${s?n`<div class="kv"><span class="k">${i("מגורים")}</span><span class="v muted">${e.lives_from?i("מ־{d}",{d:ke(e.lives_from)}):""}${e.lives_from&&e.lives_until?" · ":""}${e.lives_until?i("עד {d}",{d:ke(e.lives_until)}):""}</span><span></span></div>`:c}
      ${this.unitsRow(e)}
      ${this.joinRow(e)}
      ${this.holdRow(e)}
      ${this.appRows(e)}
      ${e.note?n`<div class="kv"><span class="k">${i("הערה")}</span><span class="v note" title=${e.note}>${e.note}</span><span></span></div>`:c}
    </div>`}};b.styles=[X,H`
    :host { display: flex; padding: 0; gap: 0; block-size: auto; flex: 1; min-block-size: 0; overflow: hidden; }
    .rcard { display: flex; flex-direction: column; gap: var(--sw-s-1); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; flex: 1; min-block-size: 0; overflow: hidden; }
    h3 { margin: 0 0 var(--sw-s-1); display: flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-lg); color: var(--sw-heading); min-inline-size: 0; flex: none; }
    h3 .nm { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kv { display: grid; grid-template-columns: calc(var(--sw-s-10) * 2) minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-lg); font-size: var(--sw-fs-sm); border-block-start: thin solid color-mix(in srgb, var(--sw-border) 60%, transparent); flex: none; }
    .kv .k { color: var(--sw-text-2); line-height: 1.2; }
    .kv .v { min-inline-size: 0; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .kv .v.muted { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .kv .v.ph { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; text-align: end; justify-self: start; letter-spacing: 0.04em; }
    .kv .v.note { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: var(--sw-fw-regular); }
    /* GATE-JOIN-CODE-EXHAUSTED-HINT-2750: the spent warning wraps (two short lines at most, inside the row's height) in a narrow column
       rather than being cut - the phone's card column is narrower than the sentence */
    .kv .v.wrap { white-space: normal; }
    .kv .v.wrap .tag { flex: 0 1 auto; min-inline-size: 0; white-space: normal; text-wrap: balance; line-height: 1.25; padding-block: calc(var(--sw-s-1) / 2); border-radius: var(--sw-r-md); }
    .devs { display: flex; flex-direction: column; min-block-size: 0; flex: 0 1 auto; }
    .dev { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--sw-s-2); padding-block: var(--sw-s-1); border-block-start: thin solid color-mix(in srgb, var(--sw-border) 60%, transparent); }
    .dev sw-icon { color: var(--sw-text-2); }
    .dev b { display: block; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-sm); color: var(--sw-heading); unicode-bidi: plaintext; }
    .dev small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .acts { display: inline-flex; gap: var(--sw-s-1); flex: none; margin-inline-start: var(--sw-s-1); }
    .pill.icon { padding: 0; inline-size: var(--sw-ctl-h-md); justify-content: center; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .dpager { display: flex; justify-content: flex-end; flex: none; }
    .units { display: flex; flex-wrap: nowrap; gap: var(--sw-s-1); min-inline-size: 0; overflow: hidden; }
    .units .tag { display: inline-flex; align-items: center; gap: calc(var(--sw-s-1) / 2); flex: none; }
    .units .tag button { all: unset; cursor: pointer; display: inline-flex; border-radius: var(--sw-r-pill); color: var(--sw-text-2); }
    .units .tag button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); }
  `];k([x({attribute:!1})],b.prototype,"card",2);k([x({type:Boolean})],b.prototype,"seesPhones",2);k([x({type:Boolean})],b.prototype,"canManage",2);k([x()],b.prototype,"contextUnitId",2);k([x()],b.prototype,"unitWord",2);k([x()],b.prototype,"fileHref",2);k([p()],b.prototype,"shown",2);k([p()],b.prototype,"revealError",2);k([p()],b.prototype,"revealing",2);k([p()],b.prototype,"devices",2);k([p()],b.prototype,"devicesError",2);k([p()],b.prototype,"devPage",2);k([p()],b.prototype,"busyDevice",2);k([p()],b.prototype,"pairing",2);k([p()],b.prototype,"resuming",2);k([p()],b.prototype,"joinCode",2);k([p()],b.prototype,"joinError",2);k([p()],b.prototype,"joinBusy",2);k([p()],b.prototype,"sameBusy",2);k([p()],b.prototype,"sameError",2);k([p()],b.prototype,"resumeBusy",2);k([p()],b.prototype,"resumeError",2);k([p()],b.prototype,"resumed",2);b=k([N("tenants-resident-card")],b);var ks=Object.defineProperty,_s=Object.getOwnPropertyDescriptor,O=(e,t,s,a)=>{for(var r=a>1?void 0:a?_s(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&ks(t,s,r),r};const Es=[{value:"he",label:"עברית"},{value:"en",label:"English"}];let I=class extends W{constructor(){super(...arguments),this.open=!1,this.card=null,this.unitId="",this.unitName="",this.unitPhones=0,this.limit=0,this.form=_e(),this.errors={},this.refusal=null,this.failure="",this.busy=!1}willUpdate(e){e.has("open")&&this.open&&(this.form=_e(this.card),this.errors={},this.refusal=null,this.failure="",this.busy=!1)}set(e){this.form={...this.form,...e};const t=Object.keys(e);if(t.some(s=>s in this.errors)){const s={...this.errors};for(const a of t)delete s[a];this.errors=s}this.refusal?.field&&t.includes(this.refusal.field)&&(this.refusal=null)}close(){this.dispatchEvent(new CustomEvent("close"))}get usage(){const e=!this.card;return gt(this.unitPhones,this.limit,$t(e,!!this.card?.phone_masked||!!this.card?.phone_shown,this.form))}async save(){const e=bt(this.form);if(this.errors=e,this.failure="",this.refusal=null,!Object.keys(e).length){if(this.limit>0&&this.usage.full){this.refusal={key:"phone_limit",field:"phone",limit:this.limit};return}this.busy=!0;try{let t;if(!this.card)t=(await yt(xt(this.unitId,this.form,!0))).card;else{const s=kt(this.card,this.form);if(!s){this.close();return}t=(await _t(this.card.id,s)).card}this.dispatchEvent(new CustomEvent("saved",{detail:{card:t},bubbles:!0,composed:!0}))}catch(t){if(t instanceof j){const s=De(t.status,t.body.code,t.body.details);this.refusal=s,(s.key==="other"||s.key==="forbidden"||s.key==="gone")&&(this.failure=$(t))}else this.failure=$(t)}finally{this.busy=!1}}}errorText(e,t){return e?e==="required"?i("חובה למלא שם."):e==="too_long"?t==="note"?i("עד {n} תווים.",{n:Ee}):i("עד {n} תווים.",{n:ze}):i(e==="format"?"מספר הטלפון לא נראה תקין. כתבו את כל הספרות, אפשר עם קידומת +.":"תאריך העזיבה לפני תאריך הכניסה."):""}refusalText(e){switch(e.key){case"phone_taken":return i("המספר הזה כבר רשום בכרטיס אחר באותו בניין.");case"phone_limit":return i("בדירה כבר {n} מספרי טלפון - זו המגבלה של הבניין. הסירו מספר מכרטיס אחר או בקשו מההנהלה להעלות את המגבלה.",{n:e.limit??this.limit});case"card_moved":return i("הכרטיס השתנה בינתיים בידי מישהו אחר. סגרו ופתחו שוב כדי לערוך את הגרסה העדכנית.");case"unit_moved":return i("הדירה השתנתה בינתיים. סגרו ונסו שוב.");case"invalid":return i("יש ערך לא תקין בטופס.");default:return""}}field(e){const t=this.errors[e]?this.errorText(this.errors[e],e):this.refusal?.field===e?this.refusalText(this.refusal):"";return t?n`<span slot="message" class="err" role="alert" data-field-error=${e}>${t}</span>`:c}render(){if(!this.open)return c;const e=!this.card,t=this.form,s=this.usage,a=!e&&(!!this.card?.phone_masked||!!this.card?.phone_shown),r=He.map(m=>({id:m,label:D()[m]})),d=Et.map(m=>({value:m,label:de()[m]})),l=this.refusal&&!this.refusal.field?this.refusalText(this.refusal):"",u=t.lives_from?i("הדייר רואה תשלומים מהחודש הזה."):i("ריק: תשלומים מחודש יצירת הכרטיס.");return n`<sw-dialog open wide heading=${i(e?"כרטיס דייר חדש":"עריכת כרטיס דייר")} subheading=${this.unitName} ?locked=${this.busy} @close=${()=>this.close()}>
      <div class="form" data-tenants-editor>
        <sw-field class="full" label=${i("שם")}>
          <input data-f="name" .value=${t.name} maxlength=${ze+20} autocomplete="off" @input=${m=>this.set({name:m.target.value})} />
          ${this.field("name")}
        </sw-field>
        <sw-dropdown block label=${i("תפקיד")} .items=${r} .value=${t.role} data-f="role" @change=${m=>this.set({role:m.detail.id})}></sw-dropdown>
        <sw-segmented label=${i("שפת ההודעות")} .options=${Es} .value=${t.lang}
          @change=${m=>this.set({lang:m.detail.value})}></sw-segmented>
        <sw-field class="full" label=${i(a?"מספר טלפון חדש":"מספר טלפון")} hint=${a?i("השאירו ריק כדי לשמור את המספר הקיים ({m}).",{m:this.card?.phone_masked??""}):""}>
          <input data-f="phone" dir="ltr" inputmode="tel" autocomplete="off" .value=${t.phone} ?disabled=${t.clearPhone} @input=${m=>this.set({phone:m.target.value})} />
          ${this.field("phone")}
        </sw-field>
        <div class="full usage" data-phone-usage>
          <sw-icon name="phone" size="15"></sw-icon>
          <span>${i("מספרים בדירה: {used} מתוך {limit}",{used:s.used,limit:this.limit})}</span>
          <span class="sp"></span>
          ${a?n`<button type="button" class="pill mini ${t.clearPhone?"":"danger"}" data-clear-phone aria-pressed=${t.clearPhone?"true":"false"}
            @click=${()=>this.set({clearPhone:!t.clearPhone,phone:""})}>${t.clearPhone?i("ביטול ההסרה"):i("הסרת המספר")}</button>`:c}
        </div>
        ${zt(e,t)?n`<div class="full note-box" role="status" data-phone-change>
          <sw-icon name="warning" size="16"></sw-icon><span>${i("שינוי המספר מנתק את כל הטלפונים שצומדו לכרטיס ומאפס את ההסכמה לוואטסאפ. הדייר יתחבר מחדש עם המספר החדש.")}${Tt(e,t)?n` <span data-watch-note>${i("שינוי מספר פותח 7 ימי השגחה על בקשות פרטיות.")}</span>`:c}</span></div>`:c}
        <sw-segmented class="full" label=${i("הסכמה לוואטסאפ")} .options=${d} .value=${t.wa_consent} data-f="consent"
          @change=${m=>this.set({wa_consent:m.detail.value})}></sw-segmented>
        <sw-field label=${i("גר מתאריך")} data-date data-from-hint=${t.lives_from?"set":"empty"} hint=${u}>
          <input data-f="from" type="date" lang=${$e()} title=${u} .value=${t.lives_from} @input=${m=>this.set({lives_from:m.target.value})} />
        </sw-field>
        <sw-field label=${i("עד תאריך")} data-date hint=${i("אחרי התאריך הוא דייר לשעבר.")}>
          <input data-f="until" type="date" lang=${$e()} title=${i("אחרי התאריך הוא דייר לשעבר.")} .value=${t.lives_until} @input=${m=>this.set({lives_until:m.target.value})} />
          ${this.field("lives_until")}
        </sw-field>
        <sw-field class="full" label=${i("הערה פנימית")} hint=${i("רק ההנהלה רואה.")}>
          <textarea data-f="note" rows="2" maxlength=${Ee+50} .value=${t.note} @input=${m=>this.set({note:m.target.value})}></textarea>
          ${this.field("note")}
        </sw-field>
        ${l?n`<div class="full note-box bad" role="alert" data-refusal=${this.refusal?.key??""}>${l}</div>`:c}
        ${this.failure?n`<div class="full note-box bad" role="alert" data-failure>${this.failure}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.close()} ?disabled=${this.busy}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${()=>this.save()}><sw-icon name="check" size="16"></sw-icon>${i(e?"יצירת הכרטיס":"שמירה")}</button>
      </div>
    </sw-dialog>`}};I.styles=[X,H`
    :host { display: contents; }
    .full { grid-column: 1 / -1; }
    .usage { display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .note-box { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .note-box.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .foot { display: flex; justify-content: flex-end; gap: var(--sw-s-2); inline-size: 100%; }
    textarea { resize: none; }
    /* TENANTS-MOVE-PAY-DATES-2730 / TENANTS-EDITOR-PHONE-FIT-2730: on the phone (the form's one-column breakpoint, residents-styles.ts)
       the two date hints are the inputs' titles, not lines of their own, and the two dates sit side by side as on the desktop; every
       other field keeps its own full row. The 390 x 844 editor held 50 px more than its dialog shows (the form's row gap 12 -> 8 px
       takes the rest). Nothing is hidden: the same fields, the same texts. */
    @media (max-width: 56.1875em) { /* 899px */
      .form { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3); }
      .form > :not(sw-field[data-date]) { grid-column: 1 / -1; }
      sw-field[data-date]::part(hint) { display: none; }
    }
  `];O([x({type:Boolean})],I.prototype,"open",2);O([x({attribute:!1})],I.prototype,"card",2);O([x()],I.prototype,"unitId",2);O([x()],I.prototype,"unitName",2);O([x({type:Number})],I.prototype,"unitPhones",2);O([x({type:Number})],I.prototype,"limit",2);O([p()],I.prototype,"form",2);O([p()],I.prototype,"errors",2);O([p()],I.prototype,"refusal",2);O([p()],I.prototype,"failure",2);O([p()],I.prototype,"busy",2);I=O([N("tenants-resident-editor")],I);const zs=e=>Z(C`tenants/cards/${e}/file`),Ts=e=>Z(C`tenants/units/${e}/file`),je=(e,t,s,a)=>Z((e==="card"?C`tenants/cards/${t}/file/${s}`:C`tenants/units/${t}/file/${s}`)+Fe({offset:a.offset,limit:a.limit,...a.who&&a.who!=="all"?{who:a.who}:{}})),Ps=(e,t)=>ee(C`tenants/cards/${e}/file/reveal`,{value:t});async function Is(e,t,s){const a=e==="card"?C`tenants/cards/${t}/file/export`:C`tenants/units/${t}/file/export`,r=await Ne(a+Fe({lang:s}));qe(r.blob,Me(r.headers.get("Content-Disposition"),e==="card"?"resident-file.csv":"apartment-file.csv"))}const Ss=["all","resident","management","system"],Ke=50;function Cs(e){const t=e??[];if(t[0]!=="tenants"||t[1]!=="residents"||t[2]!=="file")return null;const s=t[3],a=t[4]??"";return(s==="card"||s==="unit")&&a?{scope:s,id:a}:null}const J=(e,t)=>`#/tenants/residents/file/${e}/${encodeURIComponent(t)}`;function Os(e,t,s){return!(e>0)||!(t>0)?1:Math.max(1,Math.min(Ke,Math.floor((e+Math.max(0,s))/(t+Math.max(0,s)))))}const pe=(e,t)=>Math.max(1,Math.ceil(Math.max(0,e)/Math.max(1,t)));function Rs(e,t,s){if(s<=0)return{from:0,to:0};const a=(Math.max(1,e)-1)*t+1;return{from:Math.min(a,s),to:Math.min(s,a+t-1)}}function Ls(e){const t=[];for(const[s,a]of Object.entries(e??{})){if(!a||typeof a!="object")continue;const r=a;"from"in r||"to"in r?t.push({field:s,from:r.from==null?"":String(r.from),to:r.to==null?"":String(r.to),bare:!1}):r.changed===!0&&t.push({field:s,from:"",to:"",bare:!0})}return t}function A(e,t){return e?/^\d{4}-\d{2}-\d{2}$/.test(e)?et(e,{lang:t}):tt(e,{lang:t}):""}function js(e){const t=Number(e??0)/100;return Number.isInteger(t)?String(t):t.toFixed(2)}const o=me("msg/tenants-file",fe("en","i18n/msg/tenants-file","en")),Us=()=>({details:o("פרטים"),inquiries:o("פניות וקריאות"),access:o("גישה ודלתות"),payments:o("תשלומים"),messages:o("הודעות"),activity:o("יומן פעילות")}),Bs=()=>({all:o("הכול"),resident:o("הדייר"),management:o("הנהלה"),system:o("המערכת")}),qs=()=>({"card.created":o("כרטיס הדייר נפתח"),"card.updated":o("עדכון פרטים"),"card.moved":o("העברה לדירה אחרת"),"card.removed":o("הכרטיס הוסר"),"card.purged":o("הפרטים נמחקו"),"unit.created":o("היחידה נוצרה"),"unit.updated":o("עדכון היחידה"),"unit.removed":o("היחידה הוסרה"),"unit.merged":o("היחידה מוזגה"),"pair.started":o("בקשת קוד התחברות"),"pair.completed":o("טלפון צומד"),"pair.failed":o("ניסיון צימוד נכשל"),"pair.resumed":o("הצימוד שוחרר"),"device.revoked":o("צימוד הסתיים"),"device.signed_out":o("יציאה מהאפליקציה"),"device.approved":o("טלפון אושר"),"consent.changed":o("שינוי הסכמה לוואטסאפ"),"message.delivered":o("הודעה התקבלה"),"message.read":o("הודעה נקראה"),"message.whatsapp":o("הודעת וואטסאפ"),"inquiry.opened":o("פנייה חדשה"),"inquiry.replied":o("תשובה בפנייה"),"inquiry.closed":o("פנייה נסגרה"),"inquiry.to_ticket":o("נפתחה קריאת שירות"),"payment.reported":o("דיווח תשלום"),"payment.approved":o("תשלום אושר"),"payment.exempt":o("פטור מתשלום"),"payment.reset":o("תשלום הוחזר ללא שולם"),"charge.created":o("דרישת תשלום נפתחה"),"charge.closed":o("דרישת תשלום נסגרה"),"charge.deleted":o("דרישת תשלום נמחקה"),"link.sent":o("קישור לאפליקציה נשלח"),"link.replaced":o("קישור הבניין הוחלף"),"reveal.phone":o("הצגת מספר הטלפון"),"reveal.code":o("הצגת הקוד"),"file.exported":o("ייצוא התיק"),"privacy.requested":o("בקשת פרטיות"),"privacy.export":o("ייצוא המידע של הדייר"),"privacy.erase":o("מחיקת המידע של הדייר"),"privacy.ready":o("עותק המידע מוכן"),"privacy.declined":o("בקשת פרטיות נדחתה"),"search.phone":o("חיפוש לפי מספר טלפון"),"privacy.withdrawn":o("בקשה בוטלה"),"pair.held":o("הצימוד הושהה")}),Ms=()=>({new:o("חדשה"),open:o("פתוחה"),answered:o("נענתה"),closed:o("סגורה"),sent:o("נשלחה"),withdrawn:o("בוטלה"),read:o("נקראה"),delivered:o("התקבלה"),unpaid:o("לא שולם"),late:o("באיחור"),reported:o("דווח"),paid:o("שולם"),exempt:o("פטור")}),Ns=()=>({name:o("שם"),role:o("תפקיד"),phone:o("טלפון"),lang:o("שפה"),lives_from:o("מגורים מ־"),lives_until:o("מגורים עד"),note:o("הערה"),marketing_consent:o("הסכמה לפרסום"),wa_consent:o("הסכמה לוואטסאפ"),from_unit:o("מדירה"),to_unit:o("לדירה")}),Fs=()=>({cash:o("מזומן"),cheque:o("צ'ק"),transfer:o("העברה בנקאית"),app:o("אפליקציית תשלום"),other:o("אחר")}),As=()=>({committee:o("לוועד"),management:o("להנהלה")});function he(e){switch(e){case"paid":case"answered":case"read":return"ok";case"reported":case"open":case"new":case"delivered":return"acc";case"late":case"withdrawn":return"bad";default:return""}}const Ds=e=>e?qs()[e]??e:"",ue=e=>e?Ms()[e]??e:"",ie=e=>Ns()[e]??e;var Hs=Object.defineProperty,Ws=Object.getOwnPropertyDescriptor,E=(e,t,s,a)=>{for(var r=a>1?void 0:a?Ws(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&Hs(t,s,r),r};const ae=6,Xs={details:"history",inquiries:"ticket",access:"door",payments:"list",messages:"mail",activity:"activity"};let y=class extends W{constructor(){super(...arguments),this.scope="card",this.subjectId="",this.head=null,this.unitHead=null,this.headError="",this.gone=!1,this.tab="details",this.page=1,this.who="all",this.rows=null,this.rowsError="",this.fit=-1,this.detail=null,this.detailsView="card",this.side=null,this.sidePage=1,this.exporting=!1,this.exportError="",this.notice="",this.shownCode="",this.codeError="",this.revealing=!1,this.lists=new ve(this,()=>{this.page=1,this.loadPart()}),this.seq={head:0,part:0},this.ro=null,this.watched=null,this.frame=0,this.codeTimer=0,this.noticeTimer=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measureSoon())}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.watched=null,window.clearTimeout(this.codeTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.frame)}willUpdate(e){(e.has("scope")||e.has("subjectId"))&&(this.tab="details",this.page=1,this.who="all",this.rows=null,this.detail=null,this.side=null,this.sidePage=1,this.shownCode="",this.codeError="",this.exportError="",this.detailsView="card",this.loadHead())}updated(){const e=this.renderRoot.querySelector("[data-file-rows]");e!==this.watched&&(this.watched&&this.ro?.unobserve(this.watched),this.watched=e,e&&this.ro?.observe(e),this.measureSoon())}get parts(){return(this.scope==="card"?this.head?.parts:this.unitHead?.parts)??[]}get kind(){return(this.scope==="card"?this.head?.kind:this.unitHead?.kind)??void 0}async loadHead(){const e=++this.seq.head;this.headError="",this.gone=!1,this.head=null,this.unitHead=null;try{if(this.scope==="card"){const t=await zs(this.subjectId);if(e!==this.seq.head)return;this.head=t,this.loadSide(t.card.unit_id),this.loadDetail(t.card.id)}else{const t=await Ts(this.subjectId);if(e!==this.seq.head)return;this.unitHead=t,this.side=t.residents}this.parts.some(t=>t.id===this.tab)||(this.tab=this.parts[0]?.id??"details"),this.loadPart()}catch(t){if(e!==this.seq.head)return;t instanceof j&&(t.status===404||t.status===403)?this.gone=!0:this.headError=$(t)}}async loadSide(e){try{const t=await Xe(e);this.side=t.cards}catch{this.side=[]}}async loadDetail(e){try{this.detail=(await We(e)).card}catch{this.detail=null}}get per(){return this.lists.paged?this.fit:Ke}async loadPart(){if(!this.parts.length||!this.subjectId)return;const e=this.tab;if(e==="access")return void this.loadAccess();const t=this.per;if(t<1)return;const s=++this.seq.part;this.rowsError="";try{const a=await je(this.scope,this.subjectId,e,{offset:(this.page-1)*t,limit:t,who:e==="activity"?this.who:void 0});if(s!==this.seq.part)return;this.rows=a;const r=pe(a.total,t);this.page>r&&(this.page=r,this.loadPart())}catch(a){if(s!==this.seq.part)return;this.rows=null,this.rowsError=$(a)}}async loadAccess(){const e=++this.seq.part;this.rowsError="";try{const t=await je(this.scope,this.subjectId,"access",{offset:0,limit:1});e===this.seq.part&&(this.rows=t)}catch(t){e===this.seq.part&&(this.rowsError=$(t))}}measureSoon(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.measure())}measure(){const e=this.renderRoot.querySelector("[data-file-rows]");if(!e)return;const t=getComputedStyle(e),s=parseFloat(t.rowGap)||0,r=e.querySelector(".item")?.offsetHeight||this.rowToken(e),d=Os(e.clientHeight,r,s);if(d!==this.fit){const l=this.fit>0?(this.page-1)*this.fit:0;this.fit=d,this.page=Math.floor(l/d)+1,this.loadPart()}}rowToken(e){const t=document.createElement("div");t.className="well item",t.style.visibility="hidden",e.appendChild(t);const s=t.offsetHeight;return t.remove(),s||52}pick(e){e===this.tab||!this.parts.some(t=>t.id===e)||(this.tab=e,this.page=1,this.rows=null,this.rowsError="",this.loadPart())}turn(e){this.page=e,this.loadPart()}setWho(e){e!==this.who&&(this.who=e,this.page=1,this.loadPart())}async exportNow(){if(!this.exporting){this.exporting=!0,this.exportError="";try{await Is(this.scope,this.subjectId,st(["en"])==="en"?"en":"he"),this.say(o("התיק יוצא לקובץ. הייצוא נרשם ביומן הפעילות.")),this.tab==="activity"&&this.loadPart()}catch(e){this.exportError=$(e)}finally{this.exporting=!1}}}async revealCode(){if(!(this.revealing||this.scope!=="card")){this.revealing=!0,this.codeError="";try{const e=await Ps(this.subjectId,"code");this.shownCode=e.shown,window.clearTimeout(this.codeTimer),this.codeTimer=window.setTimeout(()=>this.shownCode="",Math.max(1,e.hide_after_s)*1e3)}catch(e){this.codeError=$(e)}finally{this.revealing=!1}}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}unitWord(){return U("unit",this.kind)}headPanel(){const e=this.head,t=this.unitHead,s=e?e.card.unit_id:t?.unit.id??"",a=!!(e?.can.export||t?.can.export),r=n`<sw-segmented size="sm" label=${o("תיק")} data-file-scope .value=${this.scope}
      .options=${[{value:"card",label:U("resident",this.kind),disabled:this.scope==="unit"},{value:"unit",label:o("כל ה{unit}",{unit:this.unitWord()})}]}
      @change=${l=>{l.detail.value==="unit"&&s&&(window.location.hash=J("unit",s).slice(1))}}></sw-segmented>`,d=n`<div class="acts">
      ${r}
      ${a?n`<button type="button" class="pill" data-file-export ?disabled=${this.exporting} @click=${()=>void this.exportNow()}>
        <sw-icon name="download" size="16"></sw-icon><span class="lb">${o("ייצוא לקובץ")}</span></button>`:c}
      <a class="pill" data-file-back href="#/tenants/residents"><sw-icon name="chevron" size="16"></sw-icon><span class="lb">${o("חזרה לדיירים")}</span></a>
    </div>`;if(e){const l=e.card;return n`<section class="panel fhead" data-file-head="card">
        <sw-avatar decorative name=${l.name} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name title=${l.name}>${l.name}</span><span class="tag">${D()[l.role]}</span>
            ${e.level!=="full"?n`<span class="tag warn" data-file-level=${e.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{unit} {label} · {floor} · {building}",{unit:this.unitWord(),label:l.unit_label,floor:l.floor_name,building:l.building_name})}</span>
            ${l.phone_masked?n`<span>${o("נייד")} <span class="ph" data-file-phone>${l.phone_masked}</span></span>`:c}
            <span>${o("אפליקציה")}: ${l.app.state==="paired"?o("מחוברת"):l.app.state==="link_sent"?o("קישור נשלח"):o("לא מחוברת")}</span>
            ${l.wa_consent?n`<span>${o("וואטסאפ")}: ${de()[l.wa_consent]}</span>`:c}
          </div>
        </div>
        ${d}
      </section>`}return t?n`<section class="panel fhead" data-file-head="unit">
        <sw-avatar decorative name=${t.unit.label} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name>${o("תיק {unit} {label}",{unit:this.unitWord(),label:t.unit.label})}</span>
            ${t.level!=="full"?n`<span class="tag warn" data-file-level=${t.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{floor} · {building}",{floor:t.unit.floor_name,building:t.unit.building_name})}</span>
            <span data-file-residents>${o("{n} דיירים",{n:t.residents.length})}</span>
            ${t.former?n`<span>${o("{n} דיירים לשעבר",{n:t.former})}</span>`:c}
          </div>
          <div class="people-narrow">${t.residents.map(l=>n`<a class="pill mini" data-file-resident=${l.id} href=${J("card",l.id)}>${l.name}</a>`)}</div>
        </div>
        ${d}
      </section>`:c}tabs(){const e=Us(),t=this.parts.map(s=>({id:s.id,label:e[s.id],...s.id!=="access"&&s.id!=="details"?{pill:s.count}:{},attrs:{"data-part-tab":s.id}}));return n`<sw-tabs class="tabs-wide" variant="underline-compact" controlled data-file-tabs .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>
      <sw-tabs class="tabs-narrow" variant="dropdown" block controlled data-file-tabs-narrow .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>`}pager(){if(!this.lists.paged)return c;const e=this.rows?.part===this.tab?this.rows:null,t=Math.max(1,this.per),s=e?.total??0,a=pe(s,t),{from:r,to:d}=Rs(this.page,t,s);return n`<div class="pagerow" data-file-pager>
      <span class="muted span" data-file-span>${s?o("{from}–{to} מתוך {total}",{from:r,to:d,total:s}):""}</span>
      ${a>1?n`<sw-pager .page=${Math.min(this.page,a)} .pages=${a} @page-change=${l=>this.turn(l.detail.page)}></sw-pager>`:c}
    </div>`}list(e){const t=this.rows,s=this.rowsError?n`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:!t||t.part!==this.tab?c:t.rows.length?t.rows.map(a=>this.rowOf(a)):n`<sw-state-panel icon=${Xs[this.tab]} state="empty" compact quiet heading=${e} data-file-empty></sw-state-panel>`;return n`<div class="rows" data-file-rows>${s}</div>${this.pager()}`}whose(e){return this.scope==="unit"&&e.card_name?n` <span class="by">· ${e.card_name}</span>`:c}rowOf(e){switch(this.tab){case"inquiries":{const t=e.ticket;return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="inbox" size="18"></sw-icon>
          <div class="tx"><b>${e.subject}${this.whose(e)}</b><small>${As()[e.addressed_to??""]??""} · ${A(e.at)}</small></div>
          <span class="end">${t?n`<span class="tag acc" data-ticket=${t.number}>${o("קריאה {n}",{n:t.number})}${t.status?` · ${t.status}`:""}</span>`:c}
            <span class="tag ${he(e.state)}">${ue(e.state)}</span></span></div>`}case"payments":return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="case" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${e.unit_label?n`<span data-row-unit>${o("יחידה {u}",{u:e.unit_label})}</span> · `:c}${e.period} · ${o("לתשלום עד {d}",{d:A(e.due_date)})}${e.means?` · ${Fs()[e.means]??""}`:""}</small></div>
          <span class="end"><span class="num">${js(e.amount_minor)} ${e.currency==="ILS"?"₪":e.currency??""}</span>
            <span class="tag ${he(e.state)}">${ue(e.state)}</span></span></div>`;case"messages":{const t=e.read_at?"read":e.delivered_at?"delivered":"";return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="mail" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${A(e.at)}${e.read_at?` · ${o("נקראה {d}",{d:A(e.read_at)})}`:e.delivered_at?` · ${o("התקבלה {d}",{d:A(e.delivered_at)})}`:""}</small></div>
          <span class="end">${e.urgent?n`<span class="tag bad">${o("דחופה")}</span>`:c}
            <span class="tag ${he(t||e.state)}">${ue(t||e.state)}</span></span></div>`}default:return this.eventRow(e)}}eventRow(e){const t=e.actor_kind==="user"?e.actor_name||o("משתמש"):e.actor_kind==="resident"?U("resident",this.kind):o("המערכת"),s=Ls(e.detail),a=o("←"),r=s.map(u=>u.bare?ie(u.field):`${ie(u.field)}: ${u.from||"—"} ${a} ${u.to||"—"}`).join(" · "),d=s.map((u,m)=>n`${m?" · ":""}${u.bare?ie(u.field):n`${ie(u.field)}: <bdi>${u.from||"—"}</bdi> ${a} <bdi>${u.to||"—"}</bdi>`}`),l=e.about?`: ${e.about}`:"";return n`<div class="well item" data-file-row=${e.id} data-action=${e.action??""} data-actor=${e.actor_kind??""}>
      <sw-icon class="ic" name=${e.sensitive?"eye":e.actor_kind==="resident"?"user":e.actor_kind==="user"?"users":"system"} size="18"></sw-icon>
      <div class="tx"><b>${Ds(e.action)}${l}${this.whose(e)}</b><small title=${r}>${r?n`<span class="who-n">${t} · </span>${d}`:t}</small></div>
      <span class="end"><span class="tag ${e.actor_kind==="user"?"acc":""}" data-actor-tag>${t}</span><span class="when">${A(e.at)}</span></span></div>`}details(){const t=!!this.rows?.limited,s=this.scope==="card"?n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("פרטים")}</h3>
          ${this.detail?n`<tenants-resident-card .card=${this.detail} ?seesPhones=${!!this.head?.can.reveal_phone}></tenants-resident-card>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>`:n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("הדיירים ב{unit}",{unit:this.unitWord()})}</h3>
          <div class="list">${(this.unitHead?.residents??[]).slice(0,ae).map(a=>this.residentLink(a))}</div></div>`;return n`<sw-segmented class="dview" block size="sm" label=${o("תצוגה")} .value=${this.detailsView}
        .options=${[{value:"card",label:o("פרטים")},{value:"history",label:o("היסטוריית שינויים")}]}
        @change=${a=>this.detailsView=a.detail.value}></sw-segmented>
      <div class="details">
        ${s}
        <div data-dv="history" ?data-on=${this.detailsView==="history"}><h3>${o("היסטוריית שינויים")}</h3>
          ${t?n`<sw-state-panel icon="lock" state="empty" compact quiet heading=${o("היסטוריית השינויים מוצגת להנהלה")} data-file-limited></sw-state-panel>`:this.list(o("אין שינויים רשומים"))}</div>
      </div>`}access(){const e=this.rows?.part==="access"?this.rows.access:null,t=this.scope==="card"&&!!this.head?.can.reveal,s=a=>{const r=a.state==="hidden"&&this.shownCode,d=a.state==="never"?o("ההגדרות לא מאפשרות להציג קודים"):a.state==="none"?o("אין קוד שמור"):o(r?"הקוד מוצג לכמה שניות. ההצגה נרשמה ביומן.":"הקוד מוסתר. הצגה נרשמת ביומן.");return n`<div class="well" data-hidden=${a.value} data-state=${a.state}><sw-icon class="ic" name="lock" size="18"></sw-icon>
        <div class="tx"><b>${o("קוד אישי")}</b><small>${d}</small></div>
        ${a.state==="hidden"?n`<span class="code" data-code-shown=${r?"yes":"no"}>${r||"••••"}</span>`:c}
        ${a.state==="hidden"&&t?n`<button type="button" class="pill mini" data-reveal-code ?disabled=${this.revealing||!!r} @click=${()=>void this.revealCode()}>
          <sw-icon name="eye" size="15"></sw-icon>${o("הצגה")}</button>`:c}</div>`};return n`<div class="access" data-file-access>
      ${this.rowsError?n`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:e?n`${this.scope==="card"?e.hidden.map(s):c}
          ${this.codeError?n`<div class="err" role="alert" data-code-error>${this.codeError}</div>`:c}
          <sw-state-panel icon="door" state="empty" heading=${o("הרשאות לדלתות יופיעו כאן")} hint=${o("בשלב הדלתות יוצגו כאן ההרשאות, הקודים והיסטוריית הכניסות.")} data-file-door-phase></sw-state-panel>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </div>`}body(){switch(this.tab){case"details":return this.details();case"access":return this.access();case"activity":return n`<div class="tools"><sw-segmented size="sm" label=${o("מי")} data-file-who .value=${this.who}
            .options=${Ss.map(e=>({value:e,label:e==="resident"?U("resident",this.kind):Bs()[e]}))}
            @change=${e=>this.setWho(e.detail.value)}></sw-segmented>
          <span class="muted">${o("הפעולות של הדייר ושל ההנהלה")}</span></div>
          ${this.list(o("אין פעולות רשומות"))}`;case"inquiries":return n`${this.head?.tickets_on??this.unitHead?.tickets_on?c:n`<p class="muted" data-tickets-off>${o("מודול הקריאות כבוי: מוצגות הפניות בלבד.")}</p>`}
          ${this.list(o("אין פניות"))}`;case"payments":return this.list(o("אין דרישות תשלום"));case"messages":return this.list(o("אין הודעות"))}}residentLink(e){const t=this.scope==="card"&&e.id===this.subjectId;return n`<a class="well" data-file-resident=${e.id} href=${J("card",e.id)} aria-current=${t?"true":"false"}>
      <sw-avatar decorative name=${e.name} size="28"></sw-avatar>
      <span class="tx"><b>${e.name}</b><small>${D()[e.role]}</small></span></a>`}sidePanel(){const e=this.side??[],t=pe(e.length,ae),s=Math.min(this.sidePage,t),a=this.head?.card.unit_label??this.unitHead?.unit.label??"";return n`<aside class="panel fside" data-file-side>
      <h3>${o("הדיירים ב{unit} {label}",{unit:this.unitWord(),label:a})}</h3>
      <div class="list">${this.side?e.slice((s-1)*ae,s*ae).map(r=>this.residentLink(r)):n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>
      ${t>1?n`<sw-pager .page=${s} .pages=${t} @page-change=${r=>this.sidePage=r.detail.page}></sw-pager>`:c}
      <p class="foot-note">${o("התיק המלא מוצג לחברת הניהול ולמנהל המערכת. ועד הבית רואה רק מה שהותר לו בהגדרות. כל הצגת קוד וכל ייצוא נרשמים ביומן.")}</p>
    </aside>`}render(){return this.gone?n`<sw-state-panel icon="users" state="empty" heading=${o("התיק לא זמין")} hint=${o("הדייר או הדירה לא נמצאו, או שאין לכם הרשאה לראות את התיק.")} data-file-gone
        actionLabel=${o("חזרה לדיירים")} @action=${()=>window.location.hash="/tenants/residents"}></sw-state-panel>`:this.headError?n`<sw-state-panel state="error" heading=${o("התיק לא נטען")} hint=${this.headError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadHead()}></sw-state-panel>`:!this.head&&!this.unitHead?n`<sw-state-panel state="loading"></sw-state-panel>`:n`
      ${this.headPanel()}
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.exportError?n`<div class="err" role="alert" data-export-error>${this.exportError}</div>`:c}
      <div class="fcols">
        <section class="panel fmain" data-file-part=${this.tab}>${this.tabs()}${this.body()}</section>
        ${this.sidePanel()}
      </div>`}};y.styles=[X,H`
    :host { flex: 1 1 0; contain: size; }
    .fhead { flex: none; flex-direction: row; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-3); }
    .fhead .who { flex: 1; min-inline-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .fhead .who h2 { margin: 0; display: flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-xl); font-weight: 800; color: var(--sw-heading); min-inline-size: 0; }
    .fhead .who h2 .nm { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fhead .meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1h) var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .fhead .meta .ph { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; letter-spacing: 0.04em; color: var(--sw-heading); }
    .fhead .acts { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; }
    .fhead .acts sw-segmented { flex: none; }
    .fcols { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: minmax(0, 1fr) calc(var(--sw-tree-w) * 1.1); }
    .fmain { gap: var(--sw-s-2); }
    .tabs-narrow { display: none; }
    .tools { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; min-inline-size: 0; }
    .tools .muted { margin-inline-start: auto; }
    .pagerow .span { font-variant-numeric: tabular-nums; }
    .item .tx small .who-n { display: none; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; overflow: hidden; }
    :host([data-long-lists='scroll']) .rows { overflow-y: auto; overscroll-behavior: contain; }
    .item { flex: none; block-size: var(--sw-ctl-h-lg); box-sizing: content-box; }
    .item .ic { color: var(--sw-text-2); flex: none; }
    .item .tx b .by { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .item .end { display: flex; align-items: center; gap: var(--sw-s-1); flex: none; }
    .item .when { font-size: var(--sw-fs-xs); color: var(--sw-text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
    .pagerow { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); flex: none; min-block-size: var(--sw-ctl-h-lg); }
    .details { flex: 1; min-block-size: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--sw-s-3); }
    .details > * { min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .details h3, .fside h3 { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); flex: none; }
    .dview { display: none; flex: none; }
    .access { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .access .code { font-variant-numeric: tabular-nums; unicode-bidi: isolate; direction: ltr; letter-spacing: 0.2em; font-weight: 800; color: var(--sw-heading); }
    .fside { gap: var(--sw-s-2); }
    .fside .list { flex: 1; min-block-size: 0; overflow: hidden; }
    .fside a.well { text-decoration: none; color: inherit; }
    .fside a.well[aria-current='true'] { background: var(--sw-accent-soft); }
    .foot-note { flex: none; margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: 1.5; }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    sw-state-panel { flex: 1; min-block-size: 0; }
    .people-narrow { display: none; }
    @media (max-width: 68.6875em) { /* 1099px */
      .fcols { grid-template-columns: minmax(0, 1fr); }
      .fside { display: none; }
      .people-narrow { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); }
    }
    @media (max-width: 56.1875em) { /* 899px */
      .fhead { flex-wrap: wrap; padding: var(--sw-s-2) var(--sw-s-3); gap: var(--sw-s-2); }
      .fhead sw-avatar { display: none; }
      .fhead .who h2 { font-size: var(--sw-fs-lg); }
      .fhead .acts { inline-size: 100%; }
      .fhead .acts sw-segmented { flex: 1; }
      .fhead .acts .lb { display: none; }
      .tabs-wide { display: none; }
      .tabs-narrow { display: block; flex: none; }
      .details { grid-template-columns: minmax(0, 1fr); }
      .dview { display: block; }
      .details > [data-dv] { display: none; }
      .details > [data-dv][data-on] { display: flex; }
      .tools .muted { display: none; }
      /* a phone row keeps its words: who moves into the second line, the end keeps the time only */
      .item .end .tag[data-actor-tag] { display: none; }
      .item .tx small .who-n { display: inline; }
    }
  `];E([x()],y.prototype,"scope",2);E([x()],y.prototype,"subjectId",2);E([p()],y.prototype,"head",2);E([p()],y.prototype,"unitHead",2);E([p()],y.prototype,"headError",2);E([p()],y.prototype,"gone",2);E([p()],y.prototype,"tab",2);E([p()],y.prototype,"page",2);E([p()],y.prototype,"who",2);E([p()],y.prototype,"rows",2);E([p()],y.prototype,"rowsError",2);E([p()],y.prototype,"fit",2);E([p()],y.prototype,"detail",2);E([p()],y.prototype,"detailsView",2);E([p()],y.prototype,"side",2);E([p()],y.prototype,"sidePage",2);E([p()],y.prototype,"exporting",2);E([p()],y.prototype,"exportError",2);E([p()],y.prototype,"notice",2);E([p()],y.prototype,"shownCode",2);E([p()],y.prototype,"codeError",2);E([p()],y.prototype,"revealing",2);y=E([N("tenants-file")],y);var Gs=Object.defineProperty,Vs=Object.getOwnPropertyDescriptor,v=(e,t,s,a)=>{for(var r=a>1?void 0:a?Vs(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&Gs(t,s,r),r};const Ks=12,Ue=7,Ys=6,Be=4,Js=300;let f=class extends W{constructor(){super(...arguments),this.route=null,this.summary=null,this.loadError="",this.off=!1,this.buildingId="",this.structure=null,this.overview=null,this.buildingError="",this.openFloor="",this.unitId="",this.treePage=1,this.treeFit=-1,this.floorPage=1,this.filters=ce,this.searchText="",this.listPage=1,this.list=null,this.listError="",this.unitCards=null,this.unitError="",this.peoplePage=1,this.cardId="",this.card=null,this.cardError="",this.step="building",this.editorOpen=!1,this.editorCard=null,this.moving=null,this.moveTo="",this.moveError="",this.addingUnit=null,this.addUnitTo="",this.addUnitError="",this.filtersOpen=!1,this.notice="",this.lists=new ve(this,()=>{this.treePage=1,this.floorPage=1,this.peoplePage=1,this.listPage=1,this.loadList()}),this.searchTimer=0,this.noticeTimer=0,this.treeRo=null,this.treeSeen=null,this.treeFrame=0,this.seq={building:0,list:0,unit:0,card:0}}connectedCallback(){super.connectedCallback(),this.loadSummary()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.searchTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.treeFrame),this.treeRo?.disconnect(),this.treeRo=null,this.treeSeen=null}updated(){const e=this.renderRoot.querySelector("[data-tenants-tree]");e!==this.treeSeen&&(this.treeRo?.disconnect(),this.treeSeen=e,e&&(this.treeRo??=new ResizeObserver(()=>this.measureTree()),this.treeRo.observe(e))),cancelAnimationFrame(this.treeFrame),e&&(this.treeFrame=requestAnimationFrame(()=>this.measureTree()))}measureTree(){const e=this.renderRoot.querySelector("[data-tenants-tree]"),t=e?.querySelector("sw-place-tree"),s=t?.shadowRoot?.querySelectorAll(".line");if(!this.lists.paged||!e||!t||!e.offsetParent||!s||s.length<2)return;const a=getComputedStyle(e),r=t.shadowRoot?.querySelector("nav"),d=t.getBoundingClientRect().top,l=s[0].getBoundingClientRect(),u=s[1].getBoundingClientRect(),m=u.top-l.top,w=e.querySelector(".tree-pager"),T=Pt({room:e.clientHeight-parseFloat(a.paddingTop)-parseFloat(a.paddingBottom),chrome:l.top-d+(r?parseFloat(getComputedStyle(r).paddingBottom):0),step:m,gap:u.top-l.bottom,pager:w?w.getBoundingClientRect().height+(parseFloat(a.rowGap)||0):m},Te({...this.treeInput(),perPage:0,page:1}).rows.length-1);m>0&&T!==this.treeFit&&(this.treeFit=T,this.treePage=this.treePageNow())}async loadSummary(){this.loadError="",this.off=!1;try{const e=await Wt();this.summary=e;const t=e.buildings[0]?.id??"";t&&!e.buildings.some(s=>s.id===this.buildingId)&&await this.pickBuilding(t)}catch(e){e instanceof j&&e.status===404?this.off=!0:this.loadError=$(e)}}async pickBuilding(e){const t=++this.seq.building;this.buildingId=e,this.structure=null,this.overview=null,this.buildingError="",this.unitId="",this.openFloor="",this.unitCards=null,this.card=null,this.cardId="",this.filters=ce,this.searchText="",this.list=null,this.treePage=this.floorPage=this.listPage=1;try{const[s,a]=await Promise.all([Se(e),Pe(e)]);if(t!==this.seq.building)return;this.structure=s,this.overview=a;const r=Y(a.units),d=M(s),l=d.flatMap(u=>u.units).find(u=>(r.get(u.id)?.cards??0)>0);this.openFloor=l?.floor_id??d[0]?.id??"",l&&await this.pickUnit(l.id,{step:!1}),this.treePage=this.treePageNow()}catch(s){t===this.seq.building&&(this.buildingError=$(s))}}async refreshBuilding(){const e=this.buildingId;if(e)try{const[t,s]=await Promise.all([Se(e),Pe(e)]);if(e!==this.buildingId)return;this.structure=t,this.overview=s}catch{}}async loadList(){if(!this.buildingId||!te(this.filters)){this.list=null,this.listError="";return}const e=++this.seq.list,t=re(this.lists.paged,Ue,100);try{const s=await It(this.buildingId,St(this.filters,this.lists.paged?this.listPage:1,t));if(e!==this.seq.list)return;this.list=s,this.listError=""}catch(s){e===this.seq.list&&(this.listError=$(s))}}async pickUnit(e,t={}){const s=++this.seq.unit;this.unitId=e,this.openFloor=Ct(this.structure,e)||this.openFloor,this.treePage=this.treePageNow(),this.unitCards=null,this.unitError="",this.peoplePage=1,this.card=null,this.cardId="",t.step!==!1&&(this.step="unit");try{const a=await Xe(e);if(s!==this.seq.unit)return;this.unitCards=a;const r=t.cardId&&a.cards.some(d=>d.id===t.cardId)?t.cardId:a.cards[0]?.id??"";if(r){const d=a.cards.findIndex(l=>l.id===r);this.peoplePage=this.lists.paged?Math.floor(d/Be)+1:1,await this.pickCard(r)}}catch(a){s===this.seq.unit&&(this.unitError=$(a))}}async pickCard(e){const t=++this.seq.card;this.cardId=e,this.cardError="";try{const s=await We(e);t===this.seq.card&&(this.card=s.card)}catch(s){t===this.seq.card&&(this.card=null,this.cardError=$(s))}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}buildingKind(){return this.summary?.buildings.find(e=>e.id===this.buildingId)?.kind}unitWord(){return U("unit",this.buildingKind())}treePageNow(){return Ot(this.treeInput())}treeInput(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return{buildingId:this.buildingId,buildingName:e?.name??"",structure:this.structure,reach:Y(this.overview?.units),openFloor:this.openFloor,selectedUnit:this.unitId,perPage:this.lists.paged?this.treeFit<0?Ks:this.treeFit:0,page:this.treePage,unitName:(t,s)=>s?i("{unit} {label} · {n}",{unit:this.unitWord(),label:t.label,n:s}):i("{unit} {label}",{unit:this.unitWord(),label:t.label}),floorName:t=>t.name}}onTree(e,t){if(e.startsWith("f:")){const s=e.slice(2);this.openFloor=t&&this.openFloor===s?"":s,this.floorPage=1;return}e.startsWith("u:")&&this.pickUnit(e.slice(2))}setFilters(e){this.filters={...this.filters,...e},this.listPage=1,this.loadList()}onSearch(e){this.searchText=e,window.clearTimeout(this.searchTimer),this.searchTimer=window.setTimeout(()=>this.setFilters({q:e.trim()}),Js)}clearFilters(){window.clearTimeout(this.searchTimer),this.searchText="",this.filters=ce,this.list=null,this.listPage=1}openEditor(e){this.editorCard=e,this.editorOpen=!0}async onSaved(e){const t=!this.editorCard;this.editorOpen=!1,this.say(t?i("הכרטיס של {name} נוצר.",{name:e.name}):i("השינויים בכרטיס של {name} נשמרו.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1,cardId:e.id}),this.loadList()])}async move(){const e=this.moving;if(!(!e||!this.moveTo)){this.moveError="";try{const t=await Rt(e.id,e.revision,this.moveTo);this.moving=null;const s=se(this.structure,t.card.unit_id);this.say(i("{name} הועבר לדירה {label}.",{name:t.card.name,label:s?.label??""})),await Promise.all([this.refreshBuilding(),this.pickUnit(t.card.unit_id,{step:!1,cardId:t.card.id}),this.loadList()])}catch(t){const s=t instanceof j?De(t.status,t.body.code,t.body.details):null;this.moveError=s?.key==="phone_limit"?i("בדירה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:s.limit??this.overview?.limits.phones_per_unit??0}):s?.key==="phone_taken"?i("המספר של הכרטיס כבר רשום בכרטיס אחר."):s?.key==="card_moved"?i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."):t instanceof j&&t.body.code==="tenants_card_has_units"?this.unitLinkText("has_units",t):$(t)}}}unitLinkText(e,t){return{phone_taken:i("המספר של הכרטיס כבר רשום בכרטיס אחר באותה דירה."),phone_limit:i("בדירה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:this.overview?.limits.phones_per_unit??0}),is_home:i("זו יחידת הבית של הכרטיס."),linked:i("היחידה הזו כבר רשומה בכרטיס."),other_building:i("יחידה נוספת חייבת להיות באותו בניין."),vacant:i("יחידה פנויה לא מקבלת דיירים."),full:i("בכרטיס כבר רשום המספר המרבי של יחידות נוספות."),card_moved:i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."),has_units:i("לכרטיס יש יחידות נוספות בבניין הזה. הסירו אותן לפני מעבר לבניין אחר.")}[e]??$(t)}async addUnit(){const e=this.addingUnit;if(!(!e||!this.addUnitTo)){this.addUnitError="";try{const t=await Lt(e.id,e.revision,this.addUnitTo);this.addingUnit=null;const s=se(this.structure,this.addUnitTo);this.say(i("{unit} {label} נוספה לכרטיס של {name}.",{unit:this.unitWord(),label:s?.label??"",name:t.card.name})),await Promise.all([this.refreshBuilding(),this.pickCard(t.card.id),this.loadList()])}catch(t){this.addUnitError=this.unitLinkText(t instanceof j?Ie(String(t.body.code)):"other",t)}}}async removeUnit(e,t,s){if(await L({heading:i("הסרת יחידה נוספת"),body:i("{unit} {label} תוסר מהכרטיס של {name}. הכרטיס, יחידת הבית והחיובים שכבר נפתחו לא משתנים.",{unit:this.unitWord(),label:s,name:e.name}),confirmLabel:i("הסרה"),danger:!0}))try{await jt(e.id,e.revision,t),this.say(i("{unit} {label} הוסרה מהכרטיס של {name}.",{unit:this.unitWord(),label:s,name:e.name}));const r=this.unitId===t?e.unit_id:this.unitId;await Promise.all([this.refreshBuilding(),this.pickUnit(r,{step:!1,cardId:e.id}),this.loadList()])}catch(r){this.say(this.unitLinkText(r instanceof j?Ie(String(r.body.code)):"other",r))}}async removeResident(e){if(await L({heading:i("הסרת כרטיס דייר"),body:i("הכרטיס של {name} יוסר מהדירה ויופיע ברשימה כדייר לשעבר. הטלפונים שצומדו לכרטיס יתנתקו, ולא יישלחו אליו עוד הודעות.",{name:e.name}),confirmLabel:i("הסרה"),danger:!0}))try{await Ut(e.id,e.revision),this.say(i("הכרטיס של {name} הוסר.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1}),this.loadList()])}catch(s){this.cardError=$(s)}}kpis(){const e=Bt(this.overview?.counts),t=this.filters,s=(d,l,u,m,w,T)=>{const S=n`<span class="dot"></span><div><b class="num">${u}</b><span class="l">${m}</span></div>`;return T?n`<button type="button" class="kpi" data-kpi=${d} style="--c:${l}" aria-pressed=${w?"true":"false"} @click=${T}>${S}</button>`:n`<div class="kpi" data-kpi=${d} style="--c:${l}">${S}</div>`},a=d=>()=>this.setFilters({channel:t.channel===d?"":d,status:"current"}),r=!!this.overview?.can_manage;return n`<div class="kpis" role="group" aria-label=${i("מספרי הבניין")}>
      ${s("units","var(--sw-unknown)",e.units,i("יחידות"),null)}
      ${s("cards","var(--sw-unknown)",e.cards,i("דיירים כעת"),null)}
      ${s("app","var(--sw-accent)",`${e.appPct}%`,i("עם טלפון מצומד"),t.channel==="app",a("app"))}
      ${r?s("wa","var(--sw-success)",`${e.waPct}%`,i("וואטסאפ בלבד"),t.channel==="wa",a("wa")):c}
      ${s("none","var(--sw-text-3)",e.none,i("ללא ערוץ קשר"),t.channel==="none",a("none"))}
      ${r?s("former","var(--sw-text-3)",e.former,i("דיירים לשעבר"),t.status==="former",()=>this.setFilters({status:t.status==="former"?"current":"former",channel:""})):c}
    </div>`}tree(){const e=Te(this.treeInput());return n`<section class="panel tree" data-tenants-tree>
      <sw-place-tree class="grow scrollable" heading=${i("קומות ודירות")} foldLabel=${i("קיפול")} unfoldLabel=${i("פתיחה")} .rows=${e.rows}
        .selected=${this.unitId?`u:${this.unitId}`:`b:${this.buildingId}`}
        @place-select=${t=>this.onTree(t.detail,!1)} @place-toggle=${t=>this.onTree(t.detail,!0)}></sw-place-tree>
      ${e.pages>1?n`<div class="tree-pager"><sw-pager .page=${e.page} .pages=${e.pages} @page-change=${t=>this.treePage=t.detail.page}></sw-pager></div>`:c}
    </section>`}reachText(e){return i(e==="app"?"טלפון מצומד":e==="wa"?"וואטסאפ":e==="none"?"ללא ערוץ":"ריקה")}buildingPicker(){const e=this.summary?.buildings??[];if(e.length<2)return c;const t=e.map(s=>({id:s.id,label:s.name,count:s.cards}));return n`<sw-dropdown dd-size="sm" label=${i("בניין")} icon="building" .items=${t} .value=${this.buildingId} data-building-picker
      @change=${s=>void this.pickBuilding(s.detail.id)}></sw-dropdown>`}middle(){const e=this.summary?.buildings.find(w=>w.id===this.buildingId),t=n`<h2><span class="t bn" title=${e?.name??""}>${e?.name??""}</span><span class="sp"></span>${this.buildingPicker()}</h2>`;if(te(this.filters))return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-results>${t}${this.results()}</section>`;const s=M(this.structure),a=Y(this.overview?.units),r=s.find(w=>w.id===this.openFloor)??null,d=r?.units??[],l=re(this.lists.paged,Ys,d.length),u=ne(d.length,l),m=Math.min(this.floorPage,u);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-building>
      ${t}
      <div class="mid">
        <tenants-residents-picture .structure=${this.structure} .reach=${a} name=${e?.name??""} selected=${this.unitId} floor=${this.openFloor}
          @unit-pick=${w=>void this.pickUnit(w.detail.id)}
          @floor-pick=${w=>{this.openFloor=w.detail.id,this.floorPage=1,this.treePage=this.treePageNow()}}></tenants-residents-picture>
        ${r?n`<div class="floor" data-floor-list=${r.id}>
          <h3>${i("{floor} · {n} יחידות",{floor:r.name,n:d.length})}</h3>
          <div class="list scrollable grow">
            ${d.slice((m-1)*l,m*l).map(w=>{const T=a.get(w.id),S=T?.reach??"empty";return n`<button type="button" class="well" data-unit-row=${w.id} aria-current=${w.id===this.unitId?"true":"false"} @click=${()=>void this.pickUnit(w.id)}>
                <span class="no" title=${w.label}>${w.label}</span>
                <div class="tx"><b>${w.kind==="vacant"?i("פנויה"):T?.cards?U("residentsCount",this.buildingKind(),{n:T.cards}):U("noResidents",this.buildingKind())}</b>
                  <small>${T?.phones?i("{n} מספרים",{n:T.phones}):i("בלי מספר")}${T?.former?` · ${i("{n} לשעבר",{n:T.former})}`:""}</small></div>
                <span class="tag ${S==="app"?"acc":S==="wa"?"ok":""}">${this.reachText(S)}</span></button>`})}
            ${d.length?c:n`<p class="muted">${i("בקומה הזו אין יחידות.")}</p>`}
          </div>
          ${u>1?n`<sw-pager .page=${m} .pages=${u} @page-change=${w=>this.floorPage=w.detail.page}></sw-pager>`:c}
        </div>`:c}
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${i("טלפון מצומד")}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${i("וואטסאפ בלבד")}</span>
        <span><i class="dash"></i>${i("ללא ערוץ קשר")}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${U("noResidents",this.buildingKind())}</span>
      </div>
    </section>`}results(){if(this.listError)return n`<sw-state-panel state="error" compact heading=${i("הרשימה לא נטענה")} hint=${this.listError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const e=this.list;if(!e)return n`<sw-state-panel state="loading" compact></sw-state-panel>`;const t=this.lists.paged?Ue:e.limit,s=this.lists.paged?ne(e.total,t):1,a=!!this.overview?.sees_phones;return e.rows.length?n`<p class="muted" data-results-count>${i("{n} כרטיסים מתאימים",{n:e.total})}${!this.lists.paged&&e.total>e.rows.length?` · ${i("מוצגים {m} הראשונים",{m:e.rows.length})}`:""}</p>
      <div class="rows scrollable" role="list" aria-label=${i("תוצאות")}>
        ${e.rows.map(r=>this.resultRow(r,a))}
      </div>
      ${s>1?n`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${s}
        @page-change=${r=>{this.listPage=r.detail.page,this.loadList()}}></sw-pager></div>`:c}`:n`<sw-state-panel icon="search" state="empty" compact heading=${i("אין כרטיסים שמתאימים")} hint=${i("נסו מילה אחרת, או נקו את הסינון.")}
        actionLabel=${i("ניקוי הסינון")} @action=${()=>this.clearFilters()} data-no-results></sw-state-panel>`}resultRow(e,t){const s=e.name||i("כרטיס שנמחק"),a=Ae(e,t),r=i("{unit} {label} · {floor}",{unit:this.unitWord(),label:e.unit_label,floor:e.floor_name}),d=n`<sw-avatar decorative name=${s} size="28"></sw-avatar>
      <div class="tx"><b title=${s}>${s}</b><small>${r} · ${D()[e.role]}</small></div>
      <span class="tags">
        ${a.kind==="masked"?n`<span class="ph num">${a.text}</span>`:c}
        ${e.removed?c:n`<span class="tag ${e.channel==="app"?"acc":e.channel==="wa"?"ok":""}">${Le()[e.channel]}</span>`}
        ${e.status!=="current"?n`<span class="tag ${e.status==="former"?"bad":"warn"}">${le()[e.status]}</span>`:c}
        ${e.extra_unit?n`<span class="tag" data-extra-row>${i("יחידה נוספת")}</span>`:c}
      </span>`;return e.removed?n`<div class="well" role="listitem" data-result=${e.id} data-removed>${d}</div>`:n`<div role="listitem"><button type="button" class="well" data-result=${e.id} ?data-extra-unit=${!!e.extra_unit} aria-current=${e.id===this.cardId&&(!e.extra_unit||e.unit_id===this.unitId)?"true":"false"}
          @click=${()=>void this.pickUnit(e.unit_id,{cardId:e.id})}>${d}</button></div>`}unitPanel(){const e=this.unitId?se(this.structure,this.unitId):null,t=this.summary?.buildings.find(g=>g.id===this.buildingId),s=this.overview,a=!!s?.can_manage;if(!e)return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit="">
        <sw-state-panel icon="building" state="empty" quiet heading=${i("בחרו דירה")} hint=${i("בתמונת הבניין, ברשימת הקומה או בעץ.")}></sw-state-panel></section>`;const r=this.structure?.floors.find(g=>g.id===e.floor_id),d=Y(s?.units).get(e.id),l=s?.limits.phones_per_unit??0,u=d?.phones??0,m=this.unitCards?.cards??[],w=re(this.lists.paged,Be,m.length),T=ne(m.length,w),S=Math.min(this.peoplePage,T);return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit=${e.id}>
      <h2><span class="t">${i("{unit} {label}",{unit:this.unitWord(),label:e.label})}</span><small title=${`${r?.name??""} · ${t?.name??""}`}>${r?.name??""} · ${t?.name??""}</small><span class="sp"></span>
        <span class="tag ${l&&u>=l?"warn":""}" data-unit-phones title=${l&&u>=l?i("הדירה הגיעה למגבלת המספרים"):i("מספרי טלפון שונים בדירה, מתוך המגבלה של הבניין")}>${i("{used}/{limit} מספרים",{used:u,limit:l})}</span>
        ${this.opensFiles()?n`<a class="pill mini" data-open-unit-file href=${J("unit",e.id)} title=${i("תיק הדירה")}><sw-icon name="case" size="15"></sw-icon><span class="lb">${i("תיק הדירה")}</span></a>`:c}
        ${a?n`<button type="button" class="pill mini" data-add-to-unit @click=${()=>this.openEditor(null)}><sw-icon name="plus" size="15"></sw-icon><span class="lb">${i("דייר לדירה")}</span></button>`:c}</h2>
      ${this.unitError?n`<sw-state-panel state="error" compact heading=${i("הדירה לא נטענה")} hint=${this.unitError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickUnit(e.id,{step:!1})}></sw-state-panel>`:this.unitCards?m.length?n`<div class="unit-top">
            <div class="people scrollable" role="group" aria-label=${i("הדיירים בדירה")}>
              ${m.slice((S-1)*w,S*w).map(g=>n`<button type="button" class="pill who" data-person=${g.id} aria-current=${g.id===this.cardId?"true":"false"} title=${g.name}
                ?data-extra-unit=${!!g.extra_unit} @click=${()=>void this.pickCard(g.id)}><sw-avatar decorative name=${g.name} size="24"></sw-avatar><span>${g.name}</span>${g.extra_unit?n`<sw-icon name="link" size="13" title=${i("יחידה נוספת")}></sw-icon>`:c}</button>`)}
            </div>
            ${T>1?n`<sw-pager .page=${S} .pages=${T} @page-change=${g=>this.peoplePage=g.detail.page}></sw-pager>`:c}
          </div>
          ${this.cardError?n`<sw-state-panel state="error" compact heading=${i("הכרטיס לא נטען")} hint=${this.cardError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickCard(this.cardId)}></sw-state-panel>`:this.card?n`<tenants-resident-card .card=${this.card} ?seesPhones=${!!s?.sees_phones} ?canManage=${a} fileHref=${this.opensFiles()?J("card",this.card.id):""}
                contextUnitId=${e.id} unitWord=${this.unitWord()}
                @card-unit-add=${()=>{this.addingUnit=this.card,this.addUnitTo="",this.addUnitError=""}}
                @card-unit-remove=${g=>void this.removeUnit(g.detail.card,g.detail.unitId,g.detail.label)}
                @card-edit=${()=>this.openEditor(this.card)} @card-move=${()=>{this.moving=this.card,this.moveTo="",this.moveError=""}}
                @card-remove=${()=>this.card&&void this.removeResident(this.card)} @card-changed=${()=>void Promise.all([this.refreshBuilding(),this.pickCard(this.cardId)])}></tenants-resident-card>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}`:n`<div class="well" data-empty-unit><div class="tx"><b>${e.kind==="vacant"?i("היחידה מסומנת כפנויה"):i("הדירה ריקה")}</b>
            <small>${i(a?"אין כרטיסי דייר. הוסיפו דייר כדי שיקבל הודעות ויוכל להתחבר לאפליקציה.":"אין כרטיסי דייר.")}</small></div></div>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </section>`}filtersDialog(){if(!this.filtersOpen)return c;const e=this.filters,t=[{id:"",label:i("כל התפקידים")},{id:"committee_any",label:i("כל חברי הוועד")},...He.map(l=>({id:l,label:D()[l]}))],s=[{id:"",label:i("כל הקומות")},...M(this.structure).map(l=>({id:l.id,label:l.name}))],a=i("הכול"),r=!!this.overview?.can_manage,d=r?["app","wa","none"]:["app","none"];return n`<sw-dialog open heading=${i("סינון הדיירים")} @close=${()=>this.filtersOpen=!1}>
      <div class="fgrid" data-filters>
        ${r?n`<sw-segmented block label=${i("מצב")} .options=${[{value:"current",label:le().current},{value:"former",label:le().former},{value:"all",label:a}]} .value=${e.status}
          data-filter="status" @change=${l=>this.setFilters({status:l.detail.value})}></sw-segmented>`:c}
        <sw-segmented block label=${i("ערוץ קשר")} .options=${[{value:"",label:a},...d.map(l=>({value:l,label:Le()[l]}))]} .value=${e.channel}
          data-filter="channel" @change=${l=>this.setFilters({channel:l.detail.value})}></sw-segmented>
        ${r?n`<sw-segmented block label=${i("הסכמה לוואטסאפ")} .options=${[{value:"",label:a},...["yes","no","unknown"].map(l=>({value:l,label:de()[l]}))]} .value=${e.consent}
          data-filter="consent" @change=${l=>this.setFilters({consent:l.detail.value})}></sw-segmented>`:c}
        <sw-dropdown block label=${i("תפקיד")} .items=${t} .value=${e.role} data-filter="role" @change=${l=>this.setFilters({role:l.detail.id})}></sw-dropdown>
        <sw-dropdown block label=${i("קומה")} .items=${s} .value=${e.floorId} data-filter="floor" @change=${l=>this.setFilters({floorId:l.detail.id,unitId:""})}></sw-dropdown>
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" ?disabled=${!te(e)} @click=${()=>this.clearFilters()}>${i("ניקוי")}</button>
        <button type="button" class="pill primary" @click=${()=>this.filtersOpen=!1}>${i("הצגת התוצאות")}</button>
      </div>
    </sw-dialog>`}unitDialog(){const e=this.addingUnit;if(!e)return c;const t=qt(this.structure,e).map(({floor:s,unit:a})=>({id:a.id,label:i("{unit} {label}",{unit:this.unitWord(),label:a.label}),group:s.name}));return n`<sw-dialog open heading=${i("יחידה נוספת ל{name}",{name:e.name})} @close=${()=>this.addingUnit=null}>
      <div class="fgrid" data-unit-dialog>
        <sw-dropdown block label=${i("היחידה")} .items=${t} .value=${this.addUnitTo} placeholder=${i("בחרו יחידה")} @change=${s=>this.addUnitTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("אותו אדם, אותו כרטיס: הודעה תגיע אליו פעם אחת, וכל יחידה תקבל חיוב משלה. המגבלה של מספרים לדירה נבדקת ביחידה שנבחרה.")}</p>
        ${this.addUnitError?n`<div class="err" role="alert" data-unit-error>${this.addUnitError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.addingUnit=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-unit-save ?disabled=${!this.addUnitTo} @click=${()=>void this.addUnit()}>${i("הוספה")}</button>
      </div>
    </sw-dialog>`}moveDialog(){const e=this.moving;if(!e)return c;const t=M(this.structure).flatMap(s=>s.units.filter(a=>a.id!==e.unit_id).map(a=>({id:a.id,label:i("{unit} {label}",{unit:this.unitWord(),label:a.label}),group:s.name})));return n`<sw-dialog open heading=${i("העברת {name} לדירה אחרת",{name:e.name})} @close=${()=>this.moving=null}>
      <div class="fgrid" data-move-dialog>
        <sw-dropdown block label=${i("הדירה החדשה")} .items=${t} .value=${this.moveTo} placeholder=${i("בחרו דירה")} @change=${s=>this.moveTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("המספר, ההסכמה והטלפונים המצומדים עוברים עם הכרטיס. המגבלה של מספרים לדירה נבדקת בדירה החדשה.")}</p>
        <p class="muted" data-move-start>${i("אם תאריך המגורים מוקדם יותר, הוא יהיה יום ההעברה: הדייר לא יראה תשלומים של מי שגר בדירה לפניו.")}</p>
        ${this.moveError?n`<div class="err" role="alert" data-move-error>${this.moveError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.moving=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-move-save ?disabled=${!this.moveTo} @click=${()=>void this.move()}>${i("העברה")}</button>
      </div>
    </sw-dialog>`}opensFiles(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return!!(this.summary?.can.file||e?.committee)}render(){const e=Cs(this.route?.segments);if(e)return n`<tenants-file .scope=${e.scope} .subjectId=${e.id}></tenants-file>`;if(this.off)return n`<sw-state-panel icon="users" state="empty" heading=${i("ניהול הדיירים לא פעיל")} hint=${i("המודול כבוי במערכת הזו, או שאין לכם הרשאה לראות דיירים.")} data-tenants-off></sw-state-panel>`;if(this.loadError)return n`<sw-state-panel state="error" heading=${i("הדיירים לא נטענו")} hint=${this.loadError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadSummary()}></sw-state-panel>`;const t=this.summary;if(!t)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${i("אין בניינים להצגה")} hint=${i("אין בניין באתר שמותר לכם לראות בו דיירים, או שעוד לא הוגדרו בניינים בעץ המבנה של האתר.")} data-no-buildings></sw-state-panel>`;const s=t.buildings.find(u=>u.id===this.buildingId),a=this.overview,r=Mt(this.filters)-(this.filters.q.trim()?1:0),d=a?.sees_phones?i("חיפוש לפי שם, דירה או מספר טלפון"):i("חיפוש לפי שם או דירה"),l=this.unitId?se(this.structure,this.unitId):null;return n`
      <div class="bar">
        <sw-field type="search" .value=${this.searchText} placeholder=${d} label=${i("חיפוש דיירים")} data-search
          @input=${u=>this.onSearch(u.target.value)} @search-clear=${()=>this.onSearch("")}></sw-field>
        <button type="button" class="pill" data-open-filters aria-haspopup="dialog" @click=${()=>this.filtersOpen=!0}>
          <sw-icon name="filter" size="16"></sw-icon><span class="filters-lb">${i("סינון")}</span>${r?n`<span class="tag acc num" data-filter-count>${r}</span>`:c}</button>
        ${te(this.filters)?n`<button type="button" class="pill" data-clear-filters @click=${()=>this.clearFilters()}><sw-icon name="close" size="15"></sw-icon>${i("ניקוי")}</button>`:c}
        <span class="sp"></span>
        ${a?.can_manage?n`<tenants-invite-key buildingId=${this.buildingId} unitId=${this.unitId} .structure=${this.structure}></tenants-invite-key>`:c}
        ${a?.can_manage?n`<button type="button" class="pill primary" data-new-card ?disabled=${!l} title=${l?"":i("בחרו דירה קודם")} @click=${()=>this.openEditor(null)}>
          <sw-icon name="plus" size="16"></sw-icon><span class="lb">${i("כרטיס דייר חדש")}</span></button>`:c}
      </div>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${i("תצוגה")} .options=${[{value:"building",label:i("הבניין")},{value:"unit",label:i("הדירה")}]} .value=${this.step}
        @change=${u=>this.step=u.detail.value}></sw-segmented>
      ${this.buildingError?n`<sw-state-panel state="error" heading=${i("הבניין לא נטען")} hint=${this.buildingError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickBuilding(this.buildingId)}></sw-state-panel>`:this.structure?n`<div class="cols">${this.tree()}${this.middle()}${this.unitPanel()}</div>`:n`<sw-state-panel state="loading"></sw-state-panel>`}
      <tenants-resident-editor .open=${this.editorOpen} .card=${this.editorCard} unitId=${this.editorCard?.unit_id??this.unitId}
        unitName=${l?i("{unit} {label} · {building}",{unit:this.unitWord(),label:l.label,building:s?.name??""}):""}
        .unitPhones=${Y(a?.units).get(this.editorCard?.unit_id??this.unitId)?.phones??0} .limit=${a?.limits.phones_per_unit??0}
        @close=${()=>this.editorOpen=!1} @saved=${u=>void this.onSaved(u.detail.card)}></tenants-resident-editor>
      ${this.filtersDialog()}
      ${this.moveDialog()}
      ${this.unitDialog()}`}};f.styles=[X,H`
    /* the room the category page leaves under its heading, whatever the content: size containment keeps the content from growing the
       page (the page never scrolls; every list inside pages), flex takes what is left */
    :host { flex: 1 1 0; contain: size; }
    /* the long lists set to scroll: the residents of a unit scroll inside two rows of names (the card below keeps its room) */
    :host([data-long-lists='scroll']) .people { max-block-size: calc(var(--sw-ctl-h-lg) * 2 + var(--sw-s-1h)); }
    .no { flex: none; inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-sm); display: grid; place-items: center; background: var(--sw-surface-3); color: var(--sw-heading); font-weight: 800; font-size: var(--sw-fs-sm); overflow: hidden; }
    /* the residents of a unit wrap inside the panel's width, two names to a line at most (a long name ends in an ellipsis; the whole
       name is its title and the card's heading below): a page of four is two lines, and the card keeps its room */
    .people { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); flex: 1 1 0; min-inline-size: 0; }
    .people .pill { max-inline-size: calc((100% - var(--sw-s-1h)) / 2); min-inline-size: 0; padding-inline: var(--sw-s-1) var(--sw-s-3); }
    .people .pill span { overflow: hidden; text-overflow: ellipsis; min-inline-size: 0; }
    .people .pill.former { opacity: 0.7; }
    .unit-top { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; min-inline-size: 0; }
    .unit-top sw-pager { flex: none; }
    /* the building's name gives way to its picker in the heading: it ends in an ellipsis (the whole name stays in its title and in the
       heading's text for a screen reader); the picker keeps its own width, at most half the heading, and fits its label inside */
    .panel > h2 .t.bn { flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .panel > h2 [data-building-picker] { flex: none; max-inline-size: 50%; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; }
    .rows .well .tags { display: flex; gap: var(--sw-s-1); flex: none; align-items: center; }
    .rows .well .ph { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .fgrid { display: grid; gap: var(--sw-s-3); }
    .tree-pager { display: flex; justify-content: center; flex: none; }
    /* TENANTS-FILE-2690: the apartment's file key keeps to its icon where the heading is narrow (its name stays its title) */
    @media (max-width: 68.6875em) { [data-open-unit-file] .lb { display: none; } }
    sw-state-panel { flex: 1; min-block-size: 0; }
  `];v([x({attribute:!1})],f.prototype,"route",2);v([p()],f.prototype,"summary",2);v([p()],f.prototype,"loadError",2);v([p()],f.prototype,"off",2);v([p()],f.prototype,"buildingId",2);v([p()],f.prototype,"structure",2);v([p()],f.prototype,"overview",2);v([p()],f.prototype,"buildingError",2);v([p()],f.prototype,"openFloor",2);v([p()],f.prototype,"unitId",2);v([p()],f.prototype,"treePage",2);v([p()],f.prototype,"treeFit",2);v([p()],f.prototype,"floorPage",2);v([p()],f.prototype,"filters",2);v([p()],f.prototype,"searchText",2);v([p()],f.prototype,"listPage",2);v([p()],f.prototype,"list",2);v([p()],f.prototype,"listError",2);v([p()],f.prototype,"unitCards",2);v([p()],f.prototype,"unitError",2);v([p()],f.prototype,"peoplePage",2);v([p()],f.prototype,"cardId",2);v([p()],f.prototype,"card",2);v([p()],f.prototype,"cardError",2);v([p()],f.prototype,"step",2);v([p()],f.prototype,"editorOpen",2);v([p()],f.prototype,"editorCard",2);v([p()],f.prototype,"moving",2);v([p()],f.prototype,"moveTo",2);v([p()],f.prototype,"moveError",2);v([p()],f.prototype,"addingUnit",2);v([p()],f.prototype,"addUnitTo",2);v([p()],f.prototype,"addUnitError",2);v([p()],f.prototype,"filtersOpen",2);v([p()],f.prototype,"notice",2);f=v([N("tenants-residents")],f);export{f as TenantsResidents};
