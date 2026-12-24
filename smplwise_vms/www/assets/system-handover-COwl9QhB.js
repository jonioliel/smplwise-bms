import{O as f,bl as x,bA as M,bz as L,bB as z,bn as R,a as q,K as I,bj as N,c as P,z as y,A as m,b as o,as as F,n as H,o as u,q as B}from"./index-DPJXFNu7.js";import"./sw-pager-iQBJdKgr.js";import"./sw-table-DyXmNOCd.js";import{_ as w}from"./sw-logo-art-PLtEZJxU.js";import{h as s}from"./handover-BKiqpD7s.js";import{t as W}from"./system-a-Qz7Fs-qj.js";import{s as j}from"./settings-B0_lZzZ1.js";import{r as G,a as U,b as K}from"./readiness-tabs-CuBoWzbu.js";const k=8,X=k-1,V=5,Y=200,Q=64,O=[{key:"handover.site_name",type:"text",max:120},{key:"handover.include_snapshots",type:"bool"},{key:"handover.refresh_snapshots",type:"bool"},{key:"handover.snapshot_max_age_min",type:"num",min:1,max:1440,unit:"uMin"},{key:"handover.snapshot_budget_s",type:"num",min:5,max:120,unit:"uSec"},{key:"handover.serial_installer",type:"bool"},{key:"handover.serial_customer",type:"bool"},{key:"handover.show_network",type:"bool"},{key:"handover.include_register",type:"bool"},{key:"handover.include_issues",type:"bool"},{key:"handover.warranty_notice_days",type:"num",min:0,max:365,unit:"uDays"}];async function $(){return f()?x("reports/handover"):(await w(async()=>{const{demoSummary:e}=await import("./handover-demo-BfyYAZm3.js");return{demoSummary:e}},[],import.meta.url)).demoSummary()}async function S(){return f()?x("equipment-register"):(await w(async()=>{const{demoRegister:e}=await import("./handover-demo-BfyYAZm3.js");return{demoRegister:e}},[],import.meta.url)).demoRegister()}async function Z(e){return f()?R("reports/handover/settings",{changes:e}):(await w(async()=>{const{demoSaveSettings:t}=await import("./handover-demo-BfyYAZm3.js");return{demoSaveSettings:t}},[],import.meta.url)).demoSaveSettings(e)}async function J(e,t,a){const r=re(a);return f()?R(`equipment-register/${encodeURIComponent(e)}/${encodeURIComponent(t)}`,r):(await w(async()=>{const{demoSaveDevice:i}=await import("./handover-demo-BfyYAZm3.js");return{demoSaveDevice:i}},[],import.meta.url)).demoSaveDevice(e,t,r)}async function ee(e,t){if(!f())return;const{blob:a,headers:r}=await M(te(e,t));L(a,z(r.get("Content-Disposition"),`site-handover-${e}.pdf`))}const te=(e,t)=>`reports/handover.pdf?copy=${e}&lang=${t}`;function se(e,t){return{serials:e[`handover.serial_${t}`]===!0,network:e["handover.show_network"]===!0,pictures:e["handover.include_snapshots"]===!0,register:e["handover.include_register"]===!0,issues:e["handover.include_issues"]===!0}}function T(e,t){return e==null?"none":e<0?"ended":t>0&&e<=t?"soon":"ok"}function b(e,t,a){return t==="all"?[...e]:t==="soon"?e.filter(r=>T(r.warranty_days_left,a)==="soon"):e.filter(r=>r.kind===t)}function ae(e,t,a){const r=Math.max(1,Math.ceil(e.length/a)),i=Math.min(Math.max(1,t),r);return{rows:e.slice((i-1)*a,i*a),page:i,pages:r}}const ie=e=>({installed_on:e.installed_on??"",warranty_until:e.warranty_until??"",supplier_note:e.supplier_note??"",serial:e.typed_serial??""});function _(e){const t=e.serial_source==="typed"||e.serial_source==="device"?e.serial_source:"none";return{value:t==="none"?"":e.serial??"",source:t,readAt:e.device_serial?A(e.device_serial_at):""}}function re(e){const t=a=>a.trim()?a.trim():null;return{installed_on:t(e.installed_on),warranty_until:t(e.warranty_until),supplier_note:t(e.supplier_note),serial:t(e.serial)}}const D=/^\d{4}-\d{2}-\d{2}$/;function ne(e){for(const t of["installed_on","warranty_until"]){const a=e[t].trim();if(a&&(!D.test(a)||Number.isNaN(Date.parse(`${a}T00:00:00Z`))||a<"2000-01-01"||a>"2100-12-31"))return{field:t,reason:"date"}}return e.installed_on.trim()&&e.warranty_until.trim()&&e.warranty_until.trim()<e.installed_on.trim()?{field:"warranty_until",reason:"order"}:e.supplier_note.trim().length>Y?{field:"supplier_note",reason:"long"}:e.serial.trim().length>Q?{field:"serial",reason:"long"}:null}function oe(e,t){const a={},r=[];for(const i of O){const n=t[i.key];if(n!==e[i.key]){if(i.type==="num"&&(typeof n!="number"||!Number.isInteger(n)||n<i.min||n>i.max)){r.push(i.key);continue}if(i.type==="text"&&(typeof n!="string"||n.trim().length>i.max)){r.push(i.key);continue}a[i.key]=i.type==="text"?String(n).trim():n}}return{changes:a,invalid:r}}function A(e){const t=e?new Date(e):null;if(!t||Number.isNaN(t.getTime()))return"";const a=r=>String(r).padStart(2,"0");return`${a(t.getDate())}.${a(t.getMonth()+1)}.${t.getFullYear()} ${a(t.getHours())}:${a(t.getMinutes())}`}function v(e){return!e||!D.test(e)?"":`${e.slice(8,10)}.${e.slice(5,7)}.${e.slice(0,4)}`}var le=Object.defineProperty,de=Object.getOwnPropertyDescriptor,h=(e,t,a,r)=>{for(var i=r>1?void 0:r?de(t,a):t,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(t,a,i):d(i))||i);return r&&i&&le(t,a,i),i};const E={recorder:"kindRecorder",camera:"kindCamera",station:"kindStation"},ce={"handover.site_name":"sSiteName","handover.include_snapshots":"sSnapshots","handover.refresh_snapshots":"sRefresh","handover.snapshot_max_age_min":"sMaxAge","handover.snapshot_budget_s":"sBudget","handover.serial_installer":"sSerialInstaller","handover.serial_customer":"sSerialCustomer","handover.show_network":"sNetwork","handover.include_register":"sRegister","handover.include_issues":"sIssues","handover.warranty_notice_days":"sWarranty"},he="(min-width: 64em)",ue=3;let c=class extends q{constructor(){super(...arguments),this.skin=new I(this),this.loadState="loading",this.summary=null,this.register=null,this.copy="installer",this.pdfLang=N(["en"])==="en"?"en":"he",this.filter="all",this.page=1,this.busy=!1,this.note=null,this.editing=null,this.draft={installed_on:"",warranty_until:"",supplier_note:"",serial:""},this.editError="",this.settingsOpen=!1,this.settingsDraft={},this.settingsError="",this.invalid=[],this.phone=!1,this.fitRows=null,this.dropCols=0,this.detailsOpen=!1,this.mq=null,this.wideMq=null,this.ro=null,this.observed=null,this.tro=null,this.tableObserved=null,this.size={w:0,h:0},this.per=k,this.fitRaf=0,this.noteTimer=0,this.onMq=()=>{this.phone=!!this.mq?.matches,this.refit(!0)},this.onWideMq=()=>this.refit(!0),this.onFonts=()=>this.refit(!0)}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia("(max-width: 47.9375em)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.wideMq=window.matchMedia(he),this.wideMq.addEventListener("change",this.onWideMq),document.fonts?.addEventListener("loadingdone",this.onFonts),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),this.wideMq?.removeEventListener("change",this.onWideMq),document.fonts?.removeEventListener("loadingdone",this.onFonts),this.ro?.disconnect(),this.tro?.disconnect(),this.observed=null,this.tableObserved=null,cancelAnimationFrame(this.fitRaf),window.clearTimeout(this.noteTimer)}updated(){const e=this.renderRoot.querySelector(".layout");e!==this.observed&&(this.ro??=new ResizeObserver(t=>{const a=t[t.length-1]?.contentRect;if(!a)return;const r=Math.round(a.width),i=Math.round(a.height),n=!this.size.w,d=r!==this.size.w;!d&&i===this.size.h||(this.size={w:r,h:i},n||requestAnimationFrame(()=>this.refit(d)))}),this.ro.disconnect(),this.observed=e,this.size={w:0,h:0},e&&this.ro.observe(e)),this.fit()}watchTable(e){const t=e?.shadowRoot?.querySelector("table")??null;t!==this.tableObserved&&(this.tro??=new ResizeObserver(()=>this.scheduleFit()),this.tro.disconnect(),this.tableObserved=t,t&&this.tro.observe(t))}refit(e){e&&(this.dropCols=0),this.fitRows=null,this.scheduleFit()}scheduleFit(){cancelAnimationFrame(this.fitRaf),this.fitRaf=requestAnimationFrame(()=>void this.fit())}async fit(){const e=this.renderRoot.querySelector(".layout"),t=this.renderRoot.querySelector("[data-handover-register]"),a=t?.querySelector("sw-table");if(!e||!t)return;const r=this.dropCols,i=this.per;if(await a?.updateComplete,this.isUpdatePending||r!==this.dropCols||i!==this.per)return;if(this.watchTable(a),a&&a.scrollWidth-a.clientWidth>1&&this.dropCols<ue){this.dropCols+=1;return}if(!(!!this.wideMq?.matches&&!this.phone)||!a)return;const d=t.getBoundingClientRect().bottom-e.getBoundingClientRect().bottom;if(d<=1)return;const p=[...a.shadowRoot?.querySelectorAll("[data-register-row]")??[]],g=Math.max(1,...p.map(C=>C.offsetHeight)),l=Math.max(1,Math.min(p.length,this.per)-Math.ceil(d/g));l>=this.per||(this.page=Math.floor((this.page-1)*this.per/l)+1,this.fitRows=l)}async load(){try{const[e,t]=await Promise.all([$(),S()]);this.summary=e,this.register=t,this.loadState="ready"}catch(e){this.loadState=e instanceof P&&e.status===403?"forbidden":"error"}}flash(e,t){this.note={tone:e,text:t},window.clearTimeout(this.noteTimer),this.noteTimer=window.setTimeout(()=>{this.note=null},6e3)}async download(){if(!this.busy){this.busy=!0;try{await ee(this.copy,this.pdfLang),this.flash("ok",s("downloaded")),this.refreshSummary()}catch(e){this.flash("err",s("downloadFailed",{error:y(e)}))}finally{this.busy=!1}}}openEdit(e){this.editing=e,this.draft=ie(e),this.editError=""}setDraft(e,t){this.draft={...this.draft,[e]:t},this.editError=""}async saveEdit(e=!1){const t=this.editing;if(!t||this.busy)return;const a=e?{installed_on:"",warranty_until:"",supplier_note:"",serial:""}:this.draft,r=ne(a);if(r){this.editError=s(r.reason==="order"?"errOrder":r.reason==="long"?"errLong":"errDate");return}this.busy=!0;try{const i=await J(t.kind,t.device_id,a);this.register&&(this.register={...this.register,devices:this.register.devices.map(n=>n.kind===t.kind&&n.device_id===t.device_id?{...n,...i.device}:n)}),this.editing=null,this.flash("ok",s("saved")),this.refreshSummary()}catch(i){this.editError=s("saveFailed",{error:y(i)})}finally{this.busy=!1}}async refreshSummary(){try{this.summary=await $()}catch{}}openSettings(){this.summary&&(this.settingsDraft={...this.summary.settings},this.settingsError="",this.invalid=[],this.settingsOpen=!0)}async saveSettingsDraft(){if(!this.summary||this.busy)return;const{changes:e,invalid:t}=oe(this.summary.settings,this.settingsDraft);if(this.invalid=t,t.length){this.settingsError=s("settingsInvalid");return}if(!Object.keys(e).length){this.settingsOpen=!1;return}this.busy=!0;try{const a=await Z(e);this.summary={...this.summary,settings:a.settings},this.settingsOpen=!1,this.flash("ok",s("settingsSaved"));const[r,i]=await Promise.all([$(),S()]);this.summary=r,this.register=i}catch(a){this.settingsError=s("settingsFailed",{error:y(a)})}finally{this.busy=!1}}copyText(e){return s(e==="customer"?"copyCustomer":"copyInstaller")}copyLine(e,t){return`${this.copyText(e)} · ${s(t==="en"?"langEn":"langHe")}`}noteLine(){return this.note?o`<div class="msg ${this.note.tone} note" role=${this.note.tone==="err"?"alert":"status"} data-handover-note>${this.note.text}</div>`:m}downloadButton(e){return o`<sw-button variant="primary" icon="download" ?disabled=${this.busy||!e.can_generate} data-handover-download @click=${()=>void this.download()}>
      ${this.busy?s("downloading"):s("download")}</sw-button>`}renderReport(e,t){const a=e.readiness,r=e.last_report;return o`<sw-card heading=${s("reportTitle")} data-handover-report>
      <p class="site" data-handover-site>${e.site_name||s("siteUnnamed")}${t&&!f()?` · ${s("demo")}`:""}</p>
      <div class="facts">
        <div class="check"><span>${s("kState")}</span><span class="val ${a.advice_met?"ok":"warn"}" data-handover-state>${a.level_text} · ${a.score}/100</span></div>
        <div class="check"><span>${s("kLast")}</span><span class="val" data-handover-last>${r?o`${A(r.at).slice(0,10)}<span class="small">${this.copyText(r.copy)}</span>`:o`<span class="small">${s("lastNone")}</span>`}</span></div>
        <div class="check"><span>${s("kCopy")}</span><span class="val" data-handover-chosen>${this.copyLine(this.copy,this.pdfLang)}</span></div>
      </div>
      <div class="dl">
        ${this.downloadButton(e)}
        <sw-button variant="ghost" aria-haspopup="dialog" data-handover-open-details @click=${()=>{this.detailsOpen=!0}}>${s("details")}</sw-button>
      </div>
      ${e.can_generate?m:o`<p class="small">${s("noGenerate")}</p>`}
    </sw-card>`}renderDetails(e){const t=se(e.settings,this.copy),a=e.readiness,r=(n,d,p=!1,g="")=>o`<div class="kpi ${p?"warn":""}" data-handover-kpi=${g}><span>${n}</span><b>${d}</b></div>`,i=(n,d,p,g,l)=>o`<li data-on=${n?"true":"false"} data-handover-includes=${g}>${s(n?d:p,l)}</li>`;return o`<sw-dialog wide ?open=${this.detailsOpen} heading=${s("reportTitle")} subheading=${e.site_name||s("siteUnnamed")}
        @close=${()=>{this.detailsOpen=!1}} data-handover-details>
      ${this.detailsOpen?this.noteLine():m}
      <div class="kpis">
        ${r(s("kRecorders"),e.counts.recorders,!1,"recorders")}${r(s("kCameras"),e.counts.cameras,!1,"cameras")}
        ${r(s("kOnline"),e.counts.online,!1,"online")}${r(s("kOffline"),e.counts.offline,e.counts.offline>0,"offline")}
        ${r(s("kScore"),`${a.score}/100`,!a.advice_met,"score")}${r(s("kIssues"),e.issues,e.issues>0,"issues")}
      </div>
      <p class="small" data-handover-advice>${s(a.advice_met?"adviceMet":"adviceNotMet",{advice:a.advice_score})} <a href="#/system/readiness">${s("readinessLink")}</a></p>
      ${e.counts.disabled?o`<p class="small" data-handover-disabled>${s("disabledNote",{n:e.counts.disabled})}</p>`:m}
      ${e.partial?o`<p class="small" data-handover-partial>${s("partialNote")}</p>`:m}
      <div class="choices">
        <div class="choice"><span>${s("copyLabel")}</span>
          <sw-segmented size="sm" radio label=${s("copyLabel")} .value=${this.copy} data-handover-copy
            .options=${[{value:"installer",label:s("copyInstaller")},{value:"customer",label:s("copyCustomer")}]}
            @change=${n=>{this.copy=n.detail.value}}></sw-segmented></div>
        <div class="choice"><span>${s("langLabel")}</span>
          <sw-segmented size="sm" radio label=${s("langLabel")} .value=${this.pdfLang} data-handover-lang
            .options=${[{value:"he",label:s("langHe")},{value:"en",label:s("langEn")}]}
            @change=${n=>{this.pdfLang=n.detail.value}}></sw-segmented></div>
      </div>
      <p class="small">${s("inThisCopy")}</p>
      <ul class="incl" data-handover-includes-list>
        ${i(t.pictures,"incPicturesOn","incPicturesOff","pictures")}
        ${i(t.serials,"incSerialOn","incSerialOff","serials")}
        ${i(t.network,"incNetworkOn","incNetworkOff","network")}
        ${i(t.register,"incRegisterOn","incRegisterOff","register",{n:e.equipment.recorded})}
        ${i(t.issues,"incIssuesOn","incIssuesOff","issues")}
      </ul>
      <p class="small">${e.can_generate?s("downloadHint"):s("noGenerate")}</p>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" @click=${()=>{this.detailsOpen=!1}}>${s("close")}</sw-button>
        ${this.downloadButton(e)}
      </div>
    </sw-dialog>`}columns(e,t){const a=[{key:"name",label:s("colDevice"),kind:"truncate",card:"title",cellTitle:i=>i.name,render:i=>o`<span class="t1">${i.name}</span><span class="t2">${[s(E[i.kind]??"kindCamera"),i.model].filter(Boolean).join(" · ")}</span>`},{key:"installed_on",label:s("colInstalled"),kind:"num",card:"meta",render:i=>v(i.installed_on)||s("notRecorded")},{key:"warranty_until",label:s("colWarranty"),card:"badge",render:i=>{const n=T(i.warranty_days_left,t);if(n==="none")return s("notRecorded");const d=i.warranty_days_left??0;return n==="soon"?o`<span class="num">${v(i.warranty_until)}</span><br><sw-badge kind="stale" data-warranty="soon" label=${d===0?s("warrantyToday"):s("warrantySoon",{n:d})}></sw-badge>`:n==="ended"?o`<span class="num">${v(i.warranty_until)}</span><br><sw-badge kind="offline" data-warranty="ended" label=${s("warrantyEnded")}></sw-badge>`:o`<span class="num" data-warranty="ok">${v(i.warranty_until)}</span>`}},{key:"supplier_note",label:s("colSupplier"),kind:"truncate",hideBelow:"tablet",card:"meta",render:i=>i.supplier_note||s("notRecorded")}];e&&(a.push({key:"serial",label:s("colSerial"),kind:"truncate",hideBelow:"tablet",card:"hide",cellTitle:i=>_(i).value,render:i=>{const n=_(i);if(n.source==="none")return s("notRecorded");const d=n.source==="typed"?s("serialTyped"):n.readAt?s("serialFromDeviceAt",{at:n.readAt.slice(0,10)}):s("serialFromDevice");return o`<span class="t1" dir="ltr">${n.value}</span><span class="t2" data-serial-source=${n.source}>${d}</span>`}}),a.push({key:"actions",label:"",kind:"actions",card:"hide",render:i=>o`<sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${`${s("edit")} · ${i.name}`} data-register-edit=${`${i.kind}:${i.device_id}`} @click=${n=>{n.stopPropagation(),this.openEdit(i)}}></sw-button>`}));const r=[...this.dropCols>=1?["supplier_note"]:[],...this.dropCols>=3?["serial"]:[]];return a.filter(i=>!r.includes(i.key))}renderRegister(e,t){const a=e.warranty_notice_days,r=b(e.devices,this.filter,a),i=this.phone?V:t?X:k;this.per=this.phone?i:Math.min(i,this.fitRows??i);const n=ae(r,this.page,this.per),d=b(e.devices,"soon",a).length,p=l=>b(e.devices,l,a).length,g=["all","recorder","camera","station","soon"].filter(l=>l==="all"||l===this.filter||p(l)>0).map(l=>({value:l,label:s(l==="all"?"filterAll":l==="recorder"?"filterRecorders":l==="camera"?"filterCameras":l==="station"?"filterStations":"filterSoon"),count:l==="all"?0:p(l)}));return o`<sw-card heading=${s("registerTitle")} subheading=${s("registerSub")} data-handover-register>
      ${this.detailsOpen?m:this.noteLine()}
      ${d&&a?o`<div class="msg warn note" role="status" data-handover-soon>${s("soonNote",{n:d,days:a})}</div>`:m}
      ${e.devices.length?o`<sw-segmented class="filters" size="sm" label=${s("registerTitle")} .value=${this.filter} .options=${g} data-register-filter
          @change=${l=>{this.filter=l.detail.value,this.page=1}}></sw-segmented>`:m}
      ${n.rows.length?o`<sw-table dense .columns=${this.columns(e.can_edit,a)} .rows=${n.rows} rowKey="device_id" ?static-rows=${!e.can_edit}
            .rowAttrs=${l=>({"data-register-row":`${String(l.kind)}:${String(l.device_id)}`})}
            @row-select=${l=>{e.can_edit&&this.openEdit(l.detail.row)}}></sw-table>`:o`<sw-state-panel icon="check" compact bare state="empty" heading=${s("registerEmpty")} data-register-empty></sw-state-panel>`}
      <div class="foot">
        <p class="small">${e.can_edit?s("privacyNote"):s("readOnlyNote")}</p>
        ${n.pages>1?o`<sw-pager data-register-pager .page=${n.page} .pages=${n.pages} @page-change=${l=>{this.page=l.detail.page}}></sw-pager>`:m}
      </div>
    </sw-card>`}serialHint(e){return e?.device_serial?s("fSerialDeviceHint",{serial:e.device_serial,at:_(e).readAt||s("notRecorded")}):s("fSerialHint")}renderEditDialog(){const e=this.editing,t=(a,r,i)=>o`<input type=${r} .value=${this.draft[a]} maxlength=${i} data-register-field=${a}
      dir=${r==="date"||a==="serial"?"ltr":"auto"} @input=${n=>this.setDraft(a,n.target.value)} />`;return o`<sw-dialog ?open=${!!e} heading=${s("editTitle")} subheading=${e?`${e.name} · ${s(E[e.kind]??"kindCamera")}`:""} ?locked=${this.busy}
        @close=${()=>{this.editing=null}} data-register-dialog>
      <div class="form">
        <div class="two">
          <sw-field label=${s("fInstalled")}>${t("installed_on","date",10)}</sw-field>
          <sw-field label=${s("fWarranty")}>${t("warranty_until","date",10)}</sw-field>
        </div>
        <sw-field label=${s("fSupplier")} hint=${s("fSupplierHint")}>${t("supplier_note","text",200)}</sw-field>
        <sw-field label=${s("fSerial")} hint=${this.serialHint(e)}>${t("serial","text",64)}</sw-field>
        ${this.editError?o`<p class="err" role="alert" data-register-error>${this.editError}</p>`:m}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" ?disabled=${this.busy} data-register-clear @click=${()=>void this.saveEdit(!0)}>${s("clearAll")}</sw-button>
        <sw-button variant="ghost" @click=${()=>{this.editing=null}}>${s("cancel")}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-register-save @click=${()=>void this.saveEdit()}>${this.busy?s("saving"):s("save")}</sw-button>
      </div>
    </sw-dialog>`}renderSettingsDialog(){const e=(t,a)=>{this.settingsDraft={...this.settingsDraft,[t]:a},this.settingsError=""};return o`<sw-dialog ?open=${this.settingsOpen} wide heading=${s("settings")} subheading=${s("settingsSub")} ?locked=${this.busy}
        @close=${()=>{this.settingsOpen=!1}} data-handover-settings>
      <div class="form">
        ${O.map(t=>{const a=s(ce[t.key]),r=this.invalid.includes(t.key);return t.type==="bool"?o`<div class="sw-row"><span>${a}</span><sw-toggle size="sm" labelHidden label=${a} .checked=${this.settingsDraft[t.key]===!0}
              data-handover-setting=${t.key} @change=${i=>e(t.key,F(i))}></sw-toggle></div>`:t.type==="num"?o`<sw-field label=${a} unit=${s(t.unit)} hint=${t.key==="handover.warranty_notice_days"?s("sWarrantyHint"):""}>
              <input inputmode="numeric" dir="ltr" .value=${String(this.settingsDraft[t.key]??"")} aria-invalid=${r?"true":"false"} data-handover-setting=${t.key}
                @input=${i=>{const n=i.target.value.trim();e(t.key,/^\d+$/.test(n)?Number(n):n)}} /></sw-field>`:o`<sw-field label=${a} hint=${s("sSiteNameHint")}><input type="text" maxlength=${t.max} .value=${String(this.settingsDraft[t.key]??"")}
            aria-invalid=${r?"true":"false"} data-handover-setting=${t.key} @input=${i=>e(t.key,i.target.value)} /></sw-field>`})}
        <p class="small">${s("privacyNote")}</p>
        ${this.settingsError?o`<p class="err" role="alert" data-handover-settings-error>${this.settingsError}</p>`:m}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" @click=${()=>{this.settingsOpen=!1}}>${s("cancel")}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-handover-settings-save @click=${()=>void this.saveSettingsDraft()}>${this.busy?s("saving"):s("save")}</sw-button>
      </div>
    </sw-dialog>`}render(){const e=G(),t=U(e,s("title")),a=K("handover",e,this.phone),r=e.length>1,i=r?"":W("הגדרות");if(this.loadState==="loading")return o`<sw-page crumbs=${i} heading=${t} subheading=${r?"":s("sub")} data-handover data-state="loading">${a}
        <sw-state-panel state="loading" heading=${s("loading")}></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.summary||!this.register){const p=this.loadState==="forbidden";return o`<sw-page crumbs=${i} heading=${t} data-handover data-state=${this.loadState}>${a}
        <sw-state-panel icon="list" state=${p?"forbidden":"error"} heading=${p?s("forbiddenTitle"):s("errorTitle")}
          hint=${p?s("forbiddenHint"):s("errorHint")} actionLabel=${p?"":s("retry")} @action=${()=>{this.loadState="loading",this.load()}}></sw-state-panel></sw-page>`}const n=this.summary,d=r?"":`${s("sub")}${f()?"":` · ${s("demo")}`}`;return o`<sw-page wide crumbs=${i} heading=${t} subheading=${d} data-handover data-state="ready">
      ${n.can_configure?o`<span slot="actions"><sw-button icon="wrench" data-handover-open-settings @click=${()=>this.openSettings()}>${s("settings")}</sw-button></span>`:m}
      ${a}
      <div class="layout" ?data-tight=${this.dropCols>=2}>${this.renderReport(n,r)}${this.renderRegister(this.register,r)}</div>
      ${this.renderDetails(n)}${this.renderEditDialog()}${n.can_configure?this.renderSettingsDialog():m}
    </sw-page>`}};c.styles=[j,H`
    :host {
      display: block;
    }
    .rtabs {
      flex: none;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, calc(var(--sw-s-10) * 7)) minmax(0, 1fr);
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    /* RELEASE-2640-PREGATE-FIX: with the two columns the page takes the height the shell gives it, as the row's readiness tab - the
       document and the shell never scroll (fit(): the register pages what its card holds; the report card is a few fact rows and fits
       every screen, REPORTS-ACCESS-2660) */
    @media (min-width: 64em) {
      :host {
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
      }
      sw-page {
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
      }
      .layout {
        flex: 1 1 0;
        min-block-size: 0;
        grid-template-rows: minmax(0, 1fr);
      }
      /* the fit's second step also gives the register 20 px of the report column */
      .layout[data-tight] {
        grid-template-columns: minmax(0, calc(var(--sw-s-10) * 6.5)) minmax(0, 1fr);
      }
    }
    .site {
      margin: 0 0 var(--sw-s-1);
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-3);
    }
    .kpi {
      display: grid;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .kpi span {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .kpi b {
      font-size: var(--sw-fs-lg);
      font-variant-numeric: tabular-nums;
    }
    .kpi.warn b {
      color: var(--sw-warning-text);
    }
    .choices {
      display: grid;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-3);
    }
    .choice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .incl {
      display: grid;
      gap: var(--sw-s-1);
      margin: var(--sw-s-1) 0 var(--sw-s-3);
      padding: 0;
      list-style: none;
      font-size: var(--sw-fs-sm);
    }
    .incl li {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
    }
    .incl li::before {
      content: '';
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      background: var(--sw-text-3);
      flex: none;
    }
    .incl li[data-on='true']::before {
      background: var(--sw-accent);
    }
    .small {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .small a {
      color: var(--sw-accent-text);
    }
    .val .small {
      display: block;
      font-weight: var(--sw-fw-regular);
    }
    .dl {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin: var(--sw-s-2) 0 0;
    }
    .dl + .small {
      margin-block-start: var(--sw-s-2);
    }
    .filters {
      margin: 0 0 var(--sw-s-2);
    }
    .note {
      margin-block-end: var(--sw-s-2);
    }
    /* the register's long texts (a device name, a supplier note) end in an ellipsis early enough for every column to fit the card */
    sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 4);
      /* RELEASE-2640-PREGATE-FIX: no fixed 560 px floor under the table (sw-table's default): on the 1024 px tablet the register card is
         narrower than that, so the floor alone scrolled the table sideways whatever columns it showed. The columns' own widths decide,
         and fit() steps them down while they are wider than the card */
      --sw-table-min: 0px;
    }
    /* RELEASE-2640-PREGATE-FIX: the fit's second step on a narrow card (fit()): the long cells end in their ellipsis earlier */
    .layout[data-tight] sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 2.5);
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .form {
      display: grid;
      gap: var(--sw-s-3);
    }
    .form .two {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-3);
    }
    @media (max-width: 47.9375em) {
      .form .two {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .sw-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
    }
    .dfoot {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      justify-content: end;
    }
    .err {
      margin: 0;
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
    }
  `];h([u()],c.prototype,"loadState",2);h([u()],c.prototype,"summary",2);h([u()],c.prototype,"register",2);h([u()],c.prototype,"copy",2);h([u()],c.prototype,"pdfLang",2);h([u()],c.prototype,"filter",2);h([u()],c.prototype,"page",2);h([u()],c.prototype,"busy",2);h([u()],c.prototype,"note",2);h([u()],c.prototype,"editing",2);h([u()],c.prototype,"draft",2);h([u()],c.prototype,"editError",2);h([u()],c.prototype,"settingsOpen",2);h([u()],c.prototype,"settingsDraft",2);h([u()],c.prototype,"settingsError",2);h([u()],c.prototype,"invalid",2);h([u()],c.prototype,"phone",2);h([u()],c.prototype,"fitRows",2);h([u()],c.prototype,"dropCols",2);h([u()],c.prototype,"detailsOpen",2);c=h([B("system-handover")],c);export{c as SystemHandover};
