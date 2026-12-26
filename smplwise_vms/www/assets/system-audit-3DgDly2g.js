import{a as f,K as m,g3 as $,O as h,p as v,bm as y,z as b,bB as x,bA as _,bC as k,A as c,aW as S,b as s,m7 as z,eT as E,u as C,n as A,o as l,q as O}from"./index-DTdGzeDi.js";import"./sw-table-DTVq7oMc.js";import"./sw-chip-DjqK7IVe.js";import{b as N}from"./bubble-chrome-IV5u1w58.js";import{a as L}from"./settings-DrdeKcm2.js";import{t as e}from"./system-a-wTHaF58v.js";import{v as I}from"./viewing-report-B5XIE_TQ.js";import{V as w}from"./viewing-report-Dxzhz3Nr.js";import"./sw-logo-art-PLtEZJxU.js";function P(i,t,n){const d=new Date(i);if(Number.isNaN(d.getTime()))return i;const o={day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"};try{return d.toLocaleString(n,{...o,timeZone:t})}catch{return d.toLocaleString(n,o)}}var D=Object.defineProperty,R=Object.getOwnPropertyDescriptor,r=(i,t,n,d)=>{for(var o=d>1?void 0:d?R(t,n):t,p=i.length-1,u;p>=0;p--)(u=i[p])&&(o=(d?u(t,n,o):u(o))||o);return d&&o&&D(t,n,o),o};const W=[{key:"time",label:e("זמן"),render:i=>s`14.09.2026 ${String(i.time)}`},{key:"user",label:e("משתמש"),render:i=>s`<span style="display:inline-flex;align-items:center;gap:8px"><sw-avatar name=${String(i.user)} size=${24}></sw-avatar>${String(i.user)}</span>`},{key:"action",label:e("פעולה"),render:i=>s`<span style=${String(i.decision).startsWith("נחסם")?"color:var(--sw-danger-text);font-weight:var(--sw-fw-semibold)":""}>${String(i.action)}</span>`},{key:"resource",label:e("פרטים"),render:i=>s`${String(i.resource)} <span style="color:var(--sw-text-3)">· ${String(i.decision)}</span>`},{key:"role",label:e("תפקיד / היקף")},{key:"rev",label:"rev",ltr:!0,render:()=>s`7`}],j=[{id:"",label:e("כל הפעולות")},{id:"rbac.",label:e("הרשאות ותפקידים")},{id:"video.",label:e("וידאו (לייב, הקלטות, ייצוא)")},{id:"events.",label:e("אירועים")},{id:"cases.",label:e("תיקים וראיות")},{id:"ha.",label:e("פעולות Home Assistant")},{id:"system.",label:e("מערכת והגדרות")},{id:"plan.",label:e("תוכניות ומפות")}],H=[{id:"",label:e("כל הערוצים")},{id:"local",label:e("מקומי (תשתית המערכת)")},{id:"remote",label:e("מרחוק (Arx)")},{id:"bearer",label:e("מרחוק · אסימון גישה")}],T=[{id:"remote_sign_ins",label:e("כניסות מרחוק")},{id:"remote_refusals",label:e("סירובים מרחוק")}],g={remote_not_allowed:e("גישה מרחוק לא הופעלה"),remote_user_inactive:e("משתמש לא פעיל"),remote_mfa_required:e("נדרש אימות דו־שלבי"),csrf_refused:e("בקשה ממקור זר"),rate_limited_ip:e("יותר מדי ניסיונות מהכתובת"),rate_limited_user:e("יותר מדי ניסיונות של המשתמש"),token_invalid:e("אסימון לא תקף"),token_revoked:e("הכניסה בוטלה"),remote_session_revoked:e("כניסה שנותקה"),remote_live_cap:e("מכסת זרמים מרחוק"),signed_out_everywhere:e("התנתקות מכל המקומות"),revoked_by_user:e("נותקה על ידי המשתמש"),revoked_by_admin:e("נותקה על ידי מנהל"),revoked_all_by_admin:e("כל הכניסות נותקו על ידי מנהל")};function q(i,t){return i?.via==="bearer"?e("מרחוק · אסימון"):i?.channel==="remote"||t.startsWith("auth.remote")?e("מרחוק"):e("מקומי")}const F={allowed:{kind:"success",label:e("הותר")},granted:{kind:"success",label:e("הוענק")},denied:{kind:"danger",label:e("נחסם")},refused:{kind:"danger",label:e("סורב")},failed:{kind:"warning",label:e("נכשל")}},V=i=>[{key:"at",label:e("זמן"),ltr:!0,render:t=>s`<span class="ltr">${P(String(t.at),i,C())}</span>`},{key:"actor",label:e("משתמש"),render:t=>s`<span style="display:inline-flex;align-items:center;gap:8px"><sw-avatar name=${String(t.actor_username??e("מערכת"))} size=${24}></sw-avatar>${String(t.actor_username??e("מערכת"))}</span>`},{key:"action",label:e("פעולה"),ltr:!0,render:t=>s`<span class="ltr">${String(t.action)}</span>`},{key:"decision",label:e("החלטה"),render:t=>{const n=F[String(t.decision)]??{kind:"neutral",label:String(t.decision)};return s`<sw-badge kind=${n.kind} label=${n.label}></sw-badge>`}},{key:"resource",label:e("משאב"),render:t=>s`${t.resource_type?s`<span style="color:var(--sw-text-3)">${String(t.resource_type)}</span> `:c}<span class="ltr">${String(t.resource_id??"")}</span>`},{key:"channel",label:e("ערוץ"),render:t=>s`<span data-audit-channel style="font-size:var(--sw-fs-xs)">${q(t.details,String(t.action))}</span>`},{key:"reason",label:e("סיבה / פרטים"),render:t=>s`${g[String(t.reason??"")]?s`${g[String(t.reason)]} <span class="ltr" style="color:var(--sw-text-3)">(${String(t.reason)})</span>`:String(t.reason??"")}${Object.keys(t.details??{}).length?s` <span style="color:var(--sw-text-3);display:inline-block;max-inline-size:100%;overflow-wrap:anywhere;direction:ltr;unicode-bidi:isolate;text-align:start" class="ltr" dir="ltr" data-audit-json>${JSON.stringify(t.details).slice(0,120)}</span>`:c}`},{key:"permission_revision",label:"rev",ltr:!0}];let a=class extends f{constructor(){super(...arguments),this.bubbleSkin=new m(this),this.rows=null,this.error="",this.family="",this.actor="",this.limit=100,this.channel="",this.view="",this.zone="Asia/Jerusalem",this.loading=!1,this.reads=new $,this.exporting=!1,this.exportError="",this.columns=null}connectedCallback(){super.connectedCallback(),h()&&(v().then(i=>{const t=i["time.zone"];typeof t=="string"&&t&&(this.zone=t)}).catch(()=>{}),this.load())}disconnectedCallback(){super.disconnectedCallback(),this.reads.cancel()}columnsFor(i){return this.columns?.zone!==i&&(this.columns={zone:i,value:V(i)}),this.columns.value}filter(){const i=new URLSearchParams({prefix:this.family});return this.actor.trim()&&i.set("actor",this.actor.trim()),this.channel&&i.set("channel",this.channel),this.view&&i.set("view",this.view),i}async load(){const i=this.reads.begin();this.loading=!0;try{const t=this.filter();t.set("limit",String(this.limit));const n=await y(`/audit?${t.toString()}`);if(!i())return;this.rows=n.rows,this.error=""}catch(t){if(!i())return;this.error=b(t),this.rows=[]}finally{i()&&(this.loading=!1)}}async exportCsv(){if(!this.exporting){this.exporting=!0,this.exportError="";try{const{blob:i,headers:t}=await x(`/audit/export.csv?${this.filter().toString()}`);_(i,k(t.get("Content-Disposition"),"audit.csv"))}catch(i){this.exportError=b(i)}finally{this.exporting=!1}}}renderApi(){const i=this.rows;return s`
      <sw-page crumbs=${e("הגדרות")} heading=${e("יומן אודיט")} subheading=${e("מי צפה, שינה, ייצא או שלח פעולה · משתמש, פעולה, החלטה, משאב, סיבה ומספר בקשה · אין סיסמאות או טוקנים ביומן")}>
        <span slot="actions">
          ${S(w)?s`<sw-button icon="eye" data-audit-viewing-report @click=${()=>{window.location.hash=w}}>${I("openReport")}</sw-button>`:c}
          <sw-button icon="download" data-audit-csv ?disabled=${!i?.length||this.loading||this.exporting} @click=${()=>void this.exportCsv()}>${e("ייצוא CSV")}</sw-button>
        </span>
        <div class="filters" data-audit-filters>
          <sw-field><select aria-label=${e("פעולה")} .value=${this.family} @change=${t=>{this.family=t.target.value,this.load()}}>${j.map(t=>s`<option value=${t.id} ?selected=${t.id===this.family}>${t.label}</option>`)}</select></sw-field>
          <sw-field><select aria-label=${e("ערוץ")} data-audit-channel-filter .value=${this.channel} @change=${t=>{this.channel=t.target.value,this.load()}}>${H.map(t=>s`<option value=${t.id} ?selected=${t.id===this.channel}>${t.label}</option>`)}</select></sw-field>
          ${T.map(t=>s`<sw-chip icon=${t.id==="remote_refusals"?"shield":"user"} data-audit-view=${t.id} aria-pressed=${this.view===t.id?"true":"false"} ?selected=${this.view===t.id} @click=${()=>{this.view=this.view===t.id?"":t.id,this.load()}}>${t.label}</sw-chip>`)}
          <sw-field><input type="search" placeholder=${e("שם משתמש")} aria-label=${e("משתמש")} .value=${this.actor} @change=${t=>{this.actor=t.target.value,this.load()}} /></sw-field>
          <sw-field><select aria-label=${e("כמות")} @change=${t=>{this.limit=Number(t.target.value),this.load()}}>${[100,250,500].map(t=>s`<option value=${t} ?selected=${t===this.limit}>${e("{n} אחרונות",{n:t})}</option>`)}</select></sw-field>
          <sw-button size="sm" icon="refresh" @click=${()=>this.load()}>${e("רענון")}</sw-button>
        </div>
        ${this.exportError?s`<sw-state-panel compact state="error" data-audit-csv-error heading=${this.exportError}></sw-state-panel>`:c}
        ${this.error?s`<sw-state-panel state="error" heading=${e("יומן האודיט לא נטען")} hint=${this.error}></sw-state-panel>`:c}
        ${i===null?s`<sw-state-panel state="loading" heading=${e("טוען יומן…")}></sw-state-panel>`:i.length?s`<sw-table data-audit-table .columns=${this.columnsFor(this.zone)} .rows=${i}></sw-table>`:this.error?c:s`<sw-state-panel icon="filter" state="empty" heading=${e("אין רשומות לסינון הזה")} hint=${e("נסה משפחת פעולות אחרת או נקה את שם המשתמש")}></sw-state-panel>`}
        <div class="pager"><span>${i?e("מציג {n} רשומות אחרונות · צפייה ממושכת נרשמת כ־start/stop",{n:i.length}):""}</span></div>
      </sw-page>
    `}render(){return h()?this.renderApi():s`
      <sw-page crumbs=${e("הגדרות")} heading=${e("יומן אודיט")} subheading=${e("מי צפה, שינה, ייצא או שלח פעולה · משתמש, תפקיד והיקף, החלטה, מספר בקשה · נתוני הדגמה")}>
        <sw-button slot="actions" icon="download">${e("ייצוא")}</sw-button>
        <div class="filters">
          <sw-field><select aria-label=${e("פעולה")}><option>${e("כל הפעולות")}</option><option>${e("צפייה")}</option><option>${e("שינוי")}</option><option>${e("ייצוא")}</option><option>${e("פעולת HA")}</option></select></sw-field>
          <sw-field><select aria-label=${e("משתמש")}><option>${e("כל המשתמשים")}</option></select></sw-field>
          <sw-field><select aria-label=${e("אתר")}><option>${e("כל האתרים")}</option></select></sw-field>
          <sw-field><input type="date" lang=${E()} value="2026-09-14" data-ltr aria-label=${e("תאריך")} /></sw-field>
          <sw-chip icon="clock">${e("שמירה: 180 יום")}</sw-chip>
        </div>
        <sw-table .columns=${W} .rows=${z}></sw-table>
        <div class="pager">
          <span>${e("מציג 1–7 מתוך 128 · אין סיסמאות או טוקנים באודיט; צפייה ממושכת נרשמת כ־start/stop")}</span>
          <span class="pages"><button aria-label=${e("קודם")}><sw-icon name="chevron" size=${11} flip></sw-icon></button><button class="on">1</button><button>2</button><button>3</button><button>4</button><button>5</button><button aria-label=${e("הבא")}><sw-icon name="chevron" size=${11}></sw-icon></button></span>
        </div>
      </sw-page>
    `}};a.styles=[L,A`
    .filters {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .filters sw-field {
      inline-size: 150px;
    }
    .pager {
      display: flex;
      align-items: center;
      gap: 4px;
      justify-content: space-between;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .pages {
      display: inline-flex;
      gap: 4px;
    }
    .pages button {
      inline-size: 26px;
      block-size: 26px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
      color: var(--sw-text-2);
    }
    .pages button.on {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    /* POLISH4-WP7 (D16): the phone layout. The filters share the width two to a line (the search field and the refresh key take a whole
       line), the table is the card list sw-table gives a phone, and the footer line wraps under its pager. */
    @media (max-width: 767px) {
      .filters {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .filters sw-field {
        inline-size: auto;
        min-inline-size: 0;
      }
      .filters sw-field:has(input[type='search']),
      .filters sw-field:has(input[type='date']),
      .filters > sw-button {
        grid-column: 1 / -1;
      }
      .pager {
        flex-wrap: wrap;
      }
    }
  `,N];r([l()],a.prototype,"rows",2);r([l()],a.prototype,"error",2);r([l()],a.prototype,"family",2);r([l()],a.prototype,"actor",2);r([l()],a.prototype,"limit",2);r([l()],a.prototype,"channel",2);r([l()],a.prototype,"view",2);r([l()],a.prototype,"zone",2);r([l()],a.prototype,"loading",2);r([l()],a.prototype,"exporting",2);r([l()],a.prototype,"exportError",2);a=r([O("system-audit")],a);export{a as SystemAudit};
