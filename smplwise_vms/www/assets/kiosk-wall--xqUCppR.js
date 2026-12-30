import{a as U,ac as B,bw as V,e as C,N as v,O as K,fa as g,M as j,j as q,h as Y,u as G,g as X,f as I,p as J,fb as E,A as p,b as l,fc as Q,fd as Z,cU as ee,s as te,fe as se,n as ie,o as h,q as ae}from"./index-quW4A4Qy.js";import{d as re,a as ne}from"./catalog-CFpFfbn-.js";import{C as oe,i as le,b as de,m as z,s as he}from"./wall-refresh-MTuWvUR2.js";import{t as n}from"./media-DQZqsa7W.js";import{w as R,S as ce,k as pe,s as we,v as me,c as S,a as O,r as M,p as N,b as ve,d as ge,e as fe,K as ue,f as ke}from"./wall-paging-DWwWBfb5.js";import{f as be,a as xe,b as ye,r as $e,c as ze}from"./wall-filter-8CT2P_V9.js";import{l as Se,w as Te}from"./views-J1fguApL.js";import{D as Le}from"./wall-shortage-D3Oh1-9k.js";import"./sw-logo-art-PLtEZJxU.js";import"./sub-area-rows-DuRa2cfb.js";var _e=Object.defineProperty,Ae=Object.getOwnPropertyDescriptor,d=(e,t,i,a)=>{for(var r=a>1?void 0:a?Ae(t,i):t,c=e.length-1,w;c>=0;c--)(w=e[c])&&(r=(a?w(t,i,r):w(r))||r);return a&&r&&_e(t,i,r),r};const D="sw.kiosk.layout",Pe=[[2,2],[3,2],[3,3],[4,3],[4,4],[5,4],[6,4],[6,5],[7,5],[8,5],[8,6]],Ce=[[1,1],[1,2],[1,3],[1,4],[2,2],[2,3]],Ie={cols:1,rows:3},Ee=10*6e4;function u(e){try{const a=localStorage.getItem(D);if(a){const[r,c]=a.split("x").map(Number);if(r>=1&&c>=1)return{cols:r,rows:c}}}catch{}if(se())return{...Ie};const t=Number(e?.["ui.kiosk_cols"]??0),i=Number(e?.["ui.kiosk_rows"]??0);return{cols:t>=1?t:3,rows:i>=1?i:2}}function f(e=u(),t,i){const a=K().params,r=i??e,c=Math.min(8,Math.max(1,Number(a.get("cols")??r.cols)||r.cols)),w=Math.min(6,Math.max(1,Number(a.get("rows")??r.rows)||r.rows));return{cameras:(a.get("cameras")??"").split(",").map(k=>k.trim()).filter(Boolean),cols:c,rows:w,rotate:ke(a.get("rotate"),t?.["ui.kiosk_rotate_s"]),view:(a.get("view")??"").trim(),filter:ze(a)}}let o=class extends U{constructor(){super(...arguments),this.phone=new B(this),this.cams=null,this.floors=[],this.rooms=[],this.settings=null,this.clock={time:"",date:""},this.touchedAt=Date.now(),this.onTouch=()=>{this.touchedAt=Date.now(),this.removeAttribute("data-idle")},this.page=0,this.health=null,this.disconnected=!1,this.view=f(),this.failures=0,this.poller=new V(this),this.shed=new Le(this,{name:"kiosk wall",transport:()=>R(C(this.settings),this.settings?.["media.wall_mse_fallback"])}),this.saved=null,this.savedMissing=!1,this.onHash=()=>{const e=this.view.view;this.view=f(u(this.settings),this.settings,this.view.view&&this.saved?.id===this.view.view?this.saved:null),this.view.view!==e&&this.loadView(),this.page=this.restorePage(),this.startRotation()},this.viewRetry=0,this.viewTries=0,this.snapBust=Date.now(),this.stills=new ce(()=>this.requestUpdate()),this.pageIds=[],this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||this.pages<=1||e.composedPath().some(i=>i instanceof HTMLElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(i.tagName)))return;const t=pe(e.key,getComputedStyle(this).direction!=="ltr");t&&(e.preventDefault(),this.turnPage(t))},this.swipeFrom=null,this.onSwipeStart=e=>{this.swipeFrom=e.pointerType==="mouse"||this.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const i=we(e.clientX-t.x,e.clientY-t.y,getComputedStyle(this).direction!=="ltr");i&&this.turnPage(i)},this.rotateArmedFor=0,this.started=0,this.staggerTimer=0}async loadView(e=!1){const t=this.view.view;if(window.clearTimeout(this.viewRetry),e||(this.savedMissing=!1,this.viewTries=0),!t||!v()){this.saved=null;return}let i;try{const a=(await Se()).views.find(r=>r.id===t);if(this.view.view!==t||!this.isConnected)return;this.viewTries=0,i=a?{id:a.id,name:a.name,cameras:a.cameras,cols:a.cols,rows:a.rows}:null,this.savedMissing=!a}catch{if(this.view.view!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),me(this.viewTries++));return}e&&JSON.stringify(i)===JSON.stringify(this.saved)||(this.saved=i,this.view=f(u(this.settings),this.settings,this.saved),this.page=this.restorePage(),this.startRotation())}setLayout(e){const[t,i]=e.split("x").map(Number);if(!(t>=1&&i>=1))return;try{localStorage.setItem(D,`${t}x${i}`)}catch{}const a=new URLSearchParams(K().params);a.set("cols",String(t)),a.set("rows",String(i)),window.location.replace(`#/kiosk/all?${a.toString()}`)}get pageKey(){return`sw.kiosk.page:${this.view.view?`view:${this.view.view}`:this.view.cameras.join(",")}${be(this.view.filter)?`|${xe(this.view.filter).toString()}`:""}|${this.view.cols}x${this.view.rows}`}restorePage(){try{const e=Number(localStorage.getItem(this.pageKey)??"0");return Number.isFinite(e)&&e>=0?e:0}catch{return 0}}setPage(e){this.page=S(e,this.pages);try{localStorage.setItem(this.pageKey,String(this.page))}catch{}}connectedCallback(){super.connectedCallback(),g.clear(),this.page=this.restorePage(),this.tick(),this.timer=window.setInterval(()=>this.tick(),1e3),this.unsubscribe=j(e=>{e.mode==="api"&&this.cams===null?this.load():e.mode!=="loading"&&this.requestUpdate()}),window.addEventListener("hashchange",this.onHash),window.addEventListener("keydown",this.onKeyDown),this.addEventListener("pointerdown",this.onTouch),this.startRotation(),this.pollHealth(),this.healthTimer=window.setInterval(()=>void this.pollHealth(),15e3),this.poller.every("cameras",oe,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.disconnected}),this.restartSnapTimer()}restartSnapTimer(){this.isConnected&&this.poller.every("snap",q(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(this.pageIds))}turnPage(e){const t=e==="first"?0:e==="last"?this.pages-1:O(S(this.page,this.pages),this.pages,e);this.setPage(t),g.clear(),this.startRotation()}disconnectedCallback(){window.clearTimeout(this.staggerTimer),super.disconnectedCallback(),window.clearInterval(this.timer),window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,window.clearInterval(this.healthTimer),this.stills.cancel(),window.clearTimeout(this.viewRetry),window.removeEventListener("hashchange",this.onHash),window.removeEventListener("keydown",this.onKeyDown),this.removeEventListener("pointerdown",this.onTouch),this.unsubscribe?.()}startRotation(){this.armRotation(),this.stagger()}armRotation(){window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,M(this.view.rotate,this.pages)&&(this.rotateArmedFor=this.view.rotate,this.rotateTimer=window.setInterval(()=>{if(this.pages<=1)return this.armRotation();this.setPage(O(this.page,this.pages,1)),this.stagger()},this.view.rotate*1e3))}updated(){(M(this.view.rotate,this.pages)?this.view.rotate:0)!==this.rotateArmedFor&&this.isConnected&&this.armRotation()}async pollHealth(){if(v())try{this.health=await Y(),(this.disconnected||this.failures>=3)&&(g.clear(),this.load()),this.failures=0,this.disconnected=!1}catch{this.failures+=1,this.failures>=3&&(this.disconnected=!0)}}layoutChoices(){const e=this.phone.matches?Ce:Pe;return e.some(([t,i])=>t===this.view.cols&&i===this.view.rows)?e:[[this.view.cols,this.view.rows],...e]}get pageSize(){return this.view.cols*this.view.rows}stagger(){window.clearTimeout(this.staggerTimer),this.started=0;const e=()=>{this.started<this.pageSize&&(this.started+=1,this.staggerTimer=window.setTimeout(e,ue))};e()}get selected(){const e=this.view.view?this.saved?.cameras??[]:this.view.cameras,t=ye(this.cams??[],this.view.filter,this.area.floorIds,this.rooms);if(this.view.view&&!this.saved)return[];if(!e.length)return t.filter(a=>le(a));const i=new Map(t.map(a=>[a.id,a]));return e.map(a=>i.get(a)).filter(a=>!!a)}get area(){return $e(this.view.filter.area,this.floors,this.rooms)}get pages(){return N(this.selected.length,this.pageSize)}tick(){const e=new Date;this.clock={time:X(e),date:e.toLocaleDateString(G(),{weekday:"long",day:"numeric",month:"long"})},Date.now()-this.touchedAt>=Ee&&this.setAttribute("data-idle","")}async load(){if(v())try{const[e,t]=await Promise.all([I(),J()]);this.cams=e.cameras.filter(i=>i.enabled&&i.recorder_enabled!==!1),this.floors=e.floors??[],this.rooms=e.rooms??[],this.settings=t,this.restartSnapTimer(),this.view=f(u(t),t,this.saved),this.view.view&&this.saved?.id!==this.view.view?await this.loadView():this.startRotation()}catch{this.cams=[]}}async refreshCameras(){if(v()){try{const e=await I();if(!this.isConnected)return;g.clear(de(this.cams,e.cameras)),this.cams=z(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.floors=z(this.floors,e.floors??[]),this.rooms=z(this.rooms,e.rooms??[])}catch{}this.view.view&&this.isConnected&&this.loadView(!0)}}renderHealth(e){const t=e.items.filter(r=>r.status!=="ok"),i=[...new Set([...t.filter(r=>r.status==="error"),...t].map(r=>r.recorder_name||r.label))],a=`${n("מערכת:")} ${E[e.status]}`;return l`<span class="pill" data-kiosk-health data-status=${e.status} role="status" aria-label=${[a,...t.map(r=>r.label)].join(" · ")} title=${t.map(r=>r.label).join(" · ")||p}
      ><span class="words"><span>${a}${i.length?" ·":""}</span>${i.length?l`<span class="what" dir="auto" data-kiosk-health-first>${i[0]}</span>`:p}${i.length>1?l`<span data-kiosk-health-more>${n("ועוד {n}",{n:i.length-1})}</span>`:p}</span></span>`}renderSystemTile(){const e=he(this.health?.status??null,this.disconnected),t=e.key==="offline"?n("אין קשר"):e.key==="unknown"?"—":E[e.key];return l`<div class="stat" data-kiosk-system=${e.key}><div class=${`ic ${e.tone}`}><sw-icon name=${e.icon} size=${16}></sw-icon></div><div><b data-word>${t}</b><span>${n("מצב מערכת")}</span></div></div>`}render(){const e=v(),t=S(this.page,this.pages),i=e?this.selected.slice(t*this.pageSize,(t+1)*this.pageSize):[];this.pageIds=i.map(s=>s.id);const a=re.filter(s=>s.state!=="forbidden").slice(0,9),r=e?i.filter(s=>s.status==="online").length:7,c=e?i.filter(s=>s.status==="offline").length:3,w=s=>!this.disconnected&&s.status!=="offline"&&s.live_kind!=="still",k=Q()?Number(this.settings?.["remote.max_live_streams"]??16):null,b=ve(Z(Number(this.settings?.["media.max_live_sessions"]??16),k),this.settings?.["media.wall_live_per_page"],this.pageSize,this.settings?.["media.wall_stills_above"]),F=R(C(this.settings),this.settings?.["media.wall_mse_fallback"]),W=ge(this.settings?.["media.wall_fit"],1),T=i.filter(w).slice(0,b).map(s=>s.id),x=e?this.selected:[],H=Math.min(b,Math.max(0,...Array.from({length:N(x.length,this.pageSize)},(s,m)=>fe(x,this.pageSize,m).items.filter(w).length))),y=this.shed.show({layout:this.pageKey,page:String(t),all:x.map(s=>s.id),order:T,largest:H}),L=s=>w(s)&&!y.has(s.id),_=this.shed.level(T.length),A=_==="fewer"?y.size:null,$=e&&this.cams!==null?this.area:null,P=!!$?.missing;return l`
      <header>
        <sw-brand kind="product" scheme="dark" .h=${24} data-kiosk-product-logo></sw-brand>
        <h1 data-kiosk-title>${this.saved?.name||($?.name?`${n("ניטור חי")} · ${$.name}`:n("ניטור חי"))}</h1>
        <sw-brand kind="company" scheme="dark" .h=${24} .maxw=${120} data-kiosk-company-logo></sw-brand>
        <span class="spacer"></span>
        <sw-badge kind="live" label=${n("{n} מצלמות · {online} חיות",{n:e?this.selected.length:a.length,online:A??r})}></sw-badge>
        ${e&&this.pages>1?l`<span class="kpager" role="group" aria-label=${n("עמודים")} data-kiosk-pager>
          <button type="button" data-kiosk-page-prev aria-label=${n("העמוד הקודם")} title=${n("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pill" data-kiosk-page>${n("עמוד {page}/{pages}",{page:t+1,pages:this.pages})}${this.view.rotate?n(" · כל {rotate} שנ׳",{rotate:this.view.rotate}):""}</span>
          <button type="button" data-kiosk-page-next aria-label=${n("העמוד הבא")} title=${n("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>
        </span>`:p}
        ${e?l`<select class="layout" data-kiosk-layout aria-label=${n("פריסה")} @change=${s=>this.setLayout(s.target.value)}>
          ${this.layoutChoices().map(([s,m])=>l`<option value=${`${s}x${m}`} .selected=${s===this.view.cols&&m===this.view.rows}>${s}×${m} · ${n("{n} מצלמות בעמוד",{n:s*m})}</option>`)}
        </select>`:p}
        <div class="end">
          ${e&&this.health?this.renderHealth(this.health):p}
          <span class="clock" data-kiosk-clock><b>${this.clock.time||"—"}</b><span>${this.clock.date}</span></span>
          <a class="exit" href=${ee("#/live/wall")||!this.view.view?"#/live/wall":Te({id:this.view.view})} data-kiosk-exit title=${n("חזרה למערכת (משתמש קיוסק בלבד נשאר כאן)")}>${n("יציאה")}</a>
        </div>
      </header>
      <div class="call"><sw-incoming-call screen></sw-incoming-call></div>
      ${e&&this.savedMissing?l`<div class="overlay" data-kiosk-view-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("התצוגה השמורה לא נמצאה")}</b><span>${n("ייתכן שנמחקה, או שאינה משותפת איתך.")}</span></div>`:p}
      ${this.disconnected?l`<div class="overlay" data-kiosk-disconnected><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("אין קשר לשרת Arx")}</b><span>${n("הזרמים אינם חיים · מנסה להתחבר מחדש")}</span></div>`:p}
      ${P?l`<div class="gone" role="status" data-kiosk-area-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("האזור לא נמצא")}</b><span>${n("ייתכן שהחדר או הקומה הוסרו, או שאינם משותפים איתך.")}</span></div>`:p}
      <div class="grid" style=${`--cols:${e?this.view.cols:3}`} ?hidden=${P} ?data-paged=${e&&this.pages>1} data-decode=${_||p} @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${()=>this.swipeFrom=null}>
        ${e?i.map((s,m)=>l`<div class="cell"><sw-camera-tile dark data-kiosk-tile data-cam=${s.id} name=${s.name} state=${this.disconnected?"unknown":s.status==="online"?"live":s.status==="offline"?"offline":"unknown"} ?live=${y.has(s.id)&&m<this.started} ?data-kiosk-still=${L(s)} flat caps ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} .stillRefresh=${s.live_kind==="still"&&s.status!=="offline"?s.still_refresh_s??10:0} cameraId=${s.id} profile="sub" autoProfile fastFallback patient transport=${F} fit=${W} poster=${s.status==="offline"?"":te(s.id,L(s)?this.stills.bust(s.id,this.snapBust):void 0)} noDemo></sw-camera-tile></div>`):a.map(s=>l`<div class="cell"><sw-camera-tile dark name=${s.name} state=${s.state} scene=${ne[s.id]??"lobby"} noDemo></sw-camera-tile></div>`)}
      </div>
      <div class="stats">
        <div class="stat"><div class="ic"><sw-icon name="camera" size=${16}></sw-icon></div><div><b>${e?`${r}/${i.length}`:"7/9"}</b><span>${n("מצלמות מחוברות")}</span></div></div>
        <div class="stat"><div class=${`ic ${c?"red":""}`}><sw-icon name="warning" size=${16}></sw-icon></div><div><b>${c}</b><span>${e?n("מצלמות מנותקות"):n("התראות פתוחות")}</span></div></div>
        <div class="stat"><div class="ic"><sw-icon name="building" size=${16}></sw-icon></div><div><b data-kiosk-live-count>${e?A??Math.min(i.length,b):2}</b><span>${e?n("זרמים חיים במקביל"):n("מבנים")}</span></div></div>
        ${e?this.renderSystemTile():l`<div class="stat"><div class="ic green"><sw-icon name="check" size=${16}></sw-icon></div><div><b data-word>${n("חלקי")}</b><span>${n("מצב מערכת · גשר לא רענן")}</span></div></div>`}
      </div>
    `}};o.styles=ie`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      background: var(--sw-video-bg);
      color: var(--sw-on-video);
      padding-block: max(14px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-bottom, 0px));
      padding-inline: max(20px, env(safe-area-inset-right, 0px)) max(20px, env(safe-area-inset-left, 0px));
      --k-gap: 12px;
      gap: var(--k-gap);
      --k-wash: var(--sw-video-hover);
      --k-line: var(--sw-video-line);
      --sw-tile-backdrop: var(--sw-video-bg); /* KIOSK-WALL-2641: what the painted corners of a live tile repaint */
    }
    /* CALL-ON-WALL-KIOSK-2830: a call starts where the header ends, so the state of the system stays in sight; it takes no room of its own.
       When the page is taller than the screen and was scrolled, it stays at the top edge (sticky makes a layer, so the layer is the card's own) */
    .call {
      position: sticky;
      inset-block-start: 0;
      z-index: 2147482000;
      flex: none;
      block-size: 0;
      margin-block-end: calc(-1 * var(--k-gap));
      --call-position: absolute;
      --call-top: 0;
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
    /* WALL-FOLLOWUPS-2660: what does not fit one row goes on to the next (a wall tablet with pages never had the room; the clock and the exit
       left the screen). The system's state, the clock and the exit stay together at the end of their row. */
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2) var(--sw-s-3);
      min-block-size: 48px;
      flex: none;
    }
    .end {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-inline-size: 0;
      max-inline-size: 100%;
      margin-inline-start: auto;
    }
    .pill[data-kiosk-health],
    .pill > .words {
      min-inline-size: 0;
    }
    .pill > .words {
      display: flex;
      gap: 0.5ch;
    }
    .what {
      min-inline-size: 0;
      max-inline-size: 32ch;
      overflow: hidden;
      text-overflow: ellipsis;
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
        --k-gap: 10px;
      }
      .end {
        display: contents; /* the clock has a row of its own here, the state and the exit go where there is room */
      }
      .pill[data-kiosk-health] {
        max-inline-size: 100%;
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
  `;d([h()],o.prototype,"cams",2);d([h()],o.prototype,"floors",2);d([h()],o.prototype,"rooms",2);d([h()],o.prototype,"settings",2);d([h()],o.prototype,"clock",2);d([h()],o.prototype,"page",2);d([h()],o.prototype,"health",2);d([h()],o.prototype,"disconnected",2);d([h()],o.prototype,"view",2);d([h()],o.prototype,"saved",2);d([h()],o.prototype,"savedMissing",2);d([h()],o.prototype,"started",2);o=d([ae("kiosk-wall")],o);export{o as KioskWall};
