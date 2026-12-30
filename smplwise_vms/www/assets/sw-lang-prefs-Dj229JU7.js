import{n as v,o as d,a as g,cs as u,ct as c,cu as w,A as b,cv as i,b as f,q as x}from"./index-XmBryr4V.js";import"./sw-logo-art-PLtEZJxU.js";var m=Object.defineProperty,y=Object.getOwnPropertyDescriptor,p=(e,s,o,t)=>{for(var a=t>1?void 0:t?y(s,o):s,l=e.length-1,n;l>=0;l--)(n=e[l])&&(a=(t?n(s,o,a):n(a))||a);return t&&a&&m(s,o,a),a};const h={he:"עברית",en:"English"};let r=class extends g{constructor(){super(...arguments),this.busy=!1,this.failed=!1}async pick(e){const s=e.value;if(!(!u.includes(s)||s===c())){this.busy=!0,this.failed=!1;try{await w(s)}catch{this.failed=!0,e.value=c()}finally{this.busy=!1}}}render(){const e=c();return f`
      <div class="row">
        <label for="ui-lang">${i("שפת הממשק")}</label>
        <select id="ui-lang" data-my-ui-lang ?disabled=${this.busy} @change=${s=>void this.pick(s.target)}>
          ${u.map(s=>f`<option value=${s} lang=${s} ?selected=${e===s}>${h[s]}</option>`)}
        </select>
      </div>
      <p class="note" data-my-ui-lang-note>${i("חל על כל המסכים ועל כל מכשיר שבו נכנסים בחשבון הזה.")} ${i("הדף ייטען מחדש בשפה שנבחרה.")}</p>
      ${this.failed?f`<p class="err" role="alert" data-my-ui-lang-error>${i("השמירה נכשלה")}</p>`:b}
    `}};r.styles=v`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 44px;
    }
    label {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    select {
      min-block-size: 32px;
      max-inline-size: 60%;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    select:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .note {
      margin: 2px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      margin: 4px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
  `;p([d()],r.prototype,"busy",2);p([d()],r.prototype,"failed",2);r=p([x("sw-lang-prefs")],r);export{r as SwLangPrefs,h as UI_LANG_NAMES};
