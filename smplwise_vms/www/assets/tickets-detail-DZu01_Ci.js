import{a as c,K as h,f9 as f,c as u,z as k,y as w,b as r,A as b,n as g,E as v,o as d,q as y}from"./index-DPJXFNu7.js";import"./ticket-detail-DgLfxLxS.js";import"./sw-skeleton-DfZL6nGd.js";import{a as $}from"./automations-glass-Cc4SyQiY.js";import{m as x}from"./media-page-DZN4Lw0_.js";import{a as P}from"./glass-CLsm3fZN.js";import{b as S}from"./bubble-chrome-D6SZKjb7.js";import{t as _}from"./tickets-DWjJCWf4.js";import{a as C,t as A}from"./model-DnnQZK6S.js";import{g as I}from"./map-text-CWpt8ugh.js";import{t as m}from"./text-DhnoOvqa.js";import{t as O}from"./chip-selected-DbMrwoGr.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-D0O3KcJg.js";import"./read-back-Ck8SJ4iZ.js";import"./tickets-costs-BOsYuJ4X.js";import"./tickets-costs-mock-DE9KNdBc.js";import"./cost-model-BeB8Ytr7.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-DQnwEVpO.js";import"./drawer-text-C1whpjMu.js";import"./icons-BtSRg12e.js";import"./late-answer-By1nD8n-.js";import"./tickets-s4-2_6m7mxH.js";import"./org-locations-text-UhCIo9L5.js";import"./readiness-model-DGhavIGL.js";import"./model-M-TYAZT1.js";import"./maintenance-BEZ72IoW.js";import"./geometry-Dacvf2Vb.js";import"./board-model-22YAv8wf.js";import"./unit-name-Cu8JqFQB.js";import"./location-picker-UUM7Ecii.js";import"./device-activity-logic-Cu-csieB.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),P(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await _().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
