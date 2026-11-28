import{a as c,aX as h,et as f,c as u,q as k,o as w,b as r,G as m,A as b,eu as g,cB as v,j as y,z as $,k as p,m as x}from"./index-D6hrN3uS.js";import"./ticket-detail-DaynDrQV.js";import"./sw-skeleton-DDU9gvCf.js";import{a as P}from"./automations-glass-Bbr2Y6KU.js";import{m as S}from"./media-page-BlyyWhBw.js";import{a as _}from"./glass-CSPCiHzQ.js";import{b as C}from"./bubble-chrome-Btejtvtw.js";import{t as A}from"./tickets-xlWbeVzT.js";import{g as I}from"./map-text-1An8sgI3.js";import{t as O}from"./chip-selected-BUZZ-b4X.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-w0DwB5c2.js";import"./tickets-costs-Dfn1Ecic.js";import"./tickets-costs-mock-D6ySmH_l.js";import"./cost-model-XgoQ86dA.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-Th8aIkLv.js";import"./drawer-text-fpXZKOeb.js";import"./icons-DnwTUNGQ.js";import"./late-answer-B6pVKa2i.js";import"./tickets-s4-55Y7kLvD.js";import"./org-locations-text-CZ8b-zZF.js";import"./readiness-model-DGhavIGL.js";import"./model-wrezrkAS.js";import"./maintenance-CWTzB8cJ.js";import"./geometry-oSZPCMWx.js";import"./board-model-D9NvU0xN.js";import"./location-picker-6B-12Xm_.js";import"./device-activity-logic-BqpSNyu7.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,d;n>=0;n--)(d=t[n])&&(e=(o?d(s,l,e):d(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),_(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await A().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
      <div class="sk" aria-hidden="true">
        <sw-skeleton variant="block" height="36px" width="120px"></sw-skeleton>
        <sw-skeleton variant="block" height="96px"></sw-skeleton>
        <sw-skeleton variant="block" height="44px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
        <sw-skeleton variant="block" height="64px"></sw-skeleton>
      </div>
    </div>`}render(){if(this.off)return r`<div class="page"><sw-state-panel icon="ticket" state="empty" quiet heading=${m("moduleOff")} data-tickets-state="off"></sw-state-panel></div>`;if(this.failed)return r`<div class="page"><sw-state-panel state="error" hint=${this.failed} actionLabel=${m("retry")} data-tickets-state="error" @action=${this.retry}></sw-state-panel></div>`;if(!this.module)return this.skeleton();const t=new URLSearchParams(window.location.hash.split("?")[1]??""),s=t.get("tab")??(t.get("view")==="timeline"?"history":"");return r`<ticket-detail mode="page" .ticketId=${this.ticketId} .detailMode=${this.module.ui.detail} .scope=${g()} .initialTab=${s}
      .defaultTab=${this.module.ui.detail_tab??""} .cameraViewfinder=${this.module.ui.camera_viewfinder===!0} .assignContact=${I(t.get("assign"))}
      @assign-consumed=${()=>history.replaceState(history.state,"",`${window.location.pathname}${window.location.search}${v(this.ticketId)}`)}
      data-screen="tickets-detail"></ticket-detail>${b}`}};i.styles=[C,...P,S,y`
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
  `,O];a([$()],i.prototype,"ticketId",2);a([p()],i.prototype,"module",2);a([p()],i.prototype,"failed",2);a([p()],i.prototype,"off",2);i=a([x("tickets-detail")],i);export{i as TicketsDetailPage};
