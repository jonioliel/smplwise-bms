import{cx as we,bb as ge,n as B,E as b,a as H,b as n,A as c,q,o as p,z as y,an as Xe,c as R,be as L,cb as E,J as O,cd as $e,cc as ne,bo as Ge,M as Ve,eB as Ee,bt as Ke,bs as Ye,bu as Je,G as Qe,aY as Ze,bc as et,BW as F}from"./index-DTknT5tb.js";import"./sw-place-tree-CAVvfNfb.js";import"./sw-pager-CwO9u_4D.js";import{c as N}from"./confirm-dialog-C8vXwoey.js";import{c as tt}from"./architect-request-DWQCs6S4.js";import{r as W}from"./residents-styles-CyMr3_Xt.js";import{q as st}from"./qrcode-CWKHzRGU.js";import{f as it,a as at,B as nt}from"./bytes-QYSxC3WX.js";import{L as be,p as te}from"./long-lists-CwA5aT4Q.js";import{b as Le,c as rt,a as Pe}from"./tenants-E7uWsQ_t.js";import"./sw-logo-art-PLtEZJxU.js";const Ue=["owner","tenant","committee","committee_chair","committee_treasurer","business","other"],ot=new Set(["committee","committee_chair","committee_treasurer"]),lt=["unknown","yes","no"],me=80,fe=1e3,dt=80,ct=2e4,ht={app:"live",wa:"ok",none:"off",empty:null};function M(e){return[...e?.floors??[]].sort((t,s)=>s.level-t.level)}function pt(e,t){return e?.floors.find(s=>s.units.some(i=>i.id===t))?.id??""}function J(e,t){for(const s of e?.floors??[])for(const i of s.units)if(i.id===t)return i;return null}function ve(e){const t=[];let s=0;for(const h of M(e.structure)){const g=h.id===e.openFloor,v=h.units.reduce((w,x)=>w+(e.reach.get(x.id)?.cards??0),0);if(s+=v,t.push({id:`f:${h.id}`,kind:"floor",name:e.floorName(h),depth:0,count:v,dot:null,open:g}),!!g)for(const w of h.units){const x=e.reach.get(w.id);t.push({id:`u:${w.id}`,kind:"area",name:e.unitName(w,x?.cards??0),depth:1,count:x?.cards??0,dot:ht[x?.reach??"empty"]})}}const i={id:`b:${e.buildingId}`,kind:"all",name:e.buildingName,depth:0,count:s,dot:null},r=e.perPage>0?e.perPage:Math.max(1,t.length),d=Math.max(1,Math.ceil(t.length/r)),l=Math.min(Math.max(1,Math.floor(e.page)||1),d);return{rows:[i,...t.slice((l-1)*r,l*r)],page:l,pages:d}}function ut(e,t){if(e.step<=0)return 0;const s=i=>Math.floor((i-e.chrome+e.gap)/e.step);return s(e.room)>=t+1?0:Math.max(1,s(e.room-e.pager)-1)}function mt(e){const t=ve({...e,perPage:0,page:1}).rows.slice(1),s=t.findIndex(d=>d.id===`u:${e.selectedUnit}`),i=s>=0?s:t.findIndex(d=>d.id===`f:${e.openFloor}`),r=e.perPage>0?e.perPage:Math.max(1,t.length);return i<0?1:Math.floor(i/r)+1}function G(e){return new Map((e??[]).map(t=>[t.id,t]))}function ft(e){if(!e)return{units:0,cards:0,appPct:0,waPct:0,none:0,former:0};const t=s=>e.cards>0?Math.round(s/e.cards*100):0;return{units:e.units,cards:e.cards,appPct:t(e.app),waPct:t(e.wa),none:e.none,former:e.former}}const de={q:"",role:"",channel:"",consent:"",status:"current",floorId:"",unitId:""};function Q(e){return!!(e.q.trim()||e.role||e.channel||e.consent||e.status!=="current"||e.floorId||e.unitId)}function vt(e){return[e.role,e.channel,e.consent,e.status!=="current"?e.status:"",e.floorId,e.unitId].filter(Boolean).length}function wt(e,t,s){const i=Math.min(100,Math.max(1,Math.floor(s)||1)),r={offset:(Math.max(1,Math.floor(t)||1)-1)*i,limit:i},d=e.q.trim().slice(0,dt);return d&&(r.q=d),e.role&&(r.role=e.role),e.channel&&(r.channel=e.channel),e.consent&&(r.consent=e.consent),e.status!=="current"&&(r.status=e.status),e.floorId&&(r.floor_id=e.floorId),e.unitId&&(r.unit_id=e.unitId),r}function se(e,t){return Math.max(1,Math.ceil(Math.max(0,e)/Math.max(1,t)))}function gt(e=new Date){const t=e.getFullYear(),s=String(e.getMonth()+1).padStart(2,"0"),i=String(e.getDate()).padStart(2,"0");return`${t}-${s}-${i}`}function $t(e,t){return e.removed||e.lives_until&&e.lives_until<t?"former":e.lives_from&&e.lives_from>t?"incoming":e.lives_until?"leaving":"current"}function Ae(e,t){return t?e.phone_masked?{kind:"masked",text:e.phone_masked}:{kind:"none"}:{kind:"hidden"}}function bt(e){return e.state==="paired"||e.devices>0?{kind:"paired",devices:Math.max(1,e.devices)}:e.state==="link_sent"?{kind:"link_sent",at:e.link_sent_at}:{kind:"none"}}function yt(e){return e.filter(t=>t.state==="active"||t.state==="pending_approval").sort((t,s)=>t.paired_at<s.paired_at?1:t.paired_at>s.paired_at?-1:0)}function Te(e){return{name:e?.name??"",role:e?.role??"tenant",phone:"",clearPhone:!1,lang:e?.lang??"he",wa_consent:e?.wa_consent??"unknown",lives_from:e?.lives_from??"",lives_until:e?.lives_until??"",note:e?.note??""}}const _t=/[\s\-.()‎‏]/g;function xt(e){const t=e.replace(_t,"");return/^(\+|00)?\d{8,15}$/.test(t)}function kt(e){const t={},s=e.name.trim();return s?s.length>me&&(t.name="too_long"):t.name="required",!e.clearPhone&&e.phone.trim()&&!xt(e.phone)&&(t.phone="format"),e.lives_from&&e.lives_until&&e.lives_until<e.lives_from&&(t.lives_until="before_from"),e.note.length>fe&&(t.note="too_long"),t}function Et(e,t,s){const i={unit_id:e,name:t.name.trim(),role:t.role,lang:t.lang,wa_consent:t.wa_consent};return t.phone.trim()&&(i.phone=t.phone.trim()),t.lives_from&&(i.lives_from=t.lives_from),t.lives_until&&(i.lives_until=t.lives_until),t.note.trim()&&(i.note=t.note),i}function ye(e){return e.clearPhone?"":e.phone.trim()?e.phone.trim():null}function Pt(e,t){const s={};t.name.trim()!==e.name&&(s.name=t.name.trim()),t.role!==e.role&&(s.role=t.role),t.lang!==e.lang&&(s.lang=t.lang);const i=ye(t);return i!==null&&(s.phone=i),(t.wa_consent!==e.wa_consent||i!==null&&t.wa_consent!=="unknown")&&(s.wa_consent=t.wa_consent),(t.lives_from||null)!==e.lives_from&&(s.lives_from=t.lives_from||null),(t.lives_until||null)!==e.lives_until&&(s.lives_until=t.lives_until||null),typeof e.note=="string"&&t.note!==e.note&&(s.note=t.note),Object.keys(s).length?{revision:e.revision,...s}:null}function Tt(e,t,s){const i=Math.max(0,e);return{used:i,limit:t,full:s&&i+1>t}}function zt(e,t,s){return e?!!s.phone.trim():!t&&!!ye(s)}function It(e,t){return!e&&ye(t)!==null}function Ct(e,t){const s=new Set([t.unit_id,...(t.extra_units??[]).map(i=>i.unit_id)]);return M(e).flatMap(i=>i.units.filter(r=>!s.has(r.id)&&r.kind!=="vacant").map(r=>({floor:i,unit:r})))}function ze(e){return{tenants_phone_taken:"phone_taken",tenants_phone_limit:"phone_limit",tenants_unit_is_home:"is_home",tenants_unit_linked:"linked",tenants_unit_other_building:"other_building",tenants_unit_vacant:"vacant",tenants_units_full:"full",tenants_card_moved:"card_moved",tenants_card_has_units:"has_units"}[e]??"other"}const St=new Set(["name","phone","role","lives_from","lives_until","note","lang","wa_consent","unit_id"]);function Ne(e,t,s){const i=s??{};if(t==="tenants_phone_taken")return{key:"phone_taken",field:"phone"};if(t==="tenants_phone_limit")return{key:"phone_limit",field:"phone",limit:typeof i.limit=="number"?i.limit:void 0};if(t==="tenants_card_moved")return{key:"card_moved"};if(t==="tenants_unit_moved")return{key:"unit_moved"};if(e===404)return{key:"gone"};if(e===403)return{key:"forbidden"};if(e===422){const r=Array.isArray(i.fields)?i.fields.filter(h=>typeof h=="string"):[],d=Array.isArray(i.problems)?i.problems.map(h=>h&&typeof h=="object"?String(h.field??""):""):[],l=[...r,...d].find(h=>St.has(h));return l?{key:"invalid",field:l}:{key:"invalid"}}return{key:"other"}}function Ie(e){const t=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e??"");return t?`${Number(t[3])}.${Number(t[2])}.${t[1]}`:""}function ce(e){const t=e?Date.parse(e):NaN;if(!Number.isFinite(t))return"";const s=new Date(t);return`${s.getDate()}.${s.getMonth()+1}.${s.getFullYear()}`}const a=we("msg/tenants-residents",ge("en","i18n/msg/tenants-residents","en"));var Ot=Object.defineProperty,Mt=Object.getOwnPropertyDescriptor,X=(e,t,s,i)=>{for(var r=i>1?void 0:i?Mt(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&Ot(t,s,r),r};let j=class extends H{constructor(){super(...arguments),this.structure=null,this.reach=new Map,this.name="",this.selected="",this.floor=""}fire(e,t){this.dispatchEvent(new CustomEvent(e,{detail:{id:t},bubbles:!0,composed:!0}))}reachText(e){return a(e==="app"?"טלפון מצומד":e==="wa"?"וואטסאפ בלבד":e==="none"?"ללא ערוץ קשר":"אין דיירים")}render(){const e=M(this.structure),t=e.reduce((s,i)=>s+i.units.length,0);return e.length?n`<div class="b" role="group" aria-label=${a("תמונת הבניין לפי ערוץ קשר")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${a("{f} קומות · {u} יחידות",{f:e.length,u:t})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${e.map(s=>n`<div class="fl" data-floor=${s.id}>
          <button type="button" class="fno" aria-pressed=${s.id===this.floor?"true":"false"} aria-label=${a("קומה {name}",{name:s.name})} title=${s.name}
            @click=${()=>this.fire("floor-pick",s.id)}>${s.level}</button>
          ${s.units.length?s.units.map(i=>{const r=this.reach.get(i.id)?.reach??"empty";return n`<button type="button" class="u" data-unit=${i.id} data-s=${r} data-kind=${i.kind} aria-current=${i.id===this.selected?"true":"false"}
                  aria-label=${a("יחידה {label}, {floor}, {reach}",{label:i.label,floor:s.name,reach:this.reachText(r)})} title=${`${i.label} · ${this.reachText(r)}`}
                  @click=${()=>this.fire("unit-pick",i.id)}><span>${i.label}</span></button>`}):n`<span class="u" data-s="empty" aria-hidden="true"></span>`}
        </div>`)}
      </div>
      <div class="ground" aria-hidden="true">${a("כניסה")}</div>
    </div>${c}`:n`<p class="none">${a("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`}};j.styles=B`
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
  `;X([b({attribute:!1})],j.prototype,"structure",2);X([b({attribute:!1})],j.prototype,"reach",2);X([b()],j.prototype,"name",2);X([b()],j.prototype,"selected",2);X([b()],j.prototype,"floor",2);j=X([q("tenants-residents-picture")],j);function Rt(e){const t={building_id:e.buildingId,again:e.again};return e.scope==="floor"&&e.floorId&&(t.floor_ids=[e.floorId]),e.scope==="unit"&&e.unitId&&(t.unit_ids=[e.unitId]),t}function Ft(e){return{card_id:e,again:!0}}const Ce=["no_phone","no_consent","marketing_consent","sent_recently","sent_enough"];function Se(e){const t=[...e.cannot].sort((i,r)=>Ce.indexOf(i.reason)-Ce.indexOf(r.reason)),s=t.reduce((i,r)=>i+r.n,0);return{gets:e.gets.length,again:e.again.length,cannot:s,paired:e.paired,recipients:e.recipients,canSend:e.recipients>0&&e.blockers.length===0,confirm:e.recipients>1,reasons:t}}function jt(e,t,s){const i=Math.max(1,Math.ceil(e.length/Math.max(1,s))),r=Math.min(Math.max(1,t),i);return{items:e.slice((r-1)*s,r*s),page:r,pages:i}}function qt(e,t="he"){return it(e,{units:t==="he"?at:nt,minKb:1})}function Lt(e){return(e.match(/.{1,8}/g)??[]).join(" ")}function De(e){const t=st(0,"M");t.addData(e),t.make();const s=t.getModuleCount(),i=4;let r="";for(let d=0;d<s;d++)for(let l=0;l<s;l++)t.isDark(d,l)&&(r+=`M${l+i} ${d+i}h1v1h-1z`);return{d:r,size:s+i*2}}function Ut(e){if(!e)return"";try{const t=new URL(e);return t.protocol==="https:"?t.host:""}catch{return""}}const u=we("msg/tenants-link",ge("en","i18n/msg/tenants-link","en"));var At=Object.defineProperty,Nt=Object.getOwnPropertyDescriptor,P=(e,t,s,i)=>{for(var r=i>1?void 0:i?Nt(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&At(t,s,r),r};const Dt=e=>L(E`tenants/buildings/${e}/link`),Bt=e=>O(E`tenants/buildings/${e}/link/replace`),Ht=e=>O("tenants/link/send/preview",e),Wt=e=>O("tenants/link/send",e),Xt=()=>({no_phone:u("אין מספר טלפון בכרטיס"),no_consent:u("אין הסכמה לקבל הודעות בוואטסאפ"),marketing_consent:u("באתר מסחרי או מעורב צריך הסכמה להודעות שיווק, ואין כזו"),sent_recently:u("הקישור כבר נשלח אליו היום כמספר ההזמנות שנקבע בהגדרות"),sent_enough:u("הקישור נשלח אליו כבר שלוש פעמים. אפשר לשלוח שוב רק מהכרטיס שלו")}),ie=()=>({gate_off:u("הכניסה של הדיירים כבויה בהגדרות. הקישור לא יפתח דבר עד שתופעל."),no_address:u("לאתר אין עדיין כתובת ציבורית (https). אפשר להגדיר אותה בהגדרות הדפים הציבוריים."),no_channel:u("אין מספר וואטסאפ שמשרת את הודעות הדיירים."),no_page:u("דף ההורדה של הדיירים עוד לא מותקן בגרסה הזו, ולכן הקישור עוד לא נשלח.")}),Gt=()=>({no_folder:u("תיקיית ההורדות לא נמצאה."),absent:u("עוד לא הועלתה חבילת אפליקציה לדיירים."),too_large:u("קובץ החבילה גדול מהמותר."),sidecar_invalid:u("קובץ הפרטים שליד החבילה חסר או פגום."),wrong_app_id:u("החבילה אינה אפליקציית הדיירים."),hash_mismatch:u("החבילה אינה תואמת את קובץ הפרטים שלה."),manifest_mismatch:u("פרטי הגרסה בחבילה אינם תואמים את קובץ הפרטים."),unsigned:u("החבילה אינה חתומה."),debug_signed:u("החבילה חתומה במפתח פיתוח, לא במפתח השחרור."),cert_mismatch:u("החבילה חתומה במפתח אחר ממפתח השחרור."),not_release:u("החבילה אינה גרסת שחרור."),no_pin:u("מפתח השחרור של אפליקציית הדיירים עוד לא נרשם בגרסה הזו, ולכן לא מוצעת חבילה."),signer_mismatch:u("חתימות החבילה אינן של מפתח אחד: יותר מחותם אחד, החלפת מפתח, או שחסרה חתימה מסוג v2."),min_sdk:u("החבילה מתאימה גם לגרסאות אנדרואיד ישנות מ־7, ולכן אינה מוצעת."),unreadable:u("אי אפשר לקרוא את קובץ החבילה.")}),Vt=`
@media print {
  html.tl-printing body > *:not(.tl-print-sheet) { display: none !important; }
  html.tl-printing .tl-print-sheet { display: flex !important; }
}
.tl-print-sheet { display: none; flex-direction: column; align-items: center; gap: 8mm; padding: 18mm 14mm; font-family: system-ui, Arial, sans-serif; color: black; text-align: center; }
.tl-print-sheet h1 { font-size: 26pt; margin: 0; }
.tl-print-sheet .tl-sub { font-size: 15pt; margin: 0; }
.tl-print-sheet svg { inline-size: 80mm; block-size: 80mm; }
.tl-print-sheet ol { text-align: start; font-size: 13pt; line-height: 1.5; margin: 0; padding-inline-start: 7mm; max-inline-size: 150mm; }
.tl-print-sheet .tl-note { font-size: 11pt; max-inline-size: 150mm; margin: 0; }
.tl-print-sheet .tl-site { font-size: 14pt; margin: 0; direction: ltr; unicode-bidi: isolate; font-family: ui-monospace, Menlo, Consolas, monospace; }
`;let V=null;function Kt(e,t,s=document){try{V||(V=new CSSStyleSheet,V.replaceSync(Vt)),s.adoptedStyleSheets.includes(V)||(s.adoptedStyleSheets=[...s.adoptedStyleSheets,V])}catch{}s.querySelectorAll(".tl-print-sheet").forEach(le=>le.remove());const i="http://www.w3.org/2000/svg",r=De(t),d=s.createElement("section");d.className="tl-print-sheet",d.setAttribute("data-invite-sheet",""),d.setAttribute("dir",s.documentElement.getAttribute("dir")||"rtl");const l=s.createElement("h1");l.textContent=e;const h=s.createElement("p");h.className="tl-sub",h.textContent=u("אפליקציית הדיירים של הבניין");const g=s.createElementNS(i,"svg");g.setAttribute("viewBox",`0 0 ${r.size} ${r.size}`),g.setAttribute("shape-rendering","crispEdges"),g.setAttribute("role","img"),g.setAttribute("aria-label",u("קוד QR של הקישור"));const v=s.createElementNS(i,"rect");v.setAttribute("width",String(r.size)),v.setAttribute("height",String(r.size)),v.setAttribute("fill","white");const w=s.createElementNS(i,"path");w.setAttribute("d",r.d),w.setAttribute("fill","black"),g.append(v,w);const x=s.createElement("p");x.className="tl-site",x.setAttribute("data-invite-sheet-site",""),x.textContent=Ut(t);const k=s.createElement("ol");for(const le of[u("סורקים את הקוד במצלמת הטלפון. הקוד מוביל לאתר שכתובתו מודפסת מתחתיו."),u("באנדרואיד מורידים ומתקינים את האפליקציה לפי ההוראות בדף. באייפון הדף נפתח בדפדפן."),u("בכניסה מקלידים את מספר הטלפון שרשום אצל ההנהלה ומקבלים קוד חד־פעמי בוואטסאפ.")]){const ke=s.createElement("li");ke.textContent=le,k.append(ke)}const oe=s.createElement("p");oe.className="tl-note",oe.textContent=u("אף אחד מההנהלה לא יבקש מכם את הקוד. אם הקוד הזה הוחלף, הקוד הישן כבר לא פותח דבר."),d.append(l,h,g,x,k,oe),s.body.append(d);const _e=s.documentElement,xe=()=>{_e.classList.remove("tl-printing"),d.remove(),window.removeEventListener("afterprint",xe)};window.addEventListener("afterprint",xe),_e.classList.add("tl-printing"),requestAnimationFrame(()=>window.print())}const Be=B`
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
    .link { grid-template-columns: 1fr; justify-items: center; }
  }
`,Yt=5,Jt=3,Qt=()=>typeof matchMedia=="function"&&matchMedia("(max-width: 45em)").matches?Jt:Yt;class U extends H{constructor(){super(...arguments),this.preview=null,this.previewError="",this.busy=!1,this.done="",this.pages={}}async loadPreview(){this.previewError="",this.done="",this.busy=!0;try{this.preview=await Ht(this.audience()),this.pages={}}catch(t){this.preview=null,this.previewError=y(t)}finally{this.busy=!1}}async send(){const t=this.preview;if(!t)return;const s=Se(t);if(s.canSend&&!(s.confirm&&!await N({heading:u("שליחת הקישור לאפליקציה"),body:u("הקישור יישלח בוואטסאפ אל {n} אנשים. ההודעות יוצאות לאט, לפי חלק הדיירים במספר המשותף (כ־{m} דקות).",{n:s.recipients,m:t.whatsapp.minutes??"—"}),confirmLabel:u("שליחה")}))){this.busy=!0,this.previewError="";try{const i=await Wt({...this.audience(),plan:t.plan});this.done=u("הקישור יצא אל {n} אנשים. הכרטיסים יתעדכנו כשההודעות יישלחו.",{n:i.queued}),this.preview=null,this.dispatchEvent(new CustomEvent("card-changed",{bubbles:!0,composed:!0}))}catch(i){i instanceof R&&i.code==="plan_changed"?(this.previewError=u("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב."),await this.loadPreview(),this.previewError=u("רשימת הנמענים השתנתה מאז הבדיקה. הנה הרשימה המעודכנת - בדקו ושלחו שוב.")):this.previewError=y(i)}finally{this.busy=!1}}}names(t,s){const i=jt(s,this.pages[t]??1,Qt());return n`<ul>${i.items.map(r=>n`<li title=${`${r.name} · ${r.unit}`}>${r.name} · ${r.unit}</li>`)}</ul>
      ${i.pages>1?n`<div class="pg"><sw-pager .page=${i.page} .pages=${i.pages}
          @page-change=${r=>this.pages={...this.pages,[t]:r.detail.page}}></sw-pager></div>`:c}`}previewView(){const t=this.preview;if(!t)return c;const s=Se(t);return n`
      <div class="groups" data-invite-preview>
        <div class="grp" data-group="gets"><h4>${u("יקבלו את הקישור")}<span class="num">${s.gets}</span></h4>${this.names("gets",t.gets)}</div>
        <div class="grp" data-group="again"><h4>${u("קיבלו ולא התקינו")}<span class="num">${s.again}</span></h4>
          <span class="why" data-again-sends=${t.again_sends?"yes":"no"}>${t.again_sends?u("יקבלו אותו שוב"):u("לא יקבלו אותו שוב: השליחה החוזרת כבויה בהגדרות")}</span>${this.names("again",t.again)}</div>
        <div class="grp" data-group="cannot"><h4>${u("לא יכולים לקבל")}<span class="num">${s.cannot}</span></h4>
          ${s.reasons.map(i=>n`<span class="why" data-reason=${i.reason}>${Xt()[i.reason]??i.reason} (${i.n})</span>`)}
          ${this.names("cannot",s.reasons.flatMap(i=>i.people))}</div>
      </div>
      ${s.paired?n`<p class="rel" data-paired>${u("{n} כבר מחוברים לאפליקציה ולא יקבלו את הקישור.",{n:s.paired})}</p>`:c}
      ${t.blockers.map(i=>n`<p class="warn" role="alert" data-blocker=${i}>${ie()[i]??i}</p>`)}
      <div class="row"><span class="sp"></span>
        <button type="button" class="pill primary" data-invite-send ?disabled=${!s.canSend||this.busy} @click=${()=>void this.send()}>
          <sw-icon name="share" size="16"></sw-icon>${s.recipients?u("שליחה אל {n}",{n:s.recipients}):u("אין למי לשלוח")}</button></div>`}}P([p()],U.prototype,"preview",2);P([p()],U.prototype,"previewError",2);P([p()],U.prototype,"busy",2);P([p()],U.prototype,"done",2);P([p()],U.prototype,"pages",2);let I=class extends U{constructor(){super(...arguments),this.buildingId="",this.structure=null,this.unitId="",this.open=!1,this.view=null,this.error="",this.copied=!1,this.scope="building",this.floorId="",this.pickedUnit="",this.tab="link"}audience(){return Rt({scope:this.scope,buildingId:this.buildingId,floorId:this.floorId,unitId:this.pickedUnit,again:!0})}async show(){this.open=!0,this.view=null,this.error="",this.preview=null,this.done="";const e=M(this.structure);this.pickedUnit=this.unitId||"",this.floorId=e.find(t=>t.units.some(s=>s.id===this.unitId))?.id??e[0]?.id??"",this.scope="building",this.tab="link";try{this.view=await Dt(this.buildingId)}catch(t){this.error=y(t)}}async copy(){this.view?.url&&(this.copied=await tt(this.view.url),this.copied&&setTimeout(()=>this.copied=!1,2500))}async replace(){if(await N({heading:u("החלפת הקישור של הבניין"),body:u("הקישור הנוכחי יפסיק לעבוד מיד: גם הודעות שכבר נשלחו וגם דפים מודפסים עם הקוד הישן. הודעות שעוד ממתינות לשליחה מבוטלות. טלפונים שכבר מחוברים ימשיכו לעבוד. אחרי ההחלפה צריך לשלוח ולהדפיס מחדש."),confirmLabel:u("החלפה"),danger:!0})){this.busy=!0;try{this.view=await Bt(this.buildingId),this.done=u("הקישור הוחלף. הקישור הישן כבר לא פותח דבר.")}catch(t){this.error=y(t)}finally{this.busy=!1}}}qr(e){const t=De(e);return n`<svg class="qr" viewBox="0 0 ${t.size} ${t.size}" shape-rendering="crispEdges" role="img" aria-label=${u("קוד QR של הקישור")} data-invite-qr>${Xe`<path d=${t.d} fill="black"></path>`}</svg>`}body(){if(this.error&&!this.view)return n`<p class="err" role="alert" data-invite-error>${this.error}</p>`;const e=this.view;if(!e)return n`<p class="muted">${u("טוען…")}</p>`;const t=e.release,s=M(this.structure),i=s.find(d=>d.id===this.floorId)?.units??[],r=n`<sw-segmented size="sm" block label=${u("הקישור לאפליקציית הדיירים")} data-invite-tabs .value=${this.tab}
      .options=${[{value:"link",label:u("הקישור")},{value:"send",label:u("שליחה לדיירים")}]}
      @change=${d=>this.tab=d.detail.value}></sw-segmented>`;return n`<div class="ivx" data-invite-dialog data-tab=${this.tab}>
      ${r}
      ${this.tab==="link"?n`
      ${e.url?n`<div class="link">${this.qr(e.url)}<div class="ivx">
            <span class="url" data-invite-url title=${e.url}>${e.url}</span>
            <div class="row">
              <button type="button" class="pill" data-invite-copy @click=${()=>void this.copy()}><sw-icon name="copy" size="15"></sw-icon>${this.copied?u("הועתק"):u("העתקה")}</button>
              <button type="button" class="pill" data-invite-print @click=${()=>Kt(e.building.name,e.url)}><sw-icon name="qr" size="15"></sw-icon>${u("דף להדפסה")}</button>
              ${e.can_replace?n`<button type="button" class="pill danger" data-invite-replace ?disabled=${this.busy} @click=${()=>void this.replace()}><sw-icon name="refresh" size="15"></sw-icon>${u("החלפת הקישור")}</button>`:c}
            </div>
            <span class="muted">${u("קישור אחד לבניין. הוא מציג רק את שם הבניין; כדי להיכנס צריך גם את מספר הטלפון הרשום וקוד חד־פעמי.")}</span></div></div>`:n`<p class="warn" role="alert" data-invite-no-address>${ie().no_address}</p>`}
      ${e.gate_on?c:n`<p class="warn" role="alert" data-invite-gate-off>${ie().gate_off}</p>`}
      ${e.page_ready?c:n`<p class="warn" role="alert" data-invite-no-page>${ie().no_page}</p>`}
      <div class="facts" data-invite-counts>
        <div class="fact"><b>${e.counts.cards}</b><small>${u("כרטיסים")}</small></div>
        <div class="fact"><b>${e.counts.paired}</b><small>${u("מחוברים")}</small></div>
        <div class="fact"><b>${e.counts.sent_not_paired}</b><small>${u("קישור נשלח")}</small></div>
        <div class="fact"><b>${e.counts.not_sent}</b><small>${u("קישור לא נשלח")}</small></div>
      </div>
      <div class="rel" data-invite-release=${t.available?"available":t.problem??"none"}>
        ${t.available?n`${u("האפליקציה זמינה להורדה: גרסה {v} · {s}",{v:t.version_name??"",s:qt(t.size??0)})}<br>
              <span class="sha" title="SHA-256">${Lt(t.sha256??"")}</span>`:n`<span class="warn">${u("אנדרואיד: האפליקציה לא מוצעת כרגע להורדה.")} ${Gt()[t.problem??""]??""}</span>
              <span class="muted">${u("באייפון ובמחשב הקישור עובד בדפדפן גם בלי החבילה.")}</span>`}
      </div>
      `:n`
      <div class="row">
        <sw-segmented size="sm" label=${u("למי לשלוח")} data-invite-scope .value=${this.scope}
          .options=${[{value:"building",label:u("כל הבניין")},{value:"floor",label:u("קומה")},{value:"unit",label:u("דירה")}]}
          @change=${d=>{this.scope=d.detail.value,this.preview=null}}></sw-segmented>
        ${this.scope!=="building"?n`<sw-dropdown dd-size="sm" label=${u("קומה")} data-invite-floor .value=${this.floorId}
            .items=${s.map(d=>({id:d.id,label:d.name}))}
            @change=${d=>{this.floorId=d.detail.id,this.pickedUnit="",this.preview=null}}></sw-dropdown>`:c}
        ${this.scope==="unit"?n`<sw-dropdown dd-size="sm" label=${u("דירה")} placeholder=${u("בחרו דירה")} data-invite-unit .value=${this.pickedUnit}
            .items=${i.map(d=>({id:d.id,label:d.label}))}
            @change=${d=>{this.pickedUnit=d.detail.id,this.preview=null}}></sw-dropdown>`:c}
        <span class="sp"></span>
        <button type="button" class="pill" data-invite-check ?disabled=${this.busy||this.scope==="unit"&&!this.pickedUnit} @click=${()=>void this.loadPreview()}>
          <sw-icon name="users" size="15"></sw-icon>${u("מי יקבל?")}</button>
      </div>
      ${this.previewView()}
      `}
      ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
      ${this.error&&this.view?n`<p class="err" role="alert">${this.error}</p>`:c}
      ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}
    </div>`}render(){return n`<button type="button" class="pill" data-invite-open aria-label=${u("קישור לאפליקציה")} title=${u("קישור לאפליקציה")} ?disabled=${!this.buildingId} @click=${()=>void this.show()}>
        <sw-icon name="link" size="16"></sw-icon><span class="lb">${u("קישור לאפליקציה")}</span></button>
      <sw-dialog .open=${this.open} wide heading=${u("הקישור לאפליקציית הדיירים")} subheading=${this.view?.building.name??""}
        @close=${()=>this.open=!1}>${this.open?this.body():c}</sw-dialog>`}};I.styles=[W,Be];P([b()],I.prototype,"buildingId",2);P([b({attribute:!1})],I.prototype,"structure",2);P([b()],I.prototype,"unitId",2);P([p()],I.prototype,"open",2);P([p()],I.prototype,"view",2);P([p()],I.prototype,"error",2);P([p()],I.prototype,"copied",2);P([p()],I.prototype,"scope",2);P([p()],I.prototype,"floorId",2);P([p()],I.prototype,"pickedUnit",2);P([p()],I.prototype,"tab",2);I=P([q("tenants-invite-key")],I);let Y=class extends U{constructor(){super(...arguments),this.card=null,this.open=!1}audience(){return Ft(this.card?.id??"")}show(){this.open=!0,this.preview=null,this.done="",this.loadPreview()}render(){const e=this.card;if(!e||e.app.state==="paired")return n`<span></span>`;const t=!!e.app.link_sent_at;return n`<button type="button" class="pill mini" data-invite-card=${t?"again":"send"} @click=${()=>this.show()}>
        <sw-icon name="share" size="14"></sw-icon>${u(t?"שליחה שוב":"שליחת קישור")}</button>
      <sw-dialog .open=${this.open} heading=${u("שליחת הקישור לאפליקציה")} subheading=${e.name} @close=${()=>this.open=!1}>
        ${this.open?n`<div class="ivx" data-invite-card-dialog>
          ${this.busy&&!this.preview?n`<p class="muted">${u("טוען…")}</p>`:c}
          ${this.previewView()}
          ${this.previewError?n`<p class="err" role="alert" data-invite-error>${this.previewError}</p>`:c}
          ${this.done?n`<p class="rel" role="status" data-invite-done>${this.done}</p>`:c}</div>`:c}
      </sw-dialog>`}};Y.styles=[W,Be];P([b({attribute:!1})],Y.prototype,"card",2);P([p()],Y.prototype,"open",2);Y=P([q("tenants-invite-card")],Y);const Oe=e=>L(E`tenants/buildings/${e}/residents`),Zt=(e,t)=>O(E`tenants/buildings/${e}/cards/search`,t),He=e=>L(E`tenants/cards/${e}`),es=e=>O("tenants/cards",e),ts=(e,t)=>Ge(E`tenants/cards/${e}`,t),ss=(e,t,s)=>O(E`tenants/cards/${e}/move`,{revision:t,unit_id:s}),is=(e,t)=>$e(E`tenants/cards/${e}`+ne({revision:t})),as=(e,t,s)=>O(E`tenants/cards/${e}/units`,{revision:t,unit_id:s}),ns=(e,t,s)=>$e(E`tenants/cards/${e}/units/${s}`+ne({revision:t})),rs=e=>O(E`tenants/cards/${e}/phone/reveal`),os=e=>O(E`tenants/cards/${e}/join-code`),ls={async list(e){const t=await L(E`tenants/cards/${e}/devices`);return Array.isArray(t?.devices)?t.devices.map(s=>({update_available:!1,...s})):[]},async revoke(e){await $e(E`tenants/devices/${e}`)}};let ds=ls;function Me(){return ds}const D=()=>({owner:a("בעל דירה"),tenant:a("שוכר"),committee:a("חבר ועד"),committee_chair:a("יו״ר ועד"),committee_treasurer:a("גזבר ועד"),business:a("עסק"),other:a("אחר")}),re=()=>({unknown:a("לא ידוע"),yes:a("הסכים"),no:a("סירב")}),cs=()=>({app:a("באפליקציה"),import:a("בייבוא"),inbound:a("בהודעה נכנסת"),management:a("בידי ההנהלה")}),ae=()=>({current:a("גר כעת"),incoming:a("נכנס"),leaving:a("עוזב"),former:a("דייר לשעבר")}),Re=()=>({app:a("אפליקציה"),wa:a("וואטסאפ"),none:a("ללא ערוץ")});var hs=Object.defineProperty,ps=Object.getOwnPropertyDescriptor,z=(e,t,s,i)=>{for(var r=i>1?void 0:i?ps(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&hs(t,s,r),r};const us=2;let T=class extends H{constructor(){super(...arguments),this.card=null,this.seesPhones=!1,this.canManage=!1,this.contextUnitId="",this.unitWord="",this.fileHref="",this.shown="",this.revealError="",this.revealing=!1,this.devices=null,this.devicesError="",this.devPage=1,this.busyDevice="",this.joinCode=null,this.joinError="",this.joinBusy=!1,this.joinTimer=0,this.lists=new be(this,()=>this.devPage=1),this.hideTimer=0,this.loadedFor=""}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.hideTimer),window.clearTimeout(this.joinTimer),this.joinCode=null}async makeJoin(e){if(await N({heading:a("קוד חיבור ידני"),body:a("המספר הזה סירב לקבל וואטסאפ, ולכן קוד החיבור לא נשלח אליו. אפשר ליצור קוד חד־פעמי ולמסור אותו לדייר באופן אישי. הקוד יוצג פעם אחת בלבד ויירשם ביומן. הסירוב לוואטסאפ נשאר בתוקף."),confirmLabel:a("יצירת קוד")})){this.joinBusy=!0,this.joinError="";try{const s=await os(e.id);if(this.card?.id!==e.id)return;this.joinCode={card:e.id,code:s.code,minutes:s.minutes},window.clearTimeout(this.joinTimer),this.joinTimer=window.setTimeout(()=>this.joinCode=null,s.minutes*6e4)}catch(s){this.joinError=y(s)}finally{this.joinBusy=!1}}}joinRow(e){if(e.wa_consent!=="no"||!e.phone_masked||!Ve("system.configure"))return c;const t=this.joinCode?.card===e.id?this.joinCode:null,s=t?n`<span class="v ph" data-join-code>${t.code}</span>`:n`<span class="v muted">${a("לדייר שסירב לוואטסאפ")}</span>`,i=t?n`<span class="muted" data-join-valid>${a("בתוקף {n} דקות",{n:t.minutes})}</span>`:n`<button type="button" class="pill mini" data-join-make ?disabled=${this.joinBusy} @click=${()=>void this.makeJoin(e)}><sw-icon name="lock" size="14"></sw-icon>${a("יצירה")}</button>`;return n`<div class="kv" data-join-row><span class="k">${a("קוד חיבור ידני")}</span>${s}${i}</div>
      ${this.joinError?n`<div class="err" role="alert">${this.joinError}</div>`:c}`}willUpdate(e){if(e.has("card")){const t=this.card?`${this.card.id}:${this.card.revision}:${this.card.app.devices}`:"",s=e.get("card");(!s||!this.card||s.id!==this.card.id)&&(this.shown="",this.revealError="",this.devPage=1,window.clearTimeout(this.hideTimer)),t!==this.loadedFor&&(this.loadedFor=t,this.loadDevices())}}fire(e){this.dispatchEvent(new CustomEvent(e,{detail:{card:this.card},bubbles:!0,composed:!0}))}async loadDevices(){const e=this.card;if(this.devicesError="",!e||e.app.devices<=0){this.devices=null;return}try{const t=await Me().list(e.id);this.card?.id===e.id&&(this.devices=yt(t))}catch(t){this.card?.id===e.id&&(this.devices=[],this.devicesError=y(t))}}async reveal(){const e=this.card;if(!(!e||this.revealing)){this.revealing=!0,this.revealError="";try{const t=await rs(e.id);if(this.card?.id!==e.id)return;this.shown=t.display,window.clearTimeout(this.hideTimer),this.hideTimer=window.setTimeout(()=>this.shown="",ct)}catch(t){this.revealError=y(t)}finally{this.revealing=!1}}}async revoke(e){if(await N({heading:a("ניתוק טלפון מצומד"),body:a('הטלפון "{label}" יפסיק לקבל את עדכוני הבניין מהבקשה הבאה שלו. כדי לחזור, הדייר יתחבר שוב עם מספר הטלפון וקוד חד־פעמי.',{label:e.label}),confirmLabel:a("ניתוק"),danger:!0})){this.busyDevice=e.id,this.devicesError="";try{await Me().revoke(e.id),this.devices=(this.devices??[]).filter(s=>s.id!==e.id),this.fire("card-changed")}catch(s){this.devicesError=y(s)}finally{this.busyDevice=""}}}phoneRow(e){const t=this.shown||e.phone_shown||"",s=Ae(e,this.seesPhones);let i,r=c;return t?(i=n`<span class="v ph" data-phone-shown>${t}</span>`,r=this.shown?n`<span class="tag" data-reveal-logged>${a("החשיפה נרשמה ביומן")}</span>`:n`<span class="tag">${a("מוצג לפי ההגדרות")}</span>`):s.kind==="masked"?(i=n`<span class="v ph" data-phone-masked>${s.text}</span>`,r=n`<button type="button" class="pill mini" data-reveal ?disabled=${this.revealing} @click=${()=>this.reveal()}><sw-icon name="eye" size="14"></sw-icon>${a("הצגה")}</button>`):s.kind==="hidden"?i=n`<span class="v muted" data-phone-hidden>${a("מוסתר לפי הגדרות הוועד")}</span>`:i=n`<span class="v muted" data-phone-none>${a("אין מספר")}</span>`,n`<div class="kv"><span class="k">${a("נייד")}</span>${i}${r}</div>
      ${this.revealError?n`<div class="err" role="alert">${this.revealError}</div>`:c}`}appRows(e){const t=bt(e.app);if(t.kind!=="paired"){const h=t.kind==="link_sent"?a("קישור נשלח {date} · אין טלפון מצומד",{date:ce(t.at)||"—"}):a("הקישור לאפליקציה עוד לא נשלח");return n`<div class="kv" data-app-state=${t.kind}><span class="k">${a("אפליקציה")}</span><span class="v muted">${h}</span>${this.canManage?n`<tenants-invite-card .card=${e}></tenants-invite-card>`:n`<span></span>`}</div>`}const s=this.devices,i=te(this.lists.paged,us,s?.length??0),r=se(s?.length??0,i),d=Math.min(this.devPage,r),l=(s??[]).slice((d-1)*i,d*i);return n`<div class="kv" data-app-state="paired"><span class="k">${a("אפליקציה")}</span>
        <span class="v">${a("{n} טלפונים מצומדים",{n:s?s.length:t.devices})}</span><span></span></div>
      <div class="devs scrollable" data-devices role="list" aria-label=${a("טלפונים מצומדים")}>
        ${s===null?n`<div class="dev"><span></span><small>${a("טוען…")}</small><span></span></div>`:c}
        ${s&&!s.length&&!this.devicesError?n`<div class="dev"><span></span><small>${a("אין טלפון מצומד פעיל.")}</small><span></span></div>`:c}
        ${l.map(h=>n`<div class="dev" role="listitem" data-device=${h.id}>
          <sw-icon name=${h.kind==="browser"?"globe":"phone"} size="15"></sw-icon>
          <span><b title=${h.label}>${h.label}</b><small>${this.deviceLine(h)}</small></span>
          ${this.canManage?n`<button type="button" class="pill mini danger" data-revoke=${h.id} ?disabled=${this.busyDevice===h.id} @click=${()=>this.revoke(h)}>${a("ניתוק")}</button>`:n`<span></span>`}
        </div>`)}
      </div>
      ${r>1?n`<div class="dpager"><sw-pager .page=${d} .pages=${r} @page-change=${h=>this.devPage=h.detail.page}></sw-pager></div>`:c}
      ${this.devicesError?n`<div class="err" role="alert">${this.devicesError}</div>`:c}`}unitsRow(e){const t=e.extra_units??[];if(!t.length)return c;const s=this.unitWord||a("דירה");return n`<div class="kv" data-extra-units><span class="k">${a("יחידות נוספות")}</span>
      <span class="v units">${t.map(i=>n`<span class="tag acc" data-extra-unit=${i.unit_id}>${a("{unit} {label}",{unit:s,label:i.label})}
        ${this.canManage?n`<button type="button" data-remove-unit=${i.unit_id} aria-label=${a("הסרת {unit} {label} מהכרטיס",{unit:s,label:i.label})}
          @click=${()=>this.dispatchEvent(new CustomEvent("card-unit-remove",{detail:{card:e,unitId:i.unit_id,label:i.label},bubbles:!0,composed:!0}))}><sw-icon name="close" size="12"></sw-icon></button>`:c}</span>`)}</span>
      <span></span></div>`}deviceLine(e){const t=[];return e.state==="pending_approval"&&t.push(a("ממתין לאישור ההנהלה")),t.push(e.kind==="browser"?a("בדפדפן"):e.app_version?a("גרסה {v}",{v:e.app_version}):a("אפליקציה")),e.update_available&&t.push(a("יש עדכון")),e.last_seen_at&&t.push(a("פעיל {date}",{date:ce(e.last_seen_at)})),t.push(a("צומד {date}",{date:ce(e.paired_at)})),t.join(" · ")}render(){const e=this.card;if(!e)return c;const t=$t(e,gt()),s=e.lives_from||e.lives_until;return n`<div class="rcard" data-tenants-card=${e.id}>
      <h3><span class="nm" title=${e.name}>${e.name}</span><span class="tag ${ot.has(e.role)?"warn":""}">${D()[e.role]}</span>
        ${t!=="current"?n`<span class="tag ${t==="former"?"bad":"acc"}" data-status=${t}>${ae()[t]}</span>`:c}
        ${this.contextUnitId&&this.contextUnitId!==e.unit_id?n`<span class="tag" data-extra-here>${a("יחידה נוספת")}</span>`:c}
        ${this.fileHref?n`<a class="pill mini icon" data-open-file href=${this.fileHref} aria-label=${a("תיק הדייר")} title=${a("תיק הדייר")}><sw-icon name="case" size="15"></sw-icon></a>`:c}
        ${this.canManage?n`<span class="acts">
          <button type="button" class="pill mini icon" data-edit aria-label=${a("עריכה")} title=${a("עריכה")} @click=${()=>this.fire("card-edit")}><sw-icon name="edit" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-move aria-label=${a("העברה")} title=${a("העברה")} @click=${()=>this.fire("card-move")}><sw-icon name="move" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon" data-add-unit aria-label=${a("הוספת יחידה נוספת")} title=${a("הוספת יחידה נוספת")} @click=${()=>this.fire("card-unit-add")}><sw-icon name="link" size="15"></sw-icon></button>
          <button type="button" class="pill mini icon danger" data-remove aria-label=${a("הסרה")} title=${a("הסרה")} @click=${()=>this.fire("card-remove")}><sw-icon name="trash" size="15"></sw-icon></button>
        </span>`:c}</h3>
      ${this.phoneRow(e)}
      ${e.wa_consent?n`<div class="kv"><span class="k">${a("וואטסאפ")}</span>
        <span class="v"><span class="tag ${e.wa_consent==="yes"?"ok":e.wa_consent==="no"?"bad":""}" data-consent=${e.wa_consent}>${re()[e.wa_consent]}</span></span>
        <span class="muted">${e.wa_consent_via?cs()[e.wa_consent_via]:""}</span></div>`:c}
      ${s?n`<div class="kv"><span class="k">${a("מגורים")}</span><span class="v muted">${e.lives_from?a("מ־{d}",{d:Ie(e.lives_from)}):""}${e.lives_from&&e.lives_until?" · ":""}${e.lives_until?a("עד {d}",{d:Ie(e.lives_until)}):""}</span><span></span></div>`:c}
      ${this.unitsRow(e)}
      ${this.joinRow(e)}
      ${this.appRows(e)}
      ${e.note?n`<div class="kv"><span class="k">${a("הערה")}</span><span class="v note" title=${e.note}>${e.note}</span><span></span></div>`:c}
    </div>`}};T.styles=[W,B`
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
  `];z([b({attribute:!1})],T.prototype,"card",2);z([b({type:Boolean})],T.prototype,"seesPhones",2);z([b({type:Boolean})],T.prototype,"canManage",2);z([b()],T.prototype,"contextUnitId",2);z([b()],T.prototype,"unitWord",2);z([b()],T.prototype,"fileHref",2);z([p()],T.prototype,"shown",2);z([p()],T.prototype,"revealError",2);z([p()],T.prototype,"revealing",2);z([p()],T.prototype,"devices",2);z([p()],T.prototype,"devicesError",2);z([p()],T.prototype,"devPage",2);z([p()],T.prototype,"busyDevice",2);z([p()],T.prototype,"joinCode",2);z([p()],T.prototype,"joinError",2);z([p()],T.prototype,"joinBusy",2);T=z([q("tenants-resident-card")],T);var ms=Object.defineProperty,fs=Object.getOwnPropertyDescriptor,S=(e,t,s,i)=>{for(var r=i>1?void 0:i?fs(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&ms(t,s,r),r};const vs=[{value:"he",label:"עברית"},{value:"en",label:"English"}];let C=class extends H{constructor(){super(...arguments),this.open=!1,this.card=null,this.unitId="",this.unitName="",this.unitPhones=0,this.limit=0,this.form=Te(),this.errors={},this.refusal=null,this.failure="",this.busy=!1}willUpdate(e){e.has("open")&&this.open&&(this.form=Te(this.card),this.errors={},this.refusal=null,this.failure="",this.busy=!1)}set(e){this.form={...this.form,...e};const t=Object.keys(e);if(t.some(s=>s in this.errors)){const s={...this.errors};for(const i of t)delete s[i];this.errors=s}this.refusal?.field&&t.includes(this.refusal.field)&&(this.refusal=null)}close(){this.dispatchEvent(new CustomEvent("close"))}get usage(){const e=!this.card;return Tt(this.unitPhones,this.limit,zt(e,!!this.card?.phone_masked||!!this.card?.phone_shown,this.form))}async save(){const e=kt(this.form);if(this.errors=e,this.failure="",this.refusal=null,!Object.keys(e).length){if(this.limit>0&&this.usage.full){this.refusal={key:"phone_limit",field:"phone",limit:this.limit};return}this.busy=!0;try{let t;if(!this.card)t=(await es(Et(this.unitId,this.form,!0))).card;else{const s=Pt(this.card,this.form);if(!s){this.close();return}t=(await ts(this.card.id,s)).card}this.dispatchEvent(new CustomEvent("saved",{detail:{card:t},bubbles:!0,composed:!0}))}catch(t){if(t instanceof R){const s=Ne(t.status,t.body.code,t.body.details);this.refusal=s,(s.key==="other"||s.key==="forbidden"||s.key==="gone")&&(this.failure=y(t))}else this.failure=y(t)}finally{this.busy=!1}}}errorText(e,t){return e?e==="required"?a("חובה למלא שם."):e==="too_long"?t==="note"?a("עד {n} תווים.",{n:fe}):a("עד {n} תווים.",{n:me}):a(e==="format"?"מספר הטלפון לא נראה תקין. כתבו את כל הספרות, אפשר עם קידומת +.":"תאריך העזיבה לפני תאריך הכניסה."):""}refusalText(e){switch(e.key){case"phone_taken":return a("המספר הזה כבר רשום בכרטיס אחר באותו בניין.");case"phone_limit":return a("בדירה כבר {n} מספרי טלפון - זו המגבלה של הבניין. הסירו מספר מכרטיס אחר או בקשו מההנהלה להעלות את המגבלה.",{n:e.limit??this.limit});case"card_moved":return a("הכרטיס השתנה בינתיים בידי מישהו אחר. סגרו ופתחו שוב כדי לערוך את הגרסה העדכנית.");case"unit_moved":return a("הדירה השתנתה בינתיים. סגרו ונסו שוב.");case"invalid":return a("יש ערך לא תקין בטופס.");default:return""}}field(e){const t=this.errors[e]?this.errorText(this.errors[e],e):this.refusal?.field===e?this.refusalText(this.refusal):"";return t?n`<span slot="message" class="err" role="alert" data-field-error=${e}>${t}</span>`:c}render(){if(!this.open)return c;const e=!this.card,t=this.form,s=this.usage,i=!e&&(!!this.card?.phone_masked||!!this.card?.phone_shown),r=Ue.map(h=>({id:h,label:D()[h]})),d=lt.map(h=>({value:h,label:re()[h]})),l=this.refusal&&!this.refusal.field?this.refusalText(this.refusal):"";return n`<sw-dialog open wide heading=${a(e?"כרטיס דייר חדש":"עריכת כרטיס דייר")} subheading=${this.unitName} ?locked=${this.busy} @close=${()=>this.close()}>
      <div class="form" data-tenants-editor>
        <sw-field class="full" label=${a("שם")}>
          <input data-f="name" .value=${t.name} maxlength=${me+20} autocomplete="off" @input=${h=>this.set({name:h.target.value})} />
          ${this.field("name")}
        </sw-field>
        <sw-dropdown block label=${a("תפקיד")} .items=${r} .value=${t.role} data-f="role" @change=${h=>this.set({role:h.detail.id})}></sw-dropdown>
        <sw-segmented label=${a("שפת ההודעות")} .options=${vs} .value=${t.lang}
          @change=${h=>this.set({lang:h.detail.value})}></sw-segmented>
        <sw-field class="full" label=${a(i?"מספר טלפון חדש":"מספר טלפון")} hint=${i?a("השאירו ריק כדי לשמור את המספר הקיים ({m}).",{m:this.card?.phone_masked??""}):""}>
          <input data-f="phone" dir="ltr" inputmode="tel" autocomplete="off" .value=${t.phone} ?disabled=${t.clearPhone} @input=${h=>this.set({phone:h.target.value})} />
          ${this.field("phone")}
        </sw-field>
        <div class="full usage" data-phone-usage>
          <sw-icon name="phone" size="15"></sw-icon>
          <span>${a("מספרים בדירה: {used} מתוך {limit}",{used:s.used,limit:this.limit})}</span>
          <span class="sp"></span>
          ${i?n`<button type="button" class="pill mini ${t.clearPhone?"":"danger"}" data-clear-phone aria-pressed=${t.clearPhone?"true":"false"}
            @click=${()=>this.set({clearPhone:!t.clearPhone,phone:""})}>${t.clearPhone?a("ביטול ההסרה"):a("הסרת המספר")}</button>`:c}
        </div>
        ${It(e,t)?n`<div class="full note-box" role="status" data-phone-change>
          <sw-icon name="warning" size="16"></sw-icon><span>${a("שינוי המספר מנתק את כל הטלפונים שצומדו לכרטיס ומאפס את ההסכמה לוואטסאפ. הדייר יתחבר מחדש עם המספר החדש.")}</span></div>`:c}
        <sw-segmented class="full" label=${a("הסכמה לוואטסאפ")} .options=${d} .value=${t.wa_consent} data-f="consent"
          @change=${h=>this.set({wa_consent:h.detail.value})}></sw-segmented>
        <sw-field label=${a("גר מתאריך")}>
          <input data-f="from" type="date" lang=${Ee()} .value=${t.lives_from} @input=${h=>this.set({lives_from:h.target.value})} />
        </sw-field>
        <sw-field label=${a("עד תאריך")} hint=${a("אחרי התאריך הוא דייר לשעבר.")}>
          <input data-f="until" type="date" lang=${Ee()} .value=${t.lives_until} @input=${h=>this.set({lives_until:h.target.value})} />
          ${this.field("lives_until")}
        </sw-field>
        <sw-field class="full" label=${a("הערה פנימית")} hint=${a("רק ההנהלה רואה.")}>
          <textarea data-f="note" rows="2" maxlength=${fe+50} .value=${t.note} @input=${h=>this.set({note:h.target.value})}></textarea>
          ${this.field("note")}
        </sw-field>
        ${l?n`<div class="full note-box bad" role="alert" data-refusal=${this.refusal?.key??""}>${l}</div>`:c}
        ${this.failure?n`<div class="full note-box bad" role="alert" data-failure>${this.failure}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.close()} ?disabled=${this.busy}>${a("ביטול")}</button>
        <button type="button" class="pill primary" data-save ?disabled=${this.busy} @click=${()=>this.save()}><sw-icon name="check" size="16"></sw-icon>${a(e?"יצירת הכרטיס":"שמירה")}</button>
      </div>
    </sw-dialog>`}};C.styles=[W,B`
    :host { display: contents; }
    .full { grid-column: 1 / -1; }
    .usage { display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .note-box { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .note-box.bad { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .foot { display: flex; justify-content: flex-end; gap: var(--sw-s-2); inline-size: 100%; }
    textarea { resize: none; }
  `];S([b({type:Boolean})],C.prototype,"open",2);S([b({attribute:!1})],C.prototype,"card",2);S([b()],C.prototype,"unitId",2);S([b()],C.prototype,"unitName",2);S([b({type:Number})],C.prototype,"unitPhones",2);S([b({type:Number})],C.prototype,"limit",2);S([p()],C.prototype,"form",2);S([p()],C.prototype,"errors",2);S([p()],C.prototype,"refusal",2);S([p()],C.prototype,"failure",2);S([p()],C.prototype,"busy",2);C=S([q("tenants-resident-editor")],C);const ws=e=>L(E`tenants/cards/${e}/file`),gs=e=>L(E`tenants/units/${e}/file`),Fe=(e,t,s,i)=>L((e==="card"?E`tenants/cards/${t}/file/${s}`:E`tenants/units/${t}/file/${s}`)+ne({offset:i.offset,limit:i.limit,...i.who&&i.who!=="all"?{who:i.who}:{}})),$s=(e,t)=>O(E`tenants/cards/${e}/file/reveal`,{value:t});async function bs(e,t,s){const i=e==="card"?E`tenants/cards/${t}/file/export`:E`tenants/units/${t}/file/export`,r=await Ke(i+ne({lang:s}));Ye(r.blob,Je(r.headers.get("Content-Disposition"),e==="card"?"resident-file.csv":"apartment-file.csv"))}const ys=["all","resident","management","system"],We=50;function _s(e){const t=e??[];if(t[0]!=="tenants"||t[1]!=="residents"||t[2]!=="file")return null;const s=t[3],i=t[4]??"";return(s==="card"||s==="unit")&&i?{scope:s,id:i}:null}const K=(e,t)=>`#/tenants/residents/file/${e}/${encodeURIComponent(t)}`;function xs(e,t,s){return!(e>0)||!(t>0)?1:Math.max(1,Math.min(We,Math.floor((e+Math.max(0,s))/(t+Math.max(0,s)))))}const he=(e,t)=>Math.max(1,Math.ceil(Math.max(0,e)/Math.max(1,t)));function ks(e,t,s){if(s<=0)return{from:0,to:0};const i=(Math.max(1,e)-1)*t+1;return{from:Math.min(i,s),to:Math.min(s,i+t-1)}}function Es(e){const t=[];for(const[s,i]of Object.entries(e??{})){if(!i||typeof i!="object")continue;const r=i;"from"in r||"to"in r?t.push({field:s,from:r.from==null?"":String(r.from),to:r.to==null?"":String(r.to),bare:!1}):r.changed===!0&&t.push({field:s,from:"",to:"",bare:!0})}return t}function A(e,t){return e?/^\d{4}-\d{2}-\d{2}$/.test(e)?Qe(e,{lang:t}):Ze(e,{lang:t}):""}function Ps(e){const t=Number(e??0)/100;return Number.isInteger(t)?String(t):t.toFixed(2)}const o=we("msg/tenants-file",ge("en","i18n/msg/tenants-file","en")),Ts=()=>({details:o("פרטים"),inquiries:o("פניות וקריאות"),access:o("גישה ודלתות"),payments:o("תשלומים"),messages:o("הודעות"),activity:o("יומן פעילות")}),zs=()=>({all:o("הכול"),resident:o("הדייר"),management:o("הנהלה"),system:o("המערכת")}),Is=()=>({"card.created":o("כרטיס הדייר נפתח"),"card.updated":o("עדכון פרטים"),"card.moved":o("העברה לדירה אחרת"),"card.removed":o("הכרטיס הוסר"),"card.purged":o("הפרטים נמחקו"),"unit.created":o("היחידה נוצרה"),"unit.updated":o("עדכון היחידה"),"unit.removed":o("היחידה הוסרה"),"unit.merged":o("היחידה מוזגה"),"pair.started":o("בקשת קוד התחברות"),"pair.completed":o("טלפון צומד"),"pair.failed":o("ניסיון צימוד נכשל"),"pair.resumed":o("הצימוד שוחרר"),"device.revoked":o("צימוד הסתיים"),"device.signed_out":o("יציאה מהאפליקציה"),"device.approved":o("טלפון אושר"),"consent.changed":o("שינוי הסכמה לוואטסאפ"),"message.delivered":o("הודעה התקבלה"),"message.read":o("הודעה נקראה"),"message.whatsapp":o("הודעת וואטסאפ"),"inquiry.opened":o("פנייה חדשה"),"inquiry.replied":o("תשובה בפנייה"),"inquiry.closed":o("פנייה נסגרה"),"inquiry.to_ticket":o("נפתחה קריאת שירות"),"payment.reported":o("דיווח תשלום"),"payment.approved":o("תשלום אושר"),"payment.exempt":o("פטור מתשלום"),"payment.reset":o("תשלום הוחזר ללא שולם"),"charge.created":o("דרישת תשלום נפתחה"),"charge.closed":o("דרישת תשלום נסגרה"),"charge.deleted":o("דרישת תשלום נמחקה"),"link.sent":o("קישור לאפליקציה נשלח"),"link.replaced":o("קישור הבניין הוחלף"),"reveal.phone":o("הצגת מספר הטלפון"),"reveal.code":o("הצגת הקוד"),"file.exported":o("ייצוא התיק"),"privacy.requested":o("בקשת פרטיות"),"privacy.export":o("ייצוא המידע של הדייר"),"privacy.erase":o("מחיקת המידע של הדייר"),"privacy.ready":o("עותק המידע מוכן"),"privacy.declined":o("בקשת פרטיות נדחתה"),"search.phone":o("חיפוש לפי מספר טלפון"),"privacy.withdrawn":o("בקשה בוטלה")}),Cs=()=>({new:o("חדשה"),open:o("פתוחה"),answered:o("נענתה"),closed:o("סגורה"),sent:o("נשלחה"),withdrawn:o("בוטלה"),read:o("נקראה"),delivered:o("התקבלה"),unpaid:o("לא שולם"),late:o("באיחור"),reported:o("דווח"),paid:o("שולם"),exempt:o("פטור")}),Ss=()=>({name:o("שם"),role:o("תפקיד"),phone:o("טלפון"),lang:o("שפה"),lives_from:o("מגורים מ־"),lives_until:o("מגורים עד"),note:o("הערה"),marketing_consent:o("הסכמה לפרסום"),wa_consent:o("הסכמה לוואטסאפ"),from_unit:o("מדירה"),to_unit:o("לדירה")}),Os=()=>({cash:o("מזומן"),cheque:o("צ'ק"),transfer:o("העברה בנקאית"),app:o("אפליקציית תשלום"),other:o("אחר")}),Ms=()=>({committee:o("לוועד"),management:o("להנהלה")});function pe(e){switch(e){case"paid":case"answered":case"read":return"ok";case"reported":case"open":case"new":case"delivered":return"acc";case"late":case"withdrawn":return"bad";default:return""}}const Rs=e=>e?Is()[e]??e:"",ue=e=>e?Cs()[e]??e:"",Z=e=>Ss()[e]??e;var Fs=Object.defineProperty,js=Object.getOwnPropertyDescriptor,_=(e,t,s,i)=>{for(var r=i>1?void 0:i?js(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&Fs(t,s,r),r};const ee=6,qs={details:"history",inquiries:"ticket",access:"door",payments:"list",messages:"mail",activity:"activity"};let $=class extends H{constructor(){super(...arguments),this.scope="card",this.subjectId="",this.head=null,this.unitHead=null,this.headError="",this.gone=!1,this.tab="details",this.page=1,this.who="all",this.rows=null,this.rowsError="",this.fit=-1,this.detail=null,this.detailsView="card",this.side=null,this.sidePage=1,this.exporting=!1,this.exportError="",this.notice="",this.shownCode="",this.codeError="",this.revealing=!1,this.lists=new be(this,()=>{this.page=1,this.loadPart()}),this.seq={head:0,part:0},this.ro=null,this.watched=null,this.frame=0,this.codeTimer=0,this.noticeTimer=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measureSoon())}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.watched=null,window.clearTimeout(this.codeTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.frame)}willUpdate(e){(e.has("scope")||e.has("subjectId"))&&(this.tab="details",this.page=1,this.who="all",this.rows=null,this.detail=null,this.side=null,this.sidePage=1,this.shownCode="",this.codeError="",this.exportError="",this.detailsView="card",this.loadHead())}updated(){const e=this.renderRoot.querySelector("[data-file-rows]");e!==this.watched&&(this.watched&&this.ro?.unobserve(this.watched),this.watched=e,e&&this.ro?.observe(e),this.measureSoon())}get parts(){return(this.scope==="card"?this.head?.parts:this.unitHead?.parts)??[]}get kind(){return(this.scope==="card"?this.head?.kind:this.unitHead?.kind)??void 0}async loadHead(){const e=++this.seq.head;this.headError="",this.gone=!1,this.head=null,this.unitHead=null;try{if(this.scope==="card"){const t=await ws(this.subjectId);if(e!==this.seq.head)return;this.head=t,this.loadSide(t.card.unit_id),this.loadDetail(t.card.id)}else{const t=await gs(this.subjectId);if(e!==this.seq.head)return;this.unitHead=t,this.side=t.residents}this.parts.some(t=>t.id===this.tab)||(this.tab=this.parts[0]?.id??"details"),this.loadPart()}catch(t){if(e!==this.seq.head)return;t instanceof R&&(t.status===404||t.status===403)?this.gone=!0:this.headError=y(t)}}async loadSide(e){try{const t=await Le(e);this.side=t.cards}catch{this.side=[]}}async loadDetail(e){try{this.detail=(await He(e)).card}catch{this.detail=null}}get per(){return this.lists.paged?this.fit:We}async loadPart(){if(!this.parts.length||!this.subjectId)return;const e=this.tab;if(e==="access")return void this.loadAccess();const t=this.per;if(t<1)return;const s=++this.seq.part;this.rowsError="";try{const i=await Fe(this.scope,this.subjectId,e,{offset:(this.page-1)*t,limit:t,who:e==="activity"?this.who:void 0});if(s!==this.seq.part)return;this.rows=i;const r=he(i.total,t);this.page>r&&(this.page=r,this.loadPart())}catch(i){if(s!==this.seq.part)return;this.rows=null,this.rowsError=y(i)}}async loadAccess(){const e=++this.seq.part;this.rowsError="";try{const t=await Fe(this.scope,this.subjectId,"access",{offset:0,limit:1});e===this.seq.part&&(this.rows=t)}catch(t){e===this.seq.part&&(this.rowsError=y(t))}}measureSoon(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.measure())}measure(){const e=this.renderRoot.querySelector("[data-file-rows]");if(!e)return;const t=getComputedStyle(e),s=parseFloat(t.rowGap)||0,r=e.querySelector(".item")?.offsetHeight||this.rowToken(e),d=xs(e.clientHeight,r,s);if(d!==this.fit){const l=this.fit>0?(this.page-1)*this.fit:0;this.fit=d,this.page=Math.floor(l/d)+1,this.loadPart()}}rowToken(e){const t=document.createElement("div");t.className="well item",t.style.visibility="hidden",e.appendChild(t);const s=t.offsetHeight;return t.remove(),s||52}pick(e){e===this.tab||!this.parts.some(t=>t.id===e)||(this.tab=e,this.page=1,this.rows=null,this.rowsError="",this.loadPart())}turn(e){this.page=e,this.loadPart()}setWho(e){e!==this.who&&(this.who=e,this.page=1,this.loadPart())}async exportNow(){if(!this.exporting){this.exporting=!0,this.exportError="";try{await bs(this.scope,this.subjectId,et(["en"])==="en"?"en":"he"),this.say(o("התיק יוצא לקובץ. הייצוא נרשם ביומן הפעילות.")),this.tab==="activity"&&this.loadPart()}catch(e){this.exportError=y(e)}finally{this.exporting=!1}}}async revealCode(){if(!(this.revealing||this.scope!=="card")){this.revealing=!0,this.codeError="";try{const e=await $s(this.subjectId,"code");this.shownCode=e.shown,window.clearTimeout(this.codeTimer),this.codeTimer=window.setTimeout(()=>this.shownCode="",Math.max(1,e.hide_after_s)*1e3)}catch(e){this.codeError=y(e)}finally{this.revealing=!1}}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}unitWord(){return F("unit",this.kind)}headPanel(){const e=this.head,t=this.unitHead,s=e?e.card.unit_id:t?.unit.id??"",i=!!(e?.can.export||t?.can.export),r=n`<sw-segmented size="sm" label=${o("תיק")} data-file-scope .value=${this.scope}
      .options=${[{value:"card",label:F("resident",this.kind),disabled:this.scope==="unit"},{value:"unit",label:o("כל ה{unit}",{unit:this.unitWord()})}]}
      @change=${l=>{l.detail.value==="unit"&&s&&(window.location.hash=K("unit",s).slice(1))}}></sw-segmented>`,d=n`<div class="acts">
      ${r}
      ${i?n`<button type="button" class="pill" data-file-export ?disabled=${this.exporting} @click=${()=>void this.exportNow()}>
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
            ${l.wa_consent?n`<span>${o("וואטסאפ")}: ${re()[l.wa_consent]}</span>`:c}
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
          <div class="people-narrow">${t.residents.map(l=>n`<a class="pill mini" data-file-resident=${l.id} href=${K("card",l.id)}>${l.name}</a>`)}</div>
        </div>
        ${d}
      </section>`:c}tabs(){const e=Ts(),t=this.parts.map(s=>({id:s.id,label:e[s.id],...s.id!=="access"&&s.id!=="details"?{pill:s.count}:{},attrs:{"data-part-tab":s.id}}));return n`<sw-tabs class="tabs-wide" variant="underline-compact" controlled data-file-tabs .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>
      <sw-tabs class="tabs-narrow" variant="dropdown" block controlled data-file-tabs-narrow .items=${t} .active=${this.tab}
        @change=${s=>this.pick(s.detail.id)}></sw-tabs>`}pager(){if(!this.lists.paged)return c;const e=this.rows?.part===this.tab?this.rows:null,t=Math.max(1,this.per),s=e?.total??0,i=he(s,t),{from:r,to:d}=ks(this.page,t,s);return n`<div class="pagerow" data-file-pager>
      <span class="muted span" data-file-span>${s?o("{from}–{to} מתוך {total}",{from:r,to:d,total:s}):""}</span>
      ${i>1?n`<sw-pager .page=${Math.min(this.page,i)} .pages=${i} @page-change=${l=>this.turn(l.detail.page)}></sw-pager>`:c}
    </div>`}list(e){const t=this.rows,s=this.rowsError?n`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:!t||t.part!==this.tab?c:t.rows.length?t.rows.map(i=>this.rowOf(i)):n`<sw-state-panel icon=${qs[this.tab]} state="empty" compact quiet heading=${e} data-file-empty></sw-state-panel>`;return n`<div class="rows" data-file-rows>${s}</div>${this.pager()}`}whose(e){return this.scope==="unit"&&e.card_name?n` <span class="by">· ${e.card_name}</span>`:c}rowOf(e){switch(this.tab){case"inquiries":{const t=e.ticket;return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="inbox" size="18"></sw-icon>
          <div class="tx"><b>${e.subject}${this.whose(e)}</b><small>${Ms()[e.addressed_to??""]??""} · ${A(e.at)}</small></div>
          <span class="end">${t?n`<span class="tag acc" data-ticket=${t.number}>${o("קריאה {n}",{n:t.number})}${t.status?` · ${t.status}`:""}</span>`:c}
            <span class="tag ${pe(e.state)}">${ue(e.state)}</span></span></div>`}case"payments":return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="case" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${e.unit_label?n`<span data-row-unit>${o("יחידה {u}",{u:e.unit_label})}</span> · `:c}${e.period} · ${o("לתשלום עד {d}",{d:A(e.due_date)})}${e.means?` · ${Os()[e.means]??""}`:""}</small></div>
          <span class="end"><span class="num">${Ps(e.amount_minor)} ${e.currency==="ILS"?"₪":e.currency??""}</span>
            <span class="tag ${pe(e.state)}">${ue(e.state)}</span></span></div>`;case"messages":{const t=e.read_at?"read":e.delivered_at?"delivered":"";return n`<div class="well item" data-file-row=${e.id}><sw-icon class="ic" name="mail" size="18"></sw-icon>
          <div class="tx"><b>${e.title}${this.whose(e)}</b><small>${A(e.at)}${e.read_at?` · ${o("נקראה {d}",{d:A(e.read_at)})}`:e.delivered_at?` · ${o("התקבלה {d}",{d:A(e.delivered_at)})}`:""}</small></div>
          <span class="end">${e.urgent?n`<span class="tag bad">${o("דחופה")}</span>`:c}
            <span class="tag ${pe(t||e.state)}">${ue(t||e.state)}</span></span></div>`}default:return this.eventRow(e)}}eventRow(e){const t=e.actor_kind==="user"?e.actor_name||o("משתמש"):e.actor_kind==="resident"?F("resident",this.kind):o("המערכת"),s=Es(e.detail),i=o("←"),r=s.map(h=>h.bare?Z(h.field):`${Z(h.field)}: ${h.from||"—"} ${i} ${h.to||"—"}`).join(" · "),d=s.map((h,g)=>n`${g?" · ":""}${h.bare?Z(h.field):n`${Z(h.field)}: <bdi>${h.from||"—"}</bdi> ${i} <bdi>${h.to||"—"}</bdi>`}`),l=e.about?`: ${e.about}`:"";return n`<div class="well item" data-file-row=${e.id} data-action=${e.action??""} data-actor=${e.actor_kind??""}>
      <sw-icon class="ic" name=${e.sensitive?"eye":e.actor_kind==="resident"?"user":e.actor_kind==="user"?"users":"system"} size="18"></sw-icon>
      <div class="tx"><b>${Rs(e.action)}${l}${this.whose(e)}</b><small title=${r}>${r?n`<span class="who-n">${t} · </span>${d}`:t}</small></div>
      <span class="end"><span class="tag ${e.actor_kind==="user"?"acc":""}" data-actor-tag>${t}</span><span class="when">${A(e.at)}</span></span></div>`}details(){const t=!!this.rows?.limited,s=this.scope==="card"?n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("פרטים")}</h3>
          ${this.detail?n`<tenants-resident-card .card=${this.detail} ?seesPhones=${!!this.head?.can.reveal_phone}></tenants-resident-card>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>`:n`<div data-dv="card" ?data-on=${this.detailsView==="card"}><h3>${o("הדיירים ב{unit}",{unit:this.unitWord()})}</h3>
          <div class="list">${(this.unitHead?.residents??[]).slice(0,ee).map(i=>this.residentLink(i))}</div></div>`;return n`<sw-segmented class="dview" block size="sm" label=${o("תצוגה")} .value=${this.detailsView}
        .options=${[{value:"card",label:o("פרטים")},{value:"history",label:o("היסטוריית שינויים")}]}
        @change=${i=>this.detailsView=i.detail.value}></sw-segmented>
      <div class="details">
        ${s}
        <div data-dv="history" ?data-on=${this.detailsView==="history"}><h3>${o("היסטוריית שינויים")}</h3>
          ${t?n`<sw-state-panel icon="lock" state="empty" compact quiet heading=${o("היסטוריית השינויים מוצגת להנהלה")} data-file-limited></sw-state-panel>`:this.list(o("אין שינויים רשומים"))}</div>
      </div>`}access(){const e=this.rows?.part==="access"?this.rows.access:null,t=this.scope==="card"&&!!this.head?.can.reveal,s=i=>{const r=i.state==="hidden"&&this.shownCode,d=i.state==="never"?o("ההגדרות לא מאפשרות להציג קודים"):i.state==="none"?o("אין קוד שמור"):o(r?"הקוד מוצג לכמה שניות. ההצגה נרשמה ביומן.":"הקוד מוסתר. הצגה נרשמת ביומן.");return n`<div class="well" data-hidden=${i.value} data-state=${i.state}><sw-icon class="ic" name="lock" size="18"></sw-icon>
        <div class="tx"><b>${o("קוד אישי")}</b><small>${d}</small></div>
        ${i.state==="hidden"?n`<span class="code" data-code-shown=${r?"yes":"no"}>${r||"••••"}</span>`:c}
        ${i.state==="hidden"&&t?n`<button type="button" class="pill mini" data-reveal-code ?disabled=${this.revealing||!!r} @click=${()=>void this.revealCode()}>
          <sw-icon name="eye" size="15"></sw-icon>${o("הצגה")}</button>`:c}</div>`};return n`<div class="access" data-file-access>
      ${this.rowsError?n`<sw-state-panel state="error" compact heading=${o("החלק לא נטען")} hint=${this.rowsError} actionLabel=${o("לנסות שוב")} @action=${()=>void this.loadPart()}></sw-state-panel>`:e?n`${this.scope==="card"?e.hidden.map(s):c}
          ${this.codeError?n`<div class="err" role="alert" data-code-error>${this.codeError}</div>`:c}
          <sw-state-panel icon="door" state="empty" heading=${o("הרשאות לדלתות יופיעו כאן")} hint=${o("בשלב הדלתות יוצגו כאן ההרשאות, הקודים והיסטוריית הכניסות.")} data-file-door-phase></sw-state-panel>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </div>`}body(){switch(this.tab){case"details":return this.details();case"access":return this.access();case"activity":return n`<div class="tools"><sw-segmented size="sm" label=${o("מי")} data-file-who .value=${this.who}
            .options=${ys.map(e=>({value:e,label:e==="resident"?F("resident",this.kind):zs()[e]}))}
            @change=${e=>this.setWho(e.detail.value)}></sw-segmented>
          <span class="muted">${o("הפעולות של הדייר ושל ההנהלה")}</span></div>
          ${this.list(o("אין פעולות רשומות"))}`;case"inquiries":return n`${this.head?.tickets_on??this.unitHead?.tickets_on?c:n`<p class="muted" data-tickets-off>${o("מודול הקריאות כבוי: מוצגות הפניות בלבד.")}</p>`}
          ${this.list(o("אין פניות"))}`;case"payments":return this.list(o("אין דרישות תשלום"));case"messages":return this.list(o("אין הודעות"))}}residentLink(e){const t=this.scope==="card"&&e.id===this.subjectId;return n`<a class="well" data-file-resident=${e.id} href=${K("card",e.id)} aria-current=${t?"true":"false"}>
      <sw-avatar decorative name=${e.name} size="28"></sw-avatar>
      <span class="tx"><b>${e.name}</b><small>${D()[e.role]}</small></span></a>`}sidePanel(){const e=this.side??[],t=he(e.length,ee),s=Math.min(this.sidePage,t),i=this.head?.card.unit_label??this.unitHead?.unit.label??"";return n`<aside class="panel fside" data-file-side>
      <h3>${o("הדיירים ב{unit} {label}",{unit:this.unitWord(),label:i})}</h3>
      <div class="list">${this.side?e.slice((s-1)*ee,s*ee).map(r=>this.residentLink(r)):n`<sw-state-panel state="loading" compact></sw-state-panel>`}</div>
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
      </div>`}};$.styles=[W,B`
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
  `];_([b()],$.prototype,"scope",2);_([b()],$.prototype,"subjectId",2);_([p()],$.prototype,"head",2);_([p()],$.prototype,"unitHead",2);_([p()],$.prototype,"headError",2);_([p()],$.prototype,"gone",2);_([p()],$.prototype,"tab",2);_([p()],$.prototype,"page",2);_([p()],$.prototype,"who",2);_([p()],$.prototype,"rows",2);_([p()],$.prototype,"rowsError",2);_([p()],$.prototype,"fit",2);_([p()],$.prototype,"detail",2);_([p()],$.prototype,"detailsView",2);_([p()],$.prototype,"side",2);_([p()],$.prototype,"sidePage",2);_([p()],$.prototype,"exporting",2);_([p()],$.prototype,"exportError",2);_([p()],$.prototype,"notice",2);_([p()],$.prototype,"shownCode",2);_([p()],$.prototype,"codeError",2);_([p()],$.prototype,"revealing",2);$=_([q("tenants-file")],$);var Ls=Object.defineProperty,Us=Object.getOwnPropertyDescriptor,f=(e,t,s,i)=>{for(var r=i>1?void 0:i?Us(t,s):t,d=e.length-1,l;d>=0;d--)(l=e[d])&&(r=(i?l(t,s,r):l(r))||r);return i&&r&&Ls(t,s,r),r};const As=12,je=7,Ns=6,qe=4,Ds=300;let m=class extends H{constructor(){super(...arguments),this.route=null,this.summary=null,this.loadError="",this.off=!1,this.buildingId="",this.structure=null,this.overview=null,this.buildingError="",this.openFloor="",this.unitId="",this.treePage=1,this.treeFit=-1,this.floorPage=1,this.filters=de,this.searchText="",this.listPage=1,this.list=null,this.listError="",this.unitCards=null,this.unitError="",this.peoplePage=1,this.cardId="",this.card=null,this.cardError="",this.step="building",this.editorOpen=!1,this.editorCard=null,this.moving=null,this.moveTo="",this.moveError="",this.addingUnit=null,this.addUnitTo="",this.addUnitError="",this.filtersOpen=!1,this.notice="",this.lists=new be(this,()=>{this.treePage=1,this.floorPage=1,this.peoplePage=1,this.listPage=1,this.loadList()}),this.searchTimer=0,this.noticeTimer=0,this.treeRo=null,this.treeSeen=null,this.treeFrame=0,this.seq={building:0,list:0,unit:0,card:0}}connectedCallback(){super.connectedCallback(),this.loadSummary()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.searchTimer),window.clearTimeout(this.noticeTimer),cancelAnimationFrame(this.treeFrame),this.treeRo?.disconnect(),this.treeRo=null,this.treeSeen=null}updated(){const e=this.renderRoot.querySelector("[data-tenants-tree]");e!==this.treeSeen&&(this.treeRo?.disconnect(),this.treeSeen=e,e&&(this.treeRo??=new ResizeObserver(()=>this.measureTree()),this.treeRo.observe(e))),cancelAnimationFrame(this.treeFrame),e&&(this.treeFrame=requestAnimationFrame(()=>this.measureTree()))}measureTree(){const e=this.renderRoot.querySelector("[data-tenants-tree]"),t=e?.querySelector("sw-place-tree"),s=t?.shadowRoot?.querySelectorAll(".line");if(!this.lists.paged||!e||!t||!e.offsetParent||!s||s.length<2)return;const i=getComputedStyle(e),r=t.shadowRoot?.querySelector("nav"),d=t.getBoundingClientRect().top,l=s[0].getBoundingClientRect(),h=s[1].getBoundingClientRect(),g=h.top-l.top,v=e.querySelector(".tree-pager"),w=ut({room:e.clientHeight-parseFloat(i.paddingTop)-parseFloat(i.paddingBottom),chrome:l.top-d+(r?parseFloat(getComputedStyle(r).paddingBottom):0),step:g,gap:h.top-l.bottom,pager:v?v.getBoundingClientRect().height+(parseFloat(i.rowGap)||0):g},ve({...this.treeInput(),perPage:0,page:1}).rows.length-1);g>0&&w!==this.treeFit&&(this.treeFit=w,this.treePage=this.treePageNow())}async loadSummary(){this.loadError="",this.off=!1;try{const e=await rt();this.summary=e;const t=e.buildings[0]?.id??"";t&&!e.buildings.some(s=>s.id===this.buildingId)&&await this.pickBuilding(t)}catch(e){e instanceof R&&e.status===404?this.off=!0:this.loadError=y(e)}}async pickBuilding(e){const t=++this.seq.building;this.buildingId=e,this.structure=null,this.overview=null,this.buildingError="",this.unitId="",this.openFloor="",this.unitCards=null,this.card=null,this.cardId="",this.filters=de,this.searchText="",this.list=null,this.treePage=this.floorPage=this.listPage=1;try{const[s,i]=await Promise.all([Pe(e),Oe(e)]);if(t!==this.seq.building)return;this.structure=s,this.overview=i;const r=G(i.units),d=M(s),l=d.flatMap(h=>h.units).find(h=>(r.get(h.id)?.cards??0)>0);this.openFloor=l?.floor_id??d[0]?.id??"",l&&await this.pickUnit(l.id,{step:!1}),this.treePage=this.treePageNow()}catch(s){t===this.seq.building&&(this.buildingError=y(s))}}async refreshBuilding(){const e=this.buildingId;if(e)try{const[t,s]=await Promise.all([Pe(e),Oe(e)]);if(e!==this.buildingId)return;this.structure=t,this.overview=s}catch{}}async loadList(){if(!this.buildingId||!Q(this.filters)){this.list=null,this.listError="";return}const e=++this.seq.list,t=te(this.lists.paged,je,100);try{const s=await Zt(this.buildingId,wt(this.filters,this.lists.paged?this.listPage:1,t));if(e!==this.seq.list)return;this.list=s,this.listError=""}catch(s){e===this.seq.list&&(this.listError=y(s))}}async pickUnit(e,t={}){const s=++this.seq.unit;this.unitId=e,this.openFloor=pt(this.structure,e)||this.openFloor,this.treePage=this.treePageNow(),this.unitCards=null,this.unitError="",this.peoplePage=1,this.card=null,this.cardId="",t.step!==!1&&(this.step="unit");try{const i=await Le(e);if(s!==this.seq.unit)return;this.unitCards=i;const r=t.cardId&&i.cards.some(d=>d.id===t.cardId)?t.cardId:i.cards[0]?.id??"";if(r){const d=i.cards.findIndex(l=>l.id===r);this.peoplePage=this.lists.paged?Math.floor(d/qe)+1:1,await this.pickCard(r)}}catch(i){s===this.seq.unit&&(this.unitError=y(i))}}async pickCard(e){const t=++this.seq.card;this.cardId=e,this.cardError="";try{const s=await He(e);t===this.seq.card&&(this.card=s.card)}catch(s){t===this.seq.card&&(this.card=null,this.cardError=y(s))}}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}buildingKind(){return this.summary?.buildings.find(e=>e.id===this.buildingId)?.kind}unitWord(){return F("unit",this.buildingKind())}treePageNow(){return mt(this.treeInput())}treeInput(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return{buildingId:this.buildingId,buildingName:e?.name??"",structure:this.structure,reach:G(this.overview?.units),openFloor:this.openFloor,selectedUnit:this.unitId,perPage:this.lists.paged?this.treeFit<0?As:this.treeFit:0,page:this.treePage,unitName:(t,s)=>s?a("{unit} {label} · {n}",{unit:this.unitWord(),label:t.label,n:s}):a("{unit} {label}",{unit:this.unitWord(),label:t.label}),floorName:t=>t.name}}onTree(e,t){if(e.startsWith("f:")){const s=e.slice(2);this.openFloor=t&&this.openFloor===s?"":s,this.floorPage=1;return}e.startsWith("u:")&&this.pickUnit(e.slice(2))}setFilters(e){this.filters={...this.filters,...e},this.listPage=1,this.loadList()}onSearch(e){this.searchText=e,window.clearTimeout(this.searchTimer),this.searchTimer=window.setTimeout(()=>this.setFilters({q:e.trim()}),Ds)}clearFilters(){window.clearTimeout(this.searchTimer),this.searchText="",this.filters=de,this.list=null,this.listPage=1}openEditor(e){this.editorCard=e,this.editorOpen=!0}async onSaved(e){const t=!this.editorCard;this.editorOpen=!1,this.say(t?a("הכרטיס של {name} נוצר.",{name:e.name}):a("השינויים בכרטיס של {name} נשמרו.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1,cardId:e.id}),this.loadList()])}async move(){const e=this.moving;if(!(!e||!this.moveTo)){this.moveError="";try{const t=await ss(e.id,e.revision,this.moveTo);this.moving=null;const s=J(this.structure,t.card.unit_id);this.say(a("{name} הועבר לדירה {label}.",{name:t.card.name,label:s?.label??""})),await Promise.all([this.refreshBuilding(),this.pickUnit(t.card.unit_id,{step:!1,cardId:t.card.id}),this.loadList()])}catch(t){const s=t instanceof R?Ne(t.status,t.body.code,t.body.details):null;this.moveError=s?.key==="phone_limit"?a("בדירה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:s.limit??this.overview?.limits.phones_per_unit??0}):s?.key==="phone_taken"?a("המספר של הכרטיס כבר רשום בכרטיס אחר."):s?.key==="card_moved"?a("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."):t instanceof R&&t.body.code==="tenants_card_has_units"?this.unitLinkText("has_units",t):y(t)}}}unitLinkText(e,t){return{phone_taken:a("המספר של הכרטיס כבר רשום בכרטיס אחר באותה דירה."),phone_limit:a("בדירה שנבחרה כבר {n} מספרי טלפון - זו המגבלה של הבניין.",{n:this.overview?.limits.phones_per_unit??0}),is_home:a("זו יחידת הבית של הכרטיס."),linked:a("היחידה הזו כבר רשומה בכרטיס."),other_building:a("יחידה נוספת חייבת להיות באותו בניין."),vacant:a("יחידה פנויה לא מקבלת דיירים."),full:a("בכרטיס כבר רשום המספר המרבי של יחידות נוספות."),card_moved:a("הכרטיס השתנה בינתיים. סגרו ופתחו שוב."),has_units:a("לכרטיס יש יחידות נוספות בבניין הזה. הסירו אותן לפני מעבר לבניין אחר.")}[e]??y(t)}async addUnit(){const e=this.addingUnit;if(!(!e||!this.addUnitTo)){this.addUnitError="";try{const t=await as(e.id,e.revision,this.addUnitTo);this.addingUnit=null;const s=J(this.structure,this.addUnitTo);this.say(a("{unit} {label} נוספה לכרטיס של {name}.",{unit:this.unitWord(),label:s?.label??"",name:t.card.name})),await Promise.all([this.refreshBuilding(),this.pickCard(t.card.id),this.loadList()])}catch(t){this.addUnitError=this.unitLinkText(t instanceof R?ze(String(t.body.code)):"other",t)}}}async removeUnit(e,t,s){if(await N({heading:a("הסרת יחידה נוספת"),body:a("{unit} {label} תוסר מהכרטיס של {name}. הכרטיס, יחידת הבית והחיובים שכבר נפתחו לא משתנים.",{unit:this.unitWord(),label:s,name:e.name}),confirmLabel:a("הסרה"),danger:!0}))try{await ns(e.id,e.revision,t),this.say(a("{unit} {label} הוסרה מהכרטיס של {name}.",{unit:this.unitWord(),label:s,name:e.name}));const r=this.unitId===t?e.unit_id:this.unitId;await Promise.all([this.refreshBuilding(),this.pickUnit(r,{step:!1,cardId:e.id}),this.loadList()])}catch(r){this.say(this.unitLinkText(r instanceof R?ze(String(r.body.code)):"other",r))}}async removeResident(e){if(await N({heading:a("הסרת כרטיס דייר"),body:a("הכרטיס של {name} יוסר מהדירה ויופיע ברשימה כדייר לשעבר. הטלפונים שצומדו לכרטיס יתנתקו, ולא יישלחו אליו עוד הודעות.",{name:e.name}),confirmLabel:a("הסרה"),danger:!0}))try{await is(e.id,e.revision),this.say(a("הכרטיס של {name} הוסר.",{name:e.name})),await Promise.all([this.refreshBuilding(),this.pickUnit(e.unit_id,{step:!1}),this.loadList()])}catch(s){this.cardError=y(s)}}kpis(){const e=ft(this.overview?.counts),t=this.filters,s=(d,l,h,g,v,w)=>{const x=n`<span class="dot"></span><div><b class="num">${h}</b><span class="l">${g}</span></div>`;return w?n`<button type="button" class="kpi" data-kpi=${d} style="--c:${l}" aria-pressed=${v?"true":"false"} @click=${w}>${x}</button>`:n`<div class="kpi" data-kpi=${d} style="--c:${l}">${x}</div>`},i=d=>()=>this.setFilters({channel:t.channel===d?"":d,status:"current"}),r=!!this.overview?.can_manage;return n`<div class="kpis" role="group" aria-label=${a("מספרי הבניין")}>
      ${s("units","var(--sw-unknown)",e.units,a("יחידות"),null)}
      ${s("cards","var(--sw-unknown)",e.cards,a("דיירים כעת"),null)}
      ${s("app","var(--sw-accent)",`${e.appPct}%`,a("עם טלפון מצומד"),t.channel==="app",i("app"))}
      ${r?s("wa","var(--sw-success)",`${e.waPct}%`,a("וואטסאפ בלבד"),t.channel==="wa",i("wa")):c}
      ${s("none","var(--sw-text-3)",e.none,a("ללא ערוץ קשר"),t.channel==="none",i("none"))}
      ${r?s("former","var(--sw-text-3)",e.former,a("דיירים לשעבר"),t.status==="former",()=>this.setFilters({status:t.status==="former"?"current":"former",channel:""})):c}
    </div>`}tree(){const e=ve(this.treeInput());return n`<section class="panel tree" data-tenants-tree>
      <sw-place-tree class="grow scrollable" heading=${a("קומות ודירות")} foldLabel=${a("קיפול")} unfoldLabel=${a("פתיחה")} .rows=${e.rows}
        .selected=${this.unitId?`u:${this.unitId}`:`b:${this.buildingId}`}
        @place-select=${t=>this.onTree(t.detail,!1)} @place-toggle=${t=>this.onTree(t.detail,!0)}></sw-place-tree>
      ${e.pages>1?n`<div class="tree-pager"><sw-pager .page=${e.page} .pages=${e.pages} @page-change=${t=>this.treePage=t.detail.page}></sw-pager></div>`:c}
    </section>`}reachText(e){return a(e==="app"?"טלפון מצומד":e==="wa"?"וואטסאפ":e==="none"?"ללא ערוץ":"ריקה")}buildingPicker(){const e=this.summary?.buildings??[];if(e.length<2)return c;const t=e.map(s=>({id:s.id,label:s.name,count:s.cards}));return n`<sw-dropdown dd-size="sm" label=${a("בניין")} icon="building" .items=${t} .value=${this.buildingId} data-building-picker
      @change=${s=>void this.pickBuilding(s.detail.id)}></sw-dropdown>`}middle(){const e=this.summary?.buildings.find(v=>v.id===this.buildingId),t=n`<h2><span class="t bn" title=${e?.name??""}>${e?.name??""}</span><span class="sp"></span>${this.buildingPicker()}</h2>`;if(Q(this.filters))return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-results>${t}${this.results()}</section>`;const s=M(this.structure),i=G(this.overview?.units),r=s.find(v=>v.id===this.openFloor)??null,d=r?.units??[],l=te(this.lists.paged,Ns,d.length),h=se(d.length,l),g=Math.min(this.floorPage,h);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-tenants-building>
      ${t}
      <div class="mid">
        <tenants-residents-picture .structure=${this.structure} .reach=${i} name=${e?.name??""} selected=${this.unitId} floor=${this.openFloor}
          @unit-pick=${v=>void this.pickUnit(v.detail.id)}
          @floor-pick=${v=>{this.openFloor=v.detail.id,this.floorPage=1,this.treePage=this.treePageNow()}}></tenants-residents-picture>
        ${r?n`<div class="floor" data-floor-list=${r.id}>
          <h3>${a("{floor} · {n} יחידות",{floor:r.name,n:d.length})}</h3>
          <div class="list scrollable grow">
            ${d.slice((g-1)*l,g*l).map(v=>{const w=i.get(v.id),x=w?.reach??"empty";return n`<button type="button" class="well" data-unit-row=${v.id} aria-current=${v.id===this.unitId?"true":"false"} @click=${()=>void this.pickUnit(v.id)}>
                <span class="no" title=${v.label}>${v.label}</span>
                <div class="tx"><b>${v.kind==="vacant"?a("פנויה"):w?.cards?F("residentsCount",this.buildingKind(),{n:w.cards}):F("noResidents",this.buildingKind())}</b>
                  <small>${w?.phones?a("{n} מספרים",{n:w.phones}):a("בלי מספר")}${w?.former?` · ${a("{n} לשעבר",{n:w.former})}`:""}</small></div>
                <span class="tag ${x==="app"?"acc":x==="wa"?"ok":""}">${this.reachText(x)}</span></button>`})}
            ${d.length?c:n`<p class="muted">${a("בקומה הזו אין יחידות.")}</p>`}
          </div>
          ${h>1?n`<sw-pager .page=${g} .pages=${h} @page-change=${v=>this.floorPage=v.detail.page}></sw-pager>`:c}
        </div>`:c}
      </div>
      <div class="legend" aria-hidden="true">
        <span><i style="--c:color-mix(in srgb, var(--sw-accent) 40%, var(--sw-surface))"></i>${a("טלפון מצומד")}</span>
        <span><i style="--c:color-mix(in srgb, var(--sw-success) 45%, var(--sw-surface))"></i>${a("וואטסאפ בלבד")}</span>
        <span><i class="dash"></i>${a("ללא ערוץ קשר")}</span>
        <span><i style="--c:var(--sw-surface-3)"></i>${F("noResidents",this.buildingKind())}</span>
      </div>
    </section>`}results(){if(this.listError)return n`<sw-state-panel state="error" compact heading=${a("הרשימה לא נטענה")} hint=${this.listError} actionLabel=${a("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const e=this.list;if(!e)return n`<sw-state-panel state="loading" compact></sw-state-panel>`;const t=this.lists.paged?je:e.limit,s=this.lists.paged?se(e.total,t):1,i=!!this.overview?.sees_phones;return e.rows.length?n`<p class="muted" data-results-count>${a("{n} כרטיסים מתאימים",{n:e.total})}${!this.lists.paged&&e.total>e.rows.length?` · ${a("מוצגים {m} הראשונים",{m:e.rows.length})}`:""}</p>
      <div class="rows scrollable" role="list" aria-label=${a("תוצאות")}>
        ${e.rows.map(r=>this.resultRow(r,i))}
      </div>
      ${s>1?n`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${s}
        @page-change=${r=>{this.listPage=r.detail.page,this.loadList()}}></sw-pager></div>`:c}`:n`<sw-state-panel icon="search" state="empty" compact heading=${a("אין כרטיסים שמתאימים")} hint=${a("נסו מילה אחרת, או נקו את הסינון.")}
        actionLabel=${a("ניקוי הסינון")} @action=${()=>this.clearFilters()} data-no-results></sw-state-panel>`}resultRow(e,t){const s=e.name||a("כרטיס שנמחק"),i=Ae(e,t),r=a("{unit} {label} · {floor}",{unit:this.unitWord(),label:e.unit_label,floor:e.floor_name}),d=n`<sw-avatar decorative name=${s} size="28"></sw-avatar>
      <div class="tx"><b title=${s}>${s}</b><small>${r} · ${D()[e.role]}</small></div>
      <span class="tags">
        ${i.kind==="masked"?n`<span class="ph num">${i.text}</span>`:c}
        ${e.removed?c:n`<span class="tag ${e.channel==="app"?"acc":e.channel==="wa"?"ok":""}">${Re()[e.channel]}</span>`}
        ${e.status!=="current"?n`<span class="tag ${e.status==="former"?"bad":"warn"}">${ae()[e.status]}</span>`:c}
        ${e.extra_unit?n`<span class="tag" data-extra-row>${a("יחידה נוספת")}</span>`:c}
      </span>`;return e.removed?n`<div class="well" role="listitem" data-result=${e.id} data-removed>${d}</div>`:n`<div role="listitem"><button type="button" class="well" data-result=${e.id} ?data-extra-unit=${!!e.extra_unit} aria-current=${e.id===this.cardId&&(!e.extra_unit||e.unit_id===this.unitId)?"true":"false"}
          @click=${()=>void this.pickUnit(e.unit_id,{cardId:e.id})}>${d}</button></div>`}unitPanel(){const e=this.unitId?J(this.structure,this.unitId):null,t=this.summary?.buildings.find(k=>k.id===this.buildingId),s=this.overview,i=!!s?.can_manage;if(!e)return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit="">
        <sw-state-panel icon="building" state="empty" quiet heading=${a("בחרו דירה")} hint=${a("בתמונת הבניין, ברשימת הקומה או בעץ.")}></sw-state-panel></section>`;const r=this.structure?.floors.find(k=>k.id===e.floor_id),d=G(s?.units).get(e.id),l=s?.limits.phones_per_unit??0,h=d?.phones??0,g=this.unitCards?.cards??[],v=te(this.lists.paged,qe,g.length),w=se(g.length,v),x=Math.min(this.peoplePage,w);return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-tenants-unit=${e.id}>
      <h2><span class="t">${a("{unit} {label}",{unit:this.unitWord(),label:e.label})}</span><small title=${`${r?.name??""} · ${t?.name??""}`}>${r?.name??""} · ${t?.name??""}</small><span class="sp"></span>
        <span class="tag ${l&&h>=l?"warn":""}" data-unit-phones title=${l&&h>=l?a("הדירה הגיעה למגבלת המספרים"):a("מספרי טלפון שונים בדירה, מתוך המגבלה של הבניין")}>${a("{used}/{limit} מספרים",{used:h,limit:l})}</span>
        ${this.opensFiles()?n`<a class="pill mini" data-open-unit-file href=${K("unit",e.id)} title=${a("תיק הדירה")}><sw-icon name="case" size="15"></sw-icon><span class="lb">${a("תיק הדירה")}</span></a>`:c}
        ${i?n`<button type="button" class="pill mini" data-add-to-unit @click=${()=>this.openEditor(null)}><sw-icon name="plus" size="15"></sw-icon><span class="lb">${a("דייר לדירה")}</span></button>`:c}</h2>
      ${this.unitError?n`<sw-state-panel state="error" compact heading=${a("הדירה לא נטענה")} hint=${this.unitError} actionLabel=${a("לנסות שוב")} @action=${()=>void this.pickUnit(e.id,{step:!1})}></sw-state-panel>`:this.unitCards?g.length?n`<div class="unit-top">
            <div class="people scrollable" role="group" aria-label=${a("הדיירים בדירה")}>
              ${g.slice((x-1)*v,x*v).map(k=>n`<button type="button" class="pill who" data-person=${k.id} aria-current=${k.id===this.cardId?"true":"false"} title=${k.name}
                ?data-extra-unit=${!!k.extra_unit} @click=${()=>void this.pickCard(k.id)}><sw-avatar decorative name=${k.name} size="24"></sw-avatar><span>${k.name}</span>${k.extra_unit?n`<sw-icon name="link" size="13" title=${a("יחידה נוספת")}></sw-icon>`:c}</button>`)}
            </div>
            ${w>1?n`<sw-pager .page=${x} .pages=${w} @page-change=${k=>this.peoplePage=k.detail.page}></sw-pager>`:c}
          </div>
          ${this.cardError?n`<sw-state-panel state="error" compact heading=${a("הכרטיס לא נטען")} hint=${this.cardError} actionLabel=${a("לנסות שוב")} @action=${()=>void this.pickCard(this.cardId)}></sw-state-panel>`:this.card?n`<tenants-resident-card .card=${this.card} ?seesPhones=${!!s?.sees_phones} ?canManage=${i} fileHref=${this.opensFiles()?K("card",this.card.id):""}
                contextUnitId=${e.id} unitWord=${this.unitWord()}
                @card-unit-add=${()=>{this.addingUnit=this.card,this.addUnitTo="",this.addUnitError=""}}
                @card-unit-remove=${k=>void this.removeUnit(k.detail.card,k.detail.unitId,k.detail.label)}
                @card-edit=${()=>this.openEditor(this.card)} @card-move=${()=>{this.moving=this.card,this.moveTo="",this.moveError=""}}
                @card-remove=${()=>this.card&&void this.removeResident(this.card)} @card-changed=${()=>void Promise.all([this.refreshBuilding(),this.pickCard(this.cardId)])}></tenants-resident-card>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}`:n`<div class="well" data-empty-unit><div class="tx"><b>${e.kind==="vacant"?a("היחידה מסומנת כפנויה"):a("הדירה ריקה")}</b>
            <small>${a(i?"אין כרטיסי דייר. הוסיפו דייר כדי שיקבל הודעות ויוכל להתחבר לאפליקציה.":"אין כרטיסי דייר.")}</small></div></div>`:n`<sw-state-panel state="loading" compact></sw-state-panel>`}
    </section>`}filtersDialog(){if(!this.filtersOpen)return c;const e=this.filters,t=[{id:"",label:a("כל התפקידים")},{id:"committee_any",label:a("כל חברי הוועד")},...Ue.map(l=>({id:l,label:D()[l]}))],s=[{id:"",label:a("כל הקומות")},...M(this.structure).map(l=>({id:l.id,label:l.name}))],i=a("הכול"),r=!!this.overview?.can_manage,d=r?["app","wa","none"]:["app","none"];return n`<sw-dialog open heading=${a("סינון הדיירים")} @close=${()=>this.filtersOpen=!1}>
      <div class="fgrid" data-filters>
        ${r?n`<sw-segmented block label=${a("מצב")} .options=${[{value:"current",label:ae().current},{value:"former",label:ae().former},{value:"all",label:i}]} .value=${e.status}
          data-filter="status" @change=${l=>this.setFilters({status:l.detail.value})}></sw-segmented>`:c}
        <sw-segmented block label=${a("ערוץ קשר")} .options=${[{value:"",label:i},...d.map(l=>({value:l,label:Re()[l]}))]} .value=${e.channel}
          data-filter="channel" @change=${l=>this.setFilters({channel:l.detail.value})}></sw-segmented>
        ${r?n`<sw-segmented block label=${a("הסכמה לוואטסאפ")} .options=${[{value:"",label:i},...["yes","no","unknown"].map(l=>({value:l,label:re()[l]}))]} .value=${e.consent}
          data-filter="consent" @change=${l=>this.setFilters({consent:l.detail.value})}></sw-segmented>`:c}
        <sw-dropdown block label=${a("תפקיד")} .items=${t} .value=${e.role} data-filter="role" @change=${l=>this.setFilters({role:l.detail.id})}></sw-dropdown>
        <sw-dropdown block label=${a("קומה")} .items=${s} .value=${e.floorId} data-filter="floor" @change=${l=>this.setFilters({floorId:l.detail.id,unitId:""})}></sw-dropdown>
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" ?disabled=${!Q(e)} @click=${()=>this.clearFilters()}>${a("ניקוי")}</button>
        <button type="button" class="pill primary" @click=${()=>this.filtersOpen=!1}>${a("הצגת התוצאות")}</button>
      </div>
    </sw-dialog>`}unitDialog(){const e=this.addingUnit;if(!e)return c;const t=Ct(this.structure,e).map(({floor:s,unit:i})=>({id:i.id,label:a("{unit} {label}",{unit:this.unitWord(),label:i.label}),group:s.name}));return n`<sw-dialog open heading=${a("יחידה נוספת ל{name}",{name:e.name})} @close=${()=>this.addingUnit=null}>
      <div class="fgrid" data-unit-dialog>
        <sw-dropdown block label=${a("היחידה")} .items=${t} .value=${this.addUnitTo} placeholder=${a("בחרו יחידה")} @change=${s=>this.addUnitTo=s.detail.id}></sw-dropdown>
        <p class="muted">${a("אותו אדם, אותו כרטיס: הודעה תגיע אליו פעם אחת, וכל יחידה תקבל חיוב משלה. המגבלה של מספרים לדירה נבדקת ביחידה שנבחרה.")}</p>
        ${this.addUnitError?n`<div class="err" role="alert" data-unit-error>${this.addUnitError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.addingUnit=null}>${a("ביטול")}</button>
        <button type="button" class="pill primary" data-unit-save ?disabled=${!this.addUnitTo} @click=${()=>void this.addUnit()}>${a("הוספה")}</button>
      </div>
    </sw-dialog>`}moveDialog(){const e=this.moving;if(!e)return c;const t=M(this.structure).flatMap(s=>s.units.filter(i=>i.id!==e.unit_id).map(i=>({id:i.id,label:a("{unit} {label}",{unit:this.unitWord(),label:i.label}),group:s.name})));return n`<sw-dialog open heading=${a("העברת {name} לדירה אחרת",{name:e.name})} @close=${()=>this.moving=null}>
      <div class="fgrid" data-move-dialog>
        <sw-dropdown block label=${a("הדירה החדשה")} .items=${t} .value=${this.moveTo} placeholder=${a("בחרו דירה")} @change=${s=>this.moveTo=s.detail.id}></sw-dropdown>
        <p class="muted">${a("המספר, ההסכמה והטלפונים המצומדים עוברים עם הכרטיס. המגבלה של מספרים לדירה נבדקת בדירה החדשה.")}</p>
        ${this.moveError?n`<div class="err" role="alert" data-move-error>${this.moveError}</div>`:c}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.moving=null}>${a("ביטול")}</button>
        <button type="button" class="pill primary" data-move-save ?disabled=${!this.moveTo} @click=${()=>void this.move()}>${a("העברה")}</button>
      </div>
    </sw-dialog>`}opensFiles(){const e=this.summary?.buildings.find(t=>t.id===this.buildingId);return!!(this.summary?.can.file||e?.committee)}render(){const e=_s(this.route?.segments);if(e)return n`<tenants-file .scope=${e.scope} .subjectId=${e.id}></tenants-file>`;if(this.off)return n`<sw-state-panel icon="users" state="empty" heading=${a("ניהול הדיירים לא פעיל")} hint=${a("המודול כבוי במערכת הזו, או שאין לכם הרשאה לראות דיירים.")} data-tenants-off></sw-state-panel>`;if(this.loadError)return n`<sw-state-panel state="error" heading=${a("הדיירים לא נטענו")} hint=${this.loadError} actionLabel=${a("לנסות שוב")} @action=${()=>void this.loadSummary()}></sw-state-panel>`;const t=this.summary;if(!t)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${a("אין בניינים להצגה")} hint=${a("אין בניין באתר שמותר לכם לראות בו דיירים, או שעוד לא הוגדרו בניינים בעץ המבנה של האתר.")} data-no-buildings></sw-state-panel>`;const s=t.buildings.find(h=>h.id===this.buildingId),i=this.overview,r=vt(this.filters)-(this.filters.q.trim()?1:0),d=i?.sees_phones?a("חיפוש לפי שם, דירה או מספר טלפון"):a("חיפוש לפי שם או דירה"),l=this.unitId?J(this.structure,this.unitId):null;return n`
      <div class="bar">
        <sw-field type="search" .value=${this.searchText} placeholder=${d} label=${a("חיפוש דיירים")} data-search
          @input=${h=>this.onSearch(h.target.value)} @search-clear=${()=>this.onSearch("")}></sw-field>
        <button type="button" class="pill" data-open-filters aria-haspopup="dialog" @click=${()=>this.filtersOpen=!0}>
          <sw-icon name="filter" size="16"></sw-icon><span class="filters-lb">${a("סינון")}</span>${r?n`<span class="tag acc num" data-filter-count>${r}</span>`:c}</button>
        ${Q(this.filters)?n`<button type="button" class="pill" data-clear-filters @click=${()=>this.clearFilters()}><sw-icon name="close" size="15"></sw-icon>${a("ניקוי")}</button>`:c}
        <span class="sp"></span>
        ${i?.can_manage?n`<tenants-invite-key buildingId=${this.buildingId} unitId=${this.unitId} .structure=${this.structure}></tenants-invite-key>`:c}
        ${i?.can_manage?n`<button type="button" class="pill primary" data-new-card ?disabled=${!l} title=${l?"":a("בחרו דירה קודם")} @click=${()=>this.openEditor(null)}>
          <sw-icon name="plus" size="16"></sw-icon><span class="lb">${a("כרטיס דייר חדש")}</span></button>`:c}
      </div>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:c}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${a("תצוגה")} .options=${[{value:"building",label:a("הבניין")},{value:"unit",label:a("הדירה")}]} .value=${this.step}
        @change=${h=>this.step=h.detail.value}></sw-segmented>
      ${this.buildingError?n`<sw-state-panel state="error" heading=${a("הבניין לא נטען")} hint=${this.buildingError} actionLabel=${a("לנסות שוב")} @action=${()=>void this.pickBuilding(this.buildingId)}></sw-state-panel>`:this.structure?n`<div class="cols">${this.tree()}${this.middle()}${this.unitPanel()}</div>`:n`<sw-state-panel state="loading"></sw-state-panel>`}
      <tenants-resident-editor .open=${this.editorOpen} .card=${this.editorCard} unitId=${this.editorCard?.unit_id??this.unitId}
        unitName=${l?a("{unit} {label} · {building}",{unit:this.unitWord(),label:l.label,building:s?.name??""}):""}
        .unitPhones=${G(i?.units).get(this.editorCard?.unit_id??this.unitId)?.phones??0} .limit=${i?.limits.phones_per_unit??0}
        @close=${()=>this.editorOpen=!1} @saved=${h=>void this.onSaved(h.detail.card)}></tenants-resident-editor>
      ${this.filtersDialog()}
      ${this.moveDialog()}
      ${this.unitDialog()}`}};m.styles=[W,B`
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
  `];f([b({attribute:!1})],m.prototype,"route",2);f([p()],m.prototype,"summary",2);f([p()],m.prototype,"loadError",2);f([p()],m.prototype,"off",2);f([p()],m.prototype,"buildingId",2);f([p()],m.prototype,"structure",2);f([p()],m.prototype,"overview",2);f([p()],m.prototype,"buildingError",2);f([p()],m.prototype,"openFloor",2);f([p()],m.prototype,"unitId",2);f([p()],m.prototype,"treePage",2);f([p()],m.prototype,"treeFit",2);f([p()],m.prototype,"floorPage",2);f([p()],m.prototype,"filters",2);f([p()],m.prototype,"searchText",2);f([p()],m.prototype,"listPage",2);f([p()],m.prototype,"list",2);f([p()],m.prototype,"listError",2);f([p()],m.prototype,"unitCards",2);f([p()],m.prototype,"unitError",2);f([p()],m.prototype,"peoplePage",2);f([p()],m.prototype,"cardId",2);f([p()],m.prototype,"card",2);f([p()],m.prototype,"cardError",2);f([p()],m.prototype,"step",2);f([p()],m.prototype,"editorOpen",2);f([p()],m.prototype,"editorCard",2);f([p()],m.prototype,"moving",2);f([p()],m.prototype,"moveTo",2);f([p()],m.prototype,"moveError",2);f([p()],m.prototype,"addingUnit",2);f([p()],m.prototype,"addUnitTo",2);f([p()],m.prototype,"addUnitError",2);f([p()],m.prototype,"filtersOpen",2);f([p()],m.prototype,"notice",2);m=f([q("tenants-residents")],m);export{m as TenantsResidents};
