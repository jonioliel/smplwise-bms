import{a as c,aY as h,ey as f,c as k,q as u,o as w,b as r,G as m,A as b,ez as g,cC as v,j as y,z as $,k as p,m as x}from"./index-CszqL6SV.js";import"./ticket-detail-BpIdi0hN.js";import"./sw-skeleton-oTCBJ8Ir.js";import{a as C}from"./automations-glass-CUsDfD7K.js";import{m as P}from"./media-page-DGRs8TX5.js";import{a as S}from"./glass-Doxe7YDx.js";import{b as _}from"./bubble-chrome-epBpUwAI.js";import{t as A}from"./tickets-xx8gtmd7.js";import{g as I}from"./map-text-CGKjHScs.js";import{t as O}from"./chip-selected-gidZrYjD.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-zFNTQH7X.js";import"./tickets-costs-pwwikihk.js";import"./tickets-costs-mock-DzCpvErY.js";import"./cost-model-DHVMpU6h.js";import"./bytes-QYSxC3WX.js";import"./pad-CImDeuHV.js";import"./drawer-model-CxE5l-G8.js";import"./drawer-text-CnjCOW4Q.js";import"./icons-CBPAxMJT.js";import"./late-answer-By1nD8n-.js";import"./tickets-s4-BxGiG4z5.js";import"./org-locations-text-L8uUORp3.js";import"./readiness-model-DGhavIGL.js";import"./model-BduHoV36.js";import"./maintenance-CytxQZSK.js";import"./geometry-DmALubR9.js";import"./board-model-CK9PFMfF.js";import"./location-picker-D0OnlVrR.js";import"./device-activity-logic-BV9RCYhb.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,d;n>=0;n--)(d=t[n])&&(e=(o?d(s,l,e):d(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),S(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await A().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof k&&t.status===404?this.off=!0:this.failed=u(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
      data-screen="tickets-detail"></ticket-detail>${b}`}};i.styles=[_,...C,P,y`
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
