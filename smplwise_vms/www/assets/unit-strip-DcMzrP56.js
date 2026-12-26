import{a as y,z,A as l,b as n,n as k,E as p,o as w,q as C}from"./index-C-dGBNbQ.js";import{u as _}from"./customers-DA3pUalY.js";import{r as q}from"./residents-styles-B4m3k3Tv.js";import{t as s}from"./customer-card-BhvIsgkz.js";import{s as E}from"./meters-access-DOGnVVXH.js";import{m as O}from"./routes-Bl74WBz1.js";import{b as I,t as B,c as R}from"./turnover-15AV8dXw.js";import{m as v,c as S,w as H,d as f,o as g}from"./doors-3u5himsS.js";import"./sw-logo-art-PLtEZJxU.js";import"./elec-format-DWCgbHUt.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./unit-name-SErA0Uns.js";var A=Object.defineProperty,F=Object.getOwnPropertyDescriptor,m=(e,t,a,i)=>{for(var r=i>1?void 0:i?F(t,a):t,d=e.length-1,c;d>=0;d--)(c=e[d])&&(r=(i?c(t,a,r):c(r))||r);return i&&r&&A(t,a,r),r};let o=class extends y{constructor(){super(...arguments),this.unitId="",this.hrefOf=()=>"",this.tight=!0,this.turning="",this.data=null,this.error="",this.seq=0,this.frame=0,this.seen=null,this.number=null,this.full=0}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>this.plan()),this.mo=new MutationObserver(()=>this.plan()),this.parentElement&&(this.ro.observe(this.parentElement),this.mo.observe(this.parentElement,{childList:!0,subtree:!0}))}disconnectedCallback(){this.ro?.disconnect(),this.mo?.disconnect(),cancelAnimationFrame(this.frame),super.disconnectedCallback()}willUpdate(e){e.has("unitId")&&this.load()}updated(){this.plan()}async load(){const e=++this.seq;if(this.data=null,this.error="",this.full=0,this.turning="",!!this.unitId)try{const t=await _(this.unitId);e===this.seq&&(this.data=t)}catch(t){e===this.seq&&(this.error=z(t))}}plan(){cancelAnimationFrame(this.frame),this.frame=requestAnimationFrame(()=>this.fit())}fit(){const e=this.parentElement?.querySelector("tenants-resident-card")?.shadowRoot??null;e&&e!==this.seen&&this.mo?.observe(e,{childList:!0,subtree:!0}),this.seen=e;const t=e?.querySelector("new-number-bills")??null;t&&t!==this.number&&this.ro?.observe(t),this.number=t;const a=e?.querySelector(".rcard");if(!this.data?.customer||!this.offsetHeight)return;if(this.tight||(this.full=this.getBoundingClientRect().height),!a){this.parentElement?.querySelector('sw-state-panel[state="loading"]')||(this.tight=!1);return}if(Number(e?.host instanceof HTMLElement?e.host.dataset.fit:0)>0){this.tight=!0;return}const i=h=>Number.parseFloat(h)||0,r=[...a.children].filter(h=>h.getClientRects().length),d=getComputedStyle(a),c=r.reduce((h,u)=>{const{marginTop:$,marginBottom:x}=getComputedStyle(u);return h+(u.scrollHeight>u.clientHeight+1?u.scrollHeight:u.getBoundingClientRect().height)+i($)+i(x)},i(d.paddingTop)+i(d.paddingBottom)+i(d.rowGap)*Math.max(0,r.length-1)),b=a.getBoundingClientRect().height+this.getBoundingClientRect().height-c;this.tight=this.full?b<this.full+(this.tight?1:0):!1}figures(e){const t=e.meters[0],a=e.customer,i=e.use.power;return n`<dl>
      ${e.bills?n`<div><dt>${e.bills.late?s("לתשלום, חלק באיחור"):s("לתשלום")}</dt><dd class=${e.bills.late?"late":""} data-owed><bdi>${v(e.bills.to_pay)}</bdi></dd></div>
        <div><dt>${s("חשבונות פתוחים")}</dt><dd>${e.bills.open}</dd></div>`:l}
      ${i?n`<div><dt>${s("חשמל, {month}",{month:S(i.ends_on)})}</dt><dd>${H(i.amount)} ${s("קוט״ש")}</dd></div>`:l}
      ${t?n`<div class="of-meter"><dt>${e.meters.length>1?s("מונים, {n}",{n:e.meters.length}):s("מונה")}</dt><dd>${E(t.utility)?n`<a class="link" data-meter href=${O(t,a?.billing?.id)} title=${s('לדף המונה "{meter}"',{meter:t.name})}>${t.name}</a>`:n`<span title=${t.name}>${t.name}</span>`}</dd></div>`:l}
    </dl>`}earlier(e){const t=e.before;return t?n`<p class="before" data-before title=${t.name}>${t.starts_on?s("לפני כן: {name}, {from} עד {to}",{name:g(t.name),from:f(t.starts_on),to:f(t.ends_on)}):s("לפני כן: {name}, עד {to}",{name:g(t.name),to:f(t.ends_on)})}</p>`:l}render(){const e=this.data;if(this.error)return n`<div class="well" role="status"><sw-icon name="warning" size="16"></sw-icon><div class="tx"><small title=${this.error}>${s("הלקוח של היחידה לא נטען")}</small></div>
      <button type="button" class="pill mini" @click=${()=>void this.load()}>${s("לנסות שוב")}</button></div>`;if(!e)return n`<div class="well" aria-busy="true"><div class="tx"><small>${s("טוען את הלקוח של היחידה")}</small></div></div>`;const t=e.customer;if(!t)return n`<div class="well" data-no-customer><sw-icon name="user" size="16"></sw-icon><div class="tx"><small>${s("אין לקוח ביחידה הזו")}</small></div></div>${this.earlier(e)}`;const{also:a}=e;return n`${this.tight?n`<div class="lines">${this.line(t,a.length?"":"sum")}${a.map(i=>this.line(i))}</div>`:n`<section class="who" data-customer=${t.id} aria-label=${s("הלקוח של היחידה")}>
        ${t.kind==="company"?n`<span class="face" aria-hidden="true"><sw-icon name="building" size="20"></sw-icon></span>`:n`<sw-avatar decorative name=${t.name} size="40"></sw-avatar>`}
        <div class="nm"><small>${t.billing?s("הלקוח של היחידה · לקוח {n}",{n:t.billing.customer_number}):s("הלקוח של היחידה")}</small><b title=${t.name}>${t.name}</b></div>
        <a class="pill" href=${this.hrefOf(t.id)}>${s("לכרטיס הלקוח")}</a>${this.figures(e)}
        ${e.turns.includes(t.id)?n`<div class="turn">${I(()=>this.turning=t.id,!0)}</div>`:l}</section>${a.map(i=>this.line(i,"also"))}${this.earlier(e)}`}
      ${B({unitId:this.unitId,customerId:this.turning,close:i=>{this.turning="",i&&(this.load(),this.dispatchEvent(new CustomEvent("customer-turned",{bubbles:!0,composed:!0})))}})}`}line(e,t=""){const a=t==="sum"?this.data?.bills:null;return n`<div class="one"><a class="well line" href=${this.hrefOf(e.id)} data-customer=${e.id} title=${s("לכרטיס הלקוח של {name}",{name:e.name})}><sw-icon name=${e.kind==="company"?"building":"user"} size="18"></sw-icon>
      <div class="tx"><b>${e.name}</b>${t==="also"?n`<small>${e.billing?s("גם ביחידה הזו · לקוח {n}",{n:e.billing.customer_number}):s("גם ביחידה הזו")}</small>`:l}</div>
      ${a?n`<span class="sum ${a.late?"late":""}">${s("לתשלום {sum}",{sum:v(a.to_pay)})}</span>`:l}<sw-icon name="chevron" size="16"></sw-icon></a>
      ${this.data?.turns.includes(e.id)?R(e.name,()=>this.turning=e.id):l}</div>`}};o.styles=[q,k`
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
  `];m([p()],o.prototype,"unitId",2);m([p({attribute:!1})],o.prototype,"hrefOf",2);m([p({type:Boolean,reflect:!0})],o.prototype,"tight",2);m([w()],o.prototype,"turning",2);m([w()],o.prototype,"data",2);m([w()],o.prototype,"error",2);o=m([C("customer-unit-strip")],o);export{o as CustomerUnitStrip};
