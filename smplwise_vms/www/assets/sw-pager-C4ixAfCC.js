import{n as d,E as c,a as u,A as v,d7 as s,b,q as g}from"./index-D41VHIkH.js";var h=Object.defineProperty,m=Object.getOwnPropertyDescriptor,n=(e,a,o,i)=>{for(var t=i>1?void 0:i?m(a,o):a,l=e.length-1,p;l>=0;l--)(p=e[l])&&(t=(i?p(a,o,t):p(t))||t);return i&&t&&h(a,o,t),t};let r=class extends u{constructor(){super(...arguments),this.page=1,this.pages=1,this.label=""}go(e){const a=Math.min(Math.max(1,e),this.pages);a!==this.page&&this.dispatchEvent(new CustomEvent("page-change",{detail:{page:a},bubbles:!0,composed:!0}))}render(){if(this.pages<=1)return v;const e=Math.min(Math.max(1,this.page),this.pages);return b`<nav role="navigation" aria-label=${this.label?`${s("pages")}, ${this.label}`:s("pages")} data-pager>
        <span style="display:inline-flex;align-items:center;gap:var(--sw-s-1)">
          <button type="button" data-pager-prev aria-label=${s("prev")} title=${s("prev")} ?disabled=${e<=1} @click=${()=>this.go(e-1)}><sw-icon name="chevronBack" size=${16}></sw-icon></button>
          <span class="at" aria-live="polite" aria-label=${s("pageOf",{n:e,m:this.pages})} data-pager-at>${e} / ${this.pages}</span>
          <button type="button" data-pager-next aria-label=${s("next")} title=${s("next")} ?disabled=${e>=this.pages} @click=${()=>this.go(e+1)}><sw-icon name="chevron" size=${16}></sw-icon></button>
        </span>
      </nav>`}};r.styles=d`
    :host {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    :host([hidden]) {
      display: none;
    }
    .at {
      min-inline-size: 3.5em;
      text-align: center;
      unicode-bidi: isolate;
      direction: ltr;
    }
    /* PAGER-TOUCH-2850: a key is never smaller than a pointer needs (32), nor than a finger needs (44) where a finger is likely */
    button {
      --key: max(var(--sw-s-8), var(--sw-ctl-h-md));
      display: grid;
      place-items: center;
      flex: none;
      inline-size: var(--key);
      block-size: var(--key);
      padding: 0;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      cursor: pointer;
      transition: background-color var(--sw-t-fast) ease, color var(--sw-t-fast) ease, transform var(--sw-t-fast) var(--sw-ease);
    }
    button:active:not(:disabled) {
      transform: scale(0.97);
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      button:hover:not(:disabled) {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    @media (pointer: coarse), (max-width: 68.75em) {
      button {
        --key: max(var(--sw-check-touch), var(--sw-ctl-h-lg));
      }
    }
    @media (prefers-reduced-motion: reduce) {
      button {
        transition: none;
      }
    }
  `;n([c({type:Number})],r.prototype,"page",2);n([c({type:Number})],r.prototype,"pages",2);n([c()],r.prototype,"label",2);r=n([g("sw-pager")],r);
