import{n as g,E as y,o as p,a as x,eh as f,z as b,c as q,A as l,b as r,q as z}from"./index-quW4A4Qy.js";import{m as i}from"./maintenance-DhYxpz8P.js";import{r as C,s as R,a as $,d as _,m as O,o as w,e as m,f as k,i as E}from"./model-BWCGCfj1.js";import{m as A}from"./styles-DCFqTdf5.js";var S=Object.defineProperty,D=Object.getOwnPropertyDescriptor,c=(t,s,e,a)=>{for(var n=a>1?void 0:a?D(s,e):s,o=t.length-1,d;o>=0;o--)(d=t[o])&&(n=(a?d(s,e,n):d(n))||n);return a&&n&&S(s,e,n),n};let u=class extends x{constructor(){super(...arguments),this.runId="",this.source=null,this.run=null,this.i=0,this.drafts={},this.error="",this.busy=!1,this.note="",this.dept="",this.flash="",this.view="step",this.viewChosen=!1,this.dirty=new Set}willUpdate(t){t.has("runId")&&this.runId&&this.load(),this.source?this.toggleAttribute("inset",!0):t.has("access")&&this.access&&!this.viewChosen&&(this.view=C(this.access.roundView),this.viewChosen=!0)}get api(){return this.source??f}async setView(t){t!==this.view&&(this.view==="step"?await this.saveCurrent():await this.saveAll(),this.view=t,this.viewChosen=!0,R(t))}async saveAll(){const t=this.run;if(!t||!t.can.write||!this.dirty.size)return!0;const s={};for(const e of t.checklist){if(!this.dirty.has(e.key))continue;const a=$(e,this.drafts[e.key]??{});a&&(s[e.key]=a)}if(!Object.keys(s).length)return this.dirty.clear(),!0;try{return this.apply(await this.api.answers(t.id,s,this.source?t.revision:void 0),!1),this.dirty.clear(),!0}catch(e){return this.error=b(e),!1}}async load(){try{const t=await this.api.run(this.runId);this.apply(t,!0)}catch(t){this.error=b(t)}}apply(t,s){this.run=t;const e={};for(const a of t.checklist){const n=t.answers[a.key];n&&(e[a.key]={ok:n.ok??null,value:n.value??null,note:n.note??""})}this.drafts={...e,...Object.fromEntries(Object.entries(this.drafts).filter(([a])=>!(a in e)))},s&&(this.i=_(t.checklist,t.answers)),this.dept=t.task.department_id||t.request_departments?.[0]?.id||""}leave(){return this.view==="list"?this.saveAll():this.saveCurrent()}item(){return this.run?.checklist[this.i]??null}setDraft(t,s){this.drafts={...this.drafts,[t]:{...this.drafts[t],...s}},this.dirty.add(t)}async saveCurrent(){const t=this.run,s=this.item();if(!t||!s||!t.can.write||!this.dirty.has(s.key))return!0;const e=$(s,this.drafts[s.key]??{});if(!e)return!0;try{return this.apply(await this.api.answers(t.id,{[s.key]:e},this.source?t.revision:void 0),!1),this.dirty.delete(s.key),!0}catch(a){return this.error=b(a),!1}}async go(t){if(!this.busy){this.busy=!0,this.error="";try{await this.saveCurrent()&&(this.i=Math.max(0,Math.min(this.run?.checklist.length??0,this.i+t)))}finally{this.busy=!1}}}async request(t){const s=this.run;if(s){this.busy=!0,this.error="";try{if(!await(this.view==="list"?this.saveAll():this.saveCurrent()))return;const e=await f.request(s.id,t,this.dept?{department_id:this.dept}:{});this.apply(e.run,!1),this.flash=i("requestOpened")}catch(e){this.error=e instanceof q&&e.code==="request_exists"?i("requestOpened"):b(e)}finally{this.busy=!1}}}async finish(){let t=this.run;if(!t||this.view==="list"&&!await this.saveAll())return;t=this.run;const s=O(t.checklist,t.answers);if(s.length){this.error=i("missingRequired"),this.i=t.checklist.findIndex(e=>e.key===s[0]),this.view==="list"&&this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-maint-point="${s[0]}"]`)?.scrollIntoView({block:"center"}));return}this.busy=!0;try{await this.api.finish(t.id,this.note.trim()||void 0),this.dispatchEvent(new CustomEvent("done",{detail:i("runDone")}))}catch(e){this.error=b(e)}finally{this.busy=!1}}async cancelRun(){const t=this.run;if(t){this.busy=!0;try{await f.cancel(t.id),this.dispatchEvent(new CustomEvent("done",{detail:i("runCancelled")}))}catch(s){this.error=b(s)}finally{this.busy=!1}}}requestBox(t){const s=this.run;if(!this.access.request||!s.can.open_request||!s.can.write)return l;const e=this.drafts[t.key]??{};if(!(e.ok===!1||t.kind==="number"&&w(t,typeof e.value=="number"?e.value:null)))return l;const n=s.answers[t.key]?.ticket_id,o=s.request_departments??[];return r`<div class="req" data-maint-request=${t.key}><span>${i("openRequest")}</span>
      ${n?r`<a class="chip" data-look="ok" href=${`#/tickets/${encodeURIComponent(n)}`}>${i("requestOpened")}</a>`:r`${!s.task.department_id&&o.length>1?r`<select class="inp" style="inline-size:auto" aria-label=${i("fDepartment")} @change=${d=>{this.dept=d.target.value}}>
              ${o.map(d=>r`<option value=${d.id} ?selected=${d.id===this.dept}>${d.name}</option>`)}</select>`:l}
            <button type="button" class="btn sm" ?disabled=${this.busy||!s.task.department_id&&!o.length} data-maint-request-open @click=${()=>void this.request(t.key)}>${i("openRequestBtn")}</button>`}
    </div>`}point(t){const s=this.drafts[t.key]??{},e=t.kind??"check",a=!this.run.can.write,n=typeof s.value=="number"?s.value:null,o=e==="number"&&w(t,n),d=`q-${t.key}`;return r`<div class="q" id=${d}>${t.label}${t.required===!1?l:r` <span class="mut">· ${i("required")}</span>`}</div>
      ${e==="check"?r`<div class="yn" role="group" aria-labelledby=${d}>
          <button type="button" class="yes" aria-pressed=${String(s.ok===!0)} ?disabled=${a} data-maint-yes @click=${()=>this.setDraft(t.key,{ok:!0})}>${i("yes")}</button>
          <button type="button" class="no" aria-pressed=${String(s.ok===!1)} ?disabled=${a} data-maint-no @click=${()=>this.setDraft(t.key,{ok:!1})}>${i("no")}</button></div>`:e==="number"?r`<input class="numin" inputmode="decimal" dir="ltr" aria-labelledby=${d} aria-invalid=${String(o)} ?disabled=${a} .value=${n??""} data-maint-number
            @input=${h=>{const v=h.target.value.replace(",",".");this.setDraft(t.key,{value:v.trim()===""||Number.isNaN(Number(v))?null:Number(v),ok:null})}}>
          ${o?r`<div class="chip req-chip" data-look="alarm" data-maint-out>${i("outOfRange")} <span class="num">${m(t)}</span></div>`:m(t)?r`<div class="mut">${m(t)}</div>`:l}
          ${!o&&n!==null?r`<label class="check"><input type="checkbox" .checked=${s.ok===!1} ?disabled=${a} @change=${h=>this.setDraft(t.key,{ok:h.target.checked?!1:null})}>${i("no")} - ${i("outOfRange")}</label>`:l}`:r`<textarea class="inp" aria-labelledby=${d} maxlength="300" ?disabled=${a} .value=${typeof s.value=="string"?s.value:""} data-maint-text
              @input=${h=>this.setDraft(t.key,{value:h.target.value})}></textarea>`}
      ${e!=="text"?r`<input class="inp" placeholder=${i("noteField")} aria-label=${i("noteField")} maxlength="300" ?disabled=${a} .value=${s.note??""} data-maint-note
          @input=${h=>this.setDraft(t.key,{note:h.target.value})}>`:l}
      ${this.requestBox(t)}`}list(t){const s=t.checklist.filter(e=>k(e,{...t.answers[e.key],...this.draftAnswer(e)})).length;return r`<div class="mut" data-maint-list-progress>${i("listProgress",{a:s,b:t.checklist.length})}</div>
      <ol class="plist" data-maint-list>${t.checklist.map((e,a)=>{const n=this.drafts[e.key]??{},o=n.ok===!1||e.kind==="number"&&w(e,typeof n.value=="number"?n.value:null);return r`<li data-maint-point=${e.key} data-look=${o?"alarm":"unk"}><span class="mut num">${a+1} / ${t.checklist.length}</span>${this.point(e)}</li>`})}</ol>
      ${this.summary(t)}`}draftAnswer(t){const s=this.drafts[t.key];return s?{ok:s.ok??null,value:s.value??null}:{}}summary(t){const s=E(t.checklist,t.answers),e=t.checklist.map((a,n)=>({it:a,n,t:t.answers[a.key]?.ticket_id})).filter(a=>a.t);return r`<div class="q">${i("finishTitle")}</div>
      <div class="dots" role="list">${t.checklist.map((a,n)=>{const o=t.answers[a.key],d=k(a,o)?o?.ok===!1?"alarm":"ok":"unk";return r`<button type="button" role="listitem" data-look=${d} aria-label=${`${n+1}. ${a.label}`} @click=${()=>{this.i=n}}>${n+1}</button>`})}</div>
      <div class="mut" data-maint-issues>${s.length===0?i("issues0"):s.length===1?i("issues1"):i("issuesN",{n:s.length})}</div>
      ${this.access.request?e.map(a=>r`<div class="req"><span>${i("pointN",{i:a.n+1})}</span><a class="chip" data-look="ok" href=${`#/tickets/${encodeURIComponent(a.t)}`}>${i("requestOpened")}</a></div>`):l}
      ${t.can.write?r`<input class="inp" placeholder=${i("runNote")} aria-label=${i("runNote")} maxlength="300" .value=${this.note} @input=${a=>{this.note=a.target.value}}>`:l}`}render(){if(this.error&&!this.run)return r`<sw-state-panel state="error" heading=${this.error} actionLabel=${i("backToList")} @action=${()=>this.dispatchEvent(new CustomEvent("close"))}></sw-state-panel>`;const t=this.run;if(!t)return r`<div class="skl" style="inline-size:min(440px,100%)" aria-busy="true" aria-label=${i("loading")}></div>`;const s=t.checklist.length,e=this.i>=s,a=this.item(),n=Math.round(Math.min(this.i,s)/Math.max(1,s)*100),o=this.view==="list";return r`<section class="runner" aria-label=${t.task.title} data-maint-run=${t.id} data-view=${this.view}>
      <div class="ph"><div class="row">${this.source?l:r`<b>${t.task.title}</b>`}${e||o?l:r`<span class="mut num" data-maint-step>${i("runOf",{a:this.i+1,b:s})}</span>`}
          ${this.source?l:r`<span class="vw" role="group" aria-label=${i("viewSwitchLabel")} data-maint-view-switch>
            <button type="button" aria-pressed=${String(!o)} data-view="step" title=${i("viewSwitchToStep")} @click=${()=>void this.setView("step")}>${i("viewStep")}</button>
            <button type="button" aria-pressed=${String(o)} data-view="list" title=${i("viewSwitchToList")} @click=${()=>void this.setView("list")}>${i("viewList")}</button></span>`}</div>
        ${o?l:r`<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax=${s} aria-valuenow=${Math.min(this.i,s)}><i style=${`inline-size:${e?100:n}%`}></i></div>`}</div>
      <div class="pb">
        ${t.can.write?l:r`<div class="alert warn" role="note">${i("runReadOnly",{who:t.started_by_name||"-"})}</div>`}
        ${o?this.list(t):e||!a?this.summary(t):this.point(a)}
        ${this.error?r`<div class="alert err" role="alert">${this.error}</div>`:l}
        ${this.flash?r`<div class="chip" data-look="ok" role="status">${this.flash}</div>`:l}
      </div>
      <div class="pf">
        ${o?r`${t.can.write?r`<button type="button" class="btn pri big" ?disabled=${this.busy} data-maint-finish @click=${()=>void this.finish()}>${i("finish")}</button>
            <button type="button" class="btn" ?disabled=${this.busy} data-maint-cancel-run @click=${()=>void this.cancelRun()}>${i("cancelRun")}</button>`:l}`:e?r`${t.can.write?r`<button type="button" class="btn pri big" ?disabled=${this.busy} data-maint-finish @click=${()=>void this.finish()}>${i("finish")}</button>
            ${this.source?l:r`<button type="button" class="btn" ?disabled=${this.busy} data-maint-cancel-run @click=${()=>void this.cancelRun()}>${i("cancelRun")}</button>`}`:l}`:r`<div class="nav">${this.i>0?r`<button type="button" class="btn big" ?disabled=${this.busy} data-maint-prev @click=${()=>void this.go(-1)}>${i("prev")}</button>`:r`<span></span>`}
            <button type="button" class="btn pri big" ?disabled=${this.busy} data-maint-next @click=${()=>void this.go(1)}>${i("next")}</button></div>`}
        ${this.source?l:r`<button type="button" class="btn ghost" data-maint-run-close @click=${()=>{(this.view==="list"?this.saveAll():this.saveCurrent()).then(()=>this.dispatchEvent(new CustomEvent("close")))}}>${i("backToList")}</button>`}
      </div>
    </section>`}};u.styles=[A,g`
    :host { display: flex; justify-content: center; flex: 1; min-block-size: 0; }
    .runner { inline-size: min(440px, 100%); block-size: 100%; max-block-size: 780px; min-block-size: 0; border-radius: var(--sw-r-lg); background: var(--sw-surface); border: 1px solid var(--sw-border);
      box-shadow: var(--sw-shadow-1); display: flex; flex-direction: column; overflow: hidden; }
    .ph { padding: 14px 16px 10px; border-block-end: 1px solid var(--sw-border); }
    .ph .row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .ph b { color: var(--sw-heading); }
    .prog { block-size: 6px; background: var(--sw-surface-3); border-radius: var(--sw-r-2xs); overflow: hidden; margin-block-start: 8px; }
    .prog i { display: block; block-size: 100%; background: var(--sw-accent); transition: inline-size var(--sw-t-fast) var(--sw-ease-out); }
    .pb { flex: 1; min-block-size: 0; overflow: auto; padding: 18px 16px; display: flex; flex-direction: column; gap: 14px; }
    .runner[data-view='list'] { inline-size: min(720px, 100%); max-block-size: none; }
    .plist { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
    .plist li { display: grid; gap: 8px; padding: 12px; border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface); }
    .plist li[data-look='alarm'] { border-color: var(--sw-danger); }
    .plist .q { font-size: var(--sw-fs-lg); }
    .plist .yn button { padding: 10px 0; min-block-size: 44px; font-size: var(--sw-fs-lg); }
    .plist .numin { font-size: var(--sw-fs-xl); padding: 8px; }
    .vw { display: inline-flex; padding: 2px; gap: 2px; background: var(--sw-surface-3); border-radius: var(--sw-r-sm); }
    .vw button { border: 0; background: transparent; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text-2); padding: 4px 10px; border-radius: calc(var(--sw-r-sm) - 2px); cursor: pointer; min-block-size: 32px; }
    .vw button[aria-pressed='true'] { background: var(--sw-seg-key, var(--sw-surface-solid)); color: var(--sw-seg-key-ink, var(--sw-text)); font-weight: var(--sw-fw-semibold); box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1)); }
    .vw button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .q { font-size: var(--sw-fs-2xl); font-weight: var(--sw-fw-bold); color: var(--sw-heading); line-height: 1.3; }
    .yn { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .yn button { border-radius: var(--sw-r-lg); padding: 20px 0; font: inherit; font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-xl); border: 2px solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-text); cursor: pointer; min-block-size: 64px; }
    .yn .yes[aria-pressed='true'] { border-color: var(--sw-success); background: var(--sw-success-soft); color: var(--sw-success-text); }
    .yn .no[aria-pressed='true'] { border-color: var(--sw-danger); background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .yn button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    .numin { font: inherit; font-size: var(--sw-fs-3xl); text-align: center; inline-size: 100%; padding: 12px; border-radius: var(--sw-r-md); border: 2px solid var(--sw-border-strong);
      background: var(--sw-surface); color: var(--sw-heading); font-variant-numeric: tabular-nums; box-sizing: border-box; }
    .numin[aria-invalid='true'] { border-color: var(--sw-danger); box-shadow: 0 0 0 3px var(--sw-danger-soft); }
    .req { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); padding: 10px 12px; background: var(--sw-surface); display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .pf { padding: 12px 16px 18px; display: grid; gap: 8px; border-block-start: 1px solid var(--sw-border); }
    .pf .nav { display: grid; grid-template-columns: auto 1fr; gap: 8px; }
    .dots { display: flex; gap: 6px; flex-wrap: wrap; }
    .dots button { inline-size: 32px; block-size: 32px; border-radius: 50%; display: grid; place-items: center; font: inherit; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold);
      background: var(--c-soft, var(--sw-surface-3)); color: var(--c-text, var(--sw-text-2)); border: 0; cursor: pointer; }
    .req-chip { justify-self: start; }
    :host([inset]) .runner { inline-size: 100%; block-size: auto; max-block-size: none; border: 0; box-shadow: none; border-radius: 0; }
    :host([inset]) .pb { flex: none; min-block-size: 15rem; padding-inline: 0; overflow: visible; }
    :host([inset]) .ph, :host([inset]) .pf { padding-inline: 0; }
    @media (max-width: 767px) {
      .runner { max-block-size: none; border-radius: var(--sw-r-lg); }
    }
  `];c([y()],u.prototype,"runId",2);c([y({attribute:!1})],u.prototype,"access",2);c([y({attribute:!1})],u.prototype,"source",2);c([p()],u.prototype,"run",2);c([p()],u.prototype,"i",2);c([p()],u.prototype,"drafts",2);c([p()],u.prototype,"error",2);c([p()],u.prototype,"busy",2);c([p()],u.prototype,"note",2);c([p()],u.prototype,"dept",2);c([p()],u.prototype,"flash",2);c([p()],u.prototype,"view",2);u=c([z("maint-round-run")],u);
