const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ft}from"./sw-logo-art-PLtEZJxU.js";import{cJ as jt,bi as Mt,n as Z,o as p,E as z,z as $,c as U,bz as qt,bB as At,A as c,b as a,av as Qt,a as tt,u as Zt,bl as et,ci as R,J as st,bA as Bt,q as G,W as te,e$ as j,eS as gt,cj as Ft,G as ee,b4 as se,bj as ie,q1 as A,zW as ae}from"./index-BK3WaSAh.js";import"./sw-place-tree-BocLcZyd.js";import"./sw-pager-CpiXaS_C.js";import"./residents-picture-i1gbdQoA.js";import{c as N}from"./confirm-dialog-BNA_D__2.js";import{c as ne}from"./architect-request-C7WAVkDJ.js";import{f as D,N as $t,i as bt,j as re,c as oe,n as le,d as X,p as de,l as ce,R as pe,e as Dt,g as he,h as yt,k as ue,m as rt,s as me,o as fe,C as ve,q as kt,r as xt,u as we,v as ge,w as $e,x as be,y as ye,z as Ht,A as _t,B as Et,D as Gt,E as ke,F as xe,G as _e,H as pt,b as Ee,t as Tt,I as W,J as it,K as Te,L as Pe,a as ze,M as K,O as Pt,P as Ie,Q as Se,S as Ce}from"./residents-logic-BVS8zcu5.js";import{r as V}from"./residents-styles-NjixlFka.js";import{q as Oe}from"./qrcode-CWKHzRGU.js";import{f as Re,a as Le,B as Ne}from"./bytes-QYSxC3WX.js";import{u as k}from"./unit-name-UbH9ZpKS.js";import{L as vt,p as ot}from"./long-lists-DpMf2FTu.js";import{m as Ue,a as je,r as Me,d as J,b as qe,e as Ae,p as Be,f as Vt,g as zt,c as Fe,h as De,i as He,j as Ge,k as Ve}from"./residents-api-BObk49RG.js";import{t as i,R as H,S as lt,C as ct,c as Xe,r as We,s as Ke,d as It}from"./doors-DWmwTbuY.js";import{t as Je,e as Ye,a as Qe}from"./turnover-C6QJBVWh.js";import{t as Xt,b as Ze,c as St}from"./tenants-D4v38QBi.js";import{e as ts,f as es}from"./routes-B3do3F6t.js";import{a as ss}from"./customers-BNn_LzGd.js";import{t as is}from"./customer-card-BLVcJoed.js";function as(t){const e={building_id:t.buildingId,again:t.again};return t.scope==="floor"&&t.floorId&&(e.floor_ids=[t.floorId]),t.scope==="unit"&&t.unitId&&(e.unit_ids=[t.unitId]),e}function ns(t){return{card_id:t,again:!0}}const Ct=["no_phone","no_consent","marketing_consent","sent_recently","sent_enough"];function Ot(t){const e=[...t.cannot].sort((n,r)=>Ct.indexOf(n.reason)-Ct.indexOf(r.reason)),s=e.reduce((n,r)=>n+r.n,0);return{gets:t.gets.length,again:t.again.length,cannot:s,paired:t.paired,recipients:t.recipients,canSend:t.recipients>0&&t.blockers.length===0,confirm:t.recipients>1,reasons:e}}function rs(t,e,s){const n=Math.max(1,Math.ceil(t.length/Math.max(1,s))),r=Math.min(Math.max(1,e),n);return{items:t.slice((r-1)*s,r*s),page:r,pages:n}}function os(t,e="he"){return Re(t,{units:e==="he"?Le:Ne,minKb:1})}function ls(t){return(t.match(/.{1,8}/g)??[]).join(" ")}function Wt(t){const e=Oe(0,"M");e.addData(t),e.make();const s=e.getModuleCount(),n=4;let r="";for(let d=0;d<s;d++)for(let l=0;l<s;l++)e.isDark(d,l)&&(r+=`M${l+n} ${d+n}h1v1h-1z`);return{d:r,size:s+n*2}}function ds(t){return!t||!t.code?{kind:"none",code:"",lastMade:null}:{kind:t.stale?"stale":"current",code:t.code,lastMade:t.last_made_at}}function cs(t,e){return{...t,last_made_at:e}}function ps(t){return/^[A-Z]{3}-[A-Z]{3}$/.test(t)?`lobby-poster-${t}.pdf`:"lobby-poster.pdf"}function hs(t){const e=!!t.privacy_notice_url;return["he","en"].map(s=>({...t[s],steps:[...t[s].steps],privacy:e?t[s].privacy:"",lang:s,dir:s==="he"?"rtl":"ltr"}))}const L={ink:"#102040",accent:"#2563eb",muted:"#546078",rule:"#d0d6e1"},us=`
@page { size: A4 portrait; margin: 0; }
@media print {
  html.tl-printing, html.tl-printing body { margin: 0 !important; padding: 0 !important; background: white !important; }
  html.tl-printing body > *:not(.tl-poster) { display: none !important; }
  html.tl-printing .tl-poster { display: flex !important; }
}
.tl-poster { display: none; box-sizing: border-box; inline-size: 210mm; block-size: 296mm; padding: 12mm 16mm 13mm; flex-direction: column;
  overflow: hidden; background: white; color: ${L.ink}; font-family: var(--sw-font, system-ui, Arial, sans-serif); text-align: center;
  line-height: 1.35; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
.tl-poster * { box-sizing: border-box; }
.tl-poster .tlp-bar { block-size: 1.4mm; background: ${L.accent}; margin: 0 0 6mm; }
.tl-poster h1 { font-size: 30pt; line-height: 1.15; font-weight: 700; margin: 0 0 3mm; overflow-wrap: anywhere; text-wrap: balance; }
.tl-poster h2 { font-size: 21pt; line-height: 1.2; font-weight: 700; color: ${L.accent}; margin: 0 0 1mm; text-wrap: balance; }
.tl-poster .tlp-en-title { font-size: 15pt; margin: 0 0 3mm; }
.tl-poster .tlp-lead { font-size: 11pt; color: ${L.muted}; margin: 0; }
.tl-poster .tlp-lead[lang="en"] { font-size: 10pt; }
.tl-poster .tlp-qr { align-self: center; margin: 5mm 0 0; padding: 2mm; border: 0.3mm solid ${L.rule}; background: white; }
.tl-poster .tlp-qr svg { display: block; inline-size: 80mm; block-size: 80mm; }
.tl-poster .tl-site { font-size: 13pt; font-weight: 700; margin: 3mm 0 0; direction: ltr; unicode-bidi: isolate; overflow-wrap: anywhere; }
.tl-poster hr { border: 0; border-block-start: 0.3mm solid ${L.rule}; margin: 3.5mm 0; inline-size: 100%; }
.tl-poster section { text-align: start; margin: 0 0 3.5mm; }
.tl-poster section h3 { font-size: 14pt; font-weight: 700; margin: 0 0 1.5mm; }
.tl-poster section[lang="en"] h3 { font-size: 13pt; }
.tl-poster ol { list-style: none; counter-reset: tlp; margin: 0; padding: 0; }
.tl-poster li { counter-increment: tlp; display: grid; grid-template-columns: 8mm 1fr; align-items: baseline; font-size: 11.5pt; margin: 0 0 1.4mm; }
.tl-poster section[lang="en"] li { font-size: 10.5pt; }
.tl-poster li::before { content: counter(tlp); color: ${L.accent}; font-weight: 700; font-size: 1.1em; }
.tl-poster .tlp-note { font-size: 10pt; color: ${L.muted}; margin: 0 0 1mm; }
.tl-poster .tlp-note[lang="en"] { font-size: 9.5pt; }
.tl-poster .tlp-notice { font-size: 9pt; color: ${L.muted}; margin: 2mm 0 0; }
.tl-poster .tlp-notice .tl-site { font-size: 9pt; font-weight: 400; color: ${L.ink}; display: block; margin: 0.5mm 0 0; }
.tl-poster .tlp-foot { margin-block-start: auto; display: flex; justify-content: space-between; gap: 6mm; font-size: 9pt; color: ${L.muted}; }
`;let q=null;function _(t,e,s={},n){const r=t.createElement(e);for(const[d,l]of Object.entries(s))r.setAttribute(d,l);return n!==void 0&&(r.textContent=n),r}function ms(t,e=document){const s="http://www.w3.org/2000/svg",n=_(e,"section",{class:"tl-poster",dir:"rtl",lang:"he","data-lobby-poster":"","data-invite-sheet":""}),[r,d]=hs(t);n.append(_(e,"div",{class:"tlp-bar","aria-hidden":"true"}),_(e,"h1",{},t.building.name),_(e,"h2",{},r.title),_(e,"p",{class:"tlp-en-title",lang:"en",dir:"ltr"},d.title),_(e,"p",{class:"tlp-lead"},r.lead),_(e,"p",{class:"tlp-lead",lang:"en",dir:"ltr"},d.lead));const l=Wt(t.url),m=_(e,"div",{class:"tlp-qr","data-poster-qr":""}),u=e.createElementNS(s,"svg");u.setAttribute("viewBox",`0 0 ${l.size} ${l.size}`),u.setAttribute("shape-rendering","crispEdges"),u.setAttribute("role","img"),u.setAttribute("aria-label",`QR · ${t.site}`);const v=e.createElementNS(s,"rect");v.setAttribute("width",String(l.size)),v.setAttribute("height",String(l.size)),v.setAttribute("fill","white");const x=e.createElementNS(s,"path");x.setAttribute("d",l.d),x.setAttribute("fill","black"),u.append(v,x),m.append(u),n.append(m,_(e,"p",{class:"tl-site","data-invite-sheet-site":""},t.site),_(e,"hr"));for(const g of[r,d]){const M=_(e,"section",{lang:g.lang,dir:g.dir,"data-poster-block":g.lang}),wt=_(e,"ol");for(const Yt of g.steps)wt.append(_(e,"li",{},Yt));M.append(_(e,"h3",{},g.how),wt),n.append(M)}n.append(_(e,"hr"));for(const g of[r,d])n.append(_(e,"p",{class:"tlp-note",lang:g.lang,dir:g.dir},g.note));if(r.privacy){const g=_(e,"p",{class:"tlp-notice","data-invite-sheet-notice":""});g.append(_(e,"span",{},r.privacy.replace(/:$/,""))," · ",_(e,"span",{lang:"en",dir:"ltr"},d.privacy.replace(/:$/,"")),_(e,"span",{class:"tl-site"},t.privacy_notice_url)),n.append(g)}const O=_(e,"div",{class:"tlp-foot","data-poster-foot":""});return O.append(_(e,"span",{lang:"he",dir:"rtl"},r.foot),_(e,"span",{lang:"en",dir:"ltr"},d.foot)),n.append(O),n}function fs(t,e=document){let s=!1;try{q||(q=new CSSStyleSheet,q.replaceSync(us)),e.adoptedStyleSheets.includes(q)||(e.adoptedStyleSheets=[...e.adoptedStyleSheets,q],s=!0)}catch{}e.querySelectorAll(".tl-poster").forEach(m=>m.remove());const n=ms(t,e);e.body.append(n);const r=e.documentElement,d=e.defaultView??window,l=()=>{r.classList.remove("tl-printing"),n.remove(),s&&q&&(e.adoptedStyleSheets=e.adoptedStyleSheets.filter(m=>m!==q)),d.removeEventListener("afterprint",l)};d.addEventListener("afterprint",l),r.classList.add("tl-printing"),requestAnimationFrame(()=>d.print())}const h=jt("msg/tenants-link",Mt("en","i18n/msg/tenants-link","en"));var vs=Object.defineProperty,ws=Object.getOwnPropertyDescriptor,P=(t,e,s,n)=>{for(var r=n>1?void 0:n?ws(e,s):e,d=t.length-1,l;d>=0;d--)(l=t[d])&&(r=(n?l(e,s,r):l(r))||r);return n&&r&&vs(e,s,r),r};const Rt=t=>et(R`tenants/buildings/${t}/link`),gs=t=>st(R`tenants/buildings/${t}/link/replace`),$s=t=>st("tenants/link/send/preview",t),bs=t=>st("tenants/link/send",t),ys=t=>et(R`tenants/buildings/${t}/link/poster`),ks=t=>Bt(R`tenants/buildings/${t}/link/poster.pdf`),xs=(t,e)=>st(R`tenants/buildings/${t}/link/posters-replaced`,{code:e}),_s=()=>({no_phone:h("אין מספר טלפון בכרטיס"),no_consent:h("אין הסכמה לקבל הודעות בוואטסאפ"),marketing_consent:h("באתר מסחרי או מעורב צריך הסכמה להודעות שיווק, ואין כזו"),sent_recently:h("הקישור כבר נשלח אליו היום כמספר ההזמנות שנקבע בהגדרות"),sent_enough:h("הקישור נשלח אליו כבר שלוש פעמים. אפשר לשלוח שוב רק מהכרטיס שלו")}),dt=()=>({gate_off:h("הכניסה של הדיירים כבויה בהגדרות. הקישור לא יפתח דבר עד שתופעל."),no_address:h("לאתר אין עדיין כתובת ציבורית (https). אפשר להגדיר אותה בהגדרות הדפים הציבוריים."),no_channel:h("אין מספר וואטסאפ שמשרת את הודעות הדיירים."),no_page:h("דף ההורדה של הדיירים עוד לא מותקן בגרסה הזו, ולכן הקישור עוד לא נשלח.")}),Es=()=>({no_folder:h("תיקיית ההורדות לא נמצאה."),absent:h("עוד לא הועלתה חבילת אפליקציה לדיירים."),too_large:h("קובץ החבילה גדול מהמותר."),sidecar_invalid:h("קובץ הפרטים שליד החבילה חסר או פגום."),wrong_app_id:h("החבילה אינה אפליקציית הדיירים."),hash_mismatch:h("החבילה אינה תואמת את קובץ הפרטים שלה."),manifest_mismatch:h("פרטי הגרסה בחבילה אינם תואמים את קובץ הפרטים."),unsigned:h("החבילה אינה חתומה."),debug_signed:h("החבילה חתומה במפתח פיתוח, לא במפתח השחרור."),cert_mismatch:h("החבילה חתומה במפתח אחר ממפתח השחרור."),not_release:h("החבילה אינה גרסת שחרור."),no_pin:h("מפתח השחרור של אפליקציית הדיירים עוד לא נרשם בגרסה הזו, ולכן לא מוצעת חבילה."),signer_mismatch:h("חתימות החבילה אינן של מפתח אחד: יותר מחותם אחד, החלפת מפתח, או שחסרה חתימה מסוג v2."),min_sdk:h("החבילה מתאימה גם לגרסאות אנדרואיד ישנות מ־7, ולכן אינה מוצעת."),unreadable:h("אי אפשר לקרוא את קובץ החבילה.")}),Kt=Z`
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
`,Ts=5,Ps=3,zs=()=>typeof matchMedia=="function"&&matchMedia("(max-width: 45em)").matches?Ps:Ts;class B extends tt{constructor(){super(...arguments),this.preview=null,this.previewError="",this.busy=!1,this.done="",this.pages={}}async loadPreview(){this.previewError="",this.done="",this.busy=!0;try{this.preview=await $s(this.audience()),this.pages={}}catch(e){this.preview=null,this.previewError=$(e)}finally{this.busy=!1}}async send(){const e=this.preview;if(!e)return;const s=Ot(e);if(s.canSend&&!(s.confirm&&!await N({heading:h("שליחת הקישור לאפליקציה"),body:h("הקישור יישלח בוואטסאפ אל {n} אנשים. ההודעות יוצאות לאט, לפי חלק הדיירים במספר המשותף (כ־{m} דקות).",{n:s.recipients,m:e.whatsapp.minutes??"—"}),confirmLabel:h("שליחה")}))){this.busy=!0,this.previewError="";try{const n=await bs({...this.audience(),plan:e.plan});this.done=h("הקישור יצא אל {n} אנשים. הכרטיסים יתעדכנו כשההודעות יישלחו.",{n:n.queued}),this.preview=null,this.dispatchEvent(new CustomEvent("card-changed",{bubbles:!0,composed:!0}))}catch(n){n instanceof U&&n.code==="plan_changed"?(this.previewError=h("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב."),await this.loadPreview(),this.previewError=h("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.")):this.previewError=$(n)}finally{this.busy=!1}}}names(e,s){const n=rs(s,this.pages[e]??1,zs());return a`<ul>${n.items.map(r=>a`<li title=${`${r.name} · ${k(r)}`}>${r.name} · ${k(r)}</li>`)}</ul>
      ${n.pages>1?a`<div class="pg"><sw-pager .page=${n.page} .pages=${n.pages}
          @page-change=${r=>this.pages={...this.pages,[e]:r.detail.page}}></sw-pager></div>`:c}`}previewView(){const e=this.preview;if(!e)return c;const s=Ot(e);return a`
      <div class="groups" data-invite-preview>
        <div class="grp" data-group="gets"><h4>${h("יקבלו את הקישור")}<span class="num">${s.gets}</span></h4>${this.names("gets",e.gets)}</div>
        <div class="grp" data-group="again"><h4>${h("קיבלו ולא התקינו")}<span class="num">${s.again}</span></h4>
          <span class="why" data-again-sends=${e.again_sends?"yes":"no"}>${e.again_sends?h("יקבלו אותו שוב"):h("לא יקבלו אותו שוב: השליחה החוזרת כבויה בהגדרות")}</span>${this.names("again",e.again)}</div>
        <div class="grp" data-group="cannot"><h4>${h("לא יכולים לקבל")}<span class="num">${s.cannot}</span></h4>
          ${s.reasons.map(n=>a`<span class="why" data-reason=${n.reason}>${_s()[n.reason]??n.reason} (${n.n})</span>`)}
          ${this.names("cannot",s.reasons.flatMap(n=>n.people))}</div>
      </div>
      ${s.paired?a`<p class="rel" data-paired>${h("{n} כבר מחוברים לאפליקציה ולא יקבלו את הקישור.",{n:s.paired})}</p>`:c}
      ${e.blockers.map(n=>a`<p class="warn" role="alert" data-blocker=${n}>${dt()[n]??n}</p>`)}
      <div class="row"><span class="sp"></span>
        <button type="button" class="pill primary" data-invite-send ?disabled=${!s.canSend||this.busy} @click=${()=>void this.send()}>
          <sw-icon name="share" size="16"></sw-icon>${s.recipients?h("שליחה אל {n}",{n:s.recipients}):h("אין למי לשלוח")}</button></div>`}}P([p()],B.prototype,"preview",2);P([p()],B.prototype,"previewError",2);P([p()],B.prototype,"busy",2);P([p()],B.prototype,"done",2);P([p()],B.prototype,"pages",2);let S=class extends B{constructor(){super(...arguments),this.buildingId="",this.structure=null,this.unitId="",this.open=!1,this.view=null,this.error="",this.copied=!1,this.scope="building",this.floorId="",this.pickedUnit="",this.tab="link",this.posterBusy=!1,this.posterError=""}audience(){return as({scope:this.scope,buildingId:this.buildingId,floorId:this.floorId,unitId:this.pickedUnit,again:!0})}async show(){this.open=!0,this.view=null,this.error="",this.preview=null,this.done="",this.posterError="";const t=D(this.structure);this.pickedUnit=this.unitId||"",this.floorId=t.find(e=>e.units.some(s=>s.id===this.unitId))?.id??t[0]?.id??"",this.scope="building",this.tab="link";try{this.view=await Rt(this.buildingId)}catch(e){this.error=$(e)}}async copy(){this.view?.url&&(this.copied=await ne(this.view.url),this.copied&&setTimeout(()=>this.copied=!1,2500))}async replace(){if(await N({heading:h("החלפת הקישור של הבניין"),body:h("הקישור הנוכחי יפסיק לעבוד מיד: גם הודעות שכבר נשלחו וגם כרזות ודפים מודפסים עם הקוד הישן. הודעות שעוד ממתינות לשליחה מבוטלות. טלפונים שכבר מחוברים ימשיכו לעבוד. אחרי ההחלפה צריך לשלוח מחדש ולהדפיס כרזה חדשה."),confirmLabel:h("החלפה"),danger:!0})){this.busy=!0;try{this.view=await gs(this.buildingId),this.done=h("הקישור הוחלף. הקישור הישן כבר לא פותח דבר. יש להדפיס כרזה חדשה לכל כניסה.")}catch(e){this.error=$(e)}finally{this.busy=!1}}}posterMade(t){this.view&&(this.view={...this.view,poster:cs(this.view.poster,t)})}async markPostersReplaced(){const t=this.view?.poster.code??"";if(!t||!await N({heading:h("סימון שהכרזות הוחלפו"),body:h("סמנו רק אחרי שכרזה עם הקוד {code} תלויה בכל כניסה של הבניין. האזהרה תיעלם לכל המנהלים, והסימון יירשם ביומן.",{code:t}),confirmLabel:h("סימון")}))return;this.posterBusy=!0,this.posterError="";let s=!1;try{const n=await xs(this.buildingId,t);this.view&&(this.view={...this.view,poster:n}),s=!0}catch(n){if(this.posterError=$(n),n instanceof U&&n.status===409)try{this.view=await Rt(this.buildingId)}catch{}}finally{this.posterBusy=!1}s&&(await this.updateComplete,this.renderRoot.querySelector("[data-poster-print]")?.focus())}async printLobbyPoster(){this.posterBusy=!0,this.posterError="";try{const t=await ys(this.buildingId);fs(t),this.posterMade(t.made_at)}catch(t){this.posterError=$(t)}finally{this.posterBusy=!1}}async downloadPoster(){const t=this.view?.poster.code??"";this.posterBusy=!0,this.posterError="";try{const{blob:e,headers:s}=await ks(this.buildingId);qt(e,At(s.get("Content-Disposition"),ps(t))),this.posterMade(new Date().toISOString())}catch(e){this.posterError=$(e)}finally{this.posterBusy=!1}}posterLine(t){const e=ds(t.poster);if(e.kind==="none")return c;const s=n=>n?new Date(n).toLocaleDateString(Zt(),{day:"numeric",month:"numeric",year:"numeric"}):"";return a`<div class="poster" data-poster data-poster-state=${e.kind}>
      <sw-icon name=${e.kind==="stale"?"warning":"qr"} size="16" class=${e.kind==="stale"?"warn":""}></sw-icon>
      <span class="pt"><span class="pth"><span><b>${h("כרזה ללובי")}</b> · ${h("קוד")} <span class="pc" data-poster-code>${e.code}</span></span>
        ${e.kind==="stale"?a`<button type="button" class="pill mini" data-poster-replaced ?disabled=${this.posterBusy} @click=${()=>void this.markPostersReplaced()}>
              <sw-icon name="check" size="14"></sw-icon>${h("סימון שהוחלפו")}</button>`:c}</span>
        ${e.kind==="stale"?a`<span class="warn" role="status" data-poster-stale>${h("הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.")}</span>`:a`<span class="muted">${e.lastMade?h("כרזה אחרונה הוכנה ב־{d}, עם הקוד הזה.",{d:s(e.lastMade)}):h("כרזה בגודל A4 להדפסה, עם קוד ה־QR של הבניין.")}</span>`}</span>
      <button type="button" class="pill" data-poster-print data-invite-print ?disabled=${this.posterBusy} @click=${()=>void this.printLobbyPoster()}>
        <sw-icon name="qr" size="15"></sw-icon>${h("כרזה להדפסה")}</button>
      <button type="button" class="pill" data-poster-pdf ?disabled=${this.posterBusy} @click=${()=>void this.downloadPoster()}>
        <sw-icon name="download" size="15"></sw-icon>PDF</button>
    </div>
    ${this.posterError?a`<p class="err" role="alert" data-invite-error>${this.posterError}</p>`:c}`}qr(t){const e=Wt(t);return a`<svg class="qr" viewBox="0 0 ${e.size} ${e.size}" shape-rendering="crispEdges" role="img" aria-label=${h("קוד QR של הקישור")} data-invite-qr>${Qt`<path d=${e.d} fill="black"></path>`}</svg>`}body(){if(this.error&&!this.view)return a`<p class="err" role="alert" data-invite-error>${this.error}</p>`;const t=this.view;if(!t)return a`<p class="muted">${h("טוען…")}</p>`;const e=t.release,s=D(this.structure),n=s.find(d=>d.id===this.floorId)?.units??[],r=a`<sw-segmented size="sm" block label=${h("הקישור לאפליקציית הדיירים")} data-invite-tabs .value=${this.tab}
      .options=${[{value:"link",label:h("הקישור")},{value:"send",label:h("שליחה לדיירים")}]}
      @change=${d=>this.tab=d.detail.value}></sw-segmented>`;return a`<div class="ivx" data-invite-dialog data-tab=${this.tab}>
      ${r}
      ${this.tab==="link"?a`
      ${t.url?a`<div class="link">${this.qr(t.url)}<div class="ivx">
            <span class="url" data-invite-url title=${t.url}>${t.url}</span>
            <div class="row">
              <button type="button" class="pill" data-invite-copy @click=${()=>void this.copy()}><sw-icon name="copy" size="15"></sw-icon>${this.copied?h("הועתק"):h("העתקה")}</button>
              ${t.can_replace?a`<button type="button" class="pill danger" data-invite-replace ?disabled=${this.busy} @click=${()=>void this.replace()}><sw-icon name="refresh" size="15"></sw-icon>${h("החלפת הקישור")}</button>`:c}
            </div>
            <span class="muted">${h("קישור אחד לבניין. הוא מציג רק את שם הבניין; כדי להיכנס צריך גם את מספר הטלפון הרשום וקוד חד־פעמי.")}</span></div></div>`:a`<p class="warn" role="alert" data-invite-no-address>${dt().no_address}</p>`}
      ${t.url?this.posterLine(t):c}
      ${t.gate_on?c:a`<p class="warn" role="alert" data-invite-gate-off>${dt().gate_off}</p>`}
      ${t.page_ready?c:a`<p class="warn" role="alert" data-invite-no-page>${dt().no_page}</p>`}
      <div class="facts" data-invite-counts>
        <div class="fact"><b>${t.counts.cards}</b><small>${h("כרטיסים")}</small></div>
        <div class="fact"><b>${t.counts.paired}</b><small>${h("מחוברים")}</small></div>
        <div class="fact"><b>${t.counts.sent_not_paired}</b><small>${h("קישור נשלח")}</small></div>
        <div class="fact"><b>${t.counts.not_sent}</b><small>${h("קישור לא נשלח")}</small></div>
      </div>
      <div class="rel" data-invite-release=${e.available?"available":e.problem??"none"}>
        ${e.available?a`${h("האפליקציה זמינה להורדה: גרסה {v} · {s}",{v:e.version_name??"",s:os(e.size??0)})}<br>
              <span class="sha" title="SHA-256">${ls(e.sha256??"")}</span>`:a`<span class="warn">${h("אנדרואיד: האפליקציה לא מוצעת כרגע להורדה.")} ${Es()[e.problem??""]??""}</span>
              <span class="muted">${h("באייפון ובמחשב הקישור עובד בדפדפן גם בלי החבילה.")}</span>`}
      </div>
      `:a`
      <div class="row">
        <sw-segmented size="sm" label=${h("למי לשלוח")} data-invite-scope .value=${this.scope}
          .options=${[{value:"building",label:h("כל הבניין")},{value:"floor",label:h("קומה")},{value:"unit",label:h("יחידה")}]}
          @change=${d=>{this.scope=d.detail.value,this.preview=null}}></sw-segmented>
        ${this.scope!=="building"?a`<sw-dropdown dd-size="sm" label=${h("קומה")} data-invite-floor .value=${this.floorId}
            .items=${s.map(d=>({id:d.id,label:d.name}))}
            @change=${d=>{this.floorId=d.detail.id,this.pickedUnit="",this.preview=null}}></sw-dropdown>`:c}
        ${this.scope==="unit"?a`<sw-dropdown dd-size="sm" label=${h("יחידה")} placeholder=${h("בחרו יחידה")} data-invite-unit .value=${this.pickedUnit}
            .items=${n.map(d=>({id:d.id,label:k(d)}))}
            @change=${d=>{this.pickedUnit=d.detail.id,this.preview=null}}></sw-dropdown>`:c}
        <span class="sp"></span>
        <button type="button" class="pill" data-invite-check ?disabled=${this.busy||this.scope==="unit"&&!this.pickedUnit} @click=${()=>void this.loadPreview()}>
          <sw-icon name="users" size="15"></sw-icon>${h("מי יקבל?")}</button>
      </div>
      ${this.previewView()}
      `}
      ${this.previewError?a`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
      ${this.error&&this.view?a`<p class="err" role="alert">${this.error}</p>`:c}
      ${this.done?a`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}
    </div>`}render(){return a`<button type="button" class="pill" data-invite-open aria-label=${h("קישור לאפליקציה")} title=${h("קישור לאפליקציה")} ?disabled=${!this.buildingId} @click=${()=>void this.show()}>
        <sw-icon name="link" size="16"></sw-icon><span class="lb">${h("קישור לאפליקציה")}</span></button>
      <sw-dialog .open=${this.open} wide heading=${h("הקישור לאפליקציית הדיירים")} subheading=${this.view?.building.name??""}
        @close=${()=>this.open=!1}>${this.open?this.body():c}</sw-dialog>`}};S.styles=[V,Kt];P([z()],S.prototype,"buildingId",2);P([z({attribute:!1})],S.prototype,"structure",2);P([z()],S.prototype,"unitId",2);P([p()],S.prototype,"open",2);P([p()],S.prototype,"view",2);P([p()],S.prototype,"error",2);P([p()],S.prototype,"copied",2);P([p()],S.prototype,"scope",2);P([p()],S.prototype,"floorId",2);P([p()],S.prototype,"pickedUnit",2);P([p()],S.prototype,"tab",2);P([p()],S.prototype,"posterBusy",2);P([p()],S.prototype,"posterError",2);S=P([G("tenants-invite-key")],S);let Q=class extends B{constructor(){super(...arguments),this.card=null,this.open=!1}audience(){return ns(this.card?.id??"")}show(){this.open=!0,this.preview=null,this.done="",this.loadPreview()}render(){const t=this.card;if(!t||t.app.state==="paired")return a`<span></span>`;const e=!!t.app.link_sent_at;return a`<button type="button" class="pill mini" data-invite-card=${e?"again":"send"} @click=${()=>this.show()}>
        <sw-icon name="share" size="14"></sw-icon>${h(e?"שליחה שוב":"שליחת קישור")}</button>
      <sw-dialog .open=${this.open} heading=${h("שליחת הקישור לאפליקציה")} subheading=${t.name} @close=${()=>this.open=!1}>
        ${this.open?a`<div class="ivx" data-invite-card-dialog>
          ${this.busy&&!this.preview?a`<p class="muted">${h("טוען…")}</p>`:c}
          ${this.previewView()}
          ${this.previewError?a`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
          ${this.done?a`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}</div>`:c}
      </sw-dialog>`}};Q.styles=[V,Kt];P([z({attribute:!1})],Q.prototype,"card",2);P([p()],Q.prototype,"open",2);Q=P([G("tenants-invite-card")],Q);var Is=Object.defineProperty,Ss=Object.getOwnPropertyDescriptor,E=(t,e,s,n)=>{for(var r=n>1?void 0:n?Ss(e,s):e,d=t.length-1,l;d>=0;d--)(l=t[d])&&(r=(n?l(e,s,r):l(r))||r);return n&&r&&Is(e,s,r),r};const Cs=2;let b=class extends tt{constructor(){super(...arguments),this.card=null,this.seesPhones=!1,this.canManage=!1,this.contextUnitId="",this.fileHref="",this.shown="",this.revealError="",this.revealing=!1,this.devices=null,this.devicesError="",this.devPage=1,this.busyDevice="",this.pairing=$t,this.resuming=!1,this.joinCode=null,this.joinError="",this.joinBusy=!1,this.sameBusy=!1,this.sameError="",this.resumeBusy=!1,this.resumeError="",this.resumed="",this.joinTimer=0,this.lists=new vt(this,()=>this.devPage=1),this.hideTimer=0,this.loadedFor=""}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.hideTimer),window.clearTimeout(this.joinTimer),this.joinCode=null}async makeJoin(t){const e=i("המספר הזה סירב לקבל וואטסאפ, ולכן קוד החיבור לא נשלח אליו. אפשר ליצור קוד חד־פעמי ולמסור אותו לדייר באופן אישי. הקוד יוצג פעם אחת בלבד ויירשם ביומן. הסירוב לוואטסאפ נשאר בתוקף."),s=this.heldUntil(t);if(await N({heading:i("קוד חיבור ידני"),body:s?`${e}

${i("הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.",{time:bt(s)})}`:e,confirmLabel:i("יצירת קוד")})){this.joinBusy=!0,this.joinError="";try{const r=await Ue(t.id);if(this.card?.id!==t.id)return;this.joinCode={card:t.id,code:r.code,minutes:r.minutes},this.refreshPairing(t),window.clearTimeout(this.joinTimer),this.joinTimer=window.setTimeout(()=>this.joinCode=null,r.minutes*6e4),re(r)&&!this.heldUntil(this.card??t)&&this.fire("card-changed")}catch(r){this.joinError=$(r)}finally{this.joinBusy=!1}}}joinRow(t){if(t.wa_consent!=="no"||!t.phone_masked||!te("system.configure"))return c;const e=oe(this.pairing),s=!e&&this.joinCode?.card===t.id?this.joinCode:null,n=i("הניסיונות נוצלו, צרו קוד חדש"),r=e?a`<span class="v wrap"><span class="tag warn" data-join-spent>${n}</span></span>`:s?a`<span class="v ph" data-join-code>${s.code}</span>`:a`<span class="v muted">${i("לדייר שסירב לוואטסאפ")}</span>`,d=s?a`<span class="muted" data-join-valid>${i("בתוקף {n} דקות",{n:s.minutes})}</span>`:a`<button type="button" class="pill mini" data-join-make ?disabled=${this.joinBusy} @click=${()=>void this.makeJoin(t)}><sw-icon name="lock" size="14"></sw-icon>${i("יצירה")}</button>`;return a`<div class="kv" data-join-row><span class="k">${i("קוד חיבור ידני")}</span>${r}${d}</div>
      ${this.joinError?a`<div class="err" role="alert">${this.joinError}</div>`:c}`}watchRow(t){const e=t.number_watch,s=le(e,this.canManage);if(!e||s==="none")return c;const n=s==="same"?a`<span class="v muted" data-number-watch="same">${i("אושר שזה אותו דייר")}</span>`:a`<span class="v muted" data-number-watch="open">${i("השגחה על בקשות פרטיות עד {d}",{d:X(e.until)})}</span>`,r=s==="mine"?a`<span class="muted" data-same-other>${i("מנהל אחר מאשר")}</span>`:s==="confirm"?a`<button type="button" class="pill mini" data-same-person ?disabled=${this.sameBusy} @click=${()=>void this.samePerson(t)}>${i("זה אותו דייר")}</button>`:a`<span></span>`;return a`<div class="kv" data-watch-row><span class="k">${i("המספר שונה")}</span>${n}${r}</div>
      ${this.sameError?a`<div class="err" role="alert">${this.sameError}</div>`:c}`}async samePerson(t){this.sameBusy=!0,this.sameError="";try{await je(t.id,t.revision),this.fire("card-changed")}catch(e){this.sameError=$(e)}finally{this.sameBusy=!1}}async resumeHold(t){if(await N({heading:i("חידוש צימוד"),body:i("הצימוד של המספר הזה מושהה אחרי ניסיונות חוזרים, אולי של מישהו אחר. אחרי החידוש אפשר לנסות שוב מיד. הפעולה נרשמת ביומן."),confirmLabel:i("חידוש")})){this.resumeBusy=!0,this.resumeError="";try{if(await Me(t.id),this.card?.id!==t.id)return;this.resumed=t.id,this.loadDevices(),this.fire("card-changed")}catch(s){this.resumeError=$(s)}finally{this.resumeBusy=!1}}}heldUntil(t){return this.resumed===t.id?null:de(t,this.canManage)}holdRow(t){const e=this.heldUntil(t);if(!e)return c;const s=i("מושהה עד {time}",{time:bt(e)});return a`<div class="kv" data-pairing-held><span class="k">${i("צימוד")}</span>
        <span class="v"><span class="tag warn" data-pairing-held-until title=${s}>${s}</span></span>
        <button type="button" class="pill mini" data-pairing-resume ?disabled=${this.resumeBusy} @click=${()=>void this.resumeHold(t)}>${i("חידוש צימוד")}</button></div>
      ${this.resumeError?a`<div class="err" role="alert">${this.resumeError}</div>`:c}`}willUpdate(t){if(t.has("card")||t.has("canManage")){const e=this.card?`${this.card.id}:${this.card.revision}:${this.card.app.devices}:${this.canManage?"m":""}`:"",s=t.get("card");t.has("card")&&(!s||!this.card||s.id!==this.card.id)&&(this.shown="",this.revealError="",this.sameError="",this.resumeError="",this.devPage=1,window.clearTimeout(this.hideTimer)),this.resumed="",e!==this.loadedFor&&(this.loadedFor=e,this.loadDevices())}}fire(t){this.dispatchEvent(new CustomEvent(t,{detail:{card:this.card},bubbles:!0,composed:!0}))}async loadDevices(){const t=this.card;if(this.devicesError="",this.pairing=$t,!t||t.app.devices<=0&&!(this.canManage&&t.phone_masked)){this.devices=null;return}try{const e=await J().view(t.id);this.card?.id===t.id&&this.take(e)}catch(e){this.card?.id===t.id&&(this.devices=[],this.devicesError=$(e))}}async refreshPairing(t){try{const e=await J().view(t.id);this.card?.id===t.id&&this.take(e)}catch{}}take(t){this.devices=ce(t.devices),this.pairing=t.pairing}async approve(t){const e=this.card;if(!(!e||!await N({heading:i("אישור מכשיר"),body:i('הטלפון "{label}" ממתין לאישור ההנהלה. אחרי האישור הוא יקבל את עדכוני הבניין. אם הדייר כבר הגיע למספר המכשירים המותר, המכשיר שלא נעשה בו שימוש הכי הרבה זמן ינותק. האישור יירשם ביומן.',{label:t.label}),confirmLabel:i("אישור")}))){this.busyDevice=t.id,this.devicesError="";try{const n=await J().approve(e.id,t.id);this.card?.id===e.id&&this.take(n),this.fire("card-changed")}catch(n){this.devicesError=$(n)}finally{this.busyDevice=""}}}async resume(){const t=this.card;if(!(!t||this.resuming||!await N({heading:i("ביטול השהיה"),body:i("חיבור טלפונים למספר הזה הושהה אחרי ניסיונות כושלים. ביטול ההשהיה מאפס את הניסיונות, והדייר יוכל לבקש קוד חדש מיד. הפעולה תירשם ביומן."),confirmLabel:i("ביטול השהיה")}))){this.resuming=!0,this.devicesError="";try{const s=await J().resume(t.id);this.card?.id===t.id&&this.take(s)}catch(s){this.devicesError=$(s)}finally{this.resuming=!1}}}async reveal(){const t=this.card;if(!(!t||this.revealing)){this.revealing=!0,this.revealError="";try{const e=await qe(t.id);if(this.card?.id!==t.id)return;this.shown=e.display,window.clearTimeout(this.hideTimer),this.hideTimer=window.setTimeout(()=>this.shown="",pe)}catch(e){this.revealError=$(e)}finally{this.revealing=!1}}}async revoke(t){if(await N({heading:i("ניתוק טלפון מצומד"),body:i('הטלפון "{label}" יפסיק לקבל את עדכוני הבניין מהבקשה הבאה שלו. כדי לחזור, הדייר יתחבר שוב עם מספר הטלפון וקוד חד־פעמי.',{label:t.label}),confirmLabel:i("ניתוק"),danger:!0})){this.busyDevice=t.id,this.devicesError="";try{await J().revoke(t.id),this.devices=(this.devices??[]).filter(s=>s.id!==t.id),this.fire("card-changed")}catch(s){this.devicesError=$(s)}finally{this.busyDevice=""}}}phoneRow(t){const e=this.shown||t.phone_shown||"",s=Dt(t,this.seesPhones);let n,r=c;return e?(n=a`<span class="v ph" data-phone-shown>${e}</span>`,r=this.shown?a`<span class="tag" data-reveal-logged>${i("החשיפה נרשמה ביומן")}</span>`:a`<span class="tag">${i("מוצג לפי ההגדרות")}</span>`):s.kind==="masked"?(n=a`<span class="v ph" data-phone-masked>${s.text}</span>`,r=a`<button type="button" class="pill mini" data-reveal ?disabled=${this.revealing} @click=${()=>this.reveal()}><sw-icon name="eye" size="14"></sw-icon>${i("הצגה")}</button>`):s.kind==="hidden"?n=a`<span class="v muted" data-phone-hidden>${i("מוסתר לפי הגדרות הוועד")}</span>`:n=a`<span class="v muted" data-phone-none>${i("אין מספר")}</span>`,a`<div class="kv"><span class="k">${i("נייד")}</span>${n}${r}</div>
      ${this.revealError?a`<div class="err" role="alert">${this.revealError}</div>`:c}`}appRows(t){const e=he(t.app),s=this.devices,r=yt(s,this.pairing,this.canManage).resume&&!this.heldUntil(t)?a`<div class="kv" data-pairing-paused><span class="k">${i("חיבור טלפונים")}</span>
          <span class="v">${this.pausedText()}</span>
          <button type="button" class="pill mini" data-resume ?disabled=${this.resuming} @click=${()=>void this.resume()}>${i("ביטול השהיה")}</button></div>`:c,d=this.devicesError?a`<div class="err" role="alert">${this.devicesError}</div>`:c;if(e.kind!=="paired"){const l=e.kind==="link_sent"?i("קישור נשלח {date} · אין טלפון מצומד",{date:X(e.at)||"—"}):i("הקישור לאפליקציה עוד לא נשלח");return a`<div class="kv" data-app-state=${e.kind}><span class="k">${i("אפליקציה")}</span><span class="v muted">${l}</span>${this.canManage?a`<tenants-invite-card .card=${t}></tenants-invite-card>`:a`<span></span>`}</div>
        ${s?.length?this.deviceList(s):c}${r}${d}`}return a`<div class="kv" data-app-state="paired"><span class="k">${i("אפליקציה")}</span>
        <span class="v">${i("{n} טלפונים מצומדים",{n:s?s.filter(l=>l.state==="active").length:e.devices})}</span><span></span></div>
      ${this.deviceList(s)}${r}${d}`}pausedText(){const t=this.pairing.paused_until,e=X(t),s=ue(t);return e?i("מושהה עד {date} {time}",{date:e,time:s}):i("מושהה")}deviceList(t){const e=ot(this.lists.paged,Cs,t?.length??0),s=rt(t?.length??0,e),n=Math.min(this.devPage,s),r=(t??[]).slice((n-1)*e,n*e),d=new Set(yt(t,this.pairing,this.canManage).approve);return a`<div class="devs scrollable" data-devices role="list" aria-label=${i("טלפונים מצומדים")}>
        ${t===null?a`<div class="dev"><span></span><small>${i("טוען…")}</small><span></span></div>`:c}
        ${t&&!t.length&&!this.devicesError?a`<div class="dev"><span></span><small>${i("אין טלפון מצומד פעיל.")}</small><span></span></div>`:c}
        ${r.map(l=>a`<div class="dev" role="listitem" data-device=${l.id}>
          <sw-icon name=${l.kind==="browser"?"globe":"phone"} size="15"></sw-icon>
          <span><b title=${l.label}>${l.label}</b><small>${this.deviceLine(l)}</small></span>
          ${this.canManage?a`<span class="acts">${d.has(l.id)?a`<button type="button" class="pill mini" data-approve=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>void this.approve(l)}>${i("אישור מכשיר")}</button>`:c}
              <button type="button" class="pill mini danger" data-revoke=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>this.revoke(l)}>${i("ניתוק")}</button></span>`:a`<span></span>`}
        </div>`)}
      </div>
      ${s>1?a`<div class="dpager"><sw-pager .page=${n} .pages=${s} @page-change=${l=>this.devPage=l.detail.page}></sw-pager></div>`:c}`}unitsRow(t){const e=t.extra_units??[];return e.length?a`<div class="kv" data-extra-units><span class="k">${i("יחידות נוספות")}</span>
      <span class="v units">${e.map(s=>a`<span class="tag acc" data-extra-unit=${s.unit_id}>${k(s)}
        ${this.canManage?a`<button type="button" data-remove-unit=${s.unit_id} aria-label=${i("הסרת {unit} מהכרטיס",{unit:k(s)})}
          @click=${()=>this.dispatchEvent(new CustomEvent("card-unit-remove",{detail:{card:t,unitId:s.unit_id,unit:k(s)},bubbles:!0,composed:!0}))}><sw-icon name="close" size="12"></sw-icon></button>`:c}</span>`)}</span>
      <span></span></div>`:c}deviceLine(t){const e=[];return t.state==="pending_approval"&&e.push(i("ממתין לאישור ההנהלה")),e.push(t.kind==="browser"?i("בדפדפן"):t.app_version?i("גרסה {v}",{v:t.app_version}):i("אפליקציה")),t.update_available&&e.push(i("יש עדכון")),t.last_seen_at&&e.push(i("פעיל {date}",{date:X(t.last_seen_at)})),e.push(i("צומד {date}",{date:X(t.paired_at)})),e.join(" · ")}render(){const t=this.card;if(!t)return c;const e=me(t,fe()),s=t.lives_from||t.lives_until;return a`<div class="rcard" data-tenants-card=${t.id}>
      <h3><span class="nm" title=${t.name}>${t.name}</span><span class="tag ${ve.has(t.role)?"warn":""}">${H()[t.role]}</span>
        ${e!=="current"?a`<span class="tag ${e==="former"?"bad":"acc"}" data-status=${e}>${lt()[e]}</span>`:c}
        ${this.contextUnitId&&this.contextUnitId!==t.unit_id?a`<span class="tag" data-extra-here>${i("יחידה נוספת")}</span>`:c}
        ${this.fileHref?a`<a class="pill mini icon" data-open-file href=${this.fileHref} aria-label=${i("תיק הדייר")} title=${i("תיק הדייר")}><sw-icon name="case" size="15"></sw-icon></a>`:c}
        ${this.canManage?a`<span class="acts">
          <button type="button" class="pill mini icon" data-edit aria-label=${i("עריכה")} title=${i("עריכה")} @click=${()=>this.fire("card-edit")}><sw-icon name="edit" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-move aria-label=${i("העברה")} title=${i("העברה")} @click=${()=>this.fire("card-move")}><sw-icon name="move" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-add-unit aria-label=${i("הוספת יחידה נוספת")} title=${i("הוספת יחידה נוספת")} @click=${()=>this.fire("card-unit-add")}><sw-icon name="link" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon danger" data-remove aria-label=${i("הסרה")} title=${i("הסרה")} @click=${()=>this.fire("card-remove")}><sw-icon name="trash" size="15"></sw-icon></button>
        </span>`:c}</h3>
      ${this.phoneRow(t)}
      ${this.watchRow(t)}
      ${t.wa_consent?a`<div class="kv"><span class="k">${i("וואטסאפ")}</span>
        <span class="v"><span class="tag ${t.wa_consent==="yes"?"ok":t.wa_consent==="no"?"bad":""}" data-consent=${t.wa_consent}>${ct()[t.wa_consent]}</span></span>
        <span class="muted">${t.wa_consent_via?Xe()[t.wa_consent_via]:""}</span></div>`:c}
      ${s?a`<div class="kv"><span class="k">${i("מגורים")}</span><span class="v muted">${t.lives_from?i("מ־{d}",{d:kt(t.lives_from)}):""}${t.lives_from&&t.lives_until?" · ":""}${t.lives_until?i("עד {d}",{d:kt(t.lives_until)}):""}</span><span></span></div>`:c}
      ${this.unitsRow(t)}
      ${this.joinRow(t)}
      ${this.holdRow(t)}
      ${this.appRows(t)}
      ${t.note?a`<div class="kv"><span class="k">${i("הערה")}</span><span class="v note" title=${t.note}>${t.note}</span><span></span></div>`:c}
    </div>`}};b.styles=[V,Z`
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
  `];E([z({attribute:!1})],b.prototype,"card",2);E([z({type:Boolean})],b.prototype,"seesPhones",2);E([z({type:Boolean})],b.prototype,"canManage",2);E([z()],b.prototype,"contextUnitId",2);E([z()],b.prototype,"fileHref",2);E([p()],b.prototype,"shown",2);E([p()],b.prototype,"revealError",2);E([p()],b.prototype,"revealing",2);E([p()],b.prototype,"devices",2);E([p()],b.prototype,"devicesError",2);E([p()],b.prototype,"devPage",2);E([p()],b.prototype,"busyDevice",2);E([p()],b.prototype,"pairing",2);E([p()],b.prototype,"resuming",2);E([p()],b.prototype,"joinCode",2);E([p()],b.prototype,"joinError",2);E([p()],b.prototype,"joinBusy",2);E([p()],b.prototype,"sameBusy",2);E([p()],b.prototype,"sameError",2);E([p()],b.prototype,"resumeBusy",2);E([p()],b.prototype,"resumeError",2);E([p()],b.prototype,"resumed",2);b=E([G("tenants-resident-card")],b);var Os=Object.defineProperty,Rs=Object.getOwnPropertyDescriptor,C=(t,e,s,n)=>{for(var r=n>1?void 0:n?Rs(e,s):e,d=t.length-1,l;d>=0;d--)(l=t[d])&&(r=(n?l(e,s,r):l(r))||r);return n&&r&&Os(e,s,r),r};const Ls=[{value:"he",label:"עברית"},{value:"en",label:"English"}];let I=class extends tt{constructor(){super(...arguments),this.open=!1,this.card=null,this.unitId="",this.unitName="",this.unitPhones=0,this.limit=0,this.form=xt(),this.errors={},this.refusal=null,this.failure="",this.busy=!1,this.turns="",this.turning=!1,this.turned=!1}willUpdate(t){t.has("open")&&this.open&&(this.form=xt(this.card),this.errors={},this.refusal=null,this.failure="",this.busy=!1,this.turns="",this.turning=!1,this.turned=!1,!this.card&&j()&&ft(()=>import("./card-customer-BsdECBhL.js"),__vite__mapDeps([0]),import.meta.url))}set(t){this.form={...this.form,...t};const e=Object.keys(t);if(e.some(s=>s in this.errors)){const s={...this.errors};for(const n of e)delete s[n];this.errors=s}this.refusal?.field&&e.includes(this.refusal.field)&&(this.refusal=null)}close(){this.dispatchEvent(new CustomEvent("close"))}async fromTurnover(t){if(this.turning=!1,this.turns="",!t||(this.turned=t==="saved",this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})),!this.turned))return;this.busy=!0;const e=await We(this.unitId,this.form.name);this.busy=!1,e&&this.close()}get usage(){const t=!this.card;return we(this.unitPhones,this.limit,ge(t,!!this.card?.phone_masked||!!this.card?.phone_shown,this.form))}async save(){const t=$e(this.form);if(this.errors=t,this.failure="",this.refusal=null,!Object.keys(t).length){if(this.limit>0&&this.usage.full){this.refusal={key:"phone_limit",field:"phone",limit:this.limit};return}this.busy=!0;try{let e;if(this.card){const s=ye(this.card,this.form);if(!s){this.close();return}e=(await Be(this.card.id,s)).card}else{const s=be(this.unitId,this.form,!0),n=this.renderRoot.querySelector("customer-of-card")?.said(),r=await Ke({name:this.form.name,phone:this.form.phone,place:this.unitName},d=>Ae(n?{...s,customer:{...n,...d}}:s));if(!r)return;e=r.card}this.dispatchEvent(new CustomEvent("saved",{detail:{card:e},bubbles:!0,composed:!0}))}catch(e){if(e instanceof U){const s=Ht(e.status,e.body.code,e.body.details);this.refusal=s,(s.key==="other"||s.key==="forbidden"||s.key==="gone")&&(this.failure=$(e))}else this.failure=$(e)}finally{this.busy=!1}}}errorText(t,e){return t?t==="required"?i("חובה למלא שם."):t==="too_long"?e==="note"?i("עד {n} תווים.",{n:_t}):i("עד {n} תווים.",{n:Et}):t==="format"?i("מספר הטלפון לא נראה תקין. כתבו את כל הספרות, אפשר עם קידומת +."):i("תאריך העזיבה לפני תאריך הכניסה."):""}refusalText(t){switch(t.key){case"phone_taken":return i("המספר הזה כבר רשום בכרטיס אחר באותו בניין.");case"phone_limit":return i("ביחידה כבר {n} מספרי טלפון - זו המגבלה של הבניין. הסירו מספר מכרטיס אחר או בקשו מההנהלה להעלות את המגבלה.",{n:t.limit??this.limit});case"card_moved":return i("הכרטיס השתנה בינתיים בידי מישהו אחר. סגרו ופתחו שוב כדי לערוך את הגרסה העדכנית.");case"unit_moved":return i("היחידה השתנתה בינתיים. סגרו ונסו שוב.");case"invalid":return i("יש ערך לא תקין בטופס.");default:return""}}field(t){const e=this.errors[t]?this.errorText(this.errors[t],t):this.refusal?.field===t?this.refusalText(this.refusal):"";return e?a`<span slot="message" class="err" role="alert" data-field-error=${t}>${e}</span>`:c}render(){if(!this.open)return c;const t=!this.card,e=this.form;if(this.turning)return Je({unitId:this.unitId,customerId:this.turns,start:{name:e.name,phone:e.phone,startsOn:e.lives_from,kind:e.role==="business"?"company":"person"},close:u=>void this.fromTurnover(u)});const s=this.usage,n=!t&&(!!this.card?.phone_masked||!!this.card?.phone_shown),r=Gt.map(u=>({id:u,label:H()[u]})),d=ke.map(u=>({value:u,label:ct()[u]})),l=this.refusal&&!this.refusal.field?this.refusalText(this.refusal):"",m=e.lives_from?i("הדייר רואה תשלומים מהחודש הזה."):i("ריק: תשלומים מחודש יצירת הכרטיס.");return a`<sw-dialog open wide heading=${t?i("כרטיס דייר חדש"):i("עריכת כרטיס דייר")} subheading=${this.unitName} ?locked=${this.busy} @close=${()=>this.close()}>
      <div class="form" data-tenants-editor>
        ${this.turned?Ye():c}
        <sw-field class="full" label=${i("שם")}>
          <input data-f="name" .value=${e.name} maxlength=${Et+20} autocomplete="off" @input=${u=>this.set({name:u.target.value})} />
          ${this.field("name")}
        </sw-field>
        <div class="named"><span class="cap" aria-hidden="true">${i("תפקיד")}</span>
          <sw-dropdown block label=${i("תפקיד")} .items=${r} .value=${e.role} data-f="role" @change=${u=>this.set({role:u.detail.id})}></sw-dropdown></div>
        <div class="named"><span class="cap" aria-hidden="true">${i("שפת ההודעות")}</span>
          <sw-segmented label=${i("שפת ההודעות")} .options=${Ls} .value=${e.lang}
            @change=${u=>this.set({lang:u.detail.value})}></sw-segmented></div>
        <sw-field class="full" label=${n?i("מספר טלפון חדש"):i("מספר טלפון")} hint=${n?i("השאירו ריק כדי לשמור את המספר הקיים ({m}).",{m:this.card?.phone_masked??""}):""}>
          <input data-f="phone" dir="ltr" inputmode="tel" autocomplete="off" .value=${e.phone} ?disabled=${e.clearPhone} @input=${u=>this.set({phone:u.target.value})} />
          ${this.field("phone")}
        </sw-field>
        <div class="full usage" data-phone-usage>
          <sw-icon name="phone" size="15"></sw-icon>
          <span>${i("מספרים ביחידה: {used} מתוך {limit}",{used:s.used,limit:this.limit})}</span>
          <span class="sp"></span>
          ${n?a`<button type="button" class="pill mini ${e.clearPhone?"":"danger"}" data-clear-phone aria-pressed=${e.clearPhone?"true":"false"}
            @click=${()=>this.set({clearPhone:!e.clearPhone,phone:""})}>${e.clearPhone?i("ביטול ההסרה"):i("הסרת המספר")}</button>`:c}
        </div>
        ${xe(t,e)?a`<div class="full note-box" role="status" data-phone-change>
          <sw-icon name="warning" size="16"></sw-icon><span>${i("שינוי המספר מנתק את כל הטלפונים שצומדו לכרטיס ומאפס את ההסכמה לוואטסאפ. הדייר יתחבר מחדש עם המספר החדש.")}${_e(t,e)?a` <span data-watch-note>${i("שינוי מספר פותח 7 ימי השגחה על בקשות פרטיות.")}</span>`:c}</span></div>`:c}
        <div class="full named"><span class="cap" aria-hidden="true">${i("הסכמה לוואטסאפ")}</span>
          <sw-segmented label=${i("הסכמה לוואטסאפ")} .options=${d} .value=${e.wa_consent} data-f="consent"
            @change=${u=>this.set({wa_consent:u.detail.value})}></sw-segmented></div>
        <sw-field label=${i("גר מתאריך")} data-date data-from-hint=${e.lives_from?"set":"empty"} hint=${m}>
          <input data-f="from" type="date" lang=${gt()} title=${m} .value=${e.lives_from} @input=${u=>this.set({lives_from:u.target.value})} />
        </sw-field>
        <sw-field label=${i("עד תאריך")} data-date hint=${i("אחרי התאריך הוא דייר לשעבר.")}>
          <input data-f="until" type="date" lang=${gt()} title=${i("אחרי התאריך הוא דייר לשעבר.")} .value=${e.lives_until} @input=${u=>this.set({lives_until:u.target.value})} />
          ${this.field("lives_until")}
        </sw-field>
        <sw-field class="full" label=${i("הערה פנימית")} hint=${i("רק ההנהלה רואה.")}>
          <textarea data-f="note" rows="2" maxlength=${_t+50} .value=${e.note} @input=${u=>this.set({note:u.target.value})}></textarea>
          ${this.field("note")}
        </sw-field>
        ${t&&j()?a`<customer-of-card class="full" .unitId=${this.unitId} place=${this.unitName} who=${e.name} phone=${e.phone} from=${e.lives_from} ?company=${e.role==="business"}
          @turns=${u=>this.turns=u.detail.customerId}></customer-of-card>`:c}
        ${l?a`<div class="full note-box bad" role="alert" data-refusal=${this.refusal?.key??""}>${l}</div>`:c}
        ${this.failure?a`<div class="full note-box bad" role="alert" data-failure>${this.failure}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.close()} ?disabled=${this.busy}>${this.turned?i("סגירה"):i("ביטול")}</button>
        ${this.turns?Qe(()=>this.turning=!0):a`<button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${()=>this.save()}><sw-icon name="check" size="16"></sw-icon>${t?i("יצירת הכרטיס"):i("שמירה")}</button>`}
      </div>
    </sw-dialog>`}};I.styles=[V,Z`
    :host { display: contents; }
    .full { grid-column: 1 / -1; }
    .usage { display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .note-box { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .note-box.saved { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .note-box.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .named { display: flex; flex-direction: column; gap: var(--sw-s-1); min-inline-size: 0; }
    .named .cap { font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-weight: var(--sw-fw-medium); }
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
      /* the titles stand beside their keys, so that the form is not taller */
      .named { flex-direction: row; align-items: center; gap: var(--sw-s-3); }
      .named .cap { flex: none; max-inline-size: 40%; }
      .named :is(sw-segmented, sw-dropdown) { flex: 1; min-inline-size: 0; }
      sw-field[data-date]::part(hint) { display: none; }
    }
  `];C([z({type:Boolean})],I.prototype,"open",2);C([z({attribute:!1})],I.prototype,"card",2);C([z()],I.prototype,"unitId",2);C([z()],I.prototype,"unitName",2);C([z({type:Number})],I.prototype,"unitPhones",2);C([z({type:Number})],I.prototype,"limit",2);C([p()],I.prototype,"form",2);C([p()],I.prototype,"errors",2);C([p()],I.prototype,"refusal",2);C([p()],I.prototype,"failure",2);C([p()],I.prototype,"busy",2);C([p()],I.prototype,"turns",2);C([p()],I.prototype,"turning",2);C([p()],I.prototype,"turned",2);I=C([G("tenants-resident-editor")],I);const Ns=t=>et(R`tenants/cards/${t}/file`),Us=t=>et(R`tenants/units/${t}/file`),Lt=(t,e,s,n)=>et((t==="card"?R`tenants/cards/${e}/file/${s}`:R`tenants/units/${e}/file/${s}`)+Ft({offset:n.offset,limit:n.limit,...n.who&&n.who!=="all"?{who:n.who}:{}})),js=(t,e)=>st(R`tenants/cards/${t}/file/reveal`,{value:e});async function Ms(t,e,s){const n=t==="card"?R`tenants/cards/${e}/file/export`:R`tenants/units/${e}/file/export`,r=await Bt(n+Ft({lang:s}));qt(r.blob,At(r.headers.get("Content-Disposition"),t==="card"?"resident-file.csv":"unit-file.csv"))}const qs=["all","resident","management","system"],Jt=50;function As(t){const e=t??[];if(e[0]!=="tenants"||e[1]!=="residents"||e[2]!=="file")return null;const s=e[3],n=e[4]??"";return(s==="card"||s==="unit")&&n?{scope:s,id:n}:null}const Y=(t,e)=>`#/tenants/residents/file/${t}/${encodeURIComponent(e)}`;function Bs(t,e,s){return!(t>0)||!(e>0)?1:Math.max(1,Math.min(Jt,Math.floor((t+Math.max(0,s))/(e+Math.max(0,s)))))}const ht=(t,e)=>Math.max(1,Math.ceil(Math.max(0,t)/Math.max(1,e)));function Fs(t,e,s){if(s<=0)return{from:0,to:0};const n=(Math.max(1,t)-1)*e+1;return{from:Math.min(n,s),to:Math.min(s,n+e-1)}}function Ds(t){const e=[];for(const[s,n]of Object.entries(t??{})){if(!n||typeof n!="object")continue;const r=n;"from"in r||"to"in r?e.push({field:s,from:r.from==null?"":String(r.from),to:r.to==null?"":String(r.to),bare:!1}):r.changed===!0&&e.push({field:s,from:"",to:"",bare:!0})}return e}function F(t,e){return t?/^\d{4}-\d{2}-\d{2}$/.test(t)?ee(t,{lang:e}):se(t,{lang:e}):""}function Hs(t){const e=Number(t??0)/100;return Number.isInteger(e)?String(e):e.toFixed(2)}const o=jt("msg/tenants-file",Mt("en","i18n/msg/tenants-file","en")),Gs=()=>({details:o("פרטים"),inquiries:o("פניות וקריאות"),access:o("גישה ודלתות"),payments:o("תשלומים"),messages:o("הודעות"),activity:o("יומן פעילות")}),Vs=()=>({all:o("הכול"),resident:o("הדייר"),management:o("הנהלה"),system:o("המערכת")}),Xs=()=>({"card.created":o("כרטיס הדייר נפתח"),"card.updated":o("עדכון פרטים"),"card.moved":o("העברה ליחידה אחרת"),"card.removed":o("הכרטיס הוסר"),"card.purged":o("הפרטים נמחקו"),"unit.created":o("היחידה נוצרה"),"unit.updated":o("עדכון היחידה"),"unit.removed":o("היחידה הוסרה"),"unit.merged":o("היחידה מוזגה"),"pair.started":o("בקשת קוד התחברות"),"pair.completed":o("טלפון צומד"),"pair.failed":o("ניסיון צימוד נכשל"),"pair.resumed":o("הצימוד שוחרר"),"device.revoked":o("צימוד הסתיים"),"device.signed_out":o("יציאה מהאפליקציה"),"device.approved":o("טלפון אושר"),"consent.changed":o("שינוי הסכמה לוואטסאפ"),"message.delivered":o("הודעה התקבלה"),"message.read":o("הודעה נקראה"),"message.whatsapp":o("הודעת וואטסאפ"),"inquiry.opened":o("פנייה חדשה"),"inquiry.replied":o("תשובה בפנייה"),"inquiry.closed":o("פנייה נסגרה"),"inquiry.to_ticket":o("נפתחה קריאת שירות"),"payment.reported":o("דיווח תשלום"),"payment.approved":o("תשלום אושר"),"payment.exempt":o("פטור מתשלום"),"payment.reset":o("תשלום הוחזר ללא שולם"),"charge.created":o("דרישת תשלום נפתחה"),"charge.closed":o("דרישת תשלום נסגרה"),"charge.deleted":o("דרישת תשלום נמחקה"),"link.sent":o("קישור לאפליקציה נשלח"),"link.replaced":o("קישור הבניין הוחלף"),"reveal.phone":o("הצגת מספר הטלפון"),"reveal.code":o("הצגת הקוד"),"file.exported":o("ייצוא התיק"),"privacy.requested":o("בקשת פרטיות"),"privacy.export":o("ייצוא המידע של הדייר"),"privacy.erase":o("מחיקת המידע של הדייר"),"privacy.ready":o("עותק המידע מוכן"),"privacy.declined":o("בקשת פרטיות נדחתה"),"search.phone":o("חיפוש לפי מספר טלפון"),"privacy.withdrawn":o("בקשה בוטלה"),"pair.held":o("הצימוד הושהה")}),Ws=()=>({new:o("חדשה"),open:o("פתוחה"),answered:o("נענתה"),closed:o("סגורה"),sent:o("נשלחה"),withdrawn:o("בוטלה"),read:o("נקראה"),delivered:o("התקבלה"),unpaid:o("לא שולם"),late:o("באיחור"),reported:o("דווח"),paid:o("שולם"),exempt:o("פטור")}),Ks=()=>({name:o("שם"),role:o("תפקיד"),phone:o("טלפון"),lang:o("שפה"),lives_from:o("מגורים מ־"),lives_until:o("מגורים עד"),note:o("הערה"),marketing_consent:o("הסכמה לפרסום"),wa_consent:o("הסכמה לוואטסאפ"),from_unit:o("מיחידה"),to_unit:o("ליחידה"),type:o("סוג"),kind:o("סוג"),label:o("מספר או שם"),entrance:o("כניסה")}),Js=()=>({cash:o("מזומן"),cheque:o("צ'ק"),transfer:o("העברה בנקאית"),app:o("אפליקציית תשלום"),other:o("אחר")}),Ys=()=>({committee:o("לוועד"),management:o("להנהלה")});function ut(t){switch(t){case"paid":case"answered":case"read":return"ok";case"reported":case"open":case"new":case"delivered":return"acc";case"late":case"withdrawn":return"bad";default:return""}}const Qs=t=>t?Xs()[t]??t:"",mt=t=>t?Ws()[t]??t:"",at=t=>Ks()[t]??t;var Zs=Object.defineProperty,ti=Object.getOwnPropertyDescriptor,T=(t,e,s,n)=>{for(var r=n>1?void 0:n?ti(e,s):e,d=t.length-1,l;d>=0;d--)(l=t[d])&&(r=(n?l(e,s,r):l(r))||r);return n&&r&&Zs(e,s,r),r};const nt=6,ei={details:"history",inquiries:"ticket",access:"door",payments:"list",messages:"mail",activity:"activity"};let y=class extends tt{constructor(){super(...arguments),this.scope="card",this.subjectId="",this.head=null,this.unitHead=null,this.headError="",this.gone=!1,this.tab="details",this.page=1,this.who="all",this.rows=null,this.rowsError="",this.fit=-1,this.detail=null,this.detailsView="card",this.side=null,this.sidePage=1,this.exporting=!1,this.exportError="",this.notice="",this.shownCode="",this.codeError="",this.revealing=!1,this.lists=new vt(this,()=>{this.page=1,this.loadPart()}),this.seq={head:0,part:0},this.ro=null,this.watched=null,this.frame=0,this.codeTimer=0,this.noticeTimer=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measureSoon())}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.watched=null,window.clearTimeout(this.codeTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.frame)}willUpdate(t){(t.has("scope")||t.has("subjectId"))&&(this.tab="details",this.page=1,this.who="all",this.rows=null,this.detail=null,this.side=null,this.sidePage=1,this.shownCode="",this.codeError="",this.exportError="",this.detailsView="card",this.loadHead())}updated(){const t=this.renderRoot.querySelector("[data-file-rows]");t!==this.watched&&(this.watched&&this.ro?.unobserve(this.watched),this.watched=t,t&&this.ro?.observe(t),this.measureSoon())}get parts(){return(this.scope==="card"?this.head?.parts:this.unitHead?.parts)??[]}get kind(){return(this.scope==="card"?this.head?.kind:this.unitHead?.kind)??void 0}async loadHead(){const t=++this.seq.head;this.headError="",this.gone=!1,this.head=null,this.unitHead=null;try{if(this.scope==="card"){const e=await Ns(this.subjectId);if(t!==this.seq.head)return;this.head=e,this.loadSide(e.card.unit_id),this.loadDetail(e.card.id)}else{const e=await Us(this.subjectId);if(t!==this.seq.head)return;this.unitHead=e,this.side=e.residents}this.parts.some(e=>e.id===this.tab)||(this.tab=this.parts[0]?.id??"details"),this.loadPart()}catch(e){if(t!==this.seq.head)return;e instanceof U&&(e.status===404||e.status===403)?this.gone=!0:this.headError=$(e)}}async loadSide(t){try{const e=await Xt(t);this.side=e.cards}catch{this.side=[]}}async loadDetail(t){try{this.detail=(await Vt(t)).card}catch{this.detail=null}}get per(){return this.lists.paged?this.fit:Jt}async loadPart(){if(!this.parts.length||!this.subjectId)return;const t=this.tab;if(t==="access")return void this.loadAccess();const e=this.per;if(e<1)return;const s=++this.seq.part;this.rowsError="";try{const n=await Lt(this.scope,this.subjectId,t,{offset:(this.page-1)*e,limit:e,who:t==="activity"?this.who:void 0});if(s!==this.seq.part)return;this.rows=n;const r=ht(n.total,e);this.page>r&&(this.page=r,this.loadPart())}catch(n){if(s!==this.seq.part)return;this.rows=null,this.rowsError=$(n)}}async loadAccess(){const t=++this.seq.part;this.rowsError="";try{const e=await Lt(this.scope,this.subjectId,"access",{offset:0,limit:1});t===this.seq.part&&(this.rows=e)}catch(e){t===this.seq.part&&(this.rowsError=$(e))}}measureSoon(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.measure())}measure(){const t=this.renderRoot.querySelector("[data-file-rows]");if(!t)return;const e=getComputedStyle(t),s=parseFloat(e.rowGap)||0,r=t.querySelector(".item")?.offsetHeight||this.rowToken(t),d=Bs(t.clientHeight,r,s);if(d!==this.fit){const l=this.fit>0?(this.page-1)*this.fit:0;this.fit=d,this.page=Math.floor(l/d)+1,this.loadPart()}}rowToken(t){const e=document.createElement("div");e.className="well item",e.style.visibility="hidden",t.appendChild(e);const s=e.offsetHeight;return e.remove(),s||52}pick(t){t===this.tab||!this.parts.some(e=>e.id===t)||(this.tab=t,this.page=1,this.rows=null,this.rowsError="",this.loadPart())}turn(t){this.page=t,this.loadPart()}setWho(t){t!==this.who&&(this.who=t,this.page=1,this.loadPart())}async exportNow(){if(!this.exporting){this.exporting=!0,this.exportError="";try{await Ms(this.scope,this.subjectId,ie(["en"])==="en"?"en":"he"),this.say(o("התיק יוצא לקובץ. הייצוא נרשם ביומן הפעילות.")),this.tab==="activity"&&this.loadPart()}catch(t){this.exportError=$(t)}finally{this.exporting=!1}}}async revealCode(){if(!(this.revealing||this.scope!=="card")){this.revealing=!0,this.codeError="";try{const t=await js(this.subjectId,"code");this.shownCode=t.shown,window.clearTimeout(this.codeTimer),this.codeTimer=window.setTimeout(()=>this.shownCode="",Math.max(1,t.hide_after_s)*1e3)}catch(t){this.codeError=$(t)}finally{this.revealing=!1}}}say(t){this.notice=t,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}headPanel(){const t=this.head,e=this.unitHead,s=t?t.card.unit_id:e?.unit.id??"",n=!!(t?.can.export||e?.can.export),r=a`<sw-segmented size="sm" label=${o("תיק")} data-file-scope .value=${this.scope}
      .options=${[{value:"card",label:A("resident",this.kind),disabled:this.scope==="unit"},{value:"unit",label:o("כל היחידה")}]}
      @change=${l=>{l.detail.value==="unit"&&s&&(window.location.hash=Y("unit",s).slice(1))}}></sw-segmented>`,d=a`<div class="acts">
      ${r}
      ${n?a`<button type="button" class="pill" data-file-export ?disabled=${this.exporting} @click=${()=>void this.exportNow()}>
        <sw-icon name="download" size="16"></sw-icon><span class="lb">${o("ייצוא לקובץ")}</span></button>`:c}
      <a class="pill" data-file-back href="#/tenants/residents"><sw-icon name="chevron" size="16"></sw-icon><span class="lb">${o("חזרה לדיירים")}</span></a>
    </div>`;if(t){const l=t.card;return a`<section class="panel fhead" data-file-head="card">
        <sw-avatar decorative name=${l.name} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name title=${l.name}>${l.name}</span><span class="tag">${H()[l.role]}</span>
            ${t.level!=="full"?a`<span class="tag warn" data-file-level=${t.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{unit} · {floor} · {building}",{unit:k(l),floor:l.floor_name,building:l.building_name})}</span>
            ${l.phone_masked?a`<span>${o("נייד")} <span class="ph" data-file-phone>${l.phone_masked}</span></span>`:c}
            <span>${o("אפליקציה")}: ${l.app.state==="paired"?o("מחוברת"):l.app.state==="link_sent"?o("קישור נשלח"):o("לא מחוברת")}</span>
            ${l.wa_consent?a`<span>${o("וואטסאפ")}: ${ct()[l.wa_consent]}</span>`:c}
          </div>
        </div>
        ${d}
      </section>`}return e?a`<section class="panel fhead" data-file-head="unit">
        <sw-avatar decorative name=${e.unit.label} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name>${o("תיק {unit}",{unit:k(e.unit)})}</span>
            ${e.level!=="full"?a`<span class="tag warn" data-file-level=${e.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{floor} · {building}",{floor:e.unit.floor_name,building:e.unit.building_name})}</span>
            <span data-file-residents>${o("{n} דיירים",{n:e.residents.length})}</span>
            ${e.former?a`<span>${o("{n} דיירים לשעבר",{n:e.former})}</span>`:c}
          </div>
          <div class="people-narrow">${e.residents.map(l=>a`<a class="pill mini" data-file-resident=${l.id} href=${Y("card",l.id)}>${l.name}</a>`)}</div>
        </div>
        ${d}
      </section>`:c}tabs(){const t=Gs(),e=this.parts.map(s=>({id:s.id,label:t[s.id],...s.id!=="access"&&s.id!=="details"?{pill:s.count}:{},attrs:{"data-part-tab":s.id}}));return a`<sw-tabs class="tabs-wide" variant="underline-compact" controlled data-file-tabs .items=${e} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>
      <sw-tabs class="tabs-narrow" variant="dropdown" block controlled data-file-tabs-narrow .items=${e} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>`}pager(){if(!this.lists.paged)return c;const t=this.rows?.part===this.tab?this.rows:null,e=Math.max(1,this.per),s=t?.total??0,n=ht(s,e),{from:r,to:d}=Fs(this.page,e,s);return a`<div class="pagerow" data-file-pager>
      <span class="muted span" data-file-span>${s?o("{from}–{to} מתוך {total}",{from:r,to:d,total:s}):""}</span>
      ${n>1?a`<sw-pager .page=${Math.min(this.page,n)} .pages=${n} @page-change=${l=>this.turn(l.detail.page)}></sw-pager>`:c}
    </div>`}list(t){const e=this.rows,s=this.rowsError?a`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:!e||e.part!==this.tab?c:e.rows.length?e.rows.map(n=>this.rowOf(n)):a`<sw-state-panel icon=${ei[this.tab]} state="empty" compact quiet heading=${t} data-file-empty></sw-state-panel>`;return a`<div class="rows" data-file-rows>${s}</div>${this.pager()}`}whose(t){return this.scope==="unit"&&t.card_name?a` <span class="by">· ${t.card_name}</span>`:c}rowOf(t){switch(this.tab){case"inquiries":{const e=t.ticket;return a`<div class="well item" data-file-row=${t.id}><sw-icon class="ic" name="inbox" size="18"></sw-icon>
          <div class="tx"><b>${t.subject}${this.whose(t)}</b><small>${Ys()[t.addressed_to??""]??""} · ${F(t.at)}</small></div>
          <span class="end">${e?a`<span class="tag acc" data-ticket=${e.number}>${o("קריאה {n}",{n:e.number})}${e.status?` · ${e.status}`:""}</span>`:c}
            <span class="tag ${ut(t.state)}">${mt(t.state)}</span></span></div>`}case"payments":return a`<div class="well item" data-file-row=${t.id}><sw-icon class="ic" name="case" size="18"></sw-icon>
          <div class="tx"><b>${t.title}${this.whose(t)}</b><small>${t.unit_label?a`<span data-row-unit>${k(t)}</span> · `:c}${t.period} · ${o("לתשלום עד {d}",{d:F(t.due_date)})}${t.means?` · ${Js()[t.means]??""}`:""}</small></div>
          <span class="end"><span class="num">${Hs(t.amount_minor)} ${t.currency==="ILS"?"₪":t.currency??""}</span>
            <span class="tag ${ut(t.state)}">${mt(t.state)}</span></span></div>`;case"messages":{const e=t.read_at?"read":t.delivered_at?"delivered":"";return a`<div class="well item" data-file-row=${t.id}><sw-icon class="ic" name="mail" size="18"></sw-icon>
          <div class="tx"><b>${t.title}${this.whose(t)}</b><small>${F(t.at)}${t.read_at?` · ${o("נקראה {d}",{d:F(t.read_at)})}`:t.delivered_at?` · ${o("התקבלה {d}",{d:F(t.delivered_at)})}`:""}</small></div>
          <span class="end">${t.urgent?a`<span class="tag bad">${o("דחופה")}</span>`:c}
            <span class="tag ${ut(e||t.state)}">${mt(e||t.state)}</span></span></div>`}default:return this.eventRow(t)}}eventRow(t){const e=t.actor_kind==="user"?t.actor_name||o("משתמש"):t.actor_kind==="resident"?A("resident",this.kind):o("המערכת"),s=Ds(t.detail),n=o("←"),r=s.map(m=>m.bare?at(m.field):`${at(m.field)}: ${m.from||"—"} ${n} ${m.to||"—"}`).join(" · "),d=s.map((m,u)=>a`${u?" · ":""}${m.bare?at(m.field):a`${at(m.field)}: <bdi>${m.from||"—"}</bdi> ${n} <bdi>${m.to||"—"}</bdi>`}`),l=t.about?`: ${t.about}`:"";return a`<div class="well item" data-file-row=${t.id} data-action=${t.action??""} data-actor=${t.actor_kind??""}>
      <sw-icon class="ic" name=${t.sensitive?"eye":t.actor_kind==="resident"?"user":t.actor_kind==="user"?"users":"system"} size="18"></sw-icon>
      <div class="tx"><b>${Qs(t.action)}${l}${this.whose(t)}</b><small title=${r}>${r?a`<span class="who-n">${e} · </span>${d}`:e}</small></div>
      <span class="end"><span class="tag ${t.actor_kind==="user"?"acc":""}" data-actor-tag>${e}</span><span class="when">${F(t.at)}</span></span></div>`}details(){const e=!!this.rows?.limited,s=this.scope==="card"?a`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("פרטים")}</h3>
          ${this.detail?a`<tenants-resident-card .card=${this.detail} ?seesPhones=${!!this.head?.can.reveal_phone}></tenants-resident-card>`:a`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>`:a`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("הדיירים ביחידה")}</h3>
          <div class="list">${(this.unitHead?.residents??[]).slice(0,nt).map(n=>this.residentLink(n))}</div></div>`;return a`<sw-segmented class="dview" block size="sm" label=${o("תצוגה")} .value=${this.detailsView}
        .options=${[{value:"card",label:o("פרטים")},{value:"history",label:o("היסטוריית שינויים")}]}
        @change=${n=>this.detailsView=n.detail.value}></sw-segmented>
      <div class="details">
        ${s}
        <div data-dv="history" ?data-on=${this.detailsView==="history"}><h3>${o("היסטוריית שינויים")}</h3>
          ${e?a`<sw-state-panel icon="lock" state="empty" compact quiet heading=${o("היסטוריית השינויים מוצגת להנהלה")} data-file-limited></sw-state-panel>`:this.list(o("אין שינויים רשומים"))}</div>
      </div>`}access(){const t=this.rows?.part==="access"?this.rows.access:null,e=this.scope==="card"&&!!this.head?.can.reveal,s=n=>{const r=n.state==="hidden"&&this.shownCode,d=n.state==="never"?o("ההגדרות לא מאפשרות להציג קודים"):n.state==="none"?o("אין קוד שמור"):o(r?"הקוד מוצג לכמה שניות. ההצגה נרשמה ביומן.":"הקוד מוסתר. הצגה נרשמת ביומן.");return a`<div class="well" data-hidden=${n.value} data-state=${n.state}><sw-icon class="ic" name="lock" size="18"></sw-icon>
        <div class="tx"><b>${o("קוד אישי")}</b><small>${d}</small></div>
        ${n.state==="hidden"?a`<span class="code" data-code-shown=${r?"yes":"no"}>${r||"••••"}</span>`:c}
        ${n.state==="hidden"&&e?a`<button type="button" class="pill mini" data-reveal-code ?disabled=${this.revealing||!!r} @click=${()=>void this.revealCode()}>
          <sw-icon name="eye" size="15"></sw-icon>${o("הצגה")}</button>`:c}</div>`};return a`<div class="access" data-file-access>
      ${this.rowsError?a`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:t?a`${this.scope==="card"?t.hidden.map(s):c}
          ${this.codeError?a`<div class="err" role="alert" data-code-error>${this.codeError}</div>`:c}
          <sw-state-panel icon="door" state="empty" heading=${o("הרשאות לדלתות יופיעו כאן")} hint=${o("בשלב הדלתות יוצגו כאן ההרשאות, הקודים והיסטוריית הכניסות.")} data-file-door-phase></sw-state-panel>`:a`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </div>`}body(){switch(this.tab){case"details":return this.details();case"access":return this.access();case"activity":return a`<div class="tools"><sw-segmented size="sm" label=${o("מי")} data-file-who .value=${this.who}
            .options=${qs.map(t=>({value:t,label:t==="resident"?A("resident",this.kind):Vs()[t]}))}
            @change=${t=>this.setWho(t.detail.value)}></sw-segmented>
          <span class="muted">${o("הפעולות של הדייר ושל ההנהלה")}</span></div>
          ${this.list(o("אין פעולות רשומות"))}`;case"inquiries":return a`${this.head?.tickets_on??this.unitHead?.tickets_on?c:a`<p class="muted" data-tickets-off>${o("מודול הקריאות כבוי: מוצגות הפניות בלבד.")}</p>`}
          ${this.list(o("אין פניות"))}`;case"payments":return this.list(o("אין דרישות תשלום"));case"messages":return this.list(o("אין הודעות"))}}residentLink(t){const e=this.scope==="card"&&t.id===this.subjectId;return a`<a class="well" data-file-resident=${t.id} href=${Y("card",t.id)} aria-current=${e?"true":"false"}>
      <sw-avatar decorative name=${t.name} size="28"></sw-avatar>
      <span class="tx"><b>${t.name}</b><small>${H()[t.role]}</small></span></a>`}sidePanel(){const t=this.side??[],e=ht(t.length,nt),s=Math.min(this.sidePage,e),n=this.head?k(this.head.card):k(this.unitHead?.unit);return a`<aside class="panel fside" data-file-side>
      <h3>${o("הדיירים: {unit}",{unit:n})}</h3>
      <div class="list">${this.side?t.slice((s-1)*nt,s*nt).map(r=>this.residentLink(r)):a`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>
      ${e>1?a`<sw-pager .page=${s} .pages=${e} @page-change=${r=>this.sidePage=r.detail.page}></sw-pager>`:c}
      <p class="foot-note">${o("התיק המלא מוצג לחברת הניהול ולמנהל המערכת. ועד הבית רואה רק מה שהותר לו בהגדרות. כל הצגת קוד וכל ייצוא נרשמים ביומן.")}</p>
    </aside>`}render(){return this.gone?a`<sw-state-panel icon="users" state="empty" heading=${o("התיק לא זמין")} hint=${o("הדייר או היחידה לא נמצאו, או שאין לכם הרשאה לראות את התיק.")} data-file-gone
        actionLabel=${o("חזרה לדיירים")} @action=${()=>window.location.hash="/tenants/residents"}></sw-state-panel>`:this.headError?a`<sw-state-panel state="error" heading=${o("התיק לא נטען")} hint=${this.headError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadHead()}></sw-state-panel>`:!this.head&&!this.unitHead?a`<sw-state-panel state="loading"></sw-state-panel>`:a`
      ${this.headPanel()}
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.exportError?a`<div class="err" role="alert" data-export-error>${this.exportError}</div>`:c}
      <div class="fcols">
        <section class="panel fmain" data-file-part=${this.tab}>${this.tabs()}${this.body()}</section>
        ${this.sidePanel()}
      </div>`}};y.styles=[V,Z`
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
  `];T([z()],y.prototype,"scope",2);T([z()],y.prototype,"subjectId",2);T([p()],y.prototype,"head",2);T([p()],y.prototype,"unitHead",2);T([p()],y.prototype,"headError",2);T([p()],y.prototype,"gone",2);T([p()],y.prototype,"tab",2);T([p()],y.prototype,"page",2);T([p()],y.prototype,"who",2);T([p()],y.prototype,"rows",2);T([p()],y.prototype,"rowsError",2);T([p()],y.prototype,"fit",2);T([p()],y.prototype,"detail",2);T([p()],y.prototype,"detailsView",2);T([p()],y.prototype,"side",2);T([p()],y.prototype,"sidePage",2);T([p()],y.prototype,"exporting",2);T([p()],y.prototype,"exportError",2);T([p()],y.prototype,"notice",2);T([p()],y.prototype,"shownCode",2);T([p()],y.prototype,"codeError",2);T([p()],y.prototype,"revealing",2);y=T([G("tenants-file")],y);function si(t,{floors:e}){const s=new Map,n=(d,l)=>{const m=s.get(d)??[];m.includes(l)||s.set(d,[...m,l])},r=new Map(e.map(d=>[d.id,d.units]));for(const d of t)for(const l of d.places)if(l.unit_id)n(l.unit_id,d.name);else if(l.floor_id)for(const m of r.get(l.floor_id)??[])n(m.id,d.name);return new Map([...s].map(([d,l])=>[d,l.length>1?is("{a} ועוד {n}",{a:l[0]??"",n:l.length-1}):l[0]??""]))}const ii=async t=>si((await ss()).items,t);var ai=Object.defineProperty,ni=Object.getOwnPropertyDescriptor,w=(t,e,s,n)=>{for(var r=n>1?void 0:n?ni(e,s):e,d=t.length-1,l;d>=0;d--)(l=t[d])&&(r=(n?l(e,s,r):l(r))||r);return n&&r&&ai(e,s,r),r};const ri=12,Nt=7,oi=6,Ut=4,li=300;let f=class extends tt{constructor(){super(...arguments),this.route=null,this.summary=null,this.loadError="",this.off=!1,this.buildingId="",this.structure=null,this.overview=null,this.customerNames=new Map,this.buildingError="",this.openFloor="",this.unitId="",this.treePage=1,this.treeFit=-1,this.floorPage=1,this.filters=pt,this.searchText="",this.listPage=1,this.list=null,this.listError="",this.unitCards=null,this.unitError="",this.peoplePage=1,this.cardId="",this.card=null,this.cardError="",this.step="building",this.editorOpen=!1,this.editorCard=null,this.moving=null,this.moveTo="",this.moveError="",this.addingUnit=null,this.addUnitTo="",this.addUnitError="",this.filtersOpen=!1,this.notice="",this.lists=new vt(this,()=>{this.treePage=1,this.floorPage=1,this.peoplePage=1,this.listPage=1,this.loadList()}),this.searchTimer=0,this.noticeTimer=0,this.treeRo=null,this.treeSeen=null,this.treeFrame=0,this.seq={building:0,list:0,unit:0,card:0}}connectedCallback(){super.connectedCallback(),this.loadSummary()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.searchTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.treeFrame),this.treeRo?.disconnect(),this.treeRo=null,this.treeSeen=null}updated(){const t=this.renderRoot.querySelector("[data-tenants-tree]");t!==this.treeSeen&&(this.treeRo?.disconnect(),this.treeSeen=t,t&&(this.treeRo??=new ResizeObserver(()=>this.measureTree()),this.treeRo.observe(t))),cancelAnimationFrame(this.treeFrame),t&&(this.treeFrame=requestAnimationFrame(()=>this.measureTree()))}measureTree(){const t=this.renderRoot.querySelector("[data-tenants-tree]"),e=t?.querySelector("sw-place-tree"),s=e?.shadowRoot?.querySelectorAll(".line");if(!this.lists.paged||!t||!e||!t.offsetParent||!s||s.length<2)return;const n=getComputedStyle(t),r=e.shadowRoot?.querySelector("nav"),d=e.getBoundingClientRect().top,l=s[0].getBoundingClientRect(),m=s[1].getBoundingClientRect(),u=m.top-l.top,v=t.querySelector(".tree-pager"),x=Ee({room:t.clientHeight-parseFloat(n.paddingTop)-parseFloat(n.paddingBottom),chrome:l.top-d+(r?parseFloat(getComputedStyle(r).paddingBottom):0),step:u,gap:m.top-l.bottom,pager:v?v.getBoundingClientRect().height+(parseFloat(n.rowGap)||0):u},Tt({...this.treeInput(),perPage:0,page:1}).rows.length-1);u>0&&x!==this.treeFit&&(this.treeFit=x,this.treePage=this.treePageNow())}async loadSummary(){this.loadError="",this.off=!1;try{const t=await Ze();this.summary=t;const e=j()?this.route?.params.get("building"):null,s=(t.buildings.find(n=>n.id===e)??t.buildings[0])?.id??"";s&&!t.buildings.some(n=>n.id===this.buildingId)&&await this.pickBuilding(s),await this.openAsked()}catch(t){t instanceof U&&t.status===404?this.off=!0:this.loadError=$(t)}}async openAsked(){const t=j()?this.route?.params:void 0,e=t?.get("unit");if(!t||!e||!this.summary)return;const s=t.get("building")??"";s!==this.buildingId&&this.summary.buildings.some(n=>n.id===s)&&await this.pickBuilding(s),K(this.structure,e)&&await this.pickUnit(e,{cardId:t.get("card")??""})}willUpdate(t){t.has("route")&&this.summary&&this.openAsked()}async pickBuilding(t){const e=++this.seq.building;this.buildingId=t,this.structure=null,this.overview=null,this.customerNames=new Map,this.buildingError="",this.unitId="",this.openFloor="",this.unitCards=null,this.card=null,this.cardId="",this.filters=pt,this.searchText="",this.list=null,this.treePage=this.floorPage=this.listPage=1;try{const[s,n]=await Promise.all([St(t),zt(t)]);if(e!==this.seq.building)return;this.structure=s,this.overview=n,this.nameUnits();const r=W(n.units),d=D(s),l=d.flatMap(m=>m.units).find(m=>(r.get(m.id)?.cards??0)>0);this.openFloor=l?.floor_id??d[0]?.id??"",l&&await this.pickUnit(l.id,{step:!1}),this.treePage=this.treePageNow()}catch(s){e===this.seq.building&&(this.buildingError=$(s))}}async refreshBuilding(){const t=this.buildingId;if(t)try{const[e,s]=await Promise.all([St(t),zt(t)]);if(t!==this.buildingId)return;this.structure=e,this.overview=s,this.nameUnits()}catch{}}async nameUnits(){const{structure:t}=this;if(!j()||!t)return;const e=await ii(t).catch(()=>new Map);t===this.structure&&(this.customerNames=e)}async loadList(){if(!this.buildingId||!it(this.filters)){this.list=null,this.listError="";return}const t=++this.seq.list,e=ot(this.lists.paged,Nt,100);try{const s=await Fe(this.buildingId,Te(this.filters,this.lists.paged?this.listPage:1,e));if(t!==this.seq.list)return;this.list=s,this.listError=""}catch(s){t===this.seq.list&&(this.listError=$(s))}}async pickUnit(t,e={}){const s=++this.seq.unit;j()&&ft(()=>import("./unit-strip-CXBnhVfj.js"),__vite__mapDeps([0]),import.meta.url),this.unitId=t,this.openFloor=Pe(this.structure,t)||this.openFloor,this.treePage=this.treePageNow(),this.unitCards=null,this.unitError="",this.peoplePage=1,this.card=null,this.cardId="",e.step!==!1&&(this.step="unit");try{const n=await Xt(t);if(s!==this.seq.unit)return;this.unitCards=n;const r=e.cardId&&n.cards.some(d=>d.id===e.cardId)?e.cardId:n.cards[0]?.id??"";if(r){const d=n.cards.findIndex(l=>l.id===r);this.peoplePage=this.lists.paged?Math.floor(d/Ut)+1:1,await this.pickCard(r)}}catch(n){s===this.seq.unit&&(this.unitError=$(n))}}async pickCard(t){const e=++this.seq.card;this.cardId=t,this.cardError="";try{const s=await Vt(t);e===this.seq.card&&(this.card=s.card)}catch(s){e===this.seq.card&&(this.card=null,this.cardError=$(s))}}say(t){this.notice=t,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}buildingKind(){return this.summary?.buildings.find(t=>t.id===this.buildingId)?.kind}treePageNow(){return ze(this.treeInput())}treeInput(){const t=this.summary?.buildings.find(e=>e.id===this.buildingId);return{buildingId:this.buildingId,buildingName:t?.name??"",structure:this.structure,reach:W(this.overview?.units),openFloor:this.openFloor,selectedUnit:this.unitId,perPage:this.lists.paged?this.treeFit<0?ri:this.treeFit:0,page:this.treePage,unitName:(e,s)=>s?i("{unit} · {n}",{unit:k(e),n:s}):k(e),floorName:e=>e.name}}onTree(t,e){if(t.startsWith("f:")){const s=t.slice(2);this.openFloor=e&&this.openFloor===s?"":s,this.floorPage=1;return}t.startsWith("u:")&&this.pickUnit(t.slice(2))}setFilters(t){this.filters={...this.filters,...t},this.listPage=1,this.loadList()}onSearch(t){this.searchText=t,window.clearTimeout(this.searchTimer),this.searchTimer=window.setTimeout(()=>this.setFilters({q:t.trim()}),li)}clearFilters(){window.clearTimeout(this.searchTimer),this.searchText="",this.filters=pt,this.list=null,this.listPage=1}openEditor(t){this.editorCard=t,this.editorOpen=!0}turned(t){this.refreshBuilding(),this.pickUnit(t,{step:!1})}async onSaved(t){const e=!this.editorCard;this.editorOpen=!1,this.say(e?i("הכרטיס של {name} נוצר.",{name:t.name}):i("השינויים בכרטיס של {name} נשמרו.",{name:t.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(t.unit_id,{step:!1,cardId:t.id}),this.loadList()])}async move(){const t=this.moving;if(!(!t||!this.moveTo)){this.moveError="";try{const e=await De(t.id,t.revision,this.moveTo);this.moving=null;const s=K(this.structure,e.card.unit_id);this.say(i("{name} הועבר אל {unit}.",{name:e.card.name,unit:k(s)})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.card.unit_id,{step:!1,cardId:e.card.id}),this.loadList()])}catch(e){const s=e instanceof U?Ht(e.status,e.body.code,e.body.details):null;this.moveError=s?.key==="phone_limit"?i("ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:s.limit??this.overview?.limits.phones_per_unit??0}):s?.key==="phone_taken"?i("המספר של הכרטיס כבר רשום בכרטיס אחר."):s?.key==="card_moved"?i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."):e instanceof U&&e.body.code==="tenants_card_has_units"?this.unitLinkText("has_units",e):$(e)}}}unitLinkText(t,e){return{phone_taken:i("המספר של הכרטיס כבר רשום בכרטיס אחר באותה יחידה."),phone_limit:i("ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:this.overview?.limits.phones_per_unit??0}),is_home:i("זו יחידת הבית של הכרטיס."),linked:i("היחידה הזו כבר רשומה בכרטיס."),other_building:i("יחידה נוספת חייבת להיות באותו בניין."),vacant:i("יחידה פנויה לא מקבלת דיירים."),full:i("בכרטיס כבר רשום המספר המרבי של יחידות נוספות."),card_moved:i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."),has_units:i("לכרטיס יש יחידות נוספות בבניין הזה. הסירו אותן לפני מעבר לבניין אחר.")}[t]??$(e)}async addUnit(){const t=this.addingUnit;if(!(!t||!this.addUnitTo)){this.addUnitError="";try{const e=await He(t.id,t.revision,this.addUnitTo);this.addingUnit=null;const s=K(this.structure,this.addUnitTo);this.say(i("לכרטיס של {name} נוספה יחידה: {unit}.",{unit:k(s),name:e.card.name})),await Promise.all([this.refreshBuilding(),this.pickCard(e.card.id),this.loadList()])}catch(e){this.addUnitError=this.unitLinkText(e instanceof U?Pt(String(e.body.code)):"other",e)}}}async removeUnit(t,e,s){if(await N({heading:i("הסרת יחידה נוספת"),body:i("להסיר את {unit} מהכרטיס של {name}? הכרטיס, יחידת הבית והחיובים שכבר נפתחו לא משתנים.",{unit:s,name:t.name}),confirmLabel:i("הסרה"),danger:!0}))try{await Ge(t.id,t.revision,e),this.say(i("מהכרטיס של {name} הוסרה יחידה: {unit}.",{unit:s,name:t.name}));const r=this.unitId===e?t.unit_id:this.unitId;await Promise.all([this.refreshBuilding(),this.pickUnit(r,{step:!1,cardId:t.id}),this.loadList()])}catch(r){this.say(this.unitLinkText(r instanceof U?Pt(String(r.body.code)):"other",r))}}async removeResident(t){if(await N({heading:i("הסרת כרטיס דייר"),body:i("הכרטיס של {name} יוסר מהיחידה ויופיע ברשימה כדייר לשעבר. הטלפונים שצומדו לכרטיס יתנתקו, ולא יישלחו אליו עוד הודעות.",{name:t.name}),confirmLabel:i("הסרה"),danger:!0}))try{await Ve(t.id,t.revision),this.say(i("הכרטיס של {name} הוסר.",{name:t.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(t.unit_id,{step:!1}),this.loadList()])}catch(s){this.cardError=$(s)}}kpis(){const t=Ie(this.overview?.counts),e=this.filters,s=(d,l,m,u,v,x)=>{const O=a`<span class="dot"></span><div><b class="num">${m}</b><span class="l">${u}</span></div>`;return x?a`<button type="button" class="kpi" data-kpi=${d} style="--c:${l}" aria-pressed=${v?"true":"false"} @click=${x}>${O}</button>`:a`<div class="kpi" data-kpi=${d} style="--c:${l}">${O}</div>`},n=d=>()=>this.setFilters({channel:e.channel===d?"":d,status:"current"}),r=!!this.overview?.can_manage;return a`<div class="kpis" role="group" aria-label=${i("מספרי הבניין")}>
      ${s("units","var(--sw-unknown)",t.units,i("יחידות"),null)}
      ${s("cards","var(--sw-unknown)",t.cards,i("דיירים כעת"),null)}
      ${s("app","var(--sw-accent)",`${t.appPct}%`,i("עם טלפון מצומד"),e.channel==="app",n("app"))}
      ${r?s("wa","var(--sw-success)",`${t.waPct}%`,i("וואטסאפ בלבד"),e.channel==="wa",n("wa")):c}
      ${s("none","var(--sw-text-3)",t.none,i("ללא ערוץ קשר"),e.channel==="none",n("none"))}
      ${r?s("former","var(--sw-text-3)",t.former,i("דיירים לשעבר"),e.status==="former",()=>this.setFilters({status:e.status==="former"?"current":"former",channel:""})):c}
    </div>`}tree(){const t=Tt(this.treeInput());return a`<section class="panel tree" data-tenants-tree>
      <sw-place-tree class="grow scrollable" heading=${i("קומות ויחידות")} foldLabel=${i("קיפול")} unfoldLabel=${i("פתיחה")} .rows=${t.rows}
        .selected=${this.unitId?`u:${this.unitId}`:`b:${this.buildingId}`}
        @place-select=${e=>this.onTree(e.detail,!1)} @place-toggle=${e=>this.onTree(e.detail,!0)}></sw-place-tree>
      ${t.pages>1?a`<div class="tree-pager"><sw-pager .page=${t.page} .pages=${t.pages} @page-change=${e=>this.treePage=e.detail.page}></sw-pager></div>`:c}
    </section>`}reachText(t,e){return t==="app"?i("טלפון מצומד"):t==="wa"?i("וואטסאפ"):t==="none"?i("ללא ערוץ"):this.customerNames.has(e)?i("אין דיירים"):i("ריקה")}buildingPicker(){const t=this.summary?.buildings??[];if(t.length<2)return c;const e=t.map(s=>({id:s.id,label:s.name,count:s.cards}));return a`<sw-dropdown dd-size="sm" label=${i("בניין")} icon="building" .items=${e} .value=${this.buildingId} data-building-picker
      @change=${s=>void this.pickBuilding(s.detail.id)}></sw-dropdown>`}middle(){const t=this.summary?.buildings.find(v=>v.id===this.buildingId),e=a`<h2><span class="t bn" title=${t?.name??""}>${t?.name??""}</span><span class="sp"></span>${this.buildingPicker()}</h2>`;if(it(this.filters))return a`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-results>${e}${this.results()}</section>`;const s=D(this.structure),n=W(this.overview?.units),r=s.find(v=>v.id===this.openFloor)??null,d=r?.units??[],l=ot(this.lists.paged,oi,d.length),m=rt(d.length,l),u=Math.min(this.floorPage,m);return a`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-building>
      ${e}
      <div class="mid">
        <tenants-residents-picture .structure=${this.structure} .reach=${n} name=${t?.name??""} selected=${this.unitId} floor=${this.openFloor}
          @unit-pick=${v=>void this.pickUnit(v.detail.id)}
          @floor-pick=${v=>{this.openFloor=v.detail.id,this.floorPage=1,this.treePage=this.treePageNow()}}></tenants-residents-picture>
        ${r?a`<div class="floor" data-floor-list=${r.id}>
          <h3>${i("{floor} · {n} יחידות",{floor:r.name,n:d.length})}</h3>
          <div class="list scrollable grow">
            ${d.slice((u-1)*l,u*l).map(v=>{const x=n.get(v.id),O=x?.reach??"empty",g=v.kind==="vacant"?i("פנויה"):x?.cards?A("residentsCount",this.buildingKind(),{n:x.cards}):A("noResidents",this.buildingKind()),M=this.customerNames.get(v.id);return a`<button type="button" class="well" data-unit-row=${v.id} aria-current=${v.id===this.unitId?"true":"false"} @click=${()=>void this.pickUnit(v.id)}>
                <span class="no" title=${v.label}>${v.label}</span>
                <div class="tx">${M?a`<b data-unit-customer title=${`${M} · ${g}`}>${M}</b>`:a`<b title=${k(v)}>${k(v)}</b>`}
                  <small>${M?k(v):x?.cards&&v.kind!=="vacant"&&ae(this.buildingKind())==="mixed"?a`<span data-unit-count>${x.cards}</span> ${A("residents",this.buildingKind())}`:g} · ${x?.phones?i("{n} מספרים",{n:x.phones}):i("בלי מספר")}${x?.former?` · ${i("{n} לשעבר",{n:x.former})}`:""}</small></div>
                <span class="tag ${O==="app"?"acc":O==="wa"?"ok":""}">${this.reachText(O,v.id)}</span></button>`})}
            ${d.length?c:a`<p class="muted">${i("בקומה הזו אין יחידות.")}</p>`}
          </div>
          ${m>1?a`<sw-pager .page=${u} .pages=${m} @page-change=${v=>this.floorPage=v.detail.page}></sw-pager>`:c}
        </div>`:c}
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${i("טלפון מצומד")}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${i("וואטסאפ בלבד")}</span>
        <span><i class="dash"></i>${i("ללא ערוץ קשר")}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${A("noResidents",this.buildingKind())}</span>
      </div>
    </section>`}results(){if(this.listError)return a`<sw-state-panel state="error" compact heading=${i("הרשימה לא נטענה")} hint=${this.listError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const t=this.list;if(!t)return a`<sw-state-panel state="loading" compact></sw-state-panel>`;const e=this.lists.paged?Nt:t.limit,s=this.lists.paged?rt(t.total,e):1,n=!!this.overview?.sees_phones;return t.rows.length?a`<p class="muted" data-results-count>${i("{n} כרטיסים מתאימים",{n:t.total})}${!this.lists.paged&&t.total>t.rows.length?` · ${i("מוצגים {m} הראשונים",{m:t.rows.length})}`:""}</p>
      <div class="rows scrollable" role="list" aria-label=${i("תוצאות")}>
        ${t.rows.map(r=>this.resultRow(r,n))}
      </div>
      ${s>1?a`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${s}
        @page-change=${r=>{this.listPage=r.detail.page,this.loadList()}}></sw-pager></div>`:c}`:a`<sw-state-panel icon="search" state="empty" compact heading=${i("אין כרטיסים שמתאימים")} hint=${i("נסו מילה אחרת, או נקו את הסינון.")}
        actionLabel=${i("ניקוי הסינון")} @action=${()=>this.clearFilters()} data-no-results></sw-state-panel>`}resultRow(t,e){const s=t.name||i("כרטיס שנמחק"),n=Dt(t,e),r=i("{unit} · {floor}",{unit:k(t),floor:t.floor_name}),d=a`<sw-avatar decorative name=${s} size="28"></sw-avatar>
      <div class="tx"><b title=${s}>${s}</b><small>${r} · ${H()[t.role]}</small></div>
      <span class="tags">
        ${n.kind==="masked"?a`<span class="ph num">${n.text}</span>`:c}
        ${t.removed?c:a`<span class="tag ${t.channel==="app"?"acc":t.channel==="wa"?"ok":""}">${It()[t.channel]}</span>`}
        ${t.status!=="current"?a`<span class="tag ${t.status==="former"?"bad":"warn"}">${lt()[t.status]}</span>`:c}
        ${t.extra_unit?a`<span class="tag" data-extra-row>${i("יחידה נוספת")}</span>`:c}
      </span>`;return t.removed?a`<div class="well" role="listitem" data-result=${t.id} data-removed>${d}</div>`:a`<div role="listitem"><button type="button" class="well" data-result=${t.id} ?data-extra-unit=${!!t.extra_unit} aria-current=${t.id===this.cardId&&(!t.extra_unit||t.unit_id===this.unitId)?"true":"false"}
          @click=${()=>void this.pickUnit(t.unit_id,{cardId:t.id})}>${d}</button></div>`}unitPanel(){const t=this.unitId?K(this.structure,this.unitId):null,e=this.summary?.buildings.find(g=>g.id===this.buildingId),s=this.overview,n=!!s?.can_manage;if(!t)return a`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit="">
        <sw-state-panel icon="building" state="empty" quiet heading=${i("בחרו יחידה")} hint=${i("בתמונת הבניין, ברשימת הקומה או בעץ.")}></sw-state-panel></section>`;const r=this.structure?.floors.find(g=>g.id===t.floor_id),d=W(s?.units).get(t.id),l=s?.limits.phones_per_unit??0,m=d?.phones??0,u=this.unitCards?.cards??[],v=ot(this.lists.paged,Ut,u.length),x=rt(u.length,v),O=Math.min(this.peoplePage,x);return a`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit=${t.id}>
      <h2><span class="t" title=${k(t)}>${k(t)}</span><small title=${`${r?.name??""} · ${e?.name??""}`}>${r?.name??""} · ${e?.name??""}</small><span class="sp"></span>
        <span class="tag ${l&&m>=l?"warn":""}" data-unit-phones title=${l&&m>=l?i("היחידה הגיעה למגבלת המספרים"):i("מספרי טלפון שונים ביחידה, מתוך המגבלה של הבניין")}>${i("{used}/{limit} מספרים",{used:m,limit:l})}</span>
        ${this.opensFiles()?a`<a class="pill mini" data-open-unit-file href=${Y("unit",t.id)} title=${i("תיק היחידה")}><sw-icon name="case" size="15"></sw-icon><span class="lb">${i("תיק היחידה")}</span></a>`:c}
        ${n?a`<button type="button" class="pill mini" data-add-to-unit @click=${()=>this.openEditor(null)}><sw-icon name="plus" size="15"></sw-icon><span class="lb">${i("דייר ליחידה")}</span></button>`:c}</h2>
      ${j()?a`<customer-unit-strip unitId=${t.id} .hrefOf=${ts} ?manages=${n} @customer-turned=${()=>this.turned(t.id)}></customer-unit-strip>`:c}
      ${this.unitError?a`<sw-state-panel state="error" compact heading=${i("היחידה לא נטענה")} hint=${this.unitError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickUnit(t.id,{step:!1})}></sw-state-panel>`:this.unitCards?u.length?a`<div class="unit-top">
            <div class="people scrollable" role="group" aria-label=${i("הדיירים ביחידה")}>
              ${u.slice((O-1)*v,O*v).map(g=>a`<button type="button" class="pill who" data-person=${g.id} aria-current=${g.id===this.cardId?"true":"false"} title=${g.name}
                ?data-extra-unit=${!!g.extra_unit} @click=${()=>void this.pickCard(g.id)}><sw-avatar decorative name=${g.name} size="24"></sw-avatar><span>${g.name}</span>${g.extra_unit?a`<sw-icon name="link" size="13" title=${i("יחידה נוספת")}></sw-icon>`:c}</button>`)}
            </div>
            ${x>1?a`<sw-pager .page=${O} .pages=${x} @page-change=${g=>this.peoplePage=g.detail.page}></sw-pager>`:c}
          </div>
          ${this.cardError?a`<sw-state-panel state="error" compact heading=${i("הכרטיס לא נטען")} hint=${this.cardError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickCard(this.cardId)}></sw-state-panel>`:this.card?a`<tenants-resident-card .card=${this.card} ?seesPhones=${!!s?.sees_phones} ?canManage=${n} fileHref=${this.opensFiles()?Y("card",this.card.id):""}
                contextUnitId=${t.id}
                @card-unit-add=${()=>{this.addingUnit=this.card,this.addUnitTo="",this.addUnitError=""}}
                @card-unit-remove=${g=>void this.removeUnit(g.detail.card,g.detail.unitId,g.detail.unit)}
                @card-edit=${()=>this.openEditor(this.card)} @card-move=${()=>{this.moving=this.card,this.moveTo="",this.moveError=""}}
                @card-remove=${()=>this.card&&void this.removeResident(this.card)} @card-changed=${()=>void Promise.all([this.refreshBuilding(),this.pickCard(this.cardId)])}></tenants-resident-card>`:a`<sw-state-panel state="loading" compact></sw-state-panel>`}`:a`<div class="well" data-empty-unit><div class="tx"><b>${t.kind==="vacant"?i("היחידה מסומנת כפנויה"):this.customerNames.has(t.id)?i("אין דיירים"):i("היחידה ריקה")}</b>
            <small>${n?i("אין כרטיסי דייר. הוסיפו דייר כדי שיקבל הודעות ויוכל להתחבר לאפליקציה."):i("אין כרטיסי דייר.")}</small></div></div>`:a`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </section>`}filtersDialog(){if(!this.filtersOpen)return c;const t=this.filters,e=[{id:"",label:i("כל התפקידים")},{id:"committee_any",label:i("כל חברי הוועד")},...Gt.map(l=>({id:l,label:H()[l]}))],s=[{id:"",label:i("כל הקומות")},...D(this.structure).map(l=>({id:l.id,label:l.name}))],n=i("הכול"),r=!!this.overview?.can_manage,d=r?["app","wa","none"]:["app","none"];return a`<sw-dialog open heading=${i("סינון הדיירים")} @close=${()=>this.filtersOpen=!1}>
      <div class="fgrid" data-filters>
        ${r?a`<sw-segmented block label=${i("מצב")} .options=${[{value:"current",label:lt().current},{value:"former",label:lt().former},{value:"all",label:n}]} .value=${t.status}
          data-filter="status" @change=${l=>this.setFilters({status:l.detail.value})}></sw-segmented>`:c}
        <sw-segmented block label=${i("ערוץ קשר")} .options=${[{value:"",label:n},...d.map(l=>({value:l,label:It()[l]}))]} .value=${t.channel}
          data-filter="channel" @change=${l=>this.setFilters({channel:l.detail.value})}></sw-segmented>
        ${r?a`<sw-segmented block label=${i("הסכמה לוואטסאפ")} .options=${[{value:"",label:n},...["yes","no","unknown"].map(l=>({value:l,label:ct()[l]}))]} .value=${t.consent}
          data-filter="consent" @change=${l=>this.setFilters({consent:l.detail.value})}></sw-segmented>`:c}
        <sw-dropdown block label=${i("תפקיד")} .items=${e} .value=${t.role} data-filter="role" @change=${l=>this.setFilters({role:l.detail.id})}></sw-dropdown>
        <sw-dropdown block label=${i("קומה")} .items=${s} .value=${t.floorId} data-filter="floor" @change=${l=>this.setFilters({floorId:l.detail.id,unitId:""})}></sw-dropdown>
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" ?disabled=${!it(t)} @click=${()=>this.clearFilters()}>${i("ניקוי")}</button>
        <button type="button" class="pill primary" @click=${()=>this.filtersOpen=!1}>${i("הצגת התוצאות")}</button>
      </div>
    </sw-dialog>`}unitDialog(){const t=this.addingUnit;if(!t)return c;const e=Se(this.structure,t).map(({floor:s,unit:n})=>({id:n.id,label:k(n),group:s.name}));return a`<sw-dialog open heading=${i("יחידה נוספת ל{name}",{name:t.name})} @close=${()=>this.addingUnit=null}>
      <div class="fgrid" data-unit-dialog>
        <sw-dropdown block label=${i("היחידה")} .items=${e} .value=${this.addUnitTo} placeholder=${i("בחרו יחידה")} @change=${s=>this.addUnitTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("אותו אדם, אותו כרטיס: הודעה תגיע אליו פעם אחת, וכל יחידה תקבל חיוב משלה. המגבלה של מספרים ליחידה נבדקת ביחידה שנבחרה.")}</p>
        ${this.addUnitError?a`<div class="err" role="alert" data-unit-error>${this.addUnitError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.addingUnit=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-unit-save ?disabled=${!this.addUnitTo} @click=${()=>void this.addUnit()}>${i("הוספה")}</button>
      </div>
    </sw-dialog>`}moveDialog(){const t=this.moving;if(!t)return c;const e=D(this.structure).flatMap(s=>s.units.filter(n=>n.id!==t.unit_id).map(n=>({id:n.id,label:k(n),group:s.name})));return a`<sw-dialog open heading=${i("העברת {name} ליחידה אחרת",{name:t.name})} @close=${()=>this.moving=null}>
      <div class="fgrid" data-move-dialog>
        <sw-dropdown block label=${i("היחידה החדשה")} .items=${e} .value=${this.moveTo} placeholder=${i("בחרו יחידה")} @change=${s=>this.moveTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("המספר, ההסכמה והטלפונים המצומדים עוברים עם הכרטיס. המגבלה של מספרים ליחידה נבדקת ביחידה החדשה.")}</p>
        <p class="muted" data-move-start>${i("אם תאריך המגורים מוקדם יותר, הוא יהיה יום ההעברה: הדייר לא יראה תשלומים של מי שגר ביחידה לפניו.")}</p>
        ${this.moveError?a`<div class="err" role="alert" data-move-error>${this.moveError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.moving=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-move-save ?disabled=${!this.moveTo} @click=${()=>void this.move()}>${i("העברה")}</button>
      </div>
    </sw-dialog>`}opensFiles(){const t=this.summary?.buildings.find(e=>e.id===this.buildingId);return!!(this.summary?.can.file||t?.committee)}render(){const t=As(this.route?.segments);if(t)return a`<tenants-file .scope=${t.scope} .subjectId=${t.id}></tenants-file>`;const e=j()?es(this.route?.segments):"";if(e)return ft(()=>import("./card-page-BLdBY9QJ.js"),__vite__mapDeps([0]),import.meta.url),a`<customer-card-page customerId=${e} back="#/tenants/residents"></customer-card-page>`;if(this.off)return a`<sw-state-panel icon="users" state="empty" heading=${i("ניהול הדיירים לא פעיל")} hint=${i("המודול כבוי במערכת הזו, או שאין לכם הרשאה לראות דיירים.")} data-tenants-off></sw-state-panel>`;if(this.loadError)return a`<sw-state-panel state="error" heading=${i("הדיירים לא נטענו")} hint=${this.loadError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadSummary()}></sw-state-panel>`;const s=this.summary;if(!s)return a`<sw-state-panel state="loading"></sw-state-panel>`;if(!s.buildings.length)return a`<sw-state-panel icon="building" state="empty" heading=${i("אין בניינים להצגה")} hint=${i("אין בניין באתר שמותר לכם לראות בו דיירים, או שעוד לא הוגדרו בניינים בעץ המבנה של האתר.")} data-no-buildings></sw-state-panel>`;const n=s.buildings.find(u=>u.id===this.buildingId),r=this.overview,d=Ce(this.filters)-(this.filters.q.trim()?1:0),l=r?.sees_phones?i("חיפוש לפי שם, יחידה או מספר טלפון"):i("חיפוש לפי שם או יחידה"),m=this.unitId?K(this.structure,this.unitId):null;return a`
      <div class="bar">
        <sw-field type="search" .value=${this.searchText} placeholder=${l} label=${i("חיפוש דיירים")} data-search
          @input=${u=>this.onSearch(u.target.value)} @search-clear=${()=>this.onSearch("")}></sw-field>
        <button type="button" class="pill" data-open-filters aria-haspopup="dialog" @click=${()=>this.filtersOpen=!0}>
          <sw-icon name="filter" size="16"></sw-icon><span class="filters-lb">${i("סינון")}</span>${d?a`<span class="tag acc num" data-filter-count>${d}</span>`:c}</button>
        ${it(this.filters)?a`<button type="button" class="pill" data-clear-filters @click=${()=>this.clearFilters()}><sw-icon name="close" size="15"></sw-icon>${i("ניקוי")}</button>`:c}
        <span class="sp"></span>
        ${r?.can_manage?a`<tenants-invite-key buildingId=${this.buildingId} unitId=${this.unitId} .structure=${this.structure}></tenants-invite-key>`:c}
        ${r?.can_manage?a`<button type="button" class="pill primary" data-new-card ?disabled=${!m} title=${m?"":i("בחרו יחידה קודם")} @click=${()=>this.openEditor(null)}>
          <sw-icon name="plus" size="16"></sw-icon><span class="lb">${i("כרטיס דייר חדש")}</span></button>`:c}
      </div>
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${i("תצוגה")} .options=${[{value:"building",label:i("הבניין")},{value:"unit",label:i("היחידה")}]} .value=${this.step}
        @change=${u=>this.step=u.detail.value}></sw-segmented>
      ${this.buildingError?a`<sw-state-panel state="error" heading=${i("הבניין לא נטען")} hint=${this.buildingError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickBuilding(this.buildingId)}></sw-state-panel>`:this.structure?a`<div class="cols">${this.tree()}${this.middle()}${this.unitPanel()}</div>`:a`<sw-state-panel state="loading"></sw-state-panel>`}
      <tenants-resident-editor .open=${this.editorOpen} .card=${this.editorCard} unitId=${this.editorCard?.unit_id??this.unitId}
        unitName=${m?i("{unit} · {building}",{unit:k(m),building:n?.name??""}):""}
        .unitPhones=${W(r?.units).get(this.editorCard?.unit_id??this.unitId)?.phones??0} .limit=${r?.limits.phones_per_unit??0}
        @close=${()=>this.editorOpen=!1} @saved=${u=>void this.onSaved(u.detail.card)} @customer-turned=${()=>this.turned(this.unitId)}></tenants-resident-editor>
      ${this.filtersDialog()}
      ${this.moveDialog()}
      ${this.unitDialog()}`}};f.styles=[V,Z`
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
  `];w([z({attribute:!1})],f.prototype,"route",2);w([p()],f.prototype,"summary",2);w([p()],f.prototype,"loadError",2);w([p()],f.prototype,"off",2);w([p()],f.prototype,"buildingId",2);w([p()],f.prototype,"structure",2);w([p()],f.prototype,"overview",2);w([p()],f.prototype,"customerNames",2);w([p()],f.prototype,"buildingError",2);w([p()],f.prototype,"openFloor",2);w([p()],f.prototype,"unitId",2);w([p()],f.prototype,"treePage",2);w([p()],f.prototype,"treeFit",2);w([p()],f.prototype,"floorPage",2);w([p()],f.prototype,"filters",2);w([p()],f.prototype,"searchText",2);w([p()],f.prototype,"listPage",2);w([p()],f.prototype,"list",2);w([p()],f.prototype,"listError",2);w([p()],f.prototype,"unitCards",2);w([p()],f.prototype,"unitError",2);w([p()],f.prototype,"peoplePage",2);w([p()],f.prototype,"cardId",2);w([p()],f.prototype,"card",2);w([p()],f.prototype,"cardError",2);w([p()],f.prototype,"step",2);w([p()],f.prototype,"editorOpen",2);w([p()],f.prototype,"editorCard",2);w([p()],f.prototype,"moving",2);w([p()],f.prototype,"moveTo",2);w([p()],f.prototype,"moveError",2);w([p()],f.prototype,"addingUnit",2);w([p()],f.prototype,"addUnitTo",2);w([p()],f.prototype,"addUnitError",2);w([p()],f.prototype,"filtersOpen",2);w([p()],f.prototype,"notice",2);f=w([G("tenants-residents")],f);export{f as TenantsResidents};
