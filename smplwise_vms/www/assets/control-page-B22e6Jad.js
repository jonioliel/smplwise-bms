import{n as ot,E as _,o as j,a as wt,b as r,A as w,hg as tn,as as I,q as ct,y4 as Qe,kp as en,y5 as sn,bw as ua,z as $e,y6 as ie,y7 as wa,y8 as an,gt as nn,eu as fa,b0 as on,b2 as rn,a$ as ln,b1 as cn,hf as ke,de as Hs,aj as me,dM as dn,ew as hn,y9 as pn}from"./index-BnthiMMC.js";import{h as lt}from"./routes-fa8v-CJE.js";import{F as ze,G as De,m as p,H as Nt,T as mn,V as Fe,p as Q,I as zs,v as O,J as ga,K as J,L as S,A as Xt,M as At,N as rt,O as se,P as It,d as W,Q as Rt,R as os,g as un,U as rs,W as Et,X as Vs,e as mt,r as Jt,Y as wn,Z as ls,_ as qe,z as Ms,i as Ue,S as va,h as Tt,$ as cs,a0 as fn,a1 as gn,n as pt,u as $a,a2 as vn,a3 as ba,k as Ne,a4 as xa,a5 as _s,a6 as ue,a7 as be,a8 as ya,a9 as we,aa as ka,ab as za,ac as Ma,ad as xe,ae as $n,af as ds,ag as Ks,ah as bn,ai as xn,aj as yn,ak as kn,al as zn,am as Mn,an as _n,ao as On}from"./settings-tree-C_J9fsja.js";import"./sw-place-tree-0wCPH_Wz.js";import"./sw-table-FeDS225e.js";import"./sw-pager-CmyogOii.js";import{f as Pn}from"./fit-rows-B4eckIyC.js";import{s as Sn,a as An,v as Ln}from"./electricity-totals-CpL48mRW.js";import{t as Rn}from"./meters-page-base-KbLDKkfb.js";import{e as En,d as jt}from"./format-DqcCWK5f.js";import{s as yt,m as qt,c as Yt,T as ce}from"./dialog-CUC2SCkZ.js";import{h as Ae,j as st,t as _a,k as Gs,l as Tn,i as it,o as Xs,p as Os,f as jn,s as Nn,r as F,n as U,A as fe,g as R,q as ts,u as es,v as In,P as zt,a as Mt,b as vt,w as gt,x as T,U as Kt,d as hs,R as oe,y as ps,z as Cn,B as Vt,e as Oa,C as Pa,D as Dn,T as qn}from"./model-LNuxDiit.js";import{t as Ys,a as Un,C as Bn,c as Ht}from"./store-DAFZCx9Z.js";import{n as Wn,c as ms}from"./electricity-control-CG62Hz4f.js";import{g as Fn,h as Hn}from"./zone-time-D_KP6FuQ.js";import"./sw-logo-art-PLtEZJxU.js";import"./electricity-billing-Bu9RI_JH.js";import"./elec-format-BjoCHTGE.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./every-page-BEFDLf7E.js";import"./customers-DU2X2Yg9.js";import"./load-state-ssunqIN9.js";import"./load-state-logic-BQY85pC8.js";import"./styles-CHPoqyJW.js";import"./meter-card-base-Cz9u3Uuk.js";import"./way-back-JZrGwnBJ.js";import"./bubble-chrome-BfsheCNE.js";import"./doors-CVAKuyjY.js";import"./customer-card-DVJ5wyve.js";import"./unit-name-CMLyq9eP.js";import"./electricity-readings-Cl9dD_Eh.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-DumZEuAS.js";import"./model-OlO_rswi.js";import"./customer-form-Dfktzy1b.js";import"./if-defined-DmSmXXUg.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-Dr7UH9Hw.js";import"./sw-edit-conflict-CGTR9NKQ.js";import"./confirm-dialog-B0gvD0cK.js";import"./sw-chip-choice-BByTJrqc.js";import"./sub-area-rows-vK1TrscT.js";import"./meter-readings-CjawrGz0.js";import"./seen-Ch_pIOp_.js";import"./saved-value-Bh_QIoqe.js";import"./long-lists-B3Me5_aQ.js";import"./page-fit-CrWcEbz1.js";import"./payments-words-D2NDQR8x.js";import"./unit-types-logic-7_cvQUSO.js";import"./tenants-DJ7p9FS9.js";import"./live-CHWCI2eL.js";import"./folded-places-DNGl0rNs.js";import"./toast-controller-BPX0Tkjm.js";import"./infra-pages-DVHs_zbf.js";var Vn=Object.defineProperty,Kn=Object.getOwnPropertyDescriptor,Z=(t,e,s,n)=>{for(var a=n>1?void 0:n?Kn(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Vn(e,s,a),a};const Zs=1728e5,ss=(t,e)=>(t.lacks??[]).find(s=>e>=s.from&&(e<s.to||e===s.to&&e===t.points.at(-1)?.t))?.label??"";let G=class extends wt{constructor(){super(...arguments),this.lines=[],this.refs=[],this.unit="",this.label="",this.digits=1,this.from=0,this.to=1,this.zero=!1,this.band=!1,this.marks=!1,this.small=!1,this.w=0,this.h=0,this.hot=-1,this.said=""}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{const e=Math.round(t?.contentRect.width??0),s=Math.round(t?.contentRect.height??0);(e!==this.w||s!==this.h)&&(this.w=e,this.h=s)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}get base(){return this.lines.reduce((t,e)=>e.points.length>t.length?e.points:t,[])}move(t,e,s){const n=this.base;if(!n.length)return;const a=this.from+(t-this.getBoundingClientRect().left-e)/s*(this.to-this.from);let o=0;n.forEach((i,c)=>{Math.abs(i.t-a)<Math.abs((n[o]?.t??0)-a)&&(o=c)}),this.hot=o}onKey(t){const e=this.base.length,s={ArrowLeft:-1,ArrowRight:1,Home:-e,End:e}[t.key];if(s===void 0||!e)return;t.preventDefault(),this.hot=Math.min(e-1,Math.max(0,(this.hot<0?e-1:this.hot)+s));const n=this.base[this.hot];this.said=`${this.when(n.t)}. ${this.lines.map(a=>`${this.lines.length>1?`${a.name}: `:""}${[this.valueAt(a,n.t),ss(a,n.t)].filter(Boolean).join(", ")}`).join(", ")}`}quiet(){this.hot=-1,this.said=""}when(t){return`${this.to-this.from>Zs?`${ze(t)} `:""}${De(t)}`}valueAt(t,e){const s=Ae(t.points,e)?.v;return s==null?p("noRead"):`${st(s,this.digits)} ${this.unit}`}render(){const{w:t,h:e}=this;if(t<60||e<40)return r`<div class="box"></div>`;const s=b=>st(b,this.digits),n=this.lines.flatMap(b=>b.points.filter(P=>P.v!==null).flatMap(P=>[P.v,...this.band&&P.lo!==void 0?[P.lo,P.hi]:[]])).concat(this.refs.map(b=>b.v));let a=n.length?Math.min(...n):0,o=n.length?Math.max(...n):1;this.zero&&(a=Math.min(0,a)),o-a<1e-6&&(o=a+(Math.abs(a)*.02||1));const i=_a(a,o,Math.max(2,Math.min(5,Math.floor(e/44))));a=Math.min(a,i[0]??a),o=Math.max(o,i.at(-1)??o);const c=Math.max(0,...i.map(b=>(String(b).split(".")[1]??"").length)),u=i.map(b=>st(b,Math.min(2,c))),l=this.lines.filter(b=>b.tone!=="soft").length>1,h=Math.max(...u.map(b=>b.length))*6.4+10,d=l&&t>420?Math.min(t*.2,Math.max(...this.lines.map(b=>b.name.length))*7+18):10,m=Math.max(4,Math.floor((d-18)/7)),f=this.marks?20:10,g=20,v=t-h-d,$=e-f-g,x=Math.max(1,Math.ceil(13/($/Math.max(1,i.length-1)))),k=b=>h+(b-this.from)/(this.to-this.from)*v,y=b=>f+(1-(b-a)/(o-a))*$,M=this.lines[0],A=M?Gs(this.band?M.points:M.points.map(({t:b,v:P})=>({t:b,v:P}))):null,C=b=>b.reduce((P,N)=>(N.v===null?P.push([]):P.at(-1).push(N),P),[[]]).filter(P=>P.length),D=(b,P)=>b.map((N,nt)=>`${nt?"L":"M"}${k(N.t).toFixed(1)} ${y(P(N)).toFixed(1)}`).join(""),B=(b,P)=>[...b].reverse().map(N=>`L${k(N.t).toFixed(1)} ${y(P(N)).toFixed(1)}`).join(""),q=this.lines.filter(b=>b.tone!=="soft"),L=this.gapsOf(this.base.map(b=>({t:b.t,v:q.some(P=>Ae(P.points,b.t)?.v!=null)?0:null}))),H=l&&d>20?this.endNames(y,f,f+$):[],V=this.hot>=0?this.base[this.hot]:void 0,kt=[this.label,...q.map(b=>{const P=Gs(b.points.map(({t:nt,v:Ft})=>({t:nt,v:Ft}))),N=P?p("chartSay",{min:`${s(P.min.v)} ${this.unit}`,max:`${s(P.max.v)} ${this.unit}`}):p("noReads");return q.length>1?`${b.name}: ${N}`:N})].join(". ");return r`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${kt} data-mc-chart
        @pointermove=${b=>this.move(b.clientX,h,v)} @pointerdown=${b=>this.move(b.clientX,h,v)}
        @pointerleave=${b=>b.pointerType!=="touch"&&this.quiet()} @blur=${()=>this.quiet()} @keydown=${b=>this.onKey(b)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${i.map((b,P)=>I`<line class="grid" x1=${h} x2=${h+v} y1=${y(b)} y2=${y(b)}></line>${P%x?w:I`<text x=${h-8} y=${y(b)+4} text-anchor="end">${u[P]}</text>`}`)}
        ${Tn(this.from,this.to,v).map(b=>I`<text x=${Math.min(h+v-14,Math.max(h+14,k(b)))} y=${e-4} text-anchor="middle">${this.to-this.from<=Zs?De(b):ze(b)}</text>`)}
        ${q.length===1?this.lackSpans(M,k,y,f,$):w}
        ${L.map(b=>I`<rect x=${k(b.from)} y=${f} width=${Math.max(2,k(b.to)-k(b.from))} height=${$} fill="url(#none)"></rect>${k(b.to)-k(b.from)>90?I`<text class="name halo" x=${(k(b.from)+k(b.to))/2} y=${f+$/2} text-anchor="middle">${p("noReads")}</text>`:w}`)}
        ${[...this.lines].reverse().map(b=>I`<g class=${b.tone==="soft"?"soft":`t${b.tone}`}>
          ${C(b.points).map(P=>I`${this.band&&b.tone!=="soft"&&P[0]?.lo!==void 0?I`<path class="wash" d=${`${D(P,N=>N.hi??N.v)}${B(P,N=>N.lo??N.v)}Z`}></path>`:w}
            ${this.small&&b===M?I`<path class="wash" d=${`${D(P,N=>N.v)}L${k(P.at(-1)?.t??0)} ${y(a)}L${k(P[0]?.t??0)} ${y(a)}Z`}></path>`:w}
            ${P.length>1?I`<path class="line" d=${D(P,N=>N.v)}></path>`:I`<circle class="dot" r="3" cx=${k(P[0]?.t??0)} cy=${y(P[0]?.v)}></circle>`}
            ${q.length>1?(b.lacks??[]).map(N=>(nt=>nt.length>1?I`<path class="line part" data-mc-part d=${D(nt,Ft=>Ft.v)}></path>`:w)(P.filter(nt=>nt.t>=N.from&&nt.t<=N.to))):w}`)}
          ${b.tone!=="soft"?C(b.points).slice(-1).map(P=>I`<circle class="dot" r="4.5" cx=${k(P.at(-1)?.t??0)} cy=${y(P.at(-1)?.v)}></circle>`):w}</g>`)}
        ${this.refs.map(b=>I`<line class="ref" x1=${h} x2=${h+v} y1=${y(b.v)} y2=${y(b.v)}></line><text class="mark halo" x=${h+6} y=${y(b.v)-5}>${b.label}</text>`)}
        ${this.marks&&A&&A.max.v-A.min.v>1e-6?I`<g class="t1">${this.mark(k(A.max.t),y(A.max.v),p("maxAt",{v:s(A.max.v)}),-9,h,v)}${this.mark(k(A.min.t),y(A.min.v),p("minAt",{v:s(A.min.v)}),y(A.min.v)+18>f+$?-9:16,h,v)}</g>`:w}
        ${H.map(b=>I`<g class="t${b.tone}">${Math.abs(b.y-b.at)>3?I`<path class="cross" d=${`M${h+v+6} ${b.at}L${h+v+13} ${b.y}`}></path>`:w}<text class="name" x=${h+v+15} y=${b.y+4}>${b.name.length>m?`${b.name.slice(0,m-1)}…`:b.name}</text></g>`)}
        ${V?I`<line class="cross" x1=${k(V.t)} x2=${k(V.t)} y1=${f} y2=${f+$}></line>${this.lines.map(b=>{const P=Ae(b.points,V.t);return P?.v==null?w:I`<g class=${b.tone==="soft"?"soft":`t${b.tone}`}><circle class="dot" r="4.5" cx=${k(P.t)} cy=${y(P.v)}></circle></g>`})}`:w}
      </svg>
      ${V?this.tip(V,k(V.t),t,s):w}<span style=${tn} role="status">${this.said}</span>
    </div>`}mark(t,e,s,n,a,o){const i=s.length*3.4;return I`<circle class="dot" r="4" cx=${t} cy=${e}></circle><text class="mark halo" x=${Math.min(a+o-i,Math.max(a+i,t))} y=${e+n} text-anchor="middle">${s}</text>`}lackSpans(t,e,s,n,a){return(t?.lacks??[]).map(o=>{const i=e(Math.max(o.from,this.from)),c=e(Math.min(o.to,this.to)),u=o.label.length*3.5+34,l=(t?.points??[]).flatMap(m=>m.v!==null&&Math.abs(e(m.t)-(i+c)/2)<u?[s(m.v)]:[]),h=Math.min(n+a,...l)-n,d=n+a-Math.max(n,...l);return I`<rect class="lack" data-mc-lack x=${i} y=${n} width=${Math.max(2,c-i)} height=${a}><title>${o.label}</title></rect>${c-i>o.label.length*7+8?I`<text class="lack halo" x=${(i+c)/2} y=${h>40||h>=d?n+14:n+a-8} text-anchor="middle">${o.label}</text>`:w}`})}gapsOf(t){const e=[];return t.forEach((s,n)=>{if(s.v!==null)return;const a=n?t[n-1].t:s.t,o=t[n+1]?.t??this.to,i=e.at(-1);i&&i.to>a?i.to=o:e.push({from:a,to:o})}),e}endNames(t,e,s){const a=this.lines.filter(i=>i.tone!=="soft").map(i=>{const c=[...i.points].reverse().find(u=>u.v!==null)?.v;return{name:i.name,tone:i.tone,at:c==null?s:t(c),y:c==null?s:t(c)}}).sort((i,c)=>i.y-c.y);return a.forEach((i,c)=>{const u=a[c-1];i.y=Math.max(i.y,u?u.y+16:e)}),(a.at(-1)?.y??0)-s>0&&[...a].reverse().forEach((i,c,u)=>{const l=u[c-1];i.y=Math.min(i.y,l?l.y-16:s)}),a}tip(t,e,s,n){const a=e>s/2?`right:${Math.round(s-e+12)}px`:`left:${Math.round(e+12)}px`;return r`<div class="tip" aria-hidden="true" style=${a} data-mc-tip>
      <b>${this.when(t.t)}</b>
      ${this.lines.map(o=>{const i=Ae(o.points,t.t);return r`<i class=${o.tone==="soft"?"soft":`t${o.tone}`}></i><span>${o.name}</span><strong>${this.valueAt(o,t.t)}</strong>
          ${this.band&&this.lines.length===1&&i?.lo!==void 0&&i.hi!==void 0&&i.hi-i.lo>1e-6?r`<small>${p("between",{a:n(i.lo),b:n(i.hi)})}</small>`:w}
          ${ss(o,t.t)?r`<small>${ss(o,t.t)}</small>`:w}`})}
    </div>`}};G.styles=[yt,ot`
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
    `];Z([_({attribute:!1})],G.prototype,"lines",2);Z([_({attribute:!1})],G.prototype,"refs",2);Z([_()],G.prototype,"unit",2);Z([_()],G.prototype,"label",2);Z([_({type:Number})],G.prototype,"digits",2);Z([_({type:Number})],G.prototype,"from",2);Z([_({type:Number})],G.prototype,"to",2);Z([_({type:Boolean})],G.prototype,"zero",2);Z([_({type:Boolean})],G.prototype,"band",2);Z([_({type:Boolean})],G.prototype,"marks",2);Z([_({type:Boolean,reflect:!0})],G.prototype,"small",2);Z([j()],G.prototype,"w",2);Z([j()],G.prototype,"h",2);Z([j()],G.prototype,"hot",2);Z([j()],G.prototype,"said",2);G=Z([ct("mc-chart")],G);const Gn=864e5;function ae(t,e,s=!1){const n=(t?.items??[]).filter(i=>e.includes(i.meter_id)),a=Math.floor((n[0]?.values.length??0)/2);if(!t||!a)return[];const o=s?0:a;return Array.from({length:a},(i,c)=>{const u=n.flatMap(l=>l.values[o+c]??[]);return{t:(t.start+(o+c)*t.step_seconds)*1e3+(s?Gn:0),v:u.length?u.reduce((l,h)=>l+h,0):null}})}const Sa=t=>t.reduce((e,s)=>s.v!==null&&(!e||s.v>e.v)?{t:s.t,v:s.v}:e,null);var Xn=Object.defineProperty,Yn=Object.getOwnPropertyDescriptor,dt=(t,e,s,n)=>{for(var a=n>1?void 0:n?Yn(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Xn(e,s,a),a};const et="_virtual",Js="font-variant-numeric:tabular-nums",Qs=t=>t.more?p("contd"):t.count===1?p("metersOne"):p("metersN",{n:t.count}),ta=()=>r`<span style="color:var(--sw-text-3)" title=${O("onlyLoad")} role="img" aria-label=${O("onlyLoad")}>–</span>`;let at=class extends wt{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.page=1,this.rowsFit=0,this.least=4,this.cutBy="",this.headH=37,this.give=0,this.gave="",this.box=new Nt(this,".list"),this.side=new Nt(this,".main"),this.treePage=0,this.rows=new ce(this),this.totals=new mn(this,()=>this.data&&this.where!=="all"?{building:this.data.building||null,area:this.where}:null),this.virtualData=new Fe(this,!0),this.virtual=[]}get meters(){return this.data?.meters??[]}get source(){return this.data?.list??[]}get alerts(){return this.data?.alerts??new Map}get live(){return this.meters.some(it)}get q(){const t=this.params,e=(s,n)=>n.includes(t.get(s))?t.get(s):n[0];return{place:t.get("place")??"all",values:t.has("values")||this.live?e("values",Vs):"energy",by:e("by",["floor","type","board"]),only:t.get("only")??"",text:t.get("q")??"",dense:t.get("dense")==="1"}}willUpdate(t){if(this.virtual=this.virtuals(),t.get("data")&&this.totals.again(),t.has("params")){const a=Number(this.params.get("page"));this.page=a>0?a:1}const e=`${this.box.w} ${document.documentElement.lang} ${this.params}`,s=new URLSearchParams(this.params);s.delete("page");const n=`${this.box.w} ${document.documentElement.lang} ${s}`;n!==this.cutBy&&(this.cutBy=n,this.rowsCap=void 0,this.rowsFit=0,this.least=4),e!==this.gave&&(this.gave=e,this.give=0)}get where(){return this.q.place===et?"all":this.q.place}get several(){return(this.data?.buildings?.buildings.length??0)>1}virtuals(){const{place:t,text:e,values:s,only:n}=this.q;if(n||s!=="power"&&s!=="energy")return[];const a=i=>t==="all"||t===et||t===`floor:${i.place?.floor_id??""}`;return Q.of(this.data?.building??"").map(i=>({v:i,where:zs(i.place,this.several)})).filter(({v:i,where:c})=>a(i)&&(!e.trim()||Xs([i.name,c,O("virtual")],e))).map(({v:i,where:c})=>ga(i,c))}virtualOf(t){return J(t.id)?Q.get(t.id):void 0}sumOf(t){return this.q.values==="energy"?t.today:t.now}addVirtual(){if(!Q.canManage)return w;const t=this.layout==="phone"?w:"float:inline-end;display:inline-flex;align-items:center;gap:0.3em;min-block-size:1.5rem;margin-block:-0.15rem;padding:0 0.4rem;border:0;background:none;color:var(--sw-accent-text);font:inherit;font-weight:600;cursor:pointer";return r`<button type="button" class="new" data-virtual-new style=${t} aria-label=${O("makeNew")} title=${O("makeNew")} @click=${()=>S(this,{dlg:"virtual"},!0)}><sw-icon name="plus" size="14"></sw-icon>${O("addShort")}</button>`}st(t){const e=this.virtualOf(t);return e?Xt(this.sumOf(e))?"alert":"ok":Os(t,this.alerts.get(t.id)??[])}inPlace(t,e){if(e==="all")return!0;if(e===et)return!1;const[s,n]=e.replace(/^floor:/,"").split("|");return t.floor===s&&(n===void 0||t.type===n)}is(t,e){return e==="alert"?(this.alerts.get(t.id)??[]).some(s=>s.kind!=="silent"&&s.kind!=="never"):e==="never"?this.st(t)==="never":t.status===e}filtered(){const{place:t,only:e,text:s}=this.q,n=new Map(this.meters.map(a=>[a.id,a.name]));return this.meters.filter(a=>this.inPlace(a,t)&&(!e||this.is(a,e))&&(!s.trim()||Xs([a.name,a.customer,a.floorName,a.spot,a.typeName,a.parent?n.get(a.parent)??"":""],s)))}render(){const t=[...this.virtual,...this.filtered()];return r`${this.layout==="wide"?this.tree():w}
      <div class="main">${this.band()}${this.tools(t)}
        <div class="card" ?data-plain=${this.q.dense&&this.layout!=="phone"}><div class="list">${this.box.h?t.length?this.list(t):this.q.place===et&&!this.q.text.trim()&&(this.q.values==="phases"||this.q.values==="quality")?r`<sw-state-panel state="empty" icon="bolt" data-mc-only-load heading=${O(this.q.values==="phases"?"noPhases":"noQuality")} hint=${O("onlyLoad")} actionLabel=${O("showLoad")} @action=${()=>S(this,{values:null})}></sw-state-panel>`:r`<sw-state-panel state="empty" icon="search" heading=${p("noMatch")} actionLabel=${p("clearFilters")} @action=${()=>S(this,{place:null,only:null,q:null})}></sw-state-panel>`:w}</div>
        ${this.foot(t)}</div></div>`}tree(){const t=this.places(),e=Math.floor((this.side.h-5.5*At())/(2.25*At()+2)),s=!this.side.h||t.length<=e?t.length:Math.max(3,e-2),n=Math.max(1,Math.ceil((t.length-1)/s)),a=t.findIndex(i=>i.id===(this.q.place==="all"?this.openFloor():this.q.place)),o=Math.min(n,this.treePage||Math.floor(Math.max(0,a-1)/s)+1);return r`<div class="tree"><sw-place-tree .rows=${[...t.slice(0,1),...t.slice(1+(o-1)*s,1+o*s)]} .selected=${this.q.place} heading=${p("places")} foldLabel=${p("fold")} unfoldLabel=${p("unfold")}
        @place-select=${i=>this.choose(i.detail)}
        @place-toggle=${i=>{this.treePage=o,S(this,{open:this.openFloor()===i.detail?"-":i.detail})}}></sw-place-tree>
      ${n>1?r`<sw-pager .page=${o} .pages=${n} @page-change=${i=>this.treePage=i.detail.page}></sw-pager>`:w}</div>`}choose(t){S(this,{place:t==="all"?null:t,page:null,...t===et?{only:null}:{}})}openFloor(){return this.params.get("open")??this.q.place.split("|")[0]??""}places(){const t=this.openFloor(),e=a=>a.some(o=>["silent","alert"].includes(this.st(o)))?"warn":"ok",s=[{id:"all",kind:"all",name:p("allPlaces"),depth:0,count:this.meters.length,dot:null}],n=Q.of(this.data?.building??"");n.length&&s.push({id:et,kind:"area",name:O("group"),depth:0,count:n.length,dot:n.some(a=>Xt(a.now))?"warn":"ok"});for(const a of Qe([...this.source])){const o=`floor:${a.floor_id}`,i=this.meters.filter(c=>this.inPlace(c,o));if(s.push({id:o,kind:"floor",name:a.name,depth:0,count:a.count,dot:e(i),open:t===o}),t===o)for(const c of Ys(i)){const u=i.filter(l=>l.type===c);s.push({id:`${o}|${c}`,kind:"area",name:u[0]?.typeName??"",depth:1,count:u.length,dot:e(u)})}}return s}scope(){const t=this.where,e=this.meters.filter(M=>this.inPlace(M,t)),s=new Set(e.map(M=>M.id)),n=this.source.filter(M=>s.has(M.id)),a=jn(this.meters),o=en(n,a),i=new Set(o?.map(M=>M.id)),c=e.filter(M=>i.has(M.id)),u=(M,A)=>{const C=M.map(A).filter(D=>D!==null);return C.length?C.reduce((D,B)=>D+B,0):null},l=this.data?.summary,h=t==="all"&&!!l,d=t==="all"?this.data?.totals??null:this.totals.page,m=d?Sn(d,d.today):null,f=h?l.power_reason==="several_mains":!o,g=sn(n),v=M=>{const A=c.find(C=>C.id===M.parent);return!!A&&it(A)},$=f?[]:h?e.filter(M=>l.meter_ids.includes(M.id)):c.filter(M=>!v(M)),x=ae(this.lines,$.map(M=>M.id)),k=$.length===1?$[0]:void 0,y=k&&Nn(F(k,"power"))?F(k,"power"):null;return{mains:f,byMain:$.some(M=>d?.main_ids.includes(M.id)&&U(M,"power")!==null),computed:h?l.source==="meters":$.length>1,list:e,counts:g,load:f?null:h?l.power_kw:u($,M=>U(M,"power")),last:y,said:d,use:m,today:m?.value??null,before:m?.virtual?null:d?.yesterday.total??null,several:d?.reason==="several_mains",silent:f?0:h?l.missing:$.filter(M=>M.status!=="paused"&&U(M,"power")===null).length,measured:$.some(it),line:x,prev:ae(this.lines,$.map(M=>M.id),!0),peak:f?null:h&&l.peak_kw!==null&&l.peak_at?{v:l.peak_kw,t:Date.parse(l.peak_at)}:Sa(x)}}band(){const t=this.scope(),e=fe.map(v=>({k:v,n:t.list.filter($=>(this.alerts.get($.id)??[]).some(x=>x.kind===v)).length})).filter(v=>v.n),s=this.layout==="phone",n=t.use?.below??"",a=t.use?An(t.use):"",o=t.use?.virtual?`${t.use.virtual.name} · ${t.use.virtual.text}`:"",i=t.before?Math.round(((t.today??0)-t.before)/t.before*100):null,c=Math.max(t.today??0,t.before??0,.001),u=r`<span class="big ${s?"":"mid"}"><span class="num">${t.counts.reporting}</span><span class="u">${s?`/ ${t.counts.total}`:p("outOf",{n:t.counts.total})}</span></span>`,l=this.q.dense&&!s,h=t.load!==null&&t.said&&!t.byMain?Ln(t.said,R(t.load)):null,d=h?null:t.load??t.last?.last??null,m=t.mains?"":t.measured?t.load===null&&t.last?rt({...t.last,last:null},"power"):t.silent?se(t.silent):t.peak?p("peakAt",{v:R(t.peak.v),time:De(t.peak.t)}):"":p("noPower"),f=pt(),g=this.meters.length<=240;return r`<section class="band" ?data-tight=${this.layout==="mid"&&this.narrow} ?data-slim=${l} aria-label=${p("summary")} data-mc-band>
      <div class="cell load"><div><span class="lbl">${p("loadNow")}${t.computed&&d!==null?It(s):w}</span>
          <span class="num big ${t.load===null&&d!==null?"mut":""}">${d===null?"–":R(d)}<span class="u">kW</span></span>
          ${s?w:h?r`<span class="sub virtual" data-virtual-load title=${m}>${h.text}</span>`:r`<span class="sub">${m}</span>`}</div>
        ${s?w:t.line.some(v=>v.v!==null)?r`<mc-chart small zero label=${p("load24")} unit="kW" digits="1" .from=${f-864e5} .to=${f}
          .lines=${[{id:"now",name:p("today"),tone:1,points:t.line},{id:"prev",name:p("yesterday"),tone:"soft",points:t.prev}]}></mc-chart>`:r`<span class="sub none">${t.measured&&this.lines?p("noHistory"):""}</span>`}</div>
      <div class="cell"><span class="lbl">${p("useToday")}</span>
        <span class="big ${s?"":"mid"}"><span class="num" data-mc-today>${t.today===null?"–":En(t.today)}</span><span class="u">${p("kwh")}</span></span>
        ${t.said&&t.today===null&&!n?r`<span class="sub">${p("noToday")}</span>`:w}${!s&&n?r`<span class="sub beside" data-below title=${a}>${n}</span>${o?r`<span class="sub virtual" data-virtual>${o}</span>`:w}`:w}
        ${s||i===null?w:r`<div class="pair"><i style="inline-size:${(t.today??0)/c*100}%"></i><i class="prev" style="inline-size:${(t.before??0)/c*100}%"></i>${l?w:r`<span>${i?p(i>0?"moreThan":"lessThan",{n:Math.abs(i)}):p("sameAs")}</span>`}</div>`}</div>
      ${s?r`<div class="cell"><span class="lbl">${p("answering")}</span>${u}</div>`:r`<div class="cell"><span class="lbl">${p("answering")}</span>${u}
          ${l||!g?r`<span class="sub">${this.updatedAt()}</span>`:r`<div class="wall" role="group" aria-label=${p("wall")} style=${this.meters.length>108?"grid-template-columns:repeat(30,minmax(0,1fr))":w}>${this.meters.map(v=>r`<a href=${W(v.id)} data-s=${this.st(v)} ?data-off=${!this.inPlace(v,this.where)} title=${`${v.name}: ${Rt(v,this.alerts.get(v.id)??[])}`} aria-label=${`${v.name}: ${Rt(v,this.alerts.get(v.id)??[])}`} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${p("alerts")}</span>
          ${e.length?r`<ul class="kinds">${e.map(({k:v,n:$})=>r`<li><a class=${v} href=${un({view:"alerts",kind:v})}><sw-icon name=${os[v]} size="15"></sw-icon><span class="cut" title=${rs(v)}>${rs(v)}</span><b>${$}</b></a></li>`)}</ul>`:r`<span class="sub">${p("noAlerts")}</span>`}</div>`}
      ${s&&n&&!(t.several&&t.said?.today.of==="units"&&!o)?r`<p class="mains beside" data-below title=${a}><span>${p("useToday")}: ${n}${o?r`<br /><span data-virtual>${o}</span>`:w}${h?o?r`<span data-virtual-load>, ${p("nowIs",{v:h.kw})}</span>`:r`<br /><span data-virtual-load>${p("loadNow")}: ${h.text}</span>`:w}</span></p>`:w}
      ${t.mains||t.several?r`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${p(t.said?.unplaced_dash&&t.today===null?"severalMainsDash":"severalMains")}${this.canManage?r` <a class="linkbtn" href=${lt.settings("meter-tree")}>${p("arrange")}</a>`:w}</span></p>`:w}
    </section>`}updatedAt(){return this.data?p("updated",{t:Et(this.data.at)}):""}tools(t){const{values:e,by:s,only:n,text:a,dense:o,place:i}=this.q,c=this.layout==="phone",u=l=>this.meters.filter(h=>this.inPlace(h,i)&&this.is(h,l)).length;return r`<div class="tools">
      <sw-field type="search" .value=${a} placeholder=${p(this.layout==="wide"?"search":"searchShort")} @input=${l=>S(this,{q:l.target.value||null,page:null})}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${c} label=${p("values")} .value=${e} .options=${Vs.map(l=>({value:l,label:p(`g_${l}`)}))}
        @change=${l=>S(this,{values:l.detail.value})}></sw-segmented>
      <div class="menus">${this.layout==="wide"?w:this.rows.menu({icon:"pin",label:p("places"),value:i,items:this.placeItems(),pick:l=>this.choose(l)})}
      ${c||i===et?w:this.rows.menu({icon:"layers",label:p("groupBy"),value:s,items:["floor","type","board"].map(l=>({id:l,label:p(`by_${l}`)})),pick:l=>S(this,{by:l,page:null})})}
      ${c||i===et?w:this.rows.menu({icon:"filter",label:p("stateFilter"),value:n||"any",pick:l=>S(this,{only:l==="any"?null:l,page:null}),items:[{id:"any",label:p("anyState")},...["reporting","stale","paused"].map(l=>({id:l,label:mt[l],count:u(l)})),...["alert","never"].map(l=>({id:l,label:p(`st_${l}`),count:u(l)}))]})}
      ${c?w:r`<sw-segmented class="push" size="sm" labels="none" label=${p("look")} .value=${o?"tiles":"list"} .options=${[{value:"list",label:p("asList"),icon:r`<sw-icon name="list" size="16"></sw-icon>`},{value:"tiles",label:p("asTiles"),icon:r`<sw-icon name="grid" size="16"></sw-icon>`}]}
        @change=${l=>S(this,{dense:l.detail.value==="tiles"?"1":null,page:null})}></sw-segmented>`}</div>
      <span class="sr" role="status">${p("found",{n:t.length})}</span></div>`}placeItems(){const t=Q.of(this.data?.building??"").length;return[{id:"all",label:p("allPlaces"),count:this.meters.length},...t?[{id:et,label:O("group"),count:t}]:[],...Qe([...this.source]).map(e=>({id:`floor:${e.floor_id}`,label:e.name,count:e.count}))]}groups(t){const e=t.filter(s=>J(s.id));return[...e.length?[{id:et,label:O("group"),meters:e}]:[],...this.meterGroups(t.filter(s=>!J(s.id)))]}meterGroups(t){const{by:e}=this.q;if(e==="type")return ts(t,n=>n.type,n=>t.find(a=>a.type===n)?.typeName??"",Ys(t));if(e==="board")return ts(t,n=>n.parent??(this.meters.some(a=>a.parent===n.id)?n.id:""),n=>n?this.meters.find(a=>a.id===n)?.name??"":p("notPlaced"),this.boards());const s=Qe([...this.source]);return ts(t,n=>n.floor,n=>s.find(a=>a.floor_id===n)?.name??"",s.map(n=>n.floor_id))}boards(){const t=e=>this.meters.filter(s=>s.parent===e&&this.meters.some(n=>n.parent===s.id)).flatMap(s=>[s.id,...t(s.id)]);return t(null)}list(t){return this.layout==="phone"?this.phoneRows(t):this.q.dense?this.tiles(t):this.table(t)}pages(t){if(!this.box.h)return 1;if(this.layout==="phone")return this.phonePages(t).length;if(this.q.dense){const e=t.length+this.groups(t).length;return Math.ceil(e/this.grid(e).per)}return es(this.groups(t),this.per()).length}per(){return Math.max(this.least,this.rowsFit||Math.floor((this.box.h-this.headH-2)/37))}grid(t){return In(t,this.box.w,this.box.h,this.layout==="mid"?74:this.virtual.length?78:82,45,62)}when(t){return Jt(t,this.q.values==="power"?t.powerReadAt:t.detailReadAt)}get narrow(){return this.box.w>0&&this.box.w<840}get tight(){return this.narrow||this.give>1}columns(){const{values:t}=this.q,e=this.layout==="wide",{tight:s,give:n}=this,a=(d,m,f)=>r`<span role="img" aria-label=${d} title=${d} style="display:inline-flex;color:var(${f})"><sw-icon name=${m} size="14"></sw-icon></span>`,o=d=>d.m,i=wn(Q.lines),c=e?"17rem":s?`${10-Math.max(0,n-3)}rem`:t==="energy"?"10.5rem":"12rem",u=(d,m="",f="")=>({key:`${d}${m}`,label:f||`${p(`s_${d}`)}${Kt[d]?`, ${$a(d)}`:""}`,kind:"num",render:g=>d!=="power"&&J(o(g).id)?ta():Tt(F(o(g),d,m),d)}),l=(d,m,f,g,v)=>({key:d,label:m,kind:"num",render:$=>{const x=f(o($));return x===null&&J(o($).id)?ta():x===null?r`<span style="color:var(--sw-text-3)" title=${rt(F(o($),v),v)} role="img" aria-label=${rt(F(o($),v),v)}>–</span>`:r`<span style="direction:ltr;unicode-bidi:isolate;${Js}${x===0?";color:var(--sw-text-3);font-weight:400":""}">${g(x)}</span>`}}),h=t==="power"?[u("power"),u("reactive_power"),u("apparent_power"),...s?[]:[{key:"spark",label:p("last24"),width:"7rem",render:d=>J(o(d).id)?ls(ae(i,[o(d).id])):it(o(d))?ls(ae(this.lines,[o(d).id])):w}]]:t==="phases"?[...zt.map(d=>u("voltage",d,`L${d} V`)),...zt.map(d=>u("current",d,`L${d} A`))]:t==="energy"?[...this.q.place===et?[]:[l("reading",`${p("counterNow")}, ${p("kwh")}`,d=>d.reading,jt,"energy_import")],l("today",`${p("today")}, ${p("kwh")}`,d=>d.today,jt,"energy_import"),l("month",`${p("month")}, ${p("kwh")}`,d=>d.month,jt,"energy_import")]:[{key:"pf",label:p("v_power_factor"),kind:"num",render:d=>this.pf(o(d))},...s?[]:[u("frequency")],l("sv",p("spreadV"),d=>hs(d,"voltage"),d=>`${st(d,1)}%`,"voltage"),l("sa",p("spreadA"),d=>U(d,"power")?hs(d,"current"):null,d=>`${st(d,0)}%`,"current")];return[{key:"name",label:p("meter"),card:"title",cellTitle:d=>[o(d).name,o(d).customer].filter(Boolean).join(", "),render:d=>J(o(d).id)?r`<a href=${W(o(d).id)} style="display:flex;align-items:center;gap:0.6em;max-inline-size:${s&&n?c:`calc(${c} + 1.5rem)`};color:inherit;text-decoration:none"><b style="min-inline-size:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600">${o(d).name}</b>${qe()}</a>`:r`<a href=${W(o(d).id)} style="display:block;max-inline-size:${c};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${o(d).name}</b>${o(d).customer?r`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${o(d).customer}</span>`:w}</a>`},...h,{key:"state",label:p("state"),kind:"status",render:d=>{const m=this.virtualOf(o(d));if(m)return Ms(this.sumOf(m),{table:!0,short:s});const f=Ue(this.alerts.get(o(d).id)??[]),g=o(d).status;return r`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${Rn(va[g])}>${mt[g]}</span>${f&&n?a(f,"warning","--sw-warning-text"):f?r`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${s?r`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${f}>${f}</span>`:f}</span>`:w}${s&&(Mt(o(d))||vt(o(d)))?n>2?a(this.when(o(d)),"clock","--sw-text-3"):r`<span style="color:var(--sw-text-3)">${this.when(o(d))}</span>`:w}</span>`}},...s?[]:[{key:"read",label:p("readAt"),kind:"muted",render:d=>r`<span style="white-space:nowrap" title=${Mt(o(d))||vt(o(d))?rt(F(o(d),"power"),"power"):w}>${J(o(d).id)&&t!=="power"?w:this.when(o(d))}</span>`}]]}pf(t){const e=F(t,"power_factor");return e.value===null||U(t,"apparent_power")===0?e.value===null?Tt(e,"power_factor"):r`<span style="color:var(--sw-text-3)" title=${p("pfNoLoad")} role="img" aria-label=${p("pfNoLoad")}>–</span>`:r`<span style="direction:ltr;${Js}">${gt("power_factor",e.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${p(e.value<0?"cap":"ind")}</span>`}table(t){const e=es(this.groups(t),this.per()),n=(e[Math.min(this.page,e.length)-1]??[]).map(a=>a.kind==="head"?{id:`group:${a.id}`,m:t[0],head:{label:a.label,count:Qs(a)}}:{id:a.meter.id,m:a.meter});return r`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${n} .groupHeading=${a=>{const o=a.head;return o?r`<bdi style="font-weight:600">${o.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${o.count}</bdi>${a.id===`group:${et}`?this.addVirtual():w}`:null}} @row-select=${a=>S(this,{meter:a.detail.id},!0)} data-mc-table ?data-tight=${this.tight}></sw-table>`}updated(){const t=this.renderRoot.querySelector("sw-table")?.shadowRoot;t&&this.renderRoot.querySelector("sw-table").updateComplete.then(()=>{const e=t.querySelector("table")?.offsetWidth??0;if(this.give<6&&e>t.host.clientWidth+1){this.give+=1;return}const s=[...t.querySelectorAll("tbody tr")].map(o=>o.getBoundingClientRect()),n=t.querySelector("thead")?.getBoundingClientRect().height??0,a=t.querySelector("tbody tr:not(.group)")?.getBoundingClientRect().height??0;if(a>10&&this.box.h){const o=this.box.h-n-2,i=(s[0]?.top??0)+o+1,c=s.filter(l=>l.bottom<=i).length;c<s.length&&s.length<=this.least&&(this.least=Math.max(1,c));const u=Pn({height:o,gap:0,first:a,drawn:s.length,whole:c},this.rowsCap);this.rowsCap=u.cap,this.rowsFit=u.per}n>10&&Math.abs(n-this.headH)>.6&&(this.headH=n)})}lead(t){const{values:e}=this.q;if(e==="energy")return t.status==="paused"?null:{text:R(t.today),unit:t.today===null?"":p("kwh"),v:t.today??0};if(t.status==="paused"||T(t,"power")===null)return null;if(e==="phases"){const s=Math.max(...zt.map(n=>T(t,"current",n)??0));return{text:st(s,s>=100?0:1),unit:"A",v:s}}return e==="quality"?T(t,"apparent_power")?{text:gt("power_factor",T(t,"power_factor")),unit:"",v:0}:{text:"–",unit:"",v:0}:{text:R(T(t,"power")),unit:"kW",v:T(t,"power")??0}}top(){const t=this.meters.filter(e=>e.role==="unit");return Math.max(...(t.length?t:this.meters).map(e=>this.lead(e)?.v??0),.001)}tiles(t){const e=this.groups(t).flatMap(i=>[{g:i,m:null},...i.meters.map(c=>({g:i,m:c}))]),s=this.grid(e.length),n=(Math.min(this.page,Math.ceil(e.length/s.per))-1)*s.per,a=this.top(),o=this.q.values!=="quality";return r`<div class="tiles" style="grid-template-columns:repeat(${Math.max(s.cols,Math.floor(this.box.w/180))},minmax(0,1fr));grid-template-rows:repeat(${s.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${e.slice(n,n+s.per).map(({g:i,m:c})=>{if(!c)return r`<div class="tlabel"><span class="cut" title=${i.label}>${i.id===et?O("groupShort"):i.label}</span><small>${p("metersN",{n:i.meters.length})}</small></div>`;const u=this.st(c),l=this.lead(c),h=o&&l?4+40*Math.sqrt(Math.max(0,Math.min(1,l.v/a))):4,d=l?.text.length??0,m=d>8?"2":d>6?"":w,f=this.virtualOf(c);if(f){const v=this.sumOf(f),$=Xt(v);return r`<a class="tile" href=${W(c.id)} data-s=${u} data-virtual title=${`${c.name}, ${O("virtual")}: ${cs(v)}`} style="--k:${h.toFixed(0)}%">${$?r`<small><span class="cut">${c.name}</span><span class="part num">${`${v.counted}/${v.of}`}</span></small>`:r`<small class="cut">${c.name}</small>`}<b class="num" data-long=${m}>${l?.text??"–"}<span class="u">${l?.unit??""}</span></b></a>`}const g=`${c.name}${c.customer?`, ${c.customer}`:""}: ${Rt(c,this.alerts.get(c.id)??[])}. ${it(c)?Mt(c)||vt(c)||!l?rt(F(c,"power"),"power"):p("readAgo",{t:this.when(c)}):p("noLive")}`;return r`<a class="tile" href=${W(c.id)} data-s=${u} title=${g} style="--k:${h.toFixed(0)}%"><small class="cut">${c.name}</small><b class="num" data-long=${m}>${u==="silent"||u==="paused"?mt[c.status]:u==="never"?p("ph_never"):r`${l?.text??"–"}${l?.unit?r`<span class="u">${l.unit}</span>`:w}`}</b></a>`})}</div>`}phonePages(t){return es(this.groups(t),Math.max(3,Math.floor((this.box.h+1.25*At())/(3*At()))))}phoneRows(t){const e=this.phonePages(t),{values:s}=this.q;return r`<div class="rows" data-mc-rows>${(e[Math.min(this.page,e.length)-1]??[]).map(n=>{if(n.kind==="head")return r`<div class="rhead"><bdi>${n.label}</bdi><bdi class="mut">${Qs(n)}</bdi>${n.id===et?this.addVirtual():w}</div>`;const a=n.meter,o=this.st(a),i=this.lead(a),c=this.virtualOf(a),u=c?`${O("virtual")}, ${fn(this.sumOf(c))}`:[o==="alert"?Ue(this.alerts.get(a.id)??[]):a.customer,this.when(a)].filter(Boolean).join(", "),l=o==="silent"||o==="paused"?gn(a):o==="never"?r`<span class="chip">${p("ph_never")}</span>`:s==="phases"?r`<span class="v three">${zt.map(h=>Tt(F(a,"current",h),"current"))}<span class="u">A</span></span>`:r`<span class="v ${o==="alert"?"bad":o==="old"?"mut":""}"><span class="num">${i?.text??"–"}${i?.unit?r`<span class="u">${i.unit}</span>`:w}</span></span>`;return r`<a class="row" href=${W(a.id)}><span class="who"><b class="cut" title=${a.name}>${a.name}</b><small class="cut" title=${u}>${u}</small></span>${l}</a>`})}</div>`}foot(t){if(!t.length)return w;const e=this.pages(t),s=t.filter(i=>!J(i.id)),{dense:n,values:a}=this.q,o=n&&this.layout!=="phone"&&a!=="quality";return r`<div class="foot">${o?r`<span class="scale"><span>${p(`tl_${a}`)}</span><span class="num">0</span><i></i><span class="num">${R(this.top())}</span></span>`:r`<span>${s.length?s.length===this.meters.length?p("metersN",{n:s.length}):p("ofMeters",{n:s.length,all:this.meters.length}):O(t.length===1?"footOne":"footN",{n:t.length})}${this.layout==="phone"?w:r`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
      ${e>1?r`<sw-pager .page=${Math.min(this.page,e)} .pages=${e} @page-change=${i=>S(this,{page:String(i.detail.page)})}></sw-pager>`:w}</div>`}};at.styles=[yt,qt,ot`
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
        ${Yt}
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
        ${Yt}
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
        grid-template-columns: minmax(0, 1.45fr) minmax(min-content, 0.95fr) minmax(0, 0.8fr) minmax(0, 1.9fr);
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
        ${Yt}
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
      /* a number is never cut, one without its first digit reads as another number: its unit, which the foot says too, falls to a second line that is not
         seen when the tile has no room for both. How many meters of a sum were counted stands beside the name, which gives way to it */
      .tile b {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        max-inline-size: 100%;
        block-size: 1.25em;
        row-gap: 0.5em; /* the second line begins under the edge, with no sliver of the unit left in sight */
        overflow: hidden;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .tile:dir(rtl) b {
        justify-content: flex-end;
      }
      .tile b[data-long] {
        font-size: var(--sw-fs-sm);
      }
      .tile b[data-long='2'] {
        font-size: var(--sw-fs-2xs);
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
        display: block;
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
        /* the use of today is never narrower than its number: a site of a hundred thousand kWh a day has six digits */
        grid-template-columns: minmax(0, 1.55fr) minmax(min-content, 1fr) minmax(0, 1.2fr) minmax(0, 1.3fr);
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
      .tile small:has(.part) {
        display: flex;
        align-items: baseline;
        gap: 0.4em;
      }
      .tile small .cut {
        min-inline-size: 0;
      }
      .tile small .part {
        flex: none;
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
    `];dt([_({attribute:!1})],at.prototype,"data",2);dt([_({attribute:!1})],at.prototype,"lines",2);dt([_({attribute:!1})],at.prototype,"params",2);dt([_()],at.prototype,"layout",2);dt([_({type:Boolean})],at.prototype,"canManage",2);dt([j()],at.prototype,"page",2);dt([j()],at.prototype,"rowsFit",2);dt([j()],at.prototype,"least",2);dt([j()],at.prototype,"headH",2);dt([j()],at.prototype,"give",2);dt([j()],at.prototype,"treePage",2);at=dt([ct("mc-overview")],at);const us={hour:36e5,day:864e5,week:6048e5,month:2592e6},Zn=t=>({meterId:t.meter_id,slot:t.slot??"",points:t.t.map((e,s)=>{const[n,a,o]=[t.v[s]??null,t.lo?.[s]??null,t.hi?.[s]??null];return{t:e*1e3,v:n,...n!==null&&a!==null&&o!==null?{lo:a,hi:o}:{}}}),stats:t.min&&t.max&&t.mean!==null?{min:{t:t.min.t*1e3,v:t.min.v},max:{t:t.max.t*1e3,v:t.max.v},avg:t.mean}:null});function ea(t){const e=t.items.map(Zn);return{phase:e.some(s=>s.stats)?"ok":"none",error:"",from:t.start*1e3,to:t.end*1e3,band:t.step_seconds!==null,series:e}}async function Jn(t){const{real:e,virtual:s}=vn(t.meter_ids);if(!s.length)return ea(await ms().history(t));const n=d=>Ne().history(d,{key:"power",range:t.range}).catch(m=>{if(xa(m))return null;throw m}),[a,...o]=await Promise.all([e.length?ms().history({...t,meter_ids:e}).then(ea):null,...t.key==="power"?s.map(n):[]]),i=new Map((a?.series??[]).map(d=>[d.meterId,d]));s.forEach((d,m)=>{const f=o[m];i.set(d,{meterId:d,slot:"",...f?ba(f):{points:[],stats:null}})});const c=t.meter_ids.flatMap(d=>i.get(d)??[]),u=o.find(d=>d),l=a?.from??(u?u.start*1e3:pt()-us[t.range]),h=a?.to??(u?u.end*1e3:pt());return{phase:c.some(d=>d.stats)?"ok":"none",error:"",from:l,to:h,band:a?.band??!1,series:c}}class Ps{constructor(e){this.host=e,this.key="",this.ask=null,this.got=null,e.addController(this),this.poll=new ua(e),this.poll.every("history",6e4,()=>this.read(),{when:()=>!!this.ask&&this.got?.phase!=="off"})}hostConnected(){}for(e){const s=JSON.stringify(e);return s!==this.key&&(this.key=s,this.ask=e,this.got=null,e.meter_ids.length&&queueMicrotask(()=>void this.read())),this.got??{phase:e.meter_ids.length?"loading":"none",error:"",from:pt()-us[e.range],to:pt(),band:!1,series:[]}}async read(){const{ask:e,key:s}=this;if(!e)return;let n;try{n=await Jn(e)}catch(a){n=this.got?.phase==="ok"?this.got:{phase:Wn(a)?"off":"error",error:$e(a),from:pt()-us[e.range],to:pt(),band:!1,series:[]}}s===this.key&&(this.got=n,this.host.requestUpdate())}}var Qn=Object.defineProperty,ti=Object.getOwnPropertyDescriptor,te=(t,e,s,n)=>{for(var a=n>1?void 0:n?ti(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Qn(e,s,a),a};const sa=["power","voltage","current","power_factor"];let _t=class extends wt{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.parts=["now","charts","use"],this.past=new Ps(this)}get range(){const t=this.params.get("range");return t&&oe.includes(t)?t:"day"}get metric(){const t=this.params.get("metric");return t&&sa.includes(t)?t:"power"}render(){const t=this.meter;if(!t)return w;const e=it(t),s=ps(t),[n,a,o]=["now","charts","use"].map(i=>this.parts.includes(i));return r`${n?e?r`<div class="grid" ?data-two=${s.length<3}>${this.power(t)}${this.matrix(t,s)}${this.layout==="phone"||s.length<3?w:this.balance(t)}</div>`:this.none(t):w}
      ${a||o?r`<div class="lower" ?data-one=${!a||!o||n&&!e}>${a?e?this.history(t):n?w:this.none(t):w}${o?r`<slot name="use"></slot>`:w}</div>`:w}`}none(t){return r`<section class="empty">${t.status==="paused"?r`<sw-state-panel compact state="empty" icon="pause" heading=${mt.paused}></sw-state-panel>`:r`<sw-state-panel compact state="empty" icon="activity" heading=${p("noLive")} hint=${p("noLiveHint")}></sw-state-panel>`}</section>`}power(t){const e=F(t,"power"),s=T(t,"power"),n=T(t,"power_factor"),a=T(t,"apparent_power"),o=this.layout==="phone",i=Sa(ae(this.lines,[t.id]));return r`<section class="powerline"><h3>${p("loadNow")}</h3>
      <span class="num hero ${s===null||e.state==="old"?"none":""}">${s===null?"–":r`${gt("power",s)}<span class="u">kW</span>`}</span>
      ${e.value===null?r`<span class="last">${s===null?rt(e,"power"):p(e.state==="late"?"whyLate":"whyOld",{time:e.readAt?Et(e.readAt):""})}</span>${o?w:this.layout==="wide"&&a?this.triangle(t):w}`:r`${i&&i.v>0?r`<span class="last">${p("peakAt",{v:R(i.v),time:De(i.t)})}</span>`:w}${o?w:a?this.layout==="wide"?this.triangle(t):w:e.value===0?r`<span class="last">${p("noLoad")}</span>`:w}`}
      <span class="pfl">${p("v_power_factor")} ${n===null||a===0?r`<span class="mut">–</span>`:r`<b class="num">${gt("power_factor",n)}</b><span class="mut">${p(n<0?"capacitive":"inductive")}</span>`}${o&&e.value!==null?r`<span class="mut read">${p("readAgo",{t:_s(t.powerReadAt)})}</span>`:w}</span></section>`}triangle(t){const e=T(t,"power")??0,s=T(t,"reactive_power")??0,n=T(t,"apparent_power")??1,a=`${R(s)} kvar`,o=Math.min(160,218-a.length*7),i=(v,$)=>Math.max(v,$.length*3.5),[c,u]=[`${R(n)} kVA`,`${R(e)} kW`],l=Math.abs(e)/n*o+14,h=Math.abs(s)/n*o,d=s>=0,m=d?h+24:24,f=d?24:24+h,g=h+48;return r`<svg class="tri" viewBox="0 0 240 ${g}" role="img" aria-label=${p("triSay",{p:gt("power",e),q:gt("reactive_power",s),s:gt("apparent_power",n)})}>
      ${I`<path d=${`M14 ${m}H${l}V${f}Z`}></path><line x1="14" y1=${m} x2=${l} y2=${f}></line><line x1=${l} y1=${m} x2=${l} y2=${f}></line><line class="p" x1="14" y1=${m} x2=${l} y2=${m}></line>
      <text x=${l+8} y=${(m+f)/2+4}>${a}</text>
      <text x=${i(l/2,c)} y=${d?Math.max(14,f+(m-f)/2-12):f-h/2+24} text-anchor="middle">${c}</text>
      <text x=${i(l/2+7,u)} y=${d?m+18:m-9} text-anchor="middle">${u}</text>`}</svg>`}get limits(){return this.data?.limits??null}matrix(t,e){const{limits:s}=this,n=h=>h!==null&&s!==null&&(h<s.voltage_low||h>s.voltage_high),a=Cn.filter(h=>t.values[`${h}:`]||e.some(d=>t.values[`${h}:${d}`])),o=(h,d)=>{const m=F(t,h,d),f=h==="power_factor"&&T(t,h,d)!==null&&T(t,"apparent_power",d)===0;return r`<span role="cell" class="${d?"":"sum"} ${h==="voltage"&&n(T(t,h,d))?"warn":""}">${f?r`<span class="mut" title=${p("pfNoLoad")} role="img" aria-label=${p("pfNoLoad")}>–</span>`:Tt(m,h)}</span>`},i=this.layout!=="wide"&&e.length>1&&a.some(h=>h!=="current"&&e.some(d=>gt(h,T(t,h,d)).length>6)),c=["frequency","energy_import","energy_export"].filter(h=>t.values[`${h}:`]),u=this.layout!=="wide"&&c.some(h=>gt(h,T(t,h)).length>10),l=p(e.length?"byPhase":"allNow");return r`<section class="mxs"><h3>${l}</h3>
      <div class="mx ${i?"big":""}" role="table" aria-label=${l} data-mc-matrix style=${e.length<3?`grid-template-columns:minmax(0,1.25fr) repeat(${e.length+1},minmax(0,1fr));grid-template-rows:auto repeat(${a.length},minmax(2.1rem,3.4rem))`:w}>
        <div role="row"><span role="columnheader"></span>${e.map(h=>r`<span role="columnheader"><i class="key t${h}"></i>L${h}</span>`)}<span role="columnheader" class="sum">${p("whole")}</span></div>
        ${a.map(h=>r`<div role="row"><span role="rowheader">${this.layout==="phone"?p(`s_${h}`):ue(h)}${Kt[h]?r`<span class="u">${$a(h)}</span>`:w}</span>
          ${e.map(d=>o(h,d))}${(h==="voltage"||h==="current")&&e.length===3?r`<span role="cell" class="sum nil">${this.sp(t,h)==="–"||h==="current"&&!U(t,"power")?"–":p("spreadShort",{v:this.sp(t,h)})}</span>`:o(h,"")}</div>`)}
      </div>
      <div class="whole ${u?"big":""}">${c.map(h=>r`<div><small>${ue(h)}</small><b>${Tt(F(t,h),h,!0)}</b></div>`)}</div></section>`}sp(t,e){const s=hs(t,e);return s===null?"–":`${st(s,e==="voltage"?1:0)}%`}balance(t){const e=zt.map(h=>T(t,"current",h)),s=Math.max(...e.map(h=>h??0),.001),n=e.every(h=>h!==null),a=n?e.reduce((h,d)=>h+d,0)/3:0,o=zt.map(h=>T(t,"voltage",h)),i=this.limits,c=i?(i.voltage_high-i.voltage_low)/5:0,u=h=>i?Math.min(99,Math.max(1,(h-(i.voltage_low-c))/(i.voltage_high-i.voltage_low+2*c)*100)):0,{gap:l}=t;return r`<section><h3>${p("balance")}</h3>
      <div class="line">${p("curByPhase")}<span class="push"></span><b class="num">${n&&a?this.sp(t,"current"):"–"}</b>${It()}</div>
      <div class="bal">${zt.map((h,d)=>r`<span class="phase"><i class="key t${h}"></i>L${h}</span><span class="bar t${h}"><i style="inline-size:${(e[d]??0)/s*100}%"></i>${a?r`<u style="inset-inline-start:${a/s*100}%"></u>`:w}</span>${Tt(F(t,"current",h),"current",!0)}`)}</div>
      ${i?r`<div class="line">${p("voltRange")}<span class="push"></span><span class="num mut">${i.voltage_low.toFixed(0)}–${i.voltage_high.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${zt.map((h,d)=>`L${h} ${o[d]??"–"} V`).join(", ")}><span class="track"></span>
        ${zt.map((h,d)=>o[d]===null?w:r`<b class="t${h}" style="inset-inline-start:${u(o[d])}%"></b>`)}
        <small style="inset-inline-start:${u(i.voltage_low)}%">${i.voltage_low.toFixed(0)}</small><small style="inset-inline-start:50%">${i.voltage_nominal}</small><small style="inset-inline-start:${u(i.voltage_high)}%">${i.voltage_high.toFixed(0)}</small></div>`:w}
      ${l?r`<div class="line" title=${p("gapWhat")}>${p("gapUnder")}<span class="push"></span><b class="num">${R(l.gap)}<span class="u">kW</span></b>${It()}</div>`:w}</section>`}asked(t){const e=this.metric==="voltage"||this.metric==="current"?ps(t):[];return this.past.for({meter_ids:[t.id],key:this.metric,slots:e,range:this.range})}history(t){const{metric:e,range:s,limits:n}=this,a=this.asked(t),o=a.series.map(g=>({l:{id:g.slot||"p",name:g.slot?`L${g.slot}`:ue(e),tone:Number(g.slot)||1,points:g.points},s:g.stats})),i=o.map(g=>g.l),c=Kt[e],u=e==="power_factor"||e==="power"&&Math.max(Math.abs(o[0]?.s?.max.v??0),Math.abs(o[0]?.s?.min.v??0))<10?2:1,l=g=>st(g,u),h=o.flatMap(g=>g.s?[g.s.min.v,g.s.max.v]:[]),d=n?[n.voltage_low,n.voltage_high]:[],m=e==="voltage"?d.filter((g,v)=>h.some($=>Math.abs($-g)<4||(v?$>g:$<g))).map(g=>({v:g,label:p("limit",{v:g.toFixed(0)})})):e==="power_factor"&&n?[{v:n.pf_min,label:p("limit",{v:String(n.pf_min)})}]:[],f=o.length===1?o[0]?.s:null;return r`<section class="hist"><div class="bar1"><h3>${ie.find(g=>g.id==="charts")?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${p("metric")} .value=${e} .options=${sa.map(g=>({value:g,label:p(`m_${g}`)}))} @change=${g=>S(this,{metric:g.detail.value})}></sw-segmented>
        <sw-segmented size="sm" label=${p("range")} .value=${s} .options=${oe.map(g=>({value:g,label:p(`r_${g}`)}))} @change=${g=>S(this,{range:g.detail.value})}></sw-segmented></div>
      ${a.phase!=="ok"?be(a):r`<div class="stats">${f?r`<span>${p("min")} <b class="num">${l(f.min.v)}</b></span><span>${p("avg")} <b class="num">${l(f.avg)}</b></span><span>${p("max")} <b class="num">${l(f.max.v)}</b></span><span class="mut">${c}</span>`:o.map(({l:g,s:v})=>r`<span class="phase"><i class="key t${g.tone}"></i>${g.name} <span class="num">${v?`${l(v.min.v)}–${l(v.max.v)}`:"–"}</span></span>`)}${o.length>1?r`<span class="mut">${c}, ${p("minToMax")}</span>`:w}</div>
      <mc-chart ?band=${a.band&&i.length===1} ?marks=${i.length===1} ?zero=${e==="power"||e==="current"} label=${`${ue(e)}, ${p(`r_${s}`)}`} .unit=${c} .digits=${u} .from=${a.from} .to=${a.to} .lines=${i} .refs=${m}></mc-chart>`}</section>`}};_t.styles=[yt,qt,ot`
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
        ${Yt}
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
    `];te([_({attribute:!1})],_t.prototype,"meter",2);te([_({attribute:!1})],_t.prototype,"data",2);te([_({attribute:!1})],_t.prototype,"lines",2);te([_({attribute:!1})],_t.prototype,"params",2);te([_()],_t.prototype,"layout",2);te([_({attribute:!1})],_t.prototype,"parts",2);_t=te([ct("mc-meter-now")],_t);function Ss(t,e,s){const n=nn(t,[...e]),a=e.find(o=>o.id===s);return{items:a&&!n.includes(a)?[...n,a]:n,at:(a??n[0])?.id??""}}function ei(t){const{items:e,at:s}=Ss("infra.electricity.control",wa,t.get("view"));return{items:e.map(n=>({...n,href:`${an}?view=${n.id}`})),at:s}}const si={wide:[{parts:["now","charts","use"],name:()=>p("view_live")},{parts:["readings","manage"],name:()=>p("view_care")}],mid:[{parts:["now"]},{parts:["charts","use"],name:()=>p("mid_charts")},{parts:["readings","manage"],name:()=>p("view_care")}],phone:ie.map(t=>({parts:[t.id]}))},ai=t=>Ss("infra.electricity.meter",ie,t.get("part")).at;function Aa(t,e,s){const{items:n,at:a}=Ss("infra.electricity.meter",s?ie.filter(i=>s.includes(i.id)):ie,t.get("part")),o=[];for(const i of si[e]){const c=n.filter(h=>i.parts.includes(h.id)),u=c[0];if(!u)continue;const l=c.length>1&&c.length===i.parts.length&&i.name;o.push({...u,...c.length>1?{label:l?l():c.map(h=>h.label).join(", "),short:void 0}:{},parts:c.map(h=>h.id),attrs:{"data-part":u.id}})}return o.sort((i,c)=>n.findIndex(u=>u.id===i.id)-n.findIndex(u=>u.id===c.id)),{items:o,at:o.find(i=>i.parts.includes(a))??o[0]}}var ni=Object.defineProperty,ii=Object.getOwnPropertyDescriptor,ee=(t,e,s,n)=>{for(var a=n>1?void 0:n?ii(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&ni(e,s,a),a};let Ot=class extends ya{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.rows=new ce(this)}get meters(){return this.data?.meters??[]}get alerts(){return this.data?.alerts.get(this.meter?.id??"")??[]}render(){const t=this.detail;if(this.phase==="error")return r`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${()=>void this.load()}></sw-state-panel>`;if(!t||!this.meter)return r`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:e}=this,{items:s,at:n}=Aa(this.params,e),a=n.parts.some(c=>c==="readings"||c==="manage"),o=this.rows.bar({section:"infra.electricity.meter",label:p("parts"),items:s,at:n.id,phone:e==="phone",pick:c=>S(this,{part:c===s[0]?.id?null:c})}),i=e==="wide"||e==="mid"&&this.rows.asMenu(s.length);return r`${this.top(t,this.meter,i?o:w)}${this.banner(this.meter)}${i?w:o}
      ${a?this.care(t,this.meter,n.parts):this.liveParts(t,this.meter,n.parts)}${this.renderDialogs()}`}top(t,e,s){const n=this.meters,a=n.findIndex(h=>h.id===e.id),o=h=>n[(a+h+n.length)%n.length],i=this.layout==="phone",c=Ue(this.alerts),u=fa().bills,l=e.detailReadAt;return r`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${p("backAll")} title=${p("backAll")} @click=${()=>this.back?window.location.hash=this.back:S(this,{meter:null,part:null,from:null},!0)}></sw-button>
      <div class="who"><h2><span class="cut" title=${t.name||e.name} data-meter-name>${t.name||e.name}</span><span class="chip ${va[t.status]}" data-meter-status=${t.status}>${mt[t.status]}</span>${t.main&&!i?r`<span class="chip c-acc nodot" data-meter-main>${p("of_main")}</span>`:w}${c&&!i?r`<span class="chip c-warn">${c}</span>`:w}</h2>
        <p>${e.customer?u&&e.customerId?r`<a class="link" href=${lt.customer(e.customerId)} data-meter-customer title=${e.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${e.customer}</span></a>`:r`<span class="cut" title=${e.customer}>${e.customer}</span>`:r`<span class="mut">${e.whose}</span>`}
          ${e.accounts.map(h=>r`<a class="link" href=${lt.account(h.id)} data-meter-account=${h.id} title=${h.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${h.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${i?w:r`<span class="readat">${t.status==="paused"||!it(e)?w:Mt(e)||vt(e)?Jt(e,l):p("readAgo",{t:Jt(e,l)})}</span>`}
      <div class="go">${s}<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${p("prevMeter")} title=${o(-1)?.name??""} @click=${()=>S(this,{meter:o(-1)?.id??e.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${p("nextMeter")} title=${o(1)?.name??""} @click=${()=>S(this,{meter:o(1)?.id??e.id})}></sw-button></div></div>
    </div>`}banner(t){const e=this.alerts[0];if(!e)return Mt(t)||vt(t)?r`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${rt(F(t,"power"),"power")}</span></div>`:w;const s=e.kind==="silent"&&!e.otherUnit?rt(F(t,"power"),"power"):[we(e),ka(e)].filter(Boolean).join(", ");return r`<div class="note ${e.kind}" role="status"><sw-icon name=${e.kind==="never"?"info":"warning"} size="16"></sw-icon><span>${s}</span></div>`}liveParts(t,e,s){const n=r`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${[["counterNow",t.reading_kwh],["today",t.today_kwh],["month",t.month_kwh]].map(([a,o])=>r`<span>${p(a)} <b class="num" data-fig=${a}>${jt(o)}</b></span>`)}<span class="mut">${p("kwh")}</span></div></div>`;return s.every(a=>a==="use")?n:r`<mc-meter-now class="live" layout=${this.layout} .parts=${s} .meter=${e} .data=${this.data} .lines=${this.lines} .params=${this.params}>${s.includes("use")?n:w}</mc-meter-now>`}care(t,e,s){const n=this.meters.find(i=>i.id===e.parent),a=r`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`,o=r`<div class="card pane" data-meter-manage><h3>${ie.find(i=>i.id==="manage")?.label}</h3>${this.renderFacts(t)}
        <dl class="kv">${n?r`<dt>${p("feeds")}</dt><dd><a href=${W(n.id)}>${n.name}</a></dd>`:w}
          ${e.model?r`<dt>${p("model")}</dt><dd><span class="num">${e.model}</span></dd>`:w}${e.address===null?w:r`<dt>${p("address")}</dt><dd><span class="num">${e.address}</span></dd>`}</dl>
        ${this.renderEpochs(t)}${this.renderManage(t)}</div>`;return r`<div class="care" data-meter-card=${t.id}>${s.map(i=>i==="readings"?a:o)}</div>`}};Ot.styles=[...ya.styles,ot`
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
    `];ee([_({attribute:!1})],Ot.prototype,"meter",2);ee([_({attribute:!1})],Ot.prototype,"data",2);ee([_({attribute:!1})],Ot.prototype,"lines",2);ee([_({attribute:!1})],Ot.prototype,"params",2);ee([_()],Ot.prototype,"layout",2);ee([_()],Ot.prototype,"back",2);Ot=ee([ct("elec-meter-page")],Ot);var oi=Object.defineProperty,ri=Object.getOwnPropertyDescriptor,He=(t,e,s,n)=>{for(var a=n>1?void 0:n?ri(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&oi(e,s,a),a};const Le=4;function li(t){const e=Math.max(0,...t.map(s=>Math.abs(s.v??0)));return t.map(s=>({t:s.t,v:s.v===null||!e?s.v:s.v/e*100}))}let re=class extends wt{constructor(){super(...arguments),this.rows=new ce(this),this.history=new Ps(this),this.data=null,this.params=new URLSearchParams,this.layout="wide",this.virtualData=new Fe(this),this.meters=[]}willUpdate(){const t=(this.data?.buildings?.buildings.length??0)>1;this.meters=[...Q.of(this.data?.building??"").map(e=>ga(e,zs(e.place,t))),...this.data?.meters??[]]}get slots(){const t=this.params.get("ids");return(t===null?this.meters.filter(n=>n.role==="unit"&&U(n,"power")).sort((n,a)=>(U(a,"power")??0)-(U(n,"power")??0)).slice(0,2).map(n=>n.id):t.split(",")).slice(0,Le).map(n=>this.meters.some(a=>a.id===n)?n:"")}set(t){S(this,{ids:t.length?t.join(","):","})}add(t){const e=this.slots,s=e.indexOf("");s>=0?e[s]=t:e.length<Le&&e.push(t),this.set(e)}render(){const t=oe.includes(this.params.get("range"))?this.params.get("range"):"day",e=this.params.get("metric")==="power_factor"?"power_factor":"power",s=e==="power"&&this.params.get("scale")==="pct",n=this.slots.map((m,f)=>({m:this.meters.find(g=>g.id===m),tone:f+1})).filter(m=>!!m.m),a=this.history.for({meter_ids:n.map(({m})=>m.id),key:e,slots:[],range:t}),o=n.map(({m,tone:f})=>{const g=a.series.find(v=>v.meterId===m.id);return{m,tone:f,pts:g?.points??[],s:g?.stats??null,lacks:za(g?.lacks??[])}}),i=o.map(({m,tone:f,pts:g,lacks:v})=>({id:m.id,name:m.name,tone:f,points:s?li(g):g,lacks:v})),c=this.layout==="phone",u=this.meters.filter(m=>it(m)&&!this.slots.includes(m.id)),l=u.filter(m=>!J(m.id)),h=[...u.filter(m=>J(m.id)).map(m=>({id:m.id,label:m.name,group:O("group")})),...[...new Set(l.map(m=>m.floor))].flatMap(m=>l.filter(f=>f.floor===m).map(f=>({id:f.id,label:f.name,group:f.floorName})))],d=e==="power_factor"&&n.some(({m})=>J(m.id));return r`<div class="pick">
        ${n.map(({m,tone:f})=>r`<span class="one ${J(m.id)?"v":""}"><i class="key t${f}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${W(m.id)} title=${m.name}>${m.name}</a>${J(m.id)&&!c?qe():w}
          <button type="button" aria-label=${p("takeOut",{name:m.name})} title=${p("takeOut",{name:m.name})} @click=${()=>this.set(this.slots.map(g=>g===m.id?"":g))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${n.length<Le?this.rows.menu({icon:"plus",add:!0,label:p("addMeter"),value:"",items:h,pick:m=>this.add(m)}):w}
        <span class="push"></span>
        <sw-segmented size="sm" label=${p("metric")} .value=${s?"pct":e} .options=${[{value:"power",label:p("m_power")},{value:"pct",label:p("pctPeak")},{value:"power_factor",label:p("m_power_factor")}]}
          @change=${m=>S(this,m.detail.value==="pct"?{metric:null,scale:"pct"}:{metric:m.detail.value==="power"?null:m.detail.value,scale:null})}></sw-segmented>
        <sw-segmented size="sm" label=${p("range")} .value=${t} .options=${oe.map(m=>({value:m,label:p(`r_${m}`)}))} @change=${m=>S(this,{range:m.detail.value})}></sw-segmented></div>
      ${n.length?r`<div class="box chart"><div class="head">${s?p("pctPeak"):ue(e)}<span class="u">${s?"%":Kt[e]}</span>${s?It():w}${d?r`<span class="mut" style="font-weight:400" data-mc-no-factor>${O("noFactor")}</span>`:w}</div>
          ${a.phase==="ok"?r`<mc-chart ?zero=${e==="power"} label=${p("compareSay")} .unit=${s?"%":Kt[e]} .digits=${s?0:e==="power"?1:2} .from=${a.from} .to=${a.to} .lines=${i}></mc-chart>`:be(a)}</div>
        <div class="box">${this.table(o,e,c)}</div>`:r`<sw-state-panel state="empty" icon="activity" heading=${p("pickMeters")} hint=${p("pickHint",{n:Le})}></sw-state-panel>`}`}nameOf(t){const e=Q.get(t.id),s=r`<span class="cut" title=${t.name}>${t.name}</span>`;return e?this.layout==="wide"?r`${s}${Ms(e.now)}`:r`<span style="display:grid;min-inline-size:0;padding-block:0.25rem;line-height:1.35">${s}<span class="cut" data-virtual-say style="font-weight:400;font-size:var(--sw-fs-xs);color:${Xt(e.now)?"var(--sw-warning-text)":"var(--sw-text-3)"}">${`${O("virtual")}, ${Ma(e.now)}`}</span></span>`:s}table(t,e,s){const n=i=>i===void 0?"–":e==="power"?R(i):st(i,2),a=(i,c)=>c===null?r`<span class="num mut" title=${rt(F(i,"energy_import"),"energy_import")}>–</span>`:r`<span class="num ${c===0?"zero":""}">${R(c)}</span>`,o=s?["now","max","today"]:["now","min","avg","max","today","month"];return r`<div class="sum" role="table" aria-label=${p("compareSay")} style="--n:${o.length}">
      <div role="row"><span role="columnheader">${p("meter")}</span>${o.map(i=>r`<span role="columnheader">${p(i)}${i==="today"||i==="month"?r`<span class="u">${p("kwh")}</span>`:Kt[e]&&!s?r`<span class="u">${Kt[e]}</span>`:w}</span>`)}</div>
      ${t.map(({m:i,tone:c,s:u})=>r`<div role="row"><span role="rowheader"><i class="key t${c}"></i>${this.nameOf(i)}${this.layout==="wide"?r`<span class="cut mut" style="font-weight:400">${i.customer??""}</span>`:w}</span>
        ${o.map(l=>r`<span role="cell">${l==="now"?e==="power"?U(i,"power")===null?Tt(F(i,"power"),"power"):r`<b class="num">${R(U(i,"power"))}</b>`:U(i,"power_factor")!==null&&U(i,"apparent_power")!==0?r`<b class="num">${gt("power_factor",U(i,"power_factor"))}</b>`:r`<span class="mut">–</span>`:l==="today"?a(i,i.today):l==="month"?a(i,i.month):r`<span class="num">${n(l==="min"?u?.min.v:l==="max"?u?.max.v:u?.avg)}</span>`}</span>`)}</div>`)}
    </div>`}};re.styles=[yt,qt,ot`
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
        ${Yt}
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
    `];He([_({attribute:!1})],re.prototype,"data",2);He([_({attribute:!1})],re.prototype,"params",2);He([_()],re.prototype,"layout",2);re=He([ct("mc-compare")],re);const La={form:"איך להציג את התרשים",whole:"כל העץ",one:"לוח אחד",tree:"כל המונים, מי מזין את מי",keys:"החצים עוברים בין המונים, ו־Enter פותח את המונה",countAll:"{m}: {t} בעץ, עוד לא שויכו: {n}",countOne:"{m}: {t} בעץ, אחד עוד לא שויך",loose:"עוד לא שויכו",looseWhy:"לא ידוע איזה מונה מזין אותם, ולכן הם מחוץ לעץ",place:"לשיוך",list:"הרשימה",hide:"סגירה",more:"ועוד {n}",underN:"{m} תחתיו",folded:"{m} תחתיו. לחיצה פותחת את הלוח",pageOf:"{a} עד {b}",meters:"{n} מונים",oneMeter:"מונה אחד",ofUp:"{p} מ{up}",onlyThis:"רק הלוח הזה",again:"המשך",direct:"ישירות מהלוח",directN:"עוד {n} מונים ישירות מהלוח",open:"פתיחת {name}",close:"סגירת {name}",silent:"לא מדווח",since:"לא מדווח מאז {t}",sinceShort:"לא מדווח מאז {t}",never:"עוד לא דיווח",measured:"{ok} מתוך {n} המונים שתחתיו נמדדים",lacks1:"חסר מונה אחד",lacks:"חסרים {n} מונים",measuredAll:"כל {n} המונים שתחתיו נמדדים",measuredOne:"המונה שתחתיו נמדד",measuredNone:"גם המונים שתחתיו לא נמדדים",measuredShort:"{n} תחתיו נמדדים",measuredTiny:"{n} תחתיו נמדדים",measuredPart:"{ok} מ־{n} תחתיו נמדדים"},Ra=on("en","i18n/diagram-all","en");rn("i18n/diagram-all",{he:La,en:Ra});const z=(t,e)=>ln((cn(["en"])==="en"?Ra[t]:void 0)??La[t],e),Zt=t=>t===1?z("oneMeter"):z("meters",{n:t}),ci=(t,e)=>e?z(e===1?"countOne":"countAll",{m:Zt(t),t:t-e,n:e}):Zt(t);function di(t,e,s,n){const a=f=>Vt(f,t),o=t.filter(f=>!f.parent&&a(f).length),i=t.find(f=>f.id===e&&a(f).length),c=i?s?i:t.find(f=>f.id===i.parent)??i:o[0];if(!c)return null;const u=a(c),l=u.filter(f=>a(f).length),h=u.filter(f=>!a(f).length),d=h.length>0&&u.length>n,m=i&&i!==c?i:s&&d?c:l[0]??c;return{roots:o,head:c,boards:l,leaves:h,grouped:d,open:m,kids:m===c&&l.length?h:a(m)}}var hi=Object.defineProperty,pi=Object.getOwnPropertyDescriptor,Ut=(t,e,s,n)=>{for(var a=n>1?void 0:n?pi(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&hi(e,s,a),a};let $t=class extends wt{constructor(){super(...arguments),this.data=null,this.lines=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.busPage=0,this.box=new Nt(this,".kids"),this.bus=new Nt(this,".bus"),this.rows=new ce(this)}willUpdate(t){t.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.busPage=Number(this.params.get("bus"))||0)}updated(t){t.get("params")&&ke(this.renderRoot.querySelector(".phead h2, .main .node"))}get meters(){return this.data?.meters??[]}sayBoard(t,e){return`${t.name}: ${Rt(t,this.alerts.get(t.id)??[])}${e?`. ${p(e===1?"badUnder1":"badUnderN",{n:e})}`:""}`}get alerts(){return this.data?.alerts??new Map}st(t){return Os(t,this.alerts.get(t.id)??[])}weight(t,e){return!t||!e?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,Math.abs(t/e)))).toFixed(2)}rem`}load(t){const e=T(t,"power");return t.status==="reporting"&&!it(t)?r`<b class="mut" title=${p("noLive")} role="img" aria-label=${p("noLive")}>–</b>`:t.status!=="reporting"||e===null?r`<b style="font-size:var(--sw-fs-sm);color:${t.status==="paused"?"var(--sw-text-3)":"var(--sw-warning-text)"}" title=${rt(F(t,"power"),"power")}>${t.status==="reporting"?p("noRead"):mt[t.status]}</b>`:r`<b class="num ${e===0?"zero":""}" style=${vt(t)?"color:var(--sw-text-3);font-weight:400":w} title=${Mt(t)||vt(t)?rt(F(t,"power"),"power"):w}>${e===0?"0":R(e)}<span class="u">kW</span></b>`}far(t){return!!this.data&&Oa(t,this.data.limits)}gapNode(t,e=!1){return r`<div class="node gap ${this.far(t)?"warn":""}" title=${p("gapWhat")}><span class="nm cut">${p("gap")}</span><b class="num">${R(t.gap)}<span class="u">kW</span></b>${e||t.pct===null?w:r`<small>${st(t.pct,1)}%</small>`}${It()}</div>`}readAt(t){return it(t)&&t.status!=="paused"?r`<small>${Mt(t)||vt(t)?Jt(t,t.powerReadAt):p("readAgo",{t:_s(t.powerReadAt)})}</small>`:w}render(){const t=Math.max(3,Math.min(12,Math.floor((this.bus.w||1e3)/(this.layout==="mid"?100:118))-1)),e=di(this.meters,this.params.get("board"),this.params.get("direct")==="1",t);if(!e)return this.unknown();if(this.layout==="phone")return this.phone(e);const{head:s,boards:n,leaves:a,grouped:o,open:i}=e,c=U(s,"power")??Math.max(...Vt(s,this.meters).map($=>Math.abs(T($,"power")??0)),.001),u=s.gap,l=Math.max(1,t-(o?1:a.length)),h=Math.max(1,Math.ceil(n.length/l)),d=this.busPage||Math.floor(Math.max(0,n.indexOf(i))/l)+1,m=n.slice((d-1)*l,d*l),f=m.length+(o?1:a.length)+(u?1:0),g=i===s?m.length:m.indexOf(i),v=r`<div class="main"><a class="node" href=${W(s.id)} data-s=${this.st(s)}><span class="nm">${s.name}</span>${this.load(s)}${this.readAt(s)}</a><span class="drop" style="--w:${this.weight(c,c)}"></span></div>`;return n.length?r`${this.bar(e,d,h)}${v}
      <div class="bus"></div>
      <div class="feeds" style="--n:${f}">${m.map($=>{const x=U($,"power"),k=Vt($,this.meters),y=Pa(Dn($,this.meters),this.alerts);return r`<div class="feed"><span class="wire ${x?"":"off"}" style="--w:${this.weight(x,c)}"><small class="num">${xe(x,c)}</small></span>
          <button class="node" type="button" aria-pressed=${$===i} data-s=${this.st($)} title=${this.sayBoard($,y)} @click=${()=>S(this,{board:$.id,direct:null})}><span class="nm cut">${$.name}</span>${this.load($)}<small class="cut">${y?r`<span class="bad">${p("badUnder",{n:y})}</span>`:p("metersN",{n:k.length})}</small></button></div>`})}${o?r`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>
          <button class="node" type="button" aria-pressed=${i===s} @click=${()=>S(this,{board:s.id,direct:"1"})}><span class="nm cut">${p("others")}</span><b class="num">${a.length}</b><small class="cut">${p("noBoard")}</small></button></div>`:a.map($=>r`<div class="feed"><span class="wire ${U($,"power")?"":"off"}" style="--w:${this.weight(U($,"power"),c)}"><small class="num">${xe(U($,"power"),c)}</small></span>
          <a class="node" href=${W($.id)} data-s=${this.st($)} title=${`${$.name}, ${$.whose}`}><span class="nm cut">${$.name}</span>${this.load($)}<small class="cut">${$.whose}</small></a></div>`)}${u?r`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(u)}</div>`:w}</div>
      <div class="link" style="--n:${f}">${g>=0?r`<i style="grid-column:${g+1};--w:${i===s?"0.12rem":this.weight(U(i,"power"),c)}"></i>`:w}</div>
      ${this.panel(i,e.kids,i!==s)}${this.source()}`:r`${this.bar(e,1,1)}${v}<span class="bus" style="block-size:0"></span>${this.panel(i,e.kids,!0)}${this.source()}`}unknown(){return r`<sw-state-panel state="empty" icon="route" data-no-tree heading=${p("noTree")} hint=${p(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?p("setTree"):""}
      @action=${()=>window.location.hash=lt.settings("meter-tree")}></sw-state-panel>`}bar({roots:t,head:e},s,n){const a=this.meters.find(i=>i.id===e.parent),o=i=>{const c=this.meters.find(u=>u.id===i.parent);return c?o(c):i};return t.length<2&&!a&&n<2?w:r`<div class="bar">${t.length>1?this.rows.menu({icon:"route",label:p("mains"),value:o(e).id,items:t.map(i=>({id:i.id,label:i.name})),pick:i=>S(this,{board:i,direct:null})}):w}
      ${a?r`<button class="linkbtn" type="button" @click=${()=>S(this,{board:e.id,direct:null})}><sw-icon name="chevronBack" size="14"></sw-icon>${a.name}</button>`:w}
      ${n>1?r`<sw-pager class="push" .page=${s} .pages=${n} @page-change=${i=>S(this,{bus:String(i.detail.page)})}></sw-pager>`:w}</div>`}source(){const t=this.data?.tree.not_placed??0;return r`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${p("treeFrom")}${t?r`<span>${t===1?p("leftOne"):p("leftN",{n:t})}</span>`:w}
      ${this.canManage?r`<a class="linkbtn" href=${lt.settings("meter-tree")}>${p("changeTree")}</a>`:w}</p>`}panel(t,e,s){const n=s?t.gap:null,a=e.length+(n?1:0),o=this.layout==="mid"?104:118,i=Math.max(1,Math.min(Math.ceil(a/Math.max(1,Math.floor(this.box.w/o))),Math.max(1,Math.floor(this.box.h/74)))),c=Math.max(1,Math.floor(this.box.w/o)),u={cols:Math.min(c,Math.ceil(a/i)),per:Math.min(a,c*i)},l=Math.min(256,Math.floor(this.box.h/i)),h=l>=112,d=l>=216,m=Math.max(...e.map($=>Math.abs(T($,"power")??0)),.001),f=Math.ceil(a/u.per),g=(Math.min(this.page,f)-1)*u.per,v=[...e.map($=>({k:$,gap:null})),...n?[{k:null,gap:n}]:[]].slice(g,g+u.per);return r`<div class="panel" data-mc-panel><div class="phead"><h2>${t.name}</h2>
        ${n?r`<span>${p("onBoard")} <b class="num">${R(n.own)}</b> kW</span><span>${p("sumUnder")} <b class="num">${R(n.sum)}</b> kW</span>${n.missing?r`<span class="bad">${se(n.missing)}</span>`:w}`:r`<span class=${t.status==="reporting"?"":"bad"}>${s?Rt(t,this.alerts.get(t.id)??[]):p("metersN",{n:e.length})}</span>`}
        <a class="linkbtn push" href=${W(t.id)}>${p("toMeter")}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${f>1?r`<sw-pager .page=${Math.min(this.page,f)} .pages=${f} @page-change=${$=>S(this,{page:String($.detail.page)})}></sw-pager>`:w}</div>
      <div class="kids">${this.box.h?r`<div class="cells" style="grid-template-columns:repeat(${u.cols},minmax(0,1fr));grid-auto-rows:${l}px">
        ${v.map(({k:$,gap:x})=>$?r`<div class="kid"><span class="wire ${T($,"power")?"":"off"}" style="--w:${this.weight(T($,"power"),m)}"></span>
            ${this.kid($,h,d)}</div>`:x?r`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(x,!0)}</div>`:w)}</div>`:w}</div></div>`}kid(t,e,s){const n=Vt(t,this.meters).length,a=[t.name,t.customer,Rt(t,this.alerts.get(t.id)??[]),Jt(t,t.powerReadAt)].filter(Boolean).join(", "),o=n?p("metersN",{n}):this.st(t)==="never"?p("al_never"):t.customer??" ",i=ps(t),c=r`<span class="nm cut">${t.name}</span>${this.load(t)}${e?r`<small class="cut">${o}</small>${it(t)?r`<span class="sp">${ls(ae(this.lines,[t.id]),84,s?40:24)}</span>`:w}`:w}${s&&i.length?r`<span class="amps num">${i.map(u=>r`<span><i class="key t${u}"></i>L${u}</span><span>${Tt(F(t,"current",u),"current",!0)}</span>`)}</span>`:w}`;return n?r`<button class="node" type="button" data-s=${this.st(t)} title=${a} @click=${()=>S(this,{board:t.id,direct:null},!0)}>${c}</button>`:r`<a class="node" href=${W(t.id)} data-s=${this.st(t)} title=${a}>${c}</a>`}phone({roots:t}){const s=this.meters.find(m=>m.id===this.params.get("board")&&Vt(m,this.meters).length)??t[0],n=Vt(s,this.meters),a=this.meters.find(m=>m.id===s.parent)??(s===t[0]?void 0:t[0]),o=U(s,"power"),i=s.gap,c=Math.max(...n.map(m=>Math.abs(T(m,"power")??0)),.001),u=[...n.map(m=>({k:m})),...i?[{k:null}]:[]],l=Math.max(3,Math.floor((this.box.h||420)/(3.6*At()))),h=Math.ceil(u.length/l),d=Math.min(this.page,h);return r`<div class="main"><a class="node" href=${W(s.id)} data-s=${this.st(s)}><span class="nm">${s.name}</span>${this.load(s)}${this.readAt(s)}</a></div>
      <div class="kids tree">${u.slice((d-1)*l,d*l).map(({k:m})=>{if(!m)return i?r`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${this.far(i)?"warn":""}"><span class="nm">${p("gap")}</span>${It()}<b class="num">${R(i.gap)}<span class="u">kW</span></b></div></div>`:w;const f=this.st(m),g=T(m,"power"),v=Vt(m,this.meters).length,$=v?`${xe(g,o)}, ${p("metersN",{n:v})}`:f==="never"?p("al_never"):m.whose,x=r`<span class="nm" title=${`${m.name}, ${$}`}><span class="cut">${m.name}</span><small class="cut">${$}</small></span>${f==="alert"?r`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${Ue(this.alerts.get(m.id)??[])}></sw-icon>`:w}${this.load(m)}`;return r`<div class="branch"><i class=${T(m,"power")?"":"off"} style="--w:${this.weight(T(m,"power"),c)}"></i>${v?r`<button class="node" type="button" data-s=${f} @click=${()=>S(this,{board:m.id,direct:null},!0)}>${x}</button>`:r`<a class="node" href=${W(m.id)} data-s=${f}>${x}</a>`}</div>`})}</div>
      ${this.source()}
      <div class="foot">${a?r`<button class="linkbtn" type="button" @click=${()=>S(this,{board:a===t[0]?null:a.id},!0)}><sw-icon name="chevronBack" size="14"></sw-icon>${a===t[0]?p("allBoards"):a.name}</button>`:t.length>1?this.rows.menu({icon:"route",label:p("mains"),value:s.id,items:t.map(m=>({id:m.id,label:m.name})),pick:m=>S(this,{board:m})}):r`<span></span>`}
        ${h>1?r`<sw-pager .page=${d} .pages=${h} @page-change=${m=>S(this,{page:String(m.detail.page)})}></sw-pager>`:w}</div>`}};$t.styles=[yt,qt,ot`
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
    `];Ut([_({attribute:!1})],$t.prototype,"data",2);Ut([_({attribute:!1})],$t.prototype,"lines",2);Ut([_({type:Boolean})],$t.prototype,"canManage",2);Ut([_({attribute:!1})],$t.prototype,"params",2);Ut([_()],$t.prototype,"layout",2);Ut([j()],$t.prototype,"page",2);Ut([j()],$t.prototype,"busPage",2);$t=Ut([ct("mc-diagram")],$t);const Ea="sw.elec.diagram";function Re(t){const e=t.get("tree");if(e==="one"||e!=="whole"&&t.get("board"))return"one";if(e==="whole")return"whole";try{return localStorage.getItem(Ea)==="one"?"one":"whole"}catch{return"whole"}}function mi(t){try{localStorage.setItem(Ea,t)}catch{}}const Ta=106,aa=88,ui=t=>t<Ta?2.4:8,ws=12,wi=11,As=16,le=12,fs=21,fi=t=>/[\u2066-\u2069]/.test(t)?0:/[.,:'\s]/.test(t)?.28:/\d/.test(t)?.575:/[\u05D5\u05D9\u05DF]/.test(t)?.31:/[\u05D2\u05D6\u05E0]/.test(t)?.42:t==="ש"?.8:/[\u05D0-\u05EA]/.test(t)?.62:/[ijlt]/.test(t)?.36:t==="m"?.9:/[a-z]/.test(t)?.57:t==="W"?.9:t==="/"?.42:.75,K=(t,e=ws)=>[...t].reduce((s,n)=>s+fi(n),0)*e,ja=(t,e,s=1.2)=>t-2-s*e;function gs({load:t,part:e,words:s},n,a,o,i){const c=s[s.length-1]??"",u=e?[[c,e],["",e]]:s.map(d=>[d,""]),l=K(t,n)+a,h=d=>u.map(([m,f])=>({load:!0,unit:d,word:m,part:f,sign:!1,w:l+(d?fs:0)+K([m,f].filter(Boolean).join(" "),wi)+o}));return[...i?h(!0):[],...h(!1),{load:!0,unit:!1,word:"",part:"",sign:!0,w:l+le},{load:!1,unit:!1,word:"",part:"",sign:!0,w:le}]}const vs=t=>t<4?0:9;function $s(t,e,s,n=As,a=!0){const o=gs(e,n,s,vs(s),a);return o.find(i=>i.w<=t)??o[o.length-1]}function gi(t,e){const s=K(e,As),n={word:"",part:"",sign:!1};return s+fs<=t?{...n,load:!0,unit:!0,w:s+fs}:s<=t?{...n,load:!0,unit:!1,w:s}:{...n,load:!1,unit:!1,sign:!0,w:le}}function na(t,e,s,n,a){const o=g=>g?K(g)+e:0,i=s.length?s:[""],c=i[i.length-1],u=a&&!a.part,l=a?gs(a,ws,e,vs(e),!0):[],h=l.filter(g=>g.unit),d=a?.part?gs({...a,part:""},ws,e,vs(e),!0).filter(g=>g.unit):[];for(const g of i){const v=t-o(g);if(!a||!u)for(const x of n){const k=d.find(y=>K(x)+e+y.w<=v);if(a?k:K(x)<=v)return{since:g,words:x,sum:k??null,sign:!1}}const $=h.find(x=>x.w<=v);if($)return{since:g,words:u?n.find(x=>K(x)+e+$.w<=v)??"":"",sum:$,sign:!1}}const m=t-o(c),f=l.find(g=>g.w<=m);return(a?f:le<=m)?{since:c,words:"",sum:f??null,sign:!a}:{since:null,words:"",sum:a&&(l.find(g=>g.w<=t-13-e)??l[l.length-1]),sign:!a}}const as=(t,e)=>e.find(s=>K(s)<=t)??null;function vi(t){const e=new Set(t.map(c=>c.id)),s=c=>c.parent&&e.has(c.parent)?c.parent:null,n=new Map;for(const c of t){const u=s(c);u&&n.set(u,[...n.get(u)??[],c])}const a=c=>{const u=n.get(c.id)??[],l=u.filter(h=>n.has(h.id)).map(a);return{m:c,subs:l,leaves:u.filter(h=>!n.has(h.id)),under:[...u,...l.flatMap(h=>h.under)]}},o=t.filter(c=>!s(c)),i=o.filter(c=>!n.has(c.id));return{roots:o.filter(c=>n.has(c.id)).map(a),tops:i.filter(c=>c.placed),loose:i.filter(c=>!c.placed),folded:new Map}}const ia=t=>{const e=s=>1+Math.max(0,...s.subs.map(e));return Math.max(0,...t.roots.map(e))};function $i(t,e){const s=new Map,n=(a,o)=>o>1?{...a,subs:a.subs.map(i=>n(i,o-1))}:(a.subs.forEach(i=>s.set(i.m.id,i.under.length)),{...a,subs:[],leaves:[...a.subs.map(i=>i.m),...a.leaves]});return{...t,roots:t.roots.map(a=>n(a,e)),folded:s}}function ut(t){const e=U(t,"power");return e!==null?{value:e,worked:!1}:t.below&&t.below.load!==null?{value:t.below.load,worked:t.below.worked}:{value:t.status==="reporting"?T(t,"power"):null,worked:!1}}function Na(t,e){const s=U(t,"power")??t.below?.load??null,n=e&&U(e,"power");return s===null||n===null?null:{kw:s,of:n}}const bi=86,Ia=t=>t-bi-16+E,Ie=(t,e)=>Math.max(1,Math.floor(Ia(t)/(e+E)));function xi(t,e,s,n,a){const o=Math.ceil(t/e),i=o<=Ie(s,n)?Math.max(o,Ie(s,a)):Ie(s,a);return{rows:i,each:Math.min(a,Math.floor(Ia(s)/Math.min(o,i))-E)}}const E=4,Be=300,Gt=10,Ls=(t,e,s)=>t.head[e?s.has(e)?2:1:0];function Ca(t){const e=new Set,s=(n,a)=>{n.subs.length||e.add(a),n.subs.forEach(o=>s(o,a+1))};return t.roots.forEach(n=>s(n,0)),e}const We=1.25;function Da(t,e,s,n,a,o){const i=e-Ls(s,n,a)-s.drop,c=o?o.get(t.m.id)??[]:t.leaves,u=[];for(const d of t.subs){if(o&&![d,...Ve(d)].some(f=>o.has(f.m.id)))continue;const m=Da(d,i,s,n+1,a,o);if(!m)return null;u.push(m)}const l=Math.floor((i+E)/(s.h+E));if(c.length&&l<1)return null;const h=c.length?Math.ceil(c.length/l):0;return{b:t,subs:u,leaves:[...c],cols:h,wide:1,again:!!o&&c.length>0&&c[0]!==t.leaves[0]}}const Ve=t=>t.subs.flatMap(e=>[e,...Ve(e)]),yi=t=>t.subs.length+(t.cols?1:0),Rs=(t,e)=>t.subs.length?t.subs.reduce((s,n)=>s+Rs(n,e),0)+(t.cols?oa(t.cols,e)*We:0)+Gt*(yi(t)-1):Math.max(t.b?84:0,oa(t.cols,e)),oa=(t,e)=>t*e.w+(t-1)*E;function Ce(t,e,s,n,a){const o=[],i=Ca(t);for(const l of t.roots){if(a&&![l,...Ve(l)].some(d=>a.has(d.m.id)))continue;const h=Da(l,s,n,0,i,a);if(!h)return null;o.push(h)}const c=a?a.get(Ua)??[]:t.tops;if(c.length){const l=Math.max(1,Math.floor((s+E)/(n.h+E))),h=Math.ceil(c.length/l);o.push({b:null,subs:[],leaves:[...c],cols:h,wide:h,again:!1})}return o.reduce((l,h)=>l+Rs(h,n),0)+Gt*Math.max(0,o.length-1)<=e?o:null}const bs=t=>t.cols?Math.ceil(t.leaves.length/t.cols):0;function ki(t,e,s,n){let a=60;const o=(i,c,u)=>{const l=i.b?c-Ls(s,u,n)-s.drop:c,h=bs(i);h&&(a=Math.min(a,Math.floor((l+E)/h)-E)),i.subs.forEach(d=>o(d,l,u+1))};return t.forEach(i=>o(i,e,0)),Math.max(s.h,a)}function zi(t,e,s){const n=[],a=i=>{i.cols&&n.push(i),i.subs.forEach(a)};t.forEach(a);const o=()=>t.reduce((i,c)=>i+Rs(c,s),0)+Gt*Math.max(0,t.length-1);for(let i=0;i<40;i+=1){const c=Math.max(...n.map(bs)),u=n.filter(l=>bs(l)===c);if(c<5)return;if(u.forEach(l=>l.cols+=1),o()>e){u.forEach(l=>l.cols-=1);return}}}const qa=t=>t.wide=Math.max(1,t.cols*(t.subs.length?We:1)+t.subs.reduce((e,s)=>e+qa(s),0));function ra(t,e,s,n){if(!(t.roots.length||t.tops.length)||e<200||s<120)return null;const a=Ca(t),o=(l,h)=>{for(const d of l)zi(d,e,h);return l.flat().forEach(qa),{pages:l,size:h,h:Math.min(...l.map(d=>ki(d,s,h,a))),low:a}};for(const l of n){const h=Ce(t,e,s,l,null);if(h)return o([h],l)}const i=n.map(l=>({s:l,pages:Mi(t,e,s,l)})).filter(l=>l.pages.length),c=Math.min(...i.map(l=>l.pages.length)),u=i.find(l=>l.pages.length===c);return u?o(u.pages,u.s):null}const Ua="";function Mi(t,e,s,n){const a=t.roots.flatMap(l=>[l,...Ve(l)]).filter(l=>l.leaves.length).map(l=>({id:l.m.id,leaves:l.leaves}));t.tops.length&&a.push({id:Ua,leaves:t.tops});const o=[];let i=new Map,c=null;const u=()=>{c&&o.push(c),i=new Map,c=null};for(const l of a){let h=l.leaves;for(;h.length;){const d=new Map(i).set(l.id,h),m=Ce(t,e,s,n,d);if(m){i=d,c=m;break}if(i.size){u();continue}let f=h.length-1;for(;f>1&&!Ce(t,e,s,n,new Map([[l.id,h.slice(0,f)]]));)f-=1;if(c=f>0?Ce(t,e,s,n,new Map([[l.id,h.slice(0,f)]])):null,!c)return[];u(),h=h.slice(f)}}return u(),o}const _i={ArrowLeft:["x",-1],ArrowRight:["x",1],ArrowUp:["y",-1],ArrowDown:["y",1]},Oi=(t,e)=>Math.max(0,e.from-t.to,t.from-e.to),la=t=>(t.from+t.to)/2;function Pi(t,e,s){const n=_i[s];if(!n)return-1;const[a,o]=n,i=a==="x"?"y":"x";let c=-1,u=1/0;return e.forEach((l,h)=>{const d=o>0?l[a].from-t[a].to:t[a].from-l[a].to;if(d<-1)return;const m=Oi(t[i],l[i]),f=(m?1e6:0)+d+3*m+Math.abs(la(l[i])-la(t[i]))/100;f<u&&(u=f,c=h)}),c}const ca=t=>{const e=(t.closest(".hd")??t).getBoundingClientRect();return{x:{from:e.left,to:e.right},y:{from:e.top,to:e.bottom}}};function Si(t,e){if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const s=e.target.closest(".nm, .lf, .solo");if(!s)return;const n=[...t.querySelectorAll(".nm, .lf")],a=s.matches(".solo")?s.closest(".hd")?.querySelector(".nm")??s:s,o=n.filter(c=>c!==a),i=e.key==="Home"?n[0]:e.key==="End"?n.at(-1):o[Pi(ca(a),o.map(ca),e.key)];i&&(e.preventDefault(),i.focus())}const ns=14,Ba=ot`
  .lf {
    display: grid;
    align-content: center;
    justify-items: center;
    box-sizing: border-box;
    min-inline-size: 0;
    min-block-size: 0;
    padding: 0 0.2rem;
    border: thin solid var(--sw-border-strong);
    border-radius: var(--sw-r-xs, 0.45rem);
    background: var(--sw-surface);
    color: var(--sw-text);
    line-height: 1.2;
    text-align: center;
    text-decoration: none;
  }
  .lf .cut {
    max-inline-size: 100%;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
  }
  .lf b {
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
  }
  /* one line: when the letters are larger than the tile counted on, "kW" goes to a second line, which is not shown, and the number stays whole */
  .lf > b.num {
    max-inline-size: 100%;
    max-block-size: 1.2em;
    overflow: hidden;
    white-space: normal; /* .num keeps its words together, and a part of the unit was seen */
  }
  .lf .u,
  .hd .u {
    font-size: 0.8em;
  }
  .lf .u {
    margin-inline-start: 0; /* a space of the text is there, so that what is seen is a part of the name of the tile */
  }
  .lf b.word {
    max-inline-size: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-warning-text);
  }
  .lf[data-s='alert'] {
    border-color: var(--sw-warning);
  }
  .lf[data-s='silent'] {
    border-color: var(--sw-warning);
    background: var(--sw-warning-soft);
  }
  .lf.loose {
    border-style: dashed;
    background: transparent;
  }
  /* a board folded into a tile: a thicker foot, as the line its own meters hang from */
  .lf.board {
    border-block-end: 0.2rem solid var(--mc-line);
    font: inherit;
    cursor: pointer;
    container-type: inline-size;
  }
  @container (max-width: 4.5rem) {
    .lf .many sw-icon {
      display: none;
    }
  }
  .lf .two,
  .lf .many {
    display: flex;
    align-items: center;
    gap: 0.35rem;
  }
  .lf .many {
    gap: 0.1rem;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
  }
  .lf[data-slim] .two {
    --g: 0.15rem;
  }
  /* whole or not at all, as in the lines of an open board (whole-styles.ts) */
  .lf .two {
    --g: 0.35rem;
    gap: 3rem var(--g);
    flex-wrap: wrap;
    justify-content: center;
    max-inline-size: 100%;
    max-block-size: 1.5rem;
    overflow: hidden;
  }
  .lf[data-slim] .calc {
    padding: 0;
    background: none;
  }
  .sum {
    display: inline-flex;
    align-items: baseline;
    gap: var(--g, 0.5rem);
  }
  .calc.sign {
    align-self: center;
    display: inline-flex;
    padding: 0;
    background: none;
  }
  .calc.sign:has([name='warning']) {
    color: var(--sw-warning-text);
  }
  /* a sum that has no room after all (whole.ts, 'guard'): the sign alone */
  .sum > .lost,
  .sum[data-lost] > :not(.lost) {
    display: none;
  }
  .sum[data-lost] > .lost {
    display: inline-flex;
  }
  .lf:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.08rem;
  }
  @media (hover: hover) and (pointer: fine) {
    .lf:hover {
      background: var(--sw-surface-2);
      border-color: var(--mc-1);
    }
    .lf[data-s='silent']:hover {
      background: color-mix(in oklab, var(--sw-warning-soft) 80%, var(--sw-surface-3));
    }
  }
`;function xs(t,e,s,{unit:n=!1,loose:a=!1,tab:o=!0}={}){const i=T(t,"power"),c=t.status!=="reporting"?t.status==="stale"&&!n?z("silent"):mt[t.status]:it(t)?i===null?p("noRead"):null:"",u=c&&!s.includes(c)?s.replace(t.name,()=>`${t.name||"–"}, ${c}`):i===0&&c===null?s.replace(`${R(0)} kW`,"0 kW"):s;return r`<a class="lf ${a?"loose":""}" href=${W(t.id)} tabindex=${o?w:"-1"} data-s=${e} data-leaf=${t.id} title=${s} aria-label=${u}><span class="cut" dir="auto">${t.name||"–"}</span> ${c===""?r`<b class="mut">–</b>`:c!==null?r`<b class="word" style=${t.status==="paused"?"color:var(--sw-text-3)":w}>${c}</b>`:r`<b class="num ${i===0?"zero":""}" style=${vt(t)||Mt(t)?"color:var(--sw-text-3);font-weight:400":w}>${i===0?"0":R(i)}${n?r` <span class="u">kW</span>`:w}</b>`}</a>`}function Ai(t,e,s,n,a,o,i){const{value:c,worked:u}=ut(t),l=ja(s,At(),.4),h=s<aa?2.4:5.6,d=R(c),m=u?ge(t):null,f=m&&$s(l,m,h,ns,!1),g=K(d,ns)<=l,v=f?f.w:g?K(d,ns):le,$=!Pt(t)&&v+h+13+K(String(e))<=l;return r`<button type="button" class="lf board" tabindex=${i?w:"-1"} data-s=${n} data-leaf=${t.id} data-folded ?data-slim=${s<aa} title=${a} aria-label=${a} @click=${o}><span class="cut" dir="auto">${t.name||"–"}</span><span class="two"><span class="sum">${(f?f.load:g)?r`<b class="num ${c===null?"mut":""}">${d}</b>`:w}${f?ys(t,f):g?w:ht(a,!1)}${ht(a,!!Pt(t),!0)}</span>${$?r`<span class="many num"><sw-icon name="route" size="11"></sw-icon>${e}</span>`:w}</span></button>`}const Lt=(t,e)=>Os(e,t.alerts.get(e.id)??[]),Li=t=>t.customer??(t.accounts.length>1?t.whose:null),ne=(t,e)=>{const s=T(e,"power");return[e.name,s!==null&&e.status==="reporting"?`${R(s)} kW`:null,Rt(e,t.alerts.get(e.id)??[]),Jt(e,e.powerReadAt),Li(e)].filter(Boolean).join(", ")},St=({value:t,worked:e})=>t===null?"":`${R(t)} kW${e?` (${p("calc")})`:""}`,Pt=t=>ut(t).worked&&t.below&&t.below.measured<t.below.count?t.below:null,ye=({measured:t,count:e})=>z("measured",{ok:t,n:e});function ge(t,e=!1){const{value:s}=ut(t),n=e?null:Pt(t);return s===null?null:{load:R(s),part:n?`${n.measured}/${n.count}`:"",words:[p("calc"),p("calcShort")]}}const ht=(t,e,s=!1)=>r`<span class="calc sign ${s?"lost":""}" title=${t}><sw-icon name=${e?"warning":"info"} size="12"></sw-icon></span>`;function ys(t,e){const s=Pt(t),n=[e.load?p("calc"):St(ut(t)),s&&ye(s)].filter(Boolean).join(". ");return e.sign?ht(n,!!s):r`<span class="calc" ?data-part=${!!e.part} title=${n}>${e.word}${e.word&&e.part?" ":""}${e.part?r`<bdi class="num">${e.part}</bdi>`:w}</span>`}const Wa=(t,e)=>Pa(e.under,t.alerts),Ri=t=>t===1?z("lacks1"):z("lacks",{n:t});function Fa({m:t}){const e=t.powerReadAt?Et(t.powerReadAt):"",{count:s,measured:n}=t.below??{count:0,measured:0},a=n===s;return{since:e?z("since",{t:e}):z("never"),sinceShort:e?z("sinceShort",{t:e}):z("never"),sinceDay:e.includes(" ")?z("sinceShort",{t:e.split(" ")[0]}):"",under:n?a?s===1?z("measuredOne"):z("measuredAll",{n:s}):z("measured",{ok:n,n:s}):z("measuredNone"),short:a?z("measuredShort",{n:s}):z("measuredPart",{ok:n,n:s}),tiny:a?z("measuredTiny",{n:s}):z("measuredPart",{ok:n,n:s})}}const Ei=(t,e,s)=>{const n=Pt(e);return`${[ne(t,e),ut(e).worked&&St(ut(e)),n&&ye(n)].filter(Boolean).join(", ")}. ${z("folded",{m:Zt(s)})}`},Ha=(t,e)=>!t||!e?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,Math.abs(t/e)))).toFixed(2)}rem`,Ti="_loose",Me=14,_e=50,ve=40,Ee=36,da=30,is=6;function ha(t,e){const s=[],n=(a,o,i,c,u)=>{const l=a.subs.length>0&&a.leaves.length>0;s.push({kind:"board",id:a.m.id,b:a,up:o,depth:i,rails:c,last:u,leaves:l||!a.leaves.length?[]:a.leaves});const h=i?[...c,!u]:c,d=e||a.leaves.length===1;a.subs.forEach((m,f)=>n(m,a.m,i+1,h,!l&&f===a.subs.length-1)),l&&(d?a.leaves.forEach((m,f)=>s.push({kind:"leaf",id:m.id,m,depth:i+1,rails:h,last:f===a.leaves.length-1})):s.push({kind:"direct",id:`${a.m.id}+`,depth:i+1,rails:h,last:!0,leaves:a.leaves}))};return t.roots.forEach(a=>n(a,null,0,[],!0)),t.tops.forEach(a=>s.push({kind:"leaf",id:a.id,m:a,depth:0,rails:[],last:!0})),t.loose.length&&s.push({kind:"loose",id:Ti,depth:0,rails:[],last:!0,leaves:t.loose}),s}const ji=t=>t.kind==="leaf"?1:t.kind==="hidden"?t.n:t.leaves.length+(t.kind==="board"?1:0),ks=t=>t.reduce((e,s)=>e+ji(s),0);function Ni(t,e){const s=new Set([e]);let n=t[e].depth;for(let a=e-1;a>=0&&n>0;a-=1)t[a].depth<n&&(s.add(a),n=t[a].depth);return t.forEach((a,o)=>(a.kind==="loose"||o===0)&&s.add(o)),s}function Ii(t,e,s,n,a){if(t.length<=n)return[...t];const o=new Set(s),i=t.map((d,m)=>m).filter(d=>!o.has(d)).sort((d,m)=>(a?t[d].depth-t[m].depth:0)||Math.abs(d-e)-Math.abs(m-e)),c=t.map((d,m)=>t.reduce((f,g,v)=>v<m&&g.depth<d.depth?v:f,-1));for(;o.size<n-2;){const d=i.findIndex(m=>c[m]===-1||o.has(c[m]));if(d<0)break;o.add(i.splice(d,1)[0])}const u=[];let l=[];const h=()=>{const d=Math.min(...l.map(f=>f.depth)),m=l.filter(f=>f.depth===d).pop();m&&l.length===1?u.push(m):m&&u.push({kind:"hidden",id:`hidden${u.length}`,n:ks(l),depth:d,rails:m.rails,last:m.last}),l=[]};return t.forEach((d,m)=>{o.has(m)?(h(),u.push(d)):l.push(d)}),h(),u}function Ci(t,e,s,n,a){const o=t[e],i=o.leaves.length,c=Math.max(3,Math.floor((s-(o.depth+1)*Me+E)/(78+E))),u=(v,$=0)=>{const x=a+($?1:0),k=Math.ceil((i+x)/c),y=n-v.length*ve-is+E,M=k*(da+E)<=y;return{here:v,rest:$,cols:c,per:M?i:c*Math.max(1,Math.floor((y-_e)/(Ee+E)))-x,grow:M?Math.min(46,Math.floor(y/k)-E):Ee}},l=v=>Math.min(Math.ceil(v/c)*(da+E),Ee+E+_e)+is-E,h=()=>{const v=n<Be?[]:t.filter(x=>x.kind==="loose"&&x!==o),$=n-(1+v.length)*ve>=l(i+a+1)?[o,...v]:[o];return u($,ks(t)-ks($))};if(n<Be)return h();const d=Math.ceil((i+a)/c),m=l(i+a),f=Ni(t,e),g=f.size+2;for(let v=Math.max(g,Math.floor((n-d*(Ee+E)-is+E)/ve));v>=g;v-=1){const $=Ii(t,e,f,v,o.kind==="loose");if(n-$.length*ve>=m)return u($)}return h()}var Di=Object.defineProperty,qi=Object.getOwnPropertyDescriptor,de=(t,e,s,n)=>{for(var a=n>1?void 0:n?qi(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Di(e,s,a),a};let Ct=class extends wt{constructor(){super(...arguments),this.data=null,this.forest=null,this.params=new URLSearchParams,this.canManage=!1,this.leafPage=1,this.box=new Nt(this,".rows")}willUpdate(t){const e=t.get("params");e&&e.get("open")!==this.params.get("open")&&(this.leafPage=1)}updated(t){const e=t.get("params")?.get("open"),s=this.params.get("open");if(e===void 0||e===s)return;const n=s??e;n&&ke(this.renderRoot.querySelector(`[data-row="${CSS.escape(n)}"] > .n`))}turn(t){S(this,{open:t,page:this.params.get("page")})}render(){const{data:t,forest:e}=this;return!t||!e?w:r`<div class="rows" data-rows>${this.box.h?this.rows(e,t):w}</div>`}rows(t,e){const{w:s,h:n}=this.box,a=this.params.get("open")??"",o=Math.max(.001,...t.roots.map(y=>Math.abs(ut(y.m).value??0))),i=38;let c=ha(t,!0);(a||c.length*i>n)&&(c=ha(t,a.endsWith("+")?!1:c.length*i<=n&&!a));const u=c.findIndex(y=>y.id===a&&"leaves"in y&&y.leaves.length),l=u<0?null:c[u];if(!l){const y=c.length*i>n,M=y&&n>=Be?c.filter(q=>q.kind==="loose"):[];M.length&&(c=c.filter(q=>q.kind!=="loose"));const A=y?Math.max(1,Math.floor((n-_e)/i)-M.length):c.length,C=y?Math.ceil(c.length/A):1,D=Math.min(C,Math.max(1,Number(this.params.get("page"))||1)),B=Math.min(50,Math.floor((n-(y?_e:0))/Math.max(A+M.length,1)));return r`${Hs([...c.slice((D-1)*A,D*A),...M],q=>q.id,q=>this.row(q,B,e,o,!1))}
        ${!t.roots.length&&!t.tops.length?r`<sw-state-panel compact state="empty" icon="route" data-no-tree heading=${p("noTree")} hint=${p(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?p("setTree"):""} @action=${()=>window.location.hash=lt.settings("meter-tree")}></sw-state-panel>`:w}
        ${C>1?r`<div class="foot"><sw-pager .page=${D} .pages=${C} @page-change=${q=>S(this,{page:String(q.detail.page)})}></sw-pager></div>`:w}`}const h=l.kind==="direct"||l.kind==="loose"&&!this.canManage?0:1,{here:d,rest:m,cols:f,per:g,grow:v}=Ci(c,u,s,n,h),$=ve,x=Math.ceil(l.leaves.length/g),k=Math.min(this.leafPage,x);return r`${Hs(d,y=>y.id,y=>r`${this.row(y,$,e,o,y.id===a)}${y.id!==a?w:r`<div class="r" data-open-list style="--d:${l.depth+1};padding-block:0.125rem 0.25rem">${this.rails(l,!0)}
        <div class="cells" style="grid-template-columns:repeat(${f},minmax(0,1fr));grid-auto-rows:${v}px">${l.leaves.slice((k-1)*g,k*g).map(M=>xs(M,Lt(e,M),ne(e,M),{loose:l.kind==="loose"}))}${l.kind==="board"?r`<a class="lf to" href=${W(l.b.m.id)}>${p("toMeter")}</a>`:l.kind==="loose"&&this.canManage?r`<a class="lf to main" href=${lt.settings("meter-tree")} data-place>${z("place")}</a>`:w}${m?r`<button class="lf to" type="button" data-rest @click=${()=>this.turn(null)}>${z("more",{n:m})}</button>`:w}</div>
        ${x>1?r`<div class="foot"><sw-pager .page=${k} .pages=${x} @page-change=${M=>this.leafPage=M.detail.page}></sw-pager></div>`:w}</div>`}`)}`}rails(t,e=!1){const s=n=>`inset-inline-start:${(n-1)*Me+4}px`;return r`${t.rails.map((n,a)=>n?r`<i class="v" style=${s(a+1)}></i>`:w)}${t.depth?e?t.last?w:r`<i class="v" style=${s(t.depth)}></i>`:r`<i class="v ${t.last?"end":""}" style=${s(t.depth)}></i>`:w}`}row(t,e,s,n,a){const o=A=>t.depth?r`<i class="h" style="inset-inline-start:${(t.depth-1)*Me+4}px;--w:${Ha(A,n)}"></i>`:w,i=(A,C=null)=>r`<div class="r" data-row=${t.id} style="--d:${t.depth};block-size:${e}px">${this.rails(t)}${o(C)}${A}</div>`,c=A=>this.turn(a?null:A),u=r`<sw-icon name=${a?"chevronUp":"chevronDown"} size="15"></sw-icon>`;if(t.kind==="hidden")return i(r`<button class="n quiet" type="button" @click=${()=>this.turn(null)}><span class="t">${z("more",{n:t.n})}</span></button>`);if(t.kind==="loose")return i(r`<button class="n quiet" type="button" data-loose aria-expanded=${a} @click=${()=>c(t.id)}><span class="t">${z("loose")}</span><b class="num">${t.leaves.length}</b>${u}</button>`);if(t.kind==="direct")return i(r`<button class="n" type="button" aria-expanded=${a} @click=${()=>c(t.id)}><span class="t"><span class="cut">${z("directN",{n:t.leaves.length})}</span></span>${u}</button>`,Math.max(0,...t.leaves.map(A=>Math.abs(U(A,"power")??0))));if(t.kind==="leaf"){const A=T(t.m,"power");return i(r`<a class="n" href=${W(t.m.id)} data-s=${Lt(s,t.m)} data-leaf=${t.m.id} title=${ne(s,t.m)}><span class="t"><span class="cut" dir="auto">${t.m.name}</span></span>${t.m.status==="reporting"&&A!==null?r`<b class="num">${R(A)}<span class="u">kW</span></b>`:r`<b class="bad" style="font-size:var(--sw-fs-sm)">${t.m.status==="reporting"?"–":mt[t.m.status]}</b>`}</a>`,A)}const{b:l,up:h}=t,d=ut(l.m),m=l.m.status==="stale"&&(d.worked||d.value===null),f=Wa(s,l),g=Na(l.m,h),v=g&&xe(g.kw,g.of),$=Fa(l),x=m?`${mt.stale}. ${$.short}`:[l.m.status!=="reporting"&&mt[l.m.status],Pt(l.m)?$.short:null,v&&`⁨${v}⁩`,Pt(l.m)?null:Zt(l.under.length),f?p("badUnder",{n:f}):null].filter(Boolean).join(", "),k=r`${m?r`<sw-icon class="bad" name="offline" size="16"></sw-icon>`:w}<span class="t"><span class="cut" dir="auto">${l.m.name}</span><small class="cut">${x}</small></span>${f&&!m?r`<sw-icon class="bad" name="warning" size="15"></sw-icon>`:w}${d.value===null?r`<b class="mut">–</b>`:r`${d.worked?It():w}<b class="num">${R(d.value)}<span class="u">kW</span></b>`}`,y=St(d),M=m?[`${l.m.name}: ${$.since}`,$.under,y].filter(Boolean).join(". "):[ne(s,l.m),d.worked&&y,x].filter(Boolean).join(", ");return i(t.leaves.length?r`<button class="n" type="button" ?data-root=${!t.depth} data-s=${Lt(s,l.m)} data-board=${l.m.id} aria-expanded=${a} aria-label="${z(a?"close":"open",{name:l.m.name})}. ${[y,x].filter(Boolean).join(", ")}" title=${M} @click=${()=>c(t.id)}>${k}${u}</button>`:r`<a class="n" ?data-root=${!t.depth} href=${W(l.m.id)} data-s=${Lt(s,l.m)} data-board=${l.m.id} title=${M}>${k}</a>`,d.value)}};Ct.styles=[yt,qt,Ba,ot`
      :host {
        --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
        display: flex;
        flex-direction: column;
      }
      .rows {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
      }
      .r {
        position: relative;
        box-sizing: border-box;
        padding-block: 0.125rem;
        padding-inline-start: calc(var(--d) * ${Me}px);
      }
      .r > i {
        position: absolute;
        background: var(--mc-line);
      }
      .r > i.v {
        inset-block-start: 0;
        inline-size: 0.16rem;
        block-size: 100%;
      }
      .r > i.v.end {
        block-size: 50%;
      }
      .r > i.h {
        inset-block-start: 50%;
        translate: 0 -50%;
        inline-size: ${Me-5}px;
        block-size: min(var(--w), 0.5rem);
      }
      .n {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        inline-size: 100%;
        block-size: 100%;
        min-inline-size: 0;
        padding: 0 var(--sw-s-3);
        border: thin solid var(--sw-border-strong);
        border-radius: var(--sw-r-sm);
        background: var(--sw-surface);
        color: var(--sw-text);
        font: inherit;
        text-align: start;
        text-decoration: none;
      }
      button.n {
        cursor: pointer;
      }
      .n:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: -0.1rem;
      }
      .n[data-root] {
        border-color: var(--mc-1);
      }
      .n[data-s='alert'] {
        border-color: var(--sw-warning);
      }
      .n[data-s='silent'] {
        border-color: var(--sw-warning);
        background: var(--sw-warning-soft);
      }
      .n[aria-expanded='true'] {
        border-color: var(--sw-accent);
        box-shadow: 0 0 0 0.06rem var(--sw-accent);
      }
      .n.quiet {
        border-style: dashed;
        background: transparent;
      }
      .n.quiet[aria-expanded='true'] {
        border-style: solid;
      }
      .t {
        flex: 1;
        display: grid;
        min-inline-size: 0;
        line-height: 1.2;
        font-size: var(--sw-fs-md);
      }
      .t small {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-2);
      }
      .n[data-s='silent'] small {
        color: var(--sw-warning-text);
      }
      .n b {
        flex: none;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      .n > sw-icon {
        color: var(--sw-text-3);
      }
      .n > sw-icon.bad {
        color: var(--sw-warning-text);
      }
      .cells {
        display: grid;
        gap: ${E}px;
      }
      .lf.to {
        border-color: transparent;
        background: var(--sw-surface-3);
        color: var(--sw-accent-text);
        font-size: var(--sw-fs-xs);
        font-weight: var(--sw-fw-semibold);
      }
      button.lf.to {
        font-family: inherit;
        cursor: pointer;
      }
      .lf.to.main {
        background: var(--sw-accent);
        color: var(--sw-text-inverse);
      }
      .foot {
        display: flex;
        justify-content: center;
        block-size: ${_e}px;
        align-items: center;
      }
    `];de([_({attribute:!1})],Ct.prototype,"data",2);de([_({attribute:!1})],Ct.prototype,"forest",2);de([_({attribute:!1})],Ct.prototype,"params",2);de([_({type:Boolean})],Ct.prototype,"canManage",2);de([j()],Ct.prototype,"leafPage",2);Ct=de([ct("mc-whole-phone")],Ct);const Ui=ot`
  :host {
    --mc-line: color-mix(in oklab, var(--mc-1) 78%, var(--sw-surface-3));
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
    gap: var(--sw-s-3);
    min-inline-size: 0;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .top sw-segmented {
    flex: none;
  }
  .count b {
    color: var(--sw-text);
    font-weight: var(--sw-fw-semibold);
  }
  .push {
    margin-inline-start: auto;
  }
  .src {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-inline-size: 0;
  }
  /* the way to change the tree keeps its width: the words beside it are cut instead, and alone it is not squeezed at all */
  .src > .linkbtn,
  .src[data-alone] {
    flex: none;
  }
  mc-diagram,
  mc-whole-phone {
    flex: 1 1 0;
    min-block-size: 0;
  }
  .stage > mc-whole-phone {
    block-size: 100%;
  }
  .stage {
    position: relative;
    flex: 1 1 0;
    min-block-size: 0;
    overflow: hidden;
  }
  .forest {
    display: flex;
    align-items: flex-start;
    block-size: 100%;
  }
  .block {
    min-inline-size: 0;
    display: flex;
    flex-direction: column;
  }
  .kids {
    display: flex;
    align-items: flex-start;
  }
  /* a meter that feeds others: its lower edge is the line everything under it hangs from */
  .hd {
    position: relative;
    box-sizing: border-box;
    display: grid;
    align-content: center;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.05rem;
    min-inline-size: 0;
    padding: 0 0.6rem 0.25rem;
    border: thin solid var(--sw-border-strong);
    border-block-end: 0;
    border-radius: var(--sw-r-sm) var(--sw-r-sm) 0.15rem 0.15rem;
    background: var(--sw-surface);
    line-height: 1.25;
  }
  .hd::after {
    content: '';
    position: absolute;
    inset-inline: -0.06rem;
    inset-block-end: 0;
    block-size: 0.3rem;
    border-radius: var(--sw-r-pill);
    background: var(--mc-line);
  }
  .hd[data-s='alert'] {
    border-color: var(--sw-warning);
  }
  .hd[data-s='silent'] {
    border-color: var(--sw-warning);
    background: var(--sw-warning-soft);
  }
  .hd .ln {
    display: flex;
    align-items: baseline;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    white-space: nowrap;
  }
  .hd .ln > * {
    flex: none;
  }
  .hd .ln > .cut {
    flex: 0 1000 auto; /* the name is the last to be cut */
  }
  .hd .ln > .nm {
    flex-shrink: 1;
  }
  .hd .ln.sub {
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
    --g: 0.5rem;
    gap: 3rem var(--g);
    /* whole or not at all: what has no room goes down to a line that is not shown, so no number is cut (whole-fit.ts says first what gives way) */
    flex-wrap: wrap;
    max-block-size: 1.5rem;
    overflow: hidden;
  }
  /* so that the first thing in the line can go down too */
  .hd .ln.sub::before {
    content: '';
    margin-inline-end: calc(-1 * var(--g));
  }
  .hd .ln.sub[data-only] > :not(.sum) {
    display: none;
  }
  .hd sw-icon {
    align-self: center;
  }
  .hd[data-slim] .ln.sub {
    --g: 0.15rem;
  }
  .hd[data-slim] .calc {
    padding: 0;
    background: none;
  }
  .nm {
    color: var(--sw-text);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    text-decoration: none;
  }
  /* the whole head is the way to the page of the meter */
  .nm::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .nm:focus-visible {
    outline: none;
  }
  .nm:focus-visible::before {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.08rem;
  }
  .hd b {
    font-size: var(--sw-fs-lg);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text);
  }
  .forest[data-tight] .hd b {
    font-size: var(--sw-fs-md);
  }
  .hd[data-rich] b {
    font-size: var(--sw-fs-3xl);
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
  .hd:is([data-rich], [data-root]):is([data-s='ok'], [data-s='late'], [data-s='old']) {
    border-color: var(--mc-1);
  }
  .hd[data-rich] .ln {
    align-items: center;
    gap: var(--sw-s-4);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .forest[data-tight] .hd[data-rich] b {
    font-size: var(--sw-fs-2xl);
  }
  .forest[data-tight] .hd {
    padding-inline: var(--sw-s-2);
  }
  .off {
    color: var(--sw-warning-text);
    font-weight: var(--sw-fw-semibold);
  }
  .solo {
    position: relative;
    z-index: 1;
    align-self: center;
    margin: -0.3rem auto -0.3rem 0;
    margin-inline: auto -0.4rem;
    display: grid;
    place-items: center;
    inline-size: 1.75rem;
    block-size: 1.75rem;
    padding: 0;
    border: 0;
    border-radius: var(--sw-r-sm);
    background: transparent;
    color: var(--sw-text-3);
    cursor: pointer;
  }
  .solo[data-tight] {
    inline-size: 1.5rem;
    margin-inline: auto -0.45rem;
  }
  .ln:has(> .solo[data-tight]) {
    gap: 0.15rem;
  }
  .solo:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
  }
  @media (hover: hover) and (pointer: fine) {
    .solo:hover {
      background: var(--sw-surface-3);
      color: var(--sw-accent-text);
    }
    .hd:hover {
      background: var(--sw-surface-2);
    }
    .hd[data-s='silent']:hover {
      background: color-mix(in oklab, var(--sw-warning-soft) 80%, var(--sw-surface-3));
    }
  }
  /* pointing at a meter marks the way up to the top */
  .block:has(:is(.lf, .nm, .solo):is(:hover, :focus-visible)) > .hd {
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 0.06rem var(--sw-accent);
  }
  .wire {
    flex: none;
    align-self: center;
    inline-size: var(--w);
    background: var(--mc-line);
  }
  .ticks {
    display: grid;
  }
  .ticks i {
    justify-self: center;
    inline-size: 0.12rem;
    background: var(--mc-line);
  }
  .cells {
    display: grid;
    gap: ${E}px;
  }
  /* ---- the meters nobody placed */
  .box {
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    padding: var(--sw-s-2);
    border: 0.09rem dashed var(--sw-border-strong);
    border-radius: var(--sw-r-md);
    background: color-mix(in oklab, var(--sw-surface) 45%, transparent);
  }
  .box h2 {
    display: flex;
    align-items: baseline;
    gap: var(--sw-s-2);
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    white-space: nowrap;
  }
  .box h2 .n {
    font-size: var(--sw-fs-xl);
  }
  .box .act {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--sw-s-1);
    box-sizing: border-box;
    min-block-size: var(--sw-ctl-h-md);
    padding: 0 var(--sw-s-3);
    border: thin solid var(--sw-border);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-accent-text);
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    text-decoration: none;
    white-space: nowrap;
    cursor: pointer;
  }
  .btn.main {
    background: var(--sw-accent);
    border-color: transparent;
    color: var(--sw-text-inverse);
  }
  .btn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.12rem;
  }
  .side {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 0;
  }
  .strip {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    flex-direction: row;
    align-items: center;
    gap: var(--sw-s-3);
  }
  .strip h2 {
    flex: none;
  }
  .strip .names {
    flex: 1 1 0;
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .over {
    position: absolute;
    inset-inline: 0;
    z-index: 2;
    background: var(--sw-surface);
    border-style: solid;
    border-width: thin;
    box-shadow: var(--sw-shadow-2);
  }
  .over .act {
    justify-content: space-between;
  }
`;var Bi=Object.defineProperty,Wi=Object.getOwnPropertyDescriptor,Bt=(t,e,s,n)=>{for(var a=n>1?void 0:n?Wi(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Bi(e,s,a),a};const Va=([t,e])=>({w:t,h:e,head:[46,44,56],drop:9}),Fi=[[88,40],[80,38],[74,36],[68,33],[66,30],[62,30]].map(Va),Hi=[...[[104,48],[96,44],[88,42],[80,38],[74,34]].map(([t,e])=>({w:t,h:e,head:[58,50,62],drop:12})),...[[80,36],[74,33],[68,31]].map(Va)],Te=52,pa=42;let bt=class extends wt{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.listed=!1,this.listPage=1,this.box=new Nt(this,".stage"),this.opened=null,this.onlyThis=t=>{this.opened=t,S(this,{board:t,tree:"one",direct:null,page:null},!0)},this.onKey=t=>{if(t.key==="Escape"&&this.listed){t.stopPropagation(),this.list(!1);return}const e=t.target.closest("[data-grid]");e&&Si(e,t)},this.last=null}choose(t){mi(t),S(this,{tree:t,board:null,direct:null,open:null,page:null})}guard(){const t=[...this.renderRoot.querySelectorAll(".sum")],e=n=>{const[a,o]=[n.getBoundingClientRect(),n.parentElement.getBoundingClientRect()];return a.top>=o.bottom-2||a.left<o.left-.5||a.right>o.right+.5};for(const n of t)n.removeAttribute("data-lost"),n.parentElement?.removeAttribute("data-only");const s=t.filter(e);for(const n of s)n.setAttribute("data-lost","");for(const n of s.filter(e))n.parentElement?.setAttribute("data-only","")}firstUpdated(){document.fonts.ready.then(()=>this.guard())}updated(t){this.guard();const e=t.get("params");if(!e||Re(e)===Re(this.params))return;this.listed=!1;const s=Re(this.params)==="whole"&&this.opened;requestAnimationFrame(()=>{const n=this.renderRoot;s&&ke(n.querySelector(`[data-board="${CSS.escape(s)}"] .nm, [data-folded][data-leaf="${CSS.escape(s)}"]`)),ke(n.querySelector("[data-form]")?.shadowRoot?.querySelector('[aria-pressed="true"]'))})}list(t){this.listed=t,this.listPage=1,t||this.updateComplete.then(()=>this.renderRoot.querySelector("[data-list], [data-more]")?.focus())}render(){const{data:t}=this;if(!t)return w;const e=vi(t.meters),s=this.layout==="phone",n=Re(this.params),a=r`<mc-diagram layout=${this.layout} .data=${t} .lines=${this.lines} .params=${this.params} ?canManage=${this.canManage}></mc-diagram>`,o=r`<sw-segmented data-form size="sm" ?block=${s} label=${z("form")} .value=${n} .options=${[{value:"whole",label:z("whole")},{value:"one",label:z("one")}]}
      @change=${g=>this.choose(g.detail.value)}></sw-segmented>`;if(n==="one")return r`<div class="top">${o}</div>${a}`;if(!t.meters.length)return r`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${p("noMeters")}></sw-state-panel>`;const i=this.canManage?r`<a class="linkbtn ${s?"push":""}" href=${lt.settings("meter-tree")}>${p("changeTree")}</a>`:w,c=r`<mc-whole-phone .data=${t} .forest=${e} .params=${this.params} ?canManage=${this.canManage}></mc-whole-phone>`;if(s)return r`<div class="top">${o}${i}</div>${c}`;const u=this.fitOf(t,e),l=u?u.lay?.pages.length??Math.ceil(e.loose.length/(u.cols*u.rows)):1,h=Math.min(l,Math.max(1,Number(this.params.get("page"))||1)),d=t.meters.length,m=this.names(u?.lay?.pages[h-1]??[]),f=ci(d,e.loose.length);return r`<div class="top">${o}
        <span class="count cut" data-count title=${f}>${f.split(/(\d+)/).map((g,v)=>v%2?r`<b class="num">${g}</b>`:g)}</span>
        ${l>1?r`<span class="push cut" data-page-of title=${m} style="color:var(--sw-text)">${m}</span><sw-pager label=${z("tree")} .page=${h} .pages=${l} @page-change=${g=>S(this,{page:String(g.detail.page)})}></sw-pager>`:w}
        <span data-tree-source class="src ${l>1?"":"push"}" ?data-alone=${l>1&&this.layout==="mid"}>${l>1&&this.layout==="mid"?w:r`<sw-icon name="info" size="14"></sw-icon><span class="cut">${p("treeFrom")}</span>`}${i}</span></div>
      <p class="sr" id="keys">${z("keys")}</p>
      <div class="stage" data-stage @keydown=${this.onKey}>${u?this.stage(u,h):this.box.h?c:w}</div>`}names(t){const e=[],s=n=>{n.b&&!n.b.subs.length&&e.push(n.b.m.name),n.subs.forEach(s)};return t.forEach(s),e.length>1?z("pageOf",{a:e[0]??"",b:e.at(-1)??""}):e[0]??""}fitOf(t,e){const s=`${this.layout} ${this.box.w} ${this.box.h}`;return(this.last?.data!==t||this.last.at!==s)&&(this.last={data:t,at:s,fit:this.box.h<Be?null:this.measure(e)}),this.last.fit}measure(t){const{w:e,h:s}=this.box;if(!e||!s)return null;const n=this.layout==="wide",a=t.loose.length,o=a&&!n?Te:0,i=n?Hi:Fi,c=(d,m=99)=>{const f=Math.min(m,Math.max(2,Math.ceil(a/Ie(s,d.h))));return{side:a&&n?f*d.w+(f-1)*E+20:0,cols:f,least:d.h}},u=(d,m,{side:f,cols:g,least:v})=>({tree:d,lay:m,side:f,cols:g,...xi(Math.max(1,a),g,s,v,m.h)});if(!t.roots.length&&!t.tops.length){const d=i[n?1:2];return{tree:t,lay:null,side:0,cols:Math.max(1,Math.floor((e-20+E)/(d.w+E))),rows:Math.max(1,Math.floor((s-72+E)/(d.h+E)))}}const l=d=>e-(d?d+24:0);for(const d of i){const m=c(d),f=ra(t,l(m.side),s-o,[d]);if(f?.pages.length===1)return u(t,f,m)}const h=c(i[2],2);for(let d=Math.max(1,ia(t));d>0;d-=1){const m=d>=ia(t)?t:$i(t,d),f=ra(m,l(h.side),s-o,i);if(f)return u(m,f,h)}return null}stage({tree:t,lay:e,side:s,cols:n,rows:a,each:o},i){const{w:c,h:u}=this.box;if(!e)return this.none(t,n,a,i);const l=this.layout==="wide",h=t.loose.length&&!l?Te:0,d=c-(s?s+24:0),m=Math.max(.001,...t.roots.map(x=>Math.abs(ut(x.m).value??0))),f=e.pages[i-1]??[],g=f.reduce((x,k)=>x+k.wide,0),v=d-Gt*Math.max(0,f.length-1),$=f.every(x=>!x.b||v*x.wide/g>=560);return r`<div class="forest" ?data-tight=${e.size.drop<12} data-grid role="group" aria-label=${z("tree")} aria-describedby="keys" style="inline-size:${d}px;block-size:${u-h}px;gap:${Gt}px">${f.map(x=>x.b?this.block(x,x.b,0,v*x.wide/g,m,e,t,null,$):r`<div style="inline-size:${v*x.wide/g}px">${this.cells(x,e,t,!1,v*x.wide/g,!0)}</div>`)}</div>
      ${t.loose.length?s?this.side(t,s,n,a,o??e.h):this.strip(t):w}`}block(t,e,s,n,a,o,i,c,u=!1){const{size:l}=o,h=t.subs.length+(t.cols&&t.subs.length?1:0),d=n-Gt*Math.max(0,h-1),m=g=>d*g/t.wide,f=l.drop;return r`<div class="block" style="inline-size:${n}px" data-board=${e.m.id}>${this.head(e,s,n,Ls(l,s,o.low),c,t.again,u)}
      ${t.subs.length?r`<div class="kids" style="gap:${Gt}px">${t.subs.map(g=>r`<div style="inline-size:${m(g.wide)}px;display:flex;flex-direction:column"><i class="wire" style="--w:${Ha(ut(g.b.m).value,a)};block-size:${f}px"></i>${this.block(g,g.b,s+1,m(g.wide),a,o,i,e.m)}</div>`)}
          ${t.cols?r`<div style="inline-size:${m(t.cols*We)}px" title=${z("direct")}>${this.cells(t,o,i,!0,m(t.cols*We))}</div>`:w}</div>`:this.cells(t,o,i,!0,n)}</div>`}cells(t,{h:e,size:s},n,a,o,i=!1){const c=this.data,u=a&&o>=t.cols*84,l=`grid-template-columns:repeat(${t.cols},minmax(0,1fr))`;return r`${a?r`<div class="ticks" style="${l};gap:${E}px;block-size:${s.drop}px" aria-hidden="true">${Array.from({length:Math.min(t.cols,t.leaves.length)},()=>r`<i></i>`)}</div>`:w}
      <div class="cells" style="${l};grid-auto-rows:${e}px">${t.leaves.map((h,d)=>{const m=n.folded.get(h.id),f=i&&!d;return m===void 0?xs(h,Lt(c,h),ne(c,h),{unit:u,tab:f}):this.tile(h,m,(o-(t.cols-1)*E)/t.cols,f)})}</div>`}tile(t,e,s,n){const a=this.data;return Ai(t,e,s,Lt(a,t),Ei(a,t,e),()=>this.onlyThis(t.id),n)}head(t,e,s,n,a,o,i){const c=this.data,{m:u}=t,l=ut(u),h=u.status==="stale"&&(l.worked||l.value===null),d=!h&&u.status!=="reporting"?mt[u.status]:"",m=Wa(c,t),f=Lt(c,u),g=u.gap,v=!!g&&Oa(g,c.limits),$=Fa(t),x=h?null:Pt(u),k=n>52,y=s>=300,M=Na(u,a),A=M&&xe(M.kw,M.of),C=ja(s,At()),D=ui(s),B=Y=>Y?D+K(Y):0,q=m?s>=150?B(p("badUnder",{n:m})):D+le+4+K(String(m)):0,L=y&&!k?$s(C,ge(u,!0)??{load:"–",part:"",words:[""]},D).w+B(A||"")+B(d)+D:0,H=i||(y||k&&!d&&s>=150)&&L+K($.short)+q<=C,V=m?s>=150?r`<span class="bad">${p("badUnder",{n:m})}</span>`:r`<span class="bad" title=${p(m===1?"badUnder1":"badUnderN",{n:m})}><sw-icon name="warning" size="12"></sw-icon> <span class="num">${m}</span></span>`:w,kt=g?`${R(g.gap)} kW${g.pct===null?"":` (${st(g.pct,1)}%)`}`:"",b=g?.missing?Ri(g.missing):"",P=g&&y&&(k||s>=460)?B(`${p("gap")} ${kt}`)+B(b):0,N=g?r`<span class=${v?"bad":""} title=${p("gapWhat")}>${p("gap")} <span class="num">${kt}</span></span>${g.missing?q+P<=C?r`<span class="bad" data-lacks title=${se(g.missing)}>${b}</span>`:ht(se(g.missing),!0):w}`:w,nt=`${u.name||"–"}${o?` ${z("again")}`:""}`,Ft=(h?[`${nt}: ${$.since}`,$.under,m?p(m===1?"badUnder1":"badUnderN",{n:m}):"",St(l)]:[`${nt}: ${St(l)||"–"}`,A&&z("ofUp",{p:A,up:a?.name??""}),Zt(t.under.length),x?ye(x):"",m?p(m===1?"badUnder1":"badUnderN",{n:m}):"",g?`${p("gap")} ${R(g.gap)} kW`:"",g?.missing?se(g.missing):"",Rt(u,c.alerts.get(u.id)??[]),Jt(u,u.powerReadAt)]).filter(Boolean).join(", "),Es=s<150,Ts=h&&!Es?r`<sw-icon name="offline" size="15" class="off"></sw-icon>`:w,js=r`<a class="nm cut" dir="auto" href=${W(u.id)} aria-label=${Ft}>${u.name||"–"}${o?r` <small class="mut">${z("again")}</small>`:w}</a>`,Ke=C-(m&&!k&&!y&&!d?D+13:0),ft=l.value===null?null:l.worked?$s(Ke,ge(u,H),D):gi(Ke,R(l.value)),Ns=ft?r`<span class="sum">${ft.load?r`<b class="num" style=${!l.worked&&(vt(u)||Mt(u))?"color:var(--sw-text-3)":w}>${R(l.value)}${ft.unit?r`<span class="u">kW</span>`:w}</b>`:w}${l.worked?ys(u,ft):ft.sign?ht(St(l),!1):w}${ht(St(l),!!Pt(u),!0)}</span>`:r`<b class="mut" title=${it(u)?rt(F(u,"power"),"power"):p("noLive")}>–</b>`,Is=r`<button class="solo" ?data-tight=${Es} type="button" title=${z("onlyThis")} aria-label="${z("onlyThis")}: ${u.name}" @click=${()=>this.onlyThis(u.id)}><sw-icon name="expand" size="15"></sw-icon></button>`,Pe=!!u.below&&u.below.measured===u.below.count,Ge=[s>=200?$.since:"",$.sinceShort,$.sinceDay,z("silent")].filter(Boolean);if(i){let Y=C-Math.min(160,K(nt,As))-(ft?ft.w+K(R(l.value),12)+15:20)-q-B(h?z("silent"):d)-(h?23:0)-44;const pe=Se=>Se>Y?!1:(Y-=Se,!0),Ze=h?!Pe:!!x,Us=h?[$.under,$.short]:x?[ye(x),$.short]:[z("underN",{m:Zt(t.under.length)})],Bs=()=>Us.find(Se=>pe(B(Se))),Za=Ze?Bs():void 0,Je=h||l.worked?"":p("readAgo",{t:_s(u.powerReadAt)}),Ja=!h&&!!g&&pe(P+B(p("calc"))+9),Ws=Ze?Za:Bs(),Qa=!!Je&&pe(B(Je)),Fs=Ws?r`<span>${Ws}</span>`:Ze?ht(Us[0]??"",!0):w;return r`<div class="hd" data-rich data-s=${f} style="block-size:${n}px" title=${Ft}><div class="ln">${Ts}${js}${Ns}${h?r`<span class="off">${as(Y+K(z("silent")),Ge)??z("silent")}</span>${Fs}`:r`${d?r`<span class="off">${d}</span>`:w}${Qa?r`<span>${Je}</span>`:w}${Fs}${Ja?r`${N}${It()}`:g?.missing?ht(se(g.missing),!0):w}`}${V}${Is}</div></div>`}const Cs=Pe&&s<230?[]:y?[$.under,$.short]:s<200?[$.tiny]:[$.short],Ds=(Y,pe)=>r`${pe?Y.since===null?r`<sw-icon name="offline" size="13" class="off" title=${$.since}></sw-icon>`:r`<span class="off">${Y.since}</span>`:w}${Y.words?r`<span>${Y.words}</span>`:w}${Y.sum?r`<span class="sum">${Y.sum.load?r`<span class="num">${R(l.value)}${Y.sum.unit?" kW":""}</span>`:w}${ys(u,Y.sum)}${ht([St(l),$.under].join(". "),!Pe,!0)}</span>`:Y.sign?ht($.under,!Pe):w}`,Xe=A&&s>=(l.worked?200:120)&&(ft?.w??8)+B(A)+(k?0:B(d)+(y?q:0))<=Ke?A:"",Ka=C-q-P-(k?0:(ft?.w??8)+B(Xe)+B(d)+D),qs=as(Ka,[x&&H?$.short:Zt(t.under.length)]),Ga=K(d)<=C-(k?q:(ft?.w??8)+D)?r`<span class="off">${d}</span>`:ht(d,!0),Ye=d&&!y?Ga:g?.missing&&s<460&&y||qs===null?w:r`<span title=${x?ye(x):w}>${qs}</span>`,Xa=h?Ds(k?{since:as(C,Ge),words:"",sum:null,sign:!1}:na(C,D,Ge,Cs,ge(u)),!0):r`${Ns}${Xe?r`<span class="num">${Xe}</span>`:w}${y&&d?r`<span class="off">${d}</span>`:w}${k?w:y?r`${Ye}${V}${s>=460?N:w}`:d?Ye:m?r`<sw-icon name="warning" size="13" class="bad"></sw-icon>`:w}`,Ya=h?Ds(na(C,D,[],Cs,ge(u)),!1):r`${Ye}${V}${y?N:w}`;return r`<div class="hd" ?data-root=${!e} ?data-slim=${s<Ta} data-s=${f} style="block-size:${n}px" title=${Ft}><div class="ln">${Ts}${js}${s>=126?Is:w}</div><div class="ln sub">${Xa}</div>${k?r`<div class="ln sub">${Ya}</div>`:w}</div>`}none({loose:t},e,s,n){const a=e*s;return r`<section class="box" data-loose data-no-tree style="block-size:100%" aria-label=${z("loose")}>
      <div class="act" style="min-block-size:2.75rem"><h2><span class="num n">${t.length}</span>${z("loose")}</h2><span class="cut" style="flex:1;font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${p("noTree")}. ${p(this.canManage?"noTreeHint":"noTreeAsk")}</span>${this.place(p("setTree"))}</div>
      <div class="cells" data-grid style="grid-template-columns:repeat(${e},minmax(0,1fr));grid-auto-rows:${Math.min(48,Math.floor((this.box.h-72+E)/s)-E)}px">${t.slice((n-1)*a,n*a).map((o,i)=>this.looseLeaf(o,this.box.w/e>=90,!i))}</div></section>`}side(t,e,s,n,a){const{loose:o}=t,i=s*n,c=o.length>i,u=c?o.slice(0,i-1):o;return r`<section class="box side" data-loose style="inline-size:${e}px" aria-label=${z("loose")}>
        <h2 title=${z("looseWhy")}><span class="num n">${o.length}</span><span class="cut">${z("loose")}</span></h2>
        ${this.canManage?r`<div class="act">${this.place()}</div>`:w}
        <div class="cells" data-grid style="grid-template-columns:repeat(${s},minmax(0,1fr));grid-auto-rows:${a}px">${u.map((l,h)=>this.looseLeaf(l,e/s>=90,!h))}${c?r`<button class="btn" type="button" data-more aria-expanded=${this.listed} @click=${()=>this.list(!this.listed)}>${z("more",{n:o.length-u.length})}</button>`:w}</div></section>
      ${this.listed&&c?this.over(t,0):w}`}place(t=z("place")){return this.canManage?r`<a class="btn main" href=${lt.settings("meter-tree")} data-place>${t}</a>`:w}looseLeaf(t,e,s){const n=this.data;return xs(t,Lt(n,t),`${ne(n,t)}. ${z("loose")}`,{unit:e,loose:!0,tab:s})}strip(t){const{loose:e}=t;return r`<section class="box strip" data-loose style="block-size:${Te-8}px" aria-label=${z("loose")}><h2 title=${z("looseWhy")}><span class="num n">${e.length}</span>${z("loose")}</h2>
        <span class="names cut">${e.map(s=>s.name).join(", ")}</span>
        <button class="btn" type="button" data-list aria-expanded=${this.listed} @click=${()=>this.list(!this.listed)}><sw-icon name=${this.listed?"chevronDown":"chevronUp"} size="14"></sw-icon>${z(this.listed?"hide":"list")}</button>
        ${this.place()}</section>${this.listed?this.over(t,Te):w}`}over({loose:t},e){const s=Math.max(2,Math.floor((this.box.w-20)/96)),n=Math.max(1,Math.floor((this.box.h-e-72)/(pa+E))),a=s*n,o=Math.ceil(t.length/a),i=Math.min(o,this.listPage);return r`<section class="box over" data-over style="inset-block-end:${e}px" aria-label=${z("loose")}>
      <div class="act"><span class="cut" style="font-size:var(--sw-fs-sm);color:var(--sw-text-2)">${z("looseWhy")}</span>
        ${o>1?r`<sw-pager label=${z("loose")} .page=${i} .pages=${o} @page-change=${c=>this.listPage=c.detail.page}></sw-pager>`:w}
        ${e?w:r`<button class="btn" type="button" @click=${()=>this.list(!1)}>${z("hide")}</button>`}</div>
      <div class="cells" data-grid style="grid-template-columns:repeat(${s},minmax(0,1fr));grid-auto-rows:${pa}px">${t.slice((i-1)*a,i*a).map((c,u)=>this.looseLeaf(c,!0,!u))}</div></section>`}};bt.styles=[yt,qt,Ba,Ui];Bt([_({attribute:!1})],bt.prototype,"data",2);Bt([_({attribute:!1})],bt.prototype,"lines",2);Bt([_({attribute:!1})],bt.prototype,"params",2);Bt([_({reflect:!0})],bt.prototype,"layout",2);Bt([_({type:Boolean})],bt.prototype,"canManage",2);Bt([j()],bt.prototype,"listed",2);Bt([j()],bt.prototype,"listPage",2);bt=Bt([ct("mc-whole")],bt);var Vi=Object.defineProperty,Ki=Object.getOwnPropertyDescriptor,Wt=(t,e,s,n)=>{for(var a=n>1?void 0:n?Ki(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Vi(e,s,a),a};let xt=class extends wt{constructor(){super(...arguments),this.data=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.past=null,this.failed="",this.box=new Nt(this,".list")}willUpdate(t){t.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.ended&&(!this.past||this.past.kind!==this.kind)&&(this.past=null,this.readPast(this.kind)))}get ended(){return this.params.get("ended")==="1"}get kind(){const t=this.params.get("kind");return t&&fe.includes(t)?t:null}async readPast(t,e=null){this.failed="";try{const s=await ms().alerts({state:"ended",kind:t,limit:100,before:e});if(t!==this.kind)return;const n=new Map((this.data?.meters??[]).map(o=>[o.id,o])),a=s.items.flatMap(o=>n.has(o.meter_id)?[Un(n.get(o.meter_id),o)]:[]);this.past={kind:t,items:e?[...this.past?.items??[],...a]:a,next:s.next_before}}catch(s){this.failed=$e(s)}}render(){const{data:t,kind:e,ended:s}=this;if(!t)return w;const n=[...t.alerts.values()].flat().sort((v,$)=>fe.indexOf(v.kind)-fe.indexOf($.kind)||($.since??0)-(v.since??0)),a=n.filter(v=>v.kind!=="never"),o=s?this.past?.items??[]:e?n.filter(v=>v.kind===e):a,i=this.layout==="phone",c=Math.max(3,Math.floor(this.box.h/(i?64:56))),u=Math.ceil(o.length/c),l=Math.min(this.page,Math.max(1,u)),h=t.limits,d=v=>p(`lim_${v}`,{lo:Math.round(h.voltage_low),hi:Math.round(h.voltage_high),pct:h.spread_pct,a:h.spread_min_a,pf:h.pf_min,gap:h.gap_pct,n:h.silent_after_minutes}),m=(v,$,x,k)=>r`<button class="kind" type="button" aria-pressed=${e===v} ?disabled=${!$&&!s&&e!==v} @click=${()=>S(this,{kind:e===v?null:v})}>
      <span class="ic ${v??"all"}"><sw-icon name=${v?os[v]:"list"} size="17"></sw-icon></span><b class="cut" title=${x}>${x}</b><small class="cut" title=${k}>${k}</small>${s?w:r`<span class="n num">${$}</span>`}</button>`,f=s&&this.failed?r`<sw-state-panel state="error" heading=${p("historyFailed")} hint=${this.failed} @action=${()=>void this.readPast(e)}></sw-state-panel>`:s&&!this.past?r`<sw-state-panel state="loading"></sw-state-panel>`:o.length?this.box.h?o.slice((l-1)*c,l*c).map(v=>this.row(v)):w:r`<sw-state-panel state="empty" icon="check" heading=${p(s?"noPast":"noAlerts")}></sw-state-panel>`,g=s&&l>=u?this.past?.next??null:null;return r`<div class="kinds" role="group" aria-label=${p("alerts")}>${i?w:m(null,a.length,p("allFaults"),p("lim_all"))}
        ${(s||!n.some(v=>v.kind==="limit")?qn:fe).map(v=>m(v,n.filter($=>$.kind===v).length,i?p(`ph_${v}`):rs(v),d(v)))}
        ${this.canManage&&!i?r`<a class="set" href=${lt.settings("meter-alerts")}><sw-icon name="edit" size="15"></sw-icon>${p("changeLimits")}</a>`:w}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${i} label=${p("alerts")} .value=${s?"ended":"open"} .options=${[{value:"open",label:p("openNow")},{value:"ended",label:p("endedOnes")}]}
          @change=${v=>S(this,{ended:v.detail.value==="ended"?"1":null})}></sw-segmented></div>
        <div class="list" data-mc-alerts>${f}</div>
        ${!s&&(e==="never"||e==="gap")||u>1||g?r`<div class="foot"><span>${s?"":e==="never"?p("neverHint"):e==="gap"?p("treeFrom"):""}</span>
          ${g?r`<button class="linkbtn" type="button" @click=${()=>void this.readPast(e,g)}>${p("older")}</button>`:w}
          ${u>1?r`<sw-pager .page=${l} .pages=${u} @page-change=${v=>S(this,{page:String(v.detail.page)})}></sw-pager>`:w}</div>`:w}</div>`}row(t){const e=t.meter,s=this.data?.meters.find(c=>c.id===e.parent)?.name??"",n=r`<span class="ic ${t.kind}"><sw-icon name=${os[t.kind]} size="17"></sw-icon></span>`,o=[t.since===null?p("sinceStart"):t.until===null?p("since",{t:Et(t.since)}):`${Et(t.since)}, ${$n(t.until-t.since)}`,t.kind==="never"||t.until!==null?"":ka(t)].filter(Boolean).join(", "),i=r`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;return this.layout==="phone"?r`<a class="row" href=${W(e.id)}>${n}<span class="two"><b class="cut" title=${e.name}>${e.name}</b><small class="cut" title=${we(t)}>${we(t)}</small></span><span class="since">${t.since===null?"":Et(t.since)}</span></a>`:r`<a class="row" href=${W(e.id)}>${n}
      <span class="two"><b class="cut" title=${e.name}>${e.name}</b><small class="cut" title=${e.whose}>${e.whose}</small></span>
      <span class="two"><b class="cut" title=${we(t)}>${we(t)}</b><small class="cut" title=${o}>${o}</small></span>
      ${this.layout==="mid"?w:r`<span class="two"><span class="cut" title=${e.floorName}>${e.floorName}</span><small class="cut" title=${s}>${s}</small></span>`}${i}</a>`}};xt.styles=[yt,qt,ot`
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
        ${Yt}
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
    `];Wt([_({attribute:!1})],xt.prototype,"data",2);Wt([_({type:Boolean})],xt.prototype,"canManage",2);Wt([_({attribute:!1})],xt.prototype,"params",2);Wt([_()],xt.prototype,"layout",2);Wt([j()],xt.prototype,"page",2);Wt([j()],xt.prototype,"past",2);Wt([j()],xt.prototype,"failed",2);xt=Wt([ct("mc-alerts")],xt);var Gi=Object.defineProperty,Xi=Object.getOwnPropertyDescriptor,he=(t,e,s,n)=>{for(var a=n>1?void 0:n?Xi(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Gi(e,s,a),a};function ma(t){const e=ze(t.t);if(t.v===null)return O("dayNone",{day:e});const s=t.who.length?O("without",{name:ds(t.who,3)}):"";return s?O("dayWithout",{day:e,v:jt(t.v),who:s}):O("dayAll",{day:e,v:jt(t.v)})}let Dt=class extends wt{constructor(){super(...arguments),this.bars=[],this.label="",this.w=0,this.h=0,this.hot=-1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{this.w=Math.round(t?.contentRect.width??0),this.h=Math.round(t?.contentRect.height??0)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}onKey(t,e){const s=this.bars.length,n=e?1:-1,a={ArrowRight:n,ArrowLeft:-n,Home:-s,End:s}[t.key];a===void 0||!s||(t.preventDefault(),this.hot=Math.min(s-1,Math.max(0,(this.hot<0?s-1:this.hot)+a)))}render(){const{w:t,h:e,bars:s}=this;if(t<60||e<40||!s.length)return r`<div class="box"></div>`;const n=s.flatMap(L=>L.v??[]),a=_a(Math.min(0,...n),Math.max(0,...n)||(n.some(L=>L<0)?0:1),Math.max(2,Math.min(4,Math.floor(e/48)))),o=Math.min(0,a[0]??0),i=Math.max(0,a.at(-1)??1),c=Math.min(2,Math.max(0,...a.map(L=>(String(L).split(".")[1]??"").length))),u=a.map(L=>st(L,c)),l=Fn(),h=Math.max(...u.map(L=>L.length))*6.4+10,[d,m]=[18,20],f=t-h-6,g=e-d-m,v=l?h:6,$=f/s.length,x=Math.min($*.64,24),k=L=>d+(1-(L-o)/(i-o||1))*g,y=L=>v+Hn(L,$,f,0,l)+($-x)/2,M=Math.max(1,Math.ceil(34/$)),A=s.length-1,C=s.reduce((L,H,V)=>(H.v??-1/0)>(s[L]?.v??-1/0)?V:L,0),D=L=>{const H=Math.floor((L-this.getBoundingClientRect().left-v)/$);return Math.min(A,Math.max(0,l?H:A-H))},B=s[this.hot],q=y(this.hot)+x/2;return r`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${`${this.label}. ${ma(s[A])}`} data-vm-bars @pointermove=${L=>this.hot=D(L.clientX)} @pointerdown=${L=>this.hot=D(L.clientX)}
        @pointerleave=${()=>this.hot=-1} @blur=${()=>this.hot=-1} @keydown=${L=>this.onKey(L,l)}>
        <defs><pattern id="part" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="var(--sw-warning-soft)"></rect><rect width="2" height="5" fill="var(--sw-accent)"></rect></pattern></defs>
        ${a.map((L,H)=>I`<line class=${L===0?"zero":"grid"} x1=${v} x2=${v+f} y1=${k(L)} y2=${k(L)}></line><text x=${l?h-8:t-h+8} y=${k(L)+4} text-anchor=${l?"end":"start"}>${u[H]}</text>`)}
        ${s.map((L,H)=>{const V=L.v??0,kt=L.v===null?0:Math.max(V?2:0,Math.abs(k(V)-k(0))),b=L.v!==null&&(H===A||H===C)&&$>14;return I`<rect class="bar ${H===A?"last":""} ${H===this.hot?"hot":""} ${L.who.length?"part":""}" data-day=${ze(L.t)} data-part=${L.who.length||w} x=${y(H)} y=${V<0?k(0):k(0)-kt} width=${x} height=${kt} rx="3"></rect>
            ${(A-H)%M===0?I`<text x=${y(H)+x/2} y=${e-5} text-anchor="middle">${ze(L.t)}</text>`:w}
            ${b?I`<text class="val" x=${Math.min(t-14,Math.max(14,y(H)+x/2))} y=${V<0?k(0)+kt+13:k(0)-kt-5} text-anchor="middle">${st(V,Math.abs(V)<10?1:0)}</text>`:w}`})}
      </svg>
      ${B?r`<div class="tip" role="status" data-vm-tip style=${q>t/2?`right:${Math.round(t-q+14)}px`:`left:${Math.round(q+14)}px`}>${ma(B)}</div>`:w}</div>`}};Dt.styles=[yt,ot`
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
    `];he([_({attribute:!1})],Dt.prototype,"bars",2);he([_()],Dt.prototype,"label",2);he([j()],Dt.prototype,"w",2);he([j()],Dt.prototype,"h",2);he([j()],Dt.prototype,"hot",2);Dt=he([ct("vm-bars")],Dt);var Yi=Object.defineProperty,Zi=Object.getOwnPropertyDescriptor,tt=(t,e,s,n)=>{for(var a=n>1?void 0:n?Zi(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&Yi(e,s,a),a};const Ji=["now","charts","use"],Qi=12,to=[7,14,30];let X=class extends wt{constructor(){super(...arguments),this.meterId="",this.data=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.one=null,this.phase="loading",this.error="",this.page=1,this.days=14,this.use=null,this.useError="",this.asking=!1,this.asked="",this.rows=new ce(this),this.past=new Ps(this),this.box=new Nt(this,".in"),this.poll=new ua(this),this.virtualData=new Fe(this)}connectedCallback(){super.connectedCallback(),this.poll.every("virtual-one",6e4,()=>Promise.all([this.read(),this.readUse()]).then(()=>{}),{when:()=>this.phase!=="gone"})}willUpdate(t){t.has("meterId")&&this.meterId&&(this.one=null,this.use=null,this.phase="loading",this.page=1,this.asked="",this.read(),this.readUse())}async read(){const t=this.meterId;try{const e=await Ne().one(t);if(t!==this.meterId)return;this.one=e,this.phase="ok"}catch(e){if(t!==this.meterId)return;xa(e)?this.phase="gone":this.one||(this.phase="error"),this.error=$e(e)}}async readUse(){const{meterId:t,days:e}=this,[s=pt()]=Ks(e,pt());try{const n=await Ne().history(t,{key:"energy",by:"day",from:new Date(s).toISOString(),to:new Date(pt()).toISOString()});if(t!==this.meterId||e!==this.days)return;this.use=n,this.useError=""}catch(n){t===this.meterId&&e===this.days&&!this.use&&(this.useError=$e(n))}}get item(){return this.one??Q.get(this.meterId)??null}get several(){return(this.data?.buildings?.buildings.length??0)>1}render(){const t=this.item;if(this.phase==="gone"||!t&&this.phase==="ok")return r`<sw-state-panel state="empty" icon="bolt" data-vm-gone heading=${O("missingPage")} actionLabel=${p("backAll")} @action=${()=>this.leave()}></sw-state-panel>`;if(!t)return this.phase==="error"?r`<sw-state-panel state="error" heading=${O("failed")} hint=${this.error} actionLabel=${O("retry")} @action=${()=>void this.read()}></sw-state-panel>`:r`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:e}=this,{items:s,at:n}=Aa(this.params,e,Ji),a=n?.parts??[];return r`${this.top(t)}${this.notes(t)}
      ${this.rows.bar({section:"infra.electricity.meter",label:p("parts"),items:s,at:n?.id??"",phone:e==="phone",pick:o=>S(this,{part:o===s[0]?.id?null:o})})}
      <div class="grid" data-n=${a.length}>${a.map((o,i)=>o==="now"?this.now(t,i===0):o==="charts"?this.load(t,i===0):this.daily(t,i===0))}</div>
      ${this.params.get("dlg")==="virtual"&&Q.canManage?r`<vm-dialog edit=${t.id} .meters=${this.data&&!this.data.building?this.data.list:null} @saved=${()=>{S(this,{dlg:null}),this.read(),this.readUse()}} @removed=${()=>this.leave()} @close=${()=>S(this,{dlg:null})}></vm-dialog>`:w}`}leave(){this.back?window.location.hash=this.back:S(this,{meter:null,part:null,from:null,dlg:null},!0)}top(t){const e=Q.of(this.data?.building??""),s=e.findIndex(o=>o.id===t.id),n=o=>e[(s+o+e.length)%e.length],a=this.layout==="phone";return r`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${p("backAll")} title=${p("backAll")} @click=${()=>this.leave()}></sw-button>
      <div class="who"><h2><span class="cut" title=${t.name} data-meter-name>${t.name}</span>${a?w:r`${qe()}${Ms(t.now)}`}</h2>
        <p data-vm-made>${a?qe():w}<span class="cut">${[zs(t.place,this.several),a?"":bn(t,!0)].filter(Boolean).join(", ")}</span></p></div>
      <span class="push"></span>
      ${Q.canManage?r`<sw-button icon="edit" ?iconOnly=${a} label=${O("edit")} data-vm-edit @click=${()=>S(this,{dlg:"virtual"},!0)}>${a?w:O("edit")}</sw-button>`:w}
      ${e.length>1?r`<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${O("prev")} title=${n(-1)?.name??""} @click=${()=>S(this,{meter:n(-1)?.id??t.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${O("next")} title=${n(1)?.name??""} @click=${()=>S(this,{meter:n(1)?.id??t.id})}></sw-button></div>`:w}
    </div>`}notes(t){const e=this.layout==="phone"?2:4,s=this.one?xn(this.one.overlaps):"",n=t.new_meters;return r`${Xt(t.now)?r`<div class="note" role="status" data-vm-missing><sw-icon name="warning" size="16"></sw-icon><span>${cs(t.now,e)}.</span></div>`:w}
      ${s?r`<div class="note" role="status" data-vm-is-twice><sw-icon name="warning" size="16"></sw-icon><span>${s}</span></div>`:w}
      ${n.length&&Q.canManage?r`<div class="note ask" role="status" data-vm-fits><sw-icon name="info" size="16"></sw-icon><span>${O(n.length===1?"fitsOne":"fitsMany",{n:n.length,who:ds(n.map(a=>a.name),e)})}</span>
        <div class="acts"><sw-button size="sm" variant="primary" data-vm-take-in ?disabled=${this.asking} @click=${()=>void this.answer(t,!0)}>${O("takeIn")}</sw-button><sw-button size="sm" data-vm-leave-out ?disabled=${this.asking} @click=${()=>void this.answer(t,!1)}>${O("leaveOut")}</sw-button></div></div>`:w}
      ${this.asked?r`<div class="note" role="alert"><sw-icon name="warning" size="16"></sw-icon><span>${this.asked}</span></div>`:w}`}async answer(t,e){const s=a=>t.new_meters.filter(o=>o.side===a).map(o=>o.meter_id),n=e?{revision:t.revision,add:[...t.add,...s("add")],subtract:[...t.subtract,...s("subtract")]}:{revision:t.revision,leave_out:t.new_meters.map(a=>a.meter_id)};this.asking=!0,this.asked="";try{this.one=await Ne().change(t.id,n),this.readUse(),await Q.again()}catch(a){this.asked=$e(a),this.read()}finally{this.asking=!1}}now(t,e){const s=this.layout==="phone",n=new Map((this.data?.meters??[]).map(v=>[v.id,v])),a=this.one?yn(this.one.terms,v=>n.get(v)?.type??"",Qi):[],o=t.subtract.length>0,i=(s?2.85:2.6)*At(),c=this.box.h?Math.floor(this.box.h/i):a.length+1,u=a.length+(o?1:0)<=c,l=u?Math.max(1,a.length):Math.max(1,c),h=Math.max(1,Math.ceil(a.length/l)),d=Math.min(this.page,h),m=Math.max(...a.map(v=>Math.abs(v.kw??0)),.001),f=R(t.now.value),g=(v,$,x)=>r`<div class="fig" data-fig=${x} title=${Xt($)?cs($):w}><small class="cut">${v}</small><b><span class="num">${s&&$.value!==null&&Math.abs($.value)>=1e5?st($.value,0):jt($.value)}</span><span class="u">${O("kwh")}</span></b>
      ${Xt($)?r`<small class="bad cut" data-vm-part>${Ma($)}</small>`:w}</div>`;return r`<section class=${e?"first":""} data-vm-now>
      <div class="figs"><div class="fig"><small>${O("now")}</small><b class="num hero ${t.now.value===null?"none":""} ${f.length>5?"long":""}" data-vm-load>${f}<span class="u">kW</span></b></div>${g(O("today"),t.today,"today")}${g(O("month"),t.month,"month")}</div>
      <h3>${O("counting")}<span class="push"></span><span class="u">kW</span></h3>
      <div class="in">${a.slice((d-1)*l,d*l).map(v=>this.line(v,m,[...n.values()].find($=>$.type===v.type)?.typeName??""))}
        ${o&&u&&a.length?r`<div class="term sum"><span class="sign">=</span><span class="nm">${O("result")}</span><span></span><span class="num">${f}</span></div>`:w}</div>
      ${h>1?r`<sw-pager .page=${d} .pages=${h} @page-change=${v=>this.page=v.detail.page}></sw-pager>`:w}</section>`}line(t,e,s){const n=t.term,a=kn(t.side)>0,o=n?zn(n.name):Mn(t.type,s),i=n?.now_reason?_n({reason:n.now_reason,since:this.one?.now.missing.find(u=>u.meter_id===n.meter_id)?.since??null}):t.out&&!n?t.out===1?O("outOne"):O("outMany",{n:t.out}):"",c=r`<span class="sign" role="img" aria-label=${O(a?"added":"taken")}>${a?"+":"−"}</span>
      <span class="nm"><span class="cut" title=${o}>${o}</span>${t.count>1?r`<small>${t.count}</small>`:w}${n&&n.factor!=="1"?r`<small class="num" data-vm-factor>×${n.factor}</small>`:w}${i?r`<small class="bad cut" title=${i}>${i}</small>`:w}</span>
      <span class="share"><i class=${a?"":"minus"} style="inline-size:${(Math.abs(t.kw??0)/e*100).toFixed(1)}%"></i></span><span class="num ${t.kw===null?"mut":""}">${R(t.kw)}</span>`;return n&&n.state!=="removed"?r`<a class="term" data-vm-term=${n.meter_id} href=${W(n.meter_id)}>${c}</a>`:r`<div class="term" data-vm-term=${t.key}>${c}</div>`}load(t,e){const s=oe.includes(this.params.get("range"))?this.params.get("range"):"day",n=this.past.for({meter_ids:[t.id],key:"power",slots:[],range:s}),a=n.series[0],o=i=>R(i);return r`<section class=${e?"first":""} data-vm-load-chart><div class="bar1"><h3>${O("load")}<span class="u">kW</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${p("range")} .value=${s} .options=${oe.map(i=>({value:i,label:p(`r_${i}`)}))} @change=${i=>S(this,{range:i.detail.value})}></sw-segmented></div>
      ${n.phase!=="ok"?be(n):r`${a?.stats?r`<div class="stats"><span>${p("min")} <b class="num">${o(a.stats.min.v)}</b></span><span>${p("avg")} <b class="num">${o(a.stats.avg)}</b></span><span>${p("max")} <b class="num">${o(a.stats.max.v)}</b></span></div>`:w}
        <mc-chart marks zero label=${`${t.name}, ${O("load")}`} unit="kW" .digits=${1} .from=${n.from} .to=${n.to} .lines=${[{id:t.id,name:t.name,tone:1,points:a?.points??[],lacks:za(a?.lacks??[])}]}></mc-chart>${this.about(a?.whole??[],n.from)}`}</section>`}about(t,e){const s=this.one?.formula_changed_at?Date.parse(this.one.formula_changed_at):0,n=this.one?.formula_changed_by_name;return r`${t.length?r`<p class="say" data-vm-whole>${O(t.length===1?"wholeOne":"wholeMany",{who:ds(t,3)})}</p>`:w}
      ${s>e?r`<p class="say" data-vm-changed>${O(n?"changedBy":"changed",{t:Et(s),who:n??""})}</p>`:w}`}daily(t,e){const{use:s,days:n}=this,a=Ks(n,pt()),o=s?.reason===null?On(s,a):[],i=o.some(c=>c.who.length);return r`<section class=${e?"first":""} data-vm-use><div class="bar1"><h3>${O("daily")}<span class="u">${O("kwh")}</span></h3><span class="push"></span>
        <sw-segmented size="sm" label=${O("daysLabel")} .value=${String(n)} .options=${to.map(c=>({value:String(c),label:O("days",{n:c})}))} @change=${c=>{this.days=Number(c.detail.value),this.readUse()}}></sw-segmented></div>
      ${s?o.length?r`<div class="stats"><span>${O("total")} <b class="num">${jt(s.total)}</b></span>${i?r`<span class="bad">${this.lackOfDays(o)}</span>`:w}</div><vm-bars .bars=${o} label=${`${t.name}, ${O("daily")}`}></vm-bars>${this.about(ba(s).whole,a[0]??0)}`:be({phase:"none",error:""}):be({phase:this.useError?"error":"loading",error:this.useError})}</section>`}lackOfDays(t){const e=t.filter(s=>s.who.length).length;return e===1?O("partDay"):O("partDays",{n:e})}};X.styles=[yt,qt,ot`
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
        ${Yt}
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
    `];tt([_()],X.prototype,"meterId",2);tt([_({attribute:!1})],X.prototype,"data",2);tt([_({attribute:!1})],X.prototype,"params",2);tt([_()],X.prototype,"layout",2);tt([_()],X.prototype,"back",2);tt([j()],X.prototype,"one",2);tt([j()],X.prototype,"phase",2);tt([j()],X.prototype,"error",2);tt([j()],X.prototype,"page",2);tt([j()],X.prototype,"days",2);tt([j()],X.prototype,"use",2);tt([j()],X.prototype,"useError",2);tt([j()],X.prototype,"asking",2);tt([j()],X.prototype,"asked",2);X=tt([ct("vm-page")],X);var eo=Object.defineProperty,so=Object.getOwnPropertyDescriptor,Oe=(t,e,s,n)=>{for(var a=n>1?void 0:n?so(e,s):e,o=t.length-1,i;o>=0;o--)(i=t[o])&&(a=(n?i(e,s,a):i(a))||a);return n&&a&&eo(e,s,a),a};const je="/infra/electricity/control";let Qt=class extends wt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.layout="wide",this.access=fa(),this.rows=new ce(this),this.control=new Bn(this,!0),this.virtual=new Fe(this),this.onGo=t=>{const e=new URLSearchParams(this.params);if(!e.has("meter")&&!["meter","page","bus"].some(s=>s in t.detail.patch))for(const s of["page","bus"])e.delete(s);for(const[s,n]of Object.entries(t.detail.patch))n===null||n===""?e.delete(s):e.set(s,n);t.detail.push?me(je,Object.fromEntries(e)):(dn(je,e),this.params=e)},this.onRemoved=t=>{t.composedPath()[0]===t.currentTarget&&me(je)}}connectedCallback(){super.connectedCallback(),this.stop=hn(t=>this.access=t),this.addEventListener("mc-go",this.onGo),this.ro=new ResizeObserver(([t])=>{const e=t?.contentRect.width??0,s=e<600?"phone":e<1080?"mid":"wide";this.dataset.layout=s,this.layout=s}),this.ro.observe(this)}disconnectedCallback(){this.stop?.(),this.removeEventListener("mc-go",this.onGo),this.ro?.disconnect(),super.disconnectedCallback()}go(t){this.dispatchEvent(new CustomEvent("mc-go",{detail:{patch:t,push:!1}}))}back(){const[t,e=""]=(this.params.get("from")??"").split(":");return t==="meters"?"#/infra/electricity/meters":e&&t==="account"?lt.account(e):e&&t==="customer"?lt.customer(e):null}updated(t){this.toggleAttribute("data-mc-ready",!!Ht.data);const e=t.get("params");e&&e.get("meter")!==this.params.get("meter")&&this.follow(e.get("meter"))}async follow(t){const e=this.params.get("meter"),s=n=>{for(const a of n.querySelectorAll("*")){if(e?a.hasAttribute("data-meter-name"):a.localName==="a"&&a.tabIndex>=0&&new URLSearchParams((a.getAttribute("href")??"").split("?")[1]).get("meter")===t)return a;const o=a.shadowRoot&&s(a.shadowRoot);if(o)return o}return null};for(let n=0;n<40&&this.isConnected&&this.params.get("meter")===e&&pn();n+=1)await new Promise(requestAnimationFrame),ke(s(this.renderRoot))}render(){const{params:t,layout:e}=this,{data:s,lines:n,phase:a,error:o}=Ht;if(a==="off")return r`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${p("off")} hint=${p("offHint")} actionLabel=${p("toMeters")} @action=${()=>me("/infra/electricity/meters")}></sw-state-panel>`;if(!s)return a==="error"?r`<sw-state-panel state="error" heading=${p("failed")} hint=${o} @action=${()=>void Ht.again()}></sw-state-panel>`:r`<sw-state-panel state="loading"></sw-state-panel>`;if(!s.list.length&&!Ht.building)return r`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${p("noMeters")} hint=${p(this.access.manage?"noMetersHint":"noMetersAsk")} actionLabel=${p("toMeters")} @action=${()=>me("/infra/electricity/meters")}></sw-state-panel>`;const i=a==="error"||s.reason==="disconnected"?r`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${p(a==="error"?"stoodStill":"cutOff",{t:Et(s.at)})}</p>`:w,c=t.get("meter");if(c&&J(c))return r`<div class="in">${i}<vm-page class="view" layout=${e} .meterId=${c} .data=${s} .params=${t} .back=${this.back()}></vm-page></div>`;if(c){const f=s.meters.find(v=>v.id===c)??null,g=["readings","manage"].includes(ai(t));return r`<div class="in" ?data-doc=${g}>${i}${f?r`<elec-meter-page class="view" layout=${e} .meterId=${f.id} ?canManage=${this.access.manage} .meter=${f} .data=${s} .lines=${n} .params=${t} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`:r`<sw-state-panel state="empty" icon="bolt" heading=${p("gone")} actionLabel=${wa[0]?.label??""} @action=${()=>me(je)}></sw-state-panel>`}</div>`}const{items:u,at:l}=ei(t),h=[...s.alerts.values()].flat().filter(f=>f.kind!=="never").length,d=e==="phone",m=(s.buildings?.buildings.length??0)>1?r`<sw-building-filter .filter=${s.buildings} value=${Ht.building} @building-change=${f=>Ht.choose(f.detail.value)}></sw-building-filter>`:w;return r`<div class="in">${i}${this.rows.bar({section:"infra.electricity.control",label:p("views"),at:l,phone:d,items:u.map(f=>f.id==="alerts"&&h&&(!d||this.rows.asMenu(u.length))?{...f,count:h}:f)})}${m}
      <div class="view">${this.view(l,s)}</div>${t.get("dlg")==="virtual"&&Q.canManage?r`<vm-dialog .meters=${s.building?null:s.list} @saved=${f=>this.go({dlg:null,meter:f.detail.id})} @close=${()=>this.go({dlg:null})}></vm-dialog>`:w}</div>`}view(t,e){const{params:s,layout:n}=this,{lines:a}=Ht,{manage:o}=this.access;return t==="diagram"?e.wholeTree?r`<mc-whole layout=${n} .data=${e} .lines=${a} .params=${s} ?canManage=${o}></mc-whole>`:r`<mc-diagram layout=${n} .data=${e} .lines=${a} .params=${s} ?canManage=${o}></mc-diagram>`:t==="compare"?r`<mc-compare layout=${n} .data=${e} .params=${s}></mc-compare>`:t==="alerts"?r`<mc-alerts layout=${n} .data=${e} .params=${s} ?canManage=${o}></mc-alerts>`:r`<mc-overview layout=${n} .data=${e} .lines=${a} .params=${s} ?canManage=${o}></mc-overview>`}};Qt.styles=ot`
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
  `;Oe([_({attribute:!1})],Qt.prototype,"segments",2);Oe([_({attribute:!1})],Qt.prototype,"params",2);Oe([j()],Qt.prototype,"layout",2);Oe([j()],Qt.prototype,"access",2);Qt=Oe([ct("elec-control-page")],Qt);export{Qt as ElecControlPage};
