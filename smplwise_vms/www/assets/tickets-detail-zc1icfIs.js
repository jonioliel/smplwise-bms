import{a as c,aY as h,eC as f,c as k,q as u,o as w,b as r,A as b,j as g,z as v,k as d,m as y}from"./index-CYOD_03z.js";import"./ticket-detail-B8Rw7_la.js";import"./sw-skeleton-DXlgTx70.js";import{a as $}from"./automations-glass-BsawSqVu.js";import{m as x}from"./media-page-DB8UZQ1P.js";import{a as C}from"./glass-8IT0EgOj.js";import{b as P}from"./bubble-chrome-BoN04f_J.js";import{t as S}from"./tickets-ue6kkFLj.js";import{a as _,t as A}from"./model-BM3JpbuT.js";import{g as I}from"./map-text-BiaDGwGp.js";import{t as m}from"./text-T2hNtetY.js";import{t as O}from"./chip-selected-CakgLG8i.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-Bd2Yp4w6.js";import"./tickets-costs-CivIFKgd.js";import"./tickets-costs-mock-BCjP9Jlq.js";import"./cost-model-BO0qR659.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-CiqGCO13.js";import"./drawer-text-BZy6tLyh.js";import"./icons-CUrFrQ_E.js";import"./late-answer-By1nD8n-.js";import"./tickets-s4-Dnp3A_JI.js";import"./org-locations-text-BW7hY5Eu.js";import"./readiness-model-DGhavIGL.js";import"./model-aJ-AZxb7.js";import"./maintenance-C2Zqg8Vy.js";import"./geometry-sCAkUJKc.js";import"./board-model-BUvq17bT.js";import"./location-picker-CJ8KsFBB.js";import"./device-activity-logic-DR6b3cNF.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),C(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await S().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof k&&t.status===404?this.off=!0:this.failed=u(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
      <div class="sk" aria-hidden="true">
        <sw-skeleton variant="block" height="36px" width="120px"></sw-skeleton>
        <sw-skeleton variant="block" height="96px"></sw-skeleton>
        <sw-skeleton variant="block" height="44px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
      </div>
    </div>`}render(){if(this.off)return r`<div class="page"><sw-state-panel icon="ticket" state="empty" quiet heading=${m("moduleOff")} data-tickets-state="off"></sw-state-panel></div>`;if(this.failed)return r`<div class="page"><sw-state-panel state="error" hint=${this.failed} actionLabel=${m("retry")} data-tickets-state="error" @action=${this.retry}></sw-state-panel></div>`;if(!this.module)return this.skeleton();const t=new URLSearchParams(window.location.hash.split("?")[1]??""),s=t.get("tab")??(t.get("view")==="timeline"?"history":"");return r`<ticket-detail mode="page" .ticketId=${this.ticketId} .detailMode=${this.module.ui.detail} .scope=${_()} .initialTab=${s}
      .defaultTab=${this.module.ui.detail_tab??""} .cameraViewfinder=${this.module.ui.camera_viewfinder===!0} .assignContact=${I(t.get("assign"))}
      @assign-consumed=${()=>history.replaceState(history.state,"",`${window.location.pathname}${window.location.search}${A(this.ticketId)}`)}
      data-screen="tickets-detail"></ticket-detail>${b}`}};i.styles=[P,...$,x,g`
    .page {
      padding: 0;
    }
    .sk {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      /* the full ticket's own frame (ticket-detail .page: 18 / 36 / 44) so the skeleton and the ticket start at the same place */
      padding: var(--sw-s-4) var(--sw-s-8) var(--sw-s-8);
      box-sizing: border-box;
    }
    @media (max-width: 767px) {
      .sk {
        padding-inline: var(--sw-s-4);
      }
    }
  `,O];a([v()],i.prototype,"ticketId",2);a([d()],i.prototype,"module",2);a([d()],i.prototype,"failed",2);a([d()],i.prototype,"off",2);i=a([y("tickets-detail")],i);export{i as TicketsDetailPage};
