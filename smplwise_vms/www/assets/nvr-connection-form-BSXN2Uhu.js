import{j as R,z as b,k as d,a as O,nl as W,eG as T,A as o,b as i,nm as X,nn as I,no as Y,np as G,m as S,d2 as V,q as f,cN as s,u as Z,b5 as q,af as z,aM as C,i_ as L,nq as J,nr as K,c as $,iL as Q,ns as tt,nt as x,nu as et,nv as st,ae as rt,nw as at,nx as it}from"./index-CszqL6SV.js";import{g as nt,a as ot}from"./frigate-control-B2VQo0xB.js";import{P as N,r as dt,a as lt,b as ct,d as pt,t as ht,e as ut,f as vt,g as ft}from"./recorders-WKz8o4rc.js";import{W as H,w as wt,a as mt,b as bt,c as gt}from"./nvr-h264-preset-DxK3vevv.js";import{c as $t}from"./architect-request-B9-rBPZW.js";import{m as yt,p as _t}from"./nvr-push-setup-logic-DfFwS9Yz.js";import{c as k,a as A}from"./confirm-words-r7AWYlxb.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-CFhR5t8_.js";var xt=Object.defineProperty,kt=Object.getOwnPropertyDescriptor,y=(t,e,a,n)=>{for(var r=n>1?void 0:n?kt(e,a):e,p=t.length-1,l;p>=0;p--)(l=t[p])&&(r=(n?l(e,a,r):l(r))||r);return n&&r&&xt(e,a,r),r};let w=class extends O{constructor(){super(...arguments),this.caps=null,this.recorderId="",this.loaded=null,this.failed=!1,this.writesOn=!1,this.onPolicy=t=>{this.writesOn=t.detail.anyOn}}connectedCallback(){super.connectedCallback(),this.recorderId&&!this.caps&&this.load(),document.addEventListener("frigate-control-policy",this.onPolicy),this.recorderId&&!this.caps&&nt(this.recorderId).then(t=>this.writesOn=ot(t)).catch(()=>{})}disconnectedCallback(){document.removeEventListener("frigate-control-policy",this.onPolicy),super.disconnectedCallback()}async load(){try{this.loaded=await W(this.recorderId),this.failed=!1}catch{this.failed=!0}}render(){const t=this.caps??this.loaded,e=T.frigate.summary;if(!t)return this.failed?i`<div class="note" data-frigate-summary-failed><sw-icon name="info" size="14"></sw-icon><span>${e.unavailable}</span></div>`:o;const a=t.features,n=a?Y.filter(r=>G.includes(r)||r in a):[];return i`<div class="box" data-frigate-summary>
      <h4>${e.title}</h4>
      <dl>
        ${X(t).map(r=>i`<dt>${r.label}</dt><dd data-frigate-row=${r.key} class=${r.key==="version"?"ltr":""}>${r.value}</dd>`)}
      </dl>
      ${a?i`<div>
        <h4>${e.features}</h4>
        <ul class="feats" data-frigate-features>
          ${n.map(r=>{const p=a[r]===!0;return i`<li class="feat" data-feature=${r} data-on=${String(p)} aria-label=${`${I(r)}: ${p?e.on:e.off}`}><sw-icon name=${p?"check":"close"} size="12"></sw-icon>${I(r)}</li>`})}
        </ul>
      </div>`:i`<div class="note" data-frigate-more-after-save><sw-icon name="info" size="14"></sw-icon><span>${e.moreAfterSave}</span></div>`}
      <div class="note" data-frigate-readonly><sw-icon name="info" size="14"></sw-icon><span>${this.writesOn?T.frigate.control.settings.summaryWrites:e.readOnly}${t.restream?"":` ${e.stillOnly}`}</span></div>
    </div>`}};w.styles=R`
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
  `;y([b({attribute:!1})],w.prototype,"caps",2);y([b({attribute:"recorder-id"})],w.prototype,"recorderId",2);y([d()],w.prototype,"loaded",2);y([d()],w.prototype,"failed",2);y([d()],w.prototype,"writesOn",2);w=y([S("frigate-summary")],w);var Tt=Object.defineProperty,Nt=Object.getOwnPropertyDescriptor,_=(t,e,a,n)=>{for(var r=n>1?void 0:n?Nt(e,a):e,p=t.length-1,l;p>=0;p--)(l=t[p])&&(r=(n?l(e,a,r):l(r))||r);return n&&r&&Tt(e,a,r),r};const Rt=t=>{const e=new Date(t);return Number.isNaN(e.getTime())?t:e.toLocaleString(Z(),{dateStyle:"short",timeStyle:"short"})};let m=class extends O{constructor(){super(...arguments),this.recorderId=N,this.view=null,this.busy=!1,this.confirmOpen=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}updated(t){t.has("recorderId")&&t.get("recorderId")!==void 0&&this.load()}async load(){try{this.view=await dt(this.recorderId),this.error=""}catch{this.view=null,this.error=""}}async apply(t){this.busy=!0,this.error="";try{this.view=await lt(this.recorderId,t,t),this.confirmOpen=!1,this.dispatchEvent(new CustomEvent("writes-changed",{detail:{recorderId:this.recorderId,enabled:this.view.enabled},bubbles:!0,composed:!0}))}catch(e){this.error=f(e)}finally{this.busy=!1}}onToggle(t){const e=t.detail.checked,a=this.view;a&&(t.target.checked=a.enabled,e!==a.enabled&&(e?this.confirmOpen=!0:this.apply(!1)))}render(){const t=this.view;return!t||!t.supported?o:i`<div class="row" data-nvr-writes data-enabled=${t.enabled?"true":"false"}>
        <div class="txt">
          <span class="label">${H}</span>
          <span class="status" data-nvr-writes-status>${wt(t,Rt)}</span>
          ${t.can_change?o:i`<span class="status" data-nvr-writes-readonly>${s("נדרשת הרשאת שינוי הגדרות NVR")}</span>`}
        </div>
        <sw-toggle label=${H} .labelHidden=${!0} data-nvr-writes-toggle .checked=${t.enabled} ?disabled=${!t.can_change||this.busy} @change=${e=>this.onToggle(e)}></sw-toggle>
      </div>
      ${this.error?i`<p class="err" role="alert" data-nvr-writes-error>${this.error}</p>`:o}
      ${this.confirmOpen?i`<sw-dialog open heading=${mt} data-nvr-writes-dialog ?locked=${this.busy} @close=${()=>this.confirmOpen=!1}>
            <ul class="points">${gt.map(e=>i`<li>${e}</li>`)}</ul>
            <div slot="footer">
              <sw-button variant="primary" data-nvr-writes-confirm ?disabled=${this.busy} @click=${()=>void this.apply(!0)}>${this.busy?s("מפעיל…"):bt}</sw-button>
              <sw-button variant="ghost" data-nvr-writes-cancel ?disabled=${this.busy} @click=${()=>this.confirmOpen=!1}>${s("ביטול")}</sw-button>
            </div>
          </sw-dialog>`:o}`}};m.styles=R`
    ${V}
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
  `;_([b({attribute:"recorder-id"})],m.prototype,"recorderId",2);_([d()],m.prototype,"view",2);_([d()],m.prototype,"busy",2);_([d()],m.prototype,"confirmOpen",2);_([d()],m.prototype,"error",2);m=_([S("nvr-writes-switch")],m);var Ot=Object.defineProperty,St=Object.getOwnPropertyDescriptor,g=(t,e,a,n)=>{for(var r=n>1?void 0:n?St(e,a):e,p=t.length-1,l;p>=0;p--)(l=t[p])&&(r=(n?l(e,a,r):l(r))||r);return n&&r&&Ot(e,a,r),r};let v=class extends O{constructor(){super(...arguments),this.recorderId=N,this.view=null,this.busy=!1,this.error="",this.reveal=!1,this.copied=""}updated(t){t.has("recorderId")&&t.get("recorderId")!==void 0&&(this.view=null,this.reveal=!1)}async load(){this.busy=!0,this.error="";try{this.view=await ct(this.recorderId)}catch(t){this.error=f(t)}finally{this.busy=!1}}async copy(t,e){this.copied=await $t(e)?t:""}row(t,e,a,n=!0,r=!0){return i`<div class="row" data-push-row=${t}><span class="k">${e}</span><span class="v"><span class=${r?"ltr mono":""}>${a}</span>
      ${n?i`<button type="button" class="linkbtn" data-push-copy=${t} @click=${()=>void this.copy(t,t==="path"?this.view.path:a)}>${this.copied===t?s("הועתק"):s("העתק")}</button>`:o}</span></div>`}render(){const t=this.view;return i`<div class="box" data-push-setup data-push-only=${t?.push_only?"true":"false"}>
      <div class="head"><span class="label">${s("יעד דחיפת התראות")}</span>
        ${t?o:i`<sw-button size="sm" data-push-show ?disabled=${this.busy} @click=${()=>void this.load()}>${this.busy?s("קורא…"):s("הצג")}</sw-button>`}</div>
      <span class="hint">${t?.push_only?s("ה־NVR הזה שולח התראות רק בדחיפה. הקלידו את הערכים האלה בעמוד שרת ההתראות של ה־NVR."):s("הערכים לעמוד שרת ההתראות של ה־NVR, כשהאירועים מגיעים בדחיפה.")}</span>
      ${this.error?i`<p class="err" role="alert" data-push-error>${this.error}</p>`:o}
      ${t?i`
        ${this.row("switch",s("הפעלה"),s("מופעל"),!1,!1)}
        ${this.row("host",s("כתובת השרת"),t.host??"—",!!t.host)}
        ${this.row("port",s("פורט"),String(t.port))}
        <div class="row" data-push-row="path"><span class="k">${s("כתובת URL")}</span><span class="v"><span class="ltr mono">${this.reveal?t.path:yt(t.path)}</span>
          <button type="button" class="linkbtn" data-push-reveal @click=${()=>this.reveal=!this.reveal}>${this.reveal?s("הסתר"):s("הצג")}</button>
          <button type="button" class="linkbtn" data-push-copy="path" @click=${()=>void this.copy("path",t.path)}>${this.copied==="path"?s("הועתק"):s("העתק")}</button></span></div>
        ${this.row("heartbeat",s("פעימת חיים"),s("מופעל, כל {n} שניות",{n:t.heartbeat_s}),!1,!1)}
        ${_t(t).map(e=>i`<div class=${`note ${e.tone}`} role="note" data-push-note=${e.code}>${e.text}</div>`)}
        ${t.received?i`<span class="hint" data-push-received>${t.received.messages?s("התקבלו {n} הודעות מה־NVR",{n:t.received.messages}):s("עוד לא התקבלה הודעה מה־NVR")}</span>`:o}
      `:o}
    </div>`}};v.styles=R`
    ${V}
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
    ${q}
  `;g([b({attribute:"recorder-id"})],v.prototype,"recorderId",2);g([d()],v.prototype,"view",2);g([d()],v.prototype,"busy",2);g([d()],v.prototype,"error",2);g([d()],v.prototype,"reveal",2);g([d()],v.prototype,"copied",2);v=g([S("nvr-push-setup")],v);const E={source_forbidden:s("שם משתמש או סיסמה שגויים"),source_unavailable:s("לא ניתן להתחבר"),timeout:s("לא ניתן להתחבר"),source_error:s("לא ניתן להתחבר"),host_refused:s("כתובת לא מותרת"),port_refused:s("פורט לא מותר"),username_invalid:s("שם משתמש לא תקין"),password_required:s("יש להזין את הסיסמה מחדש"),tls_pin_mismatch:s("תעודת ה־NVR אינה התעודה שננעצה"),tls_pin_required:s("יש לנעוץ את תעודת ה־NVR לפני השמירה"),auth_scheme_unsupported:s("שיטת האימות של ה־NVR אינה נתמכת"),auth_downgrade_refused:s("ה־NVR ביקש שיטת אימות חלשה מבעבר. בחרו את שיטת האימות במפורש")},D={name_not_resolved:s("שם המארח של ה־NVR אינו מוכר ברשת. בדקו את הכתובת או הזינו כתובת IP."),name_lookup_timeout:s("תרגום שם המארח של ה־NVR לא הסתיים בזמן. נסו שוב או הזינו כתובת IP."),host_unreachable:s("ה־NVR אינו נגיש ברשת. בדקו שהוא דולק, מחובר לרשת ושהכתובת נכונה."),port_closed:s("פורט ה־HTTP של ה־NVR סגור. בדקו את מספר הפורט בהגדרות הרשת של ה־NVR."),https_port_closed:s("פורט ה־HTTPS של ה־NVR סגור. הפעילו HTTPS ב־NVR או עברו ל־HTTP."),tls_handshake_failed:s("ה־NVR עונה בפורט ה־HTTPS אבל לא ב־HTTPS. הפעילו HTTPS ב־NVR, בדקו את מספר הפורט, או עברו ל־HTTP."),tls_protocol_too_old:s("ה־HTTPS של ה־NVR משתמש בגרסת TLS ישנה מ־1.2, והמערכת אינה מתחברת בה. עדכנו את קושחת ה־NVR או הפעילו בו TLS 1.2, או עברו ל־HTTP."),tls_legacy_renegotiation:s("ה־HTTPS של ה־NVR ישן ואינו תומך בחידוש חיבור מאובטח. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב."),tls_weak_crypto:s("ה־HTTPS של ה־NVR משתמש בהצפנה חלשה שהמערכת דוחה כברירת מחדל. בחרו נעיצת תעודה והפעילו את תאימות ה־TLS למכשיר ישן, ואז בדקו שוב."),tls_certificate_untrusted:s("תעודת ה־HTTPS של ה־NVR אינה מאושרת. בחרו נעיצת תעודה ובדקו שוב."),connect_timeout:s("ה־NVR לא ענה בזמן. בדקו את הכתובת, את הפורט ושה־NVR נגיש מהשרת."),vendor_auth_unsupported:s("ה־NVR משתמש בשיטת אימות של היצרן שהמערכת עדיין לא תומכת בה, ולכן הכניסה נדחתה. בממשק הווב של ה־NVR שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic), ועדיף להפעיל גם HTTPS, ואז בדקו שוב."),credentials_refused:s("ה־NVR דחה את שם המשתמש או הסיסמה. בדקו אותם ונסו שוב."),permission_denied:s("למשתמש הזה אין הרשאה לשרת ה־API של ה־NVR. תנו לו הרשאה או השתמשו במשתמש מנהל."),account_locked:s("המשתמש ננעל ב־NVR אחרי ניסיונות כניסה כושלים. המתינו לשחרור הנעילה ונסו שוב.")},Pt=new Set(["vendor_auth_unsupported"]),F={heading:s("ה־NVR דורש שיטת אימות של היצרן שהמערכת עדיין לא תומכת בה"),steps:[s("היכנסו לממשק הווב של ה־NVR."),s("שנו את „שרת API > סוג הצפנה” ל־Base64 (אימות Basic)."),s("מומלץ: הפעילו ב־NVR גם HTTPS, ובחרו כאן חיבור HTTPS עם נעיצת תעודה."),s("חזרו לכאן ולחצו „בדוק חיבור”.")]},Et=s("הכניסה נדחתה: ה־NVR מבקש אימות של היצרן (AuthVersion 1.1)"),Vt=s("חיבור בתאימות TLS למכשיר ישן (TLS 1.2, עם נעיצת התעודה) מצליח."),It=s("הפעל תאימות ונעץ את התעודה");function U(t){return t&&Object.prototype.hasOwnProperty.call(D,t)?D[t]:null}function zt(t){return t.tls_error&&/^[A-Z0-9_]{1,64}$/.test(t.tls_error)?`TLS: ${t.tls_error}`:""}function Ct(t){return t.ok?[s("מחובר"),t.model,t.channels!=null?s("{n} ערוצים",{n:t.channels}):null].filter(Boolean).join(" · "):t.code==="nvr_not_supported"?`${s("גרסת Frigate {version} אינה נתמכת",{version:t.firmware??""})}${t.min_version?` ${s("(נדרשת {version} ומעלה)",{version:t.min_version})}`:""}`.replace("  "," "):t.reason==="vendor_auth_unsupported"?Et:U(t.reason)??E[t.code]??s("לא ניתן להתחבר")}const Lt={https_port:"443"};var Ht=Object.defineProperty,At=Object.getOwnPropertyDescriptor,h=(t,e,a,n)=>{for(var r=n>1?void 0:n?At(e,a):e,p=t.length-1,l;p>=0;p--)(l=t[p])&&(r=(n?l(e,a,r):l(r))||r);return n&&r&&Ht(e,a,r),r};const j=new Set(["host","http_port","rtsp_port","username","password"]),P={vendor:"",host:"",http_port:"",rtsp_port:"",username:"",password:"",extra:{}},B={basic_over_http:s("הסיסמה נשלחת בלי הצפנה (Basic על HTTP). מומלץ לבחור HTTPS."),tls_trust_any:s("תעודת ה־HTTPS אינה נבדקת. מומלץ לנעוץ את תעודת המכשיר."),vendor_auth_version:s("המכשיר מבקש גרסת אימות של היצרן שאינה נתמכת. אם הכניסה נכשלת, החליפו בשרת ה־API של המכשיר את סוג ההצפנה."),events_push_only:s("ה־NVR הזה שולח התראות רק בדחיפה. אחרי השמירה הגדירו בו את יעד הדחיפה שמוצג כאן, ובחרו „אירועים: דחיפה מהמכשיר”.")},Dt=new Set(["host_refused","host_invalid","port_refused","port_invalid","username_invalid","username_required","password_required"]),Ft=new Set(["source_unavailable","timeout"]);let c=class extends O{constructor(){super(...arguments),this.context="settings",this.recorderId=N,this.prefill=null,this.addName="",this.loadState="loading",this.loadError="",this.view=null,this.vendors=[],this.draft={...P},this.editing=!1,this.changePassword=!1,this.busy="",this.msg=null,this.testLine=null,this.offerUntested=!1,this.untestedOpen=!1,this.removeOpen=!1,this.word="",this.lockedByServer=!1,this.stale=!1,this.invalidField="",this.lastTest=null,this.dismissed=[],this.advancedOpen=!1,this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}get btn(){return this.mq.matches?"lg":"sm"}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq),z()&&C("system.configure")&&!L()&&this.load()}async load(){this.loadState="loading";try{const[t,e]=await Promise.all([J(),this.loadView()]);this.vendors=t,this.view=e,this.loadError="",this.lockedByServer=!1,this.stale=!1,this.invalidField="",this.loadState="ready",this.editing=this.context!=="settings"||!e.vendor||e.state==="not_chosen"||e.state==="unreadable"||e.state==="refused",this.seed()}catch(t){this.loadError=f(t),this.loadState="error"}}get primary(){return this.context!=="add"&&this.recorderId===N}loadView(){return this.context==="add"?Promise.resolve({vendor:null,host:null,http_port:null,rtsp_port:null,username:null,user:null,extra:{},has_password:!1,state:"not_chosen",source:null,revision:0,updated_at:null,updated_by:null,pending_restart:!1,legacy_options_differ:!1,in_addon:!1,restart:"manual",cameras:0,vendor_locked:!1}):this.primary?K():pt(this.recorderId)}seed(){const t=this.view,e=t?.vendor&&this.vendors.some(n=>n.id===t.vendor);this.draft=e&&t?{vendor:String(t.vendor),host:t.host??"",http_port:t.http_port?String(t.http_port):"",rtsp_port:t.rtsp_port?String(t.rtsp_port):"",username:t.username??"",password:"",extra:{...t.extra??{}}}:{...P,extra:{}},this.changePassword=!1,this.testLine=null,this.offerUntested=!1;const a=this.context==="add"?this.prefill:null;a&&(this.draft={...this.draft,host:a.host,http_port:a.http_port?String(a.http_port):""},a.vendor&&this.chooseVendor(a.vendor),this.addName=a.name??"")}get spec(){return this.vendors.find(t=>t.id===this.draft.vendor)}label(t){return t?this.vendors.find(e=>e.id===t)?.label??t:"—"}setDraft(t){this.draft={...this.draft,...t},this.testLine=null,this.offerUntested=!1,this.msg=null,this.invalidField="",this.lastTest=null}fieldError(t){if(!(t instanceof $)||!Dt.has(t.code))return null;const e=Q(t)[0]??"";return t.code==="password_required"&&(this.changePassword=!0,this.draft={...this.draft,password:""}),this.invalidField=e,E[t.code]??f(t)}isStale(t){return t instanceof $&&(t.code==="stale"||t.code==="revision_required")}chooseVendor(t){const e=this.vendors.find(r=>r.id===t);if(!e||e.status!=="available")return;const a=this.draft,n={...a.extra};for(const r of e.fields)r.kind==="select"&&n[r.key]===void 0&&r.options?.length&&(n[r.key]=r.options[0][0]);this.setDraft({vendor:t,http_port:a.http_port||(e.default_ports.http_port?String(e.default_ports.http_port):""),rtsp_port:a.rtsp_port||(e.default_ports.rtsp_port?String(e.default_ports.rtsp_port):""),extra:n})}get keepsStoredPassword(){const t=this.view;if(!t?.has_password||t.vendor!==this.draft.vendor||this.changePassword)return!1;const e=this.draft;return e.host.trim()===(t.host??"")&&e.http_port.trim()===String(t.http_port??"")&&e.rtsp_port.trim()===String(t.rtsp_port??"")}body(){const t=this.draft;if(t.vendor==="none")return{vendor:"none"};const e={};for(const n of this.spec?.fields??[]){if(j.has(n.key))continue;const r=t.extra[n.key];r!==void 0&&r!==""&&(e[n.key]=r)}const a=n=>n.trim()===""?null:Number(n);return{vendor:t.vendor,host:t.host.trim(),http_port:a(t.http_port),rtsp_port:a(t.rtsp_port),username:t.username.trim(),...t.password?{password:t.password}:{},...Object.keys(e).length?{extra:e}:{}}}get complete(){const t=this.draft;if(!t.vendor||this.context==="add"&&(!this.addName.trim()||t.vendor==="none"))return!1;if(t.vendor==="none")return!0;for(const e of this.spec?.fields??[])if(e.required)if(e.key==="password"){if(!t.password&&!this.keepsStoredPassword)return!1}else{if(e.key==="host"&&!t.host.trim())return!1;if(e.key==="username"&&!t.username.trim())return!1;if(!j.has(e.key)&&(t.extra[e.key]===void 0||t.extra[e.key]===""))return!1}return!0}testText(t){return Ct(t)}async runTest(){if(!(this.busy||!this.complete||this.draft.vendor==="none")){this.busy="test",this.msg=null,this.offerUntested=!1;try{const t={...this.body(),use_stored_password:this.keepsStoredPassword},e=this.primary||this.context==="add"?await tt(this.context==="add"?{...t,use_stored_password:!1}:t):await ht(this.recorderId,t);this.testLine={ok:e.ok,text:this.testText(e)},this.offerUntested=!e.ok&&Ft.has(e.code),this.lastTest=e}catch(t){const e=t instanceof $?t.code:"";this.testLine={ok:!1,text:this.fieldError(t)??E[e]??f(t)}}finally{this.busy=""}}}async save(t=!1){if(!(this.busy||!this.complete)&&!(t&&!k("nvr_save_untested",this.word))){this.busy="save",this.msg=null,this.testLine=null;try{const e=t?{save_untested:!0,confirm_text:this.word.trim()}:{};if(this.context==="add"){const r=await ut({...this.body(),name:this.addName.trim(),...e});this.untestedOpen=!1,this.word="",this.draft={...P,extra:{}},this.addName="",this.msg={tone:"ok",text:r.untested?s("נוסף בלי בדיקת חיבור"):[s("נוסף"),r.device?.model].filter(Boolean).join(" · ")},x(!0),this.dispatchEvent(new CustomEvent("nvr-recorder-added",{bubbles:!0,composed:!0,detail:r}));return}const a={...this.body(),if_revision:this.view?.revision??0,...e},n=this.primary?await et(a):await vt(this.recorderId,a);if(n.new_recorder){this.untestedOpen=!1,this.word="",await this.load(),this.msg={tone:"ok",text:s("נשמר כ־NVR חדש")},x(!0),this.dispatchEvent(new CustomEvent("nvr-connection-saved",{bubbles:!0,composed:!0,detail:n}));return}this.view=n,this.editing=this.context==="wizard",this.untestedOpen=!1,this.word="",this.seed(),this.msg={tone:"ok",text:n.vendor==="none"?s("נשמר: ללא NVR"):n.untested?s("נשמר בלי בדיקת חיבור"):[s("החיבור נבדק ונשמר"),n.device?.model,n.device?.channels!=null?s("{n} ערוצים",{n:n.device.channels}):null].filter(Boolean).join(" · ")},x(!0),this.dispatchEvent(new CustomEvent("nvr-connection-saved",{bubbles:!0,composed:!0,detail:n}))}catch(e){this.untestedOpen=!1,this.word="";const a=this.fieldError(e);if(this.isStale(e))this.msg={tone:"err",text:f(e)},this.stale=!0;else if(a)this.msg={tone:"err",text:a};else{e instanceof $&&e.code==="remove_first"&&(this.lockedByServer=!0);const n=e instanceof $?e.body.details?.reason:void 0,r=typeof n=="string"?U(n):null;this.msg={tone:"err",text:r??f(e)},this.offerUntested=e instanceof $&&e.body.details?.can_save_untested===!0}}finally{this.busy=""}}}async removeNvr(){if(!(this.busy||!k("nvr_remove",this.word))){this.busy="remove",this.msg=null;try{this.primary?await st(this.word.trim(),this.view?.revision??0):await ft(this.recorderId,this.word.trim(),this.view?.revision??0),this.removeOpen=!1,this.word="",x(!0),await this.load(),this.msg={tone:"ok",text:s("ה־NVR הוסר")},this.dispatchEvent(new CustomEvent("nvr-connection-removed",{bubbles:!0,composed:!0}))}catch(t){this.removeOpen=!1,this.msg={tone:"err",text:f(t)},this.isStale(t)&&(this.stale=!0)}finally{this.busy=""}}}cancelEdit(){this.editing=!1,this.seed(),this.msg=null}summary(t){const e=t.vendor==="none",a=[[s("סוג"),e?s("ללא NVR"):this.label(t.vendor)]];return e||(a.push([s("כתובת · פורט HTTP · RTSP"),i`<span class="ltr">${t.host??"—"} · ${t.http_port??"—"} · ${t.rtsp_port??"—"}</span>`]),a.push([s("משתמש"),t.state==="unreadable"?s("יש להזין סיסמה מחדש"):i`<span class="ltr">${t.username??"—"}</span> · ${t.has_password?s("הוגדרה סיסמה"):s("חסרה סיסמה")}`,t.has_password?"ok":"warn"])),i`<div data-conn-summary>${a.map(([n,r,p])=>i`<div class="row"><span>${n}</span><span class=${`val ${p??""}`}>${r}</span></div>`)}</div>`}field(t){const e=this.draft,a=t.key;if(a==="password")return this.passwordField(t);if(t.kind==="select"){const l=String(e.extra[a]??t.options?.[0]?.[0]??"");return i`<sw-field label=${t.label}><select data-conn-field=${a} @change=${u=>this.setDraft({extra:{...e.extra,[a]:u.target.value}})}>
        ${(t.options??[]).map(([u,M])=>i`<option value=${u} ?selected=${u===l}>${M}</option>`)}
      </select></sw-field>`}if(t.kind==="bool")return i`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${t.label} data-conn-field=${a} .checked=${e.extra[a]===!0} @change=${l=>this.setDraft({extra:{...e.extra,[a]:rt(l)}})}></sw-toggle>${t.label}</label>`;const n=t.kind==="port",r=a==="host"?e.host:a==="http_port"?e.http_port:a==="rtsp_port"?e.rtsp_port:a==="username"?e.username:String(e.extra[a]??""),p=l=>this.setDraft(a==="host"?{host:l}:a==="http_port"?{http_port:l}:a==="rtsp_port"?{rtsp_port:l}:a==="username"?{username:l}:{extra:{...e.extra,[a]:l}});return i`<sw-field label=${t.label}><input data-ltr data-conn-field=${a} aria-invalid=${this.invalidField===a?"true":"false"} type=${n?"number":"text"} inputmode=${n?"numeric":"text"} placeholder=${Lt[a]??""} autocomplete="off" autocapitalize="off" spellcheck="false" .value=${r} @input=${l=>p(l.target.value)} /></sw-field>`}passwordField(t){return this.keepsStoredPassword?i`<div class="pwset" data-conn-password-set><span>${t.label}: ${s("הוגדרה סיסמה")}</span><button type="button" class="linkbtn" data-conn-password-change @click=${()=>this.changePassword=!0}>${s("שנה")}</button></div>`:i`<sw-field label=${t.label}><input type="password" data-ltr data-conn-field="password" data-conn-password aria-invalid=${this.invalidField==="password"?"true":"false"} autocomplete="new-password" .value=${this.draft.password} @input=${e=>this.setDraft({password:e.target.value})} /></sw-field>`}visibleFields(t){const e=this.draft.extra.scheme==="https";return t.fields.filter(a=>e||!["https_port","tls_mode","tls_pin","tls_legacy","suppress_tls_warning"].includes(a.key))}enableTlsCompat(t){this.setDraft({extra:{...this.draft.extra,tls_mode:"pin",tls_pin:t,tls_legacy:!0}}),this.advancedOpen=!0}outcomeBox(){const t=this.lastTest;return!t||t.ok||!t.reason||!Pt.has(t.reason)?o:i`<div class="note alertbox" role="alert" data-conn-outcome=${t.reason}>
      <b>${F.heading}</b>
      <ol>${F.steps.map(e=>i`<li>${e}</li>`)}</ol>
    </div>`}testExtras(){const t=this.lastTest;if(!t)return o;const e=!t.ok&&t.reason==="vendor_auth_unsupported",a=(t.warnings??[]).filter(u=>B[u]&&!this.dismissed.includes(u)&&!(e&&u==="vendor_auth_version")),n=t.certificate,r=this.draft.extra.tls_pin&&n&&this.draft.extra.tls_pin===n.sha256,p=t.ok?"":zt(t),l=!t.ok&&t.tls_compat_available===!0&&n?n.sha256:null;return i`${this.draft.vendor==="frigate"&&t.ok?i`<frigate-summary .caps=${t.capabilities??at(t)}></frigate-summary>`:o}${this.outcomeBox()}${p?i`<div class="note" data-conn-tls-error><span class="ltr mono">${p}</span></div>`:o}${l?i`<div class="note warn warnrow" data-conn-tls-compat><span>${Vt}</span>
        <button type="button" class="linkbtn" data-conn-tls-compat-enable @click=${()=>this.enableTlsCompat(l)}>${It}</button></div>`:o}${a.map(u=>i`<div class="note warn warnrow" role="note" data-conn-warning=${u}><span>${B[u]}</span>
        <button type="button" class="linkbtn" aria-label=${s("סגור")} data-conn-warning-dismiss=${u} @click=${()=>this.dismissed=[...this.dismissed,u]}>×</button></div>`)}
      ${n&&!l?i`<div class="note cert" data-conn-certificate>
          <span>${s("תעודת המכשיר")}${n.self_signed?` ${s("(חתומה עצמית)")}`:""}: <span class="ltr mono">${n.sha256.slice(0,16)}…</span>${n.matches_pin===!1?i` · <b>${s("שונה מהתעודה שננעצה")}</b>`:o}</span>
          ${r?i`<span class="ok">${s("ננעצה")}</span>`:i`<button type="button" class="linkbtn" data-conn-pin @click=${()=>this.setDraft({extra:{...this.draft.extra,tls_mode:"pin",tls_pin:n.sha256}})}>${s("נעץ תעודה זו")}</button>`}
        </div>`:o}`}form(t){const e=this.draft,a=this.spec,n=t.vendor_locked||this.lockedByServer;return i`<div class="form" data-nvr-connection-form>
      ${this.context==="add"?i`<sw-field label=${s("שם")}><input data-conn-name maxlength="60" autocomplete="off" .value=${this.addName} @input=${r=>{this.addName=r.target.value,this.msg=null}} /></sw-field>`:o}
      <sw-field label=${s("סוג NVR")}>
        <select data-conn-vendor ?disabled=${t.vendor_locked||this.busy!==""} @change=${r=>this.chooseVendor(r.target.value)}>
          <option value="" disabled ?selected=${!e.vendor}>${s("בחרו סוג NVR")}</option>
          ${this.vendors.filter(r=>this.primary||r.id!=="none").map(r=>i`<option value=${r.id} ?disabled=${r.status!=="available"} ?selected=${r.id===e.vendor}>${r.label}${r.status!=="available"?` · ${s("בקרוב")}`:""}</option>`)}
        </select>
      </sw-field>
      ${n?i`<div class="note" data-conn-vendor-locked>${s("יש להסיר את ה־NVR לפני החלפת סוג")}</div>`:o}
      ${t.state==="unreadable"?i`<div class="note warn" data-conn-unreadable>${s("יש להזין סיסמה מחדש")}</div>`:o}
      ${t.state==="refused"?i`<div class="note warn" data-conn-refused>${s("הכתובת השמורה אינה מותרת - יש להזין כתובת מחדש")}</div>`:o}
      ${a&&a.fields.length?i`<div class="grid">${this.visibleFields(a).filter(r=>!r.advanced).map(r=>this.field(r))}</div>`:o}
      ${a&&a.fields.some(r=>r.advanced)?i`<details class="adv" data-conn-advanced ?open=${this.advancedOpen} @toggle=${r=>this.advancedOpen=r.target.open}>
          <summary>${s("הגדרות מתקדמות")}</summary><div class="grid">${this.visibleFields(a).filter(r=>r.advanced).map(r=>this.field(r))}</div></details>`:o}
      ${this.testLine?i`<div class=${`line ${this.testLine.ok?"ok":"err"}`} role="status" data-conn-test-result data-ok=${String(this.testLine.ok)}>${this.testLine.text}</div>`:o}
      ${this.testExtras()}
      ${e.vendor==="frigate"?i`<div class="note" data-conn-frigate-hint>${T.frigate.summary.viewerHint} ${T.frigate.summary.linkHint}</div>`:o}
      <div class="actions">
        ${e.vendor&&e.vendor!=="none"?i`<sw-button size=${this.btn} icon="activity" ?disabled=${!this.complete||this.busy!==""} data-conn-test @click=${()=>this.runTest()}>${this.busy==="test"?s("בודק…"):s("בדוק חיבור")}</sw-button>`:o}
        <sw-button size=${this.btn} variant="primary" icon="check" ?disabled=${!this.complete||this.busy!==""||this.stale} data-conn-save @click=${()=>this.save()}>${this.busy==="save"?s("שומר…"):this.context==="add"?s("הוסף"):s("שמור")}</sw-button>
        ${this.offerUntested?i`<sw-button size=${this.btn} variant="ghost" data-conn-save-anyway ?disabled=${this.busy!==""} @click=${()=>{this.word="",this.untestedOpen=!0}}>${s("שמור בכל זאת")}</sw-button>`:o}
        ${this.context==="settings"&&!(this.view?.state==="not_chosen"||!this.view?.vendor)?i`<sw-button size=${this.btn} variant="ghost" ?disabled=${this.busy!==""} data-conn-cancel @click=${()=>this.cancelEdit()}>${s("ביטול")}</sw-button>`:o}
      </div>
    </div>`}render(){if(!z()||!C("system.configure"))return o;if(L())return i`<p class="note" data-nvr-local-only role="status">${it}</p>`;if(this.loadState==="loading")return i`<sw-state-panel state="loading" compact heading=${s("קורא את פרטי החיבור…")}></sw-state-panel>`;if(this.loadState==="error"||!this.view)return i`<sw-state-panel state="error" compact heading=${s("פרטי החיבור לא נטענו")} hint=${this.loadError} actionLabel=${s("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;const t=this.view,e=!!t.vendor&&t.state!=="not_chosen";return i`<div class="wrap" data-conn-form-root data-conn-state=${t.state}>
      ${!this.editing&&e?this.summary(t):o}
      ${!this.editing&&e&&this.context==="settings"&&(t.vendor==="hikvision"||t.vendor==="provision_isr")?i`<nvr-writes-switch recorder-id=${this.recorderId}></nvr-writes-switch>`:o}
      ${!this.editing&&e&&this.context==="settings"&&t.vendor==="provision_isr"?i`<nvr-push-setup recorder-id=${this.recorderId}></nvr-push-setup>`:o}
      ${t.legacy_options_differ&&!this.editing?i`<div class="note" data-conn-legacy>${s("פרטי חיבור ישנים בתשתית המערכת אינם בשימוש")}</div>`:o}
      ${this.editing?this.form(t):i`<div class="actions">
          <sw-button size=${this.btn} icon="edit" data-conn-edit @click=${()=>{this.seed(),this.editing=!0,this.msg=null}}>${s("עריכה")}</sw-button>
          ${t.vendor&&t.vendor!=="none"?i`<sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove @click=${()=>{this.word="",this.removeOpen=!0}}>${s("הסר NVR")}</sw-button>`:o}
        </div>`}
      ${this.editing&&e&&t.vendor!=="none"&&this.context==="settings"?i`<div class="actions"><sw-button size=${this.btn} variant="danger" icon="trash" data-conn-remove ?disabled=${this.busy!==""} @click=${()=>{this.word="",this.removeOpen=!0}}>${s("הסר NVR")}</sw-button></div>`:o}
      ${this.msg?i`<div class=${`line ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-conn-msg>${this.msg.text}</div>`:o}
      ${this.stale?i`<div class="actions"><sw-button size=${this.btn} icon="refresh" data-conn-reload @click=${()=>void this.load()}>${s("טען מחדש")}</sw-button></div>`:o}
      ${this.untestedOpen?i`<sw-dialog open heading=${s("שמירה בלי בדיקת חיבור")} subheading=${s("לא ניתן להתחבר ל־NVR כרגע")} data-conn-untested-dialog @close=${()=>this.untestedOpen=!1}>
            <sw-field label=${s("לאישור הקלידו „{word}”",{word:A("nvr_save_untested")})}><input data-ltr data-conn-untested-word autocomplete="off" .value=${this.word} @input=${a=>this.word=a.target.value} /></sw-field>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.busy!==""||!k("nvr_save_untested",this.word)} data-conn-untested-confirm @click=${()=>this.save(!0)}>${this.busy==="save"?s("שומר…"):s("שמור")}</sw-button><sw-button variant="ghost" @click=${()=>this.untestedOpen=!1}>${s("ביטול")}</sw-button></div>
          </sw-dialog>`:o}
      ${this.removeOpen?i`<sw-dialog open heading=${s("הסרת NVR")} subheading=${s("המצלמות יישארו במערכת ויושבתו")} data-conn-remove-dialog @close=${()=>this.removeOpen=!1}>
            <sw-field label=${s("להסרה הקלידו „{word}”",{word:A("nvr_remove")})}><input data-ltr data-conn-remove-word autocomplete="off" .value=${this.word} @input=${a=>this.word=a.target.value} /></sw-field>
            <div slot="footer"><sw-button variant="danger" ?disabled=${this.busy!==""||!k("nvr_remove",this.word)} data-conn-remove-confirm @click=${()=>this.removeNvr()}>${this.busy==="remove"?s("מסיר…"):s("הסר NVR")}</sw-button><sw-button variant="ghost" @click=${()=>this.removeOpen=!1}>${s("ביטול")}</sw-button></div>
          </sw-dialog>`:o}
    </div>`}};c.styles=R`
    ${V}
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
    ${q}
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
  `;h([b()],c.prototype,"context",2);h([b({attribute:"recorder-id"})],c.prototype,"recorderId",2);h([b({attribute:!1})],c.prototype,"prefill",2);h([d()],c.prototype,"addName",2);h([d()],c.prototype,"loadState",2);h([d()],c.prototype,"loadError",2);h([d()],c.prototype,"view",2);h([d()],c.prototype,"vendors",2);h([d()],c.prototype,"draft",2);h([d()],c.prototype,"editing",2);h([d()],c.prototype,"changePassword",2);h([d()],c.prototype,"busy",2);h([d()],c.prototype,"msg",2);h([d()],c.prototype,"testLine",2);h([d()],c.prototype,"offerUntested",2);h([d()],c.prototype,"untestedOpen",2);h([d()],c.prototype,"removeOpen",2);h([d()],c.prototype,"word",2);h([d()],c.prototype,"lockedByServer",2);h([d()],c.prototype,"stale",2);h([d()],c.prototype,"invalidField",2);h([d()],c.prototype,"lastTest",2);h([d()],c.prototype,"dismissed",2);h([d()],c.prototype,"advancedOpen",2);c=h([S("nvr-connection-form")],c);export{c as NvrConnectionForm};
