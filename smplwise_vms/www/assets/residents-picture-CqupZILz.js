import{n as f,E as c,a as w,b as l,A as p,q as m}from"./index-B5i57skQ.js";import{f as b}from"./residents-logic-C7d_-1Ay.js";import{t}from"./doors-RRosUk7E.js";import{u as v}from"./unit-name-UEuA2pa1.js";var h=Object.defineProperty,x=Object.getOwnPropertyDescriptor,n=(a,i,s,e)=>{for(var r=e>1?void 0:e?x(i,s):i,u=a.length-1,d;u>=0;u--)(d=a[u])&&(r=(e?d(i,s,r):d(r))||r);return e&&r&&h(i,s,r),r};let o=class extends w{constructor(){super(...arguments),this.structure=null,this.reach=new Map,this.name="",this.selected="",this.floor=""}fire(a,i){this.dispatchEvent(new CustomEvent(a,{detail:{id:i},bubbles:!0,composed:!0}))}reachText(a){return a==="app"?t("טלפון מצומד"):a==="wa"?t("וואטסאפ בלבד"):a==="none"?t("ללא ערוץ קשר"):t("אין דיירים")}render(){const a=b(this.structure),i=a.reduce((s,e)=>s+e.units.length,0);return a.length?l`<div class="b" role="group" aria-label=${t("תמונת הבניין לפי ערוץ קשר")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${t("{f} קומות · {u} יחידות",{f:a.length,u:i})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${a.map(s=>l`<div class="fl" data-floor=${s.id}>
          <button type="button" class="fno" aria-pressed=${s.id===this.floor?"true":"false"} aria-label=${t("קומה {name}",{name:s.name})} title=${s.name}
            @click=${()=>this.fire("floor-pick",s.id)}>${s.level}</button>
          ${s.units.length?s.units.map(e=>{const r=this.reach.get(e.id)?.reach??"empty";return l`<button type="button" class="u" data-unit=${e.id} data-s=${r} data-kind=${e.kind} aria-current=${e.id===this.selected?"true":"false"}
                  aria-label=${t("{unit}, {floor}, {reach}",{unit:v(e),floor:s.name,reach:this.reachText(r)})} title=${`${v(e)} · ${this.reachText(r)}`}
                  @click=${()=>this.fire("unit-pick",e.id)}><span>${e.label}</span></button>`}):l`<span class="u" data-s="empty" aria-hidden="true"></span>`}
        </div>`)}
      </div>
      <div class="ground" aria-hidden="true">${t("כניסה")}</div>
    </div>${p}`:l`<p class="none">${t("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`}};o.styles=f`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    .fl { display: flex; align-items: stretch; gap: var(--sw-s-1); flex: 1 1 0; min-block-size: 0; max-block-size: var(--sw-s-10); }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .fno { flex: none; inline-size: var(--sw-s-8); border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    .fno[aria-pressed='true'] { color: var(--sw-accent-text); background: var(--sw-accent-soft); }
    .u {
      position: relative; flex: 1 1 0; min-inline-size: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden;
      white-space: nowrap; text-overflow: clip;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u span { overflow: hidden; max-inline-size: 100%; }
    .u:active, .fno:active { transform: scale(0.94); }
    .u:focus-visible, .fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='app'] { background: color-mix(in srgb, var(--sw-accent) 24%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='wa'] { background: color-mix(in srgb, var(--sw-success) 28%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='none'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); color: var(--sw-text-3); }
    .u[data-s='empty'] { background: var(--sw-surface-3); color: var(--sw-text-3); }
    /* a vacant unit is a paler box, not a paler number (SMALL-FINDINGS-2810) */
    .u[data-kind='vacant'] { background: color-mix(in srgb, var(--sw-surface-3) 55%, var(--sw-surface)); }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .ground { flex: none; display: grid; place-items: center; block-size: var(--sw-s-4); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: 0 0 var(--sw-r-xs) var(--sw-r-xs); background: var(--sw-surface-3); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .none { margin: auto; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    @media (hover: hover) and (pointer: fine) {
      .u:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); }
      .fno:hover { background: var(--sw-hover-wash); }
    }
  `;n([c({attribute:!1})],o.prototype,"structure",2);n([c({attribute:!1})],o.prototype,"reach",2);n([c()],o.prototype,"name",2);n([c()],o.prototype,"selected",2);n([c()],o.prototype,"floor",2);o=n([m("tenants-residents-picture")],o);
