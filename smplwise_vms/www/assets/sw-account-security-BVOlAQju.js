import{n as A,o as c,a as E,z as y,B as a,c as L,A as l,b as i,q as K,bl as N,bm as T,bk as d,cC as R,S as D,y as g}from"./index-D41VHIkH.js";import"./sw-second-factor-tXHQ8X7E.js";import"./sw-passkeys-x6mLeqMQ.js";import{deviceKeyEnrolment as j,appDeviceKey as q,listDeviceKeys as F,adoptPendingKey as U,revokeDeviceKey as B,registerDeviceKey as V,DeviceKeyNotKept as G,DeviceKeyOutcomeUnknown as H,DeviceKeyCancelled as M,PHONE_KEY_APP_VERSION as Y}from"./factor-screens-BwPkK9H0.js";import{b as $}from"./remote-Be3ihY6G.js";import{o as J}from"./passkey-only-CaSnZEMA.js";import{s as Q,r as W}from"./second-factor-D28nEk1n.js";import{l as X}from"./load-state-DmBc39yE.js";import{L as b,v as f,r as Z}from"./load-state-logic-BQY85pC8.js";import"./sw-logo-art-PLtEZJxU.js";import"./qrcode-CWKHzRGU.js";import"./step-up-passkey-CE2LxHM2.js";import"./local-identity-CBMwBxYI.js";import"./confirm-dialog-D8pRy_oV.js";var ee=Object.defineProperty,se=Object.getOwnPropertyDescriptor,h=(e,s,t,n)=>{for(var r=n>1?void 0:n?se(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(r=(n?p(s,t,r):p(r))||r);return n&&r&&ee(s,t,r),r};const ae={hardware:{label:()=>a("מאומת בחומרה"),kind:"live"},software:{label:()=>a("מפתח תוכנה"),kind:"partial"},none:{label:()=>a("ללא אימות מכשיר"),kind:"neutral"},failed:{label:()=>a("אימות המכשיר נכשל"),kind:"partial"},not_checked:null};let v=class extends E{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed="",this.enrol="no_app",this.app=null,this.label="",this.adding=!1,this.listFailed=!1,this.appKnown=!1}connectedCallback(){super.connectedCallback(),this.enrol=j(),this.load()}async readApp(){return this.enrol==="ready"?q():null}async load(){this.appKnown=!1;const e=this.readApp();let s=null,t="";try{s=await F()}catch(r){t=y(r)}this.listFailed=!s,this.error=t,this.data=s??{keys:[],auth_kind:"biometric_or_screen_lock",attestation:"off",max:0};let n=await e;if(s&&n?.pendingFp)try{await U(s,n)&&(this.message=a("מפתח הטלפון שנרשם קודם נשמר עכשיו בטלפון הזה."),n=await this.readApp(),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0})))}catch(r){this.error=this.explain(r)}this.app=n,this.appKnown=!0}async revoke(e){if(this.armed!==e.id){this.armed=e.id;return}this.armed="",this.busy=!0,this.message="",this.error="";let s="";try{await B(e.id),this.message=a("מפתח הטלפון בוטל."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=y(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async add(e){if(e.preventDefault(),this.busy||this.adding)return;this.adding=!0,this.busy=!0,this.armed="",this.message="",this.error="";let s="";try{await V(this.label),this.label="",this.message=a("מפתח הטלפון נוסף. מעכשיו אפשר לאשר פעולות בטלפון הזה."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=this.explain(t),this.error=s}finally{this.adding=!1,this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}explain(e){if(e instanceof G)return a("המפתח נרשם בחשבון, אבל האפליקציה לא שמרה אותו. בטלו אותו ברשימה ונסו שוב.");if(e instanceof H)return a("לא התקבלה תשובה מהשרת על הרישום. הטלפון שומר את המפתח הקודם; פתחו שוב את המסך כדי לבדוק אם המפתח נוסף.");if(e instanceof M){const s=e.message;return s==="cancelled"?a("הרישום בוטל בטלפון. המפתח לא נוסף."):s==="no_gesture"?a("לחצו שוב על ״הוספת מפתח בטלפון הזה״."):s==="unavailable"?a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב."):s==="busy"?a("הטלפון כבר מציג בקשת אישור. סיימו אותה ונסו שוב."):a("הטלפון לא הצליח ליצור את המפתח. המפתח לא נוסף.")}return e instanceof L&&e.body.code==="device_key_invalid"&&e.body.details?.reason==="challenge"?a("הזמן לרישום עבר. לחצו שוב על ״הוספת מפתח בטלפון הזה״."):y(e)}renderAdd(e){const s=Y;if(this.listFailed)return l;if(this.enrol==="no_app")return e.keys.length||this.error?l:i`<div class="muted" data-device-keys-empty data-device-keys-no-app>${a("אין מפתחות טלפון. מוסיפים מפתח מתוך אפליקציית Arx ל־Android (גרסה {v} ומעלה): החשבון שלי ‹ אבטחה ‹ מפתחות טלפון.",{v:s})}</div>`;const t=e.keys.length||this.error?l:i`<div class="muted" data-device-keys-empty>${a("אין מפתחות טלפון.")}</div>`;if(this.enrol==="update")return i`${t}<div class="warn" role="note" data-device-keys-update><sw-icon name="warning" size=${14}></sw-icon><span>${a("כדי להוסיף מפתח טלפון צריך לעדכן את אפליקציית Arx ל־Android לגרסה {v} ומעלה.",{v:s})}</span></div>`;const n=this.app;return this.appKnown?n?(n.keyId?e.keys.find(o=>o.id===n.keyId):void 0)?i`${t}<div class="muted" data-device-key-this-has>${a("לטלפון הזה כבר יש מפתח פעיל בחשבון. כדי להחליף אותו, בטלו אותו קודם.")}</div>`:n.available?e.max>0&&e.keys.length>=e.max?i`${t}<div class="muted" data-device-key-limit>${a("הגעת למספר המרבי של מפתחות טלפון. בטלו מפתח ישן כדי להוסיף.")}</div>`:i`${t}<form class="add" data-device-key-add @submit=${o=>void this.add(o)}>
        <input type="text" maxlength="60" aria-label=${a("שם הטלפון (לא חובה)")} placeholder=${a("שם הטלפון (לא חובה)")} .value=${this.label} ?disabled=${this.busy}
          data-device-key-label @input=${o=>this.label=o.target.value} />
        <sw-button size="sm" variant="primary" icon="plus" ?disabled=${this.busy} data-device-key-add-button @click=${o=>void this.add(o)}>${this.adding?a("ממתין לאישור בטלפון…"):a("הוספת מפתח בטלפון הזה")}</sw-button>
      </form>
      <div class="muted" data-device-key-add-note>${a("הטלפון יבקש טביעת אצבע, זיהוי פנים או נעילת מסך. המפתח נשאר בטלפון; השרת שומר רק את החלק הציבורי שלו.")}</div>
      ${n.exists?i`<div class="muted" data-device-key-replaces>${a("בטלפון שמור מפתח קודם שאינו פעיל בחשבון הזה. הוספה תחליף אותו.")}</div>`:l}`:i`${t}<div class="warn" role="note" data-device-key-unavailable><sw-icon name="warning" size=${14}></sw-icon><span>${a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב.")}</span></div>`:i`${t}<div class="warn" role="note" data-device-key-app-silent><sw-icon name="warning" size=${14}></sw-icon><span>${a("האפליקציה לא ענתה. סגרו ופתחו את המסך שוב.")}</span></div>`:i`${t}<div class="muted" data-device-key-checking>${a("בודק את המפתח בטלפון…")}</div>`}renderRow(e){const s=ae[e.attested],t=this.armed===e.id;return i`<li data-device-key=${e.id} data-attested=${e.attested}>
      <sw-icon name="sensor" size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="name">${e.label||a("טלפון")}</span>
          ${s?i`<sw-badge kind=${s.kind} label=${s.label()} data-device-key-attested></sw-badge>`:l}
          ${e.counts===!1?i`<sw-badge kind="partial" label=${a("לא נספר")} data-device-key-off></sw-badge>`:l}
          ${this.app?.keyId===e.id?i`<sw-badge kind="neutral" label=${a("הטלפון הזה")} data-device-key-this></sw-badge>`:l}
        </div>
        <div class="sub">
          <span>${e.auth_kind==="biometric"?a("טביעת אצבע או פנים"):a("טביעת אצבע, פנים או נעילת מסך")}</span>
          <span>· ${a("נוסף {when}",{when:$(e.created_at)})}</span>
          ${e.last_used_at?i`<span>· ${a("בשימוש {when}",{when:$(e.last_used_at)})}</span>`:l}
          ${e.last_used_at&&e.last_used_addr?i`<span class="ltr-iso" data-last-used-addr title=${a("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e.last_used_addr}</bdi></span>`:l}
        </div>
      </div>
      <span class="acts">
        <sw-button size="sm" variant=${t?"danger":"ghost"} icon="trash" data-revoke-device-key ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${t?a("לבטל?"):a("בטל")}</sw-button>
        ${t?i`<sw-button size="sm" variant="ghost" data-revoke-device-key-cancel @click=${()=>this.armed=""}>${a("ביטול")}</sw-button>`:l}
      </span>
    </li>`}render(){const e=this.data;return e===null?i`<div class="muted">${a("טוען…")}</div>`:i`
      ${e.keys.length?i`<ul data-device-keys-list>${e.keys.map(s=>this.renderRow(s))}</ul>`:l}
      ${this.renderAdd(e)}
      ${e.keys.some(s=>s.counts===!1)?i`<div class="warn" role="note" data-device-keys-required><sw-icon name="warning" size=${14}></sw-icon><span>${a("מפתח שאינו מאומת בחומרה אינו נספר. רשום אותו מחדש באפליקציה.")}</span></div>`:l}
      ${this.message?i`<div class="ok" role="status" data-device-keys-message>${this.message}</div>`:l}
      ${this.error?i`<div class="err" role="alert" data-device-keys-error>${this.error}</div>`:l}
    `}};v.styles=A`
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
  `;h([c()],v.prototype,"data",2);h([c()],v.prototype,"error",2);h([c()],v.prototype,"message",2);h([c()],v.prototype,"busy",2);h([c()],v.prototype,"armed",2);h([c()],v.prototype,"enrol",2);h([c()],v.prototype,"app",2);h([c()],v.prototype,"label",2);h([c()],v.prototype,"adding",2);h([c()],v.prototype,"listFailed",2);h([c()],v.prototype,"appKnown",2);v=h([K("sw-device-keys")],v);const S=()=>N("auth/tokens"),te=e=>T(`auth/tokens/${encodeURIComponent(e)}`,{method:"DELETE"}),ie=()=>T("auth/tokens",{method:"DELETE"});var re=Object.defineProperty,ne=Object.getOwnPropertyDescriptor,m=(e,s,t,n)=>{for(var r=n>1?void 0:n?ne(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(r=(n?p(s,t,r):p(r))||r);return n&&r&&re(s,t,r),r};const O={long_lived:()=>d("אסימון ארוך טווח"),short_lived:()=>d("כניסה"),unknown:()=>d("אסימון"),app:()=>d("כניסה שמורה באפליקציה")},oe={long_lived:"lock",short_lived:"link",unknown:"link",app:"sensor"},P=e=>i`<span class="ltr-iso" data-last-used-addr title=${d("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e}</bdi></span>`;let u=class extends E{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await S(),this.error=""}catch(e){this.error=y(e),this.data={ha_listed:!1,ha_reason:null,tokens:[],app_enabled:!1}}}async revoke(e){this.busy=!0,this.message="",this.error="";let s="";try{await te(e.id),this.message=d("הכניסה השמורה בוטלה.")}catch(t){s=y(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="",this.error="";let e="";try{const s=await ie();this.message=d("בוטלו {n} כניסות שמורות.",{n:s.revoked})}catch(s){e=y(s),this.error=e}finally{this.busy=!1,await this.load(),e&&!this.error&&(this.error=e)}}renderRow(e){const s=e.name||(e.kind==="short_lived"&&e.client?e.client:O[e.kind]()),t=e.last_used_at??null;return i`<li class=${e.current?"cur":""} data-access-token=${e.id} data-kind=${e.kind} data-source=${e.source}>
      <sw-icon name=${oe[e.kind]} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="ltr-iso name">${s}</span>
          ${e.name||e.kind==="short_lived"&&e.client?i`<span class="kind">${O[e.kind]()}</span>`:l}
          ${e.current?i`<sw-badge kind="recorded" label=${d("המכשיר הזה")} data-current></sw-badge>`:l}
          ${e.kind==="long_lived"?i`<sw-badge kind="partial" label=${d("ללא אימות חוזר")} data-exempt></sw-badge>`:l}
        </div>
        <div class="sub">
          ${e.created_at?i`<span>${d("נוצר {when}",{when:$(e.created_at)})}</span>`:l}
          ${t?i`<span>· ${d("בשימוש {when}",{when:$(t)})}</span>${e.last_used_addr?P(e.last_used_addr):l}`:l}
          ${e.used_in_arx&&e.arx_last_seen_at?i`<span data-used-in-arx>· ${d("ב־Arx מבחוץ {when}",{when:$(e.arx_last_seen_at)})}</span>${e.arx_address?P(e.arx_address):l}`:e.source==="ha"?i`<span>· ${d("לא שימש מבחוץ ב־Arx")}</span>`:l}
          ${e.expires_at?i`<span>· ${d("בתוקף עד {when}",{when:R(new Date(e.expires_at))})}</span>`:l}
        </div>
      </div>
      ${e.revocable?i`<sw-button size="sm" variant="ghost" icon="logout" data-revoke-token ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${d("בטל")}</sw-button>`:l}
    </li>`}renderNote(e){if(e.ha_listed||e.ha_reason==="local_user")return l;const s=e.ha_reason==="local_channel"?d("רשימת האסימונים של תשתית המערכת מוצגת בכניסה מרחוק. כאן מוצג רק מה ש־Arx ראה."):e.ha_reason==="ha_unavailable"?d("תשתית המערכת לא זמינה כרגע. מוצג מה ש־Arx ראה."):d("הכניסה הזו אינה מחזיקה אסימון של תשתית המערכת. מוצג מה ש־Arx ראה.");return i`<div class="muted" data-tokens-note=${e.ha_reason??""}>${s}</div>`}render(){const e=this.data;if(e===null)return i`<div class="muted">${d("טוען אסימונים…")}</div>`;const s=e.tokens,t=s.filter(o=>o.kind!=="app"),n=s.filter(o=>o.kind==="app"),r=t.some(o=>o.kind==="long_lived");return i`
      ${this.renderNote(e)}
      ${s.length?i`<ul data-access-tokens-list>${t.map(o=>this.renderRow(o))}${n.map(o=>this.renderRow(o))}</ul>`:this.error?l:i`<div class="muted" data-access-tokens-empty>${d("אין אסימוני גישה.")}</div>`}
      ${r?i`<div class="warn" role="note" data-long-lived-note>
            <sw-icon name="warning" size=${14}></sw-icon>
            <span>${d("אסימון ארוך טווח נכנס בלי אימות חוזר לפני שינויים. אם אינך מזהה אותו, בטל אותו בתשתית המערכת.")}</span>
          </div>`:l}
      ${e.ha_reason!=="local_user"&&(t.length||!e.ha_listed)?i`<div class="muted" data-ha-hint>${d("את אסימוני תשתית המערכת מבטלים בתשתית המערכת: פרופיל ‹ אבטחה. Arx לא משנה אותם.")}</div>`:l}
      ${n.length>1?i`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-revoke-all-tokens ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?d("לאשר? כל הכניסות השמורות יבוטלו"):d("בטל את כל הכניסות השמורות")}
            </sw-button>
            ${this.armed?i`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${d("ביטול")}</sw-button>`:l}
          </div>`:l}
      ${this.message?i`<div class="ok" role="status" data-access-tokens-message>${this.message}</div>`:l}
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:l}
    `}};u.styles=A`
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
  `;m([c()],u.prototype,"data",2);m([c()],u.prototype,"error",2);m([c()],u.prototype,"message",2);m([c()],u.prototype,"busy",2);m([c()],u.prototype,"armed",2);u=m([K("sw-access-tokens")],u);var le=Object.defineProperty,de=Object.getOwnPropertyDescriptor,I=(e,s,t,n)=>{for(var r=n>1?void 0:n?de(s,t):s,o=e.length-1,p;o>=0;o--)(p=e[o])&&(r=(n?p(s,t,r):p(r))||r);return n&&r&&le(s,t,r),r};const k=(e,s)=>Z(async()=>{try{return await e()}catch(t){if(t instanceof L&&[403,404,501].includes(t.status))return null;throw t}},s),ce={totp:b,passkeys:b,deviceKeys:b,tokens:b,recovery:b};let x=class extends E{constructor(){super(...arguments),this.ov=null,this.onChanged=()=>void this.load(),this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),window.addEventListener(D,this.onChanged),this.addEventListener("factors-changed",this.onChanged)}disconnectedCallback(){window.removeEventListener(D,this.onChanged),this.removeEventListener("factors-changed",this.onChanged),super.disconnectedCallback()}async load(){const e=++this.seq,s=this.ov??ce,[t,n,r,o]=await Promise.all([k(Q,s.totp),k(J,s.passkeys),k(F,s.deviceKeys),k(S,s.tokens)]),p=f(t)?.enabled?await k(W,s.recovery):{at:"ready",value:null};e===this.seq&&(this.ov={totp:t,passkeys:n,deviceKeys:r,tokens:o,recovery:p})}failed(e){const s={totp:a("אפליקציית אימות"),passkeys:a("מפתחות גישה"),deviceKeys:a("מפתחות טלפון"),recovery:g("secondFactor.recoveryTitle"),tokens:a("אסימונים ארוכי טווח")},t=Object.keys(s).filter(r=>e[r].at==="failed");if(!t.length)return l;const n=e[t[0]];return i`<div data-sec-failed>${X({heading:a("לא נטען: {list}",{list:t.map(r=>s[r]).join(", ")}),error:n.at==="failed"?n.error:void 0,retry:()=>this.load()})}</div>`}line(e,s,t,n,r="on"){return i`<li data-sec-line=${e} data-state=${r}><sw-icon name=${s} size=${16}></sw-icon><span class="l">${t}</span><span class="v">${n}</span></li>`}renderOverview(){const e=this.ov;if(!e)return i`<div class="muted" data-sec-loading>${a("טוען…")}</div>`;const s=w=>w===0?a("אין"):String(w),[t,n,r,o,p]=[f(e.totp),f(e.passkeys),f(e.deviceKeys),f(e.recovery),f(e.tokens)],_=n?.available?n.credentials.length:null,z=p?p.tokens.filter(w=>w.kind==="long_lived").length:null,C=[t?this.line("totp","shield",a("אפליקציית אימות"),t.enabled?g("secondFactor.on"):g("secondFactor.off"),t.enabled?"on":"off"):null,_!==null?this.line("passkeys","lock",a("מפתחות גישה"),s(_),_?"on":"off"):null,r?this.line("device-keys","sensor",a("מפתחות טלפון"),s(r.keys.length),r.keys.length?"on":"off"):null,o?this.line("recovery","list",g("secondFactor.recoveryTitle"),o.total?a("{n} מתוך {total}",{n:o.remaining,total:o.total}):a("אין"),o.low||!o.total?"warn":"on"):null,z!==null?this.line("long-lived","link",a("אסימונים ארוכי טווח"),s(z),z?"warn":"off"):null].filter(w=>w!==null);return i`${this.failed(e)}${C.length?i`<ul class="ov" aria-label=${a("סיכום האבטחה")} data-sec-overview>${C}</ul>`:l}`}render(){return i`
      ${this.renderOverview()}
      <section data-sec-block="totp" aria-labelledby="h-totp"><h3 id="h-totp">${a("אפליקציית אימות וקודי שחזור")}</h3><sw-second-factor></sw-second-factor></section>
      <section data-sec-block="passkeys"><sw-passkeys></sw-passkeys></section>
      <section data-sec-block="device-keys" aria-labelledby="h-dk"><h3 id="h-dk">${a("מפתחות טלפון")}</h3><sw-device-keys></sw-device-keys></section>
      <section data-sec-block="tokens" aria-labelledby="h-tk"><h3 id="h-tk">${a("אסימוני גישה")}</h3><sw-access-tokens></sw-access-tokens></section>
    `}};x.styles=A`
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
  `;I([c()],x.prototype,"ov",2);x=I([K("sw-account-security")],x);export{x as SwAccountSecurity};
