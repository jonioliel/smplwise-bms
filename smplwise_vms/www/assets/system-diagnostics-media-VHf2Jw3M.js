import{b0 as ee,b2 as se,b1 as ae,n as L,E as R,o as $,a as A,A as c,b as i,q as z,K as te,qr as y,qs as m,qt as le,e_ as ie,N as x,e1 as ne,qu as P,qv as M,qw as T,qx as I,hm as re,dN as de,qy as ce,z as h,qz as oe,qA as pe,qB as k,qC as ue,qD as W,qE as $e,qF as ve,b4 as me,cf as o,b3 as E,li as we,qG as q,lq as V,qH as be,qI as fe,qJ as ge,qK as _e,qL as ye,qM as ke,fb as Ee,qN as xe,qO as Se}from"./index-CW9WyD-c.js";import{listRoles as he}from"./access-DJEZlZyp.js";import{b as Ne}from"./bubble-chrome-Cds3oSzW.js";import{t as w}from"./system-b-CRt7_IOp.js";import{f as Te}from"./ha-bridge-BuwCzb_W.js";import{r as Ce}from"./skins-BJhFyHRm.js";import{t as s}from"./system-a-D42BbTCx.js";import{c as Oe}from"./confirm-dialog-BBQ8_J4J.js";import{Q as Le,b as Re,c as Ae,m as ze,d as De,O as Pe,o as Me}from"./quality-mode-CsxVhMbN.js";import{R as Ie}from"./quality-ladder-l-GnqPBF.js";import{s as We}from"./plan-quality-BJdWJUcP.js";import{W as qe,d as Ve,w as B,e as Be}from"./wall-phone-bar-D44uRxy4.js";import{i as H,m as He,f as Ue,b as je,n as Fe,o as Ke}from"./wall-paging-DJDGWMHq.js";import{a as U,u as j,e as Qe,G as C}from"./wall-layout-DZ1wYY1y.js";import{S as Ye}from"./system-diagnostics-DCnHYMEq.js";import"./sw-logo-art-PLtEZJxU.js";import"./skin-control-BLX-cGOK.js";import"./map-mXHntTL8.js";import"./media-CfNpPJ8C.js";import"./sub-area-rows-Bj7IVNNm.js";import"./wall-filter-D0t9n4Hu.js";import"./static-CqcR-Eln.js";import"./read-back-CFsLevBL.js";import"./settings-07Mi0uTx.js";import"./long-lists-CaMVyMwN.js";import"./toast-controller-BPX0Tkjm.js";import"./edit-conflict-box-CGVwqlox.js";import"./sw-edit-conflict-wdnBws6f.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-BFijSsEH.js";import"./ha-sync-status-533bCIL3.js";const O={label:"חיפוש בפינה העליונה",hint:"כבוי כברירת מחדל: חיפוש מאפשר להגיע למקומות שלא בטוח שרוצים שמשתמש יגיע אליהם. מנהל מערכת תמיד יכול כשהוא פעיל.",off:"כבוי (ברירת מחדל)",admins:"למנהלי מערכת בלבד",roles:"למנהלי מערכת ולתפקידים שנבחרו",all:"לכל המשתמשים",rolesTitle:"התפקידים שרואים את החיפוש"},Y=ee("en","i18n/search-access","en");function S(e){return(ae(["en"])==="en"?Y[e]:O[e])??O[e]}se("i18n/search-access",{he:O,en:Y});const G=["off","admins","roles","all"];function J(e){return[...new Set(String(e??"").split(",").map(t=>t.trim()).filter(Boolean))]}function Ge(e,t,l){const n=new Set(e);return l?n.add(t):n.delete(t),[...n]}function X(e){return G.includes(e)?e:"off"}var Je=Object.defineProperty,Xe=Object.getOwnPropertyDescriptor,_=(e,t,l,n)=>{for(var d=n>1?void 0:n?Xe(t,l):t,a=e.length-1,r;a>=0;a--)(r=e[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&Je(t,l,d),d};let b=class extends A{constructor(){super(...arguments),this.mode="off",this.roles="",this.disabled=!1,this.options=[],this.loaded=!1}willUpdate(){this.mode==="roles"&&!this.disabled&&!this.loaded&&(this.loaded=!0,he().then(e=>this.options=e.roles.filter(t=>t.id!=="system_admin")).catch(()=>this.loaded=!1))}emit(e,t){this.dispatchEvent(new CustomEvent("sw-search-access-change",{detail:{mode:e,roles:t.join(",")},bubbles:!0,composed:!0}))}render(){const e=X(this.mode),t=J(this.roles);return i`
      <sw-field class="ctl"><select data-set-global-search ?disabled=${this.disabled} @change=${l=>this.emit(l.target.value,t)}>
        ${G.map(l=>i`<option value=${l} ?selected=${l===e}>${S(l)}</option>`)}
      </select></sw-field>
      ${e==="roles"?i`<div class="roles" data-search-roles role="group" aria-label=${S("rolesTitle")}>
            ${this.options.map(l=>i`<label class="role"><input type="checkbox" data-search-role=${l.id} .checked=${t.includes(l.id)} ?disabled=${this.disabled}
              @change=${n=>this.emit(e,Ge(t,l.id,n.target.checked))} />${l.name}</label>`)}
          </div>`:c}
    `}};b.styles=L`
    :host { display: grid; gap: var(--sw-s-2); }
    .roles { display: flex; flex-wrap: wrap; gap: var(--sw-s-2) var(--sw-s-4); }
    label.role { display: inline-flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm, 0.875rem); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm, 0.875rem); }
  `;_([R()],b.prototype,"mode",2);_([R()],b.prototype,"roles",2);_([R({type:Boolean})],b.prototype,"disabled",2);_([$()],b.prototype,"options",2);b=_([z("sw-search-access")],b);var Ze=Object.defineProperty,es=Object.getOwnPropertyDescriptor,f=(e,t,l,n)=>{for(var d=n>1?void 0:n?es(t,l):t,a=e.length-1,r;a>=0;a--)(r=e[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&Ze(t,l,d),d};let v=class extends A{constructor(){super(...arguments),this.bubbleSkin=new te(this),this.draft={...y()},this.display={...m()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=le(()=>{this.dirty||(this.draft={...y()})}),this.stopDisplay=ie(()=>{this.displayDirty||(this.display={...m()})}),x()&&ne().then(e=>{this.canEdit=e.can_edit,P(e.settings["timeline.colors"]),M(e.settings),this.draft={...y()},this.display={...m()}}).catch(()=>{})}disconnectedCallback(){this.stop?.(),this.stopDisplay?.(),super.disconnectedCallback()}get colorsDirty(){const e=y();return T.some(t=>this.draft[t]!==e[t])}get displayDirty(){const e=m();return this.display.helper_line!==e.helper_line||this.display.diagnostics!==e.diagnostics}get dirty(){return this.colorsDirty||this.displayDirty}get atDefaults(){return T.every(e=>this.draft[e]===I[e])}pick(e,t){this.draft={...this.draft,[e]:t},this.message=""}setDisplay(e,t){this.display={...this.display,[e]:t},this.message=""}reset(){this.draft={...I},this.message=""}async save(){this.busy=!0,this.error="";try{const e={};this.colorsDirty&&(e["timeline.colors"]=this.draft),this.display.helper_line!==m().helper_line&&(e["playback.helper_line"]=this.display.helper_line),this.display.diagnostics!==m().diagnostics&&(e["playback.diagnostics"]=this.display.diagnostics);const t=await re(e);de(),P(t.settings["timeline.colors"]),M(t.settings),this.draft=ce(t.settings["timeline.colors"]),this.display={...m()},this.message=w("הצבעים נשמרו"),setTimeout(()=>this.message="",2500)}catch(e){this.error=h(e)}finally{this.busy=!1}}render(){const e=this.canEdit&&x();return i`<sw-card heading=${w("צבעי ציר הזמן")} data-timeline-colors>
      ${T.map(t=>{const l=oe(this.draft[t])??"#000000",n=pe(this.draft,t).map(d=>k[d]);return i`<div class="row" data-timeline-option=${t}>
          <span class="name"><i class="dot" style="--c:${l}" data-timeline-dot></i><span class="lbl">${k[t]}</span></span>
          <span class="sw" role="group" aria-label=${k[t]}>
            ${Object.entries(ue).map(([d,a])=>i`<button type="button" style="--c:${a.hex}" title=${a.label} aria-label=${a.label} aria-pressed=${this.draft[t]===d?"true":"false"} data-timeline-swatch=${d} ?disabled=${!e||this.busy} @click=${()=>this.pick(t,d)}></button>`)}
            <input type="color" .value=${l} aria-label=${`${k[t]}: ${w("צבע מותאם")}`} data-timeline-custom ?disabled=${!e||this.busy} @change=${d=>this.pick(t,d.target.value.toLowerCase())} />
          </span>
          ${n.length?i`<span class="warn" role="note" data-timeline-warning>${w("דומה ל{names}",{names:n.join(", ")})}</span>`:c}
        </div>`})}
      <h4>${w("תצוגה")}</h4>
      ${["helper_line","diagnostics"].map(t=>i`<div class="row" data-playback-display=${t}>
          <span class="name"><span class="lbl">${W[t]}</span></span>
          <sw-segmented radio size="sm" label=${W[t]} value=${this.display[t]} ?disabled=${!e||this.busy}
            @change=${l=>this.setDisplay(t,l.detail.value)}
            .options=${$e.map(l=>({value:l,label:ve[l],attrs:{"data-visibility":l}}))}></sw-segmented>
        </div>`)}
      ${e?i`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-timeline-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${w("שמור")}</sw-button>
            <sw-button variant="ghost" size="sm" data-timeline-reset ?disabled=${this.atDefaults||this.busy} @click=${()=>this.reset()}>${w("איפוס לברירת מחדל")}</sw-button>
            ${this.message?i`<span class="ok" role="status" data-timeline-message>${this.message}</span>`:c}
            ${this.error?i`<span class="err" role="alert">${this.error}</span>`:c}
          </div>`:c}
    </sw-card>`}};v.styles=[L`
    :host {
      display: block;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(96px, 150px) 1fr;
      align-items: center;
      gap: 6px 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    .name {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: var(--sw-fw-medium);
    }
    .dot {
      inline-size: 14px;
      block-size: 14px;
      border-radius: 50%;
      background: var(--c);
      box-shadow: 0 0 0 1px var(--sw-border-strong);
      flex: none;
    }
    .sw {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .sw button {
      inline-size: 24px;
      block-size: 24px;
      border-radius: 50%;
      border: 2px solid transparent;
      background: var(--c);
      padding: 0;
      cursor: pointer;
      box-shadow: 0 0 0 1px var(--sw-border-strong);
    }
    .sw button[aria-pressed='true'] {
      border-color: var(--sw-surface);
      box-shadow: 0 0 0 2px var(--sw-text);
    }
    .sw button:disabled,
    .sw input:disabled {
      cursor: default;
      opacity: 0.6;
    }
    .sw button:focus-visible,
    .sw input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .sw input[type='color'] {
      inline-size: 28px;
      block-size: 28px;
      padding: 0;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-xs);
      background: none;
      cursor: pointer;
    }
    h4 {
      margin: 14px 0 2px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .warn {
      grid-column: 1 / -1;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-block-start: 12px;
    }
    .ok {
      color: var(--sw-live);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 480px) {
      .row {
        grid-template-columns: 1fr;
      }
    }
  `,Ne];f([$()],v.prototype,"draft",2);f([$()],v.prototype,"display",2);f([$()],v.prototype,"canEdit",2);f([$()],v.prototype,"busy",2);f([$()],v.prototype,"message",2);f([$()],v.prototype,"error",2);v=f([z("system-timeline-colors")],v);const ss=(e=!1)=>me(`system/video-services/webrtc-reach${e?"?fresh=true":""}`);function as(e){return e==="outside_ok"||e==="outside_relay"?"live":e==="outside_failing"?"error":e==="inside_only"?"stale":"neutral"}function ts(e){switch(e){case"outside_relay":return o("נגיש מבחוץ (דרך ממסר)");case"outside_ok":return o("נגיש מבחוץ");case"outside_failing":return o("מבחוץ לא מתחבר");case"inside_only":return o("רק בתוך רשת האתר");default:return o("עוד לא ידוע")}}function ls(e){const t=String(e.listen_port);switch(e.verdict){case"outside_relay":return o("וידאו חי ב־WebRTC מגיע גם לצופים מחוץ לאתר דרך שרת ממסר (TURN), בלי הפניית שער בנתב.");case"outside_ok":return o("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, כך ש־WebRTC אמור לעבוד גם מחוץ לאתר - בתנאי שהשער הזה מופנה בנתב.",{port:t});case"outside_failing":return o("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, אבל צופים מחוץ לאתר לא הצליחו להתחבר ב־WebRTC ועברו ל־MSE. כנראה השער לא מופנה בנתב.",{port:t});case"inside_only":return o("WebRTC עובד רק בתוך רשת האתר. צופים מחוץ לאתר מקבלים את הווידאו ב־MSE - הוא עובד, עם השהיה מעט גדולה יותר.");default:return o("עוד אין מספיק מידע. פתחו מצלמה אחת בשידור חי ובדקו שוב.")}}function is(e,t){const l=String(t);switch(e){case"forward_port":return o("להפנות בנתב את שער {port} (TCP וגם UDP) לשרת שעליו המערכת רצה.",{port:l});case"add_candidate":return o("להוסיף לתצורת go2rtc, בסעיף webrtc, את השורה candidates: [stun:{port}] - כך go2rtc מפרסם את הכתובת הציבורית בשער הקבוע.",{port:l});case"turn_relay":return o("או: להשתמש בשרת ממסר (TURN) - אז אין צורך בהפניית שער.");case"check_forward":return o("לוודא שבנתב שער {port} (TCP וגם UDP) מופנה לשרת שעליו המערכת רצה.",{port:l});default:return o("לפתוח מצלמה בשידור חי ולבדוק שוב.")}}function ns(e,t){switch(e){case"private":return o("כתובות ברשת המקומית");case"cgnat_vpn":return o("כתובות VPN או רשת ספק משותפת");case"mdns":return o("שמות מקומיים");case"relay":return o("שרת ממסר (TURN)");case"public_fixed":return o("כתובת ציבורית בשער {port}",{port:String(t)});default:return o("כתובת ציבורית בשער אקראי (לא נגישה מבחוץ)")}}function rs(e){return e==="public_fixed"||e==="relay"}function ds(e){switch(e.config.state){case"read":return e.config.webrtc_section?o("תצורת go2rtc נקראה (קריאה בלבד): {candidates} כתובות מוגדרות לפרסום, {servers} שרתי ICE.",{candidates:String(e.config.candidates),servers:String(e.config.ice_servers)}):o("תצורת go2rtc נקראה (קריאה בלבד): אין בה סעיף webrtc - go2rtc מפרסם רק את הכתובות שהוא מוצא בעצמו.");case"no_file":return o("ל־go2rtc אין קובץ תצורה שאפשר לקרוא; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"forbidden":return o("go2rtc סירב לקריאת התצורה; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"not_configured":return o("כתובת שירות הווידאו לא הוגדרה.");default:return o("לא ניתן היה לקרוא את תצורת go2rtc כרגע.")}}function cs(e){const{remote:t,local:l}=e.observed.ice_timeouts;if(!t&&!l)return"";const n=o("ב־24 השעות האחרונות נגנים עברו ל־MSE כי WebRTC לא התחבר: {remote} פעמים בגישה מרחוק, {local} פעמים בממשק הרגיל.",{remote:String(t),local:String(l)});return e.notes.includes("single_viewer_ice_timeout")?`${n} ${o("הדיווח הגיע מצופה אחד בלבד - זה לא מספיק כדי לקבוע שהשער לא מופנה.")}`:n}var os=Object.defineProperty,ps=Object.getOwnPropertyDescriptor,N=(e,t,l,n)=>{for(var d=n>1?void 0:n?ps(t,l):t,a=e.length-1,r;a>=0;a--)(r=e[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&os(t,l,d),d};const us=["public_fixed","relay","public_random","cgnat_vpn","private","mdns"];let g=class extends A{constructor(){super(...arguments),this.view=null,this.loading=!1,this.error=""}connectedCallback(){super.connectedCallback(),!this.view&&!this.loading&&this.load(!1)}async load(e){this.loading=!0,this.error="";try{this.view=await ss(e)}catch(t){this.error=h(t)}finally{this.loading=!1}}render(){const e=this.view,t=e?us.filter(n=>(e.observed.classes[n]??0)>0||e.configured_classes.includes(n)):[],l=e?cs(e):"";return i`<div data-webrtc-reach=${e?.verdict??""}>
      <div class="head">
        <span class="title">${E("WebRTC מחוץ לאתר")}${e?i`<sw-badge kind=${as(e.verdict)} label=${ts(e.verdict)} data-reach-verdict></sw-badge>`:c}</span>
        <sw-button size="sm" icon="refresh" ?disabled=${this.loading} data-reach-refresh @click=${()=>this.load(!0)}>${E("בדיקה מחדש")}</sw-button>
      </div>
      ${e?i`<div class="text" data-reach-text>${ls(e)}</div>
            ${t.length?i`<div class="muted">${E("מה שירות הווידאו מציע לדפדפן (סוגי כתובות בלבד):")}</div>
                  <div class="classes" data-reach-classes>${t.map(n=>i`<span class="cls" data-reach-class=${n} ?data-outside=${rs(n)}>${ns(n,e.listen_port)}</span>`)}</div>`:c}
            ${l?i`<div class="muted" data-reach-fallbacks>${l}</div>`:c}
            <div class="muted" data-reach-config>${ds(e)}</div>
            ${e.steps.length?i`<ol data-reach-steps>${e.steps.map(n=>i`<li data-reach-step=${n}>${is(n,e.listen_port)}</li>`)}</ol>`:c}`:this.loading?i`<div class="muted">${E("בודק…")}</div>`:c}
      ${this.error?i`<div class="err" data-reach-error>${this.error}</div>`:c}
    </div>`}};g.styles=L`
    :host { display: block; direction: rtl; font: inherit; color: inherit; margin-block-start: var(--sw-s-3); padding-block-start: calc(var(--sw-s-5) / 2); border-block-start: thin solid var(--sw-border); }
    .head { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); flex-wrap: wrap; margin-block-end: var(--sw-s-1h); }
    .title { font-weight: 600; display: flex; align-items: center; gap: var(--sw-s-2); }
    .text { font-size: var(--sw-fs-base); margin-block-end: var(--sw-s-1h); }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .classes { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); margin-block: var(--sw-s-1h); }
    .cls { padding: calc(var(--sw-s-1) / 2) var(--sw-s-2); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-xs); }
    .cls[data-outside] { outline: thin solid var(--sw-success-text); }
    ol { margin: var(--sw-s-1h) 0 0; padding-inline-start: var(--sw-s-5); display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-base); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-base); }
  `;N([$()],g.prototype,"view",2);N([$()],g.prototype,"loading",2);N([$()],g.prototype,"error",2);g=N([z("sw-webrtc-reach")],g);const $s=[["auto",s("אוטומטי — ברירת המחדל")],["sub",s("תמיד זרם משני")],["transcode",s("תמיד המרה")],["off",s("כבוי (הזרם כמו שהוא)")]],vs=[["skip",s("לדלג ולהמשיך — ברירת המחדל")],["stop",s("לעצור את כל שינוי הקידוד")]],F=4,ms=[0,1,2,3,4,6,8,12,16],ws=[["grid",s("רשת (מומלץ)")],["focus",s("מוקד")],["floors",s("לפי קומות (חדר בקרה)")]],bs=e=>e>0&&!C.includes(e)?[...C,e].sort((t,l)=>t-l):[...C];function fs(e){const t=e.h265Device;if(!t)return c;const l=p=>{const u=new Date(p);return`${String(u.getDate()).padStart(2,"0")}.${String(u.getMonth()+1).padStart(2,"0")}`},n=p=>{const u=t.memory[p];return t.report[p].ok?u?.deviceWide&&u.stillPlays.length?s("לא מפענח, חוץ מזרמים שכבר פוענחו כאן ({sizes}) (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})",{sizes:u.stillPlays.slice(0,3).join(", ")+(u.stillPlays.length>3?" …":""),until:l(u.until)}):u?.deviceWide?s("לא מפענח (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})",{until:l(u.until)}):u?s("מפענח; זרמים שלא פוענחו כאן: {n} (ייבדקו שוב ב־{until})",{n:u.shapes,until:l(u.until)}):s("מפענח"):s("לא מפענח")},d={webrtc:t.report.webrtc.ok&&!t.memory.webrtc?.deviceWide,mse:t.report.mse.ok&&!t.memory.mse?.deviceWide},a=d.webrtc&&d.mse?s("WebRTC ו־MSE"):d.webrtc?s("WebRTC בלבד"):d.mse?s("MSE בלבד"):s("זרם חלופי"),r=!!(t.memory.webrtc||t.memory.mse);return i`<div class="row" data-h265-device data-h265-webrtc=${d.webrtc?"yes":"no"} data-h265-mse=${d.mse?"yes":"no"} data-h265-via=${`${t.report.webrtc.via},${t.report.mse.via}`}>
    <span class="lbl">${s("H.265 במכשיר הזה")}<span class="muted" data-h265-device-line>${s("WebRTC: {webrtc} · MSE: {mse}. נבדק בדפדפן הזה בלבד; מה שהמכשיר לא מפענח מוצג אוטומטית בזרם חלופי",{webrtc:n("webrtc"),mse:n("mse")})}</span></span>
    <span class="end"><sw-badge kind=${d.webrtc||d.mse?"live":"neutral"} label=${a}></sw-badge>${r?i`<sw-button size="sm" variant="ghost" data-h265-reset @click=${()=>e.resetH265Device()}>${s("איפוס")}</sw-button>`:c}</span>
  </div>`}function gs(e){const t=x(),l=Object.keys(e.draft).length>0,n=we(),d=n?[["devices",s("ראשי (ברירת מחדל)")],["explore",s("מפת קומה")]]:[["devices",s("ראשי (ברירת מחדל)")],["explore",s("מפת קומה")],["live",s("סקירה (לייב)")],["wall",s("כל המצלמות")],["events",s("מרכז אירועים")],["playback",s("הקלטות")]];return i`<div class="sections">
    ${n?e.renderNvrLessNotice(s("הגדרות הווידאו וההקלטות אינן בשימוש")):c}
    <sw-card heading=${n?s("תצוגה ומפה"):s("תעבורת וידאו")} subheading=${n?s("מסך הפתיחה, המפה והתלת-ממד"):s("ברירת המחדל לכל הנגנים; כל נגן יכול לעקוף אותה לדפדפן הנוכחי")}>
      ${n?c:i`<div class="row"><span class="lbl">${s("תעבורה ברירת מחדל")}<span class="muted">${s("אוטומטי (ברירת המחדל): WebRTC תחילה (השהיה נמוכה), ו־MSE רק כש־WebRTC אינו זמין · WebRTC בלבד: לעולם לא MSE · MSE בלבד: בחירה מכוונת ללקוח שאצלו WebRTC בלתי אפשרי (אין UDP ישיר ל־go2rtc: Ingress, Cloudflare, CGNAT)")}</span></span>
        <sw-field class="ctl"><select data-set-transport-default ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.transport_default",a.target.value)}>
          ${["auto","webrtc","mse"].map(a=>i`<option value=${a} ?selected=${(e.value("media.transport_default")??q)===a}>${a===q?s("{transportLabel} — ברירת המחדל",{transportLabel:V(a)}):V(a)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("הודעות על אופן ההזרמה")}<span class="muted">${s("הודעה על הנגן כשהווידאו עובר ב־MSE במקום WebRTC, ושורות ההסבר מתחת למצלמה. כבוי (ברירת מחדל): המסך נקי, והתג על הנגן ממשיך להראות מה מתנגן ומסביר בריחוף. הפעלה מתאימה למי שבודק בעיית תעבורה")}</span></span>
        <sw-field class="ctl"><select data-set-video-notices ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.video_notices",a.target.value)}>
          <option value="false" ?selected=${String(e.value("media.video_notices")??"false")!=="true"}>${s("מוסתרות")}</option><option value="true" ?selected=${String(e.value("media.video_notices")??"false")==="true"}>${s("מוצגות")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("קידוד H.265 בדפדפן")}<span class="muted">${s("H.265 (וגם H.265+) מוצג כמו שהוא בכל מכשיר שמפענח אותו; הנגן בודק את המכשיר עצמו. ההגדרה קובעת מה יוצג במכשיר שלא מפענח: אוטומטי (ברירת מחדל): הזרם האחר של המצלמה כשהוא H.264, אחרת המרה ל־H.264 בשרת הווידאו, אחרת תמונה מתעדכנת או הודעה על האריח · תמיד זרם משני: רק הזרם האחר · תמיד המרה: רק המרה · כבוי: הזרם כמו שהוא. קידוד ה־NVR לא משתנה")}</span></span>
        <sw-field class="ctl"><select data-set-h265-policy ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.h265_policy",a.target.value)}>
          ${$s.map(([a,r])=>i`<option value=${a} ?selected=${be(e.value("media.h265_policy"))===a}>${r}</option>`)}
        </select></sw-field></div>
      ${fs(e)}
      <div class="row"><span class="lbl">${s("המרות במקביל")}<span class="muted">${s("כמה מצלמות שונות מומרות ל־H.264 בו־זמנית. ההמרה רצה בשרת הווידאו (go2rtc), לא ב־Arx, וכבדה על המעבד שלו. מעבר למכסה האריח מציג תמונה מתעדכנת עם הודעה. 0 = בלי המרה")}</span></span>
        <sw-field class="ctl"><select data-set-h265-transcodes ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.h265_max_transcodes",Number(a.target.value))}>
          ${ms.map(a=>i`<option value=${a} ?selected=${Number(e.value("media.h265_max_transcodes")??F)===a}>${a===F?s("{n} — ברירת המחדל",{n:a}):a===0?s("0 — בלי המרה"):a}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("האצת חומרה בהמרה")}<span class="muted">${s("כבוי (ברירת מחדל): ההמרה ל־H.264 רצה במעבד של שרת הווידאו (go2rtc). אוטומטי: go2rtc בודק פעם אחת, כשהוא עולה, אם יש במחשב שלו מאיץ וידאו, ומשתמש בו. להפעיל רק אחרי בדיקה במחשב הזה: מאיצים שונים מוגבלים ברזולוציה או במספר ההמרות, ואם המאיץ נכשל באמצע אין חזרה אוטומטית למעבד. חל רק על ההמרות של Arx")}</span></span>
        <sw-field class="ctl"><select data-set-h265-hw ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.h265_transcode_hw",a.target.value)}>
          <option value="off" ?selected=${e.value("media.h265_transcode_hw")!=="auto"}>${s("כבוי (במעבד) — ברירת המחדל")}</option><option value="auto" ?selected=${e.value("media.h265_transcode_hw")==="auto"}>${s("אוטומטי (מאיץ וידאו)")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מצלמה שה־NVR מסרב לשנות")}<span class="muted">${s("בשינוי הקידוד במקליט לכמה מצלמות (למשל הכל ל־H.264). לדלג ולהמשיך (ברירת מחדל): המצלמה נשארת כמו שהיא, נרשמת בדוח הבדיקה, ושינוי הקידוד ממשיך · לעצור: שינוי הקידוד נעצר במצלמה הראשונה שנדחתה. אפשר לשנות גם לפני כל שינוי קידוד")}</span></span>
        <sw-field class="ctl"><select data-set-batch-refusal ?disabled=${!t||!e.canEdit} @change=${a=>e.set("nvr.batch_on_refusal",a.target.value)}>
          ${vs.map(([a,r])=>i`<option value=${a} ?selected=${(e.value("nvr.batch_on_refusal")==="stop"?"stop":"skip")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("פרופיל לקיר המצלמות")}<span class="muted">${s("משני חוסך CPU ורוחב פס; ראשי לתצוגה בודדת. עמוד של יותר מ־16 אריחים מנגן תמיד משני")}</span></span>
        <sw-field class="ctl"><select ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.wall_profile",a.target.value)}>
          <option value="sub" ?selected=${(e.value("media.wall_profile")??"sub")==="sub"}>${s("משני")}</option><option value="main" ?selected=${e.value("media.wall_profile")==="main"}>${s("ראשי")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fit-row><span class="lbl">${s("מילוי האריח בקיר ובקיוסק")}<span class="muted">${s("ממלא: התמונה מכסה את כל האריח והשוליים שלה נחתכים מעט (זרם משני של 4:3 לא משאיר פסים כהים). כל התמונה: בלי חיתוך, עם פסים כשצורת הזרם שונה מהאריח")}</span></span>
        <sw-field class="ctl"><select data-set-wall-fit ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.wall_fit",a.target.value)}>
          <option value="cover" ?selected=${e.value("media.wall_fit")!=="contain"}>${s("ממלא את האריח (מומלץ)")}</option><option value="contain" ?selected=${e.value("media.wall_fit")==="contain"}>${s("כל התמונה, עם פסים")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fill-screen-row><span class="lbl">${s("מילוי המסך באריחים")}<span class="muted">${s("בקיר המצלמות במחשב ובטאבלט: כל אריח ממלא את התא שלו (מצורה של 4:3 ועד 21:9), ולא נשאר שטח ריק בצדי המסך; שולי התמונה נחתכים מעט. הצג את כל התמונה: אריחים של 16:9, עם שטח ריק בצדדים במסך רחב. הטלפון והקיוסק לא משתנים")}</span></span>
        <sw-field class="ctl"><select data-set-wall-fill-screen ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_fill_screen",a.target.value)}>
          <option value="true" ?selected=${H(e.value("ui.wall_fill_screen"))}>${s("מילוי המסך באריחים (מומלץ)")}</option><option value="false" ?selected=${!H(e.value("ui.wall_fill_screen"))}>${s("הצג את כל התמונה")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-mse-row><span class="lbl">${s("קיר: מעבר אוטומטי ל־MSE")}<span class="muted">${s('גם כשנבחר WebRTC בלבד: אריח בקיר או בקיוסק שלא מקבל וידאו ב־WebRTC תוך כמה שניות עובר ל־MSE, והדפדפן זוכר זאת לעשר דקות (אין אריחים תקועים על "מתחבר"). במסך של מצלמה אחת הבחירה נשמרת כמו שהיא')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mse-fallback ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.wall_mse_fallback",a.target.value)}>
          <option value="true" ?selected=${String(e.value("media.wall_mse_fallback")??"true")!=="false"}>${s("פעיל (מומלץ)")}</option><option value="false" ?selected=${String(e.value("media.wall_mse_fallback")??"true")==="false"}>${s("כבוי")}</option>
        </select></sw-field></div>
      <div class="row" data-set-webrtc-answer-row><span class="lbl">${s("המתנה לתשובת שרת הווידאו (WebRTC)")}<span class="muted">${s("כמה שניות נגן ממתין שהשרת יתחיל את הזרם ויענה לפני שהוא עובר ל־MSE. זמן החיבור עצמו נספר רק אחרי התשובה. מומלץ: 10")}</span></span>
        <sw-field class="ctl"><select data-set-webrtc-answer ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.webrtc_answer_s",Number(a.target.value))}>
          ${[5,8,10,15,20,30].map(a=>i`<option value=${a} ?selected=${fe(e.value("media.webrtc_answer_s"))===a*1e3}>${a===10?s("{n} שניות (מומלץ)",{n:a}):s("{n} שניות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מצלמות בקיר כברירת מחדל")}<span class="muted">${s("כל דפדפן זוכר את הבחירה האחרונה שלו; זו נקודת הפתיחה. לפי גודל המסך: 42 במסך גדול, 30 במחשב נייד ובטאבלט, 12 בטלפון. מעל מכסת הזרמים החיים האריחים מציגים תמונה מתרעננת")}</span></span>
        <sw-field class="ctl"><select data-set-wall-count ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_count",Number(a.target.value))}>
          <option value="0" ?selected=${Number(e.value("ui.wall_count")??0)===0}>${s("לפי גודל המסך (מומלץ)")}</option>
          ${bs(Number(e.value("ui.wall_count")??0)).map(a=>i`<option value=${a} ?selected=${Number(e.value("ui.wall_count")??0)===a}>${a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-mode-row><span class="lbl">${s("מצב הקיר בפתיחה")}<span class="muted">${s('רשת: הקיר הרגיל. מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד. לפי קומות: קיר לחדר בקרה, האריחים בפס לכל קומה. כל מכשיר זוכר את המצב שבחר בתפריט "עוד" של הקיר')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mode ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_mode",U(a.target.value))}>
          ${ws.map(([a,r])=>i`<option value=${a} ?selected=${U(e.value("ui.wall_mode"))===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-tree-row><span class="lbl">${s("עץ האזורים בצד הקיר")}<span class="muted">${s("במסך רחב (1600 פיקסלים ומעלה) עץ הקומות והמקליטים פתוח בצד הקיר, וכל מכשיר יכול לקפל אותו. במחשב נייד ובטלפון יש תמיד רשימה נפתחת. כבוי: רק הרשימה הנפתחת")}</span></span>
        <sw-field class="ctl"><select data-set-wall-tree ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_tree",a.target.value)}>
          <option value="true" ?selected=${j(e.value("ui.wall_tree"),!0)}>${s("פתוח במסך רחב (מומלץ)")}</option><option value="false" ?selected=${!j(e.value("ui.wall_tree"),!0)}>${s("רק רשימה נפתחת")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-marks-row><span class="lbl">${s("סימון אירועים על אריחי הקיר")}<span class="muted">${s("אירוע של מצלמה (תנועה, חציית קו, אדם, רכב) מסמן את האריח שלה במסגרת כתומה ובתגית קטנה למשך הזמן הזה. תלוי באירועים שהמקליטים שולחים")}</span></span>
        <sw-field class="ctl"><select data-set-wall-marks ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_event_marks",Number(a.target.value))}>
          ${[0,5,15,30,60].map(a=>i`<option value=${a} ?selected=${Qe(e.value("ui.wall_event_marks"))===a}>${a===0?s("בלי סימון"):a===15?s("{n} דקות (מומלץ)",{n:a}):s("{n} דקות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-arrival-row><span class="lbl">${s('סמל "איך הווידאו מגיע" באריחי הקיר')}<span class="muted">${s("רק כשיש בעיה: האריח מציג את הסמל רק כשהווידאו לא מגיע בדרך הרגילה (תמונה מתרעננת, מעבר דרך השרת). תמיד: בכל אריח, כמו קודם")}</span></span>
        <sw-field class="ctl"><select data-set-wall-arrival ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_arrival_badge",a.target.value==="always"?"always":"issue")}>
          <option value="issue" ?selected=${e.value("ui.wall_arrival_badge")!=="always"}>${s("רק כשיש בעיה (מומלץ)")}</option><option value="always" ?selected=${e.value("ui.wall_arrival_badge")==="always"}>${s("תמיד")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-layout-max-row><span class="lbl">${s("מקסימום אריחים בעמוד של הקיר")}<span class="muted">${s('כשיש יותר מצלמות, הקיר מתחלק לעמודים (חיצים, החלקה, מקשי המקלדת) - גם בבחירה "הכול". וידאו חי לפי מכסת הזרמים, ושאר האריחים תמונה מתרעננת. מומלץ: 100')}</span></span>
        <sw-field class="ctl"><select data-set-wall-layout-max ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_layout_max",Number(a.target.value))}>
          ${[16,20,25,30,32,40,42,48,56,64,80,100].map(a=>i`<option value=${a} ?selected=${Number(e.value("ui.wall_layout_max")??100)===a}>${a===100?s("{n} (מומלץ)",{n:a}):a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-live-page-row><span class="lbl">${s("וידאו חי בעמוד")}<span class="muted">${s("כמה אריחים בעמוד אחד של הקיר או הקיוסק מנגנים וידאו חי; שאר האריחים מציגים תמונה שמתרעננת. ברירת המחדל: לפי המקסימום של ההתקנה כולה (למטה), שחל תמיד. מספר כאן מגביל עמוד אחד עוד יותר")}</span></span>
        <sw-field class="ctl"><select data-set-wall-live-page ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.wall_live_per_page",Number(a.target.value))}>
          ${[0,4,6,8,9,12,16,20,25,32,48,56,64].map(a=>i`<option value=${a} ?selected=${Number(e.value("media.wall_live_per_page")??0)===a}>${a===0?s("לפי המקסימום של ההתקנה (מומלץ)"):a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-stills-row><span class="lbl">${s("עמוד גדול: תמונות בלבד")}<span class="muted">${s("עמוד שיש בו יותר אריחים מהמספר הזה מציג רק תמונות מתרעננות, בלי וידאו חי (לחיצה על אריח פותחת את המצלמה). מומלץ: אף פעם - כל עמוד מנגן וידאו חי לפי המכסה")}</span></span>
        <sw-field class="ctl"><select data-set-wall-stills-above ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.wall_stills_above",Number(a.target.value))}>
          ${[0,16,25,32,36,48,56,64,80].map(a=>i`<option value=${a} ?selected=${Number(e.value("media.wall_stills_above")??0)===a}>${a===0?s("אף פעם (מומלץ)"):s("מעל {n}",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("פריסת קיוסק כברירת מחדל")}<span class="muted">${s("עמודות × שורות בעמוד; קישור קיוסק עם cols/rows גובר")}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-layout ?disabled=${!t||!e.canEdit} @change=${a=>{const[r,p]=a.target.value.split("x").map(Number);e.set("ui.kiosk_cols",r),e.set("ui.kiosk_rows",p)}}>
          ${[[2,2],[3,2],[3,3],[4,3],[4,4],[5,4],[6,4],[6,5],[7,5],[8,5],[8,6]].map(([a,r])=>i`<option value=${`${a}x${r}`} ?selected=${Number(e.value("ui.kiosk_cols")??3)===a&&Number(e.value("ui.kiosk_rows")??2)===r}>${s("{c}×{r} · {v} מצלמות",{c:a,r,v:a*r})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-kiosk-rotate-row><span class="lbl">${s("החלפת עמוד אוטומטית בקיוסק")}<span class="muted">${s("כמה שניות כל עמוד מוצג לפני הבא, כשקישור הקיוסק לא קובע זאת. מומלץ: 20 למסך שאיש אינו מפעיל, בלי החלפה לעמדה מאוישת")}</span>${ks(e)}</span>
        <sw-field class="ctl"><select data-set-kiosk-rotate ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.kiosk_rotate_s",Number(a.target.value))}>
          ${[0,...He].map(a=>i`<option value=${a} ?selected=${Number(e.value("ui.kiosk_rotate_s")??0)===a}>${a===0?s("בלי החלפה"):a===20?s("{n} שניות (מומלץ למסך לא מאויש)",{n:a}):s("{n} שניות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-phone-bar-row><span class="lbl">${qe}<span class="muted">${Ve}</span></span>
        <sw-field class="ctl"><select data-set-wall-phone-bar ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wall_phone_bar",B(a.target.value))}>
          ${Be.map(([a,r])=>i`<option value=${a} ?selected=${B(e.value("ui.wall_phone_bar"))===a}>${r}</option>`)}
        </select></sw-field></div>`}
      <div class="row"><span class="lbl">${s("מסך פתיחה")}<span class="muted">${s("המסך שהמערכת נפתחת עליו כשהכתובת לא מציינת מסך (ריענון של הכתובת הראשית)")}</span></span>
        <sw-field class="ctl"><select data-set-start-route ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.start_route",a.target.value)}>
          ${d.map(([a,r])=>i`<option value=${a} ?selected=${String(e.value("ui.start_route")??"devices")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("הסתרת המפה")}<span class="muted">${s("מסיר את אזור המפה מהניווט לכל המשתמשים; למשתמש בודד: תפקיד בלי ההרשאה map.read")}</span></span>
        <sw-field class="ctl"><select data-set-hide-map ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.hide_map",a.target.value)}>
          <option value="false" ?selected=${String(e.value("ui.hide_map")??"false")!=="true"}>${s("מוצגת")}</option><option value="true" ?selected=${String(e.value("ui.hide_map")??"false")==="true"}>${s("מוסתרת")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("גודל תצוגת WisKey")}<span class="muted">${s("רגיל: ממלא את אזור התוכן. מותאם: WisKey מוצג בגודל וירטואלי גדול יותר ומוקטן, כך שנכנסים בו יותר כרטיסים ואריחים. מסך מלא: מכסה את כל החלון (יציאה: כפתור קטן בפינה, Esc או חזרה)")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-size ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wiskey_size",a.target.value)}>
          ${[["normal",s("רגיל")],["fit",s("מותאם")],["full",s("מסך מלא")]].map(([a,r])=>i`<option value=${a} ?selected=${(e.value("ui.wiskey_size")??"normal")===a}>${r}</option>`)}
        </select></sw-field></div>
      ${(e.value("ui.wiskey_size")??"normal")==="fit"?i`<div class="row"><span class="lbl">${s("קנה מידה במצב מותאם")}<span class="muted">${s("100% זהה לרגיל; ככל שהמספר נמוך יותר WisKey מציג יותר, בכתב קטן יותר")}</span></span>
            <sw-field class="ctl"><select data-set-wiskey-scale ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wiskey_scale",a.target.value)}>
              ${["100","90","80","70"].map(a=>i`<option value=${a} ?selected=${String(e.value("ui.wiskey_scale")??"90")===a}>${a}%</option>`)}
            </select></sw-field></div>`:c}
      <div class="row"><span class="lbl">${s("מספר כרטיסים בסקירת WisKey")}<span class="muted">${s("נקודת הפתיחה בכל טעינה; משתמש יכול לבחור אחרת בחשבון שלו. שינוי בתוך WisKey אינו נשמר. אוטומטי: WisKey מחליט לפי הגודל הפנוי")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-density ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wiskey_density",a.target.value)}>
          ${["auto","4","6","8","9","12"].map(a=>i`<option value=${a} ?selected=${String(e.value("ui.wiskey_density")??"auto")===a}>${a==="auto"?s("אוטומטי"):a}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מספר מצלמות בקיר WisKey")}<span class="muted">${s("נקודת הפתיחה של קיר המצלמות; משתמש יכול לבחור אחרת בחשבון שלו. ברירת מחדל: 4 (12 דורש מספיק מצלמות פעילות ורוחב פס)")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-wall ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.wiskey_wall",a.target.value)}>
          ${["auto","4","9","12"].map(a=>i`<option value=${a} ?selected=${String(e.value("ui.wiskey_wall")??"auto")===a}>${a==="auto"?s("ברירת מחדל"):a}</option>`)}
        </select></sw-field></div>
      ${n?c:i`<div class="row"><span class="lbl">${s("HA recorder כמקור משני להיסטוריה")}<span class="muted">${s("במפה ההיסטורית: כשההיסטוריה המקומית לא יודעת מצב של ישות, הוא נקרא מה־recorder של Home Assistant ומסומן כמקור משני")}</span></span>
        <sw-field class="ctl"><select data-set-ha-secondary ?disabled=${!t||!e.canEdit} @change=${a=>e.set("history.ha_secondary",a.target.value)}>
          <option value="false" ?selected=${String(e.value("history.ha_secondary")??"false")!=="true"}>${s("כבוי")}</option><option value="true" ?selected=${String(e.value("history.ha_secondary")??"false")==="true"}>${s("פעיל")}</option>
        </select></sw-field></div>`}
      ${n?c:i`<div class="row" data-set-timescrub-row><span class="lbl">${s("ציר זמן במפה ההיסטורית")}<span class="muted">${s("שכבות, ניגון תקופה ופסי שינויים לכל שכבה במפה ההיסטורית")}</span></span>
        <sw-field class="ctl"><select data-set-timescrub ?disabled=${!t||!e.canEdit} @change=${a=>e.set("history.timescrub",a.target.value)}>
          <option value="false" ?selected=${String(e.value("history.timescrub")??"false")!=="true"}>${s("כבוי")}</option><option value="true" ?selected=${String(e.value("history.timescrub")??"false")==="true"}>${s("פעיל")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("טווח ניגון מרבי (ימים)")}<span class="muted">${s("החלון הארוך ביותר שבקשת ניגון אחת יכולה לכסות")}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-range-max-days ?disabled=${!t||!e.canEdit} .value=${String(e.value("history.range_max_days")??7)} @change=${a=>e.set("history.range_max_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("נוכחות בהיסטוריה - ימי שמירה")}<span class="muted">${s("מצבי חיישני תנועה ונוכחות ישנים יותר נמחקים מההיסטוריה המקומית")}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-presence-retention ?disabled=${!t||!e.canEdit} .value=${String(e.value("history.presence_retention_days")??7)} @change=${a=>e.set("history.presence_retention_days",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${s("מידות לפני כיול")}<span class="muted">${s("בעורך התוכנית, כשגרסת התוכנית עדיין לא כוילה: להציג אורכים ושטחים משוערים עם ≈, או להסתיר מטרים עד הכיול")}</span></span>
        <sw-field class="ctl"><select data-set-plan-estimates ?disabled=${!t||!e.canEdit} @change=${a=>e.set("plan.estimates",a.target.value)}>
          <option value="true" ?selected=${String(e.value("plan.estimates")??"true")!=="false"}>${s("משוערות עם ≈")}</option><option value="false" ?selected=${String(e.value("plan.estimates")??"true")==="false"}>${s("מוסתרות עד כיול")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מפלסים בפתיחת מפה")}<span class="muted">${s("המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים")}</span></span>
        <sw-field class="ctl"><select data-set-plan-levels ?disabled=${!t||!e.canEdit} @change=${a=>e.set("plan.levels",a.target.value)}>
          <option value="all" ?selected=${String(e.value("plan.levels")??"all")!=="default"}>${s("כל המפלסים יחד")}</option><option value="default" ?selected=${String(e.value("plan.levels")??"all")==="default"}>${s("מפלס ברירת המחדל של הקומה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מצב תצוגה ברירת מחדל")}<span class="muted">${s("מצב התלת-ממד במפה לכל המשתמשים. רק במצב אוטומטי התצוגה יורדת לבד לסכמטי; בחירה ידנית נשארת")}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality ?disabled=${!t||!e.canEdit} @change=${a=>e.set("plan.quality",a.target.value)}>
          ${Le.map(a=>i`<option value=${ze(a)} ?selected=${(De(e.value("plan.quality"))??"auto")===a}>${Re[a]} — ${Ae[a]}</option>`)}
        </select></sw-field></div>
      <div class="row" data-plan-quality-own-row><span class="lbl">${s("מצב התצוגה שלי")}<span class="muted">${s("גובר על ברירת המחדל, רק עבורך; גם הבחירה בסרגל התלת-ממד נשמרת כאן")}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality-own ?disabled=${e.ownQuality===void 0} @change=${a=>void ys(e,a.target.value)}>
          <option value="" ?selected=${!e.ownQuality}>${s("לפי ברירת המחדל")}</option>
          ${Pe.map(a=>i`<option value=${a} ?selected=${e.ownQuality===a}>${Ie[a]}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("דעיכת סימון תנועה במפה")}<span class="muted">${s("חדר שזוהתה בו תנועה נצבע בכחול; הצבע דוהה במשך הזמן הזה אחרי שהתנועה פסקה (כבוי: רק בזמן התנועה)")}</span></span>
        <sw-field class="ctl"><select data-set-plan-presence-fade ?disabled=${!t||!e.canEdit} @change=${a=>e.set("plan.presence_fade",a.target.value)}>
          ${[["off",s("כבוי — רק בזמן תנועה")],["1",s("דקה")],["2",s("2 דקות")],["3",s("3 דקות")],["5",s("5 דקות")],["10",s("10 דקות")],["15",s("15 דקות")],["30",s("30 דקות")],["60",s("שעה")]].map(([a,r])=>i`<option value=${a} ?selected=${String(e.value("plan.presence_fade")??"3")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-stills-row><span class="lbl">${s("מסך קיר — תצוגת התוכנית")}<span class="muted">${s("מסך קיר מציג תלת־ממד חי; תמונות מוכנות חוסכות חום וסוללה. קומה בלי תמונות מוכנות נשארת בתלת־ממד חי")}</span></span>
        <sw-field class="ctl"><select data-set-wall-display ?disabled=${!t||!e.canEdit} @change=${a=>e.setView({wall_display:a.target.value})}>
          <option value="live" ?selected=${e.viewValue("wall_display","live")!=="stills"}>${s("תלת־ממד חי")}</option><option value="stills" ?selected=${e.viewValue("wall_display","live")==="stills"}>${s("תמונות מוכנות")}</option>
        </select></sw-field></div>
      <div class="row" data-set-kiosk-idle-row><span class="lbl">${s("מסך קיר — מעבר לתמונה מוכנה")}<span class="muted">${s("אחרי הזמן הזה בלי נגיעה ובלי שינוי בתוכנית, מסך קיר עובר לתמונה המוכנה ומפסיק לצייר פריימים; נגיעה או שינוי מחזירים את התלת־ממד. כל מסך קיר יכול לקבוע זאת בעצמו (הגדרות ‹ מסכי קיר)")}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-idle ?disabled=${!t||!e.canEdit} @change=${a=>e.setView({kiosk_idle_s:Number(a.target.value)})}>
          ${[[0,s("לעולם לא")],[10,s("10 שניות")],[30,s("30 שניות")],[120,s("2 דקות")],[600,s("10 דקות")]].map(([a,r])=>i`<option value=${a} ?selected=${e.viewValue("kiosk_idle_s",30)===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("תמונות מוכנות — סגנונות ושעות")}<span class="muted">${s("מה „הכן תמונות ותאורה” מצייר לכל קומה: יותר סגנונות ושעות = יותר תמונות ואחסון")}</span></span>
        <sw-field class="ctl"><select data-set-bake-styles ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({styles:a.target.value.split(",")})}>
          ${[["light,dark",s("שני הסגנונות")],["light",s("אדריכלי בהיר")],["dark",s("תאום דיגיטלי כהה")]].map(([a,r])=>i`<option value=${a} ?selected=${e.bakeValue("styles",["light","dark"]).join(",")===a}>${r}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-bands ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({bands:a.target.value.split(",")})}>
          ${[["day,sunset,night",s("יום, שקיעה ולילה")],["day,night",s("יום ולילה")],["day",s("יום בלבד")]].map(([a,r])=>i`<option value=${a} ?selected=${e.bakeValue("bands",["day","sunset","night"]).join(",")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("תמונות מוכנות — הפעלה ומבטים")}<span class="muted">${s("ידני: העורך לוחץ „הכן תמונות ותאורה”. אוטומטי: ההכנה מתחילה לבד כשעורך פותח קומה שתמונותיה חסרות או אינן מעודכנות (בדפדפן שלו)")}</span></span>
        <sw-field class="ctl"><select data-set-bake-trigger ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({bake_trigger:a.target.value})}>
          <option value="manual" ?selected=${e.bakeValue("bake_trigger","manual")!=="auto"}>${s("ידני — בלחיצה")}</option><option value="auto" ?selected=${e.bakeValue("bake_trigger","manual")==="auto"}>${s("אוטומטי — בפתיחת קומה")}</option>
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-views ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({bake_views:a.target.value})}>
          <option value="iso" ?selected=${e.bakeValue("bake_views","iso")!=="iso_top"}>${s("מבט איזומטרי בלבד")}</option><option value="iso_top" ?selected=${e.bakeValue("bake_views","iso")==="iso_top"}>${s("איזומטרי ומבט מלמעלה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("תמונות מוכנות — גודל ומפת תאורה")}<span class="muted">${s("מפת התאורה מוסיפה הצללה רכה ואור מנורות לתצוגה הריאליסטית")}</span></span>
        <sw-field class="ctl"><select data-set-bake-size ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({size:a.target.value})}>
          ${["1280x800","1600x1000","1920x1200"].map(a=>i`<option value=${a} ?selected=${e.bakeValue("size","1600x1000")===a}>${a.replace("x","×")}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-lightmap ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({lightmap:a.target.value==="true"})}>
          <option value="true" ?selected=${e.bakeValue("lightmap",!0)!==!1}>${s("עם מפת תאורה")}</option><option value="false" ?selected=${e.bakeValue("lightmap",!0)===!1}>${s("בלי מפת תאורה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("אחסון לתמונות מוכנות")}<span class="muted">${s("לכל קומה / לכל המערכת. כשנגמר המקום נמחקות קודם תמונות שאינן מעודכנות; תמונות מעודכנות לא נמחקות לבד")}</span></span>
        <sw-field class="ctl"><select data-set-bake-floor-cap ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({floor_cap_mb:Number(a.target.value)})}>
          ${[16,32,64,128,256].map(a=>i`<option value=${a} ?selected=${e.bakeValue("floor_cap_mb",64)===a}>${s("{v} MB לקומה",{v:a})}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-total-cap ?disabled=${!t||!e.canEdit} @change=${a=>e.setBakes({total_cap_mb:Number(a.target.value)})}>
          ${[128,256,512,1024,2048].map(a=>i`<option value=${a} ?selected=${e.bakeValue("total_cap_mb",512)===a}>${s("{v} בסך הכול",{v:a>=1024?`${a/1024} GB`:`${a} MB`})}</option>`)}
        </select></sw-field></div>
      ${t&&e.canEdit?_s(e,t):c}
      <div class="row" data-global-search-row><span class="lbl">${S("label")}<span class="muted">${S("hint")}</span></span>
        <sw-search-access .mode=${X(e.value("ui.global_search"))} .roles=${String(e.value("ui.global_search_roles")??"")} ?disabled=${!t||!e.canEdit}
          @sw-search-access-change=${a=>{e.set("ui.global_search",a.detail.mode),e.set("ui.global_search_roles",J(a.detail.roles).join(","))}}></sw-search-access></div>
      ${n?c:i`<div class="row"><span class="lbl">${s("הסתרת חיפוש AI")}<span class="muted">${s("מסיר את הלשונית מהניווט; המסך עצמו נשאר זמין בכתובת")}</span></span>
        <sw-field class="ctl"><select data-set-hide-search ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.hide_search",a.target.value)}>
          <option value="false" ?selected=${String(e.value("ui.hide_search")??"false")!=="true"}>${s("מוצג")}</option><option value="true" ?selected=${String(e.value("ui.hide_search")??"false")==="true"}>${s("מוסתר")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("תמונת מצב באבטחה")}<span class="muted">${s("העמוד הראשון בלייב; כשהוא מוסתר, לייב נפתח על כל המצלמות והכתובת הישנה מפנה אליהן")}</span></span>
        <sw-field class="ctl"><select data-set-security-snapshot ?disabled=${!t||!e.canEdit} @change=${a=>e.set("ui.security_snapshot",a.target.value)}>
          <option value="true" ?selected=${String(e.value("ui.security_snapshot")??"true")!=="false"}>${s("מוצגת")}</option><option value="false" ?selected=${String(e.value("ui.security_snapshot")??"true")==="false"}>${s("מוסתרת")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("מקסימום זרמים חיים במקביל")}<span class="muted">${s("לכל ההתקנה יחד - כל המסכים וכל המשתמשים. מגן על המקליטים ועל שרת הווידאו; מעבר למכסה מוצג צילום מתרענן. מומלץ: 16 לכל מסך קיר שפתוח בו־זמנית ועוד כ־10% מרווח לצפייה במצלמה בודדת ולהשמעה (למשל 36 לשני מסכים), בגבול מה שהמקליטים מחזיקים")}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-live-max-sessions ?disabled=${!t||!e.canEdit} .value=${String(e.value("media.max_live_sessions")??16)} @change=${a=>e.set("media.max_live_sessions",Number(a.target.value))} /></sw-field></div>
      ${e.liveCapWarning("media.max_live_sessions")?i`<div class="err" data-live-warning style="margin-block-start:-4px">${e.liveCapWarning("media.max_live_sessions")}</div>`:c}
      <div class="row"><span class="lbl">${s("רעננות צילום (שניות)")}<span class="muted">${s("snapshot מה־NVR לאריחים; cache בשרת")}</span></span><sw-field class="ctl"><input type="number" min="5" max="3600" data-ltr ?disabled=${!t||!e.canEdit} .value=${String(e.value("snapshots.max_age_s")??60)} @change=${a=>e.set("snapshots.max_age_s",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("סשני ניגון במקביל")}<span class="muted">${s("כל ניגון = זרם playback אחד מה־NVR דרך go2rtc")}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-playback-max-sessions ?disabled=${!t||!e.canEdit} .value=${String(e.value("playback.max_sessions")??4)} @change=${a=>e.set("playback.max_sessions",Number(a.target.value))} /></sw-field></div>
      ${K(e)?i`<div class="err" data-playback-warning style="margin-block-start:-4px">${K(e)}</div>`:c}
      <div class="row" data-set-cross-sync-row><span class="lbl">${s("ניגון מסונכרן בין מקליטים (ניסיוני)")}<span class="muted">${s("לא הוכח על שני מקליטים אמיתיים. כבוי: ניגון מסונכרן רק למצלמות של אותו NVR. פעיל: כל מצלמה מנוגנת לפי אזור הזמן וסטיית השעון של המקליט שלה")}</span></span>
        <sw-field class="ctl"><select data-set-cross-sync ?disabled=${!t||!e.canEdit} @change=${a=>e.set("playback.cross_recorder_sync",a.target.value)}>
          <option value="false" ?selected=${String(e.value("playback.cross_recorder_sync")??"false")!=="true"}>${s("כבוי")}</option><option value="true" ?selected=${String(e.value("playback.cross_recorder_sync")??"false")==="true"}>${s("פעיל (ניסיוני)")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${s("פקיעת סשן ניגון ללא פעילות (שניות)")}<span class="muted">${s("אחרי הזמן הזה הזרם נמחק מ־go2rtc אוטומטית")}</span></span><sw-field class="ctl"><input type="number" min="60" max="3600" data-ltr ?disabled=${!t||!e.canEdit} .value=${String(e.value("playback.lease_s")??600)} @change=${a=>e.set("playback.lease_s",Number(a.target.value))} /></sw-field></div>
      <div class="row" data-set-stall-row><span class="lbl">${s("זיהוי תקיעה בניגון (שניות)")}<span class="muted">${s('ללא התקדמות בזמן הזה הנגן מציג "מתחבר מחדש" וממשיך מאותה נקודה')}</span></span><sw-field class="ctl"><input type="number" min="2" max="30" data-ltr data-set-stall-s ?disabled=${!t||!e.canEdit} .value=${String(e.value("playback.stall_s")??5)} @change=${a=>e.set("playback.stall_s",Number(a.target.value))} /></sw-field></div>
      <div class="row" data-set-stall-attempts-row><span class="lbl">${s("ניסיונות חיבור מחדש אוטומטיים")}<span class="muted">${s('אחריהם: "הניגון נעצר" עם כפתור נסה שוב. 0 = בלי ניסיון אוטומטי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="5" data-ltr data-set-stall-attempts ?disabled=${!t||!e.canEdit} .value=${String(e.value("playback.auto_resume_attempts")??3)} @change=${a=>e.set("playback.auto_resume_attempts",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("גודל ייצוא מקסימלי (MB)")}<span class="muted">${s("לפי הנפח המשוער של קבצי ה־NVR בטווח")}</span></span><sw-field class="ctl"><input type="number" min="50" max="20480" data-ltr ?disabled=${!t||!e.canEdit} .value=${String(e.value("exports.max_mb")??2048)} @change=${a=>e.set("exports.max_mb",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("שמירת קבצי ייצוא (ימים)")}<span class="muted">${s("אחרי התקופה הקבצים נמחקים מ־/data/exports")}</span></span><sw-field class="ctl"><input type="number" min="1" max="365" data-ltr ?disabled=${!t||!e.canEdit} .value=${String(e.value("exports.retention_days")??7)} @change=${a=>e.set("exports.retention_days",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${s("שמירת אירועים (ימים)")}<span class="muted">${s("אירועים ישנים יותר נמחקים מהמאגר המקומי")}</span></span><sw-field class="ctl"><input type="number" min="1" max="3650" data-ltr data-set-events-retention ?disabled=${!t||!e.canEdit} .value=${String(e.value("events.retention_days")??30)} @change=${a=>e.set("events.retention_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("שמירת היסטוריית פעילות (ימים)")}<span class="muted">${s("מי הדליק, כיבה או שינה התקן; שורות ישנות יותר נמחקות")}</span></span><sw-field class="ctl"><input type="number" min="7" max="365" data-ltr data-set-activity-retention ?disabled=${!t||!e.canEdit} .value=${String(e.value("device_activity.retention_days")??90)} @change=${a=>e.set("device_activity.retention_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${s("שמירת אודיט (ימים)")}<span class="muted">${s("מי עשה מה ומתי — כתיבות ל־NVR, שינויי הרשאות, ייצוא; שורות ישנות יותר נמחקות")}</span></span><sw-field class="ctl"><input type="number" min="30" max="3650" data-ltr data-set-audit-retention ?disabled=${!t||!e.canEdit} .value=${String(e.value("audit.retention_days")??365)} @change=${a=>e.set("audit.retention_days",Number(a.target.value))} /></sw-field></div>
      ${n?c:i`<div class="row"><span class="lbl">${s("גודל מרבי לחבילת ראיות (MB)")}<span class="muted">${s("אימות וייבוא של חבילה מהתקנה אחרת; הקובץ נכתב לקובץ זמני ונמחק")}</span></span><sw-field class="ctl"><input type="number" min="16" max="4096" data-ltr data-set-import-max ?disabled=${!t||!e.canEdit} .value=${String(e.value("cases.import_max_mb")??512)} @change=${a=>e.set("cases.import_max_mb",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${s("אזור זמן של האתר וה־NVR")}<span class="muted">${s("IANA · חיפוש והקלטות מתורגמים לשעון הקיר של ה־NVR לפי הכלל הזה (כולל שעון קיץ)")}</span></span><sw-field class="ctl"><input type="text" data-ltr ?disabled=${!t||!e.canEdit} .value=${String(e.value("time.zone")??"Asia/Jerusalem")} @change=${a=>e.set("time.zone",a.target.value.trim())} /></sw-field></div>
      <div class="row" data-set-fast-network-row><span class="lbl">${s("שרת: רכיב תקשורת מהיר")}<span class="muted">${s("לולאת האירועים המהירה (uvloop) במקום הרגילה. מנתח ה־HTTP נשאר תמיד הרגיל. כבוי (ברירת המחדל) יציב יותר. השינוי חל אחרי הפעלה מחדש של התוסף")}</span></span>
        <sw-field class="ctl"><select data-set-fast-network ?disabled=${!t||!e.canEdit} @change=${a=>e.set("server.fast_network",a.target.value)}>
          <option value="false" ?selected=${String(e.value("server.fast_network")??"false")!=="true"}>${s("כבוי")}</option><option value="true" ?selected=${String(e.value("server.fast_network")??"false")==="true"}>${s("פעיל")}</option>
        </select></sw-field></div>
      <div class="row" data-set-video-notice-row><span class="lbl">${s("התראה על שירות וידאו לא זמין")}<span class="muted">${s("כמה זמן שירות הווידאו לא עונה לפני שמנהלי המערכת מקבלים התראה. הפסקה קצרה (הפעלה מחדש של השירות) לא שולחת התראה")}</span></span>
        <sw-field class="ctl"><select data-set-video-notice-after ?disabled=${!t||!e.canEdit} @change=${a=>e.set("media.video_notice_after_min",Number(a.target.value))}>
          ${ge.map(a=>i`<option value=${a} ?selected=${_e(e.value("media.video_notice_after_min"))===a}>${s("אחרי {noticeAfterLabel}",{noticeAfterLabel:ye(a)})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-banner-warnings-row><span class="lbl">${s("הצג אזהרות לא משביתות בראש המסך")}<span class="muted">${s("כבוי (ברירת מחדל): רק תקלה משביתה (וידאו, הקלטות, מאגר או אחסון) מוצגת בפס האדום בראש המסך. אזהרה (כתום) - למשל מקליט שלא עונה לשאילתות בזמן שהווידאו עובד - מוצגת בבריאות המערכת, בפעמון ובנקודת המצב. פעיל: גם האזהרות מוצגות בפס, בכתום")}</span></span>
        <sw-field class="ctl"><select data-set-banner-warnings ?disabled=${!t||!e.canEdit} @change=${a=>e.set("health.banner_warnings",a.target.value)}>
          <option value="false" ?selected=${String(e.value("health.banner_warnings")??"false")!=="true"}>${s("כבוי")}</option><option value="true" ?selected=${String(e.value("health.banner_warnings")??"false")==="true"}>${s("פעיל")}</option>
        </select></sw-field></div>
      ${e.renderSaveRow({tab:"media",disabled:!l||e.busy||!t,onSave:()=>e.save()})}
      ${t?c:i`<div class="muted">${s("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
    </sw-card>
    ${n?c:i`<system-timeline-colors></system-timeline-colors>`}
    ${Es(e)}
    <sw-card heading=${s("שירות וידאו")} subheading=${s("שירותי הווידאו שנמצאו בהתקנה, מצבם, ובאיזה מהם המערכת משתמשת")} data-video-services-card>
      ${!t||!e.canEdit?i`<div class="muted">${t?s("נדרשת הרשאת מנהל מערכת."):s("נתוני הדגמה.")}</div>`:i`<sw-video-service-picker @video-service-changed=${()=>e.loadMedia()}></sw-video-service-picker><sw-webrtc-reach></sw-webrtc-reach>`}
    </sw-card>
    <sw-card heading="go2rtc" subheading=${s("זרמים של המוצר בשרת החיצוני (קריאה); זרמים זרים אינם מוצגים ואינם משתנים")}>
      ${!t||!e.canEdit?i`<div class="muted">${t?s("נדרשת הרשאת מנהל מערכת."):s("נתוני הדגמה.")}</div>`:i`<div class="row"><span class="lbl">${s("שרת")}<span class="muted">${e.go2rtc?s("גרסה {v}",{v:String(e.go2rtc.version??"?")}):s("לא נבדק")}</span></span><span class="end"><sw-button size="sm" icon="refresh" ?disabled=${e.busy} @click=${()=>e.loadMedia()}>${s("בדיקה")}</sw-button><sw-button size="sm" variant="primary" icon="link" ?disabled=${e.busy} @click=${()=>Q(e)}>${s("סנכרון זרמים")}</sw-button><sw-button size="sm" icon="refresh" data-sync-force ?disabled=${e.busy} title=${s("כותב מחדש כל זרם בשרת הווידאו, גם אם נראה שלא השתנה. לשימוש אחרי שחזור או החלפה של שרת הווידאו")} @click=${()=>Q(e,!0)}>${s("כתיבה מחדש של כל הזרמים")}</sw-button></span></div>
            ${e.streams===null?c:e.streams.length?e.streams.map(a=>{const r=ke(a);return i`<div class="stream" data-stream-state=${r.state}><span>${a.name}</span><span>${r.text}</span></div>`}):i`<div class="muted">${s('אין עדיין זרמים של המוצר — לחץ "סנכרון זרמים".')}</div>`}
            ${e.streams!==null?i`<div class="muted" style="margin-block-start:6px">${s("בשרת יש {foreign} זרמים זרים (אינטרקום, מצלמות אחרות); לא נגענו בשום זרם זר.",{foreign:e.foreign})}</div>`:c}`}
    </sw-card>
    ${t&&e.canEdit?i`<sw-card heading=${s("זרמים חיים כרגע")} subheading=${s("sessions דרך ה־relay של ה־Add-on")}>
          ${e.sessions.length?e.sessions.map(a=>i`<div class="row"><span class="lbl">${a.stream}<span class="muted">${s("{username} · {seconds} שנ׳ · {v} MB",{username:a.username,seconds:a.seconds,v:(a.bytes_down/1024/1024).toFixed(1)})}</span></span></div>`):i`<div class="muted">${s("אין זרמים פתוחים.")}</div>`}
        </sw-card>`:c}
  </div>`}function _s(e,t){const l=!t||!e.canEdit,n=e.value("site.location_source")==="manual"?"manual":"home",d=e.siteLoc?.home??null,a=d?`${s("מיקום הבית בהגדרות Home Assistant: {lat}, {lon}",{lat:d.latitude.toFixed(2),lon:d.longitude.toFixed(2)})}${d.time_zone?` · ${d.time_zone}`:""}`:s("מיקום הבית עדיין לא נקרא מ־Home Assistant; עד אז השמש מחושבת למרכז הארץ"),r=(p,u,D)=>i`<sw-field class="ctl"><input type="text" inputmode="decimal" data-ltr
      aria-label=${D} placeholder=${D} data-set-site=${u} ?disabled=${l} .value=${String(e.value(p)??"")}
      @change=${Z=>e.set(p,Z.target.value.trim())} /></sw-field>`;return i`<div class="row" data-set-site-location-row><span class="lbl">${s("מיקום האתר לשמש בתלת־ממד")}<span class="muted">${a}</span></span>
      <sw-field class="ctl"><select data-set-site-location ?disabled=${l} @change=${p=>e.set("site.location_source",p.target.value==="manual"?"manual":"home")}>
        <option value="home" ?selected=${n==="home"}>${s("לפי מיקום הבית (ברירת מחדל)")}</option><option value="manual" ?selected=${n==="manual"}>${s("ידני")}</option>
      </select></sw-field></div>
    ${n==="manual"?i`<div class="row" data-set-site-manual-row><span class="lbl">${s("מיקום ידני")}<span class="muted">${s("קו רוחב וקו אורך במעלות (צפון ומזרח חיוביים); בלי שניהם — מיקום הבית")}</span></span>
          ${r("site.latitude","lat",s("קו רוחב"))}${r("site.longitude","lon",s("קו אורך"))}</div>`:c}`}async function ys(e,t){const l=t===""?null:Me(t);t!==""&&l===null||(e.ownQuality=l,await We(l))}function ks(e){const t=Ue(null,e.value("ui.kiosk_rotate_s")),l=Number(e.value("ui.kiosk_cols")??3)*Number(e.value("ui.kiosk_rows")??2),n=Math.min(l,je(Ee(Number(e.value("media.max_live_sessions")??16),null),e.value("media.wall_live_per_page"),l,e.value("media.wall_stills_above")));return!t||Fe(n,t)?c:i`<span class="muted" role="status" data-kiosk-rotate-hint style="color:var(--sw-warning-text)">${s("{s} שניות הן מעט מדי לעמוד של {tiles} זרמים חיים: הם עולים בזה אחר זה, והעמוד עלול להתחלף לפני שכל התמונות הופיעו ולפני שנבדק אם המכשיר עומד בהן. הזמן הקצר ביותר שמתאים: {fit} שניות",{s:t,tiles:n,fit:Ke(n)})}</span>`}function K(e){const t=e.nvrChannels,l=Number(e.value("playback.max_sessions")??0);return!t||!l||l*2<=t?"":s("{v} סשני ניגון במקביל זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה ובצפייה החיה. השמירה אפשרית.",{v:l,channels:t})}async function Q(e,t=!1){if(!(t&&!await Oe({heading:s("כתיבה מחדש של כל הזרמים"),body:s("כל זרמי הווידאו של המצלמות ייכתבו מחדש בשרת הווידאו, גם אם נראה שלא השתנו. כל מי שצופה כעת יתנתק לרגע ויתחבר מחדש. להמשיך?"),confirmLabel:s("כתיבה מחדש"),focusCancel:!0}))){e.busy=!0,e.setError("media","");try{const l=await xe(t),n=s("זרמים: {created} נוצרו, {updated} עודכנו, {unchanged} ללא שינוי · {foreign_streams_untouched} זרמים זרים לא נגעו",{created:l.created,updated:l.updated,unchanged:l.unchanged,foreign_streams_untouched:l.foreign_streams_untouched}),d=Se(l);e.toaster.show(d?s("{summary} · לא עודכנו: {failed}",{summary:n,failed:d}):n,{ms:0}),await e.loadMedia(),d&&e.setError("media",s("הסנכרון לא עדכן את כל הזרמים — {failed}. בדקו את חיבור המקליט. הכתובות הקיימות נשארו כפי שהן.",{failed:d}))}catch(l){e.setError("media",h(l))}finally{e.busy=!1}}}function Es(e){const t=x(),l=e.skins,d=["skins.model","skins.privacy_ack","skins.budget_renders_per_floor","skins.budget_monthly"].some(p=>p in e.draft),a=String(e.value("skins.privacy_ack")??"false")==="true",r=e.skinsTest;return i`<sw-card data-skins heading=${s("סקינים מרונדרים (AI)")} subheading=${s("תמונה פוטוריאליסטית של קומה מספק רינדור חיצוני — נשלחת רק אחרי אישור, פעם אחת לקומה, ונשמרת לשימוש חוזר")}>
    <div class="row"><span class="lbl">${s("ספק ומודל")}<span class="muted">${s("OpenAI (עריכת תמונה לפי תמונת בקרה). המודל ניתן לשינוי כשיוצא מודל חדש")}</span></span>
      <sw-field class="ctl"><input type="text" data-ltr data-set-skins-model ?disabled=${!t||!e.canEdit} .value=${String(e.value("skins.model")??"gpt-image-1.5")} @change=${p=>e.set("skins.model",p.target.value.trim())} /></sw-field></div>
    <div class="row" data-skins-key><span class="lbl">${s("מפתח API")}<span class="muted">${s("מוזן בהגדרות ‹ חיבורים ‹ סודות ונשמר מוצפן; לא ביומנים, והמסך יודע רק אם הוגדר")}</span></span>
      <sw-badge kind=${l?.key_configured?"live":"unknown"} label=${l?l.key_configured?s("מוגדר"):s("לא מוגדר"):"—"}></sw-badge></div>
    <div class="row" data-skins-leaves style="flex-direction:column;align-items:stretch"><span class="lbl">${s("מה יוצא מהמתקן לספק כשנשלח רינדור")}</span>
      <ul class="steps">${(l?.leaves??[]).map(p=>i`<li>${p}</li>`)}</ul>
      <span class="lbl">${s("מה לעולם לא נשלח")}</span>
      <ul class="steps">${(l?.never_leaves??[]).map(p=>i`<li>${p}</li>`)}</ul></div>
    <div class="row"><span class="lbl">${s("אישור פרטיות")}<span class="muted">${s("כל עוד לא אושר, שום דבר לא נשלח — גם לא בדיקת החיבור")}</span></span>
      <sw-field class="ctl"><select data-set-skins-ack ?disabled=${!t||!e.canEdit} @change=${p=>e.set("skins.privacy_ack",p.target.value)}>
        <option value="false" ?selected=${!a}>${s("לא אושר — לא נשלח דבר")}</option><option value="true" ?selected=${a}>${s("אושר — מותר לשלוח את המתואר למעלה")}</option>
      </select></sw-field></div>
    <div class="row"><span class="lbl">${s("רינדורים לקומה")}<span class="muted">${s("לכל קומה ולכל גרסת מבנה (ברירת מחדל 4)")}</span></span><sw-field class="ctl"><input type="number" min="0" max="6" data-ltr data-set-skins-per-floor ?disabled=${!t||!e.canEdit} .value=${String(e.value("skins.budget_renders_per_floor")??4)} @change=${p=>e.set("skins.budget_renders_per_floor",Number(p.target.value))} /></sw-field></div>
    <div class="row"><span class="lbl">${s("רינדורים בחודש")}<span class="muted">${l?s("נוצלו החודש {used_month} מתוך {monthly_cap} (כולל בדיקות חיבור)",{used_month:l.budget.used_month,monthly_cap:l.budget.monthly_cap}):s("לכל ההתקנה, לחודש קלנדרי")}</span></span><sw-field class="ctl"><input type="number" min="0" max="500" data-ltr data-set-skins-monthly ?disabled=${!t||!e.canEdit} .value=${String(e.value("skins.budget_monthly")??20)} @change=${p=>e.set("skins.budget_monthly",Number(p.target.value))} /></sw-field></div>
    ${l?i`<div class="muted" data-skins-estimate>${s("הערכת עלות לרינדור של קומה ({estimateCount}, {quality}): כ־${cost_estimate_usd} — הערכה בלבד, לא מחירון מאומת; העלות בפועל מופיעה בחשבון OpenAI.",{estimateCount:l.estimate.size,quality:l.estimate.quality,cost_estimate_usd:l.estimate.cost_estimate_usd})}</div>`:c}
    ${e.canEdit&&t?i`<div class="foot">
          <sw-button variant="primary" icon="check" data-save-skins ?disabled=${!d||e.busy} @click=${()=>e.save().then(()=>e.loadSkins())}>${s("שמור")}</sw-button>
          <sw-button icon="send" data-skins-test ?disabled=${e.skinsBusy||d} @click=${()=>xs(e)}>${s("בדיקת חיבור לספק הרינדור")}</sw-button>
          ${d?i`<span class="muted" style="align-self:center">${s("שמור קודם — הבדיקה משתמשת בהגדרות השמורות")}</span>`:c}
        </div>
        <div class="muted">${s("הבדיקה שולחת תמונת ניסיון סינתטית אחת בגודל 64×64 (פסי צבע ולוח שחמט — לא תוכנית ולא תמונה מהמתקן) עם הנחיה קבועה, נרשמת ביומן, ונספרת בתקציב החודשי.")}</div>`:c}
    ${e.skinsBusy?i`<div class="muted" data-skins-test-busy>${s("שולח בקשת בדיקה…")}</div>`:c}
    ${e.skinsError?i`<div class="err" data-skins-test-error>${e.skinsError}</div>`:c}
    ${r?i`<div class="row" data-skins-test-result data-ok=${r.ok?"true":"false"}><span class="lbl">${r.ok?s("הספק ענה: HTTP {http_status}",{http_status:r.http_status}):r.http_status?s("הספק סירב: HTTP {http_status}",{http_status:r.http_status}):s("הספק לא ענה")}<span class="muted">${r.model}${r.message?` · ${r.message}`:""}${r.request_id?` · ${r.request_id}`:""}${r.ok&&!r.image?s(" · התשובה לא כללה תמונה"):""}</span></span>
          ${r.image?i`<img data-skins-test-image src=${r.image} alt=${s("תשובת הספק לבדיקה")} style="inline-size:96px;block-size:96px;object-fit:cover;border-radius:var(--sw-r-xs);border:1px solid var(--sw-border)" />`:c}</div>`:l?.last_test?i`<div class="muted" data-skins-last-test>${s("בדיקה אחרונה: {fmtTime} · {v}",{fmtTime:Te(l.last_test.created_at),v:l.last_test.status==="ok"?s("הצליחה"):s("נכשלה ({v})",{v:l.last_test.error_code??l.last_test.http_status??""})})}</div>`:c}
  </sw-card>`}async function xs(e){e.skinsBusy=!0,e.skinsError="",e.skinsTest=null;try{e.skinsTest=await Ce()}catch(t){e.skinsError=h(t)}finally{e.skinsBusy=!1,e.loadSkins()}}Ye.tabViews.media=gs;
