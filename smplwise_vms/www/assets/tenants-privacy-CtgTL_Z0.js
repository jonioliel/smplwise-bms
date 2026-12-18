import{cx as T,bb as P,be as E,cc as B,J as y,cb as k,bt as L,bs as D,bu as M,n as I,E as F,o,a as S,oZ as b,z as v,b as n,A as d,lk as V,q as C,no as f,c as x,o_ as j,u as H,nn as g}from"./index-BL5rUT-g.js";import"./sw-pager-zxHxJSjy.js";import{a as W}from"./tenants-CfSK5nOb.js";import{c as G}from"./residents-api-eff2cIb0.js";import"./sw-logo-art-PLtEZJxU.js";const t=T("msg/tenants-privacy",P("en","i18n/msg/tenants-privacy","en")),J=e=>E("tenants/privacy/requests"+(e==="open"?B({state:"open"}):"")),q=(e,s,a)=>y(k`tenants/privacy/requests/${e}/fulfil`,{revision:s,...a?{confirm:a}:{}}),K=(e,s,a)=>y(k`tenants/privacy/requests/${e}/decline`,{revision:s,reason:a}),Q=()=>E("tenants/privacy/retention"),U=e=>y("tenants/privacy/requests",{...e});async function X(e){const s=await L(k`tenants/privacy/requests/${e}/copy`,{method:"POST"});D(s.blob,M(s.headers.get("Content-Disposition"),"resident-data.json"))}const Z=["in_person","phone","written"],N=5,Y=80;function ee(e){return(e??[]).filter(s=>s.can_manage)}function te(e){const s=e.trim().slice(0,Y);return{...s?{q:s}:{},offset:0,limit:N}}const se=(e,s)=>e>s;function O(e){return e.busy?"busy":e.buildingId?e.cardId?e.kind?e.channel?e.confirmed?"":"confirm":"channel":"kind":"resident":"building"}function ae(e){return O(e)!==""||!e.kind||!e.channel?null:{card_id:e.cardId,kind:e.kind,attested:!0,channel:e.channel}}function ie(e){return e.existing?e.request.via==="app"?"open_app":"open_management":"recorded"}function ne(e){return e.via==="app"?{by:"app"}:{by:"management",name:e.asked_by_name.trim()}}var re=Object.defineProperty,oe=Object.getOwnPropertyDescriptor,u=(e,s,a,r)=>{for(var i=r>1?void 0:r?oe(s,a):s,h=e.length-1,w;h>=0;h--)(w=e[h])&&(i=(r?w(s,a,i):w(i))||i);return r&&i&&re(s,a,i),i};const de=250;let p=class extends S{constructor(){super(...arguments),this.buildings=[],this.buildingId="",this.q="",this.rows=null,this.total=0,this.searchError="",this.cardId="",this.kind="copy",this.channel="",this.confirmed=!1,this.busy=!1,this.error="",this.seq=0}connectedCallback(){super.connectedCallback(),this.buildingId=this.buildings[0]?.id??"",this.search()}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.seq++}building(){return this.buildings.find(e=>e.id===this.buildingId)}resident(){return b("resident",this.building()?.kind).toLowerCase()}pickBuilding(e){this.buildingId=e,this.cardId="",this.confirmed=!1,this.search()}typed(e){this.q=e,clearTimeout(this.timer),this.timer=setTimeout(()=>void this.search(),de)}async search(){const e=++this.seq;if(this.searchError="",!!this.buildingId){this.rows=null;try{const s=await G(this.buildingId,te(this.q));if(e!==this.seq)return;this.rows=s.rows.slice(0,N),this.total=s.total,this.cardId&&!this.rows.some(a=>a.id===this.cardId)&&(this.cardId="",this.confirmed=!1)}catch(s){if(e!==this.seq)return;this.rows=[],this.total=0,this.searchError=v(s)||t("לא ניתן לחפש כרגע. נסו שוב.")}}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}draft(){return{buildingId:this.buildingId,cardId:this.cardId,kind:this.kind,channel:this.channel,confirmed:this.confirmed,busy:this.busy}}async submit(){const e=this.rows?.find(a=>a.id===this.cardId),s=ae(this.draft());if(!(!e||!s)){this.busy=!0,this.error="";try{const a=await U(s),r={outcome:ie(a),name:e.name};this.dispatchEvent(new CustomEvent("recorded",{detail:r,bubbles:!0,composed:!0}))}catch(a){this.error=v(a)||t("לא ניתן היה לרשום את הבקשה. נסו שוב.")}finally{this.busy=!1}}}results(){const e=this.rows;if(this.searchError)return n`<p class="error" role="alert" data-behalf-search-error>${this.searchError}</p>`;if(!e)return n`<p class="hint" data-behalf-searching>${t("מחפשים…")}</p>`;if(!e.length)return n`<p class="hint" data-behalf-none>${this.q.trim()?t("לא נמצא {resident} בשם או בדירה האלה.",{resident:this.resident()}):t("אין {residents} בבניין הזה.",{residents:b("residents",this.building()?.kind).toLowerCase()})}</p>`;const s=b("unit",this.building()?.kind);return n`<fieldset class="picks" data-behalf-results>
      <legend>${t("בחירת {resident}",{resident:this.resident()})}</legend>
      ${e.map(a=>n`<label class="pick" data-card=${a.id} ?data-picked=${a.id===this.cardId}>
        <input type="radio" name="behalf-card" .checked=${a.id===this.cardId} @change=${()=>{this.cardId=a.id,this.confirmed=!1,this.error=""}}>
        <b>${a.name}</b><span>${s} ${a.unit_label}${a.floor_name?` · ${a.floor_name}`:""}</span><span class="grow"></span>
        ${a.app.state==="paired"?n`<span class="tag" data-has-app>${t("יש אפליקציה")}</span>`:d}
      </label>`)}
      ${se(this.total,e.length)?n`<p class="hint" data-behalf-more>${t("יש עוד {n}. אפשר לחדד את החיפוש.",{n:this.total-e.length})}</p>`:d}
    </fieldset>`}render(){const e=this.resident(),s=this.rows?.find(i=>i.id===this.cardId),a=O(this.draft()),r=this.building();return n`<sw-dialog open heading=${t("בקשה בשם {resident}",{resident:e})} subheading=${this.buildings.length===1?r?.name??"":""}
      data-behalf-dialog>
      <div class="form">
        ${this.buildings.length>1?n`<sw-field label=${t("בניין")}><select data-behalf-building .value=${this.buildingId}
          @change=${i=>this.pickBuilding(i.target.value)}>
          ${this.buildings.map(i=>n`<option value=${i.id} ?selected=${i.id===this.buildingId}>${i.name}</option>`)}</select></sw-field>`:d}
        <sw-field type="search" .value=${this.q} label=${t("חיפוש {resident}",{resident:e})} placeholder=${t("שם או דירה")} data-behalf-search
          @input=${i=>this.typed(i.target.value)} @search-clear=${()=>this.typed("")}></sw-field>
        ${this.results()}
        <sw-segmented size="sm" block label=${t("סוג הבקשה")} value=${this.kind} data-behalf-kind
          .options=${[{value:"copy",label:t("עותק של המידע"),attrs:{"data-kind":"copy"}},{value:"erase",label:t("מחיקה"),attrs:{"data-kind":"erase"}}]}
          @change=${i=>this.kind=String(i.detail.value)}></sw-segmented>
        ${this.kind==="erase"?n`<p class="warn" data-behalf-erase-note>${t("המחיקה לא מתבצעת עכשיו: ה{resident} יקבל הודעה ויוכל לבטל אותה, ומנהל נוסף יבצע אותה אחרי זמן ההמתנה ואחרי הקלדת ERASE.",{resident:e})}</p>`:d}
        <sw-segmented size="sm" block label=${t("איך הבקשה הגיעה")} value=${this.channel} data-behalf-channel radio
          .options=${Z.map(i=>({value:i,label:t(i==="in_person"?"באופן אישי":i==="phone"?"בטלפון":"בכתב"),attrs:{"data-channel":i}}))}
          @change=${i=>this.channel=String(i.detail.value)}></sw-segmented>
        <sw-checkbox data-behalf-confirm .checked=${this.confirmed} ?disabled=${!s}
          label=${s?t("אישור: הבקשה התקבלה ישירות מ{name}",{name:s.name}):t("אישור: הבקשה התקבלה ישירות מה{resident}",{resident:e})}
          @change=${i=>this.confirmed=V(i)}></sw-checkbox>
        <p class="note" data-behalf-transparency>${t("הבקשה תירשם ביומן הפעולות על שמך, עם השעה ושם ה{resident}. ה{resident} יקבל הודעה, מנהל נוסף או מנהל המערכת יטפל בה, וה{resident} יראה בדף שלו שהיא הוגשה בשמו על ידי ההנהלה.",{resident:e})}</p>
        ${this.error?n`<p class="error" role="alert" data-behalf-error>${this.error}</p>`:d}
      </div>
      <sw-button slot="footer" @click=${()=>this.close()}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-behalf-run ?disabled=${a!==""} @click=${()=>void this.submit()}>${t("לרשום את הבקשה")}</sw-button>
    </sw-dialog>`}};p.styles=I`
    :host { display: contents; }
    .form { display: grid; gap: var(--sw-s-3); min-inline-size: 0; }
    .form p { margin: 0; }
    select { font: inherit; }
    .picks { display: grid; gap: var(--sw-s-1); margin: 0; padding: 0; border: 0; min-inline-size: 0; }
    .picks legend { padding: 0; margin-block-end: var(--sw-s-1); color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    label.pick { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.5rem; padding: 0 var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-surface-2); border: thin solid transparent; cursor: pointer; min-inline-size: 0; }
    label.pick:hover { border-color: var(--sw-border); }
    label.pick[data-picked] { border-color: var(--sw-accent); }
    label.pick input { accent-color: var(--sw-accent); margin: 0; flex: none; }
    label.pick b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    label.pick span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; }
    label.pick .grow { flex: 1 1 auto; }
    .tag { display: inline-flex; align-items: center; padding: 0 var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-xs, 0.75rem);
      white-space: nowrap; border: thin solid var(--sw-border); color: var(--sw-text-2); }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    .warn { color: var(--sw-danger-text, var(--sw-warning-text)); font-size: var(--sw-fs-sm); }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .error { color: var(--sw-danger-text, var(--sw-warning-text)); font-size: var(--sw-fs-sm); }
  `;u([F({attribute:!1})],p.prototype,"buildings",2);u([o()],p.prototype,"buildingId",2);u([o()],p.prototype,"q",2);u([o()],p.prototype,"rows",2);u([o()],p.prototype,"total",2);u([o()],p.prototype,"searchError",2);u([o()],p.prototype,"cardId",2);u([o()],p.prototype,"kind",2);u([o()],p.prototype,"channel",2);u([o()],p.prototype,"confirmed",2);u([o()],p.prototype,"busy",2);u([o()],p.prototype,"error",2);p=u([C("tenants-privacy-behalf")],p);var le=Object.defineProperty,ce=Object.getOwnPropertyDescriptor,c=(e,s,a,r)=>{for(var i=r>1?void 0:r?ce(s,a):s,h=e.length-1,w;h>=0;h--)(w=e[h])&&(i=(r?w(s,a,i):w(i))||i);return r&&i&&le(s,a,i),i};const m=5,pe=["not_verified","records_kept","duplicate","other"],z=e=>t(e==="not_verified"?"לא ניתן לאמת את המבקש":e==="records_kept"?"יש רישומים שחובה לשמור":e==="duplicate"?"בקשה כפולה":"סיבה אחרת"),he=e=>t(e==="open"?"פתוחה":e==="ready"?"מוכנה":e==="done"?"בוצעה":e==="declined"?"נדחתה":"בוטלה"),ue=(e,s)=>{if(e==="none")return t("לא נשלחה הודעה: אין ל{resident} ערוץ",{resident:s});if(e==="off")return t("ההודעה ל{resident} כבויה בהגדרות",{resident:s});const a=e.replace(/^page_?/,"");return[e.startsWith("page")?t("פורסמה ל{resident} בדף שלו",{resident:s}):"",a==="whatsapp_queued"?t("הודעת וואטסאפ בתור, טרם אושרה"):a==="whatsapp_sent"?t("נשלחה הודעה ל{resident} בוואטסאפ",{resident:s}):a==="whatsapp_failed"?t("הודעת הוואטסאפ לא נשלחה"):a==="whatsapp_limited"?t("וואטסאפ לא נשלח: כבר נשלחה הודעה ב־24 השעות האחרונות"):""].filter(Boolean).join(" · ")},$=e=>{if(!e)return"";const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleDateString(H(),{day:"numeric",month:"numeric",year:"numeric"})};let l=class extends S{constructor(){super(...arguments),this.filter="open",this.list=null,this.pageNo=1,this.retention=null,this.error="",this.forbidden=!1,this.note="",this.busy="",this.erasing=null,this.typed="",this.declining=null,this.reason="not_verified",this.narrowView="requests",this.managed=[],this.behalfOpen=!1,this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),this.loadRetention(),this.loadBuildings()}async loadBuildings(){try{this.managed=ee((await W()).buildings)}catch{this.managed=[]}}recorded(e){const{outcome:s,name:a}=e.detail;this.behalfOpen=!1,this.note=s==="recorded"?t("הבקשה נרשמה בשם {name}. מנהל נוסף או מנהל המערכת יטפל בה.",{name:a}):s==="open_app"?t("ל{name} כבר יש בקשה פתוחה כזו מהאפליקציה. לא נרשמה בקשה נוספת.",{name:a}):t("ל{name} כבר יש בקשה פתוחה כזו שנרשמה בהנהלה. לא נרשמה בקשה נוספת.",{name:a}),this.pageNo=1,this.load()}source(e){const s=ne(e);if(s.by==="app")return t("מהאפליקציה");const a=f("resident",g()).toLowerCase();return s.name?t("הוגשה בשם ה{resident} על ידי {name}",{resident:a,name:s.name}):t("הוגשה בשם ה{resident} על ידי ההנהלה",{resident:a})}async load(){const e=++this.seq;this.error="";try{const s=await J(this.filter);if(e!==this.seq)return;this.list=s.requests;const a=Math.max(1,Math.ceil(s.requests.length/m));this.pageNo>a&&(this.pageNo=a)}catch(s){if(e!==this.seq)return;s instanceof x&&s.status===403?this.forbidden=!0:this.error=v(s)||t("לא ניתן לטעון את בקשות הפרטיות")}}async loadRetention(){try{this.retention=await Q()}catch{this.retention=null}}setFilter(e){this.filter=e,this.pageNo=1,this.list=null,this.load()}async act(e,s,a){this.busy=e.id,this.note="";try{await s(),this.note=a,await this.load(),this.loadRetention()}catch(r){this.note=v(r),r instanceof x&&r.status===409&&await this.load()}finally{this.busy=""}}prepare(e){this.act(e,()=>q(e.id,e.revision),t("העותק מוכן ומופיע באפליקציה. אפשר גם להוריד אותו כאן."))}download(e){this.act(e,()=>X(e.id),t("העותק הורד ונרשם ביומן."))}erase(){const e=this.erasing;!e||this.typed!=="ERASE"||(this.erasing=null,this.act(e,()=>q(e.id,e.revision,"ERASE"),t("הפרטים נמחקו. רישומי הבניין נשארו בלי פרטים מזהים.")))}decline(){const e=this.declining;e&&(this.declining=null,this.act(e,()=>K(e.id,e.revision,this.reason),t("הבקשה נדחתה.")))}who(e){return e.card.name||f("formerResident",g())}row(e){const s=!!this.busy,a=f("unit",g()),r=f("resident",g()).toLowerCase();return n`<li class="row" data-request=${e.id} data-kind=${e.kind} data-state=${e.state}>
      <div class="line">
        <b>${this.who(e)}</b>
        <span class="tag" data-kind=${e.kind}>${e.kind==="copy"?t("עותק של המידע"):t("מחיקה")}</span>
        <span class="tag" data-state=${e.state}>${he(e.state)}</span>
      </div>
      <div class="meta">
        <span>${e.building}${e.card.unit?` · ${a} ${e.card.unit}`:""}</span>
        <span data-source=${e.via}>${this.source(e)}</span>
        <span>${t("התקבלה {date}",{date:$(e.created_at)})}</span>
        ${e.state==="ready"&&e.ready_until?n`<span>${t("אפשר לצפות עד {date}",{date:$(e.ready_until)})}</span>`:d}
        ${e.state==="declined"&&e.reason?n`<span>${z(e.reason)}</span>`:d}
        ${e.withdrawn_why==="not_requested"?n`<span data-withdrawn="not_requested">${t("ה{resident} ביטל: לא ביקש",{resident:r})}</span>`:d}
        ${e.via==="management"&&e.notice?n`<span data-notice=${e.notice}>${ue(e.notice,r)}</span>`:d}
      </div>
      ${e.state==="open"||e.state==="ready"?n`<div class="actions">
        ${e.on_hold?n`<span class="hint" data-hold>${t("ממתינה עד {date}, כדי שה{resident} יוכל לבטל",{date:$(e.hold_until),resident:r})}</span>`:d}
        ${e.second_needed?n`<span class="hint" data-second>${t("ממתינה לאישור של מנהל נוסף או של מנהל המערכת: מי שרשם את הבקשה לא מבצע אותה")}</span>`:d}
        ${e.kind==="copy"&&e.state==="open"&&!e.second_needed?n`<sw-button size="sm" variant="primary" data-prepare ?disabled=${s} @click=${()=>this.prepare(e)}>${t("להכין עותק")}</sw-button>`:d}
        ${e.kind==="copy"&&e.state==="ready"?n`<sw-button size="sm" data-download ?disabled=${s} @click=${()=>this.download(e)}>${t("להוריד את העותק")}</sw-button>`:d}
        ${e.kind==="erase"&&e.state==="open"&&!e.second_needed&&!e.on_hold?n`<sw-button size="sm" variant="danger" data-erase ?disabled=${s} @click=${()=>{this.typed="",this.erasing=e}}>${t("למחוק")}</sw-button>`:d}
        ${e.state==="open"?n`<sw-button size="sm" variant="ghost" data-decline ?disabled=${s} @click=${()=>{this.reason="not_verified",this.declining=e}}>${t("לדחות")}</sw-button>`:d}
      </div>`:d}
    </li>`}retentionPanel(){const e=this.retention;if(!e)return n`<sw-state-panel state="loading" compact></sw-state-panel>`;const s=e.values,a=e.due,r=e.opt_out,i=w=>t("{n} חודשים",{n:w}),h=(w,R,_,A)=>n`<dt>${w}</dt><dd data-retention=${A}>${R}
      ${_?n`<small>${t("למחיקה עכשיו: {n}",{n:_})}</small>`:d}</dd>`;return n`<h2>${t("שמירת מידע")}</h2>
      <p class="hint">${t("המערכת מוחקת מידע ישן פעם בשעה, לפי משכי השמירה. אפשר לשנות אותם בהגדרות המודול.")}</p>
      <dl>
        ${h(t("הודעות"),i(s.messages_months),a.messages,"messages")}
        ${h(t("פניות סגורות"),i(s.inquiries_months),a.inquiries,"inquiries")}
        ${h(t("תשלומים סגורים"),i(s.payments_months),a.payments,"payments")}
        ${h(t("יומן פעולות"),i(s.activity_months),a.activity,"activity")}
        ${h(t("שליחות קישור"),i(s.link_sends_months),a.link_sends,"link_sends")}
        ${h(f("formerResidents",g()),t("{n} ימים אחרי העזיבה",{n:s.former_resident_days}),a.former_residents,"former")}
      </dl>
      <p class="hint">${t("חשיפות וייצוא: {n} חודשים",{n:s.activity_sensitive_months})}</p>
      ${r.received||r.dropped?n`<p class="hint" data-opt-out>${t("מילת ההסרה מאז ההפעלה: התקבלו {r}, הוחלו {a}, לא טופלו {x}",{r:r.received+r.dropped,a:r.applied,x:r.failed+r.dropped})}</p>`:d}
      <a class="settings" href=${j}>${t("להגדרות")}</a>`}eraseDialog(){const e=this.erasing;if(!e)return d;const s=f("resident",g());return n`<sw-dialog open heading=${t("מחיקת פרטי {resident}",{resident:s})} @close=${()=>this.erasing=null} data-erase-dialog>
      <div class="form">
        <p>${t("המחיקה מסירה את השם, הטלפון, ההערה, הפניות, ההודעות ודיווחי התשלום של {name}, ומנתקת את הטלפונים שלו. נשארים: שורות התשלום של הדירה עם הערות הגזבר, קריאות שירות שנפתחו מפנייה בנוסח שכתב הצוות, ויומן הפעולות בלי ערכים. גיבויים מלפני המחיקה שומרים את הפרטים עד שיוחלפו, ושחזור מהם מוחק אותם שוב. אי אפשר לבטל את המחיקה.",{name:this.who(e)})}</p>
        <sw-field label=${t("כדי לאשר, הקלידו ERASE")}><input data-erase-confirm dir="ltr" autocomplete="off" .value=${this.typed}
          @input=${a=>this.typed=a.target.value.trim()}></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.erasing=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-erase-run ?disabled=${this.typed!=="ERASE"} @click=${()=>this.erase()}>${t("למחוק לצמיתות")}</sw-button>
    </sw-dialog>`}declineDialog(){return this.declining?n`<sw-dialog open heading=${t("דחיית הבקשה")} @close=${()=>this.declining=null} data-decline-dialog>
      <div class="form">
        <sw-field label=${t("סיבה")}><select data-decline-reason .value=${this.reason}
          @change=${e=>this.reason=e.target.value}>
          ${pe.map(e=>n`<option value=${e} ?selected=${e===this.reason}>${z(e)}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.declining=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-decline-run @click=${()=>this.decline()}>${t("לדחות")}</sw-button>
    </sw-dialog>`:d}render(){if(this.forbidden)return n`<sw-state-panel icon="lock" state="empty" forbidden heading=${t("אין לך הרשאה לנהל בקשות פרטיות")}></sw-state-panel>`;if(this.error&&!this.list)return n`<sw-state-panel state="error" heading=${t("לא ניתן לטעון את בקשות הפרטיות")} hint=${this.error} actionLabel=${t("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.list)return n`<sw-state-panel state="loading"></sw-state-panel>`;const e=Math.max(1,Math.ceil(this.list.length/m)),s=this.list.slice((this.pageNo-1)*m,this.pageNo*m),a=f("residents",g()),r=n`<div class="top">
      <sw-segmented size="sm" label=${t("סינון")} value=${this.filter} data-privacy-filter
        .options=${[{value:"open",label:t("פתוחות"),attrs:{"data-filter":"open"}},{value:"all",label:t("הכול"),attrs:{"data-filter":"all"}}]}
        @change=${i=>this.setFilter(String(i.detail.value))}></sw-segmented>
      <span class="grow"></span>
      ${this.managed.length?n`<sw-button size="sm" icon="plus" data-behalf-open ?disabled=${!!this.busy}
        @click=${()=>{this.note="",this.behalfOpen=!0}}>${t("בקשה בשם {resident}",{resident:f("resident",g()).toLowerCase()})}</sw-button>`:d}
      <sw-button class="switch" size="sm" variant="ghost" data-privacy-view
        @click=${()=>this.narrowView=this.narrowView==="requests"?"retention":"requests"}>${this.narrowView==="requests"?t("שמירת מידע"):t("בקשות פרטיות")}</sw-button>
    </div>`;return n`${r}${this.note?n`<p class="note" role="status" data-privacy-note>${this.note}</p>`:d}
      <div class="cols" data-view=${this.narrowView}>
        <section class="panel requests" data-privacy-list>
          <h2>${t("בקשות פרטיות")}</h2>
          ${s.length?n`<ul>${s.map(i=>this.row(i))}</ul>
            ${e>1?n`<sw-pager .page=${this.pageNo} .pages=${e} @page-change=${i=>this.pageNo=i.detail.page}></sw-pager>`:d}`:n`<sw-state-panel icon="shield" state="empty" compact heading=${this.filter==="open"?t("אין בקשות פתוחות"):t("אין בקשות")}
              hint=${t("בקשות של {residents} לעותק של המידע עליהם או למחיקתו יופיעו כאן.",{residents:a})} data-privacy-state="empty"></sw-state-panel>`}
        </section>
        <section class="panel retention" data-privacy-retention>${this.retentionPanel()}</section>
      </div>${this.eraseDialog()}${this.declineDialog()}
      ${this.behalfOpen?n`<tenants-privacy-behalf .buildings=${this.managed} @close=${()=>this.behalfOpen=!1}
        @recorded=${i=>this.recorded(i)}></tenants-privacy-behalf>`:d}`}};l.styles=I`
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
  `;c([o()],l.prototype,"filter",2);c([o()],l.prototype,"list",2);c([o()],l.prototype,"pageNo",2);c([o()],l.prototype,"retention",2);c([o()],l.prototype,"error",2);c([o()],l.prototype,"forbidden",2);c([o()],l.prototype,"note",2);c([o()],l.prototype,"busy",2);c([o()],l.prototype,"erasing",2);c([o()],l.prototype,"typed",2);c([o()],l.prototype,"declining",2);c([o()],l.prototype,"reason",2);c([o()],l.prototype,"narrowView",2);c([o()],l.prototype,"managed",2);c([o()],l.prototype,"behalfOpen",2);l=c([C("tenants-privacy")],l);export{l as TenantsPrivacy};
