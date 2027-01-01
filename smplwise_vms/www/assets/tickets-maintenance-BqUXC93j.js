import{b as i,n as M,E as y,o as h,a as R,eg as v,z as $,c as L,A as d,es as re,q as P,eI as Ze,ua as et,ap as Ee,ub as tt,uc as st,bw as _e,ea as xe,h5 as Y,gs as Te,as as Ve,N as Ke,T as Ge,ud as at,dR as Ye,aW as it,K as nt,ed as rt,ee as ot,ef as lt,ez as dt}from"./index-BnthiMMC.js";import{b as ct}from"./bubble-chrome-BfsheCNE.js";import{m as n}from"./maintenance-CsFt7Vew.js";import{e as u,a as he,T as ke,E as pt,b as Oe}from"./emergency-CFqimjTj.js";import{e as N,S as ht}from"./emergency-DCdez0a6.js";import{h as ut,g as S,j as C,l as j,b as X,k as ue,n as We,t as W,p as H,q as ne,u as fe,v as mt,w as vt,x as Se,y as Pe,z as ft,A as me,B as $t,C as gt,P as bt,D as wt,E as Re,F as Ie,G as yt,H as qe,I as kt,J as _t,K as Je,L as te,M as $e,N as xt,S as zt,O as Ct,Q as Et}from"./model-BIE4MWl5.js";import"./sw-place-tree-0wCPH_Wz.js";import"./sw-pager-CmyogOii.js";import"./sw-table-FeDS225e.js";import{P as ze}from"./page-fit-CrWcEbz1.js";import{m as D}from"./styles-DwRR2DsH.js";import{l as J}from"./live-CHWCI2eL.js";import"./round-run-DtFb16Ss.js";import{T as Ce}from"./toast-controller-BPX0Tkjm.js";import{q as Tt}from"./qrcode-CWKHzRGU.js";import{r as Ot,p as ce,S as St,s as Pt,a as ge,b as Rt,t as It,G as qt,c as De,d as Dt}from"./stickers-model-CQSsnrKI.js";import{R as Nt}from"./read-back-XM9W5SwR.js";import{p as Lt}from"./events-print-BCg1I-2N.js";import{C as Bt}from"./base-DkgbH5fN.js";import{L as A,q as Mt}from"./print-ink-DHRRnzjf.js";import{t as p,S as Ne,b as Le}from"./stickers-RwDASO7l.js";import{l as At}from"./load-state-ssunqIN9.js";import{c as jt}from"./confirm-dialog-B0gvD0cK.js";import"./sw-logo-art-PLtEZJxU.js";import"./long-lists-B3Me5_aQ.js";import"./styles-B3RZPVz4.js";import"./fit-rows-B4eckIyC.js";import"./bytes-YNH61tyU.js";import"./load-state-logic-BQY85pC8.js";const Ft=M`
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
`;function Ut(e,t=!1){return t?i`<h1 class="pg-h1 lead-head" data-page-heading>${e}</h1>`:i`<h1 class="sr-h1" data-page-heading>${e}</h1>`}var Ht=Object.defineProperty,Vt=Object.getOwnPropertyDescriptor,O=(e,t,a,r)=>{for(var s=r>1?void 0:r?Vt(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&Ht(t,a,s),s};const be=()=>{const e=new Date,t=a=>String(a).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}`};function Kt(e,t,a){const r=/^(\d{4})-(\d{2})-(\d{2})$/.exec(e);if(!r)return"";const s=Number(r[1]),l=Number(r[2])-1,o=Number(r[3]),c=G=>String(G).padStart(2,"0");if(t==="day"||t==="week"){const G=new Date(Date.UTC(s,l,o+a*(t==="week"?7:1)));return`${G.getUTCFullYear()}-${c(G.getUTCMonth()+1)}-${c(G.getUTCDate())}`}const m=t==="year"?a*12:a,g=s+Math.floor((l+m)/12),U=(l+m)%12,f=new Date(Date.UTC(g,U+1,0)).getUTCDate();return`${g}-${c(U+1)}-${c(Math.min(o,f))}`}let x=class extends R{constructor(){super(...arguments),this.taskId="",this.mode="view",this.task=null,this.records=[],this.error="",this.busy=!1,this.formError="",this.confirmDelete=!1,this.fileBusy=!1,this.fileError="",this.confirmFile=null,this.f={performed_on:"",valid_until:"",next_due:"",note:""}}willUpdate(e){e.has("taskId")&&this.taskId&&this.load()}async load(){try{const[e,t]=await Promise.all([v.task(this.taskId),v.records(this.taskId).catch(()=>({items:[]}))]);this.task=e,this.records=t.items,this.error="";const a=e.kind==="certificate"||e.kind==="vendor_document";this.f={performed_on:be(),valid_until:a&&e.interval?Kt(be(),e.interval.unit,e.interval.count):"",next_due:"",note:""}}catch(e){this.error=$(e)}}close(){this.dispatchEvent(new CustomEvent("close"))}emit(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t}))}async complete(){const e=this.task;if(!e)return;const t=e.kind==="certificate"||e.kind==="vendor_document";if(t&&!e.interval&&!this.f.valid_until){this.formError=n("fRequired");return}this.busy=!0,this.formError="";try{await v.complete(e.id,{performed_on:this.f.performed_on||void 0,...t&&this.f.valid_until?{valid_until:this.f.valid_until}:{},...!t&&this.f.next_due?{next_due:this.f.next_due}:{},...this.f.note.trim()?{note:this.f.note.trim()}:{},revision:e.revision}),this.emit("changed",n(t?"renewedToast":"doneToast")),this.close()}catch(a){a instanceof L&&a.code==="revision_conflict"?(this.formError=n("conflict"),await this.load()):this.formError=$(a)}finally{this.busy=!1}}async setActive(e){const t=this.task;if(t){this.busy=!0;try{await v.update(t.id,{active:e,revision:t.revision}),this.emit("changed",n(e?"resumedToast":"pausedToast")),await this.load()}catch(a){this.formError=$(a)}finally{this.busy=!1}}}async removeTask(){const e=this.task;if(e){this.busy=!0;try{await v.remove(e.id),this.emit("removed",n("removedToast"))}catch(t){this.formError=$(t),this.busy=!1}}}async uploadFile(e){const t=this.task,a=e.files?.[0];if(e.value="",!(!t||!a)){this.fileBusy=!0,this.fileError="";try{await v.uploadFile(t.id,a),this.emit("changed",n("fileAddedToast")),await this.load()}catch(r){this.fileError=$(r)}finally{this.fileBusy=!1}}}async downloadFile(e){if(this.task){this.fileError="";try{await v.downloadFile(this.task.id,e)}catch(t){this.fileError=$(t)}}}async removeFile(e){const t=this.task;if(t){this.fileBusy=!0,this.fileError="";try{await v.removeFile(t.id,e.id),this.confirmFile=null,this.emit("changed",n("fileRemovedToast")),await this.load()}catch(a){this.fileError=$(a)}finally{this.fileBusy=!1}}}filesPanel(e){if(e.kind!=="certificate"&&e.kind!=="vendor_document")return d;const t=e.files??[];return i`<div class="panel" data-maint-files><div class="hd"><h4>${n("filesTitle")}</h4><span class="sp"></span>
        ${e.can.edit?i`<label class="btn sm" aria-disabled=${String(this.fileBusy)}><sw-icon name="plus" size="14"></sw-icon>${this.fileBusy?n("fileUploading"):n("fileAdd")}
          <input type="file" hidden accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" ?disabled=${this.fileBusy} data-maint-file-input @change=${a=>void this.uploadFile(a.target)}></label>`:d}</div>
      ${t.length?i`<ul class="hist" data-maint-file-list>${t.map(a=>i`<li data-maint-file=${a.id}><span class="t"><b>${a.name}</b><span class="mut"> · ${ut(a.bytes)}</span></span>
          <button type="button" class="btn sm" data-maint-file-download @click=${()=>void this.downloadFile(a)}><sw-icon name="download" size="14"></sw-icon>${n("fileDownload")}</button>
          ${e.can.edit?i`<button type="button" class="btn sm ghost" aria-label=${`${n("fileRemove")} ${a.name}`} data-maint-file-remove @click=${()=>{this.confirmFile=a}}><sw-icon name="trash" size="14"></sw-icon></button>`:d}</li>`)}</ul>`:i`<div class="mut" data-maint-files-empty>${n("filesEmpty")}</div>`}
      ${e.can.edit?i`<div class="mut">${n("fileHint")}</div>`:d}
      ${this.fileError?i`<div class="alert err" role="alert" data-maint-file-error>${this.fileError}</div>`:d}
      ${this.confirmFile?i`<div class="alert err" role="alertdialog" data-maint-file-confirm><sw-icon name="warning" size="18"></sw-icon><div>${n("fileRemoveConfirm",{n:this.confirmFile.name})}
        <div class="acts"><button type="button" class="btn sm dng" ?disabled=${this.fileBusy} data-maint-file-remove-yes @click=${()=>void this.removeFile(this.confirmFile)}>${n("fileRemove")}</button>
        <button type="button" class="btn sm" @click=${()=>{this.confirmFile=null}}>${n("cancel")}</button></div></div></div>`:d}
    </div>`}async startRound(){const e=this.task;if(e){if(e.open_run_id){this.emit("start-run",e.open_run_id);return}this.busy=!0;try{this.emit("start-run",(await v.startRun(e.id)).id)}catch(t){const a=t instanceof L?t.body?.details?.run_id:void 0;a?this.emit("start-run",a):this.formError=$(t)}finally{this.busy=!1}}}histLine(e){let t,a="ok";if(e.kind==="run"){const l=Object.values(e.answers??{}).filter(o=>o?.ok===!1).length;e.status==="cancelled"?(t=n("histRunCancelled"),a="unk"):e.status==="open"?(t=n("histRunOpen"),a="acc"):l?(t=n("histRunIssues",{n:l}),a="alarm"):t=n("histRunOk")}else e.valid_until?t=n("histRenewed",{d:S(e.valid_until)}):t=e.due_after?n("histDone",{d:S(e.due_after)}):n("histDoneNoNext");const r=e.performed_on?S(e.performed_on):C(e.started_at),s=e.ticket_ids?.length&&e.kind==="completion"?n("histViaTicket"):e.note;return i`<li data-look=${a} data-maint-hist=${e.id}><span class="dot" aria-hidden="true"></span><span class="t">${t}${s?i`<span class="mut"> · ${s}</span>`:d}</span>
      <span class="w">${[r,e.finished_by_name||e.started_by_name].filter(Boolean).join(" · ")}</span></li>`}completePanel(e){if(e.kind==="round")return!e.can.start_round&&!e.open_run_id?d:i`<div class="panel" data-maint-round-start><div class="hd"><h4>${n("kindRound")}</h4></div>
        <button type="button" class="btn pri big" ?disabled=${this.busy} data-maint-start @click=${()=>void this.startRound()}>${n(e.open_run_id?"continue":"scanStartRound")}</button></div>`;if(!e.can.complete||!e.active)return d;const t=e.kind==="certificate"||e.kind==="vendor_document";return i`<div class="panel" data-maint-complete><div class="hd"><h4>${n(t?"renewal":"doneTitle")}</h4></div>
      <div class="form">
        <div class="fld"><label for="po">${n(t?"performedOn":"performedOnPlan")}</label><input id="po" class="inp num" type="date" lang=${re()} max=${be()} .value=${this.f.performed_on}
          @input=${a=>{this.f={...this.f,performed_on:a.target.value}}}></div>
        ${t?i`<div class="fld"><label for="vu">${n("newValidUntil")}</label><input id="vu" class="inp num" type="date" lang=${re()} .value=${this.f.valid_until} data-maint-valid-until
            @input=${a=>{this.f={...this.f,valid_until:a.target.value}}}></div>`:e.can.edit?i`<div class="fld"><label for="nd">${n("nextDueOverride")}</label><input id="nd" class="inp num" type="date" lang=${re()} .value=${this.f.next_due}
            @input=${a=>{this.f={...this.f,next_due:a.target.value}}}></div>`:d}
        <div class="fld"><label for="nt">${n("note")}</label><input id="nt" class="inp" maxlength="300" .value=${this.f.note} @input=${a=>{this.f={...this.f,note:a.target.value}}}></div>
        ${this.formError?i`<div class="alert err" role="alert">${this.formError}</div>`:d}
        <button type="button" class="btn pri" ?disabled=${this.busy} data-maint-save-complete @click=${()=>void this.complete()}>${n(t?"saveRenewal":"saveDone")}</button>
      </div></div>`}body(e){const t=e.kind==="certificate"||e.kind==="vendor_document",a=j(e),r=e.elevator_name?["elevator",e.elevator_name]:e.generator_name?["generator",e.generator_name]:e.entity_name?["device",e.entity_name]:null,s=e.ticket_error?n(`ticketErr_${e.ticket_error}`):"";return i`<div class="two">
      <div>
        <div class="panel" data-look=${a} data-maint-due>
          <div class="hd"><div><div class="mut">${n(t?"validUntil":"dueBy")}</div><div class="bigdate">${e.due_date?S(e.due_date):n("dash")}${e.due_date&&e.due_time?i` <span data-maint-hour>${e.due_time}</span>`:d}</div></div><span class="sp"></span>
            <span class="badge">${X(e)}</span></div>
          <dl class="kv">
            ${r?i`<dt>${n(r[0])}</dt><dd>${r[1]}</dd>`:d}
            ${e.kind==="vendor_document"?i`<dt>${n("fDocType")}</dt><dd>${ue(e.doc_type)}</dd>`:i`<dt>${n("fCategory")}</dt><dd>${We(e.category)}</dd>`}
            ${e.owner_name?i`<dt>${n("owner")}</dt><dd>${e.owner_name}</dd>`:e.owner_team?i`<dt>${n("owner")}</dt><dd data-maint-team ?data-unassigned=${e.unassigned}>${e.unassigned?i`<span class="chip" data-look="warn">${W(e)}</span>`:W(e)}</dd>`:d}
            <dt>${n("reminder")}</dt><dd>${e.lead_days?n("reminderDays",{n:e.lead_days}):n("reminderSameDay")}</dd>
            ${this.access.ticketsOn&&(e.auto_ticket||e.ticket_id)?i`<dt>${n("requestRow")}</dt><dd data-maint-request-row>${e.auto_ticket?n("requestAuto"):""}
              ${e.ticket_id?i` · <a href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`}>${n("requestLast")}</a>`:d}${s?i`<div class="mut">${s}</div>`:d}</dd>`:d}
          </dl>
        </div>
        ${e.notes?i`<div class="panel"><div class="hd"><h4>${n("notes")}</h4></div><div style="white-space:pre-line">${e.notes}</div></div>`:d}
        ${e.vendor_id&&e.vendor_name?i`<button type="button" class="btn ghost" data-maint-open-vendor @click=${()=>this.emit("open-vendor",e.vendor_id)}>${n("colVendor")}: ${e.vendor_name}</button>`:d}
      </div>
      <div>
        ${this.completePanel(e)}
        ${this.filesPanel(e)}
        <div class="panel"><div class="hd"><h4>${n("history")}</h4></div>
          ${this.records.length?i`<ol class="hist" data-maint-history>${this.records.map(l=>this.histLine(l))}</ol>`:i`<div class="mut">${n("historyEmpty")}</div>`}
        </div>
      </div>
    </div>
    ${this.confirmDelete?i`<div class="alert err" role="alertdialog" data-maint-confirm-delete><sw-icon name="warning" size="18"></sw-icon><div>${n("removeConfirm",{t:e.title})}
      <div class="acts"><button type="button" class="btn sm dng" ?disabled=${this.busy} data-maint-delete-yes @click=${()=>void this.removeTask()}>${n("removeYes")}</button>
      <button type="button" class="btn sm" @click=${()=>{this.confirmDelete=!1}}>${n("cancel")}</button></div></div></div>`:d}`}render(){const e=this.task,t=e?[H(e.kind),ne(e.interval),e.place?.name,e.vendor_name].filter(Boolean).join(" · "):"";return i`<sw-dialog open xl heading=${e?.title??""} subheading=${t} data-maint-sheet=${this.taskId} @close=${()=>this.close()}>
      ${this.error?i`<sw-state-panel state="error" heading=${this.error} compact></sw-state-panel>`:e?this.body(e):i`<div class="skl" aria-busy="true" aria-label=${n("loading")}></div>`}
      ${e?i`<div class="foot" slot="footer">
        ${e.can.edit?i`<button type="button" class="btn ghost" ?disabled=${this.busy} data-maint-pause @click=${()=>void this.setActive(!e.active)}>${n(e.active?"pause":"resume")}</button>
          <button type="button" class="btn ghost" data-maint-delete @click=${()=>{this.confirmDelete=!0}}>${n("remove")}</button>`:d}
        <span class="sp"></span>
        ${e.can.edit?i`<button type="button" class="btn" data-maint-edit @click=${()=>this.emit("edit",{kind:e.kind,id:e.id})}><sw-icon name="edit" size="14"></sw-icon>${n("edit")}</button>`:d}
        <button type="button" class="btn" @click=${()=>this.close()}>${n("close")}</button>
      </div>`:d}
    </sw-dialog>`}updated(e){if(e.has("task")&&this.task&&this.mode==="complete"){const t=this.renderRoot.querySelector("[data-maint-valid-until], #po");requestAnimationFrame(()=>t?.focus())}}};x.styles=D;O([y()],x.prototype,"taskId",2);O([y()],x.prototype,"mode",2);O([y({attribute:!1})],x.prototype,"access",2);O([h()],x.prototype,"task",2);O([h()],x.prototype,"records",2);O([h()],x.prototype,"error",2);O([h()],x.prototype,"busy",2);O([h()],x.prototype,"formError",2);O([h()],x.prototype,"confirmDelete",2);O([h()],x.prototype,"fileBusy",2);O([h()],x.prototype,"fileError",2);O([h()],x.prototype,"confirmFile",2);O([h()],x.prototype,"f",2);x=O([P("maint-task-sheet")],x);var Gt=Object.defineProperty,Yt=Object.getOwnPropertyDescriptor,I=(e,t,a,r)=>{for(var s=r>1?void 0:r?Yt(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&Gt(t,a,s),s};const Wt={certificate:"formNewCert",vendor_document:"formNewDoc",preventive:"formNewPlan",round:"formNewRound"};let E=class extends R{constructor(){super(...arguments),this.kind="certificate",this.taskId=null,this.ticketsOn=!1,this.presetVendor="",this.opts=null,this.prev=null,this.d=fe("certificate"),this.errors={},this.error="",this.busy=!1,this.loaded=!1}willUpdate(e){(e.has("kind")||e.has("taskId"))&&!this.loaded&&this.load(),e.has("presetVendor")&&this.presetVendor&&(this.d={...this.d,vendor_id:this.presetVendor})}async load(){this.loaded=!0;try{const[e,t]=await Promise.all([v.options(),this.taskId?v.task(this.taskId):Promise.resolve(null)]);this.opts=e,this.prev=t,this.d=t?mt(t):{...fe(this.kind),vendor_id:this.presetVendor||""}}catch(e){this.error=$(e)}}set(e,t){if(this.d={...this.d,[e]:t},this.errors[e]){const{[e]:a,...r}=this.errors;this.errors=r}}async save(){const e={...vt(this.d),...this.teamError()};if(this.errors=e,!Object.keys(e).length){this.busy=!0,this.error="";try{const t=this.prev?await v.update(this.prev.id,Se(this.d,this.prev)):await v.create(Se(this.d));this.dispatchEvent(new CustomEvent("saved",{detail:{id:t.id,text:n("saved")}}))}catch(t){if(t instanceof L&&t.status===422){const a=Ze(t)[0];a&&(this.errors={...this.errors,[a==="interval"?"every":a]:a==="owner_team_id"?"fTeamPlace":a==="due_time"?"fBadTime":"fRequired"})}t instanceof L&&t.code==="revision_conflict"?(this.error=n("conflict"),this.loaded=!1,await this.load()):this.error=$(t)}finally{this.busy=!1}}}err(e){return this.errors[e]?i`<span class="err" id=${`e-${e}`}>${n(this.errors[e])}</span>`:d}text(e,t,a=!1){return i`<div class="fld"><label for=${`f-${e}`}>${n(t)}</label>
      ${a?i`<sw-field><textarea id=${`f-${e}`} maxlength="2000" .value=${this.d[e]} @input=${r=>this.set(e,r.target.value)}></textarea></sw-field>`:i`<sw-field><input id=${`f-${e}`} maxlength="120" .value=${this.d[e]} aria-invalid=${String(!!this.errors[e])} data-maint-field=${e}
            @input=${r=>this.set(e,r.target.value)}></sw-field>`}${this.err(e)}</div>`}date(e,t){return i`<div class="fld"><label for=${`f-${e}`}>${n(t)}</label><sw-field><input id=${`f-${e}`} class="num" type="date" lang=${re()} .value=${this.d[e]} aria-invalid=${String(!!this.errors[e])}
      data-maint-field=${e} @input=${a=>this.set(e,a.target.value)}></sw-field>${this.err(e)}</div>`}teamError(){const e=this.opts?.teams?.find(t=>t.id===this.d.owner_team_id);return e&&!Pe(e,this.d.place,this.opts?.places??[])?{owner_team_id:"fTeamPlace"}:{}}ownerField(e,t){const a=this.d,r=t?(e.teams??[]).filter(m=>m.id===a.owner_team_id||Pe(m,a.place,e.places)):[],s=this.prev?.owner_team;t&&s&&s.id===a.owner_team_id&&!r.some(m=>m.id===s.id)&&r.push({id:s.id,name:ft(s),building_id:null});const l=e.people.map(m=>i`<option value=${`u:${m.id}`} .selected=${J(m.id===a.owner_user_id)}>${m.name}</option>`),o=m=>{this.set("owner_team_id",m.startsWith("t:")?m.slice(2):""),this.set("owner_user_id",m.startsWith("u:")?m.slice(2):"")},c=i`<div class="fld"><label for="f-owner">${n("fOwner")}</label><sw-field><select id="f-owner" data-maint-field="owner" aria-invalid=${String(!!this.errors.owner_team_id)}
        aria-describedby=${this.errors.owner_team_id?"e-owner_team_id":d} @change=${m=>o(m.target.value)}>
        <option value="" .selected=${J(!a.owner_user_id&&!a.owner_team_id)}>${n("fOwnerNone")}</option>
        ${r.length?i`<optgroup label=${n("fOwnerTeams")}>${r.map(m=>i`<option value=${`t:${m.id}`} .selected=${J(m.id===a.owner_team_id)}>${n("teamWhoever",{t:m.name})}</option>`)}</optgroup>
          <optgroup label=${n("fOwnerPeople")}>${l}</optgroup>`:l}</select></sw-field>${this.err("owner_team_id")}</div>`;return t?i`<div class="row">${c}<div class="fld"><label for="f-time">${n("fTime")}</label><sw-field><input id="f-time" class="num" type="time" lang=${re()} .value=${a.due_time} data-maint-field="due_time"
        aria-describedby="f-time-h" aria-invalid=${String(!!this.errors.due_time)} @input=${m=>this.set("due_time",m.target.value)}></sw-field>
        <span class="mut" id="f-time-h">${n("fTimeHint")}</span>${this.err("due_time")}</div></div>`:c}vendorField(e){const t=e.vendors.find(s=>s.id===this.d.vendor_id),a=me(t),r=this.d.kind==="vendor_document";return i`<div class="fld"><label for="f-vendor">${n("fVendor")}</label>
      <sw-field><select id="f-vendor" aria-invalid=${String(!!this.errors.vendor_id)} data-maint-field="vendor_id" @change=${s=>this.set("vendor_id",s.target.value)}>
        ${r?d:i`<option value="" ?selected=${!this.d.vendor_id}>${n("fVendorNone")}</option>`}
        ${r&&!this.d.vendor_id?i`<option value="" selected disabled>${n("fVendor")}</option>`:d}
        ${e.vendors.map(s=>{const l=me(s);return i`<option value=${s.id} ?selected=${s.id===this.d.vendor_id}>${s.name}${l&&l.look!=="ok"?` · ${l.text}`:""}</option>`})}
      </select></sw-field>
      ${a&&a.look!=="ok"&&this.d.kind!=="vendor_document"?i`<span class="chip" data-look=${a.look} data-maint-vendor-mark>${a.text}</span>`:d}${this.err("vendor_id")}</div>`}assetField(e){const t=e.elevators??[],a=e.generators??[];return!t.length&&!a.length?d:i`<div class="fld"><label for="f-asset">${n("fAsset")}</label>
      <sw-field><select id="f-asset" data-maint-field="asset" @change=${r=>this.set("asset",r.target.value)}>
        <option value="" ?selected=${!this.d.asset}>${n("fAssetNone")}</option>
        ${t.length?i`<optgroup label=${n("elevator")}>${t.map(r=>i`<option value=${`elevator:${r.id}`} ?selected=${this.d.asset===`elevator:${r.id}`}>${r.name}</option>`)}</optgroup>`:d}
        ${a.length?i`<optgroup label=${n("generator")}>${a.map(r=>i`<option value=${`generator:${r.id}`} ?selected=${this.d.asset===`generator:${r.id}`}>${r.name}</option>`)}</optgroup>`:d}
      </select></sw-field></div>`}intervalField(){const e=this.d.kind==="certificate"||this.d.kind==="vendor_document";return i`<div class="row"><div class="fld"><label for="f-every">${n("fInterval")}</label>
        <sw-field><input id="f-every" class="num" inputmode="numeric" .value=${this.d.every} placeholder=${e?n("fIntervalNone"):""} aria-invalid=${String(!!this.errors.every)} data-maint-field="every"
          @input=${t=>this.set("every",t.target.value.replace(/[^0-9]/g,"").slice(0,3))}></sw-field>${this.err("every")}</div>
      <div class="fld"><label for="f-unit" class="lbl">&nbsp;</label><sw-field><select id="f-unit" aria-label=${n("fInterval")} @change=${t=>this.set("unit",t.target.value)}>
        ${et.map(t=>i`<option value=${t} ?selected=${this.d.unit===t}>${n(`fUnit_${t}`)}</option>`)}</select></sw-field></div></div>`}checklist(){const e=this.d.checklist,t=(r,s)=>this.set("checklist",e.map((l,o)=>o===r?{...l,...s}:l)),a=r=>r.trim()===""||Number.isNaN(Number(r))?null:Number(r);return i`<div class="fld"><span class="lbl">${n("fChecklist")}</span><div class="items" data-maint-checklist>
      ${e.map((r,s)=>i`<div class="item" data-maint-item=${s}>
        <div class="fld"><label for=${`it-${r._id}`}>${n("fItemLabel")} ${s+1}</label><sw-field><input id=${`it-${r._id}`} maxlength="120" .value=${r.label} @input=${l=>t(s,{label:l.target.value})}></sw-field></div>
        <div class="fld"><label for=${`ik-${r._id}`}>${n("fItemKind")}</label><sw-field><select id=${`ik-${r._id}`} @change=${l=>t(s,{kind:l.target.value})}>
          ${["check","number","text"].map(l=>i`<option value=${l} .selected=${J((r.kind??"check")===l)}>${n(l==="check"?"fItemCheck":l==="number"?"fItemNumber":"fItemText")}</option>`)}</select></sw-field></div>
        <button type="button" class="btn sm ghost" aria-label=${`${n("fItemRemove")} ${s+1}`} @click=${()=>this.set("checklist",e.filter((l,o)=>o!==s))}><sw-icon name="trash" size="14"></sw-icon></button>
        <div class="range">
          ${r.kind==="number"?i`<label class="mut" for=${`mn-${r._id}`}>${n("fItemMin")}</label><sw-field><input id=${`mn-${r._id}`} class="num" inputmode="decimal" .value=${r.min??""} @input=${l=>t(s,{min:a(l.target.value)})}></sw-field>
            <label class="mut" for=${`mx-${r._id}`}>${n("fItemMax")}</label><sw-field><input id=${`mx-${r._id}`} class="num" inputmode="decimal" .value=${r.max??""} @input=${l=>t(s,{max:a(l.target.value)})}></sw-field>`:d}
          <label class="check"><sw-toggle size="sm" labelHidden in-label label=${n("fItemRequired")} .checked=${r.required!==!1} @change=${l=>t(s,{required:Ee(l)})}></sw-toggle>${n("fItemRequired")}</label>
          ${this.err(`item${s}`)}
        </div></div>`)}
      <button type="button" class="btn sm" data-maint-add-item @click=${()=>this.set("checklist",[...e,$t()])}><sw-icon name="plus" size="14"></sw-icon>${n("fAddItem")}</button>
      ${this.err("checklist")}</div></div>`}fields(e){const t=this.d.kind,a=t==="preventive"||t==="round",r=gt(e),s=e.defaults.lead_days[t],l=["certificate","vendor_document"];return i`<div class="form" data-maint-form=${t}>
      ${!this.taskId&&l.includes(t)?i`<sw-segmented label=${n("fKind")} data-maint-form-kind value=${t}
        @change=${o=>{const c=o.detail.value;this.d={...fe(c),title:this.d.title,vendor_id:this.d.vendor_id},this.errors={}}}
        .options=${l.map(o=>({value:o,label:n(o==="certificate"?"kindCerts":"kindVendorDocs"),attrs:{"data-kind":o}}))}></sw-segmented>`:d}
      ${this.text("title","fTitle")}
      <div class="row">
        ${t==="vendor_document"?i`<div class="fld"><label for="f-doc">${n("fDocType")}</label><sw-field><select id="f-doc" data-maint-field="doc_type" @change=${o=>this.set("doc_type",o.target.value)}>
              ${tt.map(o=>i`<option value=${o} ?selected=${this.d.doc_type===o}>${ue(o)}</option>`)}</select></sw-field></div>`:i`<div class="fld"><label for="f-cat">${n("fCategory")}</label><sw-field><select id="f-cat" @change=${o=>this.set("category",o.target.value)}>
              ${st.map(o=>i`<option value=${o} ?selected=${this.d.category===o}>${We(o)}</option>`)}</select></sw-field></div>`}
        ${t==="vendor_document"?d:i`<div class="fld"><label for="f-place">${n("fPlace")}</label><sw-field><select id="f-place" data-maint-field="place" @change=${o=>this.set("place",o.target.value)}>
          ${e.placeless||!r.length?i`<option value="" ?selected=${!this.d.place}>${n("fPlaceNone")}</option>`:d}
          ${r.map(o=>i`<option value=${o.value} ?selected=${this.d.place===o.value}>${o.label}</option>`)}</select></sw-field></div>`}
      </div>
      ${t==="vendor_document"?d:this.assetField(e)}
      ${this.vendorField(e)}
      <div class="row">${a?this.date("anchor_date","fFirstDate"):this.date("due_date","fValidUntil")}
        <div class="fld"><label for="f-lead">${n("fLead")}</label><sw-field><input id="f-lead" class="num" inputmode="numeric" .value=${this.d.lead} placeholder=${String(s)}
          aria-describedby="f-lead-h" aria-invalid=${String(!!this.errors.lead)} data-maint-field="lead" @input=${o=>this.set("lead",o.target.value.replace(/[^0-9]/g,"").slice(0,3))}></sw-field>
          <span class="mut" id="f-lead-h">${n("fLeadHint",{n:s})}</span>${this.err("lead")}</div></div>
      ${this.intervalField()}
      ${this.ownerField(e,a)}
      ${a?this.checklist():d}
      ${this.ticketsOn&&e.tickets_on&&t!=="vendor_document"?i`<div class="fld" data-maint-auto-ticket>
        <label class="check"><sw-toggle size="sm" labelHidden in-label label=${n("fAutoTicket")} .checked=${this.d.auto_ticket} @change=${o=>this.set("auto_ticket",Ee(o))}></sw-toggle>${n("fAutoTicket")}</label>
        ${this.d.auto_ticket?i`<sw-field><select aria-label=${n("fDepartment")} aria-invalid=${String(!!this.errors.department_id)} data-maint-field="department_id" @change=${o=>this.set("department_id",o.target.value)}>
          <option value="" ?selected=${!this.d.department_id} disabled>${n("fDepartmentPick")}</option>${e.departments.map(o=>i`<option value=${o.id} ?selected=${o.id===this.d.department_id}>${o.name}</option>`)}</select></sw-field>${this.err("department_id")}`:d}</div>`:d}
      ${this.text("notes","fNotes",!0)}
      ${this.error?i`<div class="alert err" role="alert" data-maint-form-error>${this.error}</div>`:d}
    </div>`}render(){const e=this.opts;return i`<sw-dialog open wide heading=${this.taskId?`${n("formEdit")}: ${this.prev?.title??""}`:n(Wt[this.kind])} data-maint-task-form @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      ${e?this.fields(e):this.error?i`<div class="alert err" role="alert">${this.error}</div>`:i`<div class="skl" aria-busy="true" aria-label=${n("loading")}></div>`}
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${n("cancel")}</button>
        <button type="button" class="btn pri" ?disabled=${this.busy||!e} data-maint-save @click=${()=>void this.save()}>${n(this.taskId?"fSave":"fCreate")}</button></div>
    </sw-dialog>`}};E.styles=D;I([y()],E.prototype,"kind",2);I([y()],E.prototype,"taskId",2);I([y({type:Boolean})],E.prototype,"ticketsOn",2);I([y()],E.prototype,"presetVendor",2);I([h()],E.prototype,"opts",2);I([h()],E.prototype,"prev",2);I([h()],E.prototype,"d",2);I([h()],E.prototype,"errors",2);I([h()],E.prototype,"error",2);I([h()],E.prototype,"busy",2);I([h()],E.prototype,"loaded",2);E=I([P("maint-task-form")],E);var Jt=Object.defineProperty,Xt=Object.getOwnPropertyDescriptor,ae=(e,t,a,r)=>{for(var s=r>1?void 0:r?Xt(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&Jt(t,a,s),s};let V=class extends R{constructor(){super(...arguments),this.vendorId="",this.card=null,this.vendors=[],this.error=""}willUpdate(e){e.has("vendorId")&&this.vendorId&&this.load()}async load(){try{const[e,t]=await Promise.all([v.vendor(this.vendorId),this.access?.ticketsOn?v.vendors().catch(()=>({items:[]})):Promise.resolve({items:[]})]);this.card=e,this.vendors=t.items}catch(e){this.error=$(e)}}open(e,t,a){a?.stopPropagation(),this.dispatchEvent(new CustomEvent("open-task",{detail:{id:e,mode:t}}))}render(){const e=this.card,t=this.vendors.find(r=>r.id===this.vendorId),a=me(t);return i`<sw-dialog open xl heading=${e?.name??""} subheading=${e?n("vendorSub",{n:e.documents.length}):""} data-maint-vendor=${this.vendorId} @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      ${this.error?i`<sw-state-panel state="error" heading=${this.error} compact></sw-state-panel>`:e?i`
        <div class="two">
          <div>
            <div class="panel"><div class="hd"><h4>${n("documents")}</h4><span class="sp"></span>
              ${this.access.manage?i`<button type="button" class="btn sm" data-maint-new-doc @click=${()=>this.dispatchEvent(new CustomEvent("new-document",{detail:this.vendorId}))}><sw-icon name="plus" size="14"></sw-icon>${n("newDocument")}</button>`:d}</div>
              ${e.documents.length?i`<div class="list" data-maint-docs>${e.documents.map(r=>i`<div class="li" data-look=${j(r)} data-maint-doc=${r.id}>
                  <div class="grow"><div class="t1">${ue(r.doc_type)}${r.title&&r.title!==ue(r.doc_type)?i` <span class="mut">· ${r.title}</span>`:d}</div>
                    <div class="t2">${n("validUntil")} <span class="num">${S(r.due_date)}</span></div></div>
                  <span class="badge">${X(r)}</span>
                  ${this.access.manage?i`<button type="button" class="btn sm" data-maint-doc-renew=${r.id} @click=${s=>this.open(r.id,"complete",s)}>${n("renew")}</button>`:i`<button type="button" class="btn sm ghost" @click=${s=>this.open(r.id,"view",s)}>${n("scanOpen")}</button>`}
                </div>`)}</div>`:i`<div class="mut">${n("noDocuments")}</div>`}
            </div>
            ${e.tasks.length?i`<div class="panel"><div class="hd"><h4>${n("vendorTasks")}</h4></div><div class="list">${e.tasks.map(r=>i`<div class="li" data-look=${j(r)}>
                <div class="grow"><div class="t1">${r.title}</div><div class="t2 num">${S(r.due_date)}</div></div><span class="badge">${X(r)}</span>
                <button type="button" class="btn sm ghost" @click=${s=>this.open(r.id,"view",s)}>${n("scanOpen")}</button></div>`)}</div></div>`:d}
          </div>
          ${this.access.ticketsOn&&this.vendors.length?i`<div><div class="panel" data-maint-picker><div class="hd"><h4>${n("vendorPicker")}</h4></div>
            <div class="list">${this.vendors.slice(0,8).map(r=>{const s=me(r);return i`<div class="li" data-look=${s?.look??"unk"}><div class="grow"><div class="t1">${r.name}</div></div>
                <span class="chip" data-look=${s?.look??"unk"}>${s?.text??n("vendorNoDocs")}</span></div>`})}</div>
            ${a?.look==="alarm"?i`<div class="alert err" role="note" style="margin-block-start:12px" data-maint-expired-note><sw-icon name="warning" size="18"></sw-icon>
              <div><b>${t?.expired.some(r=>r.doc_type==="insurance")?n("noValidInsurance",{v:e.name}):n("noValidDoc",{v:e.name})}</b><div class="mut">${n("needsApproval")}</div></div></div>`:d}
          </div></div>`:d}
        </div>`:i`<div class="skl" aria-busy="true" aria-label=${n("loading")}></div>`}
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${n("close")}</button></div>
    </sw-dialog>`}};V.styles=D;ae([y()],V.prototype,"vendorId",2);ae([y({attribute:!1})],V.prototype,"access",2);ae([h()],V.prototype,"card",2);ae([h()],V.prototype,"vendors",2);ae([h()],V.prototype,"error",2);V=ae([P("maint-vendor-card")],V);var Qt=Object.defineProperty,Zt=Object.getOwnPropertyDescriptor,_=(e,t,a,r)=>{for(var s=r>1?void 0:r?Zt(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&Qt(t,a,s),s};const Xe="sw.maintenance.collapsed",es={ok:"ok",warn:"warn",alarm:"bad",acc:"info",unk:void 0},ts=6e4;function ss(){try{const e=JSON.parse(localStorage.getItem(Xe)??"[]");return new Set(Array.isArray(e)?e.filter(t=>typeof t=="string").slice(0,200):[])}catch{return new Set}}const Be={ledger:{err:"errLedger",empty:"emptyLedger",emptyBody:"emptyLedgerBody",emptyBodyTickets:"emptyLedgerBody",add:"newCert",first:"firstCert",icon:"inbox"},plans:{err:"errPlans",empty:"emptyPlans",emptyBody:"emptyPlansBody",emptyBodyTickets:"emptyPlansTickets",add:"newPlan",first:"firstPlan",icon:"wrench"},rounds:{err:"errRounds",empty:"emptyRounds",emptyBody:"emptyRoundsBody",emptyBodyTickets:"emptyRoundsTickets",add:"newRound",first:"firstRound",icon:"check"}};let w=class extends R{constructor(){super(...arguments),this.page="ledger",this.openTask="",this.openRun="",this.items=null,this.error="",this.kpi="all",this.place="all",this.seg="all",this.q="",this.collapsed=ss(),this.sheet=null,this.sheetMode="view",this.form=null,this.vendor=null,this.run=null,this.toaster=new Ce(this,{ms:2600}),this.poll=new _e(this),this.loadedFor="",this.fit=new ze(this,()=>this.renderRoot.querySelector(".scrollx"),()=>!this.run&&!!this.items?.length),this.narrowMq=window.matchMedia("(max-width: 1100px)"),this.narrow=this.narrowMq.matches,this.onNarrow=()=>{this.narrow=this.narrowMq.matches},this.pendingVendor=""}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.narrowMq.addEventListener("change",this.onNarrow),this.narrow=this.narrowMq.matches,this.poll.every("tasks",ts,()=>this.load(),{when:()=>!this.run&&!this.form})}disconnectedCallback(){this.narrowMq.removeEventListener("change",this.onNarrow),super.disconnectedCallback()}willUpdate(e){e.has("page")&&this.loadedFor!==this.page&&(this.loadedFor=this.page,this.items=null,this.error="",this.kpi="all",this.seg="all",this.place="all",this.run=null,this.load()),e.has("openTask")&&this.openTask&&this.items&&this.openById(this.openTask),e.has("openRun")&&this.openRun&&(this.run=this.openRun),this.toggleAttribute("data-fit",this.fit.fits)}async load(){try{const e=bt[this.page],t=await Promise.all(e.map(r=>v.tasks({kind:r,include_inactive:!0}))),a=!this.items;this.items=t.flatMap(r=>r.items),this.error="",a&&this.openTask&&this.openById(this.openTask)}catch(e){this.items||(this.error=$(e))}}flash(e){this.toaster.show(e)}openById(e){const t=this.items?.find(a=>a.id===e);t?.kind==="vendor_document"&&t.vendor_id?this.vendor=t.vendor_id:this.sheet=e,this.sheetMode="view"}openRow(e){if(e.kind==="vendor_document"&&e.vendor_id){this.vendor=e.vendor_id;return}this.sheetMode="view",this.sheet=e.id}async act(e,t){t.stopPropagation();try{if(!e.active)await v.update(e.id,{active:!0,revision:e.revision}),this.flash(n("resumedToast"));else if(e.kind==="round"){e.open_run?this.run=e.open_run.id:this.run=(await v.startRun(e.id)).id;return}else if(e.kind==="preventive")await v.complete(e.id,{revision:e.revision}),this.flash(n("doneToast"));else{this.sheetMode="complete",this.sheet=e.id;return}await this.load()}catch(a){if(a instanceof L&&a.status===409){const r=a.body?.details?.run_id;if(r){this.run=r;return}this.flash(n("conflict")),await this.load();return}this.flash($(a))}}action(e,t=!1){const a=this.access;let r=null,s=!1;return e.active?e.kind==="round"?(r=a.perform?e.open_run?"continue":"start":null,s=!!e.open_run):e.kind==="preventive"?r=a.perform?"markDone":null:r=a.manage?"renew":null:r=a.manage?"resume":null,r?t?i`<sw-button size="sm" variant=${s?"primary":"secondary"} data-maint-act=${r} data-task=${e.id} @click=${l=>void this.act(e,l)}>${n(r)}</sw-button>`:i`<button type="button" class="btn sm ${s?"pri":""}" data-maint-act=${r} data-task=${e.id} @click=${l=>void this.act(e,l)}>${n(r)}</button>`:d}requestCell(e){return e.ticket_id?i`<a class="chip" data-look="acc" href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`} data-maint-ticket=${e.ticket_id} @click=${t=>t.stopPropagation()}>${n("requestOpen")}</a>`:e.auto_ticket?i`<span class="chip">${n("autoRequest")}</span>`:i`<span class="mut">${n("dash")}</span>`}nobody(e){return!!e.unassigned&&e.active&&!e.open_run}under(e){return[wt(e),e.open_run?"":W(e)].filter(Boolean).join(" · ")}placeName(e){return e.place?.name||""}kindCell(e){const t=ne(e.interval);return[H(e.kind),t].filter(Boolean).join(" · ")}requestTableCell(e){return e.ticket_id?i`<a class="chip" part="request" data-tone="info" data-nodot href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`} data-maint-ticket=${e.ticket_id} @click=${t=>t.stopPropagation()}>${n("requestOpen")}</a>`:e.auto_ticket?i`<span class="chip" data-nodot>${n("autoRequest")}</span>`:i`<span class="mut">${n("dash")}</span>`}columns(){const e=this.page,t=i`<span class="mut">${n("dash")}</span>`,a={key:"state",label:n("colState"),kind:"status",render:f=>i`<span class="chip" data-tone=${es[j(f)]??d} data-maint-badge>${X(f)}</span>`},r={key:"title",label:n(e==="ledger"?"colName":e==="plans"?"colPlan":"colRound"),render:f=>i`<span class="t1">${f.title}</span>${this.nobody(f)?i`<span class="chip" data-tone="warn" data-maint-unassigned>${W(f)}</span>`:this.under(f)?i`<span class="t2">${this.under(f)}</span>`:d}`},s={key:"place",label:n("colPlace"),render:f=>this.placeName(f)||t},l=!this.narrow,o=l?[{key:"vendor",label:n("colVendor"),render:f=>f.vendor_name||t}]:[],c={key:"due",label:n(e==="ledger"?"colValidUntil":"colNext"),render:f=>f.due_date&&f.active?i`<span class="num">${S(f.due_date)}</span>${f.due_time?i`<span class="t2 num" data-maint-hour>${f.due_time}</span>`:d}`:t},m={key:"act",label:"",kind:"actions",render:f=>this.action(f,!0)};if(e==="ledger")return[a,r,{key:"kind",label:n("colKind"),render:f=>this.kindCell(f)},s,...o,c,m];const g={key:"interval",label:n(e==="plans"?"colInterval":"colFreq"),render:f=>ne(f.interval)},U=this.access.ticketsOn&&l?[{key:"request",label:n("colRequest"),render:f=>this.requestTableCell(f)}]:[];return e==="plans"?[a,r,g,s,...o,c,...U,m]:[a,r,g,s,{key:"points",label:n("colPoints"),kind:"num",render:f=>String(f.checklist_count)},...l?[{key:"last",label:n("colLastRun"),render:f=>Re(f)||t}]:[],c,m]}when(e){return e.due_date?[S(e.due_date),e.due_time].filter(Boolean).join(" "):""}card(e){const t=this.page==="rounds"?[ne(e.interval),this.placeName(e),Re(e),this.when(e)]:[this.page==="ledger"?this.kindCell(e):ne(e.interval),this.placeName(e),e.vendor_name??"",e.active?this.when(e):""],a=this.action(e);return i`<div class="c" role="button" tabindex="0" data-look=${j(e)} data-maint-card=${e.id} @click=${()=>this.openRow(e)}
        @keydown=${r=>{(r.key==="Enter"||r.key===" ")&&(r.preventDefault(),this.openRow(e))}}>
      <div class="r1"><span class="t1">${e.title}</span><span class="badge">${X(e)}</span></div>
      <div class="mut">${t.filter(Boolean).join(" · ")}</div>
      ${W(e)&&!e.open_run?this.nobody(e)?i`<div><span class="chip" data-look="warn" data-maint-unassigned>${W(e)}</span></div>`:i`<div class="mut">${W(e)}</div>`:d}
      ${a!==d||this.page==="plans"&&this.access.ticketsOn&&e.ticket_id?i`<div class="r3">${a}${this.page==="plans"&&this.access.ticketsOn&&e.ticket_id?this.requestCell(e):d}</div>`:d}
    </div>`}toggleFold(e){const t=new Set(this.collapsed);t.has(e)?t.delete(e):t.add(e),this.collapsed=t;try{localStorage.setItem(Xe,JSON.stringify([...t]))}catch{}}top(e){const t=e.filter(r=>j(r)==="alarm").length,a=this.page==="ledger"?"certificate":this.page==="plans"?"preventive":"round";return i`<div class="top"><div><h1>${n(`page${this.page[0].toUpperCase()}${this.page.slice(1)}`)}</h1>
        <p class="sub" data-maint-sub>${n("section")} · ${e.length?n("subCount",{n:e.length,late:t}):n("subEmpty")}</p></div><span class="sp"></span>
      <div class="meta">
        ${this.access.manage?i`<button type="button" class="btn pri" data-maint-new=${a} @click=${()=>{this.form={kind:a,id:null}}}><sw-icon name="plus" size="16"></sw-icon>${n(Be[this.page].add)}</button>`:d}
      </div></div>`}overlays(){return i`
      ${this.sheet?i`<maint-task-sheet .taskId=${this.sheet} .mode=${this.sheetMode} .access=${this.access} @close=${()=>{this.sheet=null}}
          @changed=${e=>{this.flash(e.detail),this.load()}} @removed=${e=>{this.sheet=null,this.flash(e.detail),this.load()}}
          @edit=${e=>{this.sheet=null,this.form=e.detail}}
          @start-run=${e=>{this.sheet=null,this.run=e.detail}}
          @open-vendor=${e=>{this.sheet=null,this.vendor=e.detail}}></maint-task-sheet>`:d}
      ${this.form?i`<maint-task-form .kind=${this.form.kind} .taskId=${this.form.id} .ticketsOn=${this.access.ticketsOn} @close=${()=>{this.form=null}}
          @saved=${e=>{this.form=null,this.flash(e.detail.text),this.load()}}></maint-task-form>`:d}
      ${this.vendor?i`<maint-vendor-card .vendorId=${this.vendor} .access=${this.access} @close=${()=>{this.vendor=null}}
          @open-task=${e=>{this.vendor=null,this.sheetMode=e.detail.mode,this.sheet=e.detail.id}}
          @new-document=${e=>{this.vendor=null,this.form={kind:"vendor_document",id:null},this.pendingVendor=e.detail}}></maint-vendor-card>`:d}
      ${this.toast?i`<div class="toast" role="status" aria-live="polite" ${xe()}>${this.toast}</div>`:d}`}updated(){if(this.pendingVendor){const e=this.renderRoot.querySelector("maint-task-form");e&&(e.presetVendor=this.pendingVendor,this.pendingVendor="")}}render(){const e=Be[this.page];if(this.run)return i`<maint-round-run .runId=${this.run} .access=${this.access} @close=${()=>{this.run=null,this.load()}}
        @done=${c=>{this.run=null,this.flash(c.detail),this.load()}}></maint-round-run>${this.overlays()}`;if(!this.items)return this.error?i`<sw-state-panel state="error" heading=${n(e.err)} hint=${n("errHint")} actionLabel=${n("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:i`<div class="top"><div><h1>${n(`page${this.page[0].toUpperCase()}${this.page.slice(1)}`)}</h1></div></div><div class="skl" aria-busy="true" aria-label=${n("loading")} data-state="loading"></div>`;const t=this.items;if(!t.length)return i`${this.top(t)}
        <sw-state-panel icon=${e.icon} state="empty" heading=${n(e.empty)} hint=${n(this.access.ticketsOn?e.emptyBodyTickets:e.emptyBody)} data-state="empty">
          ${this.access.manage?i`<button type="button" class="btn pri" data-maint-first @click=${()=>{this.form={kind:this.page==="ledger"?"certificate":this.page==="plans"?"preventive":"round",id:null}}}><sw-icon name="plus" size="16"></sw-icon>${n(e.first)}</button>`:d}
        </sw-state-panel>${this.overlays()}`;const{shown:a,base:r}=Ie(t,{kpi:this.kpi,place:this.place,seg:this.seg,q:this.q}),s=yt(r),l=qe(t.filter(c=>Ie([c],{kpi:"all",place:"all",seg:this.seg,q:this.q}).shown.length),this.collapsed),o=kt(this.page,this.access.ticketsOn);return this.fit.sync(a.length,`${this.page}|${this.kpi}|${this.place}|${this.seg}|${this.q}`,a.map(c=>c.id).join(",")),i`${this.top(t)}
      <div class="kpis" role="group" aria-label=${n("kpiStatus")} data-maint-kpis>
        ${_t[this.page].map(c=>i`<button type="button" class="kpi" data-k=${c.key} data-look=${c.key==="all"?d:c.key} aria-pressed=${String(this.kpi===c.key)} data-maint-kpi=${c.key}
            @click=${()=>{this.kpi=this.kpi===c.key||c.key==="all"?"all":c.key}}><span class="dot" aria-hidden="true"></span><div><b>${s[c.key]}</b><span class="l">${n(c.label)}</span></div></button>`)}
      </div>
      <div class="cols">
        <aside class="panel flush tree-w"><sw-place-tree .rows=${l} .selected=${this.place} heading=${n("places")} foldLabel=${n("fold")} unfoldLabel=${n("unfold")} data-maint-tree
          @place-select=${c=>{this.place=c.detail}} @place-toggle=${c=>this.toggleFold(c.detail)}></sw-place-tree></aside>
        <div class="panel flush">
          <div class="tree-m"><select aria-label=${n("place")} data-maint-place-select @change=${c=>{this.place=c.target.value}}>
            ${qe(t).map(c=>i`<option value=${c.id} ?selected=${c.id===this.place}>${c.depth?"– ":""}${c.name} (${c.count})</option>`)}</select></div>
          <div class="toolbar">
            ${o.length?i`<sw-segmented label=${n(this.page==="ledger"?"kindFilter":this.page==="plans"?"requestFilter":"freqFilter")} data-maint-segs value=${this.seg} @change=${c=>{this.seg=c.detail.value}}
              .options=${o.map(c=>({value:c.key,label:n(c.label),attrs:{"data-seg":c.key}}))}></sw-segmented>`:d}
            <label class="search"><sw-icon name="search" size="14"></sw-icon><input type="search" placeholder=${n("search")} aria-label=${n("search")} .value=${this.q} data-maint-search
              @input=${c=>{this.q=c.target.value}}></label>
            ${this.fit.fits?i`<span class="pg">${this.fit.pages>1?i`<sw-pager data-maint-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${c=>this.fit.go(c.detail.page)}></sw-pager>`:d}</span>`:d}
          </div>
          ${a.length?i`
            <div class="scrollx"><section class="fitsec"><sw-table bare data-maint-table .columns=${this.columns()}
              .rows=${a.filter((c,m)=>this.fit.shows(m))}
              .rowAttrs=${c=>({"data-fit-item":!0,"data-maint-row":String(c.id),"data-look":j(c)})}
              @row-select=${c=>this.openRow(c.detail.row)}></sw-table></section></div>
            <div class="cards-m" data-maint-cards>${a.map(c=>this.card(c))}</div>`:i`<div class="nomatch" data-maint-nomatch>${n("noMatch")}</div>`}
        </div>
      </div>
      ${this.overlays()}`}};w.styles=[D,M`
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
  `];_([y()],w.prototype,"page",2);_([y({attribute:!1})],w.prototype,"access",2);_([y()],w.prototype,"openTask",2);_([y()],w.prototype,"openRun",2);_([h()],w.prototype,"items",2);_([h()],w.prototype,"error",2);_([h()],w.prototype,"kpi",2);_([h()],w.prototype,"place",2);_([h()],w.prototype,"seg",2);_([h()],w.prototype,"q",2);_([h()],w.prototype,"collapsed",2);_([h()],w.prototype,"sheet",2);_([h()],w.prototype,"sheetMode",2);_([h()],w.prototype,"form",2);_([h()],w.prototype,"vendor",2);_([h()],w.prototype,"run",2);_([h()],w.prototype,"narrow",2);w=_([P("maint-list-page")],w);var as=Object.defineProperty,is=Object.getOwnPropertyDescriptor,k=(e,t,a,r)=>{for(var s=r>1?void 0:r?is(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&as(t,a,s),s};const Me={scan:"all",thing:"",name:"",place:"",kind:"elevator",department:"",target:"",medium:"qr"},ns={elevator:"elevator",generator:"power",electrical:"power",pumps:"water",water:"water",hvac:"climate"};let b=class extends Bt{constructor(){super(...arguments),this.got=null,this.tags=[],this.base="",this.tasks=[],this.things=[],this.ready=!1,this.error="",this.filter="every",this.picked=new Set,this.size="m",this.words="both",this.openId="",this.ask=null,this.adding=!1,this.printing=!1,this.draft=Me,this.formError="",this.busy=!1,this.toaster=new Ce(this,{ms:3200}),this.back=new Nt(this,()=>this.load())}connectedCallback(){super.connectedCallback(),this.sizer=new ResizeObserver(([e])=>{const t=e?.contentRect.width??0;this.layout=t<640?"phone":t<1080?"mid":"wide"}),this.sizer.observe(this),this.load().then(e=>{e&&this.ready&&this.toaster.show(e)})}disconnectedCallback(){this.sizer?.disconnect(),super.disconnectedCallback()}get stickers(){return this.got??this.first}async load(){try{const[e,t,a]=await Promise.all([this.ready?v.stickers():this.first,v.tags(),v.tasks({include_inactive:!1}).catch(()=>({items:[]}))]);Object.assign(this,{got:e,tags:t.items,base:t.base_url,tasks:a.items,error:"",ready:!0})}catch(e){const t=$(e);return this.ready||(this.error=t),t}return this.back.landed(),""}targetText(e){return e.target_kind==="entity"?n("deviceSuffix",{n:e.target_name||e.target_id}):e.target_name||""}get rows(){const e={origin:window.location.origin,pathname:window.location.pathname};return Ot(this.stickers.items,this.tags,t=>Je(this.base,t.token,e),t=>this.targetText(t))}who(e){return e.on?i`<span class="scan" ?data-all=${e.scan==="all"}><sw-icon name=${e.scan==="all"?"globe":"users"} size="14"></sw-icon>${e.scan==="all"?p("כל אחד"):p("הצוות")}</span>`:i`<span class="scan" data-off>${p("כבויה")}</span>`}mark(e,t){const a=new Set(this.picked);for(const r of e)t?a.add(r):a.delete(r);this.picked=a}row(e){const t=this.picked.has(e.id)&&ce(e);return i`<div class="row" role="listitem" data-sticker=${e.id}>
      <label class="pick"><sw-checkbox in-label labelHidden .checked=${J(t)} ?disabled=${!ce(e)} label=${p("להדפיס את {n}",{n:e.name})} @change=${a=>this.mark([e.id],Te(a))}></sw-checkbox></label>
      <span class="ic"><sw-icon name=${e.icon} size="20"></sw-icon></span>
      <span class="tx"><b class="cut" dir="auto" title=${e.name}>${e.name}</b><small class="cut" dir="auto" title=${e.place}>${e.place}</small></span>
      ${this.who(e)}
      <span class="dim wide num cut">${e.last?C(e.last):p("עוד לא נסרק")}</span>
      <span class="wide num cut">${e.reports?this.count(e.reports):""}</span>
      <sw-button iconOnly size="sm" variant="ghost" icon="more" label=${p("פרטים: {n}",{n:e.name})} @click=${()=>{this.ask=null,this.openId=e.id}}></sw-button></div>`}count(e){return e===1?p("דיווח אחד"):p("{n} דיווחים",{n:e.toLocaleString()})}label(e,t,a=210){const r=o=>`${o/a*100}cqw`,s=Mt(e.url??""),l=r(t.h*.72);return i`<div class="label" dir="rtl" style=${`inline-size:${r(t.w)};block-size:${r(t.h)};font-size:${r(t.h*.075)}`}>
      ${Ve`<svg style=${`inline-size:${l};block-size:${l}`} viewBox=${`0 0 ${s.size} ${s.size}`} role="img" aria-label=${e.name} shape-rendering="crispEdges"><rect width=${s.size} height=${s.size} fill=${A.paper}></rect><path d=${s.d} fill=${A.code}></path></svg>`}
      <div><div class="n" dir="auto">${e.name}</div>${e.place?i`<div class="p" dir="auto">${e.place}</div>`:d}
        ${e.scan==="all"?i`<div class="a"><bdi dir="rtl" lang="he">${Ne.he}</bdi>${this.words==="both"?i`<bdi dir="ltr" lang="en">${Ne.en}</bdi>`:d}</div>`:d}</div></div>`}print(e,t){this.printing=!1,Lt(Pt(e,t,this.words),St)||this.toaster.show(p("לא הצלחנו לפתוח את חלון ההדפסה."))}printBody(e,t=!1){const a=ge.find(c=>c.id===this.size)??ge[1],r=e.filter(c=>this.picked.has(c.id)&&ce(c)),s=Rt(r.length,a),l=ge.map(c=>({id:c.id,label:p("{w}×{h} מ״מ",{w:c.w,h:c.h})})),o=r.length?s>1?p("הדפסת {n} מדבקות, {s} דפים",{n:r.length,s}):r.length===1?p("הדפסת מדבקה אחת"):p("הדפסת {n} מדבקות",{n:r.length}):p("סמנו מה להדפיס");return i`<div class="bar"><sw-dropdown label=${p("גודל")} .items=${l} .value=${a.id} data-sticker-size @change=${c=>{this.size=c.detail.id}}></sw-dropdown>
        <sw-segmented size="sm" label=${p("שפת המדבקה")} value=${this.words} .options=${[{value:"he",label:p("עברית")},{value:"both",label:p("עברית ואנגלית")}]} @change=${c=>{this.words=c.detail.value}}></sw-segmented></div>
      ${r[0]?i`<div class="one">${this.label(r[0],a,a.w)}</div>`:d}
      ${t?d:i`<div class="sheetroom"><div class="sheet"><div class="cells" style=${`grid-template-columns:repeat(${a.cols}, ${a.w/210*100}cqw);padding-block-start:${It(a)/210*100}cqw;gap:${qt/210*100}cqw`}>
        ${r.slice(0,a.cols*a.rows).map(c=>this.label(c,a))}</div></div></div>`}
      <p class="hint">${p("בחלון ההדפסה בוחרים גודל 100%, בלי התאמה לדף.")}</p>
      <sw-button block variant="primary" icon="qr" ?disabled=${!r.length} data-sticker-print-go @click=${()=>this.print(r,a)}>${o}</sw-button>`}get canPublic(){return De(this.stickers.missing)!=="intake"&&this.stickers.departments.length>0}async openNew(){const e=this.stickers.departments;if(this.draft={...Me,scan:this.canPublic?"all":"team",department:e.length===1?e[0].id:""},this.formError="",this.adding=!0,this.things.length)return;const t=[...new Map(this.tasks.filter(s=>s.entity_id).map(s=>{const l=s.entity_name||s.title;return[s.entity_id??"",{id:`device:${s.entity_id}`,label:l,group:p("התקנים"),kind:ns[s.category]??"other",name:l,place:s.place_path.map(o=>o.name).join(", "),entity:s.entity_id??void 0}]})).values()],a=await v.options().catch(()=>null),r=(s,l,o)=>o.map(c=>({id:`${l}:${c.id}`,label:c.name,group:s,kind:l,name:c.name,place:""}));this.things=[...r(p("מעליות"),"elevator",a?.elevators??[]),...r(p("גנרטורים"),"power",a?.generators??[]),...t,...r(p("מקומות"),"other",a?.places??[])]}async create(){const e=this.draft,t=e.name.trim(),[a,...r]=e.target.split(":");if(e.scan==="all"?!t||!e.department:!e.target){this.formError=p("חסרים פרטים.");return}await this.run(async()=>{const s=e.scan==="all"?(await v.createSticker({name:t,place:e.place.trim(),kind:e.kind,department_id:e.department,entity_id:this.things.find(l=>l.id===e.thing)?.entity})).id:`tag:${(await v.createTag({target_kind:a==="entity"?"entity":"task",target_id:r.join(":"),label:t||void 0,medium:e.medium})).id}`;return this.adding=!1,{text:p("המדבקה נוצרה וסומנה להדפסה."),holds:()=>this.rows.some(l=>l.id===s),also:()=>this.mark([s],!0)}})}async run(e){if(!this.busy){this.busy=!0,this.formError="";try{const t=await e();await this.back.confirm(()=>{t.also?.(),this.toaster.show(t.text)},t.holds)}catch(t){this.formError=$(t)}finally{this.busy=!1}}}set(e){this.draft={...this.draft,...e},this.formError=""}newDialog(){const e=this.draft,t=()=>{this.adding=!1},a=(o,c,m)=>i`<button type="button" aria-pressed=${String(e.scan===o)} data-scan=${o} @click=${()=>this.set({scan:o})}><b>${c}</b><span>${m}</span></button>`,r=(o,c,m,g)=>i`<input class="in" dir="auto" maxlength=${c} autocomplete="off" data-sticker-field=${g} .value=${o} @input=${U=>m(U.target.value)}>`,s=(o,c,m,g,U,f="")=>i`<sw-field label=${o}><sw-dropdown block label=${o} placeholder=${f} data-sticker-field=${U} .items=${c} .value=${m} @change=${G=>g(G.detail.id)}></sw-dropdown></sw-field>`,l=[...this.tasks.map(o=>({id:`task:${o.id}`,label:`${o.title} · ${H(o.kind)}`,group:p("משימות")})),...this.things.filter(o=>o.entity).map(o=>({id:`entity:${o.entity}`,label:o.label,group:p("התקנים")}))];return i`<sw-dialog open wide heading=${p("מדבקה חדשה")} data-sticker-new @close=${t}><div class="form">
      <sw-field label=${p("מי יכול לסרוק")}><div class="choice" role="group" aria-label=${p("מי יכול לסרוק")}>
        ${this.canPublic?a("all",p("כל אחד"),p("דיווח על תקלה בלבד, בלי כניסה למערכת")):d}${a("team",p("הצוות"),p("פותח את המשימה, אחרי כניסה למערכת"))}</div></sw-field>
      ${e.scan==="all"?i`
        ${this.things.length?s(p("על מה מדביקים"),this.things.map(o=>({id:o.id,label:o.label,group:o.group})),e.thing,o=>{const c=this.things.find(m=>m.id===o);c&&this.set({thing:o,name:c.name.slice(0,60),place:c.place.slice(0,80),kind:c.kind})},"thing",p("בחירה מהרשימה (לא חובה)")):d}
        <div class="two"><sw-field label=${p("השם על המדבקה")}>${r(e.name,60,o=>this.set({name:o}),"name")}</sw-field>
          <sw-field label=${p("המקום (לא חובה)")}>${r(e.place,80,o=>this.set({place:o}),"place")}</sw-field></div>
        <div class="two">${s(p("סוג הציוד"),this.stickers.kinds.map(o=>({id:o,label:p(Le[o]??Le.other)})),e.kind,o=>this.set({kind:o}),"kind")}
          ${s(p("לאן מגיע הדיווח"),this.stickers.departments.map(o=>({id:o.id,label:o.name})),e.department,o=>this.set({department:o}),"department",p("בחרו מחלקה"))}</div>`:i`${s(p("על מה מדביקים"),l,e.target,o=>this.set({target:o}),"target",p("בחרו משימה או התקן"))}
        <div class="two"><sw-field label=${p("השם על המדבקה")}>${r(e.name,120,o=>this.set({name:o}),"name")}</sw-field>
          <sw-field label=${n("tagMedium")}><sw-segmented label=${n("tagMedium")} value=${e.medium} .options=${["qr","nfc"].map(o=>({value:o,label:o.toUpperCase()}))} @change=${o=>this.set({medium:o.detail.value})}></sw-segmented></sw-field></div>`}
      ${this.formError?i`<p class="err" role="alert">${this.formError}</p>`:d}</div>
      <sw-button slot="footer" @click=${t}>${p("ביטול")}</sw-button><sw-button slot="footer" variant="primary" ?disabled=${this.busy} data-sticker-create @click=${()=>void this.create()}>${p("יצירה")}</sw-button></sw-dialog>`}openDialog(e){const t=()=>{this.openId="",this.ask=null,this.formError=""},a=e.sticker,r=(o,c,m,g)=>()=>void this.run(async()=>(await o(),t(),{text:c,holds:m,also:g})),s=()=>this.stickers.items.find(o=>o.id===e.id),l=this.formError?i`<p class="err" role="alert">${this.formError}</p>`:d;if(this.ask){const o=this.ask==="replace",c=e.tag?n("tagRevokeConfirm",{l:e.name}):o?p("המדבקה המודפסת תפסיק לעבוד מיד, ויהיה צריך להדביק חדשה במקומה."):p("המדבקה תוסר ולא תעבוד יותר. אי אפשר להחזיר אותה."),m=o&&a?r(async()=>{await v.replaceSticker(a.id),this.mark([e.id],!1)},p("נוצר קוד חדש וסומן להדפסה. הישן כבר לא עובד."),()=>{const g=s();return!!g&&(g.url!==a.url||g.replaced_at!==a.replaced_at)},()=>this.mark([e.id],!0)):r(async()=>{await(a?v.removeSticker(a.id):v.revokeTag(e.tag?.id??"")),this.mark([e.id],!1)},p("המדבקה הוסרה."),()=>!this.rows.some(g=>g.id===e.id));return i`<sw-dialog open heading=${o?p("החלפת הקוד"):p("הסרה")} subheading=${e.name} data-sticker-ask=${this.ask} @close=${t}><p class="p">${c}</p>${l}
        <sw-button slot="footer" @click=${()=>{this.ask=null,this.formError=""}}>${p("ביטול")}</sw-button>
        <sw-button slot="footer" variant=${o?"primary":"danger"} ?disabled=${this.busy} data-sticker-yes @click=${m}>${o?p("החלפת הקוד"):p("הסרה")}</sw-button></sw-dialog>`}return i`<sw-dialog open heading=${e.name} subheading=${e.place} data-sticker-open @close=${t}>
      <dl><dt>${p("מי סורק")}</dt><dd>${e.scan==="all"?p("כל אחד"):p("הצוות")}</dd><dt>${p("סריקה אחרונה")}</dt><dd class="num">${e.last?C(e.last):p("עוד לא נסרק")}</dd>
        ${a?i`<dt>${p("מצב")}</dt><dd>${a.on?p("פעילה"):p("כבויה")}</dd><dt>${p("מחלקה")}</dt><dd>${a.department}</dd>
          <dt>${p("דיווחים החודש")}</dt><dd class="num">${a.reports_month.toLocaleString()}</dd><dt>${p("סורבו היום")}</dt><dd class="num">${a.refused.toLocaleString()}</dd>
          <dt>${p("מגבלה")}</dt><dd>${p("6 בשעה מאותו טלפון, 20 ביום לכל מדבקה")}</dd>`:d}</dl>
      ${a&&!a.department_active?i`<p class="err">${p("המחלקה כבויה, ולכן המדבקה לא פעילה.")}</p>`:d}${l}
      <sw-button slot="footer" variant="danger" data-sticker-remove @click=${()=>{this.ask="remove"}}>${e.tag?n("tagRevoke"):p("הסרה")}</sw-button>
      ${a?i`<sw-button slot="footer" icon="refresh" data-sticker-replace @click=${()=>{this.ask="replace"}}>${p("החלפת הקוד")}</sw-button>
        <sw-button slot="footer" variant=${a.on?"secondary":"primary"} ?disabled=${this.busy} data-sticker-switch @click=${r(()=>v.switchSticker(a.id,!a.on),a.on?p("המדבקה כובתה. מי שסורק רואה שאינה פעילה."):p("המדבקה פועלת שוב."),()=>s()?.on===!a.on)}>${a.on?p("כיבוי"):p("הפעלה")}</sw-button>`:d}</sw-dialog>`}listCard(e){const t=this.filter==="every"?e:e.filter(s=>s.scan===this.filter),a=t.filter(ce).map(s=>s.id),r=a.filter(s=>this.picked.has(s)).length;return i`<section class="card" data-sticker-list>
      <div class="bar"><sw-segmented size="sm" label=${p("מי סורק")} value=${this.filter} .options=${[{value:"every",label:p("הכול")},{value:"all",label:p("כל אחד")},{value:"team",label:p("הצוות")}]} @change=${s=>{this.filter=s.detail.value,this.goTo("stickers",1)}}></sw-segmented>
        <span class="sp"></span>${a.length?i`<sw-checkbox class="all" .checked=${J(r===a.length)} .indeterminate=${J(r>0&&r<a.length)} label=${p("סימון הכול להדפסה")} data-sticker-all @change=${s=>this.mark(a,Te(s))}></sw-checkbox>`:d}</div>
      ${this.layout==="wide"&&t.length?i`<div class="row head" aria-hidden="true"><span></span><span></span><span>${p("איפה")}</span><span>${p("מי סורק")}</span><span>${p("סריקה אחרונה")}</span><span>${p("דיווחים החודש")}</span><span></span></div>`:d}
      ${t.length?this.list("stickers",t,s=>this.row(s)):i`<sw-state-panel icon="qr" state="empty" heading=${p("אין כאן מדבקות")}></sw-state-panel>`}</section>`}render(){if(!this.ready)return this.error?i`<sw-state-panel state="error" heading=${n("errTags")} hint=${n("errHint")} actionLabel=${n("retry")} @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:i`<sw-state-panel state="loading" heading=${n("loading")}></sw-state-panel>`;const e=this.rows,t=this.layout==="phone",a=e.find(l=>l.id===this.openId),r=De(this.stickers.missing),s=()=>void this.openNew();return i`<header><h1>${p("תגים ומדבקות")}</h1><span class="sp"></span>
        ${t&&e.length?i`<sw-button iconOnly icon="qr" label=${p("הדפסה")} data-sticker-print-open @click=${()=>{this.printing=!0}}></sw-button>`:d}
        ${e.length?i`<sw-button variant="primary" icon="plus" data-sticker-add @click=${s}>${p("מדבקה חדשה")}</sw-button>`:d}</header>
      ${r?i`<div class="notice" role="status" data-sticker-stop=${r}><sw-icon name="warning" size="16"></sw-icon>${r==="intake"?p("קליטת הפניות כבויה בהגדרות, ולכן הדיווחים לא יגיעו."):p("הדף הציבורי עוד לא מוכן, ולכן המדבקות לא יעבדו.")}</div>`:d}
      ${this.back.note()}
      ${e.length?i`<div class="body">${this.listCard(e)}${t?d:i`<section class="card" aria-label=${p("הדפסה")} data-sticker-print>${this.printBody(e)}</section>`}</div>`:i`<sw-state-panel icon="qr" state="empty" heading=${p("עוד אין מדבקות")} hint=${p("מדביקים על מעלית, שער או ארון, ומי שסורק מדווח על תקלה.")}><sw-button variant="primary" icon="plus" data-sticker-add @click=${s}>${p("מדבקה ראשונה")}</sw-button></sw-state-panel>`}
      ${this.adding?this.newDialog():d}${a?this.openDialog(a):d}
      ${this.printing&&t?i`<sw-dialog open heading=${p("הדפסה")} data-sticker-print @close=${()=>{this.printing=!1}}><div class="form">${this.printBody(e,!0)}</div></sw-dialog>`:d}
      ${this.toaster.text?i`<div class="toast" role="status" aria-live="polite" ${xe()}>${this.toaster.text}</div>`:d}`}};b.styles=M`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; inline-size: 100%; box-sizing: border-box; gap: var(--sw-s-3); }
    header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); }
    h1 { margin: 0; font-size: var(--sw-fs-3xl); line-height: 1.2; color: var(--sw-heading); }
    :host([data-layout='phone']) h1 { font-size: var(--sw-fs-2xl); }
    .sp { flex: 1; }
    .notice { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
    .body { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-4); grid-template: minmax(0, 1fr) / minmax(0, 1fr) 21rem; }
    :host([data-layout='mid']) .body { grid-template-columns: minmax(0, 1fr) 17rem; gap: var(--sw-s-3); }
    :host([data-layout='phone']) .body { grid-template: minmax(0, 1fr) / minmax(0, 1fr); }
    .card { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-1); padding: var(--sw-s-3) var(--sw-s-4); display: flex; flex-direction: column; gap: var(--sw-s-3); min-inline-size: 0; min-block-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); }
    .fit { flex: 1; min-block-size: 0; display: flex; flex-direction: column; overflow: hidden; }
    .row { display: grid; grid-template-columns: var(--sw-check-touch) 2.25rem minmax(0, 1fr) 9rem 9.5rem 7.5rem var(--sw-check-touch); gap: var(--sw-s-3); align-items: center; min-block-size: 3.5rem; border-block-end: thin solid var(--sw-border); box-sizing: border-box; flex: none; }
    :host([data-layout='mid']) .row { grid-template-columns: var(--sw-check-touch) 2.25rem minmax(0, 1fr) 8rem var(--sw-check-touch); }
    :host([data-layout='mid']) .row > .wide, :host([data-layout='phone']) .row > .wide { display: none; }
    :host([data-layout='phone']) .row { grid-template-columns: var(--sw-check-touch) minmax(0, 1fr) auto var(--sw-check-touch); gap: var(--sw-s-2); min-block-size: 4rem; }
    :host([data-layout='phone']) .row > .ic { display: none; }
    .row.head { min-block-size: 1.75rem; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .ic { inline-size: 2.25rem; block-size: 2.25rem; border-radius: var(--sw-r-md); display: grid; place-items: center; background: var(--sw-surface-2); color: var(--sw-text-2); }
    .tx { display: grid; min-inline-size: 0; }
    .tx > * { justify-self: start; max-inline-size: 100%; } /* a name in another direction stays beside its icon */
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .tx small, .dim { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .cut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cut[dir='auto'] { text-align: match-parent; } /* another script loses its end, not its beginning */
    .num { font-variant-numeric: tabular-nums; }
    .scan { justify-self: start; display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0.125rem var(--sw-s-2); border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); background: var(--sw-surface-3); color: var(--sw-text-2); white-space: nowrap; }
    .scan[data-all] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .scan[data-off] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    label.pick { display: grid; place-items: center; inline-size: var(--sw-check-touch); block-size: var(--sw-check-touch); cursor: pointer; }
    .all { display: inline-flex; align-items: center; min-block-size: var(--sw-check-touch); padding-inline: var(--sw-s-3); gap: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); cursor: pointer; }
    label.pick:has(sw-checkbox[disabled]) { cursor: default; }

    /* the sheet: an A4 in the proportion of the paper, each label at its size in millimetres (1cqw = 2.1 mm) */
    .sheetroom { flex: 1; min-block-size: 0; display: grid; place-items: center; container-type: size; }
    .sheet { inline-size: min(100cqw, calc(100cqh * 210 / 297)); aspect-ratio: 210 / 297; background: ${Y(A.paper)}; color: ${Y(A.ink)}; border: thin solid var(--sw-border-strong, var(--sw-border)); box-shadow: var(--sw-shadow-2); container-type: inline-size; box-sizing: border-box; }
    .cells { display: grid; justify-content: center; align-content: start; }
    .label { box-sizing: border-box; border: thin dashed ${Y(A.cut)}; overflow: hidden; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; line-height: 1.25; background: ${Y(A.paper)}; color: ${Y(A.ink)}; padding: 0.667em; gap: 0.667em; border-radius: 0.667em; }
    .label svg { display: block; }
    .label .n, .label .p { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow-wrap: anywhere; }
    .label .n { font-size: 1.267em; font-weight: 700; }
    .label .p { color: ${Y(A.muted)}; -webkit-line-clamp: 2; }
    .label .a { font-weight: 700; font-size: 1.133em; margin-block-start: 0.47em; white-space: nowrap; }
    .label .n, .label .p, .label .a bdi { text-align: right; } /* a label is a Hebrew one: its other language stands under the same edge */
    .label .a bdi { display: block; }
    /* one label, enlarged: what will be on the wall */
    .one { container-type: inline-size; flex: none; }
    .one .label { border-style: solid; border-color: var(--sw-border-strong, ${Y(A.cut)}); box-shadow: var(--sw-shadow-1); }
    .hint { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }

    .form { display: grid; gap: var(--sw-s-3); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .choice { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .choice button { display: grid; gap: 0.125rem; align-content: start; text-align: start; padding: var(--sw-s-3); border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); font: inherit; cursor: pointer; min-block-size: 4.5rem; }
    .choice button b { font-weight: var(--sw-fw-semibold); }
    .choice button span { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .choice button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); box-shadow: inset 0 0 0 0.0625rem var(--sw-accent); }
    .choice button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .err { margin: 0; color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .p { margin: 0; }
    dl { margin: 0; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--sw-s-2) var(--sw-s-4); }
    dt { color: var(--sw-text-2); }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); overflow-wrap: anywhere; }
    .toast { position: fixed; border: 0; margin-block: 0; inset-block-start: auto; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    @media (max-width: 40em) { .choice, .two { grid-template-columns: minmax(0, 1fr); } }
  `;k([y({attribute:!1})],b.prototype,"first",2);k([h()],b.prototype,"got",2);k([h()],b.prototype,"tags",2);k([h()],b.prototype,"base",2);k([h()],b.prototype,"tasks",2);k([h()],b.prototype,"things",2);k([h()],b.prototype,"ready",2);k([h()],b.prototype,"error",2);k([h()],b.prototype,"filter",2);k([h()],b.prototype,"picked",2);k([h()],b.prototype,"size",2);k([h()],b.prototype,"words",2);k([h()],b.prototype,"openId",2);k([h()],b.prototype,"ask",2);k([h()],b.prototype,"adding",2);k([h()],b.prototype,"printing",2);k([h()],b.prototype,"draft",2);k([h()],b.prototype,"formError",2);k([h()],b.prototype,"busy",2);b=k([P("maint-stickers-page")],b);var rs=Object.defineProperty,os=Object.getOwnPropertyDescriptor,q=(e,t,a,r)=>{for(var s=r>1?void 0:r?os(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&rs(t,a,s),s};function ls(e){const t=Tt(0,"M");t.addData(e),t.make();const a=t.getModuleCount(),r=2;let s="";for(let l=0;l<a;l++)for(let o=0;o<a;o++)t.isDark(l,o)&&(s+=`M${o+r} ${l+r}h1v1h-1z`);return{d:s,size:a+r*2}}const Ae="maint-printing";let pe=null;function we(e){try{pe||(pe=new CSSStyleSheet,pe.replaceSync(`@media print { html.${Ae} body { visibility: hidden; } }`),document.adoptedStyleSheets=[...document.adoptedStyleSheets,pe])}catch{}document.documentElement.classList.toggle(Ae,e)}let T=class extends R{constructor(){super(...arguments),this.tags=null,this.stickers=null,this.base="",this.error="",this.tasks=[],this.creating=!1,this.draft={target:"",label:"",medium:"qr"},this.revoke=null,this.busy=!1,this.toaster=new Ce(this,{ms:2600}),this.formError="",this.afterPrint=()=>we(!1)}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load(),window.addEventListener("afterprint",this.afterPrint)}disconnectedCallback(){window.removeEventListener("afterprint",this.afterPrint),we(!1),super.disconnectedCallback()}async load(){try{if(this.access.manage&&this.access.ticketsOn&&!this.tags){const a=await v.stickers().catch(()=>null);if(Dt(a)){this.stickers=a;return}}const[e,t]=await Promise.all([v.tags(),v.tasks({include_inactive:!1}).catch(()=>({items:[]}))]);this.tags=e.items,this.base=e.base_url,this.tasks=t.items,this.error=""}catch(e){this.tags||(this.error=$(e))}}flash(e){this.toaster.show(e)}url(e){return Je(this.base,e.token,{origin:window.location.origin,pathname:window.location.pathname})}tagColumns(){return[{key:"label",label:n("colLabel"),render:e=>i`<span class="t1">${e.label||this.targetText(e)}</span>`},{key:"target",label:n("colTarget"),render:e=>this.targetText(e)},{key:"medium",label:n("colMedium"),kind:"status",render:e=>i`<span class="chip" data-tone="info" data-nodot>${e.medium.toUpperCase()}</span>`},{key:"created_at",label:n("colCreated"),hideBelow:"tablet",render:e=>i`<span class="num">${S(e.created_at.slice(0,10))}</span>`},{key:"last_scan_at",label:n("colLastScan"),render:e=>e.last_scan_at?i`<span class="num">${C(e.last_scan_at)}</span>`:i`<span class="mut">${n("neverScanned")}</span>`},{key:"act",label:"",kind:"actions",render:e=>i`<sw-button size="sm" variant="danger" data-maint-revoke=${e.id} @click=${()=>{this.revoke=e}}>${n("tagRevoke")}</sw-button>`}]}targetText(e){return e.target_kind==="entity"?n("deviceSuffix",{n:e.target_name||e.target_id}):e.target_name||""}sticker(e){const t=ls(this.url(e)),a=this.tasks.find(s=>s.id===e.target_id),r=e.target_kind==="entity"?n("tagDevice"):[a?H(a.kind):"",a?.place?.name??""].filter(Boolean).join(" · ");return i`<div class="sticker" data-maint-sticker=${e.id}>
      ${Ve`<svg viewBox=${`0 0 ${t.size} ${t.size}`} role="img" aria-label=${e.label||this.targetText(e)} shape-rendering="crispEdges"><rect width=${t.size} height=${t.size} fill="#fff"></rect><path d=${t.d} fill="#000"></path></svg>`}
      <div class="l">${e.label||this.targetText(e)}</div><div class="s">${r||this.targetText(e)}</div><div class="path">#/m/${e.token.slice(0,4)}…</div></div>`}async create(){const[e,t]=this.draft.target.split(":");if(!e||!t){this.formError=n("fRequired");return}this.busy=!0,this.formError="";try{await v.createTag({target_kind:e==="entity"?"entity":"task",target_id:t,label:this.draft.label.trim()||void 0,medium:this.draft.medium}),this.creating=!1,this.flash(n("tagCreated")),await this.load()}catch(a){this.formError=$(a)}finally{this.busy=!1}}async doRevoke(e){this.busy=!0;try{await v.revokeTag(e.id),this.revoke=null,this.flash(n("tagRevoked")),await this.load()}catch(t){this.flash($(t))}finally{this.busy=!1}}print(){we(!0),requestAnimationFrame(()=>window.print())}createDialog(){const e=[...new Map(this.tasks.filter(t=>t.entity_id).map(t=>[t.entity_id,t.entity_name||t.entity_id])).entries()];return i`<sw-dialog open heading=${n("newTag")} data-maint-tag-form @close=${()=>{this.creating=!1}}>
      <div class="form">
        <div class="fld"><label for="tg-t">${n("tagFor")}</label><select id="tg-t" class="inp" data-maint-tag-target @change=${t=>{const a=t.target.value,r=this.tasks.find(s=>`task:${s.id}`===a);this.draft={...this.draft,target:a,label:this.draft.label||r?.title||""}}}>
          <option value="" .selected=${!this.draft.target} disabled>${n("tagFor")}</option>
          <optgroup label=${n("tagTask")}>${this.tasks.map(t=>i`<option value=${`task:${t.id}`}>${t.title} · ${H(t.kind)}</option>`)}</optgroup>
          ${e.length?i`<optgroup label=${n("tagDevice")}>${e.map(([t,a])=>i`<option value=${`entity:${t}`}>${a}</option>`)}</optgroup>`:d}
        </select></div>
        <div class="fld"><label for="tg-l">${n("tagLabel")}</label><input id="tg-l" class="inp" maxlength="120" .value=${this.draft.label} @input=${t=>{this.draft={...this.draft,label:t.target.value}}}></div>
        <div class="fld"><span class="lbl">${n("tagMedium")}</span><sw-segmented label=${n("tagMedium")} value=${this.draft.medium} @change=${t=>{this.draft={...this.draft,medium:t.detail.value}}}
          .options=${["qr","nfc"].map(t=>({value:t,label:t.toUpperCase()}))}></sw-segmented></div>
        ${this.formError?i`<div class="alert err" role="alert">${this.formError}</div>`:d}
      </div>
      <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>{this.creating=!1}}>${n("cancel")}</button>
        <button type="button" class="btn pri" ?disabled=${this.busy} data-maint-tag-save @click=${()=>void this.create()}>${n("tagCreate")}</button></div>
    </sw-dialog>`}render(){if(!this.access.manage)return i`<sw-state-panel state="forbidden" heading=${n("forbiddenTitle")} hint=${n("forbiddenTags")} data-state="forbidden"></sw-state-panel>`;if(this.stickers)return i`<maint-stickers-page .first=${this.stickers}></maint-stickers-page>`;if(!this.tags)return this.error?i`<sw-state-panel state="error" heading=${n("errTags")} hint=${n("errHint")} actionLabel=${n("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:i`<div class="skl" aria-busy="true" aria-label=${n("loading")} data-state="loading"></div>`;const e=this.tags.filter(s=>!s.revoked_at),t=()=>{this.draft={target:"",label:"",medium:"qr"},this.formError="",this.creating=!0},a=i`<div class="top noprint"><div><h1>${n("pageTags")}</h1><p class="sub">${n("section")} · ${n("subTags",{n:e.length})}</p></div><span class="sp"></span>
      <div class="meta">${e.length?i`<button type="button" class="btn" data-maint-print @click=${()=>this.print()}><sw-icon name="qr" size="16"></sw-icon>${n("printStickers")}</button>`:d}
        <button type="button" class="btn pri" data-maint-new-tag @click=${t}><sw-icon name="plus" size="16"></sw-icon>${n("newTag")}</button></div></div>`,r=i`${this.creating?this.createDialog():d}
      ${this.revoke?i`<sw-dialog open heading=${n("tagRevoke")} @close=${()=>{this.revoke=null}}><p>${n("tagRevokeConfirm",{l:this.revoke.label||this.targetText(this.revoke)})}</p>
        <div class="foot" slot="footer"><span class="sp"></span><button type="button" class="btn" @click=${()=>{this.revoke=null}}>${n("cancel")}</button>
          <button type="button" class="btn dng" ?disabled=${this.busy} data-maint-revoke-yes @click=${()=>void this.doRevoke(this.revoke)}>${n("tagRevoke")}</button></div></sw-dialog>`:d}
      ${this.toast?i`<div class="toast noprint" role="status" aria-live="polite" ${xe()}>${this.toast}</div>`:d}`;return e.length?i`${a}<div class="tagscroll">
      <p class="note noprint" data-maint-tag-url>${this.base?n("tagUrlHint",{u:this.base}):n("tagNoRemote")}</p>
      <div class="grid" data-maint-stickers>${e.map(s=>this.sticker(s))}</div>
      <div class="panel flush noprint">
        <div class="scrollx"><sw-table bare static-rows data-maint-tags-table .columns=${this.tagColumns()} .rows=${e}
          .rowAttrs=${s=>({"data-maint-tag":String(s.id)})}></sw-table></div>
        <div class="cards-m">${e.map(s=>i`<div class="c"><div class="r1"><span class="t1">${s.label||this.targetText(s)}</span><span class="chip" data-look="acc">${s.medium.toUpperCase()}</span></div>
          <div class="mut">${this.targetText(s)} · ${s.last_scan_at?C(s.last_scan_at):n("neverScanned")}</div>
          <div class="r3"><button type="button" class="btn sm dng" @click=${()=>{this.revoke=s}}>${n("tagRevoke")}</button></div></div>`)}</div>
      </div></div>
      ${r}`:i`${a}<sw-state-panel icon="qr" state="empty" heading=${n("emptyTags")} hint=${n("emptyTagsBody")} data-state="empty">
        <button type="button" class="btn pri" @click=${t}><sw-icon name="plus" size="16"></sw-icon>${n("firstTag")}</button></sw-state-panel>${r}`}};T.styles=[D,M`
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
  `];q([y({attribute:!1})],T.prototype,"access",2);q([h()],T.prototype,"tags",2);q([h()],T.prototype,"stickers",2);q([h()],T.prototype,"base",2);q([h()],T.prototype,"error",2);q([h()],T.prototype,"tasks",2);q([h()],T.prototype,"creating",2);q([h()],T.prototype,"draft",2);q([h()],T.prototype,"revoke",2);q([h()],T.prototype,"busy",2);q([h()],T.prototype,"formError",2);T=q([P("maint-tags-page")],T);var ds=Object.defineProperty,cs=Object.getOwnPropertyDescriptor,ie=(e,t,a,r)=>{for(var s=r>1?void 0:r?cs(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&ds(t,a,s),s};const je={due_soon:"warn",overdue:"alarm",request:"acc",request_failed:"alarm"},ps={due_soon:"warn",overdue:"bad",request:"info",request_failed:"bad"};let K=class extends R{constructor(){super(...arguments),this.log=null,this.error="",this.event="",this.failed=null,this.of="",this.poll=new _e(this),this.fit=new ze(this,()=>this.renderRoot.querySelector(".scroller"),()=>!!this.log?.items.length)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("log",6e4,()=>this.load())}willUpdate(){this.toggleAttribute("data-fit",this.fit.fits)}async load(){const e=this.event;try{const t=await v.reminderLog({event:e||void 0,limit:200});if(e!==this.event)return;this.log=t,this.of=e,this.failed=null,this.error=""}catch(t){if(e!==this.event)return;this.failed={e:t},this.log||(this.error=$(t))}}pick(e){this.event=e,this.failed=null,this.load()}columns(){const e=i`<span class="mut">${n("dash")}</span>`;return[{key:"at",label:n("colWhen"),render:t=>i`<span class="num">${C(t.at)}</span>`},{key:"event",label:n("colEvent"),kind:"status",render:t=>i`<span class="chip" data-tone=${ps[t.event]}>${n(`evt_${t.event}`)}</span>`},{key:"title",label:n("colTaskName"),render:t=>i`<a data-content class="t1" part="task" href=${`#/tickets/maintenance?task=${encodeURIComponent(t.task_id)}`}>${t.title}</a><span class="t2">${H(t.task_kind)}</span>`},{key:"due",label:n("colDueDate"),render:t=>t.due_date?i`<span class="num">${S(t.due_date)}</span>`:e},{key:"detail",label:"",render:t=>this.detailCell(t)}]}detailCell(e){if(e.event==="request"&&e.detail&&this.access.ticketsOn)return i`<a class="chip" part="request" data-tone="info" data-nodot href=${`#/tickets/${encodeURIComponent(e.detail)}`}>${n("requestOpen")}</a>`;if(e.event==="request_failed"&&e.detail){const t=`ticketErr_${e.detail}`;return i`<span class="mut">${n(t)===t?e.detail:n(t)}</span>`}return d}card(e){return i`<div class="c" data-maint-log-card=${e.id} data-look=${je[e.event]}>
      <div class="r1"><a data-content class="t1 task" href=${`#/tickets/maintenance?task=${encodeURIComponent(e.task_id)}`}>${e.title}</a><span class="mut num">${C(e.at)}</span></div>
      <div class="evt" data-look=${je[e.event]}><span class="dot" aria-hidden="true"></span>${n(`evt_${e.event}`)}${e.due_date?i`<span class="mut"> · ${S(e.due_date)}</span>`:d}</div>
    </div>`}render(){const e=s=>i`<div class="top"><div><h1>${n("pageLog")}</h1><p class="sub" data-maint-sub>${n("section")} · ${s}</p></div></div>`;if(!this.log)return this.error?i`<sw-state-panel state="error" heading=${n("errLog")} hint=${n("errHint")} actionLabel=${n("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:i`${e("")}<div class="skl" aria-busy="true" aria-label=${n("loading")} data-state="loading"></div>`;const t=this.log,a=!t.reminders_enabled,r=t.items.length?n("logSub",{n:t.items.length,k:t.keep_days}):n("logSubEmpty");return this.fit.sync(t.items.length,this.event,t.items.map(s=>s.id).join(",")),i`${e(r)}
      <div class="panel flush fill" data-maint-log>
        ${a?i`<div class="note" role="status" data-maint-log-off><sw-icon name="bell" size="16"></sw-icon><div><b>${n("logOffTitle")}</b> ${n("logOffBody")}</div><span class="sp"></span>
          ${!Ke()||Ge("system.configure")?i`<a class="btn sm" href="#/system/infra/maintenance" data-maint-to-settings>${n("logToSettings")}</a>`:d}</div>`:d}
        <div class="toolbar"><sw-segmented label=${n("evtFilter")} data-maint-log-filter value=${this.event} @change=${s=>this.pick(s.detail.value)}
          .options=${[{value:"",label:n("colAll"),attrs:{"data-ev":"all"}},...at.map(s=>({value:s,label:n(`evt_${s}`),attrs:{"data-ev":s}}))]}></sw-segmented>
          ${this.fit.fits?i`<span class="pg">${this.fit.pages>1?i`<sw-pager data-maint-log-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${s=>this.fit.go(s.detail.page)}></sw-pager>`:d}</span>`:d}</div>
        ${this.failed?At({error:this.failed.e,heading:n("errLog"),retry:()=>this.load()}):d}
        ${this.failed&&this.of!==this.event?d:t.items.length?i`<div class="scroller">
            <div class="scrollx"><section class="fitsec"><sw-table bare static-rows data-maint-log-table .columns=${this.columns()}
              .rows=${t.items.filter((s,l)=>this.fit.shows(l))}
              .rowAttrs=${s=>({"data-fit-item":!0,"data-maint-log-row":String(s.id),"data-event":String(s.event)})}></sw-table></section></div>
            <div class="cards-m">${t.items.map(s=>this.card(s))}</div></div>`:i`<sw-state-panel icon="bell" state="empty" heading=${n("emptyLog")} hint=${n("emptyLogBody")} data-state="empty"></sw-state-panel>`}
      </div>`}};K.styles=[D,M`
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
  `];ie([y({attribute:!1})],K.prototype,"access",2);ie([h()],K.prototype,"log",2);ie([h()],K.prototype,"error",2);ie([h()],K.prototype,"event",2);ie([h()],K.prototype,"failed",2);K=ie([P("maint-log-page")],K);var hs=Object.defineProperty,us=Object.getOwnPropertyDescriptor,oe=(e,t,a,r)=>{for(var s=r>1?void 0:r?us(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&hs(t,a,s),s};let Q=class extends R{constructor(){super(...arguments),this.token="",this.answer=null,this.error=""}willUpdate(e){e.has("token")&&this.token&&this.load()}async load(){try{const e=await v.scan(this.token);this.answer=e,e.kind==="task"&&e.task.kind!=="round"&&window.location.replace(`${te($e(e.task.kind))}?task=${encodeURIComponent(e.task.id)}`)}catch(e){this.error=e instanceof L&&e.status===404?"gone":$(e)}}async startRound(){const e=this.answer;if(e?.kind==="task")try{const t=e.task.open_run_id??(await v.startRun(e.task.id)).id;window.location.replace(`${te("rounds")}?run=${encodeURIComponent(t)}`)}catch(t){const a=t instanceof L?t.body?.details?.run_id:void 0;a?window.location.replace(`${te("rounds")}?run=${encodeURIComponent(a)}`):this.error=$(t)}}render(){if(this.error==="gone")return i`<sw-state-panel icon="qr" state="empty" heading=${n("scanNotFound")} hint=${n("scanNotFoundHint")} data-state="not-found"></sw-state-panel>`;if(this.error)return i`<sw-state-panel state="error" heading=${this.error} data-state="error"></sw-state-panel>`;const e=this.answer;if(!e)return i`<div class="skl" aria-busy="true" aria-label=${n("loading")} data-state="loading"></div>`;if(e.kind==="task"){const t=e.task;return i`<div class="top"><div><h1>${e.label||t.title}</h1><p class="sub">${n("scanTitle")} · ${H(t.kind)}${t.place?` · ${t.place.name}`:""}</p></div></div>
        <div class="panel" data-look=${j(t)} data-maint-scan-task=${t.id}><div class="hd"><div><div class="t1">${t.title}</div><div class="mut num">${S(t.due_date)}</div></div><span class="sp"></span><span class="badge">${X(t)}</span></div>
          ${t.can.start_round||t.open_run_id?i`<button type="button" class="btn pri big" data-maint-scan-start @click=${()=>void this.startRound()}>${n(t.open_run_id?"continue":"scanStartRound")}</button>`:i`<a class="btn" href=${`${te($e(t.kind))}?task=${encodeURIComponent(t.id)}`}>${n("scanOpen")}</a>`}</div>`}return i`<div class="top"><div><h1>${e.label||e.entity_id}</h1><p class="sub">${n("scanTitle")} · ${n("tagDevice")}</p></div><span class="sp"></span>
        <div class="meta"><a class="btn" href=${e.route} data-maint-scan-device>${n("scanOpen")}</a></div></div>
      ${this.access.ticketsOn&&e.open_requests!==null?i`<div class="chip" data-look="acc" data-maint-scan-requests>${n("scanOpenRequests",{n:e.open_requests})}</div>`:d}
      <div class="panel"><div class="hd"><h4>${n("scanDeviceTasks")}</h4></div>
        ${e.tasks.length?i`<div class="list">${e.tasks.map(t=>i`<a class="li" style="text-decoration:none;color:inherit" data-look=${j(t)} href=${`${te($e(t.kind))}?task=${encodeURIComponent(t.id)}`}>
            <div class="grow"><div class="t1">${t.title}</div><div class="t2">${H(t.kind)} · <span class="num">${S(t.due_date)}</span></div></div><span class="badge">${X(t)}</span></a>`)}</div>`:i`<div class="mut">${n("noMatch")}</div>`}</div>`}};Q.styles=D;oe([y()],Q.prototype,"token",2);oe([y({attribute:!1})],Q.prototype,"access",2);oe([h()],Q.prototype,"answer",2);oe([h()],Q.prototype,"error",2);Q=oe([P("maint-scan-page")],Q);function ms(e,t="he"){return e==null||e<0?"":e<3600?u("ageMin",{n:Math.max(1,Math.round(e/60))},t):e<172800?u("ageHour",{n:Math.round(e/3600)},t):u("ageDay",{n:Math.round(e/86400)},t)}function vs(e,t){return e==="all"||t===e}function ye(e,t,a){const r=e.trim();if(!/^\d+(\.\d+)?$/.test(r))return null;const s=Number(r);return s>=t&&s<=a?s:null}const Fe={ready:0,ready_with_gaps:1,not_ready:2};function fs(e,t){const a=[...e].sort((l,o)=>l.at.localeCompare(o.at));if(!a.length||t<1)return[];const r=Math.ceil(a.length/t),s=[];for(let l=0;l<a.length;l+=r){const o=a.slice(l,l+r),c=o.reduce((m,g)=>Fe[g.verdict]>Fe[m]?g.verdict:m,o[0].verdict);s.push({at:o[o.length-1].at,verdict:c,n:o.length})}return s}var $s=Object.defineProperty,gs=Object.getOwnPropertyDescriptor,z=(e,t,a,r)=>{for(var s=r>1?void 0:r?gs(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&$s(t,a,s),s};const bs=["E01","E02","E03","E04","E05","E06","E07","E09","E10","E11","E12","E14","E17","E18","E19"],ws=Object.keys(ke),Qe=M`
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
  ${Ye}
  ${it}
  .btn.sm { padding: 4px 10px; min-block-size: 30px; }
`;let B=class extends R{constructor(){super(...arguments),this.manage=!1,this.items=[],this.count=0,this.error="",this.msg="",this.form=null,this.loaded=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await N.contacts();this.items=e.items,this.count=e.count,this.error=""}catch(e){this.error=$(e)}this.loaded=!0}edit(e){this.msg="",this.form=e?{id:e.id,display_name:e.display_name,role_title:e.role_title,phone:e.phone??"",email:e.email??"",priority:String(e.priority),revision:e.revision}:{id:null,display_name:"",role_title:"",phone:"",email:"",priority:"100"}}async save(){const e=this.form;if(!e)return;if(!e.display_name.trim()||!e.phone.trim()&&!e.email.trim()){this.error=u("cRoute");return}const t={display_name:e.display_name.trim(),role_title:e.role_title.trim(),phone:e.phone.trim(),email:e.email.trim(),priority:Number(e.priority)||100};try{e.id?await N.updateContact(e.id,{...t,revision:e.revision}):await N.createContact(t),this.form=null,this.error="",this.msg=u("sSaved"),await this.load()}catch(a){this.error=a instanceof L&&a.status===409?u("sConflict"):$(a)}}async act(e){try{await e(),this.error="",await this.load()}catch(t){this.error=$(t)}}field(e,t,a){const r=this.form;return i`<div class="fld"><label for=${`ec-${e}`}>${u(t)}</label><input id=${`ec-${e}`} class="inp" dir=${a??"auto"} .value=${r[e]} data-emerg-contact-field=${e}
      @input=${s=>{this.form={...r,[e]:s.target.value}}}></div>`}render(){return this.loaded?this.manage?i`<div class="panel flush fill" data-emerg-contacts><div class="scroller">
      <div class="row"><h3>${u("viewContacts")}</h3><span class="sp"></span><button type="button" class="btn pri sm" data-emerg-contact-add @click=${()=>this.edit(null)}><sw-icon name="plus" size="14"></sw-icon>${u("cAdd")}</button></div>
      <p class="hint">${u("cPrivacy")}</p>
      ${this.form?i`<div class="panel card" data-emerg-contact-form><div class="grid">${this.field("display_name","cName")}${this.field("role_title","cRole")}${this.field("phone","cPhone","ltr")}${this.field("email","cEmail","ltr")}${this.field("priority","cPriority","ltr")}</div>
        <div class="row"><button type="button" class="btn pri sm" data-emerg-contact-save @click=${()=>void this.save()}>${u("cSave")}</button><button type="button" class="btn sm" @click=${()=>{this.form=null}}>${u("cCancel")}</button></div></div>`:d}
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}${this.msg?i`<div class="ok" role="status">${this.msg}</div>`:d}
      ${this.items.length?this.items.map(e=>i`<div class="row" data-emerg-contact=${e.id}>
          <div><b>${e.display_name}</b>${e.role_title?i` <span class="mut">${e.role_title}</span>`:d}${e.active?d:i` <span class="chip" data-look="unk">${u("cInactive")}</span>`}
            <div class="mut num">${e.phone??""} ${e.email??""}</div></div><span class="sp"></span>
          <span class="chip" data-look=${e.verified_ok?"ok":"warn"}>${e.last_verified_at?`${u("cVerified")} ${C(e.last_verified_at,!1)}`:u("cNever")}</span>
          <button type="button" class="btn sm" data-emerg-contact-verify @click=${()=>void this.act(()=>N.verifyContact(e.id))}>${u("cVerify")}</button>
          <button type="button" class="btn sm" aria-label=${u("cEdit")} title=${u("cEdit")} @click=${()=>this.edit(e)}><sw-icon name="edit" size="14"></sw-icon></button>
          <button type="button" class="btn sm dng" data-emerg-contact-delete @click=${async()=>{await jt({body:u("cDeleteConfirm"),danger:!0})&&this.act(()=>N.deleteContact(e.id))}}><sw-icon name="trash" size="14"></sw-icon>${u("cDelete")}</button>
        </div>`):i`<div class="nomatch">${u("cEmpty")}</div>`}
    </div></div>`:i`<div class="panel card" data-emerg-contacts-count><p>${u("cCountOnly",{n:this.count})}</p></div>`:i`<div class="skl" aria-busy="true" aria-label=${u("loading")}></div>`}};B.styles=[D,Qe];z([y({type:Boolean})],B.prototype,"manage",2);z([h()],B.prototype,"items",2);z([h()],B.prototype,"count",2);z([h()],B.prototype,"error",2);z([h()],B.prototype,"msg",2);z([h()],B.prototype,"form",2);z([h()],B.prototype,"loaded",2);B=z([P("emergency-contacts-panel")],B);let F=class extends R{constructor(){super(...arguments),this.cfg=null,this.error="",this.msg="",this.draft={},this.naNote={},this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.apply(await N.config()),this.error=""}catch(e){this.error=$(e)}}apply(e){this.cfg=e,this.draft=Object.fromEntries(Object.entries(e.thresholds.effective).map(([t,a])=>[t,String(a)]))}async put(e){if(!(!this.cfg||this.busy)){this.busy=!0;try{this.apply(await N.putConfig({revision:this.cfg.revision,...e})),this.error="",this.msg=u("sSaved")}catch(t){t instanceof L&&t.status===409?(this.msg="",this.error=u("sConflict"),await this.load()):this.error=$(t)}finally{this.busy=!1}}}slotName(e){return u(`slot_${e}`)}slots(e){return i`<section><h3>${u("sSlots")}</h3>${ht.map(t=>{const a=e.slots[t]??[],r=e.suggestions[t]??[];return i`<div class="row" data-emerg-slot=${t}><b>${this.slotName(t)}</b>
        ${a.length?a.map(s=>i`<span class="chip" data-look="ok">${s.title}${s.due_date?` · ${s.due_date}`:""}
          <button type="button" class="btn sm" data-emerg-unbind=${s.id} @click=${()=>void this.put({bindings:{[s.id]:null}})}>${u("sUnbind")}</button></span>`):i`<span class="mut">${u("sNoneBound")}</span>`}
        <span class="sp"></span>
        ${r.length?i`<select class="inp" data-emerg-bind=${t} aria-label=${u("sPick")} @change=${s=>{const l=s.target.value;l&&this.put({bindings:{[l]:t}})}}><option value="">${u("sPick")}</option>${r.map(s=>i`<option value=${s.id}>${s.title}${s.due_date?` · ${s.due_date}`:""}</option>`)}</select>`:i`<span class="mut">${u("sNoSuggest")}</span>`}
      </div>`})}</section>`}thresholds(e){const t=he(),a=Object.keys(e.thresholds.effective).filter(s=>{const l=ye(this.draft[s]??"",e.thresholds.ranges[s][0],e.thresholds.ranges[s][1]);return l!==null&&l!==e.thresholds.effective[s]}),r=Object.keys(e.thresholds.effective).some(s=>ye(this.draft[s]??"",e.thresholds.ranges[s][0],e.thresholds.ranges[s][1])===null);return i`<section><h3>${u("sThresholds")}</h3><div class="grid">${ws.filter(s=>s in e.thresholds.effective).map(s=>{const[l,o]=e.thresholds.ranges[s],c=ye(this.draft[s]??"",l,o)===null,m=e.thresholds.effective[s]===e.thresholds.defaults[s];return i`<div class="fld"><label for=${`th-${s}`}>${ke[s]?.[t]??s} ${ke[s]?.unit??""}</label>
        <input id=${`th-${s}`} class="inp num" inputmode="decimal" .value=${this.draft[s]??""} aria-invalid=${String(c)} data-emerg-th=${s}
          @input=${g=>{this.draft={...this.draft,[s]:g.target.value}}}>
        <span class="hint">${u("sDefault",{v:e.thresholds.defaults[s]})} (${l}–${o})
          ${m?d:i`<button type="button" class="btn sm" data-emerg-th-reset=${s} @click=${()=>void this.put({thresholds:{[s]:null}})}>${u("sReset")}</button>`}</span></div>`})}</div>
      <div class="row"><button type="button" class="btn pri sm" ?disabled=${this.busy||r||!a.length} data-emerg-th-save
        @click=${()=>void this.put({thresholds:Object.fromEntries(a.map(s=>[s,Number(this.draft[s])]))})}>${u("cSave")}</button></div></section>`}cameras(e){const t=new Set(e.cameras.selected);return i`<section><h3>${u("sCameras")}</h3><p class="hint">${u("sCamerasHint")}</p><div class="grid">${e.cameras.choices.map(a=>i`<label class="row" data-emerg-cam=${a.id}>
      <input type="checkbox" .checked=${t.has(a.id)} @change=${r=>{const s=new Set(t);r.target.checked?s.add(a.id):s.delete(a.id),this.put({cameras:[...s]})}}> ${a.name} <span class="mut">${a.recorder}</span></label>`)}</div>${e.cameras.hidden?i`<p class="hint" data-emerg-cam-hidden>${e.cameras.hidden===1?u("sCamerasHiddenOne"):u("sCamerasHidden",{n:e.cameras.hidden})}</p>`:d}</section>`}notApplicable(e){return i`<section><h3>${u("sNa")}</h3>${bs.map(t=>{const a=e.not_applicable[t];return i`<div class="row" data-emerg-na=${t}><b>${t}</b>
        ${a?i`<span class="mut">${u("naBy",{by:a.by,at:C(a.at,!1)})}${a.note?` · ${a.note}`:""}</span><span class="sp"></span>
            <button type="button" class="btn sm" data-emerg-na-clear=${t} @click=${()=>void this.put({not_applicable:{[t]:null}})}>${u("sNaClear")}</button>`:i`<input class="inp" placeholder=${u("sNaNote")} maxlength="200" .value=${this.naNote[t]??""} @input=${r=>{this.naNote={...this.naNote,[t]:r.target.value}}}>
            <button type="button" class="btn sm" data-emerg-na-set=${t} @click=${()=>void this.put({not_applicable:{[t]:{note:(this.naNote[t]??"").trim()}}})}>${u("sNaSet")}</button>`}
      </div>`})}</section>`}render(){const e=this.cfg;return e?i`<div class="panel flush fill" data-emerg-settings><div class="scroller">
      ${this.slots(e)}${this.thresholds(e)}${this.cameras(e)}${this.notApplicable(e)}
      <p class="hint">${u("sHistory",{n:e.history_keep_days})}</p>
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}${this.msg?i`<div class="ok" role="status">${this.msg}</div>`:d}
    </div></div>`:this.error?i`<sw-state-panel state="error" heading=${u("errTitle")} hint=${this.error} data-state="error"></sw-state-panel>`:i`<div class="skl" aria-busy="true"></div>`}};F.styles=[D,Qe,M`select.inp { max-inline-size: 360px; }`];z([h()],F.prototype,"cfg",2);z([h()],F.prototype,"error",2);z([h()],F.prototype,"msg",2);z([h()],F.prototype,"draft",2);z([h()],F.prototype,"naNote",2);z([h()],F.prototype,"busy",2);F=z([P("emergency-settings-panel")],F);var ys=Object.defineProperty,ks=Object.getOwnPropertyDescriptor,le=(e,t,a,r)=>{for(var s=r>1?void 0:r?ks(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&ys(t,a,s),s};const _s=[30,90,365],Ue={ready:"ok",ready_with_gaps:"warn",not_ready:"alarm"},xs=90;let Z=class extends R{constructor(){super(...arguments),this.points=null,this.keep=365,this.days=90,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=await N.history(this.days);this.points=e.points,this.keep=e.keep_days,this.error=""}catch(e){this.error=$(e)}}render(){if(this.error&&!this.points)return i`<sw-state-panel state="error" heading=${u("errTitle")} hint=${this.error} data-state="error"></sw-state-panel>`;if(!this.points)return i`<div class="skl" aria-busy="true" aria-label=${u("loading")}></div>`;const e=fs(this.points,xs),t=_s.filter(a=>a<=this.keep);return i`<div class="panel flush fill" data-emerg-history>
      <div class="ctl"><span class="hint mut">${u("hRange")}</span><sw-segmented value=${String(this.days)} @change=${a=>{this.days=Number(a.detail.value),this.load()}}
        .options=${t.map(a=>({value:String(a),label:u("hDays",{n:a}),attrs:{"data-emerg-range":String(a)}}))}></sw-segmented>
        <span class="mut">${e.length?u("hSummary",{n:this.points.length}):""}</span></div>
      ${e.length?i`<div class="strip" role="img" aria-label=${u("viewHistory")}>${e.map(a=>i`<span class="bar" data-look=${Ue[a.verdict]} data-verdict=${a.verdict}
          title=${`${C(a.at)} - ${u(`verdict_${a.verdict}`)}`}></span>`)}</div>
        <div class="axis"><span>${C(e[0].at,!1)}</span><span>${C(e[e.length-1].at,!1)}</span></div>`:i`<div class="nomatch" data-emerg-history-empty>${u("hEmpty")}</div>`}
      <div class="legend">${["ready","ready_with_gaps","not_ready"].map(a=>i`<span data-look=${Ue[a]}><i></i>${u(`verdict_${a}`)}</span>`)}</div>
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:d}
    </div>`}};Z.styles=[D,M`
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
    ${Ye}
  `];le([h()],Z.prototype,"points",2);le([h()],Z.prototype,"keep",2);le([h()],Z.prototype,"days",2);le([h()],Z.prototype,"error",2);Z=le([P("emergency-history-panel")],Z);var zs=Object.defineProperty,Cs=Object.getOwnPropertyDescriptor,de=(e,t,a,r)=>{for(var s=r>1?void 0:r?Cs(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&zs(t,a,s),s};const Es=["all","red","amber","unknown","not_applicable"],Ts={all:"kpiAll",red:"kpiRed",amber:"kpiAmber",unknown:"kpiUnknown",not_applicable:"kpiNa"},He={green:"ok",amber:"warn",red:"alarm",unknown:"unk",not_applicable:"unk",hidden:"unk"},Os={green:"check",amber:"warning",red:"warning",unknown:"info",not_applicable:"info",hidden:"lock"},Ss={ready:"ok",ready_with_gaps:"warn",not_ready:"alarm"},Ps={ready:"check",ready_with_gaps:"warning",not_ready:"warning"},Rs=["power","fire","elevators","doors","people","records","cameras"];let ee=class extends R{constructor(){super(...arguments),this.data=null,this.error="",this.filter="all",this.view="list",this.fit=new ze(this,()=>this.renderRoot.querySelector("[data-emerg-list]"),()=>this.view==="list"&&!!this.data),this.poll=new _e(this)}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("readiness",6e4,()=>this.load())}willUpdate(){this.toggleAttribute("data-fit",this.fit.fits)}async load(){try{this.data=await N.page(),this.error=""}catch(e){this.data||(this.error=e instanceof L&&e.status===403?"forbidden":$(e))}}itemTitle(e){return he()==="en"?pt[e.id]??e.title:e.title}summary(e){return he()==="en"&&e.code&&Oe[e.code]&&!e.redacted?Oe[e.code]:e.summary}row(e,t=!1){const a=He[e.status],r=ms(e.age_s,he());return i`<div class="item ${e.status}" data-fit-item ?data-off=${t} data-look=${a} data-emerg-item=${e.id} data-status=${e.status}>
      <span class="disc" aria-hidden="true"><sw-icon name=${Os[e.status]} size="16"></sw-icon></span>
      <div><div class="t1">${this.itemTitle(e)}${e.critical&&!e.redacted?i`<span class="chip" data-look="unk">${u("critical")}</span>`:d}</div>
        <div class="t2">${this.summary(e)}${e.na?i` · ${u("naBy",{by:e.na.by,at:C(e.na.at,!1)})}${e.na.note?` · ${e.na.note}`:""}`:d}${r?i` · ${u("age",{n:r})}`:d}</div>
        ${e.files?.length?i`<div class="t2 files" data-emerg-files>${u("files")}: ${e.files.map((s,l)=>i`${l?", ":""}<a class="fix" href=${s.href}>${s.name||s.kind}</a>`)}</div>`:d}</div>
      <div class="side"><span class="st">${u(`st_${e.status}`)}</span>${e.next?.href?i` <a class="fix noprint" href=${e.next.href}>${u("fix")}</a>`:d}</div>
    </div>`}render(){if(this.error==="forbidden")return i`<sw-state-panel state="forbidden" heading=${u("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`;const e=this.data;if(!e)return this.error?i`<sw-state-panel state="error" heading=${u("errTitle")} hint=${u("errHint")} actionLabel=${u("retry")} data-state="error" @action=${()=>{this.error="",this.load()}}></sw-state-panel>`:i`<div class="top"><div><h1>${u("title")}</h1></div></div><div class="skl" aria-busy="true" aria-label=${u("loading")} data-state="loading"></div>`;const t={all:e.items.length,red:e.counts.red,amber:e.counts.amber,unknown:e.counts.unknown,not_applicable:e.counts.not_applicable},a=e.items.filter(s=>vs(this.filter,s.status)),r=Rs.filter(s=>a.some(l=>l.group===s));return i`
      <div class="top"><div><h1>${u("title")}</h1><p class="sub">${u("sub")}</p></div><span class="sp"></span>
        <div class="meta"><span class="vbadge" data-look=${Ss[e.verdict]} data-emerg-verdict=${e.verdict}><sw-icon name=${Ps[e.verdict]} size="18"></sw-icon>${u(`verdict_${e.verdict}`)}</span>
          <span class="mut num">${u("checkedAt",{t:C(e.checked_at)})}</span>
          <sw-segmented class="noprint" data-emerg-views value=${this.view} @change=${s=>{this.view=s.detail.value}}
            .options=${["list","contacts","history",...e.can.manage?["settings"]:[]].map(s=>({value:s,label:u({list:"viewList",contacts:"viewContacts",history:"viewHistory",settings:"viewSettings"}[s]),attrs:{"data-emerg-view":s}}))}></sw-segmented>
          <button type="button" class="btn noprint" data-emerg-print @click=${()=>window.print()}><sw-icon name="download" size="16"></sw-icon>${u("print")}</button></div></div>
      ${e.banners.length?i`<div class="banners" data-emerg-banners>${e.banners.map(s=>i`<div class="banner" data-banner=${s.code}><sw-icon name="warning" size="18"></sw-icon>${u(`banner_${s.code}`)===`banner_${s.code}`?s.text:u(`banner_${s.code}`)}</div>`)}</div>`:d}
      ${this.view==="list"?this.listBody(e,t,a,r):this.view==="contacts"?i`<emergency-contacts-panel .manage=${e.can.manage}></emergency-contacts-panel>`:this.view==="history"?i`<emergency-history-panel></emergency-history-panel>`:i`<emergency-settings-panel></emergency-settings-panel>`}
      <div class="foot">${u("printNote")}<span class="printonly"> ${u("signed")}</span></div>`}listBody(e,t,a,r){return i`
      <div class="kpis noprint" role="group" aria-label=${u("filterLabel")} data-emerg-kpis>
        ${Es.map(s=>i`<button type="button" class="kpi" data-k=${s} data-look=${s==="all"?d:He[s]} aria-pressed=${String(this.filter===s)} data-emerg-kpi=${s}
          @click=${()=>{this.filter=s}}><span class="dot" aria-hidden="true"></span><span><b>${t[s]}</b><span class="l">${u(Ts[s])}</span></span></button>`)}
      </div>
      <div class="panel flush fill"><div class="scroller" data-emerg-list>
        ${r.length?this.sections(a,r):i`<div class="nomatch">${u("empty")}</div>`}
      </div>${e.counts.hidden||this.fit.fits?i`<div class="pgfoot"><span data-emerg-hidden>${e.counts.hidden?u("hidden",{n:e.counts.hidden}):d}</span><span class="sp"></span>
        ${this.fit.pages>1?i`<sw-pager class="noprint" data-emerg-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${s=>this.fit.go(s.detail.page)}></sw-pager>`:d}</div>`:d}</div>`}sections(e,t){const a=t.map(s=>({g:s,items:e.filter(l=>l.group===s)}));this.fit.sync(a.reduce((s,l)=>s+l.items.length,0),this.filter,a.map(s=>s.items.map(l=>l.id).join(",")).join("|"));let r=0;return a.map(({g:s,items:l})=>{const o=r;r+=l.length;const c=l.map((m,g)=>!this.fit.shows(o+g));return i`<section class="gsec" ?data-off=${c.every(Boolean)} data-emerg-group=${s}><div class="grp">${u(`grp_${s}`)}</div><div class="gitems">${l.map((m,g)=>this.row(m,c[g]))}</div></section>`})}};ee.styles=[D,M`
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
  `];de([h()],ee.prototype,"data",2);de([h()],ee.prototype,"error",2);de([h()],ee.prototype,"filter",2);de([h()],ee.prototype,"view",2);ee=de([P("emergency-readiness-page")],ee);var Is=Object.defineProperty,qs=Object.getOwnPropertyDescriptor,ve=(e,t,a,r)=>{for(var s=r>1?void 0:r?qs(t,a):t,l=e.length-1,o;l>=0;l--)(o=e[l])&&(s=(r?o(t,a,s):o(s))||s);return r&&s&&Is(t,a,s),s};let se=class extends R{constructor(){super(...arguments),this.bubbleSkin=new nt(this),this.route=null,this.access=rt(),this.emergency=null}connectedCallback(){super.connectedCallback(),this.stop=ot(e=>this.access=e),lt(),N.module().then(e=>this.emergency=e,()=>this.emergency=null)}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}pages(){const e=xt(this.access).map(t=>({id:t,label:n(Et[t]),href:te(t)}));return this.emergency?.enabled&&this.emergency.can.view&&e.push({id:"emergency",label:u("tab"),href:`${zt}/emergency`}),e}body(e){const t=this.route,a=t?.segments??[];return a[2]==="scan"&&a[3]?i`<maint-scan-page .token=${a[3]} .access=${this.access}></maint-scan-page>`:a[2]==="emergency"?this.emergency?.enabled&&this.emergency.can.view?i`<emergency-readiness-page></emergency-readiness-page>`:i`<sw-state-panel state="forbidden" heading=${u("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`:e==="tags"?i`<maint-tags-page .access=${this.access}></maint-tags-page>`:e==="log"?i`<maint-log-page .access=${this.access}></maint-log-page>`:i`<maint-list-page .page=${e} .access=${this.access} .openTask=${t?.params.get("task")??""} .openRun=${t?.params.get("run")??""}></maint-list-page>`}render(){const e=this.access,t=Ut(n("section"));if(e.enabled===null)return i`${t}<div class="skl tabs" aria-hidden="true"></div><div class="skl page" aria-busy="true" aria-label=${n("loading")} data-state="loading"></div>`;if(!e.enabled){const o=!Ke()||Ge("system.configure");return i`${t}<sw-state-panel icon="power" state="empty" heading=${n("offTitle")} hint=${n("offBody")} data-state="off">
        ${o?i`<a class="btn" href="#/system/infra/maintenance" data-maint-to-settings>${n("toSettings")}</a>`:d}</sw-state-panel>`}if(!e.view)return i`${t}<sw-state-panel state="forbidden" heading=${n("forbiddenTitle")} data-state="forbidden"></sw-state-panel>`;const r=this.route?.segments[2]==="emergency"?"emergency":Ct(this.route?.segments??[]),s=this.pages(),l=this.route?.segments[2]==="scan";return i`${l?d:i`<sw-tabs .items=${s} .active=${r} .variant=${dt(null,2)} group-label=${n("pagesLabel")} data-maint-pages></sw-tabs>`}
      <div class="body" data-maint-page=${l?"scan":r}>${this.body(r)}</div>`}};se.styles=[Ft,M`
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
  `,ct];ve([y({attribute:!1})],se.prototype,"route",2);ve([h()],se.prototype,"access",2);ve([h()],se.prototype,"emergency",2);se=ve([P("tickets-maintenance")],se);export{se as TicketsMaintenance};
