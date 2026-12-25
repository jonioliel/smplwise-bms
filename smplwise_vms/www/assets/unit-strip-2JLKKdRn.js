import{a as g,z as $,A as l,b as i,n as x,E as u,o as f,q as y}from"./index-B5i57skQ.js";import{u as z}from"./customers-DQW0F-OO.js";import{r as k}from"./residents-styles-CH9-wExy.js";import{t as s}from"./customer-card-OC-LxM4x.js";import{s as _}from"./meters-access-iL8sKM0Q.js";import{m as q}from"./routes-vp--Ut8g.js";import{b as C,t as E,c as O}from"./turnover-C9fgX_Zq.js";import{m as w,c as I,w as H,d as h,o as v}from"./doors-RRosUk7E.js";import"./sw-logo-art-PLtEZJxU.js";import"./elec-format-B-UwqozE.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./unit-name-UEuA2pa1.js";var S=Object.defineProperty,F=Object.getOwnPropertyDescriptor,d=(e,t,n,a)=>{for(var r=a>1?void 0:a?F(t,n):t,m=e.length-1,c;m>=0;m--)(c=e[m])&&(r=(a?c(t,n,r):c(r))||r);return a&&r&&S(t,n,r),r};let o=class extends g{constructor(){super(...arguments),this.unitId="",this.hrefOf=()=>"",this.tight=!0,this.turning="",this.data=null,this.error="",this.seq=0,this.frame=0,this.seen=null,this.number=null,this.full=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.plan()),this.mo=new MutationObserver(()=>this.plan()),this.parentElement&&(this.ro.observe(this.parentElement),this.mo.observe(this.parentElement,{childList:!0,subtree:!0}))}disconnectedCallback(){this.ro?.disconnect(),this.mo?.disconnect(),cancelAnimationFrame(this.frame),super.disconnectedCallback()}willUpdate(e){e.has("unitId")&&this.load()}updated(){this.plan()}async load(){const e=++this.seq;if(this.data=null,this.error="",this.full=0,this.turning="",!!this.unitId)try{const t=await z(this.unitId);e===this.seq&&(this.data=t)}catch(t){e===this.seq&&(this.error=$(t))}}plan(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.fit())}fit(){const e=this.parentElement?.querySelector("tenants-resident-card")?.shadowRoot??null;e&&e!==this.seen&&this.mo?.observe(e,{childList:!0,subtree:!0}),this.seen=e;const t=e?.querySelector("new-number-bills")??null;t&&t!==this.number&&this.ro?.observe(t),this.number=t;const n=e?.querySelector(".rcard");if(!this.data?.customer||!this.offsetHeight)return;if(this.tight||(this.full=this.offsetHeight),!n){this.parentElement?.querySelector('sw-state-panel[state="loading"]')||(this.tight=!1);return}if(Number(e?.host instanceof HTMLElement?e.host.dataset.fit:0)>0){this.tight=!0;return}const a=[...n.children],r=getComputedStyle(n),m=a.reduce((b,p)=>b+Math.max(p.offsetHeight,p.scrollHeight),0)+(Number.parseFloat(r.rowGap)||0)*Math.max(0,a.length-1)+(Number.parseFloat(r.paddingTop)||0)*2,c=n.clientHeight+this.offsetHeight-m;this.tight=this.full?c<this.full:!1}figures(e){const t=e.meters[0],n=e.customer,a=e.use.power;return i`<dl>
      ${e.bills?i`<div><dt>${e.bills.late?s("לתשלום, חלק באיחור"):s("לתשלום")}</dt><dd class=${e.bills.late?"late":""} data-owed><bdi>${w(e.bills.to_pay)}</bdi></dd></div>
        <div><dt>${s("חשבונות פתוחים")}</dt><dd>${e.bills.open}</dd></div>`:l}
      ${a?i`<div><dt>${s("חשמל, {month}",{month:I(a.ends_on)})}</dt><dd>${H(a.amount)} ${s("קוט״ש")}</dd></div>`:l}
      ${t?i`<div class="of-meter"><dt>${e.meters.length>1?s("מונים, {n}",{n:e.meters.length}):s("מונה")}</dt><dd>${_(t.utility)?i`<a class="link" data-meter href=${q(t,n?.billing?.id)} title=${s('לדף המונה "{meter}"',{meter:t.name})}>${t.name}</a>`:i`<span title=${t.name}>${t.name}</span>`}</dd></div>`:l}
    </dl>`}earlier(e){const t=e.before;return t?i`<p class="before" data-before title=${t.name}>${t.starts_on?s("לפני כן: {name}, {from} עד {to}",{name:v(t.name),from:h(t.starts_on),to:h(t.ends_on)}):s("לפני כן: {name}, עד {to}",{name:v(t.name),to:h(t.ends_on)})}</p>`:l}render(){const e=this.data;if(this.error)return i`<div class="well" role="status"><sw-icon name="warning" size="16"></sw-icon><div class="tx"><small title=${this.error}>${s("הלקוח של היחידה לא נטען")}</small></div>
      <button type="button" class="pill mini" @click=${()=>void this.load()}>${s("לנסות שוב")}</button></div>`;if(!e)return i`<div class="well" aria-busy="true"><div class="tx"><small>${s("טוען את הלקוח של היחידה")}</small></div></div>`;const t=e.customer;if(!t)return i`<div class="well" data-no-customer><sw-icon name="user" size="16"></sw-icon><div class="tx"><small>${s("אין לקוח ביחידה הזו")}</small></div></div>${this.earlier(e)}`;const{also:n}=e;return i`${this.tight?i`<div class="lines">${this.line(t,n.length?"":"sum")}${n.map(a=>this.line(a))}</div>`:i`<section class="who" data-customer=${t.id} aria-label=${s("הלקוח של היחידה")}>
        ${t.kind==="company"?i`<span class="face" aria-hidden="true"><sw-icon name="building" size="20"></sw-icon></span>`:i`<sw-avatar decorative name=${t.name} size="40"></sw-avatar>`}
        <div class="nm"><small>${t.billing?s("הלקוח של היחידה · לקוח {n}",{n:t.billing.customer_number}):s("הלקוח של היחידה")}</small><b title=${t.name}>${t.name}</b></div>
        <a class="pill" href=${this.hrefOf(t.id)}>${s("לכרטיס הלקוח")}</a>${this.figures(e)}
        ${e.turns.includes(t.id)?i`<div class="turn">${C(()=>this.turning=t.id,!0)}</div>`:l}</section>${n.map(a=>this.line(a,"also"))}${this.earlier(e)}`}
      ${E({unitId:this.unitId,customerId:this.turning,close:a=>{this.turning="",a&&(this.load(),this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})))}})}`}line(e,t=""){const n=t==="sum"?this.data?.bills:null;return i`<div class="one"><a class="well line" href=${this.hrefOf(e.id)} data-customer=${e.id} title=${s("לכרטיס הלקוח של {name}",{name:e.name})}><sw-icon name=${e.kind==="company"?"building":"user"} size="18"></sw-icon>
      <div class="tx"><b>${e.name}</b>${t==="also"?i`<small>${e.billing?s("גם ביחידה הזו · לקוח {n}",{n:e.billing.customer_number}):s("גם ביחידה הזו")}</small>`:l}</div>
      ${n?i`<span class="sum ${n.late?"late":""}">${s("לתשלום {sum}",{sum:w(n.to_pay)})}</span>`:l}<sw-icon name="chevron" size="16"></sw-icon></a>
      ${this.data?.turns.includes(e.id)?O(e.name,()=>this.turning=e.id):l}</div>`}};o.styles=[k,x`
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
  `];d([u()],o.prototype,"unitId",2);d([u({attribute:!1})],o.prototype,"hrefOf",2);d([u({type:Boolean,reflect:!0})],o.prototype,"tight",2);d([f()],o.prototype,"turning",2);d([f()],o.prototype,"data",2);d([f()],o.prototype,"error",2);o=d([y("customer-unit-strip")],o);export{o as CustomerUnitStrip};
