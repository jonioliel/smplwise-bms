const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{ba as U,F as xe,bc as G,cB as n,b5 as Q,j as I,z as ke,k as p,a as j,aY as A,q as x,ua as _e,A as d,b as i,rc as Y,rb as ze,eQ as ee,ub as se,uc as Se,ud as Oe,ue as He,m as F,uf as me,d7 as Te,c as we,ag as te,eo as ae,u as Ee,G as J,b7 as De,b9 as Ne,b6 as Pe,b8 as Me,f6 as B,ug as L,aU as Ce,mZ as Re,fr as Le,e as fe,uh as qe,ui as ge}from"./index-DUYSY_1M.js";import{e as Be}from"./nvr-push-setup-logic-Ba8i06sK.js";import{_ as X}from"./sw-logo-art-PLtEZJxU.js";import{d as Ue,e as Ie,a as w}from"./camera-image-health-799pwMkN.js";import{b as je,s as Fe,a as g}from"./recording-proof-zOtjGAzN.js";import{s as Ae,a as re,n as ie,q as ne,b as Ve,c as We,d as oe,h as le,e as Ke,f as Ge,g as Qe,r as Ye,i as Je}from"./self-heal-logic-BukxM8tr.js";import{c as Xe}from"./confirm-dialog-DFbrznTf.js";import{s as Ze}from"./settings--hr0GRD7.js";import"./health-log-export-Bu9aXr-L.js";import"./sw-pager-CGDz9u46.js";import{t as u}from"./system-a-CsraKCgn.js";import{S as es}from"./system-diagnostics-CF6Gehga.js";import"./recorder-reboot-logic-O3muNeyO.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-BxHEKTsk.js";import"./static-gbcIEKRC.js";import"./long-lists-BmMr7-Wc.js";import"./skins-DeFImP5I.js";import"./plan-view-CURo7ZDG.js";import"./bubble-chrome-vUBxa7KU.js";import"./system-b-pZp5mf3m.js";import"./live-D-GYNWhD.js";import"./ha-sync-status-OyMQta92.js";import"./plan-quality-BDb_rO4h.js";import"./quality-mode-CVcMxTQs.js";import"./map-DX5tplRc.js";const ss=()=>U("recorder-health"),ts=()=>xe("recorder-health/check"),as=()=>U("recorder-health/settings"),rs=e=>G("recorder-health/settings",e);var is=Object.defineProperty,ns=Object.getOwnPropertyDescriptor,S=(e,s,a,t)=>{for(var r=t>1?void 0:t?ns(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(r=(t?o(s,a,r):o(r))||r);return t&&r&&is(s,a,r),r};const os={ok:"live",warn:"stale",error:"offline",unknown:"unknown",off:"neutral"},ls={ok:n("תקין"),warn:n("אזהרה"),error:n("תקלה"),unknown:n("לא ידוע"),off:""},ds=[{key:"recording_gap_min",label:n("מצלמה לא מקליטה"),unit:n("דקות")},{key:"clock_drift_s",label:n("סטיית שעון"),unit:n("שניות")},{key:"latency_ms",label:n("תגובה איטית"),unit:n("מ״ש")},{key:"disk_fill_days",label:n("דיסק יתמלא בתוך"),unit:n("ימים")},{key:"cert_days",label:n("תעודה פגה בתוך"),unit:n("ימים")},{key:"recover_s",label:n("זמן עד סגירת התראה"),unit:n("שניות")},{key:"interval_s",label:n("בדיקה כל"),unit:n("שניות")}],V=e=>(e??[]).slice(0,2).map(s=>s.name).join(", ")+((e?.length??0)>2?` +${(e?.length??0)-2}`:"");let v=class extends j{constructor(){super(...arguments),this.skin=new A(this),this.manage=!1,this.cards=null,this.frigate={},this.error="",this.busy=!1,this.th=null,this.draft={},this.saveMsg=null,this.pushHelp=null,this.pushHelpFailed=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await ss();this.cards=e.recorders,this.loadFrigate(e.recorders),this.error="",this.manage&&e.can_manage&&!this.th&&(this.th=await as())}catch(e){this.error=x(e)}}async loadFrigate(e){const s={};await Promise.all(e.filter(a=>a.vendor==="frigate"&&a.vendor_details).map(async a=>{const t=a.disks?.free_pct??null;s[a.id]=await _e(a.id,a.vendor_details,t).catch(()=>null)})),this.frigate=s}async check(){this.busy=!0;try{this.cards=(await ts()).recorders,this.loadFrigate(this.cards)}catch(e){this.error=x(e)}finally{this.busy=!1}}async save(){if(Object.keys(this.draft).length){this.busy=!0,this.saveMsg=null;try{this.th=await rs(this.draft),this.draft={},this.saveMsg={tone:"ok",text:n("נשמר")}}catch(e){this.saveMsg={tone:"err",text:x(e)}}finally{this.busy=!1}}}row(e,s,a,t){return!a||a.state==="off"?d:i`<div class="r" data-rh-row=${e}><span class="k">${s}</span><span class="v"><span>${t}</span><i class="dot" data-s=${a.state}></i></span></div>`}card(e){const s=e.api,a=s.state==="unknown"?n("טרם נבדק"):s.state==="error"?String(s.text??n("אין תשובה")):n("{n} מ״ש",{n:s.latency_ms??"—"}),t=e.disks,r=t?.items?.find(ye=>!["ok","formatting","unknown"].includes(ye.state)),l=!t||t.state==="unknown"?n("לא ידוע"):r?r.state==="missing"?n("אין דיסק"):n("דיסק {ref}: {text}",{ref:r.ref,text:r.text}):t.alarms?.length?n("תקלת דיסק"):t.fill_days!=null&&t.state==="warn"?n("יתמלא בעוד {n} ימים",{n:t.fill_days}):t.full?n("מלא"):t.free_pct!=null?n("{n}% פנוי",{n:t.free_pct}):n("תקין"),o=e.recording,h=!o||o.state==="unknown"?n("לא ידוע"):o.exception?.length?n("תקלה: {names}",{names:V(o.exception)}):o.stopped?.length?n("לא מקליטות: {names}",{names:V(o.stopped)}):`${o.recording??0}/${o.watched??0}`,_=e.channels,m=!_||_.state==="unknown"?n("לא ידוע"):_.disconnected?.length?n("מנותקות: {names}",{names:V(_.disconnected)}):`${_.connected??0}/${_.total??0}`,H=e.clock,z=H?.drift_s==null?null:Math.round(H.drift_s),y=z==null?n("לא ידוע"):z===0?n("מדויק"):z>0?n("מקדים {n} שנ׳",{n:Math.abs(z)}):n("מאחר {n} שנ׳",{n:Math.abs(z)}),N=e.certificate,$e=!N||N.days_left==null?"":N.days_left<=0?n("פגה"):n("עוד {n} ימים",{n:N.days_left}),q=Be(e);return i`<div class="card" data-rh-card=${e.id} data-status=${e.status}>
      <div class="hh"><span class="nm">${e.name}</span><sw-badge kind=${os[e.status]} label=${ls[e.status]}></sw-badge></div>
      ${this.row("api",n("חיבור"),s,a)}
      ${s.state==="error"&&s.action?i`<div class="fix" data-rh-fix role="note">${s.action}</div>`:d}
      ${this.row("disks",n("דיסקים"),t,l)}
      ${this.row("recording",n("הקלטה"),o,h)}
      ${this.row("channels",n("מצלמות"),_,m)}
      ${this.row("clock",n("שעון"),H,y)}
      ${N?this.row("certificate",n("תעודה"),N,$e):d}
      ${this.frigate[e.id]?this.frigateRows(this.frigate[e.id]):d}
      ${q?i`${this.row("events",n("קבלת התראות"),{state:q.state},q.text??n("בדחיפה בלבד"))}
        ${q.pushOnly?i`<div class="fix" data-rh-push-only role="note">${n("ה־NVR הזה לא עונה לבקשות מצב התראות; ההתראות מגיעות רק כשהמכשיר דוחף אותן. הגדירו בו את יעד הדחיפה שמוצג במסך החיבור.")}</div>`:d}
        ${q.pushOnly||e.events?.error==="push_silent"?i`<button type="button" class="linkbtn" data-rh-push-help=${e.id} aria-haspopup="dialog" @click=${()=>this.openPushHelp(e)}>${n("איך מגדירים?")}</button>${this.pushHelpFailed===e.id?Y():d}`:d}`:d}
    </div>`}openPushHelp(e){ze().then(s=>{this.pushHelpFailed=s?"":e.id,s&&(this.pushHelp=e)})}frigateRows(e){const s=ee.frigate.health,a=e.detectors.length?e.detectors.map(l=>`${l.name}${l.inference_ms!=null?` · ${Math.round(l.inference_ms)} ${s.inference}`:""}${se(l)?` · ${s.overloaded}`:""}`).join(", "):ee.frigate.summary.noDetectors,t=e.detectors.some(se)?"warn":e.detectors.length?"ok":"unknown",r=Se(e.storage);return i`${this.row("frigate-detectors",s.detectors,{state:t},a)}
      ${r?this.row("frigate-hours-left",s.storageLeft,{state:Oe(e.storage)},r):d}
      ${e.partial_coverage?i`<div class="r wrap" data-rh-row="frigate-partial"><span class="k">${s.partial}</span><span class="v"><i class="dot" data-s="warn"></i></span></div>`:d}
      ${e.cameras.length?i`<details class="fcams" data-rh-frigate-cameras open>
        <summary>${s.cameras} (${e.cameras.filter(l=>l.state==="ok").length}/${e.cameras.length})</summary>
        ${e.cameras.map(l=>i`<div class="r" data-rh-frigate-camera=${l.id} data-camera-state=${l.state}><span class="k nm2">${l.name}</span><span class="v"><span>${He(l)}${l.state==="ok"&&(l.reconnects_last_hour??0)>0?` · ${l.reconnects_last_hour} ${s.reconnects}`:""}</span><i class="dot" data-s=${l.state==="ok"?(l.stalls_last_hour??0)>0?"warn":"ok":l.state==="off"?"unknown":"error"}></i></span></div>`)}
      </details>`:d}`}thresholds(){if(!this.manage||!this.th)return d;const e={...this.th.values,...this.draft},s=e.continuous_recorders??[],a=(this.cards??[]).filter(r=>r.detail_supported),t=(r,l)=>{this.draft={...this.draft,[r]:l},this.saveMsg=null};return i`<sw-card heading=${n("ספי התראה למקליטים")} data-rh-settings>
      ${a.length?i`<div class="cont" data-rh-continuous>
        <span class="cont-h">${n("הקלטה רציפה")}</span>
        ${a.map(r=>{const l=s.includes(r.id);return i`<button type="button" class="chk" data-rh-continuous-id=${r.id} aria-pressed=${l?"true":"false"}
            @click=${()=>t("continuous_recorders",l?s.filter(o=>o!==r.id):[...s,r.id])}><i class="box" aria-hidden="true">${l?"✓":""}</i><span>${r.name}</span></button>`})}
      </div>`:d}
      ${this.perCamera(a,e,t)}
      <div class="ths">
        ${ds.map(r=>{const l=this.th.ranges[r.key];return i`<sw-field label=${`${r.label} (${r.unit})`}><input class="ltr" data-rh-field=${r.key} type="number" inputmode="numeric" min=${l?.min??0} max=${l?.max??99999} .value=${String(e[r.key])}
            @input=${o=>{const h=Number(o.target.value);Number.isInteger(h)&&t(r.key,h)}} /></sw-field>`})}
      </div>
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rh-save ?disabled=${this.busy||!Object.keys(this.draft).length} @click=${()=>this.save()}>${n("שמירה")}</sw-button>
        ${this.saveMsg?i`<span class=${this.saveMsg.tone} data-rh-save-msg role="status">${this.saveMsg.text}</span>`:d}
      </div>
    </sw-card>`}perCamera(e,s,a){const t=new Set(e.map(m=>m.id)),r=(this.th?.cameras??[]).filter(m=>t.has(m.recorder_id));if(!r.length)return d;const l=s.camera_recording??{},o=s.continuous_recorders??[],h=r.filter(m=>l[m.id]).length,_=(m,H)=>{const z={...l};H==="continuous"||H==="events"?z[m]=H:delete z[m],a("camera_recording",z)};return i`<details class="percam" data-rh-cameras>
      <summary>${n("לפי מצלמה")}${h?i` <span class="n" data-rh-cameras-changed>(${h})</span>`:d}</summary>
      ${e.map(m=>{const H=r.filter(y=>y.recorder_id===m.id);if(!H.length)return d;const z=o.includes(m.id)?n("כמו המקליט (רציפה)"):n("כמו המקליט (לא רציפה)");return i`<div class="pc-h">${m.name}</div>
          <div class="pc-list">${H.map(y=>i`<label class="pc-row"><span>${y.name}</span>
            <select data-rh-camera-id=${y.id} aria-label=${y.name} .value=${l[y.id]??""} @change=${N=>_(y.id,N.target.value)}>
              <option value="" ?selected=${!l[y.id]}>${z}</option>
              <option value="continuous" ?selected=${l[y.id]==="continuous"}>${n("רציפה")}</option>
              <option value="events" ?selected=${l[y.id]==="events"}>${n("לא רציפה")}</option>
            </select></label>`)}</div>`})}
    </details>`}render(){return this.error&&!this.cards?i`<sw-card heading=${n("מקליטים")}><sw-state-panel compact state="error" heading=${n("המקליטים לא נבדקו")} hint=${this.error} actionLabel=${n("נסה שוב")} data-rh-error @action=${()=>this.load()}></sw-state-panel></sw-card>`:this.cards?this.cards.length?i`<sw-card heading=${n("מקליטים")} data-rh-panel data-state="ready">
        ${this.manage?i`<div class="bar"><sw-button size="sm" icon="refresh" data-rh-check ?disabled=${this.busy} @click=${()=>this.check()}>${n("בדוק עכשיו")}</sw-button></div>`:d}
        <div class="grid">${this.cards.map(e=>this.card(e))}</div>
        ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}
      </sw-card>
      ${this.thresholds()}
      ${this.pushHelp?i`<recorder-push-help open recorder-id=${this.pushHelp.id} name=${this.pushHelp.name} @close=${()=>this.pushHelp=null}></recorder-push-help>`:d}`:d:i`<sw-card heading=${n("מקליטים")}><sw-state-panel compact state="loading" heading=${n("קורא…")} data-rh-loading></sw-state-panel></sw-card>`}};v.styles=I`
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
    ${Q}
  `;S([ke({type:Boolean})],v.prototype,"manage",2);S([p()],v.prototype,"cards",2);S([p()],v.prototype,"frigate",2);S([p()],v.prototype,"error",2);S([p()],v.prototype,"busy",2);S([p()],v.prototype,"th",2);S([p()],v.prototype,"draft",2);S([p()],v.prototype,"saveMsg",2);S([p()],v.prototype,"pushHelp",2);S([p()],v.prototype,"pushHelpFailed",2);v=S([F("recorder-health-panel")],v);var cs=Object.defineProperty,ps=Object.getOwnPropertyDescriptor,T=(e,s,a,t)=>{for(var r=t>1?void 0:t?ps(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(r=(t?o(s,a,r):o(r))||r);return t&&r&&cs(s,a,r),r};const hs=["interval_s","per_pass_max","dark_level","blur_min","freeze_diff","freeze_samples","shift_pct","shift_corr_min","confirm_samples","recover_s"],us=new Set(["blur_min","freeze_diff","shift_corr_min"]),ms=[{key:"check_dark",label:"checkDark"},{key:"check_blur",label:"checkBlur"},{key:"check_freeze",label:"checkFreeze"},{key:"check_shift",label:"checkShift"}],W=["managers","scope","users"];let k=class extends j{constructor(){super(...arguments),this.skin=new A(this),this.th=null,this.draft={},this.error="",this.busy=!1,this.msg=null,this.policy=null,this.users=[],this.ruleDraft=null,this.excOpen=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.th=await Ue(),this.error=""}catch(e){this.error=x(e);return}try{this.policy=await U(`notify/policies/${encodeURIComponent(this.th.source)}`);const{listUsers:e}=await X(async()=>{const{listUsers:s}=await import("./access-Bluc-iGk.js");return{listUsers:s}},__vite__mapDeps([0]),import.meta.url);this.users=(await e()).users.filter(s=>s.active).map(s=>({id:s.id,name:s.name||s.username}))}catch{this.policy=null}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get dirty(){return Object.keys(this.draft).length>0||this.ruleDraft!==null}async save(){if(!(!this.dirty||!this.th)){this.busy=!0,this.msg=null;try{Object.keys(this.draft).length&&(this.th=await Ie(this.draft),this.draft={}),this.ruleDraft&&this.policy&&(this.policy=await G(`notify/policies/${encodeURIComponent(this.th.source)}`,{recipients:this.ruleDraft,base_revision:this.policy.revision}),this.ruleDraft=null),this.msg={tone:"ok",text:w("saved")}}catch(e){this.msg={tone:"err",text:x(e)}}finally{this.busy=!1}}}chip(e,s,a,t){return i`<button type="button" class="chk" data-cih-chip=${a} aria-pressed=${e?"true":"false"} @click=${t}><span>${s}</span></button>`}switch(e,s,a,t){return i`<button type="button" class="chk sw" role="switch" data-cih-switch=${a} aria-checked=${e?"true":"false"} aria-pressed=${e?"true":"false"} @click=${t}><i class="box" aria-hidden="true">${e?"✓":""}</i><span>${s}</span></button>`}recipients(){const e=this.policy;if(!e)return d;const s=this.ruleDraft??e.recipients,a=s.user_ids??[];return i`<div class="row" data-cih-recipients>
      <span class="k">${w("recipients")}</span>
      <select aria-label=${w("recipients")} data-cih-rule @change=${t=>{const r=t.target.value;this.ruleDraft=r==="users"?{rule:r,user_ids:a}:{rule:r},this.msg=null}}>${(W.includes(s.rule)?W:[...W,s.rule]).map(t=>i`<option value=${t} .selected=${s.rule===t}>${me[t]}</option>`)}</select>
      ${s.rule==="users"?this.users.map(t=>this.chip(a.includes(t.id),t.name,`user:${t.id}`,()=>{this.ruleDraft={rule:"users",user_ids:a.includes(t.id)?a.filter(r=>r!==t.id):[...a,t.id]},this.msg=null})):d}
    </div>`}render(){if(this.error&&!this.th)return i`<sw-card heading=${w("settingsTitle")}><sw-state-panel compact state="error" heading=${w("settingsTitle")} hint=${this.error} data-cih-error></sw-state-panel></sw-card>`;if(!this.th)return i`<sw-card heading=${w("settingsTitle")}><sw-state-panel compact state="loading" heading=${w("loading")}></sw-state-panel></sw-card>`;const e={...this.th.values,...this.draft},s=e.excluded??[],a=this.ruleDraft?.rule==="users"&&!(this.ruleDraft.user_ids??[]).length;return i`<sw-card heading=${w("settingsTitle")} data-cih-settings>
      <div class="top">
        ${this.switch(e.enabled,w("enabled"),"enabled",()=>this.set("enabled",!e.enabled))}
        ${this.switch(e.passive_only,w("passiveOnly"),"passive",()=>this.set("passive_only",!e.passive_only))}
      </div>
      <div class="ths">
        ${hs.map(t=>{const r=this.th.ranges[t],l=us.has(t);return i`<sw-field label=${w(t)}><input class="ltr" data-cih-field=${t} type="number" inputmode=${l?"decimal":"numeric"} step=${l?"any":"1"}
            min=${r?.min??0} max=${r?.max??99999} .value=${String(e[t])}
            @input=${o=>{const h=Number(o.target.value);Number.isFinite(h)&&(l||Number.isInteger(h))&&this.set(t,h)}} /></sw-field>`})}
      </div>
      <div class="row" data-cih-checks>
        <span class="k">${w("checks")}</span>
        ${ms.map(t=>this.chip(e[t.key],w(t.label),t.key,()=>this.set(t.key,!e[t.key])))}
      </div>
      ${this.th.cameras.length?i`<details class="exc" data-cih-excluded ?open=${this.excOpen} @toggle=${t=>this.excOpen=t.target.open}>
        <summary>${w("excludedCams")}${s.length?i` <span class="n">(${s.length})</span>`:d}</summary>
        ${this.excOpen?i`<div class="list">${this.th.cameras.map(t=>this.chip(s.includes(t.id),t.name,`exclude:${t.id}`,()=>this.set("excluded",s.includes(t.id)?s.filter(r=>r!==t.id):[...s,t.id])))}</div>`:d}
      </details>`:d}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-cih-save ?disabled=${this.busy||!this.dirty||a} @click=${()=>this.save()}>${w("save")}</sw-button>
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-cih-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};k.styles=I`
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
    ${Q}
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

  `;T([p()],k.prototype,"th",2);T([p()],k.prototype,"draft",2);T([p()],k.prototype,"error",2);T([p()],k.prototype,"busy",2);T([p()],k.prototype,"msg",2);T([p()],k.prototype,"policy",2);T([p()],k.prototype,"users",2);T([p()],k.prototype,"ruleDraft",2);T([p()],k.prototype,"excOpen",2);k=T([F("camera-image-health-settings")],k);var ws=Object.defineProperty,fs=Object.getOwnPropertyDescriptor,O=(e,s,a,t)=>{for(var r=t>1?void 0:t?fs(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(r=(t?o(s,a,r):o(r))||r);return t&&r&&ws(s,a,r),r};const gs=["required_days","gap_min","check_hour"],K=["managers","scope","users"];let b=class extends j{constructor(){super(...arguments),this.skin=new A(this),this.th=null,this.draft={},this.error="",this.busy=!1,this.msg=null,this.policy=null,this.users=[],this.ruleDraft=null,this.excOpen=!1,this.tgtOpen=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.th=await je(),this.error=""}catch(e){this.error=x(e);return}try{this.policy=await U(`notify/policies/${encodeURIComponent(this.th.source)}`);const{listUsers:e}=await X(async()=>{const{listUsers:s}=await import("./access-Bluc-iGk.js");return{listUsers:s}},__vite__mapDeps([0]),import.meta.url);this.users=(await e()).users.filter(s=>s.active).map(s=>({id:s.id,name:s.name||s.username}))}catch{this.policy=null}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get dirty(){return Object.keys(this.draft).length>0||this.ruleDraft!==null}async save(){if(!(!this.dirty||!this.th)){this.busy=!0,this.msg=null;try{Object.keys(this.draft).length&&(this.th=await Fe(this.draft),this.draft={}),this.ruleDraft&&this.policy&&(this.policy=await G(`notify/policies/${encodeURIComponent(this.th.source)}`,{recipients:this.ruleDraft,base_revision:this.policy.revision}),this.ruleDraft=null),this.msg={tone:"ok",text:g("saved")}}catch(e){this.msg={tone:"err",text:x(e)}}finally{this.busy=!1}}}chip(e,s,a,t){return i`<button type="button" class="chk" data-rps-chip=${a} aria-pressed=${e?"true":"false"} @click=${t}><span>${s}</span></button>`}recipients(){const e=this.policy;if(!e)return d;const s=this.ruleDraft??e.recipients,a=s.user_ids??[];return i`<div class="rcp" data-rps-recipients>
      <sw-field label=${g("recipients")}><select data-rps-rule @change=${t=>{const r=t.target.value;this.ruleDraft=r==="users"?{rule:r,user_ids:a}:{rule:r},this.msg=null}}>${(K.includes(s.rule)?K:[...K,s.rule]).map(t=>i`<option value=${t} .selected=${s.rule===t}>${me[t]}</option>`)}</select></sw-field>
      ${s.rule==="users"?this.users.map(t=>this.chip(a.includes(t.id),t.name,`user:${t.id}`,()=>{this.ruleDraft={rule:"users",user_ids:a.includes(t.id)?a.filter(r=>r!==t.id):[...a,t.id]},this.msg=null})):d}
    </div>`}setTarget(e,s,a){const t={...this.draft.targets??this.th.values.targets},r=Number(s);if(s.trim()===""||r===a)delete t[e];else if(Number.isInteger(r)&&r>=1)t[e]=r;else return;this.set("targets",t)}render(){const e=g("settingsTitle");if(this.error&&!this.th)return i`<sw-card heading=${e}><sw-state-panel compact state="error" heading=${e} hint=${this.error} data-rps-error></sw-state-panel></sw-card>`;if(!this.th)return i`<sw-card heading=${e}><sw-state-panel compact state="loading" heading=${g("loading")}></sw-state-panel></sw-card>`;const s={...this.th.values,...this.draft},a=s.excluded??[],t=s.targets??{},r=Object.keys(t).length,l=this.ruleDraft?.rule==="users"&&!(this.ruleDraft.user_ids??[]).length;return i`<sw-card heading=${e} subheading=${g("sub")} data-rps-settings>
      <div class="top"><sw-toggle data-rps-enabled .checked=${s.enabled} label=${g("enabled")} @change=${o=>this.set("enabled",o.detail.checked)}></sw-toggle></div>
      <div class="ths">
        ${gs.map(o=>{const h=this.th.ranges[o];return i`<sw-field label=${g(o)}><input class="ltr" data-rps-field=${o} type="number" inputmode="numeric" step="1" min=${h.min} max=${h.max} .value=${String(s[o])}
            @input=${_=>{const m=Number(_.target.value);Number.isInteger(m)&&m>=h.min&&m<=h.max&&this.set(o,m)}} /></sw-field>`})}
      </div>
      <div class="cert" data-rps-cert>
        <sw-toggle data-rps-cert-auto .checked=${s.cert_auto} label=${g("certAuto")} @change=${o=>this.set("cert_auto",o.detail.checked)}></sw-toggle>
        <sw-field label=${g("certSite")}><input type="text" maxlength="80" data-rps-cert-site placeholder=${g("certSiteHint")} .value=${s.cert_site_name??""}
          @input=${o=>this.set("cert_site_name",o.target.value)} /></sw-field>
      </div>
      ${this.th.cameras.length?i`
        <details data-rps-excluded ?open=${this.excOpen} @toggle=${o=>this.excOpen=o.target.open}>
          <summary>${g("excludedCams")}${a.length?i` <span class="n">(${a.length})</span>`:d}</summary>
          ${this.excOpen?i`<div class="list">${this.th.cameras.map(o=>this.chip(a.includes(o.id),o.name,`exclude:${o.id}`,()=>this.set("excluded",a.includes(o.id)?a.filter(h=>h!==o.id):[...a,o.id])))}</div>`:d}
        </details>
        <details data-rps-targets ?open=${this.tgtOpen} @toggle=${o=>this.tgtOpen=o.target.open}>
          <summary>${g("targets")}${r?i` <span class="n">(${r})</span>`:d}</summary>
          ${this.tgtOpen?i`<div class="tgts">${this.th.cameras.filter(o=>!a.includes(o.id)).map(o=>i`<sw-field label=${o.name}><input class="ltr" type="number" inputmode="numeric" step="1"
            min=${this.th.ranges.required_days.min} max=${this.th.ranges.required_days.max} data-rps-target=${o.id} placeholder=${g("targetDefault",{n:s.required_days})}
            .value=${t[o.id]?String(t[o.id]):""} @change=${h=>this.setTarget(o.id,h.target.value,s.required_days)} /></sw-field>`)}</div>`:d}
        </details>`:d}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rps-save ?disabled=${this.busy||!this.dirty||l} @click=${()=>this.save()}>${g("save")}</sw-button>
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-rps-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};b.styles=I`
    :host {
      display: block;
    }
    .top {
      margin-block-end: var(--sw-s-3);
    }
    .ths {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 3.5)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    input,
    select {
      inline-size: 100%;
      box-sizing: border-box;
    }
    /* RECORDING-CERT-2650: the monthly certificate - automatic on the 1st, and the site name it prints */
    .cert {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 7)), 1fr));
      align-items: end;
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .chk {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-touch);
      max-inline-size: 100%;
      padding: 0 var(--sw-s-3);
      border: thin solid var(--sw-border);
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
    .chk span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chk:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    details {
      display: block;
      min-inline-size: 0;
      max-inline-size: 100%;
      margin-block-start: var(--sw-s-3);
    }
    details summary {
      cursor: pointer;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      min-block-size: var(--sw-touch);
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
    }
    details summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    details .list {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-1h);
    }
    details .tgts {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(var(--sw-s-10) * 3.5)), 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
      margin-block-start: var(--sw-s-1h);
    }
    .rcp {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-1h) var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .rcp sw-field {
      min-inline-size: calc(var(--sw-s-10) * 4.5);
    }
    .n {
      color: var(--sw-accent);
    }
    .actions {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    ${Q}
    :host([data-skin='bubble']) .chk,
    :host([data-skin='bubble']) input,
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) details summary {
      min-block-size: var(--sw-touch-desktop);
    }
  `;O([p()],b.prototype,"th",2);O([p()],b.prototype,"draft",2);O([p()],b.prototype,"error",2);O([p()],b.prototype,"busy",2);O([p()],b.prototype,"msg",2);O([p()],b.prototype,"policy",2);O([p()],b.prototype,"users",2);O([p()],b.prototype,"ruleDraft",2);O([p()],b.prototype,"excOpen",2);O([p()],b.prototype,"tgtOpen",2);b=O([F("recording-proof-settings")],b);var vs=Object.defineProperty,bs=Object.getOwnPropertyDescriptor,$=(e,s,a,t)=>{for(var r=t>1?void 0:t?bs(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(r=(t?o(s,a,r):o(r))||r);return t&&r&&vs(s,a,r),r};const de=[{key:"offline_min",label:()=>n("ניתוק לפני אתחול"),unit:()=>n("דק׳")},{key:"verify_min",label:()=>n("המתנה לבדיקה אחרי אתחול"),unit:()=>n("דק׳")},{key:"attempts_per_day",label:()=>n("אתחולים למצלמה ב־24 שעות"),unit:()=>""},{key:"site_per_hour",label:()=>n("אתחולים באתר בשעה"),unit:()=>""}],ce=10;function pe(e){const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleString(Ee(),{dateStyle:"short",timeStyle:"short"})}let f=class extends j{constructor(){super(...arguments),this.st=null,this.noAccess=!1,this.loadError="",this.draft={},this.busy=!1,this.msg=null,this.excOpen=!1,this.events=[],this.nextBefore=null,this.histState="loading",this.histError="",this.moreBusy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.st=await Ae(),this.loadError=""}catch(e){e instanceof we&&e.status===403?this.noAccess=!0:this.loadError=x(e);return}this.loadHistory()}async loadHistory(){this.histState="loading";try{const e=await re({limit:ce});this.events=e.items,this.nextBefore=e.next_before,this.histState="ready"}catch(e){this.histError=x(e),this.histState="error"}}async more(){if(!(!this.nextBefore||this.moreBusy)){this.moreBusy=!0;try{const e=await re({limit:ce,before:this.nextBefore}),s=new Set(this.events.map(a=>a.id));this.events=[...this.events,...e.items.filter(a=>!s.has(a.id))],this.nextBefore=e.next_before}catch(e){this.msg={tone:"err",text:x(e)}}finally{this.moreBusy=!1}}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get values(){return this.st?{...this.st.values,...this.draft}:null}get dirty(){return Object.keys(this.draft).length>0}get invalid(){const e=this.st,s=this.values;return!e||!s?!0:de.some(a=>ie(s[a.key],e.ranges[a.key])!=="")||ne(s.quiet_enabled,s.quiet_start,s.quiet_end)!==""}async send(e,s){this.busy=!0,this.msg=null;try{return this.st=await Ve(e),this.msg={tone:"ok",text:s},!0}catch(a){return this.msg={tone:"err",text:x(a)},!1}finally{this.busy=!1}}async onSwitch(e){const s=te(e),a=this.st;if(!a||this.busy||s===a.values.enabled)return;if(!s){await this.send({enabled:!1},n("האתחול האוטומטי כובה · המערכת לא תשלח עוד פקודות")),this.loadHistory();return}if(this.invalid){this.msg={tone:"err",text:n("יש לתקן את הערכים המסומנים לפני ההפעלה")};return}const t=this.values;!await Xe({heading:n("להפעיל אתחול אוטומטי של מצלמות?"),body:i`<ul>${We(t,a.tickets.module_on,a.offline_now,a.limits.mass_handover_min).map(l=>i`<li>${l}</li>`)}</ul>`,confirmLabel:n("הפעל"),focusCancel:!0})||!this.st||await this.send({...oe(this.draft,this.st.values.excluded),enabled:!0,confirm:!0},n("האתחול האוטומטי פעיל"))&&(this.draft={})}async save(){!this.dirty||this.invalid||this.busy||this.st&&await this.send(oe(this.draft,this.st.values.excluded),n("נשמר"))&&(this.draft={})}renderNums(e,s,a){return i`<div class="nums" data-self-heal-numbers>
      ${de.map(t=>{const r=s.ranges[t.key],l=ie(e[t.key],r);return i`<sw-field label=${t.label()} unit=${t.unit()} hint=${l?"":n("{min} עד {max}",{min:r.min,max:r.max})}>
          <input type="number" inputmode="numeric" step="1" min=${r.min} max=${r.max} data-self-heal-field=${t.key} ?disabled=${a}
            aria-invalid=${l?"true":"false"} .value=${String(e[t.key])}
            @input=${o=>{const h=o.target.valueAsNumber;this.set(t.key,Number.isFinite(h)?h:Number.NaN)}} />
          ${l?i`<div class="field-error" data-self-heal-error=${t.key}>${l}</div>`:d}
        </sw-field>`})}
    </div>`}renderQuiet(e,s){const a=ne(e.quiet_enabled,e.quiet_start,e.quiet_end);return i`<div class="row" data-self-heal-quiet=${e.quiet_enabled?"on":"off"}>
      <div class="lbl">${n("שעות שקטות")}<span class="muted">${n("בשעות האלה לא מאתחלים; מצלמה שעדיין מנותקת תאותחל כשיסתיימו")}</span></div>
      <div class="end">
        ${e.quiet_enabled?i`<sw-field label=${n("מ־")} inline><input type="time" lang=${ae()} class="ltr" data-self-heal-quiet-start ?disabled=${s} .value=${e.quiet_start}
                @change=${t=>this.set("quiet_start",t.target.value)} /></sw-field>
              <sw-field label=${n("עד")} inline><input type="time" lang=${ae()} class="ltr" data-self-heal-quiet-end ?disabled=${s} .value=${e.quiet_end}
                @change=${t=>this.set("quiet_end",t.target.value)} /></sw-field>`:d}
        <sw-toggle size="sm" label=${n("שעות שקטות")} .labelHidden=${!0} data-self-heal-quiet-toggle .checked=${e.quiet_enabled} ?disabled=${s}
          @change=${t=>this.set("quiet_enabled",te(t))}></sw-toggle>
      </div>
      ${a?i`<div class="field-error wide" data-self-heal-error="quiet">${a}</div>`:d}
    </div>`}renderTicket(e,s,a){const t=s.tickets;if(!t.module_on)return i`<div class="row" data-self-heal-ticket="off"><div class="lbl">${n("קריאת שירות כשהאתחול לא עזר")}<span class="muted">${n("מודול הקריאות כבוי · תישלח התראה בלבד")}</span></div></div>`;const r=t.departments.some(o=>o.id===e.ticket_department_id),l=!e.ticket_department_id;return i`<div class="row" data-self-heal-ticket=${l?"none":"set"}>
      <div class="lbl">${n("קריאת שירות כשהאתחול לא עזר")}<span class="muted">${l?n("לא נבחרה מחלקה · תישלח התראה בלבד, בלי קריאה"):n("קריאה אחת למצלמה; אם כבר פתוחה קריאה על המצלמה, נוסף אליה עדכון")}</span></div>
      <div class="ctl">
        ${a&&!t.departments.length?i`<span class="hint" data-self-heal-department-ro>${l?n("ללא"):t.department_ok===!1?n("המחלקה שנבחרה לא פעילה"):n("נבחרה מחלקה")}</span>`:i`<sw-field label=${n("מחלקה")}><select data-self-heal-department ?disabled=${a}
              @change=${o=>{const h=o.target.value;this.set("ticket_department_id",h||null)}}>
              <option value="" ?selected=${l}>${n("ללא קריאה")}</option>
              ${t.departments.map(o=>i`<option value=${o.id} ?selected=${o.id===e.ticket_department_id}>${o.name}</option>`)}
              ${!l&&!r?i`<option value=${e.ticket_department_id??""} selected>${n("מחלקה שאינה פעילה")}</option>`:d}
            </select></sw-field>`}
      </div>
    </div>`}renderExcluded(e,s,a){if(!s.cameras.length)return d;const t=e.excluded;return i`<details class="exc" data-self-heal-excluded ?open=${this.excOpen} @toggle=${r=>this.excOpen=r.target.open}>
      <summary><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${n("מצלמות שלא יאותחלו אוטומטית")}${t.length?i` <span class="n">(${t.length})</span>`:d}</summary>
      ${this.excOpen?i`<div class="chips">${s.cameras.map(r=>{const l=t.includes(r.id);return i`<button type="button" class="chip" aria-pressed=${l?"true":"false"} ?disabled=${a||!r.supported} data-self-heal-exclude=${r.id}
              title=${r.supported?d:le("not_supported")}
              @click=${()=>this.set("excluded",l?t.filter(o=>o!==r.id):[...t,r.id])}>${r.name}</button>`})}</div>`:d}
    </details>`}renderNow(e){const s=e.cameras.filter(a=>a.state!=="none");return s.length?i`<ul class="now" data-self-heal-now>
      ${s.map(a=>i`<li class=${`chip-st ${Ke(a.state,a.hold_reason)}`} data-self-heal-cam=${a.id} data-state=${a.state}>
        <i class="dot" aria-hidden="true"></i><span class="nm">${a.name}</span>
        <span>${a.state==="escalated"?n("הועבר לטיפול"):a.state==="rebooting"?n("נשלח אתחול"):a.hold_reason?le(a.hold_reason):n("מנותקת")}</span>
      </li>`)}
    </ul>`:d}renderHistory(){const e=i`<div class="grouplabel" id="self-heal-history">${n("מה המערכת ניסתה לבד")}</div>`;return this.histState==="loading"?i`${e}<sw-state-panel compact bare state="loading" heading=${n("קורא את ההיסטוריה…")} data-self-heal-history="loading"></sw-state-panel>`:this.histState==="error"?i`${e}<sw-state-panel compact bare state="error" heading=${n("ההיסטוריה לא נקראה")} hint=${this.histError}
        .actionLabel=${n("נסה שוב")} @action=${()=>void this.loadHistory()} data-self-heal-history="error"></sw-state-panel>`:this.events.length?i`${e}<ol class="hist" aria-labelledby="self-heal-history" data-self-heal-history="ready">
        ${this.events.map(s=>{const a=Ge(s);return i`<li class=${`ev ${a.tone}`} data-self-heal-event=${s.kind}>
            <i class="dot" aria-hidden="true"></i>
            <time datetime=${s.at}>${pe(s.at)}</time>
            <span class="nm">${s.camera_name??s.camera_id}</span>
            <span class="what">${a.title}${a.detail?i`<span class="det"> · ${a.detail}</span>`:d}</span>
          </li>`})}
      </ol>
      ${this.nextBefore?i`<sw-button size="sm" variant="ghost" data-self-heal-more ?disabled=${this.moreBusy} @click=${()=>void this.more()}>${this.moreBusy?n("טוען…"):n("עוד")}</sw-button>`:d}`:i`${e}<sw-state-panel icon="refresh" compact bare state="empty" heading=${n("המערכת עוד לא ניסתה דבר לבד")}
        hint=${n("כאן יופיעו האתחולים האוטומטיים, ההמתנות והקריאות שנפתחו")} data-self-heal-history="empty"></sw-state-panel>`}render(){if(this.noAccess)return d;const e=n("מצלמה שנפלה חוזרת לבד"),s=this.st;if(!s)return this.loadError?i`<sw-card heading=${e}><sw-state-panel compact state="error" heading=${n("ההגדרה לא נקראה")} hint=${this.loadError} .actionLabel=${n("נסה שוב")}
            @action=${()=>{this.loadError="",this.load()}} data-self-heal-error></sw-state-panel></sw-card>`:i`<sw-card heading=${e}><sw-state-panel compact state="loading" heading=${n("קורא…")} data-self-heal-loading></sw-state-panel></sw-card>`;const a=this.values,t=!s.can_edit||this.busy,r=Qe(s.summary),l=Ye(s);return i`<sw-card heading=${e} data-self-heal data-enabled=${s.values.enabled?"true":"false"}>
      <div class="row main">
        <div class="lbl">${n("אתחול אוטומטי של מצלמה מנותקת")}
          <span class="muted" data-self-heal-status>${Je(s,pe)}</span>
          ${s.can_edit?d:i`<span class="muted" data-self-heal-readonly>${n("צפייה בלבד · שינוי דורש מנהל מערכת עם הרשאת אתחול מצלמות")}</span>`}
        </div>
        <sw-toggle controlled label=${n("אתחול אוטומטי של מצלמה מנותקת")} .labelHidden=${!0} data-self-heal-toggle .checked=${s.values.enabled}
          ?disabled=${!s.can_edit||this.busy} @change=${o=>void this.onSwitch(o)}></sw-toggle>
      </div>
      ${l.length?i`<ul class="notes" data-self-heal-recorders>${l.map(o=>i`<li data-self-heal-recorder=${o.id}><sw-icon name="warning" size=${13}></sw-icon>${o.text}</li>`)}</ul>`:d}
      ${r?i`<p class="hint sum" data-self-heal-summary>${r}</p>`:d}
      ${this.renderNow(s)}
      <div class="grouplabel">${n("מגבלות")}</div>
      ${this.renderNums(a,s,t)}
      ${this.renderQuiet(a,t)}
      ${this.renderTicket(a,s,t)}
      ${this.renderExcluded(a,s,t)}
      ${s.can_edit||this.msg?i`<div class="foot">
            ${s.can_edit?i`<sw-button size="sm" variant="primary" data-self-heal-save ?disabled=${this.busy||!this.dirty||this.invalid} @click=${()=>void this.save()}>${n("שמור")}</sw-button>`:d}
            ${this.dirty&&s.can_edit?i`<span class="hint" data-self-heal-dirty>${n("יש שינויים שלא נשמרו")}</span>`:d}
            ${this.msg?i`<span class=${`msg ${this.msg.tone==="muted"?"warn":this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-self-heal-msg=${this.msg.tone}>${this.msg.text}</span>`:d}
          </div>`:d}
      ${this.renderHistory()}
    </sw-card>`}};f.styles=[Ze,I`
      ${Te}
      .row.main {
        margin-block-end: var(--sw-s-2);
      }
      .row .ctl {
        inline-size: min(100%, 16rem);
      }
      .row .field-error.wide {
        flex-basis: 100%;
      }
      .row {
        flex-wrap: wrap;
      }
      .nums {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 12rem), 1fr));
        gap: var(--sw-s-2) var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
      }
      .nums input,
      .ctl select {
        inline-size: 100%;
        box-sizing: border-box;
      }
      .notes {
        margin: 0 0 var(--sw-s-2);
        padding: 0;
        list-style: none;
        display: grid;
        gap: var(--sw-s-1);
        font-size: var(--sw-fs-sm);
        color: var(--sw-warning-text);
      }
      .notes li {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1);
      }
      .sum {
        margin: 0 0 var(--sw-s-2);
      }
      .now,
      .hist {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: var(--sw-s-1);
        min-inline-size: 0;
      }
      .now {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
      }
      .chip-st,
      .ev {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        min-inline-size: 0;
      }
      .ev {
        padding-block: var(--sw-s-1);
        border-block-end: thin solid var(--sw-border);
      }
      .ev:last-child {
        border-block-end: 0;
      }
      .ev time {
        font-variant-numeric: tabular-nums;
        color: var(--sw-text-3, var(--sw-text-2));
        flex: none;
      }
      .nm {
        color: var(--sw-text);
        font-weight: var(--sw-fw-semibold);
      }
      .what {
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .det {
        color: var(--sw-text-2);
      }
      .dot {
        inline-size: var(--sw-s-2);
        block-size: var(--sw-s-2);
        border-radius: 50%;
        background: var(--sw-text-3, var(--sw-text-2));
        flex: none;
        align-self: center;
      }
      .ok .dot {
        background: var(--sw-success, var(--sw-live));
      }
      .warn .dot {
        background: var(--sw-warning, var(--sw-warning-text));
      }
      .err .dot {
        background: var(--sw-danger);
      }
      .ev.err .what,
      .chip-st.err {
        color: var(--sw-danger-text, var(--sw-danger));
      }
      .ev.ok,
      .ev.warn,
      .ev.err,
      .chip-st.ok,
      .chip-st.warn,
      .chip-st.err {
        background: none;
        font-size: var(--sw-fs-sm);
      }
      .ev.ok .what,
      .ev.warn .what {
        color: var(--sw-text-2);
      }
      details.exc {
        margin-block: var(--sw-s-2);
      }
      details.exc summary {
        cursor: pointer;
        list-style: none;
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-block-size: var(--sw-s-8);
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
      }
      details.exc summary::-webkit-details-marker {
        display: none;
      }
      details.exc summary:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      details.exc[open] .chev {
        transform: rotate(90deg);
      }
      .n {
        color: var(--sw-accent-text, var(--sw-accent));
      }
      .chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1);
        margin-block-start: var(--sw-s-1);
      }
      .chip {
        min-block-size: var(--sw-s-8);
        padding-inline: var(--sw-s-3);
        border: thin solid var(--sw-border);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        cursor: pointer;
      }
      .chip[aria-pressed='true'] {
        background: var(--sw-accent-soft, var(--sw-surface-3));
        border-color: var(--sw-accent);
        color: var(--sw-accent-text, var(--sw-accent));
      }
      .chip:disabled {
        opacity: var(--sw-disabled-opacity);
        cursor: not-allowed;
      }
      .chip:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      @media (pointer: coarse) {
        .chip,
        details.exc summary {
          min-block-size: var(--sw-check-touch);
        }
      }
      sw-button[data-self-heal-more] {
        margin-block-start: var(--sw-s-1);
      }
    `];$([p()],f.prototype,"st",2);$([p()],f.prototype,"noAccess",2);$([p()],f.prototype,"loadError",2);$([p()],f.prototype,"draft",2);$([p()],f.prototype,"busy",2);$([p()],f.prototype,"msg",2);$([p()],f.prototype,"excOpen",2);$([p()],f.prototype,"events",2);$([p()],f.prototype,"nextBefore",2);$([p()],f.prototype,"histState",2);$([p()],f.prototype,"histError",2);$([p()],f.prototype,"moreBusy",2);f=$([F("self-heal-panel")],f);const $s=8;async function ys(e=!1){return J()?U(`health/modules${e?"?fresh=1":""}`):(await X(async()=>{const{demoModuleHealth:s}=await import("./module-health-demo-BBXv8U7h.js");return{demoModuleHealth:s}},__vite__mapDeps([0]),import.meta.url)).demoModuleHealth()}const P=e=>e==="ok"||e==="warn"||e==="error"?e:"off";function he(e,s,a=$s){const t=Math.max(1,Math.ceil(e.length/a)),r=Math.min(Math.max(1,Math.floor(s)||1),t);return{rows:e.slice((r-1)*a,r*a),page:r,pages:t}}function xs(e){const s={error:0,warn:1,ok:2,off:3};return e.map((a,t)=>({m:a,i:t})).sort((a,t)=>s[P(a.m.status)]-s[P(t.m.status)]||a.i-t.i).map(a=>a.m)}function ks(e){const s={ok:0,warn:0,error:0,off:0};for(const a of e)s[P(a.status)]+=1;return s}function _s(e,s=6){const a=e.filter(r=>typeof r.ms=="number").sort((r,l)=>l.ms-r.ms).slice(0,s),t=a[0]?.ms||1;return a.map(r=>({id:r.id,group:r.group,ms:r.ms,pct:Math.max(2,Math.round(r.ms/t*100))}))}const zs={ms:"{n} ms",s:"{n} s",min:"{n} min"};function Ss(e,s=zs){if(typeof e!="number"||!Number.isFinite(e)||e<0)return"—";const a=(r,l)=>r.replace("{n}",l);if(e<1e3)return a(s.ms,String(Math.round(e)));if(e<6e4)return a(s.s,(e/1e3).toFixed(1));const t=Math.round(e/1e3);return a(s.min,`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`)}function Os(e){const[s,...a]=e,t=a.map(l=>l.ready_ms).filter(l=>typeof l=="number").sort((l,o)=>l-o);if(!s||typeof s.ready_ms!="number"||t.length<2)return null;const r=t.length%2?t[(t.length-1)/2]:(t[t.length/2-1]+t[t.length/2])/2;return Math.round(s.ready_ms-r)}const Z={title:"בריאות לפי מודול",subtitle:"מה עובד, מה כבוי ומה דורש בדיקה בכל מודול, מתי עלה, וכמה זמן לקחה העלייה",refresh:"בדוק עכשיו",checking:"בודק…",loading:"טוען…",loadFailed:"מצב המודולים לא נטען",retry:"נסו שוב",forbidden:"רק מי שמורשה לנהל את הגדרות המערכת יכול לראות את מצב המודולים.",countOk:"{n} תקינים",countWarn:"{n} לתשומת לב",countError:"{n} בתקלה",countOff:"{n} כבויים",m_core:"שרת ומסד נתונים",m_video:"וידאו והקלטות",m_events:"אירועים",m_home:"חיבור למערכת הבית",m_access:"בקרת כניסה",m_notifications:"התראות",m_energy:"מוני חשמל ומים",m_generator:"גנרטור",m_elevators:"מעליות",m_temperature:"טמפרטורה",m_tickets:"קריאות שירות",m_transit:"תחבורה ציבורית",m_scenarios:"תרחישים",m_notices:"לוח מודעות",activeSince:"פעיל מאז {when}",seenSince:"נראה פעיל מאז {when}",offLine:"כבוי",switchedOff:"המודול כבוי בהגדרות",noChecks:"אין בדיקות נפרדות למודול הזה",checksN:"{n} בדיקות",workersN:"{running} מתוך {n} תהליכים פועלים",open:"פירוט",back:"חזרה לכל המודולים",checksTitle:"בדיקות",workersTitle:"תהליכי רקע",wRunning:"פועל",wStopped:"נעצר",wIdle:"לא הופעל",wSince:"מאז {when}",w_exports:"ייצוא קטעים",w_thumbnails:"תמונות ממוזערות",w_recorder_health:"בדיקת מקליטים",w_camera_sources:"מקורות וידאו ידניים",w_alert_stream:"קליטת התראות מה־NVR",w_ha_sync:"סנכרון מצבים",w_entry_feed:"עדכוני מרכז הכניסה",w_access_grants:"הרשאות כניסה חיצוניות",w_door_windows:"חלונות זמן לדלתות",w_call_log:"יומן שיחות",w_alert_feed:"התראות WisKey",w_push:"התראות לטלפון",w_energy_sampler:"קריאת מוני חשמל",w_water_sampler:"קריאת מוני מים",w_generator:"מעקב גנרטור",w_elevators:"מעקב מעליות",w_temperature:"מעקב טמפרטורה",w_transit:"זמני תחבורה",w_scenarios:"מנוע תרחישים",w_self_heal:"אתחול אוטומטי של מצלמות",bootTitle:"זמני עלייה",bootSubtitle:"מה נטען עכשיו, מה הכי איטי, והשוואה לעליות הקודמות",readyIn:"המערכת ענתה אחרי {ms}",notReady:"העלייה עוד לא הסתיימה",startedAt:"עלתה ב־{when}",loadingNow:"נטען עכשיו",nothingLoading:"הכל נטען",runningFor:"רץ כבר {ms}",slowest:"הכי איטי בעלייה הזו",history:"עליות קודמות",historyNone:"אין עדיין עליות שמורות",historyRow:"{when} · ענתה אחרי {ms}",historySlow:"הכי איטי: {phase} ({ms})",slowerThanUsual:"איטית מהרגיל ב־{ms}",fasterThanUsual:"מהירה מהרגיל ב־{ms}",asUsual:"כרגיל",uMs:"{n} מילישניות",uS:"{n} שנ׳",uMin:"{n} דק׳",gStart:"עלייה",gBackground:"ברקע",p_migrations:"עדכון מבנה הנתונים",p_repairs:"בדיקות ותיקונים חד־פעמיים",p_connections:"טעינת חיבורים וסודות",p_routes:"טעינת ממשק השרת",p_workers:"הפעלת תהליכי הרקע",p_discovery:"גילוי מצלמות ראשון",p_warmup:"חימום המסכים הראשונים","p_warmup.routes":"חימום: ממשק השרת","p_warmup.imports":"חימום: רכיבים","p_warmup.settings":"חימום: הגדרות","p_warmup.devices":"חימום: עץ ההתקנים","p_warmup.catalog":"חימום: מצלמות ומפות",haTitle:"רכיבים במערכת הבית שאנחנו תלויים בהם",haSubtitle:"קריאה בלבד: האם כל רכיב פעיל, כמה זמן לקח לו לעלות, ומתי ראינו אותו פעיל. שום דבר לא משתנה שם.",haNotConfigured:"החיבור למערכת הבית לא מוגדר בשרת הזה.",haUnreachable:"לא הצלחנו לקרוא את מצב הרכיבים ממערכת הבית. ננסה שוב בבדיקה הבאה.",haChecked:"נבדק ב־{when}",haRequired:"חובה",haEntries:"{loaded} מתוך {n} חיבורים פעילים",haSetup:"עלה תוך {s} שנ׳",haSeen:"נראה פעיל מאז {when}",haSeenNote:'מערכת הבית לא מדווחת מתי רכיב עלה; "נראה פעיל מאז" הוא הרגע שבו המערכת שלנו ראתה אותו פעיל לראשונה.',c_smplwise_bridge:"גשר Arx",c_hikvision_intercom:"WisKey (עמדות כניסה)",c_hikvision_next:"Hikvision (אירועי מצלמות)",c_hikvision:"Hikvision",c_onvif:"ONVIF (מצלמות של יצרנים אחרים)",c_mobile_app:"אפליקציית הטלפון",c_music_assistant:"מוזיקה והכרזות",s_loaded:"פעיל",s_not_installed:"לא מותקן",s_setup_retry:"מנסה לעלות שוב",s_setup_in_progress:"עולה",s_setup_error:"נכשל בעלייה",s_migration_error:"נכשל בעדכון",s_not_loaded:"לא נטען",s_failed_unload:"נכשל בכיבוי",s_unload_in_progress:"נכבה"},ve=De("en","i18n/module-health","en");Ne("i18n/module-health",{he:Z,en:ve});const c=(e,s)=>Pe((Me(["en"])==="en"?ve[e]:void 0)??Z[e],s);function E(e,s){const a=`${e}${s}`;return a in Z?c(a):s}var Hs=Object.defineProperty,Ts=Object.getOwnPropertyDescriptor,C=(e,s,a,t)=>{for(var r=t>1?void 0:t?Ts(s,a):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(r=(t?o(s,a,r):o(r))||r);return t&&r&&Hs(s,a,r),r};const M=e=>e?Ce(new Date(e)):"—",R=e=>Ss(e,{ms:c("uMs"),s:c("uS"),min:c("uMin")}),Es={running:"live",stopped:"offline",idle:"neutral"},Ds=e=>c(e==="running"?"wRunning":e==="stopped"?"wStopped":"wIdle"),Ns=5;let D=class extends j{constructor(){super(...arguments),this.skin=new A(this),this.doc=null,this.busy=!1,this.error="",this.page=1,this.histPage=1,this.open=null}connectedCallback(){super.connectedCallback(),this.doc||this.load()}async load(e=!1){if(!this.busy){this.busy=!0,this.error="";try{this.doc=await ys(e)}catch(s){this.error=s instanceof we&&s.status===403?c("forbidden"):x(s)}finally{this.busy=!1}}}renderTile(e){const s=P(e.status),a=e.workers.filter(l=>l.state==="running").length,t=s==="off"?e.on===!1?c("switchedOff"):c("offLine"):e.active_since?c(e.since_kind==="seen"?"seenSince":"activeSince",{when:M(e.active_since)}):"",r=[e.checks.length?c("checksN",{n:e.checks.length}):"",e.workers.length?c("workersN",{running:a,n:e.workers.length}):""].filter(Boolean);return i`<button class="tile" data-status=${s} data-module-tile=${e.id} aria-label=${`${E("m_",e.id)} · ${B[s]}`} @click=${()=>{this.open=e.id}}>
      <div class="hh"><span>${E("m_",e.id)}</span><sw-badge kind=${L[s]} label=${B[s]}></sw-badge></div>
      <div class="meta" data-module-since>${t}</div>
      ${r.length?i`<div class="meta">${r.join(" · ")}</div>`:d}
    </button>`}renderModules(e){const s=ks(e.modules),a=this.open?e.modules.find(l=>l.id===this.open):void 0,t=i`<div class="strip" data-module-counts>
      ${s.error?i`<sw-badge kind="offline" label=${c("countError",{n:s.error})}></sw-badge>`:d}
      ${s.warn?i`<sw-badge kind="stale" label=${c("countWarn",{n:s.warn})}></sw-badge>`:d}
      <sw-badge kind="live" label=${c("countOk",{n:s.ok})}></sw-badge>
      ${s.off?i`<sw-badge kind="neutral" label=${c("countOff",{n:s.off})}></sw-badge>`:d}
      <span class="grow"></span>
      <sw-button size="sm" icon="refresh" data-module-refresh ?disabled=${this.busy} @click=${()=>void this.load(!0)}>${this.busy?c("checking"):c("refresh")}</sw-button>
    </div>`;if(a)return i`${t}${this.renderModule(a)}`;const r=he(xs(e.modules),this.page);return i`${t}
      <div class="grid" data-module-grid data-page=${r.page}>${r.rows.map(l=>this.renderTile(l))}</div>
      ${r.pages>1?i`<div class="foot"><sw-pager data-module-pager .page=${r.page} .pages=${r.pages} @page-change=${l=>{this.page=l.detail.page}}></sw-pager></div>`:d}`}renderModule(e){const s=P(e.status);return i`<div data-module-page=${e.id}>
      <div class="head">
        <sw-button size="sm" variant="ghost" data-module-back @click=${()=>{this.open=null}}>${c("back")}</sw-button>
        <strong>${E("m_",e.id)}</strong><sw-badge kind=${L[s]} label=${B[s]}></sw-badge>
        ${e.active_since&&s!=="off"?i`<span class="muted">${c(e.since_kind==="seen"?"seenSince":"activeSince",{when:M(e.active_since)})}</span>`:d}
        ${e.on===!1?i`<span class="muted">${c("switchedOff")}</span>`:d}
      </div>
      <h4>${c("checksTitle")}</h4>
      ${e.checks.length?i`<ul class="rows">${e.checks.map(a=>i`<li class="row" data-module-check=${a.id}><span class="name">${a.label}</span><sw-badge kind=${L[P(a.status)]} label=${B[P(a.status)]}></sw-badge>${a.detail?i`<span class="detail">${a.detail}</span>`:d}</li>`)}</ul>`:i`<div class="muted">${c("noChecks")}</div>`}
      ${e.workers.length?i`<h4>${c("workersTitle")}</h4>
        <ul class="rows">${e.workers.map(a=>i`<li class="row" data-module-worker=${a.id} data-state=${a.state}><span class="name">${E("w_",a.id)}</span><sw-badge kind=${Es[a.state]??"neutral"} label=${Ds(a.state)}></sw-badge>${a.since?i`<span class="meta">${c("wSince",{when:M(a.since)})}</span>`:d}</li>`)}</ul>`:d}
    </div>`}renderBoot(e){const s=e.boot,a=Os(s.history),t=he(s.history,this.histPage,Ns);return i`<sw-card heading=${c("bootTitle")} subheading=${c("bootSubtitle")} data-boot>
      <div class="kpis">
        <span class="kpi" data-boot-ready>${s.ready_ms!=null?c("readyIn",{ms:R(s.ready_ms)}):c("notReady")}</span>
        ${a!=null&&s.ready_ms!=null?i`<span class="delta muted" data-boot-delta data-dir=${Math.abs(a)<250?"same":a>0?"slower":"faster"}>${Math.abs(a)<250?c("asUsual"):c(a>0?"slowerThanUsual":"fasterThanUsual",{ms:R(Math.abs(a))})}</span>`:d}
        <span class="muted">${c("startedAt",{when:M(s.started_at)})}</span>
      </div>
      <div class="two">
        <div>
          <h4>${c("loadingNow")}</h4>
          ${s.loading.length?i`<ul class="rows">${s.loading.map(r=>i`<li class="row" data-boot-loading=${r.id}><span class="name">${E("p_",r.id)}</span><span class="tag">${r.group==="background"?c("gBackground"):c("gStart")}</span><span class="meta">${c("runningFor",{ms:R(r.running_ms)})}</span></li>`)}</ul>`:i`<div class="muted" data-boot-loading-none>${c("nothingLoading")}</div>`}
          <h4>${c("slowest")}</h4>
          ${_s(s.phases).map(r=>i`<div class="bar" data-boot-phase=${r.id} data-group=${r.group}><span>${E("p_",r.id)}</span><span class="num">${R(r.ms)}</span><span class="track"><i style=${`--p:${r.pct}%`}></i></span></div>`)}
        </div>
        <div>
          <h4>${c("history")}</h4>
          ${s.history.length?i`<ul class="rows">${t.rows.map(r=>i`<li class="row" data-boot-history=${r.at}><span class="name">${c("historyRow",{when:M(r.at),ms:R(r.ready_ms)})}</span>${r.slowest?i`<span class="detail">${c("historySlow",{phase:E("p_",r.slowest.id),ms:R(r.slowest.ms)})}</span>`:d}</li>`)}</ul>
            ${t.pages>1?i`<div class="foot"><sw-pager data-boot-history-pager .page=${t.page} .pages=${t.pages} @page-change=${r=>{this.histPage=r.detail.page}}></sw-pager></div>`:d}`:i`<div class="muted">${c("historyNone")}</div>`}
        </div>
      </div>
    </sw-card>`}renderHa(e){const s=e.ha,a=s.available?i`<ul class="rows" data-ha-components="ok">${s.components.map(t=>{const r=P(t.status);return i`<li class="row" data-ha-component=${t.domain} data-state=${t.state}>
          <span class="name">${E("c_",t.domain)}</span>${t.required?i`<span class="tag">${c("haRequired")}</span>`:d}
          <sw-badge kind=${L[r]} label=${E("s_",t.state)}></sw-badge>
          <span class="detail">${[t.entries?c("haEntries",{loaded:t.loaded,n:t.entries}):"",t.setup_s!=null?c("haSetup",{s:t.setup_s.toFixed(1)}):"",t.seen_up_since?c("haSeen",{when:M(t.seen_up_since)}):""].filter(Boolean).join(" · ")}</span>
        </li>`})}</ul>`:i`<div class="muted" data-ha-components=${s.reason??"unavailable"}>${s.reason==="not_configured"?c("haNotConfigured"):c("haUnreachable")}</div>`;return i`<sw-card heading=${c("haTitle")} subheading=${c("haSubtitle")} data-ha-card>
      ${a}
      <div class="meta" style="margin-block-start:var(--sw-s-2)">${s.checked_at?`${c("haChecked",{when:M(s.checked_at)})} · `:""}${c("haSeenNote")}</div>
    </sw-card>`}render(){const e=this.doc;return e?i`<sw-card heading=${c("title")} subheading=${c("subtitle")} data-module-health>
        ${this.renderModules(e)}
        ${this.error?i`<div class="err" role="alert" data-module-error>${this.error}</div>`:d}
      </sw-card>
      ${this.renderBoot(e)}
      ${this.renderHa(e)}`:i`<sw-card heading=${c("title")} subheading=${c("subtitle")} data-module-health>${this.error?i`<sw-state-panel compact state="error" heading=${c("loadFailed")} hint=${this.error} actionLabel=${c("retry")} @action=${()=>void this.load(!0)}></sw-state-panel>`:i`<sw-state-panel compact state="loading" heading=${c("loading")}></sw-state-panel>`}</sw-card>`}};D.styles=I`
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
  `;C([p()],D.prototype,"doc",2);C([p()],D.prototype,"busy",2);C([p()],D.prototype,"error",2);C([p()],D.prototype,"page",2);C([p()],D.prototype,"histPage",2);C([p()],D.prototype,"open",2);D=C([F("module-health-panel")],D);function Ps(e){const s=e.report;if(!s)return i`<div class="sections"><sw-card heading=${u("בריאות המערכת")}>${e.loadFailed.health&&!e.reportBusy?i`<sw-state-panel compact state="error" heading=${u("דוח הבריאות לא נטען")} hint=${e.loadFailed.health} actionLabel=${u("נסו שוב")} @action=${()=>void e.loadReport(!0)}></sw-state-panel>`:i`<sw-state-panel compact state="loading" heading=${e.reportBusy?u("בודק…"):u("טוען…")}></sw-state-panel>`}</sw-card>${e.loadFailed.health?ue(e):d}</div>`;const a=fe(new Date(s.checked_at),{seconds:!0});return i`<div class="sections">
    <sw-card heading=${u("בריאות המערכת")} subheading=${u("מצב נפרד לכל רכיב, לא נורה אחת")}>
      <div class="hsum"><sw-badge kind=${L[s.status]} label=${s.status==="ok"?u("הכל תקין"):s.status==="warn"?u("יש מה לבדוק"):u("יש תקלה")}></sw-badge><span>${u("גרסה")} <span class="ltr">${s.version}</span> ${u("· פעיל {fmtUptime} · נבדק",{fmtUptime:qe(s.uptime_s)})} <span class="ltr" data-health-checked>${a}</span></span><span class="grow"></span><sw-button size="sm" icon="refresh" ?disabled=${e.reportBusy} @click=${()=>e.loadReport(!0)}>${e.reportBusy?u("בודק…"):u("בדוק עכשיו")}</sw-button></div>
      ${s.installation&&!s.installation.supported?i`<div class="hcard error" role="alert" data-health-unsupported=${s.installation.reason??""}><div class="hh"><span>${u("התקנה לא נתמכת")}</span></div><div class="hd">${s.installation.message} ${s.installation.action}</div></div>`:d}
      <div class="hgrid">${s.checks.map(t=>i`<div class="hcard ${t.status}" data-health-card=${t.id}><div class="hh"><span>${t.label}</span><sw-badge kind=${L[t.status]} label=${B[t.status]}></sw-badge></div><div class="hd">${t.detail}</div>${qs(t)}${Ls(t)}${Ms(e,t)}</div>`)}</div>
      <div class="muted" style="margin-block-start:10px">${u('בדיקות המכשירים (NVR, go2rtc) נשמרות {probe_ttl_s} שניות; "בדוק עכשיו" מריץ אותן מחדש. זרמים זרים ב־go2rtc לעולם אינם נוגעים.',{probe_ttl_s:s.probe_ttl_s})}</div>
    </sw-card>
    ${be(e)}
    ${s.mode!=="ha_only"?i`<recorder-health-panel ?manage=${e.canEdit}></recorder-health-panel>`:d}
    ${s.mode!=="ha_only"&&e.canEdit?i`<camera-image-health-settings></camera-image-health-settings>`:d}
    ${s.mode!=="ha_only"&&e.canEdit?i`<recording-proof-settings></recording-proof-settings>`:d}
    ${s.mode!=="ha_only"?i`<self-heal-panel></self-heal-panel>`:d}
    ${ue(e)}
  </div>`}function be(e){return e.canEdit||!J()?i`<module-health-panel></module-health-panel>`:d}function ue(e){return e.canEdit?i`<health-log-export></health-log-export>`:d}function Ms(e,s){return s.id!=="events_ingest"||s.meta.push_help!==!0?d:i`<button type="button" class="linkbtn" data-health-push-help aria-haspopup="dialog" @click=${()=>e.openPushHelp(ge(s.meta))}>${u("איך מגדירים?")}</button>${e.pushHelpFailed?Y():d}`}function Cs(e,s){const a=e.report?.checks.find(r=>r.id==="events_ingest"),t=a?ge(a.meta):null;return t&&t.id===s?t.name:""}function Rs(e){const s=e.pushHelpTarget;if(e.pushHelpOpen)return i`<recorder-push-help open recorder-id=${s?.id??d} name=${s?s.name||Cs(e,s.id):""} data-health-push-help-for=${s?.id??""}
      @close=${()=>{e.pushHelpOpen=!1,e.pushHelpTarget=null}}></recorder-push-help>`;const a=e.report?.checks.some(t=>t.id==="events_ingest"&&t.meta.push_help===!0);return e.pushHelpFailed&&!a?Y():d}function Ls(e){if(e.id!=="ha_sync")return d;const s=o=>o&&typeof o=="object"&&!Array.isArray(o)?o:null,a=(o,h)=>typeof o[h]=="number"?o[h]:0,t=s(e.meta.delivery),r=s(e.meta.state_feed);if(!t&&!r)return d;const l=[];if(r){l.push(i`<li data-ha-feed-state>${u("עדכוני מצב: {overflows} לא נכנסו לתור · {resyncs} קריאות מחדש מלאות · {dropped} לא הגיעו למסכים פתוחים",{overflows:a(r,"state_overflows"),resyncs:a(r,"state_resyncs"),dropped:a(r,"dropped_frames")})}</li>`);const o=s(r.last_reconcile),h=o&&typeof o.at=="string"?fe(new Date(o.at)):"";l.push(o?typeof o.skipped=="string"?i`<li data-ha-feed-reconcile="skipped">${u("השוואת מצבים אחרונה ({at}): דולגה",{at:h})}</li>`:i`<li data-ha-feed-reconcile="done">${u("השוואת מצבים אחרונה ({at}): {read} נקראו · {repaired} תוקנו · {older} חדשים יותר נשמרו · {live} עודכנו בזמן אמת · {failed} לא נכתבו",{at:h,read:a(o,"read"),repaired:a(o,"repaired"),older:a(o,"older"),live:a(o,"live"),failed:a(o,"failed")})}</li>`:i`<li data-ha-feed-reconcile="none">${u("השוואת מצבים תקופתית: עוד לא רצה")}</li>`)}return t&&l.push(i`<li data-ha-feed-delivery>${u("התראות של כללים: {queued} נשלחו לתור · {waiting} ממתינות · {dropped} נזרקו כשהתור היה מלא · {skipped} דולגו כי התיישנו",{queued:a(t,"queued"),waiting:a(t,"waiting"),dropped:a(t,"dropped_full"),skipped:a(t,"skipped_old")})}</li>`),i`<ul class="hd" data-ha-feed-counters style="margin:calc(var(--sw-s-1) * 1.5) 0 0;padding-inline-start:calc(var(--sw-s-3) * 1.5)">${l}</ul>`}function qs(e){const s=e.id==="video_webrtc"?e.meta.main_not_webrtc??[]:[];return s.length?i`<ul class="hd" data-video-hints style="margin:6px 0 0;padding-inline-start:18px">${s.map(a=>i`<li data-video-hint=${a.camera_id}>${a.hint}</li>`)}</ul>`:d}function Bs(e){return J()?i`${Ps(e)}${Rs(e)}`:i`<div class="sections">
    <sw-card heading=${u("מצבים נפרדים, לא נורה אחת")}>${Re.map(s=>i`<div class="row"><span class="lbl">${s.name}<span class="muted">${s.detail}</span></span><sw-badge kind=${s.state}></sw-badge></div>`)}
      <div class="row"><span class="lbl">${u("הקלטה ב־NVR")}<span class="muted">${u("5/10 ערוצים מקליטים כרגע (לפי תצורה)")}</span></span><sw-badge kind="live"></sw-badge></div>
      <div class="row"><span class="lbl">${u("זרמים פעילים")}<span class="muted">${u("4 חיים · 1 ניגון · 0 יתומים")}</span></span><sw-badge kind="live"></sw-badge></div>
    </sw-card>
    ${be(e)}
    <sw-card heading=${u("תור עבודות")}>${Le.map(s=>i`<div class="row"><span class="lbl">${s.title}<span class="muted">${s.status}</span></span><span style="display:flex;align-items:center;gap:10px"><span class="bar ${s.status.startsWith("נכשל")?"fail":""}"><i style="--p:${s.progress}%"></i></span><span class="ltr">${s.progress}%</span></span></div>`)}</sw-card>
  </div>`}es.tabViews.health=Bs;
