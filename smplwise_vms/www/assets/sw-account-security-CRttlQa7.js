import{j as k,k as c,a as $,q as u,v as a,c as D,A as o,b as i,mt as m,m as x,bh as P,bw as E,cN as d,fo as O,S as _,o as g}from"./index-BxUB76hT.js";import"./sw-second-factor-k5bxVKqR.js";import"./sw-passkeys-Dhv9Ukuf.js";import{deviceKeyEnrolment as L,appDeviceKey as T,listDeviceKeys as A,adoptPendingKey as S,revokeDeviceKey as F,registerDeviceKey as I,DeviceKeyNotKept as N,DeviceKeyOutcomeUnknown as R,DeviceKeyCancelled as j,PHONE_KEY_APP_VERSION as q}from"./factor-screens-BRd1MnpN.js";import{o as U}from"./passkey-only-B18oE_6v.js";import{s as M,r as V}from"./second-factor-BqXNb3fs.js";import"./sw-logo-art-PLtEZJxU.js";import"./qrcode-CWKHzRGU.js";import"./step-up-passkey-DWREo2Gy.js";import"./local-identity-C0xTsdPD.js";import"./confirm-dialog-CWoNXYsm.js";var Y=Object.defineProperty,B=Object.getOwnPropertyDescriptor,h=(e,s,t,l)=>{for(var r=l>1?void 0:l?B(s,t):s,n=e.length-1,v;n>=0;n--)(v=e[n])&&(r=(l?v(s,t,r):v(r))||r);return l&&r&&Y(s,t,r),r};const H={hardware:{label:()=>a("מאומת בחומרה"),kind:"live"},software:{label:()=>a("מפתח תוכנה"),kind:"partial"},none:{label:()=>a("ללא אימות מכשיר"),kind:"neutral"},failed:{label:()=>a("אימות המכשיר נכשל"),kind:"partial"},not_checked:null};let p=class extends ${constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed="",this.enrol="no_app",this.app=null,this.label="",this.adding=!1,this.listFailed=!1,this.appKnown=!1}connectedCallback(){super.connectedCallback(),this.enrol=L(),this.load()}async readApp(){return this.enrol==="ready"?T():null}async load(){this.appKnown=!1;const e=this.readApp();let s=null,t="";try{s=await A()}catch(r){t=u(r)}this.listFailed=!s,this.error=t,this.data=s??{keys:[],auth_kind:"biometric_or_screen_lock",attestation:"off",max:0};let l=await e;if(s&&l?.pendingFp)try{await S(s,l)&&(this.message=a("מפתח הטלפון שנרשם קודם נשמר עכשיו בטלפון הזה."),l=await this.readApp(),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0})))}catch(r){this.error=this.explain(r)}this.app=l,this.appKnown=!0}async revoke(e){if(this.armed!==e.id){this.armed=e.id;return}this.armed="",this.busy=!0,this.message="",this.error="";let s="";try{await F(e.id),this.message=a("מפתח הטלפון בוטל."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=u(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async add(e){if(e.preventDefault(),this.busy||this.adding)return;this.adding=!0,this.busy=!0,this.armed="",this.message="",this.error="";let s="";try{await I(this.label),this.label="",this.message=a("מפתח הטלפון נוסף. מעכשיו אפשר לאשר פעולות בטלפון הזה."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(t){s=this.explain(t),this.error=s}finally{this.adding=!1,this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}explain(e){if(e instanceof N)return a("המפתח נרשם בחשבון, אבל האפליקציה לא שמרה אותו. בטלו אותו ברשימה ונסו שוב.");if(e instanceof R)return a("לא התקבלה תשובה מהשרת על הרישום. הטלפון שומר את המפתח הקודם; פתחו שוב את המסך כדי לבדוק אם המפתח נוסף.");if(e instanceof j){const s=e.message;return s==="cancelled"?a("הרישום בוטל בטלפון. המפתח לא נוסף."):s==="no_gesture"?a("לחצו שוב על ״הוספת מפתח בטלפון הזה״."):s==="unavailable"?a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב."):s==="busy"?a("הטלפון כבר מציג בקשת אישור. סיימו אותה ונסו שוב."):a("הטלפון לא הצליח ליצור את המפתח. המפתח לא נוסף.")}return e instanceof D&&e.body.code==="device_key_invalid"&&e.body.details?.reason==="challenge"?a("הזמן לרישום עבר. לחצו שוב על ״הוספת מפתח בטלפון הזה״."):u(e)}renderAdd(e){const s=q;if(this.listFailed)return o;if(this.enrol==="no_app")return e.keys.length||this.error?o:i`<div class="muted" data-device-keys-empty data-device-keys-no-app>${a("אין מפתחות טלפון. מוסיפים מפתח מתוך אפליקציית Arx ל־Android (גרסה {v} ומעלה): החשבון שלי ‹ אבטחה ‹ מפתחות טלפון.",{v:s})}</div>`;const t=e.keys.length||this.error?o:i`<div class="muted" data-device-keys-empty>${a("אין מפתחות טלפון.")}</div>`;if(this.enrol==="update")return i`${t}<div class="warn" role="note" data-device-keys-update><sw-icon name="warning" size=${14}></sw-icon><span>${a("כדי להוסיף מפתח טלפון צריך לעדכן את אפליקציית Arx ל־Android לגרסה {v} ומעלה.",{v:s})}</span></div>`;const l=this.app;return this.appKnown?l?(l.keyId?e.keys.find(n=>n.id===l.keyId):void 0)?i`${t}<div class="muted" data-device-key-this-has>${a("לטלפון הזה כבר יש מפתח פעיל בחשבון. כדי להחליף אותו, בטלו אותו קודם.")}</div>`:l.available?e.max>0&&e.keys.length>=e.max?i`${t}<div class="muted" data-device-key-limit>${a("הגעת למספר המרבי של מפתחות טלפון. בטלו מפתח ישן כדי להוסיף.")}</div>`:i`${t}<form class="add" data-device-key-add @submit=${n=>void this.add(n)}>
        <input type="text" maxlength="60" aria-label=${a("שם הטלפון (לא חובה)")} placeholder=${a("שם הטלפון (לא חובה)")} .value=${this.label} ?disabled=${this.busy}
          data-device-key-label @input=${n=>this.label=n.target.value} />
        <sw-button size="sm" variant="primary" icon="plus" ?disabled=${this.busy} data-device-key-add-button @click=${n=>void this.add(n)}>${this.adding?a("ממתין לאישור בטלפון…"):a("הוספת מפתח בטלפון הזה")}</sw-button>
      </form>
      <div class="muted" data-device-key-add-note>${a("הטלפון יבקש טביעת אצבע, זיהוי פנים או נעילת מסך. המפתח נשאר בטלפון; השרת שומר רק את החלק הציבורי שלו.")}</div>
      ${l.exists?i`<div class="muted" data-device-key-replaces>${a("בטלפון שמור מפתח קודם שאינו פעיל בחשבון הזה. הוספה תחליף אותו.")}</div>`:o}`:i`${t}<div class="warn" role="note" data-device-key-unavailable><sw-icon name="warning" size=${14}></sw-icon><span>${a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב.")}</span></div>`:i`${t}<div class="warn" role="note" data-device-key-app-silent><sw-icon name="warning" size=${14}></sw-icon><span>${a("האפליקציה לא ענתה. סגרו ופתחו את המסך שוב.")}</span></div>`:i`${t}<div class="muted" data-device-key-checking>${a("בודק את המפתח בטלפון…")}</div>`}renderRow(e){const s=H[e.attested],t=this.armed===e.id;return i`<li data-device-key=${e.id} data-attested=${e.attested}>
      <sw-icon name="sensor" size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="name">${e.label||a("טלפון")}</span>
          ${s?i`<sw-badge kind=${s.kind} label=${s.label()} data-device-key-attested></sw-badge>`:o}
          ${e.counts===!1?i`<sw-badge kind="partial" label=${a("לא נספר")} data-device-key-off></sw-badge>`:o}
          ${this.app?.keyId===e.id?i`<sw-badge kind="neutral" label=${a("הטלפון הזה")} data-device-key-this></sw-badge>`:o}
        </div>
        <div class="sub">
          <span>${e.auth_kind==="biometric"?a("טביעת אצבע או פנים"):a("טביעת אצבע, פנים או נעילת מסך")}</span>
          <span>· ${a("נוסף {when}",{when:m(e.created_at)})}</span>
          ${e.last_used_at?i`<span>· ${a("בשימוש {when}",{when:m(e.last_used_at)})}</span>`:o}
        </div>
      </div>
      <span class="acts">
        <sw-button size="sm" variant=${t?"danger":"ghost"} icon="trash" data-revoke-device-key ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${t?a("לבטל?"):a("בטל")}</sw-button>
        ${t?i`<sw-button size="sm" variant="ghost" data-revoke-device-key-cancel @click=${()=>this.armed=""}>${a("ביטול")}</sw-button>`:o}
      </span>
    </li>`}render(){const e=this.data;return e===null?i`<div class="muted">${a("טוען…")}</div>`:i`
      ${e.keys.length?i`<ul data-device-keys-list>${e.keys.map(s=>this.renderRow(s))}</ul>`:o}
      ${this.renderAdd(e)}
      ${e.keys.some(s=>s.counts===!1)?i`<div class="warn" role="note" data-device-keys-required><sw-icon name="warning" size=${14}></sw-icon><span>${a("מפתח שאינו מאומת בחומרה אינו נספר. רשום אותו מחדש באפליקציה.")}</span></div>`:o}
      ${this.message?i`<div class="ok" role="status" data-device-keys-message>${this.message}</div>`:o}
      ${this.error?i`<div class="err" role="alert" data-device-keys-error>${this.error}</div>`:o}
    `}};p.styles=k`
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
  `;h([c()],p.prototype,"data",2);h([c()],p.prototype,"error",2);h([c()],p.prototype,"message",2);h([c()],p.prototype,"busy",2);h([c()],p.prototype,"armed",2);h([c()],p.prototype,"enrol",2);h([c()],p.prototype,"app",2);h([c()],p.prototype,"label",2);h([c()],p.prototype,"adding",2);h([c()],p.prototype,"listFailed",2);h([c()],p.prototype,"appKnown",2);p=h([x("sw-device-keys")],p);const K=()=>P("auth/tokens"),G=e=>E(`auth/tokens/${encodeURIComponent(e)}`,{method:"DELETE"}),J=()=>E("auth/tokens",{method:"DELETE"});var Q=Object.defineProperty,W=Object.getOwnPropertyDescriptor,f=(e,s,t,l)=>{for(var r=l>1?void 0:l?W(s,t):s,n=e.length-1,v;n>=0;n--)(v=e[n])&&(r=(l?v(s,t,r):v(r))||r);return l&&r&&Q(s,t,r),r};const z={long_lived:()=>d("אסימון ארוך טווח"),short_lived:()=>d("כניסה"),unknown:()=>d("אסימון"),app:()=>d("כניסה שמורה באפליקציה")},X={long_lived:"lock",short_lived:"link",unknown:"link",app:"sensor"};let w=class extends ${constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await K(),this.error=""}catch(e){this.error=u(e),this.data={ha_listed:!1,ha_reason:null,tokens:[],app_enabled:!1}}}async revoke(e){this.busy=!0,this.message="",this.error="";let s="";try{await G(e.id),this.message=d("הכניסה השמורה בוטלה.")}catch(t){s=u(t),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="",this.error="";let e="";try{const s=await J();this.message=d("בוטלו {n} כניסות שמורות.",{n:s.revoked})}catch(s){e=u(s),this.error=e}finally{this.busy=!1,await this.load(),e&&!this.error&&(this.error=e)}}renderRow(e){const s=e.name||(e.kind==="short_lived"&&e.client?e.client:z[e.kind]()),t=e.last_used_at??null;return i`<li class=${e.current?"cur":""} data-access-token=${e.id} data-kind=${e.kind} data-source=${e.source}>
      <sw-icon name=${X[e.kind]} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="ltr-iso name">${s}</span>
          ${e.name||e.kind==="short_lived"&&e.client?i`<span class="kind">${z[e.kind]()}</span>`:o}
          ${e.current?i`<sw-badge kind="recorded" label=${d("המכשיר הזה")} data-current></sw-badge>`:o}
          ${e.kind==="long_lived"?i`<sw-badge kind="partial" label=${d("ללא אימות חוזר")} data-exempt></sw-badge>`:o}
        </div>
        <div class="sub">
          ${e.created_at?i`<span>${d("נוצר {when}",{when:m(e.created_at)})}</span>`:o}
          ${t?i`<span>· ${d("בשימוש {when}",{when:m(t)})}</span>`:o}
          ${e.used_in_arx&&e.arx_last_seen_at?i`<span data-used-in-arx>· ${d("ב־Arx מבחוץ {when}",{when:m(e.arx_last_seen_at)})}</span>${e.arx_address?i`<span class="ltr-iso">· ${e.arx_address}</span>`:o}`:e.source==="ha"?i`<span>· ${d("לא שימש מבחוץ ב־Arx")}</span>`:o}
          ${e.expires_at?i`<span>· ${d("בתוקף עד {when}",{when:O(new Date(e.expires_at))})}</span>`:o}
        </div>
      </div>
      ${e.revocable?i`<sw-button size="sm" variant="ghost" icon="logout" data-revoke-token ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${d("בטל")}</sw-button>`:o}
    </li>`}renderNote(e){if(e.ha_listed||e.ha_reason==="local_user")return o;const s=e.ha_reason==="local_channel"?d("רשימת האסימונים של תשתית המערכת מוצגת בכניסה מרחוק. כאן מוצג רק מה ש־Arx ראה."):e.ha_reason==="ha_unavailable"?d("תשתית המערכת לא זמינה כרגע. מוצג מה ש־Arx ראה."):d("הכניסה הזו אינה מחזיקה אסימון של תשתית המערכת. מוצג מה ש־Arx ראה.");return i`<div class="muted" data-tokens-note=${e.ha_reason??""}>${s}</div>`}render(){const e=this.data;if(e===null)return i`<div class="muted">${d("טוען אסימונים…")}</div>`;const s=e.tokens,t=s.filter(n=>n.kind!=="app"),l=s.filter(n=>n.kind==="app"),r=t.some(n=>n.kind==="long_lived");return i`
      ${this.renderNote(e)}
      ${s.length?i`<ul data-access-tokens-list>${t.map(n=>this.renderRow(n))}${l.map(n=>this.renderRow(n))}</ul>`:this.error?o:i`<div class="muted" data-access-tokens-empty>${d("אין אסימוני גישה.")}</div>`}
      ${r?i`<div class="warn" role="note" data-long-lived-note>
            <sw-icon name="warning" size=${14}></sw-icon>
            <span>${d("אסימון ארוך טווח נכנס בלי אימות חוזר לפני שינויים. אם אינך מזהה אותו, בטל אותו בתשתית המערכת.")}</span>
          </div>`:o}
      ${e.ha_reason!=="local_user"&&(t.length||!e.ha_listed)?i`<div class="muted" data-ha-hint>${d("את אסימוני תשתית המערכת מבטלים בתשתית המערכת: פרופיל ‹ אבטחה. Arx לא משנה אותם.")}</div>`:o}
      ${l.length>1?i`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-revoke-all-tokens ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?d("לאשר? כל הכניסות השמורות יבוטלו"):d("בטל את כל הכניסות השמורות")}
            </sw-button>
            ${this.armed?i`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${d("ביטול")}</sw-button>`:o}
          </div>`:o}
      ${this.message?i`<div class="ok" role="status" data-access-tokens-message>${this.message}</div>`:o}
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:o}
    `}};w.styles=k`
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
  `;f([c()],w.prototype,"data",2);f([c()],w.prototype,"error",2);f([c()],w.prototype,"message",2);f([c()],w.prototype,"busy",2);f([c()],w.prototype,"armed",2);w=f([x("sw-access-tokens")],w);var Z=Object.defineProperty,ee=Object.getOwnPropertyDescriptor,C=(e,s,t,l)=>{for(var r=l>1?void 0:l?ee(s,t):s,n=e.length-1,v;n>=0;n--)(v=e[n])&&(r=(l?v(s,t,r):v(r))||r);return l&&r&&Z(s,t,r),r};const se={totp:null,passkeys:null,deviceKeys:null,recovery:null,longLived:null},y=async e=>{try{return await e}catch{return null}};let b=class extends ${constructor(){super(...arguments),this.ov=null,this.onChanged=()=>void this.load(),this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),window.addEventListener(_,this.onChanged),this.addEventListener("factors-changed",this.onChanged)}disconnectedCallback(){window.removeEventListener(_,this.onChanged),this.removeEventListener("factors-changed",this.onChanged),super.disconnectedCallback()}async load(){const e=++this.seq,[s,t,l,r]=await Promise.all([y(M()),y(U()),y(A()),y(K())]),n=s?.enabled?await y(V()):null;e===this.seq&&(this.ov={...se,totp:s?s.enabled:null,passkeys:t&&t.available?t.credentials.length:null,deviceKeys:l?l.keys.length:null,recovery:n&&n.total>0?{remaining:n.remaining,total:n.total,low:n.low}:s?.enabled?{remaining:0,total:0,low:!0}:null,longLived:r?r.tokens.filter(v=>v.kind==="long_lived").length:null})}line(e,s,t,l,r="on"){return i`<li data-sec-line=${e} data-state=${r}><sw-icon name=${s} size=${16}></sw-icon><span class="l">${t}</span><span class="v">${l}</span></li>`}renderOverview(){const e=this.ov;if(!e)return i`<div class="muted" data-sec-loading>${a("טוען…")}</div>`;const s=t=>t===0?a("אין"):String(t);return i`<ul class="ov" aria-label=${a("סיכום האבטחה")} data-sec-overview>
      ${e.totp!==null?this.line("totp","shield",a("אפליקציית אימות"),e.totp?g("secondFactor.on"):g("secondFactor.off"),e.totp?"on":"off"):o}
      ${e.passkeys!==null?this.line("passkeys","lock",a("מפתחות גישה"),s(e.passkeys),e.passkeys?"on":"off"):o}
      ${e.deviceKeys!==null?this.line("device-keys","sensor",a("מפתחות טלפון"),s(e.deviceKeys),e.deviceKeys?"on":"off"):o}
      ${e.recovery!==null?this.line("recovery","list",g("secondFactor.recoveryTitle"),e.recovery.total?a("{n} מתוך {total}",{n:e.recovery.remaining,total:e.recovery.total}):a("אין"),e.recovery.low?"warn":"on"):o}
      ${e.longLived!==null?this.line("long-lived","link",a("אסימונים ארוכי טווח"),s(e.longLived),e.longLived?"warn":"off"):o}
    </ul>`}render(){return i`
      ${this.renderOverview()}
      <section data-sec-block="totp" aria-labelledby="h-totp"><h3 id="h-totp">${a("אפליקציית אימות וקודי שחזור")}</h3><sw-second-factor></sw-second-factor></section>
      <section data-sec-block="passkeys"><sw-passkeys></sw-passkeys></section>
      <section data-sec-block="device-keys" aria-labelledby="h-dk"><h3 id="h-dk">${a("מפתחות טלפון")}</h3><sw-device-keys></sw-device-keys></section>
      <section data-sec-block="tokens" aria-labelledby="h-tk"><h3 id="h-tk">${a("אסימוני גישה")}</h3><sw-access-tokens></sw-access-tokens></section>
    `}};b.styles=k`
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
  `;C([c()],b.prototype,"ov",2);b=C([x("sw-account-security")],b);export{b as SwAccountSecurity};
