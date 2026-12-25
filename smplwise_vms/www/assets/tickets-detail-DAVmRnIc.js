import{a as c,K as h,f9 as f,c as u,z as k,y as w,b as r,A as b,n as g,E as v,o as d,q as y}from"./index-B5i57skQ.js";import"./ticket-detail-DSv1xo_T.js";import"./sw-skeleton-BRL1omNM.js";import{a as $}from"./automations-glass-ByU0kyoU.js";import{m as x}from"./media-page-BEWNM8C_.js";import{a as P}from"./glass-BbhEfXUE.js";import{b as S}from"./bubble-chrome-Bdr7g27U.js";import{t as _}from"./tickets-DUVwzhHu.js";import{a as C,t as A}from"./model-CeKxArYs.js";import{g as I}from"./map-text-tLI3yPIn.js";import{t as m}from"./text-CBS5MPLp.js";import{t as O}from"./chip-selected-DxutjNL3.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-BQdlmEfr.js";import"./read-back-ohbLoeBz.js";import"./tickets-costs-Deol6vQt.js";import"./tickets-costs-mock-ddXK0Ejw.js";import"./cost-model-DG9S-20Y.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-8YfgR4fw.js";import"./drawer-text-CQfK_dtQ.js";import"./icons-DU3N8JB4.js";import"./late-answer-By1nD8n-.js";import"./tickets-s4-mzKQwrnP.js";import"./org-locations-text-Dd-qn1aH.js";import"./readiness-model-DGhavIGL.js";import"./model-8udsQ47k.js";import"./maintenance-CHubviUP.js";import"./geometry-BXNNtJOL.js";import"./board-model-CcF3n-MB.js";import"./unit-name-UEuA2pa1.js";import"./location-picker-DmQ00kBW.js";import"./device-activity-logic-lG9MTFoU.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),P(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await _().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
      <div class="sk" aria-hidden="true">
        <sw-skeleton variant="block" height="36px" width="120px"></sw-skeleton>
        <sw-skeleton variant="block" height="96px"></sw-skeleton>
        <sw-skeleton variant="block" height="44px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
      </div>
    </div>`}render(){if(this.off)return r`<div class="page"><sw-state-panel icon="ticket" state="empty" quiet heading=${m("moduleOff")} data-tickets-state="off"></sw-state-panel></div>`;if(this.failed)return r`<div class="page"><sw-state-panel state="error" hint=${this.failed} actionLabel=${m("retry")} data-tickets-state="error" @action=${this.retry}></sw-state-panel></div>`;if(!this.module)return this.skeleton();const t=new URLSearchParams(window.location.hash.split("?")[1]??""),s=t.get("tab")??(t.get("view")==="timeline"?"history":"");return r`<ticket-detail mode="page" .ticketId=${this.ticketId} .detailMode=${this.module.ui.detail} .scope=${C()} .initialTab=${s}
      .defaultTab=${this.module.ui.detail_tab??""} .cameraViewfinder=${this.module.ui.camera_viewfinder===!0} .assignContact=${I(t.get("assign"))}
      @assign-consumed=${()=>history.replaceState(history.state,"",`${window.location.pathname}${window.location.search}${A(this.ticketId)}`)}
      data-screen="tickets-detail"></ticket-detail>${b}`}};i.styles=[S,...$,x,g`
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
