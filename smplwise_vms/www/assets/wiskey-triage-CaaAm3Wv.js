import{a as g,O as w,b as o,dD as d,at as b,n as m,E as f,q as h}from"./index-BaZ-K5CK.js";import{m as c,t}from"./wk-triage-panel-DH4lz6E-.js";import"./sw-logo-art-PLtEZJxU.js";import"./wiskey-technical-Cg8EPa8t.js";import"./access-status-yUZkJWcv.js";import"./wiskey-format-WLYwCUj-.js";import"./wiskey-Bx09k-EX.js";var y=Object.defineProperty,$=Object.getOwnPropertyDescriptor,u=(a,r,n,s)=>{for(var e=s>1?void 0:s?$(r,n):r,p=a.length-1,l;p>=0;p--)(l=a[p])&&(e=(s?l(r,n,e):l(e))||e);return s&&e&&y(r,n,e),e};let i=class extends g{constructor(){super(...arguments),this.route=null}get tab(){return this.route?.segments[1]==="alerts"?"alerts":"conflicts"}render(){return w()&&!c(b)?o`<sw-page heading=${t.title}><sw-state-panel state="forbidden" heading=${t.title} hint=${t.readOnly} data-wkt-forbidden></sw-state-panel></sw-page>`:o`<sw-page heading=${t.title} subheading=${t.subtitle} wide>
      <wk-triage-panel mode="full" .tab=${this.tab} @wkt-tab=${a=>d(`/wiskey/${a.detail.tab}`)}></wk-triage-panel>
    </sw-page>`}};i.styles=m`
    :host {
      display: block;
    }
  `;u([f({attribute:!1})],i.prototype,"route",2);i=u([h("wiskey-triage")],i);export{i as WiskeyTriage};
