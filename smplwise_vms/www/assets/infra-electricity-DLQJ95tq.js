const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as u}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-B2ZVxG1l.js";import{a as x,K as E,et as $,eu as v,ev as _,ew as f,z as P,ex as k,N as A,b as n,dY as m,A as d,ey as O,ez as z,eA as R,eB as T,aj as M,eC as S,eD as I,eE as L,n as N,E as D,o as b,q as U}from"./index-CW9WyD-c.js";import{s as F,u as j}from"./static-CqcR-Eln.js";import{i as q,a as B}from"./infra-pages-Og6kZ29j.js";import{b as Y}from"./bubble-chrome-Cds3oSzW.js";import"./meters-page-base-CyX2pfIK.js";import"./sw-pager-DZYKQs13.js";import"./elec-format-C4ZaCn7r.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-DqcCWK5f.js";import"./every-page-BEFDLf7E.js";import"./long-lists-CaMVyMwN.js";import"./page-fit-B_elpqeR.js";import"./load-state-CuUcNcWv.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-D53_-qXA.js";import"./customers-y5uNWA16.js";import"./confirm-dialog-BBQ8_J4J.js";import"./doors-CxYZgZnq.js";import"./customer-card-C8oiZA82.js";import"./unit-name-qKJR8h8D.js";import"./payments-words-EVqJaIP4.js";import"./unit-types-logic-CTnG6g-m.js";import"./routes-BLLNRF79.js";import"./seen-D64OP5ZJ.js";import"./styles-te1SCf_Y.js";import"./tenants-B7eKQYGQ.js";import"./sw-chip-choice-DsKeT8EN.js";import"./live-BFijSsEH.js";import"./sw-place-tree-dzhMQpBA.js";import"./sub-area-rows-Bj7IVNNm.js";import"./folded-places-CFz6QfrA.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-CCOJW1Tq.js";import"./zone-time-Df-WmJt8.js";import"./meter-card-base-BzdLQHBr.js";import"./way-back-CPo8EB9c.js";import"./electricity-readings-Bc6Sh9oW.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-BJ3f6qR3.js";import"./model-DgTRxfqk.js";import"./customer-form-CVOS_idx.js";import"./if-defined-BrWzFT0O.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-CGVwqlox.js";import"./sw-edit-conflict-wdnBws6f.js";import"./electricity-totals-a7ItHWJk.js";import"./electricity-control-CFYXIavx.js";import"./model-LNuxDiit.js";import"./meter-readings-D4VbSnL5.js";import"./saved-value-tbD7-oug.js";var G=Object.defineProperty,K=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?K(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&G(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function V(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,H=y;let c=class extends x{constructor(){super(...arguments),this.bubbleSkin=new E(this),this.route=null,this.access=$(),this.mockupMark=null,this.tabsMode=new v(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=_(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),f(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||H||y||!this.access.view||(this.touched=!0,u(()=>import("./start-5-4qz4zZ.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",u(()=>import("./control-page-CyaumBT1.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=V(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),A());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${m("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=F(a.tag);i=j`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=q(this.tabsMode.value,r.length);this.pagesChip=o?B(m("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?d:n`<sw-tabs .items=${r} .active=${t} .variant=${O("infra.electricity")} data-infra-pages></sw-tabs>`,w=z.find(s=>s.id==="electricity")?.label??m("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===d?d:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&R()}>${i}</div></sw-page>`}updated(){this.pagesChip?T(this,this.pagesChip):f(this)}};c.styles=[N`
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
  `,Y];p([D({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([U("infra-electricity")],c);export{c as InfraElectricity,V as pageOf};
