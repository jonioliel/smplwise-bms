import{n as O,o as p,a as y,rg as oe,z as C,rh as de,ri as le,Q as q,f7 as ce,b as d,kg as A,q as _,cy as D,E as x,A as v,gt as B,b1 as T,rj as K,rk as he,c as pe,rl as ve,et as fe,f9 as Z,j$ as we,aj as me,ap as ue,ed as ge,eR as be,f8 as $e}from"./index-Ih1h_j1B.js";import{t as o,f as Y,i as ye}from"./area-text-R6ywepi2.js";import{s as a,i as _e}from"./shift-handover-CONDcFuN.js";import{l as j}from"./live-B1oFNbKi.js";import{S as X,p as G}from"./shared-edit-tLRCOwGK.js";import{c as xe}from"./edit-conflict-box-Cgg9UZeq.js";import{y as ke}from"./edit-words-BAoIlJ1o.js";import{F as Se}from"./model-CHhiuX_0.js";import"./sw-pager-BJVGqZNw.js";import"./sw-table-szAMcF_s.js";import{i as U}from"./insights-DMgk9cJ_.js";import{h as Oe,n as ze}from"./edit-conflict-DW8Ih9-A.js";import"./need-stepper-B4Vut_Fg.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-edit-conflict-AHrt7bxE.js";import"./sub-area-rows-BKXiOibs.js";const V=O`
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
`;var Ce=Object.defineProperty,Ee=Object.getOwnPropertyDescriptor,k=(e,s,t,i)=>{for(var n=i>1?void 0:i?Ee(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&Ce(s,t,n),n};let w=class extends y{constructor(){super(...arguments),this.data=null,this.draft={},this.error="",this.note="",this.saving=!1,this.keepRaw=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await oe(),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error=""}catch(e){this.error=C(e)||a("sLoadError")}}v(e){return e in this.draft?this.draft[e]:this.data?.values[e]}keepValid(){const e=this.data?.ranges.keep_days,s=Number(this.keepRaw);return!!e&&this.keepRaw.trim()!==""&&Number.isInteger(s)&&s>=e.min&&s<=e.max}setKeep(e){this.keepRaw=e,this.note="",this.keepValid()&&(this.draft={...this.draft,keep_days:Number(e)})}async save(){if(!(!this.data||!this.keepValid()||!Object.keys(this.draft).length)){this.saving=!0;try{this.data=await de(this.draft),this.draft={},this.keepRaw=String(this.data.values.keep_days),this.error="",this.note=a("sSaved"),le(this.data.values.enabled,q("reports.shift")),ce(),this.dispatchEvent(new CustomEvent("shift-settings-saved",{bubbles:!0,composed:!0}))}catch(e){this.error=C(e)||a("sSaveError")}finally{this.saving=!1}}}render(){if(!this.data&&this.error)return d`<sw-state-panel state="error" heading=${a("sLoadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return d`<sw-state-panel state="loading"></sw-state-panel>`;const e=q("system.configure",!0),s=!!this.v("enabled"),t=String(this.v("default_hours")),i=this.data.ranges.keep_days,n=Object.keys(this.draft).length>0;return d`<div class="card" data-shift-settings>
      <div class="srow">
        <div class="tx"><b>${a("sEnabled")}</b><span>${a("sEnabledHint")}</span></div>
        <sw-toggle .checked=${j(s)} label=${a("sEnabled")} labelHidden data-setting="enabled" ?disabled=${!e}
          @change=${A(s,()=>{this.draft={...this.draft,enabled:!s},this.note=""})}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("sHours")}</b><span>${a("sHoursHint")}</span></div>
        <sw-segmented size="sm" label=${a("sHours")} value=${t} data-setting="default_hours" ?disabled=${!e}
          .options=${this.data.ranges.hours.map(r=>({value:String(r),label:a("esHours",{n:r}),attrs:{"data-hours":String(r)}}))}
          @change=${r=>{this.draft={...this.draft,default_hours:Number(r.detail.value)},this.note=""}}></sw-segmented>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("sKeep")}</b><span>${a("sKeepHint",{min:i.min,max:i.max})}</span></div>
        <input type="number" inputmode="numeric" min=${i.min} max=${i.max} step="1" .value=${this.keepRaw} aria-label=${a("sKeep")} data-setting="keep_days"
          aria-invalid=${this.keepValid()?"false":"true"} ?disabled=${!e} @input=${r=>this.setKeep(r.target.value)} />
        <span class="unit">${a("sDays")}</span>
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note||(e?"":a("sReadOnly"))}</span>
        ${e?d`<sw-button variant="primary" data-settings-save ?disabled=${!n||!this.keepValid()||this.saving} @click=${()=>void this.save()}>${a("sSave")}</sw-button>`:""}
      </div>
    </div>`}};w.styles=[V,O`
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
  `];k([p()],w.prototype,"data",2);k([p()],w.prototype,"draft",2);k([p()],w.prototype,"error",2);k([p()],w.prototype,"note",2);k([p()],w.prototype,"saving",2);k([p()],w.prototype,"keepRaw",2);w=k([_("shift-settings-form")],w);const Le=6;function Pe(e,s){return{...e,...s}}function Q(e,s){const t=[];return e.problems.includes("shift_off")&&t.push("shift_off"),!s.email_users.length&&!s.whatsapp_users.length&&t.push("no_recipients"),s.email_users.length&&!e.email_ready&&t.push("email_not_configured"),t}function Te(e,s,t=2,i){const n=new Set([...s.email_users,...s.whatsapp_users]),r=e.filter(h=>n.has(h.id)).map(h=>h.name);if(!r.length)return a("dWhoNone",void 0,i);const l=r.slice(0,t).join(", ");return r.length>t?a("dWhoMore",{names:l,n:r.length-t},i):l}function je(e,s,t){return t?[...new Set([...e,s])]:e.filter(i=>i!==s)}function E(e,s){return e==="not_permitted"?a("dNoRight",void 0,s):e==="shift_off"?a("dMiss_shift_off",void 0,s):e==="nothing_to_show"?a("dNothing",void 0,s):Se(e,s)}function De(e,s){return e.status==="failed"&&e.reason==="claimed"?{status:"sending",tone:"warn",detail:""}:{status:e.status,tone:e.status==="sent"?"ok":e.status==="failed"?"bad":e.status==="skipped"?"":"warn",detail:E(e.reason,s)}}function ee(e,s,t){return`${D(e.from,{timeZone:s,lang:t})} – ${D(e.to,{timeZone:s,lang:t})}`}function We(e,s){if(e.outcome==="nobody")return a("dNobody",void 0,s);if(e.outcome==="already_sent")return a("dAlready",void 0,s);if(e.outcome==="missed")return a("dMissed",void 0,s);const t=e.counts,i=t.failed+t.skipped;return[t.sent?a("dSent",{n:t.sent},s):"",t.waiting?a("dWaiting",{n:t.waiting},s):"",i?a("dNotSent",{n:i},s):""].filter(Boolean).join(", ")}function se(e,s,t=Le){const i=Math.max(1,_e(e.length,t)),n=Math.min(Math.max(1,s),i);return{rows:e.slice((n-1)*t,n*t),page:n,pages:i}}const R={enabled:{of:["enabled"]},when:{of:["when"]},at:{of:["at"]},unattended:{of:["unattended"]},email_users:{of:["email_users"],list:!0},whatsapp_users:{of:["whatsapp_users"],list:!0}},N=e=>({enabled:e.enabled,when:e.when,at:e.at,unattended:e.unattended,email_users:e.email_users,whatsapp_users:e.whatsapp_users});var He=Object.defineProperty,Me=Object.getOwnPropertyDescriptor,m=(e,s,t,i)=>{for(var n=i>1?void 0:i?Me(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&He(s,t,n),n};const te=O`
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
`,ae=e=>e,ie=e=>e;let b=class extends y{constructor(){super(...arguments),this.open=!1,this.data=null,this.config=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pick(e,s,t){this.config&&this.dispatchEvent(new CustomEvent("pick",{detail:{[e]:je(this.config[e],s,t)},bubbles:!0,composed:!0}))}render(){const{data:e,config:s}=this;if(!this.open||!e||!s)return v;const t=se(e.recipients,this.page),i=[{key:"name",label:a("dColName"),render:r=>d`<span class="t1"><bdi>${r.name}</bdi></span>${r.roles.length?d`<span class="t2">${r.roles.join(" · ")}</span>`:v}`},{key:"mail",label:a("dTestMail"),render:r=>{const l=s.email_users.includes(r.id),h=r.email_reach==="no_permission"?a("dNoRight"):U(`mailReach_${r.email_reach}`);return d`<span class="pick"><sw-checkbox data-pick-mail=${r.id} .checked=${l} ?disabled=${r.email_reach!=="ok"&&!l} label=${a("dPickMail",{name:r.name})} labelHidden
            @change=${c=>this.pick("email_users",r.id,B(c))}></sw-checkbox>
            <span class="t2">${r.email_reach==="ok"?d`<bdi>${r.email_hint}</bdi>`:h}</span></span>`}},{key:"wa",label:a("dTestWa"),render:r=>{const l=s.whatsapp_users.includes(r.id),h=r.reach==="ok"?"":r.reach==="no_permission"?a("dNoRight"):U(`reach_${r.reach}`);return d`<span class="pick"><sw-checkbox data-pick-wa=${r.id} .checked=${l} ?disabled=${r.reach!=="ok"&&!l} label=${a("dPickWa",{name:r.name})} labelHidden
            @change=${c=>this.pick("whatsapp_users",r.id,B(c))}></sw-checkbox>${h?d`<span class="t2">${h}</span>`:v}</span>`}}],n=e.ineligible;return d`<sw-sheet open wide heading=${a("dWho")} @close=${()=>this.close()} data-delivery-people>
      <sw-table bare static-rows keep-columns .columns=${ie(i)} .rows=${ae(t.rows)} .rowAttrs=${r=>({"data-person":String(r.id)})}></sw-table>
      ${n?d`<p class="note" data-ineligible>${n===1?a("dIneligibleOne"):a("dIneligible",{n})}</p>`:v}
      <div class="foot" slot="footer">
        ${t.pages>1?d`<sw-pager .page=${t.page} .pages=${t.pages} data-people-pager @page-change=${r=>{this.page=r.detail.page}}></sw-pager>`:v}
        <span class="sp"></span>
        <sw-button variant="primary" data-people-done @click=${()=>this.close()}>${a("dDone")}</sw-button>
      </div>
    </sw-sheet>`}};b.styles=te;m([x({type:Boolean,reflect:!0})],b.prototype,"open",2);m([x({attribute:!1})],b.prototype,"data",2);m([x({attribute:!1})],b.prototype,"config",2);m([p()],b.prototype,"page",2);b=m([_("shift-delivery-people")],b);let S=class extends y{constructor(){super(...arguments),this.open=!1,this.data=null,this.page=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=this.data?.last;if(!this.open||!this.data||!e)return v;const s=se(e.rows,this.page),t=[{key:"name",label:a("dColName"),render:i=>d`<span class="t1"><bdi>${i.recipient??E("no_user")}</bdi></span><span class="t2">${i.channel==="email"?a("dTestMail"):a("dTestWa")}</span>`},{key:"state",label:a("dColState"),render:i=>{const n=De(i);return d`<span class="chip" data-tone=${n.tone} data-status=${n.status}>${U(`st_${n.status}`)}</span>${n.detail?d`<span class="t2">${n.detail}</span>`:v}`}}];return d`<sw-sheet open wide heading=${a("dLast")} @close=${()=>this.close()} data-delivery-result>
      <p class="note" style="margin-block:0 var(--sw-s-2)"><bdi>${ee(e,this.data.zone,T(["en"]))}</bdi></p>
      <sw-table bare static-rows keep-columns .columns=${ie(t)} .rows=${ae(s.rows.map((i,n)=>({...i,id:String(n)})))}></sw-table>
      <div class="foot" slot="footer">
        ${s.pages>1?d`<sw-pager .page=${s.page} .pages=${s.pages} data-result-pager @page-change=${i=>{this.page=i.detail.page}}></sw-pager>`:v}
        <span class="sp"></span>
        <sw-button data-result-close @click=${()=>this.close()}>${a("hClose")}</sw-button>
      </div>
    </sw-sheet>`}};S.styles=te;m([x({type:Boolean,reflect:!0})],S.prototype,"open",2);m([x({attribute:!1})],S.prototype,"data",2);m([p()],S.prototype,"page",2);S=m([_("shift-delivery-result")],S);var Re=Object.defineProperty,Ne=Object.getOwnPropertyDescriptor,u=(e,s,t,i)=>{for(var n=i>1?void 0:i?Ne(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&Re(s,t,n),n};let f=class extends y{constructor(){super(...arguments),this.data=null,this.form=null,this.stale=!1,this.error="",this.note="",this.saving=!1,this.testing="",this.tested=null,this.sheet=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.show(await K()),this.error=""}catch(e){this.error=C(e)||a("sLoadError")}}show(e){this.data=e,this.form&&(this.form.changed.length||this.form.both.length)?this.form.moved(N(e.config)):this.form=new X(R,N(e.config))}change(e){this.form?.set(e),this.stale=!1,this.note="",this.error="",this.requestUpdate()}async save(){const e=this.form;if(!this.data||!e?.ready||this.saving)return;const[s,t]=[e.draft,e.changed];this.saving=!0,this.stale=!1,this.error="";try{this.data=await he(G(R,t,s),G(R,t,e.base)),e.saved(s,N(this.data.config)),this.note=a("sSaved")}catch(i){const n=i instanceof pe&&i.code==="changed_meanwhile"?await K().catch(()=>null):null;n?(this.show(n),this.stale=!0):this.error=C(i)||a("sSaveError")}finally{this.saving=!1}}async test(e){if(!this.testing){this.testing=e,this.tested=null;try{const s=await ve(e);this.tested=s.status==="sent"?{ok:!0,text:s.to?a("dTestSentTo",{a:s.to}):a("dTestSentWa")}:{ok:!1,text:a("dTestFailed",{why:E(s.reason)})}}catch(s){this.tested={ok:!1,text:C(s)||a("dTestFailed",{why:E("internal")})}}finally{this.testing=""}}}meanwhile(e,s){if(!s.theirs.length&&!s.both.length&&!this.stale)return v;const t={enabled:a("dTitle"),when:a("dWhen"),at:a("dAt"),unattended:a("dUnattended"),email_users:`${a("dWho")} · ${a("dTestMail")}`,whatsapp_users:`${a("dWho")} · ${a("dTestWa")}`},i=new Map(e.recipients.map(r=>[r.id,r.name]));return d`<div class="meanwhile">${xe(s,{label:r=>t[r],value:(r,l)=>{const h=l[r];return r==="when"?a(h==="morning"?"dWhenMorning":"dWhenHandover"):Array.isArray(h)?h.map(c=>i.get(c)??c).join(", "):typeof h=="boolean"?ke(h):h},disabled:this.saving,refused:this.stale,chosen:()=>this.requestUpdate()})}</div>`}stateLine(e,s,t){const i=Q(e,s);if(i.length&&(t||this.form?.changed.includes("enabled")))return d`<span class="bad" data-delivery-missing>${a("dMissing",{what:i.map(r=>a(`dMiss_${r}`)).join(", ")})}</span>`;if(!e.config.enabled)return d`<span data-delivery-state="off">${i.length?a("dMissing",{what:i.map(r=>a(`dMiss_${r}`)).join(", ")}):a("dOff")}</span>`;const n=e.next_send?` · ${a("dNext",{t:D(e.next_send,{timeZone:e.zone,lang:T(["en"])})})}`:"";return d`<span data-delivery-state="on">${e.config.when==="morning"?a("dOnMorning",{t:e.config.at}):a("dOnHandover")}${n}</span>`}testLine(e){if(this.testing)return d`<span>${a("dTestSending")}</span>`;if(this.tested)return d`<span class=${this.tested.ok?"":"bad"} data-test-result=${this.tested.ok?"sent":"failed"}>${this.tested.text}</span>`;const s=e.last_test;if(!s)return d`<span>${a("dTestHint")}</span>`;const t=D(s.at,{timeZone:e.zone,lang:T(["en"])});return d`<span data-test-last>${s.status==="sent"?a("dTestLastOk",{t}):a("dTestLastBad",{t,why:E(s.reason)})}</span>`}lastLine(e){const s=e.last;return s?d`<span data-last=${s.outcome}><bdi>${ee(s,e.zone,T(["en"]))}</bdi> · ${We(s)}</span>`:d`<span data-last="none">${a("dLastNone")}</span>`}render(){const e=this.data;if(!e&&this.error)return d`<sw-state-panel state="error" heading=${a("sLoadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`;const s=this.form;if(!e||!s)return d`<sw-state-panel state="loading"></sw-state-panel>`;const t=Pe(e.config,s.draft),i=t.enabled,n=i&&Q(e,t).length>0,r=t.when==="morning",l=this.meanwhile(e,s);return d`<div class="card" data-shift-delivery>
      ${l}
      <div class="srow">
        <div class="tx"><b>${a("dTitle")}</b>${this.stateLine(e,t,i)}</div>
        <sw-toggle .checked=${j(i)} label=${a("dTitle")} labelHidden data-delivery="enabled" @change=${A(i,()=>this.change({enabled:!i}))}></sw-toggle>
      </div>
      <div class="srow wide">
        <div class="tx"><b>${a("dWhen")}</b></div>
        <div class="ctl">
          ${r?d`<input type="time" lang=${fe()} aria-label=${a("dAt")} data-delivery="at" .value=${j(t.at)} required
            @change=${h=>{const c=h.target.value;c?this.change({at:c}):this.requestUpdate()}} />`:v}
          <sw-segmented size="sm" label=${a("dWhen")} value=${t.when} data-delivery="when"
            .options=${["handover","morning"].map(h=>({value:h,label:a(h==="morning"?"dWhenMorning":"dWhenHandover"),attrs:{"data-when":h}}))}
            @change=${h=>this.change({when:h.detail.value})}></sw-segmented>
        </div>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("dUnattended")}</b><span>${a(r?"dUnattendedMorning":"dUnattendedHandover")}</span></div>
        <sw-toggle .checked=${j(t.unattended)} label=${a("dUnattended")} labelHidden data-delivery="unattended" @change=${A(t.unattended,()=>this.change({unattended:!t.unattended}))}></sw-toggle>
      </div>
      <div class="srow">
        <div class="tx"><b>${a("dWho")}</b><span data-chosen>${Te(e.recipients,t)}</span></div>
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
        ${e.last?.rows.length?d`<sw-button data-delivery-details @click=${()=>{this.sheet="result"}}>${a("dDetails")}</sw-button>`:v}
      </div>
      <div class="foot ${l===v?"":"sticky"}">
        <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note}</span>
        <sw-button variant="primary" data-delivery-save ?disabled=${!s.ready||n||this.saving} @click=${()=>void this.save()}>${a("sSave")}</sw-button>
      </div>
    </div>
    <shift-delivery-people ?open=${this.sheet==="people"} .data=${e} .config=${t} @pick=${h=>this.change(h.detail)} @close=${()=>{this.sheet=""}}></shift-delivery-people>
    <shift-delivery-result ?open=${this.sheet==="result"} .data=${e} @close=${()=>{this.sheet=""}}></shift-delivery-result>`}};f.styles=[V,O`
    .tx span { overflow-wrap: anywhere; }
    .tx .bad { color: var(--sw-danger-text); }
    .meanwhile { padding-block-end: var(--sw-s-2); }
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
      /* while the card says what somebody else saved it is longer than a phone: the save row stays in view (the .foot.sticky look of styles/settings.ts) */
      .foot.sticky {
        position: sticky; inset-block-end: var(--sw-s-2); z-index: 3; padding: var(--sw-s-2); border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg); background: var(--sw-surface-solid); box-shadow: var(--sw-shadow-3);
      }
    }
    @media (max-width: 47.9375em) and (pointer: coarse) {
      input[type='time'] { min-block-size: var(--sw-s-10); }
    }
  `];u([p()],f.prototype,"data",2);u([p()],f.prototype,"stale",2);u([p()],f.prototype,"error",2);u([p()],f.prototype,"note",2);u([p()],f.prototype,"saving",2);u([p()],f.prototype,"testing",2);u([p()],f.prototype,"tested",2);u([p()],f.prototype,"sheet",2);f=u([_("shift-delivery-card")],f);var Ae=Object.defineProperty,Ue=Object.getOwnPropertyDescriptor,z=(e,s,t,i)=>{for(var n=i>1?void 0:i?Ue(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&Ae(s,t,n),n};const I=[{id:"on_shift",name:o("מי שבמשמרת עכשיו"),hint:o("כל העובדים של המשמרת הפעילה")},{id:"manager",name:o("מנהל הצוות"),hint:o("גם מחוץ למשמרת")},{id:"backup",name:o("הגיבוי"),hint:o("מי שהתראה עוברת אליו")},{id:"members",name:o("שאר העובדים בצוות"),hint:o("גם כשהם לא במשמרת")}],Ie={enabled:{of:["enabled"]},tell_changes:{of:["tell_changes"]},tell_nobody:{of:["tell_nobody"]},remind_workers:{of:["remind_workers"]},max_open:{of:["max_open"]},end_by:{of:["end_by"]},record:{of:["record"]},close:{of:["close"]},warn:{of:["warn"]},hours:{of:["hours"]}},Fe={enabled:o("צוותים, לוח ואירועים"),tell_changes:o("הודעה לעובד כשהשיבוץ שלו משתנה"),tell_nobody:o("הודעה למנהל הצוות כשאין מי שיבצע משימה"),remind_workers:o("תזכורת גם לעובדים בלי הרשאת תחזוקה"),max_open:o("בקשות החלפה פתוחות לעובד"),end_by:o("מי יכול לסיים משמרת"),record:o("מי רושם אירועים"),close:o("מי סוגר אירועים"),warn:o("אזהרה כשאין מספיק מנוחה"),hours:o("שעות מנוחה לפחות")},P=e=>({enabled:e.enabled,tell_changes:e.tell_changes,tell_nobody:e.tasks?.tell_nobody,remind_workers:e.tasks?.remind_workers,max_open:e.swaps?.max_open,end_by:e.end_by,record:e.events.record,close:e.events.close,warn:e.rest.warn,hours:e.rest.hours});function Ve(e,s){return e==="record"||e==="close"?I.filter(t=>s[e][t.id]).map(t=>t.name).join(", "):e==="end_by"?s.end_by==="manager"?o("רק מנהל הצוות"):o("כל מי שבמשמרת"):e==="hours"||e==="max_open"?String(s[e]):s[e]?o("פועל"):o("כבוי")}let g=class extends y{constructor(){super(...arguments),this.data=null,this.edit=null,this.pane="team",this.message="",this.failed=!1,this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(e=!1){try{const s=await Z.settings();this.data=s,e&&this.edit?this.edit.moved(P(s)):this.edit=new X(Ie,P(s))}catch(s){this.message=Y(s),this.failed=!0}}get draft(){const{data:e,edit:s}=this;if(!e||!s)return null;const{enabled:t,tell_changes:i,tell_nobody:n,remind_workers:r,max_open:l,end_by:h,record:c,close:W,warn:H,hours:M}=s.draft;return{...e,enabled:t,tell_changes:i,...n===void 0?{}:{tasks:{tell_nobody:n,remind_workers:r}},...l===void 0?{}:{swaps:{max_open:l}},...h?{end_by:h}:{},events:{record:c,close:W},rest:{...e.rest,warn:H,hours:M}}}set(e){this.draft&&this.edit?.set(P({...this.draft,...e})),this.requestUpdate(),this.message="",this.failed=!1}async save(){const{draft:e,edit:s}=this;if(!e||!s?.ready||this.busy)return;const t=(...n)=>n.some(r=>s.changed.includes(r)),i=s.draft;this.busy=!0;try{this.data=await Z.saveSettings({revision:e.revision,...t("enabled")?{enabled:e.enabled}:{},...t("tell_changes")?{tell_changes:e.tell_changes}:{},...t("tell_nobody","remind_workers")&&e.tasks?{tasks:{...t("tell_nobody")?{tell_nobody:e.tasks.tell_nobody}:{},...t("remind_workers")?{remind_workers:e.tasks.remind_workers}:{}}}:{},...t("max_open")&&e.swaps?{swaps:e.swaps}:{},...t("end_by")&&e.end_by?{end_by:e.end_by}:{},...t("record","close")?{events:e.events}:{},...t("warn","hours")?{rest:e.rest}:{}}),s.saved(i,P(this.data)),this.message=o("נשמר"),this.failed=!1,we()}catch(n){if(this.message=Y(n),this.failed=!0,!ye(n)||(await this.load(!0),!this.edit?.both.length))return;this.message="",this.failed=!1}finally{this.busy=!1}}box(e,s,t){const i=e.events[t],n=i[s.id]&&I.filter(r=>i[r.id]).length===1;return d`<span class="c"><sw-checkbox label=${`${s.name}, ${t==="record"?o("רישום"):o("סגירה")}`} labelHidden .checked=${i[s.id]} ?disabled=${n} data-may=${`${s.id}.${t}`}
      @change=${()=>this.set({events:{...e.events,[t]:{...i,[s.id]:!i[s.id]}}})}></sw-checkbox></span>`}render(){const e=this.draft;if(!e)return this.failed?d`<sw-state-panel state="error" heading=${o("ההגדרות לא נטענו")} hint=${this.message} actionLabel=${o("ניסיון נוסף")} @action=${()=>{this.failed=!1,this.load()}}></sw-state-panel>`:d`<sw-state-panel state="loading"></sw-state-panel>`;const s=this.edit,t=!!s?.changed.length||!!s?.both.length,i=(c,W,H,M)=>d`<sw-toggle .checked=${H} label=${W} labelHidden data-setting=${c} @change=${re=>M(ue(re))}></sw-toggle>`,n=e.short_rest_next_14_days,r=Oe(s),l=r&&matchMedia("(max-width: 74.9375em), (max-height: 68em)").matches,h=e.rest.hours===this.data?.rest.hours&&e.rest.warn===this.data.rest.warn;return d`<div class="panes" ?hidden=${l}><sw-segmented block label=${o("צוותים, אירועים והתראות")} value=${this.pane} data-area-panes .options=${[{value:"team",label:o("צוותים")},{value:"events",label:o("אירועים")},{value:"alerts",label:o("מנוחה והתראות")}]}
        @change=${c=>{this.pane=c.detail.value}}></sw-segmented></div>
      ${s&&r?ze(s,{labels:Fe,say:Ve,busy:this.busy,alone:l,changed:()=>this.requestUpdate()}):v}
      <div class="cards" data-pane=${this.pane} ?hidden=${l} data-shift-area-settings>
      <section class="card" data-card="team">
        <div class="srow" data-of="team"><div class="tx"><b>${o("צוותים, לוח ואירועים")}</b><span>${o("כבוי: נשארים רק הסיכום והמסירה")}</span></div>${i("area",o("צוותים, לוח ואירועים"),e.enabled,c=>this.set({enabled:c}))}</div>
        <div class="srow" data-of="team"><div class="tx"><b>${o("הודעה לעובד כשהשיבוץ שלו משתנה")}</b></div>${i("tell",o("הודעה לעובד כשהשיבוץ שלו משתנה"),e.tell_changes,c=>this.set({tell_changes:c}))}</div>
        ${e.tasks?d`<div class="srow" data-of="team"><div class="tx"><b>${o("הודעה למנהל הצוות כשאין מי שיבצע משימה")}</b><span>${o("משימת תחזוקה בשעה שאין בה איש במשמרת")}</span></div>${i("tell_nobody",o("הודעה למנהל הצוות כשאין מי שיבצע משימה"),e.tasks.tell_nobody,c=>this.set({tasks:{...e.tasks,tell_nobody:c}}))}</div>`:v}
        ${e.tasks?.remind_workers===void 0?v:d`<div class="srow" data-of="team"><div class="tx"><b>${o("תזכורת גם לעובדים בלי הרשאת תחזוקה")}</b><span>${o("עובד במשמרת יקבל הודעה על משימה של הצוות שלו. ההודעה לא פותחת לו גישה לתחזוקה. פועל רק כשתזכורות התחזוקה דלוקות.")}</span></div>${i("remind_workers",o("תזכורת גם לעובדים בלי הרשאת תחזוקה"),e.tasks.remind_workers,c=>this.set({tasks:{...e.tasks,remind_workers:c}}))}</div>`}
        <h2 data-of="events">${o("מי רושם וסוגר אירועים")}</h2>
        <div class="may" data-of="events"><span class="h"></span><span class="h">${o("רישום")}</span><span class="h">${o("סגירה")}</span>
          ${I.map(c=>d`<div class="tx"><b>${c.name}</b><span>${c.hint}</span></div>${this.box(e,c,"record")}${this.box(e,c,"close")}`)}</div>
        ${e.end_by?d`<div class="srow wrap" data-of="events"><div class="tx"><b>${o("מי יכול לסיים משמרת")}</b><span>${o("מנהל הצוות יכול תמיד")}</span></div><sw-segmented size="sm" label=${o("מי יכול לסיים משמרת")} value=${e.end_by} data-setting="end_by" .options=${[{value:"on_shift",label:o("כל מי שבמשמרת")},{value:"manager",label:o("רק מנהל הצוות")}]}
          @change=${c=>this.set({end_by:c.detail.value})}></sw-segmented></div>`:v}
        ${e.swaps?d`<div class="srow" data-of="team"><div class="tx"><b>${o("בקשות החלפה פתוחות לעובד")}</b></div>
          <need-stepper .value=${e.swaps.max_open} .min=${e.ranges.swaps_open?.[0]??1} .max=${e.ranges.swaps_open?.[1]??100} label=${o("בקשות החלפה פתוחות לעובד")} data-setting="swaps_open" @value=${c=>this.set({swaps:{max_open:c.detail}})}></need-stepper></div>`:v}</section>
      <section class="card" data-card="alerts">
        <div class="srow"><div class="tx"><b>${o("אזהרה כשאין מספיק מנוחה")}</b><span>${o("המשבץ רואה אזהרה ויכול לשמור בכל זאת")}</span></div>${i("rest",o("אזהרה כשאין מספיק מנוחה"),e.rest.warn,c=>this.set({rest:{...e.rest,warn:c}}))}</div>
        <div class="srow ${e.rest.warn?"":"off"}"><div class="tx"><b>${o("שעות מנוחה לפחות")}</b><span>${o("מסוף משמרת אחת עד תחילת הבאה")}</span></div>
          <need-stepper .value=${e.rest.hours} .min=${e.ranges.rest_hours[0]} .max=${e.ranges.rest_hours[1]} label=${o("שעות מנוחה")} ?disabled=${!e.rest.warn} data-setting="rest_hours" @value=${c=>this.set({rest:{...e.rest,hours:c.detail}})}></need-stepper></div>
        ${h?d`<p class="effect">${e.rest.warn?n?d`<b>${n===1?o("שיבוץ אחד עם אזהרה בשבועיים הקרובים."):o("{n} שיבוצים עם אזהרה בשבועיים הקרובים.",{n})}</b>`:o("בשבועיים הקרובים אין שיבוץ שמקבל אזהרה."):o("הבדיקה כבויה. אפשר לשבץ משמרת אחרי משמרת בלי אזהרה.")}</p>`:v}
        <h2>${o("התראה לכל המשמרת")}</h2>
        <div class="srow" data-setting="steps"><div class="tx"><b>${o("שלבי ההתראה")}</b><span>${o("אילו התראות, למי, ואחרי כמה דקות")}</span></div><a href="#/system/notifications?section=esc">${o("הסלמה")}</a></div>
        <div class="srow wrap"><div class="tx"><b>${o("מי שמקבל היום ולא במשמרת")}</b><span>${o("רואה את ההתראה באפליקציה, בלי צלצול")}</span></div></div>
        <div class="srow" data-setting="ring_everyone"><div class="tx"><b>${o("מצלצלות לכולם, גם למי שלא במשמרת")}: ${e.alerts.ring_everyone.length}</b><span>${o("מסמנים ליד ההתראה או ליד החוק")}</span></div>
          <a href="#/system/notifications">${o("התראות")}</a><a href="#/investigate/rules">${o("חוקים")}</a></div></section>
      <section class="card" data-card="summary"><div class="srow"><div class="tx"><b>${o("סיכום ומסירת משמרת")}</b><span>${o("אורך המשמרת בסיכום, שליחה אוטומטית וכמה זמן נשמרת ההיסטוריה")}</span></div>
        <sw-button size="sm" description=${o("סיכום ומסירת משמרת")} data-open-summary @click=${()=>me("/system/shift",{pane:"summary"})}>${o("פתיחה")}</sw-button></div></section></div>
      <div class="bar"><span role="status" ?data-bad=${this.failed}>${this.message||(t?o("יש שינויים שלא נשמרו"):"")}</span><sw-button variant="primary" ?disabled=${!s?.ready||this.busy} data-area-save @click=${()=>void this.save()}>${o("שמירה")}</sw-button></div>`}};g.styles=[V,O`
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
  `];z([p()],g.prototype,"data",2);z([p()],g.prototype,"pane",2);z([p()],g.prototype,"message",2);z([p()],g.prototype,"failed",2);z([p()],g.prototype,"busy",2);g=z([_("shift-area-settings")],g);var qe=Object.defineProperty,Be=Object.getOwnPropertyDescriptor,L=(e,s,t,i)=>{for(var n=i>1?void 0:i?Be(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&qe(s,t,n),n};let $=class extends y{constructor(){super(...arguments),this.area=!1,this.summary=!0,this.pane="general"}render(){return d`${this.area?d`<shift-area-settings ?hidden=${this.summary}></shift-area-settings>`:v}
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
  `;L([x({type:Boolean})],$.prototype,"area",2);L([x({type:Boolean})],$.prototype,"summary",2);L([p()],$.prototype,"pane",2);L([ge("shift-delivery-card")],$.prototype,"card",2);$=L([_("shift-settings-page")],$);var Ke=Object.defineProperty,Ze=Object.getOwnPropertyDescriptor,ne=(e,s,t,i)=>{for(var n=i>1?void 0:i?Ze(s,t):s,r=e.length-1,l;r>=0;r--)(l=e[r])&&(n=(i?l(s,t,n):l(n))||n);return i&&n&&Ke(s,t,n),n};const J=()=>new URLSearchParams(window.location.hash.split("?")[1]).get("pane")==="summary";let F=class extends y{constructor(){super(...arguments),this.summary=J(),this.follow=()=>{this.summary=J()}}connectedCallback(){super.connectedCallback(),this.follow(),window.addEventListener("hashchange",this.follow),this.off=be(()=>this.requestUpdate())}disconnectedCallback(){this.off?.(),window.removeEventListener("hashchange",this.follow),super.disconnectedCallback()}render(){const e=!!$e()?.can_configure,s=e&&this.summary;return d`<sw-page heading=${s?o("סיכום ומסירת משמרת"):o("משמרת")} backHref=${s?"/system/shift":""}>
      <shift-settings-page .area=${e} .summary=${this.summary||!e}></shift-settings-page></sw-page>`}};ne([p()],F.prototype,"summary",2);F=ne([_("system-shift")],F);export{F as SystemShift};
