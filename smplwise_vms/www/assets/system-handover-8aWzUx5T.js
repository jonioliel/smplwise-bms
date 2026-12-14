import{G as f,ba as O,bp as z,bo as I,bq as L,bc as T,a as N,aY as P,b8 as F,c as H,q as $,A as g,b as d,ag as W,j as B,k as u,m as j}from"./index-DUYSY_1M.js";import"./sw-pager-CGDz9u46.js";import"./sw-table-8-1w8cqr.js";import{_ as y}from"./sw-logo-art-PLtEZJxU.js";import{h as s}from"./handover-BhIM9JTE.js";import{t as G}from"./system-a-CsraKCgn.js";import{s as U}from"./settings--hr0GRD7.js";import{r as X,a as Y,b as K}from"./readiness-tabs-D8kZNLTr.js";const E=8,V=E-1,Q=5,Z=200,J=64,D=[{key:"handover.site_name",type:"text",max:120},{key:"handover.include_snapshots",type:"bool"},{key:"handover.refresh_snapshots",type:"bool"},{key:"handover.snapshot_max_age_min",type:"num",min:1,max:1440,unit:"uMin"},{key:"handover.snapshot_budget_s",type:"num",min:5,max:120,unit:"uSec"},{key:"handover.serial_installer",type:"bool"},{key:"handover.serial_customer",type:"bool"},{key:"handover.show_network",type:"bool"},{key:"handover.include_register",type:"bool"},{key:"handover.include_issues",type:"bool"},{key:"handover.warranty_notice_days",type:"num",min:0,max:365,unit:"uDays"}];async function _(){return f()?O("reports/handover"):(await y(async()=>{const{demoSummary:e}=await import("./handover-demo-BUatY-YK.js");return{demoSummary:e}},[],import.meta.url)).demoSummary()}async function x(){return f()?O("equipment-register"):(await y(async()=>{const{demoRegister:e}=await import("./handover-demo-BUatY-YK.js");return{demoRegister:e}},[],import.meta.url)).demoRegister()}async function ee(e){return f()?T("reports/handover/settings",{changes:e}):(await y(async()=>{const{demoSaveSettings:t}=await import("./handover-demo-BUatY-YK.js");return{demoSaveSettings:t}},[],import.meta.url)).demoSaveSettings(e)}async function te(e,t,r){const n=oe(r);return f()?T(`equipment-register/${encodeURIComponent(e)}/${encodeURIComponent(t)}`,n):(await y(async()=>{const{demoSaveDevice:i}=await import("./handover-demo-BUatY-YK.js");return{demoSaveDevice:i}},[],import.meta.url)).demoSaveDevice(e,t,n)}async function se(e,t){if(!f())return;const{blob:r,headers:n}=await z(ie(e,t));I(r,L(n.get("Content-Disposition"),`site-handover-${e}.pdf`))}const ie=(e,t)=>`reports/handover.pdf?copy=${e}&lang=${t}`;function re(e,t){return{serials:e[`handover.serial_${t}`]===!0,network:e["handover.show_network"]===!0,pictures:e["handover.include_snapshots"]===!0,register:e["handover.include_register"]===!0,issues:e["handover.include_issues"]===!0}}function M(e,t){return e==null?"none":e<0?"ended":t>0&&e<=t?"soon":"ok"}function k(e,t,r){return t==="all"?[...e]:t==="soon"?e.filter(n=>M(n.warranty_days_left,r)==="soon"):e.filter(n=>n.kind===t)}function ae(e,t,r){const n=Math.max(1,Math.ceil(e.length/r)),i=Math.min(Math.max(1,t),n);return{rows:e.slice((i-1)*r,i*r),page:i,pages:n}}const ne=e=>({installed_on:e.installed_on??"",warranty_until:e.warranty_until??"",supplier_note:e.supplier_note??"",serial:e.typed_serial??""});function S(e){const t=e.serial_source==="typed"||e.serial_source==="device"?e.serial_source:"none";return{value:t==="none"?"":e.serial??"",source:t,readAt:e.device_serial?ce(e.device_serial_at):""}}function oe(e){const t=r=>r.trim()?r.trim():null;return{installed_on:t(e.installed_on),warranty_until:t(e.warranty_until),supplier_note:t(e.supplier_note),serial:t(e.serial)}}const A=/^\d{4}-\d{2}-\d{2}$/;function le(e){for(const t of["installed_on","warranty_until"]){const r=e[t].trim();if(r&&(!A.test(r)||Number.isNaN(Date.parse(`${r}T00:00:00Z`))||r<"2000-01-01"||r>"2100-12-31"))return{field:t,reason:"date"}}return e.installed_on.trim()&&e.warranty_until.trim()&&e.warranty_until.trim()<e.installed_on.trim()?{field:"warranty_until",reason:"order"}:e.supplier_note.trim().length>Z?{field:"supplier_note",reason:"long"}:e.serial.trim().length>J?{field:"serial",reason:"long"}:null}function de(e,t){const r={},n=[];for(const i of D){const a=t[i.key];if(a!==e[i.key]){if(i.type==="num"&&(typeof a!="number"||!Number.isInteger(a)||a<i.min||a>i.max)){n.push(i.key);continue}if(i.type==="text"&&(typeof a!="string"||a.trim().length>i.max)){n.push(i.key);continue}r[i.key]=i.type==="text"?String(a).trim():a}}return{changes:r,invalid:n}}function ce(e){const t=e?new Date(e):null;if(!t||Number.isNaN(t.getTime()))return"";const r=n=>String(n).padStart(2,"0");return`${r(t.getDate())}.${r(t.getMonth()+1)}.${t.getFullYear()} ${r(t.getHours())}:${r(t.getMinutes())}`}function v(e){return!e||!A.test(e)?"":`${e.slice(8,10)}.${e.slice(5,7)}.${e.slice(0,4)}`}var he=Object.defineProperty,ue=Object.getOwnPropertyDescriptor,h=(e,t,r,n)=>{for(var i=n>1?void 0:n?ue(t,r):t,a=e.length-1,o;a>=0;a--)(o=e[a])&&(i=(n?o(t,r,i):o(i))||i);return n&&i&&he(t,r,i),i};const R={recorder:"kindRecorder",camera:"kindCamera",station:"kindStation"},pe={"handover.site_name":"sSiteName","handover.include_snapshots":"sSnapshots","handover.refresh_snapshots":"sRefresh","handover.snapshot_max_age_min":"sMaxAge","handover.snapshot_budget_s":"sBudget","handover.serial_installer":"sSerialInstaller","handover.serial_customer":"sSerialCustomer","handover.show_network":"sNetwork","handover.include_register":"sRegister","handover.include_issues":"sIssues","handover.warranty_notice_days":"sWarranty"},ge="(min-width: 64em)",me=3;let c=class extends N{constructor(){super(...arguments),this.skin=new P(this),this.loadState="loading",this.summary=null,this.register=null,this.copy="installer",this.pdfLang=F(["en"])==="en"?"en":"he",this.filter="all",this.page=1,this.busy=!1,this.note=null,this.editing=null,this.draft={installed_on:"",warranty_until:"",supplier_note:"",serial:""},this.editError="",this.settingsOpen=!1,this.settingsDraft={},this.settingsError="",this.invalid=[],this.phone=!1,this.fitRows=null,this.dropCols=0,this.reportScrolls=!1,this.mq=null,this.wideMq=null,this.ro=null,this.observed=null,this.tro=null,this.tableObserved=null,this.size={w:0,h:0},this.per=E,this.fitRaf=0,this.noteTimer=0,this.onMq=()=>{this.phone=!!this.mq?.matches,this.refit(!0)},this.onWideMq=()=>this.refit(!0),this.onFonts=()=>this.refit(!0)}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia("(max-width: 47.9375em)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.wideMq=window.matchMedia(ge),this.wideMq.addEventListener("change",this.onWideMq),document.fonts?.addEventListener("loadingdone",this.onFonts),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),this.wideMq?.removeEventListener("change",this.onWideMq),document.fonts?.removeEventListener("loadingdone",this.onFonts),this.ro?.disconnect(),this.tro?.disconnect(),this.observed=null,this.tableObserved=null,cancelAnimationFrame(this.fitRaf),window.clearTimeout(this.noteTimer)}updated(){const e=this.renderRoot.querySelector(".layout");e!==this.observed&&(this.ro??=new ResizeObserver(t=>{const r=t[t.length-1]?.contentRect;if(!r)return;const n=Math.round(r.width),i=Math.round(r.height),a=!this.size.w,o=n!==this.size.w;!o&&i===this.size.h||(this.size={w:n,h:i},a||requestAnimationFrame(()=>this.refit(o)))}),this.ro.disconnect(),this.observed=e,this.size={w:0,h:0},e&&this.ro.observe(e)),this.fit()}watchTable(e){const t=e?.shadowRoot?.querySelector("table")??null;t!==this.tableObserved&&(this.tro??=new ResizeObserver(()=>this.scheduleFit()),this.tro.disconnect(),this.tableObserved=t,t&&this.tro.observe(t))}refit(e){e&&(this.dropCols=0),this.fitRows=null,this.scheduleFit()}scheduleFit(){cancelAnimationFrame(this.fitRaf),this.fitRaf=requestAnimationFrame(()=>void this.fit())}async fit(){const e=this.renderRoot.querySelector(".layout"),t=this.renderRoot.querySelector("[data-handover-register]"),r=t?.querySelector("sw-table");if(!e||!t)return;const n=this.dropCols,i=this.per;if(await r?.updateComplete,this.isUpdatePending||n!==this.dropCols||i!==this.per)return;if(this.watchTable(r),r&&r.scrollWidth-r.clientWidth>1&&this.dropCols<me){this.dropCols+=1;return}const a=!!this.wideMq?.matches&&!this.phone,o=this.renderRoot.querySelector(".rcol"),p=o?.firstElementChild,m=a&&!!o&&!!p&&p.offsetHeight>o.clientHeight+1;if(m!==this.reportScrolls&&(this.reportScrolls=m),!a||!r)return;const l=t.getBoundingClientRect().bottom-e.getBoundingClientRect().bottom;if(l<=1)return;const w=[...r.shadowRoot?.querySelectorAll("[data-register-row]")??[]],C=Math.max(1,...w.map(q=>q.offsetHeight)),b=Math.max(1,Math.min(w.length,this.per)-Math.ceil(l/C));b>=this.per||(this.page=Math.floor((this.page-1)*this.per/b)+1,this.fitRows=b)}async load(){try{const[e,t]=await Promise.all([_(),x()]);this.summary=e,this.register=t,this.loadState="ready"}catch(e){this.loadState=e instanceof H&&e.status===403?"forbidden":"error"}}flash(e,t){this.note={tone:e,text:t},window.clearTimeout(this.noteTimer),this.noteTimer=window.setTimeout(()=>{this.note=null},6e3)}async download(){if(!this.busy){this.busy=!0;try{await se(this.copy,this.pdfLang),this.flash("ok",s("downloaded"))}catch(e){this.flash("err",s("downloadFailed",{error:$(e)}))}finally{this.busy=!1}}}openEdit(e){this.editing=e,this.draft=ne(e),this.editError=""}setDraft(e,t){this.draft={...this.draft,[e]:t},this.editError=""}async saveEdit(e=!1){const t=this.editing;if(!t||this.busy)return;const r=e?{installed_on:"",warranty_until:"",supplier_note:"",serial:""}:this.draft,n=le(r);if(n){this.editError=s(n.reason==="order"?"errOrder":n.reason==="long"?"errLong":"errDate");return}this.busy=!0;try{const i=await te(t.kind,t.device_id,r);this.register&&(this.register={...this.register,devices:this.register.devices.map(a=>a.kind===t.kind&&a.device_id===t.device_id?{...a,...i.device}:a)}),this.editing=null,this.flash("ok",s("saved")),this.refreshSummary()}catch(i){this.editError=s("saveFailed",{error:$(i)})}finally{this.busy=!1}}async refreshSummary(){try{this.summary=await _()}catch{}}openSettings(){this.summary&&(this.settingsDraft={...this.summary.settings},this.settingsError="",this.invalid=[],this.settingsOpen=!0)}async saveSettingsDraft(){if(!this.summary||this.busy)return;const{changes:e,invalid:t}=de(this.summary.settings,this.settingsDraft);if(this.invalid=t,t.length){this.settingsError=s("settingsInvalid");return}if(!Object.keys(e).length){this.settingsOpen=!1;return}this.busy=!0;try{const r=await ee(e);this.summary={...this.summary,settings:r.settings},this.settingsOpen=!1,this.flash("ok",s("settingsSaved"));const[n,i]=await Promise.all([_(),x()]);this.summary=n,this.register=i}catch(r){this.settingsError=s("settingsFailed",{error:$(r)})}finally{this.busy=!1}}renderReport(e,t){const r=re(e.settings,this.copy),n=e.readiness,i=(o,p,m=!1,l="")=>d`<div class="kpi ${m?"warn":""}" data-handover-kpi=${l}><span>${o}</span><b>${p}</b></div>`,a=(o,p,m,l,w)=>d`<li data-on=${o?"true":"false"} data-handover-includes=${l}>${s(o?p:m,w)}</li>`;return d`<sw-card heading=${s("reportTitle")} data-handover-report>
      <p class="site" data-handover-site>${e.site_name||s("siteUnnamed")}${t&&!f()?` · ${s("demo")}`:""}</p>
      <div class="kpis">
        ${i(s("kRecorders"),e.counts.recorders,!1,"recorders")}${i(s("kCameras"),e.counts.cameras,!1,"cameras")}
        ${i(s("kOnline"),e.counts.online,!1,"online")}${i(s("kOffline"),e.counts.offline,e.counts.offline>0,"offline")}
        ${i(s("kScore"),`${n.score}/100`,!n.advice_met,"score")}${i(s("kIssues"),e.issues,e.issues>0,"issues")}
      </div>
      <p class="small" data-handover-advice>${s(n.advice_met?"adviceMet":"adviceNotMet",{advice:n.advice_score})} <a href="#/system/readiness">${s("readinessLink")}</a></p>
      ${e.counts.disabled?d`<p class="small" data-handover-disabled>${s("disabledNote",{n:e.counts.disabled})}</p>`:g}
      <div class="choices">
        <div class="choice"><span>${s("copyLabel")}</span>
          <sw-segmented size="sm" radio label=${s("copyLabel")} .value=${this.copy} data-handover-copy
            .options=${[{value:"installer",label:s("copyInstaller")},{value:"customer",label:s("copyCustomer")}]}
            @change=${o=>{this.copy=o.detail.value}}></sw-segmented></div>
        <div class="choice"><span>${s("langLabel")}</span>
          <sw-segmented size="sm" radio label=${s("langLabel")} .value=${this.pdfLang} data-handover-lang
            .options=${[{value:"he",label:s("langHe")},{value:"en",label:s("langEn")}]}
            @change=${o=>{this.pdfLang=o.detail.value}}></sw-segmented></div>
      </div>
      <p class="small">${s("inThisCopy")}</p>
      <ul class="incl" data-handover-includes-list>
        ${a(r.pictures,"incPicturesOn","incPicturesOff","pictures")}
        ${a(r.serials,"incSerialOn","incSerialOff","serials")}
        ${a(r.network,"incNetworkOn","incNetworkOff","network")}
        ${a(r.register,"incRegisterOn","incRegisterOff","register",{n:e.equipment.recorded})}
        ${a(r.issues,"incIssuesOn","incIssuesOff","issues")}
      </ul>
      <div class="dl">
        <sw-button variant="primary" icon="download" ?disabled=${this.busy||!e.can_generate} data-handover-download @click=${()=>void this.download()}>
          ${this.busy?s("downloading"):s("download")}</sw-button>
      </div>
      <p class="small">${e.can_generate?s("downloadHint"):s("noGenerate")}</p>
    </sw-card>`}columns(e,t){const r=[{key:"name",label:s("colDevice"),kind:"truncate",card:"title",cellTitle:i=>i.name,render:i=>d`<span class="t1">${i.name}</span><span class="t2">${[s(R[i.kind]??"kindCamera"),i.model].filter(Boolean).join(" · ")}</span>`},{key:"installed_on",label:s("colInstalled"),kind:"num",card:"meta",render:i=>v(i.installed_on)||s("notRecorded")},{key:"warranty_until",label:s("colWarranty"),card:"badge",render:i=>{const a=M(i.warranty_days_left,t);if(a==="none")return s("notRecorded");const o=i.warranty_days_left??0;return a==="soon"?d`<span class="num">${v(i.warranty_until)}</span><br><sw-badge kind="stale" data-warranty="soon" label=${o===0?s("warrantyToday"):s("warrantySoon",{n:o})}></sw-badge>`:a==="ended"?d`<span class="num">${v(i.warranty_until)}</span><br><sw-badge kind="offline" data-warranty="ended" label=${s("warrantyEnded")}></sw-badge>`:d`<span class="num" data-warranty="ok">${v(i.warranty_until)}</span>`}},{key:"supplier_note",label:s("colSupplier"),kind:"truncate",hideBelow:"tablet",card:"meta",render:i=>i.supplier_note||s("notRecorded")}];e&&(r.push({key:"serial",label:s("colSerial"),kind:"truncate",hideBelow:"tablet",card:"hide",cellTitle:i=>S(i).value,render:i=>{const a=S(i);if(a.source==="none")return s("notRecorded");const o=a.source==="typed"?s("serialTyped"):a.readAt?s("serialFromDeviceAt",{at:a.readAt.slice(0,10)}):s("serialFromDevice");return d`<span class="t1" dir="ltr">${a.value}</span><span class="t2" data-serial-source=${a.source}>${o}</span>`}}),r.push({key:"actions",label:"",kind:"actions",card:"hide",render:i=>d`<sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${`${s("edit")} · ${i.name}`} data-register-edit=${`${i.kind}:${i.device_id}`} @click=${a=>{a.stopPropagation(),this.openEdit(i)}}></sw-button>`}));const n=[...this.dropCols>=1?["supplier_note"]:[],...this.dropCols>=3?["serial"]:[]];return r.filter(i=>!n.includes(i.key))}renderRegister(e,t){const r=e.warranty_notice_days,n=k(e.devices,this.filter,r),i=this.phone?Q:t?V:E;this.per=this.phone?i:Math.min(i,this.fitRows??i);const a=ae(n,this.page,this.per),o=k(e.devices,"soon",r).length,p=l=>k(e.devices,l,r).length,m=["all","recorder","camera","station","soon"].filter(l=>l==="all"||l===this.filter||p(l)>0).map(l=>({value:l,label:s(l==="all"?"filterAll":l==="recorder"?"filterRecorders":l==="camera"?"filterCameras":l==="station"?"filterStations":"filterSoon"),count:l==="all"?0:p(l)}));return d`<sw-card heading=${s("registerTitle")} subheading=${s("registerSub")} data-handover-register>
      ${this.note?d`<div class="msg ${this.note.tone} note" role=${this.note.tone==="err"?"alert":"status"} data-handover-note>${this.note.text}</div>`:g}
      ${o&&r?d`<div class="msg warn note" role="status" data-handover-soon>${s("soonNote",{n:o,days:r})}</div>`:g}
      ${e.devices.length?d`<sw-segmented class="filters" size="sm" label=${s("registerTitle")} .value=${this.filter} .options=${m} data-register-filter
          @change=${l=>{this.filter=l.detail.value,this.page=1}}></sw-segmented>`:g}
      ${a.rows.length?d`<sw-table dense .columns=${this.columns(e.can_edit,r)} .rows=${a.rows} rowKey="device_id" ?static-rows=${!e.can_edit}
            .rowAttrs=${l=>({"data-register-row":`${String(l.kind)}:${String(l.device_id)}`})}
            @row-select=${l=>{e.can_edit&&this.openEdit(l.detail.row)}}></sw-table>`:d`<sw-state-panel icon="check" compact bare state="empty" heading=${s("registerEmpty")} data-register-empty></sw-state-panel>`}
      <div class="foot">
        <p class="small">${e.can_edit?s("privacyNote"):s("readOnlyNote")}</p>
        ${a.pages>1?d`<sw-pager data-register-pager .page=${a.page} .pages=${a.pages} @page-change=${l=>{this.page=l.detail.page}}></sw-pager>`:g}
      </div>
    </sw-card>`}serialHint(e){return e?.device_serial?s("fSerialDeviceHint",{serial:e.device_serial,at:S(e).readAt||s("notRecorded")}):s("fSerialHint")}renderEditDialog(){const e=this.editing,t=(r,n,i)=>d`<input type=${n} .value=${this.draft[r]} maxlength=${i} data-register-field=${r}
      dir=${n==="date"||r==="serial"?"ltr":"auto"} @input=${a=>this.setDraft(r,a.target.value)} />`;return d`<sw-dialog ?open=${!!e} heading=${s("editTitle")} subheading=${e?`${e.name} · ${s(R[e.kind]??"kindCamera")}`:""} ?locked=${this.busy}
        @close=${()=>{this.editing=null}} data-register-dialog>
      <div class="form">
        <div class="two">
          <sw-field label=${s("fInstalled")}>${t("installed_on","date",10)}</sw-field>
          <sw-field label=${s("fWarranty")}>${t("warranty_until","date",10)}</sw-field>
        </div>
        <sw-field label=${s("fSupplier")} hint=${s("fSupplierHint")}>${t("supplier_note","text",200)}</sw-field>
        <sw-field label=${s("fSerial")} hint=${this.serialHint(e)}>${t("serial","text",64)}</sw-field>
        ${this.editError?d`<p class="err" role="alert" data-register-error>${this.editError}</p>`:g}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" ?disabled=${this.busy} data-register-clear @click=${()=>void this.saveEdit(!0)}>${s("clearAll")}</sw-button>
        <sw-button variant="ghost" @click=${()=>{this.editing=null}}>${s("cancel")}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-register-save @click=${()=>void this.saveEdit()}>${this.busy?s("saving"):s("save")}</sw-button>
      </div>
    </sw-dialog>`}renderSettingsDialog(){const e=(t,r)=>{this.settingsDraft={...this.settingsDraft,[t]:r},this.settingsError=""};return d`<sw-dialog ?open=${this.settingsOpen} wide heading=${s("settings")} subheading=${s("settingsSub")} ?locked=${this.busy}
        @close=${()=>{this.settingsOpen=!1}} data-handover-settings>
      <div class="form">
        ${D.map(t=>{const r=s(pe[t.key]),n=this.invalid.includes(t.key);return t.type==="bool"?d`<div class="sw-row"><span>${r}</span><sw-toggle size="sm" labelHidden label=${r} .checked=${this.settingsDraft[t.key]===!0}
              data-handover-setting=${t.key} @change=${i=>e(t.key,W(i))}></sw-toggle></div>`:t.type==="num"?d`<sw-field label=${r} unit=${s(t.unit)} hint=${t.key==="handover.warranty_notice_days"?s("sWarrantyHint"):""}>
              <input inputmode="numeric" dir="ltr" .value=${String(this.settingsDraft[t.key]??"")} aria-invalid=${n?"true":"false"} data-handover-setting=${t.key}
                @input=${i=>{const a=i.target.value.trim();e(t.key,/^\d+$/.test(a)?Number(a):a)}} /></sw-field>`:d`<sw-field label=${r} hint=${s("sSiteNameHint")}><input type="text" maxlength=${t.max} .value=${String(this.settingsDraft[t.key]??"")}
            aria-invalid=${n?"true":"false"} data-handover-setting=${t.key} @input=${i=>e(t.key,i.target.value)} /></sw-field>`})}
        <p class="small">${s("privacyNote")}</p>
        ${this.settingsError?d`<p class="err" role="alert" data-handover-settings-error>${this.settingsError}</p>`:g}
      </div>
      <div slot="footer" class="dfoot">
        <sw-button variant="ghost" @click=${()=>{this.settingsOpen=!1}}>${s("cancel")}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy} data-handover-settings-save @click=${()=>void this.saveSettingsDraft()}>${this.busy?s("saving"):s("save")}</sw-button>
      </div>
    </sw-dialog>`}render(){const e=X(),t=Y(e,s("title")),r=K("handover",e,this.phone),n=e.length>1,i=n?"":G("הגדרות");if(this.loadState==="loading")return d`<sw-page crumbs=${i} heading=${t} subheading=${n?"":s("sub")} data-handover data-state="loading">${r}
        <sw-state-panel state="loading" heading=${s("loading")}></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.summary||!this.register){const p=this.loadState==="forbidden";return d`<sw-page crumbs=${i} heading=${t} data-handover data-state=${this.loadState}>${r}
        <sw-state-panel icon="list" state=${p?"forbidden":"error"} heading=${p?s("forbiddenTitle"):s("errorTitle")}
          hint=${p?s("forbiddenHint"):s("errorHint")} actionLabel=${p?"":s("retry")} @action=${()=>{this.loadState="loading",this.load()}}></sw-state-panel></sw-page>`}const a=this.summary,o=n?"":`${s("sub")}${f()?"":` · ${s("demo")}`}`;return d`<sw-page wide crumbs=${i} heading=${t} subheading=${o} data-handover data-state="ready">
      ${a.can_configure?d`<span slot="actions"><sw-button icon="wrench" data-handover-open-settings @click=${()=>this.openSettings()}>${s("settings")}</sw-button></span>`:g}
      ${r}
      <div class="layout" ?data-tight=${this.dropCols>=2}><div class="rcol" ?data-scrolls=${this.reportScrolls}>${this.renderReport(a,n)}</div>${this.renderRegister(this.register,n)}</div>
      ${this.renderEditDialog()}${a.can_configure?this.renderSettingsDialog():g}
    </sw-page>`}};c.styles=[U,B`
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
       document and the shell never scroll (fit(): the register pages what its card holds; the report column scrolls inside itself only
       on a screen shorter than the report card, e.g. 1024x768 and 1366x768; at 1440x900 it fits and nothing changes) */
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
      .rcol {
        align-self: stretch;
        min-block-size: 0;
      }
      /* the fit's second step also gives the register 20 px of the report column (which then scrolls inside itself anyway) */
      .layout[data-tight] {
        grid-template-columns: minmax(0, calc(var(--sw-s-10) * 6.5)) minmax(0, 1fr);
      }
      .rcol[data-scrolls] {
        overflow-y: auto;
        scrollbar-width: thin;
      }
    }
    .site {
      margin: 0 0 var(--sw-s-2);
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
    .dl {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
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
  `];h([u()],c.prototype,"loadState",2);h([u()],c.prototype,"summary",2);h([u()],c.prototype,"register",2);h([u()],c.prototype,"copy",2);h([u()],c.prototype,"pdfLang",2);h([u()],c.prototype,"filter",2);h([u()],c.prototype,"page",2);h([u()],c.prototype,"busy",2);h([u()],c.prototype,"note",2);h([u()],c.prototype,"editing",2);h([u()],c.prototype,"draft",2);h([u()],c.prototype,"editError",2);h([u()],c.prototype,"settingsOpen",2);h([u()],c.prototype,"settingsDraft",2);h([u()],c.prototype,"settingsError",2);h([u()],c.prototype,"invalid",2);h([u()],c.prototype,"phone",2);h([u()],c.prototype,"fitRows",2);h([u()],c.prototype,"dropCols",2);h([u()],c.prototype,"reportScrolls",2);c=h([j("system-handover")],c);export{c as SystemHandover};
