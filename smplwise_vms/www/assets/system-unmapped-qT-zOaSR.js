import{a as f,aY as v,c as $,eH as a,q as m,eI as c,b as i,A as w,j as b,k as l,m as y}from"./index-B1HuBcjX.js";import"./sw-pager-QyKuCo68.js";import{l as k,a as x,b as u,s as I,K as S,c as _,t as z,v as O,p as T,R as j}from"./unmapped-DxqaUMMg.js";import{t as g}from"./system-a-B0ejKjSp.js";import{s as q}from"./settings-BP5N_lnI.js";import"./sw-logo-art-PLtEZJxU.js";var E=Object.defineProperty,P=Object.getOwnPropertyDescriptor,d=(e,s,t,r)=>{for(var n=r>1?void 0:r?P(s,t):s,p=e.length-1,h;p>=0;p--)(h=e[p])&&(n=(r?h(s,t,n):h(n))||n);return r&&n&&E(s,t,n),n};const C=5;let o=class extends f{constructor(){super(...arguments),this.skin=new v(this),this.loadState="loading",this.doc=null,this.kind="all",this.showIgnored=!1,this.page=1,this.busy=null,this.note=null,this.phone=!1,this.mq=null,this.noteTimer=0,this.onMq=()=>{this.phone=!!this.mq?.matches}}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia("(max-width: 47.9375em)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),window.clearTimeout(this.noteTimer)}async load(){try{this.doc=await k(),this.loadState="ready"}catch(e){this.loadState=e instanceof $&&e.status===403?"forbidden":"error"}}flash(e,s){this.note={tone:e,text:s},window.clearTimeout(this.noteTimer),this.noteTimer=window.setTimeout(()=>{this.note=null},5e3)}async add(e){if(this.doc){this.busy=e.key;try{await x(e),this.doc=u(this.doc,[e.key],"added"),this.flash("ok",a("added",{name:e.name}))}catch(s){this.flash("err",a("addFailed",{name:e.name,error:m(s)}))}finally{this.busy=null}}}async toggleIgnore(e){if(!this.doc)return;const s=!e.ignored;this.busy=e.key;try{await I([e.key],s),this.doc=u(this.doc,[e.key],s?"ignored":"restored"),this.flash("ok",a(s?"ignoredOk":"restoredOk",{name:e.name}))}catch(t){this.flash("err",a("changeFailed",{error:m(t)}))}finally{this.busy=null}}renderKinds(e){const s=n=>e.counts.find(p=>p.kind===n)?.[this.showIgnored?"ignored":"open"]??0,t=this.showIgnored?e.ignored:e.open,r=(n,p,h)=>i`<button type="button" class="kind" data-unmapped-kind=${n} aria-pressed=${this.kind===n?"true":"false"}
        @click=${()=>{this.kind=n,this.page=1}}>${p}<span class="n">${h}</span></button>`;return i`<div class="kinds" role="group">${r("all",a("all"),t)}${S.filter(n=>s(n)>0||this.kind===n).map(n=>r(n,c("k_",n),s(n)))}</div>`}renderRow(e){const s=_(e),t=this.busy===e.key,r=[e.area_name,e.detail,e.kind==="door"&&e.suggestion?a("suggestion",{relay:e.suggestion.relay}):null].filter(Boolean).join(" · ");return i`<div class="row" role="listitem" data-unmapped-row=${e.key} data-kind=${e.kind}>
      <span class="name"><strong title=${e.name}>${e.name}</strong><span class="ref" title=${e.ref}>${e.ref}</span></span>
      <sw-badge kind="neutral" label=${c("k_",e.kind)}></sw-badge>
      <span class="where" title=${r}>${r||"—"}</span>
      <span class="acts">
        ${e.ignored?i`<sw-button size="sm" variant="secondary" data-unmapped-restore ?disabled=${t} @click=${()=>void this.toggleIgnore(e)}>${a("restore")}</sw-button>`:i`${s.how==="call"?i`<sw-button size="sm" variant="primary" icon="plus" data-unmapped-add ?disabled=${t} @click=${()=>void this.add(e)}>${c("a_",e.kind)}</sw-button>`:i`<a href=${s.href} data-unmapped-open>${c("o_",e.kind)} ‹</a>`}
            <sw-button size="sm" variant="ghost" data-unmapped-ignore ?disabled=${t} @click=${()=>void this.toggleIgnore(e)}>${a("ignore")}</sw-button>`}
      </span>
    </div>`}renderTruncated(e){const s=this.showIgnored?[]:z(e,this.kind);return s.length?i`<div class="msg warn note" role="status" data-unmapped-truncated=${s.join(" ")}>${a("truncated",{list:s.map(t=>c("k_",t)).join(", ")})}</div>`:w}renderList(e){const s=O(e.items,this.kind,this.showIgnored),t=T(s,this.page,this.phone?C:j);return i`<sw-card data-unmapped-list>
      ${this.note?i`<div class="msg ${this.note.tone} note" role=${this.note.tone==="err"?"alert":"status"} data-unmapped-note>${this.note.text}</div>`:w}
      ${e.failed.length?i`<div class="msg err note" role="status" data-unmapped-failed>${a("failed",{list:e.failed.map(r=>c("k_",r)).join(", ")})}</div>`:w}
      ${this.renderTruncated(e)}
      ${this.renderKinds(e)}
      ${t.rows.length?i`<div class="rows" role="list">${t.rows.map(r=>this.renderRow(r))}</div>`:i`<sw-state-panel icon="check" compact bare state="empty" heading=${this.showIgnored?a("emptyIgnored"):a("empty")} hint=${this.showIgnored?"":a("emptyHint")} data-unmapped-empty></sw-state-panel>`}
      <div class="foot">
        <sw-button size="sm" variant="ghost" data-unmapped-show-ignored @click=${()=>{this.showIgnored=!this.showIgnored,this.kind="all",this.page=1}}>
          ${this.showIgnored?a("showOpen"):a("showIgnored",{n:e.ignored})}</sw-button>
        ${t.pages>1?i`<sw-pager data-unmapped-pager .page=${t.page} .pages=${t.pages} @page-change=${r=>{this.page=r.detail.page}}></sw-pager>`:w}
      </div>
    </sw-card>`}renderSide(e){return i`<div class="side">
      <sw-card heading=${a("links")} data-unmapped-links>
        <p class="small">${a("linksHint")}</p>
        <ul class="links">${e.links.map(s=>i`<li><a href=${s.href} data-unmapped-link=${s.id}>${c("link_",s.id)} ‹</a></li>`)}</ul>
      </sw-card>
    </div>`}render(){const e=a("title");if(this.loadState==="loading")return i`<sw-page crumbs=${g("הגדרות")} heading=${e} subheading=${a("sub")} data-unmapped data-state="loading">
        <sw-state-panel state="loading" heading=${a("loading")}></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.doc){const t=this.loadState==="forbidden";return i`<sw-page crumbs=${g("הגדרות")} heading=${e} data-unmapped data-state=${this.loadState}>
        <sw-state-panel icon="search" state=${t?"forbidden":"error"} heading=${t?a("forbiddenTitle"):a("errorTitle")}
          hint=${t?"":a("errorHint")} actionLabel=${t?"":a("retry")} @action=${()=>{this.loadState="loading",this.load()}}></sw-state-panel></sw-page>`}const s=this.doc;return i`<sw-page wide crumbs=${g("הגדרות")} heading=${e} subheading=${a("sub")} data-unmapped data-state="ready" data-open=${s.open}>
      <div class="layout">${this.renderList(s)}${this.renderSide(s)}</div>
    </sw-page>`}};o.styles=[q,b`
    :host {
      display: block;
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, calc(var(--sw-s-10) * 6));
      gap: var(--sw-gap);
      align-items: start;
    }
    @media (max-width: 63.9375em) {
      .layout {
        grid-template-columns: minmax(0, 1fr);
      }
    }
    .kinds {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
      margin-block-end: var(--sw-s-3);
    }
    .kind {
      all: unset;
      box-sizing: border-box;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1h);
      min-block-size: var(--sw-ctl-h-sm);
      padding: 0 var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
    }
    .kind[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .kind:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .kind .n {
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-3);
    }
    .rows {
      display: grid;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) auto minmax(0, 1fr) auto;
      gap: var(--sw-s-2) var(--sw-s-3);
      align-items: center;
      padding: var(--sw-s-1h) var(--sw-s-1);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .name {
      display: grid;
      min-inline-size: 0;
    }
    .name strong {
      font-weight: var(--sw-fw-semibold);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ref {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      text-align: end;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .where {
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .acts {
      display: flex;
      gap: var(--sw-s-1);
      justify-content: end;
      flex-wrap: wrap;
    }
    .acts a {
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      align-self: center;
      padding-inline: var(--sw-s-2);
    }
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .where {
        grid-column: 1 / -1;
      }
      .acts {
        grid-column: 1 / -1;
        justify-content: start;
      }
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-2);
    }
    .side {
      display: grid;
      gap: var(--sw-gap);
    }
    .links {
      display: grid;
      gap: var(--sw-s-1);
      margin: var(--sw-s-2) 0 0;
      padding: 0;
      list-style: none;
    }
    .links a {
      color: var(--sw-accent-text);
    }
    .small {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      margin: 0;
    }
    .note {
      margin-block-end: var(--sw-s-2);
    }
  `];d([l()],o.prototype,"loadState",2);d([l()],o.prototype,"doc",2);d([l()],o.prototype,"kind",2);d([l()],o.prototype,"showIgnored",2);d([l()],o.prototype,"page",2);d([l()],o.prototype,"busy",2);d([l()],o.prototype,"note",2);d([l()],o.prototype,"phone",2);o=d([y("system-unmapped")],o);export{o as SystemUnmapped};
