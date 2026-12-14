import{a as We,aY as Be,er as He,a3 as qe,eZ as Ue,eY as Ye,kb as je,kc as Ge,e_ as Qe,e$ as Xe,kd as ie,ke as Je,G as k,f0 as Ze,kf as et,kg as tt,kh as st,ki as it,f2 as at,kj as ot,f7 as ae,jS as rt,b4 as oe,ah as nt,bt as re,c as lt,eU as ne,p as ct,q as le,kk as ht,A as w,cJ as N,ag as ce,b as l,aa as C,kl as dt,km as wt,kn as pt,ko as ut,kp as mt,f9 as ft,f8 as gt,kq as vt,kr as bt,fa as he,f as de,eV as H,ks as q,fb as U,kt as we,ku as ee,eW as pe,eX as yt,f3 as $t,kv as xt,j as kt,z as se,k as g,m as St}from"./index-DUYSY_1M.js";import"./sw-place-tree-DTiPLlG9.js";import"./sw-chip-GZKPXFlS.js";import"./sw-table-8-1w8cqr.js";import"./sw-player-pop-CZ7oLdkE.js";import{v as zt,p as ue,d as _t,w as Et,a as me,e as Mt,f as Ct,s as Tt,b as Pt,c as Ot,g as fe,F as Rt,h as At,i as Ft,j as It,k as Lt,l as Nt,m as Dt,n as Kt,o as Vt,q as Wt,r as Bt,t as Ht,W as ge,u as qt,x as ve,y as D,z as Ut,A as Yt,C as be,B as jt,D as Gt,E as Qt}from"./wall-layout-1trxLCJ7.js";import{w as R,C as Xt,m as K,o as Jt,r as Zt,a as es,b as ts,c as ss,d as is,e as ye,f as as}from"./wall-refresh-D28FdQbp.js";import{b as os}from"./bubble-chrome-vUBxa7KU.js";import{K as rs,a as ns,b as ls,w as cs,k as Y,c as hs}from"./wall-phone-bar-DxsQKUrf.js";import{t as i}from"./live-CQeNM5zW.js";import{r as ds,a as ws,c as ps}from"./wall-context-D0ix4jj8.js";import{d as us,b as $e,e as j,S as G,f as Q,p as xe,i as ms,a as fs,g as gs}from"./wall-filter-C2e3aELX.js";import{l as vs}from"./views-BrBCF-AF.js";import{l as bs,E as T,t as ys}from"./events-BvfojnYK.js";import"./sw-logo-art-PLtEZJxU.js";import"./media-CAL9p0Ku.js";function $s(e,t){const s=[];let a=0,o=0;for(const r of e){const n=Math.min(Math.max(1,r),t);o+n>t&&(a+=1,o=0),s.push({row:a,col:o}),o+=n}return s}function B(e,t){const s=$s(e,t);return s.length?s[s.length-1].row+1:0}function xs(e,t,s,a,o){const r=(s-o*(t-1))/t;if(a<=120)return r;const n=B(e.map(m=>Math.min(m,t)),t),c=(a-o*Math.max(0,n-1))/n*(16/9);return Math.min(r,c)}function ks(e,t){const s=e.map(a=>Math.min(Math.max(1,a),t));return B(s,t)*t-s.reduce((a,o)=>a+o,0)}const Ss=80,ke=4/3,Se=21/9,zs=.55,_s=.5;function Ne(e,t,s,a,o,r=!1){if(!r||a<=120){const h=xs(e,t,s,a,o);return{w:h,h:h*9/16}}const n=B(e.map(h=>Math.min(Math.max(1,h),t)),t),c=(s-o*(t-1))/t,m=(a-o*Math.max(0,n-1))/Math.max(1,n);return c>0&&m>0?c/m>Se?{w:m*Se,h:m}:c/m<ke?{w:c,h:c/ke}:{w:c,h:m}:{w:0,h:0}}function Es(e,t,s,a,o=!1){const r=e.reduce((d,f)=>d+f,0);if(!t||s<120||r<1)return null;const n=[];for(let d=1;d<=r;d++){const f=Ne(e,d,t,s,a,o);f.w>Ss&&n.push({cols:d,w:f.w,h:f.h,area:f.w*f.h,empty:ks(e,d)})}if(!n.length)return null;const c=Math.max(...n.map(d=>d.area)),m=(d,f)=>f.area-d.area||d.cols-f.cols;let h;if(o&&s>120){const d=n.filter(b=>b.area>=c*_s),f=b=>b.empty===0?0:b.empty===1?1:2;h=d.sort((b,y)=>f(b)-f(y)||m(b,y))[0]}else h=n.filter(d=>d.area>=c*zs).sort((d,f)=>d.empty-f.empty||m(d,f))[0];return{cols:h.cols,tile:W(h.w,o),tileH:W(h.h,o)}}const W=(e,t=!1)=>t?Math.floor(e*100)/100:Math.floor(e);var Ms=Object.defineProperty,Cs=Object.getOwnPropertyDescriptor,u=(e,t,s,a)=>{for(var o=a>1?void 0:a?Cs(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&Ms(t,s,o),o};const te="sw.wall.quality";function Ts(){try{const e=localStorage.getItem(te);return e==="main"||e==="sub"?e:"auto"}catch{return"auto"}}const O=8,Ps=8,V=()=>window.innerWidth<768?Ps:O,Os=8,Rs=100,ze=15e3,As=150,_e="sw.wall.count",Ee="sw.wall.mode",Me="sw.wall.view",X="sw.wall.tree",Ce="sw.wall.focus_n",Te="sw.wall.floors",Pe="sw.wall.tree_folded",Oe="sw.wall.events",Re="sw.wall.fill",_=e=>{try{return localStorage.getItem(e)??""}catch{return""}},M=(e,t)=>{try{t?localStorage.setItem(e,t):localStorage.removeItem(e)}catch{}},Fs=2e4,Ae=16,Is=112,Ls=26,Ns=53,Ds=66,Ks=44,Vs=e=>{try{return new URLSearchParams(window.location.hash.split("?")[1]??"").get(e)??""}catch{return""}},J=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":`${String(t.getHours()).padStart(2,"0")}:${String(t.getMinutes()).padStart(2,"0")}`},Fe="sm",Z=[{id:"all",label:i("כל המצלמות")},{id:"outside",label:i("חוץ")},{id:"inside",label:i("פנים")},{id:"night",label:i("לילה")}];let p=class extends We{constructor(){super(...arguments),this.bubbleSkin=new Be(this),this.tabsMode=new He(this,"security"),this.phone=new qe(this),this.cameras="",this.fromMap=!1,this.savedView="",this.viewCams=null,this.viewChoice=0,this.viewMissing=!1,this.count=0,this.stream=Ts(),this.liveSet=new Set,this.snapBust=Date.now(),this.stills=new Ue(()=>this.requestUpdate()),this.pageIds=[],this.poller=new Ye(this),this.inView=new Set,this.refused=new Map,this.shortage=new je,this.shortageRev=0,this.shortageFor=null,this.decodeTickAt=0,this.moveTimers=[],this.wanted=new Set,this.graceTimers=new Map,this.liveOrder=[],this.liveCap=16,this.capNote=null,this.ioMargin=-1,this.ioFull=!1,this.observed=new WeakSet,this.view="all",this.page=0,this.full=!1,this.pageInfo={page:0,pages:1,from:0,to:0,total:0},this.swipeFrom=null,this.swiped=!1,this.cams=null,this.recorders=[],this.recorderFilter=(()=>{try{return localStorage.getItem("sw.wall.recorder")??""}catch{return""}})(),this.areaFilter=(()=>{try{return localStorage.getItem("sw.wall.area")??""}catch{return""}})(),this.floors=[],this.rooms=[],this.treeFolded=new Set(_(Pe).split(",").filter(Boolean)),this.query="",this.modeChoice=_(Ee),this.urlMode="",this.listView=_(Me)==="list",this.treeOpen=_(X)==="open"?!0:_(X)==="closed"?!1:null,this.menuOpen=!1,this.searchOpen=!1,this.focusId="",this.focusN=Number(_(Ce))||0,this.evOpen=_(Oe)!=="closed",this.evKind="all",this.floorsChoice=_(Te),this.fillChoice=_(Re),this.events=null,this.eventsDenied=!1,this.tech=null,this.settings=null,this.error="",this.posterBust=Date.now(),this.canManage=!1,this.editingRows=null,this.dialogError="",this.dialogBusy=!1,this.editingOriginal=new Map,this.allCams=[],this.colsOverride=(()=>{try{return Number(localStorage.getItem("sw.wall.cols")??0)||0}catch{return 0}})(),this.keyHintText="",this.hintTimer=0,this.hintHideTimer=0,this.hintKey=null,this.hintStart=null,this.onKeyPress=e=>{this.hintKey=null,window.clearTimeout(this.hintTimer);const t=this.keyOf(e);t&&(this.hintStart={x:e.clientX,y:e.clientY},this.hintTimer=window.setTimeout(()=>{this.hintKey=t,this.keyHintText=t.getAttribute("data-hint")??"",window.clearTimeout(this.hintHideTimer),this.hintHideTimer=window.setTimeout(()=>this.keyHintText="",rs)},ns))},this.onKeyMove=e=>{this.hintStart&&Math.hypot(e.clientX-this.hintStart.x,e.clientY-this.hintStart.y)>ls&&this.onKeyRelease()},this.onKeyRelease=()=>{window.clearTimeout(this.hintTimer),this.hintStart=null},this.onKeyClick={handleEvent:e=>{this.hintKey&&this.keyOf(e)===this.hintKey&&(e.preventDefault(),e.stopPropagation()),this.hintKey=null},capture:!0},this.onKeyMenu=e=>{this.keyOf(e)&&e.preventDefault()},this.box={w:0,h:0},this.measure=()=>{const e=this.renderRoot.querySelector("[data-wall-room]");if(!e)return;const t=Math.round(e.clientWidth),s=e.getBoundingClientRect(),a=[];for(let c=e.nextElementSibling;c;c=c.nextElementSibling)a.push({bottom:c.getBoundingClientRect().bottom,position:getComputedStyle(c).position});const o=Ge(s.bottom,a),r=this.full?Os:this.phone.matches?16:24,n=Math.round(window.innerHeight-s.top-o-r-(this.full?0:this.bottomNavReserve()));(t!==this.box.w||n!==this.box.h)&&(this.box={w:t,h:n})},this.viewRetry=0,this.viewTries=0,this.typedQuery=us(e=>this.setQuery(e),gs),this.offScreenEdit=null,this.orderIds=[],this.wallTotal=0,this.listRowPx=0,this.listHeadPx=0,this.menuAnchor=null,this.onKeyDown=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.composedPath().some(r=>r instanceof HTMLElement&&(/^(INPUT|SELECT|TEXTAREA)$/.test(r.tagName)||r.isContentEditable||r.tagName==="SW-DIALOG"||r.tagName==="SW-PLAYER-POP"||r.getAttribute("role")==="listbox"))||this.editingRows||this.menuOpen)return;if(e.key==="Escape"&&this.full){e.preventDefault(),this.setFull(!1);return}const a=this.pageInfo.pages;if(a<=1)return;const o=Qe(e.key,this.rtl);o&&(e.preventDefault(),o==="first"?this.setPage(0):o==="last"?this.setPage(a-1):this.turnPage(o))},this.onSwipeStart=e=>{this.swiped=!1,this.swipeFrom=e.pointerType==="mouse"||this.pageInfo.pages<=1?null:{x:e.clientX,y:e.clientY,id:e.pointerId}},this.onSwipeEnd=e=>{const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId)return;const s=Xe(e.clientX-t.x,e.clientY-t.y,this.rtl);s&&(this.swiped=!0,window.setTimeout(()=>this.swiped=!1,400),this.turnPage(s))},this.onSwipeCancel=()=>{this.swipeFrom=null},this.onSwipeClick={handleEvent:e=>{this.swiped&&(this.swiped=!1,e.preventDefault(),e.stopPropagation())},capture:!0},this.onFullscreenChange=()=>{ie("change",this.full,this.wallIsFullscreen(),!!document.fullscreenElement).leaveMode&&(this.full=!1)}}setCols(e){this.colsOverride=e;try{localStorage.setItem("sw.wall.cols",String(e))}catch{}}get phoneBarMode(){return cs(this.settings?.["ui.wall_phone_bar"])}keyOf(e){return e.target?.closest?.("[data-wall-key]")??null}bottomNavReserve(){if(!this.phone.matches)return 0;const s=(this.getRootNode().elementsFromPoint?.(window.innerWidth/2,window.innerHeight-6)??[]).find(a=>a!==this&&!this.contains(a)&&(a.localName==="nav"||getComputedStyle(a).position==="fixed"));return s?Math.max(0,window.innerHeight-s.getBoundingClientRect().top):0}bestFit(e,t=!1){return Es(e,this.box.w,this.box.h,V(),t)}fitTile(e,t,s,a,o=!1){return Ne(e,t,s,a,V(),o)}get fillScreen(){return window.innerWidth>=768&&this.fillOn}get fillOn(){return this.fillChoice==="on"?!0:this.fillChoice==="off"?!1:Je(this.settings?.["ui.wall_fill_screen"])}willUpdate(e){this.toggleAttribute("data-full",this.full),e.has("cameras")&&e.get("cameras")!==void 0&&this.setPage(0),e.has("savedView")&&(e.get("savedView")!==void 0&&this.setPage(0),this.viewChoice=0,this.loadView())}async loadView(e=!1){const t=this.savedView;if(window.clearTimeout(this.viewRetry),e||(this.viewMissing=!1,this.viewTries=0),!t||!k()){this.viewCams=null;return}try{const s=(await vs()).views.find(o=>o.id===t);if(this.savedView!==t||!this.isConnected)return;this.viewTries=0;const a=s?{name:s.name,cameras:s.cameras,cols:s.cols,rows:s.rows}:null;JSON.stringify(a)!==JSON.stringify(this.viewCams)&&(this.viewCams=a),this.viewMissing=!s}catch{if(this.savedView!==t||!this.isConnected)return;this.viewRetry=window.setTimeout(()=>void this.loadView(!0),Ze(this.viewTries++))}}get explicit(){return!!this.cameras||!!this.savedView}get filter(){return this.explicit?{recorder:"",area:"",query:this.query}:{recorder:this.recorderFilter,area:this.areaFilter,query:this.query}}get picked(){return this.cameras?this.cameras.split(",").filter(Boolean):this.savedView?this.viewCams?.cameras??[]:[]}filteredPool(){if(!this.cams)return null;const e=this.picked,t=$e(this.cams,this.filter,this.floorIdSet);if(!e.length)return R(t);if(this.cameras)return t.filter(a=>e.includes(a.id));const s=new Map(t.map(a=>[a.id,a]));return e.map(a=>s.get(a)).filter(a=>!!a)}get floorIdSet(){return new Set(this.floors.map(e=>e.id))}toggleTreeFloor(e){const t=new Set(this.treeFolded);t.delete(e)||t.add(e),this.treeFolded=t,M(Pe,[...t].join(","))}setArea(e){this.areaFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.area",e)}catch{}}setQuery(e){e!==this.query&&(this.query=e.slice(0,80),this.setPage(0))}clearFilter(){this.typedQuery.cancel(),this.query="",this.setPage(0),!this.explicit&&(this.setRecorder(""),this.setArea(""))}updated(){document.documentElement.toggleAttribute("data-decode-lean",this.shortage.lean),this.measure(),this.measureList(),this.observeTiles(),this.reallocate()}scrollRoot(){let e=this;for(;e;){const t=e.parentElement??e.getRootNode().host??null;if(!t||!(t instanceof Element))return null;const s=getComputedStyle(t).overflowY;if(s==="auto"||s==="scroll"||s==="overlay")return t;e=t}return null}observeTiles(){if(!this.cams||typeof IntersectionObserver>"u")return;const e=Array.from(this.renderRoot.querySelectorAll("sw-camera-tile[data-cam]"));if(!e.length)return;const t=Math.round(e[0].getBoundingClientRect().height)||180;(!this.io||Math.abs(t-this.ioMargin)>40||this.ioFull!==this.full)&&(this.io?.disconnect(),this.observed=new WeakSet,this.ioMargin=t,this.ioFull=this.full,this.io=new IntersectionObserver(s=>this.onIntersect(s),{root:this.full?null:this.scrollRoot(),rootMargin:`${t}px 0px ${t}px 0px`}));for(const s of e)this.observed.has(s)||(this.observed.add(s),this.io.observe(s))}onIntersect(e){for(const t of e){const s=t.target.dataset.cam;if(!s)continue;const a=this.graceTimers.get(s);t.isIntersecting?this.inView.add(s):this.inView.delete(s),t.isIntersecting?(a!==void 0&&window.clearTimeout(a),this.graceTimers.delete(s),this.wanted.add(s)):this.wanted.has(s)&&a===void 0&&this.graceTimers.set(s,window.setTimeout(()=>{this.graceTimers.delete(s),this.wanted.delete(s),this.reallocate()},et))}this.reallocate()}reallocate(){if(!this.cams)return;const e=new Set(this.liveOrder);for(const n of[...this.wanted])e.has(n)||this.wanted.delete(n);const t=this.liveOrder.filter(n=>this.shortage.still.has(n)).length,s=Math.max(0,Math.min(this.liveCap,this.ceiling??this.liveCap,this.shortage.ceiling??this.liveCap)-t),a=n=>this.refused.has(n)||this.shortage.still.has(n),o=new Set([...this.wanted].filter(n=>!a(n))),r=typeof IntersectionObserver>"u"?new Set(this.liveOrder.filter(n=>!a(n)).slice(0,s)):tt(this.liveOrder,o,new Set([...this.liveSet].filter(n=>!a(n))),s);st(r,this.liveSet)||(this.liveSet=r)}onPlayerStatus(e){const t=e.detail,a=e.composedPath().find(o=>o instanceof HTMLElement&&o.dataset?.cam)?.dataset.cam;a&&t?.status==="playing"&&(t.transport==="mse"||t.transport==="webrtc")&&this.shortage.played(a,t.transport),t?.code==="remote_live_cap"&&(!a||this.refused.has(a)||(this.ceiling=Math.min(this.ceiling??1/0,Math.max(1,this.liveSet.size-(this.liveSet.has(a)?1:0))),this.refused.set(a,window.setTimeout(()=>{this.refused.delete(a),this.refused.size||(this.ceiling=void 0),this.reallocate()},it)),this.reallocate()))}onPlayerDecode(e){const t=e.detail;if(t?.state!=="starved")return;const a=e.composedPath().find(n=>n instanceof HTMLElement&&n.dataset?.cam)?.dataset.cam;if(!a)return;const o=t.transport==="mse"||t.transport==="webrtc"?t.transport:"",r=this.shortage.report(a,this.liveSet,performance.now(),typeof t.share=="number"?t.share:null,this.mseTiles(),o);r&&(r==="mse-move"?(this.shortage.moving.forEach((n,c)=>this.moveTimers.push(window.setTimeout(()=>this.tileOf(n)?.moveToWebrtc(),c*As))),console.warn("live wall: the MSE tiles of this page are not decoded well on this device;",this.shortage.moving.length,"asked to play over WebRTC")):r==="mse-still"?console.warn("live wall: the MSE tiles of this page are not decoded well on this device;",this.shortage.still.size,"show stills, the WebRTC tiles stay live"):r==="lean"?console.warn("live wall: this device does not keep up with",this.liveSet.size,"live tiles; plain tiles first"):r==="shed"?console.warn("live wall: this device does not keep up with",this.liveSet.size,"live tiles; keeping",this.shortage.ceiling):console.warn(r==="stream"?"live wall: one stream is not decoded well on this device while the page is fine; nothing is taken off":"live wall: fewer live tiles did not help twice; those steps are given back and the page stays as it is"),this.shortageChanged())}tileOf(e){return[...this.renderRoot?.querySelectorAll("sw-camera-tile[data-cam]")??[]].find(t=>t.dataset.cam===e)??null}mseTiles(){const e=new Map,t=this.tech?.transport??"auto";for(const s of this.renderRoot?.querySelectorAll("sw-camera-tile[data-cam]")??[]){const a=s.dataset.cam;a&&this.liveSet.has(a)&&s.playingTransport==="mse"&&e.set(a,t!=="mse"&&s.canMoveToWebrtc)}return e}shortageChanged(){this.shortageRev+=1,this.reallocate()}retryAllLive(){this.shortage.retry(performance.now()),this.shortageChanged(),this.menuOpen=!1,this.menuAnchor?.focus()}restartSnapTimer(){this.isConnected&&this.poller.every("snap",at(Number(this.settings?.["snapshots.max_age_s"]??60)),()=>this.stills.tick(ot(this.pageIds,this.inView,typeof IntersectionObserver<"u")))}wallProfile(){return this.stream!=="auto"?this.stream:this.defaultProfile()}defaultProfile(){return ae()?this.settings?.["remote.wall_profile"]==="main"?"main":"sub":this.settings?.["media.wall_profile"]??"sub"}setQuality(e){this.stream=e==="main"?"main":e==="sub"?"sub":"auto";try{this.stream==="auto"?localStorage.removeItem(te):localStorage.setItem(te,this.stream)}catch{}}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.measure()),this.ro.observe(this),window.addEventListener("resize",this.measure),window.addEventListener("keydown",this.onKeyDown),document.addEventListener("fullscreenchange",this.onFullscreenChange),this.urlMode=Vs("mode"),this.page=ds(window.location.hash),this.offScreenEdit=rt({id:"wall-arrange",label:i("סידור הקיר"),icon:"grid",can:()=>k()&&this.canManage&&!!this.cams?.length&&!oe("wall_arrange"),run:()=>this.openSettings()}),this.load(),this.poller.every("poster",6e4,()=>{this.posterBust=Date.now()}),this.poller.every("cameras",Xt,()=>this.refreshCameras(),{when:()=>this.cams!==null&&!this.editingRows}),this.poller.every("events",Fs,()=>this.loadEvents(),{when:()=>this.wantEvents,fresh:!1}),this.poller.every("decode",ze,()=>{const e=performance.now();document.hidden||(this.decodeTickAt&&e-this.decodeTickAt>ze*3&&this.shortage.resume(e),this.decodeTickAt=e,this.shortage.tick(e)&&this.shortageChanged())},{fresh:!1}),this.restartSnapTimer()}disconnectedCallback(){super.disconnectedCallback(),this.offScreenEdit?.(),this.offScreenEdit=null,this.poller.cancel("poster"),this.poller.cancel("snap"),this.poller.cancel("cameras"),this.poller.cancel("events"),this.poller.cancel("decode"),this.menuOpen=!1,this.typedQuery.cancel(),this.stills.cancel(),window.clearTimeout(this.viewRetry),this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet;for(const e of this.graceTimers.values())window.clearTimeout(e);this.graceTimers.clear();for(const e of this.refused.values())window.clearTimeout(e);this.refused.clear(),this.ceiling=void 0,this.shortage.reset(),this.shortageFor=null,this.decodeTickAt=0;for(const e of this.moveTimers)window.clearTimeout(e);this.moveTimers=[],document.documentElement.removeAttribute("data-decode-lean"),this.inView.clear(),this.wanted.clear(),this.ro?.disconnect(),this.ro=void 0,window.removeEventListener("resize",this.measure),window.removeEventListener("keydown",this.onKeyDown),document.removeEventListener("fullscreenchange",this.onFullscreenChange),this.full&&(this.full=!1),this.swipeFrom=null,window.clearTimeout(this.hintTimer),window.clearTimeout(this.hintHideTimer),this.keyHintText="",this.hintKey=null}get perPage(){return this.savedView?zt(this.viewChoice,this.viewCams?.cols??0,this.viewCams?.rows??0):this.count||this.autoCount}get autoCount(){return ue(this.settings?.["ui.wall_count"])||_t(window.innerWidth,this.phone.matches)}get layoutMax(){return Et(this.settings?.["ui.wall_layout_max"])}get mode(){return this.cameras?"grid":me(this.urlMode||this.modeChoice||this.settings?.["ui.wall_mode"])}setMode(e){this.urlMode="",this.modeChoice=e,M(Ee,e),this.setPage(0),e==="focus"&&this.loadEvents()}setListView(e){this.listView=e,M(Me,e?"list":""),this.setPage(0)}get marksMinutes(){return Mt(this.settings?.["ui.wall_event_marks"])}get eventsAllowed(){return k()&&!this.eventsDenied&&nt("events.read")}get wantEvents(){return this.eventsAllowed&&!!this.cams?.length&&!this.full&&(this.marksMinutes>0||this.mode==="focus")}async loadEvents(){if(!this.wantEvents)return;const e=Date.now(),t=this.mode==="focus"?1440:this.marksMinutes;try{const s=await bs({from:re(e-t*6e4),to:re(e+6e4),limit:200});if(!this.isConnected)return;this.events=s.events.filter(a=>!!a.camera_id)}catch(s){s instanceof lt&&(s.status===401||s.status===403)&&(this.eventsDenied=!0,this.events=null)}}markMap(){return this.events?Ct(this.events,Date.now(),this.marksMinutes):new Map}markText(e){return e?`${T[e.type]??T.other} ${J(e.occurred_at)}`:""}pickCount(e){if(!this.savedView)return this.setCount(e);this.viewChoice=e,this.setPage(0)}setCount(e){this.count=e,this.setPage(0);try{localStorage.setItem(_e,Tt(e))}catch{}}async load(){if(k())try{const[e,t]=await Promise.all([ne(),ct()]);if(!this.isConnected)return;this.error="",this.allCams=e.cameras,this.cams=e.cameras.filter(s=>s.enabled&&s.recorder_enabled!==!1),this.recorders=e.recorders??[],this.recorderFilter&&!this.recorders.some(s=>s.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=e.floors??[],this.rooms=e.rooms??[],j(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync,this.settings=t,this.restartSnapTimer(),this.count=ue(_(_e)),this.loadEvents()}catch(e){this.error=le(e)}}async refreshCameras(){if(k()){try{const e=await ne();if(!this.isConnected||this.editingRows)return;this.allCams=e.cameras,this.cams=K(this.cams,e.cameras.filter(t=>t.enabled&&t.recorder_enabled!==!1)),this.recorders=K(this.recorders,e.recorders??[]),this.recorderFilter&&!this.recorders.some(t=>t.id===this.recorderFilter)&&(this.recorderFilter=""),this.floors=K(this.floors,e.floors??[]),this.rooms=K(this.rooms,e.rooms??[]),j(this.areaFilter,this.floors,this.rooms)||(this.areaFilter="",this.setPage(0)),this.canManage=e.can_sync}catch{}this.savedView&&this.loadView(!0)}}openSettings(){const e=this.cams??[];this.editingOriginal=Jt(e),this.editingRows=Zt(e),this.dialogError=""}closeSettings(e){if(this.dialogBusy){const t=e?.currentTarget;t&&(t.open=!0);return}this.editingRows=null,this.dialogError=""}moveRow(e,t){this.editingRows&&(this.editingRows=es(this.editingRows,e,t))}setSpan(e,t){this.editingRows&&(this.editingRows=ts(this.editingRows,e,t))}setHidden(e,t){this.editingRows&&(this.editingRows=ss(this.editingRows,e,t))}async saveSettings(){const e=this.editingRows;if(e){this.dialogBusy=!0,this.dialogError="";try{const t=is(e,this.editingOriginal,this.allCams);await Promise.all(t.map(s=>ht(s.id,s.body))),this.editingRows=null,await this.load()}catch(t){this.dialogError=le(t),await this.load()}finally{this.dialogBusy=!1}}}renderSettingsDialog(){const e=this.editingRows;if(!e)return w;const t=[{v:1,label:i("1 עמודה")},{v:2,label:i("2 עמודות")},{v:3,label:i("3 עמודות")},{v:4,label:i("4 עמודות")}];return l`<sw-dialog open heading=${i("סידור הקיר")} subheading=${i("סדר הופעה של המצלמות ורוחב אריח בעמודות (למצלמות פנורמיות)")} data-wall-settings-dialog @close=${s=>this.closeSettings(s)}>
      <div class="settings-rows" data-wall-settings-rows>
        ${N(e,s=>s.id,(s,a)=>l`<div class="settings-row ${s.hidden?"is-hidden":""}" data-wall-settings-row=${s.id} ?data-wall-row-hidden=${s.hidden}>
            <label class="settings-show"><sw-toggle size="sm" labelHidden in-label label=${i("מוצגת")} data-wall-show=${s.id} .checked=${!s.hidden} @change=${o=>this.setHidden(a,!ce(o))}></sw-toggle>${i("מוצגת")}</label>
            <div class="settings-move">
              <button data-wall-move-up=${s.id} ?disabled=${!ye(e,a,-1)} @click=${()=>this.moveRow(a,-1)} aria-label=${i("הזז למעלה")}>↑</button>
              <button data-wall-move-down=${s.id} ?disabled=${!ye(e,a,1)} @click=${()=>this.moveRow(a,1)} aria-label=${i("הזז למטה")}>↓</button>
            </div>
            <div class="settings-name">${s.name}</div>
            <sw-field label=${i("רוחב")}><select data-wall-span=${s.id} .value=${String(s.span)} @change=${o=>this.setSpan(a,Number(o.target.value))}>${t.map(o=>l`<option value=${o.v} ?selected=${o.v===s.span}>${o.label}</option>`)}</select></sw-field>
          </div>`)}
      </div>
      ${this.dialogError?l`<div class="err" data-wall-settings-error>${this.dialogError}</div>`:w}
      <div slot="footer">
        <sw-button variant="primary" icon="check" data-wall-settings-save ?disabled=${this.dialogBusy} @click=${()=>this.saveSettings()}>${this.dialogBusy?i("שומר…"):i("שמור")}</sw-button>
        <sw-button variant="ghost" ?disabled=${this.dialogBusy} @click=${()=>this.closeSettings()}>${i("ביטול")}</sw-button>
      </div>
    </sw-dialog>`}setRecorder(e){this.recorderFilter=e,this.setPage(0);try{localStorage.setItem("sw.wall.recorder",e)}catch{}}searchField(e,t=!0){return e<G&&!this.query?w:l`<sw-field slot=${t?"actions":w} type="search" class="tb wsearch" data-wall-search placeholder=${i("חיפוש מצלמה")} .value=${this.query}
      @input=${s=>this.typedQuery.call(s.target.value??"")} @search-clear=${()=>this.typedQuery.flush("")}></sw-field>`}renderApi(){const e=this.cams?$e(this.cams,this.filter,this.floorIdSet):this.cams,t=e&&R(e),s=e&&t?e.length-t.length:0;if(this.error)return l`<sw-state-panel state="error" hint=${this.error} actionLabel=${i("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`;if(this.savedView&&this.viewMissing)return l`<sw-state-panel icon="camera" state="empty" heading=${i("התצוגה השמורה לא נמצאה")} hint=${i("ייתכן שנמחקה, או שאינה משותפת איתך.")} actionLabel=${i("כל המצלמות")} data-wall-view-missing @action=${()=>C("/live/wall")}></sw-state-panel>`;if(!t||!e||this.savedView&&!this.viewCams)return l`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.length&&Q(this.filter)&&this.cams?.length)return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;if(!t.length&&s)return l`<sw-state-panel icon="camera" state="empty" heading=${i("כל המצלמות מוסתרות בקיר")} data-wall-all-hidden></sw-state-panel>`;if(!t.length)return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות זמינות")} hint=${i("המצלמות מתגלות אוטומטית מהמקליט בהפעלה ובכל 10 דקות. אם הרשימה ריקה: בדקו את פרטי המקליט בהגדרות ‹ חיבורים, או הריצו סנכרון ידני; ייתכן גם שאין לך הרשאה למצלמות.")}><div style="margin-block-start:10px"><sw-button @click=${()=>C("/system/devices")}>${i("למצלמות")}</sw-button></div></sw-state-panel>`;if(!dt())return l`<sw-state-panel icon="camera" state="empty" heading=${wt} hint=${pt} actionLabel=${ut} data-webrtc-required @action=${()=>window.location.hash=mt}></sw-state-panel>`;const a=this.picked,o=this.filteredPool()??[];if(!o.length&&Q(this.filter))return l`<sw-state-panel icon="camera" state="empty" heading=${i("אין מצלמות שמתאימות לסינון")} actionLabel=${i("נקה סינון")} data-wall-filter-empty @action=${()=>this.clearFilter()}></sw-state-panel>`;this.orderIds=o.map(f=>f.id),this.wallTotal=t.length;const r=this.markMap(),n=this.mode,c=this.phone.matches,m=this.listView?this.renderList(o,r):n==="focus"?this.renderFocus(o,r):n==="floors"?this.renderFloors(o,r):this.renderGrid(o,r),h=!this.full&&this.treeShown,d=!this.full&&n==="focus"&&!this.listView&&!c&&this.evOpen&&this.eventsAllowed;return l`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>
      ${h?this.renderTree():w}
      <div class="wmain" data-wall-main>
        ${m}
        ${c&&!this.full?this.renderPager("below"):w}
        ${a.length?l`<div class="note" data-wall-picked>${this.cameras?i("מפה: {n} מצלמות שנבחרו",{n:o.length}):i('תצוגה שמורה "{name}": {n} מצלמות',{name:this.viewCams?.name??"",n:o.length})}${o.length<a.length&&!Q(this.filter)?` ${i("({n} לא זמינות)",{n:a.length-o.length})}`:""} ·<a href="#/live/wall">${i("כל המצלמות")}</a>${this.fromMap?l` · <a href="#" data-back-to-map @click=${f=>{f.preventDefault(),history.back()}}>${i("חזרה למפה")}</a>`:w}</div>`:w}
      </div>
      ${d?this.renderEventsPanel(o):w}
    </div>`}budgetFor(e,t){const s=ae()?Number(this.settings?.["remote.max_live_streams"]??16):null,a=ft(this.settings?.["media.max_live_sessions"]??16,s),o=gt(a,this.settings?.["media.wall_live_per_page"],t,this.settings?.["media.wall_stills_above"]);this.pageIds=e.map(d=>d.id);const r={mode:this.mode,full:this.full,layout:`${this.perPage}|${this.savedView?"view":this.cameras?"pick":""}`,ids:this.pageIds},n=this.shortageFor;(!n||n.ids.length!==r.ids.length||n.ids.some((d,f)=>d!==r.ids[f])||n.mode!==r.mode||n.full!==r.full||n.layout!==r.layout)&&(n&&(vt(n,r)?this.shortage.reclamp(new Set(r.ids)):this.shortage.reset()),this.shortageFor=r),this.liveOrder=e.filter(d=>P(d)&&!A(d)).map(d=>d.id),this.liveCap=o;const c=bt(this.wallProfile(),t),m=he(de(this.settings),this.settings?.["media.wall_mse_fallback"]),h=Number(this.settings?.["media.max_live_sessions"]??16);return this.capNote=this.liveOrder.length>o?{live:o,of:this.liveOrder.length,where:s!=null&&s<=h&&o===s?i("גישה מרחוק"):i("מדיה")}:null,this.tech={shown:e.length,total:this.wallTotal,profile:c,transport:m,cap:o,n:t},{profile:c,transport:m}}renderTile(e,t){const s=P(e)&&!A(e)&&this.liveSet.has(e.id);return l`<sw-camera-tile
      name=${t.bare?"":e.name}
      aria-label=${e.name}
      state=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"}
      data-cam=${e.id}
      ?data-ev=${!!t.mark}
      ?live=${s}
      ?lean=${this.shortage.lean}
      flat
      ?caps=${!t.band}
      .decodeIssue=${this.shortage.own(e.id)}
      ?snapshotOnly=${P(e)&&!s}
      .stillRefresh=${A(e)&&P(e)?e.still_refresh_s??10:0}
      cameraId=${e.id}
      profile=${t.profile}
      ?autoProfile=${this.stream==="auto"}
      fastFallback
      transport=${t.transport}
      .encoding=${e.encoding??null}
      poster=${e.status==="offline"?"":H(e.id,A(e)?void 0:P(e)&&!s?this.stills.bust(e.id,this.snapBust):this.posterBust)}
      ?compact=${t.n>=9}
      ?short=${t.n>=9&&t.rowPx>0&&t.rowPx<Rs}
      arrival=${Pt(this.settings?.["ui.wall_arrival_badge"])}
      .mark=${this.markText(t.mark)}
      @player-status=${a=>this.onPlayerStatus(a)}
      @player-decode=${a=>this.onPlayerDecode(a)}
      fit=${t.fit}
      style=${t.style??""}
      @click=${t.onPick??(()=>this.openCamera(e.id))}></sw-camera-tile>`}openCamera(e){const t=this.savedView?this.viewCams?.name||i("תצוגה שמורה"):this.cameras?i("בחירה מהמפה"):i("כל המצלמות");ws({href:window.location.hash||"#/live/wall",page:this.pageInfo.page,ids:this.orderIds,label:t}),C(`/live/cameras/${e}`)}floorName(e){const t=(e.floor_ids??[]).find(s=>this.floors.some(a=>a.id===s));return t?this.floors.find(s=>s.id===t)?.name??"":""}renderGrid(e,t){const s=this.layoutMax,a=this.cameras?Math.min(Math.max(1,e.length),s):this.savedView?Ot(this.perPage,e.length,s,s):fe(this.perPage,e.length,s),o=q(e,a,this.page),r=o.items;this.pageInfo={page:o.page,pages:o.pages,from:o.from,to:o.to,total:e.length};const n=x=>Math.max(1,Math.min(x.grid_col_span,4)),c=r.map(n);if(o.pages>1)for(;c.length<a;)c.push(1);const m=this.fillScreen,h=window.innerWidth<768,d=h?null:this.bestFit(c,m),f=this.colsOverride?Math.min(this.colsOverride,Math.max(1,c.length)):d?d.cols:a===1?1:a===2||a<=4?2:a<=9?3:a<=16?4:a<=25?5:6,b=!this.colsOverride&&h?Math.min(f,2):f;let y=d&&!this.colsOverride?d:null;if(this.box.w&&(this.colsOverride||!y)){const x=this.fitTile(c.map(S=>Math.min(S,b)),f,this.box.w,h?0:this.box.h,m);x.w>80&&Number.isFinite(x.w)&&(y={cols:f,tile:W(x.w,m&&this.box.h>120),tileH:W(x.h,m&&this.box.h>120)})}let $=0;if(h&&!this.colsOverride&&this.box.h>120){const x=B(c.map(L=>Math.min(L,b)),b),S=Math.floor((this.box.h-(x-1)*V())/Math.max(1,x));S>=Bs&&($=S)}const v=m&&!!y&&this.box.h>120||$>0,E=y&&(this.colsOverride||!h)?y.tile:0,F=$||(y?y.tileH:0),I=$||(v&&y?y.tileH:E*9/16),z=V(),{profile:De,transport:Ke}=this.budgetFor(r,a),Ve=this.settings?.["media.wall_fit"];return l`
      <div class="grid ${y||$?"fit":""} ${v?"fill":""}" data-wall-room style="--cols:${f};--tile:${y?`${y.tile}px`:"auto"}${v?`;--tile-h:${F}px`:""}" data-wall-cols=${f} ?data-wall-cols-manual=${!!this.colsOverride} ?data-wall-fill=${v}
        ?data-paged=${o.pages>1} data-wall-page-index=${o.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
        ${N(r,x=>x.id,x=>{const S=Math.min(n(x),b),L=S>1&&!v?E?`${S*E+(S-1)*z} / ${E*9/16}`:`${16*S} / 9`:"";return this.renderTile(x,{profile:De,transport:Ke,n:a,rowPx:I,fit:U(Ve,S),mark:t.get(x.id),style:`grid-column: span ${S}${L?`; aspect-ratio: ${L}`:""}`})})}
      </div>
    `}latestEventCamera(e){const t=new Set(e.map(a=>a.id));let s=null;for(const a of this.events??[])a.camera_id&&t.has(a.camera_id)&&a.type!=="offline"&&(!s||Date.parse(a.occurred_at)>Date.parse(s.occurred_at))&&(s=a);return s?.camera_id??""}get focusCount(){return this.phone.matches?Rt:At(this.focusN||Ft(window.innerWidth))}renderFocus(e,t){const s=this.phone.matches,a=this.focusCount,o=It(a,s),r=Lt(e,this.focusId,this.latestEventCamera(e)),n=r?e.filter($=>$.id!==r.id):e,c=q(n,a,this.page);this.pageInfo={page:c.page,pages:c.pages,from:c.from,to:c.to,total:n.length};const m=r?[r,...c.items]:c.items,{profile:h,transport:d}=this.budgetFor(m,m.length),f=this.box.h>0?(this.box.h-(o.rows-1)*O)/o.rows:0,b=U(this.settings?.["media.wall_fit"],1),y=r?this.floorName(r):"";return l`<div class="cells" data-wall-room data-wall-focus-grid style=${`--c:${o.cols};--r:${o.rows};block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${c.pages>1} data-wall-page-index=${c.page}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${r?l`<div class="focus" ?data-lean=${this.shortage.lean} ?data-live=${P(r)&&!A(r)&&this.liveSet.has(r.id)} style=${`grid-column: 1 / span ${o.fc}; grid-row: 1 / span ${o.fr}`} data-wall-focus=${r.id}>
            ${this.renderTile(r,{profile:this.stream==="sub"?"sub":"main",transport:d,n:1,rowPx:0,fit:b,mark:t.get(r.id),bare:!0})}
            <span class="vtop">${r.name}${y?l`<small>· ${y}</small>`:w}</span>
            <div class="vbar" role="toolbar" aria-label=${i("המצלמה במוקד")}>
              <a href=${`#/investigate/playback?camera=${encodeURIComponent(r.id)}`} data-wall-focus-recordings title=${i("הקלטות")} aria-label=${i("הקלטות")}><sw-icon name="history" size=${18}></sw-icon></a>
              <button type="button" data-wall-focus-open title=${i("פתיחת המצלמה")} @click=${()=>this.openCamera(r.id)}><sw-icon name="expand" size=${18}></sw-icon>${s?w:i("פתיחה")}</button>
            </div>
          </div>`:w}
      ${N(c.items,$=>$.id,$=>this.renderTile($,{profile:h,transport:d,n:m.length,rowPx:f,fit:b,mark:t.get($.id),onPick:()=>this.focusId=$.id}))}
    </div>`}renderEventsPanel(e){const t=new Map(e.map(r=>[r.id,r])),s=[{value:"all",label:i("הכול")},{value:"motion",label:i("תנועה")},{value:"line",label:i("קו")},{value:"offline",label:i("ניתוק")}],a=r=>this.evKind==="all"||(this.evKind==="motion"?r.type==="motion"||r.type==="person"||r.type==="vehicle":this.evKind==="line"?r.type==="line"||r.type==="field":r.type==="offline"||r.type==="tamper"),o=(this.events??[]).filter(r=>!!r.camera_id&&t.has(r.camera_id)&&a(r)).sort((r,n)=>Date.parse(n.occurred_at)-Date.parse(r.occurred_at)).slice(0,40);return l`<sw-card class="side" data-wall-events><div class="sidein">
      <div class="sidehead"><h2>${i("אירועים")}</h2><span class="note">${i("24 השעות האחרונות")}</span></div>
      <sw-segmented size="sm" block label=${i("סוג אירוע")} data-wall-events-kind .options=${s} .value=${this.evKind} @change=${r=>this.evKind=r.detail.value}></sw-segmented>
      <div class="sidescroll">
        ${o.length?l`<div class="evlist">${o.map(r=>{const n=t.get(r.camera_id??"");return n?l`<button type="button" class="evrow" data-wall-event=${r.id} aria-current=${String(this.focusId===n.id)} @click=${()=>this.focusId=n.id}>
                ${r.thumbnail?l`<img alt="" loading="lazy" src=${ys(r.id)} />`:n.status==="offline"?l`<span class="noimg"></span>`:l`<img alt="" loading="lazy" src=${H(n.id,this.posterBust)} />`}
                <span><span class="n">${n.name}</span><span class="k" data-kind=${r.type}>${T[r.type]??T.other} · ${J(r.occurred_at)}</span></span>
              </button>`:w})}</div>`:l`<div class="evnone" data-wall-events-empty>${this.events===null?i("טוען אירועים…"):i("אין אירועים ב־24 השעות האחרונות")}</div>`}
      </div>
      <a class="all" href="#/investigate/events">${i("כל האירועים")}</a>
    </div></sw-card>`}renderFloors(e,t){const s=this.phone.matches,a=Nt(e,this.floors,i("בלי קומה")),o=Dt(a,Kt(this.floorsPer,a.length),Qt),r=Hs(this.page,o.length),n=o[r]??[],c=n.flatMap(v=>v.cams);this.pageInfo={page:r,pages:Math.max(1,o.length),from:c.length?1:0,to:c.length,total:e.length,label:n.map(v=>v.name).join(" · ")};const{profile:m,transport:h}=this.budgetFor(c,c.length),d=s?Ls:0,f=Vt(n.map(v=>v.cams.length),this.box.w,this.box.h,{gap:O,bandGap:O,bandPad:Ae,headW:s?0:Is+O,headH:d,minCols:s?2:3,maxCols:s?2:18}),b=f.rows.reduce((v,E)=>v+E,0)||1,y=(this.box.h-n.length*(Ae+d)-(b-1)*O)/b,$=U(this.settings?.["media.wall_fit"],1);return l`<div class="bands" data-wall-room data-wall-floors style=${`block-size:${Math.max(0,this.box.h)}px`}
        ?data-paged=${o.length>1} data-wall-page-index=${r}
        @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} @click=${this.onSwipeClick}>
      ${n.map((v,E)=>{const F=v.cams.filter(z=>z.status!=="online").length,I=v.cams.filter(z=>t.has(z.id)).length;return l`<section class="band" style=${`flex: ${f.rows[E]??1} 1 0`} data-wall-floor=${v.id} aria-label=${v.name}>
          <div class="bh"><b>${v.name}</b><span>${i("{n} מצלמות",{n:v.cams.length})}</span>${F?l`<span class="bad">${i("{n} מנותקות",{n:F})}</span>`:w}${I?l`<span class="evn">${i("{n} עם אירוע",{n:I})}</span>`:w}</div>
          <div class="cells" style=${`--c:${f.cols};--r:${f.rows[E]??1}`}>${N(v.cams,z=>z.id,z=>this.renderTile(z,{profile:m,transport:h,n:c.length,rowPx:y,fit:$,mark:t.get(z.id),band:!0}))}</div>
        </section>`})}
    </div>`}get floorsPer(){return Wt(this.floorsChoice,window.innerWidth,this.phone.matches)}renderList(e,t){const s=this.phone.matches,a=Bt(this.box.h,this.listRowPx||(s?Ds:Ns),s?0:this.listHeadPx||Ks),o=q(e,a,this.page);this.pageInfo={page:o.page,pages:o.pages,from:o.from,to:o.to,total:e.length},this.pageIds=o.items.map(h=>h.id),this.liveOrder=[],this.capNote=null,this.tech={shown:o.items.length,total:this.wallTotal,profile:this.wallProfile(),transport:he(de(this.settings),this.settings?.["media.wall_mse_fallback"]),cap:0,n:a};const r=new Map;for(const h of this.events??[])h.camera_id&&(!r.has(h.camera_id)||Date.parse(r.get(h.camera_id).occurred_at)<Date.parse(h.occurred_at))&&r.set(h.camera_id,h);const n=o.items.map(h=>({id:h.id,cam:h})),c=h=>h.stopPropagation(),m=[{key:"thumb",label:"",width:"calc(var(--sw-s-10) * 2.4)",card:"hide",render:h=>h.cam.status==="offline"?l`<span class="thumb"></span>`:l`<img class="thumb" alt="" loading="lazy" src=${H(h.cam.id,this.posterBust)} />`},{key:"name",label:i("מצלמה"),card:"title",kind:"truncate",render:h=>l`<b>${h.cam.name}</b>${t.has(h.cam.id)?l` <span class="note" data-wall-list-mark>· ${this.markText(t.get(h.cam.id))}</span>`:w}`},{key:"place",label:i("קומה"),card:"meta",render:h=>this.floorName(h.cam)||"—"},{key:"rec",label:i("מקליט"),hideBelow:"tablet",render:h=>[h.cam.recorder_name,h.cam.channel?i("ערוץ {n}",{n:h.cam.channel}):""].filter(Boolean).join(" · ")||"—"},{key:"state",label:i("מצב"),card:"badge",render:h=>l`<sw-badge kind=${h.cam.status==="online"?"live":h.cam.status==="offline"?"offline":"unknown"}></sw-badge>`},{key:"ev",label:i("אירוע אחרון"),card:"meta",render:h=>{const d=r.get(h.cam.id);return d?`${T[d.type]??T.other} · ${J(d.occurred_at)}`:"—"}},{key:"act",label:"",kind:"actions",hideBelow:"phone",render:h=>l`<span class="rowact">
          <sw-button variant="ghost" size="sm" iconOnly icon="play" label=${i("צפייה חיה")} data-wall-list-live=${h.cam.id} @click=${d=>{c(d),this.openCamera(h.cam.id)}}></sw-button>
          <sw-button variant="ghost" size="sm" iconOnly icon="history" label=${i("הקלטות")} @click=${d=>{c(d),C("/investigate/playback",{camera:h.cam.id})}}></sw-button>
        </span>`}];return l`<div class="listroom" data-wall-room data-wall-list style=${`block-size:${Math.max(0,this.box.h)}px`}>
      <sw-table dense .columns=${m} .rows=${n} .rowAttrs=${h=>({"data-wall-list-row":String(h.id)})} @row-select=${h=>this.openCamera(h.detail.id)}></sw-table>
    </div>`}measureList(){if(!this.listView)return;const t=this.renderRoot.querySelector("sw-table")?.shadowRoot,s=t?.querySelector("tbody tr");if(!s)return;const a=Math.ceil(s.getBoundingClientRect().height),o=t?.querySelector("thead"),r=o?Math.ceil(o.getBoundingClientRect().height):0;a>20&&(Math.abs(a-this.listRowPx)>1||Math.abs(r-this.listHeadPx)>1)&&(this.listRowPx=a,this.listHeadPx=r,this.requestUpdate())}get placeData(){return k()?{cams:this.cams?R(this.cams):[],floors:this.floors,rooms:this.rooms}:{cams:Ie,floors:ee,rooms:we}}get areaKey(){return k()?this.areaFilter:j(this.areaFilter,ee,we)?this.areaFilter:""}get treeAvailable(){const e=this.placeData;return!this.explicit&&Ht(e.floors.length,k()?this.recorders.length:0,e.rooms.length)}get treeShown(){return!this.phone.matches&&window.innerWidth>=ge&&this.treeAvailable&&this.treeSetting&&(this.treeOpen??!0)}get treeSetting(){return qt(this.settings?.["ui.wall_tree"],!0)}setTreeOpen(e){this.treeOpen=e,M(X,e?"open":"closed")}renderTree(){const{cams:e,floors:t,rooms:s}=this.placeData;return l`<sw-card class="side" data-wall-tree><div class="sidein">
      <div class="sidehead"><h2>${i("אזורים")}</h2><button type="button" class="tbkey" data-wall-tree-fold aria-label=${i("קיפול העץ")} title=${i("קיפול העץ")} @click=${()=>this.setTreeOpen(!1)}><sw-icon name="chevron" size=${16}></sw-icon></button></div>
      <div class="sidescroll">
        ${t.length||s.length?l`<sw-place-tree heading="" .rows=${ve(e,t,i("כל הבניין"),s,this.treeFolded)} .selected=${this.areaKey||"all"} data-wall-place-tree
          @place-select=${a=>this.setArea(a.detail==="all"?"":a.detail)}
          @place-toggle=${a=>this.toggleTreeFloor(a.detail)}></sw-place-tree>`:w}
        ${k()&&this.recorders.length>=2?l`<div class="lbl">${i("מקליטים")}</div>
            <div class="chips">${this.recorders.map(a=>l`<sw-chip ?selected=${this.recorderFilter===a.id} icon="storage" .count=${e.filter(o=>o.recorder_id===a.id).length} data-wall-recorder-chip=${a.id} @click=${()=>this.setRecorder(this.recorderFilter===a.id?"":a.id)}>${a.name}</sw-chip>`)}</div>`:w}
      </div>
    </div></sw-card>`}areaItems(){const{cams:e,floors:t,rooms:s}=this.placeData,a=t.map(n=>({id:`f:${n.id}`,label:n.name,group:i("קומות"),count:e.filter(c=>(c.floor_ids??[]).includes(n.id)).length})).filter(n=>n.count>0),o=k()&&this.recorders.length>=2?this.recorders.map(n=>({id:`r:${n.id}`,label:n.name,group:i("מקליטים"),count:e.filter(c=>c.recorder_id===n.id).length})):[],r=ve(e,t,"",s).filter(n=>xe(n.id)).map(n=>{const c=xe(n.id)?.floor??"";return{id:`f:${n.id}`,label:n.name,group:c?`${t.find(m=>m.id===c)?.name??""} · ${i("חדרים")}`:i("חדרים"),count:n.count??0}});return[{id:"all",label:i("כל הבניין"),count:e.length},...a,...r,...o]}get areaValue(){return k()&&this.recorderFilter?`r:${this.recorderFilter}`:this.areaKey?`f:${this.areaKey}`:"all"}pickArea(e){e.startsWith("f:")?(this.setRecorder(""),this.setArea(e.slice(2))):e.startsWith("r:")?(this.setArea(""),this.setRecorder(e.slice(2))):(this.setArea(""),this.setRecorder(""))}areaDropdown(){return l`<sw-dropdown slot="actions" class="tb" data-wall-area tall label=${i("אזור")} icon="layers"
      dd-style=${this.tabsMode.ddStyle} dd-size=${Fe} dd-ring=${this.tabsMode.ddRing} dd-panel=${this.tabsMode.ddPanel}
      .items=${this.areaItems()} .value=${this.areaValue} @change=${e=>this.pickArea(e.detail.id)}></sw-dropdown>`}areaSelectEl(e){const t=this.areaItems(),s=this.areaValue,a=[...new Set(t.map(o=>o.group).filter(o=>!!o))];return l`<select aria-label=${i("אזור")} data-wall-area title=${e} @change=${o=>this.pickArea(o.target.value)}>
      <option value="all" ?selected=${s==="all"}>${i("כל הבניין")}</option>
      ${a.map(o=>l`<optgroup label=${o}>${t.filter(r=>r.group===o).map(r=>l`<option value=${r.id} ?selected=${r.id===s}>${r.label}</option>`)}</optgroup>`)}
    </select>`}densityValue(e){const t=D(e,this.layoutMax);return this.savedView?t.find(s=>s.all?this.perPage>=e:s.n===this.perPage)?.id??"":Ut(this.perPage,e,this.layoutMax)}setFocusN(e){this.focusN=e,M(Ce,String(e)),this.setPage(0)}setFloorsPer(e){this.floorsChoice=e,M(Te,e),this.setPage(0)}densityControl(e){if(this.cameras||this.listView)return w;const t=this.mode;if(t==="focus"){const o=Yt.map(r=>({value:String(r),label:`1+${r}`,attrs:{"data-wall-focus-n":String(r)}}));return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות סביב המוקד")} .options=${o} .value=${String(this.focusCount)}
        @change=${r=>this.setFocusN(Number(r.detail.value))}></sw-segmented>`}if(t==="floors"){const o=[{value:"one",label:i("קומה"),attrs:{"data-wall-floors-per":"one"}},{value:"two",label:i("שתי קומות"),attrs:{"data-wall-floors-per":"two"}},{value:"all",label:i("כל הבניין"),attrs:{"data-wall-floors-per":"all"}}];return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("קומות בעמוד")} .options=${o} .value=${this.floorsPer}
        @change=${r=>this.setFloorsPer(r.detail.value)}></sw-segmented>`}const s=D(e,this.layoutMax);if(s.length<2)return w;const a=s.map(o=>({value:o.id,label:o.all?window.innerWidth<Le?i("הכול"):i("הכול {n}",{n:e}):String(o.n),title:o.all?i("כל המצלמות ({n})",{n:e}):i("{n} בעמוד",{n:o.n}),attrs:{"data-wall-density-key":o.id}}));return l`<sw-segmented slot="actions" class="tb" size="sm" data-wall-density label=${i("מצלמות בעמוד")} .options=${a} .value=${this.densityValue(e)}
      @change=${o=>this.pickCount(o.detail.value==="all"?be:Number(o.detail.value))}></sw-segmented>`}densitySelect(e,t){const s=D(e,this.layoutMax),a=this.densityValue(e);return l`<select aria-label=${i("מספר מצלמות")} data-wall-count-select title=${t} @change=${o=>{const r=o.target.value;this.pickCount(r==="all"?be:Number(r))}}>
      ${a?w:l`<option value="" selected disabled>${i("{n} מצלמות",{n:this.perPage})}</option>`}
      ${s.map(o=>l`<option value=${o.id} ?selected=${o.id===a}>${o.all?i("כל המצלמות ({n})",{n:e}):i("{n} מצלמות",{n:o.n})}</option>`)}
    </select>`}demoCams(){const e=this.areaKey;if(!e)return pe;const t=new Set(Ie.filter(s=>ms(s,e,Ws)).map(s=>s.id));return pe.filter(s=>t.has(s.id))}renderDemo(){const e=this.demoCams(),t=jt(this.count||9,e.length),s=e.slice(0,t),a=this.fillScreen,o=window.innerWidth>=768?this.bestFit(s.map(()=>1),a):null,r=a&&!!o,n=o?o.cols:t===1?1:t===2||t<=4?2:t<=9?3:4,c=l`
      <div class="grid ${o?"fit":""} ${r?"fill":""}" data-wall-room style="--cols:${n};--tile:${o?`${o.tile}px`:"auto"}${r&&o?`;--tile-h:${o.tileH}px`:""}" ?data-wall-fill=${r}>
        ${s.map(m=>l`<sw-camera-tile name=${m.name} data-demo-cam=${m.id} meta=${`${m.floor} · ${this.stream==="auto"?t>4?i("משני"):i("ראשי"):this.stream==="main"?i("ראשי"):i("משני")}`} state=${m.state} scene=${yt[m.id]??"lobby"} ?compact=${t>=9} @click=${()=>C(`/live/cameras/${m.id}`)}></sw-camera-tile>`)}
      </div>
      <div class="note">${i("נתוני הדגמה: קיר של {n} אריחים אינו פותח {n} זרמים ראשיים במקביל; במצב אוטומטי מוצג הזרם המשני במטריצה והראשי במיקוד.",{n:t})}</div>
    `;return this.full||!this.treeShown?c:l`<div class="wbody" data-wall-body style=${`--wall-h:${Math.max(0,this.box.h)}px`}>${this.renderTree()}<div class="wmain" data-wall-main>${c}</div></div>`}setPage(e){const t=Math.max(0,Math.floor(e)||0);if(t!==this.page){this.page=t,this.io?.disconnect(),this.io=void 0,this.ioMargin=-1,this.observed=new WeakSet,this.inView.clear();for(const s of this.refused.values())window.clearTimeout(s);this.refused.clear(),this.ceiling=void 0}}turnPage(e){this.setPage($t(this.pageInfo.page,this.pageInfo.pages,e))}get rtl(){try{return getComputedStyle(this).direction!=="ltr"}catch{return!0}}setFull(e){if(e){this.menuOpen=!1,this.full=!0;try{this.requestFullscreen?.()?.catch(()=>{})}catch{}return}const t=ie("exit",this.full,this.wallIsFullscreen(),!!document.fullscreenElement);t.leaveMode&&(this.full=!1),t.exitBrowser&&document.exitFullscreen?.()?.catch(()=>{})}wallIsFullscreen(){return this.getRootNode().fullscreenElement===this}renderPager(e){const{page:t,pages:s,from:a,to:o,total:r,label:n}=this.pageInfo;if(s<=1)return w;const c=n||i("מצלמות {from}–{to} מתוך {total}",{from:a,to:o,total:r});return l`<div slot=${e==="toolbar"?"actions":w} class="pager ${e==="toolbar"?"tb":""}" role="group" aria-label=${i("עמודים")} data-wall-pager data-place=${e}>
      <button type="button" class="pg" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-wall-page aria-live="polite" title=${c}>${e==="toolbar"&&window.innerWidth<Le?`${t+1} / ${s}`:i("עמוד {page} מתוך {pages}",{page:t+1,pages:s})}</span>
      <button type="button" class="pg" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`}renderFullBar(){const{page:e,pages:t}=this.pageInfo;return l`<div class="fullbar" role="toolbar" aria-label=${i("קיר מלא")} data-wall-fullbar>
      ${t>1?l`<button type="button" data-wall-page-prev aria-label=${i("העמוד הקודם")} title=${i("העמוד הקודם")} @click=${()=>this.turnPage(-1)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
          <span class="pgtext" data-wall-page aria-live="polite">${i("עמוד {page} מתוך {pages}",{page:e+1,pages:t})}</span>
          <button type="button" data-wall-page-next aria-label=${i("העמוד הבא")} title=${i("העמוד הבא")} @click=${()=>this.turnPage(1)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:w}
      <button type="button" data-wall-full-exit aria-label=${i("יציאה מקיר מלא")} title=${i("יציאה מקיר מלא (Esc)")} @click=${()=>this.setFull(!1)}><sw-icon name="close" size=${20}></sw-icon></button>
    </div>`}openKiosk(){const e=fs(this.filter);this.savedView?e.set("view",this.savedView):this.cameras&&e.set("cameras",this.cameras);const t=e.toString(),s=`${window.location.origin}${window.location.pathname}${window.location.search}#/kiosk/all${t?`?${t}`:""}`;window.open(s,"_blank","noopener")}setFill(e){this.fillChoice=e?"on":"off",M(Re,this.fillChoice)}toggleEvents(){this.evOpen=!this.evOpen,M(Oe,this.evOpen?"":"closed")}get canArrange(){return k()&&this.canManage&&!!this.cams?.length&&!oe("wall_arrange")}key(e,t,s,a,o,r=!0){return l`<button slot=${r?"actions":w} type="button" class="tbkey" data-wall-key-name=${e} aria-label=${s} title=${s} aria-pressed=${a===null?w:String(a)} @click=${o}><sw-icon name=${t} size=${18}></sw-icon></button>`}viewSeg(e,t){const s=[{value:"tiles",label:i("אריחים"),icon:l`<sw-icon name="grid" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"tiles"}},{value:"list",label:i("רשימה"),icon:l`<sw-icon name="list" size=${15}></sw-icon>`,attrs:{"data-wall-view-key":"list"}}];return l`<sw-segmented slot=${e?"actions":w} class="tb" size="sm" data-wall-view label=${i("תצוגה")} labels=${t?"none":"all"} .options=${s} .value=${this.listView?"list":"tiles"}
      @change=${a=>this.setListView(a.detail.value==="list")}></sw-segmented>`}moreKey(e=!0){return l`<button slot=${e?"actions":w} type="button" class="tbkey" data-wall-more aria-label=${i("עוד")} title=${i("עוד")} aria-haspopup="dialog" aria-expanded=${String(this.menuOpen)}
      @click=${t=>{this.menuAnchor=t.currentTarget,this.menuOpen=!this.menuOpen}}><sw-icon name="more" size=${18}></sw-icon></button>`}renderMenu(e){const t=[{value:"grid",label:i("רשת"),attrs:{"data-wall-mode-key":"grid"}},{value:"focus",label:i("מוקד"),attrs:{"data-wall-mode-key":"focus"}},{value:"floors",label:i("קומות"),attrs:{"data-wall-mode-key":"floors"}}],s=[{value:"auto",label:i("אוטו"),title:i("איכות: אוטו ({q})",{q:this.defaultProfile()==="sub"?i("רגילה"):i("גבוהה")}),attrs:{"data-wall-quality-key":"auto"}},{value:"sub",label:i("רגילה"),attrs:{"data-wall-quality-key":"sub"}},{value:"main",label:i("גבוהה"),attrs:{"data-wall-quality-key":"main"}}],a=()=>this.menuOpen=!1,o=(r,n,c,m)=>l`<button type="button" class="mrow" data-wall-menu-item=${c} @click=${()=>{a(),m()}}><span><sw-icon name=${r} size=${16}></sw-icon>${n}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`;return l`<sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${i("עוד")} data-wall-menu @pop-close=${a}>
      ${this.menuOpen?l`<div class="menu">
            ${e&&!this.cameras?l`<div class="mrow"><span><sw-icon name="layers" size=${16}></sw-icon>${i("מצב הקיר")}</span><sw-segmented size="sm" label=${i("מצב הקיר")} data-wall-mode .options=${t} .value=${this.mode} @change=${r=>this.setMode(me(r.detail.value))}></sw-segmented></div>`:w}
            <div class="mrow"><span><sw-icon name="aperture" size=${16}></sw-icon>${i("איכות")}</span><sw-segmented size="sm" label=${i("איכות")} data-wall-quality .options=${s} .value=${this.stream} @change=${r=>this.setQuality(r.detail.value)}></sw-segmented></div>
            ${e&&!this.listView&&this.mode==="grid"?l`<div class="mrow"><span><sw-icon name="grid" size=${16}></sw-icon>${i("עמודות")}</span><sw-field><select data-wall-cols-select aria-label=${i("עמודות בקיר")} @change=${r=>this.setCols(Number(r.target.value)||0)}>
                  ${Gt.map(r=>l`<option value=${r} ?selected=${r===this.colsOverride}>${r===0?i("עמודות אוטו"):r===1?i("עמודה אחת"):i("{n} עמודות",{n:r})}</option>`)}
                </select></sw-field></div>`:w}
            <div class="mrow"><span><sw-icon name="fit" size=${16}></sw-icon>${i("מילוי האריח")}</span><sw-toggle size="sm" labelHidden label=${i("מילוי האריח")} data-wall-fill-toggle .checked=${this.fillOn} @change=${r=>this.setFill(ce(r))}></sw-toggle></div>
            <hr />
            <button type="button" class="mrow" data-open-kiosk @click=${()=>{a(),this.openKiosk()}}><span><sw-icon name="screen" size=${16}></sw-icon>${i("קיוסק בלשונית חדשה")}</span><sw-icon name="chevron" size=${14}></sw-icon></button>
            ${this.canArrange?o("grip",i("סידור הקיר"),"arrange",()=>this.openSettings()):w}
            ${e?o("bookmark",i("תצוגות שמורות"),"views",()=>C("/live/views")):w}
            <hr />
            ${this.techNote()}
          </div>`:w}
    </sw-player-pop>`}techNote(){const e=this.tech;return e?l`<div class="note" data-wall-note>${as(e.shown,e.total)} · ${i("פרופיל {profile}",{profile:e.profile==="sub"?i("משני"):i("ראשי")})} · ${i("תעבורה {transport}",{transport:e.transport})} · ${i("מכסת זרמים {n}",{n:e.cap})}${e.shown>e.cap?` — ${i("מעבר למכסה מוצג צילום בלבד")}`:""} · ${i("צילומים מתרעננים כל דקה")}${this.capNote?l`<br /><span data-wall-cap-note>${this.capNote.live===0?i("עמוד של {n} אריחים: צילומים מתרעננים בלבד",{n:e.n}):i("מוצגות {live} מצלמות חיות מתוך {of}",{live:this.capNote.live,of:this.capNote.of})} · ${i("המכסה: הגדרות ‹ {where}",{where:this.capNote.where})}</span>`:w}${this.shedNote()}</div>`:l`<div class="note" data-wall-note>${i("נתוני הדגמה")}</div>`}shedNote(){this.shortageRev;const e=this.shortage.ownIds.map(o=>this.cams?.find(r=>r.id===o)?.name??"").filter(Boolean),t=e.length?l`<br /><span data-wall-own-note>${i("לא מוצגות חלק במכשיר הזה: {names}",{names:e.join(", ")})}</span>`:w;if(!this.shortage.active)return t;const s=this.shortage.ceiling,a=s!=null&&this.liveOrder.length>s||this.shortage.still.size>0;return l`<br /><span data-wall-shed-note data-wall-shed=${a?"fewer":"plain"}>${a?i("המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: {live} חיות, השאר תמונות מתרעננות",{live:this.liveSet.size}):i("המכשיר הזה לא מספיק להציג את כל המצלמות בעמוד בזמן אמת: האריחים מוצגים במראה פשוט")} · <button type="button" class="nlink" data-wall-shed-retry @click=${()=>this.retryAllLive()}>${i("נסה שוב את כולן")}</button></span>${t}`}demoViewSelect(e){return l`<select aria-label=${i("תצוגה")} data-wall-demo-view title=${e||w} @change=${t=>this.view=t.target.value}>${Z.map(t=>l`<option value=${t.id} ?selected=${t.id===this.view}>${t.label}</option>`)}</select>`}get capsuleField(){return this.tabsMode.ddStyle==="capsule"}iconKey(e,t,s,a){return l`<sw-field class="ikey" ?data-capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} data-wall-key data-hint=${t} title=${t}><sw-icon name=${e} size=${20} aria-hidden="true"></sw-icon>${s?l`<span class="kbadge" aria-hidden="true">${s}</span>`:w}${a}</sw-field>`}renderPhoneBar(e,t){const s=this.phoneBarMode==="labels",a=this.areaItems().find(f=>f.id===this.areaValue)?.label??i("כל הבניין"),o=Y(i("אזור"),a),r=this.densityValue(t),n=Y(i("מספר מצלמות"),r==="all"?i("כל המצלמות ({n})",{n:t}):i("{n} מצלמות",{n:r||this.perPage})),c=this.treeAvailable,m=!this.cameras&&!this.listView&&this.mode==="grid"&&D(t,this.layoutMax).length>1,h=e&&((this.cams?R(this.cams).length:0)>=G||!!this.query),d=this.searchOpen||!!this.query;return l`<div slot="actions" class="pbar" data-wall-phone-bar data-mode=${s?"labels":"icons"}
        @pointerdown=${this.onKeyPress} @pointermove=${this.onKeyMove} @pointerup=${this.onKeyRelease} @pointercancel=${this.onKeyRelease} @click=${this.onKeyClick} @contextmenu=${this.onKeyMenu}>
        ${c?s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="layers">${this.areaSelectEl(o)}</sw-field>`:this.iconKey("layers",o,"",this.areaSelectEl(o)):w}
        ${m?s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.densitySelect(t,n)}</sw-field>`:this.iconKey("grid",n,hs(this.savedView?this.perPage:fe(this.perPage,t,this.layoutMax),t,!!this.cameras),this.densitySelect(t,n)):w}
        ${h?this.key("search","search",i("חיפוש מצלמה"),d,()=>this.searchOpen=!d,!1):w}
        ${e?w:(()=>{const f=Y(i("תצוגה"),Z.find(b=>b.id===this.view)?.label??"");return s?l`<sw-field ?capsule=${this.capsuleField} dd-size=${this.tabsMode.ddSize} icon="grid">${this.demoViewSelect(f)}</sw-field>`:this.iconKey("grid",f,"",this.demoViewSelect(f))})()}
        <span class="sp"></span>
        ${e?this.viewSeg(!1,!0):w}
        ${this.moreKey(!1)}
        ${this.keyHintText?l`<div class="khint" role="status" data-wall-key-hint>${this.keyHintText}</div>`:w}
      </div>
      ${h&&d?l`<div slot="actions" class="pbar2">${this.searchField(G,!1)}</div>`:w}`}render(){const e=k(),t=this.filteredPool(),s=e?t?t.length:0:this.demoCams().length;e||(this.pageInfo={page:0,pages:1,from:0,to:0,total:s});const a=e?this.renderApi():this.renderDemo();if(this.full)return l`<div class="full" data-wall-full>${a}${this.renderFullBar()}</div>${this.renderSettingsDialog()}`;const o=this.phone.matches;return l`
      <sw-page heading=${i("כל המצלמות")} subheading=${e?"":`${i("{n} מצלמות",{n:s})} · ${i("תצוגה: {view}",{view:Z.find(r=>r.id===this.view)?.label??""})} · ${i("נתוני הדגמה")}`} wide ?actions-inline=${!o} ?actions-stack=${!o} data-wall-head data-wall-mode=${this.mode} ?data-wall-list=${this.listView}>
        ${o?this.renderPhoneBar(e,s):this.renderDeskBar(e,s)}
        ${a}
        ${this.renderSettingsDialog()}
        ${this.renderMenu(e)}
      </sw-page>
    `}renderDeskBar(e,t){const s=this.treeAvailable&&!this.treeShown,a=s&&this.treeSetting&&window.innerWidth>=ge?l`<button slot="actions" type="button" class="tbkey" data-wall-tree-open aria-pressed="false" aria-label=${i("עץ האזורים")} title=${i("עץ האזורים")} @click=${()=>this.setTreeOpen(!0)}><sw-icon name="building" size=${18}></sw-icon></button>`:w;if(!e)return l`
        ${a}
        ${s?this.areaDropdown():w}
        <sw-field slot="actions" class="tb" ?capsule=${this.capsuleField} dd-size=${Fe} icon="grid">${this.demoViewSelect("")}</sw-field>
        ${this.moreKey()}
        ${this.key("full","fit",i("קיר מלא"),null,()=>this.setFull(!0))}
      `;const o=this.mode;return l`
      ${a}
      ${s?this.areaDropdown():w}
      ${this.densityControl(t)}
      ${this.renderPager("toolbar")}
      ${this.searchField(this.cams?R(this.cams).length:0)}
      ${this.cameras?w:l`<button slot="actions" type="button" class="tbkey" data-wall-focus-key aria-pressed=${String(o==="focus")} aria-label=${i("מצב מוקד")} title=${o==="focus"?i("חזרה לרשת"):i("מצב מוקד: מצלמה אחת גדולה, השאר סביבה ולוח האירועים בצד")} @click=${()=>this.setMode(o==="focus"?"grid":"focus")}><sw-icon name="target" size=${18}></sw-icon></button>`}
      ${o==="focus"&&!this.listView&&this.eventsAllowed?l`<button slot="actions" type="button" class="tbkey" data-wall-events-key aria-pressed=${String(this.evOpen)} aria-label=${i("לוח האירועים")} title=${i("לוח האירועים")} @click=${()=>this.toggleEvents()}><sw-icon name="bell" size=${18}></sw-icon></button>`:w}
      ${this.viewSeg(!0,window.innerWidth<1700)}
      ${this.moreKey()}
      <button slot="actions" type="button" class="tbkey" data-wall-full-open aria-label=${i("קיר מלא")} title=${i("קיר מלא: בלי סרגל, האריחים על כל המסך (יציאה: Esc)")} @click=${()=>this.setFull(!0)}><sw-icon name="fit" size=${18}></sw-icon></button>
    `}};p.styles=[ps,kt`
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
  `,os];u([se()],p.prototype,"cameras",2);u([se({type:Boolean})],p.prototype,"fromMap",2);u([se()],p.prototype,"savedView",2);u([g()],p.prototype,"viewCams",2);u([g()],p.prototype,"viewChoice",2);u([g()],p.prototype,"viewMissing",2);u([g()],p.prototype,"count",2);u([g()],p.prototype,"stream",2);u([g()],p.prototype,"liveSet",2);u([g()],p.prototype,"shortageRev",2);u([g()],p.prototype,"view",2);u([g()],p.prototype,"page",2);u([g()],p.prototype,"full",2);u([g()],p.prototype,"cams",2);u([g()],p.prototype,"recorders",2);u([g()],p.prototype,"recorderFilter",2);u([g()],p.prototype,"areaFilter",2);u([g()],p.prototype,"floors",2);u([g()],p.prototype,"rooms",2);u([g()],p.prototype,"treeFolded",2);u([g()],p.prototype,"query",2);u([g()],p.prototype,"modeChoice",2);u([g()],p.prototype,"listView",2);u([g()],p.prototype,"treeOpen",2);u([g()],p.prototype,"menuOpen",2);u([g()],p.prototype,"searchOpen",2);u([g()],p.prototype,"focusId",2);u([g()],p.prototype,"focusN",2);u([g()],p.prototype,"evOpen",2);u([g()],p.prototype,"evKind",2);u([g()],p.prototype,"floorsChoice",2);u([g()],p.prototype,"fillChoice",2);u([g()],p.prototype,"events",2);u([g()],p.prototype,"settings",2);u([g()],p.prototype,"error",2);u([g()],p.prototype,"posterBust",2);u([g()],p.prototype,"canManage",2);u([g()],p.prototype,"editingRows",2);u([g()],p.prototype,"dialogError",2);u([g()],p.prototype,"dialogBusy",2);u([g()],p.prototype,"colsOverride",2);u([g()],p.prototype,"keyHintText",2);u([g()],p.prototype,"box",2);p=u([St("live-wall")],p);const Ie=xt(),Ws=new Set(ee.map(e=>e.id)),P=e=>e.status!=="offline"&&e.can_view_live!==!1,A=e=>e.live_kind==="still",Le=1280,Bs=48,Hs=(e,t)=>t>0?(e%t+t)%t:0;export{p as LiveWall,te as WALL_STREAM_KEY};
