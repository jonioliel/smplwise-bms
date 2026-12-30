import{n as St,E as A,a as zt,A as g,b as l,b3 as Lt,as as E,q as At,b4 as It,c as Dt,K as Rt,fr as ct,N as B,p as Nt,ae as Tt,bn as S,z as st,aU as Ft,g as ht,aS as V,aj as T,ft as Ct,at,et as pt,kg as Wt,o as y,fv as ut}from"./index-quW4A4Qy.js";import{l as Ht}from"./lead-reserve-CMeP-ZJv.js";import"./sw-chip-aGInwGg8.js";import{l as Ut}from"./load-state-DNbMhxEC.js";import{s as O,m as it}from"./sw-timeline-CmvzRgUg.js";import"./sw-case-picker-GJIItJki.js";import{q as qt}from"./cases-DjVCyuAl.js";import"./sw-plan-canvas-BnM6HkH_.js";import{b as Kt,c as jt,a as mt,f as Bt}from"./demo-DomLKFa7.js";import{e as Vt,g as Yt,c as Gt,h as Zt,i as Jt,z as Xt,l as Qt,k as te}from"./shared-space-CbAWKy8O.js";import{a as ft,e as P}from"./maps-Bea8A2m4.js";import{l as ee,E as gt}from"./events-CG-mEY2X.js";import{d as F,m as q,e as se,i as wt,w as vt,b as ae}from"./recordings-D0htXiwo.js";import{f as K,r as yt,k as bt}from"./repeated-hour-3FDfYceS.js";import{s as j,a as ie}from"./ha-CiouIkW_.js";import{c as ne,b as re}from"./geometry-C0B-PIYd.js";import{c as oe}from"./plan-catalog-3GzpXXxZ.js";import{i as le,d as de,a as ce,l as he,w as pe,r as ue,s as me,h as fe,b as ge,c as we,e as ve,f as ye}from"./floor-view-shared-C7hCMH4W.js";import{b as be}from"./scene-builder-CytlYs2A.js";import{a as $t,R as Y}from"./replay-3d-CsZBzCUs.js";import{b as $e}from"./part-select-CylWA6VC.js";import{w as L,W as G}from"./webgl-CWaU-7KI.js";import{R as xe,s as R}from"./memo-CyxK7byc.js";import{b as ke}from"./bubble-chrome-E0fhNrC5.js";import{I as _e}from"./investigate-r5-css-Cqcbw_Eo.js";import{t as x}from"./map-lI3Q6nJC.js";import{p as Me}from"./zones-DZw1eyMW.js";import{s as Se,a as ze}from"./state-facts-zpzKaXH_.js";import{t as i}from"./investigate-CFEtcmcs.js";import{l as Ae}from"./live-CwXAA-nC.js";import{r as Ie}from"./load-state-logic-BQY85pC8.js";import"./sw-logo-art-PLtEZJxU.js";import"./candidates-CGxuB2fK.js";import"./material-resolve-xskI_LDg.js";import"./quality-ladder-o8TrXgkU.js";var De=Object.defineProperty,Ee=Object.getOwnPropertyDescriptor,N=(t,e,a,s)=>{for(var n=s>1?void 0:s?Ee(e,a):e,r=t.length-1,o;r>=0;r--)(o=t[r])&&(n=(s?o(e,a,n):o(n))||n);return s&&n&&De(e,a,n),n};let z=class extends zt{constructor(){super(...arguments),this.lanes=[],this.gaps=[],this.from=0,this.to=1,this.cursor=0,this.limit=null}x(t,e){const a=Math.max(1,this.to-this.from);return(t-this.from)/a*e}onClick(t){const e=t.currentTarget.getBoundingClientRect();if(!e.width)return;let a=this.from+(t.clientX-e.left)/e.width*(this.to-this.from);this.limit!==null&&(a=Math.min(a,this.limit)),this.dispatchEvent(new CustomEvent("seek",{detail:{ms:Math.round(a)},bubbles:!0,composed:!0}))}render(){const s=Math.max(1,this.lanes.length*14-2),n=this.x(this.cursor,1e3),r=this.limit!==null&&this.limit<this.to?Math.max(0,this.x(this.limit,1e3)):null;return l`
      <div class="labels">
        ${this.lanes.map(o=>l`<div class="ln ${o.off?"off":""}" style=${`--c:${o.color}`} data-lane=${o.id} data-off=${o.off?"true":"false"} data-locked=${o.locked?"true":"false"}><i></i>${o.label}</div>`)}
      </div>
      <div class="trk"><svg viewBox="0 0 ${1e3} ${s}" preserveAspectRatio="none" role="img" aria-label=${Lt("שינויים לפי שכבה")} @click=${this.onClick}>
        <defs>
          <pattern id="gap" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="var(--sw-warning)" stroke-width="2.5" opacity="0.6" /></pattern>
          <pattern id="chg" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="4" stroke="var(--sw-text-3)" stroke-width="1.5" opacity="0.55" /></pattern>
        </defs>
        ${this.lanes.map((o,d)=>{const c=d*14,h=o.off?.35:1,p=new Set;for(const u of o.marks)p.add(Math.round(this.x(u,1e3)/2)*2);return E`<g data-lane-track=${o.id} opacity=${h}>
            <rect x="0" y=${c+12/2-1} width=${1e3} height="2" rx="1" fill="var(--sw-surface-3)" />
            ${o.locked?g:o.spans.map(u=>{const b=Math.max(0,this.x(u.from,1e3)),w=Math.min(1e3,this.x(u.to,1e3));return w<=b?g:u.kind==="on"?E`<rect x=${b} y=${c+2} width=${Math.max(1.5,w-b)} height=${8} rx="2" fill=${o.color} opacity="0.85" />`:E`<rect x=${b} y=${c+1} width=${Math.max(1.5,w-b)} height=${10} fill="url(#chg)" />`})}
            ${o.locked?g:[...p].filter(u=>u>=0&&u<=1e3).map(u=>E`<rect x=${u-.6} y=${c} width="1.2" height=${12} fill=${o.color} opacity="0.9" />`)}
          </g>`})}
        ${this.gaps.map(o=>{const d=Math.max(0,this.x(o.from,1e3)),c=Math.min(1e3,this.x(o.to,1e3));return c>d?E`<rect data-gap x=${d} y="0" width=${c-d} height=${s} fill="url(#gap)" stroke="var(--sw-warning)" stroke-width="0.5" />`:g})}
        ${r!==null?E`<rect x=${r} y="0" width=${Math.max(0,1e3-r)} height=${s} fill="var(--sw-surface-3)" opacity="0.7" />`:g}
        ${n>=0&&n<=1e3?E`<line x1=${n} x2=${n} y1="0" y2=${s} stroke="var(--sw-accent)" stroke-width="2" vector-effect="non-scaling-stroke" pointer-events="none" />`:g}
      </svg></div>
    `}};z.styles=St`
    :host {
      display: grid;
      grid-template-columns: var(--sw-lanes-label-w, 92px) minmax(0, 1fr);
      column-gap: 8px;
      direction: ltr;
      user-select: none;
    }
    .labels {
      display: grid;
      grid-auto-rows: var(--sw-lane-h, 12px);
      row-gap: 2px;
    }
    .ln {
      display: flex;
      align-items: center;
      gap: 5px;
      direction: rtl;
      font-size: var(--sw-fs-2xs);
      line-height: 1;
      color: var(--sw-text-3);
      white-space: nowrap;
      overflow: hidden;
    }
    .ln i {
      flex: none;
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--c, var(--sw-accent));
    }
    .ln.off {
      opacity: 0.45;
    }
    .trk {
      position: relative;
      min-inline-size: 0;
    }
    /* absolutely placed: the row height comes from the labels (the lane height token), the bars stretch to it */
    svg {
      position: absolute;
      inset: 0;
      display: block;
      inline-size: 100%;
      block-size: 100%;
      cursor: crosshair;
    }
  `;N([A({attribute:!1})],z.prototype,"lanes",2);N([A({attribute:!1})],z.prototype,"gaps",2);N([A({type:Number})],z.prototype,"from",2);N([A({type:Number})],z.prototype,"to",2);N([A({type:Number})],z.prototype,"cursor",2);N([A({type:Number})],z.prototype,"limit",2);z=N([At("sw-history-lanes")],z);function Oe(t){if(!(t instanceof Dt))return null;const e=t.body;return e&&typeof e.code=="string"?e.code:e&&e.error&&typeof e.error.code=="string"?e.error.code:null}function xt(t){return t instanceof Dt&&t.status===404}function Pe(t,e){return It(`floors/${encodeURIComponent(t)}/history/snapshot?at=${encodeURIComponent(e)}`)}function Le(t,e,a,s){const n=new URLSearchParams({from:e,to:a});return s&&s.length&&n.set("layers",s.join(",")),It(`floors/${encodeURIComponent(t)}/history/range?${n.toString()}`)}const Et=["lights","presence","openings","temperature","devices","alarm"],J=["lights","presence","openings","temperature","devices","alarm","elevators","cameras","events"],Re=["lights","presence","openings","temperature","devices","alarm","elevators"],Z={lights:x("תאורה"),presence:x("נוכחות"),openings:x("דלתות וחלונות"),temperature:x("טמפרטורה"),devices:x("התקנים"),alarm:x("אזעקה"),elevators:x("מעליות"),cameras:x("מצלמות"),events:x("אירועים")},rt={lights:"var(--sw-map-lit)",presence:"var(--sw-map-presence)",openings:"var(--sw-tl-door)",temperature:"var(--sw-map-temp)",devices:"var(--sw-obj-electrical)",alarm:"var(--sw-obj-safety)",elevators:"var(--sw-obj-security)",cameras:"var(--sw-recorded)",events:"var(--sw-tl-motion)"},kt="sw.history.layers";function ot(){const t={};for(const e of J)t[e]=e!=="presence";return t}function Ne(t){const e=ot();if(!t)return e;try{const a=JSON.parse(t);if(!a||typeof a!="object"||Array.isArray(a))return e;for(const s of J){const n=a[s];typeof n=="boolean"&&(e[s]=n)}}catch{}return e}function Te(t){const e={};for(const a of J)e[a]=!!t[a];return JSON.stringify(e)}function Fe(t){switch(t){case"ok":return{text:x("ידוע"),look:"ok"};case"empty":return{text:x("אין בקומה"),look:"unk"};case"not_recorded":return{text:x("לא מוקלט"),look:"unk"};case"gap":return{text:x("פער בהקלטה"),look:"warn"};case"not_permitted":return{text:x("לא מורשה"),look:"lock"};default:return{text:x("לא ידוע"),look:"unk"}}}function Ce(t){return t===1?x("יום אחד"):t===2?x("יומיים"):t>=3&&t<=10?x("{n} ימים",{n:t}):x("{n} יום",{n:t})}function We(t){return typeof t=="number"&&t>0?`· ${Ce(t)}`:""}function dt(t){return(t??[]).map(e=>({from:Date.parse(e.from),to:Date.parse(e.to)})).filter(e=>Number.isFinite(e.from)&&Number.isFinite(e.to)&&e.to>e.from).sort((e,a)=>e.from-a.from)}function Ot(t,e){for(const a of t??[]){const s=Date.parse(a.from),n=Date.parse(a.to);if(e>=s&&e<n)return a}return null}const _t=(t,e,a)=>t.some(s=>s.to>e&&s.from<=a),C=t=>({state:null,known:!1,changedAt:null,changedDuring:!1,reason:t});function He(t,e){let a=0,s=t.length-1,n=-1;for(;a<=s;){const r=a+s>>1;Date.parse(t[r][0])<=e?(n=r,a=r+1):s=r-1}return n}function lt(t,e,a){if(a.gaps.some(u=>e>=u.from&&e<u.to))return C("gap");const s=He(t.points,e),n=s+1<t.points.length||t.bounded_after,r=Math.max(0,a.forwardFillMaxS)*1e3;if(s<0)return t.initial.known?_t(a.gaps,a.from,e)?C("gap"):!n&&e-a.from>r?C("forward_fill_exceeded"):{state:t.initial.state,known:!0,changedAt:null,changedDuring:!1,reason:null}:C("before_history");const[o,d,c]=t.points[s],h=Date.parse(o);if(_t(a.gaps,h,e))return C("gap");if(!n&&e-h>r)return C("forward_fill_exceeded");const p=a.bucketS!==null&&c>1&&e<h+a.bucketS*1e3;return{state:d,known:!0,changedAt:o,changedDuring:p,reason:null}}function Ue(t){const e={},a={},s={};for(const o of Et){const d=t.layers[o];if(d&&(a[o]=d.status,s[o]=d.retention_days,d.status!=="not_permitted"))for(const[c,h]of Object.entries(d.entities??{}))e[c]={state:h.known?h.state:null,known:!!h.known&&h.state!==null,changedAt:h.changed_at,changedDuring:!1,reason:h.known?null:h.reason,layer:o}}const n={},r=t.layers.elevators;if(r&&(a.elevators=r.status,s.elevators=r.retention_days,r.status!=="not_permitted"))for(const[o,d]of Object.entries(r.items??{}))n[o]={name:d.name,state:d.known?d.state:null,known:!!d.known&&d.state!==null};return t.layers.cameras&&(a.cameras=t.layers.cameras.status),t.layers.events&&(a.events=t.layers.events.status,s.events=t.layers.events.retention_days),{entities:e,elevators:n,status:a,retention:s,coverage:t.coverage??null,source:"snapshot"}}function qe(t,e,a){const s={from:Date.parse(t.from),to:Date.parse(t.to),gaps:dt(t.coverage?.gaps),forwardFillMaxS:t.coverage?.forward_fill_max_s??86400,bucketS:t.bucket_s},n=!!Ot(t.coverage?.gaps,e),r={},o={...a?.status??{}},d={...a?.retention??{}};for(const p of Et){const u=t.layers[p];if(u&&(o[p]=u.status==="ok"&&n?"gap":u.status,d[p]=u.retention_days,u.status!=="not_permitted"))for(const[b,w]of Object.entries(u.entities??{}))r[b]={...lt(w,e,s),layer:p}}const c={},h=t.layers.elevators;if(h&&(o.elevators=h.status==="ok"&&n?"gap":h.status,d.elevators=h.retention_days,h.status!=="not_permitted"))for(const[p,u]of Object.entries(h.items??{})){const b=lt(u,e,s);c[p]={name:u.name,state:b.known?b.state:null,known:b.known}}return{entities:r,elevators:c,status:o,retention:d,coverage:t.coverage??null,source:"range"}}function Ke(t){return Vt(t)?"presence":Yt(t)?"openings":Gt(t)?"lights":t.domain==="sensor"&&t.device_class==="temperature"?"temperature":t.domain==="alarm_control_panel"?"alarm":"devices"}function Pt(t,e,a){return!!e[t]&&a[t]!=="not_permitted"}function je(t,e,a){const s={},n={};for(const r of[...a].sort()){const o=t?.entities[r],d=!!o&&o.known&&Pt(o.layer,e,t?.status??{});s[r]=d?o.state:null,n[r]=d?o.changedAt:null}return{states:s,lastChanged:n}}function Be(t,e,a=s=>s??""){const s=t.filter(r=>r.polygon.length>=3);let n=0;for(const r of s){const o=a(r.level_id??null);e.some(d=>d.state!==null&&a(d.level_id??null)===o&&Me({x:d.x,y:d.y},r.polygon))&&n++}return{known:n,total:s.length}}function Ve(t,e){if(e===null)return!1;switch(t){case"lights":case"presence":return e==="on";case"openings":return Zt(e)||e==="unlocked";case"alarm":return e.startsWith("armed")||e==="triggered"||e==="pending"||e==="arming";case"elevators":return e!=="ok";default:return!1}}function Ye(t){const e=[];for(const a of["on","changed"]){const s=t.filter(n=>n.kind===a).sort((n,r)=>n.from-r.from);for(const n of s){const r=e.length&&e[e.length-1].kind===a?e[e.length-1]:null;r&&n.from<=r.to?r.to=Math.max(r.to,n.to):e.push({...n})}}return e}function Ge(t,e,a,s,n){const r=[],o=[],d=new Set([a,s]),c=Math.max(0,n.forwardFillMaxS)*1e3;for(const[p,,u]of e.points){const b=Date.parse(p);if(b>=a&&b<=s&&(d.add(b),u>0&&o.push(b)),b+c>a&&b+c<s&&d.add(b+c),n.bucketS!==null&&u>1){const w=Math.max(a,b),_=Math.min(s,b+n.bucketS*1e3);_>w&&r.push({from:w,to:_,kind:"changed"})}}n.from+c>a&&n.from+c<s&&d.add(n.from+c);for(const p of n.gaps)p.from>a&&p.from<s&&d.add(p.from),p.to>a&&p.to<s&&d.add(p.to);const h=[...d].sort((p,u)=>p-u);for(let p=0;p+1<h.length;p++){const u=h[p],b=h[p+1];if(b<=u)continue;const w=lt(e,u,n);w.known&&Ve(t,w.state)&&r.push({from:u,to:b,kind:"on"})}return{spans:r,marks:o}}function Ze(t,e,a,s,n,r){const o=r[e]==="not_permitted"||!!t&&(e==="elevators"?t.layers.elevators:t.layers[e])?.status==="not_permitted",d={id:e,label:Z[e],color:rt[e],off:!n[e]||o,locked:o,spans:[],marks:[]};if(!t||o)return d;const c={from:Date.parse(t.from),to:Date.parse(t.to),gaps:dt(t.coverage?.gaps),forwardFillMaxS:t.coverage?.forward_fill_max_s??86400,bucketS:t.bucket_s},h=Object.values(e==="elevators"?t.layers.elevators?.items??{}:t.layers[e]?.entities??{}),p=[],u=[];for(const b of h){const w=Ge(e,b,a,s,c);p.push(...w.spans),u.push(...w.marks)}return d.spans=Ye(p),d.marks=[...new Set(u)].sort((b,w)=>b-w),d}function Je(t,e,a){return dt(t).filter(s=>s.to>e&&s.from<a).map(s=>({from:Math.max(e,s.from),to:Math.min(a,s.to)}))}const Mt=[1,10,60,600];function Xe(t,e,a,s){const n=t+Math.max(0,e)*a;return n>=s?{t:s,ended:!0}:{t:n,ended:!1}}var Qe=Object.defineProperty,ts=Object.getOwnPropertyDescriptor,f=(t,e,a,s)=>{for(var n=s>1?void 0:s?ts(e,a):e,r=t.length-1,o;r>=0;r--)(o=t[r])&&(n=(s?o(e,a,n):o(n))||n);return s&&n&&Qe(e,a,n),n};const nt=10,es=[{label:i("יום"),minutes:1440},{label:i("6 שע׳"),minutes:360},{label:i("שעה"),minutes:60},{label:i("10 דק׳"),minutes:10}],ss={ok:i("תקין"),fault:i("תקלה"),fire_service:i("שירות כבאים"),out_of_service:i("מושבת"),unknown:i("לא ידוע")},as=150;function is(t){return t==="person"||t==="vehicle"||t==="motion"||t==="line"||t==="offline"||t==="door"?t:"motion"}let m=class extends zt{constructor(){super(...arguments),this.bubbleSkin=new Rt(this),this.floorId="f0",this.at="",this.camera="",this.minute=615,this.fold=0,this.tz="Asia/Jerusalem",this.date="",this.tree=null,this.bundle=null,this.events=[],this.eventsUnread=null,this.recordings=new Map,this.selectedId=null,this.loading=!1,this.error="",this.frameAt="",this.frameFailed=!1,this.casePick=null,this.geometry=null,this.level=null,this.catalogLookup=null,this.planImage=!0,this.geomSeq=0,this.frameTimer=0,this.view3d=!1,this.default3d=!1,this.threeState="idle",this.threeError="",this.preset3d="iso",this.catalog3d=null,this.real3d=!1,this.materials3d=null,this.bundleSeq=0,this.itemNames=new Map,this.sceneMemo=null,this.scrub=!1,this.switches=ot(),this.snapshot=null,this.snapLoading=!1,this.snapError="",this.range=null,this.rangeNote="",this.mode="snapshot",this.playing=!1,this.speed=1,this.winMinutes=1440,this.winStart=0,this.detailsOpen=!1,this.playMs=0,this.stateMs=0,this.rangeMaxDays=7,this.snapSeq=0,this.rangeSeq=0,this.initReads=new ct,this.dayReads=new ct,this.memo=new xe,this.rangeKey="",this.rangeTimer=0,this.raf=0,this.lastFrame=0,this.lastStateTick=0,this.factsMemo=null,this.replayMemo=null,this.drawnMemo=null,this.roomMemo=null,this.snapReplayMemo=null,this.onKey=t=>{const e=t.composedPath()[0],a=le(e);if(!(this.scrub&&!a&&!t.ctrlKey&&!t.metaKey&&!t.altKey&&this.onScrubKey(t,e))&&t.key==="3"&&!t.ctrlKey&&!t.metaKey&&!t.altKey&&!a){if(t.preventDefault(),t.repeat)return;this.toggle3d()}},this.markersMemo=null,this.lanesMemo=null,this.tick=t=>{if(!this.playing)return;const e=Math.min(250,Math.max(0,t-this.lastFrame));this.lastFrame=t;const a=Xe(this.playMs,e,this.speed,this.winToMs);if(this.playMs=a.t,this.minute=this.minuteOfMs(a.t),this.fold=K(new Date(a.t),this.tz),(a.ended||t-this.lastStateTick>=as)&&(this.stateMs=a.t,this.lastStateTick=t),a.ended){this.stopPlay(!0);return}this.raf=requestAnimationFrame(this.tick)}}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this.onKey),B()&&this.init()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("keydown",this.onKey),this.stopPlay(!1),window.clearTimeout(this.rangeTimer),window.clearTimeout(this.frameTimer)}willUpdate(t){t.has("scrub")&&this.toggleAttribute("data-scrub",this.scrub)}updated(t){B()&&(de(this.default3d,this.view3d,this.hasScene)&&(this.default3d=!1,this.toggle3d()),(t.has("floorId")&&t.get("floorId")!==void 0||t.has("at")&&t.get("at")!==void 0)&&this.init())}async init(){const t=this.initReads.begin();this.loading=!0,this.error="";try{const[e,a]=await Promise.all([Nt(),this.tree?Promise.resolve(this.tree):Tt()]);if(!t())return;this.tz=e["time.zone"]??this.tz,this.tree=a,this.scrub=String(e["history.timescrub"]??"false")==="true";const s=Number(e["history.range_max_days"]??7);if(this.rangeMaxDays=Number.isFinite(s)?Math.max(1,Math.min(30,s)):7,this.scrub&&this.restoreSwitches(),this.stopPlay(!1),this.snapshot=null,this.snapError="",this.range=null,this.rangeKey="",this.rangeNote="",B()&&this.floors.length&&!this.floors.some(o=>o.id===this.floorId)){const o=new URLSearchParams(window.location.hash.split("?")[1]??"").toString();window.location.replace(`#/investigate/floors/${this.floors[0].id}/history${o?`?${o}`:""}`);return}const n=this.at?new Date(this.at):new Date;this.date=F(n,this.tz),this.minute=q(n,this.tz),this.fold=K(n,this.tz);const r=await ft(this.floorId,!1,S(this.instant));if(!t())return;if(this.bundle=r,this.restorePlanImage(),this.level=Jt(e["plan.levels"],this.bundle),this.default3d=ce(e)&&!this.view3d,this.geometry=null,this.bundle.source==="api"&&oe(this.bundle.catalogRevision).then(o=>{const d=he(o);this.catalogLookup=d.catalogLookup,this.catalog3d=d.catalog3d,this.materials3d=d.materials3d,this.itemNames=d.itemNames}).catch(()=>{}),this.updateGeometry(),this.scheduleFrame(),this.scrub&&(this.fitWindow(!0),this.fetchSnapshot(),this.scheduleRange(0)),this.camera){const o=this.bundle.anchors.find(d=>d.resource_type==="camera"&&d.resource_id===this.camera);this.selectedId=o?.id??null,o&&(this.preset3d={camera:`cam:${o.id}`})}await this.loadDay()}catch(e){if(!t())return;this.error=st(e)}finally{t()&&(this.loading=!1)}}setPlanImage(t){this.planImage=t,pe("history",this.floorId,t)}restorePlanImage(){this.planImage=ue("history",this.floorId)}async loadDay(){const t=this.bundle;if(!t)return;const e=t.anchors.filter(o=>o.resource_type==="camera").map(o=>o.resource_id),a=this.dayReads.begin(),[s,n]=await Promise.all([Ie(async()=>(await ee({date:this.date,limit:1e3})).events.filter(o=>o.camera_id&&e.includes(o.camera_id))),Promise.allSettled(e.map(o=>se(o,this.date)))]);if(!a())return;this.events=s.at==="ready"?s.value:[],this.eventsUnread=s.at==="failed"?{error:s.error}:null;const r=new Map;e.forEach((o,d)=>{const c=n[d];r.set(o,c.status==="fulfilled"?c.value:null)}),this.recordings=r}get instant(){return wt(this.date,this.minute,this.tz,this.fold)}segmentsFor(t){const{recordings:e,tz:a}=this,s=this.memo.get("segmentsByCamera",[e,a],()=>new Map);if(s.has(t))return s.get(t)??null;const n=e.get(t),r=n?n.segments.flatMap(o=>vt(new Date(o.start_at),new Date(o.end_at),a).map(([d,c])=>({startMin:d,endMin:c,kind:o.kind==="continuous"?"continuous":"motion"}))):null;return s.set(t,r),r}timelineSegments(t,e=!0){const{recordings:a,tz:s}=this;return this.memo.get("tlSegments",[a,s,t,e],()=>e?t!==null?this.segmentsFor(t)??[]:Array.from(a.keys()).flatMap(n=>this.segmentsFor(n)??[]):[])}timelineEvents(t,e=!0){const{events:a,tz:s}=this;return this.memo.get("tlEvents",[a,s,t,e],()=>e?(t!==null?a.filter(n=>n.camera_id===t):a).map(n=>({minute:q(new Date(n.occurred_at),s),kind:is(n.type),label:`${gt[n.type]??n.type}${n.count>1?` ×${n.count}`:""}`})):[])}camerasOf(t){return this.memo.get("cameras3d",[t],()=>t.anchors.filter(e=>e.resource_type==="camera").map(e=>({id:e.id,label:P(e)})))}anchorPositionsOf(t){return this.memo.get("anchorPositions",[t.anchors],()=>Object.fromEntries(t.anchors.map(e=>[`${e.resource_type}:${e.resource_id}`,{x:e.position.x,y:e.position.y,rotation:e.rotation_degrees}])))}zonesOf(t){return this.memo.get("zones",[t.zones],()=>Xt(t.zones))}coverageAt(t){const e=this.segmentsFor(t);if(!e)return{state:"unknown"};if(yt(this.date,this.minute,this.tz,this.fold)){const s=this.instant.getTime(),n=this.recordings.get(t)?.segments.find(o=>Date.parse(o.start_at)<=s&&s<=Date.parse(o.end_at));if(!n)return{state:"unknown"};const r=vt(new Date(n.start_at),new Date(n.end_at),this.tz);return{state:"historic",segment:{startMin:r[0][0],endMin:r[r.length-1][1],kind:n.kind==="continuous"?"continuous":"motion"}}}const a=e.find(s=>this.minute>=s.startMin&&this.minute<=s.endMin);return a?{state:"historic",segment:a}:{state:"unknown"}}eventsNear(t,e=nt){const a=this.instant.getTime();return this.events.filter(s=>(!t||s.camera_id===t)&&Math.abs(new Date(s.occurred_at).getTime()-a)<=e*60*1e3).sort((s,n)=>Math.abs(new Date(s.occurred_at).getTime()-a)-Math.abs(new Date(n.occurred_at).getTime()-a))}get apiMarkers(){const t=this.bundle;return t?t.anchors.map(e=>{if(e.resource_type==="camera"){const n=this.coverageAt(e.resource_id),r=this.eventsNear(e.resource_id,5).length,o=e.camera?.name??e.label??e.resource_id;return{id:e.id,kind:"camera",label:r?`${o} · ${i("{n} אירועים",{n:r})}`:o,x:e.position.x,y:e.position.y,rotation:e.rotation_degrees,fov:e.field_of_view_degrees??void 0,radius:e.coverage_radius??void 0,polygon:e.coverage_polygon?e.coverage_polygon.map(([d,c])=>({x:d,y:c})):void 0,labelPos:e.label_pos??void 0,level:e.level_id??null,state:n.state}}const a=e.entity?.state_at,s=P(e);return{id:e.id,kind:ie(e.layer_id,e.entity?.domain),label:a?.known&&a.state?`${s} · ${j({...e.entity??{domain:"",unit:null,device_class:null,attributes:{}},state:a.state})}`:s,x:e.position.x,y:e.position.y,state:a?.known?"historic":"unknown"}}):[]}get selectedAnchor(){return this.bundle?.anchors.find(t=>t.id===this.selectedId)??null}get limitMinute(){return this.date===F(new Date,this.tz)?q(new Date,this.tz):1440}setMinute(t,e=this.fold){this.minute=Math.max(0,Math.min(this.limitMinute,t)),this.fold=bt(this.date,this.minute,this.tz,e),this.scrub&&(this.playing&&(this.playMs=this.instant.getTime(),this.stateMs=this.playMs),this.fitWindow(!1)),this.scheduleFrame()}setMs(t){const e=this.minuteOfMs(t);this.setMinute(e,e>0&&e<1440?K(new Date(t),this.tz):0)}stepBy(t){if(!this.date)return this.setMinute(this.minute+t);this.setMs(this.instant.getTime()+t*6e4)}renderFold(){const t=yt(this.date,this.minute,this.tz,this.fold);return t?l`<span class="dst" role="group" data-repeated-hour data-fold-now=${t.fold} aria-label=${i("השעה הזו חוזרת היום (מעבר לשעון חורף)")}>
      <span>${i("השעה חוזרת היום:")}</span>
      ${t.options.map(e=>l`<sw-chip data-fold=${e.fold} ?selected=${t.fold===e.fold} @click=${()=>this.setMinute(this.minute,e.fold)}>${e.fold===0?i("ראשונה"):i("שנייה")} · <span class="ltr">${e.offset}</span></sw-chip>`)}
    </span>`:g}scheduleFrame(){window.clearTimeout(this.frameTimer),this.frameTimer=window.setTimeout(()=>{this.frameAt=S(this.instant),this.frameFailed=!1,this.ensureVersion(),this.scrub&&!this.playing&&this.fetchSnapshot()},600)}async updateGeometry(){const t=this.bundle,e=++this.geomSeq;if(!t||t.source!=="api"||!t.planVersionId){this.geometry=null;return}const a=S(this.instant),s=t.history==="exact"?await ne(t.planVersionId,a):await re(t);e===this.geomSeq&&(this.geometry=s)}async ensureVersion(){const t=this.bundle;if(!t||t.source!=="api"||!t.at)return;const e=S(this.instant);if(e===t.at){this.updateGeometry();return}const a=++this.bundleSeq;try{const s=await ft(this.floorId,!1,e);if(a!==this.bundleSeq||this.bundle!==t)return;const n=t.anchors.map(r=>r.resource_id).sort().join(",");this.bundle=s,s.planVersionId!==t.planVersionId&&(this.geometry=null),this.updateGeometry(),this.selectedId&&!s.anchors.some(r=>r.id===this.selectedId)&&(this.selectedId=null),s.anchors.map(r=>r.resource_id).sort().join(",")!==n&&await this.loadDay()}catch{}}renderEntityStates(t){const e=t.anchors.filter(n=>n.resource_type==="ha_entity");if(!e.length)return l`${i("אין ישויות מוצבות בקומה")}`;const a=e.filter(n=>n.entity?.state_at?.known),s=t.haHistory;return l`${i("{n} מתוך {total} ידועות בזמן זה",{n:a.length,total:e.length})}${s?.from?l` <span class="note">${i("(היסטוריה מקומית מ־")}<span class="ltr">${this.fmtWhen(s.from)}</span>, ${i("{n} ימים)",{n:String(s.retention_days)})}</span>`:l` <span class="note">${i("(אין עדיין היסטוריה מקומית)")}</span>`}
      <div class="evl" style="margin-block-start:4px">${e.slice(0,8).map(n=>{const r=n.entity?.state_at,o=P(n);return l`<div data-history-entity data-known=${r?.known?"true":"false"} data-source=${r?.source??"vms"}><span>${o}${r?.source==="ha_recorder"?l` <span class="note" title=${i("המצב מגיע מהיסטוריית המערכת (מקור משני)")}>· ${i("מקור משני")}</span>`:g}</span><span class="note">${r?.known&&r.state?l`${j({...n.entity??{domain:"",unit:null,device_class:null,attributes:{}},state:r.state})} · ${i("מ־")}<span class="ltr">${r.changed_at?this.fmt(r.changed_at):""}</span>`:l`${i("לא ידוע")}${r?.reason?` · ${r.reason}`:""}${r?.state?l` <span class="ltr">${i("(אחרון: {state})",{state:r.state})}</span>`:""}`}</span></div>`})}</div>`}fmtWhen(t){return Ft(new Date(t),{timeZone:this.tz})}setDate(t){t&&(this.date=t,this.minute=Math.min(this.minute,this.limitMinute),this.fold=bt(t,this.minute,this.tz,this.fold),this.loadDay(),this.scrub&&(this.stopPlay(!1),this.fitWindow(!0),this.scheduleRange(),this.scheduleFrame()))}fmt(t){return ht(new Date(t),{timeZone:this.tz,seconds:!0})}get floors(){return this.tree?.source!=="api"?[]:this.tree.sites.flatMap(t=>(t.buildings??[]).flatMap(e=>(e.floors??[]).map(a=>({id:a.id,name:`${e.name} · ${a.name}`}))))}stateAt(t){return t.entity?.state_at?.known?t.entity.state_at.state:null}get hasScene(){return this.bundle?.source==="api"&&this.geometry!==null}get sceneDescription(){const t=this.bundle,e=this.geometry;if(!this.view3d||!t||t.source!=="api"||!e)return null;const a=this.scrub?this.scrubDrawn:null,s=this.scrub?this.scrubRoomLayer:null,n=[t,e,this.catalog3d,this.level,this.itemNames,this.recordings,this.minute,this.tz,this.real3d,this.materials3d,this.scrub,a,s,this.switches];if(this.sceneMemo&&R(this.sceneMemo.refs,n))return this.sceneMemo.desc;const{entityStates:r,circuitStates:o}=a?{entityStates:a.states,circuitStates:this.scrubCircuits}:$t(t.anchors,t.circuitStates),c=(this.scrub?t.anchors.filter(w=>this.scrubVisible(w)):t.anchors).map(w=>({id:w.id,resource_type:w.resource_type,resource_id:w.resource_id,x:w.position.x,y:w.position.y,rotation:w.rotation_degrees,fov:w.field_of_view_degrees??null,radius:w.coverage_radius??null,polygon:w.coverage_polygon??null,level_id:w.level_id??null,layer_id:w.layer_id,label:P(w),state:a?a.states[w.resource_id]??null:this.stateAt(w),online:w.resource_type==="camera"?this.coverageAt(w.resource_id).state==="historic":null,mount_height_m:w.mount_height_m??null,tilt_deg:w.tilt_deg??null})),h=me(t.zones),p=[JSON.stringify([t.floorId,t.width,t.height,c,r,o,h,Qt(s)]),e,this.catalog3d,this.level,this.itemNames,this.real3d,this.materials3d];if(this.sceneMemo&&R(this.sceneMemo.keys,p))return this.sceneMemo={...this.sceneMemo,refs:n},this.sceneMemo.desc;const u=be({doc:e,width:t.width,height:t.height,anchors:c,entityStates:r,circuitStates:o,catalog:this.catalog3d,zones:h,level:this.level,anchorsEveryLevel:!0,...s?{roomStates:s}:{},...this.real3d?{realistic:!0,materialsCatalog:this.materials3d}:{}}),b=fe(t.anchors,P,e.objects,this.itemNames,t.zones);return this.sceneMemo={refs:n,keys:p,desc:u,labels:b},u}get shows3d(){return this.view3d&&this.threeState==="ready"&&this.sceneDescription!==null}async toggle3d(){if(this.view3d){this.view3d=!1;return}if(!(!L()||!this.hasScene||this.threeState==="loading")){if(this.threeState!=="ready"){this.threeState="loading";const t=await ge();if(t!==null){this.threeState="error",this.threeError=t;return}this.threeState="ready"}this.view3d=!0}}onPartSelect(t){const{id:e,kind:a}=t.detail;if(!e){this.selectedId=null;return}const s=a?$e({id:e,kind:a},this.geometry,this.bundle?.anchors??[]):null;!s||!("anchor"in s)||(this.selectedId=s.anchor,this.frameFailed=!1)}renderPanel(t){return l`<div class="panel">${this.panelCards(t)}</div>`}panelCards(t,e){const a=this.selectedAnchor,s=a?.resource_type==="camera"?a:null,n=s?this.coverageAt(s.resource_id):null,r=s?this.recordings.get(s.resource_id):void 0,o=e?.eventsOff?[]:this.eventsNear(void 0,nt),d=S(this.instant);return l`
      <sw-card heading=${i("בנקודת הזמן שנבחרה")} subheading=${i("זמן ונתונים מאותו רגע")} data-history-panel>
        <dl>
          <dt>${i("זמן")}</dt><dd><span class="ltr" data-history-time>${this.date} ${O(this.minute)}</span> <span class="note">${this.tz}</span></dd>
          <dt>${i("מצלמה נבחרת")}</dt><dd data-history-camera>${s?s.camera?.name??s.resource_id:i("לחץ על מצלמה במפה")}</dd>
          ${s?l`<dt>${i("הקלטה")}</dt><dd>${r===void 0?i("טוען…"):r===null?i("לא ניתן לבדוק מול המקליט"):n?.segment?l`${i("יש הקלטה")} · ${it(n.segment.startMin)}–${it(n.segment.endMin)} · ${n.segment.kind==="continuous"?i("רציף"):i("תנועה")}`:i("אין הקלטה בזמן זה (פער)")}</dd>
                <dt>${i("אירועים ±5 דק׳")}</dt><dd>${this.eventsUnread?"-":this.eventsNear(s.resource_id,5).length}</dd>`:g}
          <dt>${i("התקנים")}</dt><dd data-history-entities>${e?e.entities:this.renderEntityStates(t)}</dd>
          ${e?e.rows:g}
          ${s&&this.frameAt?l`<dt>${i("פריים")}</dt><dd><div class="frame" data-history-frame>${this.frameFailed?l`<span>${i("אין פריים בהקלטה בזמן זה")}</span>`:l`<img src=${ae(s.resource_id,this.frameAt)} alt=${i("פריים מההקלטה בזמן שנבחר")} @error=${()=>this.frameFailed=!0} />`}</div></dd>`:g}
          <dt>${i("גרסת תוכנית")}</dt><dd data-history-plan-version data-history-mode=${t.history??"live"}>${t.history==="exact"&&t.planPublishedAt?l`${i("בתוקף באותו זמן · פורסמה")} <span class="ltr">${this.fmtWhen(t.planPublishedAt)}</span>${t.planArchivedAt?l` · ${i("הוחלפה")} <span class="ltr">${this.fmtWhen(t.planArchivedAt)}</span>`:""}`:t.historyFrom?l`${i("המפה הנוכחית · היסטוריית המפה מתחילה")} <span class="ltr">${this.fmtWhen(t.historyFrom)}</span>`:i("המפה הנוכחית")}</dd>
        </dl>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-block-start:10px">
          ${s&&V(ut)?l`<sw-button variant="primary" size="sm" icon="history" @click=${()=>T("/investigate/playback",{camera:s.resource_id,t:d})}>${i("נגן מכאן")}</sw-button>`:g}
          ${e?e.actions:g}
          ${Ct()?l`<sw-button size="sm" icon="case" data-add-to-case ?disabled=${!s} title=${s?i("קטע של המצלמה הנבחרת סביב הזמן שנבחר (15 שניות לפני, 45 אחרי)"):i("בחר מצלמה במפה")} @click=${()=>{s&&(this.casePick={kind:"clip",camera_id:s.resource_id,...qt(this.instant)})}}>${i("הוסף לתיק")}</sw-button>`:g}
        </div>
      </sw-card>
      <sw-case-picker .item=${this.casePick} subheading=${s?`${s.camera?.name??s.resource_id} · ${this.date} ${O(this.minute)}`:""} @close=${()=>this.casePick=null}></sw-case-picker>
      <sw-card heading=${i("אירועים סביב הזמן")} subheading=${`${i("±{n} דקות",{n:nt})} · ${i("מצלמות הקומה")}`}>
        ${o.length?l`<div class="evl" data-history-events>${o.slice(0,8).map(c=>l`<a data-content class=${s&&c.camera_id===s.resource_id?"hit":""} href=${`#/investigate/events/${c.id}`}><span>${gt[c.type]??c.type} · ${c.camera_name??c.channel??""}<div class="s">${c.confidence==="inferred"?i("נגזר מהקלטה"):i("התראה מהמקליט")}${c.acked_at?` · ${i("טופל")}`:""}</div></span><span class="ltr">${this.fmt(c.occurred_at)}</span></a>`)}</div>`:this.eventsUnread&&!e?.eventsOff?Ut({heading:i("האירועים לא נטענו"),error:this.eventsUnread.error,retry:()=>this.loadDay()}):l`<div class="note">${e?.eventsOff??i("אין אירועים בחלון הזה.")}</div>`}
      </sw-card>`}renderApi(){const t=this.bundle;if(this.error&&!t)return l`<div class="head lead-head"><h1>${i("מפה היסטורית")}</h1></div><sw-state-panel state="error" hint=${this.error}></sw-state-panel>`;if(!t)return l`<div class="head lead-head"><h1>${i("מפה היסטורית")}</h1></div><sw-state-panel state="loading"></sw-state-panel>`;const e=this.selectedAnchor,a=e?.resource_type==="camera"?e.resource_id:null,s=this.timelineSegments(a),n=this.timelineEvents(a);return l`
      <div class="head lead-head">
        <div><h1>${i("המפה בזמן שנבחר")} · ${t.floorName}</h1><div class="sub">${t.buildingName} · <span class="ltr">${this.date} ${O(this.minute)}</span> · ${this.tz}</div></div>
        <span class="grow"></span>
        ${this.floors.length>1?l`<sw-field><select aria-label=${i("קומה")} @change=${r=>T(`/investigate/floors/${r.target.value}`,{t:this.instant.toISOString()})}>${this.floors.map(r=>l`<option value=${r.id} ?selected=${r.id===this.floorId}>${at(r.name)}</option>`)}</select></sw-field>`:g}
        ${t.imageUrl?l`<sw-button icon="map" aria-pressed=${this.planImage} data-plan-background title=${this.planImage?i("הסתר את תמונת התוכנית"):i("הצג את תמונת התוכנית")} @click=${()=>this.setPlanImage(!this.planImage)}>${i("תמונת התוכנית")}</sw-button>`:g}
        <sw-button icon="cube" aria-pressed=${this.view3d} data-view-3d ?disabled=${!this.view3d&&(!L()||!this.hasScene||this.threeState==="loading")}
          title=${L()?this.hasScene?i("מקש 3"):i("אין מבנה מפורסם בזמן הזה"):G} @click=${()=>this.toggle3d()}>${this.view3d?"2D":"3D"}</sw-button>
        ${L()?g:l`<span class="note" data-3d-unavailable>${G}</span>`}
        ${V("#/explore/floors/f0")?l`<sw-button icon="live" data-back-live @click=${()=>T(`/explore/floors/${t.floorId}`)}>${i("חזרה למצב חי")}</sw-button>`:g}
      </div>
      <div class="bar"><sw-icon name="clock" size=${14}></sw-icon><span>${i("מצב חקירה היסטורי — פעולות פיזיות אינן זמינות. מצב ללא היסטוריה מוצג כלא ידוע, לא כערך החי האחרון.")}</span>${this.loading?l`<span class="note">${i("טוען הקלטות ואירועים…")}</span>`:g}</div>
      <div class="layout">
        <div class="stage">
          <div class="chip"><sw-icon name="building" size=${14}></sw-icon>${t.floorName}</div>
          <div class="hist">${i("מצב היסטורי")} · <span class="ltr">${O(this.minute)}</span></div>
          ${this.shows3d&&this.sceneDescription?l`<sw-plan-3d data-history-3d .description=${this.sceneDescription} .selectedId=${this.selectedId} .preset=${this.preset3d} .frameKey=${t.floorId} .labels=${this.sceneMemo?.labels??{}}
                .cameras=${this.camerasOf(t)} exportName=${`plan-3d-${t.floorName}-${this.date}`}
                .sunAt=${this.instant.getTime()} .walkable=${Y.walkable} .stillsAvailable=${Y.stillsAvailable}
                @realistic-change=${r=>{this.real3d!==r.detail.on&&(this.real3d=r.detail.on)}}
                @part-select=${r=>this.onPartSelect(r)}></sw-plan-3d>`:g}
          <sw-plan-canvas style=${this.shows3d?"display:none":""} alwaysLabel .planWidth=${t.width} .planHeight=${t.height} .plan=${t.planSvg} .imageUrl=${t.imageUrl} .hideImage=${!this.planImage} .markers=${this.apiMarkers} .selectedId=${this.selectedId} .zones=${this.zonesOf(t)} .geometry=${this.geometry} .structureLevel=${this.level} .catalog=${this.catalogLookup} .anchorPositions=${this.anchorPositionsOf(t)} .entityStates=${Object.fromEntries(t.anchors.filter(r=>r.resource_type==="ha_entity").map(r=>[r.resource_id,this.stateAt(r)]))} dimEntities
            @marker-select=${r=>{this.selectedId=r.detail.id,this.frameFailed=!1}}></sw-plan-canvas>
          ${this.threeState==="loading"?l`<div class="hist below" data-3d-loading>${i("טוען תלת-ממד…")}</div>`:g}
          ${this.threeState==="error"?l`<div class="hist below" data-3d-load-error>${i("תלת-ממד לא נטען: {error}",{error:this.threeError})}</div>`:g}
          ${this.shows3d?g:l`<div class="legend"><span>${i("כחול = יש הקלטה בזמן זה")}</span><span>${i("מקווקו = אין הקלטה / לא ידוע")}</span><span>${i("התקנים = מצב מההיסטוריה המקומית או לא ידוע")}</span></div>`}
        </div>
        ${this.renderPanel(t)}
      </div>
      <div class="tl">
        <div class="tlbar">
          <sw-badge kind="historic"></sw-badge>
          <span class="time">${this.date} ${O(this.minute)}</span>
          <sw-chip @click=${()=>this.stepBy(-60)}>${i("-1 שעה")}</sw-chip><sw-chip @click=${()=>this.stepBy(-5)}>${i("-5 דק׳")}</sw-chip><sw-chip @click=${()=>this.stepBy(5)}>${i("+5 דק׳")}</sw-chip><sw-chip @click=${()=>this.stepBy(60)}>${i("+1 שעה")}</sw-chip>
          ${this.renderFold()}
          <span class="grow"></span>
          <sw-field><input type="date" lang=${pt()} .value=${this.date} max=${F(new Date,this.tz)} data-ltr aria-label=${i("תאריך")} @change=${r=>this.setDate(r.target.value)} /></sw-field>
          <span class="note">${e?.resource_type==="camera"?i("ציר הזמן: {name}",{name:e.camera?.name??""}):i("ציר הזמן: כל מצלמות הקומה")}</span>
        </div>
        <sw-timeline .segments=${s} .events=${n} .cursor=${this.minute} .limit=${this.limitMinute} .follow=${!1} precision="estimated" @seek=${r=>this.setMinute(r.detail.minute)} @scrub=${r=>this.setMinute(r.detail.minute)}></sw-timeline>
      </div>
    `}restoreSwitches(){try{this.switches=Ne(localStorage.getItem(kt))}catch{this.switches=ot()}}toggleLayer(t){this.switches={...this.switches,[t]:!this.switches[t]};try{localStorage.setItem(kt,Te(this.switches))}catch{}}featureOff(){this.stopPlay(!1),this.scrub=!1,this.snapshot=null,this.range=null,this.rangeKey=""}async fetchSnapshot(){const t=this.bundle;if(!this.scrub||!t||t.source!=="api")return;const e=S(this.instant);if(this.snapshot&&Date.parse(this.snapshot.at)===Date.parse(e))return;const a=++this.snapSeq,s=this.floorId;this.snapLoading=!0;try{const n=await Pe(s,e);if(a!==this.snapSeq||s!==this.floorId)return;this.snapshot=n,this.snapError="";const r=Number(n.settings?.range_max_days);Number.isFinite(r)&&r>=1&&(this.rangeMaxDays=Math.min(30,r))}catch(n){if(a!==this.snapSeq)return;if(xt(n)){this.featureOff();return}this.snapError=st(n)}finally{a===this.snapSeq&&(this.snapLoading=!1)}}msAt(t){return wt(this.date,t,this.tz).getTime()}minuteOfMs(t){return t>=this.msAt(1440)?1440:t<=this.msAt(0)?0:Math.max(0,Math.min(1440,q(new Date(t),this.tz)+(t%1e3+1e3)%1e3/6e4))}get winFromMs(){return this.msAt(this.winStart)}get winToMs(){return Math.min(this.msAt(this.winStart+this.winMinutes),this.msAt(this.limitMinute))}fitWindow(t){const e=this.winMinutes;if(!t&&this.minute>=this.winStart&&this.minute<=this.winStart+e)return;const a=e>=1440?0:Math.max(0,Math.min(1440-e,this.minute-e/2));(a!==this.winStart||t)&&(this.winStart=a,this.scheduleRange())}setWindow(t){this.winMinutes=t,this.winStart=t>=1440?0:Math.max(0,Math.min(1440-t,this.minute-t/2)),this.scheduleRange()}onTimelineWindow(t){const e=t.target;this.winMinutes=e.windowMinutes,this.winStart=e.start,this.scheduleRange()}scheduleRange(t=300){window.clearTimeout(this.rangeTimer),this.rangeTimer=window.setTimeout(()=>void this.fetchRange(),t)}async fetchRange(){const t=this.bundle;if(!this.scrub||!t||t.source!=="api")return;const e=this.winFromMs,a=Math.min(this.winToMs,e+this.rangeMaxDays*864e5);if(!(a>e)){this.range=null,this.rangeKey="";return}const s=`${this.floorId}|${e}|${a}`;if(s===this.rangeKey)return;const n=++this.rangeSeq,r=this.floorId;try{const o=await Le(r,S(e),S(a),Re);if(n!==this.rangeSeq||r!==this.floorId)return;this.range=o,this.rangeKey=s,this.rangeNote=""}catch(o){if(n!==this.rangeSeq)return;if(xt(o)){this.featureOff();return}const d=Oe(o);this.range=null,this.rangeKey="",this.rangeNote=d==="range_too_large"?i("יותר מדי שינויים בחלון - בחרו חלון קצר יותר"):d==="range_too_long"?i("החלון ארוך מהמותר - בחרו חלון קצר יותר"):i("פסי השכבות לא נטענו: {error}",{error:st(o)})}}get replayMs(){return this.playing?this.stateMs:this.instant.getTime()}get snapReplay(){const t=this.snapshot;return t?(this.snapReplayMemo?.snap!==t&&(this.snapReplayMemo={snap:t,value:Ue(t)}),this.snapReplayMemo.value):null}get replay(){const t=this.replayMs,e=[this.snapshot,this.range,t,this.playing];if(this.replayMemo&&R(this.replayMemo.refs,e))return this.replayMemo.value;let a=null;const s=this.snapshot;return!this.playing&&s&&Math.abs(Date.parse(s.at)-t)<1e3?a=this.snapReplay:this.range&&t>=Date.parse(this.range.from)&&t<=Date.parse(this.range.to)&&(a=qe(this.range,t,this.snapReplay)),this.replayMemo={refs:e,value:a},a}get layerStatus(){return this.replay?.status??this.snapReplay?.status??{}}layerOfAnchor(t){const e=t.resource_id;return this.replay?.entities[e]?.layer??this.snapReplay?.entities[e]?.layer??Ke({id:e,domain:t.entity?.domain??e.split(".")[0]??"",device_class:t.entity?.device_class??null,layer_id:t.layer_id})}scrubVisible(t){return t.resource_type==="camera"?this.switches.cameras:!!this.switches[this.layerOfAnchor(t)]}get scrubDrawn(){const t=this.bundle,e=this.replay,a=[t,e,this.switches];if(this.drawnMemo&&R(this.drawnMemo.refs,a))return this.drawnMemo.value;const s=(t?.anchors??[]).filter(r=>r.resource_type==="ha_entity").map(r=>r.resource_id),n=je(e,this.switches,s);return this.drawnMemo={refs:a,value:n},n}get scrubCircuits(){const t=this.bundle,e=this.replay,a=()=>Object.fromEntries(Object.keys(t?.circuitStates??{}).sort().map(s=>[s,null]));return!t||!e||this.playing||!t.at||Math.abs(Date.parse(t.at)-this.replayMs)>=1e3||!Pt("lights",this.switches,e.status)?a():$t(t.anchors,t.circuitStates).circuitStates}factsFor(t,e){const a=this.factsMemo;if(a&&a.geometry===t&&a.w===e.width&&a.h===e.height&&a.catalog===this.catalogLookup)return a.facts;const s=Se(t,e.width,e.height,this.catalogLookup);return this.factsMemo={geometry:t,w:e.width,h:e.height,catalog:this.catalogLookup,facts:s},s}get scrubRoomLayer(){const t=this.bundle,e=this.geometry;if(!t||t.source!=="api")return null;const a=this.scrubDrawn,s=this.scrubCircuits,n=[t,e,this.catalogLookup,a,JSON.stringify(s),this.replayMs];if(this.roomMemo&&R(this.roomMemo.refs,n))return this.roomMemo.value;const r=e?this.factsFor(e,t):null;let o=null;if(t.zones.length||r?.openings.length){const d=ze(t.anchors,a.states,{lastChanged:a.lastChanged,withAttributes:!1}),c=we(r,s,a.states),h=ve(t.zones),p=this.levelFallback;o=te({rooms:h,entities:d,openings:r?.openings??[],lamps:c,size:[t.width,t.height],scaleMPerPx:t.scaleMPerPx,now:this.replayMs,fade:"off",levelOf:u=>u??p})}return this.roomMemo={refs:n,value:o},o}get levelFallback(){return ye(this.geometry,this.bundle)}get scrubMarkers(){const t=this.bundle;if(!t)return[];const e=this.scrubDrawn,a=this.layerStatus,s=[t,e,this.switches,this.recordings,this.events,Math.floor(this.minute),this.date],n=String(a.cameras??"");if(this.markersMemo&&this.markersMemo.key===n&&R(this.markersMemo.refs,s))return this.markersMemo.value;const r=a.cameras==="not_permitted",o=new Map(t.anchors.map(c=>[c.id,c])),d=[];for(const c of this.apiMarkers){const h=o.get(c.id);if(!h||!this.scrubVisible(h))continue;if(h.resource_type==="camera"){d.push(r?{...c,label:h.camera?.name??h.label??h.resource_id,state:"unknown"}:c);continue}const p=e.states[h.resource_id]??null,u=P(h);d.push({...c,label:p!==null?`${u} · ${j({...h.entity??{domain:"",unit:null,device_class:null,attributes:{}},state:p})}`:u,state:p!==null?"historic":"unknown"})}return this.markersMemo={refs:s,key:n,value:d},d}scrubLanes(t,e){const a=this.layerStatus,s=JSON.stringify([t,e,a]),n=[this.range,this.switches,this.events];if(this.lanesMemo&&this.lanesMemo.key===s&&R(this.lanesMemo.refs,n))return this.lanesMemo.value;const o=["lights","openings","presence","alarm","elevators"].map(c=>Ze(this.range,c,t,e,this.switches,a)),d=a.events==="not_permitted";return o.push({id:"events",label:Z.events,color:rt.events,off:!this.switches.events||d,locked:d,spans:[],marks:d?[]:this.events.map(c=>Date.parse(c.occurred_at)).filter(c=>c>=t&&c<=e).sort((c,h)=>c-h)}),this.lanesMemo={key:s,refs:n,value:o},o}startPlay(){if(this.playing)return;this.mode="play";const t=this.winToMs;let e=this.instant.getTime();(e>=t-1e3||e<this.winFromMs)&&(e=this.winFromMs),t>e&&(this.playing=!0,this.playMs=e,this.stateMs=e,this.minute=this.minuteOfMs(e),this.fold=K(new Date(e),this.tz),this.lastFrame=performance.now(),this.lastStateTick=this.lastFrame,this.raf=requestAnimationFrame(this.tick))}stopPlay(t){this.raf&&cancelAnimationFrame(this.raf),this.raf=0,this.playing&&(this.playing=!1,this.stateMs=this.playMs,t&&this.scheduleFrame())}togglePlay(){this.playing?this.stopPlay(!0):this.startPlay()}setMode(t){t==="snapshot"&&this.stopPlay(!0),this.mode=t}onScrubKey(t,e){if(t.key===" "||t.code==="Space")return e instanceof HTMLElement&&(e.tagName==="BUTTON"||e.tagName==="A"||e.getAttribute("role")==="switch")?!1:(t.preventDefault(),t.repeat||this.togglePlay(),!0);if(t.key==="ArrowLeft"||t.key==="ArrowRight"){t.preventDefault();const a=t.shiftKey?10:this.winMinutes<=10?1/6:1;return this.stepBy(t.key==="ArrowRight"?a:-a),!0}return!1}goTo(t){this.stopPlay(!1);const e=new Date(t),a=F(e,this.tz),s=a!==this.date;this.date=a,this.minute=Math.min(this.limitMinute,q(e,this.tz)),this.fold=K(e,this.tz),s&&this.loadDay(),this.fitWindow(!0),this.scheduleFrame()}fmtHm(t){return ht(new Date(t),{timeZone:this.tz})}renderLayers(t,e){const a=(this.bundle?.anchors??[]).filter(n=>n.resource_type==="camera").map(n=>n.resource_id),s=a.filter(n=>this.coverageAt(n).state==="historic").length;return l`<div class="lcard" data-history-layers>
      <div class="lhd"><h2>${i("שכבות")}</h2><span class="grow"></span>${this.range?.bucket_s?l`<span class="note">${i("דגימה כל {n} דק׳",{n:Math.max(1,Math.round(this.range.bucket_s/60))})}</span>`:g}</div>
      <div class="layers" role="group" aria-label=${i("שכבות")}>
        ${J.map(n=>{const r=t[n],o=r==="not_permitted",d=!!this.switches[n]&&!o,c=Fe(r);let h=c.text;r?n==="elevators"&&r==="ok"?h=i("מצב בלבד"):n==="cameras"&&r==="ok"&&(h=i("{n} מ־{total}",{n:s,total:a.length})):h=this.snapLoading?"…":i("לא ידוע");const p=n==="cameras"?i("· לפי המקליט"):We(e[n]);return l`<div class="lyr" data-layer=${n} data-off=${d?"false":"true"} data-status=${r??""}>
            <sw-toggle .checked=${Ae(d)} label=${Z[n]} labelHidden ?disabled=${o} @change=${Wt(d,()=>this.toggleLayer(n))}></sw-toggle>
            <span class="nm"><i style=${`background:${rt[n]}`}></i>${Z[n]}${p?l` <span class="cov">${p}</span>`:g}</span>
            <span class="st" data-look=${r?c.look:"unk"}>${o?l`<sw-icon name="lock" size=${13}></sw-icon>`:g}${h}</span>
          </div>`})}
      </div>
    </div>`}reasonText(t){switch(t){case"gap":return i("פער בהקלטה");case"forward_fill_exceeded":return i("אין שינוי מוקלט קרוב");case"before_history":return i("לפני תחילת ההיסטוריה");default:return t??""}}scrubPanelParts(t,e,a){const s=this.scrubDrawn,n=t.anchors.filter($=>$.resource_type==="ha_entity"),r=n.filter($=>s.states[$.resource_id]!==null&&s.states[$.resource_id]!==void 0),o=e?.coverage??this.snapshot?.coverage??null,d=n.length?l`${i("{n} מתוך {total} ידועות בזמן זה",{n:r.length,total:n.length})}${o?.from?l` <span class="note">${i("(היסטוריה מקומית מ־")}<span class="ltr">${this.fmtWhen(o.from)}</span>)</span>`:l` <span class="note">${i("(אין עדיין היסטוריה מקומית)")}</span>`}
        <div class="evl" style="margin-block-start:4px">${n.filter($=>this.scrubVisible($)).slice(0,8).map($=>{const k=this.layerOfAnchor($),tt=a[k]==="not_permitted",U=s.states[$.resource_id]??null,v=e?.entities[$.resource_id],et=P($);return l`<div data-history-entity data-known=${U!==null?"true":"false"} data-layer=${k}><span>${et}</span><span class="note">${tt?i("לא מורשה"):U!==null?l`${j({...$.entity??{domain:"",unit:null,device_class:null,attributes:{}},state:U})}${v?.changedAt?l` · ${i("מ־")}<span class="ltr">${this.fmt(v.changedAt)}</span>`:""}${v?.changedDuring?` · ${i("השתנה בתוך הדגימה")}`:""}`:l`${i("לא ידוע")}${v?.reason?` · ${this.reasonText(v.reason)}`:""}`}</span></div>`})}</div>`:l`${i("אין ישויות מוצבות בקומה")}`,c=Be(t.zones,n.map($=>({x:$.position.x,y:$.position.y,level_id:$.level_id??null,state:s.states[$.resource_id]??null})),$=>$??this.levelFallback),p=Object.entries(e?.entities??{}).filter(([,$])=>$.layer==="alarm").find(([,$])=>$.known&&$.state!==null),u=a.alarm==="not_permitted"?l`<sw-icon name="lock" size=${12}></sw-icon> ${i("לא מורשה")}`:this.switches.alarm?a.alarm==="empty"?i("אין לוח אזעקה בקומה"):p?l`${j({domain:"alarm_control_panel",unit:null,device_class:null,attributes:{},state:p[1].state})}${p[1].changedAt?l` · ${i("מ־")}<span class="ltr">${this.fmt(p[1].changedAt)}</span>`:""}`:i("לא ידוע"):i("השכבה כבויה"),b=Object.entries(e?.elevators??{}),w=a.elevators!==void 0&&a.elevators!=="empty",_=a.elevators==="not_permitted"?l`<sw-icon name="lock" size=${12}></sw-icon> ${i("לא מורשה")}`:this.switches.elevators?l`<div class="elev">${b.length?b.map(([$,k])=>l`<sw-chip data-elevator=${$}>${k.name} · ${k.known&&k.state?ss[k.state]??k.state:i("לא ידוע")}</sw-chip>`):l`<span>${i("לא ידוע")}</span>`}</div><div class="note">${i("מיקום התא לא מוקלט")}</div>`:i("השכבה כבויה"),D=l`
      <dt>${i("חדרים")}</dt><dd data-history-rooms>${c.total?i("{n} מתוך {total} ידועים",{n:c.known,total:c.total}):i("אין חדרים מסומנים בקומה")}</dd>
      <dt>${i("אזעקה")}</dt><dd data-history-alarm>${u}</dd>
      ${w?l`<dt>${i("מעליות")}</dt><dd data-history-elevators>${_}</dd>`:g}`,W=a.cameras==="not_permitted",H=this.snapshot?.layers.cameras?.camera_ids,I=W||!this.switches.cameras?[]:H&&H.length?H:t.anchors.filter($=>$.resource_type==="camera").map($=>$.resource_id),X=S(this.instant),M=V(ut)?l`<sw-button size="sm" icon="camera" data-history-all-cameras ?disabled=${!I.length} title=${I.length>4?i("ארבע המצלמות הראשונות של הקומה"):i("כל מצלמות הקומה מהזמן שנבחר")}
      @click=${()=>{I.length&&T("/investigate/playback",{camera:I[0],t:X,...I.length>1?{extra:I.slice(1,4).join(",")}:{}})}}>${i("כל מצלמות הקומה מכאן")}</sw-button>`:g,Q=a.events==="not_permitted"?i("לא מורשה"):this.switches.events?null:i("השכבה כבויה");return{entities:d,rows:D,actions:M,eventsOff:Q}}renderScrub(){const t=this.bundle;if(this.error&&!t)return l`<div class="head lead-head"><h1>${i("מפה היסטורית")}</h1></div><sw-state-panel state="error" hint=${this.error}></sw-state-panel>`;if(!t)return l`<div class="head lead-head"><h1>${i("מפה היסטורית")}</h1></div><sw-state-panel state="loading"></sw-state-panel>`;const e=this.selectedAnchor,a=this.replay,s=this.layerStatus,n=a?.retention??this.snapReplay?.retention??{},r=a?.coverage??this.snapshot?.coverage??this.range?.coverage??null,o=this.replayMs,d=r?Ot(r.gaps,o):null,c=this.switches.cameras&&s.cameras!=="not_permitted",h=this.switches.events&&s.events!=="not_permitted",p=e?.resource_type==="camera"?e.resource_id:null,u=this.timelineSegments(p,c),b=this.timelineEvents(p,h),w=`${this.date} ${O(this.minute)}`,_=this.winFromMs,D=this.msAt(this.winStart+this.winMinutes),W=this.msAt(this.limitMinute),H=this.playing?this.playMs:this.instant.getTime(),I=this.scrubLanes(_,D),X=Je(this.range?.coverage?.gaps??r?.gaps,_,D),M=r?.from?Date.parse(r.from):null,Q=!!r&&(M===null||o<M),$=this.scrubRoomLayer,k=this.scrubDrawn,tt=r?.from?F(new Date(r.from),this.tz):void 0,U=this.scrubPanelParts(t,a,s);return l`
      <div class="head lead-head">
        <div><h1>${i("המפה בזמן שנבחר")} · ${t.floorName}</h1><div class="sub">${t.buildingName} · <span class="ltr">${w}</span> · ${this.tz}</div></div>
        <span class="grow"></span>
        <div class="acts-h">
          ${this.floors.length>1?l`<sw-field><select aria-label=${i("קומה")} @change=${v=>T(`/investigate/floors/${v.target.value}`,{t:this.instant.toISOString()})}>${this.floors.map(v=>l`<option value=${v.id} ?selected=${v.id===this.floorId}>${at(v.name)}</option>`)}</select></sw-field>`:g}
          ${t.imageUrl?l`<sw-button icon="map" aria-pressed=${this.planImage} data-plan-background title=${this.planImage?i("הסתר את תמונת התוכנית"):i("הצג את תמונת התוכנית")} @click=${()=>this.setPlanImage(!this.planImage)}><span class="lbl">${i("תמונת התוכנית")}</span></sw-button>`:g}
          <sw-button icon="cube" aria-pressed=${this.view3d} data-view-3d ?disabled=${!this.view3d&&(!L()||!this.hasScene||this.threeState==="loading")}
            title=${L()?this.hasScene?i("מקש 3"):i("אין מבנה מפורסם בזמן הזה"):G} @click=${()=>this.toggle3d()}>${this.view3d?"2D":"3D"}</sw-button>
          ${L()?g:l`<span class="note" data-3d-unavailable>${G}</span>`}
          ${V("#/explore/floors/f0")?l`<sw-button icon="live" data-back-live title=${i("חזרה למצב חי")} @click=${()=>T(`/explore/floors/${t.floorId}`)}><span class="lbl">${i("חזרה למצב חי")}</span></sw-button>`:g}
          <sw-button class="details-btn" icon="inbox" data-history-details title=${i("פרטים")} aria-expanded=${this.detailsOpen?"true":"false"} @click=${()=>this.detailsOpen=!this.detailsOpen}>${i("פרטים")}</sw-button>
        </div>
      </div>
      <div class="bar">
        <sw-icon name="clock" size=${14}></sw-icon>
        <span>${i("מצב חקירה היסטורי — פעולות פיזיות אינן זמינות. מצב ללא היסטוריה מוצג כלא ידוע, לא כערך החי האחרון.")}</span>
        <span class="grow"></span>
        ${this.rangeNote?l`<span class="pill warn" data-history-range-note>${this.rangeNote}</span>`:g}
        ${this.mode==="play"?l`<span class="pill" data-history-mode="play">${i("ניגון")} · <span class="ltr">${this.fmtHm(_)}–${this.fmtHm(Math.min(D,W))}</span>${this.range?.bucket_s?` · ${i("דגימה כל {n} דק׳",{n:Math.max(1,Math.round(this.range.bucket_s/60))})}`:""}</span>`:l`<span class="pill" data-history-mode="snapshot">${i("רגע אחד")}</span>`}
      </div>
      <div class="layout ts">
        <div class="stage">
          <div class="chip"><sw-icon name="building" size=${14}></sw-icon>${t.floorName}</div>
          <div class="hist ${d?"gap":""}" data-history-tag>${i("מצב היסטורי")} · <span class="ltr">${O(this.minute)}</span></div>
          ${this.shows3d&&this.sceneDescription?l`<sw-plan-3d data-history-3d .description=${this.sceneDescription} .selectedId=${this.selectedId} .preset=${this.preset3d} .frameKey=${t.floorId} .labels=${this.sceneMemo?.labels??{}}
                .cameras=${this.camerasOf(t)} exportName=${`plan-3d-${t.floorName}-${this.date}`}
                .sunAt=${o} .walkable=${Y.walkable} .stillsAvailable=${Y.stillsAvailable}
                @realistic-change=${v=>{this.real3d!==v.detail.on&&(this.real3d=v.detail.on)}}
                @part-select=${v=>this.onPartSelect(v)}></sw-plan-3d>`:g}
          <sw-plan-canvas style=${this.shows3d?"display:none":""} alwaysLabel .planWidth=${t.width} .planHeight=${t.height} .plan=${t.planSvg} .imageUrl=${t.imageUrl} .hideImage=${!this.planImage} .markers=${this.scrubMarkers} .selectedId=${this.selectedId} .zones=${this.zonesOf(t)} .geometry=${this.geometry} .structureLevel=${this.level} .catalog=${this.catalogLookup} .anchorPositions=${this.anchorPositionsOf(t)} .entityStates=${k.states} .roomStates=${$} dimEntities
            @marker-select=${v=>{this.selectedId=v.detail.id,this.frameFailed=!1}}></sw-plan-canvas>
          ${this.threeState==="loading"?l`<div class="hist below" data-3d-loading>${i("טוען תלת-ממד…")}</div>`:g}
          ${this.threeState==="error"?l`<div class="hist below" data-3d-load-error>${i("תלת-ממד לא נטען: {error}",{error:this.threeError})}</div>`:g}
          ${this.shows3d?g:l`<div class="legend"><span>${i("כחול = יש הקלטה")}</span><span>${i("מקווקו = לא ידוע / לא מוקלט")}</span><span>${i("צהוב = מואר")}</span><span>${i("כחול בהיר = נוכחות")}</span></div>`}
          ${d?l`<div class="gapbar" data-history-gap role="status"><sw-icon name="warning" size=${14}></sw-icon><span>${i("פער בהקלטה")} <span class="ltr">${this.fmtHm(Date.parse(d.from))}–${this.fmtHm(Date.parse(d.to))}</span> — ${i("המערכת לא הייתה מחוברת. מצבי ההתקנים לא ידועים, המצלמות לפי המקליט.")}</span></div>`:g}
          ${this.snapLoading&&!a&&!this.snapError?l`<div class="cover" data-history-loading><sw-state-panel state="loading" heading=${i("טוען את מצב הקומה…")} hint=${i("היסטוריה מקומית, הקלטות ואירועים.")}></sw-state-panel></div>`:g}
          ${this.snapError&&!a?l`<div class="cover" data-history-error><sw-state-panel state="error" heading=${i("לא ניתן לטעון את המצב ההיסטורי")} hint=${i("המפה הנוכחית מוצגת ללא מצבים. נסו שוב.")} actionLabel=${i("ניסיון חוזר")} @action=${()=>{this.snapshot=null,this.fetchSnapshot()}}></sw-state-panel></div>`:g}
          ${Q&&!this.snapLoading&&!this.playing?l`<div class="cover" data-history-none><sw-state-panel icon="history" state="empty" heading=${i("אין עדיין היסטוריה לקומה הזאת")} hint=${M!==null?i("ההיסטוריה המקומית מתחילה {time}. לפני כן מוצגת התוכנית בלבד, ההקלטות לפי המקליט.",{time:this.fmtWhen(r.from)}):i("לפני תחילת ההיסטוריה המקומית מוצגת התוכנית בלבד, ההקלטות לפי המקליט.")}
                actionLabel=${M!==null&&M>o?i("לרגע הראשון המוקלט"):""} @action=${()=>{M!==null&&this.goTo(M)}}></sw-state-panel></div>`:g}
        </div>
        <div class="panel">
          ${this.renderLayers(s,n)}
          <div class="details ${this.detailsOpen?"open":""}" data-history-details-sheet>
            <div class="sheet-hd"><span>${i("פרטים")}</span><span class="grow"></span><sw-button size="sm" @click=${()=>this.detailsOpen=!1}>${i("סגירה")}</sw-button></div>
            ${this.panelCards(t,U)}
          </div>
        </div>
      </div>
      <div class="tlx" data-history-timeline>
        <div class="tlrow">
          <sw-badge kind="historic"></sw-badge>
          <span class="time" data-history-time-bar>${w}</span>
          <sw-segmented label=${i("אופן")} value=${this.mode} @change=${v=>this.setMode(v.detail.value==="play"?"play":"snapshot")}
            .options=${[{value:"snapshot",label:i("רגע אחד"),attrs:{"data-mode":"snapshot"}},{value:"play",label:i("ניגון תקופה"),attrs:{"data-mode":"play"}}]}></sw-segmented>
          ${this.mode==="play"?l`<button type="button" class="play" data-play aria-label=${this.playing?i("השהיה"):i("ניגון")} aria-pressed=${this.playing?"true":"false"} @click=${()=>this.togglePlay()}><sw-icon name=${this.playing?"pause":"play"} size=${18}></sw-icon></button>
              <sw-segmented class="speed" label=${i("מהירות")} value=${String(this.speed)} @change=${v=>this.speed=Mt.find(et=>String(et)===v.detail.value)??this.speed}
                .options=${Mt.map(v=>({value:String(v),label:`×${v}`,attrs:{"data-speed":String(v)}}))}></sw-segmented>`:g}
          <sw-chip data-step="-60" @click=${()=>this.stepBy(-60)}>${i("-1 שעה")}</sw-chip><sw-chip data-step="-5" @click=${()=>this.stepBy(-5)}>${i("-5 דק׳")}</sw-chip><sw-chip data-step="5" @click=${()=>this.stepBy(5)}>${i("+5 דק׳")}</sw-chip><sw-chip data-step="60" @click=${()=>this.stepBy(60)}>${i("+1 שעה")}</sw-chip>
          ${this.renderFold()}
          <span class="grow"></span>
          <sw-segmented class="win" label=${i("חלון")} value=${String(this.winMinutes)} @change=${v=>this.setWindow(Number(v.detail.value))}
            .options=${es.map(v=>({value:String(v.minutes),label:v.label,attrs:{"data-window":String(v.minutes)}}))}></sw-segmented>
          <span class="dateq"><sw-field><input type="date" lang=${pt()} .value=${this.date} min=${tt??""} max=${F(new Date,this.tz)} data-ltr aria-label=${i("תאריך")} @change=${v=>this.setDate(v.target.value)} /></sw-field></span>
          ${this.mode==="play"?l`<span class="note keys"><span class="kbd">${i("רווח")}</span> ${i("ניגון")} · <span class="kbd">←</span><span class="kbd">→</span> ${i("צעד")}</span>`:g}
        </div>
        <div class="track">
          <sw-history-lanes .lanes=${I} .gaps=${X} .from=${_} .to=${D} .cursor=${H} .limit=${W<D?W:null} @seek=${v=>this.setMs(v.detail.ms)}></sw-history-lanes>
          <div class="tlwrap">
            <sw-timeline compact .segments=${u} .events=${b} .cursor=${this.minute} .limit=${this.limitMinute} .follow=${!1} .windowMinutes=${this.winMinutes} .viewStart=${this.winStart} precision="estimated"
              @seek=${v=>this.setMinute(v.detail.minute)} @scrub=${v=>this.setMinute(v.detail.minute)} @window-change=${v=>this.onTimelineWindow(v)}></sw-timeline>
          </div>
        </div>
      </div>
    `}get demoMarkers(){const t=s=>s==="cam-3"||this.minute>=190&&this.minute<=205?"unknown":"historic",e=Kt.filter(s=>s.floorId===this.floorId).map(s=>({id:s.id,kind:"camera",label:s.name,x:s.x,y:s.y,rotation:s.rotation,fov:s.fov,state:s.state==="forbidden"?"forbidden":t(s.id)})),a=jt.filter(s=>s.floorId===this.floorId).map((s,n)=>({id:s.id,kind:s.domain,label:s.name,x:s.x,y:s.y,state:n%2?"unknown":"historic"}));return[...e,...a]}renderDemo(){const t=mt.find(e=>e.id===this.floorId)??mt[0];return l`
      <div class="head lead-head">
        <div><h1>${i("מפה היסטורית")} · ${at(t.name)}</h1><div class="sub">${i("מצב המפה בזמן נבחר · פעולות פיזיות כבויות בחקירה · נתוני הדגמה")}</div></div>
        <span class="grow"></span>
        <a href="#/explore/floors/${t.id}"><sw-button icon="live">${i("חזרה ל־Live")}</sw-button></a>
      </div>
      <div class="bar">
        <sw-badge kind="historic"></sw-badge>
        <span class="time">2026-09-14 ${it(this.minute)}</span>
        <input type="range" min="0" max="1439" .value=${String(this.minute)} @input=${e=>this.minute=Number(e.target.value)} aria-label=${i("זמן")} />
        <sw-chip @click=${()=>this.minute=Math.max(0,this.minute-60)}>${i("-1 שעה")}</sw-chip><sw-chip @click=${()=>this.minute=Math.min(1439,this.minute+60)}>${i("+1 שעה")}</sw-chip>
        <span class="grow"></span>
        <span style="font-size:var(--sw-fs-xs);color:var(--sw-text-2)">${i("גרסת מפה 3 (תקפה מ־01.09)")}</span>
      </div>
      <div class="stage alone">
        <sw-plan-canvas .planWidth=${t.planWidth} .planHeight=${t.planHeight} .plan=${Bt(t.id)} .markers=${this.demoMarkers}></sw-plan-canvas>
        <div class="legend"><span>${i("כחול = יש הקלטה בזמן זה")}</span><span>${i("מקווקו = לא ידוע / פער")}</span><span>${i("ישות: מצב ידוע אחרון")}</span></div>
      </div>
    `}render(){return B()?this.scrub?this.renderScrub():this.renderApi():this.renderDemo()}};m.styles=[Ht,St`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 14px 24px 12px;
    }
    /* the header dropdown's lead reserve (styles/lead-reserve.ts) is ADDED to the row's own 24 px start padding, never in its place */
    .head.lead-head {
      padding-inline-start: calc(24px + var(--sw-lead-reserve, 0px));
    }
    h1 {
      margin: 0;
    }
    .sub {
      font-size: var(--sw-fs-sm);
      margin-block-start: 2px;
    }
    .grow {
      flex: 1;
    }
    /* R5 assembly (owner decision 2026-10-28, option a): the time bar is the MAPS look - these are the pre-R5 base rules, and the
       R5-MAPS-297 block further down turns them into the recorded-tone status field with the 26 px recorded-tone time */
    .bar {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: 0 24px 10px;
      background: var(--sw-recorded-soft);
      border: 1px solid color-mix(in srgb, var(--sw-recorded) 35%, transparent);
      font-size: var(--sw-fs-sm);
      flex-wrap: wrap;
    }
    .time {
      direction: ltr;
    }
    input[type='range'] {
      inline-size: 260px;
      direction: ltr;
      accent-color: var(--sw-accent);
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 320px;
      gap: 14px;
      margin: 0 24px 12px;
      align-items: start;
    }
    .stage {
      position: relative;
      block-size: 540px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface);
      overflow: hidden;
    }
    .stage.alone {
      block-size: auto;
      min-block-size: 480px;
      flex: 1;
      margin: 0 24px 24px;
    }
    .stage sw-plan-canvas {
      block-size: 100%;
    }
    .legend {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 12px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      gap: 12px;
      /* the HUD panels over the plan are opaque (owner 2026-10-13, styles/menu-surface.ts): the legend was a white 92 % pill with the dark scheme's light ink on it */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-pill);
      padding: 3px 10px;
      font-size: var(--sw-fs-xs);
    }
    .chip {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 12px;
      z-index: var(--sw-z-map-ui);
      border-radius: var(--sw-r-md);
      padding: 5px 10px;
      display: inline-flex;
      gap: 6px;
      align-items: center;
    }
    .hist {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 12px;
      z-index: var(--sw-z-map-ui);
      /* the "historical state" tag: the opaque surface with a purple hairline and the body ink (purple text on a fixed lavender fill read at 2.4:1 in the dark scheme) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-purple);
      color: var(--sw-text);
      border-radius: var(--sw-r-md);
      padding: 3px 9px; /* 4 / 10 minus the hairline: the tag keeps its size */
      font-size: var(--sw-fs-xs);
    }
    .hist.below {
      inset-block-start: 44px;
    }
    .panel {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 6px 12px;
      margin: 0;
      font-size: var(--sw-fs-sm);
      align-items: center;
    }
    dt {
      font-size: var(--sw-fs-xs);
    }
    dd {
      margin: 0;
      font-size: var(--sw-fs-md);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .evl {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .evl a {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: 8px;
      min-block-size: 42px;
      padding: 7px 12px;
      border-radius: var(--sw-r-sm);
      text-decoration: none;
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .evl .s {
      font-size: var(--sw-fs-xs);
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
      font-family: var(--sw-font-mono);
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .frame {
      margin-block-start: 8px;
      border-radius: var(--sw-r-sm);
      overflow: hidden;
      background: var(--sw-surface-3);
      aspect-ratio: 16 / 9;
      display: grid;
      place-items: center;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .frame img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
      display: block;
    }
    .tl {
      margin: 0 24px 24px;
    }
    .tl sw-field {
      inline-size: 160px;
    }
    .tlbar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    @media (max-width: 900px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
    /* R5-MAPS-297 (impeccable bolder, HOMEFABLE pattern): a 26/700 title; the time bar is the status field of the screen (the recorded
       tone with its own hairline from the token - the fixed #cddcff was a light line on the dark scheme) and the chosen time its display
       digit (20/700, tabular, interface face); the plan is the hero (shadow 2); the event rows are wells and the one at the chosen time a
       filled accent field; press feedback on the rows; hover only with a fine pointer. */
    h1 {
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.02em;
    }
    .sub {
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
    .bar {
      padding: 12px 16px;
      border-color: var(--sw-recorded);
      box-shadow: var(--sw-shadow-2);
      font-weight: var(--sw-fw-medium);
      border-radius: var(--sw-r-lg);
    }
    .time {
      font-family: inherit;
      font-size: var(--sw-fs-3xl); /* loop 2: the chosen time is the display digit of this screen */
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
      line-height: 1.1;
      color: var(--sw-recorded-text);
    }
    .stage {
      box-shadow: var(--sw-shadow-2);
      --sw-map-bg: var(--sw-surface-3); /* loop 2: the ground a tone step down, the plan floats */
      border-color: transparent;
    }
    .chip {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      background: var(--sw-menu-surface); /* a HUD panel keeps the opaque menu surface (unit-menu-lint): weight from the accent edge + ink */
      border: 2px solid var(--sw-accent);
      color: var(--sw-accent-text);
      box-shadow: var(--sw-shadow-2);
    }
    .chip sw-icon {
      color: inherit;
    }
    .hist {
      background: color-mix(in srgb, var(--sw-purple) 14%, var(--sw-menu-surface));
      font-weight: var(--sw-fw-bold);
    }
    .legend {
      color: var(--sw-text);
      font-weight: var(--sw-fw-medium);
    }
    dd {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    dt {
      color: var(--sw-text-2);
    }
    .evl a {
      background: var(--sw-surface-2);
      border-color: transparent;
      transition: background var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .evl a:active {
      transform: scale(var(--sw-press-scale));
    }
    .evl a.hit {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      font-weight: var(--sw-fw-semibold);
    }
    .evl .s {
      color: var(--sw-text-2);
    }
    .tlbar {
      font-weight: var(--sw-fw-medium);
    }
    /* PLAYBACK-DST-2580: the two occurrences of the repeated autumn hour */
    .dst {
      display: inline-flex;
      align-items: center;
      gap: calc(var(--sw-s-1) * 1.5); /* RELEASE-2580-TRAIN: 6 px on the scale (design ratchet) */
      flex-wrap: wrap;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
    }
    @media (max-width: 767px) {
      .head,
      .bar,
      .tl {
        margin-inline: 12px;
        padding-inline: 12px;
      }
      .head,
      .head.lead-head {
        padding-inline: 0;
      }
      .layout {
        margin-inline: 0;
      }
      .stage {
        border-radius: 0;
      }
      .legend {
        display: none;
      }
    }

    /* ===== CR-TIMESCRUB101 (owner layout rule 2026-10-24): the screen is a fixed-height column and NEVER scrolls - compact
       head, one-line status bar, the plan + panel area takes all the height left (the plan fills it), the timeline bar is
       pinned to the bottom; only the side panel scrolls, inside itself ===== */
    :host([data-scrub]) {
      block-size: 100%;
      min-block-size: 0;
      overflow: hidden;
    }
    :host([data-scrub]) .head {
      flex: none;
      gap: 8px 10px;
      padding-block: 8px 6px;
    }
    :host([data-scrub]) h1 {
      font-size: var(--sw-fs-xl);
      line-height: 1.25;
    }
    :host([data-scrub]) .sub {
      font-size: var(--sw-fs-xs);
      margin-block-start: 0;
    }
    .acts-h {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    .details-btn,
    .sheet-hd {
      display: none;
    }
    :host([data-scrub]) .bar {
      flex: none;
      flex-wrap: nowrap;
      padding-block: 5px;
      margin-block-end: 8px;
      min-block-size: 34px;
      box-sizing: border-box;
    }
    :host([data-scrub]) .bar > span:not(.pill) {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      flex: none;
      border-radius: var(--sw-r-pill);
      padding: 2px 9px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      white-space: nowrap;
      background: var(--sw-surface);
      color: var(--sw-recorded-text);
      border: 1px solid color-mix(in srgb, var(--sw-recorded) 35%, transparent);
    }
    .pill.warn {
      color: var(--sw-warning-text);
      background: var(--sw-warning-soft);
      border-color: color-mix(in srgb, var(--sw-warning) 45%, transparent);
    }
    .layout.ts {
      grid-template-rows: minmax(0, 1fr);
      gap: 12px;
      margin-block-end: 10px;
      align-items: stretch;
      flex: 1;
      min-block-size: 0;
      position: relative;
    }
    .layout.ts .stage {
      block-size: auto;
      min-block-size: 0;
    }
    .hist.gap {
      border-color: var(--sw-warning);
    }
    .layout.ts .panel {
      gap: 10px;
      min-block-size: 0;
      overflow-y: auto;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      padding-inline-end: 2px;
    }
    .details {
      display: contents;
    }
    .cover {
      position: absolute;
      inset: 0;
      z-index: var(--sw-z-map-ui);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
      /* no scrim: the plan stays readable around the (opaque) state panel */
    }
    .cover sw-state-panel {
      max-inline-size: 420px;
      background: var(--sw-surface-solid, var(--sw-surface));
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2);
    }
    .gapbar {
      position: absolute;
      inset-inline: 12px;
      inset-block-end: 48px;
      z-index: var(--sw-z-map-ui);
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      /* a HUD panel over the plan: the opaque surface with the warning hairline (styles/menu-surface.ts) */
      background: var(--sw-menu-surface);
      border: 1px solid var(--sw-warning);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .lcard {
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      padding: 12px 14px;
      box-shadow: var(--sw-shadow-1);
      min-inline-size: 0;
    }
    .lhd {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-block-end: 8px;
    }
    .lhd h2 {
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .lhd .grow {
      flex: 1;
    }
    .layers {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .lyr {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 8px;
      padding: 5px 6px;
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
      min-block-size: 34px;
      box-sizing: border-box;
    }
    /* R5-INVESTIGATE-297 loop 2: hover only under a fine pointer */
    @media (hover: hover) and (pointer: fine) {
      .lyr:hover {
        background: var(--sw-hover-wash);
      }
    }
    .lyr .nm {
      display: flex;
      align-items: center;
      gap: 7px;
      min-inline-size: 0;
    }
    .lyr .nm i {
      inline-size: 9px;
      block-size: 9px;
      border-radius: 50%;
      background: var(--c, var(--sw-accent));
      flex: none;
    }
    .lyr .cov {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      white-space: nowrap;
    }
    .lyr[data-off='true'] .nm {
      color: var(--sw-text-3);
    }
    .lyr .st {
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .st[data-look='ok'] {
      color: var(--sw-success-text);
    }
    .st[data-look='unk'] {
      color: var(--sw-unknown-text);
    }
    .st[data-look='warn'] {
      color: var(--sw-warning-text);
    }
    .st[data-look='lock'] {
      color: var(--sw-forbidden-text);
    }
    .elev {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .acts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-block-start: 10px;
    }
    /* the timeline bar pinned to the bottom (never scrolled to; sticky is belt-and-braces) */
    .tlx {
      flex: none;
      position: sticky;
      inset-block-end: 0;
      z-index: var(--sw-z-map-ui);
      padding: 6px 24px 10px;
      background: var(--sw-bg);
      border-block-start: 1px solid var(--sw-border);
    }
    .tlrow {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: nowrap;
      overflow: hidden;
      margin-block-end: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      min-block-size: 36px;
    }
    .tlrow > * {
      flex: none;
    }
    .tlrow .grow {
      flex: 1;
    }
    .tlrow .time {
      font-size: var(--sw-fs-md);
    }
    .tlrow sw-field {
      inline-size: 150px;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the timeline row's compact keys (mode, speed, window) through the sw-segmented knobs - 24 px keys,
       the extra-small label, the neutral ink on the chosen key */
    .tlrow sw-segmented {
      --sw-seg-h: 24px;
      --sw-seg-key-pad: 10px;
      --sw-seg-fs: var(--sw-fs-xs);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-semibold);
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: calc(var(--sw-r-sm) - 2px);
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface-solid, var(--sw-surface)));
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-text));
      --sw-seg-wrap: nowrap;
    }
    .play {
      display: inline-grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      border: 0;
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      cursor: pointer;
      box-shadow: var(--sw-shadow-primary, none);
      font: inherit;
    }
    @media (hover: hover) and (pointer: fine) {
      .play:hover {
        background: var(--sw-accent-hover, var(--sw-accent));
      }
    }
    .play:active {
      transform: scale(var(--sw-press-scale));
    }
    .kbd {
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-2xs);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-2xs, 4px);
      padding: 0 4px;
      color: var(--sw-text-3);
    }
    .track {
      position: relative;
      direction: ltr;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-1);
      padding: 6px 10px 2px;
      --sw-lanes-label-w: 92px;
    }
    .track .tlwrap {
      /* CR-FE-NITS-2442 (06:RTL-1): logical. .track is direction: ltr in every language (time runs left to right), so the start edge is the left one */
      margin-inline-start: calc(var(--sw-lanes-label-w) + 8px);
      margin-block-start: 4px;
    }
    .track .rangenote {
      direction: rtl;
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
      padding-block-end: 2px;
    }
    /* tablet: the two columns stay (the panel narrows and scrolls) so nothing drops below the timeline; one control row
       stays one row - the hour steps, the date and the key hints leave it */
    @media (max-width: 1023px) {
      :host([data-scrub]) .head,
      :host([data-scrub]) .bar,
      .layout.ts {
        margin-inline: 16px;
      }
      :host([data-scrub]) .head,
      :host([data-scrub]) .head.lead-head {
        padding-inline: 0 0;
        padding-inline-start: var(--sw-lead-reserve, 0px);
      }
      .layout.ts {
        grid-template-columns: minmax(0, 1fr) 272px;
        gap: 10px;
      }
      .tlx {
        padding-inline: 16px;
      }
      .tlrow .keys,
      .tlrow .dateq,
      .tlrow [data-step='-60'],
      .tlrow [data-step='60'] {
        display: none;
      }
    }
    /* phone: the layer chips row above the plan, the plan fills the height between them and the pinned timeline, the
       detail cards open as a sheet over the plan ("פרטים") */
    @media (max-width: 767px) {
      :host([data-scrub]) .head,
      :host([data-scrub]) .head.lead-head {
        margin-inline: 0;
        padding: 6px 12px 4px;
        padding-inline-start: calc(12px + var(--sw-lead-reserve, 0px));
        flex-wrap: nowrap;
        gap: 8px;
      }
      :host([data-scrub]) h1 {
        font-size: var(--sw-fs-md);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      :host([data-scrub]) .head > div:first-child {
        min-inline-size: 0;
      }
      :host([data-scrub]) .sub {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .acts-h {
        flex: none;
        gap: 4px;
      }
      .acts-h sw-field,
      .acts-h .note,
      .acts-h .lbl {
        display: none;
      }
      .details-btn {
        display: inline-flex;
      }
      :host([data-scrub]) .bar {
        display: none;
      }
      .layout.ts {
        margin: 0;
        gap: 0;
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
      }
      .layout.ts .stage {
        order: 2;
        border-radius: 0;
        border-inline: 0;
      }
      .layout.ts .panel {
        order: 1;
        overflow: visible;
        padding: 0 12px 6px;
        gap: 0;
      }
      .layers {
        flex-direction: row;
        overflow-x: auto;
        scrollbar-width: none;
        gap: 6px;
        padding-block-end: 2px;
      }
      .lcard {
        padding: 0;
        border: 0;
        background: transparent;
        box-shadow: none;
      }
      .lcard .lhd {
        display: none;
      }
      .lyr {
        grid-template-columns: auto auto;
        flex: none;
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-pill);
        padding: 3px 10px 3px 6px;
        background: var(--sw-surface);
      }
      .lyr .cov,
      .lyr .st {
        display: none;
      }
      .details {
        display: none;
        position: absolute;
        inset: 0;
        z-index: 8;
        background: var(--sw-bg);
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 10px 12px 12px;
        flex-direction: column;
        gap: 10px;
      }
      .details.open {
        display: flex;
      }
      .sheet-hd {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .sheet-hd .grow {
        flex: 1;
      }
      .gapbar {
        inset-block-end: 10px;
      }
      .tlx {
        padding: 6px 12px 8px;
      }
      .tlrow {
        gap: 6px;
        min-block-size: 40px;
        margin-block-end: 4px;
      }
      .tlrow .win,
      .tlrow .speed {
        display: none;
      }
      .tlrow .time {
        font-size: var(--sw-fs-sm);
      }
      .track {
        --sw-lanes-label-w: 58px;
        --sw-lane-h: 8px;
        --sw-tl-h: 44px;
        padding: 4px 8px 0;
      }
    }
  `,ke,_e];f([A()],m.prototype,"floorId",2);f([A()],m.prototype,"at",2);f([A()],m.prototype,"camera",2);f([y()],m.prototype,"minute",2);f([y()],m.prototype,"fold",2);f([y()],m.prototype,"tz",2);f([y()],m.prototype,"date",2);f([y()],m.prototype,"tree",2);f([y()],m.prototype,"bundle",2);f([y()],m.prototype,"events",2);f([y()],m.prototype,"eventsUnread",2);f([y()],m.prototype,"recordings",2);f([y()],m.prototype,"selectedId",2);f([y()],m.prototype,"loading",2);f([y()],m.prototype,"error",2);f([y()],m.prototype,"frameAt",2);f([y()],m.prototype,"frameFailed",2);f([y()],m.prototype,"casePick",2);f([y()],m.prototype,"geometry",2);f([y()],m.prototype,"level",2);f([y()],m.prototype,"catalogLookup",2);f([y()],m.prototype,"planImage",2);f([y()],m.prototype,"view3d",2);f([y()],m.prototype,"threeState",2);f([y()],m.prototype,"threeError",2);f([y()],m.prototype,"preset3d",2);f([y()],m.prototype,"catalog3d",2);f([y()],m.prototype,"real3d",2);f([y()],m.prototype,"scrub",2);f([y()],m.prototype,"switches",2);f([y()],m.prototype,"snapshot",2);f([y()],m.prototype,"snapLoading",2);f([y()],m.prototype,"snapError",2);f([y()],m.prototype,"range",2);f([y()],m.prototype,"rangeNote",2);f([y()],m.prototype,"mode",2);f([y()],m.prototype,"playing",2);f([y()],m.prototype,"speed",2);f([y()],m.prototype,"winMinutes",2);f([y()],m.prototype,"winStart",2);f([y()],m.prototype,"detailsOpen",2);f([y()],m.prototype,"playMs",2);f([y()],m.prototype,"stateMs",2);m=f([At("investigate-history-map")],m);export{m as InvestigateHistoryMap};
