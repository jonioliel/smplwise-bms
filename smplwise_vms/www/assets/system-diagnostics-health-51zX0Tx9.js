const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{b4 as U,J as He,b6 as Q,b3 as n,a_ as X,n as j,E as Te,o as p,a as I,K as F,z as k,A as d,b as i,aU as ge,pn as Y,pm as Ee,bA as ae,bJ as De,q as A,rx as ve,dD as Ne,c as be,ap as re,et as ie,u as Pe,N as Z,b0 as Me,b2 as Ce,a$ as Re,b1 as qe,fb as B,ry as R,g as $e,rz as Le,rA as ye,aj as ee,rB as ke,Q as xe,T as J}from"./index-quW4A4Qy.js";import{j as Be,k as ne,n as Ue,q as je,u as Ie}from"./frigate-BPM356N8.js";import{e as Ae}from"./nvr-push-setup-logic-DsRM1wih.js";import{_ as se}from"./sw-logo-art-PLtEZJxU.js";import{d as Fe,e as Ke,a as f}from"./camera-image-health-DAvvgyb_.js";import{a as Ve,s as We}from"./recording-proof-2Ndzsrdi.js";import{r as v}from"./recording-proof-BuSfcZmI.js";import{s as Ge,a as oe,n as le,q as de,b as Je,c as Qe,d as ce,h as pe,e as Xe,f as Ye,g as Ze,r as es,i as ss}from"./self-heal-logic-B3jklDtL.js";import{c as ts}from"./confirm-dialog-CjXj-M4o.js";import{s as as}from"./settings-CF_N9cGd.js";import"./health-log-export-C8RlTQJj.js";import"./sw-pager-B3LOY2zA.js";import{n as rs,e as is}from"./catalog-CFpFfbn-.js";import{t as u}from"./system-a-I7d_brFW.js";import{S as ns}from"./system-diagnostics-CcgqLRi8.js";import"./recorder-reboot-logic-8oLffVTJ.js";import"./toast-controller-BPX0Tkjm.js";import"./live-logs-Cpaf6JGV.js";import"./static-LEgRnv2M.js";import"./read-back-eUMdqEI1.js";import"./ha-bridge-DWmhCklh.js";import"./long-lists-DylBGJgC.js";import"./skins-Clyjii79.js";import"./skin-control-BLX-cGOK.js";import"./bubble-chrome-E0fhNrC5.js";import"./system-b-WkQLmzW2.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-CwXAA-nC.js";import"./ha-sync-status-BN39UoTg.js";import"./plan-quality-CUSQovUX.js";import"./quality-mode-4GYIfFIj.js";import"./map-lI3Q6nJC.js";const os=()=>U("recorder-health"),ls=()=>He("recorder-health/check"),ds=()=>U("recorder-health/settings"),cs=e=>Q("recorder-health/settings",e);var ps=Object.defineProperty,hs=Object.getOwnPropertyDescriptor,_=(e,s,a,t)=>{for(var r=t>1?void 0:t?hs(s,a):s,o=e.length-1,l;o>=0;o--)(l=e[o])&&(r=(t?l(s,a,r):l(r))||r);return t&&r&&ps(s,a,r),r};const us={ok:"live",warn:"stale",error:"offline",unknown:"unknown",off:"neutral"},ms={ok:n("תקין"),warn:n("אזהרה"),error:n("תקלה"),unknown:n("לא ידוע"),off:""},ws=[{key:"offline_after_min",label:n("מקליט נחשב מנותק אחרי"),unit:n("דקות")},{key:"recording_gap_min",label:n("מצלמה לא מקליטה"),unit:n("דקות")},{key:"clock_drift_s",label:n("סטיית שעון"),unit:n("שניות")},{key:"latency_ms",label:n("תגובה איטית"),unit:n("מ״ש")},{key:"disk_fill_days",label:n("דיסק יתמלא בתוך"),unit:n("ימים")},{key:"cert_days",label:n("תעודה פגה בתוך"),unit:n("ימים")},{key:"recover_s",label:n("זמן עד סגירת התראה"),unit:n("שניות")},{key:"interval_s",label:n("בדיקה כל"),unit:n("שניות")}],V=e=>(e??[]).slice(0,2).map(s=>s.name).join(", ")+((e?.length??0)>2?` +${(e?.length??0)-2}`:"");let b=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.manage=!1,this.cards=null,this.frigate={},this.error="",this.busy=!1,this.th=null,this.draft={},this.saveMsg=null,this.pushHelp=null,this.pushHelpFailed=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await os();this.cards=e.recorders,this.loadFrigate(e.recorders),this.error="",this.manage&&e.can_manage&&!this.th&&(this.th=await ds())}catch(e){this.error=k(e)}}async loadFrigate(e){const s={};await Promise.all(e.filter(a=>a.vendor==="frigate"&&a.vendor_details).map(async a=>{const t=a.disks?.free_pct??null;s[a.id]=await Be(a.id,a.vendor_details,t).catch(()=>null)})),this.frigate=s}async check(){this.busy=!0;try{this.cards=(await ls()).recorders,this.loadFrigate(this.cards)}catch(e){this.error=k(e)}finally{this.busy=!1}}async save(){if(Object.keys(this.draft).length){this.busy=!0,this.saveMsg=null;try{this.th=await cs(this.draft),this.draft={},this.saveMsg={tone:"ok",text:n("נשמר")}}catch(e){this.saveMsg={tone:"err",text:k(e)}}finally{this.busy=!1}}}row(e,s,a,t){return!a||a.state==="off"?d:i`<div class="r" data-rh-row=${e}><span class="k">${s}</span><span class="v"><span>${t}</span><i class="dot" data-s=${a.state}></i></span></div>`}card(e){const s=e.api,a=s.degraded||s.down?String(s.text??""):"",t=s.state==="unknown"?n("טרם נבדק"):s.down?n("מנותק"):s.degraded?n("לא עונה"):s.state==="error"?String(s.text??n("אין תשובה")):n("{n} מ״ש",{n:s.latency_ms??"—"}),r=e.disks,o=r?.items?.find(Oe=>!["ok","formatting","unknown"].includes(Oe.state)),l=!r||r.state==="unknown"?n("לא ידוע"):o?o.state==="missing"?n("אין דיסק"):n("דיסק {ref}: {text}",{ref:o.ref,text:o.text}):r.alarms?.length?n("תקלת דיסק"):r.fill_days!=null&&r.state==="warn"?n("יתמלא בעוד {n} ימים",{n:r.fill_days}):r.full?n("מלא"):r.free_pct!=null?n("{n}% פנוי",{n:r.free_pct}):n("תקין"),h=e.recording,q=!h||h.state==="unknown"?n("לא ידוע"):h.exception?.length?n("תקלה: {names}",{names:V(h.exception)}):h.stopped?.length?n("לא מקליטות: {names}",{names:V(h.stopped)}):`${h.recording??0}/${h.watched??0}`,m=e.channels,E=!m||m.state==="unknown"?n("לא ידוע"):m.disconnected?.length?n("מנותקות: {names}",{names:V(m.disconnected)}):`${m.connected??0}/${m.total??0}`,O=e.clock,w=O?.drift_s==null?null:Math.round(O.drift_s),K=w==null?n("לא ידוע"):w===0?n("מדויק"):w>0?n("מקדים {n} שנ׳",{n:Math.abs(w)}):n("מאחר {n} שנ׳",{n:Math.abs(w)}),M=e.certificate,Se=!M||M.days_left==null?"":M.days_left<=0?n("פגה"):n("עוד {n} ימים",{n:M.days_left}),L=Ae(e);return i`<div class="card" data-rh-card=${e.id} data-status=${e.status}>
      <div class="hh"><span class="nm">${e.name}</span><sw-badge kind=${us[e.status]} label=${ms[e.status]}></sw-badge></div>
      ${this.row("api",n("חיבור"),s,t)}
      ${a?i`<div class="fix" data-rh-verdict role="note">${a}${s.since?i` · ${n("מאז {time}",{time:ge(new Date(s.since))})}`:d}</div>`:d}
      ${s.state==="error"&&s.action?i`<div class="fix" data-rh-fix role="note">${s.action}</div>`:d}
      ${this.row("disks",n("דיסקים"),r,l)}
      ${this.row("recording",n("הקלטה"),h,q)}
      ${this.row("channels",n("מצלמות"),m,E)}
      ${this.row("clock",n("שעון"),O,K)}
      ${M?this.row("certificate",n("תעודה"),M,Se):d}
      ${this.frigate[e.id]?this.frigateRows(this.frigate[e.id]):d}
      ${L?i`${this.row("events",n("קבלת התראות"),{state:L.state},L.text??n("בדחיפה בלבד"))}
        ${L.pushOnly?i`<div class="fix" data-rh-push-only role="note">${n("ה־NVR הזה לא עונה לבקשות מצב התראות; ההתראות מגיעות רק כשהמכשיר דוחף אותן. הגדירו בו את יעד הדחיפה שמוצג במסך החיבור.")}</div>`:d}
        ${L.pushOnly||e.events?.error==="push_silent"?i`<button type="button" class="linkbtn" data-rh-push-help=${e.id} aria-haspopup="dialog" @click=${()=>this.openPushHelp(e)}>${n("איך מגדירים?")}</button>${this.pushHelpFailed===e.id?Y():d}`:d}`:d}
    </div>`}openPushHelp(e){Ee().then(s=>{this.pushHelpFailed=s?"":e.id,s&&(this.pushHelp=e)})}frigateRows(e){const s=ae.frigate.health,a=e.detectors.length?e.detectors.map(o=>`${o.name}${o.inference_ms!=null?` · ${Math.round(o.inference_ms)} ${s.inference}`:""}${ne(o)?` · ${s.overloaded}`:""}`).join(", "):ae.frigate.summary.noDetectors,t=e.detectors.some(ne)?"warn":e.detectors.length?"ok":"unknown",r=Ue(e.storage);return i`${this.row("frigate-detectors",s.detectors,{state:t},a)}
      ${r?this.row("frigate-hours-left",s.storageLeft,{state:je(e.storage)},r):d}
      ${e.partial_coverage?i`<div class="r wrap" data-rh-row="frigate-partial"><span class="k">${s.partial}</span><span class="v"><i class="dot" data-s="warn"></i></span></div>`:d}
      ${e.cameras.length?i`<details class="fcams" data-rh-frigate-cameras open>
        <summary>${s.cameras} (${e.cameras.filter(o=>o.state==="ok").length}/${e.cameras.length})</summary>
        ${e.cameras.map(o=>i`<div class="r" data-rh-frigate-camera=${o.id} data-camera-state=${o.state}><span class="k nm2">${o.name}</span><span class="v"><span>${Ie(o)}${o.state==="ok"&&(o.reconnects_last_hour??0)>0?` · ${De(o.reconnects_last_hour??0,s.reconnects)}`:""}</span><i class="dot" data-s=${o.state==="ok"?(o.stalls_last_hour??0)>0?"warn":"ok":o.state==="off"?"unknown":"error"}></i></span></div>`)}
      </details>`:d}`}thresholds(){if(!this.manage||!this.th)return d;const e={...this.th.values,...this.draft},s=e.continuous_recorders??[],a=(this.cards??[]).filter(r=>r.detail_supported),t=(r,o)=>{this.draft={...this.draft,[r]:o},this.saveMsg=null};return i`<sw-card heading=${n("ספי התראה למקליטים")} data-rh-settings>
      ${a.length?i`<div class="cont" data-rh-continuous>
        <span class="cont-h">${n("הקלטה רציפה")}</span>
        ${a.map(r=>{const o=s.includes(r.id);return i`<button type="button" class="chk" data-rh-continuous-id=${r.id} aria-pressed=${o?"true":"false"}
            @click=${()=>t("continuous_recorders",o?s.filter(l=>l!==r.id):[...s,r.id])}><i class="box" aria-hidden="true">${o?"✓":""}</i><span>${r.name}</span></button>`})}
      </div>`:d}
      ${this.perCamera(a,e,t)}
      <div class="ths">
        ${ws.filter(r=>e[r.key]!==void 0).map(r=>{const o=this.th.ranges[r.key];return i`<sw-field label=${`${r.label} (${r.unit})`}><input class="ltr" data-rh-field=${r.key} type="number" inputmode="numeric" min=${o?.min??0} max=${o?.max??99999} .value=${String(e[r.key])}
            @input=${l=>{const h=Number(l.target.value);Number.isInteger(h)&&t(r.key,h)}} /></sw-field>`})}
      </div>
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rh-save ?disabled=${this.busy||!Object.keys(this.draft).length} @click=${()=>this.save()}>${n("שמירה")}</sw-button>
        ${this.saveMsg?i`<span class=${this.saveMsg.tone} data-rh-save-msg role="status">${this.saveMsg.text}</span>`:d}
      </div>
    </sw-card>`}perCamera(e,s,a){const t=new Set(e.map(m=>m.id)),r=(this.th?.cameras??[]).filter(m=>t.has(m.recorder_id));if(!r.length)return d;const o=s.camera_recording??{},l=s.continuous_recorders??[],h=r.filter(m=>o[m.id]).length,q=(m,E)=>{const O={...o};E==="continuous"||E==="events"?O[m]=E:delete O[m],a("camera_recording",O)};return i`<details class="percam" data-rh-cameras>
      <summary>${n("לפי מצלמה")}${h?i` <span class="n" data-rh-cameras-changed>(${h})</span>`:d}</summary>
      ${e.map(m=>{const E=r.filter(w=>w.recorder_id===m.id);if(!E.length)return d;const O=l.includes(m.id)?n("כמו המקליט (רציפה)"):n("כמו המקליט (לא רציפה)");return i`<div class="pc-h">${m.name}</div>
          <div class="pc-list">${E.map(w=>i`<label class="pc-row"><span>${w.name}</span>
            <select data-rh-camera-id=${w.id} aria-label=${w.name} .value=${o[w.id]??""} @change=${K=>q(w.id,K.target.value)}>
              <option value="" ?selected=${!o[w.id]}>${O}</option>
              <option value="continuous" ?selected=${o[w.id]==="continuous"}>${n("רציפה")}</option>
              <option value="events" ?selected=${o[w.id]==="events"}>${n("לא רציפה")}</option>
            </select></label>`)}</div>`})}
    </details>`}render(){return this.error&&!this.cards?i`<sw-card heading=${n("מקליטים")}><sw-state-panel compact state="error" heading=${n("המקליטים לא נבדקו")} hint=${this.error} actionLabel=${n("נסה שוב")} data-rh-error @action=${()=>this.load()}></sw-state-panel></sw-card>`:this.cards?this.cards.length?i`<sw-card heading=${n("מקליטים")} data-rh-panel data-state="ready">
        ${this.manage?i`<div class="bar"><sw-button size="sm" icon="refresh" data-rh-check ?disabled=${this.busy} @click=${()=>this.check()}>${n("בדוק עכשיו")}</sw-button></div>`:d}
        <div class="grid">${this.cards.map(e=>this.card(e))}</div>
        ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}
      </sw-card>
      ${this.thresholds()}
      ${this.pushHelp?i`<recorder-push-help open recorder-id=${this.pushHelp.id} name=${this.pushHelp.name} @close=${()=>this.pushHelp=null}></recorder-push-help>`:d}`:d:i`<sw-card heading=${n("מקליטים")}><sw-state-panel compact state="loading" heading=${n("קורא…")} data-rh-loading></sw-state-panel></sw-card>`}};b.styles=j`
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
    ${X}
  `;_([Te({type:Boolean})],b.prototype,"manage",2);_([p()],b.prototype,"cards",2);_([p()],b.prototype,"frigate",2);_([p()],b.prototype,"error",2);_([p()],b.prototype,"busy",2);_([p()],b.prototype,"th",2);_([p()],b.prototype,"draft",2);_([p()],b.prototype,"saveMsg",2);_([p()],b.prototype,"pushHelp",2);_([p()],b.prototype,"pushHelpFailed",2);b=_([A("recorder-health-panel")],b);var fs=Object.defineProperty,gs=Object.getOwnPropertyDescriptor,S=(e,s,a,t)=>{for(var r=t>1?void 0:t?gs(s,a):s,o=e.length-1,l;o>=0;o--)(l=e[o])&&(r=(t?l(s,a,r):l(r))||r);return t&&r&&fs(s,a,r),r};const vs=["interval_s","per_pass_max","dark_level","blur_min","freeze_diff","freeze_samples","shift_pct","shift_corr_min","confirm_samples","recover_s"],bs=new Set(["blur_min","freeze_diff","shift_corr_min"]),$s=[{key:"check_dark",label:"checkDark"},{key:"check_blur",label:"checkBlur"},{key:"check_freeze",label:"checkFreeze"},{key:"check_shift",label:"checkShift"}],W=["managers","scope","users"];let x=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.th=null,this.draft={},this.error="",this.busy=!1,this.msg=null,this.policy=null,this.users=[],this.ruleDraft=null,this.excOpen=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.th=await Fe(),this.error=""}catch(e){this.error=k(e);return}try{this.policy=await U(`notify/policies/${encodeURIComponent(this.th.source)}`);const{listUsers:e}=await se(async()=>{const{listUsers:s}=await import("./access-CDLBzZJN.js");return{listUsers:s}},__vite__mapDeps([0]),import.meta.url);this.users=(await e()).users.filter(s=>s.active).map(s=>({id:s.id,name:s.name||s.username}))}catch{this.policy=null}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get dirty(){return Object.keys(this.draft).length>0||this.ruleDraft!==null}async save(){if(!(!this.dirty||!this.th)){this.busy=!0,this.msg=null;try{Object.keys(this.draft).length&&(this.th=await Ke(this.draft),this.draft={}),this.ruleDraft&&this.policy&&(this.policy=await Q(`notify/policies/${encodeURIComponent(this.th.source)}`,{recipients:this.ruleDraft,base_revision:this.policy.revision}),this.ruleDraft=null),this.msg={tone:"ok",text:f("saved")}}catch(e){this.msg={tone:"err",text:k(e)}}finally{this.busy=!1}}}chip(e,s,a,t){return i`<button type="button" class="chk" data-cih-chip=${a} aria-pressed=${e?"true":"false"} @click=${t}><span>${s}</span></button>`}switch(e,s,a,t){return i`<button type="button" class="chk sw" role="switch" data-cih-switch=${a} aria-checked=${e?"true":"false"} aria-pressed=${e?"true":"false"} @click=${t}><i class="box" aria-hidden="true">${e?"✓":""}</i><span>${s}</span></button>`}recipients(){const e=this.policy;if(!e)return d;const s=this.ruleDraft??e.recipients,a=s.user_ids??[];return i`<div class="row" data-cih-recipients>
      <span class="k">${f("recipients")}</span>
      <select aria-label=${f("recipients")} data-cih-rule @change=${t=>{const r=t.target.value;this.ruleDraft=r==="users"?{rule:r,user_ids:a}:{rule:r},this.msg=null}}>${(W.includes(s.rule)?W:[...W,s.rule]).map(t=>i`<option value=${t} .selected=${s.rule===t}>${ve[t]}</option>`)}</select>
      ${s.rule==="users"?this.users.map(t=>this.chip(a.includes(t.id),t.name,`user:${t.id}`,()=>{this.ruleDraft={rule:"users",user_ids:a.includes(t.id)?a.filter(r=>r!==t.id):[...a,t.id]},this.msg=null})):d}
    </div>`}render(){if(this.error&&!this.th)return i`<sw-card heading=${f("settingsTitle")}><sw-state-panel compact state="error" heading=${f("settingsTitle")} hint=${this.error} data-cih-error></sw-state-panel></sw-card>`;if(!this.th)return i`<sw-card heading=${f("settingsTitle")}><sw-state-panel compact state="loading" heading=${f("loading")}></sw-state-panel></sw-card>`;const e={...this.th.values,...this.draft},s=e.excluded??[],a=this.ruleDraft?.rule==="users"&&!(this.ruleDraft.user_ids??[]).length;return i`<sw-card heading=${f("settingsTitle")} data-cih-settings>
      <div class="top">
        ${this.switch(e.enabled,f("enabled"),"enabled",()=>this.set("enabled",!e.enabled))}
        ${this.switch(e.passive_only,f("passiveOnly"),"passive",()=>this.set("passive_only",!e.passive_only))}
      </div>
      <div class="ths">
        ${vs.map(t=>{const r=this.th.ranges[t],o=bs.has(t);return i`<sw-field label=${f(t)}><input class="ltr" data-cih-field=${t} type="number" inputmode=${o?"decimal":"numeric"} step=${o?"any":"1"}
            min=${r?.min??0} max=${r?.max??99999} .value=${String(e[t])}
            @input=${l=>{const h=Number(l.target.value);Number.isFinite(h)&&(o||Number.isInteger(h))&&this.set(t,h)}} /></sw-field>`})}
      </div>
      <div class="row" data-cih-checks>
        <span class="k">${f("checks")}</span>
        ${$s.map(t=>this.chip(e[t.key],f(t.label),t.key,()=>this.set(t.key,!e[t.key])))}
      </div>
      ${this.th.cameras.length?i`<details class="exc" data-cih-excluded ?open=${this.excOpen} @toggle=${t=>this.excOpen=t.target.open}>
        <summary>${f("excludedCams")}${s.length?i` <span class="n">(${s.length})</span>`:d}</summary>
        ${this.excOpen?i`<div class="list">${this.th.cameras.map(t=>this.chip(s.includes(t.id),t.name,`exclude:${t.id}`,()=>this.set("excluded",s.includes(t.id)?s.filter(r=>r!==t.id):[...s,t.id])))}</div>`:d}
      </details>`:d}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-cih-save ?disabled=${this.busy||!this.dirty||a} @click=${()=>this.save()}>${f("save")}</sw-button>
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-cih-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};x.styles=j`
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
    ${X}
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

  `;S([p()],x.prototype,"th",2);S([p()],x.prototype,"draft",2);S([p()],x.prototype,"error",2);S([p()],x.prototype,"busy",2);S([p()],x.prototype,"msg",2);S([p()],x.prototype,"policy",2);S([p()],x.prototype,"users",2);S([p()],x.prototype,"ruleDraft",2);S([p()],x.prototype,"excOpen",2);x=S([A("camera-image-health-settings")],x);var ys=Object.defineProperty,ks=Object.getOwnPropertyDescriptor,z=(e,s,a,t)=>{for(var r=t>1?void 0:t?ks(s,a):s,o=e.length-1,l;o>=0;o--)(l=e[o])&&(r=(t?l(s,a,r):l(r))||r);return t&&r&&ys(s,a,r),r};const xs=["required_days","gap_min","check_hour"],G=["managers","scope","users"];let $=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.th=null,this.draft={},this.error="",this.busy=!1,this.msg=null,this.policy=null,this.users=[],this.ruleDraft=null,this.excOpen=!1,this.tgtOpen=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.th=await Ve(),this.error=""}catch(e){this.error=k(e);return}try{this.policy=await U(`notify/policies/${encodeURIComponent(this.th.source)}`);const{listUsers:e}=await se(async()=>{const{listUsers:s}=await import("./access-CDLBzZJN.js");return{listUsers:s}},__vite__mapDeps([0]),import.meta.url);this.users=(await e()).users.filter(s=>s.active).map(s=>({id:s.id,name:s.name||s.username}))}catch{this.policy=null}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get dirty(){return Object.keys(this.draft).length>0||this.ruleDraft!==null}async save(){if(!(!this.dirty||!this.th)){this.busy=!0,this.msg=null;try{Object.keys(this.draft).length&&(this.th=await We(this.draft),this.draft={}),this.ruleDraft&&this.policy&&(this.policy=await Q(`notify/policies/${encodeURIComponent(this.th.source)}`,{recipients:this.ruleDraft,base_revision:this.policy.revision}),this.ruleDraft=null),this.msg={tone:"ok",text:v("saved")}}catch(e){this.msg={tone:"err",text:k(e)}}finally{this.busy=!1}}}chip(e,s,a,t){return i`<button type="button" class="chk" data-rps-chip=${a} aria-pressed=${e?"true":"false"} @click=${t}><span>${s}</span></button>`}recipients(){const e=this.policy;if(!e)return d;const s=this.ruleDraft??e.recipients,a=s.user_ids??[];return i`<div class="rcp" data-rps-recipients>
      <sw-field label=${v("recipients")}><select data-rps-rule @change=${t=>{const r=t.target.value;this.ruleDraft=r==="users"?{rule:r,user_ids:a}:{rule:r},this.msg=null}}>${(G.includes(s.rule)?G:[...G,s.rule]).map(t=>i`<option value=${t} .selected=${s.rule===t}>${ve[t]}</option>`)}</select></sw-field>
      ${s.rule==="users"?this.users.map(t=>this.chip(a.includes(t.id),t.name,`user:${t.id}`,()=>{this.ruleDraft={rule:"users",user_ids:a.includes(t.id)?a.filter(r=>r!==t.id):[...a,t.id]},this.msg=null})):d}
    </div>`}setTarget(e,s,a){const t={...this.draft.targets??this.th.values.targets},r=Number(s);if(s.trim()===""||r===a)delete t[e];else if(Number.isInteger(r)&&r>=1)t[e]=r;else return;this.set("targets",t)}render(){const e=v("settingsTitle");if(this.error&&!this.th)return i`<sw-card heading=${e}><sw-state-panel compact state="error" heading=${e} hint=${this.error} data-rps-error></sw-state-panel></sw-card>`;if(!this.th)return i`<sw-card heading=${e}><sw-state-panel compact state="loading" heading=${v("loading")}></sw-state-panel></sw-card>`;const s={...this.th.values,...this.draft},a=s.excluded??[],t=s.targets??{},r=Object.keys(t).length,o=this.ruleDraft?.rule==="users"&&!(this.ruleDraft.user_ids??[]).length;return i`<sw-card heading=${e} subheading=${v("sub")} data-rps-settings>
      <div class="top"><sw-toggle data-rps-enabled .checked=${s.enabled} label=${v("enabled")} @change=${l=>this.set("enabled",l.detail.checked)}></sw-toggle></div>
      <div class="ths">
        ${xs.map(l=>{const h=this.th.ranges[l];return i`<sw-field label=${v(l)}><input class="ltr" data-rps-field=${l} type="number" inputmode="numeric" step="1" min=${h.min} max=${h.max} .value=${String(s[l])}
            @input=${q=>{const m=Number(q.target.value);Number.isInteger(m)&&m>=h.min&&m<=h.max&&this.set(l,m)}} /></sw-field>`})}
      </div>
      <div class="cert" data-rps-cert>
        <sw-toggle data-rps-cert-auto .checked=${s.cert_auto} label=${v("certAuto")} @change=${l=>this.set("cert_auto",l.detail.checked)}></sw-toggle>
        <sw-field label=${v("certSite")}><input type="text" maxlength="80" data-rps-cert-site placeholder=${v("certSiteHint")} .value=${s.cert_site_name??""}
          @input=${l=>this.set("cert_site_name",l.target.value)} /></sw-field>
      </div>
      ${this.th.cameras.length?i`
        <details data-rps-excluded ?open=${this.excOpen} @toggle=${l=>this.excOpen=l.target.open}>
          <summary>${v("excludedCams")}${a.length?i` <span class="n">(${a.length})</span>`:d}</summary>
          ${this.excOpen?i`<div class="list">${this.th.cameras.map(l=>this.chip(a.includes(l.id),l.name,`exclude:${l.id}`,()=>this.set("excluded",a.includes(l.id)?a.filter(h=>h!==l.id):[...a,l.id])))}</div>`:d}
        </details>
        <details data-rps-targets ?open=${this.tgtOpen} @toggle=${l=>this.tgtOpen=l.target.open}>
          <summary>${v("targets")}${r?i` <span class="n">(${r})</span>`:d}</summary>
          ${this.tgtOpen?i`<div class="tgts">${this.th.cameras.filter(l=>!a.includes(l.id)).map(l=>i`<sw-field label=${l.name}><input class="ltr" type="number" inputmode="numeric" step="1"
            min=${this.th.ranges.required_days.min} max=${this.th.ranges.required_days.max} data-rps-target=${l.id} placeholder=${v("targetDefault",{n:s.required_days})}
            .value=${t[l.id]?String(t[l.id]):""} @change=${h=>this.setTarget(l.id,h.target.value,s.required_days)} /></sw-field>`)}</div>`:d}
        </details>`:d}
      ${this.recipients()}
      <div class="actions">
        <sw-button size="sm" variant="primary" data-rps-save ?disabled=${this.busy||!this.dirty||o} @click=${()=>this.save()}>${v("save")}</sw-button>
        ${this.msg?i`<span class=${this.msg.tone} role="status" data-rps-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};$.styles=j`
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
    ${X}
    :host([data-skin='bubble']) .chk,
    :host([data-skin='bubble']) input,
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) details summary {
      min-block-size: var(--sw-touch-desktop);
    }
  `;z([p()],$.prototype,"th",2);z([p()],$.prototype,"draft",2);z([p()],$.prototype,"error",2);z([p()],$.prototype,"busy",2);z([p()],$.prototype,"msg",2);z([p()],$.prototype,"policy",2);z([p()],$.prototype,"users",2);z([p()],$.prototype,"ruleDraft",2);z([p()],$.prototype,"excOpen",2);z([p()],$.prototype,"tgtOpen",2);$=z([A("recording-proof-settings")],$);var _s=Object.defineProperty,zs=Object.getOwnPropertyDescriptor,y=(e,s,a,t)=>{for(var r=t>1?void 0:t?zs(s,a):s,o=e.length-1,l;o>=0;o--)(l=e[o])&&(r=(t?l(s,a,r):l(r))||r);return t&&r&&_s(s,a,r),r};const he=[{key:"offline_min",label:()=>n("ניתוק לפני אתחול"),unit:()=>n("דק׳")},{key:"verify_min",label:()=>n("המתנה לבדיקה אחרי אתחול"),unit:()=>n("דק׳")},{key:"attempts_per_day",label:()=>n("אתחולים למצלמה ב־24 שעות"),unit:()=>""},{key:"site_per_hour",label:()=>n("אתחולים באתר בשעה"),unit:()=>""}],ue=10;function me(e){const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleString(Pe(),{dateStyle:"short",timeStyle:"short"})}let g=class extends I{constructor(){super(...arguments),this.st=null,this.noAccess=!1,this.loadError="",this.draft={},this.busy=!1,this.msg=null,this.excOpen=!1,this.events=[],this.nextBefore=null,this.histState="loading",this.histError="",this.moreBusy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.st=await Ge(),this.loadError=""}catch(e){e instanceof be&&e.status===403?this.noAccess=!0:this.loadError=k(e);return}this.loadHistory()}async loadHistory(){this.histState="loading";try{const e=await oe({limit:ue});this.events=e.items,this.nextBefore=e.next_before,this.histState="ready"}catch(e){this.histError=k(e),this.histState="error"}}async more(){if(!(!this.nextBefore||this.moreBusy)){this.moreBusy=!0;try{const e=await oe({limit:ue,before:this.nextBefore}),s=new Set(this.events.map(a=>a.id));this.events=[...this.events,...e.items.filter(a=>!s.has(a.id))],this.nextBefore=e.next_before}catch(e){this.msg={tone:"err",text:k(e)}}finally{this.moreBusy=!1}}}set(e,s){this.draft={...this.draft,[e]:s},this.msg=null}get values(){return this.st?{...this.st.values,...this.draft}:null}get dirty(){return Object.keys(this.draft).length>0}get invalid(){const e=this.st,s=this.values;return!e||!s?!0:he.some(a=>le(s[a.key],e.ranges[a.key])!=="")||de(s.quiet_enabled,s.quiet_start,s.quiet_end)!==""}async send(e,s){this.busy=!0,this.msg=null;try{return this.st=await Je(e),this.msg={tone:"ok",text:s},!0}catch(a){return this.msg={tone:"err",text:k(a)},!1}finally{this.busy=!1}}async onSwitch(e){const s=re(e),a=this.st;if(!a||this.busy||s===a.values.enabled)return;if(!s){await this.send({enabled:!1},n("האתחול האוטומטי כובה · המערכת לא תשלח עוד פקודות")),this.loadHistory();return}if(this.invalid){this.msg={tone:"err",text:n("יש לתקן את הערכים המסומנים לפני ההפעלה")};return}const t=this.values;!await ts({heading:n("להפעיל אתחול אוטומטי של מצלמות?"),body:i`<ul>${Qe(t,a.tickets.module_on,a.offline_now,a.limits.mass_handover_min).map(o=>i`<li>${o}</li>`)}</ul>`,confirmLabel:n("הפעל"),focusCancel:!0})||!this.st||await this.send({...ce(this.draft,this.st.values.excluded),enabled:!0,confirm:!0},n("האתחול האוטומטי פעיל"))&&(this.draft={})}async save(){!this.dirty||this.invalid||this.busy||this.st&&await this.send(ce(this.draft,this.st.values.excluded),n("נשמר"))&&(this.draft={})}renderNums(e,s,a){return i`<div class="nums" data-self-heal-numbers>
      ${he.map(t=>{const r=s.ranges[t.key],o=le(e[t.key],r);return i`<sw-field label=${t.label()} unit=${t.unit()} hint=${o?"":n("{min} עד {max}",{min:r.min,max:r.max})}>
          <input type="number" inputmode="numeric" step="1" min=${r.min} max=${r.max} data-self-heal-field=${t.key} ?disabled=${a}
            aria-invalid=${o?"true":"false"} .value=${String(e[t.key])}
            @input=${l=>{const h=l.target.valueAsNumber;this.set(t.key,Number.isFinite(h)?h:Number.NaN)}} />
          ${o?i`<div class="field-error" data-self-heal-error=${t.key}>${o}</div>`:d}
        </sw-field>`})}
    </div>`}renderQuiet(e,s){const a=de(e.quiet_enabled,e.quiet_start,e.quiet_end);return i`<div class="row" data-self-heal-quiet=${e.quiet_enabled?"on":"off"}>
      <div class="lbl">${n("שעות שקטות")}<span class="muted">${n("בשעות האלה לא מאתחלים; מצלמה שעדיין מנותקת תאותחל כשיסתיימו")}</span></div>
      <div class="end">
        ${e.quiet_enabled?i`<sw-field label=${n("מ־")} inline><input type="time" lang=${ie()} class="ltr" data-self-heal-quiet-start ?disabled=${s} .value=${e.quiet_start}
                @change=${t=>this.set("quiet_start",t.target.value)} /></sw-field>
              <sw-field label=${n("עד")} inline><input type="time" lang=${ie()} class="ltr" data-self-heal-quiet-end ?disabled=${s} .value=${e.quiet_end}
                @change=${t=>this.set("quiet_end",t.target.value)} /></sw-field>`:d}
        <sw-toggle size="sm" label=${n("שעות שקטות")} .labelHidden=${!0} data-self-heal-quiet-toggle .checked=${e.quiet_enabled} ?disabled=${s}
          @change=${t=>this.set("quiet_enabled",re(t))}></sw-toggle>
      </div>
      ${a?i`<div class="field-error wide" data-self-heal-error="quiet">${a}</div>`:d}
    </div>`}renderTicket(e,s,a){const t=s.tickets;if(!t.module_on)return i`<div class="row" data-self-heal-ticket="off"><div class="lbl">${n("קריאת שירות כשהאתחול לא עזר")}<span class="muted">${n("מודול הקריאות כבוי · תישלח התראה בלבד")}</span></div></div>`;const r=t.departments.some(l=>l.id===e.ticket_department_id),o=!e.ticket_department_id;return i`<div class="row" data-self-heal-ticket=${o?"none":"set"}>
      <div class="lbl">${n("קריאת שירות כשהאתחול לא עזר")}<span class="muted">${o?n("לא נבחרה מחלקה · תישלח התראה בלבד, בלי קריאה"):n("קריאה אחת למצלמה; אם כבר פתוחה קריאה על המצלמה, נוסף אליה עדכון")}</span></div>
      <div class="ctl">
        ${a&&!t.departments.length?i`<span class="hint" data-self-heal-department-ro>${o?n("ללא"):t.department_ok===!1?n("המחלקה שנבחרה לא פעילה"):n("נבחרה מחלקה")}</span>`:i`<sw-field label=${n("מחלקה")}><select data-self-heal-department ?disabled=${a}
              @change=${l=>{const h=l.target.value;this.set("ticket_department_id",h||null)}}>
              <option value="" ?selected=${o}>${n("ללא קריאה")}</option>
              ${t.departments.map(l=>i`<option value=${l.id} ?selected=${l.id===e.ticket_department_id}>${l.name}</option>`)}
              ${!o&&!r?i`<option value=${e.ticket_department_id??""} selected>${n("מחלקה שאינה פעילה")}</option>`:d}
            </select></sw-field>`}
      </div>
    </div>`}renderExcluded(e,s,a){if(!s.cameras.length)return d;const t=e.excluded;return i`<details class="exc" data-self-heal-excluded ?open=${this.excOpen} @toggle=${r=>this.excOpen=r.target.open}>
      <summary><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${n("מצלמות שלא יאותחלו אוטומטית")}${t.length?i` <span class="n">(${t.length})</span>`:d}</summary>
      ${this.excOpen?i`<div class="chips">${s.cameras.map(r=>{const o=t.includes(r.id);return i`<button type="button" class="chip" aria-pressed=${o?"true":"false"} ?disabled=${a||!r.supported} data-self-heal-exclude=${r.id}
              title=${r.supported?d:pe("not_supported")}
              @click=${()=>this.set("excluded",o?t.filter(l=>l!==r.id):[...t,r.id])}>${r.name}</button>`})}</div>`:d}
    </details>`}renderNow(e){const s=e.cameras.filter(a=>a.state!=="none");return s.length?i`<ul class="now" data-self-heal-now>
      ${s.map(a=>i`<li class=${`chip-st ${Xe(a.state,a.hold_reason)}`} data-self-heal-cam=${a.id} data-state=${a.state}>
        <i class="dot" aria-hidden="true"></i><span class="nm">${a.name}</span>
        <span>${a.state==="escalated"?n("הועבר לטיפול"):a.state==="rebooting"?n("נשלח אתחול"):a.hold_reason?pe(a.hold_reason):n("מנותקת")}</span>
      </li>`)}
    </ul>`:d}renderHistory(){const e=i`<div class="grouplabel" id="self-heal-history">${n("מה המערכת ניסתה לבד")}</div>`;return this.histState==="loading"?i`${e}<sw-state-panel compact bare state="loading" heading=${n("קורא את ההיסטוריה…")} data-self-heal-history="loading"></sw-state-panel>`:this.histState==="error"?i`${e}<sw-state-panel compact bare state="error" heading=${n("ההיסטוריה לא נקראה")} hint=${this.histError}
        .actionLabel=${n("נסה שוב")} @action=${()=>void this.loadHistory()} data-self-heal-history="error"></sw-state-panel>`:this.events.length?i`${e}<ol class="hist" aria-labelledby="self-heal-history" data-self-heal-history="ready">
        ${this.events.map(s=>{const a=Ye(s);return i`<li class=${`ev ${a.tone}`} data-self-heal-event=${s.kind}>
            <i class="dot" aria-hidden="true"></i>
            <time datetime=${s.at}>${me(s.at)}</time>
            <span class="nm">${s.camera_name??s.camera_id}</span>
            <span class="what">${a.title}${a.detail?i`<span class="det"> · ${a.detail}</span>`:d}</span>
          </li>`})}
      </ol>
      ${this.nextBefore?i`<sw-button size="sm" variant="ghost" data-self-heal-more ?disabled=${this.moreBusy} @click=${()=>void this.more()}>${this.moreBusy?n("טוען…"):n("עוד")}</sw-button>`:d}`:i`${e}<sw-state-panel icon="refresh" compact bare state="empty" heading=${n("המערכת עוד לא ניסתה דבר לבד")}
        hint=${n("כאן יופיעו האתחולים האוטומטיים, ההמתנות והקריאות שנפתחו")} data-self-heal-history="empty"></sw-state-panel>`}render(){if(this.noAccess)return d;const e=n("מצלמה שנפלה חוזרת לבד"),s=this.st;if(!s)return this.loadError?i`<sw-card heading=${e}><sw-state-panel compact state="error" heading=${n("ההגדרה לא נקראה")} hint=${this.loadError} .actionLabel=${n("נסה שוב")}
            @action=${()=>{this.loadError="",this.load()}} data-self-heal-error></sw-state-panel></sw-card>`:i`<sw-card heading=${e}><sw-state-panel compact state="loading" heading=${n("קורא…")} data-self-heal-loading></sw-state-panel></sw-card>`;const a=this.values,t=!s.can_edit||this.busy,r=Ze(s.summary),o=es(s);return i`<sw-card heading=${e} data-self-heal data-enabled=${s.values.enabled?"true":"false"}>
      <div class="row main">
        <div class="lbl">${n("אתחול אוטומטי של מצלמה מנותקת")}
          <span class="muted" data-self-heal-status>${ss(s,me)}</span>
          ${s.can_edit?d:i`<span class="muted" data-self-heal-readonly>${n("צפייה בלבד · שינוי דורש מנהל מערכת עם הרשאת אתחול מצלמות")}</span>`}
        </div>
        <sw-toggle controlled label=${n("אתחול אוטומטי של מצלמה מנותקת")} .labelHidden=${!0} data-self-heal-toggle .checked=${s.values.enabled}
          ?disabled=${!s.can_edit||this.busy} @change=${l=>void this.onSwitch(l)}></sw-toggle>
      </div>
      ${o.length?i`<ul class="notes" data-self-heal-recorders>${o.map(l=>i`<li data-self-heal-recorder=${l.id}><sw-icon name="warning" size=${13}></sw-icon>${l.text}</li>`)}</ul>`:d}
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
    </sw-card>`}};g.styles=[as,j`
      ${Ne}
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
    `];y([p()],g.prototype,"st",2);y([p()],g.prototype,"noAccess",2);y([p()],g.prototype,"loadError",2);y([p()],g.prototype,"draft",2);y([p()],g.prototype,"busy",2);y([p()],g.prototype,"msg",2);y([p()],g.prototype,"excOpen",2);y([p()],g.prototype,"events",2);y([p()],g.prototype,"nextBefore",2);y([p()],g.prototype,"histState",2);y([p()],g.prototype,"histError",2);y([p()],g.prototype,"moreBusy",2);g=y([A("self-heal-panel")],g);const Ss=8;async function Os(e=!1){return Z()?U(`health/modules${e?"?fresh=1":""}`):(await se(async()=>{const{demoModuleHealth:s}=await import("./module-health-demo-DZqwNwqy.js");return{demoModuleHealth:s}},__vite__mapDeps([0]),import.meta.url)).demoModuleHealth()}const D=e=>e==="ok"||e==="warn"||e==="error"?e:"off";function we(e,s,a=Ss){const t=Math.max(1,Math.ceil(e.length/a)),r=Math.min(Math.max(1,Math.floor(s)||1),t);return{rows:e.slice((r-1)*a,r*a),page:r,pages:t}}function Hs(e){const s={error:0,warn:1,ok:2,off:3};return e.map((a,t)=>({m:a,i:t})).sort((a,t)=>s[D(a.m.status)]-s[D(t.m.status)]||a.i-t.i).map(a=>a.m)}function Ts(e){const s={ok:0,warn:0,error:0,off:0};for(const a of e)s[D(a.status)]+=1;return s}function Es(e,s=6){const a=e.filter(r=>typeof r.ms=="number").sort((r,o)=>o.ms-r.ms).slice(0,s),t=a[0]?.ms||1;return a.map(r=>({id:r.id,group:r.group,ms:r.ms,pct:Math.max(2,Math.round(r.ms/t*100))}))}const Ds={ms:"{n} ms",s:"{n} s",min:"{n} min"};function Ns(e,s=Ds){if(typeof e!="number"||!Number.isFinite(e)||e<0)return"—";const a=(r,o)=>r.replace("{n}",o);if(e<1e3)return a(s.ms,String(Math.round(e)));if(e<6e4)return a(s.s,(e/1e3).toFixed(1));const t=Math.round(e/1e3);return a(s.min,`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`)}function Ps(e){const[s,...a]=e,t=a.map(o=>o.ready_ms).filter(o=>typeof o=="number").sort((o,l)=>o-l);if(!s||typeof s.ready_ms!="number"||t.length<2)return null;const r=t.length%2?t[(t.length-1)/2]:(t[t.length/2-1]+t[t.length/2])/2;return Math.round(s.ready_ms-r)}const te={title:"בריאות לפי מודול",subtitle:"מה עובד, מה כבוי ומה דורש בדיקה בכל מודול, מתי עלה, וכמה זמן לקחה העלייה",refresh:"בדוק עכשיו",checking:"בודק…",loading:"טוען…",loadFailed:"מצב המודולים לא נטען",retry:"נסו שוב",forbidden:"רק מי שמורשה לנהל את הגדרות המערכת יכול לראות את מצב המודולים.",countOk:"{n} תקינים",countWarn:"{n} לתשומת לב",countError:"{n} בתקלה",countOff:"{n} כבויים",m_core:"שרת ומסד נתונים",m_video:"וידאו והקלטות",m_events:"אירועים",m_home:"חיבור למערכת הבית",m_access:"בקרת כניסה",m_notifications:"התראות",m_energy:"מוני חשמל ומים",m_generator:"גנרטור",m_elevators:"מעליות",m_temperature:"טמפרטורה",m_tickets:"קריאות שירות",m_transit:"תחבורה ציבורית",m_scenarios:"תרחישים",m_notices:"לוח מודעות",activeSince:"פעיל מאז {when}",seenSince:"נראה פעיל מאז {when}",offLine:"כבוי",switchedOff:"המודול כבוי בהגדרות",notKnown:"לא ידוע",noChecks:"אין בדיקות נפרדות למודול הזה",checksN:"{n} בדיקות",workersN:"{running} מתוך {n} תהליכים פועלים",open:"פירוט",back:"חזרה לכל המודולים",checksTitle:"בדיקות",workersTitle:"תהליכי רקע",wRunning:"פועל",wStopped:"נעצר",wIdle:"לא הופעל",wSince:"מאז {when}",w_exports:"ייצוא קטעים",w_thumbnails:"תמונות ממוזערות",w_recorder_health:"בדיקת מקליטים",w_camera_sources:"מקורות וידאו ידניים",w_alert_stream:"קליטת התראות מה־NVR",w_ha_sync:"סנכרון מצבים",w_entry_feed:"עדכוני מרכז הכניסה",w_access_grants:"הרשאות כניסה חיצוניות",w_door_windows:"חלונות זמן לדלתות",w_call_log:"יומן שיחות",w_alert_feed:"התראות WisKey",w_push:"התראות לטלפון",w_energy_sampler:"קריאת מוני חשמל",w_water_sampler:"קריאת מוני מים",w_generator:"מעקב גנרטור",w_elevators:"מעקב מעליות",w_temperature:"מעקב טמפרטורה",w_transit:"זמני תחבורה",w_scenarios:"מנוע תרחישים",w_self_heal:"אתחול אוטומטי של מצלמות",bootTitle:"זמני עלייה",bootSubtitle:"מה נטען עכשיו, מה הכי איטי, והשוואה לעליות הקודמות",readyIn:"המערכת ענתה אחרי {ms}",notReady:"העלייה עוד לא הסתיימה",startedAt:"עלתה ב־{when}",loadingNow:"נטען עכשיו",nothingLoading:"הכל נטען",runningFor:"רץ כבר {ms}",slowest:"הכי איטי בעלייה הזו",history:"עליות קודמות",historyNone:"אין עדיין עליות שמורות",historyRow:"{when} · ענתה אחרי {ms}",historySlow:"הכי איטי: {phase} ({ms})",slowerThanUsual:"איטית מהרגיל ב־{ms}",fasterThanUsual:"מהירה מהרגיל ב־{ms}",asUsual:"כרגיל",uMs:"{n} מילישניות",uS:"{n} שנ׳",uMin:"{n} דק׳",gStart:"עלייה",gBackground:"ברקע",p_migrations:"עדכון מבנה הנתונים",p_repairs:"בדיקות ותיקונים חד־פעמיים",p_connections:"טעינת חיבורים וסודות",p_routes:"טעינת ממשק השרת",p_workers:"הפעלת תהליכי הרקע",p_discovery:"גילוי מצלמות ראשון",p_warmup:"חימום המסכים הראשונים","p_warmup.routes":"חימום: ממשק השרת","p_warmup.imports":"חימום: רכיבים","p_warmup.settings":"חימום: הגדרות","p_warmup.devices":"חימום: עץ ההתקנים","p_warmup.catalog":"חימום: מצלמות ומפות",haTitle:"רכיבים במערכת הבית שאנחנו תלויים בהם",haSubtitle:"קריאה בלבד: האם כל רכיב פעיל, כמה זמן לקח לו לעלות, ומתי ראינו אותו פעיל. שום דבר לא משתנה שם.",haNotConfigured:"החיבור למערכת הבית לא מוגדר בשרת הזה.",haUnreachable:"לא הצלחנו לקרוא את מצב הרכיבים ממערכת הבית. ננסה שוב בבדיקה הבאה.",haChecked:"נבדק ב־{when}",haRequired:"חובה",haEntries:"{loaded} מתוך {n} חיבורים פעילים",haSetup:"עלה תוך {s} שנ׳",haSeen:"נראה פעיל מאז {when}",haSeenNote:'מערכת הבית לא מדווחת מתי רכיב עלה; "נראה פעיל מאז" הוא הרגע שבו המערכת שלנו ראתה אותו פעיל לראשונה.',c_smplwise_bridge:"גשר Arx",c_hikvision_intercom:"WisKey (עמדות כניסה)",c_hikvision_next:"Hikvision (אירועי מצלמות)",c_hikvision:"Hikvision",c_onvif:"ONVIF (מצלמות של יצרנים אחרים)",c_mobile_app:"אפליקציית הטלפון",c_music_assistant:"מוזיקה והכרזות",s_loaded:"פעיל",s_not_installed:"לא מותקן",s_setup_retry:"מנסה לעלות שוב",s_setup_in_progress:"עולה",s_setup_error:"נכשל בעלייה",s_migration_error:"נכשל בעדכון",s_not_loaded:"לא נטען",s_failed_unload:"נכשל בכיבוי",s_unload_in_progress:"נכבה"},_e=Me("en","i18n/module-health","en");Ce("i18n/module-health",{he:te,en:_e});const c=(e,s)=>Re((qe(["en"])==="en"?_e[e]:void 0)??te[e],s);function H(e,s){const a=`${e}${s}`;return a in te?c(a):s}var Ms=Object.defineProperty,Cs=Object.getOwnPropertyDescriptor,P=(e,s,a,t)=>{for(var r=t>1?void 0:t?Cs(s,a):s,o=e.length-1,l;o>=0;o--)(l=e[o])&&(r=(t?l(s,a,r):l(r))||r);return t&&r&&Ms(s,a,r),r};const N=e=>e?ge(new Date(e)):"—",C=e=>Ns(e,{ms:c("uMs"),s:c("uS"),min:c("uMin")}),Rs={running:"live",stopped:"offline",idle:"neutral"},qs=e=>c(e==="running"?"wRunning":e==="stopped"?"wStopped":"wIdle"),Ls=5;let T=class extends I{constructor(){super(...arguments),this.skin=new F(this),this.doc=null,this.busy=!1,this.error="",this.page=1,this.histPage=1,this.open=null}connectedCallback(){super.connectedCallback(),this.doc||this.load()}async load(e=!1){if(!this.busy){this.busy=!0,this.error="";try{this.doc=await Os(e)}catch(s){this.error=s instanceof be&&s.status===403?c("forbidden"):k(s)}finally{this.busy=!1}}}renderTile(e){const s=D(e.status),a=e.workers.filter(o=>o.state==="running").length,t=s==="off"?e.on===!1?c("switchedOff"):c("offLine"):e.active_since?c(e.since_kind==="seen"?"seenSince":"activeSince",{when:N(e.active_since)}):"",r=[e.checks.length?c("checksN",{n:e.checks.length}):"",e.workers.length?c("workersN",{running:a,n:e.workers.length}):""].filter(Boolean);return i`<button class="tile" data-status=${s} data-module-tile=${e.id} aria-label=${`${H("m_",e.id)} · ${B[s]}`} @click=${()=>{this.open=e.id}}>
      <div class="hh"><span>${H("m_",e.id)}</span><sw-badge kind=${R[s]} label=${B[s]}></sw-badge></div>
      <div class="meta" data-module-since>${t}</div>
      ${r.length?i`<div class="meta">${r.join(" · ")}</div>`:d}
    </button>`}renderModules(e){const s=Ts(e.modules),a=this.open?e.modules.find(o=>o.id===this.open):void 0,t=i`<div class="strip" data-module-counts>
      ${s.error?i`<sw-badge kind="offline" label=${c("countError",{n:s.error})}></sw-badge>`:d}
      ${s.warn?i`<sw-badge kind="stale" label=${c("countWarn",{n:s.warn})}></sw-badge>`:d}
      <sw-badge kind="live" label=${c("countOk",{n:s.ok})}></sw-badge>
      ${s.off?i`<sw-badge kind="neutral" label=${c("countOff",{n:s.off})}></sw-badge>`:d}
      <span class="grow"></span>
      <sw-button size="sm" icon="refresh" data-module-refresh ?disabled=${this.busy} @click=${()=>void this.load(!0)}>${this.busy?c("checking"):c("refresh")}</sw-button>
    </div>`;if(a)return i`${t}${this.renderModule(a)}`;const r=we(Hs(e.modules),this.page);return i`${t}
      <div class="grid" data-module-grid data-page=${r.page}>${r.rows.map(o=>this.renderTile(o))}</div>
      ${r.pages>1?i`<div class="foot"><sw-pager data-module-pager .page=${r.page} .pages=${r.pages} @page-change=${o=>{this.page=o.detail.page}}></sw-pager></div>`:d}`}renderModule(e){const s=D(e.status);return i`<div data-module-page=${e.id}>
      <div class="head">
        <sw-button size="sm" variant="ghost" data-module-back @click=${()=>{this.open=null}}>${c("back")}</sw-button>
        <strong>${H("m_",e.id)}</strong><sw-badge kind=${R[s]} label=${B[s]}></sw-badge>
        ${e.active_since&&s!=="off"?i`<span class="muted">${c(e.since_kind==="seen"?"seenSince":"activeSince",{when:N(e.active_since)})}</span>`:d}
        ${e.on===!1?i`<span class="muted">${c("switchedOff")}</span>`:d}
      </div>
      <h4>${c("checksTitle")}</h4>
      ${e.checks.length?i`<ul class="rows">${e.checks.map(a=>i`<li class="row" data-module-check=${a.id}><span class="name">${a.label}</span><sw-badge kind=${R[D(a.status)]} label=${a.status==="unknown"?c("notKnown"):B[D(a.status)]}></sw-badge>${a.detail?i`<span class="detail">${a.detail}</span>`:d}</li>`)}</ul>`:i`<div class="muted">${c("noChecks")}</div>`}
      ${e.workers.length?i`<h4>${c("workersTitle")}</h4>
        <ul class="rows">${e.workers.map(a=>i`<li class="row" data-module-worker=${a.id} data-state=${a.state}><span class="name">${H("w_",a.id)}</span><sw-badge kind=${Rs[a.state]??"neutral"} label=${qs(a.state)}></sw-badge>${a.since?i`<span class="meta">${c("wSince",{when:N(a.since)})}</span>`:d}</li>`)}</ul>`:d}
    </div>`}renderBoot(e){const s=e.boot,a=Ps(s.history),t=we(s.history,this.histPage,Ls);return i`<sw-card heading=${c("bootTitle")} subheading=${c("bootSubtitle")} data-boot>
      <div class="kpis">
        <span class="kpi" data-boot-ready>${s.ready_ms!=null?c("readyIn",{ms:C(s.ready_ms)}):c("notReady")}</span>
        ${a!=null&&s.ready_ms!=null?i`<span class="delta muted" data-boot-delta data-dir=${Math.abs(a)<250?"same":a>0?"slower":"faster"}>${Math.abs(a)<250?c("asUsual"):c(a>0?"slowerThanUsual":"fasterThanUsual",{ms:C(Math.abs(a))})}</span>`:d}
        <span class="muted">${c("startedAt",{when:N(s.started_at)})}</span>
      </div>
      <div class="two">
        <div>
          <h4>${c("loadingNow")}</h4>
          ${s.loading.length?i`<ul class="rows">${s.loading.map(r=>i`<li class="row" data-boot-loading=${r.id}><span class="name">${H("p_",r.id)}</span><span class="tag">${r.group==="background"?c("gBackground"):c("gStart")}</span><span class="meta">${c("runningFor",{ms:C(r.running_ms)})}</span></li>`)}</ul>`:i`<div class="muted" data-boot-loading-none>${c("nothingLoading")}</div>`}
          <h4>${c("slowest")}</h4>
          ${Es(s.phases).map(r=>i`<div class="bar" data-boot-phase=${r.id} data-group=${r.group}><span>${H("p_",r.id)}</span><span class="num">${C(r.ms)}</span><span class="track"><i style=${`--p:${r.pct}%`}></i></span></div>`)}
        </div>
        <div>
          <h4>${c("history")}</h4>
          ${s.history.length?i`<ul class="rows">${t.rows.map(r=>i`<li class="row" data-boot-history=${r.at}><span class="name">${c("historyRow",{when:N(r.at),ms:C(r.ready_ms)})}</span>${r.slowest?i`<span class="detail">${c("historySlow",{phase:H("p_",r.slowest.id),ms:C(r.slowest.ms)})}</span>`:d}</li>`)}</ul>
            ${t.pages>1?i`<div class="foot"><sw-pager data-boot-history-pager .page=${t.page} .pages=${t.pages} @page-change=${r=>{this.histPage=r.detail.page}}></sw-pager></div>`:d}`:i`<div class="muted">${c("historyNone")}</div>`}
        </div>
      </div>
    </sw-card>`}renderHa(e){const s=e.ha,a=s.available?i`<ul class="rows" data-ha-components="ok">${s.components.map(t=>{const r=D(t.status);return i`<li class="row" data-ha-component=${t.domain} data-state=${t.state}>
          <span class="name">${H("c_",t.domain)}</span>${t.required?i`<span class="tag">${c("haRequired")}</span>`:d}
          <sw-badge kind=${R[r]} label=${H("s_",t.state)}></sw-badge>
          <span class="detail">${[t.entries?c("haEntries",{loaded:t.loaded,n:t.entries}):"",t.setup_s!=null?c("haSetup",{s:t.setup_s.toFixed(1)}):"",t.seen_up_since?c("haSeen",{when:N(t.seen_up_since)}):""].filter(Boolean).join(" · ")}</span>
        </li>`})}</ul>`:i`<div class="muted" data-ha-components=${s.reason??"unavailable"}>${s.reason==="not_configured"?c("haNotConfigured"):c("haUnreachable")}</div>`;return i`<sw-card heading=${c("haTitle")} subheading=${c("haSubtitle")} data-ha-card>
      ${a}
      <div class="meta" style="margin-block-start:var(--sw-s-2)">${s.checked_at?`${c("haChecked",{when:N(s.checked_at)})} · `:""}${c("haSeenNote")}</div>
    </sw-card>`}render(){const e=this.doc;return e?i`<sw-card heading=${c("title")} subheading=${c("subtitle")} data-module-health>
        ${this.renderModules(e)}
        ${this.error?i`<div class="err" role="alert" data-module-error>${this.error}</div>`:d}
      </sw-card>
      ${this.renderBoot(e)}
      ${this.renderHa(e)}`:i`<sw-card heading=${c("title")} subheading=${c("subtitle")} data-module-health>${this.error?i`<sw-state-panel compact state="error" heading=${c("loadFailed")} hint=${this.error} actionLabel=${c("retry")} @action=${()=>void this.load(!0)}></sw-state-panel>`:i`<sw-state-panel compact state="loading" heading=${c("loading")}></sw-state-panel>`}</sw-card>`}};T.styles=j`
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
  `;P([p()],T.prototype,"doc",2);P([p()],T.prototype,"busy",2);P([p()],T.prototype,"error",2);P([p()],T.prototype,"page",2);P([p()],T.prototype,"histPage",2);P([p()],T.prototype,"open",2);T=P([A("module-health-panel")],T);function Bs(e){const s=e.report;if(!s)return i`<div class="sections"><sw-card heading=${u("בריאות המערכת")}>${e.loadFailed.health&&!e.reportBusy?i`<sw-state-panel compact state="error" heading=${u("דוח הבריאות לא נטען")} hint=${e.loadFailed.health} actionLabel=${u("נסו שוב")} @action=${()=>void e.loadReport(!0)}></sw-state-panel>`:i`<sw-state-panel compact state="loading" heading=${e.reportBusy?u("בודק…"):u("טוען…")}></sw-state-panel>`}</sw-card>${e.loadFailed.health?fe(e):d}</div>`;const a=$e(new Date(s.checked_at),{seconds:!0});return i`<div class="sections">
    <sw-card heading=${u("בריאות המערכת")} subheading=${u("מצב נפרד לכל רכיב, לא נורה אחת")}>
      <div class="hsum"><sw-badge kind=${R[s.status]} label=${s.status==="ok"?u("הכל תקין"):s.status==="warn"?u("יש מה לבדוק"):u("יש תקלה")}></sw-badge><span>${u("גרסה")} <span class="ltr">${s.version}</span> ${u("· פעיל {fmtUptime} · נבדק",{fmtUptime:Le(s.uptime_s)})} <span class="ltr" data-health-checked>${a}</span></span><span class="grow"></span><sw-button size="sm" icon="refresh" ?disabled=${e.reportBusy} @click=${()=>e.loadReport(!0)}>${e.reportBusy?u("בודק…"):u("בדוק עכשיו")}</sw-button></div>
      ${s.installation&&!s.installation.supported?i`<div class="hcard error" role="alert" data-health-unsupported=${s.installation.reason??""}><div class="hh"><span>${u("התקנה לא נתמכת")}</span></div><div class="hd">${s.installation.message} ${s.installation.action}</div></div>`:d}
      <div class="hgrid">${s.checks.map(t=>i`<div class="hcard ${t.status}" data-health-card=${t.id}><div class="hh"><span>${t.label}</span><sw-badge kind=${R[t.status]} label=${B[t.status]}></sw-badge></div><div class="hd">${t.detail}</div>${Gs(t)}${Ws(t)}${Us(e,t)}${Is(t)}${As(t)}${Fs(t)}</div>`)}</div>
      <div class="muted" style="margin-block-start:10px">${u('בדיקות המכשירים (NVR, go2rtc) נשמרות {probe_ttl_s} שניות; "בדוק עכשיו" מריץ אותן מחדש. זרמים זרים ב־go2rtc לעולם אינם נוגעים.',{probe_ttl_s:s.probe_ttl_s})}</div>
    </sw-card>
    ${ze(e)}
    ${s.mode!=="ha_only"?i`<recorder-health-panel ?manage=${e.canEdit}></recorder-health-panel>`:d}
    ${s.mode!=="ha_only"&&e.canEdit?i`<camera-image-health-settings></camera-image-health-settings>`:d}
    ${s.mode!=="ha_only"&&e.canEdit?i`<recording-proof-settings></recording-proof-settings>`:d}
    ${s.mode!=="ha_only"?i`<self-heal-panel></self-heal-panel>`:d}
    ${fe(e)}
  </div>`}function ze(e){return e.canEdit||!Z()?i`<module-health-panel></module-health-panel>`:d}function fe(e){return e.canEdit?i`<health-log-export></health-log-export>`:d}function Us(e,s){return s.id!=="events_ingest"||s.meta.push_help!==!0?d:i`<button type="button" class="linkbtn" data-health-push-help aria-haspopup="dialog" @click=${()=>e.openPushHelp(ye(s.meta))}>${u("איך מגדירים?")}</button>${e.pushHelpFailed?Y():d}`}function js(){return ke("#/system/access",xe)&&(J("system.configure")||J("rbac.assign"))}function Is(e){return e.id!=="step_up_methods"||!js()?d:i`<button type="button" class="linkbtn" data-health-step-up-settings @click=${()=>ee("/system/access",{tab:"factor"})}>${u("להגדרות האבטחה")}</button>`}function As(e){return e.id!=="critical_mail"||!ke("#/system/notifications",xe)?d:i`<button type="button" class="linkbtn" data-health-mail-settings @click=${()=>ee("/system/notifications",{section:"mail"})}>${u("להגדרות ההתראות")}</button>`}function Fs(e){return e.id!=="offbox_key"||!J("backup.manage")?d:i`<button type="button" class="linkbtn" data-health-offbox-key @click=${()=>ee("/system/diagnostics",{tab:"backup"})}>${u("לגיבוי ושחזור")}</button>`}function Ks(e,s){const a=e.report?.checks.find(r=>r.id==="events_ingest"),t=a?ye(a.meta):null;return t&&t.id===s?t.name:""}function Vs(e){const s=e.pushHelpTarget;if(e.pushHelpOpen)return i`<recorder-push-help open recorder-id=${s?.id??d} name=${s?s.name||Ks(e,s.id):""} data-health-push-help-for=${s?.id??""}
      @close=${()=>{e.pushHelpOpen=!1,e.pushHelpTarget=null}}></recorder-push-help>`;const a=e.report?.checks.some(t=>t.id==="events_ingest"&&t.meta.push_help===!0);return e.pushHelpFailed&&!a?Y():d}function Ws(e){if(e.id!=="ha_sync")return d;const s=l=>l&&typeof l=="object"&&!Array.isArray(l)?l:null,a=(l,h)=>typeof l[h]=="number"?l[h]:0,t=s(e.meta.delivery),r=s(e.meta.state_feed);if(!t&&!r)return d;const o=[];if(r){o.push(i`<li data-ha-feed-state>${u("עדכוני מצב: {overflows} לא נכנסו לתור · {resyncs} קריאות מחדש מלאות · {dropped} לא הגיעו למסכים פתוחים",{overflows:a(r,"state_overflows"),resyncs:a(r,"state_resyncs"),dropped:a(r,"dropped_frames")})}</li>`);const l=s(r.last_reconcile),h=l&&typeof l.at=="string"?$e(new Date(l.at)):"";o.push(l?typeof l.skipped=="string"?i`<li data-ha-feed-reconcile="skipped">${u("השוואת מצבים אחרונה ({at}): דולגה",{at:h})}</li>`:i`<li data-ha-feed-reconcile="done">${u("השוואת מצבים אחרונה ({at}): {read} נקראו · {repaired} תוקנו · {older} חדשים יותר נשמרו · {live} עודכנו בזמן אמת · {failed} לא נכתבו",{at:h,read:a(l,"read"),repaired:a(l,"repaired"),older:a(l,"older"),live:a(l,"live"),failed:a(l,"failed")})}</li>`:i`<li data-ha-feed-reconcile="none">${u("השוואת מצבים תקופתית: עוד לא רצה")}</li>`)}return t&&o.push(i`<li data-ha-feed-delivery>${u("התראות של כללים · נשלחו לתור: {queued} · ממתינות: {waiting} · נזרקו כשהתור היה מלא: {dropped} · דולגו כי התיישנו: {skipped}",{queued:a(t,"queued"),waiting:a(t,"waiting"),dropped:a(t,"dropped_full"),skipped:a(t,"skipped_old")})}</li>`),i`<ul class="hd" data-ha-feed-counters style="margin:calc(var(--sw-s-1) * 1.5) 0 0;padding-inline-start:calc(var(--sw-s-3) * 1.5)">${o}</ul>`}function Gs(e){const s=e.id==="video_webrtc"?e.meta.main_not_webrtc??[]:[];return s.length?i`<ul class="hd" data-video-hints style="margin:6px 0 0;padding-inline-start:18px">${s.map(a=>i`<li data-video-hint=${a.camera_id}>${a.hint}</li>`)}</ul>`:d}function Js(e){return Z()?i`${Bs(e)}${Vs(e)}`:i`<div class="sections">
    <sw-card heading=${u("מצבים נפרדים, לא נורה אחת")}>${rs.map(s=>i`<div class="row"><span class="lbl">${s.name}<span class="muted">${s.detail}</span></span><sw-badge kind=${s.state}></sw-badge></div>`)}
      <div class="row"><span class="lbl">${u("הקלטה ב־NVR")}<span class="muted">${u("5/10 ערוצים מקליטים כרגע (לפי תצורה)")}</span></span><sw-badge kind="live"></sw-badge></div>
      <div class="row"><span class="lbl">${u("זרמים פעילים")}<span class="muted">${u("4 חיים · 1 ניגון · 0 יתומים")}</span></span><sw-badge kind="live"></sw-badge></div>
    </sw-card>
    ${ze(e)}
    <sw-card heading=${u("תור עבודות")}>${is.map(s=>i`<div class="row"><span class="lbl">${s.title}<span class="muted">${s.status}</span></span><span style="display:flex;align-items:center;gap:10px"><span class="bar ${s.status.startsWith("נכשל")?"fail":""}"><i style="--p:${s.progress}%"></i></span><span class="ltr">${s.progress}%</span></span></div>`)}</sw-card>
  </div>`}ns.tabViews.health=Js;
