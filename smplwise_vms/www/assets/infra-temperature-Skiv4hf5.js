import{sb as Ht,sc as vt,u as J,g as Wt,sd as U,A as c,as as D,b as o,bI as gt,dQ as et,n as K,E as z,o as u,a as V,se as he,z as S,sf as ue,ap as E,q as Q,sg as me,ed as we,sh as kt,si as jt,gG as ht,sj as _t,sk as fe,sl as mt,sm as wt,sn as ve,so as ge,sp as be,sq as zt,sr as $e,dY as nt,ss as xe,st as ut,su as ye,sv as ke,sw as _e,et as tt,sx as ze,sy as Se,sz as Bt,sA as Me,sB as Oe,sC as Ce,sD as Ee,el as St,aU as Mt,sE as De,sF as Ot,sG as Re,sH as Le,sI as Fe,sJ as Ie,K as Te,hy as Pe,sK as Ae,ju as qe,hz as Ne,sL as He,b9 as We,ba as je}from"./index-Ih1h_j1B.js";import"./sw-pager-BJVGqZNw.js";import{t as s,a as dt,T as Be}from"./temperature-Dp_NuD0i.js";import{t as X}from"./styles-ok9AoUuI.js";import{c as bt}from"./confirm-dialog-CuKPXjhP.js";import{listUsers as Ue,listGroups as Ge}from"./access-UhPtRYe-.js";import"./sw-table-szAMcF_s.js";import{b as Ye}from"./bubble-chrome-EeThUulV.js";import{L as Ke}from"./long-lists-DCapLV02.js";import{T as Ve}from"./toast-controller-BPX0Tkjm.js";import"./sw-logo-art-PLtEZJxU.js";const $t=6e4,Ut={ok:"check",warning:"warning",alarm:"bell",offline:"offline",off:"power",unknown:"help"},Ct={off:"hmOff",heat:"hmHeat",cool:"hmCool",heat_cool:"hmHeatCool",auto:"hmAuto",dry:"hmDry",fan_only:"hmFan"},Et={cooling:"haCooling",heating:"haHeating",idle:"haIdle",off:"haOff",drying:"haDrying",fan:"haFan",preheating:"haHeating",defrosting:"haDefrosting"};function Gt(t,e){const a=e?Et[e]?s(Et[e]):e:"",r=t?Ct[t]?s(Ct[t]):t:"";return t==="off"?r:a&&r?`${r} · ${a}`:a||r}const Dt={fridge:"kindFridge",freezer:"kindFreezer",coldroom:"kindColdroom",pharma:"kindPharma",server:"kindServer",room:"kindRoom"};function xt(t){return`⁦${t}⁩`}function G(t){return xt(g(t))}function g(t){return t==null?"—":`${U(t).replace(/\.0$/,"")}°`}function k(t){const e=Math.max(0,Math.round(t));return e<60?s("durMin",{n:e}):e<1440?e%60?s("durHourMin",{h:Math.floor(e/60),m:e%60}):s("durHour",{h:Math.floor(e/60)}):s("durDays",{n:Math.floor(e/1440)})}function Qe(t,e){if(!t)return"";const a=Math.max(0,Math.round((e-Date.parse(t))/1e3));return a<10?s("now"):a<60?s("agoSec",{n:a}):a<3600?s("agoMin",{n:Math.round(a/60)}):a<86400?s("agoHour",{n:Math.round(a/3600)}):s("agoDay",{n:Math.round(a/86400)})}function st(t,e){return t?Math.max(0,(e-Date.parse(t))/$t):0}function C(t,e=J()){return Wt(new Date(t))}function Rt(t){const e=(t%1440+1440)%1440;return`${String(Math.floor(e/60)).padStart(2,"0")}:${String(e%60).padStart(2,"0")}`}function Xe(t){return`${Rt(t.start_min)}–${Rt(t.start_min+t.minutes)}`}function Je(t,e){const a=Gt(t.hvac_mode,t.hvac_action);if(a&&e.push({tone:t.hvac_mode==="off"?"mut":t.hvac_action==="heating"?"warn":"acc",icon:t.hvac_mode==="off"?"power":t.hvac_action==="heating"?"flame":"snow",text:a,id:"hvac"}),t.setpoint!==null&&t.hvac_mode!=="off"){const r=t.hvac_mode==="heat_cool"&&t.setpoint_low!==null&&t.setpoint_high!==null?xt(`${g(t.setpoint_low)}–${g(t.setpoint_high)}`):G(t.setpoint);e.push({tone:"mut",icon:"target",text:s("setpointChip",{v:r}),id:"setpoint"})}}function Ze(t,e,a){return e||t.open===null?{tone:"off",icon:"door",text:s("doorUnknown"),id:"door"}:t.open?{tone:"doorOpen",icon:"doorOpen",text:s("doorOpenFor",{d:k(st(t.since,a))}),id:"door"}:{tone:"door",icon:"door",text:s("doorClosedFor",{d:k(st(t.since,a))}),id:"door"}}function ts(t,e,a){if(t.kind==="door"&&t.severity==="alarm")a.push({tone:"err",icon:"doorOpen",text:s("doorAlarm",{d:k(st(t.started_at,e)),x:t.threshold??""}),id:`ev-${t.id}`});else if(t.kind==="high"||t.kind==="low"){const r=s(t.kind==="high"?"aboveFor":"belowFor",{v:G(t.value),t:G(t.threshold),d:k(st(t.started_at,e))}),i=t.severity==="warning"&&t.alarm_at?Math.ceil((Date.parse(t.alarm_at)-e)/$t):null;a.push({tone:t.severity==="alarm"?"err":"warn",icon:t.kind==="high"?"arrowUp":"snow",text:i!==null&&i>0?`${r} · ${s("alarmIn",{m:i})}`:r,id:`ev-${t.id}`})}else t.kind==="offline"&&a.push({tone:"off",icon:"offline",text:s("noReport",{d:k(st(t.started_at,e))}),id:`ev-${t.id}`});t.ack_at&&t.ack_by_name&&(t.severity==="alarm"||t.severity==="warning")&&a.push({tone:"ok",icon:"check",text:s("ackedBy",{name:t.ack_by_name}),id:`ack-${t.id}`})}function es(t,e){return!t.stale&&t.defrost.in_window?{tone:"acc",icon:"snow",text:s("inDefrost"),id:"defrost"}:!t.stale&&t.defrost.next_at&&t.status!=="offline"?{tone:"acc",icon:"snow",text:s("nextDefrost",{t:C(Date.parse(t.defrost.next_at),e)}),id:"defrost"}:!t.stale&&t.defrost.mode==="learn"&&t.defrost.state==="learning"?{tone:"mut",icon:"snow",text:s("learning"),id:"defrost"}:null}function Yt(t,e,a=J()){const r=[],i=t.stale;t.hvac&&Je(t.hvac,r),t.door&&r.push(Ze(t.door,i,e));for(const l of t.events)ts(l,e,r);!i&&t.prediction&&r.push({tone:"warn",icon:t.prediction.side==="high"?"arrowUp":"snow",text:s("predictChip",{t:G(t.prediction.threshold),m:t.prediction.eta_min}),id:"predict"}),t.maintenance&&r.push({tone:"acc",icon:"wrench",text:s("maintChip",{t:C(Date.parse(t.maintenance.until),a)}),id:"maint"});for(const l of ss(t,a))r.push(l);for(const l of t.events)(l.escalation_level??0)>0&&!l.ack_at&&r.push({tone:"err",icon:"bell",text:s("escalatedChip",{n:l.escalation_level??0}),id:`esc-${l.id}`});const n=es(t,a);return n&&r.push(n),t.muted_until&&r.push({tone:"mut",icon:"bellOff",text:s("mutedUntil",{t:C(Date.parse(t.muted_until),a)}),id:"mute"}),r}function ss(t,e=J()){const a=t.health;if(!a||t.stale)return[];const r=[];return a.battery_low&&r.push({tone:"warn",icon:"battery",text:a.battery!==null?s("healthBattery",{p:Math.round(a.battery)}):s("healthBatteryLow"),id:"h-battery"}),a.frozen_since&&r.push({tone:"warn",icon:"pause",text:s("healthFrozen",{t:C(Date.parse(a.frozen_since),e)}),id:"h-frozen"}),a.issues.includes("recovery")&&r.push({tone:"warn",icon:"doorOpen",text:s("healthRecovery"),id:"h-recovery"}),a.issues.includes("duty")&&r.push({tone:"warn",icon:"power",text:s("healthDuty"),id:"h-duty"}),r}function as(t,e){const a={total:t.length,ok:0,warning:0,alarm:0,door:0,offline:0,health:0};for(const r of t){const i=e?"unknown":r.status==="off"?"ok":r.status;(i==="ok"||i==="warning"||i==="alarm"||i==="offline")&&(a[i]+=1),!e&&r.door?.open===!0&&(a.door+=1),!e&&Ht(r)&&(a.health+=1)}return a}function Lt(t,e,a){return!e||e==="total"?!0:e==="door"?!a&&t.door?.open===!0:e==="health"?!a&&Ht(t):(a?"unknown":t.status==="off"?"ok":t.status)===e}function is(t){const e=new Map;for(const a of t)a.floor_id&&a.floor_name&&!e.has(a.floor_id)&&e.set(a.floor_id,{id:a.floor_id,name:a.floor_name,level:a.floor_level??null});return[...e.values()].sort((a,r)=>(a.level??1e9)-(r.level??1e9)||a.name.localeCompare(r.name)).map(({id:a,name:r})=>({id:a,name:r}))}function rt(t,e=null){const a=new Map;for(const r of t){if(e&&r.floor_id!==e)continue;const i=r.area_id&&r.area_name?r.area_id:"";let n=a.get(i);n||(n={key:i,name:i?r.area_name:s("groupNoArea"),floor:i?r.floor_name??null:null,floorLevel:i?r.floor_level??null:null,units:[]},a.set(i,n)),n.units.push(r)}return[...a.values()].sort((r,i)=>(r.key===""?1:0)-(i.key===""?1:0)||(r.floorLevel??1e9)-(i.floorLevel??1e9)||r.name.localeCompare(i.name))}function ns(t,e){if(e)return"unk";const r=["alarm","warning","offline","ok","off","unknown"].find(i=>t.units.some(n=>n.status===i))??"ok";return vt[r]}function rs(t,e,a){return(t-e)/Math.max(1e-9,a-e)}function os(t,e){const a=t&&e;return{newButton:a,addCard:a,doneButton:a}}function ls(t,e,a=[]){const r=Math.max(4,e-t);let i=t-r*1.2,n=e+r*1.6;for(const l of a)Number.isFinite(l)&&(i=Math.min(i,l-1),n=Math.max(n,l+1));return{gmin:i,gmax:n,frac:l=>Math.max(0,Math.min(1,(l-i)/(n-i)))}}function H(t,e=48,a=60,r=60){const i=(210-240*t)*Math.PI/180;return[a+e*Math.cos(i),r-e*Math.sin(i)]}function ot(t,e,a=48){const[r,i]=H(t,a),[n,l]=H(e,a),h=(e-t)*240>180?1:0;return`M${r.toFixed(2)} ${i.toFixed(2)}A${a} ${a} 0 ${h} 1 ${n.toFixed(2)} ${l.toFixed(2)}`}function Kt(t,e,a,r,i,n,l,h={}){const p=t.map(v=>v[1]).filter(v=>Number.isFinite(v)),m=Math.max(1,(a-e)*.25),b=Math.floor(Math.min(e-m,...p)),w=Math.ceil(Math.max(a+m,...p));return{t0:r,t1:i,lo:b,hi:w,w:n,h:l,ml:h.ml??0,mr:h.mr??0,mt:h.mt??3,mb:h.mb??3}}const F=(t,e)=>t.ml+(e-t.t0)/Math.max(1,t.t1-t.t0)*(t.w-t.ml-t.mr),W=(t,e)=>t.mt+(t.hi-e)/Math.max(1e-9,t.hi-t.lo)*(t.h-t.mt-t.mb);function Vt(t,e,a){let r="",i=null;for(const[n,l]of t){if(l===null||!Number.isFinite(l)){i=null;continue}i!==null&&n-i[0]<=a?r+=`H${F(e,n).toFixed(1)}V${W(e,l).toFixed(1)}`:r+=`M${F(e,n).toFixed(1)} ${W(e,l).toFixed(1)}`,i=[n,l]}return r}function ft(t,e,a){let r="",i=null;for(const[n,l]of t){if(!Number.isFinite(l)){i=null;continue}const h=i!==null&&n-i<=a;r+=`${h?"L":"M"}${F(e,n).toFixed(1)} ${W(e,l).toFixed(1)}`,i=n}return r}function ds(t,e,a=5){const r=Math.max(1,Math.round((e-t)/a)),i=[];for(let n=Math.ceil(t/r)*r;n<=e;n+=r)i.push(n);return i}function cs(t,e,a,r,i=[],n=1/0){const l=[],h=Math.floor(r/36e5)*36e5+36e5;for(let p=23;p>=0;p--){const m=h-(p+1)*36e5,b=m+36e5,w=t.filter(f=>f[0]*1e3>=m&&f[0]*1e3<b).map(f=>f[1]),v=i.some(([f,x])=>f*1e3<b&&x*1e3>m);let d="none";if(w.length){const f=Math.max(...w),x=Math.min(...w);d=f>a+1||x<e-1?"alarm":f>a||x<e?"warn":"ok",v&&d!=="ok"&&f<=n&&x>=e&&(d="defrost")}l.push({hour:new Date(m).getHours(),start:m,state:d})}return l}function ps(t,e,a,r,i,n,l=300){const h=[],p=(w,v)=>{const d=h[h.length-1];d&&d.k===w?d.n+=v:h.push({k:w,n:v})};let m=r;for(const[w,v]of t){const d=w*1e3;if(d<r||d>i)continue;d-m>l*1500&&p("none",d-m);const x=n.some(([it,pt])=>w>=it&&w<=pt)&&v>a?"defrost":v>a+1||v<e-1?"alarm":v>a||v<e?"warn":"ok";p(x,l*1e3),m=d+l*1e3}i>m&&p("none",i-m);const b=h.reduce((w,v)=>w+v.n,0)||1;return h.map(w=>({k:w.k,pct:w.n/b*100}))}function hs(t,e,a){const r=[],i=Math.max(1,a-e);let n=e;for(const[l,h]of[...t].sort((p,m)=>p[0]-m[0])){const p=Math.max(l*1e3,e),m=Math.min(h*1e3,a);m<=p||(p>n&&r.push({k:"none",pct:(p-n)/i*100}),r.push({k:"open",pct:Math.max(.4,(m-Math.max(p,n))/i*100)}),n=Math.max(n,m))}return a>n&&r.push({k:"none",pct:(a-n)/i*100}),r}function yt(t){switch(t.kind){case"high":return t.detail.hard_max?s("evHardMax"):s("evHigh",{t:G(t.threshold)});case"low":return s("evLow",{t:G(t.threshold)});case"door":return s("evDoor",{m:t.threshold??""});case"offline":return s("evOffline");case"defrost":return s("evDefrost");case"ack":return s("evAck",{name:t.ack_by_name??""});case"mute":return s("evMute",{d:k(t.detail.minutes??0),name:t.ack_by_name??""});case"predict":return s("evPredict",{t:G(t.threshold)});case"battery":return s("evBattery");case"frozen":return s("evFrozen");case"recovery":return s("evRecovery");case"duty":return s("evDuty");case"maint":return s("evMaint",{r:t.detail.reason??"",name:t.ack_by_name??""});case"escalate":return s("evEscalate",{n:t.detail.level??""});case"ticket":return s("evTicket",{n:t.detail.number??"",name:t.ack_by_name??""});default:return t.kind}}const Qt=["ack","mute","escalate","ticket"];function us(t){return t.kind==="door"?s("valueOpen"):t.kind==="offline"?t.value===null?"—":s("lastValue",{v:G(t.value)}):t.kind==="defrost"?s("peak",{v:G(t.peak)}):Qt.includes(t.kind)||t.kind==="maint"||t.kind==="battery"||t.kind==="recovery"||t.kind==="duty"?"—":g(t.ended_at?t.peak:t.value)}function ms(t,e){if(Qt.includes(t.kind))return"—";const a=t.ended_at?Date.parse(t.ended_at):e;return k((a-Date.parse(t.started_at))/$t)}function Ft(t){return t.suppressed==="quiet"?s("heldQuiet"):t.suppressed==="mute"?s("heldMute"):t.suppressed==="off"?s("heldOff"):t.suppressed==="maintenance"?s("heldMaint"):""}function ws(){return{id:null,name:"",area_id:null,kind:"fridge",temp_entity_id:"",door_entity_id:null,door_invert:!1,power_entity_id:null,low:2,high:6,band_mode:"fixed",rules:{},ownRecipients:!1,recipients:{roles:[],users:[],groups:[]},defrost_mode:"learn",defrost_windows:[],enabled:!0}}function fs(t){return{id:t.id,revision:t.revision,name:t.name,area_id:t.area_id,kind:t.kind,temp_entity_id:t.temp_entity_id,door_entity_id:t.door_entity_id,door_invert:t.door_invert,power_entity_id:t.power_entity_id??null,low:t.low,high:t.high,band_mode:t.band_mode,rules:{...t.rules},ownRecipients:!!t.recipients,recipients:t.recipients?{...t.recipients}:{roles:[],users:[],groups:[]},defrost_mode:t.defrost_mode,defrost_windows:t.defrost_windows.map(e=>({...e})),enabled:t.enabled}}function It(t,e){return(e===1||e===0)&&!t.name.trim()?"needName":(e===1||e===0)&&!t.temp_entity_id?"needSensor":(e===2||e===0)&&!(Number.isFinite(t.low)&&Number.isFinite(t.high)&&t.low<t.high)?"bandInvalid":(e===3||e===0)&&t.defrost_mode==="fixed"&&!t.defrost_windows.length?"needWindow":null}function Tt(t){return{name:t.name.trim(),area_id:t.area_id,kind:t.kind,temp_entity_id:t.temp_entity_id,door_entity_id:t.door_entity_id,door_invert:!!t.door_entity_id&&t.door_invert,power_entity_id:t.power_entity_id,low:t.low,high:t.high,band_mode:t.temp_entity_id.startsWith("climate.")?t.band_mode:"fixed",rules:t.rules,recipients:t.ownRecipients?t.recipients:null,defrost_mode:t.defrost_mode,defrost_windows:t.defrost_mode==="fixed"?t.defrost_windows:[],enabled:t.enabled,...t.revision!==void 0?{revision:t.revision}:{}}}function vs(t,e,a){return a in t.rules?t.rules[a]:e[a]}function gs(t,e,a,r){const i={...t.rules};return e[a]===r?delete i[a]:i[a]=r,{...t,rules:i}}const Xt=["24h","week","7d","month","30d","prev_week","prev_month","custom"];function Pt(t){return new Date(t-new Date(t).getTimezoneOffset()*6e4).toISOString().slice(0,16)}function bs(t,e){return t.filter(a=>e.includes(a.id)&&a.reach&&a.reach!=="ok").length}function Jt(t,e,a=!0){const r=e??t.channel??"whatsapp";return a||r!=="email"?r:"whatsapp"}function $s(t){return t?["whatsapp","email"]:["whatsapp"]}function lt(t,e){return t.channels?.[e]??"no_contact"}function At(t,e,a){const r=new Map((t?.vendors??[]).map(n=>[n.id,n])),i=!!t?.vendor_reports?.email;return e.map(n=>{const l=r.get(n);return l?{kind:"vendor",id:n,channel:Jt(l,a[n],i)}:{kind:"user",id:n}})}function xs(t,e){const a=new Set((t?.vendors??[]).map(r=>r.id));return e.filter(r=>a.has(r)).length}const ys=/^[a-z_]+\.[a-z0-9_]+$/;function Y(t,e){const a=(t??"").trim();return a&&!ys.test(a)?a:e.trim()||"—"}let qt=0;const Zt=()=>`tc${qt=(qt+1)%1e6}`;function ct(t,e,a,r=120){const i=t.value??t.value_last,n=t.hvac?.setpoint??null,l=ls(t.low,t.high,[i,n].filter(x=>x!==null)),h=l.frac,p=i!==null&&(i>t.high||i<t.low),[m,b]=H(i!==null?h(i):.5),w=H(h(t.low),58),v=H(h(t.high),58),d=s("gaugeLabel",{v:g(i),lo:g(t.low),hi:g(t.high)}),f=a==="up"?s("trendUp"):a==="down"?s("trendDown"):a==="flat"?s("trendFlat"):"";return o`<div class="gauge" data-look=${e} style=${`inline-size:${r}px;block-size:${r}px`}>
    <svg viewBox="0 0 120 120" role="img" aria-label=${d} dir="ltr">
      <path d=${ot(0,1)} class="g-track" fill="none" stroke-width="9" stroke-linecap="round"></path>
      <path d=${ot(h(t.low),h(t.high))} class="g-band" fill="none" stroke-width="9"></path>
      ${i!==null&&p?D`<path d=${h(i)>h(t.high)?ot(h(t.high),h(i)):ot(h(i),h(t.low))} class="g-val" fill="none" stroke-width="9" stroke-linecap="round"></path>`:c}
      <text x=${w[0].toFixed(1)} y=${w[1].toFixed(1)} class="g-tick" text-anchor="middle" dominant-baseline="middle">${g(t.low)}</text>
      <text x=${v[0].toFixed(1)} y=${v[1].toFixed(1)} class="g-tick" text-anchor="middle" dominant-baseline="middle">${g(t.high)}</text>
      ${n!==null?D`<path d=${`M${H(l.frac(n),40)[0].toFixed(2)} ${H(l.frac(n),40)[1].toFixed(2)}L${H(l.frac(n),56)[0].toFixed(2)} ${H(l.frac(n),56)[1].toFixed(2)}`} class="g-sp" stroke-width="2.5" stroke-linecap="round"><title>${s("setpointChip",{v:g(n)})}</title></path>`:c}
      ${i!==null?D`<circle cx=${m.toFixed(2)} cy=${b.toFixed(2)} r="7.5" class="g-dot" stroke-width="2.5"></circle>`:D`<circle cx=${m.toFixed(2)} cy=${b.toFixed(2)} r="6" class="g-none" fill="none" stroke-dasharray="2 3" stroke-width="2"></circle>`}
    </svg>
    <div class="gv"><b class="num" dir="ltr">${U(i)}<sup>°C</sup></b><small>${s("targetWord")} <span dir="ltr" class="num">${g(t.low)}–${g(t.high)}</span></small>${f?o`<span class="trend" data-trend=${a}>${f}</span>`:c}</div>
  </div>`}function te(t,e,a=300,r=52){const i=Math.floor(e/1e3),n=i-86400,l=t.spark??[],h=l.map(f=>[f[0],f[1]]),p=t.source==="climate"?l.map(f=>[f[0],f[2]??null]):[],m=Kt([...h,...p.filter(f=>f[1]!==null)],t.low,t.high,n,i,a,r),b=Zt(),w=ft(h,m,900),v=p.length?Vt(p,m,900):"",d=[W(m,t.high),W(m,t.low)];return o`<div class="spark" dir="ltr" aria-hidden="true">
    <svg viewBox=${`0 0 ${a} ${r}`} preserveAspectRatio="none">
      <defs><clipPath id=${b}><rect x="0" y="0" width=${a} height=${d[0].toFixed(1)}></rect><rect x="0" y=${d[1].toFixed(1)} width=${a} height=${r}></rect></clipPath></defs>
      <rect x="0" y=${d[0].toFixed(1)} width=${a} height=${(d[1]-d[0]).toFixed(1)} class="c-band"></rect>
      ${(t.doors_24h??[]).map(([f,x])=>D`<rect x=${F(m,f).toFixed(1)} y="0" width=${Math.max(1.5,F(m,x)-F(m,f)).toFixed(1)} height=${r} class="c-door"></rect>`)}
      ${(t.defrost_24h??[]).map(([f,x])=>D`<rect x=${F(m,f).toFixed(1)} y="0" width=${Math.max(1,F(m,x)-F(m,f)).toFixed(1)} height=${r} class="c-defrost"></rect>`)}
      <line x1="0" x2=${a} y1=${d[0].toFixed(1)} y2=${d[0].toFixed(1)} class="c-edge" vector-effect="non-scaling-stroke"></line>
      <line x1="0" x2=${a} y1=${d[1].toFixed(1)} y2=${d[1].toFixed(1)} class="c-edge" vector-effect="non-scaling-stroke"></line>
      ${v?D`<path d=${v} class="c-sp" fill="none" vector-effect="non-scaling-stroke"></path>`:c}
      <path d=${w} class="c-line" fill="none" vector-effect="non-scaling-stroke"></path>
      <path d=${w} class="c-out" fill="none" vector-effect="non-scaling-stroke" clip-path=${`url(#${b})`}></path>
    </svg>
  </div>`}function ee(t,e,a){const r=(t.setpoints??[]).filter(n=>n[1]!==null),i=(t.overlays??[]).flatMap(n=>n.points);if(t.axisUnit===""){const n=[...t.points,...i].map(p=>p[1]).filter(p=>Number.isFinite(p)),l=Math.min(-.5,...n),h=Math.max(1.5,...n);return{t0:t.t0,t1:t.t1,lo:Math.floor(l*2)/2,hi:Math.ceil(h*2)/2,w:e,h:a,ml:36,mr:10,mt:10,mb:24}}return Kt([...t.points,...r,...i],t.low,t.high,t.t0,t.t1,e,a,{ml:36,mr:10,mt:10,mb:24})}function se(t,e,a,r,i){const n=ee(t,e,a),l=Zt(),h=ft(t.points,n,Math.max(900,t.step*3)),p=[W(n,t.high),W(n,t.low)],m=t.t1-t.t0,b=[];if(m<=1.5*86400)for(let d=Math.ceil(t.t0/14400)*14400;d<=t.t1;d+=14400)b.push({t:d,l:Wt(new Date(d*1e3))});else{const d=m<=864e3?1:5,f=new Date(t.t0*1e3);f.setHours(24,0,0,0);for(let x=f.getTime()/1e3;x<=t.t1;x+=d*86400)b.push({t:x,l:gt(new Date(x*1e3))})}const w=e-n.ml-n.mr,v=a-n.mt-n.mb;return o`<svg viewBox=${`0 0 ${e} ${a}`} role="img" aria-label=${s("chartTitle")} dir="ltr">
    <defs><clipPath id=${l}><rect x=${n.ml} y="0" width=${w} height=${p[0].toFixed(1)}></rect><rect x=${n.ml} y=${p[1].toFixed(1)} width=${w} height=${a}></rect></clipPath></defs>
    ${(t.axisUnit===""?[0,.5,1].filter(d=>d>=n.lo&&d<=n.hi):ds(n.lo,n.hi)).map(d=>D`<line x1=${n.ml} x2=${e-n.mr} y1=${W(n,d).toFixed(1)} y2=${W(n,d).toFixed(1)} class="c-grid"></line><text x=${n.ml-6} y=${W(n,d).toFixed(1)} class="c-ax" text-anchor="end" dominant-baseline="middle">${d}${t.axisUnit??"°"}</text>`)}
    <rect x=${n.ml} y=${p[0].toFixed(1)} width=${w} height=${(p[1]-p[0]).toFixed(1)} class="c-band"></rect>
    ${t.doors.map(([d,f])=>D`<rect x=${F(n,d).toFixed(1)} y=${n.mt} width=${Math.max(2,F(n,f)-F(n,d)).toFixed(1)} height=${v} class="c-door"></rect>`)}
    ${t.defrost.map(([d,f])=>D`<rect x=${F(n,d).toFixed(1)} y=${n.mt} width=${Math.max(1,F(n,f)-F(n,d)).toFixed(1)} height=${v} class="c-defrost"></rect>`)}
    <line x1=${n.ml} x2=${e-n.mr} y1=${p[0].toFixed(1)} y2=${p[0].toFixed(1)} class="c-edge"></line>
    <line x1=${n.ml} x2=${e-n.mr} y1=${p[1].toFixed(1)} y2=${p[1].toFixed(1)} class="c-edge"></line>
    ${b.map(d=>D`<text x=${F(n,d.t).toFixed(1)} y=${a-6} class="c-ax" text-anchor="middle">${d.l}</text>`)}
    ${t.setpoints?.length?D`<path d=${Vt(t.setpoints,n,Math.max(900,t.step*3))} class="c-sp big" fill="none"></path>`:c}
    ${(t.overlays??[]).map((d,f)=>D`<path d=${ft(d.points,n,Math.max(900,t.step*3))} class="c-ov big" data-ov=${f} fill="none"><title>${d.name}</title></path>`)}
    <path d=${h} class="c-line big" fill="none"></path>
    <path d=${h} class="c-out big" fill="none" clip-path=${`url(#${l})`}></path>
    ${i?D`<line x1=${i.x} x2=${i.x} y1=${n.mt} y2=${a-n.mb} class="c-cross"></line>${i.y!==null?D`<circle cx=${i.x} cy=${i.y} r="5" class="c-crossdot" stroke-width="2"></circle>`:c}`:c}
  </svg>`}function ks(t,e,a){const h=cs((t.spark??[]).map(f=>[f[0],f[1]]),t.low,t.high,e,t.defrost_24h??[],t.hard_max),p=(f,x)=>[75+x*Math.cos(f),75+x*Math.sin(f)],m={ok:s("ringOk"),warn:s("ringWarn"),alarm:s("ringAlarm"),none:s("ringNone"),defrost:s("lgDefrost")},b=h.map(f=>{const x=f.hour/24*2*Math.PI-Math.PI/2+.012,it=(f.hour+1)/24*2*Math.PI-Math.PI/2-.012,[pt,ne]=p(x,66),[re,oe]=p(it,66),[le,de]=p(it,44),[ce,pe]=p(x,44);return D`<path d=${`M${pt} ${ne}A66 66 0 0 1 ${re} ${oe}L${le} ${de}A44 44 0 0 0 ${ce} ${pe}Z`} class="r-seg" data-k=${f.state}><title>${`${String(f.hour).padStart(2,"0")}:00 · ${m[f.state]}`}</title></path>`}),w=new Date(e),v=(w.getHours()+w.getMinutes()/60)/24*2*Math.PI-Math.PI/2,d=[0,6,12,18].map(f=>{const x=f/24*2*Math.PI-Math.PI/2;return D`<text x=${75+32*Math.cos(x)} y=${75+32*Math.sin(x)} class="c-ax" text-anchor="middle" dominant-baseline="middle">${String(f).padStart(2,"0")}</text>`});return o`<svg viewBox="0 0 150 150" role="img" aria-label=${s("ringTitle")} dir="ltr" data-temp-ring>
    ${b}${d}
    <line x1=${75} y1=${75} x2=${75+70*Math.cos(v)} y2=${75+70*Math.sin(v)} class="r-hand" stroke-width="2" stroke-linecap="round"></line>
    <circle cx=${75} cy=${75} r="3.5" class="r-hub"></circle>
  </svg>`}var _s=Object.defineProperty,zs=Object.getOwnPropertyDescriptor,j=(t,e,a,r)=>{for(var i=r>1?void 0:r?zs(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&_s(e,a,i),i};let q=class extends V{constructor(){super(...arguments),this.unitId="",this.eventId=null,this.draft=null,this.dept="",this.subject="",this.desc="",this.chart=!0,this.err="",this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback()}close(){this.dispatchEvent(new CustomEvent("close"))}async load(){try{const t=await he(this.unitId,this.eventId,dt()==="en"?"en":"he");this.draft=t,this.dept=t.department_id??"",this.subject=t.title,this.desc=t.description,this.chart=t.attach_chart}catch(t){this.err=S(t)}}async submit(){if(this.dept){this.busy=!0,this.err="";try{const t=await ue(this.unitId,{department_id:this.dept,title:this.subject.trim(),description:this.desc,event_id:this.eventId,attach_chart:this.chart,lang:dt()==="en"?"en":"he"});this.dispatchEvent(new CustomEvent("done",{detail:{message:s(t.result==="absorbed"?"ticketAbsorbed":"ticketOpened",{n:t.number}),ticketId:t.ticket_id}}))}catch(t){this.err=S(t)}finally{this.busy=!1}}}render(){const t=this.draft;return o`<sw-dialog open wide heading=${s("ticketTitle")} @close=${e=>{e.stopPropagation(),this.close()}}>
      <div class="form" data-temp-ticket>
        ${t?t.departments.length?o`<div class="field"><label class="l" for="tk-dept">${s("ticketDept")}</label>
              <select id="tk-dept" class="in" data-ticket-dept @change=${e=>{this.dept=e.target.value}}>
                <option value="" ?selected=${!this.dept}>${s("ticketChoose")}</option>
                ${t.departments.map(e=>o`<option value=${e.id} ?selected=${this.dept===e.id}>${e.name}</option>`)}</select></div>
            <div class="field"><label class="l" for="tk-subj">${s("ticketSubject")}</label><input id="tk-subj" class="in" maxlength="200" .value=${this.subject}
              @input=${e=>{this.subject=e.target.value}} data-ticket-title /></div>
            <div class="field"><label class="l" for="tk-desc">${s("ticketDesc")}</label><textarea id="tk-desc" class="in" maxlength="4000" .value=${this.desc}
              @input=${e=>{this.desc=e.target.value}} data-ticket-desc></textarea></div>
            <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("ticketChart")} .checked=${this.chart} @change=${e=>{this.chart=E(e)}} data-ticket-chart></sw-toggle>${s("ticketChart")}</label>`:o`<p class="hint" data-ticket-nodept>${s("ticketNoDept")}</p>`:this.err?o`<p class="err" role="alert">${this.err}</p>`:o`<div class="skl" style="block-size:200px"></div>`}
      </div>
        <div slot="footer" class="bar">${this.err&&t?o`<span class="err" role="alert">${this.err}</span>`:c}
          <button type="button" class="btn ghost" @click=${()=>this.close()}>${s("cancel")}</button>
          ${t?.departments.length?o`<button type="button" class="btn pri" ?disabled=${this.busy||!this.dept||!this.subject.trim()} data-ticket-open @click=${()=>this.submit()}>
            <sw-icon name="ticket" size="16"></sw-icon>${s("ticketOpen")}</button>`:c}</div>
      </sw-dialog>`}};q.styles=[X,K`
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the system's one dialog (sw-dialog: the scrim, the opaque centred box, the title
       and the close button on top, the actions on the bottom, focus trap, Escape, focus return, the phone's bottom sheet). */
    :host { display: contents; }
    .form { display: grid; gap: 12px; align-content: start; }
    .field { display: grid; gap: 6px; }
    label.l { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .in { min-block-size: var(--sw-ctl-h-md); border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); padding: 0 12px; font: inherit; box-sizing: border-box; inline-size: 100%; }
    textarea.in { padding: 10px 12px; min-block-size: 150px; resize: vertical; line-height: 1.5; }
    .sw { display: inline-flex; gap: 8px; align-items: center; font-size: var(--sw-fs-sm); }
    .sw input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .bar { display: flex; gap: 8px; justify-content: flex-end; align-items: center; flex-wrap: wrap; flex: 1; min-inline-size: 0; }
    ${et}
  `];j([z()],q.prototype,"unitId",2);j([z()],q.prototype,"eventId",2);j([u()],q.prototype,"draft",2);j([u()],q.prototype,"dept",2);j([u()],q.prototype,"subject",2);j([u()],q.prototype,"desc",2);j([u()],q.prototype,"chart",2);j([u()],q.prototype,"err",2);j([u()],q.prototype,"busy",2);q=j([Q("temp-ticket")],q);const Ss={high:"acc",medium:"warn",low:"mut",none:"mut"},Ms={high:"whyConfHigh",medium:"whyConfMedium",low:"whyConfLow",none:"whyConfNone"},Os={maint:"wrench",defrost:"snow",door:"door",outage:"bolt",compressor_off:"bolt",compressor_no_power:"bolt",compressor_on:"bolt",unit_off:"power",setpoint:"edit",gap:"clock",spike:"warning",shared:"grid",local:"home",gradual:"thermometer"},L=(t,e=0)=>typeof t=="number"&&Number.isFinite(t)?t.toLocaleString("en-US",{maximumFractionDigits:e}):"-";function Cs(t,e="high",a=dt()){const r=t.vars,i=(n,l)=>s(n,l,a);switch(t.key){case"maint":return r.reason?i("fx_maint_reason",{r:String(r.reason)}):i("fx_maint");case"defrost":return i(r.above_hard_max?"fx_defrost_hot":"fx_defrost");case"door":return i(r.open_at_start?"fx_door_open":"fx_door",{c:L(r.count),t:L(r.total_min,1),l:L(r.lead_min)});case"outage":return i("fx_outage",{d:String(r.device_name||i("fx_outage_src")),l:L(r.lead_min),m:L(r.minutes)});case"compressor_off":return i("fx_compressor_off",{m:L(r.minutes)});case"compressor_no_power":return i("fx_compressor_no_power");case"compressor_on":return i("fx_compressor_on",{m:L(r.minutes)});case"unit_off":return i("fx_unit_off");case"setpoint":return i("fx_setpoint",{a:L(r.sp_from,1),b:L(r.sp_to,1)});case"gap":return r.silent?i("fx_gap_silent"):i("fx_gap",{m:L(r.gap_min)});case"spike":return i("fx_spike",{j:L(r.jump,1)});case"shared":return i(e==="low"?"fx_shared_low":"fx_shared",{a:L(r.n_moved),b:L(r.n_total),names:Array.isArray(r.names)?r.names.join(", "):""});case"local":return i("fx_local",{b:L(r.n_total)});case"gradual":return i("fx_gradual",{r:L(r.rate_h,1)});default:return t.key}}var Es=Object.defineProperty,Ds=Object.getOwnPropertyDescriptor,at=(t,e,a,r)=>{for(var i=r>1?void 0:r?Ds(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Es(e,a,i),i};let Z=class extends V{constructor(){super(...arguments),this.unitId="",this.eventId="",this.data=null,this.err="",this.loadedFor=""}updated(){const t=`${this.unitId}|${this.eventId}`;this.unitId&&this.eventId&&t!==this.loadedFor&&(this.loadedFor=t,this.data=null,this.err="",me(this.unitId,{eventId:this.eventId}).then(e=>{this.loadedFor===t&&(this.data=e)}).catch(e=>{this.loadedFor===t&&(this.err=S(e))}))}render(){const t=this.data,e=o`<button type="button" class="btn sm ghost" aria-label=${s("close")} data-why-close @click=${()=>this.dispatchEvent(new CustomEvent("close"))}><sw-icon name="close" size="14"></sw-icon></button>`;return this.err?o`<div class="panel" data-temp-why="error"><div class="ph"><h4>${s("whyTitle")}</h4>${e}</div><p class="err" role="alert">${this.err}</p></div>`:t?o`<div class="panel" data-temp-why=${t.confidence}>
      <div class="ph"><h4>${s("whyTitle")}</h4><span class="chip" data-tone=${Ss[t.confidence]}>${s(Ms[t.confidence])}</span>${e}</div>
      ${t.factors.length?o`<div class="fx">${t.factors.map(a=>o`<div class="f" data-factor=${a.key} ?data-primary=${a.key===t.primary}>
          <sw-icon name=${Os[a.key]??"info"} size="14"></sw-icon><span>${Cs(a,t.kind)}</span><div class="bar" aria-label=${s("whyScore",{s:a.score})}><i style=${`inline-size:${a.score}%`}></i></div></div>`)}</div>`:o`<p class="hint" style="margin:0">${s(t.reason==="no_samples"?"whyNoSamples":"whyNone")}</p>`}
      <p class="ft">${s("whyRule")}${t.profile?.rate_h!=null?` · ${s("whyRate",{r:L(t.profile.rate_h,1)})}`:""}</p></div>`:o`<div class="panel" data-temp-why="loading"><div class="ph"><h4>${s("whyTitle")}</h4>${e}</div><div class="skl" style="block-size:64px"></div></div>`}};Z.styles=[X,K`
    :host { display: block; }
    .ph { display: flex; align-items: center; gap: 8px; margin-block-end: 8px; }
    .ph h4 { flex: 1; margin: 0; }
    .fx { display: grid; gap: 8px; }
    .f { display: grid; grid-template-columns: auto minmax(0, 1fr) 44px; gap: 10px; align-items: center; font-size: var(--sw-fs-sm); }
    .f > span { min-inline-size: 0; overflow-wrap: anywhere; }
    .f .bar { block-size: 6px; border-radius: var(--sw-r-pill); background: var(--sw-surface-2); overflow: hidden; }
    .f .bar i { display: block; block-size: 100%; background: var(--tc-acc); }
    .f[data-primary] { font-weight: var(--sw-fw-semibold); }
    .f[data-primary] .bar i { background: var(--tc-warn); }
    .ft { margin: 8px 0 0; font-size: var(--sw-fs-2xs); color: var(--sw-text-3); }
    ${et}
  `];at([z()],Z.prototype,"unitId",2);at([z()],Z.prototype,"eventId",2);at([u()],Z.prototype,"data",2);at([u()],Z.prototype,"err",2);Z=at([Q("temp-explain")],Z);var Rs=Object.defineProperty,Ls=Object.getOwnPropertyDescriptor,y=(t,e,a,r)=>{for(var i=r>1?void 0:r?Ls(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Rs(e,a,i),i};const ae="sw.temperature.detailWide",Fs=[15,30,60,120],Is=[30,60,120,240],Nt=2;function Ts(){try{return localStorage.getItem(ae)==="1"}catch{return!1}}let $=class extends V{constructor(){super(...arguments),this.units=[],this.canAck=!1,this.canManage=!1,this.stale=!1,this.explain=!0,this.range="24h",this.hist=null,this.histError="",this.events=[],this.wide=Ts(),this.muteOpen=!1,this.busy=!1,this.err="",this.chartW=560,this.cross=null,this.maintOpen=!1,this.maintReason="",this.maintMin=60,this.ticket=null,this.cmp=[],this.cmpScale="shared",this.cmpHist={},this.whyEvent="",this.loadedFor="",this.onKey=t=>{t.key==="Escape"&&(this.muteOpen?this.muteOpen=!1:this.maintOpen&&(this.maintOpen=!1))},this.onDrawerClose=t=>{t.target===t.currentTarget&&this.close()}}connectedCallback(){super.connectedCallback(),window.addEventListener("keydown",this.onKey)}disconnectedCallback(){window.removeEventListener("keydown",this.onKey),this.ro?.disconnect(),super.disconnectedCallback()}updated(t){if(this.unit&&this.loadedFor!==`${this.unit.id}:${this.range}`){const a=!this.loadedFor.startsWith(`${this.unit.id}:`);this.loadedFor=`${this.unit.id}:${this.range}`,a&&(this.cmp=[],this.cmpHist={},this.whyEvent=""),this.loadHistory(),this.loadCompare(),t.has("unit")&&t.get("unit")?.id!==this.unit.id&&this.loadEvents()}const e=this.chartBox;e&&!this.ro&&(this.ro=new ResizeObserver(()=>{const a=Math.round(e.clientWidth);a>0&&Math.abs(a-this.chartW)>2&&(this.chartW=a)}),this.ro.observe(e))}close(){this.dispatchEvent(new CustomEvent("close"))}async loadHistory(){const t=this.unit.id;try{const e=await kt(t,this.range,void 0,void 0,Math.max(200,Math.min(1200,this.chartW)));this.unit.id===t&&(this.hist=e,this.histError="")}catch(e){this.histError=S(e)}}async loadCompare(){const t=this.range,e={};await Promise.all(this.cmp.map(async a=>{try{e[a]=await kt(a,t,void 0,void 0,Math.max(200,Math.min(1200,this.chartW)))}catch{}})),t===this.range&&(this.cmpHist=e)}toggleCompare(t,e){this.cmp=e?[...this.cmp,t].slice(-Nt):this.cmp.filter(a=>a!==t),this.loadCompare()}async loadEvents(){const t=this.unit.id;try{const e=await jt({unit:t,range:"24h",limit:8});this.unit.id===t&&(this.events=e.events)}catch{this.events=[]}}async act(t,e,a){this.busy=!0,this.err="";try{await t(),this.dispatchEvent(new CustomEvent("changed",{detail:s(e,a)})),this.loadEvents()}catch(r){this.err=S(r)}finally{this.busy=!1}}toggleWide(){this.wide=!this.wide;try{localStorage.setItem(ae,this.wide?"1":"0")}catch{}this.ro?.disconnect(),this.ro=void 0}chartData(){const t=this.hist;if(!t)return null;const e=this.unit,a=this.cmp.length>0&&this.cmpScale==="norm",r=this.cmp.map(n=>({id:n,u:this.units.find(l=>l.id===n),h:this.cmpHist[n]})).filter(n=>n.u&&n.h),i=(n,l,h)=>a?n.map(([p,m])=>[p,rs(m,l,h)]):n;return{points:i(t.points.map(n=>[n[0],n[1]]),e.low,e.high),setpoints:e.source==="climate"&&!a?t.points.map(n=>[n[0],n[5]]):void 0,low:a?0:e.low,high:a?1:e.high,doors:t.doors,defrost:t.defrost,t0:t.from,t1:t.to,step:t.step,overlays:r.map(n=>({id:n.id,name:n.u.name,points:i(n.h.points.map(l=>[l[0],l[1]]),n.u.low,n.u.high)})),axisUnit:a?"":"°"}}hover(t,e){const a=this.chartBox;if(!a||!e.points.length)return;const r=a.getBoundingClientRect(),i=ee(e,this.chartW,250),n=(t.clientX-r.left)/r.width*this.chartW,l=i.t0+(n-i.ml)/(this.chartW-i.ml-i.mr)*(i.t1-i.t0);let h=0;for(let w=1;w<e.points.length;w++)Math.abs(e.points[w][0]-l)<Math.abs(e.points[h][0]-l)&&(h=w);const p=e.points[h],m=i.ml+(p[0]-i.t0)/Math.max(1,i.t1-i.t0)*(this.chartW-i.ml-i.mr),b=i.mt+(i.hi-p[1])/Math.max(1e-9,i.hi-i.lo)*(250-i.mt-i.mb);this.cross={x:m,y:b,i:h}}tip(t,e){if(!this.cross)return c;const a=t.points[this.cross.i];if(!a)return c;const r=a[0]*1e3,i=t.doors.some(([w,v])=>a[0]>=w&&a[0]<=v),n=t.defrost.some(([w,v])=>a[0]>=w&&a[0]<=v),l=t.setpoints?.[this.cross.i]?.[1]??null,h=a[1]>t.high||a[1]<t.low,p=this.range==="24h"?"":`${gt(new Date(r))} · `,m=t.axisUnit==="",b=w=>w.reduce((v,d)=>v===null||Math.abs(d[0]-a[0])<Math.abs(v[0]-a[0])?d:v,null);return o`<div class="tip" style=${`inset-inline-start:${this.cross.x/this.chartW*100}%;inset-block-start:${(this.cross.y??20)/250*100}%`} data-temp-tip>
      <div>${p}<span class="num">${C(r,e)}</span></div><b class="num">${m?a[1].toFixed(2):`${U(a[1])} °C`}</b>
      ${(t.overlays??[]).map(w=>{const v=b(w.points);return v&&Math.abs(v[0]-a[0])<=t.step*2?o`<div>${w.name}: <span class="num">${m?v[1].toFixed(2):`${U(v[1])} °C`}</span></div>`:c})}
      ${l!==null?o`<div>${s("lgSetpoint")}: ${g(l)}</div>`:c}
      ${i?o`<div>${s("lgDoor")}</div>`:c}${n?o`<div>${s("lgDefrost")}</div>`:c}${h?o`<div class="err">${s("lgOut")}</div>`:c}
    </div>`}rulesLine(t){const e=t.rules,a=[];return t.door&&e.door_alarm&&a.push(s("ruleDoorShort",{x:e.door_alarm_min})),e.high_alarm&&a.push(s("ruleHighShort",{t:g(t.high),z:e.high_alarm_min})),e.low_alarm&&a.push(s("ruleLowShort",{t:g(t.low),z:e.low_alarm_min})),e.offline_warn&&a.push(s("ruleOffShort",{n:e.offline_min})),e.quiet_enabled&&a.push(s("ruleQuietShort",{a:e.quiet_from,b:e.quiet_to})),a.join(" · ")}bars(t,e){const a=e-864e5,r=hs(t.doors_24h??[],a,e),i=ps((t.spark??[]).map(h=>[h[0],h[1]]),t.low,t.high,a,e,t.defrost_24h??[]),n=t.stats_24h,l=J();return o`
      ${t.door!==null||(t.doors_24h??[]).length?o`<div class="tlrow"><div class="lbl"><span>${s("tlDoor")}</span><span>${s("doorSummary",{n:n.door_opens,t:k(n.door_total_min),l:n.door_longest_min})}</span></div>
        <div class="tl" role="img" aria-label=${s("tlDoor")} data-temp-doorbar>${r.map(h=>o`<span data-k=${h.k} style=${`flex:${h.pct.toFixed(2)}`}></span>`)}</div></div>`:c}
      <div class="tlrow"><div class="lbl"><span>${s("tlTemp")}</span><span>${n.out_min?s("outOfRange",{d:k(n.out_min)}):s("allInRange")}</span></div>
        <div class="tl" role="img" aria-label=${s("tlTemp")} data-temp-statebar>${i.map(h=>o`<span data-k=${h.k} style=${`flex:${h.pct.toFixed(2)}`}></span>`)}</div></div>
      <div class="axis"><span>${C(a,l)}</span><span>${C(a+6*36e5,l)}</span><span>${C(a+12*36e5,l)}</span><span>${C(a+18*36e5,l)}</span><span>${s("now")}</span></div>
      <div class="legend"><span><i data-k="door"></i>${s("lgDoor")}</span><span><i data-k="ok"></i>${s("ringOk")}</span><span><i data-k="warn"></i>${s("ringWarn")}</span><span><i data-k="alarm"></i>${s("ringAlarm")}</span>${t.defrost.mode!=="none"?o`<span><i data-k="defrost"></i>${s("lgDefrost")}</span>`:c}</div>`}healthPanel(t,e){const a=t.health;if(!a)return c;const r=(n,l,h)=>o`<div><span>${s(n)}</span><b data-bad=${String(h)}>${l}</b></div>`,i=a.signal===null?s("hNotReported"):a.signal_unit==="dBm"?o`<span class="num ltr">${a.signal} dBm</span>`:o`<span class="num ltr">LQI ${a.signal}</span>`;return o`<div class="panel" data-temp-health><div class="ph"><h4>${s("healthTitle")}</h4>
        ${a.issues.length?o`<span class="chip" data-tone="warn">${a.issues.length}</span>`:o`<span class="chip" data-tone="ok">${s("hOk")}</span>`}</div>
      <div class="summ hl">
        ${r("hBattery",a.battery===null?a.battery_low?s("healthBatteryLow"):s("hNotReported"):o`<span class="num ltr">${Math.round(a.battery)}%</span>`,a.battery_low)}
        ${r("hSignal",a.signal_weak?o`${i} · ${s("healthSignal")}`:i,a.signal_weak)}
        ${r("hAge",a.age_min===null?"—":k(a.age_min),!1)}
        ${a.frozen_since?r("hFrozen",s("healthFrozen",{t:C(Date.parse(a.frozen_since),e)}),!0):c}
      </div></div>`}doorPanel(t,e){const a=t.insights?.door;if(!t.door||!a)return c;const r=a.opens===0||a.median_recovery_min===null?s("doorFxNone"):a.slow?s("doorFxSlow"):s("doorFxOk");return o`<div class="panel" data-temp-doorfx data-slow=${String(a.slow)}><div class="ph"><h4>${s("doorFxTitle")}</h4></div>
      <div class="stat4">
        <div><span>${s("doorFxOpens")}</span><b class="num">${a.opens}</b></div>
        <div><span>${s("doorFxRise")}</span><b class="num" dir="ltr">${a.avg_rise===null?"—":`+${U(a.avg_rise)}°`}</b></div>
        <div><span>${s("doorFxMaxRise")}</span><b class="num" dir="ltr">${a.max_rise===null?"—":`+${U(a.max_rise)}°`}</b></div>
        <div><span>${s("doorFxRecovery")}</span><b class="num">${a.median_recovery_min===null?"—":k(a.median_recovery_min)}</b></div>
      </div>
      <p class="hint ${a.slow?"warnline":""}" style="margin:8px 0 0">${r}</p>
      ${a.last.length?o`<div class="fx"><span class="hint">${s("doorFxLast")}</span>${[...a.last].reverse().map(i=>o`<div class="fxr"><time class="num">${C(i.opened*1e3,e)}</time>
        <span class="num ltr">+${U(i.rise)}°</span><span>${i.recovery_min===null?s("doorFxNotBack"):k(i.recovery_min)}</span></div>`)}</div>`:c}
    </div>`}dutyPanel(t){if(!t.power)return c;const e=t.insights?.duty,a=r=>r==null?"—":`${Math.round(r)}%`;return o`<div class="panel" data-temp-duty data-rising=${String(!!e?.rising)}><div class="ph"><h4>${s("dutyTitle")}</h4>
        ${t.power.w!==null?o`<span class="chip" data-tone=${t.power.on?"acc":"mut"}><sw-icon name="power" size="12"></sw-icon>${t.power.on?s("compressorOn"):s("compressorOff")} · ${s("dutyNow",{w:Math.round(t.power.w)})}</span>`:c}</div>
      ${e?o`<div class="stat4" style="grid-template-columns:repeat(3,minmax(0,1fr))">
          <div><span>${s("duty24")}</span><b class="num">${a(e.pct_24h)}</b></div>
          <div><span>${s("dutyRecent")}</span><b class="num">${a(e.recent)}</b></div>
          <div><span>${s("dutyBefore")}</span><b class="num">${a(e.before)}</b></div></div>
        ${e.days.length?o`<div class="bars" role="img" aria-label=${s("dutyTitle")} dir="ltr">${e.days.map(r=>o`<span title=${`${r.day} · ${a(r.pct)}`}><i style=${`block-size:${Math.max(2,r.pct??0)}%`}></i></span>`)}</div>`:c}
        <p class="hint ${e.rising?"warnline":""}" style="margin:8px 0 0">${e.recent===null?s("dutyNoData"):e.rising?s("dutyRising"):s("dutyStable")}</p>`:o`<p class="hint" style="margin:0">${s("dutyNoData")}</p>`}</div>`}ticketsPanel(t){const e=t.tickets??[];return!ht()||!e.length?c:o`<div class="panel" data-temp-tickets><div class="ph"><h4>${s("ticketsLinked")}</h4></div>
      <div class="events">${e.map(a=>o`<a class="ev tk" href=${`#/tickets/${encodeURIComponent(a.ticket_id)}`} data-ticket-link=${a.ticket_id}><sw-icon name="ticket" size="14"></sw-icon>
        <div>${s("ticketChip",{n:a.number})}</div><span class="chip">${a.status??""}</span></a>`)}</div></div>`}maintPop(t,e){const a=t.rules.maintenance_max_min??240,r=Is.filter(n=>n<=a),i=()=>{const n=this.maintReason.trim();if(!n){this.err=s("maintNeedReason");return}this.maintOpen=!1;const l=Math.min(this.maintMin,a);this.act(()=>$e(t.id,l,n),"maintStarted",{t:C(Date.now()+l*6e4,e)}),this.maintReason=""};return o`<div class="pop maint" role="dialog" aria-label=${s("maintTitle")} data-nested-open data-temp-maintpop><div class="hd">${s("maintTitle")}</div>
      <div class="nt">${t.rules.maintenance_includes_alarms?s("maintNoteAlarms"):s("maintNote")}</div>
      <label class="mf"><span>${s("maintReason")}</span><input class="in" maxlength="120" .value=${this.maintReason} placeholder=${s("maintReasonPh")}
        @input=${n=>{this.maintReason=n.target.value}} @keydown=${n=>{n.key==="Enter"&&i()}} data-maint-reason /></label>
      <div class="mf"><span>${s("maintFor")}</span><sw-segmented value=${String(this.maintMin)} @change=${n=>{this.maintMin=Number(n.detail.value)}}
        .options=${r.map(n=>({value:String(n),label:k(n),attrs:{"data-maint-min":String(n)}}))}></sw-segmented></div>
      <button type="button" class="btn pri sm" ?disabled=${!this.maintReason.trim()} data-maint-start @click=${i}><sw-icon name="wrench" size="14"></sw-icon>${s("maintStart")}</button>
    </div>`}defrostPanel(t){const e=t.defrost;if(e.mode==="none")return c;const a={learned:"wLearned",confirmed:"wConfirmed",rejected:"wRejected",fixed:"wFixed"},r=e.mode==="fixed"?s("modeFixed"):e.state==="learning"?s("stLearning",{d:Math.floor(e.days),n:t.rules.learn_min_repeats??3}):e.state==="learned"?s("stLearned"):e.state==="none_found"?s("stNoneFound"):s("modeLearn");return o`<div class="panel" data-temp-defrost><div class="ph"><h4>${s("defrostTitle")}</h4><span class="chip" data-tone="acc">${e.mode==="fixed"?s("modeFixed"):s("modeLearn")}</span></div>
      <p class="hint" style="margin:0 0 8px">${r}</p>
      <div class="wins">${e.windows.map(i=>o`<div class="win" data-window=${i.start_min} data-status=${i.status}><sw-icon name="snow" size="14"></sw-icon><span class="w">${Xe(i)}</span>
        <span class="chip" data-tone=${i.status==="rejected"?"mut":i.status==="confirmed"?"ok":"acc"}>${s(a[i.status]??"wLearned")}</span>${i.repeats?o`<span class="hint">${s("wRepeats",{n:i.repeats})}</span>`:c}
        ${this.canManage&&i.status==="learned"?o`<span style="flex:1"></span><button type="button" class="btn sm" ?disabled=${this.busy} data-window-confirm @click=${()=>this.act(()=>_t(t.id,i.start_min,"confirm"),"saved")}>${s("confirm")}</button>
          <button type="button" class="btn sm ghost" ?disabled=${this.busy} data-window-reject @click=${()=>this.act(()=>_t(t.id,i.start_min,"reject"),"saved")}>${s("reject")}</button>`:c}</div>`)}</div>
      ${this.canManage&&e.mode==="learn"&&e.windows.length?o`<button type="button" class="btn sm ghost" style="margin-top:8px" ?disabled=${this.busy} data-learn-clear
          @click=${async()=>{await bt({body:s("clearConfirm"),danger:!0})&&this.act(()=>fe(t.id),"saved")}}>${s("clearLearned")}</button>`:c}
    </div>`}render(){const t=this.unit;if(!t)return c;const e=Date.now(),a=J(),r=this.stale?"unknown":t.status,i=vt[r],n=Yt(t,e,a),l=this.chartData(),h=this.hist?.stats??t.stats_24h,p=t.events.some(d=>(d.severity==="alarm"||d.severity==="warning")&&!d.ack_at),m=d=>o`<span class="sname">${Y(d,t.name)}</span>`,b=this.units.filter(d=>d.id!==t.id),w={alarm:"var(--tc-alarm)",warning:"var(--tc-warn)",info:"var(--tc-acc)"},v=[...t.events].sort((d,f)=>(d.severity==="alarm"?-1:0)-(f.severity==="alarm"?-1:0)).find(d=>d.severity==="alarm"||d.severity==="warning");return o`<sw-drawer modal open heading=${t.name} subheading=${[t.area_name,Y(t.temp_sensor_name,"")].filter(Boolean).join(" · ")} ?data-wide=${this.wide} @close=${this.onDrawerClose}>
        <span slot="action" class="hact"><span class="badge" data-look=${i}><sw-icon name=${Ut[r]} size="14"></sw-icon>${s(wt[r])}</span>
          <button type="button" class="btn icb" aria-label=${s("expand")} title=${s("expand")} aria-pressed=${String(this.wide)} data-temp-wide @click=${()=>this.toggleWide()}><sw-icon name="grid" size="16"></sw-icon></button></span>
        <div class=${this.wide?"db wide":"db"} data-temp-detail=${t.id}>
          <div class="col">
            <div class="panel" data-look=${i}><div class="headrow">${ct(t,i,t.trend,132)}
              <div style="flex:1;display:grid;gap:8px;min-inline-size:0">
                <div class="chips" style="justify-content:flex-start">${n.map(d=>o`<span class="chip" data-tone=${d.tone}><sw-icon name=${d.icon} size="12"></sw-icon>${d.text}</span>`)}</div>
                <div class="summ">
                  <div><span>${s("sensorTemp")}</span><b>${m(t.temp_sensor_name)}</b></div>
                  ${t.hvac?o`<div><span>${s("lgSetpoint")}</span><b>${g(t.hvac.setpoint)} · ${Gt(t.hvac.hvac_mode,t.hvac.hvac_action)}</b></div>`:c}
                  <div><span>${s("sensorDoor")}</span><b>${t.door?m(t.door.sensor_name):s("none")}</b></div>
                  ${t.power?o`<div><span>${s("powerSensor")}</span><b>${m(t.power.sensor_name)}${t.power.w!==null?o` · <span class="num ltr">${Math.round(t.power.w)} W</span>`:c}</b></div>`:c}
                  ${t.rules.predict_enabled!==!1&&!this.stale&&t.status!=="offline"?o`<div data-temp-predict><span>${s("predictRow")}</span><b>${t.prediction?s("predictChip",{t:g(t.prediction.threshold),m:t.prediction.eta_min}):s("predictNone")}</b></div>`:c}
                  ${t.maintenance?o`<div data-temp-maint><span>${s("maintBtn")}</span><b>${s("maintChip",{t:C(Date.parse(t.maintenance.until),a)})} · ${t.maintenance.reason}${t.maintenance.by_name?` · ${t.maintenance.by_name}`:""}</b></div>`:c}
                  <div><span>${s("rulesLbl")}</span><b>${this.rulesLine(t)}</b></div>
                </div>
              </div></div></div>
            <div class="panel"><div class="ph"><h4>${s("chartTitle")}</h4>
              <sw-segmented label=${s("chartTitle")} value=${this.range} @change=${d=>{this.range=d.detail.value,this.cross=null}}
                .options=${["24h","7d","30d"].map(d=>({value:d,label:s(d==="24h"?"r24":d==="7d"?"r7":"r30"),attrs:{"data-range":d}}))}></sw-segmented></div>
              <div class="bigchart" data-temp-chart @pointermove=${d=>l&&this.hover(d,l)} @pointerdown=${d=>l&&this.hover(d,l)} @pointerleave=${()=>{this.cross=null}}>
                ${l?se(l,this.chartW,250,a,this.cross):this.histError?o`<p class="err">${this.histError}</p>`:o`<div class="skl" style="block-size:100%"></div>`}
                ${l?this.tip(l,a):c}
              </div>
              <div class="legend"><span><i data-k="line"></i>${this.cmp.length?t.name:s("lgTemp")}</span>${(l?.overlays??[]).map((d,f)=>o`<span><i data-k=${`ov${f}`}></i>${d.name}</span>`)}<span><i data-k="out"></i>${s("lgOut")}</span><span><i data-k="band"></i>${l?.axisUnit===""?s("normHint"):s("lgBand",{lo:g(t.low),hi:g(t.high)})}</span>
                ${t.source==="climate"?o`<span><i data-k="sp"></i>${s("lgSetpoint")}</span>`:c}${t.door?o`<span><i data-k="door"></i>${s("lgDoor")}</span>`:c}${t.defrost.mode!=="none"?o`<span><i data-k="defrost"></i>${s("lgDefrost")}</span>`:c}</div>
              <div class="stat4" data-temp-stats>
                <div><span>${s("statMin")}</span><b class="num" dir="ltr">${g(h.min)}</b></div>
                <div><span>${s("statMax")}</span><b class="num" dir="ltr">${g(h.max)}</b></div>
                <div><span>${s("statAvg")}</span><b class="num" dir="ltr">${g(h.avg)}</b></div>
                <div><span>${s("statOut")}</span><b class="num" data-temp-out>${h.out_min?k(h.out_min):"0"}</b>${h.out_min_raw!==h.out_min?o`<small>${s("statOutRaw",{d:k(h.out_min_raw)})}</small>`:c}</div>
              </div>
            </div>
            <div class="panel"><h4 style="margin-block-end:10px">${s("timeline")}</h4>${this.bars(t,e)}</div>
            ${b.length?o`<div class="panel" data-temp-compare><div class="ph"><h4>${s("compare")}</h4><span class="hint">${s("compareHint")}</span></div>
              ${this.cmp.length?o`<div class="cmpbar"><span class="hint">${s("compareScale")}</span><sw-segmented label=${s("compareScale")} value=${this.cmpScale} @change=${d=>{this.cmpScale=d.detail.value,this.cross=null}}
                  .options=${[{value:"shared",label:s("scaleShared"),attrs:{"data-cmp-scale":"shared"}},{value:"norm",label:s("scaleNorm"),attrs:{"data-cmp-scale":"norm"}}]}></sw-segmented>
                <button type="button" class="btn sm ghost" data-cmp-clear @click=${()=>{this.cmp=[],this.cmpHist={}}}>${s("compareClear")}</button></div>`:c}
              <div class="cmp">${b.map(d=>o`<div class="cirow"><label class="cmpck" title=${s("compareChart")}><input type="checkbox" .checked=${this.cmp.includes(d.id)} data-cmp-pick=${d.id}
                  ?disabled=${!this.cmp.includes(d.id)&&this.cmp.length>=Nt} aria-label=${`${s("compareChart")}: ${d.name}`}
                  @change=${f=>this.toggleCompare(d.id,f.target.checked)} /></label>
                <button type="button" class="ci" data-compare=${d.id} @click=${()=>this.dispatchEvent(new CustomEvent("open-unit",{detail:d.id}))}>
                <div><b>${d.name}</b><small>${d.area_name??""}</small></div>${te(d,e,200,30)}<div class="o">${d.stats_24h.out_min?s("excursion",{d:k(d.stats_24h.out_min)}):s("inRange")}</div></button></div>`)}</div>
              <p class="hint" style="margin:6px 0 0">${s("compareMax")}</p></div>`:c}
          </div>
          <div class="col">
            ${this.explain&&this.whyEvent?o`<temp-explain .unitId=${t.id} .eventId=${this.whyEvent} @close=${()=>{this.whyEvent=""}}></temp-explain>`:c}
            <div class="panel"><div class="ringrow"><div class="ring">${ks(t,e)}</div>
              <div style="flex:1;display:grid;gap:6px"><h4>${s("ringTitle")}</h4><p class="hint" style="margin:0">${s("ringHint")}</p>
                <div class="legend"><span><i data-k="ok"></i>${s("ringOk")}</span><span><i data-k="warn"></i>${s("ringWarn")}</span><span><i data-k="alarm"></i>${s("ringAlarm")}</span><span><i data-k="none"></i>${s("ringNone")}</span></div></div></div></div>
            ${this.healthPanel(t,a)}
            ${this.doorPanel(t,a)}
            ${this.dutyPanel(t)}
            ${this.ticketsPanel(t)}
            ${this.defrostPanel(t)}
            <div class="panel"><div class="ph"><h4>${s("recent")}</h4><a class="btn sm ghost" href=${`${mt}/log?unit=${encodeURIComponent(t.id)}`} data-temp-fulllog>${s("fullLog")}</a></div>
              <div class="events" data-temp-events>${this.events.length?this.events.map(d=>o`<div class="ev" style=${`--c:${w[d.severity]}`}><time>${C(Date.parse(d.started_at),a)}</time>
                <div><i aria-hidden="true"></i>${yt(d)}${this.explain&&(d.kind==="high"||d.kind==="low")?o` <button type="button" class="btn sm ghost" data-temp-why-btn=${d.id}
                  aria-pressed=${String(this.whyEvent===d.id)} @click=${()=>{this.whyEvent=this.whyEvent===d.id?"":d.id,this.updateComplete.then(()=>this.renderRoot.querySelector("temp-explain")?.scrollIntoView({block:"nearest",behavior:"smooth"}))}}>${s("whyBtn")}</button>`:c}</div>
                <span class="chip" data-tone=${d.ended_at?"mut":"err"}>${d.ended_at?s("closed"):s("open")}</span></div>`):o`<p class="hint">${s("noRecent")}</p>`}</div></div>
          </div>
          <div class="ovs"><slot></slot>
            ${this.ticket&&ht()?o`<temp-ticket .unitId=${t.id} .eventId=${this.ticket.eventId} @close=${()=>{this.ticket=null}}
              @done=${d=>{this.ticket=null,this.dispatchEvent(new CustomEvent("changed",{detail:d.detail.message}))}}></temp-ticket>`:c}</div>
        </div>
        <div slot="footer" class="df">
          ${this.err?o`<span class="err" role="alert">${this.err}</span>`:c}
          ${this.canAck?o`<button type="button" class="btn pri" ?disabled=${!p||this.busy} data-temp-ack @click=${()=>this.act(()=>ve(t.id),"acked")}><sw-icon name="check" size="16"></sw-icon>${s("ack")}</button>
            ${t.muted_until?o`<button type="button" class="btn" ?disabled=${this.busy} data-temp-unmute @click=${()=>this.act(()=>ge(t.id),"saved")}><sw-icon name="bell" size="16"></sw-icon>${s("unmute")}</button>`:o`<button type="button" class="btn" ?disabled=${this.busy} aria-expanded=${String(this.muteOpen)} data-temp-mute @click=${()=>{this.muteOpen=!this.muteOpen}}><sw-icon name="bellOff" size="16"></sw-icon>${s("mute")}</button>`}`:c}
          ${this.canAck?t.maintenance?o`<button type="button" class="btn" ?disabled=${this.busy} data-temp-maint-end @click=${()=>this.act(()=>be(t.id),"maintEnded")}><sw-icon name="wrench" size="16"></sw-icon>${s("maintEnd")}</button>`:o`<button type="button" class="btn" ?disabled=${this.busy} aria-expanded=${String(this.maintOpen)} data-temp-maint @click=${()=>{this.maintOpen=!this.maintOpen,this.muteOpen=!1}}><sw-icon name="wrench" size="16"></sw-icon>${s("maintBtn")}</button>`:c}
          <button type="button" class="btn" data-temp-report @click=${()=>this.dispatchEvent(new CustomEvent("report",{detail:t.id}))}><sw-icon name="download" size="16"></sw-icon>${s("report")}</button>
          ${this.canAck&&ht()?o`<button type="button" class="btn" data-temp-ticket-btn @click=${()=>{this.ticket={eventId:v?.id??null}}}><sw-icon name="ticket" size="16"></sw-icon>${s("ticketBtn")}</button>`:c}
          <span class="sp"></span>
          ${this.canManage?o`<button type="button" class="btn ghost" data-temp-detail-edit @click=${()=>this.dispatchEvent(new CustomEvent("edit"))}><sw-icon name="edit" size="16"></sw-icon>${s("edit")}</button>`:c}
          ${this.muteOpen?o`<div class="pop" role="menu" data-nested-open data-temp-mutepop><div class="hd">${s("muteTitle")}</div>${t.rules.mute_includes_alarms?c:o`<div class="nt">${s("muteNote")}</div>`}
            ${Fs.map(d=>o`<button type="button" role="menuitem" data-mute=${d} @click=${()=>{this.muteOpen=!1,this.act(()=>zt(t.id,{minutes:d}),"muted",{t:C(e+d*6e4,a)})}}>${k(d)}<span class="num">${C(e+d*6e4,a)}</span></button>`)}
            ${t.defrost.windows.some(d=>d.status!=="rejected")?o`<button type="button" role="menuitem" data-mute="defrost" @click=${()=>{this.muteOpen=!1,this.act(()=>zt(t.id,{until_defrost_end:!0}),"saved")}}>${s("muteDefrost")}</button>`:c}
          </div>`:c}
          ${this.maintOpen?this.maintPop(t,a):c}
        </div>
      </sw-drawer>`}};$.styles=[X,K`
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8B): the unit's detail is the system's one drawer (sw-drawer modal: the scrim, the
       opaque surface, the title and close button on top, the actions on the bottom, focus trap, Escape, focus return, the phone's
       full-height sheet). It opens from the same side as every other drawer; the coloured ground is gone. The expand key keeps its
       behaviour: it only widens the same drawer. */
    :host { display: contents; }
    sw-drawer { --sw-drawer-modal-w: 560px; }
    sw-drawer[data-wide] { --sw-drawer-modal-w: min(1240px, 100vw); }
    .hact { display: flex; align-items: center; gap: 8px; }
    .icb { inline-size: 36px; block-size: 36px; padding: 0; justify-content: center; }
    .db { position: relative; min-inline-size: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-content: start; }
    .db.wide { grid-template-columns: minmax(0, 1.7fr) minmax(300px, 1fr); }
    /* the dialogs opened over the detail (report, edit wizard, service call) live inside the modal drawer - everything outside it is inert */
    .ovs { position: absolute; inline-size: 0; block-size: 0; }
    .col { display: grid; gap: 12px; align-content: start; min-inline-size: 0; }
    .df { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; position: relative; flex: 1; }
    .df .sp { flex: 1; }
    .df { min-inline-size: 0; }
    .df .err { flex: 1 1 100%; overflow-wrap: anywhere; }
    .headrow { display: flex; gap: 16px; align-items: center; min-inline-size: 0; }
    .headrow > * { min-inline-size: 0; }
    .headrow > .gauge { flex: none; }
    .summ { display: grid; gap: 4px; font-size: var(--sw-fs-sm); }
    .summ > div { display: flex; gap: 10px; justify-content: space-between; border-block-end: 1px solid var(--sw-border); padding-block: 5px; }
    .summ > div > span { color: var(--sw-text-2); flex: none; }
    .summ b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); text-align: end; min-inline-size: 0; overflow-wrap: anywhere; }
    .summ > div > span { overflow-wrap: anywhere; }
    .sname { overflow-wrap: anywhere; word-break: break-word; }
    .ph { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-end: 8px; }
    .ph h4 { flex: 1; }
    .bigchart { position: relative; block-size: 250px; touch-action: pan-y; min-inline-size: 0; max-inline-size: 100%; overflow: hidden; }
    .bigchart svg { inline-size: 100%; block-size: 100%; display: block; }
    .tip {
      position: absolute; pointer-events: none; transform: translate(-50%, -115%); background: var(--sw-surface-solid); border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm); padding: 6px 9px; box-shadow: var(--sw-shadow-2); font-size: var(--sw-fs-xs); white-space: nowrap; direction: ltr;
    }
    .tip b { font-size: var(--sw-fs-md); }
    .stat4 { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-block-start: 10px; }
    .stat4 > div { min-inline-size: 0; overflow-wrap: anywhere; background: var(--sw-surface-2); border-radius: var(--sw-r-md); padding: 10px 12px; display: grid; gap: 3px; }
    .stat4 span { font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-weight: var(--sw-fw-medium); }
    .stat4 b { font-size: var(--sw-fs-2xl); font-weight: 800; letter-spacing: -0.02em; line-height: 1.1; color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .stat4 small { font-size: var(--sw-fs-2xs); color: var(--sw-text-3); }
    .tlrow { display: grid; gap: 4px; margin-block-end: 10px; }
    .tlrow .lbl { display: flex; justify-content: space-between; gap: 8px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); flex-wrap: wrap; }
    .cmp { display: grid; gap: 8px; }
    .ci { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr) auto; gap: 10px; align-items: center; padding: 6px 8px; border-radius: var(--sw-r-sm); border: 0; background: transparent; font: inherit; color: inherit; text-align: start; cursor: pointer; }
    /* R5-MEDIA-ENERGY-297 (mobile-native): hover only under a pointer that hovers; the row answers the press */
    @media (hover: hover) and (pointer: fine) { .ci:hover { background: var(--sw-hover-wash); } }
    .ci:active { background: var(--sw-surface-3); }
    .ci > div { min-inline-size: 0; overflow-wrap: anywhere; }
    .ci small { display: block; color: var(--sw-text-3); font-size: var(--sw-fs-2xs); }
    .ci .spark { block-size: 30px; }
    .ci .o { font-size: var(--sw-fs-xs); color: var(--sw-text-2); white-space: nowrap; }
    .ringrow { display: flex; gap: 16px; align-items: center; min-inline-size: 0; }
    .ringrow > div:not(.ring) { min-inline-size: 0; }
    .ring { inline-size: 150px; block-size: 150px; flex: none; }
    .ring svg { inline-size: 100%; block-size: 100%; }
    .events { display: grid; }
    .ev { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 10px; align-items: center; padding-block: 8px; border-block-end: 1px solid var(--sw-border); font-size: var(--sw-fs-sm); }
    .ev > div { min-inline-size: 0; overflow-wrap: anywhere; }
    .win, .ph, .legend, .cmpbar { min-inline-size: 0; }
    .legend span { overflow-wrap: anywhere; }
    .ev time { color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .ev i { display: inline-block; inline-size: 8px; block-size: 8px; border-radius: 50%; background: var(--c, var(--sw-accent)); margin-inline-end: 6px; }
    .wins { display: grid; gap: 6px; }
    .win { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: var(--sw-fs-sm); }
    .win .w { font-variant-numeric: tabular-nums; direction: ltr; }
    .pop {
      position: absolute; inset-block-end: calc(100% + 6px); inset-inline-start: 0; background: var(--sw-menu-surface); border: 1px solid var(--sw-menu-border);
      border-radius: var(--sw-r-md); box-shadow: var(--sw-shadow-3); padding: 6px; display: grid; min-inline-size: min(220px, calc(100vw - 32px)); max-inline-size: calc(100vw - 32px); z-index: 1;
    }
    .pop .hd { padding: 6px 10px; font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); }
    .pop .nt { padding: 0 10px 6px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .pop button { display: flex; justify-content: space-between; gap: 16px; border: 0; background: transparent; padding: 8px 10px; border-radius: var(--sw-r-sm); font: inherit; color: inherit; cursor: pointer; text-align: start; }
    @media (hover: hover) and (pointer: fine) { .pop button:hover { background: var(--sw-hover-wash); } }
    .pop button:active { background: var(--sw-surface-3); }
    ${et}
    /* phase 3 */
    .summ.hl b[data-bad='true'] { color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .warnline { color: var(--sw-warning-text) !important; }
    .fx { display: grid; gap: 2px; margin-block-start: 8px; }
    .fxr { display: grid; grid-template-columns: auto auto 1fr; gap: 12px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .bars { display: flex; align-items: flex-end; gap: 4px; block-size: 46px; margin-block-start: 10px; }
    .bars span { flex: 1; block-size: 100%; display: flex; align-items: flex-end; background: var(--sw-surface-2); border-radius: var(--sw-r-2xs); overflow: hidden; }
    .bars i { display: block; inline-size: 100%; background: var(--tc-acc); opacity: 0.7; }
    .cmpbar { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-block-end: 8px; }
    .cirow { display: flex; align-items: center; gap: 4px; }
    .cirow .ci { flex: 1; min-inline-size: 0; }
    .cmpck { display: grid; place-items: center; inline-size: 32px; block-size: 32px; flex: none; }
    .cmpck input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .ev.tk { text-decoration: none; color: inherit; }
    .pop.maint { min-inline-size: min(320px, calc(100vw - 32px)); gap: 8px; padding: 10px; }
    .pop .mf { display: grid; gap: 4px; font-size: var(--sw-fs-sm); }
    .pop .in { min-block-size: var(--sw-ctl-h-md); border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); padding: 0 10px; font: inherit; }
    .pop.maint > .btn { justify-self: start; }
    @media (max-width: 900px) {
      .db.wide { grid-template-columns: minmax(0, 1fr); }
    }
    @media (max-width: 600px) {
      .headrow { flex-direction: column; align-items: stretch; }
      .headrow > .gauge { align-self: center; }
      .stat4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .ringrow { flex-direction: column; }
    }
  `];y([z({attribute:!1})],$.prototype,"unit",2);y([z({attribute:!1})],$.prototype,"units",2);y([z({type:Boolean})],$.prototype,"canAck",2);y([z({type:Boolean})],$.prototype,"canManage",2);y([z({type:Boolean})],$.prototype,"stale",2);y([z({type:Boolean})],$.prototype,"explain",2);y([u()],$.prototype,"range",2);y([u()],$.prototype,"hist",2);y([u()],$.prototype,"histError",2);y([u()],$.prototype,"events",2);y([u()],$.prototype,"wide",2);y([u()],$.prototype,"muteOpen",2);y([u()],$.prototype,"busy",2);y([u()],$.prototype,"err",2);y([u()],$.prototype,"chartW",2);y([u()],$.prototype,"cross",2);y([u()],$.prototype,"maintOpen",2);y([u()],$.prototype,"maintReason",2);y([u()],$.prototype,"maintMin",2);y([u()],$.prototype,"ticket",2);y([u()],$.prototype,"cmp",2);y([u()],$.prototype,"cmpScale",2);y([u()],$.prototype,"cmpHist",2);y([u()],$.prototype,"whyEvent",2);y([we(".bigchart")],$.prototype,"chartBox",2);$=y([Q("temp-detail")],$);var Ps=Object.defineProperty,As=Object.getOwnPropertyDescriptor,T=(t,e,a,r)=>{for(var i=r>1?void 0:r?As(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Ps(e,a,i),i};const qs=[["viewer",nt("צופים")],["operator",nt("מפעילים")],["site_admin",nt("מנהלי אתר")],["system_admin",nt("מנהלי מערכת")]];let O=class extends V{constructor(){super(...arguments),this.unitId=null,this.step=1,this.d=ws(),this.meta=null,this.temps=[],this.doors=[],this.powers=[],this.qp="",this.users=[],this.groups=[],this.qt="",this.qd="",this.qu="",this.err="",this.busy=!1}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){super.disconnectedCallback()}async load(){try{const[t,e,a]=await Promise.all([xe(),ut("temp"),ut("door")]);this.meta=t,this.temps=e.items,this.doors=a.items,ut("power").then(i=>this.powers=i.items).catch(()=>this.powers=[]);const r=this.unitId?t.units.find(i=>i.id===this.unitId):null;r&&(this.d=fs(r))}catch(t){this.err=S(t)}Ue().then(t=>this.users=t.users.filter(e=>e.active)).catch(()=>{}),Ge().then(t=>this.groups=t.groups).catch(()=>{})}close(){this.dispatchEvent(new CustomEvent("close"))}get defaults(){return this.meta?.defaults??{}}get isClimate(){return this.d.temp_entity_id.startsWith("climate.")}patch(t){this.d={...this.d,...t}}rule(t){return vs(this.d,this.defaults,t)}setRule(t,e){this.d=gs(this.d,this.defaults,t,e)}num(t){return Number(t.target.value)}go(t){if(t>this.step)for(let e=this.step;e<t;e++){const a=It(this.d,e);if(a){this.err=s(a),this.step=e;return}}this.err="",this.step=t}async save(){const t=It(this.d,0);if(t){this.err=s(t);return}this.busy=!0,this.err="";try{this.d.id?await ye(this.d.id,Tt(this.d)):await ke(Tt(this.d)),this.dispatchEvent(new CustomEvent("saved",{detail:s("saved")}))}catch(e){this.err=S(e)}finally{this.busy=!1}}async removeUnit(){if(!(!this.d.id||!await bt({body:s("removeConfirm",{name:this.d.name}),danger:!0}))){this.busy=!0;try{await _e(this.d.id),this.dispatchEvent(new CustomEvent("removed",{detail:s("saved")}))}catch(t){this.err=S(t)}finally{this.busy=!1}}}pickTemp(t){const e=t.group==="climate",a={temp_entity_id:t.entity_id};this.d.name.trim()||(a.name=Y(t.name,"")),e&&!this.d.id&&(a.band_mode="setpoint",a.kind="room",a.defrost_mode="none",t.setpoint!==null&&(a.low=Math.round(t.setpoint-2),a.high=Math.round(t.setpoint+2))),this.patch(a)}sensorList(t){const e=(t==="temp"?this.qt:this.qd).trim().toLowerCase(),a=(t==="temp"?this.temps:this.doors).filter(h=>!e||h.name.toLowerCase().includes(e)||h.entity_id.includes(e)||(h.area_name??"").toLowerCase().includes(e)),r=t==="temp"?this.d.temp_entity_id:this.d.door_entity_id,i=h=>o`<button type="button" class="sopt" role="option" aria-selected=${String(r===h.entity_id)} data-cand=${h.entity_id}
        @click=${()=>t==="temp"?this.pickTemp(h):this.patch({door_entity_id:h.entity_id})}>
      <sw-icon name=${t==="door"?"door":h.group==="climate"?"fan":"thermometer"} size="16"></sw-icon>
      <span class="tx"><span class="nm">${Y(h.name,h.area_name??"")}${h.area_name?o` <span class="def">· ${h.area_name}</span>`:c}</span></span>
      <span class="lv">${t==="door"?h.state==="on"?s("doorOpenWord"):h.state==="off"?s("doorClosedWord"):"":h.value===null?s("disconnected"):`${U(h.value)}°${h.setpoint!==null?` → ${U(h.setpoint)}°`:""}`}</span></button>`;if(t==="door")return o`<div class="slist" role="listbox" aria-label=${s("doorSensor")} data-door-list>
        <button type="button" class="sopt" role="option" aria-selected=${String(!this.d.door_entity_id)} data-cand="" @click=${()=>this.patch({door_entity_id:null,door_invert:!1})}>
          <sw-icon name="close" size="16"></sw-icon><span class="tx"><span class="nm">${s("noDoorSensor")}</span></span></button>
        ${a.map(i)}</div>`;const n=a.filter(h=>h.group==="sensor"),l=a.filter(h=>h.group==="climate");return o`<div class="slist" role="listbox" aria-label=${s("tempSensor")} data-temp-list>
      ${n.length?o`<div class="grp" data-grp="sensor">${s("groupSensors")}</div>${n.map(i)}`:c}
      ${l.length?o`<div class="grp" data-grp="climate">${s("groupClimate")}</div>${l.map(i)}`:c}
      ${a.length?c:o`<p class="hint" style="padding:10px">${s("noSensors")}</p>`}</div>`}step1(){const t=this.doors.find(a=>a.entity_id===this.d.door_entity_id),e=t?.state?t.state==="on"!==this.d.door_invert?s("doorOpenWord"):s("doorClosedWord"):"";return o`<div class="f2">
        <div class="field"><label for="w-name">${s("name")}</label><input id="w-name" class="in" .value=${this.d.name} placeholder=${s("namePh")} maxlength="60"
          @input=${a=>this.patch({name:a.target.value})} data-w-name /></div>
        <div class="field"><label for="w-area">${s("area")}</label><select id="w-area" class="in" @change=${a=>this.patch({area_id:a.target.value||null})} data-w-area>
          <option value="" ?selected=${!this.d.area_id}>${s("noArea")}</option>
          ${(this.meta?.areas??[]).map(a=>o`<option value=${a.area_id} ?selected=${this.d.area_id===a.area_id}>${a.name}${a.floor_name?` · ${a.floor_name}`:""}</option>`)}</select></div>
      </div>
      <div class="field"><label for="w-kind">${s("kind")}</label><select id="w-kind" class="in" @change=${a=>this.patch({kind:a.target.value})} data-w-kind>
        ${(this.meta?.kinds??[]).map(a=>o`<option value=${a} ?selected=${this.d.kind===a}>${s(Dt[a])}</option>`)}</select></div>
      <div class="field"><span class="lbl">${s("tempSensor")} <span class="chip" data-tone="err">${s("required")}</span></span>
        <input class="in" type="search" placeholder=${s("searchTemp")} .value=${this.qt} @input=${a=>{this.qt=a.target.value}} aria-label=${s("searchTemp")} />
        ${this.sensorList("temp")}<span class="hint">${s("tempHint")}${this.isClimate?o` · ${s("climateHint")}`:c}</span></div>
      <div class="field"><span class="lbl">${s("doorSensor")} <span class="chip">${s("optional")}</span></span>
        <input class="in" type="search" placeholder=${s("searchDoor")} .value=${this.qd} @input=${a=>{this.qd=a.target.value}} aria-label=${s("searchDoor")} />
        ${this.sensorList("door")}
        ${this.d.door_entity_id?o`<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("invert")} .checked=${this.d.door_invert}
            @change=${a=>this.patch({door_invert:E(a)})} data-w-invert></sw-toggle><span>${s("invert")}</span></label>${e?o`<span class="hint">${s("doorNow",{s:e})}</span>`:c}</div>`:c}</div>
      ${this.powers.length||this.d.power_entity_id?this.powerField():c}`}powerField(){const t=this.qp.trim().toLowerCase(),e=this.powers.filter(r=>!t||r.name.toLowerCase().includes(t)||r.entity_id.includes(t)||(r.area_name??"").toLowerCase().includes(t)),a=this.d.power_entity_id;return o`<div class="field" data-w-power><span class="lbl">${s("powerSensor")} <span class="chip">${s("optional")}</span></span>
      <input class="in" type="search" placeholder=${s("searchPower")} .value=${this.qp} @input=${r=>{this.qp=r.target.value}} aria-label=${s("searchPower")} />
      <div class="slist" role="listbox" aria-label=${s("powerSensor")} data-power-list>
        <button type="button" class="sopt" role="option" aria-selected=${String(!a)} data-cand="" @click=${()=>this.patch({power_entity_id:null})}>
          <sw-icon name="close" size="16"></sw-icon><span class="tx"><span class="nm">${s("noPowerSensor")}</span></span></button>
        ${e.map(r=>o`<button type="button" class="sopt" role="option" aria-selected=${String(a===r.entity_id)} data-cand=${r.entity_id} @click=${()=>this.patch({power_entity_id:r.entity_id})}>
          <sw-icon name="power" size="16"></sw-icon><span class="tx"><span class="nm">${Y(r.name,r.area_name??"")}${r.area_name?o` <span class="def">· ${r.area_name}</span>`:c}</span></span>
          <span class="lv">${r.watts===null||r.watts===void 0?s("disconnected"):`${Math.round(r.watts)} W`}</span></button>`)}</div>
      <span class="hint">${s("powerHint")}</span>
      ${a?o`<label class="sw">${s("compressorOnW")}<input class="in n" type="number" step="1" min="0.5" max="5000" .value=${String(this.rule("compressor_on_w"))}
        @change=${r=>this.setRule("compressor_on_w",Math.max(.5,this.num(r)))} data-w-onw /></label>`:c}</div>`}check(t,e){return o`<label class="sw" data-w-rule=${t}><sw-toggle size="sm" labelHidden in-label label=${s(e)} .checked=${this.rule(t)} @change=${a=>this.setRule(t,E(a))}></sw-toggle>${s(e)}
      ${t in this.d.rules?o`<span class="def">${s("fromDefault",{v:String(this.defaults[t])})}</span>`:c}</label>`}numRule(t,e,a,r,i=1){return o`<label class="sw" data-w-rule=${t}>${s(e)}<input class="in n" type="number" min=${a} max=${r} step=${i} .value=${String(this.rule(t))}
      @change=${n=>this.setRule(t,Math.max(a,Math.min(r,i===1?Math.round(this.num(n)):this.num(n))))} />
      ${t in this.d.rules?o`<span class="def">${s("fromDefault",{v:String(this.defaults[t])})}</span>`:c}</label>`}phase3Rules(){const t=this.d;return o`<details class="field more" data-w-phase3><summary class="lbl">${s("phase3Title")}</summary><div style="display:grid;gap:8px;padding-block-start:8px">
      ${this.check("predict_enabled","predictEnabled")}
      ${this.rule("predict_enabled")?o`${this.numRule("predict_horizon_min","predictHorizon",5,240)}${this.check("predict_warn","predictWarn")}${this.rule("predict_warn")?this.numRule("predict_warn_min","predictWarnMin",5,240):c}`:c}
      ${this.check("escalation_enabled","escalationUnit")}
      ${this.check("maintenance_includes_alarms","maintAlarms")}
      ${this.numRule("maintenance_max_min","maintMax",15,1440)}
      ${this.check("health_warn","healthWarn")}
      ${this.numRule("battery_low_pct","batteryLow",5,60)}
      ${this.numRule("frozen_min","frozenMin",0,2880)}
      ${t.door_entity_id?o`${this.check("recovery_alert","recoveryAlert")}${this.numRule("recovery_slow_min","recoverySlow",5,240)}`:c}
      ${t.power_entity_id?o`${this.check("duty_alert","dutyAlert")}${this.numRule("duty_rise_pts","dutyRise",5,80)}`:c}
    </div></details>`}ruleRow(t,e,a,r,i,n){const l=this.rule(t),h=this.defaults[e];return o`<div class="rule" ?data-off=${!l} data-rule=${t}><label class="sw"><sw-toggle size="sm" labelHidden in-label .checked=${l} label=${s(a)} @change=${p=>this.setRule(t,E(p))}></sw-toggle></label>
      <div class="txt"><sw-icon name=${i} size="16"></sw-icon>${s(a)}<input class="in n" type="number" min="0" max="1440" .value=${String(this.rule(e))} aria-label=${s("minutes")}
        @change=${p=>this.setRule(e,Math.max(0,Math.round(this.num(p))))} data-rule-min=${e} />${s("minutes")}
        <span class="chip" data-tone=${r==="alarm"?"err":"warn"}>${s(r==="alarm"?"chipAlarm":"chipWarn")}</span>${n??c}
        ${e in this.d.rules?o`<span class="def">${s("fromDefault",{v:String(h)})}</span>`:c}</div></div>`}step2(){const t=this.d,e=this.meta?.templates??{},a={low:t.low,high:t.high,value:null,value_last:null};return o`<div class="gprev">${ct(a,"ok",null,120)}
        <div style="flex:1;display:grid;gap:10px">
          ${this.isClimate?o`<div class="field"><span class="lbl">${s("bandMode")}</span><sw-segmented value=${t.band_mode} @change=${r=>this.patch({band_mode:r.detail.value})}
            .options=${[{value:"fixed",label:s("bandFixed"),attrs:{"data-band":"fixed"}},{value:"setpoint",label:s("bandSetpoint"),attrs:{"data-band":"setpoint"}}]}></sw-segmented>
            ${t.band_mode==="setpoint"?o`<label class="sw">${s("tolerance")}<input class="in n" type="number" step="0.5" min="0.1" max="20" .value=${String(this.rule("setpoint_tolerance"))}
                @change=${r=>this.setRule("setpoint_tolerance",this.num(r))} data-w-tol /></label><span class="hint">${s("bandSetpointHint",{v:`±${this.rule("setpoint_tolerance")}°`})}</span>`:c}</div>`:c}
          <div class="f2">
            <div class="field"><label for="w-low">${s("low")}</label><input id="w-low" class="in" type="number" step="0.5" .value=${String(t.low)} @change=${r=>this.patch({low:this.num(r)})} data-w-low /></div>
            <div class="field"><label for="w-high">${s("high")}</label><input id="w-high" class="in" type="number" step="0.5" .value=${String(t.high)} @change=${r=>this.patch({high:this.num(r)})} data-w-high /></div>
          </div>
          <div class="tpl"><span class="hint">${s("templates")}</span>${Object.entries(e).map(([r,i])=>o`<button type="button" class="btn sm ghost" data-tpl=${r}
            @click=${()=>this.patch({low:i[0],high:i[1],kind:r})}>${s(Dt[r])} ${g(i[0])}–${g(i[1])}</button>`)}</div>
        </div></div>
      <div class="field"><span class="lbl">${s("rulesTitle")}</span><div style="display:grid;gap:8px">
        ${t.door_entity_id?this.ruleRow("door_alarm","door_alarm_min","ruleDoor","alarm","doorOpen"):c}
        ${this.ruleRow("high_alarm","high_alarm_min","ruleHigh","alarm","arrowUp",o`<span class="hint">· ${s("ruleWarnNow")}</span>`)}
        ${this.ruleRow("low_alarm","low_alarm_min","ruleLow","alarm","snow")}
        ${this.ruleRow("offline_warn","offline_min","ruleOffline","warn","offline")}
        <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("ruleWarnNow")} .checked=${this.rule("warn_on_excursion")} @change=${r=>this.setRule("warn_on_excursion",E(r))} data-w-warnnow></sw-toggle><span>${s("ruleWarnNow")}</span></label>
        ${this.isClimate?o`<label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("alertWhenOff")} .checked=${this.rule("alert_when_off")} @change=${r=>this.setRule("alert_when_off",E(r))} data-w-whenoff></sw-toggle><span>${s("alertWhenOff")}</span></label><span class="hint">${s("offHint")}</span>`:c}
      </div></div>`}step3(){const t=this.d,e=(n,l,h)=>h?[...new Set([...n,l])]:n.filter(p=>p!==l),a=this.qu.trim().toLowerCase(),r=this.users.filter(n=>!a||n.name.toLowerCase().includes(a)||n.username.toLowerCase().includes(a)).slice(0,80),i=this.rule("defrost_hard_margin");return o`<div class="field"><span class="lbl">${s("who")}</span>
        <sw-segmented value=${t.ownRecipients?"own":"default"} @change=${n=>this.patch({ownRecipients:n.detail.value==="own"})}
          .options=${[{value:"default",label:s("whoDefault"),attrs:{"data-who":"default"}},{value:"own",label:s("whoOwn"),attrs:{"data-who":"own"}}]}></sw-segmented>
        ${t.ownRecipients?o`<div style="display:grid;gap:8px">
          <span class="hint">${s("roles")}</span><div class="opts">${qs.map(([n,l])=>o`<label class="sw"><input type="checkbox" .checked=${t.recipients.roles.includes(n)}
            @change=${h=>this.patch({recipients:{...t.recipients,roles:e(t.recipients.roles,n,h.target.checked)}})} />${l}</label>`)}</div>
          ${this.users.length?o`<span class="hint">${s("users")}</span><input class="in" type="search" .value=${this.qu} @input=${n=>{this.qu=n.target.value}} aria-label=${s("users")} />
            <div class="opts scroll">${r.map(n=>o`<label class="sw"><input type="checkbox" .checked=${t.recipients.users.includes(n.id)}
              @change=${l=>this.patch({recipients:{...t.recipients,users:e(t.recipients.users,n.id,l.target.checked)}})} />${n.name||n.username}</label>`)}</div>`:c}
          ${this.groups.length?o`<span class="hint">${s("groups")}</span><div class="opts">${this.groups.map(n=>o`<label class="sw"><input type="checkbox" .checked=${t.recipients.groups.includes(n.id)}
              @change=${l=>this.patch({recipients:{...t.recipients,groups:e(t.recipients.groups,n.id,l.target.checked)}})} />${n.name}</label>`)}</div>`:c}
        </div>`:c}</div>
      <div class="field"><span class="lbl">${s("quiet")}</span><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("quiet")} .checked=${this.rule("quiet_enabled")} @change=${n=>this.setRule("quiet_enabled",E(n))} data-w-quiet></sw-toggle></label>
        <input class="in" style="inline-size:auto" type="time" lang=${tt()} .value=${this.rule("quiet_from")} ?disabled=${!this.rule("quiet_enabled")} @change=${n=>this.setRule("quiet_from",n.target.value)} aria-label=${s("start")} />
        <span>${s("to")}</span>
        <input class="in" style="inline-size:auto" type="time" lang=${tt()} .value=${this.rule("quiet_to")} ?disabled=${!this.rule("quiet_enabled")} @change=${n=>this.setRule("quiet_to",n.target.value)} aria-label=${s("to")} /></div></div>
      <div class="field" data-w-holds><label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("alertsEnabled")} .checked=${this.rule("alerts_enabled")} @change=${n=>this.setRule("alerts_enabled",E(n))} data-w-alerts></sw-toggle>${s("alertsEnabled")}</label>
        <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("quietAlarms")} .checked=${this.rule("quiet_includes_alarms")} @change=${n=>this.setRule("quiet_includes_alarms",E(n))}></sw-toggle>${s("quietAlarms")}</label>
        <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("muteAlarms")} .checked=${this.rule("mute_includes_alarms")} @change=${n=>this.setRule("mute_includes_alarms",E(n))}></sw-toggle>${s("muteAlarms")}</label>
        <span class="hint">${s("alarmsNever")}</span></div>
      ${this.phase3Rules()}
      <div class="field"><span class="lbl">${s("defrost")}</span>
        <sw-segmented data-w-defrost value=${t.defrost_mode}
          @change=${n=>{const l=n.detail.value;this.patch({defrost_mode:l,defrost_windows:l==="fixed"&&!t.defrost_windows.length?[{start:"03:00",minutes:30}]:t.defrost_windows})}}
          .options=${["learn","fixed","none"].map(n=>({value:n,label:s(n==="learn"?"modeLearn":n==="fixed"?"modeFixed":"modeNone"),attrs:{"data-mode":n}}))}></sw-segmented>
        <span class="hint">${s(t.defrost_mode==="learn"?"defrostLearnHint":t.defrost_mode==="fixed"?"defrostFixedHint":"defrostNoneHint")}</span>
        ${t.defrost_mode==="fixed"?o`<div style="display:grid;gap:6px">${t.defrost_windows.map((n,l)=>o`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap" data-w-window=${l}>
            <input class="in" style="inline-size:auto" type="time" lang=${tt()} .value=${n.start} aria-label=${s("start")} @change=${h=>this.patch({defrost_windows:t.defrost_windows.map((p,m)=>m===l?{...p,start:h.target.value}:p)})} />
            <span>${s("duration")}</span><input class="in n" type="number" min="5" max="180" .value=${String(n.minutes)} aria-label=${s("duration")}
              @change=${h=>this.patch({defrost_windows:t.defrost_windows.map((p,m)=>m===l?{...p,minutes:Math.max(5,Math.min(180,Math.round(this.num(h))))}:p)})} />
            <button type="button" class="btn sm ghost" aria-label=${s("removeWindow")} @click=${()=>this.patch({defrost_windows:t.defrost_windows.filter((h,p)=>p!==l)})}><sw-icon name="close" size="14"></sw-icon></button></div>`)}
          ${t.defrost_windows.length<6?o`<button type="button" class="btn sm" style="justify-self:start" @click=${()=>this.patch({defrost_windows:[...t.defrost_windows,{start:"15:00",minutes:30}]})}><sw-icon name="plus" size="14"></sw-icon>${s("addWindow")}</button>`:c}</div>`:c}
        ${t.defrost_mode!=="none"?o`<label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("excludeStats")} .checked=${this.rule("exclude_defrost_stats")} @change=${n=>this.setRule("exclude_defrost_stats",E(n))} data-w-exclude></sw-toggle><span>${s("excludeStats")}</span></label>
          <label class="sw">${s("hardMargin")}<input class="in n" type="number" step="0.5" min="0" max="50" .value=${String(i)} @change=${n=>this.setRule("defrost_hard_margin",this.num(n))} data-w-hard /></label>
          <span class="hint">${s("hardMax",{v:g((t.band_mode==="setpoint"&&this.isClimate,t.high+i))})}</span>`:c}</div>`}step4(){const t=this.d,e=this.temps.find(n=>n.entity_id===t.temp_entity_id),a=this.doors.find(n=>n.entity_id===t.door_entity_id),r={low:t.low,high:t.high,value:e?.value??null,value_last:null},i=t.defrost_mode==="learn"?s("modeLearn"):t.defrost_mode==="none"?s("modeNone"):t.defrost_windows.map(n=>`${n.start} · ${n.minutes}′`).join(", ");return o`<div class="gprev">${ct(r,"ok",null,130)}<div class="summ" data-w-summary>
        <div><span>${s("name")}</span><b>${t.name||"—"}</b></div>
        <div><span>${s("tempSensor")}</span><b>${Y(e?.name,t.name)}</b></div>
        <div><span>${s("doorSensor")}</span><b>${a?Y(a.name,t.name):s("none")}${a&&t.door_invert?" ⇄":""}</b></div>
        ${t.power_entity_id?o`<div><span>${s("powerSensor")}</span><b>${this.powers.find(n=>n.entity_id===t.power_entity_id)?.name??t.name}</b></div>`:c}
        <div><span>${s("bandMode")}</span><b dir="ltr">${this.isClimate&&t.band_mode==="setpoint"?`${s("bandSetpoint")} ±${this.rule("setpoint_tolerance")}°`:`${g(t.low)} – ${g(t.high)}`}</b></div>
        <div><span>${s("rulesTitle")}</span><b>${[this.rule("high_alarm")?`↑ ${this.rule("high_alarm_min")}′`:"",this.rule("low_alarm")?`↓ ${this.rule("low_alarm_min")}′`:"",t.door_entity_id&&this.rule("door_alarm")?`${s("kDoor")} ${this.rule("door_alarm_min")}′`:""].filter(Boolean).join(" · ")}</b></div>
        <div><span>${s("who")}</span><b>${t.ownRecipients?s("whoOwn"):s("whoDefault")}</b></div>
        <div><span>${s("defrost")}</span><b>${i}</b></div>
        ${t.id?o`<div><span>${s("enabled")}</span><b><label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("enabled")} .checked=${t.enabled} @change=${n=>this.patch({enabled:E(n)})} data-w-enabled></sw-toggle></label></b></div>`:c}
      </div></div>
      <div class="banner"><sw-icon name="check" size="16"></sw-icon><span>${s("summaryBanner")}</span></div>`}render(){const t=["step1","step2","step3","step4"];return o`<sw-dialog open wide heading=${this.unitId?s("wizEdit"):s("wizNew")} data-temp-wizard-dialog @close=${e=>{e.stopPropagation(),this.close()}}>
        <div class="steps">${t.map((e,a)=>o`<button type="button" aria-current=${this.step===a+1?"step":"false"} ?data-done=${this.step>a+1} data-step=${a+1}
          @click=${()=>this.go(a+1)}><i></i>${a+1} · ${s(e)}</button>`)}</div>
        <div class="wb" data-temp-wizard data-w-step=${this.step}>
          ${!this.meta&&!this.err?o`<div class="skl" style="block-size:200px"></div>`:this.step===1?this.step1():this.step===2?this.step2():this.step===3?this.step3():this.step4()}
        </div>
        <div slot="footer" class="wf">
          ${this.step>1?o`<button type="button" class="btn" @click=${()=>this.go(this.step-1)} data-w-prev><sw-icon name="chevron" size="16"></sw-icon>${s("prev")}</button>`:c}
          ${this.d.id&&this.step===4?o`<button type="button" class="btn ghost" ?disabled=${this.busy} @click=${()=>this.removeUnit()} data-w-remove><sw-icon name="trash" size="16"></sw-icon>${s("remove")}</button>`:c}
          <span class="sp"></span>${this.err?o`<span class="err" role="alert" data-w-err>${this.err}</span>`:c}
          <button type="button" class="btn ghost" @click=${()=>this.close()}>${s("cancel")}</button>
          ${this.step<4?o`<button type="button" class="btn pri" @click=${()=>this.go(this.step+1)} data-w-next>${s("next")}<sw-icon name="chevronBack" size="16"></sw-icon></button>`:o`<button type="button" class="btn pri" ?disabled=${this.busy} @click=${()=>this.save()} data-w-save><sw-icon name="check" size="16"></sw-icon>${this.d.id?s("save"):s("create")}</button>`}
        </div>
      </sw-dialog>`}};O.styles=[X,K`
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the system's one dialog (sw-dialog: the scrim, the opaque centred box, the title
       and the close button on top, the actions on the bottom, focus trap, Escape, focus return, the phone's bottom sheet). */
    :host { display: contents; }
    /* the steps stay in view while the step's form scrolls under them */
    .steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding-block: 2px 10px; position: sticky; inset-block-start: 0; z-index: 1; background: var(--sw-menu-surface); }
    .steps button { border: 0; background: transparent; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text-2); text-align: start; padding: 0; cursor: pointer; display: grid; gap: 6px; }
    .steps i { display: block; block-size: 6px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); transition: background-color var(--sw-t-med) var(--sw-ease); }
    .steps button[aria-current='step'] { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .steps button[aria-current='step'] i, .steps button[data-done] i { background: var(--sw-accent); }
    .wb { display: grid; gap: 14px; align-content: start; }
    .wf { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; flex: 1; min-inline-size: 0; }
    .wf .sp { flex: 1; }
    .f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .field { display: grid; gap: 6px; min-inline-size: 0; }
    .field > label, .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .in {
      min-block-size: var(--sw-ctl-h-md); border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text);
      padding: 0 12px; font: inherit; box-sizing: border-box; inline-size: 100%;
    }
    .in:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 1px; }
    .in.n { inline-size: 76px; text-align: center; min-block-size: 32px; padding: 0 6px; }
    .slist { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); max-block-size: 230px; overflow: auto; background: var(--sw-surface); }
    .grp { padding: 6px 12px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); background: var(--sw-surface-2); position: sticky; inset-block-start: 0; }
    .sopt {
      display: flex; align-items: center; gap: 10px; inline-size: 100%; border: 0; border-block-end: 1px solid var(--sw-border); background: transparent; padding: 8px 12px;
      font: inherit; color: inherit; text-align: start; cursor: pointer;
    }
    .sopt[aria-selected='true'] { background: var(--sw-accent-soft); }
    .sopt .tx { flex: 1; min-inline-size: 0; display: grid; }
    .sopt .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .sopt .lv { font-variant-numeric: tabular-nums; color: var(--sw-text-2); white-space: nowrap; direction: ltr; }
    .sw { display: inline-flex; align-items: center; gap: 8px; font-size: var(--sw-fs-sm); cursor: pointer; }
    .sw input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .rule { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: 0; border-radius: var(--sw-r-md); background: var(--sw-surface-2); flex-wrap: wrap; }
    .rule .txt { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex: 1; font-size: var(--sw-fs-sm); }
    .rule[data-off] .txt { opacity: 0.55; }
    .tpl { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .gprev { display: flex; gap: 16px; align-items: center; }
    .opts { display: flex; flex-wrap: wrap; gap: 6px 16px; }
    .opts.scroll { max-block-size: 160px; overflow: auto; }
    .summ { display: grid; gap: 4px; font-size: var(--sw-fs-sm); flex: 1; }
    .summ > div { display: flex; justify-content: space-between; gap: 10px; border-block-end: 1px solid var(--sw-border); padding-block: 5px; }
    .summ span { color: var(--sw-text-2); }
    .banner { display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: var(--sw-r-md); background: var(--sw-accent-soft); color: var(--sw-accent-text); font-size: var(--sw-fs-sm); }
    ${et}
    .def { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    details.more { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); padding: 10px 12px; background: var(--sw-surface); }
    details.more > summary { cursor: pointer; list-style-position: inside; }
    @media (max-width: 600px) {
      .f2 { grid-template-columns: 1fr; }
      .steps button { font-size: var(--sw-fs-xs); }
      .gprev { flex-direction: column; }
    }
  `];T([z()],O.prototype,"unitId",2);T([u()],O.prototype,"step",2);T([u()],O.prototype,"d",2);T([u()],O.prototype,"meta",2);T([u()],O.prototype,"temps",2);T([u()],O.prototype,"doors",2);T([u()],O.prototype,"powers",2);T([u()],O.prototype,"qp",2);T([u()],O.prototype,"users",2);T([u()],O.prototype,"groups",2);T([u()],O.prototype,"qt",2);T([u()],O.prototype,"qd",2);T([u()],O.prototype,"qu",2);T([u()],O.prototype,"err",2);T([u()],O.prototype,"busy",2);O=T([Q("temp-wizard")],O);var Ns=Object.defineProperty,Hs=Object.getOwnPropertyDescriptor,B=(t,e,a,r)=>{for(var i=r>1?void 0:r?Hs(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Ns(e,a,i),i};const Ws=200;let N=class extends V{constructor(){super(...arguments),this.units=[],this.unitFilter="",this.canSend=!1,this.q={range:"24h"},this.rows=[],this.total=0,this.error="",this.loading=!0,this.busy=!1,this.started=!1}updated(){this.started||(this.started=!0,this.unitFilter&&(this.q={...this.q,unit:this.unitFilter}),this.load(!1))}async load(t){this.loading=!0;try{const e=await jt({...this.q,limit:Ws,offset:t?this.rows.length:0});this.rows=t?[...this.rows,...e.events]:e.events,this.total=e.total,this.error=""}catch(e){this.error=S(e)}finally{this.loading=!1}}set(t){this.q={...this.q,...t},this.load(!1)}async csv(){this.busy=!0;try{await ze(this.q,dt()==="en"?"en":"he")}catch(t){this.error=`${s("csvError")}: ${S(t)}`}finally{this.busy=!1}}columns(t,e){const a=J(),r=n=>n==="alarm"?"bad":n==="warning"?"warn":"info",i=n=>{const l=new Date(n);return t-l.getTime()>20*36e5?`${gt(l)} `:""};return[{key:"started_at",label:s("colTime"),render:n=>o`<span class="num">${i(n.started_at)}${C(Date.parse(n.started_at),a)}</span>`},{key:"unit",label:s("colUnit"),render:n=>o`<span class="t1">${n.unit_name??""}</span><span class="t2">${e.get(n.unit_id)??""}</span>`},{key:"event",label:s("colEvent"),render:n=>o`${yt(n)}${Ft(n)?o`<span class="t2">${Ft(n)}</span>`:c}`},{key:"severity",label:s("colSev"),kind:"status",render:n=>o`<span class="chip" data-tone=${r(n.severity)}>${s(n.severity==="alarm"?"sevAlarm":n.severity==="warning"?"sevWarning":"sevInfo")}</span>`},{key:"value",label:s("colValue"),hideBelow:"phone",render:n=>o`<span class="num">${us(n)}</span>`},{key:"duration",label:s("colDur"),hideBelow:"phone",render:n=>o`<span class="num">${ms(n,t)}</span>`},{key:"status",label:s("colStatus"),kind:"status",render:n=>o`<span class="chip" data-tone=${n.ended_at?c:"bad"}>${n.ended_at?s("closed"):s("open")}</span>`}]}render(){const t=Date.now(),e=new Map(this.units.map(a=>[a.id,a.area_name??""]));return o`<div class="top lead-head"><div><h1>${s("logTitle")}</h1><p class="sub">${s("logSub")}</p></div><span class="sp"></span>
        <div class="meta">
          <button type="button" class="btn" data-temp-back @click=${()=>this.dispatchEvent(new CustomEvent("back"))}><sw-icon name="chevronBack" size="16"></sw-icon>${s("back")}</button>
          <button type="button" class="btn" ?disabled=${this.busy} data-temp-csv @click=${()=>this.csv()}><sw-icon name="download" size="16"></sw-icon>${s("csv")}</button>
          ${this.canSend?o`<button type="button" class="btn" data-temp-log-wa @click=${()=>this.dispatchEvent(new CustomEvent("whatsapp",{detail:this.q.unit?[this.q.unit]:this.units.map(a=>a.id)}))}><sw-icon name="share" size="16"></sw-icon>WhatsApp</button>`:c}
          <button type="button" class="btn" data-temp-log-pdf @click=${()=>this.dispatchEvent(new CustomEvent("report",{detail:this.q.unit?[this.q.unit]:this.units.map(a=>a.id)}))}><sw-icon name="download" size="16"></sw-icon>${s("report")}</button>
        </div></div>
      <div class="tcard">
        <div class="filters">
          <select aria-label=${s("colUnit")} data-f="unit" @change=${a=>this.set({unit:a.target.value||void 0})}>
            <option value="">${s("allUnits")}</option>${this.units.map(a=>o`<option value=${a.id} ?selected=${this.q.unit===a.id}>${a.name}</option>`)}</select>
          <select aria-label=${s("colEvent")} data-f="kind" @change=${a=>this.set({kind:a.target.value||void 0})}>
            <option value="">${s("allKinds")}</option><option value="temp">${s("kTemp")}</option><option value="door">${s("kDoor")}</option><option value="offline">${s("kOffline")}</option>
            <option value="defrost">${s("kDefrost")}</option><option value="health">${s("kHealth")}</option><option value="maint">${s("maintBtn")}</option><option value="act">${s("kAct")}</option></select>
          <select aria-label=${s("colSev")} data-f="severity" @change=${a=>this.set({severity:a.target.value||void 0})}>
            <option value="">${s("allSev")}</option><option value="alarm">${s("sevAlarm")}</option><option value="warning">${s("sevWarning")}</option><option value="info">${s("sevInfo")}</option></select>
          <select aria-label=${s("colTime")} data-f="range" @change=${a=>this.set({range:a.target.value})}>
            <option value="24h">${s("rng24")}</option><option value="7d">${s("rng7")}</option><option value="30d">${s("rng30")}</option></select>
          <span class="sp"></span><span class="chip" data-tone="acc" data-temp-count>${s("count",{n:this.total})}</span>
        </div>
        ${this.error?o`<p class="err" role="alert">${this.error}</p>`:c}
        <sw-table bare static-rows data-temp-log-table .columns=${this.columns(t,e)} .rows=${this.rows}
          .rowAttrs=${a=>({"data-event":String(a.id),"data-kind":String(a.kind),"data-sev":String(a.severity)})}>
          <p slot="empty" class="hint" data-state=${this.loading?"loading":"empty"}>${this.loading?"…":s("noEvents")}</p></sw-table>
        ${this.rows.length<this.total?o`<div class="foot"><button type="button" class="btn sm" ?disabled=${this.loading} @click=${()=>this.load(!0)}>+</button></div>`:c}
      </div>`}};N.styles=[X,K`
    :host { display: flex; flex-direction: column; gap: 14px; }
    .top { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .top h1 { margin: 0; font-size: var(--sw-fs-3xl); line-height: 1.2; }
    .top .sub { margin: 2px 0 0; color: var(--sw-text-2); font-size: var(--sw-fs-base); }
    .top .sp { flex: 1; }
    .meta { display: flex; gap: 8px; flex-wrap: wrap; }
    /* R5-MEDIA-ENERGY-297: the log table is the page's hero object; its header row and severity marks carry weight */
    .tcard { background: var(--sw-surface); border: 1px solid var(--sw-border); border-radius: var(--sw-r-lg); box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight); overflow: hidden; }
    .filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding: 12px; border-block-end: 1px solid var(--sw-border); }
    .filters select { min-block-size: var(--sw-ctl-h-sm); border-radius: var(--sw-r-pill); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); padding: 0 12px; font: inherit; }
    .filters .sp { flex: 1; }
    /* CR-CMP2-TABLES-2450 (owner N10): the log is the shared table inside the card - the card's header band, the page's reading size,
       never wider than the card (the value and duration columns step out on a phone) */
    sw-table[data-temp-log-table] { --sw-table-min: 0; --sw-table-head-bg: var(--sw-surface-2); --sw-table-cell-pad: 10px 12px; --sw-table-fs: var(--sw-fs-md); }
    .hint { margin: 0; padding: 16px 12px; color: var(--sw-text-3); }
    .foot { display: flex; justify-content: center; padding: 10px; }
    .err { color: var(--sw-danger-text); padding: 12px; }
    @media (max-width: 700px) {
      .top { flex-direction: column; align-items: stretch; }
      .top .sp { display: none; }
    }
  `];B([z({attribute:!1})],N.prototype,"units",2);B([z()],N.prototype,"unitFilter",2);B([z({type:Boolean})],N.prototype,"canSend",2);B([u()],N.prototype,"q",2);B([u()],N.prototype,"rows",2);B([u()],N.prototype,"total",2);B([u()],N.prototype,"error",2);B([u()],N.prototype,"loading",2);B([u()],N.prototype,"busy",2);N=B([Q("temp-log")],N);var js=Object.defineProperty,Bs=Object.getOwnPropertyDescriptor,A=(t,e,a,r)=>{for(var i=r>1?void 0:r?Bs(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&js(e,a,i),i};let I=class extends V{constructor(){super(...arguments),this.units=[],this.preselect=[],this.canSend=!1,this.canLink=!1,this.linkOn=!1,this.waOn=!1,this.waSent=null,this.link=null,this.copied=!1,this.p={units:[],range:"24h",lang:"he",chart:!0,events:!0,signature:!0},this.model=null,this.err="",this.busy=!1,this.seq=0}connectedCallback(){super.connectedCallback();const t=Date.now();this.p={...this.p,units:this.preselect.length?[...this.preselect]:this.units.slice(0,1).map(e=>e.id),lang:document.documentElement.lang.startsWith("en")?"en":"he",from:Pt(t-7*864e5),to:Pt(t)},this.refresh(),this.canLink&&Se().then(e=>{this.linkOn=e.available,this.waOn=e.available&&e.whatsapp?.available===!0},()=>{this.linkOn=!1,this.waOn=!1})}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}params(){return{...this.p}}setLayout(t){const e=this.p;if(t==="haccp"){if(e.layout==="haccp")return;const r=e.range==="24h"?"month":e.range;this.haccpAuto={range:r,prevRange:e.range,prevSignature:e.signature!==!1},this.set({layout:t,range:r,signature:!0});return}const a=this.haccpAuto;this.haccpAuto=void 0,this.set({layout:t,...a&&e.range===a.range?{range:a.prevRange}:{},...a&&!a.prevSignature?{signature:!1}:{}})}set(t){this.p={...this.p,...t},this.refresh()}refresh(){if(window.clearTimeout(this.timer),!this.p.units.length){this.model=null;return}const t=++this.seq;this.timer=window.setTimeout(()=>{(async()=>{const e=await Bt(this.params());t===this.seq&&(this.model=e,this.err="")})().catch(e=>{t===this.seq&&(this.err=S(e))})},250)}close(){this.dispatchEvent(new CustomEvent("close"))}async exportPdf(){if(!this.p.units.length){this.err=s("repNeedUnit");return}this.busy=!0,this.err="";try{await Me(this.params()),this.dispatchEvent(new CustomEvent("done",{detail:s("repDone")}))}catch(t){this.err=S(t)}finally{this.busy=!1}}async makeLink(){if(!this.p.units.length){this.err=s("repNeedUnit");return}this.busy=!0,this.err="",this.copied=!1,this.waSent=null;try{this.link=await Oe(this.params())}catch(t){this.err=S(t)}finally{this.busy=!1}}waText(t,e){const a=t==="sent"?s("repLinkWaSent"):t==="not_sendable"?s("repLinkWaNotSendable"):s("repLinkWaFailed"),r=`waR_${e??""}`;return e?`${a} - ${s(r)===r?e:s(r)}`:a}async copyLink(){try{await navigator.clipboard.writeText(this.link?.url??""),this.copied=!0}catch{this.copied=!1}}async sendLink(){if(this.link){this.busy=!0,this.err="";try{this.waSent=await Ce(this.link.id)}catch(t){this.err=S(t)}finally{this.busy=!1}}}async revokeLink(){if(this.link)try{await Ee(this.link.id),this.link=null,this.waSent=null,this.dispatchEvent(new CustomEvent("done",{detail:s("repLinkRevoked")}))}catch(t){this.err=S(t)}}samplesBlock(t,e,a,r){const i=e.samples;if(!t.samples||!i)return c;const n=h=>[[1,"sfDefrost"],[2,"sfDoor"],[4,"sfOff"],[8,"sfOut"],[16,"sfAlert"],[32,"sfAvg"]].filter(([p])=>h&p).map(([,p])=>a(p)).join(" · "),l=h=>Mt(new Date(h*1e3),{timeZone:t.zone});return o`<div data-rep-samples-block>
      <b class="lbl">${a("repSamples")} · <span dir="ltr">${i.total}</span></b>
      ${i.rows.length?o`<table class="smp" data-rep-samples-table><thead><tr><th>${a("colTime")}</th><th>${a("colValue")}</th><th></th></tr></thead><tbody>
        ${i.rows.map(([h,p,m])=>o`<tr ?data-out=${(m&8)>0}><td dir="ltr">${l(h)}</td><td dir="ltr">${g(p)}</td><td>${n(m)}</td></tr>`)}
        ${i.total>i.rows.length?o`<tr><td colspan="3" class="hint" dir="ltr">+${i.total-i.rows.length}</td></tr>`:c}
      </tbody></table>`:o`<p class="hint">${a("repSamplesNone")}</p>`}
      ${i.capped?o`<p class="capnote" role="status" data-rep-samples-cap>${a("repSamplesCap",{n:i.shown,m:i.total})}</p>`:c}
    </div>`}paper(){const t=this.model;if(!t||!t.units.length)return o`<div class="paper" data-rep-paper><p class="hint">${this.p.units.length?"…":s("repNeedUnit")}</p></div>`;const e=t.units[0],a=e.stats,r=t.lang,i=(p,m)=>s(p,m,r),n=[["statMin",g(a.min)],["statMax",g(a.max)],["statAvg",g(a.avg)],["statOut",k(a.out_min)],["tlDoor",e.door?`${a.door_opens} · ${k(a.door_total_min)}`:"—"],["alertsTitle",String(a.alarms+a.warnings)]],l=e.has_data===!1||e.has_data===void 0&&a.min===null&&!(e.points??[]).length,h=(e.points??[]).map(p=>[p[0],p[1]]);return o`<div class="paper" dir=${r==="he"?"rtl":"ltr"} lang=${r} data-rep-paper>
      <div class="ph"><div><h3>${t.layout==="haccp"?i("repHaccp"):i("repTitle").replace(" (PDF)","")} · ${e.name}</h3><small>${[e.area,Y(e.sensor,"")].filter(Boolean).join(" · ")} · ${i("lgBand").replace("{lo}",g(e.low)).replace("{hi}",g(e.high))}</small><small dir="ltr">${t.range_text}</small></div><b>SmplWise</b></div>
      ${l?o`<div class="nodata" data-rep-empty><b>${i("repNoData")}</b><span dir="ltr">${t.range_text}</span></div>`:o`
      <div class="st">${n.map(([p,m])=>o`<div><span>${i(p)}</span><b class="num" dir="ltr">${m}</b></div>`)}</div>
      ${t.chart&&h.length?o`<div class="chart">${se({points:h,setpoints:e.source==="climate"?(e.points??[]).map(p=>[p[0],p[2]]):void 0,low:e.low,high:e.high,doors:e.doors??[],defrost:e.defrost??[],t0:t.from,t1:t.to,step:300},600,170,St(r),null)}</div>`:c}
      ${t.events?o`<table><thead><tr><th>${i("colTime")}</th><th>${i("colEvent")}</th><th>${i("colValue")}</th></tr></thead><tbody>
        ${(e.events??[]).slice(0,6).map(p=>o`<tr><td dir="ltr">${new Date(p.started_at).toLocaleString(St(r),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}</td>
          <td>${yt({...p,ack_by_name:p.by_name??null,detail:{reason:p.reason??void 0}})}</td><td dir="ltr">${g(p.peak??p.value)}</td></tr>`)}
      </tbody></table>`:c}
      ${e.daily?o`<table data-rep-daily><thead><tr><th>${i("dailyTitle")}</th><th>${i("statMin")}</th><th>${i("statMax")}</th><th>${i("statOut")}</th><th>${i("coverage")}</th><th></th></tr></thead><tbody>
        ${e.daily.slice(0,8).map(p=>o`<tr data-verdict=${p.verdict}><td dir="ltr">${p.day.slice(8,10)}.${p.day.slice(5,7)}</td><td dir="ltr">${g(p.min)}</td><td dir="ltr">${g(p.max)}</td>
          <td>${p.out_min?k(p.out_min):"0"}</td><td dir="ltr">${Math.round(p.coverage)}%</td><td>${i(p.verdict==="ok"?"dayOk":p.verdict==="exc"?"dayExc":p.verdict==="partial"?"dayPartial":"dayNone")}</td></tr>`)}
        ${e.daily.length>8?o`<tr><td colspan="6" class="hint" dir="ltr">+${e.daily.length-8}</td></tr>`:c}
      </tbody></table>`:c}
      ${this.samplesBlock(t,e,i,r)}`}
      ${t.signature?o`<div class="sig" style=${t.layout==="haccp"?"grid-template-columns:1fr 1fr 1fr":""}>${t.layout==="haccp"?o`<div>${i("repSignName")}</div>`:c}<div>${i("repSign")}</div><div>${i("repDate")}</div></div>`:c}
      <div class="foot" dir="ltr">SmplWise Arx · ${t.zone} · sha256 ${t.digest.slice(0,16)}${t.units.length>1?` · +${t.units.length-1}`:""}</div>
    </div>`}render(){const t=this.p;return o`<sw-dialog open xl heading=${s("repTitle")} subheading=${s("repSub")} @close=${e=>{e.stopPropagation(),this.close()}}>
        <div class="wb">
          <div class="col">
            <div class="field"><span class="lbl">${s("repRange")}</span><div class="presets" role="group">${Xt.map(e=>o`<button type="button" aria-pressed=${String(t.range===e)} data-rep-range=${e}
              @click=${()=>this.set({range:e})}>${s(`rp${e}`)}</button>`)}</div>
              ${t.range==="custom"?o`<div class="f2"><label class="field"><span class="lbl">${s("repFrom")}</span><input class="in" type="datetime-local" lang=${tt()} .value=${t.from??""}
                  @change=${e=>this.set({from:e.target.value})} data-rep-from /></label>
                <label class="field"><span class="lbl">${s("repTo")}</span><input class="in" type="datetime-local" lang=${tt()} .value=${t.to??""}
                  @change=${e=>this.set({to:e.target.value})} data-rep-to /></label></div>`:c}</div>
            <div class="field"><span class="lbl">${s("repUnits")} <span class="hint">· ${s("repUnitsHint")}</span></span><div class="ulist">
              ${this.units.map(e=>o`<label class="sw"><input type="checkbox" .checked=${t.units.includes(e.id)} data-rep-unit=${e.id}
                @change=${a=>this.set({units:a.target.checked?[...t.units,e.id]:t.units.filter(r=>r!==e.id)})} />${e.name}${e.area_name?o` <span class="hint">· ${e.area_name}</span>`:c}</label>`)}</div></div>
            <div class="f2">
              <div class="field"><span class="lbl">${s("repLang")}</span><sw-segmented value=${t.lang} @change=${e=>this.set({lang:e.detail.value})}
                .options=${[{value:"he",label:"עברית",attrs:{"data-rep-lang":"he"}},{value:"en",label:"English",attrs:{"data-rep-lang":"en"}}]}></sw-segmented></div>
              <div class="field"><span class="lbl">${s("repContent")}</span>
                <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("repChart")} .checked=${t.chart!==!1} @change=${e=>this.set({chart:E(e)})}></sw-toggle>${s("repChart")}</label>
                <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("repSig")} .checked=${t.signature!==!1} @change=${e=>this.set({signature:E(e)})} data-rep-sig></sw-toggle>${s("repSig")}</label>
                <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("repEvents")} .checked=${t.events!==!1} @change=${e=>this.set({events:E(e)})}></sw-toggle>${s("repEvents")}</label>
                <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("repSamples")} .checked=${t.samples===!0} @change=${e=>this.set({samples:E(e)})} data-rep-samples></sw-toggle>${s("repSamples")}</label></div>
            </div>
            <div class="field" data-rep-layout><span class="lbl">${s("repLayout")}</span><sw-segmented value=${t.layout==="haccp"?"haccp":"standard"} @change=${e=>this.setLayout(e.detail.value)}
              .options=${[{value:"standard",label:s("repStandard"),attrs:{"data-rep-layout-btn":"standard"}},{value:"haccp",label:s("repHaccp"),attrs:{"data-rep-layout-btn":"haccp"}}]}></sw-segmented>
              ${t.layout==="haccp"?o`<span class="hint">${s("repHaccpHint")}</span>`:c}</div>
            <span class="hint">${s("repEngine")}</span>
          </div>
          ${this.paper()}
        </div>
        ${this.link?o`<div class="wl" data-rep-link-row>
          <input class="in" dir="ltr" readonly .value=${this.link.url} aria-label=${s("repLink")} data-rep-link-url @focus=${e=>e.target.select()} />
          <button type="button" class="btn sm" data-rep-link-copy @click=${()=>this.copyLink()}><sw-icon name="copy" size="14"></sw-icon>${this.copied?s("repLinkCopied"):s("repLinkCopy")}</button>
          <span class="hint">${s("repLinkUntil",{t:Mt(new Date(this.link.expires_at))})}</span>
          ${this.waOn?o`<button type="button" class="btn sm" ?disabled=${this.busy} data-rep-link-wa @click=${()=>this.sendLink()}><sw-icon name="share" size="14"></sw-icon>${s("repLinkWa")}</button>`:c}
          <button type="button" class="btn sm ghost" data-rep-link-revoke @click=${()=>this.revokeLink()}>${s("repLinkRevoke")}</button></div>
          ${this.waSent?o`<div class="wl" data-rep-link-wa-result>${this.waSent.results.map(e=>o`<span class="hint" data-wa-status=${e.status}>${e.name}: ${this.waText(e.status,e.reason)}</span>`)}</div>`:c}`:c}
        <div slot="footer" class="wf">
          ${this.canSend?o`<button type="button" class="btn" ?disabled=${!t.units.length} data-rep-wa @click=${()=>this.dispatchEvent(new CustomEvent("whatsapp",{detail:this.params()}))}><sw-icon name="share" size="16"></sw-icon>${s("repWa")}</button>`:c}
          ${this.canLink&&this.linkOn?o`<button type="button" class="btn" ?disabled=${this.busy||!t.units.length} data-rep-link @click=${()=>this.makeLink()}><sw-icon name="link" size="16"></sw-icon>${s("repLink")}</button>`:c}
          <span class="sp"></span>${this.err?o`<span class="err" role="alert">${this.err}</span>`:c}
          <button type="button" class="btn ghost" @click=${()=>this.close()}>${s("cancel")}</button>
          <button type="button" class="btn pri" ?disabled=${this.busy||!t.units.length} data-rep-export @click=${()=>this.exportPdf()}><sw-icon name="download" size="16"></sw-icon>${s("repExport")}</button>
        </div>
      </sw-dialog>`}};I.styles=[X,K`
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the system's one dialog (sw-dialog: the scrim, the opaque centred box, the title
       and the close button on top, the actions on the bottom, focus trap, Escape, focus return, the phone's bottom sheet). */
    :host { display: contents; }
    .wb { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); gap: 18px; align-items: start; }
    .col { display: grid; gap: 14px; }
    .field { display: grid; gap: 6px; }
    .field > .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .presets { display: flex; flex-wrap: wrap; gap: 6px; }
    .presets button { border: 1px solid var(--sw-border); background: var(--sw-surface); border-radius: var(--sw-r-pill); padding: 5px 12px; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text); cursor: pointer; }
    .presets button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .f2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .in { min-block-size: var(--sw-ctl-h-sm); border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); padding: 0 10px; font: inherit; }
    .ulist { display: grid; gap: 4px; max-block-size: 220px; overflow: auto; }
    .sw { display: inline-flex; align-items: center; gap: 8px; font-size: var(--sw-fs-sm); cursor: pointer; }
    .sw input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .paper { background: var(--sw-surface-solid); border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); padding: 18px 20px; box-shadow: var(--sw-shadow-2); display: grid; gap: 10px; min-inline-size: 0; }
    .ph { display: flex; justify-content: space-between; gap: 10px; border-block-end: 2px solid var(--sw-text); padding-block-end: 6px; }
    .ph h3 { margin: 0; font-size: var(--sw-fs-lg); }
    .ph small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-2xs); }
    .st { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
    .st div { border: 1px solid var(--sw-border); border-radius: var(--sw-r-xs); padding: 6px; }
    .st span { display: block; font-size: var(--sw-fs-2xs); color: var(--sw-text-2); }
    .st b { font-size: var(--sw-fs-md); }
    .chart { block-size: 170px; }
    .chart svg { inline-size: 100%; block-size: 100%; }
    table { inline-size: 100%; border-collapse: collapse; font-size: var(--sw-fs-xs); }
    td, th { border-block-end: 1px solid var(--sw-border); padding: 4px; text-align: start; }
    tr[data-verdict='exc'] td { color: var(--sw-danger-text); }
    tr[data-verdict='none'] td, tr[data-verdict='partial'] td { color: var(--sw-text-3); }
    th { color: var(--sw-text-2); }
    .sig { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-block-start: 12px; }
    .sig div { border-block-start: 1px solid var(--sw-text); padding-block-start: 4px; font-size: var(--sw-fs-xs); }
    .foot { font-size: var(--sw-fs-2xs); color: var(--sw-text-3); }
    .nodata { border: 1px dashed var(--sw-border-strong, var(--sw-border)); border-radius: var(--sw-r-md); padding: 14px 12px; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; display: grid; gap: 4px; }
    .nodata b { color: var(--sw-text); }
    .capnote { font-size: var(--sw-fs-xs); color: var(--sw-warn-text, var(--sw-text-2)); margin: 0; }
    table.smp td { font-variant-numeric: tabular-nums; }
    table.smp tr[data-out] td { color: var(--sw-danger-text); }
    .wl { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; padding-block-start: 10px; border-block-start: 1px solid var(--sw-menu-border); }
    .wl .in { flex: 1; min-inline-size: 200px; }
    .wf { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; flex: 1; min-inline-size: 0; }
    .wf .sp { flex: 1; }
    ${et}
    @media (max-width: 860px) {
      .wb { grid-template-columns: minmax(0, 1fr); }
      .st { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 600px) {
      .presets button,
      .sw { min-block-size: 44px; }
      /* RELEASE-2450-TRAIN: the language / layout keys are sw-segmented (CR-CMP2-SEGMENTED-C-2450); on a phone they keep the 44 px
         key the hand-built .seg buttons had (evidence-temperature TEMPREP-295, mobile) */
      sw-segmented { --sw-seg-h: 44px; }
      .sw input { inline-size: 22px; block-size: 22px; }
    }
  `];A([z({attribute:!1})],I.prototype,"units",2);A([z({attribute:!1})],I.prototype,"preselect",2);A([z({type:Boolean})],I.prototype,"canSend",2);A([z({type:Boolean})],I.prototype,"canLink",2);A([u()],I.prototype,"linkOn",2);A([u()],I.prototype,"waOn",2);A([u()],I.prototype,"waSent",2);A([u()],I.prototype,"link",2);A([u()],I.prototype,"copied",2);A([u()],I.prototype,"p",2);A([u()],I.prototype,"model",2);A([u()],I.prototype,"err",2);A([u()],I.prototype,"busy",2);I=A([Q("temp-report")],I);var Us=Object.defineProperty,Gs=Object.getOwnPropertyDescriptor,M=(t,e,a,r)=>{for(var i=r>1?void 0:r?Gs(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Us(e,a,i),i};let _=class extends V{constructor(){super(...arguments),this.units=[],this.params=null,this.rec=null,this.chosen=[],this.channels={},this.q="",this.range="24h",this.text="",this.scheduled=!1,this.freq="weekly",this.dow=0,this.dom=1,this.at="08:30",this.sends=[],this.schedules=[],this.err="",this.ok="",this.busy=!1}connectedCallback(){super.connectedCallback(),this.params?.range&&(this.range=this.params.range==="custom"?"7d":this.params.range),De().then(t=>this.rec=t).catch(t=>this.err=S(t)),Ot().then(t=>this.schedules=t.schedules).catch(()=>{}),this.preview()}disconnectedCallback(){window.clearInterval(this.poll),super.disconnectedCallback()}get unitIds(){return this.params?.units?.length?this.params.units:this.units.map(t=>t.id)}get vendorOnly(){const t=xs(this.rec,this.chosen);return t>0&&t===this.chosen.length}get repLang(){return this.params?.lang??"he"}async preview(){try{this.text=(await Bt({units:this.unitIds,range:this.range,lang:this.repLang,chart:!1,events:!1,signature:!1,external:this.vendorOnly})).text_summary}catch{this.text=""}}close(){this.dispatchEvent(new CustomEvent("close"))}toggle(t,e){const a=this.vendorOnly;this.chosen=e?[...new Set([...this.chosen,t])]:this.chosen.filter(r=>r!==t),a!==this.vendorOnly&&this.preview()}pick(t,e){this.channels={...this.channels,[t]:e}}reasonText(t){if(!t)return"";const e=`waReason_${t}`;return Be.includes(e)?s(e):t}async send(){this.busy=!0,this.err="",this.ok="";try{const t=await Re({units:this.unitIds,range:this.range,lang:this.repLang,recipients:At(this.rec,this.chosen,this.channels)});this.sends=t.sends,this.ok=s("waQueued",{n:t.queued}),window.clearInterval(this.poll);let e=12;this.poll=window.setInterval(()=>{--e<=0&&window.clearInterval(this.poll),(async()=>{this.sends=(await Le(t.batch_id)).sends,this.sends.every(a=>a.status!=="queued"&&a.status!=="retry"&&a.status!=="handed")&&window.clearInterval(this.poll)})().catch(()=>{window.clearInterval(this.poll)})},1e4)}catch(t){this.err=S(t)}finally{this.busy=!1}}async removeSchedule(t,e){if(await bt({body:s("waDeleteConfirm",{when:e}),danger:!0,confirmLabel:s("waDelete")})){this.err="";try{await Fe(t.id),this.schedules=this.schedules.filter(a=>a.id!==t.id)}catch(a){this.err=S(a)}}}async saveSchedule(){this.busy=!0,this.err="",this.ok="";try{await Ie({units:this.unitIds,range:this.range,lang:this.repLang,freq:this.freq,at:this.at,dow:this.freq==="weekly"?this.dow:null,dom:this.freq==="monthly"?this.dom:null,recipients:At(this.rec,this.chosen,this.channels)}),this.schedules=(await Ot()).schedules,this.ok=s("waScheduled")}catch(t){this.err=S(t)}finally{this.busy=!1}}person(t,e){const a=this.chosen.includes(t.id),r=!e&&t.reach&&t.reach!=="ok"?s(t.reach==="no_address"?"waNoPhone":"waNoConsent"):"",i=this.q.trim().toLowerCase();if(i&&!t.name.toLowerCase().includes(i)&&!(t.company??"").toLowerCase().includes(i))return c;const n=e&&!!t.channels,l=n?Jt(t,this.channels[t.id],!!this.rec?.vendor_reports?.email):null,h=n&&l?lt(t,l):"";return o`<label class="row" ?data-disabled=${!t.selectable} data-person=${t.id} data-kind=${e?"vendor":"user"}>
      <input type="checkbox" .checked=${a} ?disabled=${!t.selectable} @change=${p=>this.toggle(t.id,p.target.checked)} />
      <span class="tx">${t.name}${t.company?o`<small>${t.company}</small>`:c}</span>
      ${n?o`<span class="vw"><span class="seg" role="group" data-wa-channels=${t.id}>${$s(!!this.rec?.vendor_reports?.email).map(p=>o`<button type="button" ?disabled=${!t.selectable||lt(t,p)!=="ok"}
            title=${lt(t,p)==="ok"?"":this.reasonText(lt(t,p))} aria-pressed=${String(l===p)} data-wa-channel=${p}
            @click=${m=>{m.preventDefault(),this.pick(t.id,p)}}>${s(p==="whatsapp"?"waChannelWhatsapp":"waChannelEmail")}</button>`)}</span>
          ${h&&h!=="ok"?o`<span class="w" data-wa-reason>${this.reasonText(h)}</span>`:c}</span>`:e?o`<span class="chip" title=${s("waVendorsLater")}>${s("waComingLater")}</span>`:r?o`<span class="w">${r}</span>`:c}</label>`}render(){const t=this.rec,e=new Map([...t?.users??[],...t?.vendors??[]].map(i=>[i.id,i.name])),a=bs(t?.users??[],this.chosen),r=new Map(this.units.map(i=>[i.id,i.name]));return o`<sw-dialog open wide heading=${s("waTitle")} subheading=${s(this.rec?.user_attachment==="link"?"waSubLink":"waSub")} @close=${i=>{i.stopPropagation(),this.close()}}>
        <div class="wb" data-temp-wa>
          <div class="field"><span class="lbl">${s("waRecipients")}</span>
            <div class="pills">${this.chosen.map(i=>o`<span class="pill">${e.get(i)??i}<button type="button" aria-label=${s("removeWindow")} @click=${()=>this.toggle(i,!1)}><sw-icon name="close" size="12"></sw-icon></button></span>`)}</div>
            <input class="in" type="search" .value=${this.q} placeholder=${s("waSearch")} aria-label=${s("waSearch")} @input=${i=>{this.q=i.target.value}} />
            <div class="plist" data-wa-list>
              ${t?o`<div class="grp">${s("waUsers")}</div>${t.users.map(i=>this.person(i,!1))}
                ${t.vendors.length?o`<div class="grp">${s("waVendors")}${t.vendor_reports?.enabled?"":o` · ${s("waVendorsLater")}`}</div>${t.vendors.map(i=>this.person(i,!0))}`:c}`:o`<p class="hint" style="padding:10px">…</p>`}
            </div>
            ${a?o`<div class="banner warn" data-wa-warn><sw-icon name="warning" size="16"></sw-icon><span>${s("waWarn",{n:a})}</span></div>`:c}
          </div>
          <div class="field"><span class="lbl">${s("repRange")}</span><div class="presets">${Xt.filter(i=>i!=="custom").map(i=>o`<button type="button" aria-pressed=${String(this.range===i)}
            data-wa-range=${i} @click=${()=>{this.range=i,this.preview()}}>${s(`rp${i}`)}</button>`)}</div></div>
          <div class="field"><span class="lbl">${s("waPreview")}</span><div class="bubble" dir=${this.repLang==="he"?"rtl":"ltr"} data-wa-text>${this.text||"…"}</div>
            <span class="hint">${s("waTextOnly")}</span></div>
          <div class="sched">
            <label class="sw"><sw-toggle size="sm" labelHidden in-label label=${s("waSchedule")} .checked=${this.scheduled} @change=${i=>{this.scheduled=E(i)}} data-wa-sched></sw-toggle>${s("waSchedule")}</label>
            ${this.scheduled?o`<div class="r"><sw-segmented value=${this.freq} @change=${i=>{this.freq=i.detail.value}}
                .options=${["daily","weekly","monthly"].map(i=>({value:i,label:s(i==="daily"?"waDaily":i==="weekly"?"waWeekly":"waMonthly")}))}></sw-segmented>
              ${this.freq==="weekly"?o`<select class="in" aria-label=${s("waWeekly")} @change=${i=>{this.dow=Number(i.target.value)}}>
                ${[0,1,2,3,4,5,6].map(i=>o`<option value=${i} ?selected=${this.dow===i}>${s(`dow${i}`)}</option>`)}</select>`:c}
              ${this.freq==="monthly"?o`<label class="sw">${s("waDom")}<input class="in" type="number" min="1" max="28" style="inline-size:70px" .value=${String(this.dom)}
                @change=${i=>{this.dom=Math.max(1,Math.min(28,Number(i.target.value)||1))}} /></label>`:c}
              <span>${s("waAt")}</span><input class="in" type="time" lang=${tt()} .value=${this.at} @change=${i=>{this.at=i.target.value}} aria-label=${s("waAt")} /></div>`:c}
            ${this.schedules.length?o`<div class="status"><span class="lbl">${s("waSchedules")}</span>${this.schedules.map(i=>o`<div class="r" data-wa-schedule=${i.id}>
              <span>${s(i.freq==="daily"?"waDaily":i.freq==="weekly"?"waWeekly":"waMonthly")}${i.freq==="weekly"&&i.dow!==null?` · ${s(`dow${i.dow}`)}`:""} · ${i.at} ·
                ${i.units.map(n=>r.get(n)??"").filter(Boolean).join(", ")} · ${i.recipients.map(n=>e.get(n.id)??"").filter(Boolean).join(", ")}</span>
              <button type="button" class="btn sm ghost" data-wa-schedule-delete @click=${()=>void this.removeSchedule(i,`${s(i.freq==="daily"?"waDaily":i.freq==="weekly"?"waWeekly":"waMonthly")} · ${i.at}`)}>${s("waDelete")}</button></div>`)}</div>`:c}
          </div>
          ${t?o`<div class="banner"><sw-icon name="clock" size="16"></sw-icon><span>${s("waHours",{h:xt(`${t.send_hours.from}–${t.send_hours.to}`)})}</span></div>`:c}
          ${this.sends.length?o`<div class="status" data-wa-status>${this.sends.map(i=>o`<div>${i.name}${i.channel?o` · ${s(i.channel==="email"?"waChannelEmail":"waChannelWhatsapp")}`:c} · <b>${s(`waStatus_${i.status}`)}</b>${i.reason?o` <span class="hint">(${this.reasonText(i.reason)})</span>`:c}</div>`)}</div>`:c}
        </div>
        <div slot="footer" class="wf">
          <span class="sp"></span>${this.err?o`<span class="err" role="alert">${this.err}</span>`:c}${this.ok?o`<span class="okm" role="status">${this.ok}</span>`:c}
          ${this.scheduled?o`<button type="button" class="btn" ?disabled=${this.busy||!this.chosen.length} data-wa-save @click=${()=>this.saveSchedule()}><sw-icon name="calendar" size="16"></sw-icon>${s("waSave")}</button>`:c}
          <button type="button" class="btn ghost" @click=${()=>this.close()}>${s("cancel")}</button>
          <button type="button" class="btn pri" ?disabled=${this.busy||!this.chosen.length} data-wa-send @click=${()=>this.send()}><sw-icon name="check" size="16"></sw-icon>${s("waSend")}</button>
        </div>
      </sw-dialog>`}};_.styles=[X,K`
    /* DIALOG-DRAWER-ONE-2439 (owner round 33, Q-DES-8A): the system's one dialog (sw-dialog: the scrim, the opaque centred box, the title
       and the close button on top, the actions on the bottom, focus trap, Escape, focus return, the phone's bottom sheet). */
    :host { display: contents; }
    .wb { display: grid; gap: 14px; align-content: start; }
    .field { display: grid; gap: 6px; }
    .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .in { min-block-size: var(--sw-ctl-h-sm); border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); padding: 0 10px; font: inherit; }
    .pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .pill { display: inline-flex; align-items: center; gap: 6px; border-radius: var(--sw-r-pill); background: var(--sw-surface-2); padding: 3px 6px 3px 10px; font-size: var(--sw-fs-sm); }
    .pill button { border: 0; background: transparent; cursor: pointer; color: var(--sw-text-2); padding: 0; display: inline-grid; }
    .plist { border: 1px solid var(--sw-border); border-radius: var(--sw-r-md); max-block-size: 240px; overflow: auto; background: var(--sw-surface); }
    .grp { padding: 6px 12px; font-size: var(--sw-fs-xs); color: var(--sw-text-2); background: var(--sw-surface-2); position: sticky; inset-block-start: 0; }
    .row { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-block-end: 1px solid var(--sw-border); font-size: var(--sw-fs-sm); }
    .row[data-disabled] { opacity: 0.55; }
    .row .tx { flex: 1; min-inline-size: 0; }
    .row small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .row .w { color: var(--sw-warning-text); font-size: var(--sw-fs-xs); }
    .row .seg { flex: none; }
    .row .seg button:disabled { opacity: 0.45; cursor: not-allowed; }
    .row .vw { display: grid; gap: 4px; justify-items: end; }
    .row input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .presets { display: flex; flex-wrap: wrap; gap: 6px; }
    .presets button { border: 1px solid var(--sw-border); background: var(--sw-surface); border-radius: var(--sw-r-pill); padding: 5px 12px; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text); cursor: pointer; }
    .presets button[aria-pressed='true'] { border-color: var(--sw-accent); background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .bubble { justify-self: end; max-inline-size: 460px; white-space: pre-wrap; background: color-mix(in srgb, var(--sw-success) 14%, var(--sw-surface)); border-radius: var(--sw-r-md); padding: 10px 12px; font-size: var(--sw-fs-sm); line-height: 1.5; box-shadow: var(--sw-shadow-1); }
    .banner { display: flex; gap: 10px; align-items: center; padding: 10px 14px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .banner.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .sched { display: grid; gap: 8px; padding: 10px 12px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .sched .r { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .seg { display: inline-flex; background: var(--sw-surface); border-radius: var(--sw-r-pill); padding: 3px; gap: 2px; }
    .seg button { border: 0; background: transparent; border-radius: var(--sw-r-pill); padding: 4px 12px; font: inherit; font-size: var(--sw-fs-sm); color: var(--sw-text-2); cursor: pointer; }
    .seg button[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .sw { display: inline-flex; align-items: center; gap: 8px; font-size: var(--sw-fs-sm); cursor: pointer; }
    .sw input { inline-size: 18px; block-size: 18px; accent-color: var(--sw-accent); }
    .status { display: grid; gap: 4px; font-size: var(--sw-fs-sm); }
    .wf { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; flex: 1; min-inline-size: 0; }
    .wf .sp { flex: 1; }
    ${et}
    .okm { color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    @media (max-width: 600px) {
    }
  `];M([z({attribute:!1})],_.prototype,"units",2);M([z({attribute:!1})],_.prototype,"params",2);M([u()],_.prototype,"rec",2);M([u()],_.prototype,"chosen",2);M([u()],_.prototype,"channels",2);M([u()],_.prototype,"q",2);M([u()],_.prototype,"range",2);M([u()],_.prototype,"text",2);M([u()],_.prototype,"scheduled",2);M([u()],_.prototype,"freq",2);M([u()],_.prototype,"dow",2);M([u()],_.prototype,"dom",2);M([u()],_.prototype,"at",2);M([u()],_.prototype,"sends",2);M([u()],_.prototype,"schedules",2);M([u()],_.prototype,"err",2);M([u()],_.prototype,"ok",2);M([u()],_.prototype,"busy",2);_=M([Q("temp-wa")],_);var Ys=Object.defineProperty,Ks=Object.getOwnPropertyDescriptor,P=(t,e,a,r)=>{for(var i=r>1?void 0:r?Ks(e,a):e,n=t.length-1,l;n>=0;n--)(l=t[n])&&(i=(r?l(e,a,i):l(i))||i);return r&&i&&Ys(e,a,i),i};const Vs=3e4,Qs=480,ie="sw.temperature.collapsed";function Xs(){try{const t=JSON.parse(localStorage.getItem(ie)??"[]");return Array.isArray(t)?t.filter(e=>typeof e=="string").slice(0,200):[]}catch{return[]}}let R=class extends V{constructor(){super(...arguments),this.bubbleSkin=new Te(this),this.route=null,this.access=Pe(),this.data=null,this.error="",this.editing=!1,this.kpi=null,this.openId=null,this.wizard=null,this.toaster=new Ve(this,{ms:2600}),this.report=null,this.wa=null,this.floor=null,this.collapsed=Xs(),this.pressed=!1,this.opener=null,this.page=1,this.per=0,this.desk=window.matchMedia("(min-width: 1101px)"),this.onDesk=()=>this.refit(),this.lists=new Ke(this,()=>{this.page=1,this.refit()})}get toast(){return this.toaster.text}connectedCallback(){if(super.connectedCallback(),this.desk.addEventListener("change",this.onDesk),typeof ResizeObserver<"u"){let t=0,e=0;this.fitObserver=new ResizeObserver(([a])=>{const r=a.contentRect;Math.abs(r.width-t)<2&&Math.abs(r.height-e)<2||(t=r.width,e=r.height,this.refit())}),this.fitObserver.observe(this)}this.stop=Ae(t=>{this.access=t,t.manage||(this.editing=!1)}),this.offScreenEdit=qe({id:"temperature-edit",label:s("editPage"),icon:"edit",can:()=>this.access.manage&&!this.editing&&!this.isLog(),run:()=>{this.editing=!0}}),this.load(),this.timer=window.setInterval(()=>{document.visibilityState==="visible"&&!this.isLog()&&this.load()},Vs)}disconnectedCallback(){this.desk.removeEventListener("change",this.onDesk),this.fitObserver?.disconnect(),this.contentObserver?.disconnect(),window.clearInterval(this.timer),this.stop?.(),this.offScreenEdit?.(),super.disconnectedCallback()}isLog(){return this.route?.segments[2]==="log"}refit(){this.per=0}updated(){if(!(!this.desk.matches||this.isLog()||!this.data?.units.length)&&(this.fitCheck(),requestAnimationFrame(()=>this.fitCheck()),typeof ResizeObserver<"u")){this.contentObserver??=new ResizeObserver(()=>this.fitCheck()),this.contentObserver.disconnect();for(const t of this.renderRoot.querySelectorAll("[data-temp-grid], [data-temp-groups]"))this.contentObserver.observe(t)}}fitCheck(){if(!this.desk.matches||!this.lists.paged||this.isLog()||!this.data?.units.length)return;const t=this.renderRoot.querySelector("[data-temp-grid]");if(!t)return;const e=Math.max(1,getComputedStyle(t).gridTemplateColumns.split(" ").filter(Boolean).length),a=this.renderRoot.querySelectorAll("[data-temp-unit]").length,r=[...this.renderRoot.querySelectorAll(".ucard")].flatMap(i=>i.getAnimations()).filter(i=>i.playState==="running");if(r.length){Promise.all(r.map(i=>i.finished.catch(()=>{}))).then(()=>this.fitCheck());return}if(this.scrollHeight-this.clientHeight>1&&a>e){const i=Math.max(e,(Math.ceil(a/e)-1)*e);i!==this.per&&(this.per=i)}}async load(){if(this.access.view)try{const t=this.data?.units.map(a=>a.id).join()??"";this.data=await Ne(!0),this.data.units.map(a=>a.id).join()!==t&&this.refit(),this.error="",He(this.data.units.length>0||this.access.manage);const e=this.route?.params.get("unit");e&&!this.openId&&this.data.units.some(a=>a.id===e)&&(this.openId=e)}catch(t){this.error=S(t)}}flash(t){this.toaster.show(t)}open(t,e){this.opener=e,this.openId=t,navigator.vibrate&&this.pressed&&navigator.vibrate(8)}closeDetail(){this.openId=null;const t=this.opener;this.opener=null,t?.isConnected&&this.updateComplete.then(()=>t.focus())}down(t,e){this.pressed=!1;const a=t.currentTarget,r=t.clientX,i=t.clientY;window.clearTimeout(this.pressTimer),this.pressTimer=window.setTimeout(()=>{this.pressed=!0,this.open(e,a)},Qs);const n=l=>{(Math.abs(l.clientX-r)>8||Math.abs(l.clientY-i)>8)&&window.clearTimeout(this.pressTimer)};a.addEventListener("pointermove",n,{once:!1}),a.addEventListener("pointerup",()=>{window.clearTimeout(this.pressTimer),a.removeEventListener("pointermove",n)},{once:!0})}tap(t,e){if(this.pressed){this.pressed=!1;return}this.open(e,t.currentTarget)}key(t,e){(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.open(e,t.currentTarget))}kpis(t,e){const a=as(t,e),r=(i,n,l,h)=>o`<button type="button" class="kpi" data-k=${i} data-look=${n} data-temp-kpi=${i} ?data-nz=${l>0}
      aria-pressed=${String(this.kpi===i)} @click=${()=>{this.kpi=this.kpi===i?null:i,this.page=1,this.refit()}}><span class="dot" aria-hidden="true"></span><div><b>${l}</b><span class="l">${s(h)}</span></div></button>`;return o`<div class="kpis" role="group" aria-label=${s("title")}>
      ${r("total","",a.total,"kpiTotal")}${r("ok","ok",a.ok,"kpiOk")}${r("warning","warn",a.warning,"kpiWarn")}${r("alarm","alarm",a.alarm,"kpiAlarm")}
      ${r("door","",a.door,"kpiDoor")}${r("offline","off",a.offline,"kpiOff")}${a.health?r("health","",a.health,"kpiHealth"):c}
    </div>`}toggleGroup(t){const e=t||"-";this.collapsed=this.collapsed.includes(e)?this.collapsed.filter(a=>a!==e):[...this.collapsed,e],this.refit();try{localStorage.setItem(ie,JSON.stringify(this.collapsed))}catch{}}isGrouped(t){return this.data?.grouping!=="none"&&(rt(t,this.floor).length>=2||!!this.floor)}ordered(t){return this.isGrouped(t)?rt(t,this.floor).filter(e=>!this.collapsed.includes(e.key||"-")).flatMap(e=>e.units):this.floor?rt(t,this.floor).flatMap(e=>e.units):t}pagesOf(t){const e=this.ordered(t).length;return this.desk.matches&&this.lists.paged&&this.per>0?Math.max(1,Math.ceil(e/this.per)):1}pageNo(t){return Math.min(this.page,this.pagesOf(t))}cards(t,e,a,r,i){const n=this.ordered(t),l=this.pagesOf(t),h=this.pageNo(t),p=l>1?n.slice((h-1)*this.per,h*this.per):n;h<l&&(i=c);const m=rt(t,this.floor);if(!this.isGrouped(t))return o`<div class="grid" data-temp-grid>${p.map(w=>this.card(w,e,a,r))}${i}</div>`;const b=new Set(p.map(w=>w.id));return o`<div class="groups" data-temp-groups>${m.map(w=>{const v=!this.collapsed.includes(w.key||"-"),d=w.units.filter(f=>b.has(f.id));return(v?!d.length:this.pageNo(t)!==1)?c:o`<section class="group" data-temp-group=${w.key||"-"}>
        <button type="button" class="ghead" aria-expanded=${String(v)} data-look=${ns(w,e)} data-temp-group-toggle=${w.key||"-"}
          aria-label=${s(v?"groupCollapse":"groupExpand",{name:w.name})} @click=${()=>this.toggleGroup(w.key)}>
          <span class="dot" aria-hidden="true"></span><h2>${w.name}</h2><small>${[w.floor,s("groupCount",{n:w.units.length})].filter(Boolean).join(" · ")}</small>
          <sw-icon class="chev" name="chevronDown" size="16"></sw-icon></button>
        ${v?o`<div class="grid" data-temp-grid>${d.map(f=>this.card(f,e,a,r))}</div>`:c}</section>`})}${i?o`<div class="grid">${i}</div>`:c}</div>`}pager(t){const e=this.pagesOf(t);return e>1?o`<sw-pager data-temp-pager .page=${this.pageNo(t)} .pages=${e} @page-change=${a=>{this.page=a.detail.page}}></sw-pager>`:c}floorBar(t){const e=is(t);return e.length<2||this.data?.grouping==="none"?c:o`<div class="floors" role="group" aria-label=${s("floorFilter")} data-temp-floors>
      <button type="button" aria-pressed=${String(this.floor===null)} data-temp-floor="" @click=${()=>{this.floor=null,this.page=1,this.refit()}}>${s("allFloors")}</button>
      ${e.map(a=>o`<button type="button" aria-pressed=${String(this.floor===a.id)} data-temp-floor=${a.id} @click=${()=>{this.floor=this.floor===a.id?null:a.id,this.page=1,this.refit()}}>${a.name}</button>`)}</div>`}card(t,e,a,r){const i=e?"unknown":t.status,n=vt[i],l=Yt(t,a,r),h=t.stats_24h.out_min;return o`<article class="ucard" tabindex="0" role="button" data-temp-unit=${t.id} data-status=${i} data-look=${n} ?data-stale=${e}
        aria-label=${`${t.name}: ${s(wt[i])}`} @pointerdown=${p=>this.down(p,t.id)} @click=${p=>this.tap(p,t.id)}
        @keydown=${p=>this.key(p,t.id)} @contextmenu=${p=>p.preventDefault()}>
      <div class="uhead"><h3>${t.name}${t.area_name?o`<small>${t.area_name}</small>`:c}</h3>
        <span class="badge" data-look=${n}><sw-icon name=${Ut[i]} size="14"></sw-icon>${s(wt[i])}</span></div>
      <div class="ubody">
        ${ct(t,n,e||t.status==="offline"||t.trend==="flat"&&t.status==="ok"?null:t.trend)}
        <div class="umeta">
          <div class="chips" data-temp-chips>${l.map(p=>o`<span class="chip" data-tone=${p.tone} data-chip=${p.id}><sw-icon name=${p.icon} size="12"></sw-icon>${p.text}</span>`)}</div>
          ${te(t,a)}
          <div class="axis" aria-hidden="true"><span>−24</span><span>−18</span><span>−12</span><span>−6</span><span>${s("now")}</span></div>
          <div class="row2"><span>${s("last24")} · ${h?s("outOfRange",{d:k(h)}):s("allInRange")}</span><span>${t.updated_at?s("updated",{ago:Qe(t.updated_at,a)}):""}</span></div>
        </div>
      </div>
      ${this.editing&&this.access.manage?o`<div class="hand"><button type="button" class="btn sm" data-temp-edit=${t.id} aria-label=${`${s("edit")} ${t.name}`} @pointerdown=${p=>p.stopPropagation()}
            @click=${p=>{p.stopPropagation(),this.wizard=t.id}}><sw-icon name="edit" size="14"></sw-icon></button></div>`:c}
    </article>`}reportOverlays(){const t=this.data?.units??[];return o`${this.report!==null?o`<temp-report .units=${t} .preselect=${this.report} .canSend=${this.access.manage} .canLink=${this.access.link} @close=${()=>{this.report=null}}
          @done=${e=>this.flash(e.detail)} @whatsapp=${e=>{this.report=null,this.wa=e.detail}}></temp-report>`:c}
      ${this.wa!==null?o`<temp-wa .units=${t} .params=${this.wa} @close=${()=>{this.wa=null}}></temp-wa>`:c}`}render(){if(!this.access.view)return o`<sw-state-panel state="forbidden" data-state="forbidden"></sw-state-panel>`;if(this.isLog())return o`<temp-log .units=${this.data?.units??[]} .unitFilter=${this.route?.params.get("unit")??""} .canSend=${this.access.manage}
        @back=${()=>{window.location.hash=mt}} @report=${d=>{this.report=d.detail}}
        @whatsapp=${d=>{this.wa={units:d.detail,range:"24h",lang:"he"}}}></temp-log>${this.reportOverlays()}`;if(!this.data)return this.error?o`<sw-page heading=${s("title")} data-infra-page="temperature"><sw-state-panel state="error" heading=${s("loadError")} hint=${this.error} actionLabel=${s("retry")} @action=${()=>void this.load()} data-state="error"></sw-state-panel></sw-page>`:o`<sw-page heading=${s("title")} data-infra-page="temperature"><div class="skl" data-state="loading" role="status" aria-busy="true" aria-label=${s("loading")}>
            <div class="kpis" aria-hidden="true">${[0,1,2,3,4,5].map(()=>o`<div class="sk sk-kpi"></div>`)}</div>
            <div class="grid" aria-hidden="true">${[0,1,2].map(()=>o`<div class="sk sk-card"></div>`)}</div>
          </div></sw-page>`;const t=this.data.units,e=os(this.access.manage,this.editing),a=this.data.stale,r=Date.now(),i=J(),n=t.filter(d=>d.door).length,l=a?s("subtitleStale"):s("subtitle",{n:t.length,d:n}),h=o`<div class="meta" slot="actions">
        ${e.doneButton?o`<span class="editbanner"><sw-icon name="edit" size="14"></sw-icon>${s("editBanner")}</span>`:c}
        ${this.pager(t.filter(d=>Lt(d,this.kpi,a)))}
        ${t.length?o`<a class="btn" href=${`${mt}/log`} data-temp-log><sw-icon name="list" size="16"></sw-icon>${s("alertLog")}</a>`:c}
        ${e.newButton?o`<sw-button variant="primary" icon="plus" data-temp-new @click=${()=>{this.wizard=""}}>${s("newUnit")}</sw-button>`:c}
        ${e.doneButton?o`<sw-button icon="check" data-temp-edit-done @click=${()=>{this.editing=!1}}>${s("editDone")}</sw-button>`:c}
      </div>`,p=d=>o`<sw-page heading=${s("title")} subheading=${l} data-infra-page="temperature">${h}${d}</sw-page>`,m=o`${this.wizard!==null?o`<temp-wizard .unitId=${this.wizard||null} @close=${()=>{this.wizard=null}}
            @saved=${d=>{this.wizard=null,this.flash(d.detail),this.load()}}
            @removed=${d=>{this.wizard=null,this.openId=null,this.flash(d.detail),this.load()}}></temp-wizard>`:c}
      ${this.reportOverlays()}`,b=o`
      ${this.openId&&t.some(d=>d.id===this.openId)?o`<temp-detail .unit=${t.find(d=>d.id===this.openId)} .units=${t} .canAck=${this.data.can_ack} .canManage=${this.access.manage} .explain=${this.data.explain!==!1} .stale=${a}
            @close=${()=>this.closeDetail()} @open-unit=${d=>{this.openId=d.detail}}
            @edit=${()=>{this.wizard=this.openId}} @report=${d=>{this.report=[d.detail]}} @changed=${d=>{this.flash(d.detail),this.load()}}>${m}</temp-detail>`:m}
      ${this.toast?o`<div class="toast" role="status" aria-live="polite">${this.toast}</div>`:c}`;if(!t.length)return p(o`
        <div class="empty" data-state="empty"><div class="art"><sw-icon name="thermometer" size="34"></sw-icon></div><h2>${s("emptyTitle")}</h2><p>${s("emptyBody")}</p>
          ${e.addCard?o`<button type="button" class="btn pri" data-temp-add-first @click=${()=>{this.wizard=""}}><sw-icon name="plus" size="16"></sw-icon>${s("addFirst")}</button>`:this.access.manage?o`<span class="hint">${s("emptyHint")}</span>`:c}</div>
        ${b}`);const w=t.filter(d=>Lt(d,this.kpi,a)),v=e.addCard?o`<button type="button" class="add" data-temp-add @click=${()=>{this.wizard=""}}><div><b>+</b>${s("addCard")}<br /><small>${s("addCardSub")}</small></div></button>`:c;return p(o`
      ${a?o`<div class="banner" role="status" data-temp-stale><sw-icon name="offline" size="18"></sw-icon><span>${s("staleBanner")}</span></div>`:c}
      ${this.kpis(t,a)}
      ${this.floorBar(t)}
      ${this.cards(w,a,r,i,v)}
      ${b}`)}};R.styles=[X,K`
    :host {
      display: flex; flex-direction: column; inline-size: 100%; box-sizing: border-box;
    }
    sw-page { flex: 1 1 auto; min-block-size: 0; }
    .meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .editbanner { display: inline-flex; align-items: center; gap: 6px; color: var(--sw-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .banner {
      display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-radius: var(--sw-r-md); background: var(--sw-offline-soft);
      color: var(--sw-offline-text); font-size: var(--sw-fs-sm);
    }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    /* POLISH-CONTROL-297 round 2: the number is the hero of the tile (display size, heavy, tight, tabular), the tile on the card elevation */
    /* R5-MEDIA-ENERGY-297 (HOMEFABLE tiers): the counter is a tone step DOWN from the unit cards (surface-2, a hairline, no shadow) so the
       cards read as the page's objects; its label gets two lines before an ellipsis; a chosen counter is a filled status field */
    /* loop 2 (visible-difference test): surface-2 is 3 % from white and read as "another white card"; the counter is now a surface-3 well with
       no outline and no shadow, its mark a 20 px disc with a ring; a counter that is not zero on an alerting status is a filled status field
       (impeccable detect flagged the first try - a 6 px side border - as the "side-tab accent border" tell; replaced by the field) */
    .kpi {
      display: flex; align-items: center; gap: 14px; padding: 12px 16px; border-radius: var(--sw-r-lg); background: var(--sw-surface-3);
      border: 1px solid transparent; box-shadow: none; font: inherit; color: inherit; text-align: start; cursor: pointer; min-inline-size: 0;
      touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none;
    }
    .kpi > div { min-inline-size: 0; }
    /* POLISH136: the KPI is a filter button - it answers hover (fine pointers only), press and keyboard like the cards */
    .kpi { transition: border-color var(--sw-t-fast) var(--sw-ease), background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out); }
    .kpi:active { transform: scale(var(--sw-press-scale)); background: var(--sw-surface-3); }
    .kpi[aria-pressed='true'] { border-color: var(--c); background: color-mix(in srgb, var(--c) 20%, var(--sw-surface)); box-shadow: inset 0 0 0 1px var(--c); }
    .kpi[aria-pressed='true'] span.l { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .kpi .dot { inline-size: 20px; block-size: 20px; border-radius: 50%; background: var(--c); flex: none; box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 22%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.35); }
    .kpi b { display: block; font-size: var(--sw-fs-4xl); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -0.03em; color: var(--sw-heading, var(--sw-text)); }
    .kpi span.l { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; margin-block-start: 4px; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); color: var(--sw-text-2); overflow: hidden; line-height: 1.25; }
    .kpi[data-k='total'] { --c: var(--sw-accent); }
    .kpi[data-nz][data-look='alarm'], .kpi[data-nz][data-look='warn'], .kpi[data-nz][data-look='off'], .kpi[data-nz][data-k='door'] { background: color-mix(in srgb, var(--c) 18%, var(--sw-surface)); }
    .kpi[data-nz][data-look='alarm'] b, .kpi[data-nz][data-look='warn'] b { color: var(--c-text, var(--sw-heading)); }
    .kpi[data-nz] span.l { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .kpi[data-k='door'] { --c: var(--tc-door); }
    .kpi:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(380px, 100%), 1fr)); gap: 16px; }
    .ucard {
      -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
      position: relative; display: flex; flex-direction: column; gap: 12px; padding: 18px; border-radius: var(--sw-r-lg); overflow: hidden;
      /* R5-MEDIA-ENERGY-297: the unit card is the hero tier - the ladder's second step and a lit top edge */
      background: var(--sw-surface); border: 1px solid var(--sw-border); box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight); min-inline-size: 0; cursor: pointer;
      /* POLISH136: a tappable card confirms the press (transform only, token durations - zero under reduced motion) */
      transition: border-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .ucard:active { transform: scale(var(--sw-press-scale)); box-shadow: var(--sw-shadow-1); }
    /* R5-MEDIA-ENERGY-297 (status as a filled field): an alerting card is a solid tinted field of its colour with a strong frame - readable from
       across the room, in light and in dark - never a 7 % wash */
    .ucard[data-look='alarm'] { border-color: color-mix(in srgb, var(--tc-alarm) 75%, transparent); background: color-mix(in srgb, var(--tc-alarm) 16%, var(--sw-surface)); }
    .ucard[data-look='warn'] { border-color: color-mix(in srgb, var(--tc-warn) 75%, transparent); background: color-mix(in srgb, var(--tc-warn) 14%, var(--sw-surface)); }
    .ucard[data-look='alarm'] .chip, .ucard[data-look='warn'] .chip { background: color-mix(in srgb, var(--sw-surface) 55%, transparent); }
    .ucard[data-look='off'] { border-style: dashed; }
    .ucard:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    /* round 2 (find-animation-opportunities, occasional screen entry): the cards arrive as a 40 ms cascade - transform and opacity only;
       under reduced motion only the fade remains */
    @media (prefers-reduced-motion: no-preference) {
      .ucard { animation: tp-in 360ms var(--sw-ease-out) both; animation-delay: calc(var(--i, 0) * 40ms); }
    }
    @media (prefers-reduced-motion: reduce) {
      .ucard { animation: tp-fade 200ms var(--sw-ease) both; }
    }
    .grid > .ucard:nth-child(2) { --i: 1; } .grid > .ucard:nth-child(3) { --i: 2; } .grid > .ucard:nth-child(4) { --i: 3; }
    .grid > .ucard:nth-child(5) { --i: 4; } .grid > .ucard:nth-child(6) { --i: 5; } .grid > .ucard:nth-child(n + 7) { --i: 6; }
    @keyframes tp-in { from { opacity: 0; transform: translateY(10px) scale(0.985); } }
    @keyframes tp-fade { from { opacity: 0; } }
    .uhead { display: flex; align-items: flex-start; gap: 10px; min-inline-size: 0; }
    /* R5-MEDIA-ENERGY-297: the unit name is the card's title - 20 px / 800 in the heading ink */
    .uhead h3 { margin: 0; font-size: var(--sw-fs-2xl); font-weight: 800; letter-spacing: -0.02em; line-height: 1.15; color: var(--sw-heading); flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .uhead h3 small { display: block; color: var(--sw-text-2); font-size: var(--sw-fs-state); font-weight: var(--sw-fw-regular); overflow: hidden; text-overflow: ellipsis; }
    .ubody { display: flex; gap: 14px; align-items: center; min-inline-size: 0; }
    .umeta { flex: 1; display: grid; gap: 6px; min-inline-size: 0; }
    .row2 { display: flex; justify-content: space-between; gap: 8px; color: var(--sw-text-2); font-size: var(--sw-fs-xs); flex-wrap: wrap; }
    .hand { position: absolute; inset-block-start: 10px; inset-inline-end: 10px; }
    .add {
      display: grid; place-items: center; min-block-size: 220px; border-radius: var(--sw-r-lg); border: 2px dashed var(--sw-border); background: transparent;
      color: var(--sw-text-2); text-align: center; padding: 16px; font: inherit; cursor: pointer;
    }
    .add b { display: block; font-size: var(--sw-fs-3xl); color: var(--sw-accent); line-height: 1; }
    .add small { color: var(--sw-text-3); }
    .add:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 3px; }
    .kpi[data-k='health'] { --c: var(--sw-warning); }
    /* phase 3 (idea 7): area groups, like the floors tree of the other screens; a quick floor filter */
    .floors { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .floors button {
      border: 1px solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text-2); border-radius: var(--sw-r-pill); padding: 4px 12px; font: inherit;
      font-size: var(--sw-fs-sm); cursor: pointer; min-block-size: var(--sw-ctl-h-sm);
      transition: border-color var(--sw-t-fast) var(--sw-ease), background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    .floors button:active { transform: scale(0.97); }
    /* DOMUS-DEFAULT-2439: the product's one selected chip (styles/chip-selected.ts) and its check mark */
    .floors button[aria-pressed='true'] { ${We} }
    .floors button[aria-pressed='true']::before { ${je} }
    .floors button:focus-visible, .ghead:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    .groups { display: grid; gap: 18px; }
    .group { display: grid; gap: 10px; }
    .ghead {
      display: flex; align-items: center; gap: 10px; border: 0; background: transparent; padding: 4px 6px; font: inherit; color: inherit; cursor: pointer; text-align: start;
      inline-size: 100%; min-block-size: 32px; border-radius: var(--sw-r-md); transition: background-color var(--sw-t-fast) var(--sw-ease);
    }
    .ghead h2 { margin: 0; font-size: var(--sw-fs-xl); font-weight: 800; color: var(--sw-heading); letter-spacing: -0.01em; }
    .ghead small { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .ghead .dot { inline-size: 10px; block-size: 10px; border-radius: 50%; background: var(--c); flex: none; }
    .ghead .chev { margin-inline-start: auto; color: var(--sw-text-3); transition: transform var(--sw-t-fast) var(--sw-ease-out); }
    .ghead[aria-expanded='false'] .chev { transform: rotate(-90deg); }
    .empty { display: grid; justify-items: center; gap: 10px; text-align: center; padding: 40px 16px; }
    .empty .art { inline-size: 72px; block-size: 72px; border-radius: 50%; display: grid; place-items: center; background: var(--sw-accent-soft); color: var(--sw-accent); }
    .empty h2 { margin: 0; font-size: var(--sw-fs-xl); }
    .empty p { margin: 0; max-inline-size: 520px; color: var(--sw-text-2); }
    .toast {
      position: fixed; inset-block-end: calc(var(--sw-bottomnav-h, 0px) + 20px); inset-inline: 0; margin-inline: auto; inline-size: max-content; max-inline-size: 90vw;
      background: var(--sw-toast-bg); color: var(--sw-toast-text); border-radius: var(--sw-r-pill); padding: 8px 16px; z-index: var(--sw-z-toast); box-shadow: var(--sw-shadow-2);
      /* POLISH136: the toast rises in instead of popping (token duration: zero under reduced motion). STARTING-STYLE-AUDIT-2520 (the
         FLAKY-FIX-2520 rule of sw-dialog): by transform only - an opacity fade put its text below contrast; full contrast from the first frame */
      opacity: 1; transform: translateY(0); transition: transform var(--sw-t-med) var(--sw-ease);
    }
    @starting-style { .toast { transform: translateY(8px); } }
    /* POLISH136: the header actions and the add card answer a press like every other control on the page */
    .meta .btn, .hand .btn, .add { transition: border-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease); }
    .meta .btn:active, .hand .btn:active { transform: scale(0.97); }
    .add:active { transform: scale(0.99); }
    /* POLISH136: the loading state draws the shape of the page (title, KPI row, three cards) instead of a blank screen; .skl was never
       defined for this screen (the generator and elevators screens share the gap - noted for the round) */
    .skl { display: flex; flex-direction: column; gap: 14px; }
    .sk {
      border-radius: var(--sw-r-md); border: 1px solid var(--sw-border); box-sizing: border-box;
      background: linear-gradient(90deg, var(--sw-surface-3) 0%, var(--sw-surface) 50%, var(--sw-surface-3) 100%); background-size: 200% 100%; animation: tp-shimmer 1.4s var(--sw-ease) infinite;
    }
    .sk-kpi { block-size: 64px; }
    .sk-card { block-size: 236px; border-radius: var(--sw-r-lg); }
    @keyframes tp-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    /* POLISH136: hover is only for fine pointers - a touch must not leave a card lit */
    @media (hover: hover) and (pointer: fine) {
      .ucard:hover { box-shadow: var(--sw-shadow-3), inset 0 1px 0 var(--sw-highlight); }
      .ucard:hover:not([data-look='alarm']):not([data-look='warn']) { border-color: var(--sw-border-strong); }
      .kpi:hover { border-color: var(--sw-border-strong); }
      .floors button:hover { border-color: var(--sw-border-strong); color: var(--sw-text); }
      .ghead:hover { background: var(--sw-surface-2); }
      .add:hover { border-color: var(--sw-border-strong); color: var(--sw-text); }
    }
    /* NOSCROLL-1366-2437 (owner rule: a control screen never scrolls; audit round 30: 76 px over at 1366x768): from 1101 px (a desktop; the 1024 px tablet keeps the page as it was) the screen keeps
       its box (the shell gives it the room under the tabs) and the unit cards are pages (the pager sits beside "יומן התראות"); a short window
       (<= 820 px high) draws the counters and the cards a step denser, so two rows of cards fit at 1366x768. Tablet and phone unchanged. */
    @media (min-width: 1101px) {
      :host { gap: 12px; }
      .grid { gap: 14px; }
    }
    /* PAGING-SETTING-2439: the long lists scroll (הגדרות › כללי) - the screen keeps its box, the counters and the floors stay, and the
       unit cards scroll inside their own region (measured: layout-noscroll-1366 case temperature-many) */
    @media (min-width: 1101px) {
      :host([data-long-lists='scroll']) { block-size: 100%; min-block-size: 0; }
      :host([data-long-lists='scroll']) sw-page { block-size: 100%; min-block-size: 0; }
      :host([data-long-lists='scroll']) [data-temp-grid],
      :host([data-long-lists='scroll']) [data-temp-groups] { flex: 1 1 auto; min-block-size: 0; overflow-y: auto; overscroll-behavior: contain; align-content: start; }
      /* a card clips its overflow, so its rows would shrink to the box instead of overflowing it: rows keep their content height */
      :host([data-long-lists='scroll']) [data-temp-grid],
      :host([data-long-lists='scroll']) [data-temp-groups] { grid-auto-rows: max-content; }
    }
    @media (min-width: 1101px) and (max-height: 820px) {
      :host { padding-block: 10px 16px; }
      .kpi { padding: 8px 14px; gap: 12px; }
      .kpi b { font-size: var(--sw-fs-3xl); }
      .kpi .dot { inline-size: 16px; block-size: 16px; }
      .ucard { padding: 14px 16px; gap: 8px; }
      .ucard .spark { block-size: 44px; }
      .umeta { gap: 4px; }
    }
    @media (max-width: 600px) {
      /* round 2 loop 1: on a phone the tile's word may take two lines instead of an ellipsis */
      .kpi span.l { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; line-height: 1.25; }
      .ubody { gap: 10px; }
    }
    @media (max-width: 420px) {
      .ubody { flex-direction: row; }
      .chips { justify-content: flex-start; }
    }
  `,Ye];P([z({attribute:!1})],R.prototype,"route",2);P([u()],R.prototype,"access",2);P([u()],R.prototype,"data",2);P([u()],R.prototype,"error",2);P([u()],R.prototype,"editing",2);P([u()],R.prototype,"kpi",2);P([u()],R.prototype,"openId",2);P([u()],R.prototype,"wizard",2);P([u()],R.prototype,"report",2);P([u()],R.prototype,"wa",2);P([u()],R.prototype,"floor",2);P([u()],R.prototype,"collapsed",2);P([u()],R.prototype,"page",2);P([u()],R.prototype,"per",2);R=P([Q("infra-temperature")],R);export{R as InfraTemperature};
