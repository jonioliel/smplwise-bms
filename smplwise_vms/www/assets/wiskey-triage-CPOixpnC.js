import{a as g,O as w,b as o,dE as d,at as b,n as m,E as f,q as h}from"./index-DPJXFNu7.js";import{m as c,t}from"./wk-triage-panel-Cb9ASi92.js";import"./sw-logo-art-PLtEZJxU.js";import"./wiskey-technical-ESKQZ5Pq.js";import"./access-status-CvVZddd6.js";import"./wiskey-format-D7WWO-Sq.js";import"./wiskey-DvErwlfp.js";var y=Object.defineProperty,$=Object.getOwnPropertyDescriptor,u=(a,r,n,s)=>{for(var e=s>1?void 0:s?$(r,n):r,p=a.length-1,l;p>=0;p--)(l=a[p])&&(e=(s?l(r,n,e):l(e))||e);return s&&e&&y(r,n,e),e};let i=class extends g{constructor(){super(...arguments),this.route=null}get tab(){return this.route?.segments[1]==="alerts"?"alerts":"conflicts"}render(){return w()&&!c(b)?o`<sw-page heading=${t.title}><sw-state-panel state="forbidden" heading=${t.title} hint=${t.readOnly} data-wkt-forbidden></sw-state-panel></sw-page>`:o`<sw-page heading=${t.title} subheading=${t.subtitle} wide>
      <wk-triage-panel mode="full" .tab=${this.tab} @wkt-tab=${a=>d(`/wiskey/${a.detail.tab}`)}></wk-triage-panel>
    </sw-page>`}};i.styles=m`
    :host {
      display: block;
    }
  `;u([f({attribute:!1})],i.prototype,"route",2);i=u([h("wiskey-triage")],i);export{i as WiskeyTriage};
