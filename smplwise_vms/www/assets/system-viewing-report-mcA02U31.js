import{a as S,aY as E,fj as D,c as v,q as y,b8 as w,aU as L,C as b,e as $,fu as f,b as l,A as u,eo as k,G as x,j as B,k as m,m as q}from"./index-CkD_G22G.js";import"./sw-chip-BfSYB3tH.js";import"./sw-pager-Bny-OCws.js";import"./sw-table-DTA97G_s.js";import{K as g,p as _,l as O,a as T,z as C,r as R,d as K,c as A,t as j,b as z,e as M,f as F,R as H,g as I,M as N}from"./viewing-report-DB5O0xqd.js";import{v as e}from"./viewing-report-DmDdKsNV.js";import{s as V}from"./settings-Dz16yFjK.js";import"./sw-logo-art-PLtEZJxU.js";var U=Object.defineProperty,W=Object.getOwnPropertyDescriptor,h=(s,a,i,d)=>{for(var r=d>1?void 0:d?W(a,i):a,t=s.length-1,n;t>=0;t--)(n=s[t])&&(r=(d?n(a,i,r):n(r))||r);return d&&r&&U(a,i,r),r};const P={live:"live",playback:"recorded",export:"neutral",refused:"error"},Y={live:"fLive",playback:"fPlayback",export:"fExport",refused:"fRefused"},G={"video.live":"refusedLive","video.playback":"refusedPlayback","video.export":"refusedExport"},J={create:"create",download:"download",delete:"delete",cancel:"cancel"},X={from:"",to:"",user:"",camera:"",area:"",kinds:g};let c=class extends S{constructor(){super(...arguments),this.skin=new E(this),this.loadState="loading",this.report=null,this.q=X,this.preset="7",this.draft={from:"",to:""},this.rangeError="",this.tab="people",this.page=1,this.reading=!1,this.fileBusy="",this.note="",this.phone=!1,this.reads=new D,this.mq=null,this.shownDay="",this.onMq=()=>{this.phone=!!this.mq?.matches}}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia("(max-width: 47.9375em)"),this.phone=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.shownDay=this.today(),this.dayTimer=setInterval(()=>this.onMinute(),6e4),this.load(this.q)}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),clearInterval(this.dayTimer),this.reads.cancel()}onMinute(){const s=this.today();s!==this.shownDay&&(this.shownDay=s,this.loadState==="ready"&&this.preset!=="custom"&&!this.reading?this.ask(_(this.preset,s)):this.requestUpdate())}async load(s){const a=this.reads.begin();this.reading=!0;try{const i=await O(s);if(!a())return;this.report=i,this.q={...s,from:i.period.from,to:i.period.to},this.draft={from:i.period.from,to:i.period.to},this.preset=this.preset==="custom"?"custom":T(i.period.from,i.period.to,this.today()),this.loadState="ready"}catch(i){if(!a())return;i instanceof v&&this.report&&(i.status===403&&(s.camera||s.user||s.area)||i.status===422)?(this.note=y(i),this.preset!=="custom"&&(this.preset=T(this.q.from,this.q.to,this.today()))):this.loadState=i instanceof v&&i.status===403?"forbidden":"error"}finally{a()&&(this.reading=!1)}}today(){return C(new Date,this.report?.period.zone??"Asia/Jerusalem")}ask(s,a){this.note="",this.page=1,a&&(this.tab=a),this.load({...this.q,...s})}choosePreset(s){this.preset=s,this.rangeError="",s!=="custom"&&this.ask(_(s,this.today()))}chooseDay(s,a){this.draft={...this.draft,[s]:a};const i=R(this.draft.from,this.draft.to,this.today());this.rangeError=i===null?"":e(i==="order"?"errOrder":i==="future"?"errFuture":i==="long"?"errLong":"errDate",{days:N}),i||this.ask({from:this.draft.from,to:this.draft.to})}async download(s){if(!(this.fileBusy||this.reading)){this.fileBusy=s,this.note="";try{await K(this.q,s,w(["en"])==="en"?"en":"he",A(this.tab))}catch(a){this.note=e("fileFailed",{error:y(a)})}finally{this.fileBusy=""}}}zoneOpts(){return{timeZone:this.report?.period.zone??"Asia/Jerusalem",lang:w(["en"])}}when(s){return s?L(s,this.zoneOpts()):""}lineStart(s,a){return s.start?a(s.start):e("startUnknown")}lineEnd(s){if(!s.end)return e("unclosed");const a=this.zoneOpts();return s.start&&b(s.end,a)===b(s.start,a)?$(s.end,a):f(s.end,a)}who(s,a,i=!1){const d=s||(a?e("unknownPerson"):e("system"));return i?`${d} ${e("removedPerson")}`:d}camName(s,a,i){return s||(a?e("removedCamera"):i)}detail(s){const a=[];return s.kind==="export"?(a.push(e(J[s.action??""]??"export")),s.media_from&&s.media_to&&a.push(e("range",{from:f(s.media_from,this.zoneOpts()),to:$(s.media_to,this.zoneOpts())}))):s.kind==="refused"?a.push(e(G[s.action??""]??"refused")):((s.state==="open"||s.state==="unclosed"||s.state==="estimated")&&a.push(e(s.state)),s.reason==="access_lost"&&a.push(e("accessLost")),s.reason==="upstream_failure"&&a.push(e("upstreamFailure")),s.group&&a.push(e("group")),s.media_from&&a.push(e("recordingAt",{at:f(s.media_from,this.zoneOpts())}))),s.remote&&a.push(e("remote")),a.join(" · ")}kindBadge(s){return l`<sw-badge kind=${P[s]??"neutral"} label=${e(s in P?s:"live")} data-vr-kind=${s}></sw-badge>`}columns(){const s=t=>l`<span class="num">${String(t)}</span>`,a=t=>l`<span part="vr-cut" dir="auto">${t}</span>`,i=t=>z(t);if(this.tab==="people")return this.phone?[{key:"name",label:e("cPerson"),cellTitle:n=>this.who(n.name,n.user_id,n.removed),render:n=>a(this.who(n.name,n.user_id,n.removed))},{key:"sessions",label:e("cViews"),kind:"num",render:n=>s(n.sessions)},{key:"watch_seconds",label:e("cTotal"),kind:"num",render:n=>l`<b>${i(n.watch_seconds)}</b>`}]:[{key:"name",label:e("cPerson"),cellTitle:n=>[this.who(n.name,n.user_id,n.removed),n.username].filter(Boolean).join(" · "),render:n=>a(`${this.who(n.name,n.user_id,n.removed)}${n.active||n.removed?"":` ${e("inactive")}`}`)},{key:"sessions",label:e("cViews"),kind:"num",render:n=>s(n.sessions)},{key:"live_seconds",label:e("cLive"),kind:"num",hideBelow:"tablet",render:n=>i(n.live_seconds)},{key:"playback_seconds",label:e("cPlayback"),kind:"num",hideBelow:"tablet",render:n=>i(n.playback_seconds)},{key:"watch_seconds",label:e("cTotal"),kind:"num",render:n=>l`<b>${i(n.watch_seconds)}</b>`},{key:"cameras",label:e("cCameras"),kind:"num",render:n=>s(n.cameras)},{key:"exports",label:e("cExports"),kind:"num",render:n=>s(n.exports)},{key:"refused",label:e("cRefused"),kind:"num",render:n=>s(n.refused)},{key:"last_at",label:e("cLast"),kind:"num",hideBelow:"tablet",render:n=>this.when(n.last_at)}];if(this.tab==="cameras"){const t=o=>this.camName(o.name,o.removed,o.camera);return this.phone?[{key:"name",label:e("cCamera"),cellTitle:o=>t(o),render:o=>a(t(o))},{key:"sessions",label:e("cViews"),kind:"num",render:o=>s(o.sessions)},{key:"watch_seconds",label:e("cTotal"),kind:"num",render:o=>l`<b>${i(o.watch_seconds)}</b>`}]:[{key:"name",label:e("cCamera"),cellTitle:o=>t(o),render:o=>a(t(o))},{key:"place",label:e("cPlace"),hideBelow:"tablet",cellTitle:o=>o.place,render:o=>a(o.place)},{key:"sessions",label:e("cViews"),kind:"num",render:o=>s(o.sessions)},{key:"live_seconds",label:e("cLive"),kind:"num",hideBelow:"tablet",render:o=>i(o.live_seconds)},{key:"playback_seconds",label:e("cPlayback"),kind:"num",hideBelow:"tablet",render:o=>i(o.playback_seconds)},{key:"watch_seconds",label:e("cTotal"),kind:"num",render:o=>l`<b>${i(o.watch_seconds)}</b>`},{key:"users",label:e("cPeople"),kind:"num",render:o=>s(o.users)},{key:"exports",label:e("cExports"),kind:"num",render:o=>s(o.exports)},{key:"refused",label:e("cRefused"),kind:"num",render:o=>s(o.refused)},{key:"last_at",label:e("cLast"),kind:"num",hideBelow:"tablet",render:o=>this.when(o.last_at)}]}const d=t=>this.camName(t.camera_name,t.removed,t.camera);return this.phone?[{key:"start",label:e("cWhen"),kind:"num",render:t=>this.lineStart(t,n=>f(n,this.zoneOpts()))},{key:"kind",label:e("cKind"),render:t=>this.kindBadge(t.kind)},{key:"user",label:e("cWho"),cellTitle:t=>`${this.who(t.user,t.user_id)} · ${d(t)}`,render:t=>a(`${this.who(t.user,t.user_id)} · ${d(t)}`)},{key:"seconds",label:e("cLength"),kind:"num",render:t=>i(t.seconds)}]:[{key:"start",label:e("cWhen"),kind:"num",cellTitle:t=>t.kind==="live"||t.kind==="playback"?`${this.lineStart(t,n=>this.when(n))} - ${this.lineEnd(t)}`:this.when(t.start),render:t=>this.lineStart(t,n=>this.when(n))},{key:"kind",label:e("cKind"),render:t=>this.kindBadge(t.kind)},{key:"user",label:e("cPerson"),cellTitle:t=>this.who(t.user,t.user_id),render:t=>a(this.who(t.user,t.user_id))},{key:"camera",label:e("cCamera"),cellTitle:t=>[d(t),t.place].filter(Boolean).join(" · "),render:t=>a(d(t))},{key:"seconds",label:e("cLength"),kind:"num",render:t=>i(t.seconds)},{key:"detail",label:e("cDetail"),hideBelow:"tablet",cellTitle:t=>this.detail(t),render:t=>a(this.detail(t))}]}renderFilters(s){const a=this.q,i=[{value:"today",label:e("pToday")},{value:"7",label:e("p7")},{value:"30",label:e("p30")},{value:"custom",label:e("pCustom")}],d=s.options;return l`<div class="bar" data-vr-filters>
      ${this.phone?l`<sw-field><select aria-label=${e("period")} data-vr-period-select @change=${r=>this.choosePreset(r.target.value)}>
            ${i.map(r=>l`<option value=${r.value} ?selected=${r.value===this.preset}>${r.label}</option>`)}
          </select></sw-field>`:l`<sw-segmented size="sm" radio label=${e("period")} .value=${this.preset} .options=${i} data-vr-period
            @change=${r=>this.choosePreset(r.detail.value)}></sw-segmented>`}
      ${this.preset==="custom"?l`
        <sw-field class="day"><input type="date" lang=${k()} data-ltr aria-label=${e("fromDay")} max=${this.today()} .value=${this.draft.from} data-vr-from
          @change=${r=>this.chooseDay("from",r.target.value)} /></sw-field>
        <sw-field class="day"><input type="date" lang=${k()} data-ltr aria-label=${e("toDay")} max=${this.today()} .value=${this.draft.to} data-vr-to
          @change=${r=>this.chooseDay("to",r.target.value)} /></sw-field>`:u}
      <sw-field><select aria-label=${e("person")} data-vr-user @change=${r=>this.ask({user:r.target.value})}>
        <option value="" ?selected=${!a.user}>${e("allPeople")}</option>
        ${d.users.map(r=>l`<option value=${r.id} ?selected=${r.id===a.user}>${r.name}${r.active?"":` ${e("inactive")}`}</option>`)}
      </select></sw-field>
      <sw-field><select aria-label=${e("camera")} data-vr-camera @change=${r=>this.ask({camera:r.target.value})}>
        <option value="" ?selected=${!a.camera}>${e("allCameras")}</option>
        ${d.cameras.map(r=>l`<option value=${r.id} ?selected=${r.id===a.camera}>${r.name}${r.place?` · ${r.place}`:""}</option>`)}
      </select></sw-field>
      ${d.areas.length?l`<sw-field><select aria-label=${e("place")} data-vr-area @change=${r=>this.ask({area:r.target.value})}>
        <option value="" ?selected=${!a.area}>${e("allPlaces")}</option>
        ${d.areas.map(r=>l`<option value=${r.id} ?selected=${r.id===a.area}>${"  ".repeat(r.level)}${r.name}</option>`)}
      </select></sw-field>`:u}
      ${this.rangeError?l`<p class="range-err" role="alert" data-vr-range-error>${this.rangeError}</p>`:u}
    </div>`}renderKinds(){const s=this.q;return l`<span class="kinds" role="group" aria-label=${e("kinds")} data-vr-kinds>
      ${g.map(a=>l`<sw-chip ?selected=${s.kinds.includes(a)} aria-pressed=${s.kinds.includes(a)?"true":"false"} data-vr-kind-chip=${a}
        @click=${()=>this.ask({kinds:j(s.kinds,a)})}>${e(Y[a])}</sw-chip>`)}
    </span>`}renderKpis(s){const a=s.totals,i=(r,t,n,o="",p=!1)=>l`<div class="fig ${p?"warn":""} ${r==="people"||r==="cameras"?"dup":""}" data-vr-kpi=${r}><span>${t}</span><b>${n}</b>${o?l`<small title=${o}>${o}</small>`:u}</div>`,d=a.open?e("dNow",{n:a.open}):a.unclosed?e("dUnclosed",{n:a.unclosed}):"";return l`<div class="figs" data-vr-kpis>
      ${i("views",e("kViews"),a.sessions,e("dLiveRec",{live:a.live_sessions,rec:a.playback_sessions}))}
      ${i("watch",e("kWatch"),z(a.watch_seconds),d)}
      ${i("people",e("kPeople"),a.users)}
      ${i("cameras",e("kCameras"),a.cameras)}
      ${i("exports",e("kExports"),a.exports,a.downloads?e("dDownloads",{n:a.downloads}):a.deletions?e("dDeleted",{n:a.deletions}):"")}
      ${i("refused",e("kRefused"),a.refused,"",a.refused>0)}
    </div>`}rowsOfTab(s){return this.tab==="people"?s.by_user:this.tab==="cameras"?s.by_camera:s.lines}openRow(s){const a=String((this.tab==="people"?s.user_id:s.camera)??"");a&&(this.tab==="people"?this.ask({user:a},"lines"):this.tab==="cameras"&&this.ask({camera:a},"lines"))}renderTable(s){const a=[{value:"people",label:e("tPeople"),count:s.by_user.length},{value:"cameras",label:e("tCameras"),count:s.by_camera.length},{value:"lines",label:e("tLines"),count:s.lines_total}],i=this.rowsOfTab(s),d=M(i,this.page,this.phone?F(this.preset):H),r=s.period,t=this.tab==="people"?"user_id":this.tab==="cameras"?"camera":"start",n=this.tab!=="lines",o=[e("footZone",{zone:r.zone}),e("footKept",{days:r.retention_days}),e("footLogged")].join(" · ");return l`<sw-card class="report" aria-busy=${this.reading?"true":"false"} data-vr-report>
      <div class="head">
        <sw-segmented size="sm" label=${e("title")} .value=${this.tab} .options=${a} data-vr-tabs
          @change=${p=>{this.tab=p.detail.value,this.page=1}}></sw-segmented>
        ${this.renderKinds()}
      </div>
      ${this.note?l`<div class="msg err note" role="alert" data-vr-note>${this.note}</div>`:u}
      ${s.totals.lines===0?l`<sw-state-panel icon="eye" compact bare state="empty" heading=${e("emptyTitle")} hint=${e("emptyHint")} data-vr-empty
            actionLabel=${I(this.q)?e("clearFilters"):""} @action=${()=>this.ask({user:"",camera:"",area:"",kinds:g})}></sw-state-panel>`:l`<sw-table ?dense=${!this.phone} bare keep-columns .columns=${this.columns()} .rows=${d.rows} rowKey=${t} ?static-rows=${!n} data-vr-table=${this.tab}
            .rowAttrs=${p=>({"data-vr-row":String(p[t]??""),...n&&(p.user_id||p.camera)?{title:e("showLines",{name:String(p.name||p.camera||"")})}:{}})}
            @row-select=${p=>{n&&this.openRow(p.detail.row)}}></sw-table>`}
      <div class="tail">
        <p class="small" data-vr-foot>
          ${r.clamped?l`<span class="warn" data-vr-clamped>${e("clamped",{days:r.retention_days,day:b(r.earliest,{lang:w(["en"])})})}</span> · `:u}
          ${this.tab==="lines"&&s.truncated?l`<span data-vr-truncated>${e("truncated",{shown:s.lines.length,total:s.lines_total})}</span> · `:u}
          <span class="base">${o}</span>
        </p>
        ${d.pages>1?l`<sw-pager data-vr-pager .page=${d.page} .pages=${d.pages} @page-change=${p=>{this.page=p.detail.page}}></sw-pager>`:u}
      </div>
    </sw-card>`}render(){const s=e("title"),a=this.phone?x()?"":e("demo"):`${e("sub")}${x()?"":` · ${e("demo")}`}`;if(this.loadState==="loading"||this.loadState==="ready"&&!this.report)return l`<sw-page crumbs=${e("crumbs")} backHref="#/system/audit" heading=${s} subheading=${a} data-vr data-state="loading">
        <sw-state-panel state="loading" heading=${e("loading")}></sw-state-panel></sw-page>`;if(this.loadState!=="ready"||!this.report){const r=this.loadState==="forbidden";return l`<sw-page crumbs=${e("crumbs")} backHref="#/system/audit" heading=${s} data-vr data-state=${this.loadState}>
        <sw-state-panel icon="eye" state=${r?"forbidden":"error"} heading=${r?e("forbiddenTitle"):e("errorTitle")}
          hint=${r?e("forbiddenHint"):e("errorHint")} actionLabel=${r?"":e("retry")}
          @action=${()=>{this.loadState="loading",this.load(this.q)}}></sw-state-panel></sw-page>`}const i=this.report,d=this.reading||!!this.fileBusy||i.totals.lines===0;return l`<sw-page wide crumbs=${e("crumbs")} backHref="#/system/audit" heading=${s} subheading=${a} data-vr data-state="ready">
      <span slot="actions">
        <sw-button icon="download" ?disabled=${d} title=${e("csvTitle")} data-vr-csv @click=${()=>void this.download("csv")}>${this.fileBusy==="csv"?e("preparing"):e("csv")}</sw-button>
        <sw-button icon="download" ?disabled=${d} data-vr-pdf @click=${()=>void this.download("pdf")}>${this.fileBusy==="pdf"?e("preparing"):e("pdf")}</sw-button>
      </span>
      ${this.renderFilters(i)}
      ${this.renderKpis(i)}
      ${this.renderTable(i)}
    </sw-page>`}};c.styles=[V,B`
    :host {
      display: block;
    }
    .bar {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    .bar sw-field,
    .bar sw-field.day {
      inline-size: calc(var(--sw-s-10) * 3.4);
    }
    sw-table::part(vr-cut) {
      display: inline-block;
      vertical-align: bottom;
      max-inline-size: var(--sw-table-trunc, 260px);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .kinds {
      display: inline-flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
    }
    /* in the gap under the filters: a refused range moves nothing (the report keeps its place and still fits the screen) */
    .range-err {
      position: absolute;
      inset-block-start: calc(100% + 2px);
      inset-inline-start: 0;
      margin: 0;
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
    }
    .figs {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    .fig {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas: 'label label' 'value detail';
      align-items: baseline;
      column-gap: var(--sw-s-2);
      min-inline-size: 0;
      padding: var(--sw-s-1) var(--sw-s-3);
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .fig span {
      grid-area: label;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .fig b {
      grid-area: value;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: start;
    }
    .fig small {
      grid-area: detail;
      overflow: hidden;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
      text-overflow: ellipsis;
    }
    .fig.warn b {
      color: var(--sw-warning-text);
    }
    .report {
      transition: opacity 160ms ease-out;
    }
    .report[aria-busy='true'] {
      opacity: 0.6;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin: 0 0 var(--sw-s-2);
    }
    sw-table {
      --sw-table-trunc: calc(var(--sw-s-10) * 5);
    }
    .tail {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      margin-block-start: var(--sw-s-1);
    }
    .tail sw-pager {
      margin: 0;
    }
    .small {
      margin: 0;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .small {
      flex: 1;
      min-inline-size: 0;
    }
    .small .warn {
      color: var(--sw-warning-text);
    }
    .note {
      margin: 0 0 var(--sw-s-2);
    }
    @media (max-width: 74.9375em) {
      .figs {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }
    /* the phone: the four choices two to a row, four figures on one line (people and cameras are the tabs' counts), a one-line grid of
       three or four short columns, the pager without the foot line - the report fits the screen above the bottom bar */
    @media (max-width: 47.9375em) {
      .bar {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .bar sw-field,
      .bar sw-field.day {
        inline-size: auto;
        min-inline-size: 0;
      }
      .bar,
      .figs {
        margin: 0;
      }
      .figs {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-3);
      }
      .fig.dup,
      .fig small,
      .small .base {
        display: none;
      }
      .fig {
        display: flex;
        flex-direction: row-reverse;
        justify-content: flex-end;
        align-items: baseline;
        gap: var(--sw-s-1);
        padding: 0;
        border: 0;
        background: none;
      }
      .fig b {
        font-size: var(--sw-fs-sm);
      }
      .head {
        margin-block-end: var(--sw-s-1);
      }
      /* the four kind chips wrap: a longer language takes a second row of chips - nothing scrolls, nothing is hidden (owner rule: no
         scrolling in a control screen) */
      .kinds {
        flex-wrap: wrap;
        max-inline-size: 100%;
      }
      .report {
        --sw-card-pad: var(--sw-s-2);
      }
      sw-table {
        --sw-table-min: 0;
        --sw-table-cell-pad: 7px 5px;
        --sw-table-trunc: calc(var(--sw-s-10) * 2.3);
      }
    }
  `];h([m()],c.prototype,"loadState",2);h([m()],c.prototype,"report",2);h([m()],c.prototype,"q",2);h([m()],c.prototype,"preset",2);h([m()],c.prototype,"draft",2);h([m()],c.prototype,"rangeError",2);h([m()],c.prototype,"tab",2);h([m()],c.prototype,"page",2);h([m()],c.prototype,"reading",2);h([m()],c.prototype,"fileBusy",2);h([m()],c.prototype,"note",2);h([m()],c.prototype,"phone",2);c=h([q("system-viewing-report")],c);export{c as SystemViewingReport};
