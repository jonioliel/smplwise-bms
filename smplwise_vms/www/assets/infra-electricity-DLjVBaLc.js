const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as u}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-C_J9fsja.js";import{a as x,K as E,eu as $,ev as v,ew as _,ex as f,z as P,ey as k,N as A,b as n,dZ as m,A as d,ez as O,eA as z,eB as R,eC as T,aj as M,eD as S,eE as I,eF as L,n as N,E as D,o as b,q as F}from"./index-BnthiMMC.js";import{s as U,u as j}from"./static-BUf3OW7p.js";import{i as q,a as B}from"./infra-pages-DVHs_zbf.js";import{b as G}from"./bubble-chrome-BfsheCNE.js";import"./meters-page-base-KbLDKkfb.js";import"./sw-pager-CmyogOii.js";import"./elec-format-BjoCHTGE.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-DqcCWK5f.js";import"./every-page-BEFDLf7E.js";import"./long-lists-B3Me5_aQ.js";import"./page-fit-CrWcEbz1.js";import"./load-state-ssunqIN9.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-Bu9RI_JH.js";import"./customers-DU2X2Yg9.js";import"./confirm-dialog-B0gvD0cK.js";import"./doors-CVAKuyjY.js";import"./customer-card-DVJ5wyve.js";import"./unit-name-CMLyq9eP.js";import"./payments-words-D2NDQR8x.js";import"./unit-types-logic-7_cvQUSO.js";import"./routes-fa8v-CJE.js";import"./seen-Ch_pIOp_.js";import"./styles-CHPoqyJW.js";import"./tenants-DJ7p9FS9.js";import"./sw-chip-choice-BByTJrqc.js";import"./live-CHWCI2eL.js";import"./sw-place-tree-0wCPH_Wz.js";import"./sub-area-rows-vK1TrscT.js";import"./folded-places-DNGl0rNs.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-FeDS225e.js";import"./zone-time-D_KP6FuQ.js";import"./meter-card-base-Cz9u3Uuk.js";import"./way-back-JZrGwnBJ.js";import"./electricity-readings-Cl9dD_Eh.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-DumZEuAS.js";import"./model-OlO_rswi.js";import"./customer-form-Dfktzy1b.js";import"./if-defined-DmSmXXUg.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-Dr7UH9Hw.js";import"./sw-edit-conflict-CGTR9NKQ.js";import"./electricity-totals-CpL48mRW.js";import"./electricity-control-CG62Hz4f.js";import"./model-LNuxDiit.js";import"./meter-readings-CjawrGz0.js";import"./saved-value-Bh_QIoqe.js";var K=Object.defineProperty,V=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?V(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&K(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function Y(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,Z=y;let c=class extends x{constructor(){super(...arguments),this.bubbleSkin=new E(this),this.route=null,this.access=$(),this.mockupMark=null,this.tabsMode=new v(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=_(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),f(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||Z||y||!this.access.view||(this.touched=!0,u(()=>import("./start-BKZAD6ci.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",u(()=>import("./control-page-B22e6Jad.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=Y(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),A());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${m("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=U(a.tag);i=j`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=q(this.tabsMode.value,r.length);this.pagesChip=o?B(m("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?d:n`<sw-tabs .items=${r} .active=${t} .variant=${O("infra.electricity")} data-infra-pages></sw-tabs>`,w=z.find(s=>s.id==="electricity")?.label??m("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===d?d:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&R()}>${i}</div></sw-page>`}updated(){this.pagesChip?T(this,this.pagesChip):f(this)}};c.styles=[N`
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
  `,G];p([D({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([F("infra-electricity")],c);export{c as InfraElectricity,Y as pageOf};
