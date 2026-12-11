import{a as be,aY as ye,eo as $e,a3 as xe,eP as ke,eO as Se,kj as Ce,eQ as _e,eR as ze,kk as Z,kl as Me,eZ as O,e$ as ee,km as Ee,G as T,eS as Te,kn as Pe,ko as Fe,kp as Re,fq as Le,eU as Ie,j$ as Ae,b4 as Oe,kq as Be,kr as Ne,eK as te,p as Ke,ks as se,q as ie,kt as De,A as d,cH as ae,ag as He,b as o,o as B,aa as C,ku as We,kv as qe,kw as Ve,kx as Qe,ky as Ue,kz as Ye,kA as Xe,e_ as Ge,kB as je,f0 as Je,f as Ze,eL as et,f1 as tt,kC as st,eN as it,eV as at,kD as re,kE as I,kF as N,kG as oe,kH as rt,eM as K,j as ot,z as Q,k as w,m as nt}from"./index-CSdXvlLn.js";import{d as lt,b as ne,w as D,C as ct,m as H,o as ht,r as dt,e as pt,g as ut,h as wt,j as ft,k as le,S as gt,f as W,l as mt,a as vt,n as bt}from"./wall-filter-BhSQKzfs.js";import{b as yt}from"./bubble-chrome-BFCl6TNg.js";import{K as $t,a as xt,b as kt,w as St,k as P,c as Ct,d as _t}from"./wall-phone-bar-BDEZZ3Mr.js";import{t as i}from"./live-BN3olGI7.js";import{l as zt}from"./views-D_7n9Gvk.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-FkttCZlM.js";function Mt(e,t){const s=[];let r=0,a=0;for(const h of e){const l=Math.min(Math.max(1,h),t);a+l>t&&(r+=1,a=0),s.push({row:r,col:a}),a+=l}return s}function U(e,t){const s=Mt(e,t);return s.length?s[s.length-1].row+1:0}function Et(e,t,s,r,a){const h=(s-a*(t-1))/t;if(r<=120)return h;const l=U(e.map(f=>Math.min(f,t)),t),c=(r-a*Math.max(0,l-1))/l*(16/9);return Math.min(h,c)}function Tt(e,t){const s=e.map(r=>Math.min(Math.max(1,r),t));return U(s,t)*t-s.reduce((r,a)=>r+a,0)}const Pt=80,ce=4/3,he=21/9,Ft=.55,Rt=.5;function ue(e,t,s,r,a,h=!1){if(!h||r<=120){const v=Et(e,t,s,r,a);return{w:v,h:v*9/16}}const l=U(e.map(v=>Math.min(Math.max(1,v),t)),t),c=(s-a*(t-1))/t,f=(r-a*Math.max(0,l-1))/Math.max(1,l);return c>0&&f>0?c/f>he?{w:f*he,h:f}:c/f<ce?{w:c,h:c/ce}:{w:c,h:f}:{w:0,h:0}}function Lt(e,t,s,r,a=!1){const h=e.reduce((g,m)=>g+m,0);if(!t||s<120||h<1)return null;const l=[];for(let g=1;g<=h;g++){const m=ue(e,g,t,s,r,a);m.w>Pt&&l.push({cols:g,w:m.w,h:m.h,area:m.w*m.h,empty:Tt(e,g)})}if(!l.length)return null;const c=Math.max(...l.map(g=>g.area)),f=(g,m)=>m.area-g.area||g.cols-m.cols;let v;if(a&&s>120){const g=l.filter(b=>b.area>=c*Rt),m=b=>b.empty===0?0:b.empty===1?1:2;v=g.sort((b,$)=>m(b)-m($)||f(b,$))[0]}else v=l.filter(g=>g.area>=c*Ft).sort((g,m)=>g.empty-m.empty||f(g,m))[0];return{cols:v.cols,tile:A(v.w,a),tileH:A(v.h,a)}}const A=(e,t=!1)=>t?Math.floor(e*100)/100:Math.floor(e);var It=Object.defineProperty,At=Object.getOwnPropertyDescriptor,u=(e,t,s,r)=>{for(var a=r>1?void 0:r?At(t,s):t,h=e.length-1,l;h>=0;h--)(l=e[h])&&(a=(r?l(t,s,a):l(a))||a);return r&&a&&It(t,s,a),a};const V="sw.wall.quality";function Ot(){try{const e=localStorage.getItem(V);return e==="main"||e==="sub"?e:"auto"}catch{return"auto"}}const Bt=8,Nt=8,q=()=>window.innerWidth<768?Nt:Bt,Kt=8,Dt=100,de="sw.wall.count",_="sm",pe=[{id:"all",label:i("כל המצלמות")},{id:"outside",label:i("חוץ")},{id:"inside",label:i("פנים")},{id:"night",label:i("לילה")}];let p=class extends be{constructor(){super(...arguments),this.bubbleSkin=new ye(this),this.tabsMode=new $e(this,"security"),this.phone=new xe(this),this.cameras="",this.fromMap=!1,this.savedView="",this.viewCams=null,this.viewChoice=0,this.viewMissing=!1,this.count=4,this.stream=Ot(),this.liveSet=new Set,this.snapBust=Date.now(),this.stills=new ke(()=>this.requestUpdate()),this.pageIds=[],this.poller=new Se(this),this.inView=new Set,this.refused=new Map,this.wanted=new Set,this.graceTimers=new Map,this.liveOrder=[],this.liveCap=16,this.capNote=null,this.ioMargin=-1,this.ioFull=!1,this.observed=new WeakSet,this.view="all",this.page=0,this.full=!1,this.pageInfo={page:0,pages:1,from:0,to:0,total:0},this.swipeFrom=null,this.swiped=!1,this.cams=null,this.recorders=[],this.recorderFilter=(()=>{try{return localStorage.getItem("sw.wall.recorder")??""}catch{return""}})(),this.areaFilter=(()=>{try{return localStorage.getItem("sw.wall.area")??""}catch{return""}})(),this.floors=[],this.query="",this.settings=null,this.error="",this.posterBust=Date.now(),this.canManage=!1,this.editingRows=null,this.dialogError="",this.dialogBusy=!1,this.editingOriginal=new Map,this.allCams=[],this.colsOverride=(()=>{try{return Number(localStorage.getItem("sw.wall.cols")??0)||0}catch{return 0}})(),this.keyHintText="",this.hintTimer=0,this.hintHideTimer=0,this.hintKey=null,this.hintStart=null,this.onKeyPress=e=>{this.hintKey=null,window.clearTimeout(this.hintTimer);const t=this.keyOf(e);t&&(this.hintStart={x:e.clientX,y:e.clientY},this.hintTimer=window.setTimeout(()=>{this.hintKey=t,this.keyHintText=t.getAttribute("data-hint")??"",window.clearTimeout(this.hintHideTimer),this.hintHideTimer=window.setTimeout(()=>this.keyHintText="",$t)},xt))},this.onKeyMove=e=>{this.hintStart&&Math.hypot(e.clientX-this.hintStart.x,e.clientY-this.hintStart.y)>kt&&this.onKeyRelease()},this.onKeyRelease=()=>{window.clearTimeout(this.hintTimer),this.hintStart=null},this.onKeyClick={handleEvent:e=>{this.hintKey&&this.keyOf(e)===this.hintKey&&(e.preventDefault(),e.stopPropagation()),this.hintKey=null},capture:!0},this.onKeyMenu=e=>{this.keyOf(e)&&e.preventDefault()},this.box={w:0,h:0},this.measure=()=>{const e=this.renderRoot.querySelector(".grid");if(!e)return;const t=Math.round(e.clientWidth),s=e.getBoundingClientRect(),r=[];for(let c=e.nextElementSibling;c;c=c.nextElementSibling)r.push({bottom:c.getBoundingClientRect().bottom,position:getComputedStyle(c).position});const a=Ce(s.bottom,r),h=this.full?Kt:24,l=Math.round(window.innerHeight-s.top-a-h);(t!==this.box.w||l!==this.box.h)&&(this.box={w:t,h:l})},this.viewRetry=0,this.viewTries=0,this.typedQuery=lt(e=>this.setQuery(e),bt),this.offScreenEdit=null,this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.composedPath().some(h=>h instanceof HTMLElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(h.tagName)||h.isContentEditable||h.tagName==="SW-DIALOG"||h.getAttribute("role")==="listbox"))||this.editingRows)return;if(e.key==="Escape"&&this.full){e.preventDefault(),this.setFull(!1);return}const r=this.pageInfo.pages;if(r<=1)return;const a=_e(e.key,this.rtl);a&&(e.preventDefault(),a==="first"?this.setPage(0):a==="last"?this.setPage(r-1):this.turnPage(a))},this.onSwipeStart=e=>{this.swiped=!1,this.swipeFrom=e.pointerType==="mouse"||this.pageInfo.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const s=ze(e.clientX-t.x,e.clientY-t.y,this.rtl);s&&(this.swiped=!0,window.setTimeout(()=>this.swiped=!1,400),this.turnPage(s))},this.onSwipeCancel=()=>{this.swipeFrom=null},this.onSwipeClick={handleEvent:e=>{this.swiped&&(this.swiped=!1,e.preventDefault(),e.stopPropagation())},capture:!0},this.onFullscreenChange=()=>{Z("change",this.full,this.wallIsFullscreen(),!!document.fullscreenElement).leaveMode&&(this.full=!1)}}setCols(e){this.colsOverride=e;try{localStorage.setItem("sw.wall.cols",String(e))}catch{}}get phoneBarMode(){return St(this.settings?.["ui.wall_phone_bar"])}keyOf(e){return e.target?.closest?.("[data-wall-key]")??null}bestFit(e,t=!1){return Lt(e,this.box.w,this.box.h,q(),t)}fitTile(e,t,s,r,a=!1){return ue(e,t,s,r,q(),a)}get fillScreen(){return window.innerWidth>=768&&Me(this.settings?.["ui.wall_fill_screen"])}get pageLimits(){const e=O()?Number(this.settings?.["remote.max_live_streams"]??16):null,t=ee(this.settings?.["media.max_live_sessions"]??16,e);return Ee(this.settings?.["ui.wall_layout_max"],t,this.settings?.["media.wall_live_per_page"],this.settings?.["media.wall_stills_above"])}willUpdate(e){this.toggleAttribute("data-full",this.full),e.has("cameras")&&e.get("cameras")!==void 0&&this.setPage(0),e.has("savedView")&&(e.get("savedView")!==void 0&&this.setPage(0),this.viewChoice=0,this.loadView())}async loadView(e=!1){const t=this.savedView;if(window.clearTimeout(this.viewRetry),e||(this.viewMissing=!1,this.viewTries=0),!t||!T()){this.viewCams=null;return}try{const s=(await zt()).views.find(a=>a.id===t);if(this.savedView!==t||!this.isConnected)return;this.viewTries=0;const r=s?{name:s.name,cameras:s.cameras,cols:s.cols,rows:s.rows}:null;JSON.stringify(r)!==JSON.stringify(this.viewCams)&&(this.viewCams=r),this.viewMissing=!s}catch{if(this.savedView!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),Te(this.viewTries++))}}get explicit(){return!!this.cameras||!!this.savedView}get filter(){return this.explicit?{recorder:"",area:"",query:this.query}:{recorder:this.recorderFilter,area:this.areaFilter,query:this.query}}get picked(){return this.cameras?this.cameras.split(",").filter(Boolean):this.savedView?this.viewCams?.cameras??[]:[]}filteredPool(){if(!this.cams)return null;const e=this.picked,t=ne(this.cams,this.filter);if(!e.length)return D(t);if(this.cameras)return t.filter(r=>e.includes(r.id));const s=new Map(t.map(r=>[r.id,r]));return e.map(r=>s.get(r)).filter(r=>!!r)}setArea(e){this.areaFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.area",e)}catch{}}setQuery(e){e!==this.query&&(this.query=e.slice(0,80),this.setPage(0))}clearFilter(){this.typedQuery.cancel(),this.query="",this.setPage(0),!this.explicit&&(this.setRecorder(""),this.setArea(""))}updated(){this.measure(),this.observeTiles(),this.reallocate()}scrollRoot(){let e=this;for(;e;){const t=e.parentElement??e.getRootNode().host??null;if(!t||!(t instanceof Element))return null;const s=getComputedStyle(t).overflowY;if(s==="auto"||s==="scroll"||s==="overlay")return t;e=t}return null}observeTiles(){if(!this.cams||typeof IntersectionObserver>"u")return;const e=Array.from(this.renderRoot.querySelectorAll("sw-camera-tile[data-cam]"));if(!e.length)return;const t=Math.round(e[0].getBoundingClientRect().height)||180;(!this.io||Math.abs(t-this.ioMargin)>40||this.ioFull!==this.full)&&(this.io?.disconnect(),this.observed=new WeakSet,this.ioMargin=t,this.ioFull=this.full,this.io=new IntersectionObserver(s=>this.onIntersect(s),{root:this.full?null:this.scrollRoot(),rootMargin:`${t}px 0px ${t}px 0px`}));for(const s of e)this.observed.has(s)||(this.observed.add(s),this.io.observe(s))}onIntersect(e){for(const t of e){const s=t.target.dataset.cam;if(!s)continue;const r=this.graceTimers.get(s);t.isIntersecting?this.inView.add(s):this.inView.delete(s),t.isIntersecting?(r!==void 0&&window.clearTimeout(r),this.graceTimers.delete(s),this.wanted.add(s)):this.wanted.has(s)&&r===void 0&&this.graceTimers.set(s,window.setTimeout(()=>{this.graceTimers.delete(s),this.wanted.delete(s),this.reallocate()},Pe))}this.reallocate()}reallocate(){if(!this.cams)return;const e=new Set(this.liveOrder);for(const a of[...this.wanted])e.has(a)||this.wanted.delete(a);const t=Math.min(this.liveCap,this.ceiling??this.liveCap),s=new Set([...this.wanted].filter(a=>!this.refused.has(a))),r=typeof IntersectionObserver>"u"?new Set(this.liveOrder.filter(a=>!this.refused.has(a)).slice(0,t)):Fe(this.liveOrder,s,this.liveSet,t);Re(r,this.liveSet)||(this.liveSet=r)}onPlayerStatus(e){if(e.detail?.code!=="remote_live_cap")return;const r=e.composedPath().find(a=>a instanceof HTMLElement&&a.dataset?.cam)?.dataset.cam;!r||this.refused.has(r)||(this.ceiling=Math.min(this.ceiling??1/0,Math.max(1,this.liveSet.size-(this.liveSet.has(r)?1:0))),this.refused.set(r,window.setTimeout(()=>{this.refused.delete(r),this.refused.size||(this.ceiling=void 0),this.reallocate()},Le)),this.reallocate())}restartSnapTimer(){this.isConnected&&this.poller.every("snap",Ie(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(this.pageIds))}wallProfile(){return this.stream!=="auto"?this.stream:this.defaultProfile()}defaultProfile(){return O()?this.settings?.["remote.wall_profile"]==="main"?"main":"sub":this.settings?.["media.wall_profile"]??"sub"}setQuality(e){this.stream=e==="main"?"main":e==="sub"?"sub":"auto";try{this.stream==="auto"?localStorage.removeItem(V):localStorage.setItem(V,this.stream)}catch{}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this),window.addEventListener("resize",this.measure),window.addEventListener("keydown",this.onKeyDown),document.addEventListener("fullscreenchange",this.onFullscreenChange),this.offScreenEdit=Ae({id:"wall-arrange",label:i("סידור הקיר"),icon:"grid",can:()=>T()&&this.canManage&&!!this.cams?.length&&!Oe("wall_arrange"),run:()=>this.openSettings()}),this.load(),this.poller.every("poster",6e4,()=>{this.posterBust=Date.now()}),this.poller.every("cameras",ct,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.editingRows}),this.restartSnapTimer()}disconnectedCallback(){super.disconnectedCallback(),this.offScreenEdit?.(),this.offScreenEdit=null,this.poller.cancel("poster"),this.poller.cancel("snap"),this.poller.cancel("cameras"),this.typedQuery.cancel(),this.stills.cancel(),window.clearTimeout(this.viewRetry),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet;for(const e of this.graceTimers.values())window.clearTimeout(e);this.graceTimers.clear();for(const e of this.refused.values())window.clearTimeout(e);this.refused.clear(),this.ceiling=void 0,this.inView.clear(),this.wanted.clear(),this.ro?.disconnect(),this.ro=void 0,window.removeEventListener("resize",this.measure),window.removeEventListener("keydown",this.onKeyDown),document.removeEventListener("fullscreenchange",this.onFullscreenChange),this.full&&(this.full=!1),this.swipeFrom=null,window.clearTimeout(this.hintTimer),window.clearTimeout(this.hintHideTimer),this.keyHintText="",this.hintKey=null}get perPage(){return this.savedView?Be(this.viewChoice,this.viewCams?.cols??0,this.viewCams?.rows??0):this.count}pickCount(e){if(!this.savedView)return this.setCount(e);this.viewChoice=e,this.setPage(0)}setCount(e){this.count=e,this.setPage(0);try{localStorage.setItem(de,Ne(e))}catch{}}async load(){if(T())try{const[e,t]=await Promise.all([te(),Ke()]);if(!this.isConnected)return;this.error="",this.allCams=e.cameras,this.cams=e.cameras.filter(a=>a.enabled&&a.recorder_enabled!==!1),this.recorders=e.recorders??[],this.recorderFilter&&!this.recorders.some(a=>a.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=e.floors??[],this.areaFilter&&!this.floors.some(a=>a.id===this.areaFilter)&&(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync,this.settings=t,this.restartSnapTimer();let s=0;try{s=se(localStorage.getItem(de))}catch{}const r=s||se(String(t["ui.wall_count"]??""));r&&(this.count=r)}catch(e){this.error=ie(e)}}async refreshCameras(){if(T()){try{const e=await te();if(!this.isConnected||this.editingRows)return;this.allCams=e.cameras,this.cams=H(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.recorders=H(this.recorders,e.recorders??[]),this.recorderFilter&&!this.recorders.some(t=>t.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=H(this.floors,e.floors??[]),this.areaFilter&&!this.floors.some(t=>t.id===this.areaFilter)&&(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync}catch{}this.savedView&&this.loadView(!0)}}openSettings(){const e=this.cams??[];this.editingOriginal=ht(e),this.editingRows=dt(e),this.dialogError=""}closeSettings(e){if(this.dialogBusy){const t=e?.currentTarget;t&&(t.open=!0);return}this.editingRows=null,this.dialogError=""}moveRow(e,t){this.editingRows&&(this.editingRows=pt(this.editingRows,e,t))}setSpan(e,t){this.editingRows&&(this.editingRows=ut(this.editingRows,e,t))}setHidden(e,t){this.editingRows&&(this.editingRows=wt(this.editingRows,e,t))}async saveSettings(){const e=this.editingRows;if(e){this.dialogBusy=!0,this.dialogError="";try{const t=ft(e,this.editingOriginal,this.allCams);await Promise.all(t.map(s=>De(s.id,s.body))),this.editingRows=null,await this.load()}catch(t){this.dialogError=ie(t),await this.load()}finally{this.dialogBusy=!1}}}renderSettingsDialog(){const e=this.editingRows;if(!e)return d;const t=[{v:1,label:i("1 עמודה")},{v:2,label:i("2 עמודות")},{v:3,label:i("3 עמודות")},{v:4,label:i("4 עמודות")}];return o`<sw-dialog open heading=${i("סידור הקיר")} subheading=${i("סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)")} data-wall-settings-dialog @close=${s=>this.closeSettings(s)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${ae(e,s=>s.id,(s,r)=>o`<div class="settings-row ${s.hidden?"is-hidden":""}" data-wall-settings-row=${s.id} ?data-wall-row-hidden=${s.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${i("מוצגת")} data-wall-show=${s.id} .checked=${!s.hidden} @change=${a=>this.setHidden(r,!He(a))}></sw-toggle>${i("מוצגת")}</label>
            <div class="settings-move">
              <button data-wall-move-up=${s.id} ?disabled=${!le(e,r,-1)} @click=${()=>this.moveRow(r,-1)} aria-label=${i("הזז למעלה")}>↑</button>
              <button data-wall-move-down=${s.id} ?disabled=${!le(e,r,1)} @click=${()=>this.moveRow(r,1)} aria-label=${i("הזז למטה")}>↓</button>
            </div>
            <div class="settings-name">${s.name}</div>
            <sw-field label=${i("רוחב")}><select data-wall-span=${s.id} .value=${String(s.span)} @change=${a=>this.setSpan(r,Number(a.target.value))}>${t.map(a=>o`<option value=${a.v} ?selected=${a.v===s.span}>${a.label}</option>`)}</select></sw-field>
          </div>`)}
      </div>
      ${this.dialogError?o`<div class="err" data-wall-settings-error>${this.dialogError}</div>`:d}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${()=>this.saveSettings()}>${this.dialogBusy?i("שומר…"):i("שמור")}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${()=>this.closeSettings()}>${i("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}setRecorder(e){this.recorderFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.recorder",e)}catch{}}recorderSelect(e){return this.recorders.length<2||this.explicit?d:o`<sw-field slot=${e?"":"actions"} class=${e?"":"tb"} ?capsule=${this.capsuleField} dd-size=${e?this.tabsMode.ddSize:_} icon="layers">${this.recorderControl(e)}</sw-field>`}areaSelect(e){return this.floors.length<2||this.explicit?d:o`<sw-field slot=${e?"":"actions"} class=${e?"":"tb"} ?capsule=${this.capsuleField} dd-size=${e?this.tabsMode.ddSize:_} icon="map">${this.areaControl(e)}</sw-field>`}areaControl(e,t=""){return o`<select aria-label=${i("אזור")} data-wall-area title=${t||d} @change=${s=>this.setArea(s.target.value)}>
      <option value="" ?selected=${!this.areaFilter}>${e?i("כל האזורים"):i("אזור: הכול")}</option>
      ${this.floors.map(s=>o`<option value=${s.id} ?selected=${s.id===this.areaFilter}>${s.name}</option>`)}
    </select>`}searchField(e){return e<gt&&!this.query?d:o`<sw-field slot="actions" type="search" class="tb wsearch" data-wall-search placeholder=${i("חיפוש מצלמה")} .value=${this.query}
      @input=${t=>this.typedQuery.call(t.target.value??"")} @search-clear=${()=>this.typedQuery.flush("")}></sw-field>`}recorderControl(e,t=""){return o`<select aria-label=${B("videoCopy.recorder")} data-wall-recorder title=${t||d} @change=${s=>this.setRecorder(s.target.value)}>
      <option value="" ?selected=${!this.recorderFilter}>${e?i("כל המקליטים"):i("מקליט: הכול")}</option>
      ${this.recorders.map(s=>o`<option value=${s.id} ?selected=${s.id===this.recorderFilter}>${s.name}</option>`)}
    </select>`}renderApi(){const e=this.cams?ne(this.cams,this.filter):this.cams,t=e&&D(e),s=e&&t?e.length-t.length:0;if(this.error)return o`<sw-state-panel state="error" hint=${this.error} actionLabel=${i("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.savedView&&this.viewMissing)return o`<sw-state-panel icon="camera" state="empty" heading=${i("התצוגה השמורה לא נמצאה")} hint=${i("ייתכן שנמחקה, או שאינה משותפת איתך.")} actionLabel=${i("כל המצלמות")} data-wall-view-missing @action=${()=>C("/live/wall")}></sw-state-panel>`;if(!t||!e||this.savedView&&!this.viewCams)return o`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.length&&W(this.filter)&&this.cams?.length)return o`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;if(!t.length&&s)return o`<sw-state-panel icon="camera" state="empty" heading=${i("כל המצלמות מוסתרות בקיר")} data-wall-all-hidden></sw-state-panel>`;if(!t.length)return o`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות זמינות")} hint=${i("המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.")}><div style="margin-block-start:10px"><sw-button @click=${()=>C("/system/devices")}>${i("למצלמות")}</sw-button></div></sw-state-panel>`;if(!We())return o`<sw-state-panel icon="camera" state="empty" heading=${qe} hint=${Ve} actionLabel=${Qe} data-webrtc-required @action=${()=>window.location.hash=Ue}></sw-state-panel>`;const r=this.picked,a=this.filteredPool()??[];if(!a.length&&W(this.filter))return o`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;const{max:h,extraMax:l}=this.pageLimits,c=this.cameras?Math.min(Math.max(1,a.length),h):Ye(this.perPage,a.length,h,l),f=Xe(a,c,this.page),v=f.items;this.pageIds=v.map(n=>n.id),this.pageInfo={page:f.page,pages:f.pages,from:f.from,to:f.to,total:a.length};const g=n=>Math.max(1,Math.min(n.grid_col_span,4)),m=v.map(g);if(f.pages>1)for(;m.length<c;)m.push(1);const b=this.fillScreen,$=window.innerWidth>=768?this.bestFit(m,b):null,x=this.colsOverride?Math.min(this.colsOverride,Math.max(1,m.length)):$?$.cols:c===1?1:c===2||c<=4?2:c<=9?3:c<=16?4:c<=25?5:6,Y=!this.colsOverride&&window.innerWidth<768?Math.min(x,2):x;let y=$&&!this.colsOverride?$:null;if(this.box.w&&(this.colsOverride||!y)){const n=this.fitTile(m.map(E=>Math.min(E,Y)),x,this.box.w,window.innerWidth<768?0:this.box.h,b);n.w>80&&Number.isFinite(n.w)&&(y={cols:x,tile:A(n.w,b&&this.box.h>120),tileH:A(n.h,b&&this.box.h>120)})}const z=b&&!!y&&this.box.h>120,F=y&&(this.colsOverride||window.innerWidth>=768)?y.tile:0,X=z&&y?y.tileH:F*9/16,we=q(),R=O()?Number(this.settings?.["remote.max_live_streams"]??16):null,fe=ee(this.settings?.["media.max_live_sessions"]??16,R),k=Ge(fe,this.settings?.["media.wall_live_per_page"],c,this.settings?.["media.wall_stills_above"]),M=n=>n.status!=="offline"&&n.can_view_live!==!1,L=n=>n.live_kind==="still";this.liveOrder=v.filter(n=>M(n)&&!L(n)).map(n=>n.id),this.liveCap=k;const G=je(this.wallProfile(),c),j=Je(Ze(this.settings),this.settings?.["media.wall_mse_fallback"]),ge=this.settings?.["media.wall_fit"],me=Number(this.settings?.["media.max_live_sessions"]??16);return this.capNote=this.liveOrder.length>k?{live:k,of:this.liveOrder.length,where:R!=null&&R<=me&&k===R?i("גישה מרחוק"):i("מדיה")}:null,o`
      <div class="grid ${y?"fit":""} ${z?"fill":""}" style="--cols:${x};--tile:${y?`${y.tile}px`:"auto"}${z&&y?`;--tile-h:${y.tileH}px`:""}" data-wall-cols=${x} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${z}
        ?data-paged=${f.pages>1} data-wall-page-index=${f.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${ae(v,n=>n.id,n=>{const E=M(n)&&!L(n)&&this.liveSet.has(n.id),S=Math.min(g(n),Y),J=S>1&&!z?F?`${S*F+(S-1)*we} / ${F*9/16}`:`${16*S} / 9`:"";return o`<sw-camera-tile
            name=${n.name}
            state=${n.status==="online"?"live":n.status==="offline"?"offline":"unknown"}
            data-cam=${n.id}
            ?live=${E}
            ?snapshotOnly=${M(n)&&!E}
            .stillRefresh=${L(n)&&M(n)?n.still_refresh_s??10:0}
            cameraId=${n.id}
            profile=${G}
            ?autoProfile=${this.stream==="auto"}
            fastFallback
            transport=${j}
            .encoding=${n.encoding??null}
            poster=${n.status==="offline"?"":et(n.id,L(n)?void 0:M(n)&&!E&&this.inView.has(n.id)?this.stills.bust(n.id,this.snapBust):this.posterBust)}
            ?compact=${c>=9}
            ?short=${c>=9&&X>0&&X<Dt}
            arrival="short"
            @player-status=${ve=>this.onPlayerStatus(ve)}
            fit=${tt(ge,S)}
            style=${`grid-column: span ${S}${J?`; aspect-ratio: ${J}`:""}`}
            @click=${()=>C(`/live/cameras/${n.id}`)}></sw-camera-tile>`})}
      </div>
      ${this.phone.matches&&!this.full?this.renderPager("below"):d}
      ${r.length?o`<div class="note" data-wall-picked>${this.cameras?i("מפה: {n} מצלמות שנבחרו",{n:a.length}):i('תצוגה שמורה "{name}": {n} מצלמות',{name:this.viewCams?.name??"",n:a.length})}${a.length<r.length&&!W(this.filter)?` ${i("({n} לא זמינות)",{n:r.length-a.length})}`:""} ·<a href="#/live/wall">${i("כל המצלמות")}</a>${this.fromMap?o` · <a href="#" data-back-to-map @click=${n=>{n.preventDefault(),history.back()}}>${i("חזרה למפה")}</a>`:d}</div>`:d}
      <div class="note">${mt(v.length,t.length)} · ${i("פרופיל {profile}",{profile:G==="sub"?i("משני"):i("ראשי")})} · ${i("תעבורה {transport}",{transport:j})} · ${i("מכסת זרמים {n}",{n:k})}${v.length>k?` — ${i("מעבר למכסה מוצג צילום בלבד")}`:""} · ${i("צילומים מתרעננים כל דקה")}${this.capNote?o`${this.phone.matches?o`<br />`:" · "}<span data-wall-cap-note>${this.capNote.live===0?i("עמוד של {n} אריחים: צילומים מתרעננים בלבד",{n:c}):i("מוצגות {live} מצלמות חיות מתוך {of}",{live:this.capNote.live,of:this.capNote.of})} · ${i("המכסה: הגדרות ‹ {where}",{where:this.capNote.where})}</span>`:d}</div>
    `}renderDemo(){const e=st(this.count,K.length),t=K.slice(0,e),s=this.fillScreen,r=window.innerWidth>=768?this.bestFit(t.map(()=>1),s):null,a=s&&!!r,h=r?r.cols:e===1?1:e===2||e<=4?2:e<=9?3:4;return o`
      <div class="grid ${r?"fit":""} ${a?"fill":""}" style="--cols:${h};--tile:${r?`${r.tile}px`:"auto"}${a&&r?`;--tile-h:${r.tileH}px`:""}" ?data-wall-fill=${a}>
        ${t.map(l=>o`<sw-camera-tile name=${l.name} meta=${`${l.floor} · ${this.stream==="auto"?e>4?i("משני"):i("ראשי"):this.stream==="main"?i("ראשי"):i("משני")}`} state=${l.state} scene=${it[l.id]??"lobby"} ?compact=${e>=9} @click=${()=>C(`/live/cameras/${l.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${i("נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.",{n:e})}</div>
    `}setPage(e){const t=Math.max(0,Math.floor(e)||0);if(t!==this.page){this.page=t,this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet,this.inView.clear();for(const s of this.refused.values())window.clearTimeout(s);this.refused.clear(),this.ceiling=void 0}}turnPage(e){this.setPage(at(this.pageInfo.page,this.pageInfo.pages,e))}get rtl(){try{return getComputedStyle(this).direction!=="ltr"}catch{return!0}}setFull(e){if(e){this.full=!0;try{this.requestFullscreen?.()?.catch(()=>{})}catch{}return}const t=Z("exit",this.full,this.wallIsFullscreen(),!!document.fullscreenElement);t.leaveMode&&(this.full=!1),t.exitBrowser&&document.exitFullscreen?.()?.catch(()=>{})}wallIsFullscreen(){return this.getRootNode().fullscreenElement===this}renderPager(e){const{page:t,pages:s,from:r,to:a,total:h}=this.pageInfo;if(s<=1)return d;const l=i("מצלמות {from}–{to} מתוך {total}",{from:r,to:a,total:h});return o`<div slot=${e==="toolbar"?"actions":d} class="pager ${e==="toolbar"?"tb":""}" role="group" aria-label=${i("עמודים")} data-wall-pager data-place=${e}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${l}>${i("עמוד {page} מתוך {pages}",{page:t+1,pages:s})}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`}renderFullBar(){const{page:e,pages:t}=this.pageInfo;return o`<div class="fullbar" role="toolbar" aria-label=${i("קיר מלא")} data-wall-fullbar>
      ${t>1?o`<button type="button" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${i("עמוד {page} מתוך {pages}",{page:e+1,pages:t})}</span>
          <button type="button" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:d}
      <button type="button" data-wall-full-exit aria-label=${i("יציאה מקיר מלא")} title=${i("יציאה מקיר מלא (Esc)")} @click=${()=>this.setFull(!1)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`}countDropdown(e){const{max:t,extraMax:s}=this.pageLimits,{steps:r,all:a}=re(e,t,s),h=[...r.map(c=>({id:String(c),label:i("{n} בעמוד",{n:c})})),...a?[{id:I,label:i("כל המצלמות ({n})",{n:e})}]:[]],l=this.cameras?"":N(this.perPage,e,t,s);return o`<sw-dropdown slot="actions" class="tb" data-wall-count-dd tall label=${i("מצלמות בעמוד")} icon="grid" placeholder=${i("נבחרו במפה")}
      dd-style=${this.tabsMode.ddStyle} dd-size=${_} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${h} .value=${l} @change=${c=>{this.pickCount(oe(c.detail.id)),this.cameras&&C("/live/wall")}}></sw-dropdown>`}openKiosk(){const e=vt(this.filter);this.savedView?e.set("view",this.savedView):this.cameras&&e.set("cameras",this.cameras);const t=e.toString(),s=`${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${t?`?${t}`:""}`;window.open(s,"_blank","noopener")}columnsDropdown(e,t=!1){const s=rt.map(a=>({id:String(a),label:a===0?i("עמודות אוטו"):a===1?i("עמודה אחת"):i("{n} עמודות",{n:a})})),r=t?P(i("עמודות בקיר"),s.find(a=>a.id===String(this.colsOverride))?.label):"";return o`<sw-dropdown slot=${e?"":"actions"} class=${e?"":"tb"} data-wall-cols-dd tall ?block=${e&&!t} ?icon-only=${t} badge=${t?Ct(this.colsOverride):""} ?data-wall-key=${t} data-hint=${r||d}
      label=${i("עמודות בקיר")} icon="grid" dd-style=${this.tabsMode.ddStyle} dd-size=${e?this.tabsMode.ddSize:_} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${s} .value=${String(this.colsOverride)} @change=${a=>this.setCols(Number(a.detail.id)||0)}></sw-dropdown>`}get capsuleField(){return this.tabsMode.ddStyle==="capsule"}qualityControl(e){return o`<select aria-label=${i("איכות")} data-wall-quality title=${e} @change=${t=>this.setQuality(t.target.value)}>
        <option value="auto" ?selected=${this.stream==="auto"}>${i("איכות: אוטו")}</option>
        ${["sub","main"].map(t=>o`<option value=${t} ?selected=${this.stream===t}>${i("איכות: {q}",{q:t==="sub"?i("רגילה"):i("גבוהה")})}</option>`)}
      </select>`}pageOptions(e){const{max:t,extraMax:s}=this.pageLimits,{steps:r,all:a}=re(e,t,s),h=N(this.perPage,e,t,s);return o`${r.map(l=>o`<option value=${l} ?selected=${String(l)===h&&!this.cameras}>${i("{n} מצלמות",{n:l})}</option>`)}
      ${a?o`<option value=${I} ?selected=${h===I&&!this.cameras}>${i("כל המצלמות ({n})",{n:e})}</option>`:d}`}countControl(e,t=""){return o`<select aria-label=${i("מספר מצלמות")} data-wall-count-select title=${t||d} @change=${s=>{this.pickCount(oe(s.target.value)),this.cameras&&C("/live/wall")}}>
        ${this.cameras?o`<option value="" selected disabled>${i("נבחרו במפה")}</option>`:d}
        ${this.pageOptions(e)}
      </select>`}kioskKey(e){return o`<button type="button" class="kiosk" data-open-kiosk aria-label=${i("קיוסק")} title=${i("פותח את הקיוסק בלשונית חדשה")} ?data-wall-key=${!!e} data-hint=${e||d} @click=${()=>this.openKiosk()}><sw-icon name="expand" size=${e?20:18}></sw-icon></button>`}renderPhoneBar(e,t){return this.phoneBarMode==="labels"?this.renderPhoneBarLabels(e,t):this.renderPhoneBarIcons(e,t)}renderPhoneBarLabels(e,t){return o`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="labels">
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="camera">${this.qualityControl(i("איכות הקיר במכשיר הזה (נשמרת בדפדפן)"))}</sw-field>
      <sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.countControl(t)}</sw-field>
      ${e?this.columnsDropdown(!0):d}
      ${e?this.recorderSelect(!0):d}
      ${e?this.areaSelect(!0):d}
      ${this.kioskKey("")}
    </div>`}iconKey(e,t,s,r){return o`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${t} title=${t}><sw-icon name=${e} size=${20} aria-hidden="true"></sw-icon>${s?o`<span class="kbadge" aria-hidden="true">${s}</span>`:d}${r}</sw-field>`}renderPhoneBarIcons(e,t){const s=P(i("איכות"),this.stream==="auto"?i("אוטו"):this.stream==="sub"?i("רגילה"):i("גבוהה")),{max:r,extraMax:a}=this.pageLimits,h=N(this.perPage,t,r,a),l=P(i("מספר מצלמות"),this.cameras?i("נבחרו במפה"):h===I?i("כל המצלמות ({n})",{n:t}):i("{n} מצלמות",{n:h})),c=P(B("videoCopy.recorder"),this.recorders.find(v=>v.id===this.recorderFilter)?.name??B("videoCopy.recorderAll")),f=P(i("אזור"),this.floors.find(v=>v.id===this.areaFilter)?.name??i("כל האזורים"));return o`<div slot="actions" class="pbar" data-wall-phone-bar data-mode="icons"
      @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
      ${this.iconKey("aperture",s,"",this.qualityControl(s))}
      ${this.iconKey("camera",l,_t(this.perPage,t,!!this.cameras),this.countControl(t,l))}
      ${e?this.columnsDropdown(!0,!0):d}
      ${e&&this.recorders.length>=2&&!this.explicit?this.iconKey("layers",c,"",this.recorderControl(!0,c)):d}
      ${e&&this.floors.length>=2&&!this.explicit?this.iconKey("map",f,"",this.areaControl(!0,f)):d}
      ${this.kioskKey(i("קיוסק: פותח את הקיוסק בלשונית חדשה"))}
      ${this.keyHintText?o`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>`:d}
    </div>`}render(){const e=T(),t=this.filteredPool(),s=e?t?t.length:0:K.length;e||(this.pageInfo={page:0,pages:1,from:0,to:0,total:s});const r=e?this.renderApi():this.renderDemo();if(this.full)return o`<div class="full" data-wall-full>${r}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;const a=this.phone.matches;return o`
      <sw-page heading=${i("כל המצלמות")} subheading=${e?"":`${i("{n} מצלמות",{n:s})} · ${i("תצוגה: {view}",{view:pe.find(h=>h.id===this.view)?.label??""})} · ${i("נתוני הדגמה")}`} wide ?actions-inline=${!a} data-wall-head>
        ${a?this.renderPhoneBar(e,s):this.renderDeskBar(e,s)}
        ${r}
        ${this.renderSettingsDialog()}
      </sw-page>
    `}renderDeskBar(e,t){return o`
      ${e?this.recorderSelect(!1):d}
      ${e?this.areaSelect(!1):d}
      ${this.countDropdown(t)}
      ${this.renderPager("toolbar")}
      ${e?d:o`<sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${_} icon="grid"><select aria-label=${i("תצוגה")} @change=${s=>this.view=s.target.value}>${pe.map(s=>o`<option value=${s.id} ?selected=${s.id===this.view}>${s.label}</option>`)}</select></sw-field>`}
      ${e?this.columnsDropdown(!1):d}
      <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${_} icon="camera"><select aria-label=${i("איכות")} data-wall-quality title=${i("איכות הקיר במכשיר הזה (נשמרת בדפדפן)")} @change=${s=>this.setQuality(s.target.value)}><option value="auto" ?selected=${this.stream==="auto"}>${i("איכות: אוטו ({q})",{q:this.stream==="auto"?this.wallProfile()==="sub"?i("רגילה"):i("גבוהה"):this.defaultProfile()==="sub"?i("רגילה"):i("גבוהה")})}</option>${["sub","main"].map(s=>o`<option value=${s} ?selected=${this.stream===s}>${i("איכות: {q}",{q:s==="sub"?i("רגילה"):i("גבוהה")})}</option>`)}</select></sw-field>
      ${e?this.searchField(this.cams?D(this.cams).length:0):d}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${i("קיר מלא")} title=${i("קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)")} @click=${()=>this.setFull(!0)}><sw-icon name="fit" size=${18}></sw-icon></button>
      <button slot="actions" type="button" class="tbkey" data-open-kiosk aria-label=${i("קיוסק")} title=${i("פותח את הקיוסק בלשונית חדשה")} @click=${()=>this.openKiosk()}><sw-icon name="expand" size=${18}></sw-icon></button>
    `}};p.styles=[ot`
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
      inline-size: calc(var(--sw-s-10) * 3.5);
    }
    sw-field[capsule] {
      inline-size: auto;
      min-inline-size: calc(var(--sw-s-10) * 4.5);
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
    /* CAMWALL-FILL-2620 (owner 10.12, "המון שטח מבוזבז בצדדים"; ui.wall_fill_screen, on by default): "מילוי המסך באריחים" - every row is
       the fitted tile height and a tile takes its whole cell (4:3 to 21:9, wall-grid.ts tileBox), the picture cropped a little (cover); the
       tile's own 16:9 box gives way. A spanned tile is N columns at the same row height. */
    .grid.fit.fill {
      grid-auto-rows: var(--tile-h);
    }
    .grid.fit.fill sw-camera-tile {
      aspect-ratio: auto;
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
    /* ---- CAMWALL-ONE-ROW-2600 (owner 09.12): the desktop / tablet toolbar on the title's row, compact. The pills are the small dropdown
       size (38 px drawn; the hit box stays the 44 px touch target - sw-dropdown / sw-field), the keys and the pager 38 px, every control
       sized by its own label (no 180 px floor) and never stretched; the search alone is elastic - it gives up its width (down to 120 px)
       before anything wraps. One ring per control: nothing here draws a frame around another. ---- */
    @media (min-width: 768px) {
      .tb {
        flex: none;
      }
      sw-field.tb[capsule] {
        min-inline-size: 0;
      }
      sw-field.tb.wsearch {
        flex: 1 1 calc(var(--sw-s-10) * 3);
        inline-size: auto;
        min-inline-size: calc(var(--sw-s-10) * 3);
        max-inline-size: calc(var(--sw-s-10) * 4.5);
      }
      sw-field.tb.wsearch:focus-within {
        inline-size: auto;
        max-inline-size: calc(var(--sw-s-10) * 5.5);
      }
      .pager.tb {
        padding: 0;
      }
      /* REVIEW-2600C M4: the full-wall key, the kiosk key and the pager arrows are DRAWN 38 px (--_key, the ::before) inside a hit box
         of the touch target (--_hit: the installation's desktop touch size, 44 px by default; always 44 px under a coarse pointer - the
         wall tablet, an iPad), as the small capsules draw their pill inside a 44 px select. Before, they were real 38 x 38 buttons 6-8 px
         apart. The negative margin keeps the layout footprint at 38 px, so the one-row fit and the row's height are unchanged; the hit
         boxes of two neighbours still do not meet (the actions' gap is wider than the 2 x 3 px they grow). */
      .tbkey,
      .pager.tb .pg {
        --_key: calc(var(--sw-s-10) - var(--sw-s-1) / 2);
        --_hit: max(var(--sw-touch-desktop), var(--_key));
        position: relative;
        isolation: isolate;
        inline-size: var(--_hit);
        block-size: var(--_hit);
        margin: calc((var(--_key) - var(--_hit)) / 2);
        border: 0;
        border-radius: var(--sw-r-md);
        background: transparent;
        box-shadow: none;
      }
      .tbkey::before,
      .pager.tb .pg::before {
        content: '';
        position: absolute;
        z-index: -1;
        inset: calc((var(--_hit) - var(--_key)) / 2);
        box-sizing: border-box;
        border-radius: var(--sw-r-md);
        pointer-events: none;
        transition: background-color var(--sw-t-fast) var(--sw-ease);
      }
      .tbkey::before {
        border: thin solid var(--sw-border);
        background: var(--sw-surface);
        box-shadow: var(--sw-shadow-1);
      }
      /* the keyboard ring sits on the drawn key, not on the larger hit box */
      .tbkey:focus-visible,
      .pager.tb .pg:focus-visible {
        outline: none;
      }
      .tbkey:focus-visible::before,
      .pager.tb .pg:focus-visible::before {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
    }
    @media (min-width: 768px) and (pointer: coarse) {
      .tbkey,
      .pager.tb .pg {
        --_hit: max(var(--sw-check-touch), var(--_key));
      }
    }
    @media (min-width: 768px) and (hover: hover) and (pointer: fine) {
      .tbkey:hover,
      .pager.tb .pg:hover {
        background: transparent;
      }
      .tbkey:hover::before,
      .pager.tb .pg:hover::before {
        background: var(--sw-surface-2);
      }
    }
  `,yt];u([Q()],p.prototype,"cameras",2);u([Q({type:Boolean})],p.prototype,"fromMap",2);u([Q()],p.prototype,"savedView",2);u([w()],p.prototype,"viewCams",2);u([w()],p.prototype,"viewChoice",2);u([w()],p.prototype,"viewMissing",2);u([w()],p.prototype,"count",2);u([w()],p.prototype,"stream",2);u([w()],p.prototype,"liveSet",2);u([w()],p.prototype,"view",2);u([w()],p.prototype,"page",2);u([w()],p.prototype,"full",2);u([w()],p.prototype,"cams",2);u([w()],p.prototype,"recorders",2);u([w()],p.prototype,"recorderFilter",2);u([w()],p.prototype,"areaFilter",2);u([w()],p.prototype,"floors",2);u([w()],p.prototype,"query",2);u([w()],p.prototype,"settings",2);u([w()],p.prototype,"error",2);u([w()],p.prototype,"posterBust",2);u([w()],p.prototype,"canManage",2);u([w()],p.prototype,"editingRows",2);u([w()],p.prototype,"dialogError",2);u([w()],p.prototype,"dialogBusy",2);u([w()],p.prototype,"colsOverride",2);u([w()],p.prototype,"keyHintText",2);u([w()],p.prototype,"box",2);p=u([nt("live-wall")],p);export{p as LiveWall,V as WALL_STREAM_KEY};
