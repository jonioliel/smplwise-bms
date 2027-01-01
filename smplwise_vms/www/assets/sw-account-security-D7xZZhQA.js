import{n as P,o as d,a as O,M as T,l as H,z as m,A as l,B as r,b as i,q as E,ec as V,mR as Y,b6 as G,c as F,m as J,ap as Q,b4 as W,b5 as B,b3 as c,cz as X,S as N,y as D}from"./index-BnthiMMC.js";import{revokeBinding as Z}from"./access-CUutyosd.js";import{l as h}from"./local-identity-BEW9d1Gf.js";import"./sw-second-factor-CKbosMbK.js";import"./sw-passkeys-z8yd-7hz.js";import{deviceKeyEnrolment as ee,appDeviceKey as se,listDeviceKeys as M,adoptPendingKey as te,revokeDeviceKey as ae,registerDeviceKey as re,DeviceKeyNotKept as ie,DeviceKeyOutcomeUnknown as ne,DeviceKeyCancelled as oe,PHONE_KEY_APP_VERSION as le}from"./factor-screens-Bxljxx8H.js";import{b as z}from"./remote-BYw4P7fS.js";import{o as de}from"./passkey-only-BjuvoQkc.js";import{s as ce,r as pe}from"./second-factor-CaQYrfqH.js";import{l as he}from"./load-state-ssunqIN9.js";import{L as x,v as g,r as we}from"./load-state-logic-BQY85pC8.js";import"./sw-logo-art-PLtEZJxU.js";import"./qrcode-CWKHzRGU.js";import"./step-up-passkey-DP5pq9G7.js";import"./confirm-dialog-B0gvD0cK.js";var ue=Object.defineProperty,ve=Object.getOwnPropertyDescriptor,A=(e,s,t,n)=>{for(var a=n>1?void 0:n?ve(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(a=(n?p(s,t,a):p(a))||a);return n&&a&&ue(s,t,a),a};let $=class extends O{constructor(){super(...arguments),this.blocks=[],this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.off=T(e=>this.blocks=e.me?.own_blocks??[])}disconnectedCallback(){this.off?.(),super.disconnectedCallback()}async end(e){this.busy=e.id,this.error="";try{await Z(e.id),await H()}catch(s){this.error=m(s)}finally{this.busy=""}}willUpdate(){this.hidden=!this.blocks.length&&!this.error}render(){return this.hidden?l:i`<section aria-labelledby="h-blocks">
      <h3 id="h-blocks">${r("חסימות על המשתמש שלך")}</h3>
      <p>${r("חסימה מונעת פעולות גם ממנהל מערכת. אפשר לבטל אותה כאן, כל עוד עובדים מתוך הרשת של הבניין.")}</p>
      <ul>
        ${this.blocks.map(e=>i`<li data-own-block=${e.id}>
          <span class="t"><strong>${e.role_name}</strong> · ${e.scope_name}${e.group?i`<small>${r('דרך הקבוצה "{name}". הביטול חל על כל חברי הקבוצה.',{name:e.group})}</small>`:l}</span>
          <sw-button size="sm" ?disabled=${!!this.busy} @click=${()=>void this.end(e)}>${this.busy===e.id?r("מבטל…"):r("ביטול החסימה")}</sw-button>
        </li>`)}
      </ul>
      ${this.error?i`<p class="err" role="alert">${this.error}</p>`:l}
    </section>`}};$.styles=P`
    section {
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    h3,
    p {
      margin: 0 0 var(--sw-s-2);
      font-size: inherit;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: var(--sw-s-8);
      border-block-start: thin solid var(--sw-border);
    }
    .t {
      flex: 1;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    small {
      display: block;
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger-text);
    }
  `;A([d()],$.prototype,"blocks",2);A([d()],$.prototype,"busy",2);A([d()],$.prototype,"error",2);$=A([E("sw-own-blocks")],$);var fe=Object.defineProperty,me=Object.getOwnPropertyDescriptor,f=(e,s,t,n)=>{for(var a=n>1?void 0:n?me(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(a=(n?p(s,t,a):p(a))||a);return n&&a&&fe(s,t,a),a};const I={current:"",next:"",again:"",code:""};let u=class extends O{constructor(){super(...arguments),this.mine=!1,this.open=!1,this.busy=!1,this.shown=!1,this.needCode=!1,this.draft=I,this.error="",this.done="",this.closed=e=>{e.stopPropagation(),this.reset()}}connectedCallback(){super.connectedCallback(),this.off=T(e=>this.mine=e.me?.user.source==="local")}disconnectedCallback(){super.disconnectedCallback(),this.off?.(),this.reset(),this.done=""}reset(){this.open=!1,this.shown=!1,this.needCode=!1,this.draft=I,this.error=""}get min(){return Y()?.local_password_min??12}problem(){const e=this.draft;return e.current?!e.next||!e.again?h("pwcFillNew"):e.next!==e.again?h("mismatch"):[...e.next].length<this.min?h("pwTooShort",{min:this.min}):this.needCode&&!e.code.trim()?h("pwcFillCode"):"":h("pwcFillCurrent")}start(){this.done="",this.open=!0}async save(e){if(e.preventDefault(),this.busy||(this.error=this.problem(),this.error))return;const{current:s,next:t,code:n}=this.draft;this.busy=!0;try{const a=await G("/auth/local/password",{current_password:s,new_password:t,...this.needCode?{code:n.replace(/\s+/g,"")}:{}});this.reset();const o=a.other_sessions_ended;this.done=o?o===1?h("pwcDoneOne"):h("pwcDoneMany",{n:o}):h("pwcDone")}catch(a){const o=a instanceof F?a.code:"";o==="second_factor_required"&&!this.needCode?(this.needCode=!0,await this.updateComplete,this.codeEl?.focus()):this.error=o==="reauth_required"?h("pwcReauth"):m(a)}finally{this.busy=!1}}field(e,s,t,n=""){return i`<label>${s}<sw-field><input class="ltr" type=${this.shown?"text":"password"} autocomplete=${t} autocapitalize="none" spellcheck="false" maxlength="128"
        .value=${this.draft[e]} @input=${a=>this.draft={...this.draft,[e]:a.target.value}} data-pwc=${e} /></sw-field>
      ${n?i`<span class="muted">${n}</span>`:l}</label>`}render(){return this.mine?i`<h3>${h("password")}</h3>
      <div class="row"><span class="muted">${h("pwcSub")}</span><sw-button size="sm" @click=${()=>this.start()} data-pwc-open>${h("pwcOpen")}</sw-button></div>
      ${this.done?i`<p class="ok" role="status" data-pwc-done><sw-icon name="check" size=${14}></sw-icon>${this.done}</p>`:l}
      <sw-dialog heading=${h("pwcOpen")} ?open=${this.open} .locked=${this.busy} @close=${this.closed} data-pwc-dialog>
        ${this.open?i`<form novalidate @submit=${e=>void this.save(e)} data-pwc-form>
                ${this.field("current",h("currentPassword"),"current-password")}
                ${this.field("next",h("newPassword"),"new-password",h("pwHint",{min:this.min}))}
                ${this.field("again",h("repeatPassword"),"new-password")}
                ${this.needCode?i`<label>${h("code")}<sw-field><input class="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="16" .value=${this.draft.code}
                        @input=${e=>this.draft={...this.draft,code:e.target.value}} data-pwc-code /></sw-field>
                      <span class="muted">${h("codePrompt")}</span></label>`:l}
                <label class="check"><sw-toggle size="sm" labelHidden in-label label=${h("pwcShow")} .checked=${this.shown} @change=${e=>this.shown=Q(e)} data-pwc-show></sw-toggle>${h("pwcShow")}</label>
                <p class="muted">${h("pwcEnds")}</p>
                ${this.error?i`<p class="err" role="alert" data-pwc-error>${this.error}</p>`:l}
                <input type="text" autocomplete="username" .value=${J.me?.user.username??""} readonly hidden />
                <button type="submit" hidden tabindex="-1" aria-hidden="true"></button>
              </form>
              <sw-button slot="footer" variant="ghost" ?disabled=${this.busy} @click=${()=>this.reset()} data-pwc-cancel>${h("cancel")}</sw-button>
              <sw-button slot="footer" variant="primary" ?disabled=${this.busy} @click=${e=>void this.save(e)} data-pwc-save>${h("pwcSave")}</sw-button>`:l}
      </sw-dialog>`:l}};u.styles=P`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
    }
    h3,
    p {
      margin: 0;
    }
    h3 {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    form {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    label {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    label.check {
      flex-direction: row;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .ltr {
      direction: ltr;
      text-align: start;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      justify-content: space-between;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .ok {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      color: var(--sw-text);
    }
    .ok sw-icon {
      color: var(--sw-accent);
      flex-shrink: 0;
    }
  `;f([d()],u.prototype,"mine",2);f([d()],u.prototype,"open",2);f([d()],u.prototype,"busy",2);f([d()],u.prototype,"shown",2);f([d()],u.prototype,"needCode",2);f([d()],u.prototype,"draft",2);f([d()],u.prototype,"error",2);f([d()],u.prototype,"done",2);f([V("[data-pwc-code]")],u.prototype,"codeEl",2);u=f([E("sw-password-change")],u);var be=Object.defineProperty,ye=Object.getOwnPropertyDescriptor,v=(e,s,t,n)=>{for(var a=n>1?void 0:n?ye(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(a=(n?p(s,t,a):p(a))||a);return n&&a&&be(s,t,a),a};const ge={hardware:{label:()=>r("מאומת בחומרה"),kind:"live"},software:{label:()=>r("מפתח תוכנה"),kind:"partial"},none:{label:()=>r("ללא אימות מכשיר"),kind:"neutral"},failed:{label:()=>r("אימות המכשיר נכשל"),kind:"partial"},not_checked:null};let w=class extends O{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed="",this.enrol="no_app",this.app=null,this.label="",this.adding=!1,this.listFailed=!1,this.appKnown=!1}connectedCallback(){super.connectedCallback(),this.enrol=ee(),this.load()}async readApp(){return this.enrol==="ready"?se():null}async load(){this.appKnown=!1;const e=this.readApp();let s=null,t="";try{s=await M()}catch(a){t=m(a)}this.listFailed=!s,this.error=t,this.data=s??{keys:[],auth_kind:"biometric_or_screen_lock",attestation:"off",max:0};let n=await e;if(s&&n?.pendingFp)try{await te(s,n)&&(this.message=r("מפתח הטלפון שנרשם קודם נשמר עכשיו בטלפון הזה."),n=await this.readApp(),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0})))}catch(a){this.error=this.explain(a)}this.app=n,this.appKnown=!0}async revoke(e){if(this.armed!==e.id){this.armed=e.id;return}this.armed="",this.busy=!0,this.message="",this.error="";let s="";try{await ae(e.id),this.message=r("מפתח הטלפון בוטל."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=m(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async add(e){if(e.preventDefault(),this.busy||this.adding)return;this.adding=!0,this.busy=!0,this.armed="",this.message="",this.error="";let s="";try{await re(this.label),this.label="",this.message=r("מפתח הטלפון נוסף. מעכשיו אפשר לאשר פעולות בטלפון הזה."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=this.explain(t),this.error=s}finally{this.adding=!1,this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}explain(e){if(e instanceof ie)return r("המפתח נרשם בחשבון, אבל האפליקציה לא שמרה אותו. בטלו אותו ברשימה ונסו שוב.");if(e instanceof ne)return r("לא התקבלה תשובה מהשרת על הרישום. הטלפון שומר את המפתח הקודם; פתחו שוב את המסך כדי לבדוק אם המפתח נוסף.");if(e instanceof oe){const s=e.message;return s==="cancelled"?r("הרישום בוטל בטלפון. המפתח לא נוסף."):s==="no_gesture"?r("לחצו שוב על ״הוספת מפתח בטלפון הזה״."):s==="unavailable"?r("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב."):s==="busy"?r("הטלפון כבר מציג בקשת אישור. סיימו אותה ונסו שוב."):r("הטלפון לא הצליח ליצור את המפתח. המפתח לא נוסף.")}return e instanceof F&&e.body.code==="device_key_invalid"&&e.body.details?.reason==="challenge"?r("הזמן לרישום עבר. לחצו שוב על ״הוספת מפתח בטלפון הזה״."):m(e)}renderAdd(e){const s=le;if(this.listFailed)return l;if(this.enrol==="no_app")return e.keys.length||this.error?l:i`<div class="muted" data-device-keys-empty data-device-keys-no-app>${r("אין מפתחות טלפון. מוסיפים מפתח מתוך אפליקציית Arx ל־Android (גרסה {v} ומעלה): החשבון שלי ‹ אבטחה ‹ מפתחות טלפון.",{v:s})}</div>`;const t=e.keys.length||this.error?l:i`<div class="muted" data-device-keys-empty>${r("אין מפתחות טלפון.")}</div>`;if(this.enrol==="update")return i`${t}<div class="warn" role="note" data-device-keys-update><sw-icon name="warning" size=${14}></sw-icon><span>${r("כדי להוסיף מפתח טלפון צריך לעדכן את אפליקציית Arx ל־Android לגרסה {v} ומעלה.",{v:s})}</span></div>`;const n=this.app;return this.appKnown?n?(n.keyId?e.keys.find(o=>o.id===n.keyId):void 0)?i`${t}<div class="muted" data-device-key-this-has>${r("לטלפון הזה כבר יש מפתח פעיל בחשבון. כדי להחליף אותו, בטלו אותו קודם.")}</div>`:n.available?e.max>0&&e.keys.length>=e.max?i`${t}<div class="muted" data-device-key-limit>${r("הגעת למספר המרבי של מפתחות טלפון. בטלו מפתח ישן כדי להוסיף.")}</div>`:i`${t}<form class="add" data-device-key-add @submit=${o=>void this.add(o)}>
        <input type="text" maxlength="60" aria-label=${r("שם הטלפון (לא חובה)")} placeholder=${r("שם הטלפון (לא חובה)")} .value=${this.label} ?disabled=${this.busy}
          data-device-key-label @input=${o=>this.label=o.target.value} />
        <sw-button size="sm" variant="primary" icon="plus" ?disabled=${this.busy} data-device-key-add-button @click=${o=>void this.add(o)}>${this.adding?r("ממתין לאישור בטלפון…"):r("הוספת מפתח בטלפון הזה")}</sw-button>
      </form>
      <div class="muted" data-device-key-add-note>${r("הטלפון יבקש טביעת אצבע, זיהוי פנים או נעילת מסך. המפתח נשאר בטלפון; השרת שומר רק את החלק הציבורי שלו.")}</div>
      ${n.exists?i`<div class="muted" data-device-key-replaces>${r("בטלפון שמור מפתח קודם שאינו פעיל בחשבון הזה. הוספה תחליף אותו.")}</div>`:l}`:i`${t}<div class="warn" role="note" data-device-key-unavailable><sw-icon name="warning" size=${14}></sw-icon><span>${r("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב.")}</span></div>`:i`${t}<div class="warn" role="note" data-device-key-app-silent><sw-icon name="warning" size=${14}></sw-icon><span>${r("האפליקציה לא ענתה. סגרו ופתחו את המסך שוב.")}</span></div>`:i`${t}<div class="muted" data-device-key-checking>${r("בודק את המפתח בטלפון…")}</div>`}renderRow(e){const s=ge[e.attested],t=this.armed===e.id;return i`<li data-device-key=${e.id} data-attested=${e.attested}>
      <sw-icon name="sensor" size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="name">${e.label||r("טלפון")}</span>
          ${s?i`<sw-badge kind=${s.kind} label=${s.label()} data-device-key-attested></sw-badge>`:l}
          ${e.counts===!1?i`<sw-badge kind="partial" label=${r("לא נספר")} data-device-key-off></sw-badge>`:l}
          ${this.app?.keyId===e.id?i`<sw-badge kind="neutral" label=${r("הטלפון הזה")} data-device-key-this></sw-badge>`:l}
        </div>
        <div class="sub">
          <span>${e.auth_kind==="biometric"?r("טביעת אצבע או פנים"):r("טביעת אצבע, פנים או נעילת מסך")}</span>
          <span>· ${r("נוסף {when}",{when:z(e.created_at)})}</span>
          ${e.last_used_at?i`<span>· ${r("בשימוש {when}",{when:z(e.last_used_at)})}</span>`:l}
          ${e.last_used_at&&e.last_used_addr?i`<span class="ltr-iso" data-last-used-addr title=${r("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e.last_used_addr}</bdi></span>`:l}
        </div>
      </div>
      <span class="acts">
        <sw-button size="sm" variant=${t?"danger":"ghost"} icon="trash" data-revoke-device-key ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${t?r("לבטל?"):r("בטל")}</sw-button>
        ${t?i`<sw-button size="sm" variant="ghost" data-revoke-device-key-cancel @click=${()=>this.armed=""}>${r("ביטול")}</sw-button>`:l}
      </span>
    </li>`}render(){const e=this.data;return e===null?i`<div class="muted">${r("טוען…")}</div>`:i`
      ${e.keys.length?i`<ul data-device-keys-list>${e.keys.map(s=>this.renderRow(s))}</ul>`:l}
      ${this.renderAdd(e)}
      ${e.keys.some(s=>s.counts===!1)?i`<div class="warn" role="note" data-device-keys-required><sw-icon name="warning" size=${14}></sw-icon><span>${r("מפתח שאינו מאומת בחומרה אינו נספר. רשום אותו מחדש באפליקציה.")}</span></div>`:l}
      ${this.message?i`<div class="ok" role="status" data-device-keys-message>${this.message}</div>`:l}
      ${this.error?i`<div class="err" role="alert" data-device-keys-error>${this.error}</div>`:l}
    `}};w.styles=P`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      padding: var(--sw-s-1h) 0;
      border-block-end: thin solid var(--sw-border);
    }
    li:last-child {
      border-block-end: 0;
    }
    li > sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    .what {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    .top {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      flex-wrap: wrap;
    }
    .name {
      overflow-wrap: anywhere;
      unicode-bidi: isolate;
    }
    .ltr-iso {
      unicode-bidi: isolate;
    }
    .sub {
      display: flex;
      gap: var(--sw-s-1);
      flex-wrap: wrap;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .acts {
      display: flex;
      gap: var(--sw-s-1);
      flex-shrink: 0;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .warn {
      display: flex;
      align-items: flex-start;
      gap: var(--sw-s-1h);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
    }
    .warn sw-icon {
      flex-shrink: 0;
      margin-block-start: var(--sw-s-1);
    }
    .add {
      display: flex;
      gap: var(--sw-s-2);
      align-items: center;
      flex-wrap: wrap;
    }
    .add input {
      flex: 1 1 10em;
      min-inline-size: 0;
      min-block-size: var(--sw-s-8);
      padding: var(--sw-s-1) var(--sw-s-2);
      border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
    }
    .ok {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
  `;v([d()],w.prototype,"data",2);v([d()],w.prototype,"error",2);v([d()],w.prototype,"message",2);v([d()],w.prototype,"busy",2);v([d()],w.prototype,"armed",2);v([d()],w.prototype,"enrol",2);v([d()],w.prototype,"app",2);v([d()],w.prototype,"label",2);v([d()],w.prototype,"adding",2);v([d()],w.prototype,"listFailed",2);v([d()],w.prototype,"appKnown",2);w=v([E("sw-device-keys")],w);const U=()=>W("auth/tokens"),$e=e=>B(`auth/tokens/${encodeURIComponent(e)}`,{method:"DELETE"}),ke=()=>B("auth/tokens",{method:"DELETE"});var xe=Object.defineProperty,_e=Object.getOwnPropertyDescriptor,k=(e,s,t,n)=>{for(var a=n>1?void 0:n?_e(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(a=(n?p(s,t,a):p(a))||a);return n&&a&&xe(s,t,a),a};const R={long_lived:()=>c("אסימון ארוך טווח"),short_lived:()=>c("כניסה"),unknown:()=>c("אסימון"),app:()=>c("כניסה שמורה באפליקציה")},ze={long_lived:"lock",short_lived:"link",unknown:"link",app:"sensor"},q=e=>i`<span class="ltr-iso" data-last-used-addr title=${c("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e}</bdi></span>`;let b=class extends O{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await U(),this.error=""}catch(e){this.error=m(e),this.data={ha_listed:!1,ha_reason:null,tokens:[],app_enabled:!1}}}async revoke(e){this.busy=!0,this.message="",this.error="";let s="";try{await $e(e.id),this.message=c("הכניסה השמורה בוטלה.")}catch(t){s=m(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="",this.error="";let e="";try{const s=await ke();this.message=c("בוטלו {n} כניסות שמורות.",{n:s.revoked})}catch(s){e=m(s),this.error=e}finally{this.busy=!1,await this.load(),e&&!this.error&&(this.error=e)}}renderRow(e){const s=e.name||(e.kind==="short_lived"&&e.client?e.client:R[e.kind]()),t=e.last_used_at??null;return i`<li class=${e.current?"cur":""} data-access-token=${e.id} data-kind=${e.kind} data-source=${e.source}>
      <sw-icon name=${ze[e.kind]} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="ltr-iso name">${s}</span>
          ${e.name||e.kind==="short_lived"&&e.client?i`<span class="kind">${R[e.kind]()}</span>`:l}
          ${e.current?i`<sw-badge kind="recorded" label=${c("המכשיר הזה")} data-current></sw-badge>`:l}
          ${e.kind==="long_lived"?i`<sw-badge kind="partial" label=${c("ללא אימות חוזר")} data-exempt></sw-badge>`:l}
        </div>
        <div class="sub">
          ${e.created_at?i`<span>${c("נוצר {when}",{when:z(e.created_at)})}</span>`:l}
          ${t?i`<span>· ${c("בשימוש {when}",{when:z(t)})}</span>${e.last_used_addr?q(e.last_used_addr):l}`:l}
          ${e.used_in_arx&&e.arx_last_seen_at?i`<span data-used-in-arx>· ${c("ב־Arx מבחוץ {when}",{when:z(e.arx_last_seen_at)})}</span>${e.arx_address?q(e.arx_address):l}`:e.source==="ha"?i`<span>· ${c("לא שימש מבחוץ ב־Arx")}</span>`:l}
          ${e.expires_at?i`<span>· ${c("בתוקף עד {when}",{when:X(new Date(e.expires_at))})}</span>`:l}
        </div>
      </div>
      ${e.revocable?i`<sw-button size="sm" variant="ghost" icon="logout" data-revoke-token ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${c("בטל")}</sw-button>`:l}
    </li>`}renderNote(e){if(e.ha_listed||e.ha_reason==="local_user")return l;const s=e.ha_reason==="local_channel"?c("רשימת האסימונים של תשתית המערכת מוצגת בכניסה מרחוק. כאן מוצג רק מה ש־Arx ראה."):e.ha_reason==="ha_unavailable"?c("תשתית המערכת לא זמינה כרגע. מוצג מה ש־Arx ראה."):c("הכניסה הזו אינה מחזיקה אסימון של תשתית המערכת. מוצג מה ש־Arx ראה.");return i`<div class="muted" data-tokens-note=${e.ha_reason??""}>${s}</div>`}render(){const e=this.data;if(e===null)return i`<div class="muted">${c("טוען אסימונים…")}</div>`;const s=e.tokens,t=s.filter(o=>o.kind!=="app"),n=s.filter(o=>o.kind==="app"),a=t.some(o=>o.kind==="long_lived");return i`
      ${this.renderNote(e)}
      ${s.length?i`<ul data-access-tokens-list>${t.map(o=>this.renderRow(o))}${n.map(o=>this.renderRow(o))}</ul>`:this.error?l:i`<div class="muted" data-access-tokens-empty>${c("אין אסימוני גישה.")}</div>`}
      ${a?i`<div class="warn" role="note" data-long-lived-note>
            <sw-icon name="warning" size=${14}></sw-icon>
            <span>${c("אסימון ארוך טווח נכנס בלי אימות חוזר לפני שינויים. אם אינך מזהה אותו, בטל אותו בתשתית המערכת.")}</span>
          </div>`:l}
      ${e.ha_reason!=="local_user"&&(t.length||!e.ha_listed)?i`<div class="muted" data-ha-hint>${c("את אסימוני תשתית המערכת מבטלים בתשתית המערכת: פרופיל ‹ אבטחה. Arx לא משנה אותם.")}</div>`:l}
      ${n.length>1?i`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-revoke-all-tokens ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?c("לאשר? כל הכניסות השמורות יבוטלו"):c("בטל את כל הכניסות השמורות")}
            </sw-button>
            ${this.armed?i`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${c("ביטול")}</sw-button>`:l}
          </div>`:l}
      ${this.message?i`<div class="ok" role="status" data-access-tokens-message>${this.message}</div>`:l}
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:l}
    `}};b.styles=P`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    li:last-child {
      border-block-end: 0;
    }
    li > sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    li.cur > sw-icon {
      color: var(--sw-accent);
    }
    .what {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .name {
      overflow-wrap: anywhere;
    }
    .kind {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .sub {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ltr-iso {
      unicode-bidi: isolate;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .warn {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
    }
    .warn sw-icon {
      flex-shrink: 0;
      margin-block-start: 1px;
    }
    .ok {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
  `;k([d()],b.prototype,"data",2);k([d()],b.prototype,"error",2);k([d()],b.prototype,"message",2);k([d()],b.prototype,"busy",2);k([d()],b.prototype,"armed",2);b=k([E("sw-access-tokens")],b);var Ce=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,L=(e,s,t,n)=>{for(var a=n>1?void 0:n?Pe(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(a=(n?p(s,t,a):p(a))||a);return n&&a&&Ce(s,t,a),a};const _=(e,s)=>we(async()=>{try{return await e()}catch(t){if(t instanceof F&&[403,404,501].includes(t.status))return null;throw t}},s),Oe={totp:x,passkeys:x,deviceKeys:x,tokens:x,recovery:x};let C=class extends O{constructor(){super(...arguments),this.ov=null,this.local=!1,this.onChanged=()=>void this.load(),this.seq=0}connectedCallback(){super.connectedCallback(),this.offSession=T(e=>this.local=e.me?.user.source==="local"),this.load(),window.addEventListener(N,this.onChanged),this.addEventListener("factors-changed",this.onChanged)}disconnectedCallback(){window.removeEventListener(N,this.onChanged),this.removeEventListener("factors-changed",this.onChanged),super.disconnectedCallback(),this.offSession?.()}async load(){const e=++this.seq,s=this.ov??Oe,[t,n,a,o]=await Promise.all([_(ce,s.totp),_(de,s.passkeys),_(M,s.deviceKeys),_(U,s.tokens)]),p=g(t)?.enabled?await _(pe,s.recovery):{at:"ready",value:null};e===this.seq&&(this.ov={totp:t,passkeys:n,deviceKeys:a,tokens:o,recovery:p})}failed(e){const s={totp:r("אפליקציית אימות"),passkeys:r("מפתחות גישה"),deviceKeys:r("מפתחות טלפון"),recovery:D("secondFactor.recoveryTitle"),tokens:r("אסימונים ארוכי טווח")},t=Object.keys(s).filter(a=>e[a].at==="failed");if(!t.length)return l;const n=e[t[0]];return i`<div data-sec-failed>${he({heading:r("לא נטען: {list}",{list:t.map(a=>s[a]).join(", ")}),error:n.at==="failed"?n.error:void 0,retry:()=>this.load()})}</div>`}line(e,s,t,n,a="on"){return i`<li data-sec-line=${e} data-state=${a}><sw-icon name=${s} size=${16}></sw-icon><span class="l">${t}</span><span class="v">${n}</span></li>`}renderOverview(){const e=this.ov;if(!e)return i`<div class="muted" data-sec-loading>${r("טוען…")}</div>`;const s=y=>y===0?r("אין"):String(y),[t,n,a,o,p]=[g(e.totp),g(e.passkeys),g(e.deviceKeys),g(e.recovery),g(e.tokens)],K=n?.available?n.credentials.length:null,S=p?p.tokens.filter(y=>y.kind==="long_lived").length:null,j=[t?this.line("totp","shield",r("אפליקציית אימות"),t.enabled?D("secondFactor.on"):D("secondFactor.off"),t.enabled?"on":"off"):null,K!==null?this.line("passkeys","lock",r("מפתחות גישה"),s(K),K?"on":"off"):null,a?this.line("device-keys","sensor",r("מפתחות טלפון"),s(a.keys.length),a.keys.length?"on":"off"):null,o?this.line("recovery","list",D("secondFactor.recoveryTitle"),o.total?r("{n} מתוך {total}",{n:o.remaining,total:o.total}):r("אין"),o.low||!o.total?"warn":"on"):null,S!==null?this.line("long-lived","link",r("אסימונים ארוכי טווח"),s(S),S?"warn":"off"):null].filter(y=>y!==null);return i`${this.failed(e)}${j.length?i`<ul class="ov" aria-label=${r("סיכום האבטחה")} data-sec-overview>${j}</ul>`:l}`}render(){return i`
      <sw-own-blocks></sw-own-blocks>
      ${this.renderOverview()}
      ${this.local?i`<section data-sec-block="password"><sw-password-change></sw-password-change></section>`:l}
      <section data-sec-block="totp" aria-labelledby="h-totp"><h3 id="h-totp">${r("אפליקציית אימות וקודי שחזור")}</h3><sw-second-factor></sw-second-factor></section>
      <section data-sec-block="passkeys"><sw-passkeys></sw-passkeys></section>
      <section data-sec-block="device-keys" aria-labelledby="h-dk"><h3 id="h-dk">${r("מפתחות טלפון")}</h3><sw-device-keys></sw-device-keys></section>
      <section data-sec-block="tokens" aria-labelledby="h-tk"><h3 id="h-tk">${r("אסימוני גישה")}</h3><sw-access-tokens></sw-access-tokens></section>
    `}};C.styles=P`
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    .ov {
      list-style: none;
      margin: 0;
      padding: var(--sw-s-1) var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      display: flex;
      flex-direction: column;
    }
    .ov li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
    }
    .ov li + li {
      border-block-start: thin solid var(--sw-border);
    }
    .ov sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    .ov li[data-state='on'] sw-icon {
      color: var(--sw-accent);
    }
    .ov li[data-state='warn'] sw-icon,
    .ov li[data-state='warn'] .v {
      color: var(--sw-warning-text);
    }
    .l {
      flex: 1;
      min-inline-size: 0;
      color: var(--sw-text);
    }
    .v {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
      unicode-bidi: isolate;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    section + section {
      padding-block-start: var(--sw-s-3);
      border-block-start: thin solid var(--sw-border);
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
  `;L([d()],C.prototype,"ov",2);L([d()],C.prototype,"local",2);C=L([E("sw-account-security")],C);export{C as SwAccountSecurity};
