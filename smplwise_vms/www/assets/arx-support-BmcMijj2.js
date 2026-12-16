const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as $}from"./sw-logo-art-PLtEZJxU.js";import{a as y,hx as k,bI as x,c as g,z as _,hy as C,hz as P,hA as z,bp as M,hB as t,hC as O,hD as D,hE as f,A as h,b as l,hF as T,hG as R,hH as j,n as A,E as L,o as c,ej as S,q as E}from"./index-CcrVZYNL.js";import"./sw-pager-BjJlDLAq.js";import{fmtWhen as b}from"./access-DXN1K_Db.js";import{c as I}from"./confirm-dialog-DKb9QY-X.js";var U=Object.defineProperty,B=Object.getOwnPropertyDescriptor,d=(e,i,n,s)=>{for(var a=s>1?void 0:s?B(i,n):i,p=e.length-1,u;p>=0;p--)(u=e[p])&&(a=(s?u(i,n,a):u(a))||a);return s&&a&&U(i,n,a),a};const v=280,m=104,w=12;let o=class extends y{constructor(){super(...arguments),this.remoteVideo=null,this.session=null,this.tech=null,this.tab="system",this.page=1,this.perPage=6,this.busy=!1,this.note="",this.offline=!1,this.closed=!1,this.detail=null,this.watching=null,this.countdown=new k,this.poll=new x(this),this.ro=null}connectedCallback(){super.connectedCallback(),this.load(),this.poll.every("session",2e4,()=>this.readSession(),{when:()=>!this.closed}),this.poll.every("tech",6e4,()=>this.readTech(),{when:()=>!this.closed&&!this.busy}),this.poll.every("clock",5e3,()=>this.clock(),{when:()=>!this.closed}),this.ro=new ResizeObserver(()=>this.fit())}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}updated(){this.grid&&this.ro?.observe(this.grid)}fit(){const e=this.grid;if(!e)return;const i=Math.max(1,Math.floor((e.clientWidth+w)/(Math.min(v,e.clientWidth)+w))),n=Math.max(1,Math.floor((e.clientHeight+w)/(m+w)));i*n!==this.perPage&&(this.perPage=i*n)}clock(){this.session&&this.countdown.seconds<=0?this.readSession():this.requestUpdate()}failed(e){if(e instanceof g&&(e.status===401||e.code==="support_window_closed"||e.code==="support_window_only")){this.closed=!0,this.watching=null,this.detail=null,this.tech=null;return}e instanceof g&&e.status>=400&&e.status<500?this.note=_(e):this.offline=!0}async load(){await this.readSession(),this.closed||await this.readTech()}async readSession(){try{const e=await C();this.session=e,this.countdown.set(e.remaining_s);const i=this.offline;this.offline=!1,i&&!this.tech&&this.readTech()}catch(e){this.failed(e)}}async readTech(){try{this.tech=await P(),this.offline=!1}catch(e){this.failed(e)}}async run(e){if(!this.busy){this.busy=!0,this.note="";try{await e()}catch(i){this.failed(i)}finally{this.busy=!1}}}check(){this.run(async()=>{this.tech=await z()})}diagnostics(){this.run(async()=>{const e=await fetch(M("support-window/diagnostics"),{method:"POST",credentials:"same-origin",cache:"no-store"});if(!e.ok){const n=await e.json().catch(()=>null);e.status===401||n?.code==="support_window_closed"?this.closed=!0:this.note=n?.user_message??"";return}const i=document.createElement("a");i.href=URL.createObjectURL(await e.blob()),i.download=/filename="([^"]+)"/.exec(e.headers.get("Content-Disposition")??"")?.[1]??"arx-diagnostics.json",i.click(),setTimeout(()=>URL.revokeObjectURL(i.href),1e4)})}async finish(){await I({heading:t("pFinishTitle"),body:t("pFinishBody"),danger:!0,confirmLabel:t("pFinish")})&&await this.run(async()=>{await O(),this.closed=!0,this.watching=null,this.tech=null})}switchLang(){D(f()==="he"?"en":"he")&&window.location.reload()}items(e){const i={ok:{kind:"live",word:t("st_ok")},warn:{kind:"partial",word:t("st_warn")},error:{kind:"error",word:t("st_error")}},n=s=>i[s]??{kind:"neutral",word:t("st_unknown")};return this.tab==="system"?e.checks.map(s=>({id:s.id,title:s.label,detail:s.detail,...n(s.status)})):this.tab==="recorders"?e.recorders.map(s=>{const a=[[s.vendor,s.model].filter(Boolean).join(" "),s.firmware??"",s.api.text??""];return s.channels.total!==null&&a.push(t("pConnected",{a:s.channels.connected??0,b:s.channels.total})),s.recording.expected!==null&&a.push(t("pRecording",{a:s.recording.recording??0,b:s.recording.expected})),s.disks.free_pct!==null&&a.push(t("pDisk",{n:Math.round(s.disks.free_pct)})),s.clock.drift_s!==null&&Math.abs(s.clock.drift_s)>=1&&a.push(t("pDrift",{n:Math.round(Math.abs(s.clock.drift_s))})),{id:s.id,title:s.name,detail:a.filter(Boolean).join(" · "),...n(s.status)}}):e.cameras.map(s=>{const a=s.enabled?s.status==="online"?{kind:"live",word:t("st_online")}:s.status==="offline"?{kind:"error",word:t("st_offline")}:{kind:"neutral",word:t("st_unknown")}:{kind:"neutral",word:t("pOff")};return{id:s.id,title:s.name,detail:[s.channel===null?"":t("pChannel",{n:s.channel}),s.recorder_name].filter(Boolean).join(" · "),...a,camera:s.enabled}})}openItem(e){e.camera&&this.session?.live?($(()=>import("./index-CcrVZYNL.js").then(i=>i.DU),__vite__mapDeps([0]),import.meta.url),this.watching=e):this.detail=e}get plan(){const e=this.remoteVideo?.default_profile??"sub";return{profile:e,plan:this.remoteVideo?.mse_fallback===!1?`${e}:webrtc`:`${e}:webrtc,${e}:mse`}}renderBody(e){const i=this.items(e),n=Math.max(1,Math.ceil(i.length/this.perPage)),s=Math.min(this.page,n),a=e.checks.filter(r=>r.status==="warn"||r.status==="error").length,p=[{value:"system",label:t("pSystem")},{value:"recorders",label:t("pRecorders")},{value:"cameras",label:t("pCameras")}],u=this.tab==="recorders"?t("pNoRecorders"):t("pNoCameras");return l`<div class="bar">
        <sw-segmented .options=${p} .value=${this.tab} label=${t("pTitle")} data-support-tabs
          @change=${r=>{this.tab=r.detail.value,this.page=1}}></sw-segmented>
        <span class="sub" data-support-state>${a===0?t("pAllOk"):a===1?t("pIssue1"):t("pIssues",{n:a})} · ${t("pVersion",{v:e.version})} · ${t("pCheckedAt",{t:b(e.checked_at)})}</span>
        <span class="grow"></span>
        <sw-pager .page=${s} .pages=${n} @page-change=${r=>this.page=r.detail.page}></sw-pager>
      </div>
      <div class="grid" data-support-grid>${i.slice((s-1)*this.perPage,s*this.perPage).map(r=>l`<button type="button" class="item" data-support-item=${r.id} @click=${()=>this.openItem(r)}>
          <span class="row"><b title=${r.title}>${r.title}</b>${r.camera&&this.session?.live?l`<sw-icon name="live" size=${16} aria-label=${t("pWatch")}></sw-icon>`:h}<sw-badge kind=${r.kind} label=${r.word}></sw-badge></span>
          <span class="d">${r.detail}</span></button>`)}
        ${i.length?h:l`<span class="sub">${u}</span>`}</div>`}render(){if(this.closed)return l`<div class="center"><sw-state-panel state="forbidden" heading=${t("pClosed")} hint=${t("pClosedHint")} data-support-ended></sw-state-panel></div>`;const e=this.session;return l`<header>
        <div class="who"><h1>${t("pTitle")}${e?l` · <bdi>${e.name}</bdi>`:h}</h1>
          ${e?l`<span class="sub"><span class="left" data-support-left>${t("left",{t:T(this.countdown.seconds)})}</span> · ${t("until",{t:b(e.ends_at)})}</span>`:h}</div>
        <div class="actions">
          <sw-button variant="ghost" icon="globe" lang=${f()==="he"?"en":"he"} data-support-lang @click=${()=>this.switchLang()}>${t("langSelf",{},f()==="he"?"en":"he")}</sw-button>
          ${e?.diagnostics?l`<sw-button icon="download" ?disabled=${this.busy} data-support-file @click=${()=>this.diagnostics()}>${t("pDiag")}</sw-button>`:h}
          <sw-button icon="refresh" ?disabled=${this.busy||!e} data-support-check @click=${()=>this.check()}>${this.busy?t("pChecking"):t("pCheck")}</sw-button>
          <sw-button variant="primary" icon="check" ?disabled=${this.busy||!e} data-support-finish @click=${()=>void this.finish()}>${t("pFinish")}</sw-button>
        </div>
      </header>
      ${this.offline?l`<div class="sub" role="status" data-support-offline>${t("pOffline")}</div>`:h}
      ${this.note?l`<div class="sub" role="alert" data-support-note>${this.note}</div>`:h}
      ${this.tech?this.renderBody(this.tech):l`<div class="center"><sw-state-panel state="loading" compact></sw-state-panel></div>`}
      ${this.detail?l`<sw-dialog open heading=${this.detail.title} data-support-detail @close=${()=>this.detail=null}><div class="full">${this.detail.detail||this.detail.word}</div>
            <sw-button slot="footer" variant="ghost" @click=${()=>this.detail=null}>${t("close")}</sw-button></sw-dialog>`:h}
      ${this.watching?l`<sw-dialog open wide heading=${this.watching.title} data-support-watch @close=${()=>this.watching=null}>
            <sw-live-player .cameraId=${this.watching.id} .profile=${this.plan.profile} .preferred=${this.plan.profile} .plan=${this.plan.plan} mode="auto"></sw-live-player>
            <sw-button slot="footer" variant="ghost" @click=${()=>this.watching=null}>${t("close")}</sw-button></sw-dialog>`:h}`}};o.styles=A`
    :host {
      position: fixed;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      overflow: hidden;
      box-sizing: border-box;
      padding: max(var(--sw-s-4), env(safe-area-inset-top)) max(var(--sw-s-4), env(safe-area-inset-right))
        max(var(--sw-s-4), env(safe-area-inset-bottom)) max(var(--sw-s-4), env(safe-area-inset-left));
      font-family: var(--sw-font);
      color: var(--sw-text);
      background: var(--sw-bg);
    }
    header,
    .bar {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .who {
      flex: 1 1 var(--sw-grid-min);
      min-inline-size: 0;
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .left {
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .actions {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .bar sw-segmented {
      flex: 0 1 auto;
    }
    .grow {
      flex: 1;
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      overflow: hidden;
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(${v}px, 100%), 1fr));
      grid-auto-rows: ${m}px;
      align-content: start;
      gap: ${w}px;
    }
    .item {
      font: inherit;
      color: inherit;
      text-align: start;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      padding: var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-card-radius, var(--sw-r-md));
      background: var(--sw-card-bg, var(--sw-surface));
      box-shadow: var(--sw-card-shadow, var(--sw-shadow-1));
      cursor: pointer;
    }
    .item:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-focus-w) * -1);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      inline-size: 100%;
    }
    .row b {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
    }
    .d {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.45;
      display: -webkit-box;
      -webkit-line-clamp: 3;
      -webkit-box-orient: vertical;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .center {
      flex: 1;
      display: grid;
      place-items: center;
    }
    .full {
      line-height: 1.6;
      overflow-wrap: anywhere;
    }
    sw-live-player {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
    }
    @media ${R(j)} {
      :host {
        gap: var(--sw-s-2);
      }
      .bar sw-segmented {
        flex: 1 1 100%;
      }
      .actions {
        inline-size: 100%;
      }
      .actions sw-button {
        flex: 1 1 auto;
      }
    }
  `;d([L({attribute:!1})],o.prototype,"remoteVideo",2);d([c()],o.prototype,"session",2);d([c()],o.prototype,"tech",2);d([c()],o.prototype,"tab",2);d([c()],o.prototype,"page",2);d([c()],o.prototype,"perPage",2);d([c()],o.prototype,"busy",2);d([c()],o.prototype,"note",2);d([c()],o.prototype,"offline",2);d([c()],o.prototype,"closed",2);d([c()],o.prototype,"detail",2);d([c()],o.prototype,"watching",2);d([S(".grid")],o.prototype,"grid",2);o=d([E("arx-support")],o);export{o as ArxSupport};
