import{a as y,c0 as g,c1 as x,c3 as z,fA as k,c2 as $,c4 as E,fB as h,fo as w,fp as P,fC as m,b,bk as L,n as C,E as d,o as u,eO as v,q as O}from"./index-D41VHIkH.js";import"./sw-logo-art-PLtEZJxU.js";var A=Object.defineProperty,R=Object.getOwnPropertyDescriptor,i=(e,s,r,l)=>{for(var o=l>1?void 0:l?R(s,r):s,p=e.length-1,a;p>=0;p--)(a=e[p])&&(o=(l?a(s,r,o):a(o))||o);return l&&o&&A(s,r,o),o};const _=599,n=8;let t=class extends y{constructor(){super(...arguments),this.open=!1,this.anchor=null,this.heading="",this.sheet=!1,this.pos={left:0,top:0,up:!1,rtl:!0},this.entered=!1,this.onResize=()=>{this.open&&this.place()},this.onKey=e=>{if(this.open){if(e.key==="Escape"){if(!g(this,e))return;e.preventDefault(),e.stopPropagation(),this.close(!0);return}e.key==="Tab"&&this.sheet&&this.pop&&x(this)&&z(e,E(this.pop),$(),k(this))}},this.onOutside=e=>{const s=e.composedPath();this.pop&&s.includes(this.pop)||this.anchor&&s.includes(this.anchor)||this.close(!1)}}disconnectedCallback(){super.disconnectedCallback(),this.unlisten(),h(this,null),w(this,!1)}willUpdate(e){e.has("open")&&this.open&&(this.sheet=window.innerWidth<=_,this.entered=!1)}updated(e){if(e.has("open"))if(w(this,this.open,this.sheet?{}:P),this.open){m(this.layer,!0);const s=this.pop;s&&h(this,()=>[s,null]),this.place(),this.listen(),requestAnimationFrame(()=>{this.entered=!0,this.closeBtn?.focus({preventScroll:!0})})}else this.unlisten(),h(this,null),m(this.layer,!1)}place(){if(this.sheet||!this.anchor||!this.pop)return;const e=this.anchor.getBoundingClientRect(),s=this.pop.offsetWidth,r=this.pop.offsetHeight,l=window.innerWidth,o=window.innerHeight,p=getComputedStyle(this.anchor).direction==="rtl";let a=p?e.left:e.right-s;a=Math.max(n,Math.min(a,l-s-n));let c=e.bottom+n,f=!1;c+r>o-n&&e.top-n-r>=n&&(c=e.top-n-r,f=!0),c=Math.max(n,Math.min(c,o-r-n)),this.pos={left:a,top:c,up:f,rtl:p}}listen(){document.addEventListener("keydown",this.onKey,!0),document.addEventListener("pointerdown",this.onOutside,!0),window.addEventListener("resize",this.onResize),window.addEventListener("scroll",this.onResize,!0)}unlisten(){document.removeEventListener("keydown",this.onKey,!0),document.removeEventListener("pointerdown",this.onOutside,!0),window.removeEventListener("resize",this.onResize),window.removeEventListener("scroll",this.onResize,!0)}close(e){if(!this.open)return;const s=this.matches(":focus-within")||(this.shadowRoot?.activeElement??null)!==null;this.dispatchEvent(new CustomEvent("pop-close")),(e||s)&&this.anchor?.focus({preventScroll:!0})}render(){const e=this.pos,s=this.sheet?"":`left:${e.left}px;top:${e.top}px;transform-origin:${e.rtl?"0%":"100%"} ${e.up?"100%":"0%"}`;return b`<div class="layer ${this.sheet?"sheet":""} ${this.entered?"entered":""}" popover="manual" ?hidden=${!this.open} data-player-pop>
      ${this.sheet?b`<div class="scrim" data-pop-scrim @click=${()=>this.close(!0)}></div>`:""}
      <div class="pop" role="dialog" aria-modal=${this.sheet?"true":"false"} aria-label=${this.heading} style=${s}>
        <div class="hd">
          <h3>${this.heading}</h3>
          <button type="button" class="x" data-pop-close aria-label=${L("סגור")} @click=${()=>this.close(!0)}><sw-icon name="close" size=${18}></sw-icon></button>
        </div>
        <slot></slot>
      </div>
    </div>`}};t.styles=C`
    :host {
      display: contents;
    }
    .layer {
      /* the top layer's own [popover] look back to nothing (inset 0 / margin auto / border / Canvas colours) */
      position: fixed;
      inset: 0;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      inline-size: 100vw;
      block-size: 100dvh;
      max-inline-size: none;
      max-block-size: none;
      overflow: visible;
      pointer-events: none;
      z-index: 60;
      color: var(--sw-text);
    }
    /* closed: hidden in both cases (the Popover API hides a closed popover by itself; without the API the [hidden] rule does) */
    .layer[hidden] {
      display: none;
    }
    .scrim {
      position: absolute;
      inset: 0;
      background: var(--sw-overlay);
      pointer-events: auto;
      opacity: 0;
      transition: opacity 200ms ease;
    }
    .entered .scrim {
      opacity: 1;
    }
    .pop {
      position: absolute;
      box-sizing: border-box;
      inline-size: min(calc(var(--sw-s-1) * 80), calc(100vw - var(--sw-s-4)));
      max-block-size: calc(100dvh - var(--sw-s-4));
      overflow: auto;
      overscroll-behavior: contain;
      background: var(--sw-menu-surface);
      color: var(--sw-text);
      border: calc(var(--sw-s-1) * 0.25) solid var(--sw-menu-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      padding: var(--sw-s-4);
      display: grid;
      gap: var(--sw-s-3);
      font-size: var(--sw-fs-md);
      line-height: 1.45;
      pointer-events: auto;
      opacity: 0;
      transform: scale(0.96);
      transition: opacity 160ms ease, transform 180ms var(--sw-ease-out, cubic-bezier(0.23, 1, 0.32, 1));
    }
    .entered .pop {
      opacity: 1;
      transform: none;
    }
    .sheet .pop {
      inset-inline: 0;
      inset-block-end: 0;
      inline-size: 100%;
      max-block-size: min(86dvh, calc(100dvh - var(--sw-fire-room)));
      border-radius: var(--sw-r-xl) var(--sw-r-xl) 0 0;
      border-block-end: 0;
      padding-block-end: calc(var(--sw-s-4) + env(safe-area-inset-bottom, 0rem));
      transform: translateY(var(--sw-s-6));
    }
    .sheet.entered .pop {
      transform: none;
    }
    .hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-bold, 700);
      color: var(--sw-heading);
      letter-spacing: calc(var(--sw-s-1) * -0.05);
    }
    .x {
      inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
      margin: calc(var(--sw-s-1) * -2.5);
      margin-inline-start: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--sw-text-2);
      display: grid;
      place-items: center;
      cursor: pointer;
      flex: none;
    }
    @media (hover: hover) and (pointer: fine) {
      .x:hover {
        background: var(--sw-surface-2);
      }
    }
    .x:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: calc(var(--sw-s-1) * -0.5);
    }
    @media (prefers-reduced-motion: reduce) {
      .scrim,
      .pop {
        transition: none;
      }
    }
  `;i([d({type:Boolean,reflect:!0})],t.prototype,"open",2);i([d({attribute:!1})],t.prototype,"anchor",2);i([d()],t.prototype,"heading",2);i([u()],t.prototype,"sheet",2);i([u()],t.prototype,"pos",2);i([u()],t.prototype,"entered",2);i([v(".layer")],t.prototype,"layer",2);i([v(".pop")],t.prototype,"pop",2);i([v(".x")],t.prototype,"closeBtn",2);t=i([O("sw-player-pop")],t);export{t as SwPlayerPop};
