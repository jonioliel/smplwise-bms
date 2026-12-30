import{a as c,K as h,fq as f,c as u,z as k,y as w,b as r,A as b,n as g,E as v,o as d,q as y}from"./index-XmBryr4V.js";import"./ticket-detail-DulkkfgC.js";import"./sw-skeleton-Djnbskzh.js";import{a as $}from"./automations-glass-BDf1I-2K.js";import{m as x}from"./media-page-DWjRHLeR.js";import{a as P}from"./glass-CgcWmd2k.js";import{b as S}from"./bubble-chrome-DnwTgT7l.js";import{t as _}from"./tickets-RV6G54-G.js";import{a as C,t as A}from"./model-BHbhd6ht.js";import{g as I}from"./map-text-VRhYc70T.js";import{t as m}from"./text-MnFKQwNR.js";import{t as O}from"./chip-selected-Dkdc2gTZ.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-Dc62jejW.js";import"./read-back-ogYWz54A.js";import"./tickets-costs-CxiYlFIC.js";import"./tickets-costs-mock-BBFkWJ1T.js";import"./cost-model-YX6GWj0R.js";import"./bytes-YNH61tyU.js";import"./pad-CImDeuHV.js";import"./drawer-model-Di_ZRz0y.js";import"./drawer-text-te5UN1Dv.js";import"./icons-ClITZudO.js";import"./late-answer-By1nD8n-.js";import"./live-BVcJeZ7i.js";import"./tickets-s4-DitlLBNy.js";import"./org-locations-text-m_MWVRHh.js";import"./readiness-model-DGhavIGL.js";import"./model-BI5mXSTG.js";import"./maintenance-DiyqFn0U.js";import"./geometry-Bzl1a2ns.js";import"./board-model-BYKn5we6.js";import"./unit-name-BPnnGxOX.js";import"./location-picker-u2rg0etT.js";import"./device-activity-logic-CEn_ntOX.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),P(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await _().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
