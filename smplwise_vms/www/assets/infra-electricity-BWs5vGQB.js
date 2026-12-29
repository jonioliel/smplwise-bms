const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as f}from"./sw-logo-art-PLtEZJxU.js";import{s as C}from"./settings-tree-BN40yeuu.js";import{a as x,K as $,f7 as E,f8 as _,f9 as v,fa as u,z as P,fb as k,O,b as n,ep as m,A as d,fc as A,fd as R,fe as T,ff as z,am as M,fg as S,fh as I,fi as L,n as N,E as D,o as b,q as U}from"./index-D41VHIkH.js";import{s as F,u as q}from"./static-DAF3GkpB.js";import{i as j,a as B}from"./infra-pages-TYw89i01.js";import{b as G}from"./bubble-chrome-BujlOzMb.js";import"./meters-page-base-NJ8Hf6bD.js";import"./sw-pager-C4ixAfCC.js";import"./elec-format-BFLUgjGd.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./format-DqcCWK5f.js";import"./every-page-BEFDLf7E.js";import"./long-lists-DcJaOP-f.js";import"./page-fit-gOrFCZZr.js";import"./load-state-DmBc39yE.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-5LD3_Rif.js";import"./customers-BIfw96Br.js";import"./confirm-dialog-D8pRy_oV.js";import"./doors-DSBG11wg.js";import"./customer-card-AHbV-0AI.js";import"./unit-name-CM9fkHXh.js";import"./payments-words-B-UfW9Ba.js";import"./unit-types-logic-BzYT9UAn.js";import"./routes-DON255gY.js";import"./seen-Qjm0Dekj.js";import"./styles-GoFdiiTt.js";import"./tenants-DAxBlAlC.js";import"./sw-chip-choice-CT1kXh6S.js";import"./live-BRyqNN9Q.js";import"./sw-place-tree-B4RqGz12.js";import"./sub-area-rows-E3XWDHNe.js";import"./folded-places-DA60IZy_.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-CLJ1L2sP.js";import"./zone-time-BvYkj6Io.js";import"./meter-card-base-4pyv2b-C.js";import"./way-back-llFc9Pig.js";import"./electricity-readings-bQlfU13e.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-Caoy8rAY.js";import"./model-Ehxd_Qzj.js";import"./customer-form-Dp73V_3O.js";import"./if-defined-Qvq4PegQ.js";import"./edit-conflict-box-BH3Q4Sfe.js";import"./sw-edit-conflict-Di5DSi5x.js";import"./electricity-totals-BXrlonL7.js";import"./electricity-control-DC9UxyQr.js";import"./model-LNuxDiit.js";import"./meter-readings-UB2Vx1kb.js";import"./saved-value-BXJgN1PL.js";var K=Object.defineProperty,V=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var i=r>1?void 0:r?V(t,a):t,o=e.length-1,l;o>=0;o--)(l=e[o])&&(i=(r?l(t,a,i):l(i))||i);return r&&i&&K(t,a,i),i};const h=()=>S.map(e=>({id:e.id,label:e.label,tag:`elec-${e.id}-page`,money:I.includes(e.id)})),g=(e,t)=>!t.accounts||e.id==="accounts"?t.accounts:e.money?t.bills||L("electricity",e.id).includes("energy.manage")&&t.keeps:t.view;function Y(e){const t=e[1]==="electricity"?e[2]:void 0;return h().find(a=>a.id===t)?.id??"meters"}const y=!1,H=y;let c=class extends x{constructor(){super(...arguments),this.bubbleSkin=new $(this),this.route=null,this.access=E(),this.mockupMark=null,this.tabsMode=new _(this,"area"),this.pagesChip=null,this.touched=!1,this.pageError=""}connectedCallback(){super.connectedCallback(),this.stop=v(e=>{this.access=e,this.touch()})}disconnectedCallback(){this.stop?.(),u(this),this.pagesChip=null,super.disconnectedCallback()}touch(){this.touched||H||y||!this.access.view||(this.touched=!0,f(()=>import("./start-Dqt1xhQ1.js"),__vite__mapDeps([0]),import.meta.url).then(e=>new e.ControlTouches(this)).catch(()=>{this.touched=!1,C(null,!0)}))}loadControl(){this.pageError="",f(()=>import("./control-page-gvbeKJke.js"),__vite__mapDeps([0]),import.meta.url).then(()=>this.requestUpdate(),e=>{this.pageError=P(e),this.requestUpdate()})}pages(){return h().filter(e=>g(e,this.access))}render(){const e=this.route,t=Y(e?.segments??[]),a=h().find(s=>s.id===t),r=k("infra.electricity",this.pages().map(s=>({id:s.id,label:s.label,href:`#/infra/electricity/${s.id}`})),O());let i;if(!this.access.accounts||!g(a,this.access))i=n`<sw-state-panel state="forbidden" data-elec=${t} data-state="forbidden"></sw-state-panel>`;else if(t==="control"&&!customElements.get(a.tag))this.pageError||this.loadControl(),i=n`<sw-state-panel state=${this.pageError?"error":"loading"} hint=${this.pageError} data-elec=${t} data-state=${this.pageError?"error":"loading"} @action=${()=>this.loadControl()}></sw-state-panel>`;else if(!customElements.get(a.tag))i=n`<sw-state-panel icon="bolt" state="empty" heading=${m("אין מסך")} data-elec=${t} data-state="empty"></sw-state-panel>`;else{const s=F(a.tag);i=q`<${s} .segments=${(e?.segments??[]).slice(3)} .params=${e?.params??new URLSearchParams}></${s}>`}const o=j(this.tabsMode.value,r.length);this.pagesChip=o?B(m("עמודים"),r,t,s=>M(`/infra/electricity/${s}`)):null;const l=o?d:n`<sw-tabs .items=${r} .active=${t} .variant=${A("infra.electricity")} data-infra-pages></sw-tabs>`,w=R.find(s=>s.id==="electricity")?.label??m("מוני חשמל");return n`<sw-page heading=${w} data-infra-page="electricity">${this.mockupMark}${l===d?d:n`<div class="rows" data-elec-shell>${l}</div>`}<div class="body" data-page=${t} ?data-fill=${t==="customers"&&T()}>${i}</div></sw-page>`}updated(){this.pagesChip?z(this,this.pagesChip):u(this)}};c.styles=[N`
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
