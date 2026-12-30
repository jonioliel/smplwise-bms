import{a as c,K as h,fq as f,c as u,z as k,y as w,b as r,A as b,n as g,E as v,o as d,q as y}from"./index-DMovrgfE.js";import"./ticket-detail-9LKkiXmK.js";import"./sw-skeleton-DTofIVgk.js";import{a as $}from"./automations-glass-pa9VOS7g.js";import{m as x}from"./media-page-C8lZvZIS.js";import{a as P}from"./glass-BMmLIOS5.js";import{b as S}from"./bubble-chrome-DwYzqFeC.js";import{t as _}from"./tickets-BZeRRw5k.js";import{a as C,t as A}from"./model-B6ON11fD.js";import{g as I}from"./map-text-BZ15xPMi.js";import{t as m}from"./text-Bw0xv1mf.js";import{t as O}from"./chip-selected-CpubLB_y.js";import"./sw-logo-art-PLtEZJxU.js";import"./lead-reserve-CJwBk9MH.js";import"./read-back-DxRk8RFp.js";import"./tickets-costs-Bxw-lLTF.js";import"./tickets-costs-mock-DKDuTmI8.js";import"./cost-model-CzILQ19x.js";import"./bytes-YNH61tyU.js";import"./pad-CImDeuHV.js";import"./drawer-model-D6lQlUjc.js";import"./drawer-text-CgYYuyMz.js";import"./icons-DgNWklJv.js";import"./late-answer-By1nD8n-.js";import"./live-C1x6RkOf.js";import"./tickets-s4-jqfOZmu1.js";import"./org-locations-text-pTP4qkyj.js";import"./readiness-model-DGhavIGL.js";import"./model-mXwEpxmL.js";import"./maintenance-DXHvXg2g.js";import"./geometry-DnsldwCR.js";import"./board-model-_gFyHQBN.js";import"./unit-name-Blv6iOLB.js";import"./location-picker-DjYHzhcQ.js";import"./device-activity-logic-D6b20TKW.js";var M=Object.defineProperty,T=Object.getOwnPropertyDescriptor,a=(t,s,l,o)=>{for(var e=o>1?void 0:o?T(s,l):s,n=t.length-1,p;n>=0;n--)(p=t[n])&&(e=(o?p(s,l,e):p(e))||e);return o&&e&&M(s,l,e),e};let i=class extends c{constructor(){super(...arguments),this.bubbleSkin=new h(this),this.ticketId="",this.module=null,this.failed="",this.off=!1,this.retry=()=>{this.failed="",this.module=null,this.loadModule()}}connectedCallback(){super.connectedCallback(),P(this),this.loadModule()}async loadModule(){this.failed="";try{const t=await _().module();this.module=t,f(t.name),this.off=!t.enabled}catch(t){t instanceof u&&t.status===404?this.off=!0:this.failed=k(t)}}skeleton(){return r`<div class="page" data-tickets-state="loading" role="status" aria-busy="true" aria-label=${w("states.loading")}>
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
