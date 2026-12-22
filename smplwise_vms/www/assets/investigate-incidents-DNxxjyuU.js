const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{i6 as J,i7 as D,n as L,E as O,o as c,a as B,z as x,c as q,A as d,b as n,m as we,O as _,g as R,sU as fe,sV as me,q as H,am as k,bl as ge,bi as ve,bk as be,bh as $e,bj as N,fS as ye,d7 as ce,G as U,eQ as xe,K as ke,aZ as _e,iw as ze,sW as Se,aW as ee,l8 as Te,lA as te,ah as Ce,W as Pe,fX as qe,fU as Oe,fV as Ee,s as Re,sX as Me,iF as Ae,at as Ie,cI as Ne}from"./index-D4Q_S1Ro.js";import"./sw-case-picker-C6jX6h0A.js";import"./sw-table-CR3aOXUN.js";import"./sw-plan-canvas-x0YKDDo4.js";import{t as j,p as Fe,P as W}from"./procedure-logic-DOLvpqRK.js";import{t as De,c as Le,i,d as Be,l as He,e as Ue,C as F,f as S,g as G,q as pe,b as je,h as We,j as Ge,k as Ve,n as Ke,p as Qe,r as Ye,u as Xe,o as Ze,v as se,w as Je,I as et,P as tt}from"./incidents-BF-D_vKM.js";import"./sw-pager-DuWFfy0_.js";import{L as V,p as K}from"./long-lists-CYaLsfkB.js";import{e as Q,z as st,h as at,r as it,b as A,M as nt}from"./viewing-report-DKMOlGxy.js";import{l as ae}from"./live-D0liPnHb.js";import{_ as ot}from"./sw-logo-art-PLtEZJxU.js";import"./sw-chip-choice-COQ0rAJR.js";import{z as rt}from"./shared-space-zd4hBRQe.js";import{a as lt}from"./access-events-fYlRywAx.js";import{t as z}from"./investigate-lL3R0MYO.js";import{T as dt}from"./toast-controller-BPX0Tkjm.js";import"./cases-DsqpN-D2.js";import"./map-Ci6iFxsO.js";import"./candidates-unxRzqvo.js";import"./zones-dOS6Dn33.js";var ct=Object.defineProperty,pt=Object.getOwnPropertyDescriptor,b=(e,t,a,s)=>{for(var o=s>1?void 0:s?pt(t,a):t,r=e.length-1,l;r>=0;r--)(l=e[r])&&(o=(s?l(t,a,o):l(o))||o);return s&&o&&ct(t,a,o),o};const ie=8,ht=300,ut=250,wt=".pnote p, .t1, .t2, .req, a.call .cn, a.call .num, .pager .pg, .pager .else";let v=class extends B{constructor(){super(...arguments),this.detail=null,this.pending=new Set,this.sheet=null,this.people=null,this.peopleError="",this.filter="",this.templates=null,this.templatesError="",this.pick="",this.procQuery="",this.procPageAt=0,this.reason="",this.busy=!1,this.stepId="",this.forceOpen=0,this.start=0,this.fit=8,this.phase=1,this.density=0,this.noteClamped=!1,this.back=[],this.procId="",this.layoutKey="",this.ro=null,this.listRo=null,this.observed=new Set,this.size="",this.listH=-1,this.token=0,this.focusAfter=null,this.seen=!1,this.holdUntil=0,this.lateFonts=!1}connectedCallback(){if(super.connectedCallback(),!(typeof ResizeObserver>"u")){this.ro=new ResizeObserver(()=>{const e=this.getBoundingClientRect(),t=`${Math.round(e.width)}x${Math.round(e.height)}`;t!==this.size&&(this.size=t,this.queueMeasure())}),this.ro.observe(this),this.listRo=new ResizeObserver(()=>{const e=this.listEl();!e||this.phase||(Math.abs(e.clientHeight-this.listH)>=.5||v.lastRowCut(e))&&this.queueMeasure()});for(const e of this.observed)this.listRo.observe(e)}}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.listRo?.disconnect(),this.listRo=null}willUpdate(e){if(!e.has("detail"))return;const t=this.detail?.procedure??null,a=t?.steps.length??0;((t?.id??"")!==this.procId||this.start>=a)&&(this.procId=t?.id??"",this.start=0,this.back=[]);const s=JSON.stringify([t?.id,t?.note,this.detail?.status,this.detail?.can_ack,t?.steps.map(o=>[o.id,o.text,o.done,o.done_by,o.done_at,o.required,o.hint,o.contact])]);s!==this.layoutKey&&(this.layoutKey=s,this.queueMeasure())}updated(){this.dataset.density!==String(this.density)&&(this.dataset.density=String(this.density));const e=this.renderRoot.querySelector(".pnote p");if(e){const s=e.scrollHeight>e.clientHeight+1;s!==this.noteClamped&&(this.noteClamped=s)}const t=this.listEl(),a=new Set(t?[t,...t.querySelectorAll(".it")]:[]);for(const s of this.observed)a.has(s)||this.listRo?.unobserve(s);for(const s of a)this.observed.has(s)||this.listRo?.observe(s);this.observed=a}listEl(){return this.renderRoot?.querySelector(".list")??null}queueMeasure(){this.phase=1;const e=++this.token;this.measure(e)}async settle(){for(let e=0;e<4;e+=1){await this.updateComplete;const t=[],a=s=>{for(const o of s.querySelectorAll("*"))o instanceof fe&&o.isUpdatePending&&t.push(o),o.shadowRoot&&a(o.shadowRoot)};if(a(this.renderRoot),!t.length&&!this.isUpdatePending)return;await Promise.all(t.map(s=>s.updateComplete))}}async fontsFor(e){const t=()=>!me(this.renderRoot.querySelectorAll(wt));if(!t())return!0;const a=document.fonts.ready;if(!this.seen){this.holdUntil||=performance.now()+ut;const s=this.holdUntil-performance.now();if(s>0&&await Promise.race([a,new Promise(o=>setTimeout(o,s))]),e!==this.token)return!1}return t()&&!this.lateFonts&&(this.lateFonts=!0,a.then(()=>{this.lateFonts=!1,this.isConnected&&this.queueMeasure()})),!0}async measure(e){let t=!1;for(const a of[0,1,2]){if(this.density=a,this.phase=1,await this.settle(),e!==this.token)return;const s=this.listEl(),o=(this.detail?.procedure?.steps.length??0)-this.start;if(!s||o<=0){this.fit=Math.max(o,1),t=!0;break}if(!s.getClientRects().length){this.fit=o;return}if(!await this.fontsFor(e))return;const r=this.renderRoot.querySelector(".pager"),l=v.fitting(s,r?r.getBoundingClientRect().height:0),h=a===2&&!!this.detail?.procedure?.note;if(this.start===0&&!h&&l.without>=o){this.fit=o,t=!0;break}if(l.with>=1){this.fit=Math.min(l.with,o),t=!0;break}}t||(this.fit=1),this.phase=0,this.seen=!0;for(let a=0;a<16;a+=1){if(await this.settle(),e!==this.token)return;const s=this.listEl();if(!s||!v.lastRowCut(s))break;if(this.fit>1)this.fit-=1;else if(this.density<2)this.density=this.density===0?1:2;else break}this.listH=this.listEl()?.clientHeight??-1,this.restoreFocus()}static fitting(e,t){const s=e.getBoundingClientRect().bottom-(parseFloat(getComputedStyle(e).paddingBottom)||0)+.5;let o=0,r=0,l=!1;for(const h of e.querySelectorAll(".it")){const u=h.getBoundingClientRect().bottom;if(!l&&u<=s?o+=1:l=!0,u<=s+t)r+=1;else break}return{with:o,without:r}}static lastRowCut(e){const t=e.querySelectorAll(".it"),a=t[t.length-1];if(!a)return!1;const s=e.getBoundingClientRect();return s.height?a.getBoundingClientRect().bottom>s.bottom-(parseFloat(getComputedStyle(e).paddingBottom)||0)+.5:!1}restoreFocus(){const e=this.focusAfter;if(this.focusAfter=null,!e)return;const t=this.renderRoot.querySelector(`[data-checklist-${e}]`);((t&&!t.hasAttribute("disabled")?t:this.renderRoot.querySelector(`[data-checklist-${e==="next"?"prev":"next"}]`))?.shadowRoot?.querySelector("button")??null)?.focus()}get canAct(){return!!this.detail&&this.detail.status==="open"&&this.detail.can_ack}emit(e){this.dispatchEvent(new CustomEvent("incident-handled",{detail:e,bubbles:!0,composed:!0}))}async run(e,t){try{const a=await e();return this.emit({handling:a,message:a.changed?t:void 0}),!0}catch(a){return this.emit({message:x(a)}),!1}}async tick(e,t){const a=this.detail;if(!a||!this.canAct||this.pending.has(e.id))return!1;this.pending=new Set([...this.pending,e.id]);const s=await this.run(()=>De(a.id,e.id,t)),o=new Set(this.pending);return o.delete(e.id),this.pending=o,s}async assignTo(e){const t=this.detail;if(!t||this.busy)return;this.busy=!0;const a=await this.run(()=>Le(t.id,e),i("assignDone"));this.busy=!1,a&&(this.sheet=null)}async openAssign(){if(this.detail){this.sheet="assign",this.filter="",this.people=null,this.peopleError="";try{this.people=(await Be(this.detail.id)).assignees}catch(e){this.peopleError=x(e)}}}async openProcedures(){if(this.detail){this.sheet="procedure",this.pick=this.detail.procedure?.id??"",this.procQuery="",this.procPageAt=0,this.reason="",this.forceOpen=0,this.templates=null,this.templatesError="";try{this.templates=(await He()).procedures.filter(e=>e.active)}catch(e){this.templatesError=x(e)}}}get openRequired(){return Math.max(this.detail?.procedure?.required_open??0,this.forceOpen)}get reasonNeeded(){return this.openRequired>0}async changeProcedure(){const e=this.detail;if(!(!e||!this.pick||this.busy||this.reasonNeeded&&!this.reason.trim())){this.busy=!0;try{const t=await Ue(e.id,this.pick,this.reasonNeeded?this.reason:void 0);this.emit({handling:t,message:t.changed?i("procChangeDone"):void 0}),this.sheet=null}catch(t){const a=t instanceof q&&t.code==="procedure_incomplete"?t.body.details?.open_steps:void 0;Array.isArray(a)&&a.length&&(this.forceOpen=a.length),this.emit({message:x(t)})}finally{this.busy=!1}}}openChange(){this.openProcedures()}openStep(e){this.stepId=e,this.sheet="step"}page(e){const t=this.detail?.procedure?.steps.length??0;if(e>0&&this.start+this.fit<t)this.back.push(this.start),this.start+=this.fit;else if(e<0&&this.start>0)this.start=this.back.pop()??0;else return;this.focusAfter=e>0?"next":"prev",this.queueMeasure()}render(){const e=this.detail;if(!e)return d;const t=e.procedure??null;return n`${this.renderWho(e)}${e.classification?n`<div class="cls" data-incident-classification=${e.classification}>${i("clsLabel")}: <b>${i(F[e.classification])}</b>
        ${e.override_reason?n`<span>· ${e.override_reason}</span>`:d}</div>`:d}
      ${t?.note&&this.density<2?n`<div class="pnote" data-incident-procedure-note data-density=${this.density}><sw-icon name="info" size=${14}></sw-icon>
          <p aria-label=${i("procNoteLabel")}>${t.note}</p>
          ${this.noteClamped?n`<button type="button" class="more" data-procedure-note-toggle aria-haspopup="dialog"
              @click=${()=>this.sheet="note"}>${i("procNoteMore")}</button>`:n`<span></span>`}</div>`:d}
      ${t?this.renderList(t.steps):n`<sw-state-panel icon="list" state="empty" compact quiet heading=${i("procNone")} hint=${this.canAct?i("procNoneHint"):""} data-incident-no-procedure
            actionLabel=${this.canAct?i("procPick"):""} @action=${()=>void this.openProcedures()}></sw-state-panel>`}
      ${this.renderSheets()}`}renderList(e){const t=e.length,a=Math.min(t,this.start+this.fit),s=this.phase?e.slice(this.start):e.slice(this.start,a),o=this.detail?.procedure?.note??"",r=this.phase?!0:this.start>0||a<t||this.density===2&&!!o,l=this.phase===1&&!this.seen&&!!this.ro,h=e.filter((u,w)=>u.required&&!u.done&&(w<this.start||w>=a)).length;return n`<ol class="list" start=${this.start+1} data-incident-checklist=${this.detail?.procedure?.id??""} data-density=${this.density}
        data-measuring=${this.phase?"true":"false"} ?data-held=${l}>${s.map(u=>this.renderStep(u))}</ol>
      ${r?n`<div class="pager" data-checklist-pager ?data-held=${l}>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevronBack" label=${i("procPrev")} data-checklist-prev ?disabled=${this.start===0} @click=${()=>this.page(-1)}></sw-button>
          <span class="pg" aria-live="polite" data-checklist-range=${`${this.start+1}-${a}/${t}`}>${i("procPage",{from:this.start+1,to:a,n:t})}</span>
          ${h?n`<span class="else" data-required-elsewhere=${h}>${S("procReqElsewhere",h)}</span>`:d}
          <span class="sp"></span>
          ${o&&this.density===2?n`<sw-button size="sm" variant="ghost" iconOnly icon="info" label=${i("procNoteLabel")} aria-haspopup="dialog" data-procedure-note-open
              @click=${()=>this.sheet="note"}></sw-button>`:d}
          <sw-button size="sm" variant="ghost" iconOnly icon="chevron" label=${i("procNext")} data-checklist-next ?disabled=${a>=t} @click=${()=>this.page(1)}></sw-button>
        </div>`:d}`}renderWho(e){const t=e.assignee??null,a=t?.available===!1;return n`<div class="who" data-incident-assignee=${t?.user_id??""} ?data-assignee-gone=${a}>
      <span class="lbl">${i("assignee")}</span>
      <span class="nm" ?data-none=${!t} title=${t?.name??""}>${t?t.is_me?`${t.name} · ${i("assignMeTag")}`:t.name:i("assigneeNone")}</span>
      ${a?n`<span class="gone" title=${i("assigneeGoneHint")} data-assignee-unavailable>${i("assigneeGone")}</span>`:d}
      <span class="sp"></span>
      ${this.canAct&&!t?.is_me?n`<sw-button size="sm" variant=${t&&!a?"ghost":"primary"} data-assign-me ?disabled=${this.busy} @click=${()=>void this.assignTo(this.meId())}>${i("assignMe")}</sw-button>`:d}
      ${this.canAct?n`<sw-button size="sm" variant="ghost" data-assign-other @click=${()=>void this.openAssign()}>${i("assignOther")}</sw-button>`:d}
    </div>`}meId(){return _()?we.me?.user.id??"":"demo-me"}sub(e){return e.done?[e.done_by,e.done_at?R(e.done_at):""].filter(Boolean).join(" · "):e.contact&&!j(e.contact.phone)?e.contact.name:e.hint}callChip(e){const t=e.contact?j(e.contact.phone):null;return!e.contact||!t?null:n`<a class="call" href=${t} data-call=${e.id} aria-label=${i("procCallAria",{name:e.contact.name,phone:e.contact.phone})} title=${e.contact.name}>
      <sw-icon name="phone" size=${14}></sw-icon>${e.contact.name?n`<span class="cn" data-call-name>${e.contact.name}</span>`:d}<span class="num">${e.contact.phone}</span></a>`}renderStep(e){const t=this.pending.has(e.id),a=this.density>0,s=a?"":this.sub(e);return n`<li class="it" data-step=${e.id} ?data-done=${e.done} ?data-required=${e.required} data-kind=${e.kind}>
      <sw-checkbox .checked=${e.done} label=${i("procTickAria",{text:e.text})} labelHidden value=${e.id} ?disabled=${!this.canAct||t}
        @change=${o=>void this.tick(e,o.detail.checked)}></sw-checkbox>
      <button type="button" class="txt" data-step-open=${e.id} aria-label=${i("procStepOpen",{text:e.text})} @click=${()=>this.openStep(e.id)}>
        <span class="t1">${e.required&&!e.done?n`<span class="req">${i("procRequired")}</span>`:d}${e.text}</span>
        ${s?n`<span class="t2 ${e.done?"num":""}">${s}</span>`:d}</button>
      ${(a?null:this.callChip(e))??n`<span></span>`}
    </li>`}renderStepSheet(){const e=this.detail?.procedure?.steps.find(a=>a.id===this.stepId)??null;if(!e)return d;const t=this.pending.has(e.id);return n`<div class="form" data-step-sheet=${e.id}>
      <p class="full" data-step-full>${e.text}</p>
      <div class="facts">
        ${e.required?n`<span class="req">${i("procRequired")}</span>`:d}
        ${e.hint?n`<span data-step-hint>${e.hint}</span>`:d}
        ${e.contact?.name&&!j(e.contact.phone)?n`<span>${e.contact.name}</span>`:d}
        <span data-step-state>${e.done?i("procStepDoneBy",{who:e.done_by??"",when:e.done_at?R(e.done_at):""}):i("procStepNotDone")}</span>
      </div>
      ${this.callChip(e)??d}
      ${this.density===2&&this.detail?.procedure?.note?n`<p class="mut" data-step-sheet-note>${i("procNoteLabel")}: ${this.detail.procedure.note}</p>`:d}
      <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button>
        ${this.canAct?n`<sw-button variant=${e.done?"secondary":"primary"} data-step-sheet-tick ?disabled=${t}
            @click=${async()=>{await this.tick(e,!e.done)&&(this.sheet=null)}}>${e.done?i("procStepUntick"):i("procStepTick")}</sw-button>`:d}</div>
    </div>`}renderSheets(){const e=this.detail,t=e?.assignee?.user_id??null,a=this.filter.trim().toLocaleLowerCase(),s=(this.people??[]).filter(g=>!a||g.name.toLocaleLowerCase().includes(a)),o=s.slice(0,ie),r=this.templates??[],l=Fe(r,this.procQuery,this.procPageAt),h=l.items.findIndex(g=>!g.builtin),u=(g,M)=>n`${M===h&&(M>0||l.page>0||r.some(P=>P.builtin))?n`<p class="grp">${i("procCustom")}</p>`:d}
      <button type="button" class="opt" aria-pressed=${this.pick===g.id?"true":"false"} data-procedure-option=${g.id}
        @click=${()=>this.pick=g.id}><span class="grow">${g.name}</span><span class="tag">${S("peSteps",g.steps.length)}</span></button>`,w=this.openRequired,C=this.busy||!this.pick||this.pick===e?.procedure?.id||this.reasonNeeded&&!this.reason.trim();return n`
      <sw-sheet ?open=${this.sheet==="step"} narrow heading=${i("procStepTitle")} data-incident-step-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="step"?this.renderStepSheet():d}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="note"} narrow heading=${i("procNoteLabel")} data-procedure-note-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="note"?n`<div class="form"><p class="full" data-procedure-note-full>${e?.procedure?.note??""}</p>
            <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("procSheetBack")}</sw-button></div></div>`:d}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="assign"} narrow heading=${i("assignTitle")} data-incident-assign-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          ${this.peopleError?n`<sw-state-panel state="error" compact heading=${i("assignTitle")} hint=${this.peopleError}></sw-state-panel>`:this.people?n`
              ${this.people.length>ie?n`<sw-field label=${i("assignFilter")}><input type="search" .value=${this.filter} data-assign-filter
                  @input=${g=>this.filter=g.target.value} /></sw-field>`:d}
              <div class="opts" role="group" aria-label=${i("assignTitle")}>
                ${o.map(g=>n`<button type="button" class="opt" aria-pressed=${g.user_id===t?"true":"false"} data-assign-option=${g.user_id}
                    ?disabled=${this.busy} @click=${()=>void this.assignTo(g.user_id)}><span class="grow">${g.name}</span>${g.is_me?n`<span class="tag">${i("assignMeTag")}</span>`:d}</button>`)}
                ${t?n`<button type="button" class="opt" aria-pressed="false" data-assign-option="" ?disabled=${this.busy} @click=${()=>void this.assignTo(null)}>
                    <span class="grow">${i("assignNobody")}</span></button>`:d}
              </div>
              ${s.length>o.length?n`<p class="mut">${i("assignMore",{n:s.length-o.length})}</p>`:d}
              ${this.people.filter(g=>!g.is_me).length?d:n`<p class="mut" data-assign-empty>${i("assignEmpty")}</p>`}`:n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`}
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button></div>
        </div>
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="procedure"} narrow heading=${i("procChangeTitle")} data-incident-procedure-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          <p>${i("procChangeHint")}</p>
          ${this.templatesError?n`<sw-state-panel state="error" compact heading=${i("peError")} hint=${this.templatesError}></sw-state-panel>`:this.templates?n`
              ${r.length>W?n`<sw-field label=${i("procSearch")}><input type="search" .value=${this.procQuery} data-procedure-search
                  @input=${g=>{this.procQuery=g.target.value,this.procPageAt=0}} /></sw-field>`:d}
              <div class="opts" role="group" aria-label=${i("procPick")}>${l.items.map(u)}</div>
              ${l.total?d:n`<p class="mut" data-procedure-none>${i("procSearchNone")}</p>`}
              ${l.pages>1?n`<div class="spager" data-procedure-pager=${`${l.page+1}/${l.pages}`}>
                  <sw-button size="sm" variant="ghost" icon="chevronBack" data-procedure-prev ?disabled=${l.page===0} @click=${()=>this.procPageAt=l.page-1}>${i("procPrevPage")}</sw-button>
                  <span class="num">${i("procPageOf",{from:l.page*W+1,to:l.page*W+l.items.length,n:l.total})}</span>
                  <sw-button size="sm" variant="ghost" icon="chevron" data-procedure-next ?disabled=${l.page>=l.pages-1} @click=${()=>this.procPageAt=l.page+1}>${i("procNextPage")}</sw-button>
                </div>`:d}`:n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`}
          ${w?n`<div class="why" data-procedure-reason-box>
              <b><sw-icon name="warning" size=${14}></sw-icon>${S("closeOpenReq",w)}</b>
              <label>${i("procChangeReason")}<textarea maxlength=${ht} .value=${this.reason} placeholder=${i("procChangeReasonPh")} data-procedure-reason
                @input=${g=>this.reason=g.target.value}></textarea></label>
            </div>`:d}
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button>
            <sw-button variant="primary" data-procedure-change ?disabled=${C} @click=${()=>void this.changeProcedure()}>${i("procChangeDo")}</sw-button></div>
        </div>
      </sw-sheet>`}};v.styles=L`
    :host { display: flex; flex-direction: column; flex: 1; min-block-size: 0; color: var(--sw-text); font-family: var(--sw-font); }
    .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .who { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); padding: 0 var(--sw-s-4) var(--sw-s-2); min-inline-size: 0; }
    .who .lbl { font-size: var(--sw-fs-xs); color: var(--sw-text-3); flex: none; }
    .who .nm { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who .nm[data-none] { color: var(--sw-warning-text); }
    .who .gone { flex: none; padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill); background: var(--sw-warning-soft); color: var(--sw-warning-text);
      font-size: var(--sw-fs-2xs); font-weight: var(--sw-fw-semibold); white-space: nowrap; }
    .who .sp { flex: 1; }
    .cls { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; padding: 0 var(--sw-s-4) var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .cls b { color: var(--sw-heading); }
    /* review M6: the procedure's note for the operator, above the steps - 2 lines, the rest on "עוד" */
    .pnote { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: start; column-gap: var(--sw-s-2); margin: 0 var(--sw-s-3) var(--sw-s-2);
      padding: var(--sw-s-1h) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-accent-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); line-height: 1.35; }
    .pnote sw-icon { color: var(--sw-accent-text); margin-block-start: calc(var(--sw-s-1) / 2); }
    .pnote p { margin: 0; overflow-wrap: anywhere; }
    .pnote p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .pnote[data-density='1'] p { -webkit-line-clamp: 1; }
    .pnote .more { border: 0; background: none; padding: 0 var(--sw-s-1); min-block-size: var(--sw-s-6); color: var(--sw-accent-text); font: inherit; font-weight: var(--sw-fw-semibold); cursor: pointer; }
    /* the list takes the space left in the panel (it shrinks below its rows, never pushes the panel) and is measured into pages */
    .list { list-style: none; margin: 0; padding: 0 var(--sw-s-3) var(--sw-s-2); display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1 1 auto; min-block-size: 0; overflow: hidden; }
    .list[data-held], .pager[data-held] { visibility: hidden; } /* measured, not shown: its place is kept */
    .it { flex: none; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; column-gap: var(--sw-s-2); min-block-size: var(--sw-check-touch);
      padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); transition: background-color var(--sw-t-fast, 150ms) var(--sw-ease-out); }
    .it[data-done] { background: var(--sw-success-soft); }
    .it[data-done] .t1 { color: var(--sw-text-2); }
    .txt { display: grid; gap: calc(var(--sw-s-1) / 4); min-inline-size: 0; padding: var(--sw-s-1) 0; border: 0; background: none; color: inherit; font: inherit; text-align: start; cursor: pointer; border-radius: var(--sw-r-xs); }
    .t1 { font-size: var(--sw-fs-md); font-weight: var(--sw-fw-medium); color: var(--sw-heading); line-height: 1.3; overflow-wrap: anywhere;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .req { display: inline-block; margin-inline-end: var(--sw-s-1h); padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill); background: var(--sw-danger-soft);
      color: var(--sw-danger-text); font-size: var(--sw-fs-2xs); font-weight: var(--sw-fw-semibold); vertical-align: calc(var(--sw-s-1) / 4); white-space: nowrap; }
    .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    /* re-review RH1: one-line rows when not even one full row fits (the rest of the step is in its sheet) */
    .list:not([data-density='0']) .t1 { -webkit-line-clamp: 1; }
    .it[data-done] .t2 { color: var(--sw-success-text); }
    a.call { display: inline-flex; align-items: center; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-lg); padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); text-decoration: none; white-space: nowrap; max-inline-size: 15em; }
    a.call .cn { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; font-weight: var(--sw-fw-medium); }
    a.call .num { flex: none; }
    a.call:focus-visible, .opt:focus-visible, .txt:focus-visible, .pnote .more:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (hover: hover) and (pointer: fine) { a.call:hover { text-decoration: underline; } .opt:hover { background: var(--sw-hover-wash); } .txt:hover .t1 { text-decoration: underline; } }
    /* re-review RH1: the pager keeps its buttons' height before they have drawn (a measure never sees it shorter than it ends) */
    .pager { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); padding: 0 var(--sw-s-3) var(--sw-s-2); min-inline-size: 0;
      min-block-size: var(--sw-ctl-h-sm); }
    .pager .pg { font-size: var(--sw-fs-sm); color: var(--sw-text-2); white-space: nowrap; }
    .pager .else { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 var(--sw-s-1h); border-radius: var(--sw-r-pill);
      background: var(--sw-warning-soft); color: var(--sw-warning-text); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); }
    .pager .sp { flex: 1; }
    sw-state-panel { flex: 1; min-block-size: 0; }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .opts { display: grid; gap: var(--sw-s-1); }
    .grp { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-weight: var(--sw-fw-semibold); }
    .opt { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding: var(--sw-s-1) var(--sw-s-3); border: 0; border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); text-align: start; cursor: pointer; }
    .opt[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .opt .grow { flex: 1; min-inline-size: 0; overflow-wrap: anywhere; }
    .opt .tag { font-size: var(--sw-fs-xs); color: var(--sw-text-3); white-space: nowrap; }
    .opt[aria-pressed='true'] .tag { color: inherit; }
    .spager { display: flex; align-items: center; gap: var(--sw-s-2); justify-content: center; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .why { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .why b { display: inline-flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); }
    .why label { display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); }
    .why textarea { font: inherit; font-size: var(--sw-fs-md); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong); border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1h) var(--sw-s-2); min-block-size: calc(var(--sw-s-8) * 2); resize: none; }
    .acts { display: flex; gap: var(--sw-s-2); justify-content: flex-end; }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    .full { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); line-height: 1.4; overflow-wrap: anywhere; }
    .facts { display: grid; gap: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .facts .req { justify-self: start; }
    input { font: inherit; font-size: var(--sw-fs-md); }
    @media ${J(D)} {
      .who { padding-inline: var(--sw-s-3); }
      .list { padding-inline: var(--sw-s-2); }
      .cls { padding-inline: var(--sw-s-3); }
      .pager { padding-inline: var(--sw-s-2); }
      a.call { max-inline-size: 11em; padding-inline: var(--sw-s-2); }
    }
    @media ${J(D)} and (pointer: coarse) {
      .pager { min-block-size: max(var(--sw-check-touch), var(--sw-ctl-h-sm)); } /* the phone's touch size of sw-button size="sm" */
    }
    /* re-review RH1: the one-line densities also take the rows' bottom spacing down a step (a lower floor for one full row) */
    :host([data-density='1']) .who, :host([data-density='1']) .list, :host([data-density='1']) .pager,
    :host([data-density='2']) .who, :host([data-density='2']) .list, :host([data-density='2']) .pager { padding-block-end: var(--sw-s-1); }
    @media (pointer: coarse) { a.call { min-block-size: var(--sw-check-touch); } }
    @media (prefers-reduced-motion: reduce) { .it { transition: none; } }
  `;b([O({attribute:!1})],v.prototype,"detail",2);b([c()],v.prototype,"pending",2);b([c()],v.prototype,"sheet",2);b([c()],v.prototype,"people",2);b([c()],v.prototype,"peopleError",2);b([c()],v.prototype,"filter",2);b([c()],v.prototype,"templates",2);b([c()],v.prototype,"templatesError",2);b([c()],v.prototype,"pick",2);b([c()],v.prototype,"procQuery",2);b([c()],v.prototype,"procPageAt",2);b([c()],v.prototype,"reason",2);b([c()],v.prototype,"busy",2);b([c()],v.prototype,"stepId",2);b([c()],v.prototype,"forceOpen",2);b([c()],v.prototype,"start",2);b([c()],v.prototype,"fit",2);b([c()],v.prototype,"phase",2);b([c()],v.prototype,"density",2);b([c()],v.prototype,"noteClamped",2);v=b([H("incident-procedure")],v);function Y(e,t,a=0){return!e||!t?0:t.getBoundingClientRect().top-e.getBoundingClientRect().bottom-a}class X{constructor(t,a){this.host=t,this.o=a,this.cut=0,this.per=1,this.grew=!1,this.settled=!1,this.watched=[],this.heights=new WeakMap,this.ro=typeof ResizeObserver>"u"?null:new ResizeObserver(s=>{let o=!1;for(const r of s){const l=Math.round(r.contentRect.height);this.heights.has(r.target)&&this.heights.get(r.target)!==l&&(o=!0),this.heights.set(r.target,l)}o&&this.schedule()}),this.raf=0,t.addController(this)}take(t){return this.per=Math.max(1,t-this.cut),this.per}reset(){this.cut=0,this.grew=!1,this.settled=!1}hostUpdated(){this.schedule()}hostDisconnected(){cancelAnimationFrame(this.raf),this.ro?.disconnect(),this.watched=[]}schedule(){cancelAnimationFrame(this.raf),this.raf=requestAnimationFrame(()=>void this.fit())}watch(t){if(!(!this.ro||t.length===this.watched.length&&t.every((a,s)=>a===this.watched[s]))){this.ro.disconnect(),this.watched=t;for(const a of t)this.ro.observe(a)}}async fit(){const t=this.per;if(await this.o.ready?.(),this.host.isUpdatePending||t!==this.per)return;const a=this.o.box();if(a&&this.o.on&&!this.o.on()){delete a.dataset.fitCut;return}const s=this.o.rows();if(!a||!s.length)return;this.watch([a,...s]);const o=Math.max(1,...s.map(h=>h.offsetHeight)),r=a.scrollHeight-a.clientHeight;let l=t;r>1?(l=Math.max(1,Math.min(s.length,t)-Math.ceil(r/o)),l<t&&this.grew&&(this.settled=!0)):this.cut>0&&!this.settled&&s.length>=t&&this.o.room&&(l=Math.max(t,Math.min(t+this.cut,t+Math.floor(this.o.room()/o))),l>t&&(this.grew=!0)),a.dataset.fitCut=String(this.cut+t-l),l!==t&&(this.o.setPage(Math.floor((this.o.page()-1)*t/l)+1),this.cut+=t-l,this.host.requestUpdate())}}var ft=Object.defineProperty,mt=Object.getOwnPropertyDescriptor,E=(e,t,a,s)=>{for(var o=s>1?void 0:s?mt(t,a):t,r=e.length-1,l;r>=0;r--)(l=e[r])&&(o=(s?l(t,a,o):l(o))||o);return s&&o&&ft(t,a,o),o};const ne={waiting:"qWaiting",seen:"qSeen",handled:"qHandled"},gt={waiting:"bad",seen:"warn",handled:"ok"},vt={high:"error",medium:"stale",low:"neutral"},bt={high:"urgHigh",medium:"urgMedium",low:"urgLow"};let T=class extends B{constructor(){super(...arguments),this.rows=[],this.now=Date.now(),this.phone=!1,this.page=1,this.height=typeof window>"u"?900:window.innerHeight,this.fit=new X(this,{on:()=>this.lists.paged,box:()=>this,rows:()=>this.phone?[...this.renderRoot.querySelectorAll(".c")]:[...this.table()?.shadowRoot?.querySelectorAll("tbody tr")??[]],page:()=>this.page,setPage:e=>this.page=e,ready:()=>this.table()?.updateComplete,room:()=>Y(this.phone?this.renderRoot.querySelector(".cards"):this.table(),this.renderRoot.querySelector("sw-pager"))}),this.lists=new V(this,()=>{this.page=1,this.fit.reset()}),this.onResize=()=>{this.fit.reset(),this.height=window.innerHeight,this.requestUpdate()}}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize)}table(){return this.renderRoot.querySelector("sw-table")}willUpdate(e){e.has("phone")&&this.fit.reset()}stateOf(e){return e.queue?.state??"waiting"}typeBadge(e){const t=e.queue?.urgency??"low";return n`<sw-badge filled kind=${vt[t]} label=${e.type_label??""} title=${i(bt[t])} data-urgency=${t}></sw-badge>`}time(e){return G(e.queue?.since??e.opened_at,this.now)}handler(e){const t=e.assignee;return t?t.available===!1?{text:`${t.name} · ${i("assigneeGone")}`,none:!0}:{text:t.is_me?`${t.name} (${i("assignMeTag")})`:t.name,none:!1}:{text:i("qNobody"),none:!0}}place(e){return[e.building_name,e.floor_name].filter(Boolean).join(" · ")}columns(){return[{key:"type",label:i("colType"),kind:"status",render:e=>this.typeBadge(e)},{key:"title",label:i("colIncident"),kind:"truncate",cellTitle:e=>[e.title,this.place(e)].filter(Boolean).join(" · "),render:e=>n`<span class="t1" dir="auto">${e.title}</span><span class="t2" dir="auto">${this.place(e)||i("qNoPlace")}</span>`},{key:"state",label:i("colState"),kind:"status",render:e=>n`<span class="chip" data-tone=${gt[this.stateOf(e)]}>${i(ne[this.stateOf(e)])}</span>`},{key:"time",label:i("colWait"),cellTitle:e=>i(this.stateOf(e)==="handled"?"qSinceTaken":"qSinceOpen"),render:e=>n`<span class="num">${this.time(e)}</span>`},{key:"handler",label:i("assignee"),kind:"truncate",cellTitle:e=>this.handler(e).text,render:e=>{const t=this.handler(e);return n`<span dir="auto" style=${t.none?"color: var(--sw-warning-text)":d}>${t.text}</span>`}}]}card(e){const t=this.stateOf(e),a=this.handler(e);return n`<button type="button" class="c" data-queue-card=${e.id} @click=${()=>k(`/investigate/incidents/${e.id}`)}>
      <span class="r1"><span class="t1 cut" dir="auto">${e.title}</span>${this.typeBadge(e)}</span>
      <span class="r2"><span class="st" data-state=${t}>${i(ne[t])}</span><span class="num">${this.time(e)}</span>${t==="waiting"&&a.none&&!e.assignee?d:t==="seen"&&!e.assignee?d:n`<span class="cut ${a.none?"none":""}" dir="auto">${a.text}</span>`}</span>
    </button>`}render(){if(!this.rows.length)return n`<sw-state-panel icon="shield" state="empty" compact quiet heading=${i("qEmpty")} hint=${i("qEmptyHint")} data-queue-empty></sw-state-panel>`;const e=Q(this.rows,this.page,K(this.lists.paged,this.fit.take(pe(this.height,this.phone)),this.rows.length));return n`${this.phone?n`<div class="cards">${e.rows.map(t=>this.card(t))}</div>`:n`<sw-table bare .columns=${this.columns()} .rows=${e.rows}
          .rowAttrs=${t=>({"data-queue-row":String(t.id),"data-state":this.stateOf(t)})}
          @row-select=${t=>k(`/investigate/incidents/${t.detail.id}`)}></sw-table>`}
      ${e.pages>1?n`<sw-pager .page=${e.page} .pages=${e.pages} @page-change=${t=>this.page=t.detail.page}></sw-pager>`:d}`}};T.styles=L`
    :host { flex: 1; min-block-size: 0; min-inline-size: 0; display: flex; flex-direction: column; }
    sw-table { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-3); --sw-table-fs: var(--sw-fs-md); --sw-table-trunc: 30vw; }
    sw-pager { margin: auto var(--sw-s-3) var(--sw-s-2); align-self: flex-end; }
    .cards { display: grid; gap: var(--sw-s-2); padding: 0 var(--sw-s-3) var(--sw-s-2); }
    .c { display: grid; gap: var(--sw-s-1); min-inline-size: 0; padding: var(--sw-s-2) var(--sw-s-3); border: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: inherit; font: inherit; text-align: start; cursor: pointer; transition: transform var(--sw-t-press) var(--sw-ease-out); }
    .c:active { transform: scale(var(--sw-press-scale)); }
    .c:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(-1 * var(--sw-focus-w)); }
    .r1, .r2 { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .r1 { justify-content: space-between; }
    .cut { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .t1 { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .r2 { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .num { flex: none; direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .st { flex: none; }
    .st[data-state='waiting'] { color: var(--sw-danger-text); }
    .st[data-state='seen'], .none { color: var(--sw-warning-text); }
    .st[data-state='handled'] { color: var(--sw-success-text); }
    /* PAGING-SETTING-2439: the long lists scroll - every row, the list scrolls inside the panel, the page does not */
    :host([data-long-lists='scroll']) sw-table, :host([data-long-lists='scroll']) .cards { flex: 0 1 auto; min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    @media (prefers-reduced-motion: reduce) { .c { transition: none; } }
  `;E([O({attribute:!1})],T.prototype,"rows",2);E([O({type:Number})],T.prototype,"now",2);E([O({type:Boolean})],T.prototype,"phone",2);E([c()],T.prototype,"page",2);E([c()],T.prototype,"height",2);T=E([H("incident-queue")],T);const $t=["7","30","90","custom"];async function yt(e){if(!_())return(await ot(async()=>{const{demoStats:a}=await import("./incident-stats-demo-BFCnyzCD.js");return{demoStats:a}},__vite__mapDeps([0]),import.meta.url)).demoStats(e);const t=xt(e);return ge(t?`incident-stats?${t}`:"incident-stats")}function xt(e){const t=new URLSearchParams;return e.from&&e.to&&(t.set("from",e.from),t.set("to",e.to)),e.area&&t.set("area",e.area),t.toString()}const he=(e,t)=>({from:at(t,1-Number(e)),to:t});function oe(e,t,a){for(const s of["7","30","90"]){const o=he(s,a);if(o.from===e&&o.to===t)return s}return"custom"}function kt(e,t,a){if(!t)return e>=860?10:e>=760?8:6;const s=e>=800?8:e>=720?6:5;return a?Math.max(1,s-1):s}const _t=e=>e.advice.detectors.map(t=>e.detectors.find(a=>a.key===t)).filter(t=>!!t),zt=e=>e.false_alarm+e.technical_fault;function St(e){return e.false_alarm&&e.technical_fault?{key:"lookBoth",n:zt(e),of:e.rated}:e.technical_fault>e.false_alarm?{key:"lookFault",n:e.technical_fault,of:e.rated}:{key:"lookFalse",n:e.false_alarm,of:e.rated}}const Tt=(e,t)=>e?st(t,e.period.zone):"",Z={loading:"קורא את האירועים…",errorTitle:"הסטטיסטיקה לא נטענה",errorHint:"האירועים עצמם עובדים כרגיל. אפשר לנסות שוב בעוד רגע.",retry:"נסו שוב",forbiddenTitle:"אין הרשאה לסטטיסטיקה הזו",period:"תקופה",p7:"7 ימים",p30:"30 ימים",p90:"90 ימים",pCustom:"טווח",fromDay:"מתאריך",toDay:"עד תאריך",place:"מקום",allPlaces:"כל המקומות",errOrder:"תאריך ההתחלה מאוחר מתאריך הסיום.",errFuture:"תאריך הסיום עוד לא הגיע.",errLong:"אפשר להציג עד {days} ימים.",errDate:"צריך לבחור את שני התאריכים.",look:"כדאי לבדוק:",lookFalse:"{n} אזעקות שווא מתוך {of}",lookFault:"{n} תקלות מתוך {of}",lookBoth:"{n} אזעקות שווא או תקלות מתוך {of}",lookMore:"ועוד {n}",fine:"אין גלאי שצריך בדיקה מיוחדת בתקופה הזו.",notEnough:"עוד אין מספיק אירועים מסווגים כדי לומר איזה גלאי לבדוק (צריך לפחות {min}).",nothing:"לא נרשמו אירועים בתקופה הזו, אז אין מה למדוד.",kIncidents:"אירועים",kFalse:"אזעקות שווא",kSeen:"עד שמישהו הגיב, בדרך כלל",kClose:"עד שנסגר, בדרך כלל",kUnclassified:"נסגרו בלי סיווג",dOpen:"{n} פתוחים",dShare:"{share}% מהמסווגים",dMeasured:"נמדד ב־{n}",dUnseen:"{n} בלי תגובה",none:"אין נתונים",tabs:"פירוט",tDetectors:"גלאי",tAreas:"מקום",tTime:"זמן",tPeople:"מפעיל",cDetector:"גלאי",cPlace:"מקום",cPeriod:"תקופה",cPerson:"מפעיל",cState:"מצב",cIncidents:"אירועים",cReal:"אמיתי",cFalse:"שווא",cFault:"תקלה",cTest:"בדיקה",cShare:"שווא ב־%",cLast:"אחרון",cSeen:"עד תגובה",cClose:"עד סגירה",cFirst:"הגיב ראשון",cAssigned:"באחריותו",cClosed:"סגר",lookChip:"לבדוק",kindPanel:"לוח האזעקה (הגלאי לא נרשם)",removed:"(הוסר)",inactive:"(לא פעיל)",unknownPerson:"משתמש לא מוכר",noPlace:"ללא מיקום על המפה",notMeasured:"לא נמדד",partly:"(חלקי)",empty:"אין אירועים בתקופה הזו",emptyDetectors:"אין אירועים שגלאי פתח בתקופה הזו",since:"נתונים מ־{day}",sinceNever:"עוד לא נרשמו אירועים",classes:"סיווגים מ־{day}",classesNever:"עוד לא סווג אף אירוע",wasOff:"המודול היה כבוי בחלק מהתקופה",autoOff:"אזעקה לא פותחת אירוע לבד, לכן נספרים רק אירועים שאנשים פתחו",wasOffShort:"המודול היה כבוי לפעמים",autoOffShort:"רק אירועים שאנשים פתחו",rule:"לבדוק = לפחות {min} אזעקות שווא או תקלות, ולפחות {share}% מהמסווגים",noDetector:"{n} אירועים נפתחו בלי גלאי",peopleNote:"שמות מוצגים רק למי שמנהל אנשים. הצפייה נרשמת ביומן.",timeNote:"יום שלא נמדד אינו אפס"},ue=ve("en","i18n/incident-stats","en"),Ct={he:Z,en:ue};function p(e,t,a=N(["en"])){return $e(Ct[a][e]??Z[e]??e,t)}be("i18n/incident-stats",{he:Z,en:ue});var Pt=Object.defineProperty,qt=Object.getOwnPropertyDescriptor,y=(e,t,a,s)=>{for(var o=s>1?void 0:s?qt(t,a):t,r=e.length-1,l;r>=0;r--)(l=e[r])&&(o=(s?l(t,a,o):l(o))||o);return s&&o&&Pt(t,a,o),o};const re=1200,Ot={7:"p7",30:"p30",90:"p90",custom:"pCustom"},Et={wasOff:"wasOffShort",autoOff:"autoOffShort"};let $=class extends B{constructor(){super(...arguments),this.phone=!1,this.loadState="loading",this.report=null,this.q={from:"",to:"",area:""},this.preset="30",this.draft={from:"",to:""},this.note="",this.tab="detectors",this.page=1,this.reading=!1,this.height=typeof window>"u"?900:window.innerHeight,this.wide=typeof window>"u"||window.innerWidth>=re,this.fit=new X(this,{on:()=>this.lists.paged,box:()=>this.renderRoot.querySelector(".body"),rows:()=>[...this.tableEl()?.shadowRoot?.querySelectorAll("tbody tr")??[]],page:()=>this.page,setPage:e=>this.page=e,ready:()=>this.tableEl()?.updateComplete,room:()=>{const e=this.renderRoot.querySelector(".body");return Y(this.tableEl(),e?.querySelector(".tail"),e&&parseFloat(getComputedStyle(e).rowGap)||0)}}),this.lists=new V(this,()=>{this.page=1,this.fit.reset()}),this.reads=new ye,this.onResize=()=>{this.height=window.innerHeight,this.wide=window.innerWidth>=re}}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),this.load(this.q)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize),this.reads.cancel()}willUpdate(e){["height","wide","phone","tab","preset","report","note","loadState"].some(t=>e.has(t))&&this.fit.reset()}tableEl(){return this.renderRoot.querySelector(".body sw-table")}async load(e){const t=this.reads.begin();this.reading=!0;try{const a=await yt(e);if(!t())return;this.report=a,this.q={from:a.period.from,to:a.period.to,area:e.area},this.draft={from:a.period.from,to:a.period.to},this.preset!=="custom"&&(this.preset=oe(a.period.from,a.period.to,this.today())),this.tab==="people"&&!a.handlers&&(this.tab="detectors"),this.loadState="ready"}catch(a){if(!t())return;a instanceof q&&(a.status===422||a.status===429)&&this.report?(this.note=x(a),this.preset!=="custom"&&(this.preset=oe(this.q.from,this.q.to,this.today()))):this.loadState=a instanceof q&&a.status===403?"forbidden":"error"}finally{t()&&(this.reading=!1)}}today(){return Tt(this.report,new Date)}ask(e){this.note="",this.page=1,this.load({...this.q,...e})}choosePreset(e){this.preset=e,this.note="",e!=="custom"&&this.ask(he(e,this.today()))}chooseDay(e,t){this.draft={...this.draft,[e]:t};const a=it(this.draft.from,this.draft.to,this.today());a?this.note=p({order:"errOrder",future:"errFuture",long:"errLong",date:"errDate"}[a],{days:nt}):this.ask(this.draft)}renderFilters(e){const t=$t.map(s=>({value:s,label:p(Ot[s]),attrs:{"data-stats-preset":s}})),a=s=>n`<sw-field><input type="date" lang=${xe()} data-ltr aria-label=${p(s==="from"?"fromDay":"toDay")} max=${this.today()}
      .value=${this.draft[s]} data-stats-day=${s} @change=${o=>this.chooseDay(s,o.target.value)} /></sw-field>`;return n`<div class="bar" data-stats-filters>
      ${this.phone?n`<sw-field><select aria-label=${p("period")} data-stats-period .value=${ae(this.preset)} @change=${s=>this.choosePreset(s.target.value)}>
            ${t.map(s=>n`<option value=${s.value} ?selected=${s.value===this.preset}>${s.label}</option>`)}</select></sw-field>`:n`<sw-segmented size="sm" radio label=${p("period")} .value=${this.preset} .options=${t} data-stats-period
            @change=${s=>this.choosePreset(s.detail.value)}></sw-segmented>`}
      <sw-field><select aria-label=${p("place")} data-stats-area .value=${ae(this.q.area)} @change=${s=>this.ask({area:s.target.value})}>
        <option value="" ?selected=${!this.q.area}>${p("allPlaces")}</option>
        ${e.options.areas.map(s=>n`<option value=${s.id} ?selected=${s.id===this.q.area}>${"  ".repeat(s.level)}${s.name}</option>`)}
      </select></sw-field>
      ${this.preset==="custom"?[a("from"),a("to")]:d}
    </div>`}renderAdvice(e){const t=_t(e),a=t[0];if(!a){const l=e.totals?.incidents?e.advice.state==="fine"?"fine":"notEnough":"nothing";return n`<div class="advice" data-state=${l==="fine"?"fine":"none"} data-stats-advice=${l}><sw-icon name=${l==="fine"?"check":"info"} size=${18}></sw-icon><p>${p(l,{min:e.rule.min})}</p></div>`}const s=l=>{const h=St(l.counts);return p(h.key,{n:h.n,of:h.of})},o=this.phone?[a]:t,r=e.detectors.filter(l=>l.look).length-o.length;return n`<div class="advice" data-state="look" data-stats-advice="look"><sw-icon name="warning" size=${18}></sw-icon>
      <p>${p("look")} ${o.map((l,h)=>n`${h?" · ":""}<b dir="auto">${l.name}</b> (${s(l)})`)}${r>0?` ${p("lookMore",{n:r})}`:""}</p></div>`}renderFigures(e){const t=e.totals,a=(o,r,l,h="")=>n`<div class="fig" data-stats-fig=${o}><span>${r}</span>
      <b class=${l===null?"no":""}>${l??p("none")}</b>${h?n`<small title=${h}>${h}</small>`:d}</div>`,s=(o,r,l,h,u="")=>a(o,r,l==null?null:A(l),[h?p("dMeasured",{n:h}):"",u].filter(Boolean).join(" · "));return n`<div class="figs" data-stats-figures>
      ${a("incidents",p("kIncidents"),t?t.incidents:null,t?.open?p("dOpen",{n:t.open}):"")}
      ${a("false",p("kFalse"),t&&t.rated?t.false_alarm:null,t&&t.false_share!==null?p("dShare",{share:t.false_share}):"")}
      ${s("seen",p(this.phone?"cSeen":"kSeen"),t?.seen_s,t?.seen_n??0,t?.unseen?p("dUnseen",{n:t.unseen}):"")}
      ${s("close",p(this.phone?"cClose":"kClose"),t?.close_s,t?.close_n??0)}
      ${a("unclassified",p("kUnclassified"),t?t.unclassified:null)}
    </div>`}day(e,t=!1){const a={timeZone:"UTC",lang:N(["en"])};return t?ce(`${e}T12:00:00Z`,a):U(`${e}T12:00:00Z`,a)}spanText(e,t=!1){const a=e.from===e.to?this.day(e.from,t):`${this.day(e.from,t)} – ${this.day(e.to,t)}`;return e.measured==="part"?`${a} ${p("partly")}`:a}countColumns(e){const t=(s,o,r,l)=>({key:s,label:p(o),kind:"num",hideBelow:l,render:h=>n`<span class="num">${h.counts?r(h.counts)??"–":s==="incidents"?p("notMeasured"):"–"}</span>`}),a=s=>s.false_share===null?null:`${s.false_share}%`;return this.tab==="detectors"?[...e,t("incidents","cIncidents",s=>s.incidents),t("false","cFalse",s=>s.false_alarm),t("fault","cFault",s=>s.technical_fault,"phone"),t("real","cReal",s=>s.real,"phone"),...this.wide?[t("test","cTest",s=>s.test)]:[],t("share","cShare",a),...this.wide?[t("last","cLast",s=>s.last_at?U(s.last_at,{timeZone:this.report?.period.zone,lang:N(["en"])}):null)]:[]]:[...e,t("incidents","cIncidents",s=>s.incidents),t("false","cFalse",s=>s.false_alarm),t("share","cShare",a,"phone"),t("seen","cSeen",s=>s.seen_s===null?null:A(s.seen_s)),t("close","cClose",s=>s.close_s===null?null:A(s.close_s),"phone")]}table(e){const t=r=>n`<span part="st-cut" dir="auto">${r}</span>`,a=(r,l,h,u="empty")=>({key:r,columns:l,rows:h,empty:u});if(this.tab==="people"){const r=(h,u,w)=>({key:h,label:p(u),kind:"num",hideBelow:w,render:C=>{const g=C[h];return n`<span class="num">${h.endsWith("_s")?g===null?"–":A(g):g}</span>`}}),l=h=>`${h.name||p("unknownPerson")}${h.active?"":` ${p("inactive")}`}`;return a("user_id",[{key:"name",label:p("cPerson"),cellTitle:l,render:h=>t(l(h))},r("first","cFirst"),r("first_s","cSeen","phone"),r("assigned","cAssigned"),r("closed","cClosed"),r("close_s","cClose","phone")],e.handlers??[])}if(this.tab==="areas"){const r=l=>l.name??p("noPlace");return a("floor_id",this.countColumns([{key:"name",label:p("cPlace"),cellTitle:r,render:l=>t(r(l))}]),e.areas)}if(this.tab==="time")return a("from",this.countColumns([{key:"from",label:p("cPeriod"),cellTitle:r=>this.spanText(r),render:r=>n`<span class="num">${this.spanText(r,this.phone)}</span>`}]),e.spans);const s=r=>`${r.name}${r.removed?` ${p("removed")}`:""}`,o=r=>r.kind==="panel"?p("kindPanel"):r.place??p("noPlace");return a("key",this.countColumns([{key:"name",label:p("cDetector"),cellTitle:r=>`${s(r)} · ${o(r)}${r.look?` · ${p("lookChip")}`:""}`,render:r=>n`${this.phone&&r.look?n`<span class="chip" data-tone="warn" role="img" aria-label=${p("lookChip")} data-stats-look></span> `:d}${t(s(r))}`},{key:"place",label:p("cPlace"),hideBelow:"tablet",cellTitle:o,render:r=>t(o(r))},{key:"look",label:p("cState"),kind:"status",hideBelow:"phone",render:r=>r.look?n`<span class="chip" data-tone="warn" data-stats-look>${p("lookChip")}</span>`:""}]),e.detectors,"emptyDetectors")}renderFoot(e){const t=e.data,a=r=>U(r,{timeZone:e.period.zone,lang:N(["en"])}),s=[t.off.length?"wasOff":"",t.auto_open?"":"autoOff"].filter(r=>!!r),o=this.tab==="people"?[p("peopleNote")]:this.tab==="time"?[p("timeNote")]:this.tab==="detectors"?[p("rule",{min:e.rule.min,share:e.rule.share}),e.no_detector?p("noDetector",{n:e.no_detector}):""]:[];return n`<p class="small" data-stats-foot>
      <span class=${t.measured==="full"?"":"warn"} data-stats-since>${t.incidents_from?p("since",{day:a(t.incidents_from)}):p("sinceNever")}</span>
      ${this.phone?d:n` · <span>${t.classified_from?p("classes",{day:a(t.classified_from)}):p("classesNever")}</span>`}
      ${s.map(r=>n` · <span class="warn" title=${this.phone?p(r):d} data-stats-warn>${p(this.phone?Et[r]:r)}</span>`)}
      ${o.filter(Boolean).map(r=>n`<span class="base"> · ${r}</span>`)}
    </p>`}renderBody(e){const t=this.table(e),a=Q(t.rows,this.page,K(this.lists.paged,this.fit.take(kt(this.height,this.phone,this.preset==="custom")),t.rows.length)),s=[{value:"detectors",label:p("tDetectors")},{value:"areas",label:p("tAreas")},{value:"time",label:p("tTime")},...e.handlers?[{value:"people",label:p("tPeople")}]:[]].map(o=>({...o,attrs:{"data-stats-tab":o.value}}));return n`<div class="body" aria-busy=${this.reading?"true":"false"}>
      <div class="head"><sw-segmented size="sm" label=${p("tabs")} .value=${this.tab} .options=${s}
        @change=${o=>{this.tab=o.detail.value,this.page=1}}></sw-segmented></div>
      ${t.rows.length?n`<sw-table bare keep-columns static-rows .columns=${t.columns} .rows=${a.rows} rowKey=${t.key} data-stats-table=${this.tab}
          .rowAttrs=${o=>({"data-stats-row":String(o[t.key]??""),...o.measured?{"data-measured":String(o.measured)}:{}})}></sw-table>`:n`<sw-state-panel icon="list" state="empty" compact quiet heading=${p(t.empty)} data-stats-empty></sw-state-panel>`}
      <div class="tail">${this.renderFoot(e)}
        ${a.pages>1?n`<sw-pager .page=${a.page} .pages=${a.pages} @page-change=${o=>this.page=o.detail.page}></sw-pager>`:d}</div>
    </div>`}render(){const e=this.report;if(this.loadState==="error"||this.loadState==="forbidden"){const t=this.loadState==="forbidden";return n`<sw-state-panel icon="list" state=${t?"forbidden":"error"} heading=${p(t?"forbiddenTitle":"errorTitle")} hint=${t?"":p("errorHint")} actionLabel=${t?"":p("retry")}
        data-stats-state=${this.loadState} @action=${()=>{this.loadState="loading",this.load(this.q)}}></sw-state-panel>`}return!e||this.loadState==="loading"?n`<sw-state-panel state="loading" heading=${p("loading")} data-stats-state="loading"></sw-state-panel>`:n`${this.renderFilters(e)}
      ${this.note?n`<p class="note" role="alert" data-stats-note>${this.note}</p>`:d}
      ${this.renderAdvice(e)}${this.renderFigures(e)}${this.renderBody(e)}`}};$.styles=L`
    :host { flex: 1; min-block-size: 0; min-inline-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); padding: 0 var(--sw-s-4) var(--sw-s-2); }
    :host > sw-state-panel { flex: 1; min-block-size: 0; }
    .bar, .head, .tail { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); flex: none; }
    .bar sw-field { inline-size: calc(var(--sw-s-10) * 3.4); }
    .note { margin: 0; color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .advice { flex: none; display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text-2); font-size: var(--sw-fs-md); line-height: 1.4; }
    .advice[data-state='look'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .advice[data-state='fine'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .advice sw-icon { flex: none; }
    .advice p { margin: 0; min-inline-size: 0; overflow-wrap: anywhere; }
    .advice b { display: inline-block; max-inline-size: 20vw; overflow: hidden; font-weight: var(--sw-fw-bold); text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
    .figs { flex: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .fig { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'label label' 'value detail'; align-items: baseline; column-gap: var(--sw-s-2); min-inline-size: 0; padding: var(--sw-s-1) var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); }
    .fig span { grid-area: label; color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .fig b { grid-area: value; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; white-space: nowrap; }
    .fig b.no { color: var(--sw-text-3); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); direction: inherit; }
    .fig small { grid-area: detail; min-inline-size: 0; overflow: hidden; color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; text-overflow: ellipsis; }
    .body { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: var(--sw-s-2); transition: opacity 160ms ease-out; }
    .body[aria-busy='true'] { opacity: 0.6; }
    sw-table { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: var(--sw-s-1h) var(--sw-s-2); --_cut: 34vw; }
    sw-table[data-stats-table='detectors'] { --_cut: 16vw; }
    /* a name is cut at its own reading end (dir auto); the cell's tooltip has it whole */
    sw-table::part(st-cut) { display: inline-block; max-inline-size: var(--_cut); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
    /* PAGING-SETTING-2439: the long lists scroll - every row, the table scrolls inside the panel, the page does not */
    :host([data-long-lists='scroll']) .body sw-table { flex: 0 1 auto; min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    .tail { justify-content: space-between; margin-block-start: auto; }
    .small { flex: 1; min-inline-size: 0; margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-xs); line-height: 1.4; }
    .small .warn { color: var(--sw-warning-text); }
    @media (max-width: 63.9375em) {
      .figs { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      /* the tablet: the place steps out, the name keeps room for six English headers beside it (768 px) */
      sw-table[data-stats-table='detectors'] { --_cut: 26vw; }
    }
    /* the phone: the two choices share a row, the figures are one wrapping line, a table of a few short columns */
    @media (max-width: 47.9375em) {
      :host { gap: var(--sw-s-1h); padding: 0 var(--sw-s-3) var(--sw-s-2); }
      .bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .bar sw-field { inline-size: auto; min-inline-size: 0; }
      .advice { padding: var(--sw-s-1h) var(--sw-s-2); font-size: var(--sw-fs-sm); }
      .figs { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); }
      .fig { display: flex; flex-direction: row-reverse; justify-content: flex-end; gap: var(--sw-s-1); padding: 0; border: 0; }
      .fig b { font-size: var(--sw-fs-sm); }
      .fig small, .small .base { display: none; }
      .advice b { max-inline-size: 44vw; }
      sw-table { --sw-table-cell-pad: var(--sw-s-1h) var(--sw-s-1); }
      sw-table, sw-table[data-stats-table='detectors'] { --_cut: 34vw; }
      /* a long English header ("Responded first") may take two lines rather than push the table past a 375 px phone; it stays on one
         line wherever it fits */
      sw-table::part(head) { white-space: normal; }
    }
    @media (prefers-reduced-motion: reduce) { .body { transition: none; } }
  `;y([O({type:Boolean})],$.prototype,"phone",2);y([c()],$.prototype,"loadState",2);y([c()],$.prototype,"report",2);y([c()],$.prototype,"q",2);y([c()],$.prototype,"preset",2);y([c()],$.prototype,"draft",2);y([c()],$.prototype,"note",2);y([c()],$.prototype,"tab",2);y([c()],$.prototype,"page",2);y([c()],$.prototype,"reading",2);y([c()],$.prototype,"height",2);y([c()],$.prototype,"wide",2);$=y([H("incident-stats")],$);var Rt=Object.defineProperty,Mt=Object.getOwnPropertyDescriptor,m=(e,t,a,s)=>{for(var o=s>1?void 0:s?Mt(t,a):t,r=e.length-1,l;r>=0;r--)(l=e[r])&&(o=(s?l(t,a,o):l(o))||o);return s&&o&&Rt(t,a,o),o};const At=["queue","closed","stats"],le="(max-width: 1199px)",It={fire_service:"stateFireService",fault:"stateFault",out_of_service:"stateOutOfService",active:"stateActive",moving_up:"stateMovingUp",moving_down:"stateMovingDown",door_open:"stateDoorOpen",waiting:"stateWaiting",travelling:"stateTravelling",unknown:"stateUnknown"},Nt={fire_service:"alarm",fault:"alarm",out_of_service:"off",unknown:"unk",moving_up:"acc",moving_down:"acc",travelling:"acc"},I=e=>e instanceof q&&e.status===403,Ft={ok:"live",warn:"stale",alarm:"error",off:"offline",unk:"unknown",acc:"recorded"},de=e=>e?Ft[e]??"neutral":"neutral";let f=class extends B{constructor(){super(...arguments),this.bubbleSkin=new ke(this),this.incidentId="",this.pane="cams",this.narrow=typeof window<"u"&&window.matchMedia(le).matches,this.phone=typeof window<"u"&&window.matchMedia(D).matches,this.onPhoneMq=e=>this.phone=e.matches,this.now=Date.now(),this.pageError=null,this.detail=null,this.list=null,this.view="",this.closedPage=1,this.winH=typeof window>"u"?900:window.innerHeight,this.closedFit=new X(this,{on:()=>this.lists.paged,box:()=>this.renderRoot.querySelector('.listwrap[data-list-view="closed"]'),rows:()=>this.phone?[...this.renderRoot.querySelectorAll(".listwrap .cards .c")]:[...this.renderRoot.querySelector("sw-table[data-incidents-table]")?.shadowRoot?.querySelectorAll("tbody tr")??[]],page:()=>this.closedPage,setPage:e=>this.closedPage=e,ready:()=>this.renderRoot.querySelector("sw-table[data-incidents-table]")?.updateComplete,room:()=>Y(this.renderRoot.querySelector(this.phone?".listwrap .cards":"sw-table[data-incidents-table]"),this.renderRoot.querySelector(".listwrap > sw-pager.foot"))}),this.lists=new V(this,()=>{this.closedPage=1,this.closedFit.reset()}),this.onResize=()=>{this.closedFit.reset(),this.winH=window.innerHeight,this.requestUpdate()},this.bundle=null,this.mapState="none",this.cams={state:"loading"},this.doors={state:"loading"},this.who={},this.elevators={state:"loading"},this.generators={state:"loading"},this.live=new Set,this.paused=!1,this.capped=new Map,this.capTimers=new Map,this.snapBust=Date.now(),this.sheet=null,this.casePick=null,this.toaster=new dt(this,{ms:2200}),this.busy=!1,this.closeNoteText="",this.noteText="",this.manualFloors=[],this.manualFloor="",this.manualTitle="",this.handView="proc",this.closeCls="",this.closeOverride="",this.manualType="",this.clockTimer=0,this.pollTimer=0,this.snapTimer=0,this.hiddenTimer=0,this.loadedFloor="",this.onMq=e=>{this.narrow=e.matches,this.resetLive()},this.onVisibility=()=>{window.clearTimeout(this.hiddenTimer),document.visibilityState==="hidden"?this.hiddenTimer=window.setTimeout(()=>this.paused=!0,this.setting("incident.hidden_stop_s")*1e3):(this.paused=!1,this.reload(!0))}}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia(le),this.mq.addEventListener("change",this.onMq),this.phoneMq=window.matchMedia(D),this.phoneMq.addEventListener("change",this.onPhoneMq),document.addEventListener("visibilitychange",this.onVisibility),window.addEventListener("resize",this.onResize),this.clockTimer=window.setInterval(()=>this.now=Date.now(),1e3)}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),this.phoneMq?.removeEventListener("change",this.onPhoneMq),document.removeEventListener("visibilitychange",this.onVisibility),window.removeEventListener("resize",this.onResize);for(const e of[this.clockTimer,this.snapTimer])window.clearInterval(e);for(const e of[this.pollTimer,this.hiddenTimer,...this.capTimers.values()])window.clearTimeout(e);this.capTimers.clear()}willUpdate(e){e.has("incidentId")&&this.reload(!1),e.has("phone")&&this.closedFit.reset()}setting(e){return this.detail?.settings?.[e]??je[e]}schedulePoll(){window.clearTimeout(this.pollTimer),this.pollTimer=window.setTimeout(()=>{document.visibilityState==="visible"?this.reload(!0):this.schedulePoll()},this.setting("incident.refresh_s")*1e3)}async reload(e){const t=this.incidentId;e||(this.pageError=null,this.detail=null,this.list=null,this.bundle=null,this.mapState="none",this.loadedFloor="",this.cams={state:"loading"},this.doors={state:"loading"},this.live=new Set,this.pane="cams",this.handView="proc");try{if(!t)this.list=await We("all"),this.pageError=null;else{const a=await Ge(t);if(this.incidentId!==t)return;this.detail=a,this.pageError=null,a.floor_id&&a.floor_id!==this.loadedFloor&&this.loadPlan(a.floor_id),a.floor_id||(this.mapState="none"),this.loadCameras(t),this.loadDoors(t),this.loadInfra(),window.clearInterval(this.snapTimer),this.snapTimer=window.setInterval(()=>this.snapBust=Date.now(),this.setting("incident.snapshot_refresh_s")*1e3)}}catch(a){if(e&&(this.detail||this.list))return this.schedulePoll();const s=a instanceof q?a.code:"";this.pageError=s==="feature_disabled"?{kind:"off",message:""}:I(a)?{kind:"forbidden",message:""}:a instanceof q&&a.status===404?{kind:"missing",message:""}:{kind:"error",message:x(a)};return}t&&this.detail?.status==="open"?this.schedulePoll():t||this.schedulePoll()}async loadPlan(e){this.loadedFloor=e,this.mapState="loading";try{const t=await _e(e);if(this.loadedFloor!==e)return;this.bundle=t,this.mapState=t.planStatus==="none"?"missing":"ready"}catch(t){this.bundle=null,this.mapState=I(t)?"forbidden":"missing"}}async loadCameras(e){try{const t=await Ve(e),a=this.cams.state!=="ready";this.cams={state:"ready",data:t},(a||!this.live.size)&&this.resetLive()}catch(t){this.cams=I(t)?{state:"forbidden"}:{state:"error",message:x(t)}}}async loadDoors(e){try{const t=await Ke(e);this.doors={state:"ready",data:t},this.loadWho(t)}catch(t){this.doors=I(t)?{state:"forbidden"}:{state:"error",message:x(t)}}}async loadWho(e){if(!_()){this.who={"lock.demo_parking":"יוסי לוי · כרטיס","binary_sensor.demo_exit":"ללא זיהוי · נפתחה מבפנים"};return}const t={};await Promise.all(e.doors.filter(a=>a.station_id&&a.door).map(async a=>{try{const o=(await lt({station_id:a.station_id,door:a.door,start:e.window.from,end:e.window.to},null,5)).events?.records.find(r=>r.result==="granted");o&&(t[a.entity_id]=[o.person_name||"—",o.authentication==="card"?z("כרטיס"):o.authentication==="pin"?z("קוד"):""].filter(Boolean).join(" · "))}catch{}})),this.who=t}async loadInfra(){if(!_()){this.elevators={state:"ready",data:[{id:"e1",name:z("מעלית צפונית"),area_id:null,area_name:z("קומה -1"),state:"door_open",reason:"",partial:!1,stale:!1,since:null,roles:[],extras:[]},{id:"e2",name:z("מעלית דרומית"),area_id:null,area_name:z("קומה 3"),state:"moving_down",reason:"",partial:!1,stale:!1,since:null,roles:[],extras:[]}]},this.generators={state:"ready",data:[{id:"g1",name:z("גנרטור ראשי"),area_id:null,area_name:z("גג"),status:"detected",source_kind:"demo",rated_kw:null,rated_kva:null,fuel_type:"diesel",detected_at:null,last_seen_at:null,revision:1,availability:"online",stale:!1}]};return}const[e,t]=await Promise.allSettled([ze(),Se()]);this.elevators=e.status==="fulfilled"?{state:"ready",data:e.value.elevators}:{state:"hidden"},this.generators=t.status==="fulfilled"?{state:"ready",data:t.value.devices}:{state:"hidden"}}get liveCap(){const e=this.cams.state==="ready"?this.cams.data:null;return Math.max(1,this.narrow?e?.max_live_phone??this.setting("incident.max_live_phone"):e?.max_live??this.setting("incident.max_live"))}get tileCams(){const e=this.cams.state==="ready"?this.cams.data.cameras:[],t=this.narrow?Math.min(e.length,Math.max(4,this.liveCap)):Math.min(e.length,Math.max(4,this.liveCap));return e.slice(0,t)}resetLive(){this.live=new Set(this.tileCams.slice(0,this.liveCap).map(e=>e.camera_id))}swapIn(e){if(this.live.has(e)){ee("#/live/cameras/c")&&k(`/live/cameras/${e}`);return}const t=this.tileCams.map(s=>s.camera_id),a=new Set(this.live);if(a.size>=this.liveCap){const s=[...a].sort((o,r)=>t.indexOf(r)-t.indexOf(o))[0];s&&a.delete(s)}a.add(e),this.live=a}onPlayerStatus(e,t){const a=t.detail;if(a?.code!=="remote_live_cap"&&a?.code!==4429||this.capped.has(e))return;const s=new Map(this.capped);s.set(e,Number(a.max)||0),this.capped=s;const o=window.setTimeout(()=>{const r=new Map(this.capped);r.delete(e),this.capped=r,this.capTimers.delete(e)},Te);this.capTimers.set(e,o)}flash(e){this.toaster.show(e)}async doAck(){if(!(!this.detail||this.busy)){this.busy=!0;try{await Qe(this.detail.id),this.flash(i("ackDone")),await this.reload(!0)}catch(e){this.flash(x(e))}finally{this.busy=!1}}}get closeProblem(){const e=this.detail;return e?.procedures_on?!this.closeCls||!this.closeNoteText.trim()?i("closeNeed"):(e.procedure?.required_open??0)>0&&!this.closeOverride.trim()?i("closeNeedOverride"):"":""}openClose(){this.closeCls="",this.closeOverride="",this.sheet="close"}async doClose(){if(!(!this.detail||this.busy||this.closeProblem)){this.busy=!0;try{const e=!!this.detail.procedures_on;await Ye(this.detail.id,{note:this.closeNoteText,classification:this.closeCls||void 0,override_reason:e&&(this.detail.procedure?.required_open??0)>0?this.closeOverride:void 0}),this.sheet=null,this.closeNoteText="",this.closeCls="",this.closeOverride="",this.flash(i("closeDone")),te(),await this.reload(!0)}catch(e){e instanceof q&&e.code==="procedure_incomplete"&&this.reload(!0),this.flash(x(e))}finally{this.busy=!1}}}onHandled(e){const t=e.detail.handling;t&&this.detail&&t.id===this.detail.id&&(this.detail={...this.detail,procedure:t.procedure,assignee:t.assignee,incident_type:t.incident_type,type_label:t.type_label},this.reload(!0)),e.detail.message&&this.flash(e.detail.message)}async doNote(){if(!(!this.detail||this.busy||!this.noteText.trim())){this.busy=!0;try{await Xe(this.detail.id,this.noteText.trim()),this.sheet=null,this.noteText="",this.flash(i("noteDone")),await this.reload(!0)}catch(e){this.flash(x(e))}finally{this.busy=!1}}}async openManualSheet(){this.sheet="manual";try{const e=await Ce();this.manualFloors=e.sites.flatMap(t=>(t.buildings??[]).flatMap(a=>(a.floors??[]).map(s=>({id:s.id,label:`${a.name} · ${s.name}`})))),this.manualFloor=this.manualFloor||this.manualFloors[0]?.id||""}catch{this.manualFloors=[]}}async doManual(){if(!(!this.manualFloor||this.busy)){this.busy=!0;try{const e=await Ze({floor_id:this.manualFloor,title:this.manualTitle.trim()||void 0,incident_type:this.manualType||void 0});this.sheet=null,this.manualTitle="",this.manualType="",te(),k(`/investigate/incidents/${e.incident.id}`)}catch(e){this.flash(x(e))}finally{this.busy=!1}}}caseItem(){const e=this.detail;return e.source==="event"&&e.source_ref?{kind:"event",event_id:e.source_ref,note:e.title}:{kind:"note",note:`${i("pageTitle")} · ${e.title} · ${this.when(e.opened_at)}`}}incidentColumns(e,t){return[{key:"status",label:i("colState"),kind:"status",render:a=>n`<sw-badge filled kind=${a.status==="open"?"error":"offline"} label=${this.statusWord(a)}></sw-badge>`},{key:"title",label:i("colIncident"),render:a=>n`<span class="t1">${a.title}</span><span class="t2">${[a.building_name,a.floor_name].filter(Boolean).join(" · ")}</span>`},{key:"source",label:i("colSource"),render:a=>e(a)},{key:"opened",label:i("colOpened"),render:a=>n`<span class="num">${this.when(a.opened_at,!0)}</span>`},{key:"closed",label:i("colClosed"),render:a=>n`<span class="num">${a.closed_at?this.when(a.closed_at,!0):"-"}</span>`},{key:"duration",label:i("colDuration"),render:a=>n`<span class="num">${t(a)}</span>`}]}statusWord(e){return e.status==="open"?i("statusOpen"):e.classification?`${i("statusClosed")} · ${i(F[e.classification])}`:i("statusClosed")}when(e,t=!1){return e?t?`${ce(e)} · ${R(e)}`:R(e,{seconds:!0}):"-"}canConfigure(){return!_()||Pe("system.configure")}renderState(e,t=""){return e==="off"?n`<div class="screen"><sw-state-panel icon="offline" state="empty" heading=${i("offTitle")} hint=${i("offHint")} data-incidents-off
        actionLabel=${this.canConfigure()?i("toSettings"):""} @action=${()=>k("/system/security/incidents")}></sw-state-panel></div>`:e==="forbidden"?n`<div class="screen"><sw-state-panel state="forbidden" heading=${i("forbidden")} data-incidents-forbidden></sw-state-panel></div>`:e==="missing"?n`<div class="screen"><sw-state-panel icon="search" state="empty" heading=${i("notFound")} actionLabel=${i("listTitle")} @action=${()=>k("/investigate/incidents")}></sw-state-panel></div>`:n`<div class="screen"><sw-state-panel state="error" heading=${i("errorTitle")} hint=${t||i("errorHint")} actionLabel=${i("retry")} data-incidents-error @action=${()=>void this.reload(!1)}></sw-state-panel></div>`}render(){const e=this.pageError?this.renderState(this.pageError.kind,this.pageError.message):this.incidentId?this.renderDetail():this.renderList();return n`${e}${this.renderSheets()}${this.toast?n`<div class="toast" role="status" data-incident-toast>${this.toast}</div>`:d}`}renderClock(){return n`<span class="clock" title=${i("clock")} data-incident-clock><sw-icon name="clock" size=${16}></sw-icon><span class="num">${R(this.now,{seconds:!0})}</span></span>`}renderList(){const e=this.list;if(!e)return n`<div class="screen"><sw-state-panel state="loading" data-incidents-loading></sw-state-panel></div>`;const t=e.incidents.filter(w=>w.status==="open"),a=e.incidents.filter(w=>w.status==="closed"),s=e.queue?At.find(w=>w===this.view)??(t.length?"queue":"closed"):null,o=e.settings["incident.header_clock"]!==!1,r=w=>w.closed_at?i("minutes",{n:Math.max(1,Math.round((new Date(w.closed_at).getTime()-new Date(w.opened_at).getTime())/6e4))}):G(w.opened_at,this.now),l=w=>({alarm:i("srcAlarm"),event:i("srcEvent"),notification:i("srcNotification"),manual:i("srcManual")})[w.source],h=Q(a,this.closedPage,s==="closed"?K(this.lists.paged,this.closedFit.take(pe(this.winH,this.phone)),a.length):1),u=s?h.rows:[...t,...a];return n`<sw-page class="screen" wide data-incidents-list heading=${i("listTitle")} subheading=${s==="stats"&&this.phone?"":this.listSub(e,t.length,a.length)}>
      <div slot="actions" class="acts" ?hidden=${s==="stats"&&this.phone}>
        ${o?this.renderClock():d}
        <div class="meta">
          ${e.can_open?n`<sw-button variant="primary" icon="plus" data-incident-open-manual @click=${()=>void this.openManualSheet()}>${i("openManual")}</sw-button>`:d}
          ${e.can_configure||!_()?n`<sw-button iconOnly icon="system" label=${i("settings")} title=${i("settings")} data-incident-settings-open @click=${()=>this.sheet="settings"}></sw-button>`:d}
        </div>
      </div>
      ${t.length||s?d:n`<sw-state-panel icon="shield" state="empty" compact heading=${i("listNone")} hint=${i("listNoneHint")} data-incidents-none style="flex:none"></sw-state-panel>`}
      <div class="panel listwrap" data-list-view=${s??d}>
        ${s?this.renderViews(s,e,t.length,a.length):n`<div class="hd"><h2>${i("recent")}</h2><span class="sp"></span><span class="mut">${i("retention",{n:e.retention_days})}</span></div>`}
        ${s==="queue"?n`<incident-queue .rows=${t} .now=${this.now} ?phone=${this.phone}></incident-queue>`:s==="stats"?n`<incident-stats ?phone=${this.phone}></incident-stats>`:u.length?n`
          <sw-table data-incidents-table bare .columns=${this.incidentColumns(l,r)} .rows=${s?u:u.slice(0,8)}
            .rowAttrs=${w=>({"data-incident-row":String(w.id),"data-status":String(w.status)})}
            @row-select=${w=>k(`/investigate/incidents/${w.detail.id}`)}></sw-table>
          <div class="cards">${(s?u:u.slice(0,5)).map(w=>n`<button type="button" class="c" data-incident-card=${w.id} @click=${()=>k(`/investigate/incidents/${w.id}`)}>
            <div class="r1"><span class="t1">${w.title}</span><sw-badge filled kind=${w.status==="open"?"error":"offline"} label=${this.statusWord(w)}></sw-badge></div>
            <div class="mut">${l(w)} · ${this.when(w.opened_at,!0)} · ${r(w)}</div></button>`)}</div>
          ${s&&h.pages>1?n`<sw-pager class="foot" .page=${h.page} .pages=${h.pages} @page-change=${w=>this.closedPage=w.detail.page}></sw-pager>`:d}`:n`<sw-state-panel icon="list" state="empty" compact quiet heading=${i("listNone")}></sw-state-panel>`}
      </div>
    </sw-page>`}listSub(e,t,a){if(!t)return i(se(a)?"listSubLatest":"listSub",{n:a});if(!e.queue)return i("listSubOpen",{n:t});const{unhandled:s,unseen:o}=e.queue;return[S("qOpen",e.queue.open),s?S("qUnhandled",s):"",o?S("qUnseen",o):""].filter(Boolean).join(" · ")}renderViews(e,t,a,s){const o=(r,l,h)=>({value:r,label:l,count:h,attrs:{"data-view":r}});return n`<div class="hd"><sw-segmented data-incidents-view label=${i("viewLabel")} .value=${e} .options=${[o("queue",i("viewQueue"),t.queue?.open??a),o("closed",i("viewClosed")),o("stats",i("viewStats"))]}
        @change=${r=>{this.closedPage=1,k("/investigate/incidents",{view:r.detail.value})}}></sw-segmented>
      <span class="sp"></span><span class="mut note" data-incidents-note>${e==="queue"?a?(t.queue?.open??a)>a?i("qListed",{n:a}):i("qHint"):"":e==="closed"?se(s)?i("closedLatest",{n:s,days:t.retention_days}):i("retention",{n:t.retention_days}):""}</span></div>`}renderDetail(){const e=this.detail;if(!e)return n`<div class="screen"><sw-state-panel state="loading" data-incidents-loading></sw-state-panel></div>`;const t=e.status==="open",s=[[e.building_name,e.floor_name,e.zone].filter(Boolean).join(" · "),e.source_label,i("openedBy",{t:this.when(e.opened_at),who:e.opened_by_name||i("system")})].filter(Boolean).join(" · "),o=this.doors.state==="ready"?this.doors.data.doors.filter(u=>u.open).length:0,r=e.steps.length+(e.pending.length?1:0),l=e.procedures_on?e.procedure??null:null,h=G(e.opened_at,e.closed_at?new Date(e.closed_at).getTime():this.now);return n`<sw-page class="screen" wide data-incident=${e.id} data-status=${e.status} data-part=${this.pane} heading=${e.title} subheading=${s}>
      <div slot="crumbs" class="eyebrow">
        <sw-badge filled kind=${t?"error":"offline"} label=${`${t?i("statusOpen"):i("statusClosed")} · ${h}`} data-incident-status data-incident-elapsed=${h}></sw-badge>
        ${this.setting("incident.header_clock")?this.renderClock():d}
      </div>
      <div slot="actions" class="acts">
        ${this.setting("incident.header_clock")?this.renderClock():d}
        <div class="meta">
          ${t&&e.can_ack?n`<sw-button variant="primary" icon="check" data-incident-ack ?disabled=${this.busy} @click=${()=>void this.doAck()}>${i("ack")}</sw-button>`:d}
          ${e.can_case&&qe()?n`<sw-button icon="case" data-incident-case @click=${()=>this.casePick=this.caseItem()}><span class="only-desk">${i("addCase")}</span><span class="only-phone">${i("addCaseShort")}</span></sw-button>`:d}
          ${t&&e.can_ack?n`<sw-button variant="danger" data-incident-close @click=${()=>this.openClose()}><span class="only-desk">${i("close")}</span><span class="only-phone">${i("closeShort")}</span></sw-button>`:d}
          ${e.can_configure?n`<sw-button iconOnly icon="system" label=${i("settings")} title=${i("settings")} data-incident-settings-open @click=${()=>this.sheet="settings"}></sw-button>`:d}
          ${ee("#/investigate/events")?n`<sw-button class="only-desk" variant="ghost" icon="list" data-incident-to-events @click=${()=>k("/investigate/events")}>${i("toEvents")}</sw-button>`:d}
        </div>
      </div>
      <div class="ptabs" role="group" aria-label=${i("parts")} data-incident-parts>
        ${["cams","map","doors","chain"].map(u=>n`<button type="button" data-part-btn=${u} aria-pressed=${this.pane===u?"true":"false"} @click=${()=>this.pane=u}>
          ${u==="cams"?n`<sw-icon name="camera" size=${16}></sw-icon>${i("partCams")}`:u==="map"?n`<sw-icon name="map" size=${16}></sw-icon>${i("partMap")}`:u==="doors"?n`${i("partDoors")}${o?n`<span class="n" data-look="warn">${o}</span>`:d}`:n`${i("partChain")}<span class="n" data-look=${l&&l.required_open&&t?"warn":d}>${l?`${l.done}/${l.total}`:r}</span>`}
        </button>`)}
      </div>
      <div class="board">
        <div class="col">${this.renderMap(e)}${this.renderDoors()}</div>
        <div class="col">${this.renderCameras(e)}${this.renderInfra()}</div>
        <div class="col">${e.procedures_on?this.renderHandling(e):this.renderChain(e)}</div>
      </div>
    </sw-page>`}hiddenPart(e){return this.narrow&&this.pane!==e}get markers(){const e=this.bundle,t=this.detail;if(!e||!t)return[];const a=e.anchors.map(s=>({id:s.id,kind:s.resource_type==="camera"?"camera":Ee(s.layer_id,s.entity?.domain),label:s.camera?.name??s.entity?.name??s.label??s.resource_id,x:s.position.x,y:s.position.y,rotation:s.rotation_degrees,fov:s.field_of_view_degrees??void 0,level:s.level_id??null,state:s.resource_type==="camera"?Oe(s):"neutral"}));return!t.anchor_id&&t.x!==null&&t.y!==null&&a.push({id:"incident-pin",kind:"binary_sensor",label:t.zone||t.title,x:t.x,y:t.y,state:"error"}),a}renderMap(e){const t=this.bundle,a=new Set(this.cams.state==="ready"?this.cams.data.cameras.map(l=>l.camera_id):[]),s=t?t.anchors.filter(l=>l.resource_type==="camera"&&a.has(l.resource_id)).map(l=>l.id):[],o=e.anchor_id||(e.x!==null&&e.y!==null?"incident-pin":null),r=e.floor_id?this.mapState==="forbidden"?i("mapForbidden"):this.mapState==="missing"?i("noMap"):"":i("noLocation");return n`<div class="panel fill" data-pane="map" ?hidden-part=${this.hiddenPart("map")}>
      <div class="hd"><h2>${i("mapTitle")}</h2>${e.zone?n`<span class="chip" data-look="alarm"><span class="d"></span>${e.zone}</span>`:d}<span class="sp"></span>
        ${e.floor_id?n`<a class="lnk" href=${`#/explore/floors/${e.floor_id}`} title=${i("liveMap")} data-incident-live-map><sw-icon name="map" size=${14}></sw-icon><span class="bt">${i("liveMap")}</span></a>
          <a class="lnk" href=${`#/investigate/floors/${e.floor_id}/history?t=${encodeURIComponent(e.opened_at)}`} title=${i("historyMap")}><sw-icon name="history" size=${14}></sw-icon><span class="bt">${i("historyMap")}</span></a>`:d}
      </div>
      <div class="map" data-incident-map>
        ${t&&this.mapState==="ready"?n`<sw-plan-canvas .planWidth=${t.width} .planHeight=${t.height} .imageUrl=${t.imageUrl} .plan=${t.planSvg} .markers=${this.markers} .selectedId=${o}
              .highlightIds=${s} .zones=${rt(t.zones)} alwaysLabel dimEntities></sw-plan-canvas>`:n`<div class="loc">${this.mapState==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:n`<div><b>${[e.building_name,e.floor_name,e.zone].filter(Boolean).join(" · ")||"-"}</b><br />${r}</div>`}</div>`}
      </div>
    </div>`}renderCameras(e){const t=this.cams,a=this.tileCams,s=a.filter(u=>this.live.has(u.camera_id)).length,o=a.length,r=this.narrow?Math.max(1,o-1):o<=4?Math.min(2,Math.max(1,o)):3,l=this.narrow?o>1?"minmax(0, 1fr) minmax(0, .42fr)":"minmax(0, 1fr)":`repeat(${Math.max(1,Math.ceil(o/r))}, minmax(0, 1fr))`,h=a[0]?.camera_id;return n`<div class="panel fill" data-pane="cams" ?hidden-part=${this.hiddenPart("cams")}>
      <div class="hd"><h2>${i("camsTitle")}</h2>
        ${t.state==="ready"&&o?n`<span class="chip" data-look="ok" data-incident-cams-chip><span class="d"></span><span class="num">${this.narrow?i("camsPhone",{n:s,s:o-s}):i("camsLive",{n:s})}</span></span>`:d}
        <span class="sp"></span>
        ${t.state==="ready"&&h?n`<a class="lnk" href=${`#/investigate/playback?camera=${encodeURIComponent(h)}&t=${encodeURIComponent(e.opened_at)}`} data-incident-full-player><sw-icon name="play" size=${14}></sw-icon>${i("fullPlayer")}</a>`:d}
      </div>
      ${t.state==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:t.state==="forbidden"?n`<sw-state-panel state="forbidden" compact heading=${i("camsForbidden")} hint=${i("camsForbiddenHint")} data-incident-cams-forbidden></sw-state-panel>`:t.state==="error"?n`<sw-state-panel state="error" compact heading=${i("camsTitle")} hint=${t.message}></sw-state-panel>`:t.state==="hidden"?d:o?n`<div class="tiles" data-incident-tiles style=${`grid-template-columns: repeat(${r}, minmax(0, 1fr)); grid-template-rows: ${l}`}>
            ${a.map((u,w)=>{const C=this.capped.get(u.camera_id),g=this.live.has(u.camera_id)&&!this.paused&&C===void 0,M=this.narrow&&w===0&&o>1?"grid-column: 1 / -1":"";return n`<div class="tile ${w===0&&u.relation!=="floor"?"hot":""}" style=${M} data-incident-tile=${u.camera_id} data-live=${g?"true":"false"}
                role="button" tabindex="0" aria-label=${g?u.name:`${u.name} · ${i("swapLive")}`}
                @click=${()=>this.swapIn(u.camera_id)} @keydown=${P=>{(P.key==="Enter"||P.key===" ")&&(P.preventDefault(),this.swapIn(u.camera_id))}}>
                <sw-camera-tile name=${u.name} meta=${u.relation_label} cameraId=${u.camera_id} state="live" profile="sub" transport="auto" fit="cover" ?compact=${this.narrow&&w>0}
                  ?live=${_()&&g} ?snapshotOnly=${_()&&!g} poster=${_()?Re(u.camera_id,g?void 0:this.snapBust):""}
                  @player-status=${P=>this.onPlayerStatus(u.camera_id,P)}></sw-camera-tile>
                ${C!==void 0?n`<span class="capchip" data-incident-cap=${u.camera_id} title=${Me(C)}><sw-icon name="warning" size=${12}></sw-icon>${i("capFull")}</span>`:d}
              </div>`})}
          </div>`:n`<sw-state-panel icon="camera" state="empty" compact quiet heading=${i("camsNone")}></sw-state-panel>`}
    </div>`}renderDoors(){const e=this.doors,t=e.state==="ready"?e.data:null,a=t?t.doors.filter(s=>s.open).length:0;return n`<div class="panel" data-pane="doors" ?hidden-part=${this.hiddenPart("doors")}>
      <div class="hd"><h2>${i("doorsTitle")}</h2>${a?n`<span class="chip" data-look="warn"><span class="d"></span>${i("doorsOpen",{n:a})}</span>`:d}<span class="sp"></span>
        ${t?n`<span class="mut">${i("doorsWindow",{n:Math.round(t.window_s/60)})}</span>`:d}</div>
      ${e.state==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:e.state!=="ready"?n`<sw-state-panel icon="door" state=${e.state==="forbidden"?"forbidden":"error"} compact quiet heading=${i("doorsTitle")}></sw-state-panel>`:e.data.doors.length?n`<ul class="drs" data-incident-doors>${e.data.doors.slice(0,this.narrow?6:3).map(s=>{const o=s.open===null?"unk":s.open?"warn":"ok",r=s.open===null?e.data.state_visible?i("doorUnknown"):i("doorHidden"):s.open?i("doorOpen"):i("doorLocked"),l=this.who[s.entity_id];return n`<li class="dr" data-look=${o} data-door=${s.entity_id}>
              <sw-badge filled kind=${de(o)} label=${r}></sw-badge>
              <div><span class="t1">${s.name}</span><span class="t2">${[s.area_name,l].filter(Boolean).join(" · ")}</span></div>
              <span class="when num ${s.open?"":"mut"}">${s.since?this.when(s.since):""}</span>
              <a class="lnk" href=${`#/devices?entity=${encodeURIComponent(s.entity_id)}`} data-incident-to-door>${i("toDoor")}</a>
            </li>`})}</ul>`:n`<sw-state-panel icon="door" state="empty" compact quiet heading=${i("doorsNone")}></sw-state-panel>`}
    </div>`}renderInfra(){const e=this.elevators.state==="ready"?this.elevators.data:null,t=this.generators.state==="ready"?this.generators.data:null;if(!e?.length&&!t?.length)return d;const a=[...(e??[]).slice(0,2).map(s=>({id:s.id,icon:"elevator",name:s.name,sub:s.area_name??i("elevator"),look:Nt[s.state]??"ok",badge:Ae(It[s.state]??"stateUnknown")})),...(t??[]).slice(0,1).map(s=>({id:s.id,icon:"power",name:s.name,sub:s.area_name??i("generator"),look:s.availability==="online"&&!s.stale?"ok":s.availability==="offline"?"off":"warn",badge:s.availability==="online"&&!s.stale?i("genOnline"):s.availability==="offline"?i("genOffline"):i("genStale")}))];return n`<div class="panel infra" data-pane="doors" data-incident-infra ?hidden-part=${this.hiddenPart("doors")}>
      <div class="hd"><h2>${i("infraTitle")}</h2><span class="sp"></span><a class="lnk" href="#/infra/elevators">${i("infraLink")}</a></div>
      <div class="rows">${a.map(s=>n`<div class="li" data-look=${s.look} data-infra=${s.id}><span class="ico"><sw-icon name=${s.icon} size=${16}></sw-icon></span>
        <div class="grow"><div class="t1">${s.name}</div><div class="t2">${s.sub}</div></div><sw-badge filled kind=${de(s.look)} label=${s.badge}></sw-badge></div>`)}</div>
    </div>`}stepText(e){const t=e.actor||i("system");switch(e.kind){case"opened":return{t1:e.text||i("stepOpened"),t2:i("stepOpenedBy",{src:this.detail?.source_label??"",who:t}),look:"alarm"};case"notified":return{t1:i("stepNotified",{n:e.recipients?.length??Number(e.text??0)}),t2:(e.recipients??[]).join(", "),look:"acc"};case"acked":return{t1:i("stepAcked",{who:t}),t2:e.text==="first"?i("stepAckedFirst"):"",look:"ok"};case"door_open":return{t1:e.actor?i("stepDoorOpenBy",{who:e.actor}):i("stepDoorOpen"),t2:[e.text,e.unconfirmed?i("stepDoorUnconfirmed"):""].filter(Boolean).join(" · "),look:"warn"};case"note":return{t1:i("stepNote",{who:t}),t2:e.text?`"${e.text}"`:"",look:"acc"};case"event_added":return{t1:i("stepAdded"),t2:e.text??"",look:"warn"};case"closed":return{t1:i("stepClosed",{who:t}),t2:[e.classification?i(F[e.classification]):"",e.text??""].filter(Boolean).join(" · "),look:"off"};case"assigned":return{t1:i("stepAssigned",{name:e.text??"",who:t}),t2:"",look:"acc"};case"unassigned":return{t1:i("stepUnassigned",{who:t}),t2:e.text??"",look:"unk"};case"step_done":return{t1:i("stepDone",{who:t}),t2:e.text??"",look:"ok"};case"step_undone":return{t1:i("stepUndone",{who:t}),t2:e.text??"",look:"warn"};case"procedure_set":return{t1:i("stepProcSet",{who:t}),t2:[e.text??"",e.reason?`"${e.reason}"`:""].filter(Boolean).join(" · "),look:"acc"};case"type_raised":return{t1:i("stepTypeRaised",{who:t}),t2:e.text??"",look:"alarm"};default:return{t1:e.text??"",t2:"",look:"unk"}}}renderChain(e){const t=this.narrow?9:8;return n`<div class="panel fill" data-pane="chain" ?hidden-part=${this.hiddenPart("chain")}>
      <div class="hd"><h2>${i("chainTitle")}</h2>${e.pending.length?n`<span class="chip" data-look="warn"><span class="d"></span>${i("chainWaiting",{n:e.pending.length})}</span>`:d}<span class="sp"></span>
        ${e.can_audit?n`<a class="lnk" href=${`#/system/audit?resource_id=${encodeURIComponent(e.id)}`} data-incident-audit>${i("audit")}</a>`:d}</div>
      ${this.chainList(e,t)}
      ${e.status==="open"&&e.can_ack?n`<div class="chainfoot"><sw-button size="sm" variant="ghost" icon="edit" data-incident-note @click=${()=>this.sheet="note"}>${i("addNote")}</sw-button></div>`:d}
    </div>`}chainList(e,t){const a=e.steps.slice(-t);return n`<ol class="chain" data-incident-chain>
        ${a.map(s=>{const o=this.stepText(s);return n`<li class="step" data-look=${o.look} data-step=${s.kind}><span class="dot"></span><div><div class="t1">${o.t1}</div>${o.t2?n`<div class="t2">${o.t2}</div>`:d}</div><span class="w num">${this.when(s.at)}</span></li>`})}
        ${e.pending.length&&e.status==="open"?n`<li class="step wait" data-step="waiting"><span class="dot"></span><div><div class="t1">${i("stepWaiting")}</div><div class="t2">${e.pending.join(" · ")}</div></div><span class="w">-</span></li>`:d}
      </ol>`}renderHandling(e){const t=e.procedure??null,a=e.status==="open",s=this.handView,o=t?.required_open??0,r=this.narrow?7:6,l=this.phone&&s==="proc"&&a&&e.can_ack;return n`<div class="panel fill" data-pane="chain" data-incident-handling=${s} ?hidden-part=${this.hiddenPart("chain")}>
      <div class="hd">
        <h2>${s==="proc"?t?.name||i("viewProc"):i("chainTitle")}</h2>
        ${s==="proc"&&t&&a?n`<span class="chip" data-look=${o?"warn":"ok"} data-incident-required-left=${o}><span class="d"></span>${o?S("procLeft",o):i("procAllDone")}</span>`:d}
        ${s==="chain"&&e.pending.length?n`<span class="chip" data-look="warn"><span class="d"></span>${i("chainWaiting",{n:e.pending.length})}</span>`:d}
        <span class="sp"></span>
        <sw-segmented size="sm" label=${i("viewAria")} value=${s} data-incident-view
          @change=${h=>this.handView=h.detail.value}
          .options=${[{value:"proc",label:i("viewProc"),count:t?`${t.done}/${t.total}`:"",attrs:{"data-view":"proc"}},{value:"chain",label:i("viewChain"),count:e.steps.length,attrs:{"data-view":"chain"}}]}></sw-segmented>
        ${l?n`<span class="hdacts">
            <sw-button size="sm" variant="ghost" iconOnly icon="edit" label=${i("addNote")} data-incident-note @click=${()=>this.sheet="note"}></sw-button>
            <sw-button size="sm" variant="ghost" iconOnly icon="list" label=${i("procChange")} data-incident-change-procedure @click=${()=>this.openChangeProcedure()}></sw-button>
          </span>`:d}
      </div>
      ${s==="proc"?n`<incident-procedure .detail=${e} @incident-handled=${h=>this.onHandled(h)}></incident-procedure>`:this.chainList(e,r)}
      ${a&&e.can_ack&&!l?n`<div class="chainfoot">
          <sw-button size="sm" variant="ghost" icon="edit" data-incident-note @click=${()=>this.sheet="note"}>${i("addNote")}</sw-button>
          ${s==="proc"?n`<sw-button size="sm" variant="ghost" icon="list" data-incident-change-procedure @click=${()=>this.openChangeProcedure()}>${i("procChange")}</sw-button>`:d}
          <span class="sp"></span>
          ${s==="chain"&&e.can_audit?n`<a class="lnk" href=${`#/system/audit?resource_id=${encodeURIComponent(e.id)}`} data-incident-audit>${i("audit")}</a>`:d}
        </div>`:d}
    </div>`}openChangeProcedure(){this.renderRoot.querySelector("incident-procedure")?.openChange()}renderCloseForm(){const e=this.detail,t=!!e?.procedures_on,a=t?e?.procedure?.required_open??0:0,s=this.closeProblem;return n`<div class="form"><p>${i("closeConfirm")}</p>
      ${t?n`<sw-chip-choice label=${i("clsLabel")} value=${this.closeCls} data-incident-classification-pick
          .options=${Je.map(o=>({value:o,label:i(F[o]),attrs:{"data-cls":o}}))}
          @change=${o=>this.closeCls=o.detail.value}></sw-chip-choice>`:d}
      <label>${t?i("closeReason"):i("closeNote")}<textarea maxlength="500" .value=${this.closeNoteText} placeholder=${t?i("closeReasonPh"):""} data-incident-close-note
        @input=${o=>this.closeNoteText=o.target.value}></textarea></label>
      ${a?n`<div class="override" data-incident-override>
          <b><sw-icon name="warning" size=${14}></sw-icon>${S("closeOpenReq",a)}</b>
          <label>${i("closeOverride")}<textarea maxlength="300" .value=${this.closeOverride} placeholder=${i("closeOverridePh")} data-incident-override-text
            @input=${o=>this.closeOverride=o.target.value}></textarea></label>
        </div>`:d}
      <div class="acts">${s&&(this.closeCls||this.closeNoteText)?n`<span class="mut need">${s}</span>`:d}
        <sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button>
        <sw-button variant="danger" data-incident-close-confirm ?disabled=${this.busy||!!s} @click=${()=>void this.doClose()}>${i("closeDo")}</sw-button></div></div>`}renderSheets(){const e=this.detail;return n`
      <sw-sheet ?open=${this.sheet==="settings"} heading=${i("sTitle")} data-incident-settings-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="settings"?n`<incident-settings-form sheet @close=${()=>this.sheet=null} @saved=${()=>{this.sheet=null,this.flash(i("saved")),this.reload(!0)}}></incident-settings-form>`:d}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="close"} narrow heading=${i("close")} data-incident-close-sheet @close=${()=>this.sheet=null}>
        ${this.renderCloseForm()}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="note"} narrow heading=${i("addNote")} @close=${()=>this.sheet=null}>
        <div class="form"><label>${i("addNote")}<textarea maxlength="500" placeholder=${i("notePlaceholder")} .value=${this.noteText} data-incident-note-text @input=${t=>this.noteText=t.target.value}></textarea></label>
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button><sw-button variant="primary" data-incident-note-save ?disabled=${this.busy||!this.noteText.trim()} @click=${()=>void this.doNote()}>${i("noteSave")}</sw-button></div></div>
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="manual"} narrow heading=${i("openManualTitle")} data-incident-manual-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          <label>${i("manualFloor")}<select data-incident-manual-floor .value=${this.manualFloor} @change=${t=>this.manualFloor=t.target.value}>
            ${this.manualFloors.map(t=>n`<option value=${t.id} ?selected=${t.id===this.manualFloor}>${t.label}</option>`)}</select></label>
          <label>${i("manualTitle")}<input maxlength="120" placeholder=${i("manualDefault")} .value=${this.manualTitle} @input=${t=>this.manualTitle=t.target.value} /></label>
          ${this.list?.settings["incident.procedures.enabled"]?n`<sw-field label=${i("manualType")}><select data-incident-manual-type .value=${this.manualType}
              @change=${t=>this.manualType=t.target.value}>
              <option value="" ?selected=${!this.manualType}>${i("ptGeneral")}</option>
              ${et.filter(t=>t!=="general").map(t=>n`<option value=${t} ?selected=${t===this.manualType}>${i(tt[t])}</option>`)}</select></sw-field>`:d}
          <p>${i("physicalNote")}</p>
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${i("cancel")}</sw-button><sw-button variant="primary" data-incident-manual-open ?disabled=${this.busy||!this.manualFloor} @click=${()=>void this.doManual()}>${i("manualOpen")}</sw-button></div>
        </div>
      </sw-sheet>
      ${e?n`<sw-case-picker .item=${this.casePick} subheading=${`${i("pageTitle")} · ${e.title}`} @close=${()=>this.casePick=null}></sw-case-picker>`:d}`}};f.styles=[L`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; color: var(--sw-text); font-family: var(--sw-font); }
    [data-look='ok'] { --c: var(--sw-success); --c-text: var(--sw-success-text); --c-soft: var(--sw-success-soft); }
    [data-look='warn'] { --c: var(--sw-warning); --c-text: var(--sw-warning-text); --c-soft: var(--sw-warning-soft); }
    [data-look='alarm'] { --c: var(--sw-danger); --c-text: var(--sw-danger-text); --c-soft: var(--sw-danger-soft); }
    [data-look='off'] { --c: var(--sw-offline); --c-text: var(--sw-offline-text); --c-soft: var(--sw-offline-soft); }
    [data-look='unk'] { --c: var(--sw-unknown); --c-text: var(--sw-unknown-text); --c-soft: var(--sw-unknown-soft); }
    [data-look='acc'] { --c: var(--sw-accent); --c-text: var(--sw-accent-text); --c-soft: var(--sw-accent-soft); }
    .num { direction: ltr; unicode-bidi: isolate; font-variant-numeric: tabular-nums; }
    .screen { flex: 1; min-block-size: 0; display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
    div.screen { padding: 12px var(--sw-page-pad) 14px; }
    .acts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .clock { display: inline-flex; align-items: center; gap: 6px; border-radius: var(--sw-r-pill); padding: 4px 12px; background: var(--sw-surface-3); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-md); }
    .clock sw-icon { color: var(--sw-text-3); }
    /* AUDIT30-G-VIDEO (FIXES G5): the frame is sw-page (title, subtitle, actions as on every operator screen); the board under it keeps
       the height the shell gives (no page scroll, owner rule 2026-10-24) */
    sw-page.screen { flex: 1; min-block-size: 0; block-size: 100%; }
    sw-badge { flex: none; }
    .eyebrow { display: flex; align-items: center; gap: 8px; margin-block-end: 6px; }
    .eyebrow .clock { display: none; }
    .chip { display: inline-flex; align-items: center; gap: 5px; border-radius: var(--sw-r-pill); padding: 2px 9px; line-height: 1.5; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-medium); background: var(--sw-surface-2); color: var(--sw-text-2); white-space: nowrap; }
    .chip[data-look] { background: var(--c-soft); color: var(--c-text); }
    .chip .d { inline-size: 7px; block-size: 7px; border-radius: 50%; background: var(--c, var(--sw-text-3)); }
    .mut { color: var(--sw-text-3); font-size: var(--sw-fs-sm); }
    a.lnk { color: var(--sw-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); text-decoration: none; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px; }
    @media (hover: hover) and (pointer: fine) { a.lnk:hover { text-decoration: underline; } }
    .panel { background: var(--sw-surface); border: 1px solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight); min-inline-size: 0; min-block-size: 0; display: flex; flex-direction: column; overflow: hidden; }
    .panel .hd { display: flex; align-items: center; gap: 8px; padding: 11px 16px 8px; flex-wrap: wrap; flex: none; }
    /* R5-INVESTIGATE-297: a panel title is a title (17 px / 800); the panels carry the hero shadow */
    .panel .hd h2 { margin: 0; font-size: var(--sw-fs-xl); font-weight: 800; letter-spacing: -0.02em; color: var(--sw-heading); }
    .panel .hd .sp { flex: 1; }
    .panel > sw-state-panel { flex: 1; min-block-size: 0; }
    .board { flex: 1; min-block-size: 0; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, .85fr); gap: 14px; }
    .col { display: flex; flex-direction: column; gap: 14px; min-block-size: 0; min-inline-size: 0; }
    .col > .fill { flex: 1; min-block-size: 0; }
    .map { position: relative; flex: 1; min-block-size: 0; margin: 0 16px 14px; border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface-2); overflow: hidden; direction: ltr; }
    .map sw-plan-canvas { position: absolute; inset: 0; }
    .map .loc { position: absolute; inset: 0; display: grid; place-items: center; direction: rtl; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; padding: 12px; }
    .tiles { flex: 1; min-block-size: 0; display: grid; gap: 10px; padding: 0 16px 14px; }
    .tile { position: relative; min-block-size: 0; min-inline-size: 0; border-radius: var(--sw-r-md); overflow: hidden; background: var(--sw-video-bg); cursor: pointer; }
    .tile.hot { box-shadow: 0 0 0 2px var(--sw-danger); }
    .tile sw-camera-tile { position: absolute; inset: 0; block-size: 100%; inline-size: 100%; }
    .tile .rel { position: absolute; inset-block-start: 8px; inset-inline-end: 8px; padding: 2px 8px; border-radius: var(--sw-r-pill); background: var(--sw-video-scrim); color: var(--sw-on-video); font-size: var(--sw-fs-2xs); pointer-events: none; z-index: 1; }
    .capchip { position: absolute; inset-block-start: 8px; inset-inline-end: 8px; z-index: 1; display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: var(--sw-r-pill); background: var(--sw-warning); color: var(--sw-on-lit); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); pointer-events: none; }
    .drs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
    .drs { gap: 6px; padding: 0 12px 12px; }
    .dr { display: grid; grid-template-columns: 62px minmax(0, 1fr) auto auto; align-items: center; gap: 10px; min-block-size: 44px; padding: 6px 10px; border-radius: var(--sw-r-sm); background: var(--c-soft, var(--sw-surface-2)); }
    .dr .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-md); line-height: 1.3; overflow-wrap: anywhere; }
    .dr .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); line-height: 1.3; }
    .dr .when { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .rows { display: flex; flex-direction: column; gap: 5px; padding: 0 16px 12px; }
    .li { display: flex; gap: 10px; align-items: center; min-block-size: 44px; padding: 5px 10px; border: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-2); min-inline-size: 0; }
    .li .grow { flex: 1; min-inline-size: 0; }
    .li .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-md); line-height: 1.3; }
    .li .t2 { font-size: var(--sw-fs-xs); color: var(--sw-text-3); line-height: 1.3; }
    .li .ico { display: grid; place-items: center; inline-size: 34px; block-size: 34px; border-radius: 50%; background: var(--c-soft, var(--sw-surface-3)); color: var(--c-text, var(--sw-text-2)); flex: none; }
    .chain { list-style: none; margin: 0; padding: 2px 16px 12px; display: flex; flex-direction: column; flex: 1; min-block-size: 0; }
    .step { position: relative; display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; column-gap: 10px; padding-block-end: 8px; }
    .step::before { content: ''; position: absolute; inset-inline-start: 6px; inset-block: 16px -2px; inline-size: 2px; background: var(--sw-border-strong); }
    .step:last-child { padding-block-end: 0; }
    .step:last-child::before { display: none; }
    .step .dot { position: relative; z-index: 1; inline-size: 14px; block-size: 14px; margin-block-start: 3px; border-radius: 50%; background: var(--c, var(--sw-accent)); box-shadow: 0 0 0 3px var(--sw-surface); }
    .step.wait .dot { background: var(--sw-surface); box-shadow: 0 0 0 2px var(--sw-border-strong), 0 0 0 5px var(--sw-surface); }
    .step .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-md); line-height: 1.35; overflow-wrap: anywhere; }
    .step .t2 { font-size: var(--sw-fs-xs); color: var(--sw-text-2); line-height: 1.35; overflow-wrap: anywhere; }
    .step .w { font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; padding-block-start: 2px; }
    .step.wait .t1 { color: var(--sw-text-3); font-weight: var(--sw-fw-medium); }
    .chainfoot { flex: none; display: flex; align-items: center; gap: 8px; padding: 0 16px 12px; }
    .chainfoot .sp, .form .acts .need { flex: 1; }
    /* ALARM-PROCEDURE-2660: the procedure panel fills the rail like the chain; the close sheet's "required steps open" box */
    .panel > incident-procedure { flex: 1; min-block-size: 0; }
    .panel .hd sw-segmented { flex: none; }
    .panel .hd .hdacts { flex: none; display: inline-flex; gap: var(--sw-s-1); }
    .override { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .override b { display: inline-flex; align-items: center; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); }
    .override label { color: var(--sw-warning-text); }
    .ptabs { display: none; }
    .only-phone { display: none; }
    /* CR-CMP2-TABLES-2450 (owner N10): the recent incidents are the shared table (its rows answer the pointer and the keyboard);
       the list panel's header band, the investigation lists' taller rows and reading size (R5-INVESTIGATE-297 size hooks) */
    sw-table[data-incidents-table] { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: 12px 14px; --sw-table-fs: var(--sw-fs-md); }
    .cards .c, .dr, .li { transition: transform var(--sw-t-press) var(--sw-ease-out); }
    .cards .c:active { transform: scale(var(--sw-press-scale)); }
    .cards { display: none; gap: 8px; padding: 0 12px 12px; }
    .cards .c { border: 0; border-radius: var(--sw-r-sm); padding: 10px 12px; min-block-size: 56px; display: grid; gap: 2px; background: var(--sw-surface-2); cursor: pointer; text-align: start; font: inherit; color: inherit; }
    .cards .c .r1 { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .cards .c .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; }
    .listwrap { flex: 1; min-block-size: 0; }
    /* ALARM-STATS-2670: with the views on, the closed rows are as high as the queue's (as many on a page, nothing scrolls) */
    .listwrap[data-list-view] sw-table[data-incidents-table] { --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-3); }
    .listwrap[data-list-view] .cards .c .t1, .listwrap[data-list-view] .cards .c .mut { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* a one-line card text is cut inside the card: neither the list's column nor the card's own grows to the line's full width */
    .listwrap[data-list-view] .cards, .listwrap[data-list-view] .cards .c { grid-template-columns: minmax(0, 1fr); }
    .acts[hidden] { display: none; }
    .listwrap > sw-pager.foot { margin: auto var(--sw-s-3) var(--sw-s-2); align-self: flex-end; }
    /* PAGING-SETTING-2439: the long lists scroll - every closed incident, the list scrolls inside the panel, the page does not */
    :host([data-long-lists='scroll']) .listwrap[data-list-view='closed'] sw-table[data-incidents-table],
    :host([data-long-lists='scroll']) .listwrap[data-list-view='closed'] .cards { flex: 0 1 auto; min-block-size: 0; overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain; }
    .toast { position: fixed; inset-block-end: 20px; inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw; background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: 8px 16px; z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2); }
    .form { display: grid; gap: 10px; }
    .form label { display: grid; gap: 4px; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .form input, .form select, .form textarea { font: inherit; font-size: var(--sw-fs-md); background: var(--sw-surface); color: var(--sw-text); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); padding: 6px 10px; min-block-size: 36px; }
    .form textarea { min-block-size: 72px; resize: none; }
    .form .acts { display: flex; gap: 8px; justify-content: flex-end; }
    .form p { margin: 0; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    /* a small laptop: the plan header keeps icons only (the legend is in the plan) */
    @media (min-width: 1200px) and (max-width: 1299px) { .panel .hd .bt { display: none; } }
    @media (min-height: 900px) and (min-width: 1200px) { .step { padding-block-end: 20px; } .step .t1 { font-size: var(--sw-fs-md); } .step .t2, .step .w { font-size: var(--sw-fs-sm); } }
    /* tablet and phone: ONE part of the board at a time (cameras first); the head and its actions stay */
    @media (max-width: 1199px) {
      div.screen { padding: 10px 20px 12px; }
      .board { display: flex; flex-direction: column; gap: 10px; }
      .col { display: contents; }
      .board .panel { flex: 1; min-block-size: 0; }
      .board .panel.infra { flex: none; }
      .board .panel[hidden-part] { display: none; }
      .ptabs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 3px; padding: 3px; background: var(--sw-surface-3); border-radius: var(--sw-r-md); flex: none; }
      .ptabs button { font: inherit; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); border: 0; background: transparent; color: var(--sw-text-2); border-radius: var(--sw-r-sm); min-block-size: 36px; padding: 0 4px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 4px; white-space: nowrap; }
      .ptabs button[aria-pressed='true'] { background: var(--sw-seg-key, var(--sw-surface)); color: var(--sw-seg-key-ink, var(--sw-accent-text)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
      .ptabs .n { font-size: var(--sw-fs-2xs); border-radius: var(--sw-r-pill); padding: 0 6px; background: var(--sw-surface-3); color: var(--sw-text-2); }
      .ptabs .n[data-look] { background: var(--c); color: var(--sw-text-inverse); }
      .tiles { gap: 8px; padding: 0 12px 12px; }
      .only-desk { display: none !important; }
      .only-phone { display: inline; }
    }
    @media (max-width: 767px) {
      div.screen { padding: 8px 12px 8px; gap: 8px; }
      .acts { gap: 6px; }
      /* the phone keeps the old header height: the clock rides beside the status (not a row of its own), sw-page's padding and
         gaps one step denser (the board below must not overflow, layout-incidents) */
      sw-page.screen { padding: 8px 12px 8px; gap: 8px; }
      .eyebrow { margin-block-end: 4px; }
      .eyebrow .clock { display: inline-flex; }
      /* the door rows one step denser on a phone (still 44 px targets): with the filled sw-badge a row is two lines plus its padding and
         three of them overflowed the doors part by 9 px at 390x844 (layout-incidents) */
      .drs { gap: 4px; }
      .dr { padding-block: 3px; }
      sw-page[data-incident] .acts > .clock { display: none; }
      .meta { flex-wrap: nowrap; gap: 6px; }
      .clock { padding: 3px 8px; font-size: var(--sw-fs-sm); }
      .map { margin: 0 12px 12px; }
      .panel .hd { padding: 10px 12px 6px; }
      .dr { padding-inline: 10px; grid-template-columns: 56px minmax(0, 1fr) auto; }
      .dr .when { display: none; }
      .chain, .rows { padding-inline: 12px; }
      sw-table[data-incidents-table] { display: none; }
      .cards { display: grid; }
      .hd .note { display: none; }
      .ptabs button { min-block-size: 44px; }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  `];m([O()],f.prototype,"incidentId",2);m([c()],f.prototype,"pane",2);m([c()],f.prototype,"narrow",2);m([c()],f.prototype,"phone",2);m([c()],f.prototype,"now",2);m([c()],f.prototype,"pageError",2);m([c()],f.prototype,"detail",2);m([c()],f.prototype,"list",2);m([O()],f.prototype,"view",2);m([c()],f.prototype,"closedPage",2);m([c()],f.prototype,"winH",2);m([c()],f.prototype,"bundle",2);m([c()],f.prototype,"mapState",2);m([c()],f.prototype,"cams",2);m([c()],f.prototype,"doors",2);m([c()],f.prototype,"who",2);m([c()],f.prototype,"elevators",2);m([c()],f.prototype,"generators",2);m([c()],f.prototype,"live",2);m([c()],f.prototype,"paused",2);m([c()],f.prototype,"capped",2);m([c()],f.prototype,"snapBust",2);m([c()],f.prototype,"sheet",2);m([c()],f.prototype,"casePick",2);m([c()],f.prototype,"busy",2);m([c()],f.prototype,"closeNoteText",2);m([c()],f.prototype,"noteText",2);m([c()],f.prototype,"manualFloors",2);m([c()],f.prototype,"manualFloor",2);m([c()],f.prototype,"manualTitle",2);m([c()],f.prototype,"handView",2);m([c()],f.prototype,"closeCls",2);m([c()],f.prototype,"closeOverride",2);m([c()],f.prototype,"manualType",2);f=m([H("investigate-incidents")],f);function ns(e){return e&&(!_()||Ie("events.ack")&&Ne("#/investigate/incidents"))}export{f as InvestigateIncidents,ns as mayOpenFromEvent};
