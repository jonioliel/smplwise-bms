import{n as O,o as h,a as y,ug as te,z,uh as ae,ui as ie,U,fw as ne,b as l,m4 as M,q as x,fx as D,E as _,A as v,ht as V,bj as j,uj as re,uk as oe,ul as de,eT as le,fA as B,ls as ce,lP as he,am as pe,as as ve,eC as fe,fz as ue,fy as we}from"./index-B2PUYZRj.js";import{t as o,f as I,i as ge}from"./area-text-FCmoZaDy.js";import{s as a,i as me}from"./shift-handover-BbwkbVCu.js";import{l as T}from"./live-Bjnw7NJS.js";import{F as be}from"./model-BOlDrBHm.js";import"./sw-pager-Bn-ZcH5O.js";import"./sw-table-DFlYmMaV.js";import{i as W}from"./insights-CIqF1F0i.js";import{h as $e,n as ye}from"./edit-conflict-iDeGcp0-.js";import"./need-stepper-B3faeAKS.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-edit-conflict-CpcLAQ4K.js";const A=O`
  :host { display: block; }
  .card {
    background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
    padding: var(--sw-s-3) var(--sw-s-5) var(--sw-s-3); box-shadow: var(--sw-shadow-1); max-inline-size: 48rem;
  }
  .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
  .srow:first-child { border-block-start: 0; }
  .tx { flex: 1; min-inline-size: 0; }
  .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
  .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
  .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block-start: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
  .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .foot .err { color: var(--sw-danger-text); }
  /* a short window (a tablet, a phone, a 1366x768 laptop): the rows sit closer, so a card ends above the fold (no scrolling) */
  @media (max-height: 54em) {
    .srow { padding-block: var(--sw-s-1); }
  }
`;var xe=Object.defineProperty,_e=Object.getOwnPropertyDescriptor,k=(e,s,t,r)=>{for(var i=r>1?void 0:r?_e(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&xe(s,t,i),i};let w=class extends y{constructor(){super(...arguments),this.data=null,this.draft={},this.error="",this.note="",this.saving=!1,this.keepRaw=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await te(),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error=""}catch(e){this.error=z(e)||a("sLoadError")}}v(e){return e in this.draft?this.draft[e]:this.data?.values[e]}keepValid(){const e=this.data?.ranges.keep_days,s=Number(this.keepRaw);return!!e&&this.keepRaw.trim()!==""&&Number.isInteger(s)&&s>=e.min&&s<=e.max}setKeep(e){this.keepRaw=e,this.note="",this.keepValid()&&(this.draft={...this.draft,keep_days:Number(e)})}async save(){if(!(!this.data||!this.keepValid()||!Object.keys(this.draft).length)){this.saving=!0;try{this.data=await ae(this.draft),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error="",this.note=a("sSaved"),ie(this.data.values.enabled,U("reports.shift")),ne(),this.dispatchEvent(new CustomEvent("shift-settings-saved",{bubbles:!0,composed:!0}))}catch(e){this.error=z(e)||a("sSaveError")}finally{this.saving=!1}}}render(){if(!this.data&&this.error)return l`<sw-state-panel state="error" heading=${a("sLoadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return l`<sw-state-panel state="loading"></sw-state-panel>`;const e=U("system.configure",!0),s=!!this.v("enabled"),t=String(this.v("default_hours")),r=this.data.ranges.keep_days,i=Object.keys(this.draft).length>0;return l`<div class="card" data-shift-settings>
      <div class="srow">
        <div class="tx"><b>${a("sEnabled")}</b><span>${a("sEnabledHint")}</span></div>
        <sw-toggle .checked=${T(s)} label=${a("sEnabled")} labelHidden data-setting="enabled" ?disabled=${!e}
          @change=${M(s,()=>{this.draft={...this.draft,enabled:!s},this.note=""})}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("sHours")}</b><span>${a("sHoursHint")}</span></div>
        <sw-segmented size="sm" label=${a("sHours")} value=${t} data-setting="default_hours" ?disabled=${!e}
          .options=${this.data.ranges.hours.map(n=>({value:String(n),label:a("esHours",{n}),attrs:{"data-hours":String(n)}}))}
          @change=${n=>{this.draft={...this.draft,default_hours:Number(n.detail.value)},this.note=""}}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("sKeep")}</b><span>${a("sKeepHint",{min:r.min,max:r.max})}</span></div>
        <input type="number" inputmode="numeric" min=${r.min} max=${r.max} step="1" .value=${this.keepRaw} aria-label=${a("sKeep")} data-setting="keep_days"
          aria-invalid=${this.keepValid()?"false":"true"} ?disabled=${!e} @input=${n=>this.setKeep(n.target.value)} />
        <span class="unit">${a("sDays")}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note||(e?"":a("sReadOnly"))}</span>
        ${e?l`<sw-button variant="primary" data-settings-save ?disabled=${!i||!this.keepValid()||this.saving} @click=${()=>void this.save()}>${a("sSave")}</sw-button>`:""}
      </div>
    </div>`}};w.styles=[A,O`
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='number'] { min-block-size: var(--sw-s-10); }
    }
  `];k([h()],w.prototype,"data",2);k([h()],w.prototype,"draft",2);k([h()],w.prototype,"error",2);k([h()],w.prototype,"note",2);k([h()],w.prototype,"saving",2);k([h()],w.prototype,"keepRaw",2);w=k([x("shift-settings-form")],w);const ke=6;function Se(e,s){return{...e,...s}}function q(e,s){const t=[];return e.problems.includes("shift_off")&&t.push("shift_off"),!s.email_users.length&&!s.whatsapp_users.length&&t.push("no_recipients"),s.email_users.length&&!e.email_ready&&t.push("email_not_configured"),t}function Oe(e,s,t=2,r){const i=new Set([...s.email_users,...s.whatsapp_users]),n=e.filter(p=>i.has(p.id)).map(p=>p.name);if(!n.length)return a("dWhoNone",void 0,r);const d=n.slice(0,t).join(", ");return n.length>t?a("dWhoMore",{names:d,n:n.length-t},r):d}function Ce(e,s,t){return t?[...new Set([...e,s])]:e.filter(r=>r!==s)}function P(e,s){return e==="not_permitted"?a("dNoRight",void 0,s):e==="shift_off"?a("dMiss_shift_off",void 0,s):e==="nothing_to_show"?a("dNothing",void 0,s):be(e,s)}function ze(e,s){return e.status==="failed"&&e.reason==="claimed"?{status:"sending",tone:"warn",detail:""}:{status:e.status,tone:e.status==="sent"?"ok":e.status==="failed"?"bad":e.status==="skipped"?"":"warn",detail:P(e.reason,s)}}function K(e,s,t){return`${D(e.from,{timeZone:s,lang:t})} – ${D(e.to,{timeZone:s,lang:t})}`}function Pe(e,s){if(e.outcome==="nobody")return a("dNobody",void 0,s);if(e.outcome==="already_sent")return a("dAlready",void 0,s);if(e.outcome==="missed")return a("dMissed",void 0,s);const t=e.counts,r=t.failed+t.skipped;return[t.sent?a("dSent",{n:t.sent},s):"",t.waiting?a("dWaiting",{n:t.waiting},s):"",r?a("dNotSent",{n:r},s):""].filter(Boolean).join(", ")}function Z(e,s,t=ke){const r=Math.max(1,me(e.length,t)),i=Math.min(Math.max(1,s),r);return{rows:e.slice((i-1)*t,i*t),page:i,pages:r}}var Le=Object.defineProperty,Ee=Object.getOwnPropertyDescriptor,g=(e,s,t,r)=>{for(var i=r>1?void 0:r?Ee(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&Le(s,t,i),i};const G=O`
  :host { display: contents; }
  .t1 { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow-wrap: anywhere; }
  .t2 { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); overflow-wrap: anywhere; }
  .pick { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
  .note { margin: var(--sw-s-2) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
  .chip { display: inline-flex; border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2); font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); }
  .chip[data-tone='ok'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .chip[data-tone='warn'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .chip[data-tone='bad'] { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
  .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
  .foot .sp { flex: 1; }
  /* a phone keeps the three columns (name, e-mail, WhatsApp): narrower cells, so a long name and a masked address still fit the sheet */
  @media (max-width: 47.9375em) {
    sw-table { --sw-table-cell-pad: var(--sw-s-2) var(--sw-s-1); }
  }
`,Y=e=>e,J=e=>e;let b=class extends y{constructor(){super(...arguments),this.open=!1,this.data=null,this.config=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pick(e,s,t){this.config&&this.dispatchEvent(new CustomEvent("pick",{detail:{[e]:Ce(this.config[e],s,t)},bubbles:!0,composed:!0}))}render(){const{data:e,config:s}=this;if(!this.open||!e||!s)return v;const t=Z(e.recipients,this.page),r=[{key:"name",label:a("dColName"),render:n=>l`<span class="t1"><bdi>${n.name}</bdi></span>${n.roles.length?l`<span class="t2">${n.roles.join(" · ")}</span>`:v}`},{key:"mail",label:a("dTestMail"),render:n=>{const d=s.email_users.includes(n.id),p=n.email_reach==="no_permission"?a("dNoRight"):W(`mailReach_${n.email_reach}`);return l`<span class="pick"><sw-checkbox data-pick-mail=${n.id} .checked=${d} ?disabled=${n.email_reach!=="ok"&&!d} label=${a("dPickMail",{name:n.name})} labelHidden
            @change=${c=>this.pick("email_users",n.id,V(c))}></sw-checkbox>
            <span class="t2">${n.email_reach==="ok"?l`<bdi>${n.email_hint}</bdi>`:p}</span></span>`}},{key:"wa",label:a("dTestWa"),render:n=>{const d=s.whatsapp_users.includes(n.id),p=n.reach==="ok"?"":n.reach==="no_permission"?a("dNoRight"):W(`reach_${n.reach}`);return l`<span class="pick"><sw-checkbox data-pick-wa=${n.id} .checked=${d} ?disabled=${n.reach!=="ok"&&!d} label=${a("dPickWa",{name:n.name})} labelHidden
            @change=${c=>this.pick("whatsapp_users",n.id,V(c))}></sw-checkbox>${p?l`<span class="t2">${p}</span>`:v}</span>`}}],i=e.ineligible;return l`<sw-sheet open wide heading=${a("dWho")} @close=${()=>this.close()} data-delivery-people>
      <sw-table bare static-rows keep-columns .columns=${J(r)} .rows=${Y(t.rows)} .rowAttrs=${n=>({"data-person":String(n.id)})}></sw-table>
      ${i?l`<p class="note" data-ineligible>${i===1?a("dIneligibleOne"):a("dIneligible",{n:i})}</p>`:v}
      <div class="foot" slot="footer">
        ${t.pages>1?l`<sw-pager .page=${t.page} .pages=${t.pages} data-people-pager @page-change=${n=>{this.page=n.detail.page}}></sw-pager>`:v}
        <span class="sp"></span>
        <sw-button variant="primary" data-people-done @click=${()=>this.close()}>${a("dDone")}</sw-button>
      </div>
    </sw-sheet>`}};b.styles=G;g([_({type:Boolean,reflect:!0})],b.prototype,"open",2);g([_({attribute:!1})],b.prototype,"data",2);g([_({attribute:!1})],b.prototype,"config",2);g([h()],b.prototype,"page",2);b=g([x("shift-delivery-people")],b);let S=class extends y{constructor(){super(...arguments),this.open=!1,this.data=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=this.data?.last;if(!this.open||!this.data||!e)return v;const s=Z(e.rows,this.page),t=[{key:"name",label:a("dColName"),render:r=>l`<span class="t1"><bdi>${r.recipient??P("no_user")}</bdi></span><span class="t2">${r.channel==="email"?a("dTestMail"):a("dTestWa")}</span>`},{key:"state",label:a("dColState"),render:r=>{const i=ze(r);return l`<span class="chip" data-tone=${i.tone} data-status=${i.status}>${W(`st_${i.status}`)}</span>${i.detail?l`<span class="t2">${i.detail}</span>`:v}`}}];return l`<sw-sheet open wide heading=${a("dLast")} @close=${()=>this.close()} data-delivery-result>
      <p class="note" style="margin-block:0 var(--sw-s-2)"><bdi>${K(e,this.data.zone,j(["en"]))}</bdi></p>
      <sw-table bare static-rows keep-columns .columns=${J(t)} .rows=${Y(s.rows.map((r,i)=>({...r,id:String(i)})))}></sw-table>
      <div class="foot" slot="footer">
        ${s.pages>1?l`<sw-pager .page=${s.page} .pages=${s.pages} data-result-pager @page-change=${r=>{this.page=r.detail.page}}></sw-pager>`:v}
        <span class="sp"></span>
        <sw-button data-result-close @click=${()=>this.close()}>${a("hClose")}</sw-button>
      </div>
    </sw-sheet>`}};S.styles=G;g([_({type:Boolean,reflect:!0})],S.prototype,"open",2);g([_({attribute:!1})],S.prototype,"data",2);g([h()],S.prototype,"page",2);S=g([x("shift-delivery-result")],S);var je=Object.defineProperty,Te=Object.getOwnPropertyDescriptor,u=(e,s,t,r)=>{for(var i=r>1?void 0:r?Te(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&je(s,t,i),i};let f=class extends y{constructor(){super(...arguments),this.data=null,this.edit={},this.on=null,this.error="",this.note="",this.saving=!1,this.testing="",this.tested=null,this.sheet=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await re(),this.error=""}catch(e){this.error=z(e)||a("sLoadError")}}change(e){this.edit={...this.edit,...e},this.note="",this.error=""}async save(){if(!(!this.data||this.saving)){this.saving=!0,this.error="";try{this.data=await oe(this.edit,this.on??void 0),this.edit={},this.on=null,this.note=a("sSaved")}catch(e){this.error=z(e)||a("sSaveError")}finally{this.saving=!1}}}async test(e){if(!this.testing){this.testing=e,this.tested=null;try{const s=await de(e);this.tested=s.status==="sent"?{ok:!0,text:s.to?a("dTestSentTo",{a:s.to}):a("dTestSentWa")}:{ok:!1,text:a("dTestFailed",{why:P(s.reason)})}}catch(s){this.tested={ok:!1,text:z(s)||a("dTestFailed",{why:P("internal")})}}finally{this.testing=""}}}stateLine(e,s,t){const r=q(e,s);if(r.length&&(t||this.on!==null))return l`<span class="bad" data-delivery-missing>${a("dMissing",{what:r.map(n=>a(`dMiss_${n}`)).join(", ")})}</span>`;if(!e.config.enabled)return l`<span data-delivery-state="off">${r.length?a("dMissing",{what:r.map(n=>a(`dMiss_${n}`)).join(", ")}):a("dOff")}</span>`;const i=e.next_send?` · ${a("dNext",{t:D(e.next_send,{timeZone:e.zone,lang:j(["en"])})})}`:"";return l`<span data-delivery-state="on">${e.config.when==="morning"?a("dOnMorning",{t:e.config.at}):a("dOnHandover")}${i}</span>`}testLine(e){if(this.testing)return l`<span>${a("dTestSending")}</span>`;if(this.tested)return l`<span class=${this.tested.ok?"":"bad"} data-test-result=${this.tested.ok?"sent":"failed"}>${this.tested.text}</span>`;const s=e.last_test;if(!s)return l`<span>${a("dTestHint")}</span>`;const t=D(s.at,{timeZone:e.zone,lang:j(["en"])});return l`<span data-test-last>${s.status==="sent"?a("dTestLastOk",{t}):a("dTestLastBad",{t,why:P(s.reason)})}</span>`}lastLine(e){const s=e.last;return s?l`<span data-last=${s.outcome}><bdi>${K(s,e.zone,j(["en"]))}</bdi> · ${Pe(s)}</span>`:l`<span data-last="none">${a("dLastNone")}</span>`}render(){const e=this.data;if(!e&&this.error)return l`<sw-state-panel state="error" heading=${a("sLoadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!e)return l`<sw-state-panel state="loading"></sw-state-panel>`;const s=Se(e.config,this.edit),t=this.on??e.config.enabled,r=Object.keys(this.edit).length>0||this.on!==null&&this.on!==e.config.enabled,i=t&&q(e,s).length>0,n=s.when==="morning";return l`<div class="card" data-shift-delivery>
      <div class="srow">
        <div class="tx"><b>${a("dTitle")}</b>${this.stateLine(e,s,t)}</div>
        <sw-toggle .checked=${T(t)} label=${a("dTitle")} labelHidden data-delivery="enabled" @change=${M(t,()=>{this.on=!t,this.note="",this.error=""})}></sw-toggle>
      </div>
      <div class="srow wide">
        <div class="tx"><b>${a("dWhen")}</b></div>
        <div class="ctl">
          ${n?l`<input type="time" lang=${le()} aria-label=${a("dAt")} data-delivery="at" .value=${T(s.at)} required
            @change=${d=>{const p=d.target.value;p?this.change({at:p}):this.requestUpdate()}} />`:v}
          <sw-segmented size="sm" label=${a("dWhen")} value=${s.when} data-delivery="when"
            .options=${["handover","morning"].map(d=>({value:d,label:a(d==="morning"?"dWhenMorning":"dWhenHandover"),attrs:{"data-when":d}}))}
            @change=${d=>this.change({when:d.detail.value})}></sw-segmented>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("dUnattended")}</b><span>${a(n?"dUnattendedMorning":"dUnattendedHandover")}</span></div>
        <sw-toggle .checked=${T(s.unattended)} label=${a("dUnattended")} labelHidden data-delivery="unattended" @change=${M(s.unattended,()=>this.change({unattended:!s.unattended}))}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("dWho")}</b><span data-chosen>${Oe(e.recipients,s)}</span></div>
        <sw-button data-delivery-choose @click=${()=>{this.sheet="people"}}>${a("dChoose")}</sw-button>
      </div>
      <div class="srow">
        <div class="tx" aria-live="polite"><b>${a("dTest")}</b>${this.testLine(e)}</div>
        <div class="ctl">
          <sw-button data-test-send="email" ?disabled=${!!this.testing||!e.email_ready||!e.me.email} @click=${()=>void this.test("email")}>${a("dTestMail")}</sw-button>
          <sw-button data-test-send="whatsapp" ?disabled=${!!this.testing||e.me.whatsapp!=="ok"} @click=${()=>void this.test("whatsapp")}>${a("dTestWa")}</sw-button>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("dLast")}</b>${this.lastLine(e)}</div>
        ${e.last?.rows.length?l`<sw-button data-delivery-details @click=${()=>{this.sheet="result"}}>${a("dDetails")}</sw-button>`:v}
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note}</span>
        <sw-button variant="primary" data-delivery-save ?disabled=${!r||i||this.saving} @click=${()=>void this.save()}>${a("sSave")}</sw-button>
      </div>
    </div>
    <shift-delivery-people ?open=${this.sheet==="people"} .data=${e} .config=${s} @pick=${d=>this.change(d.detail)} @close=${()=>{this.sheet=""}}></shift-delivery-people>
    <shift-delivery-result ?open=${this.sheet==="result"} .data=${e} @close=${()=>{this.sheet=""}}></shift-delivery-result>`}};f.styles=[A,O`
    .tx span { overflow-wrap: anywhere; }
    .tx .bad { color: var(--sw-danger-text); }
    .ctl { display: flex; align-items: center; gap: var(--sw-s-2); flex: none; }
    input[type='time'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); font-variant-numeric: tabular-nums;
    }
    input[type='time']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    @media (max-width: 47.9375em) {
      .card { padding-inline: var(--sw-s-4); }
      .srow.wide { flex-wrap: wrap; }
      .srow.wide .tx { flex-basis: 100%; }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='time'] { min-block-size: var(--sw-s-10); }
    }
  `];u([h()],f.prototype,"data",2);u([h()],f.prototype,"edit",2);u([h()],f.prototype,"on",2);u([h()],f.prototype,"error",2);u([h()],f.prototype,"note",2);u([h()],f.prototype,"saving",2);u([h()],f.prototype,"testing",2);u([h()],f.prototype,"tested",2);u([h()],f.prototype,"sheet",2);f=u([x("shift-delivery-card")],f);var De=Object.defineProperty,He=Object.getOwnPropertyDescriptor,C=(e,s,t,r)=>{for(var i=r>1?void 0:r?He(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&De(s,t,i),i};const N=[{id:"on_shift",name:o("מי שבמשמרת עכשיו"),hint:o("כל העובדים של המשמרת הפעילה")},{id:"manager",name:o("מנהל הצוות"),hint:o("גם מחוץ למשמרת")},{id:"backup",name:o("הגיבוי"),hint:o("מי שהתראה עוברת אליו")},{id:"members",name:o("שאר העובדים בצוות"),hint:o("גם כשהם לא במשמרת")}],Me={enabled:{of:["enabled"]},tell_changes:{of:["tell_changes"]},tell_nobody:{of:["tell_nobody"]},end_by:{of:["end_by"]},record:{of:["record"]},close:{of:["close"]},warn:{of:["warn"]},hours:{of:["hours"]}},We={enabled:o("צוותים, לוח ואירועים"),tell_changes:o("הודעה לעובד כשהשיבוץ שלו משתנה"),tell_nobody:o("הודעה למנהל הצוות כשאין מי שיבצע משימה"),end_by:o("מי יכול לסיים משמרת"),record:o("מי רושם אירועים"),close:o("מי סוגר אירועים"),warn:o("אזהרה כשאין מספיק מנוחה"),hours:o("שעות מנוחה לפחות")},E=e=>({enabled:e.enabled,tell_changes:e.tell_changes,tell_nobody:e.tasks?.tell_nobody,end_by:e.end_by,record:e.events.record,close:e.events.close,warn:e.rest.warn,hours:e.rest.hours});function Ne(e,s){return e==="record"||e==="close"?N.filter(t=>s[e][t.id]).map(t=>t.name).join(", "):e==="end_by"?s.end_by==="manager"?o("רק מנהל הצוות"):o("כל מי שבמשמרת"):e==="hours"?String(s.hours):s[e]?o("פועל"):o("כבוי")}let m=class extends y{constructor(){super(...arguments),this.data=null,this.edit=null,this.pane="team",this.message="",this.failed=!1,this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(e=!1){try{const s=await B.settings();this.data=s,e&&this.edit?this.edit.moved(E(s)):this.edit=new ce(Me,E(s))}catch(s){this.message=I(s),this.failed=!0}}get draft(){const{data:e,edit:s}=this;if(!e||!s)return null;const{enabled:t,tell_changes:r,tell_nobody:i,end_by:n,record:d,close:p,warn:c,hours:H}=s.draft;return{...e,enabled:t,tell_changes:r,...i===void 0?{}:{tasks:{tell_nobody:i}},...n?{end_by:n}:{},events:{record:d,close:p},rest:{...e.rest,warn:c,hours:H}}}set(e){this.draft&&this.edit?.set(E({...this.draft,...e})),this.requestUpdate(),this.message="",this.failed=!1}async save(){const{draft:e,edit:s}=this;if(!e||!s?.ready||this.busy)return;const t=(...i)=>i.some(n=>s.changed.includes(n)),r=s.draft;this.busy=!0;try{this.data=await B.saveSettings({revision:e.revision,...t("enabled")?{enabled:e.enabled}:{},...t("tell_changes")?{tell_changes:e.tell_changes}:{},...t("tell_nobody")&&e.tasks?{tasks:e.tasks}:{},...t("end_by")&&e.end_by?{end_by:e.end_by}:{},...t("record","close")?{events:e.events}:{},...t("warn","hours")?{rest:e.rest}:{}}),s.saved(r,E(this.data)),this.message=o("נשמר"),this.failed=!1,he()}catch(i){if(this.message=I(i),this.failed=!0,!ge(i)||(await this.load(!0),!this.edit?.both.length))return;this.message="",this.failed=!1}finally{this.busy=!1}}box(e,s,t){const r=e.events[t],i=r[s.id]&&N.filter(n=>r[n.id]).length===1;return l`<span class="c"><sw-checkbox label=${`${s.name}, ${t==="record"?o("רישום"):o("סגירה")}`} labelHidden .checked=${r[s.id]} ?disabled=${i} data-may=${`${s.id}.${t}`}
      @change=${()=>this.set({events:{...e.events,[t]:{...r,[s.id]:!r[s.id]}}})}></sw-checkbox></span>`}render(){const e=this.draft;if(!e)return this.failed?l`<sw-state-panel state="error" heading=${o("ההגדרות לא נטענו")} hint=${this.message} actionLabel=${o("ניסיון נוסף")} @action=${()=>{this.failed=!1,this.load()}}></sw-state-panel>`:l`<sw-state-panel state="loading"></sw-state-panel>`;const s=this.edit,t=!!s?.changed.length||!!s?.both.length,r=(c,H,X,ee)=>l`<sw-toggle .checked=${X} label=${H} labelHidden data-setting=${c} @change=${se=>ee(ve(se))}></sw-toggle>`,i=e.short_rest_next_14_days,n=$e(s),d=n&&matchMedia("(max-width: 74.9375em)").matches,p=e.rest.hours===this.data?.rest.hours&&e.rest.warn===this.data.rest.warn;return l`<div class="panes" ?hidden=${d}><sw-segmented block label=${o("צוותים, אירועים והתראות")} value=${this.pane} data-area-panes .options=${[{value:"team",label:o("צוותים")},{value:"events",label:o("אירועים")},{value:"alerts",label:o("מנוחה והתראות")}]}
        @change=${c=>{this.pane=c.detail.value}}></sw-segmented></div>
      ${s&&n?ye(s,{labels:We,say:Ne,busy:this.busy,alone:d,changed:()=>this.requestUpdate()}):v}
      <div class="cards" data-pane=${this.pane} ?hidden=${d} data-shift-area-settings>
      <section class="card" data-card="team">
        <div class="srow" data-of="team"><div class="tx"><b>${o("צוותים, לוח ואירועים")}</b><span>${o("כבוי: נשארים רק הסיכום והמסירה")}</span></div>${r("area",o("צוותים, לוח ואירועים"),e.enabled,c=>this.set({enabled:c}))}</div>
        <div class="srow" data-of="team"><div class="tx"><b>${o("הודעה לעובד כשהשיבוץ שלו משתנה")}</b></div>${r("tell",o("הודעה לעובד כשהשיבוץ שלו משתנה"),e.tell_changes,c=>this.set({tell_changes:c}))}</div>
        ${e.tasks?l`<div class="srow" data-of="team"><div class="tx"><b>${o("הודעה למנהל הצוות כשאין מי שיבצע משימה")}</b><span>${o("משימת תחזוקה בשעה שאין בה איש במשמרת")}</span></div>${r("tell_nobody",o("הודעה למנהל הצוות כשאין מי שיבצע משימה"),e.tasks.tell_nobody,c=>this.set({tasks:{tell_nobody:c}}))}</div>`:v}
        <h2 data-of="events">${o("מי רושם וסוגר אירועים")}</h2>
        <div class="may" data-of="events"><span class="h"></span><span class="h">${o("רישום")}</span><span class="h">${o("סגירה")}</span>
          ${N.map(c=>l`<div class="tx"><b>${c.name}</b><span>${c.hint}</span></div>${this.box(e,c,"record")}${this.box(e,c,"close")}`)}</div>
        ${e.end_by?l`<div class="srow wrap" data-of="team"><div class="tx"><b>${o("מי יכול לסיים משמרת")}</b><span>${o("מנהל הצוות יכול תמיד")}</span></div><sw-segmented size="sm" label=${o("מי יכול לסיים משמרת")} value=${e.end_by} data-setting="end_by" .options=${[{value:"on_shift",label:o("כל מי שבמשמרת")},{value:"manager",label:o("רק מנהל הצוות")}]}
          @change=${c=>this.set({end_by:c.detail.value})}></sw-segmented></div>`:v}</section>
      <section class="card" data-card="alerts">
        <div class="srow"><div class="tx"><b>${o("אזהרה כשאין מספיק מנוחה")}</b><span>${o("המשבץ רואה אזהרה ויכול לשמור בכל זאת")}</span></div>${r("rest",o("אזהרה כשאין מספיק מנוחה"),e.rest.warn,c=>this.set({rest:{...e.rest,warn:c}}))}</div>
        <div class="srow ${e.rest.warn?"":"off"}"><div class="tx"><b>${o("שעות מנוחה לפחות")}</b><span>${o("מסוף משמרת אחת עד תחילת הבאה")}</span></div>
          <need-stepper .value=${e.rest.hours} .min=${e.ranges.rest_hours[0]} .max=${e.ranges.rest_hours[1]} label=${o("שעות מנוחה")} ?disabled=${!e.rest.warn} data-setting="rest_hours" @value=${c=>this.set({rest:{...e.rest,hours:c.detail}})}></need-stepper></div>
        ${p?l`<p class="effect">${e.rest.warn?i?l`<b>${i===1?o("שיבוץ אחד עם אזהרה בשבועיים הקרובים."):o("{n} שיבוצים עם אזהרה בשבועיים הקרובים.",{n:i})}</b>`:o("בשבועיים הקרובים אין שיבוץ שמקבל אזהרה."):o("הבדיקה כבויה. אפשר לשבץ משמרת אחרי משמרת בלי אזהרה.")}</p>`:v}
        <h2>${o("התראה לכל המשמרת")}</h2>
        <div class="srow" data-setting="steps"><div class="tx"><b>${o("שלבי ההתראה")}</b><span>${o("אילו התראות, למי, ואחרי כמה דקות")}</span></div><a href="#/system/notifications?section=esc">${o("הסלמה")}</a></div>
        <div class="srow wrap"><div class="tx"><b>${o("מי שמקבל היום ולא במשמרת")}</b><span>${o("רואה את ההתראה באפליקציה, בלי צלצול")}</span></div></div>
        <div class="srow" data-setting="ring_everyone"><div class="tx"><b>${o("מצלצלות לכולם, גם למי שלא במשמרת")}: ${e.alerts.ring_everyone.length}</b><span>${o("מסמנים ליד ההתראה או ליד החוק")}</span></div>
          <a href="#/system/notifications">${o("התראות")}</a><a href="#/investigate/rules">${o("חוקים")}</a></div></section>
      <section class="card" data-card="summary"><div class="srow"><div class="tx"><b>${o("סיכום ומסירת משמרת")}</b><span>${o("אורך המשמרת בסיכום, שליחה אוטומטית וכמה זמן נשמרת ההיסטוריה")}</span></div>
        <sw-button size="sm" description=${o("סיכום ומסירת משמרת")} data-open-summary @click=${()=>pe("/system/shift",{pane:"summary"})}>${o("פתיחה")}</sw-button></div></section></div>
      <div class="bar"><span role="status" ?data-bad=${this.failed}>${this.message||(t?o("יש שינויים שלא נשמרו"):"")}</span><sw-button variant="primary" ?disabled=${!s?.ready||this.busy} data-area-save @click=${()=>void this.save()}>${o("שמירה")}</sw-button></div>`}};m.styles=[A,O`
    .panes { display: none; margin-block-end: var(--sw-s-3); }
    [hidden] { display: none !important; }
    sw-edit-conflict { margin-block-end: var(--sw-s-3); }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    .card { max-inline-size: none; }
    [data-card='summary'] { grid-column: 1 / -1; padding-block: var(--sw-s-1); }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='team'] [data-card='alerts'], .cards[data-pane='events'] [data-card='alerts'], .cards[data-pane='alerts'] [data-card='team'], .cards[data-pane='team'] [data-of='events'], .cards[data-pane='events'] [data-of='team'] { display: none; }
      .cards[data-pane='events'] h2 { border-block-start: 0; }
    }
    h2 { margin: 0; padding-block: var(--sw-s-2); font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); border-block-start: thin solid var(--sw-border); }
    .may { display: grid; grid-template-columns: minmax(0, 1fr) 4.5rem 4.5rem; align-items: center; }
    .may > * { padding-block: var(--sw-s-1); }
    .may > .h { font-size: var(--sw-fs-xs); color: var(--sw-text-2); text-align: center; padding: 0; }
    .may > .c { display: grid; place-items: center; }
    .tx span { color: var(--sw-text-2); }
    .effect { margin: 0; padding-block: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .effect b { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .srow > a { color: var(--sw-accent-text); font-size: var(--sw-fs-sm); padding: var(--sw-s-2); }
    .off { opacity: 0.55; }
    .bar { display: flex; align-items: center; justify-content: flex-end; gap: var(--sw-s-3); padding-block-start: var(--sw-s-3); }
    .bar span { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-2); text-align: end; }
    .bar [data-bad] { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) { .wrap { flex-wrap: wrap; } .wrap .tx { flex-basis: 100%; } }
  `];C([h()],m.prototype,"data",2);C([h()],m.prototype,"pane",2);C([h()],m.prototype,"message",2);C([h()],m.prototype,"failed",2);C([h()],m.prototype,"busy",2);m=C([x("shift-area-settings")],m);var Re=Object.defineProperty,Ae=Object.getOwnPropertyDescriptor,L=(e,s,t,r)=>{for(var i=r>1?void 0:r?Ae(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&Re(s,t,i),i};let $=class extends y{constructor(){super(...arguments),this.area=!1,this.summary=!0,this.pane="general"}render(){return l`${this.area?l`<shift-area-settings ?hidden=${this.summary}></shift-area-settings>`:v}
      <div class="panes" ?hidden=${!this.summary}>
        <sw-segmented block label=${a("panesLabel")} value=${this.pane} data-shift-settings-panes
          .options=${[{value:"general",label:a("paneGeneral"),attrs:{"data-pane":"general"}},{value:"auto",label:a("paneAuto"),attrs:{"data-pane":"auto"}}]}
          @change=${e=>{this.pane=e.detail.value}}></sw-segmented>
      </div>
      <div class="cards" ?hidden=${!this.summary} data-pane=${this.pane} @shift-settings-saved=${()=>void this.card?.load()}>
        <shift-settings-form data-shift-settings-page></shift-settings-form>
        <shift-delivery-card></shift-delivery-card>
      </div>`}};$.styles=O`
    :host { display: block; }
    [hidden] { display: none !important; }
    .panes { display: none; margin-block-end: var(--sw-s-3); max-inline-size: 48rem; }
    .cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-4); align-items: start; }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      .cards { grid-template-columns: minmax(0, 1fr); }
      .cards[data-pane='general'] shift-delivery-card, .cards[data-pane='auto'] shift-settings-form { display: none; }
    }
  `;L([_({type:Boolean})],$.prototype,"area",2);L([_({type:Boolean})],$.prototype,"summary",2);L([h()],$.prototype,"pane",2);L([fe("shift-delivery-card")],$.prototype,"card",2);$=L([x("shift-settings-page")],$);var Ue=Object.defineProperty,Ve=Object.getOwnPropertyDescriptor,Q=(e,s,t,r)=>{for(var i=r>1?void 0:r?Ve(s,t):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(i=(r?d(s,t,i):d(i))||i);return r&&i&&Ue(s,t,i),i};const F=()=>new URLSearchParams(window.location.hash.split("?")[1]).get("pane")==="summary";let R=class extends y{constructor(){super(...arguments),this.summary=F(),this.follow=()=>{this.summary=F()}}connectedCallback(){super.connectedCallback(),this.follow(),window.addEventListener("hashchange",this.follow),this.off=ue(()=>this.requestUpdate())}disconnectedCallback(){this.off?.(),window.removeEventListener("hashchange",this.follow),super.disconnectedCallback()}render(){const e=!!we()?.can_configure,s=e&&this.summary;return l`<sw-page heading=${s?o("סיכום ומסירת משמרת"):o("משמרת")} backHref=${s?"/system/shift":""}>
      <shift-settings-page .area=${e} .summary=${this.summary||!e}></shift-settings-page></sw-page>`}};Q([h()],R.prototype,"summary",2);R=Q([x("system-shift")],R);export{R as SystemShift};
