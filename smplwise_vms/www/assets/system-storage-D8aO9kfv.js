import{b9 as Z,n as A,o as c,a as q,b0 as G,z as b,A as d,b as n,G as J,aY as B,q as T,be as F,J as N,bt as as,bs as ts,bu as es,bf as rs,eN as is,a7 as ns,bc as os,c as ds,cZ as f,K as W,rJ as I,ao as y,p as ls,an as S}from"./index-BTFdNnkN.js";import"./sw-chip-CNjhJ39F.js";import{r as cs,c as ps,a as r}from"./recording-proof-CDhr46aX.js";import"./sw-pager-CXKMb_cW.js";import{a as hs,r as ms,f as _,g as us}from"./storage-CbprLihc.js";import{q as gs,s as vs}from"./cases-B3orJS9g.js";import{f as ws}from"./exports-DF426WTH.js";import{b as fs}from"./bubble-chrome-C7nAuwZi.js";import{a as $s}from"./settings-DWnU8DTk.js";import{t}from"./system-b-CQXiyKsI.js";import{f as bs}from"./bytes-QYSxC3WX.js";import"./sw-logo-art-PLtEZJxU.js";function ys(s=new Date){const a=new Date(s.getFullYear(),s.getMonth()-1,1);return`${a.getFullYear()}-${String(a.getMonth()+1).padStart(2,"0")}`}function j(s){if(s==null)return"—";const a=Math.round(s/3600*10)/10;return Number.isInteger(a)?String(a):a.toFixed(1)}function ks(s){if(s==null)return"—";const a=Math.round(s*10)/10;return Number.isInteger(a)?String(a):a.toFixed(1)}function xs(s){return Math.max(0,Math.round((s??0)/60))}function _s(s){if(s.state==="off")return"stateOff";if(s.state==="excluded")return"stateExcluded";if(!s.day)return"stateNotYet";const a=s.gap_state==="gap",e=s.retention_state==="below";return a&&e?"stateGapBelow":a?(s.recorded_s??0)===0?"stateNothing":"stateGap":e?"stateBelow":s.state==="filling"?"stateFilling":s.state==="weaker"?"stateWeaker":s.state==="ok"?"stateOk":"stateUnknown"}function zs(s){if(s.state==="off"||s.state==="excluded"||!s.day||s.gap_state!=="unknown"&&s.retention_state!=="unknown")return null;const a=s.error??"";return a==="nvr_busy"?"rBusy":["source_timeout","deadline_exceeded","source_unavailable","source_error"].includes(a)?"rNoAnswer":a==="recorder_unavailable"?"rNotConnected":a==="vendor_not_supported"?"rNotSupported":a?"rOther":s.coverage==="partial"?"partial":null}function Cs(s){return s.state==="ok"?"recorded":s.state==="warn"?"stale":s.state==="unknown"&&s.day?"unknown":"neutral"}const V={warn:0,unknown:1,filling:2,weaker:3,ok:4,excluded:5,off:6};function Rs(s){return[...s].sort((a,e)=>(V[a.state]??9)-(V[e.state]??9)||a.name.localeCompare(e.name,"he"))}var Es=Object.defineProperty,Ps=Object.getOwnPropertyDescriptor,O=(s,a,e,i)=>{for(var o=i>1?void 0:i?Ps(a,e):a,p=s.length-1,h;p>=0;p--)(h=s[p])&&(o=(i?h(a,e,o):h(o))||o);return i&&o&&Es(a,e,o),o};const M=8;let R=class extends q{constructor(){super(...arguments),this.skin=new G(this),this.data=null,this.error="",this.busy=!1,this.msg=null,this.all=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await cs(),this.error=""}catch(s){this.error=b(s)}}async check(){this.busy=!0,this.msg=null;try{const s=await ps();this.data=s,this.msg={tone:"ok",text:s.checked?r("checkQueued"):r("checkSkipped")}}catch(s){this.msg={tone:"err",text:b(s)}}finally{this.busy=!1}}row(s){const a=_s(s),e=zs(s),i=s.state!=="off"&&s.state!=="excluded"&&!!s.day,o=xs(s.longest_gap_s),p=o>=120?r("gapsSomeH",{n:s.gaps.length,h:j(s.longest_gap_s)}):r("gapsSome",{n:s.gaps.length,m:o}),h=!i||s.gap_state==="unknown"?"—":s.gaps.length?p:r(s.weaker?"gapsWeaker":"gapsNone"),l=i&&s.days_kept!==null?r("keptOf",{d:ks(s.days_kept),t:s.target_days}):"—";return n`<div class="r" data-rp-camera=${s.id} data-rp-state=${s.state}>
      <span class="nm">${s.name}${s.expect==="events"&&i?n`<small>${r("byEvents")}</small>`:d}${e?n`<small data-rp-reason=${e}>${r(e)}</small>`:d}</span>
      <span class="st"><sw-badge kind=${Cs(s)} label=${r(a)} data-rp-word=${a}></sw-badge></span>
      <span class="cell num"><span class="lab">${r("colRecorded")}</span>${i&&s.recorded_s!==null?r("hours",{h:j(s.recorded_s)}):"—"}</span>
      <span class="cell"><span class="lab">${r("colGaps")}</span><span class="num" data-rp-gaps>${h}</span></span>
      <span class="cell"><span class="lab">${r("colKept")}</span><span class="num" data-rp-kept>${l}</span></span>
    </div>`}render(){const s=r("title");if(this.error&&!this.data)return n`<sw-card heading=${s} data-rp-card><sw-state-panel compact state="error" heading=${s} hint=${this.error} actionLabel=${r("checkAgain")} @action=${()=>void this.load()} data-rp-error></sw-state-panel></sw-card>`;const a=this.data;if(!a)return n`<sw-card heading=${s} data-rp-card><sw-state-panel compact state="loading" heading=${r("loading")}></sw-state-panel></sw-card>`;const e=a.enabled?[a.progress.checked?r("night",{day:J(`${a.day}T12:00:00`)}):r("noNight"),r("progress",{c:a.progress.checked,t:a.progress.total}),r("nextCheck",{t:B(a.next_check_at)})].join(" · "):r("sub"),i=Rs(a.cameras),o=this.all?i:i.slice(0,M);return n`<sw-card heading=${s} subheading=${e} data-rp-card data-rp-enabled=${a.enabled?"true":"false"}>
      ${a.enabled?n`<div class="kpis" data-rp-kpis>
            <div class="kpi" data-rp-kpi="ok"><b class="num">${a.counts.ok}</b><span>${r("kOk")}</span></div>
            <div class="kpi" data-rp-kpi="warn" data-tone=${a.counts.warn?"warn":"none"}><b class="num">${a.counts.warn}</b><span>${r("kWarn")}</span></div>
            ${a.counts.filling?n`<div class="kpi" data-rp-kpi="filling"><b class="num">${a.counts.filling}</b><span>${r("kFilling")}</span></div>`:d}
            ${a.counts.weaker?n`<div class="kpi" data-rp-kpi="weaker"><b class="num">${a.counts.weaker}</b><span>${r("kWeaker")}</span></div>`:d}
            <div class="kpi" data-rp-kpi="unknown"><b class="num">${a.counts.unknown}</b><span>${r("kUnknown")}</span></div>
            <div class="kpi" data-rp-kpi="target"><b class="num">${a.required_days}</b><span>${r("kTarget")}</span></div>
          </div>
          ${i.length?n`<div class="tbl" data-rp-table>
                <div class="r h"><span>${r("colCamera")}</span><span>${r("colState")}</span><span>${r("colRecorded")}</span><span>${r("colGaps")}</span><span>${r("colKept")}</span></div>
                ${o.map(p=>this.row(p))}
              </div>
              ${i.length>M?n`<div class="more"><sw-button size="sm" variant="ghost" data-rp-more @click=${()=>this.all=!this.all}>${this.all?r("less"):r("more",{n:i.length-M})}</sw-button></div>`:d}`:n`<div class="note" data-rp-empty>${r("empty")}</div>`}
          <div class="note">${r("note")}${a.counts.filling?n` <span data-rp-filling>${r("noteFilling")}</span>`:d}${a.counts.weaker?n` <span data-rp-weaker>${r("noteWeaker")}</span>`:d}</div>`:n`<div class="note" data-rp-off>${r("off")}</div>`}
      <div class="actions">
        ${a.can_manage&&a.enabled?n`<sw-button size="sm" icon="refresh" data-rp-check ?disabled=${this.busy} @click=${()=>void this.check()}>${this.busy?r("checking"):r("checkAgain")}</sw-button>`:d}
        ${this.msg?n`<span class=${this.msg.tone} role="status" data-rp-msg>${this.msg.text}</span>`:d}
      </div>
    </sw-card>`}};R.styles=A`
    :host {
      display: block;
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 3)), 1fr));
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
    }
    .kpi {
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      background: var(--sw-surface);
    }
    .kpi b {
      display: block;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .kpi span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpi[data-tone='warn'] {
      border-color: var(--sw-stale);
    }
    .tbl {
      display: grid;
    }
    .r {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) minmax(0, 0.8fr) minmax(0, 1.3fr) minmax(0, 1fr);
      gap: var(--sw-s-1) var(--sw-s-3);
      align-items: center;
      padding-block: var(--sw-s-2);
      border-block-end: thin solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .r.h {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      padding-block: var(--sw-s-1);
    }
    .r small {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .nm {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .more {
      margin-block-start: var(--sw-s-2);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-3) var(--sw-s-3h);
      margin-block-start: var(--sw-s-3);
    }
    .note,
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: var(--sw-s-2);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    .lab {
      display: none;
    }
    /* the phone: two lines per camera - the name and the state, then recorded / gaps / days kept in three small columns */
    @media (max-width: 47.9375em) {
      /* five counts (cameras still filling, or partly checked): the last one takes the whole row instead of leaving half of it empty */
      .kpi:last-child:nth-child(odd) {
        grid-column: 1 / -1;
      }
      .r.h {
        display: none;
      }
      .r {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        row-gap: var(--sw-s-1h);
      }
      .r > .nm {
        grid-column: 1 / 3;
      }
      .r > .st {
        justify-self: end;
      }
      .r .cell {
        display: flex;
        flex-direction: column;
        align-self: start; /* a value of two lines keeps the three captions in one line */
      }
      .lab {
        display: block;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-xs);
      }
    }
    ${Z}
  `;O([c()],R.prototype,"data",2);O([c()],R.prototype,"error",2);O([c()],R.prototype,"busy",2);O([c()],R.prototype,"msg",2);O([c()],R.prototype,"all",2);R=O([T("recording-proof-card")],R);const P="recording-proof/certificates",Ss=()=>F(P),Os=s=>F(`${P}/${encodeURIComponent(s)}`),Bs=s=>N(P,{month:s}),Ds=s=>N(`${P}/verify`,{code:s}),Fs=s=>N(`${P}/verify`,{qr:s}),Ns=s=>rs(`${P}/verify-file`,{method:"POST",body:s,headers:{"Content-Type":"application/pdf"}});async function Ms(s,a,e){const{blob:i,headers:o}=await as(`${P}/${encodeURIComponent(s)}/pdf?lang=${e}`);ts(i,es(o.get("Content-Disposition"),`recording-certificate-${a}-${e}.pdf`))}const Q=["O","W","G","B","X","U","N","-"],Ls={O:"mFine",W:"mWeaker",G:"mGap",B:"mBelow",X:"mGapBelow",U:"mUnknown",N:"mNotChecked","-":"mOut"},X=s=>Ls[s];function As(s,a){const[e,i,o]=a.split("-").map(Number);return[...s].map((p,h)=>{const l=new Date(Date.UTC(e,i-1,o+h)),w=Q.includes(p)?p:"U";return{day:l.toISOString().slice(0,10),n:l.getUTCDate(),mark:w}})}function U(s){return!s.camera_days||s.result==="partial"?"neutral":s.result==="clean"?"recorded":"stale"}function qs(s){return s.days_events??(s.expect==="events"||s.expect==="mixed"?null:0)}function H(s){const a=(i,o)=>o.days_in_service?i/o.days_in_service:1,e=i=>a(i.days_ok+(i.days_weaker??0),i);return[...s].sort((i,o)=>e(i)-e(o)||a(i.days_ok,i)-a(o.days_ok,o)||i.name.localeCompare(o.name,"he"))}function Gs(s){if(s.valid&&s.found)return{word:s.newer?"vOkNewer":"vOk",tone:"ok"};if(s.valid)return{word:"vOkNotHere",tone:"ok"};switch(s.reason){case"not_found":return{word:"vNotFound",tone:"warn"};case"malformed":return{word:"vMalformed",tone:"warn"};case"file_unknown":return{word:"vFileUnknown",tone:"warn"};case"not_pdf":return{word:"vNotPdf",tone:"warn"};case"unknown_key":return{word:"vUnknownKey",tone:"bad"};default:return{word:"vChanged",tone:"bad"}}}const Ts=/^[0-9A-HJKMNP-TV-Z]{16}$/;function Ws(s){const a=s.replace(/[\s-]/g,"").toUpperCase().replace(/O/g,"0").replace(/[IL]/g,"1");return Ts.test(a)?a:null}function E(s,a){const[e,i]=s.split("-").map(Number);return!e||!i?s:new Intl.DateTimeFormat(is(a),{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(e,i-1,1)))}function k(s){const[a,e,i]=s.split("-");return i&&e&&a?`${i}.${e}.${a}`:s}function Is(s,a=new Date){const e=ys(a);return s.includes(e)?e:s[0]??""}function js(s){const a=s>0?Math.max(1,Math.floor(s/60)):0;return{h:Math.floor(a/60),m:a%60}}function L(s,a,e){const i=Math.max(1,Math.ceil(s.length/e)),o=Math.min(Math.max(1,a),i);return{rows:s.slice((o-1)*e,o*e),page:o,pages:i}}var Vs=Object.defineProperty,Xs=Object.getOwnPropertyDescriptor,v=(s,a,e,i)=>{for(var o=i>1?void 0:i?Xs(a,e):a,p=s.length-1,h;p>=0;p--)(h=s[p])&&(o=(i?h(a,e,o):h(o))||o);return i&&o&&Vs(a,e,o),o};const Us=6,Hs=3,Ks=1,Ys=6,Zs=3;let u=class extends q{constructor(){super(...arguments),this.skin=new G(this),this.phone=new ns(this),this.data=null,this.error="",this.hidden403=!1,this.page=1,this.month="",this.busy="",this.msg=null,this.detail=null,this.camPage=1,this.openGaps="",this.gapPage=1,this.camFit=0,this.gapFit=0,this.fitFrame=0,this.fitAt=0,this.fitPhone=!1,this.onResize=()=>{if(this.detail)if(window.innerHeight>this.fitAt+96||this.phone.matches!==this.fitPhone){const s=(this.camPage-1)*this.camPer,a=(this.gapPage-1)*this.gapPer;this.camFit=0,this.gapFit=0,this.camPage=Math.floor(s/this.camPer)+1,this.gapPage=Math.floor(a/this.gapPer)+1}else this.fitFrame||(this.fitFrame=requestAnimationFrame(()=>void this.fitDetail()))},this.verifyOpen=!1,this.mode="code",this.code="",this.qr="",this.file=null,this.result=null,this.verifyError=""}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),this.load()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize),cancelAnimationFrame(this.fitFrame),this.fitFrame=0}get camPer(){const s=this.phone.matches?Ks:Hs;return this.camFit?Math.min(s,this.camFit):s}get gapPer(){const s=this.phone.matches?Zs:Ys;return this.gapFit?Math.min(s,this.gapFit):s}updated(){this.detail&&!this.fitFrame&&(this.fitFrame=requestAnimationFrame(()=>void this.fitDetail()))}async fitDetail(){const s=this.renderRoot.querySelector("sw-dialog[data-rc-detail]");if(s&&await s.updateComplete,this.fitFrame=0,!s||!this.detail?.model)return;this.fitAt=window.innerHeight,this.fitPhone=this.phone.matches;const a=s.bodyOverflow;if(a<=1)return;const e=this.camPer,i=[...this.renderRoot.querySelectorAll("[data-rc-camera]")];if(e>1&&i.length>1){let p=0;for(let m=i.length-1,x=0;m>0&&x<a;m--,p++)x+=i[m].getBoundingClientRect().height;const h=Math.max(1,Math.min(e,i.length)-Math.max(1,p)),l=H(this.detail.model.cameras),w=this.openGaps?l.findIndex(m=>m.id===this.openGaps):-1,C=w>=0?w:(this.camPage-1)*e;this.camFit=h,this.camPage=Math.floor(C/h)+1;return}const o=this.gapPer;if(this.openGaps&&o>1){const p=this.renderRoot.querySelector("[data-rc-gaplist] .h"),h=Math.max(12,(p?.getBoundingClientRect().height??16)+4),l=Math.max(1,o-Math.max(1,Math.ceil(a/h))),w=(this.gapPage-1)*o;this.gapFit=l,this.gapPage=Math.floor(w/l)+1}}get uiLang(){return os(["en"])==="en"?"en":"he"}async load(){try{const s=await Ss();this.data=s,this.error="",(!this.month||!s.months.includes(this.month))&&(this.month=Is(s.months))}catch(s){s instanceof ds&&s.status===403?this.hidden403=!0:this.error=b(s)}}async issue(){if(this.month){this.busy="issue",this.msg=null;try{const s=await Bs(this.month);this.msg={tone:"ok",text:r("cIssuedNow")},await this.load(),this.page=1,this.openDetail(s.id,s)}catch(s){this.msg={tone:"err",text:b(s)}}finally{this.busy=""}}}async pdf(s){this.busy=`pdf:${s.id}`,this.msg=null;try{await Ms(s.id,s.month,this.uiLang)}catch(a){this.msg={tone:"err",text:b(a)}}finally{this.busy=""}}async openDetail(s,a){if(this.camPage=1,this.openGaps="",this.gapPage=1,this.camFit=0,this.gapFit=0,this.detail=a??null,!a){this.busy=`detail:${s}`;try{this.detail=await Os(s)}catch(e){this.msg={tone:"err",text:b(e)}}finally{this.busy=""}}}openVerify(){this.verifyOpen=!0,this.result=null,this.verifyError=""}get canCheck(){return this.mode==="code"?Ws(this.code)!==null:this.mode==="qr"?this.qr.trim().startsWith("SWRC1|"):this.file!==null}async check(){if(this.canCheck){this.busy="verify",this.result=null,this.verifyError="";try{this.result=this.mode==="code"?await Ds(this.code):this.mode==="qr"?await Fs(this.qr.trim()):await Ns(this.file)}catch(s){this.verifyError=b(s)}finally{this.busy=""}}}gapsWord(s){return s===0?r("cGapsNone"):s===1?r("cGapsOne"):r("cGaps",{n:s})}gapsCell(s,a){const e=s>0||a===0;return n`${e?n`<span class=${s?"warn":""} data-rc-gaps>${this.gapsWord(s)}</span>`:d}${a===0?d:n`${e?" · ":d}<span data-rc-weak>${this.weakWord(a)}</span>`}`}fineWord(s){return r(s.weaker_days?"cFineFull":"cFine",{a:s.ok_days,b:s.camera_days})}weakWord(s){return s===null?r("cWeakSome"):r("cWeak",{n:s})}dur(s){const{h:a,m:e}=js(s);return a&&e?r("durHm",{h:a,m:e}):a?r("durH",{h:a}):r("durM",{m:e})}historyRow(s){const a=s.valid?s.totals:null,e=a?U(a):"invalid",i=s.trigger==="auto"?r("cAuto"):s.issued_by?r("cBy",{name:s.issued_by}):r("cByAnon");return n`<div class="row" data-rc-row=${s.id} data-rc-month=${s.month} data-rc-tone=${e}>
      <div class="mo">
        <b>${E(s.month,this.uiLang)}</b>
        <small class="ltr num">${k(s.first_day)} – ${k(s.last_day)}</small>
        ${!s.complete||!s.newest||!a?n`<div class="tags">
              ${a?d:n`<sw-badge kind="error" label=${r("cInvalid")} title=${r("cInvalidTip")} data-rc-invalid></sw-badge>`}
              ${s.complete?d:n`<sw-badge kind="partial" label=${r("cInterim")} title=${r("cInterimTip",{d:k(s.last_day)})} data-rc-interim></sw-badge>`}
              ${s.newest?d:n`<sw-badge kind="neutral" label=${r("cReplaced")} data-rc-replaced></sw-badge>`}
            </div>`:d}
      </div>
      <div class="res">
        ${a?n`<span class="pct num" data-tone=${e} data-rc-pct>${a.ok_pct}%</span>
              <small class="num">${this.fineWord(a)}</small>`:n`<span class="pct" data-tone="invalid" data-rc-pct>—</span>`}
      </div>
      <div class="meta">
        ${a?n`${this.gapsCell(a.gaps,a.events_days)}${a.not_checked_days?n` · <span class="warn" data-rc-notchecked>${r("cNotChecked",{n:a.not_checked_days})}</span>`:d}`:d}
        <small><span class="pair">${r("cCode")} <span class="ltr num" data-rc-code>${s.code}</span></span> · ${i}</small>
      </div>
      <div class="acts">
        <sw-button size="sm" variant="ghost" icon="list" data-rc-details ?disabled=${this.busy===`detail:${s.id}`} @click=${()=>void this.openDetail(s.id)}>${r("cDetails")}</sw-button>
        ${a?n`<sw-button size="sm" icon="download" data-rc-pdf ?disabled=${this.busy===`pdf:${s.id}`} @click=${()=>void this.pdf(s)}>${this.busy===`pdf:${s.id}`?r("cPdfBusy"):r("cPdf")}</sw-button>`:d}
      </div>
    </div>`}subheading(s){return s.enabled?s.auto.on?r("cSubAuto",{month:E(s.auto.month,this.uiLang),at:B(s.auto.at)}):r("cSubOff"):r("cSubCheckOff")}render(){if(this.hidden403)return d;const s=r("cTitle");if(this.error&&!this.data)return n`<sw-card heading=${s} data-rc-card><sw-state-panel compact state="error" heading=${s} hint=${this.error} actionLabel=${r("cRetry")} @action=${()=>void this.load()} data-rc-error></sw-state-panel></sw-card>`;const a=this.data;if(!a)return n`<sw-card heading=${s} data-rc-card><sw-state-panel compact state="loading" heading=${r("cLoading")}></sw-state-panel></sw-card>`;const e=L(a.certificates,this.page,Us);return n`<sw-card heading=${s} subheading=${this.subheading(a)} data-rc-card>
        ${a.certificates.length?n`<div class="hist" data-rc-history>${e.rows.map(i=>this.historyRow(i))}</div>`:n`<div class="note" data-rc-empty>${r("cEmpty")}</div>`}
        ${e.pages>1?n`<div class="pg"><sw-pager .page=${e.page} .pages=${e.pages} data-rc-pager @page-change=${i=>this.page=i.detail.page}></sw-pager></div>`:d}
        <div class="foot">
          ${a.can_issue?n`<div class="issue" data-rc-issue>
                ${a.months.length?n`<sw-field label=${r("cIssueMonth")}><select data-rc-month @change=${i=>this.month=i.target.value}>
                        ${a.months.map(i=>n`<option value=${i} .selected=${i===this.month}>${E(i,this.uiLang)}</option>`)}
                      </select></sw-field>
                      <sw-button size="sm" variant="primary" data-rc-issue-btn ?disabled=${this.busy==="issue"||!this.month} @click=${()=>void this.issue()}>${this.busy==="issue"?r("cIssuing"):r("cIssue")}</sw-button>`:n`<span class="note" data-rc-nomonths>${r("cNoMonths")}</span>`}
              </div>`:n`<span></span>`}
          <sw-button size="sm" variant="ghost" icon="shield" data-rc-verify @click=${()=>this.openVerify()}>${r("cVerify")}</sw-button>
        </div>
        ${this.msg?n`<div class=${this.msg.tone} role="status" data-rc-msg>${this.msg.text}</div>`:d}
      </sw-card>
      ${this.renderDetail()} ${this.renderVerify()}`}camera(s,a,e,i){const o=As(s.marks,a),p=this.openGaps===s.id,h=[];s.in_service_from>i&&h.push(r("dAdded",{d:k(s.in_service_from)})),s.status==="removed"&&h.push(r("dRemoved",{d:k(s.in_service_to)})),s.status==="excluded"&&s.left?h.push(r("dLeftExcluded",{d:k(s.in_service_to)})):s.excluded_now&&h.push(r("dExcludedNow"));const l=qs(s);return(l===null||l>0)&&h.push(l===null?r("dEventsSome"):r("dEventsN",{n:l})),s.days_filling&&h.push(r("dFilling",{n:s.days_filling})),s.gaps_capped&&h.push(r("dCapped")),n`<div class="cam" data-rc-camera=${s.id}>
      <div class="cam-h">
        <span><b>${s.name}</b>${s.recorder?n` <small>· ${s.recorder}</small>`:d}</span>
        <span class="num" data-rc-cam-pct>${s.ok_pct}%</span>
      </div>
      <div class="strip" style=${`--days:${e}`} role="img" aria-label=${`${s.name}: ${r("kOf",{a:s.days_ok,b:s.days_in_service})}`} data-rc-strip=${s.marks}>
        ${o.map(w=>n`<span class="sq" data-m=${w.mark} title=${r("dayTip",{d:k(w.day),w:r(X(w.mark))})}></span>`)}
      </div>
      <div class="daynums" style=${`--days:${e}`} aria-hidden="true">
        ${o.map((w,C)=>n`<span ?data-show=${C===0||C===o.length-1||w.n%5===0}>${C===0||C===o.length-1||w.n%5===0?w.n:""}</span>`)}
      </div>
      <div class="facts">
        <span>${r("dInService",{n:s.days_in_service})}</span>
        <span>${r("kFine")}: <span class="num">${s.days_ok}</span></span>
        ${s.days_below?n`<span class="warn">${r("kBelow")}: <span class="num">${s.days_below}</span></span>`:d}
        ${s.days_not_checked?n`<span class="warn">${r("kNotChecked")}: <span class="num">${s.days_not_checked}</span></span>`:d}
        ${h.map(w=>n`<span>${w}</span>`)}
        ${s.gaps_count?n`<sw-button size="sm" variant="ghost" data-rc-gaps-toggle=${s.id} @click=${()=>(this.openGaps=p?"":s.id,this.gapPage=1)}>${p?r("dHideGaps"):r("dShowGaps",{n:s.gaps_count})}</sw-button>`:n`<span data-rc-nogaps>${r(l===0?"cGapsNone":"dNoEmptyDay")}</span>`}
      </div>
      ${p?this.gapList(s.gaps,s.gaps_more):d}
    </div>`}gapList(s,a){const e=L(s,this.gapPage,this.gapPer);return n`<div class="gaps" data-rc-gaplist>
        <span class="h">${r("gDay")}</span><span class="h">${r("gStart")}</span><span class="h">${r("gEnd")}</span><span class="h">${r("gLen")}</span>
        ${e.rows.map(i=>i.whole_day?n`<span class="ltr num">${k(i.day)}</span><span class="whole">${r("gWhole")}</span><span class="num">${this.dur(i.s)}</span>`:n`<span class="ltr num">${k(i.day)}</span><span class="ltr num">${i.start_local}</span><span class="ltr num">${i.end_local}</span><span class="num">${this.dur(i.s)}</span>`)}
      </div>
      ${e.pages>1?n`<div class="gap-pg"><sw-pager .page=${e.page} .pages=${e.pages} data-rc-gap-pager @page-change=${i=>(i.stopPropagation(),this.gapPage=i.detail.page)}></sw-pager></div>`:d}
      ${a?n`<div class="ok" data-rc-more-gaps>${r("dMoreGaps",{n:a})}</div>`:d}`}renderDetail(){const s=this.detail;if(!s)return d;const a=s.valid?s.model:null,e=s.totals;if(!a||!e)return this.renderInvalid(s);const i=U(e),o=e.events_days,p=L(H(a.cameras),this.camPage,this.camPer);return n`<sw-dialog open xl heading=${r("dHeading",{month:E(s.month,this.uiLang)})}
      subheading=${r("dSub",{a:k(a.first_day),b:k(a.last_day),zone:a.zone})} data-rc-detail=${s.id}
      @close=${()=>this.detail=null}>
      <div class="sig" data-rc-sig=${s.signature.valid?"valid":"invalid"}>
        <sw-badge kind=${s.signature.valid?"recorded":"error"} label=${s.signature.valid?r("dSigOk"):r("dSigBad")}></sw-badge>
        <span class="pair">${r("cCode")} <span class="ltr num" data-rc-detail-code>${s.code}</span></span>
        <span class="pair">${r("dSigKey")} <span class="ltr num">${s.kid}</span></span>
        <span>${r("cIssued",{at:B(s.issued_at)})} · ${s.trigger==="auto"?r("cAuto"):s.issued_by?r("cBy",{name:s.issued_by}):r("cByAnon")}</span>
        ${s.complete?d:n`<sw-badge kind="partial" label=${r("cInterim")}></sw-badge>`}
      </div>
      <div class="kpis" data-rc-kpis>
        <div class="kpi" data-tone=${i}><b class="num">${e.ok_pct}%</b><span>${r(e.weaker_days?"kPctFull":"kPct")}</span></div>
        <div class="kpi"><b class="num">${r("kOf",{a:e.ok_days,b:e.camera_days})}</b><span>${r("kFine")}</span></div>
        <div class="kpi" data-tone=${e.gaps?"stale":"none"}><b class="num">${e.gaps}</b><span>${r(o===0?"kGaps":"kGapsFound")}</span></div>
        <div class="kpi" data-tone=${e.below_days?"stale":"none"}><b class="num">${e.below_days}</b><span>${r("kBelow")}</span></div>
        <div class="kpi"><b class="num">${e.unknown_days}</b><span>${r("kUnknownD")}</span></div>
        <div class="kpi" data-tone=${e.not_checked_days?"stale":"none"}><b class="num">${e.not_checked_days}</b><span>${r("kNotChecked")}</span></div>
      </div>
      ${a.left.length?n`<div class="left-note" data-rc-left>${r("dLeft",{names:a.left.join(", ")})}</div>`:d}
      <div class="under">
        <div class="legend" aria-hidden="true">${Q.map(h=>n`<span><i class="sq" data-m=${h}></i>${r(X(h))}</span>`)}</div>
        ${o===0?d:n`<span data-rc-weak-note>${this.weakWord(o)}</span>`}
      </div>
      ${p.rows.map(h=>this.camera(h,a.first_day,a.days,a.first_day))}
      ${a.excluded.length?n`<div class="ok" data-rc-excluded>${r("dExcluded",{names:a.excluded.join(", ")})}</div>`:d}
      ${p.pages>1?n`<sw-pager slot="footer" class="cam-pager" .page=${p.page} .pages=${p.pages} data-rc-cam-pager @page-change=${h=>(this.camPage=h.detail.page,this.openGaps="",this.gapPage=1)}></sw-pager>`:d}
      <sw-button slot="footer" size="sm" icon="download" data-rc-detail-pdf ?disabled=${this.busy===`pdf:${s.id}`} @click=${()=>void this.pdf(s)}>${this.busy===`pdf:${s.id}`?r("cPdfBusy"):r("cPdf")}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.detail=null}>${r("dClose")}</sw-button>
    </sw-dialog>`}renderInvalid(s){return n`<sw-dialog open heading=${r("dHeading",{month:E(s.month,this.uiLang)})} data-rc-detail=${s.id} @close=${()=>this.detail=null}>
      <div class="sig" data-rc-sig="invalid">
        <sw-badge kind="error" label=${r("dSigBad")}></sw-badge>
        <span class="pair">${r("cCode")} <span class="ltr num" data-rc-detail-code>${s.code}</span></span>
      </div>
      <div class="answer" data-tone="bad" role="status" data-rc-invalid-note>${r("dInvalid")}</div>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.detail=null}>${r("dClose")}</sw-button>
    </sw-dialog>`}answer(){if(this.verifyError)return n`<div class="answer" data-tone="bad" role="status" data-rc-answer="error">${this.verifyError}</div>`;const s=this.result;if(!s)return d;const{word:a,tone:e}=Gs(s),i=s.certificate,o=i?E(i.month,this.uiLang):s.statement?.month?E(s.statement.month,this.uiLang):"",p=o?s.site?r("vFor",{month:o,site:s.site}):r("vForNoSite",{month:o}):"";return n`<div class="answer" data-tone=${e} role="status" data-rc-answer=${a}>
      ${r(a,{code:s.newer?.code??""})}
      ${p?n`<small>${p}${i?n` · <span class="ltr num">${i.code}</span>`:d}</small>`:d}
      ${i?.totals?n`<small>${this.fineWord(i.totals)} · ${i.totals.ok_pct}% · ${this.gapsCell(i.totals.gaps,i.totals.events_days)}</small>`:d}
    </div>`}renderVerify(){if(!this.verifyOpen)return d;const s=[{value:"code",label:r("vByCode")},{value:"qr",label:r("vByQr")},{value:"file",label:r("vByFile")}];return n`<sw-dialog open heading=${r("vHeading")} subheading=${r("vSub")} data-rc-verify-dialog @close=${()=>this.verifyOpen=!1}>
      <div class="vform">
        <sw-segmented radio block size="sm" label=${r("vHeading")} .options=${s} value=${this.mode} data-rc-mode
          @change=${a=>(this.mode=a.detail.value,this.file=null,this.result=null,this.verifyError="")}></sw-segmented>
        ${this.mode==="code"?n`<sw-field label=${r("vCodeLabel")}><input type="text" class="ltr num" dir="ltr" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" data-rc-code-input
              .value=${this.code} @input=${a=>(this.code=a.target.value,this.result=null)}
              @keydown=${a=>a.key==="Enter"&&void this.check()} /></sw-field>`:this.mode==="qr"?n`<sw-field label=${r("vQrLabel")}><textarea class="ltr" dir="ltr" spellcheck="false" data-rc-qr-input .value=${this.qr}
                @input=${a=>(this.qr=a.target.value,this.result=null)}></textarea></sw-field>`:n`<sw-field label=${r("vFileLabel")}><input type="file" accept="application/pdf,.pdf" data-rc-file-input
                @change=${a=>(this.file=a.target.files?.[0]??null,this.result=null)} /></sw-field>`}
        ${this.answer()}
      </div>
      <sw-button slot="footer" size="sm" variant="primary" data-rc-check ?disabled=${!this.canCheck||this.busy==="verify"} @click=${()=>void this.check()}>${this.busy==="verify"?r("vChecking"):r("vCheck")}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.verifyOpen=!1}>${r("dClose")}</sw-button>
    </sw-dialog>`}};u.styles=A`
    :host {
      display: block;
    }
    .num {
      font-variant-numeric: tabular-nums;
    }
    .note {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .ok {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    /* the history: one row per certificate */
    .hist {
      display: grid;
    }
    .row {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.6fr) minmax(0, 1.2fr) auto;
      gap: var(--sw-s-1) var(--sw-s-4);
      align-items: center;
      padding-block: var(--sw-s-3);
      border-block-end: thin solid var(--sw-border);
    }
    .row:last-child {
      border-block-end: 0;
    }
    .mo b {
      display: block;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .mo small,
    .res small,
    .meta small {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-start: var(--sw-s-1);
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
      margin-block-start: var(--sw-s-1);
    }
    .res {
      display: flex;
      align-items: baseline;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .pct {
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-semibold);
      line-height: 1;
      color: var(--sw-text);
    }
    .pct[data-tone='stale'] {
      color: var(--sw-stale-text);
    }
    .pct[data-tone='recorded'] {
      color: var(--sw-success-text);
    }
    .pct[data-tone='invalid'] {
      color: var(--sw-danger-text);
    }
    .meta {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .meta .warn {
      color: var(--sw-stale-text);
    }
    .acts {
      display: flex;
      gap: var(--sw-s-1);
      justify-content: flex-end;
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-3);
    }
    .issue {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--sw-s-2);
    }
    select,
    input,
    textarea {
      min-block-size: var(--sw-touch);
      box-sizing: border-box;
      font: inherit;
    }
    /* the details */
    .sig {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpis {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, calc(var(--sw-s-10) * 2.6)), 1fr));
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
    }
    .kpi {
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      background: var(--sw-surface);
    }
    .kpi b {
      display: block;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .kpi span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .kpi[data-tone='stale'] {
      border-color: var(--sw-stale);
    }
    .kpi[data-tone='stale'] b {
      color: var(--sw-stale-text);
    }
    /* cameras taken out of the check during the month: named next to the totals, as on page 1 of the document */
    .left-note {
      color: var(--sw-stale-text);
      font-size: var(--sw-fs-xs);
      margin-block-end: var(--sw-s-2);
    }
    /* the legend, and on the same line the nights that were not checked for gaps within the day (PROOF-FIX-2641): no height of its own */
    .under {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: var(--sw-s-1) var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      margin-block-end: var(--sw-s-2);
    }
    .legend {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1) var(--sw-s-3);
    }
    .legend span {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
    }
    .sq {
      display: inline-block;
      inline-size: 0.75rem;
      block-size: 0.75rem;
      border-radius: 2px;
      box-sizing: border-box;
    }
    .sq[data-m='O'] {
      background: var(--sw-success);
    }
    .sq[data-m='W'] {
      background: color-mix(in srgb, var(--sw-accent) 55%, var(--sw-surface));
    }
    .sq[data-m='G'] {
      background: var(--sw-warning);
    }
    .sq[data-m='B'] {
      background: var(--sw-stale-text);
    }
    .sq[data-m='X'] {
      background: color-mix(in srgb, var(--sw-warning) 50%, var(--sw-danger));
    }
    .sq[data-m='U'] {
      background: var(--sw-unknown);
    }
    .sq[data-m='N'] {
      background: transparent;
      border: 1px dashed var(--sw-border-strong);
    }
    .sq[data-m='-'] {
      background: var(--sw-surface-3);
    }
    .cam {
      padding-block: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
    }
    .cam-h {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      justify-content: space-between;
      gap: var(--sw-s-1) var(--sw-s-3);
    }
    .cam-h b {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
      overflow-wrap: anywhere;
    }
    .cam-h small {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .strip {
      display: grid;
      grid-template-columns: repeat(var(--days, 30), minmax(0, 1fr));
      gap: 2px;
      margin-block: var(--sw-s-1h);
    }
    .strip .sq {
      inline-size: auto;
      block-size: 0.875rem;
    }
    .daynums {
      display: grid;
      grid-template-columns: repeat(var(--days, 30), minmax(0, 1fr));
      gap: 2px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-2xs);
      text-align: center;
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1) var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .facts .warn {
      color: var(--sw-stale-text);
    }
    .gaps {
      display: grid;
      grid-template-columns: auto auto auto auto;
      justify-content: start;
      gap: var(--sw-s-1) var(--sw-s-4);
      margin-block-start: var(--sw-s-1h);
      font-size: var(--sw-fs-xs);
    }
    .gaps .h {
      color: var(--sw-text-2);
    }
    .gaps .whole {
      grid-column: span 2;
      color: var(--sw-stale-text);
    }
    .pg {
      display: flex;
      justify-content: flex-end;
      margin-block-start: var(--sw-s-2);
    }
    /* the details' camera pager: first in the dialog's footer, the actions after it */
    .cam-pager {
      margin-inline-end: auto;
    }
    .gap-pg {
      display: flex;
      justify-content: flex-start;
      margin-block-start: var(--sw-s-1);
    }
    /* a label and its code or key id never part at a line end; the value itself is an LTR isolate */
    /* "Code" and the code: one atomic box (an inline run of mixed directions is split into several boxes by the bidi order, and a plain
       nowrap still lets the line end fall before the box) - never parted at a line end */
    .pair {
      display: inline-block;
      white-space: nowrap;
    }
    /* verify */
    .vform {
      display: grid;
      gap: var(--sw-s-3);
    }
    .vform textarea {
      inline-size: 100%;
      min-block-size: calc(var(--sw-touch) * 2);
      resize: vertical;
    }
    .vform input[type='text'] {
      inline-size: 100%;
      letter-spacing: 0.04em;
    }
    .answer {
      border-radius: var(--sw-r-md);
      padding: var(--sw-s-2) var(--sw-s-3);
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    .answer[data-tone='ok'] {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .answer[data-tone='warn'] {
      background: var(--sw-stale-soft);
      color: var(--sw-stale-text);
    }
    .answer[data-tone='bad'] {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .answer small {
      display: block;
      margin-block-start: var(--sw-s-1);
      color: inherit;
      opacity: 0.85;
    }
    /* the phone: a certificate is two lines - the month and the result, then the meta and the actions */
    @media (max-width: 47.9375em) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto;
      }
      .row .meta {
        grid-column: 1 / -1;
        grid-row: 3;
      }
      .row .acts {
        grid-column: 2;
        grid-row: 1;
      }
      .row .res {
        grid-column: 1 / -1;
      }
      .daynums span:not([data-show]) {
        visibility: hidden;
      }
      /* the details sheet holds one camera without scrolling: the six counts in two rows of three, tighter tiles and gap columns */
      .kpis {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: var(--sw-s-1h);
        margin-block-end: var(--sw-s-2);
      }
      .kpi {
        padding: var(--sw-s-1h) var(--sw-s-2);
      }
      .kpi b {
        font-size: var(--sw-fs-md);
      }
      .sig {
        margin-block-end: var(--sw-s-2);
      }
      .gaps {
        column-gap: var(--sw-s-2);
      }
    }
    ${Z}
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) input {
      min-block-size: var(--sw-touch-desktop);
    }
  `;v([c()],u.prototype,"data",2);v([c()],u.prototype,"error",2);v([c()],u.prototype,"hidden403",2);v([c()],u.prototype,"page",2);v([c()],u.prototype,"month",2);v([c()],u.prototype,"busy",2);v([c()],u.prototype,"msg",2);v([c()],u.prototype,"detail",2);v([c()],u.prototype,"camPage",2);v([c()],u.prototype,"openGaps",2);v([c()],u.prototype,"gapPage",2);v([c()],u.prototype,"camFit",2);v([c()],u.prototype,"gapFit",2);v([c()],u.prototype,"verifyOpen",2);v([c()],u.prototype,"mode",2);v([c()],u.prototype,"code",2);v([c()],u.prototype,"qr",2);v([c()],u.prototype,"file",2);v([c()],u.prototype,"result",2);v([c()],u.prototype,"verifyError",2);u=v([T("recording-certificates-card")],u);const Js=()=>F("storage/database"),Qs=()=>N("storage/database/recompute"),sa=(s=!1)=>F(`storage/recordings-by-camera${s?"?fresh=true":""}`);function z(s){return s==null||!Number.isFinite(s)||s<0?"—":bs(s,{gb:!0})}function ss(s,a){return!s||s<=0||!(a>0)?0:Math.min(100,Math.max(2,Math.round(s/a*1e3)/10))}function aa(s){const a=s.method==="dbstat"?"bytes":"rows",e=o=>a==="bytes"?o.bytes:o.rows,i=Math.max(0,...s.tables.map(o=>e(o)??0));return s.tables.map(o=>({name:o.table,value:e(o),unit:a,pct:ss(e(o),i)}))}function K(s){return s==null?"—":s>=1e6?`${(s/1e6).toFixed(1)}M`:s>=1e4?`${(s/1e3).toFixed(1)}K`:String(s)}const ta=s=>(Math.round(s/3600*10)/10).toFixed(1),D=s=>s.name||f("ערוץ {n}",{n:s.channel}),ea={no_recorder:()=>f("מצלמה ללא מקליט"),not_supported:()=>f("המקליט אינו מדווח גודל קבצים"),no_track:()=>f("אין track הקלטה ידוע"),recorder_not_ready:()=>f("המקליט אינו מחובר"),missing_size:()=>f("לחלק מהקבצים אין גודל"),page_cap:()=>f("יותר קבצים ממה שנקרא"),repeated_page:()=>f("המקליט החזיר עמוד חוזר"),repeated_window:()=>f("יום של מעבר שעון")},Y=s=>s?ea[s]?.()??f("סיבה לא ידועה"):"",ra={source_unavailable:()=>f("המקליט לא ענה"),source_forbidden:()=>f("המקליט סירב לגישה"),source_error:()=>f("המקליט החזיר שגיאה"),source_invalid:()=>f("המקליט החזיר תשובה לא תקינה"),source_too_large:()=>f("תשובת המקליט גדולה מדי"),source_not_configured:()=>f("המקליט אינו מוגדר"),nvr_not_supported:()=>f("המקליט אינו תומך בחיפוש הזה"),rate_limited:()=>f("המקליט עמוס; נסו שוב בעוד כמה דקות")},ia=s=>ra[(s??"").split(" · ")[0].trim()]?.()??f("הקריאה מהמקליט נכשלה");function na(s){const a=s.cameras.filter(i=>i.status==="measured"&&i.bytes!==null),e=Math.max(0,...a.map(i=>i.bytes??0));return{measured:[...a].sort((i,o)=>(o.bytes??0)-(i.bytes??0)||D(i).localeCompare(D(o))).map(i=>({...i,pct:ss(i.bytes,e)})),other:s.cameras.filter(i=>!(i.status==="measured"&&i.bytes!==null))}}var oa=Object.defineProperty,da=Object.getOwnPropertyDescriptor,$=(s,a,e,i)=>{for(var o=i>1?void 0:i?da(a,e):a,p=s.length-1,h;p>=0;p--)(h=s[p])&&(o=(i?h(a,e,o):h(o))||o);return i&&o&&oa(a,e,o),o};const la={plans:()=>t("תוכניות קומה"),thumbs:()=>t("תמונות אירועים"),backups:()=>t("גיבויים"),exports:()=>t("ייצוא קטעים"),imported:()=>t("ראיות מיובאות")},ca=[{name:t("כניסה ראשית"),gb:320},{name:t("אולם"),gb:410},{name:t("חצר אחורית"),gb:380},{name:t("לובי"),gb:180},{name:t("מחסן"),gb:96}];let g=class extends q{constructor(){super(...arguments),this.bubbleSkin=new G(this),this.range="30D",this.data=null,this.error="",this.loading=!1,this.tz="Asia/Jerusalem",this.db=null,this.dbError="",this.dbBusy=!1,this.rec=null,this.recError="",this.recBusy=!1,this.local=null,this.localError="",this.resuming=!1,this.signing=null,this.signingError="",this.signingBusy=!1,this.rotateConfirm=!1}connectedCallback(){super.connectedCallback(),W()&&(this.load(),this.loadSigning(),this.loadLocal(),this.loadDb(),I()||this.loadRec())}async loadDb(s=!1){this.dbBusy=!0;try{this.db=s?await Qs():await Js(),this.dbError=""}catch(a){this.dbError=b(a)}finally{this.dbBusy=!1}}async loadRec(s=!1){this.recBusy=!0;try{this.rec=await sa(s),this.recError=""}catch(a){this.recError=b(a)}finally{this.recBusy=!1}}renderDatabase(){const s=this.db;if(!s)return n`<sw-card heading=${t("מסד הנתונים")} data-storage-db>${this.dbError?n`<div class="err">${this.dbError}</div>`:n`<div class="note">${t("טוען…")}</div>`}</sw-card>`;const a=aa(s),e=(o,p)=>p==="bytes"?z(o):t("{n} שורות",{n:K(o)}),i=o=>o.kind==="folder"?la[o.name]?.()??o.name:o.kind==="database"?t("מסד הנתונים כולו"):o.name;return n`<sw-card heading=${t("מסד הנתונים")} subheading=${t("קובץ המסד של המערכת בדיסק של התוסף · שטח שלא בשימוש נמדד בכל טעינה")} data-storage-db>
      ${this.dbError?n`<div class="err">${this.dbError}</div>`:d}
      <div class="ret">
        <div><div class="v" data-db-size>${y(z(s.db_bytes+s.wal_bytes))}</div><div class="l">${t("גודל המסד")}${s.wal_bytes?` · ${y(t("יומן כתיבה {n}",{n:z(s.wal_bytes)}))}`:""}</div></div>
        <div><div class="v" data-db-unused>${y(z(s.unused_bytes))}</div><div class="l">${t("שטח שלא בשימוש · {pct}% מהמסד",{pct:s.unused_pct})}</div></div>
      </div>
      <div class="hint gap-l">${s.method==="dbstat"?t("פירוק לפי טבלה (כולל האינדקסים שלה)"):t("פירוק לפי מספר שורות: גרסת מסד הנתונים כאן אינה מודדת גודל לכל טבלה")}</div>
      <div data-db-tables>
        ${a.map(o=>n`<div class="cam usage" data-db-table><span class="nm ltr">${o.name}</span><span class="bar"><i style="--p:${o.pct}%"></i></span><span class="gb">${y(e(o.value,o.unit))}</span></div>`)}
      </div>
      ${s.other.tables?n`<div class="hint">${t("ועוד {n} טבלאות",{n:s.other.tables})} · ${y(s.method==="dbstat"?z(s.other.bytes):t("{n} שורות",{n:K(s.other.rows)}))}</div>`:d}
      <div class="hint gap-l"><strong>${t("מה תופס הכי הרבה")}</strong></div>
      <div class="top" data-db-top>${s.top.map(o=>n`<span>${i(o)} <b>${y(z(o.bytes))}</b></span>`)}</div>
      <div class="gap-l acts">
        <sw-button size="sm" icon="refresh" data-db-recompute ?disabled=${this.dbBusy} @click=${()=>void this.loadDb(!0)}>${this.dbBusy?t("מחשב…"):t("חשב מחדש")}</sw-button>
        <span class="hint">${t("הפירוק חושב {time}",{time:this.fmt(s.computed_at)})}</span>
      </div>
    </sw-card>`}renderRecordings(){const s=this.rec,a=t("שימוש באחסון לפי מצלמה");if(!s)return n`<sw-card heading=${a} data-storage-rec>${this.recError?n`<div class="err">${this.recError}</div>`:n`<div class="note">${t("טוען…")}</div>`}</sw-card>`;const e=na(s);return n`<sw-card heading=${a} subheading=${t("נמדד מרשימת הקבצים של המקליט · אתמול, {day}",{day:this.fmtDay(s.window.from)})} data-storage-rec>
      ${this.recError?n`<div class="err">${this.recError}</div>`:d}
      ${e.measured.length?n`${e.measured.map(i=>n`<div class="cam usage" data-rec-camera data-coverage=${i.coverage}>
              <span class="nm">${D(i)}<small>${t("{h} שעות הוקלטו · {n} קבצים",{h:ta(i.recorded_s),n:i.files})}${i.coverage==="partial"?` · ${t("חלקי")}${i.reason?`: ${Y(i.reason)}`:""}`:""}</small>${i.held_estimate_bytes!==null?n`<small data-rec-estimate>${y(t("≈ {n} מוחזק (אומדן)",{n:z(i.held_estimate_bytes)}))}</small>`:d}</span>
              <span class="bar"><i style="--p:${i.pct}%"></i></span>
              <span class="gb">${y(z(i.bytes))}<small>${t("ליום")}</small></span>
            </div>`)}
            <div class="hint gap-s" data-rec-total>${y(t("סה״כ אתמול {n} ב־{c} מצלמות",{n:z(s.total_bytes),c:s.measured_cameras}))}${s.partial?` · ${t("חלק מהימים חלקיים")}`:""}</div>`:n`<div class="note" data-rec-empty>${t("אין מצלמה שהמקליט שלה מדווח גודל קבצים.")}</div>`}
      ${e.other.length?n`<div class="hint gap-s" data-rec-other>${t("לא נמדדו:")} ${e.other.map(i=>`${D(i)} (${i.status==="error"?t("שגיאה: {e}",{e:ia(i.reason)}):Y(i.reason)})`).join(" · ")}</div>`:d}
      <div class="hint gap-s">${t('גודל הקבצים כפי שהמקליט מדווח אותם. "מוחזק" הוא אומדן: הגודל של אתמול כפול ימי השמירה שנמדדו.')}</div>
      <div class="gap-m"><sw-button size="sm" icon="refresh" data-rec-refresh ?disabled=${this.recBusy} @click=${()=>void this.loadRec(!0)}>${this.recBusy?t("שואל את המקליט…"):t("קרא שוב מהמקליט")}</sw-button></div>
    </sw-card>`}fmtDay(s){return J(new Date(s),{timeZone:this.tz})}async loadLocal(){try{this.local=await hs(),this.localError=""}catch(s){this.localError=b(s)}}async resume(){this.resuming=!0;try{this.local=await ms(),this.localError=""}catch(s){this.localError=b(s),this.loadLocal()}finally{this.resuming=!1}}renderDiskGuard(){const s=this.local;if(!s)return this.localError?n`<div class="err">${this.localError}</div>`:d;const a=s.data_disk,e=s.exports.paused_disk_full,i=s.exports.counters;return n`<sw-card heading=${t("הדיסק של התוסף")} subheading=${t("ייצואים, תמונות אירועים וגיבויים נשמרים כאן · ייצוא חדש נדחה מתחת ל־{min} פנויים, וייצוא שרץ מושהה עד שיתפנה מקום",{min:_(a.min_free_mb)})} data-storage-disk-guard>
      ${this.localError?n`<div class="err">${this.localError}</div>`:d}
      <div class="ret">
        <div><div class="v" data-local-free>${y(_(a.free_mb))}</div><div class="l">${y(t("פנויים מתוך {total} · מינימום {min}",{total:_(a.total_mb),min:_(a.min_free_mb)}))}</div></div>
        <div>
          <div><sw-badge kind=${a.low?"error":e?"stale":"recorded"} label=${a.low?t("מתחת למינימום · ייצוא חדש נדחה"):e?t("{n} ייצואים מושהים",{n:e}):t("תקין")} data-local-state></sw-badge></div>
          <div class="l">${t("בתור {n} מתוך {max}",{n:s.exports.waiting,max:s.exports.max_waiting})} · ${t("נדחו בגלל מקום {n}",{n:i.refused_disk})} · ${t("הושהו {n}",{n:i.paused_disk_full})} · ${t("חודשו {n}",{n:i.resumed})}${i.refused_queue_full?` · ${t("נדחו בתור מלא {n}",{n:i.refused_queue_full})}`:""}</div>
          ${e?n`<div style="margin-block-start:6px"><sw-button size="sm" icon="refresh" data-local-resume ?disabled=${this.resuming||a.low} @click=${()=>this.resume()}>${this.resuming?t("ממשיך…"):t("המשך ייצואים מושהים")}</sw-button></div>`:d}
        </div>
      </div>
      ${s.ingest_queue.dropped||s.ingest_queue.coalesced?n`<div class="hint" style="margin-block-start:6px">${t("תור קליטת ההתראות מה־NVR: {merged} אוחדו לרצף אחד · {dropped} נזרקו כשהמסד היה איטי (שיא {peak} מתוך {max})",{merged:s.ingest_queue.coalesced,dropped:s.ingest_queue.dropped,peak:s.ingest_queue.high_water,max:s.ingest_queue.max})}</div>`:d}
      ${s.portal_start?.dropped?n`<div class="hint" style="margin-block-start:6px" data-local-portal-dropped>${t("בקשות קוד בפורטל הספקים: {dropped} נזרקו כשהתור היה מלא (מתוך {total})",{dropped:s.portal_start.dropped,total:s.portal_start.accepted+s.portal_start.dropped})}</div>`:d}
    </sw-card>`}async load(s=!1){this.loading=!0,this.error="";try{const[a,e]=await Promise.all([ls(),us(s)]);this.tz=a["time.zone"]??this.tz,this.data=e}catch(a){this.error=b(a)}finally{this.loading=!1}}fmt(s){return s?B(new Date(s),{timeZone:this.tz}):"—"}async loadSigning(){try{this.signing=await gs(),this.signingError=""}catch(s){this.signingError=b(s)}}async rotateKey(){this.signingBusy=!0;try{this.signing=await vs(),this.rotateConfirm=!1}catch(s){this.signingError=b(s)}finally{this.signingBusy=!1}}renderLocal(s){const a=s.local;if(!a)return d;const e=ws;return n`<sw-card heading=${t("אחסון התוסף (/data)")} subheading=${t("נמדד בכל טעינה · הקבצים שהמערכת שומרת אצלה, לא ב־NVR")} data-storage-local>
      <div class="kv">
        <div><span>${t("פנוי")}</span><strong>${y(t("{free} מתוך {total}",{free:e(a.free_bytes),total:e(a.total_bytes)}))}</strong></div>
        <div><span>${t("ייצוא קטעים")}</span><strong>${e(a.exports_bytes)}</strong></div>
        <div><span>${t("תיקים (תמונות וחבילות)")}</span><strong>${e(a.cases_bytes)}</strong></div>
        <div><span>${t("ראיות מיובאות")}</span><strong data-storage-imported data-bytes=${String(a.imported.bytes)}>${e(a.imported.bytes)} · ${t("{n} תיקים מיובאים",{n:a.imported.cases})}</strong></div>
      </div>
      <div class="note" style="margin-block-start:6px">${t("קבצי ראיות מיובאות נשמרים לכל תיק מיובא בנפרד ונמחקים יחד עם התיק.")}</div>
    </sw-card>`}renderSigning(){const s=this.signing,a=e=>e?e.replace("T"," ").replace("Z"," UTC"):"—";return n`<sw-card heading=${t("חתימת ראיות")} subheading=${t("כל חבילת ראיות חתומה ב־Ed25519 במפתח הפעיל של המתקן; החלק הפרטי נשאר ב־/data/keys ואינו נכלל בגיבוי")} data-signing>
      ${this.signingError?n`<div class="note">${this.signingError}</div>`:d}
      ${s?n`<div class="kv">
              <div><span>${t("מפתח פעיל")}</span><strong class="ltr" data-signing-active>${s.active??"—"}</strong></div>
              <div><span>${t("נוצר")}</span><strong>${a(s.keys.find(e=>e.kid===s.active)?.created_at??null)}</strong></div>
              <div><span>${t("מפתחות שהוחלפו")}</span><strong>${s.keys.filter(e=>e.retired_at).length}</strong></div>
              <div><span>${t("מפתח ציבורי (base64)")}</span><strong class="ltr" style="word-break:break-all;font-size:var(--sw-fs-xs)">${s.keys.find(e=>e.kid===s.active)?.public_key??"—"}</strong></div>
            </div>
            ${s.keys.filter(e=>e.retired_at).length?n`<div class="note">${t("מפתחות שהוחלפו נשמרים לאימות חבילות ישנות:")} ${s.keys.filter(e=>e.retired_at).map(e=>`${e.kid} (${t("עד {time}",{time:a(e.retired_at)})})`).join(", ")}</div>`:d}
            <div class="note" style="margin-block-start:6px">${s.trust} ${t("אימות מחוץ למערכת:")} <span class="ltr">scripts/verify_bundle.py bundle.zip --keyring keyring.json</span></div>
            ${s.can_rotate?this.rotateConfirm?n`<div class="note" style="margin-block-start:6px">${t("החלפת מפתח: חבילות חדשות ייחתמו במפתח חדש; הישן נשאר בטבעת לאימות. הפעולה נרשמת באודיט.")} <sw-button size="sm" variant="danger" data-signing-rotate-confirm ?disabled=${this.signingBusy} @click=${()=>this.rotateKey()}>${t("החלף עכשיו")}</sw-button> <sw-button size="sm" variant="ghost" @click=${()=>this.rotateConfirm=!1}>${t("ביטול")}</sw-button></div>`:n`<div style="margin-block-start:8px"><sw-button size="sm" icon="refresh" data-signing-rotate @click=${()=>this.rotateConfirm=!0}>${t("החלפת מפתח חתימה")}</sw-button></div>`:d}`:n`<div class="note">${t("טוען…")}</div>`}
    </sw-card>`}renderNvrLess(){const s=this.data;return n`<sw-page crumbs=${t("הגדרות")} heading=${t("אחסון")} subheading=${t("האחסון המקומי של ה־Add-on (/data) · מצב ללא NVR")}>
      <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?t("בודק…"):t("רענון")}</sw-button>
      ${this.error?n`<div class="err">${this.error}</div>`:d}
      ${this.renderDiskGuard()}
      ${s?this.renderLocal(s):d}
      ${this.renderDatabase()}
      <sw-state-panel icon="storage" data-storage-nvr-less state="empty" heading=${t("מצב ללא NVR")} hint=${t("ההתקנה פועלת ללא NVR: אין הקלטות, דיסקים או תוכנית הקלטה לקרוא.")}></sw-state-panel>
    </sw-page>`}renderApi(){if(I())return this.renderNvrLess();if(this.error&&!this.data)return n`<sw-page crumbs=${t("הגדרות")} heading=${t("אחסון ותוכנית הקלטה")}><sw-state-panel state="error" hint=${this.error} actionLabel=${t("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>${this.renderDiskGuard()}</sw-page>`;const s=this.data;if(!s)return n`<sw-page crumbs=${t("הגדרות")} heading=${t("אחסון ותוכנית הקלטה")}>${this.renderDiskGuard()}<sw-state-panel state="loading"></sw-state-panel></sw-page>`;const a=s.totals,e=s.retention,i=16,o=2*Math.PI*i,p=a?.used_pct??0,h=e.measured_days_min==null?"—":e.measured_days_min===e.measured_days_max?`${e.measured_days_min}`:`${e.measured_days_min}–${e.measured_days_max}`;return n`
      <sw-page crumbs=${t("הגדרות")} heading=${t("אחסון ותוכנית הקלטה")} subheading=${t("קריאה בלבד מה־NVR · נמדד לעומת אומדן, עם הסיבה לכל מספר · אין format, RAID או מחיקה מכאן")}>
        <sw-button slot="actions" icon="refresh" data-storage-refresh ?disabled=${this.loading} @click=${()=>{this.load(!0),this.loadLocal()}}>${this.loading?t("שואל את ה־NVR…"):t("רענון מול ה־NVR")}</sw-button>
        ${this.error?n`<div class="err">${this.error}</div>`:d}
        ${this.renderDiskGuard()}
        ${this.renderLocal(s)}
        ${s.nvr.configured?s.nvr.reachable?n`
                <div class="kpis" data-storage-kpis>
                  <sw-card flush class="kpi"><div><div class="v">${_(a?.used_mb)}</div><div class="l">${t("בשימוש (נמדד מה־NVR)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${_(a?.capacity_mb)}</div><div class="l">${t("קיבולת")} · ${t("{n} דיסקים",{n:a?.disks??0})}${a?.nas?` · ${a.nas} NAS`:""} · ${t("מצב {mode}",{mode:s.work_mode??"?"})}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
                  <sw-card flush class="kpi"><div><div class="v">${a?.used_pct==null?"—":`${a.used_pct}%`}</div><div class="l">${t("ניצולת")} · ${t("פנוי {n}",{n:_(a?.free_mb)})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${S`<circle cx="20" cy="20" r=${i} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${i} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${o*p/100} ${o}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
                </div>
                <sw-card heading=${t("שמירת הקלטות (retention)")} subheading=${t("שני מספרים שונים בכוונה: מה שנמדד מול מה שמוערך")} data-storage-retention>
                  <div class="ret">
                    <div><div class="v">${h}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${t("ימים")}</span></div><div class="l"><strong>${t("נמדד")}</strong> · ${e.measured_reason}</div></div>
                    <div><div class="v">${e.estimated_days==null?"—":`≈ ${e.estimated_days}`}<span style="font-size:var(--sw-fs-sm);font-weight:400"> ${t("ימים")}</span></div><div class="l"><strong>${t("אומדן")}</strong> · ${e.estimated_reason}</div></div>
                  </div>
                </sw-card>
                ${this.renderRecordings()}
                <div class="grid">
                  <sw-card heading=${t("תוכנית הקלטה לפי מצלמה")} subheading=${s.schedule_error??t("נקרא מ־ISAPI record/tracks · pre/post בשניות · ההקלטה המוקדמת ביותר שנמצאה")}>
                    <div class="tbl cams" data-storage-cameras>
                      <div class="r h"><span>${t("מצלמה")}</span><span>${t("מצב הקלטה")}</span><span>pre / post</span><span>${t("זרם")}</span><span>${t("הקלטה מוקדמת ביותר")}</span><span class="num">${t("ימים")}</span></div>
                      ${s.cameras.map(l=>n`<div class="r" data-storage-camera><span>${l.name}<small>${t("ערוץ")} ${l.channel}${l.track_id?` · track ${l.track_id}`:""}</small></span><span>${l.summary}${l.expiry&&l.expiry!=="P0DT0H"?n`<small>${t("תפוגה {value}",{value:l.expiry})}</small>`:d}</span><span class="num">${l.pre_s??"—"} / ${l.post_s??"—"}</span><span class="num">${l.bitrate_kbps?`${l.bitrate_kbps} kbps`:"—"}${l.resolution?n`<small class="num">${l.resolution}${l.fps?` · ${l.fps} fps`:""}</small>`:d}</span><span>${this.fmt(l.oldest_recording_at)}<small>${l.retention_reason}</small></span><span class="num">${l.retention_days??"—"}</span></div>`)}
                    </div>
                  </sw-card>
                  <div>
                    <sw-card heading=${t("דיסקים")} subheading=${t("{ok} מתוך {total} תקינים",{ok:a?.disks_ok??0,total:(a?.disks??0)+(a?.nas??0)})}>
                      <div class="tbl disks" data-storage-disks>
                        <div class="r h"><span>${t("שם")}</span><span>${t("סוג")}</span><span>${t("מצב")}</span><span class="num">${t("קיבולת")}</span><span class="num">${t("פנוי")}</span><span>${t("גישה")}</span></div>
                        ${[...s.disks,...s.nas].map(l=>n`<div class="r" data-storage-disk><span>${l.name}${l.path?n`<small>${l.path}</small>`:d}</span><span>${l.kind}</span><span><sw-badge kind=${l.status==="ok"?"recorded":"error"} label=${l.status}></sw-badge></span><span class="num">${_(l.capacity_mb)}</span><span class="num">${_(l.free_mb)}</span><span>${l.property}</span></div>`)}
                      </div>
                    </sw-card>
                    ${this.renderSigning()}
                    <sw-card heading=${t("מה המערכת לא עושה ב־NVR")} subheading=${t("גבולות הפיילוט")} data-storage-limits>
                      <ul class="limits">${s.limits.notes.map(l=>n`<li>${l}</li>`)}</ul>
                      <div style="margin-block-start:6px"><sw-button size="sm" disabled icon="edit">${t("עריכת מדיניות הקלטה (לא בפיילוט)")}</sw-button></div>
                    </sw-card>
                  </div>
                </div>
                <div class="hint">${t("נקרא {time}",{time:this.fmt(s.generated_at)})}${s.cached?` · ${t("מהמטמון (עד 10 דקות)")}`:` · ${t("עכשיו")}`} · ${t("חיפוש ההקלטה המוקדמת: {n} ימים אחורה, שאילתה אחת לכל מצלמה.",{n:e.lookback_days})}</div>
              `:n`<sw-state-panel state="error" heading=${t("אין תשובה מה־NVR")} hint=${s.nvr.error??""} actionLabel=${t("נסה שוב")} @action=${()=>this.load(!0)}></sw-state-panel>
                ${this.renderSigning()}`:n`<sw-state-panel icon="storage" state="empty" heading=${t("ה־NVR לא מוגדר")} hint=${t("הגדר את פרטי ה־NVR בהגדרות התוסף; המסך קורא ממנו בלבד.")}></sw-state-panel>`}
        ${s.nvr.configured?n`<recording-proof-card></recording-proof-card><recording-certificates-card></recording-certificates-card>`:d}
        ${this.renderDatabase()}
      </sw-page>
    `}render(){if(W())return this.renderApi();const s=[.3,.36,.45,.5,.58,.63,.7],a=600,e=200,i=m=>m/(s.length-1)*420,o=m=>170-m*150,p=s.map((m,x)=>`${x===0?"M":"L"}${i(x)} ${o(m)}`).join(" "),h=`M${i(s.length-1)} ${o(.7)} L520 ${o(.86)} L${a} ${o(1)}`,l=16,w=2*Math.PI*l,C=410;return n`
      <sw-page crumbs=${t("הגדרות")} heading=${t("אנליטיקת אחסון")} subheading=${t("Beta · ניטור שימוש, תכנון קדימה ושליטה · נתון נמדד לעומת אומדן מסומן · אין format או RAID · נתוני הדגמה")}>
        <div slot="actions" style="display:flex;gap:4px">${["7D","30D","90D","1Y"].map(m=>n`<sw-chip ?selected=${this.range===m} @click=${()=>this.range=m}>${m}</sw-chip>`)}</div>
        <div class="kpis">
          <sw-card flush class="kpi"><div><div class="v">1.3 TB</div><div class="l">${t("אחסון בשימוש (נמדד)")}</div></div><div class="ic"><sw-icon name="storage" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">1.9 TB</div><div class="l">${t("קיבולת כוללת")}</div></div><div class="ic"><sw-icon name="cpu" size=${16}></sw-icon></div></sw-card>
          <sw-card flush class="kpi"><div><div class="v">68%</div><div class="l">${t("ניצולת")} · ${t("≈ {n} ימים נשמרים",{n:11})}</div></div><svg viewBox="0 0 40 40" aria-hidden="true">${S`<circle cx="20" cy="20" r=${l} fill="none" stroke="var(--sw-surface-3)" stroke-width="6" /><circle cx="20" cy="20" r=${l} fill="none" stroke="var(--sw-accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray=${`${w*.68} ${w}`} transform="rotate(-90 20 20)" />`}</svg></sw-card>
        </div>
        <sw-card heading=${t("תחזית שימוש באחסון")} subheading=${t("עד הקו: נתון נמדד · אחרי הקו: אומדן (אינו תחזית פשוטה של דיסק מתמלא)")}>
          <svg class="trend" viewBox="0 0 ${a} ${e}" preserveAspectRatio="none" role="img" aria-label=${t("תחזית אחסון")}>
            ${S`
              ${[.25,.5,.75,1].map(m=>S`<line x1="0" x2=${a} y1=${o(m)} y2=${o(m)} stroke="var(--sw-border)" />`)}
              <path d="${p} L${i(s.length-1)} 170 L0 170 Z" fill="var(--sw-accent-soft)" />
              <path d="${p}" fill="none" stroke="var(--sw-accent)" stroke-width="2.5" />
              <path d="${h}" fill="none" stroke="var(--sw-accent)" stroke-width="2" stroke-dasharray="5 5" opacity="0.7" />
              <line x1=${i(s.length-1)} x2=${i(s.length-1)} y1="10" y2="170" stroke="var(--sw-stale)" stroke-dasharray="4 4" />
              <rect x="470" y="18" width="110" height="34" rx="6" fill="var(--sw-surface)" stroke="var(--sw-border)" />
              <text x="525" y="32" font-size="10.5" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${t("אומדן מילוי")}</text>
              <text x="525" y="46" font-size="11" font-weight="600" text-anchor="middle" fill="var(--sw-text)" font-family="var(--sw-font)">≈ 25.09.2026</text>
              ${[t("ינו"),t("פבר"),t("מרץ"),t("אפר"),t("מאי"),t("יונ"),t("יול")].map((m,x)=>S`<text x=${i(x)} y="190" font-size="10" text-anchor="middle" fill="var(--sw-text-3)" font-family="var(--sw-font)">${m}</text>`)}
              ${["0.5 TB","1 TB","1.5 TB","1.9 TB"].map((m,x)=>S`<text x="4" y=${o(.25*(x+1))-3} font-size="9.5" fill="var(--sw-text-3)" font-family="var(--sw-font)">${m}</text>`)}
            `}
          </svg>
        </sw-card>
        <div class="grid">
          <sw-card heading=${t("שימוש באחסון לפי מצלמה")} subheading=${t("נמדד · לפני retention")}>
            ${ca.map(m=>n`<div class="cam"><span>${m.name}</span><span class="bar"><i style="--p:${m.gb/C*100}%"></i></span><span class="gb ltr">${m.gb} GB</span></div>`)}
            <div class="hint" style="margin-block-start:6px">${t("מחיקת הקלטות לפי retention מבטלת cache בהתאם.")}</div>
          </sw-card>
          <sw-card heading=${t("מדיניות הקלטה")} subheading=${t("קריאה מה־NVR")}>
            <div class="policy"><span class="ic"><sw-icon name="history" size=${14}></sw-icon></span><span>${t("רציפה")}<small>${t("{n} מצלמות",{n:5})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="activity" size=${14}></sw-icon></span><span>${t("לפי תנועה")}<small>${t("{n} מצלמות",{n:4})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="calendar" size=${14}></sw-icon></span><span>${t("מתוזמנת")}<small>${t("{n} מצלמות",{n:0})}</small></span></div>
            <div class="policy"><span class="ic"><sw-icon name="bell" size=${14}></sw-icon></span><span>${t("לפי אירוע")}<small>${t("{n} מצלמה",{n:1})} · pre/post 5s / 10s</small></span></div>
            <div style="margin-block-start:10px"><sw-button size="sm" disabled icon="edit">${t("עריכת מדיניות (לא בפיילוט)")}</sw-button></div>
          </sw-card>
        </div>
      </sw-page>
    `}};g.styles=[$s,A`
    .kpis {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    /* R5-SYSTEM-297: the three counters are the hero row - a 32/800 figure in the heading ink, a 13 px label in the secondary ink; the
       icon square steps back (28 px, quiet) so the number is the object (taste §5) */
    .kpi {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
    }
    .kpi .v {
      font-size: var(--sw-fs-4xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.03em;
      line-height: 1.05;
      color: var(--sw-heading, var(--sw-text));
      font-variant-numeric: tabular-nums;
    }
    .kpi .l {
      margin-block-start: 4px;
      font-size: var(--sw-fs-base);
      color: var(--sw-text-2);
    }
    .kpi .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      margin-inline-start: auto;
    }
    .kpi svg {
      inline-size: 40px;
      block-size: 40px;
      margin-inline-start: auto;
    }
    .trend {
      inline-size: 100%;
      block-size: 200px;
      direction: ltr;
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .cam {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr) 64px;
      align-items: center;
      gap: 10px;
      padding: 7px 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-heading, var(--sw-text));
    }
    .cam .bar {
      block-size: 8px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      overflow: hidden;
    }
    .cam .bar i {
      display: block;
      block-size: 100%;
      inline-size: var(--p);
      background: var(--sw-accent);
      border-radius: var(--sw-r-2xs);
    }
    .cam.usage {
      grid-template-columns: minmax(0, calc(var(--sw-s-10) * 4.5)) minmax(0, 1fr) calc(var(--sw-s-10) * 2.2);
    }
    .cam .nm {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .cam small {
      display: block;
      white-space: normal;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular);
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      gap: calc(var(--sw-s-1) * 1.5);
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .top span {
      padding: calc(var(--sw-s-1) * 0.75) var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .gap-s {
      margin-block-start: calc(var(--sw-s-1) * 1.5);
    }
    .gap-m {
      margin-block-start: var(--sw-s-2);
    }
    .gap-l {
      margin-block-start: var(--sw-s-3);
    }
    .acts {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      flex-wrap: wrap;
    }
    .top b {
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
    }
    .cam .gb {
      text-align: end;
      font-variant-numeric: tabular-nums;
      color: var(--sw-heading, var(--sw-text));
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-sm);
    }
    .policy {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .policy:last-child {
      border-block-end: 0;
    }
    .policy .ic {
      display: grid;
      place-items: center;
      inline-size: 28px;
      block-size: 28px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .policy small {
      display: block;
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-sm);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .tbl {
      display: flex;
      flex-direction: column;
    }
    .tbl .r {
      display: grid;
      gap: 8px;
      align-items: center;
      padding: 7px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .tbl .r:last-child {
      border-block-end: 0;
    }
    .tbl .h {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      border-block-end: 1px solid var(--sw-border-strong);
    }
    .tbl.disks .r {
      grid-template-columns: minmax(0, 1.2fr) 70px 90px 90px 90px 50px;
    }
    .tbl.cams .r {
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.6fr) 90px 130px 150px 80px;
    }
    .tbl small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .num {
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      text-align: end;
    }
    .ret {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .ret .v {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
    }
    .ret .l {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      margin-block-start: 4px;
    }
    .limits li {
      font-size: var(--sw-fs-sm);
      margin-block-end: 4px;
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    @media (max-width: 767px) {
      .tbl.disks .r,
      .tbl.cams .r {
        grid-template-columns: 1fr 1fr;
      }
      .tbl .h {
        display: none;
      }
      .ret {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 1023px) {
      .grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 767px) {
      .kpis {
        grid-template-columns: 1fr;
      }
      /* RECDB-CARD-2600: on a phone the bar takes its own full-width line under the name and the figure */
      .cam.usage {
        grid-template-columns: minmax(0, 1fr) auto;
        row-gap: var(--sw-s-1);
      }
      .cam.usage .bar {
        grid-column: 1 / -1;
        order: 3;
      }
    }
  `,fs];$([c()],g.prototype,"range",2);$([c()],g.prototype,"data",2);$([c()],g.prototype,"error",2);$([c()],g.prototype,"loading",2);$([c()],g.prototype,"tz",2);$([c()],g.prototype,"db",2);$([c()],g.prototype,"dbError",2);$([c()],g.prototype,"dbBusy",2);$([c()],g.prototype,"rec",2);$([c()],g.prototype,"recError",2);$([c()],g.prototype,"recBusy",2);$([c()],g.prototype,"local",2);$([c()],g.prototype,"localError",2);$([c()],g.prototype,"resuming",2);$([c()],g.prototype,"signing",2);$([c()],g.prototype,"signingError",2);$([c()],g.prototype,"signingBusy",2);$([c()],g.prototype,"rotateConfirm",2);g=$([T("system-storage")],g);export{g as SystemStorage};
