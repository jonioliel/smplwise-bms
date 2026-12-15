import{a as g,K as w,b as o,dl as d,al as b,n as f,E as m,q as h}from"./index-BTFdNnkN.js";import{m as c,t}from"./wk-triage-panel-Duf2s_78.js";import"./sw-logo-art-PLtEZJxU.js";import"./access-status-DHCFeqat.js";import"./wiskey-format-DDQbtj50.js";import"./wiskey-Dvw8oNI0.js";var y=Object.defineProperty,$=Object.getOwnPropertyDescriptor,u=(a,r,l,s)=>{for(var e=s>1?void 0:s?$(r,l):r,n=a.length-1,p;n>=0;n--)(p=a[n])&&(e=(s?p(r,l,e):p(e))||e);return s&&e&&y(r,l,e),e};let i=class extends g{constructor(){super(...arguments),this.route=null}get tab(){return this.route?.segments[1]==="alerts"?"alerts":"conflicts"}render(){return w()&&!c(b)?o`<sw-page heading=${t.title}><sw-state-panel state="forbidden" heading=${t.title} hint=${t.readOnly} data-wkt-forbidden></sw-state-panel></sw-page>`:o`<sw-page heading=${t.title} subheading=${t.subtitle} wide>
      <wk-triage-panel mode="full" .tab=${this.tab} @wkt-tab=${a=>d(`/wiskey/${a.detail.tab}`)}></wk-triage-panel>
    </sw-page>`}};i.styles=f`
    :host {
      display: block;
    }
  `;u([m({attribute:!1})],i.prototype,"route",2);i=u([h("wiskey-triage")],i);export{i as WiskeyTriage};
