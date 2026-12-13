import{j as x,z as k,k as d,a as T,A as c,b as o,m as C,aY as I,m_ as v,m$ as h,n0 as R,eN as A,G as S,dU as j,n1 as E,n2 as D,n3 as _,n4 as O,n5 as N,dw as M,n6 as U,q as L,n7 as B,n8 as W,n9 as w,na as V,nb as z,nc as Y,nd as H,ba as K,c7 as i,cB as y}from"./index-DRqFTyB8.js";import{listRoles as q}from"./access-CkAl4DAV.js";import{s as F,p as G,S as J,a as P,t as Q}from"./system-diagnostics-BoWcTwK-.js";import{b as X}from"./bubble-chrome-B6uVPyCB.js";import{t as u}from"./system-b-Bu5muvOG.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-BHlCjIo8.js";import"./settings-Ajwp9_x7.js";import"./long-lists-D5kxzcaN.js";import"./skins-CNm7Qg-V.js";import"./plan-view-CP4oekfZ.js";import"./system-a-DYotDCg0.js";import"./toast-controller-BPX0Tkjm.js";import"./live-D5rUs8HN.js";import"./confirm-dialog-B1kjp5OK.js";import"./android-download-D4OJXN5q.js";import"./ha-sync-status-BcXhvu9x.js";import"./quality-mode-p9H1XyHV.js";import"./map-BgiwCPi5.js";import"./quality-ladder-yPTV_0dr.js";import"./plan-quality-1p8HajYP.js";import"./wall-phone-bar-BSoNcQao.js";import"./media-Ch3cjKuL.js";import"./wall-layout-1trxLCJ7.js";import"./wall-filter-C2e3aELX.js";import"./safe-storage-BOOiiGOc.js";var Z=Object.defineProperty,ss=Object.getOwnPropertyDescriptor,g=(s,e,t,a)=>{for(var r=a>1?void 0:a?ss(e,t):e,l=s.length-1,n;l>=0;l--)(n=s[l])&&(r=(a?n(e,t,r):n(r))||r);return a&&r&&Z(e,t,r),r};let f=class extends T{constructor(){super(...arguments),this.mode="off",this.roles="",this.disabled=!1,this.options=[],this.loaded=!1}willUpdate(){this.mode==="roles"&&!this.disabled&&!this.loaded&&(this.loaded=!0,q().then(s=>this.options=s.roles.filter(e=>e.id!=="system_admin")).catch(()=>this.loaded=!1))}emit(s,e){this.dispatchEvent(new CustomEvent("sw-search-access-change",{detail:{mode:s,roles:e.join(",")},bubbles:!0,composed:!0}))}render(){const s=F(this.mode),e=G(this.roles);return o`
      <sw-field class="ctl"><select data-set-global-search ?disabled=${this.disabled} @change=${t=>this.emit(t.target.value,e)}>
        ${J.map(t=>o`<option value=${t} ?selected=${t===s}>${P(t)}</option>`)}
      </select></sw-field>
      ${s==="roles"?o`<div class="roles" data-search-roles role="group" aria-label=${P("rolesTitle")}>
            ${this.options.map(t=>o`<label class="role"><input type="checkbox" data-search-role=${t.id} .checked=${e.includes(t.id)} ?disabled=${this.disabled}
              @change=${a=>this.emit(s,Q(e,t.id,a.target.checked))} />${t.name}</label>`)}
          </div>`:c}
    `}};f.styles=x`
    :host { display: grid; gap: var(--sw-s-2); }
    .roles { display: flex; flex-wrap: wrap; gap: var(--sw-s-2) var(--sw-s-4); }
    label.role { display: inline-flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm, 0.875rem); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm, 0.875rem); }
  `;g([k()],f.prototype,"mode",2);g([k()],f.prototype,"roles",2);g([k({type:Boolean})],f.prototype,"disabled",2);g([d()],f.prototype,"options",2);f=g([C("sw-search-access")],f);var es=Object.defineProperty,ts=Object.getOwnPropertyDescriptor,b=(s,e,t,a)=>{for(var r=a>1?void 0:a?ts(e,t):e,l=s.length-1,n;l>=0;l--)(n=s[l])&&(r=(a?n(e,t,r):n(r))||r);return a&&r&&es(e,t,r),r};let p=class extends T{constructor(){super(...arguments),this.bubbleSkin=new I(this),this.draft={...v()},this.display={...h()},this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),this.stop=R(()=>{this.dirty||(this.draft={...v()})}),this.stopDisplay=A(()=>{this.displayDirty||(this.display={...h()})}),S()&&j().then(s=>{this.canEdit=s.can_edit,E(s.settings["timeline.colors"]),D(s.settings),this.draft={...v()},this.display={...h()}}).catch(()=>{})}disconnectedCallback(){this.stop?.(),this.stopDisplay?.(),super.disconnectedCallback()}get colorsDirty(){const s=v();return _.some(e=>this.draft[e]!==s[e])}get displayDirty(){const s=h();return this.display.helper_line!==s.helper_line||this.display.diagnostics!==s.diagnostics}get dirty(){return this.colorsDirty||this.displayDirty}get atDefaults(){return _.every(s=>this.draft[s]===O[s])}pick(s,e){this.draft={...this.draft,[s]:e},this.message=""}setDisplay(s,e){this.display={...this.display,[s]:e},this.message=""}reset(){this.draft={...O},this.message=""}async save(){this.busy=!0,this.error="";try{const s={};this.colorsDirty&&(s["timeline.colors"]=this.draft),this.display.helper_line!==h().helper_line&&(s["playback.helper_line"]=this.display.helper_line),this.display.diagnostics!==h().diagnostics&&(s["playback.diagnostics"]=this.display.diagnostics);const e=await N(s);M(),E(e.settings["timeline.colors"]),D(e.settings),this.draft=U(e.settings["timeline.colors"]),this.display={...h()},this.message=u("הצבעים נשמרו"),setTimeout(()=>this.message="",2500)}catch(s){this.error=L(s)}finally{this.busy=!1}}render(){const s=this.canEdit&&S();return o`<sw-card heading=${u("צבעי ציר הזמן")} data-timeline-colors>
      ${_.map(e=>{const t=B(this.draft[e])??"#000000",a=W(this.draft,e).map(r=>w[r]);return o`<div class="row" data-timeline-option=${e}>
          <span class="name"><i class="dot" style="--c:${t}" data-timeline-dot></i><span class="lbl">${w[e]}</span></span>
          <span class="sw" role="group" aria-label=${w[e]}>
            ${Object.entries(V).map(([r,l])=>o`<button type="button" style="--c:${l.hex}" title=${l.label} aria-label=${l.label} aria-pressed=${this.draft[e]===r?"true":"false"} data-timeline-swatch=${r} ?disabled=${!s||this.busy} @click=${()=>this.pick(e,r)}></button>`)}
            <input type="color" .value=${t} aria-label=${`${w[e]}: ${u("צבע מותאם")}`} data-timeline-custom ?disabled=${!s||this.busy} @change=${r=>this.pick(e,r.target.value.toLowerCase())} />
          </span>
          ${a.length?o`<span class="warn" role="note" data-timeline-warning>${u("דומה ל{names}",{names:a.join(", ")})}</span>`:c}
        </div>`})}
      <h4>${u("תצוגה")}</h4>
      ${["helper_line","diagnostics"].map(e=>o`<div class="row" data-playback-display=${e}>
          <span class="name"><span class="lbl">${z[e]}</span></span>
          <sw-segmented radio size="sm" label=${z[e]} value=${this.display[e]} ?disabled=${!s||this.busy}
            @change=${t=>this.setDisplay(e,t.detail.value)}
            .options=${Y.map(t=>({value:t,label:H[t],attrs:{"data-visibility":t}}))}></sw-segmented>
        </div>`)}
      ${s?o`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-timeline-save ?disabled=${!this.dirty||this.busy} @click=${()=>void this.save()}>${u("שמור")}</sw-button>
            <sw-button variant="ghost" size="sm" data-timeline-reset ?disabled=${this.atDefaults||this.busy} @click=${()=>this.reset()}>${u("איפוס לברירת מחדל")}</sw-button>
            ${this.message?o`<span class="ok" role="status" data-timeline-message>${this.message}</span>`:c}
            ${this.error?o`<span class="err" role="alert">${this.error}</span>`:c}
          </div>`:c}
    </sw-card>`}};p.styles=[x`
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
  `,X];b([d()],p.prototype,"draft",2);b([d()],p.prototype,"display",2);b([d()],p.prototype,"canEdit",2);b([d()],p.prototype,"busy",2);b([d()],p.prototype,"message",2);b([d()],p.prototype,"error",2);p=b([C("system-timeline-colors")],p);const as=(s=!1)=>K(`system/video-services/webrtc-reach${s?"?fresh=true":""}`);function rs(s){return s==="outside_ok"||s==="outside_relay"?"live":s==="outside_failing"?"error":s==="inside_only"?"stale":"neutral"}function is(s){switch(s){case"outside_relay":return i("נגיש מבחוץ (דרך ממסר)");case"outside_ok":return i("נגיש מבחוץ");case"outside_failing":return i("מבחוץ לא מתחבר");case"inside_only":return i("רק בתוך רשת האתר");default:return i("עוד לא ידוע")}}function os(s){const e=String(s.listen_port);switch(s.verdict){case"outside_relay":return i("וידאו חי ב־WebRTC מגיע גם לצופים מחוץ לאתר דרך שרת ממסר (TURN), בלי הפניית שער בנתב.");case"outside_ok":return i("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, כך ש־WebRTC אמור לעבוד גם מחוץ לאתר - בתנאי שהשער הזה מופנה בנתב.",{port:e});case"outside_failing":return i("שירות הווידאו מפרסם כתובת ציבורית בשער {port}, אבל צופים מחוץ לאתר לא הצליחו להתחבר ב־WebRTC ועברו ל־MSE. כנראה השער לא מופנה בנתב.",{port:e});case"inside_only":return i("WebRTC עובד רק בתוך רשת האתר. צופים מחוץ לאתר מקבלים את הווידאו ב־MSE - הוא עובד, עם השהיה מעט גדולה יותר.");default:return i("עוד אין מספיק מידע. פתחו מצלמה אחת בשידור חי ובדקו שוב.")}}function ls(s,e){const t=String(e);switch(s){case"forward_port":return i("להפנות בנתב את שער {port} (TCP וגם UDP) לשרת שעליו המערכת רצה.",{port:t});case"add_candidate":return i("להוסיף לתצורת go2rtc, בסעיף webrtc, את השורה candidates: [stun:{port}] - כך go2rtc מפרסם את הכתובת הציבורית בשער הקבוע.",{port:t});case"turn_relay":return i("או: להשתמש בשרת ממסר (TURN) - אז אין צורך בהפניית שער.");case"check_forward":return i("לוודא שבנתב שער {port} (TCP וגם UDP) מופנה לשרת שעליו המערכת רצה.",{port:t});default:return i("לפתוח מצלמה בשידור חי ולבדוק שוב.")}}function ns(s,e){switch(s){case"private":return i("כתובות ברשת המקומית");case"cgnat_vpn":return i("כתובות VPN או רשת ספק משותפת");case"mdns":return i("שמות מקומיים");case"relay":return i("שרת ממסר (TURN)");case"public_fixed":return i("כתובת ציבורית בשער {port}",{port:String(e)});default:return i("כתובת ציבורית בשער אקראי (לא נגישה מבחוץ)")}}function cs(s){return s==="public_fixed"||s==="relay"}function ds(s){switch(s.config.state){case"read":return s.config.webrtc_section?i("תצורת go2rtc נקראה (קריאה בלבד): {candidates} כתובות מוגדרות לפרסום, {servers} שרתי ICE.",{candidates:String(s.config.candidates),servers:String(s.config.ice_servers)}):i("תצורת go2rtc נקראה (קריאה בלבד): אין בה סעיף webrtc - go2rtc מפרסם רק את הכתובות שהוא מוצא בעצמו.");case"no_file":return i("ל־go2rtc אין קובץ תצורה שאפשר לקרוא; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"forbidden":return i("go2rtc סירב לקריאת התצורה; הבדיקה נשענת על החיבורים האחרונים בלבד.");case"not_configured":return i("כתובת שירות הווידאו לא הוגדרה.");default:return i("לא ניתן היה לקרוא את תצורת go2rtc כרגע.")}}function ps(s){const{remote:e,local:t}=s.observed.ice_timeouts;if(!e&&!t)return"";const a=i("ב־24 השעות האחרונות נגנים עברו ל־MSE כי WebRTC לא התחבר: {remote} פעמים בגישה מרחוק, {local} פעמים בממשק הרגיל.",{remote:String(e),local:String(t)});return s.notes.includes("single_viewer_ice_timeout")?`${a} ${i("הדיווח הגיע מצופה אחד בלבד - זה לא מספיק כדי לקבוע שהשער לא מופנה.")}`:a}var hs=Object.defineProperty,us=Object.getOwnPropertyDescriptor,$=(s,e,t,a)=>{for(var r=a>1?void 0:a?us(e,t):e,l=s.length-1,n;l>=0;l--)(n=s[l])&&(r=(a?n(e,t,r):n(r))||r);return a&&r&&hs(e,t,r),r};const fs=["public_fixed","relay","public_random","cgnat_vpn","private","mdns"];let m=class extends T{constructor(){super(...arguments),this.view=null,this.loading=!1,this.error=""}connectedCallback(){super.connectedCallback(),!this.view&&!this.loading&&this.load(!1)}async load(s){this.loading=!0,this.error="";try{this.view=await as(s)}catch(e){this.error=L(e)}finally{this.loading=!1}}render(){const s=this.view,e=s?fs.filter(a=>(s.observed.classes[a]??0)>0||s.configured_classes.includes(a)):[],t=s?ps(s):"";return o`<div data-webrtc-reach=${s?.verdict??""}>
      <div class="head">
        <span class="title">${y("WebRTC מחוץ לאתר")}${s?o`<sw-badge kind=${rs(s.verdict)} label=${is(s.verdict)} data-reach-verdict></sw-badge>`:c}</span>
        <sw-button size="sm" icon="refresh" ?disabled=${this.loading} data-reach-refresh @click=${()=>this.load(!0)}>${y("בדיקה מחדש")}</sw-button>
      </div>
      ${s?o`<div class="text" data-reach-text>${os(s)}</div>
            ${e.length?o`<div class="muted">${y("מה שירות הווידאו מציע לדפדפן (סוגי כתובות בלבד):")}</div>
                  <div class="classes" data-reach-classes>${e.map(a=>o`<span class="cls" data-reach-class=${a} ?data-outside=${cs(a)}>${ns(a,s.listen_port)}</span>`)}</div>`:c}
            ${t?o`<div class="muted" data-reach-fallbacks>${t}</div>`:c}
            <div class="muted" data-reach-config>${ds(s)}</div>
            ${s.steps.length?o`<ol data-reach-steps>${s.steps.map(a=>o`<li data-reach-step=${a}>${ls(a,s.listen_port)}</li>`)}</ol>`:c}`:this.loading?o`<div class="muted">${y("בודק…")}</div>`:c}
      ${this.error?o`<div class="err" data-reach-error>${this.error}</div>`:c}
    </div>`}};m.styles=x`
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
  `;$([d()],m.prototype,"view",2);$([d()],m.prototype,"loading",2);$([d()],m.prototype,"error",2);m=$([C("sw-webrtc-reach")],m);
