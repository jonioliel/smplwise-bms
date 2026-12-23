import{a as g,z as $,A as l,b as a,n as x,E as h,o as f,q as y}from"./index-UZF2dixE.js";import{u as z}from"./customers-CrYEnADJ.js";import{r as k}from"./residents-styles-lCWkppOI.js";import{t as s}from"./customer-card-fmT7OOCK.js";import{m as _}from"./routes-BLytbgvI.js";import{c as w,b as C,t as O,d as q}from"./turnover-liYcue0I.js";import{m as v,a as E,w as I,d as u,o as b}from"./words-B-UIbsGG.js";import"./sw-logo-art-PLtEZJxU.js";import"./elec-format-B2jkk-j4.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./unit-name-CbKp7hrk.js";import"./doors-BgBEfcrL.js";var H=Object.defineProperty,F=Object.getOwnPropertyDescriptor,d=(e,t,n,i)=>{for(var o=i>1?void 0:i?F(t,n):t,m=e.length-1,c;m>=0;m--)(c=e[m])&&(o=(i?c(t,n,o):c(o))||o);return i&&o&&H(t,n,o),o};let r=class extends g{constructor(){super(...arguments),this.unitId="",this.hrefOf=()=>"",this.tight=!0,this.manages=!1,this.turning="",this.data=null,this.error="",this.seq=0,this.frame=0,this.seen=null,this.full=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.plan()),this.mo=new MutationObserver(()=>this.plan()),this.parentElement&&(this.ro.observe(this.parentElement),this.mo.observe(this.parentElement,{childList:!0,subtree:!0}))}disconnectedCallback(){this.ro?.disconnect(),this.mo?.disconnect(),cancelAnimationFrame(this.frame),super.disconnectedCallback()}willUpdate(e){e.has("unitId")&&this.load()}updated(){this.plan()}async load(){const e=++this.seq;if(this.data=null,this.error="",this.full=0,this.turning="",!!this.unitId)try{const t=await z(this.unitId);e===this.seq&&(this.data=t)}catch(t){e===this.seq&&(this.error=$(t))}}plan(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.fit())}fit(){const e=this.parentElement?.querySelector("tenants-resident-card")?.shadowRoot??null;e&&e!==this.seen&&this.mo?.observe(e,{childList:!0,subtree:!0}),this.seen=e;const t=e?.querySelector(".rcard");if(!this.data?.customer||!this.offsetHeight)return;if(this.tight||(this.full=this.offsetHeight),!t){this.parentElement?.querySelector('sw-state-panel[state="loading"]')||(this.tight=!1);return}const n=[...t.children],i=getComputedStyle(t),o=n.reduce((c,p)=>c+Math.max(p.offsetHeight,p.scrollHeight),0)+(Number.parseFloat(i.rowGap)||0)*Math.max(0,n.length-1)+(Number.parseFloat(i.paddingTop)||0)*2,m=t.clientHeight+this.offsetHeight-o;this.tight=this.full?m<this.full:!1}figures(e){const t=e.meters[0],n=e.customer,i=e.use.power;return a`<dl>
      ${e.bills?a`<div><dt>${e.bills.late?s("לתשלום, חלק באיחור"):s("לתשלום")}</dt><dd class=${e.bills.late?"late":""} data-owed><bdi>${v(e.bills.to_pay)}</bdi></dd></div>
        <div><dt>${s("חשבונות פתוחים")}</dt><dd>${e.bills.open}</dd></div>`:l}
      ${i?a`<div><dt>${s("חשמל, {month}",{month:E(i.ends_on)})}</dt><dd>${I(i.amount)} ${s("קוט״ש")}</dd></div>`:l}
      ${t?a`<div class="of-meter"><dt>${e.meters.length>1?s("מונים, {n}",{n:e.meters.length}):s("מונה")}</dt><dd><a class="link" data-meter href=${_(t,n?.billing?.id)} title=${s('לדף המונה "{meter}"',{meter:t.name})}>${t.name}</a></dd></div>`:l}
    </dl>`}earlier(e){const t=e.before;return t?a`<p class="before" data-before title=${t.name}>${t.starts_on?s("לפני כן: {name}, {from} עד {to}",{name:b(t.name),from:u(t.starts_on),to:u(t.ends_on)}):s("לפני כן: {name}, עד {to}",{name:b(t.name),to:u(t.ends_on)})}</p>`:l}render(){const e=this.data;if(this.error)return a`<div class="well" role="status"><sw-icon name="warning" size="16"></sw-icon><div class="tx"><small title=${this.error}>${s("הלקוח של היחידה לא נטען")}</small></div>
      <button type="button" class="pill mini" @click=${()=>void this.load()}>${s("לנסות שוב")}</button></div>`;if(!e)return a`<div class="well" aria-busy="true"><div class="tx"><small>${s("טוען את הלקוח של היחידה")}</small></div></div>`;const t=e.customer;if(!t)return a`<div class="well" data-no-customer><sw-icon name="user" size="16"></sw-icon><div class="tx"><small>${s("אין לקוח ביחידה הזו")}</small></div></div>${this.earlier(e)}`;const{also:n}=e;return a`${this.tight?a`<div class="lines">${this.line(t,n.length?"":"sum")}${n.map(i=>this.line(i))}</div>`:a`<section class="who" data-customer=${t.id} aria-label=${s("הלקוח של היחידה")}>
        ${t.kind==="company"?a`<span class="face" aria-hidden="true"><sw-icon name="building" size="20"></sw-icon></span>`:a`<sw-avatar decorative name=${t.name} size="40"></sw-avatar>`}
        <div class="nm"><small>${t.billing?s("הלקוח של היחידה · לקוח {n}",{n:t.billing.customer_number}):s("הלקוח של היחידה")}</small><b title=${t.name}>${t.name}</b></div>
        <a class="pill" href=${this.hrefOf(t.id)}>${s("לכרטיס הלקוח")}</a>${this.figures(e)}
        ${w(this.manages)?a`<div class="turn">${C(()=>this.turning=t.id,!0)}</div>`:l}</section>${n.map(i=>this.line(i,"also"))}${this.earlier(e)}`}
      ${O({unitId:this.unitId,customerId:this.turning,close:i=>{this.turning="",i&&(this.load(),this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})))}})}`}line(e,t=""){const n=t==="sum"?this.data?.bills:null;return a`<div class="one"><a class="well line" href=${this.hrefOf(e.id)} data-customer=${e.id} title=${s("לכרטיס הלקוח של {name}",{name:e.name})}><sw-icon name=${e.kind==="company"?"building":"user"} size="18"></sw-icon>
      <div class="tx"><b>${e.name}</b>${t==="also"?a`<small>${e.billing?s("גם ביחידה הזו · לקוח {n}",{n:e.billing.customer_number}):s("גם ביחידה הזו")}</small>`:l}</div>
      ${n?a`<span class="sum ${n.late?"late":""}">${s("לתשלום {sum}",{sum:v(n.to_pay)})}</span>`:l}<sw-icon name="chevron" size="16"></sw-icon></a>
      ${w(this.manages)?q(e.name,()=>this.turning=e.id):l}</div>`}};r.styles=[k,x`
    :host { flex: none; inline-size: auto; }
    .who { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); }
    .face { display: grid; place-items: center; inline-size: var(--sw-s-10); block-size: var(--sw-s-10); border-radius: 50%; background: var(--sw-surface); color: var(--sw-accent-text); }
    .nm { min-inline-size: 0; line-height: 1.3; }
    .nm small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .nm b { display: block; font-size: var(--sw-fs-md); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    dl { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(calc(var(--sw-s-10) * 2.6), 1fr)); gap: var(--sw-s-2); margin: 0; }
    /* a meter has a free name: a line of its own, and a second one when it is long */
    .of-meter { grid-column: 1 / -1; display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .of-meter dt { flex: none; }
    .of-meter dd { min-inline-size: 0; white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .turn { grid-column: 1 / -1; display: flex; justify-content: flex-end; }
    .who sw-avatar { background: var(--sw-surface); border-radius: 50%; }
    dt { font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow-wrap: anywhere; }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    dd.late { color: var(--sw-danger-text); }
    a.link { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; }
    .before { flex: none; margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    :host { gap: var(--sw-s-1h); }
    .line { background: var(--sw-accent-soft); color: inherit; text-decoration: none; padding-block: var(--sw-s-1h); }
    .line sw-icon { flex: none; color: var(--sw-accent-text); }
    .lines { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); min-inline-size: 0; }
    .one { display: flex; align-items: center; gap: var(--sw-s-1h); flex: none; min-inline-size: 0; }
    .lines .one { flex: 1 1 calc(50% - var(--sw-s-1h)); }
    .one .line { flex: 1; min-inline-size: 0; }
    .swap { flex: none; }
    .line .sum { flex: none; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .line .sum.late { color: var(--sw-danger-text); }
    a.line:focus-visible { outline-offset: calc(-1 * var(--sw-focus-w)); }
    @media (max-width: 56.1875em) { a.line, .who .pill, .swap { min-block-size: var(--sw-touch-desktop); box-sizing: border-box; } }
  `];d([h()],r.prototype,"unitId",2);d([h({attribute:!1})],r.prototype,"hrefOf",2);d([h({type:Boolean,reflect:!0})],r.prototype,"tight",2);d([h({type:Boolean})],r.prototype,"manages",2);d([f()],r.prototype,"turning",2);d([f()],r.prototype,"data",2);d([f()],r.prototype,"error",2);r=d([y("customer-unit-strip")],r);export{r as CustomerUnitStrip};
