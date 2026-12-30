import{n as p,E as d,a as h,b as u,A as v,q as m}from"./index-XmBryr4V.js";import{f as b}from"./residents-logic-C7d_-1Ay.js";import{f as x,F as g,a as $}from"./floor-fit-Evopw_ng.js";import{t}from"./doors-B4tsXx2n.js";import{u as w}from"./unit-name-BPnnGxOX.js";var k=Object.defineProperty,y=Object.getOwnPropertyDescriptor,l=(e,o,r,i)=>{for(var s=i>1?void 0:i?y(o,r):o,a=e.length-1,c;a>=0;a--)(c=e[a])&&(s=(i?c(o,r,s):c(s))||s);return i&&s&&k(o,r,s),s};let n=class extends h{constructor(){super(...arguments),this.structure=null,this.reach=new Map,this.name="",this.selected="",this.floor="",this.fit=new g(this)}fire(e,o){this.dispatchEvent(new CustomEvent(e,{detail:{id:o},bubbles:!0,composed:!0}))}reachText(e){return e==="app"?t("טלפון מצומד"):e==="wa"?t("וואטסאפ בלבד"):e==="none"?t("ללא ערוץ קשר"):t("אין דיירים")}render(){const e=b(this.structure),o=e.reduce((r,i)=>r+i.units.length,0);return e.length?u`<div class="b" role="group" aria-label=${t("תמונת הבניין לפי ערוץ קשר")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${t("{f} קומות · {u} יחידות",{f:e.length,u:o})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${this.fit.plan(this.structure,e).map((r,i)=>{const s=e[i];return u`<div class="fl" data-floor=${s.id} data-lines=${r.lines>1?r.lines:v} style=${$(r)}>
          <button type="button" class="fno" aria-pressed=${s.id===this.floor?"true":"false"} aria-label=${t("קומה {name}",{name:s.name})} title=${s.name}
            @click=${()=>this.fire("floor-pick",s.id)}>${s.level}</button>
          <div class="us">${s.units.length?s.units.map((a,c)=>{const f=this.reach.get(a.id)?.reach??"empty";return u`<button type="button" class="u" data-unit=${a.id} data-s=${f} data-kind=${a.kind} aria-current=${a.id===this.selected?"true":"false"}
                  aria-label=${t("{unit}, {floor}, {reach}",{unit:w(a),floor:s.name,reach:this.reachText(f)})} title=${`${w(a)} · ${this.reachText(f)}`}
                  @click=${()=>this.fire("unit-pick",a.id)}><span>${r.fits?r.texts[c]:""}</span></button>`}):u`<span class="u" data-s="empty" aria-hidden="true"></span>`}</div>
        </div>`})}
      </div>
      <div class="ground" aria-hidden="true">${t("כניסה")}</div>
    </div>${v}`:u`<p class="none">${t("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`}};n.styles=[x,p`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .fno { flex: none; inline-size: var(--sw-s-8); border-radius: var(--sw-r-sm); background: transparent; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    .fno[aria-pressed='true'] { color: var(--sw-accent-text); background: var(--sw-accent-soft); }
    .u {
      position: relative; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden;
      white-space: nowrap; text-overflow: clip;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u:active, .fno:active { transform: scale(0.94); }
    .u:focus-visible, .fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='app'] { background: color-mix(in srgb, var(--sw-accent) 24%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='wa'] { background: color-mix(in srgb, var(--sw-success) 28%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='none'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); color: var(--sw-text-3); } /* around the cell: inside it the dashes stood on the number */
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
  `];l([d({attribute:!1})],n.prototype,"structure",2);l([d({attribute:!1})],n.prototype,"reach",2);l([d()],n.prototype,"name",2);l([d()],n.prototype,"selected",2);l([d()],n.prototype,"floor",2);n=l([m("tenants-residents-picture")],n);
