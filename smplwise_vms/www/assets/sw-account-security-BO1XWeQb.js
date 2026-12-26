import{n as $,o as c,a as k,z as w,B as a,c as P,A as r,b as t,op as m,q as x,bm as O,bn as A,bl as d,fx as L,S as _,y as g}from"./index-DTdGzeDi.js";import"./sw-second-factor-Ba93QLs7.js";import"./sw-passkeys-B2rLA59X.js";import{deviceKeyEnrolment as T,appDeviceKey as S,listDeviceKeys as K,adoptPendingKey as F,revokeDeviceKey as I,registerDeviceKey as R,DeviceKeyNotKept as N,DeviceKeyOutcomeUnknown as j,DeviceKeyCancelled as q,PHONE_KEY_APP_VERSION as U}from"./factor-screens-_qP3NS9r.js";import{o as B}from"./passkey-only-DDez3WvP.js";import{s as M,r as V}from"./second-factor-yPPcm18-.js";import"./sw-logo-art-PLtEZJxU.js";import"./qrcode-CWKHzRGU.js";import"./load-state-CZi-PjH2.js";import"./load-state-logic-BQY85pC8.js";import"./step-up-passkey-C10A_Jgx.js";import"./local-identity-DnI1wO45.js";import"./confirm-dialog-2fx3P_eh.js";var Y=Object.defineProperty,H=Object.getOwnPropertyDescriptor,h=(e,s,i,l)=>{for(var n=l>1?void 0:l?H(s,i):s,o=e.length-1,v;o>=0;o--)(v=e[o])&&(n=(l?v(s,i,n):v(n))||n);return l&&n&&Y(s,i,n),n};const G={hardware:{label:()=>a("מאומת בחומרה"),kind:"live"},software:{label:()=>a("מפתח תוכנה"),kind:"partial"},none:{label:()=>a("ללא אימות מכשיר"),kind:"neutral"},failed:{label:()=>a("אימות המכשיר נכשל"),kind:"partial"},not_checked:null};let p=class extends k{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed="",this.enrol="no_app",this.app=null,this.label="",this.adding=!1,this.listFailed=!1,this.appKnown=!1}connectedCallback(){super.connectedCallback(),this.enrol=T(),this.load()}async readApp(){return this.enrol==="ready"?S():null}async load(){this.appKnown=!1;const e=this.readApp();let s=null,i="";try{s=await K()}catch(n){i=w(n)}this.listFailed=!s,this.error=i,this.data=s??{keys:[],auth_kind:"biometric_or_screen_lock",attestation:"off",max:0};let l=await e;if(s&&l?.pendingFp)try{await F(s,l)&&(this.message=a("מפתח הטלפון שנרשם קודם נשמר עכשיו בטלפון הזה."),l=await this.readApp(),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0})))}catch(n){this.error=this.explain(n)}this.app=l,this.appKnown=!0}async revoke(e){if(this.armed!==e.id){this.armed=e.id;return}this.armed="",this.busy=!0,this.message="",this.error="";let s="";try{await I(e.id),this.message=a("מפתח הטלפון בוטל."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(i){s=w(i),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async add(e){if(e.preventDefault(),this.busy||this.adding)return;this.adding=!0,this.busy=!0,this.armed="",this.message="",this.error="";let s="";try{await R(this.label),this.label="",this.message=a("מפתח הטלפון נוסף. מעכשיו אפשר לאשר פעולות בטלפון הזה."),this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}catch(i){s=this.explain(i),this.error=s}finally{this.adding=!1,this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}explain(e){if(e instanceof N)return a("המפתח נרשם בחשבון, אבל האפליקציה לא שמרה אותו. בטלו אותו ברשימה ונסו שוב.");if(e instanceof j)return a("לא התקבלה תשובה מהשרת על הרישום. הטלפון שומר את המפתח הקודם; פתחו שוב את המסך כדי לבדוק אם המפתח נוסף.");if(e instanceof q){const s=e.message;return s==="cancelled"?a("הרישום בוטל בטלפון. המפתח לא נוסף."):s==="no_gesture"?a("לחצו שוב על ״הוספת מפתח בטלפון הזה״."):s==="unavailable"?a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב."):s==="busy"?a("הטלפון כבר מציג בקשת אישור. סיימו אותה ונסו שוב."):a("הטלפון לא הצליח ליצור את המפתח. המפתח לא נוסף.")}return e instanceof P&&e.body.code==="device_key_invalid"&&e.body.details?.reason==="challenge"?a("הזמן לרישום עבר. לחצו שוב על ״הוספת מפתח בטלפון הזה״."):w(e)}renderAdd(e){const s=U;if(this.listFailed)return r;if(this.enrol==="no_app")return e.keys.length||this.error?r:t`<div class="muted" data-device-keys-empty data-device-keys-no-app>${a("אין מפתחות טלפון. מוסיפים מפתח מתוך אפליקציית Arx ל־Android (גרסה {v} ומעלה): החשבון שלי ‹ אבטחה ‹ מפתחות טלפון.",{v:s})}</div>`;const i=e.keys.length||this.error?r:t`<div class="muted" data-device-keys-empty>${a("אין מפתחות טלפון.")}</div>`;if(this.enrol==="update")return t`${i}<div class="warn" role="note" data-device-keys-update><sw-icon name="warning" size=${14}></sw-icon><span>${a("כדי להוסיף מפתח טלפון צריך לעדכן את אפליקציית Arx ל־Android לגרסה {v} ומעלה.",{v:s})}</span></div>`;const l=this.app;return this.appKnown?l?(l.keyId?e.keys.find(o=>o.id===l.keyId):void 0)?t`${i}<div class="muted" data-device-key-this-has>${a("לטלפון הזה כבר יש מפתח פעיל בחשבון. כדי להחליף אותו, בטלו אותו קודם.")}</div>`:l.available?e.max>0&&e.keys.length>=e.max?t`${i}<div class="muted" data-device-key-limit>${a("הגעת למספר המרבי של מפתחות טלפון. בטלו מפתח ישן כדי להוסיף.")}</div>`:t`${i}<form class="add" data-device-key-add @submit=${o=>void this.add(o)}>
        <input type="text" maxlength="60" aria-label=${a("שם הטלפון (לא חובה)")} placeholder=${a("שם הטלפון (לא חובה)")} .value=${this.label} ?disabled=${this.busy}
          data-device-key-label @input=${o=>this.label=o.target.value} />
        <sw-button size="sm" variant="primary" icon="plus" ?disabled=${this.busy} data-device-key-add-button @click=${o=>void this.add(o)}>${this.adding?a("ממתין לאישור בטלפון…"):a("הוספת מפתח בטלפון הזה")}</sw-button>
      </form>
      <div class="muted" data-device-key-add-note>${a("הטלפון יבקש טביעת אצבע, זיהוי פנים או נעילת מסך. המפתח נשאר בטלפון; השרת שומר רק את החלק הציבורי שלו.")}</div>
      ${l.exists?t`<div class="muted" data-device-key-replaces>${a("בטלפון שמור מפתח קודם שאינו פעיל בחשבון הזה. הוספה תחליף אותו.")}</div>`:r}`:t`${i}<div class="warn" role="note" data-device-key-unavailable><sw-icon name="warning" size=${14}></sw-icon><span>${a("בטלפון הזה לא מוגדרים טביעת אצבע, זיהוי פנים או נעילת מסך. הגדירו אחד מהם ונסו שוב.")}</span></div>`:t`${i}<div class="warn" role="note" data-device-key-app-silent><sw-icon name="warning" size=${14}></sw-icon><span>${a("האפליקציה לא ענתה. סגרו ופתחו את המסך שוב.")}</span></div>`:t`${i}<div class="muted" data-device-key-checking>${a("בודק את המפתח בטלפון…")}</div>`}renderRow(e){const s=G[e.attested],i=this.armed===e.id;return t`<li data-device-key=${e.id} data-attested=${e.attested}>
      <sw-icon name="sensor" size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="name">${e.label||a("טלפון")}</span>
          ${s?t`<sw-badge kind=${s.kind} label=${s.label()} data-device-key-attested></sw-badge>`:r}
          ${e.counts===!1?t`<sw-badge kind="partial" label=${a("לא נספר")} data-device-key-off></sw-badge>`:r}
          ${this.app?.keyId===e.id?t`<sw-badge kind="neutral" label=${a("הטלפון הזה")} data-device-key-this></sw-badge>`:r}
        </div>
        <div class="sub">
          <span>${e.auth_kind==="biometric"?a("טביעת אצבע או פנים"):a("טביעת אצבע, פנים או נעילת מסך")}</span>
          <span>· ${a("נוסף {when}",{when:m(e.created_at)})}</span>
          ${e.last_used_at?t`<span>· ${a("בשימוש {when}",{when:m(e.last_used_at)})}</span>`:r}
          ${e.last_used_at&&e.last_used_addr?t`<span class="ltr-iso" data-last-used-addr title=${a("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e.last_used_addr}</bdi></span>`:r}
        </div>
      </div>
      <span class="acts">
        <sw-button size="sm" variant=${i?"danger":"ghost"} icon="trash" data-revoke-device-key ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${i?a("לבטל?"):a("בטל")}</sw-button>
        ${i?t`<sw-button size="sm" variant="ghost" data-revoke-device-key-cancel @click=${()=>this.armed=""}>${a("ביטול")}</sw-button>`:r}
      </span>
    </li>`}render(){const e=this.data;return e===null?t`<div class="muted">${a("טוען…")}</div>`:t`
      ${e.keys.length?t`<ul data-device-keys-list>${e.keys.map(s=>this.renderRow(s))}</ul>`:r}
      ${this.renderAdd(e)}
      ${e.keys.some(s=>s.counts===!1)?t`<div class="warn" role="note" data-device-keys-required><sw-icon name="warning" size=${14}></sw-icon><span>${a("מפתח שאינו מאומת בחומרה אינו נספר. רשום אותו מחדש באפליקציה.")}</span></div>`:r}
      ${this.message?t`<div class="ok" role="status" data-device-keys-message>${this.message}</div>`:r}
      ${this.error?t`<div class="err" role="alert" data-device-keys-error>${this.error}</div>`:r}
    `}};p.styles=$`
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
  `;h([c()],p.prototype,"data",2);h([c()],p.prototype,"error",2);h([c()],p.prototype,"message",2);h([c()],p.prototype,"busy",2);h([c()],p.prototype,"armed",2);h([c()],p.prototype,"enrol",2);h([c()],p.prototype,"app",2);h([c()],p.prototype,"label",2);h([c()],p.prototype,"adding",2);h([c()],p.prototype,"listFailed",2);h([c()],p.prototype,"appKnown",2);p=h([x("sw-device-keys")],p);const C=()=>O("auth/tokens"),J=e=>A(`auth/tokens/${encodeURIComponent(e)}`,{method:"DELETE"}),Q=()=>A("auth/tokens",{method:"DELETE"});var W=Object.defineProperty,X=Object.getOwnPropertyDescriptor,f=(e,s,i,l)=>{for(var n=l>1?void 0:l?X(s,i):s,o=e.length-1,v;o>=0;o--)(v=e[o])&&(n=(l?v(s,i,n):v(n))||n);return l&&n&&W(s,i,n),n};const z={long_lived:()=>d("אסימון ארוך טווח"),short_lived:()=>d("כניסה"),unknown:()=>d("אסימון"),app:()=>d("כניסה שמורה באפליקציה")},Z={long_lived:"lock",short_lived:"link",unknown:"link",app:"sensor"},E=e=>t`<span class="ltr-iso" data-last-used-addr title=${d("כתובת חלקית (רשת בלבד)")}>· <bdi dir="ltr">${e}</bdi></span>`;let u=class extends k{constructor(){super(...arguments),this.data=null,this.error="",this.message="",this.busy=!1,this.armed=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await C(),this.error=""}catch(e){this.error=w(e),this.data={ha_listed:!1,ha_reason:null,tokens:[],app_enabled:!1}}}async revoke(e){this.busy=!0,this.message="",this.error="";let s="";try{await J(e.id),this.message=d("הכניסה השמורה בוטלה.")}catch(i){s=w(i),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="",this.error="";let e="";try{const s=await Q();this.message=d("בוטלו {n} כניסות שמורות.",{n:s.revoked})}catch(s){e=w(s),this.error=e}finally{this.busy=!1,await this.load(),e&&!this.error&&(this.error=e)}}renderRow(e){const s=e.name||(e.kind==="short_lived"&&e.client?e.client:z[e.kind]()),i=e.last_used_at??null;return t`<li class=${e.current?"cur":""} data-access-token=${e.id} data-kind=${e.kind} data-source=${e.source}>
      <sw-icon name=${Z[e.kind]} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          <span class="ltr-iso name">${s}</span>
          ${e.name||e.kind==="short_lived"&&e.client?t`<span class="kind">${z[e.kind]()}</span>`:r}
          ${e.current?t`<sw-badge kind="recorded" label=${d("המכשיר הזה")} data-current></sw-badge>`:r}
          ${e.kind==="long_lived"?t`<sw-badge kind="partial" label=${d("ללא אימות חוזר")} data-exempt></sw-badge>`:r}
        </div>
        <div class="sub">
          ${e.created_at?t`<span>${d("נוצר {when}",{when:m(e.created_at)})}</span>`:r}
          ${i?t`<span>· ${d("בשימוש {when}",{when:m(i)})}</span>${e.last_used_addr?E(e.last_used_addr):r}`:r}
          ${e.used_in_arx&&e.arx_last_seen_at?t`<span data-used-in-arx>· ${d("ב־Arx מבחוץ {when}",{when:m(e.arx_last_seen_at)})}</span>${e.arx_address?E(e.arx_address):r}`:e.source==="ha"?t`<span>· ${d("לא שימש מבחוץ ב־Arx")}</span>`:r}
          ${e.expires_at?t`<span>· ${d("בתוקף עד {when}",{when:L(new Date(e.expires_at))})}</span>`:r}
        </div>
      </div>
      ${e.revocable?t`<sw-button size="sm" variant="ghost" icon="logout" data-revoke-token ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${d("בטל")}</sw-button>`:r}
    </li>`}renderNote(e){if(e.ha_listed||e.ha_reason==="local_user")return r;const s=e.ha_reason==="local_channel"?d("רשימת האסימונים של תשתית המערכת מוצגת בכניסה מרחוק. כאן מוצג רק מה ש־Arx ראה."):e.ha_reason==="ha_unavailable"?d("תשתית המערכת לא זמינה כרגע. מוצג מה ש־Arx ראה."):d("הכניסה הזו אינה מחזיקה אסימון של תשתית המערכת. מוצג מה ש־Arx ראה.");return t`<div class="muted" data-tokens-note=${e.ha_reason??""}>${s}</div>`}render(){const e=this.data;if(e===null)return t`<div class="muted">${d("טוען אסימונים…")}</div>`;const s=e.tokens,i=s.filter(o=>o.kind!=="app"),l=s.filter(o=>o.kind==="app"),n=i.some(o=>o.kind==="long_lived");return t`
      ${this.renderNote(e)}
      ${s.length?t`<ul data-access-tokens-list>${i.map(o=>this.renderRow(o))}${l.map(o=>this.renderRow(o))}</ul>`:this.error?r:t`<div class="muted" data-access-tokens-empty>${d("אין אסימוני גישה.")}</div>`}
      ${n?t`<div class="warn" role="note" data-long-lived-note>
            <sw-icon name="warning" size=${14}></sw-icon>
            <span>${d("אסימון ארוך טווח נכנס בלי אימות חוזר לפני שינויים. אם אינך מזהה אותו, בטל אותו בתשתית המערכת.")}</span>
          </div>`:r}
      ${e.ha_reason!=="local_user"&&(i.length||!e.ha_listed)?t`<div class="muted" data-ha-hint>${d("את אסימוני תשתית המערכת מבטלים בתשתית המערכת: פרופיל ‹ אבטחה. Arx לא משנה אותם.")}</div>`:r}
      ${l.length>1?t`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-revoke-all-tokens ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?d("לאשר? כל הכניסות השמורות יבוטלו"):d("בטל את כל הכניסות השמורות")}
            </sw-button>
            ${this.armed?t`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${d("ביטול")}</sw-button>`:r}
          </div>`:r}
      ${this.message?t`<div class="ok" role="status" data-access-tokens-message>${this.message}</div>`:r}
      ${this.error?t`<div class="err" role="alert">${this.error}</div>`:r}
    `}};u.styles=$`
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
  `;f([c()],u.prototype,"data",2);f([c()],u.prototype,"error",2);f([c()],u.prototype,"message",2);f([c()],u.prototype,"busy",2);f([c()],u.prototype,"armed",2);u=f([x("sw-access-tokens")],u);var ee=Object.defineProperty,se=Object.getOwnPropertyDescriptor,D=(e,s,i,l)=>{for(var n=l>1?void 0:l?se(s,i):s,o=e.length-1,v;o>=0;o--)(v=e[o])&&(n=(l?v(s,i,n):v(n))||n);return l&&n&&ee(s,i,n),n};const ae={totp:null,passkeys:null,deviceKeys:null,recovery:null,longLived:null},y=async e=>{try{return await e}catch{return null}};let b=class extends k{constructor(){super(...arguments),this.ov=null,this.onChanged=()=>void this.load(),this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),window.addEventListener(_,this.onChanged),this.addEventListener("factors-changed",this.onChanged)}disconnectedCallback(){window.removeEventListener(_,this.onChanged),this.removeEventListener("factors-changed",this.onChanged),super.disconnectedCallback()}async load(){const e=++this.seq,[s,i,l,n]=await Promise.all([y(M()),y(B()),y(K()),y(C())]),o=s?.enabled?await y(V()):null;e===this.seq&&(this.ov={...ae,totp:s?s.enabled:null,passkeys:i&&i.available?i.credentials.length:null,deviceKeys:l?l.keys.length:null,recovery:o&&o.total>0?{remaining:o.remaining,total:o.total,low:o.low}:s?.enabled?{remaining:0,total:0,low:!0}:null,longLived:n?n.tokens.filter(v=>v.kind==="long_lived").length:null})}line(e,s,i,l,n="on"){return t`<li data-sec-line=${e} data-state=${n}><sw-icon name=${s} size=${16}></sw-icon><span class="l">${i}</span><span class="v">${l}</span></li>`}renderOverview(){const e=this.ov;if(!e)return t`<div class="muted" data-sec-loading>${a("טוען…")}</div>`;const s=i=>i===0?a("אין"):String(i);return t`<ul class="ov" aria-label=${a("סיכום האבטחה")} data-sec-overview>
      ${e.totp!==null?this.line("totp","shield",a("אפליקציית אימות"),e.totp?g("secondFactor.on"):g("secondFactor.off"),e.totp?"on":"off"):r}
      ${e.passkeys!==null?this.line("passkeys","lock",a("מפתחות גישה"),s(e.passkeys),e.passkeys?"on":"off"):r}
      ${e.deviceKeys!==null?this.line("device-keys","sensor",a("מפתחות טלפון"),s(e.deviceKeys),e.deviceKeys?"on":"off"):r}
      ${e.recovery!==null?this.line("recovery","list",g("secondFactor.recoveryTitle"),e.recovery.total?a("{n} מתוך {total}",{n:e.recovery.remaining,total:e.recovery.total}):a("אין"),e.recovery.low?"warn":"on"):r}
      ${e.longLived!==null?this.line("long-lived","link",a("אסימונים ארוכי טווח"),s(e.longLived),e.longLived?"warn":"off"):r}
    </ul>`}render(){return t`
      ${this.renderOverview()}
      <section data-sec-block="totp" aria-labelledby="h-totp"><h3 id="h-totp">${a("אפליקציית אימות וקודי שחזור")}</h3><sw-second-factor></sw-second-factor></section>
      <section data-sec-block="passkeys"><sw-passkeys></sw-passkeys></section>
      <section data-sec-block="device-keys" aria-labelledby="h-dk"><h3 id="h-dk">${a("מפתחות טלפון")}</h3><sw-device-keys></sw-device-keys></section>
      <section data-sec-block="tokens" aria-labelledby="h-tk"><h3 id="h-tk">${a("אסימוני גישה")}</h3><sw-access-tokens></sw-access-tokens></section>
    `}};b.styles=$`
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
  `;D([c()],b.prototype,"ov",2);b=D([x("sw-account-security")],b);export{b as SwAccountSecurity};
