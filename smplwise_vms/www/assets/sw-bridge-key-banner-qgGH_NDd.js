import{a as d,G as c,H as l,I as f,A as m,b,j as x,k as g,m as h}from"./index-CSdXvlLn.js";import{g as v,b as p}from"./bridge-key-ff2nEDYI.js";import"./sw-logo-art-PLtEZJxU.js";var u=Object.defineProperty,y=Object.getOwnPropertyDescriptor,w=(r,a,i,n)=>{for(var e=n>1?void 0:n?y(a,i):a,t=r.length-1,o;t>=0;t--)(o=r[t])&&(e=(n?o(a,i,e):o(e))||e);return n&&e&&u(a,i,e),e};let s=class extends d{constructor(){super(...arguments),this.show=!1}connectedCallback(){super.connectedCallback(),!(!c()||l()||!f("system.configure"))&&v().then(r=>this.show=r?.show===!0).catch(()=>this.show=!1)}render(){return this.show?b`<div class="bar" role="alert" data-bridge-key-banner><sw-icon name="warning" size=${16}></sw-icon><span>${p("bannerText")}</span>
      <a href="#/system/notifications">${p("bannerOpen")}</a><a href="#/system/setup">${p("bannerContacts")}</a></div>`:m}};s.styles=x`
    :host {
      display: block;
    }
    .bar {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px 12px;
      margin: 12px 24px 0;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft, var(--sw-warning-soft));
      color: var(--sw-danger-text, var(--sw-warning-text));
      font-size: var(--sw-fs-sm);
    }
    .bar span {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    a {
      color: inherit;
      font-weight: var(--sw-fw-medium);
    }
    @media (min-width: 768px) {
      .bar {
        padding-inline-end: calc(86px + var(--sw-corner-extra, 0px));
      }
    }
    @media (max-width: 767px) {
      .bar {
        margin: 8px 12px 0;
        padding-inline-end: 92px;
      }
    }
  `;w([g()],s.prototype,"show",2);s=w([h("sw-bridge-key-banner")],s);export{s as SwBridgeKeyBanner};
