import{a as c,K as h,fq as f,c as u,z as k,y as w,b as r,A as b,n as g,E as v,o as d,q as y}from"./index-D41VHIkH.js";import"./ticket-detail-DNE_7tgP.js";import"./sw-skeleton-DUsuyiNm.js";import{a as $}from"./automations-glass-OsooRDED.js";import{m as x}from"./media-page-DIWilMQj.js";import{a as P}from"./glass-Ch4OI4aF.js";import{b as S}from"./bubble-chrome-BujlOzMb.js";import{t as _}from"./tickets-DK58FYIt.js";import{a as C,t as A}from"./model-CYWjxiNM.js";import{g as I}from"./map-text-DyZ98Y-2.js";import{t as m}from"./text-CRKnlDfm.js";import{t as O}from"./chip-selected-6IEJpcoo.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-Cmei4GBc.js";import"./read-back-B6di2sbg.js";import"./tickets-costs-DK2XkilY.js";import"./tickets-costs-mock-Es3GiZKc.js";import"./cost-model-C8iB3vn3.js";import"./bytes-YNH61tyU.js";import"./pad-CImDeuHV.js";import"./drawer-model-O1MiVLcc.js";import"./drawer-text-CIOWPMGw.js";import"./icons-D9bwdU6Y.js";import"./late-answer-By1nD8n-.js";import"./live-BRyqNN9Q.js";import"./tickets-s4-CFEWH8XE.js";import"./org-locations-text-B5RHr-8o.js";import"./readiness-model-DGhavIGL.js";import"./model-DcPw4TX7.js";import"./maintenance-DkX-p9_n.js";import"./geometry-PfYnRZVI.js";import"./board-model-V48Ibff0.js";import"./unit-name-CM9fkHXh.js";import"./location-picker-eAD8LbrF.js";import"./device-activity-logic-CXInF8Xy.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),P(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await _().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
