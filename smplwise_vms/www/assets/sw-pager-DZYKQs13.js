import{n as d,E as c,a as u,A as h,d8 as s,b as v,q as b}from"./index-CW9WyD-c.js";var g=Object.defineProperty,m=Object.getOwnPropertyDescriptor,i=(e,a,o,n)=>{for(var t=n>1?void 0:n?m(a,o):a,l=e.length-1,p;l>=0;l--)(p=e[l])&&(t=(n?p(a,o,t):p(t))||t);return n&&t&&g(a,o,t),t};let r=class extends u{constructor(){super(...arguments),this.page=1,this.pages=1,this.label=""}go(e){const a=Math.min(Math.max(1,e),this.pages);a!==this.page&&this.dispatchEvent(new CustomEvent("page-change",{detail:{page:a},bubbles:!0,composed:!0}))}render(){if(this.pages<=1)return h;const e=Math.min(Math.max(1,this.page),this.pages);return v`<nav role="navigation" aria-label=${this.label?`${s("pages")}, ${this.label}`:s("pages")} data-pager>
        <span style="display:inline-flex;align-items:center;gap:var(--sw-s-1)">
          <button type="button" data-pager-prev aria-label=${s("prev")} title=${s("prev")} ?disabled=${e<=1} @click=${()=>this.go(e-1)}><span class="key"><sw-icon name="chevronBack" size=${16}></sw-icon></span></button>
          <span class="at" aria-live="polite" aria-label=${s("pageOf",{n:e,m:this.pages})} data-pager-at>${e} / ${this.pages}</span>
          <button type="button" data-pager-next aria-label=${s("next")} title=${s("next")} ?disabled=${e>=this.pages} @click=${()=>this.go(e+1)}><span class="key"><sw-icon name="chevron" size=${16}></sw-icon></span></button>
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
      pointer-events: none; /* the area of the first key reaches under it */
    }
    /* PAGER-TOUCH-2850: the button is what is pressed: never smaller than a pointer needs (32), nor than a finger needs (44) where a finger is
       likely. The key that is drawn (.key) keeps its size, and the button takes no more room than the key: a larger one made the row of the
       pager higher, and a screen that fits its window no longer did. What is over the key goes up and towards the number between the keys,
       never down or out: there it counts as content that is cut off, in a list whose last line is the pager */
    button {
      --key: var(--sw-ctl-h-md);
      --press: max(var(--sw-s-8), var(--key));
      display: grid;
      align-items: end;
      justify-items: start;
      flex: none;
      inline-size: var(--press);
      block-size: var(--press);
      margin: 0;
      margin-block-start: calc(var(--key) - var(--press));
      margin-inline-end: calc(var(--key) - var(--press));
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-text-2);
      cursor: pointer;
    }
    .at + button {
      justify-items: end;
      margin-inline: calc(var(--key) - var(--press)) 0;
    }
    .key {
      box-sizing: border-box;
      display: grid;
      place-items: center;
      inline-size: var(--key);
      block-size: var(--key);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      transition: background-color var(--sw-t-fast) ease, color var(--sw-t-fast) ease, transform var(--sw-t-fast) var(--sw-ease);
    }
    button:active:not(:disabled) .key {
      transform: scale(0.97);
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    button:focus-visible {
      outline: none;
    }
    button:focus-visible .key {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (hover: hover) and (pointer: fine) {
      button:hover:not(:disabled) .key {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    @media (pointer: coarse), (max-width: 68.75em) {
      button {
        --press: max(var(--sw-check-touch), var(--key));
      }
    }
    @media (pointer: coarse) {
      button {
        --key: var(--sw-ctl-h-lg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .key {
        transition: none;
      }
    }
  `;i([c({type:Number})],r.prototype,"page",2);i([c({type:Number})],r.prototype,"pages",2);i([c()],r.prototype,"label",2);r=i([b("sw-pager")],r);
