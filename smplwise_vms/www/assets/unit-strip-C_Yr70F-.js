import{a as $,z as x,A as l,b as i,n as y,E as h,o as f,q as z}from"./index-48_l-fRi.js";import{u as k}from"./customers-CiGVF4rO.js";import{r as _}from"./residents-styles-DAMAc9bA.js";import{t as s,m as q}from"./routes-CewYo9Dz.js";import{s as C}from"./meters-access-gJjuxDkJ.js";import{c as w,b as O,t as E,d as I}from"./turnover-DLf6smRi.js";import{m as v,c as H,w as S,d as u,o as b}from"./doors-D_SDvIpR.js";import"./sw-logo-art-PLtEZJxU.js";import"./elec-format-CPuPrMrj.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./unit-name-D1CUaGH9.js";var F=Object.defineProperty,A=Object.getOwnPropertyDescriptor,d=(t,e,a,n)=>{for(var r=n>1?void 0:n?A(e,a):e,m=t.length-1,c;m>=0;m--)(c=t[m])&&(r=(n?c(e,a,r):c(r))||r);return n&&r&&F(e,a,r),r};let o=class extends ${constructor(){super(...arguments),this.unitId="",this.hrefOf=()=>"",this.tight=!0,this.manages=!1,this.turning="",this.data=null,this.error="",this.seq=0,this.frame=0,this.seen=null,this.number=null,this.full=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.plan()),this.mo=new MutationObserver(()=>this.plan()),this.parentElement&&(this.ro.observe(this.parentElement),this.mo.observe(this.parentElement,{childList:!0,subtree:!0}))}disconnectedCallback(){this.ro?.disconnect(),this.mo?.disconnect(),cancelAnimationFrame(this.frame),super.disconnectedCallback()}willUpdate(t){t.has("unitId")&&this.load()}updated(){this.plan()}async load(){const t=++this.seq;if(this.data=null,this.error="",this.full=0,this.turning="",!!this.unitId)try{const e=await k(this.unitId);t===this.seq&&(this.data=e)}catch(e){t===this.seq&&(this.error=x(e))}}plan(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.fit())}fit(){const t=this.parentElement?.querySelector("tenants-resident-card")?.shadowRoot??null;t&&t!==this.seen&&this.mo?.observe(t,{childList:!0,subtree:!0}),this.seen=t;const e=t?.querySelector("new-number-bills")??null;e&&e!==this.number&&this.ro?.observe(e),this.number=e;const a=t?.querySelector(".rcard");if(!this.data?.customer||!this.offsetHeight)return;if(this.tight||(this.full=this.offsetHeight),!a){this.parentElement?.querySelector('sw-state-panel[state="loading"]')||(this.tight=!1);return}const n=[...a.children],r=getComputedStyle(a),m=n.reduce((g,p)=>g+Math.max(p.offsetHeight,p.scrollHeight),0)+(Number.parseFloat(r.rowGap)||0)*Math.max(0,n.length-1)+(Number.parseFloat(r.paddingTop)||0)*2,c=a.clientHeight+this.offsetHeight-m;this.tight=this.full?c<this.full:!1}figures(t){const e=t.meters[0],a=t.customer,n=t.use.power;return i`<dl>
      ${t.bills?i`<div><dt>${t.bills.late?s("לתשלום, חלק באיחור"):s("לתשלום")}</dt><dd class=${t.bills.late?"late":""} data-owed><bdi>${v(t.bills.to_pay)}</bdi></dd></div>
        <div><dt>${s("חשבונות פתוחים")}</dt><dd>${t.bills.open}</dd></div>`:l}
      ${n?i`<div><dt>${s("חשמל, {month}",{month:H(n.ends_on)})}</dt><dd>${S(n.amount)} ${s("קוט״ש")}</dd></div>`:l}
      ${e?i`<div class="of-meter"><dt>${t.meters.length>1?s("מונים, {n}",{n:t.meters.length}):s("מונה")}</dt><dd>${C(e.utility)?i`<a class="link" data-meter href=${q(e,a?.billing?.id)} title=${s('לדף המונה "{meter}"',{meter:e.name})}>${e.name}</a>`:i`<span title=${e.name}>${e.name}</span>`}</dd></div>`:l}
    </dl>`}earlier(t){const e=t.before;return e?i`<p class="before" data-before title=${e.name}>${e.starts_on?s("לפני כן: {name}, {from} עד {to}",{name:b(e.name),from:u(e.starts_on),to:u(e.ends_on)}):s("לפני כן: {name}, עד {to}",{name:b(e.name),to:u(e.ends_on)})}</p>`:l}render(){const t=this.data;if(this.error)return i`<div class="well" role="status"><sw-icon name="warning" size="16"></sw-icon><div class="tx"><small title=${this.error}>${s("הלקוח של היחידה לא נטען")}</small></div>
      <button type="button" class="pill mini" @click=${()=>void this.load()}>${s("לנסות שוב")}</button></div>`;if(!t)return i`<div class="well" aria-busy="true"><div class="tx"><small>${s("טוען את הלקוח של היחידה")}</small></div></div>`;const e=t.customer;if(!e)return i`<div class="well" data-no-customer><sw-icon name="user" size="16"></sw-icon><div class="tx"><small>${s("אין לקוח ביחידה הזו")}</small></div></div>${this.earlier(t)}`;const{also:a}=t;return i`${this.tight?i`<div class="lines">${this.line(e,a.length?"":"sum")}${a.map(n=>this.line(n))}</div>`:i`<section class="who" data-customer=${e.id} aria-label=${s("הלקוח של היחידה")}>
        ${e.kind==="company"?i`<span class="face" aria-hidden="true"><sw-icon name="building" size="20"></sw-icon></span>`:i`<sw-avatar decorative name=${e.name} size="40"></sw-avatar>`}
        <div class="nm"><small>${e.billing?s("הלקוח של היחידה · לקוח {n}",{n:e.billing.customer_number}):s("הלקוח של היחידה")}</small><b title=${e.name}>${e.name}</b></div>
        <a class="pill" href=${this.hrefOf(e.id)}>${s("לכרטיס הלקוח")}</a>${this.figures(t)}
        ${w(this.manages)?i`<div class="turn">${O(()=>this.turning=e.id,!0)}</div>`:l}</section>${a.map(n=>this.line(n,"also"))}${this.earlier(t)}`}
      ${E({unitId:this.unitId,customerId:this.turning,close:n=>{this.turning="",n&&(this.load(),this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})))}})}`}line(t,e=""){const a=e==="sum"?this.data?.bills:null;return i`<div class="one"><a class="well line" href=${this.hrefOf(t.id)} data-customer=${t.id} title=${s("לכרטיס הלקוח של {name}",{name:t.name})}><sw-icon name=${t.kind==="company"?"building":"user"} size="18"></sw-icon>
      <div class="tx"><b>${t.name}</b>${e==="also"?i`<small>${t.billing?s("גם ביחידה הזו · לקוח {n}",{n:t.billing.customer_number}):s("גם ביחידה הזו")}</small>`:l}</div>
      ${a?i`<span class="sum ${a.late?"late":""}">${s("לתשלום {sum}",{sum:v(a.to_pay)})}</span>`:l}<sw-icon name="chevron" size="16"></sw-icon></a>
      ${w(this.manages)?I(t.name,()=>this.turning=t.id):l}</div>`}};o.styles=[_,y`
    :host { flex: none; inline-size: auto; }
    .who { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); padding: var(--sw-s-3) var(--sw-s-3h); border-radius: var(--sw-r-md); background: var(--sw-accent-soft); }
    .face { display: grid; place-items: center; inline-size: var(--sw-s-10); block-size: var(--sw-s-10); border-radius: 50%; background: var(--sw-surface); color: var(--sw-accent-text); }
    .nm { min-inline-size: 0; line-height: 1.3; }
    .nm small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .nm b { display: block; font-size: var(--sw-fs-md); color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* a figure is never cut: one that needs more than its share takes it, and what has no room beside it goes to the next line */
    dl { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--sw-s-2); margin: 0; }
    dl > div { flex: 1 1 calc(var(--sw-s-10) * 2.6); }
    /* a meter has a free name: a line of its own, and a second one when it is long */
    dl > .of-meter { flex-basis: 100%; display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .of-meter dt { flex: none; }
    .of-meter dd { min-inline-size: 0; overflow: hidden; white-space: normal; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .turn { grid-column: 1 / -1; display: flex; justify-content: flex-end; }
    .who sw-avatar { background: var(--sw-surface); border-radius: 50%; }
    dt { font-size: var(--sw-fs-sm); color: var(--sw-text-2); overflow-wrap: anywhere; }
    dd { margin: 0; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); white-space: nowrap; }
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
  `];d([h()],o.prototype,"unitId",2);d([h({attribute:!1})],o.prototype,"hrefOf",2);d([h({type:Boolean,reflect:!0})],o.prototype,"tight",2);d([h({type:Boolean})],o.prototype,"manages",2);d([f()],o.prototype,"turning",2);d([f()],o.prototype,"data",2);d([f()],o.prototype,"error",2);o=d([z("customer-unit-strip")],o);export{o as CustomerUnitStrip};
