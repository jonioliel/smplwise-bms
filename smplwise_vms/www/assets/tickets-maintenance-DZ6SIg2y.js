import{b as a,n as A,E as g,o as p,a as O,eG as v,z as f,c as D,A as d,eT as X,q as P,kB as Ae,A9 as Me,as as $e,Aa as Be,Ab as Fe,bQ as ve,eA as Se,av as je,O as Re,W as ze,Ac as Ue,e5 as Ie,b6 as Ve,K as He,eD as Ke,eE as Ge,eF as Ye,e_ as We}from"./index-LeUZ8XWs.js";import{b as Je}from"./bubble-chrome-B0pdc-Tw.js";import{m as i}from"./maintenance-C9vqCEfy.js";import{e as c,a as ne,T as me,E as Qe,b as ge}from"./emergency-CCkLVP6V.js";import{e as I,S as Xe}from"./emergency-C-mcQhog.js";import{h as Ze,g as T,j as E,l as q,b as F,k as re,n as De,t as B,p as j,q as Q,u as de,v as et,w as tt,x as be,y as we,z as st,A as oe,B as at,C as it,P as nt,D as rt,E as ye,F as ke,G as ot,H as _e,I as lt,J as dt,K as ct,L as G,M as ce,N as pt,S as ht,O as ut,Q as mt}from"./model-CAZINeH2.js";import"./sw-place-tree-C5ytx-IS.js";import"./sw-pager-ChTnF6aJ.js";import"./sw-table-DgZXAv8x.js";import{P as fe}from"./page-fit-U9f7jqoM.js";import{m as R}from"./styles-kgAMMrai.js";import"./round-run-u6cyfe5T.js";import{T as Ne}from"./toast-controller-BPX0Tkjm.js";import{q as vt}from"./qrcode-CWKHzRGU.js";import{c as ft}from"./confirm-dialog-CvVOBNn_.js";import"./sw-logo-art-PLtEZJxU.js";import"./long-lists-CGfnyTzv.js";import"./styles-CC9wyix9.js";const $t=A`
  .sr-h1 {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0 0 0 0);
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  .pg-h1 {
    margin: 0;
    font-family: var(--sw-font-heading, var(--sw-font));
    font-size: var(--sw-h1, var(--sw-fs-2xl));
    font-weight: var(--sw-h1-weight, var(--sw-fw-semibold));
    line-height: 1.2;
    letter-spacing: var(--sw-h1-tracking, -0.01em);
    color: var(--sw-heading, var(--sw-text));
  }
  @media (max-width: 767px) {
    .pg-h1 {
      font-size: var(--sw-h1-phone, var(--sw-fs-xl));
    }
  }
`;function gt(e,t=!1){return t?a`<h1 class="pg-h1 lead-head" data-page-heading>${e}</h1>`:a`<h1 class="sr-h1" data-page-heading>${e}</h1>`}var bt=Object.defineProperty,wt=Object.getOwnPropertyDescriptor,x=(e,t,n,r)=>{for(var s=r>1?void 0:r?wt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&bt(t,n,s),s};const pe=()=>{const e=new Date,t=n=>String(n).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`};function yt(e,t,n){const r=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!r)return"";const s=Number(r[1]),o=Number(r[2])-1,l=Number(r[3]),h=J=>String(J).padStart(2,"0");if(t==="day"||t==="week"){const J=new Date(Date.UTC(s,o,l+n*(t==="week"?7:1)));return`${J.getUTCFullYear()}-${h(J.getUTCMonth()+1)}-${h(J.getUTCDate())}`}const u=t==="year"?n*12:n,k=s+Math.floor((o+u)/12),ae=(o+u)%12,m=new Date(Date.UTC(k,ae+1,0)).getUTCDate();return`${k}-${h(ae+1)}-${h(Math.min(l,m))}`}let w=class extends O{constructor(){super(...arguments),this.taskId="",this.mode="view",this.task=null,this.records=[],this.error="",this.busy=!1,this.formError="",this.confirmDelete=!1,this.fileBusy=!1,this.fileError="",this.confirmFile=null,this.f={performed_on:"",valid_until:"",next_due:"",note:""}}willUpdate(e){e.has("taskId")&&this.taskId&&this.load()}async load(){try{const[e,t]=await Promise.all([v.task(this.taskId),v.records(this.taskId).catch(()=>({items:[]}))]);this.task=e,this.records=t.items,this.error="";const n=e.kind==="certificate"||e.kind==="vendor_document";this.f={performed_on:pe(),valid_until:n&&e.interval?yt(pe(),e.interval.unit,e.interval.count):"",next_due:"",note:""}}catch(e){this.error=f(e)}}close(){this.dispatchEvent(new CustomEvent("close"))}emit(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t}))}async complete(){const e=this.task;if(!e)return;const t=e.kind==="certificate"||e.kind==="vendor_document";if(t&&!e.interval&&!this.f.valid_until){this.formError=i("fRequired");return}this.busy=!0,this.formError="";try{await v.complete(e.id,{performed_on:this.f.performed_on||void 0,...t&&this.f.valid_until?{valid_until:this.f.valid_until}:{},...!t&&this.f.next_due?{next_due:this.f.next_due}:{},...this.f.note.trim()?{note:this.f.note.trim()}:{},revision:e.revision}),this.emit("changed",i(t?"renewedToast":"doneToast")),this.close()}catch(n){n instanceof D&&n.code==="revision_conflict"?(this.formError=i("conflict"),await this.load()):this.formError=f(n)}finally{this.busy=!1}}async setActive(e){const t=this.task;if(t){this.busy=!0;try{await v.update(t.id,{active:e,revision:t.revision}),this.emit("changed",i(e?"resumedToast":"pausedToast")),await this.load()}catch(n){this.formError=f(n)}finally{this.busy=!1}}}async removeTask(){const e=this.task;if(e){this.busy=!0;try{await v.remove(e.id),this.emit("removed",i("removedToast"))}catch(t){this.formError=f(t),this.busy=!1}}}async uploadFile(e){const t=this.task,n=e.files?.[0];if(e.value="",!(!t||!n)){this.fileBusy=!0,this.fileError="";try{await v.uploadFile(t.id,n),this.emit("changed",i("fileAddedToast")),await this.load()}catch(r){this.fileError=f(r)}finally{this.fileBusy=!1}}}async downloadFile(e){if(this.task){this.fileError="";try{await v.downloadFile(this.task.id,e)}catch(t){this.fileError=f(t)}}}async removeFile(e){const t=this.task;if(t){this.fileBusy=!0,this.fileError="";try{await v.removeFile(t.id,e.id),this.confirmFile=null,this.emit("changed",i("fileRemovedToast")),await this.load()}catch(n){this.fileError=f(n)}finally{this.fileBusy=!1}}}filesPanel(e){if(e.kind!=="certificate"&&e.kind!=="vendor_document")return d;const t=e.files??[];return a`<div class="panel" data-maint-files><div class="hd"><h4>${i("filesTitle")}</h4><span class="sp"></span>
        ${e.can.edit?a`<label class="btn sm" aria-disabled=${String(this.fileBusy)}><sw-icon name="plus" size="14"></sw-icon>${this.fileBusy?i("fileUploading"):i("fileAdd")}
          <input type="file" hidden accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" ?disabled=${this.fileBusy} data-maint-file-input @change=${n=>void this.uploadFile(n.target)}></label>`:d}</div>
      ${t.length?a`<ul class="hist" data-maint-file-list>${t.map(n=>a`<li data-maint-file=${n.id}><span class="t"><b>${n.name}</b><span class="mut"> · ${Ze(n.bytes)}</span></span>
          <button type="button" class="btn sm" data-maint-file-download @click=${()=>void this.downloadFile(n)}><sw-icon name="download" size="14"></sw-icon>${i("fileDownload")}</button>
          ${e.can.edit?a`<button type="button" class="btn sm ghost" aria-label=${`${i("fileRemove")} ${n.name}`} data-maint-file-remove @click=${()=>{this.confirmFile=n}}><sw-icon name="trash" size="14"></sw-icon></button>`:d}</li>`)}</ul>`:a`<div class="mut" data-maint-files-empty>${i("filesEmpty")}</div>`}
      ${e.can.edit?a`<div class="mut">${i("fileHint")}</div>`:d}
      ${this.fileError?a`<div class="alert err" role="alert" data-maint-file-error>${this.fileError}</div>`:d}
      ${this.confirmFile?a`<div class="alert err" role="alertdialog" data-maint-file-confirm><sw-icon name="warning" size="18"></sw-icon><div>${i("fileRemoveConfirm",{n:this.confirmFile.name})}
        <div class="acts"><button type="button" class="btn sm dng" ?disabled=${this.fileBusy} data-maint-file-remove-yes @click=${()=>void this.removeFile(this.confirmFile)}>${i("fileRemove")}</button>
        <button type="button" class="btn sm" @click=${()=>{this.confirmFile=null}}>${i("cancel")}</button></div></div></div>`:d}
    </div>`}async startRound(){const e=this.task;if(e){if(e.open_run_id){this.emit("start-run",e.open_run_id);return}this.busy=!0;try{this.emit("start-run",(await v.startRun(e.id)).id)}catch(t){const n=t instanceof D?t.body?.details?.run_id:void 0;n?this.emit("start-run",n):this.formError=f(t)}finally{this.busy=!1}}}histLine(e){let t,n="ok";if(e.kind==="run"){const o=Object.values(e.answers??{}).filter(l=>l?.ok===!1).length;e.status==="cancelled"?(t=i("histRunCancelled"),n="unk"):e.status==="open"?(t=i("histRunOpen"),n="acc"):o?(t=i("histRunIssues",{n:o}),n="alarm"):t=i("histRunOk")}else e.valid_until?t=i("histRenewed",{d:T(e.valid_until)}):t=e.due_after?i("histDone",{d:T(e.due_after)}):i("histDoneNoNext");const r=e.performed_on?T(e.performed_on):E(e.started_at),s=e.ticket_ids?.length&&e.kind==="completion"?i("histViaTicket"):e.note;return a`<li data-look=${n} data-maint-hist=${e.id}><span class="dot" aria-hidden="true"></span><span class="t">${t}${s?a`<span class="mut"> · ${s}</span>`:d}</span>
      <span class="w">${[r,e.finished_by_name||e.started_by_name].filter(Boolean).join(" · ")}</span></li>`}completePanel(e){if(e.kind==="round")return!e.can.start_round&&!e.open_run_id?d:a`<div class="panel" data-maint-round-start><div class="hd"><h4>${i("kindRound")}</h4></div>
        <button type="button" class="btn pri big" ?disabled=${this.busy} data-maint-start @click=${()=>void this.startRound()}>${i(e.open_run_id?"continue":"scanStartRound")}</button></div>`;if(!e.can.complete||!e.active)return d;const t=e.kind==="certificate"||e.kind==="vendor_document";return a`<div class="panel" data-maint-complete><div class="hd"><h4>${i(t?"renewal":"doneTitle")}</h4></div>
      <div class="form">
        <div class="fld"><label for="po">${i(t?"performedOn":"performedOnPlan")}</label><input id="po" class="inp num" type="date" lang=${X()} max=${pe()} .value=${this.f.performed_on}
          @input=${n=>{this.f={...this.f,performed_on:n.target.value}}}></div>
        ${t?a`<div class="fld"><label for="vu">${i("newValidUntil")}</label><input id="vu" class="inp num" type="date" lang=${X()} .value=${this.f.valid_until} data-maint-valid-until
            @input=${n=>{this.f={...this.f,valid_until:n.target.value}}}></div>`:e.can.edit?a`<div class="fld"><label for="nd">${i("nextDueOverride")}</label><input id="nd" class="inp num" type="date" lang=${X()} .value=${this.f.next_due}
            @input=${n=>{this.f={...this.f,next_due:n.target.value}}}></div>`:d}
        <div class="fld"><label for="nt">${i("note")}</label><input id="nt" class="inp" maxlength="300" .value=${this.f.note} @input=${n=>{this.f={...this.f,note:n.target.value}}}></div>
        ${this.formError?a`<div class="alert err" role="alert">${this.formError}</div>`:d}
        <button type="button" class="btn pri" ?disabled=${this.busy} data-maint-save-complete @click=${()=>void this.complete()}>${i(t?"saveRenewal":"saveDone")}</button>
      </div></div>`}body(e){const t=e.kind==="certificate"||e.kind==="vendor_document",n=q(e),r=e.elevator_name?["elevator",e.elevator_name]:e.generator_name?["generator",e.generator_name]:e.entity_name?["device",e.entity_name]:null,s=e.ticket_error?i(`ticketErr_${e.ticket_error}`):"";return a`<div class="two">
      <div>
        <div class="panel" data-look=${n} data-maint-due>
          <div class="hd"><div><div class="mut">${i(t?"validUntil":"dueBy")}</div><div class="bigdate">${e.due_date?T(e.due_date):i("dash")}${e.due_date&&e.due_time?a` <span data-maint-hour>${e.due_time}</span>`:d}</div></div><span class="sp"></span>
            <span class="badge">${F(e)}</span></div>
          <dl class="kv">
            ${r?a`<dt>${i(r[0])}</dt><dd>${r[1]}</dd>`:d}
            ${e.kind==="vendor_document"?a`<dt>${i("fDocType")}</dt><dd>${re(e.doc_type)}</dd>`:a`<dt>${i("fCategory")}</dt><dd>${De(e.category)}</dd>`}
            ${e.owner_name?a`<dt>${i("owner")}</dt><dd>${e.owner_name}</dd>`:e.owner_team?a`<dt>${i("owner")}</dt><dd data-maint-team ?data-unassigned=${e.unassigned}>${e.unassigned?a`<span class="chip" data-look="warn">${B(e)}</span>`:B(e)}</dd>`:d}
            <dt>${i("reminder")}</dt><dd>${e.lead_days?i("reminderDays",{n:e.lead_days}):i("reminderSameDay")}</dd>
            ${this.access.ticketsOn&&(e.auto_ticket||e.ticket_id)?a`<dt>${i("requestRow")}</dt><dd data-maint-request-row>${e.auto_ticket?i("requestAuto"):""}
              ${e.ticket_id?a` · <a href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`}>${i("requestLast")}</a>`:d}${s?a`<div class="mut">${s}</div>`:d}</dd>`:d}
          </dl>
        </div>
        ${e.notes?a`<div class="panel"><div class="hd"><h4>${i("notes")}</h4></div><div style="white-space:pre-line">${e.notes}</div></div>`:d}
        ${e.vendor_id&&e.vendor_name?a`<button type="button" class="btn ghost" data-maint-open-vendor @click=${()=>this.emit("open-vendor",e.vendor_id)}>${i("colVendor")}: ${e.vendor_name}</button>`:d}
      </div>
      <div>
        ${this.completePanel(e)}
        ${this.filesPanel(e)}
        <div class="panel"><div class="hd"><h4>${i("history")}</h4></div>
          ${this.records.length?a`<ol class="hist" data-maint-history>${this.records.map(o=>this.histLine(o))}</ol>`:a`<div class="mut">${i("historyEmpty")}</div>`}
        </div>
      </div>
    </div>
    ${this.confirmDelete?a`<div class="alert err" role="alertdialog" data-maint-confirm-delete><sw-icon name="warning" size="18"></sw-icon><div>${i("removeConfirm",{t:e.title})}
      <div class="acts"><button type="button" class="btn sm dng" ?disabled=${this.busy} data-maint-delete-yes @click=${()=>void this.removeTask()}>${i("removeYes")}</button>
      <button type="button" class="btn sm" @click=${()=>{this.confirmDelete=!1}}>${i("cancel")}</button></div></div></div>`:d}`}render(){const e=this.task,t=e?[j(e.kind),Q(e.interval),e.place?.name,e.vendor_name].filter(Boolean).join(" · "):"";return a`<sw-dialog open xl heading=${e?.title??""} subheading=${t} data-maint-sheet=${this.taskId} @close=${()=>this.close()}>
      ${this.error?a`<sw-state-panel state="error" heading=${this.error} compact></sw-state-panel>`:e?this.body(e):a`<div class="skl" aria-busy="true" aria-label=${i("loading")}></div>`}
      ${e?a`<div class="foot" slot="footer">
        ${e.can.edit?a`<button type="button" class="btn ghost" ?disabled=${this.busy} data-maint-pause @click=${()=>void this.setActive(!e.active)}>${i(e.active?"pause":"resume")}</button>
          <button type="button" class="btn ghost" data-maint-delete @click=${()=>{this.confirmDelete=!0}}>${i("remove")}</button>`:d}
        <span class="sp"></span>
        ${e.can.edit?a`<button type="button" class="btn" data-maint-edit @click=${()=>this.emit("edit",{kind:e.kind,id:e.id})}><sw-icon name="edit" size="14"></sw-icon>${i("edit")}</button>`:d}
        <button type="button" class="btn" @click=${()=>this.close()}>${i("close")}</button>
      </div>`:d}
    </sw-dialog>`}updated(e){if(e.has("task")&&this.task&&this.mode==="complete"){const t=this.renderRoot.querySelector("[data-maint-valid-until], #po");requestAnimationFrame(()=>t?.focus())}}};w.styles=R;x([g()],w.prototype,"taskId",2);x([g()],w.prototype,"mode",2);x([g({attribute:!1})],w.prototype,"access",2);x([p()],w.prototype,"task",2);x([p()],w.prototype,"records",2);x([p()],w.prototype,"error",2);x([p()],w.prototype,"busy",2);x([p()],w.prototype,"formError",2);x([p()],w.prototype,"confirmDelete",2);x([p()],w.prototype,"fileBusy",2);x([p()],w.prototype,"fileError",2);x([p()],w.prototype,"confirmFile",2);x([p()],w.prototype,"f",2);w=x([P("maint-task-sheet")],w);var kt=Object.defineProperty,_t=Object.getOwnPropertyDescriptor,S=(e,t,n,r)=>{for(var s=r>1?void 0:r?_t(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&kt(t,n,s),s};const xt={certificate:"formNewCert",vendor_document:"formNewDoc",preventive:"formNewPlan",round:"formNewRound"};let _=class extends O{constructor(){super(...arguments),this.kind="certificate",this.taskId=null,this.ticketsOn=!1,this.presetVendor="",this.opts=null,this.prev=null,this.d=de("certificate"),this.errors={},this.error="",this.busy=!1,this.loaded=!1}willUpdate(e){(e.has("kind")||e.has("taskId"))&&!this.loaded&&this.load(),e.has("presetVendor")&&this.presetVendor&&(this.d={...this.d,vendor_id:this.presetVendor})}async load(){this.loaded=!0;try{const[e,t]=await Promise.all([v.options(),this.taskId?v.task(this.taskId):Promise.resolve(null)]);this.opts=e,this.prev=t,this.d=t?et(t):{...de(this.kind),vendor_id:this.presetVendor||""}}catch(e){this.error=f(e)}}set(e,t){if(this.d={...this.d,[e]:t},this.errors[e]){const{[e]:n,...r}=this.errors;this.errors=r}}async save(){const e={...tt(this.d),...this.teamError()};if(this.errors=e,!Object.keys(e).length){this.busy=!0,this.error="";try{const t=this.prev?await v.update(this.prev.id,be(this.d,this.prev)):await v.create(be(this.d));this.dispatchEvent(new CustomEvent("saved",{detail:{id:t.id,text:i("saved")}}))}catch(t){if(t instanceof D&&t.status===422){const n=Ae(t)[0];n&&(this.errors={...this.errors,[n==="interval"?"every":n]:n==="owner_team_id"?"fTeamPlace":n==="due_time"?"fBadTime":"fRequired"})}t instanceof D&&t.code==="revision_conflict"?(this.error=i("conflict"),this.loaded=!1,await this.load()):this.error=f(t)}finally{this.busy=!1}}}err(e){return this.errors[e]?a`<span class="err" id=${`e-${e}`}>${i(this.errors[e])}</span>`:d}text(e,t,n=!1){return a`<div class="fld"><label for=${`f-${e}`}>${i(t)}</label>
      ${n?a`<sw-field><textarea id=${`f-${e}`} maxlength="2000" .value=${this.d[e]} @input=${r=>this.set(e,r.target.value)}></textarea></sw-field>`:a`<sw-field><input id=${`f-${e}`} maxlength="120" .value=${this.d[e]} aria-invalid=${String(!!this.errors[e])} data-maint-field=${e}
            @input=${r=>this.set(e,r.target.value)}></sw-field>`}${this.err(e)}</div>`}date(e,t){return a`<div class="fld"><label for=${`f-${e}`}>${i(t)}</label><sw-field><input id=${`f-${e}`} class="num" type="date" lang=${X()} .value=${this.d[e]} aria-invalid=${String(!!this.errors[e])}
      data-maint-field=${e} @input=${n=>this.set(e,n.target.value)}></sw-field>${this.err(e)}</div>`}teamError(){const e=this.opts?.teams?.find(t=>t.id===this.d.owner_team_id);return e&&!we(e,this.d.place,this.opts?.places??[])?{owner_team_id:"fTeamPlace"}:{}}ownerField(e,t){const n=this.d,r=t?(e.teams??[]).filter(u=>u.id===n.owner_team_id||we(u,n.place,e.places)):[],s=this.prev?.owner_team;t&&s&&s.id===n.owner_team_id&&!r.some(u=>u.id===s.id)&&r.push({id:s.id,name:st(s),building_id:null});const o=e.people.map(u=>a`<option value=${`u:${u.id}`} ?selected=${u.id===n.owner_user_id}>${u.name}</option>`),l=u=>{this.set("owner_team_id",u.startsWith("t:")?u.slice(2):""),this.set("owner_user_id",u.startsWith("u:")?u.slice(2):"")},h=a`<div class="fld"><label for="f-owner">${i("fOwner")}</label><sw-field><select id="f-owner" data-maint-field="owner" aria-invalid=${String(!!this.errors.owner_team_id)}
        aria-describedby=${this.errors.owner_team_id?"e-owner_team_id":d} @change=${u=>l(u.target.value)}>
        <option value="" ?selected=${!n.owner_user_id&&!n.owner_team_id}>${i("fOwnerNone")}</option>
        ${r.length?a`<optgroup label=${i("fOwnerTeams")}>${r.map(u=>a`<option value=${`t:${u.id}`} ?selected=${u.id===n.owner_team_id}>${i("teamWhoever",{t:u.name})}</option>`)}</optgroup>
          <optgroup label=${i("fOwnerPeople")}>${o}</optgroup>`:o}</select></sw-field>${this.err("owner_team_id")}</div>`;return t?a`<div class="row">${h}<div class="fld"><label for="f-time">${i("fTime")}</label><sw-field><input id="f-time" class="num" type="time" lang=${X()} .value=${n.due_time} data-maint-field="due_time"
        aria-describedby="f-time-h" aria-invalid=${String(!!this.errors.due_time)} @input=${u=>this.set("due_time",u.target.value)}></sw-field>
        <span class="mut" id="f-time-h">${i("fTimeHint")}</span>${this.err("due_time")}</div></div>`:h}vendorField(e){const t=e.vendors.find(s=>s.id===this.d.vendor_id),n=oe(t),r=this.d.kind==="vendor_document";return a`<div class="fld"><label for="f-vendor">${i("fVendor")}</label>
      <sw-field><select id="f-vendor" aria-invalid=${String(!!this.errors.vendor_id)} data-maint-field="vendor_id" @change=${s=>this.set("vendor_id",s.target.value)}>
        ${r?d:a`<option value="" ?selected=${!this.d.vendor_id}>${i("fVendorNone")}</option>`}
        ${r&&!this.d.vendor_id?a`<option value="" selected disabled>${i("fVendor")}</option>`:d}
        ${e.vendors.map(s=>{const o=oe(s);return a`<option value=${s.id} ?selected=${s.id===this.d.vendor_id}>${s.name}${o&&o.look!=="ok"?` · ${o.text}`:""}</option>`})}
      </select></sw-field>
      ${n&&n.look!=="ok"&&this.d.kind!=="vendor_document"?a`<span class="chip" data-look=${n.look} data-maint-vendor-mark>${n.text}</span>`:d}${this.err("vendor_id")}</div>`}assetField(e){const t=e.elevators??[],n=e.generators??[];return!t.length&&!n.length?d:a`<div class="fld"><label for="f-asset">${i("fAsset")}</label>
      <sw-field><select id="f-asset" data-maint-field="asset" @change=${r=>this.set("asset",r.target.value)}>
        <option value="" ?selected=${!this.d.asset}>${i("fAssetNone")}</option>
        ${t.length?a`<optgroup label=${i("elevator")}>${t.map(r=>a`<option value=${`elevator:${r.id}`} ?selected=${this.d.asset===`elevator:${r.id}`}>${r.name}</option>`)}</optgroup>`:d}
        ${n.length?a`<optgroup label=${i("generator")}>${n.map(r=>a`<option value=${`generator:${r.id}`} ?selected=${this.d.asset===`generator:${r.id}`}>${r.name}</option>`)}</optgroup>`:d}
      </select></sw-field></div>`}intervalField(){const e=this.d.kind==="certificate"||this.d.kind==="vendor_document";return a`<div class="row"><div class="fld"><label for="f-every">${i("fInterval")}</label>
        <sw-field><input id="f-every" class="num" inputmode="numeric" .value=${this.d.every} placeholder=${e?i("fIntervalNone"):""} aria-invalid=${String(!!this.errors.every)} data-maint-field="every"
          @input=${t=>this.set("every",t.target.value.replace(/[^0-9]/g,"").slice(0,3))}></sw-field>${this.err("every")}</div>
      <div class="fld"><label for="f-unit" class="lbl">&nbsp;</label><sw-field><select id="f-unit" aria-label=${i("fInterval")} @change=${t=>this.set("unit",t.target.value)}>
        ${Me.map(t=>a`<option value=${t} ?selected=${this.d.unit===t}>${i(`fUnit_${t}`)}</option>`)}</select></sw-field></div></div>`}checklist(){const e=this.d.checklist,t=(r,s)=>this.set("checklist",e.map((o,l)=>l===r?{...o,...s}:o)),n=r=>r.trim()===""||Number.isNaN(Number(r))?null:Number(r);return a`<div class="fld"><span class="lbl">${i("fChecklist")}</span><div class="items" data-maint-checklist>
      ${e.map((r,s)=>a`<div class="item" data-maint-item=${s}>
        <div class="fld"><label for=${`it-${r._id}`}>${i("fItemLabel")} ${s+1}</label><sw-field><input id=${`it-${r._id}`} maxlength="120" .value=${r.label} @input=${o=>t(s,{label:o.target.value})}></sw-field></div>
        <div class="fld"><label for=${`ik-${r._id}`}>${i("fItemKind")}</label><sw-field><select id=${`ik-${r._id}`} @change=${o=>t(s,{kind:o.target.value})}>
          ${["check","number","text"].map(o=>a`<option value=${o} ?selected=${(r.kind??"check")===o}>${i(o==="check"?"fItemCheck":o==="number"?"fItemNumber":"fItemText")}</option>`)}</select></sw-field></div>
        <button type="button" class="btn sm ghost" aria-label=${`${i("fItemRemove")} ${s+1}`} @click=${()=>this.set("checklist",e.filter((o,l)=>l!==s))}><sw-icon name="trash" size="14"></sw-icon></button>
        <div class="range">
          ${r.kind==="number"?a`<label class="mut" for=${`mn-${r._id}`}>${i("fItemMin")}</label><sw-field><input id=${`mn-${r._id}`} class="num" inputmode="decimal" .value=${r.min??""} @input=${o=>t(s,{min:n(o.target.value)})}></sw-field>
            <label class="mut" for=${`mx-${r._id}`}>${i("fItemMax")}</label><sw-field><input id=${`mx-${r._id}`} class="num" inputmode="decimal" .value=${r.max??""} @input=${o=>t(s,{max:n(o.target.value)})}></sw-field>`:d}
          <label class="check"><sw-toggle size="sm" labelHidden in-label label=${i("fItemRequired")} .checked=${r.required!==!1} @change=${o=>t(s,{required:$e(o)})}></sw-toggle>${i("fItemRequired")}</label>
          ${this.err(`item${s}`)}
        </div></div>`)}
      <button type="button" class="btn sm" data-maint-add-item @click=${()=>this.set("checklist",[...e,at()])}><sw-icon name="plus" size="14"></sw-icon>${i("fAddItem")}</button>
      ${this.err("checklist")}</div></div>`}fields(e){const t=this.d.kind,n=t==="preventive"||t==="round",r=it(e),s=e.defaults.lead_days[t],o=["certificate","vendor_document"];return a`<div class="form" data-maint-form=${t}>
      ${!this.taskId&&o.includes(t)?a`<sw-segmented label=${i("fKind")} data-maint-form-kind value=${t}
        @change=${l=>{const h=l.detail.value;this.d={...de(h),title:this.d.title,vendor_id:this.d.vendor_id},this.errors={}}}
        .options=${o.map(l=>({value:l,label:i(l==="certificate"?"kindCerts":"kindVendorDocs"),attrs:{"data-kind":l}}))}></sw-segmented>`:d}
      ${this.text("title","fTitle")}
      <div class="row">
        ${t==="vendor_document"?a`<div class="fld"><label for="f-doc">${i("fDocType")}</label><sw-field><select id="f-doc" data-maint-field="doc_type" @change=${l=>this.set("doc_type",l.target.value)}>
              ${Be.map(l=>a`<option value=${l} ?selected=${this.d.doc_type===l}>${re(l)}</option>`)}</select></sw-field></div>`:a`<div class="fld"><label for="f-cat">${i("fCategory")}</label><sw-field><select id="f-cat" @change=${l=>this.set("category",l.target.value)}>
              ${Fe.map(l=>a`<option value=${l} ?selected=${this.d.category===l}>${De(l)}</option>`)}</select></sw-field></div>`}
        ${t==="vendor_document"?d:a`<div class="fld"><label for="f-place">${i("fPlace")}</label><sw-field><select id="f-place" data-maint-field="place" @change=${l=>this.set("place",l.target.value)}>
          ${e.placeless||!r.length?a`<option value="" ?selected=${!this.d.place}>${i("fPlaceNone")}</option>`:d}
          ${r.map(l=>a`<option value=${l.value} ?selected=${this.d.place===l.value}>${l.label}</option>`)}</select></sw-field></div>`}
      </div>
      ${t==="vendor_document"?d:this.assetField(e)}
      ${this.vendorField(e)}
      <div class="row">${n?this.date("anchor_date","fFirstDate"):this.date("due_date","fValidUntil")}
        <div class="fld"><label for="f-lead">${i("fLead")}</label><sw-field><input id="f-lead" class="num" inputmode="numeric" .value=${this.d.lead} placeholder=${String(s)}
          aria-describedby="f-lead-h" aria-invalid=${String(!!this.errors.lead)} data-maint-field="lead" @input=${l=>this.set("lead",l.target.value.replace(/[^0-9]/g,"").slice(0,3))}></sw-field>
          <span class="mut" id="f-lead-h">${i("fLeadHint",{n:s})}</span>${this.err("lead")}</div></div>
      ${this.intervalField()}
      ${this.ownerField(e,n)}
      ${n?this.checklist():d}
      ${this.ticketsOn&&e.tickets_on&&t!=="vendor_document"?a`<div class="fld" data-maint-auto-ticket>
        <label class="check"><sw-toggle size="sm" labelHidden in-label label=${i("fAutoTicket")} .checked=${this.d.auto_ticket} @change=${l=>this.set("auto_ticket",$e(l))}></sw-toggle>${i("fAutoTicket")}</label>
        ${this.d.auto_ticket?a`<sw-field><select aria-label=${i("fDepartment")} aria-invalid=${String(!!this.errors.department_id)} data-maint-field="department_id" @change=${l=>this.set("department_id",l.target.value)}>
          <option value="" ?selected=${!this.d.department_id} disabled>${i("fDepartmentPick")}</option>${e.departments.map(l=>a`<option value=${l.id} ?selected=${l.id===this.d.department_id}>${l.name}</option>`)}</select></sw-field>${this.err("department_id")}`:d}</div>`:d}
      ${this.text("notes","fNotes",!0)}
      ${this.error?a`<div class="alert err" role="alert" data-maint-form-error>${this.error}</div>`:d}
    </div>`}render(){const e=this.opts;return a`<sw-dialog open wide heading=${this.taskId?`${i("formEdit")}: ${this.prev?.title??""}`:i(xt[this.kind])} data-maint-task-form @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      ${e?this.fields(e):this.error?a`<div class="alert err" role="alert">${this.error}</div>`:a`<div class="skl" aria-busy="true" aria-label=${i("loading")}></div>`}
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${i("cancel")}</button>
        <button type="button" class="btn pri" ?disabled=${this.busy||!e} data-maint-save @click=${()=>void this.save()}>${i(this.taskId?"fSave":"fCreate")}</button></div>
    </sw-dialog>`}};_.styles=R;S([g()],_.prototype,"kind",2);S([g()],_.prototype,"taskId",2);S([g({type:Boolean})],_.prototype,"ticketsOn",2);S([g()],_.prototype,"presetVendor",2);S([p()],_.prototype,"opts",2);S([p()],_.prototype,"prev",2);S([p()],_.prototype,"d",2);S([p()],_.prototype,"errors",2);S([p()],_.prototype,"error",2);S([p()],_.prototype,"busy",2);S([p()],_.prototype,"loaded",2);_=S([P("maint-task-form")],_);var Tt=Object.defineProperty,Ct=Object.getOwnPropertyDescriptor,W=(e,t,n,r)=>{for(var s=r>1?void 0:r?Ct(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Tt(t,n,s),s};let M=class extends O{constructor(){super(...arguments),this.vendorId="",this.card=null,this.vendors=[],this.error=""}willUpdate(e){e.has("vendorId")&&this.vendorId&&this.load()}async load(){try{const[e,t]=await Promise.all([v.vendor(this.vendorId),this.access?.ticketsOn?v.vendors().catch(()=>({items:[]})):Promise.resolve({items:[]})]);this.card=e,this.vendors=t.items}catch(e){this.error=f(e)}}open(e,t,n){n?.stopPropagation(),this.dispatchEvent(new CustomEvent("open-task",{detail:{id:e,mode:t}}))}render(){const e=this.card,t=this.vendors.find(r=>r.id===this.vendorId),n=oe(t);return a`<sw-dialog open xl heading=${e?.name??""} subheading=${e?i("vendorSub",{n:e.documents.length}):""} data-maint-vendor=${this.vendorId} @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      ${this.error?a`<sw-state-panel state="error" heading=${this.error} compact></sw-state-panel>`:e?a`
        <div class="two">
          <div>
            <div class="panel"><div class="hd"><h4>${i("documents")}</h4><span class="sp"></span>
              ${this.access.manage?a`<button type="button" class="btn sm" data-maint-new-doc @click=${()=>this.dispatchEvent(new CustomEvent("new-document",{detail:this.vendorId}))}><sw-icon name="plus" size="14"></sw-icon>${i("newDocument")}</button>`:d}</div>
              ${e.documents.length?a`<div class="list" data-maint-docs>${e.documents.map(r=>a`<div class="li" data-look=${q(r)} data-maint-doc=${r.id}>
                  <div class="grow"><div class="t1">${re(r.doc_type)}${r.title&&r.title!==re(r.doc_type)?a` <span class="mut">· ${r.title}</span>`:d}</div>
                    <div class="t2">${i("validUntil")} <span class="num">${T(r.due_date)}</span></div></div>
                  <span class="badge">${F(r)}</span>
                  ${this.access.manage?a`<button type="button" class="btn sm" data-maint-doc-renew=${r.id} @click=${s=>this.open(r.id,"complete",s)}>${i("renew")}</button>`:a`<button type="button" class="btn sm ghost" @click=${s=>this.open(r.id,"view",s)}>${i("scanOpen")}</button>`}
                </div>`)}</div>`:a`<div class="mut">${i("noDocuments")}</div>`}
            </div>
            ${e.tasks.length?a`<div class="panel"><div class="hd"><h4>${i("vendorTasks")}</h4></div><div class="list">${e.tasks.map(r=>a`<div class="li" data-look=${q(r)}>
                <div class="grow"><div class="t1">${r.title}</div><div class="t2 num">${T(r.due_date)}</div></div><span class="badge">${F(r)}</span>
                <button type="button" class="btn sm ghost" @click=${s=>this.open(r.id,"view",s)}>${i("scanOpen")}</button></div>`)}</div></div>`:d}
          </div>
          ${this.access.ticketsOn&&this.vendors.length?a`<div><div class="panel" data-maint-picker><div class="hd"><h4>${i("vendorPicker")}</h4></div>
            <div class="list">${this.vendors.slice(0,8).map(r=>{const s=oe(r);return a`<div class="li" data-look=${s?.look??"unk"}><div class="grow"><div class="t1">${r.name}</div></div>
                <span class="chip" data-look=${s?.look??"unk"}>${s?.text??i("vendorNoDocs")}</span></div>`})}</div>
            ${n?.look==="alarm"?a`<div class="alert err" role="note" style="margin-block-start:12px" data-maint-expired-note><sw-icon name="warning" size="18"></sw-icon>
              <div><b>${t?.expired.some(r=>r.doc_type==="insurance")?i("noValidInsurance",{v:e.name}):i("noValidDoc",{v:e.name})}</b><div class="mut">${i("needsApproval")}</div></div></div>`:d}
          </div></div>`:d}
        </div>`:a`<div class="skl" aria-busy="true" aria-label=${i("loading")}></div>`}
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${i("close")}</button></div>
    </sw-dialog>`}};M.styles=R;W([g()],M.prototype,"vendorId",2);W([g({attribute:!1})],M.prototype,"access",2);W([p()],M.prototype,"card",2);W([p()],M.prototype,"vendors",2);W([p()],M.prototype,"error",2);M=W([P("maint-vendor-card")],M);var Et=Object.defineProperty,Ot=Object.getOwnPropertyDescriptor,b=(e,t,n,r)=>{for(var s=r>1?void 0:r?Ot(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Et(t,n,s),s};const qe="sw.maintenance.collapsed",Pt={ok:"ok",warn:"warn",alarm:"bad",acc:"info",unk:void 0},St=6e4;function Rt(){try{const e=JSON.parse(localStorage.getItem(qe)??"[]");return new Set(Array.isArray(e)?e.filter(t=>typeof t=="string").slice(0,200):[])}catch{return new Set}}const xe={ledger:{err:"errLedger",empty:"emptyLedger",emptyBody:"emptyLedgerBody",emptyBodyTickets:"emptyLedgerBody",add:"newCert",first:"firstCert",icon:"inbox"},plans:{err:"errPlans",empty:"emptyPlans",emptyBody:"emptyPlansBody",emptyBodyTickets:"emptyPlansTickets",add:"newPlan",first:"firstPlan",icon:"wrench"},rounds:{err:"errRounds",empty:"emptyRounds",emptyBody:"emptyRoundsBody",emptyBodyTickets:"emptyRoundsTickets",add:"newRound",first:"firstRound",icon:"check"}};let $=class extends O{constructor(){super(...arguments),this.page="ledger",this.openTask="",this.openRun="",this.items=null,this.error="",this.kpi="all",this.place="all",this.seg="all",this.q="",this.collapsed=Rt(),this.sheet=null,this.sheetMode="view",this.form=null,this.vendor=null,this.run=null,this.toaster=new Ne(this,{ms:2600}),this.poll=new ve(this),this.loadedFor="",this.fit=new fe(this,()=>this.renderRoot.querySelector(".scrollx"),()=>!this.run&&!!this.items?.length),this.narrowMq=window.matchMedia("(max-width: 1100px)"),this.narrow=this.narrowMq.matches,this.onNarrow=()=>{this.narrow=this.narrowMq.matches},this.pendingVendor=""}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.narrowMq.addEventListener("change",this.onNarrow),this.narrow=this.narrowMq.matches,this.poll.every("tasks",St,()=>this.load(),{when:()=>!this.run&&!this.form})}disconnectedCallback(){this.narrowMq.removeEventListener("change",this.onNarrow),super.disconnectedCallback()}willUpdate(e){e.has("page")&&this.loadedFor!==this.page&&(this.loadedFor=this.page,this.items=null,this.error="",this.kpi="all",this.seg="all",this.place="all",this.run=null,this.load()),e.has("openTask")&&this.openTask&&this.items&&this.openById(this.openTask),e.has("openRun")&&this.openRun&&(this.run=this.openRun),this.toggleAttribute("data-fit",this.fit.fits)}async load(){try{const e=nt[this.page],t=await Promise.all(e.map(r=>v.tasks({kind:r,include_inactive:!0}))),n=!this.items;this.items=t.flatMap(r=>r.items),this.error="",n&&this.openTask&&this.openById(this.openTask)}catch(e){this.items||(this.error=f(e))}}flash(e){this.toaster.show(e)}openById(e){const t=this.items?.find(n=>n.id===e);t?.kind==="vendor_document"&&t.vendor_id?this.vendor=t.vendor_id:this.sheet=e,this.sheetMode="view"}openRow(e){if(e.kind==="vendor_document"&&e.vendor_id){this.vendor=e.vendor_id;return}this.sheetMode="view",this.sheet=e.id}async act(e,t){t.stopPropagation();try{if(!e.active)await v.update(e.id,{active:!0,revision:e.revision}),this.flash(i("resumedToast"));else if(e.kind==="round"){e.open_run?this.run=e.open_run.id:this.run=(await v.startRun(e.id)).id;return}else if(e.kind==="preventive")await v.complete(e.id,{revision:e.revision}),this.flash(i("doneToast"));else{this.sheetMode="complete",this.sheet=e.id;return}await this.load()}catch(n){if(n instanceof D&&n.status===409){const r=n.body?.details?.run_id;if(r){this.run=r;return}this.flash(i("conflict")),await this.load();return}this.flash(f(n))}}action(e,t=!1){const n=this.access;let r=null,s=!1;return e.active?e.kind==="round"?(r=n.perform?e.open_run?"continue":"start":null,s=!!e.open_run):e.kind==="preventive"?r=n.perform?"markDone":null:r=n.manage?"renew":null:r=n.manage?"resume":null,r?t?a`<sw-button size="sm" variant=${s?"primary":"secondary"} data-maint-act=${r} data-task=${e.id} @click=${o=>void this.act(e,o)}>${i(r)}</sw-button>`:a`<button type="button" class="btn sm ${s?"pri":""}" data-maint-act=${r} data-task=${e.id} @click=${o=>void this.act(e,o)}>${i(r)}</button>`:d}requestCell(e){return e.ticket_id?a`<a class="chip" data-look="acc" href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`} data-maint-ticket=${e.ticket_id} @click=${t=>t.stopPropagation()}>${i("requestOpen")}</a>`:e.auto_ticket?a`<span class="chip">${i("autoRequest")}</span>`:a`<span class="mut">${i("dash")}</span>`}nobody(e){return!!e.unassigned&&e.active&&!e.open_run}under(e){return[rt(e),e.open_run?"":B(e)].filter(Boolean).join(" · ")}placeName(e){return e.place?.name||""}kindCell(e){const t=Q(e.interval);return[j(e.kind),t].filter(Boolean).join(" · ")}requestTableCell(e){return e.ticket_id?a`<a class="chip" part="request" data-tone="info" data-nodot href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`} data-maint-ticket=${e.ticket_id} @click=${t=>t.stopPropagation()}>${i("requestOpen")}</a>`:e.auto_ticket?a`<span class="chip" data-nodot>${i("autoRequest")}</span>`:a`<span class="mut">${i("dash")}</span>`}columns(){const e=this.page,t=a`<span class="mut">${i("dash")}</span>`,n={key:"state",label:i("colState"),kind:"status",render:m=>a`<span class="chip" data-tone=${Pt[q(m)]??d} data-maint-badge>${F(m)}</span>`},r={key:"title",label:i(e==="ledger"?"colName":e==="plans"?"colPlan":"colRound"),render:m=>a`<span class="t1">${m.title}</span>${this.nobody(m)?a`<span class="chip" data-tone="warn" data-maint-unassigned>${B(m)}</span>`:this.under(m)?a`<span class="t2">${this.under(m)}</span>`:d}`},s={key:"place",label:i("colPlace"),render:m=>this.placeName(m)||t},o=!this.narrow,l=o?[{key:"vendor",label:i("colVendor"),render:m=>m.vendor_name||t}]:[],h={key:"due",label:i(e==="ledger"?"colValidUntil":"colNext"),render:m=>m.due_date&&m.active?a`<span class="num">${T(m.due_date)}</span>${m.due_time?a`<span class="t2 num" data-maint-hour>${m.due_time}</span>`:d}`:t},u={key:"act",label:"",kind:"actions",render:m=>this.action(m,!0)};if(e==="ledger")return[n,r,{key:"kind",label:i("colKind"),render:m=>this.kindCell(m)},s,...l,h,u];const k={key:"interval",label:i(e==="plans"?"colInterval":"colFreq"),render:m=>Q(m.interval)},ae=this.access.ticketsOn&&o?[{key:"request",label:i("colRequest"),render:m=>this.requestTableCell(m)}]:[];return e==="plans"?[n,r,k,s,...l,h,...ae,u]:[n,r,k,s,{key:"points",label:i("colPoints"),kind:"num",render:m=>String(m.checklist_count)},...o?[{key:"last",label:i("colLastRun"),render:m=>ye(m)||t}]:[],h,u]}when(e){return e.due_date?[T(e.due_date),e.due_time].filter(Boolean).join(" "):""}card(e){const t=this.page==="rounds"?[Q(e.interval),this.placeName(e),ye(e),this.when(e)]:[this.page==="ledger"?this.kindCell(e):Q(e.interval),this.placeName(e),e.vendor_name??"",e.active?this.when(e):""],n=this.action(e);return a`<div class="c" role="button" tabindex="0" data-look=${q(e)} data-maint-card=${e.id} @click=${()=>this.openRow(e)}
        @keydown=${r=>{(r.key==="Enter"||r.key===" ")&&(r.preventDefault(),this.openRow(e))}}>
      <div class="r1"><span class="t1">${e.title}</span><span class="badge">${F(e)}</span></div>
      <div class="mut">${t.filter(Boolean).join(" · ")}</div>
      ${B(e)&&!e.open_run?this.nobody(e)?a`<div><span class="chip" data-look="warn" data-maint-unassigned>${B(e)}</span></div>`:a`<div class="mut">${B(e)}</div>`:d}
      ${n!==d||this.page==="plans"&&this.access.ticketsOn&&e.ticket_id?a`<div class="r3">${n}${this.page==="plans"&&this.access.ticketsOn&&e.ticket_id?this.requestCell(e):d}</div>`:d}
    </div>`}toggleFold(e){const t=new Set(this.collapsed);t.has(e)?t.delete(e):t.add(e),this.collapsed=t;try{localStorage.setItem(qe,JSON.stringify([...t]))}catch{}}top(e){const t=e.filter(r=>q(r)==="alarm").length,n=this.page==="ledger"?"certificate":this.page==="plans"?"preventive":"round";return a`<div class="top"><div><h1>${i(`page${this.page[0].toUpperCase()}${this.page.slice(1)}`)}</h1>
        <p class="sub" data-maint-sub>${i("section")} · ${e.length?i("subCount",{n:e.length,late:t}):i("subEmpty")}</p></div><span class="sp"></span>
      <div class="meta">
        ${this.access.manage?a`<button type="button" class="btn pri" data-maint-new=${n} @click=${()=>{this.form={kind:n,id:null}}}><sw-icon name="plus" size="16"></sw-icon>${i(xe[this.page].add)}</button>`:d}
      </div></div>`}overlays(){return a`
      ${this.sheet?a`<maint-task-sheet .taskId=${this.sheet} .mode=${this.sheetMode} .access=${this.access} @close=${()=>{this.sheet=null}}
          @changed=${e=>{this.flash(e.detail),this.load()}} @removed=${e=>{this.sheet=null,this.flash(e.detail),this.load()}}
          @edit=${e=>{this.sheet=null,this.form=e.detail}}
          @start-run=${e=>{this.sheet=null,this.run=e.detail}}
          @open-vendor=${e=>{this.sheet=null,this.vendor=e.detail}}></maint-task-sheet>`:d}
      ${this.form?a`<maint-task-form .kind=${this.form.kind} .taskId=${this.form.id} .ticketsOn=${this.access.ticketsOn} @close=${()=>{this.form=null}}
          @saved=${e=>{this.form=null,this.flash(e.detail.text),this.load()}}></maint-task-form>`:d}
      ${this.vendor?a`<maint-vendor-card .vendorId=${this.vendor} .access=${this.access} @close=${()=>{this.vendor=null}}
          @open-task=${e=>{this.vendor=null,this.sheetMode=e.detail.mode,this.sheet=e.detail.id}}
          @new-document=${e=>{this.vendor=null,this.form={kind:"vendor_document",id:null},this.pendingVendor=e.detail}}></maint-vendor-card>`:d}
      ${this.toast?a`<div class="toast" role="status" aria-live="polite" ${Se()}>${this.toast}</div>`:d}`}updated(){if(this.pendingVendor){const e=this.renderRoot.querySelector("maint-task-form");e&&(e.presetVendor=this.pendingVendor,this.pendingVendor="")}}render(){const e=xe[this.page];if(this.run)return a`<maint-round-run .runId=${this.run} .access=${this.access} @close=${()=>{this.run=null,this.load()}}
        @done=${h=>{this.run=null,this.flash(h.detail),this.load()}}></maint-round-run>${this.overlays()}`;if(!this.items)return this.error?a`<sw-state-panel state="error" heading=${i(e.err)} hint=${i("errHint")} actionLabel=${i("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:a`<div class="top"><div><h1>${i(`page${this.page[0].toUpperCase()}${this.page.slice(1)}`)}</h1></div></div><div class="skl" aria-busy="true" aria-label=${i("loading")} data-state="loading"></div>`;const t=this.items;if(!t.length)return a`${this.top(t)}
        <sw-state-panel icon=${e.icon} state="empty" heading=${i(e.empty)} hint=${i(this.access.ticketsOn?e.emptyBodyTickets:e.emptyBody)} data-state="empty">
          ${this.access.manage?a`<button type="button" class="btn pri" data-maint-first @click=${()=>{this.form={kind:this.page==="ledger"?"certificate":this.page==="plans"?"preventive":"round",id:null}}}><sw-icon name="plus" size="16"></sw-icon>${i(e.first)}</button>`:d}
        </sw-state-panel>${this.overlays()}`;const{shown:n,base:r}=ke(t,{kpi:this.kpi,place:this.place,seg:this.seg,q:this.q}),s=ot(r),o=_e(t.filter(h=>ke([h],{kpi:"all",place:"all",seg:this.seg,q:this.q}).shown.length),this.collapsed),l=lt(this.page,this.access.ticketsOn);return this.fit.sync(n.length,`${this.page}|${n.map(h=>h.id).join(",")}`),a`${this.top(t)}
      <div class="kpis" role="group" aria-label=${i("kpiStatus")} data-maint-kpis>
        ${dt[this.page].map(h=>a`<button type="button" class="kpi" data-k=${h.key} data-look=${h.key==="all"?d:h.key} aria-pressed=${String(this.kpi===h.key)} data-maint-kpi=${h.key}
            @click=${()=>{this.kpi=this.kpi===h.key||h.key==="all"?"all":h.key}}><span class="dot" aria-hidden="true"></span><div><b>${s[h.key]}</b><span class="l">${i(h.label)}</span></div></button>`)}
      </div>
      <div class="cols">
        <aside class="panel flush tree-w"><sw-place-tree .rows=${o} .selected=${this.place} heading=${i("places")} foldLabel=${i("fold")} unfoldLabel=${i("unfold")} data-maint-tree
          @place-select=${h=>{this.place=h.detail}} @place-toggle=${h=>this.toggleFold(h.detail)}></sw-place-tree></aside>
        <div class="panel flush">
          <div class="tree-m"><select aria-label=${i("place")} data-maint-place-select @change=${h=>{this.place=h.target.value}}>
            ${_e(t).map(h=>a`<option value=${h.id} ?selected=${h.id===this.place}>${h.depth?"– ":""}${h.name} (${h.count})</option>`)}</select></div>
          <div class="toolbar">
            ${l.length?a`<sw-segmented label=${i(this.page==="ledger"?"kindFilter":this.page==="plans"?"requestFilter":"freqFilter")} data-maint-segs value=${this.seg} @change=${h=>{this.seg=h.detail.value}}
              .options=${l.map(h=>({value:h.key,label:i(h.label),attrs:{"data-seg":h.key}}))}></sw-segmented>`:d}
            <label class="search"><sw-icon name="search" size="14"></sw-icon><input type="search" placeholder=${i("search")} aria-label=${i("search")} .value=${this.q} data-maint-search
              @input=${h=>{this.q=h.target.value}}></label>
            ${this.fit.fits?a`<span class="pg">${this.fit.pages>1?a`<sw-pager data-maint-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${h=>this.fit.go(h.detail.page)}></sw-pager>`:d}</span>`:d}
          </div>
          ${n.length?a`
            <div class="scrollx"><section class="fitsec"><sw-table bare data-maint-table .columns=${this.columns()}
              .rows=${n.filter((h,u)=>this.fit.shows(u))}
              .rowAttrs=${h=>({"data-fit-item":!0,"data-maint-row":String(h.id),"data-look":q(h)})}
              @row-select=${h=>this.openRow(h.detail.row)}></sw-table></section></div>
            <div class="cards-m" data-maint-cards>${n.map(h=>this.card(h))}</div>`:a`<div class="nomatch" data-maint-nomatch>${i("noMatch")}</div>`}
        </div>
      </div>
      ${this.overlays()}`}};$.styles=[R,A`
    :host { flex: 1; overflow: hidden; }
    /* the pager's place at the end of the toolbar is kept while the table fits the window (its height never moves the table) */
    .toolbar .pg { margin-inline-start: auto; min-inline-size: 150px; display: flex; justify-content: flex-end; }
    .fitsec { display: block; }
    /* CR-CMP2-TABLES-GENMAINT-2450 (owner N10): the list is the shared table inside the panel - the module's header band, reading size and
       row padding, never wider than the panel (a long name takes a second line; figures, chips and the row's key stay on one line) */
    sw-table[data-maint-table] { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-fs: var(--sw-fs-md); --sw-table-cell-pad: 10px 12px; }
    sw-table[data-maint-table]::part(cell) { white-space: normal; }
    sw-table[data-maint-table]::part(cell-num), sw-table[data-maint-table]::part(cell-status), sw-table[data-maint-table]::part(cell-actions) { white-space: nowrap; }
    sw-table[data-maint-table]::part(request) { text-decoration: none; }
    sw-table[data-maint-table]::part(request):focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    @media (max-width: 1100px) { sw-table[data-maint-table] { --sw-table-cell-pad: 10px 8px; } }
    @media (min-width: 1024px) and (min-height: 560px) {
      :host([data-fit][data-long-lists='paged']) .cols > .panel.flush > .scrollx { overflow-y: hidden; }
    }
  `];b([g()],$.prototype,"page",2);b([g({attribute:!1})],$.prototype,"access",2);b([g()],$.prototype,"openTask",2);b([g()],$.prototype,"openRun",2);b([p()],$.prototype,"items",2);b([p()],$.prototype,"error",2);b([p()],$.prototype,"kpi",2);b([p()],$.prototype,"place",2);b([p()],$.prototype,"seg",2);b([p()],$.prototype,"q",2);b([p()],$.prototype,"collapsed",2);b([p()],$.prototype,"sheet",2);b([p()],$.prototype,"sheetMode",2);b([p()],$.prototype,"form",2);b([p()],$.prototype,"vendor",2);b([p()],$.prototype,"run",2);b([p()],$.prototype,"narrow",2);$=b([P("maint-list-page")],$);var zt=Object.defineProperty,It=Object.getOwnPropertyDescriptor,z=(e,t,n,r)=>{for(var s=r>1?void 0:r?It(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&zt(t,n,s),s};function Dt(e){const t=vt(0,"M");t.addData(e),t.make();const n=t.getModuleCount(),r=2;let s="";for(let o=0;o<n;o++)for(let l=0;l<n;l++)t.isDark(o,l)&&(s+=`M${l+r} ${o+r}h1v1h-1z`);return{d:s,size:n+r*2}}const Te="maint-printing";let ie=null;function he(e){try{ie||(ie=new CSSStyleSheet,ie.replaceSync(`@media print { html.${Te} body { visibility: hidden; } }`),document.adoptedStyleSheets=[...document.adoptedStyleSheets,ie])}catch{}document.documentElement.classList.toggle(Te,e)}let C=class extends O{constructor(){super(...arguments),this.tags=null,this.base="",this.error="",this.tasks=[],this.creating=!1,this.draft={target:"",label:"",medium:"qr"},this.revoke=null,this.busy=!1,this.toaster=new Ne(this,{ms:2600}),this.formError="",this.afterPrint=()=>he(!1)}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load(),window.addEventListener("afterprint",this.afterPrint)}disconnectedCallback(){window.removeEventListener("afterprint",this.afterPrint),he(!1),super.disconnectedCallback()}async load(){try{const[e,t]=await Promise.all([v.tags(),v.tasks({include_inactive:!1}).catch(()=>({items:[]}))]);this.tags=e.items,this.base=e.base_url,this.tasks=t.items,this.error=""}catch(e){this.tags||(this.error=f(e))}}flash(e){this.toaster.show(e)}url(e){return ct(this.base,e.token,{origin:window.location.origin,pathname:window.location.pathname})}tagColumns(){return[{key:"label",label:i("colLabel"),render:e=>a`<span class="t1">${e.label||this.targetText(e)}</span>`},{key:"target",label:i("colTarget"),render:e=>this.targetText(e)},{key:"medium",label:i("colMedium"),kind:"status",render:e=>a`<span class="chip" data-tone="info" data-nodot>${e.medium.toUpperCase()}</span>`},{key:"created_at",label:i("colCreated"),hideBelow:"tablet",render:e=>a`<span class="num">${T(e.created_at.slice(0,10))}</span>`},{key:"last_scan_at",label:i("colLastScan"),render:e=>e.last_scan_at?a`<span class="num">${E(e.last_scan_at)}</span>`:a`<span class="mut">${i("neverScanned")}</span>`},{key:"act",label:"",kind:"actions",render:e=>a`<sw-button size="sm" variant="danger" data-maint-revoke=${e.id} @click=${()=>{this.revoke=e}}>${i("tagRevoke")}</sw-button>`}]}targetText(e){return e.target_kind==="entity"?i("deviceSuffix",{n:e.target_name||e.target_id}):e.target_name||""}sticker(e){const t=Dt(this.url(e)),n=this.tasks.find(s=>s.id===e.target_id),r=e.target_kind==="entity"?i("tagDevice"):[n?j(n.kind):"",n?.place?.name??""].filter(Boolean).join(" · ");return a`<div class="sticker" data-maint-sticker=${e.id}>
      ${je`<svg viewBox=${`0 0 ${t.size} ${t.size}`} role="img" aria-label=${e.label||this.targetText(e)} shape-rendering="crispEdges"><rect width=${t.size} height=${t.size} fill="#fff"></rect><path d=${t.d} fill="#000"></path></svg>`}
      <div class="l">${e.label||this.targetText(e)}</div><div class="s">${r||this.targetText(e)}</div><div class="path">#/m/${e.token.slice(0,4)}…</div></div>`}async create(){const[e,t]=this.draft.target.split(":");if(!e||!t){this.formError=i("fRequired");return}this.busy=!0,this.formError="";try{await v.createTag({target_kind:e==="entity"?"entity":"task",target_id:t,label:this.draft.label.trim()||void 0,medium:this.draft.medium}),this.creating=!1,this.flash(i("tagCreated")),await this.load()}catch(n){this.formError=f(n)}finally{this.busy=!1}}async doRevoke(e){this.busy=!0;try{await v.revokeTag(e.id),this.revoke=null,this.flash(i("tagRevoked")),await this.load()}catch(t){this.flash(f(t))}finally{this.busy=!1}}print(){he(!0),requestAnimationFrame(()=>window.print())}createDialog(){const e=[...new Map(this.tasks.filter(t=>t.entity_id).map(t=>[t.entity_id,t.entity_name||t.entity_id])).entries()];return a`<sw-dialog open heading=${i("newTag")} data-maint-tag-form @close=${()=>{this.creating=!1}}>
      <div class="form">
        <div class="fld"><label for="tg-t">${i("tagFor")}</label><select id="tg-t" class="inp" data-maint-tag-target @change=${t=>{const n=t.target.value,r=this.tasks.find(s=>`task:${s.id}`===n);this.draft={...this.draft,target:n,label:this.draft.label||r?.title||""}}}>
          <option value="" ?selected=${!this.draft.target} disabled>${i("tagFor")}</option>
          <optgroup label=${i("tagTask")}>${this.tasks.map(t=>a`<option value=${`task:${t.id}`}>${t.title} · ${j(t.kind)}</option>`)}</optgroup>
          ${e.length?a`<optgroup label=${i("tagDevice")}>${e.map(([t,n])=>a`<option value=${`entity:${t}`}>${n}</option>`)}</optgroup>`:d}
        </select></div>
        <div class="fld"><label for="tg-l">${i("tagLabel")}</label><input id="tg-l" class="inp" maxlength="120" .value=${this.draft.label} @input=${t=>{this.draft={...this.draft,label:t.target.value}}}></div>
        <div class="fld"><span class="lbl">${i("tagMedium")}</span><sw-segmented label=${i("tagMedium")} value=${this.draft.medium} @change=${t=>{this.draft={...this.draft,medium:t.detail.value}}}
          .options=${["qr","nfc"].map(t=>({value:t,label:t.toUpperCase()}))}></sw-segmented></div>
        ${this.formError?a`<div class="alert err" role="alert">${this.formError}</div>`:d}
      </div>
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>{this.creating=!1}}>${i("cancel")}</button>
        <button type="button" class="btn pri" ?disabled=${this.busy} data-maint-tag-save @click=${()=>void this.create()}>${i("tagCreate")}</button></div>
    </sw-dialog>`}render(){if(!this.access.manage)return a`<sw-state-panel state="forbidden" heading=${i("forbiddenTitle")} hint=${i("forbiddenTags")} data-state="forbidden"></sw-state-panel>`;if(!this.tags)return this.error?a`<sw-state-panel state="error" heading=${i("errTags")} hint=${i("errHint")} actionLabel=${i("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:a`<div class="skl" aria-busy="true" aria-label=${i("loading")} data-state="loading"></div>`;const e=this.tags.filter(s=>!s.revoked_at),t=()=>{this.draft={target:"",label:"",medium:"qr"},this.formError="",this.creating=!0},n=a`<div class="top noprint"><div><h1>${i("pageTags")}</h1><p class="sub">${i("section")} · ${i("subTags",{n:e.length})}</p></div><span class="sp"></span>
      <div class="meta">${e.length?a`<button type="button" class="btn" data-maint-print @click=${()=>this.print()}><sw-icon name="qr" size="16"></sw-icon>${i("printStickers")}</button>`:d}
        <button type="button" class="btn pri" data-maint-new-tag @click=${t}><sw-icon name="plus" size="16"></sw-icon>${i("newTag")}</button></div></div>`,r=a`${this.creating?this.createDialog():d}
      ${this.revoke?a`<sw-dialog open heading=${i("tagRevoke")} @close=${()=>{this.revoke=null}}><p>${i("tagRevokeConfirm",{l:this.revoke.label||this.targetText(this.revoke)})}</p>
        <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>{this.revoke=null}}>${i("cancel")}</button>
          <button type="button" class="btn dng" ?disabled=${this.busy} data-maint-revoke-yes @click=${()=>void this.doRevoke(this.revoke)}>${i("tagRevoke")}</button></div></sw-dialog>`:d}
      ${this.toast?a`<div class="toast noprint" role="status" aria-live="polite" ${Se()}>${this.toast}</div>`:d}`;return e.length?a`${n}<div class="tagscroll">
      <p class="note noprint" data-maint-tag-url>${this.base?i("tagUrlHint",{u:this.base}):i("tagNoRemote")}</p>
      <div class="grid" data-maint-stickers>${e.map(s=>this.sticker(s))}</div>
      <div class="panel flush noprint">
        <div class="scrollx"><sw-table bare static-rows data-maint-tags-table .columns=${this.tagColumns()} .rows=${e}
          .rowAttrs=${s=>({"data-maint-tag":String(s.id)})}></sw-table></div>
        <div class="cards-m">${e.map(s=>a`<div class="c"><div class="r1"><span class="t1">${s.label||this.targetText(s)}</span><span class="chip" data-look="acc">${s.medium.toUpperCase()}</span></div>
          <div class="mut">${this.targetText(s)} · ${s.last_scan_at?E(s.last_scan_at):i("neverScanned")}</div>
          <div class="r3"><button type="button" class="btn sm dng" @click=${()=>{this.revoke=s}}>${i("tagRevoke")}</button></div></div>`)}</div>
      </div></div>
      ${r}`:a`${n}<sw-state-panel icon="qr" state="empty" heading=${i("emptyTags")} hint=${i("emptyTagsBody")} data-state="empty">
        <button type="button" class="btn pri" @click=${t}><sw-icon name="plus" size="16"></sw-icon>${i("firstTag")}</button></sw-state-panel>${r}`}};C.styles=[R,A`
    /* CR-CMP2-TABLES-2450 (owner N10): the tags list is the shared table inside the panel - its header band, never wider than the panel */
    sw-table[data-maint-tags-table] { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-fs: var(--sw-fs-md); }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)); gap: 12px; }
    /* stickers are always light (print) */
    .sticker { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); padding: 12px; background: #fff; color: #111; text-align: center; display: grid; justify-items: center; gap: 4px; break-inside: avoid; }
    .sticker svg { inline-size: 120px; block-size: 120px; }
    .sticker .l { font-weight: var(--sw-fw-bold); }
    .sticker .s { font-size: var(--sw-fs-xs); color: var(--tg-ink-2); }
    .sticker .path { font-family: var(--sw-font-mono); font-size: var(--sw-fs-2xs); color: var(--tg-ink-2); direction: ltr; unicode-bidi: isolate; }
    .note { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    :host { flex: 1; min-block-size: 0; --tg-ink-2: #555; /* COLOR-LITERAL-B-2480: the sticker's secondary ink */ }
    /* owner 24.10: no page scrolling - the stickers and the table scroll inside this area */
    .tagscroll { flex: 1; min-block-size: 0; overflow: auto; display: flex; flex-direction: column; gap: 14px; }
    @media print {
      .tagscroll { overflow: visible; display: block; }
      :host { visibility: visible; }
      .noprint { display: none !important; }
      .grid { visibility: visible; position: absolute; inset-block-start: 0; inset-inline-start: 0; inline-size: 100%; grid-template-columns: repeat(3, 1fr); }
      .sticker { border-color: #999; }
    }
  `];z([g({attribute:!1})],C.prototype,"access",2);z([p()],C.prototype,"tags",2);z([p()],C.prototype,"base",2);z([p()],C.prototype,"error",2);z([p()],C.prototype,"tasks",2);z([p()],C.prototype,"creating",2);z([p()],C.prototype,"draft",2);z([p()],C.prototype,"revoke",2);z([p()],C.prototype,"busy",2);z([p()],C.prototype,"formError",2);C=z([P("maint-tags-page")],C);var Nt=Object.defineProperty,qt=Object.getOwnPropertyDescriptor,Z=(e,t,n,r)=>{for(var s=r>1?void 0:r?qt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Nt(t,n,s),s};const Ce={due_soon:"warn",overdue:"alarm",request:"acc",request_failed:"alarm"},Lt={due_soon:"warn",overdue:"bad",request:"info",request_failed:"bad"};let U=class extends O{constructor(){super(...arguments),this.log=null,this.error="",this.event="",this.poll=new ve(this),this.fit=new fe(this,()=>this.renderRoot.querySelector(".scroller"),()=>!!this.log?.items.length)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("log",6e4,()=>this.load())}willUpdate(){this.toggleAttribute("data-fit",this.fit.fits)}async load(){try{this.log=await v.reminderLog({event:this.event||void 0,limit:200}),this.error=""}catch(e){this.log||(this.error=f(e))}}pick(e){this.event=e,this.load()}columns(){const e=a`<span class="mut">${i("dash")}</span>`;return[{key:"at",label:i("colWhen"),render:t=>a`<span class="num">${E(t.at)}</span>`},{key:"event",label:i("colEvent"),kind:"status",render:t=>a`<span class="chip" data-tone=${Lt[t.event]}>${i(`evt_${t.event}`)}</span>`},{key:"title",label:i("colTaskName"),render:t=>a`<a data-content class="t1" part="task" href=${`#/tickets/maintenance?task=${encodeURIComponent(t.task_id)}`}>${t.title}</a><span class="t2">${j(t.task_kind)}</span>`},{key:"due",label:i("colDueDate"),render:t=>t.due_date?a`<span class="num">${T(t.due_date)}</span>`:e},{key:"detail",label:"",render:t=>this.detailCell(t)}]}detailCell(e){if(e.event==="request"&&e.detail&&this.access.ticketsOn)return a`<a class="chip" part="request" data-tone="info" data-nodot href=${`#/tickets/${encodeURIComponent(e.detail)}`}>${i("requestOpen")}</a>`;if(e.event==="request_failed"&&e.detail){const t=`ticketErr_${e.detail}`;return a`<span class="mut">${i(t)===t?e.detail:i(t)}</span>`}return d}card(e){return a`<div class="c" data-maint-log-card=${e.id} data-look=${Ce[e.event]}>
      <div class="r1"><a data-content class="t1 task" href=${`#/tickets/maintenance?task=${encodeURIComponent(e.task_id)}`}>${e.title}</a><span class="mut num">${E(e.at)}</span></div>
      <div class="evt" data-look=${Ce[e.event]}><span class="dot" aria-hidden="true"></span>${i(`evt_${e.event}`)}${e.due_date?a`<span class="mut"> · ${T(e.due_date)}</span>`:d}</div>
    </div>`}render(){const e=s=>a`<div class="top"><div><h1>${i("pageLog")}</h1><p class="sub" data-maint-sub>${i("section")} · ${s}</p></div></div>`;if(!this.log)return this.error?a`<sw-state-panel state="error" heading=${i("errLog")} hint=${i("errHint")} actionLabel=${i("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:a`${e("")}<div class="skl" aria-busy="true" aria-label=${i("loading")} data-state="loading"></div>`;const t=this.log,n=!t.reminders_enabled,r=t.items.length?i("logSub",{n:t.items.length,k:t.keep_days}):i("logSubEmpty");return this.fit.sync(t.items.length,`${this.event}|${t.items.map(s=>s.id).join(",")}`),a`${e(r)}
      <div class="panel flush fill" data-maint-log>
        ${n?a`<div class="note" role="status" data-maint-log-off><sw-icon name="bell" size="16"></sw-icon><div><b>${i("logOffTitle")}</b> ${i("logOffBody")}</div><span class="sp"></span>
          ${!Re()||ze("system.configure")?a`<a class="btn sm" href="#/system/infra/maintenance" data-maint-to-settings>${i("logToSettings")}</a>`:d}</div>`:d}
        <div class="toolbar"><sw-segmented label=${i("evtFilter")} data-maint-log-filter value=${this.event} @change=${s=>this.pick(s.detail.value)}
          .options=${[{value:"",label:i("colAll"),attrs:{"data-ev":"all"}},...Ue.map(s=>({value:s,label:i(`evt_${s}`),attrs:{"data-ev":s}}))]}></sw-segmented>
          ${this.fit.fits?a`<span class="pg">${this.fit.pages>1?a`<sw-pager data-maint-log-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${s=>this.fit.go(s.detail.page)}></sw-pager>`:d}</span>`:d}</div>
        ${t.items.length?a`<div class="scroller">
            <div class="scrollx"><section class="fitsec"><sw-table bare static-rows data-maint-log-table .columns=${this.columns()}
              .rows=${t.items.filter((s,o)=>this.fit.shows(o))}
              .rowAttrs=${s=>({"data-fit-item":!0,"data-maint-log-row":String(s.id),"data-event":String(s.event)})}></sw-table></section></div>
            <div class="cards-m">${t.items.map(s=>this.card(s))}</div></div>`:a`<sw-state-panel icon="bell" state="empty" heading=${i("emptyLog")} hint=${i("emptyLogBody")} data-state="empty"></sw-state-panel>`}
      </div>`}};U.styles=[R,A`
    :host { flex: 1; min-block-size: 0; }
    .fill { display: flex; flex-direction: column; flex: 1; min-block-size: 0; }
    .panel.flush.fill { min-block-size: 0; }
    .scroller { flex: 1; min-block-size: 0; overflow: auto; }
    .fitsec { display: block; }
    /* the pager's place at the end of the toolbar (as on the maintenance lists) */
    .toolbar .pg { margin-inline-start: auto; min-inline-size: 150px; display: flex; justify-content: flex-end; }
    @media screen and (min-width: 1024px) and (min-height: 560px) {
      :host([data-fit][data-long-lists='paged']) .scroller { overflow: hidden; }
    }
    .evt { display: inline-flex; align-items: center; gap: 6px; }
    .evt .dot { inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--c, var(--sw-accent)); flex: none; }
    [data-look='warn'] { --c: var(--sw-warning); }
    [data-look='alarm'] { --c: var(--sw-danger); }
    [data-look='acc'] { --c: var(--sw-accent); }
    a.task { color: var(--sw-accent-text); text-decoration: none; font-weight: var(--sw-fw-semibold); }
    @media (hover: hover) and (pointer: fine) { a.task:hover { text-decoration: underline; } }
    /* CR-CMP2-TABLES-GENMAINT-2450 (owner N10): the log is the shared table inside the panel - the module's header band and reading size,
       never wider than the panel; the links in its cells (drawn in the table's shadow root) reach their look through parts */
    sw-table[data-maint-log-table] { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-fs: var(--sw-fs-md); --sw-table-cell-pad: 10px 12px; }
    sw-table[data-maint-log-table]::part(task) { color: var(--sw-accent-text); text-decoration: none; font-weight: var(--sw-fw-semibold); }
    sw-table[data-maint-log-table]::part(request) { text-decoration: none; }
    sw-table[data-maint-log-table]::part(task):focus-visible, sw-table[data-maint-log-table]::part(request):focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; border-radius: 4px; }
    @media (hover: hover) and (pointer: fine) { sw-table[data-maint-log-table]::part(task):hover { text-decoration: underline; } }
    .note { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 14px; border-block-end: 1px solid var(--sw-border); background: var(--sw-warning-soft); }
  `];Z([g({attribute:!1})],U.prototype,"access",2);Z([p()],U.prototype,"log",2);Z([p()],U.prototype,"error",2);Z([p()],U.prototype,"event",2);U=Z([P("maint-log-page")],U);var At=Object.defineProperty,Mt=Object.getOwnPropertyDescriptor,ee=(e,t,n,r)=>{for(var s=r>1?void 0:r?Mt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&At(t,n,s),s};let V=class extends O{constructor(){super(...arguments),this.token="",this.answer=null,this.error=""}willUpdate(e){e.has("token")&&this.token&&this.load()}async load(){try{const e=await v.scan(this.token);this.answer=e,e.kind==="task"&&e.task.kind!=="round"&&window.location.replace(`${G(ce(e.task.kind))}?task=${encodeURIComponent(e.task.id)}`)}catch(e){this.error=e instanceof D&&e.status===404?"gone":f(e)}}async startRound(){const e=this.answer;if(e?.kind==="task")try{const t=e.task.open_run_id??(await v.startRun(e.task.id)).id;window.location.replace(`${G("rounds")}?run=${encodeURIComponent(t)}`)}catch(t){const n=t instanceof D?t.body?.details?.run_id:void 0;n?window.location.replace(`${G("rounds")}?run=${encodeURIComponent(n)}`):this.error=f(t)}}render(){if(this.error==="gone")return a`<sw-state-panel icon="qr" state="empty" heading=${i("scanNotFound")} hint=${i("scanNotFoundHint")} data-state="not-found"></sw-state-panel>`;if(this.error)return a`<sw-state-panel state="error" heading=${this.error} data-state="error"></sw-state-panel>`;const e=this.answer;if(!e)return a`<div class="skl" aria-busy="true" aria-label=${i("loading")} data-state="loading"></div>`;if(e.kind==="task"){const t=e.task;return a`<div class="top"><div><h1>${e.label||t.title}</h1><p class="sub">${i("scanTitle")} · ${j(t.kind)}${t.place?` · ${t.place.name}`:""}</p></div></div>
        <div class="panel" data-look=${q(t)} data-maint-scan-task=${t.id}><div class="hd"><div><div class="t1">${t.title}</div><div class="mut num">${T(t.due_date)}</div></div><span class="sp"></span><span class="badge">${F(t)}</span></div>
          ${t.can.start_round||t.open_run_id?a`<button type="button" class="btn pri big" data-maint-scan-start @click=${()=>void this.startRound()}>${i(t.open_run_id?"continue":"scanStartRound")}</button>`:a`<a class="btn" href=${`${G(ce(t.kind))}?task=${encodeURIComponent(t.id)}`}>${i("scanOpen")}</a>`}</div>`}return a`<div class="top"><div><h1>${e.label||e.entity_id}</h1><p class="sub">${i("scanTitle")} · ${i("tagDevice")}</p></div><span class="sp"></span>
        <div class="meta"><a class="btn" href=${e.route} data-maint-scan-device>${i("scanOpen")}</a></div></div>
      ${this.access.ticketsOn&&e.open_requests!==null?a`<div class="chip" data-look="acc" data-maint-scan-requests>${i("scanOpenRequests",{n:e.open_requests})}</div>`:d}
      <div class="panel"><div class="hd"><h4>${i("scanDeviceTasks")}</h4></div>
        ${e.tasks.length?a`<div class="list">${e.tasks.map(t=>a`<a class="li" style="text-decoration:none;color:inherit" data-look=${q(t)} href=${`${G(ce(t.kind))}?task=${encodeURIComponent(t.id)}`}>
            <div class="grow"><div class="t1">${t.title}</div><div class="t2">${j(t.kind)} · <span class="num">${T(t.due_date)}</span></div></div><span class="badge">${F(t)}</span></a>`)}</div>`:a`<div class="mut">${i("noMatch")}</div>`}</div>`}};V.styles=R;ee([g()],V.prototype,"token",2);ee([g({attribute:!1})],V.prototype,"access",2);ee([p()],V.prototype,"answer",2);ee([p()],V.prototype,"error",2);V=ee([P("maint-scan-page")],V);function Bt(e,t="he"){return e==null||e<0?"":e<3600?c("ageMin",{n:Math.max(1,Math.round(e/60))},t):e<172800?c("ageHour",{n:Math.round(e/3600)},t):c("ageDay",{n:Math.round(e/86400)},t)}function Ft(e,t){return e==="all"||t===e}function ue(e,t,n){const r=e.trim();if(!/^\d+(\.\d+)?$/.test(r))return null;const s=Number(r);return s>=t&&s<=n?s:null}const Ee={ready:0,ready_with_gaps:1,not_ready:2};function jt(e,t){const n=[...e].sort((o,l)=>o.at.localeCompare(l.at));if(!n.length||t<1)return[];const r=Math.ceil(n.length/t),s=[];for(let o=0;o<n.length;o+=r){const l=n.slice(o,o+r),h=l.reduce((u,k)=>Ee[k.verdict]>Ee[u]?k.verdict:u,l[0].verdict);s.push({at:l[l.length-1].at,verdict:h,n:l.length})}return s}var Ut=Object.defineProperty,Vt=Object.getOwnPropertyDescriptor,y=(e,t,n,r)=>{for(var s=r>1?void 0:r?Vt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Ut(t,n,s),s};const Ht=["E01","E02","E03","E04","E05","E06","E07","E09","E10","E11","E12","E14","E17","E18","E19"],Kt=Object.keys(me),Le=A`
  :host { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: 14px; }
  .fill { display: flex; flex-direction: column; flex: 1; min-block-size: 0; }
  .scroller { flex: 1; min-block-size: 0; overflow: auto; padding: 12px 14px; display: grid; gap: 18px; align-content: start; }
  h3 { margin: 0 0 8px; font-size: var(--sw-fs-lg); color: var(--sw-heading); }
  .hint { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px 16px; }
  .fld { display: grid; gap: 4px; }
  .fld label { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding: 8px 0; border-block-end: 1px solid var(--sw-border); }
  .row .sp { flex: 1; }
  ${Ie}
  ${Ve}
  .btn.sm { padding: 4px 10px; min-block-size: 30px; }
`;let N=class extends O{constructor(){super(...arguments),this.manage=!1,this.items=[],this.count=0,this.error="",this.msg="",this.form=null,this.loaded=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await I.contacts();this.items=e.items,this.count=e.count,this.error=""}catch(e){this.error=f(e)}this.loaded=!0}edit(e){this.msg="",this.form=e?{id:e.id,display_name:e.display_name,role_title:e.role_title,phone:e.phone??"",email:e.email??"",priority:String(e.priority),revision:e.revision}:{id:null,display_name:"",role_title:"",phone:"",email:"",priority:"100"}}async save(){const e=this.form;if(!e)return;if(!e.display_name.trim()||!e.phone.trim()&&!e.email.trim()){this.error=c("cRoute");return}const t={display_name:e.display_name.trim(),role_title:e.role_title.trim(),phone:e.phone.trim(),email:e.email.trim(),priority:Number(e.priority)||100};try{e.id?await I.updateContact(e.id,{...t,revision:e.revision}):await I.createContact(t),this.form=null,this.error="",this.msg=c("sSaved"),await this.load()}catch(n){this.error=n instanceof D&&n.status===409?c("sConflict"):f(n)}}async act(e){try{await e(),this.error="",await this.load()}catch(t){this.error=f(t)}}field(e,t,n){const r=this.form;return a`<div class="fld"><label for=${`ec-${e}`}>${c(t)}</label><input id=${`ec-${e}`} class="inp" dir=${n??"auto"} .value=${r[e]} data-emerg-contact-field=${e}
      @input=${s=>{this.form={...r,[e]:s.target.value}}}></div>`}render(){return this.loaded?this.manage?a`<div class="panel flush fill" data-emerg-contacts><div class="scroller">
      <div class="row"><h3>${c("viewContacts")}</h3><span class="sp"></span><button type="button" class="btn pri sm" data-emerg-contact-add @click=${()=>this.edit(null)}><sw-icon name="plus" size="14"></sw-icon>${c("cAdd")}</button></div>
      <p class="hint">${c("cPrivacy")}</p>
      ${this.form?a`<div class="panel card" data-emerg-contact-form><div class="grid">${this.field("display_name","cName")}${this.field("role_title","cRole")}${this.field("phone","cPhone","ltr")}${this.field("email","cEmail","ltr")}${this.field("priority","cPriority","ltr")}</div>
        <div class="row"><button type="button" class="btn pri sm" data-emerg-contact-save @click=${()=>void this.save()}>${c("cSave")}</button><button type="button" class="btn sm" @click=${()=>{this.form=null}}>${c("cCancel")}</button></div></div>`:d}
      ${this.error?a`<div class="err" role="alert">${this.error}</div>`:d}${this.msg?a`<div class="ok" role="status">${this.msg}</div>`:d}
      ${this.items.length?this.items.map(e=>a`<div class="row" data-emerg-contact=${e.id}>
          <div><b>${e.display_name}</b>${e.role_title?a` <span class="mut">${e.role_title}</span>`:d}${e.active?d:a` <span class="chip" data-look="unk">${c("cInactive")}</span>`}
            <div class="mut num">${e.phone??""} ${e.email??""}</div></div><span class="sp"></span>
          <span class="chip" data-look=${e.verified_ok?"ok":"warn"}>${e.last_verified_at?`${c("cVerified")} ${E(e.last_verified_at,!1)}`:c("cNever")}</span>
          <button type="button" class="btn sm" data-emerg-contact-verify @click=${()=>void this.act(()=>I.verifyContact(e.id))}>${c("cVerify")}</button>
          <button type="button" class="btn sm" aria-label=${c("cEdit")} title=${c("cEdit")} @click=${()=>this.edit(e)}><sw-icon name="edit" size="14"></sw-icon></button>
          <button type="button" class="btn sm dng" data-emerg-contact-delete @click=${async()=>{await ft({body:c("cDeleteConfirm"),danger:!0})&&this.act(()=>I.deleteContact(e.id))}}><sw-icon name="trash" size="14"></sw-icon>${c("cDelete")}</button>
        </div>`):a`<div class="nomatch">${c("cEmpty")}</div>`}
    </div></div>`:a`<div class="panel card" data-emerg-contacts-count><p>${c("cCountOnly",{n:this.count})}</p></div>`:a`<div class="skl" aria-busy="true" aria-label=${c("loading")}></div>`}};N.styles=[R,Le];y([g({type:Boolean})],N.prototype,"manage",2);y([p()],N.prototype,"items",2);y([p()],N.prototype,"count",2);y([p()],N.prototype,"error",2);y([p()],N.prototype,"msg",2);y([p()],N.prototype,"form",2);y([p()],N.prototype,"loaded",2);N=y([P("emergency-contacts-panel")],N);let L=class extends O{constructor(){super(...arguments),this.cfg=null,this.error="",this.msg="",this.draft={},this.naNote={},this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.apply(await I.config()),this.error=""}catch(e){this.error=f(e)}}apply(e){this.cfg=e,this.draft=Object.fromEntries(Object.entries(e.thresholds.effective).map(([t,n])=>[t,String(n)]))}async put(e){if(!(!this.cfg||this.busy)){this.busy=!0;try{this.apply(await I.putConfig({revision:this.cfg.revision,...e})),this.error="",this.msg=c("sSaved")}catch(t){t instanceof D&&t.status===409?(this.msg="",this.error=c("sConflict"),await this.load()):this.error=f(t)}finally{this.busy=!1}}}slotName(e){return c(`slot_${e}`)}slots(e){return a`<section><h3>${c("sSlots")}</h3>${Xe.map(t=>{const n=e.slots[t]??[],r=e.suggestions[t]??[];return a`<div class="row" data-emerg-slot=${t}><b>${this.slotName(t)}</b>
        ${n.length?n.map(s=>a`<span class="chip" data-look="ok">${s.title}${s.due_date?` · ${s.due_date}`:""}
          <button type="button" class="btn sm" data-emerg-unbind=${s.id} @click=${()=>void this.put({bindings:{[s.id]:null}})}>${c("sUnbind")}</button></span>`):a`<span class="mut">${c("sNoneBound")}</span>`}
        <span class="sp"></span>
        ${r.length?a`<select class="inp" data-emerg-bind=${t} aria-label=${c("sPick")} @change=${s=>{const o=s.target.value;o&&this.put({bindings:{[o]:t}})}}><option value="">${c("sPick")}</option>${r.map(s=>a`<option value=${s.id}>${s.title}${s.due_date?` · ${s.due_date}`:""}</option>`)}</select>`:a`<span class="mut">${c("sNoSuggest")}</span>`}
      </div>`})}</section>`}thresholds(e){const t=ne(),n=Object.keys(e.thresholds.effective).filter(s=>{const o=ue(this.draft[s]??"",e.thresholds.ranges[s][0],e.thresholds.ranges[s][1]);return o!==null&&o!==e.thresholds.effective[s]}),r=Object.keys(e.thresholds.effective).some(s=>ue(this.draft[s]??"",e.thresholds.ranges[s][0],e.thresholds.ranges[s][1])===null);return a`<section><h3>${c("sThresholds")}</h3><div class="grid">${Kt.filter(s=>s in e.thresholds.effective).map(s=>{const[o,l]=e.thresholds.ranges[s],h=ue(this.draft[s]??"",o,l)===null,u=e.thresholds.effective[s]===e.thresholds.defaults[s];return a`<div class="fld"><label for=${`th-${s}`}>${me[s]?.[t]??s} ${me[s]?.unit??""}</label>
        <input id=${`th-${s}`} class="inp num" inputmode="decimal" .value=${this.draft[s]??""} aria-invalid=${String(h)} data-emerg-th=${s}
          @input=${k=>{this.draft={...this.draft,[s]:k.target.value}}}>
        <span class="hint">${c("sDefault",{v:e.thresholds.defaults[s]})} (${o}–${l})
          ${u?d:a`<button type="button" class="btn sm" data-emerg-th-reset=${s} @click=${()=>void this.put({thresholds:{[s]:null}})}>${c("sReset")}</button>`}</span></div>`})}</div>
      <div class="row"><button type="button" class="btn pri sm" ?disabled=${this.busy||r||!n.length} data-emerg-th-save
        @click=${()=>void this.put({thresholds:Object.fromEntries(n.map(s=>[s,Number(this.draft[s])]))})}>${c("cSave")}</button></div></section>`}cameras(e){const t=new Set(e.cameras.selected);return a`<section><h3>${c("sCameras")}</h3><p class="hint">${c("sCamerasHint")}</p><div class="grid">${e.cameras.choices.map(n=>a`<label class="row" data-emerg-cam=${n.id}>
      <input type="checkbox" .checked=${t.has(n.id)} @change=${r=>{const s=new Set(t);r.target.checked?s.add(n.id):s.delete(n.id),this.put({cameras:[...s]})}}> ${n.name} <span class="mut">${n.recorder}</span></label>`)}</div>${e.cameras.hidden?a`<p class="hint" data-emerg-cam-hidden>${e.cameras.hidden===1?c("sCamerasHiddenOne"):c("sCamerasHidden",{n:e.cameras.hidden})}</p>`:d}</section>`}notApplicable(e){return a`<section><h3>${c("sNa")}</h3>${Ht.map(t=>{const n=e.not_applicable[t];return a`<div class="row" data-emerg-na=${t}><b>${t}</b>
        ${n?a`<span class="mut">${c("naBy",{by:n.by,at:E(n.at,!1)})}${n.note?` · ${n.note}`:""}</span><span class="sp"></span>
            <button type="button" class="btn sm" data-emerg-na-clear=${t} @click=${()=>void this.put({not_applicable:{[t]:null}})}>${c("sNaClear")}</button>`:a`<input class="inp" placeholder=${c("sNaNote")} maxlength="200" .value=${this.naNote[t]??""} @input=${r=>{this.naNote={...this.naNote,[t]:r.target.value}}}>
            <button type="button" class="btn sm" data-emerg-na-set=${t} @click=${()=>void this.put({not_applicable:{[t]:{note:(this.naNote[t]??"").trim()}}})}>${c("sNaSet")}</button>`}
      </div>`})}</section>`}render(){const e=this.cfg;return e?a`<div class="panel flush fill" data-emerg-settings><div class="scroller">
      ${this.slots(e)}${this.thresholds(e)}${this.cameras(e)}${this.notApplicable(e)}
      <p class="hint">${c("sHistory",{n:e.history_keep_days})}</p>
      ${this.error?a`<div class="err" role="alert">${this.error}</div>`:d}${this.msg?a`<div class="ok" role="status">${this.msg}</div>`:d}
    </div></div>`:this.error?a`<sw-state-panel state="error" heading=${c("errTitle")} hint=${this.error} data-state="error"></sw-state-panel>`:a`<div class="skl" aria-busy="true"></div>`}};L.styles=[R,Le,A`select.inp { max-inline-size: 360px; }`];y([p()],L.prototype,"cfg",2);y([p()],L.prototype,"error",2);y([p()],L.prototype,"msg",2);y([p()],L.prototype,"draft",2);y([p()],L.prototype,"naNote",2);y([p()],L.prototype,"busy",2);L=y([P("emergency-settings-panel")],L);var Gt=Object.defineProperty,Yt=Object.getOwnPropertyDescriptor,te=(e,t,n,r)=>{for(var s=r>1?void 0:r?Yt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Gt(t,n,s),s};const Wt=[30,90,365],Oe={ready:"ok",ready_with_gaps:"warn",not_ready:"alarm"},Jt=90;let H=class extends O{constructor(){super(...arguments),this.points=null,this.keep=365,this.days=90,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await I.history(this.days);this.points=e.points,this.keep=e.keep_days,this.error=""}catch(e){this.error=f(e)}}render(){if(this.error&&!this.points)return a`<sw-state-panel state="error" heading=${c("errTitle")} hint=${this.error} data-state="error"></sw-state-panel>`;if(!this.points)return a`<div class="skl" aria-busy="true" aria-label=${c("loading")}></div>`;const e=jt(this.points,Jt),t=Wt.filter(n=>n<=this.keep);return a`<div class="panel flush fill" data-emerg-history>
      <div class="ctl"><span class="hint mut">${c("hRange")}</span><sw-segmented value=${String(this.days)} @change=${n=>{this.days=Number(n.detail.value),this.load()}}
        .options=${t.map(n=>({value:String(n),label:c("hDays",{n}),attrs:{"data-emerg-range":String(n)}}))}></sw-segmented>
        <span class="mut">${e.length?c("hSummary",{n:this.points.length}):""}</span></div>
      ${e.length?a`<div class="strip" role="img" aria-label=${c("viewHistory")}>${e.map(n=>a`<span class="bar" data-look=${Oe[n.verdict]} data-verdict=${n.verdict}
          title=${`${E(n.at)} - ${c(`verdict_${n.verdict}`)}`}></span>`)}</div>
        <div class="axis"><span>${E(e[0].at,!1)}</span><span>${E(e[e.length-1].at,!1)}</span></div>`:a`<div class="nomatch" data-emerg-history-empty>${c("hEmpty")}</div>`}
      <div class="legend">${["ready","ready_with_gaps","not_ready"].map(n=>a`<span data-look=${Oe[n]}><i></i>${c(`verdict_${n}`)}</span>`)}</div>
      ${this.error?a`<div class="err" role="alert">${this.error}</div>`:d}
    </div>`}};H.styles=[R,A`
    :host { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: 14px; }
    .fill { display: flex; flex-direction: column; flex: 1; min-block-size: 0; padding: 14px; gap: 12px; }
    .strip { flex: 1; min-block-size: 80px; display: flex; align-items: stretch; gap: 2px; }
    .bar { flex: 1 1 0; min-inline-size: 2px; border-radius: 2px; background: var(--c); }
    [data-look='ok'] { --c: var(--sw-success); }
    [data-look='warn'] { --c: var(--sw-warning); }
    [data-look='alarm'] { --c: var(--sw-danger); }
    .axis { display: flex; justify-content: space-between; color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    .legend { display: flex; gap: 16px; flex-wrap: wrap; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .legend i { display: inline-block; inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--c); margin-inline-end: 6px; }
    .ctl { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    ${Ie}
  `];te([p()],H.prototype,"points",2);te([p()],H.prototype,"keep",2);te([p()],H.prototype,"days",2);te([p()],H.prototype,"error",2);H=te([P("emergency-history-panel")],H);var Qt=Object.defineProperty,Xt=Object.getOwnPropertyDescriptor,se=(e,t,n,r)=>{for(var s=r>1?void 0:r?Xt(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&Qt(t,n,s),s};const Zt=["all","red","amber","unknown","not_applicable"],es={all:"kpiAll",red:"kpiRed",amber:"kpiAmber",unknown:"kpiUnknown",not_applicable:"kpiNa"},Pe={green:"ok",amber:"warn",red:"alarm",unknown:"unk",not_applicable:"unk",hidden:"unk"},ts={green:"check",amber:"warning",red:"warning",unknown:"info",not_applicable:"info",hidden:"lock"},ss={ready:"ok",ready_with_gaps:"warn",not_ready:"alarm"},as={ready:"check",ready_with_gaps:"warning",not_ready:"warning"},is=["power","fire","elevators","doors","people","records","cameras"];let K=class extends O{constructor(){super(...arguments),this.data=null,this.error="",this.filter="all",this.view="list",this.fit=new fe(this,()=>this.renderRoot.querySelector("[data-emerg-list]"),()=>this.view==="list"&&!!this.data),this.poll=new ve(this)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("readiness",6e4,()=>this.load())}willUpdate(){this.toggleAttribute("data-fit",this.fit.fits)}async load(){try{this.data=await I.page(),this.error=""}catch(e){this.data||(this.error=e instanceof D&&e.status===403?"forbidden":f(e))}}itemTitle(e){return ne()==="en"?Qe[e.id]??e.title:e.title}summary(e){return ne()==="en"&&e.code&&ge[e.code]&&!e.redacted?ge[e.code]:e.summary}row(e,t=!1){const n=Pe[e.status],r=Bt(e.age_s,ne());return a`<div class="item ${e.status}" data-fit-item ?data-off=${t} data-look=${n} data-emerg-item=${e.id} data-status=${e.status}>
      <span class="disc" aria-hidden="true"><sw-icon name=${ts[e.status]} size="16"></sw-icon></span>
      <div><div class="t1">${this.itemTitle(e)}${e.critical&&!e.redacted?a`<span class="chip" data-look="unk">${c("critical")}</span>`:d}</div>
        <div class="t2">${this.summary(e)}${e.na?a` · ${c("naBy",{by:e.na.by,at:E(e.na.at,!1)})}${e.na.note?` · ${e.na.note}`:""}`:d}${r?a` · ${c("age",{n:r})}`:d}</div>
        ${e.files?.length?a`<div class="t2 files" data-emerg-files>${c("files")}: ${e.files.map((s,o)=>a`${o?", ":""}<a class="fix" href=${s.href}>${s.name||s.kind}</a>`)}</div>`:d}</div>
      <div class="side"><span class="st">${c(`st_${e.status}`)}</span>${e.next?.href?a` <a class="fix noprint" href=${e.next.href}>${c("fix")}</a>`:d}</div>
    </div>`}render(){if(this.error==="forbidden")return a`<sw-state-panel state="forbidden" heading=${c("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`;const e=this.data;if(!e)return this.error?a`<sw-state-panel state="error" heading=${c("errTitle")} hint=${c("errHint")} actionLabel=${c("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:a`<div class="top"><div><h1>${c("title")}</h1></div></div><div class="skl" aria-busy="true" aria-label=${c("loading")} data-state="loading"></div>`;const t={all:e.items.length,red:e.counts.red,amber:e.counts.amber,unknown:e.counts.unknown,not_applicable:e.counts.not_applicable},n=e.items.filter(s=>Ft(this.filter,s.status)),r=is.filter(s=>n.some(o=>o.group===s));return a`
      <div class="top"><div><h1>${c("title")}</h1><p class="sub">${c("sub")}</p></div><span class="sp"></span>
        <div class="meta"><span class="vbadge" data-look=${ss[e.verdict]} data-emerg-verdict=${e.verdict}><sw-icon name=${as[e.verdict]} size="18"></sw-icon>${c(`verdict_${e.verdict}`)}</span>
          <span class="mut num">${c("checkedAt",{t:E(e.checked_at)})}</span>
          <sw-segmented class="noprint" data-emerg-views value=${this.view} @change=${s=>{this.view=s.detail.value}}
            .options=${["list","contacts","history",...e.can.manage?["settings"]:[]].map(s=>({value:s,label:c({list:"viewList",contacts:"viewContacts",history:"viewHistory",settings:"viewSettings"}[s]),attrs:{"data-emerg-view":s}}))}></sw-segmented>
          <button type="button" class="btn noprint" data-emerg-print @click=${()=>window.print()}><sw-icon name="download" size="16"></sw-icon>${c("print")}</button></div></div>
      ${e.banners.length?a`<div class="banners" data-emerg-banners>${e.banners.map(s=>a`<div class="banner" data-banner=${s.code}><sw-icon name="warning" size="18"></sw-icon>${c(`banner_${s.code}`)===`banner_${s.code}`?s.text:c(`banner_${s.code}`)}</div>`)}</div>`:d}
      ${this.view==="list"?this.listBody(e,t,n,r):this.view==="contacts"?a`<emergency-contacts-panel .manage=${e.can.manage}></emergency-contacts-panel>`:this.view==="history"?a`<emergency-history-panel></emergency-history-panel>`:a`<emergency-settings-panel></emergency-settings-panel>`}
      <div class="foot">${c("printNote")}<span class="printonly"> ${c("signed")}</span></div>`}listBody(e,t,n,r){return a`
      <div class="kpis noprint" role="group" aria-label=${c("filterLabel")} data-emerg-kpis>
        ${Zt.map(s=>a`<button type="button" class="kpi" data-k=${s} data-look=${s==="all"?d:Pe[s]} aria-pressed=${String(this.filter===s)} data-emerg-kpi=${s}
          @click=${()=>{this.filter=s}}><span class="dot" aria-hidden="true"></span><span><b>${t[s]}</b><span class="l">${c(es[s])}</span></span></button>`)}
      </div>
      <div class="panel flush fill"><div class="scroller" data-emerg-list>
        ${r.length?this.sections(n,r):a`<div class="nomatch">${c("empty")}</div>`}
      </div>${e.counts.hidden||this.fit.fits?a`<div class="pgfoot"><span data-emerg-hidden>${e.counts.hidden?c("hidden",{n:e.counts.hidden}):d}</span><span class="sp"></span>
        ${this.fit.pages>1?a`<sw-pager class="noprint" data-emerg-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${s=>this.fit.go(s.detail.page)}></sw-pager>`:d}</div>`:d}</div>`}sections(e,t){const n=t.map(s=>({g:s,items:e.filter(o=>o.group===s)}));this.fit.sync(n.reduce((s,o)=>s+o.items.length,0),`${this.filter}|${n.map(s=>s.items.map(o=>o.id).join(",")).join("|")}`);let r=0;return n.map(({g:s,items:o})=>{const l=r;r+=o.length;const h=o.map((u,k)=>!this.fit.shows(l+k));return a`<section class="gsec" ?data-off=${h.every(Boolean)} data-emerg-group=${s}><div class="grp">${c(`grp_${s}`)}</div><div class="gitems">${o.map((u,k)=>this.row(u,h[k]))}</div></section>`})}};K.styles=[R,A`
    :host { flex: 1; min-block-size: 0; }
    .fill { display: flex; flex-direction: column; flex: 1; min-block-size: 0; }
    .scroller { flex: 1; min-block-size: 0; overflow: auto; }
    .vbadge { display: inline-flex; align-items: center; gap: 8px; padding: 6px 16px; border-radius: var(--sw-r-pill); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-lg);
      background: var(--c); color: var(--sw-on-solid, #fff); }
    [data-look='ok'] { --c: var(--sw-success); --c-text: var(--sw-success-text); }
    [data-look='warn'] { --c: var(--sw-warning); --c-text: var(--sw-warning-text); }
    [data-look='alarm'] { --c: var(--sw-danger); --c-text: var(--sw-danger-text); }
    [data-look='unk'] { --c: var(--sw-unknown); --c-text: var(--sw-text-2); }
    .banners { display: grid; gap: 8px; }
    .banner { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--sw-r-md); background: var(--sw-warning-soft); border: 1px solid var(--sw-warning); font-weight: var(--sw-fw-semibold); }
    .grp { padding: 10px 14px 4px; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); background: var(--sw-surface-2); position: sticky; inset-block-start: 0; z-index: 1; }
    .item { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 10px 14px; border-block-end: 1px solid var(--sw-border); }
    .disc { inline-size: 28px; block-size: 28px; border-radius: 50%; display: inline-grid; place-items: center; background: var(--c-soft); color: var(--c-text); }
    .item .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
    .item .t2 { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .item .st { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--c-text); }
    .item.red { background: var(--sw-danger-soft); }
    a.fix { color: var(--sw-accent-text); text-decoration: none; font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    @media (hover: hover) and (pointer: fine) { a.fix:hover { text-decoration: underline; } }
    .foot { padding: 8px 14px; color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    .gsec { display: block; }
    /* the panel's foot: the rows the caller may not see, and the pager (its band is kept while the checklist fits the window) */
    .pgfoot { display: flex; align-items: center; gap: 10px; padding: 6px 14px; border-block-start: 1px solid var(--sw-border); color: var(--sw-text-3); font-size: var(--sw-fs-sm); min-block-size: 44px; box-sizing: border-box; }
    .pgfoot .sp { flex: 1; }
    @media screen and (min-width: 1024px) and (min-height: 560px) {
      :host([data-fit][data-long-lists='paged']) .scroller { overflow: hidden; }
      :host([data-fit]) [data-off] { display: none !important; }
    }
    .printonly { display: none; }
    @media (max-width: 767px) { .item { grid-template-columns: auto minmax(0, 1fr); } .item .side { grid-column: 2; } }
    @media print {
      .noprint, .kpis, .banners .noprint { display: none !important; }
      .printonly { display: block; }
      .scroller { overflow: visible; }
      :host { overflow: visible; }
    }
  `];se([p()],K.prototype,"data",2);se([p()],K.prototype,"error",2);se([p()],K.prototype,"filter",2);se([p()],K.prototype,"view",2);K=se([P("emergency-readiness-page")],K);var ns=Object.defineProperty,rs=Object.getOwnPropertyDescriptor,le=(e,t,n,r)=>{for(var s=r>1?void 0:r?rs(t,n):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,n,s):l(s))||s);return r&&s&&ns(t,n,s),s};let Y=class extends O{constructor(){super(...arguments),this.bubbleSkin=new He(this),this.route=null,this.access=Ke(),this.emergency=null}connectedCallback(){super.connectedCallback(),this.stop=Ge(e=>this.access=e),Ye(),I.module().then(e=>this.emergency=e,()=>this.emergency=null)}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}pages(){const e=pt(this.access).map(t=>({id:t,label:i(mt[t]),href:G(t)}));return this.emergency?.enabled&&this.emergency.can.view&&e.push({id:"emergency",label:c("tab"),href:`${ht}/emergency`}),e}body(e){const t=this.route,n=t?.segments??[];return n[2]==="scan"&&n[3]?a`<maint-scan-page .token=${n[3]} .access=${this.access}></maint-scan-page>`:n[2]==="emergency"?this.emergency?.enabled&&this.emergency.can.view?a`<emergency-readiness-page></emergency-readiness-page>`:a`<sw-state-panel state="forbidden" heading=${c("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`:e==="tags"?a`<maint-tags-page .access=${this.access}></maint-tags-page>`:e==="log"?a`<maint-log-page .access=${this.access}></maint-log-page>`:a`<maint-list-page .page=${e} .access=${this.access} .openTask=${t?.params.get("task")??""} .openRun=${t?.params.get("run")??""}></maint-list-page>`}render(){const e=this.access,t=gt(i("section"));if(e.enabled===null)return a`${t}<div class="skl tabs" aria-hidden="true"></div><div class="skl page" aria-busy="true" aria-label=${i("loading")} data-state="loading"></div>`;if(!e.enabled){const l=!Re()||ze("system.configure");return a`${t}<sw-state-panel icon="power" state="empty" heading=${i("offTitle")} hint=${i("offBody")} data-state="off">
        ${l?a`<a class="btn" href="#/system/infra/maintenance" data-maint-to-settings>${i("toSettings")}</a>`:d}</sw-state-panel>`}if(!e.view)return a`${t}<sw-state-panel state="forbidden" heading=${i("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`;const r=this.route?.segments[2]==="emergency"?"emergency":ut(this.route?.segments??[]),s=this.pages(),o=this.route?.segments[2]==="scan";return a`${o?d:a`<sw-tabs .items=${s} .active=${r} .variant=${We(null,2)} group-label=${i("pagesLabel")} data-maint-pages></sw-tabs>`}
      <div class="body" data-maint-page=${o?"scan":r}>${this.body(r)}</div>`}};Y.styles=[$t,A`
    /* owner 24.10: a control screen never scrolls as a PAGE - the section fills the height of the screen and each page scrolls inside its
       own panel (the list's table, the log, the tags). */
    :host {
      display: flex; flex-direction: column; gap: 14px; block-size: 100%; min-block-size: 0; padding: 14px var(--sw-page-pad) 16px; max-inline-size: var(--sw-content-max);
      inline-size: 100%; box-sizing: border-box; overflow: hidden;
    }
    sw-tabs { flex: none; } /* a scroll container in a flex column would shrink to nothing on a phone */
    .body { min-inline-size: 0; min-block-size: 0; flex: 1; display: flex; flex-direction: column; gap: 14px; }
    .body > * { flex: 1; min-block-size: 0; overflow: auto; }
    /* TKSET-POLISH-2331: the loading state has the section's shape (the page row, then the page), not one short block */
    .skl { border-radius: var(--sw-r-md); background: var(--sw-skeleton); }
    .skl.tabs { flex: none; block-size: 40px; inline-size: min(560px, 100%); border-radius: var(--sw-r-pill); }
    .skl.page { flex: 1; min-block-size: 160px; border-radius: var(--sw-r-xl); }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-block-size: 44px; box-sizing: border-box; border-radius: var(--sw-r-pill);
      padding: 0 18px; border: 1px solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text); font: inherit;
      font-weight: var(--sw-fw-semibold); text-decoration: none; transition: background-color 150ms ease, border-color 150ms ease, transform 160ms ease-out; }
    .btn:active { transform: scale(var(--sw-press-scale)); }
    .btn:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    @media (hover: hover) and (pointer: fine) { .btn:hover { background: var(--sw-surface-2); border-color: var(--sw-accent); } }
    @media (prefers-reduced-motion: reduce) { .btn { transition: none; } .btn:active { transform: none; } }
    @media (max-width: 767px) { :host { padding: 12px 14px 12px; gap: 12px; } }
    @media print { :host { overflow: visible; block-size: auto; } .body > * { overflow: visible; } }
  `,Je];le([g({attribute:!1})],Y.prototype,"route",2);le([p()],Y.prototype,"access",2);le([p()],Y.prototype,"emergency",2);Y=le([P("tickets-maintenance")],Y);export{Y as TicketsMaintenance};
