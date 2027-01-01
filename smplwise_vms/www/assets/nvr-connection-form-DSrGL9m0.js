import{n as O,E as $,o as d,a as P,bA as R,A as n,b as o,q as E,dE as C,z as w,b3 as s,u as st,a_ as K,pi as Z,jk as z,js as rt,pj as J,b0 as at,b2 as it,a$ as ot,b1 as nt,N as A,T as D,pk as dt,c as g,pl as lt,eI as ct,pm as pt,pn as k,po as ht,pp as ut,ap as vt,pq as ft}from"./index-BnthiMMC.js";import{e as wt,f as mt,g as j,F as bt,h as gt,i as $t}from"./frigate-ql1Kd_tZ.js";import{a as _t,d as yt}from"./frigate-control-CjwmLfQK.js";import{P as S,b as xt,d as kt,r as Tt,e as Rt,t as St,f as Nt,g as Ot,h as Pt}from"./recorders-BweYf0iG.js";import{W as B,w as Et,a as Vt,b as It,c as Lt}from"./nvr-h264-preset-DGstRXtq.js";import"./recorder-push-apply-D40QmCsL.js";import{c as zt}from"./architect-request-DGudaYuK.js";import{m as Ht,p as Ct}from"./nvr-push-setup-logic-B79Y54hZ.js";import{R as Ft}from"./read-back-XM9W5SwR.js";import{a as T,c as q}from"./confirm-words-Dd8AxiDE.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-KPRejcfV.js";import"./system-admin-CruOVBmz.js";var At=Object.defineProperty,Dt=Object.getOwnPropertyDescriptor,_=(t,e,r,i)=>{for(var a=i>1?void 0:i?Dt(e,r):e,p=t.length-1,h;p>=0;p--)(h=t[p])&&(a=(i?h(e,r,a):h(a))||a);return i&&a&&At(e,r,a),a};let m=class extends P{constructor(){super(...arguments),this.caps=null,this.recorderId="",this.loaded=null,this.failed=!1,this.writesOn=!1,this.onPolicy=t=>{this.writesOn=t.detail.anyOn}}connectedCallback(){super.connectedCallback(),this.recorderId&&!this.caps&&this.load(),document.addEventListener("frigate-control-policy",this.onPolicy),this.recorderId&&!this.caps&&_t(this.recorderId).then(t=>this.writesOn=yt(t)).catch(()=>{})}disconnectedCallback(){document.removeEventListener("frigate-control-policy",this.onPolicy),super.disconnectedCallback()}async load(){try{this.loaded=await wt(this.recorderId),this.failed=!1}catch{this.failed=!0}}render(){const t=this.caps??this.loaded,e=R.frigate.summary;if(!t)return this.failed?o`<div class="note" data-frigate-summary-failed><sw-icon name="info" size="14"></sw-icon><span>${e.unavailable}</span></div>`:n;const r=t.features,i=r?bt.filter(a=>gt.includes(a)||a in r):[];return o`<div class="box" data-frigate-summary>
      <h4>${e.title}</h4>
      <dl>
        ${mt(t).map(a=>o`<dt>${a.label}</dt><dd data-frigate-row=${a.key} class=${a.key==="version"?"ltr":""}>${a.value}</dd>`)}
      </dl>
      ${r?o`<div>
        <h4>${e.features}</h4>
        <ul class="feats" data-frigate-features>
          ${i.map(a=>{const p=r[a]===!0;return o`<li class="feat" data-feature=${a} data-on=${String(p)} aria-label=${`${j(a)}: ${p?e.on:e.off}`}><sw-icon name=${p?"check":"close"} size="12"></sw-icon>${j(a)}</li>`})}
        </ul>
      </div>`:o`<div class="note" data-frigate-more-after-save><sw-icon name="info" size="14"></sw-icon><span>${e.moreAfterSave}</span></div>`}
      <div class="note" data-frigate-readonly><sw-icon name="info" size="14"></sw-icon><span>${this.writesOn?R.frigate.control.settings.summaryWrites:e.readOnly}${t.restream?"":` ${e.stillOnly}`}</span></div>
    </div>`}};m.styles=O`
    :host {
      display: block;
    }
    .box {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      padding: var(--sw-s-3);
      display: grid;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    h4 {
      margin: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    dl {
      margin: 0;
      display: grid;
      grid-template-columns: max-content 1fr;
      gap: var(--sw-s-1) var(--sw-s-3);
    }
    dt {
      color: var(--sw-text-2);
    }
    dd {
      margin: 0;
      color: var(--sw-text);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    dd.ltr {
      direction: ltr;
      text-align: start;
    }
    .feats {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .feat {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .feat[data-on='true'] {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      display: flex;
      gap: var(--sw-s-1h);
      align-items: flex-start;
    }
    .note sw-icon {
      flex: none;
      margin-block-start: 1px;
    }
  `;_([$({attribute:!1})],m.prototype,"caps",2);_([$({attribute:"recorder-id"})],m.prototype,"recorderId",2);_([d()],m.prototype,"loaded",2);_([d()],m.prototype,"failed",2);_([d()],m.prototype,"writesOn",2);m=_([E("frigate-summary")],m);var jt=Object.defineProperty,Bt=Object.getOwnPropertyDescriptor,y=(t,e,r,i)=>{for(var a=i>1?void 0:i?Bt(e,r):e,p=t.length-1,h;p>=0;p--)(h=t[p])&&(a=(i?h(e,r,a):h(a))||a);return i&&a&&jt(e,r,a),a};const qt=t=>{const e=new Date(t);return Number.isNaN(e.getTime())?t:e.toLocaleString(st(),{dateStyle:"short",timeStyle:"short"})};let b=class extends P{constructor(){super(...arguments),this.recorderId=S,this.view=null,this.busy=!1,this.confirmOpen=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}updated(t){t.has("recorderId")&&t.get("recorderId")!==void 0&&this.load()}async load(){try{this.view=await xt(this.recorderId),this.error=""}catch{this.view=null,this.error=""}}async apply(t){this.busy=!0,this.error="";try{this.view=await kt(this.recorderId,t,t),this.confirmOpen=!1,this.dispatchEvent(new CustomEvent("writes-changed",{detail:{recorderId:this.recorderId,enabled:this.view.enabled},bubbles:!0,composed:!0}))}catch(e){this.error=w(e)}finally{this.busy=!1}}onToggle(t){const e=t.detail.checked,r=this.view;r&&(t.target.checked=r.enabled,e!==r.enabled&&(e?this.confirmOpen=!0:this.apply(!1)))}render(){const t=this.view;return!t||!t.supported?n:o`<div class="row" data-nvr-writes data-enabled=${t.enabled?"true":"false"}>
        <div class="txt">
          <span class="label">${B}</span>
          <span class="status" data-nvr-writes-status>${Et(t,qt)}</span>
          ${t.can_change?n:o`<span class="status" data-nvr-writes-readonly>${s("נדרשת הרשאת שינוי הגדרות NVR")}</span>`}
        </div>
        <sw-toggle label=${B} .labelHidden=${!0} data-nvr-writes-toggle .checked=${t.enabled} ?disabled=${!t.can_change||this.busy} @change=${e=>this.onToggle(e)}></sw-toggle>
      </div>
      ${this.error?o`<p class="err" role="alert" data-nvr-writes-error>${this.error}</p>`:n}
      ${this.confirmOpen?o`<sw-dialog open heading=${Vt} data-nvr-writes-dialog ?locked=${this.busy} @close=${()=>this.confirmOpen=!1}>
            <ul class="points">${Lt.map(e=>o`<li>${e}</li>`)}</ul>
            <div slot="footer">
              <sw-button variant="primary" data-nvr-writes-confirm ?disabled=${this.busy} @click=${()=>void this.apply(!0)}>${this.busy?s("מפעיל…"):It}</sw-button>
              <sw-button variant="ghost" data-nvr-writes-cancel ?disabled=${this.busy} @click=${()=>this.confirmOpen=!1}>${s("ביטול")}</sw-button>
            </div>
          </sw-dialog>`:n}`}};b.styles=O`
    ${C}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 44px;
      padding-block: 8px;
      border-block-start: 1px solid var(--sw-border);
    }
    .txt {
      display: grid;
      gap: 2px;
      min-inline-size: 0;
    }
    .label {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .status {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    .err {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .points {
      margin: 0;
      padding-inline-start: 18px;
      display: grid;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
  `;y([$({attribute:"recorder-id"})],b.prototype,"recorderId",2);y([d()],b.prototype,"view",2);y([d()],b.prototype,"busy",2);y([d()],b.prototype,"confirmOpen",2);y([d()],b.prototype,"error",2);b=y([E("nvr-writes-switch")],b);var Ut=Object.defineProperty,Wt=Object.getOwnPropertyDescriptor,f=(t,e,r,i)=>{for(var a=i>1?void 0:i?Wt(e,r):e,p=t.length-1,h;p>=0;p--)(h=t[p])&&(a=(i?h(e,r,a):h(a))||a);return i&&a&&Ut(e,r,a),a};let v=class extends P{constructor(){super(...arguments),this.recorderId=S,this.view=null,this.busy=!1,this.error="",this.reveal=!1,this.copied="",this.help=!1,this.helpFailed=!1}updated(t){t.has("recorderId")&&t.get("recorderId")!==void 0&&(this.view=null,this.reveal=!1)}async load(){this.busy=!0,this.error="";try{this.view=await Tt(this.recorderId)}catch(t){this.error=w(t)}finally{this.busy=!1}}openHelp(){Z().then(t=>{this.helpFailed=!t,this.help=t})}async copy(t,e){this.copied=await zt(e)?t:""}row(t,e,r,i=!0,a=!0){return o`<div class="row" data-push-row=${t}><span class="k">${e}</span><span class="v"><span class=${a?"ltr mono":""}>${r}</span>
      ${i?o`<button type="button" class="linkbtn" data-push-copy=${t} @click=${()=>void this.copy(t,t==="path"?this.view.path:r)}>${this.copied===t?s("הועתק"):s("העתק")}</button>`:n}</span></div>`}render(){const t=this.view;return o`<div class="box" data-push-setup data-push-only=${t?.push_only?"true":"false"}>
      <div class="head"><span class="label">${s("יעד דחיפת התראות")}</span>
        <span class="acts"><button type="button" class="linkbtn" data-push-help-open aria-haspopup="dialog" @click=${()=>this.openHelp()}>${s("איך מגדירים?")}</button>
        ${t?n:z("recorder_push_key")?o`<span class="hint" data-push-local-only>${rt}</span>`:o`<sw-button size="sm" data-push-show ?disabled=${this.busy} @click=${()=>void this.load()}>${this.busy?s("קורא…"):s("הצג")}</sw-button>`}</span></div>
      ${this.helpFailed?J():n}
      <span class="hint">${t?.push_only?s("ה־NVR הזה שולח התראות רק בדחיפה. הקלידו את הערכים האלה בעמוד שרת ההתראות של ה־NVR."):s("הערכים לעמוד שרת ההתראות של ה־NVR, כשהאירועים מגיעים בדחיפה.")}</span>
      ${this.error?o`<p class="err" role="alert" data-push-error>${this.error}</p>`:n}
      ${t?o`
        ${this.row("switch",s("הפעלה"),s("מופעל"),!1,!1)}
        ${this.row("host",s("כתובת השרת"),t.host??"—",!!t.host)}
        ${this.row("port",s("פורט"),String(t.port))}
        <div class="row" data-push-row="path"><span class="k">${s("כתובת URL")}</span><span class="v"><span class="ltr mono">${this.reveal?t.path:Ht(t.path)}</span>
          <button type="button" class="linkbtn" data-push-reveal @click=${()=>this.reveal=!this.reveal}>${this.reveal?s("הסתר"):s("הצג")}</button>
          <button type="button" class="linkbtn" data-push-copy="path" @click=${()=>void this.copy("path",t.path)}>${this.copied==="path"?s("הועתק"):s("העתק")}</button></span></div>
        ${this.row("heartbeat",s("פעימת חיים"),s("מופעל, כל {n} שניות",{n:t.heartbeat_s}),!1,!1)}
        ${Ct(t).map(e=>o`<div class=${`note ${e.tone}`} role="note" data-push-note=${e.code}>${e.text}</div>`)}
        ${t.received?o`<span class="hint" data-push-received>${t.received.messages?s("התקבלו {n} הודעות מה־NVR",{n:t.received.messages}):s("עוד לא התקבלה הודעה מה־NVR")}</span>`:n}
        <recorder-push-apply recorder-id=${this.recorderId} .setup=${t} @push-recheck=${()=>void this.load()}></recorder-push-apply>
      `:n}
      ${this.help?o`<recorder-push-help open recorder-id=${this.recorderId} .setup=${t} @close=${()=>this.help=!1}></recorder-push-help>`:n}
    </div>`}};v.styles=O`
    ${C}
    .box {
      display: grid;
      gap: calc(var(--sw-s-1) * 1.5);
      padding-block: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      min-block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    }
    .acts {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .label {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-2);
      padding-block: calc(var(--sw-s-1) * 1.5);
      font-size: var(--sw-fs-sm);
    }
    .k {
      color: var(--sw-text-2);
    }
    .v {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
      overflow-wrap: anywhere;
      color: var(--sw-text);
    }
    .mono {
      font-family: var(--sw-font-mono, ui-monospace, monospace);
    }
    .linkbtn {
      background: none;
      border: 0;
      padding: var(--sw-s-1);
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      cursor: pointer;
    }
    /* REVIEW-2600C L6: "איך מגדירים?", "הצג" / "הסתר" and "העתק" are 44 px targets for a finger (the phone, a touch tablet) */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .note {
      font-size: var(--sw-fs-sm);
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
      color: var(--sw-text);
    }
    .note.warn {
      background: var(--sw-warning-bg, var(--sw-surface-2));
      color: var(--sw-warning-text);
    }
    .err {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
    ${K}
  `;f([$({attribute:"recorder-id"})],v.prototype,"recorderId",2);f([d()],v.prototype,"view",2);f([d()],v.prototype,"busy",2);f([d()],v.prototype,"error",2);f([d()],v.prototype,"reveal",2);f([d()],v.prototype,"copied",2);f([d()],v.prototype,"help",2);f([d()],v.prototype,"helpFailed",2);v=f([E("nvr-push-setup")],v);const V={"field.host":"כתובת","field.http_port":"פורט HTTP","field.rtsp_port":"פורט RTSP","field.username":"שם משתמש","field.password":"סיסמה","field.scheme":"חיבור","field.https_port":"פורט HTTPS","field.tls_mode":"תעודת HTTPS","field.tls_pin":"טביעת אצבע של התעודה (SHA-256)","field.tls_legacy":"תאימות TLS למכשיר ישן (רק עם נעיצת תעודה)","field.auth":"שיטת אימות","field.event_mode":"אירועים","field.time_basis":"זמני ההקלטות","field.poll_interval_s":"מרווח דגימה (שניות)","field.push_port":"פורט קבלת דחיפות","field.push_advertise_host":"כתובת התוסף כפי שה־NVR רואה אותה","field.push_advertise_port":"פורט התוסף כפי שה־NVR רואה אותו","field.push_auth":"אימות דחיפות","field.rtsp_style":"כתובת RTSP","field.go2rtc_source":"חיבור go2rtc לווידאו","field.backchannel":"דיבור דו-כיווני דרך המקליט","field.color_fix":"תיקון צבעים בזרם","field.suppress_insecure_warning":"להסתיר את אזהרת החיבור הלא מוצפן","field.suppress_tls_warning":"להסתיר את אזהרת התעודה","field.frigate.http_port":"פורט HTTPS (מאומת)","field.frigate.username":"שם משתמש (חשבון צופה)","field.frigate.poll_interval_s":"מרווח דגימת אירועים (שניות)","field.restream":"וידאו חי מהמקליט","field.restream_port":"פורט הווידאו החי (RTSP, ברירת מחדל 8554)","field.restream_auth":"התחברות לווידאו החי","opt.scheme.https":"HTTPS (מוצפן)","opt.tls_mode.pin":"נעיצת תעודת המכשיר","opt.tls_mode.verify":"אימות רגיל","opt.tls_mode.trust":"לסמוך על כל תעודה","opt.auth._":"אוטומטי","opt.event_mode.poll":"דגימה כל 2 שניות","opt.event_mode.push":"דחיפה מהמכשיר","opt.time_basis.device":"לפי שעון המכשיר","opt.time_basis.iana":"תמיד שעון ישראל","opt.push_auth.token":"מפתח בנתיב","opt.push_auth.address":"לפי כתובת המכשיר","opt.push_auth.token_and_address":"מפתח וכתובת","opt.rtsp_style._":"לפי המכשיר","opt.go2rtc_source.ffmpeg":"דרך ffmpeg (מומלץ למכשיר הזה)","opt.go2rtc_source.rtsp":"RTSP ישיר","opt.color_fix.auto":"אוטומטי (מומלץ)","opt.color_fix.on":"מופעל","opt.color_fix.off":"כבוי","opt.restream.auto":"כשהמקליט מפרסם אותו","opt.restream.off":"כבוי - תמונות מתעדכנות בלבד","opt.restream_auth.none":"ללא","opt.restream_auth.account":"עם שם המשתמש והסיסמה של החיבור","vendor.none":"ללא NVR"},Q=at("en","i18n/nvr-fields","en"),Mt={he:V,en:Q};function I(){return nt(["en"])}const N=t=>Object.prototype.hasOwnProperty.call(V,t);function F(t,e,r=I()){return ot(Mt[r][t]??V[t]??t,e)}function Xt(t,e){const r=`field.${t}.${e}`;if(N(r))return r;const i=`field.${e}`;return N(i)?i:null}function Yt(t,e){const r=`opt.${t}.${e===""?"_":e}`;return N(r)?r:null}function U(t,e,r=I()){const i=Xt(t,e.key);return i?F(i,void 0,r):e.label}function Gt(t,e,r,i=I()){const a=Yt(t,e);return a?F(a,void 0,i):r}function W(t,e,r=I()){const i=`vendor.${t}`;return N(i)?F(i,void 0,r):e}it("i18n/nvr-fields",{he:V,en:Q});const H={source_forbidden:s("שם משתמש או סיסמה שגויים"),source_unavailable:s("לא ניתן להתחבר"),timeout:s("לא ניתן להתחבר"),source_error:s("לא ניתן להתחבר"),host_refused:s("כתובת לא מותרת"),port_refused:s("פורט לא מותר"),username_invalid:s("שם משתמש לא תקין"),password_required:s("יש להזין את הסיסמה מחדש"),tls_pin_mismatch:s("תעודת ה־NVR אינה התעודה שננעצה"),tls_pin_required:s("יש לנעוץ את תעודת ה־NVR לפני השמירה"),auth_scheme_unsupported:s("שיטת האימות של ה־NVR אינה נתמכת"),auth_downgrade_refused:s("ה־NVR ביקש שיטת אימות חלשה מבעבר. בחרו את שיטת האימות במפורש")},M={name_not_resolved:s("שם המארח של ה־NVR אינו מוכר ברשת. בדקו את הכתובת או הזינו כתובת IP."),name_lookup_timeout:s("תרגום שם המארח של ה־NVR לא הסתיים בזמן. נסו שוב או הזינו כתובת IP."),host_unreachable:s("ה־NVR אינו נגיש ברשת. בדקו שהוא דולק, מחובר לרשת ושהכתובת נכונה."),port_closed:s("פורט ה־HTTP של ה־NVR סגור. בדקו את מספר הפורט בהגדרות הרשת של ה־NVR."),https_port_closed:s("פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP."),tls_handshake_failed:s("ה־NVR עונה בפורט ה־HTTPS אבל לא ב־HTTPS. הפעילו HTTPS ב־NVR, בדקו את מספר הפורט, או עברו ל־HTTP."),tls_protocol_too_old:s("ה־HTTPS של ה־NVR משתמש בגרסת TLS ישנה מ־1.2, והמערכת אינה מתחברת בה. עדכנו את קושחת ה־NVR או הפעילו בו TLS 1.2, או עברו ל־HTTP."),tls_legacy_renegotiation:s("ה־HTTPS של ה־NVR ישן ואינו תומך בחידוש חיבור מאובטח. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב."),tls_weak_crypto:s("ה־HTTPS של ה־NVR משתמש בהצפנה חלשה שהמערכת דוחה כברירת מחדל. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב."),tls_certificate_untrusted:s("תעודת ה־HTTPS של ה־NVR אינה מאושרת. בחרו נעיצת תעודה ובדקו שוב."),connect_timeout:s("ה־NVR לא ענה בזמן. בדקו את הכתובת, את הפורט ושה־NVR נגיש מהשרת."),vendor_auth_unsupported:s("ה־NVR משתמש בשיטת אימות של היצרן שהמערכת עדיין לא תומכת בה, ולכן הכניסה נדחתה. בממשק הווב של ה־NVR שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic), ועדיף להפעיל גם HTTPS, ואז בדקו שוב."),credentials_refused:s("ה־NVR דחה את שם המשתמש או הסיסמה. בדקו אותם ונסו שוב."),permission_denied:s("למשתמש הזה אין הרשאה לשרת ה־API של ה־NVR. תנו לו הרשאה או השתמשו במשתמש מנהל."),account_locked:s("המשתמש ננעל ב־NVR אחרי ניסיונות כניסה כושלים. המתינו לשחרור הנעילה ונסו שוב.")},Kt=new Set(["vendor_auth_unsupported"]),X={heading:s("ה־NVR דורש שיטת אימות של היצרן שהמערכת עדיין לא תומכת בה"),steps:[s("היכנסו לממשק הווב של ה־NVR."),s("שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic)."),s("מומלץ: הפעילו ב־NVR גם HTTPS, ובחרו כאן חיבור HTTPS עם נעיצת תעודה."),s("חזרו לכאן ולחצו „בדוק חיבור”.")]},Zt=s("הכניסה נדחתה: ה־NVR מבקש אימות של היצרן (AuthVersion 1.1)"),Jt=s("חיבור בתאימות TLS למכשיר ישן (TLS 1.2, עם נעיצת התעודה) מצליח."),Qt=s("הפעל תאימות ונעץ את התעודה");function tt(t){return t&&Object.prototype.hasOwnProperty.call(M,t)?M[t]:null}function te(t){return t.tls_error&&/^[A-Z0-9_]{1,64}$/.test(t.tls_error)?`TLS: ${t.tls_error}`:""}function ee(t){return t.ok?[s("מחובר"),t.model,t.channels!=null?s("{n} ערוצים",{n:t.channels}):null].filter(Boolean).join(" · "):t.code==="nvr_not_supported"?`${s("גרסת Frigate {version} אינה נתמכת",{version:t.firmware??""})}${t.min_version?` ${s("(נדרשת {version} ומעלה)",{version:t.min_version})}`:""}`.replace("  "," "):t.reason==="vendor_auth_unsupported"?Zt:tt(t.reason)??H[t.code]??s("לא ניתן להתחבר")}const se={https_port:"443"};var re=Object.defineProperty,ae=Object.getOwnPropertyDescriptor,c=(t,e,r,i)=>{for(var a=i>1?void 0:i?ae(e,r):e,p=t.length-1,h;p>=0;p--)(h=t[p])&&(a=(i?h(e,r,a):h(a))||a);return i&&a&&re(e,r,a),a};const Y=new Set(["host","http_port","rtsp_port","username","password"]),L={vendor:"",host:"",http_port:"",rtsp_port:"",username:"",password:"",extra:{}},G={basic_over_http:s("הסיסמה נשלחת בלי הצפנה (Basic על HTTP). מומלץ לבחור HTTPS."),tls_trust_any:s("תעודת ה־HTTPS אינה נבדקת. מומלץ לנעוץ את תעודת המכשיר."),vendor_auth_version:s("המכשיר מבקש גרסת אימות של היצרן שאינה נתמכת. אם הכניסה נכשלת, החליפו בשרת ה־API של המכשיר את סוג ההצפנה."),events_push_only:s("ה־NVR הזה שולח התראות רק בדחיפה. אחרי השמירה הגדירו בו את יעד הדחיפה שמוצג כאן, ובחרו „אירועים: דחיפה מהמכשיר”.")},ie=new Set(["host_refused","host_invalid","port_refused","port_invalid","username_invalid","username_required","password_required"]),oe=new Set(["source_unavailable","timeout"]);let l=class extends P{constructor(){super(...arguments),this.context="settings",this.recorderId=S,this.prefill=null,this.addName="",this.loadState="loading",this.loadError="",this.view=null,this.vendors=[],this.draft={...L},this.editing=!1,this.changePassword=!1,this.busy="",this.msg=null,this.testLine=null,this.offerUntested=!1,this.untestedOpen=!1,this.removeOpen=!1,this.word="",this.lockedByServer=!1,this.stale=!1,this.gone=!1,this.invalidField="",this.lastTest=null,this.dismissed=[],this.advancedOpen=!1,this.pushHelp=!1,this.pushHelpFailed=!1,this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate(),this.back=new Ft(this,()=>this.load())}get btn(){return this.mq.matches?"lg":"sm"}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq),A()&&D("system.configure")&&!z("recorder_connection")&&this.load()}async load(){this.view||(this.loadState="loading");try{const[t,e]=await Promise.all([dt(),this.loadView()]);return this.vendors=t,this.view=e,this.gone=!1,this.loadError="",this.lockedByServer=!1,this.stale=!1,this.invalidField="",this.loadState="ready",this.editing=this.context!=="settings"||!e.vendor||e.state==="not_chosen"||e.state==="unreadable"||e.state==="refused",this.seed(),this.back.landed(),""}catch(t){return this.loadError=w(t),this.gone=!!this.view&&!this.primary&&t instanceof g&&t.status===404,this.gone?(this.back.landed(),""):(this.loadState=this.view?"ready":"error",this.loadError)}}async reload(){(await this.load()||this.gone)&&(this.msg={tone:"err",text:this.loadError})}get primary(){return this.context!=="add"&&this.recorderId===S}loadView(){return this.context==="add"?Promise.resolve({vendor:null,host:null,http_port:null,rtsp_port:null,username:null,user:null,extra:{},has_password:!1,state:"not_chosen",source:null,revision:0,updated_at:null,updated_by:null,pending_restart:!1,legacy_options_differ:!1,in_addon:!1,restart:"manual",cameras:0,vendor_locked:!1}):this.primary?lt():Rt(this.recorderId)}seed(){const t=this.view,e=t?.vendor&&this.vendors.some(i=>i.id===t.vendor);this.draft=e&&t?{vendor:String(t.vendor),host:t.host??"",http_port:t.http_port?String(t.http_port):"",rtsp_port:t.rtsp_port?String(t.rtsp_port):"",username:t.username??"",password:"",extra:{...t.extra??{}}}:{...L,extra:{}},this.changePassword=!1,this.testLine=null,this.offerUntested=!1;const r=this.context==="add"?this.prefill:null;r&&(this.draft={...this.draft,host:r.host,http_port:r.http_port?String(r.http_port):""},r.vendor&&this.chooseVendor(r.vendor),this.addName=r.name??"")}get spec(){return this.vendors.find(t=>t.id===this.draft.vendor)}label(t){if(!t)return"—";const e=this.vendors.find(r=>r.id===t);return e?W(e.id,e.label):t}setDraft(t){this.draft={...this.draft,...t},this.testLine=null,this.offerUntested=!1,this.msg=null,this.invalidField="",this.lastTest=null}fieldError(t){if(!(t instanceof g)||!ie.has(t.code))return null;const e=ct(t)[0]??"";return t.code==="password_required"&&(this.changePassword=!0,this.draft={...this.draft,password:""}),this.invalidField=e,H[t.code]??w(t)}isStale(t){return t instanceof g&&(t.code==="stale"||t.code==="revision_required")}chooseVendor(t){const e=this.vendors.find(a=>a.id===t);if(!e||e.status!=="available")return;const r=this.draft,i={...r.extra};for(const a of e.fields)a.kind==="select"&&i[a.key]===void 0&&a.options?.length&&(i[a.key]=a.options[0][0]);this.setDraft({vendor:t,http_port:r.http_port||(e.default_ports.http_port?String(e.default_ports.http_port):""),rtsp_port:r.rtsp_port||(e.default_ports.rtsp_port?String(e.default_ports.rtsp_port):""),extra:i})}get keepsStoredPassword(){const t=this.view;if(!t?.has_password||t.vendor!==this.draft.vendor||this.changePassword)return!1;const e=this.draft;return e.host.trim()===(t.host??"")&&e.http_port.trim()===String(t.http_port??"")&&e.rtsp_port.trim()===String(t.rtsp_port??"")}body(){const t=this.draft;if(t.vendor==="none")return{vendor:"none"};const e={};for(const i of this.spec?.fields??[]){if(Y.has(i.key))continue;const a=t.extra[i.key];a!==void 0&&a!==""&&(e[i.key]=a)}const r=i=>i.trim()===""?null:Number(i);return{vendor:t.vendor,host:t.host.trim(),http_port:r(t.http_port),rtsp_port:r(t.rtsp_port),username:t.username.trim(),...t.password?{password:t.password}:{},...Object.keys(e).length?{extra:e}:{}}}get complete(){const t=this.draft;if(!t.vendor||this.context==="add"&&(!this.addName.trim()||t.vendor==="none"))return!1;if(t.vendor==="none")return!0;for(const e of this.spec?.fields??[])if(e.required)if(e.key==="password"){if(!t.password&&!this.keepsStoredPassword)return!1}else{if(e.key==="host"&&!t.host.trim())return!1;if(e.key==="username"&&!t.username.trim())return!1;if(!Y.has(e.key)&&(t.extra[e.key]===void 0||t.extra[e.key]===""))return!1}return!0}testText(t){return ee(t)}async runTest(){if(!(this.busy||!this.complete||this.draft.vendor==="none")){this.busy="test",this.msg=null,this.offerUntested=!1;try{const t={...this.body(),use_stored_password:this.keepsStoredPassword},e=this.primary||this.context==="add"?await pt(this.context==="add"?{...t,use_stored_password:!1}:t):await St(this.recorderId,t);this.testLine={ok:e.ok,text:this.testText(e)},this.offerUntested=!e.ok&&oe.has(e.code),this.lastTest=e}catch(t){const e=t instanceof g?t.code:"";this.testLine={ok:!1,text:this.fieldError(t)??H[e]??w(t)}}finally{this.busy=""}}}async save(t=!1){if(!(this.busy||!this.complete)&&!(t&&!T("nvr_save_untested",this.word))){this.busy="save",this.msg=null,this.testLine=null;try{const e=t?{save_untested:!0,confirm_text:this.word.trim()}:{};if(this.context==="add"){const a=await Nt({...this.body(),name:this.addName.trim(),...e});this.untestedOpen=!1,this.word="",this.draft={...L,extra:{}},this.addName="",this.msg={tone:"ok",text:a.untested?s("נוסף בלי בדיקת חיבור"):[s("נוסף"),a.device?.model].filter(Boolean).join(" · ")},k(!0),this.dispatchEvent(new CustomEvent("nvr-recorder-added",{bubbles:!0,composed:!0,detail:a}));return}const r={...this.body(),if_revision:this.view?.revision??0,...e},i=this.primary?await ht(r):await Ot(this.recorderId,r);if(i.new_recorder){this.untestedOpen=!1,this.word="",this.seed(),k(!0),await this.back.confirm(()=>{this.msg={tone:"ok",text:s("נשמר כ־NVR חדש")},this.dispatchEvent(new CustomEvent("nvr-connection-saved",{bubbles:!0,composed:!0,detail:i}))});return}this.view=i,this.editing=this.context==="wizard",this.untestedOpen=!1,this.word="",this.seed(),this.msg={tone:"ok",text:i.vendor==="none"?s("נשמר: ללא NVR"):i.untested?s("נשמר בלי בדיקת חיבור"):[s("החיבור נבדק ונשמר"),i.device?.model,i.device?.channels!=null?s("{n} ערוצים",{n:i.device.channels}):null].filter(Boolean).join(" · ")},k(!0),this.dispatchEvent(new CustomEvent("nvr-connection-saved",{bubbles:!0,composed:!0,detail:i}))}catch(e){this.untestedOpen=!1,this.word="";const r=this.fieldError(e);if(this.isStale(e))this.msg={tone:"err",text:w(e)},this.stale=!0;else if(r)this.msg={tone:"err",text:r};else{e instanceof g&&e.code==="remove_first"&&(this.lockedByServer=!0);const i=e instanceof g?e.body.details?.reason:void 0,a=typeof i=="string"?tt(i):null;this.msg={tone:"err",text:a??w(e)},this.offerUntested=e instanceof g&&e.body.details?.can_save_untested===!0}}finally{this.busy=""}}}async removeNvr(){if(!(this.busy||!T("nvr_remove",this.word))){this.busy="remove",this.msg=null;try{this.primary?await ut(this.word.trim(),this.view?.revision??0):await Pt(this.recorderId,this.word.trim(),this.view?.revision??0),this.removeOpen=!1,this.word="",k(!0),await this.back.confirm(()=>{this.msg={tone:"ok",text:s("ה־NVR הוסר")},this.dispatchEvent(new CustomEvent("nvr-connection-removed",{bubbles:!0,composed:!0}))},()=>this.gone||!this.view?.vendor||this.view.vendor==="none")}catch(t){this.removeOpen=!1,this.msg={tone:"err",text:w(t)},this.isStale(t)&&(this.stale=!0)}finally{this.busy=""}}}msgLine(t){return o`<div class=${`line ${t.tone}`} role=${t.tone==="err"?"alert":"status"} data-conn-msg>${t.text}</div>`}cancelEdit(){this.editing=!1,this.seed(),this.msg=null}summary(t){const e=t.vendor==="none",r=[[s("סוג"),e?s("ללא NVR"):this.label(t.vendor)]];return e||(r.push([s("כתובת · פורט HTTP · RTSP"),o`<span class="ltr">${t.host??"—"} · ${t.http_port??"—"} · ${t.rtsp_port??"—"}</span>`]),r.push([s("משתמש"),t.state==="unreadable"?s("יש להזין סיסמה מחדש"):o`<span class="ltr">${t.username??"—"}</span> · ${t.has_password?s("הוגדרה סיסמה"):s("חסרה סיסמה")}`,t.has_password?"ok":"warn"])),o`<div data-conn-summary>${r.map(([i,a,p])=>o`<div class="row"><span>${i}</span><span class=${`val ${p??""}`}>${a}</span></div>`)}</div>`}field(t){const e=this.draft,r=t.key;if(r==="password")return this.passwordField(t);const i=U(e.vendor,t);if(t.kind==="select"){const u=String(e.extra[r]??t.options?.[0]?.[0]??"");return o`<sw-field label=${i}><select data-conn-field=${r} @change=${x=>this.setDraft({extra:{...e.extra,[r]:x.target.value}})}>
        ${(t.options??[]).map(([x,et])=>o`<option value=${x} ?selected=${x===u}>${Gt(r,x,et)}</option>`)}
      </select>${r==="event_mode"&&e.vendor==="provision_isr"&&this.context!=="add"?o`<button type="button" slot="message" class="linkbtn helplink" data-conn-push-help aria-haspopup="dialog" @click=${()=>this.openPushHelp()}>${s("איך מגדירים?")}</button>${this.pushHelpFailed?o`<div slot="message">${J()}</div>`:n}`:n}</sw-field>`}if(t.kind==="bool")return o`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${i} data-conn-field=${r} .checked=${e.extra[r]===!0} @change=${u=>this.setDraft({extra:{...e.extra,[r]:vt(u)}})}></sw-toggle>${i}</label>`;const a=t.kind==="port",p=r==="host"?e.host:r==="http_port"?e.http_port:r==="rtsp_port"?e.rtsp_port:r==="username"?e.username:String(e.extra[r]??""),h=u=>this.setDraft(r==="host"?{host:u}:r==="http_port"?{http_port:u}:r==="rtsp_port"?{rtsp_port:u}:r==="username"?{username:u}:{extra:{...e.extra,[r]:u}});return o`<sw-field label=${i}><input data-ltr data-conn-field=${r} aria-invalid=${this.invalidField===r?"true":"false"} type=${a?"number":"text"} inputmode=${a?"numeric":"text"} placeholder=${se[r]??""} autocomplete="off" autocapitalize="off" spellcheck="false" .value=${p} @input=${u=>h(u.target.value)} /></sw-field>`}openPushHelp(){Z().then(t=>{this.pushHelpFailed=!t,this.pushHelp=t})}passwordField(t){const e=U(this.draft.vendor,t);return this.keepsStoredPassword?o`<div class="pwset" data-conn-password-set><span>${e}:${s("הוגדרה סיסמה")}</span><button type="button" class="linkbtn" data-conn-password-change @click=${()=>this.changePassword=!0}>${s("שנה")}</button></div>`:o`<sw-field label=${e}><input type="password" data-ltr data-conn-field="password" data-conn-password aria-invalid=${this.invalidField==="password"?"true":"false"} autocomplete="new-password" .value=${this.draft.password} @input=${r=>this.setDraft({password:r.target.value})} /></sw-field>`}visibleFields(t){const e=this.draft.extra.scheme==="https";return t.fields.filter(r=>e||!["https_port","tls_mode","tls_pin","tls_legacy","suppress_tls_warning"].includes(r.key))}enableTlsCompat(t){this.setDraft({extra:{...this.draft.extra,tls_mode:"pin",tls_pin:t,tls_legacy:!0}}),this.advancedOpen=!0}outcomeBox(){const t=this.lastTest;return!t||t.ok||!t.reason||!Kt.has(t.reason)?n:o`<div class="note alertbox" role="alert" data-conn-outcome=${t.reason}>
      <b>${X.heading}</b>
      <ol>${X.steps.map(e=>o`<li>${e}</li>`)}</ol>
    </div>`}testExtras(){const t=this.lastTest;if(!t)return n;const e=!t.ok&&t.reason==="vendor_auth_unsupported",r=(t.warnings??[]).filter(u=>G[u]&&!this.dismissed.includes(u)&&!(e&&u==="vendor_auth_version")),i=t.certificate,a=this.draft.extra.tls_pin&&i&&this.draft.extra.tls_pin===i.sha256,p=t.ok?"":te(t),h=!t.ok&&t.tls_compat_available===!0&&i?i.sha256:null;return o`${this.draft.vendor==="frigate"&&t.ok?o`<frigate-summary .caps=${t.capabilities??$t(t)}></frigate-summary>`:n}${this.outcomeBox()}${p?o`<div class="note" data-conn-tls-error><span class="ltr mono">${p}</span></div>`:n}${h?o`<div class="note warn warnrow" data-conn-tls-compat><span>${Jt}</span>
        <button type="button" class="linkbtn" data-conn-tls-compat-enable @click=${()=>this.enableTlsCompat(h)}>${Qt}</button></div>`:n}${r.map(u=>o`<div class="note warn warnrow" role="note" data-conn-warning=${u}><span>${G[u]}</span>
        <button type="button" class="linkbtn" aria-label=${s("סגור")} data-conn-warning-dismiss=${u} @click=${()=>this.dismissed=[...this.dismissed,u]}>×</button></div>`)}
      ${i&&!h?o`<div class="note cert" data-conn-certificate>
          <span>${s("תעודת המכשיר")}${i.self_signed?` ${s("(חתומה עצמית)")}`:""}: <span class="ltr mono">${i.sha256.slice(0,16)}…</span>${i.matches_pin===!1?o` · <b>${s("שונה מהתעודה שננעצה")}</b>`:n}</span>
          ${a?o`<span class="ok">${s("ננעצה")}</span>`:o`<button type="button" class="linkbtn" data-conn-pin @click=${()=>this.setDraft({extra:{...this.draft.extra,tls_mode:"pin",tls_pin:i.sha256}})}>${s("נעץ תעודה זו")}</button>`}
        </div>`:n}`}form(t){const e=this.draft,r=this.spec,i=t.vendor_locked||this.lockedByServer;return o`<div class="form" data-nvr-connection-form>
      ${this.context==="add"?o`<sw-field label=${s("שם")}><input data-conn-name maxlength="60" autocomplete="off" .value=${this.addName} @input=${a=>{this.addName=a.target.value,this.msg=null}} /></sw-field>`:n}
      <sw-field label=${s("סוג NVR")}>
        <select data-conn-vendor ?disabled=${t.vendor_locked||this.busy!==""} @change=${a=>this.chooseVendor(a.target.value)}>
          <option value="" disabled ?selected=${!e.vendor}>${s("בחרו סוג NVR")}</option>
          ${this.vendors.filter(a=>this.primary||a.id!=="none").map(a=>o`<option value=${a.id} ?disabled=${a.status!=="available"} ?selected=${a.id===e.vendor}>${W(a.id,a.label)}${a.status!=="available"?` · ${s("בקרוב")}`:""}</option>`)}
        </select>
      </sw-field>
      ${i?o`<div class="note" data-conn-vendor-locked>${s("יש להסיר את ה־NVR לפני החלפת סוג")}</div>`:n}
      ${t.state==="unreadable"?o`<div class="note warn" data-conn-unreadable>${s("יש להזין סיסמה מחדש")}</div>`:n}
      ${t.state==="refused"?o`<div class="note warn" data-conn-refused>${s("הכתובת השמורה אינה מותרת - יש להזין כתובת מחדש")}</div>`:n}
      ${r&&r.fields.length?o`<div class="grid">${this.visibleFields(r).filter(a=>!a.advanced).map(a=>this.field(a))}</div>`:n}
      ${r&&r.fields.some(a=>a.advanced)?o`<details class="adv" data-conn-advanced ?open=${this.advancedOpen} @toggle=${a=>this.advancedOpen=a.target.open}>
          <summary>${s("הגדרות מתקדמות")}</summary><div class="grid">${this.visibleFields(r).filter(a=>a.advanced).map(a=>this.field(a))}</div></details>`:n}
      ${this.testLine?o`<div class=${`line ${this.testLine.ok?"ok":"err"}`} role="status" data-conn-test-result data-ok=${String(this.testLine.ok)}>${this.testLine.text}</div>`:n}
      ${this.testExtras()}
      ${e.vendor==="frigate"?o`<div class="note" data-conn-frigate-hint>${R.frigate.summary.viewerHint} ${R.frigate.summary.linkHint}</div>`:n}
      <div class="actions">
        ${e.vendor&&e.vendor!=="none"?o`<sw-button size=${this.btn} icon="activity" ?disabled=${!this.complete||this.busy!==""} data-conn-test @click=${()=>this.runTest()}>${this.busy==="test"?s("בודק…"):s("בדוק חיבור")}</sw-button>`:n}
        <sw-button size=${this.btn} variant="primary" icon="check" ?disabled=${!this.complete||this.busy!==""||this.stale} data-conn-save @click=${()=>this.save()}>${this.busy==="save"?s("שומר…"):this.context==="add"?s("הוסף"):s("שמור")}</sw-button>
        ${this.offerUntested?o`<sw-button size=${this.btn} variant="ghost" data-conn-save-anyway ?disabled=${this.busy!==""} @click=${()=>{this.word="",this.untestedOpen=!0}}>${s("שמור בכל זאת")}</sw-button>`:n}
        ${this.context==="settings"&&!(this.view?.state==="not_chosen"||!this.view?.vendor)?o`<sw-button size=${this.btn} variant="ghost" ?disabled=${this.busy!==""} data-conn-cancel @click=${()=>this.cancelEdit()}>${s("ביטול")}</sw-button>`:n}
      </div>
    </div>`}render(){if(!A()||!D("system.configure"))return n;if(z("recorder_connection"))return o`<p class="note" data-nvr-local-only role="status">${ft}</p>`;if(this.loadState==="loading")return o`<sw-state-panel state="loading" compact heading=${s("קורא את פרטי החיבור…")}></sw-state-panel>`;if(this.loadState==="error"||!this.view)return o`<sw-state-panel state="error" compact heading=${s("פרטי החיבור לא נטענו")} hint=${this.loadError} actionLabel=${s("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.gone)return this.msg?this.msgLine(this.msg):o`<sw-state-panel state="error" compact heading=${s("פרטי החיבור לא נטענו")} hint=${this.loadError}></sw-state-panel>`;const t=this.view,e=!!t.vendor&&t.state!=="not_chosen";return o`<div class="wrap" data-conn-form-root data-conn-state=${t.state}>
      ${!this.editing&&e?this.summary(t):n}
      ${!this.editing&&e&&this.context==="settings"&&(t.vendor==="hikvision"||t.vendor==="provision_isr")?o`<nvr-writes-switch recorder-id=${this.recorderId}></nvr-writes-switch>`:n}
      ${!this.editing&&e&&this.context==="settings"&&t.vendor==="provision_isr"?o`<nvr-push-setup recorder-id=${this.recorderId}></nvr-push-setup>`:n}
      ${t.legacy_options_differ&&!this.editing?o`<div class="note" data-conn-legacy>${s("פרטי חיבור ישנים בתשתית המערכת אינם בשימוש")}</div>`:n}
      ${this.editing?this.form(t):o`<div class="actions">
          <sw-button size=${this.btn} icon="edit" data-conn-edit @click=${()=>{this.seed(),this.editing=!0,this.msg=null}}>${s("עריכה")}</sw-button>
          ${t.vendor&&t.vendor!=="none"?o`<sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove @click=${()=>{this.word="",this.removeOpen=!0}}>${s("הסר NVR")}</sw-button>`:n}
        </div>`}
      ${this.editing&&e&&t.vendor!=="none"&&this.context==="settings"?o`<div class="actions"><sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove ?disabled=${this.busy!==""} @click=${()=>{this.word="",this.removeOpen=!0}}>${s("הסר NVR")}</sw-button></div>`:n}
      ${this.msg?this.msgLine(this.msg):n}${this.back.note()}
      ${this.stale?o`<div class="actions"><sw-button size=${this.btn} icon="refresh" data-conn-reload @click=${()=>void this.reload()}>${s("טען מחדש")}</sw-button></div>`:n}
      ${this.pushHelp?o`<recorder-push-help open recorder-id=${this.recorderId} @close=${()=>this.pushHelp=!1}></recorder-push-help>`:n}
      ${this.untestedOpen?o`<sw-dialog open heading=${s("שמירה בלי בדיקת חיבור")} subheading=${s("לא ניתן להתחבר ל־NVR כרגע")} data-conn-untested-dialog @close=${()=>this.untestedOpen=!1}>
            <sw-field label=${s("לאישור הקלידו „{word}”",{word:q("nvr_save_untested")})}><input data-ltr data-conn-untested-word autocomplete="off" .value=${this.word} @input=${r=>this.word=r.target.value} /></sw-field>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.busy!==""||!T("nvr_save_untested",this.word)} data-conn-untested-confirm @click=${()=>this.save(!0)}>${this.busy==="save"?s("שומר…"):s("שמור")}</sw-button><sw-button variant="ghost" @click=${()=>this.untestedOpen=!1}>${s("ביטול")}</sw-button></div>
          </sw-dialog>`:n}
      ${this.removeOpen?o`<sw-dialog open heading=${s("הסרת NVR")} subheading=${s("המצלמות יישארו במערכת ויושבתו")} data-conn-remove-dialog @close=${()=>this.removeOpen=!1}>
            <sw-field label=${s("להסרה הקלידו „{word}”",{word:q("nvr_remove")})}><input data-ltr data-conn-remove-word autocomplete="off" .value=${this.word} @input=${r=>this.word=r.target.value} /></sw-field>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy!==""||!T("nvr_remove",this.word)} data-conn-remove-confirm @click=${()=>this.removeNvr()}>${this.busy==="remove"?s("מסיר…"):s("הסר NVR")}</sw-button><sw-button variant="ghost" @click=${()=>this.removeOpen=!1}>${s("ביטול")}</sw-button></div>
          </sw-dialog>`:n}
    </div>`}};l.styles=O`
    ${C}
    .wrap,
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
      min-inline-size: 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .val {
      color: var(--sw-text-2);
      text-align: end;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .val.ok {
      color: var(--sw-success-text);
    }
    .val.warn {
      color: var(--sw-warning-text);
    }
    ${K}
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .note,
    .line {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .note.warn {
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .line.ok {
      color: var(--sw-success-text);
    }
    .line.err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .pwset {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-block-size: 44px;
    }
    .linkbtn.helplink {
      display: flex;
      align-items: center;
      inline-size: fit-content;
      margin-inline-end: auto;
      padding-inline: 0;
      min-inline-size: 0;
    }
    .linkbtn {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      color: var(--sw-accent-text, var(--sw-accent));
      font-weight: var(--sw-fw-semibold);
      padding-inline: 12px;
      min-inline-size: 44px;
      min-block-size: 44px;
      display: inline-grid;
      place-items: center;
    }
    .linkbtn:focus-visible {
      outline: 2px solid var(--sw-accent);
      border-radius: var(--sw-r-xs);
    }
    .adv summary {
      cursor: pointer;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-block-size: 32px;
      display: flex;
      align-items: center;
    }
    .adv .grid {
      margin-block-start: 8px;
    }
    .warnrow,
    .cert {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .cert .ok {
      color: var(--sw-success-text);
    }
    .mono {
      font-family: var(--sw-font-mono, monospace);
    }
    /* PROVISION-TEST-CLARITY-2590: an outcome that needs work on the device - prominent, not dismissible */
    .alertbox {
      color: var(--sw-text);
      background: var(--sw-danger-soft, transparent);
      border: thin solid var(--sw-danger);
      border-inline-start-width: medium;
      border-radius: var(--sw-r-sm);
      padding: calc(var(--sw-s-1) * 2.5) var(--sw-s-3);
    }
    .alertbox b {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .alertbox ol {
      margin: calc(var(--sw-s-1) * 1.5) 0 0;
      padding-inline-start: var(--sw-s-5);
      display: grid;
      gap: var(--sw-s-1);
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      input,
      select {
        min-block-size: 44px;
      }
      .grid {
        grid-template-columns: 1fr;
      }
    }
  `;c([$()],l.prototype,"context",2);c([$({attribute:"recorder-id"})],l.prototype,"recorderId",2);c([$({attribute:!1})],l.prototype,"prefill",2);c([d()],l.prototype,"addName",2);c([d()],l.prototype,"loadState",2);c([d()],l.prototype,"loadError",2);c([d()],l.prototype,"view",2);c([d()],l.prototype,"vendors",2);c([d()],l.prototype,"draft",2);c([d()],l.prototype,"editing",2);c([d()],l.prototype,"changePassword",2);c([d()],l.prototype,"busy",2);c([d()],l.prototype,"msg",2);c([d()],l.prototype,"testLine",2);c([d()],l.prototype,"offerUntested",2);c([d()],l.prototype,"untestedOpen",2);c([d()],l.prototype,"removeOpen",2);c([d()],l.prototype,"word",2);c([d()],l.prototype,"lockedByServer",2);c([d()],l.prototype,"stale",2);c([d()],l.prototype,"gone",2);c([d()],l.prototype,"invalidField",2);c([d()],l.prototype,"lastTest",2);c([d()],l.prototype,"dismissed",2);c([d()],l.prototype,"advancedOpen",2);c([d()],l.prototype,"pushHelp",2);c([d()],l.prototype,"pushHelpFailed",2);l=c([E("nvr-connection-form")],l);export{l as NvrConnectionForm};
