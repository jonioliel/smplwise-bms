const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ms}from"./sw-logo-art-PLtEZJxU.js";import{n as B,o as c,a as U,M as ae,N as E,aq as ie,tp as ne,tq as re,i3 as ss,z as as,A as m,b as n,q as W,t as u,aW as le,dR as oe,a_ as de,E as X,tr as ce,ts as Ks,tt as pe,tu as he,tv as ue,tw as me,tx as we,ty as be,tz as ve,tA as fe,tB as ge,m as $e,aU as ye,tC as xe,es as os,tD as ke,b6 as ls,b4 as zs,J as _e,rf as D,c as N,b0 as cs,b2 as Vs,a$ as Ys,b1 as Gs,b7 as ps,tE as hs,gQ as us,gK as h,ki as Es,bJ as Se,f8 as ws,eQ as ze,ap as Ee,f7 as bs,T as Js,K as Oe,tF as Ce,ja as Te,tG as qe,o_ as K,tH as qs,tI as es,p as Pe,a4 as Ae,tJ as Ps,tK as Re,tL as vs,tM as fs,tN as As,tO as Rs,gj as rs,tP as Le,tQ as J,Y as Ne,Z as Me,rz as Ls,tR as j,dm as Ie,tS as He,a6 as De,gc as je,tT as Fe,tU as Be,tV as Ns,dg as Ms,tW as Ue,tX as We,e9 as Qe,gD as Ke,g8 as Ve,cA as Ye,tY as gs,tZ as Ge,a5 as Je,t_ as Xe,t$ as Ze,u0 as st,ea as et,u1 as Is,u2 as tt,u3 as at,u4 as it,u5 as nt,u6 as rt,u7 as lt,u8 as ot,u9 as dt}from"./index-BnthiMMC.js";import{l as Os}from"./live-CHWCI2eL.js";import"./sw-table-FeDS225e.js";import{T as ct}from"./toast-controller-BPX0Tkjm.js";import{R as pt}from"./read-back-XM9W5SwR.js";import"./sw-pager-CmyogOii.js";import{l as ht}from"./load-state-ssunqIN9.js";import{m as ut}from"./media-page-Byr3Y3IJ.js";import{t as p,f as Hs,i as mt,b as Ds}from"./area-text-DZ-hom-5.js";import{a as wt}from"./user-pick-0r3-sl_J.js";import"./need-stepper-CFcHQte1.js";import{n as js,m as bt,M as vt,a as ts,b as $s,c as ys,e as xs,f as ft,p as gt,g as $t,h as yt,i as xt,t as kt,j as _t,k as St,l as Fs,o as zt,q as Bs,r as Et,u as Ot,v as Ct,x as Tt,y as qt,z as Pt}from"./notify-logic-aSZARuKy.js";import{c as At}from"./edit-conflict-box-Dr7UH9Hw.js";import{S as Rt}from"./shared-edit-tLRCOwGK.js";import{b as Lt}from"./bubble-chrome-BfsheCNE.js";import{s as Nt}from"./settings-BDbeaH51.js";import{t as r}from"./system-b-C12QyTGR.js";import"./ring-mark-DgNzAFUy.js";import"./load-state-logic-BQY85pC8.js";import"./lead-reserve-BJSvf7xq.js";import"./sw-edit-conflict-CGTR9NKQ.js";var Mt=Object.defineProperty,It=Object.getOwnPropertyDescriptor,Z=(s,e,t,a)=>{for(var i=a>1?void 0:a?It(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Mt(e,t,i),i};let F=class extends U{constructor(){super(...arguments),this.shown=!1,this.optedOut=!1,this.busy=!1,this.message="",this.error="",this.asked=!1}connectedCallback(){super.connectedCallback(),this.stop=ae(()=>this.check())}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}check(){this.asked||!E()||!ie("presence.report")||(this.asked=!0,ne().then(s=>{this.optedOut=s.opted_out,this.shown=s.enabled||s.opted_out}).catch(()=>{this.shown=!1}))}async set(s){this.busy=!0,this.error="";try{this.optedOut=(await re(s)).opted_out,this.message=ss("optOutSaved"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=as(e)}finally{this.busy=!1}}render(){return this.shown?n`<sw-card heading=${ss("title")} data-presence-optout-card>
      <div class="row"><span class="lbl">${ss("optOut")}<span class="muted">${ss("optOutHint")}</span></span>
        <sw-toggle controlled ?checked=${this.optedOut} ?disabled=${this.busy} label=${ss("optOut")} labelHidden data-presence-optout
          @change=${s=>void this.set(s.detail.checked)}></sw-toggle></div>
      ${this.message?n`<span class="ok" role="status">${this.message}</span>`:m}
      ${this.error?n`<span class="err" role="alert">${this.error}</span>`:m}
    </sw-card>`:m}};F.styles=B`
    :host { display: block; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; }
    .lbl { display: flex; flex-direction: column; gap: 2px; font-weight: var(--sw-fw-medium); }
    .muted { color: var(--sw-text-muted, var(--sw-text-2)); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); }
    .ok { color: var(--sw-live); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger); font-size: var(--sw-fs-sm); }
  `;Z([c()],F.prototype,"shown",2);Z([c()],F.prototype,"optedOut",2);Z([c()],F.prototype,"busy",2);Z([c()],F.prototype,"message",2);Z([c()],F.prototype,"error",2);F=Z([W("presence-opt-out")],F);var Ht=Object.defineProperty,Dt=Object.getOwnPropertyDescriptor,T=(s,e,t,a)=>{for(var i=a>1?void 0:a?Dt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Ht(e,t,i),i};const jt=[{id:"alerts",label:u("התראות מחוקים"),detail:u('כל התראה שחוק ב"חוקים והתראות" מעלה: תנועה, חציית קו, אדם, רכב')},{id:"doors",label:u("דלתות וכניסה"),detail:u("פתיחה, נעילה ושחרור של דלתות ומנעולים במבנה")},{id:"device_faults",label:u("תקלות בהתקנים"),detail:u("מצלמה שאיבדה וידאו, חבלה, דיסק, חיישן שנעלם")},{id:"system",label:u("בריאות המערכת"),detail:u("אירועי מערכת של ה־NVR (רשת, התנגשות כתובות, גישה לא חוקית)")}],Ft={insecure:u("התראות Push דורשות חיבור מאובטח (https). פתחו את Arx בכתובת שמתחילה ב־https."),unsupported:u("הדפדפן הזה אינו תומך בהתראות Push."),ios_install:u('באייפון ובאייפד ההתראות מגיעות רק לאפליקציה שהותקנה: ב־Safari הקישו שיתוף ← "הוספה למסך הבית", פתחו את Arx מהמסך הבית וחזרו לכאן.'),denied:u("ההתראות חסומות בדפדפן לאתר הזה. שחררו אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ורעננו."),android_shell:u("אפליקציית Android עדיין לא מקבלת התראות Push. כדי לקבל התראות בטלפון, פתחו את Arx בדפדפן Chrome (או התקינו אותו משם למסך הבית) והפעילו כאן את ההתראות.")};let z=class extends U{constructor(){super(...arguments),this.devicesOnly=!1,this.embedded=!1,this.support="ok",this.rows=[],this.thisHash=null,this.prefs=null,this.draft=null,this.busy=!1,this.toaster=new ct(this,{ms:4e3}),this.error="",this.loaded=!1,this.loadFailed=!1,this.rotateArmed=!1,this.back=new pt(this,async()=>{const s=await this.load();return this.error="",s})}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(this.support=ce(),!E())return this.prefs=this.draft={categories:{alerts:!0,doors:!0,device_faults:!0,system:!0},quiet:{enabled:!1,from:"22:00",to:"07:00",allow_critical:!0},updated_at:null},this.loaded=!0,"";try{const[s,e]=await Promise.all([Ks(),this.devicesOnly?Promise.resolve(null):pe()]);this.rows=s.subscriptions,e&&(this.prefs=e,this.draft=structuredClone(e));const t=this.support==="ok"?await he().catch(()=>null):null;this.thisHash=t?await ue(t.endpoint):null,this.error="",this.loadFailed=!1,this.back.landed()}catch(s){this.error=as(s),this.loadFailed=!this.loaded||this.loadFailed}return this.loaded=!0,this.error}get subscribedHere(){return!!this.thisHash&&this.rows.some(s=>s.endpoint_hash===this.thisHash)}flash(s){this.toaster.show(s),this.error=""}async run(s){this.busy=!0,this.error="";try{await s()}catch(e){this.error=as(e)}finally{this.busy=!1}}enable(){return this.run(async()=>{await me(),await this.back.confirm(()=>this.flash(u("ההתראות הופעלו במכשיר הזה.")),()=>this.subscribedHere)})}disable(){return this.run(async()=>{await we(this.rows),await this.back.confirm(()=>this.flash(u("ההתראות כובו במכשיר הזה.")),()=>!this.subscribedHere)})}removeRow(s){return this.run(async()=>{await be(s.id),await this.back.confirm(()=>this.flash(u("המכשיר הוסר.")),()=>!this.rows.some(e=>e.id===s.id))})}test(){return this.run(async()=>{const s=await ve();this.flash(s.sent?s.sent===1?u("נשלחה התראת בדיקה ל־{n} מכשיר.",{n:s.sent}):u("נשלחה התראת בדיקה ל־{n} מכשירים.",{n:s.sent}):u("שירות ה־Push לא אישר את המשלוח; ראו את מצב המכשירים למטה.")),await this.load()})}save(){const s=this.draft;if(s)return this.run(async()=>{this.prefs=await fe({categories:s.categories,quiet:s.quiet}),this.draft=structuredClone(this.prefs),this.flash(u("ההעדפות נשמרו."))})}rotate(){if(!this.rotateArmed){this.rotateArmed=!0;return}return this.rotateArmed=!1,this.run(async()=>{const s=await ge();await this.back.confirm(()=>this.flash(u("נוצר מפתח חדש; {n} הרשמות הוסרו. מכשירים שמאשרים התראות יירשמו מחדש בפתיחה הבאה של Arx.",{n:s.subscriptions_removed})))})}renderKey(){return!E()||!($e.me?.permissions_installation??[]).includes("system.configure")?m:n`<sw-card heading=${u("מפתח ההתראות של ההתקנה")}>
      <div class="note">${u("מפתח ה־VAPID חותם על כל ההתראות של ההתקנה. החלפה מוחקת את כל ההרשמות של כל המשתמשים; כל מכשיר שמאשר התראות נרשם מחדש בפתיחה הבאה של Arx. רק אם המפתח נחשף (למשל גיבוי של המערכת שיצא מהשליטה).")}</div>
      <div class="foot"><sw-button variant=${this.rotateArmed?"danger":"secondary"} icon="refresh" data-push-rotate ?disabled=${this.busy} @click=${()=>this.rotate()}>${this.rotateArmed?u("לחצו שוב לאישור ההחלפה"):u("החלפת המפתח")}</sw-button></div>
    </sw-card>`}setCat(s,e){this.draft&&(this.draft={...this.draft,categories:{...this.draft.categories,[s]:e}})}setQuiet(s){this.draft&&(this.draft={...this.draft,quiet:{...this.draft.quiet,...s}})}fmt(s){if(!s)return"—";try{return ye(new Date(s))}catch{return s}}renderDevice(){const s=E(),e=this.subscribedHere,t=this.support==="ok";return n`<sw-card heading=${u("המכשיר הזה")}>
      ${t?m:n`<div class="note" data-push-support=${this.support}>${Ft[this.support]}</div>`}
      ${xe()?n`<div class="note">${u("Arx פתוח כאן בתוך אפליקציית הבית. ההרשמה נרשמת על אותו משתמש גם בגישה מרחוק; לחיצה על התראה פותחת את Arx באותה אפליקציה.")}</div>`:m}
      <div class="row">
        <span class="lbl">${u("התראות Push במכשיר הזה")}<span class="muted">${e?u("פעיל: התראות יגיעו גם כשהאפליקציה סגורה"):u("כבוי")}</span></span>
        <span data-push-state=${e?"on":"off"}><sw-badge kind=${e?"live":"neutral"} label=${e?u("פעיל"):u("כבוי")}></sw-badge></span>
      </div>
      <div class="foot">
        ${e?n`<sw-button data-push-disable ?disabled=${this.busy||!s} @click=${()=>this.disable()}>${u("כיבוי במכשיר הזה")}</sw-button>`:n`<sw-button variant="primary" icon="bell" data-push-enable ?disabled=${this.busy||!s||!t} @click=${()=>this.enable()}>${u("הפעלת התראות במכשיר הזה")}</sw-button>`}
        <sw-button icon="bell" data-push-test ?disabled=${this.busy||!s||!this.rows.length} @click=${()=>this.test()}>${u("שליחת התראת בדיקה")}</sw-button>
        ${this.message?n`<span class="ok" data-push-message>${this.message}</span>`:m}
        ${this.error?n`<span class="err" data-push-error>${this.error}</span>`:m}
      </div>
      ${this.back.note()}
    </sw-card>`}renderCategories(){const s=this.draft;return n`<sw-card heading=${u("אילו התראות לשלוח")}>
      <div class="note">${u("רק מה שמותר לך לראות: התראה על מצלמה מגיעה רק למי שיש לו גישה למצלמה או לקומה שלה.")}</div>
      ${jt.map(e=>n`<div class="row">
          <span class="lbl">${e.label}<span class="muted">${e.detail}</span></span>
          <sw-toggle data-push-cat=${e.id} label=${e.label} labelHidden ?checked=${s?.categories[e.id]??!0} @change=${t=>this.setCat(e.id,t.detail.checked)}></sw-toggle>
        </div>`)}
    </sw-card>`}renderQuiet(){const s=this.draft?.quiet;return n`<sw-card heading=${u("שעות שקט")}>
      <div class="row">
        <span class="lbl">${u("שעות שקט")}<span class="muted">${u("בטווח הזה לא יישלחו התראות (לפי אזור הזמן של המערכת)")}</span></span>
        <sw-toggle data-push-quiet label=${u("שעות שקט")} labelHidden ?checked=${s?.enabled??!1} @change=${e=>this.setQuiet({enabled:e.detail.checked})}></sw-toggle>
      </div>
      <div class="row">
        <span class="lbl">${u("מ־ עד")}<span class="muted">${u("טווח לילה (למשל 22:00–07:00) עובר את חצות")}</span></span>
        <span class="times">
          <sw-field><input type="time" lang=${os()} data-push-from aria-label=${u("תחילת שעות השקט")} .value=${s?.from??"22:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({from:e.target.value})} /></sw-field>
          <span>–</span>
          <sw-field><input type="time" lang=${os()} data-push-to aria-label=${u("סוף שעות השקט")} .value=${s?.to??"07:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({to:e.target.value})} /></sw-field>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${u("התראות קריטיות גם בשעות השקט")}<span class="muted">${u("למשל מצלמה שאיבדה וידאו או דיסק שנכשל")}</span></span>
        <sw-toggle data-push-critical label=${u("קריטיות גם בשקט")} labelHidden ?checked=${s?.allow_critical??!0} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({allow_critical:e.detail.checked})}></sw-toggle>
      </div>
    </sw-card>`}renderDevices(){return this.rows.length?n`<sw-card heading=${u("המכשירים שלי")} data-push-devices>
      ${this.rows.map(s=>n`<div class="row" data-push-row=${s.id}>
          <span class="dev"><sw-icon name=${s.endpoint_hash===this.thisHash?"check":"bell"} size=${18}></sw-icon><span class="lbl">${ke(s.endpoint_host)}${s.endpoint_hash===this.thisHash?` · ${u("המכשיר הזה")}`:""}<span class="muted">${u("נרשם {when}",{when:this.fmt(s.created_at)})} · ${u("נשלח אחרון {when}",{when:this.fmt(s.last_ok_at)})}${s.failures?` · ${u("{n} כשלים",{n:s.failures})}`:""}${s.channel?n` · <span class="ltr">${s.channel}</span>`:""}</span></span></span>
          <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy} @click=${()=>this.removeRow(s)}>${u("הסרה")}</sw-button>
        </div>`)}
    </sw-card>`:m}render(){const s=JSON.stringify(this.draft?.categories)!==JSON.stringify(this.prefs?.categories)||JSON.stringify(this.draft?.quiet)!==JSON.stringify(this.prefs?.quiet),e=this.loaded?this.loadFailed?n`<sw-state-panel compact state="error" heading=${u("לא הצלחנו לקרוא את ההרשמות")} hint=${this.error} actionLabel=${u("נסו שוב")} data-push-load-error @action=${()=>void this.load()}></sw-state-panel>`:null:n`<sw-state-panel compact state="loading" data-push-loading></sw-state-panel>`,t=n`<div class="sections" data-push-settings data-loaded=${this.loaded?"1":"0"}>
        ${e??this.renderDevice()}
        ${this.devicesOnly||e?m:n`${this.renderCategories()} ${this.renderQuiet()}
            <div class="foot sticky"><sw-button variant="primary" icon="check" data-push-save ?disabled=${!s||this.busy||!E()} @click=${()=>this.save()}>${u("שמירת ההעדפות")}</sw-button></div>`}
        ${this.renderDevices()} <presence-opt-out></presence-opt-out> ${this.renderKey()}
      </div>`;return this.embedded?t:n`<sw-page heading=${u("התראות")} subheading=${E()?this.devicesOnly?u("המכשירים שלך"):u("התראות Push לטלפון ולמחשב שלך · לכל משתמש בנפרד"):u("התראות Push · נתוני הדגמה")}>${t}</sw-page>`}};z.styles=B`
    .sections {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-inline-size: 760px;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 9px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .lbl {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-inline-size: 0;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      line-height: 1.55;
      padding-block: 4px 8px;
    }
    .times {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .times input {
      inline-size: 110px;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      padding-block-start: 10px;
    }
    /* POLISH4-WP8 (owner Q7): the preferences save row stays in view on a phone while the long page scrolls under it - the same look as
       the settings kit's .foot.sticky (styles/settings.ts), kept local because this element does not load the kit */
    @media (max-width: 767px) {
      .foot.sticky {
        position: sticky;
        inset-block-end: var(--sw-s-2);
        z-index: 3;
        padding: 10px var(--sw-s-2);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-solid);
        box-shadow: var(--sw-shadow-3);
      }
    }
    ${le}
    ${oe}
    .dev {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    ${de}
    @media (max-width: 767px) {
      .row {
        flex-wrap: wrap;
      }
    }
  `;T([X({type:Boolean,attribute:"devices-only"})],z.prototype,"devicesOnly",2);T([X({type:Boolean})],z.prototype,"embedded",2);T([c()],z.prototype,"support",2);T([c()],z.prototype,"rows",2);T([c()],z.prototype,"thisHash",2);T([c()],z.prototype,"prefs",2);T([c()],z.prototype,"draft",2);T([c()],z.prototype,"busy",2);T([c()],z.prototype,"error",2);T([c()],z.prototype,"loaded",2);T([c()],z.prototype,"loadFailed",2);T([c()],z.prototype,"rotateArmed",2);z=T([W("arx-notifications-settings")],z);const Bt={view:()=>zs("notify/whatsapp"),save:s=>ls("notify/whatsapp",s),test:()=>_e("notify/whatsapp/test"),mine:()=>zs("me/notify-whatsapp"),setOptIn:(s,e)=>ls("me/notify-whatsapp",s?{opted_in:!0,confirm:e}:{opted_in:!1}),setOptOut:(s,e)=>ls("me/notify-whatsapp",s?{opted_in:!1}:{opted_in:!0,confirm:e})};function Ut(){let s={enabled:!1,per_user_hour:4,dedupe_min:30,budget_pct:50,budget_critical_pct:80,detail:"type_place",detail_levels:["generic","type_place"],normalized:[],warnings:[],revision:0,ranges:{per_user_hour:[1,30],dedupe_min:[5,1440],budget_pct:[10,90],budget_critical_pct:[10,90]},account:{mapped:!0,label:"וואטסאפ ····0191",state:"connected"},reachable_users:3,accounts_href:"#/system/messaging-accounts",test:{own_number:!0,masked:"····0191"},people:null,candidates:[{id:"d1",name:"מאיה ברק",roles:["ניהול המתחם"],number:"confirmed",on_shift:!1},{id:"d2",name:"יונתן שלו",roles:["ביטחון"],number:"confirmed",on_shift:!0},{id:"d3",name:"נועה פרידמן",roles:["קבלה"],number:"confirmed",on_shift:!0},{id:"d4",name:"רותם כהן־לוי",roles:["גבייה"],number:"waiting",on_shift:!1},{id:"d5",name:"תמר אשכנזי",roles:["ניהול המתחם"],number:"none",on_shift:!1}]},e={channel_enabled:!1,has_number:!0,masked:"····0191",source:"directory",opted_in:!1,number_changed:!1,directory_declined:!1,consent:"declined",confirm:"demo0123456789ab",stored_opt_in:!1},t=0;const a=(i,l,o)=>new N(i,{code:l,user_message:o,retryable:i===429,correlation_id:"demo",details:{}});return{view:async()=>structuredClone(s),save:async i=>{if(i.revision!==s.revision&&!("people_was"in i))throw a(412,"settings_conflict",D("ההגדרות השתנו בינתיים; טען מחדש."));const[l,o]=s.ranges.per_user_hour,[v,k]=s.ranges.dedupe_min;if(i.per_user_hour!==void 0&&(i.per_user_hour<l||i.per_user_hour>o))throw a(422,"validation",D("ערך מספרי מחוץ לטווח."));if(i.dedupe_min!==void 0&&(i.dedupe_min<v||i.dedupe_min>k))throw a(422,"validation",D("ערך מספרי מחוץ לטווח."));const g=i.budget_pct??s.budget_pct,_=i.budget_critical_pct??s.budget_critical_pct;if(g<10||g>90||_<10||_>90||_<g)throw a(422,"validation",D("ערך מספרי מחוץ לטווח."));return s={...s,..."enabled"in i?{enabled:!!i.enabled}:{},...i.per_user_hour!==void 0?{per_user_hour:i.per_user_hour}:{},...i.dedupe_min!==void 0?{dedupe_min:i.dedupe_min}:{},budget_pct:g,budget_critical_pct:_,...i.detail?{detail:i.detail}:{},...i.people!==void 0?{people:i.people}:{},revision:s.revision+1},e={...e,channel_enabled:s.enabled},structuredClone(s)},test:async()=>{if(!s.account.mapped)throw a(409,"channel_unavailable",D("לא נבחר חשבון וואטסאפ להתראות."));if(++t>3)throw a(429,"rate_limited",D("יותר מדי הודעות בדיקה. נסו שוב מאוחר יותר."));return{ok:!0,outcome:"sent",code:null}},mine:async()=>({...e}),setOptIn:async(i,l)=>{if(i&&l!==e.confirm)throw a(409,"number_changed",D("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:i,stored_opt_in:i,number_changed:!1,consent:i&&!e.directory_declined?"granted":"declined"}},setOptOut:async(i,l)=>{if(!i&&l!==e.confirm)throw a(409,"number_changed",D("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:!i,stored_opt_in:!i,number_changed:!1,consent:!i&&!e.directory_declined?"granted":"declined"}}}}let Wt=null;const M=()=>E()?Bt:Wt??=Ut(),Cs={keyUnreadable:"מפתח ההודעות של המערכת לא נקרא - אי אפשר לאמת הסכמות, ולכן לא נשלחות התראות בוואטסאפ",normalized:"ערך שמור לא היה בטווח ותוקן - שמרו כדי לאשר",budget:"חלק מתקציב החשבון",budgetHint:"השאר נשמר להודעות ניהול השירות ולקודי אימות",budgetCritical:"חלק לקריטי",budgetCriticalHint:"קריטי והסלמה רשאים להשתמש עד כאן",detail:"פירוט בהודעה",detailHint:"תוכן ההתראה עצמו לא נשלח לוואטסאפ",detail_generic:"כללי",detail_type_place:"סוג ומקום",mine_title:"וואטסאפ שלי",mine_sub:"התראות לוואטסאפ האישי שלך, רק אם אישרת את המספר בעצמך",mine_number:"המספר",mine_src_directory:"מרשימת אנשי הקשר",mine_src_profile:"מהפרופיל",mine_status:"מצב",mine_on:"מקבל התראות",mine_off:"לא מקבל התראות",mine_changed:"המספר השתנה - אשר מחדש כדי לקבל התראות",mine_declined:"ברשימת אנשי הקשר וואטסאפ אינו הערוץ המועדף",mine_none:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",mine_confirm:"אישור המספר וקבלת התראות",mine_stop:"הפסקת התראות בוואטסאפ",on:"פעיל",off:"כבוי",attention:"דורש טיפול",title:"וואטסאפ",sub:"התראות לטלפון האישי של המשתמש, מהחשבון שנבחר בערוץ ההודעות",enabled:"שליחת התראות בוואטסאפ",enabledHint:"כבוי = שום התראה לא נשלחת בוואטסאפ, גם אם סומנה במדיניות",account:"חשבון שולח",accountNone:"לא נבחר חשבון",accountPick:"בחירת חשבון",st_connected:"מחובר",st_disconnected:"מנותק",st_unknown:"לא ידוע",st_missing:"לא נמצא",mine_not_chosen:"המספר אושר, אבל לא נבחרת לקבל התראות בוואטסאפ",whoTitle:"מי מקבל בוואטסאפ",whoAll:"כל מי שאישר",whoSome:"רק אנשים שבחרתי",whoPick:"בחירת אנשים",whoOk:"{n} אנשים אישרו את המספר שלהם",whoOkOne:"אדם אחד אישר את המספר שלו",whoOkNone:"עוד אף אחד לא אישר את המספר שלו",whoWill:"יקבלו: {names}",whoMore:"ועוד {n}",whoSearch:"חיפוש לפי שם",whoNotFound:"אין אדם בשם הזה",whoCount:"נבחרו {n} מתוך {m}",who_confirmed:"המספר אושר",who_waiting:"המספר לא אושר",who_none:"אין מספר",whoShift:"במשמרת השבוע",whoNote:"מי שלא אישר את המספר שלו לא יקבל, גם אם נבחר. גם מי שבמשמרת מקבל בוואטסאפ רק אם נבחר כאן.",whoStop1:"אדם אחד יפסיק לקבל בוואטסאפ",whoStop2:"שני אנשים יפסיקו לקבל בוואטסאפ",whoStop:"{n} אנשים יפסיקו לקבל בוואטסאפ",whoStopIt:", והוא במשמרת בשבוע הקרוב",whoStopShift1:", אחד מהם במשמרת בשבוע הקרוב",whoStopShift:", {s} מהם במשמרת בשבוע הקרוב",whoStopEnd:". באפליקציה ובמייל לא משתנה דבר.",whoNobody:"אף אחד מהאנשים שנבחרו לא יקבל וואטסאפ, גם לא על סכנה. התראות ימשיכו להגיע באפליקציה ובמייל לפי ההגדרות.",whoError:"הבחירה לא נשמרה. נסו שוב.",whoCancel:"ביטול",whoSave:"שמירה",cap:"לכל משתמש בשעה",capHint:"התראה קריטית והסלמה אינן נספרות",dedupe:"בלי כפילות במשך",minutes:"דק׳",test:"שליחת בדיקה",testing:"שולח…",testHint:"נשלחת רק למספר שלך ({masked})",testNoNumber:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",testOk:"הודעת הבדיקה נשלחה",testFail:"הבדיקה נכשלה",warnOffAccount:"אין חשבון שולח - ההתראות לא יישלחו",saved:"נשמר",loading:"טוען…",error:"לא ניתן לטעון את הגדרות הוואטסאפ",retry:"נסה שוב",less:"פחות",more:"יותר"},Xs=cs("en","i18n/notify-whatsapp","en"),Zs=cs("ar","i18n/notify-whatsapp","ar"),se=cs("ru","i18n/notify-whatsapp","ru");function is(){return Gs(["en","ar","ru"])}const Qt={he:Cs,en:Xs,ar:Zs,ru:se};function d(s,e,t=is()){const a=Qt[t][s]??Cs[s]??s;return Ys(a,e)}Vs("i18n/notify-whatsapp",{he:Cs,en:Xs,ar:Zs,ru:se});const S={stepCap(s,e){const[t,a]=s.ranges.per_user_hour;return Math.min(a,Math.max(t,s.per_user_hour+e))},warning(s){return s.enabled&&!s.account.mapped?"no_account":null},tone(s){return s.enabled?s.account.mapped&&s.account.state==="connected"?"ok":"bad":"off"},canTest(s){return s.test.own_number&&s.account.mapped},stepPct(s,e,t){const[a,i]=s.ranges[e],l=Math.min(i,Math.max(a,s[e]+t));return e==="budget_pct"?{budget_pct:l,budget_critical_pct:Math.max(l,s.budget_critical_pct)}:{budget_pct:Math.min(s.budget_pct,l),budget_critical_pct:l}},canStop(s){return!!s&&s.channel_enabled&&(s.opted_in||!!s.stored_opt_in)},receivers(s,e=s.people&&new Set(s.people)){return s.candidates.filter(t=>t.number==="confirmed"&&(!e||e.has(t.id)))},stopping(s,e){return S.receivers(s).filter(t=>!e.has(t.id))},stopText(s){const e=s.length,t=s.filter(l=>l.on_shift).length;if(!e)return"";const a=e===1?d("whoStop1"):e===2?d("whoStop2"):d("whoStop",{n:e}),i=t?e===1?d("whoStopIt"):t===1?d("whoStopShift1"):d("whoStopShift",{s:t}):"";return`${a}${i}${d("whoStopEnd")}`},mineState(s){return!s||!s.channel_enabled?"hidden":s.has_number?s.directory_declined?"declined":s.number_changed?"changed":s.opted_in?s.chosen===!1?"not_chosen":"on":"off":"none"}};var Kt=Object.defineProperty,Vt=Object.getOwnPropertyDescriptor,H=(s,e,t,a)=>{for(var i=a>1?void 0:a?Vt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Kt(e,t,i),i};const Yt={confirmed:"ok",waiting:"warn",none:""},Gt=6,Jt=12;let q=class extends U{constructor(){super(...arguments),this.disabled=!1,this.open=!1,this.picked=new Set,this.was=null,this.q="",this.page=1,this.busy=!1,this.error="",this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>{this.page=1,this.requestUpdate()}}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}edit(){this.was=this.view.people,this.picked=new Set(this.was??S.receivers(this.view).map(s=>s.id)),this.q="",this.page=1,this.error="",this.open=!0}toggle(s){const e=new Set(this.picked);e.delete(s)||e.add(s),this.picked=e}async save(s){if(!this.busy){this.busy=!0,this.error="";try{this.done(await M().save({people:s,people_was:this.open?this.was:this.view.people,revision:this.view.revision}),!0),this.open=!1}catch(e){const t=e instanceof N?e.body.user_message||e.code:d("whoError");e instanceof N&&e.code==="changed_meanwhile"&&await this.reload(),this.error=t}finally{this.busy=!1}}}async reload(){try{this.view=await M().view(),this.done(this.view,!1),this.open&&this.edit()}catch{}}done(s,e){this.dispatchEvent(new CustomEvent("who-saved",{detail:{view:s,saved:e}}))}onMode(s){s==="some"?this.edit():this.view.people!==null&&this.save(null)}list(){const s=this.view.candidates,e=this.q.trim().toLocaleLowerCase(),t=e?s.filter(o=>o.name.toLocaleLowerCase().includes(e)):s,a=this.mq.matches?Gt:Jt,i=Math.max(1,Math.ceil(t.length/a)),l=Math.min(this.page,i);return n`<div class="top">
        <sw-field type="search" data-who-search placeholder=${d("whoSearch")} aria-label=${d("whoSearch")} .value=${this.q}
          @input=${o=>{this.q=o.target.value,this.page=1}}></sw-field>
        <span class="tag" data-who-count>${d("whoCount",{n:this.picked.size,m:s.length})}</span></div>
      ${t.length?n`<ul>${t.slice((l-1)*a,l*a).map(o=>{const v=[o.roles.join(", "),o.on_shift?d("whoShift"):""].filter(Boolean).join(" · ");return n`<li><label><sw-checkbox in-label labelHidden label=${o.name} data-who=${o.id} .checked=${this.picked.has(o.id)} ?disabled=${this.busy} @change=${()=>this.toggle(o.id)}></sw-checkbox>
          <sw-avatar decorative name=${o.name} .size=${32}></sw-avatar><span class="who"><b dir="auto" title=${o.name}>${o.name}</b>${v?n`<small title=${v}>${v}</small>`:m}</span>
          <span class="tag ${Yt[o.number]}" data-who-number=${o.number}>${d(`who_${o.number}`)}</span></label></li>`})}</ul>`:n`<div class="note" data-who-none>${d("whoNotFound")}</div>`}
      ${i>1?n`<sw-pager .page=${l} .pages=${i} label=${d("whoPick")} @page-change=${o=>{this.page=o.detail.page}}></sw-pager>`:m}
      <div class="note">${d("whoNote")}</div>
      ${this.summary()}
      ${this.error?n`<div class="err" role="alert" data-who-error>${this.error}</div>`:m}`}summary(){if(!S.receivers(this.view,this.picked).length)return n`<div class="sum" role="alert" data-who-sum="nobody">${d("whoNobody")}</div>`;const s=S.stopText(S.stopping(this.view,this.picked));return s?n`<div class="sum" role="status" data-who-sum="stop">${s}</div>`:m}render(){const s=this.view,e=s.people!==null,t=S.receivers(s),a=t.slice(0,3).map(o=>o.name).join(", ")+(t.length>3?` ${d("whoMore",{n:t.length-3})}`:""),i=e?t.length?d("whoWill",{names:a}):d("whoNobody"):t.length===0?d("whoOkNone"):t.length===1?d("whoOkOne"):d("whoOk",{n:t.length}),l=e||this.open?"some":"all";return n`<div class="frow"><div class="l"><b>${d("whoTitle")}</b><small data-who-line ?data-nobody=${e&&!t.length}>${i}</small>${this.error&&!this.open?n`<small class="err" role="alert" data-who-error>${this.error}</small>`:m}</div>
        <div class="r">${e?n`<button type="button" class="btn quiet sm" data-who-edit ?disabled=${this.disabled||this.busy} @click=${()=>this.edit()}>${h("list")}${d("whoPick")}</button>`:m}
          <sw-segmented size="sm" label=${d("whoTitle")} value=${l} ?disabled=${this.disabled||this.busy} .options=${[{value:"all",label:d("whoAll"),attrs:{"data-who-mode":"all"}},{value:"some",label:d("whoSome"),attrs:{"data-who-mode":"some"}}]}
            @change=${o=>this.onMode(o.detail.value)}></sw-segmented></div></div>
      <sw-dialog wide .open=${this.open} .locked=${this.busy} heading=${d("whoTitle")} @close=${()=>{this.open=!1,this.error=""}}><div class="box">${this.open?this.list():m}</div>
        <sw-button slot="footer" variant="ghost" data-who-cancel ?disabled=${this.busy} @click=${()=>{this.open=!1,this.error=""}}>${d("whoCancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-who-save ?disabled=${this.busy||!this.picked.size} @click=${()=>void this.save([...this.picked])}>${d("whoSave")}</sw-button></sw-dialog>`}};q.styles=[ps,hs,us,B`
      :host {
        display: block;
      }
      .frow {
        display: flex;
        align-items: center;
        gap: 14px;
        min-block-size: 52px;
        padding: var(--sw-s-1) 0;
        border-block-start: 1px solid var(--sw-border);
        flex-wrap: wrap;
      }
      .l {
        flex: 1 1 180px;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .l b {
        font-size: var(--sw-fs-md);
        font-weight: 600;
      }
      .l small,
      .note {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        overflow-wrap: anywhere;
      }
      .l small[data-nobody],
      .err {
        color: var(--sw-danger-text);
        font-weight: 600;
      }
      .r {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        color: var(--sw-text);
      }
      .top {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        flex-wrap: wrap;
      }
      .top sw-field {
        flex: 1 1 200px;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        column-gap: var(--sw-s-6);
      }
      li label {
        display: flex;
        align-items: center;
        gap: 10px;
        min-block-size: 56px;
        border-block-end: 1px solid var(--sw-border);
        cursor: pointer;
      }
      .who {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .who b,
      .who small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .who b {
        display: -webkit-box; /* a long name takes a second line on a narrow phone */
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
        font-size: var(--sw-fs-md);
        font-weight: 600;
      }
      .who small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      li .tag {
        flex: none;
      }
      .sum {
        border-radius: var(--sw-r-lg);
        padding: 10px 14px;
        position: sticky; /* seen before the save on a low screen too, where the list is longer than the window */
        inset-block-end: 0;
        background: linear-gradient(var(--sw-warning-soft), var(--sw-warning-soft)), var(--sw-surface-solid);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-base);
        font-weight: 600;
        line-height: 1.4;
      }
      @media (max-width: 767px) {
        ul {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `];H([X({attribute:!1})],q.prototype,"view",2);H([X({type:Boolean})],q.prototype,"disabled",2);H([c()],q.prototype,"open",2);H([c()],q.prototype,"picked",2);H([c()],q.prototype,"q",2);H([c()],q.prototype,"page",2);H([c()],q.prototype,"busy",2);H([c()],q.prototype,"error",2);q=H([W("notify-whatsapp-who")],q);var Xt=Object.defineProperty,Zt=Object.getOwnPropertyDescriptor,G=(s,e,t,a)=>{for(var i=a>1?void 0:a?Zt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Xt(e,t,i),i};const sa=[5,15,30,60];let I=class extends U{constructor(){super(...arguments),this.sectionId="wa",this.view=null,this.phase="loading",this.busy=!1,this.result=null,this.error="",this.onWho=s=>{this.view=s.detail.view,s.detail.saved&&this.dispatchEvent(new CustomEvent("notify-saved",{bubbles:!0,composed:!0,detail:{text:d("saved")}}))}}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.phase="loading";try{this.view=await M().view(),this.phase="ready"}catch{this.phase="error"}}errText(s){return s instanceof N?s.body.user_message||s.code:d("error")}async save(s){const e=this.view;if(!(!e||this.busy)){this.view={...e,...s},this.busy=!0,this.error="";try{this.view=await M().save({...s,revision:e.revision}),this.dispatchEvent(new CustomEvent("notify-saved",{bubbles:!0,composed:!0,detail:{text:d("saved")}}))}catch(t){this.error=this.errText(t),await this.load()}finally{this.busy=!1}}}async test(){this.busy=!0,this.result=null;try{const s=await M().test();this.result={ok:s.ok,text:s.ok?d("testOk"):`${d("testFail")} · ${s.code??s.outcome}`}}catch(s){this.result={ok:!1,text:this.errText(s)}}finally{this.busy=!1}}stateTag(s){const e=s.account;if(!e.mapped)return n`<span class="tag bad" data-wa-account-state="none">${d("accountNone")}</span>`;const t=e.state??"unknown";return n`<span class="tag ${t==="connected"?"ok":t==="unknown"?"":"bad"}" data-wa-account-state=${t}>${d(`st_${t}`)}</span>`}render(){const s=is()==="he"||is()==="ar"?"rtl":"ltr";if(this.phase==="loading")return n`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="loading" aria-busy="true" dir=${s}><span class="skl"></span><span class="skl"></span></section>`;if(this.phase==="error"||!this.view)return n`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="error" dir=${s}><div class="warn" role="alert">${h("warning")}${d("error")}</div><div><button type="button" class="btn sm" data-wa-retry @click=${()=>void this.load()}>${h("refresh")}${d("retry")}</button></div></section>`;const e=this.view,t=S.tone(e),a=!e.enabled,i=S.warning(e);return n`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="ready" data-wa-enabled=${String(e.enabled)} dir=${s}>
      <header><h2>${h("chat")}${d("title")}</h2><div class="sp"><sw-toggle .checked=${Os(e.enabled)} label=${d("enabled")} labelHidden data-wa-switch ?disabled=${this.busy} @change=${Es(e.enabled,()=>void this.save({enabled:!e.enabled}))}></sw-toggle></div></header>
      <p class="sub">${d("sub")}</p>
      <div class="frow"><div class="l"><b>${d("enabled")}</b><small>${d("enabledHint")}</small></div><div class="r"><span class="tag ${t==="ok"?"ok":t==="bad"?"bad":""}" data-wa-tone=${t}>${h(t==="ok"?"check":t==="bad"?"warning":"moon")}${d(t==="ok"?"on":t==="bad"?"attention":"off")}</span></div></div>
      ${i?n`<div class="warn" role="alert" data-wa-warning=${i}>${h("warning")}${d("warnOffAccount")}</div>`:m}
      ${e.warnings?.includes("messaging_key_unreadable")?n`<div class="warn" role="alert" data-wa-key-warning>${h("warning")}${d("keyUnreadable")}</div>`:m}
      ${e.normalized?.length?n`<div class="warn" role="status" data-wa-normalized=${e.normalized.join(",")}>${h("warning")}${d("normalized")}</div>`:m}
      <div class="frow"><div class="l"><b>${d("account")}</b>${e.account.mapped&&e.account.label?n`<small data-wa-account-label>${e.account.label}</small>`:m}</div><div class="r">${this.stateTag(e)}<a class="lnk" href=${e.accounts_href} data-wa-accounts-link>${d("accountPick")}</a></div></div>
      <notify-whatsapp-who .view=${e} ?disabled=${this.busy} @who-saved=${this.onWho}></notify-whatsapp-who>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${d("cap")}</b><small>${d("capHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-cap-step="-1" aria-label=${d("less")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:S.stepCap(e,-1)})}>${h("minus")}</button><span class="vv" data-wa-cap><span class="n">${e.per_user_hour}</span></span><button type="button" data-wa-cap-step="1" aria-label=${d("more")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:S.stepCap(e,1)})}>${h("plus")}</button></span></div></div>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${d("dedupe")}</b></div><div class="r"><sw-segmented size="sm" label=${d("dedupe")} value=${String(e.dedupe_min)} ?disabled=${this.busy} @change=${l=>void this.save({dedupe_min:Number(l.detail.value)})}
        .options=${sa.map(l=>({value:String(l),label:Se(l,d("minutes")),attrs:{"data-wa-dedupe":String(l)}}))}></sw-segmented></div></div>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${d("detail")}</b><small>${d("detailHint")}</small></div><div class="r"><sw-segmented size="sm" label=${d("detail")} value=${e.detail} ?disabled=${this.busy} @change=${l=>void this.save({detail:l.detail.value})}
        .options=${e.detail_levels.map(l=>({value:l,label:d(`detail_${l}`),attrs:{"data-wa-detail":l}}))}></sw-segmented></div></div>
      ${["budget_pct","budget_critical_pct"].map(l=>n`<div class="frow ${a?"dis":""}"><div class="l"><b>${d(l==="budget_pct"?"budget":"budgetCritical")}</b><small>${d(l==="budget_pct"?"budgetHint":"budgetCriticalHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-budget-step=${`${l}:-10`} aria-label=${d("less")} ?disabled=${this.busy} @click=${()=>void this.save(S.stepPct(e,l,-10))}>${h("minus")}</button><span class="vv" data-wa-budget=${l}><span class="n">${e[l]}</span><small>%</small></span><button type="button" data-wa-budget-step=${`${l}:10`} aria-label=${d("more")} ?disabled=${this.busy} @click=${()=>void this.save(S.stepPct(e,l,10))}>${h("plus")}</button></span></div></div>`)}
      <div class="frow"><div class="l"><b>${d("test")}</b><small data-wa-test-hint>${e.test.own_number?d("testHint",{masked:`⁦${e.test.masked??""}⁩`}):d("testNoNumber")}</small></div><div class="r">${this.result?n`<span class="tag ${this.result.ok?"ok":"bad"}" data-wa-test-result=${this.result.ok?"ok":"bad"}>${h(this.result.ok?"check":"warning")}${this.result.text}</span>`:m}<button type="button" class="btn quiet" data-wa-test ?disabled=${this.busy||!S.canTest(e)} @click=${()=>void this.test()}>${h(this.busy?"refresh":"send")}${this.busy?d("testing"):d("test")}</button></div></div>
      ${this.error?n`<div class="warn" role="alert" data-wa-error>${this.error}</div>`:m}
    </section>`}};I.styles=[ps,hs,us,B`
      :host {
        display: block;
      }
      .sec {
        padding: var(--sw-s-4, 16px) var(--sw-s-5, 20px);
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-inline-size: 0;
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      h2 {
        margin: 0;
        font-size: var(--sw-fs-xl);
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      h2 .ic {
        font-size: var(--sw-fs-2xl);
        color: var(--sw-text-2);
      }
      header .sp {
        margin-inline-start: auto;
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .sub {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .frow {
        display: flex;
        align-items: center;
        gap: 14px;
        min-block-size: 52px;
        padding: 4px 0;
        border-block-start: 1px solid var(--sw-border);
        flex-wrap: wrap;
      }
      .frow .l {
        flex: 1 1 180px;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .frow .l b {
        font-size: var(--sw-fs-md);
        font-weight: 600;
      }
      .frow .l small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .frow .r {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .frow.dis {
        opacity: 0.55;
      }
      .n {
        font-variant-numeric: tabular-nums;
      }
      .warn {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-base);
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      a.lnk {
        color: var(--sw-accent-text);
        font-weight: 600;
        text-decoration: none;
      }
      a.lnk:focus-visible {
        outline: var(--sw-focus-w, 2px) solid var(--sw-focus);
        outline-offset: 2px;
      }
      .skl {
        display: block;
        block-size: 44px;
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
      }
    `];G([X({attribute:"section-id"})],I.prototype,"sectionId",2);G([c()],I.prototype,"view",2);G([c()],I.prototype,"phase",2);G([c()],I.prototype,"busy",2);G([c()],I.prototype,"result",2);G([c()],I.prototype,"error",2);I=G([W("notify-whatsapp-section")],I);var ea=Object.defineProperty,ta=Object.getOwnPropertyDescriptor,ns=(s,e,t,a)=>{for(var i=a>1?void 0:a?ta(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&ea(e,t,i),i};let Y=class extends U{constructor(){super(...arguments),this.mine=null,this.failed=null,this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}reload(){this.load()}async load(){try{this.mine=await M().mine(),this.failed=null}catch(s){const e=s instanceof N&&[403,404].includes(s.status);e&&(this.mine=null),this.failed=e?null:s}}async set(s){this.busy=!0,this.error="";try{this.mine=await M().setOptIn(s,s?this.mine?.confirm??null:null),this.failed=null}catch(e){this.error=e instanceof N?e.body.user_message||e.code:d("error"),e instanceof N&&e.code==="number_changed"&&this.load()}finally{this.busy=!1}}render(){const s=S.mineState(this.mine),e=is()==="he"||is()==="ar"?"rtl":"ltr",t=this.failed?ht({error:this.failed,retry:()=>this.load()}):m;if(s==="hidden")return this.failed?n`<div class="box" dir=${e}><h3>${h("chat")}${d("mine_title")}</h3>${t}</div>`:m;const a=this.mine,i=s==="on"?n`<span class="tag ok" data-wa-mine-status="on">${h("check")}${d("mine_on")}</span>`:s==="changed"?n`<span class="tag bad" data-wa-mine-status="changed">${h("warning")}${d("mine_changed")}</span>`:s==="not_chosen"?n`<span class="tag" data-wa-mine-status="not_chosen">${d("mine_not_chosen")}</span>`:s==="declined"?n`<span class="tag" data-wa-mine-status="declined">${d("mine_declined")}</span>`:s==="none"?n`<span class="tag" data-wa-mine-status="none">${d("mine_none")}</span>`:n`<span class="tag" data-wa-mine-status="off">${d("mine_off")}</span>`;return n`<div class="box" data-wa-mine data-wa-mine-state=${s} dir=${e}>
      <h3>${h("chat")}${d("mine_title")}</h3>
      <p class="sub">${d("mine_sub")}</p>
      ${t}
      ${a.has_number?n`<div class="row"><b>${d("mine_number")}</b><span class="n" data-wa-mine-number>${a.masked}</span><small>${d(a.source==="profile"?"mine_src_profile":"mine_src_directory")}</small></div>`:m}
      <div class="row"><b>${d("mine_status")}</b>${i}</div>
      ${s==="off"||s==="changed"?n`<div class="acts"><button type="button" class="btn primary sm" data-wa-mine-confirm ?disabled=${this.busy} @click=${()=>void this.set(!0)}>${h("check")}${d("mine_confirm")}</button></div>`:m}
      ${S.canStop(a)?n`<div class="acts"><button type="button" class="btn quiet sm" data-wa-mine-stop ?disabled=${this.busy} @click=${()=>void this.set(!1)}>${d("mine_stop")}</button></div>`:m}
      ${this.error?n`<div class="warn" role="alert" data-wa-mine-error>${this.error}</div>`:m}
    </div>`}};Y.styles=[ps,hs,us,B`
      :host {
        display: block;
      }
      :host([hidden]) {
        display: none;
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding-block: 8px;
        border-block-start: 1px solid var(--sw-border);
      }
      h3 {
        margin: 0;
        font-size: var(--sw-fs-md);
        font-weight: 700;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sub {
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .row {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        min-block-size: 44px;
      }
      .row b {
        font-size: var(--sw-fs-base);
        font-weight: 600;
        min-inline-size: 90px;
      }
      .n {
        font-variant-numeric: tabular-nums;
        direction: ltr;
        unicode-bidi: isolate;
      }
      .warn {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-sm);
        font-weight: 600;
      }
      .acts {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
    `];ns([c()],Y.prototype,"mine",2);ns([c()],Y.prototype,"failed",2);ns([c()],Y.prototype,"busy",2);ns([c()],Y.prototype,"error",2);Y=ns([W("notify-whatsapp-mine")],Y);var aa=Object.defineProperty,ia=Object.getOwnPropertyDescriptor,P=(s,e,t,a)=>{for(var i=a>1?void 0:a?ia(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&aa(e,t,i),i};const na={managers:p("מנהלים"),users:p("אנשים")},ra=[{id:"shift",name:p("המשמרת")},{id:"backup",name:p("הגיבוי")},{id:"managers",name:p("מנהלי ההתראות")},{id:"users",name:p("משתמשים נבחרים")}];let C=class extends U{constructor(){super(...arguments),this.data=null,this.rows=[],this.view="teams",this.small=window.matchMedia("(max-width: 47.9375em)"),this.team="",this.shown="steps",this.choosing=null,this.error="",this.message="",this.none=!1,this.barred=!1,this.queue=Promise.resolve(),this.waiting=0,this.lastSteps=0,this.refused=0,this.timer=0,this.asked=!1,this.seen=()=>void this.refresh(),this.refresh=async()=>{if(!(document.visibilityState!=="visible"||!this.data||this.waiting||this.choosing))try{const s=await ws.steps();!this.waiting&&!this.choosing&&this.take(s)}catch{}}}connectedCallback(){super.connectedCallback(),this.off=ze(()=>this.start()),this.start(),this.timer=window.setInterval(()=>void this.refresh(),6e4),document.addEventListener("visibilitychange",this.seen)}disconnectedCallback(){this.off?.(),window.clearInterval(this.timer),document.removeEventListener("visibilitychange",this.seen),super.disconnectedCallback()}start(){if(!bs()?.enabled||this.asked){this.requestUpdate();return}this.asked=!0,this.load()}take(s){this.data=s,this.rows=s.steps.map(e=>({after:e.after,to:e.to,users:e.users})),this.error=""}async load(){try{this.take(await ws.steps())}catch(s){s instanceof N&&s.status===404?this.none=!0:s instanceof N&&s.status===403?this.barred=!0:this.error=Hs(s)}}save(s){this.message="",this.waiting+=1;const e=s.steps?++this.lastSteps:0,t=this.refused;this.queue=this.queue.then(async()=>{const a=this.data;try{if(!a||t!==this.refused||s.steps&&e!==this.lastSteps)return;const{steps:i,...l}=s,o=await ws.saveSteps({revision:a.revision,...l,...i?{steps:this.rows.map(v=>({after:v.after,to:v.to,users:v.users.map(k=>k.user_id)}))}:{}});this.waiting===1?this.take(o):this.data=o,this.message=p("נשמר")}catch(i){const l=mt(i)?p("מישהו שינה את זה בינתיים. ההגדרות נטענו מחדש, והשינוי שלך לא נשמר."):Hs(i);this.refused+=1,a&&this.take(a),await this.load(),this.message=l}finally{this.waiting-=1}})}set(s,e){this.rows=this.rows.map((t,a)=>a===s?{...t,...e}:t),this.save({steps:!0})}toWhom(s,e){const t=this.rows[s];if(!(!t||t.to===e)){if(e==="users"){this.choosing={step:s,users:[]};return}this.rows=this.rows.map((a,i)=>i===s?{...a,to:e,users:[]}:a.to===e?{...a,to:t.to,users:t.users}:a),this.save({steps:!0})}}stepRow(s,e,t){const[a,i]=t===1?s.ranges.second:s.ranges.third,l=Math.max(a,(this.rows[t-1]?.after??0)+1),o=Math.min(i,(this.rows[t+1]?.after??i+1)-1),v=p("שלב {n}",{n:t+1}),k=t>0&&!s.escalate;return n`<div class="row" data-step=${t}><div class="tx"><strong>${v}</strong>${e.to==="users"?n`<span class="note cut" title=${e.users.map(g=>g.name).join(", ")}>${e.users.map(g=>g.name).join(", ")}</span>`:n`<small>${e.to==="managers"?p('מי שנבחר בחלק "שאר ההתראות"'):t?p("מההתראה, אם איש לא לקח אחריות"):p("ברגע שההתראה מגיעה")}</small>`}</div>
      ${t?n`<need-stepper .value=${e.after} .min=${l} .max=${o} label=${p("דקות עד שלב {n}",{n:t+1})} ?disabled=${k} @value=${g=>this.set(t,{after:g.detail})}></need-stepper><span class="note">${p("דק׳")}</span>`:n`<span class="tag">${p("מיד")}</span>`}
      ${e.to==="users"?n`<sw-button iconOnly size="sm" icon="users" label=${p("בחירת המשתמשים")} ?disabled=${k} data-users @click=${()=>{this.choosing={step:t,users:e.users}}}></sw-button>`:m}
      <sw-field><select aria-label=${p("{s}, אל מי",{s:v})} data-to .value=${e.to} ?disabled=${k} @change=${g=>{const _=g.target,O=_.value;_.value=e.to,this.toWhom(t,O)}}>${ra.map(g=>n`<option value=${g.id} ?selected=${g.id===e.to}>${this.small.matches&&na[g.id]||g.name}</option>`)}</select></sw-field></div>`}names(s){const e=s.people.map(t=>t.name);return e.length>3?p("{n} ועוד {m}",{n:e.slice(0,2).join(", "),m:e.length-2}):e.join(", ")}goesOut(s){const e=s.now.find(o=>o.team.id===this.team)??s.now[0];if(!e)return n`<p class="note">${p("עוד אין צוותים.")}</p>`;const t={shift:p("אין במשמרת מי שאפשר להגיע אליו"),backup:p("אין גיבוי שאפשר להגיע אליו"),managers:p("אין מנהל התראות שאפשר להגיע אליו"),users:p("אי אפשר להגיע למשתמשים שנבחרו")},a={shift:p("במשמרת עכשיו"),backup:p("גיבוי"),managers:p("מנהלי ההתראות"),users:p("משתמשים נבחרים")},i=s.now.length>4?n`<sw-field><select aria-label=${p("צוות")} data-team @change=${o=>{this.team=o.target.value}}>${s.now.map(o=>n`<option value=${o.team.id} ?selected=${o===e}>${o.team.name}</option>`)}</select></sw-field>`:s.now.length>1?n`<sw-segmented size="sm" label=${p("צוות")} value=${e.team.id} data-team .options=${s.now.map(o=>({value:o.team.id,label:o.team.name}))} @change=${o=>{this.team=o.detail.value}}></sw-segmented>`:n`<span class="note">${e.team.name}</span>`,l=!e.covers||e.everyone?[n`<li data-line><time>${Ds(s.zone,s.at)}</time><i class="dot"></i><span class="tx"><strong>${p("כל מי שמקבל אותה היום")}</strong><small>${e.covers?p("אין במשמרת ובגיבוי מי שאפשר להגיע אליו"):p("הצוות הזה לא מקבל התראות כרגע")}</small></span></li>`]:e.steps.filter(o=>!o.off).map(o=>o.skipped?n`<li data-line data-skipped><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${t[o.to]}</strong><small>${p("עוברים מיד לשלב הבא")}</small></span></li>`:n`<li data-line><time>${Ds(s.zone,o.at)}</time><i class="dot"></i><span class="tx"><strong class="cut" dir="auto" title=${o.people.map(v=>v.name).join(", ")}>${this.names(o)}</strong><small>${a[o.to]}</small></span></li>`);return n`<div class="head"><strong class="lbl">${p("כך זה יוצא עכשיו")}</strong>${i}</div>
      <ol>${l}<li data-line data-stop><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${p("לקיחת אחריות")}</strong><small>${p("עוצרת את ההסלמה")}</small></span></li></ol>`}teamsCard(s){return n`<section class="card" data-shift-steps><header><sw-icon name="bell" size="22"></sw-icon><h2>${p("הסלמה")}</h2><span class="note" role="status">${this.message}</span>
        <sw-toggle controlled .checked=${s.escalate} label=${p("הסלמה")} labelHidden data-escalate @change=${e=>this.save({escalate:Ee(e)})}></sw-toggle></header>
      <sw-segmented class="parts" block label=${p("הסלמה")} value=${this.shown} data-part .options=${[{value:"steps",label:p("השלבים")},{value:"now",label:p("כך זה יוצא עכשיו")}]} @change=${e=>{this.shown=e.detail.value}}></sw-segmented>
      <div class="two" data-shown=${this.shown}><div class="steps">
        <div class="row"><div class="tx"><strong>${p("אילו התראות")}</strong></div><sw-segmented size="sm" label=${p("אילו התראות")} value=${s.severities} data-severities .options=${[{value:"critical",label:p("רק קריטיות")},{value:"alert",label:p("גם חשובות")}]}
          @change=${e=>this.save({severities:e.detail.value})}></sw-segmented></div>
        ${this.rows.map((e,t)=>this.stepRow(s,e,t))}
        <div class="row" data-locked><div class="tx"><strong>${p("אין למי לשלוח")}</strong><small>${p("אין אף אחד בשלב, או שאין לו ערוץ שעובד")}</small></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${p("ישר לשלב הבא")}</span></div>
        <div class="row" data-locked><div class="tx"><strong>${p("נעצרת כשלוקחים אחריות")}</strong></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${p("תמיד")}</span></div></div>
      <div class="now" data-now>${this.goesOut(s)}${bs()?.tabs.includes("board")?n`<a href="#/shift/board"><sw-icon name="calendar" size="18"></sw-icon>${p("לוח המשמרות")}</a>`:m}</div></div></section>`}users(){const s=this.choosing;if(!s)return m;const e=()=>{this.choosing=null};return n`<sw-dialog open heading=${p("משתמשים נבחרים")} subheading=${p("שלב {n}",{n:s.step+1})} @close=${e}><div class="form">
        <shift-user-pick pick="step-user" label=${p("הוספת משתמש")} none=${p("לבחור")} .without=${s.users.map(t=>t.user_id)} @pick=${t=>{const a=t.detail;a&&(this.choosing={...s,users:[...s.users,{user_id:a.user_id,name:a.name}]})}}></shift-user-pick>
        <div class="chosen">${s.users.map(t=>n`<sw-button size="sm" icon="close" label=${p("הסרה של {n}",{n:t.name})} @click=${()=>{this.choosing={...s,users:s.users.filter(a=>a!==t)}}}>${t.name}</sw-button>`)}</div>
        ${s.users.length?m:n`<p class="note">${p("צריך לבחור לפחות משתמש אחד.")}</p>`}</div>
      <sw-button slot="footer" @click=${e}>${p("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${!s.users.length} data-users-save @click=${()=>{e(),this.set(s.step,{to:"users",users:s.users})}}>${p("שמירה")}</sw-button></sw-dialog>`}render(){const s=bs(),e=this.data;if(this.none||!s?.enabled||e&&!e.now.length)return n`<slot></slot>`;if(this.barred)return n`<p class="which note" data-barred>${p("התראה של צוות עוברת בשלבים משלה, ולא לפי הכרטיס הזה. רואה ומשנה אותם מי שמנהל את ההתראות בכל האתר.")}</p><slot></slot>`;const t=n`<div class="which"><sw-segmented block label=${p("אילו התראות")} value=${this.view} data-which .options=${[{value:"teams",label:p("התראות של צוות")},{value:"rest",label:p("שאר ההתראות")}]}
      @change=${a=>{this.view=a.detail.value}}></sw-segmented></div>`;return n`${t}${this.view==="rest"?n`<slot></slot>`:e?this.teamsCard(e):this.error?n`<sw-state-panel state="error" heading=${p("ההגדרות לא נטענו")} hint=${this.error} actionLabel=${p("ניסיון נוסף")} @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:n`<div class="sk" role="status" aria-busy="true" aria-label=${p("הסלמה")}></div>`}${this.users()}`}};C.styles=[wt,B`
    :host { display: block; }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-4); }
    header { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: 3rem; }
    h2 { flex: 1; margin: 0; font-size: var(--sw-fs-xl); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .which { margin-block-end: var(--sw-s-3); max-inline-size: 30rem; }
    .two { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: var(--sw-s-5); align-items: start; }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3.25rem; padding-block: var(--sw-s-1); border-block-start: thin solid var(--sw-border); }
    .row:first-child { border-block-start: 0; }
    .row .tx strong { font-size: var(--sw-fs-base); }
    .row sw-field { inline-size: 12rem; flex: none; }
    .row select { padding-inline: var(--sw-s-2); } /* "Notification managers" and, on a phone, "The backup" are whole */
    .now { padding: var(--sw-s-3) var(--sw-s-4); border-radius: var(--sw-r-lg); border: thin solid var(--sw-border); background: var(--sw-surface-2); display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .now > .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--sw-s-2); }
    .now sw-field { inline-size: 12rem; }
    ol { list-style: none; margin: 0; padding: 0; display: grid; }
    ol li { display: grid; grid-template-columns: 3.25rem 0.75rem minmax(0, 1fr); gap: var(--sw-s-2); min-block-size: 2.75rem; }
    ol time, ol .t { font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .dot { inline-size: 0.625rem; block-size: 0.625rem; margin-block-start: var(--sw-s-1); border-radius: 50%; background: var(--sw-danger); }
    li:first-child .dot { background: var(--sw-text-2); }
    li[data-stop] .dot { background: var(--sw-success); }
    li[data-skipped] .dot { background: none; box-shadow: inset 0 0 0 0.125rem var(--sw-border-strong); }
    li[data-skipped] strong { color: var(--sw-text-2); }
    .now a { display: inline-flex; align-items: center; gap: var(--sw-s-2); min-block-size: 2.75rem; color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; justify-self: start; }
    .parts { display: none; }
    .chosen { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); }
    @media (max-width: 60em) { .two { grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-3); } }
    @media (max-width: 47.9375em) {
      .card { padding: var(--sw-s-2) var(--sw-s-3) var(--sw-s-3); }
      .parts { display: block; margin-block-end: var(--sw-s-2); }
      .two[data-shown='steps'] > .now, .two[data-shown='now'] > .steps { display: none; }
      .row { min-block-size: 0; gap: var(--sw-s-2); }
      .row[data-step] { flex-wrap: wrap; }
      .row .tx small { display: none; }
      .row sw-field { inline-size: 9rem; }
      ol li { min-block-size: 2.25rem; }
    }
  `];P([c()],C.prototype,"data",2);P([c()],C.prototype,"rows",2);P([c()],C.prototype,"view",2);P([c()],C.prototype,"team",2);P([c()],C.prototype,"shown",2);P([c()],C.prototype,"choosing",2);P([c()],C.prototype,"error",2);P([c()],C.prototype,"message",2);P([c()],C.prototype,"none",2);P([c()],C.prototype,"barred",2);C=P([W("shift-escalation")],C);const la=["push","all"],V={enabled:"quiet.windows.enabled",default_minutes:"quiet.windows.default_minutes",max_minutes:"quiet.windows.max_minutes",mute_alerts:"quiet.windows.mute_alerts",channels:"quiet.windows.channels"},A=[5,720],ds={enabled:!1,default_minutes:120,max_minutes:240,mute_alerts:!1,channels:"push"},Us=(s,e)=>{const t=typeof s=="string"&&/^\d+$/.test(s)?Number(s):NaN;return Number.isInteger(t)&&t>=A[0]&&t<=A[1]?t:e};function Ws(s){const e=s??{};return{enabled:e[V.enabled]==="on",default_minutes:Us(e[V.default_minutes],ds.default_minutes),max_minutes:Us(e[V.max_minutes],ds.max_minutes),mute_alerts:e[V.mute_alerts]==="on",channels:e[V.channels]==="all"?"all":"push"}}const ks=(s,e)=>{const t=e[s];return typeof t=="boolean"?t?"on":"off":String(t)};function Qs(s,e){const t={};for(const a of Object.keys(V))ks(a,s)!==ks(a,e)&&(t[V[a]]=ks(a,e));return t}function _s(s){const e=t=>Number.isInteger(t)&&t>=A[0]&&t<=A[1];return!e(s.default_minutes)||!e(s.max_minutes)?"range":s.default_minutes>s.max_minutes?"default_over_max":null}const oa=(s,e)=>s.enabled&&!e.enabled,da=()=>zs("quiet/settings"),ca=s=>ls("quiet/settings",{changes:s,confirmed:!0}),Ts={title:"חלון שקט לקומה או לאזור",sub:"כפתור אחד בכותרת הקומה או האזור משהה התראות מידע לזמן קצוב. התראות קריטיות ובטיחות לא מושהות לעולם.",enabled:"חלון שקט",enabledHint:"כבוי כברירת מחדל. כיבוי מסיים מיד כל חלון פתוח.",off:"כבוי",on:"פעיל",defaultMinutes:"משך ברירת מחדל (דקות)",maxMinutes:"משך מרבי (דקות)",minutesHint:"בין {lo} ל־{hi} דקות",muteAlerts:"להשהות גם התראות חשובות",muteAlertsHint:"כבוי: רק התראות מידע מושהות",channels:"ערוצים שהחלון משהה",channelsHint:'פוש בלבד: הדחיפה לטלפון ולדפדפן מושהית; דוא"ל, WhatsApp והכרזות נשלחים כרגיל. מרכז ההתראות שומר הכל בכל מקרה.',ch_push:"פוש בלבד",ch_all:"כל הערוצים",save:"שמור",saved:"ההגדרות נשמרו",readOnly:"שינוי ההגדרות דורש הרשאת מנהל מערכת.",demo:"נתוני הדגמה: ההגדרות נשמרות רק מול השרת.",errRange:"משך בין {lo} ל־{hi} דקות",errOverMax:"משך ברירת המחדל גדול מהמשך המרבי",confirmTitle:"לשמור את הגדרות חלון השקט?",confirmBody:"השינוי חל מיד על כל הקומות והאזורים.",confirmEnds:"כיבוי החלון מסיים עכשיו כל חלון שקט פתוח.",confirmGo:"שמור",cancel:"ביטול",loadError:"הגדרות חלון השקט לא נטענו"},ee=cs("en","i18n/quiet-windows","en"),pa={he:Ts,en:ee};function ha(){return Gs(["en"])}function $(s,e,t=ha()){const a=pa[t][s]??Ts[s]??s;return Ys(a,e)}Vs("i18n/quiet-windows",{he:Ts,en:ee});var ua=Object.defineProperty,ma=Object.getOwnPropertyDescriptor,Q=(s,e,t,a)=>{for(var i=a>1?void 0:a?ma(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&ua(e,t,i),i};let R=class extends U{constructor(){super(...arguments),this.saved=ds,this.draft=ds,this.loaded=!1,this.busy=!1,this.asking=!1,this.message="",this.error=""}connectedCallback(){if(super.connectedCallback(),!E()){this.loaded=!0;return}da().then(s=>this.adopt(Ws(s.settings))).catch(s=>{this.loaded=!0,this.error=`${$("loadError")}: ${as(s)}`})}adopt(s){this.saved=s,this.draft={...s},this.loaded=!0}get editable(){return E()&&Js("system.configure")&&this.loaded}set(s){this.draft={...this.draft,...s},this.message="",this.error=""}problemText(){const s=_s(this.draft);return s==="range"?$("errRange",{lo:A[0],hi:A[1]}):s==="default_over_max"?$("errOverMax"):""}async save(){this.asking=!1;const s=Qs(this.saved,this.draft);if(!(!Object.keys(s).length||_s(this.draft))){this.busy=!0,this.error="";try{const e=await ca(s);this.adopt(Ws(e.settings)),this.message=$("saved")}catch(e){this.error=as(e)}finally{this.busy=!1}}}seg(s,e,t,a,i){const l=this.draft[s];return n`<sw-segmented label=${a} data-qw-seg=${s} value=${String(l)} ?disabled=${i}
      @change=${o=>{const v=e.find(k=>String(k)===o.detail.value);v!==void 0&&this.set({[s]:v})}}
      .options=${e.map(o=>({value:String(o),label:t(o),attrs:{"data-v":String(o)}}))}></sw-segmented>`}minutes(s,e){return n`<sw-field class="ctl"><input type="number" inputmode="numeric" min=${A[0]} max=${A[1]} step="5" data-ltr data-qw-minutes=${s}
      aria-invalid=${String(!!_s(this.draft))} .value=${String(this.draft[s])} ?disabled=${e}
      @change=${t=>this.set({[s]:Number(t.target.value)})} /></sw-field>`}render(){const s=!this.editable||this.busy,e=this.draft,t=o=>$(o?"on":"off"),a=Object.keys(Qs(this.saved,e)).length>0,i=this.problemText(),l=$("minutesHint",{lo:A[0],hi:A[1]});return n`<div class="card" data-quiet-windows-card>
      <p class="sub">${$("sub")}</p>
      <div class="set-col">
        <div class="row" data-qw-row="enabled"><span class="lbl">${$("enabled")}<span class="muted">${$("enabledHint")}</span></span>${this.seg("enabled",[!1,!0],t,$("enabled"),s)}</div>
        <div class="row" data-qw-row="default"><span class="lbl">${$("defaultMinutes")}<span class="muted">${l}</span></span>${this.minutes("default_minutes",s)}</div>
        <div class="row" data-qw-row="max"><span class="lbl">${$("maxMinutes")}<span class="muted">${l}</span></span>${this.minutes("max_minutes",s)}</div>
        <div class="row" data-qw-row="mute-alerts"><span class="lbl">${$("muteAlerts")}<span class="muted">${$("muteAlertsHint")}</span></span>${this.seg("mute_alerts",[!1,!0],t,$("muteAlerts"),s)}</div>
        <div class="row" data-qw-row="channels"><span class="lbl">${$("channels")}<span class="muted">${$("channelsHint")}</span></span>${this.seg("channels",la,o=>$(o==="all"?"ch_all":"ch_push"),$("channels"),s)}</div>
      </div>
      ${i?n`<div class="err" role="alert" data-qw-problem>${i}</div>`:m}
      ${this.editable?n`<div class="foot sticky" data-qw-foot>
            <sw-button variant="primary" size="sm" icon="check" data-qw-save ?disabled=${!a||!!i||this.busy} @click=${()=>this.asking=!0}>${$("save")}</sw-button>
            ${this.message?n`<span class="ok" role="status" data-qw-message>${this.message}</span>`:m}
            ${this.error?n`<span class="err" role="alert" data-qw-error>${this.error}</span>`:m}
          </div>`:n`<div class="muted" data-qw-readonly>${this.error||$(E()?"readOnly":"demo")}</div>`}
      <sw-dialog ?open=${this.asking} heading=${$("confirmTitle")} @close=${()=>this.asking=!1} data-qw-confirm>
        <p>${$("confirmBody")}</p>
        ${oa(this.saved,e)?n`<p class="err" data-qw-confirm-ends>${$("confirmEnds")}</p>`:m}
        <sw-button slot="footer" @click=${()=>this.asking=!1}>${$("cancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-qw-confirm-go @click=${()=>void this.save()}>${$("confirmGo")}</sw-button>
      </sw-dialog>
    </div>`}};R.styles=[Nt,B`
    :host { display: block; }
    .card { display: grid; gap: 0; }
    .sub { margin: 0 0 10px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .ctl input { inline-size: 100%; }
    .foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-start: 12px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
  `];Q([c()],R.prototype,"saved",2);Q([c()],R.prototype,"draft",2);Q([c()],R.prototype,"loaded",2);Q([c()],R.prototype,"busy",2);Q([c()],R.prototype,"asking",2);Q([c()],R.prototype,"message",2);Q([c()],R.prototype,"error",2);R=Q([W("system-quiet-windows")],R);var wa=Object.defineProperty,ba=Object.getOwnPropertyDescriptor,y=(s,e,t,a)=>{for(var i=a>1?void 0:a?ba(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&wa(e,t,i),i};const L=[{id:"sources",label:r("מקורות והרשאות – מה נשלח"),icon:"list"},{id:"quiet",label:r("שעות שקט ומה עובר"),icon:"moon"},{id:"esc",label:r("הסלמה"),icon:"escal"},{id:"lock",label:r("פרטיות מסך נעול"),icon:"lock"},{id:"keep",label:r("שמירה"),icon:"calendar"},{id:"mail",label:r("דואר יוצא"),icon:"mail"},{id:"wa",label:r("וואטסאפ"),icon:"chat"},{id:"chan",label:r("ערוצים"),icon:"phone"},{id:"log",label:r("יומן מסירה וכשלים"),icon:"inbox"}],va=[{id:"u-yoni",name:"יוני"},{id:"u-dana",name:"דנה"},{id:"u-uri",name:"אורי"},{id:"u-roni",name:"רוני"}],Ss=["scope","managers","initiator","users"],fa={sent:"ok",failed:"bad",gone:"bad",skipped:void 0,queued:void 0,retry:void 0},ga=()=>r("{n} יום",{n:14});let f=class extends U{constructor(){super(...arguments),this.bubbleSkin=new Oe(this),this.section="",this.phase="loading",this.error="",this.settings=null,this.policies=[],this.stats=null,this.log=[],this.titles={},this.users=null,this.devices=0,this.wa=null,this.onlyFailed=!1,this.sec="sources",this.phone=window.matchMedia("(max-width: 1099px)").matches,this.toast=null,this.invalid=null,this.mailForm=null,this.mail={linkBase:"",host:"",port:"587",security:"starttls",user:"",password:"",pwEdit:!0,from:"",recipients:"",waiting:"",byPerson:!0},this.mailBusy=null,this.mailResult=null,this.mailError="",this.mailStale=!1,this.picker=null,this.noTarget=!1,this.now=Date.now(),this.clockOffset=0,this.offClock=null,this.tz=void 0,this.rev=1,this.chain=Promise.resolve(),this.toastTimer=0,this.phoneMq=window.matchMedia("(max-width: 1099px)"),this.onMq=()=>this.phone=this.phoneMq.matches,this.nameOf=s=>{if(s==="managers")return r("מנהלי התראות");const e=s.map(t=>this.users?.find(a=>a.id===t)?.name??t);return e.length?e.join(", "):r("משתמשים נבחרים")}}connectedCallback(){super.connectedCallback(),Ce(this),this.phoneMq.addEventListener("change",this.onMq),this.load(),this.offClock=Te(()=>this.now=Date.now()+this.clockOffset)}disconnectedCallback(){this.offClock?.(),this.offClock=null,this.phoneMq.removeEventListener("change",this.onMq),window.clearTimeout(this.toastTimer),super.disconnectedCallback()}willUpdate(s){const e=s.has("section")?js(this.section):null;e&&(this.sec=e)}async load(){this.phase="loading",this.error="";try{if(await qe.prepare(),E()&&!Js("notify.manage")){this.phase="user";return}const s=K();let e;try{e=await s.settings()}catch(O){if(qs(O)==="forbidden"){this.phase="user";return}throw O}const[t,a,i,l,o,v,k,g]=await Promise.all([s.policies(),s.stats().catch(()=>null),s.adminDeliveries({limit:200}).catch(()=>[]),s.list({limit:100}).catch(()=>null),this.loadUsers(),this.countDevices(),this.clockAndZone(),M().view().catch(()=>null)]);this.wa=g;const _=this.settings;this.settings=e,this.rev=e.revision,this.policies=t,this.stats=a,this.log=i,this.titles=Object.fromEntries((l?.notifications??[]).map(O=>[O.id,O.title])),this.users=o,this.devices=v,this.now=k.now,this.clockOffset=k.now-Date.now(),this.tz=k.tz,this.mailForm&&_?this.followMail(e):(this.mail=bt(this.mail,_,e),this.standOn(e.email)),this.mailResult=null,this.phase="ready"}catch(s){this.error=es(s),this.phase="error"}}async clockAndZone(){if(E()){const e=await Pe().catch(()=>({}));return{now:Date.now(),tz:typeof e["time.zone"]=="string"?e["time.zone"]:void 0}}const s=await ms(()=>import("./notifications-mock-BNeeOqMj.js"),__vite__mapDeps([0]),import.meta.url);return{now:s.notifyMock().clock,tz:s.MOCK_TZ}}async loadUsers(){if(!E())return va;try{const{listUsers:s}=await ms(async()=>{const{listUsers:e}=await import("./access-CUutyosd.js");return{listUsers:e}},__vite__mapDeps([0]),import.meta.url);return(await s()).users.filter(e=>e.active).map(e=>({id:e.id,name:e.name||e.username}))}catch{return null}}async countDevices(){if(!E())return(await ms(async()=>{const{notifyMock:s}=await import("./notifications-mock-BNeeOqMj.js");return{notifyMock:s}},__vite__mapDeps([0]),import.meta.url)).notifyMock().registered;try{return(await Ks()).subscriptions.length}catch{return 0}}say(s,e=!1){this.toast={text:s,bad:e},window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>this.toast=null,3e3)}enqueue(s){this.chain=this.chain.then(s).catch(()=>{})}async conflict(s){this.say(es(s),!0),await this.load()}patchSettings(s){if(!this.settings)return;this.settings={...this.settings,...s};const e=Ae(Ps(this.settings));this.invalid=e,!e&&this.enqueue(async()=>{if(this.settings)try{const t=await K().saveSettings(Ps(this.settings),this.rev);this.rev=t.revision,this.say(r("נשמר"))}catch(t){await this.conflict(t)}})}patchPolicy(s,e){const t=this.policies.find(i=>i.source===s);if(!t)return;let a;try{a=e(t)}catch(i){this.say(es(i),!0);return}this.policies=this.policies.map(i=>i.source===s?a:i),this.enqueue(async()=>{const i=this.policies.find(l=>l.source===s);if(i)try{const l=await K().savePolicy(s,Re(i),i.revision);this.policies=this.policies.map(o=>o.source===s?{...o,revision:l.revision}:o),this.say(r("נשמר"))}catch(l){await this.conflict(l)}})}setSec(s){const e=js(s);e&&(this.sec=e)}standOn(s){this.mailForm=new Rt(vt,ts($s({email:s}))),this.mailRev=s.revision}followMail(s){const e=this.mailForm;if(!e)return;ys(e,this.mail);const t=$s(s);e.moved(ts(t)),this.mailRev=s.email.revision,this.mail={...xs(e,this.mail),...this.mail.password?{}:{pwEdit:t.pwEdit}}}setMail(s){this.mailStale=!1,this.mail=s,this.mailForm&&ys(this.mailForm,s)}mailMeanwhile(s){const e={host:r("שרת"),port:r("פורט"),security:r("אבטחה"),user:r("משתמש"),from:r("מאת"),recipients:r("נמענים"),waiting:r("כתובות שמחכות לאישור"),link_base:r("כתובת Arx לקישור"),by_person:r("לפי ההרשאות של המשתמש")};return At(s,{label:a=>e[a],value:(a,i)=>a==="by_person"?i.by_person?r("כן"):r("לא"):a==="security"?i.security==="none"?r("ללא"):i.security.toUpperCase():a==="recipients"||a==="waiting"?i[a].join(", "):String(i[a]),disabled:this.mailBusy!==null,refused:this.mailStale,chosen:()=>{this.mail=xs(s,this.mail),s.both.length||(this.mailError="")}})}mailBody(){const s=this.mail,e={...ts(s),...this.mailRev?{revision:this.mailRev}:{}};return s.pwEdit&&s.password&&(e.password=s.password),ft(e)?null:e}async saveMail(){const s=this.mailForm;if(s?.both.length)return;const e=this.mail,t=this.mailBody();if(!t){this.mailError=vs.email_invalid;return}this.mailError="",this.mailStale=!1,this.mailBusy="save";try{const a=await K().saveEmail(t);this.settings&&(this.settings={...this.settings,email:a}),this.mailResult=null,s&&(ys(s,this.mail),s.saved(ts(e),ts($s({email:a}))),this.mail=xs(s,this.mail)),this.mailRev=a.revision,this.mail={...this.mail,password:"",pwEdit:!a.password_set},this.say(r("הגדרות הדואר נשמרו"))}catch(a){if(this.mailError=es(a),qs(a)==="changed_meanwhile"){const i=await K().settings().catch(()=>null);i&&this.settings&&(this.settings={...this.settings,email:i.email},this.followMail(i),this.mailStale=!0)}}finally{this.mailBusy=null}}async testMail(){this.mailBusy="test",this.mailError="";try{this.mailResult=await K().testEmail();const s=await K().settings().catch(()=>null);s&&this.settings&&(this.settings={...this.settings,email:s.email})}catch(s){this.mailResult=null,this.mailError=es(s)}finally{this.mailBusy=null}}openPicker(s){const e=s==="esc"?Array.isArray(this.settings?.escalation.to)?this.settings?.escalation.to:[]:this.policies.find(t=>t.source===s)?.recipients.user_ids??[];this.picker={target:s,selected:[...e]}}savePicker(){const s=this.picker;if(!(!s||!s.selected.length)){if(s.target==="esc")this.patchSettings({escalation:{...this.settings.escalation,to:s.selected}});else{const e=s.selected;this.patchPolicy(s.target,t=>({...t,recipients:s.target===fs&&As(t.recipients,"people",!0,e)||{rule:"users",user_ids:e}})),this.noTarget=!1}this.picker=null}}sevSeg(s,e){return n`<span class="sevseg" role="radiogroup" aria-label=${r("חומרה")}>${Rs.slice().reverse().map(t=>n`<button type="button" role="radio" aria-checked=${String(e===t)} data-pol-sev=${`${s}:${t}`} style=${`--sev:var(--nt-sev-${t})`} title=${rs[t]} @click=${()=>this.patchPolicy(s,a=>gt(a,t))}><i aria-hidden="true"></i>${rs[t]}</button>`)}</span>`}linkTargets(s){const e=s.recipients,t=i=>i==="people"?!!e.user_ids?.length:!!e.targets?.includes(i),a=i=>{const l=!t(i);if(i==="people"&&l)return this.openPicker(s.source);const o=As(e,i,l);this.noTarget=!o,o&&this.patchPolicy(s.source,v=>({...v,recipients:o}))};return n`<div class="targets" role="group" aria-label=${r("מי מקבל")} data-link-targets>${Le.map(({id:i,label:l})=>n`<button type="button" role="checkbox" aria-checked=${String(t(i))} data-link-target=${i} @click=${()=>a(i)}><span class="chk" aria-hidden="true" data-on=${String(t(i))}>${h("check")}</span><span>${l}${i==="people"&&t(i)?` (${e.user_ids?.length})`:""}</span></button>`)}
      ${t("people")?n`<button type="button" class="edit" data-link-people @click=${()=>this.openPicker(s.source)}>${r("משתמשים נבחרים")}</button>`:m}
      ${this.noTarget?n`<span class="none" role="alert" data-link-none>${r("צריך לבחור לפחות יעד אחד.")}</span>`:m}</div>`}linkNote(s){const e=["webpush","email","app","whatsapp","announce"].map(t=>J(s,t,this.settings,this.wa)).some(t=>t.on&&t.note!=="unconfigured");return s.enabled&&e&&s.source===fs&&s.severity==="critical"?n`<small class="note" data-link-note>${r("מצלצלת גם בלילה, אחרי {n} דקות בלי קשר.",{n:Math.round(s.after_s/60)})}</small>`:m}whoSel(s){if(s.source===fs)return this.linkTargets(s);const e=Ne.includes(s.source),t=this.settings?Me(s,this.settings):s.recipients.rule,a=e?t:s.recipients.rule;return n`<sw-field><select class="inp sm" data-pol-who=${s.source} aria-label=${r("מי מקבל")} ?disabled=${e} @change=${i=>{const l=i.target.value;l==="users"?(this.openPicker(s.source),i.target.value=a):this.patchPolicy(s.source,o=>$t(o,l))}}>${(Ss.includes(a)?Ss:[...Ss,a]).map(i=>n`<option value=${i} .selected=${a===i}>${i==="users"&&s.recipients.rule==="users"?`${Ls.users} (${s.recipients.user_ids?.length??0})`:Ls[i]}</option>`)}</select></sw-field>`}chans(s){const e=this.settings,t=J(s,"webpush",e),a=J(s,"email",e),i=J(s,"app",e),l=J(s,"whatsapp",e,this.wa),o=J(s,"announce",e),v={email:r('הדוא"ל לא מוגדר'),whatsapp:r("וואטסאפ כבוי")},k=(g,_,O)=>n`<button type="button" class=${Ms({chip:!0,unconf:_.note==="unconfigured"})} aria-pressed=${String(_.on)} data-pol-ch=${`${s.source}:${g}`} title=${_.note==="unconfigured"?v[g]??"":""} @click=${()=>this.patchPolicy(s.source,w=>qt(w,g,!_.on))}>${h(O)}${j[g]}</button>`;return n`<span class="chs"><span class="chip lock" title=${r("תמיד")}>${h("inbox")}${j.inbox}</span>${k("webpush",t,"phone")}${k("email",a,"mail")}${k("app",i,"phone")}${k("whatsapp",l,"chat")}${k("announce",o,"horn")}<span class="chip soon" role="img" title=${r("Companion – בקרוב")} aria-label=${r("Companion – בקרוב")}>${h("phone")}</span></span>`}tog(s,e,t,a,i=!1){return n`<sw-toggle .checked=${Os(s)} label=${t} labelHidden ?disabled=${i} data-tog=${e} @change=${Es(s,a)}></sw-toggle>`}polToggle(s){return n`<sw-toggle .checked=${Os(s.enabled)} label=${r("פעיל")} labelHidden data-pol-on=${s.source} @change=${Es(s.enabled,()=>this.patchPolicy(s.source,e=>({...e,enabled:!e.enabled})))}></sw-toggle>`}renderSources(){const s=Ie("nvr")?this.policies:this.policies.filter(w=>!He(w.source)),e=yt(s,[...Is,...at,...it,...nt,...rt,...lt,...ot,...dt]),t=new Set(e.flatMap(w=>w.rows.map(b=>b.policy.source))),a=s.filter(w=>!t.has(w.source)),i=(w,b)=>a.filter(x=>!!x.locked===b&&(e.find(te=>te.category===x.category)??e[e.length-1])===w),l=w=>i(w,!1),o=n`<span class="locked">${h("lock")}${r("תמיד פעילה. אי אפשר לכבות אותה או לשנות מי מקבל.")}</span>`,v=w=>n`<shift-ring-mark key=${w.source} name=${w.label??w.source}></shift-ring-mark>`,k=s.length,g=w=>w==="rule.alert"||Is.find(b=>b.key===w)?.rulesOnly===!0,_=this.settings;let O;return this.phone?O=n`<div class="scards">${e.map(w=>n`${w.rows.map(({info:b,policy:x})=>n`<section class="glass scard ${x.enabled?"":"off"}" data-pol-row=${x.source}>
        <div class="top"><span class="nm"><span class="ring">${h(b.icon)}</span></span><b>${b.label}</b>${this.polToggle(x)}</div>${this.linkNote(x)}
        <div class="ln"><small>${r("חומרה")}</small>${g(x.source)?n`<span class="tag">${r("לפי החוק")}</span>`:this.sevSeg(x.source,x.severity)}</div>
        <div class="ln"><small>${r("מי מקבל")}</small>${this.whoSel(x)}</div>
        <shift-ring-mark key=${x.source} name=${b.label}></shift-ring-mark>
        <div class="ln"><small>${r("ערוצים")}</small>${this.chans(x)}</div></section>`)}${l(w).map(b=>n`<section class="glass scard mark" data-mark-row=${b.source}>
        <div class="top"><span class="nm"><span class="ring">${h(w.icon)}</span></span><b>${b.label??b.source}</b></div>${v(b)}</section>`)}${i(w,!0).map(b=>n`<section class="glass scard fixed" data-lock-row=${b.source}>
        <div class="top"><span class="nm"><span class="ring">${h(w.icon)}</span></span><b>${b.label??b.source}</b></div>${o}</section>`)}`)}</div>`:O=n`<div class="mxw"><table class="mx"><colgroup><col style="width:18%"><col style="width:6%"><col style="width:22%"><col style="width:16%"><col></colgroup>
        <thead><tr><th>${r("מקור")}</th><th class="c">${r("פעיל")}</th><th>${r("חומרה")}</th><th>${r("מי מקבל")}</th><th>${r("ערוצים")}</th></tr></thead>
        <tbody>${e.map(w=>n`<tr class="cat"><td colspan="5">${h(w.icon)}${w.label}</td></tr>${w.rows.map(({info:b,policy:x})=>n`<tr class=${x.enabled?"":"off"} data-pol-row=${x.source}>
          <td class="keep"><span class="nm"><span class="ring">${h(b.icon)}</span><b>${b.label}</b></span>${this.linkNote(x)}</td>
          <td class="c keep">${this.polToggle(x)}</td>
          <td>${g(x.source)?n`<span class="tag">${r("לפי החוק")}</span>`:this.sevSeg(x.source,x.severity)}</td>
          <td>${this.whoSel(x)}<shift-ring-mark key=${x.source} name=${b.label}></shift-ring-mark></td><td>${this.chans(x)}</td></tr>`)}${l(w).map(b=>n`<tr class="mark" data-mark-row=${b.source}>
          <td colspan="2"><span class="nm"><span class="ring">${h(w.icon)}</span><b>${b.label??b.source}</b></span></td><td colspan="3">${v(b)}</td></tr>`)}${i(w,!0).map(b=>n`<tr class="fixed" data-lock-row=${b.source}>
          <td colspan="2"><span class="nm"><span class="ring">${h(w.icon)}</span><b>${b.label??b.source}</b></span></td><td colspan="3">${o}</td></tr>`)}`)}</tbody></table></div>`,n`<section class="glass sec" data-set-section="sources" id="sec-sources"><header><h2>${h("list")}${L[0].label}</h2><div class="sp"><span class="tag soon">${h("phone")}${r("Companion – בקרוב")}</span><span class="tag" data-pol-count>${r("{n} מתוך {total} פעילים",{n:xt(this.policies),total:k})}</span></div></header>
      <div class="frow"><div class="l"><b>${r("כשל בתזמון או באוטומציה מגיע אל")}</b></div><div class="r"><sw-segmented size="sm" label=${r("כשל בתזמון או באוטומציה")} value=${_.failures_audience} @change=${w=>this.patchSettings({failures_audience:w.detail.value})}
        .options=${De.map(w=>({value:w,label:w==="admins"?r("מנהלים"):r("כל מי שרואה"),attrs:{"data-failures-audience":w}}))}></sw-segmented></div></div>
      ${O}</section>`}renderQuiet(){const s=this.settings,e=s.quiet,t=!e.enabled;return n`<section class="glass sec" data-set-section="quiet" id="sec-quiet"><header><h2>${h("moon")}${L[1].label}</h2><div class="sp">${this.tog(e.enabled,"quiet-on",r("שעות שקט"),()=>this.patchSettings({quiet:{...e,enabled:!e.enabled}}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("שעות")}</b></div><div class="r"><input class="inp sm ltr" type="time" lang=${os()} data-quiet-from aria-label=${r("מהשעה")} style="inline-size:112px" .value=${e.from} ?disabled=${t} @change=${a=>this.setTime("from",a.target.value)} /><span>${r("עד")}</span><input class="inp sm ltr" type="time" lang=${os()} data-quiet-to aria-label=${r("עד השעה")} style="inline-size:112px" .value=${e.to} ?disabled=${t} @change=${a=>this.setTime("to",a.target.value)} /></div></div>
      ${this.invalid==="quiet_invalid"?n`<div class="errline" data-set-error>${vs.quiet_invalid}</div>`:m}
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("ימים")}</b></div><div class="r"><div class="days" role="group" aria-label=${r("ימים")}>${je.map(a=>n`<button type="button" aria-pressed=${String(e.days.includes(a))} data-quiet-day=${a} ?disabled=${t} @click=${()=>this.patchSettings({quiet:{...e,days:kt(e.days,a)}})}>${Fe[a]}</button>`)}</div></div></div>
      <div class="frow ${t?"dis":""}" style="align-items:flex-start"><div class="l"><b>${r("מה עובר בשעות שקט")}</b></div></div>
      <table class="qmx ${t?"dis":""}"><thead><tr><th>${r("חומרה")}</th><th>${j.webpush}</th><th>${j.email}</th><th>${j.whatsapp}</th><th>Companion</th></tr></thead><tbody>${Rs.slice().reverse().map(a=>n`<tr><td><span class="sv" style=${`--sev:var(--nt-sev-${a})`}><i></i>${rs[a]}</span></td>
        ${["webpush","email","whatsapp"].map(i=>n`<td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[a][i]??!1)} aria-label=${`${rs[a]} · ${j[i]}`} data-pass=${`${a}:${i}`} ?disabled=${t} @click=${()=>this.patchSettings({pass_through:_t(s.pass_through,a,i)})}>${h("check")}</button></td>`)}
        <td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[a].ha_mobile)} aria-label=${r("Companion – בקרוב")} disabled>${h("check")}</button></td></tr>`)}</tbody></table></section>
      <section class="glass sec" data-set-section="quiet-windows" id="sec-quiet-windows"><header><h2>${h("moon")}${$("title")}</h2></header><system-quiet-windows></system-quiet-windows></section>`}setTime(s,e){!this.settings||!Number.isFinite(Be(e))||this.patchSettings({quiet:{...this.settings.quiet,[s]:e}})}renderEsc(){const e=this.settings.escalation,t=!e.enabled,a=e.to!=="managers",i=o=>this.patchSettings({escalation:{...e,...o}}),l=St(e,842,this.nameOf);return n`<shift-escalation><section class="glass sec" data-set-section="esc" id="sec-esc"><header><h2>${h("escal")}${L[2].label}</h2><div class="sp">${this.tog(e.enabled,"esc-on",r("הסלמה"),()=>i({enabled:!e.enabled}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("אחרי")}</b><small>${r("קריטי בלי אישור")}</small></div><div class="r"><span class="stp"><button type="button" data-esc-step="-1" aria-label=${r("פחות")} @click=${()=>this.patchSettings({escalation:Fs(e,-1)})}>${h("minus")}</button><span class="vv" data-esc-min><span class="n">${e.after_min}</span><small>${r("דק׳")}</small></span><button type="button" data-esc-step="1" aria-label=${r("יותר")} @click=${()=>this.patchSettings({escalation:Fs(e,1)})}>${h("plus")}</button></span></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("שלבים")}</b></div><div class="r"><sw-segmented size="sm" label=${r("שלבים")} value=${String(e.steps)} @change=${o=>i({steps:Number(o.detail.value)})}
        .options=${[1,2,3].map(o=>({value:String(o),label:String(o),attrs:{"data-esc-steps":String(o)}}))}></sw-segmented></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("אל")}</b></div><div class="r"><sw-segmented size="sm" label=${r("אל")} value=${a?"users":"managers"} @change=${o=>o.detail.value==="users"?this.openPicker("esc"):i({to:"managers"})}
        .options=${[{value:"managers",label:r("מנהלי התראות"),attrs:{"data-esc-to":"managers"}},{value:"users",label:r("משתמשים נבחרים"),attrs:{"data-esc-to":"users"}}]}></sw-segmented>${a?n`<span class="tag" data-esc-names>${this.nameOf(e.to)}</span>`:m}</div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${r("נעצרת באישור")}</b></div><div class="r"><span class="tag ok">${h("lock")}${r("תמיד")}</span></div></div>
      ${this.invalid==="escalation_invalid"?n`<div class="errline" data-set-error>${vs.escalation_invalid}</div>`:m}
      <div class="escprev ${t?"dis":""}" data-esc-preview><div class="tl">${l.map(o=>n`<div class="ev ${o.kind}"><span class="t">${o.clock}</span><span class="d"><i></i></span><span class="b"><b>${o.title}</b><small>${o.sub}</small></span></div>`)}</div></div></section></shift-escalation>`}lockPhone(s,e){const t=zt(s,this.tz);return n`<div class=${Ms({lphone:!0,sel:e})} data-lock-phone=${s} data-lock-selected=${String(e)}><span class="notch"></span><span class="llabel">${h("lock")}${Ns[s]}</span>
      <div class="ltime n">14:10</div><div class="ldate">${r("יום רביעי, 1 באוקטובר")}</div>
      <div class="lcards">${(s==="generic"?t.slice(0,1):t).map(a=>n`<div class="pushcard" data-push-card><div class="ph"><span class="app">S</span>Arx<span class="ago">${a.ago}</span></div><b>${a.title}</b><p>${a.body}</p>
        <div class="acts">${a.actions.map(i=>n`<span class=${i.id==="open_door"?"door":""}>${h(i.id==="open"?"open":i.id==="ack"?"checkAll":i.id==="snooze"?"snooze":"doorOpen")}${i.label}</span>`)}</div></div>`)}</div></div>`}renderLock(){const s=this.settings;return n`<section class="glass sec" data-set-section="lock" id="sec-lock"><header><h2>${h("lock")}${L[3].label}</h2></header>
      <div class="frow"><div class="l"><b>${r("רמת פירוט")}</b></div><div class="r"><sw-segmented label=${r("רמת פירוט")} value=${s.lockscreen} @change=${e=>this.patchSettings({lockscreen:e.detail.value})}
        .options=${Ue.map(e=>({value:e,label:Ns[e],attrs:{"data-lock-level":e}}))}></sw-segmented></div></div>
      <div class="lockrow" data-lock-preview>${["generic","type_place","full"].map(e=>this.lockPhone(e,s.lockscreen===e))}</div>
      <div class="frow dis"><div class="l"><b>${r("תמונה מהמצלמה בהתראה")}</b><small>${r("התמונה נפתחת רק בתוך Arx")}</small></div><div class="r"><span class="tag soon">${r("בקרוב")}</span>${this.tog(!1,"image-in-push",r("תמונה בהתראה"),()=>{},!0)}</div></div>
      <div class="frow dis"><div class="l"><b>${r('צליל קריטי שעוקף "נא לא להפריע"')}</b><small>${r("בטיחות בלבד · טלפוני Companion")}</small></div><div class="r"><span class="tag soon">${r("בקרוב")}</span>${this.tog(s.companion.critical_sound_safety,"critical-sound",r("צליל קריטי"),()=>{},!0)}</div></div></section>`}renderKeep(){const s=this.settings;return n`<section class="glass sec" data-set-section="keep" id="sec-keep"><header><h2>${h("calendar")}${L[4].label}</h2></header>
      <div class="frow"><div class="l"><b>${r("התראות")}</b></div><div class="r"><sw-segmented size="sm" label=${r("שמירת התראות")} value=${String(s.retention_days)} @change=${e=>this.patchSettings({retention_days:Number(e.detail.value)})}
        .options=${We.map(e=>({value:String(e),label:String(e),attrs:{"data-keep":String(e)}}))}></sw-segmented><span>${r("ימים")}</span></div></div>
      <div class="frow"><div class="l"><b>${r("יומן מסירה")}</b></div><div class="r"><span class="tag">${Qe(s.deliveries_retention_days,r("ימים"),e=>n`<span class="n">${e}</span>`)}</span></div></div></section>`}renderMail(){const s=this.settings,e=this.mail,t=s.email,a=l=>this.setMail({...this.mail,...l}),i=this.mailResult?this.mailResult.ok?n`<span class="tag ok" data-mail-result="ok">${h("check")}${Bs(this.mailResult)}</span>`:n`<span class="tag bad" data-mail-result="bad">${h("warning")}${Bs(this.mailResult)}</span>`:t.last_test?n`<span class="tag ${t.last_test.ok?"ok":"bad"}" data-mail-last>${h(t.last_test.ok?"check":"warning")}${t.last_test.ok?`${r("נבדק {time}",{time:Ke(t.last_test.at,this.tz)})} · ${r("תקין")}`:`${r("הבדיקה נכשלה")} · ${t.last_test.detail}`}</span>`:n`<span class="tag" data-mail-last>${t.configured?r("לא נבדק"):r("לא מוגדר")}</span>`;return n`<section class="glass sec" data-set-section="mail" id="sec-mail"><header><h2>${h("mail")}${L[5].label}</h2><div class="sp">${i}</div></header>
      ${this.mailForm?this.mailMeanwhile(this.mailForm):m}
      <div class="fgrid">
        <label>${r("שרת")}<input class="inp ltr" data-mail-host .value=${e.host} @input=${l=>a({host:l.target.value})} /></label>
        <label>${r("פורט")}<input class="inp ltr" inputmode="numeric" data-mail-port .value=${e.port} @input=${l=>a({port:l.target.value})} /></label>
        <label>${r("אבטחה")}<sw-field><select class="inp" data-mail-security @change=${l=>a({security:l.target.value})}>${["starttls","tls","none"].map(l=>n`<option value=${l} .selected=${e.security===l}>${l==="none"?r("ללא"):l==="tls"?"TLS":"STARTTLS"}</option>`)}</select></sw-field></label>
        <label>${r("משתמש")}<input class="inp ltr" data-mail-user .value=${e.user} @input=${l=>a({user:l.target.value})} /></label>
        <label>${r("סיסמה")}<span style="display:flex;gap:8px"><input class="inp ltr" type="password" autocomplete="new-password" data-mail-password style="flex:1" .value=${e.pwEdit?e.password:"••••••••••"} ?readonly=${!e.pwEdit} @input=${l=>a({password:l.target.value})} />${t.password_set&&!e.pwEdit?n`<button type="button" class="btn quiet sm" data-mail-pw-change @click=${()=>a({pwEdit:!0,password:""})}>${r("החלפה")}</button>`:m}</span></label>
        <label>${r("מאת")}<input class="inp ltr" data-mail-from .value=${e.from} @input=${l=>a({from:l.target.value})} /></label>
        <div class="w2"><label>${r("נמענים")}<input class="inp ltr" data-mail-recipients aria-describedby="mail-recipients-note" .value=${e.recipients} @input=${l=>a({recipients:l.target.value})} /></label><small id="mail-recipients-note" data-mail-recipients-note>${Et(e,t).map(l=>n`<div>${l}</div>`)}</small></div>
        <label class="w2">${r("כתובת Arx לקישור")}<input class="inp ltr" data-mail-linkbase placeholder="https://" .value=${e.linkBase} @input=${l=>a({linkBase:l.target.value})} /></label>
      </div>
      ${Ve(e.waiting).map(l=>this.renderMailWaiting(l))}
      <div class="frow"><div class="l"><b>${r("לפי ההרשאות של המשתמש")}</b><small>${r("כתובת של משתמש ב־Arx מקבלת רק התראות שפתוחות לו")}</small></div><div class="r">${this.tog(e.byPerson,"mail-by-person",r("לפי ההרשאות של המשתמש"),()=>a({byPerson:!e.byPerson}))}</div></div>
      ${this.mailError?n`<div class="errline" data-mail-error role="alert">${this.mailError}</div>`:m}
      <div class="frow mailfoot"><button type="button" class="btn quiet" data-mail-test ?disabled=${this.mailBusy!==null||!t.configured} @click=${()=>void this.testMail()}>${h(this.mailBusy==="test"?"refresh":"send")}${this.mailBusy==="test"?r("שולח…"):r("שליחת בדיקה")}</button><button type="button" class="btn primary" data-mail-save ?disabled=${this.mailBusy!==null||!!this.mailForm?.both.length} @click=${()=>void this.saveMail()}>${r("שמירה")}</button></div></section>`}renderMailWaiting(s){const e=Ye(s),t=a=>{this.setMail(Pt(this.mail,s,a)),this.renderRoot.querySelector("[data-mail-recipients]")?.focus()};return n`<div class="frow" data-mail-waiting=${s}><div class="l"><b style="overflow-wrap:anywhere">${e}</b><small>${r("חזרה מהגיבוי ומחכה לאישור. עד אז לא נשלחות אליה התראות.")}</small></div>
      <div class="r"><button type="button" class="btn quiet sm" data-mail-waiting-off aria-label=${r("הסרת הכתובת {address}",{address:e})} @click=${()=>t(!1)}>${r("הסרה")}</button><button type="button" class="btn sm" data-mail-waiting-ok aria-label=${r("אישור הכתובת {address}",{address:e})} @click=${()=>t(!0)}>${r("אישור הכתובת")}</button></div></div>`}renderWa(){return n`<div data-set-section="wa" id="sec-wa"><notify-whatsapp-section section-id="wa-inner" @notify-saved=${s=>{this.say(s.detail.text),M().view().then(e=>this.wa=e).catch(()=>{}),this.renderRoot.querySelectorAll("notify-whatsapp-mine").forEach(e=>e.reload())}}></notify-whatsapp-section></div>`}renderChannels(){const s=this.settings,e=gs("webpush",s,this.devices),t=gs("email",s,this.devices),a=gs("whatsapp",s,this.devices,this.wa?{enabled:this.wa.enabled,mapped:this.wa.account.mapped}:null),i=Ge(this.policies),l=(o,v)=>n`<span class="tag ${o==="on"||o==="always"?"ok":o==="soon"?"soon":""}">${o==="on"||o==="always"?r("פעיל"):v}</span>`;return n`<section class="glass sec" data-set-section="chan" id="sec-chan"><header><h2>${h("phone")}${L[7].label}</h2></header>
      <div class="frow"><div class="l"><b>${r("מרכז ההתראות במחשב")}</b></div><div class="r"><sw-segmented size="sm" label=${r("מרכז ההתראות במחשב")} value=${s.center_layout} @change=${o=>this.patchSettings({center_layout:o.detail.value})}
        .options=${Je.map(o=>({value:o,label:Xe[o],attrs:{"data-layout":o}}))}></sw-segmented></div></div>
      <div class="chgrid">
        <div class="chc" data-channel="inbox"><span class="ring">${h("inbox")}</span><b>${r("מרכז ההתראות")}</b><small>${r("פעיל תמיד · לכל המשתמשים")}</small>${l("always","")}</div>
        <div class="chc" data-channel="webpush"><span class="ring">${h("phone")}</span><b>${r("דחיפה (Arx)")}</b><small>${e.state==="on"?r("{n} מכשירים רשומים אצלך",{n:this.devices}):e.text}</small>${l(e.state,e.text)}</div>
        <div class="chc" data-channel="email"><span class="ring">${h("mail")}</span><b>${r('דוא"ל')}</b><small>${t.state==="on"?r("תקלות מערכת וגיבויים"):r("לא מוגדר")}</small>${l(t.state,t.text)}</div>
        <div class="chc" data-channel="app"><span class="ring">${h("phone")}</span><b>${r("אפליקציה לנייד")}</b><small>${r("לפי המכשירים שנרשמו באפליקציה · שעות השקט כמו דחיפה")}</small>${l("on","")}</div>
        <div class="chc soon" data-channel="ha_mobile"><span class="ring">${h("phone")}</span><b>Companion</b><small>${r("טלפונים לפי משתמש")}</small><span class="tag soon">${r("בקרוב")}</span></div>
        <div class="chc" data-channel="whatsapp"><span class="ring">${h("chat")}</span><b>WhatsApp</b><small>${a.text}</small>${l(a.state,a.text)}</div>
        <div class="chc" data-channel="announce"><span class="ring">${h("horn")}</span><b>${j.announce}</b><small>${i.state==="on"?i.text:r("נשמעת ברמקול שנבחר בהגדרות ההכרזות")}</small>${l(i.state,i.text)}</div>
      </div>
      <div class="devbox"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></div></section>`}renderLog(){const s=Ot(this.stats),e=Ct(this.log,this.onlyFailed),t=Tt(this.log);return n`<section class="glass sec" data-set-section="log" id="sec-log"><header><h2>${h("inbox")}${L[8].label}</h2><div class="sp"><span class="tag" data-log-window>${ga()}</span><sw-segmented size="sm" label=${r("סינון היומן")} value=${this.onlyFailed?"failed":"all"} @change=${a=>this.onlyFailed=a.detail.value==="failed"}
        .options=${[{value:"all",label:r("הכל"),attrs:{"data-log-filter":"all"}},{value:"failed",label:r("רק כשלים"),count:t||void 0,attrs:{"data-log-filter":"failed"}}]}></sw-segmented></div></header>
      <div class="fails" data-fail-panel>${s.map(a=>n`<div class="fstat ${a.tone}" data-fail-card=${a.channel}><span class="ch">${a.label} · ${r("24 שעות")}</span><b class="n">${a.failed>0?a.failed:a.sent}</b><small>${a.failed>0?r("נכשלו"):r("נשלחו")}${a.skipped?` · ${r("{n} התראות לא נשלחו",{n:a.skipped})}`:""}</small></div>`)}</div>
      <sw-table static-rows data-log-table .columns=${this.logColumns()} .rows=${e}
        .rowAttrs=${a=>({"data-log-row":String(a.id),"data-log-status":String(a.status)})}><div slot="empty" class="lg-empty" data-log-empty>${r("אין רשומות")}</div></sw-table></section>`}logColumns(){const s=t=>tt(t.reason,t.channel)||"—",e=t=>this.titles[t.notification_id]??"—";return[{key:"at",label:r("שעה"),kind:"muted",render:t=>Ze(t.at,this.now,this.tz)},{key:"title",label:r("התראה"),kind:"truncate",cellTitle:e,render:e},{key:"user",label:r("משתמש"),render:t=>t.user_display},{key:"channel",label:r("ערוץ"),render:t=>j[t.channel]},{key:"status",label:r("מצב"),kind:"status",render:t=>n`<span class="chip" data-tone=${fa[t.status]??m}>${st[t.status]}</span>`},{key:"reason",label:r("סיבה"),kind:"truncate",cellTitle:s,render:s}]}renderPicker(){const s=this.picker;if(!s)return m;const e=this.users;return n`<sw-dialog open heading=${r("משתמשים נבחרים")} data-user-picker @close=${()=>this.picker=null}>
      ${e&&e.length?n`<div class="pick" role="group">${e.map(t=>n`<button type="button" role="checkbox" aria-checked=${String(s.selected.includes(t.id))} data-pick=${t.id} @click=${()=>this.picker={...s,selected:s.selected.includes(t.id)?s.selected.filter(a=>a!==t.id):[...s.selected,t.id]}}><span class="chk" aria-hidden="true" data-on=${String(s.selected.includes(t.id))} style=${s.selected.includes(t.id)?"background:var(--dv-accent);border-color:transparent":""}>${h("check")}</span>${t.name}</button>`)}</div>`:n`<div class="errline">${r("רשימת המשתמשים לא זמינה")}</div>`}
      <button slot="footer" type="button" class="btn quiet" @click=${()=>this.picker=null}>${r("ביטול")}</button>
      <button slot="footer" type="button" class="btn primary" data-pick-save ?disabled=${!s.selected.length} @click=${()=>this.savePicker()}>${r("שמירה")}</button>
    </sw-dialog>`}renderBody(){if(this.phase==="loading")return n`<div class="skbox" data-set-state="loading" aria-busy="true"><span class="skl"></span><span class="skl"></span><span class="skl"></span></div>`;if(this.phase==="error")return n`<div class="errbar" role="alert" data-set-state="error">${h("warning")}<span>${this.error||r("לא ניתן לטעון את ההגדרות")}</span><button type="button" class="btn sm" data-set-retry @click=${()=>void this.load()}>${h("refresh")}${r("נסה שוב")}</button></div>`;if(this.phase==="user")return n`<div class="secs" data-set-state="user"><section class="glass sec"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></section></div>`;const s={sources:()=>this.renderSources(),quiet:()=>this.renderQuiet(),esc:()=>this.renderEsc(),lock:()=>this.renderLock(),keep:()=>this.renderKeep(),mail:()=>this.renderMail(),wa:()=>this.renderWa(),chan:()=>this.renderChannels(),log:()=>this.renderLog()};return n`<div class="set" data-set-state="ready"><sw-tabs variant="underline" class="settabs" data-set-tabs group-label=${r("מדורים")} panel="set-panel" .items=${L.map(e=>({id:e.id,label:e.label}))} .active=${this.sec} @change=${e=>this.setSec(e.detail.id)}></sw-tabs>
      <div class="secs" id="set-panel" data-set-panel=${this.sec}>${s[this.sec]()}</div></div>`}render(){return n`<sw-page class="page" heading=${r("התראות")} crumbs=${r("מערכת")} data-notify-settings data-phase=${this.phase}>
      ${this.renderBody()}
    </sw-page>
    ${this.renderPicker()}
    ${this.toast?n`<div class="toast ${this.toast.bad?"bad":""}" role="status" data-set-toast ${et()}>${h(this.toast.bad?"warning":"check")}${this.toast.text}</div>`:m}`}};f.styles=[Lt,ps,ut,hs,us,B`
      :host {
        --nt-sheet-w: 480px;
        /* COLOR-LITERAL-A-2480: the lock-screen preview's inner bezel ring, written once (the same literal) */
        --nt-bezel-ring: rgba(255, 255, 255, 0.08);
      }
      /* AUDIT30-I4 / I6: the page frame is sw-page (its title, its crumb); the media page keeps its inline padding */
      sw-page.page {
        padding-block-start: var(--sw-s-4);
      }
      .set {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-4);
        min-inline-size: 0;
      }
      .settabs {
        align-self: stretch;
      }
      /* POLISH4-WP8: hover washes only on a fine pointer (they stuck after a tap on a tablet); a key gives on pointer-down */
      @media (hover: hover) and (pointer: fine) {
        .pick button:hover {
          background: var(--dv-surface-3);
        }
      }
      .pick button,
      .sevseg button,
      button.chip {
        transition: background-color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
      }
      .pick button:active {
        background: var(--dv-surface-3);
      }
      .sevseg button:active:not(:disabled),
      button.chip:active:not(:disabled) {
        transform: scale(var(--sw-press-scale));
      }
      @media (prefers-reduced-motion: reduce) {
        .pick button,
        .sevseg button,
        button.chip {
          transition-duration: 0ms;
        }
        .sevseg button:active:not(:disabled),
        button.chip:active:not(:disabled) {
          transform: none;
        }
      }
      /* owner Q7: the outgoing-mail form saves on its own row; on a phone that row stays in view while the form scrolls under it */
      .frow.mailfoot {
        border-block-start: 0;
        justify-content: flex-end;
        gap: 8px;
      }
      @media (max-width: 767px) {
        .frow.mailfoot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: 10px var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
      .secs {
        display: flex;
        flex-direction: column;
        gap: 18px;
        min-inline-size: 0;
      }
      .sec {
        padding: var(--dv-card-pad-block) var(--dv-card-pad-inline);
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-inline-size: 0;
        scroll-margin-block-start: 20px;
      }
      .sec header {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
      }
      /* R5-SYSTEM-297: a section title at the card-title step of the ladder (20/700), its rows with a 15/600 label */
      .sec header h2 {
        margin: 0;
        font-size: var(--sw-fs-2xl);
        font-weight: var(--sw-fw-bold);
        letter-spacing: -0.02em;
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .sec header h2 .ic {
        font-size: var(--sw-fs-2xl);
        color: var(--dv-text-2);
      }
      .sec header .sp {
        margin-inline-start: auto;
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .frow {
        display: flex;
        align-items: center;
        gap: 14px;
        min-block-size: 52px;
        padding: 4px 0;
        border-block-start: 1px solid var(--dv-border);
        flex-wrap: wrap;
      }
      .sec header + .frow {
        border-block-start: 0;
      }
      .frow .l {
        flex: 1 1 180px;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        line-height: 1.3;
      }
      .frow .l b {
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.005em;
      }
      .frow .l small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .frow .r {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .frow.dis .l {
        opacity: 0.55;
      }
      .frow.dis .r {
        opacity: 0.55;
        pointer-events: none;
      }
      .fgrid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px 14px;
      }
      .fgrid label,
      .fgrid .w2 {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        min-inline-size: 0;
      }
      .fgrid .w2 {
        grid-column: span 2;
      }
      .fgrid small {
        font-size: inherit;
        font-weight: var(--sw-fw-regular);
      }
      .errline {
        color: var(--dv-danger);
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-semibold);
      }
      /* the sources matrix */
      .mxw {
        overflow-x: auto;
      }
      .mx {
        inline-size: 100%;
        border-collapse: separate;
        border-spacing: 0;
        font-size: var(--sw-fs-base);
        table-layout: fixed;
        min-inline-size: 860px;
      }
      .mx th {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-3);
        text-align: start;
        padding: 8px;
        background: var(--nt-matrix-head);
        border-block-end: 1px solid var(--dv-border);
        white-space: nowrap;
      }
      .mx th:first-child {
        border-start-start-radius: var(--sw-r-sm);
      }
      .mx th:last-child {
        border-start-end-radius: var(--sw-r-sm);
      }
      .mx th.c,
      .mx td.c {
        text-align: center;
      }
      .mx td {
        padding: 6px 8px;
        border-block-end: 1px solid var(--dv-border);
        vertical-align: middle;
        block-size: 56px;
      }
      /* NATIVE-SELECT-A-2480: the select sits in sw-field; its block padding stays the browser's 0 (the field's 5 px would make it taller) */
      select.inp {
        padding-block: 0;
      }
      /* NATIVE-SELECT-A-2480: the recipient select sits in the shared field; the field keeps the select's own width in the cell */
      .mx td > sw-field {
        display: inline-flex;
        max-inline-size: 100%;
      }
      .mx tr:last-child td {
        border-block-end: 0;
      }
      .mx tr.cat td {
        background: transparent;
        border-block-end: 0;
        padding: 16px 8px 6px;
        font-weight: var(--sw-fw-bold);
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
        letter-spacing: 0.02em;
        block-size: auto;
      }
      .mx tr.cat td .ic {
        font-size: var(--sw-fs-md);
        vertical-align: -2px;
        margin-inline-end: 6px;
      }
      /* a row that only holds the mark of a shift is there while there is something to mark */
      .mark:has(> td > shift-ring-mark[hidden]),
      .mark:has(> shift-ring-mark[hidden]) {
        display: none;
      }
      .mark .nm b,
      .scard.mark .top b,
      .fixed .nm b,
      .scard.fixed .top b {
        white-space: normal;
      }
      .locked {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        color: var(--dv-text-2);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      .locked .ic {
        flex: none;
      }
      .mx tr.off td:not(.keep) {
        opacity: 0.45;
      }
      .nm {
        display: flex;
        align-items: center;
        gap: 10px;
        min-inline-size: 0;
      }
      .nm .ring {
        inline-size: 32px;
        block-size: 32px;
        border-radius: 50%;
        background: var(--dv-icon-ring-bg);
        color: var(--dv-icon-ring-fg);
        display: grid;
        place-items: center;
        font-size: var(--sw-fs-lg);
        flex: none;
      }
      .nm b {
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-base);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      /* SAFETY-LINK-SHIFT-2870 */
      [data-pol-row='sensor.link_lost'] :is(.nm, .top) b {
        white-space: normal;
      }
      .note {
        display: block;
        margin-block-start: var(--sw-s-1);
        color: var(--dv-text-2);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      .targets {
        display: grid;
        justify-items: start;
      }
      .targets button {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-block-size: var(--sw-s-8);
        padding: 0;
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        font-size: var(--sw-fs-sm);
        text-align: start;
        cursor: pointer;
      }
      .targets .chk[data-on='true'] {
        background: var(--dv-accent);
        border-color: transparent;
      }
      .targets .chk {
        inline-size: var(--sw-s-5);
        block-size: var(--sw-s-5);
        border-radius: calc(var(--sw-r-sm) / 2);
      }
      .targets .chk .ic {
        font-size: var(--sw-fs-sm);
      }
      .targets .chk[data-on='true'] .ic {
        opacity: 1;
      }
      .targets .edit {
        padding-inline-start: 28px;
        color: var(--dv-accent-text);
        text-decoration: underline;
      }
      .targets .none {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-sm);
        white-space: normal;
      }
      @media (pointer: coarse) {
        .targets button {
          min-block-size: var(--sw-touch);
        }
      }
      .sevseg {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        border-radius: var(--sw-r-pill);
        background: var(--dv-surface-3);
      }
      .sevseg button {
        border: 0;
        background: transparent;
        border-radius: var(--sw-r-pill);
        block-size: 40px;
        min-inline-size: 36px;
        padding: 0 10px;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
      }
      /* AUDIT30-I1 (#3): left as the segmented thumb on purpose - measured readable in dark (label 15.6:1, key 11.3:1 from its track,
         tests/evidence-sys-audit-quickfix-2437.spec.ts); the Blue Wash pair would fall under the owner-approved DARK-SEG-ALL-2380 rule
         (the chosen key at least 3:1 from its track). Recorded in docs/changes/AUDIT30-I-DEVICES.md. */
      .sevseg button[aria-checked='true'] {
        background: var(--mm-seg-thumb);
        color: var(--mm-seg-fg-on, var(--dv-text));
        box-shadow: var(--dv-shadow-control);
      }
      .sevseg button i {
        inline-size: 8px;
        block-size: 8px;
        border-radius: 50%;
        background: var(--sev);
      }
      .chs {
        display: inline-flex;
        gap: 6px;
        align-items: center;
        flex-wrap: nowrap;
      }
      /* RESPONSE-HINTS-2480 (owner decision, option ב): in the sources matrix the channel chips wrap inside their cell (two lines),
         so no channel (WhatsApp, Companion, הכרזה) hides behind a sideways scroll of the table at 1280-1920 px */
      .mx td .chs {
        flex-wrap: wrap;
        max-inline-size: 100%;
        padding-block: 4px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        block-size: 40px;
        padding: 0 11px;
        border-radius: var(--sw-r-pill);
        border: 1px solid var(--dv-border);
        background: var(--dv-surface-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-2);
        white-space: nowrap;
      }
      .chip .ic {
        font-size: var(--sw-fs-md);
      }
      .chip[aria-pressed='true'] {
        background: var(--dv-accent-soft);
        border-color: transparent;
        color: var(--dv-accent-text);
      }
      .chip.lock {
        background: var(--dv-neutral-soft);
        color: var(--dv-text-2);
        border-color: transparent;
      }
      .chip.soon {
        border-style: dashed;
        inline-size: 40px;
        padding: 0;
        justify-content: center;
        opacity: 0.55;
      }
      .chip.unconf {
        border-style: dashed;
      }
      .scards {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .scard {
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        border-radius: var(--sw-r-2xl);
      }
      .scard .top {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .scard .top b {
        flex: 1;
        min-inline-size: 0;
        font-weight: var(--sw-fw-semibold);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .scard .ln {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      .scard .ln > small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-3);
        font-weight: var(--sw-fw-semibold);
        min-inline-size: 52px;
      }
      .scard.off .ln {
        opacity: 0.45;
      }
      /* UXFIX-A11Y-295 (UX audit 2026-10-20, finding 13): on a phone the channel chips ran off both edges of the card (one nowrap row)
         and the severity picker showed two of its three levels as a colour dot only. Every level now carries its name (above, in
         sevSeg), the rows wrap inside the card, and the keys are 44 px. */
      .scard .ln > .chs,
      .scard .ln > .sevseg {
        flex-wrap: wrap;
        min-inline-size: 0;
        max-inline-size: 100%;
      }
      .scard .ln > .sevseg {
        border-radius: var(--sw-r-xl);
      }
      @media (pointer: coarse), (max-width: 767px) {
        .sevseg button,
        .chip {
          block-size: 44px;
        }
      }
      /* release 2.10.0: since every severity level carries its name (finding 13) the three keys did not fit the 15 % column of the
         desktop table and ran under the recipient select. The column is wider, the keys are compact there, and as a last
         resort the picker wraps inside its cell instead of overlapping the next one. */
      .mx .sevseg {
        flex-wrap: wrap;
        max-inline-size: 100%;
      }
      .mx .sevseg button {
        padding: 0 6px;
        gap: 4px;
      }
      /* quiet hours matrix */
      .qmx {
        inline-size: 100%;
        border-collapse: separate;
        border-spacing: 0;
        font-size: var(--sw-fs-base);
      }
      .qmx th,
      .qmx td {
        padding: 6px 8px;
        border-block-end: 1px solid var(--dv-border);
        text-align: center;
      }
      .qmx td {
        block-size: 52px;
      }
      .qmx th {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--dv-text-3);
        background: var(--nt-matrix-head);
      }
      .qmx td:first-child,
      .qmx th:first-child {
        text-align: start;
      }
      .qmx tr:last-child td {
        border-block-end: 0;
      }
      .qmx .sv {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        font-weight: var(--sw-fw-semibold);
      }
      .qmx .sv i {
        inline-size: 10px;
        block-size: 10px;
        border-radius: 50%;
        background: var(--sev);
      }
      .qmx td .chk {
        margin-inline: auto;
      }
      .escprev {
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
      }
      .escprev.dis {
        opacity: 0.5;
      }
      .escprev .tl .ev {
        min-block-size: 40px;
      }
      /* the lock screens */
      .lockrow {
        display: flex;
        gap: 18px;
        justify-content: center;
        flex-wrap: wrap;
        padding: 6px 0;
      }
      .lphone {
        position: relative;
        inline-size: 250px;
        block-size: 500px;
        border-radius: 34px;
        overflow: hidden;
        background: radial-gradient(500px 340px at 20% -10%, #8fb4ff 0%, transparent 60%), radial-gradient(420px 300px at 100% 100%, #ffb36b 0%, transparent 55%), linear-gradient(180deg, #1b2a4a, #0b1020);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.35), inset 0 0 0 7px var(--sw-video-bg), inset 0 0 0 8px var(--nt-bezel-ring);
        color: var(--sw-on-video);
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 0 14px;
        opacity: 0.72;
        transition: opacity var(--mm-motion), transform var(--mm-motion) var(--mm-ease);
      }
      .lphone.sel {
        opacity: 1;
        transform: translateY(-4px);
        box-shadow: 0 22px 54px rgba(0, 0, 0, 0.42), inset 0 0 0 7px var(--sw-video-bg), inset 0 0 0 8px var(--nt-bezel-ring), 0 0 0 3px var(--dv-accent);
      }
      :host([data-devices-scheme='dark']) .lphone {
        background: radial-gradient(500px 340px at 20% -10%, #2a3f6e 0%, transparent 60%), radial-gradient(420px 300px at 100% 100%, #5a3a16 0%, transparent 55%), linear-gradient(180deg, #0a0d16, #000);
      }
      .lphone .notch {
        inline-size: 82px;
        block-size: 24px;
        background: var(--sw-video-bg);
        border-radius: 0 0 var(--sw-r-lg) var(--sw-r-lg);
        margin-block-start: 7px;
        flex: none;
      }
      .lphone .llabel {
        margin-block-start: 12px;
        block-size: 24px;
        padding: 0 10px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.45);
        color: var(--sw-on-video);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: 1px solid rgba(255, 255, 255, 0.14);
      }
      .lphone.sel .llabel {
        background: var(--sw-accent);
        border-color: var(--sw-accent);
      }
      .lphone .ltime {
        margin-block-start: 8px;
        font-size: 54px;
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.04em;
        line-height: 1;
        direction: ltr;
        font-variant-numeric: tabular-nums;
      }
      .lphone .ldate {
        font-size: var(--sw-fs-base);
        font-weight: var(--sw-fw-medium);
        opacity: 0.9;
        margin-block-start: 4px;
      }
      .lphone .lcards {
        inline-size: 100%;
        display: flex;
        flex-direction: column;
        gap: 7px;
        margin-block-start: 18px;
      }
      .pushcard {
        inline-size: 100%;
        background: rgba(255, 255, 255, 0.78);
        color: var(--sw-text);
        border-radius: var(--sw-r-lg);
        padding: 8px 10px;
        display: flex;
        flex-direction: column;
        gap: 3px;
        font-family: var(--dv-font);
        -webkit-backdrop-filter: var(--sw-perf-blur, blur(30px));
        backdrop-filter: var(--sw-perf-blur, blur(30px));
        border: 1px solid rgba(255, 255, 255, 0.6);
      }
      :host([data-devices-scheme='dark']) .pushcard {
        background: rgba(44, 44, 46, 0.72);
        color: #f5f5f7;
        border-color: rgba(255, 255, 255, 0.12);
      }
      .pushcard .ph {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: var(--sw-fs-2xs);
        color: var(--sw-text-3);
      }
      :host([data-devices-scheme='dark']) .pushcard .ph {
        color: rgba(235, 235, 245, 0.64);
      }
      .pushcard .ph .app {
        inline-size: 16px;
        block-size: 16px;
        border-radius: var(--sw-r-2xs);
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
        font-weight: 800;
        font-size: var(--sw-fs-2xs);
        display: grid;
        place-items: center;
      }
      .pushcard .ph .ago {
        margin-inline-start: auto;
        font-variant-numeric: tabular-nums;
      }
      .pushcard b {
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-bold);
        line-height: 1.25;
      }
      .pushcard p {
        margin: 0;
        font-size: var(--sw-fs-xs);
        color: #3a3a3c;
        line-height: 1.3;
      }
      :host([data-devices-scheme='dark']) .pushcard p {
        color: rgba(235, 235, 245, 0.76);
      }
      .pushcard .acts {
        display: flex;
        gap: 4px;
        margin-block-start: 2px;
        flex-wrap: wrap;
      }
      .pushcard .acts span {
        block-size: 24px;
        padding: 0 8px;
        border-radius: 999px;
        background: rgba(120, 120, 128, 0.14);
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: var(--sw-fs-2xs);
        font-weight: var(--sw-fw-semibold);
      }
      :host([data-devices-scheme='dark']) .pushcard .acts span {
        background: rgba(235, 235, 245, 0.14);
      }
      .pushcard .acts span .ic {
        font-size: var(--sw-fs-xs);
      }
      .pushcard .acts span.door .ic {
        color: var(--nt-sev-alert);
      }
      /* the log: CR-CMP2-TABLES-REST-2470 (owner N10) the shared table in its own frame (the module's border and header band); the
         notification and reason columns are cut with an ellipsis (their full text is the cell's title), never wider than the section */
      sw-table[data-log-table] {
        --sw-table-min: 0;
        --sw-table-head-bg: var(--nt-matrix-head);
        --sw-table-cell-pad: 9px 8px;
        border-color: var(--dv-border);
        border-radius: var(--sw-r-lg);
        box-shadow: none;
      }
      .lg-empty {
        text-align: center;
        padding: 18px;
        color: var(--dv-text-3);
      }
      .fails {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }
      .fstat {
        padding: 12px 14px;
        border-radius: var(--sw-r-lg);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .fstat b {
        font-size: var(--sw-fs-3xl);
        font-weight: var(--sw-fw-bold);
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
      }
      .fstat.bad b {
        color: var(--dv-danger);
      }
      .fstat small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .fstat .ch {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-3);
        font-weight: var(--sw-fw-semibold);
      }
      .chgrid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
        gap: 12px;
      }
      .chc {
        padding: 14px;
        border-radius: var(--sw-r-2xl);
        background: var(--dv-surface-2);
        border: 1px solid var(--dv-border);
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-block-size: 120px;
      }
      .chc .ring {
        inline-size: 40px;
        block-size: 40px;
        border-radius: 50%;
        background: var(--dv-icon-ring-bg);
        color: var(--dv-icon-ring-fg);
        display: grid;
        place-items: center;
        font-size: var(--sw-fs-2xl);
      }
      .chc b {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-bold);
      }
      .chc small {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .chc.soon {
        border-style: dashed;
        opacity: 0.8;
      }
      .chc .tag {
        align-self: flex-start;
      }
      .devbox {
        border-block-start: 1px solid var(--dv-border);
        padding-block-start: 12px;
      }
      .skbox {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .skbox .skl {
        block-size: 160px;
        border-radius: var(--dv-radius-md);
      }
      .pick {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .pick button {
        display: flex;
        align-items: center;
        gap: 12px;
        min-block-size: 44px;
        padding: 0 10px;
        border: 0;
        background: transparent;
        border-radius: var(--sw-r-md);
        text-align: start;
        font-size: var(--sw-fs-md);
      }
      @media (max-width: 1099px) {
        .fgrid .w2 {
          grid-column: span 1;
        }
        .lphone:not(.sel) {
          display: none;
        }
        .lphone {
          opacity: 1;
        }
      }
    `];y([X()],f.prototype,"section",2);y([c()],f.prototype,"phase",2);y([c()],f.prototype,"error",2);y([c()],f.prototype,"settings",2);y([c()],f.prototype,"policies",2);y([c()],f.prototype,"stats",2);y([c()],f.prototype,"log",2);y([c()],f.prototype,"titles",2);y([c()],f.prototype,"users",2);y([c()],f.prototype,"devices",2);y([c()],f.prototype,"wa",2);y([c()],f.prototype,"onlyFailed",2);y([c()],f.prototype,"sec",2);y([c()],f.prototype,"phone",2);y([c()],f.prototype,"toast",2);y([c()],f.prototype,"invalid",2);y([c()],f.prototype,"mail",2);y([c()],f.prototype,"mailBusy",2);y([c()],f.prototype,"mailResult",2);y([c()],f.prototype,"mailError",2);y([c()],f.prototype,"mailStale",2);y([c()],f.prototype,"picker",2);y([c()],f.prototype,"noTarget",2);y([c()],f.prototype,"now",2);y([c()],f.prototype,"tz",2);f=y([W("system-notifications")],f);export{f as SystemNotifications};
