import{a as We,K as Be,eu as He,ac as qe,bw as je,N as k,jR as Ue,jS as Ye,jT as Ge,jU as Qe,f8 as C,j as Xe,jV as Ze,fa as re,jv as Je,aZ as oe,aq as et,bn as ne,c as tt,f as le,p as st,z as ce,A as w,dd as D,ap as de,b as l,aS as R,aj as P,jW as it,jX as at,jY as rt,jZ as ot,j_ as he,fb as nt,e as we,s as j,n as lt,E as ae,o as g,ft as ct,q as dt}from"./index-CW9WyD-c.js";import"./sw-place-tree-dzhMQpBA.js";import"./sw-chip-DfdID2ym.js";import"./sw-table-CCOJW1Tq.js";import{f as ht,p as wt}from"./fit-rows-B4eckIyC.js";import"./sw-player-pop-BWXlkP2J.js";import{v as pt,p as pe,d as ut,w as mt,a as ue,e as ft,f as gt,s as vt,b as bt,c as $t,g as me,F as yt,h as xt,i as kt,j as St,k as zt,l as _t,m as Et,n as Ct,o as Mt,q as Pt,r as Ot,t as Tt,W as fe,u as Ft,x as ge,y as V,z as Rt,A as At,C as ve,B as It,D as Lt,E as Nt}from"./wall-layout-DZ1wYY1y.js";import{j as be,k as se,d as $e,a as Kt,l as Dt}from"./catalog-CFpFfbn-.js";import{F as Vt}from"./folded-places-CFz6QfrA.js";import{d as Wt}from"./maps-CaQ1QBW-.js";import{w as A,C as Bt,b as Ht,m as W,o as qt,r as jt,a as Ut,c as Yt,d as Gt,e as Qt,f as ye,g as Xt}from"./wall-refresh-CcS6Cg3u.js";import{b as Zt}from"./bubble-chrome-Cds3oSzW.js";import{K as Jt,a as es,b as ts,w as ss,k as U,c as is}from"./wall-phone-bar-D44uRxy4.js";import{t as i}from"./live-yYUBTn40.js";import{l as as}from"./load-state-CuUcNcWv.js";import{r as rs,a as os,c as ns}from"./wall-context-ePwQhLOU.js";import{S as ls,g as cs,k as ds,s as hs,h as xe,i as ws,v as ps,b as us,j as ms,l as fs,w as ke,e as Y,d as G,a as gs}from"./wall-paging-DJDGWMHq.js";import{W as vs,t as bs}from"./wall-shortage-DFhXE5pg.js";import{d as $s,b as Se,e as Q,S as X,f as Z,p as ys,g as xs,i as ks,a as Ss,h as zs}from"./wall-filter-D0t9n4Hu.js";import{t as _s}from"./sub-areas-DiF6q0Io.js";import{l as Es}from"./views-dm6s5Hqw.js";import{l as Cs,E as O,t as Ms}from"./events-B6JtbYfw.js";import"./sw-logo-art-PLtEZJxU.js";import"./sub-area-rows-Bj7IVNNm.js";import"./demo-C7lzP4vb.js";import"./media-CfNpPJ8C.js";import"./load-state-logic-BQY85pC8.js";function Ps(e,t){const s=[];let r=0,a=0;for(const o of e){const c=Math.min(Math.max(1,o),t);a+c>t&&(r+=1,a=0),s.push({row:r,col:a}),a+=c}return s}function q(e,t){const s=Ps(e,t);return s.length?s[s.length-1].row+1:0}function Os(e,t,s,r,a){const o=(s-a*(t-1))/t;if(r<=120)return o;const c=q(e.map(u=>Math.min(u,t)),t),d=(r-a*Math.max(0,c-1))/c*(16/9);return Math.min(o,d)}function Ts(e,t){const s=e.map(r=>Math.min(Math.max(1,r),t));return q(s,t)*t-s.reduce((r,a)=>r+a,0)}const Fs=80,ze=4/3,_e=21/9,Rs=.55,As=.5;function Ne(e,t,s,r,a,o=!1){if(!o||r<=120){const f=Os(e,t,s,r,a);return{w:f,h:f*9/16}}const c=q(e.map(f=>Math.min(Math.max(1,f),t)),t),d=(s-a*(t-1))/t,u=(r-a*Math.max(0,c-1))/Math.max(1,c);return d>0&&u>0?d/u>_e?{w:u*_e,h:u}:d/u<ze?{w:d,h:d/ze}:{w:d,h:u}:{w:0,h:0}}function Is(e,t,s,r,a=!1){const o=e.reduce((n,h)=>n+h,0);if(!t||s<120||o<1)return null;const c=[];for(let n=1;n<=o;n++){const h=Ne(e,n,t,s,r,a);h.w>Fs&&c.push({cols:n,w:h.w,h:h.h,area:h.w*h.h,empty:Ts(e,n)})}if(!c.length)return null;const d=Math.max(...c.map(n=>n.area)),u=(n,h)=>h.area-n.area||n.cols-h.cols;let f;if(a&&s>120){const n=c.filter(v=>v.area>=d*As),h=v=>v.empty===0?0:v.empty===1?1:2;f=n.sort((v,b)=>h(v)-h(b)||u(v,b))[0]}else f=c.filter(n=>n.area>=d*Rs).sort((n,h)=>n.empty-h.empty||u(n,h))[0];return{cols:f.cols,tile:H(f.w,a),tileH:H(f.h,a)}}const H=(e,t=!1)=>t?Math.floor(e*100)/100:Math.floor(e);var Ls=Object.defineProperty,Ns=Object.getOwnPropertyDescriptor,m=(e,t,s,r)=>{for(var a=r>1?void 0:r?Ns(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(a=(r?c(t,s,a):c(a))||a);return r&&a&&Ls(t,s,a),a};const ie="sw.wall.quality";function Ks(){try{const e=localStorage.getItem(ie);return e==="main"||e==="sub"?e:"auto"}catch{return"auto"}}const F=8,Ds=8,B=()=>window.innerWidth<768?Ds:F,Vs=8,Ws=100,Ee="sw.wall.count",Ce="sw.wall.mode",Me="sw.wall.view",J="sw.wall.tree",Pe="sw.wall.focus_n",Oe="sw.wall.floors",Bs="sw.wall.tree_folded",Te="sw.wall.events",Fe="sw.wall.fill",E=e=>{try{return localStorage.getItem(e)??""}catch{return""}},M=(e,t)=>{try{t?localStorage.setItem(e,t):localStorage.removeItem(e)}catch{}},Hs=2e4,Re=16,qs=112,js=26,Us=53,Ys=66,Gs=44,Qs=e=>{try{return new URLSearchParams(window.location.hash.split("?")[1]??"").get(e)??""}catch{return""}},ee=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":`${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`},Ae="sm",te=[{id:"all",label:i("כל המצלמות")},{id:"outside",label:i("חוץ")},{id:"inside",label:i("פנים")},{id:"night",label:i("לילה")}];let p=class extends We{constructor(){super(...arguments),this.bubbleSkin=new Be(this),this.tabsMode=new He(this,"security"),this.phone=new qe(this),this.cameras="",this.fromMap=!1,this.savedView="",this.viewCams=null,this.viewChoice=0,this.viewMissing=!1,this.count=0,this.stream=Ks(),this.liveSet=new Set,this.snapBust=Date.now(),this.stills=new ls(()=>this.requestUpdate()),this.pageIds=[],this.poller=new je(this),this.inView=new Set,this.refused=new Map,this.shed=new vs(this,{name:"live wall",transport:()=>this.tech?.transport??"auto",live:()=>this.liveSet,changed:()=>this.reallocate()}),this.shortageFor=null,this.wanted=new Set,this.graceTimers=new Map,this.liveOrder=[],this.liveCap=16,this.capNote=null,this.ioMargin=-1,this.ioFull=!1,this.observed=new WeakSet,this.view="all",this.page=0,this.full=!1,this.pageInfo={page:0,pages:1,from:0,to:0,total:0},this.swipeFrom=null,this.swiped=!1,this.cams=null,this.recorders=[],this.recorderFilter=(()=>{try{return localStorage.getItem("sw.wall.recorder")??""}catch{return""}})(),this.areaFilter=(()=>{try{return localStorage.getItem("sw.wall.area")??""}catch{return""}})(),this.floors=[],this.rooms=[],this.folded=new Vt(this,Bs),this.query="",this.modeChoice=E(Ce),this.urlMode="",this.listView=E(Me)==="list",this.treeOpen=E(J)==="open"?!0:E(J)==="closed"?!1:null,this.menuOpen=!1,this.searchOpen=!1,this.focusId="",this.focusN=Number(E(Pe))||0,this.evOpen=E(Te)!=="closed",this.evKind="all",this.floorsChoice=E(Oe),this.fillChoice=E(Fe),this.events=null,this.eventsDenied=!1,this.eventsFailed=!1,this.tech=null,this.settings=null,this.error="",this.posterBust=Date.now(),this.canManage=!1,this.editingRows=null,this.dialogError="",this.dialogBusy=!1,this.editingOriginal=new Map,this.allCams=[],this.colsOverride=(()=>{try{return Number(localStorage.getItem("sw.wall.cols")??0)||0}catch{return 0}})(),this.keyHintText="",this.hintTimer=0,this.hintHideTimer=0,this.hintKey=null,this.hintStart=null,this.onKeyPress=e=>{this.hintKey=null,window.clearTimeout(this.hintTimer);const t=this.keyOf(e);t&&(this.hintStart={x:e.clientX,y:e.clientY},this.hintTimer=window.setTimeout(()=>{this.hintKey=t,this.keyHintText=t.getAttribute("data-hint")??"",window.clearTimeout(this.hintHideTimer),this.hintHideTimer=window.setTimeout(()=>this.keyHintText="",Jt)},es))},this.onKeyMove=e=>{this.hintStart&&Math.hypot(e.clientX-this.hintStart.x,e.clientY-this.hintStart.y)>ts&&this.onKeyRelease()},this.onKeyRelease=()=>{window.clearTimeout(this.hintTimer),this.hintStart=null},this.onKeyClick={handleEvent:e=>{this.hintKey&&this.keyOf(e)===this.hintKey&&(e.preventDefault(),e.stopPropagation()),this.hintKey=null},capture:!0},this.onKeyMenu=e=>{this.keyOf(e)&&e.preventDefault()},this.box={w:0,h:0},this.measure=()=>{const e=this.renderRoot.querySelector("[data-wall-room]");if(!e)return;const t=Math.round(e.clientWidth),s=e.getBoundingClientRect(),r=[];for(let d=e.nextElementSibling;d;d=d.nextElementSibling)r.push({bottom:d.getBoundingClientRect().bottom,position:getComputedStyle(d).position});const a=cs(s.bottom,r),o=this.full?Vs:this.phone.matches?16:24,c=Math.round(window.innerHeight-s.top-a-o-(this.full?0:this.bottomNavReserve()));(t!==this.box.w||c!==this.box.h)&&(this.box={w:t,h:c})},this.viewRetry=0,this.viewTries=0,this.typedQuery=$s(e=>this.setQuery(e),zs),this.offScreenEdit=null,this.orderIds=[],this.wallTotal=0,this.listPer=0,this.listOf="",this.menuAnchor=null,this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.composedPath().some(o=>o instanceof HTMLElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(o.tagName)||o.isContentEditable||o.tagName==="SW-DIALOG"||o.tagName==="SW-PLAYER-POP"||o.getAttribute("role")==="listbox"))||this.editingRows||this.menuOpen)return;if(e.key==="Escape"&&this.full){e.preventDefault(),this.setFull(!1);return}const r=this.pageInfo.pages;if(r<=1)return;const a=ds(e.key,this.rtl);a&&(e.preventDefault(),a==="first"?this.setPage(0):a==="last"?this.setPage(r-1):this.turnPage(a))},this.onSwipeStart=e=>{this.swiped=!1,this.swipeFrom=e.pointerType==="mouse"||this.pageInfo.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const s=hs(e.clientX-t.x,e.clientY-t.y,this.rtl);s&&(this.swiped=!0,window.setTimeout(()=>this.swiped=!1,400),this.turnPage(s))},this.onSwipeCancel=()=>{this.swipeFrom=null},this.onSwipeClick={handleEvent:e=>{this.swiped&&(this.swiped=!1,e.preventDefault(),e.stopPropagation())},capture:!0},this.onFullscreenChange=()=>{xe("change",this.full,this.wallIsFullscreen(),!!document.fullscreenElement).leaveMode&&(this.full=!1)}}setCols(e){this.colsOverride=e;try{localStorage.setItem("sw.wall.cols",String(e))}catch{}}get phoneBarMode(){return ss(this.settings?.["ui.wall_phone_bar"])}keyOf(e){return e.target?.closest?.("[data-wall-key]")??null}bottomNavReserve(){if(!this.phone.matches)return 0;const s=(this.getRootNode().elementsFromPoint?.(window.innerWidth/2,window.innerHeight-6)??[]).find(r=>r!==this&&!this.contains(r)&&(r.localName==="nav"||getComputedStyle(r).position==="fixed"));return s?Math.max(0,window.innerHeight-s.getBoundingClientRect().top):0}bestFit(e,t=!1){return Is(e,this.box.w,this.box.h,B(),t)}fitTile(e,t,s,r,a=!1){return Ne(e,t,s,r,B(),a)}get fillScreen(){return window.innerWidth>=768&&this.fillOn}get fillOn(){return this.fillChoice==="on"?!0:this.fillChoice==="off"?!1:ws(this.settings?.["ui.wall_fill_screen"])}willUpdate(e){this.toggleAttribute("data-full",this.full),e.has("cameras")&&e.get("cameras")!==void 0&&this.setPage(0),e.has("savedView")&&(e.get("savedView")!==void 0&&this.setPage(0),this.viewChoice=0,this.loadView())}async loadView(e=!1){const t=this.savedView;if(window.clearTimeout(this.viewRetry),e||(this.viewMissing=!1,this.viewTries=0),!t||!k()){this.viewCams=null;return}try{const s=(await Es()).views.find(a=>a.id===t);if(this.savedView!==t||!this.isConnected)return;this.viewTries=0;const r=s?{name:s.name,cameras:s.cameras,cols:s.cols,rows:s.rows}:null;JSON.stringify(r)!==JSON.stringify(this.viewCams)&&(this.viewCams=r),this.viewMissing=!s}catch{if(this.savedView!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),ps(this.viewTries++))}}get explicit(){return!!this.cameras||!!this.savedView}get filter(){return this.explicit?{recorder:"",area:"",query:this.query}:{recorder:this.recorderFilter,area:this.areaFilter,query:this.query}}get picked(){return this.cameras?this.cameras.split(",").filter(Boolean):this.savedView?this.viewCams?.cameras??[]:[]}filteredPool(){if(!this.cams)return null;const e=this.picked,t=Se(this.cams,this.filter,this.floorIdSet,this.rooms);if(!e.length)return A(t);if(this.cameras)return t.filter(r=>e.includes(r.id));const s=new Map(t.map(r=>[r.id,r]));return e.map(r=>s.get(r)).filter(r=>!!r)}get floorIdSet(){return new Set(this.floors.map(e=>e.id))}setArea(e){this.areaFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.area",e)}catch{}}setQuery(e){e!==this.query&&(this.query=e.slice(0,80),this.setPage(0))}clearFilter(){this.typedQuery.cancel(),this.query="",this.setPage(0),!this.explicit&&(this.setRecorder(""),this.setArea(""))}updated(){this.measure(),this.measureList(),this.observeTiles(),this.reallocate()}scrollRoot(){let e=this;for(;e;){const t=e.parentElement??e.getRootNode().host??null;if(!t||!(t instanceof Element))return null;const s=getComputedStyle(t).overflowY;if(s==="auto"||s==="scroll"||s==="overlay")return t;e=t}return null}observeTiles(){if(!this.cams||typeof IntersectionObserver>"u")return;const e=Array.from(this.renderRoot.querySelectorAll("sw-camera-tile[data-cam]"));if(!e.length)return;const t=Math.round(e[0].getBoundingClientRect().height)||180;(!this.io||Math.abs(t-this.ioMargin)>40||this.ioFull!==this.full)&&(this.io?.disconnect(),this.observed=new WeakSet,this.ioMargin=t,this.ioFull=this.full,this.io=new IntersectionObserver(s=>this.onIntersect(s),{root:this.full?null:this.scrollRoot(),rootMargin:`${t}px 0px ${t}px 0px`}));for(const s of e)this.observed.has(s)||(this.observed.add(s),this.io.observe(s))}onIntersect(e){for(const t of e){const s=t.target.dataset.cam;if(!s)continue;const r=this.graceTimers.get(s);t.isIntersecting?this.inView.add(s):this.inView.delete(s),t.isIntersecting?(r!==void 0&&window.clearTimeout(r),this.graceTimers.delete(s),this.wanted.add(s)):this.wanted.has(s)&&r===void 0&&this.graceTimers.set(s,window.setTimeout(()=>{this.graceTimers.delete(s),this.wanted.delete(s),this.reallocate()},Ue))}this.reallocate()}reallocate(){if(!this.cams)return;const e=new Set(this.listView?[]:this.pageIds);for(const c of[...this.wanted])e.has(c)||this.wanted.delete(c);const{state:t}=this.shed,s=t.room(this.liveOrder,Math.min(this.liveCap,this.ceiling??this.liveCap)),r=c=>this.refused.has(c)||t.still.has(c),a=new Set([...this.wanted].filter(c=>!r(c))),o=typeof IntersectionObserver>"u"?new Set(this.liveOrder.filter(c=>!r(c)).slice(0,s)):Ye(this.liveOrder,a,new Set([...this.liveSet].filter(c=>!r(c))),s);Ge(o,this.liveSet)||(this.liveSet=o)}onPlayerStatus(e){const t=e.detail,s=bs(e);this.shed.onPlayerStatus(e),t?.code==="remote_live_cap"&&(!s||this.refused.has(s)||(this.ceiling=Math.min(this.ceiling??1/0,Math.max(1,this.liveSet.size-(this.liveSet.has(s)?1:0))),this.refused.set(s,window.setTimeout(()=>{this.refused.delete(s),this.refused.size||(this.ceiling=void 0),this.reallocate()},Qe)),this.reallocate()))}retryAllLive(){this.shed.retry(),C.clear(),this.menuOpen=!1,this.menuAnchor?.focus()}restartSnapTimer(){this.isConnected&&this.poller.every("snap",Xe(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(Ze(this.pageIds,this.inView,typeof IntersectionObserver<"u")))}wallProfile(){return this.stream!=="auto"?this.stream:this.defaultProfile()}defaultProfile(){return re()?this.settings?.["remote.wall_profile"]==="main"?"main":"sub":this.settings?.["media.wall_profile"]??"sub"}setQuality(e){C.clear(),this.stream=e==="main"?"main":e==="sub"?"sub":"auto";try{this.stream==="auto"?localStorage.removeItem(ie):localStorage.setItem(ie,this.stream)}catch{}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this),window.addEventListener("resize",this.measure),window.addEventListener("keydown",this.onKeyDown),document.addEventListener("fullscreenchange",this.onFullscreenChange),this.urlMode=Qs("mode"),C.clear(),this.page=rs(window.location.hash),this.offScreenEdit=Je({id:"wall-arrange",label:i("סידור הקיר"),icon:"grid",can:()=>k()&&this.canManage&&!!this.cams?.length&&!oe("wall_arrange"),run:()=>this.openSettings()}),this.load(),this.poller.every("poster",6e4,()=>{this.posterBust=Date.now()}),this.poller.every("cameras",Bt,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.editingRows}),this.poller.every("events",Hs,()=>this.loadEvents(),{when:()=>this.wantEvents,fresh:!1}),this.restartSnapTimer()}disconnectedCallback(){super.disconnectedCallback(),this.offScreenEdit?.(),this.offScreenEdit=null,this.poller.cancel("poster"),this.poller.cancel("snap"),this.poller.cancel("cameras"),this.poller.cancel("events"),this.menuOpen=!1,this.typedQuery.cancel(),this.stills.cancel(),window.clearTimeout(this.viewRetry),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet;for(const e of this.graceTimers.values())window.clearTimeout(e);this.graceTimers.clear();for(const e of this.refused.values())window.clearTimeout(e);this.refused.clear(),this.ceiling=void 0,this.shortageFor=null,this.inView.clear(),this.wanted.clear(),this.ro?.disconnect(),this.ro=void 0,window.removeEventListener("resize",this.measure),window.removeEventListener("keydown",this.onKeyDown),document.removeEventListener("fullscreenchange",this.onFullscreenChange),this.full&&(this.full=!1),this.swipeFrom=null,window.clearTimeout(this.hintTimer),window.clearTimeout(this.hintHideTimer),this.keyHintText="",this.hintKey=null}get perPage(){return this.savedView?pt(this.viewChoice,this.viewCams?.cols??0,this.viewCams?.rows??0):this.count||this.autoCount}get autoCount(){return pe(this.settings?.["ui.wall_count"])||ut(window.innerWidth,this.phone.matches)}get layoutMax(){return mt(this.settings?.["ui.wall_layout_max"])}get mode(){return this.cameras?"grid":ue(this.urlMode||this.modeChoice||this.settings?.["ui.wall_mode"])}setMode(e){this.urlMode="",this.modeChoice=e,C.clear(),M(Ce,e),this.setPage(0),e==="focus"&&this.loadEvents()}pick(e){C.clear([e]),this.focusId=e}setListView(e){this.listView=e,M(Me,e?"list":""),this.setPage(0)}get marksMinutes(){return ft(this.settings?.["ui.wall_event_marks"])}get eventsAllowed(){return k()&&!this.eventsDenied&&et("events.read")}get wantEvents(){return this.eventsAllowed&&!!this.cams?.length&&!this.full&&(this.marksMinutes>0||this.mode==="focus")}async loadEvents(){if(!this.wantEvents)return;const e=Date.now(),t=this.mode==="focus"?1440:this.marksMinutes;try{const s=await Cs({from:ne(e-t*6e4),to:ne(e+6e4),limit:200});if(!this.isConnected)return;this.events=s.events.filter(r=>!!r.camera_id),this.eventsFailed=!1}catch(s){s instanceof tt&&(s.status===401||s.status===403)?(this.eventsDenied=!0,this.eventsFailed=!1,this.events=null):this.eventsFailed=!0}}markMap(){return this.events?gt(this.events,Date.now(),this.marksMinutes):new Map}markText(e){return e?`${O[e.type]??O.other} ${ee(e.occurred_at)}`:""}pickCount(e){if(!this.savedView)return this.setCount(e);this.viewChoice=e,this.setPage(0)}setCount(e){this.count=e,this.setPage(0);try{localStorage.setItem(Ee,vt(e))}catch{}}async load(){if(k())try{const[e,t]=await Promise.all([le(),st()]);if(!this.isConnected)return;this.error="",this.allCams=e.cameras,this.cams=e.cameras.filter(s=>s.enabled&&s.recorder_enabled!==!1),this.recorders=e.recorders??[],this.recorderFilter&&!this.recorders.some(s=>s.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=e.floors??[],this.rooms=e.rooms??[],Q(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync,this.settings=t,this.restartSnapTimer(),this.count=pe(E(Ee)),this.loadEvents()}catch(e){this.error=ce(e)}}async refreshCameras(){if(k()){try{const e=await le();if(!this.isConnected||this.editingRows)return;C.clear(Ht(this.allCams,e.cameras)),this.allCams=e.cameras,this.cams=W(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.recorders=W(this.recorders,e.recorders??[]),this.recorderFilter&&!this.recorders.some(t=>t.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=W(this.floors,e.floors??[]),this.rooms=W(this.rooms,e.rooms??[]),Q(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync}catch{}this.savedView&&this.loadView(!0)}}openSettings(){const e=this.cams??[];this.editingOriginal=qt(e),this.editingRows=jt(e),this.dialogError=""}closeSettings(e){if(this.dialogBusy){const t=e?.currentTarget;t&&(t.open=!0);return}this.editingRows=null,this.dialogError=""}moveRow(e,t){this.editingRows&&(this.editingRows=Ut(this.editingRows,e,t))}setSpan(e,t){this.editingRows&&(this.editingRows=Yt(this.editingRows,e,t))}setHidden(e,t){this.editingRows&&(this.editingRows=Gt(this.editingRows,e,t))}async saveSettings(){const e=this.editingRows;if(e){this.dialogBusy=!0,this.dialogError="";try{const t=Qt(e,this.editingOriginal,this.allCams);await Promise.all(t.map(s=>Wt(s.id,s.body))),this.editingRows=null,await this.load()}catch(t){this.dialogError=ce(t),await this.load()}finally{this.dialogBusy=!1}}}renderSettingsDialog(){const e=this.editingRows;if(!e)return w;const t=[{v:1,label:i("1 עמודה")},{v:2,label:i("2 עמודות")},{v:3,label:i("3 עמודות")},{v:4,label:i("4 עמודות")}];return l`<sw-dialog open heading=${i("סידור הקיר")} subheading=${i("סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)")} data-wall-settings-dialog @close=${s=>this.closeSettings(s)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${D(e,s=>s.id,(s,r)=>l`<div class="settings-row ${s.hidden?"is-hidden":""}" data-wall-settings-row=${s.id} ?data-wall-row-hidden=${s.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${i("מוצגת")} data-wall-show=${s.id} .checked=${!s.hidden} @change=${a=>this.setHidden(r,!de(a))}></sw-toggle>${i("מוצגת")}</label>
            <div class="settings-move">
              <button data-wall-move-up=${s.id} ?disabled=${!ye(e,r,-1)} @click=${()=>this.moveRow(r,-1)} aria-label=${i("הזז למעלה")}>↑</button>
              <button data-wall-move-down=${s.id} ?disabled=${!ye(e,r,1)} @click=${()=>this.moveRow(r,1)} aria-label=${i("הזז למטה")}>↓</button>
            </div>
            <div class="settings-name">${s.name}</div>
            <sw-field label=${i("רוחב")}><select data-wall-span=${s.id} .value=${String(s.span)} @change=${a=>this.setSpan(r,Number(a.target.value))}>${t.map(a=>l`<option value=${a.v} .selected=${a.v===s.span}>${a.label}</option>`)}</select></sw-field>
          </div>`)}
      </div>
      ${this.dialogError?l`<div class="err" data-wall-settings-error>${this.dialogError}</div>`:w}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${()=>this.saveSettings()}>${this.dialogBusy?i("שומר…"):i("שמור")}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${()=>this.closeSettings()}>${i("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}setRecorder(e){this.recorderFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.recorder",e)}catch{}}searchField(e,t=!0){return e<X&&!this.query?w:l`<sw-field slot=${t?"actions":w} type="search" class="tb wsearch" data-wall-search placeholder=${i("חיפוש מצלמה")} .value=${this.query}
      @input=${s=>this.typedQuery.call(s.target.value??"")} @search-clear=${()=>this.typedQuery.flush("")}></sw-field>`}renderApi(){const e=this.cams?Se(this.cams,this.filter,this.floorIdSet,this.rooms):this.cams,t=e&&A(e),s=e&&t?e.length-t.length:0;if(this.error)return l`<sw-state-panel state="error" hint=${this.error} actionLabel=${i("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.savedView&&this.viewMissing)return l`<sw-state-panel icon="camera" state="empty" heading=${i("התצוגה השמורה לא נמצאה")} hint=${i("ייתכן שנמחקה, או שאינה משותפת איתך.")} actionLabel=${R("#/live/wall")?i("כל המצלמות"):""} data-wall-view-missing @action=${()=>P("/live/wall")}></sw-state-panel>`;if(!t||!e||this.savedView&&!this.viewCams)return l`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.length&&Z(this.filter)&&this.cams?.length)return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;if(!t.length&&s)return l`<sw-state-panel icon="camera" state="empty" heading=${i("כל המצלמות מוסתרות בקיר")} data-wall-all-hidden></sw-state-panel>`;if(!t.length)return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות זמינות")} hint=${i("המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.")}><div style="margin-block-start:10px">${R("#/system/devices")?l`<sw-button @click=${()=>P("/system/devices")}>${i("למצלמות")}</sw-button>`:w}</div></sw-state-panel>`;if(!it())return l`<sw-state-panel icon="camera" state="empty" heading=${at} hint=${rt} actionLabel=${R(he)?ot:""} data-webrtc-required @action=${()=>window.location.hash=he}></sw-state-panel>`;const r=this.picked,a=this.filteredPool()??[];if(!a.length&&Z(this.filter))return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;this.orderIds=a.map(h=>h.id),this.wallTotal=t.length;const o=this.markMap(),c=this.mode,d=this.phone.matches,u=this.listView?this.renderList(a,o):c==="focus"?this.renderFocus(a,o):c==="floors"?this.renderFloors(a,o):this.renderGrid(a,o),f=!this.full&&this.treeShown,n=!this.full&&c==="focus"&&!this.listView&&!d&&this.evOpen&&this.eventsAllowed;return l`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>
      ${f?this.renderTree():w}
      <div class="wmain" data-wall-main>
        ${u}
        ${d&&!this.full?this.renderPager("below"):w}
        ${r.length?l`<div class="note" data-wall-picked>${this.cameras?i("מפה: {n} מצלמות שנבחרו",{n:a.length}):i('תצוגה שמורה "{name}": {n} מצלמות',{name:this.viewCams?.name??"",n:a.length})}${a.length<r.length&&!Z(this.filter)?` ${i("({n} לא זמינות)",{n:r.length-a.length})}`:""} ·<a href="#/live/wall">${i("כל המצלמות")}</a>${this.fromMap?l` · <a href="#" data-back-to-map @click=${h=>{h.preventDefault(),history.back()}}>${i("חזרה למפה")}</a>`:w}</div>`:w}
      </div>
      ${n?this.renderEventsPanel(a):w}
    </div>`}budgetFor(e,t){const s=re()?Number(this.settings?.["remote.max_live_streams"]??16):null,r=nt(this.settings?.["media.max_live_sessions"]??16,s),a=us(r,this.settings?.["media.wall_live_per_page"],t,this.settings?.["media.wall_stills_above"]);this.pageIds=e.map(n=>n.id);const o={mode:this.mode,full:this.full,layout:`${this.perPage}|${this.savedView?"view":this.cameras?"pick":""}`,ids:this.pageIds},c=this.shortageFor;(!c||c.ids.length!==o.ids.length||c.ids.some((n,h)=>n!==o.ids[h])||c.mode!==o.mode||c.full!==o.full||c.layout!==o.layout)&&(c&&(ms(c,o)?this.shed.state.reclamp(new Set(o.ids)):this.shed.state.reset()),this.shortageFor=o),this.liveOrder=e.filter(n=>T(n)&&!I(n)).map(n=>n.id),this.liveCap=a;const d=fs(this.wallProfile(),t),u=ke(we(this.settings),this.settings?.["media.wall_mse_fallback"]),f=Number(this.settings?.["media.max_live_sessions"]??16);return this.capNote=this.liveOrder.length>a?{live:a,of:this.liveOrder.length,where:s!=null&&s<=f&&a===s?i("גישה מרחוק"):i("מדיה")}:null,this.tech={shown:e.length,total:this.wallTotal,profile:d,transport:u,cap:a,n:t},{profile:d,transport:u}}renderTile(e,t){const s=T(e)&&!I(e)&&this.liveSet.has(e.id);return l`<sw-camera-tile
      name=${t.bare?"":e.name}
      aria-label=${e.name}
      state=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"}
      data-cam=${e.id}
      ?data-ev=${!!t.mark}
      ?live=${s}
      ?lean=${this.shed.state.lean}
      flat
      ?caps=${!t.band}
      .decodeIssue=${this.shed.state.own(e.id)}
      ?snapshotOnly=${T(e)&&!s}
      .stillRefresh=${I(e)&&T(e)?e.still_refresh_s??10:0}
      cameraId=${e.id}
      profile=${t.profile}
      ?autoProfile=${this.stream==="auto"}
      fastFallback
      patient
      transport=${t.transport}
      .encoding=${e.encoding??null}
      poster=${e.status==="offline"?"":j(e.id,I(e)?void 0:T(e)&&!s?this.stills.bust(e.id,this.snapBust):this.posterBust)}
      ?compact=${t.n>=9}
      ?short=${t.n>=9&&t.rowPx>0&&t.rowPx<Ws}
      arrival=${bt(this.settings?.["ui.wall_arrival_badge"])}
      .mark=${this.markText(t.mark)}
      @player-status=${r=>this.onPlayerStatus(r)}
      @player-decode=${this.shed.onPlayerDecode}
      fit=${t.fit}
      style=${t.style??""}
      @click=${t.onPick??(()=>this.openCamera(e.id))}></sw-camera-tile>`}openCamera(e){const t=this.savedView?this.viewCams?.name||i("תצוגה שמורה"):this.cameras?i("בחירה מהמפה"):i("כל המצלמות");os({href:window.location.hash||"#/live/wall",page:this.pageInfo.page,ids:this.orderIds,label:t}),P(`/live/cameras/${e}`)}floorName(e){const t=(e.floor_ids??[]).find(s=>this.floors.some(r=>r.id===s));return t?this.floors.find(s=>s.id===t)?.name??"":""}renderGrid(e,t){const s=this.layoutMax,r=this.cameras?Math.min(Math.max(1,e.length),s):this.savedView?$t(this.perPage,e.length,s,s):me(this.perPage,e.length,s),a=Y(e,r,this.page),o=a.items;this.pageInfo={page:a.page,pages:a.pages,from:a.from,to:a.to,total:e.length};const c=x=>Math.max(1,Math.min(x.grid_col_span,4)),d=o.map(c);if(a.pages>1)for(;d.length<r;)d.push(1);const u=this.fillScreen,f=window.innerWidth<768,n=f?null:this.bestFit(d,u),h=this.colsOverride?Math.min(this.colsOverride,Math.max(1,d.length)):n?n.cols:r===1?1:r===2||r<=4?2:r<=9?3:r<=16?4:r<=25?5:6,v=!this.colsOverride&&f?Math.min(h,2):h;let b=n&&!this.colsOverride?n:null;if(this.box.w&&(this.colsOverride||!b)){const x=this.fitTile(d.map(S=>Math.min(S,v)),h,this.box.w,f?0:this.box.h,u);x.w>80&&Number.isFinite(x.w)&&(b={cols:h,tile:H(x.w,u&&this.box.h>120),tileH:H(x.h,u&&this.box.h>120)})}let y=0;if(f&&!this.colsOverride&&this.box.h>120){const x=q(d.map(K=>Math.min(K,v)),v),S=Math.floor((this.box.h-(x-1)*B())/Math.max(1,x));S>=Zs&&(y=S)}const $=u&&!!b&&this.box.h>120||y>0,_=b&&(this.colsOverride||!f)?b.tile:0,L=y||(b?b.tileH:0),N=y||($&&b?b.tileH:_*9/16),z=B(),{profile:Ke,transport:De}=this.budgetFor(o,r),Ve=this.settings?.["media.wall_fit"];return l`
      <div class="grid ${b||y?"fit":""} ${$?"fill":""}" data-wall-room style="--cols:${h};--tile:${b?`${b.tile}px`:"auto"}${$?`;--tile-h:${L}px`:""}" data-wall-cols=${h} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${$}
        ?data-paged=${a.pages>1} data-wall-page-index=${a.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${D(o,x=>x.id,x=>{const S=Math.min(c(x),v),K=S>1&&!$?_?`${S*_+(S-1)*z} / ${_*9/16}`:`${16*S} / 9`:"";return this.renderTile(x,{profile:Ke,transport:De,n:r,rowPx:N,fit:G(Ve,S),mark:t.get(x.id),style:`grid-column: span ${S}${K?`; aspect-ratio: ${K}`:""}`})})}
      </div>
    `}latestEventCamera(e){const t=new Set(e.map(r=>r.id));let s=null;for(const r of this.events??[])r.camera_id&&t.has(r.camera_id)&&r.type!=="offline"&&(!s||Date.parse(r.occurred_at)>Date.parse(s.occurred_at))&&(s=r);return s?.camera_id??""}get focusCount(){return this.phone.matches?yt:xt(this.focusN||kt(window.innerWidth))}renderFocus(e,t){const s=this.phone.matches,r=this.focusCount,a=St(r,s),o=zt(e,this.focusId,this.latestEventCamera(e)),c=o?e.filter(y=>y.id!==o.id):e,d=Y(c,r,this.page);this.pageInfo={page:d.page,pages:d.pages,from:d.from,to:d.to,total:c.length};const u=o?[o,...d.items]:d.items,{profile:f,transport:n}=this.budgetFor(u,u.length),h=this.box.h>0?(this.box.h-(a.rows-1)*F)/a.rows:0,v=G(this.settings?.["media.wall_fit"],1),b=o?this.floorName(o):"";return l`<div class="cells" data-wall-room data-wall-focus-grid style=${`--c:${a.cols};--r:${a.rows};block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${d.pages>1} data-wall-page-index=${d.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${o?l`<div class="focus" ?data-lean=${this.shed.state.lean} ?data-live=${T(o)&&!I(o)&&this.liveSet.has(o.id)} style=${`grid-column: 1 / span ${a.fc}; grid-row: 1 / span ${a.fr}`} data-wall-focus=${o.id}>
            ${this.renderTile(o,{profile:this.stream==="sub"?"sub":"main",transport:n,n:1,rowPx:0,fit:v,mark:t.get(o.id),bare:!0})}
            <span class="vtop">${o.name}${b?l`<small>· ${b}</small>`:w}</span>
            <div class="vbar" role="toolbar" aria-label=${i("המצלמה במוקד")}>
              <a href=${`#/investigate/playback?camera=${encodeURIComponent(o.id)}`} data-wall-focus-recordings title=${i("הקלטות")} aria-label=${i("הקלטות")}><sw-icon name="history" size=${18}></sw-icon></a>
              <button type="button" data-wall-focus-open title=${i("פתיחת המצלמה")} @click=${()=>this.openCamera(o.id)}><sw-icon name="expand" size=${18}></sw-icon>${s?w:i("פתיחה")}</button>
            </div>
          </div>`:w}
      ${D(d.items,y=>y.id,y=>this.renderTile(y,{profile:f,transport:n,n:u.length,rowPx:h,fit:v,mark:t.get(y.id),onPick:()=>this.pick(y.id)}))}
    </div>`}renderEventsPanel(e){const t=new Map(e.map(o=>[o.id,o])),s=[{value:"all",label:i("הכול")},{value:"motion",label:i("תנועה")},{value:"line",label:i("קו")},{value:"offline",label:i("ניתוק")}],r=o=>this.evKind==="all"||(this.evKind==="motion"?o.type==="motion"||o.type==="person"||o.type==="vehicle":this.evKind==="line"?o.type==="line"||o.type==="field":o.type==="offline"||o.type==="tamper"),a=(this.events??[]).filter(o=>!!o.camera_id&&t.has(o.camera_id)&&r(o)).sort((o,c)=>Date.parse(c.occurred_at)-Date.parse(o.occurred_at)).slice(0,40);return l`<sw-card class="side" data-wall-events><div class="sidein">
      <div class="sidehead"><h2>${i("אירועים")}</h2><span class="note">${i("24 השעות האחרונות")}</span></div>
      <sw-segmented size="sm" block label=${i("סוג אירוע")} data-wall-events-kind .options=${s} .value=${this.evKind} @change=${o=>this.evKind=o.detail.value}></sw-segmented>
      <div class="sidescroll">
        ${this.eventsFailed?as({heading:i("האירועים לא נטענו"),retry:()=>this.loadEvents()}):w}
        ${a.length?l`<div class="evlist">${a.map(o=>{const c=t.get(o.camera_id??"");return c?l`<button type="button" class="evrow" data-wall-event=${o.id} aria-current=${String(this.focusId===c.id)} @click=${()=>this.pick(c.id)}>
                ${o.thumbnail?l`<img alt="" loading="lazy" src=${Ms(o.id)} />`:c.status==="offline"?l`<span class="noimg"></span>`:l`<img alt="" loading="lazy" src=${j(c.id,this.posterBust)} />`}
                <span><span class="n">${c.name}</span><span class="k" data-kind=${o.type}>${O[o.type]??O.other} · ${ee(o.occurred_at)}</span></span>
              </button>`:w})}</div>`:this.eventsFailed?w:l`<div class="evnone" data-wall-events-empty>${this.events===null?i("טוען אירועים…"):i("אין אירועים ב־24 השעות האחרונות")}</div>`}
      </div>
      <a class="all" href="#/investigate/events">${i("כל האירועים")}</a>
    </div></sw-card>`}renderFloors(e,t){const s=this.phone.matches,r=_t(e,this.floors,i("בלי קומה")),a=Et(r,Ct(this.floorsPer,r.length),Nt),o=Js(this.page,a.length),c=a[o]??[],d=c.flatMap($=>$.cams);this.pageInfo={page:o,pages:Math.max(1,a.length),from:d.length?1:0,to:d.length,total:e.length,label:c.map($=>$.name).join(" · ")};const{profile:u,transport:f}=this.budgetFor(d,d.length),n=s?js:0,h=Mt(c.map($=>$.cams.length),this.box.w,this.box.h,{gap:F,bandGap:F,bandPad:Re,headW:s?0:qs+F,headH:n,minCols:s?2:3,maxCols:s?2:18}),v=h.rows.reduce(($,_)=>$+_,0)||1,b=(this.box.h-c.length*(Re+n)-(v-1)*F)/v,y=G(this.settings?.["media.wall_fit"],1);return l`<div class="bands" data-wall-room data-wall-floors style=${`block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${a.length>1} data-wall-page-index=${o}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${c.map(($,_)=>{const L=$.cams.filter(z=>z.status!=="online").length,N=$.cams.filter(z=>t.has(z.id)).length;return l`<section class="band" style=${`flex: ${h.rows[_]??1} 1 0`} data-wall-floor=${$.id} aria-label=${$.name}>
          <div class="bh"><b>${$.name}</b><span>${i("{n} מצלמות",{n:$.cams.length})}</span>${L?l`<span class="bad">${i("{n} מנותקות",{n:L})}</span>`:w}${N?l`<span class="evn">${i("{n} עם אירוע",{n:N})}</span>`:w}</div>
          <div class="cells" style=${`--c:${h.cols};--r:${h.rows[_]??1}`}>${D($.cams,z=>z.id,z=>this.renderTile(z,{profile:u,transport:f,n:d.length,rowPx:b,fit:y,mark:t.get(z.id),band:!0}))}</div>
        </section>`})}
    </div>`}get floorsPer(){return Pt(this.floorsChoice,window.innerWidth,this.phone.matches)}renderList(e,t){const s=this.phone.matches,r=this.listPer||Ot(this.box.h,s?Ys:Us,s?0:Gs),a=[this.box.w,...e.map(n=>`${n.id} ${n.name}`)].join(`
`);a!==this.listOf&&(this.listCap=void 0),this.listOf=a;const o=Y(e,r,this.page);this.pageInfo={page:o.page,pages:o.pages,from:o.from,to:o.to,total:e.length},this.pageIds=o.items.map(n=>n.id),this.liveOrder=[],this.capNote=null,this.tech={shown:o.items.length,total:this.wallTotal,profile:this.wallProfile(),transport:ke(we(this.settings),this.settings?.["media.wall_mse_fallback"]),cap:0,n:r};const c=new Map;for(const n of this.events??[])n.camera_id&&(!c.has(n.camera_id)||Date.parse(c.get(n.camera_id).occurred_at)<Date.parse(n.occurred_at))&&c.set(n.camera_id,n);const d=o.items.map(n=>({id:n.id,cam:n})),u=n=>n.stopPropagation(),f=[{key:"thumb",label:"",width:"calc(var(--sw-s-10) * 2.4)",card:"hide",render:n=>n.cam.status==="offline"?l`<span class="thumb"></span>`:l`<img class="thumb" alt="" loading="lazy" src=${j(n.cam.id,this.posterBust)} />`},{key:"name",label:i("מצלמה"),card:"title",kind:"truncate",render:n=>l`<b>${n.cam.name}</b>${t.has(n.cam.id)?l` <span class="note" data-wall-list-mark>· ${this.markText(t.get(n.cam.id))}</span>`:w}`},{key:"place",label:i("קומה"),card:"meta",render:n=>this.floorName(n.cam)||"—"},{key:"rec",label:i("מקליט"),hideBelow:"tablet",render:n=>[n.cam.recorder_name,n.cam.channel?i("ערוץ {n}",{n:n.cam.channel}):""].filter(Boolean).join(" · ")||"—"},{key:"state",label:i("מצב"),card:"badge",render:n=>l`<sw-badge kind=${n.cam.status==="online"?"live":n.cam.status==="offline"?"offline":"unknown"}></sw-badge>`},{key:"ev",label:i("אירוע אחרון"),card:"meta",render:n=>{const h=c.get(n.cam.id);return h?`${O[h.type]??O.other} · ${ee(h.occurred_at)}`:"—"}},{key:"act",label:"",kind:"actions",hideBelow:"phone",render:n=>l`<span class="rowact">
          <sw-button variant="ghost" size="sm" iconOnly icon="play" label=${i("צפייה חיה")} data-wall-list-live=${n.cam.id} @click=${h=>{u(h),this.openCamera(n.cam.id)}}></sw-button>
          ${R(ct)?l`<sw-button variant="ghost" size="sm" iconOnly icon="history" label=${i("הקלטות")} @click=${h=>{u(h),P("/investigate/playback",{camera:n.cam.id})}}></sw-button>`:w}
        </span>`}];return l`<div class="listroom" data-wall-room data-wall-list style=${`block-size:${Math.max(0,this.box.h)}px`}>
      <sw-table dense .columns=${f} .rows=${d} .rowAttrs=${n=>({"data-wall-list-row":String(n.id)})} @row-select=${n=>this.openCamera(n.detail.id)}></sw-table>
    </div>`}async measureList(){if(!this.listView)return;const e=this.renderRoot.querySelector("[data-wall-list]"),t=e?.querySelector("sw-table");await t?.updateComplete;const s=[...t?.shadowRoot?.querySelectorAll("tbody tr")??[]].map(d=>d.getBoundingClientRect()),r=Math.ceil(s[0]?.height??0);if(!e||r<=20)return;const a=e.clientHeight-Math.ceil(t?.shadowRoot?.querySelector("thead")?.getBoundingClientRect().height??0);if(a<=0)return;const o=e.getBoundingClientRect().bottom+1,c=ht({height:a,gap:0,first:r,drawn:s.length,whole:s.filter(d=>d.bottom<=o).length},this.listCap);this.listCap=c.cap,c.per!==this.listPer&&(this.listPer&&(this.page=wt(this.pageInfo.page,this.listPer,c.per)),this.listPer=c.per,this.requestUpdate())}get placeData(){return k()?{cams:this.cams?A(this.cams):[],floors:this.floors,rooms:this.rooms}:{cams:Ie,floors:se,rooms:be}}get areaKey(){return k()?this.areaFilter:Q(this.areaFilter,se,be)?this.areaFilter:""}get treeAvailable(){const e=this.placeData;return!this.explicit&&Tt(e.floors.length,k()?this.recorders.length:0,e.rooms.length)}get treeShown(){return!this.phone.matches&&window.innerWidth>=fe&&this.treeAvailable&&this.treeSetting&&(this.treeOpen??!0)}get treeSetting(){return Ft(this.settings?.["ui.wall_tree"],!0)}setTreeOpen(e){this.treeOpen=e,M(J,e?"open":"closed")}renderTree(){const{cams:e,floors:t,rooms:s}=this.placeData;return l`<sw-card class="side" data-wall-tree><div class="sidein">
      <div class="sidehead"><h2>${i("אזורים")}</h2><button type="button" class="tbkey" data-wall-tree-fold aria-label=${i("קיפול העץ")} title=${i("קיפול העץ")} @click=${()=>this.setTreeOpen(!1)}><sw-icon name="chevron" size=${16}></sw-icon></button></div>
      <div class="sidescroll">
        ${t.length||s.length?l`<sw-place-tree heading="" .rows=${ge(e,t,i("כל הבניין"),s,this.folded.ids)} .selected=${this.areaKey||"all"} data-wall-place-tree
          @place-select=${r=>this.setArea(r.detail==="all"?"":r.detail)}
          @place-toggle=${r=>this.folded.toggle(r.detail)}></sw-place-tree>`:w}
        ${k()&&this.recorders.length>=2?l`<div class="lbl">${i("מקליטים")}</div>
            <div class="chips">${this.recorders.map(r=>l`<sw-chip ?selected=${this.recorderFilter===r.id} icon="storage" .count=${e.filter(a=>a.recorder_id===r.id).length} data-wall-recorder-chip=${r.id} @click=${()=>this.setRecorder(this.recorderFilter===r.id?"":r.id)}>${r.name}</sw-chip>`)}</div>`:w}
      </div>
    </div></sw-card>`}areaItems(){const{cams:e,floors:t,rooms:s}=this.placeData,r=t.map(f=>({id:`f:${f.id}`,label:f.name,group:i("קומות"),count:e.filter(n=>(n.floor_ids??[]).includes(f.id)).length})).filter(f=>f.count>0),a=k()&&this.recorders.length>=2?this.recorders.map(f=>({id:`r:${f.id}`,label:f.name,group:i("מקליטים"),count:e.filter(n=>n.recorder_id===f.id).length})):[],o=(f,n)=>h=>{const v=f(h.id);return v?[{id:`f:${h.id}`,label:h.name,group:v.floor?`${t.find(b=>b.id===v.floor)?.name??""} · ${n}`:n,count:h.count}]:[]},c=ge(e,t,"",s,"open"),d=c.flatMap(o(ys,_s("תתי אזורים"))),u=c.flatMap(o(xs,i("חדרים")));return[{id:"all",label:i("כל הבניין"),count:e.length},...r,...d,...u,...a]}get areaValue(){return k()&&this.recorderFilter?`r:${this.recorderFilter}`:this.areaKey?`f:${this.areaKey}`:"all"}pickArea(e){e.startsWith("f:")?(this.setRecorder(""),this.setArea(e.slice(2))):e.startsWith("r:")?(this.setArea(""),this.setRecorder(e.slice(2))):(this.setArea(""),this.setRecorder(""))}areaDropdown(){return l`<sw-dropdown slot="actions" class="tb" data-wall-area tall label=${i("אזור")} icon="layers"
      dd-style=${this.tabsMode.ddStyle} dd-size=${Ae} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${this.areaItems()} .value=${this.areaValue} @change=${e=>this.pickArea(e.detail.id)}></sw-dropdown>`}areaSelectEl(e){const t=this.areaItems(),s=this.areaValue,r=[...new Set(t.map(a=>a.group).filter(a=>!!a))];return l`<select aria-label=${i("אזור")} data-wall-area title=${e} @change=${a=>this.pickArea(a.target.value)}>
      <option value="all" .selected=${s==="all"}>${i("כל הבניין")}</option>
      ${r.map(a=>l`<optgroup label=${a}>${t.filter(o=>o.group===a).map(o=>l`<option value=${o.id} .selected=${o.id===s}>${o.label}</option>`)}</optgroup>`)}
    </select>`}densityValue(e){const t=V(e,this.layoutMax);return this.savedView?t.find(s=>s.all?this.perPage>=e:s.n===this.perPage)?.id??"":Rt(this.perPage,e,this.layoutMax)}setFocusN(e){this.focusN=e,M(Pe,String(e)),this.setPage(0)}setFloorsPer(e){this.floorsChoice=e,M(Oe,e),this.setPage(0)}densityControl(e){if(this.cameras||this.listView)return w;const t=this.mode;if(t==="focus"){const a=At.map(o=>({value:String(o),label:`1+${o}`,attrs:{"data-wall-focus-n":String(o)}}));return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות סביב המוקד")} .options=${a} .value=${String(this.focusCount)}
        @change=${o=>this.setFocusN(Number(o.detail.value))}></sw-segmented>`}if(t==="floors"){const a=[{value:"one",label:i("קומה"),attrs:{"data-wall-floors-per":"one"}},{value:"two",label:i("שתי קומות"),attrs:{"data-wall-floors-per":"two"}},{value:"all",label:i("כל הבניין"),attrs:{"data-wall-floors-per":"all"}}];return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("קומות בעמוד")} .options=${a} .value=${this.floorsPer}
        @change=${o=>this.setFloorsPer(o.detail.value)}></sw-segmented>`}const s=V(e,this.layoutMax);if(s.length<2)return w;const r=s.map(a=>({value:a.id,label:a.all?window.innerWidth<Le?i("הכול"):i("הכול {n}",{n:e}):String(a.n),title:a.all?i("כל המצלמות ({n})",{n:e}):i("{n} בעמוד",{n:a.n}),attrs:{"data-wall-density-key":a.id}}));return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות בעמוד")} .options=${r} .value=${this.densityValue(e)}
      @change=${a=>this.pickCount(a.detail.value==="all"?ve:Number(a.detail.value))}></sw-segmented>`}densitySelect(e,t){const s=V(e,this.layoutMax),r=this.densityValue(e);return l`<select aria-label=${i("מספר מצלמות")} data-wall-count-select title=${t} @change=${a=>{const o=a.target.value;this.pickCount(o==="all"?ve:Number(o))}}>
      ${r?w:l`<option value="" selected disabled>${i("{n} מצלמות",{n:this.perPage})}</option>`}
      ${s.map(a=>l`<option value=${a.id} .selected=${a.id===r}>${a.all?i("כל המצלמות ({n})",{n:e}):i("{n} מצלמות",{n:a.n})}</option>`)}
    </select>`}demoCams(){const e=this.areaKey;if(!e)return $e;const t=new Set(Ie.filter(s=>ks(s,e,Xs)).map(s=>s.id));return $e.filter(s=>t.has(s.id))}renderDemo(){const e=this.demoCams(),t=It(this.count||9,e.length),s=e.slice(0,t),r=this.fillScreen,a=window.innerWidth>=768?this.bestFit(s.map(()=>1),r):null,o=r&&!!a,c=a?a.cols:t===1?1:t===2||t<=4?2:t<=9?3:4,d=l`
      <div class="grid ${a?"fit":""} ${o?"fill":""}" data-wall-room style="--cols:${c};--tile:${a?`${a.tile}px`:"auto"}${o&&a?`;--tile-h:${a.tileH}px`:""}" ?data-wall-fill=${o}>
        ${s.map(u=>l`<sw-camera-tile name=${u.name} data-demo-cam=${u.id} meta=${`${u.floor} · ${this.stream==="auto"?t>4?i("משני"):i("ראשי"):this.stream==="main"?i("ראשי"):i("משני")}`} state=${u.state} scene=${Kt[u.id]??"lobby"} ?compact=${t>=9} @click=${()=>P(`/live/cameras/${u.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${i("נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.",{n:t})}</div>
    `;return this.full||!this.treeShown?d:l`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>${this.renderTree()}<div class="wmain" data-wall-main>${d}</div></div>`}setPage(e){const t=Math.max(0,Math.floor(e)||0);if(t!==this.page){this.page=t,C.clear(),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet,this.inView.clear();for(const s of this.refused.values())window.clearTimeout(s);this.refused.clear(),this.ceiling=void 0}}turnPage(e){this.setPage(gs(this.pageInfo.page,this.pageInfo.pages,e))}get rtl(){try{return getComputedStyle(this).direction!=="ltr"}catch{return!0}}setFull(e){if(e){this.menuOpen=!1,this.full=!0;try{this.requestFullscreen?.()?.catch(()=>{})}catch{}return}const t=xe("exit",this.full,this.wallIsFullscreen(),!!document.fullscreenElement);t.leaveMode&&(this.full=!1),t.exitBrowser&&document.exitFullscreen?.()?.catch(()=>{})}wallIsFullscreen(){return this.getRootNode().fullscreenElement===this}renderPager(e){const{page:t,pages:s,from:r,to:a,total:o,label:c}=this.pageInfo;if(s<=1)return w;const d=c||i("מצלמות {from}–{to} מתוך {total}",{from:r,to:a,total:o});return l`<div slot=${e==="toolbar"?"actions":w} class="pager ${e==="toolbar"?"tb":""}" role="group" aria-label=${i("עמודים")} data-wall-pager data-place=${e}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${d}>${e==="toolbar"&&window.innerWidth<Le?`${t+1} / ${s}`:i("עמוד {page} מתוך {pages}",{page:t+1,pages:s})}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`}renderFullBar(){const{page:e,pages:t}=this.pageInfo;return l`<div class="fullbar" role="toolbar" aria-label=${i("קיר מלא")} data-wall-fullbar>
      ${t>1?l`<button type="button" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${i("עמוד {page} מתוך {pages}",{page:e+1,pages:t})}</span>
          <button type="button" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:w}
      <button type="button" data-wall-full-exit aria-label=${i("יציאה מקיר מלא")} title=${i("יציאה מקיר מלא (Esc)")} @click=${()=>this.setFull(!1)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`}openKiosk(){const e=Ss(this.filter);this.savedView?e.set("view",this.savedView):this.cameras&&e.set("cameras",this.cameras);const t=e.toString(),s=`${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${t?`?${t}`:""}`;window.open(s,"_blank","noopener")}setFill(e){this.fillChoice=e?"on":"off",M(Fe,this.fillChoice)}toggleEvents(){this.evOpen=!this.evOpen,M(Te,this.evOpen?"":"closed")}get canArrange(){return k()&&this.canManage&&!!this.cams?.length&&!oe("wall_arrange")}key(e,t,s,r,a,o=!0){return l`<button slot=${o?"actions":w} type="button" class="tbkey" data-wall-key-name=${e} aria-label=${s} title=${s} aria-pressed=${r===null?w:String(r)} @click=${a}><sw-icon name=${t} size=${18}></sw-icon></button>`}viewSeg(e,t){const s=[{value:"tiles",label:i("אריחים"),icon:l`<sw-icon name="grid" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"tiles"}},{value:"list",label:i("רשימה"),icon:l`<sw-icon name="list" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"list"}}];return l`<sw-segmented slot=${e?"actions":w} class="tb" size="sm" data-wall-view label=${i("תצוגה")} labels=${t?"none":"all"} .options=${s} .value=${this.listView?"list":"tiles"}
      @change=${r=>this.setListView(r.detail.value==="list")}></sw-segmented>`}moreKey(e=!0){return l`<button slot=${e?"actions":w} type="button" class="tbkey" data-wall-more aria-label=${i("עוד")} title=${i("עוד")} aria-haspopup="dialog" aria-expanded=${String(this.menuOpen)}
      @click=${t=>{this.menuAnchor=t.currentTarget,this.menuOpen=!this.menuOpen}}><sw-icon name="more" size=${18}></sw-icon></button>`}renderMenu(e){const t=[{value:"grid",label:i("רשת"),attrs:{"data-wall-mode-key":"grid"}},{value:"focus",label:i("מוקד"),attrs:{"data-wall-mode-key":"focus"}},{value:"floors",label:i("קומות"),attrs:{"data-wall-mode-key":"floors"}}],s=[{value:"auto",label:i("אוטו"),title:i("איכות: אוטו ({q})",{q:this.defaultProfile()==="sub"?i("רגילה"):i("גבוהה")}),attrs:{"data-wall-quality-key":"auto"}},{value:"sub",label:i("רגילה"),attrs:{"data-wall-quality-key":"sub"}},{value:"main",label:i("גבוהה"),attrs:{"data-wall-quality-key":"main"}}],r=()=>this.menuOpen=!1,a=(o,c,d,u)=>l`<button type="button" class="mrow" data-wall-menu-item=${d} @click=${()=>{r(),u()}}><span><sw-icon name=${o} size=${16}></sw-icon>${c}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`;return l`<sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${i("עוד")} data-wall-menu @pop-close=${r}>
      ${this.menuOpen?l`<div class="menu">
            ${e&&!this.cameras?l`<div class="mrow"><span><sw-icon name="layers" size=${16}></sw-icon>${i("מצב הקיר")}</span><sw-segmented size="sm" label=${i("מצב הקיר")} data-wall-mode .options=${t} .value=${this.mode} @change=${o=>this.setMode(ue(o.detail.value))}></sw-segmented></div>`:w}
            <div class="mrow"><span><sw-icon name="aperture" size=${16}></sw-icon>${i("איכות")}</span><sw-segmented size="sm" label=${i("איכות")} data-wall-quality .options=${s} .value=${this.stream} @change=${o=>this.setQuality(o.detail.value)}></sw-segmented></div>
            ${e&&!this.listView&&this.mode==="grid"?l`<div class="mrow"><span><sw-icon name="grid" size=${16}></sw-icon>${i("עמודות")}</span><sw-field><select data-wall-cols-select aria-label=${i("עמודות בקיר")} @change=${o=>this.setCols(Number(o.target.value)||0)}>
                  ${Lt.map(o=>l`<option value=${o} .selected=${o===this.colsOverride}>${o===0?i("עמודות אוטו"):o===1?i("עמודה אחת"):i("{n} עמודות",{n:o})}</option>`)}
                </select></sw-field></div>`:w}
            <div class="mrow"><span><sw-icon name="fit" size=${16}></sw-icon>${i("מילוי האריח")}</span><sw-toggle size="sm" labelHidden label=${i("מילוי האריח")} data-wall-fill-toggle .checked=${this.fillOn} @change=${o=>this.setFill(de(o))}></sw-toggle></div>
            <hr />
            <button type="button" class="mrow" data-open-kiosk @click=${()=>{r(),this.openKiosk()}}><span><sw-icon name="screen" size=${16}></sw-icon>${i("קיוסק בלשונית חדשה")}</span><sw-icon name="chevron" size=${14}></sw-icon></button>
            ${this.canArrange?a("grip",i("סידור הקיר"),"arrange",()=>this.openSettings()):w}
            ${e&&R("#/live/views")?a("bookmark",i("תצוגות שמורות"),"views",()=>P("/live/views")):w}
            <hr />
            ${this.techNote()}
          </div>`:w}
    </sw-player-pop>`}techNote(){const e=this.tech;return e?l`<div class="note" data-wall-note>${Xt(e.shown,e.total)} · ${i("פרופיל {profile}",{profile:e.profile==="sub"?i("משני"):i("ראשי")})} · ${i("תעבורה {transport}",{transport:e.transport})} · ${i("מכסת זרמים {n}",{n:e.cap})}${e.shown>e.cap?` — ${i("מעבר למכסה מוצג צילום בלבד")}`:""} · ${i("צילומים מתרעננים כל דקה")}${this.capNote?l`<br /><span data-wall-cap-note>${this.capNote.live===0?i("עמוד של {n} אריחים: צילומים מתרעננים בלבד",{n:e.n}):i("מוצגות {live} מצלמות חיות מתוך {of}",{live:this.capNote.live,of:this.capNote.of})} · ${i("המכסה: הגדרות ‹ {where}",{where:this.capNote.where})}</span>`:w}${this.shedNote()}</div>`:l`<div class="note" data-wall-note>${i("נתוני הדגמה")}</div>`}shedNote(){const{state:e}=this.shed,t=e.ownIds.map(a=>this.cams?.find(o=>o.id===a)?.name??"").filter(Boolean),s=t.length?l`<br /><span data-wall-own-note>${i("לא מוצגות חלק במכשיר הזה: {names}",{names:t.join(", ")})}</span>`:w;if(!e.active)return s;const r=e.fewer(this.liveOrder.length);return l`<br /><span data-wall-shed-note data-wall-shed=${r?"fewer":"plain"}>${r?i("המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: {live} חיות, השאר תמונות מתרעננות",{live:this.liveSet.size}):i("המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: האריחים מוצגים במראה פשוט")} · <button type="button" class="nlink" data-wall-shed-retry @click=${()=>this.retryAllLive()}>${i("נסה שוב את כולן")}</button></span>${s}`}demoViewSelect(e){return l`<select aria-label=${i("תצוגה")} data-wall-demo-view title=${e||w} @change=${t=>this.view=t.target.value}>${te.map(t=>l`<option value=${t.id} .selected=${t.id===this.view}>${t.label}</option>`)}</select>`}get capsuleField(){return this.tabsMode.ddStyle==="capsule"}iconKey(e,t,s,r){return l`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${t} title=${t}><sw-icon name=${e} size=${20} aria-hidden="true"></sw-icon>${s?l`<span class="kbadge" aria-hidden="true">${s}</span>`:w}${r}</sw-field>`}renderPhoneBar(e,t){const s=this.phoneBarMode==="labels",r=this.areaItems().find(h=>h.id===this.areaValue)?.label??i("כל הבניין"),a=U(i("אזור"),r),o=this.densityValue(t),c=U(i("מספר מצלמות"),o==="all"?i("כל המצלמות ({n})",{n:t}):i("{n} מצלמות",{n:o||this.perPage})),d=this.treeAvailable,u=!this.cameras&&!this.listView&&this.mode==="grid"&&V(t,this.layoutMax).length>1,f=e&&((this.cams?A(this.cams).length:0)>=X||!!this.query),n=this.searchOpen||!!this.query;return l`<div slot="actions" class="pbar" data-wall-phone-bar data-mode=${s?"labels":"icons"}
        @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
        ${d?s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="layers">${this.areaSelectEl(a)}</sw-field>`:this.iconKey("layers",a,"",this.areaSelectEl(a)):w}
        ${u?s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.densitySelect(t,c)}</sw-field>`:this.iconKey("grid",c,is(this.savedView?this.perPage:me(this.perPage,t,this.layoutMax),t,!!this.cameras),this.densitySelect(t,c)):w}
        ${f?this.key("search","search",i("חיפוש מצלמה"),n,()=>this.searchOpen=!n,!1):w}
        ${e?w:(()=>{const h=U(i("תצוגה"),te.find(v=>v.id===this.view)?.label??"");return s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.demoViewSelect(h)}</sw-field>`:this.iconKey("grid",h,"",this.demoViewSelect(h))})()}
        <span class="sp"></span>
        ${e?this.viewSeg(!1,!0):w}
        ${this.moreKey(!1)}
        ${this.keyHintText?l`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>`:w}
      </div>
      ${f&&n?l`<div slot="actions" class="pbar2">${this.searchField(X,!1)}</div>`:w}`}render(){const e=k(),t=this.filteredPool(),s=e?t?t.length:0:this.demoCams().length;e||(this.pageInfo={page:0,pages:1,from:0,to:0,total:s});const r=e?this.renderApi():this.renderDemo();if(this.full)return l`<div class="full" data-wall-full>${r}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;const a=this.phone.matches;return l`
      <sw-page heading=${i("כל המצלמות")} subheading=${e?"":`${i("{n} מצלמות",{n:s})} · ${i("תצוגה: {view}",{view:te.find(o=>o.id===this.view)?.label??""})} · ${i("נתוני הדגמה")}`} wide ?actions-inline=${!a} ?actions-stack=${!a} data-wall-head data-wall-mode=${this.mode} ?data-wall-list=${this.listView}>
        ${a?this.renderPhoneBar(e,s):this.renderDeskBar(e,s)}
        ${r}
        ${this.renderSettingsDialog()}
        ${this.renderMenu(e)}
      </sw-page>
    `}renderDeskBar(e,t){const s=this.treeAvailable&&!this.treeShown,r=s&&this.treeSetting&&window.innerWidth>=fe?l`<button slot="actions" type="button" class="tbkey" data-wall-tree-open aria-pressed="false" aria-label=${i("עץ האזורים")} title=${i("עץ האזורים")} @click=${()=>this.setTreeOpen(!0)}><sw-icon name="building" size=${18}></sw-icon></button>`:w;if(!e)return l`
        ${r}
        ${s?this.areaDropdown():w}
        <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${Ae} icon="grid">${this.demoViewSelect("")}</sw-field>
        ${this.moreKey()}
        ${this.key("full","fit",i("קיר מלא"),null,()=>this.setFull(!0))}
      `;const a=this.mode;return l`
      ${r}
      ${s?this.areaDropdown():w}
      ${this.densityControl(t)}
      ${this.renderPager("toolbar")}
      ${this.searchField(this.cams?A(this.cams).length:0)}
      ${this.cameras?w:l`<button slot="actions" type="button" class="tbkey" data-wall-focus-key aria-pressed=${String(a==="focus")} aria-label=${i("מצב מוקד")} title=${a==="focus"?i("חזרה לרשת"):i("מצב מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד")} @click=${()=>this.setMode(a==="focus"?"grid":"focus")}><sw-icon name="target" size=${18}></sw-icon></button>`}
      ${a==="focus"&&!this.listView&&this.eventsAllowed?l`<button slot="actions" type="button" class="tbkey" data-wall-events-key aria-pressed=${String(this.evOpen)} aria-label=${i("לוח האירועים")} title=${i("לוח האירועים")} @click=${()=>this.toggleEvents()}><sw-icon name="bell" size=${18}></sw-icon></button>`:w}
      ${this.viewSeg(!0,window.innerWidth<1700)}
      ${this.moreKey()}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${i("קיר מלא")} title=${i("קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)")} @click=${()=>this.setFull(!0)}><sw-icon name="fit" size=${18}></sw-icon></button>
    `}};p.styles=[ns,lt`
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
    .note .nlink {
      appearance: none;
      border: 0;
      padding: 0;
      background: none;
      font: inherit;
      font-weight: var(--sw-fw-medium);
      color: var(--sw-accent-text);
      cursor: pointer;
    }
    .note .nlink:focus-visible,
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
      --sw-tile-backdrop: var(--sw-video-bg); /* WALL-PERF-2640: what the tiles' corner caps repaint */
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
    /* WALL-PERF-2640 review (H4): in the floors mode a tile lies on its band's surface, not on the app's canvas - corner caps would
       repaint the wrong colour there, so band tiles keep the real rounded clip (renderTile: no caps) and only lose the shadow */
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
      --ct-r: var(--sw-r-lg); /* WALL-PERF-2640 review (M8): the corner caps follow the focus tile's larger radius */
    }
    /* re-review N7: the caps of a playing focus tile would cut a notch into the frame's shadow at each corner - a playing tile has
       no shadow anywhere on the wall, the focus frame included */
    .focus[data-live] {
      box-shadow: none;
    }
    /* the plain step: the focus tile is square and its frame has no shadow either */
    .focus[data-lean],
    .focus[data-lean] sw-camera-tile {
      border-radius: 0;
      box-shadow: none;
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
  `,Zt];m([ae()],p.prototype,"cameras",2);m([ae({type:Boolean})],p.prototype,"fromMap",2);m([ae()],p.prototype,"savedView",2);m([g()],p.prototype,"viewCams",2);m([g()],p.prototype,"viewChoice",2);m([g()],p.prototype,"viewMissing",2);m([g()],p.prototype,"count",2);m([g()],p.prototype,"stream",2);m([g()],p.prototype,"liveSet",2);m([g()],p.prototype,"view",2);m([g()],p.prototype,"page",2);m([g()],p.prototype,"full",2);m([g()],p.prototype,"cams",2);m([g()],p.prototype,"recorders",2);m([g()],p.prototype,"recorderFilter",2);m([g()],p.prototype,"areaFilter",2);m([g()],p.prototype,"floors",2);m([g()],p.prototype,"rooms",2);m([g()],p.prototype,"query",2);m([g()],p.prototype,"modeChoice",2);m([g()],p.prototype,"listView",2);m([g()],p.prototype,"treeOpen",2);m([g()],p.prototype,"menuOpen",2);m([g()],p.prototype,"searchOpen",2);m([g()],p.prototype,"focusId",2);m([g()],p.prototype,"focusN",2);m([g()],p.prototype,"evOpen",2);m([g()],p.prototype,"evKind",2);m([g()],p.prototype,"floorsChoice",2);m([g()],p.prototype,"fillChoice",2);m([g()],p.prototype,"events",2);m([g()],p.prototype,"eventsFailed",2);m([g()],p.prototype,"settings",2);m([g()],p.prototype,"error",2);m([g()],p.prototype,"posterBust",2);m([g()],p.prototype,"canManage",2);m([g()],p.prototype,"editingRows",2);m([g()],p.prototype,"dialogError",2);m([g()],p.prototype,"dialogBusy",2);m([g()],p.prototype,"colsOverride",2);m([g()],p.prototype,"keyHintText",2);m([g()],p.prototype,"box",2);p=m([dt("live-wall")],p);const Ie=Dt(),Xs=new Set(se.map(e=>e.id)),T=e=>e.status!=="offline"&&e.can_view_live!==!1,I=e=>e.live_kind==="still",Le=1280,Zs=48,Js=(e,t)=>t>0?(e%t+t)%t:0;export{p as LiveWall,ie as WALL_STREAM_KEY};
