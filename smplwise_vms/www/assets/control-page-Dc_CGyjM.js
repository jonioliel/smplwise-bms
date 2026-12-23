import{eV as ps,ho as ms,A as m,eZ as hs,b as i,n as J,E as x,o as R,a as oe,zh as Ne,l_ as us,zi as ws,q as Q,bP as gs,z as Ke,av as fs,zj as be,zk as Xe,zl as vs,hm as bs,eU as Ye,am as ce,dE as $s,eW as xs}from"./index-BK3WaSAh.js";import{h as D}from"./routes-B3do3F6t.js";import{I as $e,J as xe,K as te,L as fe,T as ys,z as o,M as $,N as de,O as N,P as Ze,Q as Je,R as ie,A as O,U as we,V as Te,C as ks,W as Ee,X as ae,Y as Fe,B as ne,F as ve,Z as Qe,G as Ae,S as es,D as B,_ as zs,$ as pe,E as ss,a0 as ts,a1 as me,a2 as as,a3 as ns,a4 as he,a5 as is,a6 as je,a7 as _s}from"./settings-tree-Av2Gc3GY.js";import"./sw-place-tree-BocLcZyd.js";import"./sw-table-DLd0sNqF.js";import"./sw-pager-CpiXaS_C.js";import{s as Ms,a as Ps}from"./electricity-totals-CJoMr6qY.js";import{t as Os}from"./meters-page-base-Df4xDQFt.js";import{b as As,f as Oe}from"./format-Ch1S6jpb.js";import{t as De,a as Ss,C as Rs,c as V}from"./store-BI2a7v-R.js";import{i as S,l as rs,e as Ls,f as Ns,s as js,r as _,n as z,A as ue,g as M,h as qe,p as Ce,t as qs,P as E,a as X,b as F,j as L,k,o as Y,U as K,d as He,R as Se,q as Ue,u as Cs,v as G}from"./model-CZbxa29m.js";import{i as Ts}from"./infra-pages-g0pivLyH.js";import{c as os,n as Es}from"./electricity-control-BR1btvUT.js";import"./sw-logo-art-PLtEZJxU.js";import"./electricity-billing-XrES6IW_.js";import"./elec-format-DiVZDuhX.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./styles-CiRicD1x.js";import"./chart-dir-DWBS0-ZD.js";import"./doors-DWmwTbuY.js";import"./meter-readings-CpFBoqcE.js";import"./fixtures-D94L5SMV.js";import"./customers-BNn_LzGd.js";import"./customer-form-CP81P1V3.js";import"./if-defined-CT-ag1vn.js";import"./confirm-dialog-BNA_D__2.js";import"./bubble-chrome-E861B6D5.js";import"./way-back-BlMWgfBN.js";import"./meter-card-base-03gLEamS.js";import"./customer-card-BLVcJoed.js";import"./words-BHtRbd8c.js";import"./unit-name-UbH9ZpKS.js";import"./tenants-D4v38QBi.js";import"./toast-controller-BPX0Tkjm.js";const Hs=864e5;function ge(e,s,t=!1){const a=(e?.items??[]).filter(r=>s.includes(r.meter_id)),n=Math.floor((a[0]?.values.length??0)/2);if(!e||!n)return[];const l=t?0:n;return Array.from({length:n},(r,c)=>{const h=a.flatMap(d=>d.values[l+c]??[]);return{t:(e.start+(l+c)*e.step_seconds)*1e3+(t?Hs:0),v:h.length?h.reduce((d,p)=>d+p,0):null}})}const ls=e=>e.reduce((s,t)=>t.v!==null&&(!s||t.v>s.v)?{t:t.t,v:t.v}:s,null);class ye extends ps{constructor(s){super(s,"area"),this.owner=s}hostConnected(){super.hostConnected(),this.off=ms(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}asMenu(s){return Ts(this.value,s)}bar({section:s,label:t,items:a,at:n,phone:l,pick:r}){if(a.length<2)return m;const{variant:c,adaptive:h}=this.props(hs(s));return i`<sw-tabs data-mc-tabs=${s} .items=${[...a]} .active=${n} .variant=${c} ?adaptive=${h} group-label=${t} fill=${l?"always":m} ?block=${l} ?short-labels=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel} @change=${d=>r?.(d.detail.id)}></sw-tabs>`}menu({label:s,items:t,value:a,pick:n,icon:l,add:r}){return i`<sw-dropdown label=${s} placeholder=${r?s:m} icon=${r||this.ddStyle==="capsule"?l:m} .items=${[...t]} .value=${a} dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}
      @change=${c=>n(c.detail.id)}></sw-dropdown>`}}var Us=Object.defineProperty,Bs=Object.getOwnPropertyDescriptor,C=(e,s,t,a)=>{for(var n=a>1?void 0:a?Bs(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&Us(s,t,n),n};const Ie="font-variant-numeric:tabular-nums",We=e=>e.more?o("contd"):e.count===1?o("metersOne"):o("metersN",{n:e.count});let A=class extends oe{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.page=1,this.rowH=37,this.headH=37,this.box=new fe(this,".list"),this.side=new fe(this,".main"),this.treePage=0,this.rows=new ye(this),this.totals=new ys(this,()=>this.data&&this.q.place!=="all"?{building:this.data.building||null,area:this.q.place}:null)}get meters(){return this.data?.meters??[]}get source(){return this.data?.list??[]}get alerts(){return this.data?.alerts??new Map}get live(){return this.meters.some(S)}get q(){const e=this.params,s=(t,a)=>a.includes(e.get(t))?e.get(t):a[0];return{place:e.get("place")??"all",values:e.has("values")||this.live?s("values",Fe):"energy",by:s("by",["floor","type","board"]),only:e.get("only")??"",text:e.get("q")??"",dense:e.get("dense")==="1"}}willUpdate(e){if(e.get("data")&&this.totals.again(),e.has("params")){const s=Number(this.params.get("page"));this.page=s>0?s:1}}st(e){return rs(e,this.alerts.get(e.id)??[])}inPlace(e,s){if(s==="all")return!0;const[t,a]=s.replace(/^floor:/,"").split("|");return e.floor===t&&(a===void 0||e.type===a)}is(e,s){return s==="alert"?(this.alerts.get(e.id)??[]).some(t=>t.kind!=="silent"&&t.kind!=="never"):s==="never"?this.st(e)==="never":e.status===s}filtered(){const{place:e,only:s,text:t}=this.q,a=new Map(this.meters.map(n=>[n.id,n.name]));return this.meters.filter(n=>this.inPlace(n,e)&&(!s||this.is(n,s))&&(!t.trim()||Ls([n.name,n.customer,n.floorName,n.spot,n.typeName,n.parent?a.get(n.parent)??"":""],t)))}render(){const e=this.filtered();return i`${this.layout==="wide"?this.tree():m}
      <div class="main">${this.band()}${this.tools(e)}
        <div class="card" ?data-plain=${this.q.dense&&this.layout!=="phone"}><div class="list">${this.box.h?e.length?this.list(e):i`<sw-state-panel state="empty" icon="search" heading=${o("noMatch")} actionLabel=${o("clearFilters")} @action=${()=>$(this,{place:null,only:null,q:null})}></sw-state-panel>`:m}</div>
        ${this.foot(e)}</div></div>`}tree(){const e=this.places(),s=Math.floor((this.side.h-5.5*de())/(2.25*de()+2)),t=!this.side.h||e.length<=s?e.length:Math.max(3,s-2),a=Math.max(1,Math.ceil((e.length-1)/t)),n=e.findIndex(r=>r.id===(this.q.place==="all"?this.openFloor():this.q.place)),l=Math.min(a,this.treePage||Math.floor(Math.max(0,n-1)/t)+1);return i`<div class="tree"><sw-place-tree .rows=${[...e.slice(0,1),...e.slice(1+(l-1)*t,1+l*t)]} .selected=${this.q.place} heading=${o("places")} foldLabel=${o("fold")} unfoldLabel=${o("unfold")}
        @place-select=${r=>$(this,{place:r.detail==="all"?null:r.detail,page:null})}
        @place-toggle=${r=>{this.treePage=l,$(this,{open:this.openFloor()===r.detail?"-":r.detail})}}></sw-place-tree>
      ${a>1?i`<sw-pager .page=${l} .pages=${a} @page-change=${r=>this.treePage=r.detail.page}></sw-pager>`:m}</div>`}openFloor(){return this.params.get("open")??this.q.place.split("|")[0]??""}places(){const e=this.openFloor(),s=a=>a.some(n=>["silent","alert"].includes(this.st(n)))?"warn":"ok",t=[{id:"all",kind:"all",name:o("allPlaces"),depth:0,count:this.meters.length,dot:null}];for(const a of Ne([...this.source])){const n=`floor:${a.floor_id}`,l=this.meters.filter(r=>this.inPlace(r,n));if(t.push({id:n,kind:"floor",name:a.name,depth:0,count:a.count,dot:s(l),open:e===n}),e===n)for(const r of De(l)){const c=l.filter(h=>h.type===r);t.push({id:`${n}|${r}`,kind:"area",name:c[0]?.typeName??"",depth:1,count:c.length,dot:s(c)})}}return t}scope(){const{place:e}=this.q,s=this.meters.filter(y=>this.inPlace(y,e)),t=new Set(s.map(y=>y.id)),a=this.source.filter(y=>t.has(y.id)),n=Ns(this.meters),l=us(a,n),r=new Set(l?.map(y=>y.id)),c=s.filter(y=>r.has(y.id)),h=(y,ze)=>{const _e=y.map(ze).filter(Le=>Le!==null);return _e.length?_e.reduce((Le,ds)=>Le+ds,0):null},d=this.data?.summary,p=e==="all"&&!!d,w=e==="all"?this.data?.totals??null:this.totals.page,g=w?Ms(w,w.today):null,f=p?d.power_reason==="several_mains":!l,u=ws(a),b=y=>{const ze=c.find(_e=>_e.id===y.parent);return!!ze&&S(ze)},v=f?[]:p?s.filter(y=>d.meter_ids.includes(y.id)):c.filter(y=>!b(y)),P=ge(this.lines,v.map(y=>y.id)),T=v.length===1?v[0]:void 0,le=T&&js(_(T,"power"))?_(T,"power"):null;return{mains:f,computed:p?d.source==="meters":v.length>1,list:s,counts:u,load:f?null:p?d.power_kw:h(v,y=>z(y,"power")),last:le,said:w,use:g,today:g?.value??null,before:g?.virtual?null:w?.yesterday.total??null,several:w?.reason==="several_mains",silent:f?0:p?d.missing:v.filter(y=>y.status!=="paused"&&z(y,"power")===null).length,measured:v.some(S),line:P,prev:ge(this.lines,v.map(y=>y.id),!0),peak:f?null:p&&d.peak_kw!==null&&d.peak_at?{v:d.peak_kw,t:Date.parse(d.peak_at)}:ls(P)}}band(){const e=this.scope(),s=ue.map(u=>({k:u,n:e.list.filter(b=>(this.alerts.get(b.id)??[]).some(v=>v.kind===u)).length})).filter(u=>u.n),t=this.layout==="phone",a=e.use?.below??"",n=e.use?Ps(e.use):"",l=e.use?.virtual?`${e.use.virtual.name} · ${e.use.virtual.text}`:"",r=e.before?Math.round(((e.today??0)-e.before)/e.before*100):null,c=Math.max(e.today??0,e.before??0,.001),h=i`<span class="big ${t?"":"mid"}"><span class="num">${e.counts.reporting}</span><span class="u">${t?`/ ${e.counts.total}`:o("outOf",{n:e.counts.total})}</span></span>`,d=this.q.dense&&!t,p=e.load??e.last?.last??null,w=e.mains?"":e.measured?e.load===null&&e.last?N({...e.last,last:null},"power"):e.silent?Ze(e.silent):e.peak?o("peakAt",{v:M(e.peak.v),time:Je(e.peak.t)}):"":o("noPower"),g=pe(),f=this.meters.length<=240;return i`<section class="band" ?data-tight=${this.layout==="mid"&&this.tight} ?data-slim=${d} aria-label=${o("summary")} data-mc-band>
      <div class="cell load"><div><span class="lbl">${o("loadNow")}${e.computed&&p!==null?ie(t):m}</span>
          <span class="num big ${e.load===null&&p!==null?"mut":""}">${p===null?"–":M(p)}<span class="u">kW</span></span>
          ${t?m:i`<span class="sub">${w}</span>`}</div>
        ${t?m:e.line.some(u=>u.v!==null)?i`<mc-chart small zero label=${o("load24")} unit="kW" digits="1" .from=${g-864e5} .to=${g}
          .lines=${[{id:"now",name:o("today"),tone:1,points:e.line},{id:"prev",name:o("yesterday"),tone:"soft",points:e.prev}]}></mc-chart>`:i`<span class="sub none">${e.measured&&this.lines?o("noHistory"):""}</span>`}</div>
      <div class="cell"><span class="lbl">${o("useToday")}</span>
        <span class="big ${t?"":"mid"}"><span class="num" data-mc-today>${e.today===null?"–":As(e.today)}</span><span class="u">${o("kwh")}</span></span>
        ${e.said&&e.today===null&&!a?i`<span class="sub">${o("noToday")}</span>`:m}${!t&&a?i`<span class="sub beside" data-below title=${n}>${a}</span>${l?i`<span class="sub virtual" data-virtual>${l}</span>`:m}`:m}
        ${t||r===null?m:i`<div class="pair"><i style="inline-size:${(e.today??0)/c*100}%"></i><i class="prev" style="inline-size:${(e.before??0)/c*100}%"></i>${d?m:i`<span>${r?o(r>0?"moreThan":"lessThan",{n:Math.abs(r)}):o("sameAs")}</span>`}</div>`}</div>
      ${t?i`<div class="cell"><span class="lbl">${o("answering")}</span>${h}</div>`:i`<div class="cell"><span class="lbl">${o("answering")}</span>${h}
          ${d||!f?i`<span class="sub">${this.updatedAt()}</span>`:i`<div class="wall" role="group" aria-label=${o("wall")} style=${this.meters.length>108?"grid-template-columns:repeat(30,minmax(0,1fr))":m}>${this.meters.map(u=>i`<a href=${O(u.id)} data-s=${this.st(u)} ?data-off=${!this.inPlace(u,this.q.place)} title=${`${u.name}: ${we(u,this.alerts.get(u.id)??[])}`} aria-label=${u.name} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${o("alerts")}</span>
          ${s.length?i`<ul class="kinds">${s.map(({k:u,n:b})=>i`<li><a class=${u} href=${ks({view:"alerts",kind:u})}><sw-icon name=${Te[u]} size="15"></sw-icon><span class="cut" title=${Ee(u)}>${Ee(u)}</span><b>${b}</b></a></li>`)}</ul>`:i`<span class="sub">${o("noAlerts")}</span>`}</div>`}
      ${t&&a&&!(e.several&&e.said?.today.of==="units")?i`<p class="mains beside" data-below title=${n}><span>${o("useToday")}: ${a}${l?i`<br /><span data-virtual>${l}</span>`:m}</span></p>`:m}
      ${e.mains||e.several?i`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${o("severalMains")}${this.canManage?i` <a class="linkbtn" href=${D.settings("meter-tree")}>${o("arrange")}</a>`:m}</span></p>`:m}
    </section>`}updatedAt(){return this.data?o("updated",{t:ae(this.data.at)}):""}tools(e){const{values:s,by:t,only:a,text:n,dense:l,place:r}=this.q,c=this.layout==="phone",h=d=>this.meters.filter(p=>this.inPlace(p,r)&&this.is(p,d)).length;return i`<div class="tools">
      <sw-field type="search" .value=${n} placeholder=${o(this.layout==="wide"?"search":"searchShort")} @input=${d=>$(this,{q:d.target.value||null,page:null})}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${c} label=${o("values")} .value=${s} .options=${Fe.map(d=>({value:d,label:o(`g_${d}`)}))}
        @change=${d=>$(this,{values:d.detail.value})}></sw-segmented>
      <div class="menus">${this.layout==="wide"?m:this.rows.menu({icon:"pin",label:o("places"),value:r,items:this.placeItems(),pick:d=>$(this,{place:d==="all"?null:d,page:null})})}
      ${c?m:this.rows.menu({icon:"layers",label:o("groupBy"),value:t,items:["floor","type","board"].map(d=>({id:d,label:o(`by_${d}`)})),pick:d=>$(this,{by:d,page:null})})}
      ${c?m:this.rows.menu({icon:"filter",label:o("stateFilter"),value:a||"any",pick:d=>$(this,{only:d==="any"?null:d,page:null}),items:[{id:"any",label:o("anyState")},...["reporting","stale","paused"].map(d=>({id:d,label:ne[d],count:h(d)})),...["alert","never"].map(d=>({id:d,label:o(`st_${d}`),count:h(d)}))]})}
      ${c?m:i`<sw-segmented class="push" size="sm" labels="none" label=${o("look")} .value=${l?"tiles":"list"} .options=${[{value:"list",label:o("asList"),icon:i`<sw-icon name="list" size="16"></sw-icon>`},{value:"tiles",label:o("asTiles"),icon:i`<sw-icon name="grid" size="16"></sw-icon>`}]}
        @change=${d=>$(this,{dense:d.detail.value==="tiles"?"1":null,page:null})}></sw-segmented>`}</div>
      <span class="sr" role="status">${o("found",{n:e.length})}</span></div>`}placeItems(){return[{id:"all",label:o("allPlaces"),count:this.meters.length},...Ne([...this.source]).map(e=>({id:`floor:${e.floor_id}`,label:e.name,count:e.count}))]}groups(e){const{by:s}=this.q;if(s==="type")return qe(e,a=>a.type,a=>e.find(n=>n.type===a)?.typeName??"",De(e));if(s==="board")return qe(e,a=>a.parent??(this.meters.some(n=>n.parent===a.id)?a.id:""),a=>a?this.meters.find(n=>n.id===a)?.name??"":o("notPlaced"),this.boards());const t=Ne([...this.source]);return qe(e,a=>a.floor,a=>t.find(n=>n.floor_id===a)?.name??"",t.map(a=>a.floor_id))}boards(){const e=s=>this.meters.filter(t=>t.parent===s&&this.meters.some(a=>a.parent===t.id)).flatMap(t=>[t.id,...e(t.id)]);return e(null)}list(e){return this.layout==="phone"?this.phoneRows(e):this.q.dense?this.tiles(e):this.table(e)}pages(e){if(!this.box.h)return 1;if(this.layout==="phone")return this.phonePages(e).length;if(this.q.dense){const s=e.length+this.groups(e).length;return Math.ceil(s/this.grid(s).per)}return Ce(this.groups(e),this.per()).length}per(){return Math.max(4,Math.floor((this.box.h-this.headH-2)/this.rowH))}grid(e){return qs(e,this.box.w,this.box.h,this.layout==="mid"?74:82,45,62)}when(e){return ve(e,this.q.values==="power"?e.powerReadAt:e.detailReadAt)}get tight(){return this.box.w>0&&this.box.w<840}columns(){const{values:e}=this.q,s=this.layout==="wide",{tight:t}=this,a=c=>c.m,n=(c,h="",d="")=>({key:`${c}${h}`,label:d||`${o(`s_${c}`)}${K[c]?`, ${ss(c)}`:""}`,kind:"num",render:p=>B(_(a(p),c,h),c)}),l=(c,h,d,p,w)=>({key:c,label:h,kind:"num",render:g=>{const f=d(a(g));return f===null?i`<span style="color:var(--sw-text-3)" title=${N(_(a(g),w),w)}>–</span>`:i`<span style="direction:ltr;unicode-bidi:isolate;${Ie}${f===0?";color:var(--sw-text-3);font-weight:400":""}">${p(f)}</span>`}}),r=e==="power"?[n("power"),n("reactive_power"),n("apparent_power"),...t?[]:[{key:"spark",label:o("last24"),width:"7rem",render:c=>S(a(c))?Qe(ge(this.lines,[a(c).id])):m}]]:e==="phases"?[...E.map(c=>n("voltage",c,`L${c} V`)),...E.map(c=>n("current",c,`L${c} A`))]:e==="energy"?[l("reading",`${o("counterNow")}, ${o("kwh")}`,c=>c.reading,Oe,"energy_import"),l("today",`${o("today")}, ${o("kwh")}`,c=>c.today,Oe,"energy_import"),l("month",`${o("month")}, ${o("kwh")}`,c=>c.month,Oe,"energy_import")]:[{key:"pf",label:o("v_power_factor"),kind:"num",render:c=>this.pf(a(c))},...t?[]:[n("frequency")],l("sv",o("spreadV"),c=>He(c,"voltage"),c=>`${Y(c,1)}%`,"voltage"),l("sa",o("spreadA"),c=>z(c,"power")?He(c,"current"):null,c=>`${Y(c,0)}%`,"current")];return[{key:"name",label:o("meter"),card:"title",cellTitle:c=>[a(c).name,a(c).customer].filter(Boolean).join(", "),render:c=>i`<a href=${O(a(c).id)} style="display:block;max-inline-size:${s?"17rem":t?"10rem":e==="energy"?"10.5rem":"12rem"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${a(c).name}</b>${a(c).customer?i`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${a(c).customer}</span>`:m}</a>`},...r,{key:"state",label:o("state"),kind:"status",render:c=>{const h=Ae(this.alerts.get(a(c).id)??[]),d=a(c).status;return i`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${Os(es[d])}>${ne[d]}</span>${h?i`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${t?i`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${h}>${h}</span>`:h}</span>`:m}${t&&(X(a(c))||F(a(c)))?i`<span style="color:var(--sw-text-3)">${this.when(a(c))}</span>`:m}</span>`}},...t?[]:[{key:"read",label:o("readAt"),kind:"muted",render:c=>i`<span style="white-space:nowrap" title=${X(a(c))||F(a(c))?N(_(a(c),"power"),"power"):m}>${this.when(a(c))}</span>`}]]}pf(e){const s=_(e,"power_factor");return s.value===null||z(e,"apparent_power")===0?s.value===null?B(s,"power_factor"):i`<span style="color:var(--sw-text-3)" title=${o("pfNoLoad")}>–</span>`:i`<span style="direction:ltr;${Ie}">${L("power_factor",s.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${o(s.value<0?"cap":"ind")}</span>`}table(e){const s=Ce(this.groups(e),this.per()),a=(s[Math.min(this.page,s.length)-1]??[]).map(n=>n.kind==="head"?{id:`group:${n.id}`,m:e[0],head:{label:n.label,count:We(n)}}:{id:n.meter.id,m:n.meter});return i`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${a} .groupHeading=${n=>{const l=n.head;return l?i`<bdi style="font-weight:600">${l.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${l.count}</bdi>`:null}} @row-select=${n=>$(this,{meter:n.detail.id},!0)} data-mc-table ?data-tight=${this.tight}></sw-table>`}updated(){const e=this.renderRoot.querySelector("sw-table")?.shadowRoot;e&&this.renderRoot.querySelector("sw-table").updateComplete.then(()=>{const s=[...e.querySelectorAll("tbody tr")].map(n=>n.getBoundingClientRect().height),t=e.querySelector("thead")?.getBoundingClientRect().height??0,a=Math.max(...s);a>10&&Math.abs(a-this.rowH)>.6&&(this.rowH=a),t>10&&Math.abs(t-this.headH)>.6&&(this.headH=t)})}lead(e){const{values:s}=this.q;if(s==="energy")return e.status==="paused"?null:{text:M(e.today),unit:e.today===null?"":o("kwh"),v:e.today??0};if(e.status==="paused"||k(e,"power")===null)return null;if(s==="phases"){const t=Math.max(...E.map(a=>k(e,"current",a)??0));return{text:Y(t,t>=100?0:1),unit:"A",v:t}}return s==="quality"?k(e,"apparent_power")?{text:L("power_factor",k(e,"power_factor")),unit:"",v:0}:{text:"–",unit:"",v:0}:{text:M(k(e,"power")),unit:"kW",v:k(e,"power")??0}}top(){const e=this.meters.filter(s=>s.role==="unit");return Math.max(...(e.length?e:this.meters).map(s=>this.lead(s)?.v??0),.001)}tiles(e){const s=this.groups(e).flatMap(r=>[{g:r,m:null},...r.meters.map(c=>({g:r,m:c}))]),t=this.grid(s.length),a=(Math.min(this.page,Math.ceil(s.length/t.per))-1)*t.per,n=this.top(),l=this.q.values!=="quality";return i`<div class="tiles" style="grid-template-columns:repeat(${Math.max(t.cols,Math.floor(this.box.w/180))},minmax(0,1fr));grid-template-rows:repeat(${t.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${s.slice(a,a+t.per).map(({g:r,m:c})=>{if(!c)return i`<div class="tlabel"><span class="cut">${r.label}</span><small>${o("metersN",{n:r.meters.length})}</small></div>`;const h=this.st(c),d=this.lead(c),p=l&&d?4+40*Math.sqrt(Math.max(0,Math.min(1,d.v/n))):4,w=`${c.name}${c.customer?`, ${c.customer}`:""}: ${we(c,this.alerts.get(c.id)??[])}. ${S(c)?X(c)||F(c)||!d?N(_(c,"power"),"power"):o("readAgo",{t:this.when(c)}):o("noLive")}`;return i`<a class="tile" href=${O(c.id)} data-s=${h} title=${w} style="--k:${p.toFixed(0)}%"><small class="cut">${c.name}</small><b class="num">${h==="silent"||h==="paused"?ne[c.status]:h==="never"?o("ph_never"):i`${d?.text??"–"}${d?.unit?i`<span class="u">${d.unit}</span>`:m}`}</b></a>`})}</div>`}phonePages(e){return Ce(this.groups(e),Math.max(3,Math.floor((this.box.h+1.25*de())/(3*de()))))}phoneRows(e){const s=this.phonePages(e),{values:t}=this.q;return i`<div class="rows" data-mc-rows>${(s[Math.min(this.page,s.length)-1]??[]).map(a=>{if(a.kind==="head")return i`<div class="rhead"><bdi>${a.label}</bdi><bdi class="mut">${We(a)}</bdi></div>`;const n=a.meter,l=this.st(n),r=this.lead(n),c=l==="silent"||l==="paused"?zs(n):l==="never"?i`<span class="chip">${o("ph_never")}</span>`:t==="phases"?i`<span class="v three">${E.map(h=>B(_(n,"current",h),"current"))}<span class="u">A</span></span>`:i`<span class="v ${l==="alert"?"bad":l==="old"?"mut":""}"><span class="num">${r?.text??"–"}${r?.unit?i`<span class="u">${r.unit}</span>`:m}</span></span>`;return i`<a class="row" href=${O(n.id)}><span class="who"><b class="cut">${n.name}</b><small class="cut">${[l==="alert"?Ae(this.alerts.get(n.id)??[]):n.customer,this.when(n)].filter(Boolean).join(", ")}</small></span>${c}</a>`})}</div>`}foot(e){if(!e.length)return m;const s=this.pages(e),{dense:t,values:a}=this.q,n=t&&this.layout!=="phone"&&a!=="quality";return i`<div class="foot">${n?i`<span class="scale"><span>${o(`tl_${a}`)}</span><span class="num">0</span><i></i><span class="num">${M(this.top())}</span></span>`:i`<span>${e.length===this.meters.length?o("metersN",{n:e.length}):o("ofMeters",{n:e.length,all:this.meters.length})}${this.layout==="phone"?m:i`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
      ${s>1?i`<sw-pager .page=${Math.min(this.page,s)} .pages=${s} @page-change=${l=>$(this,{page:String(l.detail.page)})}></sw-pager>`:m}</div>`}};A.styles=[$e,xe,J`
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
        ${te}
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
        ${te}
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
        ${te}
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
    `];C([x({attribute:!1})],A.prototype,"data",2);C([x({attribute:!1})],A.prototype,"lines",2);C([x({attribute:!1})],A.prototype,"params",2);C([x()],A.prototype,"layout",2);C([x({type:Boolean})],A.prototype,"canManage",2);C([R()],A.prototype,"page",2);C([R()],A.prototype,"rowH",2);C([R()],A.prototype,"headH",2);C([R()],A.prototype,"treePage",2);A=C([Q("mc-overview")],A);const Ve={hour:36e5,day:864e5,week:6048e5,month:2592e6},Fs=e=>({meterId:e.meter_id,slot:e.slot??"",points:e.t.map((s,t)=>{const[a,n,l]=[e.v[t]??null,e.lo?.[t]??null,e.hi?.[t]??null];return{t:s*1e3,v:a,...a!==null&&n!==null&&l!==null?{lo:n,hi:l}:{}}}),stats:e.min&&e.max&&e.mean!==null?{min:{t:e.min.t*1e3,v:e.min.v},max:{t:e.max.t*1e3,v:e.max.v},avg:e.mean}:null});function Ds(e){const s=e.items.map(Fs);return{phase:s.some(t=>t.stats)?"ok":"none",error:"",from:e.start*1e3,to:e.end*1e3,band:e.step_seconds!==null,series:s}}class cs{constructor(s){this.host=s,this.key="",this.ask=null,this.got=null,s.addController(this),this.poll=new gs(s),this.poll.every("history",6e4,()=>this.read(),{when:()=>!!this.ask&&this.got?.phase!=="off"})}hostConnected(){}for(s){const t=JSON.stringify(s);return t!==this.key&&(this.key=t,this.ask=s,this.got=null,s.meter_ids.length&&queueMicrotask(()=>void this.read())),this.got??{phase:s.meter_ids.length?"loading":"none",error:"",from:pe()-Ve[s.range],to:pe(),band:!1,series:[]}}async read(){const{ask:s,key:t}=this;if(!s)return;let a;try{a=Ds(await os().history(s))}catch(n){a=this.got?.phase==="ok"?this.got:{phase:Es(n)?"off":"error",error:Ke(n),from:pe()-Ve[s.range],to:pe(),band:!1,series:[]}}t===this.key&&(this.got=a,this.host.requestUpdate())}}var Is=Object.defineProperty,Ws=Object.getOwnPropertyDescriptor,ee=(e,s,t,a)=>{for(var n=a>1?void 0:a?Ws(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&Is(s,t,n),n};const Ge=["power","voltage","current","power_factor"];let H=class extends oe{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.parts=["now","charts","use"],this.past=new cs(this)}get range(){const e=this.params.get("range");return e&&Se.includes(e)?e:"day"}get metric(){const e=this.params.get("metric");return e&&Ge.includes(e)?e:"power"}render(){const e=this.meter;if(!e)return m;const s=S(e),t=Ue(e),[a,n,l]=["now","charts","use"].map(r=>this.parts.includes(r));return i`${a?s?i`<div class="grid" ?data-two=${t.length<3}>${this.power(e)}${this.matrix(e,t)}${this.layout==="phone"||t.length<3?m:this.balance(e)}</div>`:this.none(e):m}
      ${n||l?i`<div class="lower" ?data-one=${!n||!l||a&&!s}>${n?s?this.history(e):a?m:this.none(e):m}${l?i`<slot name="use"></slot>`:m}</div>`:m}`}none(e){return i`<section class="empty">${e.status==="paused"?i`<sw-state-panel compact state="empty" icon="pause" heading=${ne.paused}></sw-state-panel>`:i`<sw-state-panel compact state="empty" icon="activity" heading=${o("noLive")} hint=${o("noLiveHint")}></sw-state-panel>`}</section>`}power(e){const s=_(e,"power"),t=k(e,"power"),a=k(e,"power_factor"),n=k(e,"apparent_power"),l=this.layout==="phone",r=ls(ge(this.lines,[e.id]));return i`<section class="powerline"><h3>${o("loadNow")}</h3>
      <span class="num hero ${t===null||s.state==="old"?"none":""}">${t===null?"–":i`${L("power",t)}<span class="u">kW</span>`}</span>
      ${s.value===null?i`<span class="last">${t===null?N(s,"power"):o(s.state==="late"?"whyLate":"whyOld",{time:s.readAt?ae(s.readAt):""})}</span>${l?m:this.layout==="wide"&&n?this.triangle(e):m}`:i`${r&&r.v>0?i`<span class="last">${o("peakAt",{v:M(r.v),time:Je(r.t)})}</span>`:m}${l?m:n?this.layout==="wide"?this.triangle(e):m:s.value===0?i`<span class="last">${o("noLoad")}</span>`:m}`}
      <span class="pfl">${o("v_power_factor")} ${a===null||n===0?i`<span class="mut">–</span>`:i`<b class="num">${L("power_factor",a)}</b><span class="mut">${o(a<0?"capacitive":"inductive")}</span>`}${l&&s.value!==null?i`<span class="mut read">${o("readAgo",{t:ts(e.powerReadAt)})}</span>`:m}</span></section>`}triangle(e){const s=k(e,"power")??0,t=k(e,"reactive_power")??0,a=k(e,"apparent_power")??1,n=160,l=Math.abs(s)/a*n+14,r=Math.abs(t)/a*n,c=t>=0,h=c?r+24:24,d=c?24:24+r,p=r+48;return i`<svg class="tri" viewBox="0 0 240 ${p}" role="img" aria-label=${o("triSay",{p:L("power",s),q:L("reactive_power",t),s:L("apparent_power",a)})}>
      ${fs`<path d=${`M14 ${h}H${l}V${d}Z`}></path><line x1="14" y1=${h} x2=${l} y2=${d}></line><line x1=${l} y1=${h} x2=${l} y2=${d}></line><line class="p" x1="14" y1=${h} x2=${l} y2=${h}></line>
      <text x=${l+8} y=${(h+d)/2+4}>${M(t)} kvar</text>
      <text x=${l/2} y=${c?Math.max(14,d+(h-d)/2-12):d-r/2+24} text-anchor="middle">${M(a)} kVA</text>
      <text x=${l/2+7} y=${c?h+18:h-9} text-anchor="middle">${M(s)} kW</text>`}</svg>`}get limits(){return this.data?.limits??null}matrix(e,s){const{limits:t}=this,a=p=>p!==null&&t!==null&&(p<t.voltage_low||p>t.voltage_high),n=Cs.filter(p=>e.values[`${p}:`]||s.some(w=>e.values[`${p}:${w}`])),l=(p,w)=>{const g=_(e,p,w),f=p==="power_factor"&&k(e,p,w)!==null&&k(e,"apparent_power",w)===0;return i`<span role="cell" class="${w?"":"sum"} ${p==="voltage"&&a(k(e,p,w))?"warn":""}">${f?i`<span class="mut" title=${o("pfNoLoad")}>–</span>`:B(g,p)}</span>`},r=this.layout!=="wide"&&s.length>1&&n.some(p=>p!=="current"&&s.some(w=>L(p,k(e,p,w)).length>6)),c=["frequency","energy_import","energy_export"].filter(p=>e.values[`${p}:`]),h=this.layout!=="wide"&&c.some(p=>L(p,k(e,p)).length>10),d=o(s.length?"byPhase":"allNow");return i`<section class="mxs"><h3>${d}</h3>
      <div class="mx ${r?"big":""}" role="table" aria-label=${d} data-mc-matrix style=${s.length<3?`grid-template-columns:minmax(0,1.25fr) repeat(${s.length+1},minmax(0,1fr));grid-template-rows:auto repeat(${n.length},minmax(2.1rem,3.4rem))`:m}>
        <div role="row"><span role="columnheader"></span>${s.map(p=>i`<span role="columnheader"><i class="key t${p}"></i>L${p}</span>`)}<span role="columnheader" class="sum">${o("whole")}</span></div>
        ${n.map(p=>i`<div role="row"><span role="rowheader">${this.layout==="phone"?o(`s_${p}`):me(p)}${K[p]?i`<span class="u">${ss(p)}</span>`:m}</span>
          ${s.map(w=>l(p,w))}${(p==="voltage"||p==="current")&&s.length===3?i`<span role="cell" class="sum nil">${this.sp(e,p)==="–"||p==="current"&&!z(e,"power")?"–":o("spreadShort",{v:this.sp(e,p)})}</span>`:l(p,"")}</div>`)}
      </div>
      <div class="whole ${h?"big":""}">${c.map(p=>i`<div><small>${me(p)}</small><b>${B(_(e,p),p,!0)}</b></div>`)}</div></section>`}sp(e,s){const t=He(e,s);return t===null?"–":`${Y(t,s==="voltage"?1:0)}%`}balance(e){const s=E.map(p=>k(e,"current",p)),t=Math.max(...s.map(p=>p??0),.001),a=s.every(p=>p!==null),n=a?s.reduce((p,w)=>p+w,0)/3:0,l=E.map(p=>k(e,"voltage",p)),r=this.limits,c=r?(r.voltage_high-r.voltage_low)/5:0,h=p=>r?Math.min(99,Math.max(1,(p-(r.voltage_low-c))/(r.voltage_high-r.voltage_low+2*c)*100)):0,{gap:d}=e;return i`<section><h3>${o("balance")}</h3>
      <div class="line">${o("curByPhase")}<span class="push"></span><b class="num">${a&&n?this.sp(e,"current"):"–"}</b>${ie()}</div>
      <div class="bal">${E.map((p,w)=>i`<span class="phase"><i class="key t${p}"></i>L${p}</span><span class="bar t${p}"><i style="inline-size:${(s[w]??0)/t*100}%"></i>${n?i`<u style="inset-inline-start:${n/t*100}%"></u>`:m}</span>${B(_(e,"current",p),"current",!0)}`)}</div>
      ${r?i`<div class="line">${o("voltRange")}<span class="push"></span><span class="num mut">${r.voltage_low.toFixed(0)}–${r.voltage_high.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${E.map((p,w)=>`L${p} ${l[w]??"–"} V`).join(", ")}><span class="track"></span>
        ${E.map((p,w)=>l[w]===null?m:i`<b class="t${p}" style="inset-inline-start:${h(l[w])}%"></b>`)}
        <small style="inset-inline-start:${h(r.voltage_low)}%">${r.voltage_low.toFixed(0)}</small><small style="inset-inline-start:50%">${r.voltage_nominal}</small><small style="inset-inline-start:${h(r.voltage_high)}%">${r.voltage_high.toFixed(0)}</small></div>`:m}
      ${d?i`<div class="line" title=${o("gapWhat")}>${o("gapUnder")}<span class="push"></span><b class="num">${M(d.gap)}<span class="u">kW</span></b>${ie()}</div>`:m}</section>`}asked(e){const s=this.metric==="voltage"||this.metric==="current"?Ue(e):[];return this.past.for({meter_ids:[e.id],key:this.metric,slots:s,range:this.range})}history(e){const{metric:s,range:t,limits:a}=this,n=this.asked(e),l=n.series.map(u=>({l:{id:u.slot||"p",name:u.slot?`L${u.slot}`:me(s),tone:Number(u.slot)||1,points:u.points},s:u.stats})),r=l.map(u=>u.l),c=K[s],h=s==="power_factor"||s==="power"&&(l[0]?.s?.max.v??0)<10?2:1,d=u=>Y(u,h),p=l.flatMap(u=>u.s?[u.s.min.v,u.s.max.v]:[]),w=a?[a.voltage_low,a.voltage_high]:[],g=s==="voltage"?w.filter((u,b)=>p.some(v=>Math.abs(v-u)<4||(b?v>u:v<u))).map(u=>({v:u,label:o("limit",{v:u.toFixed(0)})})):s==="power_factor"&&a?[{v:a.pf_min,label:o("limit",{v:String(a.pf_min)})}]:[],f=l.length===1?l[0]?.s:null;return i`<section class="hist"><div class="bar1"><h3>${be.find(u=>u.id==="charts")?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${o("metric")} .value=${s} .options=${Ge.map(u=>({value:u,label:o(`m_${u}`)}))} @change=${u=>$(this,{metric:u.detail.value})}></sw-segmented>
        <sw-segmented size="sm" label=${o("range")} .value=${t} .options=${Se.map(u=>({value:u,label:o(`r_${u}`)}))} @change=${u=>$(this,{range:u.detail.value})}></sw-segmented></div>
      ${n.phase!=="ok"?as(n):i`<div class="stats">${f?i`<span>${o("min")} <b class="num">${d(f.min.v)}</b></span><span>${o("avg")} <b class="num">${d(f.avg)}</b></span><span>${o("max")} <b class="num">${d(f.max.v)}</b></span><span class="mut">${c}</span>`:l.map(({l:u,s:b})=>i`<span class="phase"><i class="key t${u.tone}"></i>${u.name} <span class="num">${b?`${d(b.min.v)}–${d(b.max.v)}`:"–"}</span></span>`)}${l.length>1?i`<span class="mut">${c}, ${o("minToMax")}</span>`:m}</div>
      <mc-chart ?band=${n.band&&r.length===1} ?marks=${r.length===1} ?zero=${s==="power"||s==="current"} label=${`${me(s)}, ${o(`r_${t}`)}`} .unit=${c} .digits=${h} .from=${n.from} .to=${n.to} .lines=${r} .refs=${g}></mc-chart>`}</section>`}};H.styles=[$e,xe,J`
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
        ${te}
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
    `];ee([x({attribute:!1})],H.prototype,"meter",2);ee([x({attribute:!1})],H.prototype,"data",2);ee([x({attribute:!1})],H.prototype,"lines",2);ee([x({attribute:!1})],H.prototype,"params",2);ee([x()],H.prototype,"layout",2);ee([x({attribute:!1})],H.prototype,"parts",2);H=ee([Q("mc-meter-now")],H);function Be(e,s,t){const a=bs(e,[...s]),n=s.find(l=>l.id===t);return{items:n&&!a.includes(n)?[...a,n]:a,at:(n??a[0])?.id??""}}function Vs(e){const{items:s,at:t}=Be("infra.electricity.control",Xe,e.get("view"));return{items:s.map(a=>({...a,href:`${vs}?view=${a.id}`})),at:t}}const Gs={wide:[{parts:["now","charts","use"],name:()=>o("view_live")},{parts:["readings","manage"],name:()=>o("view_care")}],mid:[{parts:["now"]},{parts:["charts","use"],name:()=>o("mid_charts")},{parts:["readings","manage"],name:()=>o("view_care")}],phone:be.map(e=>({parts:[e.id]}))},Ks=e=>Be("infra.electricity.meter",be,e.get("part")).at;function Xs(e,s){const{items:t,at:a}=Be("infra.electricity.meter",be,e.get("part")),n=[];for(const l of Gs[s]){const r=t.filter(d=>l.parts.includes(d.id)),c=r[0];if(!c)continue;const h=r.length>1&&r.length===l.parts.length&&l.name;n.push({...c,...r.length>1?{label:h?h():r.map(d=>d.label).join(", "),short:void 0}:{},parts:r.map(d=>d.id),attrs:{"data-part":c.id}})}return n.sort((l,r)=>t.findIndex(c=>c.id===l.id)-t.findIndex(c=>c.id===r.id)),{items:n,at:n.find(l=>l.parts.includes(a))??n[0]}}var Ys=Object.defineProperty,Zs=Object.getOwnPropertyDescriptor,se=(e,s,t,a)=>{for(var n=a>1?void 0:a?Zs(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&Ys(s,t,n),n};let U=class extends ns{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.rows=new ye(this)}get meters(){return this.data?.meters??[]}get alerts(){return this.data?.alerts.get(this.meter?.id??"")??[]}render(){const e=this.detail;if(this.phase==="error")return i`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${()=>void this.load()}></sw-state-panel>`;if(!e||!this.meter)return i`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:s}=this,{items:t,at:a}=Xs(this.params,s),n=a.parts.some(c=>c==="readings"||c==="manage"),l=this.rows.bar({section:"infra.electricity.meter",label:o("parts"),items:t,at:a.id,phone:s==="phone",pick:c=>$(this,{part:c===t[0]?.id?null:c})}),r=s==="wide"||s==="mid"&&this.rows.asMenu(t.length);return i`${this.top(e,this.meter,r?l:m)}${this.banner(this.meter)}${r?m:l}
      ${n?this.care(e,this.meter,a.parts):this.liveParts(e,this.meter,a.parts)}${this.renderDialogs()}`}top(e,s,t){const a=this.meters,n=a.findIndex(p=>p.id===s.id),l=p=>a[(n+p+a.length)%a.length],r=this.layout==="phone",c=Ae(this.alerts),h=Ye().bills,d=s.detailReadAt;return i`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${o("backAll")} title=${o("backAll")} @click=${()=>this.back?window.location.hash=this.back:$(this,{meter:null,part:null,from:null},!0)}></sw-button>
      <div class="who"><h2><span class="cut" title=${e.name} data-meter-name>${e.name}</span><span class="chip ${es[e.status]}" data-meter-status=${e.status}>${ne[e.status]}</span>${e.main&&!r?i`<span class="chip c-acc nodot" data-meter-main>${o("of_main")}</span>`:m}${c&&!r?i`<span class="chip c-warn">${c}</span>`:m}</h2>
        <p>${s.customer?h&&s.customerId?i`<a class="link" href=${D.customer(s.customerId)} data-meter-customer title=${s.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${s.customer}</span></a>`:i`<span class="cut" title=${s.customer}>${s.customer}</span>`:i`<span class="mut">${s.whose}</span>`}
          ${s.accounts.map(p=>i`<a class="link" href=${D.account(p.id)} data-meter-account=${p.id} title=${p.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${p.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${r?m:i`<span class="readat">${e.status==="paused"||!S(s)?m:X(s)||F(s)?ve(s,d):o("readAgo",{t:ve(s,d)})}</span>`}
      ${t}
      <div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${o("prevMeter")} title=${l(-1)?.name??""} @click=${()=>$(this,{meter:l(-1)?.id??s.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${o("nextMeter")} title=${l(1)?.name??""} @click=${()=>$(this,{meter:l(1)?.id??s.id})}></sw-button></div>
    </div>`}banner(e){const s=this.alerts[0];if(!s)return X(e)||F(e)?i`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${N(_(e,"power"),"power")}</span></div>`:m;const t=s.kind==="silent"?N(_(e,"power"),"power"):[he(s),is(s)].filter(Boolean).join(", ");return i`<div class="note ${s.kind}" role="status"><sw-icon name=${s.kind==="never"?"info":"warning"} size="16"></sw-icon><span>${t}</span></div>`}liveParts(e,s,t){const a=i`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${[["counterNow",e.reading_kwh],["today",e.today_kwh],["month",e.month_kwh]].map(([n,l])=>i`<span>${o(n)} <b class="num" data-fig=${n}>${Oe(l)}</b></span>`)}<span class="mut">${o("kwh")}</span></div></div>`;return t.every(n=>n==="use")?a:i`<mc-meter-now class="live" layout=${this.layout} .parts=${t} .meter=${s} .data=${this.data} .lines=${this.lines} .params=${this.params}>${t.includes("use")?a:m}</mc-meter-now>`}care(e,s,t){const a=this.meters.find(r=>r.id===s.parent),n=i`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`,l=i`<div class="card pane" data-meter-manage><h3>${be.find(r=>r.id==="manage")?.label}</h3>${this.renderFacts(e)}
        <dl class="kv">${a?i`<dt>${o("feeds")}</dt><dd><a href=${O(a.id)}>${a.name}</a></dd>`:m}
          ${s.model?i`<dt>${o("model")}</dt><dd><span class="num">${s.model}</span></dd>`:m}${s.address===null?m:i`<dt>${o("address")}</dt><dd><span class="num">${s.address}</span></dd>`}</dl>
        ${this.renderEpochs(e)}${this.renderManage(e)}</div>`;return i`<div class="care" data-meter-card=${e.id}>${t.map(r=>r==="readings"?n:l)}</div>`}};U.styles=[...ns.styles,J`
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
      :host([layout='phone']) .top {
        flex-wrap: wrap;
      }
      :host([layout='phone']) .who {
        flex: 1 1 0;
      }
      :host([layout='phone']) .who p {
        flex-wrap: wrap;
      }
    `];se([x({attribute:!1})],U.prototype,"meter",2);se([x({attribute:!1})],U.prototype,"data",2);se([x({attribute:!1})],U.prototype,"lines",2);se([x({attribute:!1})],U.prototype,"params",2);se([x()],U.prototype,"layout",2);se([x()],U.prototype,"back",2);U=se([Q("elec-meter-page")],U);var Js=Object.defineProperty,Qs=Object.getOwnPropertyDescriptor,Re=(e,s,t,a)=>{for(var n=a>1?void 0:a?Qs(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&Js(s,t,n),n};const Me=4;function et(e){const s=Math.max(0,...e.map(t=>Math.abs(t.v??0)));return e.map(t=>({t:t.t,v:t.v===null||!s?t.v:t.v/s*100}))}let re=class extends oe{constructor(){super(...arguments),this.rows=new ye(this),this.history=new cs(this),this.data=null,this.params=new URLSearchParams,this.layout="wide"}get meters(){return this.data?.meters??[]}get slots(){const e=this.params.get("ids");return(e===null?this.meters.filter(a=>a.role==="unit"&&z(a,"power")).sort((a,n)=>(z(n,"power")??0)-(z(a,"power")??0)).slice(0,2).map(a=>a.id):e.split(",")).slice(0,Me).map(a=>this.meters.some(n=>n.id===a)?a:"")}set(e){$(this,{ids:e.length?e.join(","):","})}add(e){const s=this.slots,t=s.indexOf("");t>=0?s[t]=e:s.length<Me&&s.push(e),this.set(s)}render(){const e=Se.includes(this.params.get("range"))?this.params.get("range"):"day",s=this.params.get("metric")==="power_factor"?"power_factor":"power",t=s==="power"&&this.params.get("scale")==="pct",a=this.slots.map((d,p)=>({m:this.meters.find(w=>w.id===d),tone:p+1})).filter(d=>!!d.m),n=this.history.for({meter_ids:a.map(({m:d})=>d.id),key:s,slots:[],range:e}),l=a.map(({m:d,tone:p})=>{const w=n.series.find(g=>g.meterId===d.id);return{m:d,tone:p,pts:w?.points??[],s:w?.stats??null}}),r=l.map(({m:d,tone:p,pts:w})=>({id:d.id,name:d.name,tone:p,points:t?et(w):w})),c=this.layout==="phone",h=[...new Set(this.meters.map(d=>d.floor))].flatMap(d=>this.meters.filter(p=>p.floor===d&&S(p)&&!this.slots.includes(p.id)).map(p=>({id:p.id,label:p.name,group:p.floorName})));return i`<div class="pick">
        ${a.map(({m:d,tone:p})=>i`<span class="one"><i class="key t${p}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${O(d.id)} title=${d.name}>${d.name}</a>
          <button type="button" aria-label=${o("takeOut",{name:d.name})} title=${o("takeOut",{name:d.name})} @click=${()=>this.set(this.slots.map(w=>w===d.id?"":w))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${a.length<Me?this.rows.menu({icon:"plus",add:!0,label:o("addMeter"),value:"",items:h,pick:d=>this.add(d)}):m}
        <span class="push"></span>
        <sw-segmented size="sm" label=${o("metric")} .value=${t?"pct":s} .options=${[{value:"power",label:o("m_power")},{value:"pct",label:o("pctPeak")},{value:"power_factor",label:o("m_power_factor")}]}
          @change=${d=>$(this,d.detail.value==="pct"?{metric:null,scale:"pct"}:{metric:d.detail.value==="power"?null:d.detail.value,scale:null})}></sw-segmented>
        <sw-segmented size="sm" label=${o("range")} .value=${e} .options=${Se.map(d=>({value:d,label:o(`r_${d}`)}))} @change=${d=>$(this,{range:d.detail.value})}></sw-segmented></div>
      ${a.length?i`<div class="box chart"><div class="head">${t?o("pctPeak"):me(s)}<span class="u">${t?"%":K[s]}</span>${t?ie():m}</div>
          ${n.phase==="ok"?i`<mc-chart ?zero=${s==="power"} label=${o("compareSay")} .unit=${t?"%":K[s]} .digits=${t?0:s==="power"?1:2} .from=${n.from} .to=${n.to} .lines=${r}></mc-chart>`:as(n)}</div>
        <div class="box">${this.table(l,s,c)}</div>`:i`<sw-state-panel state="empty" icon="activity" heading=${o("pickMeters")} hint=${o("pickHint",{n:Me})}></sw-state-panel>`}`}table(e,s,t){const a=r=>r===void 0?"–":s==="power"?M(r):Y(r,2),n=(r,c)=>c===null?i`<span class="num mut" title=${N(_(r,"energy_import"),"energy_import")}>–</span>`:i`<span class="num ${c===0?"zero":""}">${M(c)}</span>`,l=t?["now","max","today"]:["now","min","avg","max","today","month"];return i`<div class="sum" role="table" aria-label=${o("compareSay")} style="--n:${l.length}">
      <div role="row"><span role="columnheader">${o("meter")}</span>${l.map(r=>i`<span role="columnheader">${o(r)}${r==="today"||r==="month"?i`<span class="u">${o("kwh")}</span>`:K[s]&&!t?i`<span class="u">${K[s]}</span>`:m}</span>`)}</div>
      ${e.map(({m:r,tone:c,s:h})=>i`<div role="row"><span role="rowheader"><i class="key t${c}"></i><span class="cut" title=${r.name}>${r.name}</span>${this.layout==="wide"?i`<span class="cut mut" style="font-weight:400">${r.customer??""}</span>`:m}</span>
        ${l.map(d=>i`<span role="cell">${d==="now"?s==="power"?z(r,"power")===null?B(_(r,"power"),"power"):i`<b class="num">${M(z(r,"power"))}</b>`:z(r,"power_factor")!==null&&z(r,"apparent_power")!==0?i`<b class="num">${L("power_factor",z(r,"power_factor"))}</b>`:i`<span class="mut">–</span>`:d==="today"?n(r,r.today):d==="month"?n(r,r.month):i`<span class="num">${a(d==="min"?h?.min.v:d==="max"?h?.max.v:h?.avg)}</span>`}</span>`)}</div>`)}
    </div>`}};re.styles=[$e,xe,J`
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
        ${te}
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
      :host([layout='phone']) .one {
        max-inline-size: 11rem;
        font-size: var(--sw-fs-sm);
      }
      :host([layout='phone']) .one button {
        inline-size: 2.75rem;
        block-size: 2.75rem;
      }
    `];Re([x({attribute:!1})],re.prototype,"data",2);Re([x({attribute:!1})],re.prototype,"params",2);Re([x()],re.prototype,"layout",2);re=Re([Q("mc-compare")],re);function st(e,s,t,a){const n=f=>G(f,e),l=e.filter(f=>!f.parent&&n(f).length),r=e.find(f=>f.id===s&&n(f).length),c=r?t?r:e.find(f=>f.id===r.parent)??r:l[0];if(!c)return null;const h=n(c),d=h.filter(f=>n(f).length),p=h.filter(f=>!n(f).length),w=p.length>0&&h.length>a,g=r&&r!==c?r:t&&w?c:d[0]??c;return{roots:l,head:c,boards:d,leaves:p,grouped:w,open:g,kids:g===c&&d.length?p:n(g)}}var tt=Object.defineProperty,at=Object.getOwnPropertyDescriptor,I=(e,s,t,a)=>{for(var n=a>1?void 0:a?at(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&tt(s,t,n),n};let j=class extends oe{constructor(){super(...arguments),this.data=null,this.lines=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.busPage=0,this.box=new fe(this,".kids"),this.bus=new fe(this,".bus"),this.rows=new ye(this)}willUpdate(e){e.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.busPage=Number(this.params.get("bus"))||0)}get meters(){return this.data?.meters??[]}sayBoard(e,s){return`${e.name}: ${we(e,this.alerts.get(e.id)??[])}${s?`. ${o(s===1?"badUnder1":"badUnderN",{n:s})}`:""}`}get alerts(){return this.data?.alerts??new Map}st(e){return rs(e,this.alerts.get(e.id)??[])}weight(e,s){return!e||!s?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,Math.abs(e/s)))).toFixed(2)}rem`}load(e){const s=k(e,"power");return e.status==="reporting"&&!S(e)?i`<b class="mut" title=${o("noLive")}>–</b>`:e.status!=="reporting"||s===null?i`<b style="font-size:var(--sw-fs-sm);color:${e.status==="paused"?"var(--sw-text-3)":"var(--sw-warning-text)"}" title=${N(_(e,"power"),"power")}>${e.status==="reporting"?o("noRead"):ne[e.status]}</b>`:i`<b class="num ${s===0?"zero":""}" style=${F(e)?"color:var(--sw-text-3);font-weight:400":m} title=${X(e)||F(e)?N(_(e,"power"),"power"):m}>${s===0?"0":M(s)}<span class="u">kW</span></b>`}far(e){return e.pct!==null&&Math.abs(e.pct)>(this.data?.limits.gap_pct??1/0)}gapNode(e,s=!1){return i`<div class="node gap ${this.far(e)?"warn":""}" title=${o("gapWhat")}><span class="nm cut">${o("gap")}</span><b class="num">${M(e.gap)}<span class="u">kW</span></b>${s||e.pct===null?m:i`<small>${Y(e.pct,1)}%</small>`}${ie()}</div>`}readAt(e){return S(e)&&e.status!=="paused"?i`<small>${X(e)||F(e)?ve(e,e.powerReadAt):o("readAgo",{t:ts(e.powerReadAt)})}</small>`:m}render(){const e=Math.max(3,Math.min(12,Math.floor((this.bus.w||1e3)/(this.layout==="mid"?100:118))-1)),s=st(this.meters,this.params.get("board"),this.params.get("direct")==="1",e);if(!s)return this.unknown();if(this.layout==="phone")return this.phone(s);const{head:t,boards:a,leaves:n,grouped:l,open:r}=s,c=z(t,"power")??Math.max(...G(t,this.meters).map(v=>Math.abs(k(v,"power")??0)),.001),h=t.gap,d=Math.max(1,e-(l?1:n.length)),p=Math.max(1,Math.ceil(a.length/d)),w=this.busPage||Math.floor(Math.max(0,a.indexOf(r))/d)+1,g=a.slice((w-1)*d,w*d),f=g.length+(l?1:n.length)+(h?1:0),u=r===t?g.length:g.indexOf(r),b=i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a><span class="drop" style="--w:${this.weight(c,c)}"></span></div>`;return a.length?i`${this.bar(s,w,p)}${b}
      <div class="bus"></div>
      <div class="feeds" style="--n:${f}">${g.map(v=>{const P=z(v,"power"),T=G(v,this.meters),le=T.filter(y=>["alert","silent"].includes(this.st(y))).length;return i`<div class="feed"><span class="wire ${P?"":"off"}" style="--w:${this.weight(P,c)}"><small class="num">${je(P,c)}</small></span>
          <button class="node" type="button" aria-pressed=${v===r} data-s=${this.st(v)} title=${this.sayBoard(v,le)} @click=${()=>$(this,{board:v.id,direct:null})}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${le?i`<span class="bad">${o("badUnder",{n:le})}</span>`:o("metersN",{n:T.length})}</small></button></div>`})}${l?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>
          <button class="node" type="button" aria-pressed=${r===t} @click=${()=>$(this,{board:t.id,direct:"1"})}><span class="nm cut">${o("others")}</span><b class="num">${n.length}</b><small class="cut">${o("noBoard")}</small></button></div>`:n.map(v=>i`<div class="feed"><span class="wire ${z(v,"power")?"":"off"}" style="--w:${this.weight(z(v,"power"),c)}"><small class="num">${je(z(v,"power"),c)}</small></span>
          <a class="node" href=${O(v.id)} data-s=${this.st(v)} title=${`${v.name}, ${v.whose}`}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${v.whose}</small></a></div>`)}${h?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(h)}</div>`:m}</div>
      <div class="link" style="--n:${f}">${u>=0?i`<i style="grid-column:${u+1};--w:${r===t?"0.12rem":this.weight(z(r,"power"),c)}"></i>`:m}</div>
      ${this.panel(r,s.kids,r!==t)}${this.source()}`:i`${this.bar(s,1,1)}${b}<span class="bus" style="block-size:0"></span>${this.panel(r,s.kids,!0)}${this.source()}`}unknown(){return i`<sw-state-panel state="empty" icon="route" data-no-tree heading=${o("noTree")} hint=${o(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?o("setTree"):""}
      @action=${()=>window.location.hash=D.settings("meter-tree")}></sw-state-panel>`}bar({roots:e,head:s},t,a){const n=this.meters.find(r=>r.id===s.parent),l=r=>{const c=this.meters.find(h=>h.id===r.parent);return c?l(c):r};return e.length<2&&!n&&a<2?m:i`<div class="bar">${e.length>1?this.rows.menu({icon:"route",label:o("mains"),value:l(s).id,items:e.map(r=>({id:r.id,label:r.name})),pick:r=>$(this,{board:r,direct:null})}):m}
      ${n?i`<button class="linkbtn" type="button" @click=${()=>$(this,{board:s.id,direct:null})}><sw-icon name="chevronBack" size="14"></sw-icon>${n.name}</button>`:m}
      ${a>1?i`<sw-pager class="push" .page=${t} .pages=${a} @page-change=${r=>$(this,{bus:String(r.detail.page)})}></sw-pager>`:m}</div>`}source(){const e=this.data?.tree.not_placed??0;return i`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${o("treeFrom")}${e?i`<span>${e===1?o("leftOne"):o("leftN",{n:e})}</span>`:m}
      ${this.canManage?i`<a class="linkbtn" href=${D.settings("meter-tree")}>${o("changeTree")}</a>`:m}</p>`}panel(e,s,t){const a=t?e.gap:null,n=s.length+(a?1:0),l=this.layout==="mid"?104:118,r=Math.max(1,Math.min(Math.ceil(n/Math.max(1,Math.floor(this.box.w/l))),Math.max(1,Math.floor(this.box.h/74)))),c=Math.max(1,Math.floor(this.box.w/l)),h={cols:Math.min(c,Math.ceil(n/r)),per:Math.min(n,c*r)},d=Math.min(256,Math.floor(this.box.h/r)),p=d>=112,w=d>=216,g=Math.max(...s.map(v=>Math.abs(k(v,"power")??0)),.001),f=Math.ceil(n/h.per),u=(Math.min(this.page,f)-1)*h.per,b=[...s.map(v=>({k:v,gap:null})),...a?[{k:null,gap:a}]:[]].slice(u,u+h.per);return i`<div class="panel" data-mc-panel><div class="phead"><h2>${e.name}</h2>
        ${a?i`<span>${o("onBoard")} <b class="num">${M(a.own)}</b> kW</span><span>${o("sumUnder")} <b class="num">${M(a.sum)}</b> kW</span>${a.missing?i`<span class="bad">${Ze(a.missing)}</span>`:m}`:i`<span class=${e.status==="reporting"?"":"bad"}>${t?we(e,this.alerts.get(e.id)??[]):o("metersN",{n:s.length})}</span>`}
        <a class="linkbtn push" href=${O(e.id)}>${o("toMeter")}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${f>1?i`<sw-pager .page=${Math.min(this.page,f)} .pages=${f} @page-change=${v=>$(this,{page:String(v.detail.page)})}></sw-pager>`:m}</div>
      <div class="kids">${this.box.h?i`<div class="cells" style="grid-template-columns:repeat(${h.cols},minmax(0,1fr));grid-auto-rows:${d}px">
        ${b.map(({k:v,gap:P})=>v?i`<div class="kid"><span class="wire ${k(v,"power")?"":"off"}" style="--w:${this.weight(k(v,"power"),g)}"></span>
            ${this.kid(v,p,w)}</div>`:P?i`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(P,!0)}</div>`:m)}</div>`:m}</div></div>`}kid(e,s,t){const a=G(e,this.meters).length,n=[e.name,e.customer,we(e,this.alerts.get(e.id)??[]),ve(e,e.powerReadAt)].filter(Boolean).join(", "),l=a?o("metersN",{n:a}):this.st(e)==="never"?o("al_never"):e.customer??" ",r=Ue(e),c=i`<span class="nm cut">${e.name}</span>${this.load(e)}${s?i`<small class="cut">${l}</small>${S(e)?i`<span class="sp">${Qe(ge(this.lines,[e.id]),84,t?40:24)}</span>`:m}`:m}${t&&r.length?i`<span class="amps num">${r.map(h=>i`<span><i class="key t${h}"></i>L${h}</span><span>${B(_(e,"current",h),"current",!0)}</span>`)}</span>`:m}`;return a?i`<button class="node" type="button" data-s=${this.st(e)} title=${n} @click=${()=>$(this,{board:e.id,direct:null},!0)}>${c}</button>`:i`<a class="node" href=${O(e.id)} data-s=${this.st(e)} title=${n}>${c}</a>`}phone({roots:e}){const t=this.meters.find(g=>g.id===this.params.get("board")&&G(g,this.meters).length)??e[0],a=G(t,this.meters),n=this.meters.find(g=>g.id===t.parent)??(t===e[0]?void 0:e[0]),l=z(t,"power"),r=t.gap,c=Math.max(...a.map(g=>Math.abs(k(g,"power")??0)),.001),h=[...a.map(g=>({k:g})),...r?[{k:null}]:[]],d=Math.max(3,Math.floor((this.box.h||420)/(3.6*de()))),p=Math.ceil(h.length/d),w=Math.min(this.page,p);return i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a></div>
      <div class="kids tree">${h.slice((w-1)*d,w*d).map(({k:g})=>{if(!g)return r?i`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${this.far(r)?"warn":""}"><span class="nm">${o("gap")}</span>${ie()}<b class="num">${M(r.gap)}<span class="u">kW</span></b></div></div>`:m;const f=this.st(g),u=k(g,"power"),b=G(g,this.meters).length,v=b?`${je(u,l)}, ${o("metersN",{n:b})}`:f==="never"?o("al_never"):g.whose,P=i`<span class="nm"><span class="cut">${g.name}</span><small class="cut">${v}</small></span>${f==="alert"?i`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${Ae(this.alerts.get(g.id)??[])}></sw-icon>`:m}${this.load(g)}`;return i`<div class="branch"><i class=${k(g,"power")?"":"off"} style="--w:${this.weight(k(g,"power"),c)}"></i>${b?i`<button class="node" type="button" data-s=${f} @click=${()=>$(this,{board:g.id,direct:null},!0)}>${P}</button>`:i`<a class="node" href=${O(g.id)} data-s=${f}>${P}</a>`}</div>`})}</div>
      ${this.source()}
      <div class="foot">${n?i`<button class="linkbtn" type="button" @click=${()=>$(this,{board:n===e[0]?null:n.id},!0)}><sw-icon name="chevronBack" size="14"></sw-icon>${n===e[0]?o("allBoards"):n.name}</button>`:e.length>1?this.rows.menu({icon:"route",label:o("mains"),value:t.id,items:e.map(g=>({id:g.id,label:g.name})),pick:g=>$(this,{board:g})}):i`<span></span>`}
        ${p>1?i`<sw-pager .page=${w} .pages=${p} @page-change=${g=>$(this,{page:String(g.detail.page)})}></sw-pager>`:m}</div>`}};j.styles=[$e,xe,J`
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
    `];I([x({attribute:!1})],j.prototype,"data",2);I([x({attribute:!1})],j.prototype,"lines",2);I([x({type:Boolean})],j.prototype,"canManage",2);I([x({attribute:!1})],j.prototype,"params",2);I([x()],j.prototype,"layout",2);I([R()],j.prototype,"page",2);I([R()],j.prototype,"busPage",2);j=I([Q("mc-diagram")],j);var nt=Object.defineProperty,it=Object.getOwnPropertyDescriptor,W=(e,s,t,a)=>{for(var n=a>1?void 0:a?it(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&nt(s,t,n),n};let q=class extends oe{constructor(){super(...arguments),this.data=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.past=null,this.failed="",this.box=new fe(this,".list")}willUpdate(e){e.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.ended&&(!this.past||this.past.kind!==this.kind)&&(this.past=null,this.readPast(this.kind)))}get ended(){return this.params.get("ended")==="1"}get kind(){const e=this.params.get("kind");return e&&ue.includes(e)?e:null}async readPast(e,s=null){this.failed="";try{const t=await os().alerts({state:"ended",kind:e,limit:100,before:s});if(e!==this.kind)return;const a=new Map((this.data?.meters??[]).map(l=>[l.id,l])),n=t.items.flatMap(l=>a.has(l.meter_id)?[Ss(a.get(l.meter_id),l)]:[]);this.past={kind:e,items:s?[...this.past?.items??[],...n]:n,next:t.next_before}}catch(t){this.failed=Ke(t)}}render(){const{data:e,kind:s,ended:t}=this;if(!e)return m;const a=[...e.alerts.values()].flat().sort((b,v)=>ue.indexOf(b.kind)-ue.indexOf(v.kind)||(v.since??0)-(b.since??0)),n=a.filter(b=>b.kind!=="never"),l=t?this.past?.items??[]:s?a.filter(b=>b.kind===s):n,r=this.layout==="phone",c=Math.max(3,Math.floor(this.box.h/(r?64:56))),h=Math.ceil(l.length/c),d=Math.min(this.page,Math.max(1,h)),p=e.limits,w=b=>o(`lim_${b}`,{lo:Math.round(p.voltage_low),hi:Math.round(p.voltage_high),pct:p.spread_pct,a:p.spread_min_a,pf:p.pf_min,gap:p.gap_pct,n:p.silent_after_minutes}),g=(b,v,P,T)=>i`<button class="kind" type="button" aria-pressed=${s===b} ?disabled=${!v&&!t} @click=${()=>$(this,{kind:b})}>
      <span class="ic ${b??"all"}"><sw-icon name=${b?Te[b]:"list"} size="17"></sw-icon></span><b class="cut" title=${P}>${P}</b><small class="cut" title=${T}>${T}</small>${t?m:i`<span class="n num">${v}</span>`}</button>`,f=t&&this.failed?i`<sw-state-panel state="error" heading=${o("historyFailed")} hint=${this.failed} @action=${()=>void this.readPast(s)}></sw-state-panel>`:t&&!this.past?i`<sw-state-panel state="loading"></sw-state-panel>`:l.length?this.box.h?l.slice((d-1)*c,d*c).map(b=>this.row(b)):m:i`<sw-state-panel state="empty" icon="check" heading=${o(t?"noPast":"noAlerts")}></sw-state-panel>`,u=t&&d>=h?this.past?.next??null:null;return i`<div class="kinds" role="group" aria-label=${o("alerts")}>${r?m:g(null,n.length,o("allFaults"),o("lim_all"))}
        ${ue.map(b=>g(b,a.filter(v=>v.kind===b).length,r?o(`ph_${b}`):Ee(b),w(b)))}
        ${this.canManage&&!r?i`<a class="set" href=${D.settings("meter-alerts")}><sw-icon name="edit" size="15"></sw-icon>${o("changeLimits")}</a>`:m}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${r} label=${o("alerts")} .value=${t?"ended":"open"} .options=${[{value:"open",label:o("openNow")},{value:"ended",label:o("endedOnes")}]}
          @change=${b=>$(this,{ended:b.detail.value==="ended"?"1":null})}></sw-segmented></div>
        <div class="list" data-mc-alerts>${f}</div>
        ${!t&&(s==="never"||s==="gap")||h>1||u?i`<div class="foot"><span>${t?"":s==="never"?o("neverHint"):s==="gap"?o("treeFrom"):""}</span>
          ${u?i`<button class="linkbtn" type="button" @click=${()=>void this.readPast(s,u)}>${o("older")}</button>`:m}
          ${h>1?i`<sw-pager .page=${d} .pages=${h} @page-change=${b=>$(this,{page:String(b.detail.page)})}></sw-pager>`:m}</div>`:m}</div>`}row(e){const s=e.meter,t=this.data?.meters.find(r=>r.id===s.parent)?.name??"",a=i`<span class="ic ${e.kind}"><sw-icon name=${Te[e.kind]} size="17"></sw-icon></span>`,n=e.since===null?o("sinceStart"):e.until===null?o("since",{t:ae(e.since)}):`${ae(e.since)}, ${_s(e.until-e.since)}`,l=i`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;return this.layout==="phone"?i`<a class="row" href=${O(s.id)}>${a}<span class="two"><b class="cut">${s.name}</b><small class="cut" title=${he(e)}>${he(e)}</small></span><span class="since">${e.since===null?"":ae(e.since)}</span></a>`:i`<a class="row" href=${O(s.id)}>${a}
      <span class="two"><b class="cut" title=${s.name}>${s.name}</b><small class="cut">${s.whose}</small></span>
      <span class="two"><b class="cut" title=${he(e)}>${he(e)}</b><small class="cut">${[n,e.kind==="never"||e.until!==null?"":is(e)].filter(Boolean).join(", ")}</small></span>
      ${this.layout==="mid"?m:i`<span class="two"><span class="cut">${s.floorName}</span><small class="cut">${t}</small></span>`}${l}</a>`}};q.styles=[$e,xe,J`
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
        ${te}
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
    `];W([x({attribute:!1})],q.prototype,"data",2);W([x({type:Boolean})],q.prototype,"canManage",2);W([x({attribute:!1})],q.prototype,"params",2);W([x()],q.prototype,"layout",2);W([R()],q.prototype,"page",2);W([R()],q.prototype,"past",2);W([R()],q.prototype,"failed",2);q=W([Q("mc-alerts")],q);var rt=Object.defineProperty,ot=Object.getOwnPropertyDescriptor,ke=(e,s,t,a)=>{for(var n=a>1?void 0:a?ot(s,t):s,l=e.length-1,r;l>=0;l--)(r=e[l])&&(n=(a?r(s,t,n):r(n))||n);return a&&n&&rt(s,t,n),n};const Pe="/infra/electricity/control";let Z=class extends oe{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.layout="wide",this.access=Ye(),this.rows=new ye(this),this.control=new Rs(this,!0),this.onGo=e=>{const s=new URLSearchParams(this.params);if(!s.has("meter")&&!["meter","page","bus"].some(t=>t in e.detail.patch))for(const t of["page","bus"])s.delete(t);for(const[t,a]of Object.entries(e.detail.patch))a===null||a===""?s.delete(t):s.set(t,a);e.detail.push?ce(Pe,Object.fromEntries(s)):($s(Pe,s),this.params=s)},this.onRemoved=e=>{e.composedPath()[0]===e.currentTarget&&ce(Pe)}}connectedCallback(){super.connectedCallback(),this.stop=xs(e=>this.access=e),this.addEventListener("mc-go",this.onGo),this.ro=new ResizeObserver(([e])=>{const s=e?.contentRect.width??0,t=s<600?"phone":s<1080?"mid":"wide";this.dataset.layout=t,this.layout=t}),this.ro.observe(this)}disconnectedCallback(){this.stop?.(),this.removeEventListener("mc-go",this.onGo),this.ro?.disconnect(),super.disconnectedCallback()}back(){const[e,s=""]=(this.params.get("from")??"").split(":");return e==="meters"?"#/infra/electricity/meters":s&&e==="account"?D.account(s):s&&e==="customer"?D.customer(s):null}updated(){this.toggleAttribute("data-mc-ready",!!V.data)}render(){const{params:e,layout:s}=this,{data:t,lines:a,phase:n,error:l}=V;if(n==="off")return i`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${o("off")} hint=${o("offHint")} actionLabel=${o("toMeters")} @action=${()=>ce("/infra/electricity/meters")}></sw-state-panel>`;if(!t)return n==="error"?i`<sw-state-panel state="error" heading=${o("failed")} hint=${l} @action=${()=>void V.again()}></sw-state-panel>`:i`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.list.length&&!V.building)return i`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${o("noMeters")} hint=${o(this.access.manage?"noMetersHint":"noMetersAsk")} actionLabel=${o("toMeters")} @action=${()=>ce("/infra/electricity/meters")}></sw-state-panel>`;const r=n==="error"||t.reason==="disconnected"?i`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${o(n==="error"?"stoodStill":"cutOff",{t:ae(t.at)})}</p>`:m,c=e.get("meter");if(c){const f=t.meters.find(b=>b.id===c)??null,u=["readings","manage"].includes(Ks(e));return i`<div class="in" ?data-doc=${u}>${r}${f?i`<elec-meter-page class="view" layout=${s} .meterId=${f.id} ?canManage=${this.access.manage} .meter=${f} .data=${t} .lines=${a} .params=${e} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`:i`<sw-state-panel state="empty" icon="bolt" heading=${o("gone")} actionLabel=${Xe[0]?.label??""} @action=${()=>ce(Pe)}></sw-state-panel>`}</div>`}const{items:h,at:d}=Vs(e),p=[...t.alerts.values()].flat().filter(f=>f.kind!=="never").length,w=s==="phone",g=(t.buildings?.buildings.length??0)>1?i`<sw-building-filter .filter=${t.buildings} value=${V.building} @building-change=${f=>V.choose(f.detail.value)}></sw-building-filter>`:m;return i`<div class="in">${r}${this.rows.bar({section:"infra.electricity.control",label:o("views"),at:d,phone:w,items:h.map(f=>f.id==="alerts"&&p&&(!w||this.rows.asMenu(h.length))?{...f,count:p}:f)})}${g}
      <div class="view">${this.view(d,t)}</div></div>`}view(e,s){const{params:t,layout:a}=this,{lines:n}=V,{manage:l}=this.access;return e==="diagram"?i`<mc-diagram layout=${a} .data=${s} .lines=${n} .params=${t} ?canManage=${l}></mc-diagram>`:e==="compare"?i`<mc-compare layout=${a} .data=${s} .params=${t}></mc-compare>`:e==="alerts"?i`<mc-alerts layout=${a} .data=${s} .params=${t} ?canManage=${l}></mc-alerts>`:i`<mc-overview layout=${a} .data=${s} .lines=${n} .params=${t} ?canManage=${l}></mc-overview>`}};Z.styles=J`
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
  `;ke([x({attribute:!1})],Z.prototype,"segments",2);ke([x({attribute:!1})],Z.prototype,"params",2);ke([R()],Z.prototype,"layout",2);ke([R()],Z.prototype,"access",2);Z=ke([Q("elec-control-page")],Z);export{Z as ElecControlPage};
