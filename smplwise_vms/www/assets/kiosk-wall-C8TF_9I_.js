import{a as W,a7 as H,bI as U,f1 as P,e as A,f2 as B,f3 as V,f4 as q,K as g,f5 as Y,as as D,f6 as y,df as j,j as X,f7 as C,f8 as I,h as G,f9 as E,u as J,g as Q,f as R,p as Z,fa as M,b as h,e$ as ee,fb as te,fc as se,fd as ie,fe as ae,ff as re,A as m,s as ne,f0 as oe,fg as le,fh as de,n as he,o as c,q as ce}from"./index-BTFdNnkN.js";import{C as pe,i as we,m as $,s as me}from"./wall-refresh-BhWnHQ79.js";import{t as r}from"./media-8DizUGvB.js";import{f as ve,a as ge,b as fe,r as ue,c as ke}from"./wall-filter-C2e3aELX.js";import{l as be}from"./views-DBwoxb4D.js";import{D as xe}from"./wall-shortage-KK0KvuSQ.js";import"./sw-logo-art-PLtEZJxU.js";var ye=Object.defineProperty,$e=Object.getOwnPropertyDescriptor,l=(e,s,a,i)=>{for(var n=i>1?void 0:i?$e(s,a):s,d=e.length-1,w;d>=0;d--)(w=e[d])&&(n=(i?w(s,a,n):w(n))||n);return i&&n&&ye(s,a,n),n};const N="sw.kiosk.layout",ze=[[2,2],[3,2],[3,3],[4,3],[4,4],[5,4],[6,4],[6,5],[7,5],[8,5],[8,6]],Se=[[1,1],[1,2],[1,3],[1,4],[2,2],[2,3]],Te={cols:1,rows:3},_e=10*6e4;function u(e){try{const i=localStorage.getItem(N);if(i){const[n,d]=i.split("x").map(Number);if(n>=1&&d>=1)return{cols:n,rows:d}}}catch{}if(de())return{...Te};const s=Number(e?.["ui.kiosk_cols"]??0),a=Number(e?.["ui.kiosk_rows"]??0);return{cols:s>=1?s:3,rows:a>=1?a:2}}function f(e=u(),s,a){const i=D().params,n=a??e,d=Math.min(8,Math.max(1,Number(i.get("cols")??n.cols)||n.cols)),w=Math.min(6,Math.max(1,Number(i.get("rows")??n.rows)||n.rows));return{cameras:(i.get("cameras")??"").split(",").map(v=>v.trim()).filter(Boolean),cols:d,rows:w,rotate:le(i.get("rotate"),s?.["ui.kiosk_rotate_s"]),view:(i.get("view")??"").trim(),filter:ke(i)}}let o=class extends W{constructor(){super(...arguments),this.phone=new H(this),this.cams=null,this.floors=[],this.rooms=[],this.settings=null,this.clock={time:"",date:""},this.touchedAt=Date.now(),this.onTouch=()=>{this.touchedAt=Date.now(),this.removeAttribute("data-idle")},this.page=0,this.health=null,this.disconnected=!1,this.view=f(),this.failures=0,this.poller=new U(this),this.shed=new xe(this,{name:"kiosk wall",transport:()=>P(A(this.settings),this.settings?.["media.wall_mse_fallback"])}),this.saved=null,this.savedMissing=!1,this.onHash=()=>{const e=this.view.view;this.view=f(u(this.settings),this.settings,this.view.view&&this.saved?.id===this.view.view?this.saved:null),this.view.view!==e&&this.loadView(),this.page=this.restorePage(),this.startRotation()},this.viewRetry=0,this.viewTries=0,this.snapBust=Date.now(),this.stills=new B(()=>this.requestUpdate()),this.pageIds=[],this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||this.pages<=1||e.composedPath().some(a=>a instanceof HTMLElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)))return;const s=V(e.key,getComputedStyle(this).direction!=="ltr");s&&(e.preventDefault(),this.turnPage(s))},this.swipeFrom=null,this.onSwipeStart=e=>{this.swipeFrom=e.pointerType==="mouse"||this.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const s=this.swipeFrom;if(this.swipeFrom=null,!s||s.id!==e.pointerId)return;const a=q(e.clientX-s.x,e.clientY-s.y,getComputedStyle(this).direction!=="ltr");a&&this.turnPage(a)},this.rotateArmedFor=0,this.started=0,this.staggerTimer=0}async loadView(e=!1){const s=this.view.view;if(window.clearTimeout(this.viewRetry),e||(this.savedMissing=!1,this.viewTries=0),!s||!g()){this.saved=null;return}let a;try{const i=(await be()).views.find(n=>n.id===s);if(this.view.view!==s||!this.isConnected)return;this.viewTries=0,a=i?{id:i.id,name:i.name,cameras:i.cameras,cols:i.cols,rows:i.rows}:null,this.savedMissing=!i}catch{if(this.view.view!==s||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),Y(this.viewTries++));return}e&&JSON.stringify(a)===JSON.stringify(this.saved)||(this.saved=a,this.view=f(u(this.settings),this.settings,this.saved),this.page=this.restorePage(),this.startRotation())}setLayout(e){const[s,a]=e.split("x").map(Number);if(!(s>=1&&a>=1))return;try{localStorage.setItem(N,`${s}x${a}`)}catch{}const i=new URLSearchParams(D().params);i.set("cols",String(s)),i.set("rows",String(a)),window.location.replace(`#/kiosk/all?${i.toString()}`)}get pageKey(){return`sw.kiosk.page:${this.view.view?`view:${this.view.view}`:this.view.cameras.join(",")}${ve(this.view.filter)?`|${ge(this.view.filter).toString()}`:""}|${this.view.cols}x${this.view.rows}`}restorePage(){try{const e=Number(localStorage.getItem(this.pageKey)??"0");return Number.isFinite(e)&&e>=0?e:0}catch{return 0}}setPage(e){this.page=y(e,this.pages);try{localStorage.setItem(this.pageKey,String(this.page))}catch{}}connectedCallback(){super.connectedCallback(),this.page=this.restorePage(),this.tick(),this.timer=window.setInterval(()=>this.tick(),1e3),this.unsubscribe=j(e=>{e.mode==="api"&&this.cams===null?this.load():e.mode!=="loading"&&this.requestUpdate()}),window.addEventListener("hashchange",this.onHash),window.addEventListener("keydown",this.onKeyDown),this.addEventListener("pointerdown",this.onTouch),this.startRotation(),this.pollHealth(),this.healthTimer=window.setInterval(()=>void this.pollHealth(),15e3),this.poller.every("cameras",pe,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.disconnected}),this.restartSnapTimer()}restartSnapTimer(){this.isConnected&&this.poller.every("snap",X(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(this.pageIds))}turnPage(e){const s=e==="first"?0:e==="last"?this.pages-1:C(y(this.page,this.pages),this.pages,e);this.setPage(s),this.startRotation()}disconnectedCallback(){window.clearTimeout(this.staggerTimer),super.disconnectedCallback(),window.clearInterval(this.timer),window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,window.clearInterval(this.healthTimer),this.stills.cancel(),window.clearTimeout(this.viewRetry),window.removeEventListener("hashchange",this.onHash),window.removeEventListener("keydown",this.onKeyDown),this.removeEventListener("pointerdown",this.onTouch),this.unsubscribe?.()}startRotation(){this.armRotation(),this.stagger()}armRotation(){window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,I(this.view.rotate,this.pages)&&(this.rotateArmedFor=this.view.rotate,this.rotateTimer=window.setInterval(()=>{if(this.pages<=1)return this.armRotation();this.setPage(C(this.page,this.pages,1)),this.stagger()},this.view.rotate*1e3))}updated(){(I(this.view.rotate,this.pages)?this.view.rotate:0)!==this.rotateArmedFor&&this.isConnected&&this.armRotation()}async pollHealth(){if(g())try{this.health=await G(),(this.disconnected||this.failures>=3)&&this.load(),this.failures=0,this.disconnected=!1}catch{this.failures+=1,this.failures>=3&&(this.disconnected=!0)}}layoutChoices(){const e=this.phone.matches?Se:ze;return e.some(([s,a])=>s===this.view.cols&&a===this.view.rows)?e:[[this.view.cols,this.view.rows],...e]}get pageSize(){return this.view.cols*this.view.rows}stagger(){window.clearTimeout(this.staggerTimer),this.started=0;const e=()=>{this.started<this.pageSize&&(this.started+=1,this.staggerTimer=window.setTimeout(e,400))};e()}get selected(){const e=this.view.view?this.saved?.cameras??[]:this.view.cameras,s=fe(this.cams??[],this.view.filter,this.area.floorIds);if(this.view.view&&!this.saved)return[];if(!e.length)return s.filter(i=>we(i));const a=new Map(s.map(i=>[i.id,i]));return e.map(i=>a.get(i)).filter(i=>!!i)}get area(){return ue(this.view.filter.area,this.floors,this.rooms)}get pages(){return E(this.selected.length,this.pageSize)}tick(){const e=new Date;this.clock={time:Q(e),date:e.toLocaleDateString(J(),{weekday:"long",day:"numeric",month:"long"})},Date.now()-this.touchedAt>=_e&&this.setAttribute("data-idle","")}async load(){if(g())try{const[e,s]=await Promise.all([R(),Z()]);this.cams=e.cameras.filter(a=>a.enabled&&a.recorder_enabled!==!1),this.floors=e.floors??[],this.rooms=e.rooms??[],this.settings=s,this.restartSnapTimer(),this.view=f(u(s),s,this.saved),this.view.view&&this.saved?.id!==this.view.view?await this.loadView():this.startRotation()}catch{this.cams=[]}}async refreshCameras(){if(g()){try{const e=await R();if(!this.isConnected)return;this.cams=$(this.cams,e.cameras.filter(s=>s.enabled&&s.recorder_enabled!==!1)),this.floors=$(this.floors,e.floors??[]),this.rooms=$(this.rooms,e.rooms??[])}catch{}this.view.view&&this.isConnected&&this.loadView(!0)}}renderSystemTile(){const e=me(this.health?.status??null,this.disconnected),s=e.key==="offline"?r("אין קשר"):e.key==="unknown"?"—":M[e.key];return h`<div class="stat" data-kiosk-system=${e.key}><div class=${`ic ${e.tone}`}><sw-icon name=${e.icon} size=${16}></sw-icon></div><div><b data-word>${s}</b><span>${r("מצב מערכת")}</span></div></div>`}render(){const e=g(),s=y(this.page,this.pages),a=e?this.selected.slice(s*this.pageSize,(s+1)*this.pageSize):[];this.pageIds=a.map(t=>t.id);const i=ee.filter(t=>t.state!=="forbidden").slice(0,9),n=e?a.filter(t=>t.status==="online").length:7,d=t=>!this.disconnected&&t.status!=="offline"&&t.live_kind!=="still",w=te()?Number(this.settings?.["remote.max_live_streams"]??16):null,v=se(ie(Number(this.settings?.["media.max_live_sessions"]??16),w),this.settings?.["media.wall_live_per_page"],this.pageSize,this.settings?.["media.wall_stills_above"]),F=P(A(this.settings),this.settings?.["media.wall_mse_fallback"]),O=ae(this.settings?.["media.wall_fit"],1),z=a.filter(d).slice(0,v).map(t=>t.id),k=e?this.selected:[],K=Math.min(v,Math.max(0,...Array.from({length:E(k.length,this.pageSize)},(t,p)=>re(k,this.pageSize,p).items.filter(d).length))),b=this.shed.show({layout:this.pageKey,page:String(s),all:k.map(t=>t.id),order:z,largest:K}),S=t=>d(t)&&!b.has(t.id),T=this.shed.level(z.length),_=T==="fewer"?b.size:null,x=e&&this.cams!==null?this.area:null,L=!!x?.missing;return h`
      <header>
        <sw-brand kind="product" scheme="dark" .h=${24} data-kiosk-product-logo></sw-brand>
        <h1 data-kiosk-title>${this.saved?.name||(x?.name?`${r("ניטור חי")} · ${x.name}`:r("ניטור חי"))}</h1>
        <sw-brand kind="company" scheme="dark" .h=${24} .maxw=${120} data-kiosk-company-logo></sw-brand>
        <span class="spacer"></span>
        <sw-badge kind="live" label=${r("{n} מצלמות · {online} חיות",{n:e?this.selected.length:i.length,online:_??n})}></sw-badge>
        ${e&&this.pages>1?h`<span class="kpager" role="group" aria-label=${r("עמודים")} data-kiosk-pager>
          <button type="button" data-kiosk-page-prev aria-label=${r("העמוד הקודם")} title=${r("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pill" data-kiosk-page>${r("עמוד {page}/{pages}",{page:s+1,pages:this.pages})}${this.view.rotate?r(" · כל {rotate} שנ׳",{rotate:this.view.rotate}):""}</span>
          <button type="button" data-kiosk-page-next aria-label=${r("העמוד הבא")} title=${r("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>
        </span>`:m}
        ${e?h`<select class="layout" data-kiosk-layout aria-label=${r("פריסה")} @change=${t=>this.setLayout(t.target.value)}>
          ${this.layoutChoices().map(([t,p])=>h`<option value=${`${t}x${p}`} ?selected=${t===this.view.cols&&p===this.view.rows}>${t}×${p} · ${r("{n} מצלמות בעמוד",{n:t*p})}</option>`)}
        </select>`:m}
        ${e&&this.health?h`<span class="pill" data-kiosk-health data-status=${this.health.status}>${r("מערכת:")} ${M[this.health.status]}${this.health.items.filter(t=>t.status!=="ok").length?` · ${this.health.items.filter(t=>t.status!=="ok").map(t=>t.label).join(", ")}`:""}</span>`:m}
        <span class="clock" data-kiosk-clock><b>${this.clock.time||"—"}</b><span>${this.clock.date}</span></span>
        <a class="exit" href="#/live/wall" data-kiosk-exit title=${r("חזרה למערכת (משתמש קיוסק בלבד נשאר כאן)")}>${r("יציאה")}</a>
      </header>
      ${e&&this.savedMissing?h`<div class="overlay" data-kiosk-view-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${r("התצוגה השמורה לא נמצאה")}</b><span>${r("ייתכן שנמחקה, או שאינה משותפת איתך.")}</span></div>`:m}
      ${this.disconnected?h`<div class="overlay" data-kiosk-disconnected><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${r("אין קשר לשרת Arx")}</b><span>${r("הזרמים אינם חיים · מנסה להתחבר מחדש")}</span></div>`:m}
      ${L?h`<div class="gone" role="status" data-kiosk-area-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${r("האזור לא נמצא")}</b><span>${r("ייתכן שהחדר או הקומה הוסרו, או שאינם משותפים איתך.")}</span></div>`:m}
      <div class="grid" style=${`--cols:${e?this.view.cols:3}`} ?hidden=${L} ?data-paged=${e&&this.pages>1} data-decode=${T||m} @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${()=>this.swipeFrom=null}>
        ${e?a.map((t,p)=>h`<div class="cell"><sw-camera-tile dark data-kiosk-tile data-cam=${t.id} name=${t.name} state=${this.disconnected?"unknown":t.status==="online"?"live":t.status==="offline"?"offline":"unknown"} ?live=${b.has(t.id)&&p<this.started} ?data-kiosk-still=${S(t)} flat caps ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} .stillRefresh=${t.live_kind==="still"&&t.status!=="offline"?t.still_refresh_s??10:0} cameraId=${t.id} profile="sub" autoProfile fastFallback transport=${F} fit=${O} poster=${t.status==="offline"?"":ne(t.id,S(t)?this.stills.bust(t.id,this.snapBust):void 0)} noDemo></sw-camera-tile></div>`):i.map(t=>h`<div class="cell"><sw-camera-tile dark name=${t.name} state=${t.state} scene=${oe[t.id]??"lobby"} noDemo></sw-camera-tile></div>`)}
      </div>
      <div class="stats">
        <div class="stat"><div class="ic"><sw-icon name="camera" size=${16}></sw-icon></div><div><b>${e?`${n}/${a.length}`:"7/9"}</b><span>${r("מצלמות מחוברות")}</span></div></div>
        <div class="stat"><div class="ic red"><sw-icon name="warning" size=${16}></sw-icon></div><div><b>${e?a.filter(t=>t.status==="offline").length:3}</b><span>${e?r("מצלמות מנותקות"):r("התראות פתוחות")}</span></div></div>
        <div class="stat"><div class="ic"><sw-icon name="building" size=${16}></sw-icon></div><div><b data-kiosk-live-count>${e?_??Math.min(a.length,v):2}</b><span>${e?r("זרמים חיים במקביל"):r("מבנים")}</span></div></div>
        ${e?this.renderSystemTile():h`<div class="stat"><div class="ic green"><sw-icon name="check" size=${16}></sw-icon></div><div><b data-word>${r("חלקי")}</b><span>${r("מצב מערכת · גשר לא רענן")}</span></div></div>`}
      </div>
    `}};o.styles=he`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      background: var(--sw-video-bg);
      color: var(--sw-on-video);
      padding-block: max(14px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-bottom, 0px));
      padding-inline: max(20px, env(safe-area-inset-right, 0px)) max(20px, env(safe-area-inset-left, 0px));
      gap: 12px;
      --k-wash: var(--sw-video-hover);
      --k-line: var(--sw-video-line);
      --sw-tile-backdrop: var(--sw-video-bg); /* KIOSK-WALL-2641: what the painted corners of a live tile repaint */
    }
    header,
    .stats {
      transition: opacity 3s ease;
    }
    :host([data-idle]) header,
    :host([data-idle]) .stats {
      opacity: 0.7;
    }
    /* WALL-ANSWERS-2400 (owner 04.11, round 18 question 19): the header and the counters never shrink. The kiosk is a flex item of the
       shell's 100dvh <main> with min-block-size: 100%, so when its content is taller (a phone: wrapped header + 16:9 tiles packed
       from the top + counters) the host is held at 100dvh and its flex items shrink. The header's explicit min-block-size (48 px)
       replaced the automatic content minimum, so it was squeezed to 48 px while its wrapped rows (the title row, the layout select,
       the clock row) spilled out of it - drawn over the first camera tile. With flex: none the header keeps its content height and
       the grid starts under it; the page scrolls inside <main> as it already did. */
    header {
      display: flex;
      align-items: center;
      gap: 12px;
      min-block-size: 48px;
      flex: none;
    }
    .stats {
      flex: none;
    }
    header sw-brand[kind='product'] {
      opacity: 0.9; /* NOTICEPUSH-295: the approved mockup mark (sw-brand draws it inline, 24 px), as before the mint PNG it replaces */
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .spacer {
      flex: 1;
    }
    .clock {
      display: flex;
      flex-direction: column;
      align-items: center;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      direction: ltr;
    }
    .clock b {
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      letter-spacing: 0.02em;
    }
    .clock span {
      font-size: var(--sw-fs-sm);
      color: var(--sw-on-video-2);
      direction: rtl;
    }
    .overlay {
      position: fixed;
      inset: 0;
      display: grid;
      place-content: center;
      gap: 8px;
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
      z-index: var(--sw-z-modal);
      text-align: center;
      animation: k-in 0.6s var(--sw-ease) both;
    }
    .overlay b {
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
    }
    .overlay span {
      font-size: var(--sw-fs-lg);
      color: var(--sw-on-video-2);
    }
    /* CAMWALL-FOLLOWUP-2631: an address whose area is gone - said in the grid's place (the header and its exit stay usable) */
    .gone {
      flex: 1;
      display: grid;
      place-content: center;
      gap: var(--sw-s-2);
      text-align: center;
    }
    .gone b {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
    }
    .gone span:not(.mark) {
      font-size: var(--sw-fs-lg);
      color: var(--sw-on-video-2);
    }
    .grid[hidden] {
      display: none;
    }
    .overlay .mark,
    .gone .mark {
      inline-size: 56px;
      block-size: 56px;
      margin: 0 auto 8px;
      display: grid;
      place-content: center;
      border-radius: 50%;
      background: color-mix(in srgb, var(--sw-danger) 24%, transparent);
      color: var(--sw-danger);
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-block-size: 36px;
      padding: 0 14px;
      border-radius: var(--sw-r-pill);
      background: var(--k-wash);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      animation: k-rise 0.4s var(--sw-ease) both;
    }
    .pill::before {
      content: '';
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-live);
      flex: none;
    }
    .pill[data-status='warn'] {
      background: color-mix(in srgb, var(--sw-warning) 24%, transparent);
    }
    .pill[data-status='warn']::before {
      background: var(--sw-warning);
    }
    .pill[data-status='error'] {
      background: color-mix(in srgb, var(--sw-danger) 28%, transparent);
    }
    .pill[data-status='error']::before {
      background: var(--sw-danger);
      animation: k-breathe 2.4s ease-in-out infinite;
    }
    .pill[data-kiosk-page]::before {
      display: none;
    }
    /* CAMWALL-SCALE-2590 (owner 08.12): every page is reachable by hand - a 44 px key on each side of the page pill (and the arrow keys,
       a swipe); the rotation keeps running and restarts its count from the page chosen */
    .kpager {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) * 1.5);
    }
    .kpager button {
      display: grid;
      place-items: center;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0;
      border: thin solid var(--k-line);
      border-radius: var(--sw-r-md);
      background: var(--k-wash);
      color: var(--sw-on-video);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--sw-t-fast) ease, transform var(--sw-t-press) var(--sw-ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .kpager button:hover {
        background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      }
    }
    .kpager button:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    .kpager button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .grid[data-paged] {
      touch-action: pan-y;
    }
    header select.layout {
      min-block-size: 44px;
      background: var(--k-wash);
      color: var(--sw-on-video);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-md);
      padding: 0 12px;
      font: inherit;
      font-size: var(--sw-fs-md);
      cursor: pointer;
    }
    header select.layout option {
      color: var(--sw-text);
      background: var(--sw-surface);
    }
    header a.exit {
      display: inline-flex;
      align-items: center;
      min-block-size: 44px;
      min-inline-size: 44px;
      padding-inline: 16px;
      color: var(--sw-on-video);
      text-decoration: none;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-md);
      transition: background-color var(--sw-t-fast) ease;
    }
    @media (hover: hover) and (pointer: fine) {
      header a.exit:hover {
        background: var(--k-wash);
      }
    }
    .grid {
      flex: 1;
      min-block-size: 0;
      display: grid;
      grid-template-columns: repeat(var(--cols, 3), minmax(0, 1fr));
      grid-auto-rows: minmax(0, 1fr);
      gap: 10px;
    }
    /* a cell centres its 16:9 picture (container units): a page of three rows fits the tablet's height with the counters under
       it instead of pushing them off the screen; where the units are missing the picture fills the cell's width as before */
    .cell {
      display: grid;
      place-items: center;
      min-block-size: 0;
      min-inline-size: 0;
      container-type: size;
    }
    .grid sw-camera-tile {
      inline-size: 100%;
      inline-size: min(100%, calc(100cqh * 16 / 9)); /* the radius is the tile's own: a rule here would win over its plain look (KIOSK-WALL-2641) */
      animation: k-in 0.6s var(--sw-ease) both;
    }
    /* a portrait tablet cannot fill its height with 16:9 pictures: the rows pack from the top and the counters follow them */
    @media (orientation: portrait) and (min-width: 768px) {
      .grid {
        flex: none;
        align-content: start;
        grid-auto-rows: max-content;
      }
      .cell {
        container-type: normal;
      }
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
    }
    .stat {
      background: var(--k-wash);
      border: 1px solid var(--k-line);
      border-radius: var(--sw-r-lg);
      padding: 12px 16px;
      display: flex;
      align-items: center;
      gap: 14px;
      min-inline-size: 0;
    }
    .stat .ic {
      display: grid;
      place-items: center;
      flex: none;
      inline-size: 40px;
      block-size: 40px;
      border-radius: 50%;
      background: color-mix(in srgb, var(--sw-recorded) 24%, transparent);
      color: var(--sw-recorded);
    }
    .stat .ic.red {
      background: color-mix(in srgb, var(--sw-danger) 22%, transparent);
      color: var(--sw-danger);
    }
    .stat .ic.green {
      background: color-mix(in srgb, var(--sw-live) 22%, transparent);
      color: var(--sw-live);
    }
    .stat > div:last-child {
      min-inline-size: 0;
    }
    .stat b {
      display: block;
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .stat b[data-word] {
      font-size: var(--sw-fs-xl);
    }
    .stat span {
      display: block;
      color: var(--sw-on-video-2);
      font-size: var(--sw-fs-sm);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @keyframes k-in {
      from {
        opacity: 0;
      }
    }
    @keyframes k-rise {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
    }
    @keyframes k-breathe {
      50% {
        opacity: 0.45;
      }
    }
    /* the reference tablets (820 x 1280, 1280 x 800): the counters stay four across in landscape and become two rows in portrait */
    @media (max-width: 1023px) {
      .stats {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    /* the phone (mobile audit 2026-09-30): the header wraps instead of running off the screen, the tiles keep their own 16:9
       height and pack from the top (no dead space between rows), the summary tiles become one scrolling row, the targets
       are 44 px and the page keeps clear of the device's safe areas */
    @media (max-width: 767px) {
      :host {
        padding-block: max(10px, env(safe-area-inset-top, 0px)) max(14px, env(safe-area-inset-bottom, 0px));
        padding-inline: max(12px, env(safe-area-inset-right, 0px)) max(12px, env(safe-area-inset-left, 0px));
        gap: 10px;
      }
      header {
        flex-wrap: wrap;
        row-gap: 8px;
      }
      h1 {
        font-size: var(--sw-fs-xl);
      }
      header select.layout {
        flex: 1 1 150px;
        min-inline-size: 0;
      }
      .clock {
        order: 10;
        flex: 1 1 100%;
        flex-direction: row;
        justify-content: center;
        gap: 10px;
        align-items: baseline;
      }
      .clock b {
        font-size: var(--sw-fs-2xl);
      }
      .grid {
        flex: none;
        align-content: start;
        grid-auto-rows: max-content;
      }
      .cell {
        container-type: normal;
      }
      .stats {
        display: flex;
        overflow-x: auto;
        gap: 8px;
        scrollbar-width: none;
        padding-block-end: 2px;
      }
      .stat {
        flex: 0 0 auto;
        min-inline-size: 150px;
        padding: 8px 12px;
        gap: 10px;
      }
      .stat .ic {
        inline-size: 32px;
        block-size: 32px;
      }
      .stat b {
        font-size: var(--sw-fs-xl);
      }
      .stat b[data-word] {
        font-size: var(--sw-fs-lg);
      }
    }
    /* R5-LIVE-297 (the HOMEFABLE type scale on the wall display, read from across the room): the title 800, the clock a 32 px / 800
       display numeral, the counters 34 px / 800 tight over a 14 px label; a counter that needs someone (open alerts) is a filled danger
       field, a healthy one keeps the quiet wash; the exit is a key that tints on hover only under a fine pointer and sinks on press */
    h1 {
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .clock b {
      font-size: var(--sw-fs-4xl);
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .stat {
      padding: 14px 18px;
      border-color: transparent;
    }
    .stat:has(.ic.red) {
      background: color-mix(in srgb, var(--sw-danger) 26%, var(--sw-video-bg));
    }
    .stat .ic {
      inline-size: 44px;
      block-size: 44px;
    }
    .stat .ic.red {
      background: var(--sw-danger);
      color: var(--sw-text-inverse);
    }
    .stat b {
      font-size: var(--sw-fs-4xl); /* the kiosk's display numeral, read at three metres */
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .stat b[data-word] {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
    }
    .stat span {
      font-size: var(--sw-fs-md);
    }
    header a.exit {
      font-weight: var(--sw-fw-semibold);
      background: var(--k-wash);
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--sw-t-fast) ease, transform var(--sw-t-press) var(--sw-ease-out);
    }
    header a.exit:hover {
      background: var(--k-wash);
    }
    @media (hover: hover) and (pointer: fine) {
      header a.exit:hover {
        background: color-mix(in srgb, var(--sw-on-video) 16%, transparent);
      }
    }
    header a.exit:active {
      transform: scale(var(--sw-press-scale, 0.97));
    }
    @media (max-width: 767px) {
      .stat {
        padding: 8px 12px;
      }
      .stat .ic {
        inline-size: 34px;
        block-size: 34px;
      }
      .stat b {
        font-size: var(--sw-fs-2xl);
      }
      .stat b[data-word] {
        font-size: var(--sw-fs-lg);
      }
      .clock b {
        font-size: var(--sw-fs-2xl);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
      }
    }
  `;l([c()],o.prototype,"cams",2);l([c()],o.prototype,"floors",2);l([c()],o.prototype,"rooms",2);l([c()],o.prototype,"settings",2);l([c()],o.prototype,"clock",2);l([c()],o.prototype,"page",2);l([c()],o.prototype,"health",2);l([c()],o.prototype,"disconnected",2);l([c()],o.prototype,"view",2);l([c()],o.prototype,"saved",2);l([c()],o.prototype,"savedMissing",2);l([c()],o.prototype,"started",2);o=l([ce("kiosk-wall")],o);export{o as KioskWall};
