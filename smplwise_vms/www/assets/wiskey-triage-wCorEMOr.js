import{a as g,K as w,b as o,dm as d,al as m,n as b,E as f,q as h}from"./index-CQh2j6WJ.js";import{m as c,t}from"./wk-triage-panel-BSX6NH4N.js";import"./sw-logo-art-PLtEZJxU.js";import"./wiskey-technical-D4VnunIo.js";import"./access-status-BbnYtDhT.js";import"./wiskey-format-CEeeryFi.js";import"./wiskey-YtUbZHNR.js";var y=Object.defineProperty,$=Object.getOwnPropertyDescriptor,u=(a,r,n,s)=>{for(var e=s>1?void 0:s?$(r,n):r,l=a.length-1,p;l>=0;l--)(p=a[l])&&(e=(s?p(r,n,e):p(e))||e);return s&&e&&y(r,n,e),e};let i=class extends g{constructor(){super(...arguments),this.route=null}get tab(){return this.route?.segments[1]==="alerts"?"alerts":"conflicts"}render(){return w()&&!c(m)?o`<sw-page heading=${t.title}><sw-state-panel state="forbidden" heading=${t.title} hint=${t.readOnly} data-wkt-forbidden></sw-state-panel></sw-page>`:o`<sw-page heading=${t.title} subheading=${t.subtitle} wide>
      <wk-triage-panel mode="full" .tab=${this.tab} @wkt-tab=${a=>d(`/wiskey/${a.detail.tab}`)}></wk-triage-panel>
    </sw-page>`}};i.styles=b`
    :host {
      display: block;
    }
  `;u([f({attribute:!1})],i.prototype,"route",2);i=u([h("wiskey-triage")],i);export{i as WiskeyTriage};
