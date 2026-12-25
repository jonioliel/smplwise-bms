import{n as nt,E as y,o as L,a as pt,b as o,A as m,is,av as R,q as it,A1 as de,m3 as rs,A2 as os,bP as De,z as Xt,A3 as Ct,A4 as Ue,A5 as ls,hm as cs,eU as Be,ir as He,am as Wt,dE as ds,eW as hs,A6 as ps}from"./index-B1w5DxY2.js";import{h as ft}from"./routes-DDcf53xZ.js";import{F as Zt,G as ne,m as l,H as Et,T as ms,V as oe,p as W,I as ze,v as x,J as Fe,K as F,L as z,A as zt,M as Nt,N as Z,O as We,P as It,d as D,Q as qt,R as we,g as us,U as fe,W as Mt,X as Pe,e as Tt,r as Jt,Y as ws,Z as ge,_ as ie,z as Me,i as re,S as Ve,h as mt,$ as ve,a0 as fs,a1 as gs,n as Q,u as Ge,a2 as vs,a3 as Ke,k as ae,a4 as Xe,a5 as Ye,a6 as Vt,a7 as Yt,a8 as Ze,a9 as Gt,aa as Je,ab as Qe,ac as ts,ad as he,ae as $s,af as $e,ag as Ae,ah as bs,ai as xs,aj as ys,ak as ks,al as zs,am as Ms,an as _s,ao as Os}from"./settings-tree-BzMqLCe4.js";import"./sw-place-tree-CHrsDc32.js";import"./sw-table-CFnG5bA1.js";import"./sw-pager-l5vKdWGb.js";import{s as Ps,a as As,v as Ss}from"./electricity-totals-D780uB2D.js";import{t as Ls}from"./meters-page-base-DZnP3QjP.js";import{c as Rs,a as ut}from"./format-Eb6WLxLB.js";import{s as vt,m as Bt,c as _t,T as Ht}from"./dialog-B0muyHAC.js";import{g as te,h as K,t as es,j as Se,k as Ns,i as J,l as Le,o as ss,f as js,s as qs,r as C,n as T,A as Kt,e as q,p as pe,q as me,u as Ts,P as ct,a as Ot,b as wt,v as et,w as S,U as kt,d as be,R as Dt,x as xe,y as Cs,z as yt,T as Es}from"./model-DEx9o0lO.js";import{t as Re,a as Is,C as Ds,c as xt}from"./store-C6ouL24y.js";import{n as Us,c as ye}from"./electricity-control-DbtvZLzy.js";import{c as Bs,a as Hs}from"./chart-dir-DWBS0-ZD.js";import"./sw-logo-art-PLtEZJxU.js";import"./electricity-billing-AM8nqRUc.js";import"./bill-pdf-foE1WsVB.js";import"./customers-DyTJS3n3.js";import"./elec-format-DMVxgbq4.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./styles-B3ohqefG.js";import"./meter-card-base-CI0931oS.js";import"./way-back-DG-hjDrr.js";import"./bubble-chrome-5b0o4MKN.js";import"./doors-Da7QDBYw.js";import"./customer-card-B53joV2z.js";import"./unit-name-BshgvQJP.js";import"./meter-readings-BVl8EZpr.js";import"./fixtures-D0j0Y8YX.js";import"./customer-form-qA6BQ7Hi.js";import"./if-defined-DwnR2tmR.js";import"./confirm-dialog-CQSx-9No.js";import"./sw-chip-choice-CZcW_hkC.js";import"./payments-words-DJ-o_oAy.js";import"./unit-types-logic-CNmeSZTq.js";import"./tenants-DjhlGo0Y.js";import"./toast-controller-BPX0Tkjm.js";import"./infra-pages-NbEcVZkF.js";var Fs=Object.defineProperty,Ws=Object.getOwnPropertyDescriptor,H=(t,e,s,n)=>{for(var a=n>1?void 0:n?Ws(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Fs(e,s,a),a};const Ne=1728e5,ue=(t,e)=>(t.lacks??[]).find(s=>e>=s.from&&(e<s.to||e===s.to&&e===t.points.at(-1)?.t))?.label??"";let E=class extends pt{constructor(){super(...arguments),this.lines=[],this.refs=[],this.unit="",this.label="",this.digits=1,this.from=0,this.to=1,this.zero=!1,this.band=!1,this.marks=!1,this.small=!1,this.w=0,this.h=0,this.hot=-1,this.said=""}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{const e=Math.round(t?.contentRect.width??0),s=Math.round(t?.contentRect.height??0);(e!==this.w||s!==this.h)&&(this.w=e,this.h=s)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}get base(){return this.lines.reduce((t,e)=>e.points.length>t.length?e.points:t,[])}move(t,e,s){const n=this.base;if(!n.length)return;const a=this.from+(t-this.getBoundingClientRect().left-e)/s*(this.to-this.from);let r=0;n.forEach((i,c)=>{Math.abs(i.t-a)<Math.abs((n[r]?.t??0)-a)&&(r=c)}),this.hot=r}onKey(t){const e=this.base.length,s={ArrowLeft:-1,ArrowRight:1,Home:-e,End:e}[t.key];if(s===void 0||!e)return;t.preventDefault(),this.hot=Math.min(e-1,Math.max(0,(this.hot<0?e-1:this.hot)+s));const n=this.base[this.hot];this.said=`${this.when(n.t)}. ${this.lines.map(a=>`${this.lines.length>1?`${a.name}: `:""}${[this.valueAt(a,n.t),ue(a,n.t)].filter(Boolean).join(", ")}`).join(", ")}`}quiet(){this.hot=-1,this.said=""}when(t){return`${this.to-this.from>Ne?`${Zt(t)} `:""}${ne(t)}`}valueAt(t,e){const s=te(t.points,e)?.v;return s==null?l("noRead"):`${K(s,this.digits)} ${this.unit}`}render(){const{w:t,h:e}=this;if(t<60||e<40)return o`<div class="box"></div>`;const s=$=>K($,this.digits),n=this.lines.flatMap($=>$.points.filter(k=>k.v!==null).flatMap(k=>[k.v,...this.band&&k.lo!==void 0?[k.lo,k.hi]:[]])).concat(this.refs.map($=>$.v));let a=n.length?Math.min(...n):0,r=n.length?Math.max(...n):1;this.zero&&(a=Math.min(0,a)),r-a<1e-6&&(r=a+(Math.abs(a)*.02||1));const i=es(a,r,Math.max(2,Math.min(5,Math.floor(e/44))));a=Math.min(a,i[0]??a),r=Math.max(r,i.at(-1)??r);const c=Math.max(0,...i.map($=>(String($).split(".")[1]??"").length)),f=i.map($=>K($,Math.min(2,c))),p=this.lines.filter($=>$.tone!=="soft").length>1,d=Math.max(...f.map($=>$.length))*6.4+10,h=p&&t>420?Math.min(t*.2,Math.max(...this.lines.map($=>$.name.length))*7+18):10,u=Math.max(4,Math.floor((h-18)/7)),w=this.marks?20:10,b=20,g=t-d-h,v=e-w-b,P=Math.max(1,Math.ceil(13/(v/Math.max(1,i.length-1)))),M=$=>d+($-this.from)/(this.to-this.from)*g,A=$=>w+(1-($-a)/(r-a))*v,_=this.lines[0],j=_?Se(this.band?_.points:_.points.map(({t:$,v:k})=>({t:$,v:k}))):null,rt=$=>$.reduce((k,N)=>(N.v===null?k.push([]):k.at(-1).push(N),k),[[]]).filter(k=>k.length),Y=($,k)=>$.map((N,lt)=>`${lt?"L":"M"}${M(N.t).toFixed(1)} ${A(k(N)).toFixed(1)}`).join(""),Lt=($,k)=>[...$].reverse().map(N=>`L${M(N.t).toFixed(1)} ${A(k(N)).toFixed(1)}`).join(""),ot=this.lines.filter($=>$.tone!=="soft"),O=this.gapsOf(this.base.map($=>({t:$.t,v:ot.some(k=>te(k.points,$.t)?.v!=null)?0:null}))),I=p&&h>20?this.endNames(A,w,w+v):[],B=this.hot>=0?this.base[this.hot]:void 0,Rt=[this.label,...ot.map($=>{const k=Se($.points.map(({t:lt,v:ce})=>({t:lt,v:ce}))),N=k?l("chartSay",{min:`${s(k.min.v)} ${this.unit}`,max:`${s(k.max.v)} ${this.unit}`}):l("noReads");return ot.length>1?`${$.name}: ${N}`:N})].join(". ");return o`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${Rt} data-mc-chart
        @pointermove=${$=>this.move($.clientX,d,g)} @pointerdown=${$=>this.move($.clientX,d,g)}
        @pointerleave=${$=>$.pointerType!=="touch"&&this.quiet()} @blur=${()=>this.quiet()} @keydown=${$=>this.onKey($)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${i.map(($,k)=>R`<line class="grid" x1=${d} x2=${d+g} y1=${A($)} y2=${A($)}></line>${k%P?m:R`<text x=${d-8} y=${A($)+4} text-anchor="end">${f[k]}</text>`}`)}
        ${Ns(this.from,this.to,g).map($=>R`<text x=${Math.min(d+g-14,Math.max(d+14,M($)))} y=${e-4} text-anchor="middle">${this.to-this.from<=Ne?ne($):Zt($)}</text>`)}
        ${ot.length===1?this.lackSpans(_,M,A,w,v):m}
        ${O.map($=>R`<rect x=${M($.from)} y=${w} width=${Math.max(2,M($.to)-M($.from))} height=${v} fill="url(#none)"></rect>${M($.to)-M($.from)>90?R`<text class="name halo" x=${(M($.from)+M($.to))/2} y=${w+v/2} text-anchor="middle">${l("noReads")}</text>`:m}`)}
        ${[...this.lines].reverse().map($=>R`<g class=${$.tone==="soft"?"soft":`t${$.tone}`}>
          ${rt($.points).map(k=>R`${this.band&&$.tone!=="soft"&&k[0]?.lo!==void 0?R`<path class="wash" d=${`${Y(k,N=>N.hi??N.v)}${Lt(k,N=>N.lo??N.v)}Z`}></path>`:m}
            ${this.small&&$===_?R`<path class="wash" d=${`${Y(k,N=>N.v)}L${M(k.at(-1)?.t??0)} ${A(a)}L${M(k[0]?.t??0)} ${A(a)}Z`}></path>`:m}
            ${k.length>1?R`<path class="line" d=${Y(k,N=>N.v)}></path>`:R`<circle class="dot" r="3" cx=${M(k[0]?.t??0)} cy=${A(k[0]?.v)}></circle>`}
            ${ot.length>1?($.lacks??[]).map(N=>(lt=>lt.length>1?R`<path class="line part" data-mc-part d=${Y(lt,ce=>ce.v)}></path>`:m)(k.filter(lt=>lt.t>=N.from&&lt.t<=N.to))):m}`)}
          ${$.tone!=="soft"?rt($.points).slice(-1).map(k=>R`<circle class="dot" r="4.5" cx=${M(k.at(-1)?.t??0)} cy=${A(k.at(-1)?.v)}></circle>`):m}</g>`)}
        ${this.refs.map($=>R`<line class="ref" x1=${d} x2=${d+g} y1=${A($.v)} y2=${A($.v)}></line><text class="mark halo" x=${d+6} y=${A($.v)-5}>${$.label}</text>`)}
        ${this.marks&&j&&j.max.v-j.min.v>1e-6?R`<g class="t1">${this.mark(M(j.max.t),A(j.max.v),l("maxAt",{v:s(j.max.v)}),-9,d,g)}${this.mark(M(j.min.t),A(j.min.v),l("minAt",{v:s(j.min.v)}),A(j.min.v)+18>w+v?-9:16,d,g)}</g>`:m}
        ${I.map($=>R`<g class="t${$.tone}">${Math.abs($.y-$.at)>3?R`<path class="cross" d=${`M${d+g+6} ${$.at}L${d+g+13} ${$.y}`}></path>`:m}<text class="name" x=${d+g+15} y=${$.y+4}>${$.name.length>u?`${$.name.slice(0,u-1)}…`:$.name}</text></g>`)}
        ${B?R`<line class="cross" x1=${M(B.t)} x2=${M(B.t)} y1=${w} y2=${w+v}></line>${this.lines.map($=>{const k=te($.points,B.t);return k?.v==null?m:R`<g class=${$.tone==="soft"?"soft":`t${$.tone}`}><circle class="dot" r="4.5" cx=${M(k.t)} cy=${A(k.v)}></circle></g>`})}`:m}
      </svg>
      ${B?this.tip(B,M(B.t),t,s):m}<span style=${is} role="status">${this.said}</span>
    </div>`}mark(t,e,s,n,a,r){const i=s.length*3.4;return R`<circle class="dot" r="4" cx=${t} cy=${e}></circle><text class="mark halo" x=${Math.min(a+r-i,Math.max(a+i,t))} y=${e+n} text-anchor="middle">${s}</text>`}lackSpans(t,e,s,n,a){return(t?.lacks??[]).map(r=>{const i=e(Math.max(r.from,this.from)),c=e(Math.min(r.to,this.to)),f=r.label.length*3.5+34,p=(t?.points??[]).flatMap(u=>u.v!==null&&Math.abs(e(u.t)-(i+c)/2)<f?[s(u.v)]:[]),d=Math.min(n+a,...p)-n,h=n+a-Math.max(n,...p);return R`<rect class="lack" data-mc-lack x=${i} y=${n} width=${Math.max(2,c-i)} height=${a}><title>${r.label}</title></rect>${c-i>r.label.length*7+8?R`<text class="lack halo" x=${(i+c)/2} y=${d>40||d>=h?n+14:n+a-8} text-anchor="middle">${r.label}</text>`:m}`})}gapsOf(t){const e=[];return t.forEach((s,n)=>{if(s.v!==null)return;const a=n?t[n-1].t:s.t,r=t[n+1]?.t??this.to,i=e.at(-1);i&&i.to>a?i.to=r:e.push({from:a,to:r})}),e}endNames(t,e,s){const a=this.lines.filter(i=>i.tone!=="soft").map(i=>{const c=[...i.points].reverse().find(f=>f.v!==null)?.v;return{name:i.name,tone:i.tone,at:c==null?s:t(c),y:c==null?s:t(c)}}).sort((i,c)=>i.y-c.y);return a.forEach((i,c)=>{const f=a[c-1];i.y=Math.max(i.y,f?f.y+16:e)}),(a.at(-1)?.y??0)-s>0&&[...a].reverse().forEach((i,c,f)=>{const p=f[c-1];i.y=Math.min(i.y,p?p.y-16:s)}),a}tip(t,e,s,n){const a=e>s/2?`right:${Math.round(s-e+12)}px`:`left:${Math.round(e+12)}px`;return o`<div class="tip" aria-hidden="true" style=${a} data-mc-tip>
      <b>${this.when(t.t)}</b>
      ${this.lines.map(r=>{const i=te(r.points,t.t);return o`<i class=${r.tone==="soft"?"soft":`t${r.tone}`}></i><span>${r.name}</span><strong>${this.valueAt(r,t.t)}</strong>
          ${this.band&&this.lines.length===1&&i?.lo!==void 0&&i.hi!==void 0&&i.hi-i.lo>1e-6?o`<small>${l("between",{a:n(i.lo),b:n(i.hi)})}</small>`:m}
          ${ue(r,t.t)?o`<small>${ue(r,t.t)}</small>`:m}`})}
    </div>`}};E.styles=[vt,nt`
      :host {
        display: block;
        position: relative;
        min-inline-size: 0;
        min-block-size: 0;
        block-size: 100%;
        direction: ltr;
      }
      .box {
        position: absolute;
        inset: 0;
      }
      svg {
        display: block;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        touch-action: pan-y;
      }
      svg:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.15rem;
        border-radius: var(--sw-r-2xs);
      }
      text {
        fill: var(--sw-text-3);
        font-family: inherit;
        font-size: var(--sw-fs-xs);
        font-variant-numeric: tabular-nums;
      }
      text.name,
      text.mark {
        fill: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .halo {
        paint-order: stroke;
        stroke: var(--sw-surface-solid);
        stroke-width: 3;
        stroke-linejoin: round;
      }
      .grid {
        stroke: var(--sw-border);
        stroke-width: 1;
        shape-rendering: crispEdges;
      }
      .ref {
        stroke: var(--sw-text-2);
        stroke-width: 1.5;
        stroke-dasharray: 6 4;
      }
      .line {
        fill: none;
        stroke: var(--c);
        stroke-width: 2;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .soft .line {
        stroke-width: 1.5;
      }
      /* a sum that lacks a meter: beside other lines its own line is broken, alone its time is tinted */
      .line.part {
        stroke: var(--sw-surface-solid);
        stroke-width: 2.6;
        stroke-dasharray: 4 5;
        stroke-linecap: butt;
      }
      .lack {
        fill: var(--sw-warning-soft);
      }
      text.lack {
        fill: var(--sw-warning-text);
        font-weight: var(--sw-fw-semibold);
      }
      .wash {
        fill: var(--c);
        opacity: 0.13;
      }
      .dot {
        fill: var(--c);
        stroke: var(--sw-surface-solid);
        stroke-width: 2;
      }
      .cross {
        stroke: var(--sw-text-3);
        stroke-width: 1;
      }
      .t1 {
        --c: var(--mc-1);
      }
      .t2 {
        --c: var(--mc-2);
      }
      .t3 {
        --c: var(--mc-3);
      }
      .t4 {
        --c: var(--mc-4);
      }
      .soft {
        --c: var(--mc-soft);
      }
      .tip {
        position: absolute;
        inset-block-start: 0;
        z-index: 2;
        display: grid;
        grid-template-columns: auto auto auto;
        gap: 0.1rem 0.5rem;
        align-items: center;
        padding: 0.45rem 0.65rem;
        border-radius: var(--sw-r-sm);
        background: var(--sw-toast-bg);
        color: var(--sw-toast-text);
        font-size: var(--sw-fs-sm);
        line-height: 1.4;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: var(--sw-shadow-2);
      }
      .tip b {
        grid-column: 1 / -1;
        font-weight: var(--sw-fw-medium);
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
      .tip i {
        inline-size: 0.8rem;
        block-size: 0.18rem;
        border-radius: var(--sw-r-pill);
        background: var(--c);
      }
      .tip strong {
        font-weight: var(--sw-fw-semibold);
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
      .tip small {
        grid-column: 2 / -1;
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
    `];H([y({attribute:!1})],E.prototype,"lines",2);H([y({attribute:!1})],E.prototype,"refs",2);H([y()],E.prototype,"unit",2);H([y()],E.prototype,"label",2);H([y({type:Number})],E.prototype,"digits",2);H([y({type:Number})],E.prototype,"from",2);H([y({type:Number})],E.prototype,"to",2);H([y({type:Boolean})],E.prototype,"zero",2);H([y({type:Boolean})],E.prototype,"band",2);H([y({type:Boolean})],E.prototype,"marks",2);H([y({type:Boolean,reflect:!0})],E.prototype,"small",2);H([L()],E.prototype,"w",2);H([L()],E.prototype,"h",2);H([L()],E.prototype,"hot",2);H([L()],E.prototype,"said",2);E=H([it("mc-chart")],E);const Vs=864e5;function jt(t,e,s=!1){const n=(t?.items??[]).filter(i=>e.includes(i.meter_id)),a=Math.floor((n[0]?.values.length??0)/2);if(!t||!a)return[];const r=s?0:a;return Array.from({length:a},(i,c)=>{const f=n.flatMap(p=>p.values[r+c]??[]);return{t:(t.start+(r+c)*t.step_seconds)*1e3+(s?Vs:0),v:f.length?f.reduce((p,d)=>p+d,0):null}})}const as=t=>t.reduce((e,s)=>s.v!==null&&(!e||s.v>e.v)?{t:s.t,v:s.v}:e,null);var Gs=Object.defineProperty,Ks=Object.getOwnPropertyDescriptor,tt=(t,e,s,n)=>{for(var a=n>1?void 0:n?Ks(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Gs(e,s,a),a};const G="_virtual",je="font-variant-numeric:tabular-nums",qe=t=>t.more?l("contd"):t.count===1?l("metersOne"):l("metersN",{n:t.count}),Te=()=>o`<span style="color:var(--sw-text-3)" title=${x("onlyLoad")} role="img" aria-label=${x("onlyLoad")}>–</span>`;let X=class extends pt{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.page=1,this.rowH=37,this.headH=37,this.give=0,this.gave="",this.box=new Et(this,".list"),this.side=new Et(this,".main"),this.treePage=0,this.rows=new Ht(this),this.totals=new ms(this,()=>this.data&&this.where!=="all"?{building:this.data.building||null,area:this.where}:null),this.virtualData=new oe(this,!0),this.virtual=[]}get meters(){return this.data?.meters??[]}get source(){return this.data?.list??[]}get alerts(){return this.data?.alerts??new Map}get live(){return this.meters.some(J)}get q(){const t=this.params,e=(s,n)=>n.includes(t.get(s))?t.get(s):n[0];return{place:t.get("place")??"all",values:t.has("values")||this.live?e("values",Pe):"energy",by:e("by",["floor","type","board"]),only:t.get("only")??"",text:t.get("q")??"",dense:t.get("dense")==="1"}}willUpdate(t){if(this.virtual=this.virtuals(),t.get("data")&&this.totals.again(),t.has("params")){const s=Number(this.params.get("page"));this.page=s>0?s:1}const e=`${this.box.w} ${document.documentElement.lang} ${this.params}`;e!==this.gave&&(this.gave=e,this.give=0)}get where(){return this.q.place===G?"all":this.q.place}get several(){return(this.data?.buildings?.buildings.length??0)>1}virtuals(){const{place:t,text:e,values:s,only:n}=this.q;if(n||s!=="power"&&s!=="energy")return[];const a=i=>t==="all"||t===G||t===`floor:${i.place?.floor_id??""}`;return W.of(this.data?.building??"").map(i=>({v:i,where:ze(i.place,this.several)})).filter(({v:i,where:c})=>a(i)&&(!e.trim()||Le([i.name,c,x("virtual")],e))).map(({v:i,where:c})=>Fe(i,c))}virtualOf(t){return F(t.id)?W.get(t.id):void 0}sumOf(t){return this.q.values==="energy"?t.today:t.now}addVirtual(){if(!W.canManage)return m;const t=this.layout==="phone"?m:"float:inline-end;display:inline-flex;align-items:center;gap:0.3em;min-block-size:1.5rem;margin-block:-0.15rem;padding:0 0.4rem;border:0;background:none;color:var(--sw-accent-text);font:inherit;font-weight:600;cursor:pointer";return o`<button type="button" class="new" data-virtual-new style=${t} aria-label=${x("makeNew")} title=${x("makeNew")} @click=${()=>z(this,{dlg:"virtual"},!0)}><sw-icon name="plus" size="14"></sw-icon>${x("addShort")}</button>`}st(t){const e=this.virtualOf(t);return e?zt(this.sumOf(e))?"alert":"ok":ss(t,this.alerts.get(t.id)??[])}inPlace(t,e){if(e==="all")return!0;if(e===G)return!1;const[s,n]=e.replace(/^floor:/,"").split("|");return t.floor===s&&(n===void 0||t.type===n)}is(t,e){return e==="alert"?(this.alerts.get(t.id)??[]).some(s=>s.kind!=="silent"&&s.kind!=="never"):e==="never"?this.st(t)==="never":t.status===e}filtered(){const{place:t,only:e,text:s}=this.q,n=new Map(this.meters.map(a=>[a.id,a.name]));return this.meters.filter(a=>this.inPlace(a,t)&&(!e||this.is(a,e))&&(!s.trim()||Le([a.name,a.customer,a.floorName,a.spot,a.typeName,a.parent?n.get(a.parent)??"":""],s)))}render(){const t=[...this.virtual,...this.filtered()];return o`${this.layout==="wide"?this.tree():m}
      <div class="main">${this.band()}${this.tools(t)}
        <div class="card" ?data-plain=${this.q.dense&&this.layout!=="phone"}><div class="list">${this.box.h?t.length?this.list(t):this.q.place===G&&!this.q.text.trim()&&(this.q.values==="phases"||this.q.values==="quality")?o`<sw-state-panel state="empty" icon="bolt" data-mc-only-load heading=${x(this.q.values==="phases"?"noPhases":"noQuality")} hint=${x("onlyLoad")} actionLabel=${x("showLoad")} @action=${()=>z(this,{values:null})}></sw-state-panel>`:o`<sw-state-panel state="empty" icon="search" heading=${l("noMatch")} actionLabel=${l("clearFilters")} @action=${()=>z(this,{place:null,only:null,q:null})}></sw-state-panel>`:m}</div>
        ${this.foot(t)}</div></div>`}tree(){const t=this.places(),e=Math.floor((this.side.h-5.5*Nt())/(2.25*Nt()+2)),s=!this.side.h||t.length<=e?t.length:Math.max(3,e-2),n=Math.max(1,Math.ceil((t.length-1)/s)),a=t.findIndex(i=>i.id===(this.q.place==="all"?this.openFloor():this.q.place)),r=Math.min(n,this.treePage||Math.floor(Math.max(0,a-1)/s)+1);return o`<div class="tree"><sw-place-tree .rows=${[...t.slice(0,1),...t.slice(1+(r-1)*s,1+r*s)]} .selected=${this.q.place} heading=${l("places")} foldLabel=${l("fold")} unfoldLabel=${l("unfold")}
        @place-select=${i=>this.choose(i.detail)}
        @place-toggle=${i=>{this.treePage=r,z(this,{open:this.openFloor()===i.detail?"-":i.detail})}}></sw-place-tree>
      ${n>1?o`<sw-pager .page=${r} .pages=${n} @page-change=${i=>this.treePage=i.detail.page}></sw-pager>`:m}</div>`}choose(t){z(this,{place:t==="all"?null:t,page:null,...t===G?{only:null}:{}})}openFloor(){return this.params.get("open")??this.q.place.split("|")[0]??""}places(){const t=this.openFloor(),e=a=>a.some(r=>["silent","alert"].includes(this.st(r)))?"warn":"ok",s=[{id:"all",kind:"all",name:l("allPlaces"),depth:0,count:this.meters.length,dot:null}],n=W.of(this.data?.building??"");n.length&&s.push({id:G,kind:"area",name:x("group"),depth:0,count:n.length,dot:n.some(a=>zt(a.now))?"warn":"ok"});for(const a of de([...this.source])){const r=`floor:${a.floor_id}`,i=this.meters.filter(c=>this.inPlace(c,r));if(s.push({id:r,kind:"floor",name:a.name,depth:0,count:a.count,dot:e(i),open:t===r}),t===r)for(const c of Re(i)){const f=i.filter(p=>p.type===c);s.push({id:`${r}|${c}`,kind:"area",name:f[0]?.typeName??"",depth:1,count:f.length,dot:e(f)})}}return s}scope(){const t=this.where,e=this.meters.filter(_=>this.inPlace(_,t)),s=new Set(e.map(_=>_.id)),n=this.source.filter(_=>s.has(_.id)),a=js(this.meters),r=rs(n,a),i=new Set(r?.map(_=>_.id)),c=e.filter(_=>i.has(_.id)),f=(_,j)=>{const rt=_.map(j).filter(Y=>Y!==null);return rt.length?rt.reduce((Y,Lt)=>Y+Lt,0):null},p=this.data?.summary,d=t==="all"&&!!p,h=t==="all"?this.data?.totals??null:this.totals.page,u=h?Ps(h,h.today):null,w=d?p.power_reason==="several_mains":!r,b=os(n),g=_=>{const j=c.find(rt=>rt.id===_.parent);return!!j&&J(j)},v=w?[]:d?e.filter(_=>p.meter_ids.includes(_.id)):c.filter(_=>!g(_)),P=jt(this.lines,v.map(_=>_.id)),M=v.length===1?v[0]:void 0,A=M&&qs(C(M,"power"))?C(M,"power"):null;return{mains:w,byMain:v.some(_=>h?.main_ids.includes(_.id)&&T(_,"power")!==null),computed:d?p.source==="meters":v.length>1,list:e,counts:b,load:w?null:d?p.power_kw:f(v,_=>T(_,"power")),last:A,said:h,use:u,today:u?.value??null,before:u?.virtual?null:h?.yesterday.total??null,several:h?.reason==="several_mains",silent:w?0:d?p.missing:v.filter(_=>_.status!=="paused"&&T(_,"power")===null).length,measured:v.some(J),line:P,prev:jt(this.lines,v.map(_=>_.id),!0),peak:w?null:d&&p.peak_kw!==null&&p.peak_at?{v:p.peak_kw,t:Date.parse(p.peak_at)}:as(P)}}band(){const t=this.scope(),e=Kt.map(g=>({k:g,n:t.list.filter(v=>(this.alerts.get(v.id)??[]).some(P=>P.kind===g)).length})).filter(g=>g.n),s=this.layout==="phone",n=t.use?.below??"",a=t.use?As(t.use):"",r=t.use?.virtual?`${t.use.virtual.name} · ${t.use.virtual.text}`:"",i=t.before?Math.round(((t.today??0)-t.before)/t.before*100):null,c=Math.max(t.today??0,t.before??0,.001),f=o`<span class="big ${s?"":"mid"}"><span class="num">${t.counts.reporting}</span><span class="u">${s?`/ ${t.counts.total}`:l("outOf",{n:t.counts.total})}</span></span>`,p=this.q.dense&&!s,d=t.load!==null&&t.said&&!t.byMain?Ss(t.said,q(t.load)):null,h=d?null:t.load??t.last?.last??null,u=t.mains?"":t.measured?t.load===null&&t.last?Z({...t.last,last:null},"power"):t.silent?We(t.silent):t.peak?l("peakAt",{v:q(t.peak.v),time:ne(t.peak.t)}):"":l("noPower"),w=Q(),b=this.meters.length<=240;return o`<section class="band" ?data-tight=${this.layout==="mid"&&this.narrow} ?data-slim=${p} aria-label=${l("summary")} data-mc-band>
      <div class="cell load"><div><span class="lbl">${l("loadNow")}${t.computed&&h!==null?It(s):m}</span>
          <span class="num big ${t.load===null&&h!==null?"mut":""}">${h===null?"–":q(h)}<span class="u">kW</span></span>
          ${s?m:d?o`<span class="sub virtual" data-virtual-load title=${u}>${d.text}</span>`:o`<span class="sub">${u}</span>`}</div>
        ${s?m:t.line.some(g=>g.v!==null)?o`<mc-chart small zero label=${l("load24")} unit="kW" digits="1" .from=${w-864e5} .to=${w}
          .lines=${[{id:"now",name:l("today"),tone:1,points:t.line},{id:"prev",name:l("yesterday"),tone:"soft",points:t.prev}]}></mc-chart>`:o`<span class="sub none">${t.measured&&this.lines?l("noHistory"):""}</span>`}</div>
      <div class="cell"><span class="lbl">${l("useToday")}</span>
        <span class="big ${s?"":"mid"}"><span class="num" data-mc-today>${t.today===null?"–":Rs(t.today)}</span><span class="u">${l("kwh")}</span></span>
        ${t.said&&t.today===null&&!n?o`<span class="sub">${l("noToday")}</span>`:m}${!s&&n?o`<span class="sub beside" data-below title=${a}>${n}</span>${r?o`<span class="sub virtual" data-virtual>${r}</span>`:m}`:m}
        ${s||i===null?m:o`<div class="pair"><i style="inline-size:${(t.today??0)/c*100}%"></i><i class="prev" style="inline-size:${(t.before??0)/c*100}%"></i>${p?m:o`<span>${i?l(i>0?"moreThan":"lessThan",{n:Math.abs(i)}):l("sameAs")}</span>`}</div>`}</div>
      ${s?o`<div class="cell"><span class="lbl">${l("answering")}</span>${f}</div>`:o`<div class="cell"><span class="lbl">${l("answering")}</span>${f}
          ${p||!b?o`<span class="sub">${this.updatedAt()}</span>`:o`<div class="wall" role="group" aria-label=${l("wall")} style=${this.meters.length>108?"grid-template-columns:repeat(30,minmax(0,1fr))":m}>${this.meters.map(g=>o`<a href=${D(g.id)} data-s=${this.st(g)} ?data-off=${!this.inPlace(g,this.where)} title=${`${g.name}: ${qt(g,this.alerts.get(g.id)??[])}`} aria-label=${`${g.name}: ${qt(g,this.alerts.get(g.id)??[])}`} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${l("alerts")}</span>
          ${e.length?o`<ul class="kinds">${e.map(({k:g,n:v})=>o`<li><a class=${g} href=${us({view:"alerts",kind:g})}><sw-icon name=${we[g]} size="15"></sw-icon><span class="cut" title=${fe(g)}>${fe(g)}</span><b>${v}</b></a></li>`)}</ul>`:o`<span class="sub">${l("noAlerts")}</span>`}</div>`}
      ${s&&n&&!(t.several&&t.said?.today.of==="units"&&!r)?o`<p class="mains beside" data-below title=${a}><span>${l("useToday")}: ${n}${r?o`<br /><span data-virtual>${r}</span>`:m}${d?r?o`<span data-virtual-load>, ${l("nowIs",{v:d.kw})}</span>`:o`<br /><span data-virtual-load>${l("loadNow")}: ${d.text}</span>`:m}</span></p>`:m}
      ${t.mains||t.several?o`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${l(t.said?.unplaced_dash&&t.today===null?"severalMainsDash":"severalMains")}${this.canManage?o` <a class="linkbtn" href=${ft.settings("meter-tree")}>${l("arrange")}</a>`:m}</span></p>`:m}
    </section>`}updatedAt(){return this.data?l("updated",{t:Mt(this.data.at)}):""}tools(t){const{values:e,by:s,only:n,text:a,dense:r,place:i}=this.q,c=this.layout==="phone",f=p=>this.meters.filter(d=>this.inPlace(d,i)&&this.is(d,p)).length;return o`<div class="tools">
      <sw-field type="search" .value=${a} placeholder=${l(this.layout==="wide"?"search":"searchShort")} @input=${p=>z(this,{q:p.target.value||null,page:null})}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${c} label=${l("values")} .value=${e} .options=${Pe.map(p=>({value:p,label:l(`g_${p}`)}))}
        @change=${p=>z(this,{values:p.detail.value})}></sw-segmented>
      <div class="menus">${this.layout==="wide"?m:this.rows.menu({icon:"pin",label:l("places"),value:i,items:this.placeItems(),pick:p=>this.choose(p)})}
      ${c||i===G?m:this.rows.menu({icon:"layers",label:l("groupBy"),value:s,items:["floor","type","board"].map(p=>({id:p,label:l(`by_${p}`)})),pick:p=>z(this,{by:p,page:null})})}
      ${c||i===G?m:this.rows.menu({icon:"filter",label:l("stateFilter"),value:n||"any",pick:p=>z(this,{only:p==="any"?null:p,page:null}),items:[{id:"any",label:l("anyState")},...["reporting","stale","paused"].map(p=>({id:p,label:Tt[p],count:f(p)})),...["alert","never"].map(p=>({id:p,label:l(`st_${p}`),count:f(p)}))]})}
      ${c?m:o`<sw-segmented class="push" size="sm" labels="none" label=${l("look")} .value=${r?"tiles":"list"} .options=${[{value:"list",label:l("asList"),icon:o`<sw-icon name="list" size="16"></sw-icon>`},{value:"tiles",label:l("asTiles"),icon:o`<sw-icon name="grid" size="16"></sw-icon>`}]}
        @change=${p=>z(this,{dense:p.detail.value==="tiles"?"1":null,page:null})}></sw-segmented>`}</div>
      <span class="sr" role="status">${l("found",{n:t.length})}</span></div>`}placeItems(){const t=W.of(this.data?.building??"").length;return[{id:"all",label:l("allPlaces"),count:this.meters.length},...t?[{id:G,label:x("group"),count:t}]:[],...de([...this.source]).map(e=>({id:`floor:${e.floor_id}`,label:e.name,count:e.count}))]}groups(t){const e=t.filter(s=>F(s.id));return[...e.length?[{id:G,label:x("group"),meters:e}]:[],...this.meterGroups(t.filter(s=>!F(s.id)))]}meterGroups(t){const{by:e}=this.q;if(e==="type")return pe(t,n=>n.type,n=>t.find(a=>a.type===n)?.typeName??"",Re(t));if(e==="board")return pe(t,n=>n.parent??(this.meters.some(a=>a.parent===n.id)?n.id:""),n=>n?this.meters.find(a=>a.id===n)?.name??"":l("notPlaced"),this.boards());const s=de([...this.source]);return pe(t,n=>n.floor,n=>s.find(a=>a.floor_id===n)?.name??"",s.map(n=>n.floor_id))}boards(){const t=e=>this.meters.filter(s=>s.parent===e&&this.meters.some(n=>n.parent===s.id)).flatMap(s=>[s.id,...t(s.id)]);return t(null)}list(t){return this.layout==="phone"?this.phoneRows(t):this.q.dense?this.tiles(t):this.table(t)}pages(t){if(!this.box.h)return 1;if(this.layout==="phone")return this.phonePages(t).length;if(this.q.dense){const e=t.length+this.groups(t).length;return Math.ceil(e/this.grid(e).per)}return me(this.groups(t),this.per()).length}per(){return Math.max(4,Math.floor((this.box.h-this.headH-2)/this.rowH))}grid(t){return Ts(t,this.box.w,this.box.h,this.layout==="mid"?74:this.virtual.length?78:82,45,62)}when(t){return Jt(t,this.q.values==="power"?t.powerReadAt:t.detailReadAt)}get narrow(){return this.box.w>0&&this.box.w<840}get tight(){return this.narrow||this.give>1}columns(){const{values:t}=this.q,e=this.layout==="wide",{tight:s,give:n}=this,a=(h,u,w)=>o`<span role="img" aria-label=${h} title=${h} style="display:inline-flex;color:var(${w})"><sw-icon name=${u} size="14"></sw-icon></span>`,r=h=>h.m,i=ws(W.lines),c=e?"17rem":s?"10rem":t==="energy"?"10.5rem":"12rem",f=(h,u="",w="")=>({key:`${h}${u}`,label:w||`${l(`s_${h}`)}${kt[h]?`, ${Ge(h)}`:""}`,kind:"num",render:b=>h!=="power"&&F(r(b).id)?Te():mt(C(r(b),h,u),h)}),p=(h,u,w,b,g)=>({key:h,label:u,kind:"num",render:v=>{const P=w(r(v));return P===null&&F(r(v).id)?Te():P===null?o`<span style="color:var(--sw-text-3)" title=${Z(C(r(v),g),g)} role="img" aria-label=${Z(C(r(v),g),g)}>–</span>`:o`<span style="direction:ltr;unicode-bidi:isolate;${je}${P===0?";color:var(--sw-text-3);font-weight:400":""}">${b(P)}</span>`}}),d=t==="power"?[f("power"),f("reactive_power"),f("apparent_power"),...s?[]:[{key:"spark",label:l("last24"),width:"7rem",render:h=>F(r(h).id)?ge(jt(i,[r(h).id])):J(r(h))?ge(jt(this.lines,[r(h).id])):m}]]:t==="phases"?[...ct.map(h=>f("voltage",h,`L${h} V`)),...ct.map(h=>f("current",h,`L${h} A`))]:t==="energy"?[...this.q.place===G?[]:[p("reading",`${l("counterNow")}, ${l("kwh")}`,h=>h.reading,ut,"energy_import")],p("today",`${l("today")}, ${l("kwh")}`,h=>h.today,ut,"energy_import"),p("month",`${l("month")}, ${l("kwh")}`,h=>h.month,ut,"energy_import")]:[{key:"pf",label:l("v_power_factor"),kind:"num",render:h=>this.pf(r(h))},...s?[]:[f("frequency")],p("sv",l("spreadV"),h=>be(h,"voltage"),h=>`${K(h,1)}%`,"voltage"),p("sa",l("spreadA"),h=>T(h,"power")?be(h,"current"):null,h=>`${K(h,0)}%`,"current")];return[{key:"name",label:l("meter"),card:"title",cellTitle:h=>[r(h).name,r(h).customer].filter(Boolean).join(", "),render:h=>F(r(h).id)?o`<a href=${D(r(h).id)} style="display:flex;align-items:center;gap:0.6em;max-inline-size:${s&&n?c:`calc(${c} + 1.5rem)`};color:inherit;text-decoration:none"><b style="min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600">${r(h).name}</b>${ie()}</a>`:o`<a href=${D(r(h).id)} style="display:block;max-inline-size:${c};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${r(h).name}</b>${r(h).customer?o`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${r(h).customer}</span>`:m}</a>`},...d,{key:"state",label:l("state"),kind:"status",render:h=>{const u=this.virtualOf(r(h));if(u)return Me(this.sumOf(u),{table:!0,short:s});const w=re(this.alerts.get(r(h).id)??[]),b=r(h).status;return o`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${Ls(Ve[b])}>${Tt[b]}</span>${w&&n?a(w,"warning","--sw-warning-text"):w?o`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${s?o`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${w}>${w}</span>`:w}</span>`:m}${s&&(Ot(r(h))||wt(r(h)))?n>2?a(this.when(r(h)),"clock","--sw-text-3"):o`<span style="color:var(--sw-text-3)">${this.when(r(h))}</span>`:m}</span>`}},...s?[]:[{key:"read",label:l("readAt"),kind:"muted",render:h=>o`<span style="white-space:nowrap" title=${Ot(r(h))||wt(r(h))?Z(C(r(h),"power"),"power"):m}>${F(r(h).id)&&t!=="power"?m:this.when(r(h))}</span>`}]]}pf(t){const e=C(t,"power_factor");return e.value===null||T(t,"apparent_power")===0?e.value===null?mt(e,"power_factor"):o`<span style="color:var(--sw-text-3)" title=${l("pfNoLoad")} role="img" aria-label=${l("pfNoLoad")}>–</span>`:o`<span style="direction:ltr;${je}">${et("power_factor",e.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${l(e.value<0?"cap":"ind")}</span>`}table(t){const e=me(this.groups(t),this.per()),n=(e[Math.min(this.page,e.length)-1]??[]).map(a=>a.kind==="head"?{id:`group:${a.id}`,m:t[0],head:{label:a.label,count:qe(a)}}:{id:a.meter.id,m:a.meter});return o`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${n} .groupHeading=${a=>{const r=a.head;return r?o`<bdi style="font-weight:600">${r.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${r.count}</bdi>${a.id===`group:${G}`?this.addVirtual():m}`:null}} @row-select=${a=>z(this,{meter:a.detail.id},!0)} data-mc-table ?data-tight=${this.tight}></sw-table>`}updated(){const t=this.renderRoot.querySelector("sw-table")?.shadowRoot;t&&this.renderRoot.querySelector("sw-table").updateComplete.then(()=>{const e=[...t.querySelectorAll("tbody tr")].map(r=>r.getBoundingClientRect().height),s=t.querySelector("thead")?.getBoundingClientRect().height??0,n=Math.max(...e);n>10&&Math.abs(n-this.rowH)>.6&&(this.rowH=n),s>10&&Math.abs(s-this.headH)>.6&&(this.headH=s);const a=t.querySelector("table")?.offsetWidth??0;this.give<3&&a>t.host.clientWidth+1&&(this.give+=1)})}lead(t){const{values:e}=this.q;if(e==="energy")return t.status==="paused"?null:{text:q(t.today),unit:t.today===null?"":l("kwh"),v:t.today??0};if(t.status==="paused"||S(t,"power")===null)return null;if(e==="phases"){const s=Math.max(...ct.map(n=>S(t,"current",n)??0));return{text:K(s,s>=100?0:1),unit:"A",v:s}}return e==="quality"?S(t,"apparent_power")?{text:et("power_factor",S(t,"power_factor")),unit:"",v:0}:{text:"–",unit:"",v:0}:{text:q(S(t,"power")),unit:"kW",v:S(t,"power")??0}}top(){const t=this.meters.filter(e=>e.role==="unit");return Math.max(...(t.length?t:this.meters).map(e=>this.lead(e)?.v??0),.001)}tiles(t){const e=this.groups(t).flatMap(i=>[{g:i,m:null},...i.meters.map(c=>({g:i,m:c}))]),s=this.grid(e.length),n=(Math.min(this.page,Math.ceil(e.length/s.per))-1)*s.per,a=this.top(),r=this.q.values!=="quality";return o`<div class="tiles" style="grid-template-columns:repeat(${Math.max(s.cols,Math.floor(this.box.w/180))},minmax(0,1fr));grid-template-rows:repeat(${s.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${e.slice(n,n+s.per).map(({g:i,m:c})=>{if(!c)return o`<div class="tlabel"><span class="cut" title=${i.label}>${i.id===G?x("groupShort"):i.label}</span><small>${l("metersN",{n:i.meters.length})}</small></div>`;const f=this.st(c),p=this.lead(c),d=r&&p?4+40*Math.sqrt(Math.max(0,Math.min(1,p.v/a))):4,h=this.virtualOf(c);if(h){const w=this.sumOf(h),b=zt(w);return o`<a class="tile" href=${D(c.id)} data-s=${f} data-virtual title=${`${c.name}, ${x("virtual")}: ${ve(w)}`} style="--k:${d.toFixed(0)}%"><small class="cut">${c.name}</small><b class="num">${p?.text??"–"}${b?o`<span class="part">${`${w.counted}/${w.of}`}</span>`:o`<span class="u">${p?.unit??""}</span>`}</b></a>`}const u=`${c.name}${c.customer?`, ${c.customer}`:""}: ${qt(c,this.alerts.get(c.id)??[])}. ${J(c)?Ot(c)||wt(c)||!p?Z(C(c,"power"),"power"):l("readAgo",{t:this.when(c)}):l("noLive")}`;return o`<a class="tile" href=${D(c.id)} data-s=${f} title=${u} style="--k:${d.toFixed(0)}%"><small class="cut">${c.name}</small><b class="num">${f==="silent"||f==="paused"?Tt[c.status]:f==="never"?l("ph_never"):o`${p?.text??"–"}${p?.unit?o`<span class="u">${p.unit}</span>`:m}`}</b></a>`})}</div>`}phonePages(t){return me(this.groups(t),Math.max(3,Math.floor((this.box.h+1.25*Nt())/(3*Nt()))))}phoneRows(t){const e=this.phonePages(t),{values:s}=this.q;return o`<div class="rows" data-mc-rows>${(e[Math.min(this.page,e.length)-1]??[]).map(n=>{if(n.kind==="head")return o`<div class="rhead"><bdi>${n.label}</bdi><bdi class="mut">${qe(n)}</bdi>${n.id===G?this.addVirtual():m}</div>`;const a=n.meter,r=this.st(a),i=this.lead(a),c=this.virtualOf(a),f=c?`${x("virtual")}, ${fs(this.sumOf(c))}`:[r==="alert"?re(this.alerts.get(a.id)??[]):a.customer,this.when(a)].filter(Boolean).join(", "),p=r==="silent"||r==="paused"?gs(a):r==="never"?o`<span class="chip">${l("ph_never")}</span>`:s==="phases"?o`<span class="v three">${ct.map(d=>mt(C(a,"current",d),"current"))}<span class="u">A</span></span>`:o`<span class="v ${r==="alert"?"bad":r==="old"?"mut":""}"><span class="num">${i?.text??"–"}${i?.unit?o`<span class="u">${i.unit}</span>`:m}</span></span>`;return o`<a class="row" href=${D(a.id)}><span class="who"><b class="cut" title=${a.name}>${a.name}</b><small class="cut" title=${f}>${f}</small></span>${p}</a>`})}</div>`}foot(t){if(!t.length)return m;const e=this.pages(t),s=t.filter(i=>!F(i.id)),{dense:n,values:a}=this.q,r=n&&this.layout!=="phone"&&a!=="quality";return o`<div class="foot">${r?o`<span class="scale"><span>${l(`tl_${a}`)}</span><span class="num">0</span><i></i><span class="num">${q(this.top())}</span></span>`:o`<span>${s.length?s.length===this.meters.length?l("metersN",{n:s.length}):l("ofMeters",{n:s.length,all:this.meters.length}):x(t.length===1?"footOne":"footN",{n:t.length})}${this.layout==="phone"?m:o`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
      ${e>1?o`<sw-pager .page=${Math.min(this.page,e)} .pages=${e} @page-change=${i=>z(this,{page:String(i.detail.page)})}></sw-pager>`:m}</div>`}};X.styles=[vt,Bt,nt`
      :host {
        display: grid;
        grid-template-columns: 15rem minmax(0, 1fr);
        gap: var(--sw-s-4);
        min-block-size: 0;
        block-size: 100%;
      }
      :host([layout='mid']),
      :host([layout='phone']) {
        grid-template-columns: minmax(0, 1fr);
      }
      .tree {
        min-block-size: 0;
        overflow: hidden;
        align-self: start;
        max-block-size: 100%;
        box-sizing: border-box;
        padding: var(--sw-s-3) var(--sw-s-2);
        ${_t}
        --sw-touch-desktop: 2.25rem;
      }
      .main {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        min-block-size: 0;
      }
      /* ---- the summary: one band, four readings */
      .band {
        flex: none;
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 1.15fr) minmax(0, 1.3fr) minmax(0, 1.15fr);
        ${_t}
      }
      .cell {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-1);
        min-inline-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
      }
      .cell + .cell {
        border-inline-start: thin solid var(--sw-border);
      }
      .mains {
        grid-column: 1 / -1;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        padding: var(--sw-s-2) var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
      }
      .mains sw-icon {
        flex: none;
      }
      .mains .linkbtn {
        display: inline;
      }
      .lbl {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .big {
        align-self: flex-start;
        font-size: 2.25rem;
        font-weight: var(--sw-fw-semibold);
        line-height: 1.15;
        letter-spacing: -0.02em;
      }
      .big .u {
        font-size: var(--sw-fs-md);
        letter-spacing: 0;
      }
      .mid {
        font-size: 1.6rem;
      }
      .sub {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      /* what stands beside today's use: one line that adds nothing to the height of the band */
      .sub.beside {
        margin-block-start: calc(-1 * var(--sw-s-1));
        font-size: var(--sw-fs-xs);
        line-height: 1.25;
      }
      .sub.virtual {
        font-size: var(--sw-fs-xs);
        line-height: 1.25;
        color: var(--sw-text);
      }
      .mains.beside {
        padding-block: var(--sw-s-1);
        font-size: var(--sw-fs-xs);
      }
      .load {
        flex-direction: row;
        gap: var(--sw-s-4);
      }
      .load > div {
        flex: none;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-1);
      }
      .load .none {
        flex: 1;
        align-self: center;
        text-align: center;
      }
      .load mc-chart {
        flex: 1;
        min-block-size: 6.75rem;
        block-size: auto;
      }
      .pair {
        display: grid;
        gap: 0.3rem;
        margin-block-start: auto;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .pair i {
        display: block;
        block-size: 0.4rem;
        border-radius: var(--sw-r-pill);
        background: var(--mc-1);
      }
      .pair .prev {
        background: var(--mc-soft);
      }
      /* the wall: one cell for each meter, in the order of the building */
      .wall {
        display: grid;
        grid-template-columns: repeat(18, minmax(0, 1fr));
        gap: 0.15rem;
        margin-block-start: auto;
      }
      .wall a {
        block-size: 0.8rem;
        border-radius: 0.15rem;
        background: color-mix(in oklab, var(--sw-success) 62%, var(--sw-surface));
      }
      .wall a[data-s='alert'] {
        background: var(--sw-warning);
      }
      /* hollow = nothing was read */
      .wall a[data-s='silent'] {
        background: transparent;
        box-shadow: inset 0 0 0 0.13rem var(--sw-warning);
      }
      .wall a[data-s='never'],
      .wall a[data-s='paused'] {
        background: transparent;
        box-shadow: inset 0 0 0 0.09rem var(--sw-border-strong);
      }
      .wall a[data-off] {
        opacity: 0.22;
      }
      .wall a:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.1rem;
      }
      /* with the tiles below, the band is a line of readings: every meter is on the screen already */
      .band[data-slim] mc-chart {
        min-block-size: 4rem;
      }
      .band[data-slim] .kinds {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        column-gap: var(--sw-s-4);
      }
      .band[data-slim] {
        grid-template-columns: minmax(0, 1.8fr) minmax(0, 0.95fr) minmax(0, 0.7fr) minmax(0, 1.75fr);
      }
      :host([layout='mid']) .band[data-slim] {
        grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.95fr) minmax(0, 0.8fr) minmax(0, 1.9fr);
      }
      .kinds {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 0.1rem;
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .kinds a {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        line-height: 1.45;
        text-decoration: none;
      }
      .kinds a b {
        margin-inline-start: auto;
        color: var(--sw-text);
        font-variant-numeric: tabular-nums;
      }
      .kinds sw-icon {
        flex: none;
        color: var(--sw-warning-text);
      }
      .kinds .silent sw-icon {
        color: var(--sw-warning-text);
      }
      .kinds .never sw-icon {
        color: var(--sw-text-3);
      }
      .kinds a:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
      }
      /* ---- the tools */
      .tools {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .tools sw-field {
        flex: 0 1 15rem;
        min-inline-size: 0;
      }
      /* the menus and the look of the list go to a second line together when the menus are large (the capsule look, the large size) */
      .menus {
        flex: 1 0 auto;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        max-inline-size: 100%;
      }
      .tools sw-dropdown {
        flex: none;
      }
      .tools .push {
        margin-inline-start: auto;
      }
      /* ---- the list */
      .card {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        overflow: hidden;
        ${_t}
      }
      .card[data-plain] {
        padding: var(--sw-s-2);
      }
      .list {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      sw-table {
        --sw-table-cell-pad: 0.4rem 0.7rem;
        --sw-table-group-pad: 0.3rem 0.7rem;
        --sw-table-min: 0;
        --sw-table-fs: var(--sw-fs-md);
      }
      sw-table[data-tight] {
        --sw-table-cell-pad: 0.44rem 0.4rem;
        --sw-table-group-pad: 0.44rem 0.4rem;
      }
      .foot {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-3);
        min-block-size: 2.75rem;
        padding-inline: var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .card[data-plain] .foot {
        border: 0;
        min-block-size: 2.25rem;
        padding-block-start: var(--sw-s-2);
        padding-inline: var(--sw-s-2);
      }
      .scale {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .scale i {
        inline-size: 6rem;
        block-size: 0.55rem;
        border-radius: var(--sw-r-pill);
        background: linear-gradient(to right, color-mix(in oklab, var(--mc-1) 4%, var(--sw-surface)), color-mix(in oklab, var(--mc-1) 44%, var(--sw-surface)));
        box-shadow: inset 0 0 0 0.06rem var(--sw-border);
      }
      /* ---- the tiles */
      .tiles {
        display: grid;
        gap: 0.3rem;
        block-size: 100%;
      }
      .tile,
      .tlabel {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        min-inline-size: 0;
        overflow: hidden;
        padding: 0.1rem 0.5rem;
        border-radius: var(--sw-r-sm);
        line-height: 1.25;
      }
      .tlabel {
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
      }
      .tlabel small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-regular);
      }
      .tile {
        position: relative;
        background: color-mix(in oklab, var(--mc-1) var(--k, 4%), var(--sw-surface));
        box-shadow: inset 0 0 0 0.06rem var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
      }
      .tile small,
      .tlabel span {
        max-inline-size: 100%;
      }
      .tile small {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      .tile b {
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .tile b .u {
        font-size: var(--sw-fs-2xs);
      }
      .tile[data-s='alert'] {
        box-shadow: inset 0 0 0 0.12rem var(--sw-warning);
      }
      .tile[data-s='silent'] {
        background: var(--sw-warning-soft);
        box-shadow: inset 0 0 0 0.12rem var(--sw-warning);
      }
      .tile[data-s='silent'] b {
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
      }
      /* a state is a word and not a number: it ends with dots where it does not fit, and the hint of the tile says all of it */
      .tile:is([data-s='silent'], [data-s='never'], [data-s='paused']) b {
        max-inline-size: 100%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .tile[data-s='never'],
      .tile[data-s='paused'] {
        background: transparent;
      }
      .tile[data-s='never'] b,
      .tile[data-s='paused'] b {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-regular);
      }
      /* the last value of a meter that was read long ago: there, and not as a current one */
      .tile[data-s='old'] {
        background: transparent;
      }
      .tile[data-s='old'] b {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-regular);
      }
      .tile:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      @media (hover: hover) and (pointer: fine) {
        .kinds a:hover {
          color: var(--sw-text);
          text-decoration: underline;
          text-underline-offset: 0.2em;
        }
        .tile:hover {
          filter: brightness(0.97);
        }
      }
      /* ---- a phone's list */
      .rows {
        display: grid;
        align-content: start;
        padding-inline: var(--sw-s-3);
      }
      .row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        column-gap: var(--sw-s-3);
        block-size: 3rem;
        box-sizing: border-box;
        border-block-end: thin solid var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
        line-height: 1.25;
      }
      .row .who {
        display: grid;
        min-inline-size: 0;
      }
      .row .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .row .v {
        display: flex;
        gap: var(--sw-s-3);
        text-align: end;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
      }
      .row .v.three {
        font-size: var(--sw-fs-md);
        gap: var(--sw-s-2);
      }
      .rhead {
        display: flex;
        align-items: flex-end;
        block-size: 1.75rem;
        box-sizing: border-box;
        padding-block-end: 0.2rem;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        gap: var(--sw-s-2);
      }
      /* ---- tablet and phone */
      :host([layout='mid']) .band {
        grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.3fr);
      }
      :host([layout='mid']) .cell {
        padding: var(--sw-s-3);
      }
      :host([layout='mid']) .big {
        font-size: 1.75rem;
      }
      :host([layout='mid']) .mid {
        font-size: 1.4rem;
      }
      :host([layout='mid']) .load > div {
        max-inline-size: 8.5rem;
      }
      /* a sum of meters is no meter of the wall of tiles: its edge is broken */
      .tile[data-virtual] {
        box-shadow: none;
        outline: 0.1rem dashed var(--sw-accent);
        outline-offset: -0.1rem;
      }
      .tile[data-virtual][data-s='alert'] {
        outline-color: var(--sw-warning);
      }
      .tile b .part {
        margin-inline-start: 0.3em;
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-xs);
      }
      .new {
        display: inline-flex;
        align-items: center;
        gap: 0.3em;
        min-block-size: 2.75rem;
        margin-block: -0.8rem;
        margin-inline-start: auto;
        padding: 0 0.75rem;
        border: 0;
        background: none;
        color: var(--sw-accent-text);
        font: inherit;
        font-weight: var(--sw-fw-semibold);
        cursor: pointer;
      }
      /* a tablet held upright: the line of the day under its number, not in a strip beside it */
      .band[data-tight] .load {
        flex-direction: column;
        gap: var(--sw-s-1);
      }
      :host([layout='mid']) .band[data-tight] .load > div {
        max-inline-size: none;
      }
      .band[data-tight] mc-chart {
        min-block-size: 4rem;
      }
      :host([layout='phone']) .band {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr) minmax(0, 0.85fr);
      }
      :host([layout='phone']) .cell {
        gap: 0;
        padding: var(--sw-s-2) var(--sw-s-3);
      }
      :host([layout='phone']) .big {
        font-size: 1.35rem;
      }
      :host([layout='phone']) .lbl {
        font-size: var(--sw-fs-xs);
        gap: var(--sw-s-1);
      }
      :host([layout='phone']) .foot {
        min-block-size: 3.25rem;
      }
      :host(:not([layout='wide'])) .tools {
        flex-wrap: wrap;
      }
      :host([layout='mid']) .tools sw-field {
        flex: 1 1 10rem;
      }
      :host([layout='phone']) .menus {
        display: contents;
      }
      :host([layout='phone']) .tools sw-field {
        flex: 1 1 8rem;
        order: 1;
      }
      :host([layout='phone']) .tools sw-dropdown {
        order: 2;
      }
      :host([layout='phone']) .tools .vals {
        flex: 1 1 100%;
      }
      :host([layout='phone']) .main {
        gap: var(--sw-s-2);
      }
    `];tt([y({attribute:!1})],X.prototype,"data",2);tt([y({attribute:!1})],X.prototype,"lines",2);tt([y({attribute:!1})],X.prototype,"params",2);tt([y()],X.prototype,"layout",2);tt([y({type:Boolean})],X.prototype,"canManage",2);tt([L()],X.prototype,"page",2);tt([L()],X.prototype,"rowH",2);tt([L()],X.prototype,"headH",2);tt([L()],X.prototype,"give",2);tt([L()],X.prototype,"treePage",2);X=tt([it("mc-overview")],X);const ke={hour:36e5,day:864e5,week:6048e5,month:2592e6},Xs=t=>({meterId:t.meter_id,slot:t.slot??"",points:t.t.map((e,s)=>{const[n,a,r]=[t.v[s]??null,t.lo?.[s]??null,t.hi?.[s]??null];return{t:e*1e3,v:n,...n!==null&&a!==null&&r!==null?{lo:a,hi:r}:{}}}),stats:t.min&&t.max&&t.mean!==null?{min:{t:t.min.t*1e3,v:t.min.v},max:{t:t.max.t*1e3,v:t.max.v},avg:t.mean}:null});function Ce(t){const e=t.items.map(Xs);return{phase:e.some(s=>s.stats)?"ok":"none",error:"",from:t.start*1e3,to:t.end*1e3,band:t.step_seconds!==null,series:e}}async function Ys(t){const{real:e,virtual:s}=vs(t.meter_ids);if(!s.length)return Ce(await ye().history(t));const n=h=>ae().history(h,{key:"power",range:t.range}).catch(u=>{if(Xe(u))return null;throw u}),[a,...r]=await Promise.all([e.length?ye().history({...t,meter_ids:e}).then(Ce):null,...t.key==="power"?s.map(n):[]]),i=new Map((a?.series??[]).map(h=>[h.meterId,h]));s.forEach((h,u)=>{const w=r[u];i.set(h,{meterId:h,slot:"",...w?Ke(w):{points:[],stats:null}})});const c=t.meter_ids.flatMap(h=>i.get(h)??[]),f=r.find(h=>h),p=a?.from??(f?f.start*1e3:Q()-ke[t.range]),d=a?.to??(f?f.end*1e3:Q());return{phase:c.some(h=>h.stats)?"ok":"none",error:"",from:p,to:d,band:a?.band??!1,series:c}}class _e{constructor(e){this.host=e,this.key="",this.ask=null,this.got=null,e.addController(this),this.poll=new De(e),this.poll.every("history",6e4,()=>this.read(),{when:()=>!!this.ask&&this.got?.phase!=="off"})}hostConnected(){}for(e){const s=JSON.stringify(e);return s!==this.key&&(this.key=s,this.ask=e,this.got=null,e.meter_ids.length&&queueMicrotask(()=>void this.read())),this.got??{phase:e.meter_ids.length?"loading":"none",error:"",from:Q()-ke[e.range],to:Q(),band:!1,series:[]}}async read(){const{ask:e,key:s}=this;if(!e)return;let n;try{n=await Ys(e)}catch(a){n=this.got?.phase==="ok"?this.got:{phase:Us(a)?"off":"error",error:Xt(a),from:Q()-ke[e.range],to:Q(),band:!1,series:[]}}s===this.key&&(this.got=n,this.host.requestUpdate())}}var Zs=Object.defineProperty,Js=Object.getOwnPropertyDescriptor,At=(t,e,s,n)=>{for(var a=n>1?void 0:n?Js(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Zs(e,s,a),a};const Ee=["power","voltage","current","power_factor"];let dt=class extends pt{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.parts=["now","charts","use"],this.past=new _e(this)}get range(){const t=this.params.get("range");return t&&Dt.includes(t)?t:"day"}get metric(){const t=this.params.get("metric");return t&&Ee.includes(t)?t:"power"}render(){const t=this.meter;if(!t)return m;const e=J(t),s=xe(t),[n,a,r]=["now","charts","use"].map(i=>this.parts.includes(i));return o`${n?e?o`<div class="grid" ?data-two=${s.length<3}>${this.power(t)}${this.matrix(t,s)}${this.layout==="phone"||s.length<3?m:this.balance(t)}</div>`:this.none(t):m}
      ${a||r?o`<div class="lower" ?data-one=${!a||!r||n&&!e}>${a?e?this.history(t):n?m:this.none(t):m}${r?o`<slot name="use"></slot>`:m}</div>`:m}`}none(t){return o`<section class="empty">${t.status==="paused"?o`<sw-state-panel compact state="empty" icon="pause" heading=${Tt.paused}></sw-state-panel>`:o`<sw-state-panel compact state="empty" icon="activity" heading=${l("noLive")} hint=${l("noLiveHint")}></sw-state-panel>`}</section>`}power(t){const e=C(t,"power"),s=S(t,"power"),n=S(t,"power_factor"),a=S(t,"apparent_power"),r=this.layout==="phone",i=as(jt(this.lines,[t.id]));return o`<section class="powerline"><h3>${l("loadNow")}</h3>
      <span class="num hero ${s===null||e.state==="old"?"none":""}">${s===null?"–":o`${et("power",s)}<span class="u">kW</span>`}</span>
      ${e.value===null?o`<span class="last">${s===null?Z(e,"power"):l(e.state==="late"?"whyLate":"whyOld",{time:e.readAt?Mt(e.readAt):""})}</span>${r?m:this.layout==="wide"&&a?this.triangle(t):m}`:o`${i&&i.v>0?o`<span class="last">${l("peakAt",{v:q(i.v),time:ne(i.t)})}</span>`:m}${r?m:a?this.layout==="wide"?this.triangle(t):m:e.value===0?o`<span class="last">${l("noLoad")}</span>`:m}`}
      <span class="pfl">${l("v_power_factor")} ${n===null||a===0?o`<span class="mut">–</span>`:o`<b class="num">${et("power_factor",n)}</b><span class="mut">${l(n<0?"capacitive":"inductive")}</span>`}${r&&e.value!==null?o`<span class="mut read">${l("readAgo",{t:Ye(t.powerReadAt)})}</span>`:m}</span></section>`}triangle(t){const e=S(t,"power")??0,s=S(t,"reactive_power")??0,n=S(t,"apparent_power")??1,a=`${q(s)} kvar`,r=Math.min(160,218-a.length*7),i=(g,v)=>Math.max(g,v.length*3.5),[c,f]=[`${q(n)} kVA`,`${q(e)} kW`],p=Math.abs(e)/n*r+14,d=Math.abs(s)/n*r,h=s>=0,u=h?d+24:24,w=h?24:24+d,b=d+48;return o`<svg class="tri" viewBox="0 0 240 ${b}" role="img" aria-label=${l("triSay",{p:et("power",e),q:et("reactive_power",s),s:et("apparent_power",n)})}>
      ${R`<path d=${`M14 ${u}H${p}V${w}Z`}></path><line x1="14" y1=${u} x2=${p} y2=${w}></line><line x1=${p} y1=${u} x2=${p} y2=${w}></line><line class="p" x1="14" y1=${u} x2=${p} y2=${u}></line>
      <text x=${p+8} y=${(u+w)/2+4}>${a}</text>
      <text x=${i(p/2,c)} y=${h?Math.max(14,w+(u-w)/2-12):w-d/2+24} text-anchor="middle">${c}</text>
      <text x=${i(p/2+7,f)} y=${h?u+18:u-9} text-anchor="middle">${f}</text>`}</svg>`}get limits(){return this.data?.limits??null}matrix(t,e){const{limits:s}=this,n=d=>d!==null&&s!==null&&(d<s.voltage_low||d>s.voltage_high),a=Cs.filter(d=>t.values[`${d}:`]||e.some(h=>t.values[`${d}:${h}`])),r=(d,h)=>{const u=C(t,d,h),w=d==="power_factor"&&S(t,d,h)!==null&&S(t,"apparent_power",h)===0;return o`<span role="cell" class="${h?"":"sum"} ${d==="voltage"&&n(S(t,d,h))?"warn":""}">${w?o`<span class="mut" title=${l("pfNoLoad")} role="img" aria-label=${l("pfNoLoad")}>–</span>`:mt(u,d)}</span>`},i=this.layout!=="wide"&&e.length>1&&a.some(d=>d!=="current"&&e.some(h=>et(d,S(t,d,h)).length>6)),c=["frequency","energy_import","energy_export"].filter(d=>t.values[`${d}:`]),f=this.layout!=="wide"&&c.some(d=>et(d,S(t,d)).length>10),p=l(e.length?"byPhase":"allNow");return o`<section class="mxs"><h3>${p}</h3>
      <div class="mx ${i?"big":""}" role="table" aria-label=${p} data-mc-matrix style=${e.length<3?`grid-template-columns:minmax(0,1.25fr) repeat(${e.length+1},minmax(0,1fr));grid-template-rows:auto repeat(${a.length},minmax(2.1rem,3.4rem))`:m}>
        <div role="row"><span role="columnheader"></span>${e.map(d=>o`<span role="columnheader"><i class="key t${d}"></i>L${d}</span>`)}<span role="columnheader" class="sum">${l("whole")}</span></div>
        ${a.map(d=>o`<div role="row"><span role="rowheader">${this.layout==="phone"?l(`s_${d}`):Vt(d)}${kt[d]?o`<span class="u">${Ge(d)}</span>`:m}</span>
          ${e.map(h=>r(d,h))}${(d==="voltage"||d==="current")&&e.length===3?o`<span role="cell" class="sum nil">${this.sp(t,d)==="–"||d==="current"&&!T(t,"power")?"–":l("spreadShort",{v:this.sp(t,d)})}</span>`:r(d,"")}</div>`)}
      </div>
      <div class="whole ${f?"big":""}">${c.map(d=>o`<div><small>${Vt(d)}</small><b>${mt(C(t,d),d,!0)}</b></div>`)}</div></section>`}sp(t,e){const s=be(t,e);return s===null?"–":`${K(s,e==="voltage"?1:0)}%`}balance(t){const e=ct.map(d=>S(t,"current",d)),s=Math.max(...e.map(d=>d??0),.001),n=e.every(d=>d!==null),a=n?e.reduce((d,h)=>d+h,0)/3:0,r=ct.map(d=>S(t,"voltage",d)),i=this.limits,c=i?(i.voltage_high-i.voltage_low)/5:0,f=d=>i?Math.min(99,Math.max(1,(d-(i.voltage_low-c))/(i.voltage_high-i.voltage_low+2*c)*100)):0,{gap:p}=t;return o`<section><h3>${l("balance")}</h3>
      <div class="line">${l("curByPhase")}<span class="push"></span><b class="num">${n&&a?this.sp(t,"current"):"–"}</b>${It()}</div>
      <div class="bal">${ct.map((d,h)=>o`<span class="phase"><i class="key t${d}"></i>L${d}</span><span class="bar t${d}"><i style="inline-size:${(e[h]??0)/s*100}%"></i>${a?o`<u style="inset-inline-start:${a/s*100}%"></u>`:m}</span>${mt(C(t,"current",d),"current",!0)}`)}</div>
      ${i?o`<div class="line">${l("voltRange")}<span class="push"></span><span class="num mut">${i.voltage_low.toFixed(0)}–${i.voltage_high.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${ct.map((d,h)=>`L${d} ${r[h]??"–"} V`).join(", ")}><span class="track"></span>
        ${ct.map((d,h)=>r[h]===null?m:o`<b class="t${d}" style="inset-inline-start:${f(r[h])}%"></b>`)}
        <small style="inset-inline-start:${f(i.voltage_low)}%">${i.voltage_low.toFixed(0)}</small><small style="inset-inline-start:50%">${i.voltage_nominal}</small><small style="inset-inline-start:${f(i.voltage_high)}%">${i.voltage_high.toFixed(0)}</small></div>`:m}
      ${p?o`<div class="line" title=${l("gapWhat")}>${l("gapUnder")}<span class="push"></span><b class="num">${q(p.gap)}<span class="u">kW</span></b>${It()}</div>`:m}</section>`}asked(t){const e=this.metric==="voltage"||this.metric==="current"?xe(t):[];return this.past.for({meter_ids:[t.id],key:this.metric,slots:e,range:this.range})}history(t){const{metric:e,range:s,limits:n}=this,a=this.asked(t),r=a.series.map(b=>({l:{id:b.slot||"p",name:b.slot?`L${b.slot}`:Vt(e),tone:Number(b.slot)||1,points:b.points},s:b.stats})),i=r.map(b=>b.l),c=kt[e],f=e==="power_factor"||e==="power"&&Math.max(Math.abs(r[0]?.s?.max.v??0),Math.abs(r[0]?.s?.min.v??0))<10?2:1,p=b=>K(b,f),d=r.flatMap(b=>b.s?[b.s.min.v,b.s.max.v]:[]),h=n?[n.voltage_low,n.voltage_high]:[],u=e==="voltage"?h.filter((b,g)=>d.some(v=>Math.abs(v-b)<4||(g?v>b:v<b))).map(b=>({v:b,label:l("limit",{v:b.toFixed(0)})})):e==="power_factor"&&n?[{v:n.pf_min,label:l("limit",{v:String(n.pf_min)})}]:[],w=r.length===1?r[0]?.s:null;return o`<section class="hist"><div class="bar1"><h3>${Ct.find(b=>b.id==="charts")?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${l("metric")} .value=${e} .options=${Ee.map(b=>({value:b,label:l(`m_${b}`)}))} @change=${b=>z(this,{metric:b.detail.value})}></sw-segmented>
        <sw-segmented size="sm" label=${l("range")} .value=${s} .options=${Dt.map(b=>({value:b,label:l(`r_${b}`)}))} @change=${b=>z(this,{range:b.detail.value})}></sw-segmented></div>
      ${a.phase!=="ok"?Yt(a):o`<div class="stats">${w?o`<span>${l("min")} <b class="num">${p(w.min.v)}</b></span><span>${l("avg")} <b class="num">${p(w.avg)}</b></span><span>${l("max")} <b class="num">${p(w.max.v)}</b></span><span class="mut">${c}</span>`:r.map(({l:b,s:g})=>o`<span class="phase"><i class="key t${b.tone}"></i>${b.name} <span class="num">${g?`${p(g.min.v)}–${p(g.max.v)}`:"–"}</span></span>`)}${r.length>1?o`<span class="mut">${c}, ${l("minToMax")}</span>`:m}</div>
      <mc-chart ?band=${a.band&&i.length===1} ?marks=${i.length===1} ?zero=${e==="power"||e==="current"} label=${`${Vt(e)}, ${l(`r_${s}`)}`} .unit=${c} .digits=${f} .from=${a.from} .to=${a.to} .lines=${i} .refs=${u}></mc-chart>`}</section>`}};dt.styles=[vt,Bt,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .grid {
        flex: 1.25 1 0;
        min-block-size: 0;
        display: grid;
        grid-template-columns: 17rem minmax(0, 1fr) 18rem;
        grid-template-rows: minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      .grid[data-two] {
        grid-template-columns: 17rem minmax(0, 1fr);
      }
      .hist sw-state-panel {
        margin-block: auto;
      }
      .lower {
        flex: 1 1 0;
        min-block-size: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      .lower[data-one] {
        grid-template-columns: minmax(0, 1fr);
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        ${_t}
      }
      h3 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      /* ---- the load and the power triangle */
      .hero {
        align-self: flex-start;
        font-size: 3rem;
        font-weight: var(--sw-fw-semibold);
        letter-spacing: -0.03em;
        line-height: 1.1;
      }
      .hero .u {
        font-size: var(--sw-fs-lg);
        letter-spacing: 0;
      }
      .hero.none {
        color: var(--sw-text-3);
      }
      .last {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        line-height: 1.4;
      }
      .tri {
        display: block;
        inline-size: 100%;
        max-inline-size: 16rem;
        margin-block-start: auto;
        direction: ltr;
      }
      .tri text {
        fill: var(--sw-text-2);
        font-size: 0.8rem;
        font-variant-numeric: tabular-nums;
        font-family: inherit;
      }
      .tri path {
        fill: color-mix(in oklab, var(--mc-1) 9%, transparent);
        stroke: none;
      }
      .tri line {
        stroke: var(--sw-text-3);
        stroke-width: 1.5;
        stroke-linecap: round;
      }
      .tri .p {
        stroke: var(--mc-1);
        stroke-width: 3;
      }
      .pfl {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .pfl b {
        font-size: var(--sw-fs-lg);
        color: var(--sw-text);
      }
      /* ---- the matrix of the values */
      .mx {
        flex: 1;
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) repeat(4, minmax(0, 1fr));
        grid-template-rows: auto repeat(6, minmax(2.1rem, 1fr));
      }
      .mx > div {
        display: contents;
      }
      .mx span[role] {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: var(--sw-s-2);
        padding-inline: var(--sw-s-2);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-medium);
      }
      .mx span[role='columnheader'] {
        min-block-size: 1.7rem;
        border: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .mx span[role='rowheader'] {
        justify-content: flex-start;
        padding-inline-start: 0;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-regular);
        color: var(--sw-text-2);
      }
      .mx .sum {
        background: var(--sw-surface-2);
        font-weight: var(--sw-fw-semibold);
      }
      .mx .warn {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        border-radius: var(--sw-r-xs);
      }
      .mx .nil {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-regular);
        font-size: var(--sw-fs-sm);
      }
      .whole {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        border-block-start: thin solid var(--sw-border-strong);
        padding-block-start: var(--sw-s-2);
      }
      .whole div {
        display: grid;
        min-inline-size: 0;
      }
      .whole small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .whole b {
        justify-self: start;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
      }
      /* ---- the balance of the phases */
      .bal {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        gap: 0.7rem var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
        font-size: var(--sw-fs-md);
      }
      .bal .bar {
        position: relative;
        block-size: 0.8rem;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface-3);
      }
      .bal .bar i {
        position: absolute;
        inset-block: 0;
        inset-inline-start: 0;
        border-radius: var(--sw-r-pill);
        background: var(--c);
      }
      .bal .bar u {
        position: absolute;
        inset-block: -0.2rem;
        inline-size: 0.1rem;
        background: var(--sw-text-2);
      }
      .phase {
        display: inline-flex;
        align-items: center;
        gap: 0.4em;
        font-weight: var(--sw-fw-semibold);
      }
      .rail {
        position: relative;
        block-size: 2.1rem;
        direction: ltr;
        margin-block-start: 0.35rem;
      }
      .rail .track {
        position: absolute;
        inset-inline: 0;
        inset-block-start: 0.35rem;
        block-size: 0.35rem;
        border-radius: var(--sw-r-pill);
        background: linear-gradient(to right, var(--sw-warning) 0 14.3%, color-mix(in oklab, var(--sw-success) 45%, var(--sw-surface-3)) 14.3% 85.7%, var(--sw-warning) 85.7%);
        opacity: 0.75;
      }
      .rail b {
        position: absolute;
        inset-block-start: 0;
        inline-size: 0.3rem;
        block-size: 1.05rem;
        margin-inline-start: -0.15rem;
        border-radius: var(--sw-r-pill);
        background: var(--c);
        box-shadow: 0 0 0 0.1rem var(--sw-surface-solid);
      }
      .rail small {
        position: absolute;
        inset-block-start: 1.2rem;
        translate: -50% 0;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .line {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .line b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
      }
      /* ---- the chart */
      .bar1 {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-2) var(--sw-s-3);
        flex-wrap: wrap;
      }
      .stats {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .stats b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .stats .phase {
        font-weight: var(--sw-fw-medium);
      }
      mc-chart {
        flex: 1 1 0;
        min-block-size: 5rem;
      }
      .read {
        margin-inline-start: auto;
      }
      /* a low window with an alert over the cards: the rows come closer, and the frequency and the counters under them stay in the card */
      @media (max-height: 53.75rem) {
        :host([layout='wide']) .grid {
          min-block-size: auto;
          grid-template-rows: minmax(min-content, 1fr);
        }
        :host([layout='wide']) .mx {
          grid-template-rows: auto repeat(6, minmax(1.5rem, 1fr));
        }
        :host([layout='wide']) .mxs {
          gap: var(--sw-s-1h);
        }
        /* "imbalance" on one line: on two, its row makes all the rows taller */
        :host([layout='wide']) .mx .sum.nil {
          font-size: var(--sw-fs-sm);
          white-space: nowrap;
        }
      }
      /* ---- tablet, phone */
      :host([layout='mid']) .grid {
        grid-template-columns: 17rem minmax(0, 1fr);
        grid-template-rows: minmax(0, 1fr) auto;
      }
      :host([layout='mid']) .mxs {
        grid-row: 1 / 3;
        grid-column: 2;
      }
      :host([layout='mid']) .lower {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: minmax(0, 1.2fr) minmax(0, 1fr);
      }
      :host([layout='mid']) .lower[data-one] {
        grid-template-rows: minmax(0, 1fr);
      }
      :host([layout='phone']) .lower {
        grid-template-columns: minmax(0, 1fr);
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .grid {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) section {
        padding: var(--sw-s-3);
      }
      :host([layout='phone']) .mx span[role] {
        font-size: var(--sw-fs-md);
        padding-inline: 0.2rem;
      }
      :host([layout='phone']) .mx {
        grid-template-columns: minmax(0, 1.05fr) repeat(3, minmax(0, 0.76fr)) minmax(0, 1.3fr);
        grid-template-rows: auto repeat(6, minmax(1.9rem, 1fr));
      }
      /* a phone, and a tablet held upright: by the width of the card */
      :host(:not([layout='wide'])) .mxs {
        container-type: inline-size;
      }
      @container (max-width: 29rem) {
        /* "imbalance" in its own column, not over the third phase */
        :host([layout='mid']) .mx:not(.big) span.sum.nil {
          padding-inline: 0.2rem;
          font-size: var(--sw-fs-xs);
          line-height: 1.2;
          text-align: end;
        }
        :host(:not([layout='wide'])) .mx.big {
          grid-template-columns: auto repeat(3, minmax(max-content, 1fr)) auto;
        }
        :host(:not([layout='wide'])) .mx.big span[role] {
          padding-inline: 0.2rem;
          font-size: var(--sw-fs-sm);
          line-height: 1.15;
        }
        /* a long word and its unit take two lines before a number leaves the card */
        :host(:not([layout='wide'])) .mx.big span[role='rowheader'] {
          flex-wrap: wrap;
          align-content: center;
          gap: 0 var(--sw-s-1);
          font-size: var(--sw-fs-xs);
        }
        :host(:not([layout='wide'])) .mx.big span.sum {
          font-size: var(--sw-fs-sm);
        }
        :host(:not([layout='wide'])) .mx.big span[role='cell']:not(.sum) {
          padding-inline: 0.1rem;
          font-size: var(--sw-fs-xs);
        }
        /* one line, or its row makes all the rows taller and the page moves */
        :host(:not([layout='wide'])) .mx.big .sum.nil {
          font-size: var(--sw-fs-xs);
        }
        /* a counter of eight figures takes the room its neighbours leave */
        :host(:not([layout='wide'])) .whole {
          grid-template-columns: repeat(3, minmax(max-content, 1fr));
          column-gap: var(--sw-s-2);
        }
        :host(:not([layout='wide'])) .whole.big small {
          font-size: var(--sw-fs-xs);
        }
        :host(:not([layout='wide'])) .whole.big b {
          font-size: var(--sw-fs-md);
        }
      }
      :host([layout='phone']) .mx .nil {
        font-size: var(--sw-fs-xs);
        line-height: 1.2;
        text-align: end;
      }
      /* the same on a phone: only the two rows of the imbalance are higher where the word takes two lines */
      @media (max-height: 53.75rem) {
        :host([layout='phone']) .grid {
          min-block-size: auto;
          grid-template-rows: auto minmax(min-content, 1fr);
        }
        :host([layout='phone']) section {
          padding-block: var(--sw-s-2);
        }
        :host([layout='phone']) .mxs,
        :host([layout='phone']) .powerline {
          row-gap: var(--sw-s-1);
        }
        :host([layout='phone']) .whole {
          padding-block-start: var(--sw-s-1);
        }
        :host([layout='phone']) .mx {
          grid-template-rows: auto repeat(6, minmax(1.35rem, auto));
        }
      }
      :host([layout='phone']) .mx span[role='rowheader'],
      :host([layout='phone']) .mx span[role='columnheader'] {
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .powerline {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        flex-direction: row;
        flex-wrap: wrap;
      }
      :host([layout='phone']) .hero {
        font-size: 2.25rem;
      }
    `];At([y({attribute:!1})],dt.prototype,"meter",2);At([y({attribute:!1})],dt.prototype,"data",2);At([y({attribute:!1})],dt.prototype,"lines",2);At([y({attribute:!1})],dt.prototype,"params",2);At([y()],dt.prototype,"layout",2);At([y({attribute:!1})],dt.prototype,"parts",2);dt=At([it("mc-meter-now")],dt);function Oe(t,e,s){const n=cs(t,[...e]),a=e.find(r=>r.id===s);return{items:a&&!n.includes(a)?[...n,a]:n,at:(a??n[0])?.id??""}}function Qs(t){const{items:e,at:s}=Oe("infra.electricity.control",Ue,t.get("view"));return{items:e.map(n=>({...n,href:`${ls}?view=${n.id}`})),at:s}}const ta={wide:[{parts:["now","charts","use"],name:()=>l("view_live")},{parts:["readings","manage"],name:()=>l("view_care")}],mid:[{parts:["now"]},{parts:["charts","use"],name:()=>l("mid_charts")},{parts:["readings","manage"],name:()=>l("view_care")}],phone:Ct.map(t=>({parts:[t.id]}))},ea=t=>Oe("infra.electricity.meter",Ct,t.get("part")).at;function ns(t,e,s){const{items:n,at:a}=Oe("infra.electricity.meter",s?Ct.filter(i=>s.includes(i.id)):Ct,t.get("part")),r=[];for(const i of ta[e]){const c=n.filter(d=>i.parts.includes(d.id)),f=c[0];if(!f)continue;const p=c.length>1&&c.length===i.parts.length&&i.name;r.push({...f,...c.length>1?{label:p?p():c.map(d=>d.label).join(", "),short:void 0}:{},parts:c.map(d=>d.id),attrs:{"data-part":f.id}})}return r.sort((i,c)=>n.findIndex(f=>f.id===i.id)-n.findIndex(f=>f.id===c.id)),{items:r,at:r.find(i=>i.parts.includes(a))??r[0]}}var sa=Object.defineProperty,aa=Object.getOwnPropertyDescriptor,St=(t,e,s,n)=>{for(var a=n>1?void 0:n?aa(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&sa(e,s,a),a};let ht=class extends Ze{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.rows=new Ht(this)}get meters(){return this.data?.meters??[]}get alerts(){return this.data?.alerts.get(this.meter?.id??"")??[]}render(){const t=this.detail;if(this.phase==="error")return o`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${()=>void this.load()}></sw-state-panel>`;if(!t||!this.meter)return o`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:e}=this,{items:s,at:n}=ns(this.params,e),a=n.parts.some(c=>c==="readings"||c==="manage"),r=this.rows.bar({section:"infra.electricity.meter",label:l("parts"),items:s,at:n.id,phone:e==="phone",pick:c=>z(this,{part:c===s[0]?.id?null:c})}),i=e==="wide"||e==="mid"&&this.rows.asMenu(s.length);return o`${this.top(t,this.meter,i?r:m)}${this.banner(this.meter)}${i?m:r}
      ${a?this.care(t,this.meter,n.parts):this.liveParts(t,this.meter,n.parts)}${this.renderDialogs()}`}top(t,e,s){const n=this.meters,a=n.findIndex(d=>d.id===e.id),r=d=>n[(a+d+n.length)%n.length],i=this.layout==="phone",c=re(this.alerts),f=Be().bills,p=e.detailReadAt;return o`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${l("backAll")} title=${l("backAll")} @click=${()=>this.back?window.location.hash=this.back:z(this,{meter:null,part:null,from:null},!0)}></sw-button>
      <div class="who"><h2><span class="cut" title=${t.name||e.name} data-meter-name>${t.name||e.name}</span><span class="chip ${Ve[t.status]}" data-meter-status=${t.status}>${Tt[t.status]}</span>${t.main&&!i?o`<span class="chip c-acc nodot" data-meter-main>${l("of_main")}</span>`:m}${c&&!i?o`<span class="chip c-warn">${c}</span>`:m}</h2>
        <p>${e.customer?f&&e.customerId?o`<a class="link" href=${ft.customer(e.customerId)} data-meter-customer title=${e.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${e.customer}</span></a>`:o`<span class="cut" title=${e.customer}>${e.customer}</span>`:o`<span class="mut">${e.whose}</span>`}
          ${e.accounts.map(d=>o`<a class="link" href=${ft.account(d.id)} data-meter-account=${d.id} title=${d.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${d.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${i?m:o`<span class="readat">${t.status==="paused"||!J(e)?m:Ot(e)||wt(e)?Jt(e,p):l("readAgo",{t:Jt(e,p)})}</span>`}
      <div class="go">${s}<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${l("prevMeter")} title=${r(-1)?.name??""} @click=${()=>z(this,{meter:r(-1)?.id??e.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${l("nextMeter")} title=${r(1)?.name??""} @click=${()=>z(this,{meter:r(1)?.id??e.id})}></sw-button></div></div>
    </div>`}banner(t){const e=this.alerts[0];if(!e)return Ot(t)||wt(t)?o`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${Z(C(t,"power"),"power")}</span></div>`:m;const s=e.kind==="silent"&&!e.otherUnit?Z(C(t,"power"),"power"):[Gt(e),Je(e)].filter(Boolean).join(", ");return o`<div class="note ${e.kind}" role="status"><sw-icon name=${e.kind==="never"?"info":"warning"} size="16"></sw-icon><span>${s}</span></div>`}liveParts(t,e,s){const n=o`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${[["counterNow",t.reading_kwh],["today",t.today_kwh],["month",t.month_kwh]].map(([a,r])=>o`<span>${l(a)} <b class="num" data-fig=${a}>${ut(r)}</b></span>`)}<span class="mut">${l("kwh")}</span></div></div>`;return s.every(a=>a==="use")?n:o`<mc-meter-now class="live" layout=${this.layout} .parts=${s} .meter=${e} .data=${this.data} .lines=${this.lines} .params=${this.params}>${s.includes("use")?n:m}</mc-meter-now>`}care(t,e,s){const n=this.meters.find(i=>i.id===e.parent),a=o`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`,r=o`<div class="card pane" data-meter-manage><h3>${Ct.find(i=>i.id==="manage")?.label}</h3>${this.renderFacts(t)}
        <dl class="kv">${n?o`<dt>${l("feeds")}</dt><dd><a href=${D(n.id)}>${n.name}</a></dd>`:m}
          ${e.model?o`<dt>${l("model")}</dt><dd><span class="num">${e.model}</span></dd>`:m}${e.address===null?m:o`<dt>${l("address")}</dt><dd><span class="num">${e.address}</span></dd>`}</dl>
        ${this.renderEpochs(t)}${this.renderManage(t)}</div>`;return o`<div class="care" data-meter-card=${t.id}>${s.map(i=>i==="readings"?a:r)}</div>`}};ht.styles=[...Ze.styles,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .top {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
        min-inline-size: 0;
      }
      .who {
        display: grid;
        gap: 0.15rem;
        min-inline-size: 0;
        line-height: 1.3;
      }
      h2 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .who p {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .cut {
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .link {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-inline-size: 0;
        color: var(--sw-accent-text);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
      }
      .link sw-icon {
        flex: none;
      }
      .link:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
      }
      .push {
        margin-inline-start: auto;
      }
      .nav {
        display: flex;
        flex: none;
        gap: var(--sw-s-1);
      }
      .readat {
        flex: none;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .note {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-medium);
      }
      .note.never,
      .note.late {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      /* beside the name the menu keeps its words, and the name gives way */
      .go,
      .go > sw-tabs {
        flex: none;
      }
      .go {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
      }
      :host > sw-tabs {
        flex: none;
        align-self: flex-start;
      }
      :host([layout='phone']) > sw-tabs {
        align-self: stretch;
      }
      .live {
        flex: 1 1 0;
        min-block-size: 0;
      }
      .pane {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-inline-size: 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .pane svg.chart {
        flex: 0 1 auto;
        min-block-size: 0;
        margin-block: auto;
      }
      .figs {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-5);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .figs b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      /* ---- readings, calibration and management: a document */
      .care {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
        align-items: start;
        gap: var(--sw-s-3);
        padding-block-end: var(--sw-s-4);
      }
      .care .pane {
        overflow: visible;
      }
      .care .kv {
        grid-template-columns: 7rem minmax(0, 1fr);
      }
      .care .kv dd a {
        color: var(--sw-accent-text);
      }
      :host([layout='mid']) .care,
      :host([layout='phone']) .care {
        grid-template-columns: minmax(0, 1fr);
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host(:not([layout='wide'])) .top {
        flex-wrap: wrap;
      }
      /* a tablet held upright, and the large menu of the capsule look: the menu and the two keys go to a second line together */
      :host([layout='mid']) .who {
        flex: 1 1 14rem;
      }
      :host([layout='mid']) .go {
        margin-inline-start: auto;
      }
      :host([layout='phone']) .who {
        flex: 1 1 0;
      }
      :host([layout='phone']) .who p {
        flex-wrap: wrap;
      }
    `];St([y({attribute:!1})],ht.prototype,"meter",2);St([y({attribute:!1})],ht.prototype,"data",2);St([y({attribute:!1})],ht.prototype,"lines",2);St([y({attribute:!1})],ht.prototype,"params",2);St([y()],ht.prototype,"layout",2);St([y()],ht.prototype,"back",2);ht=St([it("elec-meter-page")],ht);var na=Object.defineProperty,ia=Object.getOwnPropertyDescriptor,le=(t,e,s,n)=>{for(var a=n>1?void 0:n?ia(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&na(e,s,a),a};const ee=4;function ra(t){const e=Math.max(0,...t.map(s=>Math.abs(s.v??0)));return t.map(s=>({t:s.t,v:s.v===null||!e?s.v:s.v/e*100}))}let Ut=class extends pt{constructor(){super(...arguments),this.rows=new Ht(this),this.history=new _e(this),this.data=null,this.params=new URLSearchParams,this.layout="wide",this.virtualData=new oe(this),this.meters=[]}willUpdate(){const t=(this.data?.buildings?.buildings.length??0)>1;this.meters=[...W.of(this.data?.building??"").map(e=>Fe(e,ze(e.place,t))),...this.data?.meters??[]]}get slots(){const t=this.params.get("ids");return(t===null?this.meters.filter(n=>n.role==="unit"&&T(n,"power")).sort((n,a)=>(T(a,"power")??0)-(T(n,"power")??0)).slice(0,2).map(n=>n.id):t.split(",")).slice(0,ee).map(n=>this.meters.some(a=>a.id===n)?n:"")}set(t){z(this,{ids:t.length?t.join(","):","})}add(t){const e=this.slots,s=e.indexOf("");s>=0?e[s]=t:e.length<ee&&e.push(t),this.set(e)}render(){const t=Dt.includes(this.params.get("range"))?this.params.get("range"):"day",e=this.params.get("metric")==="power_factor"?"power_factor":"power",s=e==="power"&&this.params.get("scale")==="pct",n=this.slots.map((u,w)=>({m:this.meters.find(b=>b.id===u),tone:w+1})).filter(u=>!!u.m),a=this.history.for({meter_ids:n.map(({m:u})=>u.id),key:e,slots:[],range:t}),r=n.map(({m:u,tone:w})=>{const b=a.series.find(g=>g.meterId===u.id);return{m:u,tone:w,pts:b?.points??[],s:b?.stats??null,lacks:Qe(b?.lacks??[])}}),i=r.map(({m:u,tone:w,pts:b,lacks:g})=>({id:u.id,name:u.name,tone:w,points:s?ra(b):b,lacks:g})),c=this.layout==="phone",f=this.meters.filter(u=>J(u)&&!this.slots.includes(u.id)),p=f.filter(u=>!F(u.id)),d=[...f.filter(u=>F(u.id)).map(u=>({id:u.id,label:u.name,group:x("group")})),...[...new Set(p.map(u=>u.floor))].flatMap(u=>p.filter(w=>w.floor===u).map(w=>({id:w.id,label:w.name,group:w.floorName})))],h=e==="power_factor"&&n.some(({m:u})=>F(u.id));return o`<div class="pick">
        ${n.map(({m:u,tone:w})=>o`<span class="one ${F(u.id)?"v":""}"><i class="key t${w}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${D(u.id)} title=${u.name}>${u.name}</a>${F(u.id)&&!c?ie():m}
          <button type="button" aria-label=${l("takeOut",{name:u.name})} title=${l("takeOut",{name:u.name})} @click=${()=>this.set(this.slots.map(b=>b===u.id?"":b))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${n.length<ee?this.rows.menu({icon:"plus",add:!0,label:l("addMeter"),value:"",items:d,pick:u=>this.add(u)}):m}
        <span class="push"></span>
        <sw-segmented size="sm" label=${l("metric")} .value=${s?"pct":e} .options=${[{value:"power",label:l("m_power")},{value:"pct",label:l("pctPeak")},{value:"power_factor",label:l("m_power_factor")}]}
          @change=${u=>z(this,u.detail.value==="pct"?{metric:null,scale:"pct"}:{metric:u.detail.value==="power"?null:u.detail.value,scale:null})}></sw-segmented>
        <sw-segmented size="sm" label=${l("range")} .value=${t} .options=${Dt.map(u=>({value:u,label:l(`r_${u}`)}))} @change=${u=>z(this,{range:u.detail.value})}></sw-segmented></div>
      ${n.length?o`<div class="box chart"><div class="head">${s?l("pctPeak"):Vt(e)}<span class="u">${s?"%":kt[e]}</span>${s?It():m}${h?o`<span class="mut" style="font-weight:400" data-mc-no-factor>${x("noFactor")}</span>`:m}</div>
          ${a.phase==="ok"?o`<mc-chart ?zero=${e==="power"} label=${l("compareSay")} .unit=${s?"%":kt[e]} .digits=${s?0:e==="power"?1:2} .from=${a.from} .to=${a.to} .lines=${i}></mc-chart>`:Yt(a)}</div>
        <div class="box">${this.table(r,e,c)}</div>`:o`<sw-state-panel state="empty" icon="activity" heading=${l("pickMeters")} hint=${l("pickHint",{n:ee})}></sw-state-panel>`}`}nameOf(t){const e=W.get(t.id),s=o`<span class="cut" title=${t.name}>${t.name}</span>`;return e?this.layout==="wide"?o`${s}${Me(e.now)}`:o`<span style="display:grid;min-inline-size:0;padding-block:0.25rem;line-height:1.35">${s}<span class="cut" data-virtual-say style="font-weight:400;font-size:var(--sw-fs-xs);color:${zt(e.now)?"var(--sw-warning-text)":"var(--sw-text-3)"}">${`${x("virtual")}, ${ts(e.now)}`}</span></span>`:s}table(t,e,s){const n=i=>i===void 0?"–":e==="power"?q(i):K(i,2),a=(i,c)=>c===null?o`<span class="num mut" title=${Z(C(i,"energy_import"),"energy_import")}>–</span>`:o`<span class="num ${c===0?"zero":""}">${q(c)}</span>`,r=s?["now","max","today"]:["now","min","avg","max","today","month"];return o`<div class="sum" role="table" aria-label=${l("compareSay")} style="--n:${r.length}">
      <div role="row"><span role="columnheader">${l("meter")}</span>${r.map(i=>o`<span role="columnheader">${l(i)}${i==="today"||i==="month"?o`<span class="u">${l("kwh")}</span>`:kt[e]&&!s?o`<span class="u">${kt[e]}</span>`:m}</span>`)}</div>
      ${t.map(({m:i,tone:c,s:f})=>o`<div role="row"><span role="rowheader"><i class="key t${c}"></i>${this.nameOf(i)}${this.layout==="wide"?o`<span class="cut mut" style="font-weight:400">${i.customer??""}</span>`:m}</span>
        ${r.map(p=>o`<span role="cell">${p==="now"?e==="power"?T(i,"power")===null?mt(C(i,"power"),"power"):o`<b class="num">${q(T(i,"power"))}</b>`:T(i,"power_factor")!==null&&T(i,"apparent_power")!==0?o`<b class="num">${et("power_factor",T(i,"power_factor"))}</b>`:o`<span class="mut">–</span>`:p==="today"?a(i,i.today):p==="month"?a(i,i.month):o`<span class="num">${n(p==="min"?f?.min.v:p==="max"?f?.max.v:f?.avg)}</span>`}</span>`)}</div>`)}
    </div>`}};Ut.styles=[vt,Bt,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .pick {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .one {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        max-inline-size: 12rem;
        padding-inline-start: var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface);
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-medium);
      }
      /* the word "virtual" stands inside: the name keeps its own room */
      .one.v {
        max-inline-size: 17rem;
      }
      .one button {
        display: grid;
        place-items: center;
        inline-size: 2.25rem;
        block-size: 2.25rem;
        border: 0;
        border-radius: 50%;
        background: none;
        color: var(--sw-text-3);
        cursor: pointer;
      }
      .one button:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      @media (hover: hover) and (pointer: fine) {
        .one button:hover {
          color: var(--sw-text);
          background: var(--sw-hover-wash);
        }
      }
      .push {
        margin-inline-start: auto;
      }
      .box {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-block-size: 0;
        min-inline-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        ${_t}
      }
      .chart {
        flex: 1 1 0;
      }
      .chart mc-chart {
        flex: 1 1 0;
      }
      .head {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
      }
      .sum {
        flex: none;
        display: grid;
        grid-template-columns: minmax(0, 1.6fr) repeat(var(--n), minmax(0, 1fr));
        padding-block: var(--sw-s-1);
      }
      .sum > div {
        display: contents;
      }
      .sum span[role] {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 2.4rem;
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-md);
      }
      .sum span[role='rowheader'] {
        justify-content: flex-start;
        font-weight: var(--sw-fw-semibold);
      }
      :host([layout='mid']) .sum {
        grid-template-columns: minmax(0, 1.1fr) repeat(calc(var(--n) - 1), minmax(0, 1fr)) minmax(0, 1.5fr);
      }
      .sum span[role='columnheader'] {
        min-block-size: 1.8rem;
        border: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .sum span[role='columnheader']:first-child {
        justify-content: flex-start;
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .box {
        padding: var(--sw-s-2) var(--sw-s-3);
      }
      /* "maximum" and "today, kWh" side by side */
      :host([layout='phone']) .sum span[role='columnheader'] {
        gap: 0.2rem;
        font-size: var(--sw-fs-xs);
      }
      :host([layout='phone']) .one {
        max-inline-size: 11rem;
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .one button {
        inline-size: 2.75rem;
        block-size: 2.75rem;
      }
    `];le([y({attribute:!1})],Ut.prototype,"data",2);le([y({attribute:!1})],Ut.prototype,"params",2);le([y()],Ut.prototype,"layout",2);Ut=le([it("mc-compare")],Ut);function oa(t,e,s,n){const a=w=>yt(w,t),r=t.filter(w=>!w.parent&&a(w).length),i=t.find(w=>w.id===e&&a(w).length),c=i?s?i:t.find(w=>w.id===i.parent)??i:r[0];if(!c)return null;const f=a(c),p=f.filter(w=>a(w).length),d=f.filter(w=>!a(w).length),h=d.length>0&&f.length>n,u=i&&i!==c?i:s&&h?c:p[0]??c;return{roots:r,head:c,boards:p,leaves:d,grouped:h,open:u,kids:u===c&&p.length?d:a(u)}}var la=Object.defineProperty,ca=Object.getOwnPropertyDescriptor,$t=(t,e,s,n)=>{for(var a=n>1?void 0:n?ca(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&la(e,s,a),a};let st=class extends pt{constructor(){super(...arguments),this.data=null,this.lines=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.busPage=0,this.box=new Et(this,".kids"),this.bus=new Et(this,".bus"),this.rows=new Ht(this)}willUpdate(t){t.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.busPage=Number(this.params.get("bus"))||0)}updated(t){t.get("params")&&He(this.renderRoot.querySelector(".phead h2, .main .node"))}get meters(){return this.data?.meters??[]}sayBoard(t,e){return`${t.name}: ${qt(t,this.alerts.get(t.id)??[])}${e?`. ${l(e===1?"badUnder1":"badUnderN",{n:e})}`:""}`}get alerts(){return this.data?.alerts??new Map}st(t){return ss(t,this.alerts.get(t.id)??[])}weight(t,e){return!t||!e?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,Math.abs(t/e)))).toFixed(2)}rem`}load(t){const e=S(t,"power");return t.status==="reporting"&&!J(t)?o`<b class="mut" title=${l("noLive")} role="img" aria-label=${l("noLive")}>–</b>`:t.status!=="reporting"||e===null?o`<b style="font-size:var(--sw-fs-sm);color:${t.status==="paused"?"var(--sw-text-3)":"var(--sw-warning-text)"}" title=${Z(C(t,"power"),"power")}>${t.status==="reporting"?l("noRead"):Tt[t.status]}</b>`:o`<b class="num ${e===0?"zero":""}" style=${wt(t)?"color:var(--sw-text-3);font-weight:400":m} title=${Ot(t)||wt(t)?Z(C(t,"power"),"power"):m}>${e===0?"0":q(e)}<span class="u">kW</span></b>`}far(t){return t.pct!==null&&Math.abs(t.pct)>(this.data?.limits.gap_pct??1/0)}gapNode(t,e=!1){return o`<div class="node gap ${this.far(t)?"warn":""}" title=${l("gapWhat")}><span class="nm cut">${l("gap")}</span><b class="num">${q(t.gap)}<span class="u">kW</span></b>${e||t.pct===null?m:o`<small>${K(t.pct,1)}%</small>`}${It()}</div>`}readAt(t){return J(t)&&t.status!=="paused"?o`<small>${Ot(t)||wt(t)?Jt(t,t.powerReadAt):l("readAgo",{t:Ye(t.powerReadAt)})}</small>`:m}render(){const t=Math.max(3,Math.min(12,Math.floor((this.bus.w||1e3)/(this.layout==="mid"?100:118))-1)),e=oa(this.meters,this.params.get("board"),this.params.get("direct")==="1",t);if(!e)return this.unknown();if(this.layout==="phone")return this.phone(e);const{head:s,boards:n,leaves:a,grouped:r,open:i}=e,c=T(s,"power")??Math.max(...yt(s,this.meters).map(v=>Math.abs(S(v,"power")??0)),.001),f=s.gap,p=Math.max(1,t-(r?1:a.length)),d=Math.max(1,Math.ceil(n.length/p)),h=this.busPage||Math.floor(Math.max(0,n.indexOf(i))/p)+1,u=n.slice((h-1)*p,h*p),w=u.length+(r?1:a.length)+(f?1:0),b=i===s?u.length:u.indexOf(i),g=o`<div class="main"><a class="node" href=${D(s.id)} data-s=${this.st(s)}><span class="nm">${s.name}</span>${this.load(s)}${this.readAt(s)}</a><span class="drop" style="--w:${this.weight(c,c)}"></span></div>`;return n.length?o`${this.bar(e,h,d)}${g}
      <div class="bus"></div>
      <div class="feeds" style="--n:${w}">${u.map(v=>{const P=T(v,"power"),M=yt(v,this.meters),A=M.filter(_=>["alert","silent"].includes(this.st(_))).length;return o`<div class="feed"><span class="wire ${P?"":"off"}" style="--w:${this.weight(P,c)}"><small class="num">${he(P,c)}</small></span>
          <button class="node" type="button" aria-pressed=${v===i} data-s=${this.st(v)} title=${this.sayBoard(v,A)} @click=${()=>z(this,{board:v.id,direct:null})}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${A?o`<span class="bad">${l("badUnder",{n:A})}</span>`:l("metersN",{n:M.length})}</small></button></div>`})}${r?o`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>
          <button class="node" type="button" aria-pressed=${i===s} @click=${()=>z(this,{board:s.id,direct:"1"})}><span class="nm cut">${l("others")}</span><b class="num">${a.length}</b><small class="cut">${l("noBoard")}</small></button></div>`:a.map(v=>o`<div class="feed"><span class="wire ${T(v,"power")?"":"off"}" style="--w:${this.weight(T(v,"power"),c)}"><small class="num">${he(T(v,"power"),c)}</small></span>
          <a class="node" href=${D(v.id)} data-s=${this.st(v)} title=${`${v.name}, ${v.whose}`}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${v.whose}</small></a></div>`)}${f?o`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(f)}</div>`:m}</div>
      <div class="link" style="--n:${w}">${b>=0?o`<i style="grid-column:${b+1};--w:${i===s?"0.12rem":this.weight(T(i,"power"),c)}"></i>`:m}</div>
      ${this.panel(i,e.kids,i!==s)}${this.source()}`:o`${this.bar(e,1,1)}${g}<span class="bus" style="block-size:0"></span>${this.panel(i,e.kids,!0)}${this.source()}`}unknown(){return o`<sw-state-panel state="empty" icon="route" data-no-tree heading=${l("noTree")} hint=${l(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?l("setTree"):""}
      @action=${()=>window.location.hash=ft.settings("meter-tree")}></sw-state-panel>`}bar({roots:t,head:e},s,n){const a=this.meters.find(i=>i.id===e.parent),r=i=>{const c=this.meters.find(f=>f.id===i.parent);return c?r(c):i};return t.length<2&&!a&&n<2?m:o`<div class="bar">${t.length>1?this.rows.menu({icon:"route",label:l("mains"),value:r(e).id,items:t.map(i=>({id:i.id,label:i.name})),pick:i=>z(this,{board:i,direct:null})}):m}
      ${a?o`<button class="linkbtn" type="button" @click=${()=>z(this,{board:e.id,direct:null})}><sw-icon name="chevronBack" size="14"></sw-icon>${a.name}</button>`:m}
      ${n>1?o`<sw-pager class="push" .page=${s} .pages=${n} @page-change=${i=>z(this,{bus:String(i.detail.page)})}></sw-pager>`:m}</div>`}source(){const t=this.data?.tree.not_placed??0;return o`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${l("treeFrom")}${t?o`<span>${t===1?l("leftOne"):l("leftN",{n:t})}</span>`:m}
      ${this.canManage?o`<a class="linkbtn" href=${ft.settings("meter-tree")}>${l("changeTree")}</a>`:m}</p>`}panel(t,e,s){const n=s?t.gap:null,a=e.length+(n?1:0),r=this.layout==="mid"?104:118,i=Math.max(1,Math.min(Math.ceil(a/Math.max(1,Math.floor(this.box.w/r))),Math.max(1,Math.floor(this.box.h/74)))),c=Math.max(1,Math.floor(this.box.w/r)),f={cols:Math.min(c,Math.ceil(a/i)),per:Math.min(a,c*i)},p=Math.min(256,Math.floor(this.box.h/i)),d=p>=112,h=p>=216,u=Math.max(...e.map(v=>Math.abs(S(v,"power")??0)),.001),w=Math.ceil(a/f.per),b=(Math.min(this.page,w)-1)*f.per,g=[...e.map(v=>({k:v,gap:null})),...n?[{k:null,gap:n}]:[]].slice(b,b+f.per);return o`<div class="panel" data-mc-panel><div class="phead"><h2>${t.name}</h2>
        ${n?o`<span>${l("onBoard")} <b class="num">${q(n.own)}</b> kW</span><span>${l("sumUnder")} <b class="num">${q(n.sum)}</b> kW</span>${n.missing?o`<span class="bad">${We(n.missing)}</span>`:m}`:o`<span class=${t.status==="reporting"?"":"bad"}>${s?qt(t,this.alerts.get(t.id)??[]):l("metersN",{n:e.length})}</span>`}
        <a class="linkbtn push" href=${D(t.id)}>${l("toMeter")}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${w>1?o`<sw-pager .page=${Math.min(this.page,w)} .pages=${w} @page-change=${v=>z(this,{page:String(v.detail.page)})}></sw-pager>`:m}</div>
      <div class="kids">${this.box.h?o`<div class="cells" style="grid-template-columns:repeat(${f.cols},minmax(0,1fr));grid-auto-rows:${p}px">
        ${g.map(({k:v,gap:P})=>v?o`<div class="kid"><span class="wire ${S(v,"power")?"":"off"}" style="--w:${this.weight(S(v,"power"),u)}"></span>
            ${this.kid(v,d,h)}</div>`:P?o`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(P,!0)}</div>`:m)}</div>`:m}</div></div>`}kid(t,e,s){const n=yt(t,this.meters).length,a=[t.name,t.customer,qt(t,this.alerts.get(t.id)??[]),Jt(t,t.powerReadAt)].filter(Boolean).join(", "),r=n?l("metersN",{n}):this.st(t)==="never"?l("al_never"):t.customer??" ",i=xe(t),c=o`<span class="nm cut">${t.name}</span>${this.load(t)}${e?o`<small class="cut">${r}</small>${J(t)?o`<span class="sp">${ge(jt(this.lines,[t.id]),84,s?40:24)}</span>`:m}`:m}${s&&i.length?o`<span class="amps num">${i.map(f=>o`<span><i class="key t${f}"></i>L${f}</span><span>${mt(C(t,"current",f),"current",!0)}</span>`)}</span>`:m}`;return n?o`<button class="node" type="button" data-s=${this.st(t)} title=${a} @click=${()=>z(this,{board:t.id,direct:null},!0)}>${c}</button>`:o`<a class="node" href=${D(t.id)} data-s=${this.st(t)} title=${a}>${c}</a>`}phone({roots:t}){const s=this.meters.find(u=>u.id===this.params.get("board")&&yt(u,this.meters).length)??t[0],n=yt(s,this.meters),a=this.meters.find(u=>u.id===s.parent)??(s===t[0]?void 0:t[0]),r=T(s,"power"),i=s.gap,c=Math.max(...n.map(u=>Math.abs(S(u,"power")??0)),.001),f=[...n.map(u=>({k:u})),...i?[{k:null}]:[]],p=Math.max(3,Math.floor((this.box.h||420)/(3.6*Nt()))),d=Math.ceil(f.length/p),h=Math.min(this.page,d);return o`<div class="main"><a class="node" href=${D(s.id)} data-s=${this.st(s)}><span class="nm">${s.name}</span>${this.load(s)}${this.readAt(s)}</a></div>
      <div class="kids tree">${f.slice((h-1)*p,h*p).map(({k:u})=>{if(!u)return i?o`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${this.far(i)?"warn":""}"><span class="nm">${l("gap")}</span>${It()}<b class="num">${q(i.gap)}<span class="u">kW</span></b></div></div>`:m;const w=this.st(u),b=S(u,"power"),g=yt(u,this.meters).length,v=g?`${he(b,r)}, ${l("metersN",{n:g})}`:w==="never"?l("al_never"):u.whose,P=o`<span class="nm" title=${`${u.name}, ${v}`}><span class="cut">${u.name}</span><small class="cut">${v}</small></span>${w==="alert"?o`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${re(this.alerts.get(u.id)??[])}></sw-icon>`:m}${this.load(u)}`;return o`<div class="branch"><i class=${S(u,"power")?"":"off"} style="--w:${this.weight(S(u,"power"),c)}"></i>${g?o`<button class="node" type="button" data-s=${w} @click=${()=>z(this,{board:u.id,direct:null},!0)}>${P}</button>`:o`<a class="node" href=${D(u.id)} data-s=${w}>${P}</a>`}</div>`})}</div>
      ${this.source()}
      <div class="foot">${a?o`<button class="linkbtn" type="button" @click=${()=>z(this,{board:a===t[0]?null:a.id},!0)}><sw-icon name="chevronBack" size="14"></sw-icon>${a===t[0]?l("allBoards"):a.name}</button>`:t.length>1?this.rows.menu({icon:"route",label:l("mains"),value:s.id,items:t.map(u=>({id:u.id,label:u.name})),pick:u=>z(this,{board:u})}):o`<span></span>`}
        ${d>1?o`<sw-pager .page=${h} .pages=${d} @page-change=${u=>z(this,{page:String(u.detail.page)})}></sw-pager>`:m}</div>`}};st.styles=[vt,Bt,nt`
      :host {
        --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
        --mc-dead: var(--sw-border-strong);
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        block-size: 100%;
      }
      .node {
        display: grid;
        justify-items: center;
        gap: 0.05rem;
        box-sizing: border-box;
        inline-size: 100%;
        min-inline-size: 0;
        padding: var(--sw-s-2) var(--sw-s-2);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        line-height: 1.35;
        text-align: center;
        text-decoration: none;
      }
      button.node,
      a.node {
        cursor: pointer;
      }
      .node:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.12rem;
      }
      .node .nm {
        max-inline-size: 100%;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .node b {
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .node small {
        max-inline-size: 100%;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .node[data-s='alert'] {
        border-color: var(--sw-warning);
      }
      .node[data-s='silent'] {
        border-color: var(--sw-warning);
        background: var(--sw-warning-soft);
      }
      .node.gap {
        border-style: dashed;
        background: transparent;
      }
      .node.warn b {
        color: var(--sw-warning-text);
      }
      .node[aria-pressed='true'] {
        border-color: var(--sw-accent);
        box-shadow: 0 0 0 0.1rem var(--sw-accent);
      }
      .main {
        flex: none;
        display: grid;
        justify-items: center;
      }
      .main .node {
        inline-size: auto;
        min-inline-size: 15rem;
        padding-inline: var(--sw-s-5);
        border-color: var(--mc-1);
      }
      .main b {
        font-size: 2.25rem;
        line-height: 1.15;
        letter-spacing: -0.02em;
      }
      .drop {
        justify-self: center;
        inline-size: var(--w, 0.15rem);
        block-size: 1.5rem;
        background: var(--mc-line);
      }
      .bus {
        flex: none;
        block-size: 0.5rem;
        border-radius: var(--sw-r-pill);
        background: var(--mc-line);
      }
      .feeds {
        flex: none;
        display: grid;
        grid-template-columns: repeat(var(--n), minmax(0, 1fr));
        gap: var(--sw-s-3);
        padding-inline: var(--sw-s-2);
      }
      .feed {
        display: grid;
        grid-template-rows: auto minmax(0, 1fr);
        min-inline-size: 0;
        justify-items: center;
      }
      .wire {
        position: relative;
        inline-size: var(--w);
        block-size: 2.25rem;
        background: var(--mc-line);
      }
      .wire.off {
        background: repeating-linear-gradient(to bottom, var(--mc-dead) 0 0.3rem, transparent 0.3rem 0.6rem);
      }
      .wire small {
        position: absolute;
        inset-block-start: 50%;
        inset-inline-start: calc(100% + 0.35rem);
        translate: 0 -50%;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      /* the line from the chosen board to its own bus */
      .link {
        flex: none;
        display: grid;
        grid-template-columns: repeat(var(--n), minmax(0, 1fr));
        gap: var(--sw-s-3);
        padding-inline: var(--sw-s-2);
      }
      .link i {
        justify-self: center;
        inline-size: var(--w);
        block-size: 1.25rem;
        background: var(--mc-line);
      }
      .panel {
        flex: 1 1 0;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-block-size: 0;
        padding: var(--sw-s-3) var(--sw-s-4);
        background: var(--sw-surface);
        border: thin solid var(--sw-border);
        border-block-start: 0.5rem solid var(--mc-line);
        border-radius: var(--sw-r-sm) var(--sw-r-sm) var(--sw-r-lg) var(--sw-r-lg);
      }
      .phead {
        flex: none;
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .phead h2 {
        margin: 0;
        font-size: var(--sw-fs-lg);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text);
      }
      .phead b {
        color: var(--sw-text);
        font-size: var(--sw-fs-md);
      }
      .push {
        margin-inline-start: auto;
      }
      /* where the links between the meters come from */
      .src {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        padding-block-start: var(--sw-s-2);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .bar {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        margin-block-end: var(--sw-s-2);
      }
      sw-state-panel {
        margin-block: auto;
      }
      .kids {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .cells {
        display: grid;
        align-content: start;
        block-size: 100%;
      }
      /* a row of meters: its own line on top, a drop to each */
      .kid {
        display: grid;
        grid-template-rows: 0.9rem minmax(0, 1fr);
        justify-items: center;
        min-inline-size: 0;
        padding: 0 0.25rem 0.45rem;
        border-block-start: 0.12rem solid var(--mc-line);
      }
      .kid .wire {
        block-size: 100%;
      }
      .kid .node {
        align-content: center;
        padding: 0.15rem 0.35rem;
      }
      .kid .node b {
        font-size: var(--sw-fs-md);
      }
      .kid .sp {
        margin-block-start: var(--sw-s-1);
        direction: ltr;
      }
      .amps {
        display: grid;
        grid-template-columns: auto auto;
        justify-content: center;
        gap: 0.1rem var(--sw-s-3);
        margin-block-start: var(--sw-s-2);
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      .amps .key {
        inline-size: 0.45rem;
        block-size: 0.45rem;
        margin-inline-end: 0.35rem;
      }
      .amps > :nth-child(even) {
        text-align: end;
        color: var(--sw-text);
      }
      .kid .node .nm {
        font-size: var(--sw-fs-xs);
      }
      @media (hover: hover) and (pointer: fine) {
        button.node:hover,
        a.node:hover {
          background: var(--sw-surface-2);
        }
      }
      /* ---- a phone: the same tree on its side */
      .tree {
        flex: 1 1 0;
        display: grid;
        align-content: start;
        min-block-size: 0;
        overflow: hidden;
      }
      .branch {
        display: grid;
        grid-template-columns: 1.5rem minmax(0, 1fr);
        align-items: center;
        block-size: 3.6rem;
        border-inline-start: 0.25rem solid var(--mc-line);
        margin-inline-start: 1.1rem;
      }
      .branch:last-child {
        border-image: linear-gradient(to bottom, var(--mc-line) 0 50%, transparent 50%) 1;
      }
      .branch > i {
        block-size: var(--w);
        background: var(--mc-line);
      }
      .branch > i.off {
        background: repeating-linear-gradient(to right, var(--mc-dead) 0 0.25rem, transparent 0.25rem 0.5rem);
      }
      .branch .node {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        block-size: 3.1rem;
        padding-inline: var(--sw-s-3);
        text-align: start;
      }
      .branch .nm {
        flex: 1;
        display: grid;
        line-height: 1.25;
        font-size: var(--sw-fs-md);
        color: var(--sw-text);
      }
      .branch b {
        font-size: var(--sw-fs-md);
      }
      :host([layout='phone']) .main .node {
        inline-size: 100%;
      }
      :host([layout='phone']) .main b {
        font-size: 1.75rem;
      }
      :host([layout='phone']) .main {
        justify-items: stretch;
      }
      .foot {
        flex: none;
        display: flex;
        justify-content: space-between;
        align-items: center;
        min-block-size: 2.25rem;
      }
    `];$t([y({attribute:!1})],st.prototype,"data",2);$t([y({attribute:!1})],st.prototype,"lines",2);$t([y({type:Boolean})],st.prototype,"canManage",2);$t([y({attribute:!1})],st.prototype,"params",2);$t([y()],st.prototype,"layout",2);$t([L()],st.prototype,"page",2);$t([L()],st.prototype,"busPage",2);st=$t([it("mc-diagram")],st);var da=Object.defineProperty,ha=Object.getOwnPropertyDescriptor,bt=(t,e,s,n)=>{for(var a=n>1?void 0:n?ha(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&da(e,s,a),a};let at=class extends pt{constructor(){super(...arguments),this.data=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.past=null,this.failed="",this.box=new Et(this,".list")}willUpdate(t){t.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.ended&&(!this.past||this.past.kind!==this.kind)&&(this.past=null,this.readPast(this.kind)))}get ended(){return this.params.get("ended")==="1"}get kind(){const t=this.params.get("kind");return t&&Kt.includes(t)?t:null}async readPast(t,e=null){this.failed="";try{const s=await ye().alerts({state:"ended",kind:t,limit:100,before:e});if(t!==this.kind)return;const n=new Map((this.data?.meters??[]).map(r=>[r.id,r])),a=s.items.flatMap(r=>n.has(r.meter_id)?[Is(n.get(r.meter_id),r)]:[]);this.past={kind:t,items:e?[...this.past?.items??[],...a]:a,next:s.next_before}}catch(s){this.failed=Xt(s)}}render(){const{data:t,kind:e,ended:s}=this;if(!t)return m;const n=[...t.alerts.values()].flat().sort((g,v)=>Kt.indexOf(g.kind)-Kt.indexOf(v.kind)||(v.since??0)-(g.since??0)),a=n.filter(g=>g.kind!=="never"),r=s?this.past?.items??[]:e?n.filter(g=>g.kind===e):a,i=this.layout==="phone",c=Math.max(3,Math.floor(this.box.h/(i?64:56))),f=Math.ceil(r.length/c),p=Math.min(this.page,Math.max(1,f)),d=t.limits,h=g=>l(`lim_${g}`,{lo:Math.round(d.voltage_low),hi:Math.round(d.voltage_high),pct:d.spread_pct,a:d.spread_min_a,pf:d.pf_min,gap:d.gap_pct,n:d.silent_after_minutes}),u=(g,v,P,M)=>o`<button class="kind" type="button" aria-pressed=${e===g} ?disabled=${!v&&!s&&e!==g} @click=${()=>z(this,{kind:e===g?null:g})}>
      <span class="ic ${g??"all"}"><sw-icon name=${g?we[g]:"list"} size="17"></sw-icon></span><b class="cut" title=${P}>${P}</b><small class="cut" title=${M}>${M}</small>${s?m:o`<span class="n num">${v}</span>`}</button>`,w=s&&this.failed?o`<sw-state-panel state="error" heading=${l("historyFailed")} hint=${this.failed} @action=${()=>void this.readPast(e)}></sw-state-panel>`:s&&!this.past?o`<sw-state-panel state="loading"></sw-state-panel>`:r.length?this.box.h?r.slice((p-1)*c,p*c).map(g=>this.row(g)):m:o`<sw-state-panel state="empty" icon="check" heading=${l(s?"noPast":"noAlerts")}></sw-state-panel>`,b=s&&p>=f?this.past?.next??null:null;return o`<div class="kinds" role="group" aria-label=${l("alerts")}>${i?m:u(null,a.length,l("allFaults"),l("lim_all"))}
        ${(s||!n.some(g=>g.kind==="limit")?Es:Kt).map(g=>u(g,n.filter(v=>v.kind===g).length,i?l(`ph_${g}`):fe(g),h(g)))}
        ${this.canManage&&!i?o`<a class="set" href=${ft.settings("meter-alerts")}><sw-icon name="edit" size="15"></sw-icon>${l("changeLimits")}</a>`:m}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${i} label=${l("alerts")} .value=${s?"ended":"open"} .options=${[{value:"open",label:l("openNow")},{value:"ended",label:l("endedOnes")}]}
          @change=${g=>z(this,{ended:g.detail.value==="ended"?"1":null})}></sw-segmented></div>
        <div class="list" data-mc-alerts>${w}</div>
        ${!s&&(e==="never"||e==="gap")||f>1||b?o`<div class="foot"><span>${s?"":e==="never"?l("neverHint"):e==="gap"?l("treeFrom"):""}</span>
          ${b?o`<button class="linkbtn" type="button" @click=${()=>void this.readPast(e,b)}>${l("older")}</button>`:m}
          ${f>1?o`<sw-pager .page=${p} .pages=${f} @page-change=${g=>z(this,{page:String(g.detail.page)})}></sw-pager>`:m}</div>`:m}</div>`}row(t){const e=t.meter,s=this.data?.meters.find(c=>c.id===e.parent)?.name??"",n=o`<span class="ic ${t.kind}"><sw-icon name=${we[t.kind]} size="17"></sw-icon></span>`,r=[t.since===null?l("sinceStart"):t.until===null?l("since",{t:Mt(t.since)}):`${Mt(t.since)}, ${$s(t.until-t.since)}`,t.kind==="never"||t.until!==null?"":Je(t)].filter(Boolean).join(", "),i=o`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;return this.layout==="phone"?o`<a class="row" href=${D(e.id)}>${n}<span class="two"><b class="cut" title=${e.name}>${e.name}</b><small class="cut" title=${Gt(t)}>${Gt(t)}</small></span><span class="since">${t.since===null?"":Mt(t.since)}</span></a>`:o`<a class="row" href=${D(e.id)}>${n}
      <span class="two"><b class="cut" title=${e.name}>${e.name}</b><small class="cut" title=${e.whose}>${e.whose}</small></span>
      <span class="two"><b class="cut" title=${Gt(t)}>${Gt(t)}</b><small class="cut" title=${r}>${r}</small></span>
      ${this.layout==="mid"?m:o`<span class="two"><span class="cut" title=${e.floorName}>${e.floorName}</span><small class="cut" title=${s}>${s}</small></span>`}${i}</a>`}};at.styles=[vt,Bt,nt`
      :host {
        display: grid;
        grid-template-columns: 19rem minmax(0, 1fr);
        gap: var(--sw-s-4);
        min-block-size: 0;
        block-size: 100%;
      }
      .kinds {
        display: grid;
        align-content: start;
        gap: var(--sw-s-1);
      }
      .kind {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        align-items: center;
        column-gap: var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-3);
        border: thin solid transparent;
        border-radius: var(--sw-r-sm);
        background: none;
        color: var(--sw-text);
        font: inherit;
        text-align: start;
        cursor: pointer;
      }
      .kind b {
        font-weight: var(--sw-fw-semibold);
      }
      .kind small {
        grid-column: 2;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .kind .n {
        grid-column: 3;
        grid-row: 1 / 3;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .kind[aria-pressed='true'] {
        background: var(--sw-surface);
        border-color: var(--sw-border-strong);
      }
      .kind[disabled] {
        opacity: 0.55;
        cursor: default;
      }
      .kind:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
      }
      .ic {
        display: grid;
        place-items: center;
        flex: none;
        inline-size: 2rem;
        block-size: 2rem;
        border-radius: var(--sw-r-xs);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .kind .ic {
        grid-row: 1 / 3;
      }
      .ic.silent {
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
      }
      .ic.never,
      .ic.all {
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
      }
      @media (hover: hover) and (pointer: fine) {
        .kind:not([disabled]):hover {
          background: var(--sw-surface-2);
        }
        .row:hover {
          background: var(--sw-surface-2);
        }
      }
      .main {
        display: flex;
        flex-direction: column;
        min-block-size: 0;
        min-inline-size: 0;
        ${_t}
        overflow: hidden;
      }
      .bar {
        flex: none;
        display: flex;
        padding: var(--sw-s-3) var(--sw-s-4) 0;
      }
      .set {
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-2);
        padding: var(--sw-s-2) var(--sw-s-3);
        color: var(--sw-accent-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        text-decoration: none;
      }
      .set:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        border-radius: var(--sw-r-2xs);
      }
      .list {
        flex: 1 1 0;
        margin-block-start: var(--sw-s-2);
        min-block-size: 0;
        overflow: hidden;
      }
      .row {
        display: grid;
        grid-template-columns: auto minmax(0, 1.15fr) minmax(0, 1.35fr) minmax(0, 0.8fr) auto;
        align-items: center;
        gap: var(--sw-s-3);
        block-size: 3.5rem;
        box-sizing: border-box;
        padding-inline: var(--sw-s-4);
        border-block-end: thin solid var(--sw-border);
        color: var(--sw-text);
        text-decoration: none;
        line-height: 1.35;
      }
      .row:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.15rem;
      }
      .row .two {
        display: grid;
        min-inline-size: 0;
      }
      .row b {
        font-weight: var(--sw-fw-semibold);
      }
      .row small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .row .since {
        text-align: end;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .foot {
        flex: none;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-3);
        min-block-size: 3rem;
        padding-inline: var(--sw-s-4);
        border-block-start: thin solid var(--sw-border);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      :host([layout='mid']) {
        grid-template-columns: 15rem minmax(0, 1fr);
      }
      :host([layout='mid']) .kind .cut {
        white-space: normal;
        line-height: 1.3;
      }
      :host([layout='mid']) .row {
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1.9fr) auto;
      }
      :host([layout='phone']) {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto minmax(0, 1fr);
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .kinds {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      :host([layout='phone']) .kind {
        grid-template-columns: minmax(0, 1fr) auto;
        column-gap: var(--sw-s-1);
        min-block-size: 2.75rem;
        padding: var(--sw-s-1) var(--sw-s-2);
        border-color: var(--sw-border);
        background: var(--sw-surface);
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .kind[aria-pressed='true'] {
        border-color: var(--sw-accent);
        box-shadow: inset 0 0 0 0.06rem var(--sw-accent);
      }
      :host([layout='phone']) .kind .ic,
      :host([layout='phone']) .kind small {
        display: none;
      }
      :host([layout='phone']) .kind .n {
        grid-column: 2;
        grid-row: 1;
        font-size: var(--sw-fs-md);
      }
      :host([layout='phone']) .row {
        grid-template-columns: auto minmax(0, 1fr) auto;
        block-size: 4rem;
        padding-inline: var(--sw-s-3);
      }
    `];bt([y({attribute:!1})],at.prototype,"data",2);bt([y({type:Boolean})],at.prototype,"canManage",2);bt([y({attribute:!1})],at.prototype,"params",2);bt([y()],at.prototype,"layout",2);bt([L()],at.prototype,"page",2);bt([L()],at.prototype,"past",2);bt([L()],at.prototype,"failed",2);at=bt([it("mc-alerts")],at);var pa=Object.defineProperty,ma=Object.getOwnPropertyDescriptor,Ft=(t,e,s,n)=>{for(var a=n>1?void 0:n?ma(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&pa(e,s,a),a};function Ie(t){const e=Zt(t.t);if(t.v===null)return x("dayNone",{day:e});const s=t.who.length?x("without",{name:$e(t.who,3)}):"";return s?x("dayWithout",{day:e,v:ut(t.v),who:s}):x("dayAll",{day:e,v:ut(t.v)})}let gt=class extends pt{constructor(){super(...arguments),this.bars=[],this.label="",this.w=0,this.h=0,this.hot=-1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{this.w=Math.round(t?.contentRect.width??0),this.h=Math.round(t?.contentRect.height??0)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}onKey(t,e){const s=this.bars.length,n=e?1:-1,a={ArrowRight:n,ArrowLeft:-n,Home:-s,End:s}[t.key];a===void 0||!s||(t.preventDefault(),this.hot=Math.min(s-1,Math.max(0,(this.hot<0?s-1:this.hot)+a)))}render(){const{w:t,h:e,bars:s}=this;if(t<60||e<40||!s.length)return o`<div class="box"></div>`;const n=s.flatMap(O=>O.v??[]),a=es(Math.min(0,...n),Math.max(0,...n)||(n.some(O=>O<0)?0:1),Math.max(2,Math.min(4,Math.floor(e/48)))),r=Math.min(0,a[0]??0),i=Math.max(0,a.at(-1)??1),c=Math.min(2,Math.max(0,...a.map(O=>(String(O).split(".")[1]??"").length))),f=a.map(O=>K(O,c)),p=Bs(),d=Math.max(...f.map(O=>O.length))*6.4+10,[h,u]=[18,20],w=t-d-6,b=e-h-u,g=p?d:6,v=w/s.length,P=Math.min(v*.64,24),M=O=>h+(1-(O-r)/(i-r||1))*b,A=O=>g+Hs(O,v,w,0,p)+(v-P)/2,_=Math.max(1,Math.ceil(34/v)),j=s.length-1,rt=s.reduce((O,I,B)=>(I.v??-1/0)>(s[O]?.v??-1/0)?B:O,0),Y=O=>{const I=Math.floor((O-this.getBoundingClientRect().left-g)/v);return Math.min(j,Math.max(0,p?I:j-I))},Lt=s[this.hot],ot=A(this.hot)+P/2;return o`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${`${this.label}. ${Ie(s[j])}`} data-vm-bars @pointermove=${O=>this.hot=Y(O.clientX)} @pointerdown=${O=>this.hot=Y(O.clientX)}
        @pointerleave=${()=>this.hot=-1} @blur=${()=>this.hot=-1} @keydown=${O=>this.onKey(O,p)}>
        <defs><pattern id="part" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--sw-warning-soft)"></rect><rect width="2" height="5" fill="var(--sw-accent)"></rect></pattern></defs>
        ${a.map((O,I)=>R`<line class=${O===0?"zero":"grid"} x1=${g} x2=${g+w} y1=${M(O)} y2=${M(O)}></line><text x=${p?d-8:t-d+8} y=${M(O)+4} text-anchor=${p?"end":"start"}>${f[I]}</text>`)}
        ${s.map((O,I)=>{const B=O.v??0,Rt=O.v===null?0:Math.max(B?2:0,Math.abs(M(B)-M(0))),$=O.v!==null&&(I===j||I===rt)&&v>14;return R`<rect class="bar ${I===j?"last":""} ${I===this.hot?"hot":""} ${O.who.length?"part":""}" data-day=${Zt(O.t)} data-part=${O.who.length||m} x=${A(I)} y=${B<0?M(0):M(0)-Rt} width=${P} height=${Rt} rx="3"></rect>
            ${(j-I)%_===0?R`<text x=${A(I)+P/2} y=${e-5} text-anchor="middle">${Zt(O.t)}</text>`:m}
            ${$?R`<text class="val" x=${Math.min(t-14,Math.max(14,A(I)+P/2))} y=${B<0?M(0)+Rt+13:M(0)-Rt-5} text-anchor="middle">${K(B,Math.abs(B)<10?1:0)}</text>`:m}`})}
      </svg>
      ${Lt?o`<div class="tip" role="status" data-vm-tip style=${ot>t/2?`right:${Math.round(t-ot+14)}px`:`left:${Math.round(ot+14)}px`}>${Ie(Lt)}</div>`:m}</div>`}};gt.styles=[vt,nt`
      :host {
        display: block;
        position: relative;
        min-inline-size: 0;
        min-block-size: 0;
      }
      .box {
        position: absolute;
        inset: 0;
      }
      svg {
        display: block;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        touch-action: pan-y;
        direction: ltr;
      }
      svg:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.15rem;
        border-radius: var(--sw-r-2xs);
      }
      text {
        fill: var(--sw-text-3);
        font-family: inherit;
        font-size: var(--sw-fs-xs);
        font-variant-numeric: tabular-nums;
      }
      text.val {
        fill: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .grid {
        stroke: var(--sw-border);
        shape-rendering: crispEdges;
      }
      .zero {
        stroke: var(--sw-border-strong);
        shape-rendering: crispEdges;
      }
      .bar {
        fill: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
      }
      .bar.last,
      .bar.hot {
        fill: var(--sw-accent);
      }
      .bar.part {
        fill: url(#part);
      }
      .tip {
        position: absolute;
        inset-block-start: 0;
        z-index: 2;
        max-inline-size: 60%;
        padding: 0.45rem 0.65rem;
        border-radius: var(--sw-r-sm);
        background: var(--sw-toast-bg);
        color: var(--sw-toast-text);
        font-size: var(--sw-fs-sm);
        line-height: 1.4;
        pointer-events: none;
        box-shadow: var(--sw-shadow-2);
      }
    `];Ft([y({attribute:!1})],gt.prototype,"bars",2);Ft([y()],gt.prototype,"label",2);Ft([L()],gt.prototype,"w",2);Ft([L()],gt.prototype,"h",2);Ft([L()],gt.prototype,"hot",2);gt=Ft([it("vm-bars")],gt);var ua=Object.defineProperty,wa=Object.getOwnPropertyDescriptor,V=(t,e,s,n)=>{for(var a=n>1?void 0:n?wa(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&ua(e,s,a),a};const fa=["now","charts","use"],ga=12,va=[7,14,30];let U=class extends pt{constructor(){super(...arguments),this.meterId="",this.data=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.one=null,this.phase="loading",this.error="",this.page=1,this.days=14,this.use=null,this.useError="",this.asking=!1,this.asked="",this.rows=new Ht(this),this.past=new _e(this),this.box=new Et(this,".in"),this.poll=new De(this),this.virtualData=new oe(this)}connectedCallback(){super.connectedCallback(),this.poll.every("virtual-one",6e4,()=>Promise.all([this.read(),this.readUse()]).then(()=>{}),{when:()=>this.phase!=="gone"})}willUpdate(t){t.has("meterId")&&this.meterId&&(this.one=null,this.use=null,this.phase="loading",this.page=1,this.asked="",this.read(),this.readUse())}async read(){const t=this.meterId;try{const e=await ae().one(t);if(t!==this.meterId)return;this.one=e,this.phase="ok"}catch(e){if(t!==this.meterId)return;Xe(e)?this.phase="gone":this.one||(this.phase="error"),this.error=Xt(e)}}async readUse(){const{meterId:t,days:e}=this,[s=Q()]=Ae(e,Q());try{const n=await ae().history(t,{key:"energy",by:"day",from:new Date(s).toISOString(),to:new Date(Q()).toISOString()});if(t!==this.meterId||e!==this.days)return;this.use=n,this.useError=""}catch(n){t===this.meterId&&e===this.days&&!this.use&&(this.useError=Xt(n))}}get item(){return this.one??W.get(this.meterId)??null}get several(){return(this.data?.buildings?.buildings.length??0)>1}render(){const t=this.item;if(this.phase==="gone"||!t&&this.phase==="ok")return o`<sw-state-panel state="empty" icon="bolt" data-vm-gone heading=${x("missingPage")} actionLabel=${l("backAll")} @action=${()=>this.leave()}></sw-state-panel>`;if(!t)return this.phase==="error"?o`<sw-state-panel state="error" heading=${x("failed")} hint=${this.error} actionLabel=${x("retry")} @action=${()=>void this.read()}></sw-state-panel>`:o`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:e}=this,{items:s,at:n}=ns(this.params,e,fa),a=n?.parts??[];return o`${this.top(t)}${this.notes(t)}
      ${this.rows.bar({section:"infra.electricity.meter",label:l("parts"),items:s,at:n?.id??"",phone:e==="phone",pick:r=>z(this,{part:r===s[0]?.id?null:r})})}
      <div class="grid" data-n=${a.length}>${a.map((r,i)=>r==="now"?this.now(t,i===0):r==="charts"?this.load(t,i===0):this.daily(t,i===0))}</div>
      ${this.params.get("dlg")==="virtual"&&W.canManage?o`<vm-dialog edit=${t.id} .meters=${this.data&&!this.data.building?this.data.list:null} @saved=${()=>{z(this,{dlg:null}),this.read(),this.readUse()}} @removed=${()=>this.leave()} @close=${()=>z(this,{dlg:null})}></vm-dialog>`:m}`}leave(){this.back?window.location.hash=this.back:z(this,{meter:null,part:null,from:null,dlg:null},!0)}top(t){const e=W.of(this.data?.building??""),s=e.findIndex(r=>r.id===t.id),n=r=>e[(s+r+e.length)%e.length],a=this.layout==="phone";return o`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${l("backAll")} title=${l("backAll")} @click=${()=>this.leave()}></sw-button>
      <div class="who"><h2><span class="cut" title=${t.name} data-meter-name>${t.name}</span>${a?m:o`${ie()}${Me(t.now)}`}</h2>
        <p data-vm-made>${a?ie():m}<span class="cut">${[ze(t.place,this.several),a?"":bs(t,!0)].filter(Boolean).join(", ")}</span></p></div>
      <span class="push"></span>
      ${W.canManage?o`<sw-button icon="edit" ?iconOnly=${a} label=${x("edit")} data-vm-edit @click=${()=>z(this,{dlg:"virtual"},!0)}>${a?m:x("edit")}</sw-button>`:m}
      ${e.length>1?o`<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${x("prev")} title=${n(-1)?.name??""} @click=${()=>z(this,{meter:n(-1)?.id??t.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${x("next")} title=${n(1)?.name??""} @click=${()=>z(this,{meter:n(1)?.id??t.id})}></sw-button></div>`:m}
    </div>`}notes(t){const e=this.layout==="phone"?2:4,s=this.one?xs(this.one.overlaps):"",n=t.new_meters;return o`${zt(t.now)?o`<div class="note" role="status" data-vm-missing><sw-icon name="warning" size="16"></sw-icon><span>${ve(t.now,e)}.</span></div>`:m}
      ${s?o`<div class="note" role="status" data-vm-is-twice><sw-icon name="warning" size="16"></sw-icon><span>${s}</span></div>`:m}
      ${n.length&&W.canManage?o`<div class="note ask" role="status" data-vm-fits><sw-icon name="info" size="16"></sw-icon><span>${x(n.length===1?"fitsOne":"fitsMany",{n:n.length,who:$e(n.map(a=>a.name),e)})}</span>
        <div class="acts"><sw-button size="sm" variant="primary" data-vm-take-in ?disabled=${this.asking} @click=${()=>void this.answer(t,!0)}>${x("takeIn")}</sw-button><sw-button size="sm" data-vm-leave-out ?disabled=${this.asking} @click=${()=>void this.answer(t,!1)}>${x("leaveOut")}</sw-button></div></div>`:m}
      ${this.asked?o`<div class="note" role="alert"><sw-icon name="warning" size="16"></sw-icon><span>${this.asked}</span></div>`:m}`}async answer(t,e){const s=a=>t.new_meters.filter(r=>r.side===a).map(r=>r.meter_id),n=e?{revision:t.revision,add:[...t.add,...s("add")],subtract:[...t.subtract,...s("subtract")]}:{revision:t.revision,leave_out:t.new_meters.map(a=>a.meter_id)};this.asking=!0,this.asked="";try{this.one=await ae().change(t.id,n),this.readUse(),await W.again()}catch(a){this.asked=Xt(a),this.read()}finally{this.asking=!1}}now(t,e){const s=this.layout==="phone",n=new Map((this.data?.meters??[]).map(g=>[g.id,g])),a=this.one?ys(this.one.terms,g=>n.get(g)?.type??"",ga):[],r=t.subtract.length>0,i=(s?2.85:2.6)*Nt(),c=this.box.h?Math.floor(this.box.h/i):a.length+1,f=a.length+(r?1:0)<=c,p=f?Math.max(1,a.length):Math.max(1,c),d=Math.max(1,Math.ceil(a.length/p)),h=Math.min(this.page,d),u=Math.max(...a.map(g=>Math.abs(g.kw??0)),.001),w=q(t.now.value),b=(g,v,P)=>o`<div class="fig" data-fig=${P} title=${zt(v)?ve(v):m}><small class="cut">${g}</small><b><span class="num">${s&&v.value!==null&&Math.abs(v.value)>=1e5?K(v.value,0):ut(v.value)}</span><span class="u">${x("kwh")}</span></b>
      ${zt(v)?o`<small class="bad cut" data-vm-part>${ts(v)}</small>`:m}</div>`;return o`<section class=${e?"first":""} data-vm-now>
      <div class="figs"><div class="fig"><small>${x("now")}</small><b class="num hero ${t.now.value===null?"none":""} ${w.length>5?"long":""}" data-vm-load>${w}<span class="u">kW</span></b></div>${b(x("today"),t.today,"today")}${b(x("month"),t.month,"month")}</div>
      <h3>${x("counting")}<span class="push"></span><span class="u">kW</span></h3>
      <div class="in">${a.slice((h-1)*p,h*p).map(g=>this.line(g,u,[...n.values()].find(v=>v.type===g.type)?.typeName??""))}
        ${r&&f&&a.length?o`<div class="term sum"><span class="sign">=</span><span class="nm">${x("result")}</span><span></span><span class="num">${w}</span></div>`:m}</div>
      ${d>1?o`<sw-pager .page=${h} .pages=${d} @page-change=${g=>this.page=g.detail.page}></sw-pager>`:m}</section>`}line(t,e,s){const n=t.term,a=ks(t.side)>0,r=n?zs(n.name):Ms(t.type,s),i=n?.now_reason?_s({reason:n.now_reason,since:this.one?.now.missing.find(f=>f.meter_id===n.meter_id)?.since??null}):t.out&&!n?t.out===1?x("outOne"):x("outMany",{n:t.out}):"",c=o`<span class="sign" role="img" aria-label=${x(a?"added":"taken")}>${a?"+":"−"}</span>
      <span class="nm"><span class="cut" title=${r}>${r}</span>${t.count>1?o`<small>${t.count}</small>`:m}${n&&n.factor!=="1"?o`<small class="num" data-vm-factor>×${n.factor}</small>`:m}${i?o`<small class="bad cut" title=${i}>${i}</small>`:m}</span>
      <span class="share"><i class=${a?"":"minus"} style="inline-size:${(Math.abs(t.kw??0)/e*100).toFixed(1)}%"></i></span><span class="num ${t.kw===null?"mut":""}">${q(t.kw)}</span>`;return n&&n.state!=="removed"?o`<a class="term" data-vm-term=${n.meter_id} href=${D(n.meter_id)}>${c}</a>`:o`<div class="term" data-vm-term=${t.key}>${c}</div>`}load(t,e){const s=Dt.includes(this.params.get("range"))?this.params.get("range"):"day",n=this.past.for({meter_ids:[t.id],key:"power",slots:[],range:s}),a=n.series[0],r=i=>q(i);return o`<section class=${e?"first":""} data-vm-load-chart><div class="bar1"><h3>${x("load")}<span class="u">kW</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${l("range")} .value=${s} .options=${Dt.map(i=>({value:i,label:l(`r_${i}`)}))} @change=${i=>z(this,{range:i.detail.value})}></sw-segmented></div>
      ${n.phase!=="ok"?Yt(n):o`${a?.stats?o`<div class="stats"><span>${l("min")} <b class="num">${r(a.stats.min.v)}</b></span><span>${l("avg")} <b class="num">${r(a.stats.avg)}</b></span><span>${l("max")} <b class="num">${r(a.stats.max.v)}</b></span></div>`:m}
        <mc-chart marks zero label=${`${t.name}, ${x("load")}`} unit="kW" .digits=${1} .from=${n.from} .to=${n.to} .lines=${[{id:t.id,name:t.name,tone:1,points:a?.points??[],lacks:Qe(a?.lacks??[])}]}></mc-chart>${this.about(a?.whole??[],n.from)}`}</section>`}about(t,e){const s=this.one?.formula_changed_at?Date.parse(this.one.formula_changed_at):0,n=this.one?.formula_changed_by_name;return o`${t.length?o`<p class="say" data-vm-whole>${x(t.length===1?"wholeOne":"wholeMany",{who:$e(t,3)})}</p>`:m}
      ${s>e?o`<p class="say" data-vm-changed>${x(n?"changedBy":"changed",{t:Mt(s),who:n??""})}</p>`:m}`}daily(t,e){const{use:s,days:n}=this,a=Ae(n,Q()),r=s?.reason===null?Os(s,a):[],i=r.some(c=>c.who.length);return o`<section class=${e?"first":""} data-vm-use><div class="bar1"><h3>${x("daily")}<span class="u">${x("kwh")}</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${x("daysLabel")} .value=${String(n)} .options=${va.map(c=>({value:String(c),label:x("days",{n:c})}))} @change=${c=>{this.days=Number(c.detail.value),this.readUse()}}></sw-segmented></div>
      ${s?r.length?o`<div class="stats"><span>${x("total")} <b class="num">${ut(s.total)}</b></span>${i?o`<span class="bad">${this.lackOfDays(r)}</span>`:m}</div><vm-bars .bars=${r} label=${`${t.name}, ${x("daily")}`}></vm-bars>${this.about(Ke(s).whole,a[0]??0)}`:Yt({phase:"none",error:""}):Yt({phase:this.useError?"error":"loading",error:this.useError})}</section>`}lackOfDays(t){const e=t.filter(s=>s.who.length).length;return e===1?x("partDay"):x("partDays",{n:e})}};U.styles=[vt,Bt,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
        block-size: 100%;
      }
      .top {
        flex: none;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
        min-inline-size: 0;
      }
      .who {
        display: grid;
        gap: 0.15rem;
        min-inline-size: 0;
        line-height: 1.3;
      }
      h2 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        min-inline-size: 0;
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
      }
      .who p {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        margin: 0;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .push {
        margin-inline-start: auto;
      }
      .nav {
        display: flex;
        flex: none;
        gap: var(--sw-s-1);
      }
      .note {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-3);
        border-radius: var(--sw-r-sm);
        background: var(--sw-warning-soft);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-medium);
      }
      .note.ask {
        background: var(--sw-accent-soft);
        color: var(--sw-accent-text);
      }
      .note > span {
        flex: 1 1 0;
        min-inline-size: 12rem;
      }
      .acts {
        display: flex;
        flex: none;
        gap: var(--sw-s-2);
      }
      .note sw-icon {
        flex: none;
      }
      :host > sw-tabs {
        flex: none;
        align-self: flex-start;
      }
      :host([layout='phone']) > sw-tabs {
        align-self: stretch;
      }
      .grid {
        flex: 1 1 0;
        min-block-size: 0;
        display: grid;
        grid-template: minmax(0, 1.15fr) minmax(0, 1fr) / minmax(20rem, 0.62fr) minmax(0, 1fr);
        gap: var(--sw-s-3);
      }
      .grid[data-n='3'] .first {
        grid-row: 1 / -1;
      }
      .grid[data-n='2'] {
        grid-template: minmax(0, 1.1fr) minmax(0, 1fr) / minmax(0, 1fr);
      }
      .grid[data-n='1'] {
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
      }
      section {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-2);
        min-inline-size: 0;
        min-block-size: 0;
        overflow: hidden;
        padding: var(--sw-s-3) var(--sw-s-4);
        ${_t}
      }
      h3 {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        margin: 0;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-text-2);
        white-space: nowrap;
      }
      .figs {
        flex: none;
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) minmax(0, 1fr);
        align-items: end;
        gap: var(--sw-s-4);
        padding-block-end: var(--sw-s-3);
        border-block-end: thin solid var(--sw-border);
      }
      .fig {
        display: grid;
        gap: 0.1rem;
        min-inline-size: 0;
      }
      .fig small {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .fig b {
        font-size: var(--sw-fs-xl);
        font-weight: var(--sw-fw-semibold);
        line-height: 1.25;
      }
      .fig .hero {
        font-size: 2.6rem;
        letter-spacing: -0.03em;
        line-height: 1.1;
      }
      .fig .hero.long {
        font-size: 2rem;
      }
      .hero.none {
        color: var(--sw-text-3);
      }
      .fig small.bad {
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-xs);
      }
      .in {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .term {
        flex: none;
        box-sizing: border-box;
        block-size: 2.6rem;
        display: grid;
        grid-template-columns: 1.4rem minmax(0, 1fr) 4.4rem 4.6rem;
        align-items: center;
        gap: var(--sw-s-2);
        border-block-end: thin solid var(--sw-border);
        color: inherit;
        text-decoration: none;
        font-size: var(--sw-fs-md);
      }
      a.term:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.15rem;
        border-radius: var(--sw-r-xs);
      }
      @media (hover: hover) and (pointer: fine) {
        a.term:hover {
          background: var(--sw-hover-wash);
        }
      }
      .sign {
        display: grid;
        place-items: center;
        inline-size: 1.4rem;
        block-size: 1.4rem;
        border-radius: 50%;
        background: var(--sw-surface-3);
        color: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
        line-height: 1;
      }
      .nm {
        display: flex;
        align-items: baseline;
        gap: 0.5em;
        min-inline-size: 0;
      }
      .nm small {
        flex: 0 1 auto;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .nm small.bad {
        color: var(--sw-warning-text);
      }
      .share {
        block-size: 0.5rem;
        border-radius: var(--sw-r-pill);
        background: var(--sw-surface-3);
        overflow: hidden;
      }
      .share i {
        display: block;
        block-size: 100%;
        border-radius: inherit;
        background: var(--mc-1);
      }
      .share i.minus {
        background: var(--mc-soft);
      }
      .term .num {
        justify-self: end;
        font-weight: var(--sw-fw-semibold);
      }
      .term.sum {
        border: 0;
        font-weight: var(--sw-fw-semibold);
      }
      .bar1 {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .stats {
        flex: none;
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-1) var(--sw-s-4);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-2);
      }
      .stats b {
        color: var(--sw-text);
        font-weight: var(--sw-fw-semibold);
      }
      .say {
        flex: none;
        margin: 0;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      mc-chart,
      vm-bars {
        flex: 1 1 0;
      }
      sw-pager {
        flex: none;
        align-self: center;
      }
      :host([layout='phone']) {
        gap: var(--sw-s-2);
      }
      :host([layout='phone']) .top {
        flex-wrap: wrap;
      }
      :host([layout='phone']) .who {
        flex: 1 1 0;
      }
      /* a narrow heading: the whole name, on two rows when it needs them, and the word "virtual" under it */
      :host([layout='phone']) h2 .cut {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      :host([layout='phone']) .acts {
        flex-basis: 100%;
      }
      /* why it is not counted stands under the name: beside it both would be cut */
      :host([layout='phone']) .nm:has(.bad) {
        flex-wrap: wrap;
        gap: 0 0.5em;
        line-height: 1.25;
      }
      :host([layout='phone']) .nm .bad {
        flex-basis: 100%;
      }
      :host([layout='phone']) .figs {
        gap: var(--sw-s-3);
      }
      :host([layout='phone']) .fig .hero {
        font-size: 2.1rem;
      }
      :host([layout='phone']) .fig .hero.long {
        font-size: 1.6rem;
      }
      :host([layout='phone']) .fig b {
        font-size: var(--sw-fs-lg);
      }
      :host([layout='phone']) .term {
        block-size: 2.85rem;
        grid-template-columns: 1.4rem minmax(0, 1fr) 3.2rem 3.8rem;
      }
    `];V([y()],U.prototype,"meterId",2);V([y({attribute:!1})],U.prototype,"data",2);V([y({attribute:!1})],U.prototype,"params",2);V([y()],U.prototype,"layout",2);V([y()],U.prototype,"back",2);V([L()],U.prototype,"one",2);V([L()],U.prototype,"phase",2);V([L()],U.prototype,"error",2);V([L()],U.prototype,"page",2);V([L()],U.prototype,"days",2);V([L()],U.prototype,"use",2);V([L()],U.prototype,"useError",2);V([L()],U.prototype,"asking",2);V([L()],U.prototype,"asked",2);U=V([it("vm-page")],U);var $a=Object.defineProperty,ba=Object.getOwnPropertyDescriptor,Qt=(t,e,s,n)=>{for(var a=n>1?void 0:n?ba(e,s):e,r=t.length-1,i;r>=0;r--)(i=t[r])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&$a(e,s,a),a};const se="/infra/electricity/control";let Pt=class extends pt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.layout="wide",this.access=Be(),this.rows=new Ht(this),this.control=new Ds(this,!0),this.virtual=new oe(this),this.onGo=t=>{const e=new URLSearchParams(this.params);if(!e.has("meter")&&!["meter","page","bus"].some(s=>s in t.detail.patch))for(const s of["page","bus"])e.delete(s);for(const[s,n]of Object.entries(t.detail.patch))n===null||n===""?e.delete(s):e.set(s,n);t.detail.push?Wt(se,Object.fromEntries(e)):(ds(se,e),this.params=e)},this.onRemoved=t=>{t.composedPath()[0]===t.currentTarget&&Wt(se)}}connectedCallback(){super.connectedCallback(),this.stop=hs(t=>this.access=t),this.addEventListener("mc-go",this.onGo),this.ro=new ResizeObserver(([t])=>{const e=t?.contentRect.width??0,s=e<600?"phone":e<1080?"mid":"wide";this.dataset.layout=s,this.layout=s}),this.ro.observe(this)}disconnectedCallback(){this.stop?.(),this.removeEventListener("mc-go",this.onGo),this.ro?.disconnect(),super.disconnectedCallback()}go(t){this.dispatchEvent(new CustomEvent("mc-go",{detail:{patch:t,push:!1}}))}back(){const[t,e=""]=(this.params.get("from")??"").split(":");return t==="meters"?"#/infra/electricity/meters":e&&t==="account"?ft.account(e):e&&t==="customer"?ft.customer(e):null}updated(t){this.toggleAttribute("data-mc-ready",!!xt.data);const e=t.get("params");e&&e.get("meter")!==this.params.get("meter")&&this.follow(e.get("meter"))}async follow(t){const e=this.params.get("meter"),s=n=>{for(const a of n.querySelectorAll("*")){if(e?a.hasAttribute("data-meter-name"):a.localName==="a"&&a.tabIndex>=0&&new URLSearchParams((a.getAttribute("href")??"").split("?")[1]).get("meter")===t)return a;const r=a.shadowRoot&&s(a.shadowRoot);if(r)return r}return null};for(let n=0;n<40&&this.isConnected&&this.params.get("meter")===e&&ps();n+=1)await new Promise(requestAnimationFrame),He(s(this.renderRoot))}render(){const{params:t,layout:e}=this,{data:s,lines:n,phase:a,error:r}=xt;if(a==="off")return o`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${l("off")} hint=${l("offHint")} actionLabel=${l("toMeters")} @action=${()=>Wt("/infra/electricity/meters")}></sw-state-panel>`;if(!s)return a==="error"?o`<sw-state-panel state="error" heading=${l("failed")} hint=${r} @action=${()=>void xt.again()}></sw-state-panel>`:o`<sw-state-panel state="loading"></sw-state-panel>`;if(!s.list.length&&!xt.building)return o`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${l("noMeters")} hint=${l(this.access.manage?"noMetersHint":"noMetersAsk")} actionLabel=${l("toMeters")} @action=${()=>Wt("/infra/electricity/meters")}></sw-state-panel>`;const i=a==="error"||s.reason==="disconnected"?o`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${l(a==="error"?"stoodStill":"cutOff",{t:Mt(s.at)})}</p>`:m,c=t.get("meter");if(c&&F(c))return o`<div class="in">${i}<vm-page class="view" layout=${e} .meterId=${c} .data=${s} .params=${t} .back=${this.back()}></vm-page></div>`;if(c){const w=s.meters.find(g=>g.id===c)??null,b=["readings","manage"].includes(ea(t));return o`<div class="in" ?data-doc=${b}>${i}${w?o`<elec-meter-page class="view" layout=${e} .meterId=${w.id} ?canManage=${this.access.manage} .meter=${w} .data=${s} .lines=${n} .params=${t} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`:o`<sw-state-panel state="empty" icon="bolt" heading=${l("gone")} actionLabel=${Ue[0]?.label??""} @action=${()=>Wt(se)}></sw-state-panel>`}</div>`}const{items:f,at:p}=Qs(t),d=[...s.alerts.values()].flat().filter(w=>w.kind!=="never").length,h=e==="phone",u=(s.buildings?.buildings.length??0)>1?o`<sw-building-filter .filter=${s.buildings} value=${xt.building} @building-change=${w=>xt.choose(w.detail.value)}></sw-building-filter>`:m;return o`<div class="in">${i}${this.rows.bar({section:"infra.electricity.control",label:l("views"),at:p,phone:h,items:f.map(w=>w.id==="alerts"&&d&&(!h||this.rows.asMenu(f.length))?{...w,count:d}:w)})}${u}
      <div class="view">${this.view(p,s)}</div>${t.get("dlg")==="virtual"&&W.canManage?o`<vm-dialog .meters=${s.building?null:s.list} @saved=${w=>this.go({dlg:null,meter:w.detail.id})} @close=${()=>this.go({dlg:null})}></vm-dialog>`:m}</div>`}view(t,e){const{params:s,layout:n}=this,{lines:a}=xt,{manage:r}=this.access;return t==="diagram"?o`<mc-diagram layout=${n} .data=${e} .lines=${a} .params=${s} ?canManage=${r}></mc-diagram>`:t==="compare"?o`<mc-compare layout=${n} .data=${e} .params=${s}></mc-compare>`:t==="alerts"?o`<mc-alerts layout=${n} .data=${e} .params=${s} ?canManage=${r}></mc-alerts>`:o`<mc-overview layout=${n} .data=${e} .lines=${a} .params=${s} ?canManage=${r}></mc-overview>`}};Pt.styles=nt`
    :host {
      display: block;
      position: relative;
      min-block-size: 30rem;
    }
    .in {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .in[data-doc] {
      position: static;
    }
    .in > sw-tabs {
      flex: none;
      align-self: flex-start;
    }
    :host([data-layout='phone']) .in > sw-tabs {
      align-self: stretch;
    }
    .old {
      flex: none;
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0;
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    sw-building-filter {
      flex: none;
      align-self: flex-start;
    }
    .view {
      flex: 1 1 0;
      min-block-size: 0;
    }
    .in[data-doc] .view {
      flex: none;
    }
  `;Qt([y({attribute:!1})],Pt.prototype,"segments",2);Qt([y({attribute:!1})],Pt.prototype,"params",2);Qt([L()],Pt.prototype,"layout",2);Qt([L()],Pt.prototype,"access",2);Pt=Qt([it("elec-control-page")],Pt);export{Pt as ElecControlPage};
