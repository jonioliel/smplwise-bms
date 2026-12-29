import{hu as be,n as E,o as u,a as ee,K as te,vO as fe,jq as Y,O as I,vP as ge,vQ as we,vR as ye,ep as xe,vS as ke,eo as _e,cz as Ie,ag as Oe,ah as Se,bw as G,e1 as X,z as _,ec as J,b as l,vT as ze,A as m,jg as Ee,ji as Ce,jh as Te,kg as Le,kh as De,vU as Re,vV as Fe,av as R,q as j,E as se,cA as i,vW as Pe,vX as Ae,u8 as F,Q as Ne,J as je,bm as ae,bo as Z,vY as Ke,aw as P,ky as ne,as as he,aQ as b,b4 as ue,jr as qe,y as W,vZ as Be}from"./index-DXmHMiqE.js";import"./home-screen-options-T20oZ5J0.js";import{b as ie}from"./bubble-chrome-Dg-wwMk6.js";import{t as p}from"./system-a-DBlbX8Gq.js";import"./area-row-editor-0MwCp2us.js";import{t as v}from"./media-eI0vW1bi.js";import{S as Ue}from"./system-diagnostics-Ba1_PHQO.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-BQAQDbTV.js";import"./read-back-Bc8q-RG1.js";import"./settings-D3mAsAML.js";import"./long-lists-C2ypCX03.js";import"./skins-CTu3iwkt.js";import"./skin-control-BLX-cGOK.js";import"./system-b-Bz6ngPxK.js";import"./toast-controller-BPX0Tkjm.js";import"./edit-conflict-box-D02Tdv0L.js";import"./sw-edit-conflict-BzvAUqSS.js";import"./shared-rows-DQiTWODV.js";import"./live-DL5uDcES.js";import"./ha-sync-status-B_KPLKHs.js";import"./plan-quality-Dk-yVOdl.js";import"./quality-mode-D6GkmyuS.js";import"./map-PszknFzJ.js";var Me=Object.defineProperty,He=Object.getOwnPropertyDescriptor,w=(e,t,s,a)=>{for(var r=a>1?void 0:a?He(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&Me(t,s,r),r};function Ve(e,t){const s=(r,o,c,$,k="wg")=>R`<rect class=${k} x=${r} y=${o} width=${c} height=${$} rx="3"/>`,a=(r,o,c)=>R`${[0,1,2,3,4,5].map($=>s(r+$*c/6,o,c/6-2,7,"kp"))}`;if(e==="a")return R`${s(4,4,30,22)}${s(37,4,30,22)}${s(70,4,22,22)}${s(95,4,21,22)}${a(4,30,112)}
      ${s(4,41,24,34,"fl")}${s(31,41,42,34,"fl")}${s(76,41,40,34,"fl")}`;if(e==="b"){const r=t==="end"?4:84,o=t==="end"?38:4;return R`${a(o,4,78)}${s(r,4,32,14)}${s(r,21,32,22)}${s(r,46,32,12)}${s(r,61,32,14)}
      ${s(o,15,34,28,"fl")}${s(o+38,15,40,28,"fl")}${s(o,46,78,29,"fl")}`}return R`${s(4,4,28,14)}${s(35,4,28,14)}${s(66,4,24,14)}${s(93,4,23,14)}${a(4,22,112)}
    ${s(4,34,34,41,"fl")}${s(41,34,34,41,"fl")}${s(78,34,38,41,"fl")}`}let g=class extends ee{constructor(){super(...arguments),this.bubbleSkin=new te(this),this.direction=fe,this.side="end",this.form={screen:Y(I()?null:ge()),info:"auto",view:"cards"},this.areas=[],this.buildings=[],this.floorTitleLines=we,this.bulkIdle=ye,this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),I()&&(xe().then(e=>{this.canEdit=e.can_edit;const t=ke(e.settings);this.direction=t.direction,this.side=t.side;const s=e.settings,a=_e(s);this.form={screen:Y(s["home.screen"]),info:a.infoStyle,view:s["devices.default_view"]==="tiles"?"tiles":"cards"},this.floorTitleLines=a.floorTitleLines,this.bulkIdle=a.bulkIdle}).catch(()=>{}),Ie().then(e=>this.areas=e.floors.flatMap(t=>t.areas.map(s=>({id:s.area_id,name:s.name,floor:t.name,counts:s.counts})))).catch(()=>this.areas=[]),Promise.all([Oe(),Se()]).then(([e,t])=>this.buildings=e?t.sites.flatMap(s=>(s.buildings??[]).map(a=>({id:a.id,name:a.name}))):[]).catch(()=>this.buildings=[]))}async save(e){if(!this.canEdit||this.busy)return;const t={direction:this.direction,side:this.side};this.direction=e.direction??this.direction,this.side=e.side??this.side,this.busy=!0,this.error="";try{const s={};e.direction&&(s["home.direction"]=e.direction),e.side&&(s["home.side"]=e.side),await G("settings",s),X(),this.message=p("המסך הראשי נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.direction=t.direction,this.side=t.side,this.error=_(s)}finally{this.busy=!1}}async saveChoice(e,t){if(!this.canEdit||this.busy||!I())return;const s={floorTitleLines:this.floorTitleLines,bulkIdle:this.bulkIdle};e==="home.floor_title_lines"?this.floorTitleLines=t:this.bulkIdle=t,this.busy=!0,this.error="";try{await G("settings",{[e]:t}),X(),this.message=J("saved"),setTimeout(()=>this.message="",2500)}catch(a){this.floorTitleLines=s.floorTitleLines,this.bulkIdle=s.bulkIdle,this.error=_(a)}finally{this.busy=!1}}choiceRow(e,t,s,a,r,o,c){return l`<div class="row" data-home-choice=${t}><span>${e}</span><sw-segmented label=${e} value=${r} ?disabled=${o||this.busy} @change=${$=>c($.detail.value)}
      .options=${s.map($=>({value:$,label:a[$],attrs:{"data-home-choice-option":$}}))}></sw-segmented></div>`}async saveForm(e){if(!this.canEdit||this.busy||!I())return;const t=this.form,s=ze(t,e);if(Object.keys(s).length){this.form=e,this.busy=!0,this.error="";try{const a=await G("settings",s);X(),a?.settings?.["home.screen"]&&(this.form={...e,screen:Y(a.settings["home.screen"])}),this.message=J("saved"),setTimeout(()=>this.message="",2500)}catch(a){this.form=t,this.error=_(a)}finally{this.busy=!1}}}render(){const e=!this.canEdit||!I();return l`<sw-card heading=${p("מסך ראשי")} subheading=${p("הכיוון של מסך ״ראשי״ לכל המשתמשים במתקן")} data-home-screen-settings>
      <div class="opts" role="group" aria-label=${p("כיוון המסך הראשי")}>
        ${Ee.map(t=>l`<button type="button" class="opt" data-home-dir-option=${t} aria-pressed=${String(this.direction===t)} ?disabled=${e||this.busy} @click=${()=>void this.save({direction:t})}>
            <svg class="thumb" viewBox="0 0 120 80" aria-hidden="true" data-home-dir-thumb=${t}>${Ve(t,this.side)}</svg>
            <span class="cap"><span class="let">${Ce[t]}</span>${Te[t]}</span>
          </button>`)}
      </div>
      ${this.direction==="b"?l`<div class="row"><span>${p("צד הלוח")}</span><sw-segmented label=${p("צד הלוח")} value=${this.side} ?disabled=${e||this.busy} @change=${t=>void this.save({side:t.detail.value})}
      .options=${Le.map(t=>({value:t,label:De[t],attrs:{"data-home-side-option":t}}))}></sw-segmented></div>`:m}
      <h3 class="hs-h" data-home-screen-options-heading>${J("heading")}</h3>
      <home-screen-options .value=${this.form} .areas=${this.areas} .buildings=${this.buildings} ?editable=${!e&&!this.busy} @hs-change=${t=>void this.saveForm(t.detail)}></home-screen-options>
      ${this.choiceRow(p("שם קומה ארוך בכותרת כרטיס"),"floor-title-lines",Re,{2:p("שתי שורות"),3:p("שלוש שורות"),1:p("שורה אחת עם ...")},this.floorTitleLines,e,t=>void this.saveChoice("home.floor_title_lines",t))}
      ${this.choiceRow(p('כפתור "כבה הכל" כשאין מה לכבות'),"bulk-idle",Fe,{disabled:p("מושבת"),enabled:p("לחיץ תמיד")},this.bulkIdle,e,t=>void this.saveChoice("home.bulk_idle",t))}
      <div class="row">
        <sw-button size="sm" icon="edit" data-home-edit-link @click=${()=>location.hash="#/devices/building?edit=1"} ?disabled=${e}>${p("עריכת המסך הראשי")}</sw-button>
        ${this.message?l`<span class="ok" role="status" data-home-message>${this.message}</span>`:m}
        ${this.error?l`<span class="err" role="alert">${this.error}</span>`:m}
        ${e?l`<span class="muted">${I()?p("שינוי ההגדרות דורש הרשאת מנהל מערכת."):p("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`:m}
      </div>
    </sw-card>`}};g.styles=[E`
    :host {
      display: block;
    }
    .opts {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 12px;
    }
    button.opt {
      all: unset;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px;
      border: 2px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      cursor: pointer;
    }
    button.opt[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    button.opt:disabled {
      cursor: default;
      opacity: 0.75;
    }
    button.opt:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    svg.thumb {
      inline-size: 100%;
      block-size: auto;
      aspect-ratio: 120 / 80;
      background: var(--sw-bg);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
    }
    svg.thumb .wg {
      fill: var(--sw-accent);
      opacity: 0.85;
    }
    svg.thumb .kp {
      fill: var(--sw-border-strong);
    }
    svg.thumb .fl {
      fill: var(--sw-surface-3);
      stroke: var(--sw-border-strong);
      stroke-width: 0.6;
    }
    .cap {
      display: flex;
      align-items: baseline;
      gap: 6px;
      font-weight: var(--sw-fw-semibold);
    }
    .cap .let {
      color: var(--sw-accent-text);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-block-start: 12px;
    }
    .ok {
      color: var(--sw-live);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    ${be}
    .hs-h {
      margin: 18px 0 8px;
      font-size: var(--sw-fs-md);
      color: var(--sw-heading);
    }
  `,ie];w([u()],g.prototype,"direction",2);w([u()],g.prototype,"side",2);w([u()],g.prototype,"form",2);w([u()],g.prototype,"areas",2);w([u()],g.prototype,"buildings",2);w([u()],g.prototype,"floorTitleLines",2);w([u()],g.prototype,"bulkIdle",2);w([u()],g.prototype,"canEdit",2);w([u()],g.prototype,"busy",2);w([u()],g.prototype,"message",2);w([u()],g.prototype,"error",2);g=w([j("system-home-screen")],g);var Qe=Object.defineProperty,Ye=Object.getOwnPropertyDescriptor,H=(e,t,s,a)=>{for(var r=a>1?void 0:a?Ye(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&Qe(t,s,r),r};let T=class extends ee{constructor(){super(...arguments),this.theme="default",this.scheme="light",this.disabled=!1}pick(e,t){this.dispatchEvent(new CustomEvent("devices-pick",{detail:{key:e,value:t},bubbles:!0,composed:!0}))}render(){return l`<div class="lbl">${i("ערכת צבעים")}<span class="muted">${i("הצבעים של אזור החשמל וההתקנים בסגנון זכוכית, בהיר וכהה, וצבעי הכרטיסים שנבחרים בעורך הפריסה (לפי תפקיד: הדגשה, חם, קריר ...) - בשני הסגנונות.")}</span></div>
      <div class="themes" role="group" aria-label=${i("ערכת צבעים")} data-devices-themes>
        ${Pe.map(e=>{const t=s=>l`<span class="prev" style=${F({background:s.preview.backdrop})}>
            <i style=${F({background:s.preview.surface})}></i>
            <i style=${F({background:`linear-gradient(135deg, color-mix(in srgb, ${s.preview.on} 55%, transparent), ${s.preview.surface})`})}></i>
            <b style=${F({background:s.preview.accent})}></b>
          </span>`;return l`<button type="button" class="theme" data-devices-theme-swatch=${e.id} aria-pressed=${String(this.theme===e.id)} ?disabled=${this.disabled} @click=${()=>this.pick("devices.theme",e.id)}>
            <span class="pair" aria-hidden="true">${t(e.light)}${t(e.dark)}</span>
            <span class="roles" aria-hidden="true">${Ae.map(s=>l`<span style=${F({background:`rgb(${e.light.roles[s].rgb})`})}></span>`)}</span>
            <span class="cap">${e.name}<span class="muted">${e.hint}</span></span>
          </button>`})}
      </div>
      <div class="scheme">
        <span class="lbl">${i("בהיר או כהה")}<span class="muted">${i('ברירת המחדל בהיר, כמו שאר המערכת. "לפי המכשיר" עובר לכהה רק במכשיר שמוגדר כהה. חל על סגנון הזכוכית.')}</span></span>
        <select data-set-devices-scheme ?disabled=${this.disabled} @change=${e=>this.pick("devices.scheme",e.target.value)}>
          <option value="light" ?selected=${this.scheme==="light"}>${i("בהיר")}</option>
          <option value="dark" ?selected=${this.scheme==="dark"}>${i("כהה")}</option>
          <option value="auto" ?selected=${this.scheme==="auto"}>${i("לפי המכשיר")}</option>
        </select>
      </div>`}};T.styles=E`
    :host {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .lbl {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text);
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .muted {
      font-weight: var(--sw-fw-regular);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .themes {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    /* R5-DEVICES-297: a swatch is a raised key (shadow 1, no outline); the chosen one carries the accent ring and a deeper shadow;
       a press sinks it, hover for a fine pointer only */
    button.theme {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 8px;
      border: 2px solid transparent;
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface-2);
      box-shadow: var(--sw-shadow-1);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-base);
      text-align: start;
      cursor: pointer;
      inline-size: 184px;
      transition: transform var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-med) var(--sw-ease), border-color var(--sw-t-med) var(--sw-ease);
    }
    @media (hover: hover) and (pointer: fine) {
      button.theme:hover:not(:disabled) {
        box-shadow: var(--sw-shadow-2);
      }
    }
    button.theme:active:not(:disabled) {
      transform: scale(var(--sw-press-scale, 1));
    }
    button.theme[aria-pressed='true'] {
      border-color: var(--sw-accent);
      box-shadow: var(--sw-shadow-2), 0 0 0 3px var(--sw-accent-soft);
    }
    @media (prefers-reduced-motion: reduce) {
      button.theme {
        transition-duration: 0.01ms;
      }
    }
    button.theme:disabled {
      cursor: default;
    }
    .pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      block-size: 76px;
    }
    .prev {
      border-radius: var(--sw-r-sm);
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      overflow: hidden;
    }
    .prev i {
      display: block;
      border-radius: var(--sw-r-2xs);
      block-size: 14px;
    }
    .prev b {
      display: block;
      inline-size: 60%;
      block-size: 6px;
      border-radius: 3px;
    }
    .roles {
      display: flex;
      gap: 3px;
      padding-inline: 2px;
    }
    .roles span {
      inline-size: 12px;
      block-size: 12px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.08);
    }
    .cap {
      display: flex;
      align-items: baseline;
      gap: 6px;
      padding-inline: 2px;
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .cap .muted {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .scheme {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    select {
      min-block-size: 32px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      padding-inline: 8px;
    }
  `;H([se()],T.prototype,"theme",2);H([se()],T.prototype,"scheme",2);H([se({type:Boolean})],T.prototype,"disabled",2);T=H([j("devices-theme-picker")],T);var Ge=Object.defineProperty,L=(e,t,s,a)=>{for(var r=void 0,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=c(t,s,r)||r);return r&&Ge(t,s,r),r};const oe=E`
  table {
    inline-size: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: var(--sw-fs-base);
  }
  th,
  td {
    text-align: start;
    padding: 10px 10px;
    border-block-end: 1px solid var(--sw-border);
    vertical-align: middle;
  }
  th {
    background: var(--sw-surface-2);
    color: var(--sw-heading, var(--sw-text));
    font-weight: var(--sw-fw-bold);
    white-space: nowrap;
  }
  th:first-child {
    border-start-start-radius: var(--sw-r-md);
  }
  th:last-child {
    border-start-end-radius: var(--sw-r-md);
  }
`,$e=E`
  :host {
    display: block;
  }
  .bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-block-end: 8px;
  }
  input[type='search'],
  select {
    font: inherit;
    font-size: var(--sw-fs-sm);
    min-block-size: 36px;
    padding: 0 10px;
    border: 1px solid var(--sw-border);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-text);
  }
  input[type='search'] {
    flex: 1;
    min-inline-size: 180px;
  }
  .note,
  .muted {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  td:nth-child(2) {
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading, var(--sw-text));
  }
  input[type='checkbox'] {
    inline-size: 18px;
    block-size: 18px;
  }
  .cards {
    display: none;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding-block: 8px;
  }
  @media (max-width: 599px) {
    table {
      display: none;
    }
    .cards {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .card {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: 2px 10px;
      align-items: center;
      padding: 10px 12px;
      border: 0;
      background: var(--sw-surface-2);
      border-radius: var(--sw-r-md);
      min-block-size: 48px;
      font-weight: var(--sw-fw-semibold);
    }
    .card .sub {
      grid-column: 2;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-regular);
      color: var(--sw-text-2);
    }
    .actions.bulk {
      position: sticky;
      inset-block-end: 0;
      background: var(--sw-surface);
      border-block-start: 1px solid var(--sw-border);
      z-index: 1;
    }
  }
`,A=100;class V extends ee{constructor(){super(...arguments),this.rows=null,this.error="",this.sections=[]}connectedCallback(){super.connectedCallback(),this.load().then(()=>{const t=Ne().params.get("section");t!==null&&this.sections.includes(t)&&requestAnimationFrame(()=>this.scrollIntoView({block:"start"}))})}async load(){try{this.rows=await this.fetchRows(),this.error=""}catch(t){this.error=_(t)}}errorCard(t){return l`<sw-card heading=${this.heading}><sw-state-panel compact state="error" heading=${t} hint=${this.error}></sw-state-panel></sw-card>`}loadingCard(){return l`<sw-card heading=${this.heading}><sw-state-panel compact state="loading"></sw-state-panel></sw-card>`}}L([u()],V.prototype,"rows");L([u()],V.prototype,"error");class D extends V{constructor(){super(...arguments),this.selected=new Set,this.shown=A,this.busy=!1,this.result="",this.last=null}setFilter(t){this.f={...this.f,...t},this.shown=A}toggle(t,s,a,r){const o=new Set(this.selected),c=a&&this.last?this.range(r,this.last,t):[t];for(const $ of c)s?o.add($):o.delete($);this.last=t,this.selected=o}floorOptions(t){return[...new Map(t.filter(s=>s.floor_id).map(s=>[s.floor_id,s.floor_name??s.floor_id])).entries()]}areaOptions(t){const s=this.f.floor;return[...new Map(t.filter(a=>a.area_id&&(!s||a.floor_id===s)).map(a=>[a.area_id,a.area_name??a.area_id])).entries()]}place(t){return[t.floor_name,t.area_name].filter(Boolean).join(` ${i("‹")} `)||i("ללא שיוך")}async postChunks(t,s,a){let r=0,o=0;for(const c of this.chunk(s)){const $=await je(t,{entity_ids:c,...a});r+=$.changed,o+=$.refused}return{changed:r,refused:o}}}L([u()],D.prototype,"selected");L([u()],D.prototype,"shown");L([u()],D.prototype,"busy");L([u()],D.prototype,"result");var Xe=Object.defineProperty,Je=Object.getOwnPropertyDescriptor,me=(e,t,s,a)=>{for(var r=a>1?void 0:a?Je(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&Xe(t,s,r),r};const We={ac:i("מיזוג"),heating:i("חימום")};let M=class extends V{constructor(){super(...arguments),this.busyId="",this.heading=i("מיזוג וחימום")}async fetchRows(){return(await ae("devices/climate-kinds")).climate}async choose(e,t){this.busyId=e.entity_id;try{await Z(`devices/entities/${encodeURIComponent(e.entity_id)}/climate-kind`,{kind:t}),this.error="",await this.load()}catch(s){this.error=_(s)}finally{this.busyId=""}}render(){const e=this.heading;return this.rows===null&&this.error?this.errorCard(i("לא ניתן לטעון את התקני האקלים")):this.rows?this.rows.length?l`<sw-card heading=${e} subheading=${i("התקן שאינו יכול לקרר (אין לו מצב קירור, ייבוש או מאוורר) נספר כחימום. אפשר לקבוע ידנית לכל התקן.")} data-climate-kind-admin>
      <table>
        <thead><tr><th>${i("שם")}</th><th>${i("אזור")}</th><th>${i("סוג")}</th></tr></thead>
        <tbody>${this.rows.map(t=>l`<tr data-entity=${t.entity_id}>
            <td>${P(ne(t))}<div class="muted tech" ${Ke} dir="ltr" title=${i("מזהה טכני (להעתקה)")}>${t.entity_id}</div></td>
            <td>${t.area_name??i("ללא שיוך")}</td>
            <td><select data-climate-kind=${t.entity_id} aria-label=${i("סוג {name}",{name:ne(t)})} ?disabled=${this.busyId===t.entity_id} @change=${s=>void this.choose(t,s.target.value)}>
              <option value="auto" ?selected=${t.set===null}>${i("אוטומטי ({type})",{type:We[t.auto]})}</option>
              <option value="ac" ?selected=${t.set==="ac"}>${i("מיזוג")}</option>
              <option value="heating" ?selected=${t.set==="heating"}>${i("חימום")}</option>
            </select></td>
          </tr>`)}</tbody>
      </table>
      ${this.error?l`<div class="err" role="alert">${this.error}</div>`:m}
    </sw-card>`:m:this.loadingCard()}};M.styles=[oe,E`
    :host {
      display: block;
    }
    td:first-child {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    select {
      font: inherit;
      font-size: var(--sw-fs-base);
      min-block-size: 38px;
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .tech {
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      user-select: all;
      overflow-wrap: anywhere;
    }
    .err {
      color: var(--sw-danger);
    }
  `];me([u()],M.prototype,"busyId",2);M=me([j("devices-climate-kind-admin")],M);const Ze=["valve","water_heater"],le=["switch","outlet","light","fan","heater","water_heater","valve"],O={switch:i("מתג"),outlet:i("שקע"),light:i("תאורה"),fan:i("מאוורר"),heater:i("תנור חימום"),water_heater:i("דוד מים"),valve:i("ברז / השקיה")},de={q:"",kind:"",source:"",floor:"",area:""},et=e=>!!(e.q.trim()||e.kind||e.source||e.floor||e.area);function tt(e,t){const s=t.q.trim().toLocaleLowerCase();return e.filter(a=>!(t.kind&&a.kind!==t.kind||t.source==="manual"&&a.set===null||t.source==="auto"&&a.set!==null||t.floor&&a.floor_id!==t.floor||t.area&&a.area_id!==t.area||s&&![a.name,a.entity_id,a.area_name??"",a.floor_name??""].some(r=>r.toLocaleLowerCase().includes(s))))}function st(e,t,s){const a=e.filter(o=>t.has(o.entity_id));if(s==="auto")return{ids:a.filter(o=>o.set!==null).map(o=>o.entity_id),skipped:0};const r=a.filter(o=>o.options.includes(s));return{ids:r.filter(o=>o.set!==s).map(o=>o.entity_id),skipped:a.length-r.length}}function at(e,t,s){const a=t?e.findIndex(o=>o.entity_id===t):-1,r=e.findIndex(o=>o.entity_id===s);return a<0||r<0?[s]:e.slice(Math.min(a,r),Math.max(a,r)+1).map(o=>o.entity_id)}const it=500;function ot(e,t=it){const s=[];for(let a=0;a<e.length;a+=t)s.push(e.slice(a,a+t));return s}const rt=e=>e==="auto"?i("אוטומטי"):O[e];function nt(e,t){return e==="auto"?i("להחזיר {n} התקנים לסוג אוטומטי (לפי השם)?",{n:t}):i('לקבוע את הסוג "{type}" ל־{n} התקנים?',{type:O[e],n:t})}function lt(e,t,s){const a=e==="auto"?i("{n} התקנים חזרו לסוג אוטומטי",{n:t}):i('נקבע הסוג "{type}" ל־{n} התקנים',{type:O[e],n:t});return s?`${a}. ${i("{n} לא שונו.",{n:s})}`:`${a}.`}var dt=Object.defineProperty,ct=Object.getOwnPropertyDescriptor,K=(e,t,s,a)=>{for(var r=a>1?void 0:a?ct(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&dt(t,s,r),r};let S=class extends D{constructor(){super(...arguments),this.bubbleSkin=new te(this),this.f={...de},this.bulkKind="water_heater",this.confirm=null,this.busyId="",this.heading=i("סוגי התקנים"),this.sections=["device-types"],this.range=at,this.chunk=e=>ot(e)}async fetchRows(){return(await ae("devices/device-types")).devices}async chooseOne(e,t){this.busyId=e.entity_id;try{await Z(`devices/entities/${encodeURIComponent(e.entity_id)}/device-type`,{kind:t}),this.result="",await this.load()}catch(s){this.result=_(s),await this.load()}finally{this.busyId=""}}async apply(){const e=this.confirm;if(e){this.busy=!0;try{const{changed:t,refused:s}=await this.postChunks("devices/device-types",e.ids,{kind:e.kind});this.result=lt(e.kind,t,s),this.selected=new Set}catch(t){this.result=_(t)}finally{this.confirm=null,this.busy=!1,await this.load()}}}async setBulkOn(e,t){this.busyId=e.entity_id;try{await Z(`devices/entities/${encodeURIComponent(e.entity_id)}/bulk-on`,{allowed:t}),this.result=""}catch(s){this.result=_(s)}finally{this.busyId="",await this.load()}}bulkOn(e){return!e.set||!Ze.includes(e.set)?m:l`<label class="bulk-on muted"><sw-toggle controlled size="sm" labelHidden in-label label=${i("לכלול בהדלק הכל")} data-type-bulk-on=${e.entity_id} .checked=${!!e.bulk_on_allowed}
        ?disabled=${this.busyId===e.entity_id||this.busy}
        @change=${t=>void this.setBulkOn(e,he(t))}></sw-toggle>${i("לכלול בהדלק הכל")}</label>`}typeSelect(e){return l`<select data-type-select=${e.entity_id} aria-label=${i("סוג {name}",{name:e.name})} ?disabled=${this.busyId===e.entity_id||this.busy}
      @change=${t=>void this.chooseOne(e,t.target.value)}>
      <option value="auto" ?selected=${e.set===null}>${i("אוטומטי ({type})",{type:O[e.auto]})}</option>
      ${e.options.map(t=>l`<option value=${t} ?selected=${e.set===t}>${O[t]}</option>`)}
    </select>`}render(){const e=this.heading,t=this.rows;if(this.error&&!t)return this.errorCard(i("לא ניתן לטעון את ההתקנים"));if(!t)return this.loadingCard();const s=this.f,a=tt(t,s),r=a.slice(0,this.shown),o=this.floorOptions(t),c=this.areaOptions(t),$=d=>this.place(d),k=d=>{if(d.set===null)return l`<span class="muted" data-type-source="auto">${i("אוטומטי")}</span>`;const x=d.set_at?ue(new Date(d.set_at)):"";return l`<span class="manual" data-type-source="manual">${i("ידני")}</span>${d.set_by||x?l`<div class="muted">${[d.set_by,x].filter(Boolean).join(" · ")}</div>`:m}`},h=d=>l`<input type="checkbox" data-type-row=${d.entity_id} aria-label=${i("בחר {name}",{name:d.name})} .checked=${this.selected.has(d.entity_id)} @click=${x=>this.toggle(d.entity_id,x.currentTarget.checked,x.shiftKey,a)} />`,y=st(t,this.selected,this.bulkKind),C=t.filter(d=>d.set!==null).length;return l`<sw-card heading=${e} subheading=${i("הסוג של מתג נקבע לפי השם שלו, למשל 'דוד' או 'ברז'. אפשר לקבוע סוג ידנית - הוא קובע את הסמל ואת הכרטיס בחלון הפעילות.")} data-device-types>
      ${t.length?l`<div class="bar">
              <input type="search" data-type-search placeholder=${i("חיפוש לפי שם, אזור או מזהה…")} aria-label=${i("חיפוש התקנים")} .value=${s.q} @input=${d=>this.setFilter({q:d.target.value})} />
              <select data-type-filter-kind aria-label=${i("סוג")} @change=${d=>this.setFilter({kind:d.target.value})}>
                <option value="" ?selected=${!s.kind}>${i("כל הסוגים")}</option>
                ${le.map(d=>l`<option value=${d} ?selected=${s.kind===d}>${O[d]}</option>`)}
              </select>
              <select data-type-filter-source aria-label=${i("מקור")} @change=${d=>this.setFilter({source:d.target.value})}>
                <option value="" ?selected=${!s.source}>${i("אוטומטי וידני")}</option>
                <option value="auto" ?selected=${s.source==="auto"}>${i("אוטומטי")}</option>
                <option value="manual" ?selected=${s.source==="manual"}>${i("ידני")} (${b(C)})</option>
              </select>
              <select data-type-floor aria-label=${i("קומה")} @change=${d=>this.setFilter({floor:d.target.value,area:""})}><option value="">${i("כל הקומות")}</option>${o.map(([d,x])=>l`<option value=${d} ?selected=${s.floor===d}>${x}</option>`)}</select>
              <select data-type-area aria-label=${i("אזור")} @change=${d=>this.setFilter({area:d.target.value})}><option value="">${i("כל האזורים")}</option>${c.map(([d,x])=>l`<option value=${d} ?selected=${s.area===d}>${x}</option>`)}</select>
              ${et(s)?l`<sw-button size="sm" variant="ghost" data-type-reset @click=${()=>this.setFilter({...de})}>${i("נקה סינון")}</sw-button>`:m}
            </div>
            <div class="note" data-type-counts>${a.length===t.length?i("{n} התקנים",{n:b(t.length)}):i("{n} מתוך {total} התקנים",{n:b(a.length),total:b(t.length)})}</div>`:m}
      ${a.length?l`<table>
              <thead><tr><th><span class="muted">${i("בחירה")}</span></th><th>${i("שם")}</th><th>${i("קומה ‹ אזור")}</th><th>${i("סוג")}</th><th>${i("מקור")}</th></tr></thead>
              <tbody>${r.map(d=>l`<tr data-entity=${d.entity_id}><td>${h(d)}</td><td>${P(d.name)}<div class="muted">${d.entity_id}</div></td><td>${$(d)}</td><td>${this.typeSelect(d)}${this.bulkOn(d)}</td><td>${k(d)}</td></tr>`)}</tbody>
            </table>
            <div class="cards">${r.map(d=>l`<div class="card" data-entity=${d.entity_id}>${h(d)}<span>${P(d.name)}</span><span class="sub">${$(d)} · ${k(d)}</span>${this.typeSelect(d)}${this.bulkOn(d)}</div>`)}</div>`:l`<sw-state-panel icon=${t.length?"filter":"sensor"} compact state="empty" heading=${t.length?i("אין התקנים שמתאימים לסינון"):i("אין מתגים")} data-type-empty></sw-state-panel>`}
      ${a.length>this.shown?l`<sw-button size="sm" data-type-more @click=${()=>this.shown+=A}>${i("הצג עוד")} (${b(a.length-this.shown)})</sw-button>`:m}
      ${t.length?l`<div class="actions bulk">
            <span data-type-selected>${i("נבחרו {n}",{n:b(this.selected.size)})}</span>
            <sw-button size="sm" data-type-all ?disabled=${!a.length} @click=${()=>this.selected=new Set([...this.selected,...a.map(d=>d.entity_id)])}>${i("בחר הכול")} (${b(a.length)})</sw-button>
            <sw-button size="sm" variant="ghost" data-type-clear ?disabled=${!this.selected.size} @click=${()=>this.selected=new Set}>${i("נקה בחירה")}</sw-button>
            <select data-type-bulk-kind aria-label=${i("סוג לנבחרים")} @change=${d=>this.bulkKind=d.target.value}>
              ${le.map(d=>l`<option value=${d} ?selected=${this.bulkKind===d}>${O[d]}</option>`)}
              <option value="auto" ?selected=${this.bulkKind==="auto"}>${i("החזר לאוטומטי")}</option>
            </select>
            <sw-button size="sm" variant="primary" data-type-bulk-apply ?disabled=${!y.ids.length||this.busy} @click=${()=>this.confirm={kind:this.bulkKind,ids:y.ids}}>${i("החל על הנבחרים")}${y.ids.length?` (${b(y.ids.length)})`:""}</sw-button>
            ${y.skipped?l`<span class="muted" data-type-skipped>${i("{n} לא יכולים לקבל את הסוג הזה",{n:b(y.skipped)})}</span>`:m}
          </div>`:m}
      ${this.result?l`<div class="note" role="status" data-type-result>${this.result}</div>`:m}
      ${this.confirm?this.renderConfirm(this.confirm):m}
    </sw-card>`}renderConfirm(e){return l`<sw-dialog open ?locked=${this.busy} data-type-dialog heading=${i("שינוי סוג")} @close=${()=>this.confirm=null}>
      <div data-type-question>${nt(e.kind,e.ids.length)}</div>
      <div class="actions">
        <sw-button data-type-cancel autofocus @click=${()=>this.confirm=null}>${i("ביטול")}</sw-button>
        <sw-button variant="primary" data-type-confirm ?disabled=${this.busy} @click=${()=>void this.apply()}>${rt(e.kind)} (${b(e.ids.length)})</sw-button>
      </div>
    </sw-dialog>`}};S.styles=[$e,oe,E`
    .manual {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-accent-text, var(--sw-text));
    }
    td select {
      min-inline-size: 180px;
    }
    .err {
      color: var(--sw-danger);
    }
    .bulk-on {
      display: flex;
      gap: 6px;
      align-items: center;
      margin-block-start: 4px;
      min-block-size: 32px;
    }
    @media (max-width: 599px) {
      .card {
        gap: 4px 10px;
      }
      .card select,
      .card .bulk-on {
        grid-column: 2;
        inline-size: 100%;
      }
    }
  `,ie];K([u()],S.prototype,"f",2);K([u()],S.prototype,"bulkKind",2);K([u()],S.prototype,"confirm",2);K([u()],S.prototype,"busyId",2);S=K([j("devices-type-admin")],S);const pt=e=>e==="dismiss"?"unprotect":e,N=e=>e.alarm_managed||e.doors_layer||!!e.media_managed,q=e=>e.suggested&&!e.protected;function ht(e){return e.alarm_managed?"alarm":e.doors_layer?"doors":e.media_managed?"media":e.protected?"protected":q(e)?"suggested":"unprotected"}const ut={alarm:v("נשלט ממסך האזעקה"),doors:v("בשכבת הדלתות"),media:v("נשלט ממסך המולטימדיה"),suggested:v("מוצע להגנה"),protected:v("מוגן"),unprotected:v("לא מוגן")},ce={q:"",status:"",category:"",floor:"",area:"",sort:"name"};function $t(e,t){const s=t.q.trim().toLowerCase(),a=e.filter(o=>!(s&&!`${o.name} ${o.area_name??""} ${o.floor_name??""} ${o.entity_id}`.toLowerCase().includes(s)||t.status==="protected"&&!o.protected||t.status==="suggested"&&!q(o)||t.status==="unprotected"&&o.protected||t.category&&o.category!==t.category||t.floor&&o.floor_id!==t.floor||t.area&&o.area_id!==t.area)),r=o=>t.sort==="area"?`${o.floor_name??"￿"} ${o.area_name??"￿"} ${o.name}`:o.name;return a.sort((o,c)=>r(o).localeCompare(r(c),"he"))}const mt=e=>!!(e.q.trim()||e.status||e.category||e.floor||e.area),pe=e=>e.filter(t=>q(t)&&!N(t)).map(t=>t.entity_id);function vt(e,t,s){const a=s?.protected??t.filter(o=>o.protected).length,r=s?.suggested??t.filter(q).length;return`${v("{shown} מתוך {total} מתגים · {protectedN} מוגנים",{shown:e,total:s?.switches??t.length,protectedN:a})}${r?v(" · {suggestedN} מוצעים להגנה",{suggestedN:r}):""}`}function bt(e,t,s){const a=t?e.findIndex(o=>o.entity_id===t):-1,r=e.findIndex(o=>o.entity_id===s);return a<0||r<0?[s]:e.slice(Math.min(a,r),Math.max(a,r)+1).filter(o=>!N(o)).map(o=>o.entity_id)}function U(e,t,s){return t.filter(a=>s.has(a.entity_id)&&!N(a)).filter(a=>e==="protect"?!a.protected:e==="unprotect"?a.protected:q(a)).map(a=>a.entity_id)}const ft=500;function gt(e,t=ft){const s=[];for(let a=0;a<e.length;a+=t)s.push(e.slice(a,a+t));return s}function wt(e,t,s){return`${e==="protect"||e==="approve"?v("הוגנו {changed} מתגים",{changed:t}):e==="unprotect"?v("הוסרה ההגנה מ־{changed} מתגים",{changed:t}):v("נדחתה ההצעה ל־{changed} מתגים",{changed:t})}${s?v(" · {refused} לא שונו (שליטה ממסך אחר או בשכבת הדלתות, או לא מתג)",{refused:s}):""}`}const yt={protect:{heading:v("הגנה על מתגים"),button:v("הגן"),danger:!1},approve:{heading:v("הגנה על המתגים המוצעים"),button:v("הגן"),danger:!1},unprotect:{heading:v("הסרת הגנה"),button:v("הסר הגנה"),danger:!0},dismiss:{heading:v("דחיית הצעה"),button:v("דחה הצעה"),danger:!1}};function xt(e,t){return e==="unprotect"?v("{n} מתגים ייכללו ב'כבה הכל' ובפעולות קבוצתיות. להמשיך?",{n:t}):e==="dismiss"?v("לדחות את ההצעה להגן על {n} מתגים? 'כבה הכל' ופעולות קבוצתיות ימשיכו לחול כרגיל.",{n:t}):v("להגן על {n} מתגים? 'כבה הכל' ופעולות קבוצתיות לא יחולו על מתג מוגן.",{n:t})}var kt=Object.defineProperty,_t=Object.getOwnPropertyDescriptor,B=(e,t,s,a)=>{for(var r=a>1?void 0:a?_t(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&kt(t,s,r),r};let z=class extends D{constructor(){super(...arguments),this.bubbleSkin=new te(this),this.summary=null,this.categories=[],this.f={...ce},this.confirm=null,this.heading=i("מתגים מוגנים"),this.sections=["protected-switches","bulk-safe"],this.range=bt,this.chunk=e=>gt(e)}async fetchRows(){const e=await ae("devices/bulk-protected");return this.summary=e.summary,this.categories=e.categories??[],e.switches}ask(e,t){t.length&&(this.confirm={action:e,ids:t})}async apply(){const e=this.confirm;if(e){this.busy=!0;try{const{changed:t,refused:s}=await this.postChunks("devices/bulk-protected",e.ids,{action:pt(e.action)});this.result=wt(e.action,t,s),this.selected=new Set,this.confirm=null,await this.load()}catch(t){this.result=_(t),this.confirm=null,await this.load()}finally{this.busy=!1}}}render(){const e=this.rows,t=this.heading;if(this.error)return this.errorCard(i("לא ניתן לטעון את המתגים"));if(!e)return this.loadingCard();const s=this.f,a=$t(e,s),r=a.slice(0,this.shown),o=this.floorOptions(e),c=this.areaOptions(e),$=a.filter(n=>!N(n)),k=pe(e).length,h=n=>this.place(n),y=n=>{const f=ht(n);return l`<span class=${f==="protected"?"yes":f==="suggested"?"wait":"no"} data-status=${f}>${ut[f]}</span>`},C=n=>n.source==="auto"?l`<span title=${n.rule??""}>${i("הצעה אוטומטית")}${n.category_label?` · ${n.category_label}`:""}</span>`:n.source==="manual"?i("ידני"):l`<span class="muted">—</span>`,d=n=>n.protected&&n.reviewed?l`<span class="yes" aria-label=${i("אושר")}>✓</span>`:l`<span class="muted">—</span>`,x=n=>{const f=n.reviewed_at??n.marked_at,ve=n.reviewed_at?n.reviewed_by:n.marked_by;return f?[ve,ue(new Date(f))].filter(Boolean).join(" · "):""},re=n=>l`<input type="checkbox" data-protected-row=${n.entity_id} aria-label=${i("בחר {name}",{name:n.name})} .checked=${this.selected.has(n.entity_id)} ?disabled=${N(n)} @click=${f=>this.toggle(n.entity_id,f.currentTarget.checked,f.shiftKey,a)} />`,Q=n=>U(n,e,this.selected).length;return l`<sw-card heading=${t} subheading=${i("מתגים מוגנים לא נכללים ב'כבה הכל' ובפעולות קבוצתיות. אפשר עדיין להפעיל אותם לבד, בתזמון ובאוטומציה.")} data-protected-switches>
      ${k?l`<div class="strip" role="status" data-protected-strip>
            <span class="grow">${i("{n} מתגים מוצעים להגנה לפי שם או סוג. עד שתאשרו, 'כבה הכל' כולל גם מתג מוצע",{n:b(k)})}</span>
            <sw-button size="sm" data-protected-show @click=${()=>this.setFilter({status:"suggested"})}>${i("הצג")}</sw-button>
            <sw-button size="sm" variant="primary" data-protected-approve-all ?disabled=${this.busy} @click=${()=>this.ask("approve",pe(e))}>${i("הגן על כולם")}</sw-button>
          </div>`:m}
      <div class="bar">
        <input type="search" data-protected-search placeholder=${i("חיפוש לפי שם, אזור או מזהה…")} aria-label=${i("חיפוש מתגים")} .value=${s.q} @input=${n=>this.setFilter({q:n.target.value})} />
        <select data-protected-status aria-label=${i("סטטוס")} @change=${n=>this.setFilter({status:n.target.value})}>
          <option value="" ?selected=${!s.status}>${i("הכל")}</option>
          <option value="protected" ?selected=${s.status==="protected"}>${i("מוגנים")}</option>
          <option value="suggested" ?selected=${s.status==="suggested"}>${i("מוצעים להגנה")}</option>
          <option value="unprotected" ?selected=${s.status==="unprotected"}>${i("לא מוגנים")}</option>
        </select>
        <select data-protected-category aria-label=${i("קטגוריה")} @change=${n=>this.setFilter({category:n.target.value})}><option value="">${i("כל הקטגוריות")}</option>${this.categories.map(n=>l`<option value=${n.id} ?selected=${s.category===n.id}>${n.label}</option>`)}</select>
        <select data-protected-floor aria-label=${i("קומה")} @change=${n=>this.setFilter({floor:n.target.value,area:""})}><option value="">${i("כל הקומות")}</option>${o.map(([n,f])=>l`<option value=${n} ?selected=${s.floor===n}>${f}</option>`)}</select>
        <select data-protected-area aria-label=${i("אזור")} @change=${n=>this.setFilter({area:n.target.value})}><option value="">${i("כל האזורים")}</option>${c.map(([n,f])=>l`<option value=${n} ?selected=${s.area===n}>${f}</option>`)}</select>
        ${mt(s)?l`<sw-button size="sm" variant="ghost" data-protected-reset @click=${()=>{this.f={...ce,sort:s.sort},this.shown=A}}>${i("נקה סינון")}</sw-button>`:m}
      </div>
      <div class="note" data-protected-counts>${vt(a.length,e,this.summary)}</div>
      ${a.length?l`<table>
              <thead><tr>
                <th><span class="muted">${i("בחירה")}</span></th>
                <th aria-sort=${s.sort==="name"?"ascending":"none"}><button type="button" data-protected-sort="name" @click=${()=>this.setFilter({sort:"name"})}>${i("שם")}</button></th>
                <th aria-sort=${s.sort==="area"?"ascending":"none"}><button type="button" data-protected-sort="area" @click=${()=>this.setFilter({sort:"area"})}>${i("קומה ‹ אזור")}</button></th>
                <th>${i("מוגן")}</th><th>${i("מקור")}</th><th>${i("אושר")}</th><th>${i("שונה על ידי")}</th>
              </tr></thead>
              <tbody>${r.map(n=>l`<tr data-entity=${n.entity_id}><td>${re(n)}</td><td>${P(n.name)}<div class="muted">${n.entity_id}</div></td><td>${h(n)}</td><td>${y(n)}</td><td>${C(n)}</td><td>${d(n)}</td><td class="muted">${x(n)}</td></tr>`)}</tbody>
            </table>
            <div class="cards">${r.map(n=>l`<label class="card" data-entity=${n.entity_id}>${re(n)}<span>${P(n.name)} · ${y(n)}</span><span class="sub">${h(n)}${n.source?l` · ${C(n)}`:m}</span></label>`)}</div>`:l`<sw-state-panel icon=${e.length?"filter":"power"} compact state="empty" heading=${e.length?i("אין מתגים שמתאימים לסינון"):i("אין מתגים")} data-protected-empty></sw-state-panel>`}
      ${a.length>this.shown?l`<sw-button size="sm" data-protected-more @click=${()=>this.shown+=A}>${i("הצג עוד")} (${b(a.length-this.shown)})</sw-button>`:m}
      <div class="actions bulk">
        <span data-protected-selected>${i("נבחרו {n} מתוך {total}",{n:b(this.selected.size),total:b(e.length)})}</span>
        <sw-button size="sm" data-protected-all ?disabled=${!$.length} @click=${()=>this.selected=new Set([...this.selected,...$.map(n=>n.entity_id)])}>${i("בחר הכול")} (${b($.length)})</sw-button>
        <sw-button size="sm" variant="ghost" data-protected-clear ?disabled=${!this.selected.size} @click=${()=>this.selected=new Set}>${i("נקה בחירה")}</sw-button>
        <sw-button size="sm" variant="primary" data-protected-do-protect ?disabled=${!Q("protect")} @click=${()=>this.ask("protect",U("protect",e,this.selected))}>${i("הגן")}</sw-button>
        <sw-button size="sm" data-protected-do-dismiss ?disabled=${!Q("dismiss")} @click=${()=>this.ask("dismiss",U("dismiss",e,this.selected))}>${i("דחה הצעה")}</sw-button>
        <sw-button size="sm" data-protected-do-unprotect ?disabled=${!Q("unprotect")} @click=${()=>this.ask("unprotect",U("unprotect",e,this.selected))}>${i("הסר הגנה")}</sw-button>
      </div>
      ${this.result?l`<div class="note" role="status" data-protected-result>${this.result}</div>`:m}
      ${this.confirm===null?m:this.renderConfirm(this.confirm)}
    </sw-card>`}renderConfirm(e){const t=yt[e.action];return l`<sw-dialog open ?locked=${this.busy} data-protected-dialog=${e.action} heading=${t.heading} @close=${()=>this.confirm=null}>
      <div data-protected-question>${xt(e.action,e.ids.length)}</div>
      ${e.action==="unprotect"?l`<div class="warn">${i("מתג יכול להיות דוד, משאבה או שער - ודאו שבטוח לכבות ולהדליק אותו יחד עם שאר המתגים.")}</div>`:m}
      <div class="actions">
        <sw-button data-protected-cancel autofocus @click=${()=>this.confirm=null}>${i("ביטול")}</sw-button>
        <sw-button variant=${t.danger?"danger":"primary"} data-protected-confirm ?disabled=${this.busy} @click=${()=>void this.apply()}>${t.button} (${b(e.ids.length)})</sw-button>
      </div>
    </sw-dialog>`}};z.styles=[$e,oe,E`
    .strip {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 12px;
      align-items: center;
      padding: 12px 14px;
      margin-block-end: 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text, var(--sw-text));
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .strip .grow {
      flex: 1;
      min-inline-size: 200px;
    }
    th button {
      font: inherit;
      font-weight: var(--sw-fw-bold);
      background: none;
      border: 0;
      padding: 0;
      cursor: pointer;
      color: inherit;
    }
    .yes,
    .wait,
    .no {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-block-size: 26px;
      padding: 0 10px;
      border-radius: 999px;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-sm);
      white-space: nowrap;
    }
    .yes {
      background: var(--sw-success-soft);
      color: var(--sw-success-text, var(--sw-success));
    }
    .wait {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text, var(--sw-warning));
    }
    .no {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .warn {
      padding: 8px 10px;
      margin-block: 8px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-warning-soft);
      font-size: var(--sw-fs-sm);
    }
  `,ie];B([u()],z.prototype,"summary",2);B([u()],z.prototype,"categories",2);B([u()],z.prototype,"f",2);B([u()],z.prototype,"confirm",2);z=B([j("devices-protected-switches")],z);function It(e){const t=I(),s=!t||!e.canEdit,a=["devices.style","devices.default_view","devices.density","devices.show_sensors","devices.area_row","devices.floor_row","devices.theme","devices.scheme","devices.glass_scheme","devices.area_design","devices.phone_cameras_first"],r={...e.settings??{},...e.draft}["devices.area_design"]==="sections"?"sections":"tiles",o=a.some(h=>h in e.draft),c=qe({...e.settings??{},...e.draft}),$=h=>e.set("devices.style",h),k=(h,y,C)=>l`<button type="button" class="swatch" data-devices-swatch=${h} aria-pressed=${String(c.style===h)} ?disabled=${s} @click=${()=>$(h)}>
    <span class=${`sw-prev ${h}`} aria-hidden="true"><i class="tree"></i><i class="on"></i><i></i><i></i><i class="on"></i></span>
    <span class="cap">${y}<span class="muted">${C}</span></span>
  </button>`;return l`<div class="sections">
    <system-home-screen></system-home-screen>
    <sw-card data-devices-settings heading=${p("חשמל והתקנים")} subheading=${p("המראה של מסכי החשמל וההתקנים לכל המשתמשים במתקן. תצוגה בלבד: כללי הבטיחות של פעולות מרוכזות (חלון אישור, תוקף, בלי מנעולים, אזעקה ושחרור דלתות) אינם הגדרה.")}>
      <div class="row"><span class="lbl">${p("סגנון")}<span class="muted">${p("Arx הוא המראה של שאר המערכת; זכוכית היא הסגנון מהמוקאפ שאושר: משטחים שקופים ומטושטשים, אריחים מעוגלים עם אייקון. שניהם מימין לשמאל.")}</span></span>
        <sw-field class="ctl"><select data-set-devices-style ?disabled=${s} @change=${h=>$(h.target.value==="glass"?"glass":"smplwise")}>
          <option value="smplwise" ?selected=${c.style==="smplwise"}>Arx</option><option value="glass" ?selected=${c.style==="glass"}>${p("זכוכית")}</option>
        </select></sw-field></div>
      <div class="swatches" role="group" aria-label=${p("תצוגה מקדימה של הסגנונות")} data-devices-style-preview>
        ${k("smplwise","Arx",p("לבן, קווים דקים"))}
        ${k("glass",p("זכוכית"),p("שקוף, מעוגל, אייקונים"))}
      </div>
      <devices-theme-picker data-devices-theme-picker .theme=${c.theme} .scheme=${c.scheme} ?disabled=${s} @devices-pick=${h=>e.set(h.detail.key,h.detail.value)}></devices-theme-picker>
      <div class="row" data-glass-scheme-row><span class="lbl">${W("glassScheme.label")}<span class="muted">${W("glassScheme.hint")}</span></span>
        <sw-field class="ctl"><select data-set-glass-scheme ?disabled=${s} @change=${h=>e.set("devices.glass_scheme",h.target.value)}>
          ${Be.map(h=>l`<option value=${h} ?selected=${c.glassScheme===h}>${W(`glassScheme.${h}`)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("תצוגת הפתיחה של המבנה")}<span class="muted">${p('מה שמשתמש רואה בפעם הראשונה. מי שבחר בעצמו "כרטיסים" או "אריחים" ממשיך עם הבחירה שלו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-view ?disabled=${s} @change=${h=>e.set("devices.default_view",h.target.value==="tiles"?"tiles":"cards")}>
          <option value="cards" ?selected=${c.defaultView==="cards"}>${p("כרטיסים: עץ המבנה וכרטיסי קומה")}</option><option value="tiles" ?selected=${c.defaultView==="tiles"}>${p("אריחים: אריח לכל אזור")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("כיוון מסך האזור")}<span class="muted">${p('אריחים צפופים: כרטיס לכל סוג התקנים, בעמודות. מקטעים ברצף: קטע אחרי קטע עם הכותרת בצד והחיישנים לצידם. משתמש עם ההרשאה "התאמה אישית של מסכי חשמל והתקנים" יכול לבחור אחרת רק לעצמו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-area-design ?disabled=${s} @change=${h=>e.set("devices.area_design",h.target.value==="sections"?"sections":"tiles")}>
          <option value="tiles" ?selected=${r==="tiles"}>${p("אריחים צפופים")}</option><option value="sections" ?selected=${r==="sections"}>${p("מקטעים ברצף")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("צפיפות")}<span class="muted">${p("דחוסה: אריחים, שורות ורווחים קטנים יותר, יותר אזורים במסך אחד")}</span></span>
        <sw-field class="ctl"><select data-set-devices-density ?disabled=${s} @change=${h=>e.set("devices.density",h.target.value==="compact"?"compact":"comfortable")}>
          <option value="comfortable" ?selected=${c.density==="comfortable"}>${p("מרווחת")}</option><option value="compact" ?selected=${c.density==="compact"}>${p("דחוסה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("חיישנים")}<span class="muted">${p("כרטיס החיישנים במסך האזור ומונה החיישנים במסך המבנה")}</span></span>
        <sw-field class="ctl"><select data-set-devices-sensors ?disabled=${s} @change=${h=>e.set("devices.show_sensors",h.target.value==="false"?"false":"true")}>
          <option value="true" ?selected=${c.showSensors}>${p("מוצג")}</option><option value="false" ?selected=${!c.showSensors}>${p("מוסתר")}</option>
        </select></sw-field></div>
      <div class="row" data-phone-cams-first-row><span class="lbl">${p("בטלפון: מצלמות לפני שאר הכרטיסים באזור")}<span class="muted">${p("בסידור האוטומטי של הטלפון כרטיסי המצלמות של אזור באים לפני התאורה ושאר הכרטיסים, כך שבכל עמוד נכנסות יותר מצלמות. כשיש באזור הרבה מצלמות, שאר הכרטיסים מוצגים בעמוד משלהם אחרי המצלמות. פריסת טלפון שסודרה ידנית לא משתנה.")}</span></span>
        <sw-toggle data-set-devices-phone-cams-first ?disabled=${s} .checked=${c.phoneCamsFirst} label=${p("בטלפון: מצלמות לפני שאר הכרטיסים באזור")} labelHidden @change=${h=>e.set("devices.phone_cameras_first",he(h)?"true":"false")}></sw-toggle></div>
      <div data-area-row-setting style="margin-block:12px">
        <div class="lbl" style="margin-block-end:8px"><strong>${p("מה מוצג ליד שם האזור")}</strong><span class="muted">${p("בשורת כל אזור ובכותרת הקומה, שורה אחת בלי גלישה. הסדר קובע: בטלפון מוצגים רק הפריטים שמעל הקו, השאר נאספים ל־+N. כל השאר תמיד בתוך האזור. מי שמוגדרת לו התאמה אישית של המסך יכול לבחור אחרת לעצמו.")}</span></div>
        <area-row-editor style="display:block;max-inline-size:460px" data-area-row-editor-settings .area=${c.areaRow} .floor=${c.floorRow} ?disabled=${s} @area-row-change=${h=>{e.set("devices.area_row",h.detail.area),e.set("devices.floor_row",h.detail.floor)}}></area-row-editor>
      </div>
      <div class="muted" data-devices-layout-next style="margin-block-start:8px">${p('הפריסה עצמה (מיקום וגודל של כרטיסים ואריחים, כותרת, אייקון, גודל טקסט וצבע לפי תפקיד) נערכת במסך המבנה ובמסך האזור, בכפתור "ערוך פריסה".')}</div>
      ${e.canEdit&&t?e.renderSaveRow({tab:"devices",hook:"data-save-devices",disabled:!o||e.busy,onSave:()=>e.save()}):l`<div class="muted" data-devices-readonly>${t?p("שינוי ההגדרות דורש הרשאת מנהל מערכת."):p("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
    </sw-card>
    ${t&&e.canEdit?l`<devices-climate-kind-admin data-section="climate-kind"></devices-climate-kind-admin>`:m}
    ${t&&e.canEdit?l`<devices-type-admin data-section="device-types"></devices-type-admin>`:m}
    ${t&&e.canEdit?l`<devices-protected-switches data-section="protected-switches"></devices-protected-switches>`:m}
  </div>`}Ue.tabViews.devices=It;
