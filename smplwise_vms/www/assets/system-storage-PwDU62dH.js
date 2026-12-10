import{F as L,bg as B,cR as p,a as N,aX as C,ae as _,kQ as z,q as w,b as i,A as c,ai as g,C as T,p as A,aT as M,ah as y,j as V,k as v,m as q}from"./index-BD0daTe0.js";import"./sw-chip-Bf0HuIM7.js";import{g as P,r as j,f as h,a as O}from"./storage-DY02awye.js";import{n as F,o as G}from"./cases-D1SgE4it.js";import{f as I}from"./exports-7kLRQaxM.js";import{b as Z}from"./bubble-chrome-B6R-URaj.js";import{a as K}from"./settings-CugJAcdC.js";import{t as s}from"./system-b-DNPPLFTX.js";import{f as H}from"./bytes-QYSxC3WX.js";import"./sw-logo-art-PLtEZJxU.js";const U=()=>B("storage/database"),Y=()=>L("storage/database/recompute"),J=(a=!1)=>B(`storage/recordings-by-camera${a?"?fresh=true":""}`);function u(a){return a==null||!Number.isFinite(a)||a<0?"—":H(a,{gb:!0})}function D(a,t){return!a||a<=0||!(t>0)?0:Math.min(100,Math.max(2,Math.round(a/t*1e3)/10))}function Q(a){const t=a.method==="dbstat"?"bytes":"rows",e=n=>t==="bytes"?n.bytes:n.rows,r=Math.max(0,...a.tables.map(n=>e(n)??0));return a.tables.map(n=>({name:n.table,value:e(n),unit:t,pct:D(e(n),r)}))}function E(a){return a==null?"—":a>=1e6?`${(a/1e6).toFixed(1)}M`:a>=1e4?`${(a/1e3).toFixed(1)}K`:String(a)}const W=a=>(Math.round(a/3600*10)/10).toFixed(1),x=a=>a.name||p("ערוץ {n}",{n:a.channel}),X={no_recorder:()=>p("מצלמה ללא מקליט"),not_supported:()=>p("המקליט אינו מדווח גודל קבצים"),no_track:()=>p("אין track הקלטה ידוע"),recorder_not_ready:()=>p("המקליט אינו מחובר"),missing_size:()=>p("לחלק מהקבצים אין גודל"),page_cap:()=>p("יותר קבצים ממה שנקרא"),repeated_page:()=>p("המקליט החזיר עמוד חוזר"),repeated_window:()=>p("יום של מעבר שעון")},R=a=>a?X[a]?.()??p("סיבה לא ידועה"):"",ss={source_unavailable:()=>p("המקליט לא ענה"),source_forbidden:()=>p("המקליט סירב לגישה"),source_error:()=>p("המקליט החזיר שגיאה"),source_invalid:()=>p("המקליט החזיר תשובה לא תקינה"),source_too_large:()=>p("תשובת המקליט גדולה מדי"),source_not_configured:()=>p("המקליט אינו מוגדר"),nvr_not_supported:()=>p("המקליט אינו תומך בחיפוש הזה"),rate_limited:()=>p("המקליט עמוס; נסו שוב בעוד כמה דקות")},as=a=>ss[(a??"").split(" · ")[0].trim()]?.()??p("הקריאה מהמקליט נכשלה");function ts(a){const t=a.cameras.filter(r=>r.status==="measured"&&r.bytes!==null),e=Math.max(0,...t.map(r=>r.bytes??0));return{measured:[...t].sort((r,n)=>(n.bytes??0)-(r.bytes??0)||x(r).localeCompare(x(n))).map(r=>({...r,pct:D(r.bytes,e)})),other:a.cameras.filter(r=>!(r.status==="measured"&&r.bytes!==null))}}var es=Object.defineProperty,rs=Object.getOwnPropertyDescriptor,m=(a,t,e,r)=>{for(var n=r>1?void 0:r?rs(t,e):t,$=a.length-1,b;$>=0;$--)(b=a[$])&&(n=(r?b(t,e,n):b(n))||n);return r&&n&&es(t,e,n),n};const is={plans:()=>s("תוכניות קומה"),thumbs:()=>s("תמונות אירועים"),backups:()=>s("גיבויים"),exports:()=>s("ייצוא קטעים"),imported:()=>s("ראיות מיובאות")},ns=[{name:s("כניסה ראשית"),gb:320},{name:s("אולם"),gb:410},{name:s("חצר אחורית"),gb:380},{name:s("לובי"),gb:180},{name:s("מחסן"),gb:96}];let o=class extends N{constructor(){super(...arguments),this.bubbleSkin=new C(this),this.range="30D",this.data=null,this.error="",this.loading=!1,this.tz="Asia/Jerusalem",this.db=null,this.dbError="",this.dbBusy=!1,this.rec=null,this.recError="",this.recBusy=!1,this.local=null,this.localError="",this.resuming=!1,this.signing=null,this.signingError="",this.signingBusy=!1,this.rotateConfirm=!1}connectedCallback(){super.connectedCallback(),_()&&(this.load(),this.loadSigning(),this.loadLocal(),this.loadDb(),z()||this.loadRec())}async loadDb(a=!1){this.dbBusy=!0;try{this.db=a?await Y():await U(),this.dbError=""}catch(t){this.dbError=w(t)}finally{this.dbBusy=!1}}async loadRec(a=!1){this.recBusy=!0;try{this.rec=await J(a),this.recError=""}catch(t){this.recError=w(t)}finally{this.recBusy=!1}}renderDatabase(){const a=this.db;if(!a)return i`<sw-card heading=${s("מסד הנתונים")} data-storage-db>${this.dbError?i`<div class="err">${this.dbError}</div>`:i`<div class="note">${s("טוען…")}</div>`}</sw-card>`;const t=Q(a),e=(n,$)=>$==="bytes"?u(n):s("{n} שורות",{n:E(n)}),r=n=>n.kind==="folder"?is[n.name]?.()??n.name:n.kind==="database"?s("מסד הנתונים כולו"):n.name;return i`<sw-card heading=${s("מסד הנתונים")} subheading=${s("קובץ המסד של המערכת בדיסק של התוסף · שטח שלא בשימוש נמדד בכל טעינה")} data-storage-db>
      ${this.dbError?i`<div class="err">${this.dbError}</div>`:c}
      <div class="ret">
        <div><div class="v" data-db-size>${g(u(a.db_bytes+a.wal_bytes))}</div><div class="l">${s("גודל המסד")}${a.wal_bytes?` · ${g(s("יומן כתיבה {n}",{n:u(a.wal_bytes)}))}`:""}</div></div>
        <div><div class="v" data-db-unused>${g(u(a.unused_bytes))}</div><div class="l">${s("שטח שלא בשימוש · {pct}% מהמסד",{pct:a.unused_pct})}</div></div>
      </div>
      <div class="hint gap-l">${a.method==="dbstat"?s("פירוק לפי טבלה (כולל האינדקסים שלה)"):s("פירוק לפי מספר שורות: גרסת מסד הנתונים כאן אינה מודדת גודל לכל טבלה")}</div>
      <div data-db-tables>
        ${t.map(n=>i`<div class="cam usage" data-db-table><span class="nm ltr">${n.name}</span><span class="bar"><i style="--p:${n.pct}%"></i></span><span class="gb">${g(e(n.value,n.unit))}</span></div>`)}
      </div>
      ${a.other.tables?i`<div class="hint">${s("ועוד {n} טבלאות",{n:a.other.tables})} · ${g(a.method==="dbstat"?u(a.other.bytes):s("{n} שורות",{n:E(a.other.rows)}))}</div>`:c}
      <div class="hint gap-l"><strong>${s("מה תופס הכי הרבה")}</strong></div>
      <div class="top" data-db-top>${a.top.map(n=>i`<span>${r(n)} <b>${g(u(n.bytes))}</b></span>`)}</div>
      <div class="gap-l acts">
        <sw-button size="sm" icon="refresh" data-db-recompute ?disabled=${this.dbBusy} @click=${()=>void this.loadDb(!0)}>${this.dbBusy?s("מחשב…"):s("חשב מחדש")}</sw-button>
        <span class="hint">${s("הפירוק חושב {time}",{time:this.fmt(a.computed_at)})}</span>
      </div>
    </sw-card>`}renderRecordings(){const a=this.rec,t=s("שימוש באחסון לפי מצלמה");if(!a)return i`<sw-card heading=${t} data-storage-rec>${this.recError?i`<div class="err">${this.recError}</div>`:i`<div class="note">${s("טוען…")}</div>`}</sw-card>`;const e=ts(a);return i`<sw-card heading=${t} subheading=${s("נמדד מרשימת הקבצים של המקליט · אתמול, {day}",{day:this.fmtDay(a.window.from)})} data-storage-rec>
      ${this.recError?i`<div class="err">${this.recError}</div>`:c}
      ${e.measured.length?i`${e.measured.map(r=>i`<div class="cam usage" data-rec-camera data-coverage=${r.coverage}>
              <span class="nm">${x(r)}<small>${s("{h} שעות הוקלטו · {n} קבצים",{h:W(r.recorded_s),n:r.files})}${r.coverage==="partial"?` · ${s("חלקי")}${r.reason?`: ${R(r.reason)}`:""}`:""}</small>${r.held_estimate_bytes!==null?i`<small data-rec-estimate>${g(s("≈ {n} מוחזק (אומדן)",{n:u(r.held_estimate_bytes)}))}</small>`:c}</span>
              <span class="bar"><i style="--p:${r.pct}%"></i></span>
              <span class="gb">${g(u(r.bytes))}<small>${s("ליום")}</small></span>
            </div>`)}
            <div class="hint gap-s" data-rec-total>${g(s("סה״כ אתמול {n} ב־{c} מצלמות",{n:u(a.total_bytes),c:a.measured_cameras}))}${a.partial?` · ${s("חלק מהימים חלקיים")}`:""}</div>`:i`<div class="note" data-rec-empty>${s("אין מצלמה שהמקליט שלה מדווח גודל קבצים.")}</div>`}
      ${e.other.length?i`<div class="hint gap-s" data-rec-other>${s("לא נמדדו:")} ${e.other.map(r=>`${x(r)} (${r.status==="error"?s("שגיאה: {e}",{e:as(r.reason)}):R(r.reason)})`).join(" · ")}</div>`:c}
      <div class="hint gap-s">${s('גודל הקבצים כפי שהמקליט מדווח אותם. "מוחזק" הוא אומדן: הגודל של אתמול כפול ימי השמירה שנמדדו.')}</div>
      <div class="gap-m"><sw-button size="sm" icon="refresh" data-rec-refresh ?disabled=${this.recBusy} @click=${()=>void this.loadRec(!0)}>${this.recBusy?s("שואל את המקליט…"):s("קרא שוב מהמקליט")}</sw-button></div>
    </sw-card>`}fmtDay(a){return T(new Date(a),{timeZone:this.tz})}async loadLocal(){try{this.local=await P(),this.localError=""}catch(a){this.localError=w(a)}}async resume(){this.resuming=!0;try{this.local=await j(),this.localError=""}catch(a){this.localError=w(a),this.loadLocal()}finally{this.resuming=!1}}renderDiskGuard(){const a=this.local;if(!a)return this.localError?i`<div class="err">${this.localError}</div>`:c;const t=a.data_disk,e=a.exports.paused_disk_full,r=a.exports.counters;return i`<sw-card heading=${s("הדיסק של התוסף")} subheading=${s("ייצואים, תמונות אירועים וגיבויים נשמרים כאן · ייצוא חדש נדחה מתחת ל־{min} פנויים, וייצוא שרץ מושהה עד שיתפנה מקום",{min:h(t.min_free_mb)})} data-storage-disk-guard>
      ${this.localError?i`<div class="err">${this.localError}</div>`:c}
      <div class="ret">
        <div><div class="v" data-local-free>${g(h(t.free_mb))}</div><div class="l">${g(s("פנויים מתוך {total} · מינימום {min}",{total:h(t.total_mb),min:h(t.min_free_mb)}))}</div></div>
        <div>
          <div><sw-badge kind=${t.low?"error":e?"stale":"recorded"} label=${t.low?s("מתחת למינימום · ייצוא חדש נדחה"):e?s("{n} ייצואים מושהים",{n:e}):s("תקין")} data-local-state></sw-badge></div>
          <div class="l">${s("בתור {n} מתוך {max}",{n:a.exports.waiting,max:a.exports.max_waiting})} · ${s("נדחו בגלל מקום {n}",{n:r.refused_disk})} · ${s("הושהו {n}",{n:r.paused_disk_full})} · ${s("חודשו {n}",{n:r.resumed})}${r.refused_queue_full?` · ${s("נדחו בתור מלא {n}",{n:r.refused_queue_full})}`:""}</div>
          ${e?i`<div style="margin-block-start:6px"><sw-button size="sm" icon="refresh" data-local-resume ?disabled=${this.resuming||t.low} @click=${()=>this.resume()}>${this.resuming?s("ממשיך…"):s("המשך ייצואים מושהים")}</sw-button></div>`:c}
        </div>
      </div>
      ${a.ingest_queue.dropped||a.ingest_queue.coalesced?i`<div class="hint" style="margin-block-start:6px">${s("תור קליטת ההתראות מה־NVR: {merged} אוחדו לרצף אחד · {dropped} נזרקו כשהמסד היה איטי (שיא {peak} מתוך {max})",{merged:a.ingest_queue.coalesced,dropped:a.ingest_queue.dropped,peak:a.ingest_queue.high_water,max:a.ingest_queue.max})}</div>`:c}
      ${a.portal_start?.dropped?i`<div class="hint" style="margin-block-start:6px" data-local-portal-dropped>${s("בקשות קוד בפורטל הספקים: {dropped} נזרקו כשהתור היה מלא (מתוך {total})",{dropped:a.portal_start.dropped,total:a.portal_start.accepted+a.portal_start.dropped})}</div>`:c}
    </sw-card>`}async load(a=!1){this.loading=!0,this.error="";try{const[t,e]=await Promise.all([A(),O(a)]);this.tz=t["time.zone"]??this.tz,this.data=e}catch(t){this.error=w(t)}finally{this.loading=!1}}fmt(a){return a?M(new Date(a),{timeZone:this.tz}):"—"}async loadSigning(){try{this.signing=await F(),this.signingError=""}catch(a){this.signingError=w(a)}}async rotateKey(){this.signingBusy=!0;try{this.signing=await G(),this.rotateConfirm=!1}catch(a){this.signingError=w(a)}finally{this.signingBusy=!1}}renderLocal(a){const t=a.local;if(!t)return c;const e=I;return i`<sw-card heading=${s("אחסון התוסף (/data)")} subheading=${s("נמדד בכל טעינה · הקבצים שהמערכת שומרת אצלה, לא ב־NVR")} data-storage-local>
      <div class="kv">
        <div><span>${s("פנוי")}</span><strong>${g(s("{free} מתוך {total}",{free:e(t.free_bytes),total:e(t.total_bytes)}))}</strong></div>
        <div><span>${s("ייצוא קטעים")}</span><strong>${e(t.exports_bytes)}</strong></div>
        <div><span>${s("תיקים (תמונות וחבילות)")}</span><strong>${e(t.cases_bytes)}</strong></div>
        <div><span>${s("ראיות מיובאות")}</span><strong data-storage-imported data-bytes=${String(t.imported.bytes)}>${e(t.imported.bytes)} · ${s("{n} תיקים מיובאים",{n:t.imported.cases})}</strong></div>
      </div>
      <div class="note" style="margin-block-start:6px">${s("קבצי ראיות מיובאות נשמרים לכל תיק מיובא בנפרד ונמחקים יחד עם התיק.")}</div>
    </sw-card>`}renderSigning(){const a=this.signing,t=e=>e?e.replace("T"," ").replace("Z"," UTC"):"—";return i`<sw-card heading=${s("חתימת ראיות")} subheading=${s("כל חבילת ראיות חתומה ב־Ed25519 במפתח הפעיל של המתקן; החלק הפרטי נשאר ב־/data/keys ואינו נכלל בגיבוי")} data-signing>
      ${this.signingError?i`<div class="note">${this.signingError}</div>`:c}
      ${a?i`<div class="kv">
              <div><span>${s("מפתח פעיל")}</span><strong class="ltr" data-signing-active>${a.active??"—"}</strong></div>
              <div><span>${s("נוצר")}</span><strong>${t(a.keys.find(e=>e.kid===a.active)?.created_at??null)}</strong></div>
              <div><span>${s("מפתחות שהוחלפו")}</span><strong>${a.keys.filter(e=>e.retired_at).length}</strong></div>
              <div><span>${s("מפתח ציבורי (base64)")}</span><strong class="ltr" style="word-break:break-all;font-size:var(--sw-fs-xs)">${a.keys.find(e=>e.kid===a.active)?.public_key??"—"}</strong></div>
            </div>
            ${a.keys.filter(e=>e.retired_at).length?i`<div class="note">${s("מפתחות שהוחלפו נשמרים לאימות חבילות ישנות:")} ${a.keys.filter(e=>e.retired_at).map(e=>`${e.kid} (${s("עד {time}",{time:t(e.retired_at)})})`).join(", ")}</div>`:c}
            <div class="note" style="margin-block-start:6px">${a.trust} ${s("אימות מחוץ למערכת:")} <span class="ltr">scripts/verify_bundle.py bundle.zip --keyring keyring.json</span></div>
            ${a.can_rotate?this.rotateConfirm?i`<div class="note" style="margin-block-start:6px">${s("החלפת מפתח: חבילות חדשות ייחתמו במפתח חדש; הישן נשאר בטבעת לאימות. הפעולה נרשמת באודיט.")} <sw-button size="sm" variant="danger" data-signing-rotate-confirm ?disabled=${this.signingBusy} @click=${()=>this.rotateKey()}>${s("החלף עכשיו")}</sw-button> <sw-button size="sm" variant="ghost" @click=${()=>this.rotateConfirm=!1}>${s("ביטול")}</sw-button></div>`:i`<div style="margin-block-start:8px"><sw-button size="sm" icon="refresh" data-signing-rotate @click=${()=>this.rotateConfirm=!0}>${s("החלפת מפתח חתימה")}</sw-button></div>`:c}`:i`<div class="note">${s("טוען…")}</div>`}
    </sw-card>`}renderNvrLess(){const a=this.data;return i`<sw-page crumbs=${s("הגדרות")} heading=${s("אחסון")} subheading=${s("האחסון המקומי של ה־Add-on (/data) · מצב ללא NVR")}>
      <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?s("בודק…"):s("רענון")}</sw-button>
      ${this.error?i`<div class="err">${this.error}</div>`:c}
      ${this.renderDiskGuard()}
      ${a?this.renderLocal(a):c}
      ${this.renderDatabase()}
      <sw-state-panel icon="storage" data-storage-nvr-less state="empty" heading=${s("מצב ללא NVR")} hint=${s("ההתקנה פועלת ללא NVR: אין הקלטות, דיסקים או תוכנית הקלטה לקרוא.")}></sw-state-panel>
    </sw-page>`}renderApi(){if(z())return this.renderNvrLess();if(this.error&&!this.data)return i`<sw-page crumbs=${s("הגדרות")} heading=${s("אחסון ותוכנית הקלטה")}><sw-state-panel state="error" hint=${this.error} actionLabel=${s("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>${this.renderDiskGuard()}</sw-page>`;const a=this.data;if(!a)return i`<sw-page crumbs=${s("הגדרות")} heading=${s("אחסון ותוכנית הקלטה")}>${this.renderDiskGuard()}<sw-state-panel state="loading"></sw-state-panel></sw-page>`;const t=a.totals,e=a.retention,r=16,n=2*Math.PI*r,$=t?.used_pct??0,b=e.measured_days_min==null?"—":e.measured_days_min===e.measured_days_max?`${e.measured_days_min}`:`${e.measured_days_min}–${e.measured_days_max}`;return i`
      <sw-page crumbs=${s("הגדרות")} heading=${s("אחסון ותוכנית הקלטה")} subheading=${s("קריאה בלבד מה־NVR · נמדד לעומת אומדן, עם הסיבה לכל מספר · אין format, RAID או מחיקה מכאן")}>
        <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?s("שואל את ה־NVR…"):s("רענון מול ה־NVR")}</sw-button>
        ${this.error?i`<div class="err">${this.error}</div>`:c}
        ${this.renderDiskGuard()}
        ${this.renderLocal(a)}
        ${a.nvr.configured?a.nvr.reachable?i`
                <div class="kpis" data-storage-kpis>
                  <sw-card flush class="kpi"><div><div class="v">${h(t?.used_mb)}</div><div class="l">${s("בשימוש (נמדד מה־NVR)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${h(t?.capacity_mb)}</div><div class="l">${s("קיבולת")} · ${s("{n} דיסקים",{n:t?.disks??0})}${t?.nas?` · ${t.nas} NAS`:""} · ${s("מצב {mode}",{mode:a.work_mode??"?"})}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${t?.used_pct==null?"—":`${t.used_pct}%`}</div><div class="l">${s("ניצולת")} · ${s("פנוי {n}",{n:h(t?.free_mb)})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${y`<circle cx="20" cy="20" r=${r} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${r} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${n*$/100} ${n}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
                </div>
                <sw-card heading=${s("שמירת הקלטות (retention)")} subheading=${s("שני מספרים שונים בכוונה: מה שנמדד מול מה שמוערך")} data-storage-retention>
                  <div class="ret">
                    <div><div class="v">${b}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${s("ימים")}</span></div><div class="l"><strong>${s("נמדד")}</strong> · ${e.measured_reason}</div></div>
                    <div><div class="v">${e.estimated_days==null?"—":`≈ ${e.estimated_days}`}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${s("ימים")}</span></div><div class="l"><strong>${s("אומדן")}</strong> · ${e.estimated_reason}</div></div>
                  </div>
                </sw-card>
                ${this.renderRecordings()}
                <div class="grid">
                  <sw-card heading=${s("תוכנית הקלטה לפי מצלמה")} subheading=${a.schedule_error??s("נקרא מ־ISAPI record/tracks · pre/post בשניות · ההקלטה המוקדמת ביותר שנמצאה")}>
                    <div class="tbl cams" data-storage-cameras>
                      <div class="r h"><span>${s("מצלמה")}</span><span>${s("מצב הקלטה")}</span><span>pre / post</span><span>${s("זרם")}</span><span>${s("הקלטה מוקדמת ביותר")}</span><span class="num">${s("ימים")}</span></div>
                      ${a.cameras.map(d=>i`<div class="r" data-storage-camera><span>${d.name}<small>${s("ערוץ")} ${d.channel}${d.track_id?` · track ${d.track_id}`:""}</small></span><span>${d.summary}${d.expiry&&d.expiry!=="P0DT0H"?i`<small>${s("תפוגה {value}",{value:d.expiry})}</small>`:c}</span><span class="num">${d.pre_s??"—"} / ${d.post_s??"—"}</span><span class="num">${d.bitrate_kbps?`${d.bitrate_kbps} kbps`:"—"}${d.resolution?i`<small class="num">${d.resolution}${d.fps?` · ${d.fps} fps`:""}</small>`:c}</span><span>${this.fmt(d.oldest_recording_at)}<small>${d.retention_reason}</small></span><span class="num">${d.retention_days??"—"}</span></div>`)}
                    </div>
                  </sw-card>
                  <div>
                    <sw-card heading=${s("דיסקים")} subheading=${s("{ok} מתוך {total} תקינים",{ok:t?.disks_ok??0,total:(t?.disks??0)+(t?.nas??0)})}>
                      <div class="tbl disks" data-storage-disks>
                        <div class="r h"><span>${s("שם")}</span><span>${s("סוג")}</span><span>${s("מצב")}</span><span class="num">${s("קיבולת")}</span><span class="num">${s("פנוי")}</span><span>${s("גישה")}</span></div>
                        ${[...a.disks,...a.nas].map(d=>i`<div class="r" data-storage-disk><span>${d.name}${d.path?i`<small>${d.path}</small>`:c}</span><span>${d.kind}</span><span><sw-badge kind=${d.status==="ok"?"recorded":"error"} label=${d.status}></sw-badge></span><span class="num">${h(d.capacity_mb)}</span><span class="num">${h(d.free_mb)}</span><span>${d.property}</span></div>`)}
                      </div>
                    </sw-card>
                    ${this.renderSigning()}
                    <sw-card heading=${s("מה המערכת לא עושה ב־NVR")} subheading=${s("גבולות הפיילוט")} data-storage-limits>
                      <ul class="limits">${a.limits.notes.map(d=>i`<li>${d}</li>`)}</ul>
                      <div style="margin-block-start:6px"><sw-button size="sm" disabled icon="edit">${s("עריכת מדיניות הקלטה (לא בפיילוט)")}</sw-button></div>
                    </sw-card>
                  </div>
                </div>
                <div class="hint">${s("נקרא {time}",{time:this.fmt(a.generated_at)})}${a.cached?` · ${s("מהמטמון (עד 10 דקות)")}`:` · ${s("עכשיו")}`} · ${s("חיפוש ההקלטה המוקדמת: {n} ימים אחורה, שאילתה אחת לכל מצלמה.",{n:e.lookback_days})}</div>
              `:i`<sw-state-panel state="error" heading=${s("אין תשובה מה־NVR")} hint=${a.nvr.error??""} actionLabel=${s("נסה שוב")} @action=${()=>this.load(!0)}></sw-state-panel>
                ${this.renderSigning()}`:i`<sw-state-panel icon="storage" state="empty" heading=${s("ה־NVR לא מוגדר")} hint=${s("הגדר את פרטי ה־NVR בהגדרות התוסף; המסך קורא ממנו בלבד.")}></sw-state-panel>`}
        ${this.renderDatabase()}
      </sw-page>
    `}render(){if(_())return this.renderApi();const a=[.3,.36,.45,.5,.58,.63,.7],t=600,e=200,r=l=>l/(a.length-1)*420,n=l=>170-l*150,$=a.map((l,f)=>`${f===0?"M":"L"}${r(f)} ${n(l)}`).join(" "),b=`M${r(a.length-1)} ${n(.7)} L520 ${n(.86)} L${t} ${n(1)}`,d=16,k=2*Math.PI*d,S=410;return i`
      <sw-page crumbs=${s("הגדרות")} heading=${s("אנליטיקת אחסון")} subheading=${s("Beta · ניטור שימוש, תכנון קדימה ושליטה · נתון נמדד לעומת אומדן מסומן · אין format או RAID · נתוני הדגמה")}>
        <div slot="actions" style="display:flex;gap:4px">${["7D","30D","90D","1Y"].map(l=>i`<sw-chip ?selected=${this.range===l} @click=${()=>this.range=l}>${l}</sw-chip>`)}</div>
        <div class="kpis">
          <sw-card flush class="kpi"><div><div class="v">1.3 TB</div><div class="l">${s("אחסון בשימוש (נמדד)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">1.9 TB</div><div class="l">${s("קיבולת כוללת")}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">68%</div><div class="l">${s("ניצולת")} · ${s("≈ {n} ימים נשמרים",{n:11})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${y`<circle cx="20" cy="20" r=${d} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${d} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${k*.68} ${k}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
        </div>
        <sw-card heading=${s("תחזית שימוש באחסון")} subheading=${s("עד הקו: נתון נמדד · אחרי הקו: אומדן (אינו תחזית פשוטה של דיסק מתמלא)")}>
          <svg class="trend" viewBox="0 0 ${t} ${e}" preserveAspectRatio="none" role="img" aria-label=${s("תחזית אחסון")}>
            ${y`
              ${[.25,.5,.75,1].map(l=>y`<line x1="0" x2=${t} y1=${n(l)} y2=${n(l)} stroke="var(--sw-border)" />`)}
              <path d="${$} L${r(a.length-1)} 170 L0 170 Z" fill="var(--sw-accent-soft)" />
              <path d="${$}" fill="none" stroke="var(--sw-accent)" stroke-width="2.5" />
              <path d="${b}" fill="none" stroke="var(--sw-accent)" stroke-width="2" stroke-dasharray="5 5" opacity="0.7" />
              <line x1=${r(a.length-1)} x2=${r(a.length-1)} y1="10" y2="170" stroke="var(--sw-stale)" stroke-dasharray="4 4" />
              <rect x="470" y="18" width="110" height="34" rx="6" fill="var(--sw-surface)" stroke="var(--sw-border)" />
              <text x="525" y="32" font-size="10.5" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${s("אומדן מילוי")}</text>
              <text x="525" y="46" font-size="11" font-weight="600" text-anchor="middle" fill="var(--sw-text)" font-family="var(--sw-font)">≈ 25.09.2026</text>
              ${[s("ינו"),s("פבר"),s("מרץ"),s("אפר"),s("מאי"),s("יונ"),s("יול")].map((l,f)=>y`<text x=${r(f)} y="190" font-size="10" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${l}</text>`)}
              ${["0.5 TB","1 TB","1.5 TB","1.9 TB"].map((l,f)=>y`<text x="4" y=${n(.25*(f+1))-3} font-size="9.5" fill="var(--sw-text-3)" font-family="var(--sw-font)">${l}</text>`)}
            `}
          </svg>
        </sw-card>
        <div class="grid">
          <sw-card heading=${s("שימוש באחסון לפי מצלמה")} subheading=${s("נמדד · לפני retention")}>
            ${ns.map(l=>i`<div class="cam"><span>${l.name}</span><span class="bar"><i style="--p:${l.gb/S*100}%"></i></span><span class="gb ltr">${l.gb} GB</span></div>`)}
            <div class="hint" style="margin-block-start:6px">${s("מחיקת הקלטות לפי retention מבטלת cache בהתאם.")}</div>
          </sw-card>
          <sw-card heading=${s("מדיניות הקלטה")} subheading=${s("קריאה מה־NVR")}>
            <div class="policy"><span class="ic"><sw-icon name="history" size=${14}></sw-icon></span><span>${s("רציפה")}<small>${s("{n} מצלמות",{n:5})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="activity" size=${14}></sw-icon></span><span>${s("לפי תנועה")}<small>${s("{n} מצלמות",{n:4})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="calendar" size=${14}></sw-icon></span><span>${s("מתוזמנת")}<small>${s("{n} מצלמות",{n:0})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="bell" size=${14}></sw-icon></span><span>${s("לפי אירוע")}<small>${s("{n} מצלמה",{n:1})} · pre/post 5s / 10s</small></span></div>
            <div style="margin-block-start:10px"><sw-button size="sm" disabled icon="edit">${s("עריכת מדיניות (לא בפיילוט)")}</sw-button></div>
          </sw-card>
        </div>
      </sw-page>
    `}};o.styles=[K,V`
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    /* R5-SYSTEM-297: the three counters are the hero row - a 32/800 figure in the heading ink, a 13 px label in the secondary ink; the
       icon square steps back (28 px, quiet) so the number is the object (taste §5) */
    .kpi {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
    }
    .kpi .v {
      font-size: var(--sw-fs-4xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.03em;
      line-height: 1.05;
      color: var(--sw-heading, var(--sw-text));
      font-variant-numeric: tabular-nums;
    }
    .kpi .l {
      margin-block-start: 4px;
      font-size: var(--sw-fs-base);
      color: var(--sw-text-2);
    }
    .kpi .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      margin-inline-start: auto;
    }
    .kpi svg {
      inline-size: 40px;
      block-size: 40px;
      margin-inline-start: auto;
    }
    .trend {
      inline-size: 100%;
      block-size: 200px;
      direction: ltr;
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .cam {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr) 64px;
      align-items: center;
      gap: 10px;
      padding: 7px 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-heading, var(--sw-text));
    }
    .cam .bar {
      block-size: 8px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      overflow: hidden;
    }
    .cam .bar i {
      display: block;
      block-size: 100%;
      inline-size: var(--p);
      background: var(--sw-accent);
      border-radius: var(--sw-r-2xs);
    }
    .cam.usage {
      grid-template-columns: minmax(0, calc(var(--sw-s-10) * 4.5)) minmax(0, 1fr) calc(var(--sw-s-10) * 2.2);
    }
    .cam .nm {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cam small {
      display: block;
      white-space: normal;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular);
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: calc(var(--sw-s-1) * 1.5);
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .top span {
      padding: calc(var(--sw-s-1) * 0.75) var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .gap-s {
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .gap-m {
      margin-block-start: var(--sw-s-2);
    }
    .gap-l {
      margin-block-start: var(--sw-s-3);
    }
    .acts {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .top b {
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
    }
    .cam .gb {
      text-align: end;
      font-variant-numeric: tabular-nums;
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-sm);
    }
    .policy {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .policy:last-child {
      border-block-end: 0;
    }
    .policy .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .policy small {
      display: block;
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-sm);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .tbl {
      display: flex;
      flex-direction: column;
    }
    .tbl .r {
      display: grid;
      gap: 8px;
      align-items: center;
      padding: 7px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .tbl .r:last-child {
      border-block-end: 0;
    }
    .tbl .h {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      border-block-end: 1px solid var(--sw-border-strong);
    }
    .tbl.disks .r {
      grid-template-columns: minmax(0, 1.2fr) 70px 90px 90px 90px 50px;
    }
    .tbl.cams .r {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.6fr) 90px 130px 150px 80px;
    }
    .tbl small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .num {
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: end;
    }
    .ret {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .ret .v {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
    }
    .ret .l {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 4px;
    }
    .limits li {
      font-size: var(--sw-fs-sm);
      margin-block-end: 4px;
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      .tbl.disks .r,
      .tbl.cams .r {
        grid-template-columns: 1fr 1fr;
      }
      .tbl .h {
        display: none;
      }
      .ret {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 1023px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 767px) {
      .kpis {
        grid-template-columns: 1fr;
      }
      /* RECDB-CARD-2600: on a phone the bar takes its own full-width line under the name and the figure */
      .cam.usage {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: var(--sw-s-1);
      }
      .cam.usage .bar {
        grid-column: 1 / -1;
        order: 3;
      }
    }
  `,Z];m([v()],o.prototype,"range",2);m([v()],o.prototype,"data",2);m([v()],o.prototype,"error",2);m([v()],o.prototype,"loading",2);m([v()],o.prototype,"tz",2);m([v()],o.prototype,"db",2);m([v()],o.prototype,"dbError",2);m([v()],o.prototype,"dbBusy",2);m([v()],o.prototype,"rec",2);m([v()],o.prototype,"recError",2);m([v()],o.prototype,"recBusy",2);m([v()],o.prototype,"local",2);m([v()],o.prototype,"localError",2);m([v()],o.prototype,"resuming",2);m([v()],o.prototype,"signing",2);m([v()],o.prototype,"signingError",2);m([v()],o.prototype,"signingBusy",2);m([v()],o.prototype,"rotateConfirm",2);o=m([q("system-storage")],o);export{o as SystemStorage};
