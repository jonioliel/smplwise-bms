import{cJ as B,bi as D,bl as R,cj as F,J as k,ci as _,bA as M,bz as j,bB as H,n as O,E as V,o as l,a as S,q4 as m,z as y,b as i,A as d,hl as W,q as C,f5 as w,c as q,q5 as G,u as J,o3 as g}from"./index-B1w5DxY2.js";import"./sw-pager-l5vKdWGb.js";import{r as K}from"./routes-DDcf53xZ.js";import{c as Q}from"./tenants-DjhlGo0Y.js";import{c as U}from"./residents-api-C_Lypd6z.js";import{u as N}from"./unit-name-BshgvQJP.js";import"./sw-logo-art-PLtEZJxU.js";import"./residents-logic-C7d_-1Ay.js";const t=B("msg/tenants-privacy",D("en","i18n/msg/tenants-privacy","en")),X=e=>R("tenants/privacy/requests"+(e==="open"?F({state:"open"}):"")),z=(e,s,a)=>k(_`tenants/privacy/requests/${e}/fulfil`,{revision:s,...a?{confirm:a}:{}}),Y=(e,s,a)=>k(_`tenants/privacy/requests/${e}/decline`,{revision:s,reason:a}),Z=()=>R("tenants/privacy/retention"),ee=e=>k("tenants/privacy/requests",{...e});async function te(e){const s=await M(_`tenants/privacy/requests/${e}/copy`,{method:"POST"});j(s.blob,H(s.headers.get("Content-Disposition"),"resident-data.json"))}const se=["in_person","phone","written"],A=5,ae=80;function ie(e){return(e??[]).filter(s=>s.can_manage)}function ne(e,s="current"){const a=e.trim().slice(0,ae);return{...a?{q:a}:{},...s==="former"?{status:"former"}:{},offset:0,limit:A}}const E=e=>e.removed,b=e=>e.removed&&e.name==="",re=(e,s)=>e>s;function L(e){return e.busy?"busy":e.buildingId?e.cardId?!e.kind||e.purged&&e.kind==="copy"?"kind":e.channel?e.confirmed?"":"confirm":"channel":"resident":"building"}function oe(e){return L(e)!==""||!e.kind||!e.channel?null:{card_id:e.cardId,kind:e.kind,attested:!0,channel:e.channel}}function de(e){return e.existing?e.request.via==="app"?"open_app":"open_management":"recorded"}function le(e){return e.via==="app"?{by:"app"}:{by:"management",name:e.asked_by_name.trim()}}var ce=Object.defineProperty,pe=Object.getOwnPropertyDescriptor,f=(e,s,a,n)=>{for(var r=n>1?void 0:n?pe(s,a):s,c=e.length-1,o;c>=0;c--)(o=e[c])&&(r=(n?o(s,a,r):o(r))||r);return n&&r&&ce(s,a,r),r};const he=250;let u=class extends S{constructor(){super(...arguments),this.buildings=[],this.buildingId="",this.scope="current",this.q="",this.rows=null,this.total=0,this.searchError="",this.cardId="",this.kind="copy",this.channel="",this.confirmed=!1,this.busy=!1,this.error="",this.seq=0}connectedCallback(){super.connectedCallback(),this.buildingId=this.buildings[0]?.id??"",this.search()}disconnectedCallback(){super.disconnectedCallback(),clearTimeout(this.timer),this.seq++}building(){return this.buildings.find(e=>e.id===this.buildingId)}resident(){return m("resident",this.building()?.kind).toLowerCase()}pickScope(e){e!==this.scope&&(this.scope=e,this.cardId="",this.confirmed=!1,this.kind="copy",this.error="",this.search())}picked(){return this.rows?.find(e=>e.id===this.cardId)}nameOf(e){return e.name||m("formerResident",this.building()?.kind)}pickBuilding(e){this.buildingId=e,this.cardId="",this.confirmed=!1,this.search()}typed(e){this.q=e,clearTimeout(this.timer),this.timer=setTimeout(()=>void this.search(),he)}async search(){const e=++this.seq;if(this.searchError="",!!this.buildingId){this.rows=null;try{const s=await U(this.buildingId,ne(this.q,this.scope));if(e!==this.seq)return;this.rows=s.rows.slice(0,A),this.total=s.total,this.cardId&&!this.rows.some(a=>a.id===this.cardId)&&(this.cardId="",this.confirmed=!1)}catch(s){if(e!==this.seq)return;this.rows=[],this.total=0,this.searchError=y(s)||t("לא ניתן לחפש כרגע. נסו שוב.")}}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}draft(){const e=this.picked();return{buildingId:this.buildingId,cardId:this.cardId,kind:this.kind,channel:this.channel,confirmed:this.confirmed,busy:this.busy,purged:!!e&&b(e)}}async submit(){const e=this.picked(),s=oe(this.draft());if(!(!e||!s)){this.busy=!0,this.error="";try{const a=await ee(s),n={outcome:de(a),name:this.nameOf(e)};this.dispatchEvent(new CustomEvent("recorded",{detail:n,bubbles:!0,composed:!0}))}catch(a){this.error=y(a)||t("לא ניתן היה לרשום את הבקשה. נסו שוב.")}finally{this.busy=!1}}}results(){const e=this.rows;if(this.searchError)return i`<p class="error" role="alert" data-behalf-search-error>${this.searchError}</p>`;if(!e)return i`<p class="hint" data-behalf-searching>${t("מחפשים…")}</p>`;const s=this.building()?.kind,a=this.scope==="former";return e.length?i`<fieldset class="picks" data-behalf-results>
      <legend>${t("בחירת {resident}",{resident:m(a?"formerResident":"resident",s).toLowerCase()})}</legend>
      ${e.map(n=>i`<label class="pick" data-card=${n.id} ?data-picked=${n.id===this.cardId}>
        <input type="radio" name="behalf-card" .checked=${n.id===this.cardId} @change=${()=>{this.cardId=n.id,this.confirmed=!1,this.error="",b(n)&&(this.kind="erase")}}>
        <b>${this.nameOf(n)}</b><span>${N(n)}${n.floor_name?` · ${n.floor_name}`:""}</span><span class="grow"></span>
        ${E(n)?i`<span class="tag" data-former>${b(n)?t("הפרטים נמחקו"):m("formerResident",s)}</span>`:n.app.state==="paired"?i`<span class="tag" data-has-app>${t("יש אפליקציה")}</span>`:d}
      </label>`)}
      ${re(this.total,e.length)?i`<p class="hint" data-behalf-more>${t("יש עוד {n}. אפשר לחדד את החיפוש.",{n:this.total-e.length})}</p>`:d}
    </fieldset>`:i`<p class="hint" data-behalf-none>${this.q.trim()?t("לא נמצא {resident} בשם או ביחידה האלה.",{resident:m(a?"formerResident":"resident",s).toLowerCase()}):t("אין {residents} בבניין הזה.",{residents:m(a?"formerResidents":"residents",s).toLowerCase()})}</p>`}render(){const e=this.resident(),s=this.picked(),a=!!s&&E(s),n=!!s&&b(s),r=L(this.draft()),c=this.building();return i`<sw-dialog open heading=${t("בקשה בשם {resident}",{resident:e})} subheading=${this.buildings.length===1?c?.name??"":""}
      data-behalf-dialog>
      <div class="form">
        ${this.buildings.length>1?i`<sw-field label=${t("בניין")}><select data-behalf-building .value=${this.buildingId}
          @change=${o=>this.pickBuilding(o.target.value)}>
          ${this.buildings.map(o=>i`<option value=${o.id} ?selected=${o.id===this.buildingId}>${o.name}</option>`)}</select></sw-field>`:d}
        <sw-segmented size="sm" block label=${t("מי ברשימה")} value=${this.scope} data-behalf-scope
          .options=${[{value:"current",label:m("residents",c?.kind),attrs:{"data-scope":"current"}},{value:"former",label:m("formerResidents",c?.kind),attrs:{"data-scope":"former"}}]}
          @change=${o=>this.pickScope(String(o.detail.value))}></sw-segmented>
        <sw-field type="search" .value=${this.q} label=${t("חיפוש {resident}",{resident:e})} placeholder=${t("שם או יחידה")} data-behalf-search
          @input=${o=>this.typed(o.target.value)} @search-clear=${()=>this.typed("")}></sw-field>
        ${this.results()}
        <sw-segmented size="sm" block label=${t("סוג הבקשה")} value=${this.kind} data-behalf-kind
          .options=${[{value:"copy",label:t("עותק של המידע"),disabled:n,attrs:{"data-kind":"copy"}},{value:"erase",label:t("מחיקה"),attrs:{"data-kind":"erase"}}]}
          @change=${o=>this.kind=String(o.detail.value)}></sw-segmented>
        ${n?i`<p class="note" data-behalf-purged-note>${t("פרטי הכרטיס כבר נמחקו, ואין מה להעתיק. אפשר לבקש רק מחיקה של מה שנשאר: פניות, הודעות ושליחות.")}</p>`:d}
        ${this.kind==="erase"&&a?i`<p class="warn" data-behalf-erase-note data-former-note>${t("המחיקה לא מתבצעת עכשיו: מנהל נוסף יבצע אותה אחרי הקלדת ERASE. אין המתנה ואין הודעה, כי אין דף ל{former}.",{former:m("formerResident",c?.kind).toLowerCase()})}</p>`:this.kind==="erase"?i`<p class="warn" data-behalf-erase-note>${t("המחיקה לא מתבצעת עכשיו: ה{resident} יקבל הודעה ויוכל לבטל אותה, ומנהל נוסף יבצע אותה אחרי זמן ההמתנה ואחרי הקלדת ERASE.",{resident:e})}</p>`:d}
        <sw-segmented size="sm" block label=${t("איך הבקשה הגיעה")} value=${this.channel} data-behalf-channel radio
          .options=${se.map(o=>({value:o,label:t(o==="in_person"?"באופן אישי":o==="phone"?"בטלפון":"בכתב"),attrs:{"data-channel":o}}))}
          @change=${o=>this.channel=String(o.detail.value)}></sw-segmented>
        <sw-checkbox data-behalf-confirm .checked=${this.confirmed} ?disabled=${!s}
          label=${s?t("אישור: הבקשה התקבלה ישירות מ{name}",{name:this.nameOf(s)}):t("אישור: הבקשה התקבלה ישירות מה{resident}",{resident:e})}
          @change=${o=>this.confirmed=W(o)}></sw-checkbox>
        ${a?i`<p class="note" data-behalf-transparency>${t("הבקשה תירשם ביומן הפעולות על שמך, עם השעה והכרטיס. מנהל נוסף או מנהל המערכת יטפל בה. לא תישלח הודעה, כי אין דף ל{former}.",{former:m("formerResident",c?.kind).toLowerCase()})}</p>`:i`<p class="note" data-behalf-transparency>${t("הבקשה תירשם ביומן הפעולות על שמך, עם השעה ושם ה{resident}. ה{resident} יקבל הודעה, מנהל נוסף או מנהל המערכת יטפל בה, וה{resident} יראה בדף שלו שהיא הוגשה בשמו על ידי ההנהלה.",{resident:e})}</p>`}
        ${this.error?i`<p class="error" role="alert" data-behalf-error>${this.error}</p>`:d}
      </div>
      <sw-button slot="footer" @click=${()=>this.close()}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-behalf-run ?disabled=${r!==""} @click=${()=>void this.submit()}>${t("לרשום את הבקשה")}</sw-button>
    </sw-dialog>`}};u.styles=O`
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
  `;f([V({attribute:!1})],u.prototype,"buildings",2);f([l()],u.prototype,"buildingId",2);f([l()],u.prototype,"scope",2);f([l()],u.prototype,"q",2);f([l()],u.prototype,"rows",2);f([l()],u.prototype,"total",2);f([l()],u.prototype,"searchError",2);f([l()],u.prototype,"cardId",2);f([l()],u.prototype,"kind",2);f([l()],u.prototype,"channel",2);f([l()],u.prototype,"confirmed",2);f([l()],u.prototype,"busy",2);f([l()],u.prototype,"error",2);u=f([C("tenants-privacy-behalf")],u);var ue=Object.defineProperty,fe=Object.getOwnPropertyDescriptor,h=(e,s,a,n)=>{for(var r=n>1?void 0:n?fe(s,a):s,c=e.length-1,o;c>=0;c--)(o=e[c])&&(r=(n?o(s,a,r):o(r))||r);return n&&r&&ue(s,a,r),r};const $=5,me=["not_verified","records_kept","duplicate","other"],I=e=>t(e==="not_verified"?"לא ניתן לאמת את המבקש":e==="records_kept"?"יש רישומים שחובה לשמור":e==="duplicate"?"בקשה כפולה":"סיבה אחרת"),we=e=>t(e==="open"?"פתוחה":e==="ready"?"מוכנה":e==="done"?"בוצעה":e==="declined"?"נדחתה":"בוטלה"),ge=(e,s,a=!1)=>{if(e==="none"&&a)return t("לא נשלחה הודעה: אין דף ל{former}",{former:s});if(e==="none")return t("לא נשלחה הודעה: אין ל{resident} ערוץ",{resident:s});if(e==="off")return t("ההודעה ל{resident} כבויה בהגדרות",{resident:s});const n=e.replace(/^page_?/,"");return[e.startsWith("page")?t("פורסמה ל{resident} בדף שלו",{resident:s}):"",n==="whatsapp_queued"?t("הודעת וואטסאפ בתור, טרם אושרה"):n==="whatsapp_sent"?t("נשלחה הודעה ל{resident} בוואטסאפ",{resident:s}):n==="whatsapp_failed"?t("הודעת הוואטסאפ לא נשלחה"):n==="whatsapp_limited"?t("וואטסאפ לא נשלח: כבר נשלחה הודעה ב־24 השעות האחרונות"):""].filter(Boolean).join(" · ")},ve=e=>t(e==="sent"?"המספר הקודם קיבל הודעה בוואטסאפ על השינוי":e==="pending"?"ההודעה למספר הקודם בדרך, טרם אושרה":"המספר הקודם לא קיבל הודעה על השינוי"),v=e=>{if(!e)return"";const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleDateString(J(),{day:"numeric",month:"numeric",year:"numeric"})};let p=class extends S{constructor(){super(...arguments),this.filter="open",this.list=null,this.pageNo=1,this.retention=null,this.error="",this.forbidden=!1,this.note="",this.leftOver=[],this.busy="",this.erasing=null,this.typed="",this.declining=null,this.reason="not_verified",this.narrowView="requests",this.managed=[],this.behalfOpen=!1,this.seq=0}connectedCallback(){super.connectedCallback(),this.load(),this.loadRetention(),this.loadBuildings()}async loadBuildings(){try{this.managed=ie((await Q()).buildings)}catch{this.managed=[]}}recorded(e){const{outcome:s,name:a}=e.detail;this.behalfOpen=!1,this.note=s==="recorded"?t("הבקשה נרשמה בשם {name}. מנהל נוסף או מנהל המערכת יטפל בה.",{name:a}):s==="open_app"?t("ל{name} כבר יש בקשה פתוחה כזו מהאפליקציה. לא נרשמה בקשה נוספת.",{name:a}):t("ל{name} כבר יש בקשה פתוחה כזו שנרשמה בהנהלה. לא נרשמה בקשה נוספת.",{name:a}),this.pageNo=1,this.load()}source(e){const s=le(e);if(s.by==="app")return t("מהאפליקציה");const a=w("resident",g()).toLowerCase();return s.name?t("הוגשה בשם ה{resident} על ידי {name}",{resident:a,name:s.name}):t("הוגשה בשם ה{resident} על ידי ההנהלה",{resident:a})}async load(){const e=++this.seq;this.error="";try{const s=await X(this.filter);if(e!==this.seq)return;this.list=s.requests;const a=Math.max(1,Math.ceil(s.requests.length/$));this.pageNo>a&&(this.pageNo=a)}catch(s){if(e!==this.seq)return;s instanceof q&&s.status===403?this.forbidden=!0:this.error=y(s)||t("לא ניתן לטעון את בקשות הפרטיות")}}async loadRetention(){try{this.retention=await Z()}catch{this.retention=null}}setFilter(e){this.filter=e,this.pageNo=1,this.list=null,this.load()}async act(e,s,a){this.busy=e.id,this.note="",this.leftOver=[];try{await s(),this.note=a,await this.load(),this.loadRetention()}catch(n){this.note=y(n),n instanceof q&&n.status===409&&await this.load()}finally{this.busy=""}}prepare(e){this.act(e,()=>z(e.id,e.revision),t("העותק מוכן ומופיע באפליקציה. אפשר גם להוריד אותו כאן."))}download(e){this.act(e,()=>te(e.id),t("העותק הורד ונרשם ביומן."))}erase(){const e=this.erasing;!e||this.typed!=="ERASE"||(this.erasing=null,this.act(e,async()=>this.leftOver=(await z(e.id,e.revision,"ERASE")).left_over??[],t("הפרטים נמחקו. רישומי הבניין נשארו בלי פרטים מזהים.")))}decline(){const e=this.declining;e&&(this.declining=null,this.act(e,()=>Y(e.id,e.revision,this.reason),t("הבקשה נדחתה.")))}who(e){return e.card.name||w("formerResident",g())}row(e){const s=!!this.busy,a=w("resident",g()).toLowerCase();return i`<li class="row" data-request=${e.id} data-kind=${e.kind} data-state=${e.state}>
      <div class="line">
        <b>${this.who(e)}</b>
        ${e.card.removed?i`<span class="tag" data-former>${e.card.purged?t("הפרטים נמחקו"):w("formerResident",g())}</span>`:d}
        <span class="tag" data-kind=${e.kind}>${e.kind==="copy"?t("עותק של המידע"):t("מחיקה")}</span>
        <span class="tag" data-state=${e.state}>${we(e.state)}</span>
      </div>
      <div class="meta">
        <span>${e.building}${e.card.unit?` · ${N(e.card)}`:""}</span>
        <span data-source=${e.via}>${this.source(e)}</span>
        <span>${t("התקבלה {date}",{date:v(e.created_at)})}</span>
        ${e.state==="ready"&&e.ready_until?i`<span>${t("אפשר לצפות עד {date}",{date:v(e.ready_until)})}</span>`:d}
        ${e.state==="declined"&&e.reason?i`<span>${I(e.reason)}</span>`:d}
        ${e.withdrawn_why==="not_requested"?i`<span data-withdrawn="not_requested">${t("ה{resident} ביטל: לא ביקש",{resident:a})}</span>`:d}
        ${e.via==="management"&&e.notice?i`<span data-notice=${e.notice}>${ge(e.notice,e.card.removed?w("formerResident",g()).toLowerCase():a,e.card.removed)}</span>`:d}
        ${e.number_changed_at?i`<span data-number-watch>${t("המספר בכרטיס שונה בידי ההנהלה ב־{date}",{date:v(e.number_changed_at)})}</span>`:d}
        ${e.number_notice?i`<span data-number-notice=${e.number_notice}>${ve(e.number_notice)}</span>`:d}
        ${e.kind==="copy"&&e.copy_from?i`<span data-copy-from>${t("העותק יכלול רק מה שנרשם מאז שינוי המספר ב־{date}, אלא אם מנהל אחר יאשר שזה אותו {resident}",{date:v(e.copy_from),resident:a})}</span>`:d}
      </div>
      ${e.state==="open"||e.state==="ready"?i`<div class="actions">
        ${e.on_hold?i`<span class="hint" data-hold>${e.number_changed_at?t("ממתינה עד {date}: שבוע השגחה אחרי שינוי המספר",{date:v(e.hold_until)}):t("ממתינה עד {date}, כדי שה{resident} יוכל לבטל",{date:v(e.hold_until),resident:a})}</span>`:d}
        ${e.second_needed?i`<span class="hint" data-second=${e.second_why??"recorded"}>${e.second_why==="number_changed"?t("מנהל אחר או מנהל המערכת יבצע אותה: את המספר בכרטיס שינית לאחרונה"):t("ממתינה לאישור של מנהל נוסף או של מנהל המערכת: מי שרשם את הבקשה לא מבצע אותה")}</span>`:d}
        ${e.kind==="copy"&&e.state==="open"&&!e.second_needed&&!e.on_hold?i`<sw-button size="sm" variant="primary" data-prepare ?disabled=${s} @click=${()=>this.prepare(e)}>${t("להכין עותק")}</sw-button>`:d}
        ${e.kind==="copy"&&e.state==="ready"?i`<sw-button size="sm" data-download ?disabled=${s} @click=${()=>this.download(e)}>${t("להוריד את העותק")}</sw-button>`:d}
        ${e.kind==="erase"&&e.state==="open"&&!e.second_needed&&!e.on_hold?i`<sw-button size="sm" variant="danger" data-erase ?disabled=${s} @click=${()=>{this.typed="",this.erasing=e}}>${t("למחוק")}</sw-button>`:d}
        ${e.state==="open"?i`<sw-button size="sm" variant="ghost" data-decline ?disabled=${s} @click=${()=>{this.reason="not_verified",this.declining=e}}>${t("לדחות")}</sw-button>`:d}
      </div>`:d}
    </li>`}retentionPanel(){const e=this.retention;if(!e)return i`<sw-state-panel state="loading" compact></sw-state-panel>`;const s=e.values,a=e.due,n=e.opt_out,r=o=>t("{n} חודשים",{n:o}),c=(o,T,x,P)=>i`<dt>${o}</dt><dd data-retention=${P}>${T}
      ${x?i`<small>${t("למחיקה עכשיו: {n}",{n:x})}</small>`:d}</dd>`;return i`<h2>${t("שמירת מידע")}</h2>
      <p class="hint">${t("המערכת מוחקת מידע ישן פעם בשעה, לפי משכי השמירה. אפשר לשנות אותם בהגדרות המודול.")}</p>
      <dl>
        ${c(t("הודעות"),r(s.messages_months),a.messages,"messages")}
        ${c(t("פניות סגורות"),r(s.inquiries_months),a.inquiries,"inquiries")}
        ${c(t("תשלומים סגורים"),r(s.payments_months),a.payments,"payments")}
        ${c(t("יומן פעולות"),r(s.activity_months),a.activity,"activity")}
        ${c(t("שליחות קישור"),r(s.link_sends_months),a.link_sends,"link_sends")}
        ${c(w("formerResidents",g()),t("{n} ימים אחרי העזיבה",{n:s.former_resident_days}),a.former_residents,"former")}
      </dl>
      <p class="hint">${t("חשיפות וייצוא: {n} חודשים",{n:s.activity_sensitive_months})}</p>
      ${n.received||n.dropped?i`<p class="hint" data-opt-out>${t("מילת ההסרה מאז ההפעלה: התקבלו {r}, הוחלו {a}, לא טופלו {x}",{r:n.received+n.dropped,a:n.applied,x:n.failed+n.dropped})}</p>`:d}
      <a class="settings" href=${G}>${t("להגדרות")}</a>`}eraseDialog(){const e=this.erasing;if(!e)return d;const s=w("resident",g());return i`<sw-dialog open heading=${t("מחיקת פרטי {resident}",{resident:s})} @close=${()=>this.erasing=null} data-erase-dialog>
      <div class="form">
        <p>${t("המחיקה מסירה את השם, הטלפון, ההערה, הפניות, ההודעות ודיווחי התשלום של {name}, ומנתקת את הטלפונים שלו. נשארים: שורות התשלום של היחידה עם הערות הגזבר, קריאות שירות שנפתחו מפנייה בנוסח שכתב הצוות, ויומן הפעולות בלי ערכים. גיבויים מלפני המחיקה שומרים את הפרטים עד שיוחלפו, ושחזור מהם מוחק אותם שוב. אי אפשר לבטל את המחיקה.",{name:this.who(e)})}</p>
        <p data-erase-bills>${t("אם יש לו כרטיס לקוח בחשבונות החשמל או המים, השם והפרטים נשארים בו ובחשבונות שהופקו.")}</p>
        <sw-field label=${t("כדי לאשר, הקלידו ERASE")}><input data-erase-confirm dir="ltr" autocomplete="off" .value=${this.typed}
          @input=${a=>this.typed=a.target.value.trim()}></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.erasing=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-erase-run ?disabled=${this.typed!=="ERASE"} @click=${()=>this.erase()}>${t("למחוק לצמיתות")}</sw-button>
    </sw-dialog>`}declineDialog(){return this.declining?i`<sw-dialog open heading=${t("דחיית הבקשה")} @close=${()=>this.declining=null} data-decline-dialog>
      <div class="form">
        <sw-field label=${t("סיבה")}><select data-decline-reason .value=${this.reason}
          @change=${e=>this.reason=e.target.value}>
          ${me.map(e=>i`<option value=${e} ?selected=${e===this.reason}>${I(e)}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" @click=${()=>this.declining=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-decline-run @click=${()=>this.decline()}>${t("לדחות")}</sw-button>
    </sw-dialog>`:d}render(){if(this.forbidden)return i`<sw-state-panel icon="lock" state="empty" forbidden heading=${t("אין לך הרשאה לנהל בקשות פרטיות")}></sw-state-panel>`;if(this.error&&!this.list)return i`<sw-state-panel state="error" heading=${t("לא ניתן לטעון את בקשות הפרטיות")} hint=${this.error} actionLabel=${t("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.list)return i`<sw-state-panel state="loading"></sw-state-panel>`;const e=Math.max(1,Math.ceil(this.list.length/$)),s=this.list.slice((this.pageNo-1)*$,this.pageNo*$),a=w("residents",g()),n=i`<div class="top">
      <sw-segmented size="sm" label=${t("סינון")} value=${this.filter} data-privacy-filter
        .options=${[{value:"open",label:t("פתוחות"),attrs:{"data-filter":"open"}},{value:"all",label:t("הכול"),attrs:{"data-filter":"all"}}]}
        @change=${r=>this.setFilter(String(r.detail.value))}></sw-segmented>
      <span class="grow"></span>
      ${this.managed.length?i`<sw-button size="sm" icon="plus" data-behalf-open ?disabled=${!!this.busy}
        @click=${()=>{this.note="",this.behalfOpen=!0}}>${t("בקשה בשם {resident}",{resident:w("resident",g()).toLowerCase()})}</sw-button>`:d}
      <sw-button class="switch" size="sm" variant="ghost" data-privacy-view
        @click=${()=>this.narrowView=this.narrowView==="requests"?"retention":"requests"}>${this.narrowView==="requests"?t("שמירת מידע"):t("בקשות פרטיות")}</sw-button>
    </div>`;return i`${n}${this.note?i`<p class="note" role="status" data-privacy-note>${this.note}</p>`:d}
      ${this.leftOver.length?i`<p class="note" role="status" data-left-over>${t("נשארו פרטים שהמערכת לא יודעת אם הם של מי שנמחק")}
        ${this.leftOver.map(r=>i`<a class="settings" href=${K(r)}>${t("לכרטיס הלקוח")}</a> `)}</p>`:d}
      <div class="cols" data-view=${this.narrowView}>
        <section class="panel requests" data-privacy-list>
          <h2>${t("בקשות פרטיות")}</h2>
          ${s.length?i`<ul>${s.map(r=>this.row(r))}</ul>
            ${e>1?i`<sw-pager .page=${this.pageNo} .pages=${e} @page-change=${r=>this.pageNo=r.detail.page}></sw-pager>`:d}`:i`<sw-state-panel icon="shield" state="empty" compact heading=${this.filter==="open"?t("אין בקשות פתוחות"):t("אין בקשות")}
              hint=${t("בקשות של {residents} לעותק של המידע עליהם או למחיקתו יופיעו כאן.",{residents:a})} data-privacy-state="empty"></sw-state-panel>`}
        </section>
        <section class="panel retention" data-privacy-retention>${this.retentionPanel()}</section>
      </div>${this.eraseDialog()}${this.declineDialog()}
      ${this.behalfOpen?i`<tenants-privacy-behalf .buildings=${this.managed} @close=${()=>this.behalfOpen=!1}
        @recorded=${r=>this.recorded(r)}></tenants-privacy-behalf>`:d}`}};p.styles=O`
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
  `;h([l()],p.prototype,"filter",2);h([l()],p.prototype,"list",2);h([l()],p.prototype,"pageNo",2);h([l()],p.prototype,"retention",2);h([l()],p.prototype,"error",2);h([l()],p.prototype,"forbidden",2);h([l()],p.prototype,"note",2);h([l()],p.prototype,"leftOver",2);h([l()],p.prototype,"busy",2);h([l()],p.prototype,"erasing",2);h([l()],p.prototype,"typed",2);h([l()],p.prototype,"declining",2);h([l()],p.prototype,"reason",2);h([l()],p.prototype,"narrowView",2);h([l()],p.prototype,"managed",2);h([l()],p.prototype,"behalfOpen",2);p=h([C("tenants-privacy")],p);export{p as TenantsPrivacy};
