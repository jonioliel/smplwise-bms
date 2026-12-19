import{bb as ss,bd as es,bc as as,n as R,E as L,o as $,a as A,A as c,b as i,q as z,b0 as ts,sc as y,sd as m,se as ls,f1 as is,K as x,e1 as ns,sf as P,sg as I,sh as T,si as M,i4 as rs,dF as ds,sj as cs,z as h,sk as os,sl as ps,sm as k,sn as us,so as W,sp as $s,sq as vs,be as ms,ce as o,cI as E,nm as ws,sr as V,ss as B,st as bs,kO as H,su as fs,sv as gs,sw as _s,sx as ys,sy as ks,sz as Es,fn as xs,fi as Ss,fj as hs,sA as Ns,sB as Ts,b7 as Cs,sC as Os,sD as Rs}from"./index-rU0n2HXg.js";import{listRoles as Ls}from"./access-SLHLMAbS.js";import{b as As}from"./bubble-chrome-DSxI_qVx.js";import{t as w}from"./system-b-DiZNSlb_.js";import{r as zs}from"./skins-DlJ_2bW9.js";import{t as e}from"./system-a-BZAi-rS6.js";import{c as Ds}from"./confirm-dialog-BTTKFxV1.js";import{Q as Ps,b as Is,c as Ms,m as Ws,d as Vs,O as Bs,o as Hs}from"./quality-mode-Bso0-fXw.js";import{R as js}from"./quality-ladder-3CWQJNAq.js";import{s as Us}from"./plan-quality-DOFrhb7B.js";import{W as Fs,d as qs,w as j,e as Ks}from"./wall-phone-bar-CVOQA6XT.js";import{a as U,u as F,e as Qs,G as C}from"./wall-layout-1trxLCJ7.js";import{S as Ys}from"./system-diagnostics-DwWx-OV1.js";import"./sw-logo-art-PLtEZJxU.js";import"./plan-view-BUf3ytB3.js";import"./map-BsOCemow.js";import"./media-D7p-CRo5.js";import"./wall-filter-C2e3aELX.js";import"./static-CrNtdObD.js";import"./settings-CAkw7diH.js";import"./long-lists-JthW7RI4.js";import"./toast-controller-BPX0Tkjm.js";import"./live-LseJHGzn.js";import"./ha-sync-status-B6LborY6.js";const O={label:"חיפוש בפינה העליונה",hint:"כבוי כברירת מחדל: חיפוש מאפשר להגיע למקומות שלא בטוח שרוצים שמשתמש יגיע אליהם. מנהל מערכת תמיד יכול כשהוא פעיל.",off:"כבוי (ברירת מחדל)",admins:"למנהלי מערכת בלבד",roles:"למנהלי מערכת ולתפקידים שנבחרו",all:"לכל המשתמשים",rolesTitle:"התפקידים שרואים את החיפוש"},Y=ss("en","i18n/search-access","en");function S(s){return(as(["en"])==="en"?Y[s]:O[s])??O[s]}es("i18n/search-access",{he:O,en:Y});const G=["off","admins","roles","all"];function J(s){return[...new Set(String(s??"").split(",").map(t=>t.trim()).filter(Boolean))]}function Gs(s,t,l){const n=new Set(s);return l?n.add(t):n.delete(t),[...n]}function X(s){return G.includes(s)?s:"off"}var Js=Object.defineProperty,Xs=Object.getOwnPropertyDescriptor,_=(s,t,l,n)=>{for(var d=n>1?void 0:n?Xs(t,l):t,a=s.length-1,r;a>=0;a--)(r=s[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&Js(t,l,d),d};let b=class extends A{constructor(){super(...arguments),this.mode="off",this.roles="",this.disabled=!1,this.options=[],this.loaded=!1}willUpdate(){this.mode==="roles"&&!this.disabled&&!this.loaded&&(this.loaded=!0,Ls().then(s=>this.options=s.roles.filter(t=>t.id!=="system_admin")).catch(()=>this.loaded=!1))}emit(s,t){this.dispatchEvent(new CustomEvent("sw-search-access-change",{detail:{mode:s,roles:t.join(",")},bubbles:!0,composed:!0}))}render(){const s=X(this.mode),t=J(this.roles);return i`
      <sw-field class="ctl"><select data-set-global-search ?disabled=${this.disabled} @change=${l=>this.emit(l.target.value,t)}>
        ${G.map(l=>i`<option value=${l} ?selected=${l===s}>${S(l)}</option>`)}
      </select></sw-field>
      ${s==="roles"?i`<div class="roles" data-search-roles role="group" aria-label=${S("rolesTitle")}>
            ${this.options.map(l=>i`<label class="role"><input type="checkbox" data-search-role=${l.id} .checked=${t.includes(l.id)} ?disabled=${this.disabled}
              @change=${n=>this.emit(s,Gs(t,l.id,n.target.checked))} />${l.name}</label>`)}
          </div>`:c}
    `}};b.styles=R`
    :host { display: grid; gap: var(--sw-s-2); }
    .roles { display: flex; flex-wrap: wrap; gap: var(--sw-s-2) var(--sw-s-4); }
    label.role { display: inline-flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm, 0.875rem); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm, 0.875rem); }
  `;_([L()],b.prototype,"mode",2);_([L()],b.prototype,"roles",2);_([L({type:Boolean})],b.prototype,"disabled",2);_([$()],b.prototype,"options",2);b=_([z("sw-search-access")],b);var Zs=Object.defineProperty,se=Object.getOwnPropertyDescriptor,f=(s,t,l,n)=>{for(var d=n>1?void 0:n?se(t,l):t,a=s.length-1,r;a>=0;a--)(r=s[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&Zs(t,l,d),d};let v=class extends A{constructor(){super(...arguments),this.bubbleSkin=new ts(this),this.draft={...y()},this.display={...m()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=ls(()=>{this.dirty||(this.draft={...y()})}),this.stopDisplay=is(()=>{this.displayDirty||(this.display={...m()})}),x()&&ns().then(s=>{this.canEdit=s.can_edit,P(s.settings["timeline.colors"]),I(s.settings),this.draft={...y()},this.display={...m()}}).catch(()=>{})}disconnectedCallback(){this.stop?.(),this.stopDisplay?.(),super.disconnectedCallback()}get colorsDirty(){const s=y();return T.some(t=>this.draft[t]!==s[t])}get displayDirty(){const s=m();return this.display.helper_line!==s.helper_line||this.display.diagnostics!==s.diagnostics}get dirty(){return this.colorsDirty||this.displayDirty}get atDefaults(){return T.every(s=>this.draft[s]===M[s])}pick(s,t){this.draft={...this.draft,[s]:t},this.message=""}setDisplay(s,t){this.display={...this.display,[s]:t},this.message=""}reset(){this.draft={...M},this.message=""}async save(){this.busy=!0,this.error="";try{const s={};this.colorsDirty&&(s["timeline.colors"]=this.draft),this.display.helper_line!==m().helper_line&&(s["playback.helper_line"]=this.display.helper_line),this.display.diagnostics!==m().diagnostics&&(s["playback.diagnostics"]=this.display.diagnostics);const t=await rs(s);ds(),P(t.settings["timeline.colors"]),I(t.settings),this.draft=cs(t.settings["timeline.colors"]),this.display={...m()},this.message=w("הצבעים נשמרו"),setTimeout(()=>this.message="",2500)}catch(s){this.error=h(s)}finally{this.busy=!1}}render(){const s=this.canEdit&&x();return i`<sw-card heading=${w("צבעי ציר הזמן")} data-timeline-colors>
      ${T.map(t=>{const l=os(this.draft[t])??"#000000",n=ps(this.draft,t).map(d=>k[d]);return i`<div class="row" data-timeline-option=${t}>
          <span class="name"><i class="dot" style="--c:${l}" data-timeline-dot></i><span class="lbl">${k[t]}</span></span>
          <span class="sw" role="group" aria-label=${k[t]}>
            ${Object.entries(us).map(([d,a])=>i`<button type="button" style="--c:${a.hex}" title=${a.label} aria-label=${a.label} aria-pressed=${this.draft[t]===d?"true":"false"} data-timeline-swatch=${d} ?disabled=${!s||this.busy} @click=${()=>this.pick(t,d)}></button>`)}
            <input type="color" .value=${l} aria-label=${`${k[t]}: ${w("צבע מותאם")}`} data-timeline-custom ?disabled=${!s||this.busy} @change=${d=>this.pick(t,d.target.value.toLowerCase())} />
          </span>
          ${n.length?i`<span class="warn" role="note" data-timeline-warning>${w("דומה ל{names}",{names:n.join(", ")})}</span>`:c}
        </div>`})}
      <h4>${w("תצוגה")}</h4>
      ${["helper_line","diagnostics"].map(t=>i`<div class="row" data-playback-display=${t}>
          <span class="name"><span class="lbl">${W[t]}</span></span>
          <sw-segmented radio size="sm" label=${W[t]} value=${this.display[t]} ?disabled=${!s||this.busy}
            @change=${l=>this.setDisplay(t,l.detail.value)}
            .options=${$s.map(l=>({value:l,label:vs[l],attrs:{"data-visibility":l}}))}></sw-segmented>
        </div>`)}
      ${s?i`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-timeline-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${w("שמור")}</sw-button>
            <sw-button variant="ghost" size="sm" data-timeline-reset ?disabled=${this.atDefaults||this.busy} @click=${()=>this.reset()}>${w("איפוס לברירת מחדל")}</sw-button>
            ${this.message?i`<span class="ok" role="status" data-timeline-message>${this.message}</span>`:c}
            ${this.error?i`<span class="err" role="alert">${this.error}</span>`:c}
          </div>`:c}
    </sw-card>`}};v.styles=[R`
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
  `,As];f([$()],v.prototype,"draft",2);f([$()],v.prototype,"display",2);f([$()],v.prototype,"canEdit",2);f([$()],v.prototype,"busy",2);f([$()],v.prototype,"message",2);f([$()],v.prototype,"error",2);v=f([z("system-timeline-colors")],v);const ee=(s=!1)=>ms(`system/video-services/webrtc-reach${s?"?fresh=true":""}`);function ae(s){return s==="outside_ok"||s==="outside_relay"?"live":s==="outside_failing"?"error":s==="inside_only"?"stale":"neutral"}function te(s){switch(s){case"outside_relay":return o("נגיש מבחוץ (דרך ממסר)");case"outside_ok":return o("נגיש מבחוץ");case"outside_failing":return o("מבחוץ לא מתחבר");case"inside_only":return o("רק בתוך רשת האתר");default:return o("עוד לא ידוע")}}function le(s){const t=String(s.listen_port);switch(s.verdict){case"outside_relay":return o("וידאו חי ב־WebRTC מגיע גם לצופים מחוץ לאתר דרך שרת ממסר (TURN), בלי הפניית שער בנתב.");case"outside_ok":return o("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, כך ש־WebRTC אמור לעבוד גם מחוץ לאתר - בתנאי שהשער הזה מופנה בנתב.",{port:t});case"outside_failing":return o("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, אבל צופים מחוץ לאתר לא הצליחו להתחבר ב־WebRTC ועברו ל־MSE. כנראה השער לא מופנה בנתב.",{port:t});case"inside_only":return o("WebRTC עובד רק בתוך רשת האתר. צופים מחוץ לאתר מקבלים את הווידאו ב־MSE - הוא עובד, עם השהיה מעט גדולה יותר.");default:return o("עוד אין מספיק מידע. פתחו מצלמה אחת בשידור חי ובדקו שוב.")}}function ie(s,t){const l=String(t);switch(s){case"forward_port":return o("להפנות בנתב את שער {port} (TCP וגם UDP) לשרת שעליו המערכת רצה.",{port:l});case"add_candidate":return o("להוסיף לתצורת go2rtc, בסעיף webrtc, את השורה candidates: [stun:{port}] - כך go2rtc מפרסם את הכתובת הציבורית בשער הקבוע.",{port:l});case"turn_relay":return o("או: להשתמש בשרת ממסר (TURN) - אז אין צורך בהפניית שער.");case"check_forward":return o("לוודא שבנתב שער {port} (TCP וגם UDP) מופנה לשרת שעליו המערכת רצה.",{port:l});default:return o("לפתוח מצלמה בשידור חי ולבדוק שוב.")}}function ne(s,t){switch(s){case"private":return o("כתובות ברשת המקומית");case"cgnat_vpn":return o("כתובות VPN או רשת ספק משותפת");case"mdns":return o("שמות מקומיים");case"relay":return o("שרת ממסר (TURN)");case"public_fixed":return o("כתובת ציבורית בשער {port}",{port:String(t)});default:return o("כתובת ציבורית בשער אקראי (לא נגישה מבחוץ)")}}function re(s){return s==="public_fixed"||s==="relay"}function de(s){switch(s.config.state){case"read":return s.config.webrtc_section?o("תצורת go2rtc נקראה (קריאה בלבד): {candidates} כתובות מוגדרות לפרסום, {servers} שרתי ICE.",{candidates:String(s.config.candidates),servers:String(s.config.ice_servers)}):o("תצורת go2rtc נקראה (קריאה בלבד): אין בה סעיף webrtc - go2rtc מפרסם רק את הכתובות שהוא מוצא בעצמו.");case"no_file":return o("ל־go2rtc אין קובץ תצורה שאפשר לקרוא; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"forbidden":return o("go2rtc סירב לקריאת התצורה; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"not_configured":return o("כתובת שירות הווידאו לא הוגדרה.");default:return o("לא ניתן היה לקרוא את תצורת go2rtc כרגע.")}}function ce(s){const{remote:t,local:l}=s.observed.ice_timeouts;if(!t&&!l)return"";const n=o("ב־24 השעות האחרונות נגנים עברו ל־MSE כי WebRTC לא התחבר: {remote} פעמים בגישה מרחוק, {local} פעמים בממשק הרגיל.",{remote:String(t),local:String(l)});return s.notes.includes("single_viewer_ice_timeout")?`${n} ${o("הדיווח הגיע מצופה אחד בלבד - זה לא מספיק כדי לקבוע שהשער לא מופנה.")}`:n}var oe=Object.defineProperty,pe=Object.getOwnPropertyDescriptor,N=(s,t,l,n)=>{for(var d=n>1?void 0:n?pe(t,l):t,a=s.length-1,r;a>=0;a--)(r=s[a])&&(d=(n?r(t,l,d):r(d))||d);return n&&d&&oe(t,l,d),d};const ue=["public_fixed","relay","public_random","cgnat_vpn","private","mdns"];let g=class extends A{constructor(){super(...arguments),this.view=null,this.loading=!1,this.error=""}connectedCallback(){super.connectedCallback(),!this.view&&!this.loading&&this.load(!1)}async load(s){this.loading=!0,this.error="";try{this.view=await ee(s)}catch(t){this.error=h(t)}finally{this.loading=!1}}render(){const s=this.view,t=s?ue.filter(n=>(s.observed.classes[n]??0)>0||s.configured_classes.includes(n)):[],l=s?ce(s):"";return i`<div data-webrtc-reach=${s?.verdict??""}>
      <div class="head">
        <span class="title">${E("WebRTC מחוץ לאתר")}${s?i`<sw-badge kind=${ae(s.verdict)} label=${te(s.verdict)} data-reach-verdict></sw-badge>`:c}</span>
        <sw-button size="sm" icon="refresh" ?disabled=${this.loading} data-reach-refresh @click=${()=>this.load(!0)}>${E("בדיקה מחדש")}</sw-button>
      </div>
      ${s?i`<div class="text" data-reach-text>${le(s)}</div>
            ${t.length?i`<div class="muted">${E("מה שירות הווידאו מציע לדפדפן (סוגי כתובות בלבד):")}</div>
                  <div class="classes" data-reach-classes>${t.map(n=>i`<span class="cls" data-reach-class=${n} ?data-outside=${re(n)}>${ne(n,s.listen_port)}</span>`)}</div>`:c}
            ${l?i`<div class="muted" data-reach-fallbacks>${l}</div>`:c}
            <div class="muted" data-reach-config>${de(s)}</div>
            ${s.steps.length?i`<ol data-reach-steps>${s.steps.map(n=>i`<li data-reach-step=${n}>${ie(n,s.listen_port)}</li>`)}</ol>`:c}`:this.loading?i`<div class="muted">${E("בודק…")}</div>`:c}
      ${this.error?i`<div class="err" data-reach-error>${this.error}</div>`:c}
    </div>`}};g.styles=R`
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
  `;N([$()],g.prototype,"view",2);N([$()],g.prototype,"loading",2);N([$()],g.prototype,"error",2);g=N([z("sw-webrtc-reach")],g);const $e=[["auto",e("אוטומטי — ברירת המחדל")],["sub",e("תמיד זרם משני")],["transcode",e("תמיד המרה")],["off",e("כבוי (הזרם כמו שהוא)")]],ve=[["skip",e("לדלג ולהמשיך — ברירת המחדל")],["stop",e("לעצור את כל שינוי הקידוד")]],q=4,me=[0,1,2,3,4,6,8,12,16],we=[["grid",e("רשת (מומלץ)")],["focus",e("מוקד")],["floors",e("לפי קומות (חדר בקרה)")]],be=s=>s>0&&!C.includes(s)?[...C,s].sort((t,l)=>t-l):[...C];function fe(s){const t=s.h265Device;if(!t)return c;const l=p=>{const u=new Date(p);return`${String(u.getDate()).padStart(2,"0")}.${String(u.getMonth()+1).padStart(2,"0")}`},n=p=>{const u=t.memory[p];return t.report[p].ok?u?.deviceWide&&u.stillPlays.length?e("לא מפענח, חוץ מזרמים שכבר פוענחו כאן ({sizes}) (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})",{sizes:u.stillPlays.slice(0,3).join(", ")+(u.stillPlays.length>3?" …":""),until:l(u.until)}):u?.deviceWide?e("לא מפענח (נכשל כאן בכמה מצלמות; ייבדק שוב ב־{until})",{until:l(u.until)}):u?e("מפענח; זרמים שלא פוענחו כאן: {n} (ייבדקו שוב ב־{until})",{n:u.shapes,until:l(u.until)}):e("מפענח"):e("לא מפענח")},d={webrtc:t.report.webrtc.ok&&!t.memory.webrtc?.deviceWide,mse:t.report.mse.ok&&!t.memory.mse?.deviceWide},a=d.webrtc&&d.mse?e("WebRTC ו־MSE"):d.webrtc?e("WebRTC בלבד"):d.mse?e("MSE בלבד"):e("זרם חלופי"),r=!!(t.memory.webrtc||t.memory.mse);return i`<div class="row" data-h265-device data-h265-webrtc=${d.webrtc?"yes":"no"} data-h265-mse=${d.mse?"yes":"no"} data-h265-via=${`${t.report.webrtc.via},${t.report.mse.via}`}>
    <span class="lbl">${e("H.265 במכשיר הזה")}<span class="muted" data-h265-device-line>${e("WebRTC: {webrtc} · MSE: {mse}. נבדק בדפדפן הזה בלבד; מה שהמכשיר לא מפענח מוצג אוטומטית בזרם חלופי",{webrtc:n("webrtc"),mse:n("mse")})}</span></span>
    <span class="end"><sw-badge kind=${d.webrtc||d.mse?"live":"neutral"} label=${a}></sw-badge>${r?i`<sw-button size="sm" variant="ghost" data-h265-reset @click=${()=>s.resetH265Device()}>${e("איפוס")}</sw-button>`:c}</span>
  </div>`}function ge(s){const t=x(),l=Object.keys(s.draft).length>0,n=ws(),d=n?[["devices",e("ראשי (ברירת מחדל)")],["explore",e("מפת קומה")]]:[["devices",e("ראשי (ברירת מחדל)")],["explore",e("מפת קומה")],["live",e("סקירה (לייב)")],["wall",e("כל המצלמות")],["events",e("מרכז אירועים")],["playback",e("הקלטות")]];return i`<div class="sections">
    ${n?s.renderNvrLessNotice(e("הגדרות הווידאו וההקלטות אינן בשימוש")):c}
    <sw-card heading=${n?e("תצוגה ומפה"):e("תעבורת וידאו")} subheading=${n?e("מסך הפתיחה, המפה והתלת-ממד"):e("ברירת המחדל לכל הנגנים; כל נגן יכול לעקוף אותה לדפדפן הנוכחי")}>
      ${n?c:i`<div class="row"><span class="lbl">${e("תעבורה ברירת מחדל")}<span class="muted">${e("אוטומטי (ברירת המחדל): WebRTC תחילה (השהיה נמוכה), ו־MSE רק כש־WebRTC אינו זמין · WebRTC בלבד: לעולם לא MSE · MSE בלבד: בחירה מכוונת ללקוח שאצלו WebRTC בלתי אפשרי (אין UDP ישיר ל־go2rtc: Ingress, Cloudflare, CGNAT)")}</span></span>
        <sw-field class="ctl"><select data-set-transport-default ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.transport_default",a.target.value)}>
          ${["auto","webrtc","mse"].map(a=>i`<option value=${a} ?selected=${(s.value("media.transport_default")??V)===a}>${a===V?e("{transportLabel} — ברירת המחדל",{transportLabel:B(a)}):B(a)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("הודעות על אופן ההזרמה")}<span class="muted">${e("הודעה על הנגן כשהווידאו עובר ב־MSE במקום WebRTC, ושורות ההסבר מתחת למצלמה. כבוי (ברירת מחדל): המסך נקי, והתג על הנגן ממשיך להראות מה מתנגן ומסביר בריחוף. הפעלה מתאימה למי שבודק בעיית תעבורה")}</span></span>
        <sw-field class="ctl"><select data-set-video-notices ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.video_notices",a.target.value)}>
          <option value="false" ?selected=${String(s.value("media.video_notices")??"false")!=="true"}>${e("מוסתרות")}</option><option value="true" ?selected=${String(s.value("media.video_notices")??"false")==="true"}>${e("מוצגות")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("קידוד H.265 בדפדפן")}<span class="muted">${e("H.265 (וגם H.265+) מוצג כמו שהוא בכל מכשיר שמפענח אותו; הנגן בודק את המכשיר עצמו. ההגדרה קובעת מה יוצג במכשיר שלא מפענח: אוטומטי (ברירת מחדל): הזרם האחר של המצלמה כשהוא H.264, אחרת המרה ל־H.264 בשרת הווידאו, אחרת תמונה מתעדכנת או הודעה על האריח · תמיד זרם משני: רק הזרם האחר · תמיד המרה: רק המרה · כבוי: הזרם כמו שהוא. קידוד ה־NVR לא משתנה")}</span></span>
        <sw-field class="ctl"><select data-set-h265-policy ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.h265_policy",a.target.value)}>
          ${$e.map(([a,r])=>i`<option value=${a} ?selected=${bs(s.value("media.h265_policy"))===a}>${r}</option>`)}
        </select></sw-field></div>
      ${fe(s)}
      <div class="row"><span class="lbl">${e("המרות במקביל")}<span class="muted">${e("כמה מצלמות שונות מומרות ל־H.264 בו־זמנית. ההמרה רצה בשרת הווידאו (go2rtc), לא ב־Arx, וכבדה על המעבד שלו. מעבר למכסה האריח מציג תמונה מתעדכנת עם הודעה. 0 = בלי המרה")}</span></span>
        <sw-field class="ctl"><select data-set-h265-transcodes ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.h265_max_transcodes",Number(a.target.value))}>
          ${me.map(a=>i`<option value=${a} ?selected=${Number(s.value("media.h265_max_transcodes")??q)===a}>${a===q?e("{n} — ברירת המחדל",{n:a}):a===0?e("0 — בלי המרה"):a}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("האצת חומרה בהמרה")}<span class="muted">${e("כבוי (ברירת מחדל): ההמרה ל־H.264 רצה במעבד של שרת הווידאו (go2rtc). אוטומטי: go2rtc בודק פעם אחת, כשהוא עולה, אם יש במחשב שלו מאיץ וידאו, ומשתמש בו. להפעיל רק אחרי בדיקה במחשב הזה: מאיצים שונים מוגבלים ברזולוציה או במספר ההמרות, ואם המאיץ נכשל באמצע אין חזרה אוטומטית למעבד. חל רק על ההמרות של Arx")}</span></span>
        <sw-field class="ctl"><select data-set-h265-hw ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.h265_transcode_hw",a.target.value)}>
          <option value="off" ?selected=${s.value("media.h265_transcode_hw")!=="auto"}>${e("כבוי (במעבד) — ברירת המחדל")}</option><option value="auto" ?selected=${s.value("media.h265_transcode_hw")==="auto"}>${e("אוטומטי (מאיץ וידאו)")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מצלמה שה־NVR מסרב לשנות")}<span class="muted">${e("בשינוי הקידוד במקליט לכמה מצלמות (למשל הכל ל־H.264). לדלג ולהמשיך (ברירת מחדל): המצלמה נשארת כמו שהיא, נרשמת בדוח הבדיקה, ושינוי הקידוד ממשיך · לעצור: שינוי הקידוד נעצר במצלמה הראשונה שנדחתה. אפשר לשנות גם לפני כל שינוי קידוד")}</span></span>
        <sw-field class="ctl"><select data-set-batch-refusal ?disabled=${!t||!s.canEdit} @change=${a=>s.set("nvr.batch_on_refusal",a.target.value)}>
          ${ve.map(([a,r])=>i`<option value=${a} ?selected=${(s.value("nvr.batch_on_refusal")==="stop"?"stop":"skip")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("פרופיל לקיר המצלמות")}<span class="muted">${e("משני חוסך CPU ורוחב פס; ראשי לתצוגה בודדת. עמוד של יותר מ־16 אריחים מנגן תמיד משני")}</span></span>
        <sw-field class="ctl"><select ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.wall_profile",a.target.value)}>
          <option value="sub" ?selected=${(s.value("media.wall_profile")??"sub")==="sub"}>${e("משני")}</option><option value="main" ?selected=${s.value("media.wall_profile")==="main"}>${e("ראשי")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fit-row><span class="lbl">${e("מילוי האריח בקיר ובקיוסק")}<span class="muted">${e("ממלא: התמונה מכסה את כל האריח והשוליים שלה נחתכים מעט (זרם משני של 4:3 לא משאיר פסים כהים). כל התמונה: בלי חיתוך, עם פסים כשצורת הזרם שונה מהאריח")}</span></span>
        <sw-field class="ctl"><select data-set-wall-fit ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.wall_fit",a.target.value)}>
          <option value="cover" ?selected=${s.value("media.wall_fit")!=="contain"}>${e("ממלא את האריח (מומלץ)")}</option><option value="contain" ?selected=${s.value("media.wall_fit")==="contain"}>${e("כל התמונה, עם פסים")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-fill-screen-row><span class="lbl">${e("מילוי המסך באריחים")}<span class="muted">${e("בקיר המצלמות במחשב ובטאבלט: כל אריח ממלא את התא שלו (מצורה של 4:3 ועד 21:9), ולא נשאר שטח ריק בצדי המסך; שולי התמונה נחתכים מעט. הצג את כל התמונה: אריחים של 16:9, עם שטח ריק בצדדים במסך רחב. הטלפון והקיוסק לא משתנים")}</span></span>
        <sw-field class="ctl"><select data-set-wall-fill-screen ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_fill_screen",a.target.value)}>
          <option value="true" ?selected=${H(s.value("ui.wall_fill_screen"))}>${e("מילוי המסך באריחים (מומלץ)")}</option><option value="false" ?selected=${!H(s.value("ui.wall_fill_screen"))}>${e("הצג את כל התמונה")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-mse-row><span class="lbl">${e("קיר: מעבר אוטומטי ל־MSE")}<span class="muted">${e('גם כשנבחר WebRTC בלבד: אריח בקיר או בקיוסק שלא מקבל וידאו ב־WebRTC תוך כמה שניות עובר ל־MSE, והדפדפן זוכר זאת לעשר דקות (אין אריחים תקועים על "מתחבר"). במסך של מצלמה אחת הבחירה נשמרת כמו שהיא')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mse-fallback ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.wall_mse_fallback",a.target.value)}>
          <option value="true" ?selected=${String(s.value("media.wall_mse_fallback")??"true")!=="false"}>${e("פעיל (מומלץ)")}</option><option value="false" ?selected=${String(s.value("media.wall_mse_fallback")??"true")==="false"}>${e("כבוי")}</option>
        </select></sw-field></div>
      <div class="row" data-set-webrtc-answer-row><span class="lbl">${e("המתנה לתשובת שרת הווידאו (WebRTC)")}<span class="muted">${e("כמה שניות נגן ממתין שהשרת יתחיל את הזרם ויענה לפני שהוא עובר ל־MSE. זמן החיבור עצמו נספר רק אחרי התשובה. מומלץ: 10")}</span></span>
        <sw-field class="ctl"><select data-set-webrtc-answer ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.webrtc_answer_s",Number(a.target.value))}>
          ${[5,8,10,15,20,30].map(a=>i`<option value=${a} ?selected=${fs(s.value("media.webrtc_answer_s"))===a*1e3}>${a===10?e("{n} שניות (מומלץ)",{n:a}):e("{n} שניות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מצלמות בקיר כברירת מחדל")}<span class="muted">${e("כל דפדפן זוכר את הבחירה האחרונה שלו; זו נקודת הפתיחה. לפי גודל המסך: 42 במסך גדול, 30 במחשב נייד ובטאבלט, 12 בטלפון. מעל מכסת הזרמים החיים האריחים מציגים תמונה מתרעננת")}</span></span>
        <sw-field class="ctl"><select data-set-wall-count ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_count",Number(a.target.value))}>
          <option value="0" ?selected=${Number(s.value("ui.wall_count")??0)===0}>${e("לפי גודל המסך (מומלץ)")}</option>
          ${be(Number(s.value("ui.wall_count")??0)).map(a=>i`<option value=${a} ?selected=${Number(s.value("ui.wall_count")??0)===a}>${a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-mode-row><span class="lbl">${e("מצב הקיר בפתיחה")}<span class="muted">${e('רשת: הקיר הרגיל. מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד. לפי קומות: קיר לחדר בקרה, האריחים בפס לכל קומה. כל מכשיר זוכר את המצב שבחר בתפריט "עוד" של הקיר')}</span></span>
        <sw-field class="ctl"><select data-set-wall-mode ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_mode",U(a.target.value))}>
          ${we.map(([a,r])=>i`<option value=${a} ?selected=${U(s.value("ui.wall_mode"))===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-tree-row><span class="lbl">${e("עץ האזורים בצד הקיר")}<span class="muted">${e("במסך רחב (1600 פיקסלים ומעלה) עץ הקומות והמקליטים פתוח בצד הקיר, וכל מכשיר יכול לקפל אותו. במחשב נייד ובטלפון יש תמיד רשימה נפתחת. כבוי: רק הרשימה הנפתחת")}</span></span>
        <sw-field class="ctl"><select data-set-wall-tree ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_tree",a.target.value)}>
          <option value="true" ?selected=${F(s.value("ui.wall_tree"),!0)}>${e("פתוח במסך רחב (מומלץ)")}</option><option value="false" ?selected=${!F(s.value("ui.wall_tree"),!0)}>${e("רק רשימה נפתחת")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-marks-row><span class="lbl">${e("סימון אירועים על אריחי הקיר")}<span class="muted">${e("אירוע של מצלמה (תנועה, חציית קו, אדם, רכב) מסמן את האריח שלה במסגרת כתומה ובתגית קטנה למשך הזמן הזה. תלוי באירועים שהמקליטים שולחים")}</span></span>
        <sw-field class="ctl"><select data-set-wall-marks ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_event_marks",Number(a.target.value))}>
          ${[0,5,15,30,60].map(a=>i`<option value=${a} ?selected=${Qs(s.value("ui.wall_event_marks"))===a}>${a===0?e("בלי סימון"):a===15?e("{n} דקות (מומלץ)",{n:a}):e("{n} דקות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-arrival-row><span class="lbl">${e('סמל "איך הווידאו מגיע" באריחי הקיר')}<span class="muted">${e("רק כשיש בעיה: האריח מציג את הסמל רק כשהווידאו לא מגיע בדרך הרגילה (תמונה מתרעננת, מעבר דרך השרת). תמיד: בכל אריח, כמו קודם")}</span></span>
        <sw-field class="ctl"><select data-set-wall-arrival ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_arrival_badge",a.target.value==="always"?"always":"issue")}>
          <option value="issue" ?selected=${s.value("ui.wall_arrival_badge")!=="always"}>${e("רק כשיש בעיה (מומלץ)")}</option><option value="always" ?selected=${s.value("ui.wall_arrival_badge")==="always"}>${e("תמיד")}</option>
        </select></sw-field></div>
      <div class="row" data-set-wall-layout-max-row><span class="lbl">${e("מקסימום אריחים בעמוד של הקיר")}<span class="muted">${e('כשיש יותר מצלמות, הקיר מתחלק לעמודים (חיצים, החלקה, מקשי המקלדת) - גם בבחירה "הכול". וידאו חי לפי מכסת הזרמים, ושאר האריחים תמונה מתרעננת. מומלץ: 100')}</span></span>
        <sw-field class="ctl"><select data-set-wall-layout-max ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_layout_max",Number(a.target.value))}>
          ${[16,20,25,30,32,40,42,48,56,64,80,100].map(a=>i`<option value=${a} ?selected=${Number(s.value("ui.wall_layout_max")??100)===a}>${a===100?e("{n} (מומלץ)",{n:a}):a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-live-page-row><span class="lbl">${e("וידאו חי בעמוד")}<span class="muted">${e("כמה אריחים בעמוד אחד של הקיר או הקיוסק מנגנים וידאו חי; שאר האריחים מציגים תמונה שמתרעננת. ברירת המחדל: לפי המקסימום של ההתקנה כולה (למטה), שחל תמיד. מספר כאן מגביל עמוד אחד עוד יותר")}</span></span>
        <sw-field class="ctl"><select data-set-wall-live-page ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.wall_live_per_page",Number(a.target.value))}>
          ${[0,4,6,8,9,12,16,20,25,32,48,56,64].map(a=>i`<option value=${a} ?selected=${Number(s.value("media.wall_live_per_page")??0)===a}>${a===0?e("לפי המקסימום של ההתקנה (מומלץ)"):a}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-stills-row><span class="lbl">${e("עמוד גדול: תמונות בלבד")}<span class="muted">${e("עמוד שיש בו יותר אריחים מהמספר הזה מציג רק תמונות מתרעננות, בלי וידאו חי (לחיצה על אריח פותחת את המצלמה). מומלץ: אף פעם - כל עמוד מנגן וידאו חי לפי המכסה")}</span></span>
        <sw-field class="ctl"><select data-set-wall-stills-above ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.wall_stills_above",Number(a.target.value))}>
          ${[0,16,25,32,36,48,56,64,80].map(a=>i`<option value=${a} ?selected=${Number(s.value("media.wall_stills_above")??0)===a}>${a===0?e("אף פעם (מומלץ)"):e("מעל {n}",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("פריסת קיוסק כברירת מחדל")}<span class="muted">${e("עמודות × שורות בעמוד; קישור קיוסק עם cols/rows גובר")}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-layout ?disabled=${!t||!s.canEdit} @change=${a=>{const[r,p]=a.target.value.split("x").map(Number);s.set("ui.kiosk_cols",r),s.set("ui.kiosk_rows",p)}}>
          ${[[2,2],[3,2],[3,3],[4,3],[4,4],[5,4],[6,4],[6,5],[7,5],[8,5],[8,6]].map(([a,r])=>i`<option value=${`${a}x${r}`} ?selected=${Number(s.value("ui.kiosk_cols")??3)===a&&Number(s.value("ui.kiosk_rows")??2)===r}>${e("{c}×{r} · {v} מצלמות",{c:a,r,v:a*r})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-kiosk-rotate-row><span class="lbl">${e("החלפת עמוד אוטומטית בקיוסק")}<span class="muted">${e("כמה שניות כל עמוד מוצג לפני הבא, כשקישור הקיוסק לא קובע זאת. מומלץ: 20 למסך שאיש אינו מפעיל, בלי החלפה לעמדה מאוישת")}</span>${ke(s)}</span>
        <sw-field class="ctl"><select data-set-kiosk-rotate ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.kiosk_rotate_s",Number(a.target.value))}>
          ${[0,...gs].map(a=>i`<option value=${a} ?selected=${Number(s.value("ui.kiosk_rotate_s")??0)===a}>${a===0?e("בלי החלפה"):a===20?e("{n} שניות (מומלץ למסך לא מאויש)",{n:a}):e("{n} שניות",{n:a})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-wall-phone-bar-row><span class="lbl">${Fs}<span class="muted">${qs}</span></span>
        <sw-field class="ctl"><select data-set-wall-phone-bar ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wall_phone_bar",j(a.target.value))}>
          ${Ks.map(([a,r])=>i`<option value=${a} ?selected=${j(s.value("ui.wall_phone_bar"))===a}>${r}</option>`)}
        </select></sw-field></div>`}
      <div class="row"><span class="lbl">${e("מסך פתיחה")}<span class="muted">${e("המסך שהמערכת נפתחת עליו כשהכתובת לא מציינת מסך (ריענון של הכתובת הראשית)")}</span></span>
        <sw-field class="ctl"><select data-set-start-route ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.start_route",a.target.value)}>
          ${d.map(([a,r])=>i`<option value=${a} ?selected=${String(s.value("ui.start_route")??"devices")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("הסתרת המפה")}<span class="muted">${e("מסיר את אזור המפה מהניווט לכל המשתמשים; למשתמש בודד: תפקיד בלי ההרשאה map.read")}</span></span>
        <sw-field class="ctl"><select data-set-hide-map ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.hide_map",a.target.value)}>
          <option value="false" ?selected=${String(s.value("ui.hide_map")??"false")!=="true"}>${e("מוצגת")}</option><option value="true" ?selected=${String(s.value("ui.hide_map")??"false")==="true"}>${e("מוסתרת")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("גודל תצוגת WisKey")}<span class="muted">${e("רגיל: ממלא את אזור התוכן. מותאם: WisKey מוצג בגודל וירטואלי גדול יותר ומוקטן, כך שנכנסים בו יותר כרטיסים ואריחים. מסך מלא: מכסה את כל החלון (יציאה: כפתור קטן בפינה, Esc או חזרה)")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-size ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wiskey_size",a.target.value)}>
          ${[["normal",e("רגיל")],["fit",e("מותאם")],["full",e("מסך מלא")]].map(([a,r])=>i`<option value=${a} ?selected=${(s.value("ui.wiskey_size")??"normal")===a}>${r}</option>`)}
        </select></sw-field></div>
      ${(s.value("ui.wiskey_size")??"normal")==="fit"?i`<div class="row"><span class="lbl">${e("קנה מידה במצב מותאם")}<span class="muted">${e("100% זהה לרגיל; ככל שהמספר נמוך יותר WisKey מציג יותר, בכתב קטן יותר")}</span></span>
            <sw-field class="ctl"><select data-set-wiskey-scale ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wiskey_scale",a.target.value)}>
              ${["100","90","80","70"].map(a=>i`<option value=${a} ?selected=${String(s.value("ui.wiskey_scale")??"90")===a}>${a}%</option>`)}
            </select></sw-field></div>`:c}
      <div class="row"><span class="lbl">${e("מספר כרטיסים בסקירת WisKey")}<span class="muted">${e("נקודת הפתיחה בכל טעינה; משתמש יכול לבחור אחרת בחשבון שלו. שינוי בתוך WisKey אינו נשמר. אוטומטי: WisKey מחליט לפי הגודל הפנוי")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-density ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wiskey_density",a.target.value)}>
          ${["auto","4","6","8","9","12"].map(a=>i`<option value=${a} ?selected=${String(s.value("ui.wiskey_density")??"auto")===a}>${a==="auto"?e("אוטומטי"):a}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מספר מצלמות בקיר WisKey")}<span class="muted">${e("נקודת הפתיחה של קיר המצלמות; משתמש יכול לבחור אחרת בחשבון שלו. ברירת מחדל: 4 (12 דורש מספיק מצלמות פעילות ורוחב פס)")}</span></span>
        <sw-field class="ctl"><select data-set-wiskey-wall ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.wiskey_wall",a.target.value)}>
          ${["auto","4","9","12"].map(a=>i`<option value=${a} ?selected=${String(s.value("ui.wiskey_wall")??"auto")===a}>${a==="auto"?e("ברירת מחדל"):a}</option>`)}
        </select></sw-field></div>
      ${n?c:i`<div class="row"><span class="lbl">${e("HA recorder כמקור משני להיסטוריה")}<span class="muted">${e("במפה ההיסטורית: כשההיסטוריה המקומית לא יודעת מצב של ישות, הוא נקרא מה־recorder של Home Assistant ומסומן כמקור משני")}</span></span>
        <sw-field class="ctl"><select data-set-ha-secondary ?disabled=${!t||!s.canEdit} @change=${a=>s.set("history.ha_secondary",a.target.value)}>
          <option value="false" ?selected=${String(s.value("history.ha_secondary")??"false")!=="true"}>${e("כבוי")}</option><option value="true" ?selected=${String(s.value("history.ha_secondary")??"false")==="true"}>${e("פעיל")}</option>
        </select></sw-field></div>`}
      ${n?c:i`<div class="row" data-set-timescrub-row><span class="lbl">${e("ציר זמן במפה ההיסטורית")}<span class="muted">${e("שכבות, ניגון תקופה ופסי שינויים לכל שכבה במפה ההיסטורית")}</span></span>
        <sw-field class="ctl"><select data-set-timescrub ?disabled=${!t||!s.canEdit} @change=${a=>s.set("history.timescrub",a.target.value)}>
          <option value="false" ?selected=${String(s.value("history.timescrub")??"false")!=="true"}>${e("כבוי")}</option><option value="true" ?selected=${String(s.value("history.timescrub")??"false")==="true"}>${e("פעיל")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("טווח ניגון מרבי (ימים)")}<span class="muted">${e("החלון הארוך ביותר שבקשת ניגון אחת יכולה לכסות")}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-range-max-days ?disabled=${!t||!s.canEdit} .value=${String(s.value("history.range_max_days")??7)} @change=${a=>s.set("history.range_max_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("נוכחות בהיסטוריה - ימי שמירה")}<span class="muted">${e("מצבי חיישני תנועה ונוכחות ישנים יותר נמחקים מההיסטוריה המקומית")}</span></span><sw-field class="ctl"><input type="number" min="1" max="30" data-ltr data-set-presence-retention ?disabled=${!t||!s.canEdit} .value=${String(s.value("history.presence_retention_days")??7)} @change=${a=>s.set("history.presence_retention_days",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${e("מידות לפני כיול")}<span class="muted">${e("בעורך התוכנית, כשגרסת התוכנית עדיין לא כוילה: להציג אורכים ושטחים משוערים עם ≈, או להסתיר מטרים עד הכיול")}</span></span>
        <sw-field class="ctl"><select data-set-plan-estimates ?disabled=${!t||!s.canEdit} @change=${a=>s.set("plan.estimates",a.target.value)}>
          <option value="true" ?selected=${String(s.value("plan.estimates")??"true")!=="false"}>${e("משוערות עם ≈")}</option><option value="false" ?selected=${String(s.value("plan.estimates")??"true")==="false"}>${e("מוסתרות עד כיול")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מפלסים בפתיחת מפה")}<span class="muted">${e("המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים")}</span></span>
        <sw-field class="ctl"><select data-set-plan-levels ?disabled=${!t||!s.canEdit} @change=${a=>s.set("plan.levels",a.target.value)}>
          <option value="all" ?selected=${String(s.value("plan.levels")??"all")!=="default"}>${e("כל המפלסים יחד")}</option><option value="default" ?selected=${String(s.value("plan.levels")??"all")==="default"}>${e("מפלס ברירת המחדל של הקומה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מצב תצוגה ברירת מחדל")}<span class="muted">${e("מצב התלת-ממד במפה לכל המשתמשים. רק במצב אוטומטי התצוגה יורדת לבד לסכמטי; בחירה ידנית נשארת")}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality ?disabled=${!t||!s.canEdit} @change=${a=>s.set("plan.quality",a.target.value)}>
          ${Ps.map(a=>i`<option value=${Ws(a)} ?selected=${(Vs(s.value("plan.quality"))??"auto")===a}>${Is[a]} — ${Ms[a]}</option>`)}
        </select></sw-field></div>
      <div class="row" data-plan-quality-own-row><span class="lbl">${e("מצב התצוגה שלי")}<span class="muted">${e("גובר על ברירת המחדל, רק עבורך; גם הבחירה בסרגל התלת-ממד נשמרת כאן")}</span></span>
        <sw-field class="ctl"><select data-set-plan-quality-own ?disabled=${s.ownQuality===void 0} @change=${a=>void ye(s,a.target.value)}>
          <option value="" ?selected=${!s.ownQuality}>${e("לפי ברירת המחדל")}</option>
          ${Bs.map(a=>i`<option value=${a} ?selected=${s.ownQuality===a}>${js[a]}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("דעיכת סימון תנועה במפה")}<span class="muted">${e("חדר שזוהתה בו תנועה נצבע בכחול; הצבע דוהה במשך הזמן הזה אחרי שהתנועה פסקה (כבוי: רק בזמן התנועה)")}</span></span>
        <sw-field class="ctl"><select data-set-plan-presence-fade ?disabled=${!t||!s.canEdit} @change=${a=>s.set("plan.presence_fade",a.target.value)}>
          ${[["off",e("כבוי — רק בזמן תנועה")],["1",e("דקה")],["2",e("2 דקות")],["3",e("3 דקות")],["5",e("5 דקות")],["10",e("10 דקות")],["15",e("15 דקות")],["30",e("30 דקות")],["60",e("שעה")]].map(([a,r])=>i`<option value=${a} ?selected=${String(s.value("plan.presence_fade")??"3")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-stills-row><span class="lbl">${e("מסך קיר — תצוגת התוכנית")}<span class="muted">${e("מסך קיר מציג תלת־ממד חי; תמונות מוכנות חוסכות חום וסוללה. קומה בלי תמונות מוכנות נשארת בתלת־ממד חי")}</span></span>
        <sw-field class="ctl"><select data-set-wall-display ?disabled=${!t||!s.canEdit} @change=${a=>s.setView({wall_display:a.target.value})}>
          <option value="live" ?selected=${s.viewValue("wall_display","live")!=="stills"}>${e("תלת־ממד חי")}</option><option value="stills" ?selected=${s.viewValue("wall_display","live")==="stills"}>${e("תמונות מוכנות")}</option>
        </select></sw-field></div>
      <div class="row" data-set-kiosk-idle-row><span class="lbl">${e("מסך קיר — מעבר לתמונה מוכנה")}<span class="muted">${e("אחרי הזמן הזה בלי נגיעה ובלי שינוי בתוכנית, מסך קיר עובר לתמונה המוכנה ומפסיק לצייר פריימים; נגיעה או שינוי מחזירים את התלת־ממד. כל מסך קיר יכול לקבוע זאת בעצמו (הגדרות ‹ מסכי קיר)")}</span></span>
        <sw-field class="ctl"><select data-set-kiosk-idle ?disabled=${!t||!s.canEdit} @change=${a=>s.setView({kiosk_idle_s:Number(a.target.value)})}>
          ${[[0,e("לעולם לא")],[10,e("10 שניות")],[30,e("30 שניות")],[120,e("2 דקות")],[600,e("10 דקות")]].map(([a,r])=>i`<option value=${a} ?selected=${s.viewValue("kiosk_idle_s",30)===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("תמונות מוכנות — סגנונות ושעות")}<span class="muted">${e("מה „הכן תמונות ותאורה” מצייר לכל קומה: יותר סגנונות ושעות = יותר תמונות ואחסון")}</span></span>
        <sw-field class="ctl"><select data-set-bake-styles ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({styles:a.target.value.split(",")})}>
          ${[["light,dark",e("שני הסגנונות")],["light",e("אדריכלי בהיר")],["dark",e("תאום דיגיטלי כהה")]].map(([a,r])=>i`<option value=${a} ?selected=${s.bakeValue("styles",["light","dark"]).join(",")===a}>${r}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-bands ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({bands:a.target.value.split(",")})}>
          ${[["day,sunset,night",e("יום, שקיעה ולילה")],["day,night",e("יום ולילה")],["day",e("יום בלבד")]].map(([a,r])=>i`<option value=${a} ?selected=${s.bakeValue("bands",["day","sunset","night"]).join(",")===a}>${r}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("תמונות מוכנות — הפעלה ומבטים")}<span class="muted">${e("ידני: העורך לוחץ „הכן תמונות ותאורה”. אוטומטי: ההכנה מתחילה לבד כשעורך פותח קומה שתמונותיה חסרות או אינן מעודכנות (בדפדפן שלו)")}</span></span>
        <sw-field class="ctl"><select data-set-bake-trigger ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({bake_trigger:a.target.value})}>
          <option value="manual" ?selected=${s.bakeValue("bake_trigger","manual")!=="auto"}>${e("ידני — בלחיצה")}</option><option value="auto" ?selected=${s.bakeValue("bake_trigger","manual")==="auto"}>${e("אוטומטי — בפתיחת קומה")}</option>
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-views ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({bake_views:a.target.value})}>
          <option value="iso" ?selected=${s.bakeValue("bake_views","iso")!=="iso_top"}>${e("מבט איזומטרי בלבד")}</option><option value="iso_top" ?selected=${s.bakeValue("bake_views","iso")==="iso_top"}>${e("איזומטרי ומבט מלמעלה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("תמונות מוכנות — גודל ומפת תאורה")}<span class="muted">${e("מפת התאורה מוסיפה הצללה רכה ואור מנורות לתצוגה הריאליסטית")}</span></span>
        <sw-field class="ctl"><select data-set-bake-size ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({size:a.target.value})}>
          ${["1280x800","1600x1000","1920x1200"].map(a=>i`<option value=${a} ?selected=${s.bakeValue("size","1600x1000")===a}>${a.replace("x","×")}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-lightmap ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({lightmap:a.target.value==="true"})}>
          <option value="true" ?selected=${s.bakeValue("lightmap",!0)!==!1}>${e("עם מפת תאורה")}</option><option value="false" ?selected=${s.bakeValue("lightmap",!0)===!1}>${e("בלי מפת תאורה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("אחסון לתמונות מוכנות")}<span class="muted">${e("לכל קומה / לכל המערכת. כשנגמר המקום נמחקות קודם תמונות שאינן מעודכנות; תמונות מעודכנות לא נמחקות לבד")}</span></span>
        <sw-field class="ctl"><select data-set-bake-floor-cap ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({floor_cap_mb:Number(a.target.value)})}>
          ${[16,32,64,128,256].map(a=>i`<option value=${a} ?selected=${s.bakeValue("floor_cap_mb",64)===a}>${e("{v} MB לקומה",{v:a})}</option>`)}
        </select></sw-field>
        <sw-field class="ctl"><select data-set-bake-total-cap ?disabled=${!t||!s.canEdit} @change=${a=>s.setBakes({total_cap_mb:Number(a.target.value)})}>
          ${[128,256,512,1024,2048].map(a=>i`<option value=${a} ?selected=${s.bakeValue("total_cap_mb",512)===a}>${e("{v} בסך הכול",{v:a>=1024?`${a/1024} GB`:`${a} MB`})}</option>`)}
        </select></sw-field></div>
      ${t&&s.canEdit?_e(s,t):c}
      <div class="row" data-global-search-row><span class="lbl">${S("label")}<span class="muted">${S("hint")}</span></span>
        <sw-search-access .mode=${X(s.value("ui.global_search"))} .roles=${String(s.value("ui.global_search_roles")??"")} ?disabled=${!t||!s.canEdit}
          @sw-search-access-change=${a=>{s.set("ui.global_search",a.detail.mode),s.set("ui.global_search_roles",J(a.detail.roles).join(","))}}></sw-search-access></div>
      ${n?c:i`<div class="row"><span class="lbl">${e("הסתרת חיפוש AI")}<span class="muted">${e("מסיר את הלשונית מהניווט; המסך עצמו נשאר זמין בכתובת")}</span></span>
        <sw-field class="ctl"><select data-set-hide-search ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.hide_search",a.target.value)}>
          <option value="false" ?selected=${String(s.value("ui.hide_search")??"false")!=="true"}>${e("מוצג")}</option><option value="true" ?selected=${String(s.value("ui.hide_search")??"false")==="true"}>${e("מוסתר")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("תמונת מצב באבטחה")}<span class="muted">${e("העמוד הראשון בלייב; כשהוא מוסתר, לייב נפתח על כל המצלמות והכתובת הישנה מפנה אליהן")}</span></span>
        <sw-field class="ctl"><select data-set-security-snapshot ?disabled=${!t||!s.canEdit} @change=${a=>s.set("ui.security_snapshot",a.target.value)}>
          <option value="true" ?selected=${String(s.value("ui.security_snapshot")??"true")!=="false"}>${e("מוצגת")}</option><option value="false" ?selected=${String(s.value("ui.security_snapshot")??"true")==="false"}>${e("מוסתרת")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("מקסימום זרמים חיים במקביל")}<span class="muted">${e("לכל ההתקנה יחד - כל המסכים וכל המשתמשים. מגן על המקליטים ועל שרת הווידאו; מעבר למכסה מוצג צילום מתרענן. מומלץ: 16 לכל מסך קיר שפתוח בו־זמנית ועוד כ־10% מרווח לצפייה במצלמה בודדת ולהשמעה (למשל 36 לשני מסכים), בגבול מה שהמקליטים מחזיקים")}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-live-max-sessions ?disabled=${!t||!s.canEdit} .value=${String(s.value("media.max_live_sessions")??16)} @change=${a=>s.set("media.max_live_sessions",Number(a.target.value))} /></sw-field></div>
      ${s.liveCapWarning("media.max_live_sessions")?i`<div class="err" data-live-warning style="margin-block-start:-4px">${s.liveCapWarning("media.max_live_sessions")}</div>`:c}
      <div class="row"><span class="lbl">${e("רעננות צילום (שניות)")}<span class="muted">${e("snapshot מה־NVR לאריחים; cache בשרת")}</span></span><sw-field class="ctl"><input type="number" min="5" max="3600" data-ltr ?disabled=${!t||!s.canEdit} .value=${String(s.value("snapshots.max_age_s")??60)} @change=${a=>s.set("snapshots.max_age_s",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("סשני ניגון במקביל")}<span class="muted">${e("כל ניגון = זרם playback אחד מה־NVR דרך go2rtc")}</span></span><sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-playback-max-sessions ?disabled=${!t||!s.canEdit} .value=${String(s.value("playback.max_sessions")??4)} @change=${a=>s.set("playback.max_sessions",Number(a.target.value))} /></sw-field></div>
      ${K(s)?i`<div class="err" data-playback-warning style="margin-block-start:-4px">${K(s)}</div>`:c}
      <div class="row" data-set-cross-sync-row><span class="lbl">${e("ניגון מסונכרן בין מקליטים (ניסיוני)")}<span class="muted">${e("לא הוכח על שני מקליטים אמיתיים. כבוי: ניגון מסונכרן רק למצלמות של אותו NVR. פעיל: כל מצלמה מנוגנת לפי אזור הזמן וסטיית השעון של המקליט שלה")}</span></span>
        <sw-field class="ctl"><select data-set-cross-sync ?disabled=${!t||!s.canEdit} @change=${a=>s.set("playback.cross_recorder_sync",a.target.value)}>
          <option value="false" ?selected=${String(s.value("playback.cross_recorder_sync")??"false")!=="true"}>${e("כבוי")}</option><option value="true" ?selected=${String(s.value("playback.cross_recorder_sync")??"false")==="true"}>${e("פעיל (ניסיוני)")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${e("פקיעת סשן ניגון ללא פעילות (שניות)")}<span class="muted">${e("אחרי הזמן הזה הזרם נמחק מ־go2rtc אוטומטית")}</span></span><sw-field class="ctl"><input type="number" min="60" max="3600" data-ltr ?disabled=${!t||!s.canEdit} .value=${String(s.value("playback.lease_s")??600)} @change=${a=>s.set("playback.lease_s",Number(a.target.value))} /></sw-field></div>
      <div class="row" data-set-stall-row><span class="lbl">${e("זיהוי תקיעה בניגון (שניות)")}<span class="muted">${e('ללא התקדמות בזמן הזה הנגן מציג "מתחבר מחדש" וממשיך מאותה נקודה')}</span></span><sw-field class="ctl"><input type="number" min="2" max="30" data-ltr data-set-stall-s ?disabled=${!t||!s.canEdit} .value=${String(s.value("playback.stall_s")??5)} @change=${a=>s.set("playback.stall_s",Number(a.target.value))} /></sw-field></div>
      <div class="row" data-set-stall-attempts-row><span class="lbl">${e("ניסיונות חיבור מחדש אוטומטיים")}<span class="muted">${e('אחריהם: "הניגון נעצר" עם כפתור נסה שוב. 0 = בלי ניסיון אוטומטי')}</span></span><sw-field class="ctl"><input type="number" min="0" max="5" data-ltr data-set-stall-attempts ?disabled=${!t||!s.canEdit} .value=${String(s.value("playback.auto_resume_attempts")??3)} @change=${a=>s.set("playback.auto_resume_attempts",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("גודל ייצוא מקסימלי (MB)")}<span class="muted">${e("לפי הנפח המשוער של קבצי ה־NVR בטווח")}</span></span><sw-field class="ctl"><input type="number" min="50" max="20480" data-ltr ?disabled=${!t||!s.canEdit} .value=${String(s.value("exports.max_mb")??2048)} @change=${a=>s.set("exports.max_mb",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("שמירת קבצי ייצוא (ימים)")}<span class="muted">${e("אחרי התקופה הקבצים נמחקים מ־/data/exports")}</span></span><sw-field class="ctl"><input type="number" min="1" max="365" data-ltr ?disabled=${!t||!s.canEdit} .value=${String(s.value("exports.retention_days")??7)} @change=${a=>s.set("exports.retention_days",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${e("שמירת אירועים (ימים)")}<span class="muted">${e("אירועים ישנים יותר נמחקים מהמאגר המקומי")}</span></span><sw-field class="ctl"><input type="number" min="1" max="3650" data-ltr data-set-events-retention ?disabled=${!t||!s.canEdit} .value=${String(s.value("events.retention_days")??30)} @change=${a=>s.set("events.retention_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("שמירת היסטוריית פעילות (ימים)")}<span class="muted">${e("מי הדליק, כיבה או שינה התקן; שורות ישנות יותר נמחקות")}</span></span><sw-field class="ctl"><input type="number" min="7" max="365" data-ltr data-set-activity-retention ?disabled=${!t||!s.canEdit} .value=${String(s.value("device_activity.retention_days")??90)} @change=${a=>s.set("device_activity.retention_days",Number(a.target.value))} /></sw-field></div>
      <div class="row"><span class="lbl">${e("שמירת אודיט (ימים)")}<span class="muted">${e("מי עשה מה ומתי — כתיבות ל־NVR, שינויי הרשאות, ייצוא; שורות ישנות יותר נמחקות")}</span></span><sw-field class="ctl"><input type="number" min="30" max="3650" data-ltr data-set-audit-retention ?disabled=${!t||!s.canEdit} .value=${String(s.value("audit.retention_days")??365)} @change=${a=>s.set("audit.retention_days",Number(a.target.value))} /></sw-field></div>
      ${n?c:i`<div class="row"><span class="lbl">${e("גודל מרבי לחבילת ראיות (MB)")}<span class="muted">${e("אימות וייבוא של חבילה מהתקנה אחרת; הקובץ נכתב לקובץ זמני ונמחק")}</span></span><sw-field class="ctl"><input type="number" min="16" max="4096" data-ltr data-set-import-max ?disabled=${!t||!s.canEdit} .value=${String(s.value("cases.import_max_mb")??512)} @change=${a=>s.set("cases.import_max_mb",Number(a.target.value))} /></sw-field></div>`}
      <div class="row"><span class="lbl">${e("אזור זמן של האתר וה־NVR")}<span class="muted">${e("IANA · חיפוש והקלטות מתורגמים לשעון הקיר של ה־NVR לפי הכלל הזה (כולל שעון קיץ)")}</span></span><sw-field class="ctl"><input type="text" data-ltr ?disabled=${!t||!s.canEdit} .value=${String(s.value("time.zone")??"Asia/Jerusalem")} @change=${a=>s.set("time.zone",a.target.value.trim())} /></sw-field></div>
      <div class="row" data-set-fast-network-row><span class="lbl">${e("שרת: רכיב תקשורת מהיר")}<span class="muted">${e("לולאת האירועים המהירה (uvloop) במקום הרגילה. מנתח ה־HTTP נשאר תמיד הרגיל. כבוי (ברירת המחדל) יציב יותר. השינוי חל אחרי הפעלה מחדש של התוסף")}</span></span>
        <sw-field class="ctl"><select data-set-fast-network ?disabled=${!t||!s.canEdit} @change=${a=>s.set("server.fast_network",a.target.value)}>
          <option value="false" ?selected=${String(s.value("server.fast_network")??"false")!=="true"}>${e("כבוי")}</option><option value="true" ?selected=${String(s.value("server.fast_network")??"false")==="true"}>${e("פעיל")}</option>
        </select></sw-field></div>
      <div class="row" data-set-video-notice-row><span class="lbl">${e("התראה על שירות וידאו לא זמין")}<span class="muted">${e("כמה זמן שירות הווידאו לא עונה לפני שמנהלי המערכת מקבלים התראה. הפסקה קצרה (הפעלה מחדש של השירות) לא שולחת התראה")}</span></span>
        <sw-field class="ctl"><select data-set-video-notice-after ?disabled=${!t||!s.canEdit} @change=${a=>s.set("media.video_notice_after_min",Number(a.target.value))}>
          ${_s.map(a=>i`<option value=${a} ?selected=${ys(s.value("media.video_notice_after_min"))===a}>${e("אחרי {noticeAfterLabel}",{noticeAfterLabel:ks(a)})}</option>`)}
        </select></sw-field></div>
      <div class="row" data-set-banner-warnings-row><span class="lbl">${e("הצג אזהרות לא משביתות בראש המסך")}<span class="muted">${e("כבוי (ברירת מחדל): רק תקלה משביתה (וידאו, הקלטות, מאגר או אחסון) מוצגת בפס האדום בראש המסך. אזהרה (כתום) - למשל מקליט שלא עונה לשאילתות בזמן שהווידאו עובד - מוצגת בבריאות המערכת, בפעמון ובנקודת המצב. פעיל: גם האזהרות מוצגות בפס, בכתום")}</span></span>
        <sw-field class="ctl"><select data-set-banner-warnings ?disabled=${!t||!s.canEdit} @change=${a=>s.set("health.banner_warnings",a.target.value)}>
          <option value="false" ?selected=${String(s.value("health.banner_warnings")??"false")!=="true"}>${e("כבוי")}</option><option value="true" ?selected=${String(s.value("health.banner_warnings")??"false")==="true"}>${e("פעיל")}</option>
        </select></sw-field></div>
      ${s.renderSaveRow({tab:"media",disabled:!l||s.busy||!t,onSave:()=>s.save()})}
      ${t?c:i`<div class="muted">${e("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
    </sw-card>
    ${n?c:i`<system-timeline-colors></system-timeline-colors>`}
    ${Ee(s)}
    <sw-card heading=${e("שירות וידאו")} subheading=${e("שירותי הווידאו שנמצאו בהתקנה, מצבם, ובאיזה מהם המערכת משתמשת")} data-video-services-card>
      ${!t||!s.canEdit?i`<div class="muted">${t?e("נדרשת הרשאת מנהל מערכת."):e("נתוני הדגמה.")}</div>`:i`<sw-video-service-picker @video-service-changed=${()=>s.loadMedia()}></sw-video-service-picker><sw-webrtc-reach></sw-webrtc-reach>`}
    </sw-card>
    <sw-card heading="go2rtc" subheading=${e("זרמים של המוצר בשרת החיצוני (קריאה); זרמים זרים אינם מוצגים ואינם משתנים")}>
      ${!t||!s.canEdit?i`<div class="muted">${t?e("נדרשת הרשאת מנהל מערכת."):e("נתוני הדגמה.")}</div>`:i`<div class="row"><span class="lbl">${e("שרת")}<span class="muted">${s.go2rtc?e("גרסה {v}",{v:String(s.go2rtc.version??"?")}):e("לא נבדק")}</span></span><span class="end"><sw-button size="sm" icon="refresh" ?disabled=${s.busy} @click=${()=>s.loadMedia()}>${e("בדיקה")}</sw-button><sw-button size="sm" variant="primary" icon="link" ?disabled=${s.busy} @click=${()=>Q(s)}>${e("סנכרון זרמים")}</sw-button><sw-button size="sm" icon="refresh" data-sync-force ?disabled=${s.busy} title=${e("כותב מחדש כל זרם בשרת הווידאו, גם אם נראה שלא השתנה. לשימוש אחרי שחזור או החלפה של שרת הווידאו")} @click=${()=>Q(s,!0)}>${e("כתיבה מחדש של כל הזרמים")}</sw-button></span></div>
            ${s.streams===null?c:s.streams.length?s.streams.map(a=>{const r=Es(a);return i`<div class="stream" data-stream-state=${r.state}><span>${a.name}</span><span>${r.text}</span></div>`}):i`<div class="muted">${e('אין עדיין זרמים של המוצר — לחץ "סנכרון זרמים".')}</div>`}
            ${s.streams!==null?i`<div class="muted" style="margin-block-start:6px">${e("בשרת יש {foreign} זרמים זרים (אינטרקום, מצלמות אחרות); לא נגענו בשום זרם זר.",{foreign:s.foreign})}</div>`:c}`}
    </sw-card>
    ${t&&s.canEdit?i`<sw-card heading=${e("זרמים חיים כרגע")} subheading=${e("sessions דרך ה־relay של ה־Add-on")}>
          ${s.sessions.length?s.sessions.map(a=>i`<div class="row"><span class="lbl">${a.stream}<span class="muted">${e("{username} · {seconds} שנ׳ · {v} MB",{username:a.username,seconds:a.seconds,v:(a.bytes_down/1024/1024).toFixed(1)})}</span></span></div>`):i`<div class="muted">${e("אין זרמים פתוחים.")}</div>`}
        </sw-card>`:c}
  </div>`}function _e(s,t){const l=!t||!s.canEdit,n=s.value("site.location_source")==="manual"?"manual":"home",d=s.siteLoc?.home??null,a=d?`${e("מיקום הבית בהגדרות Home Assistant: {lat}, {lon}",{lat:d.latitude.toFixed(2),lon:d.longitude.toFixed(2)})}${d.time_zone?` · ${d.time_zone}`:""}`:e("מיקום הבית עדיין לא נקרא מ־Home Assistant; עד אז השמש מחושבת למרכז הארץ"),r=(p,u,D)=>i`<sw-field class="ctl"><input type="text" inputmode="decimal" data-ltr
      aria-label=${D} placeholder=${D} data-set-site=${u} ?disabled=${l} .value=${String(s.value(p)??"")}
      @change=${Z=>s.set(p,Z.target.value.trim())} /></sw-field>`;return i`<div class="row" data-set-site-location-row><span class="lbl">${e("מיקום האתר לשמש בתלת־ממד")}<span class="muted">${a}</span></span>
      <sw-field class="ctl"><select data-set-site-location ?disabled=${l} @change=${p=>s.set("site.location_source",p.target.value==="manual"?"manual":"home")}>
        <option value="home" ?selected=${n==="home"}>${e("לפי מיקום הבית (ברירת מחדל)")}</option><option value="manual" ?selected=${n==="manual"}>${e("ידני")}</option>
      </select></sw-field></div>
    ${n==="manual"?i`<div class="row" data-set-site-manual-row><span class="lbl">${e("מיקום ידני")}<span class="muted">${e("קו רוחב וקו אורך במעלות (צפון ומזרח חיוביים); בלי שניהם — מיקום הבית")}</span></span>
          ${r("site.latitude","lat",e("קו רוחב"))}${r("site.longitude","lon",e("קו אורך"))}</div>`:c}`}async function ye(s,t){const l=t===""?null:Hs(t);t!==""&&l===null||(s.ownQuality=l,await Us(l))}function ke(s){const t=xs(null,s.value("ui.kiosk_rotate_s")),l=Number(s.value("ui.kiosk_cols")??3)*Number(s.value("ui.kiosk_rows")??2),n=Math.min(l,Ss(hs(Number(s.value("media.max_live_sessions")??16),null),s.value("media.wall_live_per_page"),l,s.value("media.wall_stills_above")));return!t||Ns(n,t)?c:i`<span class="muted" role="status" data-kiosk-rotate-hint style="color:var(--sw-warning-text)">${e("{s} שניות הן מעט מדי לעמוד של {tiles} זרמים חיים: הם עולים בזה אחר זה, והעמוד עלול להתחלף לפני שכל התמונות הופיעו ולפני שנבדק אם המכשיר עומד בהן. הזמן הקצר ביותר שמתאים: {fit} שניות",{s:t,tiles:n,fit:Ts(n)})}</span>`}function K(s){const t=s.nvrChannels,l=Number(s.value("playback.max_sessions")??0);return!t||!l||l*2<=t?"":e("{v} סשני ניגון במקביל זה יותר ממחצית הערוצים שה־NVR בנוי להם ({channels}). זה עלול להעמיס על ה־NVR ולפגוע בהקלטה ובצפייה החיה. השמירה אפשרית.",{v:l,channels:t})}async function Q(s,t=!1){if(!(t&&!await Ds({heading:e("כתיבה מחדש של כל הזרמים"),body:e("כל זרמי הווידאו של המצלמות ייכתבו מחדש בשרת הווידאו, גם אם נראה שלא השתנו. כל מי שצופה כעת יתנתק לרגע ויתחבר מחדש. להמשיך?"),confirmLabel:e("כתיבה מחדש"),focusCancel:!0}))){s.busy=!0,s.setError("media","");try{const l=await Os(t),n=e("זרמים: {created} נוצרו, {updated} עודכנו, {unchanged} ללא שינוי · {foreign_streams_untouched} זרמים זרים לא נגעו",{created:l.created,updated:l.updated,unchanged:l.unchanged,foreign_streams_untouched:l.foreign_streams_untouched}),d=Rs(l);s.toaster.show(d?e("{summary} · לא עודכנו: {failed}",{summary:n,failed:d}):n,{ms:0}),await s.loadMedia(),d&&s.setError("media",e("הסנכרון לא עדכן את כל הזרמים — {failed}. בדקו את חיבור המקליט. הכתובות הקיימות נשארו כפי שהן.",{failed:d}))}catch(l){s.setError("media",h(l))}finally{s.busy=!1}}}function Ee(s){const t=x(),l=s.skins,d=["skins.model","skins.privacy_ack","skins.budget_renders_per_floor","skins.budget_monthly"].some(p=>p in s.draft),a=String(s.value("skins.privacy_ack")??"false")==="true",r=s.skinsTest;return i`<sw-card data-skins heading=${e("סקינים מרונדרים (AI)")} subheading=${e("תמונה פוטוריאליסטית של קומה מספק רינדור חיצוני — נשלחת רק אחרי אישור, פעם אחת לקומה, ונשמרת לשימוש חוזר")}>
    <div class="row"><span class="lbl">${e("ספק ומודל")}<span class="muted">${e("OpenAI (עריכת תמונה לפי תמונת בקרה). המודל ניתן לשינוי כשיוצא מודל חדש")}</span></span>
      <sw-field class="ctl"><input type="text" data-ltr data-set-skins-model ?disabled=${!t||!s.canEdit} .value=${String(s.value("skins.model")??"gpt-image-1.5")} @change=${p=>s.set("skins.model",p.target.value.trim())} /></sw-field></div>
    <div class="row" data-skins-key><span class="lbl">${e("מפתח API")}<span class="muted">${e("מוזן בהגדרות ‹ חיבורים ‹ סודות ונשמר מוצפן; לא ביומנים, והמסך יודע רק אם הוגדר")}</span></span>
      <sw-badge kind=${l?.key_configured?"live":"unknown"} label=${l?l.key_configured?e("מוגדר"):e("לא מוגדר"):"—"}></sw-badge></div>
    <div class="row" data-skins-leaves style="flex-direction:column;align-items:stretch"><span class="lbl">${e("מה יוצא מהמתקן לספק כשנשלח רינדור")}</span>
      <ul class="steps">${(l?.leaves??[]).map(p=>i`<li>${p}</li>`)}</ul>
      <span class="lbl">${e("מה לעולם לא נשלח")}</span>
      <ul class="steps">${(l?.never_leaves??[]).map(p=>i`<li>${p}</li>`)}</ul></div>
    <div class="row"><span class="lbl">${e("אישור פרטיות")}<span class="muted">${e("כל עוד לא אושר, שום דבר לא נשלח — גם לא בדיקת החיבור")}</span></span>
      <sw-field class="ctl"><select data-set-skins-ack ?disabled=${!t||!s.canEdit} @change=${p=>s.set("skins.privacy_ack",p.target.value)}>
        <option value="false" ?selected=${!a}>${e("לא אושר — לא נשלח דבר")}</option><option value="true" ?selected=${a}>${e("אושר — מותר לשלוח את המתואר למעלה")}</option>
      </select></sw-field></div>
    <div class="row"><span class="lbl">${e("רינדורים לקומה")}<span class="muted">${e("לכל קומה ולכל גרסת מבנה (ברירת מחדל 4)")}</span></span><sw-field class="ctl"><input type="number" min="0" max="6" data-ltr data-set-skins-per-floor ?disabled=${!t||!s.canEdit} .value=${String(s.value("skins.budget_renders_per_floor")??4)} @change=${p=>s.set("skins.budget_renders_per_floor",Number(p.target.value))} /></sw-field></div>
    <div class="row"><span class="lbl">${e("רינדורים בחודש")}<span class="muted">${l?e("נוצלו החודש {used_month} מתוך {monthly_cap} (כולל בדיקות חיבור)",{used_month:l.budget.used_month,monthly_cap:l.budget.monthly_cap}):e("לכל ההתקנה, לחודש קלנדרי")}</span></span><sw-field class="ctl"><input type="number" min="0" max="500" data-ltr data-set-skins-monthly ?disabled=${!t||!s.canEdit} .value=${String(s.value("skins.budget_monthly")??20)} @change=${p=>s.set("skins.budget_monthly",Number(p.target.value))} /></sw-field></div>
    ${l?i`<div class="muted" data-skins-estimate>${e("הערכת עלות לרינדור של קומה ({estimateCount}, {quality}): כ־${cost_estimate_usd} — הערכה בלבד, לא מחירון מאומת; העלות בפועל מופיעה בחשבון OpenAI.",{estimateCount:l.estimate.size,quality:l.estimate.quality,cost_estimate_usd:l.estimate.cost_estimate_usd})}</div>`:c}
    ${s.canEdit&&t?i`<div class="foot">
          <sw-button variant="primary" icon="check" data-save-skins ?disabled=${!d||s.busy} @click=${()=>s.save().then(()=>s.loadSkins())}>${e("שמור")}</sw-button>
          <sw-button icon="send" data-skins-test ?disabled=${s.skinsBusy||d} @click=${()=>xe(s)}>${e("בדיקת חיבור לספק הרינדור")}</sw-button>
          ${d?i`<span class="muted" style="align-self:center">${e("שמור קודם — הבדיקה משתמשת בהגדרות השמורות")}</span>`:c}
        </div>
        <div class="muted">${e("הבדיקה שולחת תמונת ניסיון סינתטית אחת בגודל 64×64 (פסי צבע ולוח שחמט — לא תוכנית ולא תמונה מהמתקן) עם הנחיה קבועה, נרשמת ביומן, ונספרת בתקציב החודשי.")}</div>`:c}
    ${s.skinsBusy?i`<div class="muted" data-skins-test-busy>${e("שולח בקשת בדיקה…")}</div>`:c}
    ${s.skinsError?i`<div class="err" data-skins-test-error>${s.skinsError}</div>`:c}
    ${r?i`<div class="row" data-skins-test-result data-ok=${r.ok?"true":"false"}><span class="lbl">${r.ok?e("הספק ענה: HTTP {http_status}",{http_status:r.http_status}):r.http_status?e("הספק סירב: HTTP {http_status}",{http_status:r.http_status}):e("הספק לא ענה")}<span class="muted">${r.model}${r.message?` · ${r.message}`:""}${r.request_id?` · ${r.request_id}`:""}${r.ok&&!r.image?e(" · התשובה לא כללה תמונה"):""}</span></span>
          ${r.image?i`<img data-skins-test-image src=${r.image} alt=${e("תשובת הספק לבדיקה")} style="inline-size:96px;block-size:96px;object-fit:cover;border-radius:var(--sw-r-xs);border:1px solid var(--sw-border)" />`:c}</div>`:l?.last_test?i`<div class="muted" data-skins-last-test>${e("בדיקה אחרונה: {fmtTime} · {v}",{fmtTime:Cs(l.last_test.created_at),v:l.last_test.status==="ok"?e("הצליחה"):e("נכשלה ({v})",{v:l.last_test.error_code??l.last_test.http_status??""})})}</div>`:c}
  </sw-card>`}async function xe(s){s.skinsBusy=!0,s.skinsError="",s.skinsTest=null;try{s.skinsTest=await zs()}catch(t){s.skinsError=h(t)}finally{s.skinsBusy=!1,s.loadSkins()}}Ys.tabViews.media=ge;
