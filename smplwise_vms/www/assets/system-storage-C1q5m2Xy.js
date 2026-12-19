import{b9 as G,n as N,o as c,a as T,b0 as A,z as f,A as l,b as i,G as P,aY as O,q as M,J as F,be as V,c_ as g,K as B,nm as S,ao as u,p as W,an as x}from"./index-BL5rUT-g.js";import"./sw-chip-BiFxaZq6.js";import{r as I,c as K}from"./recording-proof-DC0QzmON.js";import{s as H,r as Z,m as U,h as D,d as Y,a as J,b as Q}from"./recording-certificates-card-CkgJMN4A.js";import{r as o}from"./recording-proof-CgTMlZvo.js";import{a as X,r as ss,f as w,g as as}from"./storage-B92YpZIG.js";import{n as ts,o as es}from"./cases-N9OiS6Z9.js";import{f as rs}from"./exports-DqM8bnwT.js";import{b as is}from"./bubble-chrome-C9LZ6YU6.js";import{a as ns}from"./settings-CDKQyJP_.js";import{t as a}from"./system-b-Cd5En53_.js";import{f as os}from"./bytes-QYSxC3WX.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-pager-zxHxJSjy.js";var ds=Object.defineProperty,ls=Object.getOwnPropertyDescriptor,_=(s,t,r,e)=>{for(var n=e>1?void 0:e?ls(t,r):t,h=s.length-1,$;h>=0;h--)($=s[h])&&(n=(e?$(t,r,n):$(n))||n);return e&&n&&ds(t,r,n),n};const E=8;let y=class extends T{constructor(){super(...arguments),this.skin=new A(this),this.data=null,this.error="",this.busy=!1,this.msg=null,this.all=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await I(),this.error=""}catch(s){this.error=f(s)}}async check(){this.busy=!0,this.msg=null;try{const s=await K();this.data=s,this.msg={tone:"ok",text:s.checked?o("checkQueued"):o("checkSkipped")}}catch(s){this.msg={tone:"err",text:f(s)}}finally{this.busy=!1}}row(s){const t=H(s),r=Z(s),e=s.state!=="off"&&s.state!=="excluded"&&!!s.day,n=U(s.longest_gap_s),h=n>=120?o("gapsSomeH",{n:s.gaps.length,h:D(s.longest_gap_s)}):o("gapsSome",{n:s.gaps.length,m:n}),$=!e||s.gap_state==="unknown"?"—":s.gaps.length?h:o(s.weaker?"gapsWeaker":"gapsNone"),d=e&&s.days_kept!==null?o("keptOf",{d:Y(s.days_kept),t:s.target_days}):"—";return i`<div class="r" data-rp-camera=${s.id} data-rp-state=${s.state}>
      <span class="nm">${s.name}${s.expect==="events"&&e?i`<small>${o("byEvents")}</small>`:l}${r?i`<small data-rp-reason=${r}>${o(r)}</small>`:l}</span>
      <span class="st"><sw-badge kind=${J(s)} label=${o(t)} data-rp-word=${t}></sw-badge></span>
      <span class="cell num"><span class="lab">${o("colRecorded")}</span>${e&&s.recorded_s!==null?o("hours",{h:D(s.recorded_s)}):"—"}</span>
      <span class="cell"><span class="lab">${o("colGaps")}</span><span class="num" data-rp-gaps>${$}</span></span>
      <span class="cell"><span class="lab">${o("colKept")}</span><span class="num" data-rp-kept>${d}</span></span>
    </div>`}render(){const s=o("title");if(this.error&&!this.data)return i`<sw-card heading=${s} data-rp-card><sw-state-panel compact state="error" heading=${s} hint=${this.error} actionLabel=${o("checkAgain")} @action=${()=>void this.load()} data-rp-error></sw-state-panel></sw-card>`;const t=this.data;if(!t)return i`<sw-card heading=${s} data-rp-card><sw-state-panel compact state="loading" heading=${o("loading")}></sw-state-panel></sw-card>`;const r=t.enabled?[t.progress.checked?o("night",{day:P(`${t.day}T12:00:00`)}):o("noNight"),o("progress",{c:t.progress.checked,t:t.progress.total}),o("nextCheck",{t:O(t.next_check_at)})].join(" · "):o("sub"),e=Q(t.cameras),n=this.all?e:e.slice(0,E);return i`<sw-card heading=${s} subheading=${r} data-rp-card data-rp-enabled=${t.enabled?"true":"false"}>
      ${t.enabled?i`<div class="kpis" data-rp-kpis>
            <div class="kpi" data-rp-kpi="ok"><b class="num">${t.counts.ok}</b><span>${o("kOk")}</span></div>
            <div class="kpi" data-rp-kpi="warn" data-tone=${t.counts.warn?"warn":"none"}><b class="num">${t.counts.warn}</b><span>${o("kWarn")}</span></div>
            ${t.counts.filling?i`<div class="kpi" data-rp-kpi="filling"><b class="num">${t.counts.filling}</b><span>${o("kFilling")}</span></div>`:l}
            ${t.counts.weaker?i`<div class="kpi" data-rp-kpi="weaker"><b class="num">${t.counts.weaker}</b><span>${o("kWeaker")}</span></div>`:l}
            <div class="kpi" data-rp-kpi="unknown"><b class="num">${t.counts.unknown}</b><span>${o("kUnknown")}</span></div>
            <div class="kpi" data-rp-kpi="target"><b class="num">${t.required_days}</b><span>${o("kTarget")}</span></div>
          </div>
          ${e.length?i`<div class="tbl" data-rp-table>
                <div class="r h"><span>${o("colCamera")}</span><span>${o("colState")}</span><span>${o("colRecorded")}</span><span>${o("colGaps")}</span><span>${o("colKept")}</span></div>
                ${n.map(h=>this.row(h))}
              </div>
              ${e.length>E?i`<div class="more"><sw-button size="sm" variant="ghost" data-rp-more @click=${()=>this.all=!this.all}>${this.all?o("less"):o("more",{n:e.length-E})}</sw-button></div>`:l}`:t.hidden?l:i`<div class="note" data-rp-empty>${o("empty")}</div>`}
          <div class="note">${o("note")}${t.counts.filling?i` <span data-rp-filling>${o("noteFilling")}</span>`:l}${t.counts.weaker?i` <span data-rp-weaker>${o("noteWeaker")}</span>`:l}${t.hidden?i` <span data-rp-hidden>${o("noteHidden",{n:t.hidden})}</span>`:l}</div>`:i`<div class="note" data-rp-off>${o("off")}</div>`}
      <div class="actions">
        ${t.can_manage&&t.enabled?i`<sw-button size="sm" icon="refresh" data-rp-check ?disabled=${this.busy} @click=${()=>void this.check()}>${this.busy?o("checking"):o("checkAgain")}</sw-button>`:l}
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-rp-msg>${this.msg.text}</span>`:l}
      </div>
    </sw-card>`}};y.styles=N`
    :host {
      display: block;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 3)), 1fr));
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
    }
    .kpi {
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      background: var(--sw-surface);
    }
    .kpi b {
      display: block;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .kpi span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpi[data-tone='warn'] {
      border-color: var(--sw-stale);
    }
    .tbl {
      display: grid;
    }
    .r {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 0.8fr) minmax(0, 1.3fr) minmax(0, 1fr);
      gap: var(--sw-s-1) var(--sw-s-3);
      align-items: center;
      padding-block: var(--sw-s-2);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .r.h {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      padding-block: var(--sw-s-1);
    }
    .r small {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .nm {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .more {
      margin-block-start: var(--sw-s-2);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-3) var(--sw-s-3h);
      margin-block-start: var(--sw-s-3);
    }
    .note,
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: var(--sw-s-2);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    .lab {
      display: none;
    }
    /* the phone: two lines per camera - the name and the state, then recorded / gaps / days kept in three small columns */
    @media (max-width: 47.9375em) {
      /* five counts (cameras still filling, or partly checked): the last one takes the whole row instead of leaving half of it empty */
      .kpi:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
      .r.h {
        display: none;
      }
      .r {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        row-gap: var(--sw-s-1h);
      }
      .r > .nm {
        grid-column: 1 / 3;
      }
      .r > .st {
        justify-self: end;
      }
      .r .cell {
        display: flex;
        flex-direction: column;
        align-self: start; /* a value of two lines keeps the three captions in one line */
      }
      .lab {
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
      }
    }
    ${G}
  `;_([c()],y.prototype,"data",2);_([c()],y.prototype,"error",2);_([c()],y.prototype,"busy",2);_([c()],y.prototype,"msg",2);_([c()],y.prototype,"all",2);y=_([M("recording-proof-card")],y);const cs=()=>V("storage/database"),ps=()=>F("storage/database/recompute"),ms=(s=!1)=>V(`storage/recordings-by-camera${s?"?fresh=true":""}`);function b(s){return s==null||!Number.isFinite(s)||s<0?"—":os(s,{gb:!0})}function j(s,t){return!s||s<=0||!(t>0)?0:Math.min(100,Math.max(2,Math.round(s/t*1e3)/10))}function gs(s){const t=s.method==="dbstat"?"bytes":"rows",r=n=>t==="bytes"?n.bytes:n.rows,e=Math.max(0,...s.tables.map(n=>r(n)??0));return s.tables.map(n=>({name:n.table,value:r(n),unit:t,pct:j(r(n),e)}))}function C(s){return s==null?"—":s>=1e6?`${(s/1e6).toFixed(1)}M`:s>=1e4?`${(s/1e3).toFixed(1)}K`:String(s)}const vs=s=>(Math.round(s/3600*10)/10).toFixed(1),z=s=>s.name||g("ערוץ {n}",{n:s.channel}),hs={no_recorder:()=>g("מצלמה ללא מקליט"),not_supported:()=>g("המקליט אינו מדווח גודל קבצים"),no_track:()=>g("אין track הקלטה ידוע"),recorder_not_ready:()=>g("המקליט אינו מחובר"),missing_size:()=>g("לחלק מהקבצים אין גודל"),page_cap:()=>g("יותר קבצים ממה שנקרא"),repeated_page:()=>g("המקליט החזיר עמוד חוזר"),repeated_window:()=>g("יום של מעבר שעון")},L=s=>s?hs[s]?.()??g("סיבה לא ידועה"):"",$s={source_unavailable:()=>g("המקליט לא ענה"),source_forbidden:()=>g("המקליט סירב לגישה"),source_error:()=>g("המקליט החזיר שגיאה"),source_invalid:()=>g("המקליט החזיר תשובה לא תקינה"),source_too_large:()=>g("תשובת המקליט גדולה מדי"),source_not_configured:()=>g("המקליט אינו מוגדר"),nvr_not_supported:()=>g("המקליט אינו תומך בחיפוש הזה"),rate_limited:()=>g("המקליט עמוס; נסו שוב בעוד כמה דקות")},us=s=>$s[(s??"").split(" · ")[0].trim()]?.()??g("הקריאה מהמקליט נכשלה");function ws(s){const t=s.cameras.filter(e=>e.status==="measured"&&e.bytes!==null),r=Math.max(0,...t.map(e=>e.bytes??0));return{measured:[...t].sort((e,n)=>(n.bytes??0)-(e.bytes??0)||z(e).localeCompare(z(n))).map(e=>({...e,pct:j(e.bytes,r)})),other:s.cameras.filter(e=>!(e.status==="measured"&&e.bytes!==null))}}var bs=Object.defineProperty,fs=Object.getOwnPropertyDescriptor,v=(s,t,r,e)=>{for(var n=e>1?void 0:e?fs(t,r):t,h=s.length-1,$;h>=0;h--)($=s[h])&&(n=(e?$(t,r,n):$(n))||n);return e&&n&&bs(t,r,n),n};const ys={plans:()=>a("תוכניות קומה"),thumbs:()=>a("תמונות אירועים"),backups:()=>a("גיבויים"),exports:()=>a("ייצוא קטעים"),imported:()=>a("ראיות מיובאות")},ks=[{name:a("כניסה ראשית"),gb:320},{name:a("אולם"),gb:410},{name:a("חצר אחורית"),gb:380},{name:a("לובי"),gb:180},{name:a("מחסן"),gb:96}];let p=class extends T{constructor(){super(...arguments),this.bubbleSkin=new A(this),this.range="30D",this.data=null,this.error="",this.loading=!1,this.tz="Asia/Jerusalem",this.db=null,this.dbError="",this.dbBusy=!1,this.rec=null,this.recError="",this.recBusy=!1,this.local=null,this.localError="",this.resuming=!1,this.signing=null,this.signingError="",this.signingBusy=!1,this.rotateConfirm=!1}connectedCallback(){super.connectedCallback(),B()&&(this.load(),this.loadSigning(),this.loadLocal(),this.loadDb(),S()||this.loadRec())}async loadDb(s=!1){this.dbBusy=!0;try{this.db=s?await ps():await cs(),this.dbError=""}catch(t){this.dbError=f(t)}finally{this.dbBusy=!1}}async loadRec(s=!1){this.recBusy=!0;try{this.rec=await ms(s),this.recError=""}catch(t){this.recError=f(t)}finally{this.recBusy=!1}}renderDatabase(){const s=this.db;if(!s)return i`<sw-card heading=${a("מסד הנתונים")} data-storage-db>${this.dbError?i`<div class="err">${this.dbError}</div>`:i`<div class="note">${a("טוען…")}</div>`}</sw-card>`;const t=gs(s),r=(n,h)=>h==="bytes"?b(n):a("{n} שורות",{n:C(n)}),e=n=>n.kind==="folder"?ys[n.name]?.()??n.name:n.kind==="database"?a("מסד הנתונים כולו"):n.name;return i`<sw-card heading=${a("מסד הנתונים")} subheading=${a("קובץ המסד של המערכת בדיסק של התוסף · שטח שלא בשימוש נמדד בכל טעינה")} data-storage-db>
      ${this.dbError?i`<div class="err">${this.dbError}</div>`:l}
      <div class="ret">
        <div><div class="v" data-db-size>${u(b(s.db_bytes+s.wal_bytes))}</div><div class="l">${a("גודל המסד")}${s.wal_bytes?` · ${u(a("יומן כתיבה {n}",{n:b(s.wal_bytes)}))}`:""}</div></div>
        <div><div class="v" data-db-unused>${u(b(s.unused_bytes))}</div><div class="l">${a("שטח שלא בשימוש · {pct}% מהמסד",{pct:s.unused_pct})}</div></div>
      </div>
      <div class="hint gap-l">${s.method==="dbstat"?a("פירוק לפי טבלה (כולל האינדקסים שלה)"):a("פירוק לפי מספר שורות: גרסת מסד הנתונים כאן אינה מודדת גודל לכל טבלה")}</div>
      <div data-db-tables>
        ${t.map(n=>i`<div class="cam usage" data-db-table><span class="nm ltr">${n.name}</span><span class="bar"><i style="--p:${n.pct}%"></i></span><span class="gb">${u(r(n.value,n.unit))}</span></div>`)}
      </div>
      ${s.other.tables?i`<div class="hint">${a("ועוד {n} טבלאות",{n:s.other.tables})} · ${u(s.method==="dbstat"?b(s.other.bytes):a("{n} שורות",{n:C(s.other.rows)}))}</div>`:l}
      <div class="hint gap-l"><strong>${a("מה תופס הכי הרבה")}</strong></div>
      <div class="top" data-db-top>${s.top.map(n=>i`<span>${e(n)} <b>${u(b(n.bytes))}</b></span>`)}</div>
      <div class="gap-l acts">
        <sw-button size="sm" icon="refresh" data-db-recompute ?disabled=${this.dbBusy} @click=${()=>void this.loadDb(!0)}>${this.dbBusy?a("מחשב…"):a("חשב מחדש")}</sw-button>
        <span class="hint">${a("הפירוק חושב {time}",{time:this.fmt(s.computed_at)})}</span>
      </div>
    </sw-card>`}renderRecordings(){const s=this.rec,t=a("שימוש באחסון לפי מצלמה");if(!s)return i`<sw-card heading=${t} data-storage-rec>${this.recError?i`<div class="err">${this.recError}</div>`:i`<div class="note">${a("טוען…")}</div>`}</sw-card>`;const r=ws(s);return i`<sw-card heading=${t} subheading=${a("נמדד מרשימת הקבצים של המקליט · אתמול, {day}",{day:this.fmtDay(s.window.from)})} data-storage-rec>
      ${this.recError?i`<div class="err">${this.recError}</div>`:l}
      ${r.measured.length?i`${r.measured.map(e=>i`<div class="cam usage" data-rec-camera data-coverage=${e.coverage}>
              <span class="nm">${z(e)}<small>${a("{h} שעות הוקלטו · {n} קבצים",{h:vs(e.recorded_s),n:e.files})}${e.coverage==="partial"?` · ${a("חלקי")}${e.reason?`: ${L(e.reason)}`:""}`:""}</small>${e.held_estimate_bytes!==null?i`<small data-rec-estimate>${u(a("≈ {n} מוחזק (אומדן)",{n:b(e.held_estimate_bytes)}))}</small>`:l}</span>
              <span class="bar"><i style="--p:${e.pct}%"></i></span>
              <span class="gb">${u(b(e.bytes))}<small>${a("ליום")}</small></span>
            </div>`)}
            <div class="hint gap-s" data-rec-total>${u(a("סה״כ אתמול {n} ב־{c} מצלמות",{n:b(s.total_bytes),c:s.measured_cameras}))}${s.partial?` · ${a("חלק מהימים חלקיים")}`:""}</div>`:i`<div class="note" data-rec-empty>${a("אין מצלמה שהמקליט שלה מדווח גודל קבצים.")}</div>`}
      ${r.other.length?i`<div class="hint gap-s" data-rec-other>${a("לא נמדדו:")} ${r.other.map(e=>`${z(e)} (${e.status==="error"?a("שגיאה: {e}",{e:us(e.reason)}):L(e.reason)})`).join(" · ")}</div>`:l}
      <div class="hint gap-s">${a('גודל הקבצים כפי שהמקליט מדווח אותם. "מוחזק" הוא אומדן: הגודל של אתמול כפול ימי השמירה שנמדדו.')}</div>
      <div class="gap-m"><sw-button size="sm" icon="refresh" data-rec-refresh ?disabled=${this.recBusy} @click=${()=>void this.loadRec(!0)}>${this.recBusy?a("שואל את המקליט…"):a("קרא שוב מהמקליט")}</sw-button></div>
    </sw-card>`}fmtDay(s){return P(new Date(s),{timeZone:this.tz})}async loadLocal(){try{this.local=await X(),this.localError=""}catch(s){this.localError=f(s)}}async resume(){this.resuming=!0;try{this.local=await ss(),this.localError=""}catch(s){this.localError=f(s),this.loadLocal()}finally{this.resuming=!1}}renderDiskGuard(){const s=this.local;if(!s)return this.localError?i`<div class="err">${this.localError}</div>`:l;const t=s.data_disk,r=s.exports.paused_disk_full,e=s.exports.counters;return i`<sw-card heading=${a("הדיסק של התוסף")} subheading=${a("ייצואים, תמונות אירועים וגיבויים נשמרים כאן · ייצוא חדש נדחה מתחת ל־{min} פנויים, וייצוא שרץ מושהה עד שיתפנה מקום",{min:w(t.min_free_mb)})} data-storage-disk-guard>
      ${this.localError?i`<div class="err">${this.localError}</div>`:l}
      <div class="ret">
        <div><div class="v" data-local-free>${u(w(t.free_mb))}</div><div class="l">${u(a("פנויים מתוך {total} · מינימום {min}",{total:w(t.total_mb),min:w(t.min_free_mb)}))}</div></div>
        <div>
          <div><sw-badge kind=${t.low?"error":r?"stale":"recorded"} label=${t.low?a("מתחת למינימום · ייצוא חדש נדחה"):r?a("{n} ייצואים מושהים",{n:r}):a("תקין")} data-local-state></sw-badge></div>
          <div class="l">${a("בתור {n} מתוך {max}",{n:s.exports.waiting,max:s.exports.max_waiting})} · ${a("נדחו בגלל מקום {n}",{n:e.refused_disk})} · ${a("הושהו {n}",{n:e.paused_disk_full})} · ${a("חודשו {n}",{n:e.resumed})}${e.refused_queue_full?` · ${a("נדחו בתור מלא {n}",{n:e.refused_queue_full})}`:""}</div>
          ${r?i`<div style="margin-block-start:6px"><sw-button size="sm" icon="refresh" data-local-resume ?disabled=${this.resuming||t.low} @click=${()=>this.resume()}>${this.resuming?a("ממשיך…"):a("המשך ייצואים מושהים")}</sw-button></div>`:l}
        </div>
      </div>
      ${s.ingest_queue.dropped||s.ingest_queue.coalesced?i`<div class="hint" style="margin-block-start:6px">${a("תור קליטת ההתראות מה־NVR: {merged} התראות אוחדו לרצף אחד · {dropped} התראות נזרקו כשהמסד היה איטי (שיא {peak} מתוך {max})",{merged:s.ingest_queue.coalesced,dropped:s.ingest_queue.dropped,peak:s.ingest_queue.high_water,max:s.ingest_queue.max})}</div>`:l}
      ${s.portal_start?.dropped?i`<div class="hint" style="margin-block-start:6px" data-local-portal-dropped>${a("בקשות קוד בפורטל הספקים: {dropped} בקשות נזרקו כשהתור היה מלא (מתוך {total})",{dropped:s.portal_start.dropped,total:s.portal_start.accepted+s.portal_start.dropped})}</div>`:l}
    </sw-card>`}async load(s=!1){this.loading=!0,this.error="";try{const[t,r]=await Promise.all([W(),as(s)]);this.tz=t["time.zone"]??this.tz,this.data=r}catch(t){this.error=f(t)}finally{this.loading=!1}}fmt(s){return s?O(new Date(s),{timeZone:this.tz}):"—"}async loadSigning(){try{this.signing=await ts(),this.signingError=""}catch(s){this.signingError=f(s)}}async rotateKey(){this.signingBusy=!0;try{this.signing=await es(),this.rotateConfirm=!1}catch(s){this.signingError=f(s)}finally{this.signingBusy=!1}}renderLocal(s){const t=s.local;if(!t)return l;const r=rs;return i`<sw-card heading=${a("אחסון התוסף (/data)")} subheading=${a("נמדד בכל טעינה · הקבצים שהמערכת שומרת אצלה, לא ב־NVR")} data-storage-local>
      <div class="kv">
        <div><span>${a("פנוי")}</span><strong>${u(a("{free} מתוך {total}",{free:r(t.free_bytes),total:r(t.total_bytes)}))}</strong></div>
        <div><span>${a("ייצוא קטעים")}</span><strong>${r(t.exports_bytes)}</strong></div>
        <div><span>${a("תיקים (תמונות וחבילות)")}</span><strong>${r(t.cases_bytes)}</strong></div>
        <div><span>${a("ראיות מיובאות")}</span><strong data-storage-imported data-bytes=${String(t.imported.bytes)}>${r(t.imported.bytes)} · ${a("{n} תיקים מיובאים",{n:t.imported.cases})}</strong></div>
      </div>
      <div class="note" style="margin-block-start:6px">${a("קבצי ראיות מיובאות נשמרים לכל תיק מיובא בנפרד ונמחקים יחד עם התיק.")}</div>
    </sw-card>`}renderSigning(){const s=this.signing,t=r=>r?r.replace("T"," ").replace("Z"," UTC"):"—";return i`<sw-card heading=${a("חתימת ראיות")} subheading=${a("כל חבילת ראיות חתומה ב־Ed25519 במפתח הפעיל של המתקן; החלק הפרטי נשאר ב־/data/keys ואינו נכלל בגיבוי")} data-signing>
      ${this.signingError?i`<div class="note">${this.signingError}</div>`:l}
      ${s?i`<div class="kv">
              <div><span>${a("מפתח פעיל")}</span><strong class="ltr" data-signing-active>${s.active??"—"}</strong></div>
              <div><span>${a("נוצר")}</span><strong>${t(s.keys.find(r=>r.kid===s.active)?.created_at??null)}</strong></div>
              <div><span>${a("מפתחות שהוחלפו")}</span><strong>${s.keys.filter(r=>r.retired_at).length}</strong></div>
              <div><span>${a("מפתח ציבורי (base64)")}</span><strong class="ltr" style="word-break:break-all;font-size:var(--sw-fs-xs)">${s.keys.find(r=>r.kid===s.active)?.public_key??"—"}</strong></div>
            </div>
            ${s.keys.filter(r=>r.retired_at).length?i`<div class="note">${a("מפתחות שהוחלפו נשמרים לאימות חבילות ישנות:")} ${s.keys.filter(r=>r.retired_at).map(r=>`${r.kid} (${a("עד {time}",{time:t(r.retired_at)})})`).join(", ")}</div>`:l}
            <div class="note" style="margin-block-start:6px">${s.trust} ${a("אימות מחוץ למערכת:")} <span class="ltr">scripts/verify_bundle.py bundle.zip --keyring keyring.json</span></div>
            ${s.can_rotate?this.rotateConfirm?i`<div class="note" style="margin-block-start:6px">${a("החלפת מפתח: חבילות חדשות ייחתמו במפתח חדש; הישן נשאר בטבעת לאימות. הפעולה נרשמת באודיט.")} <sw-button size="sm" variant="danger" data-signing-rotate-confirm ?disabled=${this.signingBusy} @click=${()=>this.rotateKey()}>${a("החלף עכשיו")}</sw-button> <sw-button size="sm" variant="ghost" @click=${()=>this.rotateConfirm=!1}>${a("ביטול")}</sw-button></div>`:i`<div style="margin-block-start:8px"><sw-button size="sm" icon="refresh" data-signing-rotate @click=${()=>this.rotateConfirm=!0}>${a("החלפת מפתח חתימה")}</sw-button></div>`:l}`:i`<div class="note">${a("טוען…")}</div>`}
    </sw-card>`}renderNvrLess(){const s=this.data;return i`<sw-page crumbs=${a("הגדרות")} heading=${a("אחסון")} subheading=${a("האחסון המקומי של ה־Add-on (/data) · מצב ללא NVR")}>
      <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?a("בודק…"):a("רענון")}</sw-button>
      ${this.error?i`<div class="err">${this.error}</div>`:l}
      ${this.renderDiskGuard()}
      ${s?this.renderLocal(s):l}
      ${this.renderDatabase()}
      <sw-state-panel icon="storage" data-storage-nvr-less state="empty" heading=${a("מצב ללא NVR")} hint=${a("ההתקנה פועלת ללא NVR: אין הקלטות, דיסקים או תוכנית הקלטה לקרוא.")}></sw-state-panel>
    </sw-page>`}renderApi(){if(S())return this.renderNvrLess();if(this.error&&!this.data)return i`<sw-page crumbs=${a("הגדרות")} heading=${a("אחסון ותוכנית הקלטה")}><sw-state-panel state="error" hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>${this.renderDiskGuard()}</sw-page>`;const s=this.data;if(!s)return i`<sw-page crumbs=${a("הגדרות")} heading=${a("אחסון ותוכנית הקלטה")}>${this.renderDiskGuard()}<sw-state-panel state="loading"></sw-state-panel></sw-page>`;const t=s.totals,r=s.retention,e=16,n=2*Math.PI*e,h=t?.used_pct??0,$=r.measured_days_min==null?"—":r.measured_days_min===r.measured_days_max?`${r.measured_days_min}`:`${r.measured_days_min}–${r.measured_days_max}`;return i`
      <sw-page crumbs=${a("הגדרות")} heading=${a("אחסון ותוכנית הקלטה")} subheading=${a("קריאה בלבד מה־NVR · נמדד לעומת אומדן, עם הסיבה לכל מספר · אין format, RAID או מחיקה מכאן")}>
        <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?a("שואל את ה־NVR…"):a("רענון מול ה־NVR")}</sw-button>
        ${this.error?i`<div class="err">${this.error}</div>`:l}
        ${this.renderDiskGuard()}
        ${this.renderLocal(s)}
        ${s.nvr.configured?s.nvr.reachable?i`
                <div class="kpis" data-storage-kpis>
                  <sw-card flush class="kpi"><div><div class="v">${w(t?.used_mb)}</div><div class="l">${a("בשימוש (נמדד מה־NVR)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${w(t?.capacity_mb)}</div><div class="l">${a("קיבולת")} · ${a("{n} דיסקים",{n:t?.disks??0})}${t?.nas?` · ${t.nas} NAS`:""} · ${a("מצב {mode}",{mode:s.work_mode??"?"})}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${t?.used_pct==null?"—":`${t.used_pct}%`}</div><div class="l">${a("ניצולת")} · ${a("פנוי {n}",{n:w(t?.free_mb)})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${x`<circle cx="20" cy="20" r=${e} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${e} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${n*h/100} ${n}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
                </div>
                <sw-card heading=${a("שמירת הקלטות (retention)")} subheading=${a("שני מספרים שונים בכוונה: מה שנמדד מול מה שמוערך")} data-storage-retention>
                  <div class="ret">
                    <div><div class="v">${$}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${a("ימים")}</span></div><div class="l"><strong>${a("נמדד")}</strong> · ${r.measured_reason}</div></div>
                    <div><div class="v">${r.estimated_days==null?"—":`≈ ${r.estimated_days}`}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${a("ימים")}</span></div><div class="l"><strong>${a("אומדן")}</strong> · ${r.estimated_reason}</div></div>
                  </div>
                </sw-card>
                ${this.renderRecordings()}
                <div class="grid">
                  <sw-card heading=${a("תוכנית הקלטה לפי מצלמה")} subheading=${s.schedule_error??a("נקרא מ־ISAPI record/tracks · pre/post בשניות · ההקלטה המוקדמת ביותר שנמצאה")}>
                    <div class="tbl cams" data-storage-cameras>
                      <div class="r h"><span>${a("מצלמה")}</span><span>${a("מצב הקלטה")}</span><span>pre / post</span><span>${a("זרם")}</span><span>${a("הקלטה מוקדמת ביותר")}</span><span class="num">${a("ימים")}</span></div>
                      ${s.cameras.map(d=>i`<div class="r" data-storage-camera><span>${d.name}<small>${a("ערוץ")} ${d.channel}${d.track_id?` · track ${d.track_id}`:""}</small></span><span>${d.summary}${d.expiry&&d.expiry!=="P0DT0H"?i`<small>${a("תפוגה {value}",{value:d.expiry})}</small>`:l}</span><span class="num">${d.pre_s??"—"} / ${d.post_s??"—"}</span><span class="num">${d.bitrate_kbps?`${d.bitrate_kbps} kbps`:"—"}${d.resolution?i`<small class="num">${d.resolution}${d.fps?` · ${d.fps} fps`:""}</small>`:l}</span><span>${this.fmt(d.oldest_recording_at)}<small>${d.retention_reason}</small></span><span class="num">${d.retention_days??"—"}</span></div>`)}
                    </div>
                  </sw-card>
                  <div>
                    <sw-card heading=${a("דיסקים")} subheading=${a("{ok} מתוך {total} תקינים",{ok:t?.disks_ok??0,total:(t?.disks??0)+(t?.nas??0)})}>
                      <div class="tbl disks" data-storage-disks>
                        <div class="r h"><span>${a("שם")}</span><span>${a("סוג")}</span><span>${a("מצב")}</span><span class="num">${a("קיבולת")}</span><span class="num">${a("פנוי")}</span><span>${a("גישה")}</span></div>
                        ${[...s.disks,...s.nas].map(d=>i`<div class="r" data-storage-disk><span>${d.name}${d.path?i`<small>${d.path}</small>`:l}</span><span>${d.kind}</span><span><sw-badge kind=${d.status==="ok"?"recorded":"error"} label=${d.status}></sw-badge></span><span class="num">${w(d.capacity_mb)}</span><span class="num">${w(d.free_mb)}</span><span>${d.property}</span></div>`)}
                      </div>
                    </sw-card>
                    ${this.renderSigning()}
                    <sw-card heading=${a("מה המערכת לא עושה ב־NVR")} subheading=${a("גבולות הפיילוט")} data-storage-limits>
                      <ul class="limits">${s.limits.notes.map(d=>i`<li>${d}</li>`)}</ul>
                      <div style="margin-block-start:6px"><sw-button size="sm" disabled icon="edit">${a("עריכת מדיניות הקלטה (לא בפיילוט)")}</sw-button></div>
                    </sw-card>
                  </div>
                </div>
                <div class="hint">${a("נקרא {time}",{time:this.fmt(s.generated_at)})}${s.cached?` · ${a("מהמטמון (עד 10 דקות)")}`:` · ${a("עכשיו")}`} · ${a("חיפוש ההקלטה המוקדמת: {n} ימים אחורה, שאילתה אחת לכל מצלמה.",{n:r.lookback_days})}</div>
              `:i`<sw-state-panel state="error" heading=${a("אין תשובה מה־NVR")} hint=${s.nvr.error??""} actionLabel=${a("נסה שוב")} @action=${()=>this.load(!0)}></sw-state-panel>
                ${this.renderSigning()}`:i`<sw-state-panel icon="storage" state="empty" heading=${a("ה־NVR לא מוגדר")} hint=${a("הגדר את פרטי ה־NVR בהגדרות התוסף; המסך קורא ממנו בלבד.")}></sw-state-panel>`}
        ${s.nvr.configured?i`<recording-proof-card></recording-proof-card><recording-certificates-card></recording-certificates-card>`:l}
        ${this.renderDatabase()}
      </sw-page>
    `}render(){if(B())return this.renderApi();const s=[.3,.36,.45,.5,.58,.63,.7],t=600,r=200,e=m=>m/(s.length-1)*420,n=m=>170-m*150,h=s.map((m,k)=>`${k===0?"M":"L"}${e(k)} ${n(m)}`).join(" "),$=`M${e(s.length-1)} ${n(.7)} L520 ${n(.86)} L${t} ${n(1)}`,d=16,R=2*Math.PI*d,q=410;return i`
      <sw-page crumbs=${a("הגדרות")} heading=${a("אנליטיקת אחסון")} subheading=${a("Beta · ניטור שימוש, תכנון קדימה ושליטה · נתון נמדד לעומת אומדן מסומן · אין format או RAID · נתוני הדגמה")}>
        <div slot="actions" style="display:flex;gap:4px">${["7D","30D","90D","1Y"].map(m=>i`<sw-chip ?selected=${this.range===m} @click=${()=>this.range=m}>${m}</sw-chip>`)}</div>
        <div class="kpis">
          <sw-card flush class="kpi"><div><div class="v">1.3 TB</div><div class="l">${a("אחסון בשימוש (נמדד)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">1.9 TB</div><div class="l">${a("קיבולת כוללת")}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">68%</div><div class="l">${a("ניצולת")} · ${a("≈ {n} ימים נשמרים",{n:11})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${x`<circle cx="20" cy="20" r=${d} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${d} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${R*.68} ${R}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
        </div>
        <sw-card heading=${a("תחזית שימוש באחסון")} subheading=${a("עד הקו: נתון נמדד · אחרי הקו: אומדן (אינו תחזית פשוטה של דיסק מתמלא)")}>
          <svg class="trend" viewBox="0 0 ${t} ${r}" preserveAspectRatio="none" role="img" aria-label=${a("תחזית אחסון")}>
            ${x`
              ${[.25,.5,.75,1].map(m=>x`<line x1="0" x2=${t} y1=${n(m)} y2=${n(m)} stroke="var(--sw-border)" />`)}
              <path d="${h} L${e(s.length-1)} 170 L0 170 Z" fill="var(--sw-accent-soft)" />
              <path d="${h}" fill="none" stroke="var(--sw-accent)" stroke-width="2.5" />
              <path d="${$}" fill="none" stroke="var(--sw-accent)" stroke-width="2" stroke-dasharray="5 5" opacity="0.7" />
              <line x1=${e(s.length-1)} x2=${e(s.length-1)} y1="10" y2="170" stroke="var(--sw-stale)" stroke-dasharray="4 4" />
              <rect x="470" y="18" width="110" height="34" rx="6" fill="var(--sw-surface)" stroke="var(--sw-border)" />
              <text x="525" y="32" font-size="10.5" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${a("אומדן מילוי")}</text>
              <text x="525" y="46" font-size="11" font-weight="600" text-anchor="middle" fill="var(--sw-text)" font-family="var(--sw-font)">≈ 25.09.2026</text>
              ${[a("ינו"),a("פבר"),a("מרץ"),a("אפר"),a("מאי"),a("יונ"),a("יול")].map((m,k)=>x`<text x=${e(k)} y="190" font-size="10" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${m}</text>`)}
              ${["0.5 TB","1 TB","1.5 TB","1.9 TB"].map((m,k)=>x`<text x="4" y=${n(.25*(k+1))-3} font-size="9.5" fill="var(--sw-text-3)" font-family="var(--sw-font)">${m}</text>`)}
            `}
          </svg>
        </sw-card>
        <div class="grid">
          <sw-card heading=${a("שימוש באחסון לפי מצלמה")} subheading=${a("נמדד · לפני retention")}>
            ${ks.map(m=>i`<div class="cam"><span>${m.name}</span><span class="bar"><i style="--p:${m.gb/q*100}%"></i></span><span class="gb ltr">${m.gb} GB</span></div>`)}
            <div class="hint" style="margin-block-start:6px">${a("מחיקת הקלטות לפי retention מבטלת cache בהתאם.")}</div>
          </sw-card>
          <sw-card heading=${a("מדיניות הקלטה")} subheading=${a("קריאה מה־NVR")}>
            <div class="policy"><span class="ic"><sw-icon name="history" size=${14}></sw-icon></span><span>${a("רציפה")}<small>${a("{n} מצלמות",{n:5})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="activity" size=${14}></sw-icon></span><span>${a("לפי תנועה")}<small>${a("{n} מצלמות",{n:4})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="calendar" size=${14}></sw-icon></span><span>${a("מתוזמנת")}<small>${a("{n} מצלמות",{n:0})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="bell" size=${14}></sw-icon></span><span>${a("לפי אירוע")}<small>${a("{n} מצלמה",{n:1})} · pre/post 5s / 10s</small></span></div>
            <div style="margin-block-start:10px"><sw-button size="sm" disabled icon="edit">${a("עריכת מדיניות (לא בפיילוט)")}</sw-button></div>
          </sw-card>
        </div>
      </sw-page>
    `}};p.styles=[ns,N`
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
  `,is];v([c()],p.prototype,"range",2);v([c()],p.prototype,"data",2);v([c()],p.prototype,"error",2);v([c()],p.prototype,"loading",2);v([c()],p.prototype,"tz",2);v([c()],p.prototype,"db",2);v([c()],p.prototype,"dbError",2);v([c()],p.prototype,"dbBusy",2);v([c()],p.prototype,"rec",2);v([c()],p.prototype,"recError",2);v([c()],p.prototype,"recBusy",2);v([c()],p.prototype,"local",2);v([c()],p.prototype,"localError",2);v([c()],p.prototype,"resuming",2);v([c()],p.prototype,"signing",2);v([c()],p.prototype,"signingError",2);v([c()],p.prototype,"signingBusy",2);v([c()],p.prototype,"rotateConfirm",2);p=v([M("system-storage")],p);export{p as SystemStorage};
