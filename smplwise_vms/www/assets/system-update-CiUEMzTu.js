import{c as P,b5 as J,cV as o,y as g,b4 as Q,n as M,E as k,o as u,a as R,pv as O,A as p,b3 as l,b as r,q as C,pw as Z,T as N,ji as tt,p as et,px as H,z as T,py as at,pz as st,pA as rt,hn as it,dN as nt,N as W,aU as ot,mq as dt,G as lt,ap as ct,pB as pt,pC as F,pD as ut}from"./index-Ih1h_j1B.js";import{a as ht}from"./settings-ED-8MrXf.js";import{t as n}from"./system-b-bOuWRcwj.js";import"./sw-logo-art-PLtEZJxU.js";const wt=new Set(["internal_error","database_busy"]);function ft(t){return t instanceof P?t.status===401||t.status===502||t.status===503||t.status===504||t.status===0||t.code.startsWith("http_5")||t.status===500&&wt.has(t.code):!0}const mt=["succeeded","failed","abandoned"],I=t=>!!t&&mt.includes(t);function X(){try{if(typeof crypto<"u"&&typeof crypto.randomUUID=="function")return crypto.randomUUID()}catch{}return Array.from({length:4},()=>Math.random().toString(16).slice(2,10).padEnd(8,"0")).join("-")}const vt=t=>J("system/update/apply",{method:"POST",body:JSON.stringify({...t,confirm:!0})}),gt=t=>J("system/update/restart-platform",{method:"POST",body:JSON.stringify({confirm:!0,idempotency_key:t})}),bt=t=>Q(`system/update/runs/${encodeURIComponent(t)}`);function U(t){if(t instanceof P)switch(t.code){case"update_in_progress":return{kind:"in_progress"};case"update_running":return{kind:"update_running"};case"update_not_available":return{kind:"not_available"};case"target_version_mismatch":return{kind:"version_mismatch"};case"platform_busy":return{kind:"busy"};case"nvr_write_in_progress":return{kind:"nvr_write"};case"idempotency_key_reused":return{kind:"key_reused"};case"platform_not_permitted":return{kind:"not_permitted"};case"infrastructure_unreachable":return{kind:"unreachable"};case"restart_manual":return{kind:"manual"};case"self_update_disabled":return{kind:"disabled"};case"rate_limited":{const e=Number((t.body.details??{}).retry_after_s);return{kind:"too_soon",wait:Number.isFinite(e)&&e>0?e:null}}case"forbidden":case"cross_site_refused":return{kind:"forbidden"};default:return t.status===429?{kind:"too_soon",wait:null}:t.status===403?{kind:"forbidden"}:t.status===404?{kind:"manual"}:{kind:"error",message:t.body.user_message||""}}return{kind:"error",message:""}}function D(t,e="update"){switch(t.kind){case"in_progress":return o("עדכון או הפעלה מחדש אחרת עדיין מתבצעים.");case"update_running":return o("מתבצע עדכון, נסו שוב בסיום.");case"not_available":return o("אין עדכון זמין. בדקו שוב אם יש עדכון.");case"version_mismatch":return o("הגרסה האחרונה השתנתה. בדקו שוב אם יש עדכון.");case"busy":return o("תשתית המערכת עסוקה כרגע. נסו שוב בעוד כמה דקות.");case"nvr_write":return o("מתבצעת כעת פעולה במכשירי ההקלטה. נסו שוב כשתסתיים.");case"key_reused":return o("הבקשה כבר נשלחה. רעננו את העמוד.");case"too_soon":return t.wait?o("עדכון הופעל לאחרונה. נסו שוב בעוד {v} דקות.",{v:Math.max(1,Math.ceil(t.wait/60))}):o("עדכון הופעל לאחרונה. נסו שוב בעוד כמה דקות.");case"not_permitted":return e==="update"?o("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה."):o("חסרה הרשאה בתשתית המערכת, ולכן אי אפשר להפעיל אותה מחדש.");case"unreachable":return o("תשתית המערכת אינה זמינה כרגע.");case"forbidden":return o("אין הרשאה לבצע את הפעולה.");case"manual":return o("אי אפשר להפעיל מחדש מכאן. יש להפעיל את השירות ידנית.");case"disabled":return g("selfUpdate.disabledRefused");default:return t.message||o("הפעולה נכשלה. נסו שוב.")}}const j=[{id:"backup",label:o("גיבוי")},{id:"install",label:o("הורדה והתקנה")},{id:"restart",label:o("הפעלה מחדש")},{id:"verify",label:o("בדיקת תקינות")}],yt=[{id:"config",label:o("בדיקת תצורה")},{id:"platform",label:o("הפעלה מחדש של תשתית המערכת")},{id:"verify",label:o("בדיקת תקינות")}];function _t(t){if(t.kind==="platform_restart"){const i=t.state==="succeeded"?3:t.state==="verifying"?2:t.state==="restarting"?1:0;return{steps:yt,current:i}}const e=t.backup||t.backup_requested?j:j.filter(i=>i.id!=="backup"),a=t.state==="backing_up"?"backup":t.state==="verifying"?"verify":t.state==="restarting"?"restart":"install",s=t.state==="succeeded"?e.length:Math.max(0,e.findIndex(i=>i.id===a));return{steps:e,current:s}}function $t(t){if(t.state==="abandoned")return t.kind==="update"?o("העדכון לא הסתיים בזמן. ייתכן שהוא עדיין מתבצע או שנעצר באמצע."):o("ההפעלה מחדש לא הסתיימה בזמן.");switch(t.error_code){case"platform_not_permitted":return o("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה.");case"infrastructure_unreachable":return o("תשתית המערכת אינה זמינה, ולכן הפעולה לא בוצעה.");case"infrastructure_busy":return o("תשתית המערכת עסוקה. הפעולה לא בוצעה. נסו שוב בעוד כמה דקות.");case"infrastructure_error":return o("תשתית המערכת החזירה שגיאה, והפעולה לא הושלמה.");case"update_job_failed":return o("ההורדה או ההתקנה נכשלו. הגרסה הקודמת נשארה במקומה.");case"version_unchanged":return o("העדכון לא הוחל: המערכת חזרה באותה גרסה.");case"version_unexpected":return o("המערכת חזרה בגרסה לא צפויה.");case"interrupted":return o("הפעולה נקטעה לפני שהסתיימה.");case"restart_loop":return o("הגרסה החדשה לא עולה כראוי והמערכת מופעלת מחדש שוב ושוב.");case"health_check_failed":return o("המערכת התעדכנה אך בדיקת התקינות נכשלה.");case"timeout":return o("הפעולה לא הסתיימה בזמן.");case"platform_config_invalid":return o("בדיקת התצורה של תשתית המערכת נכשלה, ולכן לא בוצעה הפעלה מחדש. תקנו את התצורה ונסו שוב.");case"restart_not_observed":return o("לא נצפתה הפעלה מחדש של תשתית המערכת, ולכן לא ידוע אם בוצעה. בדקו את מצב המערכת ונסו שוב אם צריך.");case"platform_not_back":return o("תשתית המערכת לא חזרה לפעולה בזמן.");case"bridge_not_loaded":return o("תשתית המערכת חזרה, אך הגשר שלה לא נטען.");case"self_update_disabled":return g("selfUpdate.disabledRun");default:return o("הפעולה נכשלה.")}}const kt=t=>t.kind==="update"&&(t.state==="abandoned"||["version_unchanged","version_unexpected","interrupted","restart_loop","health_check_failed","timeout","update_job_failed"].includes(t.error_code??"")),xt=o('בדפי הגיבויים של תשתית המערכת, בחרו את הגיבוי "לפני העדכון" ושחזרו ממנו את התוסף SmplWise Arx. השחזור מחזיר יחד את הגרסה והנתונים.'),G=o('לפני שמחליפים גרסה, שחזרו ב-Arx, בהגדרות ‹ גיבוי, את הקובץ "auto-pre-upgrade" שההערה שלו היא "before upgrade <הגרסה הקודמת> -> <הגרסה שממנה חוזרים>". בחרו "החלפה".'),K=o("רק אחרי שהשחזור הסתיים, התקינו את הגרסה הקודמת."),B=o("אם Arx אינו עולה: בדפי התוספים של תשתית המערכת הפעילו אותו."),St=o("אם גם אז אינו עולה: התקינו את הגרסה הקודמת ושחזרו בה מיד את אותו הקובץ, לפי ההערה ולא את האחרון.");function Et(t){return t==="confirmed"?{note:null,steps:[xt,o("אם אי אפשר לשחזר את הגיבוי הזה: {GUIDE_COPY_FIRST} {GUIDE_THEN_INSTALL}",{GUIDE_COPY_FIRST:G,GUIDE_THEN_INSTALL:K}),o("{GUIDE_NOT_UP} או שחזרו את הגיבוי.",{GUIDE_NOT_UP:B})]}:{note:t==="requested"?o("ביקשתם גיבוי, אך תשתית המערכת לא אישרה שהוא נוצר. אל תסתמכו עליו."):null,steps:[G,K,`${B} ${St}`]}}var It=Object.defineProperty,Tt=Object.getOwnPropertyDescriptor,v=(t,e,a,s)=>{for(var i=s>1?void 0:s?Tt(e,a):e,c=t.length-1,d;c>=0;c--)(d=t[c])&&(i=(s?d(e,a,i):d(i))||i);return s&&i&&It(e,a,i),i};const V=2e3,zt=15e3,At=90*6e4,Ot=1200,Nt=10*6e4;function Ut(t){const e=Math.max(0,Math.floor(t/1e3));return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}let f=class extends R{constructor(){super(...arguments),this.runId="",this.initial=null,this.waitLimitMs=0,this.run=null,this.waiting=!1,this.gaveUp=!1,this.guidance=!1,this.now=Date.now(),this.notFound=!1,this.restartNeeded=!1,this.timer=0,this.tick=0,this.delay=V,this.downSince=0,this.stopped=!1}connectedCallback(){super.connectedCallback(),this.stopped=!1,this.tick=window.setInterval(()=>this.now=Date.now(),1e3),this.poll()}disconnectedCallback(){super.disconnectedCallback(),this.stopped=!0,window.clearTimeout(this.timer),window.clearInterval(this.tick)}limit(){if(this.waitLimitMs>0)return this.waitLimitMs;const t=this.run?.timeout_s??this.initial?.timeout_s;return t&&t>0?t*1e3:(this.run?.kind??this.initial?.kind??"update")==="update"?At:Nt}async poll(){if(!(this.stopped||!this.runId)){try{const t=await bt(this.runId);if(this.run=t,this.waiting=!1,this.downSince=0,this.delay=V,I(t.state)){this.afterSettled(t);return}}catch(t){if(!ft(t)){t instanceof P&&t.status===404&&(this.notFound=!0),this.waiting=!1,this.run||(this.gaveUp=!0);return}if(this.waiting=!0,this.downSince||(this.downSince=Date.now()),this.delay=Math.min(zt,Math.round(this.delay*1.5)),Date.now()-this.downSince>this.limit()){this.gaveUp=!0,this.waiting=!1;return}}this.timer=window.setTimeout(()=>void this.poll(),this.delay)}}afterSettled(t){if(t.kind==="update"&&t.state==="succeeded"&&O().then(a=>this.restartNeeded=a.requires_platform_restart===!0).catch(()=>{}),t.kind!=="update"||t.state!=="succeeded"||!t.to_version)return;let e="";try{e="2.86.0"}catch{return}if(!(!e||e===t.to_version)){try{const a="sw.update.reloaded";if(sessionStorage.getItem(a)===t.run_id)return;sessionStorage.setItem(a,t.run_id)}catch{return}window.location.reload()}}dismiss(){this.dispatchEvent(new CustomEvent("run-dismiss",{bubbles:!0,composed:!0,detail:{run:this.run}}))}elapsed(){const t=Date.parse(this.run?.started_at??this.initial?.started_at??"");return Ut(Number.isNaN(t)?0:this.now-t)}view(){const t=this.run??this.initial;return{kind:t?.kind??"update",state:t?.state??"requested",backup:!!t?.backup,backup_requested:!!(t?.backup_requested??t?.backup),error_code:t?.error_code??null}}stillWorking(){const t=this.run??this.initial,e=t?.expected_s??(t?.kind==="platform_restart"?600:Ot),a=Date.parse(t?.started_at??"");return Number.isNaN(a)?!1:(this.now-a)/1e3>e}renderGuidance(){const t=Et(this.run?.backup_state??this.initial?.backup_state);return r`<sw-card heading=${l("הוראות שחזור")} data-run-guidance data-run-backup-state=${this.run?.backup_state??this.initial?.backup_state??"unknown"}>
      ${t.note?r`<p class="reason" data-run-backup-note>${t.note}</p>`:p}
      <ol class="how">${t.steps.map(e=>r`<li>${e}</li>`)}</ol>
    </sw-card>`}renderOutcome(t){const e=this.run,a=t.kind==="update";if(e?.state==="succeeded")return r`<sw-card data-run-state="succeeded">
        <div class="stack">
          <div class="outcome ok"><sw-icon name="check" size=${22}></sw-icon><span data-run-outcome>${a?r`${l("המערכת עודכנה לגרסה")} <span class="ver">${e.to_version??""}</span>`:l("תשתית המערכת הופעלה מחדש")}</span></div>
          ${a&&this.restartNeeded?r`<p class="reason" data-run-restart-needed>${l("נדרשת הפעלה מחדש של תשתית המערכת")}</p>`:p}
          <div class="foot"><sw-button variant="primary" data-run-continue @click=${()=>this.dismiss()}>${l("המשך")}</sw-button></div>
        </div>
      </sw-card>`;const s=this.gaveUp&&!e?{kind:t.kind,state:"abandoned",error_code:"timeout"}:this.gaveUp&&e&&!I(e.state)?{kind:e.kind,state:"abandoned",error_code:"timeout"}:e??t,i=e&&I(e.state)?e.state:"abandoned",c=this.notFound?l("הפעולה לא נמצאה."):$t(s),d=a&&kt(s),m=i==="abandoned"?a?l("העדכון לא הסתיים"):l("ההפעלה מחדש לא הסתיימה"):a?l("העדכון נכשל"):l("ההפעלה מחדש נכשלה"),$=s.error_code??i;return r`<div class="stack" data-run-state=${i==="abandoned"?"abandoned":"failed"} data-run-error=${$}>
      <sw-card>
        <div class="stack">
          <div class="outcome bad"><sw-icon name="warning" size=${22}></sw-icon><span data-run-outcome>${m}</span></div>
          <p class="reason" data-run-reason>${c}</p>
          <div class="foot">
            ${d?r`<sw-button data-run-guidance-open aria-expanded=${this.guidance?"true":"false"} @click=${()=>this.guidance=!this.guidance}>${l("הוראות שחזור")}</sw-button>`:p}
            <sw-button variant="primary" data-run-close @click=${()=>this.dismiss()}>${l("סגור")}</sw-button>
          </div>
        </div>
      </sw-card>
      ${d&&this.guidance?this.renderGuidance():p}
    </div>`}render(){const t=this.view(),e=this.run;if(e&&I(e.state)||this.gaveUp||this.notFound)return this.renderOutcome(t);const{steps:a,current:s}=_t(t),i=e?.timeout_s??this.initial?.timeout_s;return r`<sw-card data-run-state=${e?.state??"requested"} data-run-kind=${t.kind}>
      <div class="stack">
        <ol class="steps" data-run-steps>
          ${a.map((c,d)=>r`<li class="step ${d<s?"done":d===s?"current":""}" data-run-step=${c.id} data-run-step-state=${d<s?"done":d===s?"current":"pending"}>
              <span class="mk">${d<s?r`<sw-icon name="check" size=${14}></sw-icon>`:d===s?r`<sw-icon name="refresh" size=${14}></sw-icon>`:p}</span><span>${c.label}</span>
            </li>`)}
        </ol>
        ${this.stillWorking()?r`<div class="wait" role="status" data-run-still-working><sw-icon name="clock" size=${18}></sw-icon>${l("עדיין עובד…")}</div>`:p}
        ${this.waiting?r`<div class="wait" role="status" data-run-waiting><sw-icon name="clock" size=${18}></sw-icon>${l("ממתין לחזרת המערכת…")}</div>`:p}
        <div class="meta">
          <span>${l("זמן שעבר")}</span><span class="t" data-run-elapsed>${this.elapsed()}</span>
        </div>
        ${t.kind==="platform_restart"&&(e?.expected_s||i)?r`<span class="reason" data-run-expect>${l("עשוי להימשך עד {v} דקות",{v:Math.max(1,Math.round((e?.expected_s??i??600)/60))})}</span>`:p}
      </div>
    </sw-card>`}};f.styles=M`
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
  `;v([k()],f.prototype,"runId",2);v([k({attribute:!1})],f.prototype,"initial",2);v([k({type:Number})],f.prototype,"waitLimitMs",2);v([u()],f.prototype,"run",2);v([u()],f.prototype,"waiting",2);v([u()],f.prototype,"gaveUp",2);v([u()],f.prototype,"guidance",2);v([u()],f.prototype,"now",2);v([u()],f.prototype,"notFound",2);v([u()],f.prototype,"restartNeeded",2);f=v([C("sw-update-run")],f);var Dt=Object.defineProperty,Lt=Object.getOwnPropertyDescriptor,_=(t,e,a,s)=>{for(var i=s>1?void 0:s?Lt(e,a):e,c=t.length-1,d;c>=0;c--)(d=t[c])&&(i=(s?d(e,a,i):d(i))||i);return s&&i&&Dt(e,a,i),i};const Pt=12e4,Mt=3e3,Rt=15e3;let b=class extends R{constructor(){super(...arguments),this.required=!1,this.reasons=[],this.busy=!1,this.which="platform",this.phase="idle",this.error="",this.key="",this.timer=0,this.startedAt=0,this.sawDown=!1}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}ask(t){this.which=t,this.error="",this.key=X(),this.phase="confirm"}cancel(){this.phase==="confirm"&&(this.phase="idle")}async confirm(){if(this.phase==="confirm"){if(this.phase="sending",this.error="",this.which==="platform"){try{const t=await gt(this.key);this.phase="idle",this.dispatchEvent(new CustomEvent("run-started",{detail:t,bubbles:!0,composed:!0}))}catch(t){this.phase="idle",this.error=D(U(t),"restart")}return}try{await Z()}catch(t){const e=U(t);this.phase="idle",this.error=D(e,"restart");return}this.phase="waiting",this.startedAt=Date.now(),this.sawDown=!1,this.schedule()}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.poll(),Mt)}async poll(){const t=Date.now()-this.startedAt;try{if(await Q("me"),this.sawDown||t>Rt){window.location.reload();return}}catch{this.sawDown=!0}if(t>Pt){this.phase="manual";return}this.schedule()}again(){this.phase="waiting",this.startedAt=Date.now(),this.sawDown=!1,this.schedule()}render(){const t=this.which==="arx",e=this.busy||this.phase==="sending";return r`<sw-card heading=${l("הפעלות מחדש")} data-restarts-card>
      ${this.required?r`<div class="row" data-restart-required><span class="need"><span class="dot" aria-hidden="true"></span>${l("נדרשת הפעלה מחדש של תשתית המערכת")}</span>${this.reasons.filter(a=>a.code==="bridge").map(a=>r`<span class="lbl" data-restart-reason>${l("רכיב החיבור: ממתינה גרסה {pending}, פועלת {running}",{pending:a.version??"—",running:a.running??l("לא דווחה")})}</span>`)}</div>`:p}
      ${this.phase==="waiting"?r`<div class="wait" role="status" data-restart-phase="waiting"><sw-icon name="refresh" size=${18}></sw-icon>${l("המערכת מופעלת מחדש…")}</div>`:this.phase==="manual"?r`<div class="row" role="alert" data-restart-phase="manual"><span class="lbl" data-restart-manual>${l("המערכת לא חזרה. הפעילו ידנית.")}</span><sw-button data-restart-again @click=${()=>this.again()}>${l("בדקו שוב")}</sw-button></div>`:r`<div class="rows">
              ${N("system.configure")&&!tt("restart")?r`<div class="row"><span class="lbl">Arx</span><sw-button icon="power" ?disabled=${e} data-restart-arx @click=${()=>this.ask("arx")}>${l("הפעל מחדש את Arx")}</sw-button></div>`:p}
              <div class="row"><span class="lbl">${l("תשתית המערכת")}</span><sw-button icon="power" variant=${this.required?"primary":"secondary"} ?disabled=${e} data-restart-platform @click=${()=>this.ask("platform")}>${l("הפעל מחדש את תשתית המערכת")}</sw-button></div>
            </div>`}
      ${this.error?r`<p class="msg err" role="alert" data-restart-error>${this.error}</p>`:p}
    </sw-card>
    <sw-dialog ?open=${this.phase==="confirm"} heading=${t?l("להפעיל מחדש את Arx?"):l("להפעיל מחדש את תשתית המערכת?")}
        subheading=${t?l("המערכת לא תהיה זמינה לרגעים אחדים"):l("Arx יישאר פעיל, אך התשתית לא תהיה זמינה לכמה דקות")} data-restart-dialog data-restart-which=${this.which} @close=${()=>this.cancel()}>
        <div slot="footer">
          <sw-button variant="primary" data-restart-confirm @click=${()=>void this.confirm()}>${l("הפעל מחדש")}</sw-button>
          <sw-button variant="ghost" data-restart-cancel @click=${()=>this.cancel()}>${l("ביטול")}</sw-button>
        </div>
      </sw-dialog>`}};b.styles=M`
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
  `;_([k({type:Boolean})],b.prototype,"required",2);_([k({attribute:!1})],b.prototype,"reasons",2);_([k({type:Boolean})],b.prototype,"busy",2);_([u()],b.prototype,"which",2);_([u()],b.prototype,"phase",2);_([u()],b.prototype,"error",2);b=_([C("sw-restarts-card")],b);const Ct=4,qt=48;function z(t,e){const a=e==="he"?"en":"he",s=(t?.[e]??"").trim();if(s)return{text:s,lang:e};const i=(t?.[a]??"").trim();return i?{text:i,lang:a}:null}function Ht(t){const e=t.indexOf(": ");if(e<2||e>qt)return{topic:"",rest:t};const a=t.slice(0,e);return/[.!?;:]/.test(a)?{topic:"",rest:t}:{topic:a,rest:t.slice(e+2)}}function Wt(t){const e=Array.isArray(t)?t:[];return{newer:e.filter(a=>!a.installed),own:e.find(a=>a.installed)??null}}function Ft(t,e,a,s,i=Ct){const c=[];for(const y of t.items??[]){const x=z(y,e);if(!x)continue;const S=y.kind==="other"?z(y.label,e)?.text??"":s(y.kind);c.push({kind:y.kind,label:S,line:x})}const d=c.length>i,m=d&&!a?c.slice(0,i):c,$=[];for(const{kind:y,label:x,line:S}of m){const E=$[$.length-1],q={...S,...Ht(S.text)};E&&E.kind===y&&E.label===x?E.items.push(q):$.push({kind:y,label:x,items:[q]})}return{version:t.version,date:t.date??null,installed:t.installed===!0,restart:t.platform_restart===!0,summary:z(t.summary,e),groups:$,hidden:c.length-m.length,more:Math.max(0,Number(t.more)||0),folds:d}}var jt=Object.defineProperty,Gt=Object.getOwnPropertyDescriptor,w=(t,e,a,s)=>{for(var i=s>1?void 0:s?Gt(e,a):e,c=t.length-1,d;c>=0;c--)(d=t[c])&&(i=(s?d(e,a,i):d(i))||i);return s&&i&&jt(e,a,i),i};const L="sw.update.run";function Y(){try{return sessionStorage.getItem(L)??""}catch{return""}}function A(t){try{t?sessionStorage.setItem(L,t):sessionStorage.removeItem(L)}catch{}}const Kt=[n("בתשתית המערכת: הגדרות ‹ תוספים ‹ SmplWise Arx ‹ בדיקת עדכונים."),n('סמנו "גיבוי לפני העדכון" ולחצו על עדכון. ההתקנה נמשכת כמה דקות.'),n('חזרו לכאן ולחצו "בדוק אם יש עדכון". מכאן והלאה העדכונים יתבצעו מתוך Arx.')];let h=class extends R{constructor(){super(...arguments),this.data=null,this.loadError="",this.checking=!1,this.failure=null,this.degraded=!1,this.savingInterval=!1,this.intervalError="",this.tz="Asia/Jerusalem",this.runId="",this.runHint=null,this.confirmOpen=!1,this.backup=!0,this.applying=!1,this.applyError="",this.manualOpen=!1,this.switchSaving=!1,this.switchError="",this.openNotes=new Set,this.applyKey="",this.kindLabel=t=>{switch(t){case"new":return n("חדש");case"improved":return n("שופר");case"fixed":return n("תוקן");case"changed":return n("השתנה");case"security":return n("אבטחה");default:return""}}}connectedCallback(){super.connectedCallback(),!this.notHolder()&&(this.load(),et().then(t=>this.tz=t["time.zone"]??this.tz).catch(()=>{}))}async load(){this.loadError="";try{const t=await O();this.data=t,H(t.update_available,t.requires_platform_restart===!0);const e=t.run?.run_id??t.run?.id??"";e&&!this.runId?(this.runId=e,A(e)):!this.runId&&Y()&&(this.runId=Y())}catch(t){this.loadError=T(t)}}openConfirm(){this.backup=!0,this.applyError="",this.applyKey=X(),this.confirmOpen=!0}async confirmApply(){const t=this.data?.latest;if(!(this.applying||!t)){this.applying=!0,this.applyError="";try{const e=await vt({target_version:t,backup:this.backup,idempotency_key:this.applyKey});this.confirmOpen=!1,this.startRun(e)}catch(e){const a=U(e);this.applyError=D(a,"update"),(a.kind==="not_available"||a.kind==="version_mismatch"||a.kind==="in_progress")&&this.load()}finally{this.applying=!1}}}startRun(t){this.runHint=t,this.runId=t.run_id,A(t.run_id)}endRun(){this.runId="",this.runHint=null,A(""),this.load()}async check(){if(!this.checking){this.checking=!0,this.failure=null,this.degraded=!1;try{const t=await at();this.degraded=!t.refreshed||t.check_result==="refresh_failed_read_ok",this.data={...this.data??{update_available:!1},installed:t.installed,latest:t.latest,update_available:t.update_available,checked_at:t.checked_at,check_result:t.check_result,permitted:"yes"},H(t.update_available)}catch(t){this.failure=st(t),O().then(e=>this.data=e).catch(()=>{})}finally{this.checking=!1}}}async pickInterval(t){if(!(this.savingInterval||!this.data||this.data.interval_hours===t)){this.savingInterval=!0,this.intervalError="";try{const e=await rt(t);this.data={...this.data,interval_hours:e.interval_hours}}catch(e){this.intervalError=T(e)}finally{this.savingInterval=!1}}}async setApplyEnabled(t){if(!(this.switchSaving||!this.data)){this.switchSaving=!0,this.switchError="";try{const e=await it({"update.apply_enabled":t?"true":"false"});nt(),this.data={...this.data,apply_enabled:e.settings["update.apply_enabled"]!=="false"}}catch(e){this.switchError=T(e)}finally{this.switchSaving=!1}}}renderSwitch(t){const e=t.apply_enabled!==!1,a=!W()||N("system.configure");return r`<sw-card heading=${g("selfUpdate.heading")} data-update-switch-card>
      <div class="row">
        <span class="lbl" id="sw-update-switch-lbl">${g("selfUpdate.switchLabel")}</span>
        <sw-segmented label=${g("selfUpdate.switchLabel")} data-update-switch data-on=${e?"true":"false"} value=${e?"on":"off"} ?disabled=${!a||this.switchSaving}
          @change=${s=>{const i=s.detail.value==="on";e!==i&&this.setApplyEnabled(i)}}
          .options=${[!0,!1].map(s=>({value:s?"on":"off",label:s?g("selfUpdate.on"):g("selfUpdate.off"),attrs:{"data-update-switch-option":s?"on":"off"}}))}></sw-segmented>
      </div>
      <p class="msg" data-update-switch-hint>${g("selfUpdate.switchHint")}</p>
      ${a?p:r`<p class="msg" data-update-switch-ro>${g("selfUpdate.needsConfigure")}</p>`}
      ${this.switchError?r`<p class="msg err" role="alert" data-update-switch-error>${this.switchError}</p>`:p}
    </sw-card>`}when(t){if(!t)return"";const e=new Date(t);return Number.isNaN(e.getTime())?"":ot(e,{timeZone:this.tz})}failureText(t){switch(t.kind){case"rate_limited":return t.wait?n("הבדיקה בוצעה זה עתה. נסו שוב בעוד {n} שניות.",{n:t.wait}):n("הבדיקה בוצעה זה עתה. נסו שוב בעוד רגע.");case"not_permitted":return n("חסרה הרשאה בתשתית המערכת, ולכן אי אפשר לבדוק עדכונים.");case"unreachable":return n("תשתית המערכת אינה זמינה כרגע.");default:return t.message||n("הבדיקה נכשלה. נסו שוב.")}}renderStatus(t){return t.checked_at?t.update_available?r`<span class="status avail" data-update-status="available"><sw-icon name="info" size=${16}></sw-icon>${n("יש גרסה חדשה")}</span>`:t.check_result==="not_permitted"?r`<span class="status" data-update-status="not-permitted">${n("אין הרשאה לבדוק")}</span>`:t.check_result==="unreachable"||t.check_result==="error"?r`<span class="status" data-update-status="failed">${n("לא ניתן לבדוק")}</span>`:r`<span class="status up" data-update-status="current"><sw-icon name="check" size=${16}></sw-icon>${n("הגרסה מעודכנת")}</span>`:r`<span class="status" data-update-status="never">${n("טרם בוצעה בדיקה")}</span>`}renderNotes(t){const{newer:e,own:a}=Wt(t.notes);if(!t.update_available&&!a)return p;const s=t.latest??"",i=e.some(d=>d.version===s),c=t.update_available?"update":"installed";return r`<sw-card heading=${t.update_available?n("מה חדש"):n("מה חדש בגרסה הזו")} data-update-notes data-update-notes-mode=${c}>
      ${t.update_available?r`${e.map(d=>this.renderNote(d))}
            ${i?p:r`<p class="msg" data-update-notes-empty>${s?n("הפירוט של גרסה {v} יוצג כאן אחרי העדכון.",{v:s}):n("אין פירוט זמין")}</p>`}
            ${this.renderApply(t)}`:p}
      ${a?this.renderNote(a):p}
    </sw-card>`}toggleNote(t){const e=new Set(this.openNotes);e.has(t)?e.delete(t):e.add(t),this.openNotes=e}renderNote(t){const e=dt(),a=this.openNotes.has(t.version),s=Ft(t,e,a,this.kindLabel),i=s.date?lt(s.date,{lang:e}):"",c=d=>d==="he"?"rtl":"ltr";return r`<section class="note" data-update-note data-version=${s.version} data-installed=${s.installed?"true":"false"}>
      <div class="note-head">
        <h4 class="ver">${s.version}</h4>
        ${s.installed?r`<sw-badge kind="neutral" label=${n("מותקנת")} data-update-note-installed></sw-badge>`:p}
        ${i?r`<span class="day" data-update-note-date>${i}</span>`:p}
      </div>
      ${s.summary?r`<p class="sum" data-update-note-summary data-lang=${s.summary.lang}><span lang=${s.summary.lang} dir=${c(s.summary.lang)}>${s.summary.text}</span></p>`:p}
      ${s.groups.map(d=>r`<div class="grp" data-update-note-group=${d.kind}>
          ${d.label?r`<h5>${d.label}</h5>`:p}
          <ul>
            ${d.items.map(m=>r`<li data-update-note-item data-lang=${m.lang}><span lang=${m.lang} dir=${c(m.lang)}>${m.topic?r`<span class="topic">${m.topic}:</span> `:p}${m.rest}</span></li>`)}
          </ul>
        </div>`)}
      ${a&&s.more?r`<p class="msg" data-update-note-more-server>${n("ועוד {n} שינויים שלא מוצגים כאן.",{n:s.more})}</p>`:p}
      ${s.folds?r`<div class="note-foot"><sw-button size="sm" variant="ghost" data-update-note-toggle aria-expanded=${a?"true":"false"} @click=${()=>this.toggleNote(s.version)}>${a?n("פחות"):n("עוד ({n})",{n:s.hidden})}</sw-button></div>`:p}
      ${s.restart?r`<div class="txt" data-update-note-restart>${n("דורש הפעלה מחדש של תשתית המערכת")}</div>`:p}
    </section>`}renderApply(t){return t.permitted==="no"||this.failure?.kind==="not_permitted"||!this.failure&&t.check_result==="not_permitted"?r`<div class="apply" data-update-blocked>
        <p class="msg err">${n("ל-Arx אין הרשאה לעדכן את עצמו. נדרש שינוי חד-פעמי בהגדרות ההתקנה.")}</p>
        <div class="foot"><sw-button size="sm" data-update-manual-open aria-expanded=${this.manualOpen?"true":"false"} @click=${()=>this.manualOpen=!this.manualOpen}>${n("הוראות")}</sw-button></div>
        ${this.manualOpen?r`<ol class="how" data-update-manual>${Kt.map(a=>r`<li>${a}</li>`)}</ol>`:p}
      </div>`:t.apply_enabled===!1?r`<div class="apply" data-update-disabled><p class="msg" role="status">${g("selfUpdate.disabledNotice")}</p></div>`:r`<div class="foot"><sw-button variant="primary" icon="download" data-update-apply @click=${()=>this.openConfirm()}>${n("עדכן")}</sw-button></div>`}renderConfirm(t){return r`<sw-dialog ?open=${this.confirmOpen} ?locked=${this.applying} heading=${n("לעדכן את SmplWise Arx?")} data-update-dialog @close=${()=>this.confirmOpen=!1}>
      <div class="col">
        <div class="msg ver-line" data-update-dialog-versions>${n("מגרסה")} <span class="ver">${t.installed??"—"}</span> ${n("לגרסה")} <span class="ver">${t.latest??"—"}</span></div>
        <div class="msg">${n("המערכת לא תהיה זמינה כמה דקות")}</div>
        <label class="chk"><sw-toggle size="sm" labelHidden in-label label=${n("צור גיבוי לפני העדכון")} data-update-backup .checked=${this.backup} ?disabled=${this.applying} @change=${e=>this.backup=ct(e)}></sw-toggle><span>${n("צור גיבוי לפני העדכון")}</span></label>
        ${this.applyError?r`<p class="msg err" role="alert" data-update-apply-error>${this.applyError}</p>`:p}
      </div>
      <div slot="footer">
        <sw-button variant="primary" data-update-confirm ?disabled=${this.applying} @click=${()=>void this.confirmApply()}>${n("עדכן עכשיו")}</sw-button>
        <sw-button variant="ghost" data-update-cancel ?disabled=${this.applying} @click=${()=>this.confirmOpen=!1}>${n("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}notHolder(){return W()&&!N("system.update")}render(){if(this.notHolder())return r`<sw-page crumbs=${n("הגדרות")} heading=${n("עדכונים")}><sw-state-panel state="forbidden" data-update-forbidden></sw-state-panel></sw-page>`;const t=this.data;if(!t)return r`<sw-page crumbs=${n("הגדרות")} heading=${n("עדכונים")}>
        ${this.loadError?r`<sw-state-panel state="error" heading=${n("לא ניתן לטעון את מצב העדכונים")} hint=${this.loadError} actionLabel=${n("נסו שוב")} data-update-load-error @action=${()=>void this.load()}></sw-state-panel>`:r`<sw-state-panel state="loading" data-update-loading></sw-state-panel>`}
      </sw-page>`;if(this.runId)return r`<sw-page crumbs=${n("הגדרות")} heading=${n("עדכונים")}>
        <div class="col" data-system-update data-update-run-page>
          <sw-update-run .runId=${this.runId} .initial=${this.runHint} @run-dismiss=${()=>this.endRun()}></sw-update-run>
        </div>
      </sw-page>`;const e=t.interval_hours??6,a=this.failure?.kind==="not_permitted"||!this.failure&&t.check_result==="not_permitted",s=t.checked_at?`${this.when(t.checked_at)} · ${pt(t.check_result,t.update_available)}`:n("טרם בוצעה בדיקה");return r`<sw-page crumbs=${n("הגדרות")} heading=${n("עדכונים")}>
      <div class="col" data-system-update>
        <sw-card heading=${n("גרסה")}>
          <div class="rows">
            <div class="row"><span class="lbl">${n("גרסה מותקנת")}</span><span class="val ver" data-update-installed>${t.installed??"—"}</span></div>
            <div class="row"><span class="lbl">${n("הגרסה האחרונה")}</span><span class="val ver" data-update-latest>${t.latest??"—"}</span></div>
            <div class="row"><span class="lbl">${n("בדיקה אחרונה")}</span><span class="val" data-update-last>${s}</span></div>
            <div class="row">${this.renderStatus(t)}</div>
          </div>
          <div class="foot">
            <sw-button variant="primary" size="sm" icon="refresh" data-update-check ?disabled=${this.checking} @click=${()=>void this.check()}>${this.checking?n("בודק…"):n("בדוק אם יש עדכון")}</sw-button>
          </div>
          ${this.failure?r`<p class="msg err" role="alert" data-update-failure=${this.failure.kind}>${this.failureText(this.failure)}</p>`:a?r`<p class="msg err" data-update-failure="not_permitted">${this.failureText({kind:"not_permitted"})}</p>`:this.degraded?r`<p class="msg" role="status" data-update-degraded>${n("הרשימה לא רועננה, והבדיקה נעשתה לפי המצב הנוכחי. ייתכן שגרסה חדשה עוד לא מופיעה.")}</p>`:p}
        </sw-card>
        <sw-card heading=${n("בדיקה אוטומטית")} data-update-interval-card>
          <sw-segmented label=${n("תדירות בדיקה אוטומטית")} data-update-interval value=${String(e)} ?disabled=${this.savingInterval}
            @change=${i=>{const c=F.find(d=>String(d)===i.detail.value);c!==void 0&&this.pickInterval(c)}}
            .options=${F.map(i=>({value:String(i),label:ut(i),attrs:{"data-update-interval-option":String(i)}}))}></sw-segmented>
          ${this.intervalError?r`<p class="msg err" role="alert" data-update-interval-error>${this.intervalError}</p>`:p}
        </sw-card>
        ${this.renderSwitch(t)}
        ${this.renderNotes(t)}
        <sw-restarts-card ?required=${t.requires_platform_restart===!0} .reasons=${t.platform_restart_reasons??[]} @run-started=${i=>this.startRun(i.detail)}></sw-restarts-card>
      </div>
      ${this.renderConfirm(t)}
    </sw-page>`}};h.styles=[ht,M`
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
    /* WHATS-NEW-2640: one version's entry of the "What's new" card - version, date, summary, grouped lines, "עוד" */
    .note {
      display: grid;
      gap: 0.5rem;
      min-inline-size: 0;
    }
    .note + .note,
    .apply + .note,
    .foot + .note,
    .msg + .note {
      margin-block-start: 0.875rem;
      padding-block-start: 0.875rem;
      border-block-start: thin solid var(--sw-border);
    }
    .note-head {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .note h4 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .note .day {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .note .sum {
      margin: 0;
      font-size: var(--sw-fs-md);
      line-height: 1.55;
      color: var(--sw-text);
      overflow-wrap: anywhere;
    }
    .grp h5 {
      margin: 0 0 0.25rem;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .grp ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.375rem;
    }
    .grp li {
      position: relative;
      padding-inline-start: 1rem;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    .grp li::before {
      content: '';
      position: absolute;
      inset-inline-start: 0.25rem;
      inset-block-start: 0.6em;
      inline-size: 0.3rem;
      block-size: 0.3rem;
      border-radius: var(--sw-r-pill);
      background: var(--sw-text-3);
    }
    .grp li .topic {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .note-foot {
      display: flex;
    }
    .note .txt {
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
  `];w([u()],h.prototype,"data",2);w([u()],h.prototype,"loadError",2);w([u()],h.prototype,"checking",2);w([u()],h.prototype,"failure",2);w([u()],h.prototype,"degraded",2);w([u()],h.prototype,"savingInterval",2);w([u()],h.prototype,"intervalError",2);w([u()],h.prototype,"tz",2);w([u()],h.prototype,"runId",2);w([u()],h.prototype,"runHint",2);w([u()],h.prototype,"confirmOpen",2);w([u()],h.prototype,"backup",2);w([u()],h.prototype,"applying",2);w([u()],h.prototype,"applyError",2);w([u()],h.prototype,"manualOpen",2);w([u()],h.prototype,"switchSaving",2);w([u()],h.prototype,"switchError",2);w([u()],h.prototype,"openNotes",2);h=w([C("system-update")],h);export{h as SystemUpdate};
