import{a as m,K as u,z as g,b as n,A as h,n as w,o,E as p}from"./index-BK3WaSAh.js";var f=Object.defineProperty,a=(c,t,s,e)=>{for(var r=void 0,d=c.length-1,l;d>=0;d--)(l=c[d])&&(r=l(t,s,r)||r);return r&&f(t,s,r),r};const b=["hours","days","months"],y=w`
  :host {
    display: contents;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 4px 0 8px;
  }
  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .form .wide {
    grid-column: 1 / -1;
  }
  @media (max-width: 520px) {
    .form {
      grid-template-columns: 1fr;
    }
  }
`;class i extends m{constructor(t){super(),this.bubbleSkin=new u(this),this.meterId="",this.canManage=!1,this.detail=null,this.phase="loading",this.error="",this.chartError=!1,this.dlg="",this.busy=!1,this.actionError="",this.seq=0,this.rseq=0,this.range=t}willUpdate(t){t.has("meterId")&&this.meterId&&this.load()}fire(t){this.dispatchEvent(new CustomEvent(t,{bubbles:!0,composed:!0}))}async load(){const t=++this.seq;this.phase="loading",this.beforeLoad?.();try{const s=await this.fetchDetail();if(t!==this.seq)return;this.detail=s,this.phase="ready";const e=this.afterLoad(()=>t===this.seq);e&&await e}catch(s){if(t!==this.seq)return;this.error=g(s),this.phase="error"}}async refresh(){const t=this.seq,s=++this.rseq,e=this.meterId;try{const r=await this.fetchDetail();if(t!==this.seq||s!==this.rseq||e!==this.meterId)return;this.detail=r}catch{}}async loadSeries(){const t=this.range,s=t==="hours"?"1h":"1d",e=t==="hours"?1:t==="days"?30:365,r=new Date,d=new Date(r.getTime()-e*864e5);try{const l=await this.fetchSeries(t,s,d.toISOString(),r.toISOString());if(t!==this.range)return;l(),this.chartError=!1}catch{this.chartError=!0}}rangeSeg(t,s){return n`<sw-segmented label=${t} value=${this.range} @change=${e=>{this.range=e.detail.value,this.loadSeries()}}
      .options=${b.map(e=>({value:e,label:s(e),attrs:{"data-range":e}}))}></sw-segmented>`}actionsRow(t){return n`<div class="actions">
            <sw-button data-meter-rename @click=${t.onRename}>${t.rename}</sw-button>
            ${t.place?n`<sw-button data-meter-place @click=${t.onPlace}>${t.place}</sw-button>`:h}
            ${t.silent?n`<sw-button data-meter-silent @click=${t.onSilent}>${t.silent}</sw-button>`:h}
            <sw-button data-meter-replace @click=${t.onReplace}>${t.replace}</sw-button>
            <sw-button data-meter-pause ?disabled=${t.pauseDisabled} @click=${t.onPause}>${t.pause}</sw-button>
            <span class="sp"></span>
            <sw-button variant="danger" data-meter-remove @click=${t.onRemove}>${t.remove}</sw-button>
          </div>`}render(){const t=this.detail,s=this.texts(),e=t?this.titles(t):{heading:"",subheading:""};return n`
      <sw-drawer ?open=${!this.dlg} modal heading=${e.heading} subheading=${e.subheading} data-meter-drawer @close=${()=>{this.dlg||this.fire("close")}}>
        ${this.phase==="loading"?n`<sw-state-panel state="loading" compact></sw-state-panel>`:h}
        ${this.phase==="error"?n`<sw-state-panel state="error" compact heading=${s.loadError} hint=${this.error} actionLabel=${s.retry} @action=${()=>void this.load()}></sw-state-panel>`:h}
        ${this.phase==="ready"&&t?this.renderBody(t):h}
      </sw-drawer>
      ${this.renderDialogs()}`}}a([p()],i.prototype,"meterId");a([p({type:Boolean})],i.prototype,"canManage");a([o()],i.prototype,"detail");a([o()],i.prototype,"phase");a([o()],i.prototype,"error");a([o()],i.prototype,"range");a([o()],i.prototype,"chartError");a([o()],i.prototype,"dlg");a([o()],i.prototype,"busy");a([o()],i.prototype,"actionError");export{i as M,y as m};
