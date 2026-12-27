const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ge}from"./sw-logo-art-PLtEZJxU.js";import{cL as je,bi as Fe,n as Z,o as h,E as I,z as b,c as N,bA as De,bC as He,A as c,b as n,av as it,a as ee,u as at,bm as te,ck as B,J as se,bB as Ge,q as G,W as nt,f0 as A,eT as $e,cl as We,G as rt,b4 as ot,bj as lt,qn as J}from"./index-BEtvh26t.js";import"./sw-place-tree-Cl2TGElx.js";import"./sw-pager-QBDaWZ3y.js";import"./residents-picture-BICuh17s.js";import{c as q}from"./confirm-dialog-DtBHvZo8.js";import{c as dt}from"./architect-request-B10Iur-S.js";import{f as D,N as be,i as ye,j as ct,c as ht,n as ke,d as j,p as pt,l as ut,R as mt,e as Ve,g as ft,h as xe,k as vt,m as oe,s as gt,o as wt,C as Xe,q as _e,r as Ee,u as $t,v as bt,w as yt,x as kt,y as xt,z as Ke,A as Te,B as Pe,D as Je,E as _t,F as ze,G as Et,H as ue,b as Tt,t as Ie,I as V,J as ae,K as Pt,L as zt,a as It,M as St,O as X,P as Se,Q as Ct,S as Rt,T as Ot}from"./residents-logic-C7d_-1Ay.js";import{r as W}from"./residents-styles-Ce5NDxtp.js";import{q as Bt}from"./qrcode-CWKHzRGU.js";import{f as Lt,a as Nt,B as qt}from"./bytes-QYSxC3WX.js";import{u as E}from"./unit-name-zoAqVReZ.js";import{L as we,p as le}from"./long-lists-BJYsO1XU.js";import{m as At,a as Mt,r as Ut,d as K,b as jt,e as Ft,p as Dt,f as Ye,g as Ce,c as Ht,h as Gt,i as Wt,j as Vt,k as Xt}from"./residents-api-DJNYwBsD.js";import{t as i,R as H,S as de,J as he,K as Kt,L as Jt,s as Yt,M as Re}from"./doors-DGZBF_-U.js";import"./new-number-Bvh3NtZW.js";import{t as Qt,d as Zt,a as es}from"./turnover-DVKW2GlI.js";import{t as Qe,c as ts,b as Oe}from"./tenants-umKfRih7.js";import{u as Ze,p as ss}from"./people-count-DHXtPZwn.js";import{f as is}from"./committee-role-note-C6GeQmrX.js";import{r as as,g as ns}from"./routes-Dg1vkbzO.js";import{a as rs}from"./customers-D3qJYiQR.js";import{t as os}from"./customer-card-Cb6xuvVp.js";import"./elec-format-Cch3QHol.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./tenants-screens-40-f6gv8.js";function ls(e){const t={building_id:e.buildingId,again:e.again};return e.scope==="floor"&&e.floorId&&(t.floor_ids=[e.floorId]),e.scope==="unit"&&e.unitId&&(t.unit_ids=[e.unitId]),t}function ds(e){return{card_id:e,again:!0}}const Be=["no_phone","no_consent","marketing_consent","sent_recently","sent_enough"];function Le(e){const t=[...e.cannot].sort((a,r)=>Be.indexOf(a.reason)-Be.indexOf(r.reason)),s=t.reduce((a,r)=>a+r.n,0);return{gets:e.gets.length,again:e.again.length,cannot:s,paired:e.paired,recipients:e.recipients,canSend:e.recipients>0&&e.blockers.length===0,confirm:e.recipients>1,reasons:t}}function cs(e,t,s){const a=Math.max(1,Math.ceil(e.length/Math.max(1,s))),r=Math.min(Math.max(1,t),a);return{items:e.slice((r-1)*s,r*s),page:r,pages:a}}function hs(e,t="he"){return Lt(e,{units:t==="he"?Nt:qt,minKb:1})}function ps(e){return(e.match(/.{1,8}/g)??[]).join(" ")}function et(e){const t=Bt(0,"M");t.addData(e),t.make();const s=t.getModuleCount(),a=4;let r="";for(let d=0;d<s;d++)for(let l=0;l<s;l++)t.isDark(d,l)&&(r+=`M${l+a} ${d+a}h1v1h-1z`);return{d:r,size:s+a*2}}function us(e){return!e||!e.code?{kind:"none",code:"",lastMade:null}:{kind:e.stale?"stale":"current",code:e.code,lastMade:e.last_made_at}}function ms(e,t){return{...e,last_made_at:t}}function fs(e){return/^[A-Z]{3}-[A-Z]{3}$/.test(e)?`lobby-poster-${e}.pdf`:"lobby-poster.pdf"}function vs(e){const t=!!e.privacy_notice_url;return["he","en"].map(s=>({...e[s],steps:[...e[s].steps],privacy:t?e[s].privacy:"",lang:s,dir:s==="he"?"rtl":"ltr"}))}const L={ink:"#102040",accent:"#2563eb",muted:"#546078",rule:"#d0d6e1"},gs=`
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
`;let M=null;function T(e,t,s={},a){const r=e.createElement(t);for(const[d,l]of Object.entries(s))r.setAttribute(d,l);return a!==void 0&&(r.textContent=a),r}function ws(e,t=document){const s="http://www.w3.org/2000/svg",a=T(t,"section",{class:"tl-poster",dir:"rtl",lang:"he","data-lobby-poster":"","data-invite-sheet":""}),[r,d]=vs(e);a.append(T(t,"div",{class:"tlp-bar","aria-hidden":"true"}),T(t,"h1",{},e.building.name),T(t,"h2",{},r.title),T(t,"p",{class:"tlp-en-title",lang:"en",dir:"ltr"},d.title),T(t,"p",{class:"tlp-lead"},r.lead),T(t,"p",{class:"tlp-lead",lang:"en",dir:"ltr"},d.lead));const l=et(e.url),m=T(t,"div",{class:"tlp-qr","data-poster-qr":""}),u=t.createElementNS(s,"svg");u.setAttribute("viewBox",`0 0 ${l.size} ${l.size}`),u.setAttribute("shape-rendering","crispEdges"),u.setAttribute("role","img"),u.setAttribute("aria-label",`QR · ${e.site}`);const f=t.createElementNS(s,"rect");f.setAttribute("width",String(l.size)),f.setAttribute("height",String(l.size)),f.setAttribute("fill","white");const _=t.createElementNS(s,"path");_.setAttribute("d",l.d),_.setAttribute("fill","black"),u.append(f,_),m.append(u),a.append(m,T(t,"p",{class:"tl-site","data-invite-sheet-site":""},e.site),T(t,"hr"));for(const v of[r,d]){const O=T(t,"section",{lang:v.lang,dir:v.dir,"data-poster-block":v.lang}),ie=T(t,"ol");for(const pe of v.steps)ie.append(T(t,"li",{},pe));O.append(T(t,"h3",{},v.how),ie),a.append(O)}a.append(T(t,"hr"));for(const v of[r,d])a.append(T(t,"p",{class:"tlp-note",lang:v.lang,dir:v.dir},v.note));if(r.privacy){const v=T(t,"p",{class:"tlp-notice","data-invite-sheet-notice":""});v.append(T(t,"span",{},r.privacy.replace(/:$/,""))," · ",T(t,"span",{lang:"en",dir:"ltr"},d.privacy.replace(/:$/,"")),T(t,"span",{class:"tl-site"},e.privacy_notice_url)),a.append(v)}const $=T(t,"div",{class:"tlp-foot","data-poster-foot":""});return $.append(T(t,"span",{lang:"he",dir:"rtl"},r.foot),T(t,"span",{lang:"en",dir:"ltr"},d.foot)),a.append($),a}function $s(e,t=document){let s=!1;try{M||(M=new CSSStyleSheet,M.replaceSync(gs)),t.adoptedStyleSheets.includes(M)||(t.adoptedStyleSheets=[...t.adoptedStyleSheets,M],s=!0)}catch{}t.querySelectorAll(".tl-poster").forEach(m=>m.remove());const a=ws(e,t);t.body.append(a);const r=t.documentElement,d=t.defaultView??window,l=()=>{r.classList.remove("tl-printing"),a.remove(),s&&M&&(t.adoptedStyleSheets=t.adoptedStyleSheets.filter(m=>m!==M)),d.removeEventListener("afterprint",l)};d.addEventListener("afterprint",l),r.classList.add("tl-printing"),requestAnimationFrame(()=>d.print())}const p=je("msg/tenants-link",Fe("en","i18n/msg/tenants-link","en"));var bs=Object.defineProperty,ys=Object.getOwnPropertyDescriptor,z=(e,t,s,a)=>{for(var r=a>1?void 0:a?ys(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&bs(t,s,r),r};const Ne=e=>te(B`tenants/buildings/${e}/link`),ks=e=>se(B`tenants/buildings/${e}/link/replace`),xs=e=>se("tenants/link/send/preview",e),_s=e=>se("tenants/link/send",e),Es=e=>te(B`tenants/buildings/${e}/link/poster`),Ts=e=>Ge(B`tenants/buildings/${e}/link/poster.pdf`),Ps=(e,t)=>se(B`tenants/buildings/${e}/link/posters-replaced`,{code:t}),zs=()=>({no_phone:p("אין מספר טלפון בכרטיס"),no_consent:p("אין הסכמה לקבל הודעות בוואטסאפ"),marketing_consent:p("באתר מסחרי או מעורב צריך הסכמה להודעות שיווק, ואין כזו"),sent_recently:p("הקישור כבר נשלח אליו היום כמספר ההזמנות שנקבע בהגדרות"),sent_enough:p("הקישור נשלח אליו כבר שלוש פעמים. אפשר לשלוח שוב רק מהכרטיס שלו")}),ce=()=>({gate_off:p("הכניסה של הדיירים כבויה בהגדרות. הקישור לא יפתח דבר עד שתופעל."),no_address:p("לאתר אין עדיין כתובת ציבורית (https). אפשר להגדיר אותה בהגדרות הדפים הציבוריים."),no_channel:p("אין מספר וואטסאפ שמשרת את הודעות הדיירים."),no_page:p("דף ההורדה של הדיירים עוד לא מותקן בגרסה הזו, ולכן הקישור עוד לא נשלח.")}),Is=()=>({no_folder:p("תיקיית ההורדות לא נמצאה."),absent:p("עוד לא הועלתה חבילת אפליקציה לדיירים."),too_large:p("קובץ החבילה גדול מהמותר."),sidecar_invalid:p("קובץ הפרטים שליד החבילה חסר או פגום."),wrong_app_id:p("החבילה אינה אפליקציית הדיירים."),hash_mismatch:p("החבילה אינה תואמת את קובץ הפרטים שלה."),manifest_mismatch:p("פרטי הגרסה בחבילה אינם תואמים את קובץ הפרטים."),unsigned:p("החבילה אינה חתומה."),debug_signed:p("החבילה חתומה במפתח פיתוח, לא במפתח השחרור."),cert_mismatch:p("החבילה חתומה במפתח אחר ממפתח השחרור."),not_release:p("החבילה אינה גרסת שחרור."),no_pin:p("מפתח השחרור של אפליקציית הדיירים עוד לא נרשם בגרסה הזו, ולכן לא מוצעת חבילה."),signer_mismatch:p("חתימות החבילה אינן של מפתח אחד: יותר מחותם אחד, החלפת מפתח, או שחסרה חתימה מסוג v2."),min_sdk:p("החבילה מתאימה גם לגרסאות אנדרואיד ישנות מ־7, ולכן אינה מוצעת."),unreadable:p("אי אפשר לקרוא את קובץ החבילה.")}),tt=Z`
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
`,Ss=5,Cs=3,Rs=()=>typeof matchMedia=="function"&&matchMedia("(max-width: 45em)").matches?Cs:Ss;class U extends ee{constructor(){super(...arguments),this.preview=null,this.previewError="",this.busy=!1,this.done="",this.pages={}}async loadPreview(){this.previewError="",this.done="",this.busy=!0;try{this.preview=await xs(this.audience()),this.pages={}}catch(t){this.preview=null,this.previewError=b(t)}finally{this.busy=!1}}async send(){const t=this.preview;if(!t)return;const s=Le(t);if(s.canSend&&!(s.confirm&&!await q({heading:p("שליחת הקישור לאפליקציה"),body:p("הקישור יישלח בוואטסאפ אל {n} אנשים. ההודעות יוצאות לאט, לפי חלק הדיירים במספר המשותף (כ־{m} דקות).",{n:s.recipients,m:t.whatsapp.minutes??"—"}),confirmLabel:p("שליחה")}))){this.busy=!0,this.previewError="";try{const a=await _s({...this.audience(),plan:t.plan});this.done=p("הקישור יצא אל {n} אנשים. הכרטיסים יתעדכנו כשההודעות יישלחו.",{n:a.queued}),this.preview=null,this.dispatchEvent(new CustomEvent("card-changed",{bubbles:!0,composed:!0}))}catch(a){a instanceof N&&a.code==="plan_changed"?(this.previewError=p("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב."),await this.loadPreview(),this.previewError=p("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.")):this.previewError=b(a)}finally{this.busy=!1}}}names(t,s){const a=cs(s,this.pages[t]??1,Rs());return n`<ul>${a.items.map(r=>n`<li title=${`${r.name} · ${E(r)}`}>${r.name} · ${E(r)}</li>`)}</ul>
      ${a.pages>1?n`<div class="pg"><sw-pager .page=${a.page} .pages=${a.pages}
          @page-change=${r=>this.pages={...this.pages,[t]:r.detail.page}}></sw-pager></div>`:c}`}previewView(){const t=this.preview;if(!t)return c;const s=Le(t);return n`
      <div class="groups" data-invite-preview>
        <div class="grp" data-group="gets"><h4>${p("יקבלו את הקישור")}<span class="num">${s.gets}</span></h4>${this.names("gets",t.gets)}</div>
        <div class="grp" data-group="again"><h4>${p("קיבלו ולא התקינו")}<span class="num">${s.again}</span></h4>
          <span class="why" data-again-sends=${t.again_sends?"yes":"no"}>${t.again_sends?p("יקבלו אותו שוב"):p("לא יקבלו אותו שוב: השליחה החוזרת כבויה בהגדרות")}</span>${this.names("again",t.again)}</div>
        <div class="grp" data-group="cannot"><h4>${p("לא יכולים לקבל")}<span class="num">${s.cannot}</span></h4>
          ${s.reasons.map(a=>n`<span class="why" data-reason=${a.reason}>${zs()[a.reason]??a.reason} (${a.n})</span>`)}
          ${this.names("cannot",s.reasons.flatMap(a=>a.people))}</div>
      </div>
      ${s.paired?n`<p class="rel" data-paired>${p("{n} כבר מחוברים לאפליקציה ולא יקבלו את הקישור.",{n:s.paired})}</p>`:c}
      ${t.blockers.map(a=>n`<p class="warn" role="alert" data-blocker=${a}>${ce()[a]??a}</p>`)}
      <div class="row"><span class="sp"></span>
        <button type="button" class="pill primary" data-invite-send ?disabled=${!s.canSend||this.busy} @click=${()=>void this.send()}>
          <sw-icon name="share" size="16"></sw-icon>${s.recipients?p("שליחה אל {n}",{n:s.recipients}):p("אין למי לשלוח")}</button></div>`}}z([h()],U.prototype,"preview",2);z([h()],U.prototype,"previewError",2);z([h()],U.prototype,"busy",2);z([h()],U.prototype,"done",2);z([h()],U.prototype,"pages",2);let C=class extends U{constructor(){super(...arguments),this.buildingId="",this.structure=null,this.unitId="",this.open=!1,this.view=null,this.error="",this.copied=!1,this.scope="building",this.floorId="",this.pickedUnit="",this.tab="link",this.posterBusy=!1,this.posterError=""}audience(){return ls({scope:this.scope,buildingId:this.buildingId,floorId:this.floorId,unitId:this.pickedUnit,again:!0})}async show(){this.open=!0,this.view=null,this.error="",this.preview=null,this.done="",this.posterError="";const e=D(this.structure);this.pickedUnit=this.unitId||"",this.floorId=e.find(t=>t.units.some(s=>s.id===this.unitId))?.id??e[0]?.id??"",this.scope="building",this.tab="link";try{this.view=await Ne(this.buildingId)}catch(t){this.error=b(t)}}async copy(){this.view?.url&&(this.copied=await dt(this.view.url),this.copied&&setTimeout(()=>this.copied=!1,2500))}async replace(){if(await q({heading:p("החלפת הקישור של הבניין"),body:p("הקישור הנוכחי יפסיק לעבוד מיד: גם הודעות שכבר נשלחו וגם כרזות ודפים מודפסים עם הקוד הישן. הודעות שעוד ממתינות לשליחה מבוטלות. טלפונים שכבר מחוברים ימשיכו לעבוד. אחרי ההחלפה צריך לשלוח מחדש ולהדפיס כרזה חדשה."),confirmLabel:p("החלפה"),danger:!0})){this.busy=!0;try{this.view=await ks(this.buildingId),this.done=p("הקישור הוחלף. הקישור הישן כבר לא פותח דבר. יש להדפיס כרזה חדשה לכל כניסה.")}catch(t){this.error=b(t)}finally{this.busy=!1}}}posterMade(e){this.view&&(this.view={...this.view,poster:ms(this.view.poster,e)})}async markPostersReplaced(){const e=this.view?.poster.code??"";if(!e||!await q({heading:p("סימון שהכרזות הוחלפו"),body:p("סמנו רק אחרי שכרזה עם הקוד {code} תלויה בכל כניסה של הבניין. האזהרה תיעלם לכל המנהלים, והסימון יירשם ביומן.",{code:e}),confirmLabel:p("סימון")}))return;this.posterBusy=!0,this.posterError="";let s=!1;try{const a=await Ps(this.buildingId,e);this.view&&(this.view={...this.view,poster:a}),s=!0}catch(a){if(this.posterError=b(a),a instanceof N&&a.status===409)try{this.view=await Ne(this.buildingId)}catch{}}finally{this.posterBusy=!1}s&&(await this.updateComplete,this.renderRoot.querySelector("[data-poster-print]")?.focus())}async printLobbyPoster(){this.posterBusy=!0,this.posterError="";try{const e=await Es(this.buildingId);$s(e),this.posterMade(e.made_at)}catch(e){this.posterError=b(e)}finally{this.posterBusy=!1}}async downloadPoster(){const e=this.view?.poster.code??"";this.posterBusy=!0,this.posterError="";try{const{blob:t,headers:s}=await Ts(this.buildingId);De(t,He(s.get("Content-Disposition"),fs(e))),this.posterMade(new Date().toISOString())}catch(t){this.posterError=b(t)}finally{this.posterBusy=!1}}posterLine(e){const t=us(e.poster);if(t.kind==="none")return c;const s=a=>a?new Date(a).toLocaleDateString(at(),{day:"numeric",month:"numeric",year:"numeric"}):"";return n`<div class="poster" data-poster data-poster-state=${t.kind}>
      <sw-icon name=${t.kind==="stale"?"warning":"qr"} size="16" class=${t.kind==="stale"?"warn":""}></sw-icon>
      <span class="pt"><span class="pth"><span><b>${p("כרזה ללובי")}</b> · ${p("קוד")} <span class="pc" data-poster-code>${t.code}</span></span>
        ${t.kind==="stale"?n`<button type="button" class="pill mini" data-poster-replaced ?disabled=${this.posterBusy} @click=${()=>void this.markPostersReplaced()}>
              <sw-icon name="check" size="14"></sw-icon>${p("סימון שהוחלפו")}</button>`:c}</span>
        ${t.kind==="stale"?n`<span class="warn" role="status" data-poster-stale>${p("הקישור הוחלף. כרזות עם קוד קודם כבר לא פותחות דבר.")}</span>`:n`<span class="muted">${t.lastMade?p("כרזה אחרונה הוכנה ב־{d}, עם הקוד הזה.",{d:s(t.lastMade)}):p("כרזה בגודל A4 להדפסה, עם קוד ה־QR של הבניין.")}</span>`}</span>
      <button type="button" class="pill" data-poster-print data-invite-print ?disabled=${this.posterBusy} @click=${()=>void this.printLobbyPoster()}>
        <sw-icon name="qr" size="15"></sw-icon>${p("כרזה להדפסה")}</button>
      <button type="button" class="pill" data-poster-pdf ?disabled=${this.posterBusy} @click=${()=>void this.downloadPoster()}>
        <sw-icon name="download" size="15"></sw-icon>PDF</button>
    </div>
    ${this.posterError?n`<p class="err" role="alert" data-invite-error>${this.posterError}</p>`:c}`}qr(e){const t=et(e);return n`<svg class="qr" viewBox="0 0 ${t.size} ${t.size}" shape-rendering="crispEdges" role="img" aria-label=${p("קוד QR של הקישור")} data-invite-qr>${it`<path d=${t.d} fill="black"></path>`}</svg>`}body(){if(this.error&&!this.view)return n`<p class="err" role="alert" data-invite-error>${this.error}</p>`;const e=this.view;if(!e)return n`<p class="muted">${p("טוען…")}</p>`;const t=e.release,s=D(this.structure),a=s.find(d=>d.id===this.floorId)?.units??[],r=n`<sw-segmented size="sm" block label=${p("הקישור לאפליקציית הדיירים")} data-invite-tabs .value=${this.tab}
      .options=${[{value:"link",label:p("הקישור")},{value:"send",label:p("שליחה לדיירים")}]}
      @change=${d=>this.tab=d.detail.value}></sw-segmented>`;return n`<div class="ivx" data-invite-dialog data-tab=${this.tab}>
      ${r}
      ${this.tab==="link"?n`
      ${e.url?n`<div class="link">${this.qr(e.url)}<div class="ivx">
            <span class="url" data-invite-url title=${e.url}>${e.url}</span>
            <div class="row">
              <button type="button" class="pill" data-invite-copy @click=${()=>void this.copy()}><sw-icon name="copy" size="15"></sw-icon>${this.copied?p("הועתק"):p("העתקה")}</button>
              ${e.can_replace?n`<button type="button" class="pill danger" data-invite-replace ?disabled=${this.busy} @click=${()=>void this.replace()}><sw-icon name="refresh" size="15"></sw-icon>${p("החלפת הקישור")}</button>`:c}
            </div>
            <span class="muted">${p("קישור אחד לבניין. הוא מציג רק את שם הבניין; כדי להיכנס צריך גם את מספר הטלפון הרשום וקוד חד־פעמי.")}</span></div></div>`:n`<p class="warn" role="alert" data-invite-no-address>${ce().no_address}</p>`}
      ${e.url?this.posterLine(e):c}
      ${e.gate_on?c:n`<p class="warn" role="alert" data-invite-gate-off>${ce().gate_off}</p>`}
      ${e.page_ready?c:n`<p class="warn" role="alert" data-invite-no-page>${ce().no_page}</p>`}
      <div class="facts" data-invite-counts>
        <div class="fact"><b>${e.counts.cards}</b><small>${p("כרטיסים")}</small></div>
        <div class="fact"><b>${e.counts.paired}</b><small>${p("מחוברים")}</small></div>
        <div class="fact"><b>${e.counts.sent_not_paired}</b><small>${p("קישור נשלח")}</small></div>
        <div class="fact"><b>${e.counts.not_sent}</b><small>${p("קישור לא נשלח")}</small></div>
      </div>
      <div class="rel" data-invite-release=${t.available?"available":t.problem??"none"}>
        ${t.available?n`${p("האפליקציה זמינה להורדה: גרסה {v} · {s}",{v:t.version_name??"",s:hs(t.size??0)})}<br>
              <span class="sha" title="SHA-256">${ps(t.sha256??"")}</span>`:n`<span class="warn">${p("אנדרואיד: האפליקציה לא מוצעת כרגע להורדה.")} ${Is()[t.problem??""]??""}</span>
              <span class="muted">${p("באייפון ובמחשב הקישור עובד בדפדפן גם בלי החבילה.")}</span>`}
      </div>
      `:n`
      <div class="row">
        <sw-segmented size="sm" label=${p("למי לשלוח")} data-invite-scope .value=${this.scope}
          .options=${[{value:"building",label:p("כל הבניין")},{value:"floor",label:p("קומה")},{value:"unit",label:p("יחידה")}]}
          @change=${d=>{this.scope=d.detail.value,this.preview=null}}></sw-segmented>
        ${this.scope!=="building"?n`<sw-dropdown dd-size="sm" label=${p("קומה")} data-invite-floor .value=${this.floorId}
            .items=${s.map(d=>({id:d.id,label:d.name}))}
            @change=${d=>{this.floorId=d.detail.id,this.pickedUnit="",this.preview=null}}></sw-dropdown>`:c}
        ${this.scope==="unit"?n`<sw-dropdown dd-size="sm" label=${p("יחידה")} placeholder=${p("בחרו יחידה")} data-invite-unit .value=${this.pickedUnit}
            .items=${a.map(d=>({id:d.id,label:E(d)}))}
            @change=${d=>{this.pickedUnit=d.detail.id,this.preview=null}}></sw-dropdown>`:c}
        <span class="sp"></span>
        <button type="button" class="pill" data-invite-check ?disabled=${this.busy||this.scope==="unit"&&!this.pickedUnit} @click=${()=>void this.loadPreview()}>
          <sw-icon name="users" size="15"></sw-icon>${p("מי יקבל?")}</button>
      </div>
      ${this.previewView()}
      `}
      ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
      ${this.error&&this.view?n`<p class="err" role="alert">${this.error}</p>`:c}
      ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}
    </div>`}render(){return n`<button type="button" class="pill" data-invite-open aria-label=${p("קישור לאפליקציה")} title=${p("קישור לאפליקציה")} ?disabled=${!this.buildingId} @click=${()=>void this.show()}>
        <sw-icon name="link" size="16"></sw-icon><span class="lb">${p("קישור לאפליקציה")}</span></button>
      <sw-dialog .open=${this.open} wide heading=${p("הקישור לאפליקציית הדיירים")} subheading=${this.view?.building.name??""}
        @close=${()=>this.open=!1}>${this.open?this.body():c}</sw-dialog>`}};C.styles=[W,tt];z([I()],C.prototype,"buildingId",2);z([I({attribute:!1})],C.prototype,"structure",2);z([I()],C.prototype,"unitId",2);z([h()],C.prototype,"open",2);z([h()],C.prototype,"view",2);z([h()],C.prototype,"error",2);z([h()],C.prototype,"copied",2);z([h()],C.prototype,"scope",2);z([h()],C.prototype,"floorId",2);z([h()],C.prototype,"pickedUnit",2);z([h()],C.prototype,"tab",2);z([h()],C.prototype,"posterBusy",2);z([h()],C.prototype,"posterError",2);C=z([G("tenants-invite-key")],C);let Q=class extends U{constructor(){super(...arguments),this.card=null,this.open=!1}audience(){return ds(this.card?.id??"")}show(){this.open=!0,this.preview=null,this.done="",this.loadPreview()}render(){const e=this.card;if(!e||e.app.state==="paired")return n`<span></span>`;const t=!!e.app.link_sent_at;return n`<button type="button" class="pill mini" data-invite-card=${t?"again":"send"} @click=${()=>this.show()}>
        <sw-icon name="share" size="14"></sw-icon>${p(t?"שליחה שוב":"שליחת קישור")}</button>
      <sw-dialog .open=${this.open} heading=${p("שליחת הקישור לאפליקציה")} subheading=${e.name} @close=${()=>this.open=!1}>
        ${this.open?n`<div class="ivx" data-invite-card-dialog>
          ${this.busy&&!this.preview?n`<p class="muted">${p("טוען…")}</p>`:c}
          ${this.previewView()}
          ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
          ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}</div>`:c}
      </sw-dialog>`}};Q.styles=[W,tt];z([I({attribute:!1})],Q.prototype,"card",2);z([h()],Q.prototype,"open",2);Q=z([G("tenants-invite-card")],Q);var Os=Object.defineProperty,Bs=Object.getOwnPropertyDescriptor,k=(e,t,s,a)=>{for(var r=a>1?void 0:a?Bs(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&Os(t,s,r),r};const Ls=2,qe=2,Ns=new Set(["split","linePage","linePages","busyDevice","revealing","resuming","joinBusy","sameBusy","resumeBusy"]);let y=class extends ee{constructor(){super(...arguments),this.card=null,this.seesPhones=!1,this.canManage=!1,this.contextUnitId="",this.fileHref="",this.shown="",this.revealError="",this.revealing=!1,this.devices=null,this.devicesError="",this.devPage=1,this.busyDevice="",this.pairing=be,this.resuming=!1,this.joinCode=null,this.joinError="",this.joinBusy=!1,this.sameBusy=!1,this.sameError="",this.wordBelow=!1,this.numberRow=!1,this.resumeBusy=!1,this.resumeError="",this.resumed="",this.split=!1,this.linePage=1,this.linePages=2,this.turned=!1,this.pageBefore=0,this.ro=null,this.lineRo=null,this.frame=0,this.room="",this.joinTimer=0,this.lists=new we(this,()=>this.devPage=1),this.hideTimer=0,this.loadedFor="",this.onWay=new Set,this.phonesRead=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.resized()),this.ro.observe(this),this.lineRo=new ResizeObserver(()=>{cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.fit())})}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.lineRo?.disconnect(),this.ro=this.lineRo=null,cancelAnimationFrame(this.frame),window.clearTimeout(this.hideTimer),window.clearTimeout(this.joinTimer),this.joinCode=null}updated(){this.fit(),this.lineRo?.disconnect();for(const e of this.lines())this.lineRo?.observe(e)}resized(){const e=`${Math.round(this.clientWidth)}x${Math.round(this.clientHeight)}`;e!==this.room&&(this.room=e,this.split?this.split=!1:this.fit())}lines(){const e=this.renderRoot.querySelector(".rcard");return e?[...e.children].flatMap(t=>t.matches("h3, .lpager")?[]:this.split&&t.matches(".devs")?[...t.children]:[t]):[]}fit(){const e=this.renderRoot.querySelector(".rcard");if(!e||!e.clientHeight)return;const t=this.lines();for(const $ of t)$.removeAttribute("data-off");const s=()=>e.scrollHeight<=e.clientHeight+1;if(!this.split){for(let $=0;$<=qe;$++)if(this.dataset.fit=String($),!!s()){this.pageBefore&&(this.linePage=this.pageBefore),this.pageBefore=0;return}this.lists.paged&&(this.split=this.turned=!0);return}this.dataset.fit=String(qe);const a=e.querySelector(".lpager"),r=t[0];if(!a||!r)return;const d=a.querySelector("sw-pager");if(d&&d.hasUpdated===!1)return void d.updateComplete.then(()=>this.split&&this.fit());const m=e.getBoundingClientRect().bottom-(Number.parseFloat(getComputedStyle(e).paddingBottom)||0)-r.getBoundingClientRect().top-a.offsetHeight,u=[[]];let f=0;for(let $=0;$<t.length;$++){const v=[t[$]];for(;t[$+1]?.matches(".err");)v.push(t[++$]);const O=v.reduce((ie,pe)=>ie+pe.getBoundingClientRect().height,0);f&&f+O>m+.5&&(u.push([]),f=0),u[u.length-1].push(...v),f+=O}if(this.turned){this.turned=!1;const $=1+u.findIndex(v=>v.some(O=>O.matches(":focus-within")));$&&$!==this.linePage&&(this.pageBefore||=this.linePage,this.linePage=$)}const _=Math.min(this.linePage,u.length);u.forEach(($,v)=>$.forEach(O=>O.toggleAttribute("data-off",v!==_-1))),this.linePages=u.length,this.linePage=_}turnTo(e){this.pageBefore=0,this.linePage=e}async makeJoin(e){const t=i("המספר הזה סירב לקבל וואטסאפ, ולכן קוד החיבור לא נשלח אליו. אפשר ליצור קוד חד־פעמי ולמסור אותו לדייר באופן אישי. הקוד יוצג פעם אחת בלבד ויירשם ביומן. הסירוב לוואטסאפ נשאר בתוקף."),s=this.heldUntil(e);if(await q({heading:i("קוד חיבור ידני"),body:s?`${t}

${i("הצימוד של המספר מושהה עד {time}. הקוד עוקף את ההשהיה: הדייר מתחיל מחדש בדף ומקליד אותו.",{time:ye(s)})}`:t,confirmLabel:i("יצירת קוד")})){this.joinBusy=!0,this.joinError="";try{const r=await At(e.id);if(this.card?.id!==e.id)return;this.joinCode={card:e.id,code:r.code,minutes:r.minutes},this.refreshPairing(e),window.clearTimeout(this.joinTimer),this.joinTimer=window.setTimeout(()=>this.joinCode=null,r.minutes*6e4),ct(r)&&!this.heldUntil(this.card??e)&&this.fire("card-changed")}catch(r){this.joinError=b(r)}finally{this.joinBusy=!1}}}joinRow(e){if(e.wa_consent!=="no"||!e.phone_masked||!nt("system.configure"))return c;const t=ht(this.pairing),s=!t&&this.joinCode?.card===e.id?this.joinCode:null,a=i("הניסיונות נוצלו, צרו קוד חדש"),r=t?n`<span class="v wrap"><span class="tag warn" data-join-spent>${a}</span></span>`:s?n`<span class="v ph" data-join-code>${s.code}</span>`:n`<span class="v muted">${i("לדייר שסירב לוואטסאפ")}</span>`,d=s?n`<span class="muted" data-join-valid>${i("בתוקף {n} דקות",{n:s.minutes})}</span>`:n`<button type="button" class="pill mini" data-join-make ?disabled=${this.joinBusy} @click=${()=>void this.makeJoin(e)}><sw-icon name="lock" size="14"></sw-icon>${i("יצירה")}</button>`;return n`<div class="kv" data-join-row><span class="k">${i("קוד חיבור ידני")}</span>${r}${d}</div>
      ${this.joinError?n`<div class="err" role="alert">${this.joinError}</div>`:c}`}watchRow(e){const t=e.number_watch,s=ke(t,this.canManage);if(!t||s==="none")return c;const a=s==="closed"&&!this.wordBelow,r=s==="same"?n`<span class="v muted" data-number-watch="same">${i("אושר שזה אותו דייר")}</span>`:n`<span class="v muted ${a?"all":""}" data-number-watch="open">${i("השגחה על בקשות פרטיות עד {d}",{d:j(t.until)})}${a?` · ${i("הנהלת החשבונות מאשרת")}`:c}</span>`,d=this.wordBelow?n`<span></span>`:a?c:s==="mine"?n`<span class="muted" data-same-other>${i("מנהל אחר מאשר")}</span>`:s==="confirm"?n`<button type="button" class="pill mini" data-same-person ?disabled=${this.sameBusy} @click=${()=>void this.samePerson(e)}>${i("זה אותו דייר")}</button>`:n`<span></span>`;return n`<div class="kv" data-watch-row><span class="k">${this.wordBelow?i("המספר שונה"):i("המספר שונה ב־{d}",{d:j(t.changed_at)})}</span>${r}${d}</div>
      ${this.sameError?n`<div class="err" role="alert">${this.sameError}</div>`:c}`}reads(e,t){t?this.onWay.add(e):this.onWay.delete(e),this.toggleAttribute("data-reading",this.onWay.size>0)}numberSaid({reading:e,read:t,shown:s,written:a}){this.reads("number",e),this.wordBelow=e||s,!e&&(this.numberRow=s,(a||t&&t.revision!==this.card?.revision)&&this.fire("card-changed"))}async samePerson(e){this.sameBusy=!0,this.sameError="";try{await Mt(e.id,e.revision),this.fire("card-changed")}catch(t){if(this.card?.id!==e.id)return;this.sameError=b(t),t instanceof N&&t.status===409&&this.fire("card-changed")}finally{this.sameBusy=!1}}async resumeHold(e){if(await q({heading:i("חידוש צימוד"),body:i("הצימוד של המספר הזה מושהה אחרי ניסיונות חוזרים, אולי של מישהו אחר. אחרי החידוש אפשר לנסות שוב מיד. הפעולה נרשמת ביומן."),confirmLabel:i("חידוש")})){this.resumeBusy=!0,this.resumeError="";try{if(await Ut(e.id),this.card?.id!==e.id)return;this.resumed=e.id,this.loadDevices(),this.fire("card-changed")}catch(s){this.resumeError=b(s)}finally{this.resumeBusy=!1}}}heldUntil(e){return this.resumed===e.id?null:pt(e,this.canManage)}holdRow(e){const t=this.heldUntil(e);if(!t)return c;const s=i("מושהה עד {time}",{time:ye(t)});return n`<div class="kv" data-pairing-held><span class="k">${i("צימוד")}</span>
        <span class="v held"><span class="tag warn" data-pairing-held-until title=${s}>${s}</span></span>
        <button type="button" class="pill mini" data-pairing-resume ?disabled=${this.resumeBusy} @click=${()=>void this.resumeHold(e)}>${i("חידוש צימוד")}</button></div>
      ${this.resumeError?n`<div class="err" role="alert">${this.resumeError}</div>`:c}`}willUpdate(e){if([...e.keys()].some(t=>!Ns.has(t))&&(this.split=!1),e.has("card")||e.has("canManage")){const t=this.card?`${this.card.id}:${this.card.revision}:${this.card.app.devices}:${this.canManage?"m":""}`:"",s=e.get("card");e.has("card")&&(!s||!this.card||s.id!==this.card.id)&&(this.reads("number",!1),this.shown="",this.revealError="",this.sameError="",this.resumeError="",this.devPage=1,this.linePage=1,this.pageBefore=0,window.clearTimeout(this.hideTimer)),this.card?.number_watch?.same_person_at&&(this.sameError=""),this.resumed="",t!==this.loadedFor&&(this.loadedFor=t,this.loadDevices())}}fire(e){this.dispatchEvent(new CustomEvent(e,{detail:{card:this.card},bubbles:!0,composed:!0}))}async loadDevices(){const e=this.card,t=++this.phonesRead;if(this.reads("phones",!1),this.devicesError="",this.pairing=be,!e||e.app.devices<=0&&!(this.canManage&&e.phone_masked)){this.devices=null;return}this.reads("phones",!0);try{const s=await K().view(e.id);this.card?.id===e.id&&this.take(s)}catch(s){this.card?.id===e.id&&(this.devices=[],this.devicesError=b(s))}finally{t===this.phonesRead&&this.reads("phones",!1)}}async refreshPairing(e){try{const t=await K().view(e.id);this.card?.id===e.id&&this.take(t)}catch{}}take(e){this.devices=ut(e.devices),this.pairing=e.pairing}async approve(e){const t=this.card;if(!(!t||!await q({heading:i("אישור מכשיר"),body:i('הטלפון "{label}" ממתין לאישור ההנהלה. אחרי האישור הוא יקבל את עדכוני הבניין. אם הדייר כבר הגיע למספר המכשירים המותר, המכשיר שלא נעשה בו שימוש הכי הרבה זמן ינותק. האישור יירשם ביומן.',{label:e.label}),confirmLabel:i("אישור")}))){this.busyDevice=e.id,this.devicesError="";try{const a=await K().approve(t.id,e.id);this.card?.id===t.id&&this.take(a),this.fire("card-changed")}catch(a){this.devicesError=b(a)}finally{this.busyDevice=""}}}async resume(){const e=this.card;if(!(!e||this.resuming||!await q({heading:i("ביטול השהיה"),body:i("חיבור טלפונים למספר הזה הושהה אחרי ניסיונות כושלים. ביטול ההשהיה מאפס את הניסיונות, והדייר יוכל לבקש קוד חדש מיד. הפעולה תירשם ביומן."),confirmLabel:i("ביטול השהיה")}))){this.resuming=!0,this.devicesError="";try{const s=await K().resume(e.id);this.card?.id===e.id&&this.take(s)}catch(s){this.devicesError=b(s)}finally{this.resuming=!1}}}async reveal(){const e=this.card;if(!(!e||this.revealing)){this.revealing=!0,this.revealError="";try{const t=await jt(e.id);if(this.card?.id!==e.id)return;this.shown=t.display,window.clearTimeout(this.hideTimer),this.hideTimer=window.setTimeout(()=>this.shown="",mt)}catch(t){this.revealError=b(t)}finally{this.revealing=!1}}}async revoke(e){if(await q({heading:i("ניתוק טלפון מצומד"),body:i('הטלפון "{label}" יפסיק לקבל את עדכוני הבניין מהבקשה הבאה שלו. כדי לחזור, הדייר יתחבר שוב עם מספר הטלפון וקוד חד־פעמי.',{label:e.label}),confirmLabel:i("ניתוק"),danger:!0})){this.busyDevice=e.id,this.devicesError="";try{await K().revoke(e.id),this.devices=(this.devices??[]).filter(s=>s.id!==e.id),this.fire("card-changed")}catch(s){this.devicesError=b(s)}finally{this.busyDevice=""}}}phoneRow(e){const t=this.shown||e.phone_shown||"",s=Ve(e,this.seesPhones);let a,r=c;return t?(a=n`<span class="v ph" data-phone-shown>${t}</span>`,r=this.shown?n`<span class="tag" data-reveal-logged>${i("החשיפה נרשמה ביומן")}</span>`:n`<span class="tag">${i("מוצג לפי ההגדרות")}</span>`):s.kind==="masked"?(a=n`<span class="v ph" data-phone-masked>${s.text}</span>`,r=n`<button type="button" class="pill mini" data-reveal ?disabled=${this.revealing} @click=${()=>this.reveal()}><sw-icon name="eye" size="14"></sw-icon>${i("הצגה")}</button>`):s.kind==="hidden"?a=n`<span class="v muted" data-phone-hidden>${i("מוסתר לפי הגדרות הוועד")}</span>`:a=n`<span class="v muted" data-phone-none>${i("אין מספר")}</span>`,n`<div class="kv"><span class="k">${i("נייד")}</span>${a}${r}</div>
      ${this.revealError?n`<div class="err" role="alert">${this.revealError}</div>`:c}`}appRows(e){const t=ft(e.app),s=this.devices,r=xe(s,this.pairing,this.canManage).resume&&!this.heldUntil(e)?n`<div class="kv" data-pairing-paused><span class="k">${i("חיבור טלפונים")}</span>
          <span class="v">${this.pausedText()}</span>
          <button type="button" class="pill mini" data-resume ?disabled=${this.resuming} @click=${()=>void this.resume()}>${i("ביטול השהיה")}</button></div>`:c,d=this.devicesError?n`<div class="err" role="alert">${this.devicesError}</div>`:c;if(t.kind!=="paired"){const l=t.kind==="link_sent"?i("קישור נשלח {date} · אין טלפון מצומד",{date:j(t.at)||"—"}):i("הקישור לאפליקציה עוד לא נשלח");return n`<div class="kv" data-app-state=${t.kind}><span class="k">${i("אפליקציה")}</span><span class="v muted">${l}</span>${this.canManage?n`<tenants-invite-card .card=${e}></tenants-invite-card>`:n`<span></span>`}</div>
        ${s?.length?this.deviceList(s):c}${r}${d}`}return n`<div class="kv" data-app-state="paired"><span class="k">${i("אפליקציה")}</span>
        <span class="v">${i("{n} טלפונים מצומדים",{n:s?s.filter(l=>l.state==="active").length:t.devices})}</span><span></span></div>
      ${this.deviceList(s)}${r}${d}`}pausedText(){const e=this.pairing.paused_until,t=j(e),s=vt(e);return t?i("מושהה עד {date} {time}",{date:t,time:s}):i("מושהה")}deviceList(e){const t=le(this.lists.paged&&!this.split,Ls,e?.length??0),s=oe(e?.length??0,t),a=Math.min(this.devPage,s),r=(e??[]).slice((a-1)*t,a*t),d=new Set(xe(e,this.pairing,this.canManage).approve);return n`<div class="devs scrollable" data-devices role="list" aria-label=${i("טלפונים מצומדים")}>
        ${e===null?n`<div class="dev"><span></span><small>${i("טוען…")}</small><span></span></div>`:c}
        ${e&&!e.length&&!this.devicesError?n`<div class="dev"><span></span><small>${i("אין טלפון מצומד פעיל.")}</small><span></span></div>`:c}
        ${r.map(l=>n`<div class="dev" role="listitem" data-device=${l.id}>
          <sw-icon name=${l.kind==="browser"?"globe":"phone"} size="15"></sw-icon>
          <span><b title=${l.label}>${l.label}</b><small>${this.deviceLine(l)}</small></span>
          ${this.canManage?n`<span class="acts">${d.has(l.id)?n`<button type="button" class="pill mini" data-approve=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>void this.approve(l)}>${i("אישור מכשיר")}</button>`:c}
              <button type="button" class="pill mini danger" data-revoke=${l.id} ?disabled=${this.busyDevice===l.id} @click=${()=>this.revoke(l)}>${i("ניתוק")}</button></span>`:n`<span></span>`}
        </div>`)}
      </div>
      ${s>1?n`<div class="dpager"><sw-pager .page=${a} .pages=${s} @page-change=${l=>this.devPage=l.detail.page}></sw-pager></div>`:c}`}unitsRow(e){const t=e.extra_units??[];return t.length?n`<div class="kv" data-extra-units><span class="k">${i("יחידות נוספות")}</span>
      <span class="v units">${t.map(s=>n`<span class="tag acc" data-extra-unit=${s.unit_id}>${E(s)}
        ${this.canManage?n`<button type="button" data-remove-unit=${s.unit_id} aria-label=${i("הסרת {unit} מהכרטיס",{unit:E(s)})}
          @click=${()=>this.dispatchEvent(new CustomEvent("card-unit-remove",{detail:{card:e,unitId:s.unit_id,unit:E(s)},bubbles:!0,composed:!0}))}><sw-icon name="close" size="12"></sw-icon></button>`:c}</span>`)}</span>
      <span></span></div>`:c}deviceLine(e){const t=[];return e.state==="pending_approval"&&t.push(i("ממתין לאישור ההנהלה")),t.push(e.kind==="browser"?i("בדפדפן"):e.app_version?i("גרסה {v}",{v:e.app_version}):i("אפליקציה")),e.update_available&&t.push(i("יש עדכון")),e.last_seen_at&&t.push(i("פעיל {date}",{date:j(e.last_seen_at)})),t.push(i("צומד {date}",{date:j(e.paired_at)})),t.join(" · ")}render(){const e=this.card;if(!e)return c;const t=gt(e,wt()),s=e.lives_from||e.lives_until;return n`<div class="rcard scrollable ${this.split?"split":""} ${this.numberRow?"close":ke(e.number_watch,this.canManage)!=="none"?"week":""}" data-tenants-card=${e.id}>
      <h3><span class="nm" title=${e.name}>${e.name}</span><span class="tag ${Xe.has(e.role)?"warn":""}">${H()[e.role]}</span>
        ${t!=="current"?n`<span class="tag ${t==="former"?"bad":"acc"}" data-status=${t}>${de()[t]}</span>`:c}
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
      ${this.canManage?n`<new-number-bills card-id=${e.id} .revision=${e.revision} ?watched=${!!e.number_watch} @new-number=${a=>this.numberSaid(a.detail)}></new-number-bills>`:c}
      ${e.wa_consent?n`<div class="kv"><span class="k">${i("וואטסאפ")}</span>
        <span class="v"><span class="tag ${e.wa_consent==="yes"?"ok":e.wa_consent==="no"?"bad":""}" data-consent=${e.wa_consent}>${he()[e.wa_consent]}</span></span>
        <span class="muted">${e.wa_consent_via?Kt()[e.wa_consent_via]:""}</span></div>`:c}
      ${s?n`<div class="kv"><span class="k">${i("מגורים")}</span><span class="v muted">${e.lives_from?i("מ־{d}",{d:_e(e.lives_from)}):""}${e.lives_from&&e.lives_until?" · ":""}${e.lives_until?i("עד {d}",{d:_e(e.lives_until)}):""}</span><span></span></div>`:c}
      ${this.unitsRow(e)}
      ${this.joinRow(e)}
      ${this.holdRow(e)}
      ${this.appRows(e)}
      ${e.note?n`<div class="kv"><span class="k">${i("הערה")}</span><span class="v note" title=${e.note}>${e.note}</span><span></span></div>`:c}
      ${this.split?n`<div class="dpager lpager" data-card-pager><sw-pager .page=${this.linePage} .pages=${this.linePages} @page-change=${a=>this.turnTo(a.detail.page)}></sw-pager></div>`:c}
    </div>`}};y.styles=[W,Z`
    :host { display: flex; padding: 0; gap: 0; block-size: auto; flex: 1; min-block-size: 0; overflow: hidden; }
    .rcard { display: flex; flex-direction: column; gap: var(--sw-s-1); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; flex: 1; min-block-size: 0; overflow: hidden; }
    .rcard.close { gap: 0; padding-block: var(--sw-s-2); }
    .rcard.close h3 { margin: 0; }
    .rcard.close .kv:not(:has(button)) { min-block-size: calc(var(--sw-ctl-h-lg) * 2 / 3); }
    .rcard.close new-number-bills { display: block; flex: none; } /* with a height that the line of the customer above counts */
    .rcard.close [data-watch-row] { grid-template-columns: calc(var(--sw-s-10) * 2) minmax(0, 1fr); }
    .rcard.close [data-watch-row] > span:empty { display: none; }
    /* the row of the week is taller with its two dates, and on a small screen the card is as tall as the screen */
    @media (max-width: 45em), (max-height: 50em) {
      .rcard.week { gap: 0; padding-block: var(--sw-s-2); }
      .rcard.week h3 { margin: 0; }
      .rcard.week .kv:not(:has(button)) { min-block-size: calc(var(--sw-ctl-h-lg) * 2 / 3); }
    }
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
    /* until when, to its end. With lines this tight the letters reach a pixel or two past the line box, and the value hides what is past its
       edge: the padding gives them that room */
    [data-watch-row] .v { white-space: normal; line-height: 1.2; padding-block: calc(var(--sw-s-1) / 2); }
    .kv .v.all { grid-column: 2 / -1; white-space: normal; line-height: 1.2; }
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
    /* LOW-SCREEN-CUTS-2810: a line never gives its height away (the phones used to shrink under the note); a card that is too low draws its
       lines lower (data-fit, set by the measured height), and pages them when that is not enough. A phone keeps its touch keys. */
    .kv, .dev, .err { flex: none; }
    /* the name keeps a readable width: where the role, the state and the keys leave less, the keys take a second row (they used to be cut at the end of the card) */
    h3 { flex-wrap: wrap; row-gap: var(--sw-s-1); }
    h3 .nm { flex: 1 1 calc(var(--sw-s-10) * 2); unicode-bidi: plaintext; text-align: -webkit-match-parent; text-align: match-parent; } /* a name in another direction loses its end, not its first name */
    h3 .acts { margin-inline-start: auto; }
    .kv .v.held .tag { white-space: normal; line-height: 1.2; border-radius: var(--sw-r-md); padding-block: 0; } /* until when the pairing is held: two short lines, never a cut hour */
    .devs { flex: none; }
    :host([data-long-lists='scroll']) .devs { flex: 0 1 auto; min-block-size: calc(var(--sw-ctl-h-lg) * 1.25); }
    :host([data-fit='1']) .rcard, :host([data-fit='2']) .rcard { gap: 0; padding-block: var(--sw-s-2); }
    :host([data-fit='1']) .kv { min-block-size: var(--sw-ctl-h-md); }
    :host([data-fit='2']) .kv { min-block-size: var(--sw-ctl-h-sm); }
    :host([data-fit='2']) .kv .v.note { -webkit-line-clamp: 1; }
    :host([data-fit='2']) .dev { padding-block: calc(var(--sw-s-1) / 2); line-height: 1.25; }
    .split .devs { display: contents; }
    [data-off] { display: none !important; }
    .lpager { margin-block-start: auto; min-block-size: var(--sw-ctl-h-md); }
    .units { display: flex; flex-wrap: nowrap; gap: var(--sw-s-1); min-inline-size: 0; overflow: hidden; }
    .units .tag { display: inline-flex; align-items: center; gap: calc(var(--sw-s-1) / 2); flex: none; }
    .units .tag button { all: unset; cursor: pointer; display: inline-flex; border-radius: var(--sw-r-pill); color: var(--sw-text-2); }
    .units .tag button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); }
    @media (max-width: 45em), (max-height: 50em) { .rcard.close .dev { padding-block: 0; } }
    @media (max-width: 45em) {
      .rcard.close [data-watch-row] { grid-template-columns: auto minmax(0, 1fr); }
      .rcard.close [data-watch-row] .v { white-space: normal; line-height: 1.2; }
    }
  `];k([I({attribute:!1})],y.prototype,"card",2);k([I({type:Boolean})],y.prototype,"seesPhones",2);k([I({type:Boolean})],y.prototype,"canManage",2);k([I()],y.prototype,"contextUnitId",2);k([I()],y.prototype,"fileHref",2);k([h()],y.prototype,"shown",2);k([h()],y.prototype,"revealError",2);k([h()],y.prototype,"revealing",2);k([h()],y.prototype,"devices",2);k([h()],y.prototype,"devicesError",2);k([h()],y.prototype,"devPage",2);k([h()],y.prototype,"busyDevice",2);k([h()],y.prototype,"pairing",2);k([h()],y.prototype,"resuming",2);k([h()],y.prototype,"joinCode",2);k([h()],y.prototype,"joinError",2);k([h()],y.prototype,"joinBusy",2);k([h()],y.prototype,"sameBusy",2);k([h()],y.prototype,"sameError",2);k([h()],y.prototype,"wordBelow",2);k([h()],y.prototype,"numberRow",2);k([h()],y.prototype,"resumeBusy",2);k([h()],y.prototype,"resumeError",2);k([h()],y.prototype,"resumed",2);k([h()],y.prototype,"split",2);k([h()],y.prototype,"linePage",2);k([h()],y.prototype,"linePages",2);y=k([G("tenants-resident-card")],y);var qs=Object.defineProperty,As=Object.getOwnPropertyDescriptor,R=(e,t,s,a)=>{for(var r=a>1?void 0:a?As(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&qs(t,s,r),r};const Ms=[{value:"he",label:"עברית"},{value:"en",label:"English"}];let S=class extends ee{constructor(){super(...arguments),this.open=!1,this.card=null,this.unitId="",this.unitName="",this.unitPhones=0,this.limit=0,this.form=Ee(),this.errors={},this.refusal=null,this.failure="",this.busy=!1,this.turns="",this.turning=!1,this.turned=!1}willUpdate(e){e.has("open")&&this.open&&(this.form=Ee(this.card),this.errors={},this.refusal=null,this.failure="",this.busy=!1,this.turns="",this.turning=!1,this.turned=!1,!this.card&&A()&&ge(()=>import("./card-customer-B29RFrDE.js"),__vite__mapDeps([0]),import.meta.url))}set(e){this.form={...this.form,...e};const t=Object.keys(e);if(t.some(s=>s in this.errors)){const s={...this.errors};for(const a of t)delete s[a];this.errors=s}this.refusal?.field&&t.includes(this.refusal.field)&&(this.refusal=null)}close(){this.dispatchEvent(new CustomEvent("close"))}async fromTurnover(e){if(this.turning=!1,this.turns="",!e||(this.turned=e==="saved",this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})),!this.turned))return;this.busy=!0;const t=await Jt(this.unitId,this.form.name);this.busy=!1,t&&this.close()}get usage(){const e=!this.card;return $t(this.unitPhones,this.limit,bt(e,!!this.card?.phone_masked||!!this.card?.phone_shown,this.form))}async save(){const e=yt(this.form);if(this.errors=e,this.failure="",this.refusal=null,!Object.keys(e).length){if(this.limit>0&&this.usage.full){this.refusal={key:"phone_limit",field:"phone",limit:this.limit};return}this.busy=!0;try{let t;if(this.card){const s=xt(this.card,this.form);if(!s){this.close();return}t=(await Dt(this.card.id,s)).card}else{const s=kt(this.unitId,this.form,!0),a=this.renderRoot.querySelector("customer-of-card")?.said(),r=await Yt({name:this.form.name,phone:this.form.phone,place:this.unitName},d=>Ft(a?{...s,customer:{...a,...d}}:s));if(!r)return;t=r.card}this.dispatchEvent(new CustomEvent("saved",{detail:{card:t},bubbles:!0,composed:!0}))}catch(t){if(t instanceof N){const s=Ke(t.status,t.body.code,t.body.details);this.refusal=s,(s.key==="other"||s.key==="forbidden"||s.key==="gone")&&(this.failure=b(t))}else this.failure=b(t)}finally{this.busy=!1}}}errorText(e,t){return e?e==="required"?i("חובה למלא שם."):e==="too_long"?t==="note"?i("עד {n} תווים.",{n:Te}):i("עד {n} תווים.",{n:Pe}):e==="format"?i("מספר הטלפון לא נראה תקין. כתבו את כל הספרות, אפשר עם קידומת +."):i("תאריך העזיבה לפני תאריך הכניסה."):""}refusalText(e){switch(e.key){case"phone_taken":return i("המספר הזה כבר רשום בכרטיס אחר באותו בניין.");case"phone_limit":return i("ביחידה כבר {n} מספרי טלפון - זו המגבלה של הבניין. הסירו מספר מכרטיס אחר או בקשו מההנהלה להעלות את המגבלה.",{n:e.limit??this.limit});case"card_moved":return i("הכרטיס השתנה בינתיים בידי מישהו אחר. סגרו ופתחו שוב כדי לערוך את הגרסה העדכנית.");case"unit_moved":return i("היחידה השתנתה בינתיים. סגרו ונסו שוב.");case"invalid":return i("יש ערך לא תקין בטופס.");default:return""}}billsNote(){const e=this.card?.sees_bills;return e===void 0||e===!1?c:n` <span data-bills-note>${e?i("הסימון ״מקבל חשבונות״ יוסר, עד שמי שאחראי על החשבונות יסמן שוב."):i("אם הכרטיס מסומן ״מקבל חשבונות״, הסימון יוסר, עד שמי שאחראי על החשבונות יסמן שוב.")}</span>`}field(e){const t=this.errors[e]?this.errorText(this.errors[e],e):this.refusal?.field===e?this.refusalText(this.refusal):"";return t?n`<span slot="message" class="err" role="alert" data-field-error=${e}>${t}</span>`:c}render(){if(!this.open)return c;const e=!this.card,t=this.form;if(this.turning)return Qt({unitId:this.unitId,customerId:this.turns,start:{name:t.name,phone:t.phone,startsOn:t.lives_from,kind:t.role==="business"?"company":"person"},close:u=>void this.fromTurnover(u)});const s=this.usage,a=!e&&(!!this.card?.phone_masked||!!this.card?.phone_shown),r=Je.map(u=>({id:u,label:H()[u]})),d=_t.map(u=>({value:u,label:he()[u]})),l=this.refusal&&!this.refusal.field?this.refusalText(this.refusal):"",m=t.lives_from?i("הדייר רואה תשלומים מהחודש הזה."):i("ריק: תשלומים מחודש יצירת הכרטיס.");return n`<sw-dialog open wide heading=${e?i("כרטיס דייר חדש"):i("עריכת כרטיס דייר")} subheading=${this.unitName} ?locked=${this.busy} @close=${()=>this.close()}>
      <div class="form" data-tenants-editor ?data-new-number=${ze(e,t)}>
        ${this.turned?Zt():c}
        <sw-field class="full" label=${i("שם")}>
          <input data-f="name" .value=${t.name} maxlength=${Pe+20} autocomplete="off" @input=${u=>this.set({name:u.target.value})} />
          ${this.field("name")}
        </sw-field>
        <div class="named"><span class="cap" aria-hidden="true">${i("תפקיד")}</span>
          <sw-dropdown block label=${i("תפקיד")} .items=${r} .value=${t.role} data-f="role" @change=${u=>this.set({role:u.detail.id})}></sw-dropdown></div>
        <div class="named"><span class="cap" aria-hidden="true">${i("שפת ההודעות")}</span>
          <sw-segmented label=${i("שפת ההודעות")} .options=${Ms} .value=${t.lang}
            @change=${u=>this.set({lang:u.detail.value})}></sw-segmented></div>
        <sw-field class="full" data-phone label=${a?i("מספר טלפון חדש"):i("מספר טלפון")} hint=${a?i("השאירו ריק כדי לשמור את המספר הקיים ({m}).",{m:this.card?.phone_masked??""}):""}>
          <input data-f="phone" dir="ltr" inputmode="tel" autocomplete="off" .value=${t.phone} ?disabled=${t.clearPhone} @input=${u=>this.set({phone:u.target.value})} />
          ${this.field("phone")}
        </sw-field>
        <div class="full usage" data-phone-usage>
          <sw-icon name="phone" size="15"></sw-icon>
          <span>${i("מספרים ביחידה: {used} מתוך {limit}",{used:s.used,limit:this.limit})}</span>
          <span class="sp"></span>
          ${a?n`<button type="button" class="pill mini ${t.clearPhone?"":"danger"}" data-clear-phone aria-pressed=${t.clearPhone?"true":"false"}
            @click=${()=>this.set({clearPhone:!t.clearPhone,phone:""})}>${t.clearPhone?i("ביטול ההסרה"):i("הסרת המספר")}</button>`:c}
        </div>
        ${ze(e,t)?n`<div class="full note-box" role="status" data-phone-change>
          <sw-icon name="warning" size="16"></sw-icon><span>${i("שינוי המספר מנתק את כל הטלפונים שצומדו לכרטיס ומאפס את ההסכמה לוואטסאפ. הדייר יתחבר מחדש עם המספר החדש.")}${Et(e,t)?n` <span data-watch-note>${i("שינוי מספר פותח 7 ימי השגחה על בקשות פרטיות.")}</span>`:c}${this.billsNote()}</span></div>`:c}
        <div class="full named"><span class="cap" aria-hidden="true">${i("הסכמה לוואטסאפ")}</span>
          <sw-segmented label=${i("הסכמה לוואטסאפ")} .options=${d} .value=${t.wa_consent} data-f="consent"
            @change=${u=>this.set({wa_consent:u.detail.value})}></sw-segmented></div>
        <sw-field label=${i("גר מתאריך")} data-date data-from-hint=${t.lives_from?"set":"empty"} hint=${m}>
          <input data-f="from" type="date" lang=${$e()} title=${m} .value=${t.lives_from} @input=${u=>this.set({lives_from:u.target.value})} />
        </sw-field>
        <sw-field label=${i("עד תאריך")} data-date hint=${i("אחרי התאריך הוא דייר לשעבר.")}>
          <input data-f="until" type="date" lang=${$e()} title=${i("אחרי התאריך הוא דייר לשעבר.")} .value=${t.lives_until} @input=${u=>this.set({lives_until:u.target.value})} />
          ${this.field("lives_until")}
        </sw-field>
        <sw-field class="full" label=${i("הערה פנימית")} hint=${i("רק ההנהלה רואה.")}>
          <textarea data-f="note" rows="2" maxlength=${Te+50} .value=${t.note} @input=${u=>this.set({note:u.target.value})}></textarea>
          ${this.field("note")}
        </sw-field>
        ${e&&A()?n`<customer-of-card class="full" .unitId=${this.unitId} place=${this.unitName} who=${t.name} phone=${t.phone} from=${t.lives_from} ?company=${t.role==="business"}
          @turns=${u=>this.turns=u.detail.customerId}></customer-of-card>`:c}
        ${l?n`<div class="full note-box bad" role="alert" data-refusal=${this.refusal?.key??""}>${l}</div>`:c}
        ${this.failure?n`<div class="full note-box bad" role="alert" data-failure>${this.failure}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.close()} ?disabled=${this.busy}>${this.turned?i("סגירה"):i("ביטול")}</button>
        ${this.turns?es(()=>this.turning=!0):n`<button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${()=>this.save()}><sw-icon name="check" size="16"></sw-icon>${e?i("יצירת הכרטיס"):i("שמירה")}</button>`}
      </div>
    </sw-dialog>`}};S.styles=[W,Z`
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
    /* RESIDENT-BILLS-2790: a new number brings a warning of a few lines. The hint that says how to keep the old one has nothing to say then,
       and the rows stand closer, so that the form is still not taller than its dialog: on the phone, and on a low screen (1024 x 768) */
    @media (max-width: 56.1875em), (max-height: 50em) {
      .form[data-new-number] { row-gap: var(--sw-s-1); }
      .form[data-new-number] sw-field[data-phone]::part(hint) { display: none; }
    }
  `];R([I({type:Boolean})],S.prototype,"open",2);R([I({attribute:!1})],S.prototype,"card",2);R([I()],S.prototype,"unitId",2);R([I()],S.prototype,"unitName",2);R([I({type:Number})],S.prototype,"unitPhones",2);R([I({type:Number})],S.prototype,"limit",2);R([h()],S.prototype,"form",2);R([h()],S.prototype,"errors",2);R([h()],S.prototype,"refusal",2);R([h()],S.prototype,"failure",2);R([h()],S.prototype,"busy",2);R([h()],S.prototype,"turns",2);R([h()],S.prototype,"turning",2);R([h()],S.prototype,"turned",2);S=R([G("tenants-resident-editor")],S);const Us=e=>te(B`tenants/cards/${e}/file`),js=e=>te(B`tenants/units/${e}/file`),Ae=(e,t,s,a)=>te((e==="card"?B`tenants/cards/${t}/file/${s}`:B`tenants/units/${t}/file/${s}`)+We({offset:a.offset,limit:a.limit,...a.who&&a.who!=="all"?{who:a.who}:{}})),Fs=(e,t)=>se(B`tenants/cards/${e}/file/reveal`,{value:t});async function Ds(e,t,s){const a=e==="card"?B`tenants/cards/${t}/file/export`:B`tenants/units/${t}/file/export`,r=await Ge(a+We({lang:s}));De(r.blob,He(r.headers.get("Content-Disposition"),e==="card"?"resident-file.csv":"unit-file.csv"))}const Hs=["all","resident","management","system"],st=50;function Gs(e){const t=e??[];if(t[0]!=="tenants"||t[1]!=="residents"||t[2]!=="file")return null;const s=t[3],a=t[4]??"";return(s==="card"||s==="unit")&&a?{scope:s,id:a}:null}const Y=(e,t)=>`#/tenants/residents/file/${e}/${encodeURIComponent(t)}`;function Ws(e,t,s){return!(e>0)||!(t>0)?1:Math.max(1,Math.min(st,Math.floor((e+Math.max(0,s))/(t+Math.max(0,s)))))}const me=(e,t)=>Math.max(1,Math.ceil(Math.max(0,e)/Math.max(1,t)));function Vs(e,t,s){if(s<=0)return{from:0,to:0};const a=(Math.max(1,e)-1)*t+1;return{from:Math.min(a,s),to:Math.min(s,a+t-1)}}function Xs(e){const t=[];for(const[s,a]of Object.entries(e??{})){if(!a||typeof a!="object")continue;const r=a;"from"in r||"to"in r?t.push({field:s,from:r.from==null?"":String(r.from),to:r.to==null?"":String(r.to),bare:!1}):r.changed===!0&&t.push({field:s,from:"",to:"",bare:!0})}return t}function F(e,t){return e?/^\d{4}-\d{2}-\d{2}$/.test(e)?rt(e,{lang:t}):ot(e,{lang:t}):""}function Ks(e){const t=Number(e??0)/100;return Number.isInteger(t)?String(t):t.toFixed(2)}const o=je("msg/tenants-file",Fe("en","i18n/msg/tenants-file","en")),Js=()=>({details:o("פרטים"),inquiries:o("פניות וקריאות"),access:o("גישה ודלתות"),payments:o("תשלומים"),messages:o("הודעות"),activity:o("יומן פעילות")}),Ys=()=>({all:o("הכול"),resident:o("הדייר"),management:o("הנהלה"),system:o("המערכת")}),Qs=()=>({"card.created":o("כרטיס הדייר נפתח"),"card.updated":o("עדכון פרטים"),"card.moved":o("העברה ליחידה אחרת"),"card.removed":o("הכרטיס הוסר"),"card.purged":o("הפרטים נמחקו"),"unit.created":o("היחידה נוצרה"),"unit.updated":o("עדכון היחידה"),"unit.removed":o("היחידה הוסרה"),"unit.merged":o("היחידה מוזגה"),"pair.started":o("בקשת קוד התחברות"),"pair.completed":o("טלפון צומד"),"pair.failed":o("ניסיון צימוד נכשל"),"pair.resumed":o("הצימוד שוחרר"),"device.revoked":o("צימוד הסתיים"),"device.signed_out":o("יציאה מהאפליקציה"),"device.approved":o("טלפון אושר"),"consent.changed":o("שינוי הסכמה לוואטסאפ"),"message.delivered":o("הודעה התקבלה"),"message.read":o("הודעה נקראה"),"message.whatsapp":o("הודעת וואטסאפ"),"inquiry.opened":o("פנייה חדשה"),"inquiry.replied":o("תשובה בפנייה"),"inquiry.closed":o("פנייה נסגרה"),"inquiry.to_ticket":o("נפתחה קריאת שירות"),"payment.reported":o("דיווח תשלום"),"payment.approved":o("תשלום אושר"),"bill.opened":o("חשבון נפתח"),"bill.file":o("קובץ חשבון נפתח"),"bill.reported":o("דיווח על תשלום חשבון"),"bill.report_declined":o("דיווח תשלום נדחה"),"payment.exempt":o("פטור מתשלום"),"payment.reset":o("תשלום הוחזר ללא שולם"),"charge.created":o("דרישת תשלום נפתחה"),"charge.closed":o("דרישת תשלום נסגרה"),"charge.deleted":o("דרישת תשלום נמחקה"),"link.sent":o("קישור לאפליקציה נשלח"),"link.replaced":o("קישור הבניין הוחלף"),"reveal.phone":o("הצגת מספר הטלפון"),"reveal.code":o("הצגת הקוד"),"file.exported":o("ייצוא התיק"),"privacy.requested":o("בקשת פרטיות"),"privacy.export":o("ייצוא המידע של הדייר"),"privacy.erase":o("מחיקת המידע של הדייר"),"privacy.ready":o("עותק המידע מוכן"),"privacy.declined":o("בקשת פרטיות נדחתה"),"search.phone":o("חיפוש לפי מספר טלפון"),"privacy.withdrawn":o("בקשה בוטלה"),"pair.held":o("הצימוד הושהה"),"privacy.same_person":o("אושר שהמספר החדש של אותו דייר"),"privacy.same_person_undone":o("בוטל האישור למספר החדש")}),Zs=()=>({new:o("חדשה"),open:o("פתוחה"),answered:o("נענתה"),closed:o("סגורה"),sent:o("נשלחה"),withdrawn:o("בוטלה"),read:o("נקראה"),delivered:o("התקבלה"),unpaid:o("לא שולם"),late:o("באיחור"),reported:o("דווח"),paid:o("שולם"),exempt:o("פטור")}),ei=()=>({name:o("שם"),role:o("תפקיד"),phone:o("טלפון"),lang:o("שפה"),lives_from:o("מגורים מ־"),lives_until:o("מגורים עד"),note:o("הערה"),marketing_consent:o("הסכמה לפרסום"),wa_consent:o("הסכמה לוואטסאפ"),from_unit:o("מיחידה"),to_unit:o("ליחידה"),type:o("סוג"),kind:o("סוג"),label:o("מספר או שם"),entrance:o("כניסה")}),ti=()=>({cash:o("מזומן"),cheque:o("צ'ק"),transfer:o("העברה בנקאית"),app:o("אפליקציית תשלום"),other:o("אחר")}),si=()=>({committee:o("לוועד"),management:o("להנהלה")});function fe(e){switch(e){case"paid":case"answered":case"read":return"ok";case"reported":case"open":case"new":case"delivered":return"acc";case"late":case"withdrawn":return"bad";default:return""}}const ii=e=>e?Qs()[e]??e:"",ve=e=>e?Zs()[e]??e:"",ne=e=>ei()[e]??e;var ai=Object.defineProperty,ni=Object.getOwnPropertyDescriptor,P=(e,t,s,a)=>{for(var r=a>1?void 0:a?ni(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&ai(t,s,r),r};const re=6,ri={details:"history",inquiries:"ticket",access:"door",payments:"list",messages:"mail",activity:"activity"};let x=class extends ee{constructor(){super(...arguments),this.scope="card",this.subjectId="",this.head=null,this.unitHead=null,this.headError="",this.gone=!1,this.tab="details",this.page=1,this.who="all",this.rows=null,this.rowsError="",this.fit=-1,this.detail=null,this.detailsView="card",this.side=null,this.sidePage=1,this.exporting=!1,this.exportError="",this.notice="",this.shownCode="",this.codeError="",this.revealing=!1,this.lists=new we(this,()=>{this.page=1,this.loadPart()}),this.seq={head:0,part:0},this.ro=null,this.watched=null,this.frame=0,this.codeTimer=0,this.noticeTimer=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measureSoon())}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.watched=null,window.clearTimeout(this.codeTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.frame)}willUpdate(e){(e.has("scope")||e.has("subjectId"))&&(this.tab="details",this.page=1,this.who="all",this.rows=null,this.detail=null,this.side=null,this.sidePage=1,this.shownCode="",this.codeError="",this.exportError="",this.detailsView="card",this.loadHead())}updated(){const e=this.renderRoot.querySelector("[data-file-rows]");e!==this.watched&&(this.watched&&this.ro?.unobserve(this.watched),this.watched=e,e&&this.ro?.observe(e),this.measureSoon())}get parts(){return(this.scope==="card"?this.head?.parts:this.unitHead?.parts)??[]}get kind(){return(this.scope==="card"?this.head?.kind:this.unitHead?.kind)??void 0}async loadHead(){const e=++this.seq.head;this.headError="",this.gone=!1,this.head=null,this.unitHead=null;try{if(this.scope==="card"){const t=await Us(this.subjectId);if(e!==this.seq.head)return;this.head=t,this.loadSide(t.card.unit_id),this.loadDetail(t.card.id)}else{const t=await js(this.subjectId);if(e!==this.seq.head)return;this.unitHead=t,this.side=t.residents}this.parts.some(t=>t.id===this.tab)||(this.tab=this.parts[0]?.id??"details"),this.loadPart()}catch(t){if(e!==this.seq.head)return;t instanceof N&&(t.status===404||t.status===403)?this.gone=!0:this.headError=b(t)}}async loadSide(e){try{const t=await Qe(e);this.side=t.cards}catch{this.side=[]}}async loadDetail(e){try{this.detail=(await Ye(e)).card}catch{this.detail=null}}get per(){return this.lists.paged?this.fit:st}async loadPart(){if(!this.parts.length||!this.subjectId)return;const e=this.tab;if(e==="access")return void this.loadAccess();const t=this.per;if(t<1)return;const s=++this.seq.part;this.rowsError="";try{const a=await Ae(this.scope,this.subjectId,e,{offset:(this.page-1)*t,limit:t,who:e==="activity"?this.who:void 0});if(s!==this.seq.part)return;this.rows=a;const r=me(a.total,t);this.page>r&&(this.page=r,this.loadPart())}catch(a){if(s!==this.seq.part)return;this.rows=null,this.rowsError=b(a)}}async loadAccess(){const e=++this.seq.part;this.rowsError="";try{const t=await Ae(this.scope,this.subjectId,"access",{offset:0,limit:1});e===this.seq.part&&(this.rows=t)}catch(t){e===this.seq.part&&(this.rowsError=b(t))}}measureSoon(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.measure())}measure(){const e=this.renderRoot.querySelector("[data-file-rows]");if(!e)return;const t=getComputedStyle(e),s=parseFloat(t.rowGap)||0,r=e.querySelector(".item")?.offsetHeight||this.rowToken(e),d=Ws(e.clientHeight,r,s);if(d!==this.fit){const l=this.fit>0?(this.page-1)*this.fit:0;this.fit=d,this.page=Math.floor(l/d)+1,this.loadPart()}}rowToken(e){const t=document.createElement("div");t.className="well item",t.style.visibility="hidden",e.appendChild(t);const s=t.offsetHeight;return t.remove(),s||52}pick(e){e===this.tab||!this.parts.some(t=>t.id===e)||(this.tab=e,this.page=1,this.rows=null,this.rowsError="",this.loadPart())}turn(e){this.page=e,this.loadPart()}setWho(e){e!==this.who&&(this.who=e,this.page=1,this.loadPart())}async exportNow(){if(!this.exporting){this.exporting=!0,this.exportError="";try{await Ds(this.scope,this.subjectId,lt(["en"])==="en"?"en":"he"),this.say(o("התיק יוצא לקובץ. הייצוא נרשם ביומן הפעילות.")),this.tab==="activity"&&this.loadPart()}catch(e){this.exportError=b(e)}finally{this.exporting=!1}}}async revealCode(){if(!(this.revealing||this.scope!=="card")){this.revealing=!0,this.codeError="";try{const e=await Fs(this.subjectId,"code");this.shownCode=e.shown,window.clearTimeout(this.codeTimer),this.codeTimer=window.setTimeout(()=>this.shownCode="",Math.max(1,e.hide_after_s)*1e3)}catch(e){this.codeError=b(e)}finally{this.revealing=!1}}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}headPanel(){const e=this.head,t=this.unitHead,s=e?e.card.unit_id:t?.unit.id??"",a=!!(e?.can.export||t?.can.export),r=n`<sw-segmented size="sm" label=${o("תיק")} data-file-scope .value=${this.scope}
      .options=${[{value:"card",label:J("resident",this.kind),disabled:this.scope==="unit"},{value:"unit",label:o("כל היחידה")}]}
      @change=${l=>{l.detail.value==="unit"&&s&&(window.location.hash=Y("unit",s).slice(1))}}></sw-segmented>`,d=n`<div class="acts">
      ${r}
      ${a?n`<button type="button" class="pill" data-file-export ?disabled=${this.exporting} @click=${()=>void this.exportNow()}>
        <sw-icon name="download" size="16"></sw-icon><span class="lb">${o("ייצוא לקובץ")}</span></button>`:c}
      <a class="pill" data-file-back href="#/tenants/residents"><sw-icon name="chevron" size="16"></sw-icon><span class="lb">${o("חזרה לדיירים")}</span></a>
    </div>`;if(e){const l=e.card;return n`<section class="panel fhead" data-file-head="card">
        <sw-avatar decorative name=${l.name} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name title=${l.name}>${l.name}</span><span class="tag">${H()[l.role]}</span>
            ${e.level!=="full"?n`<span class="tag warn" data-file-level=${e.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{unit} · {floor} · {building}",{unit:E(l),floor:l.floor_name,building:l.building_name})}</span>
            ${l.phone_masked?n`<span>${o("נייד")} <span class="ph" data-file-phone>${l.phone_masked}</span></span>`:c}
            <span>${o("אפליקציה")}: ${l.app.state==="paired"?o("מחוברת"):l.app.state==="link_sent"?o("קישור נשלח"):o("לא מחוברת")}</span>
            ${l.wa_consent?n`<span>${o("וואטסאפ")}: ${he()[l.wa_consent]}</span>`:c}
          </div>
        </div>
        ${d}
      </section>`}return t?n`<section class="panel fhead" data-file-head="unit">
        <sw-avatar decorative name=${t.unit.label} size="44"></sw-avatar>
        <div class="who">
          <h2><span class="nm" data-file-name>${o("תיק {unit}",{unit:E(t.unit)})}</span>
            ${t.level!=="full"?n`<span class="tag warn" data-file-level=${t.level}>${o("תצוגת ועד")}</span>`:c}</h2>
          <div class="meta">
            <span>${o("{floor} · {building}",{floor:t.unit.floor_name,building:t.unit.building_name})}</span>
            <span data-file-residents>${Ze(t.residents.length,t.unit,t.kind)}</span>
            ${t.former?n`<span>${o("{n} דיירים לשעבר",{n:t.former})}</span>`:c}
          </div>
          <div class="people-narrow">${t.residents.map(l=>n`<a class="pill mini" data-file-resident=${l.id} href=${Y("card",l.id)}>${l.name}</a>`)}</div>
        </div>
        ${d}
      </section>`:c}tabs(){const e=Js(),t=this.parts.map(s=>({id:s.id,label:e[s.id],...s.id!=="access"&&s.id!=="details"?{pill:s.count}:{},attrs:{"data-part-tab":s.id}}));return n`<sw-tabs class="tabs-wide" variant="underline-compact" controlled data-file-tabs .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>
      <sw-tabs class="tabs-narrow" variant="dropdown" block controlled data-file-tabs-narrow .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>`}pager(){if(!this.lists.paged)return c;const e=this.rows?.part===this.tab?this.rows:null,t=Math.max(1,this.per),s=e?.total??0,a=me(s,t),{from:r,to:d}=Vs(this.page,t,s);return n`<div class="pagerow" data-file-pager>
      <span class="muted span" data-file-span>${s?o("{from}–{to} מתוך {total}",{from:r,to:d,total:s}):""}</span>
      ${a>1?n`<sw-pager .page=${Math.min(this.page,a)} .pages=${a} @page-change=${l=>this.turn(l.detail.page)}></sw-pager>`:c}
    </div>`}list(e){const t=this.rows,s=this.rowsError?n`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:!t||t.part!==this.tab?c:t.rows.length?t.rows.map(a=>this.rowOf(a)):n`<sw-state-panel icon=${ri[this.tab]} state="empty" compact quiet heading=${e} data-file-empty></sw-state-panel>`;return n`<div class="rows" data-file-rows>${s}</div>${this.pager()}`}whose(e){return this.scope==="unit"&&e.card_name?n` <span class="by">· ${e.card_name}</span>`:c}rowOf(e){switch(this.tab){case"inquiries":{const t=e.ticket;return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="inbox" size="18"></sw-icon>
          <div class="tx"><b>${e.subject}${this.whose(e)}</b><small>${si()[e.addressed_to??""]??""} · ${F(e.at)}</small></div>
          <span class="end">${t?n`<span class="tag acc" data-ticket=${t.number}>${o("קריאה {n}",{n:t.number})}${t.status?` · ${t.status}`:""}</span>`:c}
            <span class="tag ${fe(e.state)}">${ve(e.state)}</span></span></div>`}case"payments":return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="case" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${e.unit_label?n`<span data-row-unit>${E(e)}</span> · `:c}${e.period} · ${o("לתשלום עד {d}",{d:F(e.due_date)})}${e.means?` · ${ti()[e.means]??""}`:""}</small></div>
          <span class="end"><span class="num">${Ks(e.amount_minor)} ${e.currency==="ILS"?"₪":e.currency??""}</span>
            <span class="tag ${fe(e.state)}">${ve(e.state)}</span></span></div>`;case"messages":{const t=e.read_at?"read":e.delivered_at?"delivered":"";return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="mail" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${F(e.at)}${e.read_at?` · ${o("נקראה {d}",{d:F(e.read_at)})}`:e.delivered_at?` · ${o("התקבלה {d}",{d:F(e.delivered_at)})}`:""}</small></div>
          <span class="end">${e.urgent?n`<span class="tag bad">${o("דחופה")}</span>`:c}
            <span class="tag ${fe(t||e.state)}">${ve(t||e.state)}</span></span></div>`}default:return this.eventRow(e)}}eventRow(e){const t=e.actor_kind==="user"?e.actor_name||o("משתמש"):e.actor_kind==="resident"?J("resident",this.kind):o("המערכת"),s=Xs(e.detail),a=o("←"),r=s.map(m=>m.bare?ne(m.field):`${ne(m.field)}: ${m.from||"—"} ${a} ${m.to||"—"}`).join(" · "),d=s.map((m,u)=>n`${u?" · ":""}${m.bare?ne(m.field):n`${ne(m.field)}: <bdi>${m.from||"—"}</bdi> ${a} <bdi>${m.to||"—"}</bdi>`}`),l=e.about?`: ${e.about}`:"";return n`<div class="well item" data-file-row=${e.id} data-action=${e.action??""} data-actor=${e.actor_kind??""}>
      <sw-icon class="ic" name=${e.sensitive?"eye":e.actor_kind==="resident"?"user":e.actor_kind==="user"?"users":"system"} size="18"></sw-icon>
      <div class="tx"><b>${ii(e.action)}${l}${this.whose(e)}</b><small title=${r}>${r?n`<span class="who-n">${t} · </span>${d}`:t}</small></div>
      <span class="end"><span class="tag ${e.actor_kind==="user"?"acc":""}" data-actor-tag>${t}</span><span class="when">${F(e.at)}</span></span></div>`}details(){const t=!!this.rows?.limited,s=this.scope==="card"?n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("פרטים")}</h3>
          ${this.detail?n`<tenants-resident-card .card=${this.detail} ?seesPhones=${!!this.head?.can.reveal_phone}></tenants-resident-card>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>`:n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("הדיירים ביחידה")}</h3>
          <div class="list">${(this.unitHead?.residents??[]).slice(0,re).map(a=>this.residentLink(a))}</div></div>`;return n`<sw-segmented class="dview" block size="sm" label=${o("תצוגה")} .value=${this.detailsView}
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
            .options=${Hs.map(e=>({value:e,label:e==="resident"?J("resident",this.kind):Ys()[e]}))}
            @change=${e=>this.setWho(e.detail.value)}></sw-segmented>
          <span class="muted">${o("הפעולות של הדייר ושל ההנהלה")}</span></div>
          ${this.list(o("אין פעולות רשומות"))}`;case"inquiries":return n`${this.head?.tickets_on??this.unitHead?.tickets_on?c:n`<p class="muted" data-tickets-off>${o("מודול הקריאות כבוי: מוצגות הפניות בלבד.")}</p>`}
          ${this.list(o("אין פניות"))}`;case"payments":return this.list(o("אין דרישות תשלום"));case"messages":return this.list(o("אין הודעות"))}}residentLink(e){const t=this.scope==="card"&&e.id===this.subjectId;return n`<a class="well" data-file-resident=${e.id} href=${Y("card",e.id)} aria-current=${t?"true":"false"}>
      <sw-avatar decorative name=${e.name} size="28"></sw-avatar>
      <span class="tx"><b>${e.name}</b><small>${H()[e.role]}</small></span></a>`}sidePanel(){const e=this.side??[],t=me(e.length,re),s=Math.min(this.sidePage,t),a=this.head?E(this.head.card):E(this.unitHead?.unit);return n`<aside class="panel fside" data-file-side>
      <h3>${o("הדיירים: {unit}",{unit:a})}</h3>
      <div class="list">${this.side?e.slice((s-1)*re,s*re).map(r=>this.residentLink(r)):n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>
      ${t>1?n`<sw-pager .page=${s} .pages=${t} @page-change=${r=>this.sidePage=r.detail.page}></sw-pager>`:c}
      <p class="foot-note">${o("התיק המלא מוצג לחברת הניהול ולמנהל המערכת. ועד הבית רואה רק מה שהותר לו בהגדרות. כל הצגת קוד וכל ייצוא נרשמים ביומן.")}</p>
    </aside>`}render(){return this.gone?n`<sw-state-panel icon="users" state="empty" heading=${o("התיק לא זמין")} hint=${o("הדייר או היחידה לא נמצאו, או שאין לכם הרשאה לראות את התיק.")} data-file-gone
        actionLabel=${o("חזרה לדיירים")} @action=${()=>window.location.hash="/tenants/residents"}></sw-state-panel>`:this.headError?n`<sw-state-panel state="error" heading=${o("התיק לא נטען")} hint=${this.headError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadHead()}></sw-state-panel>`:!this.head&&!this.unitHead?n`<sw-state-panel state="loading"></sw-state-panel>`:n`
      ${this.headPanel()}
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.exportError?n`<div class="err" role="alert" data-export-error>${this.exportError}</div>`:c}
      <div class="fcols">
        <section class="panel fmain" data-file-part=${this.tab}>${this.tabs()}${this.body()}</section>
        ${this.sidePanel()}
      </div>`}};x.styles=[W,Z`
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
  `];P([I()],x.prototype,"scope",2);P([I()],x.prototype,"subjectId",2);P([h()],x.prototype,"head",2);P([h()],x.prototype,"unitHead",2);P([h()],x.prototype,"headError",2);P([h()],x.prototype,"gone",2);P([h()],x.prototype,"tab",2);P([h()],x.prototype,"page",2);P([h()],x.prototype,"who",2);P([h()],x.prototype,"rows",2);P([h()],x.prototype,"rowsError",2);P([h()],x.prototype,"fit",2);P([h()],x.prototype,"detail",2);P([h()],x.prototype,"detailsView",2);P([h()],x.prototype,"side",2);P([h()],x.prototype,"sidePage",2);P([h()],x.prototype,"exporting",2);P([h()],x.prototype,"exportError",2);P([h()],x.prototype,"notice",2);P([h()],x.prototype,"shownCode",2);P([h()],x.prototype,"codeError",2);P([h()],x.prototype,"revealing",2);x=P([G("tenants-file")],x);function oi(e,{floors:t}){const s=new Map,a=(d,l)=>{const m=s.get(d)??[];m.includes(l)||s.set(d,[...m,l])},r=new Map(t.map(d=>[d.id,d.units]));for(const d of e)for(const l of d.places)if(l.unit_id)a(l.unit_id,d.name);else if(l.floor_id)for(const m of r.get(l.floor_id)??[])a(m.id,d.name);return new Map([...s].map(([d,l])=>[d,l.length>1?os("{a} ועוד {n}",{a:l[0]??"",n:l.length-1}):l[0]??""]))}const li=async e=>oi((await rs()).items,e);var di=Object.defineProperty,ci=Object.getOwnPropertyDescriptor,w=(e,t,s,a)=>{for(var r=a>1?void 0:a?ci(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(a?l(t,s,r):l(r))||r);return a&&r&&di(t,s,r),r};const hi=12,Me=7,pi=6,Ue=4,ui=300;let g=class extends ee{constructor(){super(...arguments),this.route=null,this.summary=null,this.loadError="",this.off=!1,this.buildingId="",this.structure=null,this.overview=null,this.customerNames=new Map,this.buildingError="",this.openFloor="",this.unitId="",this.treePage=1,this.treeFit=-1,this.floorPage=1,this.filters=ue,this.searchText="",this.listPage=1,this.list=null,this.listError="",this.unitCards=null,this.unitError="",this.peoplePage=1,this.cardId="",this.card=null,this.cardError="",this.step="building",this.editorOpen=!1,this.editorCard=null,this.moving=null,this.moveTo="",this.moveError="",this.addingUnit=null,this.addUnitTo="",this.addUnitError="",this.filtersOpen=!1,this.notice="",this.lists=new we(this,()=>{this.treePage=1,this.floorPage=1,this.peoplePage=1,this.listPage=1,this.loadList()}),this.searchTimer=0,this.noticeTimer=0,this.treeRo=null,this.treeSeen=null,this.treeFrame=0,this.seq={building:0,list:0,unit:0,card:0},this.missed="",this.askedCard="",this.follow=!1}connectedCallback(){super.connectedCallback(),this.loadSummary()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.searchTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.treeFrame),this.treeRo?.disconnect(),this.treeRo=null,this.treeSeen=null}updated(){const e=this.renderRoot.querySelector("[data-tenants-tree]");e!==this.treeSeen&&(this.treeRo?.disconnect(),this.treeSeen=e,e&&(this.treeRo??=new ResizeObserver(()=>this.measureTree()),this.treeRo.observe(e))),cancelAnimationFrame(this.treeFrame),e&&(this.treeFrame=requestAnimationFrame(()=>this.measureTree()))}measureTree(){const e=this.renderRoot.querySelector("[data-tenants-tree]"),t=e?.querySelector("sw-place-tree"),s=t?.shadowRoot?.querySelectorAll(".line");if(!this.lists.paged||!e||!t||!e.offsetParent||!s||s.length<2)return;const a=getComputedStyle(e),r=t.shadowRoot?.querySelector("nav"),d=t.getBoundingClientRect().top,l=s[0].getBoundingClientRect(),m=s[1].getBoundingClientRect(),u=m.top-l.top,f=e.querySelector(".tree-pager"),_=Tt({room:e.clientHeight-parseFloat(a.paddingTop)-parseFloat(a.paddingBottom),chrome:l.top-d+(r?parseFloat(getComputedStyle(r).paddingBottom):0),step:u,gap:m.top-l.bottom,pager:f?f.getBoundingClientRect().height+(parseFloat(a.rowGap)||0):u},Ie({...this.treeInput(),perPage:0,page:1}).rows.length-1);u>0&&_!==this.treeFit&&(this.treeFit=_,this.treePage=this.treePageNow())}async loadSummary(){this.loadError="",this.off=!1;try{const e=await ts();this.summary=e;const t=A()?this.route?.params.get("building"):null,s=(e.buildings.find(a=>a.id===t)??e.buildings[0])?.id??"";s&&!e.buildings.some(a=>a.id===this.buildingId)?await this.pickBuilding(s,!0):await this.openAsked()}catch(e){e instanceof N&&e.status===404?this.off=!0:this.loadError=b(e)}}async openAsked(){const e=A()?this.route?.params:void 0;if(!e||!this.summary)return;const t=e.get("building")??"";e.get("unit")&&t!==this.buildingId&&this.summary.buildings.some(s=>s.id===t)?await this.pickBuilding(t,!0):this.structure?await this.pickAsked():this.follow=!0}async pickAsked(){const e=A()?this.route?.params:void 0,t=e?.get("unit")??"",s=e?.get("building")??"",a=!s||!!this.summary?.buildings.some(r=>r.id===s);return!e||!t&&a?!1:(a&&X(this.structure,t)?await this.pickUnit(t,{cardId:e.get("card")??"",asked:!0}):(this.seq.unit++,this.seq.card++,this.unitId=this.cardId=this.unitError=this.cardError="",this.unitCards=null,this.card=null,this.missed="unit",this.step="unit"),!0)}willUpdate(e){e.has("route")&&this.summary&&this.openAsked()}async pickBuilding(e,t=!1){const s=++this.seq.building;this.seq.unit++,this.seq.card++,this.follow=t,this.buildingId=e,this.missed="",this.cardError="",this.structure=null,this.overview=null,this.customerNames=new Map,this.buildingError="",this.unitId="",this.openFloor="",this.unitCards=null,this.card=null,this.cardId="",this.filters=ue,this.searchText="",this.list=null,this.treePage=this.floorPage=this.listPage=1;try{const[a,r]=await Promise.all([Oe(e),Ce(e)]);if(s!==this.seq.building)return;this.structure=a,this.overview=r,this.nameUnits();const d=D(a);if(this.follow&&await this.pickAsked()){s===this.seq.building&&(this.openFloor||=d[0]?.id??"");return}const l=V(r.units),m=d.flatMap(u=>u.units).find(u=>(l.get(u.id)?.cards??0)>0);this.openFloor=m?.floor_id??d[0]?.id??"",m&&await this.pickUnit(m.id,{step:!1}),this.treePage=this.treePageNow()}catch(a){s===this.seq.building&&(this.buildingError=b(a))}}async refreshBuilding(){const e=this.buildingId;if(e)try{const[t,s]=await Promise.all([Oe(e),Ce(e)]);if(e!==this.buildingId)return;this.structure=t,this.overview=s,this.nameUnits()}catch{}}async nameUnits(){const{structure:e}=this;if(!A()||!e)return;const t=await li(e).catch(()=>new Map);e===this.structure&&(this.customerNames=t)}async loadList(){if(!this.buildingId||!ae(this.filters)){this.list=null,this.listError="";return}const e=++this.seq.list,t=le(this.lists.paged,Me,100);try{const s=await Ht(this.buildingId,Pt(this.filters,this.lists.paged?this.listPage:1,t));if(e!==this.seq.list)return;this.list=s,this.listError=""}catch(s){e===this.seq.list&&(this.listError=b(s))}}async pickUnit(e,t={}){const s=++this.seq.unit;this.seq.card++,A()&&ge(()=>import("./unit-strip-i6pxiYbi.js"),__vite__mapDeps([0]),import.meta.url),this.unitId=e,this.openFloor=zt(this.structure,e)||this.openFloor,this.treePage=this.treePageNow(),this.unitCards=null,this.unitError="",this.cardError="",this.missed="",this.askedCard=t.asked&&t.cardId||"",this.peoplePage=1,this.card=null,this.cardId="",t.step!==!1&&(this.step="unit");try{const a=await Qe(e);if(s!==this.seq.unit)return;if(this.unitCards=a,this.askedCard&&!a.cards.some(d=>d.id===this.askedCard)){this.missed="card";return}const r=t.cardId&&a.cards.some(d=>d.id===t.cardId)?t.cardId:a.cards[0]?.id??"";if(r){const d=a.cards.findIndex(l=>l.id===r);this.peoplePage=this.lists.paged?Math.floor(d/Ue)+1:1,await this.pickCard(r)}}catch(a){s===this.seq.unit&&(this.unitError=b(a))}}async pickCard(e){const t=++this.seq.card;this.missed="",this.cardId=e,this.cardError="";try{const s=await Ye(e);t===this.seq.card&&(this.card=s.card)}catch(s){t===this.seq.card&&(this.card=null,this.cardError=b(s))}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}buildingKind(){return this.summary?.buildings.find(e=>e.id===this.buildingId)?.kind}treePageNow(){return It(this.treeInput())}treeInput(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return{buildingId:this.buildingId,buildingName:e?.name??"",structure:this.structure,reach:V(this.overview?.units),people:St(this.overview),openFloor:this.openFloor,selectedUnit:this.unitId,perPage:this.lists.paged?this.treeFit<0?hi:this.treeFit:0,page:this.treePage,unitName:(t,s)=>s?i("{unit} · {n}",{unit:E(t),n:s}):E(t),floorName:t=>t.name}}onTree(e,t){if(e.startsWith("f:")){const s=e.slice(2);this.openFloor=t&&this.openFloor===s?"":s,this.floorPage=1;return}e.startsWith("u:")&&this.pickUnit(e.slice(2))}setFilters(e){this.filters={...this.filters,...e},this.listPage=1,this.loadList()}onSearch(e){this.searchText=e,window.clearTimeout(this.searchTimer),this.searchTimer=window.setTimeout(()=>this.setFilters({q:e.trim()}),ui)}clearFilters(){window.clearTimeout(this.searchTimer),this.searchText="",this.filters=ue,this.list=null,this.listPage=1}openEditor(e){this.editorCard=e,this.editorOpen=!0}turned(e){this.refreshBuilding(),this.pickUnit(e,{step:!1})}async onSaved(e){const t=!this.editorCard;this.editorOpen=!1,this.say(t?i("הכרטיס של {name} נוצר.",{name:e.name}):i("השינויים בכרטיס של {name} נשמרו.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1,cardId:e.id}),this.loadList()])}async move(){const e=this.moving;if(!(!e||!this.moveTo)){this.moveError="";try{const t=await Gt(e.id,e.revision,this.moveTo);this.moving=null;const s=X(this.structure,t.card.unit_id);this.say(i("{name} הועבר אל {unit}.",{name:t.card.name,unit:E(s)})),await Promise.all([this.refreshBuilding(),this.pickUnit(t.card.unit_id,{step:!1,cardId:t.card.id}),this.loadList()])}catch(t){const s=t instanceof N?Ke(t.status,t.body.code,t.body.details):null;this.moveError=s?.key==="phone_limit"?i("ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:s.limit??this.overview?.limits.phones_per_unit??0}):s?.key==="phone_taken"?i("המספר של הכרטיס כבר רשום בכרטיס אחר."):s?.key==="card_moved"?i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."):t instanceof N&&t.body.code==="tenants_card_has_units"?this.unitLinkText("has_units",t):b(t)}}}unitLinkText(e,t){return{phone_taken:i("המספר של הכרטיס כבר רשום בכרטיס אחר באותה יחידה."),phone_limit:i("ביחידה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:this.overview?.limits.phones_per_unit??0}),is_home:i("זו יחידת הבית של הכרטיס."),linked:i("היחידה הזו כבר רשומה בכרטיס."),other_building:i("יחידה נוספת חייבת להיות באותו בניין."),vacant:i("יחידה פנויה לא מקבלת דיירים."),full:i("בכרטיס כבר רשום המספר המרבי של יחידות נוספות."),card_moved:i("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."),has_units:i("לכרטיס יש יחידות נוספות בבניין הזה. הסירו אותן לפני מעבר לבניין אחר.")}[e]??b(t)}async addUnit(){const e=this.addingUnit;if(!(!e||!this.addUnitTo)){this.addUnitError="";try{const t=await Wt(e.id,e.revision,this.addUnitTo);this.addingUnit=null;const s=X(this.structure,this.addUnitTo);this.say(i("לכרטיס של {name} נוספה יחידה: {unit}.",{unit:E(s),name:t.card.name})),await Promise.all([this.refreshBuilding(),this.pickCard(t.card.id),this.loadList()])}catch(t){this.addUnitError=this.unitLinkText(t instanceof N?Se(String(t.body.code)):"other",t)}}}async removeUnit(e,t,s){if(await q({heading:i("הסרת יחידה נוספת"),body:i("להסיר את {unit} מהכרטיס של {name}? הכרטיס, יחידת הבית והחיובים שכבר נפתחו לא משתנים.",{unit:s,name:e.name}),confirmLabel:i("הסרה"),danger:!0}))try{await Vt(e.id,e.revision,t),this.say(i("מהכרטיס של {name} הוסרה יחידה: {unit}.",{unit:s,name:e.name}));const r=this.unitId===t?e.unit_id:this.unitId;await Promise.all([this.refreshBuilding(),this.pickUnit(r,{step:!1,cardId:e.id}),this.loadList()])}catch(r){this.say(this.unitLinkText(r instanceof N?Se(String(r.body.code)):"other",r))}}async removeResident(e){const t=i("הכרטיס של {name} יוסר מהיחידה ויופיע ברשימה כדייר לשעבר. הטלפונים שצומדו לכרטיס יתנתקו, ולא יישלחו אליו עוד הודעות.",{name:e.name});if(await q({heading:i("הסרת כרטיס דייר"),body:Xe.has(e.role)?n`<p class="msg" style="margin: 0 0 var(--sw-s-3)">${t}</p>${is(this.buildingKind())}`:t,confirmLabel:i("הסרה"),danger:!0}))try{await Xt(e.id,e.revision),this.say(i("הכרטיס של {name} הוסר.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1}),this.loadList()])}catch(a){this.cardError=b(a)}}kpis(){const e=Ct(this.overview?.counts),t=this.filters,s=(d,l,m,u,f,_)=>{const $=n`<span class="dot"></span><div><b class="num">${m}</b><span class="l">${u}</span></div>`;return _?n`<button type="button" class="kpi" data-kpi=${d} style="--c:${l}" aria-pressed=${f?"true":"false"} @click=${_}>${$}</button>`:n`<div class="kpi" data-kpi=${d} style="--c:${l}">${$}</div>`},a=d=>()=>this.setFilters({channel:t.channel===d?"":d,status:"current"}),r=!!this.overview?.can_manage;return n`<div class="kpis" role="group" aria-label=${i("מספרי הבניין")}>
      ${s("units","var(--sw-unknown)",e.units,i("יחידות"),null)}
      ${s("cards","var(--sw-unknown)",e.cards,i("דיירים כעת"),null)}
      ${s("app","var(--sw-accent)",`${e.appPct}%`,i("עם טלפון מצומד"),t.channel==="app",a("app"))}
      ${r?s("wa","var(--sw-success)",`${e.waPct}%`,i("וואטסאפ בלבד"),t.channel==="wa",a("wa")):c}
      ${s("none","var(--sw-text-3)",e.none,i("ללא ערוץ קשר"),t.channel==="none",a("none"))}
      ${r?s("former","var(--sw-text-3)",e.former,i("דיירים לשעבר"),t.status==="former",()=>this.setFilters({status:t.status==="former"?"current":"former",channel:""})):c}
    </div>`}tree(){const e=Ie(this.treeInput());return n`<section class="panel tree" data-tenants-tree>
      <sw-place-tree class="grow scrollable" heading=${i("קומות ויחידות")} foldLabel=${i("קיפול")} unfoldLabel=${i("פתיחה")} .rows=${e.rows}
        .selected=${this.unitId?`u:${this.unitId}`:`b:${this.buildingId}`}
        @place-select=${t=>this.onTree(t.detail,!1)} @place-toggle=${t=>this.onTree(t.detail,!0)}></sw-place-tree>
      ${e.pages>1?n`<div class="tree-pager"><sw-pager .page=${e.page} .pages=${e.pages} @page-change=${t=>this.treePage=t.detail.page}></sw-pager></div>`:c}
    </section>`}reachText(e,t){return e==="app"?i("טלפון מצומד"):e==="wa"?i("וואטסאפ"):e==="none"?i("ללא ערוץ"):this.customerNames.has(t)?i("אין דיירים"):i("ריקה")}buildingPicker(){const e=this.summary?.buildings??[];if(e.length<2)return c;const t=e.map(s=>({id:s.id,label:s.name,count:s.cards}));return n`<sw-dropdown dd-size="sm" label=${i("בניין")} icon="building" .items=${t} .value=${this.buildingId} data-building-picker
      @change=${s=>void this.pickBuilding(s.detail.id)}></sw-dropdown>`}middle(){const e=this.summary?.buildings.find(f=>f.id===this.buildingId),t=n`<h2><span class="t bn" title=${e?.name??""}>${e?.name??""}</span><span class="sp"></span>${this.buildingPicker()}</h2>`;if(ae(this.filters))return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-results>${t}${this.results()}</section>`;const s=D(this.structure),a=V(this.overview?.units),r=s.find(f=>f.id===this.openFloor)??null,d=r?.units??[],l=le(this.lists.paged,pi,d.length),m=oe(d.length,l),u=Math.min(this.floorPage,m);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-building>
      ${t}
      <div class="mid">
        <tenants-residents-picture .structure=${this.structure} .reach=${a} name=${e?.name??""} selected=${this.unitId} floor=${this.openFloor}
          @unit-pick=${f=>void this.pickUnit(f.detail.id)}
          @floor-pick=${f=>{this.openFloor=f.detail.id,this.floorPage=1,this.treePage=this.treePageNow()}}></tenants-residents-picture>
        ${r?n`<div class="floor" data-floor-list=${r.id}>
          <h3>${i("{floor} · {n} יחידות",{floor:r.name,n:d.length})}</h3>
          <div class="list scrollable grow">
            ${d.slice((u-1)*l,u*l).map(f=>{const _=a.get(f.id),$=_?.reach??"empty",v=f.kind==="vacant"?i("פנויה"):_?.cards?Ze(_.cards,f,this.buildingKind()):J("noResidents",this.buildingKind()),O=this.customerNames.get(f.id);return n`<button type="button" class="well" data-unit-row=${f.id} aria-current=${f.id===this.unitId?"true":"false"} @click=${()=>void this.pickUnit(f.id)}>
                <span class="no" title=${f.label}>${f.label}</span>
                <div class="tx">${O?n`<b data-unit-customer title=${`${O} · ${v}`}>${O}</b>`:n`<b title=${E(f)}>${E(f)}</b>`}
                  <small>${O?E(f):n`<span data-unit-count>${v}</span>`} · ${_?.phones?i("{n} מספרים",{n:_.phones}):i("בלי מספר")}${_?.former?` · ${i("{n} לשעבר",{n:_.former})}`:""}</small></div>
                <span class="tag ${$==="app"?"acc":$==="wa"?"ok":""}">${this.reachText($,f.id)}</span></button>`})}
            ${d.length?c:n`<p class="muted">${i("בקומה הזו אין יחידות.")}</p>`}
          </div>
          ${m>1?n`<sw-pager .page=${u} .pages=${m} @page-change=${f=>this.floorPage=f.detail.page}></sw-pager>`:c}
        </div>`:c}
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${i("טלפון מצומד")}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${i("וואטסאפ בלבד")}</span>
        <span><i class="dash"></i>${i("ללא ערוץ קשר")}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${J("noResidents",this.buildingKind())}</span>
      </div>
    </section>`}results(){if(this.listError)return n`<sw-state-panel state="error" compact heading=${i("הרשימה לא נטענה")} hint=${this.listError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const e=this.list;if(!e)return n`<sw-state-panel state="loading" compact></sw-state-panel>`;const t=this.lists.paged?Me:e.limit,s=this.lists.paged?oe(e.total,t):1,a=!!this.overview?.sees_phones;return e.rows.length?n`<p class="muted" data-results-count>${ss(e.people,e.businesses,this.buildingKind())}${!this.lists.paged&&e.total>e.rows.length?` · ${i("מוצגים {m} הראשונים",{m:new Set(e.rows.map(r=>r.id)).size})}`:""}</p>
      <div class="rows scrollable" role="list" aria-label=${i("תוצאות")}>
        ${e.rows.map(r=>this.resultRow(r,a))}
      </div>
      ${s>1?n`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${s}
        @page-change=${r=>{this.listPage=r.detail.page,this.loadList()}}></sw-pager></div>`:c}`:n`<sw-state-panel icon="search" state="empty" compact heading=${i("אין כרטיסים שמתאימים")} hint=${i("נסו מילה אחרת, או נקו את הסינון.")}
        actionLabel=${i("ניקוי הסינון")} @action=${()=>this.clearFilters()} data-no-results></sw-state-panel>`}resultRow(e,t){const s=e.name||i("כרטיס שנמחק"),a=Ve(e,t),r=i("{unit} · {floor}",{unit:E(e),floor:e.floor_name}),d=n`<sw-avatar decorative name=${s} size="28"></sw-avatar>
      <div class="tx"><b title=${s}>${s}</b><small>${r} · ${H()[e.role]}</small></div>
      <span class="tags">
        ${a.kind==="masked"?n`<span class="ph num">${a.text}</span>`:c}
        ${e.removed?c:n`<span class="tag ${e.channel==="app"?"acc":e.channel==="wa"?"ok":""}">${Re()[e.channel]}</span>`}
        ${e.status!=="current"?n`<span class="tag ${e.status==="former"?"bad":"warn"}">${de()[e.status]}</span>`:c}
        ${e.extra_unit?n`<span class="tag" data-extra-row>${i("יחידה נוספת")}</span>`:c}
      </span>`;return e.removed?n`<div class="well" role="listitem" data-result=${e.id} data-removed>${d}</div>`:n`<div role="listitem"><button type="button" class="well" data-result=${e.id} ?data-extra-unit=${!!e.extra_unit} aria-current=${e.id===this.cardId&&(!e.extra_unit||e.unit_id===this.unitId)?"true":"false"}
          @click=${()=>void this.pickUnit(e.unit_id,{cardId:e.id})}>${d}</button></div>`}unitPanel(){const e=this.unitId?X(this.structure,this.unitId):null,t=this.summary?.buildings.find(v=>v.id===this.buildingId),s=this.overview,a=!!s?.can_manage;if(!e)return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit="">
        ${this.missed==="unit"?n`<sw-state-panel icon="building" state="empty" quiet data-link-missed="unit" heading=${i("היחידה שבקישור לא נמצאה")} hint=${i("בחרו יחידה")}></sw-state-panel>`:n`<sw-state-panel icon="building" state="empty" quiet heading=${i("בחרו יחידה")} hint=${i("בתמונת הבניין, ברשימת הקומה או בעץ.")}></sw-state-panel>`}</section>`;const r=this.structure?.floors.find(v=>v.id===e.floor_id),d=V(s?.units).get(e.id),l=s?.limits.phones_per_unit??0,m=d?.phones??0,u=this.unitCards?.cards??[],f=le(this.lists.paged,Ue,u.length),_=oe(u.length,f),$=Math.min(this.peoplePage,_);return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit=${e.id}>
      <h2><span class="t" title=${E(e)}>${E(e)}</span><small title=${`${r?.name??""} · ${t?.name??""}`}>${r?.name??""} · ${t?.name??""}</small><span class="sp"></span>
        <span class="tag ${l&&m>=l?"warn":""}" data-unit-phones title=${l&&m>=l?i("היחידה הגיעה למגבלת המספרים"):i("מספרי טלפון שונים ביחידה, מתוך המגבלה של הבניין")}>${i("{used}/{limit} מספרים",{used:m,limit:l})}</span>
        ${this.opensFiles()?n`<a class="pill mini" data-open-unit-file href=${Y("unit",e.id)} title=${i("תיק היחידה")}><sw-icon name="case" size="15"></sw-icon><span class="lb">${i("תיק היחידה")}</span></a>`:c}
        ${a?n`<button type="button" class="pill mini" data-add-to-unit @click=${()=>this.openEditor(null)}><sw-icon name="plus" size="15"></sw-icon><span class="lb">${i("דייר ליחידה")}</span></button>`:c}</h2>
      ${A()?n`<customer-unit-strip unitId=${e.id} .hrefOf=${as} @customer-turned=${()=>this.turned(e.id)}></customer-unit-strip>`:c}
      ${this.unitError?n`<sw-state-panel state="error" compact heading=${i("היחידה לא נטענה")} hint=${this.unitError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickUnit(e.id,{step:!1,cardId:this.askedCard,asked:!!this.askedCard})}></sw-state-panel>`:this.unitCards?u.length?n`<div class="unit-top">
            <div class="people scrollable" role="group" aria-label=${i("הדיירים ביחידה")}>
              ${u.slice(($-1)*f,$*f).map(v=>n`<button type="button" class="pill who" data-person=${v.id} aria-current=${v.id===this.cardId?"true":"false"} title=${v.name}
                ?data-extra-unit=${!!v.extra_unit} @click=${()=>void this.pickCard(v.id)}><sw-avatar decorative name=${v.name} size="24"></sw-avatar><span>${v.name}</span>${v.extra_unit?n`<sw-icon name="link" size="13" title=${i("יחידה נוספת")}></sw-icon>`:c}</button>`)}
            </div>
            ${_>1?n`<sw-pager .page=${$} .pages=${_} @page-change=${v=>this.peoplePage=v.detail.page}></sw-pager>`:c}
          </div>
          ${this.cardError?n`<sw-state-panel state="error" compact heading=${i("הכרטיס לא נטען")} hint=${this.cardError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickCard(this.cardId)}></sw-state-panel>`:this.card?n`<tenants-resident-card .card=${this.card} ?seesPhones=${!!s?.sees_phones} ?canManage=${a} fileHref=${this.opensFiles()?Y("card",this.card.id):""}
                contextUnitId=${e.id}
                @card-unit-add=${()=>{this.addingUnit=this.card,this.addUnitTo="",this.addUnitError=""}}
                @card-unit-remove=${v=>void this.removeUnit(v.detail.card,v.detail.unitId,v.detail.unit)}
                @card-edit=${()=>this.openEditor(this.card)} @card-move=${()=>{this.moving=this.card,this.moveTo="",this.moveError=""}}
                @card-remove=${()=>this.card&&void this.removeResident(this.card)} @card-changed=${()=>void Promise.all([this.refreshBuilding(),this.pickCard(this.cardId)])}></tenants-resident-card>`:this.missedCard()||n`<sw-state-panel state="loading" compact></sw-state-panel>`}`:n`${this.missedCard()}<div class="well" data-empty-unit><div class="tx"><b>${e.kind==="vacant"?i("היחידה מסומנת כפנויה"):this.customerNames.has(e.id)?i("אין דיירים"):i("היחידה ריקה")}</b>
            <small>${a?i("אין כרטיסי דייר. הוסיפו דייר כדי שיקבל הודעות ויוכל להתחבר לאפליקציה."):i("אין כרטיסי דייר.")}</small></div></div>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </section>`}missedCard(){return this.missed==="card"?n`<sw-state-panel icon="users" state="empty" compact data-link-missed="card" heading=${i("הדייר שבקישור כבר לא רשום ביחידה הזאת")}></sw-state-panel>`:""}filtersDialog(){if(!this.filtersOpen)return c;const e=this.filters,t=[{id:"",label:i("כל התפקידים")},{id:"committee_any",label:i("כל חברי הוועד")},...Je.map(l=>({id:l,label:H()[l]}))],s=[{id:"",label:i("כל הקומות")},...D(this.structure).map(l=>({id:l.id,label:l.name}))],a=i("הכול"),r=!!this.overview?.can_manage,d=r?["app","wa","none"]:["app","none"];return n`<sw-dialog open heading=${i("סינון הדיירים")} @close=${()=>this.filtersOpen=!1}>
      <div class="fgrid" data-filters>
        ${r?n`<sw-segmented block label=${i("מצב")} .options=${[{value:"current",label:de().current},{value:"former",label:de().former},{value:"all",label:a}]} .value=${e.status}
          data-filter="status" @change=${l=>this.setFilters({status:l.detail.value})}></sw-segmented>`:c}
        <sw-segmented block label=${i("ערוץ קשר")} .options=${[{value:"",label:a},...d.map(l=>({value:l,label:Re()[l]}))]} .value=${e.channel}
          data-filter="channel" @change=${l=>this.setFilters({channel:l.detail.value})}></sw-segmented>
        ${r?n`<sw-segmented block label=${i("הסכמה לוואטסאפ")} .options=${[{value:"",label:a},...["yes","no","unknown"].map(l=>({value:l,label:he()[l]}))]} .value=${e.consent}
          data-filter="consent" @change=${l=>this.setFilters({consent:l.detail.value})}></sw-segmented>`:c}
        <sw-dropdown block label=${i("תפקיד")} .items=${t} .value=${e.role} data-filter="role" @change=${l=>this.setFilters({role:l.detail.id})}></sw-dropdown>
        <sw-dropdown block label=${i("קומה")} .items=${s} .value=${e.floorId} data-filter="floor" @change=${l=>this.setFilters({floorId:l.detail.id,unitId:""})}></sw-dropdown>
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" ?disabled=${!ae(e)} @click=${()=>this.clearFilters()}>${i("ניקוי")}</button>
        <button type="button" class="pill primary" @click=${()=>this.filtersOpen=!1}>${i("הצגת התוצאות")}</button>
      </div>
    </sw-dialog>`}unitDialog(){const e=this.addingUnit;if(!e)return c;const t=Rt(this.structure,e).map(({floor:s,unit:a})=>({id:a.id,label:E(a),group:s.name}));return n`<sw-dialog open heading=${i("יחידה נוספת ל{name}",{name:e.name})} @close=${()=>this.addingUnit=null}>
      <div class="fgrid" data-unit-dialog>
        <sw-dropdown block label=${i("היחידה")} .items=${t} .value=${this.addUnitTo} placeholder=${i("בחרו יחידה")} @change=${s=>this.addUnitTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("אותו אדם, אותו כרטיס: הודעה תגיע אליו פעם אחת, וכל יחידה תקבל חיוב משלה. המגבלה של מספרים ליחידה נבדקת ביחידה שנבחרה.")}</p>
        ${this.addUnitError?n`<div class="err" role="alert" data-unit-error>${this.addUnitError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.addingUnit=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-unit-save ?disabled=${!this.addUnitTo} @click=${()=>void this.addUnit()}>${i("הוספה")}</button>
      </div>
    </sw-dialog>`}moveDialog(){const e=this.moving;if(!e)return c;const t=D(this.structure).flatMap(s=>s.units.filter(a=>a.id!==e.unit_id).map(a=>({id:a.id,label:E(a),group:s.name})));return n`<sw-dialog open heading=${i("העברת {name} ליחידה אחרת",{name:e.name})} @close=${()=>this.moving=null}>
      <div class="fgrid" data-move-dialog>
        <sw-dropdown block label=${i("היחידה החדשה")} .items=${t} .value=${this.moveTo} placeholder=${i("בחרו יחידה")} @change=${s=>this.moveTo=s.detail.id}></sw-dropdown>
        <p class="muted">${i("המספר, ההסכמה והטלפונים המצומדים עוברים עם הכרטיס. המגבלה של מספרים ליחידה נבדקת ביחידה החדשה.")}</p>
        <p class="muted" data-move-start>${i("אם תאריך המגורים מוקדם יותר, הוא יהיה יום ההעברה: הדייר לא יראה תשלומים של מי שגר ביחידה לפניו.")}</p>
        ${this.moveError?n`<div class="err" role="alert" data-move-error>${this.moveError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.moving=null}>${i("ביטול")}</button>
        <button type="button" class="pill primary" data-move-save ?disabled=${!this.moveTo} @click=${()=>void this.move()}>${i("העברה")}</button>
      </div>
    </sw-dialog>`}opensFiles(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return!!(this.summary?.can.file||e?.committee)}render(){const e=Gs(this.route?.segments);if(e)return n`<tenants-file .scope=${e.scope} .subjectId=${e.id}></tenants-file>`;const t=A()?ns(this.route?.segments):"";if(t)return ge(()=>import("./card-page-rl-06na2.js"),__vite__mapDeps([0]),import.meta.url),n`<customer-card-page customerId=${t} back="#/tenants/residents"></customer-card-page>`;if(this.off)return n`<sw-state-panel icon="users" state="empty" heading=${i("ניהול הדיירים לא פעיל")} hint=${i("המודול כבוי במערכת הזו, או שאין לכם הרשאה לראות דיירים.")} data-tenants-off></sw-state-panel>`;if(this.loadError)return n`<sw-state-panel state="error" heading=${i("הדיירים לא נטענו")} hint=${this.loadError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.loadSummary()}></sw-state-panel>`;const s=this.summary;if(!s)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!s.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${i("אין בניינים להצגה")} hint=${i("אין בניין באתר שמותר לכם לראות בו דיירים, או שעוד לא הוגדרו בניינים בעץ המבנה של האתר.")} data-no-buildings></sw-state-panel>`;const a=s.buildings.find(u=>u.id===this.buildingId),r=this.overview,d=Ot(this.filters),l=r?.sees_phones?i("חיפוש לפי שם, יחידה או מספר טלפון"):i("חיפוש לפי שם או יחידה"),m=this.unitId?X(this.structure,this.unitId):null;return n`
      <div class="bar">
        <sw-field type="search" .value=${this.searchText} placeholder=${l} label=${i("חיפוש דיירים")} data-search
          @input=${u=>this.onSearch(u.target.value)} @search-clear=${()=>this.onSearch("")}></sw-field>
        <button type="button" class="pill" data-open-filters aria-haspopup="dialog" aria-label=${d?`${i("סינון")} ${d}`:i("סינון")} title=${i("סינון")} @click=${()=>this.filtersOpen=!0}>
          <sw-icon name="filter" size="16"></sw-icon><span class="filters-lb">${i("סינון")}</span>${d?n`<span class="tag acc num" data-filter-count>${d}</span>`:c}</button>
        ${ae(this.filters)?n`<button type="button" class="pill" data-clear-filters @click=${()=>this.clearFilters()}><sw-icon name="close" size="15"></sw-icon>${i("ניקוי")}</button>`:c}
        <span class="sp"></span>
        ${r?.can_manage?n`<tenants-invite-key buildingId=${this.buildingId} unitId=${this.unitId} .structure=${this.structure}></tenants-invite-key>`:c}
        ${r?.can_manage?n`<button type="button" class="pill primary" data-new-card ?disabled=${!m} aria-label=${i("כרטיס דייר חדש")} title=${m?i("כרטיס דייר חדש"):i("בחרו יחידה קודם")} @click=${()=>this.openEditor(null)}>
          <sw-icon name="plus" size="16"></sw-icon><span class="lb">${i("כרטיס דייר חדש")}</span></button>`:c}
      </div>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${i("תצוגה")} .options=${[{value:"building",label:i("הבניין")},{value:"unit",label:i("היחידה")}]} .value=${this.step}
        @change=${u=>this.step=u.detail.value}></sw-segmented>
      ${this.buildingError?n`<sw-state-panel state="error" heading=${i("הבניין לא נטען")} hint=${this.buildingError} actionLabel=${i("לנסות שוב")} @action=${()=>void this.pickBuilding(this.buildingId,!0)}></sw-state-panel>`:this.structure?n`<div class="cols">${this.tree()}${this.middle()}${this.unitPanel()}</div>`:n`<sw-state-panel state="loading"></sw-state-panel>`}
      <tenants-resident-editor .open=${this.editorOpen} .card=${this.editorCard} unitId=${this.editorCard?.unit_id??this.unitId}
        unitName=${m?i("{unit} · {building}",{unit:E(m),building:a?.name??""}):""}
        .unitPhones=${V(r?.units).get(this.editorCard?.unit_id??this.unitId)?.phones??0} .limit=${r?.limits.phones_per_unit??0}
        @close=${()=>this.editorOpen=!1} @saved=${u=>void this.onSaved(u.detail.card)} @customer-turned=${()=>this.turned(this.unitId)}></tenants-resident-editor>
      ${this.filtersDialog()}
      ${this.moveDialog()}
      ${this.unitDialog()}`}};g.styles=[W,Z`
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
  `];w([I({attribute:!1})],g.prototype,"route",2);w([h()],g.prototype,"summary",2);w([h()],g.prototype,"loadError",2);w([h()],g.prototype,"off",2);w([h()],g.prototype,"buildingId",2);w([h()],g.prototype,"structure",2);w([h()],g.prototype,"overview",2);w([h()],g.prototype,"customerNames",2);w([h()],g.prototype,"buildingError",2);w([h()],g.prototype,"openFloor",2);w([h()],g.prototype,"unitId",2);w([h()],g.prototype,"treePage",2);w([h()],g.prototype,"treeFit",2);w([h()],g.prototype,"floorPage",2);w([h()],g.prototype,"filters",2);w([h()],g.prototype,"searchText",2);w([h()],g.prototype,"listPage",2);w([h()],g.prototype,"list",2);w([h()],g.prototype,"listError",2);w([h()],g.prototype,"unitCards",2);w([h()],g.prototype,"unitError",2);w([h()],g.prototype,"peoplePage",2);w([h()],g.prototype,"cardId",2);w([h()],g.prototype,"card",2);w([h()],g.prototype,"cardError",2);w([h()],g.prototype,"step",2);w([h()],g.prototype,"editorOpen",2);w([h()],g.prototype,"editorCard",2);w([h()],g.prototype,"moving",2);w([h()],g.prototype,"moveTo",2);w([h()],g.prototype,"moveError",2);w([h()],g.prototype,"addingUnit",2);w([h()],g.prototype,"addUnitTo",2);w([h()],g.prototype,"addUnitError",2);w([h()],g.prototype,"filtersOpen",2);w([h()],g.prototype,"notice",2);w([h()],g.prototype,"missed",2);g=w([G("tenants-residents")],g);export{g as TenantsResidents};
