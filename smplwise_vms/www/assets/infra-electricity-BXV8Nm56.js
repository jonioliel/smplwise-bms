const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as u}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-BPwM_Tg3.js";import{a as x,K as E,ev as $,ew as v,ex as _,ey as f,z as P,ez as k,N as A,b as n,dY as m,A as d,eA as O,eB as z,eC as R,eD as T,aj as M,eE as S,eF as I,eG as L,n as N,E as D,o as b,q as F}from"./index-quW4A4Qy.js";import{s as U,u as j}from"./static-LEgRnv2M.js";import{i as q,a as B}from"./infra-pages-B8SgmQVU.js";import{b as G}from"./bubble-chrome-E0fhNrC5.js";import"./meters-page-base-BTHstYf_.js";import"./sw-pager-B3LOY2zA.js";import"./elec-format-BZMQI6J0.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-DqcCWK5f.js";import"./every-page-BEFDLf7E.js";import"./long-lists-DylBGJgC.js";import"./page-fit-aHPGaKNe.js";import"./load-state-DNbMhxEC.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-Biil0gYz.js";import"./customers-C8fry38y.js";import"./confirm-dialog-CjXj-M4o.js";import"./doors-C3R-mCQi.js";import"./customer-card-CapSpxt2.js";import"./unit-name-D0aZWd44.js";import"./payments-words-qg5Rl06P.js";import"./unit-types-logic-aK723XE8.js";import"./routes-DXdCZrqj.js";import"./seen-dRfXGfiL.js";import"./styles-CcV5v6ks.js";import"./tenants-S_CBAq5U.js";import"./sw-chip-choice-CwSi9bxu.js";import"./live-CwXAA-nC.js";import"./sw-place-tree-DQeDNvJg.js";import"./sub-area-rows-DuRa2cfb.js";import"./folded-places-RJX7BCR6.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-B-Mgn8mU.js";import"./zone-time-Ccu8Spqn.js";import"./meter-card-base-6lVZvFmR.js";import"./way-back-CyGI6OSS.js";import"./electricity-readings-C_ymIUX8.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-B4eEGDks.js";import"./model-LwOSTYnY.js";import"./customer-form-3Z2ozawu.js";import"./if-defined-BZBrkwZX.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./electricity-totals-CNtCCPGK.js";import"./electricity-control-ZHqAn_N4.js";import"./model-LNuxDiit.js";import"./meter-readings-ZpinyEZG.js";import"./saved-value-DitFW9II.js";var Y=Object.defineProperty,K=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?K(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&Y(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function V(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,H=y;let c=class extends x{constructor(){super(...arguments),this.bubbleSkin=new E(this),this.route=null,this.access=$(),this.mockupMark=null,this.tabsMode=new v(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=_(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),f(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||H||y||!this.access.view||(this.touched=!0,u(()=>import("./start-B50sqANC.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",u(()=>import("./control-page-D-AVDOdt.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=V(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),A());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${m("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=U(a.tag);i=j`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=q(this.tabsMode.value,r.length);this.pagesChip=o?B(m("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?d:n`<sw-tabs .items=${r} .active=${t} .variant=${O("infra.electricity")} data-infra-pages></sw-tabs>`,w=z.find(s=>s.id==="electricity")?.label??m("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===d?d:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&R()}>${i}</div></sw-page>`}updated(){this.pagesChip?T(this,this.pagesChip):f(this)}};c.styles=[N`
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
  `,G];p([D({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([F("infra-electricity")],c);export{c as InfraElectricity,V as pageOf};
