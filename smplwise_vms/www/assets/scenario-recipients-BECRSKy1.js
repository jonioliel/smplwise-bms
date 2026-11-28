import{cM as f,j as T,z as v,a as I,b as i,A as d,aj as m,m as A,k as h,fe as es,bz as ts,bA as as,qb as is,ci as rs,o as ns,br as os,bs as ls,bt as ds,bu as cs,bg as _,F as C,bw as H,cd as ps}from"./index-D6hrN3uS.js";import{d as o,c as $,e as us,f as hs}from"./automations-demo-DexiVV9u.js";import{a as P}from"./automations-glass-Bbr2Y6KU.js";import{a as j}from"./glass-CSPCiHzQ.js";import{w as W,f as Z,e as E,g as fs,o as D,c as q,h as vs,r as F,k as bs,j as ms,l as $s,n as gs}from"./automations-logic-CrBew_sZ.js";import{a0 as G,T as g,r as ys,a1 as ws,a2 as xs,a3 as ks,a4 as _s,a5 as zs,a6 as Cs,n as Os,a7 as Rs,a8 as Ss,a9 as Ts,x as Is}from"./automations-BVCaFQWI.js";import{l as As}from"./live-BR2BPlzs.js";import{t as r}from"./automation-DQKAgSgh.js";var Ds=Object.defineProperty,Bs=Object.getOwnPropertyDescriptor,O=(s,e,t,a)=>{for(var n=a>1?void 0:a?Bs(e,t):e,c=s.length-1,l;c>=0;c--)(l=s[c])&&(n=(a?l(e,t,n):l(n))||n);return a&&n&&Ds(e,t,n),n};const Es={single:f("ריצה אחת בכל פעם"),restart:f("התחלה מחדש"),queued:f("בתור"),parallel:f("במקביל")};let w=class extends I{constructor(){super(...arguments),this.trace=null,this.mode=null,this.now=new Date,this.timeZone=void 0}connectedCallback(){super.connectedCallback(),j(this)}resultChip(s,e){return i`<span class=${`chip ${s==="ok"?"ok":s==="error"?"bad":s==="running"?"info":""}`} data-trace-result=${s}>${e}</span>`}statusIcon(s){return s.status==="ok"?o("check"):s.status==="bad"?o("close"):s.status==="run"?o("play"):s.status==="info"?o("bolt"):o("minus")}vars(s){return s.length?i`<div class="vars">${s.map(([e,t])=>i`<span><bdi>${e}</bdi>: <b>${t}</b></span>`)}</div>`:d}row(s,e="",t){const a=s.depth>0?`margin-inline-start:${Math.min(s.depth,4)*14}px`:"";return i`<div class=${`row ${s.status} ${s.depth>0?"nest":""} ${e}`} style=${a} data-trace-row=${s.path}>
      <span class="st">${this.statusIcon(s)}</span>
      <div class="tx">${m(s.sentence)}${s.error?i`<div class="err">${s.error}</div>`:d}</div>
      <div class="meta">${s.time?i`<span>${s.time}</span>`:d}${s.duration?i`<span>${s.duration}</span>`:d}</div>
      <code class="path">${s.path}</code>
      ${this.vars(t??s.vars)}
    </div>`}render(){const s=this.trace;if(!s)return d;const e=G(s,{timeZone:this.timeZone}),t=W(s.at,this.now,this.timeZone).replace(/\s\d\d:\d\d$/,"");return i`
      <div class="sentence" data-trace-sentence>${o("help")}<div>${e.sentence}</div></div>
      <dl class="sum" data-trace-summary>
        <dt>${f("תוצאה")}</dt><dd>${this.resultChip(e.result.id,e.result.label)}</dd>
        <dt>${f("התחלה")}</dt><dd>${t} ${e.trigger.time??e.at}</dd>
        ${e.duration?i`<dt>${f("משך")}</dt><dd>${e.duration}</dd>`:d}
        <dt>${f("הופעלה על ידי")}</dt><dd>${e.who}</dd>
        ${this.mode?i`<dt>${f("מצב")}</dt><dd>${Es[this.mode]??this.mode}</dd>`:d}
      </dl>
      <div class="sec" data-trace-trigger>
        <h5>${o("bolt")}${f("טריגר")}</h5>
        ${this.row({...e.trigger,status:"info"},"",Ns(s))}
      </div>
      <div class="sec" data-trace-conditions>
        <h5>${o("help")}${f("תנאים")}${e.counts.conditions?i`<span class="cnt">${f("עברו {done}/{total}",{done:e.counts.conditions_passed,total:e.counts.conditions})}</span>`:d}</h5>
        ${e.conditions.length?e.conditions.map(a=>this.row(a)):i`<div class="skip-note">${f("אין תנאים")}</div>`}
      </div>
      <div class="sec" data-trace-steps>
        <h5>${o("play")}${f("פעולות")}${e.counts.steps?i`<span class="cnt">${f("בוצעו {done}/{total}",{done:e.counts.steps_done,total:e.counts.steps})}</span>`:d}</h5>
        ${e.steps.length?e.steps.map(a=>this.row(a)):i`<div class="skip-note">${f("לא בוצעו פעולות")}</div>`}
      </div>`}};w.styles=[...P,T`
    :host {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    .sum {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 8px 16px;
      padding: 12px 16px;
      border-radius: var(--dv-radius-md);
      background: var(--dv-surface);
      border: 1px solid var(--dv-border);
      font-size: var(--sw-fs-base);
    }
    .sum dt {
      color: var(--dv-text-2);
    }
    .sum dd {
      margin: 0;
      font-variant-numeric: tabular-nums;
      min-inline-size: 0;
    }
    .sec {
      border-radius: var(--dv-radius-md);
      background: var(--dv-surface);
      border: 1px solid var(--dv-border);
      overflow: hidden;
    }
    .sec > h5 {
      margin: 0;
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      font-size: var(--sw-fs-sm);
      font-weight: 600;
      color: var(--dv-text-2);
      background: var(--dv-surface-3);
    }
    .sec > h5 .ic {
      font-size: var(--sw-fs-md);
    }
    .sec > h5 .cnt {
      margin-inline-start: auto;
      font-variant-numeric: tabular-nums;
    }
    .row {
      display: grid;
      grid-template-columns: 30px minmax(0, 1fr) auto;
      gap: 4px 12px;
      align-items: start;
      padding: 10px 14px;
      border-block-start: 1px solid var(--dv-border);
    }
    .sec > h5 + .row {
      border-block-start: 0;
    }
    .row .st {
      grid-row: 1 / span 2;
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      background: var(--dv-surface-3);
      color: var(--dv-text-2);
    }
    .row .st .ic {
      font-size: var(--sw-fs-lg);
    }
    .row.ok .st {
      background: var(--dv-success-soft);
      color: var(--au-ok-text);
    }
    .row.bad .st {
      background: var(--dv-danger-soft);
      color: var(--dv-danger);
    }
    .row.run .st {
      background: var(--dv-accent-soft);
      color: var(--dv-accent-text);
    }
    .row.info .st {
      background: var(--dv-warning-soft);
      color: var(--au-warn-text);
    }
    .row .tx {
      font-size: var(--sw-fs-md);
      line-height: 1.45;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .row.skip .tx {
      color: var(--dv-text-2);
    }
    .row .err {
      color: var(--dv-danger);
      font-size: var(--sw-fs-base);
      margin-block-start: 2px;
    }
    .row .meta {
      grid-row: 1 / span 2;
      grid-column: 3;
      text-align: end;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
      font-variant-numeric: tabular-nums;
      display: flex;
      flex-direction: column;
      gap: 2px;
      direction: ltr;
      unicode-bidi: isolate;
    }
    .row .meta code,
    .row .path {
      font-family: var(--sw-font-mono, ui-monospace, 'SF Mono', Menlo, monospace);
      font-size: var(--sw-fs-xs);
      color: var(--dv-text-2);
      direction: ltr;
      unicode-bidi: isolate;
    }
    .row .path {
      grid-column: 2;
      text-align: start;
    }
    .vars {
      grid-column: 2;
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-block-start: 4px;
    }
    .vars span {
      font-family: var(--sw-font-mono, ui-monospace, 'SF Mono', Menlo, monospace);
      font-size: var(--sw-fs-xs);
      padding: 2px 8px;
      border-radius: var(--sw-r-xs);
      background: var(--dv-surface-3);
      color: var(--dv-text);
      direction: ltr;
      unicode-bidi: isolate;
    }
    .vars span b {
      font-weight: 700;
    }
    .row.nest {
      border-inline-start: 2px solid var(--dv-border);
    }
    .skip-note {
      padding: 10px 14px;
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
    }
    .vlist {
      padding: 10px 14px;
    }
    .vlist .vars {
      grid-column: auto;
      margin: 0;
    }
  `];O([v({attribute:!1})],w.prototype,"trace",2);O([v()],w.prototype,"mode",2);O([v({attribute:!1})],w.prototype,"now",2);O([v()],w.prototype,"timeZone",2);w=O([A("run-trace")],w);function Ns(s){return G(s).variables}var Ps=Object.defineProperty,js=Object.getOwnPropertyDescriptor,R=(s,e,t,a)=>{for(var n=a>1?void 0:a?js(e,t):e,c=s.length-1,l;c>=0;c--)(l=s[c])&&(n=(a?l(e,t,n):l(n))||n);return a&&n&&Ps(e,t,n),n};const B=(s,e,t)=>Math.min(t,Math.max(e,s));let x=class extends I{constructor(){super(...arguments),this.fields=[],this.values=null,this.entityChoices={},this.current={}}willUpdate(s){(s.has("fields")||s.has("values"))&&(this.current={...Z(this.fields),...this.values??{}})}connectedCallback(){super.connectedCallback(),j(this)}set(s,e){this.current={...this.current,[s]:e},this.dispatchEvent(new CustomEvent("change",{detail:{values:{...this.current},valid:E(this.fields,this.current).length===0},bubbles:!0,composed:!0}))}num(s){const e=s.selector,t=e.step??1,a=typeof this.current[s.key]=="number"?this.current[s.key]:Number(e.min);return i`<div class="stepper" role="group" aria-label=${s.name}>
      <button type="button" aria-label=${f("פחות")} data-field-minus=${s.key} ?disabled=${a<=e.min} @click=${()=>this.set(s.key,B(Math.round((a-t)*1e3)/1e3,e.min,e.max))}>${o("minus")}</button>
      <input type="number" inputmode="decimal" min=${e.min} max=${e.max} step=${t} .value=${String(a)} aria-label=${s.name} data-field=${s.key} @change=${n=>{const c=Number(n.target.value);Number.isFinite(c)&&this.set(s.key,B(c,e.min,e.max))}} />
      ${e.unit?i`<small>${e.unit}</small>`:d}
      <button type="button" aria-label=${f("יותר")} data-field-plus=${s.key} ?disabled=${a>=e.max} @click=${()=>this.set(s.key,B(Math.round((a+t)*1e3)/1e3,e.min,e.max))}>${o("plus")}</button>
    </div>`}control(s){const e=s.selector,t=this.current[s.key];switch(e.kind){case"number":return this.num(s);case"boolean":return i`<sw-toggle .checked=${As(t===!0)} label=${s.name} labelHidden data-field=${s.key} @change=${es(t===!0,()=>this.set(s.key,t!==!0))}></sw-toggle>`;case"select":return i`<select class="inp" aria-label=${s.name} data-field=${s.key} @change=${a=>this.set(s.key,a.target.value)}>${e.options.map(a=>i`<option value=${a} ?selected=${t===a}>${a}</option>`)}</select>`;case"text":return i`<input class="inp" type="text" maxlength=${e.max??200} .value=${typeof t=="string"?t:""} aria-label=${s.name} data-field=${s.key} @input=${a=>this.set(s.key,a.target.value)} />`;case"entity":{const a=this.entityChoices[s.key]??[],n=(Array.isArray(s.default)?s.default:s.default?[s.default]:[]).map(String),c=[...a,...n.filter(b=>!a.some(z=>z.value===b)).map(b=>({value:b,label:b.split(".").slice(1).join(".").replace(/_/g," ")}))],l=Array.isArray(t)?String(t[0]??""):String(t??"");return i`<select class="inp" aria-label=${s.name} data-field=${s.key} @change=${b=>{const z=b.target.value;this.set(s.key,Array.isArray(s.default)?[z]:z)}}>${c.map(b=>i`<option value=${b.value} ?selected=${l===b.value}>${b.label}</option>`)}</select>`}default:return d}}render(){const s=new Set(E(this.fields,this.current)),e=this.fields.filter(t=>t.selector.kind!=="locked");return e.length?i`<div class="form" data-script-form>${e.map(t=>i`<div class=${`f ${s.has(t.key)?"bad":""}`} data-field-row=${t.key}><span class="nm">${t.name}${t.required?" *":""}</span>${this.control(t)}</div>`)}</div>`:d}};x.styles=[...P,T`
    :host {
      display: block;
    }
    .form {
      display: flex;
      flex-direction: column;
      border-radius: var(--dv-radius-md);
      background: var(--dv-surface);
      border: 1px solid var(--dv-border);
      padding: 4px 16px;
    }
    .f {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      min-block-size: 64px;
      border-block-end: 1px solid var(--dv-border);
      flex-wrap: wrap;
      padding-block: 8px;
    }
    .f:last-child {
      border-block-end: 0;
    }
    .f > .nm {
      font-size: var(--sw-fs-md);
      font-weight: 600;
    }
    .f > .nm small {
      display: block;
      font-size: var(--sw-fs-sm);
      font-weight: 500;
      color: var(--dv-text-2);
    }
    .f.bad .nm {
      color: var(--dv-danger);
    }
    .stepper {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      block-size: 44px;
      padding: 3px;
      border-radius: var(--dv-radius-control);
      background: var(--dv-surface-3);
    }
    .stepper button {
      inline-size: 38px;
      block-size: 38px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      display: grid;
      place-items: center;
      color: var(--dv-text);
    }
    .stepper button:hover {
      background: var(--mm-seg-thumb);
      box-shadow: var(--dv-shadow-control);
    }
    .stepper button[disabled] {
      opacity: 0.35;
      pointer-events: none;
    }
    .stepper input {
      inline-size: 54px;
      text-align: center;
      border: 0;
      background: transparent;
      font: inherit;
      font-weight: 700;
      font-size: var(--sw-fs-lg);
      color: var(--dv-text);
      font-variant-numeric: tabular-nums;
      -moz-appearance: textfield;
      appearance: textfield;
    }
    .stepper input:focus-visible {
      outline: 2px solid var(--dv-focus);
      border-radius: var(--sw-r-sm);
    }
    .stepper small {
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
      margin-inline-end: 4px;
    }
    .inp {
      min-inline-size: 150px;
      max-inline-size: 100%;
    }
  `];R([v({attribute:!1})],x.prototype,"fields",2);R([v({attribute:!1})],x.prototype,"values",2);R([v({attribute:!1})],x.prototype,"entityChoices",2);R([h()],x.prototype,"current",2);x=R([A("script-fields-form")],x);var L=Object.freeze,Q=Object.defineProperty,Ms=Object.getOwnPropertyDescriptor,u=(s,e,t,a)=>{for(var n=a>1?void 0:a?Ms(e,t):e,c=s.length-1,l;c>=0;c--)(l=s[c])&&(n=(a?l(e,t,n):l(n))||n);return a&&n&&Q(e,t,n),n},qs=(s,e)=>L(Q(s,"raw",{value:L(s.slice())})),V;const Fs={single:r("התעלם"),restart:r("התחל מחדש"),queued:r("המתן בתור"),parallel:r("הרץ במקביל")},Ls={conditions:r("אם"),if:r("אם"),then:r("אז"),else:r("אחרת"),default:r("אחרת"),sequence:r("אז")};let p=class extends I{constructor(){super(...arguments),this.kind="automation",this.itemId="",this.open=!1,this.view="detail",this.runId="",this.trash=!1,this.status=null,this.now=new Date,this.phase="loading",this.item=null,this.errorText="",this.runs=null,this.trace=null,this.traceBusy=!1,this.traceError="",this.versions=null,this.action="",this.dry=null,this.dryBusy=!1,this.busy=!1,this.confirm=null,this.enableOffer=null,this.copyName="",this.restoring=null,this.conflict=null,this.values={},this.valid=!0,this.trashRows=null,this.choices={},this.loadedKey="",this.close=()=>{this.enableOffer=null,this.fire("drawer-close")}}connectedCallback(){super.connectedCallback(),j(this)}willUpdate(s){const e=`${this.open}|${this.trash}|${this.kind}|${this.itemId}`;this.open&&e!==this.loadedKey?(this.loadedKey=e,this.dry=null,this.conflict=null,this.confirm=null,this.runs=null,this.versions=null,this.trace=null,this.trash?this.loadTrash():this.itemId&&this.load()):!this.open&&this.loadedKey&&(this.loadedKey=""),this.open&&!this.trash&&(s.has("view")||s.has("runId"))&&this.item&&this.loadView()}async refresh(){if(this.trash)return this.loadTrash();this.itemId&&await this.load(!0)}async load(s=!1){s||(this.phase="loading",this.item=null);try{const e=await $().get(this.kind,this.itemId);if(this.item=e,this.phase="ready",this.errorText="",e.kind==="script"){const t=e.draft.fields;(!s||!Object.keys(this.values).length)&&(this.values=Z(t)),this.valid=E(t,this.values).length===0,this.loadChoices(t.filter(a=>a.selector.kind==="entity").length>0)}this.loadRuns(),this.applyAction(),await this.loadView()}catch(e){const t=g(e);t.status===404?this.phase="missing":t.status===403?this.phase="forbidden":(this.phase="error",this.errorText=t.message)}}async loadChoices(s){if(s)try{const e=await $().catalog(),t={};for(const a of(this.item?.draft).fields){if(a.selector.kind!=="entity")continue;const n=a.selector.domains;t[a.key]=e.entities.filter(c=>!n.length||n.includes(c.domain)).map(c=>({value:c.entity_id,label:c.name}))}this.choices=t}catch{this.choices={}}}async loadRuns(){if(!(!this.item||this.item.kind==="scene"))try{this.runs=await $().runs(this.item.kind,this.item.id)}catch{this.runs=[]}}async loadView(){if(this.item){if(this.view==="dryrun"&&!this.dry&&!this.dryBusy&&this.dryRun(),this.view==="versions"&&!this.versions)try{this.versions=await $().versions(this.item.kind,this.item.id)}catch{this.versions=[]}if(this.view==="trace"){this.runs||await this.loadRuns();const s=this.runId||this.runs?.[0]?.run_id||"";if(!s){this.trace=null;return}if(this.trace?.run_id===s)return;this.traceBusy=!0,this.traceError="";try{this.trace=await $().runTrace(this.item.kind,this.item.id,s)}catch(e){this.traceError=g(e).message,this.trace=null}finally{this.traceBusy=!1}}}}async loadTrash(){this.phase="loading";try{this.trashRows=await $().trash(),this.phase="ready"}catch(s){this.errorText=g(s).message,this.phase="error"}}fire(s,e){this.isConnected&&this.dispatchEvent(new CustomEvent(s,{detail:e,bubbles:!0,composed:!0}))}say(s,e="ok",t){this.fire("result",{text:s,tone:e,action:t})}go(s,e=""){this.fire("view-change",{view:s,run:e})}failed(s){const e=g(s);return e.kind==="conflict"&&e.current&&(this.conflict=e.current),this.say(e.message,"error"),e}async run(s=!1){const e=this.item;if(!(!e||this.busy)){if(!s&&ys(e)){this.confirm="run";return}this.confirm=null,this.busy=!0;try{e.kind==="script"?await ws(e.id,this.values,{confirm:s||void 0}):await xs(e.id,{skip_condition:!0,confirm:s||void 0}),this.say(e.kind==="script"?r("הבקשה להפעלת הסקריפט נשלחה"):r("האוטומציה הורצה")),this.fire("changed",{id:e.id}),window.setTimeout(()=>void this.load(!0),250)}catch(t){g(t).kind==="confirm"&&!s?this.confirm="run":this.failed(t)}finally{this.busy=!1}}}async stop(){const s=this.item;if(!(!s||this.busy)){this.busy=!0;try{await ks(s.id),this.say(r("הסקריפט נעצר")),this.fire("changed",{id:s.id}),await this.load(!0)}catch(e){this.failed(e)}finally{this.busy=!1}}}async dryRun(){const s=this.item;if(!(!s||this.dryBusy)){this.dry=null,this.dryBusy=!0;try{this.dry=await $().dryRun(s.kind,s.id)}catch(e){this.say(g(e).message,"error"),this.go("detail")}finally{this.dryBusy=!1}}}applyAction(){const s=this.item,e=this.action;if(!s||!e)return;const t=fs(e,s.can);t==="copy"&&(this.copyName=r("{name} (עותק)",{name:s.name})),t&&(this.confirm=t),this.fire("action-done")}async doDelete(){const s=this.item;if(!(!s||this.busy)){this.busy=!0;try{const e=await _s(s.kind,s.id,s.revision,{confirm:!0});this.confirm=null,this.fire("deleted",{trash_id:e.trash_id,name:s.name,kind:s.kind,id:s.id})}catch(e){this.confirm=null,this.failed(e)}finally{this.busy=!1}}}async doCopy(){const s=this.item,e=this.copyName.trim();if(!(!s||!e||this.busy)){this.busy=!0;try{const t=await zs(s.kind,s.id,e);this.confirm=null,this.enableOffer=D(t.item)?t.item:null,t.item?this.fire("copied",{item:t.item}):this.say(r("נשמר"),"ok")}catch(t){this.confirm=null,this.failed(t)}finally{this.busy=!1}}}async doRestore(){const s=this.item,e=this.restoring;if(!(!s||!e||this.busy)){this.busy=!0;try{await $().restoreVersion(s.kind,s.id,e.version_id,{base_revision:s.revision,client_request_id:rs()}),this.confirm=null,this.restoring=null,this.versions=null,this.say(r("הגרסה שוחזרה")),this.fire("changed",{id:s.id}),await this.load(!0),await this.loadView()}catch(t){this.confirm=null,this.failed(t)}finally{this.busy=!1}}}async restoreFromTrash(s){if(!this.busy){this.busy=!0;try{const e=await $().restoreTrash(s.trash_id,{client_request_id:`restore-${s.trash_id}-${Date.now()}`});this.enableOffer=D(e.item)?e.item:null,this.say(this.enableOffer?r('"{name}" שוחזר. הוא כבוי עד שתפעילו אותו.',{name:s.name}):r('"{name}" שוחזר',{name:s.name})),this.fire("changed",{id:e.item?.id??s.config_id}),this.trashRows=(this.trashRows??[]).filter(t=>t.trash_id!==s.trash_id)}catch(e){this.say(g(e).message,"error")}finally{this.busy=!1}}}async enableNow(s=!1){const e=this.enableOffer;if(!(!e||this.busy)){if(!s&&e.unknown_effects){this.confirm="enable";return}this.confirm=null,this.busy=!0;try{await Cs(e.id,!0,{confirm:s||void 0}),this.enableOffer=null,this.say(r('"{name}" הופעל',{name:e.name})),this.fire("changed",{id:e.id}),this.item?.id===e.id&&this.load(!0)}catch(t){Os(t)&&!s?this.confirm="enable":this.failed(t)}finally{this.busy=!1}}}enableOfferBanner(){const s=this.enableOffer;return i`<div class="banner info" data-drawer-enable-offer>${o("info")}<div><b>${r('"{name}" כבוי עד שתפעילו אותו.',{name:s.name})}</b></div><button type="button" class="btn sm" data-drawer-enable-now ?disabled=${this.busy} @click=${()=>void this.enableNow()}>${o("play")}${r("הפעל עכשיו")}</button></div>`}enableDialog(){const s=this.enableOffer;if(this.confirm!=="enable"||!s)return d;const e=q(s);return i`<sw-dialog open heading=${r("להפעיל?")} data-dialog="enable" @close=${()=>this.confirm=null}>
      <div class="dlgform">${e?i`<p>${e}</p>`:d}<div class="dlgrow"><button type="button" class="btn" @click=${()=>this.confirm=null}>${r("ביטול")}</button><button type="button" class="btn primary" data-dialog-ok ?disabled=${this.busy} @click=${()=>void this.enableNow(!0)}>${r("הפעל")}</button></div></div></sw-dialog>`}async purge(s){if(!this.busy){this.busy=!0;try{await $().purgeTrash(s.trash_id),this.trashRows=(this.trashRows??[]).filter(e=>e.trash_id!==s.trash_id),this.say(r('"{name}" נמחק לצמיתות',{name:s.name}))}catch(e){this.say(g(e).message,"error")}finally{this.busy=!1}}}blockRow(s,e=!1,t=""){const a=s.kind==="locked",n=a&&Rs(s);return i`<div class=${`blk${a?" locked":""}${e?" nested":""}`} data-block=${s.uid} data-block-kind=${s.kind}>
      <span class="bi">${o(us(s))}</span>
      <span class="bt">${t?i`<small>${t}</small>`:d}${m(a?`${s.label}${s.sentence&&s.sentence!==s.label?` · ${s.sentence}`:""}`:s.sentence)}</span>
      ${n?i`<span class="chip warn" data-chip="schedules">${o("calendar")}${r("שולט בתזמונים")}</span>`:d}
      ${a&&s.sensitive?i`<span class="chip sens">${o("shield")}${r("רגישה")}</span>`:d}
    </div>`}nestedRows(s,e=0){if(e>=2)return[];const t=[];for(const a of Ss(s)){const n=a.name.split(".").pop()??a.name;a.blocks.forEach((c,l)=>{t.push(this.blockRow(c,!0,l===0?Ls[n]??"":"")),t.push(...this.nestedRows(c,e+1))})}return t}section(s,e,t,a){return a.length?i`<section class="sect" data-section=${s}>
      <h4><span class=${`tag t${s}`}>${o(t)}</span>${e} <span class="num">${a.length}</span></h4>
      ${a.map(n=>i`${this.blockRow(n)}${this.nestedRows(n)}`)}
    </section>`:d}banners(s){const e=[],t=Ts(s);if(this.conflict&&e.push(i`<div class="banner warn" role="alert" data-drawer-conflict>${o("warning")}<div><b>${r("הפריט שונה במקום אחר")}</b><small>${r("טענו את הגרסה העדכנית והחליטו מה לשמור.")}</small></div><button type="button" class="btn sm" data-conflict-reload @click=${()=>{this.conflict=null,this.load(!0)}}>${r("טען מחדש")}</button></div>`),t){const a=t.code==="yaml_managed"||t.code==="no_config_id";e.push(i`<div class=${`banner ${a?"warn":"info"}`} data-drawer-readonly=${t.code}>${o(a?"eye":t.code==="delegation_off"?"lock":"eye")}<div><b>${a?r("מוגדרת בקובץ תצורה"):t.text}</b>${a?i`<small>${r("לצפייה בלבד. עריכה: בתשתית המערכת.")}</small>`:d}</div></div>`)}return s.state==="invalid"&&e.push(i`<div class="banner bad" data-drawer-invalid>${o("warning")}<div><b>${r("לא פעילה – שגיאה בהגדרה")}</b>${s.warnings.find(a=>a.code==="invalid_config")?.message?i`<small>${s.warnings.find(a=>a.code==="invalid_config").message}</small>`:d}</div></div>`),this.enableOffer?.id===s.id&&D(s)&&e.push(this.enableOfferBanner()),s.warnings.some(a=>a.code==="changed_outside")&&e.push(i`<div class="banner info" data-drawer-outside>${o("history")}<div><b>${r("שונתה מחוץ למערכת")}</b></div><button type="button" class="btn sm" @click=${()=>this.go("versions")}>${r("גרסאות")}</button></div>`),i`${e}`}detail(s){const e=s.kind==="script",t=s.draft,a=Is(s.draft).length,n=vs(s,{sensitiveWarning:this.status?.ui.sensitive_warning!==!1}),c=s.targets.filter((l,b,z)=>z.findIndex(ss=>ss.entity_id===l.entity_id)===b);return i`<div class="stack" data-drawer-detail>
      ${this.banners(s)}
      ${s.sentence?i`<div class="sentence" data-drawer-sentence>${o("bolt")}<div>${s.sentence}${s.description?i`<small>${s.description}</small>`:d}</div></div>`:d}
      ${n.length||s.mode?i`<div class="chips">${s.mode?i`<span class="chip" data-chip="mode">${Fs[s.mode]}</span>`:d}${n.filter(l=>l.id!=="read_only").map(l=>i`<span class=${`chip ${l.id==="sensitive"?"sens":l.tone==="bad"?"bad":l.tone==="warn"?"warn":""}`} data-chip=${l.id}>${o(l.id==="sensitive"?"shield":l.id==="locked"?"lock":"warning")}${l.label}</span>`)}</div>`:d}
      ${e&&t.fields?.some(l=>l.selector.kind!=="locked")?i(V||(V=qs(["<script-fields-form .fields="," .values="," .entityChoices="," @change=","><\/script-fields-form>"])),t.fields,this.values,this.choices,l=>{this.values=l.detail.values,this.valid=l.detail.valid}):d}
      ${e?this.section(3,r("אז"),"play",t.sequence??[]):i`${this.section(1,r("כאשר"),"bolt",t.triggers??[])}${this.section(2,r("אם"),"help",t.conditions??[])}${this.section(3,r("אז"),"play",t.actions??[])}`}
      ${a?d:i`<div class="empty-note">${r("אין פירוט להצגה")}</div>`}
      ${c.length?i`<section class="sect" data-section="devices"><h4>${o("layers")}${r("מכשירים מושפעים")} <span class="num">${c.length}</span></h4>${c.map(l=>i`<div class="dev" data-target=${l.entity_id}><span class="bi">${o(hs(l.entity_id))}</span><span class="bt">${m(l.name)}<small>${m([l.floor,l.area].filter(Boolean).join(" · "))}</small></span>${l.missing?i`<span class="chip bad">${o("warning")}${r("חסר")}</span>`:l.sensitive?i`<span class="chip sens">${o("shield")}${r("רגישה")}</span>`:d}</div>`)}</section>`:d}
      ${this.runs&&this.runs.length?i`<section class="sect" data-section="runs"><h4>${o("history")}${r("ריצות אחרונות")} <span class="num">${s.runs_7d??this.runs.length}</span></h4>
        ${F(this.runs.slice(0,3),this.now).map(l=>i`<button type="button" class="run" data-run-row=${l.run_id} @click=${()=>this.go("trace",l.run_id)}><i class=${`dot ${l.tone==="none"?"":l.tone}`}></i><span class="t">${l.label}</span><span class="s">${l.sentence}</span>${o("chevronBack")}</button>`)}</section>`:d}
    </div>`}traceView(s){const e=F(this.runs??[],this.now),t=this.runId||e[0]?.run_id||"";return i`<div class="stack" data-drawer-trace>
      ${e.length?i`<div class="runchips" role="group" aria-label=${r("ריצות")}>${e.map(a=>i`<button type="button" class="rc" aria-pressed=${String(a.run_id===t)} data-run-chip=${a.run_id} @click=${()=>this.go("trace",a.run_id)}>${a.label}<i class=${`dot ${a.tone==="none"?"":a.tone}`}></i></button>`)}</div>`:i`<div class="empty-note" data-trace-empty>${r("אין ריצות להצגה")}</div>`}
      ${this.traceBusy?i`<div class="skl-stack"><span class="skl" style="block-size:70px"></span><span class="skl" style="block-size:120px"></span><span class="skl" style="block-size:200px"></span></div>`:d}
      ${this.traceError?i`<div class="banner bad" role="alert">${o("warning")}${this.traceError}</div>`:d}
      ${this.trace&&!this.traceBusy?i`<run-trace .trace=${this.trace} .mode=${s.mode} .now=${this.now}></run-trace>`:d}
    </div>`}versionsView(s){if(!this.versions)return i`<div class="skl-stack"><span class="skl" style="block-size:84px"></span><span class="skl" style="block-size:84px"></span></div>`;const e=s.can.edit;return i`<div class="stack" data-drawer-versions>${this.versions.map(t=>i`<div class=${`ver${t.current?" cur":""}`} data-version=${t.version_id}>
      <div class="vh"><span>${t.version_id}${t.current?` · ${r("נוכחית")}`:""}</span>${t.via==="external"?i`<span class="chip warn">${o("history")}${r("מחוץ למערכת")}</span>`:d}</div>
      <div class="vs">${t.summary}</div>
      <div class="vm">${W(t.at,this.now)}${t.actor?` · ${t.actor}`:""}</div>
      ${!t.current&&e?i`<button type="button" class="btn sm" data-version-restore=${t.version_id} @click=${()=>{this.restoring=t,this.confirm="restore"}}>${o("restore")}${r("שחזר")}</button>`:d}
    </div>`)}</div>`}dryView(){if(this.dryBusy||!this.dry)return i`<div class="skl-stack"><span class="skl" style="block-size:60px"></span><span class="skl" style="block-size:60px"></span></div>`;const s=this.dry;return i`<div class="stack" data-drawer-dryrun>
      <section class="sect"><h4>${o("help")}${r("תנאים")} <span class="num">${s.conditions.length}</span></h4>
        ${s.conditions.length?s.conditions.map(e=>i`<div class="dry-row"><span class=${`st ${e.passed===!0?"ok":e.passed===!1?"bad":""}`}>${o(e.passed===!0?"check":e.passed===!1?"close":"minus")}</span><span>${m(e.sentence)}</span>${e.passed===null?i`<span class="arrow">${r("לא ניתן לבדוק")}</span>`:d}</div>`):i`<div class="empty-note">${r("אין תנאים")}</div>`}</section>
      <section class="sect"><h4>${o("layers")}${r("מה ישתנה")} <span class="num">${s.effects.entities.length}</span></h4>
        ${s.effects.entities.length?s.effects.entities.map(e=>i`<div class="dry-row"><span class="bt">${m(e.name)}</span><span class="arrow">${r("{from} ← {to}",{from:e.from??"—",to:e.to??"—"})}</span></div>`):i`<div class="empty-note">${r("אין שינוי במכשירים")}</div>`}
        ${s.effects.unknown?i`<div class="banner info">${o("info")}${r("יש פעולה מתקדמת שהשפעתה אינה ידועה")}</div>`:d}</section>
    </div>`}trashView(){return this.phase==="error"?i`<div class="center" data-drawer-state="error">${o("warning",30)}<b>${this.errorText}</b><button type="button" class="btn sm" @click=${()=>void this.loadTrash()}>${o("refresh")}${r("נסו שוב")}</button></div>`:this.trashRows===null||this.phase==="loading"?i`<div class="skl-stack"><span class="skl" style="block-size:84px"></span><span class="skl" style="block-size:84px"></span></div>`:this.trashRows.length?i`<div class="stack" data-drawer-trash>${this.trashRows.map(s=>{const e=bs(s.expires_at,this.now);return i`<div class="tr" data-trash=${s.trash_id}>
        <span class="bi">${o(s.kind==="script"?"script":s.kind==="scene"?"sparkle":"bolt")}</span>
        <b>${m(s.name)} ${s.sensitive?i`<span class="chip sens">${o("shield")}${r("רגישה")}</span>`:d}</b>
        <small>${s.sentence}</small>
        <small>${ms(s.deleted_at,this.now)}${s.deleted_by?` · ${s.deleted_by}`:""} · <span class=${e.urgent?"urgent":""}>${e.text}</span></small>
        <span class="trbtns">${s.can_restore?i`<button type="button" class="btn sm" data-trash-restore=${s.trash_id} ?disabled=${this.busy} @click=${()=>void this.restoreFromTrash(s)}>${o("restore")}${r("שחזר")}</button>`:d}${this.status?.can.manage&&this.status?.can.configure?i`<button type="button" class="btn sm quiet dz" data-trash-purge=${s.trash_id} aria-label=${`${r("מחיקה לצמיתות")} · ${s.name}`} ?disabled=${this.busy} @click=${()=>void this.purge(s)}>${o("trash")}</button>`:d}</span>
      </div>`})}</div>`:i`<div class="center" data-drawer-state="trash-empty">${o("trash",30)}<b>${r("סל המחזור ריק")}</b></div>`}stateBox(){return this.phase==="loading"?i`<div class="skl-stack" data-drawer-state="loading" aria-busy="true"><span class="skl" style="block-size:96px"></span><span class="skl" style="block-size:52px"></span><span class="skl" style="block-size:52px"></span><span class="skl" style="block-size:52px"></span></div>`:this.phase==="missing"?i`<div class="center" data-drawer-state="missing">${o("search",30)}<b>${r("הפריט לא נמצא")}</b></div>`:this.phase==="forbidden"?i`<div class="center" data-drawer-state="forbidden">${o("lock",30)}<b>${r("אין הרשאה")}</b></div>`:this.phase==="error"?i`<div class="center" data-drawer-state="error">${o("warning",30)}<b>${this.errorText||r("לא ניתן לטעון")}</b><button type="button" class="btn sm" @click=${()=>void this.load()}>${o("refresh")}${r("נסו שוב")}</button></div>`:null}footer(s){const e=this.view;if(e==="trace")return i`<div class="foot2" slot="footer"><button type="button" class="btn" @click=${this.close}>${r("סגירה")}</button>${s.can.run?i`<button type="button" class="btn" data-drawer-run ?disabled=${this.busy} @click=${()=>void this.run()}>${o("play")}${r("הרץ שוב")}</button>`:d}<button type="button" class="btn" data-drawer-back-detail @click=${()=>this.go("detail")}>${o("eye")}${r("לאוטומציה")}</button></div>`;if(e==="versions"||e==="dryrun")return i`<div class="foot2" slot="footer"><button type="button" class="btn" @click=${()=>this.go("detail")}>${r("סגירה")}</button></div>`;const t=s.state==="running",a=s.kind==="script",n=s.can.edit?i`<button type="button" class=${`btn${a?"":" primary"}`} data-drawer-edit @click=${()=>this.fire("edit",{kind:s.kind,id:s.id})}>${o("edit")}${r("עריכה")}</button>`:d,c=t&&a?i`<button type="button" class="btn danger" data-drawer-stop ?disabled=${this.busy} @click=${()=>void this.stop()}>${o("stop")}${r("עצור")}</button>`:s.can.run?i`<button type="button" class=${`btn${a?" primary":""}`} data-drawer-run ?disabled=${this.busy||a&&!this.valid} @click=${()=>void this.run()}>${o("play")}${a?r("הפעל"):r("הרץ עכשיו")}</button>`:d;return i`<div class="foot2" slot="footer">
      ${a?i`${c}${n}`:i`${n}${c}`}
      ${a?d:i`<button type="button" class="btn" data-drawer-dry @click=${()=>this.go("dryrun")}>${o("flask")}${r("בדיקה")}</button>`}
      ${s.last_run&&!a?i`<button type="button" class="btn" data-drawer-why @click=${()=>this.go("trace")}>${o("help")}${r("למה זה רץ")}</button>`:d}
      ${s.source==="ui"?i`<button type="button" class="btn quiet" data-drawer-versions @click=${()=>this.go("versions")}>${o("history")}${r("גרסאות")}</button>`:d}
      ${s.can.copy?i`<button type="button" class="btn quiet" data-drawer-copy @click=${()=>{this.copyName=r("{name} (עותק)",{name:s.name}),this.confirm="copy"}}>${o("copy")}${r("שכפול")}</button>`:d}
      ${s.can.delete?i`<button type="button" class="btn quiet dz" data-drawer-delete @click=${()=>this.confirm="delete"}>${o("trash")}${r("מחיקה")}</button>`:d}
    </div>`}dialogs(s){const e=this.confirm;if(!e||!s||e==="enable")return d;if(e==="run"){const t=q(s);return i`<sw-dialog open heading=${s.kind==="script"?r("להפעיל עכשיו?"):r("להריץ עכשיו?")} data-dialog="run" @close=${()=>this.confirm=null}>
        <div class="dlgform">${t?i`<p>${t}</p>`:d}<div class="dlgrow"><button type="button" class="btn" @click=${()=>this.confirm=null}>${r("ביטול")}</button><button type="button" class="btn primary" data-dialog-ok @click=${()=>void this.run(!0)}>${s.kind==="script"?r("הפעל"):r("הרץ")}</button></div></div></sw-dialog>`}return e==="delete"?i`<sw-dialog open heading=${r('למחוק את "{name}"?',{name:s.name})} data-dialog="delete" @close=${()=>this.confirm=null}>
        <div class="dlgform"><p>${r("הפריט יישמר בסל המחזור וניתן לשחזר אותו.")}</p><div class="dlgrow"><button type="button" class="btn" @click=${()=>this.confirm=null}>${r("ביטול")}</button><button type="button" class="btn danger" data-dialog-ok ?disabled=${this.busy} @click=${()=>void this.doDelete()}>${r("מחיקה")}</button></div></div></sw-dialog>`:e==="copy"?i`<sw-dialog open heading=${r("שכפול")} data-dialog="copy" @close=${()=>this.confirm=null}>
        <div class="dlgform"><label class="fld">${r("שם")}<input class="inp" type="text" maxlength="120" .value=${this.copyName} data-copy-name @input=${t=>this.copyName=t.target.value} /></label><div class="dlgrow"><button type="button" class="btn" @click=${()=>this.confirm=null}>${r("ביטול")}</button><button type="button" class="btn primary" data-dialog-ok ?disabled=${this.busy||!this.copyName.trim()} @click=${()=>void this.doCopy()}>${r("שכפול")}</button></div></div></sw-dialog>`:i`<sw-dialog open heading=${r("לשחזר את {version}?",{version:this.restoring?.version_id??""})} data-dialog="restore" @close=${()=>this.confirm=null}>
      <div class="dlgform"><p>${this.restoring?.summary??""}</p><div class="dlgrow"><button type="button" class="btn" @click=${()=>this.confirm=null}>${r("ביטול")}</button><button type="button" class="btn primary" data-dialog-ok ?disabled=${this.busy} @click=${()=>void this.doRestore()}>${r("שחזר")}</button></div></div></sw-dialog>`}render(){if(this.trash)return i`<sw-drawer modal .open=${this.open} heading=${r("סל המחזור")} @close=${this.close}>${this.enableOffer?i`<div class="stack">${this.enableOfferBanner()}${this.trashView()}</div>`:this.trashView()}${this.enableDialog()}<div class="foot2" slot="footer"><button type="button" class="btn" @click=${this.close}>${r("סגירה")}</button></div></sw-drawer>`;const s=this.item,e=this.view,t=s?e==="trace"?r("למה זה רץ"):e==="versions"?r("גרסאות"):e==="dryrun"?r("בדיקה"):m(s.name):"",a=s?e==="detail"?[$s(s),gs(s)].filter(Boolean).join(" · "):m(s.name):"",n=this.stateBox();return i`<sw-drawer modal .open=${this.open} heading=${t} subheading=${a} @close=${this.close}>
      ${e!=="detail"&&s?i`<button slot="action" type="button" class="rb sm" aria-label=${ns("actions.back")} data-drawer-back @click=${()=>this.go("detail")}>${o("chevron")}</button>`:d}
      ${n??(s?e==="trace"?this.traceView(s):e==="versions"?this.versionsView(s):e==="dryrun"?this.dryView():this.detail(s):d)}
      ${s&&!n?this.footer(s):d}
      ${this.dialogs(s)}
      ${this.enableDialog()}
    </sw-drawer>`}};p.styles=[...P,T`
    :host {
      display: contents;
    }
    sw-dialog {
      --sw-surface: var(--mm-sheet-surface);
      --sw-glass-blur: var(--mm-sheet-blur);
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .desc {
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
    }
    .blk .chip.warn {
      flex: none;
    }
    /* R5-DEVICES-297: device rows and run rows are wells (no outline); the run's time is bold; a run row sinks on pointer-down */
    .dev {
      display: flex;
      align-items: center;
      gap: 12px;
      min-block-size: 54px;
      padding: 8px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
    }
    .dev .bi {
      display: grid;
      place-items: center;
      inline-size: 34px;
      block-size: 34px;
      border-radius: 50%;
      background: var(--dv-surface-3);
      color: var(--dv-text-2);
      flex: none;
    }
    .dev .bi .ic {
      font-size: var(--sw-fs-lg);
    }
    .dev .bt {
      flex: 1;
      min-inline-size: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .dev .bt small {
      display: block;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .run {
      display: flex;
      align-items: center;
      gap: 10px;
      min-block-size: 48px;
      padding: 8px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      color: inherit;
      text-align: start;
      inline-size: 100%;
      box-sizing: border-box;
      font-size: var(--sw-fs-base);
      transition: background-color var(--sw-t-fast, 120ms) var(--sw-ease, ease-out), transform var(--sw-t-fast, 120ms) var(--sw-ease, ease-out);
    }
    a.run,
    button.run {
      cursor: pointer;
      text-decoration: none;
    }
    @media (hover: hover) and (pointer: fine) {
      a.run:hover,
      button.run:hover {
        background: var(--dv-surface-3);
      }
    }
    a.run:active,
    button.run:active {
      transform: scale(var(--sw-press-scale, 1));
      background: var(--sw-pressed-wash, var(--dv-surface-3));
    }
    .run .t {
      font-weight: 800;
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--dv-text));
      font-variant-numeric: tabular-nums;
      flex: none;
    }
    .run .s {
      flex: 1;
      min-inline-size: 0;
      color: var(--dv-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .runchips {
      display: flex;
      gap: 8px;
      overflow-x: auto;
      scrollbar-width: none;
      padding-block-end: 2px;
    }
    .runchips::-webkit-scrollbar {
      display: none;
    }
    .rc {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      block-size: 38px;
      padding-inline: 14px;
      border-radius: var(--dv-radius-control);
      border: 1px solid var(--dv-border);
      background: var(--dv-surface-2);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--dv-text);
    }
    /* AUDIT30-I2 (#4, owner Q3 option a): the chosen chip is the product's Blue Wash pair, never a solid text-colour block */
    .rc[aria-pressed='true'] {
      ${ts}
    }
    /* DOMUS-DEFAULT-2439: the check mark of the selected chip (hidden by the other looks of ui.chip_selected) */
    .rc[aria-pressed='true']::before {
      ${as}
    }
    .ver {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 4px 10px;
      align-items: center;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
    }
    .ver.cur {
      background: var(--dv-accent-soft);
      border-color: color-mix(in srgb, var(--dv-accent) 45%, transparent);
    }
    .ver .vh {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      flex-wrap: wrap;
    }
    .ver .vs {
      grid-column: 1;
      font-size: var(--sw-fs-base);
    }
    .ver .vm {
      grid-column: 1;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
    }
    .ver .btn {
      grid-column: 2;
      grid-row: 1 / span 3;
    }
    .tr {
      display: grid;
      grid-template-columns: 38px minmax(0, 1fr) auto;
      gap: 4px 12px;
      align-items: center;
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
    }
    .tr .bi {
      grid-row: 1 / span 3;
      display: grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      background: var(--dv-surface-3);
      color: var(--dv-text-2);
    }
    .tr .bi .ic {
      font-size: var(--sw-fs-xl);
    }
    .tr b {
      font-size: var(--sw-fs-md);
    }
    .tr small {
      grid-column: 2;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
    }
    .tr .urgent {
      color: var(--dv-danger);
    }
    .tr .trbtns {
      grid-column: 3;
      grid-row: 1 / span 3;
      display: flex;
      gap: 6px;
    }
    .dry-row {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .dry-row .st {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      background: var(--dv-surface-3);
      color: var(--dv-text-2);
      flex: none;
    }
    .dry-row .st.ok {
      background: var(--dv-success-soft);
      color: var(--au-ok-text);
    }
    .dry-row .st.bad {
      background: var(--dv-danger-soft);
      color: var(--dv-danger);
    }
    .dry-row .st .ic {
      font-size: var(--sw-fs-lg);
    }
    .dry-row .arrow {
      margin-inline-start: auto;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-base);
    }
    .skl-stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .center {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 10px;
      padding: 30px 10px;
    }
    .center b {
      font-size: var(--sw-fs-lg);
    }
    .dlgform {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block-start: 4px;
    }
    .dlgform p {
      margin: 0;
      font-size: var(--sw-fs-md);
      color: var(--dv-text-2);
    }
    ${is}
    .foot2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `];u([v()],p.prototype,"kind",2);u([v()],p.prototype,"itemId",2);u([v({type:Boolean})],p.prototype,"open",2);u([v()],p.prototype,"view",2);u([v()],p.prototype,"runId",2);u([v({type:Boolean})],p.prototype,"trash",2);u([v({attribute:!1})],p.prototype,"status",2);u([v({attribute:!1})],p.prototype,"now",2);u([h()],p.prototype,"phase",2);u([h()],p.prototype,"item",2);u([h()],p.prototype,"errorText",2);u([h()],p.prototype,"runs",2);u([h()],p.prototype,"trace",2);u([h()],p.prototype,"traceBusy",2);u([h()],p.prototype,"traceError",2);u([h()],p.prototype,"versions",2);u([v()],p.prototype,"action",2);u([h()],p.prototype,"dry",2);u([h()],p.prototype,"dryBusy",2);u([h()],p.prototype,"busy",2);u([h()],p.prototype,"confirm",2);u([h()],p.prototype,"enableOffer",2);u([h()],p.prototype,"copyName",2);u([h()],p.prototype,"restoring",2);u([h()],p.prototype,"conflict",2);u([h()],p.prototype,"values",2);u([h()],p.prototype,"valid",2);u([h()],p.prototype,"trashRows",2);u([h()],p.prototype,"choices",2);p=u([A("automation-drawer")],p);const M={tab:"תרחישים",title:"תרחישים חוצי מודולים",new:"תרחיש חדש",empty:"אין עדיין תרחישים",disabled:"התרחישים כבויים",noPermission:"אין הרשאה לצפות בתרחישים",loadError:"לא ניתן לטעון את התרחישים",retry:"נסו שוב",settingsLink:"הגדרות התרחישים",killOn:"עצירת חירום פעילה: אף פעולה לא מתבצעת",stateOff:"כבוי",stateOk:"פעיל",stateActive:"הופעל",stateDegraded:"פגום",stateSuppressed:"נעצר",firesToday:"{n} הפעלות היום",lastFire:"הופעל לאחרונה {t}",never:"עוד לא הופעל",owner:"כותב: {n}",page:"עמוד {a} מתוך {b}",prev:"הקודם",next:"הבא",name:"שם",description:"תיאור",when:"כאשר",then:"אז",and:"וגם",or:"או",not:"לא",addCondition:"תנאי",addGroup:"קבוצה",remove:"הסרה",signal:"אות",subject:"נושא",value:"ערך",holdFor:"רציף (שנ׳)",debounce:"יציבות (שנ׳)",margin:"שוליים לשחרור",days:"ימים",from:"מ",to:"עד",dayNames:"ב,ג,ד,ה,ו,ש,א",actNotify:"הודעה",actTicket:"בקשת שירות",actFlag:"סימון",recipientsRoles:"תפקידים",recipientsUsers:"משתמשים",recipientsDefault:"ריק = הנמענים שבהגדרות",recipientsPick:"בחירת נמענים",search:"חיפוש",departmentPick:"בחירת מחלקה",department:"מחלקה",ticketTitle:"כותרת הבקשה",flagName:"שם הסימון",flagValue:"ערך",options:"אפשרויות",cooldown:"המתנה בין הפעלות (שנ׳)",clearAfter:"סיום אחרי (שנ׳)",forS:"משך מינימלי של כל התנאים (שנ׳)",onUnknown:"כשחיישן לא מדווח",onUnknownHold:"להמתין ואז לסמן פגום",onUnknownFalse:"להתייחס כ״לא מתקיים״",grace:"זמן המתנה (שנ׳)",maxFires:"מקסימום הפעלות ביום (ריק = ברירת המחדל)",maxTickets:"מקסימום בקשות ביום (ריק = ברירת המחדל)",test:"הרצה יבשה",simulate:"הדמיה",simulateHint:"ערך לבדיקה",save:"שמירה",cancel:"ביטול",enable:"הפעלה",disable:"כיבוי",delete:"מחיקה",confirmDelete:"למחוק את התרחיש?",enableConfirm:"התרחיש פותח בקשות שירות. לאשר את המחלקה ואת מגבלת {n} בקשות ביום?",confirm:"אישור",testFirst:"יש להריץ הרצה יבשה לפני ההפעלה",wouldFire:"היה מופעל עכשיו",wouldNot:"לא היה מופעל עכשיו",unknownResult:"לא ניתן להעריך עכשיו (חיישן לא מדווח)",actionOff:"הפעולה כבויה בהגדרות",ticketsOff:"מודול בקשות השירות כבוי",runs:"היסטוריה",noRuns:"אין עדיין הרצות",redacted:"אין הרשאה להצגת הנתון",saved:"נשמר",enabled:"התרחיש הופעל",disabledNote:"התרחיש כובה",deleted:"התרחיש נמחק",conflict:"התרחיש השתנה בינתיים. רעננו ונסו שוב.",hintHaOnly:"כלל שמבוסס רק על התקנים מתאים לאוטומציה רגילה או לתבנית.",doorWall:"תרחיש אינו מפעיל דלתות, מנעולים, אזעקות או התקנים.",tru:"מתקיים",fls:"לא מתקיים",unk:"לא ידוע",setTitle:"תרחישים חוצי מודולים",setEnabled:"הפעלת התרחישים",setKill:"עצירת חירום של כל הפעולות",setActNotify:"פעולת הודעה",setActTicket:"פעולת בקשת שירות",setActFlag:"פעולת סימון",setMaxFires:"הפעלות ביום לכל תרחיש (ברירת מחדל)",setMaxTickets:"בקשות שירות ביום לכל תרחיש (ברירת מחדל)",setMaxHour:"פעולות לשעה בכל המערכת",setMaxRules:"מספר תרחישים מרבי",setTick:"בדיקה כל (שנ׳)",setTestPerMin:"הרצות יבשות לדקה",setKeep:"שמירת היסטוריה (ימים)",setDegraded:"הודעה כשתרחיש לא ניתן להעריך",setAfterSource:"מקור שעות הפעילות",setAfterWindow:"חלון קבוע",setAfterCalendar:"לוח העבודה של בקשות השירות",setWindow:"שעות פעילות",setRecipients:"נמענים כברירת מחדל",setSave:"שמירת ההגדרות",setSaved:"ההגדרות נשמרו",setInvalid:"ערך לא תקין"},J=ls("en","i18n/scenarios","en");function Vs(){return ds(["en"])}const Us={he:M,en:J};function y(s,e,t=Vs()){const a=Us[t][s]??M[s]??s;return os(a,e)}cs("i18n/scenarios",{he:M,en:J});const ae=()=>_("scenarios/status"),ie=()=>_("scenarios/signals"),re=()=>_("scenarios"),ne=s=>_(`scenarios/${encodeURIComponent(s)}`),oe=(s,e,t)=>C("scenarios",{name:s,description:e,definition:t}),le=(s,e,t,a,n)=>H(`scenarios/${encodeURIComponent(s)}`,{version:e,name:t,description:a,definition:n}),de=s=>ps(`scenarios/${encodeURIComponent(s)}`),ce=(s,e,t=!1)=>C(`scenarios/${encodeURIComponent(s)}/enable`,{version:e,confirm:t}),pe=(s,e)=>C(`scenarios/${encodeURIComponent(s)}/disable`,{version:e}),ue=(s,e)=>C(`scenarios/${encodeURIComponent(s)}/test`,{overrides:e??null}),he=(s,e)=>C("scenarios/simulate",{definition:s,overrides:e??null}),fe=s=>_(`scenarios/${encodeURIComponent(s)}/runs`),ve=()=>_("scenarios/choices"),be=()=>_("scenarios/settings"),me=s=>H("scenarios/settings",{changes:s,confirmed:!0}),X=s=>"op"in s&&(s.op==="and"||s.op==="or"),Y=s=>"op"in s&&s.op==="not",$e=s=>"redacted"in s,Ks=s=>"signal"in s;function N(s,e="when"){return X(s)?s.items.flatMap((t,a)=>N(t,`${e}.items[${a}]`)):Y(s)?N(s.item,`${e}.item`):Ks(s)?[{path:e,leaf:s}]:[]}function Hs(s){return s==="bool"?["is_true","is_false"]:s==="enum"?["eq","ne","in_set"]:s==="count"?["gt","ge","lt","le","eq","ne"]:["gt","ge","lt","le","between","outside"]}function ge(s){const e={signal:s.id,cmp:Hs(s.kind)[0]};return s.subject==="window"?e.window={days:[0,1,2,3,4,5,6],from:"18:00",to:"07:00"}:s.subject!=="none"&&(e.subject=s.subjects[0]?.id??""),s.kind==="number"&&(e.value=s.range?Math.min(Math.max(8,s.range[0]),s.range[1]):0),s.kind==="count"&&(e.value=1),e}function ye(s,e){const t=[];let a=0;const n=(c,l)=>{a=Math.max(a,l),X(c)?(c.items.length||t.push("empty_group"),c.items.forEach(b=>n(b,l+1))):Y(c)&&n(c.item,l+1)};return n(s.when,0),a>e.depth&&t.push("too_deep"),N(s.when).length>e.leaves&&t.push("too_many_leaves"),s.actions.length||t.push("no_actions"),s.actions.length>e.actions&&t.push("too_many_actions"),t}const we=s=>s==="active"?"warn":s==="degraded"||s==="suppressed"?"bad":s==="ok"?"ok":"off";function U(s,e,t){return t?s.includes(e)?[...s]:[...s,e]:s.filter(a=>a!==e)}function K(s,e,t=40){const a=e.trim().toLowerCase();return(a?s.filter(n=>n.name.toLowerCase().includes(a)):[...s]).slice(0,t)}var Ws=Object.defineProperty,Zs=Object.getOwnPropertyDescriptor,S=(s,e,t,a)=>{for(var n=a>1?void 0:a?Zs(e,t):e,c=s.length-1,l;c>=0;c--)(l=s[c])&&(n=(a?l(e,t,n):l(n))||n);return a&&n&&Ws(e,t,n),n};let k=class extends I{constructor(){super(...arguments),this.choices=null,this.value={users:[],roles:[]},this.open=!1,this.q=""}emit(s){this.value=s,this.dispatchEvent(new CustomEvent("change",{detail:{value:s},bubbles:!0,composed:!0}))}nameOf(s,e){return this.choices?.[s].find(t=>t.id===e)?.name??e}render(){const s={users:this.value.users??[],roles:this.value.roles??[]},e=[...s.roles.map(t=>["roles",t]),...s.users.map(t=>["users",t])];return i`<div class="box" data-recipients>
      ${e.length?e.map(([t,a])=>i`<span class="chip" data-chip=${`${t}:${a}`}>${m(this.nameOf(t,a))}<button type="button" aria-label=${y("remove")} @click=${()=>this.emit({...s,[t]:s[t].filter(n=>n!==a)})}>×</button></span>`):i`<span class="hint">${y("recipientsDefault")}</span>`}
      <button type="button" class="add" data-recipients-open aria-expanded=${String(this.open)} @click=${()=>this.open=!this.open}>+ ${y("recipientsPick")}</button>
    </div>
    ${this.open&&this.choices?i`<div class="pop" role="dialog" aria-label=${y("recipientsPick")} @keydown=${t=>{t.key==="Escape"&&(this.open=!1)}}>
      <input type="search" placeholder=${y("search")} .value=${this.q} @input=${t=>this.q=t.target.value} />
      <div class="sect">${y("recipientsRoles")}</div>
      ${K(this.choices.roles,this.q).map(t=>i`<label><input type="checkbox" data-pick-role=${t.id} .checked=${s.roles.includes(t.id)} @change=${a=>this.emit({...s,roles:U(s.roles,t.id,a.target.checked)})} />${m(t.name)}</label>`)}
      <div class="sect">${y("recipientsUsers")}</div>
      ${K(this.choices.users,this.q).map(t=>i`<label><input type="checkbox" data-pick-user=${t.id} .checked=${s.users.includes(t.id)} @change=${a=>this.emit({...s,users:U(s.users,t.id,a.target.checked)})} />${m(t.name)}</label>`)}
    </div>`:d}`}};k.styles=T`
    :host { display: inline-block; position: relative; min-inline-size: 220px; max-inline-size: 100%; }
    .box { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; padding: 3px 6px; border: 1px solid var(--dv-border, var(--sw-border)); border-radius: var(--dv-radius-control, 10px); background: var(--dv-surface, var(--sw-surface)); min-block-size: 30px; }
    .chip { display: inline-flex; gap: 4px; align-items: center; padding: 1px 8px; border-radius: 999px; background: var(--dv-accent-soft, var(--sw-accent-soft)); color: var(--dv-accent-text, var(--sw-accent-text)); font-size: var(--sw-fs-sm); }
    .chip button, .add { border: 0; background: transparent; color: inherit; cursor: pointer; font: inherit; padding: 0 2px; }
    .add { color: var(--dv-text-2, var(--sw-text-2)); font-size: var(--sw-fs-base); }
    .hint { color: var(--dv-text-3, var(--sw-text-3)); font-size: var(--sw-fs-sm); }
    .pop { position: absolute; inset-inline-start: 0; inset-block-start: calc(100% + 4px); z-index: 5; inline-size: max(260px, 100%); max-block-size: 260px; overflow: auto;
      background: var(--sw-menu-surface); color: var(--dv-text, var(--sw-text)); border: 1px solid var(--sw-menu-border); border-radius: var(--sw-r-md); box-shadow: 0 8px 24px rgb(0 0 0 / 18%); padding: 6px; }
    .pop input[type='search'] { inline-size: 100%; box-sizing: border-box; font: inherit; padding: 4px 8px; border: 1px solid var(--dv-border, var(--sw-border)); border-radius: var(--sw-r-sm); background: transparent; color: inherit; }
    .sect { font-size: var(--sw-fs-xs); color: var(--dv-text-3, var(--sw-text-3)); margin: 6px 4px 2px; }
    label { display: flex; gap: 6px; align-items: center; padding: 3px 4px; border-radius: var(--sw-r-xs); cursor: pointer; font-size: var(--sw-fs-base); }
    label:hover { background: var(--dv-surface-2, var(--sw-surface-2)); }
  `;S([v({attribute:!1})],k.prototype,"choices",2);S([v({attribute:!1})],k.prototype,"value",2);S([h()],k.prototype,"open",2);S([h()],k.prototype,"q",2);k=S([A("scenario-recipients")],k);export{me as a,y as b,ie as c,ne as d,Hs as e,$e as f,be as g,Ks as h,X as i,Y as j,he as k,re as l,ye as m,ge as n,oe as o,ce as p,pe as q,de as r,ve as s,ue as t,le as u,fe as v,we as w,N as x,ae as y};
