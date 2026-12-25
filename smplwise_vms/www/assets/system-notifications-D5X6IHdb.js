const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as ts}from"./sw-logo-art-PLtEZJxU.js";import{n as D,o as h,a as M,M as Ds,O as $,at as Ms,yj as Bs,yk as Us,jl as j,z as Q,A as u,b as l,q as B,t as d,b6 as js,e4 as Ws,bg as Fs,E as Z,yl as Qs,ym as Cs,yn as Ks,yo as Vs,yp as Ys,yq as Gs,yr as Js,ys as Xs,yt as Zs,yu as se,yv as ee,m as te,b4 as ae,yw as ie,eS as G,yx as ne,bn as Y,bl as ds,J as re,vq as C,c as J,bi as ss,bk as qs,bh as Ts,bj as As,bo as hs,yy as us,hO as bs,hG as c,lW as cs,d1 as le,W as Ps,K as oe,yz as de,ku as ce,yA as fs,yB as pe,rp as I,yC as he,yD as ue,yE as W,p as be,a7 as me,yF as gs,yG as ve,yH as as,yI as fe,yJ as is,yK as ws,yL as V,yM as ge,$ as we,a0 as $e,yN as ye,vI as $s,yO as F,yP as q,dg as xe,yQ as ke,yR as _e,yS as ze,a9 as Se,yT as Ee,yU as Oe,yV as Ce,yW as qe,yX as Te,yY as Ae,yZ as ys,y_ as Pe,y$ as xs,d5 as ks,z0 as Re,z1 as Le,ey as Ne,z2 as _s,hx as Ie,z3 as He,eJ as De,z4 as ns,z5 as Me,a8 as Be,z6 as Ue,z7 as je,z8 as We,z9 as Fe,za as Qe,zb as Ke,ez as Ve,zc as Ye,zd as zs,ze as Ge,zf as Je,zg as Xe,zh as Ze,zi as st,zj as et,zk as tt,zl as at}from"./index-B5i57skQ.js";import{l as ps}from"./live-CFwf3_bf.js";import"./sw-table-DmvSVhfF.js";import{T as it}from"./toast-controller-BPX0Tkjm.js";import{R as nt}from"./read-back-ohbLoeBz.js";import{m as rt}from"./media-page-BEWNM8C_.js";import{b as lt}from"./bubble-chrome-Bdr7g27U.js";import{s as ot}from"./settings-BJEG28aT.js";import{t as a}from"./system-b-C77O7G1K.js";import"./lead-reserve-BQdlmEfr.js";var dt=Object.defineProperty,ct=Object.getOwnPropertyDescriptor,U=(s,e,t,i)=>{for(var n=i>1?void 0:i?ct(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&dt(e,t,n),n};let T=class extends M{constructor(){super(...arguments),this.shown=!1,this.optedOut=!1,this.busy=!1,this.message="",this.error="",this.asked=!1}connectedCallback(){super.connectedCallback(),this.stop=Ds(()=>this.check())}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}check(){this.asked||!$()||!Ms("presence.report")||(this.asked=!0,Bs().then(s=>{this.optedOut=s.opted_out,this.shown=s.enabled||s.opted_out}).catch(()=>{this.shown=!1}))}async set(s){this.busy=!0,this.error="";try{this.optedOut=(await Us(s)).opted_out,this.message=j("optOutSaved"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=Q(e)}finally{this.busy=!1}}render(){return this.shown?l`<sw-card heading=${j("title")} data-presence-optout-card>
      <div class="row"><span class="lbl">${j("optOut")}<span class="muted">${j("optOutHint")}</span></span>
        <sw-toggle controlled ?checked=${this.optedOut} ?disabled=${this.busy} label=${j("optOut")} labelHidden data-presence-optout
          @change=${s=>void this.set(s.detail.checked)}></sw-toggle></div>
      ${this.message?l`<span class="ok" role="status">${this.message}</span>`:u}
      ${this.error?l`<span class="err" role="alert">${this.error}</span>`:u}
    </sw-card>`:u}};T.styles=D`
    :host { display: block; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 6px 0; }
    .lbl { display: flex; flex-direction: column; gap: 2px; font-weight: var(--sw-fw-medium); }
    .muted { color: var(--sw-text-muted, var(--sw-text-2)); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); }
    .ok { color: var(--sw-live); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger); font-size: var(--sw-fs-sm); }
  `;U([h()],T.prototype,"shown",2);U([h()],T.prototype,"optedOut",2);U([h()],T.prototype,"busy",2);U([h()],T.prototype,"message",2);U([h()],T.prototype,"error",2);T=U([B("presence-opt-out")],T);var pt=Object.defineProperty,ht=Object.getOwnPropertyDescriptor,y=(s,e,t,i)=>{for(var n=i>1?void 0:i?ht(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&pt(e,t,n),n};const ut=[{id:"alerts",label:d("התראות מחוקים"),detail:d('כל התראה שחוק ב"חוקים והתראות" מעלה: תנועה, חציית קו, אדם, רכב')},{id:"doors",label:d("דלתות וכניסה"),detail:d("פתיחה, נעילה ושחרור של דלתות ומנעולים במבנה")},{id:"device_faults",label:d("תקלות בהתקנים"),detail:d("מצלמה שאיבדה וידאו, חבלה, דיסק, חיישן שנעלם")},{id:"system",label:d("בריאות המערכת"),detail:d("אירועי מערכת של ה־NVR (רשת, התנגשות כתובות, גישה לא חוקית)")}],bt={insecure:d("התראות Push דורשות חיבור מאובטח (https). פתחו את Arx בכתובת שמתחילה ב־https."),unsupported:d("הדפדפן הזה אינו תומך בהתראות Push."),ios_install:d('באייפון ובאייפד ההתראות מגיעות רק לאפליקציה שהותקנה: ב־Safari הקישו שיתוף ← "הוספה למסך הבית", פתחו את Arx מהמסך הבית וחזרו לכאן.'),denied:d("ההתראות חסומות בדפדפן לאתר הזה. שחררו אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ורעננו."),android_shell:d("אפליקציית Android עדיין לא מקבלת התראות Push. כדי לקבל התראות בטלפון, פתחו את Arx בדפדפן Chrome (או התקינו אותו משם למסך הבית) והפעילו כאן את ההתראות.")};let w=class extends M{constructor(){super(...arguments),this.devicesOnly=!1,this.embedded=!1,this.support="ok",this.rows=[],this.thisHash=null,this.prefs=null,this.draft=null,this.busy=!1,this.toaster=new it(this,{ms:4e3}),this.error="",this.loaded=!1,this.loadFailed=!1,this.rotateArmed=!1,this.back=new nt(this,async()=>{const s=await this.load();return this.error="",s})}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(this.support=Qs(),!$())return this.prefs=this.draft={categories:{alerts:!0,doors:!0,device_faults:!0,system:!0},quiet:{enabled:!1,from:"22:00",to:"07:00",allow_critical:!0},updated_at:null},this.loaded=!0,"";try{const[s,e]=await Promise.all([Cs(),this.devicesOnly?Promise.resolve(null):Ks()]);this.rows=s.subscriptions,e&&(this.prefs=e,this.draft=structuredClone(e));const t=this.support==="ok"?await Vs().catch(()=>null):null;this.thisHash=t?await Ys(t.endpoint):null,this.error="",this.loadFailed=!1,this.back.landed()}catch(s){this.error=Q(s),this.loadFailed=!this.loaded||this.loadFailed}return this.loaded=!0,this.error}get subscribedHere(){return!!this.thisHash&&this.rows.some(s=>s.endpoint_hash===this.thisHash)}flash(s){this.toaster.show(s),this.error=""}async run(s){this.busy=!0,this.error="";try{await s()}catch(e){this.error=Q(e)}finally{this.busy=!1}}enable(){return this.run(async()=>{await Gs(),await this.back.confirm(()=>this.flash(d("ההתראות הופעלו במכשיר הזה.")),()=>this.subscribedHere)})}disable(){return this.run(async()=>{await Js(this.rows),await this.back.confirm(()=>this.flash(d("ההתראות כובו במכשיר הזה.")),()=>!this.subscribedHere)})}removeRow(s){return this.run(async()=>{await Xs(s.id),await this.back.confirm(()=>this.flash(d("המכשיר הוסר.")),()=>!this.rows.some(e=>e.id===s.id))})}test(){return this.run(async()=>{const s=await Zs();this.flash(s.sent?s.sent===1?d("נשלחה התראת בדיקה ל־{n} מכשיר.",{n:s.sent}):d("נשלחה התראת בדיקה ל־{n} מכשירים.",{n:s.sent}):d("שירות ה־Push לא אישר את המשלוח; ראו את מצב המכשירים למטה.")),await this.load()})}save(){const s=this.draft;if(s)return this.run(async()=>{this.prefs=await se({categories:s.categories,quiet:s.quiet}),this.draft=structuredClone(this.prefs),this.flash(d("ההעדפות נשמרו."))})}rotate(){if(!this.rotateArmed){this.rotateArmed=!0;return}return this.rotateArmed=!1,this.run(async()=>{const s=await ee();await this.back.confirm(()=>this.flash(d("נוצר מפתח חדש; {n} הרשמות הוסרו. מכשירים שמאשרים התראות יירשמו מחדש בפתיחה הבאה של Arx.",{n:s.subscriptions_removed})))})}renderKey(){return!$()||!(te.me?.permissions_installation??[]).includes("system.configure")?u:l`<sw-card heading=${d("מפתח ההתראות של ההתקנה")}>
      <div class="note">${d("מפתח ה־VAPID חותם על כל ההתראות של ההתקנה. החלפה מוחקת את כל ההרשמות של כל המשתמשים; כל מכשיר שמאשר התראות נרשם מחדש בפתיחה הבאה של Arx. רק אם המפתח נחשף (למשל גיבוי של המערכת שיצא מהשליטה).")}</div>
      <div class="foot"><sw-button variant=${this.rotateArmed?"danger":"secondary"} icon="refresh" data-push-rotate ?disabled=${this.busy} @click=${()=>this.rotate()}>${this.rotateArmed?d("לחצו שוב לאישור ההחלפה"):d("החלפת המפתח")}</sw-button></div>
    </sw-card>`}setCat(s,e){this.draft&&(this.draft={...this.draft,categories:{...this.draft.categories,[s]:e}})}setQuiet(s){this.draft&&(this.draft={...this.draft,quiet:{...this.draft.quiet,...s}})}fmt(s){if(!s)return"—";try{return ae(new Date(s))}catch{return s}}renderDevice(){const s=$(),e=this.subscribedHere,t=this.support==="ok";return l`<sw-card heading=${d("המכשיר הזה")}>
      ${t?u:l`<div class="note" data-push-support=${this.support}>${bt[this.support]}</div>`}
      ${ie()?l`<div class="note">${d("Arx פתוח כאן בתוך אפליקציית הבית. ההרשמה נרשמת על אותו משתמש גם בגישה מרחוק; לחיצה על התראה פותחת את Arx באותה אפליקציה.")}</div>`:u}
      <div class="row">
        <span class="lbl">${d("התראות Push במכשיר הזה")}<span class="muted">${e?d("פעיל: התראות יגיעו גם כשהאפליקציה סגורה"):d("כבוי")}</span></span>
        <span data-push-state=${e?"on":"off"}><sw-badge kind=${e?"live":"neutral"} label=${e?d("פעיל"):d("כבוי")}></sw-badge></span>
      </div>
      <div class="foot">
        ${e?l`<sw-button data-push-disable ?disabled=${this.busy||!s} @click=${()=>this.disable()}>${d("כיבוי במכשיר הזה")}</sw-button>`:l`<sw-button variant="primary" icon="bell" data-push-enable ?disabled=${this.busy||!s||!t} @click=${()=>this.enable()}>${d("הפעלת התראות במכשיר הזה")}</sw-button>`}
        <sw-button icon="bell" data-push-test ?disabled=${this.busy||!s||!this.rows.length} @click=${()=>this.test()}>${d("שליחת התראת בדיקה")}</sw-button>
        ${this.message?l`<span class="ok" data-push-message>${this.message}</span>`:u}
        ${this.error?l`<span class="err" data-push-error>${this.error}</span>`:u}
      </div>
      ${this.back.note()}
    </sw-card>`}renderCategories(){const s=this.draft;return l`<sw-card heading=${d("אילו התראות לשלוח")}>
      <div class="note">${d("רק מה שמותר לך לראות: התראה על מצלמה מגיעה רק למי שיש לו גישה למצלמה או לקומה שלה.")}</div>
      ${ut.map(e=>l`<div class="row">
          <span class="lbl">${e.label}<span class="muted">${e.detail}</span></span>
          <sw-toggle data-push-cat=${e.id} label=${e.label} labelHidden ?checked=${s?.categories[e.id]??!0} @change=${t=>this.setCat(e.id,t.detail.checked)}></sw-toggle>
        </div>`)}
    </sw-card>`}renderQuiet(){const s=this.draft?.quiet;return l`<sw-card heading=${d("שעות שקט")}>
      <div class="row">
        <span class="lbl">${d("שעות שקט")}<span class="muted">${d("בטווח הזה לא יישלחו התראות (לפי אזור הזמן של המערכת)")}</span></span>
        <sw-toggle data-push-quiet label=${d("שעות שקט")} labelHidden ?checked=${s?.enabled??!1} @change=${e=>this.setQuiet({enabled:e.detail.checked})}></sw-toggle>
      </div>
      <div class="row">
        <span class="lbl">${d("מ־ עד")}<span class="muted">${d("טווח לילה (למשל 22:00–07:00) עובר את חצות")}</span></span>
        <span class="times">
          <sw-field><input type="time" lang=${G()} data-push-from aria-label=${d("תחילת שעות השקט")} .value=${s?.from??"22:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({from:e.target.value})} /></sw-field>
          <span>–</span>
          <sw-field><input type="time" lang=${G()} data-push-to aria-label=${d("סוף שעות השקט")} .value=${s?.to??"07:00"} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({to:e.target.value})} /></sw-field>
        </span>
      </div>
      <div class="row">
        <span class="lbl">${d("התראות קריטיות גם בשעות השקט")}<span class="muted">${d("למשל מצלמה שאיבדה וידאו או דיסק שנכשל")}</span></span>
        <sw-toggle data-push-critical label=${d("קריטיות גם בשקט")} labelHidden ?checked=${s?.allow_critical??!0} ?disabled=${!s?.enabled} @change=${e=>this.setQuiet({allow_critical:e.detail.checked})}></sw-toggle>
      </div>
    </sw-card>`}renderDevices(){return this.rows.length?l`<sw-card heading=${d("המכשירים שלי")} data-push-devices>
      ${this.rows.map(s=>l`<div class="row" data-push-row=${s.id}>
          <span class="dev"><sw-icon name=${s.endpoint_hash===this.thisHash?"check":"bell"} size=${18}></sw-icon><span class="lbl">${ne(s.endpoint_host)}${s.endpoint_hash===this.thisHash?` · ${d("המכשיר הזה")}`:""}<span class="muted">${d("נרשם {when}",{when:this.fmt(s.created_at)})} · ${d("נשלח אחרון {when}",{when:this.fmt(s.last_ok_at)})}${s.failures?` · ${d("{n} כשלים",{n:s.failures})}`:""}${s.channel?l` · <span class="ltr">${s.channel}</span>`:""}</span></span></span>
          <sw-button size="sm" variant="ghost" icon="trash" ?disabled=${this.busy} @click=${()=>this.removeRow(s)}>${d("הסרה")}</sw-button>
        </div>`)}
    </sw-card>`:u}render(){const s=JSON.stringify(this.draft?.categories)!==JSON.stringify(this.prefs?.categories)||JSON.stringify(this.draft?.quiet)!==JSON.stringify(this.prefs?.quiet),e=this.loaded?this.loadFailed?l`<sw-state-panel compact state="error" heading=${d("לא הצלחנו לקרוא את ההרשמות")} hint=${this.error} actionLabel=${d("נסו שוב")} data-push-load-error @action=${()=>void this.load()}></sw-state-panel>`:null:l`<sw-state-panel compact state="loading" data-push-loading></sw-state-panel>`,t=l`<div class="sections" data-push-settings data-loaded=${this.loaded?"1":"0"}>
        ${e??this.renderDevice()}
        ${this.devicesOnly||e?u:l`${this.renderCategories()} ${this.renderQuiet()}
            <div class="foot sticky"><sw-button variant="primary" icon="check" data-push-save ?disabled=${!s||this.busy||!$()} @click=${()=>this.save()}>${d("שמירת ההעדפות")}</sw-button></div>`}
        ${this.renderDevices()} <presence-opt-out></presence-opt-out> ${this.renderKey()}
      </div>`;return this.embedded?t:l`<sw-page heading=${d("התראות")} subheading=${$()?this.devicesOnly?d("המכשירים שלך"):d("התראות Push לטלפון ולמחשב שלך · לכל משתמש בנפרד"):d("התראות Push · נתוני הדגמה")}>${t}</sw-page>`}};w.styles=D`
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
    ${js}
    ${Ws}
    .dev {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    ${Fs}
    @media (max-width: 767px) {
      .row {
        flex-wrap: wrap;
      }
    }
  `;y([Z({type:Boolean,attribute:"devices-only"})],w.prototype,"devicesOnly",2);y([Z({type:Boolean})],w.prototype,"embedded",2);y([h()],w.prototype,"support",2);y([h()],w.prototype,"rows",2);y([h()],w.prototype,"thisHash",2);y([h()],w.prototype,"prefs",2);y([h()],w.prototype,"draft",2);y([h()],w.prototype,"busy",2);y([h()],w.prototype,"error",2);y([h()],w.prototype,"loaded",2);y([h()],w.prototype,"loadFailed",2);y([h()],w.prototype,"rotateArmed",2);w=y([B("arx-notifications-settings")],w);const mt={view:()=>ds("notify/whatsapp"),save:s=>Y("notify/whatsapp",s),test:()=>re("notify/whatsapp/test"),mine:()=>ds("me/notify-whatsapp"),setOptIn:(s,e)=>Y("me/notify-whatsapp",s?{opted_in:!0,confirm:e}:{opted_in:!1}),setOptOut:(s,e)=>Y("me/notify-whatsapp",s?{opted_in:!1}:{opted_in:!0,confirm:e})};function vt(){let s={enabled:!1,per_user_hour:4,dedupe_min:30,budget_pct:50,budget_critical_pct:80,detail:"type_place",detail_levels:["generic","type_place"],normalized:[],warnings:[],revision:0,ranges:{per_user_hour:[1,30],dedupe_min:[5,1440],budget_pct:[10,90],budget_critical_pct:[10,90]},account:{mapped:!0,label:"וואטסאפ ····0191",state:"connected"},reachable_users:3,accounts_href:"#/system/messaging-accounts",test:{own_number:!0,masked:"····0191"}},e={channel_enabled:!1,has_number:!0,masked:"····0191",source:"directory",opted_in:!1,number_changed:!1,directory_declined:!1,consent:"declined",confirm:"demo0123456789ab",stored_opt_in:!1},t=0;const i=(n,r,o)=>new J(n,{code:r,user_message:o,retryable:n===429,correlation_id:"demo",details:{}});return{view:async()=>structuredClone(s),save:async n=>{if(n.revision!==s.revision)throw i(412,"settings_conflict",C("ההגדרות השתנו בינתיים; טען מחדש."));const[r,o]=s.ranges.per_user_hour,[v,g]=s.ranges.dedupe_min;if(n.per_user_hour!==void 0&&(n.per_user_hour<r||n.per_user_hour>o))throw i(422,"validation",C("ערך מספרי מחוץ לטווח."));if(n.dedupe_min!==void 0&&(n.dedupe_min<v||n.dedupe_min>g))throw i(422,"validation",C("ערך מספרי מחוץ לטווח."));const x=n.budget_pct??s.budget_pct,k=n.budget_critical_pct??s.budget_critical_pct;if(x<10||x>90||k<10||k>90||k<x)throw i(422,"validation",C("ערך מספרי מחוץ לטווח."));return s={...s,..."enabled"in n?{enabled:!!n.enabled}:{},...n.per_user_hour!==void 0?{per_user_hour:n.per_user_hour}:{},...n.dedupe_min!==void 0?{dedupe_min:n.dedupe_min}:{},budget_pct:x,budget_critical_pct:k,...n.detail?{detail:n.detail}:{},revision:s.revision+1},e={...e,channel_enabled:s.enabled},structuredClone(s)},test:async()=>{if(!s.account.mapped)throw i(409,"channel_unavailable",C("לא נבחר חשבון וואטסאפ להתראות."));if(++t>3)throw i(429,"rate_limited",C("יותר מדי הודעות בדיקה. נסו שוב מאוחר יותר."));return{ok:!0,outcome:"sent",code:null}},mine:async()=>({...e}),setOptIn:async(n,r)=>{if(n&&r!==e.confirm)throw i(409,"number_changed",C("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:n,stored_opt_in:n,number_changed:!1,consent:n&&!e.directory_declined?"granted":"declined"}},setOptOut:async(n,r)=>{if(!n&&r!==e.confirm)throw i(409,"number_changed",C("המספר השתנה מאז שהוצג. טענו מחדש ובדקו את המספר."));return e={...e,opted_in:!n,stored_opt_in:!n,number_changed:!1,consent:!n&&!e.directory_declined?"granted":"declined"}}}}let ft=null;const L=()=>$()?mt:ft??=vt(),ms={keyUnreadable:"מפתח ההודעות של המערכת לא נקרא - אי אפשר לאמת הסכמות, ולכן לא נשלחות התראות בוואטסאפ",normalized:"ערך שמור לא היה בטווח ותוקן - שמרו כדי לאשר",budget:"חלק מתקציב החשבון",budgetHint:"השאר נשמר להודעות ניהול השירות ולקודי אימות",budgetCritical:"חלק לקריטי",budgetCriticalHint:"קריטי והסלמה רשאים להשתמש עד כאן",detail:"פירוט בהודעה",detailHint:"תוכן ההתראה עצמו לא נשלח לוואטסאפ",detail_generic:"כללי",detail_type_place:"סוג ומקום",mine_title:"וואטסאפ שלי",mine_sub:"התראות לוואטסאפ האישי שלך, רק אם אישרת את המספר בעצמך",mine_number:"המספר",mine_src_directory:"מרשימת אנשי הקשר",mine_src_profile:"מהפרופיל",mine_status:"מצב",mine_on:"מקבל התראות",mine_off:"לא מקבל התראות",mine_changed:"המספר השתנה - אשר מחדש כדי לקבל התראות",mine_declined:"ברשימת אנשי הקשר וואטסאפ אינו הערוץ המועדף",mine_none:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",mine_confirm:"אישור המספר וקבלת התראות",mine_stop:"הפסקת התראות בוואטסאפ",on:"פעיל",off:"כבוי",attention:"דורש טיפול",title:"וואטסאפ",sub:"התראות לטלפון האישי של המשתמש, מהחשבון שנבחר בערוץ ההודעות",enabled:"שליחת התראות בוואטסאפ",enabledHint:"כבוי = שום התראה לא נשלחת בוואטסאפ, גם אם סומנה במדיניות",account:"חשבון שולח",accountNone:"לא נבחר חשבון",accountPick:"בחירת חשבון",st_connected:"מחובר",st_disconnected:"מנותק",st_unknown:"לא ידוע",st_missing:"לא נמצא",reach:"משתמשים עם מספר",reachHint:"מספר מרשימת אנשי הקשר, כשוואטסאפ הוא הערוץ המועדף",cap:"לכל משתמש בשעה",capHint:"התראה קריטית והסלמה אינן נספרות",dedupe:"בלי כפילות במשך",minutes:"דק׳",test:"שליחת בדיקה",testing:"שולח…",testHint:"נשלחת רק למספר שלך ({masked})",testNoNumber:"אין לך מספר וואטסאפ ברשימת אנשי הקשר",testOk:"הודעת הבדיקה נשלחה",testFail:"הבדיקה נכשלה",warnOffAccount:"אין חשבון שולח - ההתראות לא יישלחו",saved:"נשמר",loading:"טוען…",error:"לא ניתן לטעון את הגדרות הוואטסאפ",retry:"נסה שוב",less:"פחות",more:"יותר"},Rs=ss("en","i18n/notify-whatsapp","en"),Ls=ss("ar","i18n/notify-whatsapp","ar"),Ns=ss("ru","i18n/notify-whatsapp","ru");function K(){return As(["en","ar","ru"])}const gt={he:ms,en:Rs,ar:Ls,ru:Ns};function p(s,e,t=K()){const i=gt[t][s]??ms[s]??s;return Ts(i,e)}qs("i18n/notify-whatsapp",{he:ms,en:Rs,ar:Ls,ru:Ns});const E={stepCap(s,e){const[t,i]=s.ranges.per_user_hour;return Math.min(i,Math.max(t,s.per_user_hour+e))},warning(s){return s.enabled&&!s.account.mapped?"no_account":null},tone(s){return s.enabled?s.account.mapped&&s.account.state==="connected"?"ok":"bad":"off"},canTest(s){return s.test.own_number&&s.account.mapped},stepPct(s,e,t){const[i,n]=s.ranges[e],r=Math.min(n,Math.max(i,s[e]+t));return e==="budget_pct"?{budget_pct:r,budget_critical_pct:Math.max(r,s.budget_critical_pct)}:{budget_pct:Math.min(s.budget_pct,r),budget_critical_pct:r}},canStop(s){return!!s&&s.channel_enabled&&(s.opted_in||!!s.stored_opt_in)},mineState(s){return!s||!s.channel_enabled?"hidden":s.has_number?s.directory_declined?"declined":s.number_changed?"changed":s.opted_in?"on":"off":"none"}};var wt=Object.defineProperty,$t=Object.getOwnPropertyDescriptor,N=(s,e,t,i)=>{for(var n=i>1?void 0:i?$t(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&wt(e,t,n),n};const yt=[5,15,30,60];let O=class extends M{constructor(){super(...arguments),this.sectionId="wa",this.view=null,this.phase="loading",this.busy=!1,this.result=null,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.phase="loading";try{this.view=await L().view(),this.phase="ready"}catch{this.phase="error"}}errText(s){return s instanceof J?s.body.user_message||s.code:p("error")}async save(s){const e=this.view;if(!(!e||this.busy)){this.view={...e,...s},this.busy=!0,this.error="";try{this.view=await L().save({...s,revision:e.revision}),this.dispatchEvent(new CustomEvent("notify-saved",{bubbles:!0,composed:!0,detail:{text:p("saved")}}))}catch(t){this.error=this.errText(t),await this.load()}finally{this.busy=!1}}}async test(){this.busy=!0,this.result=null;try{const s=await L().test();this.result={ok:s.ok,text:s.ok?p("testOk"):`${p("testFail")} · ${s.code??s.outcome}`}}catch(s){this.result={ok:!1,text:this.errText(s)}}finally{this.busy=!1}}stateTag(s){const e=s.account;if(!e.mapped)return l`<span class="tag bad" data-wa-account-state="none">${p("accountNone")}</span>`;const t=e.state??"unknown";return l`<span class="tag ${t==="connected"?"ok":t==="unknown"?"":"bad"}" data-wa-account-state=${t}>${p(`st_${t}`)}</span>`}render(){const s=K()==="he"||K()==="ar"?"rtl":"ltr";if(this.phase==="loading")return l`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="loading" aria-busy="true" dir=${s}><span class="skl"></span><span class="skl"></span></section>`;if(this.phase==="error"||!this.view)return l`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="error" dir=${s}><div class="warn" role="alert">${c("warning")}${p("error")}</div><div><button type="button" class="btn sm" data-wa-retry @click=${()=>void this.load()}>${c("refresh")}${p("retry")}</button></div></section>`;const e=this.view,t=E.tone(e),i=!e.enabled,n=E.warning(e);return l`<section class="glass sec" id=${`sec-${this.sectionId}`} data-wa-section data-wa-phase="ready" data-wa-enabled=${String(e.enabled)} dir=${s}>
      <header><h2>${c("chat")}${p("title")}</h2><div class="sp"><sw-toggle .checked=${ps(e.enabled)} label=${p("enabled")} labelHidden data-wa-switch ?disabled=${this.busy} @change=${cs(e.enabled,()=>void this.save({enabled:!e.enabled}))}></sw-toggle></div></header>
      <p class="sub">${p("sub")}</p>
      <div class="frow"><div class="l"><b>${p("enabled")}</b><small>${p("enabledHint")}</small></div><div class="r"><span class="tag ${t==="ok"?"ok":t==="bad"?"bad":""}" data-wa-tone=${t}>${c(t==="ok"?"check":t==="bad"?"warning":"moon")}${p(t==="ok"?"on":t==="bad"?"attention":"off")}</span></div></div>
      ${n?l`<div class="warn" role="alert" data-wa-warning=${n}>${c("warning")}${p("warnOffAccount")}</div>`:u}
      ${e.warnings?.includes("messaging_key_unreadable")?l`<div class="warn" role="alert" data-wa-key-warning>${c("warning")}${p("keyUnreadable")}</div>`:u}
      ${e.normalized?.length?l`<div class="warn" role="status" data-wa-normalized=${e.normalized.join(",")}>${c("warning")}${p("normalized")}</div>`:u}
      <div class="frow"><div class="l"><b>${p("account")}</b>${e.account.mapped&&e.account.label?l`<small data-wa-account-label>${e.account.label}</small>`:u}</div><div class="r">${this.stateTag(e)}<a class="lnk" href=${e.accounts_href} data-wa-accounts-link>${p("accountPick")}</a></div></div>
      <div class="frow"><div class="l"><b>${p("reach")}</b><small>${p("reachHint")}</small></div><div class="r"><span class="tag" data-wa-reach><span class="n">${e.reachable_users}</span></span></div></div>
      <div class="frow ${i?"dis":""}"><div class="l"><b>${p("cap")}</b><small>${p("capHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-cap-step="-1" aria-label=${p("less")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:E.stepCap(e,-1)})}>${c("minus")}</button><span class="vv" data-wa-cap><span class="n">${e.per_user_hour}</span></span><button type="button" data-wa-cap-step="1" aria-label=${p("more")} ?disabled=${this.busy} @click=${()=>void this.save({per_user_hour:E.stepCap(e,1)})}>${c("plus")}</button></span></div></div>
      <div class="frow ${i?"dis":""}"><div class="l"><b>${p("dedupe")}</b></div><div class="r"><sw-segmented size="sm" label=${p("dedupe")} value=${String(e.dedupe_min)} ?disabled=${this.busy} @change=${r=>void this.save({dedupe_min:Number(r.detail.value)})}
        .options=${yt.map(r=>({value:String(r),label:le(r,p("minutes")),attrs:{"data-wa-dedupe":String(r)}}))}></sw-segmented></div></div>
      <div class="frow ${i?"dis":""}"><div class="l"><b>${p("detail")}</b><small>${p("detailHint")}</small></div><div class="r"><sw-segmented size="sm" label=${p("detail")} value=${e.detail} ?disabled=${this.busy} @change=${r=>void this.save({detail:r.detail.value})}
        .options=${e.detail_levels.map(r=>({value:r,label:p(`detail_${r}`),attrs:{"data-wa-detail":r}}))}></sw-segmented></div></div>
      ${["budget_pct","budget_critical_pct"].map(r=>l`<div class="frow ${i?"dis":""}"><div class="l"><b>${p(r==="budget_pct"?"budget":"budgetCritical")}</b><small>${p(r==="budget_pct"?"budgetHint":"budgetCriticalHint")}</small></div><div class="r"><span class="stp"><button type="button" data-wa-budget-step=${`${r}:-10`} aria-label=${p("less")} ?disabled=${this.busy} @click=${()=>void this.save(E.stepPct(e,r,-10))}>${c("minus")}</button><span class="vv" data-wa-budget=${r}><span class="n">${e[r]}</span><small>%</small></span><button type="button" data-wa-budget-step=${`${r}:10`} aria-label=${p("more")} ?disabled=${this.busy} @click=${()=>void this.save(E.stepPct(e,r,10))}>${c("plus")}</button></span></div></div>`)}
      <div class="frow"><div class="l"><b>${p("test")}</b><small data-wa-test-hint>${e.test.own_number?p("testHint",{masked:`⁦${e.test.masked??""}⁩`}):p("testNoNumber")}</small></div><div class="r">${this.result?l`<span class="tag ${this.result.ok?"ok":"bad"}" data-wa-test-result=${this.result.ok?"ok":"bad"}>${c(this.result.ok?"check":"warning")}${this.result.text}</span>`:u}<button type="button" class="btn quiet" data-wa-test ?disabled=${this.busy||!E.canTest(e)} @click=${()=>void this.test()}>${c(this.busy?"refresh":"send")}${this.busy?p("testing"):p("test")}</button></div></div>
      ${this.error?l`<div class="warn" role="alert" data-wa-error>${this.error}</div>`:u}
    </section>`}};O.styles=[hs,us,bs,D`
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
    `];N([Z({attribute:"section-id"})],O.prototype,"sectionId",2);N([h()],O.prototype,"view",2);N([h()],O.prototype,"phase",2);N([h()],O.prototype,"busy",2);N([h()],O.prototype,"result",2);N([h()],O.prototype,"error",2);O=N([B("notify-whatsapp-section")],O);var xt=Object.defineProperty,kt=Object.getOwnPropertyDescriptor,es=(s,e,t,i)=>{for(var n=i>1?void 0:i?kt(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&xt(e,t,n),n};let H=class extends M{constructor(){super(...arguments),this.mine=null,this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}reload(){this.load()}async load(){try{this.mine=await L().mine()}catch{this.mine=null}}async set(s){this.busy=!0,this.error="";try{this.mine=await L().setOptIn(s,s?this.mine?.confirm??null:null)}catch(e){this.error=e instanceof J?e.body.user_message||e.code:p("error"),e instanceof J&&e.code==="number_changed"&&this.load()}finally{this.busy=!1}}render(){const s=E.mineState(this.mine);if(s==="hidden")return u;const e=this.mine,t=K()==="he"||K()==="ar"?"rtl":"ltr",i=s==="on"?l`<span class="tag ok" data-wa-mine-status="on">${c("check")}${p("mine_on")}</span>`:s==="changed"?l`<span class="tag bad" data-wa-mine-status="changed">${c("warning")}${p("mine_changed")}</span>`:s==="declined"?l`<span class="tag" data-wa-mine-status="declined">${p("mine_declined")}</span>`:s==="none"?l`<span class="tag" data-wa-mine-status="none">${p("mine_none")}</span>`:l`<span class="tag" data-wa-mine-status="off">${p("mine_off")}</span>`;return l`<div class="box" data-wa-mine data-wa-mine-state=${s} dir=${t}>
      <h3>${c("chat")}${p("mine_title")}</h3>
      <p class="sub">${p("mine_sub")}</p>
      ${e.has_number?l`<div class="row"><b>${p("mine_number")}</b><span class="n" data-wa-mine-number>${e.masked}</span><small>${p(e.source==="profile"?"mine_src_profile":"mine_src_directory")}</small></div>`:u}
      <div class="row"><b>${p("mine_status")}</b>${i}</div>
      ${s==="off"||s==="changed"?l`<div class="acts"><button type="button" class="btn primary sm" data-wa-mine-confirm ?disabled=${this.busy} @click=${()=>void this.set(!0)}>${c("check")}${p("mine_confirm")}</button></div>`:u}
      ${E.canStop(e)?l`<div class="acts"><button type="button" class="btn quiet sm" data-wa-mine-stop ?disabled=${this.busy} @click=${()=>void this.set(!1)}>${p("mine_stop")}</button></div>`:u}
      ${this.error?l`<div class="warn" role="alert" data-wa-mine-error>${this.error}</div>`:u}
    </div>`}};H.styles=[hs,us,bs,D`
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
    `];es([h()],H.prototype,"mine",2);es([h()],H.prototype,"busy",2);es([h()],H.prototype,"error",2);H=es([B("notify-whatsapp-mine")],H);const _t=["push","all"],R={enabled:"quiet.windows.enabled",default_minutes:"quiet.windows.default_minutes",max_minutes:"quiet.windows.max_minutes",mute_alerts:"quiet.windows.mute_alerts",channels:"quiet.windows.channels"},_=[5,720],X={enabled:!1,default_minutes:120,max_minutes:240,mute_alerts:!1,channels:"push"},Ss=(s,e)=>{const t=typeof s=="string"&&/^\d+$/.test(s)?Number(s):NaN;return Number.isInteger(t)&&t>=_[0]&&t<=_[1]?t:e};function Es(s){const e=s??{};return{enabled:e[R.enabled]==="on",default_minutes:Ss(e[R.default_minutes],X.default_minutes),max_minutes:Ss(e[R.max_minutes],X.max_minutes),mute_alerts:e[R.mute_alerts]==="on",channels:e[R.channels]==="all"?"all":"push"}}const rs=(s,e)=>{const t=e[s];return typeof t=="boolean"?t?"on":"off":String(t)};function Os(s,e){const t={};for(const i of Object.keys(R))rs(i,s)!==rs(i,e)&&(t[R[i]]=rs(i,e));return t}function ls(s){const e=t=>Number.isInteger(t)&&t>=_[0]&&t<=_[1];return!e(s.default_minutes)||!e(s.max_minutes)?"range":s.default_minutes>s.max_minutes?"default_over_max":null}const zt=(s,e)=>s.enabled&&!e.enabled,St=()=>ds("quiet/settings"),Et=s=>Y("quiet/settings",{changes:s,confirmed:!0}),vs={title:"חלון שקט לקומה או לאזור",sub:"כפתור אחד בכותרת הקומה או האזור משהה התראות מידע לזמן קצוב. התראות קריטיות ובטיחות לא מושהות לעולם.",enabled:"חלון שקט",enabledHint:"כבוי כברירת מחדל. כיבוי מסיים מיד כל חלון פתוח.",off:"כבוי",on:"פעיל",defaultMinutes:"משך ברירת מחדל (דקות)",maxMinutes:"משך מרבי (דקות)",minutesHint:"בין {lo} ל־{hi} דקות",muteAlerts:"להשהות גם התראות חשובות",muteAlertsHint:"כבוי: רק התראות מידע מושהות",channels:"ערוצים שהחלון משהה",channelsHint:'פוש בלבד: הדחיפה לטלפון ולדפדפן מושהית; דוא"ל, WhatsApp והכרזות נשלחים כרגיל. מרכז ההתראות שומר הכל בכל מקרה.',ch_push:"פוש בלבד",ch_all:"כל הערוצים",save:"שמור",saved:"ההגדרות נשמרו",readOnly:"שינוי ההגדרות דורש הרשאת מנהל מערכת.",demo:"נתוני הדגמה: ההגדרות נשמרות רק מול השרת.",errRange:"משך בין {lo} ל־{hi} דקות",errOverMax:"משך ברירת המחדל גדול מהמשך המרבי",confirmTitle:"לשמור את הגדרות חלון השקט?",confirmBody:"השינוי חל מיד על כל הקומות והאזורים.",confirmEnds:"כיבוי החלון מסיים עכשיו כל חלון שקט פתוח.",confirmGo:"שמור",cancel:"ביטול",loadError:"הגדרות חלון השקט לא נטענו"},Is=ss("en","i18n/quiet-windows","en"),Ot={he:vs,en:Is};function Ct(){return As(["en"])}function b(s,e,t=Ct()){const i=Ot[t][s]??vs[s]??s;return Ts(i,e)}qs("i18n/quiet-windows",{he:vs,en:Is});var qt=Object.defineProperty,Tt=Object.getOwnPropertyDescriptor,A=(s,e,t,i)=>{for(var n=i>1?void 0:i?Tt(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&qt(e,t,n),n};let z=class extends M{constructor(){super(...arguments),this.saved=X,this.draft=X,this.loaded=!1,this.busy=!1,this.asking=!1,this.message="",this.error=""}connectedCallback(){if(super.connectedCallback(),!$()){this.loaded=!0;return}St().then(s=>this.adopt(Es(s.settings))).catch(s=>{this.loaded=!0,this.error=`${b("loadError")}: ${Q(s)}`})}adopt(s){this.saved=s,this.draft={...s},this.loaded=!0}get editable(){return $()&&Ps("system.configure")&&this.loaded}set(s){this.draft={...this.draft,...s},this.message="",this.error=""}problemText(){const s=ls(this.draft);return s==="range"?b("errRange",{lo:_[0],hi:_[1]}):s==="default_over_max"?b("errOverMax"):""}async save(){this.asking=!1;const s=Os(this.saved,this.draft);if(!(!Object.keys(s).length||ls(this.draft))){this.busy=!0,this.error="";try{const e=await Et(s);this.adopt(Es(e.settings)),this.message=b("saved")}catch(e){this.error=Q(e)}finally{this.busy=!1}}}seg(s,e,t,i,n){const r=this.draft[s];return l`<sw-segmented label=${i} data-qw-seg=${s} value=${String(r)} ?disabled=${n}
      @change=${o=>{const v=e.find(g=>String(g)===o.detail.value);v!==void 0&&this.set({[s]:v})}}
      .options=${e.map(o=>({value:String(o),label:t(o),attrs:{"data-v":String(o)}}))}></sw-segmented>`}minutes(s,e){return l`<sw-field class="ctl"><input type="number" inputmode="numeric" min=${_[0]} max=${_[1]} step="5" data-ltr data-qw-minutes=${s}
      aria-invalid=${String(!!ls(this.draft))} .value=${String(this.draft[s])} ?disabled=${e}
      @change=${t=>this.set({[s]:Number(t.target.value)})} /></sw-field>`}render(){const s=!this.editable||this.busy,e=this.draft,t=o=>b(o?"on":"off"),i=Object.keys(Os(this.saved,e)).length>0,n=this.problemText(),r=b("minutesHint",{lo:_[0],hi:_[1]});return l`<div class="card" data-quiet-windows-card>
      <p class="sub">${b("sub")}</p>
      <div class="set-col">
        <div class="row" data-qw-row="enabled"><span class="lbl">${b("enabled")}<span class="muted">${b("enabledHint")}</span></span>${this.seg("enabled",[!1,!0],t,b("enabled"),s)}</div>
        <div class="row" data-qw-row="default"><span class="lbl">${b("defaultMinutes")}<span class="muted">${r}</span></span>${this.minutes("default_minutes",s)}</div>
        <div class="row" data-qw-row="max"><span class="lbl">${b("maxMinutes")}<span class="muted">${r}</span></span>${this.minutes("max_minutes",s)}</div>
        <div class="row" data-qw-row="mute-alerts"><span class="lbl">${b("muteAlerts")}<span class="muted">${b("muteAlertsHint")}</span></span>${this.seg("mute_alerts",[!1,!0],t,b("muteAlerts"),s)}</div>
        <div class="row" data-qw-row="channels"><span class="lbl">${b("channels")}<span class="muted">${b("channelsHint")}</span></span>${this.seg("channels",_t,o=>b(o==="all"?"ch_all":"ch_push"),b("channels"),s)}</div>
      </div>
      ${n?l`<div class="err" role="alert" data-qw-problem>${n}</div>`:u}
      ${this.editable?l`<div class="foot sticky" data-qw-foot>
            <sw-button variant="primary" size="sm" icon="check" data-qw-save ?disabled=${!i||!!n||this.busy} @click=${()=>this.asking=!0}>${b("save")}</sw-button>
            ${this.message?l`<span class="ok" role="status" data-qw-message>${this.message}</span>`:u}
            ${this.error?l`<span class="err" role="alert" data-qw-error>${this.error}</span>`:u}
          </div>`:l`<div class="muted" data-qw-readonly>${this.error||b($()?"readOnly":"demo")}</div>`}
      <sw-dialog ?open=${this.asking} heading=${b("confirmTitle")} @close=${()=>this.asking=!1} data-qw-confirm>
        <p>${b("confirmBody")}</p>
        ${zt(this.saved,e)?l`<p class="err" data-qw-confirm-ends>${b("confirmEnds")}</p>`:u}
        <sw-button slot="footer" @click=${()=>this.asking=!1}>${b("cancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-qw-confirm-go @click=${()=>void this.save()}>${b("confirmGo")}</sw-button>
      </sw-dialog>
    </div>`}};z.styles=[ot,D`
    :host { display: block; }
    .card { display: grid; gap: 0; }
    .sub { margin: 0 0 10px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .ctl input { inline-size: 100%; }
    .foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-start: 12px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
  `];A([h()],z.prototype,"saved",2);A([h()],z.prototype,"draft",2);A([h()],z.prototype,"loaded",2);A([h()],z.prototype,"busy",2);A([h()],z.prototype,"asking",2);A([h()],z.prototype,"message",2);A([h()],z.prototype,"error",2);z=A([B("system-quiet-windows")],z);var At=Object.defineProperty,Pt=Object.getOwnPropertyDescriptor,f=(s,e,t,i)=>{for(var n=i>1?void 0:i?Pt(e,t):e,r=s.length-1,o;r>=0;r--)(o=s[r])&&(n=(i?o(e,t,n):o(n))||n);return i&&n&&At(e,t,n),n};const S=[{id:"sources",label:a("מקורות והרשאות – מה נשלח"),icon:"list"},{id:"quiet",label:a("שעות שקט ומה עובר"),icon:"moon"},{id:"esc",label:a("הסלמה"),icon:"escal"},{id:"lock",label:a("פרטיות מסך נעול"),icon:"lock"},{id:"keep",label:a("שמירה"),icon:"calendar"},{id:"mail",label:a("דואר יוצא"),icon:"mail"},{id:"wa",label:a("וואטסאפ"),icon:"chat"},{id:"chan",label:a("ערוצים"),icon:"phone"},{id:"log",label:a("יומן מסירה וכשלים"),icon:"inbox"}],Rt=[{id:"u-yoni",name:"יוני"},{id:"u-dana",name:"דנה"},{id:"u-uri",name:"אורי"},{id:"u-roni",name:"רוני"}],os=["scope","managers","initiator","users"],Lt={sent:"ok",failed:"bad",gone:"bad",skipped:void 0,queued:void 0,retry:void 0},Nt=()=>a("{n} יום",{n:14});let m=class extends M{constructor(){super(...arguments),this.bubbleSkin=new oe(this),this.section="",this.phase="loading",this.error="",this.settings=null,this.policies=[],this.stats=null,this.log=[],this.titles={},this.users=null,this.devices=0,this.wa=null,this.onlyFailed=!1,this.sec="sources",this.phone=window.matchMedia("(max-width: 1099px)").matches,this.toast=null,this.invalid=null,this.mail={linkBase:"",host:"",port:"587",security:"starttls",user:"",password:"",pwEdit:!0,from:"",recipients:"",waiting:"",byPerson:!0},this.mailBusy=null,this.mailResult=null,this.mailError="",this.picker=null,this.now=Date.now(),this.clockOffset=0,this.offClock=null,this.tz=void 0,this.rev=1,this.chain=Promise.resolve(),this.toastTimer=0,this.phoneMq=window.matchMedia("(max-width: 1099px)"),this.onMq=()=>this.phone=this.phoneMq.matches,this.nameOf=s=>{if(s==="managers")return a("מנהלי התראות");const e=s.map(t=>this.users?.find(i=>i.id===t)?.name??t);return e.length?e.join(", "):a("משתמשים נבחרים")}}connectedCallback(){super.connectedCallback(),de(this),this.phoneMq.addEventListener("change",this.onMq),this.load(),this.offClock=ce(()=>this.now=Date.now()+this.clockOffset)}disconnectedCallback(){this.offClock?.(),this.offClock=null,this.phoneMq.removeEventListener("change",this.onMq),window.clearTimeout(this.toastTimer),super.disconnectedCallback()}willUpdate(s){const e=s.has("section")?fs(this.section):null;e&&(this.sec=e)}async load(){this.phase="loading",this.error="";try{if(await pe.prepare(),$()&&!Ps("notify.manage")){this.phase="user";return}const s=I();let e;try{e=await s.settings()}catch(P){if(he(P)==="forbidden"){this.phase="user";return}throw P}const[t,i,n,r,o,v,g,x]=await Promise.all([s.policies(),s.stats().catch(()=>null),s.adminDeliveries({limit:200}).catch(()=>[]),s.list({limit:100}).catch(()=>null),this.loadUsers(),this.countDevices(),this.clockAndZone(),L().view().catch(()=>null)]);this.wa=x;const k=this.settings;this.settings=e,this.rev=e.revision,this.policies=t,this.stats=i,this.log=n,this.titles=Object.fromEntries((r?.notifications??[]).map(P=>[P.id,P.title])),this.users=o,this.devices=v,this.now=g.now,this.clockOffset=g.now-Date.now(),this.tz=g.tz,this.mail=ue(this.mail,k,e),this.mailResult=null,this.phase="ready"}catch(s){this.error=W(s),this.phase="error"}}async clockAndZone(){if($()){const e=await be().catch(()=>({}));return{now:Date.now(),tz:typeof e["time.zone"]=="string"?e["time.zone"]:void 0}}const s=await ts(()=>import("./notifications-mock-BM0IrpNg.js"),__vite__mapDeps([0]),import.meta.url);return{now:s.notifyMock().clock,tz:s.MOCK_TZ}}async loadUsers(){if(!$())return Rt;try{const{listUsers:s}=await ts(async()=>{const{listUsers:e}=await import("./access-BEtCnyHG.js");return{listUsers:e}},__vite__mapDeps([0]),import.meta.url);return(await s()).users.filter(e=>e.active).map(e=>({id:e.id,name:e.name||e.username}))}catch{return null}}async countDevices(){if(!$())return(await ts(async()=>{const{notifyMock:s}=await import("./notifications-mock-BM0IrpNg.js");return{notifyMock:s}},__vite__mapDeps([0]),import.meta.url)).notifyMock().registered;try{return(await Cs()).subscriptions.length}catch{return 0}}say(s,e=!1){this.toast={text:s,bad:e},window.clearTimeout(this.toastTimer),this.toastTimer=window.setTimeout(()=>this.toast=null,3e3)}enqueue(s){this.chain=this.chain.then(s).catch(()=>{})}async conflict(s){this.say(W(s),!0),await this.load()}patchSettings(s){if(!this.settings)return;this.settings={...this.settings,...s};const e=me(gs(this.settings));this.invalid=e,!e&&this.enqueue(async()=>{if(this.settings)try{const t=await I().saveSettings(gs(this.settings),this.rev);this.rev=t.revision,this.say(a("נשמר"))}catch(t){await this.conflict(t)}})}patchPolicy(s,e){const t=this.policies.find(n=>n.source===s);if(!t)return;let i;try{i=e(t)}catch(n){this.say(W(n),!0);return}this.policies=this.policies.map(n=>n.source===s?i:n),this.enqueue(async()=>{const n=this.policies.find(r=>r.source===s);if(n)try{const r=await I().savePolicy(s,ve(n),n.revision);this.policies=this.policies.map(o=>o.source===s?{...o,revision:r.revision}:o),this.say(a("נשמר"))}catch(r){await this.conflict(r)}})}setSec(s){const e=fs(s);e&&(this.sec=e)}mailBody(){const s=this.mail,e={host:s.host.trim(),port:Number(s.port),security:s.security,user:s.user.trim(),from:s.from.trim(),recipients:as(s.recipients),waiting:as(s.waiting),link_base:s.linkBase.trim(),by_person:s.byPerson};return s.pwEdit&&s.password&&(e.password=s.password),fe(e)?null:e}async saveMail(){const s=this.mailBody();if(!s){this.mailError=is.email_invalid;return}this.mailError="",this.mailBusy="save";try{const e=await I().saveEmail(s);this.settings&&(this.settings={...this.settings,email:e}),this.mailResult=null,this.mail={...this.mail,password:"",pwEdit:!e.password_set},this.say(a("הגדרות הדואר נשמרו"))}catch(e){this.mailError=W(e)}finally{this.mailBusy=null}}async testMail(){this.mailBusy="test",this.mailError="";try{this.mailResult=await I().testEmail();const s=await I().settings().catch(()=>null);s&&this.settings&&(this.settings={...this.settings,email:s.email})}catch(s){this.mailResult=null,this.mailError=W(s)}finally{this.mailBusy=null}}openPicker(s){const e=s==="esc"?Array.isArray(this.settings?.escalation.to)?this.settings?.escalation.to:[]:this.policies.find(t=>t.source===s)?.recipients.user_ids??[];this.picker={target:s,selected:[...e]}}savePicker(){const s=this.picker;if(!(!s||!s.selected.length)){if(s.target==="esc")this.patchSettings({escalation:{...this.settings.escalation,to:s.selected}});else{const e=s.selected;this.patchPolicy(s.target,t=>({...t,recipients:{rule:"users",user_ids:e}}))}this.picker=null}}sevSeg(s,e){return l`<span class="sevseg" role="radiogroup" aria-label=${a("חומרה")}>${ws.slice().reverse().map(t=>l`<button type="button" role="radio" aria-checked=${String(e===t)} data-pol-sev=${`${s}:${t}`} style=${`--sev:var(--nt-sev-${t})`} title=${V[t]} @click=${()=>this.patchPolicy(s,i=>ge(i,t))}><i aria-hidden="true"></i>${V[t]}</button>`)}</span>`}whoSel(s){const e=we.includes(s.source),t=this.settings?$e(s,this.settings):s.recipients.rule,i=e?t:s.recipients.rule;return l`<sw-field><select class="inp sm" data-pol-who=${s.source} aria-label=${a("מי מקבל")} ?disabled=${e} @change=${n=>{const r=n.target.value;r==="users"?(this.openPicker(s.source),n.target.value=i):this.patchPolicy(s.source,o=>ye(o,r))}}>${(os.includes(i)?os:[...os,i]).map(n=>l`<option value=${n} .selected=${i===n}>${n==="users"&&s.recipients.rule==="users"?`${$s.users} (${s.recipients.user_ids?.length??0})`:$s[n]}</option>`)}</select></sw-field>`}chans(s){const e=this.settings,t=F(s,"webpush",e),i=F(s,"email",e),n=F(s,"app",e),r=F(s,"whatsapp",e,this.wa),o=F(s,"announce",e),v={email:a('הדוא"ל לא מוגדר'),whatsapp:a("וואטסאפ כבוי")},g=(x,k,P)=>l`<button type="button" class=${ks({chip:!0,unconf:k.note==="unconfigured"})} aria-pressed=${String(k.on)} data-pol-ch=${`${s.source}:${x}`} title=${k.note==="unconfigured"?v[x]??"":""} @click=${()=>this.patchPolicy(s.source,Hs=>Ye(Hs,x,!k.on))}>${c(P)}${q[x]}</button>`;return l`<span class="chs"><span class="chip lock" title=${a("תמיד")}>${c("inbox")}${q.inbox}</span>${g("webpush",t,"phone")}${g("email",i,"mail")}${g("app",n,"phone")}${g("whatsapp",r,"chat")}${g("announce",o,"horn")}<span class="chip soon" role="img" title=${a("Companion – בקרוב")} aria-label=${a("Companion – בקרוב")}>${c("phone")}</span></span>`}tog(s,e,t,i,n=!1){return l`<sw-toggle .checked=${ps(s)} label=${t} labelHidden ?disabled=${n} data-tog=${e} @change=${cs(s,i)}></sw-toggle>`}polToggle(s){return l`<sw-toggle .checked=${ps(s.enabled)} label=${a("פעיל")} labelHidden data-pol-on=${s.source} @change=${cs(s.enabled,()=>this.patchPolicy(s.source,e=>({...e,enabled:!e.enabled})))}></sw-toggle>`}renderSources(){const s=xe("nvr")?this.policies:this.policies.filter(o=>!ke(o.source)),e=_e(s,[...zs,...Xe,...Ze,...st,...et,...tt,...at]),t=s.length,i=o=>o==="rule.alert"||zs.find(v=>v.key===o)?.rulesOnly===!0,n=this.settings;let r;return this.phone?r=l`<div class="scards">${e.flatMap(o=>o.rows).map(({info:o,policy:v})=>l`<section class="glass scard ${v.enabled?"":"off"}" data-pol-row=${v.source}>
        <div class="top"><span class="nm"><span class="ring">${c(o.icon)}</span></span><b>${o.label}</b>${this.polToggle(v)}</div>
        <div class="ln"><small>${a("חומרה")}</small>${i(v.source)?l`<span class="tag">${a("לפי החוק")}</span>`:this.sevSeg(v.source,v.severity)}</div>
        <div class="ln"><small>${a("מי מקבל")}</small>${this.whoSel(v)}</div>
        <div class="ln"><small>${a("ערוצים")}</small>${this.chans(v)}</div></section>`)}</div>`:r=l`<div class="mxw"><table class="mx"><colgroup><col style="width:18%"><col style="width:6%"><col style="width:22%"><col style="width:16%"><col></colgroup>
        <thead><tr><th>${a("מקור")}</th><th class="c">${a("פעיל")}</th><th>${a("חומרה")}</th><th>${a("מי מקבל")}</th><th>${a("ערוצים")}</th></tr></thead>
        <tbody>${e.map(o=>l`<tr class="cat"><td colspan="5">${c(o.icon)}${o.label}</td></tr>${o.rows.map(({info:v,policy:g})=>l`<tr class=${g.enabled?"":"off"} data-pol-row=${g.source}>
          <td class="keep"><span class="nm"><span class="ring">${c(v.icon)}</span><b>${v.label}</b></span></td>
          <td class="c keep">${this.polToggle(g)}</td>
          <td>${i(g.source)?l`<span class="tag">${a("לפי החוק")}</span>`:this.sevSeg(g.source,g.severity)}</td>
          <td>${this.whoSel(g)}</td><td>${this.chans(g)}</td></tr>`)}`)}</tbody></table></div>`,l`<section class="glass sec" data-set-section="sources" id="sec-sources"><header><h2>${c("list")}${S[0].label}</h2><div class="sp"><span class="tag soon">${c("phone")}${a("Companion – בקרוב")}</span><span class="tag" data-pol-count>${a("{n} מתוך {total} פעילים",{n:ze(this.policies),total:t})}</span></div></header>
      <div class="frow"><div class="l"><b>${a("כשל בתזמון או באוטומציה מגיע אל")}</b></div><div class="r"><sw-segmented size="sm" label=${a("כשל בתזמון או באוטומציה")} value=${n.failures_audience} @change=${o=>this.patchSettings({failures_audience:o.detail.value})}
        .options=${Se.map(o=>({value:o,label:o==="admins"?a("מנהלים"):a("כל מי שרואה"),attrs:{"data-failures-audience":o}}))}></sw-segmented></div></div>
      ${r}</section>`}renderQuiet(){const s=this.settings,e=s.quiet,t=!e.enabled;return l`<section class="glass sec" data-set-section="quiet" id="sec-quiet"><header><h2>${c("moon")}${S[1].label}</h2><div class="sp">${this.tog(e.enabled,"quiet-on",a("שעות שקט"),()=>this.patchSettings({quiet:{...e,enabled:!e.enabled}}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("שעות")}</b></div><div class="r"><input class="inp sm ltr" type="time" lang=${G()} data-quiet-from aria-label=${a("מהשעה")} style="inline-size:112px" .value=${e.from} ?disabled=${t} @change=${i=>this.setTime("from",i.target.value)} /><span>${a("עד")}</span><input class="inp sm ltr" type="time" lang=${G()} data-quiet-to aria-label=${a("עד השעה")} style="inline-size:112px" .value=${e.to} ?disabled=${t} @change=${i=>this.setTime("to",i.target.value)} /></div></div>
      ${this.invalid==="quiet_invalid"?l`<div class="errline" data-set-error>${is.quiet_invalid}</div>`:u}
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("ימים")}</b></div><div class="r"><div class="days" role="group" aria-label=${a("ימים")}>${Ee.map(i=>l`<button type="button" aria-pressed=${String(e.days.includes(i))} data-quiet-day=${i} ?disabled=${t} @click=${()=>this.patchSettings({quiet:{...e,days:Ce(e.days,i)}})}>${Oe[i]}</button>`)}</div></div></div>
      <div class="frow ${t?"dis":""}" style="align-items:flex-start"><div class="l"><b>${a("מה עובר בשעות שקט")}</b></div></div>
      <table class="qmx ${t?"dis":""}"><thead><tr><th>${a("חומרה")}</th><th>${q.webpush}</th><th>${q.email}</th><th>${q.whatsapp}</th><th>Companion</th></tr></thead><tbody>${ws.slice().reverse().map(i=>l`<tr><td><span class="sv" style=${`--sev:var(--nt-sev-${i})`}><i></i>${V[i]}</span></td>
        ${["webpush","email","whatsapp"].map(n=>l`<td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[i][n]??!1)} aria-label=${`${V[i]} · ${q[n]}`} data-pass=${`${i}:${n}`} ?disabled=${t} @click=${()=>this.patchSettings({pass_through:qe(s.pass_through,i,n)})}>${c("check")}</button></td>`)}
        <td><button type="button" class="chk" role="checkbox" aria-checked=${String(s.pass_through[i].ha_mobile)} aria-label=${a("Companion – בקרוב")} disabled>${c("check")}</button></td></tr>`)}</tbody></table></section>
      <section class="glass sec" data-set-section="quiet-windows" id="sec-quiet-windows"><header><h2>${c("moon")}${b("title")}</h2></header><system-quiet-windows></system-quiet-windows></section>`}setTime(s,e){!this.settings||!Number.isFinite(Te(e))||this.patchSettings({quiet:{...this.settings.quiet,[s]:e}})}renderEsc(){const e=this.settings.escalation,t=!e.enabled,i=e.to!=="managers",n=o=>this.patchSettings({escalation:{...e,...o}}),r=Ae(e,842,this.nameOf);return l`<section class="glass sec" data-set-section="esc" id="sec-esc"><header><h2>${c("escal")}${S[2].label}</h2><div class="sp">${this.tog(e.enabled,"esc-on",a("הסלמה"),()=>n({enabled:!e.enabled}))}</div></header>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("אחרי")}</b><small>${a("קריטי בלי אישור")}</small></div><div class="r"><span class="stp"><button type="button" data-esc-step="-1" aria-label=${a("פחות")} @click=${()=>this.patchSettings({escalation:ys(e,-1)})}>${c("minus")}</button><span class="vv" data-esc-min><span class="n">${e.after_min}</span><small>${a("דק׳")}</small></span><button type="button" data-esc-step="1" aria-label=${a("יותר")} @click=${()=>this.patchSettings({escalation:ys(e,1)})}>${c("plus")}</button></span></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("שלבים")}</b></div><div class="r"><sw-segmented size="sm" label=${a("שלבים")} value=${String(e.steps)} @change=${o=>n({steps:Number(o.detail.value)})}
        .options=${[1,2,3].map(o=>({value:String(o),label:String(o),attrs:{"data-esc-steps":String(o)}}))}></sw-segmented></div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("אל")}</b></div><div class="r"><sw-segmented size="sm" label=${a("אל")} value=${i?"users":"managers"} @change=${o=>o.detail.value==="users"?this.openPicker("esc"):n({to:"managers"})}
        .options=${[{value:"managers",label:a("מנהלי התראות"),attrs:{"data-esc-to":"managers"}},{value:"users",label:a("משתמשים נבחרים"),attrs:{"data-esc-to":"users"}}]}></sw-segmented>${i?l`<span class="tag" data-esc-names>${this.nameOf(e.to)}</span>`:u}</div></div>
      <div class="frow ${t?"dis":""}"><div class="l"><b>${a("נעצרת באישור")}</b></div><div class="r"><span class="tag ok">${c("lock")}${a("תמיד")}</span></div></div>
      ${this.invalid==="escalation_invalid"?l`<div class="errline" data-set-error>${is.escalation_invalid}</div>`:u}
      <div class="escprev ${t?"dis":""}" data-esc-preview><div class="tl">${r.map(o=>l`<div class="ev ${o.kind}"><span class="t">${o.clock}</span><span class="d"><i></i></span><span class="b"><b>${o.title}</b><small>${o.sub}</small></span></div>`)}</div></div></section>`}lockPhone(s,e){const t=Pe(s,this.tz);return l`<div class=${ks({lphone:!0,sel:e})} data-lock-phone=${s} data-lock-selected=${String(e)}><span class="notch"></span><span class="llabel">${c("lock")}${xs[s]}</span>
      <div class="ltime n">14:10</div><div class="ldate">${a("יום רביעי, 1 באוקטובר")}</div>
      <div class="lcards">${(s==="generic"?t.slice(0,1):t).map(i=>l`<div class="pushcard" data-push-card><div class="ph"><span class="app">S</span>Arx<span class="ago">${i.ago}</span></div><b>${i.title}</b><p>${i.body}</p>
        <div class="acts">${i.actions.map(n=>l`<span class=${n.id==="open_door"?"door":""}>${c(n.id==="open"?"open":n.id==="ack"?"checkAll":n.id==="snooze"?"snooze":"doorOpen")}${n.label}</span>`)}</div></div>`)}</div></div>`}renderLock(){const s=this.settings;return l`<section class="glass sec" data-set-section="lock" id="sec-lock"><header><h2>${c("lock")}${S[3].label}</h2></header>
      <div class="frow"><div class="l"><b>${a("רמת פירוט")}</b></div><div class="r"><sw-segmented label=${a("רמת פירוט")} value=${s.lockscreen} @change=${e=>this.patchSettings({lockscreen:e.detail.value})}
        .options=${Re.map(e=>({value:e,label:xs[e],attrs:{"data-lock-level":e}}))}></sw-segmented></div></div>
      <div class="lockrow" data-lock-preview>${["generic","type_place","full"].map(e=>this.lockPhone(e,s.lockscreen===e))}</div>
      <div class="frow dis"><div class="l"><b>${a("תמונה מהמצלמה בהתראה")}</b><small>${a("התמונה נפתחת רק בתוך Arx")}</small></div><div class="r"><span class="tag soon">${a("בקרוב")}</span>${this.tog(!1,"image-in-push",a("תמונה בהתראה"),()=>{},!0)}</div></div>
      <div class="frow dis"><div class="l"><b>${a('צליל קריטי שעוקף "נא לא להפריע"')}</b><small>${a("בטיחות בלבד · טלפוני Companion")}</small></div><div class="r"><span class="tag soon">${a("בקרוב")}</span>${this.tog(s.companion.critical_sound_safety,"critical-sound",a("צליל קריטי"),()=>{},!0)}</div></div></section>`}renderKeep(){const s=this.settings;return l`<section class="glass sec" data-set-section="keep" id="sec-keep"><header><h2>${c("calendar")}${S[4].label}</h2></header>
      <div class="frow"><div class="l"><b>${a("התראות")}</b></div><div class="r"><sw-segmented size="sm" label=${a("שמירת התראות")} value=${String(s.retention_days)} @change=${e=>this.patchSettings({retention_days:Number(e.detail.value)})}
        .options=${Le.map(e=>({value:String(e),label:String(e),attrs:{"data-keep":String(e)}}))}></sw-segmented><span>${a("ימים")}</span></div></div>
      <div class="frow"><div class="l"><b>${a("יומן מסירה")}</b></div><div class="r"><span class="tag">${Ne(s.deliveries_retention_days,a("ימים"),e=>l`<span class="n">${e}</span>`)}</span></div></div></section>`}renderMail(){const s=this.settings,e=this.mail,t=s.email,i=r=>this.mail={...this.mail,...r},n=this.mailResult?this.mailResult.ok?l`<span class="tag ok" data-mail-result="ok">${c("check")}${_s(this.mailResult)}</span>`:l`<span class="tag bad" data-mail-result="bad">${c("warning")}${_s(this.mailResult)}</span>`:t.last_test?l`<span class="tag ${t.last_test.ok?"ok":"bad"}" data-mail-last>${c(t.last_test.ok?"check":"warning")}${t.last_test.ok?`${a("נבדק {time}",{time:Ie(t.last_test.at,this.tz)})} · ${a("תקין")}`:`${a("הבדיקה נכשלה")} · ${t.last_test.detail}`}</span>`:l`<span class="tag" data-mail-last>${t.configured?a("לא נבדק"):a("לא מוגדר")}</span>`;return l`<section class="glass sec" data-set-section="mail" id="sec-mail"><header><h2>${c("mail")}${S[5].label}</h2><div class="sp">${n}</div></header>
      <div class="fgrid">
        <label>${a("שרת")}<input class="inp ltr" data-mail-host .value=${e.host} @input=${r=>i({host:r.target.value})} /></label>
        <label>${a("פורט")}<input class="inp ltr" inputmode="numeric" data-mail-port .value=${e.port} @input=${r=>i({port:r.target.value})} /></label>
        <label>${a("אבטחה")}<sw-field><select class="inp" data-mail-security @change=${r=>i({security:r.target.value})}>${["starttls","tls","none"].map(r=>l`<option value=${r} .selected=${e.security===r}>${r==="none"?a("ללא"):r==="tls"?"TLS":"STARTTLS"}</option>`)}</select></sw-field></label>
        <label>${a("משתמש")}<input class="inp ltr" data-mail-user .value=${e.user} @input=${r=>i({user:r.target.value})} /></label>
        <label>${a("סיסמה")}<span style="display:flex;gap:8px"><input class="inp ltr" type="password" autocomplete="new-password" data-mail-password style="flex:1" .value=${e.pwEdit?e.password:"••••••••••"} ?readonly=${!e.pwEdit} @input=${r=>i({password:r.target.value})} />${t.password_set&&!e.pwEdit?l`<button type="button" class="btn quiet sm" data-mail-pw-change @click=${()=>i({pwEdit:!0,password:""})}>${a("החלפה")}</button>`:u}</span></label>
        <label>${a("מאת")}<input class="inp ltr" data-mail-from .value=${e.from} @input=${r=>i({from:r.target.value})} /></label>
        <div class="w2"><label>${a("נמענים")}<input class="inp ltr" data-mail-recipients aria-describedby="mail-recipients-note" .value=${e.recipients} @input=${r=>i({recipients:r.target.value})} /></label><small id="mail-recipients-note" data-mail-recipients-note>${He(e,t).map(r=>l`<div>${r}</div>`)}</small></div>
        <label class="w2">${a("כתובת Arx לקישור")}<input class="inp ltr" data-mail-linkbase placeholder="https://" .value=${e.linkBase} @input=${r=>i({linkBase:r.target.value})} /></label>
      </div>
      ${as(e.waiting).map(r=>this.renderMailWaiting(r))}
      <div class="frow"><div class="l"><b>${a("לפי ההרשאות של המשתמש")}</b><small>${a("כתובת של משתמש ב־Arx מקבלת רק התראות שפתוחות לו")}</small></div><div class="r">${this.tog(e.byPerson,"mail-by-person",a("לפי ההרשאות של המשתמש"),()=>i({byPerson:!e.byPerson}))}</div></div>
      ${this.mailError?l`<div class="errline" data-mail-error role="alert">${this.mailError}</div>`:u}
      <div class="frow mailfoot"><button type="button" class="btn quiet" data-mail-test ?disabled=${this.mailBusy!==null||!t.configured} @click=${()=>void this.testMail()}>${c(this.mailBusy==="test"?"refresh":"send")}${this.mailBusy==="test"?a("שולח…"):a("שליחת בדיקה")}</button><button type="button" class="btn primary" data-mail-save ?disabled=${this.mailBusy!==null} @click=${()=>void this.saveMail()}>${a("שמירה")}</button></div></section>`}renderMailWaiting(s){const e=De(s),t=i=>{this.mail=Ge(this.mail,s,i),this.renderRoot.querySelector("[data-mail-recipients]")?.focus()};return l`<div class="frow" data-mail-waiting=${s}><div class="l"><b style="overflow-wrap:anywhere">${e}</b><small>${a("חזרה מהגיבוי ומחכה לאישור. עד אז לא נשלחות אליה התראות.")}</small></div>
      <div class="r"><button type="button" class="btn quiet sm" data-mail-waiting-off aria-label=${a("הסרת הכתובת {address}",{address:e})} @click=${()=>t(!1)}>${a("הסרה")}</button><button type="button" class="btn sm" data-mail-waiting-ok aria-label=${a("אישור הכתובת {address}",{address:e})} @click=${()=>t(!0)}>${a("אישור הכתובת")}</button></div></div>`}renderWa(){return l`<div data-set-section="wa" id="sec-wa"><notify-whatsapp-section section-id="wa-inner" @notify-saved=${s=>{this.say(s.detail.text),L().view().then(e=>this.wa=e).catch(()=>{}),this.renderRoot.querySelectorAll("notify-whatsapp-mine").forEach(e=>e.reload())}}></notify-whatsapp-section></div>`}renderChannels(){const s=this.settings,e=ns("webpush",s,this.devices),t=ns("email",s,this.devices),i=ns("whatsapp",s,this.devices,this.wa?{enabled:this.wa.enabled,mapped:this.wa.account.mapped}:null),n=Me(this.policies),r=(o,v)=>l`<span class="tag ${o==="on"||o==="always"?"ok":o==="soon"?"soon":""}">${o==="on"||o==="always"?a("פעיל"):v}</span>`;return l`<section class="glass sec" data-set-section="chan" id="sec-chan"><header><h2>${c("phone")}${S[7].label}</h2></header>
      <div class="frow"><div class="l"><b>${a("מרכז ההתראות במחשב")}</b></div><div class="r"><sw-segmented size="sm" label=${a("מרכז ההתראות במחשב")} value=${s.center_layout} @change=${o=>this.patchSettings({center_layout:o.detail.value})}
        .options=${Be.map(o=>({value:o,label:Ue[o],attrs:{"data-layout":o}}))}></sw-segmented></div></div>
      <div class="chgrid">
        <div class="chc" data-channel="inbox"><span class="ring">${c("inbox")}</span><b>${a("מרכז ההתראות")}</b><small>${a("פעיל תמיד · לכל המשתמשים")}</small>${r("always","")}</div>
        <div class="chc" data-channel="webpush"><span class="ring">${c("phone")}</span><b>${a("דחיפה (Arx)")}</b><small>${e.state==="on"?a("{n} מכשירים רשומים אצלך",{n:this.devices}):e.text}</small>${r(e.state,e.text)}</div>
        <div class="chc" data-channel="email"><span class="ring">${c("mail")}</span><b>${a('דוא"ל')}</b><small>${t.state==="on"?a("תקלות מערכת וגיבויים"):a("לא מוגדר")}</small>${r(t.state,t.text)}</div>
        <div class="chc" data-channel="app"><span class="ring">${c("phone")}</span><b>${a("אפליקציה לנייד")}</b><small>${a("לפי המכשירים שנרשמו באפליקציה · שעות השקט כמו דחיפה")}</small>${r("on","")}</div>
        <div class="chc soon" data-channel="ha_mobile"><span class="ring">${c("phone")}</span><b>Companion</b><small>${a("טלפונים לפי משתמש")}</small><span class="tag soon">${a("בקרוב")}</span></div>
        <div class="chc" data-channel="whatsapp"><span class="ring">${c("chat")}</span><b>WhatsApp</b><small>${i.text}</small>${r(i.state,i.text)}</div>
        <div class="chc" data-channel="announce"><span class="ring">${c("horn")}</span><b>${q.announce}</b><small>${n.state==="on"?n.text:a("נשמעת ברמקול שנבחר בהגדרות ההכרזות")}</small>${r(n.state,n.text)}</div>
      </div>
      <div class="devbox"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></div></section>`}renderLog(){const s=je(this.stats),e=We(this.log,this.onlyFailed),t=Fe(this.log);return l`<section class="glass sec" data-set-section="log" id="sec-log"><header><h2>${c("inbox")}${S[8].label}</h2><div class="sp"><span class="tag" data-log-window>${Nt()}</span><sw-segmented size="sm" label=${a("סינון היומן")} value=${this.onlyFailed?"failed":"all"} @change=${i=>this.onlyFailed=i.detail.value==="failed"}
        .options=${[{value:"all",label:a("הכל"),attrs:{"data-log-filter":"all"}},{value:"failed",label:a("רק כשלים"),count:t||void 0,attrs:{"data-log-filter":"failed"}}]}></sw-segmented></div></header>
      <div class="fails" data-fail-panel>${s.map(i=>l`<div class="fstat ${i.tone}" data-fail-card=${i.channel}><span class="ch">${i.label} · ${a("24 שעות")}</span><b class="n">${i.failed>0?i.failed:i.sent}</b><small>${i.failed>0?a("נכשלו"):a("נשלחו")}${i.skipped?` · ${a("{n} התראות לא נשלחו",{n:i.skipped})}`:""}</small></div>`)}</div>
      <sw-table static-rows data-log-table .columns=${this.logColumns()} .rows=${e}
        .rowAttrs=${i=>({"data-log-row":String(i.id),"data-log-status":String(i.status)})}><div slot="empty" class="lg-empty" data-log-empty>${a("אין רשומות")}</div></sw-table></section>`}logColumns(){const s=t=>Je(t.reason,t.channel)||"—",e=t=>this.titles[t.notification_id]??"—";return[{key:"at",label:a("שעה"),kind:"muted",render:t=>Qe(t.at,this.now,this.tz)},{key:"title",label:a("התראה"),kind:"truncate",cellTitle:e,render:e},{key:"user",label:a("משתמש"),render:t=>t.user_display},{key:"channel",label:a("ערוץ"),render:t=>q[t.channel]},{key:"status",label:a("מצב"),kind:"status",render:t=>l`<span class="chip" data-tone=${Lt[t.status]??u}>${Ke[t.status]}</span>`},{key:"reason",label:a("סיבה"),kind:"truncate",cellTitle:s,render:s}]}renderPicker(){const s=this.picker;if(!s)return u;const e=this.users;return l`<sw-dialog open heading=${a("משתמשים נבחרים")} data-user-picker @close=${()=>this.picker=null}>
      ${e&&e.length?l`<div class="pick" role="group">${e.map(t=>l`<button type="button" role="checkbox" aria-checked=${String(s.selected.includes(t.id))} data-pick=${t.id} @click=${()=>this.picker={...s,selected:s.selected.includes(t.id)?s.selected.filter(i=>i!==t.id):[...s.selected,t.id]}}><span class="chk" aria-hidden="true" data-on=${String(s.selected.includes(t.id))} style=${s.selected.includes(t.id)?"background:var(--dv-accent);border-color:transparent":""}>${c("check")}</span>${t.name}</button>`)}</div>`:l`<div class="errline">${a("רשימת המשתמשים לא זמינה")}</div>`}
      <button slot="footer" type="button" class="btn quiet" @click=${()=>this.picker=null}>${a("ביטול")}</button>
      <button slot="footer" type="button" class="btn primary" data-pick-save ?disabled=${!s.selected.length} @click=${()=>this.savePicker()}>${a("שמירה")}</button>
    </sw-dialog>`}renderBody(){if(this.phase==="loading")return l`<div class="skbox" data-set-state="loading" aria-busy="true"><span class="skl"></span><span class="skl"></span><span class="skl"></span></div>`;if(this.phase==="error")return l`<div class="errbar" role="alert" data-set-state="error">${c("warning")}<span>${this.error||a("לא ניתן לטעון את ההגדרות")}</span><button type="button" class="btn sm" data-set-retry @click=${()=>void this.load()}>${c("refresh")}${a("נסה שוב")}</button></div>`;if(this.phase==="user")return l`<div class="secs" data-set-state="user"><section class="glass sec"><arx-notifications-settings devices-only embedded></arx-notifications-settings><notify-whatsapp-mine></notify-whatsapp-mine></section></div>`;const s={sources:()=>this.renderSources(),quiet:()=>this.renderQuiet(),esc:()=>this.renderEsc(),lock:()=>this.renderLock(),keep:()=>this.renderKeep(),mail:()=>this.renderMail(),wa:()=>this.renderWa(),chan:()=>this.renderChannels(),log:()=>this.renderLog()};return l`<div class="set" data-set-state="ready"><sw-tabs variant="underline" class="settabs" data-set-tabs group-label=${a("מדורים")} panel="set-panel" .items=${S.map(e=>({id:e.id,label:e.label}))} .active=${this.sec} @change=${e=>this.setSec(e.detail.id)}></sw-tabs>
      <div class="secs" id="set-panel" data-set-panel=${this.sec}>${s[this.sec]()}</div></div>`}render(){return l`<sw-page class="page" heading=${a("התראות")} crumbs=${a("מערכת")} data-notify-settings data-phase=${this.phase}>
      ${this.renderBody()}
    </sw-page>
    ${this.renderPicker()}
    ${this.toast?l`<div class="toast ${this.toast.bad?"bad":""}" role="status" data-set-toast ${Ve()}>${c(this.toast.bad?"warning":"check")}${this.toast.text}</div>`:u}`}};m.styles=[lt,hs,rt,us,bs,D`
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
    `];f([Z()],m.prototype,"section",2);f([h()],m.prototype,"phase",2);f([h()],m.prototype,"error",2);f([h()],m.prototype,"settings",2);f([h()],m.prototype,"policies",2);f([h()],m.prototype,"stats",2);f([h()],m.prototype,"log",2);f([h()],m.prototype,"titles",2);f([h()],m.prototype,"users",2);f([h()],m.prototype,"devices",2);f([h()],m.prototype,"wa",2);f([h()],m.prototype,"onlyFailed",2);f([h()],m.prototype,"sec",2);f([h()],m.prototype,"phone",2);f([h()],m.prototype,"toast",2);f([h()],m.prototype,"invalid",2);f([h()],m.prototype,"mail",2);f([h()],m.prototype,"mailBusy",2);f([h()],m.prototype,"mailResult",2);f([h()],m.prototype,"mailError",2);f([h()],m.prototype,"picker",2);f([h()],m.prototype,"now",2);f([h()],m.prototype,"tz",2);m=f([B("system-notifications")],m);export{m as SystemNotifications};
