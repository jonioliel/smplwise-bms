import{a as ce,aY as he,en as de,a1 as pe,eL as ue,af as S,jC as we,jD as ge,jE as fe,fb as me,eM as ve,eO as V,ji as be,b4 as $e,eH as Q,p as ye,q as j,jF as xe,A as h,bp as U,ae as ke,b as o,o as F,a8 as $,jG as Se,jH as Ce,jI as ze,jJ as Me,jK as _e,eP as Ee,f as Te,eI as Pe,eK as Fe,eJ as R,j as Re,z as K,k as u,m as Ie}from"./index-CszqL6SV.js";import{S as Oe,n as Le,o as Ae,k as Be,s as Ke,q as Y,v as Ne,d as X,t as I,C as De,u as He,x as qe,y as G,m as O,z as We,A as Ve,B as Qe,D as je,E as Ue,F as Ye,G as J,H as Xe,f as L,I as E,J as Ge,K as Je,g as Ze,L as et,w as tt,h as st,M as it,N as at,b as rt,O as T,P as A,Q as Z,a as ot,R as nt,T as ee,U as lt}from"./wall-filter-BA2a8B62.js";import{b as ct}from"./bubble-chrome-epBpUwAI.js";import{K as ht,a as dt,b as pt,w as ut,k as C,c as wt,d as gt}from"./wall-phone-bar-DgJknC0J.js";import{t as s}from"./live-DjMMisOb.js";import{l as ft}from"./views-DLc-GTur.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-CFhR5t8_.js";function mt(e,t){const i=[];let r=0,a=0;for(const c of e){const l=Math.min(Math.max(1,c),t);a+l>t&&(r+=1,a=0),i.push({row:r,col:a}),a+=l}return i}function vt(e,t){const i=mt(e,t);return i.length?i[i.length-1].row+1:0}var bt=Object.defineProperty,$t=Object.getOwnPropertyDescriptor,p=(e,t,i,r)=>{for(var a=r>1?void 0:r?$t(t,i):t,c=e.length-1,l;c>=0;c--)(l=e[c])&&(a=(r?l(t,i,a):l(a))||a);return r&&a&&bt(t,i,a),a};const B="sw.wall.quality";function yt(){try{const e=localStorage.getItem(B);return e==="main"||e==="sub"?e:"auto"}catch{return"auto"}}const xt=8,kt=8,te=()=>window.innerWidth<768?kt:xt,St=8,se="sw.wall.count",ie=[{id:"all",label:s("כל המצלמות")},{id:"outside",label:s("חוץ")},{id:"inside",label:s("פנים")},{id:"night",label:s("לילה")}];let d=class extends ce{constructor(){super(...arguments),this.bubbleSkin=new he(this),this.tabsMode=new de(this,"security"),this.phone=new pe(this),this.cameras="",this.fromMap=!1,this.savedView="",this.viewCams=null,this.viewChoice=0,this.viewMissing=!1,this.count=4,this.stream=yt(),this.liveSet=new Set,this.snapBust=Date.now(),this.stills=new Oe(()=>this.requestUpdate()),this.pageIds=[],this.poller=new ue(this),this.inView=new Set,this.refused=new Map,this.wanted=new Set,this.graceTimers=new Map,this.liveOrder=[],this.liveCap=16,this.capNote=null,this.ioMargin=-1,this.ioFull=!1,this.observed=new WeakSet,this.view="all",this.page=0,this.full=!1,this.pageInfo={page:0,pages:1,from:0,to:0,total:0},this.swipeFrom=null,this.swiped=!1,this.cams=null,this.recorders=[],this.recorderFilter=(()=>{try{return localStorage.getItem("sw.wall.recorder")??""}catch{return""}})(),this.areaFilter=(()=>{try{return localStorage.getItem("sw.wall.area")??""}catch{return""}})(),this.floors=[],this.query="",this.settings=null,this.error="",this.posterBust=Date.now(),this.canManage=!1,this.editingRows=null,this.dialogError="",this.dialogBusy=!1,this.editingOriginal=new Map,this.allCams=[],this.colsOverride=(()=>{try{return Number(localStorage.getItem("sw.wall.cols")??0)||0}catch{return 0}})(),this.keyHintText="",this.hintTimer=0,this.hintHideTimer=0,this.hintKey=null,this.hintStart=null,this.onKeyPress=e=>{this.hintKey=null,window.clearTimeout(this.hintTimer);const t=this.keyOf(e);t&&(this.hintStart={x:e.clientX,y:e.clientY},this.hintTimer=window.setTimeout(()=>{this.hintKey=t,this.keyHintText=t.getAttribute("data-hint")??"",window.clearTimeout(this.hintHideTimer),this.hintHideTimer=window.setTimeout(()=>this.keyHintText="",ht)},dt))},this.onKeyMove=e=>{this.hintStart&&Math.hypot(e.clientX-this.hintStart.x,e.clientY-this.hintStart.y)>pt&&this.onKeyRelease()},this.onKeyRelease=()=>{window.clearTimeout(this.hintTimer),this.hintStart=null},this.onKeyClick={handleEvent:e=>{this.hintKey&&this.keyOf(e)===this.hintKey&&(e.preventDefault(),e.stopPropagation()),this.hintKey=null},capture:!0},this.onKeyMenu=e=>{this.keyOf(e)&&e.preventDefault()},this.box={w:0,h:0},this.measure=()=>{const e=this.renderRoot.querySelector(".grid");if(!e)return;const t=Math.round(e.clientWidth),i=e.getBoundingClientRect(),r=[];for(let w=e.nextElementSibling;w;w=w.nextElementSibling)r.push({bottom:w.getBoundingClientRect().bottom,position:getComputedStyle(w).position});const a=Le(i.bottom,r),c=this.full?St:24,l=Math.round(window.innerHeight-i.top-a-c);(t!==this.box.w||l!==this.box.h)&&(this.box={w:t,h:l})},this.viewRetry=0,this.viewTries=0,this.typedQuery=Ae(e=>this.setQuery(e),lt),this.offScreenEdit=null,this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.composedPath().some(c=>c instanceof HTMLElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(c.tagName)||c.isContentEditable||c.tagName==="SW-DIALOG"||c.getAttribute("role")==="listbox"))||this.editingRows)return;if(e.key==="Escape"&&this.full){e.preventDefault(),this.setFull(!1);return}const r=this.pageInfo.pages;if(r<=1)return;const a=Be(e.key,this.rtl);a&&(e.preventDefault(),a==="first"?this.setPage(0):a==="last"?this.setPage(r-1):this.turnPage(a))},this.onSwipeStart=e=>{this.swiped=!1,this.swipeFrom=e.pointerType==="mouse"||this.pageInfo.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const i=Ke(e.clientX-t.x,e.clientY-t.y,this.rtl);i&&(this.swiped=!0,window.setTimeout(()=>this.swiped=!1,400),this.turnPage(i))},this.onSwipeCancel=()=>{this.swipeFrom=null},this.onSwipeClick={handleEvent:e=>{this.swiped&&(this.swiped=!1,e.preventDefault(),e.stopPropagation())},capture:!0},this.onFullscreenChange=()=>{Y("change",this.full,this.wallIsFullscreen(),!!document.fullscreenElement).leaveMode&&(this.full=!1)}}setCols(e){this.colsOverride=e;try{localStorage.setItem("sw.wall.cols",String(e))}catch{}}get phoneBarMode(){return ut(this.settings?.["ui.wall_phone_bar"])}keyOf(e){return e.target?.closest?.("[data-wall-key]")??null}bestFit(e){const{w:t,h:i}=this.box,r=e.reduce((c,l)=>c+l,0);if(!t||i<120||r<1)return null;let a={cols:1,tile:0};for(let c=1;c<=r;c++){const l=this.fitTile(e,c,t,i);l>a.tile&&(a={cols:c,tile:l})}return a.tile>80?{cols:a.cols,tile:Math.floor(a.tile)}:null}fitTile(e,t,i,r){const a=te(),c=(i-a*(t-1))/t;if(r<=120)return c;const l=vt(e.map(g=>Math.min(g,t)),t),w=(r-a*Math.max(0,l-1))/l*(16/9);return Math.min(c,w)}willUpdate(e){this.toggleAttribute("data-full",this.full),e.has("cameras")&&e.get("cameras")!==void 0&&this.setPage(0),e.has("savedView")&&(e.get("savedView")!==void 0&&this.setPage(0),this.viewChoice=0,this.loadView())}async loadView(e=!1){const t=this.savedView;if(window.clearTimeout(this.viewRetry),e||(this.viewMissing=!1,this.viewTries=0),!t||!S()){this.viewCams=null;return}try{const i=(await ft()).views.find(a=>a.id===t);if(this.savedView!==t||!this.isConnected)return;this.viewTries=0;const r=i?{name:i.name,cameras:i.cameras,cols:i.cols,rows:i.rows}:null;JSON.stringify(r)!==JSON.stringify(this.viewCams)&&(this.viewCams=r),this.viewMissing=!i}catch{if(this.savedView!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),Ne(this.viewTries++))}}get explicit(){return!!this.cameras||!!this.savedView}get filter(){return this.explicit?{recorder:"",area:"",query:this.query}:{recorder:this.recorderFilter,area:this.areaFilter,query:this.query}}get picked(){return this.cameras?this.cameras.split(",").filter(Boolean):this.savedView?this.viewCams?.cameras??[]:[]}filteredPool(){if(!this.cams)return null;const e=this.picked,t=X(this.cams,this.filter);if(!e.length)return I(t);if(this.cameras)return t.filter(r=>e.includes(r.id));const i=new Map(t.map(r=>[r.id,r]));return e.map(r=>i.get(r)).filter(r=>!!r)}setArea(e){this.areaFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.area",e)}catch{}}setQuery(e){e!==this.query&&(this.query=e.slice(0,80),this.setPage(0))}clearFilter(){this.typedQuery.cancel(),this.query="",this.setPage(0),!this.explicit&&(this.setRecorder(""),this.setArea(""))}updated(){this.measure(),this.observeTiles(),this.reallocate()}scrollRoot(){let e=this;for(;e;){const t=e.parentElement??e.getRootNode().host??null;if(!t||!(t instanceof Element))return null;const i=getComputedStyle(t).overflowY;if(i==="auto"||i==="scroll"||i==="overlay")return t;e=t}return null}observeTiles(){if(!this.cams||typeof IntersectionObserver>"u")return;const e=Array.from(this.renderRoot.querySelectorAll("sw-camera-tile[data-cam]"));if(!e.length)return;const t=Math.round(e[0].getBoundingClientRect().height)||180;(!this.io||Math.abs(t-this.ioMargin)>40||this.ioFull!==this.full)&&(this.io?.disconnect(),this.observed=new WeakSet,this.ioMargin=t,this.ioFull=this.full,this.io=new IntersectionObserver(i=>this.onIntersect(i),{root:this.full?null:this.scrollRoot(),rootMargin:`${t}px 0px ${t}px 0px`}));for(const i of e)this.observed.has(i)||(this.observed.add(i),this.io.observe(i))}onIntersect(e){for(const t of e){const i=t.target.dataset.cam;if(!i)continue;const r=this.graceTimers.get(i);t.isIntersecting?this.inView.add(i):this.inView.delete(i),t.isIntersecting?(r!==void 0&&window.clearTimeout(r),this.graceTimers.delete(i),this.wanted.add(i)):this.wanted.has(i)&&r===void 0&&this.graceTimers.set(i,window.setTimeout(()=>{this.graceTimers.delete(i),this.wanted.delete(i),this.reallocate()},we))}this.reallocate()}reallocate(){if(!this.cams)return;const e=new Set(this.liveOrder);for(const a of[...this.wanted])e.has(a)||this.wanted.delete(a);const t=Math.min(this.liveCap,this.ceiling??this.liveCap),i=new Set([...this.wanted].filter(a=>!this.refused.has(a))),r=typeof IntersectionObserver>"u"?new Set(this.liveOrder.filter(a=>!this.refused.has(a)).slice(0,t)):ge(this.liveOrder,i,this.liveSet,t);fe(r,this.liveSet)||(this.liveSet=r)}onPlayerStatus(e){if(e.detail?.code!=="remote_live_cap")return;const r=e.composedPath().find(a=>a instanceof HTMLElement&&a.dataset?.cam)?.dataset.cam;!r||this.refused.has(r)||(this.ceiling=Math.min(this.ceiling??1/0,Math.max(1,this.liveSet.size-(this.liveSet.has(r)?1:0))),this.refused.set(r,window.setTimeout(()=>{this.refused.delete(r),this.refused.size||(this.ceiling=void 0),this.reallocate()},me)),this.reallocate())}restartSnapTimer(){this.isConnected&&this.poller.every("snap",ve(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(this.pageIds))}wallProfile(){return this.stream!=="auto"?this.stream:this.defaultProfile()}defaultProfile(){return V()?this.settings?.["remote.wall_profile"]==="main"?"main":"sub":this.settings?.["media.wall_profile"]??"sub"}setQuality(e){this.stream=e==="main"?"main":e==="sub"?"sub":"auto";try{this.stream==="auto"?localStorage.removeItem(B):localStorage.setItem(B,this.stream)}catch{}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this),window.addEventListener("resize",this.measure),window.addEventListener("keydown",this.onKeyDown),document.addEventListener("fullscreenchange",this.onFullscreenChange),this.offScreenEdit=be({id:"wall-arrange",label:s("סידור הקיר"),icon:"grid",can:()=>S()&&this.canManage&&!!this.cams?.length&&!$e("wall_arrange"),run:()=>this.openSettings()}),this.load(),this.poller.every("poster",6e4,()=>{this.posterBust=Date.now()}),this.poller.every("cameras",De,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.editingRows}),this.restartSnapTimer()}disconnectedCallback(){super.disconnectedCallback(),this.offScreenEdit?.(),this.offScreenEdit=null,this.poller.cancel("poster"),this.poller.cancel("snap"),this.poller.cancel("cameras"),this.typedQuery.cancel(),this.stills.cancel(),window.clearTimeout(this.viewRetry),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet;for(const e of this.graceTimers.values())window.clearTimeout(e);this.graceTimers.clear();for(const e of this.refused.values())window.clearTimeout(e);this.refused.clear(),this.ceiling=void 0,this.inView.clear(),this.wanted.clear(),this.ro?.disconnect(),this.ro=void 0,window.removeEventListener("resize",this.measure),window.removeEventListener("keydown",this.onKeyDown),document.removeEventListener("fullscreenchange",this.onFullscreenChange),this.full&&(this.full=!1),this.swipeFrom=null,window.clearTimeout(this.hintTimer),window.clearTimeout(this.hintHideTimer),this.keyHintText="",this.hintKey=null}get perPage(){return this.savedView?He(this.viewChoice,this.viewCams?.cols??0,this.viewCams?.rows??0):this.count}pickCount(e){if(!this.savedView)return this.setCount(e);this.viewChoice=e,this.setPage(0)}setCount(e){this.count=e,this.setPage(0);try{localStorage.setItem(se,qe(e))}catch{}}async load(){if(S())try{const[e,t]=await Promise.all([Q(),ye()]);if(!this.isConnected)return;this.error="",this.allCams=e.cameras,this.cams=e.cameras.filter(a=>a.enabled&&a.recorder_enabled!==!1),this.recorders=e.recorders??[],this.recorderFilter&&!this.recorders.some(a=>a.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=e.floors??[],this.areaFilter&&!this.floors.some(a=>a.id===this.areaFilter)&&(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync,this.settings=t,this.restartSnapTimer();let i=0;try{i=G(localStorage.getItem(se))}catch{}const r=i||G(String(t["ui.wall_count"]??""));r&&(this.count=r)}catch(e){this.error=j(e)}}async refreshCameras(){if(S()){try{const e=await Q();if(!this.isConnected||this.editingRows)return;this.allCams=e.cameras,this.cams=O(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.recorders=O(this.recorders,e.recorders??[]),this.recorderFilter&&!this.recorders.some(t=>t.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=O(this.floors,e.floors??[]),this.areaFilter&&!this.floors.some(t=>t.id===this.areaFilter)&&(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync}catch{}this.savedView&&this.loadView(!0)}}openSettings(){const e=this.cams??[];this.editingOriginal=We(e),this.editingRows=Ve(e),this.dialogError=""}closeSettings(e){if(this.dialogBusy){const t=e?.currentTarget;t&&(t.open=!0);return}this.editingRows=null,this.dialogError=""}moveRow(e,t){this.editingRows&&(this.editingRows=Qe(this.editingRows,e,t))}setSpan(e,t){this.editingRows&&(this.editingRows=je(this.editingRows,e,t))}setHidden(e,t){this.editingRows&&(this.editingRows=Ue(this.editingRows,e,t))}async saveSettings(){const e=this.editingRows;if(e){this.dialogBusy=!0,this.dialogError="";try{const t=Ye(e,this.editingOriginal,this.allCams);await Promise.all(t.map(i=>xe(i.id,i.body))),this.editingRows=null,await this.load()}catch(t){this.dialogError=j(t),await this.load()}finally{this.dialogBusy=!1}}}renderSettingsDialog(){const e=this.editingRows;if(!e)return h;const t=[{v:1,label:s("1 עמודה")},{v:2,label:s("2 עמודות")},{v:3,label:s("3 עמודות")},{v:4,label:s("4 עמודות")}];return o`<sw-dialog open heading=${s("סידור הקיר")} subheading=${s("סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)")} data-wall-settings-dialog @close=${i=>this.closeSettings(i)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${U(e,i=>i.id,(i,r)=>o`<div class="settings-row ${i.hidden?"is-hidden":""}" data-wall-settings-row=${i.id} ?data-wall-row-hidden=${i.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${s("מוצגת")} data-wall-show=${i.id} .checked=${!i.hidden} @change=${a=>this.setHidden(r,!ke(a))}></sw-toggle>${s("מוצגת")}</label>
            <div class="settings-move">
              <button data-wall-move-up=${i.id} ?disabled=${!J(e,r,-1)} @click=${()=>this.moveRow(r,-1)} aria-label=${s("הזז למעלה")}>↑</button>
              <button data-wall-move-down=${i.id} ?disabled=${!J(e,r,1)} @click=${()=>this.moveRow(r,1)} aria-label=${s("הזז למטה")}>↓</button>
            </div>
            <div class="settings-name">${i.name}</div>
            <sw-field label=${s("רוחב")}><select data-wall-span=${i.id} .value=${String(i.span)} @change=${a=>this.setSpan(r,Number(a.target.value))}>${t.map(a=>o`<option value=${a.v} ?selected=${a.v===i.span}>${a.label}</option>`)}</select></sw-field>
          </div>`)}
      </div>
      ${this.dialogError?o`<div class="err" data-wall-settings-error>${this.dialogError}</div>`:h}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${()=>this.saveSettings()}>${this.dialogBusy?s("שומר…"):s("שמור")}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${()=>this.closeSettings()}>${s("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}setRecorder(e){this.recorderFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.recorder",e)}catch{}}recorderSelect(e){return this.recorders.length<2||this.explicit?h:o`<sw-field slot=${e?"":"actions"} ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="layers">${this.recorderControl(e)}</sw-field>`}areaSelect(e){return this.floors.length<2||this.explicit?h:o`<sw-field slot=${e?"":"actions"} ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="map">${this.areaControl(e)}</sw-field>`}areaControl(e,t=""){return o`<select aria-label=${s("אזור")} data-wall-area title=${t||h} @change=${i=>this.setArea(i.target.value)}>
      <option value="" ?selected=${!this.areaFilter}>${e?s("כל האזורים"):s("אזור: הכול")}</option>
      ${this.floors.map(i=>o`<option value=${i.id} ?selected=${i.id===this.areaFilter}>${i.name}</option>`)}
    </select>`}searchField(e){return e<Xe&&!this.query?h:o`<sw-field slot="actions" type="search" class="wsearch" data-wall-search placeholder=${s("חיפוש מצלמה")} .value=${this.query}
      @input=${t=>this.typedQuery.call(t.target.value??"")} @search-clear=${()=>this.typedQuery.flush("")}></sw-field>`}recorderControl(e,t=""){return o`<select aria-label=${F("videoCopy.recorder")} data-wall-recorder title=${t||h} @change=${i=>this.setRecorder(i.target.value)}>
      <option value="" ?selected=${!this.recorderFilter}>${e?s("כל המקליטים"):s("מקליט: הכול")}</option>
      ${this.recorders.map(i=>o`<option value=${i.id} ?selected=${i.id===this.recorderFilter}>${i.name}</option>`)}
    </select>`}renderApi(){const e=this.cams?X(this.cams,this.filter):this.cams,t=e&&I(e),i=e&&t?e.length-t.length:0;if(this.error)return o`<sw-state-panel state="error" hint=${this.error} actionLabel=${s("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.savedView&&this.viewMissing)return o`<sw-state-panel icon="camera" state="empty" heading=${s("התצוגה השמורה לא נמצאה")} hint=${s("ייתכן שנמחקה, או שאינה משותפת איתך.")} actionLabel=${s("כל המצלמות")} data-wall-view-missing @action=${()=>$("/live/wall")}></sw-state-panel>`;if(!t||!e||this.savedView&&!this.viewCams)return o`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.length&&L(this.filter)&&this.cams?.length)return o`<sw-state-panel icon="camera" state="empty" heading=${s("אין מצלמות שמתאימות לסינון")} actionLabel=${s("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;if(!t.length&&i)return o`<sw-state-panel icon="camera" state="empty" heading=${s("כל המצלמות מוסתרות בקיר")} data-wall-all-hidden></sw-state-panel>`;if(!t.length)return o`<sw-state-panel icon="camera" state="empty" heading=${s("אין מצלמות זמינות")} hint=${s("המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.")}><div style="margin-block-start:10px"><sw-button @click=${()=>$("/system/devices")}>${s("למצלמות")}</sw-button></div></sw-state-panel>`;if(!Se())return o`<sw-state-panel icon="camera" state="empty" heading=${Ce} hint=${ze} actionLabel=${Me} data-webrtc-required @action=${()=>window.location.hash=_e}></sw-state-panel>`;const r=this.picked,a=this.filteredPool()??[];if(!a.length&&L(this.filter))return o`<sw-state-panel icon="camera" state="empty" heading=${s("אין מצלמות שמתאימות לסינון")} actionLabel=${s("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;const c=E(this.settings?.["ui.wall_layout_max"]),l=this.cameras?Math.min(Math.max(1,a.length),c):Ge(this.perPage,a.length,c),w=Je(a,l,this.page),g=w.items;this.pageIds=g.map(n=>n.id),this.pageInfo={page:w.page,pages:w.pages,from:w.from,to:w.to,total:a.length};const N=n=>Math.max(1,Math.min(n.grid_col_span,4)),y=g.map(N);if(w.pages>1)for(;y.length<l;)y.push(1);const z=window.innerWidth>=768?this.bestFit(y):null,m=this.colsOverride?Math.min(this.colsOverride,Math.max(1,y.length)):z?z.cols:l===1?1:l===2||l<=4?2:l<=9?3:l<=16?4:l<=25?5:6,D=!this.colsOverride&&window.innerWidth<768?Math.min(m,2):m;let f=z&&!this.colsOverride?z:null;if(this.box.w&&(this.colsOverride||!f)){const n=this.fitTile(y.map(k=>Math.min(k,D)),m,this.box.w,window.innerWidth<768?0:this.box.h);n>80&&Number.isFinite(n)&&(f={cols:m,tile:Math.floor(n)})}const P=f&&(this.colsOverride||window.innerWidth>=768)?f.tile:0,ae=te(),M=V()?Number(this.settings?.["remote.max_live_streams"]??16):null,re=Ee(this.settings?.["media.max_live_sessions"]??16,M),v=Ze(re,this.settings?.["media.wall_live_per_page"],l,this.settings?.["media.wall_stills_above"]),x=n=>n.status!=="offline"&&n.can_view_live!==!1,_=n=>n.live_kind==="still";this.liveOrder=g.filter(n=>x(n)&&!_(n)).map(n=>n.id),this.liveCap=v;const H=et(this.wallProfile(),l),q=tt(Te(this.settings),this.settings?.["media.wall_mse_fallback"]),oe=this.settings?.["media.wall_fit"],ne=Number(this.settings?.["media.max_live_sessions"]??16);return this.capNote=this.liveOrder.length>v?{live:v,of:this.liveOrder.length,where:M!=null&&M<=ne&&v===M?s("גישה מרחוק"):s("מדיה")}:null,o`
      <div class="grid ${f?"fit":""}" style="--cols:${m};--tile:${f?`${f.tile}px`:"auto"}" data-wall-cols=${m} ?data-wall-cols-manual=${!!this.colsOverride}
        ?data-paged=${w.pages>1} data-wall-page-index=${w.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${U(g,n=>n.id,n=>{const k=x(n)&&!_(n)&&this.liveSet.has(n.id),b=Math.min(N(n),D),W=b>1?P?`${b*P+(b-1)*ae} / ${P*9/16}`:`${16*b} / 9`:"";return o`<sw-camera-tile
            name=${n.name}
            state=${n.status==="online"?"live":n.status==="offline"?"offline":"unknown"}
            data-cam=${n.id}
            ?live=${k}
            ?snapshotOnly=${x(n)&&!k}
            .stillRefresh=${_(n)&&x(n)?n.still_refresh_s??10:0}
            cameraId=${n.id}
            profile=${H}
            ?autoProfile=${this.stream==="auto"}
            fastFallback
            transport=${q}
            .encoding=${n.encoding??null}
            poster=${n.status==="offline"?"":Pe(n.id,_(n)?void 0:x(n)&&!k&&this.inView.has(n.id)?this.stills.bust(n.id,this.snapBust):this.posterBust)}
            ?compact=${l>=9}
            arrival="short"
            @player-status=${le=>this.onPlayerStatus(le)}
            fit=${st(oe,b)}
            style=${`grid-column: span ${b}${W?`; aspect-ratio: ${W}`:""}`}
            @click=${()=>$(`/live/cameras/${n.id}`)}></sw-camera-tile>`})}
      </div>
      ${this.phone.matches&&!this.full?this.renderPager("below"):h}
      ${r.length?o`<div class="note" data-wall-picked>${this.cameras?s("מפה: {n} מצלמות שנבחרו",{n:a.length}):s('תצוגה שמורה "{name}": {n} מצלמות',{name:this.viewCams?.name??"",n:a.length})}${a.length<r.length&&!L(this.filter)?` ${s("({n} לא זמינות)",{n:r.length-a.length})}`:""} ·<a href="#/live/wall">${s("כל המצלמות")}</a>${this.fromMap?o` · <a href="#" data-back-to-map @click=${n=>{n.preventDefault(),history.back()}}>${s("חזרה למפה")}</a>`:h}</div>`:h}
      <div class="note">${it(g.length,t.length)} · ${s("פרופיל {profile}",{profile:H==="sub"?s("משני"):s("ראשי")})} · ${s("תעבורה {transport}",{transport:q})} · ${s("מכסת זרמים {n}",{n:v})}${g.length>v?` — ${s("מעבר למכסה מוצג צילום בלבד")}`:""} · ${s("צילומים מתרעננים כל דקה")}${this.capNote?o`${this.phone.matches?o`<br />`:" · "}<span data-wall-cap-note>${this.capNote.live===0?s("עמוד של {n} אריחים: צילומים מתרעננים בלבד",{n:l}):s("מוצגות {live} מצלמות חיות מתוך {of}",{live:this.capNote.live,of:this.capNote.of})} · ${s("המכסה: הגדרות ‹ {where}",{where:this.capNote.where})}</span>`:h}</div>
    `}renderDemo(){const e=at(this.count,R.length),t=R.slice(0,e),i=window.innerWidth>=768?this.bestFit(t.map(()=>1)):null,r=i?i.cols:e===1?1:e===2||e<=4?2:e<=9?3:4;return o`
      <div class="grid ${i?"fit":""}" style="--cols:${r};--tile:${i?`${i.tile}px`:"auto"}">
        ${t.map(a=>o`<sw-camera-tile name=${a.name} meta=${`${a.floor} · ${this.stream==="auto"?e>4?s("משני"):s("ראשי"):this.stream==="main"?s("ראשי"):s("משני")}`} state=${a.state} scene=${Fe[a.id]??"lobby"} ?compact=${e>=9} @click=${()=>$(`/live/cameras/${a.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${s("נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.",{n:e})}</div>
    `}setPage(e){const t=Math.max(0,Math.floor(e)||0);if(t!==this.page){this.page=t,this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet,this.inView.clear();for(const i of this.refused.values())window.clearTimeout(i);this.refused.clear(),this.ceiling=void 0}}turnPage(e){this.setPage(rt(this.pageInfo.page,this.pageInfo.pages,e))}get rtl(){try{return getComputedStyle(this).direction!=="ltr"}catch{return!0}}setFull(e){if(e){this.full=!0;try{this.requestFullscreen?.()?.catch(()=>{})}catch{}return}const t=Y("exit",this.full,this.wallIsFullscreen(),!!document.fullscreenElement);t.leaveMode&&(this.full=!1),t.exitBrowser&&document.exitFullscreen?.()?.catch(()=>{})}wallIsFullscreen(){return this.getRootNode().fullscreenElement===this}renderPager(e){const{page:t,pages:i,from:r,to:a,total:c}=this.pageInfo;if(i<=1)return h;const l=s("מצלמות {from}–{to} מתוך {total}",{from:r,to:a,total:c});return o`<div slot=${e==="toolbar"?"actions":h} class="pager" role="group" aria-label=${s("עמודים")} data-wall-pager data-place=${e}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${s("העמוד הקודם")} title=${s("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${l}>${s("עמוד {page} מתוך {pages}",{page:t+1,pages:i})}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${s("העמוד הבא")} title=${s("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`}renderFullBar(){const{page:e,pages:t}=this.pageInfo;return o`<div class="fullbar" role="toolbar" aria-label=${s("קיר מלא")} data-wall-fullbar>
      ${t>1?o`<button type="button" data-wall-page-prev aria-label=${s("העמוד הקודם")} title=${s("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${s("עמוד {page} מתוך {pages}",{page:e+1,pages:t})}</span>
          <button type="button" data-wall-page-next aria-label=${s("העמוד הבא")} title=${s("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:h}
      <button type="button" data-wall-full-exit aria-label=${s("יציאה מקיר מלא")} title=${s("יציאה מקיר מלא (Esc)")} @click=${()=>this.setFull(!1)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`}countDropdown(e){const t=E(this.settings?.["ui.wall_layout_max"]),{steps:i,all:r}=ee(e,t),a=[...i.map(l=>({id:String(l),label:s("{n} בעמוד",{n:l})})),...r?[{id:T,label:s("כל המצלמות ({n})",{n:e})}]:[]],c=this.cameras?"":A(this.perPage,e,t);return o`<sw-dropdown slot="actions" data-wall-count-dd tall label=${s("מצלמות בעמוד")} icon="grid" placeholder=${s("נבחרו במפה")}
      dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${a} .value=${c} @change=${l=>{this.pickCount(Z(l.detail.id)),this.cameras&&$("/live/wall")}}></sw-dropdown>`}openKiosk(){const e=ot(this.filter);this.savedView?e.set("view",this.savedView):this.cameras&&e.set("cameras",this.cameras);const t=e.toString(),i=`${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${t?`?${t}`:""}`;window.open(i,"_blank","noopener")}columnsDropdown(e,t=!1){const i=nt.map(a=>({id:String(a),label:a===0?s("עמודות אוטו"):a===1?s("עמודה אחת"):s("{n} עמודות",{n:a})})),r=t?C(s("עמודות בקיר"),i.find(a=>a.id===String(this.colsOverride))?.label):"";return o`<sw-dropdown slot=${e?"":"actions"} data-wall-cols-dd tall ?block=${e&&!t} ?icon-only=${t} badge=${t?wt(this.colsOverride):""} ?data-wall-key=${t} data-hint=${r||h}
      label=${s("עמודות בקיר")} icon="grid" dd-style=${this.tabsMode.ddStyle} dd-size=${this.tabsMode.ddSize} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${i} .value=${String(this.colsOverride)} @change=${a=>this.setCols(Number(a.detail.id)||0)}></sw-dropdown>`}get capsuleField(){return this.tabsMode.ddStyle==="capsule"}qualityControl(e){return o`<select aria-label=${s("איכות")} data-wall-quality title=${e} @change=${t=>this.setQuality(t.target.value)}>
        <option value="auto" ?selected=${this.stream==="auto"}>${s("איכות: אוטו")}</option>
        ${["sub","main"].map(t=>o`<option value=${t} ?selected=${this.stream===t}>${s("איכות: {q}",{q:t==="sub"?s("רגילה"):s("גבוהה")})}</option>`)}
      </select>`}pageOptions(e){const t=E(this.settings?.["ui.wall_layout_max"]),{steps:i,all:r}=ee(e,t),a=A(this.perPage,e,t);return o`${i.map(c=>o`<option value=${c} ?selected=${String(c)===a&&!this.cameras}>${s("{n} מצלמות",{n:c})}</option>`)}
      ${r?o`<option value=${T} ?selected=${a===T&&!this.cameras}>${s("כל המצלמות ({n})",{n:e})}</option>`:h}`}countControl(e,t=""){return o`<select aria-label=${s("מספר מצלמות")} data-wall-count-select title=${t||h} @change=${i=>{this.pickCount(Z(i.target.value)),this.cameras&&$("/live/wall")}}>
        ${this.cameras?o`<option value="" selected disabled>${s("נבחרו במפה")}</option>`:h}
        ${this.pageOptions(e)}
      </select>`}kioskKey(e){return o`<button type="button" class="kiosk" data-open-kiosk aria-label=${s("קיוסק")} title=${s("פותח את הקיוסק בלשונית חדשה")} ?data-wall-key=${!!e} data-hint=${e||h} @click=${()=>this.openKiosk()}><sw-icon name="expand" size=${e?20:18}></sw-icon></button>`}renderPhoneBar(e,t){return this.phoneBarMode==="labels"?this.renderPhoneBarLabels(e,t):this.renderPhoneBarIcons(e,t)}renderPhoneBarLabels(e,t){return o`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="labels">
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="camera">${this.qualityControl(s("איכות הקיר במכשיר הזה (נשמרת בדפדפן)"))}</sw-field>
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.countControl(t)}</sw-field>
      ${e?this.columnsDropdown(!0):h}
      ${e?this.recorderSelect(!0):h}
      ${e?this.areaSelect(!0):h}
      ${this.kioskKey("")}
    </div>`}iconKey(e,t,i,r){return o`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${t} title=${t}><sw-icon name=${e} size=${20} aria-hidden="true"></sw-icon>${i?o`<span class="kbadge" aria-hidden="true">${i}</span>`:h}${r}</sw-field>`}renderPhoneBarIcons(e,t){const i=C(s("איכות"),this.stream==="auto"?s("אוטו"):this.stream==="sub"?s("רגילה"):s("גבוהה")),r=A(this.perPage,t,E(this.settings?.["ui.wall_layout_max"])),a=C(s("מספר מצלמות"),this.cameras?s("נבחרו במפה"):r===T?s("כל המצלמות ({n})",{n:t}):s("{n} מצלמות",{n:r})),c=C(F("videoCopy.recorder"),this.recorders.find(w=>w.id===this.recorderFilter)?.name??F("videoCopy.recorderAll")),l=C(s("אזור"),this.floors.find(w=>w.id===this.areaFilter)?.name??s("כל האזורים"));return o`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="icons"
      @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
      ${this.iconKey("aperture",i,"",this.qualityControl(i))}
      ${this.iconKey("camera",a,gt(this.perPage,t,!!this.cameras),this.countControl(t,a))}
      ${e?this.columnsDropdown(!0,!0):h}
      ${e&&this.recorders.length>=2&&!this.explicit?this.iconKey("layers",c,"",this.recorderControl(!0,c)):h}
      ${e&&this.floors.length>=2&&!this.explicit?this.iconKey("map",l,"",this.areaControl(!0,l)):h}
      ${this.kioskKey(s("קיוסק: פותח את הקיוסק בלשונית חדשה"))}
      ${this.keyHintText?o`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>`:h}
    </div>`}render(){const e=S(),t=this.filteredPool(),i=e?t?t.length:0:R.length;e||(this.pageInfo={page:0,pages:1,from:0,to:0,total:i});const r=e?this.renderApi():this.renderDemo();return this.full?o`<div class="full" data-wall-full>${r}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`:o`
      <sw-page heading=${s("כל המצלמות")} subheading=${e?"":`${s("{n} מצלמות",{n:i})} · ${s("תצוגה: {view}",{view:ie.find(a=>a.id===this.view)?.label??""})} · ${s("נתוני הדגמה")}`} wide>
        ${this.phone.matches?this.renderPhoneBar(e,i):h}
        ${this.phone.matches?h:this.renderPager("toolbar")}
        ${this.phone.matches?h:this.countDropdown(i)}
        ${e&&!this.phone.matches?this.columnsDropdown(!1):h}
        ${e||this.phone.matches?h:o`<sw-field slot="actions" ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid"><select aria-label=${s("תצוגה")} @change=${a=>this.view=a.target.value}>${ie.map(a=>o`<option value=${a.id} ?selected=${a.id===this.view}>${a.label}</option>`)}</select></sw-field>`}
        ${this.phone.matches?h:o`<sw-field slot="actions" ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="camera"><select aria-label=${s("איכות")} data-wall-quality title=${s("איכות הקיר במכשיר הזה (נשמרת בדפדפן)")} @change=${a=>this.setQuality(a.target.value)}><option value="auto" ?selected=${this.stream==="auto"}>${s("איכות: אוטו ({q})",{q:this.stream==="auto"?this.wallProfile()==="sub"?s("רגילה"):s("גבוהה"):this.defaultProfile()==="sub"?s("רגילה"):s("גבוהה")})}</option>${["sub","main"].map(a=>o`<option value=${a} ?selected=${this.stream===a}>${s("איכות: {q}",{q:a==="sub"?s("רגילה"):s("גבוהה")})}</option>`)}</select></sw-field>`}
        ${e&&!this.phone.matches?this.recorderSelect(!1):h}
        ${e&&!this.phone.matches?this.areaSelect(!1):h}
        ${e&&!this.phone.matches?this.searchField(this.cams?I(this.cams).length:0):h}
        ${this.phone.matches?h:o`<button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${s("קיר מלא")} title=${s("קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)")} @click=${()=>this.setFull(!0)}><sw-icon name="fit" size=${18}></sw-icon></button>
        <button slot="actions" type="button" class="tbkey" data-open-kiosk aria-label=${s("קיוסק")} title=${s("פותח את הקיוסק בלשונית חדשה")} @click=${()=>this.openKiosk()}><sw-icon name="expand" size=${18}></sw-icon></button>`}
        ${r}
        ${this.renderSettingsDialog()}
      </sw-page>
    `}};d.styles=[Re`
    .layouts {
      display: inline-flex;
    }
    .layouts button {
      border: 0;
      background: transparent;
      font: inherit;
      cursor: pointer;
      padding: 0 6px;
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        color: var(--sw-text);
        background: var(--sw-hover-wash);
      }
    }
    .layouts button:focus-visible,
    .pbar .kiosk:focus-visible,
    .settings-move button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    /* a tile that just lost or gained its stream keeps its place; only the picture inside changes (sw-camera-tile) */
    .grid sw-camera-tile {
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease), opacity var(--sw-t-state) var(--sw-ease);
    }
    sw-field {
      inline-size: 140px;
    }
    sw-field[capsule] {
      inline-size: auto;
      min-inline-size: 180px;
      max-inline-size: 100%;
    }
    .grid {
      display: grid;
      gap: 12px;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      /* Owner decision 2026-09-27: the cameras appear in EXACTLY their saved order, even when a spanned camera
         does not fit at the end of a row and that row ends in a gap. This is the default row auto-placement,
         spelled out on purpose: "dense" (used from the T091 review until this decision) filled such gaps by
         pulling a later, narrower camera up ahead of the wider one, so the wall did not show the saved order.
         The tile sizing (fitTile()) uses the exact row count of this placement - simulateStrictRows(). */
      grid-auto-flow: row;
    }
    /* best fit (0.1.68): the tiles fill the screen as a rectangle - as many columns as make the tiles biggest */
    .grid.fit {
      grid-template-columns: repeat(var(--cols), var(--tile));
      justify-content: center;
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      line-height: 1.5;
    }
    .note a {
      color: var(--sw-accent-text);
      text-decoration: none;
      font-weight: var(--sw-fw-medium);
    }
    .note a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
      border-radius: var(--sw-r-2xs);
    }
    .err {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .settings-rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-block-size: 50vh;
      overflow-y: auto;
    }
    .settings-row {
      display: flex;
      align-items: center;
      gap: 10px;
      border: 1px solid var(--sw-border);
    }
    .settings-move {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .settings-move button {
      font: inherit;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      border-radius: var(--sw-r-2xs);
      inline-size: 24px;
      block-size: 20px;
      line-height: 1;
      cursor: pointer;
    }
    .settings-move button:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .settings-name {
      flex: 1;
    }
    .settings-show {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      cursor: pointer;
      white-space: nowrap;
    }
    /* "לא להציג": dimmed, but every control of the row stays usable (reorder, width, show again) */
    .settings-row.is-hidden {
      opacity: 0.55;
      background: var(--sw-surface-3);
    }
    .settings-row.is-hidden .settings-show {
      opacity: 1;
      color: var(--sw-text);
    }
    /* the phone's toolbar (mobile audit 2026-09-30): quality, count and columns as three compact selects and the kiosk button, one row */
    .pbar {
      display: flex;
      flex-wrap: wrap; /* 2.0.4: with a second recorder the filter makes five controls: they wrap to a second row instead of overflowing at 320 px */
      align-items: center;
      gap: 6px;
      inline-size: 100%;
    }
    /* DROPDOWNFIT-295: every control of the bar has room for its label (basis 150 px: two per row from 330 px, one per row below, the rest wrap); the capsule selects
       and the capsule dropdown share the height / font / ring of the dropdown component, so nothing here sets them. */
    .pbar sw-field {
      flex: 1 1 150px;
      inline-size: auto;
      min-inline-size: 0;
    }
    .pbar sw-field[capsule] {
      min-inline-size: 0;
    }
    .pbar sw-dropdown[block] {
      flex: 1 1 150px;
      min-inline-size: 0;
    }
    .pbar sw-field:not([capsule]) select {
      min-block-size: 44px; /* UXFIX-A11Y-295: 44 px touch target (was 40) */
      padding-inline: 8px;
      font-size: var(--sw-fs-xs);
    }
    .pbar .kiosk {
      flex: none;
      /* SKIN-QA-2403: 44 px in the two-row mode too (it was 40 px there; the icon row already had 44) - the phone's touch target */
      inline-size: 44px;
      block-size: 44px;
      display: grid;
      place-items: center;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      cursor: pointer;
      padding: 0;
    }
    /* WALL-PHONE-TOOLBAR-2401 (owner 04.11 evening): the phone's default toolbar is ONE row of icon keys (wall-phone-bar.ts). A key is a 44 px
       square (46 / 44 / 48 px circle in the capsule style, as the capsule dropdown), the icon in the middle, a short number in the corner where
       there is one; the native select lies over the whole key, invisible, so a tap opens the phone's own picker. No text on a key, so nothing is
       cut and nothing ends in an ellipsis; the full name is the accessible name, the tooltip and the long-press bubble (.khint). */
    .pbar[data-mode='icons'] {
      position: relative;
      flex-wrap: nowrap;
      gap: 8px;
    }
    .pbar[data-mode='icons'] .ikey {
      flex: none;
      position: relative;
      display: grid;
      place-items: center;
      gap: 0;
      box-sizing: border-box;
      inline-size: 44px;
      min-inline-size: 44px;
      block-size: 44px;
      border: 1px solid var(--sw-dd-border, var(--sw-border-strong));
      border-radius: var(--sw-dd-radius, 10px);
      background: var(--sw-dd-bg, var(--sw-surface));
      box-shadow: var(--sw-dd-shadow, var(--sw-shadow-1));
      color: var(--sw-accent-text, var(--sw-accent));
      -webkit-tap-highlight-color: transparent;
      -webkit-touch-callout: none;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    /* SKIN-QA-2403: a picker key sinks on press like the kiosk key and the columns key beside it (the skin's press scale; 1 in the flat
       skins, which draw no press) - it had no pressed state, so a tap on quality / count gave no feedback until the picker opened */
    .pbar[data-mode='icons'] .ikey:active {
      transform: scale(var(--sw-press-scale, 0.95));
    }
    .pbar[data-mode='icons'] .ikey[data-capsule] {
      inline-size: 46px;
      min-inline-size: 46px;
      block-size: 46px;
      border: 2px solid var(--sw-accent);
      border-radius: var(--sw-r-pill);
      background: linear-gradient(180deg, var(--sw-surface-solid) 0%, color-mix(in srgb, var(--sw-accent) 11%, var(--sw-surface-solid)) 100%);
      box-shadow: 0 3px 8px -3px color-mix(in srgb, var(--sw-accent) 42%, transparent), 0 1px 2px color-mix(in srgb, var(--sw-text) 10%, transparent);
    }
    .pbar[data-mode='icons'] .ikey[data-capsule][dd-size='sm'] {
      inline-size: 44px;
      min-inline-size: 44px;
      block-size: 44px;
    }
    .pbar[data-mode='icons'] .ikey[data-capsule][dd-size='lg'] {
      inline-size: 48px;
      min-inline-size: 48px;
      block-size: 48px;
    }
    /* the select covers the key's border too: the whole drawn key (44 px) is the select's box and its touch target */
    .pbar[data-mode='icons'] .ikey > select {
      --_kb: 1px;
      position: absolute;
      inset: calc(-1 * var(--_kb));
      inline-size: calc(100% + 2 * var(--_kb));
      block-size: calc(100% + 2 * var(--_kb));
      min-inline-size: 0;
      min-block-size: 0;
      margin: 0;
      padding: 0;
      border: 0;
      opacity: 0;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
    }
    .pbar[data-mode='icons'] .ikey[data-capsule] > select {
      --_kb: 2px;
    }
    .pbar[data-mode='icons'] .ikey:focus-within {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .pbar[data-mode='icons'] .kbadge {
      position: absolute;
      inset-block-start: -3px;
      inset-inline-end: -3px;
      box-sizing: border-box;
      min-inline-size: 18px;
      block-size: 18px;
      padding-inline: 4px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
      line-height: 18px;
      text-align: center;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 0 0 2px var(--sw-surface);
    }
    .pbar[data-mode='icons'] .kiosk {
      inline-size: 44px;
      block-size: 44px;
      -webkit-touch-callout: none;
      user-select: none;
      -webkit-user-select: none;
    }
    /* the long-press name: under the row, over the wall (it never pushes the tiles down), wraps instead of being cut */
    .pbar .khint {
      position: absolute;
      inset-block-start: calc(100% + 6px);
      inset-inline-start: 0;
      z-index: 5;
      box-sizing: border-box;
      max-inline-size: 100%;
      padding: 6px 10px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-heading);
      /* SKIN-QA-2403: the solid surface - the glass skins' --sw-surface is translucent, which made the words see-through (crystal dark:
         3.3:1 on the bubble) */
      color: var(--sw-surface-solid);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.35;
      white-space: normal;
      overflow-wrap: anywhere;
      box-shadow: var(--sw-shadow-2);
      pointer-events: none;
    }
    @media (max-width: 767px) {
      .grid {
        gap: 8px;
      }
      /* a safe default cap on phones so auto layout never crams tiny tiles - but an explicit column
         choice (owner round 4, 1.7) is a deliberate override and wins even here. */
      .grid:not([data-wall-cols-manual]) {
        grid-template-columns: repeat(min(var(--cols), 2), minmax(0, 1fr));
      }
    }
    /* R5-LIVE-297 (the HOMEFABLE method on the wall, the grid and its sizing untouched): the tile count is a real segmented control -
       32 px keys, 13 px bold numerals, the chosen count a filled accent key that reads from across the room; hover tints only under a
       fine pointer and a key sinks on pointer-down; a camera that is down is a filled field at full strength (sw-camera-tile), not
       dimmed; the wall-settings rows are wells, not outlined boxes; the phone's kiosk button is a raised key */
    .layouts button {
      font-variant-numeric: tabular-nums;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      user-select: none;
      -webkit-user-select: none;
      transition: background-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .layouts button.on {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      box-shadow: var(--sw-shadow-primary);
    }
    .layouts button:hover:not(.on) {
      color: var(--sw-text-2);
      background: transparent;
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        color: var(--sw-heading);
        background: var(--sw-surface);
      }
    }
    .layouts button:active {
      transform: scale(var(--sw-press-scale, 0.94));
    }
    .grid sw-camera-tile[state='offline'],
    .grid sw-camera-tile[state='unknown'] {
      opacity: 1;
    }
    .settings-row {
      border-color: transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
    }
    .settings-name {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .pbar .kiosk {
      border-color: var(--sw-border);
      color: var(--sw-heading);
      box-shadow: var(--sw-shadow-1);
      transition: transform var(--sw-t-press) var(--sw-ease-out), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    .pbar .kiosk:active {
      transform: scale(var(--sw-press-scale, 0.95));
      box-shadow: none;
    }
    @media (prefers-reduced-motion: reduce) {
      .layouts button:active,
      .pbar .kiosk:active,
      .pbar[data-mode='icons'] .ikey:active {
        transform: none;
      }
    }
    /* R5-LIVE-297 Fable pass: the tile-count tray is a RAISED control (surface, the first shadow, 36 px keys, 15 px / 800 numerals)
       instead of a flat surface-3 tray; the tile grid breathes 14 px; the settings rows are wells with a 15 px name */
    .layouts {
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
      border-radius: var(--sw-r-lg);
      padding: 4px;
      gap: 2px;
    }
    .layouts button {
      min-inline-size: 36px;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-md);
      font-weight: 800;
      letter-spacing: -0.01em;
      color: var(--sw-text);
    }
    @media (hover: hover) and (pointer: fine) {
      .layouts button:hover:not(.on) {
        background: var(--sw-surface-2);
      }
    }
    @media (min-width: 768px) {
      .grid {
        gap: var(--sw-s-2); /* CAMWALL-SCALE-2590: was 14 px (keep in step with WALL_GAP) */
      }
    }
    .settings-row {
      padding: 10px 12px;
    }
    /* ---- CAMWALL-SCALE-2590 (owner 08.12): one slim toolbar row, the pager, the full-wall mode ---- */
    /* the pager: the same raised tray as the old tile-count row, a 36 px key at each end and "עמוד x מתוך y" between them */
    .pager {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-1);
    }
    .pager .pg {
      display: grid;
      place-items: center;
      inline-size: var(--sw-touch);
      block-size: var(--sw-touch);
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      color: var(--sw-heading);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    @media (hover: hover) and (pointer: fine) {
      .pager .pg:hover {
        background: var(--sw-surface-2);
      }
    }
    .pager .pg:active {
      transform: scale(var(--sw-press-scale, 0.94));
    }
    .pager .pg:focus-visible,
    .tbkey:focus-visible,
    .fullbar button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .pager .pgtext {
      min-inline-size: calc(var(--sw-s-10) * 2.3);
      padding-inline: calc(var(--sw-s-1) * 1.5);
      text-align: center;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    /* the phone: the pager is its own row under the grid (the phone's toolbar is one row of keys already) */
    .pager[data-place='below'] {
      align-self: center;
    }
    .pager[data-place='below'] .pg {
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    }
    /* CAMWALL-SCALE-2590 part 2: the camera search of the desktop toolbar - short, it grows a little while in use */
    sw-field.wsearch {
      inline-size: calc(var(--sw-s-10) * 3.75);
      transition: inline-size var(--sw-t-fast) var(--sw-ease);
    }
    sw-field.wsearch:focus-within {
      inline-size: calc(var(--sw-s-10) * 5);
    }
    /* the full-wall key and the kiosk key of the desktop toolbar: 40 px icon keys */
    .tbkey {
      display: grid;
      place-items: center;
      inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      padding: 0;
      border: thin solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-heading);
      box-shadow: var(--sw-shadow-1);
      cursor: pointer;
      -webkit-tap-highlight-color: transparent;
      transition: transform var(--sw-t-press) var(--sw-ease-out), background-color var(--sw-t-fast) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .tbkey:hover {
        background: var(--sw-surface-2);
      }
    }
    .tbkey:active {
      transform: scale(var(--sw-press-scale, 0.95));
    }
    /* a wall of several pages takes the horizontal swipe itself (the page still scrolls vertically on a phone) */
    .grid[data-paged] {
      touch-action: pan-y;
    }
    /* the full-wall mode: the wall covers the window (and the screen when the browser grants full screen), dark like the kiosk */
    :host([data-full]) {
      position: fixed;
      inset: 0;
      z-index: calc(var(--sw-z-modal) - 1);
      background: var(--sw-video-bg);
    }
    .full {
      position: relative;
      box-sizing: border-box;
      block-size: 100%;
      padding: var(--sw-s-2); /* FULL_PAD */
      display: flex;
      flex-direction: column;
    }
    .full .note {
      display: none;
    }
    .fullbar {
      position: absolute;
      inset-block-end: calc(var(--sw-s-1) * 3.5);
      inset-inline: 0;
      margin-inline: auto;
      inline-size: max-content;
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 78%, transparent);
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
      opacity: 0.6;
      transition: opacity var(--sw-t-fast) var(--sw-ease);
      z-index: 2;
    }
    .fullbar:hover,
    .fullbar:focus-within {
      opacity: 1;
    }
    .fullbar button {
      display: grid;
      place-items: center;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      padding: 0;
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: inherit;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .fullbar button:hover {
        background: var(--sw-video-hover);
      }
    }
    .fullbar .pgtext {
      padding-inline: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    @media (prefers-reduced-motion: reduce) {
      .pager .pg:active,
      .tbkey:active {
        transform: none;
      }
    }
  `,ct];p([K()],d.prototype,"cameras",2);p([K({type:Boolean})],d.prototype,"fromMap",2);p([K()],d.prototype,"savedView",2);p([u()],d.prototype,"viewCams",2);p([u()],d.prototype,"viewChoice",2);p([u()],d.prototype,"viewMissing",2);p([u()],d.prototype,"count",2);p([u()],d.prototype,"stream",2);p([u()],d.prototype,"liveSet",2);p([u()],d.prototype,"view",2);p([u()],d.prototype,"page",2);p([u()],d.prototype,"full",2);p([u()],d.prototype,"cams",2);p([u()],d.prototype,"recorders",2);p([u()],d.prototype,"recorderFilter",2);p([u()],d.prototype,"areaFilter",2);p([u()],d.prototype,"floors",2);p([u()],d.prototype,"query",2);p([u()],d.prototype,"settings",2);p([u()],d.prototype,"error",2);p([u()],d.prototype,"posterBust",2);p([u()],d.prototype,"canManage",2);p([u()],d.prototype,"editingRows",2);p([u()],d.prototype,"dialogError",2);p([u()],d.prototype,"dialogBusy",2);p([u()],d.prototype,"colsOverride",2);p([u()],d.prototype,"keyHintText",2);p([u()],d.prototype,"box",2);d=p([Ie("live-wall")],d);export{d as LiveWall,B as WALL_STREAM_KEY};
