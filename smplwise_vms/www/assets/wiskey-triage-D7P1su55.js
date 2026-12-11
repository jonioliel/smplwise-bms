import{a as g,G as w,b as o,db as b,ah as d,j as m,z as f,m as h}from"./index-CSdXvlLn.js";import{m as c,t}from"./wk-triage-panel-WuWydmY7.js";import"./sw-logo-art-PLtEZJxU.js";import"./access-status-QCGct5mH.js";import"./wiskey-format-COkMs-j2.js";import"./wiskey-CwfzF3Jz.js";var y=Object.defineProperty,$=Object.getOwnPropertyDescriptor,u=(a,r,n,s)=>{for(var e=s>1?void 0:s?$(r,n):r,l=a.length-1,p;l>=0;l--)(p=a[l])&&(e=(s?p(r,n,e):p(e))||e);return s&&e&&y(r,n,e),e};let i=class extends g{constructor(){super(...arguments),this.route=null}get tab(){return this.route?.segments[1]==="alerts"?"alerts":"conflicts"}render(){return w()&&!c(d)?o`<sw-page heading=${t.title}><sw-state-panel state="forbidden" heading=${t.title} hint=${t.readOnly} data-wkt-forbidden></sw-state-panel></sw-page>`:o`<sw-page heading=${t.title} subheading=${t.subtitle} wide>
      <wk-triage-panel mode="full" .tab=${this.tab} @wkt-tab=${a=>b(`/wiskey/${a.detail.tab}`)}></wk-triage-panel>
    </sw-page>`}};i.styles=m`
    :host {
      display: block;
    }
  `;u([f({attribute:!1})],i.prototype,"route",2);i=u([h("wiskey-triage")],i);export{i as WiskeyTriage};
