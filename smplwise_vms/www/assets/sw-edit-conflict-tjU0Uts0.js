import{n as c,E as d,o as w,a as u,bk as s,b as a,A as p,q as v}from"./index-DMovrgfE.js";var f=Object.defineProperty,m=Object.getOwnPropertyDescriptor,i=(e,t,n,l)=>{for(var r=l>1?void 0:l?m(t,n):t,h=e.length-1,b;h>=0;h--)(b=e[h])&&(r=(l?b(t,n,r):b(r))||r);return l&&r&&f(t,n,r),r};const g=60;let o=class extends u{constructor(){super(...arguments),this.theirs=[],this.both=[],this.disabled=!1,this.refused=!1,this.whole=!1}choice(e,t){const n=t==="mine"?e.mine:e.now;return a`<button type="button" data-take=${t} ?disabled=${this.disabled} @click=${()=>this.dispatchEvent(new CustomEvent("choose",{detail:{key:e.key,whose:t}}))}>
      <small>${t==="mine"?s("מה שבחרתם"):s("מה שנשמר")}</small><span dir="auto">${n||s("ריק")}</span></button>`}render(){const e=this.refused&&!this.both.length;return!this.theirs.length&&!this.both.length&&!e?a`<div role="status"></div>`:a`<div role="status"><div class="box ${this.whole?"whole":""}">
      ${this.theirs.length?a`<p data-changed-by-other>${s("מישהו אחר שינה בינתיים:")} ${this.theirs.map(t=>`${t.label}: ${t.now||s("ריק")}`).join(". ")}</p>`:p}
      ${e?a`<p data-save-again>${s("השינויים שלכם עוד לא נשמרו. לחצו שוב על שמירה.")}</p>`:p}
      ${this.both.map(t=>a`<div class="pick" role="group" aria-label=${t.label} data-conflict=${t.key}>
        <p>${s('גם אתם וגם מישהו אחר שיניתם את "{what}". מה לשמור?',{what:t.label})}</p>${this.choice(t,"now")}${this.choice(t,"mine")}</div>`)}
      ${this.both.some(t=>Math.max(t.mine.length,t.now.length)>g)?a`<button type="button" class="more" data-whole aria-expanded=${this.whole} @click=${()=>this.whole=!this.whole}>${this.whole?s("לקצר"):s("להציג הכול")}</button>`:p}</div></div>`}};o.styles=c`
    :host { display: block; min-inline-size: 0; }
    .box { display: grid; gap: var(--sw-s-2); padding: var(--sw-s-3); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    p { margin: 0; overflow-wrap: anywhere; }
    .pick { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: var(--sw-s-2); }
    .pick > p { grid-column: 1 / -1; font-weight: var(--sw-fw-semibold); }
    button { display: grid; align-content: start; gap: var(--sw-s-1); min-block-size: var(--sw-ctl-h-md); padding: var(--sw-s-2) var(--sw-s-3); border: thin solid var(--sw-border-strong, var(--sw-border)); border-radius: var(--sw-r-md); background: var(--sw-surface); color: inherit; font: inherit; text-align: start; cursor: pointer; }
    button small { color: var(--sw-text-2); font-size: inherit; }
    button span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; }
    .whole button span { display: block; }
    .more { justify-self: start; border-color: transparent; background: none; color: var(--sw-accent-text, var(--sw-accent)); }
    @media (hover: hover) { button:hover:not(:disabled) { border-color: var(--sw-accent); } }
    button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-s-1); }
    button:disabled { opacity: 0.55; cursor: default; }
    @media (pointer: coarse) { button { min-block-size: var(--sw-touch); } }
  `;i([d({attribute:!1})],o.prototype,"theirs",2);i([d({attribute:!1})],o.prototype,"both",2);i([d({type:Boolean})],o.prototype,"disabled",2);i([d({type:Boolean})],o.prototype,"refused",2);i([w()],o.prototype,"whole",2);o=i([v("sw-edit-conflict")],o);
