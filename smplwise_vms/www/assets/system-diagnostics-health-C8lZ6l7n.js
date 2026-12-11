const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{bl as N,F as X,bn as K,cz as o,b5 as V,j as R,z as Q,k as p,a as I,aY as F,q as H,rf as Z,A as d,b as i,eJ as A,rg as B,rh as ss,ri as es,rj as as,m as L,rk as ts,G as rs,bi as is,bk as ns,bh as os,bj as ls,c as ds,eY as C,rl as D,aU as cs}from"./index-CSdXvlLn.js";import{e as ps}from"./nvr-push-setup-logic-ZPvyTFUu.js";import{p as hs,l as us}from"./recorder-push-help-lazy-Im0b7euY.js";import{_ as q}from"./sw-logo-art-PLtEZJxU.js";import{d as ws,e as fs,a as h}from"./camera-image-health-JJmP-TS2.js";import"./system-diagnostics-support-BTjt9spV.js";import"./sw-pager-L7RCrTNn.js";import"./confirm-dialog-CKbX-awZ.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-Ci3ec6_j.js";const ms=()=>N("recorder-health"),gs=()=>X("recorder-health/check"),vs=()=>N("recorder-health/settings"),bs=s=>K("recorder-health/settings",s);var $s=Object.defineProperty,ks=Object.getOwnPropertyDescriptor,b=(s,e,r,a)=>{for(var t=a>1?void 0:a?ks(e,r):e,n=s.length-1,c;n>=0;n--)(c=s[n])&&(t=(a?c(e,r,t):c(t))||t);return a&&t&&$s(e,r,t),t};const xs={ok:"live",warn:"stale",error:"offline",unknown:"unknown",off:"neutral"},ys={ok:o("תקין"),warn:o("אזהרה"),error:o("תקלה"),unknown:o("לא ידוע"),off:""},_s=[{key:"recording_gap_min",label:o("מצלמה לא מקליטה"),unit:o("דקות")},{key:"clock_drift_s",label:o("סטיית שעון"),unit:o("שניות")},{key:"latency_ms",label:o("תגובה איטית"),unit:o("מ״ש")},{key:"disk_fill_days",label:o("דיסק יתמלא בתוך"),unit:o("ימים")},{key:"cert_days",label:o("תעודה פגה בתוך"),unit:o("ימים")},{key:"recover_s",label:o("זמן עד סגירת התראה"),unit:o("שניות")},{key:"interval_s",label:o("בדיקה כל"),unit:o("שניות")}],E=s=>(s??[]).slice(0,2).map(e=>e.name).join(", ")+((s?.length??0)>2?` +${(s?.length??0)-2}`:"");let w=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.manage=!1,this.cards=null,this.frigate={},this.error="",this.busy=!1,this.th=null,this.draft={},this.saveMsg=null,this.pushHelp=null,this.pushHelpFailed=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const s=await ms();this.cards=s.recorders,this.loadFrigate(s.recorders),this.error="",this.manage&&s.can_manage&&!this.th&&(this.th=await vs())}catch(s){this.error=H(s)}}async loadFrigate(s){const e={};await Promise.all(s.filter(r=>r.vendor==="frigate"&&r.vendor_details).map(async r=>{const a=r.disks?.free_pct??null;e[r.id]=await Z(r.id,r.vendor_details,a).catch(()=>null)})),this.frigate=e}async check(){this.busy=!0;try{this.cards=(await gs()).recorders,this.loadFrigate(this.cards)}catch(s){this.error=H(s)}finally{this.busy=!1}}async save(){if(Object.keys(this.draft).length){this.busy=!0,this.saveMsg=null;try{this.th=await bs(this.draft),this.draft={},this.saveMsg={tone:"ok",text:o("נשמר")}}catch(s){this.saveMsg={tone:"err",text:H(s)}}finally{this.busy=!1}}}row(s,e,r,a){return!r||r.state==="off"?d:i`<div class="r" data-rh-row=${s}><span class="k">${e}</span><span class="v"><span>${a}</span><i class="dot" data-s=${r.state}></i></span></div>`}card(s){const e=s.api,r=e.state==="unknown"?o("טרם נבדק"):e.state==="error"?String(e.text??o("אין תשובה")):o("{n} מ״ש",{n:e.latency_ms??"—"}),a=s.disks,t=a?.items?.find(J=>!["ok","formatting","unknown"].includes(J.state)),n=!a||a.state==="unknown"?o("לא ידוע"):t?t.state==="missing"?o("אין דיסק"):o("דיסק {ref}: {text}",{ref:t.ref,text:t.text}):a.alarms?.length?o("תקלת דיסק"):a.fill_days!=null&&a.state==="warn"?o("יתמלא בעוד {n} ימים",{n:a.fill_days}):a.full?o("מלא"):a.free_pct!=null?o("{n}% פנוי",{n:a.free_pct}):o("תקין"),c=s.recording,g=!c||c.state==="unknown"?o("לא ידוע"):c.exception?.length?o("תקלה: {names}",{names:E(c.exception)}):c.stopped?.length?o("לא מקליטות: {names}",{names:E(c.stopped)}):`${c.recording??0}/${c.watched??0}`,x=s.channels,u=!x||x.state==="unknown"?o("לא ידוע"):x.disconnected?.length?o("מנותקות: {names}",{names:E(x.disconnected)}):`${x.connected??0}/${x.total??0}`,$=s.clock,v=$?.drift_s==null?null:Math.round($.drift_s),f=v==null?o("לא ידוע"):v===0?o("מדויק"):v>0?o("מקדים {n} שנ׳",{n:Math.abs(v)}):o("מאחר {n} שנ׳",{n:Math.abs(v)}),z=s.certificate,Y=!z||z.days_left==null?"":z.days_left<=0?o("פגה"):o("עוד {n} ימים",{n:z.days_left}),P=ps(s);return i`<div class="card" data-rh-card=${s.id} data-status=${s.status}>
      <div class="hh"><span class="nm">${s.name}</span><sw-badge kind=${xs[s.status]} label=${ys[s.status]}></sw-badge></div>
      ${this.row("api",o("חיבור"),e,r)}
      ${e.state==="error"&&e.action?i`<div class="fix" data-rh-fix role="note">${e.action}</div>`:d}
      ${this.row("disks",o("דיסקים"),a,n)}
      ${this.row("recording",o("הקלטה"),c,g)}
      ${this.row("channels",o("מצלמות"),x,u)}
      ${this.row("clock",o("שעון"),$,f)}
      ${z?this.row("certificate",o("תעודה"),z,Y):d}
      ${this.frigate[s.id]?this.frigateRows(this.frigate[s.id]):d}
      ${P?i`${this.row("events",o("קבלת התראות"),{state:P.state},P.text??o("בדחיפה בלבד"))}
        ${P.pushOnly?i`<div class="fix" data-rh-push-only role="note">${o("ה־NVR הזה לא עונה לבקשות מצב התראות; ההתראות מגיעות רק כשהמכשיר דוחף אותן. הגדירו בו את יעד הדחיפה שמוצג במסך החיבור.")}</div>`:d}
        ${P.pushOnly||s.events?.error==="push_silent"?i`<button type="button" class="linkbtn" data-rh-push-help=${s.id} aria-haspopup="dialog" @click=${()=>this.openPushHelp(s)}>${o("איך מגדירים?")}</button>${this.pushHelpFailed===s.id?hs():d}`:d}`:d}
    </div>`}openPushHelp(s){us().then(e=>{this.pushHelpFailed=e?"":s.id,e&&(this.pushHelp=s)})}frigateRows(s){const e=A.frigate.health,r=s.detectors.length?s.detectors.map(n=>`${n.name}${n.inference_ms!=null?` · ${Math.round(n.inference_ms)} ${e.inference}`:""}${B(n)?` · ${e.overloaded}`:""}`).join(", "):A.frigate.summary.noDetectors,a=s.detectors.some(B)?"warn":s.detectors.length?"ok":"unknown",t=ss(s.storage);return i`${this.row("frigate-detectors",e.detectors,{state:a},r)}
      ${t?this.row("frigate-hours-left",e.storageLeft,{state:es(s.storage)},t):d}
      ${s.partial_coverage?i`<div class="r wrap" data-rh-row="frigate-partial"><span class="k">${e.partial}</span><span class="v"><i class="dot" data-s="warn"></i></span></div>`:d}
      ${s.cameras.length?i`<details class="fcams" data-rh-frigate-cameras open>
        <summary>${e.cameras} (${s.cameras.filter(n=>n.state==="ok").length}/${s.cameras.length})</summary>
        ${s.cameras.map(n=>i`<div class="r" data-rh-frigate-camera=${n.id} data-camera-state=${n.state}><span class="k nm2">${n.name}</span><span class="v"><span>${as(n)}${n.state==="ok"&&(n.reconnects_last_hour??0)>0?` · ${n.reconnects_last_hour} ${e.reconnects}`:""}</span><i class="dot" data-s=${n.state==="ok"?(n.stalls_last_hour??0)>0?"warn":"ok":n.state==="off"?"unknown":"error"}></i></span></div>`)}
      </details>`:d}`}thresholds(){if(!this.manage||!this.th)return d;const s={...this.th.values,...this.draft},e=s.continuous_recorders??[],r=(this.cards??[]).filter(t=>t.detail_supported),a=(t,n)=>{this.draft={...this.draft,[t]:n},this.saveMsg=null};return i`<sw-card heading=${o("ספי התראה למקליטים")} data-rh-settings>
      ${r.length?i`<div class="cont" data-rh-continuous>
        <span class="cont-h">${o("הקלטה רציפה")}</span>
        ${r.map(t=>{const n=e.includes(t.id);return i`<button type="button" class="chk" data-rh-continuous-id=${t.id} aria-pressed=${n?"true":"false"}
            @click=${()=>a("continuous_recorders",n?e.filter(c=>c!==t.id):[...e,t.id])}><i class="box" aria-hidden="true">${n?"✓":""}</i><span>${t.name}</span></button>`})}
      </div>`:d}
      ${this.perCamera(r,s,a)}
      <div class="ths">
        ${_s.map(t=>{const n=this.th.ranges[t.key];return i`<sw-field label=${`${t.label} (${t.unit})`}><input class="ltr" data-rh-field=${t.key} type="number" inputmode="numeric" min=${n?.min??0} max=${n?.max??99999} .value=${String(s[t.key])}
            @input=${c=>{const g=Number(c.target.value);Number.isInteger(g)&&a(t.key,g)}} /></sw-field>`})}
      </div>
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rh-save ?disabled=${this.busy||!Object.keys(this.draft).length} @click=${()=>this.save()}>${o("שמירה")}</sw-button>
        ${this.saveMsg?i`<span class=${this.saveMsg.tone} data-rh-save-msg role="status">${this.saveMsg.text}</span>`:d}
      </div>
    </sw-card>`}perCamera(s,e,r){const a=new Set(s.map(u=>u.id)),t=(this.th?.cameras??[]).filter(u=>a.has(u.recorder_id));if(!t.length)return d;const n=e.camera_recording??{},c=e.continuous_recorders??[],g=t.filter(u=>n[u.id]).length,x=(u,$)=>{const v={...n};$==="continuous"||$==="events"?v[u]=$:delete v[u],r("camera_recording",v)};return i`<details class="percam" data-rh-cameras>
      <summary>${o("לפי מצלמה")}${g?i` <span class="n" data-rh-cameras-changed>(${g})</span>`:d}</summary>
      ${s.map(u=>{const $=t.filter(f=>f.recorder_id===u.id);if(!$.length)return d;const v=c.includes(u.id)?o("כמו המקליט (רציפה)"):o("כמו המקליט (לא רציפה)");return i`<div class="pc-h">${u.name}</div>
          <div class="pc-list">${$.map(f=>i`<label class="pc-row"><span>${f.name}</span>
            <select data-rh-camera-id=${f.id} aria-label=${f.name} .value=${n[f.id]??""} @change=${z=>x(f.id,z.target.value)}>
              <option value="" ?selected=${!n[f.id]}>${v}</option>
              <option value="continuous" ?selected=${n[f.id]==="continuous"}>${o("רציפה")}</option>
              <option value="events" ?selected=${n[f.id]==="events"}>${o("לא רציפה")}</option>
            </select></label>`)}</div>`})}
    </details>`}render(){return this.error&&!this.cards?i`<sw-card heading=${o("מקליטים")}><sw-state-panel compact state="error" heading=${o("המקליטים לא נבדקו")} hint=${this.error} actionLabel=${o("נסה שוב")} data-rh-error @action=${()=>this.load()}></sw-state-panel></sw-card>`:this.cards?this.cards.length?i`<sw-card heading=${o("מקליטים")} data-rh-panel data-state="ready">
        ${this.manage?i`<div class="bar"><sw-button size="sm" icon="refresh" data-rh-check ?disabled=${this.busy} @click=${()=>this.check()}>${o("בדוק עכשיו")}</sw-button></div>`:d}
        <div class="grid">${this.cards.map(s=>this.card(s))}</div>
        ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}
      </sw-card>
      ${this.thresholds()}
      ${this.pushHelp?i`<recorder-push-help open recorder-id=${this.pushHelp.id} name=${this.pushHelp.name} @close=${()=>this.pushHelp=null}></recorder-push-help>`:d}`:d:i`<sw-card heading=${o("מקליטים")}><sw-state-panel compact state="loading" heading=${o("קורא…")} data-rh-loading></sw-state-panel></sw-card>`}};w.styles=R`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
      gap: 10px;
    }
    /* one recorder per card: the status badge in the head, a tone bar at the start edge and a faint wash when something needs attention */
    .card {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: 10px 12px;
      background: var(--sw-glass-sheen), var(--sw-surface);
      -webkit-backdrop-filter: var(--sw-glass-blur);
      backdrop-filter: var(--sw-glass-blur);
      box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
      position: relative;
      overflow: hidden;
      transition: border-color var(--sw-t-state) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .card::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: 4px;
      background: var(--sw-live);
    }
    .card[data-status='unknown']::before,
    .card[data-status='off']::before {
      background: var(--sw-unknown);
    }
    .card[data-status='error'] {
      border-color: color-mix(in srgb, var(--sw-danger) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface));
    }
    .card[data-status='error']::before {
      background: var(--sw-danger);
    }
    .card[data-status='warn'] {
      border-color: color-mix(in srgb, var(--sw-stale) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-stale) 5%, var(--sw-surface));
    }
    .card[data-status='warn']::before {
      background: var(--sw-stale);
    }
    .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .hh .nm {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .r {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border-block-start: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
      min-inline-size: 0;
    }
    .r .k {
      color: var(--sw-text-2);
      flex-shrink: 0;
    }
    .r .v span {
      font-variant-numeric: tabular-nums;
    }
    .r:has(.dot[data-s='error']) .v span {
      color: var(--sw-danger-text);
      font-weight: var(--sw-fw-medium);
    }
    .r:has(.dot[data-s='warn']) .v span {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-medium);
    }
    .r .k.nm2 {
      flex-shrink: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .r.wrap .k {
      flex-shrink: 1;
    }
    .fcams > summary {
      cursor: pointer;
      padding-block: 6px 2px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      min-block-size: 24px;
    }
    .r .v {
      display: flex;
      align-items: center;
      gap: 6px;
      min-inline-size: 0;
      text-align: end;
    }
    .r .v span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      flex-shrink: 0;
      background: var(--sw-text-3);
    }
    .dot[data-s='ok'] {
      background: var(--sw-live);
    }
    .dot[data-s='warn'] {
      background: var(--sw-stale);
    }
    .dot[data-s='error'] {
      background: var(--sw-danger);
    }
    .dot[data-s='unknown'] {
      background: transparent;
      border: 1px dashed var(--sw-unknown);
      box-sizing: border-box;
    }
    .chk:focus-visible,
    .fcams > summary:focus-visible,
    .percam summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .bar {
      display: flex;
      justify-content: flex-end;
      margin-block-end: 8px;
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    .linkbtn {
      align-self: flex-start;
      background: none;
      border: 0;
      padding: var(--sw-s-1) 0;
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    /* REVIEW-2600C L6: a 44 px target for a finger (the phone, a touch tablet); the mouse keeps the compact 32 px link */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .fix {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.45;
      margin: 2px 0 4px;
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .ths {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
      gap: 10px;
    }
    .ths input,
    .ths select {
      inline-size: 100%;
      box-sizing: border-box;
    }
    :host([data-skin='bubble']) .ths input,
    :host([data-skin='bubble']) .ths select,
    :host([data-skin='bubble']) .chk {
      min-block-size: 44px; /* the bubble skin's touch target */
    }
    .cont {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 16px;
      margin-block-end: 12px;
      font-size: var(--sw-fs-sm);
    }
    .cont-h {
      color: var(--sw-text-2);
      inline-size: 100%;
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 32px;
      max-inline-size: 100%;
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      cursor: pointer;
    }
    .chk[aria-pressed='true'] {
      border-color: var(--sw-accent);
    }
    .chk span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chk .box {
      inline-size: 16px;
      block-size: 16px;
      border-radius: var(--sw-r-2xs);
      border: 1px solid var(--sw-border-strong, var(--sw-border));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: var(--sw-fs-sm);
      font-style: normal;
      flex-shrink: 0;
    }
    .chk[aria-pressed='true'] .box {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    :host([data-skin='bubble']) .chk {
      min-inline-size: 44px;
    }
    :host([data-skin='bubble']) .card {
      border-color: transparent;
      background: var(--sw-surface-2, var(--sw-surface));
    }
    :host([data-skin='bubble']) .r {
      border-block-start-color: transparent;
    }
    .percam {
      margin-block-end: 12px;
      font-size: var(--sw-fs-sm);
    }
    .percam summary {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 32px;
      cursor: pointer;
      color: var(--sw-text-2);
    }
    .percam .n {
      color: var(--sw-accent);
    }
    .pc-h {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block: 8px 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pc-list {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
      gap: 6px 16px;
    }
    .pc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-inline-size: 0;
    }
    .pc-row span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-inline-size: 0;
    }
    .pc-row select {
      flex: 0 0 auto;
      inline-size: 190px;
      max-inline-size: 60%;
      min-block-size: 32px;
      padding: 0 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
    }
    :host([data-skin='bubble']) .pc-row select,
    :host([data-skin='bubble']) .percam summary {
      min-block-size: 44px;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-block-start: 10px;
      flex-wrap: wrap;
    }
    ${V}
  `;b([Q({type:Boolean})],w.prototype,"manage",2);b([p()],w.prototype,"cards",2);b([p()],w.prototype,"frigate",2);b([p()],w.prototype,"error",2);b([p()],w.prototype,"busy",2);b([p()],w.prototype,"th",2);b([p()],w.prototype,"draft",2);b([p()],w.prototype,"saveMsg",2);b([p()],w.prototype,"pushHelp",2);b([p()],w.prototype,"pushHelpFailed",2);w=b([L("recorder-health-panel")],w);var zs=Object.defineProperty,Ss=Object.getOwnPropertyDescriptor,k=(s,e,r,a)=>{for(var t=a>1?void 0:a?Ss(e,r):e,n=s.length-1,c;n>=0;n--)(c=s[n])&&(t=(a?c(e,r,t):c(t))||t);return a&&t&&zs(e,r,t),t};const Ms=["interval_s","per_pass_max","dark_level","blur_min","freeze_diff","freeze_samples","shift_pct","shift_corr_min","confirm_samples","recover_s"],Os=new Set(["blur_min","freeze_diff","shift_corr_min"]),Ts=[{key:"check_dark",label:"checkDark"},{key:"check_blur",label:"checkBlur"},{key:"check_freeze",label:"checkFreeze"},{key:"check_shift",label:"checkShift"}],j=["managers","scope","users"];let m=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.th=null,this.draft={},this.error="",this.busy=!1,this.msg=null,this.policy=null,this.users=[],this.ruleDraft=null,this.excOpen=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.th=await ws(),this.error=""}catch(s){this.error=H(s);return}try{this.policy=await N(`notify/policies/${encodeURIComponent(this.th.source)}`);const{listUsers:s}=await q(async()=>{const{listUsers:e}=await import("./access-Croz_wc5.js");return{listUsers:e}},__vite__mapDeps([0]),import.meta.url);this.users=(await s()).users.filter(e=>e.active).map(e=>({id:e.id,name:e.name||e.username}))}catch{this.policy=null}}set(s,e){this.draft={...this.draft,[s]:e},this.msg=null}get dirty(){return Object.keys(this.draft).length>0||this.ruleDraft!==null}async save(){if(!(!this.dirty||!this.th)){this.busy=!0,this.msg=null;try{Object.keys(this.draft).length&&(this.th=await fs(this.draft),this.draft={}),this.ruleDraft&&this.policy&&(this.policy=await K(`notify/policies/${encodeURIComponent(this.th.source)}`,{recipients:this.ruleDraft,base_revision:this.policy.revision}),this.ruleDraft=null),this.msg={tone:"ok",text:h("saved")}}catch(s){this.msg={tone:"err",text:H(s)}}finally{this.busy=!1}}}chip(s,e,r,a){return i`<button type="button" class="chk" data-cih-chip=${r} aria-pressed=${s?"true":"false"} @click=${a}><span>${e}</span></button>`}switch(s,e,r,a){return i`<button type="button" class="chk sw" role="switch" data-cih-switch=${r} aria-checked=${s?"true":"false"} aria-pressed=${s?"true":"false"} @click=${a}><i class="box" aria-hidden="true">${s?"✓":""}</i><span>${e}</span></button>`}recipients(){const s=this.policy;if(!s)return d;const e=this.ruleDraft??s.recipients,r=e.user_ids??[];return i`<div class="row" data-cih-recipients>
      <span class="k">${h("recipients")}</span>
      <select aria-label=${h("recipients")} data-cih-rule @change=${a=>{const t=a.target.value;this.ruleDraft=t==="users"?{rule:t,user_ids:r}:{rule:t},this.msg=null}}>${(j.includes(e.rule)?j:[...j,e.rule]).map(a=>i`<option value=${a} .selected=${e.rule===a}>${ts[a]}</option>`)}</select>
      ${e.rule==="users"?this.users.map(a=>this.chip(r.includes(a.id),a.name,`user:${a.id}`,()=>{this.ruleDraft={rule:"users",user_ids:r.includes(a.id)?r.filter(t=>t!==a.id):[...r,a.id]},this.msg=null})):d}
    </div>`}render(){if(this.error&&!this.th)return i`<sw-card heading=${h("settingsTitle")}><sw-state-panel compact state="error" heading=${h("settingsTitle")} hint=${this.error} data-cih-error></sw-state-panel></sw-card>`;if(!this.th)return i`<sw-card heading=${h("settingsTitle")}><sw-state-panel compact state="loading" heading=${h("loading")}></sw-state-panel></sw-card>`;const s={...this.th.values,...this.draft},e=s.excluded??[],r=this.ruleDraft?.rule==="users"&&!(this.ruleDraft.user_ids??[]).length;return i`<sw-card heading=${h("settingsTitle")} data-cih-settings>
      <div class="top">
        ${this.switch(s.enabled,h("enabled"),"enabled",()=>this.set("enabled",!s.enabled))}
        ${this.switch(s.passive_only,h("passiveOnly"),"passive",()=>this.set("passive_only",!s.passive_only))}
      </div>
      <div class="ths">
        ${Ms.map(a=>{const t=this.th.ranges[a],n=Os.has(a);return i`<sw-field label=${h(a)}><input class="ltr" data-cih-field=${a} type="number" inputmode=${n?"decimal":"numeric"} step=${n?"any":"1"}
            min=${t?.min??0} max=${t?.max??99999} .value=${String(s[a])}
            @input=${c=>{const g=Number(c.target.value);Number.isFinite(g)&&(n||Number.isInteger(g))&&this.set(a,g)}} /></sw-field>`})}
      </div>
      <div class="row" data-cih-checks>
        <span class="k">${h("checks")}</span>
        ${Ts.map(a=>this.chip(s[a.key],h(a.label),a.key,()=>this.set(a.key,!s[a.key])))}
      </div>
      ${this.th.cameras.length?i`<details class="exc" data-cih-excluded ?open=${this.excOpen} @toggle=${a=>this.excOpen=a.target.open}>
        <summary>${h("excludedCams")}${e.length?i` <span class="n">(${e.length})</span>`:d}</summary>
        ${this.excOpen?i`<div class="list">${this.th.cameras.map(a=>this.chip(e.includes(a.id),a.name,`exclude:${a.id}`,()=>this.set("excluded",e.includes(a.id)?e.filter(t=>t!==a.id):[...e,a.id])))}</div>`:d}
      </details>`:d}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-cih-save ?disabled=${this.busy||!this.dirty||r} @click=${()=>this.save()}>${h("save")}</sw-button>
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-cih-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};m.styles=R`
    :host {
      display: block;
    }
    .top {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px 20px;
      margin-block-end: 10px;
    }
    .ths {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr));
      gap: 8px 10px;
    }
    .ths input,
    .row select {
      inline-size: 100%;
      box-sizing: border-box;
    }
    .row {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px 10px;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
    }
    .row > .k {
      color: var(--sw-text-2);
      min-inline-size: 110px;
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 30px;
      max-inline-size: 100%;
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
      cursor: pointer;
    }
    .chk[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: color-mix(in srgb, var(--sw-accent) 10%, var(--sw-surface));
    }
    .chk.sw {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .chk .box {
      inline-size: 16px;
      block-size: 16px;
      border-radius: var(--sw-r-2xs);
      border: 1px solid var(--sw-border-strong, var(--sw-border));
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-style: normal;
      flex-shrink: 0;
    }
    .chk[aria-pressed='true'] .box {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .chk span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chk:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .row select {
      inline-size: auto;
      min-block-size: 30px;
      padding: 0 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
    }
    details.exc {
      display: block;
      min-inline-size: 0;
      max-inline-size: 100%;
      margin-block-start: 10px;
    }
    details summary {
      cursor: pointer;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      min-block-size: 30px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    details summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    details .list {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-start: 6px;
    }
    .n {
      color: var(--sw-accent);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-block-start: 12px;
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    ${V}
    :host([data-skin='bubble']) .chk,
    :host([data-skin='bubble']) .ths input,
    :host([data-skin='bubble']) .row select,
    :host([data-skin='bubble']) details summary {
      min-block-size: 44px;
    }
    :host([data-skin='bubble']) .chk {
      min-inline-size: 44px;
      justify-content: center;
    }

  `;k([p()],m.prototype,"th",2);k([p()],m.prototype,"draft",2);k([p()],m.prototype,"error",2);k([p()],m.prototype,"busy",2);k([p()],m.prototype,"msg",2);k([p()],m.prototype,"policy",2);k([p()],m.prototype,"users",2);k([p()],m.prototype,"ruleDraft",2);k([p()],m.prototype,"excOpen",2);m=k([L("camera-image-health-settings")],m);const Hs=8;async function Ps(s=!1){return rs()?N(`health/modules${s?"?fresh=1":""}`):(await q(async()=>{const{demoModuleHealth:e}=await import("./module-health-demo-Bi3BthQe.js");return{demoModuleHealth:e}},__vite__mapDeps([0]),import.meta.url)).demoModuleHealth()}const S=s=>s==="ok"||s==="warn"||s==="error"?s:"off";function W(s,e,r=Hs){const a=Math.max(1,Math.ceil(s.length/r)),t=Math.min(Math.max(1,Math.floor(e)||1),a);return{rows:s.slice((t-1)*r,t*r),page:t,pages:a}}function Cs(s){const e={error:0,warn:1,ok:2,off:3};return s.map((r,a)=>({m:r,i:a})).sort((r,a)=>e[S(r.m.status)]-e[S(a.m.status)]||r.i-a.i).map(r=>r.m)}function Ds(s){const e={ok:0,warn:0,error:0,off:0};for(const r of s)e[S(r.status)]+=1;return e}function Ns(s,e=6){const r=s.filter(t=>typeof t.ms=="number").sort((t,n)=>n.ms-t.ms).slice(0,e),a=r[0]?.ms||1;return r.map(t=>({id:t.id,group:t.group,ms:t.ms,pct:Math.max(2,Math.round(t.ms/a*100))}))}const Es={ms:"{n} ms",s:"{n} s",min:"{n} min"};function js(s,e=Es){if(typeof s!="number"||!Number.isFinite(s)||s<0)return"—";const r=(t,n)=>t.replace("{n}",n);if(s<1e3)return r(e.ms,String(Math.round(s)));if(s<6e4)return r(e.s,(s/1e3).toFixed(1));const a=Math.round(s/1e3);return r(e.min,`${Math.floor(a/60)}:${String(a%60).padStart(2,"0")}`)}function Rs(s){const[e,...r]=s,a=r.map(n=>n.ready_ms).filter(n=>typeof n=="number").sort((n,c)=>n-c);if(!e||typeof e.ready_ms!="number"||a.length<2)return null;const t=a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2;return Math.round(e.ready_ms-t)}const U={title:"בריאות לפי מודול",subtitle:"מה עובד, מה כבוי ומה דורש בדיקה בכל מודול, מתי עלה, וכמה זמן לקחה העלייה",refresh:"בדוק עכשיו",checking:"בודק…",loading:"טוען…",loadFailed:"מצב המודולים לא נטען",retry:"נסו שוב",forbidden:"רק מי שמורשה לנהל את הגדרות המערכת יכול לראות את מצב המודולים.",countOk:"{n} תקינים",countWarn:"{n} לתשומת לב",countError:"{n} בתקלה",countOff:"{n} כבויים",m_core:"שרת ומסד נתונים",m_video:"וידאו והקלטות",m_events:"אירועים",m_home:"חיבור למערכת הבית",m_access:"בקרת כניסה",m_notifications:"התראות",m_energy:"מוני חשמל ומים",m_generator:"גנרטור",m_elevators:"מעליות",m_temperature:"טמפרטורה",m_tickets:"קריאות שירות",m_transit:"תחבורה ציבורית",m_scenarios:"תרחישים",m_notices:"לוח מודעות",activeSince:"פעיל מאז {when}",seenSince:"נראה פעיל מאז {when}",offLine:"כבוי",switchedOff:"המודול כבוי בהגדרות",noChecks:"אין בדיקות נפרדות למודול הזה",checksN:"{n} בדיקות",workersN:"{running} מתוך {n} תהליכים פועלים",open:"פירוט",back:"חזרה לכל המודולים",checksTitle:"בדיקות",workersTitle:"תהליכי רקע",wRunning:"פועל",wStopped:"נעצר",wIdle:"לא הופעל",wSince:"מאז {when}",w_exports:"ייצוא קטעים",w_thumbnails:"תמונות ממוזערות",w_recorder_health:"בדיקת מקליטים",w_camera_sources:"מקורות וידאו ידניים",w_alert_stream:"קליטת התראות מה־NVR",w_ha_sync:"סנכרון מצבים",w_entry_feed:"עדכוני מרכז הכניסה",w_access_grants:"הרשאות כניסה חיצוניות",w_door_windows:"חלונות זמן לדלתות",w_call_log:"יומן שיחות",w_alert_feed:"התראות WisKey",w_push:"התראות לטלפון",w_energy_sampler:"קריאת מוני חשמל",w_water_sampler:"קריאת מוני מים",w_generator:"מעקב גנרטור",w_elevators:"מעקב מעליות",w_temperature:"מעקב טמפרטורה",w_transit:"זמני תחבורה",w_scenarios:"מנוע תרחישים",bootTitle:"זמני עלייה",bootSubtitle:"מה נטען עכשיו, מה הכי איטי, והשוואה לעליות הקודמות",readyIn:"המערכת ענתה אחרי {ms}",notReady:"העלייה עוד לא הסתיימה",startedAt:"עלתה ב־{when}",loadingNow:"נטען עכשיו",nothingLoading:"הכל נטען",runningFor:"רץ כבר {ms}",slowest:"הכי איטי בעלייה הזו",history:"עליות קודמות",historyNone:"אין עדיין עליות שמורות",historyRow:"{when} · ענתה אחרי {ms}",historySlow:"הכי איטי: {phase} ({ms})",slowerThanUsual:"איטית מהרגיל ב־{ms}",fasterThanUsual:"מהירה מהרגיל ב־{ms}",asUsual:"כרגיל",uMs:"{n} מילישניות",uS:"{n} שנ׳",uMin:"{n} דק׳",gStart:"עלייה",gBackground:"ברקע",p_migrations:"עדכון מבנה הנתונים",p_repairs:"בדיקות ותיקונים חד־פעמיים",p_connections:"טעינת חיבורים וסודות",p_routes:"טעינת ממשק השרת",p_workers:"הפעלת תהליכי הרקע",p_discovery:"גילוי מצלמות ראשון",p_warmup:"חימום המסכים הראשונים","p_warmup.routes":"חימום: ממשק השרת","p_warmup.imports":"חימום: רכיבים","p_warmup.settings":"חימום: הגדרות","p_warmup.devices":"חימום: עץ ההתקנים","p_warmup.catalog":"חימום: מצלמות ומפות",haTitle:"רכיבים במערכת הבית שאנחנו תלויים בהם",haSubtitle:"קריאה בלבד: האם כל רכיב פעיל, כמה זמן לקח לו לעלות, ומתי ראינו אותו פעיל. שום דבר לא משתנה שם.",haNotConfigured:"החיבור למערכת הבית לא מוגדר בשרת הזה.",haUnreachable:"לא הצלחנו לקרוא את מצב הרכיבים ממערכת הבית. ננסה שוב בבדיקה הבאה.",haChecked:"נבדק ב־{when}",haRequired:"חובה",haEntries:"{loaded} מתוך {n} חיבורים פעילים",haSetup:"עלה תוך {s} שנ׳",haSeen:"נראה פעיל מאז {when}",haSeenNote:'מערכת הבית לא מדווחת מתי רכיב עלה; "נראה פעיל מאז" הוא הרגע שבו המערכת שלנו ראתה אותו פעיל לראשונה.',c_smplwise_bridge:"גשר Arx",c_hikvision_intercom:"WisKey (עמדות כניסה)",c_hikvision_next:"Hikvision (אירועי מצלמות)",c_hikvision:"Hikvision",c_onvif:"ONVIF (מצלמות של יצרנים אחרים)",c_mobile_app:"אפליקציית הטלפון",c_music_assistant:"מוזיקה והכרזות",s_loaded:"פעיל",s_not_installed:"לא מותקן",s_setup_retry:"מנסה לעלות שוב",s_setup_in_progress:"עולה",s_setup_error:"נכשל בעלייה",s_migration_error:"נכשל בעדכון",s_not_loaded:"לא נטען",s_failed_unload:"נכשל בכיבוי",s_unload_in_progress:"נכבה"},G=is("en","i18n/module-health","en");ns("i18n/module-health",{he:U,en:G});const l=(s,e)=>os((ls(["en"])==="en"?G[s]:void 0)??U[s],e);function y(s,e){const r=`${s}${e}`;return r in U?l(r):e}var Is=Object.defineProperty,Fs=Object.getOwnPropertyDescriptor,O=(s,e,r,a)=>{for(var t=a>1?void 0:a?Fs(e,r):e,n=s.length-1,c;n>=0;n--)(c=s[n])&&(t=(a?c(e,r,t):c(t))||t);return a&&t&&Is(e,r,t),t};const M=s=>s?cs(new Date(s)):"—",T=s=>js(s,{ms:l("uMs"),s:l("uS"),min:l("uMin")}),Ls={running:"live",stopped:"offline",idle:"neutral"},Us=s=>l(s==="running"?"wRunning":s==="stopped"?"wStopped":"wIdle"),As=5;let _=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.doc=null,this.busy=!1,this.error="",this.page=1,this.histPage=1,this.open=null}connectedCallback(){super.connectedCallback(),this.doc||this.load()}async load(s=!1){if(!this.busy){this.busy=!0,this.error="";try{this.doc=await Ps(s)}catch(e){this.error=e instanceof ds&&e.status===403?l("forbidden"):H(e)}finally{this.busy=!1}}}renderTile(s){const e=S(s.status),r=s.workers.filter(n=>n.state==="running").length,a=e==="off"?s.on===!1?l("switchedOff"):l("offLine"):s.active_since?l(s.since_kind==="seen"?"seenSince":"activeSince",{when:M(s.active_since)}):"",t=[s.checks.length?l("checksN",{n:s.checks.length}):"",s.workers.length?l("workersN",{running:r,n:s.workers.length}):""].filter(Boolean);return i`<button class="tile" data-status=${e} data-module-tile=${s.id} aria-label=${`${y("m_",s.id)} · ${C[e]}`} @click=${()=>{this.open=s.id}}>
      <div class="hh"><span>${y("m_",s.id)}</span><sw-badge kind=${D[e]} label=${C[e]}></sw-badge></div>
      <div class="meta" data-module-since>${a}</div>
      ${t.length?i`<div class="meta">${t.join(" · ")}</div>`:d}
    </button>`}renderModules(s){const e=Ds(s.modules),r=this.open?s.modules.find(n=>n.id===this.open):void 0,a=i`<div class="strip" data-module-counts>
      ${e.error?i`<sw-badge kind="offline" label=${l("countError",{n:e.error})}></sw-badge>`:d}
      ${e.warn?i`<sw-badge kind="stale" label=${l("countWarn",{n:e.warn})}></sw-badge>`:d}
      <sw-badge kind="live" label=${l("countOk",{n:e.ok})}></sw-badge>
      ${e.off?i`<sw-badge kind="neutral" label=${l("countOff",{n:e.off})}></sw-badge>`:d}
      <span class="grow"></span>
      <sw-button size="sm" icon="refresh" data-module-refresh ?disabled=${this.busy} @click=${()=>void this.load(!0)}>${this.busy?l("checking"):l("refresh")}</sw-button>
    </div>`;if(r)return i`${a}${this.renderModule(r)}`;const t=W(Cs(s.modules),this.page);return i`${a}
      <div class="grid" data-module-grid data-page=${t.page}>${t.rows.map(n=>this.renderTile(n))}</div>
      ${t.pages>1?i`<div class="foot"><sw-pager data-module-pager .page=${t.page} .pages=${t.pages} @page-change=${n=>{this.page=n.detail.page}}></sw-pager></div>`:d}`}renderModule(s){const e=S(s.status);return i`<div data-module-page=${s.id}>
      <div class="head">
        <sw-button size="sm" variant="ghost" data-module-back @click=${()=>{this.open=null}}>${l("back")}</sw-button>
        <strong>${y("m_",s.id)}</strong><sw-badge kind=${D[e]} label=${C[e]}></sw-badge>
        ${s.active_since&&e!=="off"?i`<span class="muted">${l(s.since_kind==="seen"?"seenSince":"activeSince",{when:M(s.active_since)})}</span>`:d}
        ${s.on===!1?i`<span class="muted">${l("switchedOff")}</span>`:d}
      </div>
      <h4>${l("checksTitle")}</h4>
      ${s.checks.length?i`<ul class="rows">${s.checks.map(r=>i`<li class="row" data-module-check=${r.id}><span class="name">${r.label}</span><sw-badge kind=${D[S(r.status)]} label=${C[S(r.status)]}></sw-badge>${r.detail?i`<span class="detail">${r.detail}</span>`:d}</li>`)}</ul>`:i`<div class="muted">${l("noChecks")}</div>`}
      ${s.workers.length?i`<h4>${l("workersTitle")}</h4>
        <ul class="rows">${s.workers.map(r=>i`<li class="row" data-module-worker=${r.id} data-state=${r.state}><span class="name">${y("w_",r.id)}</span><sw-badge kind=${Ls[r.state]??"neutral"} label=${Us(r.state)}></sw-badge>${r.since?i`<span class="meta">${l("wSince",{when:M(r.since)})}</span>`:d}</li>`)}</ul>`:d}
    </div>`}renderBoot(s){const e=s.boot,r=Rs(e.history),a=W(e.history,this.histPage,As);return i`<sw-card heading=${l("bootTitle")} subheading=${l("bootSubtitle")} data-boot>
      <div class="kpis">
        <span class="kpi" data-boot-ready>${e.ready_ms!=null?l("readyIn",{ms:T(e.ready_ms)}):l("notReady")}</span>
        ${r!=null&&e.ready_ms!=null?i`<span class="delta muted" data-boot-delta data-dir=${Math.abs(r)<250?"same":r>0?"slower":"faster"}>${Math.abs(r)<250?l("asUsual"):l(r>0?"slowerThanUsual":"fasterThanUsual",{ms:T(Math.abs(r))})}</span>`:d}
        <span class="muted">${l("startedAt",{when:M(e.started_at)})}</span>
      </div>
      <div class="two">
        <div>
          <h4>${l("loadingNow")}</h4>
          ${e.loading.length?i`<ul class="rows">${e.loading.map(t=>i`<li class="row" data-boot-loading=${t.id}><span class="name">${y("p_",t.id)}</span><span class="tag">${t.group==="background"?l("gBackground"):l("gStart")}</span><span class="meta">${l("runningFor",{ms:T(t.running_ms)})}</span></li>`)}</ul>`:i`<div class="muted" data-boot-loading-none>${l("nothingLoading")}</div>`}
          <h4>${l("slowest")}</h4>
          ${Ns(e.phases).map(t=>i`<div class="bar" data-boot-phase=${t.id} data-group=${t.group}><span>${y("p_",t.id)}</span><span class="num">${T(t.ms)}</span><span class="track"><i style=${`--p:${t.pct}%`}></i></span></div>`)}
        </div>
        <div>
          <h4>${l("history")}</h4>
          ${e.history.length?i`<ul class="rows">${a.rows.map(t=>i`<li class="row" data-boot-history=${t.at}><span class="name">${l("historyRow",{when:M(t.at),ms:T(t.ready_ms)})}</span>${t.slowest?i`<span class="detail">${l("historySlow",{phase:y("p_",t.slowest.id),ms:T(t.slowest.ms)})}</span>`:d}</li>`)}</ul>
            ${a.pages>1?i`<div class="foot"><sw-pager data-boot-history-pager .page=${a.page} .pages=${a.pages} @page-change=${t=>{this.histPage=t.detail.page}}></sw-pager></div>`:d}`:i`<div class="muted">${l("historyNone")}</div>`}
        </div>
      </div>
    </sw-card>`}renderHa(s){const e=s.ha,r=e.available?i`<ul class="rows" data-ha-components="ok">${e.components.map(a=>{const t=S(a.status);return i`<li class="row" data-ha-component=${a.domain} data-state=${a.state}>
          <span class="name">${y("c_",a.domain)}</span>${a.required?i`<span class="tag">${l("haRequired")}</span>`:d}
          <sw-badge kind=${D[t]} label=${y("s_",a.state)}></sw-badge>
          <span class="detail">${[a.entries?l("haEntries",{loaded:a.loaded,n:a.entries}):"",a.setup_s!=null?l("haSetup",{s:a.setup_s.toFixed(1)}):"",a.seen_up_since?l("haSeen",{when:M(a.seen_up_since)}):""].filter(Boolean).join(" · ")}</span>
        </li>`})}</ul>`:i`<div class="muted" data-ha-components=${e.reason??"unavailable"}>${e.reason==="not_configured"?l("haNotConfigured"):l("haUnreachable")}</div>`;return i`<sw-card heading=${l("haTitle")} subheading=${l("haSubtitle")} data-ha-card>
      ${r}
      <div class="meta" style="margin-block-start:var(--sw-s-2)">${e.checked_at?`${l("haChecked",{when:M(e.checked_at)})} · `:""}${l("haSeenNote")}</div>
    </sw-card>`}render(){const s=this.doc;return s?i`<sw-card heading=${l("title")} subheading=${l("subtitle")} data-module-health>
        ${this.renderModules(s)}
        ${this.error?i`<div class="err" role="alert" data-module-error>${this.error}</div>`:d}
      </sw-card>
      ${this.renderBoot(s)}
      ${this.renderHa(s)}`:i`<sw-card heading=${l("title")} subheading=${l("subtitle")} data-module-health>${this.error?i`<sw-state-panel compact state="error" heading=${l("loadFailed")} hint=${this.error} actionLabel=${l("retry")} @action=${()=>void this.load(!0)}></sw-state-panel>`:i`<sw-state-panel compact state="loading" heading=${l("loading")}></sw-state-panel>`}</sw-card>`}};_.styles=R`
    :host {
      display: grid;
      gap: var(--sw-gap);
    }
    .strip {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-end: var(--sw-s-3);
    }
    .grow {
      flex: 1;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 6)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    .tile {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      position: relative;
      overflow: hidden;
      padding: var(--sw-s-2) var(--sw-s-3);
      padding-inline-start: calc(var(--sw-s-3) + var(--sw-s-1));
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-glass-sheen), var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      transition: border-color var(--sw-t-state) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .tile:hover {
      border-color: var(--sw-border-strong);
    }
    .tile:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .tile::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
      inline-size: var(--sw-s-1);
      background: var(--sw-live);
    }
    .tile[data-status='off']::before {
      background: var(--sw-unknown);
    }
    .tile[data-status='warn'] {
      border-color: color-mix(in srgb, var(--sw-stale) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-stale) 5%, var(--sw-surface));
    }
    .tile[data-status='warn']::before {
      background: var(--sw-stale);
    }
    .tile[data-status='error'] {
      border-color: color-mix(in srgb, var(--sw-danger) 55%, var(--sw-border));
      background: var(--sw-glass-sheen), color-mix(in srgb, var(--sw-danger) 5%, var(--sw-surface));
    }
    .tile[data-status='error']::before {
      background: var(--sw-danger);
    }
    .hh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .hh > span {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .foot {
      display: flex;
      justify-content: center;
      margin-block-start: var(--sw-s-3);
    }
    .rows {
      display: grid;
      gap: var(--sw-s-1);
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      flex-wrap: wrap;
      padding-block: var(--sw-s-1h);
      border-block-end: thin solid var(--sw-border);
      min-inline-size: 0;
    }
    .row:last-child {
      border-block-end: none;
    }
    .row .name {
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-sm);
    }
    .row .detail {
      flex-basis: 100%;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      overflow-wrap: anywhere;
    }
    h4 {
      margin: var(--sw-s-3) 0 var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    .head {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .head strong {
      font-size: var(--sw-fs-md);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .kpis {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2) var(--sw-s-4);
      align-items: baseline;
    }
    .kpi {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .two {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 8)), 1fr));
      gap: var(--sw-s-3) var(--sw-s-5);
    }
    .bar {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: var(--sw-s-1) var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      padding-block: var(--sw-s-1);
    }
    .bar .track {
      grid-column: 1 / -1;
      block-size: var(--sw-s-1h);
      border-radius: var(--sw-r-pill);
      background: var(--sw-well);
      overflow: hidden;
    }
    .bar .track i {
      display: block;
      block-size: 100%;
      inline-size: var(--p);
      border-radius: inherit;
      background: var(--sw-accent);
    }
    .bar[data-group='background'] .track i {
      background: var(--sw-recorded);
    }
    .num {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
    }
    .tag {
      font-size: var(--sw-fs-2xs);
      padding: 0 var(--sw-s-1h);
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .delta[data-dir='slower'] {
      color: var(--sw-warning-text);
    }
    .delta[data-dir='faster'] {
      color: var(--sw-success-text);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
  `;O([p()],_.prototype,"doc",2);O([p()],_.prototype,"busy",2);O([p()],_.prototype,"error",2);O([p()],_.prototype,"page",2);O([p()],_.prototype,"histPage",2);O([p()],_.prototype,"open",2);_=O([L("module-health-panel")],_);
