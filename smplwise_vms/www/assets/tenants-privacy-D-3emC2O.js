import{cx as N,bb as E,be as _,cc as R,J as k,cb as g,bt as S,bs as T,bu as A,a as D,c as f,z as $,no as w,A as l,b as i,np as P,u as V,n as C,o as c,nn as v,q as O}from"./index-DTknT5tb.js";import"./sw-pager-CwO9u_4D.js";import"./sw-logo-art-PLtEZJxU.js";const e=N("msg/tenants-privacy",E("en","i18n/msg/tenants-privacy","en")),M=t=>_("tenants/privacy/requests"+(t==="open"?R({state:"open"}):"")),y=(t,s,a)=>k(g`tenants/privacy/requests/${t}/fulfil`,{revision:s,...a?{confirm:a}:{}}),j=(t,s,a)=>k(g`tenants/privacy/requests/${t}/decline`,{revision:s,reason:a}),F=()=>_("tenants/privacy/retention");async function L(t){const s=await S(g`tenants/privacy/requests/${t}/copy`,{method:"POST"});T(s.blob,A(s.headers.get("Content-Disposition"),"resident-data.json"))}var B=Object.defineProperty,G=Object.getOwnPropertyDescriptor,d=(t,s,a,r)=>{for(var n=r>1?void 0:r?G(s,a):s,p=t.length-1,h;p>=0;p--)(h=t[p])&&(n=(r?h(s,a,n):h(n))||n);return r&&n&&B(s,a,n),n};const u=5,H=["not_verified","records_kept","duplicate","other"],b=t=>e(t==="not_verified"?"לא ניתן לאמת את המבקש":t==="records_kept"?"יש רישומים שחובה לשמור":t==="duplicate"?"בקשה כפולה":"סיבה אחרת"),I=t=>e(t==="open"?"פתוחה":t==="ready"?"מוכנה":t==="done"?"בוצעה":t==="declined"?"נדחתה":"בוטלה"),x=t=>{if(!t)return"";const s=new Date(t);return Number.isNaN(s.getTime())?"":s.toLocaleDateString(V(),{day:"numeric",month:"numeric",year:"numeric"})};let o=class extends D{constructor(){super(...arguments),this.filter="open",this.list=null,this.pageNo=1,this.retention=null,this.error="",this.forbidden=!1,this.note="",this.busy="",this.erasing=null,this.typed="",this.declining=null,this.reason="not_verified",this.narrowView="requests",this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),this.loadRetention()}async load(){const t=++this.seq;this.error="";try{const s=await M(this.filter);if(t!==this.seq)return;this.list=s.requests;const a=Math.max(1,Math.ceil(s.requests.length/u));this.pageNo>a&&(this.pageNo=a)}catch(s){if(t!==this.seq)return;s instanceof f&&s.status===403?this.forbidden=!0:this.error=$(s)||e("לא ניתן לטעון את בקשות הפרטיות")}}async loadRetention(){try{this.retention=await F()}catch{this.retention=null}}setFilter(t){this.filter=t,this.pageNo=1,this.list=null,this.load()}async act(t,s,a){this.busy=t.id,this.note="";try{await s(),this.note=a,await this.load(),this.loadRetention()}catch(r){this.note=$(r),r instanceof f&&r.status===409&&await this.load()}finally{this.busy=""}}prepare(t){this.act(t,()=>y(t.id,t.revision),e("העותק מוכן ומופיע באפליקציה. אפשר גם להוריד אותו כאן."))}download(t){this.act(t,()=>L(t.id),e("העותק הורד ונרשם ביומן."))}erase(){const t=this.erasing;!t||this.typed!=="ERASE"||(this.erasing=null,this.act(t,()=>y(t.id,t.revision,"ERASE"),e("הפרטים נמחקו. רישומי הבניין נשארו בלי פרטים מזהים.")))}decline(){const t=this.declining;t&&(this.declining=null,this.act(t,()=>j(t.id,t.revision,this.reason),e("הבקשה נדחתה.")))}who(t){return t.card.name||w("formerResident",v())}row(t){const s=!!this.busy,a=w("unit",v());return i`<li class="row" data-request=${t.id} data-kind=${t.kind} data-state=${t.state}>
      <div class="line">
        <b>${this.who(t)}</b>
        <span class="tag" data-kind=${t.kind}>${t.kind==="copy"?e("עותק של המידע"):e("מחיקה")}</span>
        <span class="tag" data-state=${t.state}>${I(t.state)}</span>
      </div>
      <div class="meta">
        <span>${t.building}${t.card.unit?` · ${a} ${t.card.unit}`:""}</span>
        <span>${t.via==="app"?e("מהאפליקציה"):e("נרשמה בהנהלה")}</span>
        <span>${e("התקבלה {date}",{date:x(t.created_at)})}</span>
        ${t.state==="ready"&&t.ready_until?i`<span>${e("אפשר לצפות עד {date}",{date:x(t.ready_until)})}</span>`:l}
        ${t.state==="declined"&&t.reason?i`<span>${b(t.reason)}</span>`:l}
      </div>
      ${t.state==="open"||t.state==="ready"?i`<div class="actions">
        ${t.second_needed?i`<span class="hint" data-second>${e("ממתינה לאישור של מנהל נוסף או של מנהל המערכת: מי שרשם את הבקשה לא מבצע אותה")}</span>`:l}
        ${t.kind==="copy"&&t.state==="open"&&!t.second_needed?i`<sw-button size="sm" variant="primary" data-prepare ?disabled=${s} @click=${()=>this.prepare(t)}>${e("להכין עותק")}</sw-button>`:l}
        ${t.kind==="copy"&&t.state==="ready"?i`<sw-button size="sm" data-download ?disabled=${s} @click=${()=>this.download(t)}>${e("להוריד את העותק")}</sw-button>`:l}
        ${t.kind==="erase"&&t.state==="open"&&!t.second_needed?i`<sw-button size="sm" variant="danger" data-erase ?disabled=${s} @click=${()=>{this.typed="",this.erasing=t}}>${e("למחוק")}</sw-button>`:l}
        ${t.state==="open"?i`<sw-button size="sm" variant="ghost" data-decline ?disabled=${s} @click=${()=>{this.reason="not_verified",this.declining=t}}>${e("לדחות")}</sw-button>`:l}
      </div>`:l}
    </li>`}retentionPanel(){const t=this.retention;if(!t)return i`<sw-state-panel state="loading" compact></sw-state-panel>`;const s=t.values,a=t.due,r=t.opt_out,n=h=>e("{n} חודשים",{n:h}),p=(h,q,m,z)=>i`<dt>${h}</dt><dd data-retention=${z}>${q}
      ${m?i`<small>${e("למחיקה עכשיו: {n}",{n:m})}</small>`:l}</dd>`;return i`<h2>${e("שמירת מידע")}</h2>
      <p class="hint">${e("המערכת מוחקת מידע ישן פעם בשעה, לפי משכי השמירה. אפשר לשנות אותם בהגדרות המודול.")}</p>
      <dl>
        ${p(e("הודעות"),n(s.messages_months),a.messages,"messages")}
        ${p(e("פניות סגורות"),n(s.inquiries_months),a.inquiries,"inquiries")}
        ${p(e("תשלומים סגורים"),n(s.payments_months),a.payments,"payments")}
        ${p(e("יומן פעולות"),n(s.activity_months),a.activity,"activity")}
        ${p(e("שליחות קישור"),n(s.link_sends_months),a.link_sends,"link_sends")}
        ${p(w("formerResidents",v()),e("{n} ימים אחרי העזיבה",{n:s.former_resident_days}),a.former_residents,"former")}
      </dl>
      <p class="hint">${e("חשיפות וייצוא: {n} חודשים",{n:s.activity_sensitive_months})}</p>
      ${r.received||r.dropped?i`<p class="hint" data-opt-out>${e("מילת ההסרה מאז ההפעלה: התקבלו {r}, הוחלו {a}, לא טופלו {x}",{r:r.received+r.dropped,a:r.applied,x:r.failed+r.dropped})}</p>`:l}
      <a class="settings" href=${P}>${e("להגדרות")}</a>`}eraseDialog(){const t=this.erasing;if(!t)return l;const s=w("resident",v());return i`<sw-dialog open heading=${e("מחיקת פרטי {resident}",{resident:s})} @close=${()=>this.erasing=null} data-erase-dialog>
      <div class="form">
        <p>${e("המחיקה מסירה את השם, הטלפון, ההערה, הפניות, ההודעות ודיווחי התשלום של {name}, ומנתקת את הטלפונים שלו. נשארים: שורות התשלום של הדירה עם הערות הגזבר, קריאות שירות שנפתחו מפנייה בנוסח שכתב הצוות, ויומן הפעולות בלי ערכים. גיבויים מלפני המחיקה שומרים את הפרטים עד שיוחלפו, ושחזור מהם מוחק אותם שוב. אי אפשר לבטל את המחיקה.",{name:this.who(t)})}</p>
        <sw-field label=${e("כדי לאשר, הקלידו ERASE")}><input data-erase-confirm dir="ltr" autocomplete="off" .value=${this.typed}
          @input=${a=>this.typed=a.target.value.trim()}></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.erasing=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-erase-run ?disabled=${this.typed!=="ERASE"} @click=${()=>this.erase()}>${e("למחוק לצמיתות")}</sw-button>
    </sw-dialog>`}declineDialog(){return this.declining?i`<sw-dialog open heading=${e("דחיית הבקשה")} @close=${()=>this.declining=null} data-decline-dialog>
      <div class="form">
        <sw-field label=${e("סיבה")}><select data-decline-reason .value=${this.reason}
          @change=${t=>this.reason=t.target.value}>
          ${H.map(t=>i`<option value=${t} ?selected=${t===this.reason}>${b(t)}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.declining=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-decline-run @click=${()=>this.decline()}>${e("לדחות")}</sw-button>
    </sw-dialog>`:l}render(){if(this.forbidden)return i`<sw-state-panel icon="lock" state="empty" forbidden heading=${e("אין לך הרשאה לנהל בקשות פרטיות")}></sw-state-panel>`;if(this.error&&!this.list)return i`<sw-state-panel state="error" heading=${e("לא ניתן לטעון את בקשות הפרטיות")} hint=${this.error} actionLabel=${e("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.list)return i`<sw-state-panel state="loading"></sw-state-panel>`;const t=Math.max(1,Math.ceil(this.list.length/u)),s=this.list.slice((this.pageNo-1)*u,this.pageNo*u),a=w("residents",v()),r=i`<div class="top">
      <sw-segmented size="sm" label=${e("סינון")} value=${this.filter} data-privacy-filter
        .options=${[{value:"open",label:e("פתוחות"),attrs:{"data-filter":"open"}},{value:"all",label:e("הכול"),attrs:{"data-filter":"all"}}]}
        @change=${n=>this.setFilter(String(n.detail.value))}></sw-segmented>
      <span class="grow"></span>
      <sw-button class="switch" size="sm" variant="ghost" data-privacy-view
        @click=${()=>this.narrowView=this.narrowView==="requests"?"retention":"requests"}>${this.narrowView==="requests"?e("שמירת מידע"):e("בקשות פרטיות")}</sw-button>
    </div>`;return i`${r}${this.note?i`<p class="note" role="status" data-privacy-note>${this.note}</p>`:l}
      <div class="cols" data-view=${this.narrowView}>
        <section class="panel requests" data-privacy-list>
          <h2>${e("בקשות פרטיות")}</h2>
          ${s.length?i`<ul>${s.map(n=>this.row(n))}</ul>
            ${t>1?i`<sw-pager .page=${this.pageNo} .pages=${t} @page-change=${n=>this.pageNo=n.detail.page}></sw-pager>`:l}`:i`<sw-state-panel icon="shield" state="empty" compact heading=${this.filter==="open"?e("אין בקשות פתוחות"):e("אין בקשות")}
              hint=${e("בקשות של {residents} לעותק של המידע עליהם או למחיקתו יופיעו כאן.",{residents:a})} data-privacy-state="empty"></sw-state-panel>`}
        </section>
        <section class="panel retention" data-privacy-retention>${this.retentionPanel()}</section>
      </div>${this.eraseDialog()}${this.declineDialog()}`}};o.styles=C`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .top .grow { flex: 1 1 auto; }
    .cols { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: var(--sw-gap-lg); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-2); font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    li.row { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .line { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; flex-wrap: wrap; }
    .line b { flex: 1 1 auto; color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 6rem; }
    .meta { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs, 0.75rem); white-space: nowrap; border: thin solid var(--sw-border); color: var(--sw-text-2); }
    .tag[data-kind='erase'] { border-color: var(--sw-danger, var(--sw-warning)); color: var(--sw-danger-text, var(--sw-warning-text)); }
    .tag[data-state='open'] { border-color: var(--sw-accent); color: var(--sw-accent); }
    .tag[data-state='ready'] { border-color: var(--sw-success, var(--sw-accent)); color: var(--sw-success-text, var(--sw-accent)); }
    .actions { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0 0 var(--sw-s-2); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    dl { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-1) var(--sw-s-3); margin: var(--sw-s-2) 0; }
    dt { color: var(--sw-text-2); }
    dd { margin: 0; color: var(--sw-heading); text-align: end; white-space: nowrap; }
    dd small { display: block; color: var(--sw-text-3); font-size: var(--sw-fs-xs, 0.75rem); }
    a.settings { color: var(--sw-accent); font-size: var(--sw-fs-sm); }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text); overflow-wrap: anywhere; }
    input, select { font: inherit; }
    .switch { display: none; }
    @media (max-width: 63.9375em) {
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols[data-view='requests'] .retention { display: none; }
      .cols[data-view='retention'] .requests { display: none; }
      .switch { display: inline-flex; }
    }
  `;d([c()],o.prototype,"filter",2);d([c()],o.prototype,"list",2);d([c()],o.prototype,"pageNo",2);d([c()],o.prototype,"retention",2);d([c()],o.prototype,"error",2);d([c()],o.prototype,"forbidden",2);d([c()],o.prototype,"note",2);d([c()],o.prototype,"busy",2);d([c()],o.prototype,"erasing",2);d([c()],o.prototype,"typed",2);d([c()],o.prototype,"declining",2);d([c()],o.prototype,"reason",2);d([c()],o.prototype,"narrowView",2);o=d([O("tenants-privacy")],o);export{o as TenantsPrivacy};
