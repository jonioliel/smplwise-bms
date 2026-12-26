const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as f}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-B1bEZjvl.js";import{a as $,K as x,eV as E,eW as _,eX as v,eY as u,z as P,eZ as k,O,b as n,ed as d,A as m,e_ as A,e$ as R,f0 as T,f1 as z,am as M,f2 as S,f3 as I,f4 as L,n as N,E as D,o as b,q as U}from"./index-B2PUYZRj.js";import{s as F,u as q}from"./static-BoicpX9N.js";import{i as V,a as Y}from"./infra-pages-CR-dsuU9.js";import{b as j}from"./bubble-chrome-BuDDDppH.js";import"./meters-page-base-CjvmRT4t.js";import"./sw-pager-Bn-ZcH5O.js";import"./elec-format-DRKEqQtN.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-Eb6WLxLB.js";import"./every-page-BEFDLf7E.js";import"./long-lists-Cv-icb5w.js";import"./page-fit-CxwCGMWi.js";import"./load-state-aMlXcYfX.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-C8UIILxU.js";import"./customers-7KE1CZYz.js";import"./confirm-dialog-ClTu247o.js";import"./doors-BJo8wKPp.js";import"./customer-card-BtSoufHq.js";import"./unit-name-DqSZr3-M.js";import"./payments-words-BIkpaSIe.js";import"./unit-types-logic-B9iH40Uj.js";import"./routes-CzcqpTPO.js";import"./seen-DQ3UhsdM.js";import"./styles-izZSDnXq.js";import"./tenants-v6BcAEi3.js";import"./sw-chip-choice-DhzSj0Ry.js";import"./sw-place-tree-Cm7X-qaS.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-DFlYmMaV.js";import"./zone-time-D2t3Nud0.js";import"./meter-card-base-BkyNZtxb.js";import"./way-back-C8MQlx6o.js";import"./meter-readings-DSEnRb4i.js";import"./fixtures-D0j0Y8YX.js";import"./model-BD3MGUQ0.js";import"./customer-form-FERhEULP.js";import"./if-defined-BDnAEvTH.js";import"./edit-conflict-box-qaCkw9fy.js";import"./sw-edit-conflict-CpcLAQ4K.js";import"./electricity-totals-DHDFWGKE.js";import"./electricity-control-BqRx4dUU.js";import"./model-LNuxDiit.js";var B=Object.defineProperty,G=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?G(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&B(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function K(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,W=y;let c=class extends ${constructor(){super(...arguments),this.bubbleSkin=new x(this),this.route=null,this.access=E(),this.mockupMark=null,this.tabsMode=new _(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=v(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),u(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||W||y||!this.access.view||(this.touched=!0,f(()=>import("./start-BVarCU1g.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",f(()=>import("./control-page-DvaKheuH.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=K(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),O());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${d("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=F(a.tag);i=q`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=V(this.tabsMode.value,r.length);this.pagesChip=o?Y(d("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?m:n`<sw-tabs .items=${r} .active=${t} .variant=${A("infra.electricity")} data-infra-pages></sw-tabs>`,w=R.find(s=>s.id==="electricity")?.label??d("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===m?m:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&T()}>${i}</div></sw-page>`}updated(){this.pagesChip?z(this,this.pagesChip):u(this)}};c.styles=[N`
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
  `,j];p([D({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([U("infra-electricity")],c);export{c as InfraElectricity,K as pageOf};
