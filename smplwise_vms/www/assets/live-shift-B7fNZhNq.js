import{a as v,K as g,fJ as y,c as b,z as p,fK as w,fL as $,fM as m,cC as k,bi as x,A as h,b as i,fN as z,n as O,o as l,q as S}from"./index-DMovrgfE.js";import{h as E,a as _}from"./history-sheet-D_RnDZ55.js";import{T as C}from"./toast-controller-BPX0Tkjm.js";import{d as L,p as f,w as T,j as q,M as P,a as M,s as e,b as j,l as D,f as F,c as H,e as A}from"./shift-handover-WmnYswvl.js";import"./sw-logo-art-PLtEZJxU.js";import"./live-C1x6RkOf.js";import"./sw-pager-BRz2w_Ml.js";import"./area-text-cXj7bUu7.js";var K=Object.defineProperty,N=Object.getOwnPropertyDescriptor,d=(t,s,n,r)=>{for(var a=r>1?void 0:r?N(s,n):s,c=t.length-1,u;c>=0;c--)(u=t[c])&&(a=(r?u(s,n,a):u(a))||a);return r&&a&&K(s,n,a),a};const V=6e4,W={tickets:"ticket",alarms:"bell",incidents:"warning",doors:"door",devices:"offline",temperature:"thermometer",elevators:"elevator",generator:"bolt"};let o=class extends v{constructor(){super(...arguments),this.bubbleSkin=new g(this),this.toaster=new C(this,{ms:2600}),this.status="loading",this.error="",this.cur=null,this.period="current",this.summary=null,this.sumError="",this.pane="summary",this.endOpen=!1,this.histOpen=!1,this.acking=!1,this.young=!1,this.shown=new Map,this.seq=0,this.timer=0,this.wake=0,this.readFor="",this.onVisible=()=>{document.visibilityState==="visible"&&this.status==="ready"&&this.poll()}}connectedCallback(){super.connectedCallback(),document.addEventListener("visibilitychange",this.onVisible),this.load(!0)}disconnectedCallback(){super.disconnectedCallback(),document.removeEventListener("visibilitychange",this.onVisible),window.clearTimeout(this.timer),window.clearTimeout(this.wake)}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>{document.visibilityState==="visible"&&this.poll(),this.schedule()},V)}async load(t=!1){await this.fetchCurrent(t)&&await this.loadSummary(!0)}async poll(){await this.fetchCurrent(!1)&&await this.loadSummary(!1)}async fetchCurrent(t){try{return this.cur=await y(),this.status="ready",this.error="",t?(this.period=L(this.cur),this.pane=this.cur.pending&&this.cur.access==="site"?"handover":"summary"):this.period==="previous"&&!f(this.cur).includes("previous")&&(this.period="current"),this.cur.access!=="site"&&(this.pane="summary"),this.schedule(),!0}catch(s){return s instanceof b&&s.status===403?this.status="forbidden":this.cur||(this.status="error",this.error=p(s)),!1}}async loadSummary(t=!0){const s=Date.now(),n=T(this.period,this.cur,new Map([...this.shown].map(([c,u])=>[c,u.window])),s);this.young=this.period==="current"&&q(this.cur,s),window.clearTimeout(this.wake),this.young&&this.cur&&(this.wake=window.setTimeout(()=>void this.loadSummary(!1),Date.parse(this.cur.draft.from)+P-s+1e3));const r=M(n);if(!n){this.summary=null,this.readFor="";return}if(!t&&r===this.readFor&&(this.summary||this.sumError))return;const a=++this.seq;this.summary||(this.sumError="");try{const c="hours"in n?await w({hours:24}):await w(n);if(a!==this.seq)return;this.summary=c,this.sumError="",this.readFor=r}catch(c){if(a!==this.seq)return;this.sumError=p(c),this.readFor=r}}choose(t){t!==this.period&&(this.period=t,this.summary=null,this.sumError="",this.loadSummary(!0))}async copy(){const t=this.summary?.text??"";try{if(!t||!navigator.clipboard)throw new Error("no clipboard");await navigator.clipboard.writeText(t),this.toaster.show(e("copied"))}catch{this.toaster.show(e("copyFailed"))}}async acknowledge(){const t=this.cur?.latest;if(!(!t||this.acking)){this.acking=!0;try{await $(t.id),this.toaster.show(e("acked")),await this.load(),m()}catch(s){this.toaster.show(p(s)||e("ackError"))}finally{this.acking=!1}}}async sent(){this.endOpen=!1,this.toaster.show(e("esSent")),this.period="current",this.summary=null,await this.load(),m()}showHandover(t){this.shown.set(t.id,t),this.histOpen=!1,this.pane="summary",this.choose(`h:${t.id}`)}periodLabel(t){if(t==="previous")return e("pPrevious");if(t==="current")return e("pCurrent");if(t==="day")return e("pDay");const s=this.shown.get(t.slice(2));return e("pHandover",{t:s?k(s.created_at,{timeZone:this.cur?.zone,lang:x(["en"])}):""})}subheading(){const t=this.summary;if(!t)return"";const s=t.window,n=this.period==="current"&&this.cur?.draft.source==="clamped"?` · ${e("clamped")}`:"";return`${s.start_label} – ${s.end_label} · ${s.duration_text}${n}${t.quiet?` · ${e("quiet")}`:""}`}tile(t,s){const n=j(t),r=new Set(D(t,2).map(a=>a.key));return i`<article class="tile" data-section=${t.key} data-tone=${n} aria-label=${t.title}>
      <header class="th">
        <span class="ico" aria-hidden="true"><sw-icon name=${W[t.key]??"info"} size="18"></sw-icon></span>
        <h3>${t.title}</h3>
        ${t.truncated?i`<span class="part" data-truncated>${e("truncated")}</span>`:h}
      </header>
      <dl>${F(t).map(a=>i`<div class="fig" data-fig=${a.key} data-tone=${a.tone||h} ?data-zero=${a.n===0} ?data-lead=${r.has(a.key)}>
        <dt>${H(t.key,a.key,s)}</dt><dd>${a.minutes?a.n?A(a.n):"0":a.n}</dd></div>`)}</dl>
    </article>`}summaryPane(){if(this.young&&!this.summary)return i`<sw-state-panel icon="clock" compact state="empty" heading=${e("justBegan")} data-state="young"></sw-state-panel>`;if(this.sumError&&!this.summary)return i`<sw-state-panel compact state="error" heading=${e("loadError")} hint=${this.sumError} actionLabel=${e("retry")} @action=${()=>void this.loadSummary()} data-state="error"></sw-state-panel>`;if(!this.summary)return i`<div class="tiles" data-state="loading" role="status" aria-busy="true" aria-label=${e("title")}>${[0,1,2,3,4,5].map(()=>i`<div class="sk" aria-hidden="true"></div>`)}</div>`;if(!this.summary.sections.length)return i`<sw-state-panel icon="activity" compact state="empty" heading=${e("nothing")} data-state="empty"></sw-state-panel>`;const t=!this.summary.window.ends_now;return i`<div class="tiles" data-state="ready" ?data-quiet=${this.summary.quiet} ?data-past=${t}>${this.summary.sections.map(s=>this.tile(s,t))}</div>`}handoverPane(){const t=this.cur,s=t?.latest??null;return t?i`<section class="hand" ?data-for-me=${!!s?.can_read&&t.pending} data-state=${s?s.state:"empty"} aria-labelledby="hand-h">
      <h2 id="hand-h">${e("handoverTitle")}</h2>
      ${s?E(s,t.zone):i`<sw-state-panel icon="history" bare compact state="empty" heading=${e("emptyHandover")} data-state="empty"></sw-state-panel>`}
      ${s?.can_read?i`<sw-button variant="primary" icon="check" ?disabled=${this.acking} data-shift-ack @click=${()=>void this.acknowledge()}>${e("ack")}</sw-button>`:h}
    </section>`:i`<div class="sk sk-hand" aria-hidden="true"></div>`}render(){if(this.status==="forbidden")return i`<sw-page heading=${e("title")} data-shift-page><sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel></sw-page>`;if(this.status==="error")return i`<sw-page heading=${e("title")} data-shift-page><sw-state-panel state="error" heading=${e("loadError")} hint=${this.error} actionLabel=${e("retry")} @action=${()=>{this.status="loading",this.load(!0)}} data-state="error"></sw-state-panel></sw-page>`;const s=[...f(this.cur),...this.period.startsWith("h:")?[this.period]:[]],n=!!this.cur?.pending,r=this.cur?.access!=="scoped";return i`<sw-page heading=${e("title")} subheading=${this.subheading()} backHref=${z()?.teams?"#/shift/now":""} data-shift-page data-period=${this.period}>
      <div class="actions" slot="actions">
        <sw-segmented size="sm" label=${e("periodLabel")} value=${this.period} data-shift-period ?disabled=${!this.cur}
          .options=${s.map(a=>({value:a,label:this.periodLabel(a),attrs:{"data-period":a.startsWith("h:")?"handover":a}}))}
          @change=${a=>this.choose(a.detail.value)}></sw-segmented>
        <sw-button icon="copy" iconOnly label=${e("copy")} ?disabled=${!this.summary} data-shift-copy @click=${()=>void this.copy()}></sw-button>
        ${r?i`<sw-button icon="history" ?disabled=${!this.cur} data-shift-history @click=${()=>{this.histOpen=!0}}>${e("history")}</sw-button>`:h}
      </div>
      ${r?i`<sw-button slot="primary" variant="primary" icon="check" ?disabled=${!this.cur} data-shift-end @click=${()=>{this.endOpen=!0}}>${e("endShift")}</sw-button>`:h}
      ${r?this.panes(n):h}
      <div class="body" ?data-scoped=${!r}>
        ${r?i`<div ?data-pane-hidden=${this.pane!=="handover"} data-pane-body="handover">${this.handoverPane()}</div>`:h}
        <div ?data-pane-hidden=${this.pane!=="summary"} data-pane-body="summary">
          ${r?h:i`<p class="scoped" data-shift-scoped>${e("scopedLine")}</p>`}
          ${this.summaryPane()}
        </div>
      </div>
    </sw-page>
    ${r?i`<shift-end-sheet .open=${this.endOpen} .current=${this.cur} @close=${()=>{this.endOpen=!1}}
          @sent=${()=>void this.sent()} @moved=${()=>void this.load()}></shift-end-sheet>
        <shift-history-sheet .open=${this.histOpen} @close=${()=>{this.histOpen=!1}}
          @show-summary=${a=>this.showHandover(a.detail)}></shift-history-sheet>`:h}
    ${this.toaster.text?i`<div class="toast" role="status" aria-live="polite">${this.toaster.text}</div>`:h}`}panes(t){return i`<div class="panes">
        <sw-segmented block label=${e("panesLabel")} value=${this.pane} data-shift-panes
          .options=${[{value:"summary",label:e("paneSummary"),attrs:{"data-pane":"summary"}},{value:"handover",label:e("paneHandover"),attrs:{"data-pane":"handover"},...t?{badge:e("newBadge"),badgeAttrs:{"data-pane-new":""}}:{}}]}
          @change=${s=>{this.pane=s.detail.value}}></sw-segmented>
      </div>`}};o.styles=[_,O`
    :host { display: flex; flex-direction: column; inline-size: 100%; box-sizing: border-box; }
    sw-page { flex: 1 1 auto; min-block-size: 0; }
    .actions { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .panes { display: none; margin-block-end: var(--sw-s-3); }
    .body { display: grid; gap: var(--sw-s-4); grid-template-columns: minmax(0, 1fr); align-items: start; }
    @media (min-width: 75em) {
      .body { grid-template-columns: 22rem minmax(0, 1fr); }
    }
    @media (max-width: 74.9375em) {
      .panes { display: block; }
      [data-pane-hidden] { display: none; }
    }

    /* the handover card: the page's object on the start side; a handover that waits for this reader is a warm field */
    .hand {
      display: grid; gap: var(--sw-s-3); align-content: start; padding: var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
      --hv-lines: 7;
    }
    .hand[data-for-me] { background: color-mix(in srgb, var(--sw-warning) 7%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .hand h2 { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .hand sw-button[data-shift-ack] { justify-self: stretch; }
    /* a holder bound to floors: no card, one quiet line (the handovers speak of the whole site) */
    .body[data-scoped] { grid-template-columns: minmax(0, 1fr); }
    .scoped { margin: 0 0 var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-3); }

    /* the summary tiles: a ledger of figures per section */
    .tiles { display: grid; gap: var(--sw-s-3); grid-template-columns: repeat(auto-fill, minmax(min(13rem, 100%), 1fr)); align-content: start; min-inline-size: 0; }
    .tile {
      display: grid; gap: var(--sw-s-2); align-content: start; padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-4); border-radius: var(--sw-r-lg);
      background: var(--sw-surface); border: thin solid var(--sw-border); box-shadow: var(--sw-shadow-1); min-inline-size: 0;
    }
    .tile[data-tone='alarm'] { background: color-mix(in srgb, var(--sw-danger) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-danger) 55%, transparent); }
    .tile[data-tone='warn'] { background: color-mix(in srgb, var(--sw-warning) 8%, var(--sw-surface)); border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent); }
    .tile[data-tone='quiet'] { background: var(--sw-surface-2); box-shadow: none; }
    .th { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .ico { inline-size: var(--sw-s-8); block-size: var(--sw-s-8); border-radius: var(--sw-r-md); display: grid; place-items: center; flex: none; background: var(--sw-surface-3); color: var(--sw-text-2); }
    .tile[data-tone='alarm'] .ico { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
    .tile[data-tone='warn'] .ico { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .th h3 { margin: 0; flex: 1; min-inline-size: 0; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .part { font-size: var(--sw-fs-state); color: var(--sw-text-3); white-space: nowrap; }
    dl { margin: 0; display: grid; gap: var(--sw-s-1); }
    .fig { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .fig dt { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fig dd { margin: 0; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); line-height: 1.2; color: var(--sw-heading); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .fig:first-child dd { font-size: var(--sw-fs-2xl); letter-spacing: -0.02em; }
    .fig[data-zero] dd { color: var(--sw-text-3); font-weight: var(--sw-fw-medium); }
    .fig[data-tone='alarm'] dt, .fig[data-tone='alarm'] dd { color: var(--sw-danger-text); }
    .fig[data-tone='warn'] dt, .fig[data-tone='warn'] dd { color: var(--sw-warning-text); }
    .fig[data-tone] dt { font-weight: var(--sw-fw-semibold); }

    /* loading: the shapes of the page in still wells (a soft pulse where motion is welcome) */
    .sk { border-radius: var(--sw-r-lg); background: var(--sw-surface-3); min-block-size: 8.5rem; }
    .sk-hand { min-block-size: 16rem; }
    @media (prefers-reduced-motion: no-preference) {
      .sk { animation: sk-pulse 1.4s var(--sw-ease) infinite alternate; }
    }
    @keyframes sk-pulse { from { opacity: 1; } to { opacity: 0.55; } }

    .toast {
      position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0rem) + var(--sw-s-5)); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw;
      background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: var(--sw-s-2) var(--sw-s-4); z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
      transform: translateY(0); transition: transform var(--sw-t-med) var(--sw-ease);
    }
    @starting-style { .toast { transform: translateY(var(--sw-s-2)); } }

    /* a phone: two tiles a row, each with its leading figure and what is still going on (the rest is in the copied text) */
    @media (max-width: 47.9375em) {
      .tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
      .tile { padding: var(--sw-s-2) var(--sw-s-3) var(--sw-s-3); gap: var(--sw-s-1); }
      .ico { inline-size: var(--sw-s-6); block-size: var(--sw-s-6); }
      .fig:not([data-lead]) { display: none; }
      .fig:first-child dd { font-size: var(--sw-fs-xl); }
      /* the worst card (long notes, ten items, readers) fits a 390 x 844 phone under the pane switch without scrolling */
      .hand { --hv-lines: 4; padding: var(--sw-s-3); gap: var(--sw-s-2); }
    }
  `];d([l()],o.prototype,"status",2);d([l()],o.prototype,"error",2);d([l()],o.prototype,"cur",2);d([l()],o.prototype,"period",2);d([l()],o.prototype,"summary",2);d([l()],o.prototype,"sumError",2);d([l()],o.prototype,"pane",2);d([l()],o.prototype,"endOpen",2);d([l()],o.prototype,"histOpen",2);d([l()],o.prototype,"acking",2);d([l()],o.prototype,"young",2);o=d([S("live-shift")],o);export{o as LiveShift};
