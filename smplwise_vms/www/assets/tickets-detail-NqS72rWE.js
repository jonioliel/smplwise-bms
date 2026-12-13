import{a as c,aY as h,eC as f,c as k,q as u,o as w,b as r,A as b,j as g,z as v,k as d,m as y}from"./index-CkD_G22G.js";import"./ticket-detail-oseaxEyB.js";import"./sw-skeleton-B0LVIDFr.js";import{a as $}from"./automations-glass-BQ7vJm8o.js";import{m as x}from"./media-page-D6WhTIIh.js";import{a as C}from"./glass-BjOSMa9f.js";import{b as P}from"./bubble-chrome-f9U-PAmb.js";import{t as S}from"./tickets-DSUHTn-6.js";import{a as _,t as A}from"./model-CskLZjoX.js";import{g as I}from"./map-text-DO6125bN.js";import{t as m}from"./text-jRXRkht5.js";import{t as O}from"./chip-selected-Cw6eLkOH.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-DzEFAXXn.js";import"./tickets-costs-84JoFBJR.js";import"./tickets-costs-mock-Cv0QgwqA.js";import"./cost-model-B59IuG94.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-BH6bNm8J.js";import"./drawer-text-Cyi_WT4k.js";import"./icons-lmz4UJET.js";import"./late-answer-By1nD8n-.js";import"./tickets-s4-BXH-RigT.js";import"./org-locations-text-Dj7ibr-8.js";import"./readiness-model-DGhavIGL.js";import"./model-2qdLpMvN.js";import"./maintenance-GmXKD-It.js";import"./geometry-o3H97QXV.js";import"./board-model-1Z7w0wOZ.js";import"./location-picker-CRQPIa77.js";import"./device-activity-logic-BtKQiTNy.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),C(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await S().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof k&&t.status===404?this.off=!0:this.failed=u(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
