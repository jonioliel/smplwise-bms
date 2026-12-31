import{n as L,o as h,a as A,z as $,c as E,A as u,b as n,q as R,eB as G,bd as V,l as K,O as q,lh as T,li as C,eI as X,ki as P,cR as J}from"./index-BnthiMMC.js";import{l as g}from"./live-CHWCI2eL.js";import{a as Q,s as W}from"./tenants-DJ7p9FS9.js";import{t as a,a as b,b as k}from"./tenants-screens-3R7Cm-FO.js";import"./sw-pager-CmyogOii.js";import{u as Y,c as Z,a as ss,r as ts}from"./tenants-unit-types-bMQOJqLA.js";import{F as es}from"./fit-rows-BFqKraSE.js";import{a as is,n as as,b as D,c as rs,t as F,B as ns,O as os}from"./unit-types-logic-7_cvQUSO.js";import{i as x}from"./unit-name-CMLyq9eP.js";import{t as z}from"./customer-card-DVJ5wyve.js";import{a as ls}from"./routes-fa8v-CJE.js";import{S as H,i as S,s as ds,g as cs}from"./logic-DPNSAXNL.js";import"./sw-logo-art-PLtEZJxU.js";import"./devices-BxNdkS9k.js";import"./entity-label-i0goxXrS.js";var hs=Object.defineProperty,us=Object.getOwnPropertyDescriptor,f=(s,e,t,i)=>{for(var r=i>1?void 0:i?us(e,t):e,l=s.length-1,d;l>=0;l--)(d=s[l])&&(r=(i?d(e,t,r):d(r))||r);return i&&r&&hs(e,t,r),r};const ps=12,vs=3,ws="12";let v=class extends A{constructor(){super(...arguments),this.data=null,this.error="",this.note="",this.page=0,this.form=null,this.formLang="en",this.dropping=null,this.instead="",this.busy=!1,this.failure="",this.fit=new es(this,{cap:()=>ps,min:vs,key:()=>String(!!this.note),row:()=>this.renderRoot.querySelector("[data-type-row]")?.getBoundingClientRect().height??0})}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.error="";try{this.data=await Y()}catch(s){this.error=$(s)||a("loadError")}}units(s){return s===1?a("ut.unit"):a("ut.units",{n:s})}open(s){this.failure="",this.note="",this.formLang="en",this.form=s?is(s):as()}set(s){this.form={...this.form,...s}}setWord(s){const e=this.form;this.set({names:{...e.names,[this.formLang]:{...e.names[this.formLang],...s}}})}async write(s,e){if(!this.busy){this.busy=!0,this.failure="";try{const t=await s();this.data=t,this.form=this.dropping=null,this.note=e(t),this.page=Math.min(this.page,Math.max(0,Math.ceil(t.types.length/this.fit.rows)-1)),this.dispatchEvent(new CustomEvent("types",{detail:{types:t},bubbles:!0,composed:!0}))}catch(t){this.failure=$(t),t instanceof E&&(t.code==="tenants_unit_type_moved"||t.code==="tenants_unit_type_gone")&&await this.load()}finally{this.busy=!1}}}save(){const s=this.form;if(!s||!D(s))return;const e=rs(s);return this.write(()=>s.key?Z(s.key,s.revision,e):ss(e),()=>a("ut.saved"))}drop(){const s=this.dropping;if(s)return this.write(()=>ts(s.key,s.revision,this.instead),e=>e.moved?a("ut.removedMoved",{units:this.units(e.moved)}):a("ut.removed"))}row(s){const e=x(s.one),t=x(s.many),i=s.key===s.base?"":a("ut.like",{type:F(this.data.types,s.base)}),r=this.data.can_manage;return n`<div class="row" data-type-row=${s.key}><span class="ic"><sw-icon name=${s.icon} size="18"></sw-icon></span>
      <div class="tx"><b dir="auto" title=${`${e} · ${t}`}>${e}${t!==e?` · ${t}`:""}</b>
        <small>${i}<span class="un">${i?" · ":""}${this.units(s.units)}</span></small></div>
      <span class="n">${this.units(s.units)}</span>
      ${r?n`<span class="acts"><sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${a("ut.edit",{type:e})} data-type-edit @click=${()=>this.open(s)}></sw-button>${s.builtin?u:n`<sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${a("ut.remove",{type:e})} data-type-remove
          @click=${()=>{this.failure=this.note=this.instead="",this.dropping=s}}></sw-button>`}</span>`:u}</div>`}iconKey(s){const e=this.data.icons,t={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[s.key];if(!t)return;s.preventDefault();const i=(s.key.startsWith("ArrowL")||s.key.startsWith("ArrowR"))&&getComputedStyle(this).direction==="rtl"?-1:1,r=(e.indexOf(this.form.icon)+t*i+e.length)%e.length;this.set({icon:e[r]}),this.updateComplete.then(()=>this.renderRoot.querySelector('.icons [aria-checked="true"]')?.focus())}editDialog(s){const e=this.data,t=e.types.find(o=>o.key===s.key),i=e.limits.name,r=s.names[this.formLang],l=(o,m,N,I,B,O="he")=>n`<sw-field label=${m}><input data-f=${o} dir=${O==="he"||O==="ar"?"rtl":"ltr"}
      lang=${O} maxlength=${i} autocomplete="off" placeholder=${I} .value=${g(N)} ?disabled=${this.busy} @input=${U=>B(U.target.value)} /></sw-field>`,d=s.builtin&&t?t.own.he?a("ut.originalName"):t.one.he:void 0,c=s.name.trim()||(s.builtin&&t?t.own.he?"":t.one.he:"");return n`<sw-dialog open heading=${t?a("ut.editTitle",{type:x(t.one)}):a("ut.newTitle")} ?locked=${this.busy} @close=${()=>this.form=null} data-type-dialog>
      <div class="form">
        <div class="two">${l("name",a("ut.one"),s.name,d??a("ut.oneHint"),o=>this.set({name:o}))}
          ${l("plural",a("ut.many"),s.plural,d===void 0?a("ut.manyHint"):t.own.he?d:t.many.he,o=>this.set({plural:o}))}</div>
        ${s.builtin?u:n`<sw-field label=${a("ut.base")} hint=${a("ut.baseHint")}><select data-f="base" ?disabled=${this.busy} .value=${g(s.base)} @change=${o=>this.set({base:o.target.value})}>
          ${ns.map(o=>n`<option value=${o} ?selected=${o===s.base}>${F(e.types,o)}</option>`)}</select></sw-field>`}
        <div><span class="cap" id="icons">${a("ut.icon")}</span><div class="icons" role="radiogroup" aria-labelledby="icons" @keydown=${o=>this.iconKey(o)}>${e.icons.map(o=>n`<button type="button" role="radio" data-icon=${o}
          aria-checked=${o===s.icon?"true":"false"} tabindex=${o===s.icon?"0":"-1"} aria-label=${b(`ut.ic.${o}`)} title=${b(`ut.ic.${o}`)} ?disabled=${this.busy} @click=${()=>this.set({icon:o})}><sw-icon name=${o} size="18"></sw-icon></button>`)}</div></div>
        <div class="langs"><span class="cap">${a("ut.langs")}</span>
          <sw-segmented size="sm" block label=${a("ut.langs")} data-type-lang .value=${this.formLang} .options=${os.map(o=>({value:o,label:a(`ut.lang.${o}`),attrs:{"data-lang":o}}))}
            @change=${o=>this.formLang=o.detail.value}></sw-segmented>
          <div class="two">${l("other-one",a("ut.one"),r.one,"",o=>this.setWord({one:o}),this.formLang)}${l("other-many",a("ut.many"),r.many,"",o=>this.setWord({many:o}),this.formLang)}</div></div>
        ${c?n`<p class="see" data-type-preview>${a("ut.preview")}<sw-icon name=${s.icon} size="16"></sw-icon><b dir="auto">${c} ${ws}</b></p>`:u}
        ${this.failure?n`<p class="bad" role="alert" data-type-failure>${this.failure}</p>`:u}
      </div>
      <div class="keys" slot="footer">${s.builtin&&(s.name||s.plural)?n`<sw-button variant="ghost" ?disabled=${this.busy} data-type-original @click=${()=>this.set({name:"",plural:""})}>${a("ut.original")}</sw-button><span class="sp"></span>`:u}
        <sw-button ?disabled=${this.busy} @click=${()=>this.form=null}>${a("ut.cancel")}</sw-button>
        <sw-button variant="primary" ?disabled=${this.busy||!D(s)} data-type-save @click=${()=>void this.save()}>${a("save")}</sw-button></div>
    </sw-dialog>`}dropDialog(s){const e=x(s.one);return n`<sw-dialog open heading=${a("ut.removeTitle",{type:e})} ?locked=${this.busy} @close=${()=>this.dropping=null} data-type-drop>
      <div class="form"><p class="say">${s.units?a("ut.removeUsed",{units:this.units(s.units)}):a("ut.removeFree")}</p>
        ${s.units?n`<sw-field label=${a("ut.instead")}><select data-f="instead" ?disabled=${this.busy} .value=${g(this.instead)} @change=${t=>this.instead=t.target.value}>
          <option value="" ?selected=${!this.instead} disabled>${a("ut.choose")}</option>
          ${this.data.types.filter(t=>t.key!==s.key).map(t=>n`<option value=${t.key} ?selected=${t.key===this.instead}>${x(t.one)}</option>`)}</select></sw-field>`:u}
        ${this.failure?n`<p class="bad" role="alert" data-type-failure>${this.failure}</p>`:u}</div>
      <div class="keys" slot="footer"><sw-button ?disabled=${this.busy} @click=${()=>this.dropping=null}>${a("ut.cancel")}</sw-button>
        <sw-button variant="danger" ?disabled=${this.busy||!!s.units&&!this.instead} data-type-drop-yes @click=${()=>void this.drop()}>${a("ut.removeDo")}</sw-button></div>
    </sw-dialog>`}render(){if(!this.data)return this.error?n`<sw-state-panel state="error" heading=${a("loadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel>`:n`<sw-state-panel state="loading"></sw-state-panel>`;const{types:s,can_manage:e,limits:t}=this.data,i=this.fit.rows,r=Math.max(1,Math.ceil(s.length/i)),l=Math.min(this.page,r-1),d=s.filter(c=>!c.builtin).length>=t.types;return n`<div class="card" data-unit-types>
        <div class="head"><p>${a(e?"ut.lead":"readOnly")}</p>${e?n`<sw-button size="sm" variant="primary" icon="plus" ?disabled=${d} title=${d?a("ut.full",{n:t.types}):""} data-type-add
          @click=${()=>this.open(null)}>${a("ut.add")}</sw-button>`:u}</div>
        ${s.slice(l*i,l*i+i).map(c=>this.row(c))}
        ${r>1||this.note?n`<div class="foot"><p role="status" data-types-note>${this.note}</p><sw-pager .page=${l+1} .pages=${r} data-types-pager
          @page-change=${c=>{this.page=c.detail.page-1,this.note=""}}></sw-pager></div>`:u}</div>
      ${this.form?this.editDialog(this.form):u}${this.dropping?this.dropDialog(this.dropping):u}`}};v.styles=L`
    :host { display: block; max-inline-size: 52rem; }
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-2) var(--sw-s-5); box-shadow: var(--sw-shadow-1); }
    .head { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); }
    .head p { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); line-height: var(--sw-lh-tight); }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-1); min-block-size: calc(var(--sw-s-10) + var(--sw-s-1)); border-block-start: thin solid var(--sw-border); min-inline-size: 0; box-sizing: border-box; }
    .ic { flex: none; display: grid; place-items: center; inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-md); background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tx { flex: 1; display: grid; min-inline-size: 0; }
    .tx b { justify-self: start; max-inline-size: 100%; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tx small { font-size: var(--sw-fs-xs); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { flex: none; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .acts { flex: none; display: flex; justify-content: flex-end; gap: var(--sw-s-1); min-inline-size: calc(var(--sw-ctl-h-sm) * 2 + var(--sw-s-1)); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: calc(var(--sw-ctl-h-md) + var(--sw-s-2)); border-block-start: thin solid var(--sw-border); }
    .foot p { flex: 1; min-inline-size: 0; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .form { display: grid; gap: var(--sw-s-3); }
    .two { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-3); }
    .cap { display: block; margin-block-end: var(--sw-s-1); font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .icons { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--sw-s-1); }
    .icons button { font: inherit; display: grid; place-items: center; min-block-size: var(--sw-ctl-h-md); padding: 0; border-radius: var(--sw-r-md); border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text-2); cursor: pointer; }
    .icons button[aria-checked='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .icons button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .langs { display: grid; gap: var(--sw-s-2); }
    .see { display: flex; align-items: center; gap: var(--sw-s-2); margin: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); min-inline-size: 0; }
    .see b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .bad { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    .say { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text); line-height: var(--sw-lh-tight); }
    .keys { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: var(--sw-s-2); inline-size: 100%; }
    .keys .sp { flex: 1; }
    @media (max-width: 47.9375em) {
      .card { padding-inline: var(--sw-s-3); }
      .row { gap: var(--sw-s-2); }
      .n { display: none; }
    }
    @media (min-width: 48em) { .tx small .un { display: none; } }
    @media (pointer: coarse) { .icons button { min-block-size: var(--sw-touch); } }
  `;f([h()],v.prototype,"data",2);f([h()],v.prototype,"error",2);f([h()],v.prototype,"note",2);f([h()],v.prototype,"page",2);f([h()],v.prototype,"form",2);f([h()],v.prototype,"formLang",2);f([h()],v.prototype,"dropping",2);f([h()],v.prototype,"instead",2);f([h()],v.prototype,"busy",2);f([h()],v.prototype,"failure",2);v=f([R("tenants-unit-types")],v);var gs=Object.defineProperty,fs=Object.getOwnPropertyDescriptor,_=(s,e,t,i)=>{for(var r=i>1?void 0:i?fs(e,t):e,l=s.length-1,d;l>=0;l--)(d=s[l])&&(r=(i?d(e,t,r):d(r))||r);return i&&r&&gs(e,t,r),r};let y=class extends A{constructor(){super(...arguments),this.on=G(),this.busy=!1,this.error=""}async flip(){if(this.busy)return;const s=!this.on;this.busy=!0,this.error="";try{await V("settings",{"customers.enabled":String(s)}),this.on=s,await K()}catch(e){this.error=$(e)}finally{this.busy=!1}}render(){return n`<div class="row"><div class="tx"><b>${z("כרטיס לקוח")}</b>
        <span>${z("מחבר את הדיירים, היחידות וחשבונות החשמל והמים לכרטיס אחד, ומוסיף אליו קישורים במסכים הקיימים. אפשר לכבות בכל רגע: המסכים חוזרים להיות כמו קודם, והנתונים נשמרים.")}</span>
        ${this.on?n`<a href=${ls()} data-to-match>${z("להתאמת הלקוחות הקיימים לדיירים")}</a>`:u}
        ${this.error?n`<span class="err" role="alert">${this.error}</span>`:u}</div>
      <sw-toggle controlled label=${z("כרטיס לקוח")} labelHidden .checked=${this.on} ?disabled=${this.busy} data-customers-enabled @change=${()=>void this.flip()}></sw-toggle></div>`}};y.styles=L`
    :host { display: block; background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-5); box-shadow: var(--sw-shadow-1);
      max-inline-size: 52rem; margin-block-start: var(--sw-s-3); }
    .row { display: flex; align-items: center; gap: var(--sw-s-3); min-inline-size: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    span, a { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; padding-block-start: var(--sw-s-1); }
    a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .err { color: var(--sw-danger-text); }
    @media (pointer: coarse) { a { display: flex; align-items: center; min-block-size: var(--sw-touch); } }
  `;_([h()],y.prototype,"on",2);_([h()],y.prototype,"busy",2);_([h()],y.prototype,"error",2);y=_([R("customer-card-setting")],y);var bs=Object.defineProperty,ms=Object.getOwnPropertyDescriptor,w=(s,e,t,i)=>{for(var r=i>1?void 0:i?ms(e,t):e,l=s.length-1,d;l>=0;l--)(d=s[l])&&(r=(i?d(e,t,r):d(r))||r);return i&&r&&bs(e,t,r),r};const $s=["enabled","gate_enabled","gate_prefix","gate_browser"],j="",ys=14,xs=1e5,M=/^[a-z][a-z0-9-]{1,19}$/;let p=class extends A{constructor(){super(...arguments),this.data=null,this.error="",this.note="",this.counted=null,this.saving=!1,this.group="general",this.scope=j,this.values={},this.overrides={},this.switches={},this.raw={},this.refusedSwitch=""}connectedCallback(){super.connectedCallback();const s=q().params.get("group");s&&H.includes(s)&&(this.group=s),this.load()}async load(s=""){try{this.data=await Q(),this.values={},this.overrides={},this.switches={},this.raw={},this.error="",this.note=s,this.scope&&!this.data.places.some(e=>e.id===this.scope)&&(this.scope=j)}catch(e){this.error=$(e)||a("loadError")}}spec(s){return this.data?.schema.find(e=>e.key===s)}shown(s){const e=this.data;if(this.scope){const t=this.overrides[this.scope]??{};if(s in t)return t[s]===null?{value:this.installValue(s),overridden:!1}:{value:t[s],overridden:!0};const i=e.buildings[this.scope]??{};return s in i?{value:i[s],overridden:!0}:{value:this.installValue(s),overridden:!1}}return{value:this.installValue(s),overridden:!1}}installValue(s){return s in this.values?this.values[s]:this.data.values[s]}editable(s){const e=this.data.can;return s.who==="sys"?e.sys:this.scope?e.mgmt_buildings.includes(this.scope):e.mgmt}set(s,e){this.note="",this.scope?this.overrides={...this.overrides,[this.scope]:{...this.overrides[this.scope]??{},[s]:e}}:this.values={...this.values,[s]:e}}dirty(){return Object.keys(this.values).length>0||Object.keys(this.switches).length>0||Object.values(this.overrides).some(s=>Object.keys(s).length>0)}valid(){return"gate_prefix"in this.switches&&!M.test(String(this.switches.gate_prefix))?!1:Object.entries(this.raw).every(([s,e])=>{const t=this.spec(s.split("|")[1]);return!t||S(t,e)})}async save(){if(!this.data||!this.dirty()||!this.valid())return;const s={revision:this.data.revision};Object.keys(this.values).length&&(s.values=this.values),Object.keys(this.switches).length&&(s.switches=this.switches);const e=Object.fromEntries(Object.entries(this.overrides).filter(([,t])=>Object.keys(t).length));Object.keys(e).length&&(s.buildings=e),this.saving=!0;try{const t=await W(s);this.data=t,this.values={},this.overrides={},this.switches={},this.raw={},this.refusedSwitch="",this.error="",this.note=a("saved"),T(t.switches.enabled,C(t.values["site.kind"]),t.values["count.words"])}catch(t){t instanceof E&&t.code==="tenants_settings_moved"?(await this.load(),this.error=$(t)):(this.error=$(t)||a("saveError"),this.refusedSwitch=X(t).find(i=>i.startsWith("switch."))?.slice(7)??"")}finally{this.saving=!1}}label(s){return b(`k.${s}`)}hint(s,e,t){const i=[];return k(`x.${s.key}`)&&i.push(b(`x.${s.key}`)),k(`h.${s.key}`)&&s.type!=="int"&&i.push(b(`h.${s.key}`)),s.type==="int"&&(s.min!=null&&s.max!=null&&s.max<=xs&&i.push(a("range",{min:s.min,max:s.max})),s.zero_ok&&i.push(k(`z.${s.key}`)?b(`z.${s.key}`):s.key.includes("idle")?a("zeroNever"):a("zeroNone"))),s.key.startsWith("phase1b.")&&i.push(a("phase1b")),e||i.push(s.who==="sys"?a("sysOnly"):a("readOnly")),this.scope&&i.push(t?a("overridden"):a("inherited")),i.join(" · ")}control(s,e,t){const i=s.key,r=this.label(i);if(s.type==="bool"){const l=e===!0;return n`<sw-toggle .checked=${g(l)} label=${r} labelHidden data-setting=${i} ?disabled=${!t} @change=${P(l,()=>this.set(i,!l))}></sw-toggle>`}if(s.type==="choice"){const l=s.choices??[],d=l.map(c=>({value:c,label:b(`c.${i}.${c}`),attrs:{"data-choice":c}}));return l.length<=3&&d.every(c=>c.label.length<=ys)?n`<sw-segmented size="sm" label=${r} value=${String(e)} data-setting=${i} ?disabled=${!t} .options=${d}
          @change=${c=>this.set(i,String(c.detail.value))}></sw-segmented>`:n`<sw-field label=${r} inline><select data-setting=${i} ?disabled=${!t} .value=${g(String(e))} @change=${c=>this.set(i,c.target.value)}>
        ${d.map(c=>n`<option value=${c.value} ?selected=${c.value===e}>${c.label}</option>`)}</select></sw-field>`}if(s.type==="int"){const l=`${this.scope}|${i}`,d=l in this.raw?this.raw[l]:String(e),c=S(s,d),o=i.endsWith("_months")?a("months"):i.endsWith("_days")?a("days"):k(`h.${i}`)?b(`h.${i}`):"";return n`<input type="number" inputmode="numeric" step="1" min=${s.zero_ok?0:s.min??0} max=${s.max??""} .value=${g(d)} aria-label=${r} data-setting=${i}
          aria-invalid=${c?"false":"true"} ?disabled=${!t} @input=${m=>this.setInt(s,l,m.target.value)} />${o?n`<span class="unit">${o}</span>`:u}`}return n`<input type="text" maxlength=${s.max_len??80} .value=${g(String(e??""))} aria-label=${r} data-setting=${i} ?disabled=${!t}
      @change=${l=>this.set(i,l.target.value)} />`}setInt(s,e,t){this.raw={...this.raw,[e]:t},S(s,t)&&this.set(s.key,Number(t))}row(s){const{value:e,overridden:t}=this.shown(s.key),i=this.editable(s),r=ds(s.key,e);return n`<div class="srow" data-row=${s.key}>
      <div class="tx"><b>${this.label(s.key)}</b><span class=${this.scope&&t?"mark":""}>${this.hint(s,i,t)}</span>
        ${r?n`<span class="warn" data-warn role="status">${b(r)}</span>`:u}</div>
      <div class="ctl">${this.control(s,e,i)}
        ${this.scope&&t&&i?n`<button type="button" class="reset" data-reset=${s.key} @click=${()=>this.set(s.key,null)}>${a("reset")}</button>`:u}</div>
    </div>`}countRow(){const s=this.spec("count.words");if(!s)return u;const e=this.data.can.mgmt,t=this.counted?.text??this.hint({...s,per_building:!1},e,!1);return n`<div class="card count" data-group="count"><div class="srow" data-row=${s.key}>
      <div class="tx"><b>${this.label(s.key)}</b><span class=${this.counted?.bad?"warn":""} role="status" data-count-note>${t}</span></div>
      <div class="ctl"><sw-segmented size="sm" label=${this.label(s.key)} value=${String(this.data.values[s.key])} data-setting=${s.key} ?disabled=${!e||this.saving}
        .options=${(s.choices??[]).map(i=>({value:i,label:b(`c.${s.key}.${i}`),attrs:{"data-choice":i}}))}
        @change=${i=>void this.saveCount(String(i.detail.value))}></sw-segmented></div></div></div>`}async saveCount(s){if(!(!this.data||this.saving||s===this.data.values["count.words"])){this.saving=!0,this.counted=null;try{const e=await W({revision:this.data.revision,values:{"count.words":s}});this.data=e,this.counted={text:a("saved"),bad:!1},T(e.switches.enabled,C(e.values["site.kind"]),e.values["count.words"])}catch(e){e instanceof E&&e.code==="tenants_settings_moved"&&await this.load(),this.counted={text:$(e)||a("saveError"),bad:!0}}finally{this.saving=!1}}}switchRow(s){const e=this.data,t=s in this.switches?this.switches[s]:e.switches[s],i=e.can.sys,r=a(`k.switch.${s}`),l=[a(`h.switch.${s}`),i?"":a("sysOnly")].filter(Boolean).join(" · "),d=m=>{this.note="",this.refusedSwitch===s&&(this.refusedSwitch=""),this.switches={...this.switches,[s]:m}},c=this.refusedSwitch===s||s==="gate_prefix"&&!M.test(String(t)),o=s==="gate_prefix"?n`<input type="text" maxlength="20" dir="ltr" .value=${g(String(t))} aria-label=${r} aria-invalid=${c?"true":"false"} data-switch=${s} ?disabled=${!i} @change=${m=>d(m.target.value)} />`:n`<sw-toggle .checked=${g(t===!0)} label=${r} labelHidden data-switch=${s} ?disabled=${!i} @change=${P(t===!0,()=>d(t!==!0))}></sw-toggle>`;return n`<div class="srow" data-row=${`switch.${s}`}><div class="tx"><b>${r}</b><span>${l}</span></div><div class="ctl">${o}</div></div>`}scopeField(){const s=this.data.places;if(!s.length)return u;const e=[{value:j,label:a("scopeAll")},...s.map(t=>({value:t.id,label:s.filter(i=>i.name===t.name).length>1?`${t.name} · ${t.site_name}`:t.name}))];return n`<sw-field label=${a("scope")}><select data-scope .value=${g(this.scope)} @change=${t=>this.scope=t.target.value}>
      ${e.map(t=>n`<option value=${t.value} ?selected=${t.value===this.scope}>${t.label}</option>`)}</select></sw-field>`}groupField(){return n`<sw-field label=${a("groups")}><select data-group .value=${g(this.group)} @change=${s=>this.group=s.target.value}>
      ${H.map(s=>n`<option value=${s} ?selected=${s===this.group}>${a(`g.${s}`)}</option>`)}</select></sw-field>`}render(){const s=J();if(!this.data&&this.error)return n`<sw-page heading=${s}><sw-state-panel state="error" heading=${a("loadError")} hint=${this.error} actionLabel=${a("retry")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;if(!this.data)return n`<sw-page heading=${s}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;if(this.group==="types")return n`<sw-page heading=${s} data-tenants-settings><div class="bar">${this.groupField()}</div>${this.countRow()}<tenants-unit-types></tenants-unit-types></sw-page>`;const e=this.data.schema.filter(r=>cs(r.key)===this.group&&(!this.scope||r.per_building)),t=!this.scope&&this.group==="general"?$s.map(r=>this.switchRow(r)):[],i=this.data.can.sys||this.data.can.mgmt||this.data.can.mgmt_buildings.length>0;return n`<sw-page heading=${s} data-tenants-settings>
      <div class="bar">${this.scopeField()}${this.groupField()}</div>
      <div class="card" data-group=${this.group}>
        ${t}${e.map(r=>this.row(r))}
        ${!e.length&&!t.length?n`<div class="empty" data-tenants-state="no-building-keys">${a("noBuildingKeys")}</div>`:u}
        <div class="foot">
          <span class="msg ${this.error?"err":""}" role="status">${this.error||this.note||(i?"":a("readOnly"))}</span>
          ${i?n`<sw-button variant="primary" data-settings-save ?disabled=${!this.dirty()||!this.valid()||this.saving} @click=${()=>void this.save()}>${a("save")}</sw-button>`:u}
        </div>
      </div>
      ${this.data.can.sys&&!this.scope&&this.group==="general"?n`<customer-card-setting></customer-card-setting>`:u}
    </sw-page>`}};p.styles=L`
    :host { display: block; }
    .bar { display: flex; flex-wrap: wrap; gap: var(--sw-s-3); align-items: end; margin-block-end: var(--sw-s-3); max-inline-size: 52rem; }
    .bar > * { flex: 1 1 14rem; min-inline-size: 0; }
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-2) var(--sw-s-5);
      box-shadow: var(--sw-shadow-1); max-inline-size: 52rem; }
    .count { box-sizing: border-box; padding-block: 0; }
    .srow { display: flex; align-items: center; gap: var(--sw-s-3); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); min-inline-size: 0; }
    .srow:first-child { border-block-start: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .tx span { display: block; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .tx .mark { color: var(--sw-accent-text); }
    .tx .warn { color: var(--sw-warning-text); }
    .ctl { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; justify-content: flex-end; min-inline-size: 0; }
    input { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); }
    input[type='number'] { inline-size: 6rem; font-variant-numeric: tabular-nums; }
    input[type='text'] { inline-size: 14rem; max-inline-size: 100%; }
    input:focus-visible, .reset:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    .reset { font: inherit; font-size: var(--sw-fs-xs); color: var(--sw-accent-text); background: none; border: 0; cursor: pointer; padding: var(--sw-s-1); min-block-size: var(--sw-ctl-h-sm); }
    .empty { color: var(--sw-text-3); font-size: var(--sw-fs-sm); padding-block: var(--sw-s-3); }
    .foot { display: flex; gap: var(--sw-s-2); justify-content: flex-end; align-items: center; padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .foot .err { color: var(--sw-danger-text); }
    @media (max-width: 47.9375em) {
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
      .ctl { justify-content: flex-start; }
    }
    @media (pointer: coarse) { input, .reset { min-block-size: var(--sw-touch); } }
  `;w([h()],p.prototype,"data",2);w([h()],p.prototype,"error",2);w([h()],p.prototype,"note",2);w([h()],p.prototype,"counted",2);w([h()],p.prototype,"saving",2);w([h()],p.prototype,"group",2);w([h()],p.prototype,"scope",2);w([h()],p.prototype,"values",2);w([h()],p.prototype,"overrides",2);w([h()],p.prototype,"switches",2);w([h()],p.prototype,"raw",2);w([h()],p.prototype,"refusedSwitch",2);p=w([R("system-tenants")],p);export{p as SystemTenants};
