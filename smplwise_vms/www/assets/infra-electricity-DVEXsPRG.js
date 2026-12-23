const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as u}from"./sw-logo-art-PLtEZJxU.js";import{s as w}from"./settings-tree-MuC2-CKq.js";import{a as C,K as $,eT as _,eU as E,eV as v,eW as f,z as x,eX as P,O as k,b as n,eb as d,A as h,eY as O,eZ as A,e_ as T,am as M,e$ as R,f0 as z,n as I,E as S,o as g,q as L}from"./index-BaZ-K5CK.js";import{s as N,u as U}from"./static-DDP2tE7F.js";import{i as D,a as F}from"./infra-pages-CtfyK8_f.js";import{b as q}from"./bubble-chrome-aDJzch-z.js";import"./meters-page-base-BjQtQ5JO.js";import"./day-key-CpLUamnv.js";import"./pad-CImDeuHV.js";import"./styles-0DxOXiVX.js";import"./if-defined-Crw8bJAZ.js";import"./sw-place-tree-C7VeH8eY.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-Cs0ZWY0I.js";import"./confirm-dialog-DCEZ-TdM.js";import"./fixtures-rIShTeHU.js";import"./sw-pager-DvlVGewz.js";var V=Object.defineProperty,Y=Object.getOwnPropertyDescriptor,p=(e,t,i,r)=>{for(var s=r>1?void 0:r?Y(t,i):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,i,s):l(s))||s);return r&&s&&V(t,i,s),s};const m=()=>R.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:z.includes(e.id)}));function j(e){const t=e[1]==="electricity"?e[2]:void 0;return m().find(i=>i.id===t)?.id??"meters"}const b=!1,B=b;let c=class extends C{constructor(){super(...arguments),this.bubbleSkin=new $(this),this.route=null,this.access=_(),this.mockupMark=null,this.tabsMode=new E(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=v(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),f(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||B||b||!this.access.view||(this.touched=!0,u(()=>import("./start-Bpzwkrxp.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,w(null,!0)}))}loadControl(){this.pageError="",u(()=>import("./control-page-DhriRJ9z.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=x(e),this.requestUpdate()})}pages(){return m().filter(e=>!e.money||this.access.bills)}render(){const e=this.route,t=j(e?.segments??[]),i=m().find(a=>a.id===t),r=P("infra.electricity",this.pages().map(a=>({id:a.id,label:a.label,href:`#/infra/electricity/${a.id}`})),k());let s;if(!this.access.view||i.money&&!this.access.bills)s=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(i.tag))this.pageError||this.loadControl(),s=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(i.tag))s=n`<sw-state-panel icon="bolt" state="empty" heading=${d("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const a=N(i.tag);s=U`<${a} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${a}>`}const o=D(this.tabsMode.value,r.length);this.pagesChip=o?F(d("עמודים"),r,t,a=>M(`/infra/electricity/${a}`)):null;const l=o?h:n`<sw-tabs .items=${r} .active=${t} .variant=${O("infra.electricity")} data-infra-pages></sw-tabs>`,y=A.find(a=>a.id==="electricity")?.label??d("מוני חשמל");return n`<sw-page heading=${y} data-infra-page="electricity">${this.mockupMark}${l===h?h:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t}>${s}</div></sw-page>`}updated(){this.pagesChip?T(this,this.pagesChip):f(this)}};c.styles=[I`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      inline-size: 100%;
    }
    sw-page {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-inline-size: 0;
    }
    .body {
      min-inline-size: 0;
    }
    .body > * {
      display: block;
    }
    /* NOSCROLL-297 (owner rule: a control screen fits the viewport on a desktop): the meters page takes the height left under the tab
       rows; its table (or cards) and the areas tree scroll inside their own boxes (screens/electricity/page-meters.ts). The other pages
       (accounts, bills, customers) are documents and keep the page scroll. */
    .body[data-page='control'] {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
    }
    .body[data-page='control'] > * {
      flex: 1 1 auto;
    }
    @media (min-width: 900px) {
      .body[data-page='meters'] {
        flex: 1 1 auto;
        min-block-size: 0;
        display: flex;
        flex-direction: column;
      }
      .body[data-page='meters'] > * {
        flex: 1 1 auto;
        min-block-size: 0;
        display: flex;
        flex-direction: column;
      }
    }
  `,q];p([S({attribute:!1})],c.prototype,"route",2);p([g()],c.prototype,"access",2);p([g()],c.prototype,"mockupMark",2);c=p([L("infra-electricity")],c);export{c as InfraElectricity,j as pageOf};
