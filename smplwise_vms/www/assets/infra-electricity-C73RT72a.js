const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as f}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-DfvoQUuN.js";import{a as x,K as $,f7 as E,f8 as _,f9 as v,fa as u,z as P,fb as k,O,b as n,ep as m,A as d,fc as A,fd as R,fe as T,ff as z,am as M,fg as S,fh as I,fi as L,n as N,E as D,o as b,q as U}from"./index-XmBryr4V.js";import{s as F,u as q}from"./static-7mJLBGYd.js";import{i as j,a as B}from"./infra-pages-D0ongPQl.js";import{b as G}from"./bubble-chrome-DnwTgT7l.js";import"./meters-page-base-Dk7_OS78.js";import"./sw-pager-Cc4FO82b.js";import"./elec-format-iFAS0Z2_.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-DqcCWK5f.js";import"./every-page-BEFDLf7E.js";import"./long-lists-Bt8Z0hie.js";import"./page-fit-ILp46qGl.js";import"./load-state-Bm4Xqpts.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-C41Z-eQP.js";import"./customers-CDODat1O.js";import"./confirm-dialog-Uh4q3H3m.js";import"./doors-B4tsXx2n.js";import"./customer-card-CcF9kZ_S.js";import"./unit-name-BPnnGxOX.js";import"./payments-words-CFLIZyRz.js";import"./unit-types-logic-r5Tgnzd8.js";import"./routes-Cr-MN7x-.js";import"./seen-C7toZVco.js";import"./styles-Dwlhf4yV.js";import"./tenants-WLAUib7e.js";import"./sw-chip-choice-DVZbLUAU.js";import"./live-BVcJeZ7i.js";import"./sw-place-tree-Cw7VvvXT.js";import"./sub-area-rows-CXWQ1nNq.js";import"./folded-places-BmeMXnX1.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-C7PekR9c.js";import"./zone-time-CJKsJ9NB.js";import"./meter-card-base-D0ADQwmv.js";import"./way-back-DMsEfAu3.js";import"./electricity-readings-0Ro6oult.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-BdNUlTf1.js";import"./model-DVYByD59.js";import"./customer-form-B6_cgBKA.js";import"./if-defined-B6WCt5KD.js";import"./edit-conflict-box-T_JK8L6J.js";import"./sw-edit-conflict-Ct4VtYtB.js";import"./electricity-totals-DiRtPmEO.js";import"./electricity-control-D7CYGWzA.js";import"./model-LNuxDiit.js";import"./meter-readings-DqN89QOf.js";import"./saved-value-CbsejX7M.js";var K=Object.defineProperty,V=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?V(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&K(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function Y(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,H=y;let c=class extends x{constructor(){super(...arguments),this.bubbleSkin=new $(this),this.route=null,this.access=E(),this.mockupMark=null,this.tabsMode=new _(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=v(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),u(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||H||y||!this.access.view||(this.touched=!0,f(()=>import("./start-UKiwjcMb.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",f(()=>import("./control-page-DeiKsO17.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=Y(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),O());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${m("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=F(a.tag);i=q`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=j(this.tabsMode.value,r.length);this.pagesChip=o?B(m("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?d:n`<sw-tabs .items=${r} .active=${t} .variant=${A("infra.electricity")} data-infra-pages></sw-tabs>`,w=R.find(s=>s.id==="electricity")?.label??m("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===d?d:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&T()}>${i}</div></sw-page>`}updated(){this.pagesChip?z(this,this.pagesChip):u(this)}};c.styles=[N`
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
  `,G];p([D({attribute:!1})],c.prototype,"route",2);p([b()],c.prototype,"access",2);p([b()],c.prototype,"mockupMark",2);c=p([U("infra-electricity")],c);export{c as InfraElectricity,Y as pageOf};
