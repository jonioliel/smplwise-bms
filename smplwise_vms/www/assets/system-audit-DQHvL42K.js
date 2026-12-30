import{a as g,K as $,fr as m,N as u,p as v,b4 as y,z as b,bj as x,bi as _,bk as k,A as d,aS as S,b as i,et as z,u as E,n as C,o as n,q as A}from"./index-quW4A4Qy.js";import{a as O}from"./audit-logic-CRQPuHuW.js";import"./sw-table-B-Mgn8mU.js";import"./sw-chip-aGInwGg8.js";import{g as N}from"./catalog-CFpFfbn-.js";import{b as I}from"./bubble-chrome-E0fhNrC5.js";import{a as P}from"./settings-CF_N9cGd.js";import{t as e}from"./system-a-I7d_brFW.js";import{v as L}from"./viewing-report-muCoYibg.js";import{V as w}from"./viewing-report-CJ2zdJcq.js";import"./sw-logo-art-PLtEZJxU.js";var j=Object.defineProperty,R=Object.getOwnPropertyDescriptor,r=(s,t,l,c)=>{for(var o=c>1?void 0:c?R(t,l):t,p=s.length-1,h;p>=0;p--)(h=s[p])&&(o=(c?h(t,l,o):h(o))||o);return c&&o&&j(t,l,o),o};const D=[{key:"time",label:e("זמן"),render:s=>i`14.09.2026 ${String(s.time)}`},{key:"user",label:e("משתמש"),render:s=>i`<span style="display:inline-flex;align-items:center;gap:8px"><sw-avatar name=${String(s.user)} size=${24}></sw-avatar>${String(s.user)}</span>`},{key:"action",label:e("פעולה"),render:s=>i`<span style=${String(s.decision).startsWith("נחסם")?"color:var(--sw-danger-text);font-weight:var(--sw-fw-semibold)":""}>${String(s.action)}</span>`},{key:"resource",label:e("פרטים"),render:s=>i`${String(s.resource)} <span style="color:var(--sw-text-3)">· ${String(s.decision)}</span>`},{key:"role",label:e("תפקיד / היקף")},{key:"rev",label:"rev",ltr:!0,render:()=>i`7`}],H=[{id:"",label:e("כל הפעולות")},{id:"rbac.",label:e("הרשאות ותפקידים")},{id:"video.",label:e("וידאו (לייב, הקלטות, ייצוא)")},{id:"events.",label:e("אירועים")},{id:"cases.",label:e("תיקים וראיות")},{id:"ha.",label:e("פעולות Home Assistant")},{id:"system.",label:e("מערכת והגדרות")},{id:"plan.",label:e("תוכניות ומפות")}],W=[{id:"",label:e("כל הערוצים")},{id:"local",label:e("מקומי (תשתית המערכת)")},{id:"remote",label:e("מרחוק (Arx)")},{id:"bearer",label:e("מרחוק · אסימון גישה")}],q=[{id:"remote_sign_ins",label:e("כניסות מרחוק")},{id:"remote_refusals",label:e("סירובים מרחוק")}],f={remote_not_allowed:e("גישה מרחוק לא הופעלה"),remote_user_inactive:e("משתמש לא פעיל"),remote_mfa_required:e("נדרש אימות דו־שלבי"),csrf_refused:e("בקשה ממקור זר"),rate_limited_ip:e("יותר מדי ניסיונות מהכתובת"),rate_limited_user:e("יותר מדי ניסיונות של המשתמש"),token_invalid:e("אסימון לא תקף"),token_revoked:e("הכניסה בוטלה"),remote_session_revoked:e("כניסה שנותקה"),remote_live_cap:e("מכסת זרמים מרחוק"),signed_out_everywhere:e("התנתקות מכל המקומות"),revoked_by_user:e("נותקה על ידי המשתמש"),revoked_by_admin:e("נותקה על ידי מנהל"),revoked_all_by_admin:e("כל הכניסות נותקו על ידי מנהל")};function F(s,t){return s?.via==="bearer"?e("מרחוק · אסימון"):s?.channel==="remote"||t.startsWith("auth.remote")?e("מרחוק"):e("מקומי")}const V={allowed:{kind:"success",label:e("הותר")},granted:{kind:"success",label:e("הוענק")},denied:{kind:"danger",label:e("נחסם")},refused:{kind:"danger",label:e("סורב")},failed:{kind:"warning",label:e("נכשל")}},T=s=>[{key:"at",label:e("זמן"),ltr:!0,render:t=>i`<span class="ltr">${O(String(t.at),s,E())}</span>`},{key:"actor",label:e("משתמש"),render:t=>i`<span style="display:inline-flex;align-items:center;gap:8px"><sw-avatar name=${String(t.actor_username??e("מערכת"))} size=${24}></sw-avatar>${String(t.actor_username??e("מערכת"))}</span>`},{key:"action",label:e("פעולה"),ltr:!0,render:t=>i`<span class="ltr">${String(t.action)}</span>`},{key:"decision",label:e("החלטה"),render:t=>{const l=V[String(t.decision)]??{kind:"neutral",label:String(t.decision)};return i`<sw-badge kind=${l.kind} label=${l.label}></sw-badge>`}},{key:"resource",label:e("משאב"),render:t=>i`${t.resource_type?i`<span style="color:var(--sw-text-3)">${String(t.resource_type)}</span> `:d}<span class="ltr">${String(t.resource_id??"")}</span>`},{key:"channel",label:e("ערוץ"),render:t=>i`<span data-audit-channel style="font-size:var(--sw-fs-xs)">${F(t.details,String(t.action))}</span>`},{key:"reason",label:e("סיבה / פרטים"),render:t=>i`${f[String(t.reason??"")]?i`${f[String(t.reason)]} <span class="ltr" style="color:var(--sw-text-3)">(${String(t.reason)})</span>`:String(t.reason??"")}${Object.keys(t.details??{}).length?i` <span style="color:var(--sw-text-3);display:inline-block;max-inline-size:100%;overflow-wrap:anywhere;direction:ltr;unicode-bidi:isolate;text-align:start" class="ltr" dir="ltr" data-audit-json>${JSON.stringify(t.details).slice(0,120)}</span>`:d}`},{key:"permission_revision",label:"rev",ltr:!0}];let a=class extends g{constructor(){super(...arguments),this.bubbleSkin=new $(this),this.rows=null,this.error="",this.family="",this.actor="",this.limit=100,this.channel="",this.view="",this.zone="Asia/Jerusalem",this.loading=!1,this.reads=new m,this.exporting=!1,this.exportError="",this.columns=null}connectedCallback(){super.connectedCallback(),u()&&(v().then(s=>{const t=s["time.zone"];typeof t=="string"&&t&&(this.zone=t)}).catch(()=>{}),this.load())}disconnectedCallback(){super.disconnectedCallback(),this.reads.cancel()}columnsFor(s){return this.columns?.zone!==s&&(this.columns={zone:s,value:T(s)}),this.columns.value}filter(){const s=new URLSearchParams({prefix:this.family});return this.actor.trim()&&s.set("actor",this.actor.trim()),this.channel&&s.set("channel",this.channel),this.view&&s.set("view",this.view),s}async load(){const s=this.reads.begin();this.loading=!0;try{const t=this.filter();t.set("limit",String(this.limit));const l=await y(`/audit?${t.toString()}`);if(!s())return;this.rows=l.rows,this.error=""}catch(t){if(!s())return;this.error=b(t),this.rows=[]}finally{s()&&(this.loading=!1)}}async exportCsv(){if(!this.exporting){this.exporting=!0,this.exportError="";try{const{blob:s,headers:t}=await x(`/audit/export.csv?${this.filter().toString()}`);_(s,k(t.get("Content-Disposition"),"audit.csv"))}catch(s){this.exportError=b(s)}finally{this.exporting=!1}}}renderApi(){const s=this.rows;return i`
      <sw-page crumbs=${e("הגדרות")} heading=${e("יומן אודיט")} subheading=${e("מי צפה, שינה, ייצא או שלח פעולה · משתמש, פעולה, החלטה, משאב, סיבה ומספר בקשה · אין סיסמאות או טוקנים ביומן")}>
        <span slot="actions">
          ${S(w)?i`<sw-button icon="eye" data-audit-viewing-report @click=${()=>{window.location.hash=w}}>${L("openReport")}</sw-button>`:d}
          <sw-button icon="download" data-audit-csv ?disabled=${!s?.length||this.loading||this.exporting} @click=${()=>void this.exportCsv()}>${e("ייצוא CSV")}</sw-button>
        </span>
        <div class="filters" data-audit-filters>
          <sw-field><select aria-label=${e("פעולה")} .value=${this.family} @change=${t=>{this.family=t.target.value,this.load()}}>${H.map(t=>i`<option value=${t.id} ?selected=${t.id===this.family}>${t.label}</option>`)}</select></sw-field>
          <sw-field><select aria-label=${e("ערוץ")} data-audit-channel-filter .value=${this.channel} @change=${t=>{this.channel=t.target.value,this.load()}}>${W.map(t=>i`<option value=${t.id} ?selected=${t.id===this.channel}>${t.label}</option>`)}</select></sw-field>
          ${q.map(t=>i`<sw-chip icon=${t.id==="remote_refusals"?"shield":"user"} data-audit-view=${t.id} aria-pressed=${this.view===t.id?"true":"false"} ?selected=${this.view===t.id} @click=${()=>{this.view=this.view===t.id?"":t.id,this.load()}}>${t.label}</sw-chip>`)}
          <sw-field><input type="search" placeholder=${e("שם משתמש")} aria-label=${e("משתמש")} .value=${this.actor} @change=${t=>{this.actor=t.target.value,this.load()}} /></sw-field>
          <sw-field><select aria-label=${e("כמות")} @change=${t=>{this.limit=Number(t.target.value),this.load()}}>${[100,250,500].map(t=>i`<option value=${t} ?selected=${t===this.limit}>${e("{n} אחרונות",{n:t})}</option>`)}</select></sw-field>
          <sw-button size="sm" icon="refresh" @click=${()=>this.load()}>${e("רענון")}</sw-button>
        </div>
        ${this.exportError?i`<sw-state-panel compact state="error" data-audit-csv-error heading=${this.exportError}></sw-state-panel>`:d}
        ${this.error?i`<sw-state-panel state="error" heading=${e("יומן האודיט לא נטען")} hint=${this.error}></sw-state-panel>`:d}
        ${s===null?i`<sw-state-panel state="loading" heading=${e("טוען יומן…")}></sw-state-panel>`:s.length?i`<sw-table data-audit-table .columns=${this.columnsFor(this.zone)} .rows=${s}></sw-table>`:this.error?d:i`<sw-state-panel icon="filter" state="empty" heading=${e("אין רשומות לסינון הזה")} hint=${e("נסה משפחת פעולות אחרת או נקה את שם המשתמש")}></sw-state-panel>`}
        <div class="pager"><span>${s?e("מציג {n} רשומות אחרונות · צפייה ממושכת נרשמת כ־start/stop",{n:s.length}):""}</span></div>
      </sw-page>
    `}render(){return u()?this.renderApi():i`
      <sw-page crumbs=${e("הגדרות")} heading=${e("יומן אודיט")} subheading=${e("מי צפה, שינה, ייצא או שלח פעולה · משתמש, תפקיד והיקף, החלטה, מספר בקשה · נתוני הדגמה")}>
        <sw-button slot="actions" icon="download">${e("ייצוא")}</sw-button>
        <div class="filters">
          <sw-field><select aria-label=${e("פעולה")}><option>${e("כל הפעולות")}</option><option>${e("צפייה")}</option><option>${e("שינוי")}</option><option>${e("ייצוא")}</option><option>${e("פעולת HA")}</option></select></sw-field>
          <sw-field><select aria-label=${e("משתמש")}><option>${e("כל המשתמשים")}</option></select></sw-field>
          <sw-field><select aria-label=${e("אתר")}><option>${e("כל האתרים")}</option></select></sw-field>
          <sw-field><input type="date" lang=${z()} value="2026-09-14" data-ltr aria-label=${e("תאריך")} /></sw-field>
          <sw-chip icon="clock">${e("שמירה: 180 יום")}</sw-chip>
        </div>
        <sw-table .columns=${D} .rows=${N}></sw-table>
        <div class="pager">
          <span>${e("מציג 1–7 מתוך 128 · אין סיסמאות או טוקנים באודיט; צפייה ממושכת נרשמת כ־start/stop")}</span>
          <span class="pages"><button aria-label=${e("קודם")}><sw-icon name="chevron" size=${11} flip></sw-icon></button><button class="on">1</button><button>2</button><button>3</button><button>4</button><button>5</button><button aria-label=${e("הבא")}><sw-icon name="chevron" size=${11}></sw-icon></button></span>
        </div>
      </sw-page>
    `}};a.styles=[P,C`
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
  `,I];r([n()],a.prototype,"rows",2);r([n()],a.prototype,"error",2);r([n()],a.prototype,"family",2);r([n()],a.prototype,"actor",2);r([n()],a.prototype,"limit",2);r([n()],a.prototype,"channel",2);r([n()],a.prototype,"view",2);r([n()],a.prototype,"zone",2);r([n()],a.prototype,"loading",2);r([n()],a.prototype,"exporting",2);r([n()],a.prototype,"exportError",2);a=r([A("system-audit")],a);export{a as SystemAudit};
