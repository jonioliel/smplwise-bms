const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ds}from"./sw-logo-art-PLtEZJxU.js";import{n as W,o as c,a as Q,M as Xs,N as S,aq as se,t1 as ee,t2 as te,i3 as G,z as ss,A as m,b as r,q as K,t as p,aW as ae,dQ as ie,a_ as ne,E as ls,t3 as re,t4 as Us,t5 as le,t6 as oe,t7 as de,t8 as ce,t9 as pe,ta as he,tb as ue,tc as me,td as be,m as ve,aU as we,te as fe,et as ns,tf as ge,b6 as is,b4 as $s,J as $e,rd as M,c as B,b0 as os,b2 as Fs,a$ as Ws,b1 as Qs,b7 as ks,tg as _s,gR as zs,gL as h,kg as ys,bJ as ye,f9 as cs,eR as xe,ap as ke,f8 as ps,T as Ks,K as _e,th as ze,j8 as Se,ti as Ee,oZ as D,tj as Os,tk as J,p as Oe,a4 as Ce,tl as Cs,tm as qe,tn as hs,to as qs,gk as as,Y as Te,Z as Ae,rx as Ts,tp as Z,tq as I,dl as Pe,tr as Re,a6 as Le,gd as Me,ts as Ie,tt as Ne,tu as As,df as Ps,tv as He,tw as De,ea as je,gE as Be,g9 as Ue,cz as Fe,tx as us,ty as We,a5 as Qe,tz as Ke,tA as Ve,tB as Ye,eb as Ge,tC as Rs,tD as Je,tE as Ze,tF as Xe,tG as st,tH as et,tI as tt,tJ as at,tK as it}from"./index-quW4A4Qy.js";import{l as xs}from"./live-CwXAA-nC.js";import"./sw-table-B-Mgn8mU.js";import{T as nt}from"./toast-controller-BPX0Tkjm.js";import{R as rt}from"./read-back-eUMdqEI1.js";import{l as lt}from"./load-state-DNbMhxEC.js";import{m as ot}from"./media-page-CXBIg-bd.js";import{t as d,f as Ls,i as dt,b as Ms}from"./area-text-ByQ51QA1.js";import{a as ct}from"./user-pick-B6OHZXAp.js";import"./need-stepper-7oxpNPcu.js";import{n as Is,m as pt,M as ht,a as X,b as ms,c as bs,e as vs,f as ut,p as mt,g as bt,h as vt,i as wt,t as ft,j as gt,k as $t,l as Ns,o as yt,q as Hs,r as xt,u as kt,v as _t,x as zt,y as St,z as Et}from"./notify-logic-CG-_rxfk.js";import{c as Ot}from"./edit-conflict-box-BKnNBc8J.js";import{S as Ct}from"./shared-edit-tLRCOwGK.js";import{b as qt}from"./bubble-chrome-E0fhNrC5.js";import{s as Tt}from"./settings-CF_N9cGd.js";import{t as n}from"./system-b-WkQLmzW2.js";import"./ring-mark-CZF51wW7.js";import"./load-state-logic-BQY85pC8.js";import"./lead-reserve-CMeP-ZJv.js";import"./sw-edit-conflict-ggtdMzc-.js";var At=Object.defineProperty,Pt=Object.getOwnPropertyDescriptor,Y=(s,e,t,a)=>{for(var i=a>1?void 0:a?Pt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&At(e,t,i),i};let N=class extends Q{constructor(){super(...arguments),this.shown=!1,this.optedOut=!1,this.busy=!1,this.message="",this.error="",this.asked=!1}connectedCallback(){super.connectedCallback(),this.stop=Xs(()=>this.check())}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}check(){this.asked||!S()||!se("presence.report")||(this.asked=!0,ee().then(s=>{this.optedOut=s.opted_out,this.shown=s.enabled||s.opted_out}).catch(()=>{this.shown=!1}))}async set(s){this.busy=!0,this.error="";try{this.optedOut=(await te(s)).opted_out,this.message=G("optOutSaved"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=ss(e)}finally{this.busy=!1}}render(){return this.shown?r`<sw-card heading=${G("title")} data-presence-optout-card>
      <div class="row"><span class="lbl">${G("optOut")}<span class="muted">${G("optOutHint")}</span></span>
        <sw-toggle controlled ?checked=${this.optedOut} ?disabled=${this.busy} label=${G("optOut")} labelHidden data-presence-optout
          @change=${s=>void this.set(s.detail.checked)}></sw-toggle></div>
      ${this.message?r`<span class="ok" role="status">${this.message}</span>`:m}
      ${this.error?r`<span class="err" role="alert">${this.error}</span>`:m}
    </sw-card>`:m}};N.styles=W`
    :host { display: block; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; }
    .lbl { display: flex; flex-direction: column; gap: 2px; font-weight: var(--sw-fw-medium); }
    .muted { color: var(--sw-text-muted, var(--sw-text-2)); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); }
    .ok { color: var(--sw-live); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger); font-size: var(--sw-fs-sm); }
  `;Y([c()],N.prototype,"shown",2);Y([c()],N.prototype,"optedOut",2);Y([c()],N.prototype,"busy",2);Y([c()],N.prototype,"message",2);Y([c()],N.prototype,"error",2);N=Y([K("presence-opt-out")],N);var Rt=Object.defineProperty,Lt=Object.getOwnPropertyDescriptor,C=(s,e,t,a)=>{for(var i=a>1?void 0:a?Lt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Rt(e,t,i),i};const Mt=[{id:"alerts",label:p("התראות מחוקים"),detail:p('כל התראה שחוק ב"חוקים והתראות" מעלה: תנועה, חציית קו, אדם, רכב')},{id:"doors",label:p("דלתות וכניסה"),detail:p("פתיחה, נעילה ושחרור של דלתות ומנעולים במבנה")},{id:"device_faults",label:p("תקלות בהתקנים"),detail:p("מצלמה שאיבדה וידאו, חבלה, דיסק, חיישן שנעלם")},{id:"system",label:p("בריאות המערכת"),detail:p("אירועי מערכת של ה־NVR (רשת, התנגשות כתובות, גישה לא חוקית)")}],It={insecure:p("התראות Push דורשות חיבור מאובטח (https). פתחו את Arx בכתובת שמתחילה ב־https."),unsupported:p("הדפדפן הזה אינו תומך בהתראות Push."),ios_install:p('באייפון ובאייפד ההתראות מגיעות רק לאפליקציה שהותקנה: ב־Safari הקישו שיתוף ← "הוספה למסך הבית", פתחו את Arx מהמסך הבית וחזרו לכאן.'),denied:p("ההתראות חסומות בדפדפן לאתר הזה. שחררו אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ורעננו."),android_shell:p("אפליקציית Android עדיין לא מקבלת התראות Push. כדי לקבל התראות בטלפון, פתחו את Arx בדפדפן Chrome (או התקינו אותו משם למסך הבית) והפעילו כאן את ההתראות.")};let z=class extends Q{constructor(){super(...arguments),this.devicesOnly=!1,this.embedded=!1,this.support="ok",this.rows=[],this.thisHash=null,this.prefs=null,this.draft=null,this.busy=!1,this.toaster=new nt(this,{ms:4e3}),this.error="",this.loaded=!1,this.loadFailed=!1,this.rotateArmed=!1,this.back=new rt(this,async()=>{const s=await this.load();return this.error="",s})}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(this.support=re(),!S())return this.prefs=this.draft={categories:{alerts:!0,doors:!0,device_faults:!0,system:!0},quiet:{enabled:!1,from:"22:00",to:"07:00",allow_critical:!0},updated_at:null},this.loaded=!0,"";try{const[s,e]=await Promise.all([Us(),this.devicesOnly?Promise.resolve(null):le()]);this.rows=s.subscriptions,e&&(this.prefs=e,this.draft=structuredClone(e));const t=this.support==="ok"?await oe().catch(()=>null):null;this.thisHash=t?await de(t.endpoint):null,this.error="",this.loadFailed=!1,this.back.landed()}catch(s){this.error=ss(s),this.loadFailed=!this.loaded||this.loadFailed}return this.loaded=!0,this.error}get subscribedHere(){return!!this.thisHash&&this.rows.some(s=>s.endpoint_hash===this.thisHash)}flash(s){this.toaster.show(s),this.error=""}async run(s){this.busy=!0,this.error="";try{await s()}catch(e){this.error=ss(e)}finally{this.busy=!1}}enable(){return this.run(async()=>{await ce(),await this.back.confirm(()=>this.flash(p("ההתראות הופעלו במכשיר הזה.")),()=>this.subscribedHere)})}disable(){return this.run(async()=>{await pe(this.rows),await this.back.confirm(()=>this.flash(p("ההתראות כובו במכשיר הזה.")),()=>!this.subscribedHere)})}removeRow(s){return this.run(async()=>{await he(s.id),await this.back.confirm(()=>this.flash(p("המכשיר הוסר.")),()=>!this.rows.some(e=>e.id===s.id))})}test(){return this.run(async()=>{const s=await ue();this.flash(s.sent?s.sent===1?p("נשלחה התראת בדיקה ל־{n} מכשיר.",{n:s.sent}):p("נשלחה התראת בדיקה ל־{n} מכשירים.",{n:s.sent}):p("שירות ה־Push לא אישר את המשלוח; ראו את מצב המכשירים למטה.")),await this.load()})}save(){const s=this.draft;if(s)return this.run(async()=>{this.prefs=await me({categories:s.categories,quiet:s.quiet}),this.draft=structuredClone(this.prefs),this.flash(p("ההעדפות נשמרו."))})}rotate(){if(!this.rotateArmed){this.rotateArmed=!0;return}return this.rotateArmed=!1,this.run(async()=>{const s=await be();await this.back.confirm(()=>this.flash(p("נוצר מפתח חדש; {n} הרשמות הוסרו. מכשירים שמאשרים התראות יירשמו מחדש בפתיחה הבאה של Arx.",{n:s.subscriptions_removed})))})}renderKey(){return!S()||!(ve.me?.permissions_installation??[]).includes("system.configure")?m:r`<sw-card heading=${p("מפתח ההתראות של ההתקנה")}>
      <div class="note">${p("מפתח ה־VAPID חותם על כל ההתראות של ההתקנה. החלפה מוחקת את כל ההרשמות של כל המשתמשים; כל מכשיר שמאשר התראות נרשם מחדש בפתיחה הבאה של Arx. רק אם המפתח נחשף (למשל גיבוי של המערכת שיצא מהשליטה).")}</div>
      <div class="foot"><sw-button variant=${this.rotateArmed?"danger":"secondary"} icon="refresh" data-push-rotate ?disabled=${this.busy} @click=${()=>this.rotate()}>${this.rotateArmed?p("לחצו שוב לאישור ההחלפה"):p("החלפת המפתח")}</sw-button></div>
    </sw-card>`}setCat(s,e){this.draft&&(this.draft={...this.draft,categories:{...this.draft.categories,[s]:e}})}setQuiet(s){this.draft&&(this.draft={...this.draft,quiet:{...this.draft.quiet,...s}})}fmt(s){if(!s)return"—";try{return we(new Date(s))}catch{return s}}renderDevice(){const s=S(),e=this.subscribedHere,t=this.support==="ok";return r`<sw-card heading=${p("המכשיר הזה")}>
      ${t?m:r`<div class="note" data-push-support=${this.support}>${It[this.support]}</div>`}
      ${fe()?r`<div class="note">${p("Arx פתוח כאן בתוך אפליקציית הבית. ההרשמה נרשמת על אותו משתמש גם בגישה מרחוק; לחיצה על התראה פותחת את Arx באותה אפליקציה.")}</div>`:m}
      <div class="row">
        <span class="lbl">${p("התראות Push במכשיר הזה")}<span class="muted">${e?p("פעיל: התראות יגיעו גם כשהאפליקציה סגורה"):p("כבוי")}</span></span>
        <span data-push-state=${e?"on":"off"}><sw-badge kind=${e?"live":"neutral"} label=${e?p("פעיל"):p("כבוי")}></sw-badge></span>
      </div>
      <div class="foot">
        ${e?r`<sw-button data-push-disable ?disabled=${this.busy||!s} @click=${()=>this.disable()}>${p("כיבוי במכשיר הזה")}</sw-button>`:r`<sw-button variant="primary" icon="bell" data-push-enable ?disabled=${this.busy||!s||!t} @click=${()=>this.enable()}>${p("הפעלת התראות במכשיר הזה")}</sw-button>`}
        <sw-button icon="bell" data-push-test ?disabled=${this.busy||!s||!this.rows.length} @click=${()=>this.test()}>${p("שליחת התראת בדיקה")}</sw-button>
        ${this.message?r`<span class="ok" data-push-message>${this.message}</span>`:m}
        ${this.error?r`<span class="err" data-push-error>${this.error}</span>`:m}
      </div>
      ${this.back.note()}
    </sw-card>`}renderCategories(){const s=this.draft;return r`<sw-card heading=${p("אילו התראות לשלוח")}>
      <div class="note">${p("רק מה שמותר לך לראות: התראה על מצלמה מגיעה רק למי שיש לו גישה למצלמה או לקומה שלה.")}</div>
      ${Mt.map(e=>r`<div class="row">
          <span class="lbl">${e.label}<span class="muted">${e.detail}</span></span>
          <sw-toggle data-push-cat=${e.id} label=${e.label} labelHidden ?checked=${s?.categories[e.id]??!0} @change=${t=>this.setCat(e.id,t.detail.checked)}></sw-toggle>
        </div>`)}
    </sw-card>`}renderQuiet(){const s=this.draft?.quiet;return r`<sw-card heading=${p("שעות שקט")}>
      <div class="row">
        <span class="lbl">${p("שעות שקט")}<span class="muted">${p("בטווח הזה לא יישלחו התראות (לפי אזור הזמן של המערכת)")}</span></span>
        <sw-toggle data-push-quiet label=${p("שעות שקט")} labelHidden ?checked=${s?.enabled??!1} @change=${e=>this.setQuiet({enabled:e.detail.checked})}></sw-toggle>
      </div>
      <div class="row">
        <span class="lbl">${p("מ־ עד")}<span class="muted">${p("טווח לילה (למשל 22:00–07:00) עובר את חצות")}</span></span>
        <span class="times">
          <sw-field><input type="time" lang=${ns()} data-push-from aria-label=${p("תחילת שעות השקט")} .value=${s?.from??"22:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({from:e.target.value})} /></sw-field>
          <span>–</span>
          <sw-field><input type="time" lang=${ns()} data-push-to aria-label=${p("סוף שעות השקט")} .value=${s?.to??"07:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({to:e.target.value})} /></sw-field>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${p("התראות קריטיות גם בשעות השקט")}<span class="muted">${p("למשל מצלמה שאיבדה וידאו או דיסק שנכשל")}</span></span>
        <sw-toggle data-push-critical label=${p("קריטיות גם בשקט")} labelHidden ?checked=${s?.allow_critical??!0} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({allow_critical:e.detail.checked})}></sw-toggle>
      </div>
    </sw-card>`}renderDevices(){return this.rows.length?r`<sw-card heading=${p("המכשירים שלי")} data-push-devices>
      ${this.rows.map(s=>r`<div class="row" data-push-row=${s.id}>
          <span class="dev"><sw-icon name=${s.endpoint_hash===this.thisHash?"check":"bell"} size=${18}></sw-icon><span class="lbl">${ge(s.endpoint_host)}${s.endpoint_hash===this.thisHash?` · ${p("המכשיר הזה")}`:""}<span class="muted">${p("נרשם {when}",{when:this.fmt(s.created_at)})} · ${p("נשלח אחרון {when}",{when:this.fmt(s.last_ok_at)})}${s.failures?` · ${p("{n} כשלים",{n:s.failures})}`:""}${s.channel?r` · <span class="ltr">${s.channel}</span>`:""}</span></span></span>
          <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy} @click=${()=>this.removeRow(s)}>${p("הסרה")}</sw-button>
        </div>`)}
    </sw-card>`:m}render(){const s=JSON.stringify(this.draft?.categories)!==JSON.stringify(this.prefs?.categories)||JSON.stringify(this.draft?.quiet)!==JSON.stringify(this.prefs?.quiet),e=this.loaded?this.loadFailed?r`<sw-state-panel compact state="error" heading=${p("לא הצלחנו לקרוא את ההרשמות")} hint=${this.error} actionLabel=${p("נסו שוב")} data-push-load-error @action=${()=>void this.load()}></sw-state-panel>`:null:r`<sw-state-panel compact state="loading" data-push-loading></sw-state-panel>`,t=r`<div class="sections" data-push-settings data-loaded=${this.loaded?"1":"0"}>
        ${e??this.renderDevice()}
        ${this.devicesOnly||e?m:r`${this.renderCategories()} ${this.renderQuiet()}
            <div class="foot sticky"><sw-button variant="primary" icon="check" data-push-save ?disabled=${!s||this.busy||!S()} @click=${()=>this.save()}>${p("שמירת ההעדפות")}</sw-button></div>`}
        ${this.renderDevices()} <presence-opt-out></presence-opt-out> ${this.renderKey()}
      </div>`;return this.embedded?t:r`<sw-page heading=${p("התראות")} subheading=${S()?this.devicesOnly?p("המכשירים שלך"):p("התראות Push לטלפון ולמחשב שלך · לכל משתמש בנפרד"):p("התראות Push · נתוני הדגמה")}>${t}</sw-page>`}};z.styles=W`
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
    ${ae}
    ${ie}
    .dev {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    ${ne}
    @media (max-width: 767px) {
      .row {
        flex-wrap: wrap;
      }
    }
  `;C([ls({type:Boolean,attribute:"devices-only"})],z.prototype,"devicesOnly",2);C([ls({type:Boolean})],z.prototype,"embedded",2);C([c()],z.prototype,"support",2);C([c()],z.prototype,"rows",2);C([c()],z.prototype,"thisHash",2);C([c()],z.prototype,"prefs",2);C([c()],z.prototype,"draft",2);C([c()],z.prototype,"busy",2);C([c()],z.prototype,"error",2);C([c()],z.prototype,"loaded",2);C([c()],z.prototype,"loadFailed",2);C([c()],z.prototype,"rotateArmed",2);z=C([K("arx-notifications-settings")],z);const Nt={view:()=>$s("notify/whatsapp"),save:s=>is("notify/whatsapp",s),test:()=>$e("notify/whatsapp/test"),mine:()=>$s("me/notify-whatsapp"),setOptIn:(s,e)=>is("me/notify-whatsapp",s?{opted_in:!0,confirm:e}:{opted_in:!1}),setOptOut:(s,e)=>is("me/notify-whatsapp",s?{opted_in:!1}:{opted_in:!0,confirm:e})};function Ht(){let s={enabled:!1,per_user_hour:4,dedupe_min:30,budget_pct:50,budget_critical_pct:80,detail:"type_place",detail_levels:["generic","type_place"],normalized:[],warnings:[],revision:0,ranges:{per_user_hour:[1,30],dedupe_min:[5,1440],budget_pct:[10,90],budget_critical_pct:[10,90]},account:{mapped:!0,label:"וואטסאפ ····0191",state:"connected"},reachable_users:3,accounts_href:"#/system/messaging-accounts",test:{own_number:!0,masked:"····0191"}},e={channel_enabled:!1,has_number:!0,masked:"····0191",source:"directory",opted_in:!1,number_changed:!1,directory_declined:!1,consent:"declined",confirm:"demo0123456789ab",stored_opt_in:!1},t=0;const a=(i,l,o)=>new B(i,{code:l,user_message:o,retryable:i===429,correlation_id:"demo",details:{}});return{view:async()=>structuredClone(s),save:async i=>{if(i.revision!==s.revision)throw a(412,"settings_conflict",M("ההגדרות השתנו בינתיים; טען מחדש."));const[l,o]=s.ranges.per_user_hour,[y,k]=s.ranges.dedupe_min;if(i.per_user_hour!==void 0&&(i.per_user_hour<l||i.per_user_hour>o))throw a(422,"validation",M("ערך מספרי מחוץ לטווח."));if(i.dedupe_min!==void 0&&(i.dedupe_min<y||i.dedupe_min>k))throw a(422,"validation",M("ערך מספרי מחוץ לטווח."));const w=i.budget_pct??s.budget_pct,_=i.budget_critical_pct??s.budget_critical_pct;if(w<10||w>90||_<10||_>90||_<w)throw a(422,"validation",M("ערך מספרי מחוץ לטווח."));return s={...s,..."enabled"in i?{enabled:!!i.enabled}:{},...i.per_user_hour!==void 0?{per_user_hour:i.per_user_hour}:{},...i.dedupe_min!==void 0?{dedupe_min:i.dedupe_min}:{},budget_pct:w,budget_critical_pct:_,...i.detail?{detail:i.detail}:{},revision:s.revision+1},e={...e,channel_enabled:s.enabled},structuredClone(s)},test:async()=>{if(!s.account.mapped)throw a(409,"channel_unavailable",M("לא נבחר חשבון וואטסאפ להתראות."));if(++t>3)throw a(429,"rate_limited",M("יותר מדי הודעות בדיקה. נסו שוב מאוחר יותר."));return{ok:!0,outcome:"sent",code:null}},mine:async()=>({...e}),setOptIn:async(i,l)=>{if(i&&l!==e.confirm)throw a(409,"number_changed",M("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:i,stored_opt_in:i,number_changed:!1,consent:i&&!e.directory_declined?"granted":"declined"}},setOptOut:async(i,l)=>{if(!i&&l!==e.confirm)throw a(409,"number_changed",M("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:!i,stored_opt_in:!i,number_changed:!1,consent:!i&&!e.directory_declined?"granted":"declined"}}}}let Dt=null;const U=()=>S()?Nt:Dt??=Ht(),Ss={keyUnreadable:"מפתח ההודעות של המערכת לא נקרא - אי אפשר לאמת הסכמות, ולכן לא נשלחות התראות בוואטסאפ",normalized:"ערך שמור לא היה בטווח ותוקן - שמרו כדי לאשר",budget:"חלק מתקציב החשבון",budgetHint:"השאר נשמר להודעות ניהול השירות ולקודי אימות",budgetCritical:"חלק לקריטי",budgetCriticalHint:"קריטי והסלמה רשאים להשתמש עד כאן",detail:"פירוט בהודעה",detailHint:"תוכן ההתראה עצמו לא נשלח לוואטסאפ",detail_generic:"כללי",detail_type_place:"סוג ומקום",mine_title:"וואטסאפ שלי",mine_sub:"התראות לוואטסאפ האישי שלך, רק אם אישרת את המספר בעצמך",mine_number:"המספר",mine_src_directory:"מרשימת אנשי הקשר",mine_src_profile:"מהפרופיל",mine_status:"מצב",mine_on:"מקבל התראות",mine_off:"לא מקבל התראות",mine_changed:"המספר השתנה - אשר מחדש כדי לקבל התראות",mine_declined:"ברשימת אנשי הקשר וואטסאפ אינו הערוץ המועדף",mine_none:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",mine_confirm:"אישור המספר וקבלת התראות",mine_stop:"הפסקת התראות בוואטסאפ",on:"פעיל",off:"כבוי",attention:"דורש טיפול",title:"וואטסאפ",sub:"התראות לטלפון האישי של המשתמש, מהחשבון שנבחר בערוץ ההודעות",enabled:"שליחת התראות בוואטסאפ",enabledHint:"כבוי = שום התראה לא נשלחת בוואטסאפ, גם אם סומנה במדיניות",account:"חשבון שולח",accountNone:"לא נבחר חשבון",accountPick:"בחירת חשבון",st_connected:"מחובר",st_disconnected:"מנותק",st_unknown:"לא ידוע",st_missing:"לא נמצא",reach:"משתמשים עם מספר",reachHint:"מספר מרשימת אנשי הקשר, כשוואטסאפ הוא הערוץ המועדף",cap:"לכל משתמש בשעה",capHint:"התראה קריטית והסלמה אינן נספרות",dedupe:"בלי כפילות במשך",minutes:"דק׳",test:"שליחת בדיקה",testing:"שולח…",testHint:"נשלחת רק למספר שלך ({masked})",testNoNumber:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",testOk:"הודעת הבדיקה נשלחה",testFail:"הבדיקה נכשלה",warnOffAccount:"אין חשבון שולח - ההתראות לא יישלחו",saved:"נשמר",loading:"טוען…",error:"לא ניתן לטעון את הגדרות הוואטסאפ",retry:"נסה שוב",less:"פחות",more:"יותר"},Vs=os("en","i18n/notify-whatsapp","en"),Ys=os("ar","i18n/notify-whatsapp","ar"),Gs=os("ru","i18n/notify-whatsapp","ru");function es(){return Qs(["en","ar","ru"])}const jt={he:Ss,en:Vs,ar:Ys,ru:Gs};function u(s,e,t=es()){const a=jt[t][s]??Ss[s]??s;return Ws(a,e)}Fs("i18n/notify-whatsapp",{he:Ss,en:Vs,ar:Ys,ru:Gs});const R={stepCap(s,e){const[t,a]=s.ranges.per_user_hour;return Math.min(a,Math.max(t,s.per_user_hour+e))},warning(s){return s.enabled&&!s.account.mapped?"no_account":null},tone(s){return s.enabled?s.account.mapped&&s.account.state==="connected"?"ok":"bad":"off"},canTest(s){return s.test.own_number&&s.account.mapped},stepPct(s,e,t){const[a,i]=s.ranges[e],l=Math.min(i,Math.max(a,s[e]+t));return e==="budget_pct"?{budget_pct:l,budget_critical_pct:Math.max(l,s.budget_critical_pct)}:{budget_pct:Math.min(s.budget_pct,l),budget_critical_pct:l}},canStop(s){return!!s&&s.channel_enabled&&(s.opted_in||!!s.stored_opt_in)},mineState(s){return!s||!s.channel_enabled?"hidden":s.has_number?s.directory_declined?"declined":s.number_changed?"changed":s.opted_in?"on":"off":"none"}};var Bt=Object.defineProperty,Ut=Object.getOwnPropertyDescriptor,V=(s,e,t,a)=>{for(var i=a>1?void 0:a?Ut(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Bt(e,t,i),i};const Ft=[5,15,30,60];let L=class extends Q{constructor(){super(...arguments),this.sectionId="wa",this.view=null,this.phase="loading",this.busy=!1,this.result=null,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.phase="loading";try{this.view=await U().view(),this.phase="ready"}catch{this.phase="error"}}errText(s){return s instanceof B?s.body.user_message||s.code:u("error")}async save(s){const e=this.view;if(!(!e||this.busy)){this.view={...e,...s},this.busy=!0,this.error="";try{this.view=await U().save({...s,revision:e.revision}),this.dispatchEvent(new CustomEvent("notify-saved",{bubbles:!0,composed:!0,detail:{text:u("saved")}}))}catch(t){this.error=this.errText(t),await this.load()}finally{this.busy=!1}}}async test(){this.busy=!0,this.result=null;try{const s=await U().test();this.result={ok:s.ok,text:s.ok?u("testOk"):`${u("testFail")} · ${s.code??s.outcome}`}}catch(s){this.result={ok:!1,text:this.errText(s)}}finally{this.busy=!1}}stateTag(s){const e=s.account;if(!e.mapped)return r`<span class="tag bad" data-wa-account-state="none">${u("accountNone")}</span>`;const t=e.state??"unknown";return r`<span class="tag ${t==="connected"?"ok":t==="unknown"?"":"bad"}" data-wa-account-state=${t}>${u(`st_${t}`)}</span>`}render(){const s=es()==="he"||es()==="ar"?"rtl":"ltr";if(this.phase==="loading")return r`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="loading" aria-busy="true" dir=${s}><span class="skl"></span><span class="skl"></span></section>`;if(this.phase==="error"||!this.view)return r`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="error" dir=${s}><div class="warn" role="alert">${h("warning")}${u("error")}</div><div><button type="button" class="btn sm" data-wa-retry @click=${()=>void this.load()}>${h("refresh")}${u("retry")}</button></div></section>`;const e=this.view,t=R.tone(e),a=!e.enabled,i=R.warning(e);return r`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="ready" data-wa-enabled=${String(e.enabled)} dir=${s}>
      <header><h2>${h("chat")}${u("title")}</h2><div class="sp"><sw-toggle .checked=${xs(e.enabled)} label=${u("enabled")} labelHidden data-wa-switch ?disabled=${this.busy} @change=${ys(e.enabled,()=>void this.save({enabled:!e.enabled}))}></sw-toggle></div></header>
      <p class="sub">${u("sub")}</p>
      <div class="frow"><div class="l"><b>${u("enabled")}</b><small>${u("enabledHint")}</small></div><div class="r"><span class="tag ${t==="ok"?"ok":t==="bad"?"bad":""}" data-wa-tone=${t}>${h(t==="ok"?"check":t==="bad"?"warning":"moon")}${u(t==="ok"?"on":t==="bad"?"attention":"off")}</span></div></div>
      ${i?r`<div class="warn" role="alert" data-wa-warning=${i}>${h("warning")}${u("warnOffAccount")}</div>`:m}
      ${e.warnings?.includes("messaging_key_unreadable")?r`<div class="warn" role="alert" data-wa-key-warning>${h("warning")}${u("keyUnreadable")}</div>`:m}
      ${e.normalized?.length?r`<div class="warn" role="status" data-wa-normalized=${e.normalized.join(",")}>${h("warning")}${u("normalized")}</div>`:m}
      <div class="frow"><div class="l"><b>${u("account")}</b>${e.account.mapped&&e.account.label?r`<small data-wa-account-label>${e.account.label}</small>`:m}</div><div class="r">${this.stateTag(e)}<a class="lnk" href=${e.accounts_href} data-wa-accounts-link>${u("accountPick")}</a></div></div>
      <div class="frow"><div class="l"><b>${u("reach")}</b><small>${u("reachHint")}</small></div><div class="r"><span class="tag" data-wa-reach><span class="n">${e.reachable_users}</span></span></div></div>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${u("cap")}</b><small>${u("capHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-cap-step="-1" aria-label=${u("less")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:R.stepCap(e,-1)})}>${h("minus")}</button><span class="vv" data-wa-cap><span class="n">${e.per_user_hour}</span></span><button type="button" data-wa-cap-step="1" aria-label=${u("more")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:R.stepCap(e,1)})}>${h("plus")}</button></span></div></div>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${u("dedupe")}</b></div><div class="r"><sw-segmented size="sm" label=${u("dedupe")} value=${String(e.dedupe_min)} ?disabled=${this.busy} @change=${l=>void this.save({dedupe_min:Number(l.detail.value)})}
        .options=${Ft.map(l=>({value:String(l),label:ye(l,u("minutes")),attrs:{"data-wa-dedupe":String(l)}}))}></sw-segmented></div></div>
      <div class="frow ${a?"dis":""}"><div class="l"><b>${u("detail")}</b><small>${u("detailHint")}</small></div><div class="r"><sw-segmented size="sm" label=${u("detail")} value=${e.detail} ?disabled=${this.busy} @change=${l=>void this.save({detail:l.detail.value})}
        .options=${e.detail_levels.map(l=>({value:l,label:u(`detail_${l}`),attrs:{"data-wa-detail":l}}))}></sw-segmented></div></div>
      ${["budget_pct","budget_critical_pct"].map(l=>r`<div class="frow ${a?"dis":""}"><div class="l"><b>${u(l==="budget_pct"?"budget":"budgetCritical")}</b><small>${u(l==="budget_pct"?"budgetHint":"budgetCriticalHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-budget-step=${`${l}:-10`} aria-label=${u("less")} ?disabled=${this.busy} @click=${()=>void this.save(R.stepPct(e,l,-10))}>${h("minus")}</button><span class="vv" data-wa-budget=${l}><span class="n">${e[l]}</span><small>%</small></span><button type="button" data-wa-budget-step=${`${l}:10`} aria-label=${u("more")} ?disabled=${this.busy} @click=${()=>void this.save(R.stepPct(e,l,10))}>${h("plus")}</button></span></div></div>`)}
      <div class="frow"><div class="l"><b>${u("test")}</b><small data-wa-test-hint>${e.test.own_number?u("testHint",{masked:`⁦${e.test.masked??""}⁩`}):u("testNoNumber")}</small></div><div class="r">${this.result?r`<span class="tag ${this.result.ok?"ok":"bad"}" data-wa-test-result=${this.result.ok?"ok":"bad"}>${h(this.result.ok?"check":"warning")}${this.result.text}</span>`:m}<button type="button" class="btn quiet" data-wa-test ?disabled=${this.busy||!R.canTest(e)} @click=${()=>void this.test()}>${h(this.busy?"refresh":"send")}${this.busy?u("testing"):u("test")}</button></div></div>
      ${this.error?r`<div class="warn" role="alert" data-wa-error>${this.error}</div>`:m}
    </section>`}};L.styles=[ks,_s,zs,W`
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
    `];V([ls({attribute:"section-id"})],L.prototype,"sectionId",2);V([c()],L.prototype,"view",2);V([c()],L.prototype,"phase",2);V([c()],L.prototype,"busy",2);V([c()],L.prototype,"result",2);V([c()],L.prototype,"error",2);L=V([K("notify-whatsapp-section")],L);var Wt=Object.defineProperty,Qt=Object.getOwnPropertyDescriptor,ts=(s,e,t,a)=>{for(var i=a>1?void 0:a?Qt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Wt(e,t,i),i};let F=class extends Q{constructor(){super(...arguments),this.mine=null,this.failed=null,this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}reload(){this.load()}async load(){try{this.mine=await U().mine(),this.failed=null}catch(s){const e=s instanceof B&&[403,404].includes(s.status);e&&(this.mine=null),this.failed=e?null:s}}async set(s){this.busy=!0,this.error="";try{this.mine=await U().setOptIn(s,s?this.mine?.confirm??null:null),this.failed=null}catch(e){this.error=e instanceof B?e.body.user_message||e.code:u("error"),e instanceof B&&e.code==="number_changed"&&this.load()}finally{this.busy=!1}}render(){const s=R.mineState(this.mine),e=es()==="he"||es()==="ar"?"rtl":"ltr",t=this.failed?lt({error:this.failed,retry:()=>this.load()}):m;if(s==="hidden")return this.failed?r`<div class="box" dir=${e}><h3>${h("chat")}${u("mine_title")}</h3>${t}</div>`:m;const a=this.mine,i=s==="on"?r`<span class="tag ok" data-wa-mine-status="on">${h("check")}${u("mine_on")}</span>`:s==="changed"?r`<span class="tag bad" data-wa-mine-status="changed">${h("warning")}${u("mine_changed")}</span>`:s==="declined"?r`<span class="tag" data-wa-mine-status="declined">${u("mine_declined")}</span>`:s==="none"?r`<span class="tag" data-wa-mine-status="none">${u("mine_none")}</span>`:r`<span class="tag" data-wa-mine-status="off">${u("mine_off")}</span>`;return r`<div class="box" data-wa-mine data-wa-mine-state=${s} dir=${e}>
      <h3>${h("chat")}${u("mine_title")}</h3>
      <p class="sub">${u("mine_sub")}</p>
      ${t}
      ${a.has_number?r`<div class="row"><b>${u("mine_number")}</b><span class="n" data-wa-mine-number>${a.masked}</span><small>${u(a.source==="profile"?"mine_src_profile":"mine_src_directory")}</small></div>`:m}
      <div class="row"><b>${u("mine_status")}</b>${i}</div>
      ${s==="off"||s==="changed"?r`<div class="acts"><button type="button" class="btn primary sm" data-wa-mine-confirm ?disabled=${this.busy} @click=${()=>void this.set(!0)}>${h("check")}${u("mine_confirm")}</button></div>`:m}
      ${R.canStop(a)?r`<div class="acts"><button type="button" class="btn quiet sm" data-wa-mine-stop ?disabled=${this.busy} @click=${()=>void this.set(!1)}>${u("mine_stop")}</button></div>`:m}
      ${this.error?r`<div class="warn" role="alert" data-wa-mine-error>${this.error}</div>`:m}
    </div>`}};F.styles=[ks,_s,zs,W`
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
    `];ts([c()],F.prototype,"mine",2);ts([c()],F.prototype,"failed",2);ts([c()],F.prototype,"busy",2);ts([c()],F.prototype,"error",2);F=ts([K("notify-whatsapp-mine")],F);var Kt=Object.defineProperty,Vt=Object.getOwnPropertyDescriptor,q=(s,e,t,a)=>{for(var i=a>1?void 0:a?Vt(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&Kt(e,t,i),i};const Yt={managers:d("מנהלים"),users:d("אנשים")},Gt=[{id:"shift",name:d("המשמרת")},{id:"backup",name:d("הגיבוי")},{id:"managers",name:d("מנהלי ההתראות")},{id:"users",name:d("משתמשים נבחרים")}];let O=class extends Q{constructor(){super(...arguments),this.data=null,this.rows=[],this.view="teams",this.small=window.matchMedia("(max-width: 47.9375em)"),this.team="",this.shown="steps",this.choosing=null,this.error="",this.message="",this.none=!1,this.barred=!1,this.queue=Promise.resolve(),this.waiting=0,this.lastSteps=0,this.refused=0,this.timer=0,this.asked=!1,this.seen=()=>void this.refresh(),this.refresh=async()=>{if(!(document.visibilityState!=="visible"||!this.data||this.waiting||this.choosing))try{const s=await cs.steps();!this.waiting&&!this.choosing&&this.take(s)}catch{}}}connectedCallback(){super.connectedCallback(),this.off=xe(()=>this.start()),this.start(),this.timer=window.setInterval(()=>void this.refresh(),6e4),document.addEventListener("visibilitychange",this.seen)}disconnectedCallback(){this.off?.(),window.clearInterval(this.timer),document.removeEventListener("visibilitychange",this.seen),super.disconnectedCallback()}start(){if(!ps()?.enabled||this.asked){this.requestUpdate();return}this.asked=!0,this.load()}take(s){this.data=s,this.rows=s.steps.map(e=>({after:e.after,to:e.to,users:e.users})),this.error=""}async load(){try{this.take(await cs.steps())}catch(s){s instanceof B&&s.status===404?this.none=!0:s instanceof B&&s.status===403?this.barred=!0:this.error=Ls(s)}}save(s){this.message="",this.waiting+=1;const e=s.steps?++this.lastSteps:0,t=this.refused;this.queue=this.queue.then(async()=>{const a=this.data;try{if(!a||t!==this.refused||s.steps&&e!==this.lastSteps)return;const{steps:i,...l}=s,o=await cs.saveSteps({revision:a.revision,...l,...i?{steps:this.rows.map(y=>({after:y.after,to:y.to,users:y.users.map(k=>k.user_id)}))}:{}});this.waiting===1?this.take(o):this.data=o,this.message=d("נשמר")}catch(i){const l=dt(i)?d("מישהו שינה את זה בינתיים. ההגדרות נטענו מחדש, והשינוי שלך לא נשמר."):Ls(i);this.refused+=1,a&&this.take(a),await this.load(),this.message=l}finally{this.waiting-=1}})}set(s,e){this.rows=this.rows.map((t,a)=>a===s?{...t,...e}:t),this.save({steps:!0})}toWhom(s,e){const t=this.rows[s];if(!(!t||t.to===e)){if(e==="users"){this.choosing={step:s,users:[]};return}this.rows=this.rows.map((a,i)=>i===s?{...a,to:e,users:[]}:a.to===e?{...a,to:t.to,users:t.users}:a),this.save({steps:!0})}}stepRow(s,e,t){const[a,i]=t===1?s.ranges.second:s.ranges.third,l=Math.max(a,(this.rows[t-1]?.after??0)+1),o=Math.min(i,(this.rows[t+1]?.after??i+1)-1),y=d("שלב {n}",{n:t+1}),k=t>0&&!s.escalate;return r`<div class="row" data-step=${t}><div class="tx"><strong>${y}</strong>${e.to==="users"?r`<span class="note cut" title=${e.users.map(w=>w.name).join(", ")}>${e.users.map(w=>w.name).join(", ")}</span>`:r`<small>${e.to==="managers"?d('מי שנבחר בחלק "שאר ההתראות"'):t?d("מההתראה, אם איש לא לקח אחריות"):d("ברגע שההתראה מגיעה")}</small>`}</div>
      ${t?r`<need-stepper .value=${e.after} .min=${l} .max=${o} label=${d("דקות עד שלב {n}",{n:t+1})} ?disabled=${k} @value=${w=>this.set(t,{after:w.detail})}></need-stepper><span class="note">${d("דק׳")}</span>`:r`<span class="tag">${d("מיד")}</span>`}
      ${e.to==="users"?r`<sw-button iconOnly size="sm" icon="users" label=${d("בחירת המשתמשים")} ?disabled=${k} data-users @click=${()=>{this.choosing={step:t,users:e.users}}}></sw-button>`:m}
      <sw-field><select aria-label=${d("{s}, אל מי",{s:y})} data-to .value=${e.to} ?disabled=${k} @change=${w=>{const _=w.target,E=_.value;_.value=e.to,this.toWhom(t,E)}}>${Gt.map(w=>r`<option value=${w.id} ?selected=${w.id===e.to}>${this.small.matches&&Yt[w.id]||w.name}</option>`)}</select></sw-field></div>`}names(s){const e=s.people.map(t=>t.name);return e.length>3?d("{n} ועוד {m}",{n:e.slice(0,2).join(", "),m:e.length-2}):e.join(", ")}goesOut(s){const e=s.now.find(o=>o.team.id===this.team)??s.now[0];if(!e)return r`<p class="note">${d("עוד אין צוותים.")}</p>`;const t={shift:d("אין במשמרת מי שאפשר להגיע אליו"),backup:d("אין גיבוי שאפשר להגיע אליו"),managers:d("אין מנהל התראות שאפשר להגיע אליו"),users:d("אי אפשר להגיע למשתמשים שנבחרו")},a={shift:d("במשמרת עכשיו"),backup:d("גיבוי"),managers:d("מנהלי ההתראות"),users:d("משתמשים נבחרים")},i=s.now.length>4?r`<sw-field><select aria-label=${d("צוות")} data-team @change=${o=>{this.team=o.target.value}}>${s.now.map(o=>r`<option value=${o.team.id} ?selected=${o===e}>${o.team.name}</option>`)}</select></sw-field>`:s.now.length>1?r`<sw-segmented size="sm" label=${d("צוות")} value=${e.team.id} data-team .options=${s.now.map(o=>({value:o.team.id,label:o.team.name}))} @change=${o=>{this.team=o.detail.value}}></sw-segmented>`:r`<span class="note">${e.team.name}</span>`,l=!e.covers||e.everyone?[r`<li data-line><time>${Ms(s.zone,s.at)}</time><i class="dot"></i><span class="tx"><strong>${d("כל מי שמקבל אותה היום")}</strong><small>${e.covers?d("אין במשמרת ובגיבוי מי שאפשר להגיע אליו"):d("הצוות הזה לא מקבל התראות כרגע")}</small></span></li>`]:e.steps.filter(o=>!o.off).map(o=>o.skipped?r`<li data-line data-skipped><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${t[o.to]}</strong><small>${d("עוברים מיד לשלב הבא")}</small></span></li>`:r`<li data-line><time>${Ms(s.zone,o.at)}</time><i class="dot"></i><span class="tx"><strong class="cut" dir="auto" title=${o.people.map(y=>y.name).join(", ")}>${this.names(o)}</strong><small>${a[o.to]}</small></span></li>`);return r`<div class="head"><strong class="lbl">${d("כך זה יוצא עכשיו")}</strong>${i}</div>
      <ol>${l}<li data-line data-stop><span class="t">—</span><i class="dot"></i><span class="tx"><strong>${d("לקיחת אחריות")}</strong><small>${d("עוצרת את ההסלמה")}</small></span></li></ol>`}teamsCard(s){return r`<section class="card" data-shift-steps><header><sw-icon name="bell" size="22"></sw-icon><h2>${d("הסלמה")}</h2><span class="note" role="status">${this.message}</span>
        <sw-toggle controlled .checked=${s.escalate} label=${d("הסלמה")} labelHidden data-escalate @change=${e=>this.save({escalate:ke(e)})}></sw-toggle></header>
      <sw-segmented class="parts" block label=${d("הסלמה")} value=${this.shown} data-part .options=${[{value:"steps",label:d("השלבים")},{value:"now",label:d("כך זה יוצא עכשיו")}]} @change=${e=>{this.shown=e.detail.value}}></sw-segmented>
      <div class="two" data-shown=${this.shown}><div class="steps">
        <div class="row"><div class="tx"><strong>${d("אילו התראות")}</strong></div><sw-segmented size="sm" label=${d("אילו התראות")} value=${s.severities} data-severities .options=${[{value:"critical",label:d("רק קריטיות")},{value:"alert",label:d("גם חשובות")}]}
          @change=${e=>this.save({severities:e.detail.value})}></sw-segmented></div>
        ${this.rows.map((e,t)=>this.stepRow(s,e,t))}
        <div class="row" data-locked><div class="tx"><strong>${d("אין למי לשלוח")}</strong><small>${d("אין אף אחד בשלב, או שאין לו ערוץ שעובד")}</small></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${d("ישר לשלב הבא")}</span></div>
        <div class="row" data-locked><div class="tx"><strong>${d("נעצרת כשלוקחים אחריות")}</strong></div><span class="tag" data-tone="ok"><sw-icon name="lock" size="14"></sw-icon>${d("תמיד")}</span></div></div>
      <div class="now" data-now>${this.goesOut(s)}${ps()?.tabs.includes("board")?r`<a href="#/shift/board"><sw-icon name="calendar" size="18"></sw-icon>${d("לוח המשמרות")}</a>`:m}</div></div></section>`}users(){const s=this.choosing;if(!s)return m;const e=()=>{this.choosing=null};return r`<sw-dialog open heading=${d("משתמשים נבחרים")} subheading=${d("שלב {n}",{n:s.step+1})} @close=${e}><div class="form">
        <shift-user-pick pick="step-user" label=${d("הוספת משתמש")} none=${d("לבחור")} .without=${s.users.map(t=>t.user_id)} @pick=${t=>{const a=t.detail;a&&(this.choosing={...s,users:[...s.users,{user_id:a.user_id,name:a.name}]})}}></shift-user-pick>
        <div class="chosen">${s.users.map(t=>r`<sw-button size="sm" icon="close" label=${d("הסרה של {n}",{n:t.name})} @click=${()=>{this.choosing={...s,users:s.users.filter(a=>a!==t)}}}>${t.name}</sw-button>`)}</div>
        ${s.users.length?m:r`<p class="note">${d("צריך לבחור לפחות משתמש אחד.")}</p>`}</div>
      <sw-button slot="footer" @click=${e}>${d("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" ?disabled=${!s.users.length} data-users-save @click=${()=>{e(),this.set(s.step,{to:"users",users:s.users})}}>${d("שמירה")}</sw-button></sw-dialog>`}render(){const s=ps(),e=this.data;if(this.none||!s?.enabled||e&&!e.now.length)return r`<slot></slot>`;if(this.barred)return r`<p class="which note" data-barred>${d("התראה של צוות עוברת בשלבים משלה, ולא לפי הכרטיס הזה. רואה ומשנה אותם מי שמנהל את ההתראות בכל האתר.")}</p><slot></slot>`;const t=r`<div class="which"><sw-segmented block label=${d("אילו התראות")} value=${this.view} data-which .options=${[{value:"teams",label:d("התראות של צוות")},{value:"rest",label:d("שאר ההתראות")}]}
      @change=${a=>{this.view=a.detail.value}}></sw-segmented></div>`;return r`${t}${this.view==="rest"?r`<slot></slot>`:e?this.teamsCard(e):this.error?r`<sw-state-panel state="error" heading=${d("ההגדרות לא נטענו")} hint=${this.error} actionLabel=${d("ניסיון נוסף")} @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:r`<div class="sk" role="status" aria-busy="true" aria-label=${d("הסלמה")}></div>`}${this.users()}`}};O.styles=[ct,W`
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
  `];q([c()],O.prototype,"data",2);q([c()],O.prototype,"rows",2);q([c()],O.prototype,"view",2);q([c()],O.prototype,"team",2);q([c()],O.prototype,"shown",2);q([c()],O.prototype,"choosing",2);q([c()],O.prototype,"error",2);q([c()],O.prototype,"message",2);q([c()],O.prototype,"none",2);q([c()],O.prototype,"barred",2);O=q([K("shift-escalation")],O);const Jt=["push","all"],j={enabled:"quiet.windows.enabled",default_minutes:"quiet.windows.default_minutes",max_minutes:"quiet.windows.max_minutes",mute_alerts:"quiet.windows.mute_alerts",channels:"quiet.windows.channels"},T=[5,720],rs={enabled:!1,default_minutes:120,max_minutes:240,mute_alerts:!1,channels:"push"},Ds=(s,e)=>{const t=typeof s=="string"&&/^\d+$/.test(s)?Number(s):NaN;return Number.isInteger(t)&&t>=T[0]&&t<=T[1]?t:e};function js(s){const e=s??{};return{enabled:e[j.enabled]==="on",default_minutes:Ds(e[j.default_minutes],rs.default_minutes),max_minutes:Ds(e[j.max_minutes],rs.max_minutes),mute_alerts:e[j.mute_alerts]==="on",channels:e[j.channels]==="all"?"all":"push"}}const ws=(s,e)=>{const t=e[s];return typeof t=="boolean"?t?"on":"off":String(t)};function Bs(s,e){const t={};for(const a of Object.keys(j))ws(a,s)!==ws(a,e)&&(t[j[a]]=ws(a,e));return t}function fs(s){const e=t=>Number.isInteger(t)&&t>=T[0]&&t<=T[1];return!e(s.default_minutes)||!e(s.max_minutes)?"range":s.default_minutes>s.max_minutes?"default_over_max":null}const Zt=(s,e)=>s.enabled&&!e.enabled,Xt=()=>$s("quiet/settings"),sa=s=>is("quiet/settings",{changes:s,confirmed:!0}),Es={title:"חלון שקט לקומה או לאזור",sub:"כפתור אחד בכותרת הקומה או האזור משהה התראות מידע לזמן קצוב. התראות קריטיות ובטיחות לא מושהות לעולם.",enabled:"חלון שקט",enabledHint:"כבוי כברירת מחדל. כיבוי מסיים מיד כל חלון פתוח.",off:"כבוי",on:"פעיל",defaultMinutes:"משך ברירת מחדל (דקות)",maxMinutes:"משך מרבי (דקות)",minutesHint:"בין {lo} ל־{hi} דקות",muteAlerts:"להשהות גם התראות חשובות",muteAlertsHint:"כבוי: רק התראות מידע מושהות",channels:"ערוצים שהחלון משהה",channelsHint:'פוש בלבד: הדחיפה לטלפון ולדפדפן מושהית; דוא"ל, WhatsApp והכרזות נשלחים כרגיל. מרכז ההתראות שומר הכל בכל מקרה.',ch_push:"פוש בלבד",ch_all:"כל הערוצים",save:"שמור",saved:"ההגדרות נשמרו",readOnly:"שינוי ההגדרות דורש הרשאת מנהל מערכת.",demo:"נתוני הדגמה: ההגדרות נשמרות רק מול השרת.",errRange:"משך בין {lo} ל־{hi} דקות",errOverMax:"משך ברירת המחדל גדול מהמשך המרבי",confirmTitle:"לשמור את הגדרות חלון השקט?",confirmBody:"השינוי חל מיד על כל הקומות והאזורים.",confirmEnds:"כיבוי החלון מסיים עכשיו כל חלון שקט פתוח.",confirmGo:"שמור",cancel:"ביטול",loadError:"הגדרות חלון השקט לא נטענו"},Js=os("en","i18n/quiet-windows","en"),ea={he:Es,en:Js};function ta(){return Qs(["en"])}function f(s,e,t=ta()){const a=ea[t][s]??Es[s]??s;return Ws(a,e)}Fs("i18n/quiet-windows",{he:Es,en:Js});var aa=Object.defineProperty,ia=Object.getOwnPropertyDescriptor,H=(s,e,t,a)=>{for(var i=a>1?void 0:a?ia(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&aa(e,t,i),i};let A=class extends Q{constructor(){super(...arguments),this.saved=rs,this.draft=rs,this.loaded=!1,this.busy=!1,this.asking=!1,this.message="",this.error=""}connectedCallback(){if(super.connectedCallback(),!S()){this.loaded=!0;return}Xt().then(s=>this.adopt(js(s.settings))).catch(s=>{this.loaded=!0,this.error=`${f("loadError")}: ${ss(s)}`})}adopt(s){this.saved=s,this.draft={...s},this.loaded=!0}get editable(){return S()&&Ks("system.configure")&&this.loaded}set(s){this.draft={...this.draft,...s},this.message="",this.error=""}problemText(){const s=fs(this.draft);return s==="range"?f("errRange",{lo:T[0],hi:T[1]}):s==="default_over_max"?f("errOverMax"):""}async save(){this.asking=!1;const s=Bs(this.saved,this.draft);if(!(!Object.keys(s).length||fs(this.draft))){this.busy=!0,this.error="";try{const e=await sa(s);this.adopt(js(e.settings)),this.message=f("saved")}catch(e){this.error=ss(e)}finally{this.busy=!1}}}seg(s,e,t,a,i){const l=this.draft[s];return r`<sw-segmented label=${a} data-qw-seg=${s} value=${String(l)} ?disabled=${i}
      @change=${o=>{const y=e.find(k=>String(k)===o.detail.value);y!==void 0&&this.set({[s]:y})}}
      .options=${e.map(o=>({value:String(o),label:t(o),attrs:{"data-v":String(o)}}))}></sw-segmented>`}minutes(s,e){return r`<sw-field class="ctl"><input type="number" inputmode="numeric" min=${T[0]} max=${T[1]} step="5" data-ltr data-qw-minutes=${s}
      aria-invalid=${String(!!fs(this.draft))} .value=${String(this.draft[s])} ?disabled=${e}
      @change=${t=>this.set({[s]:Number(t.target.value)})} /></sw-field>`}render(){const s=!this.editable||this.busy,e=this.draft,t=o=>f(o?"on":"off"),a=Object.keys(Bs(this.saved,e)).length>0,i=this.problemText(),l=f("minutesHint",{lo:T[0],hi:T[1]});return r`<div class="card" data-quiet-windows-card>
      <p class="sub">${f("sub")}</p>
      <div class="set-col">
        <div class="row" data-qw-row="enabled"><span class="lbl">${f("enabled")}<span class="muted">${f("enabledHint")}</span></span>${this.seg("enabled",[!1,!0],t,f("enabled"),s)}</div>
        <div class="row" data-qw-row="default"><span class="lbl">${f("defaultMinutes")}<span class="muted">${l}</span></span>${this.minutes("default_minutes",s)}</div>
        <div class="row" data-qw-row="max"><span class="lbl">${f("maxMinutes")}<span class="muted">${l}</span></span>${this.minutes("max_minutes",s)}</div>
        <div class="row" data-qw-row="mute-alerts"><span class="lbl">${f("muteAlerts")}<span class="muted">${f("muteAlertsHint")}</span></span>${this.seg("mute_alerts",[!1,!0],t,f("muteAlerts"),s)}</div>
        <div class="row" data-qw-row="channels"><span class="lbl">${f("channels")}<span class="muted">${f("channelsHint")}</span></span>${this.seg("channels",Jt,o=>f(o==="all"?"ch_all":"ch_push"),f("channels"),s)}</div>
      </div>
      ${i?r`<div class="err" role="alert" data-qw-problem>${i}</div>`:m}
      ${this.editable?r`<div class="foot sticky" data-qw-foot>
            <sw-button variant="primary" size="sm" icon="check" data-qw-save ?disabled=${!a||!!i||this.busy} @click=${()=>this.asking=!0}>${f("save")}</sw-button>
            ${this.message?r`<span class="ok" role="status" data-qw-message>${this.message}</span>`:m}
            ${this.error?r`<span class="err" role="alert" data-qw-error>${this.error}</span>`:m}
          </div>`:r`<div class="muted" data-qw-readonly>${this.error||f(S()?"readOnly":"demo")}</div>`}
      <sw-dialog ?open=${this.asking} heading=${f("confirmTitle")} @close=${()=>this.asking=!1} data-qw-confirm>
        <p>${f("confirmBody")}</p>
        ${Zt(this.saved,e)?r`<p class="err" data-qw-confirm-ends>${f("confirmEnds")}</p>`:m}
        <sw-button slot="footer" @click=${()=>this.asking=!1}>${f("cancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-qw-confirm-go @click=${()=>void this.save()}>${f("confirmGo")}</sw-button>
      </sw-dialog>
    </div>`}};A.styles=[Tt,W`
    :host { display: block; }
    .card { display: grid; gap: 0; }
    .sub { margin: 0 0 10px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .ctl input { inline-size: 100%; }
    .foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-start: 12px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
  `];H([c()],A.prototype,"saved",2);H([c()],A.prototype,"draft",2);H([c()],A.prototype,"loaded",2);H([c()],A.prototype,"busy",2);H([c()],A.prototype,"asking",2);H([c()],A.prototype,"message",2);H([c()],A.prototype,"error",2);A=H([K("system-quiet-windows")],A);var na=Object.defineProperty,ra=Object.getOwnPropertyDescriptor,$=(s,e,t,a)=>{for(var i=a>1?void 0:a?ra(e,t):e,l=s.length-1,o;l>=0;l--)(o=s[l])&&(i=(a?o(e,t,i):o(i))||i);return a&&i&&na(e,t,i),i};const P=[{id:"sources",label:n("מקורות והרשאות – מה נשלח"),icon:"list"},{id:"quiet",label:n("שעות שקט ומה עובר"),icon:"moon"},{id:"esc",label:n("הסלמה"),icon:"escal"},{id:"lock",label:n("פרטיות מסך נעול"),icon:"lock"},{id:"keep",label:n("שמירה"),icon:"calendar"},{id:"mail",label:n("דואר יוצא"),icon:"mail"},{id:"wa",label:n("וואטסאפ"),icon:"chat"},{id:"chan",label:n("ערוצים"),icon:"phone"},{id:"log",label:n("יומן מסירה וכשלים"),icon:"inbox"}],la=[{id:"u-yoni",name:"יוני"},{id:"u-dana",name:"דנה"},{id:"u-uri",name:"אורי"},{id:"u-roni",name:"רוני"}],gs=["scope","managers","initiator","users"],oa={sent:"ok",failed:"bad",gone:"bad",skipped:void 0,queued:void 0,retry:void 0},da=()=>n("{n} יום",{n:14});let g=class extends Q{constructor(){super(...arguments),this.bubbleSkin=new _e(this),this.section="",this.phase="loading",this.error="",this.settings=null,this.policies=[],this.stats=null,this.log=[],this.titles={},this.users=null,this.devices=0,this.wa=null,this.onlyFailed=!1,this.sec="sources",this.phone=window.matchMedia("(max-width: 1099px)").matches,this.toast=null,this.invalid=null,this.mailForm=null,this.mail={linkBase:"",host:"",port:"587",security:"starttls",user:"",password:"",pwEdit:!0,from:"",recipients:"",waiting:"",byPerson:!0},this.mailBusy=null,this.mailResult=null,this.mailError="",this.mailStale=!1,this.picker=null,this.now=Date.now(),this.clockOffset=0,this.offClock=null,this.tz=void 0,this.rev=1,this.chain=Promise.resolve(),this.toastTimer=0,this.phoneMq=window.matchMedia("(max-width: 1099px)"),this.onMq=()=>this.phone=this.phoneMq.matches,this.nameOf=s=>{if(s==="managers")return n("מנהלי התראות");const e=s.map(t=>this.users?.find(a=>a.id===t)?.name??t);return e.length?e.join(", "):n("משתמשים נבחרים")}}connectedCallback(){super.connectedCallback(),ze(this),this.phoneMq.addEventListener("change",this.onMq),this.load(),this.offClock=Se(()=>this.now=Date.now()+this.clockOffset)}disconnectedCallback(){this.offClock?.(),this.offClock=null,this.phoneMq.removeEventListener("change",this.onMq),window.clearTimeout(this.toastTimer),super.disconnectedCallback()}willUpdate(s){const e=s.has("section")?Is(this.section):null;e&&(this.sec=e)}async load(){this.phase="loading",this.error="";try{if(await Ee.prepare(),S()&&!Ks("notify.manage")){this.phase="user";return}const s=D();let e;try{e=await s.settings()}catch(E){if(Os(E)==="forbidden"){this.phase="user";return}throw E}const[t,a,i,l,o,y,k,w]=await Promise.all([s.policies(),s.stats().catch(()=>null),s.adminDeliveries({limit:200}).catch(()=>[]),s.list({limit:100}).catch(()=>null),this.loadUsers(),this.countDevices(),this.clockAndZone(),U().view().catch(()=>null)]);this.wa=w;const _=this.settings;this.settings=e,this.rev=e.revision,this.policies=t,this.stats=a,this.log=i,this.titles=Object.fromEntries((l?.notifications??[]).map(E=>[E.id,E.title])),this.users=o,this.devices=y,this.now=k.now,this.clockOffset=k.now-Date.now(),this.tz=k.tz,this.mailForm&&_?this.followMail(e):(this.mail=pt(this.mail,_,e),this.standOn(e.email)),this.mailResult=null,this.phase="ready"}catch(s){this.error=J(s),this.phase="error"}}async clockAndZone(){if(S()){const e=await Oe().catch(()=>({}));return{now:Date.now(),tz:typeof e["time.zone"]=="string"?e["time.zone"]:void 0}}const s=await ds(()=>import("./notifications-mock-Bt2Rrahb.js"),__vite__mapDeps([0]),import.meta.url);return{now:s.notifyMock().clock,tz:s.MOCK_TZ}}async loadUsers(){if(!S())return la;try{const{listUsers:s}=await ds(async()=>{const{listUsers:e}=await import("./access-CDLBzZJN.js");return{listUsers:e}},__vite__mapDeps([0]),import.meta.url);return(await s()).users.filter(e=>e.active).map(e=>({id:e.id,name:e.name||e.username}))}catch{return null}}async countDevices(){if(!S())return(await ds(async()=>{const{notifyMock:s}=await import("./notifications-mock-Bt2Rrahb.js");return{notifyMock:s}},__vite__mapDeps([0]),import.meta.url)).notifyMock().registered;try{return(await Us()).subscriptions.length}catch{return 0}}say(s,e=!1){this.toast={text:s,bad:e},window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>this.toast=null,3e3)}enqueue(s){this.chain=this.chain.then(s).catch(()=>{})}async conflict(s){this.say(J(s),!0),await this.load()}patchSettings(s){if(!this.settings)return;this.settings={...this.settings,...s};const e=Ce(Cs(this.settings));this.invalid=e,!e&&this.enqueue(async()=>{if(this.settings)try{const t=await D().saveSettings(Cs(this.settings),this.rev);this.rev=t.revision,this.say(n("נשמר"))}catch(t){await this.conflict(t)}})}patchPolicy(s,e){const t=this.policies.find(i=>i.source===s);if(!t)return;let a;try{a=e(t)}catch(i){this.say(J(i),!0);return}this.policies=this.policies.map(i=>i.source===s?a:i),this.enqueue(async()=>{const i=this.policies.find(l=>l.source===s);if(i)try{const l=await D().savePolicy(s,qe(i),i.revision);this.policies=this.policies.map(o=>o.source===s?{...o,revision:l.revision}:o),this.say(n("נשמר"))}catch(l){await this.conflict(l)}})}setSec(s){const e=Is(s);e&&(this.sec=e)}standOn(s){this.mailForm=new Ct(ht,X(ms({email:s}))),this.mailRev=s.revision}followMail(s){const e=this.mailForm;if(!e)return;bs(e,this.mail);const t=ms(s);e.moved(X(t)),this.mailRev=s.email.revision,this.mail={...vs(e,this.mail),...this.mail.password?{}:{pwEdit:t.pwEdit}}}setMail(s){this.mailStale=!1,this.mail=s,this.mailForm&&bs(this.mailForm,s)}mailMeanwhile(s){const e={host:n("שרת"),port:n("פורט"),security:n("אבטחה"),user:n("משתמש"),from:n("מאת"),recipients:n("נמענים"),waiting:n("כתובות שמחכות לאישור"),link_base:n("כתובת Arx לקישור"),by_person:n("לפי ההרשאות של המשתמש")};return Ot(s,{label:a=>e[a],value:(a,i)=>a==="by_person"?i.by_person?n("כן"):n("לא"):a==="security"?i.security==="none"?n("ללא"):i.security.toUpperCase():a==="recipients"||a==="waiting"?i[a].join(", "):String(i[a]),disabled:this.mailBusy!==null,refused:this.mailStale,chosen:()=>{this.mail=vs(s,this.mail),s.both.length||(this.mailError="")}})}mailBody(){const s=this.mail,e={...X(s),...this.mailRev?{revision:this.mailRev}:{}};return s.pwEdit&&s.password&&(e.password=s.password),ut(e)?null:e}async saveMail(){const s=this.mailForm;if(s?.both.length)return;const e=this.mail,t=this.mailBody();if(!t){this.mailError=hs.email_invalid;return}this.mailError="",this.mailStale=!1,this.mailBusy="save";try{const a=await D().saveEmail(t);this.settings&&(this.settings={...this.settings,email:a}),this.mailResult=null,s&&(bs(s,this.mail),s.saved(X(e),X(ms({email:a}))),this.mail=vs(s,this.mail)),this.mailRev=a.revision,this.mail={...this.mail,password:"",pwEdit:!a.password_set},this.say(n("הגדרות הדואר נשמרו"))}catch(a){if(this.mailError=J(a),Os(a)==="changed_meanwhile"){const i=await D().settings().catch(()=>null);i&&this.settings&&(this.settings={...this.settings,email:i.email},this.followMail(i),this.mailStale=!0)}}finally{this.mailBusy=null}}async testMail(){this.mailBusy="test",this.mailError="";try{this.mailResult=await D().testEmail();const s=await D().settings().catch(()=>null);s&&this.settings&&(this.settings={...this.settings,email:s.email})}catch(s){this.mailResult=null,this.mailError=J(s)}finally{this.mailBusy=null}}openPicker(s){const e=s==="esc"?Array.isArray(this.settings?.escalation.to)?this.settings?.escalation.to:[]:this.policies.find(t=>t.source===s)?.recipients.user_ids??[];this.picker={target:s,selected:[...e]}}savePicker(){const s=this.picker;if(!(!s||!s.selected.length)){if(s.target==="esc")this.patchSettings({escalation:{...this.settings.escalation,to:s.selected}});else{const e=s.selected;this.patchPolicy(s.target,t=>({...t,recipients:{rule:"users",user_ids:e}}))}this.picker=null}}sevSeg(s,e){return r`<span class="sevseg" role="radiogroup" aria-label=${n("חומרה")}>${qs.slice().reverse().map(t=>r`<button type="button" role="radio" aria-checked=${String(e===t)} data-pol-sev=${`${s}:${t}`} style=${`--sev:var(--nt-sev-${t})`} title=${as[t]} @click=${()=>this.patchPolicy(s,a=>mt(a,t))}><i aria-hidden="true"></i>${as[t]}</button>`)}</span>`}whoSel(s){const e=Te.includes(s.source),t=this.settings?Ae(s,this.settings):s.recipients.rule,a=e?t:s.recipients.rule;return r`<sw-field><select class="inp sm" data-pol-who=${s.source} aria-label=${n("מי מקבל")} ?disabled=${e} @change=${i=>{const l=i.target.value;l==="users"?(this.openPicker(s.source),i.target.value=a):this.patchPolicy(s.source,o=>bt(o,l))}}>${(gs.includes(a)?gs:[...gs,a]).map(i=>r`<option value=${i} .selected=${a===i}>${i==="users"&&s.recipients.rule==="users"?`${Ts.users} (${s.recipients.user_ids?.length??0})`:Ts[i]}</option>`)}</select></sw-field>`}chans(s){const e=this.settings,t=Z(s,"webpush",e),a=Z(s,"email",e),i=Z(s,"app",e),l=Z(s,"whatsapp",e,this.wa),o=Z(s,"announce",e),y={email:n('הדוא"ל לא מוגדר'),whatsapp:n("וואטסאפ כבוי")},k=(w,_,E)=>r`<button type="button" class=${Ps({chip:!0,unconf:_.note==="unconfigured"})} aria-pressed=${String(_.on)} data-pol-ch=${`${s.source}:${w}`} title=${_.note==="unconfigured"?y[w]??"":""} @click=${()=>this.patchPolicy(s.source,b=>St(b,w,!_.on))}>${h(E)}${I[w]}</button>`;return r`<span class="chs"><span class="chip lock" title=${n("תמיד")}>${h("inbox")}${I.inbox}</span>${k("webpush",t,"phone")}${k("email",a,"mail")}${k("app",i,"phone")}${k("whatsapp",l,"chat")}${k("announce",o,"horn")}<span class="chip soon" role="img" title=${n("Companion – בקרוב")} aria-label=${n("Companion – בקרוב")}>${h("phone")}</span></span>`}tog(s,e,t,a,i=!1){return r`<sw-toggle .checked=${xs(s)} label=${t} labelHidden ?disabled=${i} data-tog=${e} @change=${ys(s,a)}></sw-toggle>`}polToggle(s){return r`<sw-toggle .checked=${xs(s.enabled)} label=${n("פעיל")} labelHidden data-pol-on=${s.source} @change=${ys(s.enabled,()=>this.patchPolicy(s.source,e=>({...e,enabled:!e.enabled})))}></sw-toggle>`}renderSources(){const s=Pe("nvr")?this.policies:this.policies.filter(b=>!Re(b.source)),e=vt(s,[...Rs,...Ze,...Xe,...st,...et,...tt,...at,...it]),t=new Set(e.flatMap(b=>b.rows.map(v=>v.policy.source))),a=s.filter(b=>!t.has(b.source)),i=(b,v)=>a.filter(x=>!!x.locked===v&&(e.find(Zs=>Zs.category===x.category)??e[e.length-1])===b),l=b=>i(b,!1),o=r`<span class="locked">${h("lock")}${n("תמיד פעילה. אי אפשר לכבות אותה או לשנות מי מקבל.")}</span>`,y=b=>r`<shift-ring-mark key=${b.source} name=${b.label??b.source}></shift-ring-mark>`,k=s.length,w=b=>b==="rule.alert"||Rs.find(v=>v.key===b)?.rulesOnly===!0,_=this.settings;let E;return this.phone?E=r`<div class="scards">${e.map(b=>r`${b.rows.map(({info:v,policy:x})=>r`<section class="glass scard ${x.enabled?"":"off"}" data-pol-row=${x.source}>
        <div class="top"><span class="nm"><span class="ring">${h(v.icon)}</span></span><b>${v.label}</b>${this.polToggle(x)}</div>
        <div class="ln"><small>${n("חומרה")}</small>${w(x.source)?r`<span class="tag">${n("לפי החוק")}</span>`:this.sevSeg(x.source,x.severity)}</div>
        <div class="ln"><small>${n("מי מקבל")}</small>${this.whoSel(x)}</div>
        <shift-ring-mark key=${x.source} name=${v.label}></shift-ring-mark>
        <div class="ln"><small>${n("ערוצים")}</small>${this.chans(x)}</div></section>`)}${l(b).map(v=>r`<section class="glass scard mark" data-mark-row=${v.source}>
        <div class="top"><span class="nm"><span class="ring">${h(b.icon)}</span></span><b>${v.label??v.source}</b></div>${y(v)}</section>`)}${i(b,!0).map(v=>r`<section class="glass scard fixed" data-lock-row=${v.source}>
        <div class="top"><span class="nm"><span class="ring">${h(b.icon)}</span></span><b>${v.label??v.source}</b></div>${o}</section>`)}`)}</div>`:E=r`<div class="mxw"><table class="mx"><colgroup><col style="width:18%"><col style="width:6%"><col style="width:22%"><col style="width:16%"><col></colgroup>
        <thead><tr><th>${n("מקור")}</th><th class="c">${n("פעיל")}</th><th>${n("חומרה")}</th><th>${n("מי מקבל")}</th><th>${n("ערוצים")}</th></tr></thead>
        <tbody>${e.map(b=>r`<tr class="cat"><td colspan="5">${h(b.icon)}${b.label}</td></tr>${b.rows.map(({info:v,policy:x})=>r`<tr class=${x.enabled?"":"off"} data-pol-row=${x.source}>
          <td class="keep"><span class="nm"><span class="ring">${h(v.icon)}</span><b>${v.label}</b></span></td>
          <td class="c keep">${this.polToggle(x)}</td>
          <td>${w(x.source)?r`<span class="tag">${n("לפי החוק")}</span>`:this.sevSeg(x.source,x.severity)}</td>
          <td>${this.whoSel(x)}<shift-ring-mark key=${x.source} name=${v.label}></shift-ring-mark></td><td>${this.chans(x)}</td></tr>`)}${l(b).map(v=>r`<tr class="mark" data-mark-row=${v.source}>
          <td colspan="2"><span class="nm"><span class="ring">${h(b.icon)}</span><b>${v.label??v.source}</b></span></td><td colspan="3">${y(v)}</td></tr>`)}${i(b,!0).map(v=>r`<tr class="fixed" data-lock-row=${v.source}>
          <td colspan="2"><span class="nm"><span class="ring">${h(b.icon)}</span><b>${v.label??v.source}</b></span></td><td colspan="3">${o}</td></tr>`)}`)}</tbody></table></div>`,r`<section class="glass sec" data-set-section="sources" id="sec-sources"><header><h2>${h("list")}${P[0].label}</h2><div class="sp"><span class="tag soon">${h("phone")}${n("Companion – בקרוב")}</span><span class="tag" data-pol-count>${n("{n} מתוך {total} פעילים",{n:wt(this.policies),total:k})}</span></div></header>
      <div class="frow"><div class="l"><b>${n("כשל בתזמון או באוטומציה מגיע אל")}</b></div><div class="r"><sw-segmented size="sm" label=${n("כשל בתזמון או באוטומציה")} value=${_.failures_audience} @change=${b=>this.patchSettings({failures_audience:b.detail.value})}
        .options=${Le.map(b=>({value:b,label:b==="admins"?n("מנהלים"):n("כל מי שרואה"),attrs:{"data-failures-audience":b}}))}></sw-segmented></div></div>
      ${E}</section>`}renderQuiet(){const s=this.settings,e=s.quiet,t=!e.enabled;return r`<section class="glass sec" data-set-section="quiet" id="sec-quiet"><header><h2>${h("moon")}${P[1].label}</h2><div class="sp">${this.tog(e.enabled,"quiet-on",n("שעות שקט"),()=>this.patchSettings({quiet:{...e,enabled:!e.enabled}}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("שעות")}</b></div><div class="r"><input class="inp sm ltr" type="time" lang=${ns()} data-quiet-from aria-label=${n("מהשעה")} style="inline-size:112px" .value=${e.from} ?disabled=${t} @change=${a=>this.setTime("from",a.target.value)} /><span>${n("עד")}</span><input class="inp sm ltr" type="time" lang=${ns()} data-quiet-to aria-label=${n("עד השעה")} style="inline-size:112px" .value=${e.to} ?disabled=${t} @change=${a=>this.setTime("to",a.target.value)} /></div></div>
      ${this.invalid==="quiet_invalid"?r`<div class="errline" data-set-error>${hs.quiet_invalid}</div>`:m}
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("ימים")}</b></div><div class="r"><div class="days" role="group" aria-label=${n("ימים")}>${Me.map(a=>r`<button type="button" aria-pressed=${String(e.days.includes(a))} data-quiet-day=${a} ?disabled=${t} @click=${()=>this.patchSettings({quiet:{...e,days:ft(e.days,a)}})}>${Ie[a]}</button>`)}</div></div></div>
      <div class="frow ${t?"dis":""}" style="align-items:flex-start"><div class="l"><b>${n("מה עובר בשעות שקט")}</b></div></div>
      <table class="qmx ${t?"dis":""}"><thead><tr><th>${n("חומרה")}</th><th>${I.webpush}</th><th>${I.email}</th><th>${I.whatsapp}</th><th>Companion</th></tr></thead><tbody>${qs.slice().reverse().map(a=>r`<tr><td><span class="sv" style=${`--sev:var(--nt-sev-${a})`}><i></i>${as[a]}</span></td>
        ${["webpush","email","whatsapp"].map(i=>r`<td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[a][i]??!1)} aria-label=${`${as[a]} · ${I[i]}`} data-pass=${`${a}:${i}`} ?disabled=${t} @click=${()=>this.patchSettings({pass_through:gt(s.pass_through,a,i)})}>${h("check")}</button></td>`)}
        <td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[a].ha_mobile)} aria-label=${n("Companion – בקרוב")} disabled>${h("check")}</button></td></tr>`)}</tbody></table></section>
      <section class="glass sec" data-set-section="quiet-windows" id="sec-quiet-windows"><header><h2>${h("moon")}${f("title")}</h2></header><system-quiet-windows></system-quiet-windows></section>`}setTime(s,e){!this.settings||!Number.isFinite(Ne(e))||this.patchSettings({quiet:{...this.settings.quiet,[s]:e}})}renderEsc(){const e=this.settings.escalation,t=!e.enabled,a=e.to!=="managers",i=o=>this.patchSettings({escalation:{...e,...o}}),l=$t(e,842,this.nameOf);return r`<shift-escalation><section class="glass sec" data-set-section="esc" id="sec-esc"><header><h2>${h("escal")}${P[2].label}</h2><div class="sp">${this.tog(e.enabled,"esc-on",n("הסלמה"),()=>i({enabled:!e.enabled}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("אחרי")}</b><small>${n("קריטי בלי אישור")}</small></div><div class="r"><span class="stp"><button type="button" data-esc-step="-1" aria-label=${n("פחות")} @click=${()=>this.patchSettings({escalation:Ns(e,-1)})}>${h("minus")}</button><span class="vv" data-esc-min><span class="n">${e.after_min}</span><small>${n("דק׳")}</small></span><button type="button" data-esc-step="1" aria-label=${n("יותר")} @click=${()=>this.patchSettings({escalation:Ns(e,1)})}>${h("plus")}</button></span></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("שלבים")}</b></div><div class="r"><sw-segmented size="sm" label=${n("שלבים")} value=${String(e.steps)} @change=${o=>i({steps:Number(o.detail.value)})}
        .options=${[1,2,3].map(o=>({value:String(o),label:String(o),attrs:{"data-esc-steps":String(o)}}))}></sw-segmented></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("אל")}</b></div><div class="r"><sw-segmented size="sm" label=${n("אל")} value=${a?"users":"managers"} @change=${o=>o.detail.value==="users"?this.openPicker("esc"):i({to:"managers"})}
        .options=${[{value:"managers",label:n("מנהלי התראות"),attrs:{"data-esc-to":"managers"}},{value:"users",label:n("משתמשים נבחרים"),attrs:{"data-esc-to":"users"}}]}></sw-segmented>${a?r`<span class="tag" data-esc-names>${this.nameOf(e.to)}</span>`:m}</div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${n("נעצרת באישור")}</b></div><div class="r"><span class="tag ok">${h("lock")}${n("תמיד")}</span></div></div>
      ${this.invalid==="escalation_invalid"?r`<div class="errline" data-set-error>${hs.escalation_invalid}</div>`:m}
      <div class="escprev ${t?"dis":""}" data-esc-preview><div class="tl">${l.map(o=>r`<div class="ev ${o.kind}"><span class="t">${o.clock}</span><span class="d"><i></i></span><span class="b"><b>${o.title}</b><small>${o.sub}</small></span></div>`)}</div></div></section></shift-escalation>`}lockPhone(s,e){const t=yt(s,this.tz);return r`<div class=${Ps({lphone:!0,sel:e})} data-lock-phone=${s} data-lock-selected=${String(e)}><span class="notch"></span><span class="llabel">${h("lock")}${As[s]}</span>
      <div class="ltime n">14:10</div><div class="ldate">${n("יום רביעי, 1 באוקטובר")}</div>
      <div class="lcards">${(s==="generic"?t.slice(0,1):t).map(a=>r`<div class="pushcard" data-push-card><div class="ph"><span class="app">S</span>Arx<span class="ago">${a.ago}</span></div><b>${a.title}</b><p>${a.body}</p>
        <div class="acts">${a.actions.map(i=>r`<span class=${i.id==="open_door"?"door":""}>${h(i.id==="open"?"open":i.id==="ack"?"checkAll":i.id==="snooze"?"snooze":"doorOpen")}${i.label}</span>`)}</div></div>`)}</div></div>`}renderLock(){const s=this.settings;return r`<section class="glass sec" data-set-section="lock" id="sec-lock"><header><h2>${h("lock")}${P[3].label}</h2></header>
      <div class="frow"><div class="l"><b>${n("רמת פירוט")}</b></div><div class="r"><sw-segmented label=${n("רמת פירוט")} value=${s.lockscreen} @change=${e=>this.patchSettings({lockscreen:e.detail.value})}
        .options=${He.map(e=>({value:e,label:As[e],attrs:{"data-lock-level":e}}))}></sw-segmented></div></div>
      <div class="lockrow" data-lock-preview>${["generic","type_place","full"].map(e=>this.lockPhone(e,s.lockscreen===e))}</div>
      <div class="frow dis"><div class="l"><b>${n("תמונה מהמצלמה בהתראה")}</b><small>${n("התמונה נפתחת רק בתוך Arx")}</small></div><div class="r"><span class="tag soon">${n("בקרוב")}</span>${this.tog(!1,"image-in-push",n("תמונה בהתראה"),()=>{},!0)}</div></div>
      <div class="frow dis"><div class="l"><b>${n('צליל קריטי שעוקף "נא לא להפריע"')}</b><small>${n("בטיחות בלבד · טלפוני Companion")}</small></div><div class="r"><span class="tag soon">${n("בקרוב")}</span>${this.tog(s.companion.critical_sound_safety,"critical-sound",n("צליל קריטי"),()=>{},!0)}</div></div></section>`}renderKeep(){const s=this.settings;return r`<section class="glass sec" data-set-section="keep" id="sec-keep"><header><h2>${h("calendar")}${P[4].label}</h2></header>
      <div class="frow"><div class="l"><b>${n("התראות")}</b></div><div class="r"><sw-segmented size="sm" label=${n("שמירת התראות")} value=${String(s.retention_days)} @change=${e=>this.patchSettings({retention_days:Number(e.detail.value)})}
        .options=${De.map(e=>({value:String(e),label:String(e),attrs:{"data-keep":String(e)}}))}></sw-segmented><span>${n("ימים")}</span></div></div>
      <div class="frow"><div class="l"><b>${n("יומן מסירה")}</b></div><div class="r"><span class="tag">${je(s.deliveries_retention_days,n("ימים"),e=>r`<span class="n">${e}</span>`)}</span></div></div></section>`}renderMail(){const s=this.settings,e=this.mail,t=s.email,a=l=>this.setMail({...this.mail,...l}),i=this.mailResult?this.mailResult.ok?r`<span class="tag ok" data-mail-result="ok">${h("check")}${Hs(this.mailResult)}</span>`:r`<span class="tag bad" data-mail-result="bad">${h("warning")}${Hs(this.mailResult)}</span>`:t.last_test?r`<span class="tag ${t.last_test.ok?"ok":"bad"}" data-mail-last>${h(t.last_test.ok?"check":"warning")}${t.last_test.ok?`${n("נבדק {time}",{time:Be(t.last_test.at,this.tz)})} · ${n("תקין")}`:`${n("הבדיקה נכשלה")} · ${t.last_test.detail}`}</span>`:r`<span class="tag" data-mail-last>${t.configured?n("לא נבדק"):n("לא מוגדר")}</span>`;return r`<section class="glass sec" data-set-section="mail" id="sec-mail"><header><h2>${h("mail")}${P[5].label}</h2><div class="sp">${i}</div></header>
      ${this.mailForm?this.mailMeanwhile(this.mailForm):m}
      <div class="fgrid">
        <label>${n("שרת")}<input class="inp ltr" data-mail-host .value=${e.host} @input=${l=>a({host:l.target.value})} /></label>
        <label>${n("פורט")}<input class="inp ltr" inputmode="numeric" data-mail-port .value=${e.port} @input=${l=>a({port:l.target.value})} /></label>
        <label>${n("אבטחה")}<sw-field><select class="inp" data-mail-security @change=${l=>a({security:l.target.value})}>${["starttls","tls","none"].map(l=>r`<option value=${l} .selected=${e.security===l}>${l==="none"?n("ללא"):l==="tls"?"TLS":"STARTTLS"}</option>`)}</select></sw-field></label>
        <label>${n("משתמש")}<input class="inp ltr" data-mail-user .value=${e.user} @input=${l=>a({user:l.target.value})} /></label>
        <label>${n("סיסמה")}<span style="display:flex;gap:8px"><input class="inp ltr" type="password" autocomplete="new-password" data-mail-password style="flex:1" .value=${e.pwEdit?e.password:"••••••••••"} ?readonly=${!e.pwEdit} @input=${l=>a({password:l.target.value})} />${t.password_set&&!e.pwEdit?r`<button type="button" class="btn quiet sm" data-mail-pw-change @click=${()=>a({pwEdit:!0,password:""})}>${n("החלפה")}</button>`:m}</span></label>
        <label>${n("מאת")}<input class="inp ltr" data-mail-from .value=${e.from} @input=${l=>a({from:l.target.value})} /></label>
        <div class="w2"><label>${n("נמענים")}<input class="inp ltr" data-mail-recipients aria-describedby="mail-recipients-note" .value=${e.recipients} @input=${l=>a({recipients:l.target.value})} /></label><small id="mail-recipients-note" data-mail-recipients-note>${xt(e,t).map(l=>r`<div>${l}</div>`)}</small></div>
        <label class="w2">${n("כתובת Arx לקישור")}<input class="inp ltr" data-mail-linkbase placeholder="https://" .value=${e.linkBase} @input=${l=>a({linkBase:l.target.value})} /></label>
      </div>
      ${Ue(e.waiting).map(l=>this.renderMailWaiting(l))}
      <div class="frow"><div class="l"><b>${n("לפי ההרשאות של המשתמש")}</b><small>${n("כתובת של משתמש ב־Arx מקבלת רק התראות שפתוחות לו")}</small></div><div class="r">${this.tog(e.byPerson,"mail-by-person",n("לפי ההרשאות של המשתמש"),()=>a({byPerson:!e.byPerson}))}</div></div>
      ${this.mailError?r`<div class="errline" data-mail-error role="alert">${this.mailError}</div>`:m}
      <div class="frow mailfoot"><button type="button" class="btn quiet" data-mail-test ?disabled=${this.mailBusy!==null||!t.configured} @click=${()=>void this.testMail()}>${h(this.mailBusy==="test"?"refresh":"send")}${this.mailBusy==="test"?n("שולח…"):n("שליחת בדיקה")}</button><button type="button" class="btn primary" data-mail-save ?disabled=${this.mailBusy!==null||!!this.mailForm?.both.length} @click=${()=>void this.saveMail()}>${n("שמירה")}</button></div></section>`}renderMailWaiting(s){const e=Fe(s),t=a=>{this.setMail(Et(this.mail,s,a)),this.renderRoot.querySelector("[data-mail-recipients]")?.focus()};return r`<div class="frow" data-mail-waiting=${s}><div class="l"><b style="overflow-wrap:anywhere">${e}</b><small>${n("חזרה מהגיבוי ומחכה לאישור. עד אז לא נשלחות אליה התראות.")}</small></div>
      <div class="r"><button type="button" class="btn quiet sm" data-mail-waiting-off aria-label=${n("הסרת הכתובת {address}",{address:e})} @click=${()=>t(!1)}>${n("הסרה")}</button><button type="button" class="btn sm" data-mail-waiting-ok aria-label=${n("אישור הכתובת {address}",{address:e})} @click=${()=>t(!0)}>${n("אישור הכתובת")}</button></div></div>`}renderWa(){return r`<div data-set-section="wa" id="sec-wa"><notify-whatsapp-section section-id="wa-inner" @notify-saved=${s=>{this.say(s.detail.text),U().view().then(e=>this.wa=e).catch(()=>{}),this.renderRoot.querySelectorAll("notify-whatsapp-mine").forEach(e=>e.reload())}}></notify-whatsapp-section></div>`}renderChannels(){const s=this.settings,e=us("webpush",s,this.devices),t=us("email",s,this.devices),a=us("whatsapp",s,this.devices,this.wa?{enabled:this.wa.enabled,mapped:this.wa.account.mapped}:null),i=We(this.policies),l=(o,y)=>r`<span class="tag ${o==="on"||o==="always"?"ok":o==="soon"?"soon":""}">${o==="on"||o==="always"?n("פעיל"):y}</span>`;return r`<section class="glass sec" data-set-section="chan" id="sec-chan"><header><h2>${h("phone")}${P[7].label}</h2></header>
      <div class="frow"><div class="l"><b>${n("מרכז ההתראות במחשב")}</b></div><div class="r"><sw-segmented size="sm" label=${n("מרכז ההתראות במחשב")} value=${s.center_layout} @change=${o=>this.patchSettings({center_layout:o.detail.value})}
        .options=${Qe.map(o=>({value:o,label:Ke[o],attrs:{"data-layout":o}}))}></sw-segmented></div></div>
      <div class="chgrid">
        <div class="chc" data-channel="inbox"><span class="ring">${h("inbox")}</span><b>${n("מרכז ההתראות")}</b><small>${n("פעיל תמיד · לכל המשתמשים")}</small>${l("always","")}</div>
        <div class="chc" data-channel="webpush"><span class="ring">${h("phone")}</span><b>${n("דחיפה (Arx)")}</b><small>${e.state==="on"?n("{n} מכשירים רשומים אצלך",{n:this.devices}):e.text}</small>${l(e.state,e.text)}</div>
        <div class="chc" data-channel="email"><span class="ring">${h("mail")}</span><b>${n('דוא"ל')}</b><small>${t.state==="on"?n("תקלות מערכת וגיבויים"):n("לא מוגדר")}</small>${l(t.state,t.text)}</div>
        <div class="chc" data-channel="app"><span class="ring">${h("phone")}</span><b>${n("אפליקציה לנייד")}</b><small>${n("לפי המכשירים שנרשמו באפליקציה · שעות השקט כמו דחיפה")}</small>${l("on","")}</div>
        <div class="chc soon" data-channel="ha_mobile"><span class="ring">${h("phone")}</span><b>Companion</b><small>${n("טלפונים לפי משתמש")}</small><span class="tag soon">${n("בקרוב")}</span></div>
        <div class="chc" data-channel="whatsapp"><span class="ring">${h("chat")}</span><b>WhatsApp</b><small>${a.text}</small>${l(a.state,a.text)}</div>
        <div class="chc" data-channel="announce"><span class="ring">${h("horn")}</span><b>${I.announce}</b><small>${i.state==="on"?i.text:n("נשמעת ברמקול שנבחר בהגדרות ההכרזות")}</small>${l(i.state,i.text)}</div>
      </div>
      <div class="devbox"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></div></section>`}renderLog(){const s=kt(this.stats),e=_t(this.log,this.onlyFailed),t=zt(this.log);return r`<section class="glass sec" data-set-section="log" id="sec-log"><header><h2>${h("inbox")}${P[8].label}</h2><div class="sp"><span class="tag" data-log-window>${da()}</span><sw-segmented size="sm" label=${n("סינון היומן")} value=${this.onlyFailed?"failed":"all"} @change=${a=>this.onlyFailed=a.detail.value==="failed"}
        .options=${[{value:"all",label:n("הכל"),attrs:{"data-log-filter":"all"}},{value:"failed",label:n("רק כשלים"),count:t||void 0,attrs:{"data-log-filter":"failed"}}]}></sw-segmented></div></header>
      <div class="fails" data-fail-panel>${s.map(a=>r`<div class="fstat ${a.tone}" data-fail-card=${a.channel}><span class="ch">${a.label} · ${n("24 שעות")}</span><b class="n">${a.failed>0?a.failed:a.sent}</b><small>${a.failed>0?n("נכשלו"):n("נשלחו")}${a.skipped?` · ${n("{n} התראות לא נשלחו",{n:a.skipped})}`:""}</small></div>`)}</div>
      <sw-table static-rows data-log-table .columns=${this.logColumns()} .rows=${e}
        .rowAttrs=${a=>({"data-log-row":String(a.id),"data-log-status":String(a.status)})}><div slot="empty" class="lg-empty" data-log-empty>${n("אין רשומות")}</div></sw-table></section>`}logColumns(){const s=t=>Je(t.reason,t.channel)||"—",e=t=>this.titles[t.notification_id]??"—";return[{key:"at",label:n("שעה"),kind:"muted",render:t=>Ve(t.at,this.now,this.tz)},{key:"title",label:n("התראה"),kind:"truncate",cellTitle:e,render:e},{key:"user",label:n("משתמש"),render:t=>t.user_display},{key:"channel",label:n("ערוץ"),render:t=>I[t.channel]},{key:"status",label:n("מצב"),kind:"status",render:t=>r`<span class="chip" data-tone=${oa[t.status]??m}>${Ye[t.status]}</span>`},{key:"reason",label:n("סיבה"),kind:"truncate",cellTitle:s,render:s}]}renderPicker(){const s=this.picker;if(!s)return m;const e=this.users;return r`<sw-dialog open heading=${n("משתמשים נבחרים")} data-user-picker @close=${()=>this.picker=null}>
      ${e&&e.length?r`<div class="pick" role="group">${e.map(t=>r`<button type="button" role="checkbox" aria-checked=${String(s.selected.includes(t.id))} data-pick=${t.id} @click=${()=>this.picker={...s,selected:s.selected.includes(t.id)?s.selected.filter(a=>a!==t.id):[...s.selected,t.id]}}><span class="chk" aria-hidden="true" data-on=${String(s.selected.includes(t.id))} style=${s.selected.includes(t.id)?"background:var(--dv-accent);border-color:transparent":""}>${h("check")}</span>${t.name}</button>`)}</div>`:r`<div class="errline">${n("רשימת המשתמשים לא זמינה")}</div>`}
      <button slot="footer" type="button" class="btn quiet" @click=${()=>this.picker=null}>${n("ביטול")}</button>
      <button slot="footer" type="button" class="btn primary" data-pick-save ?disabled=${!s.selected.length} @click=${()=>this.savePicker()}>${n("שמירה")}</button>
    </sw-dialog>`}renderBody(){if(this.phase==="loading")return r`<div class="skbox" data-set-state="loading" aria-busy="true"><span class="skl"></span><span class="skl"></span><span class="skl"></span></div>`;if(this.phase==="error")return r`<div class="errbar" role="alert" data-set-state="error">${h("warning")}<span>${this.error||n("לא ניתן לטעון את ההגדרות")}</span><button type="button" class="btn sm" data-set-retry @click=${()=>void this.load()}>${h("refresh")}${n("נסה שוב")}</button></div>`;if(this.phase==="user")return r`<div class="secs" data-set-state="user"><section class="glass sec"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></section></div>`;const s={sources:()=>this.renderSources(),quiet:()=>this.renderQuiet(),esc:()=>this.renderEsc(),lock:()=>this.renderLock(),keep:()=>this.renderKeep(),mail:()=>this.renderMail(),wa:()=>this.renderWa(),chan:()=>this.renderChannels(),log:()=>this.renderLog()};return r`<div class="set" data-set-state="ready"><sw-tabs variant="underline" class="settabs" data-set-tabs group-label=${n("מדורים")} panel="set-panel" .items=${P.map(e=>({id:e.id,label:e.label}))} .active=${this.sec} @change=${e=>this.setSec(e.detail.id)}></sw-tabs>
      <div class="secs" id="set-panel" data-set-panel=${this.sec}>${s[this.sec]()}</div></div>`}render(){return r`<sw-page class="page" heading=${n("התראות")} crumbs=${n("מערכת")} data-notify-settings data-phase=${this.phase}>
      ${this.renderBody()}
    </sw-page>
    ${this.renderPicker()}
    ${this.toast?r`<div class="toast ${this.toast.bad?"bad":""}" role="status" data-set-toast ${Ge()}>${h(this.toast.bad?"warning":"check")}${this.toast.text}</div>`:m}`}};g.styles=[qt,ks,ot,_s,zs,W`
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
    `];$([ls()],g.prototype,"section",2);$([c()],g.prototype,"phase",2);$([c()],g.prototype,"error",2);$([c()],g.prototype,"settings",2);$([c()],g.prototype,"policies",2);$([c()],g.prototype,"stats",2);$([c()],g.prototype,"log",2);$([c()],g.prototype,"titles",2);$([c()],g.prototype,"users",2);$([c()],g.prototype,"devices",2);$([c()],g.prototype,"wa",2);$([c()],g.prototype,"onlyFailed",2);$([c()],g.prototype,"sec",2);$([c()],g.prototype,"phone",2);$([c()],g.prototype,"toast",2);$([c()],g.prototype,"invalid",2);$([c()],g.prototype,"mail",2);$([c()],g.prototype,"mailBusy",2);$([c()],g.prototype,"mailResult",2);$([c()],g.prototype,"mailError",2);$([c()],g.prototype,"mailStale",2);$([c()],g.prototype,"picker",2);$([c()],g.prototype,"now",2);$([c()],g.prototype,"tz",2);g=$([K("system-notifications")],g);export{g as SystemNotifications};
