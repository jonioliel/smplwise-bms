const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as u}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-DvgTgoSv.js";import{a as $,K as x,eU as E,eV as _,eW as v,eX as f,z as P,eY as k,O,b as n,ec as d,A as m,eZ as A,e_ as R,e$ as T,f0 as z,am as M,f1 as S,f2 as I,f3 as L,n as N,E as U,o as b,q as D}from"./index-C-dGBNbQ.js";import{s as F,u as q}from"./static-JqgtywjE.js";import{i as V,a as Y}from"./infra-pages-Bct3BqfH.js";import{b as j}from"./bubble-chrome-yaT0fW0T.js";import"./meters-page-base-WHZpGzq_.js";import"./format-Eb6WLxLB.js";import"./confirm-dialog-nAl33v7H.js";import"./doors-3u5himsS.js";import"./elec-format-DWCgbHUt.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./customer-card-BhvIsgkz.js";import"./unit-name-SErA0Uns.js";import"./payments-words-BqQyCNXr.js";import"./unit-types-logic-BMighJ84.js";import"./routes-Bl74WBz1.js";import"./electricity-billing-D2afshfh.js";import"./bill-pdf-foE1WsVB.js";import"./customers-DA3pUalY.js";import"./styles-CHoLXPOE.js";import"./tenants-DT1h0MH6.js";import"./sw-chip-choice-C4e_-zYe.js";import"./sw-place-tree-DiTrLgon.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-C87RIorI.js";import"./chart-dir-DWBS0-ZD.js";import"./meter-card-base-Bs_hl-Hd.js";import"./way-back-CdN5UzWL.js";import"./meter-readings-CkV8lK5E.js";import"./fixtures-D0j0Y8YX.js";import"./customer-form-Bpk0L4Lz.js";import"./if-defined-C6j1mVl7.js";import"./electricity-totals-DdIELmoS.js";import"./electricity-control-CfxrKrOR.js";import"./model-DEx9o0lO.js";import"./sw-pager-BY24eemM.js";var B=Object.defineProperty,G=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var s=r>1?void 0:r?G(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(s=(r?l(t,a,s):l(s))||s);return r&&s&&B(t,a,s),s};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function K(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,W=y;let c=class extends ${constructor(){super(...arguments),this.bubbleSkin=new x(this),this.route=null,this.access=E(),this.mockupMark=null,this.tabsMode=new _(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=v(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),f(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||W||y||!this.access.view||(this.touched=!0,u(()=>import("./start-D2Et4A0b.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",u(()=>import("./control-page-Bfx-q4vn.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=K(e?.segments??[]),a=h().find(i=>i.id===t),r=k("infra.electricity",this.pages().map(i=>({id:i.id,label:i.label,href:`#/infra/electricity/${i.id}`})),O());let s;if(!this.access.accounts||!g(a,this.access))s=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),s=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))s=n`<sw-state-panel icon="bolt" state="empty" heading=${d("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const i=F(a.tag);s=q`<${i} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${i}>`}const o=V(this.tabsMode.value,r.length);this.pagesChip=o?Y(d("עמודים"),r,t,i=>M(`/infra/electricity/${i}`)):null;const l=o?m:n`<sw-tabs .items=${r} .active=${t} .variant=${A("infra.electricity")} data-infra-pages></sw-tabs>`,w=R.find(i=>i.id==="electricity")?.label??d("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===m?m:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&T()}>${s}</div></sw-page>`}updated(){this.pagesChip?z(this,this.pagesChip):f(this)}};c.styles=[N`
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
    /* CUSTOMER-CARD-2780: with the customer card on, the customers page fits the room it has (its cards come by pages) */
    .body[data-fill] {
      flex: 1 1 auto;
      min-block-size: 0;
      display: flex;
      flex-direction: column;
    }
    .body[data-fill] > * {
      flex: 1 1 0;
      contain: size;
      display: flex;
      flex-direction: column;
    }
  `,j];p([U({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([D("infra-electricity")],c);export{c as InfraElectricity,K as pageOf};
