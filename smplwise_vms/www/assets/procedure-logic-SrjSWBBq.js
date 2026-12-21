import{n as $,E as y,o as h,a as _,h2 as k,z as f,lh as E,li as S,fs as g,b as a,A as u,lj as H,q as z}from"./index-O0nXcM5m.js";import{D as m,a as D,b,s as L,i as t}from"./incidents-CSNnhbAl.js";import{l as x}from"./live-C8xhRgkC.js";var C=Object.defineProperty,M=Object.getOwnPropertyDescriptor,c=(s,i,e,o)=>{for(var n=o>1?void 0:o?M(i,e):i,l=s.length-1,r;l>=0;l--)(r=s[l])&&(n=(o?r(i,e,n):r(n))||n);return o&&n&&C(i,e,n),n};const w=new Set(["incident.merge_window_s","incident.door_window_s"]);let d=class extends _{constructor(){super(...arguments),this.sheet=!1,this.values=null,this.draft={},this.bounds=m,this.canEdit=!1,this.error="",this.saving=!1,this.invalid=new Set,this.station=k()}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const s=await D();this.values={...b,...s.settings},this.bounds={...m,...s.bounds??{}},this.canEdit=s.can_edit,this.draft={},this.error=""}catch(s){this.error=f(s)}}v(s){return s in this.draft?this.draft[s]:this.values?.[s]}set(s,i){this.draft={...this.draft,[s]:i}}setInt(s,i){const e=this.bounds[s],o=Number(i),n=w.has(s)?Math.round(o*60):Math.round(o),l=i.trim()!==""&&Number.isFinite(o)&&e.kind==="int"&&n>=e.min&&n<=e.max,r=new Set(this.invalid);l?(r.delete(s),this.set(s,n)):r.add(s),this.invalid=r}async save(){if(!(!this.values||this.invalid.size||!Object.keys(this.draft).length)){this.saving=!0;try{const s=await L(this.draft);this.values={...b,...s.settings},this.draft={},this.error="",E(s.settings["incident.enabled"]),S(),this.dispatchEvent(new CustomEvent("saved",{detail:s.settings,bubbles:!0,composed:!0}))}catch(s){this.error=f(s)||t("sError")}finally{this.saving=!1}}}cancel(){this.draft={},this.invalid=new Set,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}toggle(s,i){const e=!!this.v(s);return a`<sw-toggle .checked=${x(e)} label=${i} labelHidden data-setting=${s} ?disabled=${!this.canEdit}
      @change=${g(e,()=>this.set(s,!e))}></sw-toggle>`}num(s,i){const e=this.bounds[s],o=Number(this.v(s)),n=w.has(s)?o/60:o,l=e.kind==="int"?w.has(s)?e.min/60:e.min:0,r=e.kind==="int"?w.has(s)?e.max/60:e.max:0;return a`<input type="number" inputmode="numeric" min=${l} max=${r} step="1" .value=${String(n)} aria-label=${i} data-setting=${s}
      aria-invalid=${this.invalid.has(s)?"true":"false"} ?disabled=${!this.canEdit} @input=${p=>this.setInt(s,p.target.value)} />`}row(s,i,e){return a`<div class="srow"><div class="tx"><b>${s}</b><span>${i}</span></div>${e}</div>`}render(){if(this.error&&!this.values)return a`<sw-state-panel state="error" heading=${t("sError")} hint=${this.error} actionLabel=${t("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.values)return a`<sw-state-panel state="loading"></sw-state-panel>`;const s=this.v("incident.red_dot"),i=Object.keys(this.draft).length>0;return a`<div class="card" data-incident-settings>
      ${this.sheet?a`<div class="hd"><h2>${t("sTitle")}</h2><span class="sp"></span><sw-button size="sm" variant="ghost" data-settings-close @click=${()=>this.cancel()}>${t("sClose")}</sw-button></div>`:u}
      <div class="grid">
        ${this.row(t("sEnabled"),t("sEnabledHint"),this.toggle("incident.enabled",t("sEnabled")))}
        ${this.row(t("sAuto"),t("sAutoHint"),this.toggle("incident.auto_open.alarm",t("sAuto")))}
        ${this.row(t("sMerge"),t("sMergeHint"),a`${this.num("incident.merge_window_s",t("sMerge"))}<span class="unit">${t("sMinutes",{n:""}).trim()}</span>`)}
        ${this.row(t("sLive"),t("sLiveHint"),a`<span class="unit">${t("sDesktop")}</span>${this.num("incident.max_live",t("sDesktop"))}<span class="unit">${t("sPhone")}</span>${this.num("incident.max_live_phone",t("sPhone"))}`)}
        ${this.row(t("sSnap"),t("sTimesHint"),this.num("incident.snapshot_refresh_s",t("sSnap")))}
        ${this.row(t("sRefresh"),t("sTimesHint"),this.num("incident.refresh_s",t("sRefresh")))}
        ${this.row(t("sHidden"),t("sTimesHint"),this.num("incident.hidden_stop_s",t("sHidden")))}
        ${this.row(t("sDoorWindow"),t("sDoorWindowHint"),this.num("incident.door_window_s",t("sDoorWindow")))}
        ${this.row(t("sRadius"),t("sRadiusHint"),this.num("incident.near_radius_pct",t("sRadius")))}
        ${this.row(t("sDot"),t("sDotHint"),a`<sw-segmented label=${t("sDot")} data-setting="incident.red_dot" value=${s} ?disabled=${!this.canEdit}
            @change=${e=>this.set("incident.red_dot",e.detail.value)}
            .options=${[{value:"active",label:t("sDotActive"),attrs:{"data-dot":"active"}},{value:"off",label:t("sDotOff"),attrs:{"data-dot":"off"}}]}></sw-segmented>`)}
        ${this.row(t("sClock"),t("sClockHint"),this.toggle("incident.header_clock",t("sClock")))}
        ${this.row(t("sRetention"),t("sRetentionHint"),this.num("incidents.retention_days",t("sRetention")))}
        ${this.row(t("sProcedures"),t("sProceduresHint"),this.toggle("incident.procedures.enabled",t("sProcedures")))}
        ${this.sheet?u:this.row(t("sLook"),t("sLookHint"),a`<span class="unit">${t("sLookMin")}</span>${this.num("incident.stats.look_min",t("sLookMin"))}<span class="unit">${t("sLookShare")}</span>${this.num("incident.stats.look_share",t("sLookShare"))}`)}
        ${this.row(t("sStation"),t("sStationHint"),a`<sw-toggle .checked=${x(this.station)} label=${t("sStation")} labelHidden data-station-auto-open
          @change=${g(this.station,()=>{this.station=!this.station,H(this.station)})}></sw-toggle>`)}
        ${this.row(t("sRecipients"),t("sRecipientsHint"),a`<a href="#/system/notifications" data-recipients-link>${t("sRecipientsLink")}</a>`)}
      </div>
      <div class="foot">
        <span class="msg ${this.error?"err":""}">${this.error||(this.canEdit?"":t("sReadOnly"))}</span>
        ${this.sheet?a`<sw-button data-settings-cancel @click=${()=>this.cancel()}>${t("sCancel")}</sw-button>`:u}
        ${this.canEdit?a`<sw-button variant="primary" data-settings-save ?disabled=${!i||this.invalid.size>0||this.saving} @click=${()=>void this.save()}>${t("sSave")}</sw-button>`:u}
      </div>
    </div>`}};d.styles=$`
    :host { display: block; }
    .hd { display: flex; align-items: center; gap: 8px; margin-block-end: 6px; }
    .hd h2 { margin: 0; font-size: var(--sw-fs-xl); color: var(--sw-heading); }
    .hd .sp { flex: 1; }
    .card { background: var(--sw-surface-solid, var(--sw-surface)); border: 1px solid var(--sw-border); border-radius: var(--sw-r-lg); padding: 12px 18px 14px; box-shadow: var(--sw-shadow-1); max-inline-size: 760px; }
    :host([sheet]) .card { border: 0; box-shadow: none; padding: 0; max-inline-size: none; }
    .grid { display: grid; grid-template-columns: minmax(0, 1fr); }
    @media (min-width: 900px) { :host(:not([sheet])) .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 28px; } }
    .srow { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-block-start: 1px solid var(--sw-border); min-inline-size: 0; }
    .tx { flex: 1; min-inline-size: 0; }
    .tx b { display: block; font-size: var(--sw-fs-base); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .tx span { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    input[type='number']:focus-visible, a:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: 2px; }
    /* CR-CMP2-SEGMENTED-C-2450: the red-dot choice is sw-segmented; the form keeps its compact key (26 px, 2 px track, the small
       regular label, the chosen key in the heading ink) through the knobs */
    sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: var(--sw-r-xs);
      --sw-seg-h: 26px;
      --sw-seg-key-pad: 10px;
      --sw-seg-fs: var(--sw-fs-sm);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-semibold);
      --sw-seg-on-fg: var(--sw-seg-key-ink, var(--sw-heading));
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
    }
    @media (hover: hover) and (pointer: fine) {
      a:hover { text-decoration: underline; }
    }
    input[type='number'] { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: 1px solid var(--sw-border-strong); border-radius: var(--sw-r-sm); padding: 3px 6px; min-block-size: 28px; inline-size: 64px; }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .unit { color: var(--sw-text-3); font-size: var(--sw-fs-xs); white-space: nowrap; }
    a { color: var(--sw-accent-text); font-size: var(--sw-fs-sm); white-space: nowrap; text-decoration: none; }
    .foot { display: flex; gap: 8px; justify-content: flex-end; align-items: center; padding-block-start: 8px; border-block-start: 1px solid var(--sw-border); }
    .foot .msg { flex: 1; font-size: var(--sw-fs-sm); color: var(--sw-text-3); }
    .foot .err { color: var(--sw-danger-text); }
    @media (max-width: 767px) {
      /* the live-budget row (four controls) and the long hints wrap under their label instead of squeezing it */
      .srow { flex-wrap: wrap; }
      .tx { flex-basis: 100%; }
      .foot { flex-wrap: wrap; }
      .foot .msg { flex-basis: 100%; }
      .foot sw-button { flex: 1 1 auto; }
    }
    @media (max-width: 767px) and (pointer: coarse) {
      input[type='number'] { min-block-size: 44px; }
      sw-segmented { --sw-seg-h: 44px; }
    }
  `;c([y({type:Boolean,reflect:!0})],d.prototype,"sheet",2);c([h()],d.prototype,"values",2);c([h()],d.prototype,"draft",2);c([h()],d.prototype,"bounds",2);c([h()],d.prototype,"canEdit",2);c([h()],d.prototype,"error",2);c([h()],d.prototype,"saving",2);c([h()],d.prototype,"invalid",2);c([h()],d.prototype,"station",2);d=c([z("incident-settings-form")],d);function I(s,i){if(!s.name.trim()||!s.steps.length||s.steps.length>i)return t("peInvalid");for(const e of s.steps){if(!e.text.trim())return t("peInvalid");if(e.kind==="call"&&!(e.contact?.name.trim()||e.contact?.phone.trim()))return t("peInvalid");if(e.kind==="call"&&e.contact?.phone&&!/^[0-9+*#() -]*$/.test(e.contact.phone))return t("peInvalid")}return""}function A(s){return{name:s.name,note:s.note,active:s.active,steps:s.steps.map(i=>({...i,contact:i.contact?{...i.contact}:null}))}}const v=8;function T(s){const i=s.replace(/[^0-9+*#]/g,"");return/[0-9]/.test(i)?`tel:${i.replace(/#/g,"%23")}`:null}function N(s,i,e){const o=i.trim().toLocaleLowerCase(),n=[...s.filter(p=>p.builtin),...s.filter(p=>!p.builtin)].filter(p=>!o||p.name.toLocaleLowerCase().includes(o)),l=Math.max(1,Math.ceil(n.length/v)),r=Math.min(Math.max(0,e),l-1);return{items:n.slice(r*v,r*v+v),total:n.length,page:r,pages:l}}export{v as P,A as a,I as d,N as p,T as t};
