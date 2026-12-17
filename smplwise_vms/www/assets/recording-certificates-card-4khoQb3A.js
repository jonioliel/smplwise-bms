import{be as z,J as k,bt as S,bs as R,bu as N,bf as W,et as q,b9 as E,n as A,E as D,o as h,a as H,b0 as G,a7 as B,bc as I,c as L,z as b,A as o,b as r,aY as _,q as X}from"./index-DTknT5tb.js";import"./sw-pager-CwO9u_4D.js";import{r as s}from"./recording-proof-DA1mQxqf.js";const w="recording-proof/certificates",T=()=>z(w),U=t=>z(`${w}/${encodeURIComponent(t)}`),j=t=>k(w,{month:t}),K=t=>k(`${w}/verify`,{code:t}),V=t=>k(`${w}/verify`,{qr:t}),Y=t=>W(`${w}/verify-file`,{method:"POST",body:t,headers:{"Content-Type":"application/pdf"}});async function Q(t,e,a){const{blob:i,headers:n}=await S(`${w}/${encodeURIComponent(t)}/pdf?lang=${a}`);R(i,N(n.get("Content-Disposition"),`recording-certificate-${e}-${a}.pdf`))}function J(t=new Date){const e=new Date(t.getFullYear(),t.getMonth()-1,1);return`${e.getFullYear()}-${String(e.getMonth()+1).padStart(2,"0")}`}function wt(t){if(t==null)return"—";const e=Math.round(t/3600*10)/10;return Number.isInteger(e)?String(e):e.toFixed(1)}function vt(t){if(t==null)return"—";const e=Math.round(t*10)/10;return Number.isInteger(e)?String(e):e.toFixed(1)}function $t(t){return Math.max(0,Math.round((t??0)/60))}function bt(t){if(t.state==="off")return"stateOff";if(t.state==="excluded")return"stateExcluded";if(!t.day)return"stateNotYet";const e=t.gap_state==="gap",a=t.retention_state==="below";return e&&a?"stateGapBelow":e?(t.recorded_s??0)===0?"stateNothing":"stateGap":a?"stateBelow":t.state==="filling"?"stateFilling":t.state==="weaker"?"stateWeaker":t.state==="ok"?"stateOk":"stateUnknown"}function yt(t){if(t.state==="off"||t.state==="excluded"||!t.day||t.gap_state!=="unknown"&&t.retention_state!=="unknown")return null;const e=t.error??"";return e==="nvr_busy"?"rBusy":["source_timeout","deadline_exceeded","source_unavailable","source_error"].includes(e)?"rNoAnswer":e==="recorder_unavailable"?"rNotConnected":e==="vendor_not_supported"?"rNotSupported":e?"rOther":t.coverage==="partial"?"partial":null}function kt(t){return t.state==="ok"?"recorded":t.state==="warn"?"stale":t.state==="unknown"&&t.day?"unknown":"neutral"}const F={warn:0,unknown:1,filling:2,weaker:3,ok:4,excluded:5,off:6};function xt(t){return[...t].sort((e,a)=>(F[e.state]??9)-(F[a.state]??9)||e.name.localeCompare(a.name,"he"))}const M=["O","W","G","B","X","U","N","-"],Z={O:"mFine",W:"mWeaker",G:"mGap",B:"mBelow",X:"mGapBelow",U:"mUnknown",N:"mNotChecked","-":"mOut"},C=t=>Z[t];function tt(t,e){const[a,i,n]=e.split("-").map(Number);return[...t].map((c,d)=>{const m=new Date(Date.UTC(a,i-1,n+d)),u=M.includes(c)?c:"U";return{day:m.toISOString().slice(0,10),n:m.getUTCDate(),mark:u}})}function P(t){return!t.camera_days||t.result==="partial"?"neutral":t.result==="clean"?"recorded":"stale"}function et(t){return t.days_events??(t.expect==="events"||t.expect==="mixed"?null:0)}function O(t){const e=(i,n)=>n.days_in_service?i/n.days_in_service:1,a=i=>e(i.days_ok+(i.days_weaker??0),i);return[...t].sort((i,n)=>a(i)-a(n)||e(i.days_ok,i)-e(n.days_ok,n)||i.name.localeCompare(n.name,"he"))}function st(t){if(t.valid&&t.found)return{word:t.newer?"vOkNewer":"vOk",tone:"ok"};if(t.valid)return{word:"vOkNotHere",tone:"ok"};switch(t.reason){case"not_found":return{word:"vNotFound",tone:"warn"};case"malformed":return{word:"vMalformed",tone:"warn"};case"file_unknown":return{word:"vFileUnknown",tone:"warn"};case"not_pdf":return{word:"vNotPdf",tone:"warn"};case"unknown_key":return{word:"vUnknownKey",tone:"bad"};default:return{word:"vChanged",tone:"bad"}}}const at=/^[0-9A-HJKMNP-TV-Z]{16}$/;function it(t){const e=t.replace(/[\s-]/g,"").toUpperCase().replace(/O/g,"0").replace(/[IL]/g,"1");return at.test(e)?e:null}function f(t,e){const[a,i]=t.split("-").map(Number);return!a||!i?t:new Intl.DateTimeFormat(q(e),{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(a,i-1,1)))}function g(t){const[e,a,i]=t.split("-");return i&&a&&e?`${i}.${a}.${e}`:t}function rt(t,e=new Date){const a=J(e);return t.includes(a)?a:t[0]??""}function nt(t){const e=t>0?Math.max(1,Math.floor(t/60)):0;return{h:Math.floor(e/60),m:e%60}}function y(t,e,a){const i=Math.max(1,Math.ceil(t.length/a)),n=Math.min(Math.max(1,e),i);return{rows:t.slice((n-1)*a,n*a),page:n,pages:i}}var ot=Object.defineProperty,dt=Object.getOwnPropertyDescriptor,p=(t,e,a,i)=>{for(var n=i>1?void 0:i?dt(e,a):e,c=t.length-1,d;c>=0;c--)(d=t[c])&&(n=(i?d(e,a,n):d(n))||n);return i&&n&&ot(e,a,n),n};const lt=6,ct=3,pt=1,ht=6,ut=3;let l=class extends H{constructor(){super(...arguments),this.skin=new G(this),this.phone=new B(this),this.reader=!1,this.data=null,this.error="",this.hidden403=!1,this.page=1,this.month="",this.busy="",this.msg=null,this.detail=null,this.camPage=1,this.openGaps="",this.gapPage=1,this.camFit=0,this.gapFit=0,this.fitFrame=0,this.fitAt=0,this.fitPhone=!1,this.histFit=0,this.histFrame=0,this.histWin={w:0,h:0},this.onResize=()=>{if(this.reader&&(window.innerWidth!==this.histWin.w||window.innerHeight>this.histWin.h+96)?this.setHistory(0):this.measureHistory(),!!this.detail)if(window.innerHeight>this.fitAt+96||this.phone.matches!==this.fitPhone){const t=(this.camPage-1)*this.camPer,e=(this.gapPage-1)*this.gapPer;this.camFit=0,this.gapFit=0,this.camPage=Math.floor(t/this.camPer)+1,this.gapPage=Math.floor(e/this.gapPer)+1}else this.fitFrame||(this.fitFrame=requestAnimationFrame(()=>void this.fitDetail()))},this.verifyOpen=!1,this.mode="code",this.code="",this.qr="",this.file=null,this.result=null,this.verifyError=""}connectedCallback(){super.connectedCallback(),window.addEventListener("resize",this.onResize),this.load()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("resize",this.onResize),cancelAnimationFrame(this.fitFrame),cancelAnimationFrame(this.histFrame),this.fitFrame=this.histFrame=0}get histPer(){return this.histFit||lt}setHistory(t){const e=(this.page-1)*this.histPer;this.histFit=t,this.page=Math.floor(e/this.histPer)+1}measureHistory(){this.reader&&!this.histFrame&&(this.histFrame=requestAnimationFrame(()=>this.fitHistory()))}fitHistory(){this.histFrame=0;const t=[...this.renderRoot.querySelectorAll("[data-rc-row]")];if(this.histWin={w:window.innerWidth,h:window.innerHeight},t.length<2)return;let e=this;for(;e&&!/auto|scroll/.test(getComputedStyle(e).overflowY);){const i=e.getRootNode();e=e.parentElement??(i instanceof ShadowRoot?i.host:null)}e??=document.scrollingElement;const a=e?e.scrollHeight-e.clientHeight:0;a>1&&this.setHistory(Math.max(1,t.length-Math.ceil(a/Math.max(...t.map(i=>i.offsetHeight),1))))}get camPer(){const t=this.phone.matches?pt:ct;return this.camFit?Math.min(t,this.camFit):t}get gapPer(){const t=this.phone.matches?ut:ht;return this.gapFit?Math.min(t,this.gapFit):t}updated(){this.measureHistory(),this.detail&&!this.fitFrame&&(this.fitFrame=requestAnimationFrame(()=>void this.fitDetail()))}async fitDetail(){const t=this.renderRoot.querySelector("sw-dialog[data-rc-detail]");if(t&&await t.updateComplete,this.fitFrame=0,!t||!this.detail?.model)return;this.fitAt=window.innerHeight,this.fitPhone=this.phone.matches;const e=t.bodyOverflow;if(e<=1)return;const a=this.camPer,i=[...this.renderRoot.querySelectorAll("[data-rc-camera]")];if(a>1&&i.length>1){let c=0;for(let $=i.length-1,x=0;$>0&&x<e;$--,c++)x+=i[$].getBoundingClientRect().height;const d=Math.max(1,Math.min(a,i.length)-Math.max(1,c)),m=O(this.detail.model.cameras),u=this.openGaps?m.findIndex($=>$.id===this.openGaps):-1,v=u>=0?u:(this.camPage-1)*a;this.camFit=d,this.camPage=Math.floor(v/d)+1;return}const n=this.gapPer;if(this.openGaps&&n>1){const c=this.renderRoot.querySelector("[data-rc-gaplist] .h"),d=Math.max(12,(c?.getBoundingClientRect().height??16)+4),m=Math.max(1,n-Math.max(1,Math.ceil(e/d))),u=(this.gapPage-1)*n;this.gapFit=m,this.gapPage=Math.floor(u/m)+1}}get uiLang(){return I(["en"])==="en"?"en":"he"}async load(){try{const t=await T();this.data=t,this.error="",(!this.month||!t.months.includes(this.month))&&(this.month=rt(t.months))}catch(t){t instanceof L&&t.status===403?this.hidden403=!0:this.error=b(t)}}async issue(){if(this.month){this.busy="issue",this.msg=null;try{const t=await j(this.month);this.msg={tone:"ok",text:s("cIssuedNow")},await this.load(),this.page=1,this.openDetail(t.id,t)}catch(t){this.msg={tone:"err",text:b(t)}}finally{this.busy=""}}}async pdf(t){this.busy=`pdf:${t.id}`,this.msg=null;try{await Q(t.id,t.month,this.uiLang)}catch(e){this.msg={tone:"err",text:b(e)}}finally{this.busy=""}}async openDetail(t,e){if(this.camPage=1,this.openGaps="",this.gapPage=1,this.camFit=0,this.gapFit=0,this.detail=e??null,!e){this.busy=`detail:${t}`;try{this.detail=await U(t)}catch(a){this.msg={tone:"err",text:b(a)}}finally{this.busy=""}}}openVerify(){this.verifyOpen=!0,this.result=null,this.verifyError=""}get canCheck(){return this.mode==="code"?it(this.code)!==null:this.mode==="qr"?this.qr.trim().startsWith("SWRC1|"):this.file!==null}async check(){if(this.canCheck){this.busy="verify",this.result=null,this.verifyError="";try{this.result=this.mode==="code"?await K(this.code):this.mode==="qr"?await V(this.qr.trim()):await Y(this.file)}catch(t){this.verifyError=b(t)}finally{this.busy=""}}}gapsWord(t){return t===0?s("cGapsNone"):t===1?s("cGapsOne"):s("cGaps",{n:t})}gapsCell(t,e){const a=t>0||e===0;return r`${a?r`<span class=${t?"warn":""} data-rc-gaps>${this.gapsWord(t)}</span>`:o}${e===0?o:r`${a?" · ":o}<span data-rc-weak>${this.weakWord(e)}</span>`}`}fineWord(t){return s(t.weaker_days?"cFineFull":"cFine",{a:t.ok_days,b:t.camera_days})}weakWord(t){return t===null?s("cWeakSome"):s("cWeak",{n:t})}dur(t){const{h:e,m:a}=nt(t);return e&&a?s("durHm",{h:e,m:a}):e?s("durH",{h:e}):s("durM",{m:a})}historyRow(t){const e=t.valid?t.totals:null,a=e?P(e):"invalid",i=t.trigger==="auto"?s("cAuto"):t.issued_by?s("cBy",{name:t.issued_by}):s("cByAnon");return r`<div class="row" data-rc-row=${t.id} data-rc-month=${t.month} data-rc-tone=${a}>
      <div class="mo">
        <b>${f(t.month,this.uiLang)}</b>
        <small class="ltr num">${g(t.first_day)} – ${g(t.last_day)}</small>
        ${!t.complete||!t.newest||!e?r`<div class="tags">
              ${e?o:r`<sw-badge kind="error" label=${s("cInvalid")} title=${s("cInvalidTip")} data-rc-invalid></sw-badge>`}
              ${t.complete?o:r`<sw-badge kind="partial" label=${s("cInterim")} title=${s("cInterimTip",{d:g(t.last_day)})} data-rc-interim></sw-badge>`}
              ${t.newest?o:r`<sw-badge kind="neutral" label=${s("cReplaced")} data-rc-replaced></sw-badge>`}
            </div>`:o}
      </div>
      <div class="res">
        ${e?r`<span class="pct num" data-tone=${a} data-rc-pct>${e.ok_pct}%</span>
              <small class="num">${this.fineWord(e)}</small>`:r`<span class="pct" data-tone="invalid" data-rc-pct>—</span>`}
      </div>
      <div class="meta">
        ${e?r`${this.gapsCell(e.gaps,e.events_days)}${e.not_checked_days?r` · <span class="warn" data-rc-notchecked>${s("cNotChecked",{n:e.not_checked_days})}</span>`:o}`:o}
        <small><span class="pair">${s("cCode")} <span class="ltr num" data-rc-code>${t.code}</span></span> · ${i}</small>
      </div>
      <div class="acts">
        <sw-button size="sm" variant="ghost" icon="list" data-rc-details ?disabled=${this.busy===`detail:${t.id}`} @click=${()=>void this.openDetail(t.id)}>${s("cDetails")}</sw-button>
        ${e?r`<sw-button size="sm" icon="download" data-rc-pdf ?disabled=${this.busy===`pdf:${t.id}`} @click=${()=>void this.pdf(t)}>${this.busy===`pdf:${t.id}`?s("cPdfBusy"):s("cPdf")}</sw-button>`:o}
      </div>
    </div>`}subheading(t){return t.enabled?t.auto.on?s("cSubAuto",{month:f(t.auto.month,this.uiLang),at:_(t.auto.at)}):s(this.reader?"rSubOff":"cSubOff"):s("cSubCheckOff")}renderFoot(t){return r`<div class="foot">
      ${t.can_issue?r`<div class="issue" data-rc-issue>
            ${t.months.length?r`<sw-field label=${s("cIssueMonth")}><select data-rc-month @change=${e=>this.month=e.target.value}>
                    ${t.months.map(e=>r`<option value=${e} .selected=${e===this.month}>${f(e,this.uiLang)}</option>`)}
                  </select></sw-field>
                  <sw-button size="sm" variant="primary" data-rc-issue-btn ?disabled=${this.busy==="issue"||!this.month} @click=${()=>void this.issue()}>${this.busy==="issue"?s("cIssuing"):s("cIssue")}</sw-button>`:r`<span class="note" data-rc-nomonths>${s("cNoMonths")}</span>`}
          </div>`:r`<span></span>`}
      <sw-button size="sm" variant="ghost" icon="shield" data-rc-verify @click=${()=>this.openVerify()}>${s("cVerify")}</sw-button>
    </div>`}render(){if(this.hidden403)return this.reader?r`<sw-card data-rc-card><sw-state-panel state="forbidden" heading=${s("rForbidden")} hint=${s("rForbiddenHint")} data-rc-forbidden></sw-state-panel></sw-card>`:o;const t=this.reader?"":s("cTitle");if(this.error&&!this.data)return r`<sw-card heading=${t} data-rc-card><sw-state-panel compact state="error" heading=${s("cTitle")} hint=${this.error} actionLabel=${s("cRetry")} @action=${()=>void this.load()} data-rc-error></sw-state-panel></sw-card>`;const e=this.data;if(!e)return r`<sw-card heading=${t} data-rc-card><sw-state-panel compact state="loading" heading=${s("cLoading")}></sw-state-panel></sw-card>`;const a=y(e.certificates,this.page,this.histPer);return r`<sw-card heading=${t} subheading=${this.subheading(e)} data-rc-card>
        ${this.reader?r`<div class="note" data-rc-when>${this.subheading(e)}</div>`:o}
        ${e.certificates.length?r`<div class="hist" data-rc-history>${a.rows.map(i=>this.historyRow(i))}</div>`:r`<div class="note" data-rc-empty>${s("cEmpty")}</div>`}
        ${a.pages>1?r`<div class="pg"><sw-pager .page=${a.page} .pages=${a.pages} data-rc-pager @page-change=${i=>this.page=i.detail.page}></sw-pager></div>`:o}
        ${this.reader?o:this.renderFoot(e)}
        ${this.msg?r`<div class=${this.msg.tone} role="status" data-rc-msg>${this.msg.text}</div>`:o}
      </sw-card>
      ${this.renderDetail()} ${this.renderVerify()}`}camera(t,e,a,i){const n=tt(t.marks,e),c=this.openGaps===t.id,d=[];t.in_service_from>i&&d.push(s("dAdded",{d:g(t.in_service_from)})),t.status==="removed"&&d.push(s("dRemoved",{d:g(t.in_service_to)})),t.status==="excluded"&&t.left?d.push(s("dLeftExcluded",{d:g(t.in_service_to)})):t.excluded_now&&d.push(s("dExcludedNow"));const m=et(t);return(m===null||m>0)&&d.push(m===null?s("dEventsSome"):s("dEventsN",{n:m})),t.days_filling&&d.push(s("dFilling",{n:t.days_filling})),t.gaps_capped&&d.push(s("dCapped")),r`<div class="cam" data-rc-camera=${t.id}>
      <div class="cam-h">
        <span><b>${t.name}</b>${t.recorder?r` <small>· ${t.recorder}</small>`:o}</span>
        <span class="num" data-rc-cam-pct>${t.ok_pct}%</span>
      </div>
      <div class="strip" style=${`--days:${a}`} role="img" aria-label=${`${t.name}: ${s("kOf",{a:t.days_ok,b:t.days_in_service})}`} data-rc-strip=${t.marks}>
        ${n.map(u=>r`<span class="sq" data-m=${u.mark} title=${s("dayTip",{d:g(u.day),w:s(C(u.mark))})}></span>`)}
      </div>
      <div class="daynums" style=${`--days:${a}`} aria-hidden="true">
        ${n.map((u,v)=>r`<span ?data-show=${v===0||v===n.length-1||u.n%5===0}>${v===0||v===n.length-1||u.n%5===0?u.n:""}</span>`)}
      </div>
      <div class="facts">
        <span>${s("dInService",{n:t.days_in_service})}</span>
        <span>${s("kFine")}: <span class="num">${t.days_ok}</span></span>
        ${t.days_below?r`<span class="warn">${s("kBelow")}: <span class="num">${t.days_below}</span></span>`:o}
        ${t.days_not_checked?r`<span class="warn">${s("kNotChecked")}: <span class="num">${t.days_not_checked}</span></span>`:o}
        ${d.map(u=>r`<span>${u}</span>`)}
        ${t.gaps_count?r`<sw-button size="sm" variant="ghost" data-rc-gaps-toggle=${t.id} @click=${()=>(this.openGaps=c?"":t.id,this.gapPage=1)}>${c?s("dHideGaps"):s("dShowGaps",{n:t.gaps_count})}</sw-button>`:r`<span data-rc-nogaps>${s(m===0?"cGapsNone":"dNoEmptyDay")}</span>`}
      </div>
      ${c?this.gapList(t.gaps,t.gaps_more):o}
    </div>`}gapList(t,e){const a=y(t,this.gapPage,this.gapPer);return r`<div class="gaps" data-rc-gaplist>
        <span class="h">${s("gDay")}</span><span class="h">${s("gStart")}</span><span class="h">${s("gEnd")}</span><span class="h">${s("gLen")}</span>
        ${a.rows.map(i=>i.whole_day?r`<span class="ltr num">${g(i.day)}</span><span class="whole">${s("gWhole")}</span><span class="num">${this.dur(i.s)}</span>`:r`<span class="ltr num">${g(i.day)}</span><span class="ltr num">${i.start_local}</span><span class="ltr num">${i.end_local}</span><span class="num">${this.dur(i.s)}</span>`)}
      </div>
      ${a.pages>1?r`<div class="gap-pg"><sw-pager .page=${a.page} .pages=${a.pages} data-rc-gap-pager @page-change=${i=>(i.stopPropagation(),this.gapPage=i.detail.page)}></sw-pager></div>`:o}
      ${e?r`<div class="ok" data-rc-more-gaps>${s("dMoreGaps",{n:e})}</div>`:o}`}renderDetail(){const t=this.detail;if(!t)return o;const e=t.valid?t.model:null,a=t.totals;if(!e||!a)return this.renderInvalid(t);const i=P(a),n=a.events_days,c=y(O(e.cameras),this.camPage,this.camPer);return r`<sw-dialog open xl heading=${s("dHeading",{month:f(t.month,this.uiLang)})}
      subheading=${s("dSub",{a:g(e.first_day),b:g(e.last_day),zone:e.zone})} data-rc-detail=${t.id}
      @close=${()=>this.detail=null}>
      <div class="sig" data-rc-sig=${t.signature.valid?"valid":"invalid"}>
        <sw-badge kind=${t.signature.valid?"recorded":"error"} label=${t.signature.valid?s("dSigOk"):s("dSigBad")}></sw-badge>
        <span class="pair">${s("cCode")} <span class="ltr num" data-rc-detail-code>${t.code}</span></span>
        <span class="pair">${s("dSigKey")} <span class="ltr num">${t.kid}</span></span>
        <span>${s("cIssued",{at:_(t.issued_at)})} · ${t.trigger==="auto"?s("cAuto"):t.issued_by?s("cBy",{name:t.issued_by}):s("cByAnon")}</span>
        ${t.complete?o:r`<sw-badge kind="partial" label=${s("cInterim")}></sw-badge>`}
      </div>
      <div class="kpis" data-rc-kpis>
        <div class="kpi" data-tone=${i}><b class="num">${a.ok_pct}%</b><span>${s(a.weaker_days?"kPctFull":"kPct")}</span></div>
        <div class="kpi"><b class="num">${s("kOf",{a:a.ok_days,b:a.camera_days})}</b><span>${s("kFine")}</span></div>
        <div class="kpi" data-tone=${a.gaps?"stale":"none"}><b class="num">${a.gaps}</b><span>${s(n===0?"kGaps":"kGapsFound")}</span></div>
        <div class="kpi" data-tone=${a.below_days?"stale":"none"}><b class="num">${a.below_days}</b><span>${s("kBelow")}</span></div>
        <div class="kpi"><b class="num">${a.unknown_days}</b><span>${s("kUnknownD")}</span></div>
        <div class="kpi" data-tone=${a.not_checked_days?"stale":"none"}><b class="num">${a.not_checked_days}</b><span>${s("kNotChecked")}</span></div>
      </div>
      ${e.left.length?r`<div class="left-note" data-rc-left>${s("dLeft",{names:e.left.join(", ")})}</div>`:o}
      <div class="under">
        <div class="legend" aria-hidden="true">${M.map(d=>r`<span><i class="sq" data-m=${d}></i>${s(C(d))}</span>`)}</div>
        ${n===0?o:r`<span data-rc-weak-note>${this.weakWord(n)}</span>`}
      </div>
      ${c.rows.map(d=>this.camera(d,e.first_day,e.days,e.first_day))}
      ${e.excluded.length?r`<div class="ok" data-rc-excluded>${s("dExcluded",{names:e.excluded.join(", ")})}</div>`:o}
      ${c.pages>1?r`<sw-pager slot="footer" class="cam-pager" .page=${c.page} .pages=${c.pages} data-rc-cam-pager @page-change=${d=>(this.camPage=d.detail.page,this.openGaps="",this.gapPage=1)}></sw-pager>`:o}
      <sw-button slot="footer" size="sm" icon="download" data-rc-detail-pdf ?disabled=${this.busy===`pdf:${t.id}`} @click=${()=>void this.pdf(t)}>${this.busy===`pdf:${t.id}`?s("cPdfBusy"):s("cPdf")}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.detail=null}>${s("dClose")}</sw-button>
    </sw-dialog>`}renderInvalid(t){return r`<sw-dialog open heading=${s("dHeading",{month:f(t.month,this.uiLang)})} data-rc-detail=${t.id} @close=${()=>this.detail=null}>
      <div class="sig" data-rc-sig="invalid">
        <sw-badge kind="error" label=${s("dSigBad")}></sw-badge>
        <span class="pair">${s("cCode")} <span class="ltr num" data-rc-detail-code>${t.code}</span></span>
      </div>
      <div class="answer" data-tone="bad" role="status" data-rc-invalid-note>${s("dInvalid")}</div>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.detail=null}>${s("dClose")}</sw-button>
    </sw-dialog>`}answer(){if(this.verifyError)return r`<div class="answer" data-tone="bad" role="status" data-rc-answer="error">${this.verifyError}</div>`;const t=this.result;if(!t)return o;const{word:e,tone:a}=st(t),i=t.certificate,n=i?f(i.month,this.uiLang):t.statement?.month?f(t.statement.month,this.uiLang):"",c=n?t.site?s("vFor",{month:n,site:t.site}):s("vForNoSite",{month:n}):"";return r`<div class="answer" data-tone=${a} role="status" data-rc-answer=${e}>
      ${s(e,{code:t.newer?.code??""})}
      ${c?r`<small>${c}${i?r` · <span class="ltr num">${i.code}</span>`:o}</small>`:o}
      ${i?.totals?r`<small>${this.fineWord(i.totals)} · ${i.totals.ok_pct}% · ${this.gapsCell(i.totals.gaps,i.totals.events_days)}</small>`:o}
    </div>`}renderVerify(){if(!this.verifyOpen)return o;const t=[{value:"code",label:s("vByCode")},{value:"qr",label:s("vByQr")},{value:"file",label:s("vByFile")}];return r`<sw-dialog open heading=${s("vHeading")} subheading=${s("vSub")} data-rc-verify-dialog @close=${()=>this.verifyOpen=!1}>
      <div class="vform">
        <sw-segmented radio block size="sm" label=${s("vHeading")} .options=${t} value=${this.mode} data-rc-mode
          @change=${e=>(this.mode=e.detail.value,this.file=null,this.result=null,this.verifyError="")}></sw-segmented>
        ${this.mode==="code"?r`<sw-field label=${s("vCodeLabel")}><input type="text" class="ltr num" dir="ltr" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" data-rc-code-input
              .value=${this.code} @input=${e=>(this.code=e.target.value,this.result=null)}
              @keydown=${e=>e.key==="Enter"&&void this.check()} /></sw-field>`:this.mode==="qr"?r`<sw-field label=${s("vQrLabel")}><textarea class="ltr" dir="ltr" spellcheck="false" data-rc-qr-input .value=${this.qr}
                @input=${e=>(this.qr=e.target.value,this.result=null)}></textarea></sw-field>`:r`<sw-field label=${s("vFileLabel")}><input type="file" accept="application/pdf,.pdf" data-rc-file-input
                @change=${e=>(this.file=e.target.files?.[0]??null,this.result=null)} /></sw-field>`}
        ${this.answer()}
      </div>
      <sw-button slot="footer" size="sm" variant="primary" data-rc-check ?disabled=${!this.canCheck||this.busy==="verify"} @click=${()=>void this.check()}>${this.busy==="verify"?s("vChecking"):s("vCheck")}</sw-button>
      <sw-button slot="footer" size="sm" variant="ghost" data-rc-close @click=${()=>this.verifyOpen=!1}>${s("dClose")}</sw-button>
    </sw-dialog>`}};l.styles=A`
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
    ${E}
    :host([data-skin='bubble']) select,
    :host([data-skin='bubble']) input {
      min-block-size: var(--sw-touch-desktop);
    }
  `;p([D({type:Boolean,reflect:!0})],l.prototype,"reader",2);p([h()],l.prototype,"data",2);p([h()],l.prototype,"error",2);p([h()],l.prototype,"hidden403",2);p([h()],l.prototype,"page",2);p([h()],l.prototype,"month",2);p([h()],l.prototype,"busy",2);p([h()],l.prototype,"msg",2);p([h()],l.prototype,"detail",2);p([h()],l.prototype,"camPage",2);p([h()],l.prototype,"openGaps",2);p([h()],l.prototype,"gapPage",2);p([h()],l.prototype,"camFit",2);p([h()],l.prototype,"gapFit",2);p([h()],l.prototype,"histFit",2);p([h()],l.prototype,"verifyOpen",2);p([h()],l.prototype,"mode",2);p([h()],l.prototype,"code",2);p([h()],l.prototype,"qr",2);p([h()],l.prototype,"file",2);p([h()],l.prototype,"result",2);p([h()],l.prototype,"verifyError",2);l=p([X("recording-certificates-card")],l);export{kt as a,xt as b,vt as d,wt as h,$t as m,yt as r,bt as s};
