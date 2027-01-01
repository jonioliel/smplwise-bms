import{a as B,ac as V,N as v,m as j,bw as q,e as I,O as K,f9 as g,M as Y,j as G,h as X,u as J,g as Q,f as E,p as Z,fa as R,A as p,b as l,fb as ee,fc as te,cV as se,s as ae,fd as ie,n as re,o as h,q as ne}from"./index-BnthiMMC.js";import{d as oe,a as le}from"./catalog-CFpFfbn-.js";import{C as de,i as he,b as ce,m as S,s as pe}from"./wall-refresh-Bxe2HJbt.js";import{t as n}from"./media-KPRejcfV.js";import{w as M,S as we,k as me,s as ve,v as ge,c as T,a as O,r as N,p as W,b as fe,d as ue,e as be,K as ke,f as xe}from"./wall-paging-P4Kzk8yn.js";import{f as ye,a as $e,b as ze,r as Se,c as Te}from"./wall-filter-Baanlhbn.js";import{l as Le,w as Ae}from"./views-B9gdtvsN.js";import{D as _e}from"./wall-shortage-Cnr0ppM3.js";import{W as Pe,a as Ce,b as Ie,c as Ee}from"./alarm-state-CS6JerQ_.js";import"./sw-logo-art-PLtEZJxU.js";import"./sub-area-rows-vK1TrscT.js";import"./wall-alarm-B_Sfj_JW.js";var Re=Object.defineProperty,Me=Object.getOwnPropertyDescriptor,d=(e,t,a,i)=>{for(var r=i>1?void 0:i?Me(t,a):t,c=e.length-1,w;c>=0;c--)(w=e[c])&&(r=(i?w(t,a,r):w(r))||r);return i&&r&&Re(t,a,r),r};const D="sw.kiosk.layout",Oe=[[2,2],[3,2],[3,3],[4,3],[4,4],[5,4],[6,4],[6,5],[7,5],[8,5],[8,6]],Ne=[[1,1],[1,2],[1,3],[1,4],[2,2],[2,3]],We={cols:1,rows:3},Ke=10*6e4;function u(e){try{const i=localStorage.getItem(D);if(i){const[r,c]=i.split("x").map(Number);if(r>=1&&c>=1)return{cols:r,rows:c}}}catch{}if(ie())return{...We};const t=Number(e?.["ui.kiosk_cols"]??0),a=Number(e?.["ui.kiosk_rows"]??0);return{cols:t>=1?t:3,rows:a>=1?a:2}}function f(e=u(),t,a){const i=K().params,r=a??e,c=Math.min(8,Math.max(1,Number(i.get("cols")??r.cols)||r.cols)),w=Math.min(6,Math.max(1,Number(i.get("rows")??r.rows)||r.rows));return{cameras:(i.get("cameras")??"").split(",").map(b=>b.trim()).filter(Boolean),cols:c,rows:w,rotate:xe(i.get("rotate"),t?.["ui.kiosk_rotate_s"]),view:(i.get("view")??"").trim(),filter:Te(i)}}let o=class extends B{constructor(){super(...arguments),this.phone=new V(this),this.alarm=new Pe(this,()=>v()&&!!j.me?.wall),this.cams=null,this.floors=[],this.rooms=[],this.settings=null,this.clock={time:"",date:""},this.touchedAt=Date.now(),this.onTouch=()=>{this.touchedAt=Date.now(),this.removeAttribute("data-idle")},this.page=0,this.health=null,this.disconnected=!1,this.view=f(),this.failures=0,this.poller=new q(this),this.shed=new _e(this,{name:"kiosk wall",transport:()=>M(I(this.settings),this.settings?.["media.wall_mse_fallback"])}),this.saved=null,this.savedMissing=!1,this.onHash=()=>{const e=this.view.view;this.view=f(u(this.settings),this.settings,this.view.view&&this.saved?.id===this.view.view?this.saved:null),this.view.view!==e&&this.loadView(),this.page=this.restorePage(),this.startRotation()},this.viewRetry=0,this.viewTries=0,this.snapBust=Date.now(),this.stills=new we(()=>this.requestUpdate()),this.pageIds=[],this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||this.pages<=1||e.composedPath().some(a=>a instanceof HTMLElement&&/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)))return;const t=me(e.key,getComputedStyle(this).direction!=="ltr");t&&(e.preventDefault(),this.turnPage(t))},this.swipeFrom=null,this.onSwipeStart=e=>{this.swipeFrom=e.pointerType==="mouse"||this.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const a=ve(e.clientX-t.x,e.clientY-t.y,getComputedStyle(this).direction!=="ltr");a&&this.turnPage(a)},this.rotateArmedFor=0,this.started=0,this.staggerTimer=0}async loadView(e=!1){const t=this.view.view;if(window.clearTimeout(this.viewRetry),e||(this.savedMissing=!1,this.viewTries=0),!t||!v()){this.saved=null;return}let a;try{const i=(await Le()).views.find(r=>r.id===t);if(this.view.view!==t||!this.isConnected)return;this.viewTries=0,a=i?{id:i.id,name:i.name,cameras:i.cameras,cols:i.cols,rows:i.rows}:null,this.savedMissing=!i}catch{if(this.view.view!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),ge(this.viewTries++));return}e&&JSON.stringify(a)===JSON.stringify(this.saved)||(this.saved=a,this.view=f(u(this.settings),this.settings,this.saved),this.page=this.restorePage(),this.startRotation())}setLayout(e){const[t,a]=e.split("x").map(Number);if(!(t>=1&&a>=1))return;try{localStorage.setItem(D,`${t}x${a}`)}catch{}const i=new URLSearchParams(K().params);i.set("cols",String(t)),i.set("rows",String(a)),window.location.replace(`#/kiosk/all?${i.toString()}`)}get pageKey(){return`sw.kiosk.page:${this.view.view?`view:${this.view.view}`:this.view.cameras.join(",")}${ye(this.view.filter)?`|${$e(this.view.filter).toString()}`:""}|${this.view.cols}x${this.view.rows}`}restorePage(){try{const e=Number(localStorage.getItem(this.pageKey)??"0");return Number.isFinite(e)&&e>=0?e:0}catch{return 0}}setPage(e){this.page=T(e,this.pages);try{localStorage.setItem(this.pageKey,String(this.page))}catch{}}connectedCallback(){super.connectedCallback(),g.clear(),this.page=this.restorePage(),this.tick(),this.timer=window.setInterval(()=>this.tick(),1e3),this.unsubscribe=Y(e=>{e.mode==="api"&&this.alarm.refresh(),e.mode==="api"&&this.cams===null?this.load():e.mode!=="loading"&&this.requestUpdate()}),window.addEventListener("hashchange",this.onHash),window.addEventListener("keydown",this.onKeyDown),this.addEventListener("pointerdown",this.onTouch),this.startRotation(),this.pollHealth(),this.healthTimer=window.setInterval(()=>void this.pollHealth(),15e3),this.poller.every("cameras",de,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.disconnected}),this.restartSnapTimer()}restartSnapTimer(){this.isConnected&&this.poller.every("snap",G(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(this.pageIds))}turnPage(e){const t=e==="first"?0:e==="last"?this.pages-1:O(T(this.page,this.pages),this.pages,e);this.setPage(t),g.clear(),this.startRotation()}disconnectedCallback(){window.clearTimeout(this.staggerTimer),super.disconnectedCallback(),window.clearInterval(this.timer),window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,window.clearInterval(this.healthTimer),this.stills.cancel(),window.clearTimeout(this.viewRetry),window.removeEventListener("hashchange",this.onHash),window.removeEventListener("keydown",this.onKeyDown),this.removeEventListener("pointerdown",this.onTouch),this.unsubscribe?.()}startRotation(){this.armRotation(),this.stagger()}armRotation(){window.clearInterval(this.rotateTimer),this.rotateTimer=void 0,this.rotateArmedFor=0,N(this.view.rotate,this.pages)&&(this.rotateArmedFor=this.view.rotate,this.rotateTimer=window.setInterval(()=>{if(this.pages<=1)return this.armRotation();this.setPage(O(this.page,this.pages,1)),this.stagger()},this.view.rotate*1e3))}updated(){(N(this.view.rotate,this.pages)?this.view.rotate:0)!==this.rotateArmedFor&&this.isConnected&&this.armRotation()}async pollHealth(){if(v())try{this.health=await X(),(this.disconnected||this.failures>=3)&&(g.clear(),this.load()),this.failures=0,this.disconnected=!1}catch{this.failures+=1,this.failures>=3&&(this.disconnected=!0)}}layoutChoices(){const e=this.phone.matches?Ne:Oe;return e.some(([t,a])=>t===this.view.cols&&a===this.view.rows)?e:[[this.view.cols,this.view.rows],...e]}get pageSize(){return this.view.cols*this.view.rows}stagger(){window.clearTimeout(this.staggerTimer),this.started=0;const e=()=>{this.started<this.pageSize&&(this.started+=1,this.staggerTimer=window.setTimeout(e,ke))};e()}get selected(){const e=this.view.view?this.saved?.cameras??[]:this.view.cameras,t=ze(this.cams??[],this.view.filter,this.area.floorIds,this.rooms);if(this.view.view&&!this.saved)return[];if(!e.length)return t.filter(i=>he(i));const a=new Map(t.map(i=>[i.id,i]));return e.map(i=>a.get(i)).filter(i=>!!i)}get area(){return Se(this.view.filter.area,this.floors,this.rooms)}get pages(){return W(this.selected.length,this.pageSize)}tick(){const e=new Date;this.clock={time:Q(e),date:e.toLocaleDateString(J(),{weekday:"long",day:"numeric",month:"long"})},Date.now()-this.touchedAt>=Ke&&this.setAttribute("data-idle","")}async load(){if(v())try{const[e,t]=await Promise.all([E(),Z()]);this.cams=e.cameras.filter(a=>a.enabled&&a.recorder_enabled!==!1),this.floors=e.floors??[],this.rooms=e.rooms??[],this.settings=t,this.restartSnapTimer(),this.view=f(u(t),t,this.saved),this.view.view&&this.saved?.id!==this.view.view?await this.loadView():this.startRotation()}catch{this.cams=[]}}async refreshCameras(){if(v()){try{const e=await E();if(!this.isConnected)return;g.clear(ce(this.cams,e.cameras)),this.cams=S(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.floors=S(this.floors,e.floors??[]),this.rooms=S(this.rooms,e.rooms??[])}catch{}this.view.view&&this.isConnected&&this.loadView(!0)}}renderHealth(e){const t=e.items.filter(r=>r.status!=="ok"),a=[...new Set([...t.filter(r=>r.status==="error"),...t].map(r=>r.recorder_name||r.label))],i=`${n("מערכת:")} ${R[e.status]}`;return l`<span class="pill" data-kiosk-health data-status=${e.status} role="status" aria-label=${[i,...t.map(r=>r.label)].join(" · ")} title=${t.map(r=>r.label).join(" · ")||p}
      ><span class="words"><span>${i}${a.length?" ·":""}</span>${a.length?l`<span class="what" dir="auto" data-kiosk-health-first>${a[0]}</span>`:p}${a.length>1?l`<span data-kiosk-health-more>${n("ועוד {n}",{n:a.length-1})}</span>`:p}</span></span>`}renderSystemTile(){const e=pe(this.health?.status??null,this.disconnected),t=e.key==="offline"?n("אין קשר"):e.key==="unknown"?"—":R[e.key];return l`<div class="stat" data-kiosk-system=${e.key}><div class=${`ic ${e.tone}`}><sw-icon name=${e.icon} size=${16}></sw-icon></div><div><b data-word>${t}</b><span>${n("מצב מערכת")}</span></div></div>`}render(){const e=v(),t=T(this.page,this.pages),a=e?this.selected.slice(t*this.pageSize,(t+1)*this.pageSize):[];this.pageIds=a.map(s=>s.id);const i=oe.filter(s=>s.state!=="forbidden").slice(0,9),r=e?a.filter(s=>s.status==="online").length:7,c=e?a.filter(s=>s.status==="offline").length:3,w=s=>!this.disconnected&&s.status!=="offline"&&s.live_kind!=="still",b=ee()?Number(this.settings?.["remote.max_live_streams"]??16):null,k=fe(te(Number(this.settings?.["media.max_live_sessions"]??16),b),this.settings?.["media.wall_live_per_page"],this.pageSize,this.settings?.["media.wall_stills_above"]),F=M(I(this.settings),this.settings?.["media.wall_mse_fallback"]),H=ue(this.settings?.["media.wall_fit"],1),L=a.filter(w).slice(0,k).map(s=>s.id),x=e?this.selected:[],U=Math.min(k,Math.max(0,...Array.from({length:W(x.length,this.pageSize)},(s,m)=>be(x,this.pageSize,m).items.filter(w).length))),y=this.shed.show({layout:this.pageKey,page:String(t),all:x.map(s=>s.id),order:L,largest:U}),A=s=>w(s)&&!y.has(s.id),_=this.shed.level(L.length),P=_==="fewer"?y.size:null,$=e&&this.cams!==null?this.area:null,C=!!$?.missing,z=this.alarm.now;return l`
      <header>
        <sw-brand kind="product" scheme="dark" .h=${24} data-kiosk-product-logo></sw-brand>
        <h1 data-kiosk-title>${this.saved?.name||($?.name?`${n("ניטור חי")} · ${$.name}`:n("ניטור חי"))}</h1>
        <sw-brand kind="company" scheme="dark" .h=${24} .maxw=${120} data-kiosk-company-logo></sw-brand>
        <span class="spacer"></span>
        <sw-badge kind="live" label=${n("{n} מצלמות · {online} חיות",{n:e?this.selected.length:i.length,online:P??r})}></sw-badge>
        ${e&&this.pages>1?l`<span class="kpager" role="group" aria-label=${n("עמודים")} data-kiosk-pager>
          <button type="button" data-kiosk-page-prev aria-label=${n("העמוד הקודם")} title=${n("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pill" data-kiosk-page>${n("עמוד {page}/{pages}",{page:t+1,pages:this.pages})}${this.view.rotate?n(" · כל {rotate} שנ׳",{rotate:this.view.rotate}):""}</span>
          <button type="button" data-kiosk-page-next aria-label=${n("העמוד הבא")} title=${n("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>
        </span>`:p}
        ${e?l`<select class="layout" data-kiosk-layout aria-label=${n("פריסה")} @change=${s=>this.setLayout(s.target.value)}>
          ${this.layoutChoices().map(([s,m])=>l`<option value=${`${s}x${m}`} .selected=${s===this.view.cols&&m===this.view.rows}>${s}×${m} · ${n("{n} מצלמות בעמוד",{n:s*m})}</option>`)}
        </select>`:p}
        <div class="end">
          ${Ce(z)}
          ${e&&this.health?this.renderHealth(this.health):p}
          <span class="clock" data-kiosk-clock><b>${this.clock.time||"—"}</b><span>${this.clock.date}</span></span>
          <a class="exit" href=${se("#/live/wall")||!this.view.view?"#/live/wall":Ae({id:this.view.view})} data-kiosk-exit title=${n("חזרה למערכת (משתמש קיוסק בלבד נשאר כאן)")}>${n("יציאה")}</a>
        </div>
      </header>
      <div class="call"><sw-incoming-call screen></sw-incoming-call></div>
      ${e&&this.savedMissing?l`<div class="overlay" data-kiosk-view-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("התצוגה השמורה לא נמצאה")}</b><span>${n("ייתכן שנמחקה, או שאינה משותפת איתך.")}</span></div>`:p}
      ${this.disconnected?l`<div class="overlay" data-kiosk-disconnected><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("אין קשר לשרת Arx")}</b><span>${n("הזרמים אינם חיים · מנסה להתחבר מחדש")}</span></div>`:p}
      ${C?l`<div class="gone" role="status" data-kiosk-area-missing><span class="mark"><sw-icon name="warning" size=${28}></sw-icon></span><b>${n("האזור לא נמצא")}</b><span>${n("ייתכן שהחדר או הקומה הוסרו, או שאינם משותפים איתך.")}</span></div>`:p}
      <div class="grid" style=${`--cols:${e?this.view.cols:3}`} ?hidden=${C} ?data-paged=${e&&this.pages>1} data-decode=${_||p} @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${()=>this.swipeFrom=null}>
        ${e?a.map((s,m)=>l`<div class="cell"><sw-camera-tile dark data-kiosk-tile data-cam=${s.id} name=${s.name} state=${this.disconnected?"unknown":s.status==="online"?"live":s.status==="offline"?"offline":"unknown"} ?live=${y.has(s.id)&&m<this.started} ?data-kiosk-still=${A(s)} flat caps ?lean=${this.shed.state.lean} @player-status=${this.shed.onPlayerStatus} @player-decode=${this.shed.onPlayerDecode} .stillRefresh=${s.live_kind==="still"&&s.status!=="offline"?s.still_refresh_s??10:0} cameraId=${s.id} profile="sub" autoProfile fastFallback patient transport=${F} fit=${H} poster=${s.status==="offline"?"":ae(s.id,A(s)?this.stills.bust(s.id,this.snapBust):void 0)} noDemo></sw-camera-tile></div>`):i.map(s=>l`<div class="cell"><sw-camera-tile dark name=${s.name} state=${s.state} scene=${le[s.id]??"lobby"} noDemo></sw-camera-tile></div>`)}
      </div>
      <div class="stats" ?data-alarm-bar=${z?.show==="bar"}>
        ${Ie(z)}
        <div class="stat"><div class="ic"><sw-icon name="camera" size=${16}></sw-icon></div><div><b>${e?`${r}/${a.length}`:"7/9"}</b><span>${n("מצלמות מחוברות")}</span></div></div>
        <div class="stat"><div class=${`ic ${c?"red":""}`}><sw-icon name="warning" size=${16}></sw-icon></div><div><b>${c}</b><span>${e?n("מצלמות מנותקות"):n("התראות פתוחות")}</span></div></div>
        <div class="stat"><div class="ic"><sw-icon name="building" size=${16}></sw-icon></div><div><b data-kiosk-live-count>${e?P??Math.min(a.length,k):2}</b><span>${e?n("זרמים חיים במקביל"):n("מבנים")}</span></div></div>
        ${e?this.renderSystemTile():l`<div class="stat"><div class="ic green"><sw-icon name="check" size=${16}></sw-icon></div><div><b data-word>${n("חלקי")}</b><span>${n("מצב מערכת · גשר לא רענן")}</span></div></div>`}
      </div>
    `}};o.styles=[Ee,re`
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
    :host([data-idle]) :is(header, .stats):has([data-al='alarm']) {
      opacity: 1;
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
    /* WALL-ALARM-STATE-2870: the bar of the alarm leads the counters; where five do not fit it has a row of its own */
    .stats[data-alarm-bar] {
      grid-template-columns: minmax(max-content, 1.7fr) repeat(4, minmax(0, 1fr));
    }
    .albar bdi {
      max-inline-size: 16ch;
    }
    @media (max-width: 75em) {
      .stats[data-alarm-bar] {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }
      .albar {
        grid-column: 1 / -1;
      }
      .albar bdi {
        max-inline-size: none;
      }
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
      overflow-wrap: break-word; /* a longer language takes a second line on a tablet: a label is never cut */
      text-wrap: balance;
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
      .stats[data-alarm-bar] {
        grid-template-columns: repeat(2, minmax(0, 1fr));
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
      .stats[data-alarm-bar] {
        flex-wrap: wrap;
      }
      .albar {
        flex: 1 0 100%;
      }
      .stats[data-alarm-bar] .stat {
        flex: 1 1 40%;
      }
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
  `];d([h()],o.prototype,"cams",2);d([h()],o.prototype,"floors",2);d([h()],o.prototype,"rooms",2);d([h()],o.prototype,"settings",2);d([h()],o.prototype,"clock",2);d([h()],o.prototype,"page",2);d([h()],o.prototype,"health",2);d([h()],o.prototype,"disconnected",2);d([h()],o.prototype,"view",2);d([h()],o.prototype,"saved",2);d([h()],o.prototype,"savedMissing",2);d([h()],o.prototype,"started",2);o=d([ne("kiosk-wall")],o);export{o as KioskWall};
