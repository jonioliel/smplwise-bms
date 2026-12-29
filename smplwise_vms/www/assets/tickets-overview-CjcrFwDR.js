import{O as oe,bm as F,a as de,K as le,d2 as ce,iV as pe,A as m,b as r,fk as me,c as z,iW as he,at as R,dN as ue,g as E,aw as x,bD as ve,av as O,fo as I,u as ge,dg as fe,n as we,E as be,o as b,q as $e}from"./index-DXmHMiqE.js";import{a as ye}from"./automations-glass-D4fpYX7k.js";import{a as xe,m as ke}from"./media-page-L1K25q0t.js";import{a as ze}from"./glass-bg1eH44g.js";import{b as Se}from"./bubble-chrome-Dg-wwMk6.js";import{t as B}from"./tickets-CK2dZ-DJ.js";import{b as _,L as qe}from"./tickets-board-DGP7TIhH.js";import{t as _e}from"./tickets-s4-BECj8OEB.js";import{ticketCostsApi as Oe}from"./tickets-costs-VxiPuuyC.js";import{b as De,f as S,w as Pe}from"./board-model-CZoCJNsI.js";import{r as q}from"./rfq-model-Bcv3IUyQ.js";import{r as Ce,l as Te,N as Me}from"./model-bYI2SsPx.js";import{t as K}from"./text-5mkgYB3J.js";import{t as $}from"./icons-BbyYNKgL.js";import{f as H}from"./cost-model-5QYDyicj.js";import{r as W,a as V,H as j,i as Re,s as Ae}from"./handler-load-BXHEF_X6.js";import{o as t}from"./overview-text-DGcJNqsQ.js";import{f as Le,o as Ne,a as Fe,p as Ee,l as Ie,b as Be,d as Q,c as D,r as Ke,e as He,g as We,F as U,k as Ve,s as je,h as Qe,S as A,M as L,i as Ue,j as Ge,m as Ye,O as P,n as Je,q as Xe,t as Ze,u as G,v as Y,w as J,A as C,x as N,y as ea,z as aa,B as ta,C as sa,D as na,E as X,G as ia}from"./overview-model-DSRKAQkZ.js";import{t as ra}from"./chip-selected-CxXI89eD.js";import{L as oa}from"./long-lists-C2ypCX03.js";import{s as da}from"./late-answer-By1nD8n-.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-Bu_1cLuL.js";import"./tickets-costs-mock-5FXzlgSA.js";import"./bytes-YNH61tyU.js";import"./pad-CImDeuHV.js";const la=["today","7d","30d"],ca={summary:e=>{const a=new URLSearchParams;e.department_id&&a.set("department_id",e.department_id),e.period&&a.set("period",e.period);const s=a.toString();return F(`tickets/dashboard${s?`?${s}`:""}`)},payments:e=>F(`tickets/dashboard/payments${e.department_id?`?${new URLSearchParams({department_id:e.department_id}).toString()}`:""}`)},pa=864e5,Z=e=>String(e).padStart(2,"0"),T=e=>`${e.getFullYear()}-${Z(e.getMonth()+1)}-${Z(e.getDate())}`,ma={async summary(e){const a=e.period??"7d",s=a==="today"?1:a==="30d"?30:7,i=new Date,n=await _().board({department_id:e.department_id,state:"closed"}),d=await _().board({department_id:e.department_id}),o=new Date(i.getFullYear(),i.getMonth(),i.getDate()-(s-1)).getTime(),p=new Map;for(const g of n.items){if(!g.assignee||!g.closed_at||Date.parse(g.closed_at)<o)continue;const y=p.get(g.assignee_key)??{key:g.assignee_key,kind:g.assignee.kind==="contact"?"contact":"user",name:g.assignee.name,done:0,closed:0,returned:0,median_seconds:null};y.done+=1,y.closed+=1,p.set(g.assignee_key,y)}const l=[...p.values()].sort((g,y)=>y.done-g.done||g.name.localeCompare(y.name)),c=new Date(i.getFullYear(),i.getMonth(),i.getDate()-13),h=Array.from({length:14},(g,y)=>({date:T(new Date(c.getTime()+y*pa+12*36e5)),opened:0,closed:0})),u=new Map(h.map(g=>[g.date,g]));for(const g of[...d.items,...n.items]){const y=u.get(T(new Date(g.created_at)));y&&(y.opened+=1);const k=g.closed_at?u.get(T(new Date(g.closed_at))):void 0;k&&(k.closed+=1)}const f=g=>l.reduce((y,k)=>y+k[g],0);return{period:a,days:s,since:new Date(o).toISOString(),now:i.toISOString(),department_id:e.department_id??null,throughput:{rows:l,total:{done:f("done"),closed:f("closed"),returned:f("returned"),median_seconds:null}},daily:{days:h,net:h.reduce((g,y)=>g+y.opened-y.closed,0),since:c.toISOString()},approvals:{quotes:{count:0,items:[]},claims:{count:0,items:[]},second:{count:0,items:[]}},rfqs:{count:0,decide:0,questions:0,items:[]},departments:null,all_departments:!1,truncated:!1}},async payments(e){return{schedule_on:!1,today:T(new Date),department_id:e.department_id??null,overdue:{count:0,items:[]},upcoming:{count:0,tomorrow:0,items:[]},claims:{count:0,items:[]}}}};function ee(){return oe()?ca:ma}var ha=Object.defineProperty,ua=Object.getOwnPropertyDescriptor,w=(e,a,s,i)=>{for(var n=i>1?void 0:i?ua(a,s):a,d=e.length-1,o;d>=0;d--)(o=e[d])&&(n=(i?o(a,s,n):o(n))||n);return i&&n&&ha(a,s,n),n};const va=6e4,ga=6e5,fa=12,wa=/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/,ba="sw.tickets.overview.kpis.",ae=e=>{try{return globalThis.localStorage.getItem(e)}catch{return null}},te=(e,a)=>{try{globalThis.localStorage.setItem(e,a)}catch{}};let v=class extends de{constructor(){super(...arguments),this.bubbleSkin=new le(this),this.route=null,this.screen="loading",this.module=null,this.meta=null,this.data=null,this.dept="",this.rfqs=null,this.rfqFailed=!1,this.details=new Map,this.vendorIds=new Set,this.handled=null,this.approval=null,this.reason="",this.folded=Le(ae(U),window.matchMedia("(max-width: 767px)").matches),this.allOverdue=!1,this.offline=!1,this.lastOk=null,this.now=new Date,this.phone=window.matchMedia("(max-width: 767px)").matches,this.yesterday=null,this.summary=null,this.summaryFailed=!1,this.period=null,this.expanded=new Set,this.payments=null,this.paymentsFailed=!1,this.paged=v.pagedMq.matches,this.lists=new oa(this,()=>this.pageIdx=0),this.pageIdx=0,this.pageOfKey=new Map,this.pageCount=0,this.onPaged=()=>{this.paged=v.pagedMq.matches,this.pageIdx=0},this.seq=0,this.sumSeq=0,this.slowAt=0,this.slowKey="",this.phoneMq=window.matchMedia("(max-width: 767px)"),this.onPhone=()=>this.phone=this.phoneMq.matches,this.offNames=null,this.offMe=null,this.pushAt=0,this.live=new qe(()=>{this.now=new Date,this.screen==="ready"&&this.load(!0)},va),this.onOnline=()=>{this.screen==="ready"&&this.load(!0)},this.onTrack=e=>{const a=e.currentTarget,s=Math.round(Math.abs(a.scrollLeft)/Math.max(1,a.clientWidth));s!==this.pageIdx&&s<this.pageCount&&(this.pageIdx=s)},this.onPagerKey=e=>{const a=getComputedStyle(this).direction==="rtl",s=e.key==="ArrowLeft"?a?1:-1:e.key==="ArrowRight"?a?-1:1:0;let i=-1;s?i=this.pageIdx+s:e.key==="Home"?i=0:e.key==="End"&&(i=this.pageCount-1),!(i<0||i>=this.pageCount)&&(e.preventDefault(),this.goPage(i,!1),this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-page-dot="${i}"]`)?.focus()))},this.retryPayments=()=>{this.paymentsFailed=!1,this.loadPayments()},this.retrySummary=()=>{this.summaryFailed=!1,this.loadSummary(!1)},this.retrySlow=()=>{this.slowAt=0,this.loadSlow()}}connectedCallback(){super.connectedCallback(),ze(this),this.phoneMq.addEventListener("change",this.onPhone),v.pagedMq.addEventListener("change",this.onPaged),this.offNames=ce(()=>this.requestUpdate()),this.offMe=pe(e=>{if(e.type!=="notification"||this.screen!=="ready")return;const a=Date.now();a-this.pushAt<5e3||(this.pushAt=a,this.load(!0))}),window.addEventListener("online",this.onOnline),this.live.start(),this.boot()}disconnectedCallback(){super.disconnectedCallback(),this.phoneMq.removeEventListener("change",this.onPhone),v.pagedMq.removeEventListener("change",this.onPaged),window.removeEventListener("online",this.onOnline),this.offNames?.(),this.offMe?.(),this.live.stop()}willUpdate(e){if(e.has("route")&&this.route){const a=this.route.params.get("dept")??"",s=wa.test(a)?a:"";s!==this.dept&&(this.dept=s,this.resetView(),this.screen==="ready"&&this.load(!1))}}updated(){xe(this.renderRoot,this.phone),this.paged&&this.pageCount&&this.pageIdx>=this.pageCount&&this.goPage(this.pageCount-1,!1);const e=this.renderRoot.querySelector("[data-dept-chips]");e?.classList.toggle("over",this.paged&&e.scrollWidth>e.clientWidth+1)}track(){return this.renderRoot.querySelector("[data-overview-pages]")}goPage(e,a=!0){const s=Math.max(1,this.pageCount),i=Math.min(s-1,Math.max(0,e));this.pageIdx=i;const n=this.track();if(!n)return;const d=getComputedStyle(n).direction==="rtl"?-1:1,o=window.matchMedia("(prefers-reduced-motion: reduce)").matches;n.scrollTo({left:d*i*n.clientWidth,behavior:a&&!o?"smooth":"auto"})}pager(e){if(e.length<2)return m;const a=e.length,s=Math.min(this.pageIdx,a-1);return r`<div class="pager" role="group" aria-label=${t("pagesGroup")} data-overview-pager @keydown=${this.onPagerKey}>
      <button type="button" class="pgb prev" data-page-prev ?disabled=${s===0} aria-label=${t("pagePrev")} title=${t("pagePrev")} @click=${()=>this.goPage(s-1)}>${$("back")}</button>
      <span class="pds">${e.map((i,n)=>r`<button type="button" class=${`pd${i.some(d=>d.alert)?" alert":""}`} data-page-dot=${n} aria-current=${n===s?"page":"false"}
        aria-label=${t("pageDot",{n:n+1,of:a,names:i.map(d=>d.title).join(", ")})+(i.some(d=>d.alert)?` · ${t("pageAlert")}`:"")} title=${i.map(d=>d.title).join(" · ")} @click=${()=>this.goPage(n)}><i></i></button>`)}</span>
      <span class="pgn" aria-hidden="true"><span class="n">${s+1}/${a}</span></span>
      <button type="button" class="pgb next" data-page-next ?disabled=${s>=a-1} aria-label=${t("pageNext")} title=${t("pageNext")} @click=${()=>this.goPage(s+1)}>${$("back")}</button>
    </div>`}settings(){return Ne({...this.module?.ui??{},...this.data?.ui??{}})}async boot(){try{const e=await B().module();if(this.module=e,me(e.name),!e.enabled){this.screen="off";return}this.meta=await B().meta().catch(()=>null),_e().contacts({kind:"vendor"}).then(a=>this.vendorIds=new Set(a.contacts.map(s=>s.id))).catch(()=>{}),await this.load(!1)}catch(e){this.fail(e)}}fail(e){e instanceof z&&e.status===403?this.screen="forbidden":e instanceof z&&e.status===404&&e.body.code==="feature_disabled"?this.screen="off":this.screen="error"}async load(e){const a=++this.seq;!e&&!this.data&&(this.screen="loading");try{const s=await _().board({department_id:this.dept||void 0});if(a!==this.seq)return;this.data=s,this.now=new Date,this.lastOk=this.now,this.offline=!1,this.screen="ready",this.rememberKpis(),this.loadSummary(e);const i=this.dept;(!e||i!==this.slowKey||Date.now()-this.slowAt>=ga)&&(this.slowKey=i,this.slowAt=Date.now(),this.loadSlow())}catch(s){if(a!==this.seq)return;if(this.data&&!(s instanceof z)){this.offline=!0;return}if(e&&this.data&&s instanceof z&&s.status>=500)return;this.fail(s)}}async loadSlow(){const e=this.dept||void 0,a=e??"",s=()=>da(a,this.slowKey),i=he();Promise.all(["open","awarded","ordered"].map(o=>i.list({state:o,department_id:e,limit:100}))).then(async o=>{if(!s())return;const p=o.flatMap(f=>f.items);this.rfqs=p,this.rfqFailed=!1;const l=p.filter(f=>f.state==="awarded"||f.state==="ordered").slice(0,fa);let c=!1;const h=await Promise.all(l.map(f=>i.get(f.id).catch(g=>(g instanceof z&&(g.status===403||g.status===404)||(c=!0),null)))),u=new Map;for(const f of h)f&&u.set(f.id,f);s()&&(this.details=u,this.rfqFailed=c)}).catch(o=>{s()&&(o instanceof z&&(o.status===403||o.status===404)?(this.rfqs=[],this.rfqFailed=!1):this.rfqFailed=!0)});const d=W();_().handlerLoad(d??void 0).then(o=>{const p=V(o.days)??j;s()&&(this.handled={days:p,counts:o.handled})}).catch(()=>{s()&&(this.handled=null)}),R("tickets.costs.view")?Oe().accountClaims({status:["submitted"],...e?{department:e}:{}}).then(o=>{s()&&(this.approval=o.rows.length)}).catch(()=>{s()&&(this.approval=null)}):this.approval=null,this.loadPayments()}mayPay(){return R("tickets.costs.view")&&R("tickets.costs")}async loadPayments(){if(!this.mayPay()){this.payments=null,this.paymentsFailed=!1;return}const e=this.dept;try{const a=await ee().payments({department_id:e||void 0});if(e!==this.dept)return;this.payments=a,this.paymentsFailed=!1,this.data&&this.rememberKpis()}catch(a){if(e!==this.dept)return;a instanceof z&&a.status===403?(this.payments=null,this.paymentsFailed=!1):this.payments||(this.paymentsFailed=!0)}}allOverdueRows(){const e=this.data,a=Fe(e.items,this.rfqs??[],this.now),s=this.payments?[...Ee(this.payments.overdue.items,this.now),...Ie(this.payments.claims.items,this.now)]:[];return s.length?[...a,...s].sort((i,n)=>+(n.tone==="bad")-+(i.tone==="bad")||n.late-i.late):a}chosenPeriod(){return this.period??Be(W()??Re(this.module?.ui))}async loadSummary(e){const a=++this.sumSeq,s=this.dept,i=this.chosenPeriod();try{const n=await ee().summary({department_id:s||void 0,period:i});if(a!==this.sumSeq)return;this.summary=n,this.summaryFailed=!1,this.data&&this.rememberKpis()}catch{if(a!==this.sumSeq||e&&this.summary&&this.summary.department_id===(s||null))return;this.summary=null,this.summaryFailed=!0}}setPeriod(e){e===this.chosenPeriod()&&this.summary?.period===e||(this.period=e,Ae(Q(e)),this.loadSummary(!1),_().handlerLoad(Q(e)).then(a=>this.handled={days:V(a.days)??j,counts:a.handled}).catch(()=>this.handled=null))}kpis(){const e=this.data,a=this.summary?D(this.summary.approvals):this.approval;return{open:e.counts.all,stuck:e.counts.stuck,waiting:e.counts.waiting,overdue:this.allOverdueRows().length,approval:a}}rememberKpis(){const e=`${ba}${this.dept||"all"}`,{store:a,yesterday:s}=Ke(We(ae(e)),this.kpis(),He(this.now));te(e,JSON.stringify(a)),this.yesterday=s}toggleFold(e){const a=new Set(this.folded);a.has(e)?a.delete(e):a.add(e),this.folded=a,te(U,JSON.stringify([...a]))}setDept(e){ue("/tickets/overview",e?new URLSearchParams({dept:e}):void 0),this.dept=e,this.resetView(),this.load(!1)}resetView(){this.reason="",this.allOverdue=!1,this.summary=null,this.summaryFailed=!1,this.payments=null,this.paymentsFailed=!1,this.expanded=new Set}href(e={},a){return De({dept:this.dept,...e},a?{t:a}:{})}widget(e,a,s,i,n={}){const d=this.folded.has(e);return r`<section class=${`glass w ${n.cls??""}${d?" folded":""}`} data-widget=${e} id=${`w-${e}`} style=${n.span?`grid-column: span ${n.span}`:m}>
      <header><h2>${a}${n.badge??m}</h2>${s?r`<span class="q">${s}</span>`:m}${n.extra&&!d?n.extra:m}
        <button type="button" class="fold" data-fold=${e} aria-expanded=${String(!d)} aria-label=${t(d?"unfold":"fold",{name:a})} @click=${()=>this.toggleFold(e)}>${$("chevronDown")}</button></header>
      <div class="wb">${i}</div>
    </section>`}quiet(e){return r`<div class="body"><div class="quiet" data-quiet>${$("check")}${e}</div></div>`}skeleton(e,a){return r`<div class="skel" aria-busy="true">${Array.from({length:e},()=>r`<span class="skl" style=${`block-size:${a}px`}></span>`)}</div>`}header(e=null){const a=this.data,s=a?.departments??[],i=!!a?.all_departments,n=s.reduce((d,o)=>d+o.count,0);return r`<header class="dh" data-overview-header>
      ${this.offline&&this.lastOk?r`<div class="offline-top" role="status" data-offline>${$("offline")}${t("offline",{time:E(this.lastOk)})}</div>`:m}
      ${this.screen==="ready"||this.screen==="loading"?r`<div class="dh-det">
        ${s.length>1?r`<div class="depts" data-dept-chips><sw-segmented radio size="sm" label=${t("deptGroup")} value=${this.dept}
          .options=${[{value:"",label:t(i?"allDepts":"allMyDepts"),count:String(n),attrs:{"data-dept":""}},...s.map(d=>({value:d.id,label:x(d.name),count:String(d.count),attrs:{"data-dept":d.id}}))]}
          @change=${d=>{d.stopPropagation(),this.setDept(d.detail.value)}}></sw-segmented></div>`:m}
        ${this.lastOk?r`<span class="amb" data-updated>${t("updated",{when:""}).trim()} <em>${this.now.getTime()-this.lastOk.getTime()<6e4?t("justNow"):Ce(this.lastOk.toISOString(),this.now)}</em></span>`:m}
        <span class="grow"></span>
        ${e?this.pager(e):m}
        <a class="btn sm hide-ph" href=${this.href()} data-to-board>${$("ticket")}${t("toBoard")}</a>
      </div>`:m}
    </header>`}kpiRow(){if(this.screen==="loading"||!this.data)return r`<div class="kpis" aria-busy="true">${Array.from({length:5},()=>r`<span class="skl" style="block-size:76px;border-radius:var(--sw-r-lg)"></span>`)}</div>`;const e=this.kpis(),a=Ve(e,this.yesterday),s=this.data.truncated,i=(n,d,o,p,l,c=!1,h="overdue")=>{const u=a[n],f=r`<small>${t(d)}</small><b>${c&&l?r`<span class="least" data-at-least>${t("atLeast",{n:""}).trim()}</span>`:m}<span class="n">${l}</span>${u?r`<span class=${`d ${u>0?"up":"down"}`} title=${t(u>0?"yesterdayUp":"yesterdayDown",{n:Math.abs(u)})} data-delta=${u}>${$(u>0?"up":"down")}<span class="n">${Math.abs(u)}</span><span class="vh">${t(u>0?"yesterdayUp":"yesterdayDown",{n:Math.abs(u)})}</span></span>`:m}</b>`,g=`kpi ${l?o:""}`;return p?r`<a class=${g} href=${p} data-kpi=${n}>${f}</a>`:r`<button type="button" class=${g} data-kpi=${n} @click=${()=>this.reveal(h)}>${f}</button>`};return r`<div class="kpis" data-kpis>
      ${i("open","kOpen","",this.href(),e.open)}
      ${i("stuck","kStuck","warn",this.href({state:"stuck"}),e.stuck)}
      ${i("waiting","kWaiting","",this.href({state:"waiting"}),e.waiting)}
      ${i("overdue","kOverdue","bad",null,e.overdue,s)}
      ${e.approval!==null?this.summary?i("approval","kApproval","",null,e.approval,!1,"approvals"):i("approval","kApproval","","#/tickets/accounts",e.approval):m}
    </div>`}reveal(e){this.folded.has(e)&&this.toggleFold(e);const a=this.paged?this.pageOfKey.get(e):void 0;if(a!==void 0){this.goPage(a);return}this.updateComplete.then(()=>this.renderRoot.querySelector(`#w-${e}`)?.scrollIntoView({block:"start",behavior:"smooth"}))}whereStuck(){const e=this.data;if(!e.counts.stuck&&!e.items.some(o=>o.stuck))return this.quiet(t("stNone"));const a=je(e.items),s=Object.values(a).reduce((o,p)=>o+p,0),i=Qe(e.items,e.tree,this.reason),n=Math.max(1,...i.map(o=>o.count)),d={unopened:"bad",overdue:"bad",ack:"warn",stuck:"warn",waiting:"acc",unassigned:""};return r`<div class="body">
      <div class="rooms" role="group" aria-label=${t("stReasons")} data-reasons>
        <button type="button" class="rc" aria-pressed=${String(!this.reason)} data-reason="" @click=${()=>this.reason=""}>${t("stAll")}<small>${s}</small></button>
        ${A.filter(o=>a[o]).map(o=>r`<button type="button" class="rc" aria-pressed=${String(this.reason===o)} data-reason=${o} @click=${()=>this.reason=this.reason===o?"":o}>${t(`rs_${o}`)}<small>${a[o]}</small></button>`)}
      </div>
      <div class="tree" role="list" aria-label=${t("stTree")} data-places>
        ${i.map(o=>r`<div class="place" role="listitem" data-place=${o.key}>
            <a class=${`row l${o.level}`} href=${this.href({state:"stuck",place:o.key})}><span class="nm">${o.kind==="none"?t("noPlace"):x(o.name)}</span><span class="n">${o.count}</span></a>
            <div class="track" aria-hidden="true"><span style=${`inline-size:${Math.round(o.count/n*100)}%`}></span></div>
            <span class="mut">${o.level===0&&o.open?t("stOfOpen",{n:o.open}):""}</span>
          </div>
          ${o.level===0&&!this.reason?r`<div class="why" data-why=${o.key}>${A.filter(p=>o.why[p]).map(p=>r`<span><i class=${`dot ${d[p]}`}></i>${t(`rs_${p}`)} <span class="n">${o.why[p]}</span></span>`)}</div>`:m}`)}
      </div>
    </div>`}handlerList(e){const a=this.handled?.days;return r`<div class="crows">${e.map(s=>{const i=s.name.split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join("");return r`<a class="crow" href=${this.href({assignee:s.key})} data-handler=${s.key} ?data-busy=${s.busy}>
        <span class=${`av${s.vendor?" ext":""}`} aria-hidden="true">${i}</span>
        <span class="nm"><b>${x(s.name)}${s.vendor&&this.settings().vendors==="tagged"?r`<span class="chip pur xs" data-vendor-tag>${t("ldVendor")}</span>`:m}${s.busy?r`<span class="chip warn xs" data-busy-tag>${t("ldBusy")}</span>`:m}</b>
          <small>${s.open?t("ldOldest",{age:S(this.now.getTime()-Date.parse(s.oldestAt??""))}):t("ldFree")}</small></span>
        <span class="st">
          <span class="cell"><span class="n">${s.open}</span><small>${t("ldOpen")}</small></span>
          <span class=${`cell${s.waiting?" warn":""}`}><span class="n">${s.waiting}</span><small>${t("ldWaiting")}</small></span>
          <span class=${`cell${s.stuck?" bad":""}`}><span class="n">${s.stuck}</span><small>${t("ldStuck")}</small></span>
          ${a&&s.handled!==void 0?r`<span class="cell" data-handled><span class="n">${s.handled}</span><small>${t("ldHandled")}</small></span>`:m}
        </span>
        <span class="ldc"><span class="load" role="img" aria-label=${t("ldMeter",{on:s.meter,total:L})}>${Array.from({length:L},(n,d)=>r`<i class=${d<s.meter?s.busy?"hot":"on":""}></i>`)}</span><small>${s.meter}/${L}</small></span>
      </a>`})}</div>`}loadCard(){const e=this.data,a=this.settings(),s=Ue(e.items,this.vendorIds,a,this.handled?.counts??null),i=s.filter(l=>l.busy).length;if(!s.length)return{body:this.quiet(t("ldNone")),busy:i};const{staff:n,vendors:d}=Ge(s,a.vendors),o=this.handled?.days,p=r`<div class="hhead" aria-hidden="true"><span></span><span></span><span class="st"><span>${t("ldOpen")}</span><span>${t("ldWaiting")}</span><span>${t("ldStuck")}</span>${o?r`<span>${t("ldHandled")} · ${ve(`hd_${o}`)}</span>`:m}</span><span class="ldc">${t("ldLoad")}</span></div>`;return{busy:i,body:r`<div class="body" data-load-mode=${a.vendors}>
        ${p}
        ${a.vendors==="separate"?r`<div class="sect"><h4>${t("ldStaff")} <span class="n">· ${n.length}</span></h4>${this.handlerList(n)}</div>
          ${d.length?r`<div class="sect" data-vendor-list><h4>${t("ldVendors")} <span class="n">· ${d.length}</span></h4>${this.handlerList(d)}</div>`:m}`:this.handlerList(n)}
      </div>`}}whoWaits(){const e=this.data,a=Ye(e.items,this.vendorIds);if(!a.some(n=>n.count))return this.quiet(t("wwNone"));const s={me:{label:"wwMe",icon:"user",cls:"me",href:this.href({state:"waiting"})},staff:{label:"wwStaff",icon:"users",cls:"",href:this.href()},vendors:{label:"wwVendors",icon:"truck",cls:"ext",href:this.href()}},i=(n,d)=>n==="me"?Pe(d):A.includes(d)?t(`rs_${d}`):"";return r`<div class="body"><div class="lanes">${a.filter(n=>n.count||n.id==="me").map(n=>{const d=s[n.id],o=n.reasons.map(p=>({t:i(n.id,p.key),n:p.n})).filter(p=>p.t);return r`<a class="blk lane" href=${d.href} data-lane=${n.id}><span class=${`bi ${d.cls}`}>${$(d.icon)}</span>
        <span class="bt"><b>${t(d.label)}${n.oldestAt?r`<span class="mut">${t("wwOldest",{age:S(this.now.getTime()-Date.parse(n.oldestAt))})}</span>`:m}</b>
          ${o.length?r`<small>${o.map((p,l)=>r`${l?r`<span aria-hidden="true">·</span>`:m}<span>${p.t} · <span class="n">${p.n}</span></span>`)}</small>`:m}</span>
        <span class="big"><span class="n">${n.count}</span></span></a>`})}</div></div>`}overdueCard(){const e=this.data,a=this.allOverdueRows();if(!a.length)return{body:this.quiet(t("odNone")),count:0};const s=this.allOverdue?a:a.slice(0,P),i={sla:"odSla",eta:"odEta",rfq:"odRfq",pay:"odPay"};return{count:a.length,body:r`<div class="body"><div class="closedrows" data-overdue>${s.map(n=>r`<a class="cr" href=${n.rfq?q({id:n.id}):this.href({},n.id)} data-overdue-row=${n.kind}>
          <span class="num">${n.ref}</span><b>${x(n.title)}<small><span class=${`cwarn ${n.tone}`}>${$("clock")}${t("odBy",{what:t(i[n.kind]),dur:S(n.late)})}</span></small></b>
          <span class="who">${n.who?x(n.who):t("odNobody")}</span><span class="back">${$("back")}</span></a>`)}</div>
        ${a.length>P?r`<div><button type="button" class="btn sm" aria-expanded=${String(this.allOverdue)} data-overdue-all @click=${()=>this.allOverdue=!this.allOverdue}>${this.allOverdue?t("showLess"):t("showAll")}<small class="mut">· ${a.length}</small></button></div>`:m}
        ${e.truncated?r`<div class="note" data-truncated>${t("truncated",{n:e.items.length})}</div>`:m}
      </div>`}}agendaCard(){const e=this.data,a=this.payments?Je(this.payments.upcoming.items):Xe([...this.details.values()]),s=Ze(e.items,this.rfqs??[],this.details,a,this.vendorIds,this.now),i={visit_vendor:"agVisitVendor",visit_staff:"agVisitStaff",work_start:"agWorkStart",rfq_due:"agRfqDue",payment:"agPayment"},n={visit_vendor:"acc",visit_staff:"acc",work_start:"ok",rfq_due:"pur",payment:"warn"},d=(p,l)=>{const[c,h,u]=p.split("-").map(Number),f=new Date(c,h-1,u).toLocaleDateString(ge(),{weekday:"long",day:"numeric",month:"numeric"});return l===0?`${t("agToday")} · ${f}`:l===1?`${t("agTomorrow")} · ${f}`:f},o=this.rfqFailed?r`<div class="unavail" data-partial>${t("agRfqPartial")}<button type="button" class="btn sm" @click=${this.retrySlow}>${$("refresh")}${t("retry")}</button></div>`:m;return s.length?r`<div class="body" data-agenda>${o}${s.map(p=>r`<div class="sect day" data-day=${p.key}><h4><span class=${p.offset===0?"today":""}>${d(p.key,p.offset)}</span></h4>
      <div class="closedrows">${p.entries.map(l=>r`<a class="cr" href=${l.rfq?q({id:l.id}):this.href({},l.id)} data-agenda-row=${l.kind}>
        <span class="num">${l.timed?E(new Date(l.at)):t("agAllDay")}</span>
        <b><i class=${`dot ${n[l.kind]}`}></i> ${t(i[l.kind])}<small>${[l.who,`${l.ref} · ${l.title}`,l.place].filter(Boolean).map(c=>x(c)).join(" · ")}</small></b>
        <span></span><span class="back">${$("back")}</span></a>`)}</div></div>`)}</div>`:r`${o}${this.quiet(t("agNone"))}`}summaryPending(e,a){return this.summaryFailed?r`<div class="body"><div class="unavail" data-unavailable>${t("unavailable")}<button type="button" class="btn sm" data-retry-summary @click=${this.retrySummary}>${$("refresh")}${t("retry")}</button></div></div>`:this.summary?null:this.skeleton(e,a)}moreButton(e,a){const s=this.expanded.has(e),i=()=>{const n=new Set(this.expanded);s?n.delete(e):n.add(e),this.expanded=n};return r`<div><button type="button" class="btn sm" aria-expanded=${String(s)} data-more=${e} @click=${i}>${s?t("showLess"):t("showAll")}<small class="mut">· ${a}</small></button></div>`}sinceText(e){const a=e?Date.parse(e):NaN;return Number.isNaN(a)?"":t("apWaits",{age:S(this.now.getTime()-a)})}periodSeg(){const e=this.chosenPeriod();return r`<sw-segmented class="pseg" radio size="sm" label=${t("thPeriod")} data-period-seg value=${e} @change=${a=>this.setPeriod(a.detail.value)}
      .options=${la.map(a=>({value:a,label:t(`pd_${a}`),attrs:{"data-period":a}}))}></sw-segmented>`}throughputCard(){const e=this.summaryPending(4,40);if(e)return e;const a=this.summary;if(a.period!==this.chosenPeriod())return this.skeleton(4,40);const s=a.throughput.rows;if(!s.length)return this.quiet(t("thNone"));const i=o=>o===null?"-":S(o*1e3),n=o=>o?x(o):"-",d=a.throughput.total;return r`<div class="body" data-throughput=${a.period}>
      <table class="rtbl tp"><thead><tr><th>${t("thHandler")}</th><th class="num">${t("thDone")}</th><th class="num">${t("thClosed")}</th><th class="num">${t("thReturned")}</th><th class="num">${t("thMedian")}</th></tr></thead>
        <tbody>${s.map(o=>r`<tr data-tp-row=${o.key}><td class="who">${n(o.name)}</td><td class="num"><span class="n">${o.done}</span></td><td class="num"><span class="n">${o.closed}</span></td><td class="num"><span class="n">${o.returned}</span></td><td class="num mut">${i(o.median_seconds)}</td></tr>`)}</tbody>
        <tfoot><tr data-tp-total><td>${t("thTotal")}</td><td class="num"><span class="n">${d.done}</span></td><td class="num"><span class="n">${d.closed}</span></td><td class="num"><span class="n">${d.returned}</span></td><td class="num mut">${i(d.median_seconds)}</td></tr></tfoot></table>
      <div class="dcards">${s.map(o=>r`<div class="dcard" data-tp-card=${o.key}><b>${n(o.name)}</b><span class="nums"><span>${t("thDone")} <em>${o.done}</em></span><span>${t("thClosed")} <em>${o.closed}</em></span><span>${t("thReturned")} <em>${o.returned}</em></span><span>${t("thMedian")} <em>${i(o.median_seconds)}</em></span></span></div>`)}
        <div class="dcard total"><b>${t("thTotal")}</b><span class="nums"><span>${t("thDone")} <em>${d.done}</em></span><span>${t("thClosed")} <em>${d.closed}</em></span><span>${t("thReturned")} <em>${d.returned}</em></span></span></div></div>
    </div>`}dailyCard(){const e=this.summaryPending(1,150);if(e)return e;const a=this.summary.daily.days,s=G(a);if(!s.opened&&!s.closed)return this.quiet(t("dyNone"));const i=420,n=110,d=14,o=9,p=(i-d*2)/Math.max(1,a.length),l=a.map((c,h)=>{const u=d+h*p+p/2,f=c.opened/s.max*n,g=c.closed/s.max*n;return O`<rect x=${u-o-1} y=${n-f} width=${o} height=${f} rx="2.5" class="bo"></rect><rect x=${u+1} y=${n-g} width=${o} height=${g} rx="2.5" class="bc"></rect>
        ${c.opened?O`<text x=${u-o/2-1} y=${n-f-3} class="bl">${c.opened}</text>`:m}${c.closed?O`<text x=${u+o/2+1} y=${n-g-3} class="bl">${c.closed}</text>`:m}
        ${h%2===a.length%2?O`<text x=${u} y=${n+12} class="ax">${Y(c.date)}</text>`:m}`});return r`<div class="body" data-daily>
      <div class="net" data-net=${s.net}>${t("dyNetLabel",{n:J(s.net)})} · ${t("dyOpened")} <span class="n">${s.opened}</span> · ${t("dyClosed")} <span class="n">${s.closed}</span></div>
      <div class="bars" aria-hidden="true"><svg viewBox=${`0 0 ${i} ${n+16}`}><line x1=${d} x2=${i-d} y1=${n+.5} y2=${n+.5} class="base"></line>${l}</svg>
        <div class="lg"><span><i class="o"></i>${t("dyOpened")}</span><span><i class="c"></i>${t("dyClosed")}</span></div></div>
      <table class="vh" data-daily-table><caption>${t("dyChart")}</caption><thead><tr><th>${t("dyDay")}</th><th>${t("dyOpened")}</th><th>${t("dyClosed")}</th></tr></thead>
        <tbody>${a.map(c=>r`<tr><td>${Y(c.date)}</td><td>${c.opened}</td><td>${c.closed}</td></tr>`)}</tbody></table>
    </div>`}approvalsCard(){const e=this.summaryPending(4,44);if(e)return e;const a=this.summary.approvals;if(!D(a))return this.quiet(t("apNone"));const s=this.expanded.has("approvals"),i=I(),n=c=>c.amount_minor!==null&&c.currency?r`<span class="amt n" data-amount>${H(c.amount_minor,c.currency,i)}</span>`:r`<span></span>`,d=(c,h)=>r`<a class="cr ap" href=${`${this.href({},h.ticket.id)}&tab=costs`} data-approval-row=${c}>
      <span class="num">#${h.ticket.number}</span><b>${x(h.ticket.title)}<small>${[h.vendor?x(h.vendor):"",this.sinceText(h.since)].filter(Boolean).join(" · ")}</small></b>${n(h)}<span class="back">${$("back")}</span></a>`,o=c=>r`<a class="cr ap" href=${q({id:c.rfq.id})} data-approval-row="second">
      <span class="num">${c.rfq.ref}</span><b>${x(c.rfq.title)}<small>${[c.vendor?x(c.vendor):"",this.sinceText(c.since)].filter(Boolean).join(" · ")}</small></b>${n(c)}<span class="back">${$("back")}</span></a>`,p=(c,h,u,f)=>u.count?r`<div class="sect" data-approvals=${c}>
      <h4>${h} <span class="n">· ${u.count}</span></h4>
      <div class="closedrows">${(s?u.items:u.items.slice(0,C)).map(f)}</div>
      ${s&&u.count>u.items.length?r`<div class="note" data-truncated>${t("truncated",{n:u.items.length})}</div>`:m}</div>`:m,l=[a.quotes,a.claims,a.second].some(c=>c.count>C);return r`<div class="body">
      ${p("quotes",t("apQuotes"),a.quotes,c=>d("quote",c))}
      ${p("claims",t("apClaims"),a.claims,c=>d("claim",c))}
      ${p("second",t("apSecond"),a.second,o)}
      ${l?this.moreButton("approvals",D(a)??0):m}
    </div>`}paymentsCard(){if(!this.payments)return this.paymentsFailed?r`<div class="body"><div class="unavail" data-unavailable>${t("unavailable")}<button type="button" class="btn sm" data-retry-payments @click=${this.retryPayments}>${$("refresh")}${t("retry")}</button></div></div>`:this.skeleton(3,44);const e=this.payments;if(!N(e))return this.quiet(t("pyNone"));const a=this.expanded.has("payments"),s=I(),i=(l,c)=>l!==null&&c?r`<span class="amt n" data-amount>${H(l,c,s)}</span>`:r`<span></span>`,n=l=>{const c=X(l.days),h=l.days<0?l.days<=-2?"bad":"warn":l.days<=1?"warn":"info";return r`<a class="cr ap" href=${q({id:l.rfq.id})} data-pay-row="instalment" data-days=${l.days}>
        <span class="num">${l.rfq.ref}</span><b>${x(l.rfq.title)}<small>${[l.vendor?x(l.vendor):"",t(`pyKind_${l.instalment_kind}`),t(l.demand==="open"?"pyDemandOpen":"pyDemandNone")].filter(Boolean).join(" · ")}</small></b>
        <span class="tags"><span class=${`chip xs ${h}`} data-when>${$("clock")}${t(c.key,{n:c.n})}</span>${i(l.amount_minor,l.currency)}</span>
        <span class="back">${$("back")}</span></a>`},d=l=>{const c=ia(l.due_date,e.today),h=c===null?null:X(c),u=c===null?"":c<0?c<=-2?"bad":"warn":c<=1?"warn":"info";return r`<a class="cr ap" href=${`${this.href({},l.ticket.id)}&tab=costs`} data-pay-row="claim" data-late=${l.late?"yes":"no"}>
      <span class="num">#${l.ticket.number}</span><b>${x(l.ticket.title)}<small>${[l.vendor?x(l.vendor):"",l.since?t("pyApproved",{age:S(this.now.getTime()-Date.parse(l.since))}):""].filter(Boolean).join(" · ")}</small></b>
      ${h?r`<span class="tags"><span class=${`chip xs ${u}`} data-when>${$("clock")}${t(h.key,{n:h.n})}</span>${i(l.amount_minor,l.currency)}</span>`:i(l.amount_minor,l.currency)}<span class="back">${$("back")}</span></a>`},o=(l,c,h,u)=>h.count?r`<div class="sect" data-payments=${l}>
      <h4>${c} <span class="n">· ${h.count}</span></h4>
      <div class="closedrows">${(a?h.items:h.items.slice(0,C)).map(u)}</div>
      ${a&&h.count>h.items.length?r`<div class="note" data-truncated>${t("truncated",{n:h.items.length})}</div>`:m}</div>`:m,p=[e.overdue,e.upcoming,e.claims].some(l=>l.count>C);return r`<div class="body">
      ${o("overdue",t("pyOverdue"),e.overdue,n)}
      ${o("upcoming",t("pyUpcoming"),e.upcoming,n)}
      ${o("claims",t("pyClaims"),e.claims,d)}
      ${p?this.moreButton("payments",N(e)):m}
    </div>`}rfqsCard(){const e=this.summaryPending(4,44);if(e)return e;const a=this.summary.rfqs;if(!a.items.length)return this.quiet(t("rqNone"));const s=this.expanded.has("rfqs"),i=s?a.items:a.items.slice(0,P),n=d=>d?fe(new Date(d)):"";return r`<div class="body"><div class="closedrows" data-rfqs>${i.map(d=>{const o=ea(d);return r`<a class="cr rq" href=${q({id:d.id})} data-rfq-row=${d.stage}>
        <span class="num">${d.ref}</span><b>${x(d.title)}${d.due_at?r`<small>${t("rqDue",{date:n(d.due_at)})}</small>`:m}</b>
        <span class="tags"><span class=${`chip xs ${o.tone}`} data-stage>${t(o.text,{quoted:d.quoted,invited:d.invited})}</span>${d.questions?r`<span class="chip warn xs" data-question>${$("note")}${d.questions>1?t("rqQuestions",{n:d.questions}):t("rqQuestion")}</span>`:m}</span>
        <span class="back">${$("back")}</span></a>`})}</div>
      ${a.items.length>P?this.moreButton("rfqs",a.count):m}
      ${s&&a.count>a.items.length?r`<div class="note" data-truncated>${t("truncated",{n:a.items.length})}</div>`:m}
    </div>`}departmentsCard(){const e=this.summaryPending(3,40);if(e)return e;const a=aa(this.summary?.departments??[]);if(!this.summary?.departments)return this.departmentsFromBoard();const s=n=>`#/tickets/overview?${new URLSearchParams({dept:n}).toString()}`,i=n=>n>2?" bad":"";return r`<div class="body" data-compare="summary">
      <table class="rtbl"><thead><tr><th>${t("cmpDept")}</th><th class="num">${t("cmpOpen")}</th><th class="num">${t("cmpStuck")}</th><th class="num">${t("cmpOverdue")}</th><th class="num">${t("cmpDecide")}</th><th class="num">${t("cmpDone7")}</th><th class="num">${t("cmpBusy")}</th></tr></thead>
        <tbody>${a.map(n=>r`<tr data-dept-row=${n.id}><td><a data-content class="tl" href=${s(n.id)}>${x(n.name)}</a></td><td class="num"><span class="n">${n.open}</span></td><td class=${`num${i(n.stuck)}`}><span class="n">${n.stuck}</span></td><td class=${`num${i(n.overdue)}`}><span class="n">${n.overdue}</span></td><td class="num"><span class="n">${n.waiting}</span></td><td class="num"><span class="n">${n.done_7d}</span></td><td class="num"><span class="n">${n.busy_handlers}</span></td></tr>`)}</tbody></table>
      <div class="dcards">${a.map(n=>r`<a data-content class="dcard" href=${s(n.id)} data-dept-card=${n.id}><b>${x(n.name)}</b><span class="nums"><span>${t("cmpOpen")} <em>${n.open}</em></span><span>${t("cmpStuck")} <em>${n.stuck}</em></span><span>${t("cmpOverdue")} <em>${n.overdue}</em></span><span>${t("cmpDecide")} <em>${n.waiting}</em></span><span>${t("cmpDone7")} <em>${n.done_7d}</em></span><span>${t("cmpBusy")} <em>${n.busy_handlers}</em></span></span></a>`)}</div>
    </div>`}departmentsFromBoard(){const e=this.data,a=ta(e.items,e.departments,this.vendorIds,this.settings(),this.now),s=i=>`#/tickets/overview?${new URLSearchParams({dept:i}).toString()}`;return r`<div class="body" data-compare>
      <table class="rtbl"><thead><tr><th>${t("cmpDept")}</th><th class="num">${t("cmpOpen")}</th><th class="num">${t("cmpStuck")}</th><th class="num">${t("cmpOverdue")}</th><th class="num">${t("cmpWaiting")}</th><th class="num">${t("cmpBusy")}</th></tr></thead>
        <tbody>${a.map(i=>r`<tr data-dept-row=${i.id}><td><a data-content class="tl" href=${s(i.id)}>${x(i.name)}</a></td><td class="num"><span class="n">${i.open}</span></td><td class=${`num${i.stuck>2?" bad":""}`}><span class="n">${i.stuck}</span></td><td class=${`num${i.overdue>2?" bad":""}`}><span class="n">${i.overdue}</span></td><td class="num"><span class="n">${i.waiting}</span></td><td class="num"><span class="n">${i.busy}</span></td></tr>`)}</tbody></table>
      <div class="dcards">${a.map(i=>r`<a data-content class="dcard" href=${s(i.id)} data-dept-card=${i.id}><b>${x(i.name)}</b><span class="nums"><span>${t("cmpOpen")} <em>${i.open}</em></span><span>${t("cmpStuck")} <em>${i.stuck}</em></span><span>${t("cmpOverdue")} <em>${i.overdue}</em></span><span>${t("cmpWaiting")} <em>${i.waiting}</em></span><span>${t("cmpBusy")} <em>${i.busy}</em></span></span></a>`)}</div>
    </div>`}stateBox(e,a,s){return e==="error"?r`<sw-state-panel state="error" heading=${a} actionLabel=${t("retry")} data-overview-state="error" data-retry
        @action=${()=>{this.screen="loading",this.data=null,this.boot()}}></sw-state-panel>`:e==="forbidden"?r`<sw-state-panel state="forbidden" quiet heading=${a} data-overview-state="forbidden"></sw-state-panel>`:r`<sw-state-panel icon="ticket" state="empty" quiet heading=${a} data-overview-state=${e}>${s??m}</sw-state-panel>`}loadingGrid(){const e=(a,s,i)=>r`<section class=${`glass w ${a}`}><header><span class="skl" style="block-size:20px;inline-size:40%"></span></header>${this.skeleton(s,i)}</section>`;return this.paged?r`<div class="wpages" data-overview-state="loading"><div class="pg">${e("wide",5,40)}${e("",3,56)}${e("wide",5,52)}${e("",4,44)}</div></div>`:r`<div class="wgrid" data-overview-state="loading">${e("wide",5,40)}${e("",3,56)}${e("wide",5,52)}${e("",4,44)}${e("",4,44)}${e("",4,44)}${e("",4,44)}${e("wide",4,40)}${e("",1,150)}</div>`}widgets(){if(this.screen!=="ready"||!this.data)return null;const e=this.data;if(!e.counts.all&&!e.counts.closed_all&&!e.items.length)return null;const a=this.settings(),s=(y,k,se,ne,M={},ie=!1)=>({key:y,title:k,span:M.cls==="full"?3:M.cls==="wide"?2:1,alert:ie,make:re=>this.widget(y,k,se,ne,{...M,span:re})}),i=e.all_departments&&!this.dept&&e.departments.length>1?s("departments",t("cmpTitle"),t("cmpQ"),this.departmentsCard(),{cls:"full"}):null,n=this.loadCard(),d=this.overdueCard(),o=e.counts.stuck,p=this.summary,l=p?D(p.approvals):0,c=p?p.rfqs.count:0,h=N(this.payments),u=!!this.payments?.overdue.count||!!this.payments?.claims.late,f=p?G(p.daily.days):null;return{list:[a.compare==="below_numbers"?i:null,s("stuck",t("stTitle"),t("stQ"),this.whereStuck(),{cls:"wide",badge:o?r` <span class="cnt" data-count>${o}</span>`:m}),s("waits",t("wwTitle"),t("wwQ"),this.whoWaits()),s("load",t("ldTitle"),t("ldQ"),n.body,{cls:"wide",badge:n.busy?r` <span class="cnt bad" data-count>${t("ldBusyCount",{n:n.busy})}</span>`:m},!!n.busy),s("overdue",t("odTitle"),t("odQ"),d.body,{badge:d.count?r` <span class="cnt bad" data-count>${d.count}</span>`:m},!!d.count),s("approvals",t("apTitle"),t("apQ"),this.approvalsCard(),{badge:l?r` <span class="cnt" data-count>${l}</span>`:m}),this.payments||this.paymentsFailed?s("payments",t("pyTitle"),t("pyQ"),this.paymentsCard(),{badge:h?r` <span class=${`cnt${u?" bad":""}`} data-count>${h}</span>`:m},u):null,s("rfqs",t("rqTitle"),t("rqQ"),this.rfqsCard(),{badge:c?r` <span class="cnt info" data-count>${c}</span>`:m}),s("upcoming",t("agTitle"),t("agQ"),this.agendaCard()),s("throughput",t("thTitle"),t("thQ"),this.throughputCard(),{cls:"wide",extra:this.periodSeg()}),s("daily",t("dyTitle"),t("dyQ"),this.dailyCard(),{badge:f&&(f.opened||f.closed)?r` <span class=${`cnt${f.net>0?"":" info"}`} data-count data-net-badge>${t("dyNet",{n:J(f.net)})}</span>`:m}),a.compare==="bottom"?i:null].filter(y=>!!y),top:a.compare==="top"?i:null}}body(e,a){switch(this.screen){case"loading":return r`${this.kpiRow()}${this.loadingGrid()}`;case"off":return this.stateBox("off",K("moduleOff"));case"forbidden":return this.stateBox("forbidden",t("notManager"));case"error":return this.stateBox("error",t("loadFailed"))}if(!e)return this.stateBox("empty",t("emptyAll"),this.meta?.can.create?r`<a class="btn primary" href=${Te("mine",Me,{create:!0})} data-new>${$("plus")}${t("newTicket")}</a>`:void 0);const s=e.top?r`<div class="wgrid top">${e.top.make()}</div>`:m;if(!a)return r`${s}${this.kpiRow()}<div class="wgrid">${e.list.map(n=>n.make())}</div>`;const i=Math.min(this.pageIdx,a.length-1);return r`${s}${this.kpiRow()}
      <div class="wpages" data-overview-pages tabindex="-1" @scroll=${this.onTrack}>
        ${a.map((n,d)=>r`<div class="pg" role="group" aria-label=${t("pageOf",{n:d+1,of:a.length})} data-page=${d} data-current=${String(d===i)}>${n.map(o=>o.make(o.fill))}</div>`)}
      </div>`}render(){const e=this.widgets(),a=e?sa(e.list.map(i=>i.span),3):[],s=this.paged&&e?this.lists.paged?na(e.list.map(i=>i.span),3).map(i=>i.map(n=>({...e.list[n],fill:a[n]}))):[e.list.map((i,n)=>({...i,fill:a[n]}))]:null;return this.pageCount=s?.length??0,this.pageOfKey=new Map((s??[]).flatMap((i,n)=>i.map(d=>[d.key,n]))),r`<sw-page wide class=${`page${this.offline?" stale":""}${this.paged?" paged":""}${this.paged&&!this.lists.paged?" scrolls":""}`} data-screen="tickets-overview" heading=${t("title")} crumbs=${K("area")} data-overview-title=${t("title")}>
      ${this.header(s)}
      ${this.body(e,s)}
    </sw-page>`}};v.pagedMq=window.matchMedia("(min-width: 1181px) and (min-height: 700px)");v.styles=[Se,...ye,ke,we`
    .n { direction: ltr; unicode-bidi: isolate; display: inline-block; font-variant-numeric: tabular-nums; }
    .amb { font-size: var(--sw-fs-md); color: var(--dv-text-2); }
    .amb em { font-style: normal; color: var(--dv-text); font-weight: var(--sw-fw-semibold); }
    /* AUDIT30-C-TICKETS (#6): sw-page is the frame; the controls row under its header neither sticks nor compacts */
    .dh { position: static; padding-block-start: 0; }
    .crumbs { font-size: var(--sw-fs-sm); color: var(--dv-text-2); margin-block-end: 2px; }
    .titles { min-inline-size: 0; }
    /* CR-CMP2-TABS-2460: the departments choice is sw-segmented (radio, the glass sm key and plain counts of styles/media-glass.ts) in a
       box of its own: that box scrolls sideways on a paged desktop and fades at the end that hides more (updated() measures it) */
    .depts { display: flex; min-inline-size: 0; max-inline-size: 100%; }
    .depts > sw-segmented { --sw-seg-wrap: nowrap; max-inline-size: none; }
    .offline-top { position: sticky; inset-block-start: 0; z-index: 16; margin: 0 -36px -16px; padding: 8px 36px; background: linear-gradient(var(--dv-warning-soft), var(--dv-warning-soft)), var(--dv-surface-solid); border-block-end: 1px solid color-mix(in srgb, var(--dv-warning) 38%, transparent); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--au-warn-text); display: flex; align-items: center; gap: 8px; }
    /* the numbers row: the RFQ board's tiles */
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: var(--sw-s-3); }
    .kpi { display: flex; flex-direction: column; gap: 4px; padding: 14px 18px; border-radius: var(--sw-r-xl); border: 1px solid var(--dv-border); background: var(--dv-surface); -webkit-backdrop-filter: var(--dv-surface-blur); backdrop-filter: var(--dv-surface-blur); box-shadow: var(--dv-shadow-1); min-inline-size: 0; color: inherit; text-decoration: none; font: inherit; text-align: start; cursor: pointer; }
    /* POLISH-CONTROL-297: the number tile is a link - it answers hover (fine pointers only), the press and the keyboard (it had a pointer
       cursor and nothing else); transform and colour only, token durations - zero under reduced motion */
    .kpi { transition: border-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease); }
    .kpi:active { transform: scale(0.98); }
    .kpi:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: 2px; }
    .kpi small { font-size: var(--sw-fs-sm); color: var(--dv-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* round 2 (dataviz hero number): the tile's number at display size, heavy and tight; the word stays a quiet line */
    .kpi b { font-size: var(--sw-fs-4xl); font-weight: 800; letter-spacing: -0.03em; line-height: 1; font-variant-numeric: tabular-nums; color: var(--dv-text); overflow-wrap: anywhere; display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 6px; }
    .kpi { gap: 6px; padding: 16px 20px; }
    .kpi.warn b { color: var(--au-warn-text); }
    .kpi.bad b { color: var(--dv-danger); }
    .kpi .d { display: inline-flex; align-items: center; gap: 2px; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--dv-text-3); font-variant-numeric: tabular-nums; }
    .kpi .d.up { color: var(--dv-danger); }
    .kpi .d.down { color: var(--au-ok-text); }
    .kpi .d .ic { font-size: var(--sw-fs-2xs); stroke-width: 2.4; }
    .kpi .least { font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); color: var(--dv-text-3); }
    .page.stale .kpi b, .page.stale .lane .big, .page.stale .tree .n, .page.stale .cell { color: var(--dv-text-3); }
    .page.stale .load i.on, .page.stale .load i.hot { background: var(--dv-border-strong); }
    /* the widget grid and the widget card */
    .wgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--dv-gap-lg, 18px); align-items: start; }
    .w { display: flex; flex-direction: column; gap: 12px; padding: 16px 18px 14px; border-radius: var(--sw-r-2xl); min-inline-size: 0; }
    .w.wide { grid-column: span 2; }
    .w.full { grid-column: 1 / -1; }
    .w > header { display: flex; align-items: center; gap: 10px; min-inline-size: 0; }
    .w > header h2 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: var(--sw-fs-xl); font-weight: var(--sw-fw-bold); letter-spacing: -0.015em; line-height: 1.25; min-inline-size: 0; }
    .w > header .q { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-medium); color: var(--dv-text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-inline-size: 0; }
    .w > header .fold { all: unset; box-sizing: border-box; margin-inline-start: auto; display: grid; place-items: center; inline-size: 32px; block-size: 32px; border-radius: 50%; color: var(--dv-text-3); cursor: pointer; flex: none; }
    .w > header .fold { transition: background-color var(--sw-t-fast) var(--sw-ease), color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease); }
    .w > header .fold:active { transform: scale(0.92); }
    .w > header .fold:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: 2px; }
    .w > header .fold .ic { font-size: var(--sw-fs-xl); transition: transform var(--mm-motion, 200ms) var(--mm-ease, ease); }
    .w.folded > header .fold .ic { transform: rotate(90deg); }
    .w.folded > :not(header) { display: none; }
    .w .body { display: flex; flex-direction: column; gap: 10px; min-inline-size: 0; }
    .cnt { display: inline-grid; place-items: center; min-inline-size: 22px; block-size: 22px; padding-inline: 6px; box-sizing: border-box; border-radius: var(--sw-r-pill); background: var(--dv-warning-soft); color: var(--au-warn-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-bold); font-variant-numeric: tabular-nums; white-space: nowrap; }
    .cnt.info { background: var(--dv-accent-soft); color: var(--dv-accent-text); }
    .cnt.bad { background: var(--dv-danger-soft); color: var(--dv-danger); }
    .quiet { display: inline-flex; align-items: center; gap: 8px; min-block-size: 36px; font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--au-ok-text); }
    .quiet .ic { font-size: var(--sw-fs-lg); }
    /* round 2 loop 1 (impeccable harden): a widget's "not available now" is a tinted field with its retry, not a grey line in an empty card */
    .unavail { display: flex; align-items: center; gap: 10px; min-block-size: 52px; padding: 10px 14px; border-radius: var(--sw-r-lg); background: color-mix(in srgb, var(--dv-text) 5%, transparent); font-size: var(--sw-fs-base); font-weight: var(--sw-fw-semibold); color: var(--dv-text-2); }
    .unavail .btn { margin-inline-start: auto; }
    .skel { display: flex; flex-direction: column; gap: 10px; }
    .mut { color: var(--dv-text-3); font-size: var(--sw-fs-sm); }
    .note { font-size: var(--sw-fs-sm); color: var(--dv-text-2); }
    /* where stuck */
    .rooms { flex-wrap: wrap; }
    .rc small { display: inline-grid; place-items: center; min-inline-size: 18px; block-size: 18px; padding-inline: 5px; box-sizing: border-box; margin-inline-start: 8px; border-radius: var(--sw-r-pill); background: color-mix(in srgb, var(--dv-text) 8%, transparent); color: var(--dv-text-2); font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-bold); font-variant-numeric: tabular-nums; }
    .rc[aria-pressed='true'] small { background: color-mix(in srgb, currentColor 18%, transparent); color: inherit; }
    .tree { display: flex; flex-direction: column; gap: 2px; }
    .place { display: grid; grid-template-columns: minmax(0, 1fr) 110px auto; align-items: center; gap: 12px; }
    .tree .row { box-sizing: border-box; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px; min-block-size: 40px; padding-inline: 8px 12px; border-radius: var(--sw-r-lg); color: var(--dv-text); font-size: var(--sw-fs-base); text-decoration: none; }
    .tree .row { transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease); }
    .tree .row:active { transform: scale(0.99); }
    .tree .row:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: -2px; }
    .tree .row.l0 .nm { font-weight: var(--sw-fw-bold); }
    .tree .row.l1 { padding-inline-start: 28px; color: var(--dv-text-2); }
    .tree .row.l2 { padding-inline-start: 48px; color: var(--dv-text-2); }
    .tree .row .n { color: var(--dv-accent-text); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .tree .row .nm { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .track { display: flex; block-size: 6px; border-radius: var(--sw-r-pill); background: var(--dv-surface-3); overflow: hidden; }
    .track span { background: var(--dv-warning); }
    .why { display: flex; flex-wrap: wrap; gap: 4px 10px; padding-inline-start: 8px; margin-block: -2px 4px; font-size: var(--sw-fs-xs); color: var(--dv-text-3); }
    .why span { display: inline-flex; align-items: center; gap: 4px; }
    .dot { inline-size: 6px; block-size: 6px; border-radius: 50%; flex: none; background: var(--dv-offline); display: inline-block; }
    .dot.bad { background: var(--sw-danger); }
    .dot.warn { background: var(--sw-warning); }
    .dot.acc { background: var(--dv-accent); }
    .dot.ok { background: var(--sw-success); }
    .dot.pur { background: var(--sw-purple); }
    /* handler load */
    .crows { display: flex; flex-direction: column; }
    .crow { display: grid; grid-template-columns: auto minmax(0, 1.4fr) auto auto; gap: 12px; align-items: center; padding: 6px; min-block-size: 56px; border-block-end: 1px solid var(--dv-border); color: inherit; text-decoration: none; font-size: var(--sw-fs-md); }
    .crow:last-child { border-block-end: 0; }
    .crow { transition: background-color var(--sw-t-fast) var(--sw-ease); }
    .crow:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: -2px; }
    .crow b { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; font-weight: var(--sw-fw-bold); }
    .crow .nm small { display: block; color: var(--dv-text-3); font-size: var(--sw-fs-xs); }
    .av { display: inline-grid; place-items: center; flex: none; inline-size: 36px; block-size: 36px; border-radius: 50%; font-weight: 800; font-size: var(--sw-fs-sm); background: var(--dv-accent-soft); color: var(--dv-accent-text); }
    .av.ext { color: var(--au-warn-text); background: var(--dv-warning-soft); }
    .st { display: flex; gap: 0; }
    .cell { font-size: var(--sw-fs-md); color: var(--dv-text); font-variant-numeric: tabular-nums; min-inline-size: 58px; text-align: center; }
    .cell small { display: none; font-size: var(--sw-fs-xs); color: var(--dv-text-3); }
    .cell.bad { color: var(--dv-danger); font-weight: var(--sw-fw-bold); }
    .cell.warn { color: var(--au-warn-text); font-weight: var(--sw-fw-bold); }
    .ldc { min-inline-size: 70px; display: grid; justify-items: center; gap: 3px; }
    .ldc small { font-size: var(--sw-fs-xs); color: var(--dv-text-3); }
    .load { display: inline-flex; gap: 3px; align-items: center; }
    .load i { inline-size: 14px; block-size: 6px; border-radius: var(--sw-r-pill); background: var(--dv-surface-3); }
    .load i.on { background: var(--dv-accent); }
    .load i.hot { background: var(--dv-danger); }
    /* POLISH-CONTROL-297: the column heads of the handler table one step up from the smallest size (the audit's 10 px tier) */
    .hhead { display: grid; grid-template-columns: 36px minmax(0, 1.4fr) auto auto; gap: 12px; padding-inline: 6px; font-size: var(--sw-fs-xs); color: var(--dv-text-2); }
    .hhead .st span { min-inline-size: 58px; text-align: center; }
    .hhead .ldc { min-inline-size: 70px; text-align: center; }
    .chip.pur { background: color-mix(in srgb, var(--sw-purple) 16%, transparent); color: color-mix(in srgb, var(--sw-purple) 68%, var(--dv-text)); }
    .sect { display: flex; flex-direction: column; gap: 8px; }
    .sect > h4 { margin: 0; display: flex; align-items: center; gap: 8px; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--dv-text-2); }
    .sect > h4 .today { color: var(--dv-accent-text); }
    /* who waits for whom */
    .lanes { display: grid; gap: 8px; }
    a.blk { text-decoration: none; color: inherit; }
    .lane .bt b { display: flex; align-items: center; gap: 8px; font-size: var(--sw-fs-md); color: var(--dv-text); }
    .lane .bt small { display: flex; flex-wrap: wrap; gap: 2px 10px; }
    .lane .big { font-size: var(--sw-fs-3xl); font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; color: var(--dv-text); min-inline-size: 32px; text-align: center; }
    .lane .bi.me { background: var(--dv-accent-soft); color: var(--dv-accent-text); }
    .lane .bi.ext { background: color-mix(in srgb, var(--sw-purple) 16%, transparent); color: color-mix(in srgb, var(--sw-purple) 68%, var(--dv-text)); }
    /* rows: overdue and the agenda */
    .closedrows { display: flex; flex-direction: column; padding: 4px 0; }
    .closedrows .cr { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; align-items: center; gap: 6px 14px; min-block-size: 44px; padding: 6px 10px; color: var(--dv-text); font-size: var(--sw-fs-base); text-align: start; text-decoration: none; border-radius: var(--sw-r-lg); }
    .closedrows .cr + .cr { border-block-start: 1px solid var(--dv-border); }
    .closedrows .cr { transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease); }
    .closedrows .cr:active { transform: scale(0.99); }
    .closedrows .cr:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: -2px; }
    .closedrows .cr .num { font-variant-numeric: tabular-nums; direction: ltr; unicode-bidi: isolate; color: var(--dv-text-3); font-weight: var(--sw-fw-semibold); }
    .closedrows .cr b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .closedrows .cr b small { display: block; font-weight: var(--sw-fw-regular); color: var(--dv-text-2); overflow: hidden; text-overflow: ellipsis; }
    .closedrows .cr .who { color: var(--dv-text-2); white-space: nowrap; }
    .cwarn { display: inline-flex; align-items: center; gap: 6px; font-weight: var(--sw-fw-semibold); color: var(--au-warn-text); }
    .cwarn.bad { color: var(--dv-danger); }
    .back { color: var(--dv-text-3); }
    /* the department comparison */
    .rtbl { inline-size: 100%; border-collapse: collapse; font-size: var(--sw-fs-base); }
    .rtbl th { text-align: start; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--dv-text-2); padding: 6px 8px; border-block-end: 1px solid var(--dv-border); white-space: nowrap; }
    .rtbl td { padding: 10px 8px; border-block-end: 1px solid var(--dv-border); vertical-align: middle; font-variant-numeric: tabular-nums; }
    .rtbl tr:last-child td { border-block-end: 0; }
    .rtbl .num { text-align: center; }
    .rtbl td.bad { color: var(--dv-danger); font-weight: var(--sw-fw-bold); }
    .tl { display: inline-flex; align-items: center; gap: 5px; color: var(--dv-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; min-block-size: 32px; }
    @media (hover: hover) and (pointer: fine) {
      .tl:hover { text-decoration: underline; }
    }
    .dcards { display: none; }
    /* phase 3: how much was handled, opened vs closed, waiting for my approval, requests for quotation */
    .w > header .pseg { margin-inline-start: auto; flex: none; }
    .w > header .pseg + .fold { margin-inline-start: 4px; }
    .rtbl.tp td.who { font-weight: var(--sw-fw-semibold); max-inline-size: 0; inline-size: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .rtbl.tp td.mut { color: var(--dv-text-2); font-size: var(--sw-fs-sm); }
    .rtbl tfoot td { font-weight: var(--sw-fw-bold); border-block-start: 1px solid var(--dv-border-strong, var(--dv-border)); border-block-end: 0; }
    .net { font-size: var(--sw-fs-sm); color: var(--dv-text-2); }
    .bars { display: grid; gap: 6px; }
    .bars svg { inline-size: 100%; block-size: 132px; display: block; overflow: visible; }
    .bars .bo { fill: var(--dv-accent); }
    .bars .bc { fill: var(--dv-success, var(--sw-success)); }
    .bars .bl { font-size: var(--sw-fs-2xs); text-anchor: middle; fill: var(--dv-text-2); }
    .bars .ax { font-size: var(--sw-fs-2xs); text-anchor: middle; fill: var(--dv-text-3); }
    .bars .base { stroke: var(--dv-border); }
    .bars .lg { display: flex; gap: 14px; font-size: var(--sw-fs-xs); color: var(--dv-text-2); }
    .bars .lg span { display: inline-flex; align-items: center; gap: 5px; }
    .bars .lg i { inline-size: 10px; block-size: 10px; border-radius: var(--sw-r-2xs); display: inline-block; }
    .bars .lg i.o { background: var(--dv-accent); }
    .bars .lg i.c { background: var(--dv-success, var(--sw-success)); }
    .closedrows .cr .amt { font-weight: var(--sw-fw-bold); color: var(--dv-text); white-space: nowrap; }
    .closedrows .cr .tags { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 4px; }
    .closedrows .cr .tags .chip .ic { font-size: var(--sw-fs-xs); }
    .dcard.total { background: transparent; }
    /* phase 4: an instalment row - the title takes the line, the due chip and the amount the line under it (the card is a third wide) */
    .closedrows .cr[data-pay-row='instalment'] { grid-template-columns: auto minmax(0, 1fr) auto; }
    .closedrows .cr[data-pay-row='instalment'] .tags { grid-column: 2; grid-row: 2; justify-content: flex-start; align-items: center; gap: 8px; }
    .closedrows .cr[data-pay-row='instalment'] .back { grid-column: 3; grid-row: 1 / span 2; }
    .vh { position: absolute !important; inline-size: 1px; block-size: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    /* OVERVIEWFIT-297 (owner rule: a control screen never scrolls on a desktop; owner option א): on a desktop (.paged, set from
       TicketsOverview.pagedMq) the screen takes the window's height; the widgets keep their order and grid spans and are cut into pages
       of two rows that fill what is left under the numbers row; the pages sit side by side in a track that snaps page by page (the
       pager, a swipe, a trackpad, the keyboard focus). A long widget scrolls inside its own card. Elsewhere .wb is transparent and the
       page scrolls as before (tablet, phone, a short window). */
    .wb { display: contents; }
    .page.paged { block-size: 100%; min-block-size: 0; box-sizing: border-box; padding-block-end: 0; }
    .paged .wpages { flex: 1 1 auto; min-block-size: 420px; display: grid; grid-auto-flow: column; grid-auto-columns: 100%; overflow-x: auto; overflow-y: hidden; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; margin-inline: -36px; outline: none; }
    .paged .wpages::-webkit-scrollbar { display: none; }
    .paged .pg { box-sizing: border-box; min-inline-size: 0; min-block-size: 0; padding: 2px 36px 22px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: var(--dv-gap-lg, 18px); scroll-snap-align: start; scroll-snap-stop: always; }
    .paged .pg > .w { min-block-size: 0; overflow: hidden; }
    /* PAGING-SETTING-2439: the long lists scroll - one page of every widget, rows of a fixed height, the track scrolls vertically */
    .paged.scrolls .wpages { overflow-x: hidden; overflow-y: auto; scroll-snap-type: none; overscroll-behavior-y: contain; scrollbar-width: thin; }
    .paged.scrolls .pg { grid-template-rows: none; grid-auto-rows: minmax(300px, 38vh); scroll-snap-align: none; }
    .paged .pg > .w.folded { align-self: start; }
    .paged .w > .wb { flex: 1 1 auto; min-block-size: 0; display: flex; flex-direction: column; gap: 12px; overflow-y: auto; overscroll-behavior-y: contain; scrollbar-width: thin; margin-inline: -6px; padding-inline: 6px; padding-block-end: 14px; -webkit-mask-image: linear-gradient(to bottom, #000 calc(100% - 18px), transparent); mask-image: linear-gradient(to bottom, #000 calc(100% - 18px), transparent); }
    /* break-ui: a reference number never splits over two lines in a third-wide card */
    .closedrows .cr .num { white-space: nowrap; }
    .paged .wgrid.top > .w { max-block-size: 30vh; overflow: hidden; }
    .paged .wgrid.top > .w > .wb { flex: 1 1 auto; min-block-size: 0; overflow-y: auto; scrollbar-width: thin; display: flex; flex-direction: column; gap: 12px; }
    /* many departments: one row that scrolls sideways (the controls row never grows into the widgets' room) */
    .paged .dh-det { flex-wrap: nowrap; }
    .paged .dh-det .depts { flex: 0 1 auto; min-inline-size: 0; overflow-x: auto; scrollbar-width: none; }
    .paged .dh-det .depts.over:dir(rtl) { --_mask: linear-gradient(to left, transparent, #000 28px); -webkit-mask-image: var(--_mask); mask-image: var(--_mask); }
    .paged .dh-det .depts.over:dir(ltr) { --_mask: linear-gradient(to right, transparent, #000 28px); -webkit-mask-image: var(--_mask); mask-image: var(--_mask); }
    .paged .dh-det .amb { white-space: nowrap; }
    .pager { display: inline-flex; align-items: center; gap: 2px; flex: none; }
    .pager .pgb { all: unset; box-sizing: border-box; display: grid; place-items: center; inline-size: 34px; block-size: 34px; border-radius: 50%; color: var(--dv-text-2); cursor: pointer; }
    .pager .pgb .ic { font-size: var(--sw-fs-lg); }
    .pager .pgb.next .ic { transform: scaleX(-1); }
    .pager:dir(ltr) .pgb.prev .ic { transform: scaleX(-1); }
    .pager:dir(ltr) .pgb.next .ic { transform: none; }
    .pager .pgb { transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1), background-color 140ms ease; }
    .pager .pgb:active:not([disabled]) { transform: scale(0.94); }
    /* mobile-native: a large touch screen (an iPad Pro in landscape) also gets the pages - no tap flash, no double-tap delay, no label selection */
    .pager .pgb, .pager .pd { touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
    .pager .pgb[disabled] { opacity: 0.35; cursor: default; }
    .pager .pds { display: inline-flex; align-items: center; }
    .pager .pd { all: unset; box-sizing: border-box; display: grid; place-items: center; min-inline-size: 24px; block-size: 34px; padding-inline: 2px; cursor: pointer; }
    .pager .pd i { display: block; inline-size: 8px; block-size: 8px; border-radius: var(--sw-r-pill); background: var(--dv-border-strong, var(--dv-text-3)); transition: inline-size 180ms cubic-bezier(0.23, 1, 0.32, 1), background-color 180ms ease; }
    .pager .pd.alert i { background: var(--dv-danger); }
    .pager .pd[aria-current='page'] i { inline-size: 22px; background: var(--dv-accent); }
    @media (hover: hover) and (pointer: fine) {
      .pager .pgb:hover:not([disabled]) { background: var(--dv-surface-3); color: var(--dv-text); }
      .pager .pd:hover i { background: var(--dv-text-2); }
      .pager .pd[aria-current='page']:hover i { background: var(--dv-accent); }
    }
    .pager .pgb:focus-visible, .pager .pd:focus-visible { outline: 2px solid var(--dv-focus); outline-offset: 2px; border-radius: var(--sw-r-pill); }
    .pager .pgn { font-size: var(--sw-fs-sm); color: var(--dv-text-2); font-weight: var(--sw-fw-semibold); min-inline-size: 30px; text-align: center; }
    @media (pointer: coarse) {
      .pager .pgb { inline-size: 44px; block-size: 44px; }
      .pager .pd { block-size: 44px; }
    }
    @media (max-width: 1180px) {
      .wgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 767px) {
      .amb, .hide-ph { display: none; }
      /* the phone: two departments a line, a long name ends in an ellipsis (the keys and their labels through sw-segmented's parts) */
      .dh-det .depts { inline-size: 100%; }
      .depts > sw-segmented { --sw-seg-wrap: wrap; --sw-seg-key-flex: 1 1 calc(50% - 2px); --sw-seg-key-pad: 6px; --sw-seg-radius: var(--sw-r-xl); flex: 1 1 auto; max-inline-size: 100%; }
      .depts > sw-segmented::part(key) { min-inline-size: 0; overflow: hidden; }
      .depts > sw-segmented::part(label) { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dh-det .grow { display: none; }
      .offline-top { margin: 0 -14px -10px; padding: 8px 14px; }
      .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      .kpi { padding: 12px 14px; }
      .wgrid { grid-template-columns: minmax(0, 1fr); gap: 12px; }
      .w.wide, .w.full { grid-column: auto; }
      .w { padding: 14px 14px 12px; }
      .w > header .q { display: none; }
      .w > header .fold { inline-size: 44px; block-size: 44px; margin-block: -6px; }
      .place { grid-template-columns: minmax(0, 1fr) auto; }
      .place .track { display: none; }
      .rooms { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: -14px; padding-inline: 14px; }
      .hhead { display: none; }
      .crow { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'av nm ld' 'av st st'; row-gap: 4px; padding-block: 10px; }
      .crow .av { grid-area: av; }
      .crow .nm { grid-area: nm; }
      .crow .ldc { grid-area: ld; }
      .crow .st { grid-area: st; display: flex; gap: 16px; }
      .cell { min-inline-size: 0; text-align: start; display: inline-flex; gap: 4px; align-items: baseline; font-size: var(--sw-fs-base); }
      .cell small { display: inline; font-size: var(--sw-fs-xs); }
      .closedrows .cr { grid-template-columns: auto minmax(0, 1fr) auto; }
      .closedrows .cr .who { display: none; }
      .rtbl { display: none; }
      .dcards { display: flex; flex-direction: column; gap: 8px; }
      .dcard { display: flex; flex-direction: column; gap: 6px; padding: 10px 12px; border-radius: var(--sw-r-lg); background: var(--dv-surface); border: 1px solid var(--dv-border); color: inherit; text-decoration: none; min-block-size: 44px; }
      .dcard .nums { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: var(--sw-fs-sm); color: var(--dv-text-2); }
      .dcard .nums em { font-style: normal; font-weight: var(--sw-fw-bold); color: var(--dv-text); font-variant-numeric: tabular-nums; }
      .bars svg { block-size: 110px; }
      .closedrows .cr.ap { grid-template-columns: auto minmax(0, 1fr) auto; }
      .closedrows .cr.ap .back, .closedrows .cr.rq .back { display: none; }
      .closedrows .cr.rq { grid-template-columns: auto minmax(0, 1fr); }
      .closedrows .cr.rq .tags { grid-column: 2; justify-content: flex-start; }
      .closedrows .cr[data-pay-row] .back { display: none; }
      .w > header .pseg { --sw-seg-h: 36px; }
    }
    @media (pointer: coarse) {
      .tree .row, .closedrows .cr, .tl { min-block-size: 44px; }
    }
    /* POLISH-CONTROL-297: hover is for fine pointers only - a touch never leaves a tile, a row or the fold button lit */
    @media (hover: hover) and (pointer: fine) {
      .kpi:hover { border-color: var(--dv-border-strong, var(--dv-border)); box-shadow: var(--dv-shadow-2); }
      .w > header .fold:hover { background: var(--dv-surface-3); color: var(--dv-text); }
      .tree .row:hover { background: color-mix(in srgb, var(--dv-text) 6%, transparent); }
      .crow:hover { background: var(--dv-surface-2); }
      .closedrows .cr:hover { background: var(--dv-surface-3); }
    }
    @media (prefers-reduced-motion: reduce) {
      .w > header .fold .ic { transition: none; }
      .kpi, .tree .row, .crow, .closedrows .cr, .w > header .fold { transition: none; }
      .pager .pd i, .pager .pgb { transition: none; }
    }
  `,ra];w([be({attribute:!1})],v.prototype,"route",2);w([b()],v.prototype,"screen",2);w([b()],v.prototype,"module",2);w([b()],v.prototype,"meta",2);w([b()],v.prototype,"data",2);w([b()],v.prototype,"dept",2);w([b()],v.prototype,"rfqs",2);w([b()],v.prototype,"rfqFailed",2);w([b()],v.prototype,"details",2);w([b()],v.prototype,"vendorIds",2);w([b()],v.prototype,"handled",2);w([b()],v.prototype,"approval",2);w([b()],v.prototype,"reason",2);w([b()],v.prototype,"folded",2);w([b()],v.prototype,"allOverdue",2);w([b()],v.prototype,"offline",2);w([b()],v.prototype,"lastOk",2);w([b()],v.prototype,"now",2);w([b()],v.prototype,"phone",2);w([b()],v.prototype,"yesterday",2);w([b()],v.prototype,"summary",2);w([b()],v.prototype,"summaryFailed",2);w([b()],v.prototype,"period",2);w([b()],v.prototype,"expanded",2);w([b()],v.prototype,"payments",2);w([b()],v.prototype,"paymentsFailed",2);w([b()],v.prototype,"paged",2);w([b()],v.prototype,"pageIdx",2);v=w([$e("tickets-overview")],v);export{v as TicketsOverview};
