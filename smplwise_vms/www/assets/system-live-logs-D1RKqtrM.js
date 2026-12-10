import{ae as v,bg as E,gO as _,gP as L,a as O,aX as R,c as f,q as C,A as d,b as i,C as z,e as N,j as P,k as c,m as T}from"./index-BD0daTe0.js";import{l as b}from"./live-CDteLFpC.js";import"./sw-pager-DXzI5J45.js";import{_ as x}from"./sw-logo-art-PLtEZJxU.js";import{l as a,a as A}from"./live-logs-ZS7CneFn.js";import{t as g}from"./system-a-b0xWVcON.js";import{s as I}from"./settings-CugJAcdC.js";const M=["DEBUG","INFO","WARNING","ERROR"],$=["INFO","WARNING","ERROR"],F=4e3,D=10,G=8,u=12,q=200,H=(e,t,o=q)=>{const n=new URLSearchParams({level:e.level,limit:String(o)});return e.q.trim()&&n.set("q",e.q.trim()),e.component.trim()&&n.set("component",e.component.trim()),t!=null&&n.set("after",String(t)),n.toString()};async function y(e,t){return v()?E(`health/logs/live?${H(e,t)}`):(await x(async()=>{const{demoLiveLogs:o}=await import("./live-logs-demo-Srcv7spm.js");return{demoLiveLogs:o}},[],import.meta.url)).demoLiveLogs(e,t)}async function Q(){if(!v())return(await x(async()=>{const{demoSearches:t}=await import("./live-logs-demo-Srcv7spm.js");return{demoSearches:t}},[],import.meta.url)).demoSearches();const e=await _();return S(e.prefs["logs.searches"])}async function W(e){if(!v())return e;const t=await L({"logs.searches":e.length?e:null});return S(t.prefs["logs.searches"])}function S(e){return Array.isArray(e)?e.filter(t=>!!t&&typeof t=="object"&&typeof t.name=="string").map(t=>({name:t.name,q:typeof t.q=="string"?t.q:"",component:typeof t.component=="string"?t.component:"",level:M.includes(t.level)?t.level:"INFO"})):[]}function B(e,t){const o=t.name.trim();if(!o)return[...e];const n=e.filter(s=>s.name.trim().toLowerCase()!==o.toLowerCase());return[{...t,name:o},...n].slice(0,u)}function j(e,t,o=q){const n=new Set,s=[];for(const p of[...t,...e].sort((h,k)=>k.seq-h.seq))if(!n.has(p.seq)&&(n.add(p.seq),s.push(p),s.length>=o))break;return s}function U(e,t,o){const n=Math.max(1,Math.ceil(e.length/o)),s=Math.min(Math.max(1,Math.floor(t)||1),n);return{rows:e.slice((s-1)*o,s*o),page:s,pages:n}}const V=e=>e==="ERROR"||e==="CRITICAL"?"error":e==="WARNING"?"stale":"neutral",w=(e,t)=>e.level===t.level&&e.q.trim()===t.q.trim()&&e.component.trim()===t.component.trim(),X=(e,t)=>e!=null&&t<e;var K=Object.defineProperty,Y=Object.getOwnPropertyDescriptor,l=(e,t,o,n)=>{for(var s=n>1?void 0:n?Y(t,o):t,p=e.length-1,h;p>=0;p--)(h=e[p])&&(s=(n?h(t,o,s):h(s))||s);return n&&s&&K(t,o,s),s};const J=6,Z=400,m={level:"INFO",q:"",component:""};let r=class extends O{constructor(){super(...arguments),this.skin=new R(this),this.loadState="loading",this.query={...m},this.doc=null,this.rows=[],this.matched=0,this.following=!0,this.page=1,this.open=null,this.searches=[],this.naming=!1,this.name="",this.note=null,this.pollError=!1,this.phone=!1,this.lastSeq=null,this.applied={...m},this.timer=0,this.debounce=0,this.noteTimer=0,this.inFlight=!1,this.generation=0,this.mq=null,this.onMq=()=>{this.phone=!!this.mq?.matches}}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia("(max-width: 47.9375em)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.reload(),this.loadSaved(),this.timer=window.setInterval(()=>void this.tick(),F)}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),window.clearInterval(this.timer),window.clearTimeout(this.debounce),window.clearTimeout(this.noteTimer)}async reload(){const e=++this.generation,t={...this.query};try{const o=await y(t);if(e!==this.generation)return;this.applied=t,this.doc=o,this.rows=o.records,this.matched=o.matched,this.lastSeq=o.last_seq,this.page=1,this.open=null,this.pollError=!1,this.loadState="ready"}catch(o){if(e!==this.generation)return;this.loadState=o instanceof f&&o.status===403?"forbidden":"error"}}async tick(){if(!this.following||this.loadState!=="ready"||this.inFlight||document.hidden||this.lastSeq==null||!w(this.applied,this.query))return;this.inFlight=!0;const e=this.generation;try{const t=await y(this.applied,this.lastSeq);if(e!==this.generation)return;if(X(this.lastSeq,t.last_seq)){this.reload();return}t.records.length&&(this.rows=j(this.rows,t.records),this.matched+=t.matched),this.doc=t,this.lastSeq=t.last_seq,this.pollError=!1}catch(t){t instanceof f&&t.status===403?this.loadState="forbidden":this.pollError=!0}finally{this.inFlight=!1}}async loadSaved(){try{this.searches=await Q()}catch{this.searches=[]}}setQuery(e,t=!0){this.query={...this.query,...e},window.clearTimeout(this.debounce),t?this.reload():this.debounce=window.setTimeout(()=>void this.reload(),Z)}flash(e,t){this.note={tone:e,text:t},window.clearTimeout(this.noteTimer),this.noteTimer=window.setTimeout(()=>{this.note=null},5e3)}async storeSearches(e,t){try{this.searches=await W(e),this.flash("ok",t)}catch(o){this.flash("err",a("saveFailed",{error:C(o)}))}}async saveCurrent(){const e=this.name.trim();e&&(this.naming=!1,this.name="",await this.storeSearches(B(this.searches,{name:e.slice(0,40),...this.query,q:this.query.q.trim(),component:this.query.component.trim()}),a("savedOk",{name:e})))}renderBar(){const e=this.query,t=this.doc?.components??[],o=e.component&&!t.some(s=>s.component===e.component)?[e.component,...t.map(s=>s.component)]:t.map(s=>s.component),n=!w(e,m);return i`<sw-card data-logs-filters>
      <div class="bar">
        <sw-field class="fld" label=${a("level")}>
          <select data-logs-level @change=${s=>this.setQuery({level:s.target.value})}>
            ${(e.level==="DEBUG"?["DEBUG",...$]:$).map(s=>i`<option value=${s} .selected=${s===e.level}>${a(`lv${s}`)}</option>`)}
          </select></sw-field>
        <sw-field class="fld" label=${a("component")}>
          <select data-logs-component @change=${s=>this.setQuery({component:s.target.value})}>
            <option value="" .selected=${!e.component}>${a("allComponents")}</option>
            ${o.map(s=>i`<option value=${s} .selected=${s===e.component}>${s}</option>`)}
          </select></sw-field>
        <sw-field class="fld grow" label=${a("search")}>
          <input type="search" data-logs-search maxlength="200" placeholder=${a("searchPh")} .value=${b(e.q)}
            @input=${s=>this.setQuery({q:s.target.value},!1)} /></sw-field>
        <span class="state" ?data-live=${this.following} data-logs-state=${this.following?"live":"paused"} title=${this.following?a("liveHint"):a("pausedHint")}>
          <span class="dot"></span>${this.following?a("live"):a("paused")}</span>
        <sw-button size="sm" variant="secondary" icon=${this.following?"pause":"play"} data-logs-follow
          @click=${()=>{this.following=!this.following,this.following&&this.tick()}}>${this.following?a("pause"):a("follow")}</sw-button>
        ${n?i`<sw-button size="sm" variant="ghost" data-logs-clear @click=${()=>this.setQuery({...m})}>${a("clear")}</sw-button>`:d}
      </div>
      <div class="saved" data-logs-saved>
        <span class="lbl">${a("saved")}</span>
        ${this.searches.length?this.searches.map(s=>i`<span class="chip" ?data-on=${w(s,e)} data-logs-saved-item=${s.name}>
            <button type="button" data-logs-saved-apply @click=${()=>this.setQuery({level:s.level,q:s.q,component:s.component})}>${s.name}</button>
            <button type="button" class="x" data-logs-saved-remove aria-label=${a("remove",{name:s.name})} title=${a("remove",{name:s.name})}
              @click=${()=>void this.storeSearches(this.searches.filter(p=>p!==s),a("removedOk",{name:s.name}))}>×</button></span>`):i`<span class="small" style="margin:0">${a("noSaved")}</span>`}
        ${this.naming?d:i`<sw-button size="sm" variant="ghost" icon="bookmark" data-logs-save-open title=${this.searches.length>=u?a("savedFull",{n:u}):""}
          @click=${()=>{this.naming=!0}}>${a("save")}</sw-button>`}
      </div>
      ${this.naming?i`<form class="naming" data-logs-save-form @submit=${s=>{s.preventDefault(),this.saveCurrent()}}>
          <sw-field class="fld grow" label=${a("saveName")}><input data-logs-save-name maxlength="40" placeholder=${a("saveNamePh")} .value=${b(this.name)}
            @input=${s=>{this.name=s.target.value}} /></sw-field>
          <sw-button size="sm" type="submit" data-logs-save-go ?disabled=${!this.name.trim()} @click=${()=>void this.saveCurrent()}>${a("saveGo")}</sw-button>
          <sw-button size="sm" variant="ghost" data-logs-save-cancel @click=${()=>{this.naming=!1,this.name=""}}>${a("cancel")}</sw-button>
        </form>`:d}
      ${this.note?i`<div class="msg ${this.note.tone} note" role=${this.note.tone==="err"?"alert":"status"} data-logs-note>${this.note.text}</div>`:d}
    </sw-card>`}renderRow(e){const t=this.open===e.seq,o=new Date(e.at);return i`<button type="button" class="row" data-log-row=${e.seq} data-level=${e.level} ?data-open=${t} aria-expanded=${t?"true":"false"}
        title=${t?"":e.message} @click=${()=>{this.open=t?null:e.seq}}>
      <span class="t" title=${z(o)}>${N(o,{seconds:!0})}</span>
      <sw-badge kind=${V(e.level)} label=${A(e.level)}></sw-badge>
      <span class="comp">${e.component}</span>
      <span class="msg-text">${e.message}</span>
      ${t&&e.correlation_id?i`<span class="cid" data-log-cid>${a("request",{id:e.correlation_id})}</span>`:d}
    </button>`}renderLines(){const e=this.phone?J:D,t=U(this.rows,this.page,e);return i`<sw-card heading=${a("lines")} subheading=${a("linesSub",{shown:this.matched})} data-logs-lines>
      ${t.rows.length?i`<div class="rows" role="list">${t.rows.map(o=>this.renderRow(o))}</div>`:i`<sw-state-panel icon="search" compact bare state="empty" heading=${a("noLines")} hint=${a("noLinesHint")} data-logs-empty></sw-state-panel>`}
      <div class="foot">
        <span>${this.pollError?i`<span role="status" data-logs-poll-error>${a("pollFailed")}</span>`:d}</span>
        ${t.pages>1?i`<sw-pager data-logs-pager .page=${t.page} .pages=${t.pages} @page-change=${o=>{this.page=o.detail.page,this.open=null}}></sw-pager>`:d}
      </div>
    </sw-card>`}renderSide(){const e=this.doc,t=e?.components??[],o=t.slice(0,G);return i`<div class="side">
      <sw-card heading=${a("byComponent")} subheading=${a("byComponentSub")} data-logs-components>
        ${e?i`<div class="totals">
            <sw-badge kind=${e.totals.errors?"error":"neutral"} label=${a("nErrors",{n:e.totals.errors})} data-logs-total-errors></sw-badge>
            <sw-badge kind=${e.totals.warnings?"stale":"neutral"} label=${a("nWarnings",{n:e.totals.warnings})} data-logs-total-warnings></sw-badge></div>`:d}
        ${o.length?i`<div class="comps">${o.map(n=>i`<button type="button" class="crow" data-logs-comp=${n.component} ?data-on=${this.query.component===n.component}
              aria-pressed=${this.query.component===n.component?"true":"false"} title=${n.component}
              @click=${()=>this.setQuery({component:this.query.component===n.component?"":n.component})}>
              <span class="n">${n.component}</span>
              ${n.errors?i`<sw-badge kind="error" label=${String(n.errors)} title=${a("errors")}></sw-badge>`:d}
              ${n.warnings?i`<sw-badge kind="stale" label=${String(n.warnings)} title=${a("warnings")}></sw-badge>`:d}
            </button>`)}</div>
            ${t.length>o.length?i`<p class="small">${a("more",{n:t.length-o.length})}</p>`:d}`:i`<p class="small" data-logs-no-issues>${a("noIssues")}</p>`}
      </sw-card>
      <sw-card data-logs-about>
        <p class="small" style="margin:0" data-logs-hidden>${a("hidden")}</p>
        ${e?i`<p class="small" data-logs-ring>${a("ring",{capacity:e.ring.capacity,held:e.ring.held})}${e.ring.dropped_since_start?` ${a("dropped",{n:e.ring.dropped_since_start})}`:""}</p>`:d}
      </sw-card>
    </div>`}render(){const e=a("title");if(this.loadState==="loading")return i`<sw-page crumbs=${g("הגדרות")} heading=${e} subheading=${a("sub")} data-live-logs data-state="loading">
        <sw-state-panel state="loading" heading=${a("loading")}></sw-state-panel></sw-page>`;if(this.loadState!=="ready"){const t=this.loadState==="forbidden";return i`<sw-page crumbs=${g("הגדרות")} heading=${e} data-live-logs data-state=${this.loadState}>
        <sw-state-panel icon="lock" state=${t?"forbidden":"error"} heading=${t?a("forbiddenTitle"):a("errorTitle")}
          hint=${t?"":a("errorHint")} actionLabel=${t?"":a("retry")} @action=${()=>{this.loadState="loading",this.reload()}}></sw-state-panel></sw-page>`}return i`<sw-page wide crumbs=${g("הגדרות")} heading=${e} subheading=${a("sub")} data-live-logs data-state="ready" data-following=${this.following?"on":"off"}>
      ${this.renderBar()}
      <div class="layout" style="margin-block-start: var(--sw-gap)">${this.renderLines()}${this.renderSide()}</div>
    </sw-page>`}};r.styles=[I,P`
    :host {
      display: block;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--sw-s-10) * 7));
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .side {
      display: grid;
      gap: var(--sw-gap);
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    .fld {
      min-inline-size: 0;
    }
    .fld.grow {
      flex: 1;
      min-inline-size: calc(var(--sw-s-10) * 4);
    }
    @media (max-width: 47.9375em) {
      .bar {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        align-items: center;
      }
      .fld.grow {
        grid-column: 1 / -1;
        min-inline-size: 0;
      }
    }
    .state {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .dot {
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: 50%;
      background: var(--sw-unknown);
    }
    .state[data-live] .dot {
      background: var(--sw-live);
      box-shadow: 0 0 0 var(--sw-s-1) color-mix(in srgb, var(--sw-live) 22%, transparent);
    }
    .saved {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-1h);
      margin-block-start: var(--sw-s-3);
    }
    .saved .lbl {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      margin-inline-end: var(--sw-s-1);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
      overflow: hidden;
    }
    .chip[data-on] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .chip button {
      all: unset;
      cursor: pointer;
      padding: var(--sw-s-1) var(--sw-s-2);
    }
    .chip button.x {
      padding-inline: var(--sw-s-1h);
      color: var(--sw-text-3);
      border-inline-start: thin solid var(--sw-border);
    }
    .chip button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .naming {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .rows {
      display: grid;
      gap: 0;
    }
    .row {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: grid;
      grid-template-columns: auto auto minmax(0, calc(var(--sw-s-10) * 3)) minmax(0, 1fr);
      gap: var(--sw-s-2);
      align-items: baseline;
      padding: var(--sw-s-1) var(--sw-s-2);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .row:hover {
      background: var(--sw-hover-wash);
    }
    .row:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .row[data-level='ERROR'],
    .row[data-level='CRITICAL'] {
      background: color-mix(in srgb, var(--sw-danger) 5%, transparent);
    }
    .row[data-level='WARNING'] {
      background: color-mix(in srgb, var(--sw-stale) 5%, transparent);
    }
    .t {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
      direction: ltr;
    }
    .comp {
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      direction: ltr;
      text-align: start;
    }
    .msg-text {
      direction: ltr;
      text-align: start;
      unicode-bidi: plaintext;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 1;
      -webkit-box-orient: vertical;
      word-break: break-word;
      font-family: var(--sw-font-mono);
    }
    .row[data-open] {
      background: var(--sw-accent-soft);
    }
    .row[data-open] .msg-text {
      -webkit-line-clamp: 6;
    }
    .cid {
      grid-column: 1 / -1;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: auto auto minmax(0, 1fr);
      }
      .row .comp {
        grid-column: 3;
      }
      .row .msg-text {
        grid-column: 1 / -1;
      }
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .comps {
      display: grid;
      gap: var(--sw-s-1);
    }
    .crow {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: var(--sw-s-1h);
      padding: var(--sw-s-1) var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .crow:hover {
      background: var(--sw-hover-wash);
    }
    .crow[data-on] {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .crow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(-1 * var(--sw-focus-w));
    }
    .crow .n {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      direction: ltr;
      text-align: start;
    }
    .totals {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-end: var(--sw-s-2);
    }
    .small {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      margin: var(--sw-s-2) 0 0;
    }
    .note {
      margin-block-start: var(--sw-s-2);
    }
  `];l([c()],r.prototype,"loadState",2);l([c()],r.prototype,"query",2);l([c()],r.prototype,"doc",2);l([c()],r.prototype,"rows",2);l([c()],r.prototype,"matched",2);l([c()],r.prototype,"following",2);l([c()],r.prototype,"page",2);l([c()],r.prototype,"open",2);l([c()],r.prototype,"searches",2);l([c()],r.prototype,"naming",2);l([c()],r.prototype,"name",2);l([c()],r.prototype,"note",2);l([c()],r.prototype,"pollError",2);l([c()],r.prototype,"phone",2);r=l([T("system-live-logs")],r);export{r as SystemLiveLogs};
