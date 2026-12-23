import{eU as ds,yZ as ps,A as h,eY as ms,b as i,n as J,E as x,o as N,a as oe,y_ as Le,lQ as hs,y$ as us,q as Q,bP as ws,z as Ge,av as fs,z0 as ge,z1 as Ke,z2 as gs,z3 as vs,eT as Ye,am as ce,dD as $s,eV as bs}from"./index-BaZ-K5CK.js";import{X as ve,Y as $e,Z as ae,_ as Me,B as A,$ as Xe,a0 as xs,z as o,a1 as y,E as ys,H as ks,F as _,V as z,R as de,a2 as L,a3 as Ze,a4 as Je,a5 as M,a6 as re,A as O,a7 as ue,a8 as Ce,D as zs,a9 as qe,aa as U,ab as ne,ac as De,C as ie,ad as Re,ae as je,af as _s,L as fe,ag as Qe,U as C,M as Pe,S as es,J as Y,K as B,G as D,ah as E,ai as k,aj as X,ak as Te,al as Ms,am as pe,an as K,I as ss,W as He,N as ts,T as Ps,ao as Oe,ap as Ee,aq as as,ar as Os,as as me,at as ns,au as is,av as he,aw as rs,ax as G,ay as Ne,az as As}from"./settings-tree-MuC2-CKq.js";import"./sw-place-tree-C7VeH8eY.js";import"./sw-table-Cs0ZWY0I.js";import"./sw-pager-DvlVGewz.js";import{b as Ss,t as Ls,f as _e}from"./meters-page-base-BjQtQ5JO.js";import{t as Ue,a as Rs,C as js,c as V}from"./store-B3lcIyEw.js";import{i as Ns}from"./infra-pages-CtfyK8_f.js";import"./sw-logo-art-PLtEZJxU.js";import"./styles-0DxOXiVX.js";import"./day-key-CpLUamnv.js";import"./pad-CImDeuHV.js";import"./confirm-dialog-DCEZ-TdM.js";import"./bubble-chrome-aDJzch-z.js";import"./fixtures-rIShTeHU.js";import"./if-defined-Crw8bJAZ.js";import"./toast-controller-BPX0Tkjm.js";const Cs=864e5;function we(e,s,t=!1){const a=(e?.items??[]).filter(l=>s.includes(l.meter_id)),n=Math.floor((a[0]?.values.length??0)/2);if(!e||!n)return[];const c=t?0:n;return Array.from({length:n},(l,r)=>{const p=a.flatMap(d=>d.values[c+r]??[]);return{t:(e.start+(c+r)*e.step_seconds)*1e3+(t?Cs:0),v:p.length?p.reduce((d,m)=>d+m,0):null}})}const ls=e=>e.reduce((s,t)=>t.v!==null&&(!s||t.v>s.v)?{t:t.t,v:t.v}:s,null);class be extends ds{constructor(s){super(s,"area"),this.owner=s}hostConnected(){super.hostConnected(),this.off=ps(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}asMenu(s){return Ns(this.value,s)}bar({section:s,label:t,items:a,at:n,phone:c,pick:l}){if(a.length<2)return h;const{variant:r,adaptive:p}=this.props(ms(s));return i`<sw-tabs data-mc-tabs=${s} .items=${[...a]} .active=${n} .variant=${r} ?adaptive=${p} group-label=${t} fill=${c?"always":h} ?block=${c} ?short-labels=${c}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel} @change=${d=>l?.(d.detail.id)}></sw-tabs>`}menu({label:s,items:t,value:a,pick:n,icon:c,add:l}){return i`<sw-dropdown label=${s} placeholder=${l?s:h} icon=${l||this.ddStyle==="capsule"?c:h} .items=${[...t]} .value=${a} dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}
      @change=${r=>n(r.detail.id)}></sw-dropdown>`}}var qs=Object.defineProperty,Ts=Object.getOwnPropertyDescriptor,H=(e,s,t,a)=>{for(var n=a>1?void 0:a?Ts(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&qs(s,t,n),n};const Fe="font-variant-numeric:tabular-nums",Ie=e=>e.more?o("contd"):e.count===1?o("metersOne"):o("metersN",{n:e.count});let S=class extends oe{constructor(){super(...arguments),this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.canManage=!1,this.page=1,this.rowH=37,this.headH=37,this.box=new Me(this,".list"),this.rows=new be(this)}get meters(){return this.data?.meters??[]}get source(){return this.data?.list??[]}get alerts(){return this.data?.alerts??new Map}get live(){return this.meters.some(A)}get q(){const e=this.params,s=(t,a)=>a.includes(e.get(t))?e.get(t):a[0];return{place:e.get("place")??"all",values:e.has("values")||this.live?s("values",De):"energy",by:s("by",["floor","type","board"]),only:e.get("only")??"",text:e.get("q")??"",dense:e.get("dense")==="1"}}willUpdate(e){if(e.has("params")){const s=Number(this.params.get("page"));this.page=s>0?s:1}}st(e){return Xe(e,this.alerts.get(e.id)??[])}inPlace(e,s){if(s==="all")return!0;const[t,a]=s.replace(/^floor:/,"").split("|");return e.floor===t&&(!a||e.type===a)}is(e,s){return s==="alert"?(this.alerts.get(e.id)??[]).some(t=>t.kind!=="silent"&&t.kind!=="never"):s==="never"?this.st(e)==="never":e.status===s}filtered(){const{place:e,only:s,text:t}=this.q,a=new Map(this.meters.map(n=>[n.id,n.name]));return this.meters.filter(n=>this.inPlace(n,e)&&(!s||this.is(n,s))&&(!t.trim()||xs([n.name,n.customer,n.floorName,n.spot,n.typeName,n.parent?a.get(n.parent)??"":""],t)))}render(){const e=this.filtered();return i`${this.layout==="wide"?i`<sw-place-tree class="tree" .rows=${this.places()} .selected=${this.q.place} heading=${o("places")} foldLabel=${o("fold")} unfoldLabel=${o("unfold")}
        @place-select=${s=>y(this,{place:s.detail==="all"?null:s.detail,page:null})}
        @place-toggle=${s=>y(this,{open:this.openFloor()===s.detail?"-":s.detail})}></sw-place-tree>`:h}
      <div class="main">${this.band()}${this.tools(e)}
        <div class="card" ?data-plain=${this.q.dense&&this.layout!=="phone"}><div class="list">${this.box.h?e.length?this.list(e):i`<sw-state-panel state="empty" icon="search" heading=${o("noMatch")} actionLabel=${o("clearFilters")} @action=${()=>y(this,{place:null,only:null,q:null})}></sw-state-panel>`:h}</div>
        ${this.foot(e)}</div></div>`}openFloor(){return this.params.get("open")??this.q.place.split("|")[0]??""}places(){const e=this.openFloor(),s=a=>a.some(n=>["silent","alert"].includes(this.st(n)))?"warn":"ok",t=[{id:"all",kind:"all",name:o("allPlaces"),depth:0,count:this.meters.length,dot:null}];for(const a of Le([...this.source])){const n=`floor:${a.floor_id}`,c=this.meters.filter(l=>this.inPlace(l,n));if(t.push({id:n,kind:"floor",name:a.name,depth:0,count:a.count,dot:s(c),open:e===n}),e===n)for(const l of Ue(c)){const r=c.filter(p=>p.type===l);t.push({id:`${n}|${l}`,kind:"area",name:r[0]?.typeName??"",depth:1,count:r.length,dot:s(r)})}}return t}scope(){const{place:e}=this.q,s=this.meters.filter(b=>this.inPlace(b,e)),t=new Set(s.map(b=>b.id)),a=this.source.filter(b=>t.has(b.id)),n=ys(this.meters),c=hs(a,n),l=new Set(c?.map(b=>b.id)),r=s.filter(b=>l.has(b.id)),p=r.filter(b=>b.today!==null&&b.yesterday!==null),d=(b,te)=>{const ye=b.map(te).filter(Se=>Se!==null);return ye.length?ye.reduce((Se,cs)=>Se+cs,0):null},m=this.data?.summary,u=e==="all"&&!!m,w=u?m.power_reason==="several_mains":!c,f=us(a,n),g=b=>{const te=r.find(ye=>ye.id===b.parent);return!!te&&A(te)},v=w?[]:u?s.filter(b=>m.meter_ids.includes(b.id)):r.filter(b=>!g(b)),$=we(this.lines,v.map(b=>b.id)),P=v.length===1?v[0]:void 0,W=P&&ks(_(P,"power"))?_(P,"power"):null;return{mains:w,computed:u?m.source==="meters":v.length>1,list:s,counts:w?{...f,today_kwh:null}:f,load:w?null:u?m.power_kw:d(v,b=>z(b,"power")),last:W,today:d(p,b=>b.today),before:d(p,b=>b.yesterday),silent:w?0:u?m.missing:v.filter(b=>b.status!=="paused"&&z(b,"power")===null).length,measured:v.some(A),line:$,prev:we(this.lines,v.map(b=>b.id),!0),peak:w?null:u&&m.peak_kw!==null&&m.peak_at?{v:m.peak_kw,t:Date.parse(m.peak_at)}:ls($)}}band(){const e=this.scope(),s=de.map(u=>({k:u,n:e.list.filter(w=>(this.alerts.get(w.id)??[]).some(f=>f.kind===u)).length})).filter(u=>u.n),t=this.layout==="phone",a=e.before?Math.round(((e.today??0)-e.before)/e.before*100):null,n=Math.max(e.today??0,e.before??0,.001),c=i`<span class="big ${t?"":"mid"}"><span class="num">${e.counts.reporting}</span><span class="u">${t?`/ ${e.counts.total}`:o("outOf",{n:e.counts.total})}</span></span>`,l=this.q.dense&&!t,r=e.load??e.last?.last??null,p=e.mains?"":e.measured?e.load===null&&e.last?L({...e.last,last:null},"power"):e.silent?Ze(e.silent):e.peak?o("peakAt",{v:M(e.peak.v),time:Je(e.peak.t)}):"":o("noPower"),d=pe(),m=this.meters.length<=240;return i`<section class="band" ?data-tight=${this.layout==="mid"&&this.tight} ?data-slim=${l} aria-label=${o("summary")} data-mc-band>
      <div class="cell load"><div><span class="lbl">${o("loadNow")}${e.computed&&r!==null?re(t):h}</span>
          <span class="num big ${e.load===null&&r!==null?"mut":""}">${r===null?"–":M(r)}<span class="u">kW</span></span>
          ${t?h:i`<span class="sub">${p}</span>`}</div>
        ${t?h:e.line.some(u=>u.v!==null)?i`<mc-chart small zero label=${o("load24")} unit="kW" digits="1" .from=${d-864e5} .to=${d}
          .lines=${[{id:"now",name:o("today"),tone:1,points:e.line},{id:"prev",name:o("yesterday"),tone:"soft",points:e.prev}]}></mc-chart>`:i`<span class="sub none">${e.measured&&this.lines?o("noHistory"):""}</span>`}</div>
      <div class="cell"><span class="lbl">${o("useToday")}</span>
        <span class="big ${t?"":"mid"}"><span class="num">${e.counts.today_kwh===null?"–":Ss(e.counts.today_kwh)}</span><span class="u">${o("kwh")}</span></span>
        ${e.counts.today_kwh===null&&!e.mains&&!e.counts.several_mains?i`<span class="sub">${o("noToday")}</span>`:h}
        ${t||a===null?h:i`<div class="pair"><i style="inline-size:${(e.today??0)/n*100}%"></i><i class="prev" style="inline-size:${(e.before??0)/n*100}%"></i>${l?h:i`<span>${a?o(a>0?"moreThan":"lessThan",{n:Math.abs(a)}):o("sameAs")}</span>`}</div>`}</div>
      ${t?i`<div class="cell"><span class="lbl">${o("answering")}</span>${c}</div>`:i`<div class="cell"><span class="lbl">${o("answering")}</span>${c}
          ${l||!m?i`<span class="sub">${this.updatedAt()}</span>`:i`<div class="wall" role="group" aria-label=${o("wall")} style=${this.meters.length>108?"grid-template-columns:repeat(30,minmax(0,1fr))":h}>${this.meters.map(u=>i`<a href=${O(u.id)} data-s=${this.st(u)} ?data-off=${!this.inPlace(u,this.q.place)} title=${`${u.name}: ${ue(u,this.alerts.get(u.id)??[])}`} aria-label=${u.name} tabindex="-1"></a>`)}</div>`}</div>
        <div class="cell"><span class="lbl">${o("alerts")}</span>
          ${s.length?i`<ul class="kinds">${s.map(({k:u,n:w})=>i`<li><a class=${u} href=${zs({view:"alerts",kind:u})}><sw-icon name=${Ce[u]} size="15"></sw-icon><span class="cut" title=${qe(u)}>${qe(u)}</span><b>${w}</b></a></li>`)}</ul>`:i`<span class="sub">${o("noAlerts")}</span>`}</div>`}
      ${e.mains||e.counts.several_mains?i`<p class="mains" role="status" data-mc-mains><sw-icon name="route" size="16"></sw-icon><span>${o("severalMains")}${this.canManage?i` <a class="linkbtn" href=${U.settings("meter-tree")}>${o("arrange")}</a>`:h}</span></p>`:h}
    </section>`}updatedAt(){return this.data?o("updated",{t:ne(this.data.at)}):""}tools(e){const{values:s,by:t,only:a,text:n,dense:c,place:l}=this.q,r=this.layout==="phone",p=d=>this.meters.filter(m=>this.inPlace(m,l)&&this.is(m,d)).length;return i`<div class="tools">
      <sw-field type="search" .value=${n} placeholder=${o(this.layout==="wide"?"search":"searchShort")} @input=${d=>y(this,{q:d.target.value||null,page:null})}></sw-field>
      <sw-segmented class="vals" size="sm" ?block=${r} label=${o("values")} .value=${s} .options=${De.map(d=>({value:d,label:o(`g_${d}`)}))}
        @change=${d=>y(this,{values:d.detail.value})}></sw-segmented>
      <div class="menus">${this.layout==="wide"?h:this.rows.menu({icon:"pin",label:o("places"),value:l,items:this.placeItems(),pick:d=>y(this,{place:d==="all"?null:d,page:null})})}
      ${r?h:this.rows.menu({icon:"layers",label:o("groupBy"),value:t,items:["floor","type","board"].map(d=>({id:d,label:o(`by_${d}`)})),pick:d=>y(this,{by:d,page:null})})}
      ${r?h:this.rows.menu({icon:"filter",label:o("stateFilter"),value:a||"any",pick:d=>y(this,{only:d==="any"?null:d,page:null}),items:[{id:"any",label:o("anyState")},...["reporting","stale","paused"].map(d=>({id:d,label:ie[d],count:p(d)})),...["alert","never"].map(d=>({id:d,label:o(`st_${d}`),count:p(d)}))]})}
      ${r?h:i`<sw-segmented class="push" size="sm" labels="none" label=${o("look")} .value=${c?"tiles":"list"} .options=${[{value:"list",label:o("asList"),icon:i`<sw-icon name="list" size="16"></sw-icon>`},{value:"tiles",label:o("asTiles"),icon:i`<sw-icon name="grid" size="16"></sw-icon>`}]}
        @change=${d=>y(this,{dense:d.detail.value==="tiles"?"1":null,page:null})}></sw-segmented>`}</div>
      <span class="sr" role="status">${o("found",{n:e.length})}</span></div>`}placeItems(){return[{id:"all",label:o("allPlaces"),count:this.meters.length},...Le([...this.source]).map(e=>({id:`floor:${e.floor_id}`,label:e.name,count:e.count}))]}groups(e){const{by:s}=this.q;if(s==="type")return Re(e,a=>a.type,a=>e.find(n=>n.type===a)?.typeName??"",Ue(e));if(s==="board")return Re(e,a=>a.parent??(this.meters.some(n=>n.parent===a.id)?a.id:""),a=>a?this.meters.find(n=>n.id===a)?.name??"":o("notPlaced"),this.boards());const t=Le([...this.source]);return Re(e,a=>a.floor,a=>t.find(n=>n.floor_id===a)?.name??"",t.map(a=>a.floor_id))}boards(){const e=s=>this.meters.filter(t=>t.parent===s&&this.meters.some(a=>a.parent===t.id)).flatMap(t=>[t.id,...e(t.id)]);return e(null)}list(e){return this.layout==="phone"?this.phoneRows(e):this.q.dense?this.tiles(e):this.table(e)}pages(e){if(!this.box.h)return 1;if(this.layout==="phone")return this.phonePages(e).length;if(this.q.dense){const s=e.length+this.groups(e).length;return Math.ceil(s/this.grid(s).per)}return je(this.groups(e),this.per()).length}per(){return Math.max(4,Math.floor((this.box.h-this.headH-2)/this.rowH))}grid(e){return _s(e,this.box.w,this.box.h,this.layout==="mid"?74:82,45,62)}when(e){return fe(e,this.q.values==="power"?e.powerReadAt:e.detailReadAt)}get tight(){return this.box.w>0&&this.box.w<840}columns(){const{values:e}=this.q,s=this.layout==="wide",{tight:t}=this,a=r=>r.m,n=(r,p="",d="")=>({key:`${r}${p}`,label:d||`${o(`s_${r}`)}${K[r]?`, ${ss(r)}`:""}`,kind:"num",render:m=>D(_(a(m),r,p),r)}),c=(r,p,d,m,u)=>({key:r,label:p,kind:"num",render:w=>{const f=d(a(w));return f===null?i`<span style="color:var(--sw-text-3)" title=${L(_(a(w),u),u)}>–</span>`:i`<span style="direction:ltr;unicode-bidi:isolate;${Fe}${f===0?";color:var(--sw-text-3);font-weight:400":""}">${m(f)}</span>`}}),l=e==="power"?[n("power"),n("reactive_power"),n("apparent_power"),...t?[]:[{key:"spark",label:o("last24"),width:"7rem",render:r=>A(a(r))?Qe(we(this.lines,[a(r).id])):h}]]:e==="phases"?[...C.map(r=>n("voltage",r,`L${r} V`)),...C.map(r=>n("current",r,`L${r} A`))]:e==="energy"?[c("reading",`${o("counterNow")}, ${o("kwh")}`,r=>r.reading,_e,"energy_import"),c("today",`${o("today")}, ${o("kwh")}`,r=>r.today,_e,"energy_import"),c("month",`${o("month")}, ${o("kwh")}`,r=>r.month,_e,"energy_import")]:[{key:"pf",label:o("v_power_factor"),kind:"num",render:r=>this.pf(a(r))},...t?[]:[n("frequency")],c("sv",o("spreadV"),r=>He(r,"voltage"),r=>`${X(r,1)}%`,"voltage"),c("sa",o("spreadA"),r=>z(r,"power")?He(r,"current"):null,r=>`${X(r,0)}%`,"current")];return[{key:"name",label:o("meter"),card:"title",cellTitle:r=>[a(r).name,a(r).customer].filter(Boolean).join(", "),render:r=>i`<a href=${O(a(r).id)} style="display:block;max-inline-size:${s?"17rem":t?"10rem":e==="energy"?"10.5rem":"12rem"};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;text-decoration:none"><b style="font-weight:600">${a(r).name}</b>${a(r).customer?i`<span style="color:var(--sw-text-3);margin-inline-start:0.6em">${a(r).customer}</span>`:h}</a>`},...l,{key:"state",label:o("state"),kind:"status",render:r=>{const p=Pe(this.alerts.get(a(r).id)??[]),d=a(r).status;return i`<span style="display:inline-flex;align-items:center;gap:0.5em;white-space:nowrap"><span class="chip" data-tone=${Ls(es[d])}>${ie[d]}</span>${p?i`<span style="display:inline-flex;align-items:center;gap:0.3em;color:var(--sw-warning-text)"><sw-icon name="warning" size="14"></sw-icon>${t?i`<span style="max-inline-size:8rem;overflow:hidden;text-overflow:ellipsis" title=${p}>${p}</span>`:p}</span>`:h}${t&&(Y(a(r))||B(a(r)))?i`<span style="color:var(--sw-text-3)">${this.when(a(r))}</span>`:h}</span>`}},...t?[]:[{key:"read",label:o("readAt"),kind:"muted",render:r=>i`<span style="white-space:nowrap" title=${Y(a(r))||B(a(r))?L(_(a(r),"power"),"power"):h}>${this.when(a(r))}</span>`}]]}pf(e){const s=_(e,"power_factor");return s.value===null||z(e,"apparent_power")===0?s.value===null?D(s,"power_factor"):i`<span style="color:var(--sw-text-3)" title=${o("pfNoLoad")}>–</span>`:i`<span style="direction:ltr;${Fe}">${E("power_factor",s.value)}</span><span style="color:var(--sw-text-3);font-size:var(--sw-fs-xs);margin-inline-start:0.5em">${o(s.value<0?"cap":"ind")}</span>`}table(e){const s=je(this.groups(e),this.per()),a=(s[Math.min(this.page,s.length)-1]??[]).map(n=>n.kind==="head"?{id:`group:${n.id}`,m:e[0],head:{label:n.label,count:Ie(n)}}:{id:n.meter.id,m:n.meter});return i`<sw-table bare ?dense=${!this.tight} .columns=${this.columns()} .rows=${a} .groupHeading=${n=>{const c=n.head;return c?i`<bdi style="font-weight:600">${c.label}</bdi><bdi style="color:var(--sw-text-3);font-weight:400;margin-inline-start:0.6em">${c.count}</bdi>`:null}} @row-select=${n=>y(this,{meter:n.detail.id},!0)} data-mc-table ?data-tight=${this.tight}></sw-table>`}updated(){const e=this.renderRoot.querySelector("sw-table")?.shadowRoot;e&&this.renderRoot.querySelector("sw-table").updateComplete.then(()=>{const s=[...e.querySelectorAll("tbody tr")].map(n=>n.getBoundingClientRect().height),t=e.querySelector("thead")?.getBoundingClientRect().height??0,a=Math.max(...s);a>10&&Math.abs(a-this.rowH)>.6&&(this.rowH=a),t>10&&Math.abs(t-this.headH)>.6&&(this.headH=t)})}lead(e){const{values:s}=this.q;if(s==="energy")return e.status==="paused"?null:{text:M(e.today),unit:e.today===null?"":o("kwh"),v:e.today??0};if(e.status==="paused"||k(e,"power")===null)return null;if(s==="phases"){const t=Math.max(...C.map(a=>k(e,"current",a)??0));return{text:X(t,t>=100?0:1),unit:"A",v:t}}return s==="quality"?k(e,"apparent_power")?{text:E("power_factor",k(e,"power_factor")),unit:"",v:0}:{text:"–",unit:"",v:0}:{text:M(k(e,"power")),unit:"kW",v:k(e,"power")??0}}top(){const e=this.meters.filter(s=>s.role==="unit");return Math.max(...(e.length?e:this.meters).map(s=>this.lead(s)?.v??0),.001)}tiles(e){const s=this.groups(e).flatMap(l=>[{g:l,m:null},...l.meters.map(r=>({g:l,m:r}))]),t=this.grid(s.length),a=(Math.min(this.page,Math.ceil(s.length/t.per))-1)*t.per,n=this.top(),c=this.q.values!=="quality";return i`<div class="tiles" style="grid-template-columns:repeat(${Math.max(t.cols,Math.floor(this.box.w/180))},minmax(0,1fr));grid-template-rows:repeat(${t.rows},minmax(0,3.9rem))" data-mc-tiles>
      ${s.slice(a,a+t.per).map(({g:l,m:r})=>{if(!r)return i`<div class="tlabel"><span class="cut">${l.label}</span><small>${o("metersN",{n:l.meters.length})}</small></div>`;const p=this.st(r),d=this.lead(r),m=c&&d?4+40*Math.sqrt(Math.min(1,d.v/n)):4,u=`${r.name}${r.customer?`, ${r.customer}`:""}: ${ue(r,this.alerts.get(r.id)??[])}. ${A(r)?Y(r)||B(r)||!d?L(_(r,"power"),"power"):o("readAgo",{t:this.when(r)}):o("noLive")}`;return i`<a class="tile" href=${O(r.id)} data-s=${p} title=${u} style="--k:${m.toFixed(0)}%"><small class="cut">${r.name}</small><b class="num">${p==="silent"||p==="paused"?ie[r.status]:p==="never"?o("ph_never"):i`${d?.text??"–"}${d?.unit?i`<span class="u">${d.unit}</span>`:h}`}</b></a>`})}</div>`}phonePages(e){return je(this.groups(e),Math.max(3,Math.floor((this.box.h+1.25*Te())/(3*Te()))))}phoneRows(e){const s=this.phonePages(e),{values:t}=this.q;return i`<div class="rows" data-mc-rows>${(s[Math.min(this.page,s.length)-1]??[]).map(a=>{if(a.kind==="head")return i`<div class="rhead"><bdi>${a.label}</bdi><bdi class="mut">${Ie(a)}</bdi></div>`;const n=a.meter,c=this.st(n),l=this.lead(n),r=c==="silent"||c==="paused"?Ms(n):c==="never"?i`<span class="chip">${o("ph_never")}</span>`:t==="phases"?i`<span class="v three">${C.map(p=>D(_(n,"current",p),"current"))}<span class="u">A</span></span>`:i`<span class="v ${c==="alert"?"bad":c==="old"?"mut":""}"><span class="num">${l?.text??"–"}${l?.unit?i`<span class="u">${l.unit}</span>`:h}</span></span>`;return i`<a class="row" href=${O(n.id)}><span class="who"><b class="cut">${n.name}</b><small class="cut">${[c==="alert"?Pe(this.alerts.get(n.id)??[]):n.customer,this.when(n)].filter(Boolean).join(", ")}</small></span>${r}</a>`})}</div>`}foot(e){if(!e.length)return h;const s=this.pages(e),{dense:t,values:a}=this.q,n=t&&this.layout!=="phone"&&a!=="quality";return i`<div class="foot">${n?i`<span class="scale"><span>${o(`tl_${a}`)}</span><span class="num">0</span><i></i><span class="num">${M(this.top())}</span></span>`:i`<span>${e.length===this.meters.length?o("metersN",{n:e.length}):o("ofMeters",{n:e.length,all:this.meters.length})}${this.layout==="phone"?h:i`<span style="margin-inline-start:1.25em">${this.updatedAt()}</span>`}</span>`}
      ${s>1?i`<sw-pager .page=${Math.min(this.page,s)} .pages=${s} @page-change=${c=>this.page=c.detail.page}></sw-pager>`:h}</div>`}};S.styles=[ve,$e,J`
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
        ${ae}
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
        grid-template-columns: minmax(0, 2.1fr) minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1.15fr);
        ${ae}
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
        ${ae}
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
    `];H([x({attribute:!1})],S.prototype,"data",2);H([x({attribute:!1})],S.prototype,"lines",2);H([x({attribute:!1})],S.prototype,"params",2);H([x()],S.prototype,"layout",2);H([x({type:Boolean})],S.prototype,"canManage",2);H([N()],S.prototype,"page",2);H([N()],S.prototype,"rowH",2);H([N()],S.prototype,"headH",2);S=H([Q("mc-overview")],S);const We={hour:36e5,day:864e5,week:6048e5,month:2592e6},Hs=e=>({meterId:e.meter_id,slot:e.slot??"",points:e.t.map((s,t)=>{const[a,n,c]=[e.v[t]??null,e.lo?.[t]??null,e.hi?.[t]??null];return{t:s*1e3,v:a,...a!==null&&n!==null&&c!==null?{lo:n,hi:c}:{}}}),stats:e.min&&e.max&&e.mean!==null?{min:{t:e.min.t*1e3,v:e.min.v},max:{t:e.max.t*1e3,v:e.max.v},avg:e.mean}:null});function Es(e){const s=e.items.map(Hs);return{phase:s.some(t=>t.stats)?"ok":"none",error:"",from:e.start*1e3,to:e.end*1e3,band:e.step_seconds!==null,series:s}}class os{constructor(s){this.host=s,this.key="",this.ask=null,this.got=null,s.addController(this),this.poll=new ws(s),this.poll.every("history",6e4,()=>this.read(),{when:()=>!!this.ask&&this.got?.phase!=="off"})}hostConnected(){}for(s){const t=JSON.stringify(s);return t!==this.key&&(this.key=t,this.ask=s,this.got=null,s.meter_ids.length&&queueMicrotask(()=>void this.read())),this.got??{phase:s.meter_ids.length?"loading":"none",error:"",from:pe()-We[s.range],to:pe(),band:!1,series:[]}}async read(){const{ask:s,key:t}=this;if(!s)return;let a;try{a=Es(await ts().history(s))}catch(n){a=this.got?.phase==="ok"?this.got:{phase:Ps(n)?"off":"error",error:Ge(n),from:pe()-We[s.range],to:pe(),band:!1,series:[]}}t===this.key&&(this.got=a,this.host.requestUpdate())}}var Bs=Object.defineProperty,Ds=Object.getOwnPropertyDescriptor,ee=(e,s,t,a)=>{for(var n=a>1?void 0:a?Ds(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&Bs(s,t,n),n};const Ve=["power","voltage","current","power_factor"];let q=class extends oe{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.parts=["now","charts","use"],this.past=new os(this)}get range(){const e=this.params.get("range");return e&&Oe.includes(e)?e:"day"}get metric(){const e=this.params.get("metric");return e&&Ve.includes(e)?e:"power"}render(){const e=this.meter;if(!e)return h;const s=A(e),t=Ee(e),[a,n,c]=["now","charts","use"].map(l=>this.parts.includes(l));return i`${a?s?i`<div class="grid" ?data-two=${t.length<3}>${this.power(e)}${this.matrix(e,t)}${this.layout==="phone"||t.length<3?h:this.balance(e)}</div>`:this.none(e):h}
      ${n||c?i`<div class="lower" ?data-one=${!n||!c||a&&!s}>${n?s?this.history(e):a?h:this.none(e):h}${c?i`<slot name="use"></slot>`:h}</div>`:h}`}none(e){return i`<section class="empty">${e.status==="paused"?i`<sw-state-panel compact state="empty" icon="pause" heading=${ie.paused}></sw-state-panel>`:i`<sw-state-panel compact state="empty" icon="activity" heading=${o("noLive")} hint=${o("noLiveHint")}></sw-state-panel>`}</section>`}power(e){const s=_(e,"power"),t=k(e,"power"),a=k(e,"power_factor"),n=k(e,"apparent_power"),c=this.layout==="phone",l=ls(we(this.lines,[e.id]));return i`<section class="powerline"><h3>${o("loadNow")}</h3>
      <span class="num hero ${t===null||s.state==="old"?"none":""}">${t===null?"–":i`${E("power",t)}<span class="u">kW</span>`}</span>
      ${s.value===null?i`<span class="last">${t===null?L(s,"power"):o(s.state==="late"?"whyLate":"whyOld",{time:s.readAt?ne(s.readAt):""})}</span>${c?h:this.layout==="wide"&&n?this.triangle(e):h}`:i`${l&&l.v>0?i`<span class="last">${o("peakAt",{v:M(l.v),time:Je(l.t)})}</span>`:h}${c?h:n?this.layout==="wide"?this.triangle(e):h:s.value===0?i`<span class="last">${o("noLoad")}</span>`:h}`}
      <span class="pfl">${o("v_power_factor")} ${a===null||n===0?i`<span class="mut">–</span>`:i`<b class="num">${E("power_factor",a)}</b><span class="mut">${o(a<0?"capacitive":"inductive")}</span>`}${c&&s.value!==null?i`<span class="mut read">${o("readAgo",{t:as(e.powerReadAt)})}</span>`:h}</span></section>`}triangle(e){const s=k(e,"power")??0,t=k(e,"reactive_power")??0,a=k(e,"apparent_power")??1,n=160,c=s/a*n+14,l=Math.abs(t)/a*n,r=t>=0,p=r?l+24:24,d=r?24:24+l,m=l+48;return i`<svg class="tri" viewBox="0 0 240 ${m}" role="img" aria-label=${o("triSay",{p:E("power",s),q:E("reactive_power",t),s:E("apparent_power",a)})}>
      ${fs`<path d=${`M14 ${p}H${c}V${d}Z`}></path><line x1="14" y1=${p} x2=${c} y2=${d}></line><line x1=${c} y1=${p} x2=${c} y2=${d}></line><line class="p" x1="14" y1=${p} x2=${c} y2=${p}></line>
      <text x=${c+8} y=${(p+d)/2+4}>${M(t)} kvar</text>
      <text x=${c/2} y=${r?Math.max(14,d+(p-d)/2-12):d-l/2+24} text-anchor="middle">${M(a)} kVA</text>
      <text x=${c/2+7} y=${r?p+18:p-9} text-anchor="middle">${M(s)} kW</text>`}</svg>`}get limits(){return this.data?.limits??null}matrix(e,s){const{limits:t}=this,a=r=>r!==null&&t!==null&&(r<t.voltage_low||r>t.voltage_high),n=Os.filter(r=>e.values[`${r}:`]||s.some(p=>e.values[`${r}:${p}`])),c=(r,p)=>{const d=_(e,r,p),m=r==="power_factor"&&k(e,r,p)!==null&&k(e,"apparent_power",p)===0;return i`<span role="cell" class="${p?"":"sum"} ${r==="voltage"&&a(k(e,r,p))?"warn":""}">${m?i`<span class="mut" title=${o("pfNoLoad")}>–</span>`:D(d,r)}</span>`},l=o(s.length?"byPhase":"allNow");return i`<section class="mxs"><h3>${l}</h3>
      <div class="mx" role="table" aria-label=${l} data-mc-matrix style=${s.length<3?`grid-template-columns:minmax(0,1.25fr) repeat(${s.length+1},minmax(0,1fr));grid-template-rows:auto repeat(${n.length},minmax(2.1rem,3.4rem))`:h}>
        <div role="row"><span role="columnheader"></span>${s.map(r=>i`<span role="columnheader"><i class="key t${r}"></i>L${r}</span>`)}<span role="columnheader" class="sum">${o("whole")}</span></div>
        ${n.map(r=>i`<div role="row"><span role="rowheader">${this.layout==="phone"?o(`s_${r}`):me(r)}${K[r]?i`<span class="u">${ss(r)}</span>`:h}</span>
          ${s.map(p=>c(r,p))}${(r==="voltage"||r==="current")&&s.length===3?i`<span role="cell" class="sum nil">${this.sp(e,r)==="–"||r==="current"&&!z(e,"power")?"–":o("spreadShort",{v:this.sp(e,r)})}</span>`:c(r,"")}</div>`)}
      </div>
      <div class="whole">${["frequency","energy_import","energy_export"].filter(r=>e.values[`${r}:`]).map(r=>i`<div><small>${me(r)}</small><b>${D(_(e,r),r,!0)}</b></div>`)}</div></section>`}sp(e,s){const t=He(e,s);return t===null?"–":`${X(t,s==="voltage"?1:0)}%`}balance(e){const s=C.map(m=>k(e,"current",m)),t=Math.max(...s.map(m=>m??0),.001),a=s.every(m=>m!==null),n=a?s.reduce((m,u)=>m+u,0)/3:0,c=C.map(m=>k(e,"voltage",m)),l=this.limits,r=l?(l.voltage_high-l.voltage_low)/5:0,p=m=>l?Math.min(99,Math.max(1,(m-(l.voltage_low-r))/(l.voltage_high-l.voltage_low+2*r)*100)):0,{gap:d}=e;return i`<section><h3>${o("balance")}</h3>
      <div class="line">${o("curByPhase")}<span class="push"></span><b class="num">${a&&n?this.sp(e,"current"):"–"}</b>${re()}</div>
      <div class="bal">${C.map((m,u)=>i`<span class="phase"><i class="key t${m}"></i>L${m}</span><span class="bar t${m}"><i style="inline-size:${(s[u]??0)/t*100}%"></i>${n?i`<u style="inset-inline-start:${n/t*100}%"></u>`:h}</span>${D(_(e,"current",m),"current",!0)}`)}</div>
      ${l?i`<div class="line">${o("voltRange")}<span class="push"></span><span class="num mut">${l.voltage_low.toFixed(0)}–${l.voltage_high.toFixed(0)} V</span></div>
      <div class="rail" role="img" aria-label=${C.map((m,u)=>`L${m} ${c[u]??"–"} V`).join(", ")}><span class="track"></span>
        ${C.map((m,u)=>c[u]===null?h:i`<b class="t${m}" style="inset-inline-start:${p(c[u])}%"></b>`)}
        <small style="inset-inline-start:${p(l.voltage_low)}%">${l.voltage_low.toFixed(0)}</small><small style="inset-inline-start:50%">${l.voltage_nominal}</small><small style="inset-inline-start:${p(l.voltage_high)}%">${l.voltage_high.toFixed(0)}</small></div>`:h}
      ${d?i`<div class="line" title=${o("gapWhat")}>${o("gapUnder")}<span class="push"></span><b class="num">${M(d.gap)}<span class="u">kW</span></b>${re()}</div>`:h}</section>`}asked(e){const s=this.metric==="voltage"||this.metric==="current"?Ee(e):[];return this.past.for({meter_ids:[e.id],key:this.metric,slots:s,range:this.range})}history(e){const{metric:s,range:t,limits:a}=this,n=this.asked(e),c=n.series.map(g=>({l:{id:g.slot||"p",name:g.slot?`L${g.slot}`:me(s),tone:Number(g.slot)||1,points:g.points},s:g.stats})),l=c.map(g=>g.l),r=K[s],p=s==="power_factor"||s==="power"&&(c[0]?.s?.max.v??0)<10?2:1,d=g=>X(g,p),m=c.flatMap(g=>g.s?[g.s.min.v,g.s.max.v]:[]),u=a?[a.voltage_low,a.voltage_high]:[],w=s==="voltage"?u.filter((g,v)=>m.some($=>Math.abs($-g)<4||(v?$>g:$<g))).map(g=>({v:g,label:o("limit",{v:g.toFixed(0)})})):s==="power_factor"&&a?[{v:a.pf_min,label:o("limit",{v:String(a.pf_min)})}]:[],f=c.length===1?c[0]?.s:null;return i`<section class="hist"><div class="bar1"><h3>${ge.find(g=>g.id==="charts")?.label}</h3><span class="push"></span>
        <sw-segmented size="sm" label=${o("metric")} .value=${s} .options=${Ve.map(g=>({value:g,label:o(`m_${g}`)}))} @change=${g=>y(this,{metric:g.detail.value})}></sw-segmented>
        <sw-segmented size="sm" label=${o("range")} .value=${t} .options=${Oe.map(g=>({value:g,label:o(`r_${g}`)}))} @change=${g=>y(this,{range:g.detail.value})}></sw-segmented></div>
      ${n.phase!=="ok"?ns(n):i`<div class="stats">${f?i`<span>${o("min")} <b class="num">${d(f.min.v)}</b></span><span>${o("avg")} <b class="num">${d(f.avg)}</b></span><span>${o("max")} <b class="num">${d(f.max.v)}</b></span><span class="mut">${r}</span>`:c.map(({l:g,s:v})=>i`<span class="phase"><i class="key t${g.tone}"></i>${g.name} <span class="num">${v?`${d(v.min.v)}–${d(v.max.v)}`:"–"}</span></span>`)}${c.length>1?i`<span class="mut">${r}, ${o("minToMax")}</span>`:h}</div>
      <mc-chart ?band=${n.band&&l.length===1} ?marks=${l.length===1} ?zero=${s==="power"||s==="current"} label=${`${me(s)}, ${o(`r_${t}`)}`} .unit=${r} .digits=${p} .from=${n.from} .to=${n.to} .lines=${l} .refs=${w}></mc-chart>`}</section>`}};q.styles=[ve,$e,J`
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
        ${ae}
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
    `];ee([x({attribute:!1})],q.prototype,"meter",2);ee([x({attribute:!1})],q.prototype,"data",2);ee([x({attribute:!1})],q.prototype,"lines",2);ee([x({attribute:!1})],q.prototype,"params",2);ee([x()],q.prototype,"layout",2);ee([x({attribute:!1})],q.prototype,"parts",2);q=ee([Q("mc-meter-now")],q);function Be(e,s,t){const a=vs(e,[...s]),n=s.find(c=>c.id===t);return{items:n&&!a.includes(n)?[...a,n]:a,at:(n??a[0])?.id??""}}function Us(e){const{items:s,at:t}=Be("infra.electricity.control",Ke,e.get("view"));return{items:s.map(a=>({...a,href:`${gs}?view=${a.id}`})),at:t}}const Fs={wide:[{parts:["now","charts","use"],name:()=>o("view_live")},{parts:["readings","manage"],name:()=>o("view_care")}],mid:[{parts:["now"]},{parts:["charts","use"],name:()=>o("mid_charts")},{parts:["readings","manage"],name:()=>o("view_care")}],phone:ge.map(e=>({parts:[e.id]}))},Is=e=>Be("infra.electricity.meter",ge,e.get("part")).at;function Ws(e,s){const{items:t,at:a}=Be("infra.electricity.meter",ge,e.get("part")),n=[];for(const c of Fs[s]){const l=t.filter(d=>c.parts.includes(d.id)),r=l[0];if(!r)continue;const p=l.length>1&&l.length===c.parts.length&&c.name;n.push({...r,...l.length>1?{label:p?p():l.map(d=>d.label).join(", "),short:void 0}:{},parts:l.map(d=>d.id),attrs:{"data-part":r.id}})}return n.sort((c,l)=>t.findIndex(r=>r.id===c.id)-t.findIndex(r=>r.id===l.id)),{items:n,at:n.find(c=>c.parts.includes(a))??n[0]}}var Vs=Object.defineProperty,Gs=Object.getOwnPropertyDescriptor,se=(e,s,t,a)=>{for(var n=a>1?void 0:a?Gs(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&Vs(s,t,n),n};let T=class extends is{constructor(){super(...arguments),this.meter=null,this.data=null,this.lines=null,this.params=new URLSearchParams,this.layout="wide",this.back=null,this.rows=new be(this)}get meters(){return this.data?.meters??[]}get alerts(){return this.data?.alerts.get(this.meter?.id??"")??[]}render(){const e=this.detail;if(this.phase==="error")return i`<sw-state-panel state="error" heading=${this.texts().loadError} hint=${this.error} actionLabel=${this.texts().retry} @action=${()=>void this.load()}></sw-state-panel>`;if(!e||!this.meter)return i`<sw-state-panel state="loading"></sw-state-panel>`;const{layout:s}=this,{items:t,at:a}=Ws(this.params,s),n=a.parts.some(r=>r==="readings"||r==="manage"),c=this.rows.bar({section:"infra.electricity.meter",label:o("parts"),items:t,at:a.id,phone:s==="phone",pick:r=>y(this,{part:r===t[0]?.id?null:r})}),l=s==="wide"||s==="mid"&&this.rows.asMenu(t.length);return i`${this.top(e,this.meter,l?c:h)}${this.banner(this.meter)}${l?h:c}
      ${n?this.care(e,this.meter,a.parts):this.liveParts(e,this.meter,a.parts)}${this.renderDialogs()}`}top(e,s,t){const a=this.meters,n=a.findIndex(m=>m.id===s.id),c=m=>a[(n+m+a.length)%a.length],l=this.layout==="phone",r=Pe(this.alerts),p=Ye().bills,d=s.detailReadAt;return i`<div class="top">
      <sw-button variant="ghost" icon="chevronBack" iconOnly data-meter-back label=${o("backAll")} title=${o("backAll")} @click=${()=>this.back?window.location.hash=this.back:y(this,{meter:null,part:null,from:null},!0)}></sw-button>
      <div class="who"><h2><span class="cut" title=${e.name} data-meter-name>${e.name}</span><span class="chip ${es[e.status]}" data-meter-status=${e.status}>${ie[e.status]}</span>${e.main&&!l?i`<span class="chip c-acc nodot" data-meter-main>${o("of_main")}</span>`:h}${r&&!l?i`<span class="chip c-warn">${r}</span>`:h}</h2>
        <p>${s.customer?p&&s.customerId?i`<a class="link" href=${U.customer(s.customerId)} data-meter-customer title=${s.customer}><sw-icon name="user" size="14"></sw-icon><span class="cut">${s.customer}</span></a>`:i`<span class="cut" title=${s.customer}>${s.customer}</span>`:i`<span class="mut">${s.whose}</span>`}
          ${s.accounts.map(m=>i`<a class="link" href=${U.account(m.id)} data-meter-account=${m.id} title=${m.name}><sw-icon name="list" size="14"></sw-icon><span class="cut">${m.name}</span></a>`)}</p></div>
      <span class="push"></span>
      ${l?h:i`<span class="readat">${e.status==="paused"||!A(s)?h:Y(s)||B(s)?fe(s,d):o("readAgo",{t:fe(s,d)})}</span>`}
      ${t}
      <div class="nav"><sw-button variant="ghost" icon="chevronBack" iconOnly label=${o("prevMeter")} title=${c(-1)?.name??""} @click=${()=>y(this,{meter:c(-1)?.id??s.id})}></sw-button>
        <sw-button variant="ghost" icon="chevron" iconOnly label=${o("nextMeter")} title=${c(1)?.name??""} @click=${()=>y(this,{meter:c(1)?.id??s.id})}></sw-button></div>
    </div>`}banner(e){const s=this.alerts[0];if(!s)return Y(e)||B(e)?i`<div class="note late" role="status"><sw-icon name="clock" size="16"></sw-icon><span>${L(_(e,"power"),"power")}</span></div>`:h;const t=s.kind==="silent"?L(_(e,"power"),"power"):[he(s),rs(s)].filter(Boolean).join(", ");return i`<div class="note ${s.kind}" role="status"><sw-icon name=${s.kind==="never"?"info":"warning"} size="16"></sw-icon><span>${t}</span></div>`}liveParts(e,s,t){const a=i`<div class="card pane" slot="use" data-meter-use>${this.renderUse()}
      <div class="figs">${[["counterNow",e.reading_kwh],["today",e.today_kwh],["month",e.month_kwh]].map(([n,c])=>i`<span>${o(n)} <b class="num" data-fig=${n}>${_e(c)}</b></span>`)}<span class="mut">${o("kwh")}</span></div></div>`;return t.every(n=>n==="use")?a:i`<mc-meter-now class="live" layout=${this.layout} .parts=${t} .meter=${s} .data=${this.data} .lines=${this.lines} .params=${this.params}>${t.includes("use")?a:h}</mc-meter-now>`}care(e,s,t){const a=this.meters.find(l=>l.id===s.parent),n=i`<div class="card pane" data-meter-readings>${this.renderReadings()}</div>`,c=i`<div class="card pane" data-meter-manage><h3>${ge.find(l=>l.id==="manage")?.label}</h3>${this.renderFacts(e)}
        <dl class="kv">${a?i`<dt>${o("feeds")}</dt><dd><a href=${O(a.id)}>${a.name}</a></dd>`:h}
          ${s.model?i`<dt>${o("model")}</dt><dd><span class="num">${s.model}</span></dd>`:h}${s.address===null?h:i`<dt>${o("address")}</dt><dd><span class="num">${s.address}</span></dd>`}</dl>
        ${this.renderEpochs(e)}${this.renderManage(e)}</div>`;return i`<div class="care" data-meter-card=${e.id}>${t.map(l=>l==="readings"?n:c)}</div>`}};T.styles=[...is.styles,J`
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
    `];se([x({attribute:!1})],T.prototype,"meter",2);se([x({attribute:!1})],T.prototype,"data",2);se([x({attribute:!1})],T.prototype,"lines",2);se([x({attribute:!1})],T.prototype,"params",2);se([x()],T.prototype,"layout",2);se([x()],T.prototype,"back",2);T=se([Q("elec-meter-page")],T);var Ks=Object.defineProperty,Ys=Object.getOwnPropertyDescriptor,Ae=(e,s,t,a)=>{for(var n=a>1?void 0:a?Ys(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&Ks(s,t,n),n};const ke=4;function Xs(e){const s=Math.max(0,...e.map(t=>t.v??0));return e.map(t=>({t:t.t,v:t.v===null||!s?t.v:t.v/s*100}))}let le=class extends oe{constructor(){super(...arguments),this.rows=new be(this),this.history=new os(this),this.data=null,this.params=new URLSearchParams,this.layout="wide"}get meters(){return this.data?.meters??[]}get slots(){const e=this.params.get("ids");return(e===null?this.meters.filter(a=>a.role==="unit"&&z(a,"power")).sort((a,n)=>(z(n,"power")??0)-(z(a,"power")??0)).slice(0,2).map(a=>a.id):e.split(",")).slice(0,ke).map(a=>this.meters.some(n=>n.id===a)?a:"")}set(e){y(this,{ids:e.length?e.join(","):","})}add(e){const s=this.slots,t=s.indexOf("");t>=0?s[t]=e:s.length<ke&&s.push(e),this.set(s)}render(){const e=Oe.includes(this.params.get("range"))?this.params.get("range"):"day",s=this.params.get("metric")==="power_factor"?"power_factor":"power",t=s==="power"&&this.params.get("scale")==="pct",a=this.slots.map((d,m)=>({m:this.meters.find(u=>u.id===d),tone:m+1})).filter(d=>!!d.m),n=this.history.for({meter_ids:a.map(({m:d})=>d.id),key:s,slots:[],range:e}),c=a.map(({m:d,tone:m})=>{const u=n.series.find(w=>w.meterId===d.id);return{m:d,tone:m,pts:u?.points??[],s:u?.stats??null}}),l=c.map(({m:d,tone:m,pts:u})=>({id:d.id,name:d.name,tone:m,points:t?Xs(u):u})),r=this.layout==="phone",p=[...new Set(this.meters.map(d=>d.floor))].flatMap(d=>this.meters.filter(m=>m.floor===d&&A(m)&&!this.slots.includes(m.id)).map(m=>({id:m.id,label:m.name,group:m.floorName})));return i`<div class="pick">
        ${a.map(({m:d,tone:m})=>i`<span class="one"><i class="key t${m}"></i><a class="cut" style="color:inherit;text-decoration:none" href=${O(d.id)} title=${d.name}>${d.name}</a>
          <button type="button" aria-label=${o("takeOut",{name:d.name})} title=${o("takeOut",{name:d.name})} @click=${()=>this.set(this.slots.map(u=>u===d.id?"":u))}><sw-icon name="close" size="14"></sw-icon></button></span>`)}
        ${a.length<ke?this.rows.menu({icon:"plus",add:!0,label:o("addMeter"),value:"",items:p,pick:d=>this.add(d)}):h}
        <span class="push"></span>
        <sw-segmented size="sm" label=${o("metric")} .value=${t?"pct":s} .options=${[{value:"power",label:o("m_power")},{value:"pct",label:o("pctPeak")},{value:"power_factor",label:o("m_power_factor")}]}
          @change=${d=>y(this,d.detail.value==="pct"?{metric:null,scale:"pct"}:{metric:d.detail.value==="power"?null:d.detail.value,scale:null})}></sw-segmented>
        <sw-segmented size="sm" label=${o("range")} .value=${e} .options=${Oe.map(d=>({value:d,label:o(`r_${d}`)}))} @change=${d=>y(this,{range:d.detail.value})}></sw-segmented></div>
      ${a.length?i`<div class="box chart"><div class="head">${t?o("pctPeak"):me(s)}<span class="u">${t?"%":K[s]}</span>${t?re():h}</div>
          ${n.phase==="ok"?i`<mc-chart ?zero=${s==="power"} label=${o("compareSay")} .unit=${t?"%":K[s]} .digits=${t?0:s==="power"?1:2} .from=${n.from} .to=${n.to} .lines=${l}></mc-chart>`:ns(n)}</div>
        <div class="box">${this.table(c,s,r)}</div>`:i`<sw-state-panel state="empty" icon="activity" heading=${o("pickMeters")} hint=${o("pickHint",{n:ke})}></sw-state-panel>`}`}table(e,s,t){const a=l=>l===void 0?"–":s==="power"?M(l):X(l,2),n=(l,r)=>r===null?i`<span class="num mut" title=${L(_(l,"energy_import"),"energy_import")}>–</span>`:i`<span class="num ${r===0?"zero":""}">${M(r)}</span>`,c=t?["now","max","today"]:["now","min","avg","max","today","month"];return i`<div class="sum" role="table" aria-label=${o("compareSay")} style="--n:${c.length}">
      <div role="row"><span role="columnheader">${o("meter")}</span>${c.map(l=>i`<span role="columnheader">${o(l)}${l==="today"||l==="month"?i`<span class="u">${o("kwh")}</span>`:K[s]&&!t?i`<span class="u">${K[s]}</span>`:h}</span>`)}</div>
      ${e.map(({m:l,tone:r,s:p})=>i`<div role="row"><span role="rowheader"><i class="key t${r}"></i><span class="cut" title=${l.name}>${l.name}</span>${this.layout==="wide"?i`<span class="cut mut" style="font-weight:400">${l.customer??""}</span>`:h}</span>
        ${c.map(d=>i`<span role="cell">${d==="now"?s==="power"?z(l,"power")===null?D(_(l,"power"),"power"):i`<b class="num">${M(z(l,"power"))}</b>`:z(l,"power_factor")!==null&&z(l,"apparent_power")!==0?i`<b class="num">${E("power_factor",z(l,"power_factor"))}</b>`:i`<span class="mut">–</span>`:d==="today"?n(l,l.today):d==="month"?n(l,l.month):i`<span class="num">${a(d==="min"?p?.min.v:d==="max"?p?.max.v:p?.avg)}</span>`}</span>`)}</div>`)}
    </div>`}};le.styles=[ve,$e,J`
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
        ${ae}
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
    `];Ae([x({attribute:!1})],le.prototype,"data",2);Ae([x({attribute:!1})],le.prototype,"params",2);Ae([x()],le.prototype,"layout",2);le=Ae([Q("mc-compare")],le);function Zs(e,s,t,a){const n=f=>G(f,e),c=e.filter(f=>!f.parent&&n(f).length),l=e.find(f=>f.id===s&&n(f).length),r=l?t?l:e.find(f=>f.id===l.parent)??l:c[0];if(!r)return null;const p=n(r),d=p.filter(f=>n(f).length),m=p.filter(f=>!n(f).length),u=m.length>0&&p.length>a,w=l&&l!==r?l:t&&u?r:d[0]??r;return{roots:c,head:r,boards:d,leaves:m,grouped:u,open:w,kids:w===r&&d.length?m:n(w)}}var Js=Object.defineProperty,Qs=Object.getOwnPropertyDescriptor,F=(e,s,t,a)=>{for(var n=a>1?void 0:a?Qs(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&Js(s,t,n),n};let R=class extends oe{constructor(){super(...arguments),this.data=null,this.lines=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.busPage=0,this.box=new Me(this,".kids"),this.bus=new Me(this,".bus"),this.rows=new be(this)}willUpdate(e){e.has("params")&&(this.page=1,this.busPage=0)}get meters(){return this.data?.meters??[]}sayBoard(e,s){return`${e.name}: ${ue(e,this.alerts.get(e.id)??[])}${s?`. ${o(s===1?"badUnder1":"badUnderN",{n:s})}`:""}`}get alerts(){return this.data?.alerts??new Map}st(e){return Xe(e,this.alerts.get(e.id)??[])}weight(e,s){return e===null||e<=0?"0.12rem":`${(.14+.5*Math.sqrt(Math.min(1,e/s))).toFixed(2)}rem`}load(e){const s=k(e,"power");return e.status==="reporting"&&!A(e)?i`<b class="mut" title=${o("noLive")}>–</b>`:e.status!=="reporting"||s===null?i`<b style="font-size:var(--sw-fs-sm);color:${e.status==="paused"?"var(--sw-text-3)":"var(--sw-warning-text)"}" title=${L(_(e,"power"),"power")}>${e.status==="reporting"?o("noRead"):ie[e.status]}</b>`:i`<b class="num ${s===0?"zero":""}" style=${B(e)?"color:var(--sw-text-3);font-weight:400":h} title=${Y(e)||B(e)?L(_(e,"power"),"power"):h}>${s===0?"0":M(s)}<span class="u">kW</span></b>`}far(e){return e.pct!==null&&Math.abs(e.pct)>(this.data?.limits.gap_pct??1/0)}gapNode(e,s=!1){return i`<div class="node gap ${this.far(e)?"warn":""}" title=${o("gapWhat")}><span class="nm cut">${o("gap")}</span><b class="num">${M(e.gap)}<span class="u">kW</span></b>${s||e.pct===null?h:i`<small>${X(e.pct,1)}%</small>`}${re()}</div>`}readAt(e){return A(e)&&e.status!=="paused"?i`<small>${Y(e)||B(e)?fe(e,e.powerReadAt):o("readAgo",{t:as(e.powerReadAt)})}</small>`:h}render(){const e=Math.max(3,Math.min(12,Math.floor((this.bus.w||1e3)/(this.layout==="mid"?100:118))-1)),s=Zs(this.meters,this.params.get("board"),this.params.get("direct")==="1",e);if(!s)return this.unknown();if(this.layout==="phone")return this.phone(s);const{head:t,boards:a,leaves:n,grouped:c,open:l}=s,r=z(t,"power")??Math.max(...G(t,this.meters).map($=>k($,"power")??0),.001),p=t.gap,d=Math.max(1,e-(c?1:n.length)),m=Math.max(1,Math.ceil(a.length/d)),u=this.busPage||Math.floor(Math.max(0,a.indexOf(l))/d)+1,w=a.slice((u-1)*d,u*d),f=w.length+(c?1:n.length)+(p?1:0),g=l===t?w.length:w.indexOf(l),v=i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a><span class="drop" style="--w:${this.weight(r,r)}"></span></div>`;return a.length?i`${this.bar(s,u,m)}${v}
      <div class="bus"></div>
      <div class="feeds" style="--n:${f}">${w.map($=>{const P=z($,"power"),W=G($,this.meters),b=W.filter(te=>["alert","silent"].includes(this.st(te))).length;return i`<div class="feed"><span class="wire ${P?"":"off"}" style="--w:${this.weight(P,r)}"><small class="num">${Ne(P,r)}</small></span>
          <button class="node" type="button" aria-pressed=${$===l} data-s=${this.st($)} title=${this.sayBoard($,b)} @click=${()=>y(this,{board:$.id,direct:null})}><span class="nm cut">${$.name}</span>${this.load($)}<small class="cut">${b?i`<span class="bad">${o("badUnder",{n:b})}</span>`:o("metersN",{n:W.length})}</small></button></div>`})}${c?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>
          <button class="node" type="button" aria-pressed=${l===t} @click=${()=>y(this,{board:t.id,direct:"1"})}><span class="nm cut">${o("others")}</span><b class="num">${n.length}</b><small class="cut">${o("noBoard")}</small></button></div>`:n.map($=>i`<div class="feed"><span class="wire ${z($,"power")?"":"off"}" style="--w:${this.weight(z($,"power"),r)}"><small class="num">${Ne(z($,"power"),r)}</small></span>
          <a class="node" href=${O($.id)} data-s=${this.st($)} title=${`${$.name}, ${$.whose}`}><span class="nm cut">${$.name}</span>${this.load($)}<small class="cut">${$.whose}</small></a></div>`)}${p?i`<div class="feed"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(p)}</div>`:h}</div>
      <div class="link" style="--n:${f}">${g>=0?i`<i style="grid-column:${g+1};--w:${l===t?"0.12rem":this.weight(z(l,"power"),r)}"></i>`:h}</div>
      ${this.panel(l,s.kids,l!==t)}${this.source()}`:i`${this.bar(s,1,1)}${v}<span class="bus" style="block-size:0"></span>${this.panel(l,s.kids,!0)}${this.source()}`}unknown(){return i`<sw-state-panel state="empty" icon="route" data-no-tree heading=${o("noTree")} hint=${o(this.canManage?"noTreeHint":"noTreeAsk")} actionLabel=${this.canManage?o("setTree"):""}
      @action=${()=>window.location.hash=U.settings("meter-tree")}></sw-state-panel>`}bar({roots:e,head:s},t,a){const n=this.meters.find(l=>l.id===s.parent),c=l=>{const r=this.meters.find(p=>p.id===l.parent);return r?c(r):l};return e.length<2&&!n&&a<2?h:i`<div class="bar">${e.length>1?this.rows.menu({icon:"route",label:o("mains"),value:c(s).id,items:e.map(l=>({id:l.id,label:l.name})),pick:l=>y(this,{board:l,direct:null})}):h}
      ${n?i`<button class="linkbtn" type="button" @click=${()=>y(this,{board:s.id,direct:null})}><sw-icon name="chevronBack" size="14"></sw-icon>${n.name}</button>`:h}
      ${a>1?i`<sw-pager class="push" .page=${t} .pages=${a} @page-change=${l=>this.busPage=l.detail.page}></sw-pager>`:h}</div>`}source(){const e=this.data?.tree.not_placed??0;return i`<p class="src" data-tree-source><sw-icon name="info" size="14"></sw-icon>${o("treeFrom")}${e?i`<span>${e===1?o("leftOne"):o("leftN",{n:e})}</span>`:h}
      ${this.canManage?i`<a class="linkbtn" href=${U.settings("meter-tree")}>${o("changeTree")}</a>`:h}</p>`}panel(e,s,t){const a=t?e.gap:null,n=s.length+(a?1:0),c=this.layout==="mid"?104:118,l=Math.max(1,Math.min(Math.ceil(n/Math.max(1,Math.floor(this.box.w/c))),Math.max(1,Math.floor(this.box.h/74)))),r=Math.max(1,Math.floor(this.box.w/c)),p={cols:Math.min(r,Math.ceil(n/l)),per:Math.min(n,r*l)},d=Math.min(256,Math.floor(this.box.h/l)),m=d>=112,u=d>=216,w=Math.max(...s.map($=>k($,"power")??0),.001),f=Math.ceil(n/p.per),g=(Math.min(this.page,f)-1)*p.per,v=[...s.map($=>({k:$,gap:null})),...a?[{k:null,gap:a}]:[]].slice(g,g+p.per);return i`<div class="panel" data-mc-panel><div class="phead"><h2>${e.name}</h2>
        ${a?i`<span>${o("onBoard")} <b class="num">${M(a.own)}</b> kW</span><span>${o("sumUnder")} <b class="num">${M(a.sum)}</b> kW</span>${a.missing?i`<span class="bad">${Ze(a.missing)}</span>`:h}`:i`<span class=${e.status==="reporting"?"":"bad"}>${t?ue(e,this.alerts.get(e.id)??[]):o("metersN",{n:s.length})}</span>`}
        <a class="linkbtn push" href=${O(e.id)}>${o("toMeter")}<sw-icon name="chevron" size="14"></sw-icon></a>
        ${f>1?i`<sw-pager .page=${Math.min(this.page,f)} .pages=${f} @page-change=${$=>this.page=$.detail.page}></sw-pager>`:h}</div>
      <div class="kids">${this.box.h?i`<div class="cells" style="grid-template-columns:repeat(${p.cols},minmax(0,1fr));grid-auto-rows:${d}px">
        ${v.map(({k:$,gap:P})=>$?i`<div class="kid"><span class="wire ${k($,"power")?"":"off"}" style="--w:${this.weight(k($,"power"),w)}"></span>
            ${this.kid($,m,u)}</div>`:P?i`<div class="kid"><span class="wire off" style="--w:0.12rem"></span>${this.gapNode(P,!0)}</div>`:h)}</div>`:h}</div></div>`}kid(e,s,t){const a=G(e,this.meters).length,n=[e.name,e.customer,ue(e,this.alerts.get(e.id)??[]),fe(e,e.powerReadAt)].filter(Boolean).join(", "),c=a?o("metersN",{n:a}):this.st(e)==="never"?o("al_never"):e.customer??" ",l=Ee(e),r=i`<span class="nm cut">${e.name}</span>${this.load(e)}${s?i`<small class="cut">${c}</small>${A(e)?i`<span class="sp">${Qe(we(this.lines,[e.id]),84,t?40:24)}</span>`:h}`:h}${t&&l.length?i`<span class="amps num">${l.map(p=>i`<span><i class="key t${p}"></i>L${p}</span><span>${D(_(e,"current",p),"current",!0)}</span>`)}</span>`:h}`;return a?i`<button class="node" type="button" data-s=${this.st(e)} title=${n} @click=${()=>y(this,{board:e.id,direct:null},!0)}>${r}</button>`:i`<a class="node" href=${O(e.id)} data-s=${this.st(e)} title=${n}>${r}</a>`}phone({roots:e}){const t=this.meters.find(w=>w.id===this.params.get("board")&&G(w,this.meters).length)??e[0],a=G(t,this.meters),n=this.meters.find(w=>w.id===t.parent)??(t===e[0]?void 0:e[0]),c=z(t,"power"),l=t.gap,r=Math.max(...a.map(w=>k(w,"power")??0),.001),p=[...a.map(w=>({k:w})),...l?[{k:null}]:[]],d=Math.max(3,Math.floor((this.box.h||420)/(3.6*Te()))),m=Math.ceil(p.length/d),u=Math.min(this.page,m);return i`<div class="main"><a class="node" href=${O(t.id)} data-s=${this.st(t)}><span class="nm">${t.name}</span>${this.load(t)}${this.readAt(t)}</a></div>
      <div class="kids tree">${p.slice((u-1)*d,u*d).map(({k:w})=>{if(!w)return l?i`<div class="branch"><i class="off" style="--w:0.12rem"></i><div class="node gap ${this.far(l)?"warn":""}"><span class="nm">${o("gap")}</span>${re()}<b class="num">${M(l.gap)}<span class="u">kW</span></b></div></div>`:h;const f=this.st(w),g=k(w,"power"),v=G(w,this.meters).length,$=v?`${Ne(g,c)}, ${o("metersN",{n:v})}`:f==="never"?o("al_never"):w.whose,P=i`<span class="nm"><span class="cut">${w.name}</span><small class="cut">${$}</small></span>${f==="alert"?i`<sw-icon name="warning" size="15" style="color:var(--sw-warning-text)" title=${Pe(this.alerts.get(w.id)??[])}></sw-icon>`:h}${this.load(w)}`;return i`<div class="branch"><i class=${k(w,"power")?"":"off"} style="--w:${this.weight(k(w,"power"),r)}"></i>${v?i`<button class="node" type="button" data-s=${f} @click=${()=>y(this,{board:w.id,direct:null},!0)}>${P}</button>`:i`<a class="node" href=${O(w.id)} data-s=${f}>${P}</a>`}</div>`})}</div>
      ${this.source()}
      <div class="foot">${n?i`<button class="linkbtn" type="button" @click=${()=>y(this,{board:n===e[0]?null:n.id},!0)}><sw-icon name="chevronBack" size="14"></sw-icon>${n===e[0]?o("allBoards"):n.name}</button>`:e.length>1?this.rows.menu({icon:"route",label:o("mains"),value:t.id,items:e.map(w=>({id:w.id,label:w.name})),pick:w=>y(this,{board:w})}):i`<span></span>`}
        ${m>1?i`<sw-pager .page=${u} .pages=${m} @page-change=${w=>this.page=w.detail.page}></sw-pager>`:h}</div>`}};R.styles=[ve,$e,J`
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
    `];F([x({attribute:!1})],R.prototype,"data",2);F([x({attribute:!1})],R.prototype,"lines",2);F([x({type:Boolean})],R.prototype,"canManage",2);F([x({attribute:!1})],R.prototype,"params",2);F([x()],R.prototype,"layout",2);F([N()],R.prototype,"page",2);F([N()],R.prototype,"busPage",2);R=F([Q("mc-diagram")],R);var et=Object.defineProperty,st=Object.getOwnPropertyDescriptor,I=(e,s,t,a)=>{for(var n=a>1?void 0:a?st(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&et(s,t,n),n};let j=class extends oe{constructor(){super(...arguments),this.data=null,this.canManage=!1,this.params=new URLSearchParams,this.layout="wide",this.page=1,this.past=null,this.failed="",this.box=new Me(this,".list")}willUpdate(e){e.has("params")&&(this.page=1,this.ended&&(!this.past||this.past.kind!==this.kind)&&(this.past=null,this.readPast(this.kind)))}get ended(){return this.params.get("ended")==="1"}get kind(){const e=this.params.get("kind");return e&&de.includes(e)?e:null}async readPast(e,s=null){this.failed="";try{const t=await ts().alerts({state:"ended",kind:e,limit:100,before:s});if(e!==this.kind)return;const a=new Map((this.data?.meters??[]).map(c=>[c.id,c])),n=t.items.flatMap(c=>a.has(c.meter_id)?[Rs(a.get(c.meter_id),c)]:[]);this.past={kind:e,items:s?[...this.past?.items??[],...n]:n,next:t.next_before}}catch(t){this.failed=Ge(t)}}render(){const{data:e,kind:s,ended:t}=this;if(!e)return h;const a=[...e.alerts.values()].flat().sort((v,$)=>de.indexOf(v.kind)-de.indexOf($.kind)||($.since??0)-(v.since??0)),n=a.filter(v=>v.kind!=="never"),c=t?this.past?.items??[]:s?a.filter(v=>v.kind===s):n,l=this.layout==="phone",r=Math.max(3,Math.floor(this.box.h/(l?64:56))),p=Math.ceil(c.length/r),d=Math.min(this.page,Math.max(1,p)),m=e.limits,u=v=>o(`lim_${v}`,{lo:Math.round(m.voltage_low),hi:Math.round(m.voltage_high),pct:m.spread_pct,a:m.spread_min_a,pf:m.pf_min,gap:m.gap_pct,n:m.silent_after_minutes}),w=(v,$,P,W)=>i`<button class="kind" type="button" aria-pressed=${s===v} ?disabled=${!$&&!t} @click=${()=>y(this,{kind:v})}>
      <span class="ic ${v??"all"}"><sw-icon name=${v?Ce[v]:"list"} size="17"></sw-icon></span><b class="cut" title=${P}>${P}</b><small class="cut" title=${W}>${W}</small>${t?h:i`<span class="n num">${$}</span>`}</button>`,f=t&&this.failed?i`<sw-state-panel state="error" heading=${o("historyFailed")} hint=${this.failed} @action=${()=>void this.readPast(s)}></sw-state-panel>`:t&&!this.past?i`<sw-state-panel state="loading"></sw-state-panel>`:c.length?this.box.h?c.slice((d-1)*r,d*r).map(v=>this.row(v)):h:i`<sw-state-panel state="empty" icon="check" heading=${o(t?"noPast":"noAlerts")}></sw-state-panel>`,g=t&&d>=p?this.past?.next??null:null;return i`<div class="kinds" role="group" aria-label=${o("alerts")}>${l?h:w(null,n.length,o("allFaults"),o("lim_all"))}
        ${de.map(v=>w(v,a.filter($=>$.kind===v).length,l?o(`ph_${v}`):qe(v),u(v)))}
        ${this.canManage&&!l?i`<a class="set" href=${U.settings("meter-alerts")}><sw-icon name="edit" size="15"></sw-icon>${o("changeLimits")}</a>`:h}</div>
      <div class="main"><div class="bar"><sw-segmented size="sm" ?block=${l} label=${o("alerts")} .value=${t?"ended":"open"} .options=${[{value:"open",label:o("openNow")},{value:"ended",label:o("endedOnes")}]}
          @change=${v=>y(this,{ended:v.detail.value==="ended"?"1":null})}></sw-segmented></div>
        <div class="list" data-mc-alerts>${f}</div>
        ${!t&&(s==="never"||s==="gap")||p>1||g?i`<div class="foot"><span>${t?"":s==="never"?o("neverHint"):s==="gap"?o("treeFrom"):""}</span>
          ${g?i`<button class="linkbtn" type="button" @click=${()=>void this.readPast(s,g)}>${o("older")}</button>`:h}
          ${p>1?i`<sw-pager .page=${d} .pages=${p} @page-change=${v=>this.page=v.detail.page}></sw-pager>`:h}</div>`:h}</div>`}row(e){const s=e.meter,t=this.data?.meters.find(l=>l.id===s.parent)?.name??"",a=i`<span class="ic ${e.kind}"><sw-icon name=${Ce[e.kind]} size="17"></sw-icon></span>`,n=e.since===null?o("sinceStart"):e.until===null?o("since",{t:ne(e.since)}):`${ne(e.since)}, ${As(e.until-e.since)}`,c=i`<sw-icon name="chevron" size="16" style="color:var(--sw-text-3)"></sw-icon>`;return this.layout==="phone"?i`<a class="row" href=${O(s.id)}>${a}<span class="two"><b class="cut">${s.name}</b><small class="cut" title=${he(e)}>${he(e)}</small></span><span class="since">${e.since===null?"":ne(e.since)}</span></a>`:i`<a class="row" href=${O(s.id)}>${a}
      <span class="two"><b class="cut" title=${s.name}>${s.name}</b><small class="cut">${s.whose}</small></span>
      <span class="two"><b class="cut" title=${he(e)}>${he(e)}</b><small class="cut">${[n,e.kind==="never"||e.until!==null?"":rs(e)].filter(Boolean).join(", ")}</small></span>
      ${this.layout==="mid"?h:i`<span class="two"><span class="cut">${s.floorName}</span><small class="cut">${t}</small></span>`}${c}</a>`}};j.styles=[ve,$e,J`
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
        ${ae}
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
    `];I([x({attribute:!1})],j.prototype,"data",2);I([x({type:Boolean})],j.prototype,"canManage",2);I([x({attribute:!1})],j.prototype,"params",2);I([x()],j.prototype,"layout",2);I([N()],j.prototype,"page",2);I([N()],j.prototype,"past",2);I([N()],j.prototype,"failed",2);j=I([Q("mc-alerts")],j);var tt=Object.defineProperty,at=Object.getOwnPropertyDescriptor,xe=(e,s,t,a)=>{for(var n=a>1?void 0:a?at(s,t):s,c=e.length-1,l;c>=0;c--)(l=e[c])&&(n=(a?l(s,t,n):l(n))||n);return a&&n&&tt(s,t,n),n};const ze="/infra/electricity/control";let Z=class extends oe{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.layout="wide",this.access=Ye(),this.rows=new be(this),this.control=new js(this,!0),this.onGo=e=>{const s=new URLSearchParams(this.params);for(const[t,a]of Object.entries(e.detail.patch))a===null||a===""?s.delete(t):s.set(t,a);e.detail.push?ce(ze,Object.fromEntries(s)):($s(ze,s),this.params=s)},this.onRemoved=e=>{e.composedPath()[0]===e.currentTarget&&ce(ze)}}connectedCallback(){super.connectedCallback(),this.stop=bs(e=>this.access=e),this.addEventListener("mc-go",this.onGo),this.ro=new ResizeObserver(([e])=>{const s=e?.contentRect.width??0,t=s<600?"phone":s<1080?"mid":"wide";this.dataset.layout=t,this.layout=t}),this.ro.observe(this)}disconnectedCallback(){this.stop?.(),this.removeEventListener("mc-go",this.onGo),this.ro?.disconnect(),super.disconnectedCallback()}back(){const[e,s=""]=(this.params.get("from")??"").split(":");return e==="meters"?"#/infra/electricity/meters":s&&e==="account"?U.account(s):s&&e==="customer"?U.customer(s):null}updated(){this.toggleAttribute("data-mc-ready",!!V.data)}render(){const{params:e,layout:s}=this,{data:t,lines:a,phase:n,error:c}=V;if(n==="off")return i`<sw-state-panel state="empty" icon="bolt" data-mc-off heading=${o("off")} hint=${o("offHint")} actionLabel=${o("toMeters")} @action=${()=>ce("/infra/electricity/meters")}></sw-state-panel>`;if(!t)return n==="error"?i`<sw-state-panel state="error" heading=${o("failed")} hint=${c} @action=${()=>void V.again()}></sw-state-panel>`:i`<sw-state-panel state="loading"></sw-state-panel>`;if(!t.list.length&&!V.building)return i`<sw-state-panel state="empty" icon="bolt" data-mc-empty heading=${o("noMeters")} hint=${o(this.access.manage?"noMetersHint":"noMetersAsk")} actionLabel=${o("toMeters")} @action=${()=>ce("/infra/electricity/meters")}></sw-state-panel>`;const l=n==="error"||t.reason==="disconnected"?i`<p class="old" role="status"><sw-icon name="clock" size="15"></sw-icon>${o(n==="error"?"stoodStill":"cutOff",{t:ne(t.at)})}</p>`:h,r=e.get("meter");if(r){const f=t.meters.find(v=>v.id===r)??null,g=["readings","manage"].includes(Is(e));return i`<div class="in" ?data-doc=${g}>${l}${f?i`<elec-meter-page class="view" layout=${s} .meterId=${f.id} ?canManage=${this.access.manage} .meter=${f} .data=${t} .lines=${a} .params=${e} .back=${this.back()}
            @close=${this.onRemoved}></elec-meter-page>`:i`<sw-state-panel state="empty" icon="bolt" heading=${o("gone")} actionLabel=${Ke[0]?.label??""} @action=${()=>ce(ze)}></sw-state-panel>`}</div>`}const{items:p,at:d}=Us(e),m=[...t.alerts.values()].flat().filter(f=>f.kind!=="never").length,u=s==="phone",w=(t.buildings?.buildings.length??0)>1?i`<sw-building-filter .filter=${t.buildings} value=${V.building} @building-change=${f=>V.choose(f.detail.value)}></sw-building-filter>`:h;return i`<div class="in">${l}${this.rows.bar({section:"infra.electricity.control",label:o("views"),at:d,phone:u,items:p.map(f=>f.id==="alerts"&&m&&(!u||this.rows.asMenu(p.length))?{...f,count:m}:f)})}${w}
      <div class="view">${this.view(d,t)}</div></div>`}view(e,s){const{params:t,layout:a}=this,{lines:n}=V,{manage:c}=this.access;return e==="diagram"?i`<mc-diagram layout=${a} .data=${s} .lines=${n} .params=${t} ?canManage=${c}></mc-diagram>`:e==="compare"?i`<mc-compare layout=${a} .data=${s} .params=${t}></mc-compare>`:e==="alerts"?i`<mc-alerts layout=${a} .data=${s} .params=${t} ?canManage=${c}></mc-alerts>`:i`<mc-overview layout=${a} .data=${s} .lines=${n} .params=${t} ?canManage=${c}></mc-overview>`}};Z.styles=J`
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
  `;xe([x({attribute:!1})],Z.prototype,"segments",2);xe([x({attribute:!1})],Z.prototype,"params",2);xe([N()],Z.prototype,"layout",2);xe([N()],Z.prototype,"access",2);Z=xe([Q("elec-control-page")],Z);export{Z as ElecControlPage};
