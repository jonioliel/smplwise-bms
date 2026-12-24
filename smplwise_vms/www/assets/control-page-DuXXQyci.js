import{eV as ms,hq as hs,A as m,eZ as us,b as i,n as J,E as y,o as S,a as le,zt as Ne,m4 as ws,zu as gs,q as Q,bP as fs,z as Ke,av as vs,zv as be,zw as Xe,zx as bs,ho as $s,eU as Ye,is as Ze,am as de,dE as xs,eW as ys,zy as ks}from"./index-48_l-fRi.js";import{h as F}from"./routes-CewYo9Dz.js";import{I as $e,J as xe,K as te,L as fe,T as zs,z as c,M as $,N as pe,O as L,P as Je,Q as Qe,R as re,A as O,U as ae,V as Te,C as _s,W as Ee,X as ne,Y as Ue,B as ie,F as ve,Z as es,G as Ae,S as ss,D as I,_ as Ms,$ as me,E as ts,a0 as as,a1 as he,a2 as ns,a3 as is,a4 as ue,a5 as rs,a6 as qe,a7 as Ps}from"./settings-tree-CEQ7iKf1.js";import"./sw-place-tree-DqyiPf8U.js";import"./sw-table-C8oARE3l.js";import"./sw-pager-CL8mMKv-.js";import{s as Os,a as As,v as Ss}from"./electricity-totals-2ZFkGKGI.js";import{t as Ls}from"./meters-page-base-BUrJwM56.js";import{c as Rs,a as Oe}from"./format-Eb6WLxLB.js";import{t as Fe,a as Ns,C as qs,c as V}from"./store-DBXUyQTG.js";import{i as R,l as os,e as js,f as Cs,s as Ts,r as _,n as z,A as we,g as M,h as je,p as Ce,t as Es,P as E,a as X,b as U,j as q,k,o as Y,U as K,d as He,R as Se,q as De,u as Hs,v as G,T as Ds}from"./model-JKlURmis.js";import{i as Is}from"./infra-pages-Bb00nhEc.js";import{c as ls,n as Us}from"./electricity-control-l_JnXjyg.js";import"./sw-logo-art-PLtEZJxU.js";import"./electricity-billing-BDLrTNTu.js";import"./customers-CiGVF4rO.js";import"./elec-format-CPuPrMrj.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./styles-CmA_4F04.js";import"./chart-dir-DWBS0-ZD.js";import"./doors-D_SDvIpR.js";import"./unit-name-D1CUaGH9.js";import"./meter-readings-BT4Ikeuo.js";import"./fixtures-D0j0Y8YX.js";import"./customer-form-D_daSxG8.js";import"./if-defined-B1C-CVqL.js";import"./confirm-dialog-BwLs60HO.js";import"./sw-chip-choice-BXt4eTlB.js";import"./bubble-chrome-BPRHOJZg.js";import"./way-back-B3FAhGvR.js";import"./meter-card-base-Bf-Dj4uT.js";import"./payments-words-Bjmf5I8X.js";import"./unit-types-logic-HGmiRPk3.js";import"./tenants-crWmd3Fy.js";import"./toast-controller-BPX0Tkjm.js";const Fs=864e5;function ge(e,s,t=!1){const n=(e?.items??[]).filter(o=>s.includes(o.meter_id)),a=Math.floor((n[0]?.values.length??0)/2);if(!e||!a)return[];const l=t?0:a;return Array.from({length:a},(o,p)=>{const w=n.flatMap(r=>r.values[l+p]??[]);return{t:(e.start+(l+p)*e.step_seconds)*1e3+(t?Fs:0),v:w.length?w.reduce((r,d)=>r+d,0):null}})}const cs=e=>e.reduce((s,t)=>t.v!==null&&(!s||t.v>s.v)?{t:t.t,v:t.v}:s,null);class ye extends ms{constructor(s){super(s,"area"),this.owner=s}hostConnected(){super.hostConnected(),this.off=hs(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}asMenu(s){return Is(this.value,s)}bar({section:s,label:t,items:n,at:a,phone:l,pick:o}){if(n.length<2)return m;const{variant:p,adaptive:w}=this.props(us(s));return i`<sw-tabs data-mc-tabs=${s} .items=${[...n]} .active=${a} .variant=${p} ?adaptive=${w} group-label=${t} fill=${l?"always":m} ?block=${l} ?short-labels=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel} @change=${r=>o?.(r.detail.id)}></sw-tabs>`}menu({label:s,items:t,value:n,pick:a,icon:l,add:o}){return i`<sw-dropdown label=${s} placeholder=${o?s:m} icon=${o||this.ddStyle==="capsule"?l:m} .items=${[...t]} .value=${n} dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}
      @change=${p=>a(p.detail.id)}></sw-dropdown>`}}var Bs=Object.defineProperty,Ws=Object.getOwnPropertyDescriptor,N=(e,s,t,n)=>{for(var a=n>1?void 0:n?Ws(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&Bs(s,t,a),a};const Be="font-variant-numeric:tabular-nums",We=e=>e.more?c("contd"):e.count===1?c("metersOne"):c("metersN",{n:e.count});let A=class extends le{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.page=1,this.rowH=37,this.headH=37,this.give=0,this.gave="",this.box=new fe(this,".list"),this.side=new fe(this,".main"),this.treePage=0,this.rows=new ye(this),this.totals=new zs(this,()=>this.data&&this.q.place!=="all"?{building:this.data.building||null,area:this.q.place}:null)}get meters(){return this.data?.meters??[]}get source(){return this.data?.list??[]}get alerts(){return this.data?.alerts??new Map}get live(){return this.meters.some(R)}get q(){const e=this.params,s=(t,n)=>n.includes(e.get(t))?e.get(t):n[0];return{place:e.get("place")??"all",values:e.has("values")||this.live?s("values",Ue):"energy",by:s("by",["floor","type","board"]),only:e.get("only")??"",text:e.get("q")??"",dense:e.get("dense")==="1"}}willUpdate(e){if(e.get("data")&&this.totals.again(),e.has("params")){const t=Number(this.params.get("page"));this.page=t>0?t:1}const s=`${this.box.w} ${document.documentElement.lang} ${this.params}`;s!==this.gave&&(this.gave=s,this.give=0)}st(e){return os(e,this.alerts.get(e.id)??[])}inPlace(e,s){if(s==="all")return!0;const[t,n]=s.replace(/^floor:/,"").split("|");return e.floor===t&&(n===void 0||e.type===n)}is(e,s){return s==="alert"?(this.alerts.get(e.id)??[]).some(t=>t.kind!=="silent"&&t.kind!=="never"):s==="never"?this.st(e)==="never":e.status===s}filtered(){const{place:e,only:s,text:t}=this.q,n=new Map(this.meters.map(a=>[a.id,a.name]));return this.meters.filter(a=>this.inPlace(a,e)&&(!s||this.is(a,s))&&(!t.trim()||js([a.name,a.customer,a.floorName,a.spot,a.typeName,a.parent?n.get(a.parent)??"":""],t)))}render(){const e=this.filtered();return i`${this.layout==="wide"?this.tree():m}
      <div class="main">${this.band()}${this.tools(e)}
        <div class="card" ?data-plain=${this.q.dense&&this.layout!=="phone"}><div class="list">${this.box.h?e.length?this.list(e):i`<sw-state-panel state="empty" icon="search" heading=${c("noMatch")} actionLabel=${c("clearFilters")} @action=${()=>$(this,{place:null,only:null,q:null})}></sw-state-panel>`:m}</div>
        ${this.foot(e)}</div></div>`}tree(){const e=this.places(),s=Math.floor((this.side.h-5.5*pe())/(2.25*pe()+2)),t=!this.side.h||e.length<=s?e.length:Math.max(3,s-2),n=Math.max(1,Math.ceil((e.length-1)/t)),a=e.findIndex(o=>o.id===(this.q.place==="all"?this.openFloor():this.q.place)),l=Math.min(n,this.treePage||Math.floor(Math.max(0,a-1)/t)+1);return i`<div class="tree"><sw-place-tree .rows=${[...e.slice(0,1),...e.slice(1+(l-1)*t,1+l*t)]} .selected=${this.q.place} heading=${c("places")} foldLabel=${c("fold")} unfoldLabel=${c("unfold")}
        @place-select=${o=>$(this,{place:o.detail==="all"?null:o.detail,page:null})}
        @place-toggle=${o=>{this.treePage=l,$(this,{open:this.openFloor()===o.detail?"-":o.detail})}}></sw-place-tree>
      ${n>1?i`<sw-pager .page=${l} .pages=${n} @page-change=${o=>this.treePage=o.detail.page}></sw-pager>`:m}</div>`}openFloor(){return this.params.get("open")??this.q.place.split("|")[0]??""}places(){const e=this.openFloor(),s=n=>n.some(a=>["silent","alert"].includes(this.st(a)))?"warn":"ok",t=[{id:"all",kind:"all",name:c("allPlaces"),depth:0,count:this.meters.length,dot:null}];for(const n of Ne([...this.source])){const a=`floor:${n.floor_id}`,l=this.meters.filter(o=>this.inPlace(o,a));if(t.push({id:a,kind:"floor",name:n.name,depth:0,count:n.count,dot:s(l),open:e===a}),e===a)for(const o of Fe(l)){const p=l.filter(w=>w.type===o);t.push({id:`${a}|${o}`,kind:"area",name:p[0]?.typeName??"",depth:1,count:p.length,dot:s(p)})}}return t}scope(){const{place:e}=this.q,s=this.meters.filter(x=>this.inPlace(x,e)),t=new Set(s.map(x=>x.id)),n=this.source.filter(x=>t.has(x.id)),a=Cs(this.meters),l=ws(n,a),o=new Set(l?.map(x=>x.id)),p=s.filter(x=>o.has(x.id)),w=(x,ze)=>{const _e=x.map(ze).filter(Re=>Re!==null);return _e.length?_e.reduce((Re,ps)=>Re+ps,0):null},r=this.data?.summary,d=e==="all"&&!!r,h=e==="all"?this.data?.totals??null:this.totals.page,g=h?Os(h,h.today):null,f=d?r.power_reason==="several_mains":!l,b=gs(n),u=x=>{const ze=p.find(_e=>_e.id===x.parent);return!!ze&&R(ze)},v=f?[]:d?s.filter(x=>r.meter_ids.includes(x.id)):p.filter(x=>!u(x)),P=ge(this.lines,v.map(x=>x.id)),T=v.length===1?v[0]:void 0,ce=T&&Ts(_(T,"power"))?_(T,"power"):null;return{mains:f,byMain:v.some(x=>h?.main_ids.includes(x.id)&&z(x,"power")!==null),computed:d?r.source==="meters":v.length>1,list:s,counts:b,load:f?null:d?r.power_kw:w(v,x=>z(x,"power")),last:ce,said:h,use:g,today:g?.value??null,before:g?.virtual?null:h?.yesterday.total??null,several:h?.reason==="several_mains",silent:f?0:d?r.missing:v.filter(x=>x.status!=="paused"&&z(x,"power")===null).length,measured:v.some(R),line:P,prev:ge(this.lines,v.map(x=>x.id),!0),peak:f?null:d&&r.peak_kw!==null&&r.peak_at?{v:r.peak_kw,t:Date.parse(r.peak_at)}:cs(P)}}band(){const e=this.scope(),s=we.map(u=>({k:u,n:e.list.filter(v=>(this.alerts.get(v.id)??[]).some(P=>P.kind===u)).length})).filter(u=>u.n),t=this.layout==="phone",n=e.use?.below??"",a=e.use?As(e.use):"",l=e.use?.virtual?`${e.use.virtual.name} · ${e.use.virtual.text}`:"",o=e.before?Math.round(((e.today??0)-e.before)/e.before*100):null,p=Math.max(e.today??0,e.before??0,.001),w=i`<span class="big ${t?"":"mid"}"><span class="num">${e.counts.reporting}</span><span class="u">${t?`/ ${e.counts.total}`:c("outOf",{n:e.counts.total})}</span></span>`,r=this.q.dense&&!t,d=e.load!==null&&e.said&&!e.byMain?Ss(e.said,M(e.load)):null,h=d?null:e.load??e.last?.last??null,g=e.mains?"":e.measured?e.load===null&&e.last?L({...e.last,last:null},"power"):e.silent?Je(e.silent):e.peak?c("peakAt",{v:M(e.peak.v),time:Qe(e.peak.t)}):"":c("noPower"),f=me(),b=this.meters.length<=240;return i`<section class="band" ?data-tight=${this.layout==="mid"&&this.narrow} ?data-slim=${r} aria-label=${c("summary")} data-mc-band>
      <div class="cell load"><div><span class="lbl">${c("loadNow")}${e.computed&&h!==null?re(t):m}</span>
          <span class="num big ${e.load===null&&h!==null?"mut":""}">${h===null?"–":M(h)}<span class="u">kW</span></span>
          ${t?m:d?i`<span class="sub virtual" data-virtual-load title=${g}>${d.text}</span>`:i`<span class="sub">${g}</span>`}</div>
        ${t?m:e.line.some(u=>u.v!==null)?i`<mc-chart small zero label=${c("load24")} unit="kW" digits="1" .from=${f-864e5} .to=${f}
          .lines=${[{id:"now",name:c("today"),tone:1,points:e.line},{id:"prev",name:c("yesterday"),tone:"soft",points:e.prev}]}></mc-chart>`:i`<span class="sub none">${e.measured&&this.lines?c("noHistory"):""}</span>`}</div>
      <div class="cell"><span class="lbl">${c("useToday")}</span>
        <span class="big ${t?"":"mid"}"><span class="num" data-mc-today>${e.today===null?"–":Rs(e.today)}</span><span class="u">${c("kwh")}</span></span>
        ${e.said&&e.today===null&&!n?i`<span class="sub">${c("noToday")}</span>`:m}${!t&&n?i`<span class="sub beside" data-below title=${a}>${n}</span>${l?i`<span class="sub virtual" data-virtual>${l}</span>`:m}`:m}
        ${t||o===null?m:i`<div class="pair"><i style="inline-size:${(e.today??0)/p*100}%"></i><i class="prev" style="inline-size:${(e.before??0)/p*100}%"></i>${r?m:i`<span>${o?c(o>0?"moreThan":"lessThan",{n:Math.abs(o)}):c("sameAs")}</span>`}</div>`}</div>
      ${t?i`<div class="cell"><span class="lbl">${c("answering")}</span>${w}</div>`:i`<div class="cell"><span class="lbl">${c("answering")}</span>${w}
          ${r||!b?i`<span class="sub">${this.updatedAt()}</span>`:i`<div class="wall" role="group" aria-label=${c("wall")} style=${this.meters.length>108?"grid-template-columns:repeat(30,minmax(0,1fr))":m}>${this.meters.map(u=>i`<a href=${O(u.id)} data-s=${this.st(u)} ?data-off=${!this.inPlace(u,this.q.place)} title=${`${u.name}: ${ae(u,this.alerts.get(u.id)??[])}`} aria-label=${`${u.name}: ${ae(u,this.alerts.get(u.id)??[])}`} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${c("alerts")}</span>
          ${s.length?i`<ul class="kinds">${s.map(({k:u,n:v})=>i`<li><a class=${u} href=${_s({view:"alerts",kind:u})}><sw-icon name=${Te[u]} size="15"></sw-icon><span class="cut" title=${Ee(u)}>${Ee(u)}</span><b>${v}</b></a></li>`)}</ul>`:i`<span class="sub">${c("noAlerts")}</span>`}</div>`}
      ${t&&n&&!(e.several&&e.said?.today.of==="units"&&!l)?i`<p class="mains beside" data-below title=${a}><span>${c("useToday")}: ${n}${l?i`<br /><span data-virtual>${l}</span>`:m}${d?l?i`<span data-virtual-load>, ${c("nowIs",{v:d.kw})}</span>`:i`<br /><span data-virtual-load>${c("loadNow")}: ${d.text}</span>`:m}</span></p>`:m}
      ${e.mains||e.several?i`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${c(e.said?.unplaced_dash&&e.today===null?"severalMainsDash":"severalMains")}${this.canManage?i` <a class="linkbtn" href=${F.settings("meter-tree")}>${c("arrange")}</a>`:m}</span></p>`:m}
    </section>`}updatedAt(){return this.data?c("updated",{t:ne(this.data.at)}):""}tools(e){const{values:s,by:t,only:n,text:a,dense:l,place:o}=this.q,p=this.layout==="phone",w=r=>this.meters.filter(d=>this.inPlace(d,o)&&this.is(d,r)).length;return i`<div class="tools">
      <sw-field type="search" .value=${a} placeholder=${c(this.layout==="wide"?"search":"searchShort")} @input=${r=>$(this,{q:r.target.value||null,page:null})}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${p} label=${c("values")} .value=${s} .options=${Ue.map(r=>({value:r,label:c(`g_${r}`)}))}
        @change=${r=>$(this,{values:r.detail.value})}></sw-segmented>
      <div class="menus">${this.layout==="wide"?m:this.rows.menu({icon:"pin",label:c("places"),value:o,items:this.placeItems(),pick:r=>$(this,{place:r==="all"?null:r,page:null})})}
      ${p?m:this.rows.menu({icon:"layers",label:c("groupBy"),value:t,items:["floor","type","board"].map(r=>({id:r,label:c(`by_${r}`)})),pick:r=>$(this,{by:r,page:null})})}
      ${p?m:this.rows.menu({icon:"filter",label:c("stateFilter"),value:n||"any",pick:r=>$(this,{only:r==="any"?null:r,page:null}),items:[{id:"any",label:c("anyState")},...["reporting","stale","paused"].map(r=>({id:r,label:ie[r],count:w(r)})),...["alert","never"].map(r=>({id:r,label:c(`st_${r}`),count:w(r)}))]})}
      ${p?m:i`<sw-segmented class="push" size="sm" labels="none" label=${c("look")} .value=${l?"tiles":"list"} .options=${[{value:"list",label:c("asList"),icon:i`<sw-icon name="list" size="16"></sw-icon>`},{value:"tiles",label:c("asTiles"),icon:i`<sw-icon name="grid" size="16"></sw-icon>`}]}
        @change=${r=>$(this,{dense:r.detail.value==="tiles"?"1":null,page:null})}></sw-segmented>`}</div>
      <span class="sr" role="status">${c("found",{n:e.length})}</span></div>`}placeItems(){return[{id:"all",label:c("allPlaces"),count:this.meters.length},...Ne([...this.source]).map(e=>({id:`floor:${e.floor_id}`,label:e.name,count:e.count}))]}groups(e){const{by:s}=this.q;if(s==="type")return je(e,n=>n.type,n=>e.find(a=>a.type===n)?.typeName??"",Fe(e));if(s==="board")return je(e,n=>n.parent??(this.meters.some(a=>a.parent===n.id)?n.id:""),n=>n?this.meters.find(a=>a.id===n)?.name??"":c("notPlaced"),this.boards());const t=Ne([...this.source]);return je(e,n=>n.floor,n=>t.find(a=>a.floor_id===n)?.name??"",t.map(n=>n.floor_id))}boards(){const e=s=>this.meters.filter(t=>t.parent===s&&this.meters.some(n=>n.parent===t.id)).flatMap(t=>[t.id,...e(t.id)]);return e(null)}list(e){return this.layout==="phone"?this.phoneRows(e):this.q.dense?this.tiles(e):this.table(e)}pages(e){if(!this.box.h)return 1;if(this.layout==="phone")return this.phonePages(e).length;if(this.q.dense){const s=e.length+this.groups(e).length;return Math.ceil(s/this.grid(s).per)}return Ce(this.groups(e),this.per()).length}per(){return Math.max(4,Math.floor((this.box.h-this.headH-2)/this.rowH))}grid(e){return Es(e,this.box.w,this.box.h,this.layout==="mid"?74:82,45,62)}when(e){return ve(e,this.q.values==="power"?e.powerReadAt:e.detailReadAt)}get narrow(){return this.box.w>0&&this.box.w<840}get tight(){return this.narrow||this.give>1}columns(){const{values:e}=this.q,s=this.layout==="wide",{tight:t,give:n}=this,a=(r,d,h)=>i`<span role="img" aria-label=${r} title=${r} style="display:inline-flex;color:var(${h})"><sw-icon name=${d} size="14"></sw-icon></span>`,l=r=>r.m,o=(r,d="",h="")=>({key:`${r}${d}`,label:h||`${c(`s_${r}`)}${K[r]?`, ${ts(r)}`:""}`,kind:"num",render:g=>I(_(l(g),r,d),r)}),p=(r,d,h,g,f)=>({key:r,label:d,kind:"num",render:b=>{const u=h(l(b));return u===null?i`<span style="color:var(--sw-text-3)" title=${L(_(l(b),f),f)} role="img" aria-label=${L(_(l(b),f),f)}>–</span>`:i`<span style="direction:ltr;unicode-bidi:isolate;${Be}${u===0?";color:var(--sw-text-3);font-weight:400":""}">${g(u)}</span>`}}),w=e==="power"?[o("power"),o("reactive_power"),o("apparent_power"),...t?[]:[{key:"spark",label:c("last24"),width:"7rem",render:r=>R(l(r))?es(ge(this.lines,[l(r).id])):m}]]:e==="phases"?[...E.map(r=>o("voltage",r,`L${r} V`)),...E.map(r=>o("current",r,`L${r} A`))]:e==="energy"?[p("reading",`${c("counterNow")}, ${c("kwh")}`,r=>r.reading,Oe,"energy_import"),p("today",`${c("today")}, ${c("kwh")}`,r=>r.today,Oe,"energy_import"),p("month",`${c("month")}, ${c("kwh")}`,r=>r.month,Oe,"energy_import")]:[{key:"pf",label:c("v_power_factor"),kind:"num",render:r=>this.pf(l(r))},...t?[]:[o("frequency")],p("sv",c("spreadV"),r=>He(r,"voltage"),r=>`${Y(r,1)}%`,"voltage"),p("sa",c("spreadA"),r=>z(r,"power")?He(r,"current"):null,r=>`${Y(r,0)}%`,"current")];return[{key:"name",label:c("meter"),card:"title",cellTitle:r=>[l(r).name,l(r).customer].filter(Boolean).join(", "),render:r=>i`<a href=${O(l(r).id)} style="display:block;max-inline-size:${s?"17rem":t?"10rem":e==="energy"?"10.5rem":"12rem"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${l(r).name}</b>${l(r).customer?i`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${l(r).customer}</span>`:m}</a>`},...w,{key:"state",label:c("state"),kind:"status",render:r=>{const d=Ae(this.alerts.get(l(r).id)??[]),h=l(r).status;return i`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${Ls(ss[h])}>${ie[h]}</span>${d&&n?a(d,"warning","--sw-warning-text"):d?i`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${t?i`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${d}>${d}</span>`:d}</span>`:m}${t&&(X(l(r))||U(l(r)))?n>2?a(this.when(l(r)),"clock","--sw-text-3"):i`<span style="color:var(--sw-text-3)">${this.when(l(r))}</span>`:m}</span>`}},...t?[]:[{key:"read",label:c("readAt"),kind:"muted",render:r=>i`<span style="white-space:nowrap" title=${X(l(r))||U(l(r))?L(_(l(r),"power"),"power"):m}>${this.when(l(r))}</span>`}]]}pf(e){const s=_(e,"power_factor");return s.value===null||z(e,"apparent_power")===0?s.value===null?I(s,"power_factor"):i`<span style="color:var(--sw-text-3)" title=${c("pfNoLoad")} role="img" aria-label=${c("pfNoLoad")}>–</span>`:i`<span style="direction:ltr;${Be}">${q("power_factor",s.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${c(s.value<0?"cap":"ind")}</span>`}table(e){const s=Ce(this.groups(e),this.per()),n=(s[Math.min(this.page,s.length)-1]??[]).map(a=>a.kind==="head"?{id:`group:${a.id}`,m:e[0],head:{label:a.label,count:We(a)}}:{id:a.meter.id,m:a.meter});return i`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${n} .groupHeading=${a=>{const l=a.head;return l?i`<bdi style="font-weight:600">${l.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${l.count}</bdi>`:null}} @row-select=${a=>$(this,{meter:a.detail.id},!0)} data-mc-table ?data-tight=${this.tight}></sw-table>`}updated(){const e=this.renderRoot.querySelector("sw-table")?.shadowRoot;e&&this.renderRoot.querySelector("sw-table").updateComplete.then(()=>{const s=[...e.querySelectorAll("tbody tr")].map(l=>l.getBoundingClientRect().height),t=e.querySelector("thead")?.getBoundingClientRect().height??0,n=Math.max(...s);n>10&&Math.abs(n-this.rowH)>.6&&(this.rowH=n),t>10&&Math.abs(t-this.headH)>.6&&(this.headH=t);const a=e.querySelector("table")?.offsetWidth??0;this.give<3&&a>e.host.clientWidth+1&&(this.give+=1)})}lead(e){const{values:s}=this.q;if(s==="energy")return e.status==="paused"?null:{text:M(e.today),unit:e.today===null?"":c("kwh"),v:e.today??0};if(e.status==="paused"||k(e,"power")===null)return null;if(s==="phases"){const t=Math.max(...E.map(n=>k(e,"current",n)??0));return{text:Y(t,t>=100?0:1),unit:"A",v:t}}return s==="quality"?k(e,"apparent_power")?{text:q("power_factor",k(e,"power_factor")),unit:"",v:0}:{text:"–",unit:"",v:0}:{text:M(k(e,"power")),unit:"kW",v:k(e,"power")??0}}top(){const e=this.meters.filter(s=>s.role==="unit");return Math.max(...(e.length?e:this.meters).map(s=>this.lead(s)?.v??0),.001)}tiles(e){const s=this.groups(e).flatMap(o=>[{g:o,m:null},...o.meters.map(p=>({g:o,m:p}))]),t=this.grid(s.length),n=(Math.min(this.page,Math.ceil(s.length/t.per))-1)*t.per,a=this.top(),l=this.q.values!=="quality";return i`<div class="tiles" style="grid-template-columns:repeat(${Math.max(t.cols,Math.floor(this.box.w/180))},minmax(0,1fr));grid-template-rows:repeat(${t.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${s.slice(n,n+t.per).map(({g:o,m:p})=>{if(!p)return i`<div class="tlabel"><span class="cut" title=${o.label}>${o.label}</span><small>${c("metersN",{n:o.meters.length})}</small></div>`;const w=this.st(p),r=this.lead(p),d=l&&r?4+40*Math.sqrt(Math.max(0,Math.min(1,r.v/a))):4,h=`${p.name}${p.customer?`, ${p.customer}`:""}: ${ae(p,this.alerts.get(p.id)??[])}. ${R(p)?X(p)||U(p)||!r?L(_(p,"power"),"power"):c("readAgo",{t:this.when(p)}):c("noLive")}`;return i`<a class="tile" href=${O(p.id)} data-s=${w} title=${h} style="--k:${d.toFixed(0)}%"><small class="cut">${p.name}</small><b class="num">${w==="silent"||w==="paused"?ie[p.status]:w==="never"?c("ph_never"):i`${r?.text??"–"}${r?.unit?i`<span class="u">${r.unit}</span>`:m}`}</b></a>`})}</div>`}phonePages(e){return Ce(this.groups(e),Math.max(3,Math.floor((this.box.h+1.25*pe())/(3*pe()))))}phoneRows(e){const s=this.phonePages(e),{values:t}=this.q;return i`<div class="rows" data-mc-rows>${(s[Math.min(this.page,s.length)-1]??[]).map(n=>{if(n.kind==="head")return i`<div class="rhead"><bdi>${n.label}</bdi><bdi class="mut">${We(n)}</bdi></div>`;const a=n.meter,l=this.st(a),o=this.lead(a),p=[l==="alert"?Ae(this.alerts.get(a.id)??[]):a.customer,this.when(a)].filter(Boolean).join(", "),w=l==="silent"||l==="paused"?Ms(a):l==="never"?i`<span class="chip">${c("ph_never")}</span>`:t==="phases"?i`<span class="v three">${E.map(r=>I(_(a,"current",r),"current"))}<span class="u">A</span></span>`:i`<span class="v ${l==="alert"?"bad":l==="old"?"mut":""}"><span class="num">${o?.text??"–"}${o?.unit?i`<span class="u">${o.unit}</span>`:m}</span></span>`;return i`<a class="row" href=${O(a.id)}><span class="who"><b class="cut" title=${a.name}>${a.name}</b><small class="cut" title=${p}>${p}</small></span>${w}</a>`})}</div>`}foot(e){if(!e.length)return m;const s=this.pages(e),{dense:t,values:n}=this.q,a=t&&this.layout!=="phone"&&n!=="quality";return i`<div class="foot">${a?i`<span class="scale"><span>${c(`tl_${n}`)}</span><span class="num">0</span><i></i><span class="num">${M(this.top())}</span></span>`:i`<span>${e.length===this.meters.length?c("metersN",{n:e.length}):c("ofMeters",{n:e.length,all:this.meters.length})}${this.layout==="phone"?m:i`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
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
    `];N([y({attribute:!1})],A.prototype,"data",2);N([y({attribute:!1})],A.prototype,"lines",2);N([y({attribute:!1})],A.prototype,"params",2);N([y()],A.prototype,"layout",2);N([y({type:Boolean})],A.prototype,"canManage",2);N([S()],A.prototype,"page",2);N([S()],A.prototype,"rowH",2);N([S()],A.prototype,"headH",2);N([S()],A.prototype,"give",2);N([S()],A.prototype,"treePage",2);A=N([Q("mc-overview")],A);const Ve={hour:36e5,day:864e5,week:6048e5,month:2592e6},Vs=e=>({meterId:e.meter_id,slot:e.slot??"",points:e.t.map((s,t)=>{const[n,a,l]=[e.v[t]??null,e.lo?.[t]??null,e.hi?.[t]??null];return{t:s*1e3,v:n,...n!==null&&a!==null&&l!==null?{lo:a,hi:l}:{}}}),stats:e.min&&e.max&&e.mean!==null?{min:{t:e.min.t*1e3,v:e.min.v},max:{t:e.max.t*1e3,v:e.max.v},avg:e.mean}:null});function Gs(e){const s=e.items.map(Vs);return{phase:s.some(t=>t.stats)?"ok":"none",error:"",from:e.start*1e3,to:e.end*1e3,band:e.step_seconds!==null,series:s}}class ds{constructor(s){this.host=s,this.key="",this.ask=null,this.got=null,s.addController(this),this.poll=new fs(s),this.poll.every("history",6e4,()=>this.read(),{when:()=>!!this.ask&&this.got?.phase!=="off"})}hostConnected(){}for(s){const t=JSON.stringify(s);return t!==this.key&&(this.key=t,this.ask=s,this.got=null,s.meter_ids.length&&queueMicrotask(()=>void this.read())),this.got??{phase:s.meter_ids.length?"loading":"none",error:"",from:me()-Ve[s.range],to:me(),band:!1,series:[]}}async read(){const{ask:s,key:t}=this;if(!s)return;let n;try{n=Gs(await ls().history(s))}catch(a){n=this.got?.phase==="ok"?this.got:{phase:Us(a)?"off":"error",error:Ke(a),from:me()-Ve[s.range],to:me(),band:!1,series:[]}}t===this.key&&(this.got=n,this.host.requestUpdate())}}var Ks=Object.defineProperty,Xs=Object.getOwnPropertyDescriptor,ee=(e,s,t,n)=>{for(var a=n>1?void 0:n?Xs(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&Ks(s,t,a),a};const Ge=["power","voltage","current","power_factor"];let H=class extends le{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.parts=["now","charts","use"],this.past=new ds(this)}get range(){const e=this.params.get("range");return e&&Se.includes(e)?e:"day"}get metric(){const e=this.params.get("metric");return e&&Ge.includes(e)?e:"power"}render(){const e=this.meter;if(!e)return m;const s=R(e),t=De(e),[n,a,l]=["now","charts","use"].map(o=>this.parts.includes(o));return i`${n?s?i`<div class="grid" ?data-two=${t.length<3}>${this.power(e)}${this.matrix(e,t)}${this.layout==="phone"||t.length<3?m:this.balance(e)}</div>`:this.none(e):m}
      ${a||l?i`<div class="lower" ?data-one=${!a||!l||n&&!s}>${a?s?this.history(e):n?m:this.none(e):m}${l?i`<slot name="use"></slot>`:m}</div>`:m}`}none(e){return i`<section class="empty">${e.status==="paused"?i`<sw-state-panel compact state="empty" icon="pause" heading=${ie.paused}></sw-state-panel>`:i`<sw-state-panel compact state="empty" icon="activity" heading=${c("noLive")} hint=${c("noLiveHint")}></sw-state-panel>`}</section>`}power(e){const s=_(e,"power"),t=k(e,"power"),n=k(e,"power_factor"),a=k(e,"apparent_power"),l=this.layout==="phone",o=cs(ge(this.lines,[e.id]));return i`<section class="powerline"><h3>${c("loadNow")}</h3>
      <span class="num hero ${t===null||s.state==="old"?"none":""}">${t===null?"–":i`${q("power",t)}<span class="u">kW</span>`}</span>
      ${s.value===null?i`<span class="last">${t===null?L(s,"power"):c(s.state==="late"?"whyLate":"whyOld",{time:s.readAt?ne(s.readAt):""})}</span>${l?m:this.layout==="wide"&&a?this.triangle(e):m}`:i`${o&&o.v>0?i`<span class="last">${c("peakAt",{v:M(o.v),time:Qe(o.t)})}</span>`:m}${l?m:a?this.layout==="wide"?this.triangle(e):m:s.value===0?i`<span class="last">${c("noLoad")}</span>`:m}`}
      <span class="pfl">${c("v_power_factor")} ${n===null||a===0?i`<span class="mut">–</span>`:i`<b class="num">${q("power_factor",n)}</b><span class="mut">${c(n<0?"capacitive":"inductive")}</span>`}${l&&s.value!==null?i`<span class="mut read">${c("readAgo",{t:as(e.powerReadAt)})}</span>`:m}</span></section>`}triangle(e){const s=k(e,"power")??0,t=k(e,"reactive_power")??0,n=k(e,"apparent_power")??1,a=`${M(t)} kvar`,l=Math.min(160,218-a.length*7),o=(u,v)=>Math.max(u,v.length*3.5),[p,w]=[`${M(n)} kVA`,`${M(s)} kW`],r=Math.abs(s)/n*l+14,d=Math.abs(t)/n*l,h=t>=0,g=h?d+24:24,f=h?24:24+d,b=d+48;return i`<svg class="tri" viewBox="0 0 240 ${b}" role="img" aria-label=${c("triSay",{p:q("power",s),q:q("reactive_power",t),s:q("apparent_power",n)})}>
      ${vs`<path d=${`M14 ${g}H${r}V${f}Z`}></path><line x1="14" y1=${g} x2=${r} y2=${f}></line><line x1=${r} y1=${g} x2=${r} y2=${f}></line><line class="p" x1="14" y1=${g} x2=${r} y2=${g}></line>
      <text x=${r+8} y=${(g+f)/2+4}>${a}</text>
      <text x=${o(r/2,p)} y=${h?Math.max(14,f+(g-f)/2-12):f-d/2+24} text-anchor="middle">${p}</text>
      <text x=${o(r/2+7,w)} y=${h?g+18:g-9} text-anchor="middle">${w}</text>`}</svg>`}get limits(){return this.data?.limits??null}matrix(e,s){const{limits:t}=this,n=d=>d!==null&&t!==null&&(d<t.voltage_low||d>t.voltage_high),a=Hs.filter(d=>e.values[`${d}:`]||s.some(h=>e.values[`${d}:${h}`])),l=(d,h)=>{const g=_(e,d,h),f=d==="power_factor"&&k(e,d,h)!==null&&k(e,"apparent_power",h)===0;return i`<span role="cell" class="${h?"":"sum"} ${d==="voltage"&&n(k(e,d,h))?"warn":""}">${f?i`<span class="mut" title=${c("pfNoLoad")} role="img" aria-label=${c("pfNoLoad")}>–</span>`:I(g,d)}</span>`},o=this.layout!=="wide"&&s.length>1&&a.some(d=>d!=="current"&&s.some(h=>q(d,k(e,d,h)).length>6)),p=["frequency","energy_import","energy_export"].filter(d=>e.values[`${d}:`]),w=this.layout!=="wide"&&p.some(d=>q(d,k(e,d)).length>10),r=c(s.length?"byPhase":"allNow");return i`<section class="mxs"><h3>${r}</h3>
      <div class="mx ${o?"big":""}" role="table" aria-label=${r} data-mc-matrix style=${s.length<3?`grid-template-columns:minmax(0,1.25fr) repeat(${s.length+1},minmax(0,1fr));grid-template-rows:auto repeat(${a.length},minmax(2.1rem,3.4rem))`:m}>
        <div role="row"><span role="columnheader"></span>${s.map(d=>i`<span role="columnheader"><i class="key t${d}"></i>L${d}</span>`)}<span role="columnheader" class="sum">${c("whole")}</span></div>
        ${a.map(d=>i`<div role="row"><span role="rowheader">${this.layout==="phone"?c(`s_${d}`):he(d)}${K[d]?i`<span class="u">${ts(d)}</span>`:m}</span>
          ${s.map(h=>l(d,h))}${(d==="voltage"||d==="current")&&s.length===3?i`<span role="cell" class="sum nil">${this.sp(e,d)==="–"||d==="current"&&!z(e,"power")?"–":c("spreadShort",{v:this.sp(e,d)})}</span>`:l(d,"")}</div>`)}
      </div>
      <div class="whole ${w?"big":""}">${p.map(d=>i`<div><small>${he(d)}</small><b>${I(_(e,d),d,!0)}</b></div>`)}</div></section>`}sp(e,s){const t=He(e,s);return t===null?"–":`${Y(t,s==="voltage"?1:0)}%`}balance(e){const s=E.map(d=>k(e,"current",d)),t=Math.max(...s.map(d=>d??0),.001),n=s.every(d=>d!==null),a=n?s.reduce((d,h)=>d+h,0)/3:0,l=E.map(d=>k(e,"voltage",d)),o=this.limits,p=o?(o.voltage_high-o.voltage_low)/5:0,w=d=>o?Math.min(99,Math.max(1,(d-(o.voltage_low-p))/(o.voltage_high-o.voltage_low+2*p)*100)):0,{gap:r}=e;return i`<section><h3>${c("balance")}</h3>
      <div class="line">${c("curByPhase")}<span class="push"></span><b class="num">${n&&a?this.sp(e,"current"):"–"}</b>${re()}</div>
      <div class="bal">${E.map((d,h)=>i`<span class="phase"><i class="key t${d}"></i>L${d}</span><span class="bar t${d}"><i style="inline-size:${(s[h]??0)/t*100}%"></i>${a?i`<u style="inset-inline-start:${a/t*100}%"></u>`:m}</span>${I(_(e,"current",d),"current",!0)}`)}</div>
      ${o?i`<div class="line">${c("voltRange")}<span class="push"></span><span class="num mut">${o.voltage_low.toFixed(0)}–${o.voltage_high.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${E.map((d,h)=>`L${d} ${l[h]??"–"} V`).join(", ")}><span class="track"></span>
        ${E.map((d,h)=>l[h]===null?m:i`<b class="t${d}" style="inset-inline-start:${w(l[h])}%"></b>`)}
        <small style="inset-inline-start:${w(o.voltage_low)}%">${o.voltage_low.toFixed(0)}</small><small style="inset-inline-start:50%">${o.voltage_nominal}</small><small style="inset-inline-start:${w(o.voltage_high)}%">${o.voltage_high.toFixed(0)}</small></div>`:m}
      ${r?i`<div class="line" title=${c("gapWhat")}>${c("gapUnder")}<span class="push"></span><b class="num">${M(r.gap)}<span class="u">kW</span></b>${re()}</div>`:m}</section>`}asked(e){const s=this.metric==="voltage"||this.metric==="current"?De(e):[];return this.past.for({meter_ids:[e.id],key:this.metric,slots:s,range:this.range})}history(e){const{metric:s,range:t,limits:n}=this,a=this.asked(e),l=a.series.map(b=>({l:{id:b.slot||"p",name:b.slot?`L${b.slot}`:he(s),tone:Number(b.slot)||1,points:b.points},s:b.stats})),o=l.map(b=>b.l),p=K[s],w=s==="power_factor"||s==="power"&&Math.max(Math.abs(l[0]?.s?.max.v??0),Math.abs(l[0]?.s?.min.v??0))<10?2:1,r=b=>Y(b,w),d=l.flatMap(b=>b.s?[b.s.min.v,b.s.max.v]:[]),h=n?[n.voltage_low,n.voltage_high]:[],g=s==="voltage"?h.filter((b,u)=>d.some(v=>Math.abs(v-b)<4||(u?v>b:v<b))).map(b=>({v:b,label:c("limit",{v:b.toFixed(0)})})):s==="power_factor"&&n?[{v:n.pf_min,label:c("limit",{v:String(n.pf_min)})}]:[],f=l.length===1?l[0]?.s:null;return i`<section class="hist"><div class="bar1"><h3>${be.find(b=>b.id==="charts")?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${c("metric")} .value=${s} .options=${Ge.map(b=>({value:b,label:c(`m_${b}`)}))} @change=${b=>$(this,{metric:b.detail.value})}></sw-segmented>
        <sw-segmented size="sm" label=${c("range")} .value=${t} .options=${Se.map(b=>({value:b,label:c(`r_${b}`)}))} @change=${b=>$(this,{range:b.detail.value})}></sw-segmented></div>
      ${a.phase!=="ok"?ns(a):i`<div class="stats">${f?i`<span>${c("min")} <b class="num">${r(f.min.v)}</b></span><span>${c("avg")} <b class="num">${r(f.avg)}</b></span><span>${c("max")} <b class="num">${r(f.max.v)}</b></span><span class="mut">${p}</span>`:l.map(({l:b,s:u})=>i`<span class="phase"><i class="key t${b.tone}"></i>${b.name} <span class="num">${u?`${r(u.min.v)}–${r(u.max.v)}`:"–"}</span></span>`)}${l.length>1?i`<span class="mut">${p}, ${c("minToMax")}</span>`:m}</div>
      <mc-chart ?band=${a.band&&o.length===1} ?marks=${o.length===1} ?zero=${s==="power"||s==="current"} label=${`${he(s)}, ${c(`r_${t}`)}`} .unit=${p} .digits=${w} .from=${a.from} .to=${a.to} .lines=${o} .refs=${g}></mc-chart>`}</section>`}};H.styles=[$e,xe,J`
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
    `];ee([y({attribute:!1})],H.prototype,"meter",2);ee([y({attribute:!1})],H.prototype,"data",2);ee([y({attribute:!1})],H.prototype,"lines",2);ee([y({attribute:!1})],H.prototype,"params",2);ee([y()],H.prototype,"layout",2);ee([y({attribute:!1})],H.prototype,"parts",2);H=ee([Q("mc-meter-now")],H);function Ie(e,s,t){const n=$s(e,[...s]),a=s.find(l=>l.id===t);return{items:a&&!n.includes(a)?[...n,a]:n,at:(a??n[0])?.id??""}}function Ys(e){const{items:s,at:t}=Ie("infra.electricity.control",Xe,e.get("view"));return{items:s.map(n=>({...n,href:`${bs}?view=${n.id}`})),at:t}}const Zs={wide:[{parts:["now","charts","use"],name:()=>c("view_live")},{parts:["readings","manage"],name:()=>c("view_care")}],mid:[{parts:["now"]},{parts:["charts","use"],name:()=>c("mid_charts")},{parts:["readings","manage"],name:()=>c("view_care")}],phone:be.map(e=>({parts:[e.id]}))},Js=e=>Ie("infra.electricity.meter",be,e.get("part")).at;function Qs(e,s){const{items:t,at:n}=Ie("infra.electricity.meter",be,e.get("part")),a=[];for(const l of Zs[s]){const o=t.filter(r=>l.parts.includes(r.id)),p=o[0];if(!p)continue;const w=o.length>1&&o.length===l.parts.length&&l.name;a.push({...p,...o.length>1?{label:w?w():o.map(r=>r.label).join(", "),short:void 0}:{},parts:o.map(r=>r.id),attrs:{"data-part":p.id}})}return a.sort((l,o)=>t.findIndex(p=>p.id===l.id)-t.findIndex(p=>p.id===o.id)),{items:a,at:a.find(l=>l.parts.includes(n))??a[0]}}var et=Object.defineProperty,st=Object.getOwnPropertyDescriptor,se=(e,s,t,n)=>{for(var a=n>1?void 0:n?st(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&et(s,t,a),a};let D=class extends is{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.rows=new ye(this)}get meters(){return this.data?.meters??[]}get alerts(){return this.data?.alerts.get(this.meter?.id??"")??[]}render(){const e=this.detail;if(this.phase==="error")return i`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${()=>void this.load()}></sw-state-panel>`;if(!e||!this.meter)return i`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:s}=this,{items:t,at:n}=Qs(this.params,s),a=n.parts.some(p=>p==="readings"||p==="manage"),l=this.rows.bar({section:"infra.electricity.meter",label:c("parts"),items:t,at:n.id,phone:s==="phone",pick:p=>$(this,{part:p===t[0]?.id?null:p})}),o=s==="wide"||s==="mid"&&this.rows.asMenu(t.length);return i`${this.top(e,this.meter,o?l:m)}${this.banner(this.meter)}${o?m:l}
      ${a?this.care(e,this.meter,n.parts):this.liveParts(e,this.meter,n.parts)}${this.renderDialogs()}`}top(e,s,t){const n=this.meters,a=n.findIndex(d=>d.id===s.id),l=d=>n[(a+d+n.length)%n.length],o=this.layout==="phone",p=Ae(this.alerts),w=Ye().bills,r=s.detailReadAt;return i`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${c("backAll")} title=${c("backAll")} @click=${()=>this.back?window.location.hash=this.back:$(this,{meter:null,part:null,from:null},!0)}></sw-button>
      <div class="who"><h2><span class="cut" title=${e.name||s.name} data-meter-name>${e.name||s.name}</span><span class="chip ${ss[e.status]}" data-meter-status=${e.status}>${ie[e.status]}</span>${e.main&&!o?i`<span class="chip c-acc nodot" data-meter-main>${c("of_main")}</span>`:m}${p&&!o?i`<span class="chip c-warn">${p}</span>`:m}</h2>
        <p>${s.customer?w&&s.customerId?i`<a class="link" href=${F.customer(s.customerId)} data-meter-customer title=${s.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${s.customer}</span></a>`:i`<span class="cut" title=${s.customer}>${s.customer}</span>`:i`<span class="mut">${s.whose}</span>`}
          ${s.accounts.map(d=>i`<a class="link" href=${F.account(d.id)} data-meter-account=${d.id} title=${d.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${d.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${o?m:i`<span class="readat">${e.status==="paused"||!R(s)?m:X(s)||U(s)?ve(s,r):c("readAgo",{t:ve(s,r)})}</span>`}
      <div class="go">${t}<div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${c("prevMeter")} title=${l(-1)?.name??""} @click=${()=>$(this,{meter:l(-1)?.id??s.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${c("nextMeter")} title=${l(1)?.name??""} @click=${()=>$(this,{meter:l(1)?.id??s.id})}></sw-button></div></div>
    </div>`}banner(e){const s=this.alerts[0];if(!s)return X(e)||U(e)?i`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${L(_(e,"power"),"power")}</span></div>`:m;const t=s.kind==="silent"?L(_(e,"power"),"power"):[ue(s),rs(s)].filter(Boolean).join(", ");return i`<div class="note ${s.kind}" role="status"><sw-icon name=${s.kind==="never"?"info":"warning"} size="16"></sw-icon><span>${t}</span></div>`}liveParts(e,s,t){const n=i`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${[["counterNow",e.reading_kwh],["today",e.today_kwh],["month",e.month_kwh]].map(([a,l])=>i`<span>${c(a)} <b class="num" data-fig=${a}>${Oe(l)}</b></span>`)}<span class="mut">${c("kwh")}</span></div></div>`;return t.every(a=>a==="use")?n:i`<mc-meter-now class="live" layout=${this.layout} .parts=${t} .meter=${s} .data=${this.data} .lines=${this.lines} .params=${this.params}>${t.includes("use")?n:m}</mc-meter-now>`}care(e,s,t){const n=this.meters.find(o=>o.id===s.parent),a=i`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`,l=i`<div class="card pane" data-meter-manage><h3>${be.find(o=>o.id==="manage")?.label}</h3>${this.renderFacts(e)}
        <dl class="kv">${n?i`<dt>${c("feeds")}</dt><dd><a href=${O(n.id)}>${n.name}</a></dd>`:m}
          ${s.model?i`<dt>${c("model")}</dt><dd><span class="num">${s.model}</span></dd>`:m}${s.address===null?m:i`<dt>${c("address")}</dt><dd><span class="num">${s.address}</span></dd>`}</dl>
        ${this.renderEpochs(e)}${this.renderManage(e)}</div>`;return i`<div class="care" data-meter-card=${e.id}>${t.map(o=>o==="readings"?a:l)}</div>`}};D.styles=[...is.styles,J`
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
    `];se([y({attribute:!1})],D.prototype,"meter",2);se([y({attribute:!1})],D.prototype,"data",2);se([y({attribute:!1})],D.prototype,"lines",2);se([y({attribute:!1})],D.prototype,"params",2);se([y()],D.prototype,"layout",2);se([y()],D.prototype,"back",2);D=se([Q("elec-meter-page")],D);var tt=Object.defineProperty,at=Object.getOwnPropertyDescriptor,Le=(e,s,t,n)=>{for(var a=n>1?void 0:n?at(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&tt(s,t,a),a};const Me=4;function nt(e){const s=Math.max(0,...e.map(t=>Math.abs(t.v??0)));return e.map(t=>({t:t.t,v:t.v===null||!s?t.v:t.v/s*100}))}let oe=class extends le{constructor(){super(...arguments),this.rows=new ye(this),this.history=new ds(this),this.data=null,this.params=new URLSearchParams,this.layout="wide"}get meters(){return this.data?.meters??[]}get slots(){const e=this.params.get("ids");return(e===null?this.meters.filter(n=>n.role==="unit"&&z(n,"power")).sort((n,a)=>(z(a,"power")??0)-(z(n,"power")??0)).slice(0,2).map(n=>n.id):e.split(",")).slice(0,Me).map(n=>this.meters.some(a=>a.id===n)?n:"")}set(e){$(this,{ids:e.length?e.join(","):","})}add(e){const s=this.slots,t=s.indexOf("");t>=0?s[t]=e:s.length<Me&&s.push(e),this.set(s)}render(){const e=Se.includes(this.params.get("range"))?this.params.get("range"):"day",s=this.params.get("metric")==="power_factor"?"power_factor":"power",t=s==="power"&&this.params.get("scale")==="pct",n=this.slots.map((r,d)=>({m:this.meters.find(h=>h.id===r),tone:d+1})).filter(r=>!!r.m),a=this.history.for({meter_ids:n.map(({m:r})=>r.id),key:s,slots:[],range:e}),l=n.map(({m:r,tone:d})=>{const h=a.series.find(g=>g.meterId===r.id);return{m:r,tone:d,pts:h?.points??[],s:h?.stats??null}}),o=l.map(({m:r,tone:d,pts:h})=>({id:r.id,name:r.name,tone:d,points:t?nt(h):h})),p=this.layout==="phone",w=[...new Set(this.meters.map(r=>r.floor))].flatMap(r=>this.meters.filter(d=>d.floor===r&&R(d)&&!this.slots.includes(d.id)).map(d=>({id:d.id,label:d.name,group:d.floorName})));return i`<div class="pick">
        ${n.map(({m:r,tone:d})=>i`<span class="one"><i class="key t${d}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${O(r.id)} title=${r.name}>${r.name}</a>
          <button type="button" aria-label=${c("takeOut",{name:r.name})} title=${c("takeOut",{name:r.name})} @click=${()=>this.set(this.slots.map(h=>h===r.id?"":h))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${n.length<Me?this.rows.menu({icon:"plus",add:!0,label:c("addMeter"),value:"",items:w,pick:r=>this.add(r)}):m}
        <span class="push"></span>
        <sw-segmented size="sm" label=${c("metric")} .value=${t?"pct":s} .options=${[{value:"power",label:c("m_power")},{value:"pct",label:c("pctPeak")},{value:"power_factor",label:c("m_power_factor")}]}
          @change=${r=>$(this,r.detail.value==="pct"?{metric:null,scale:"pct"}:{metric:r.detail.value==="power"?null:r.detail.value,scale:null})}></sw-segmented>
        <sw-segmented size="sm" label=${c("range")} .value=${e} .options=${Se.map(r=>({value:r,label:c(`r_${r}`)}))} @change=${r=>$(this,{range:r.detail.value})}></sw-segmented></div>
      ${n.length?i`<div class="box chart"><div class="head">${t?c("pctPeak"):he(s)}<span class="u">${t?"%":K[s]}</span>${t?re():m}</div>
          ${a.phase==="ok"?i`<mc-chart ?zero=${s==="power"} label=${c("compareSay")} .unit=${t?"%":K[s]} .digits=${t?0:s==="power"?1:2} .from=${a.from} .to=${a.to} .lines=${o}></mc-chart>`:ns(a)}</div>
        <div class="box">${this.table(l,s,p)}</div>`:i`<sw-state-panel state="empty" icon="activity" heading=${c("pickMeters")} hint=${c("pickHint",{n:Me})}></sw-state-panel>`}`}table(e,s,t){const n=o=>o===void 0?"–":s==="power"?M(o):Y(o,2),a=(o,p)=>p===null?i`<span class="num mut" title=${L(_(o,"energy_import"),"energy_import")}>–</span>`:i`<span class="num ${p===0?"zero":""}">${M(p)}</span>`,l=t?["now","max","today"]:["now","min","avg","max","today","month"];return i`<div class="sum" role="table" aria-label=${c("compareSay")} style="--n:${l.length}">
      <div role="row"><span role="columnheader">${c("meter")}</span>${l.map(o=>i`<span role="columnheader">${c(o)}${o==="today"||o==="month"?i`<span class="u">${c("kwh")}</span>`:K[s]&&!t?i`<span class="u">${K[s]}</span>`:m}</span>`)}</div>
      ${e.map(({m:o,tone:p,s:w})=>i`<div role="row"><span role="rowheader"><i class="key t${p}"></i><span class="cut" title=${o.name}>${o.name}</span>${this.layout==="wide"?i`<span class="cut mut" style="font-weight:400">${o.customer??""}</span>`:m}</span>
        ${l.map(r=>i`<span role="cell">${r==="now"?s==="power"?z(o,"power")===null?I(_(o,"power"),"power"):i`<b class="num">${M(z(o,"power"))}</b>`:z(o,"power_factor")!==null&&z(o,"apparent_power")!==0?i`<b class="num">${q("power_factor",z(o,"power_factor"))}</b>`:i`<span class="mut">–</span>`:r==="today"?a(o,o.today):r==="month"?a(o,o.month):i`<span class="num">${n(r==="min"?w?.min.v:r==="max"?w?.max.v:w?.avg)}</span>`}</span>`)}</div>`)}
    </div>`}};oe.styles=[$e,xe,J`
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
    `];Le([y({attribute:!1})],oe.prototype,"data",2);Le([y({attribute:!1})],oe.prototype,"params",2);Le([y()],oe.prototype,"layout",2);oe=Le([Q("mc-compare")],oe);function it(e,s,t,n){const a=f=>G(f,e),l=e.filter(f=>!f.parent&&a(f).length),o=e.find(f=>f.id===s&&a(f).length),p=o?t?o:e.find(f=>f.id===o.parent)??o:l[0];if(!p)return null;const w=a(p),r=w.filter(f=>a(f).length),d=w.filter(f=>!a(f).length),h=d.length>0&&w.length>n,g=o&&o!==p?o:t&&h?p:r[0]??p;return{roots:l,head:p,boards:r,leaves:d,grouped:h,open:g,kids:g===p&&r.length?d:a(g)}}var rt=Object.defineProperty,ot=Object.getOwnPropertyDescriptor,B=(e,s,t,n)=>{for(var a=n>1?void 0:n?ot(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&rt(s,t,a),a};let j=class extends le{constructor(){super(...arguments),this.data=null,this.lines=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.busPage=0,this.box=new fe(this,".kids"),this.bus=new fe(this,".bus"),this.rows=new ye(this)}willUpdate(e){e.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.busPage=Number(this.params.get("bus"))||0)}updated(e){e.get("params")&&Ze(this.renderRoot.querySelector(".phead h2, .main .node"))}get meters(){return this.data?.meters??[]}sayBoard(e,s){return`${e.name}: ${ae(e,this.alerts.get(e.id)??[])}${s?`. ${c(s===1?"badUnder1":"badUnderN",{n:s})}`:""}`}get alerts(){return this.data?.alerts??new Map}st(e){return os(e,this.alerts.get(e.id)??[])}weight(e,s){return!e||!s?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,Math.abs(e/s)))).toFixed(2)}rem`}load(e){const s=k(e,"power");return e.status==="reporting"&&!R(e)?i`<b class="mut" title=${c("noLive")} role="img" aria-label=${c("noLive")}>–</b>`:e.status!=="reporting"||s===null?i`<b style="font-size:var(--sw-fs-sm);color:${e.status==="paused"?"var(--sw-text-3)":"var(--sw-warning-text)"}" title=${L(_(e,"power"),"power")}>${e.status==="reporting"?c("noRead"):ie[e.status]}</b>`:i`<b class="num ${s===0?"zero":""}" style=${U(e)?"color:var(--sw-text-3);font-weight:400":m} title=${X(e)||U(e)?L(_(e,"power"),"power"):m}>${s===0?"0":M(s)}<span class="u">kW</span></b>`}far(e){return e.pct!==null&&Math.abs(e.pct)>(this.data?.limits.gap_pct??1/0)}gapNode(e,s=!1){return i`<div class="node gap ${this.far(e)?"warn":""}" title=${c("gapWhat")}><span class="nm cut">${c("gap")}</span><b class="num">${M(e.gap)}<span class="u">kW</span></b>${s||e.pct===null?m:i`<small>${Y(e.pct,1)}%</small>`}${re()}</div>`}readAt(e){return R(e)&&e.status!=="paused"?i`<small>${X(e)||U(e)?ve(e,e.powerReadAt):c("readAgo",{t:as(e.powerReadAt)})}</small>`:m}render(){const e=Math.max(3,Math.min(12,Math.floor((this.bus.w||1e3)/(this.layout==="mid"?100:118))-1)),s=it(this.meters,this.params.get("board"),this.params.get("direct")==="1",e);if(!s)return this.unknown();if(this.layout==="phone")return this.phone(s);const{head:t,boards:n,leaves:a,grouped:l,open:o}=s,p=z(t,"power")??Math.max(...G(t,this.meters).map(v=>Math.abs(k(v,"power")??0)),.001),w=t.gap,r=Math.max(1,e-(l?1:a.length)),d=Math.max(1,Math.ceil(n.length/r)),h=this.busPage||Math.floor(Math.max(0,n.indexOf(o))/r)+1,g=n.slice((h-1)*r,h*r),f=g.length+(l?1:a.length)+(w?1:0),b=o===t?g.length:g.indexOf(o),u=i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a><span class="drop" style="--w:${this.weight(p,p)}"></span></div>`;return n.length?i`${this.bar(s,h,d)}${u}
      <div class="bus"></div>
      <div class="feeds" style="--n:${f}">${g.map(v=>{const P=z(v,"power"),T=G(v,this.meters),ce=T.filter(x=>["alert","silent"].includes(this.st(x))).length;return i`<div class="feed"><span class="wire ${P?"":"off"}" style="--w:${this.weight(P,p)}"><small class="num">${qe(P,p)}</small></span>
          <button class="node" type="button" aria-pressed=${v===o} data-s=${this.st(v)} title=${this.sayBoard(v,ce)} @click=${()=>$(this,{board:v.id,direct:null})}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${ce?i`<span class="bad">${c("badUnder",{n:ce})}</span>`:c("metersN",{n:T.length})}</small></button></div>`})}${l?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>
          <button class="node" type="button" aria-pressed=${o===t} @click=${()=>$(this,{board:t.id,direct:"1"})}><span class="nm cut">${c("others")}</span><b class="num">${a.length}</b><small class="cut">${c("noBoard")}</small></button></div>`:a.map(v=>i`<div class="feed"><span class="wire ${z(v,"power")?"":"off"}" style="--w:${this.weight(z(v,"power"),p)}"><small class="num">${qe(z(v,"power"),p)}</small></span>
          <a class="node" href=${O(v.id)} data-s=${this.st(v)} title=${`${v.name}, ${v.whose}`}><span class="nm cut">${v.name}</span>${this.load(v)}<small class="cut">${v.whose}</small></a></div>`)}${w?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(w)}</div>`:m}</div>
      <div class="link" style="--n:${f}">${b>=0?i`<i style="grid-column:${b+1};--w:${o===t?"0.12rem":this.weight(z(o,"power"),p)}"></i>`:m}</div>
      ${this.panel(o,s.kids,o!==t)}${this.source()}`:i`${this.bar(s,1,1)}${u}<span class="bus" style="block-size:0"></span>${this.panel(o,s.kids,!0)}${this.source()}`}unknown(){return i`<sw-state-panel state="empty" icon="route" data-no-tree heading=${c("noTree")} hint=${c(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?c("setTree"):""}
      @action=${()=>window.location.hash=F.settings("meter-tree")}></sw-state-panel>`}bar({roots:e,head:s},t,n){const a=this.meters.find(o=>o.id===s.parent),l=o=>{const p=this.meters.find(w=>w.id===o.parent);return p?l(p):o};return e.length<2&&!a&&n<2?m:i`<div class="bar">${e.length>1?this.rows.menu({icon:"route",label:c("mains"),value:l(s).id,items:e.map(o=>({id:o.id,label:o.name})),pick:o=>$(this,{board:o,direct:null})}):m}
      ${a?i`<button class="linkbtn" type="button" @click=${()=>$(this,{board:s.id,direct:null})}><sw-icon name="chevronBack" size="14"></sw-icon>${a.name}</button>`:m}
      ${n>1?i`<sw-pager class="push" .page=${t} .pages=${n} @page-change=${o=>$(this,{bus:String(o.detail.page)})}></sw-pager>`:m}</div>`}source(){const e=this.data?.tree.not_placed??0;return i`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${c("treeFrom")}${e?i`<span>${e===1?c("leftOne"):c("leftN",{n:e})}</span>`:m}
      ${this.canManage?i`<a class="linkbtn" href=${F.settings("meter-tree")}>${c("changeTree")}</a>`:m}</p>`}panel(e,s,t){const n=t?e.gap:null,a=s.length+(n?1:0),l=this.layout==="mid"?104:118,o=Math.max(1,Math.min(Math.ceil(a/Math.max(1,Math.floor(this.box.w/l))),Math.max(1,Math.floor(this.box.h/74)))),p=Math.max(1,Math.floor(this.box.w/l)),w={cols:Math.min(p,Math.ceil(a/o)),per:Math.min(a,p*o)},r=Math.min(256,Math.floor(this.box.h/o)),d=r>=112,h=r>=216,g=Math.max(...s.map(v=>Math.abs(k(v,"power")??0)),.001),f=Math.ceil(a/w.per),b=(Math.min(this.page,f)-1)*w.per,u=[...s.map(v=>({k:v,gap:null})),...n?[{k:null,gap:n}]:[]].slice(b,b+w.per);return i`<div class="panel" data-mc-panel><div class="phead"><h2>${e.name}</h2>
        ${n?i`<span>${c("onBoard")} <b class="num">${M(n.own)}</b> kW</span><span>${c("sumUnder")} <b class="num">${M(n.sum)}</b> kW</span>${n.missing?i`<span class="bad">${Je(n.missing)}</span>`:m}`:i`<span class=${e.status==="reporting"?"":"bad"}>${t?ae(e,this.alerts.get(e.id)??[]):c("metersN",{n:s.length})}</span>`}
        <a class="linkbtn push" href=${O(e.id)}>${c("toMeter")}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${f>1?i`<sw-pager .page=${Math.min(this.page,f)} .pages=${f} @page-change=${v=>$(this,{page:String(v.detail.page)})}></sw-pager>`:m}</div>
      <div class="kids">${this.box.h?i`<div class="cells" style="grid-template-columns:repeat(${w.cols},minmax(0,1fr));grid-auto-rows:${r}px">
        ${u.map(({k:v,gap:P})=>v?i`<div class="kid"><span class="wire ${k(v,"power")?"":"off"}" style="--w:${this.weight(k(v,"power"),g)}"></span>
            ${this.kid(v,d,h)}</div>`:P?i`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(P,!0)}</div>`:m)}</div>`:m}</div></div>`}kid(e,s,t){const n=G(e,this.meters).length,a=[e.name,e.customer,ae(e,this.alerts.get(e.id)??[]),ve(e,e.powerReadAt)].filter(Boolean).join(", "),l=n?c("metersN",{n}):this.st(e)==="never"?c("al_never"):e.customer??" ",o=De(e),p=i`<span class="nm cut">${e.name}</span>${this.load(e)}${s?i`<small class="cut">${l}</small>${R(e)?i`<span class="sp">${es(ge(this.lines,[e.id]),84,t?40:24)}</span>`:m}`:m}${t&&o.length?i`<span class="amps num">${o.map(w=>i`<span><i class="key t${w}"></i>L${w}</span><span>${I(_(e,"current",w),"current",!0)}</span>`)}</span>`:m}`;return n?i`<button class="node" type="button" data-s=${this.st(e)} title=${a} @click=${()=>$(this,{board:e.id,direct:null},!0)}>${p}</button>`:i`<a class="node" href=${O(e.id)} data-s=${this.st(e)} title=${a}>${p}</a>`}phone({roots:e}){const t=this.meters.find(g=>g.id===this.params.get("board")&&G(g,this.meters).length)??e[0],n=G(t,this.meters),a=this.meters.find(g=>g.id===t.parent)??(t===e[0]?void 0:e[0]),l=z(t,"power"),o=t.gap,p=Math.max(...n.map(g=>Math.abs(k(g,"power")??0)),.001),w=[...n.map(g=>({k:g})),...o?[{k:null}]:[]],r=Math.max(3,Math.floor((this.box.h||420)/(3.6*pe()))),d=Math.ceil(w.length/r),h=Math.min(this.page,d);return i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a></div>
      <div class="kids tree">${w.slice((h-1)*r,h*r).map(({k:g})=>{if(!g)return o?i`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${this.far(o)?"warn":""}"><span class="nm">${c("gap")}</span>${re()}<b class="num">${M(o.gap)}<span class="u">kW</span></b></div></div>`:m;const f=this.st(g),b=k(g,"power"),u=G(g,this.meters).length,v=u?`${qe(b,l)}, ${c("metersN",{n:u})}`:f==="never"?c("al_never"):g.whose,P=i`<span class="nm" title=${`${g.name}, ${v}`}><span class="cut">${g.name}</span><small class="cut">${v}</small></span>${f==="alert"?i`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${Ae(this.alerts.get(g.id)??[])}></sw-icon>`:m}${this.load(g)}`;return i`<div class="branch"><i class=${k(g,"power")?"":"off"} style="--w:${this.weight(k(g,"power"),p)}"></i>${u?i`<button class="node" type="button" data-s=${f} @click=${()=>$(this,{board:g.id,direct:null},!0)}>${P}</button>`:i`<a class="node" href=${O(g.id)} data-s=${f}>${P}</a>`}</div>`})}</div>
      ${this.source()}
      <div class="foot">${a?i`<button class="linkbtn" type="button" @click=${()=>$(this,{board:a===e[0]?null:a.id},!0)}><sw-icon name="chevronBack" size="14"></sw-icon>${a===e[0]?c("allBoards"):a.name}</button>`:e.length>1?this.rows.menu({icon:"route",label:c("mains"),value:t.id,items:e.map(g=>({id:g.id,label:g.name})),pick:g=>$(this,{board:g})}):i`<span></span>`}
        ${d>1?i`<sw-pager .page=${h} .pages=${d} @page-change=${g=>$(this,{page:String(g.detail.page)})}></sw-pager>`:m}</div>`}};j.styles=[$e,xe,J`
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
    `];B([y({attribute:!1})],j.prototype,"data",2);B([y({attribute:!1})],j.prototype,"lines",2);B([y({type:Boolean})],j.prototype,"canManage",2);B([y({attribute:!1})],j.prototype,"params",2);B([y()],j.prototype,"layout",2);B([S()],j.prototype,"page",2);B([S()],j.prototype,"busPage",2);j=B([Q("mc-diagram")],j);var lt=Object.defineProperty,ct=Object.getOwnPropertyDescriptor,W=(e,s,t,n)=>{for(var a=n>1?void 0:n?ct(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&lt(s,t,a),a};let C=class extends le{constructor(){super(...arguments),this.data=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.past=null,this.failed="",this.box=new fe(this,".list")}willUpdate(e){e.has("params")&&(this.page=Math.max(1,Number(this.params.get("page"))||1),this.ended&&(!this.past||this.past.kind!==this.kind)&&(this.past=null,this.readPast(this.kind)))}get ended(){return this.params.get("ended")==="1"}get kind(){const e=this.params.get("kind");return e&&we.includes(e)?e:null}async readPast(e,s=null){this.failed="";try{const t=await ls().alerts({state:"ended",kind:e,limit:100,before:s});if(e!==this.kind)return;const n=new Map((this.data?.meters??[]).map(l=>[l.id,l])),a=t.items.flatMap(l=>n.has(l.meter_id)?[Ns(n.get(l.meter_id),l)]:[]);this.past={kind:e,items:s?[...this.past?.items??[],...a]:a,next:t.next_before}}catch(t){this.failed=Ke(t)}}render(){const{data:e,kind:s,ended:t}=this;if(!e)return m;const n=[...e.alerts.values()].flat().sort((u,v)=>we.indexOf(u.kind)-we.indexOf(v.kind)||(v.since??0)-(u.since??0)),a=n.filter(u=>u.kind!=="never"),l=t?this.past?.items??[]:s?n.filter(u=>u.kind===s):a,o=this.layout==="phone",p=Math.max(3,Math.floor(this.box.h/(o?64:56))),w=Math.ceil(l.length/p),r=Math.min(this.page,Math.max(1,w)),d=e.limits,h=u=>c(`lim_${u}`,{lo:Math.round(d.voltage_low),hi:Math.round(d.voltage_high),pct:d.spread_pct,a:d.spread_min_a,pf:d.pf_min,gap:d.gap_pct,n:d.silent_after_minutes}),g=(u,v,P,T)=>i`<button class="kind" type="button" aria-pressed=${s===u} ?disabled=${!v&&!t&&s!==u} @click=${()=>$(this,{kind:s===u?null:u})}>
      <span class="ic ${u??"all"}"><sw-icon name=${u?Te[u]:"list"} size="17"></sw-icon></span><b class="cut" title=${P}>${P}</b><small class="cut" title=${T}>${T}</small>${t?m:i`<span class="n num">${v}</span>`}</button>`,f=t&&this.failed?i`<sw-state-panel state="error" heading=${c("historyFailed")} hint=${this.failed} @action=${()=>void this.readPast(s)}></sw-state-panel>`:t&&!this.past?i`<sw-state-panel state="loading"></sw-state-panel>`:l.length?this.box.h?l.slice((r-1)*p,r*p).map(u=>this.row(u)):m:i`<sw-state-panel state="empty" icon="check" heading=${c(t?"noPast":"noAlerts")}></sw-state-panel>`,b=t&&r>=w?this.past?.next??null:null;return i`<div class="kinds" role="group" aria-label=${c("alerts")}>${o?m:g(null,a.length,c("allFaults"),c("lim_all"))}
        ${(t||!n.some(u=>u.kind==="limit")?Ds:we).map(u=>g(u,n.filter(v=>v.kind===u).length,o?c(`ph_${u}`):Ee(u),h(u)))}
        ${this.canManage&&!o?i`<a class="set" href=${F.settings("meter-alerts")}><sw-icon name="edit" size="15"></sw-icon>${c("changeLimits")}</a>`:m}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${o} label=${c("alerts")} .value=${t?"ended":"open"} .options=${[{value:"open",label:c("openNow")},{value:"ended",label:c("endedOnes")}]}
          @change=${u=>$(this,{ended:u.detail.value==="ended"?"1":null})}></sw-segmented></div>
        <div class="list" data-mc-alerts>${f}</div>
        ${!t&&(s==="never"||s==="gap")||w>1||b?i`<div class="foot"><span>${t?"":s==="never"?c("neverHint"):s==="gap"?c("treeFrom"):""}</span>
          ${b?i`<button class="linkbtn" type="button" @click=${()=>void this.readPast(s,b)}>${c("older")}</button>`:m}
          ${w>1?i`<sw-pager .page=${r} .pages=${w} @page-change=${u=>$(this,{page:String(u.detail.page)})}></sw-pager>`:m}</div>`:m}</div>`}row(e){const s=e.meter,t=this.data?.meters.find(p=>p.id===s.parent)?.name??"",n=i`<span class="ic ${e.kind}"><sw-icon name=${Te[e.kind]} size="17"></sw-icon></span>`,l=[e.since===null?c("sinceStart"):e.until===null?c("since",{t:ne(e.since)}):`${ne(e.since)}, ${Ps(e.until-e.since)}`,e.kind==="never"||e.until!==null?"":rs(e)].filter(Boolean).join(", "),o=i`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;return this.layout==="phone"?i`<a class="row" href=${O(s.id)}>${n}<span class="two"><b class="cut" title=${s.name}>${s.name}</b><small class="cut" title=${ue(e)}>${ue(e)}</small></span><span class="since">${e.since===null?"":ne(e.since)}</span></a>`:i`<a class="row" href=${O(s.id)}>${n}
      <span class="two"><b class="cut" title=${s.name}>${s.name}</b><small class="cut" title=${s.whose}>${s.whose}</small></span>
      <span class="two"><b class="cut" title=${ue(e)}>${ue(e)}</b><small class="cut" title=${l}>${l}</small></span>
      ${this.layout==="mid"?m:i`<span class="two"><span class="cut" title=${s.floorName}>${s.floorName}</span><small class="cut" title=${t}>${t}</small></span>`}${o}</a>`}};C.styles=[$e,xe,J`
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
    `];W([y({attribute:!1})],C.prototype,"data",2);W([y({type:Boolean})],C.prototype,"canManage",2);W([y({attribute:!1})],C.prototype,"params",2);W([y()],C.prototype,"layout",2);W([S()],C.prototype,"page",2);W([S()],C.prototype,"past",2);W([S()],C.prototype,"failed",2);C=W([Q("mc-alerts")],C);var dt=Object.defineProperty,pt=Object.getOwnPropertyDescriptor,ke=(e,s,t,n)=>{for(var a=n>1?void 0:n?pt(s,t):s,l=e.length-1,o;l>=0;l--)(o=e[l])&&(a=(n?o(s,t,a):o(a))||a);return n&&a&&dt(s,t,a),a};const Pe="/infra/electricity/control";let Z=class extends le{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.layout="wide",this.access=Ye(),this.rows=new ye(this),this.control=new qs(this,!0),this.onGo=e=>{const s=new URLSearchParams(this.params);if(!s.has("meter")&&!["meter","page","bus"].some(t=>t in e.detail.patch))for(const t of["page","bus"])s.delete(t);for(const[t,n]of Object.entries(e.detail.patch))n===null||n===""?s.delete(t):s.set(t,n);e.detail.push?de(Pe,Object.fromEntries(s)):(xs(Pe,s),this.params=s)},this.onRemoved=e=>{e.composedPath()[0]===e.currentTarget&&de(Pe)}}connectedCallback(){super.connectedCallback(),this.stop=ys(e=>this.access=e),this.addEventListener("mc-go",this.onGo),this.ro=new ResizeObserver(([e])=>{const s=e?.contentRect.width??0,t=s<600?"phone":s<1080?"mid":"wide";this.dataset.layout=t,this.layout=t}),this.ro.observe(this)}disconnectedCallback(){this.stop?.(),this.removeEventListener("mc-go",this.onGo),this.ro?.disconnect(),super.disconnectedCallback()}back(){const[e,s=""]=(this.params.get("from")??"").split(":");return e==="meters"?"#/infra/electricity/meters":s&&e==="account"?F.account(s):s&&e==="customer"?F.customer(s):null}updated(e){this.toggleAttribute("data-mc-ready",!!V.data);const s=e.get("params");s&&s.get("meter")!==this.params.get("meter")&&this.follow(s.get("meter"))}async follow(e){const s=this.params.get("meter"),t=n=>{for(const a of n.querySelectorAll("*")){if(s?a.hasAttribute("data-meter-name"):a.localName==="a"&&a.tabIndex>=0&&new URLSearchParams((a.getAttribute("href")??"").split("?")[1]).get("meter")===e)return a;const l=a.shadowRoot&&t(a.shadowRoot);if(l)return l}return null};for(let n=0;n<40&&this.isConnected&&this.params.get("meter")===s&&ks();n+=1)await new Promise(requestAnimationFrame),Ze(t(this.renderRoot))}render(){const{params:e,layout:s}=this,{data:t,lines:n,phase:a,error:l}=V;if(a==="off")return i`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${c("off")} hint=${c("offHint")} actionLabel=${c("toMeters")} @action=${()=>de("/infra/electricity/meters")}></sw-state-panel>`;if(!t)return a==="error"?i`<sw-state-panel state="error" heading=${c("failed")} hint=${l} @action=${()=>void V.again()}></sw-state-panel>`:i`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.list.length&&!V.building)return i`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${c("noMeters")} hint=${c(this.access.manage?"noMetersHint":"noMetersAsk")} actionLabel=${c("toMeters")} @action=${()=>de("/infra/electricity/meters")}></sw-state-panel>`;const o=a==="error"||t.reason==="disconnected"?i`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${c(a==="error"?"stoodStill":"cutOff",{t:ne(t.at)})}</p>`:m,p=e.get("meter");if(p){const f=t.meters.find(u=>u.id===p)??null,b=["readings","manage"].includes(Js(e));return i`<div class="in" ?data-doc=${b}>${o}${f?i`<elec-meter-page class="view" layout=${s} .meterId=${f.id} ?canManage=${this.access.manage} .meter=${f} .data=${t} .lines=${n} .params=${e} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`:i`<sw-state-panel state="empty" icon="bolt" heading=${c("gone")} actionLabel=${Xe[0]?.label??""} @action=${()=>de(Pe)}></sw-state-panel>`}</div>`}const{items:w,at:r}=Ys(e),d=[...t.alerts.values()].flat().filter(f=>f.kind!=="never").length,h=s==="phone",g=(t.buildings?.buildings.length??0)>1?i`<sw-building-filter .filter=${t.buildings} value=${V.building} @building-change=${f=>V.choose(f.detail.value)}></sw-building-filter>`:m;return i`<div class="in">${o}${this.rows.bar({section:"infra.electricity.control",label:c("views"),at:r,phone:h,items:w.map(f=>f.id==="alerts"&&d&&(!h||this.rows.asMenu(w.length))?{...f,count:d}:f)})}${g}
      <div class="view">${this.view(r,t)}</div></div>`}view(e,s){const{params:t,layout:n}=this,{lines:a}=V,{manage:l}=this.access;return e==="diagram"?i`<mc-diagram layout=${n} .data=${s} .lines=${a} .params=${t} ?canManage=${l}></mc-diagram>`:e==="compare"?i`<mc-compare layout=${n} .data=${s} .params=${t}></mc-compare>`:e==="alerts"?i`<mc-alerts layout=${n} .data=${s} .params=${t} ?canManage=${l}></mc-alerts>`:i`<mc-overview layout=${n} .data=${s} .lines=${a} .params=${t} ?canManage=${l}></mc-overview>`}};Z.styles=J`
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
  `;ke([y({attribute:!1})],Z.prototype,"segments",2);ke([y({attribute:!1})],Z.prototype,"params",2);ke([S()],Z.prototype,"layout",2);ke([S()],Z.prototype,"access",2);Z=ke([Q("elec-control-page")],Z);export{Z as ElecControlPage};
