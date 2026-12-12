import{a as Ve,aY as Be,er as We,a3 as He,eV as qe,eU as Ue,kl as Ye,eW as je,eX as Ge,km as ie,kn as Qe,G as k,eY as Xe,ko as Je,kp as Ze,kq as et,ft as tt,e_ as st,kr as it,f3 as ae,k1 as at,b4 as re,ah as rt,bt as oe,c as ot,eQ as ne,p as nt,q as le,ks as lt,A as h,cJ as L,ag as ce,b as n,aa as M,kt as ct,ku as dt,kv as ht,kw as wt,kx as pt,f5 as ut,f4 as mt,ky as ft,f6 as de,f as he,eR as H,kz as q,f7 as U,kA as we,kB as ee,eS as pe,eT as gt,e$ as vt,kC as bt,j as $t,z as se,k as g,m as yt}from"./index-B1HuBcjX.js";import"./sw-place-tree-CHF-0Xyy.js";import"./sw-chip-iigl-S8X.js";import"./sw-table-D9Exfjz_.js";import"./sw-player-pop-Dlkp-J3A.js";import{v as xt,p as ue,d as kt,w as St,a as me,e as zt,f as _t,s as Et,b as Ct,c as Mt,g as fe,F as Pt,h as Tt,i as Ot,j as Rt,k as Ft,l as At,m as It,n as Lt,o as Nt,q as Dt,r as Kt,t as Vt,W as ge,u as Bt,x as ve,y as N,z as Wt,A as Ht,C as be,B as qt,D as Ut,E as Yt}from"./wall-layout-1trxLCJ7.js";import{w as O,C as jt,m as D,o as Gt,r as Qt,a as Xt,b as Jt,c as Zt,d as es,e as $e,f as ts}from"./wall-refresh-Cy4GABf3.js";import{b as ss}from"./bubble-chrome-yWcwNnL_.js";import{K as is,a as as,b as rs,w as os,k as Y,c as ns}from"./wall-phone-bar-CHaZmz18.js";import{t as i}from"./live-pVbrU5L4.js";import{r as ls,a as cs,c as ds}from"./wall-context-DOPAYPwR.js";import{d as hs,b as ye,e as j,S as G,f as Q,p as xe,i as ws,a as ps,g as us}from"./wall-filter-C2e3aELX.js";import{l as ms}from"./views-DxfXv6LL.js";import{l as fs,E as P,t as gs}from"./events-C-OJkCI4.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-BDnZtfvE.js";function vs(e,t){const s=[];let r=0,a=0;for(const o of e){const l=Math.min(Math.max(1,o),t);a+l>t&&(r+=1,a=0),s.push({row:r,col:a}),a+=l}return s}function W(e,t){const s=vs(e,t);return s.length?s[s.length-1].row+1:0}function bs(e,t,s,r,a){const o=(s-a*(t-1))/t;if(r<=120)return o;const l=W(e.map(w=>Math.min(w,t)),t),d=(r-a*Math.max(0,l-1))/l*(16/9);return Math.min(o,d)}function $s(e,t){const s=e.map(r=>Math.min(Math.max(1,r),t));return W(s,t)*t-s.reduce((r,a)=>r+a,0)}const ys=80,ke=4/3,Se=21/9,xs=.55,ks=.5;function Le(e,t,s,r,a,o=!1){if(!o||r<=120){const c=bs(e,t,s,r,a);return{w:c,h:c*9/16}}const l=W(e.map(c=>Math.min(Math.max(1,c),t)),t),d=(s-a*(t-1))/t,w=(r-a*Math.max(0,l-1))/Math.max(1,l);return d>0&&w>0?d/w>Se?{w:w*Se,h:w}:d/w<ke?{w:d,h:d/ke}:{w:d,h:w}:{w:0,h:0}}function Ss(e,t,s,r,a=!1){const o=e.reduce((u,f)=>u+f,0);if(!t||s<120||o<1)return null;const l=[];for(let u=1;u<=o;u++){const f=Le(e,u,t,s,r,a);f.w>ys&&l.push({cols:u,w:f.w,h:f.h,area:f.w*f.h,empty:$s(e,u)})}if(!l.length)return null;const d=Math.max(...l.map(u=>u.area)),w=(u,f)=>f.area-u.area||u.cols-f.cols;let c;if(a&&s>120){const u=l.filter(b=>b.area>=d*ks),f=b=>b.empty===0?0:b.empty===1?1:2;c=u.sort((b,$)=>f(b)-f($)||w(b,$))[0]}else c=l.filter(u=>u.area>=d*xs).sort((u,f)=>u.empty-f.empty||w(u,f))[0];return{cols:c.cols,tile:B(c.w,a),tileH:B(c.h,a)}}const B=(e,t=!1)=>t?Math.floor(e*100)/100:Math.floor(e);var zs=Object.defineProperty,_s=Object.getOwnPropertyDescriptor,m=(e,t,s,r)=>{for(var a=r>1?void 0:r?_s(t,s):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(a=(r?l(t,s,a):l(a))||a);return r&&a&&zs(t,s,a),a};const te="sw.wall.quality";function Es(){try{const e=localStorage.getItem(te);return e==="main"||e==="sub"?e:"auto"}catch{return"auto"}}const T=8,Cs=8,K=()=>window.innerWidth<768?Cs:T,Ms=8,Ps=100,ze="sw.wall.count",_e="sw.wall.mode",Ee="sw.wall.view",X="sw.wall.tree",Ce="sw.wall.focus_n",Me="sw.wall.floors",Pe="sw.wall.tree_folded",Te="sw.wall.events",Oe="sw.wall.fill",_=e=>{try{return localStorage.getItem(e)??""}catch{return""}},C=(e,t)=>{try{t?localStorage.setItem(e,t):localStorage.removeItem(e)}catch{}},Ts=2e4,Re=16,Os=112,Rs=26,Fs=53,As=66,Is=44,Ls=e=>{try{return new URLSearchParams(window.location.hash.split("?")[1]??"").get(e)??""}catch{return""}},J=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":`${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`},Fe="sm",Z=[{id:"all",label:i("כל המצלמות")},{id:"outside",label:i("חוץ")},{id:"inside",label:i("פנים")},{id:"night",label:i("לילה")}];let p=class extends Ve{constructor(){super(...arguments),this.bubbleSkin=new Be(this),this.tabsMode=new We(this,"security"),this.phone=new He(this),this.cameras="",this.fromMap=!1,this.savedView="",this.viewCams=null,this.viewChoice=0,this.viewMissing=!1,this.count=0,this.stream=Es(),this.liveSet=new Set,this.snapBust=Date.now(),this.stills=new qe(()=>this.requestUpdate()),this.pageIds=[],this.poller=new Ue(this),this.inView=new Set,this.refused=new Map,this.wanted=new Set,this.graceTimers=new Map,this.liveOrder=[],this.liveCap=16,this.capNote=null,this.ioMargin=-1,this.ioFull=!1,this.observed=new WeakSet,this.view="all",this.page=0,this.full=!1,this.pageInfo={page:0,pages:1,from:0,to:0,total:0},this.swipeFrom=null,this.swiped=!1,this.cams=null,this.recorders=[],this.recorderFilter=(()=>{try{return localStorage.getItem("sw.wall.recorder")??""}catch{return""}})(),this.areaFilter=(()=>{try{return localStorage.getItem("sw.wall.area")??""}catch{return""}})(),this.floors=[],this.rooms=[],this.treeFolded=new Set(_(Pe).split(",").filter(Boolean)),this.query="",this.modeChoice=_(_e),this.urlMode="",this.listView=_(Ee)==="list",this.treeOpen=_(X)==="open"?!0:_(X)==="closed"?!1:null,this.menuOpen=!1,this.searchOpen=!1,this.focusId="",this.focusN=Number(_(Ce))||0,this.evOpen=_(Te)!=="closed",this.evKind="all",this.floorsChoice=_(Me),this.fillChoice=_(Oe),this.events=null,this.eventsDenied=!1,this.tech=null,this.settings=null,this.error="",this.posterBust=Date.now(),this.canManage=!1,this.editingRows=null,this.dialogError="",this.dialogBusy=!1,this.editingOriginal=new Map,this.allCams=[],this.colsOverride=(()=>{try{return Number(localStorage.getItem("sw.wall.cols")??0)||0}catch{return 0}})(),this.keyHintText="",this.hintTimer=0,this.hintHideTimer=0,this.hintKey=null,this.hintStart=null,this.onKeyPress=e=>{this.hintKey=null,window.clearTimeout(this.hintTimer);const t=this.keyOf(e);t&&(this.hintStart={x:e.clientX,y:e.clientY},this.hintTimer=window.setTimeout(()=>{this.hintKey=t,this.keyHintText=t.getAttribute("data-hint")??"",window.clearTimeout(this.hintHideTimer),this.hintHideTimer=window.setTimeout(()=>this.keyHintText="",is)},as))},this.onKeyMove=e=>{this.hintStart&&Math.hypot(e.clientX-this.hintStart.x,e.clientY-this.hintStart.y)>rs&&this.onKeyRelease()},this.onKeyRelease=()=>{window.clearTimeout(this.hintTimer),this.hintStart=null},this.onKeyClick={handleEvent:e=>{this.hintKey&&this.keyOf(e)===this.hintKey&&(e.preventDefault(),e.stopPropagation()),this.hintKey=null},capture:!0},this.onKeyMenu=e=>{this.keyOf(e)&&e.preventDefault()},this.box={w:0,h:0},this.measure=()=>{const e=this.renderRoot.querySelector("[data-wall-room]");if(!e)return;const t=Math.round(e.clientWidth),s=e.getBoundingClientRect(),r=[];for(let d=e.nextElementSibling;d;d=d.nextElementSibling)r.push({bottom:d.getBoundingClientRect().bottom,position:getComputedStyle(d).position});const a=Ye(s.bottom,r),o=this.full?Ms:this.phone.matches?16:24,l=Math.round(window.innerHeight-s.top-a-o-(this.full?0:this.bottomNavReserve()));(t!==this.box.w||l!==this.box.h)&&(this.box={w:t,h:l})},this.viewRetry=0,this.viewTries=0,this.typedQuery=hs(e=>this.setQuery(e),us),this.offScreenEdit=null,this.orderIds=[],this.wallTotal=0,this.listRowPx=0,this.listHeadPx=0,this.menuAnchor=null,this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.composedPath().some(o=>o instanceof HTMLElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(o.tagName)||o.isContentEditable||o.tagName==="SW-DIALOG"||o.tagName==="SW-PLAYER-POP"||o.getAttribute("role")==="listbox"))||this.editingRows||this.menuOpen)return;if(e.key==="Escape"&&this.full){e.preventDefault(),this.setFull(!1);return}const r=this.pageInfo.pages;if(r<=1)return;const a=je(e.key,this.rtl);a&&(e.preventDefault(),a==="first"?this.setPage(0):a==="last"?this.setPage(r-1):this.turnPage(a))},this.onSwipeStart=e=>{this.swiped=!1,this.swipeFrom=e.pointerType==="mouse"||this.pageInfo.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const s=Ge(e.clientX-t.x,e.clientY-t.y,this.rtl);s&&(this.swiped=!0,window.setTimeout(()=>this.swiped=!1,400),this.turnPage(s))},this.onSwipeCancel=()=>{this.swipeFrom=null},this.onSwipeClick={handleEvent:e=>{this.swiped&&(this.swiped=!1,e.preventDefault(),e.stopPropagation())},capture:!0},this.onFullscreenChange=()=>{ie("change",this.full,this.wallIsFullscreen(),!!document.fullscreenElement).leaveMode&&(this.full=!1)}}setCols(e){this.colsOverride=e;try{localStorage.setItem("sw.wall.cols",String(e))}catch{}}get phoneBarMode(){return os(this.settings?.["ui.wall_phone_bar"])}keyOf(e){return e.target?.closest?.("[data-wall-key]")??null}bottomNavReserve(){if(!this.phone.matches)return 0;const s=(this.getRootNode().elementsFromPoint?.(window.innerWidth/2,window.innerHeight-6)??[]).find(r=>r!==this&&!this.contains(r)&&(r.localName==="nav"||getComputedStyle(r).position==="fixed"));return s?Math.max(0,window.innerHeight-s.getBoundingClientRect().top):0}bestFit(e,t=!1){return Ss(e,this.box.w,this.box.h,K(),t)}fitTile(e,t,s,r,a=!1){return Le(e,t,s,r,K(),a)}get fillScreen(){return window.innerWidth>=768&&this.fillOn}get fillOn(){return this.fillChoice==="on"?!0:this.fillChoice==="off"?!1:Qe(this.settings?.["ui.wall_fill_screen"])}willUpdate(e){this.toggleAttribute("data-full",this.full),e.has("cameras")&&e.get("cameras")!==void 0&&this.setPage(0),e.has("savedView")&&(e.get("savedView")!==void 0&&this.setPage(0),this.viewChoice=0,this.loadView())}async loadView(e=!1){const t=this.savedView;if(window.clearTimeout(this.viewRetry),e||(this.viewMissing=!1,this.viewTries=0),!t||!k()){this.viewCams=null;return}try{const s=(await ms()).views.find(a=>a.id===t);if(this.savedView!==t||!this.isConnected)return;this.viewTries=0;const r=s?{name:s.name,cameras:s.cameras,cols:s.cols,rows:s.rows}:null;JSON.stringify(r)!==JSON.stringify(this.viewCams)&&(this.viewCams=r),this.viewMissing=!s}catch{if(this.savedView!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),Xe(this.viewTries++))}}get explicit(){return!!this.cameras||!!this.savedView}get filter(){return this.explicit?{recorder:"",area:"",query:this.query}:{recorder:this.recorderFilter,area:this.areaFilter,query:this.query}}get picked(){return this.cameras?this.cameras.split(",").filter(Boolean):this.savedView?this.viewCams?.cameras??[]:[]}filteredPool(){if(!this.cams)return null;const e=this.picked,t=ye(this.cams,this.filter,this.floorIdSet);if(!e.length)return O(t);if(this.cameras)return t.filter(r=>e.includes(r.id));const s=new Map(t.map(r=>[r.id,r]));return e.map(r=>s.get(r)).filter(r=>!!r)}get floorIdSet(){return new Set(this.floors.map(e=>e.id))}toggleTreeFloor(e){const t=new Set(this.treeFolded);t.delete(e)||t.add(e),this.treeFolded=t,C(Pe,[...t].join(","))}setArea(e){this.areaFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.area",e)}catch{}}setQuery(e){e!==this.query&&(this.query=e.slice(0,80),this.setPage(0))}clearFilter(){this.typedQuery.cancel(),this.query="",this.setPage(0),!this.explicit&&(this.setRecorder(""),this.setArea(""))}updated(){this.measure(),this.measureList(),this.observeTiles(),this.reallocate()}scrollRoot(){let e=this;for(;e;){const t=e.parentElement??e.getRootNode().host??null;if(!t||!(t instanceof Element))return null;const s=getComputedStyle(t).overflowY;if(s==="auto"||s==="scroll"||s==="overlay")return t;e=t}return null}observeTiles(){if(!this.cams||typeof IntersectionObserver>"u")return;const e=Array.from(this.renderRoot.querySelectorAll("sw-camera-tile[data-cam]"));if(!e.length)return;const t=Math.round(e[0].getBoundingClientRect().height)||180;(!this.io||Math.abs(t-this.ioMargin)>40||this.ioFull!==this.full)&&(this.io?.disconnect(),this.observed=new WeakSet,this.ioMargin=t,this.ioFull=this.full,this.io=new IntersectionObserver(s=>this.onIntersect(s),{root:this.full?null:this.scrollRoot(),rootMargin:`${t}px 0px ${t}px 0px`}));for(const s of e)this.observed.has(s)||(this.observed.add(s),this.io.observe(s))}onIntersect(e){for(const t of e){const s=t.target.dataset.cam;if(!s)continue;const r=this.graceTimers.get(s);t.isIntersecting?this.inView.add(s):this.inView.delete(s),t.isIntersecting?(r!==void 0&&window.clearTimeout(r),this.graceTimers.delete(s),this.wanted.add(s)):this.wanted.has(s)&&r===void 0&&this.graceTimers.set(s,window.setTimeout(()=>{this.graceTimers.delete(s),this.wanted.delete(s),this.reallocate()},Je))}this.reallocate()}reallocate(){if(!this.cams)return;const e=new Set(this.liveOrder);for(const a of[...this.wanted])e.has(a)||this.wanted.delete(a);const t=Math.min(this.liveCap,this.ceiling??this.liveCap),s=new Set([...this.wanted].filter(a=>!this.refused.has(a))),r=typeof IntersectionObserver>"u"?new Set(this.liveOrder.filter(a=>!this.refused.has(a)).slice(0,t)):Ze(this.liveOrder,s,this.liveSet,t);et(r,this.liveSet)||(this.liveSet=r)}onPlayerStatus(e){if(e.detail?.code!=="remote_live_cap")return;const r=e.composedPath().find(a=>a instanceof HTMLElement&&a.dataset?.cam)?.dataset.cam;!r||this.refused.has(r)||(this.ceiling=Math.min(this.ceiling??1/0,Math.max(1,this.liveSet.size-(this.liveSet.has(r)?1:0))),this.refused.set(r,window.setTimeout(()=>{this.refused.delete(r),this.refused.size||(this.ceiling=void 0),this.reallocate()},tt)),this.reallocate())}restartSnapTimer(){this.isConnected&&this.poller.every("snap",st(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(it(this.pageIds,this.inView,typeof IntersectionObserver<"u")))}wallProfile(){return this.stream!=="auto"?this.stream:this.defaultProfile()}defaultProfile(){return ae()?this.settings?.["remote.wall_profile"]==="main"?"main":"sub":this.settings?.["media.wall_profile"]??"sub"}setQuality(e){this.stream=e==="main"?"main":e==="sub"?"sub":"auto";try{this.stream==="auto"?localStorage.removeItem(te):localStorage.setItem(te,this.stream)}catch{}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this),window.addEventListener("resize",this.measure),window.addEventListener("keydown",this.onKeyDown),document.addEventListener("fullscreenchange",this.onFullscreenChange),this.urlMode=Ls("mode"),this.page=ls(window.location.hash),this.offScreenEdit=at({id:"wall-arrange",label:i("סידור הקיר"),icon:"grid",can:()=>k()&&this.canManage&&!!this.cams?.length&&!re("wall_arrange"),run:()=>this.openSettings()}),this.load(),this.poller.every("poster",6e4,()=>{this.posterBust=Date.now()}),this.poller.every("cameras",jt,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.editingRows}),this.poller.every("events",Ts,()=>this.loadEvents(),{when:()=>this.wantEvents,fresh:!1}),this.restartSnapTimer()}disconnectedCallback(){super.disconnectedCallback(),this.offScreenEdit?.(),this.offScreenEdit=null,this.poller.cancel("poster"),this.poller.cancel("snap"),this.poller.cancel("cameras"),this.poller.cancel("events"),this.menuOpen=!1,this.typedQuery.cancel(),this.stills.cancel(),window.clearTimeout(this.viewRetry),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet;for(const e of this.graceTimers.values())window.clearTimeout(e);this.graceTimers.clear();for(const e of this.refused.values())window.clearTimeout(e);this.refused.clear(),this.ceiling=void 0,this.inView.clear(),this.wanted.clear(),this.ro?.disconnect(),this.ro=void 0,window.removeEventListener("resize",this.measure),window.removeEventListener("keydown",this.onKeyDown),document.removeEventListener("fullscreenchange",this.onFullscreenChange),this.full&&(this.full=!1),this.swipeFrom=null,window.clearTimeout(this.hintTimer),window.clearTimeout(this.hintHideTimer),this.keyHintText="",this.hintKey=null}get perPage(){return this.savedView?xt(this.viewChoice,this.viewCams?.cols??0,this.viewCams?.rows??0):this.count||this.autoCount}get autoCount(){return ue(this.settings?.["ui.wall_count"])||kt(window.innerWidth,this.phone.matches)}get layoutMax(){return St(this.settings?.["ui.wall_layout_max"])}get mode(){return this.cameras?"grid":me(this.urlMode||this.modeChoice||this.settings?.["ui.wall_mode"])}setMode(e){this.urlMode="",this.modeChoice=e,C(_e,e),this.setPage(0),e==="focus"&&this.loadEvents()}setListView(e){this.listView=e,C(Ee,e?"list":""),this.setPage(0)}get marksMinutes(){return zt(this.settings?.["ui.wall_event_marks"])}get eventsAllowed(){return k()&&!this.eventsDenied&&rt("events.read")}get wantEvents(){return this.eventsAllowed&&!!this.cams?.length&&!this.full&&(this.marksMinutes>0||this.mode==="focus")}async loadEvents(){if(!this.wantEvents)return;const e=Date.now(),t=this.mode==="focus"?1440:this.marksMinutes;try{const s=await fs({from:oe(e-t*6e4),to:oe(e+6e4),limit:200});if(!this.isConnected)return;this.events=s.events.filter(r=>!!r.camera_id)}catch(s){s instanceof ot&&(s.status===401||s.status===403)&&(this.eventsDenied=!0,this.events=null)}}markMap(){return this.events?_t(this.events,Date.now(),this.marksMinutes):new Map}markText(e){return e?`${P[e.type]??P.other} ${J(e.occurred_at)}`:""}pickCount(e){if(!this.savedView)return this.setCount(e);this.viewChoice=e,this.setPage(0)}setCount(e){this.count=e,this.setPage(0);try{localStorage.setItem(ze,Et(e))}catch{}}async load(){if(k())try{const[e,t]=await Promise.all([ne(),nt()]);if(!this.isConnected)return;this.error="",this.allCams=e.cameras,this.cams=e.cameras.filter(s=>s.enabled&&s.recorder_enabled!==!1),this.recorders=e.recorders??[],this.recorderFilter&&!this.recorders.some(s=>s.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=e.floors??[],this.rooms=e.rooms??[],j(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync,this.settings=t,this.restartSnapTimer(),this.count=ue(_(ze)),this.loadEvents()}catch(e){this.error=le(e)}}async refreshCameras(){if(k()){try{const e=await ne();if(!this.isConnected||this.editingRows)return;this.allCams=e.cameras,this.cams=D(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.recorders=D(this.recorders,e.recorders??[]),this.recorderFilter&&!this.recorders.some(t=>t.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=D(this.floors,e.floors??[]),this.rooms=D(this.rooms,e.rooms??[]),j(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync}catch{}this.savedView&&this.loadView(!0)}}openSettings(){const e=this.cams??[];this.editingOriginal=Gt(e),this.editingRows=Qt(e),this.dialogError=""}closeSettings(e){if(this.dialogBusy){const t=e?.currentTarget;t&&(t.open=!0);return}this.editingRows=null,this.dialogError=""}moveRow(e,t){this.editingRows&&(this.editingRows=Xt(this.editingRows,e,t))}setSpan(e,t){this.editingRows&&(this.editingRows=Jt(this.editingRows,e,t))}setHidden(e,t){this.editingRows&&(this.editingRows=Zt(this.editingRows,e,t))}async saveSettings(){const e=this.editingRows;if(e){this.dialogBusy=!0,this.dialogError="";try{const t=es(e,this.editingOriginal,this.allCams);await Promise.all(t.map(s=>lt(s.id,s.body))),this.editingRows=null,await this.load()}catch(t){this.dialogError=le(t),await this.load()}finally{this.dialogBusy=!1}}}renderSettingsDialog(){const e=this.editingRows;if(!e)return h;const t=[{v:1,label:i("1 עמודה")},{v:2,label:i("2 עמודות")},{v:3,label:i("3 עמודות")},{v:4,label:i("4 עמודות")}];return n`<sw-dialog open heading=${i("סידור הקיר")} subheading=${i("סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)")} data-wall-settings-dialog @close=${s=>this.closeSettings(s)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${L(e,s=>s.id,(s,r)=>n`<div class="settings-row ${s.hidden?"is-hidden":""}" data-wall-settings-row=${s.id} ?data-wall-row-hidden=${s.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${i("מוצגת")} data-wall-show=${s.id} .checked=${!s.hidden} @change=${a=>this.setHidden(r,!ce(a))}></sw-toggle>${i("מוצגת")}</label>
            <div class="settings-move">
              <button data-wall-move-up=${s.id} ?disabled=${!$e(e,r,-1)} @click=${()=>this.moveRow(r,-1)} aria-label=${i("הזז למעלה")}>↑</button>
              <button data-wall-move-down=${s.id} ?disabled=${!$e(e,r,1)} @click=${()=>this.moveRow(r,1)} aria-label=${i("הזז למטה")}>↓</button>
            </div>
            <div class="settings-name">${s.name}</div>
            <sw-field label=${i("רוחב")}><select data-wall-span=${s.id} .value=${String(s.span)} @change=${a=>this.setSpan(r,Number(a.target.value))}>${t.map(a=>n`<option value=${a.v} ?selected=${a.v===s.span}>${a.label}</option>`)}</select></sw-field>
          </div>`)}
      </div>
      ${this.dialogError?n`<div class="err" data-wall-settings-error>${this.dialogError}</div>`:h}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${()=>this.saveSettings()}>${this.dialogBusy?i("שומר…"):i("שמור")}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${()=>this.closeSettings()}>${i("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}setRecorder(e){this.recorderFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.recorder",e)}catch{}}searchField(e,t=!0){return e<G&&!this.query?h:n`<sw-field slot=${t?"actions":h} type="search" class="tb wsearch" data-wall-search placeholder=${i("חיפוש מצלמה")} .value=${this.query}
      @input=${s=>this.typedQuery.call(s.target.value??"")} @search-clear=${()=>this.typedQuery.flush("")}></sw-field>`}renderApi(){const e=this.cams?ye(this.cams,this.filter,this.floorIdSet):this.cams,t=e&&O(e),s=e&&t?e.length-t.length:0;if(this.error)return n`<sw-state-panel state="error" hint=${this.error} actionLabel=${i("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.savedView&&this.viewMissing)return n`<sw-state-panel icon="camera" state="empty" heading=${i("התצוגה השמורה לא נמצאה")} hint=${i("ייתכן שנמחקה, או שאינה משותפת איתך.")} actionLabel=${i("כל המצלמות")} data-wall-view-missing @action=${()=>M("/live/wall")}></sw-state-panel>`;if(!t||!e||this.savedView&&!this.viewCams)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.length&&Q(this.filter)&&this.cams?.length)return n`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;if(!t.length&&s)return n`<sw-state-panel icon="camera" state="empty" heading=${i("כל המצלמות מוסתרות בקיר")} data-wall-all-hidden></sw-state-panel>`;if(!t.length)return n`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות זמינות")} hint=${i("המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.")}><div style="margin-block-start:10px"><sw-button @click=${()=>M("/system/devices")}>${i("למצלמות")}</sw-button></div></sw-state-panel>`;if(!ct())return n`<sw-state-panel icon="camera" state="empty" heading=${dt} hint=${ht} actionLabel=${wt} data-webrtc-required @action=${()=>window.location.hash=pt}></sw-state-panel>`;const r=this.picked,a=this.filteredPool()??[];if(!a.length&&Q(this.filter))return n`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;this.orderIds=a.map(f=>f.id),this.wallTotal=t.length;const o=this.markMap(),l=this.mode,d=this.phone.matches,w=this.listView?this.renderList(a,o):l==="focus"?this.renderFocus(a,o):l==="floors"?this.renderFloors(a,o):this.renderGrid(a,o),c=!this.full&&this.treeShown,u=!this.full&&l==="focus"&&!this.listView&&!d&&this.evOpen&&this.eventsAllowed;return n`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>
      ${c?this.renderTree():h}
      <div class="wmain" data-wall-main>
        ${w}
        ${d&&!this.full?this.renderPager("below"):h}
        ${r.length?n`<div class="note" data-wall-picked>${this.cameras?i("מפה: {n} מצלמות שנבחרו",{n:a.length}):i('תצוגה שמורה "{name}": {n} מצלמות',{name:this.viewCams?.name??"",n:a.length})}${a.length<r.length&&!Q(this.filter)?` ${i("({n} לא זמינות)",{n:r.length-a.length})}`:""} ·<a href="#/live/wall">${i("כל המצלמות")}</a>${this.fromMap?n` · <a href="#" data-back-to-map @click=${f=>{f.preventDefault(),history.back()}}>${i("חזרה למפה")}</a>`:h}</div>`:h}
      </div>
      ${u?this.renderEventsPanel(a):h}
    </div>`}budgetFor(e,t){const s=ae()?Number(this.settings?.["remote.max_live_streams"]??16):null,r=ut(this.settings?.["media.max_live_sessions"]??16,s),a=mt(r,this.settings?.["media.wall_live_per_page"],t,this.settings?.["media.wall_stills_above"]);this.pageIds=e.map(w=>w.id),this.liveOrder=e.filter(w=>R(w)&&!V(w)).map(w=>w.id),this.liveCap=a;const o=ft(this.wallProfile(),t),l=de(he(this.settings),this.settings?.["media.wall_mse_fallback"]),d=Number(this.settings?.["media.max_live_sessions"]??16);return this.capNote=this.liveOrder.length>a?{live:a,of:this.liveOrder.length,where:s!=null&&s<=d&&a===s?i("גישה מרחוק"):i("מדיה")}:null,this.tech={shown:e.length,total:this.wallTotal,profile:o,transport:l,cap:a,n:t},{profile:o,transport:l}}renderTile(e,t){const s=R(e)&&!V(e)&&this.liveSet.has(e.id);return n`<sw-camera-tile
      name=${t.bare?"":e.name}
      aria-label=${e.name}
      state=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"}
      data-cam=${e.id}
      ?data-ev=${!!t.mark}
      ?live=${s}
      ?snapshotOnly=${R(e)&&!s}
      .stillRefresh=${V(e)&&R(e)?e.still_refresh_s??10:0}
      cameraId=${e.id}
      profile=${t.profile}
      ?autoProfile=${this.stream==="auto"}
      fastFallback
      transport=${t.transport}
      .encoding=${e.encoding??null}
      poster=${e.status==="offline"?"":H(e.id,V(e)?void 0:R(e)&&!s?this.stills.bust(e.id,this.snapBust):this.posterBust)}
      ?compact=${t.n>=9}
      ?short=${t.n>=9&&t.rowPx>0&&t.rowPx<Ps}
      arrival=${Ct(this.settings?.["ui.wall_arrival_badge"])}
      .mark=${this.markText(t.mark)}
      @player-status=${r=>this.onPlayerStatus(r)}
      fit=${t.fit}
      style=${t.style??""}
      @click=${t.onPick??(()=>this.openCamera(e.id))}></sw-camera-tile>`}openCamera(e){const t=this.savedView?this.viewCams?.name||i("תצוגה שמורה"):this.cameras?i("בחירה מהמפה"):i("כל המצלמות");cs({href:window.location.hash||"#/live/wall",page:this.pageInfo.page,ids:this.orderIds,label:t}),M(`/live/cameras/${e}`)}floorName(e){const t=(e.floor_ids??[]).find(s=>this.floors.some(r=>r.id===s));return t?this.floors.find(s=>s.id===t)?.name??"":""}renderGrid(e,t){const s=this.layoutMax,r=this.cameras?Math.min(Math.max(1,e.length),s):this.savedView?Mt(this.perPage,e.length,s,s):fe(this.perPage,e.length,s),a=q(e,r,this.page),o=a.items;this.pageInfo={page:a.page,pages:a.pages,from:a.from,to:a.to,total:e.length};const l=x=>Math.max(1,Math.min(x.grid_col_span,4)),d=o.map(l);if(a.pages>1)for(;d.length<r;)d.push(1);const w=this.fillScreen,c=window.innerWidth<768,u=c?null:this.bestFit(d,w),f=this.colsOverride?Math.min(this.colsOverride,Math.max(1,d.length)):u?u.cols:r===1?1:r===2||r<=4?2:r<=9?3:r<=16?4:r<=25?5:6,b=!this.colsOverride&&c?Math.min(f,2):f;let $=u&&!this.colsOverride?u:null;if(this.box.w&&(this.colsOverride||!$)){const x=this.fitTile(d.map(S=>Math.min(S,b)),f,this.box.w,c?0:this.box.h,w);x.w>80&&Number.isFinite(x.w)&&($={cols:f,tile:B(x.w,w&&this.box.h>120),tileH:B(x.h,w&&this.box.h>120)})}let y=0;if(c&&!this.colsOverride&&this.box.h>120){const x=W(d.map(I=>Math.min(I,b)),b),S=Math.floor((this.box.h-(x-1)*K())/Math.max(1,x));S>=Ds&&(y=S)}const v=w&&!!$&&this.box.h>120||y>0,E=$&&(this.colsOverride||!c)?$.tile:0,F=y||($?$.tileH:0),A=y||(v&&$?$.tileH:E*9/16),z=K(),{profile:Ne,transport:De}=this.budgetFor(o,r),Ke=this.settings?.["media.wall_fit"];return n`
      <div class="grid ${$||y?"fit":""} ${v?"fill":""}" data-wall-room style="--cols:${f};--tile:${$?`${$.tile}px`:"auto"}${v?`;--tile-h:${F}px`:""}" data-wall-cols=${f} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${v}
        ?data-paged=${a.pages>1} data-wall-page-index=${a.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${L(o,x=>x.id,x=>{const S=Math.min(l(x),b),I=S>1&&!v?E?`${S*E+(S-1)*z} / ${E*9/16}`:`${16*S} / 9`:"";return this.renderTile(x,{profile:Ne,transport:De,n:r,rowPx:A,fit:U(Ke,S),mark:t.get(x.id),style:`grid-column: span ${S}${I?`; aspect-ratio: ${I}`:""}`})})}
      </div>
    `}latestEventCamera(e){const t=new Set(e.map(r=>r.id));let s=null;for(const r of this.events??[])r.camera_id&&t.has(r.camera_id)&&r.type!=="offline"&&(!s||Date.parse(r.occurred_at)>Date.parse(s.occurred_at))&&(s=r);return s?.camera_id??""}get focusCount(){return this.phone.matches?Pt:Tt(this.focusN||Ot(window.innerWidth))}renderFocus(e,t){const s=this.phone.matches,r=this.focusCount,a=Rt(r,s),o=Ft(e,this.focusId,this.latestEventCamera(e)),l=o?e.filter(y=>y.id!==o.id):e,d=q(l,r,this.page);this.pageInfo={page:d.page,pages:d.pages,from:d.from,to:d.to,total:l.length};const w=o?[o,...d.items]:d.items,{profile:c,transport:u}=this.budgetFor(w,w.length),f=this.box.h>0?(this.box.h-(a.rows-1)*T)/a.rows:0,b=U(this.settings?.["media.wall_fit"],1),$=o?this.floorName(o):"";return n`<div class="cells" data-wall-room data-wall-focus-grid style=${`--c:${a.cols};--r:${a.rows};block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${d.pages>1} data-wall-page-index=${d.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${o?n`<div class="focus" style=${`grid-column: 1 / span ${a.fc}; grid-row: 1 / span ${a.fr}`} data-wall-focus=${o.id}>
            ${this.renderTile(o,{profile:this.stream==="sub"?"sub":"main",transport:u,n:1,rowPx:0,fit:b,mark:t.get(o.id),bare:!0})}
            <span class="vtop">${o.name}${$?n`<small>· ${$}</small>`:h}</span>
            <div class="vbar" role="toolbar" aria-label=${i("המצלמה במוקד")}>
              <a href=${`#/investigate/playback?camera=${encodeURIComponent(o.id)}`} data-wall-focus-recordings title=${i("הקלטות")} aria-label=${i("הקלטות")}><sw-icon name="history" size=${18}></sw-icon></a>
              <button type="button" data-wall-focus-open title=${i("פתיחת המצלמה")} @click=${()=>this.openCamera(o.id)}><sw-icon name="expand" size=${18}></sw-icon>${s?h:i("פתיחה")}</button>
            </div>
          </div>`:h}
      ${L(d.items,y=>y.id,y=>this.renderTile(y,{profile:c,transport:u,n:w.length,rowPx:f,fit:b,mark:t.get(y.id),onPick:()=>this.focusId=y.id}))}
    </div>`}renderEventsPanel(e){const t=new Map(e.map(o=>[o.id,o])),s=[{value:"all",label:i("הכול")},{value:"motion",label:i("תנועה")},{value:"line",label:i("קו")},{value:"offline",label:i("ניתוק")}],r=o=>this.evKind==="all"||(this.evKind==="motion"?o.type==="motion"||o.type==="person"||o.type==="vehicle":this.evKind==="line"?o.type==="line"||o.type==="field":o.type==="offline"||o.type==="tamper"),a=(this.events??[]).filter(o=>!!o.camera_id&&t.has(o.camera_id)&&r(o)).sort((o,l)=>Date.parse(l.occurred_at)-Date.parse(o.occurred_at)).slice(0,40);return n`<sw-card class="side" data-wall-events><div class="sidein">
      <div class="sidehead"><h2>${i("אירועים")}</h2><span class="note">${i("24 השעות האחרונות")}</span></div>
      <sw-segmented size="sm" block label=${i("סוג אירוע")} data-wall-events-kind .options=${s} .value=${this.evKind} @change=${o=>this.evKind=o.detail.value}></sw-segmented>
      <div class="sidescroll">
        ${a.length?n`<div class="evlist">${a.map(o=>{const l=t.get(o.camera_id??"");return l?n`<button type="button" class="evrow" data-wall-event=${o.id} aria-current=${String(this.focusId===l.id)} @click=${()=>this.focusId=l.id}>
                ${o.thumbnail?n`<img alt="" loading="lazy" src=${gs(o.id)} />`:l.status==="offline"?n`<span class="noimg"></span>`:n`<img alt="" loading="lazy" src=${H(l.id,this.posterBust)} />`}
                <span><span class="n">${l.name}</span><span class="k" data-kind=${o.type}>${P[o.type]??P.other} · ${J(o.occurred_at)}</span></span>
              </button>`:h})}</div>`:n`<div class="evnone" data-wall-events-empty>${this.events===null?i("טוען אירועים…"):i("אין אירועים ב־24 השעות האחרונות")}</div>`}
      </div>
      <a class="all" href="#/investigate/events">${i("כל האירועים")}</a>
    </div></sw-card>`}renderFloors(e,t){const s=this.phone.matches,r=At(e,this.floors,i("בלי קומה")),a=It(r,Lt(this.floorsPer,r.length),Yt),o=Ks(this.page,a.length),l=a[o]??[],d=l.flatMap(v=>v.cams);this.pageInfo={page:o,pages:Math.max(1,a.length),from:d.length?1:0,to:d.length,total:e.length,label:l.map(v=>v.name).join(" · ")};const{profile:w,transport:c}=this.budgetFor(d,d.length),u=s?Rs:0,f=Nt(l.map(v=>v.cams.length),this.box.w,this.box.h,{gap:T,bandGap:T,bandPad:Re,headW:s?0:Os+T,headH:u,minCols:s?2:3,maxCols:s?2:18}),b=f.rows.reduce((v,E)=>v+E,0)||1,$=(this.box.h-l.length*(Re+u)-(b-1)*T)/b,y=U(this.settings?.["media.wall_fit"],1);return n`<div class="bands" data-wall-room data-wall-floors style=${`block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${a.length>1} data-wall-page-index=${o}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${l.map((v,E)=>{const F=v.cams.filter(z=>z.status!=="online").length,A=v.cams.filter(z=>t.has(z.id)).length;return n`<section class="band" style=${`flex: ${f.rows[E]??1} 1 0`} data-wall-floor=${v.id} aria-label=${v.name}>
          <div class="bh"><b>${v.name}</b><span>${i("{n} מצלמות",{n:v.cams.length})}</span>${F?n`<span class="bad">${i("{n} מנותקות",{n:F})}</span>`:h}${A?n`<span class="evn">${i("{n} עם אירוע",{n:A})}</span>`:h}</div>
          <div class="cells" style=${`--c:${f.cols};--r:${f.rows[E]??1}`}>${L(v.cams,z=>z.id,z=>this.renderTile(z,{profile:w,transport:c,n:d.length,rowPx:$,fit:y,mark:t.get(z.id)}))}</div>
        </section>`})}
    </div>`}get floorsPer(){return Dt(this.floorsChoice,window.innerWidth,this.phone.matches)}renderList(e,t){const s=this.phone.matches,r=Kt(this.box.h,this.listRowPx||(s?As:Fs),s?0:this.listHeadPx||Is),a=q(e,r,this.page);this.pageInfo={page:a.page,pages:a.pages,from:a.from,to:a.to,total:e.length},this.pageIds=a.items.map(c=>c.id),this.liveOrder=[],this.capNote=null,this.tech={shown:a.items.length,total:this.wallTotal,profile:this.wallProfile(),transport:de(he(this.settings),this.settings?.["media.wall_mse_fallback"]),cap:0,n:r};const o=new Map;for(const c of this.events??[])c.camera_id&&(!o.has(c.camera_id)||Date.parse(o.get(c.camera_id).occurred_at)<Date.parse(c.occurred_at))&&o.set(c.camera_id,c);const l=a.items.map(c=>({id:c.id,cam:c})),d=c=>c.stopPropagation(),w=[{key:"thumb",label:"",width:"calc(var(--sw-s-10) * 2.4)",card:"hide",render:c=>c.cam.status==="offline"?n`<span class="thumb"></span>`:n`<img class="thumb" alt="" loading="lazy" src=${H(c.cam.id,this.posterBust)} />`},{key:"name",label:i("מצלמה"),card:"title",kind:"truncate",render:c=>n`<b>${c.cam.name}</b>${t.has(c.cam.id)?n` <span class="note" data-wall-list-mark>· ${this.markText(t.get(c.cam.id))}</span>`:h}`},{key:"place",label:i("קומה"),card:"meta",render:c=>this.floorName(c.cam)||"—"},{key:"rec",label:i("מקליט"),hideBelow:"tablet",render:c=>[c.cam.recorder_name,c.cam.channel?i("ערוץ {n}",{n:c.cam.channel}):""].filter(Boolean).join(" · ")||"—"},{key:"state",label:i("מצב"),card:"badge",render:c=>n`<sw-badge kind=${c.cam.status==="online"?"live":c.cam.status==="offline"?"offline":"unknown"}></sw-badge>`},{key:"ev",label:i("אירוע אחרון"),card:"meta",render:c=>{const u=o.get(c.cam.id);return u?`${P[u.type]??P.other} · ${J(u.occurred_at)}`:"—"}},{key:"act",label:"",kind:"actions",hideBelow:"phone",render:c=>n`<span class="rowact">
          <sw-button variant="ghost" size="sm" iconOnly icon="play" label=${i("צפייה חיה")} data-wall-list-live=${c.cam.id} @click=${u=>{d(u),this.openCamera(c.cam.id)}}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="history" label=${i("הקלטות")} @click=${u=>{d(u),M("/investigate/playback",{camera:c.cam.id})}}></sw-button>
        </span>`}];return n`<div class="listroom" data-wall-room data-wall-list style=${`block-size:${Math.max(0,this.box.h)}px`}>
      <sw-table dense .columns=${w} .rows=${l} .rowAttrs=${c=>({"data-wall-list-row":String(c.id)})} @row-select=${c=>this.openCamera(c.detail.id)}></sw-table>
    </div>`}measureList(){if(!this.listView)return;const t=this.renderRoot.querySelector("sw-table")?.shadowRoot,s=t?.querySelector("tbody tr");if(!s)return;const r=Math.ceil(s.getBoundingClientRect().height),a=t?.querySelector("thead"),o=a?Math.ceil(a.getBoundingClientRect().height):0;r>20&&(Math.abs(r-this.listRowPx)>1||Math.abs(o-this.listHeadPx)>1)&&(this.listRowPx=r,this.listHeadPx=o,this.requestUpdate())}get placeData(){return k()?{cams:this.cams?O(this.cams):[],floors:this.floors,rooms:this.rooms}:{cams:Ae,floors:ee,rooms:we}}get areaKey(){return k()?this.areaFilter:j(this.areaFilter,ee,we)?this.areaFilter:""}get treeAvailable(){const e=this.placeData;return!this.explicit&&Vt(e.floors.length,k()?this.recorders.length:0,e.rooms.length)}get treeShown(){return!this.phone.matches&&window.innerWidth>=ge&&this.treeAvailable&&this.treeSetting&&(this.treeOpen??!0)}get treeSetting(){return Bt(this.settings?.["ui.wall_tree"],!0)}setTreeOpen(e){this.treeOpen=e,C(X,e?"open":"closed")}renderTree(){const{cams:e,floors:t,rooms:s}=this.placeData;return n`<sw-card class="side" data-wall-tree><div class="sidein">
      <div class="sidehead"><h2>${i("אזורים")}</h2><button type="button" class="tbkey" data-wall-tree-fold aria-label=${i("קיפול העץ")} title=${i("קיפול העץ")} @click=${()=>this.setTreeOpen(!1)}><sw-icon name="chevron" size=${16}></sw-icon></button></div>
      <div class="sidescroll">
        ${t.length||s.length?n`<sw-place-tree heading="" .rows=${ve(e,t,i("כל הבניין"),s,this.treeFolded)} .selected=${this.areaKey||"all"} data-wall-place-tree
          @place-select=${r=>this.setArea(r.detail==="all"?"":r.detail)}
          @place-toggle=${r=>this.toggleTreeFloor(r.detail)}></sw-place-tree>`:h}
        ${k()&&this.recorders.length>=2?n`<div class="lbl">${i("מקליטים")}</div>
            <div class="chips">${this.recorders.map(r=>n`<sw-chip ?selected=${this.recorderFilter===r.id} icon="storage" .count=${e.filter(a=>a.recorder_id===r.id).length} data-wall-recorder-chip=${r.id} @click=${()=>this.setRecorder(this.recorderFilter===r.id?"":r.id)}>${r.name}</sw-chip>`)}</div>`:h}
      </div>
    </div></sw-card>`}areaItems(){const{cams:e,floors:t,rooms:s}=this.placeData,r=t.map(l=>({id:`f:${l.id}`,label:l.name,group:i("קומות"),count:e.filter(d=>(d.floor_ids??[]).includes(l.id)).length})).filter(l=>l.count>0),a=k()&&this.recorders.length>=2?this.recorders.map(l=>({id:`r:${l.id}`,label:l.name,group:i("מקליטים"),count:e.filter(d=>d.recorder_id===l.id).length})):[],o=ve(e,t,"",s).filter(l=>xe(l.id)).map(l=>{const d=xe(l.id)?.floor??"";return{id:`f:${l.id}`,label:l.name,group:d?`${t.find(w=>w.id===d)?.name??""} · ${i("חדרים")}`:i("חדרים"),count:l.count??0}});return[{id:"all",label:i("כל הבניין"),count:e.length},...r,...o,...a]}get areaValue(){return k()&&this.recorderFilter?`r:${this.recorderFilter}`:this.areaKey?`f:${this.areaKey}`:"all"}pickArea(e){e.startsWith("f:")?(this.setRecorder(""),this.setArea(e.slice(2))):e.startsWith("r:")?(this.setArea(""),this.setRecorder(e.slice(2))):(this.setArea(""),this.setRecorder(""))}areaDropdown(){return n`<sw-dropdown slot="actions" class="tb" data-wall-area tall label=${i("אזור")} icon="layers"
      dd-style=${this.tabsMode.ddStyle} dd-size=${Fe} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${this.areaItems()} .value=${this.areaValue} @change=${e=>this.pickArea(e.detail.id)}></sw-dropdown>`}areaSelectEl(e){const t=this.areaItems(),s=this.areaValue,r=[...new Set(t.map(a=>a.group).filter(a=>!!a))];return n`<select aria-label=${i("אזור")} data-wall-area title=${e} @change=${a=>this.pickArea(a.target.value)}>
      <option value="all" ?selected=${s==="all"}>${i("כל הבניין")}</option>
      ${r.map(a=>n`<optgroup label=${a}>${t.filter(o=>o.group===a).map(o=>n`<option value=${o.id} ?selected=${o.id===s}>${o.label}</option>`)}</optgroup>`)}
    </select>`}densityValue(e){const t=N(e,this.layoutMax);return this.savedView?t.find(s=>s.all?this.perPage>=e:s.n===this.perPage)?.id??"":Wt(this.perPage,e,this.layoutMax)}setFocusN(e){this.focusN=e,C(Ce,String(e)),this.setPage(0)}setFloorsPer(e){this.floorsChoice=e,C(Me,e),this.setPage(0)}densityControl(e){if(this.cameras||this.listView)return h;const t=this.mode;if(t==="focus"){const a=Ht.map(o=>({value:String(o),label:`1+${o}`,attrs:{"data-wall-focus-n":String(o)}}));return n`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות סביב המוקד")} .options=${a} .value=${String(this.focusCount)}
        @change=${o=>this.setFocusN(Number(o.detail.value))}></sw-segmented>`}if(t==="floors"){const a=[{value:"one",label:i("קומה"),attrs:{"data-wall-floors-per":"one"}},{value:"two",label:i("שתי קומות"),attrs:{"data-wall-floors-per":"two"}},{value:"all",label:i("כל הבניין"),attrs:{"data-wall-floors-per":"all"}}];return n`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("קומות בעמוד")} .options=${a} .value=${this.floorsPer}
        @change=${o=>this.setFloorsPer(o.detail.value)}></sw-segmented>`}const s=N(e,this.layoutMax);if(s.length<2)return h;const r=s.map(a=>({value:a.id,label:a.all?window.innerWidth<Ie?i("הכול"):i("הכול {n}",{n:e}):String(a.n),title:a.all?i("כל המצלמות ({n})",{n:e}):i("{n} בעמוד",{n:a.n}),attrs:{"data-wall-density-key":a.id}}));return n`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות בעמוד")} .options=${r} .value=${this.densityValue(e)}
      @change=${a=>this.pickCount(a.detail.value==="all"?be:Number(a.detail.value))}></sw-segmented>`}densitySelect(e,t){const s=N(e,this.layoutMax),r=this.densityValue(e);return n`<select aria-label=${i("מספר מצלמות")} data-wall-count-select title=${t} @change=${a=>{const o=a.target.value;this.pickCount(o==="all"?be:Number(o))}}>
      ${r?h:n`<option value="" selected disabled>${i("{n} מצלמות",{n:this.perPage})}</option>`}
      ${s.map(a=>n`<option value=${a.id} ?selected=${a.id===r}>${a.all?i("כל המצלמות ({n})",{n:e}):i("{n} מצלמות",{n:a.n})}</option>`)}
    </select>`}demoCams(){const e=this.areaKey;if(!e)return pe;const t=new Set(Ae.filter(s=>ws(s,e,Ns)).map(s=>s.id));return pe.filter(s=>t.has(s.id))}renderDemo(){const e=this.demoCams(),t=qt(this.count||9,e.length),s=e.slice(0,t),r=this.fillScreen,a=window.innerWidth>=768?this.bestFit(s.map(()=>1),r):null,o=r&&!!a,l=a?a.cols:t===1?1:t===2||t<=4?2:t<=9?3:4,d=n`
      <div class="grid ${a?"fit":""} ${o?"fill":""}" data-wall-room style="--cols:${l};--tile:${a?`${a.tile}px`:"auto"}${o&&a?`;--tile-h:${a.tileH}px`:""}" ?data-wall-fill=${o}>
        ${s.map(w=>n`<sw-camera-tile name=${w.name} data-demo-cam=${w.id} meta=${`${w.floor} · ${this.stream==="auto"?t>4?i("משני"):i("ראשי"):this.stream==="main"?i("ראשי"):i("משני")}`} state=${w.state} scene=${gt[w.id]??"lobby"} ?compact=${t>=9} @click=${()=>M(`/live/cameras/${w.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${i("נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.",{n:t})}</div>
    `;return this.full||!this.treeShown?d:n`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>${this.renderTree()}<div class="wmain" data-wall-main>${d}</div></div>`}setPage(e){const t=Math.max(0,Math.floor(e)||0);if(t!==this.page){this.page=t,this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet,this.inView.clear();for(const s of this.refused.values())window.clearTimeout(s);this.refused.clear(),this.ceiling=void 0}}turnPage(e){this.setPage(vt(this.pageInfo.page,this.pageInfo.pages,e))}get rtl(){try{return getComputedStyle(this).direction!=="ltr"}catch{return!0}}setFull(e){if(e){this.menuOpen=!1,this.full=!0;try{this.requestFullscreen?.()?.catch(()=>{})}catch{}return}const t=ie("exit",this.full,this.wallIsFullscreen(),!!document.fullscreenElement);t.leaveMode&&(this.full=!1),t.exitBrowser&&document.exitFullscreen?.()?.catch(()=>{})}wallIsFullscreen(){return this.getRootNode().fullscreenElement===this}renderPager(e){const{page:t,pages:s,from:r,to:a,total:o,label:l}=this.pageInfo;if(s<=1)return h;const d=l||i("מצלמות {from}–{to} מתוך {total}",{from:r,to:a,total:o});return n`<div slot=${e==="toolbar"?"actions":h} class="pager ${e==="toolbar"?"tb":""}" role="group" aria-label=${i("עמודים")} data-wall-pager data-place=${e}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${d}>${e==="toolbar"&&window.innerWidth<Ie?`${t+1} / ${s}`:i("עמוד {page} מתוך {pages}",{page:t+1,pages:s})}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`}renderFullBar(){const{page:e,pages:t}=this.pageInfo;return n`<div class="fullbar" role="toolbar" aria-label=${i("קיר מלא")} data-wall-fullbar>
      ${t>1?n`<button type="button" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${i("עמוד {page} מתוך {pages}",{page:e+1,pages:t})}</span>
          <button type="button" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:h}
      <button type="button" data-wall-full-exit aria-label=${i("יציאה מקיר מלא")} title=${i("יציאה מקיר מלא (Esc)")} @click=${()=>this.setFull(!1)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`}openKiosk(){const e=ps(this.filter);this.savedView?e.set("view",this.savedView):this.cameras&&e.set("cameras",this.cameras);const t=e.toString(),s=`${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${t?`?${t}`:""}`;window.open(s,"_blank","noopener")}setFill(e){this.fillChoice=e?"on":"off",C(Oe,this.fillChoice)}toggleEvents(){this.evOpen=!this.evOpen,C(Te,this.evOpen?"":"closed")}get canArrange(){return k()&&this.canManage&&!!this.cams?.length&&!re("wall_arrange")}key(e,t,s,r,a,o=!0){return n`<button slot=${o?"actions":h} type="button" class="tbkey" data-wall-key-name=${e} aria-label=${s} title=${s} aria-pressed=${r===null?h:String(r)} @click=${a}><sw-icon name=${t} size=${18}></sw-icon></button>`}viewSeg(e,t){const s=[{value:"tiles",label:i("אריחים"),icon:n`<sw-icon name="grid" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"tiles"}},{value:"list",label:i("רשימה"),icon:n`<sw-icon name="list" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"list"}}];return n`<sw-segmented slot=${e?"actions":h} class="tb" size="sm" data-wall-view label=${i("תצוגה")} labels=${t?"none":"all"} .options=${s} .value=${this.listView?"list":"tiles"}
      @change=${r=>this.setListView(r.detail.value==="list")}></sw-segmented>`}moreKey(e=!0){return n`<button slot=${e?"actions":h} type="button" class="tbkey" data-wall-more aria-label=${i("עוד")} title=${i("עוד")} aria-haspopup="dialog" aria-expanded=${String(this.menuOpen)}
      @click=${t=>{this.menuAnchor=t.currentTarget,this.menuOpen=!this.menuOpen}}><sw-icon name="more" size=${18}></sw-icon></button>`}renderMenu(e){const t=[{value:"grid",label:i("רשת"),attrs:{"data-wall-mode-key":"grid"}},{value:"focus",label:i("מוקד"),attrs:{"data-wall-mode-key":"focus"}},{value:"floors",label:i("קומות"),attrs:{"data-wall-mode-key":"floors"}}],s=[{value:"auto",label:i("אוטו"),title:i("איכות: אוטו ({q})",{q:this.defaultProfile()==="sub"?i("רגילה"):i("גבוהה")}),attrs:{"data-wall-quality-key":"auto"}},{value:"sub",label:i("רגילה"),attrs:{"data-wall-quality-key":"sub"}},{value:"main",label:i("גבוהה"),attrs:{"data-wall-quality-key":"main"}}],r=()=>this.menuOpen=!1,a=(o,l,d,w)=>n`<button type="button" class="mrow" data-wall-menu-item=${d} @click=${()=>{r(),w()}}><span><sw-icon name=${o} size=${16}></sw-icon>${l}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`;return n`<sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${i("עוד")} data-wall-menu @pop-close=${r}>
      ${this.menuOpen?n`<div class="menu">
            ${e&&!this.cameras?n`<div class="mrow"><span><sw-icon name="layers" size=${16}></sw-icon>${i("מצב הקיר")}</span><sw-segmented size="sm" label=${i("מצב הקיר")} data-wall-mode .options=${t} .value=${this.mode} @change=${o=>this.setMode(me(o.detail.value))}></sw-segmented></div>`:h}
            <div class="mrow"><span><sw-icon name="aperture" size=${16}></sw-icon>${i("איכות")}</span><sw-segmented size="sm" label=${i("איכות")} data-wall-quality .options=${s} .value=${this.stream} @change=${o=>this.setQuality(o.detail.value)}></sw-segmented></div>
            ${e&&!this.listView&&this.mode==="grid"?n`<div class="mrow"><span><sw-icon name="grid" size=${16}></sw-icon>${i("עמודות")}</span><sw-field><select data-wall-cols-select aria-label=${i("עמודות בקיר")} @change=${o=>this.setCols(Number(o.target.value)||0)}>
                  ${Ut.map(o=>n`<option value=${o} ?selected=${o===this.colsOverride}>${o===0?i("עמודות אוטו"):o===1?i("עמודה אחת"):i("{n} עמודות",{n:o})}</option>`)}
                </select></sw-field></div>`:h}
            <div class="mrow"><span><sw-icon name="fit" size=${16}></sw-icon>${i("מילוי האריח")}</span><sw-toggle size="sm" labelHidden label=${i("מילוי האריח")} data-wall-fill-toggle .checked=${this.fillOn} @change=${o=>this.setFill(ce(o))}></sw-toggle></div>
            <hr />
            <button type="button" class="mrow" data-open-kiosk @click=${()=>{r(),this.openKiosk()}}><span><sw-icon name="screen" size=${16}></sw-icon>${i("קיוסק בלשונית חדשה")}</span><sw-icon name="chevron" size=${14}></sw-icon></button>
            ${this.canArrange?a("grip",i("סידור הקיר"),"arrange",()=>this.openSettings()):h}
            ${e?a("bookmark",i("תצוגות שמורות"),"views",()=>M("/live/views")):h}
            <hr />
            ${this.techNote()}
          </div>`:h}
    </sw-player-pop>`}techNote(){const e=this.tech;return e?n`<div class="note" data-wall-note>${ts(e.shown,e.total)} · ${i("פרופיל {profile}",{profile:e.profile==="sub"?i("משני"):i("ראשי")})} · ${i("תעבורה {transport}",{transport:e.transport})} · ${i("מכסת זרמים {n}",{n:e.cap})}${e.shown>e.cap?` — ${i("מעבר למכסה מוצג צילום בלבד")}`:""} · ${i("צילומים מתרעננים כל דקה")}${this.capNote?n`<br /><span data-wall-cap-note>${this.capNote.live===0?i("עמוד של {n} אריחים: צילומים מתרעננים בלבד",{n:e.n}):i("מוצגות {live} מצלמות חיות מתוך {of}",{live:this.capNote.live,of:this.capNote.of})} · ${i("המכסה: הגדרות ‹ {where}",{where:this.capNote.where})}</span>`:h}</div>`:n`<div class="note" data-wall-note>${i("נתוני הדגמה")}</div>`}demoViewSelect(e){return n`<select aria-label=${i("תצוגה")} data-wall-demo-view title=${e||h} @change=${t=>this.view=t.target.value}>${Z.map(t=>n`<option value=${t.id} ?selected=${t.id===this.view}>${t.label}</option>`)}</select>`}get capsuleField(){return this.tabsMode.ddStyle==="capsule"}iconKey(e,t,s,r){return n`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${t} title=${t}><sw-icon name=${e} size=${20} aria-hidden="true"></sw-icon>${s?n`<span class="kbadge" aria-hidden="true">${s}</span>`:h}${r}</sw-field>`}renderPhoneBar(e,t){const s=this.phoneBarMode==="labels",r=this.areaItems().find(f=>f.id===this.areaValue)?.label??i("כל הבניין"),a=Y(i("אזור"),r),o=this.densityValue(t),l=Y(i("מספר מצלמות"),o==="all"?i("כל המצלמות ({n})",{n:t}):i("{n} מצלמות",{n:o||this.perPage})),d=this.treeAvailable,w=!this.cameras&&!this.listView&&this.mode==="grid"&&N(t,this.layoutMax).length>1,c=e&&((this.cams?O(this.cams).length:0)>=G||!!this.query),u=this.searchOpen||!!this.query;return n`<div slot="actions" class="pbar" data-wall-phone-bar data-mode=${s?"labels":"icons"}
        @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
        ${d?s?n`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="layers">${this.areaSelectEl(a)}</sw-field>`:this.iconKey("layers",a,"",this.areaSelectEl(a)):h}
        ${w?s?n`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.densitySelect(t,l)}</sw-field>`:this.iconKey("grid",l,ns(this.savedView?this.perPage:fe(this.perPage,t,this.layoutMax),t,!!this.cameras),this.densitySelect(t,l)):h}
        ${c?this.key("search","search",i("חיפוש מצלמה"),u,()=>this.searchOpen=!u,!1):h}
        ${e?h:(()=>{const f=Y(i("תצוגה"),Z.find(b=>b.id===this.view)?.label??"");return s?n`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.demoViewSelect(f)}</sw-field>`:this.iconKey("grid",f,"",this.demoViewSelect(f))})()}
        <span class="sp"></span>
        ${e?this.viewSeg(!1,!0):h}
        ${this.moreKey(!1)}
        ${this.keyHintText?n`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>`:h}
      </div>
      ${c&&u?n`<div slot="actions" class="pbar2">${this.searchField(G,!1)}</div>`:h}`}render(){const e=k(),t=this.filteredPool(),s=e?t?t.length:0:this.demoCams().length;e||(this.pageInfo={page:0,pages:1,from:0,to:0,total:s});const r=e?this.renderApi():this.renderDemo();if(this.full)return n`<div class="full" data-wall-full>${r}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;const a=this.phone.matches;return n`
      <sw-page heading=${i("כל המצלמות")} subheading=${e?"":`${i("{n} מצלמות",{n:s})} · ${i("תצוגה: {view}",{view:Z.find(o=>o.id===this.view)?.label??""})} · ${i("נתוני הדגמה")}`} wide ?actions-inline=${!a} ?actions-stack=${!a} data-wall-head data-wall-mode=${this.mode} ?data-wall-list=${this.listView}>
        ${a?this.renderPhoneBar(e,s):this.renderDeskBar(e,s)}
        ${r}
        ${this.renderSettingsDialog()}
        ${this.renderMenu(e)}
      </sw-page>
    `}renderDeskBar(e,t){const s=this.treeAvailable&&!this.treeShown,r=s&&this.treeSetting&&window.innerWidth>=ge?n`<button slot="actions" type="button" class="tbkey" data-wall-tree-open aria-pressed="false" aria-label=${i("עץ האזורים")} title=${i("עץ האזורים")} @click=${()=>this.setTreeOpen(!0)}><sw-icon name="building" size=${18}></sw-icon></button>`:h;if(!e)return n`
        ${r}
        ${s?this.areaDropdown():h}
        <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${Fe} icon="grid">${this.demoViewSelect("")}</sw-field>
        ${this.moreKey()}
        ${this.key("full","fit",i("קיר מלא"),null,()=>this.setFull(!0))}
      `;const a=this.mode;return n`
      ${r}
      ${s?this.areaDropdown():h}
      ${this.densityControl(t)}
      ${this.renderPager("toolbar")}
      ${this.searchField(this.cams?O(this.cams).length:0)}
      ${this.cameras?h:n`<button slot="actions" type="button" class="tbkey" data-wall-focus-key aria-pressed=${String(a==="focus")} aria-label=${i("מצב מוקד")} title=${a==="focus"?i("חזרה לרשת"):i("מצב מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד")} @click=${()=>this.setMode(a==="focus"?"grid":"focus")}><sw-icon name="target" size=${18}></sw-icon></button>`}
      ${a==="focus"&&!this.listView&&this.eventsAllowed?n`<button slot="actions" type="button" class="tbkey" data-wall-events-key aria-pressed=${String(this.evOpen)} aria-label=${i("לוח האירועים")} title=${i("לוח האירועים")} @click=${()=>this.toggleEvents()}><sw-icon name="bell" size=${18}></sw-icon></button>`:h}
      ${this.viewSeg(!0,window.innerWidth<1700)}
      ${this.moreKey()}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${i("קיר מלא")} title=${i("קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)")} @click=${()=>this.setFull(!0)}><sw-icon name="fit" size=${18}></sw-icon></button>
    `}};p.styles=[ds,$t`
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
    /* CAMWALL-REDESIGN-2630 step 4: a labelled capsule is 160 px wide at least (it wraps instead) - at 320 px two of them (the area and
       the count) shared a row at about 150 px each and the count's label ("12 מצלמות") was 2 px wider than its capsule (crystal) */
    .pbar sw-field[capsule] {
      min-inline-size: min(calc(var(--sw-s-10) * 4), 100%);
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
    /* the pager and the icon keys (.pager, .pg, .pgtext, .tbkey) are shared with the single-camera screen: screens/cam-toolbar-css.ts */
    .fullbar button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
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
      /* the 38 px drawn key inside the touch-target hit box (REVIEW-2600C M4): screens/cam-toolbar-css.ts */
    }
    /* ---- CAMWALL-REDESIGN-2630 (owner approved the round-2 mockup, 10.12): the side tree, the focus and floors modes, the list, "עוד" ---- */
    :host {
      /* the side panels' width and a list / event row's height, built from existing tokens */
      --cw-side: calc(var(--sw-s-10) * 6.5);
      --cw-row: calc(var(--sw-s-10) + var(--sw-s-3));
    }
    .wbody {
      display: flex;
      gap: var(--sw-s-3);
      align-items: flex-start;
      min-inline-size: 0;
    }
    .wmain {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
    }
    .full .wbody,
    .full .wmain {
      flex: 1;
      min-block-size: 0;
    }
    sw-card.side {
      flex: none;
      /* the card's padding and border are inside the wall's height (the card is content-box by default: 30 px over the grid's room) */
      box-sizing: border-box;
      inline-size: var(--cw-side);
      block-size: var(--wall-h, auto);
      overflow: hidden;
    }
    .sidein {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      block-size: 100%;
      min-block-size: 0;
      overflow: hidden;
    }
    .sidehead {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
    }
    .sidehead h2 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.01em;
    }
    .sidescroll {
      flex: 1;
      min-block-size: 0;
      overflow: hidden auto;
      overscroll-behavior: contain;
    }
    .lbl {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-medium);
      margin-block: var(--sw-s-2) var(--sw-s-1);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1);
    }
    a.all {
      display: block;
      text-align: center;
      padding: var(--sw-s-2);
      border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border);
      color: var(--sw-accent-text);
      text-decoration: none;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    a.all:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    sw-segmented.tb {
      flex: none;
    }
    /* the focus and floors modes: a grid that fills its room both ways (cells of minmax(0, 1fr)); a tile takes its whole cell */
    .cells {
      display: grid;
      gap: var(--sw-s-2);
      grid-template-columns: repeat(var(--c), minmax(0, 1fr));
      grid-template-rows: repeat(var(--r), minmax(0, 1fr));
      min-block-size: 0;
    }
    .cells sw-camera-tile {
      aspect-ratio: auto;
      inline-size: 100%;
      block-size: 100%;
      min-block-size: 0;
    }
    .cells .cell-sel {
      box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-accent);
    }
    .focus {
      position: relative;
      min-inline-size: 0;
      min-block-size: 0;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
    }
    .focus sw-camera-tile {
      position: absolute;
      inset: 0;
      border-radius: var(--sw-r-lg);
    }
    .vtop {
      position: absolute;
      inset-block-start: var(--sw-s-3);
      inset-inline-end: var(--sw-s-3);
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      max-inline-size: calc(100% - var(--sw-s-6));
      padding: var(--sw-s-1) var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 62%, transparent);
      color: var(--sw-on-video);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      line-height: 1.25;
      pointer-events: none;
      overflow-wrap: anywhere;
    }
    .vtop small {
      font-weight: var(--sw-fw-regular);
      opacity: 0.85;
      font-size: var(--sw-fs-xs);
    }
    .vbar {
      position: absolute;
      inset-block-end: var(--sw-s-3);
      inset-inline: 0;
      margin-inline: auto;
      inline-size: max-content;
      max-inline-size: calc(100% - var(--sw-s-4));
      z-index: 3;
      display: flex;
      align-items: center;
      gap: calc(var(--sw-s-1) / 2);
      padding: var(--sw-s-1);
      border-radius: var(--sw-r-pill);
      background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
      color: var(--sw-on-video);
      box-shadow: var(--sw-shadow-2);
    }
    .vbar button,
    .vbar a {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-1);
      min-inline-size: var(--sw-s-10);
      block-size: var(--sw-s-10);
      padding: 0 var(--sw-s-2);
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: inherit;
      font: inherit;
      font-size: var(--sw-fs-sm);
      text-decoration: none;
      cursor: pointer;
    }
    @media (hover: hover) and (pointer: fine) {
      .vbar button:hover,
      .vbar a:hover {
        background: var(--sw-video-hover);
      }
    }
    .vbar button:focus-visible,
    .vbar a:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .bands {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      min-block-size: 0;
    }
    .band {
      display: flex;
      gap: var(--sw-s-2);
      min-block-size: 0;
      padding: var(--sw-s-2);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-3);
      box-sizing: border-box;
    }
    .band .cells {
      flex: 1;
      min-inline-size: 0;
    }
    .band .bh {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 2.6);
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: calc(var(--sw-s-1) / 2);
      padding-inline: var(--sw-s-2);
      min-inline-size: 0;
    }
    .band .bh b {
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold);
      letter-spacing: -0.02em;
      color: var(--sw-heading);
      line-height: 1.15;
      overflow-wrap: anywhere;
    }
    .band .bh span {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-variant-numeric: tabular-nums;
    }
    .band .bh .bad {
      color: var(--sw-danger);
      font-weight: var(--sw-fw-semibold);
    }
    .band .bh .evn {
      color: var(--sw-warning-text, var(--sw-warning));
      font-weight: var(--sw-fw-semibold);
    }
    /* the events panel of the focus mode */
    .evlist {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
    }
    .evrow {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-block-size: var(--cw-row);
      padding: var(--sw-s-1);
      border: 0;
      border-radius: var(--sw-r-md);
      background: transparent;
      font: inherit;
      color: inherit;
      cursor: pointer;
      text-align: start;
      -webkit-tap-highlight-color: transparent;
      transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    .evrow[aria-current='true'] {
      background: var(--sw-accent-soft);
    }
    @media (hover: hover) and (pointer: fine) {
      .evrow:hover:not([aria-current='true']) {
        background: var(--sw-surface-2);
      }
    }
    /* step 4: a pressed row answers at once (a finger has no hover) */
    .evrow:active:not([aria-current='true']) {
      background: var(--sw-surface-3);
    }
    .evrow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .evrow img,
    .evrow .noimg {
      flex: none;
      inline-size: calc(var(--sw-s-10) * 1.8);
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .evrow > span {
      min-inline-size: 0;
      flex: 1;
    }
    .evrow .n {
      display: block;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      font-size: var(--sw-fs-sm);
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .evrow .k {
      display: block;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .evrow .k[data-kind='offline'] {
      color: var(--sw-danger);
    }
    .evnone {
      padding: var(--sw-s-3) var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    /* the list view */
    .listroom {
      min-block-size: 0;
      overflow: hidden;
    }
    .thumb {
      display: block;
      inline-size: calc(var(--sw-s-10) * 1.9);
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
    }
    .rowact {
      display: inline-flex;
      gap: var(--sw-s-1);
    }
    /* "עוד": the rows of the menu (inside sw-player-pop - a card beside the key, a sheet on a phone) */
    .menu {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .mrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      min-block-size: var(--sw-s-10);
    }
    .mrow > span:first-child {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
    }
    .menu hr {
      border: 0;
      border-block-start: thin solid var(--sw-border);
      margin: var(--sw-s-1) 0;
      inline-size: 100%;
    }
    .menu button.mrow {
      border: 0;
      background: transparent;
      font: inherit;
      color: inherit;
      cursor: pointer;
      padding: 0 var(--sw-s-2);
      margin-inline: calc(var(--sw-s-2) * -1);
      border-radius: var(--sw-r-md);
      text-align: start;
    }
    @media (hover: hover) and (pointer: fine) {
      .menu button.mrow:hover {
        background: var(--sw-surface-2);
      }
    }
    .menu button.mrow:active {
      background: var(--sw-surface-3);
    }
    .menu button.mrow:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    .menu sw-field {
      inline-size: auto;
      min-inline-size: calc(var(--sw-s-10) * 3);
    }
    .menu .note {
      padding-block-start: var(--sw-s-1);
    }
    /* the phone's toolbar: one row of keys - the area, the density, the search, tiles / list, "עוד" */
    .pbar2 {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      inline-size: 100%;
    }
    .pbar .sp {
      flex: 1;
      min-inline-size: 0;
    }
    /* the phone's keys are 44 px touch targets, shaped as the row's picker keys (.ikey) */
    .pbar .tbkey {
      flex: none;
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      border-radius: var(--sw-dd-radius, calc(var(--sw-s-2) + var(--sw-s-1) / 2));
    }
    .pbar2 sw-field.wsearch {
      flex: 1 1 100%;
      inline-size: auto;
    }
    /* a laptop / tablet: the one toolbar row a little tighter (see NARROW_BAR) */
    @media (min-width: 768px) and (max-width: 1279px) {
      sw-page {
        --sw-page-actions-gap: var(--sw-s-1h);
      }
      .pager.tb .pgtext {
        min-inline-size: calc(var(--sw-s-10) * 1.2);
      }
      /* step 4 (the design pass): the search starts from its smallest width here - with the focus mode's extra key (the events
         panel) the row was 8 px too wide at 1024 px and the full-wall key dropped to a second row */
      sw-field.tb.wsearch {
        flex-basis: calc(var(--sw-s-10) * 2.5);
        min-inline-size: calc(var(--sw-s-10) * 2.5);
      }
    }
    @media (max-width: 767px) {
      .wbody {
        flex-direction: column;
        gap: var(--sw-s-2);
      }
      .wmain {
        inline-size: 100%;
      }
      .band {
        flex-direction: column;
        padding: var(--sw-s-2);
      }
      .band .bh {
        inline-size: auto;
        flex-direction: row;
        align-items: baseline;
        justify-content: flex-start;
        gap: var(--sw-s-2);
        padding-inline: 0;
      }
    }
  `,ss];m([se()],p.prototype,"cameras",2);m([se({type:Boolean})],p.prototype,"fromMap",2);m([se()],p.prototype,"savedView",2);m([g()],p.prototype,"viewCams",2);m([g()],p.prototype,"viewChoice",2);m([g()],p.prototype,"viewMissing",2);m([g()],p.prototype,"count",2);m([g()],p.prototype,"stream",2);m([g()],p.prototype,"liveSet",2);m([g()],p.prototype,"view",2);m([g()],p.prototype,"page",2);m([g()],p.prototype,"full",2);m([g()],p.prototype,"cams",2);m([g()],p.prototype,"recorders",2);m([g()],p.prototype,"recorderFilter",2);m([g()],p.prototype,"areaFilter",2);m([g()],p.prototype,"floors",2);m([g()],p.prototype,"rooms",2);m([g()],p.prototype,"treeFolded",2);m([g()],p.prototype,"query",2);m([g()],p.prototype,"modeChoice",2);m([g()],p.prototype,"listView",2);m([g()],p.prototype,"treeOpen",2);m([g()],p.prototype,"menuOpen",2);m([g()],p.prototype,"searchOpen",2);m([g()],p.prototype,"focusId",2);m([g()],p.prototype,"focusN",2);m([g()],p.prototype,"evOpen",2);m([g()],p.prototype,"evKind",2);m([g()],p.prototype,"floorsChoice",2);m([g()],p.prototype,"fillChoice",2);m([g()],p.prototype,"events",2);m([g()],p.prototype,"settings",2);m([g()],p.prototype,"error",2);m([g()],p.prototype,"posterBust",2);m([g()],p.prototype,"canManage",2);m([g()],p.prototype,"editingRows",2);m([g()],p.prototype,"dialogError",2);m([g()],p.prototype,"dialogBusy",2);m([g()],p.prototype,"colsOverride",2);m([g()],p.prototype,"keyHintText",2);m([g()],p.prototype,"box",2);p=m([yt("live-wall")],p);const Ae=bt(),Ns=new Set(ee.map(e=>e.id)),R=e=>e.status!=="offline"&&e.can_view_live!==!1,V=e=>e.live_kind==="still",Ie=1280,Ds=48,Ks=(e,t)=>t>0?(e%t+t)%t:0;export{p as LiveWall,te as WALL_STREAM_KEY};
