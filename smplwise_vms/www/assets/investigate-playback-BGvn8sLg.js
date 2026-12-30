import{bk as f,n as lt,E as x,o as d,eO as ht,a as ct,tP as wt,b as l,A as g,q as dt,cn as vt,bE as A,K as bt,f8 as yt,gi as O,O as P,fF as $t,p as kt,f as xt,gf as U,z,gn as j,c as C,gg as St,gh as zt,g as Mt,f5 as T,aW as I,am as N,fG as G,y as _t,bf as At,tQ as H}from"./index-DMovrgfE.js";import{s as Et,c as K}from"./recorders-Nm6Zz_Y1.js";import"./sw-chip-CzQLu7D6.js";import{s as B,m as R}from"./sw-timeline-BBKJYPl0.js";import"./sw-case-picker-Dp3d4JYY.js";import{s as Y,B as W,q as J}from"./cases-D9g_q_xi.js";import{d as M,b as V,c as Dt,a as Pt}from"./catalog-CFpFfbn-.js";import{d as D,i as y,b as Tt,m as $,g as It,e as Rt,w as Ct,s as Ot,h as Nt,j as X,c as Ft,k as Lt,l as qt,a as Bt,n as Ut,p as Z}from"./recordings-YM2QzjVC.js";import{f as jt,r as Gt,k as Q}from"./repeated-hour-BD3BRk5r.js";import{R as Ht}from"./memo-CyxK7byc.js";import{b as tt,g as Kt,f as F}from"./exports-2B8-y6tQ.js";import{o as st,E as Yt,q as Wt}from"./events-CWrgIUt6.js";import{S as Jt}from"./seek-coalescer-C32aVod-.js";import{b as Vt}from"./bubble-chrome-DwYzqFeC.js";import{I as Xt}from"./investigate-r5-css-DOVwyBmg.js";import{t as a}from"./investigate-yqUOXu_e.js";import"./sw-logo-art-PLtEZJxU.js";import"./bytes-YNH61tyU.js";const Zt=[f("א׳"),f("ב׳"),f("ג׳"),f("ד׳"),f("ה׳"),f("ו׳"),f("ש׳")],pt=[f("ראשון"),f("שני"),f("שלישי"),f("רביעי"),f("חמישי"),f("שישי"),f("שבת")],ut=[f("ינואר"),f("פברואר"),f("מרץ"),f("אפריל"),f("מאי"),f("יוני"),f("יולי"),f("אוגוסט"),f("ספטמבר"),f("אוקטובר"),f("נובמבר"),f("דצמבר")],mt=t=>String(t).padStart(2,"0");function E(t){return t.slice(0,7)}function Qt(t){const[s,e]=t.split("-").map(Number);return new Date(Date.UTC(s,e,0)).getUTCDate()}function ts(t,s){const[e,i]=t.split("-").map(Number),r=e*12+(i-1)+s;return`${Math.floor(r/12)}-${mt(r%12+1)}`}function ss(t){const[s,e,i]=t.split("-").map(Number);return new Date(Date.UTC(s,e-1,i)).getUTCDay()}function es(t){const[s,e]=t.split("-").map(Number);return`${ut[e-1]} ${s}`}function et(t,s){const e=Qt(t),i=ss(`${t}-01`),r=new Set(s.recorded),o=Array.from({length:i},()=>null);for(let h=1;h<=e;h++){const n=`${t}-${mt(h)}`,u=n>s.today?"future":s.loaded?r.has(n)?"recorded":"empty":"unknown";o.push({date:n,day:h,weekday:(i+h-1)%7,state:u,today:n===s.today,selected:n===s.selected})}return o}function it(t,s){return t<E(s)}function is(t){const[s,e]=t.date.split("-").map(Number),i=f("יום {weekday}, {day} ב{month} {year}",{weekday:pt[t.weekday],day:t.day,month:ut[e-1],year:s}),r={recorded:f("יש הקלטות"),empty:f("אין הקלטות"),future:f("עתידי"),unknown:f("בבדיקה")}[t.state];return`${i} · ${r}${t.today?` · ${f("היום")}`:""}`}function as(t,s){const e=t===0?f("אין ימים עם הקלטות בחודש זה"):t===1?f("יום אחד עם הקלטות"):f("{n} ימים עם הקלטות",{n:t});return s==="partial"?`${e} · ${f("ייתכן שחסרים ימים (החיפוש הוגבל)")}`:e}var rs=Object.defineProperty,os=Object.getOwnPropertyDescriptor,b=(t,s,e,i)=>{for(var r=i>1?void 0:i?os(s,e):s,o=t.length-1,h;o>=0;o--)(h=t[o])&&(r=(i?h(s,e,r):h(r))||r);return i&&r&&rs(s,e,r),r};let v=class extends ct{constructor(){super(...arguments),this.value="",this.today="",this.loader=null,this.disabled=!1,this.open=!1,this.month="",this.answer=null,this.error="",this.sheet=!1,this.focusDate="",this.seq=0,this.cache=new Map,this.openAtPress=!1}disconnectedCallback(){super.disconnectedCallback(),this.unfollow()}willUpdate(t){t.has("loader")&&t.get("loader")!==void 0&&(this.cache.clear(),this.open&&this.load(this.month))}toggle(){const t=this.open||this.openAtPress;this.openAtPress=!1,t?this.close():this.show()}async show(){this.disabled||(this.month=E(this.value||this.today),this.focusDate=this.value||this.today,this.sheet=window.matchMedia("(max-width: 600px)").matches,this.open=!0,await this.updateComplete,this.pop.showPopover?.(),this.place(),this.unfollow(),this.stopFollow=wt(this.trigger,()=>this.place(),()=>this.sheet?this.place():this.close()),this.load(this.month),this.focusDay(!1))}close(t=!0){if(this.open){this.open=!1,this.unfollow();try{this.pop?.hidePopover?.()}catch{}t&&this.trigger?.focus({preventScroll:!0})}}unfollow(){this.stopFollow?.(),this.stopFollow=void 0}place(){if(!this.pop)return;if(this.sheet=window.matchMedia("(max-width: 600px)").matches,this.sheet){this.pop.style.removeProperty("left"),this.pop.style.removeProperty("top");return}const t=this.trigger.getBoundingClientRect(),s=this.pop.offsetWidth,e=this.pop.offsetHeight;let r=getComputedStyle(this).direction==="rtl"?t.right-s:t.left;r=Math.max(8,Math.min(r,window.innerWidth-s-8));let o=t.bottom+6;o+e>window.innerHeight-8&&(o=Math.max(8,t.top-e-6)),this.pop.style.left=`${Math.round(r)}px`,this.pop.style.top=`${Math.round(o)}px`}onToggle(t){t.newState==="closed"&&this.open&&(this.open=!1,this.unfollow())}async load(t){const s=++this.seq;this.error="";const e=this.cache.get(t);if(this.answer=e??null,!(e||!this.loader)){if(t>E(this.today)){this.answer={days:[],coverage:"complete"};return}try{const i=await this.loader(t);this.cache.set(t,i),s===this.seq&&(this.answer=i)}catch(i){s===this.seq&&(this.error=i instanceof Error&&i.message?i.message:f("בדיקת ההקלטות נכשלה"))}}}go(t){const s=ts(this.month,t);if(t>0&&!it(this.month,this.today))return;this.month=s;const e=Number(this.focusDate.slice(8,10))||1;this.focusDate=this.clampToMonth(s,e),this.load(s)}clampToMonth(t,s){const e=et(t,{recorded:[],today:this.today,loaded:!1}).filter(o=>!!o),i=Math.min(s,e.length),r=`${t}-${String(i).padStart(2,"0")}`;return r>this.today?this.today:r}pick(t){t.state!=="future"&&(this.dispatchEvent(new CustomEvent("pick",{detail:{date:t.date,recorded:t.state==="recorded"},bubbles:!0,composed:!0})),this.close())}onGridKey(t){const s=getComputedStyle(this).direction==="rtl",e={ArrowRight:s?-1:1,ArrowLeft:s?1:-1,ArrowUp:-7,ArrowDown:7};let i=this.focusDate;if(t.key in e){const[r,o,h]=this.focusDate.split("-").map(Number);i=new Date(Date.UTC(r,o-1,h+e[t.key])).toISOString().slice(0,10)}else if(t.key==="PageUp"||t.key==="PageDown"){this.go(t.key==="PageUp"?-1:1),t.preventDefault(),this.updateComplete.then(()=>this.focusDay(!0));return}else return;t.preventDefault(),!(i>this.today)&&(this.focusDate=i,E(i)!==this.month&&(this.month=E(i),this.load(this.month)),this.updateComplete.then(()=>this.focusDay(!0)))}focusDay(t){const s=()=>this.renderRoot.querySelector(`.day[data-date="${this.focusDate}"]`)?.focus({preventScroll:!0});t?s():this.updateComplete.then(()=>requestAnimationFrame(s))}renderGrid(){const t=et(this.month,{recorded:this.answer?.days??[],today:this.today,selected:this.value,loaded:!!this.answer}),s=t.some(e=>e?.date===this.focusDate)?this.focusDate:t.find(e=>e&&e.state!=="future")?.date??"";return l`<div class="grid" role="grid" aria-labelledby="t" aria-busy=${this.answer||this.error?"false":"true"} @keydown=${e=>this.onGridKey(e)}>
      ${Zt.map((e,i)=>l`<span class="wd" role="columnheader" aria-label=${pt[i]}>${e}</span>`)}
      ${t.map(e=>e?l`<button
              class="day"
              role="gridcell"
              data-date=${e.date}
              data-state=${e.state}
              ?data-today=${e.today}
              aria-current=${e.selected?"date":g}
              aria-label=${is(e)}
              tabindex=${e.date===s?0:-1}
              ?disabled=${e.state==="future"}
              @click=${()=>this.pick(e)}
            >${e.day}</button>`:l`<span aria-hidden="true"></span>`)}
    </div>`}renderFoot(){return this.error?l`<div class="foot" data-error role="status"><span class="msg">${this.error}</span><button class="retry" @click=${()=>{this.cache.delete(this.month),this.load(this.month)}}>${f("נסה שוב")}</button></div>`:this.answer?l`<div class="foot" role="status" ?data-partial=${this.answer.coverage==="partial"}><span class="msg" data-summary>${as(this.answer.days.length,this.answer.coverage)}</span></div>`:l`<div class="foot" role="status"><span class="msg">${f("בודק אילו ימים הוקלטו…")}</span></div>`}render(){return l`
      <button
        class="trigger"
        type="button"
        aria-haspopup="dialog"
        aria-expanded=${this.open?"true":"false"}
        aria-label=${f("לוח חודשי · ימים עם הקלטות")}
        title=${f("לוח חודשי · ימים עם הקלטות")}
        ?disabled=${this.disabled}
        @pointerdown=${()=>this.openAtPress=this.open}
        @click=${()=>this.toggle()}
      >
        <sw-icon name="calendar" size="18"></sw-icon>
      </button>
      <div class="pop ${this.sheet?"sheet":""}" popover="auto" role="dialog" aria-label=${f("ימים עם הקלטות")} @toggle=${t=>this.onToggle(t)}>
        ${this.open?l`
              <div class="head">
                <button class="nav prev" type="button" aria-label=${f("החודש הקודם")} @click=${()=>this.go(-1)}><sw-icon name="chevron" size="18"></sw-icon></button>
                <h2 class="title" id="t" aria-live="polite">${es(this.month)}</h2>
                <button class="nav next" type="button" aria-label=${f("החודש הבא")} ?disabled=${!it(this.month,this.today)} @click=${()=>this.go(1)}><sw-icon name="chevron" size="18"></sw-icon></button>
              </div>
              ${this.renderGrid()} ${this.renderFoot()}
            `:g}
      </div>
    `}};v.styles=lt`
    :host {
      display: inline-flex;
    }
    .trigger {
      display: inline-grid;
      place-items: center;
      inline-size: 38px;
      block-size: 38px;
      padding: 0;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      cursor: pointer;
      transition: background var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
    }
    @media (hover: hover) {
      .trigger:hover {
        background: var(--sw-surface-2);
        color: var(--sw-text);
      }
    }
    .trigger:active {
      transform: scale(0.96);
    }
    .trigger[aria-expanded='true'] {
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
    }
    .trigger:disabled {
      opacity: 0.45;
      cursor: default;
    }
    @media (max-width: 1100px), (pointer: coarse) {
      .trigger {
        inline-size: 44px;
        block-size: 44px;
      }
    }
    button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }

    .pop {
      position: fixed;
      inset: auto;
      margin: 0;
      box-sizing: border-box;
      inline-size: 296px;
      padding: 12px;
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-lg);
      background: var(--sw-menu-surface);
      color: var(--sw-text);
      box-shadow: var(--sw-shadow-3);
      overflow: hidden;
      transform-origin: top center;
      /* STARTING-STYLE-AUDIT-2520 (the FLAKY-FIX-2520 rule of sw-dialog): the month lands by transform only - it holds text (the day
         numbers, the legend), and an opacity fade put them below contrast for the length of the fade. Full contrast from the first frame. */
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    @starting-style {
      .pop:popover-open {
        transform: scale(0.97) translateY(-4px);
      }
    }
    .pop.sheet {
      inset-inline: 0;
      inset-block: auto 0;
      inline-size: auto;
      padding: 14px 16px calc(16px + env(safe-area-inset-bottom, 0px));
      border-radius: var(--sw-r-xl) var(--sw-r-xl) 0 0;
      transform-origin: bottom center;
    }
    @starting-style {
      .pop.sheet:popover-open {
        transform: translateY(24px);
      }
    }
    .pop::backdrop {
      background: transparent;
    }
    .pop.sheet::backdrop {
      background: rgb(0 0 0 / 0.32);
    }

    .head {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-block-end: 8px;
    }
    .title {
      flex: 1;
      margin: 0;
      text-align: center;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
    }
    .nav {
      display: inline-grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-sm);
      background: transparent;
      color: var(--sw-text-2);
      cursor: pointer;
    }
    @media (hover: hover) {
      .nav:not(:disabled):hover {
        background: var(--sw-surface-2);
        color: var(--sw-text);
      }
    }
    .nav:disabled {
      opacity: 0.3;
      cursor: default;
    }
    /* the chevron icon points right: in RTL "previous" sits on the right and points right, "next" on the left points left */
    .nav.next sw-icon {
      transform: scaleX(-1);
    }
    :host(:dir(ltr)) .nav.prev sw-icon {
      transform: scaleX(-1);
    }
    :host(:dir(ltr)) .nav.next sw-icon {
      transform: none;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      /* the weekday row + six weeks, always: a month never changes the card's height */
      grid-template-rows: 22px repeat(6, var(--cell));
      gap: 2px;
      --cell: 36px;
    }
    .pop.sheet .grid {
      --cell: 44px;
    }
    .wd {
      display: grid;
      place-items: center;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-3);
    }
    .day {
      position: relative;
      display: grid;
      place-items: center;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-sm);
      background: transparent;
      color: var(--sw-text-3);
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition: background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
    }
    .day[data-state='recorded'] {
      background: var(--sw-accent-soft);
      color: var(--sw-recorded-text, var(--sw-accent-text));
      font-weight: var(--sw-fw-semibold);
    }
    /* the recorded mark is also a shape (a dot under the number), not only a colour */
    .day[data-state='recorded']::after {
      content: '';
      position: absolute;
      inset-block-end: 4px;
      inline-size: 4px;
      block-size: 4px;
      border-radius: 50%;
      background: currentColor;
    }
    .day[data-state='unknown'] {
      color: var(--sw-text-3);
      animation: pulse 1.2s var(--sw-ease-in-out, ease-in-out) infinite alternate;
    }
    @keyframes pulse {
      from { opacity: 0.45; }
      to { opacity: 0.9; }
    }
    @media (prefers-reduced-motion: reduce) {
      .day[data-state='unknown'] {
        animation: none;
      }
      .pop,
      .trigger {
        transition: none;
      }
    }
    @media (hover: hover) {
      .day:not(:disabled):not([aria-current='date']):hover {
        background: var(--sw-surface-2);
        color: var(--sw-text);
      }
      .day[data-state='recorded']:not([aria-current='date']):hover {
        background: var(--sw-accent-soft);
        box-shadow: inset 0 0 0 1px var(--sw-accent);
      }
    }
    .day[data-today] {
      box-shadow: inset 0 0 0 1px var(--sw-border-strong);
    }
    .day[aria-current='date'] {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-weight: var(--sw-fw-bold);
    }
    .day:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 8px;
      min-block-size: 28px;
      margin-block-start: 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .foot .msg {
      flex: 1;
      min-inline-size: 0;
    }
    .foot[data-partial] .msg {
      color: var(--sw-warning-text);
    }
    .foot[data-error] .msg {
      color: var(--sw-danger-text);
    }
    .retry {
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
      padding: 4px 10px;
      cursor: pointer;
    }
    .sr {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `;b([x()],v.prototype,"value",2);b([x()],v.prototype,"today",2);b([x({attribute:!1})],v.prototype,"loader",2);b([x({type:Boolean,reflect:!0})],v.prototype,"disabled",2);b([d()],v.prototype,"open",2);b([d()],v.prototype,"month",2);b([d()],v.prototype,"answer",2);b([d()],v.prototype,"error",2);b([d()],v.prototype,"sheet",2);b([d()],v.prototype,"focusDate",2);b([ht(".pop")],v.prototype,"pop",2);b([ht(".trigger")],v.prototype,"trigger",2);v=b([dt("sw-recorded-month")],v);const S={stallS:5,attempts:3,graceMs:2e3,backoffMs:[3e3,6e3],attemptTimeoutMs:2e4,stableMs:3e4,epsilon:.05};function at(t){const s=(e,i,r,o)=>{const h=Number(e);return Number.isFinite(h)?Math.min(o,Math.max(r,Math.round(h))):i};return{stallMs:s(t["playback.stall_s"],S.stallS,2,30)*1e3,maxAttempts:s(t["playback.auto_resume_attempts"],S.attempts,0,5)}}class rt{constructor(s){this.phase="ok",this.attempts=0,this.resumes=0,this.tracks=new Map,this.since=0,this.wait=0,this.pending=!1,this.sentAt=0,this.fault=!1,this.okSince=0,this.o={graceMs:S.graceMs,backoffMs:[...S.backoffMs],attemptTimeoutMs:S.attemptTimeoutMs,stableMs:S.stableMs,epsilon:S.epsilon,...s}}get options(){return this.o}reset(s){this.phase="ok",this.attempts=0,this.resumes=0,this.tracks.clear(),this.pending=!1,this.fault=!1,this.okSince=s}disarm(s,e){const i=this.tracks.get(s);i&&(i.armed=!1,i.at=e)}lost(){this.fault=!0}attemptSent(s){this.phase==="reconnecting"&&(this.pending=!1,this.sentAt=s,this.fault=!1,this.disarmAll(s))}attemptFailed(s){this.phase==="reconnecting"&&this.failAttempt(s)}retry(s){this.attempts=0,this.pending=!1,this.fault=!1,this.phase="stalled",this.since=s,this.wait=0}step(s,e,i){const r=this.o.epsilon;let o=!1,h=!1;const n=new Set;for(const m of e){n.add(m.key);const w=this.tracks.get(m.key);if(!w){this.tracks.set(m.key,{last:m.mediaTime,at:s,armed:!1});continue}if(!i.expect||!m.playing){w.armed=!1,w.last=m.mediaTime,w.at=s;continue}m.mediaTime>w.last+r?(w.armed=!0,w.last=m.mediaTime,w.at=s,o=!0):m.mediaTime<w.last-r?(w.armed=!1,w.last=m.mediaTime,w.at=s):w.armed&&s-w.at>=this.o.stallMs&&(h=!0)}for(const m of[...this.tracks.keys()])n.has(m)||this.tracks.delete(m);const u=this.fault;switch(this.fault=!1,this.phase){case"ok":return i.expect?h||u?(this.phase="stalled",this.since=s,this.wait=this.attempts===0?this.o.graceMs:this.backoff(this.attempts),this.dueAttempt(s,i)):(this.attempts>0&&o&&s-this.okSince>=this.o.stableMs&&(this.attempts=0),"none"):"none";case"stalled":return i.expect?o&&!h&&!u?(this.phase="ok",this.okSince=s,"none"):this.dueAttempt(s,i):(this.phase="ok",this.okSince=s,"none");case"reconnecting":return this.pending?"none":o&&!h?(this.phase="ok",this.resumes+=1,this.okSince=s,"none"):u||s-this.sentAt>=this.o.attemptTimeoutMs?(this.failAttempt(s),this.phase==="stalled"?this.dueAttempt(s,i):"none"):"none";case"gave_up":default:return"none"}}dueAttempt(s,e){return this.attempts>=this.o.maxAttempts?(this.phase="gave_up","none"):s-this.since<this.wait||!e.canAct?"none":(this.phase="reconnecting",this.attempts+=1,this.pending=!0,this.sentAt=s,"resume")}failAttempt(s){if(this.pending=!1,this.attempts>=this.o.maxAttempts){this.phase="gave_up";return}this.phase="stalled",this.since=s,this.wait=this.backoff(this.attempts)}backoff(s){const e=this.o.backoffMs;return e.length?e[Math.min(e.length-1,Math.max(0,s-1))]:0}disarmAll(s){for(const e of this.tracks.values())e.armed=!1,e.at=s}}const ot=10;function ns(t,s){const e=Math.floor(s.getTime()/(ot*1e3))*ot*1e3,i=A(e);return{key:`${t}|${i}`,atIso:i}}const ls=async(t,s)=>{const e=await vt(t,{signal:s});return e.ok?{ok:!0,blob:await e.blob(),at:e.headers.get("X-Frame-At")}:{ok:!1,status:e.status}};class hs{constructor(s){this.opts=s,this.cache=new Map,this.noRecording=new Set,this.flights=new Map,this.waiting=null,this.seq=0,this.stats={requests:0,aborted:0,deduped:0},this.state={key:null,url:null,at:null,loading:!1,none:!1},this.maxConcurrent=Math.max(1,s.maxConcurrent??2),this.cacheSize=Math.max(4,s.cacheSize??40),this.makeUrl=s.makeUrl??(e=>URL.createObjectURL(e)),this.revokeUrl=s.revokeUrl??(e=>URL.revokeObjectURL(e))}want(s,e){const i=this.cache.get(s);if(i){this.cache.delete(s),this.cache.set(s,i),this.stats.deduped+=1,this.waiting=null,this.set({key:s,url:i.url,at:i.at,loading:!1,none:!1});return}if(this.noRecording.has(s)){this.stats.deduped+=1,this.waiting=null,this.set({key:s,url:this.state.url,at:this.state.at,loading:!1,none:!0});return}if(this.set({key:s,url:this.state.url,at:this.state.at,loading:!0,none:!1}),this.flights.has(s)){this.stats.deduped+=1,this.waiting=null;return}this.waiting={key:s,url:e},this.pump()}clear(){this.waiting=null;for(const s of this.flights.values())s.ctrl.abort(),this.stats.aborted+=1;this.flights.clear(),this.set({key:null,url:null,at:null,loading:!1,none:!1})}dispose(){this.clear();for(const s of this.cache.values())this.revokeUrl(s.url);this.cache.clear(),this.noRecording.clear()}get inFlight(){return this.flights.size}set(s){this.state=s,this.opts.onChange(s)}pump(){const s=this.waiting;if(!s)return;if(this.flights.size>=this.maxConcurrent){const r=[...this.flights.values()].filter(o=>o.key!==this.state.key).sort((o,h)=>o.started-h.started)[0];if(!r)return;r.ctrl.abort(),this.flights.delete(r.key),this.stats.aborted+=1}this.waiting=null;const e=new AbortController,i={key:s.key,ctrl:e,started:++this.seq};this.flights.set(s.key,i),this.stats.requests+=1,this.opts.fetchFrame(s.url,e.signal).then(r=>this.done(i,r)).catch(()=>this.done(i,null))}done(s,e){if(this.flights.get(s.key)===s&&this.flights.delete(s.key),s.ctrl.signal.aborted){this.pump();return}if(e&&e.ok){const r=this.makeUrl(e.blob);if(this.cache.set(s.key,{url:r,at:e.at}),this.cache.size>this.cacheSize)for(const[o,h]of[...this.cache]){if(this.cache.size<=this.cacheSize)break;h.url!==this.state.url&&(this.cache.delete(o),this.revokeUrl(h.url))}this.state.key===s.key?this.set({key:s.key,url:r,at:e.at,loading:!1,none:!1}):!this.state.url&&this.state.key!==null&&this.set({...this.state,url:r,at:e.at})}else e&&!e.ok&&e.status===404?(this.noRecording.size>500&&this.noRecording.clear(),this.noRecording.add(s.key),this.state.key===s.key&&this.set({...this.state,loading:!1,none:!0})):this.state.key===s.key&&this.set({...this.state,loading:!1});this.pump()}}function cs(t,s,e){if(!s||!Number.isFinite(s.getTime()))return null;const i=D(s,e);return i&&i!==t?i:null}function ft(t,s,e,i){return t&&Number.isFinite(t.getTime())?t:y(s,e,i)}function ds(t,s,e,i){return D(ft(t,s,e,i),i)}function L(t){const s=a("כיסוי {coverage}",{coverage:t.coverage==="complete"?a("מלא"):a("חלקי")});return t.coverage==="complete"?{label:s,reason:null}:t.coverage_reason==="repeated_hour"?{label:s,reason:a("חלק מהקבצים בשעה שחוזרת במעבר לשעון חורף: המקליט מציין אותם בשעון קיר בלבד, ולכן זמניהם בייצוא משוערים ועשויים לסטות בשעה.")}:t.coverage_reason==="repeated_window"?{label:s,reason:a("הטווח מתחיל או מסתיים בשעה שחוזרת במעבר לשעון חורף: המקליט אינו מבחין בין שני המופעים שלה, ולכן אי אפשר לקבוע אם יש בה הקלטה.")}:{label:s,reason:null}}var ps=Object.defineProperty,us=Object.getOwnPropertyDescriptor,p=(t,s,e,i)=>{for(var r=i>1?void 0:i?us(s,e):s,o=t.length-1,h;o>=0;o--)(h=t[o])&&(r=(i?h(s,e,r):h(r))||r);return i&&r&&ps(s,e,r),r};const k=["closed","expired","failed"],ms=[4401,4403,4410,4429,"access_lost","remote_live_cap","presence_required","service_account"],fs=120,gs=async t=>({days:t==="2026-09"?Array.from({length:14},(s,e)=>`2026-09-${String(e+1).padStart(2,"0")}`).filter(s=>s!=="2026-09-06"&&s!=="2026-09-07"):[],coverage:"complete"});function _(t){return B(Math.max(0,Math.min(1439.983,t)))}function q(t){const[s=0,e=0,i=0]=t.split(":").map(Number);return s*60+e+i/60}function ws(t){const s=t.map(e=>Math.abs(e)).sort((e,i)=>e-i);return s[Math.min(s.length-1,Math.max(0,Math.ceil(.95*s.length)-1))]}const nt=t=>t instanceof C&&t.status===403?"refused":"failed";let c=class extends ct{constructor(){super(...arguments),this.bubbleSkin=new bt(this),this.tabsMode=new yt(this,"security"),this.cameraId="",this.at="",this.extraParam="",this.fromMap=!1,this.demoCamera="cam-10",this.cursor=615,this.fold=0,this.clockNote="",this.generation=3,this.playing=!0,this.speed=1,this.filter="all",this.cams=null,this.crossSync=!1,this.tz="Asia/Jerusalem",this.date="",this.rec=null,this.dayEvents=[],this.dayEventsUnread=!1,this.dayEventsBusy=!1,this.bookmarksUnread="",this.bookmarksBusy=!1,this.bookmarks=[],this.activeBookmark=null,this.loadingRec=!1,this.session=null,this.group=null,this.extra=[],this.casePick=null,this.preview=null,this.previewTimer=0,this.frames=new hs({fetchFrame:ls,onChange:t=>{this.preview&&(this.preview={...this.preview,frame:t})}}),this.seeker=new Jt(async t=>await this.startAt(t)==="skipped"&&this.busy?"busy":"done"),this.busy=!1,this.error="",this.notice="",this.tileStatus={},this.drifts={},this.clock=null,this.barrier="none",this.syncStats=null,this.clockPausedAt=0,this.driftSamples={},this.lateSince={},this.resyncAt={},this.resyncs={},this.nudges={},this.groupStartedAt=0,this.lastReport=0,this.seekSentAt={},this.firstPlayAt={},this.startLatency={},this.paused=!1,this.scrubbing=!1,this.position=null,this.exportOpen=!1,this.exportFrom="",this.exportTo="",this.estimate=null,this.exportJob=null,this.exportBusy=!1,this.exportError="",this.appliedCamera="",this.recReads=new O,this.cameraPicks=new O,this.datePicks=new O,this.memo=new Ht,this.stall=new rt(at({})),this.stallPhase="ok",this.stoppedAt=null,this.diagRow=null,this.onTlHover=t=>{if(!this.cameraId||!P())return;window.clearTimeout(this.previewTimer);const s=t.detail;this.preview&&(this.preview={...this.preview,minute:s.minute,x:s.x,width:s.width}),this.previewTimer=window.setTimeout(()=>{const{key:e,atIso:i}=ns(this.cameraId,y(this.date,s.minute,this.tz));this.preview||(this.preview={minute:s.minute,x:s.x,width:s.width,frame:this.frames.state}),this.frames.want(e,Tt(this.cameraId,i))},fs)},this.onTlHoverEnd=()=>{window.clearTimeout(this.previewTimer),this.frames.clear(),this.preview=null},this.monthLoaderFor="",this.monthLoaderFn=null}connectedCallback(){super.connectedCallback(),this.stopDisplay=$t(()=>this.requestUpdate()),P()&&(this.init(),this.ticker=window.setInterval(()=>this.tick(),500))}disconnectedCallback(){super.disconnectedCallback(),this.diagObs?.disconnect(),this.diagObs=void 0,this.diagRow=null,this.stopDisplay?.(),window.clearInterval(this.ticker),window.clearTimeout(this.previewTimer),this.frames.dispose(),this.cameraPicks.cancel(),this.datePicks.cancel(),this.endSession()}measureDiagRow(){const t=this.shadowRoot?.querySelector("[data-playback-diagnostics]")??null;t!==this.diagRow&&(this.diagObs?.disconnect(),this.diagRow=t,t&&typeof ResizeObserver<"u"&&(this.diagObs??=new ResizeObserver(()=>this.applyDiagRow()),this.diagObs.observe(t))),this.applyDiagRow()}applyDiagRow(){const t=this.diagRow,s=t?.isConnected?t.getBoundingClientRect().height:0,e=s>0&&t?.parentElement&&parseFloat(getComputedStyle(t.parentElement).rowGap)||0,i=s>0?`${Math.ceil(s+e)}px`:"";this.style.getPropertyValue("--pb-diag-h")!==i&&(i?this.style.setProperty("--pb-diag-h",i):this.style.removeProperty("--pb-diag-h"))}updated(t){this.measureDiagRow(),P()&&t.has("cameraId")&&t.get("cameraId")!==void 0&&this.cams&&this.cameraId!==this.appliedCamera&&this.selectCamera(this.cameraId,!0)}get members(){return[this.cameraId,...this.extra.filter(t=>t!==this.cameraId)]}get groupMode(){return this.extra.filter(t=>t!==this.cameraId).length>0}get masterSession(){return this.groupMode?this.group?.sessions.find(t=>t.camera_id===this.cameraId)??this.group?.sessions[0]??null:this.session}get live(){const t=this.masterSession;return!!t&&!k.includes(t.state)&&(this.groupMode?!!this.group:!0)}async init(){try{const[t,s]=await Promise.all([kt(),xt()]);this.tz=t["time.zone"]??"Asia/Jerusalem",this.cams=s.cameras.filter(o=>o.enabled&&o.recorder_enabled!==!1&&!o.standalone),this.crossSync=String(t["playback.cross_recorder_sync"]??"false")==="true",this.stall=new rt(at(t));const e=this.cams.find(o=>o.id===this.cameraId)??this.cams[0],i=this.at?new Date(this.at):null,r=!!i&&!Number.isNaN(i.getTime());if(this.date=D(r?i:new Date,this.tz),e)if(this.cameraId=e.id,this.appliedCamera=e.id,this.extraParam&&(this.extra=U(this.extraParam,e.id,this.cams.map(o=>o.id))),await this.loadRecordings(),r)this.placeCursor(i),await this.startAt(i);else{const o=this.rec?.segments.at(-1);this.cursor=o?this.insideLast(o):Math.max(0,$(new Date,this.tz)-5)}}catch(t){this.error=z(t)}}async selectCamera(t,s=!1){const e=this.cameraPicks.begin();!t||!s&&t===this.cameraId||(this.clearStall(),await this.endSession(),e()&&(this.frames.dispose(),this.cameraId=t,this.appliedCamera=t,this.extra=this.extra.filter(i=>i!==t),this.error="",this.notice="",await this.loadRecordings()))}get monthLoader(){if(!this.cameraId)return null;if(this.monthLoaderFor!==this.cameraId||!this.monthLoaderFn){const t=this.cameraId;this.monthLoaderFor=t,this.monthLoaderFn=async s=>{try{const e=await It(t,s);return{days:e.days,coverage:e.coverage}}catch(e){throw new Error(z(e))}}}return this.monthLoaderFn}async setDate(t){const s=this.datePicks.begin();if(!t||t===this.date||(this.clearStall(),await this.endSession(),!s())||(this.date=t,this.position=null,await this.loadRecordings(),!s()))return;const e=this.rec?.segments.at(-1);this.cursor=e?this.insideLast(e):540}insideLast(t){const s=$(new Date(t.start_at),this.tz),e=$(new Date(t.end_at),this.tz);return Math.max(0,s,e-5)}followDay(t){const s=cs(this.date,t,this.tz);s&&(this.date=s,this.loadRecordings())}async retryDayEvents(){const t=this.cameraId,s=this.date;this.dayEventsBusy=!0;const e=await st(t,s).catch(()=>null);this.dayEventsBusy=!1,!(!e||t!==this.cameraId||s!==this.date)&&(this.dayEvents=e.events,this.dayEventsUnread=!1)}async loadRecordings(){if(!this.cameraId||!this.date)return;const t=this.recReads.begin();this.loadingRec=!0,this.rec=null;try{const[s,e,i]=await Promise.all([Rt(this.cameraId,this.date).then(r=>({ok:!0,r}),r=>({ok:!1,e:r})),st(this.cameraId,this.date).catch(()=>null),Y(this.cameraId,this.date).catch(r=>nt(r))]);if(!t())return;if(this.dayEvents=e?.events??[],this.dayEventsUnread=!e,this.bookmarks=typeof i=="string"?[]:i.bookmarks,this.bookmarksUnread=typeof i=="string"?i:"",this.activeBookmark=null,!s.ok)throw s.e;this.rec=s.r,this.error=""}catch(s){if(!t())return;this.error=z(s)}finally{t()&&(this.loadingRec=!1)}}get markers(){const{dayEvents:t,tz:s}=this;return this.memo.get("markers",[t,s],()=>t.map(e=>({minute:$(new Date(e.occurred_at),s),kind:Wt(e.type),label:`${Yt[e.type]??e.type}${e.confidence==="inferred"?` ${a("(מהקלטה)")}`:""}${e.count>1?` ×${e.count}`:""}`})))}get bookmarkMarkers(){const{bookmarks:t,tz:s}=this;return this.memo.get("bookmarks",[t,s],()=>t.map(e=>({id:e.id,minute:$(new Date(e.from_at),s),endMinute:$(new Date(e.to_at),s),label:`${a("תיק „{title}”",{title:e.case_title})}${e.note?` · ${e.note}`:""} · ${W[e.preservation]}`,preservation:e.preservation})))}async loadBookmarks(){const t=this.cameraId,s=this.date;if(!t||!s)return;this.bookmarksBusy=!0;const e=await Y(t,s).catch(i=>nt(i));this.bookmarksBusy=!1,!(t!==this.cameraId||s!==this.date)&&(this.bookmarksUnread=typeof e=="string"?e:"",typeof e!="string"?this.bookmarks=e.bookmarks:e==="refused"&&(this.bookmarks=[]))}bookmarkAt(t){!this.cameraId||!j()||(this.casePick={kind:"clip",camera_id:this.cameraId,...J(y(this.date,t,this.tz),10,20),note:a("סימנייה")})}get segmentsMin(){const{rec:t,tz:s}=this;return this.memo.get("segments",[t,s],()=>t?t.segments.flatMap(e=>Ct(new Date(e.start_at),new Date(e.end_at),s).map(([i,r])=>({startMin:i,endMin:r,kind:e.kind==="continuous"?"continuous":"motion"}))):[])}inRecording(t){return this.segmentsMin.some(s=>t>=s.startMin&&t<=s.endMin)}get limitMinute(){return this.date===D(new Date,this.tz)?$(new Date,this.tz):1440}cameraName(t){return this.cams?.find(s=>s.id===t)?.name??t}async startAt(t,s={}){if(!this.cameraId||this.busy)return"skipped";const e=!!(this.session||this.group);s.auto||this.clearStall(),this.busy=!0,this.error="",this.notice="",this.clockNote="",this.scrubbing=!1;try{const i=A(t);if(this.groupMode){const r=performance.now(),o=this.group&&this.group.sessions.some(n=>!k.includes(n.state))?await Ot(this.group.id,i):await Nt(this.members,i);this.group=o;for(const n of o.sessions)this.seekSentAt[n.camera_id]=r,delete this.firstPlayAt[n.camera_id];this.session=null,this.position=new Date(o.requested_at),this.clockNote=o.sessions.find(n=>n.clock_change_note)?.clock_change_note??"";const h=Object.keys(o.missing);h.length&&(this.notice=a("ללא הקלטה בזמן הזה: {cameras}",{cameras:h.map(n=>this.cameraName(n)).join(", ")}))}else{const r=this.session&&!k.includes(this.session.state)?await X(this.session.id,i):await Ft(this.cameraId,i);this.session=r,this.group=null,this.position=new Date(r.requested_at),r.moved_to_next_segment&&(this.notice=a("אין הקלטה בזמן שנבחר; הניגון התחיל בקטע הבא ({time}).",{time:this.fmt(new Date(r.requested_at))})),this.clockNote=r.clock_change_note??""}return this.followDay(this.position),this.placeCursor(this.position),this.paused=!1,this.tileStatus={},this.drifts={},this.resetClock(),this.isConnected?"ok":(await this.endSession(),"skipped")}catch(i){if(i instanceof C&&i.body.code==="no_recording")return this.notice=a("אין הקלטה בזמן הזה ובשש השעות שאחריו: פער בכיסוי, לא מדלגים ל־Live."),this.position=t,"no_recording";if(i instanceof C&&(i.body.code==="seek_rate"||i.body.code==="seek_busy")){this.notice=i.body.user_message||a("יותר מדי קפיצות בזמן; המתן מעט ונסה שוב.");const r=this.currentInstant();return r&&this.placeCursor(r),"error"}else{if(i instanceof C&&Lt(i.body.code,e,!!s.retried))return this.session=null,this.group=null,this.busy=!1,this.startAt(t,{...s,retried:!0});s.auto||(this.error=z(i))}return"error"}finally{this.busy=!1}}clearStall(){this.stall.reset(performance.now()),this.stallPhase="ok",this.stoppedAt=null}watchStall(){if(this.stallPhase==="gave_up")return;const t=this.groupMode?this.group?.sessions??[]:this.session?[this.session]:[],s=new Set(t.filter(o=>!k.includes(o.state)).map(o=>o.camera_id)),e=this.players().filter(o=>s.has(o.dataset.camera??"")).map(o=>({key:o.dataset.camera??"",mediaTime:o.mediaTime,playing:o.status==="playing"})),i=s.size>0&&!this.paused&&!this.scrubbing,r=this.stall.step(performance.now(),e,{expect:i,canAct:!this.busy});if(this.stall.phase==="gave_up"){this.giveUp();return}this.stallPhase=this.stall.phase,r==="resume"&&this.autoResume()}async autoResume(){const t=this.currentInstant()??this.position;if(!t){this.stall.attemptFailed(performance.now());return}let s=t;const e=this.masterSession?new Date(this.masterSession.playback_end_at).getTime():NaN;Number.isFinite(e)&&e-t.getTime()<3e3&&(s=new Date(e+1e3));const i=await this.startAt(s,{auto:!0});this.stallPhase==="ok"&&this.stall.phase==="ok"||(i==="ok"?this.stall.attemptSent(performance.now()):i==="no_recording"?this.clearStall():this.stall.attemptFailed(performance.now()),this.stall.phase==="gave_up"?this.giveUp():this.stallPhase=this.stall.phase)}async giveUp(){this.stallPhase!=="gave_up"&&(this.stoppedAt=this.currentInstant()??this.position,this.stallPhase="gave_up",await this.endSession())}async retryStalled(){const t=this.stoppedAt??this.position??y(this.date,this.cursor,this.tz,this.fold);await this.startAt(t)}onTileLost(t,s){if(!(s.status==="error"&&s.code!==void 0&&ms.includes(s.code))){if(s.status==="ended"){const e=this.groupMode?this.group?.sessions.find(o=>o.camera_id===t):this.session,i=this.players().find(o=>o.dataset.camera===t);if(!e||!i)return;const r=new Date(e.requested_at).getTime()+i.mediaTime*1e3;if(new Date(e.playback_end_at).getTime()-r<5e3)return}this.stall.lost()}}async endSession(){this.seeker.cancel();const t=this.session,s=this.group;this.session=null,this.group=null,this.tileStatus={},this.drifts={},this.resetClock(),this.stall.reset(performance.now());try{s?await qt(s.id):t&&!k.includes(t.state)&&await Bt(t.id)}catch{}}async applyExtra(t){const s=U(t.join(","),this.cameraId,this.cams?.map(i=>i.id)??[]);if(s.join(",")===this.extra.join(","))return;const e=this.currentInstant();this.extra=s,await this.endSession(),e&&await this.startAt(e)}compareItems(){const t=this.cameraId?[this.cameraId]:[];return(this.cams??[]).filter(s=>s.id!==this.cameraId).map(s=>{const e=!this.extra.includes(s.id)&&!Et(t,this.cams??[],s.id,this.crossSync);return{id:s.id,label:K(s),icon:"camera",disabled:e,note:e?a("מקליט אחר"):void 0}})}renderCompareChips(){const t=this.extra.length>=3;return l`<span>${a("השוואה (עד 4):")}</span>${this.compareItems().map(s=>{const e=this.extra.includes(s.id),i=s.note??(!e&&t?St(3,1):"");return l`<sw-chip data-compare-chip=${s.id} ?selected=${e} ?disabled=${!e&&(s.disabled||t)} title=${i||g} @click=${()=>void this.applyExtra(zt(this.extra,s.id,3).ids)}>${s.label}</sw-chip>`})}`}players(){return Array.from(this.renderRoot.querySelectorAll("sw-live-player"))}masterPlayer(){const t=this.players();return t.find(s=>s.dataset.camera===this.cameraId)??t[0]}currentInstant(){const t=this.masterSession;if(!t)return this.position;if(this.groupMode&&this.clock)return new Date(this.clockNow());const s=new Date(t.requested_at).getTime();return new Date(s+(this.masterPlayer()?.mediaTime??0)*1e3)}tick(){if(this.watchStall(),!this.masterSession||this.paused||this.scrubbing)return;if(this.groupMode&&this.group){this.tickGroup();return}const s=this.masterPlayer();if(!s||s.status!=="playing")return;const e=this.currentInstant();e&&(this.position=e,this.followDay(e),this.placeCursor(e),s.stale&&s.bufferAhead<.4&&!this.busy&&this.startAt(e))}resetClock(){this.clock=null,this.clockPausedAt=0,this.barrier=this.groupMode?"waiting":"none",this.driftSamples={},this.lateSince={},this.resyncAt={},this.resyncs={},this.nudges={};for(const t of this.players())t.rate=1;this.groupMode&&(this.speed=1),this.syncStats=null,this.groupStartedAt=performance.now(),this.lastReport=0}clockNow(){const t=this.clock;return t.baseMs+((this.paused&&this.clockPausedAt?this.clockPausedAt:performance.now())-t.startedAt)}tickGroup(){const t=this.group,s=performance.now(),e=this.players().map(n=>{const u=n.dataset.camera??"",m=t.sessions.find(w=>w.camera_id===u);return{cid:u,p:n,sess:m,at:m?new Date(m.requested_at).getTime()+n.mediaTime*1e3:NaN}}).filter(n=>n.sess&&!k.includes(n.sess.state)),i=e.filter(n=>n.p.status==="playing");if(!this.clock){const n=e.length>0&&i.length===e.length,u=s-this.groupStartedAt>12e3&&i.length>0;if(!n&&!u){this.barrier="waiting";return}const m=i.find(w=>w.cid===this.cameraId)??i[0];this.clock={baseMs:m.at,startedAt:s},this.barrier="passed",this.driftSamples={},this.lateSince={}}let r=this.clockNow();if(i.length>=3){const n=i.map(u=>u.at).sort((u,m)=>u-m);r=n[Math.floor(n.length/2)]}else i.length&&(r=(i.find(n=>n.cid===this.cameraId)??i[0]).at);this.clock={baseMs:r,startedAt:s};const o=new Date(r);this.position=o,this.followDay(o),this.placeCursor(o);const h={};for(const n of e){if(n.p.status!=="playing"){h[n.cid]=NaN,this.lateSince[n.cid]||(this.lateSince[n.cid]=s);continue}delete this.lateSince[n.cid];const u=(n.at-r)/1e3;h[n.cid]=u;const m=this.driftSamples[n.cid]??=[];if(m.push(u),m.length>40&&m.shift(),m.length>=2&&Math.abs(u)>.25&&Math.abs(u)<=3){const w=u<0?Math.abs(u)>1?1.15:1.05:Math.abs(u)>1?.85:.95;n.p.rate!==w&&(this.nudges[n.cid]=(this.nudges[n.cid]??0)+1),n.p.rate=w}else(Math.abs(u)<=.25||Math.abs(u)>3)&&(n.p.rate=1);n.cid!==this.cameraId&&m.length>=4&&m.slice(-4).every(w=>Math.abs(w)>3)&&(this.resyncs[n.cid]??0)<2&&s-(this.resyncAt[n.cid]??0)>2e4&&this.resyncMember(n.cid,r)}this.drifts=h,this.syncStats=this.computeSync(e.map(n=>n.cid),s),s-this.lastReport>5e3&&this.syncStats.samples>=4&&(this.lastReport=s,Ut(t.id,this.syncStats).catch(()=>{}))}computeSync(t,s){const e={};let i=null,r=0;for(const u of t){const m=this.driftSamples[u]??[],w=m.length?ws(m):null,gt=this.lateSince[u]?s-this.lateSince[u]>8e3:!1;e[u]={p95:w,samples:m.length,last:m.length?m[m.length-1]:null,resyncs:this.resyncs[u]??0,state:gt?"late":m.length?"measured":"waiting",latency_ms:this.startLatency[u]??null,nudges:this.nudges[u]??0},r+=m.length,w!==null&&(i=i===null?w:Math.max(i,w))}const o=Object.keys(this.group?.missing??{}),h=Object.values(e).some(u=>u.state==="late"),n=this.barrier!=="passed"||i===null?"waiting":i<=.5?"synced":i<=2?"slight":"out_of_sync";return{p95:i,quality:n,samples:r,partial:o.length>0||h,missing:o,members:e}}async resyncMember(t,s){const e=this.group,i=e?.sessions.find(o=>o.camera_id===t);if(!e||!i||k.includes(i.state))return;this.resyncAt[t]=performance.now(),this.resyncs[t]=(this.resyncs[t]??0)+1,this.stall.disarm(t,performance.now()),this.driftSamples[t]=[];const r=Math.min(this.startLatency[t]??4e3,15e3);try{const o=await X(i.id,A(s+r));this.group===e&&(this.group={...e,sessions:e.sessions.map(h=>h.id===o.id?o:h)}),this.seekSentAt[t]=performance.now(),delete this.firstPlayAt[t]}catch{}}syncLabel(){const t=this.syncStats;if(this.barrier==="waiting"||!t||t.quality==="waiting")return a("סנכרון: ממתין לחסם הפתיחה");const s=t.p95===null?"—":a("{n} ש׳",{n:t.p95.toFixed(2)}),e={synced:a("מסונכרן"),slight:a("סטייה קלה"),out_of_sync:a("לא מסונכרן"),waiting:""}[t.quality];return`${a("סנכרון: {quality}",{quality:e})} · p95 ${s}${t.partial?` · ${a("חלקי")}`:""}`}placeCursor(t){this.cursor=$(t,this.tz),this.fold=jt(t,this.tz)}renderFold(){const t=Gt(this.date,this.cursor,this.tz,this.fold);if(!t)return g;const s=e=>{e!==this.fold&&(this.fold=e,this.position=y(this.date,this.cursor,this.tz,e),(this.session||this.group)&&this.seeker.request(this.position))};return l`<span class="dst" role="group" data-repeated-hour data-fold-now=${t.fold} aria-label=${a("השעה הזו חוזרת היום (מעבר לשעון חורף)")}>
      <span>${a("השעה חוזרת היום:")}</span>
      ${t.options.map(e=>l`<sw-chip data-fold=${e.fold} ?selected=${t.fold===e.fold} @click=${()=>s(e.fold)}>${e.fold===0?a("ראשונה"):a("שנייה")} · <span class="ltr">${e.offset}</span></sw-chip>`)}
    </span>`}async onSeek(t){const s=t.detail.minute,e=Q(this.date,s,this.tz,this.fold),i=y(this.date,s,this.tz,e);if(i.getTime()>Date.now()){this.notice=a("לא ניתן לנגן זמן עתידי."),this.scrubbing=!1;return}this.cursor=s,this.fold=e,t.detail.alt&&this.bookmarkAt(s),this.seeker.request(i)}onScrub(t){this.scrubbing=!0,this.cursor=t.detail.minute,this.fold=Q(this.date,t.detail.minute,this.tz,this.fold),this.position=y(this.date,t.detail.minute,this.tz,this.fold)}async nudge(t){const s=this.currentInstant();s&&this.seeker.request(new Date(s.getTime()+t*1e3))}setSpeed(t){if(this.groupMode||t>1)return;this.speed=t;const s=this.masterPlayer();s&&(s.rate=t)}stepFrame(t){const s=this.masterPlayer(),e=this.cams?.find(o=>o.id===this.cameraId),i=e?.stream?.fps&&e.stream.fps>0?e.stream.fps:25;if(!s)return;if(!s.stepFrame(t,i)){this.notice=a("הפריים המבוקש מחוץ למאגר שכבר הגיע מהמקליט — השתמש בקפיצה של 10 שניות או בציר הזמן.");return}this.notice="";const r=this.currentInstant();r&&(this.position=r,this.followDay(r),this.placeCursor(r))}togglePause(){const t=this.players();if(t.length){if(this.paused){const s=this.masterPlayer();if(!this.groupMode&&s?.stale&&this.position){this.startAt(this.position);return}t.forEach(e=>e.resume()),this.clock&&this.clockPausedAt&&(this.clock={...this.clock,startedAt:this.clock.startedAt+(performance.now()-this.clockPausedAt)}),this.clockPausedAt=0}else t.forEach(s=>s.pause()),this.clockPausedAt=performance.now();this.paused=!this.paused}}onTilePlayer(t,s){if(this.tileStatus={...this.tileStatus,[t]:s.detail.status},s.detail.status==="playing"&&this.seekSentAt[t]&&!this.firstPlayAt[t]&&(this.firstPlayAt[t]=performance.now(),this.startLatency[t]=this.firstPlayAt[t]-this.seekSentAt[t]),(s.detail.status==="error"||s.detail.status==="ended")&&this.onTileLost(t,s.detail),t===this.cameraId){if(this.masterSession&&s.detail.status==="playing"&&(this.session&&(this.session={...this.session,state:"playing"}),!this.groupMode&&this.speed!==1)){const e=this.masterPlayer();e&&e.rate!==this.speed&&(e.rate=this.speed)}if(s.detail.status==="ended"){const e=this.currentInstant(),i=this.masterSession;e&&i&&new Date(i.playback_end_at).getTime()-e.getTime()<5e3&&this.startAt(new Date(new Date(i.playback_end_at).getTime()+1e3))}}}fmt(t){return Mt(t,{timeZone:this.tz,seconds:!0})}openExport(){const t=Math.floor(this.cursor*60)/60;this.exportFrom=_(Math.max(0,t-1)),this.exportTo=_(Math.min(this.limitMinute,t+1)),this.estimate=null,this.exportJob=null,this.exportError="",this.exportOpen=!0}exportRange(){const t=y(this.date,q(this.exportFrom),this.tz),s=y(this.date,q(this.exportTo),this.tz);return s.getTime()<=t.getTime()?(this.exportError=a("זמן הסיום חייב להיות אחרי ההתחלה."),null):[A(t),A(s)]}async runEstimate(){const t=this.exportRange();if(t){this.exportBusy=!0,this.exportError="";try{this.estimate=await tt(this.cameraId,t[0],t[1])}catch(s){this.exportError=z(s)}finally{this.exportBusy=!1}}}async runExport(){const t=this.exportRange();if(t){this.exportBusy=!0,this.exportError="";try{const s=this.estimate??await tt(this.cameraId,t[0],t[1]);if(this.estimate=s,!s.files){this.exportError=a("אין קבצים מוקלטים בטווח שנבחר.");return}this.exportJob=await Kt(this.cameraId,t[0],t[1])}catch(s){this.exportError=z(s)}finally{this.exportBusy=!1}}}renderExportDialog(){const t=this.estimate,s=this.exportJob;return l`<sw-dialog ?open=${this.exportOpen} heading=${a("ייצוא קטע")} subheading=${`${this.cameraName(this.cameraId)} · ${this.date} · ${this.tz}`} @close=${()=>this.exportOpen=!1}>
      <div class="dlg">
        ${s?l`<div class="est"><strong>${a("עבודת הייצוא נוצרה")}</strong><span>${a("{n} קבצים",{n:s.files.length})} · ${a("משוער {size}",{size:F(s.estimate_bytes)})} · ${a("מצב: {state}",{state:s.state})}</span><span>${a('המקליט עדיין מכין את הקובץ; "מעקב והורדה" למטה עובר למסך שבו כפתור ההורדה יופיע ברגע שהוא מוכן.')}</span></div>`:l`
              <div class="row">
                <sw-field label=${a("מ־")}><input type="time" lang=${T()} step="1" data-ltr .value=${this.exportFrom} @change=${e=>{this.exportFrom=e.target.value,this.estimate=null}} /></sw-field>
                <sw-field label=${a("עד")}><input type="time" lang=${T()} step="1" data-ltr .value=${this.exportTo} @change=${e=>{this.exportTo=e.target.value,this.estimate=null}} /></sw-field>
              </div>
              ${t?l`<div class="est">
                    <span>${a("{n} קבצי מקליט בטווח",{n:t.files})} · ${a("נפח משוער {size} (מקסימום {max})",{size:F(t.estimate_bytes),max:F(t.max_bytes)})} · ${L(t).label}</span>
                    ${L(t).reason?l`<span class="warn" data-export-coverage-reason=${t.coverage_reason??""}>${L(t).reason}</span>`:g}
                    ${t.first_file_at?l`<span class="ltr">${this.fmt(new Date(t.first_file_at))} → ${this.fmt(new Date(t.last_file_end_at??t.first_file_at))}</span>`:g}
                    <span>${t.note}</span>
                    ${t.ffmpeg?g:l`<span class="warn">${a("ffmpeg לא זמין בשרת: הקובץ יימסר במיכל המקורי (Hikvision PS) ללא חיתוך.")}</span>`}
                  </div>`:l`<div class="session">${a("הייצוא מוריד את הקבצים המקוריים מהמקליט (לפי קובץ, כך המכשיר תומך) ואז חותך לטווח ב־keyframe. חשב נפח לפני היצירה.")}</div>`}
            `}
        ${this.exportError?l`<div class="err">${this.exportError}</div>`:g}
      </div>
      <div slot="footer" style="display:flex;gap:8px;justify-content:flex-end">
        ${s?l`${I(H)?l`<sw-button variant="primary" icon="download" @click=${()=>N("/investigate/exports")}>${a("מעקב והורדה")}</sw-button>`:g}<sw-button @click=${()=>this.exportOpen=!1}>${a("סגור")}</sw-button>`:l`<sw-button ?disabled=${this.exportBusy} @click=${()=>this.runEstimate()}>${a("חשב נפח")}</sw-button>
              <sw-button variant="primary" icon="download" ?disabled=${this.exportBusy} @click=${()=>this.runExport()}>${a("צור ייצוא")}</sw-button>
              <sw-button variant="ghost" @click=${()=>this.exportOpen=!1}>${a("ביטול")}</sw-button>`}
      </div>
    </sw-dialog>`}renderStage(t){const s=this.live,e=!s&&!this.inRecording(this.cursor);if(this.groupMode){const r=this.members;return l`<div class="grid ${r.length===1?"one":r.length>2?"rows2":""}" data-pb-grid=${r.length}>
        ${r.map(o=>{const h=this.group?.sessions.find(w=>w.camera_id===o),n=this.group?.missing[o],u=this.drifts[o],m=this.tileStatus[o];return l`<div class="tile ${o===this.cameraId?"master":""}">
            ${h&&!k.includes(h.state)?l`<sw-live-player data-camera=${o} .wsUrl=${Z(h)} mode="mse" .retry=${!1} recorded compact @player-status=${w=>this.onTilePlayer(o,w)}></sw-live-player>`:this.stallPhase==="gave_up"?g:l`<div class="center"><div><sw-icon name="offline" size=${20}></sw-icon><span>${n==="gap"||n==="no_recording"?a("אין הקלטה בזמן הזה"):n==="playback_quota"?a("מכסת הניגון מלאה"):this.busy?a("מכין…"):this.group?a("לא זמין"):a("לחץ על ציר הזמן")}</span></div></div>`}
            <span class="name" data-tile=${o} data-tile-state=${this.syncStats?.members[o]?.state??""}>${this.cameraName(o)}${o===this.cameraId?l` · ${a("מוביל")}`:g}${h&&m==="playing"&&Number.isFinite(u)?l`<span class="drift ${Math.abs(u)>2?"bad":""}" title=${a("סטייה מהשעון־אב, נמדדת מהפריים המוצג")}>${u>=0?"+":""}${u.toFixed(1)}s</span>`:g}${this.syncStats?.members[o]?.state==="late"?l`<span class="drift bad">${a("מאחרת")}</span>`:g}${(this.syncStats?.members[o]?.resyncs??0)>0?l`<span class="drift">${a("סונכרן מחדש ×{n}",{n:this.syncStats.members[o].resyncs})}</span>`:g}</span>
          </div>`})}
      </div>`}const i=this.session;return l`<div class="video ${e?"gap":""}">
      ${s&&i?l`<sw-live-player data-camera=${t.id} .wsUrl=${Z(i)} mode="mse" .retry=${!1} recorded @player-status=${r=>this.onTilePlayer(t.id,r)}></sw-live-player>`:this.stallPhase==="gave_up"?g:e?l`<div class="center"><div><sw-icon name="offline" size=${32}></sw-icon><span>${this.notice||a("אין הקלטה בזמן הזה: פער בכיסוי, לא מדלגים ל־Live")}</span></div></div>`:l`<div class="center"><div><sw-icon name="play" size=${32}></sw-icon><span>${this.busy?a("מכין ניגון…"):a("לחץ על ציר הזמן (או על נגן) כדי להתחיל מהזמן שנבחר")}</span>${this.busy?g:l`<sw-button variant="primary" size="sm" icon="play" @click=${()=>this.startAt(y(this.date,this.cursor,this.tz,this.fold))}>${a("נגן מ־{time}",{time:_(this.cursor)})}</sw-button>`}</div></div>`}
      <div class="tag"><sw-badge kind=${s?"recorded":"unknown"} ?onImage=${!!s}></sw-badge><span class="nm">${t.name}</span></div>
    </div>`}renderStall(){return this.stallPhase==="ok"?g:this.stallPhase==="gave_up"?l`<div class="stall" data-stall="gave_up" role="status"><div class="box"><span>${a("הניגון נעצר")}</span><sw-button variant="primary" size="sm" icon="refresh" data-stall-retry ?disabled=${this.busy} @click=${()=>this.retryStalled()}>${a("נסה שוב")}</sw-button></div></div>`:l`<div class="stall" data-stall=${this.stallPhase} role="status"><div class="box"><span class="spin" aria-hidden="true"></span><span>${a("מתחבר מחדש")}</span></div></div>`}renderApi(){if(this.error&&!this.cams)return l`<sw-state-panel state="error" hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>this.init()}></sw-state-panel>`;if(!this.cams)return l`<sw-state-panel state="loading"></sw-state-panel>`;if(!this.cams.length)return l`<sw-state-panel icon="history" state="empty" heading=${a("אין מצלמות")} hint=${a("סנכרן מצלמות מהמקליט או בקש הרשאת ניגון.")}></sw-state-panel>`;const t=this.cams.find(n=>n.id===this.cameraId)??this.cams[0],s=this.masterSession,e=this.live,i=s?.time_precision??"unknown",r=this.position??y(this.date,this.cursor,this.tz,this.fold),o=this.tileStatus[this.cameraId]??"",h=this.masterPlayer()?.transport==="mse";return l`
      <div class="filters">
        ${this.rec?l`<sw-chip icon="history">${a("{n} מקטעים",{n:this.rec.segments.length})} · ${a("{n} קבצים",{n:this.rec.matches})}</sw-chip>`:g}
        ${this.dayEvents.length?l`<sw-chip icon="bell" @click=${()=>I("#/investigate/events")&&N("/investigate/events",{camera:this.cameraId,date:this.date})}>${a("{n} אירועים",{n:this.dayEvents.length})}${this.dayEvents.every(n=>n.confidence==="inferred")?` ${a("(מהקלטות)")}`:""}</sw-chip>`:g}
        ${this.dayEventsUnread?l`<span class="warn" role="status" data-load-failed>${a("האירועים לא נטענו")}</span><sw-button size="sm" data-events-again ?disabled=${this.dayEventsBusy} @click=${()=>void this.retryDayEvents()}>${a("לנסות שוב")}</sw-button>`:g}
        ${this.bookmarks.length?l`<sw-chip icon="case" data-bookmarks-count title=${a("סימניות מתיקי חקירה על ציר הזמן · Alt+לחיצה על הציר מוסיפה סימנייה")}>${a("{n} סימניות",{n:this.bookmarks.length})}</sw-chip>`:this.bookmarksUnread?g:l`<span class="session" data-bookmarks-hint>${a('אין עדיין סימניות · "הוסף לתיק" מסמן את הרגע הנוכחי, או Alt+לחיצה על הציר מסמנת נקודה אחרת')}</span>`}
        ${this.bookmarksUnread==="failed"?l`<span class="warn" role="status" data-load-failed data-bookmarks-unread>${a("הסימניות לא נטענו")}</span><sw-button size="sm" data-bookmarks-again ?disabled=${this.bookmarksBusy} @click=${()=>void this.loadBookmarks()}>${a("לנסות שוב")}</sw-button>`:g}
        ${this.activeBookmark?l`<sw-chip selected icon="case" data-bookmark-active @click=${()=>I("#/investigate/cases")&&N(`/investigate/cases/${this.activeBookmark.case_id}`)}>${a("תיק „{title}”",{title:this.activeBookmark.case_title})}${this.activeBookmark.note?` · ${this.activeBookmark.note}`:""} · ${W[this.activeBookmark.preservation]} · ${a("פתח")}</sw-chip>`:g}
        ${this.rec?.coverage==="partial"?l`<span class="warn">${a("כיסוי חלקי:")} ${this.rec.note}</span>`:g}
        ${this.loadingRec?l`<span class="session">${a("מחפש הקלטות…")}</span>`:g}
        ${this.notice?l`<span class="warn">${this.notice}</span>`:g}
        ${this.clockNote?l`<span class="warn" role="status" data-clock-change-note>${this.clockNote}</span>`:g}
        ${this.renderFold()}
        ${this.error?l`<span class="err">${this.error}</span>`:g}
        <span class="grow"></span>
        ${j()?l`<sw-button size="sm" icon="case" data-add-to-case title=${a("סימנייה בנקודה הנוכחית · Alt+לחיצה על הציר מסמנת נקודה אחרת")} ?disabled=${!this.cameraId} @click=${()=>this.casePick={kind:"clip",camera_id:this.cameraId,...J(ft(this.position,this.date,this.cursor,this.tz))}}>${a("הוסף לתיק")}</sw-button>`:g}
        ${I(H)?l`<sw-button size="sm" icon="download" data-export ?disabled=${!this.rec?.segments.length} @click=${()=>this.openExport()}>${a("ייצוא")}</sw-button>`:g}
        <a href="#/explore/floors/f0"><sw-button size="sm" icon="map">${a("במפה")}</sw-button></a>
      </div>
      <div class="compare" data-compare data-picker=${this.tabsMode.ddPicker}>
        ${this.tabsMode.ddPicker==="chips"?this.renderCompareChips():l`<sw-dropdown multiple camera-picker data-compare-pick label=${a("השוואה")} icon="grid" placeholder=${a("השוואה (עד 4)")} max="3" count-base="1" dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
              .items=${this.compareItems()} .values=${this.extra} @change=${n=>void this.applyExtra(n.detail.ids??[])}></sw-dropdown>`}
      </div>
      <div class="stage" data-stall-phase=${this.stallPhase} data-stall-attempts=${this.stall.attempts} data-stall-resumes=${this.stall.resumes}>
        ${this.renderStage(t)}
        ${this.renderStall()}
        <span class="stamp">${ds(r,this.date,this.cursor,this.tz)} ${this.fmt(r)} · ${{verified:a("מאומת"),keyframe_limited:a("דיוק לפי keyframe"),estimated:a("משוער"),unknown:"—"}[i]}${!this.groupMode&&this.speed!==1?l` · <span data-speed-active=${this.speed}>${a("{n}× הילוך איטי",{n:this.speed})}</span>`:g}${this.paused&&!this.groupMode?l` · <span data-paused>${a("מושהה · צעד־פריים")}</span>`:g}${this.groupMode?l` · <span data-sync-quality=${this.syncStats?.quality??"waiting"} data-sync-p95=${this.syncStats?.p95??""} data-sync-samples=${this.syncStats?.samples??0}>${this.syncLabel()}</span>`:""}</span>
        <div class="bar"><div class="inner">
          <sw-button variant="ghost" size="sm" iconOnly icon=${this.paused?"play":"pause"} label=${this.paused?a("המשך"):a("השהה")} data-pause ?disabled=${!e||o!=="playing"} @click=${()=>this.togglePause()}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="back10" label=${a("10 שניות אחורה")} ?disabled=${!e||this.busy} @click=${()=>this.nudge(-10)}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="forward10" label=${a("10 שניות קדימה")} ?disabled=${!e||this.busy} @click=${()=>this.nudge(10)}></sw-button>
          <span class="sep"></span>
          ${[.25,.5,1,2,4].map(n=>{const u=(s?.capabilities.supported_speeds??[1]).includes(n),m=n===1||!this.groupMode&&u&&(n>1||h),w=m?n<1?a("הילוך איטי: המאגר מתמלא בזמן אמת ונצרך לאט יותר — זמן המקור נשאר מדויק"):"":this.groupMode?a("בסנכרון רב־מצלמות נתמך רק 1×"):n>1?a("לא נתמך במסלול הזה: הזרם מגיע מהמקליט בזמן אמת; מהירות מוגברת דורשת מקור ששולח מהר מזמן אמת"):a("הילוך איטי זמין רק בנתיב MSE");return l`<button class="q ${this.speed===n?"on":""}" data-speed=${n} ?disabled=${!m} title=${w} @click=${()=>this.setSpeed(n)}>${n}×</button>`})}
          <span class="sep"></span>
          <button class="q" data-frame-step="-1" ?disabled=${!e||this.groupMode||!this.paused} title=${this.groupMode?a("צעד־פריים זמין במצלמה בודדת"):this.paused?a("פריים אחד אחורה (בתוך המאגר)"):a("צעד־פריים זמין בהשהיה")} @click=${()=>this.stepFrame(-1)}>${a("‹ פריים")}</button>
          <button class="q" data-frame-step="1" ?disabled=${!e||this.groupMode||!this.paused} title=${this.groupMode?a("צעד־פריים זמין במצלמה בודדת"):this.paused?a("פריים אחד קדימה (בתוך המאגר)"):a("צעד־פריים זמין בהשהיה")} @click=${()=>this.stepFrame(1)}>${a("פריים ‹")}</button>
          <span class="sep"></span>
          <sw-button variant="ghost" size="sm" iconOnly icon="expand" label=${a("מסך מלא")} ?disabled=${!e} @click=${()=>this.masterPlayer()?.fullscreen()}></sw-button>
        </div></div>
      </div>
      <div class="tlwrap">
        <sw-timeline .segments=${this.segmentsMin} .events=${this.markers} .bookmarks=${this.bookmarkMarkers} .cursor=${this.cursor} .limit=${this.limitMinute} precision=${i} @seek=${this.onSeek} @bookmark-click=${n=>this.activeBookmark=this.bookmarks.find(u=>u.id===n.detail.id)??null} @scrub=${this.onScrub} @hover=${this.onTlHover} @hover-end=${this.onTlHoverEnd}></sw-timeline>
        ${this.preview?l`<div class="tlpreview" data-tl-preview style="left:${Math.max(104,Math.min(this.preview.width-104,this.preview.x))}px">
              ${this.preview.frame.none?l`<div class="none">${a("אין הקלטה בזמן זה")}</div>`:this.preview.frame.url?l`<img src=${this.preview.frame.url} alt="" class=${this.preview.frame.loading?"stale":""} />`:l`<div class="none">${this.preview.frame.loading?a("טוען תמונה…"):a("אין פריים בזמן זה")}</div>`}
              <span>${B(this.preview.minute)}</span>
            </div>`:g}
      </div>
      <sw-case-picker .item=${this.casePick} subheading=${`${this.cams?.find(n=>n.id===this.cameraId)?.name??""} · ${this.date} ${B(this.cursor)}`} @added=${()=>void this.loadBookmarks()} @close=${()=>this.casePick=null}></sw-case-picker>
      ${G("diagnostics")?l`<div class="session" data-playback-diagnostics>
        <span>Session: ${s?`${s.id} · ${a("דור {n}",{n:this.groupMode?this.group?.generation??s.generation:s.generation})} · ${s.state}`:a("אין")}</span>
        <span>${a("נגן:")} ${o||"—"}${this.paused?` ${a("(מושהה)")}`:""}</span>
        <span data-stall-diag>${a("חיבור מחדש:")} ${this.stall.attempts}/${this.stall.options.maxAttempts} · ${a("הצליחו {n}",{n:this.stall.resumes})}</span>
        <span>${a("אזור זמן:")} <span class="ltr">${this.tz}</span></span>
        <span>${a("כיסוי:")} ${this.rec?this.rec.coverage==="complete"?a("מלא"):this.rec.coverage==="partial"?a("חלקי"):a("לא ידוע"):"—"}</span>
        ${s?l`<span>${a("סוף הטווח:")} ${this.fmt(new Date(s.playback_end_at))}</span>`:g}
        ${this.groupMode?l`<span data-sync-method title=${a('סנכרון: שעון־אב אחד לכל האריחים (חסם פתיחה, ואז חציון זמני הפריימים המוצגים; מתחת לשלושה אריחים — המוביל); הסטייה של כל אריח נמדדת מול השעון, p95 על החלון האחרון; אריח מאחר מסונכרן לבד ואינו מזיז את האחרים (best effort, ללא עוגן זמן מאומת); מהירויות שונות מ־1× כבויות; מקור בלי הקלטה בזמן הזה מוצג כ"אין הקלטה", לא כמסונכרן')}>${a("סנכרון: שעון־אב אחד")}</span>`:g}
      </div>`:g}
      ${this.renderExportDialog()}
    `}seekDemo(t){this.cursor=t.detail.minute,this.generation+=1}renderDemo(){const t=M.find(i=>i.id===this.demoCamera)??M[0],s=!V.some(i=>this.cursor>=i.startMin&&this.cursor<=i.endMin),e=Dt.filter(i=>i.minuteOfDay<1440).filter(i=>this.filter==="all"||i.type===this.filter).map(i=>({minute:i.minuteOfDay,kind:i.type,label:i.title}));return l`
      <div class="video ${s?"gap":""}">
        ${s?l`<div class="center"><div><sw-icon name="offline" size=${32}></sw-icon><span>${a("אין הקלטה בזמן הזה: פער בכיסוי, לא מדלגים ל־Live")}</span></div></div>`:l`<sw-scene kind=${Pt[t.id]??"lobby"}></sw-scene><div class="shade"></div><span class="demo">${a("דמו · אין שרת מחובר")}</span>`}
        <div class="tag"><sw-badge kind=${s?"unknown":"recorded"} ?onImage=${!s}></sw-badge><span class="nm">${t.name}</span></div>
        <span class="stamp">2026-09-14 ${R(this.cursor)}:00 · actual: ${s?"—":R(this.cursor)}</span>
        <div class="bar"><div class="inner">
          <sw-button variant="ghost" size="sm" iconOnly icon=${this.playing?"pause":"play"} label=${this.playing?a("השהה"):a("נגן")} @click=${()=>this.playing=!this.playing}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="back10" label=${a("10 שניות אחורה")}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="forward10" label=${a("10 שניות קדימה")}></sw-button>
          <span class="sep"></span>
          ${[1,2,4].map(i=>l`<button class="q ${this.speed===i?"on":""}" @click=${()=>this.speed=i}>${i}×</button>`)}
          <span class="sep"></span>
          <sw-button variant="ghost" size="sm" iconOnly icon="aperture" label=${a("צילום מהקלטה")}></sw-button>
          <button class="q on">1080p</button>
          <sw-button variant="ghost" size="sm" iconOnly icon="expand" label=${a("מסך מלא")}></sw-button>
        </div></div>
      </div>
      <sw-timeline .segments=${V} .events=${e} .cursor=${this.cursor} precision="estimated" @seek=${this.seekDemo}></sw-timeline>
      <div class="filters">
        <sw-chip ?selected=${this.filter==="all"} @click=${()=>this.filter="all"}>${a("הכל")}</sw-chip>
        <sw-chip dot="var(--sw-tl-motion)" ?selected=${this.filter==="motion"} @click=${()=>this.filter="motion"}>${a("תנועה")}</sw-chip>
        <sw-chip dot="var(--sw-tl-person)" ?selected=${this.filter==="person"} @click=${()=>this.filter="person"}>${a("אדם")}</sw-chip>
        <sw-chip dot="var(--sw-tl-vehicle)" ?selected=${this.filter==="vehicle"} @click=${()=>this.filter="vehicle"}>${a("רכב")}</sw-chip>
        <sw-chip dot="var(--sw-tl-door)" ?selected=${this.filter==="door"} @click=${()=>this.filter="door"}>${a("דלת")}</sw-chip>
        <span class="grow"></span>
        <sw-button size="sm" icon="case">${a("הוסף לתיק")}</sw-button>
        <a href="#/investigate/floors/f0/history"><sw-button size="sm" icon="map">${a("במפה בזמן הזה")}</sw-button></a>
      </div>
      ${G("diagnostics")?l`<div class="session" data-playback-diagnostics>
        <span>Session: ${this.playing?"playing":"paused"} · ${this.speed}×</span>
        <span>${a("דור {n}",{n:this.generation})}</span>
        <span>${a("דיוק זמן: משוער")}</span>
        <span>${a("כיסוי:")} ${s?a("פער"):a("מלא")} · ${a("6 מקטעים ביום")}</span>
        <span>WebRTC → MSE</span>
        ${s?g:l`<span>${a("מצלמה:")} ${t.name}</span>`}
      </div>`:g}
    `}render(){const t=P(),s=t?this.cams?.find(h=>h.id===this.cameraId):M.find(h=>h.id===this.demoCamera)??M[0],e=s?.name??a("הקלטות"),i=t?`${this.date} ${_(this.cursor)}`:`14.09.2026 ${R(this.cursor)} · ${_t("videoCopy.playbackDemoSub")}`,r=t?a("הקלטות"):`${a("הקלטות")} | ${s?.floor??""}`,o=t?D(new Date,this.tz):"2026-09-14";return l`
      <sw-page heading=${e} subheading=${i} crumbs=${r} wide>
        ${this.fromMap?l`<sw-button slot="actions" size="sm" variant="ghost" icon="map" data-back-to-map @click=${()=>history.back()}>${a("חזרה למפה")}</sw-button>`:g}
        <div slot="actions" class="pick">
          ${t?l`<sw-field><select aria-label=${a("מצלמה")} @change=${h=>this.selectCamera(h.target.value)}>${(this.cams??[]).map(h=>l`<option value=${h.id} .selected=${h.id===this.cameraId}>${K(h)}</option>`)}</select></sw-field>`:l`<sw-field><select aria-label=${a("מצלמה")} @change=${h=>this.demoCamera=h.target.value}>${M.map(h=>l`<option value=${h.id} .selected=${h.id===this.demoCamera}>${h.name}</option>`)}</select></sw-field>`}
          <sw-field><input type="date" lang=${T()} .value=${t?this.date:"2026-09-14"} max=${o} data-ltr aria-label=${a("תאריך")} @change=${h=>t&&this.setDate(h.target.value)} /></sw-field>
          <sw-recorded-month data-recorded-month .value=${t?this.date:"2026-09-14"} .today=${o} .loader=${t?this.monthLoader:gs} ?disabled=${t&&!this.cameraId} @pick=${h=>t&&void this.setDate(h.detail.date)}></sw-recorded-month>
          <sw-field style="inline-size:132px"><input type="time" lang=${T()} step="1" .value=${t?_(this.cursor):R(this.cursor)} data-ltr aria-label=${a("שעה")} @change=${h=>{const n=h.target.value;if(t)this.onSeek(new CustomEvent("seek",{detail:{minute:q(n)}}));else{const[u,m]=n.split(":").map(Number);this.cursor=u*60+m,this.generation+=1}}} /></sw-field>
        </div>
        ${t?g:l`<sw-button slot="actions" variant="ghost" iconOnly icon="download" label=${a("ייצוא קטע")}></sw-button><sw-button slot="actions" variant="ghost" iconOnly icon="link" label=${a("שיתוף")}></sw-button><sw-button slot="actions" variant="ghost" iconOnly icon="more" label=${a("עוד")}></sw-button>`}
        ${t?this.renderApi():this.renderDemo()}
      </sw-page>
    `}};c.styles=[lt`
    .pick {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .pick sw-field {
      inline-size: 150px;
    }
    /* R5-INVESTIGATE-297: the stage is the hero (shadow 3) */
    .video {
      box-shadow: var(--sw-shadow-3);
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      color: var(--sw-on-video);
      background: var(--sw-video-bg);
      box-shadow: var(--sw-shadow-2);
      /* 0.1.68: the whole page (controls + timeline) fits the window - no scrolling to reach the timeline (owner 3.5) */
      /* RELEASE-2440-TRAIN: minus the diagnostics row under the player when it is shown (--pb-diag-h, measured; 0 when hidden) */
      max-block-size: max(200px, calc(100dvh - 560px - var(--pb-diag-h, 0px)));
      margin-inline: auto;
      inline-size: 100%;
    }
    .video sw-scene,
    .video sw-live-player {
      position: absolute;
      inset: 0;
    }
    .video.gap {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      box-shadow: none;
      border: 1px solid var(--sw-border);
    }
    .grid {
      display: grid;
      gap: 6px;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      background: var(--sw-video-bg);
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      box-shadow: var(--sw-shadow-2);
      padding: 6px;
    }
    .grid.one {
      grid-template-columns: 1fr;
    }
    /* PAGING-SETTING-2439 (code review 06:PLAY-2, owner O12 a / round 32 Q-SYS-4 a): the comparison grid had no height cap, so two rows of
       16:9 tiles pushed the timeline below the window while the single video keeps the 0.1.68 budget. The grid takes the same budget:
       its width is capped so that its rows (16:9 tiles, the 6 px gaps and padding) end within it, centred like the single video. */
    .grid {
      --pb-stage-h: max(200px, calc(100dvh - 560px - var(--pb-diag-h, 0px)));
      /* RELEASE-2439-TRAIN (layout-playback-grid-2443): the caps below count the 6 px padding (the +12 / +18), so they are border-box
         widths - as content-box the 2x2 grid came out 7 px over the budget (12 px of padding x 9/16) */
      box-sizing: border-box;
      margin-inline: auto;
      inline-size: 100%;
      max-inline-size: calc(2 * (var(--pb-stage-h) - 12px) * 16 / 9 + 18px);
    }
    .grid.one {
      max-inline-size: calc((var(--pb-stage-h) - 12px) * 16 / 9 + 12px);
    }
    .grid.rows2 {
      max-inline-size: calc((var(--pb-stage-h) - 18px) * 16 / 9 + 18px);
    }
    .tile {
      position: relative;
      aspect-ratio: 16 / 9;
      background: var(--sw-video-bg);
      border-radius: var(--sw-r-xs);
      overflow: hidden;
      color: var(--sw-on-video);
    }
    .tile sw-live-player {
      position: absolute;
      inset: 0;
    }
    .tile.master {
      outline: 2px solid var(--sw-accent);
      outline-offset: -2px;
    }
    .tile .name {
      position: absolute;
      inset-inline-start: 8px;
      inset-block-start: 6px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      z-index: 2;
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .tile .drift {
      font-family: var(--sw-font-mono);
      font-weight: var(--sw-fw-regular);
      direction: ltr;
      background: var(--sw-video-scrim);
      border-radius: var(--sw-r-2xs);
      padding: 0 5px;
    }
    .tile .drift.bad {
      background: color-mix(in srgb, var(--sw-danger) 70%, transparent);
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, color-mix(in srgb, var(--sw-video-scrim) 22%, transparent) 0%, transparent 25%, transparent 60%, color-mix(in srgb, var(--sw-video-scrim) 90%, transparent) 100%);
      pointer-events: none;
    }
    .tag {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 10px;
      display: flex;
      gap: 6px;
      align-items: center;
      z-index: 2;
    }
    .tag .nm {
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-sm);
      text-shadow: 0 1px 3px var(--sw-video-scrim);
    }
    .video.gap .tag .nm {
      text-shadow: none;
    }
    .demo {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 10px;
      font-size: var(--sw-fs-2xs);
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 2px 7px;
    }
    .stamp {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 58px;
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      z-index: 2;
    }
    .video.gap .stamp {
      text-shadow: none;
    }
    .center {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      text-align: center;
      font-size: var(--sw-fs-sm);
      z-index: 1;
    }
    .center > div {
      display: grid;
      justify-items: center;
      gap: 6px;
      max-inline-size: 420px;
    }
    .tile .center {
      font-size: var(--sw-fs-xs);
      color: var(--sw-on-video-2);
    }
    .bar {
      position: absolute;
      inset-inline: 0;
      inset-block-end: 10px;
      display: flex;
      justify-content: center;
      pointer-events: none;
      z-index: 3;
    }
    .bar .inner {
      pointer-events: auto;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      padding: 4px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim-strong);
      backdrop-filter: var(--sw-perf-blur, blur(8px));
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
    }
    .bar sw-button {
      --sw-text-2: var(--sw-on-video);
      --sw-text: var(--sw-on-video);
      --sw-surface-3: var(--sw-video-hover);
    }
    .bar .q {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      border: 1px solid color-mix(in srgb, var(--sw-on-video) 35%, transparent);
      border-radius: var(--sw-r-pill);
      padding: 3px 9px;
      margin-inline: 2px;
      background: transparent;
      color: var(--sw-on-video);
      font-family: inherit;
      cursor: pointer;
    }
    .bar .q.on {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      /* A11Y-AUDIT-2490: the ink of an accent fill (white on the dark scheme's light accent read 2.5:1) */
      color: var(--sw-text-inverse);
    }
    .bar .sep {
      inline-size: 1px;
      block-size: 18px;
      background: color-mix(in srgb, var(--sw-on-video) 25%, transparent);
      margin-inline: 4px;
    }
    /* The transport controls are ONE bar under the picture, never over it (owner 2026-10-02: on a phone the floating pill covered
       more than half of the video). Row 1 is the picture (the single video or the comparison grid), the time stamp sits on its
       bottom corner, row 2 is the bar. */
    .stage {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 8px;
    }
    .stage > :not(.bar):not(.stamp) {
      grid-row: 1;
      grid-column: 1;
    }
    .stage .stamp {
      position: static;
      grid-row: 1;
      grid-column: 1;
      align-self: end;
      justify-self: start;
      margin: 0 12px 10px;
      pointer-events: none;
      z-index: 2;
    }
    .stage .bar {
      position: static;
      grid-row: 2;
      grid-column: 1;
      justify-content: stretch;
    }
    .stage .bar .inner {
      inline-size: 100%;
      box-sizing: border-box;
      justify-content: center;
      border-radius: var(--sw-r-md);
      background: var(--sw-video-bg);
      backdrop-filter: none;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .stage .bar sw-button {
      min-inline-size: 44px;
      min-block-size: 44px;
    }
    .stage .bar .q {
      min-block-size: 44px;
      min-inline-size: 44px;
    }
    /* 2.0.0 stall states over the picture (single video or the comparison grid): one short line, white on the video's own dark
       shade in every skin and scheme; never covers the controls bar under the picture. */
    .stage .stall {
      align-self: stretch;
      justify-self: stretch;
      display: grid;
      place-items: center;
      z-index: 4;
      border-radius: var(--sw-r-lg);
      background: color-mix(in srgb, var(--sw-video-bg) 55%, transparent);
      color: var(--sw-on-video);
      min-inline-size: 0;
    }
    .stall .box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 8px 10px;
      padding: 8px 14px;
      max-inline-size: calc(100% - 16px);
      box-sizing: border-box;
      border-radius: var(--sw-r-pill);
      background: var(--sw-video-scrim-strong);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-align: center;
    }
    .stall sw-button {
      min-block-size: 44px;
    }
    .stall .spin {
      inline-size: 16px;
      block-size: 16px;
      border: 2px solid color-mix(in srgb, var(--sw-on-video) 35%, transparent);
      border-block-start-color: var(--sw-on-video);
      border-radius: 50%;
      animation: sw-stall-spin 0.9s linear infinite;
      flex: none;
    }
    @keyframes sw-stall-spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .stall .spin {
        animation: none;
      }
    }
    .filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      align-items: center;
    }
    .filters .grow {
      flex: 1;
    }
    .session {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }
    .warn {
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    /* PLAYBACK-DST-2580: the two occurrences of the repeated autumn hour */
    .dst {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) * 1.5); /* RELEASE-2580-TRAIN: 6 px on the scale (design ratchet) */
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .err {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .tlwrap {
      position: relative;
    }
    /* R5-INVESTIGATE-297: the timeline is the second object of the page (radius lg, shadow 2, a light line); the stage keeps shadow 3 */
    sw-timeline {
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
    }
    .filters sw-chip {
      --sw-fs-sm: var(--sw-fs-base);
    }
    .tlpreview {
      position: absolute;
      inset-block-end: calc(100% + 6px);
      transform: translateX(-50%);
      inline-size: 200px;
      /* the hover preview over the timeline is a popover: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md);
      box-shadow: var(--sw-shadow-3);
      padding: 4px;
      pointer-events: none;
      z-index: var(--sw-z-map-ui);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      text-align: center;
      direction: ltr;
    }
    .tlpreview img {
      display: block;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .tlpreview img.stale {
      /* PLAYBACK-SCRUB-2341: the last good picture while the one under the pointer loads */
      opacity: 0.72;
    }
    .tlpreview .none {
      display: grid;
      place-items: center;
      aspect-ratio: 16 / 9;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-sm);
      direction: rtl;
    }
    .compare {
      display: flex;
      gap: 6px;
      align-items: center;
      flex-wrap: wrap;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* 2.0.1: the comparison picker is one dropdown (the chips of 2.0.0 took a row per camera on the phone); it never grows past the row */
    .compare sw-dropdown {
      max-inline-size: 100%;
    }
    .dlg {
      display: grid;
      gap: 10px;
      font-size: var(--sw-fs-sm);
      min-inline-size: min(420px, 80vw);
    }
    .dlg .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .est {
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-md);
      padding: 8px 10px;
      font-size: var(--sw-fs-xs);
      display: grid;
      gap: 4px;
    }
    ${At}
    /* full-system sweep: on a phone the floating control pill (frame step, speeds, skip) was wider than the
       screen and its end buttons were clipped; it wraps now, and speeds the relay refuses anyway (2×/4×) are
       dropped there instead of taking room as disabled buttons. */
    @media (max-width: 767px) {
      .bar .inner {
        flex-wrap: nowrap;
        justify-content: center;
        row-gap: 4px;
        max-inline-size: calc(100% - 16px);
      }
      /* one row: the frame-step buttons only exist while paused */
      .stage .bar .inner {
        flex-wrap: nowrap;
        max-inline-size: none;
        padding-inline: 4px;
      }
      .bar .q[disabled],
      .bar .q[data-frame-step][disabled] {
        display: none;
      }
      .bar .q {
        flex: none;
      }
    }
  `,Vt,Xt];p([x()],c.prototype,"cameraId",2);p([x()],c.prototype,"at",2);p([x()],c.prototype,"extraParam",2);p([x({type:Boolean})],c.prototype,"fromMap",2);p([d()],c.prototype,"demoCamera",2);p([d()],c.prototype,"cursor",2);p([d()],c.prototype,"fold",2);p([d()],c.prototype,"clockNote",2);p([d()],c.prototype,"generation",2);p([d()],c.prototype,"playing",2);p([d()],c.prototype,"speed",2);p([d()],c.prototype,"filter",2);p([d()],c.prototype,"cams",2);p([d()],c.prototype,"crossSync",2);p([d()],c.prototype,"tz",2);p([d()],c.prototype,"date",2);p([d()],c.prototype,"rec",2);p([d()],c.prototype,"dayEvents",2);p([d()],c.prototype,"dayEventsUnread",2);p([d()],c.prototype,"dayEventsBusy",2);p([d()],c.prototype,"bookmarksUnread",2);p([d()],c.prototype,"bookmarksBusy",2);p([d()],c.prototype,"bookmarks",2);p([d()],c.prototype,"activeBookmark",2);p([d()],c.prototype,"loadingRec",2);p([d()],c.prototype,"session",2);p([d()],c.prototype,"group",2);p([d()],c.prototype,"extra",2);p([d()],c.prototype,"casePick",2);p([d()],c.prototype,"preview",2);p([d()],c.prototype,"busy",2);p([d()],c.prototype,"error",2);p([d()],c.prototype,"notice",2);p([d()],c.prototype,"tileStatus",2);p([d()],c.prototype,"drifts",2);p([d()],c.prototype,"clock",2);p([d()],c.prototype,"barrier",2);p([d()],c.prototype,"syncStats",2);p([d()],c.prototype,"paused",2);p([d()],c.prototype,"scrubbing",2);p([d()],c.prototype,"position",2);p([d()],c.prototype,"exportOpen",2);p([d()],c.prototype,"exportFrom",2);p([d()],c.prototype,"exportTo",2);p([d()],c.prototype,"estimate",2);p([d()],c.prototype,"exportJob",2);p([d()],c.prototype,"exportBusy",2);p([d()],c.prototype,"exportError",2);p([d()],c.prototype,"stallPhase",2);c=p([dt("investigate-playback")],c);export{c as InvestigatePlayback};
