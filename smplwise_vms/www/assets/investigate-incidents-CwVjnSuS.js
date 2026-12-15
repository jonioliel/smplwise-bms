import{kY as R,kZ as M,n as L,E as B,o as d,a as U,z as g,c as z,A as r,b as n,m as j,K as $,g as C,k_ as W,k$ as V,q as H,b0 as K,aR as G,hS as Q,l0 as Y,ae as k,kx as X,l1 as A,a9 as J,cW as Z,M as ee,fs as te,ft as se,s as ae,l2 as ie,h$ as ne,al as oe}from"./index-CzpXd5GZ.js";import"./sw-case-picker-CEbR2E1Y.js";import"./sw-table-BwPSteE7.js";import"./sw-plan-canvas-B2djIYdR.js";import{t as O,p as re,P as q}from"./procedure-logic-Bzdvlfa5.js";import{t as le,a as de,i as s,b as ce,l as pe,s as he,C as E,c as T,D as ue,d as we,g as me,e as fe,f as ve,h as ge,j as be,n as $e,o as ye,k as I,m as xe,I as ke,P as _e}from"./incidents-AUuucqWa.js";import"./sw-chip-choice-C93sPF7X.js";import{z as ze}from"./shared-space-BA1J-bmM.js";import{g as Ce}from"./access-events-9_zHxacX.js";import{t as y}from"./investigate-BolZhyAD.js";import{T as Te}from"./toast-controller-BPX0Tkjm.js";import"./sw-logo-art-PLtEZJxU.js";import"./cases-uDs2hPuk.js";import"./map-BaZ0jOJr.js";import"./candidates-D9vtbMD8.js";import"./live-B87NEJ9W.js";import"./zones-Dcv_8nK-.js";var Se=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,v=(e,t,i,a)=>{for(var o=a>1?void 0:a?Pe(t,i):t,p=e.length-1,l;p>=0;p--)(l=e[p])&&(o=(a?l(t,i,o):l(o))||o);return a&&o&&Se(t,i,o),o};const N=8,Ee=300,Me=250,Oe=".pnote p, .t1, .t2, .req, a.call .cn, a.call .num, .pager .pg, .pager .else";let f=class extends U{constructor(){super(...arguments),this.detail=null,this.pending=new Set,this.sheet=null,this.people=null,this.peopleError="",this.filter="",this.templates=null,this.templatesError="",this.pick="",this.procQuery="",this.procPageAt=0,this.reason="",this.busy=!1,this.stepId="",this.forceOpen=0,this.start=0,this.fit=8,this.phase=1,this.density=0,this.noteClamped=!1,this.back=[],this.procId="",this.layoutKey="",this.ro=null,this.listRo=null,this.observed=new Set,this.size="",this.listH=-1,this.token=0,this.focusAfter=null,this.seen=!1,this.holdUntil=0,this.lateFonts=!1}connectedCallback(){if(super.connectedCallback(),!(typeof ResizeObserver>"u")){this.ro=new ResizeObserver(()=>{const e=this.getBoundingClientRect(),t=`${Math.round(e.width)}x${Math.round(e.height)}`;t!==this.size&&(this.size=t,this.queueMeasure())}),this.ro.observe(this),this.listRo=new ResizeObserver(()=>{const e=this.listEl();!e||this.phase||(Math.abs(e.clientHeight-this.listH)>=.5||f.lastRowCut(e))&&this.queueMeasure()});for(const e of this.observed)this.listRo.observe(e)}}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null,this.listRo?.disconnect(),this.listRo=null}willUpdate(e){if(!e.has("detail"))return;const t=this.detail?.procedure??null,i=t?.steps.length??0;((t?.id??"")!==this.procId||this.start>=i)&&(this.procId=t?.id??"",this.start=0,this.back=[]);const a=JSON.stringify([t?.id,t?.note,this.detail?.status,this.detail?.can_ack,t?.steps.map(o=>[o.id,o.text,o.done,o.done_by,o.done_at,o.required,o.hint,o.contact])]);a!==this.layoutKey&&(this.layoutKey=a,this.queueMeasure())}updated(){this.dataset.density!==String(this.density)&&(this.dataset.density=String(this.density));const e=this.renderRoot.querySelector(".pnote p");if(e){const a=e.scrollHeight>e.clientHeight+1;a!==this.noteClamped&&(this.noteClamped=a)}const t=this.listEl(),i=new Set(t?[t,...t.querySelectorAll(".it")]:[]);for(const a of this.observed)i.has(a)||this.listRo?.unobserve(a);for(const a of i)this.observed.has(a)||this.listRo?.observe(a);this.observed=i}listEl(){return this.renderRoot?.querySelector(".list")??null}queueMeasure(){this.phase=1;const e=++this.token;this.measure(e)}async settle(){for(let e=0;e<4;e+=1){await this.updateComplete;const t=[],i=a=>{for(const o of a.querySelectorAll("*"))o instanceof W&&o.isUpdatePending&&t.push(o),o.shadowRoot&&i(o.shadowRoot)};if(i(this.renderRoot),!t.length&&!this.isUpdatePending)return;await Promise.all(t.map(a=>a.updateComplete))}}async fontsFor(e){const t=()=>!V(this.renderRoot.querySelectorAll(Oe));if(!t())return!0;const i=document.fonts.ready;if(!this.seen){this.holdUntil||=performance.now()+Me;const a=this.holdUntil-performance.now();if(a>0&&await Promise.race([i,new Promise(o=>setTimeout(o,a))]),e!==this.token)return!1}return t()&&!this.lateFonts&&(this.lateFonts=!0,i.then(()=>{this.lateFonts=!1,this.isConnected&&this.queueMeasure()})),!0}async measure(e){let t=!1;for(const i of[0,1,2]){if(this.density=i,this.phase=1,await this.settle(),e!==this.token)return;const a=this.listEl(),o=(this.detail?.procedure?.steps.length??0)-this.start;if(!a||o<=0){this.fit=Math.max(o,1),t=!0;break}if(!a.getClientRects().length){this.fit=o;return}if(!await this.fontsFor(e))return;const p=this.renderRoot.querySelector(".pager"),l=f.fitting(a,p?p.getBoundingClientRect().height:0),c=i===2&&!!this.detail?.procedure?.note;if(this.start===0&&!c&&l.without>=o){this.fit=o,t=!0;break}if(l.with>=1){this.fit=Math.min(l.with,o),t=!0;break}}t||(this.fit=1),this.phase=0,this.seen=!0;for(let i=0;i<16;i+=1){if(await this.settle(),e!==this.token)return;const a=this.listEl();if(!a||!f.lastRowCut(a))break;if(this.fit>1)this.fit-=1;else if(this.density<2)this.density=this.density===0?1:2;else break}this.listH=this.listEl()?.clientHeight??-1,this.restoreFocus()}static fitting(e,t){const a=e.getBoundingClientRect().bottom-(parseFloat(getComputedStyle(e).paddingBottom)||0)+.5;let o=0,p=0,l=!1;for(const c of e.querySelectorAll(".it")){const h=c.getBoundingClientRect().bottom;if(!l&&h<=a?o+=1:l=!0,h<=a+t)p+=1;else break}return{with:o,without:p}}static lastRowCut(e){const t=e.querySelectorAll(".it"),i=t[t.length-1];if(!i)return!1;const a=e.getBoundingClientRect();return a.height?i.getBoundingClientRect().bottom>a.bottom-(parseFloat(getComputedStyle(e).paddingBottom)||0)+.5:!1}restoreFocus(){const e=this.focusAfter;if(this.focusAfter=null,!e)return;const t=this.renderRoot.querySelector(`[data-checklist-${e}]`);((t&&!t.hasAttribute("disabled")?t:this.renderRoot.querySelector(`[data-checklist-${e==="next"?"prev":"next"}]`))?.shadowRoot?.querySelector("button")??null)?.focus()}get canAct(){return!!this.detail&&this.detail.status==="open"&&this.detail.can_ack}emit(e){this.dispatchEvent(new CustomEvent("incident-handled",{detail:e,bubbles:!0,composed:!0}))}async run(e,t){try{const i=await e();return this.emit({handling:i,message:i.changed?t:void 0}),!0}catch(i){return this.emit({message:g(i)}),!1}}async tick(e,t){const i=this.detail;if(!i||!this.canAct||this.pending.has(e.id))return!1;this.pending=new Set([...this.pending,e.id]);const a=await this.run(()=>le(i.id,e.id,t)),o=new Set(this.pending);return o.delete(e.id),this.pending=o,a}async assignTo(e){const t=this.detail;if(!t||this.busy)return;this.busy=!0;const i=await this.run(()=>de(t.id,e),s("assignDone"));this.busy=!1,i&&(this.sheet=null)}async openAssign(){if(this.detail){this.sheet="assign",this.filter="",this.people=null,this.peopleError="";try{this.people=(await ce(this.detail.id)).assignees}catch(e){this.peopleError=g(e)}}}async openProcedures(){if(this.detail){this.sheet="procedure",this.pick=this.detail.procedure?.id??"",this.procQuery="",this.procPageAt=0,this.reason="",this.forceOpen=0,this.templates=null,this.templatesError="";try{this.templates=(await pe()).procedures.filter(e=>e.active)}catch(e){this.templatesError=g(e)}}}get openRequired(){return Math.max(this.detail?.procedure?.required_open??0,this.forceOpen)}get reasonNeeded(){return this.openRequired>0}async changeProcedure(){const e=this.detail;if(!(!e||!this.pick||this.busy||this.reasonNeeded&&!this.reason.trim())){this.busy=!0;try{const t=await he(e.id,this.pick,this.reasonNeeded?this.reason:void 0);this.emit({handling:t,message:t.changed?s("procChangeDone"):void 0}),this.sheet=null}catch(t){const i=t instanceof z&&t.code==="procedure_incomplete"?t.body.details?.open_steps:void 0;Array.isArray(i)&&i.length&&(this.forceOpen=i.length),this.emit({message:g(t)})}finally{this.busy=!1}}}openChange(){this.openProcedures()}openStep(e){this.stepId=e,this.sheet="step"}page(e){const t=this.detail?.procedure?.steps.length??0;if(e>0&&this.start+this.fit<t)this.back.push(this.start),this.start+=this.fit;else if(e<0&&this.start>0)this.start=this.back.pop()??0;else return;this.focusAfter=e>0?"next":"prev",this.queueMeasure()}render(){const e=this.detail;if(!e)return r;const t=e.procedure??null;return n`${this.renderWho(e)}${e.classification?n`<div class="cls" data-incident-classification=${e.classification}>${s("clsLabel")}: <b>${s(E[e.classification])}</b>
        ${e.override_reason?n`<span>· ${e.override_reason}</span>`:r}</div>`:r}
      ${t?.note&&this.density<2?n`<div class="pnote" data-incident-procedure-note data-density=${this.density}><sw-icon name="info" size=${14}></sw-icon>
          <p aria-label=${s("procNoteLabel")}>${t.note}</p>
          ${this.noteClamped?n`<button type="button" class="more" data-procedure-note-toggle aria-haspopup="dialog"
              @click=${()=>this.sheet="note"}>${s("procNoteMore")}</button>`:n`<span></span>`}</div>`:r}
      ${t?this.renderList(t.steps):n`<sw-state-panel icon="list" state="empty" compact quiet heading=${s("procNone")} hint=${this.canAct?s("procNoneHint"):""} data-incident-no-procedure
            actionLabel=${this.canAct?s("procPick"):""} @action=${()=>void this.openProcedures()}></sw-state-panel>`}
      ${this.renderSheets()}`}renderList(e){const t=e.length,i=Math.min(t,this.start+this.fit),a=this.phase?e.slice(this.start):e.slice(this.start,i),o=this.detail?.procedure?.note??"",p=this.phase?!0:this.start>0||i<t||this.density===2&&!!o,l=this.phase===1&&!this.seen&&!!this.ro,c=e.filter((h,b)=>h.required&&!h.done&&(b<this.start||b>=i)).length;return n`<ol class="list" start=${this.start+1} data-incident-checklist=${this.detail?.procedure?.id??""} data-density=${this.density}
        data-measuring=${this.phase?"true":"false"} ?data-held=${l}>${a.map(h=>this.renderStep(h))}</ol>
      ${p?n`<div class="pager" data-checklist-pager ?data-held=${l}>
          <sw-button size="sm" variant="ghost" iconOnly icon="chevronBack" label=${s("procPrev")} data-checklist-prev ?disabled=${this.start===0} @click=${()=>this.page(-1)}></sw-button>
          <span class="pg" aria-live="polite" data-checklist-range=${`${this.start+1}-${i}/${t}`}>${s("procPage",{from:this.start+1,to:i,n:t})}</span>
          ${c?n`<span class="else" data-required-elsewhere=${c}>${T("procReqElsewhere",c)}</span>`:r}
          <span class="sp"></span>
          ${o&&this.density===2?n`<sw-button size="sm" variant="ghost" iconOnly icon="info" label=${s("procNoteLabel")} aria-haspopup="dialog" data-procedure-note-open
              @click=${()=>this.sheet="note"}></sw-button>`:r}
          <sw-button size="sm" variant="ghost" iconOnly icon="chevron" label=${s("procNext")} data-checklist-next ?disabled=${i>=t} @click=${()=>this.page(1)}></sw-button>
        </div>`:r}`}renderWho(e){const t=e.assignee??null,i=t?.available===!1;return n`<div class="who" data-incident-assignee=${t?.user_id??""} ?data-assignee-gone=${i}>
      <span class="lbl">${s("assignee")}</span>
      <span class="nm" ?data-none=${!t} title=${t?.name??""}>${t?t.is_me?`${t.name} · ${s("assignMeTag")}`:t.name:s("assigneeNone")}</span>
      ${i?n`<span class="gone" title=${s("assigneeGoneHint")} data-assignee-unavailable>${s("assigneeGone")}</span>`:r}
      <span class="sp"></span>
      ${this.canAct&&!t?.is_me?n`<sw-button size="sm" variant=${t&&!i?"ghost":"primary"} data-assign-me ?disabled=${this.busy} @click=${()=>void this.assignTo(this.meId())}>${s("assignMe")}</sw-button>`:r}
      ${this.canAct?n`<sw-button size="sm" variant="ghost" data-assign-other @click=${()=>void this.openAssign()}>${s("assignOther")}</sw-button>`:r}
    </div>`}meId(){return $()?j.me?.user.id??"":"demo-me"}sub(e){return e.done?[e.done_by,e.done_at?C(e.done_at):""].filter(Boolean).join(" · "):e.contact&&!O(e.contact.phone)?e.contact.name:e.hint}callChip(e){const t=e.contact?O(e.contact.phone):null;return!e.contact||!t?null:n`<a class="call" href=${t} data-call=${e.id} aria-label=${s("procCallAria",{name:e.contact.name,phone:e.contact.phone})} title=${e.contact.name}>
      <sw-icon name="phone" size=${14}></sw-icon>${e.contact.name?n`<span class="cn" data-call-name>${e.contact.name}</span>`:r}<span class="num">${e.contact.phone}</span></a>`}renderStep(e){const t=this.pending.has(e.id),i=this.density>0,a=i?"":this.sub(e);return n`<li class="it" data-step=${e.id} ?data-done=${e.done} ?data-required=${e.required} data-kind=${e.kind}>
      <sw-checkbox .checked=${e.done} label=${s("procTickAria",{text:e.text})} labelHidden value=${e.id} ?disabled=${!this.canAct||t}
        @change=${o=>void this.tick(e,o.detail.checked)}></sw-checkbox>
      <button type="button" class="txt" data-step-open=${e.id} aria-label=${s("procStepOpen",{text:e.text})} @click=${()=>this.openStep(e.id)}>
        <span class="t1">${e.required&&!e.done?n`<span class="req">${s("procRequired")}</span>`:r}${e.text}</span>
        ${a?n`<span class="t2 ${e.done?"num":""}">${a}</span>`:r}</button>
      ${(i?null:this.callChip(e))??n`<span></span>`}
    </li>`}renderStepSheet(){const e=this.detail?.procedure?.steps.find(i=>i.id===this.stepId)??null;if(!e)return r;const t=this.pending.has(e.id);return n`<div class="form" data-step-sheet=${e.id}>
      <p class="full" data-step-full>${e.text}</p>
      <div class="facts">
        ${e.required?n`<span class="req">${s("procRequired")}</span>`:r}
        ${e.hint?n`<span data-step-hint>${e.hint}</span>`:r}
        ${e.contact?.name&&!O(e.contact.phone)?n`<span>${e.contact.name}</span>`:r}
        <span data-step-state>${e.done?s("procStepDoneBy",{who:e.done_by??"",when:e.done_at?C(e.done_at):""}):s("procStepNotDone")}</span>
      </div>
      ${this.callChip(e)??r}
      ${this.density===2&&this.detail?.procedure?.note?n`<p class="mut" data-step-sheet-note>${s("procNoteLabel")}: ${this.detail.procedure.note}</p>`:r}
      <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button>
        ${this.canAct?n`<sw-button variant=${e.done?"secondary":"primary"} data-step-sheet-tick ?disabled=${t}
            @click=${async()=>{await this.tick(e,!e.done)&&(this.sheet=null)}}>${e.done?s("procStepUntick"):s("procStepTick")}</sw-button>`:r}</div>
    </div>`}renderSheets(){const e=this.detail,t=e?.assignee?.user_id??null,i=this.filter.trim().toLocaleLowerCase(),a=(this.people??[]).filter(m=>!i||m.name.toLocaleLowerCase().includes(i)),o=a.slice(0,N),p=this.templates??[],l=re(p,this.procQuery,this.procPageAt),c=l.items.findIndex(m=>!m.builtin),h=(m,S)=>n`${S===c&&(S>0||l.page>0||p.some(x=>x.builtin))?n`<p class="grp">${s("procCustom")}</p>`:r}
      <button type="button" class="opt" aria-pressed=${this.pick===m.id?"true":"false"} data-procedure-option=${m.id}
        @click=${()=>this.pick=m.id}><span class="grow">${m.name}</span><span class="tag">${T("peSteps",m.steps.length)}</span></button>`,b=this.openRequired,_=this.busy||!this.pick||this.pick===e?.procedure?.id||this.reasonNeeded&&!this.reason.trim();return n`
      <sw-sheet ?open=${this.sheet==="step"} narrow heading=${s("procStepTitle")} data-incident-step-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="step"?this.renderStepSheet():r}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="note"} narrow heading=${s("procNoteLabel")} data-procedure-note-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="note"?n`<div class="form"><p class="full" data-procedure-note-full>${e?.procedure?.note??""}</p>
            <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("procSheetBack")}</sw-button></div></div>`:r}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="assign"} narrow heading=${s("assignTitle")} data-incident-assign-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          ${this.peopleError?n`<sw-state-panel state="error" compact heading=${s("assignTitle")} hint=${this.peopleError}></sw-state-panel>`:this.people?n`
              ${this.people.length>N?n`<sw-field label=${s("assignFilter")}><input type="search" .value=${this.filter} data-assign-filter
                  @input=${m=>this.filter=m.target.value} /></sw-field>`:r}
              <div class="opts" role="group" aria-label=${s("assignTitle")}>
                ${o.map(m=>n`<button type="button" class="opt" aria-pressed=${m.user_id===t?"true":"false"} data-assign-option=${m.user_id}
                    ?disabled=${this.busy} @click=${()=>void this.assignTo(m.user_id)}><span class="grow">${m.name}</span>${m.is_me?n`<span class="tag">${s("assignMeTag")}</span>`:r}</button>`)}
                ${t?n`<button type="button" class="opt" aria-pressed="false" data-assign-option="" ?disabled=${this.busy} @click=${()=>void this.assignTo(null)}>
                    <span class="grow">${s("assignNobody")}</span></button>`:r}
              </div>
              ${a.length>o.length?n`<p class="mut">${s("assignMore",{n:a.length-o.length})}</p>`:r}
              ${this.people.filter(m=>!m.is_me).length?r:n`<p class="mut" data-assign-empty>${s("assignEmpty")}</p>`}`:n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`}
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button></div>
        </div>
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="procedure"} narrow heading=${s("procChangeTitle")} data-incident-procedure-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          <p>${s("procChangeHint")}</p>
          ${this.templatesError?n`<sw-state-panel state="error" compact heading=${s("peError")} hint=${this.templatesError}></sw-state-panel>`:this.templates?n`
              ${p.length>q?n`<sw-field label=${s("procSearch")}><input type="search" .value=${this.procQuery} data-procedure-search
                  @input=${m=>{this.procQuery=m.target.value,this.procPageAt=0}} /></sw-field>`:r}
              <div class="opts" role="group" aria-label=${s("procPick")}>${l.items.map(h)}</div>
              ${l.total?r:n`<p class="mut" data-procedure-none>${s("procSearchNone")}</p>`}
              ${l.pages>1?n`<div class="spager" data-procedure-pager=${`${l.page+1}/${l.pages}`}>
                  <sw-button size="sm" variant="ghost" icon="chevronBack" data-procedure-prev ?disabled=${l.page===0} @click=${()=>this.procPageAt=l.page-1}>${s("procPrevPage")}</sw-button>
                  <span class="num">${s("procPageOf",{from:l.page*q+1,to:l.page*q+l.items.length,n:l.total})}</span>
                  <sw-button size="sm" variant="ghost" icon="chevron" data-procedure-next ?disabled=${l.page>=l.pages-1} @click=${()=>this.procPageAt=l.page+1}>${s("procNextPage")}</sw-button>
                </div>`:r}`:n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`}
          ${b?n`<div class="why" data-procedure-reason-box>
              <b><sw-icon name="warning" size=${14}></sw-icon>${T("closeOpenReq",b)}</b>
              <label>${s("procChangeReason")}<textarea maxlength=${Ee} .value=${this.reason} placeholder=${s("procChangeReasonPh")} data-procedure-reason
                @input=${m=>this.reason=m.target.value}></textarea></label>
            </div>`:r}
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button>
            <sw-button variant="primary" data-procedure-change ?disabled=${_} @click=${()=>void this.changeProcedure()}>${s("procChangeDo")}</sw-button></div>
        </div>
      </sw-sheet>`}};f.styles=L`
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
    @media ${R(M)} {
      .who { padding-inline: var(--sw-s-3); }
      .list { padding-inline: var(--sw-s-2); }
      .cls { padding-inline: var(--sw-s-3); }
      .pager { padding-inline: var(--sw-s-2); }
      a.call { max-inline-size: 11em; padding-inline: var(--sw-s-2); }
    }
    @media ${R(M)} and (pointer: coarse) {
      .pager { min-block-size: max(var(--sw-check-touch), var(--sw-ctl-h-sm)); } /* the phone's touch size of sw-button size="sm" */
    }
    /* re-review RH1: the one-line densities also take the rows' bottom spacing down a step (a lower floor for one full row) */
    :host([data-density='1']) .who, :host([data-density='1']) .list, :host([data-density='1']) .pager,
    :host([data-density='2']) .who, :host([data-density='2']) .list, :host([data-density='2']) .pager { padding-block-end: var(--sw-s-1); }
    @media (pointer: coarse) { a.call { min-block-size: var(--sw-check-touch); } }
    @media (prefers-reduced-motion: reduce) { .it { transition: none; } }
  `;v([B({attribute:!1})],f.prototype,"detail",2);v([d()],f.prototype,"pending",2);v([d()],f.prototype,"sheet",2);v([d()],f.prototype,"people",2);v([d()],f.prototype,"peopleError",2);v([d()],f.prototype,"filter",2);v([d()],f.prototype,"templates",2);v([d()],f.prototype,"templatesError",2);v([d()],f.prototype,"pick",2);v([d()],f.prototype,"procQuery",2);v([d()],f.prototype,"procPageAt",2);v([d()],f.prototype,"reason",2);v([d()],f.prototype,"busy",2);v([d()],f.prototype,"stepId",2);v([d()],f.prototype,"forceOpen",2);v([d()],f.prototype,"start",2);v([d()],f.prototype,"fit",2);v([d()],f.prototype,"phase",2);v([d()],f.prototype,"density",2);v([d()],f.prototype,"noteClamped",2);f=v([H("incident-procedure")],f);var qe=Object.defineProperty,Re=Object.getOwnPropertyDescriptor,w=(e,t,i,a)=>{for(var o=a>1?void 0:a?Re(t,i):t,p=e.length-1,l;p>=0;p--)(l=e[p])&&(o=(a?l(t,i,o):l(o))||o);return a&&o&&qe(t,i,o),o};const D="(max-width: 1199px)",Ae={fire_service:"stateFireService",fault:"stateFault",out_of_service:"stateOutOfService",active:"stateActive",moving_up:"stateMovingUp",moving_down:"stateMovingDown",door_open:"stateDoorOpen",waiting:"stateWaiting",travelling:"stateTravelling",unknown:"stateUnknown"},Ie={fire_service:"alarm",fault:"alarm",out_of_service:"off",unknown:"unk",moving_up:"acc",moving_down:"acc",travelling:"acc"},P=e=>e instanceof z&&e.status===403,Ne={ok:"live",warn:"stale",alarm:"error",off:"offline",unk:"unknown",acc:"recorded"},F=e=>e?Ne[e]??"neutral":"neutral";let u=class extends U{constructor(){super(...arguments),this.bubbleSkin=new K(this),this.incidentId="",this.pane="cams",this.narrow=typeof window<"u"&&window.matchMedia(D).matches,this.phone=typeof window<"u"&&window.matchMedia(M).matches,this.onPhoneMq=e=>this.phone=e.matches,this.now=Date.now(),this.pageError=null,this.detail=null,this.list=null,this.bundle=null,this.mapState="none",this.cams={state:"loading"},this.doors={state:"loading"},this.who={},this.elevators={state:"loading"},this.generators={state:"loading"},this.live=new Set,this.paused=!1,this.capped=new Map,this.capTimers=new Map,this.snapBust=Date.now(),this.sheet=null,this.casePick=null,this.toaster=new Te(this,{ms:2200}),this.busy=!1,this.closeNoteText="",this.noteText="",this.manualFloors=[],this.manualFloor="",this.manualTitle="",this.handView="proc",this.closeCls="",this.closeOverride="",this.manualType="",this.clockTimer=0,this.pollTimer=0,this.snapTimer=0,this.hiddenTimer=0,this.loadedFloor="",this.onMq=e=>{this.narrow=e.matches,this.resetLive()},this.onVisibility=()=>{window.clearTimeout(this.hiddenTimer),document.visibilityState==="hidden"?this.hiddenTimer=window.setTimeout(()=>this.paused=!0,this.setting("incident.hidden_stop_s")*1e3):(this.paused=!1,this.reload(!0))}}get toast(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia(D),this.mq.addEventListener("change",this.onMq),this.phoneMq=window.matchMedia(M),this.phoneMq.addEventListener("change",this.onPhoneMq),document.addEventListener("visibilitychange",this.onVisibility),this.clockTimer=window.setInterval(()=>this.now=Date.now(),1e3)}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),this.phoneMq?.removeEventListener("change",this.onPhoneMq),document.removeEventListener("visibilitychange",this.onVisibility);for(const e of[this.clockTimer,this.snapTimer])window.clearInterval(e);for(const e of[this.pollTimer,this.hiddenTimer,...this.capTimers.values()])window.clearTimeout(e);this.capTimers.clear()}willUpdate(e){e.has("incidentId")&&this.reload(!1)}setting(e){return this.detail?.settings?.[e]??ue[e]}schedulePoll(){window.clearTimeout(this.pollTimer),this.pollTimer=window.setTimeout(()=>{document.visibilityState==="visible"?this.reload(!0):this.schedulePoll()},this.setting("incident.refresh_s")*1e3)}async reload(e){const t=this.incidentId;e||(this.pageError=null,this.detail=null,this.list=null,this.bundle=null,this.mapState="none",this.loadedFloor="",this.cams={state:"loading"},this.doors={state:"loading"},this.live=new Set,this.pane="cams",this.handView="proc");try{if(!t)this.list=await we("all"),this.pageError=null;else{const i=await me(t);if(this.incidentId!==t)return;this.detail=i,this.pageError=null,i.floor_id&&i.floor_id!==this.loadedFloor&&this.loadPlan(i.floor_id),i.floor_id||(this.mapState="none"),this.loadCameras(t),this.loadDoors(t),this.loadInfra(),window.clearInterval(this.snapTimer),this.snapTimer=window.setInterval(()=>this.snapBust=Date.now(),this.setting("incident.snapshot_refresh_s")*1e3)}}catch(i){if(e&&(this.detail||this.list))return this.schedulePoll();const a=i instanceof z?i.code:"";this.pageError=a==="feature_disabled"?{kind:"off",message:""}:P(i)?{kind:"forbidden",message:""}:i instanceof z&&i.status===404?{kind:"missing",message:""}:{kind:"error",message:g(i)};return}t&&this.detail?.status==="open"?this.schedulePoll():t||this.schedulePoll()}async loadPlan(e){this.loadedFloor=e,this.mapState="loading";try{const t=await G(e);if(this.loadedFloor!==e)return;this.bundle=t,this.mapState=t.planStatus==="none"?"missing":"ready"}catch(t){this.bundle=null,this.mapState=P(t)?"forbidden":"missing"}}async loadCameras(e){try{const t=await fe(e),i=this.cams.state!=="ready";this.cams={state:"ready",data:t},(i||!this.live.size)&&this.resetLive()}catch(t){this.cams=P(t)?{state:"forbidden"}:{state:"error",message:g(t)}}}async loadDoors(e){try{const t=await ve(e);this.doors={state:"ready",data:t},this.loadWho(t)}catch(t){this.doors=P(t)?{state:"forbidden"}:{state:"error",message:g(t)}}}async loadWho(e){if(!$()){this.who={"lock.demo_parking":"יוסי לוי · כרטיס","binary_sensor.demo_exit":"ללא זיהוי · נפתחה מבפנים"};return}const t={};await Promise.all(e.doors.filter(i=>i.station_id&&i.door).map(async i=>{try{const o=(await Ce({station_id:i.station_id,door:i.door,start:e.window.from,end:e.window.to},null,5)).events?.records.find(p=>p.result==="granted");o&&(t[i.entity_id]=[o.person_name||"—",o.authentication==="card"?y("כרטיס"):o.authentication==="pin"?y("קוד"):""].filter(Boolean).join(" · "))}catch{}})),this.who=t}async loadInfra(){if(!$()){this.elevators={state:"ready",data:[{id:"e1",name:y("מעלית צפונית"),area_id:null,area_name:y("קומה -1"),state:"door_open",reason:"",partial:!1,stale:!1,since:null,roles:[],extras:[]},{id:"e2",name:y("מעלית דרומית"),area_id:null,area_name:y("קומה 3"),state:"moving_down",reason:"",partial:!1,stale:!1,since:null,roles:[],extras:[]}]},this.generators={state:"ready",data:[{id:"g1",name:y("גנרטור ראשי"),area_id:null,area_name:y("גג"),status:"detected",source_kind:"demo",rated_kw:null,rated_kva:null,fuel_type:"diesel",detected_at:null,last_seen_at:null,revision:1,availability:"online",stale:!1}]};return}const[e,t]=await Promise.allSettled([Q(),Y()]);this.elevators=e.status==="fulfilled"?{state:"ready",data:e.value.elevators}:{state:"hidden"},this.generators=t.status==="fulfilled"?{state:"ready",data:t.value.devices}:{state:"hidden"}}get liveCap(){const e=this.cams.state==="ready"?this.cams.data:null;return Math.max(1,this.narrow?e?.max_live_phone??this.setting("incident.max_live_phone"):e?.max_live??this.setting("incident.max_live"))}get tileCams(){const e=this.cams.state==="ready"?this.cams.data.cameras:[],t=this.narrow?Math.min(e.length,Math.max(4,this.liveCap)):Math.min(e.length,Math.max(4,this.liveCap));return e.slice(0,t)}resetLive(){this.live=new Set(this.tileCams.slice(0,this.liveCap).map(e=>e.camera_id))}swapIn(e){if(this.live.has(e)){k(`/live/cameras/${e}`);return}const t=this.tileCams.map(a=>a.camera_id),i=new Set(this.live);if(i.size>=this.liveCap){const a=[...i].sort((o,p)=>t.indexOf(p)-t.indexOf(o))[0];a&&i.delete(a)}i.add(e),this.live=i}onPlayerStatus(e,t){const i=t.detail;if(i?.code!=="remote_live_cap"&&i?.code!==4429||this.capped.has(e))return;const a=new Map(this.capped);a.set(e,Number(i.max)||0),this.capped=a;const o=window.setTimeout(()=>{const p=new Map(this.capped);p.delete(e),this.capped=p,this.capTimers.delete(e)},X);this.capTimers.set(e,o)}flash(e){this.toaster.show(e)}async doAck(){if(!(!this.detail||this.busy)){this.busy=!0;try{await ge(this.detail.id),this.flash(s("ackDone")),await this.reload(!0)}catch(e){this.flash(g(e))}finally{this.busy=!1}}}get closeProblem(){const e=this.detail;return e?.procedures_on?!this.closeCls||!this.closeNoteText.trim()?s("closeNeed"):(e.procedure?.required_open??0)>0&&!this.closeOverride.trim()?s("closeNeedOverride"):"":""}openClose(){this.closeCls="",this.closeOverride="",this.sheet="close"}async doClose(){if(!(!this.detail||this.busy||this.closeProblem)){this.busy=!0;try{const e=!!this.detail.procedures_on;await be(this.detail.id,{note:this.closeNoteText,classification:this.closeCls||void 0,override_reason:e&&(this.detail.procedure?.required_open??0)>0?this.closeOverride:void 0}),this.sheet=null,this.closeNoteText="",this.closeCls="",this.closeOverride="",this.flash(s("closeDone")),A(),await this.reload(!0)}catch(e){e instanceof z&&e.code==="procedure_incomplete"&&this.reload(!0),this.flash(g(e))}finally{this.busy=!1}}}onHandled(e){const t=e.detail.handling;t&&this.detail&&t.id===this.detail.id&&(this.detail={...this.detail,procedure:t.procedure,assignee:t.assignee,incident_type:t.incident_type,type_label:t.type_label},this.reload(!0)),e.detail.message&&this.flash(e.detail.message)}async doNote(){if(!(!this.detail||this.busy||!this.noteText.trim())){this.busy=!0;try{await $e(this.detail.id,this.noteText.trim()),this.sheet=null,this.noteText="",this.flash(s("noteDone")),await this.reload(!0)}catch(e){this.flash(g(e))}finally{this.busy=!1}}}async openManualSheet(){this.sheet="manual";try{const e=await J();this.manualFloors=e.sites.flatMap(t=>(t.buildings??[]).flatMap(i=>(i.floors??[]).map(a=>({id:a.id,label:`${i.name} · ${a.name}`})))),this.manualFloor=this.manualFloor||this.manualFloors[0]?.id||""}catch{this.manualFloors=[]}}async doManual(){if(!(!this.manualFloor||this.busy)){this.busy=!0;try{const e=await ye({floor_id:this.manualFloor,title:this.manualTitle.trim()||void 0,incident_type:this.manualType||void 0});this.sheet=null,this.manualTitle="",this.manualType="",A(),k(`/investigate/incidents/${e.incident.id}`)}catch(e){this.flash(g(e))}finally{this.busy=!1}}}caseItem(){const e=this.detail;return e.source==="event"&&e.source_ref?{kind:"event",event_id:e.source_ref,note:e.title}:{kind:"note",note:`${s("pageTitle")} · ${e.title} · ${this.when(e.opened_at)}`}}incidentColumns(e,t){return[{key:"status",label:s("colState"),kind:"status",render:i=>n`<sw-badge filled kind=${i.status==="open"?"error":"offline"} label=${this.statusWord(i)}></sw-badge>`},{key:"title",label:s("colIncident"),render:i=>n`<span class="t1">${i.title}</span><span class="t2">${[i.building_name,i.floor_name].filter(Boolean).join(" · ")}</span>`},{key:"source",label:s("colSource"),render:i=>e(i)},{key:"opened",label:s("colOpened"),render:i=>n`<span class="num">${this.when(i.opened_at,!0)}</span>`},{key:"closed",label:s("colClosed"),render:i=>n`<span class="num">${i.closed_at?this.when(i.closed_at,!0):"-"}</span>`},{key:"duration",label:s("colDuration"),render:i=>n`<span class="num">${t(i)}</span>`}]}statusWord(e){return e.status==="open"?s("statusOpen"):e.classification?`${s("statusClosed")} · ${s(E[e.classification])}`:s("statusClosed")}when(e,t=!1){return e?t?`${Z(e)} · ${C(e)}`:C(e,{seconds:!0}):"-"}canConfigure(){return!$()||ee("system.configure")}renderState(e,t=""){return e==="off"?n`<div class="screen"><sw-state-panel icon="offline" state="empty" heading=${s("offTitle")} hint=${s("offHint")} data-incidents-off
        actionLabel=${this.canConfigure()?s("toSettings"):""} @action=${()=>k("/system/security/incidents")}></sw-state-panel></div>`:e==="forbidden"?n`<div class="screen"><sw-state-panel state="forbidden" heading=${s("forbidden")} data-incidents-forbidden></sw-state-panel></div>`:e==="missing"?n`<div class="screen"><sw-state-panel icon="search" state="empty" heading=${s("notFound")} actionLabel=${s("listTitle")} @action=${()=>k("/investigate/incidents")}></sw-state-panel></div>`:n`<div class="screen"><sw-state-panel state="error" heading=${s("errorTitle")} hint=${t||s("errorHint")} actionLabel=${s("retry")} data-incidents-error @action=${()=>void this.reload(!1)}></sw-state-panel></div>`}render(){const e=this.pageError?this.renderState(this.pageError.kind,this.pageError.message):this.incidentId?this.renderDetail():this.renderList();return n`${e}${this.renderSheets()}${this.toast?n`<div class="toast" role="status" data-incident-toast>${this.toast}</div>`:r}`}renderClock(){return n`<span class="clock" title=${s("clock")} data-incident-clock><sw-icon name="clock" size=${16}></sw-icon><span class="num">${C(this.now,{seconds:!0})}</span></span>`}renderList(){const e=this.list;if(!e)return n`<div class="screen"><sw-state-panel state="loading" data-incidents-loading></sw-state-panel></div>`;const t=e.incidents.filter(c=>c.status==="open"),i=e.incidents.filter(c=>c.status==="closed"),a=e.settings["incident.header_clock"]!==!1,o=c=>c.closed_at?s("minutes",{n:Math.max(1,Math.round((new Date(c.closed_at).getTime()-new Date(c.opened_at).getTime())/6e4))}):I(c.opened_at,this.now),p=c=>({alarm:s("srcAlarm"),event:s("srcEvent"),notification:s("srcNotification"),manual:s("srcManual")})[c.source],l=[...t,...i];return n`<sw-page class="screen" wide data-incidents-list heading=${s("listTitle")} subheading=${t.length?s("listSubOpen",{n:t.length}):s("listSub",{n:i.length})}>
      <div slot="actions" class="acts">
        ${a?this.renderClock():r}
        <div class="meta">
          ${e.can_open?n`<sw-button variant="primary" icon="plus" data-incident-open-manual @click=${()=>void this.openManualSheet()}>${s("openManual")}</sw-button>`:r}
          ${e.can_configure||!$()?n`<sw-button iconOnly icon="system" label=${s("settings")} title=${s("settings")} data-incident-settings-open @click=${()=>this.sheet="settings"}></sw-button>`:r}
        </div>
      </div>
      ${t.length?r:n`<sw-state-panel icon="shield" state="empty" compact heading=${s("listNone")} hint=${s("listNoneHint")} data-incidents-none style="flex:none"></sw-state-panel>`}
      <div class="panel listwrap">
        <div class="hd"><h2>${s("recent")}</h2><span class="sp"></span><span class="mut">${s("retention",{n:e.retention_days})}</span></div>
        ${l.length?n`
          <sw-table data-incidents-table bare .columns=${this.incidentColumns(p,o)} .rows=${l.slice(0,8)}
            .rowAttrs=${c=>({"data-incident-row":String(c.id),"data-status":String(c.status)})}
            @row-select=${c=>k(`/investigate/incidents/${c.detail.id}`)}></sw-table>
          <div class="cards">${l.slice(0,5).map(c=>n`<button type="button" class="c" data-incident-card=${c.id} @click=${()=>k(`/investigate/incidents/${c.id}`)}>
            <div class="r1"><span class="t1">${c.title}</span><sw-badge filled kind=${c.status==="open"?"error":"offline"} label=${this.statusWord(c)}></sw-badge></div>
            <div class="mut">${p(c)} · ${this.when(c.opened_at,!0)} · ${o(c)}</div></button>`)}</div>`:n`<sw-state-panel icon="list" state="empty" compact quiet heading=${s("listNone")}></sw-state-panel>`}
      </div>
    </sw-page>`}renderDetail(){const e=this.detail;if(!e)return n`<div class="screen"><sw-state-panel state="loading" data-incidents-loading></sw-state-panel></div>`;const t=e.status==="open",a=[[e.building_name,e.floor_name,e.zone].filter(Boolean).join(" · "),e.source_label,s("openedBy",{t:this.when(e.opened_at),who:e.opened_by_name||s("system")})].filter(Boolean).join(" · "),o=this.doors.state==="ready"?this.doors.data.doors.filter(h=>h.open).length:0,p=e.steps.length+(e.pending.length?1:0),l=e.procedures_on?e.procedure??null:null,c=I(e.opened_at,e.closed_at?new Date(e.closed_at).getTime():this.now);return n`<sw-page class="screen" wide data-incident=${e.id} data-status=${e.status} data-part=${this.pane} heading=${e.title} subheading=${a}>
      <div slot="crumbs" class="eyebrow">
        <sw-badge filled kind=${t?"error":"offline"} label=${`${t?s("statusOpen"):s("statusClosed")} · ${c}`} data-incident-status data-incident-elapsed=${c}></sw-badge>
        ${this.setting("incident.header_clock")?this.renderClock():r}
      </div>
      <div slot="actions" class="acts">
        ${this.setting("incident.header_clock")?this.renderClock():r}
        <div class="meta">
          ${t&&e.can_ack?n`<sw-button variant="primary" icon="check" data-incident-ack ?disabled=${this.busy} @click=${()=>void this.doAck()}>${s("ack")}</sw-button>`:r}
          ${e.can_case?n`<sw-button icon="case" data-incident-case @click=${()=>this.casePick=this.caseItem()}><span class="only-desk">${s("addCase")}</span><span class="only-phone">${s("addCaseShort")}</span></sw-button>`:r}
          ${t&&e.can_ack?n`<sw-button variant="danger" data-incident-close @click=${()=>this.openClose()}><span class="only-desk">${s("close")}</span><span class="only-phone">${s("closeShort")}</span></sw-button>`:r}
          ${e.can_configure?n`<sw-button iconOnly icon="system" label=${s("settings")} title=${s("settings")} data-incident-settings-open @click=${()=>this.sheet="settings"}></sw-button>`:r}
          <sw-button class="only-desk" variant="ghost" icon="list" data-incident-to-events @click=${()=>k("/investigate/events")}>${s("toEvents")}</sw-button>
        </div>
      </div>
      <div class="ptabs" role="group" aria-label=${s("parts")} data-incident-parts>
        ${["cams","map","doors","chain"].map(h=>n`<button type="button" data-part-btn=${h} aria-pressed=${this.pane===h?"true":"false"} @click=${()=>this.pane=h}>
          ${h==="cams"?n`<sw-icon name="camera" size=${16}></sw-icon>${s("partCams")}`:h==="map"?n`<sw-icon name="map" size=${16}></sw-icon>${s("partMap")}`:h==="doors"?n`${s("partDoors")}${o?n`<span class="n" data-look="warn">${o}</span>`:r}`:n`${s("partChain")}<span class="n" data-look=${l&&l.required_open&&t?"warn":r}>${l?`${l.done}/${l.total}`:p}</span>`}
        </button>`)}
      </div>
      <div class="board">
        <div class="col">${this.renderMap(e)}${this.renderDoors()}</div>
        <div class="col">${this.renderCameras(e)}${this.renderInfra()}</div>
        <div class="col">${e.procedures_on?this.renderHandling(e):this.renderChain(e)}</div>
      </div>
    </sw-page>`}hiddenPart(e){return this.narrow&&this.pane!==e}get markers(){const e=this.bundle,t=this.detail;if(!e||!t)return[];const i=e.anchors.map(a=>({id:a.id,kind:a.resource_type==="camera"?"camera":se(a.layer_id,a.entity?.domain),label:a.camera?.name??a.entity?.name??a.label??a.resource_id,x:a.position.x,y:a.position.y,rotation:a.rotation_degrees,fov:a.field_of_view_degrees??void 0,level:a.level_id??null,state:a.resource_type==="camera"?te(a):"neutral"}));return!t.anchor_id&&t.x!==null&&t.y!==null&&i.push({id:"incident-pin",kind:"binary_sensor",label:t.zone||t.title,x:t.x,y:t.y,state:"error"}),i}renderMap(e){const t=this.bundle,i=new Set(this.cams.state==="ready"?this.cams.data.cameras.map(l=>l.camera_id):[]),a=t?t.anchors.filter(l=>l.resource_type==="camera"&&i.has(l.resource_id)).map(l=>l.id):[],o=e.anchor_id||(e.x!==null&&e.y!==null?"incident-pin":null),p=e.floor_id?this.mapState==="forbidden"?s("mapForbidden"):this.mapState==="missing"?s("noMap"):"":s("noLocation");return n`<div class="panel fill" data-pane="map" ?hidden-part=${this.hiddenPart("map")}>
      <div class="hd"><h2>${s("mapTitle")}</h2>${e.zone?n`<span class="chip" data-look="alarm"><span class="d"></span>${e.zone}</span>`:r}<span class="sp"></span>
        ${e.floor_id?n`<a class="lnk" href=${`#/explore/floors/${e.floor_id}`} title=${s("liveMap")} data-incident-live-map><sw-icon name="map" size=${14}></sw-icon><span class="bt">${s("liveMap")}</span></a>
          <a class="lnk" href=${`#/investigate/floors/${e.floor_id}/history?t=${encodeURIComponent(e.opened_at)}`} title=${s("historyMap")}><sw-icon name="history" size=${14}></sw-icon><span class="bt">${s("historyMap")}</span></a>`:r}
      </div>
      <div class="map" data-incident-map>
        ${t&&this.mapState==="ready"?n`<sw-plan-canvas .planWidth=${t.width} .planHeight=${t.height} .imageUrl=${t.imageUrl} .plan=${t.planSvg} .markers=${this.markers} .selectedId=${o}
              .highlightIds=${a} .zones=${ze(t.zones)} alwaysLabel dimEntities></sw-plan-canvas>`:n`<div class="loc">${this.mapState==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:n`<div><b>${[e.building_name,e.floor_name,e.zone].filter(Boolean).join(" · ")||"-"}</b><br />${p}</div>`}</div>`}
      </div>
    </div>`}renderCameras(e){const t=this.cams,i=this.tileCams,a=i.filter(h=>this.live.has(h.camera_id)).length,o=i.length,p=this.narrow?Math.max(1,o-1):o<=4?Math.min(2,Math.max(1,o)):3,l=this.narrow?o>1?"minmax(0, 1fr) minmax(0, .42fr)":"minmax(0, 1fr)":`repeat(${Math.max(1,Math.ceil(o/p))}, minmax(0, 1fr))`,c=i[0]?.camera_id;return n`<div class="panel fill" data-pane="cams" ?hidden-part=${this.hiddenPart("cams")}>
      <div class="hd"><h2>${s("camsTitle")}</h2>
        ${t.state==="ready"&&o?n`<span class="chip" data-look="ok" data-incident-cams-chip><span class="d"></span><span class="num">${this.narrow?s("camsPhone",{n:a,s:o-a}):s("camsLive",{n:a})}</span></span>`:r}
        <span class="sp"></span>
        ${t.state==="ready"&&c?n`<a class="lnk" href=${`#/investigate/playback?camera=${encodeURIComponent(c)}&t=${encodeURIComponent(e.opened_at)}`} data-incident-full-player><sw-icon name="play" size=${14}></sw-icon>${s("fullPlayer")}</a>`:r}
      </div>
      ${t.state==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:t.state==="forbidden"?n`<sw-state-panel state="forbidden" compact heading=${s("camsForbidden")} hint=${s("camsForbiddenHint")} data-incident-cams-forbidden></sw-state-panel>`:t.state==="error"?n`<sw-state-panel state="error" compact heading=${s("camsTitle")} hint=${t.message}></sw-state-panel>`:t.state==="hidden"?r:o?n`<div class="tiles" data-incident-tiles style=${`grid-template-columns: repeat(${p}, minmax(0, 1fr)); grid-template-rows: ${l}`}>
            ${i.map((h,b)=>{const _=this.capped.get(h.camera_id),m=this.live.has(h.camera_id)&&!this.paused&&_===void 0,S=this.narrow&&b===0&&o>1?"grid-column: 1 / -1":"";return n`<div class="tile ${b===0&&h.relation!=="floor"?"hot":""}" style=${S} data-incident-tile=${h.camera_id} data-live=${m?"true":"false"}
                role="button" tabindex="0" aria-label=${m?h.name:`${h.name} · ${s("swapLive")}`}
                @click=${()=>this.swapIn(h.camera_id)} @keydown=${x=>{(x.key==="Enter"||x.key===" ")&&(x.preventDefault(),this.swapIn(h.camera_id))}}>
                <sw-camera-tile name=${h.name} meta=${h.relation_label} cameraId=${h.camera_id} state="live" profile="sub" transport="auto" fit="cover" ?compact=${this.narrow&&b>0}
                  ?live=${$()&&m} ?snapshotOnly=${$()&&!m} poster=${$()?ae(h.camera_id,m?void 0:this.snapBust):""}
                  @player-status=${x=>this.onPlayerStatus(h.camera_id,x)}></sw-camera-tile>
                ${_!==void 0?n`<span class="capchip" data-incident-cap=${h.camera_id} title=${ie(_)}><sw-icon name="warning" size=${12}></sw-icon>${s("capFull")}</span>`:r}
              </div>`})}
          </div>`:n`<sw-state-panel icon="camera" state="empty" compact quiet heading=${s("camsNone")}></sw-state-panel>`}
    </div>`}renderDoors(){const e=this.doors,t=e.state==="ready"?e.data:null,i=t?t.doors.filter(a=>a.open).length:0;return n`<div class="panel" data-pane="doors" ?hidden-part=${this.hiddenPart("doors")}>
      <div class="hd"><h2>${s("doorsTitle")}</h2>${i?n`<span class="chip" data-look="warn"><span class="d"></span>${s("doorsOpen",{n:i})}</span>`:r}<span class="sp"></span>
        ${t?n`<span class="mut">${s("doorsWindow",{n:Math.round(t.window_s/60)})}</span>`:r}</div>
      ${e.state==="loading"?n`<sw-state-panel state="loading" compact quiet></sw-state-panel>`:e.state!=="ready"?n`<sw-state-panel icon="door" state=${e.state==="forbidden"?"forbidden":"error"} compact quiet heading=${s("doorsTitle")}></sw-state-panel>`:e.data.doors.length?n`<ul class="drs" data-incident-doors>${e.data.doors.slice(0,this.narrow?6:3).map(a=>{const o=a.open===null?"unk":a.open?"warn":"ok",p=a.open===null?e.data.state_visible?s("doorUnknown"):s("doorHidden"):a.open?s("doorOpen"):s("doorLocked"),l=this.who[a.entity_id];return n`<li class="dr" data-look=${o} data-door=${a.entity_id}>
              <sw-badge filled kind=${F(o)} label=${p}></sw-badge>
              <div><span class="t1">${a.name}</span><span class="t2">${[a.area_name,l].filter(Boolean).join(" · ")}</span></div>
              <span class="when num ${a.open?"":"mut"}">${a.since?this.when(a.since):""}</span>
              <a class="lnk" href=${`#/devices?entity=${encodeURIComponent(a.entity_id)}`} data-incident-to-door>${s("toDoor")}</a>
            </li>`})}</ul>`:n`<sw-state-panel icon="door" state="empty" compact quiet heading=${s("doorsNone")}></sw-state-panel>`}
    </div>`}renderInfra(){const e=this.elevators.state==="ready"?this.elevators.data:null,t=this.generators.state==="ready"?this.generators.data:null;if(!e?.length&&!t?.length)return r;const i=[...(e??[]).slice(0,2).map(a=>({id:a.id,icon:"elevator",name:a.name,sub:a.area_name??s("elevator"),look:Ie[a.state]??"ok",badge:ne(Ae[a.state]??"stateUnknown")})),...(t??[]).slice(0,1).map(a=>({id:a.id,icon:"power",name:a.name,sub:a.area_name??s("generator"),look:a.availability==="online"&&!a.stale?"ok":a.availability==="offline"?"off":"warn",badge:a.availability==="online"&&!a.stale?s("genOnline"):a.availability==="offline"?s("genOffline"):s("genStale")}))];return n`<div class="panel infra" data-pane="doors" data-incident-infra ?hidden-part=${this.hiddenPart("doors")}>
      <div class="hd"><h2>${s("infraTitle")}</h2><span class="sp"></span><a class="lnk" href="#/infra/elevators">${s("infraLink")}</a></div>
      <div class="rows">${i.map(a=>n`<div class="li" data-look=${a.look} data-infra=${a.id}><span class="ico"><sw-icon name=${a.icon} size=${16}></sw-icon></span>
        <div class="grow"><div class="t1">${a.name}</div><div class="t2">${a.sub}</div></div><sw-badge filled kind=${F(a.look)} label=${a.badge}></sw-badge></div>`)}</div>
    </div>`}stepText(e){const t=e.actor||s("system");switch(e.kind){case"opened":return{t1:e.text||s("stepOpened"),t2:s("stepOpenedBy",{src:this.detail?.source_label??"",who:t}),look:"alarm"};case"notified":return{t1:s("stepNotified",{n:e.recipients?.length??Number(e.text??0)}),t2:(e.recipients??[]).join(", "),look:"acc"};case"acked":return{t1:s("stepAcked",{who:t}),t2:e.text==="first"?s("stepAckedFirst"):"",look:"ok"};case"door_open":return{t1:e.actor?s("stepDoorOpenBy",{who:e.actor}):s("stepDoorOpen"),t2:[e.text,e.unconfirmed?s("stepDoorUnconfirmed"):""].filter(Boolean).join(" · "),look:"warn"};case"note":return{t1:s("stepNote",{who:t}),t2:e.text?`"${e.text}"`:"",look:"acc"};case"event_added":return{t1:s("stepAdded"),t2:e.text??"",look:"warn"};case"closed":return{t1:s("stepClosed",{who:t}),t2:[e.classification?s(E[e.classification]):"",e.text??""].filter(Boolean).join(" · "),look:"off"};case"assigned":return{t1:s("stepAssigned",{name:e.text??"",who:t}),t2:"",look:"acc"};case"unassigned":return{t1:s("stepUnassigned",{who:t}),t2:e.text??"",look:"unk"};case"step_done":return{t1:s("stepDone",{who:t}),t2:e.text??"",look:"ok"};case"step_undone":return{t1:s("stepUndone",{who:t}),t2:e.text??"",look:"warn"};case"procedure_set":return{t1:s("stepProcSet",{who:t}),t2:[e.text??"",e.reason?`"${e.reason}"`:""].filter(Boolean).join(" · "),look:"acc"};case"type_raised":return{t1:s("stepTypeRaised",{who:t}),t2:e.text??"",look:"alarm"};default:return{t1:e.text??"",t2:"",look:"unk"}}}renderChain(e){const t=this.narrow?9:8;return n`<div class="panel fill" data-pane="chain" ?hidden-part=${this.hiddenPart("chain")}>
      <div class="hd"><h2>${s("chainTitle")}</h2>${e.pending.length?n`<span class="chip" data-look="warn"><span class="d"></span>${s("chainWaiting",{n:e.pending.length})}</span>`:r}<span class="sp"></span>
        ${e.can_audit?n`<a class="lnk" href=${`#/system/audit?resource_id=${encodeURIComponent(e.id)}`} data-incident-audit>${s("audit")}</a>`:r}</div>
      ${this.chainList(e,t)}
      ${e.status==="open"&&e.can_ack?n`<div class="chainfoot"><sw-button size="sm" variant="ghost" icon="edit" data-incident-note @click=${()=>this.sheet="note"}>${s("addNote")}</sw-button></div>`:r}
    </div>`}chainList(e,t){const i=e.steps.slice(-t);return n`<ol class="chain" data-incident-chain>
        ${i.map(a=>{const o=this.stepText(a);return n`<li class="step" data-look=${o.look} data-step=${a.kind}><span class="dot"></span><div><div class="t1">${o.t1}</div>${o.t2?n`<div class="t2">${o.t2}</div>`:r}</div><span class="w num">${this.when(a.at)}</span></li>`})}
        ${e.pending.length&&e.status==="open"?n`<li class="step wait" data-step="waiting"><span class="dot"></span><div><div class="t1">${s("stepWaiting")}</div><div class="t2">${e.pending.join(" · ")}</div></div><span class="w">-</span></li>`:r}
      </ol>`}renderHandling(e){const t=e.procedure??null,i=e.status==="open",a=this.handView,o=t?.required_open??0,p=this.narrow?7:6,l=this.phone&&a==="proc"&&i&&e.can_ack;return n`<div class="panel fill" data-pane="chain" data-incident-handling=${a} ?hidden-part=${this.hiddenPart("chain")}>
      <div class="hd">
        <h2>${a==="proc"?t?.name||s("viewProc"):s("chainTitle")}</h2>
        ${a==="proc"&&t&&i?n`<span class="chip" data-look=${o?"warn":"ok"} data-incident-required-left=${o}><span class="d"></span>${o?T("procLeft",o):s("procAllDone")}</span>`:r}
        ${a==="chain"&&e.pending.length?n`<span class="chip" data-look="warn"><span class="d"></span>${s("chainWaiting",{n:e.pending.length})}</span>`:r}
        <span class="sp"></span>
        <sw-segmented size="sm" label=${s("viewAria")} value=${a} data-incident-view
          @change=${c=>this.handView=c.detail.value}
          .options=${[{value:"proc",label:s("viewProc"),count:t?`${t.done}/${t.total}`:"",attrs:{"data-view":"proc"}},{value:"chain",label:s("viewChain"),count:e.steps.length,attrs:{"data-view":"chain"}}]}></sw-segmented>
        ${l?n`<span class="hdacts">
            <sw-button size="sm" variant="ghost" iconOnly icon="edit" label=${s("addNote")} data-incident-note @click=${()=>this.sheet="note"}></sw-button>
            <sw-button size="sm" variant="ghost" iconOnly icon="list" label=${s("procChange")} data-incident-change-procedure @click=${()=>this.openChangeProcedure()}></sw-button>
          </span>`:r}
      </div>
      ${a==="proc"?n`<incident-procedure .detail=${e} @incident-handled=${c=>this.onHandled(c)}></incident-procedure>`:this.chainList(e,p)}
      ${i&&e.can_ack&&!l?n`<div class="chainfoot">
          <sw-button size="sm" variant="ghost" icon="edit" data-incident-note @click=${()=>this.sheet="note"}>${s("addNote")}</sw-button>
          ${a==="proc"?n`<sw-button size="sm" variant="ghost" icon="list" data-incident-change-procedure @click=${()=>this.openChangeProcedure()}>${s("procChange")}</sw-button>`:r}
          <span class="sp"></span>
          ${a==="chain"&&e.can_audit?n`<a class="lnk" href=${`#/system/audit?resource_id=${encodeURIComponent(e.id)}`} data-incident-audit>${s("audit")}</a>`:r}
        </div>`:r}
    </div>`}openChangeProcedure(){this.renderRoot.querySelector("incident-procedure")?.openChange()}renderCloseForm(){const e=this.detail,t=!!e?.procedures_on,i=t?e?.procedure?.required_open??0:0,a=this.closeProblem;return n`<div class="form"><p>${s("closeConfirm")}</p>
      ${t?n`<sw-chip-choice label=${s("clsLabel")} value=${this.closeCls} data-incident-classification-pick
          .options=${xe.map(o=>({value:o,label:s(E[o]),attrs:{"data-cls":o}}))}
          @change=${o=>this.closeCls=o.detail.value}></sw-chip-choice>`:r}
      <label>${t?s("closeReason"):s("closeNote")}<textarea maxlength="500" .value=${this.closeNoteText} placeholder=${t?s("closeReasonPh"):""} data-incident-close-note
        @input=${o=>this.closeNoteText=o.target.value}></textarea></label>
      ${i?n`<div class="override" data-incident-override>
          <b><sw-icon name="warning" size=${14}></sw-icon>${T("closeOpenReq",i)}</b>
          <label>${s("closeOverride")}<textarea maxlength="300" .value=${this.closeOverride} placeholder=${s("closeOverridePh")} data-incident-override-text
            @input=${o=>this.closeOverride=o.target.value}></textarea></label>
        </div>`:r}
      <div class="acts">${a&&(this.closeCls||this.closeNoteText)?n`<span class="mut need">${a}</span>`:r}
        <sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button>
        <sw-button variant="danger" data-incident-close-confirm ?disabled=${this.busy||!!a} @click=${()=>void this.doClose()}>${s("closeDo")}</sw-button></div></div>`}renderSheets(){const e=this.detail;return n`
      <sw-sheet ?open=${this.sheet==="settings"} heading=${s("sTitle")} data-incident-settings-sheet @close=${()=>this.sheet=null}>
        ${this.sheet==="settings"?n`<incident-settings-form sheet @close=${()=>this.sheet=null} @saved=${()=>{this.sheet=null,this.flash(s("saved")),this.reload(!0)}}></incident-settings-form>`:r}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="close"} narrow heading=${s("close")} data-incident-close-sheet @close=${()=>this.sheet=null}>
        ${this.renderCloseForm()}
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="note"} narrow heading=${s("addNote")} @close=${()=>this.sheet=null}>
        <div class="form"><label>${s("addNote")}<textarea maxlength="500" placeholder=${s("notePlaceholder")} .value=${this.noteText} data-incident-note-text @input=${t=>this.noteText=t.target.value}></textarea></label>
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button><sw-button variant="primary" data-incident-note-save ?disabled=${this.busy||!this.noteText.trim()} @click=${()=>void this.doNote()}>${s("noteSave")}</sw-button></div></div>
      </sw-sheet>
      <sw-sheet ?open=${this.sheet==="manual"} narrow heading=${s("openManualTitle")} data-incident-manual-sheet @close=${()=>this.sheet=null}>
        <div class="form">
          <label>${s("manualFloor")}<select data-incident-manual-floor .value=${this.manualFloor} @change=${t=>this.manualFloor=t.target.value}>
            ${this.manualFloors.map(t=>n`<option value=${t.id} ?selected=${t.id===this.manualFloor}>${t.label}</option>`)}</select></label>
          <label>${s("manualTitle")}<input maxlength="120" placeholder=${s("manualDefault")} .value=${this.manualTitle} @input=${t=>this.manualTitle=t.target.value} /></label>
          ${this.list?.settings["incident.procedures.enabled"]?n`<sw-field label=${s("manualType")}><select data-incident-manual-type .value=${this.manualType}
              @change=${t=>this.manualType=t.target.value}>
              <option value="" ?selected=${!this.manualType}>${s("ptGeneral")}</option>
              ${ke.filter(t=>t!=="general").map(t=>n`<option value=${t} ?selected=${t===this.manualType}>${s(_e[t])}</option>`)}</select></sw-field>`:r}
          <p>${s("physicalNote")}</p>
          <div class="acts"><sw-button @click=${()=>this.sheet=null}>${s("cancel")}</sw-button><sw-button variant="primary" data-incident-manual-open ?disabled=${this.busy||!this.manualFloor} @click=${()=>void this.doManual()}>${s("manualOpen")}</sw-button></div>
        </div>
      </sw-sheet>
      ${e?n`<sw-case-picker .item=${this.casePick} subheading=${`${s("pageTitle")} · ${e.title}`} @close=${()=>this.casePick=null}></sw-case-picker>`:r}`}};u.styles=[L`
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
      .ptabs button { min-block-size: 44px; }
    }
    @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
  `];w([B()],u.prototype,"incidentId",2);w([d()],u.prototype,"pane",2);w([d()],u.prototype,"narrow",2);w([d()],u.prototype,"phone",2);w([d()],u.prototype,"now",2);w([d()],u.prototype,"pageError",2);w([d()],u.prototype,"detail",2);w([d()],u.prototype,"list",2);w([d()],u.prototype,"bundle",2);w([d()],u.prototype,"mapState",2);w([d()],u.prototype,"cams",2);w([d()],u.prototype,"doors",2);w([d()],u.prototype,"who",2);w([d()],u.prototype,"elevators",2);w([d()],u.prototype,"generators",2);w([d()],u.prototype,"live",2);w([d()],u.prototype,"paused",2);w([d()],u.prototype,"capped",2);w([d()],u.prototype,"snapBust",2);w([d()],u.prototype,"sheet",2);w([d()],u.prototype,"casePick",2);w([d()],u.prototype,"busy",2);w([d()],u.prototype,"closeNoteText",2);w([d()],u.prototype,"noteText",2);w([d()],u.prototype,"manualFloors",2);w([d()],u.prototype,"manualFloor",2);w([d()],u.prototype,"manualTitle",2);w([d()],u.prototype,"handView",2);w([d()],u.prototype,"closeCls",2);w([d()],u.prototype,"closeOverride",2);w([d()],u.prototype,"manualType",2);u=w([H("investigate-incidents")],u);function tt(e){return e&&(!$()||oe("events.ack"))}export{u as InvestigateIncidents,tt as mayOpenFromEvent};
