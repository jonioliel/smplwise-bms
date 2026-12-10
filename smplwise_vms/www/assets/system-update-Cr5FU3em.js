import{c as z,bn as j,cR as n,o as v,bg as H,j as O,z as _,k as l,a as T,oB as x,A as p,cA as d,b as a,m as U,oC as K,aL as S,jx as B,p as J,oD as D,q as $,oE as Y,oF as X,oG as Q,n7 as V,ds as Z,ae as P,aT as tt,ad as et,oH as at,oI as R,oJ as st}from"./index-BD0daTe0.js";import{a as rt}from"./settings-CugJAcdC.js";import{t as i}from"./system-b-DNPPLFTX.js";import"./sw-logo-art-PLtEZJxU.js";const it=new Set(["internal_error","database_busy"]);function nt(t){return t instanceof z?t.status===401||t.status===502||t.status===503||t.status===504||t.status===0||t.code.startsWith("http_5")||t.status===500&&it.has(t.code):!0}const ot=["succeeded","failed","abandoned"],y=t=>!!t&&ot.includes(t);function F(){try{if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID()}catch{}return Array.from({length:4},()=>Math.random().toString(16).slice(2,10).padEnd(8,"0")).join("-")}const dt=t=>j("system/update/apply",{method:"POST",body:JSON.stringify({...t,confirm:!0})}),lt=t=>j("system/update/restart-platform",{method:"POST",body:JSON.stringify({confirm:!0,idempotency_key:t})}),ct=t=>H(`system/update/runs/${encodeURIComponent(t)}`);function E(t){if(t instanceof z)switch(t.code){case"update_in_progress":return{kind:"in_progress"};case"update_running":return{kind:"update_running"};case"update_not_available":return{kind:"not_available"};case"target_version_mismatch":return{kind:"version_mismatch"};case"platform_busy":return{kind:"busy"};case"nvr_write_in_progress":return{kind:"nvr_write"};case"idempotency_key_reused":return{kind:"key_reused"};case"platform_not_permitted":return{kind:"not_permitted"};case"infrastructure_unreachable":return{kind:"unreachable"};case"restart_manual":return{kind:"manual"};case"self_update_disabled":return{kind:"disabled"};case"rate_limited":{const e=Number((t.body.details??{}).retry_after_s);return{kind:"too_soon",wait:Number.isFinite(e)&&e>0?e:null}}case"forbidden":case"cross_site_refused":return{kind:"forbidden"};default:return t.status===429?{kind:"too_soon",wait:null}:t.status===403?{kind:"forbidden"}:t.status===404?{kind:"manual"}:{kind:"error",message:t.body.user_message||""}}return{kind:"error",message:""}}function I(t,e="update"){switch(t.kind){case"in_progress":return n("עדכון או הפעלה מחדש אחרת עדיין מתבצעים.");case"update_running":return n("מתבצע עדכון, נסו שוב בסיום.");case"not_available":return n("אין עדכון זמין. בדקו שוב אם יש עדכון.");case"version_mismatch":return n("הגרסה האחרונה השתנתה. בדקו שוב אם יש עדכון.");case"busy":return n("תשתית המערכת עסוקה כרגע. נסו שוב בעוד כמה דקות.");case"nvr_write":return n("מתבצעת כעת פעולה במכשירי ההקלטה. נסו שוב כשתסתיים.");case"key_reused":return n("הבקשה כבר נשלחה. רעננו את העמוד.");case"too_soon":return t.wait?n("עדכון הופעל לאחרונה. נסו שוב בעוד {v} דקות.",{v:Math.max(1,Math.ceil(t.wait/60))}):n("עדכון הופעל לאחרונה. נסו שוב בעוד כמה דקות.");case"not_permitted":return e==="update"?n("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה."):n("חסרה הרשאה בתשתית המערכת, ולכן אי אפשר להפעיל אותה מחדש.");case"unreachable":return n("תשתית המערכת אינה זמינה כרגע.");case"forbidden":return n("אין הרשאה לבצע את הפעולה.");case"manual":return n("אי אפשר להפעיל מחדש מכאן. יש להפעיל את השירות ידנית.");case"disabled":return v("selfUpdate.disabledRefused");default:return t.message||n("הפעולה נכשלה. נסו שוב.")}}const M=[{id:"backup",label:n("גיבוי")},{id:"install",label:n("הורדה והתקנה")},{id:"restart",label:n("הפעלה מחדש")},{id:"verify",label:n("בדיקת תקינות")}],pt=[{id:"config",label:n("בדיקת תצורה")},{id:"platform",label:n("הפעלה מחדש של תשתית המערכת")},{id:"verify",label:n("בדיקת תקינות")}];function ut(t){if(t.kind==="platform_restart"){const r=t.state==="succeeded"?3:t.state==="verifying"?2:t.state==="restarting"?1:0;return{steps:pt,current:r}}const e=t.backup||t.backup_requested?M:M.filter(r=>r.id!=="backup"),s=t.state==="backing_up"?"backup":t.state==="verifying"?"verify":t.state==="restarting"?"restart":"install",o=t.state==="succeeded"?e.length:Math.max(0,e.findIndex(r=>r.id===s));return{steps:e,current:o}}function ht(t){if(t.state==="abandoned")return t.kind==="update"?n("העדכון לא הסתיים בזמן. ייתכן שהוא עדיין מתבצע או שנעצר באמצע."):n("ההפעלה מחדש לא הסתיימה בזמן.");switch(t.error_code){case"platform_not_permitted":return n("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה.");case"infrastructure_unreachable":return n("תשתית המערכת אינה זמינה, ולכן הפעולה לא בוצעה.");case"infrastructure_busy":return n("תשתית המערכת עסוקה. הפעולה לא בוצעה. נסו שוב בעוד כמה דקות.");case"infrastructure_error":return n("תשתית המערכת החזירה שגיאה, והפעולה לא הושלמה.");case"update_job_failed":return n("ההורדה או ההתקנה נכשלו. הגרסה הקודמת נשארה במקומה.");case"version_unchanged":return n("העדכון לא הוחל: המערכת חזרה באותה גרסה.");case"version_unexpected":return n("המערכת חזרה בגרסה לא צפויה.");case"interrupted":return n("הפעולה נקטעה לפני שהסתיימה.");case"restart_loop":return n("הגרסה החדשה לא עולה כראוי והמערכת מופעלת מחדש שוב ושוב.");case"health_check_failed":return n("המערכת התעדכנה אך בדיקת התקינות נכשלה.");case"timeout":return n("הפעולה לא הסתיימה בזמן.");case"platform_config_invalid":return n("בדיקת התצורה של תשתית המערכת נכשלה, ולכן לא בוצעה הפעלה מחדש. תקנו את התצורה ונסו שוב.");case"restart_not_observed":return n("לא נצפתה הפעלה מחדש של תשתית המערכת, ולכן לא ידוע אם בוצעה. בדקו את מצב המערכת ונסו שוב אם צריך.");case"platform_not_back":return n("תשתית המערכת לא חזרה לפעולה בזמן.");case"bridge_not_loaded":return n("תשתית המערכת חזרה, אך הגשר שלה לא נטען.");case"self_update_disabled":return v("selfUpdate.disabledRun");default:return n("הפעולה נכשלה.")}}const wt=t=>t.kind==="update"&&(t.state==="abandoned"||["version_unchanged","version_unexpected","interrupted","restart_loop","health_check_failed","timeout","update_job_failed"].includes(t.error_code??"")),ft=n('בדפי הגיבויים של תשתית המערכת, בחרו את הגיבוי "לפני העדכון" ושחזרו ממנו את התוסף SmplWise Arx. השחזור מחזיר יחד את הגרסה והנתונים.'),C=n('התקינו מחדש את הגרסה הקודמת ושחזרו ב-Arx, בהגדרות ‹ גיבוי, את הקובץ "auto-pre-upgrade" שההערה שלו היא "before upgrade <הגרסה הקודמת> -> <הגרסה שממנה חוזרים>" - הגיבוי שנוצר כשעודכנתם לגרסה הזו. לא את האחרון: הפעלת הגרסה הקודמת יוצרת עותק "auto-pre-upgrade" חדש, ובו הנתונים של הגרסה החדשה.'),L=n("אם Arx אינו עולה: בדפי התוספים של תשתית המערכת הפעילו אותו.");function mt(t){return t==="confirmed"?{note:null,steps:[ft,n("לחלופין: {GUIDE_ARX_COPY}",{GUIDE_ARX_COPY:C}),n("{GUIDE_NOT_UP} או שחזרו את הגיבוי.",{GUIDE_NOT_UP:L})]}:{note:t==="requested"?n("ביקשתם גיבוי, אך תשתית המערכת לא אישרה שהוא נוצר. אל תסתמכו עליו."):null,steps:[C,L]}}var vt=Object.defineProperty,gt=Object.getOwnPropertyDescriptor,m=(t,e,s,o)=>{for(var r=o>1?void 0:o?gt(e,s):e,h=t.length-1,c;h>=0;h--)(c=t[h])&&(r=(o?c(e,s,r):c(r))||r);return o&&r&&vt(e,s,r),r};const N=2e3,bt=15e3,_t=90*6e4,yt=1200,$t=10*6e4;function kt(t){const e=Math.max(0,Math.floor(t/1e3));return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}let f=class extends T{constructor(){super(...arguments),this.runId="",this.initial=null,this.waitLimitMs=0,this.run=null,this.waiting=!1,this.gaveUp=!1,this.guidance=!1,this.now=Date.now(),this.notFound=!1,this.restartNeeded=!1,this.timer=0,this.tick=0,this.delay=N,this.downSince=0,this.stopped=!1}connectedCallback(){super.connectedCallback(),this.stopped=!1,this.tick=window.setInterval(()=>this.now=Date.now(),1e3),this.poll()}disconnectedCallback(){super.disconnectedCallback(),this.stopped=!0,window.clearTimeout(this.timer),window.clearInterval(this.tick)}limit(){if(this.waitLimitMs>0)return this.waitLimitMs;const t=this.run?.timeout_s??this.initial?.timeout_s;return t&&t>0?t*1e3:(this.run?.kind??this.initial?.kind??"update")==="update"?_t:$t}async poll(){if(!(this.stopped||!this.runId)){try{const t=await ct(this.runId);if(this.run=t,this.waiting=!1,this.downSince=0,this.delay=N,y(t.state)){this.afterSettled(t);return}}catch(t){if(!nt(t)){t instanceof z&&t.status===404&&(this.notFound=!0),this.waiting=!1,this.run||(this.gaveUp=!0);return}if(this.waiting=!0,this.downSince||(this.downSince=Date.now()),this.delay=Math.min(bt,Math.round(this.delay*1.5)),Date.now()-this.downSince>this.limit()){this.gaveUp=!0,this.waiting=!1;return}}this.timer=window.setTimeout(()=>void this.poll(),this.delay)}}afterSettled(t){if(t.kind==="update"&&t.state==="succeeded"&&x().then(s=>this.restartNeeded=s.requires_platform_restart===!0).catch(()=>{}),t.kind!=="update"||t.state!=="succeeded"||!t.to_version)return;let e="";try{e="2.61.0"}catch{return}if(!(!e||e===t.to_version)){try{const s="sw.update.reloaded";if(sessionStorage.getItem(s)===t.run_id)return;sessionStorage.setItem(s,t.run_id)}catch{return}window.location.reload()}}dismiss(){this.dispatchEvent(new CustomEvent("run-dismiss",{bubbles:!0,composed:!0,detail:{run:this.run}}))}elapsed(){const t=Date.parse(this.run?.started_at??this.initial?.started_at??"");return kt(Number.isNaN(t)?0:this.now-t)}view(){const t=this.run??this.initial;return{kind:t?.kind??"update",state:t?.state??"requested",backup:!!t?.backup,backup_requested:!!(t?.backup_requested??t?.backup),error_code:t?.error_code??null}}stillWorking(){const t=this.run??this.initial,e=t?.expected_s??(t?.kind==="platform_restart"?600:yt),s=Date.parse(t?.started_at??"");return Number.isNaN(s)?!1:(this.now-s)/1e3>e}renderGuidance(){const t=mt(this.run?.backup_state??this.initial?.backup_state);return a`<sw-card heading=${d("הוראות שחזור")} data-run-guidance data-run-backup-state=${this.run?.backup_state??this.initial?.backup_state??"unknown"}>
      ${t.note?a`<p class="reason" data-run-backup-note>${t.note}</p>`:p}
      <ol class="how">${t.steps.map(e=>a`<li>${e}</li>`)}</ol>
    </sw-card>`}renderOutcome(t){const e=this.run,s=t.kind==="update";if(e?.state==="succeeded")return a`<sw-card data-run-state="succeeded">
        <div class="stack">
          <div class="outcome ok"><sw-icon name="check" size=${22}></sw-icon><span data-run-outcome>${s?a`${d("המערכת עודכנה לגרסה")} <span class="ver">${e.to_version??""}</span>`:d("תשתית המערכת הופעלה מחדש")}</span></div>
          ${s&&this.restartNeeded?a`<p class="reason" data-run-restart-needed>${d("נדרשת הפעלה מחדש של תשתית המערכת")}</p>`:p}
          <div class="foot"><sw-button variant="primary" data-run-continue @click=${()=>this.dismiss()}>${d("המשך")}</sw-button></div>
        </div>
      </sw-card>`;const o=this.gaveUp&&!e?{kind:t.kind,state:"abandoned",error_code:"timeout"}:this.gaveUp&&e&&!y(e.state)?{kind:e.kind,state:"abandoned",error_code:"timeout"}:e??t,r=e&&y(e.state)?e.state:"abandoned",h=this.notFound?d("הפעולה לא נמצאה."):ht(o),c=s&&wt(o),W=r==="abandoned"?s?d("העדכון לא הסתיים"):d("ההפעלה מחדש לא הסתיימה"):s?d("העדכון נכשל"):d("ההפעלה מחדש נכשלה"),G=o.error_code??r;return a`<div class="stack" data-run-state=${r==="abandoned"?"abandoned":"failed"} data-run-error=${G}>
      <sw-card>
        <div class="stack">
          <div class="outcome bad"><sw-icon name="warning" size=${22}></sw-icon><span data-run-outcome>${W}</span></div>
          <p class="reason" data-run-reason>${h}</p>
          <div class="foot">
            ${c?a`<sw-button data-run-guidance-open aria-expanded=${this.guidance?"true":"false"} @click=${()=>this.guidance=!this.guidance}>${d("הוראות שחזור")}</sw-button>`:p}
            <sw-button variant="primary" data-run-close @click=${()=>this.dismiss()}>${d("סגור")}</sw-button>
          </div>
        </div>
      </sw-card>
      ${c&&this.guidance?this.renderGuidance():p}
    </div>`}render(){const t=this.view(),e=this.run;if(e&&y(e.state)||this.gaveUp||this.notFound)return this.renderOutcome(t);const{steps:s,current:o}=ut(t),r=e?.timeout_s??this.initial?.timeout_s;return a`<sw-card data-run-state=${e?.state??"requested"} data-run-kind=${t.kind}>
      <div class="stack">
        <ol class="steps" data-run-steps>
          ${s.map((h,c)=>a`<li class="step ${c<o?"done":c===o?"current":""}" data-run-step=${h.id} data-run-step-state=${c<o?"done":c===o?"current":"pending"}>
              <span class="mk">${c<o?a`<sw-icon name="check" size=${14}></sw-icon>`:c===o?a`<sw-icon name="refresh" size=${14}></sw-icon>`:p}</span><span>${h.label}</span>
            </li>`)}
        </ol>
        ${this.stillWorking()?a`<div class="wait" role="status" data-run-still-working><sw-icon name="clock" size=${18}></sw-icon>${d("עדיין עובד…")}</div>`:p}
        ${this.waiting?a`<div class="wait" role="status" data-run-waiting><sw-icon name="clock" size=${18}></sw-icon>${d("ממתין לחזרת המערכת…")}</div>`:p}
        <div class="meta">
          <span>${d("זמן שעבר")}</span><span class="t" data-run-elapsed>${this.elapsed()}</span>
        </div>
        ${t.kind==="platform_restart"&&(e?.expected_s||r)?a`<span class="reason" data-run-expect>${d("עשוי להימשך עד {v} דקות",{v:Math.max(1,Math.round((e?.expected_s??r??600)/60))})}</span>`:p}
      </div>
    </sw-card>`}};f.styles=O`
    :host {
      display: block;
    }
    .stack {
      display: grid;
      gap: 12px;
    }
    .steps {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 4px;
    }
    .step {
      display: flex;
      align-items: center;
      gap: 12px;
      min-block-size: 44px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-md);
    }
    .step .mk {
      flex: none;
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      border: 2px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text-3);
    }
    .step.done {
      color: var(--sw-text-2);
    }
    .step.done .mk {
      background: var(--sw-live);
      border-color: var(--sw-live);
      color: var(--sw-text-inverse);
    }
    .step.current {
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-semibold);
    }
    .step.current .mk {
      border-color: var(--sw-accent);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .step.current .mk sw-icon {
      animation: spin 1.2s linear infinite;
    }
    .step.failed .mk {
      background: var(--sw-danger);
      border-color: var(--sw-danger);
      color: var(--sw-text-inverse);
    }
    .step.failed {
      color: var(--sw-danger-text, var(--sw-danger));
      font-weight: var(--sw-fw-semibold);
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .step.current .mk sw-icon {
        animation: none;
      }
    }
    .meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--sw-border);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
    }
    .meta .t {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
    }
    .wait {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--sw-warning-text, var(--sw-text-2));
      font-weight: var(--sw-fw-semibold);
    }
    .outcome {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
    }
    .outcome.ok {
      color: var(--sw-live);
    }
    .outcome.bad {
      color: var(--sw-danger);
    }
    .reason {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      overflow-wrap: anywhere;
    }
    .ver {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    /* touch layouts: every button is a 44 px target (the inner button stretches to the host) */
    @media (max-width: 1100px) {
      sw-button {
        min-block-size: 44px;
      }
    }
    ol.how {
      margin: 0;
      padding-inline-start: 22px;
      display: grid;
      gap: 8px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
    }
  `;m([_()],f.prototype,"runId",2);m([_({attribute:!1})],f.prototype,"initial",2);m([_({type:Number})],f.prototype,"waitLimitMs",2);m([l()],f.prototype,"run",2);m([l()],f.prototype,"waiting",2);m([l()],f.prototype,"gaveUp",2);m([l()],f.prototype,"guidance",2);m([l()],f.prototype,"now",2);m([l()],f.prototype,"notFound",2);m([l()],f.prototype,"restartNeeded",2);f=m([U("sw-update-run")],f);var xt=Object.defineProperty,St=Object.getOwnPropertyDescriptor,b=(t,e,s,o)=>{for(var r=o>1?void 0:o?St(e,s):e,h=t.length-1,c;h>=0;h--)(c=t[h])&&(r=(o?c(e,s,r):c(r))||r);return o&&r&&xt(e,s,r),r};const Et=12e4,It=3e3,At=15e3;let g=class extends T{constructor(){super(...arguments),this.required=!1,this.reasons=[],this.busy=!1,this.which="platform",this.phase="idle",this.error="",this.key="",this.timer=0,this.startedAt=0,this.sawDown=!1}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}ask(t){this.which=t,this.error="",this.key=F(),this.phase="confirm"}cancel(){this.phase==="confirm"&&(this.phase="idle")}async confirm(){if(this.phase==="confirm"){if(this.phase="sending",this.error="",this.which==="platform"){try{const t=await lt(this.key);this.phase="idle",this.dispatchEvent(new CustomEvent("run-started",{detail:t,bubbles:!0,composed:!0}))}catch(t){this.phase="idle",this.error=I(E(t),"restart")}return}try{await K()}catch(t){const e=E(t);this.phase="idle",this.error=I(e,"restart");return}this.phase="waiting",this.startedAt=Date.now(),this.sawDown=!1,this.schedule()}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.poll(),It)}async poll(){const t=Date.now()-this.startedAt;try{if(await H("me"),this.sawDown||t>At){window.location.reload();return}}catch{this.sawDown=!0}if(t>Et){this.phase="manual";return}this.schedule()}again(){this.phase="waiting",this.startedAt=Date.now(),this.sawDown=!1,this.schedule()}render(){const t=this.which==="arx",e=this.busy||this.phase==="sending";return a`<sw-card heading=${d("הפעלות מחדש")} data-restarts-card>
      ${this.required?a`<div class="row" data-restart-required><span class="need"><span class="dot" aria-hidden="true"></span>${d("נדרשת הפעלה מחדש של תשתית המערכת")}</span>${this.reasons.filter(s=>s.code==="bridge").map(s=>a`<span class="lbl" data-restart-reason>${d("רכיב החיבור: ממתינה גרסה {pending}, פועלת {running}",{pending:s.version??"—",running:s.running??d("לא דווחה")})}</span>`)}</div>`:p}
      ${this.phase==="waiting"?a`<div class="wait" role="status" data-restart-phase="waiting"><sw-icon name="refresh" size=${18}></sw-icon>${d("המערכת מופעלת מחדש…")}</div>`:this.phase==="manual"?a`<div class="row" role="alert" data-restart-phase="manual"><span class="lbl" data-restart-manual>${d("המערכת לא חזרה. הפעילו ידנית.")}</span><sw-button data-restart-again @click=${()=>this.again()}>${d("בדקו שוב")}</sw-button></div>`:a`<div class="rows">
              ${S("system.configure")&&!B()?a`<div class="row"><span class="lbl">Arx</span><sw-button icon="power" ?disabled=${e} data-restart-arx @click=${()=>this.ask("arx")}>${d("הפעל מחדש את Arx")}</sw-button></div>`:p}
              <div class="row"><span class="lbl">${d("תשתית המערכת")}</span><sw-button icon="power" variant=${this.required?"primary":"secondary"} ?disabled=${e} data-restart-platform @click=${()=>this.ask("platform")}>${d("הפעל מחדש את תשתית המערכת")}</sw-button></div>
            </div>`}
      ${this.error?a`<p class="msg err" role="alert" data-restart-error>${this.error}</p>`:p}
    </sw-card>
    <sw-dialog ?open=${this.phase==="confirm"} heading=${t?d("להפעיל מחדש את Arx?"):d("להפעיל מחדש את תשתית המערכת?")}
        subheading=${t?d("המערכת לא תהיה זמינה לרגעים אחדים"):d("Arx יישאר פעיל, אך התשתית לא תהיה זמינה לכמה דקות")} data-restart-dialog data-restart-which=${this.which} @close=${()=>this.cancel()}>
        <div slot="footer">
          <sw-button variant="primary" data-restart-confirm @click=${()=>void this.confirm()}>${d("הפעל מחדש")}</sw-button>
          <sw-button variant="ghost" data-restart-cancel @click=${()=>this.cancel()}>${d("ביטול")}</sw-button>
        </div>
      </sw-dialog>`}};g.styles=O`
    :host {
      display: block;
    }
    .rows {
      display: grid;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 12px 0;
      border-block-end: 1px solid var(--sw-border);
      min-inline-size: 0;
    }
    .row:last-child {
      border-block-end: 0;
    }
    .need {
      display: flex;
      align-items: center;
      gap: 8px;
      min-inline-size: 0;
      color: var(--sw-warning-text, var(--sw-text-2));
      font-weight: var(--sw-fw-semibold);
    }
    .need .dot {
      flex: none;
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-accent);
    }
    .lbl {
      min-inline-size: 0;
      font-size: var(--sw-fs-md);
      overflow-wrap: anywhere;
    }
    .msg {
      margin: 0;
      padding-block-start: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .msg.err {
      color: var(--sw-danger);
    }
    .wait {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px 0;
      font-weight: var(--sw-fw-semibold);
    }
    .wait sw-icon {
      animation: spin 1.2s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .wait sw-icon {
        animation: none;
      }
    }
    /* touch layouts: every button is a 44 px target (the inner button stretches to the host) */
    @media (max-width: 1100px) {
      sw-button {
        min-block-size: 44px;
      }
    }
  `;b([_({type:Boolean})],g.prototype,"required",2);b([_({attribute:!1})],g.prototype,"reasons",2);b([_({type:Boolean})],g.prototype,"busy",2);b([l()],g.prototype,"which",2);b([l()],g.prototype,"phase",2);b([l()],g.prototype,"error",2);g=b([U("sw-restarts-card")],g);var zt=Object.defineProperty,Ot=Object.getOwnPropertyDescriptor,w=(t,e,s,o)=>{for(var r=o>1?void 0:o?Ot(e,s):e,h=t.length-1,c;h>=0;h--)(c=t[h])&&(r=(o?c(e,s,r):c(r))||r);return o&&r&&zt(e,s,r),r};const A="sw.update.run";function q(){try{return sessionStorage.getItem(A)??""}catch{return""}}function k(t){try{t?sessionStorage.setItem(A,t):sessionStorage.removeItem(A)}catch{}}const Tt=[i("בתשתית המערכת: הגדרות ‹ תוספים ‹ SmplWise Arx ‹ בדיקת עדכונים."),i('סמנו "גיבוי לפני העדכון" ולחצו על עדכון. ההתקנה נמשכת כמה דקות.'),i('חזרו לכאן ולחצו "בדוק אם יש עדכון". מכאן והלאה העדכונים יתבצעו מתוך Arx.')];let u=class extends T{constructor(){super(...arguments),this.data=null,this.loadError="",this.checking=!1,this.failure=null,this.degraded=!1,this.savingInterval=!1,this.intervalError="",this.tz="Asia/Jerusalem",this.runId="",this.runHint=null,this.confirmOpen=!1,this.backup=!0,this.applying=!1,this.applyError="",this.manualOpen=!1,this.switchSaving=!1,this.switchError="",this.applyKey=""}connectedCallback(){super.connectedCallback(),!this.notHolder()&&(this.load(),J().then(t=>this.tz=t["time.zone"]??this.tz).catch(()=>{}))}async load(){this.loadError="";try{const t=await x();this.data=t,D(t.update_available,t.requires_platform_restart===!0);const e=t.run?.run_id??t.run?.id??"";e&&!this.runId?(this.runId=e,k(e)):!this.runId&&q()&&(this.runId=q())}catch(t){this.loadError=$(t)}}openConfirm(){this.backup=!0,this.applyError="",this.applyKey=F(),this.confirmOpen=!0}async confirmApply(){const t=this.data?.latest;if(!(this.applying||!t)){this.applying=!0,this.applyError="";try{const e=await dt({target_version:t,backup:this.backup,idempotency_key:this.applyKey});this.confirmOpen=!1,this.startRun(e)}catch(e){const s=E(e);this.applyError=I(s,"update"),(s.kind==="not_available"||s.kind==="version_mismatch"||s.kind==="in_progress")&&this.load()}finally{this.applying=!1}}}startRun(t){this.runHint=t,this.runId=t.run_id,k(t.run_id)}endRun(){this.runId="",this.runHint=null,k(""),this.load()}async check(){if(!this.checking){this.checking=!0,this.failure=null,this.degraded=!1;try{const t=await Y();this.degraded=!t.refreshed||t.check_result==="refresh_failed_read_ok",this.data={...this.data??{update_available:!1},installed:t.installed,latest:t.latest,update_available:t.update_available,checked_at:t.checked_at,check_result:t.check_result,permitted:"yes"},D(t.update_available)}catch(t){this.failure=X(t),x().then(e=>this.data=e).catch(()=>{})}finally{this.checking=!1}}}async pickInterval(t){if(!(this.savingInterval||!this.data||this.data.interval_hours===t)){this.savingInterval=!0,this.intervalError="";try{const e=await Q(t);this.data={...this.data,interval_hours:e.interval_hours}}catch(e){this.intervalError=$(e)}finally{this.savingInterval=!1}}}async setApplyEnabled(t){if(!(this.switchSaving||!this.data)){this.switchSaving=!0,this.switchError="";try{const e=await V({"update.apply_enabled":t?"true":"false"});Z(),this.data={...this.data,apply_enabled:e.settings["update.apply_enabled"]!=="false"}}catch(e){this.switchError=$(e)}finally{this.switchSaving=!1}}}renderSwitch(t){const e=t.apply_enabled!==!1,s=!P()||S("system.configure");return a`<sw-card heading=${v("selfUpdate.heading")} data-update-switch-card>
      <div class="row">
        <span class="lbl" id="sw-update-switch-lbl">${v("selfUpdate.switchLabel")}</span>
        <sw-segmented label=${v("selfUpdate.switchLabel")} data-update-switch data-on=${e?"true":"false"} value=${e?"on":"off"} ?disabled=${!s||this.switchSaving}
          @change=${o=>{const r=o.detail.value==="on";e!==r&&this.setApplyEnabled(r)}}
          .options=${[!0,!1].map(o=>({value:o?"on":"off",label:o?v("selfUpdate.on"):v("selfUpdate.off"),attrs:{"data-update-switch-option":o?"on":"off"}}))}></sw-segmented>
      </div>
      <p class="msg" data-update-switch-hint>${v("selfUpdate.switchHint")}</p>
      ${s?p:a`<p class="msg" data-update-switch-ro>${v("selfUpdate.needsConfigure")}</p>`}
      ${this.switchError?a`<p class="msg err" role="alert" data-update-switch-error>${this.switchError}</p>`:p}
    </sw-card>`}when(t){if(!t)return"";const e=new Date(t);return Number.isNaN(e.getTime())?"":tt(e,{timeZone:this.tz})}failureText(t){switch(t.kind){case"rate_limited":return t.wait?i("הבדיקה בוצעה זה עתה. נסו שוב בעוד {n} שניות.",{n:t.wait}):i("הבדיקה בוצעה זה עתה. נסו שוב בעוד רגע.");case"not_permitted":return i("חסרה הרשאה בתשתית המערכת, ולכן אי אפשר לבדוק עדכונים.");case"unreachable":return i("תשתית המערכת אינה זמינה כרגע.");default:return t.message||i("הבדיקה נכשלה. נסו שוב.")}}renderStatus(t){return t.checked_at?t.update_available?a`<span class="status avail" data-update-status="available"><sw-icon name="info" size=${16}></sw-icon>${i("יש גרסה חדשה")}</span>`:t.check_result==="not_permitted"?a`<span class="status" data-update-status="not-permitted">${i("אין הרשאה לבדוק")}</span>`:t.check_result==="unreachable"||t.check_result==="error"?a`<span class="status" data-update-status="failed">${i("לא ניתן לבדוק")}</span>`:a`<span class="status up" data-update-status="current"><sw-icon name="check" size=${16}></sw-icon>${i("הגרסה מעודכנת")}</span>`:a`<span class="status" data-update-status="never">${i("טרם בוצעה בדיקה")}</span>`}renderNotes(t){if(!t.update_available)return p;const e=t.notes??[];return a`<sw-card heading=${i("מה חדש")} data-update-notes>
      ${e.length?e.map(s=>a`<div class="note" data-update-note><h4 class="ver">${s.version}</h4>
              ${s.he?a`<div class="txt" lang="he">${s.he}</div>`:p}${s.en?a`<div class="txt" lang="en">${s.en}</div>`:p}
              ${s.platform_restart?a`<div class="txt" data-update-note-restart>${i("דורש הפעלה מחדש של תשתית המערכת")}</div>`:p}</div>`):a`<p class="msg" data-update-notes-empty>${i("אין פירוט זמין")}</p>`}
      ${this.renderApply(t)}
    </sw-card>`}renderApply(t){return t.permitted==="no"||this.failure?.kind==="not_permitted"||!this.failure&&t.check_result==="not_permitted"?a`<div class="apply" data-update-blocked>
        <p class="msg err">${i("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה.")}</p>
        <div class="foot"><sw-button size="sm" data-update-manual-open aria-expanded=${this.manualOpen?"true":"false"} @click=${()=>this.manualOpen=!this.manualOpen}>${i("הוראות")}</sw-button></div>
        ${this.manualOpen?a`<ol class="how" data-update-manual>${Tt.map(s=>a`<li>${s}</li>`)}</ol>`:p}
      </div>`:t.apply_enabled===!1?a`<div class="apply" data-update-disabled><p class="msg" role="status">${v("selfUpdate.disabledNotice")}</p></div>`:a`<div class="foot"><sw-button variant="primary" icon="download" data-update-apply @click=${()=>this.openConfirm()}>${i("עדכן")}</sw-button></div>`}renderConfirm(t){return a`<sw-dialog ?open=${this.confirmOpen} ?locked=${this.applying} heading=${i("לעדכן את SmplWise Arx?")} data-update-dialog @close=${()=>this.confirmOpen=!1}>
      <div class="col">
        <div class="msg ver-line" data-update-dialog-versions>${i("מגרסה")} <span class="ver">${t.installed??"—"}</span> ${i("לגרסה")} <span class="ver">${t.latest??"—"}</span></div>
        <div class="msg">${i("המערכת לא תהיה זמינה כמה דקות")}</div>
        <label class="chk"><sw-toggle size="sm" labelHidden in-label label=${i("צור גיבוי לפני העדכון")} data-update-backup .checked=${this.backup} ?disabled=${this.applying} @change=${e=>this.backup=et(e)}></sw-toggle><span>${i("צור גיבוי לפני העדכון")}</span></label>
        ${this.applyError?a`<p class="msg err" role="alert" data-update-apply-error>${this.applyError}</p>`:p}
      </div>
      <div slot="footer">
        <sw-button variant="primary" data-update-confirm ?disabled=${this.applying} @click=${()=>void this.confirmApply()}>${i("עדכן עכשיו")}</sw-button>
        <sw-button variant="ghost" data-update-cancel ?disabled=${this.applying} @click=${()=>this.confirmOpen=!1}>${i("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}notHolder(){return P()&&!S("system.update")}render(){if(this.notHolder())return a`<sw-page crumbs=${i("הגדרות")} heading=${i("עדכונים")}><sw-state-panel state="forbidden" data-update-forbidden></sw-state-panel></sw-page>`;const t=this.data;if(!t)return a`<sw-page crumbs=${i("הגדרות")} heading=${i("עדכונים")}>
        ${this.loadError?a`<sw-state-panel state="error" heading=${i("לא ניתן לטעון את מצב העדכונים")} hint=${this.loadError} actionLabel=${i("נסו שוב")} data-update-load-error @action=${()=>void this.load()}></sw-state-panel>`:a`<sw-state-panel state="loading" data-update-loading></sw-state-panel>`}
      </sw-page>`;if(this.runId)return a`<sw-page crumbs=${i("הגדרות")} heading=${i("עדכונים")}>
        <div class="col" data-system-update data-update-run-page>
          <sw-update-run .runId=${this.runId} .initial=${this.runHint} @run-dismiss=${()=>this.endRun()}></sw-update-run>
        </div>
      </sw-page>`;const e=t.interval_hours??6,s=this.failure?.kind==="not_permitted"||!this.failure&&t.check_result==="not_permitted",o=t.checked_at?`${this.when(t.checked_at)} · ${at(t.check_result,t.update_available)}`:i("טרם בוצעה בדיקה");return a`<sw-page crumbs=${i("הגדרות")} heading=${i("עדכונים")}>
      <div class="col" data-system-update>
        <sw-card heading=${i("גרסה")}>
          <div class="rows">
            <div class="row"><span class="lbl">${i("גרסה מותקנת")}</span><span class="val ver" data-update-installed>${t.installed??"—"}</span></div>
            <div class="row"><span class="lbl">${i("הגרסה האחרונה")}</span><span class="val ver" data-update-latest>${t.latest??"—"}</span></div>
            <div class="row"><span class="lbl">${i("בדיקה אחרונה")}</span><span class="val" data-update-last>${o}</span></div>
            <div class="row">${this.renderStatus(t)}</div>
          </div>
          <div class="foot">
            <sw-button variant="primary" size="sm" icon="refresh" data-update-check ?disabled=${this.checking} @click=${()=>void this.check()}>${this.checking?i("בודק…"):i("בדוק אם יש עדכון")}</sw-button>
          </div>
          ${this.failure?a`<p class="msg err" role="alert" data-update-failure=${this.failure.kind}>${this.failureText(this.failure)}</p>`:s?a`<p class="msg err" data-update-failure="not_permitted">${this.failureText({kind:"not_permitted"})}</p>`:this.degraded?a`<p class="msg" role="status" data-update-degraded>${i("הרשימה לא רועננה, והבדיקה נעשתה לפי המצב הנוכחי. ייתכן שגרסה חדשה עוד לא מופיעה.")}</p>`:p}
        </sw-card>
        <sw-card heading=${i("בדיקה אוטומטית")} data-update-interval-card>
          <sw-segmented label=${i("תדירות בדיקה אוטומטית")} data-update-interval value=${String(e)} ?disabled=${this.savingInterval}
            @change=${r=>{const h=R.find(c=>String(c)===r.detail.value);h!==void 0&&this.pickInterval(h)}}
            .options=${R.map(r=>({value:String(r),label:st(r),attrs:{"data-update-interval-option":String(r)}}))}></sw-segmented>
          ${this.intervalError?a`<p class="msg err" role="alert" data-update-interval-error>${this.intervalError}</p>`:p}
        </sw-card>
        ${this.renderSwitch(t)}
        ${this.renderNotes(t)}
        <sw-restarts-card ?required=${t.requires_platform_restart===!0} .reasons=${t.platform_restart_reasons??[]} @run-started=${r=>this.startRun(r.detail)}></sw-restarts-card>
      </div>
      ${this.renderConfirm(t)}
    </sw-page>`}};u.styles=[rt,O`
    :host {
      display: block;
    }
    .rows {
      display: grid;
    }
    /* R5-SYSTEM-297: a fact row is a well (surface-2) with a 17/700 value in the heading ink */
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
    }
    .row + .row {
      margin-block-start: 6px;
    }
    .lbl {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .val {
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.01em;
      color: var(--sw-heading, var(--sw-text));
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .ver {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .col {
      display: grid;
      gap: 12px;
    }
    /* status as a filled field, not a coloured word */
    .status {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 30px;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
    }
    .status.up {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .status.avail {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .msg {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .msg.err {
      color: var(--sw-danger);
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-block-start: 12px;
    }
    /* SEG-MODULE-LOOK-2480 (owner Q5 / Q6, 22.11): the update page's keys are sw-segmented in its default, the module look - 28 px on
       a desktop like every settings page, 44 px under a finger on a phone (the page's own 44 px desktop key went) */
    .note {
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .note:last-child {
      border-block-end: 0;
    }
    .note h4 {
      margin: 0 0 4px;
      font-size: var(--sw-fs-md);
    }
    .note .txt {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .apply {
      display: grid;
      gap: 8px;
      margin-block-start: 12px;
    }
    ol.how {
      margin: 0;
      padding-inline-start: 22px;
      display: grid;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    /* the backup row is one 44 px target: a press on the row flips its switch (HAND-SWITCH-2480: was a drawn check box) */
    .chk {
      position: relative;
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 44px;
      cursor: pointer;
      font-size: var(--sw-fs-md);
    }
    /* touch layouts: every button of this screen is a 44 px target (the inner button stretches to the host) */
    @media (max-width: 1100px) {
      sw-button {
        min-block-size: 44px;
      }
    }
    .note .txt[lang='en'] {
      direction: ltr;
      text-align: start;
    }
  `];w([l()],u.prototype,"data",2);w([l()],u.prototype,"loadError",2);w([l()],u.prototype,"checking",2);w([l()],u.prototype,"failure",2);w([l()],u.prototype,"degraded",2);w([l()],u.prototype,"savingInterval",2);w([l()],u.prototype,"intervalError",2);w([l()],u.prototype,"tz",2);w([l()],u.prototype,"runId",2);w([l()],u.prototype,"runHint",2);w([l()],u.prototype,"confirmOpen",2);w([l()],u.prototype,"backup",2);w([l()],u.prototype,"applying",2);w([l()],u.prototype,"applyError",2);w([l()],u.prototype,"manualOpen",2);w([l()],u.prototype,"switchSaving",2);w([l()],u.prototype,"switchError",2);u=w([U("system-update")],u);export{u as SystemUpdate};
