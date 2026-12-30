import{go as ye,n as E,o as $,a as te,K as se,rm as _e,hZ as X,N as O,rn as xe,ro as ke,rp as Oe,e3 as Ie,rq as Se,e2 as ze,cA as me,ad as Ee,ae as Ce,bd as Y,dN as J,z as k,dR as W,b as d,rr as Te,A as m,hN as Le,hP as De,hO as Re,iL as Fe,iM as Pe,rs as Ae,rt as Ne,as as R,q,E as ae,cB as i,ru as Ke,rv as qe,qS as F,O as Me,J as Be,b4 as ie,b6 as ee,at as A,ap as be,aN as v,aU as ve,h_ as je,y as Z,rw as Ue}from"./index-quW4A4Qy.js";import"./devices-BoMm4Bxv.js";import"./home-screen-options-3lKS9vI0.js";import{b as oe}from"./bubble-chrome-E0fhNrC5.js";import{t as p}from"./system-a-I7d_brFW.js";import{s as P}from"./saved-value-DitFW9II.js";import{T as He,e as le}from"./entity-label-DKHTNd6u.js";import{w as Ve,S as de}from"./sub-area-rows-DuRa2cfb.js";import"./area-row-editor-8GTUXXST.js";import{t as b}from"./media-DQZqsa7W.js";import{S as Ge}from"./system-diagnostics-CcgqLRi8.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-LEgRnv2M.js";import"./read-back-eUMdqEI1.js";import"./settings-CF_N9cGd.js";import"./ha-bridge-DWmhCklh.js";import"./long-lists-DylBGJgC.js";import"./skins-Clyjii79.js";import"./skin-control-BLX-cGOK.js";import"./system-b-WkQLmzW2.js";import"./toast-controller-BPX0Tkjm.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-CwXAA-nC.js";import"./ha-sync-status-BN39UoTg.js";import"./plan-quality-CUSQovUX.js";import"./quality-mode-4GYIfFIj.js";import"./map-lI3Q6nJC.js";var Qe=Object.defineProperty,Xe=Object.getOwnPropertyDescriptor,g=(e,t,s,a)=>{for(var o=a>1?void 0:a?Xe(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&Qe(t,s,o),o};function Ye(e,t){const s=(o,r,n,u,x="wg")=>R`<rect class=${x} x=${o} y=${r} width=${n} height=${u} rx="3"/>`,a=(o,r,n)=>R`${[0,1,2,3,4,5].map(u=>s(o+u*n/6,r,n/6-2,7,"kp"))}`;if(e==="a")return R`${s(4,4,30,22)}${s(37,4,30,22)}${s(70,4,22,22)}${s(95,4,21,22)}${a(4,30,112)}
      ${s(4,41,24,34,"fl")}${s(31,41,42,34,"fl")}${s(76,41,40,34,"fl")}`;if(e==="b"){const o=t==="end"?4:84,r=t==="end"?38:4;return R`${a(r,4,78)}${s(o,4,32,14)}${s(o,21,32,22)}${s(o,46,32,12)}${s(o,61,32,14)}
      ${s(r,15,34,28,"fl")}${s(r+38,15,40,28,"fl")}${s(r,46,78,29,"fl")}`}return R`${s(4,4,28,14)}${s(35,4,28,14)}${s(66,4,24,14)}${s(93,4,23,14)}${a(4,22,112)}
    ${s(4,34,34,41,"fl")}${s(41,34,34,41,"fl")}${s(78,34,38,41,"fl")}`}let w=class extends te{constructor(){super(...arguments),this.bubbleSkin=new se(this),this.direction=_e,this.side="end",this.form={screen:X(O()?null:xe()),info:"auto",view:"cards"},this.areas=[],this.buildings=[],this.floorTitleLines=ke,this.bulkIdle=Oe,this.canEdit=!1,this.busy=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),O()&&(Ie().then(e=>{this.canEdit=e.can_edit;const t=Se(e.settings);this.direction=t.direction,this.side=t.side;const s=e.settings,a=ze(s);this.form={screen:X(s["home.screen"]),info:a.infoStyle,view:s["devices.default_view"]==="tiles"?"tiles":"cards"},this.floorTitleLines=a.floorTitleLines,this.bulkIdle=a.bulkIdle}).catch(()=>{}),me().then(e=>this.areas=e.floors.flatMap(t=>t.areas.map(s=>({id:s.area_id,name:s.name,floor:t.name,counts:s.counts})))).catch(()=>this.areas=[]),Promise.all([Ee(),Ce()]).then(([e,t])=>this.buildings=e?t.sites.flatMap(s=>(s.buildings??[]).map(a=>({id:a.id,name:a.name}))):[]).catch(()=>this.buildings=[]))}async save(e){if(!this.canEdit||this.busy)return;const t={direction:this.direction,side:this.side};this.direction=e.direction??this.direction,this.side=e.side??this.side,this.busy=!0,this.error="";try{const s={};e.direction&&(s["home.direction"]=e.direction),e.side&&(s["home.side"]=e.side),await Y("settings",s),J(),this.message=p("המסך הראשי נשמר"),setTimeout(()=>this.message="",2500)}catch(s){this.direction=t.direction,this.side=t.side,this.error=k(s)}finally{this.busy=!1}}async saveChoice(e,t){if(!this.canEdit||this.busy||!O())return;const s={floorTitleLines:this.floorTitleLines,bulkIdle:this.bulkIdle};e==="home.floor_title_lines"?this.floorTitleLines=t:this.bulkIdle=t,this.busy=!0,this.error="";try{await Y("settings",{[e]:t}),J(),this.message=W("saved"),setTimeout(()=>this.message="",2500)}catch(a){this.floorTitleLines=s.floorTitleLines,this.bulkIdle=s.bulkIdle,this.error=k(a)}finally{this.busy=!1}}choiceRow(e,t,s,a,o,r,n){return d`<div class="row" data-home-choice=${t}><span>${e}</span><sw-segmented label=${e} value=${o} ?disabled=${r||this.busy} @change=${u=>n(u.detail.value)}
      .options=${s.map(u=>({value:u,label:a[u],attrs:{"data-home-choice-option":u}}))}></sw-segmented></div>`}async saveForm(e){if(!this.canEdit||this.busy||!O())return;const t=this.form,s=Te(t,e);if(Object.keys(s).length){this.form=e,this.busy=!0,this.error="";try{const a=await Y("settings",s);J(),a?.settings?.["home.screen"]&&(this.form={...e,screen:X(a.settings["home.screen"])}),this.message=W("saved"),setTimeout(()=>this.message="",2500)}catch(a){this.form=t,this.error=k(a)}finally{this.busy=!1}}}render(){const e=!this.canEdit||!O();return d`<sw-card heading=${p("מסך ראשי")} subheading=${p("הכיוון של מסך ״ראשי״ לכל המשתמשים במתקן")} data-home-screen-settings>
      <div class="opts" role="group" aria-label=${p("כיוון המסך הראשי")}>
        ${Le.map(t=>d`<button type="button" class="opt" data-home-dir-option=${t} aria-pressed=${String(this.direction===t)} ?disabled=${e||this.busy} @click=${()=>void this.save({direction:t})}>
            <svg class="thumb" viewBox="0 0 120 80" aria-hidden="true" data-home-dir-thumb=${t}>${Ye(t,this.side)}</svg>
            <span class="cap"><span class="let">${De[t]}</span>${Re[t]}</span>
          </button>`)}
      </div>
      ${this.direction==="b"?d`<div class="row"><span>${p("צד הלוח")}</span><sw-segmented label=${p("צד הלוח")} value=${this.side} ?disabled=${e||this.busy} @change=${t=>void this.save({side:t.detail.value})}
      .options=${Fe.map(t=>({value:t,label:Pe[t],attrs:{"data-home-side-option":t}}))}></sw-segmented></div>`:m}
      <h3 class="hs-h" data-home-screen-options-heading>${W("heading")}</h3>
      <home-screen-options .value=${this.form} .areas=${this.areas} .buildings=${this.buildings} ?editable=${!e&&!this.busy} @hs-change=${t=>void this.saveForm(t.detail)}></home-screen-options>
      ${this.choiceRow(p("שם קומה ארוך בכותרת כרטיס"),"floor-title-lines",Ae,{2:p("שתי שורות"),3:p("שלוש שורות"),1:p("שורה אחת עם ...")},this.floorTitleLines,e,t=>void this.saveChoice("home.floor_title_lines",t))}
      ${this.choiceRow(p('כפתור "כבה הכל" כשאין מה לכבות'),"bulk-idle",Ne,{disabled:p("מושבת"),enabled:p("לחיץ תמיד")},this.bulkIdle,e,t=>void this.saveChoice("home.bulk_idle",t))}
      <div class="row">
        <sw-button size="sm" icon="edit" data-home-edit-link @click=${()=>location.hash="#/devices/building?edit=1"} ?disabled=${e}>${p("עריכת המסך הראשי")}</sw-button>
        ${this.message?d`<span class="ok" role="status" data-home-message>${this.message}</span>`:m}
        ${this.error?d`<span class="err" role="alert">${this.error}</span>`:m}
        ${e?d`<span class="muted">${O()?p("שינוי ההגדרות דורש הרשאת מנהל מערכת."):p("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`:m}
      </div>
    </sw-card>`}};w.styles=[E`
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
    ${ye}
    .hs-h {
      margin: 18px 0 8px;
      font-size: var(--sw-fs-md);
      color: var(--sw-heading);
    }
  `,oe];g([$()],w.prototype,"direction",2);g([$()],w.prototype,"side",2);g([$()],w.prototype,"form",2);g([$()],w.prototype,"areas",2);g([$()],w.prototype,"buildings",2);g([$()],w.prototype,"floorTitleLines",2);g([$()],w.prototype,"bulkIdle",2);g([$()],w.prototype,"canEdit",2);g([$()],w.prototype,"busy",2);g([$()],w.prototype,"message",2);g([$()],w.prototype,"error",2);w=g([q("system-home-screen")],w);var Je=Object.defineProperty,We=Object.getOwnPropertyDescriptor,V=(e,t,s,a)=>{for(var o=a>1?void 0:a?We(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&Je(t,s,o),o};let D=class extends te{constructor(){super(...arguments),this.theme="default",this.scheme="light",this.disabled=!1}pick(e,t){this.dispatchEvent(new CustomEvent("devices-pick",{detail:{key:e,value:t},bubbles:!0,composed:!0}))}render(){return d`<div class="lbl">${i("ערכת צבעים")}<span class="muted">${i("הצבעים של אזור החשמל וההתקנים בסגנון זכוכית, בהיר וכהה, וצבעי הכרטיסים שנבחרים בעורך הפריסה (לפי תפקיד: הדגשה, חם, קריר ...) - בשני הסגנונות.")}</span></div>
      <div class="themes" role="group" aria-label=${i("ערכת צבעים")} data-devices-themes>
        ${Ke.map(e=>{const t=s=>d`<span class="prev" style=${F({background:s.preview.backdrop})}>
            <i style=${F({background:s.preview.surface})}></i>
            <i style=${F({background:`linear-gradient(135deg, color-mix(in srgb, ${s.preview.on} 55%, transparent), ${s.preview.surface})`})}></i>
            <b style=${F({background:s.preview.accent})}></b>
          </span>`;return d`<button type="button" class="theme" data-devices-theme-swatch=${e.id} aria-pressed=${String(this.theme===e.id)} ?disabled=${this.disabled} @click=${()=>this.pick("devices.theme",e.id)}>
            <span class="pair" aria-hidden="true">${t(e.light)}${t(e.dark)}</span>
            <span class="roles" aria-hidden="true">${qe.map(s=>d`<span style=${F({background:`rgb(${e.light.roles[s].rgb})`})}></span>`)}</span>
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
      </div>`}};D.styles=E`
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
  `;V([ae()],D.prototype,"theme",2);V([ae()],D.prototype,"scheme",2);V([ae({type:Boolean})],D.prototype,"disabled",2);D=V([q("devices-theme-picker")],D);var Ze=Object.defineProperty,C=(e,t,s,a)=>{for(var o=void 0,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=n(t,s,o)||o);return o&&Ze(t,s,o),o};const re=E`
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
`,fe=E`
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
`,N=100;class G extends te{constructor(){super(...arguments),this.rows=null,this.error="",this.sections=[]}connectedCallback(){super.connectedCallback(),this.load().then(()=>{const t=Me().params.get("section");t!==null&&this.sections.includes(t)&&requestAnimationFrame(()=>this.scrollIntoView({block:"start"}))})}async load(){try{this.rows=await this.fetchRows(),this.error=""}catch(t){this.error=k(t)}}errorCard(t){return d`<sw-card heading=${this.heading}><sw-state-panel compact state="error" heading=${t} hint=${this.error}></sw-state-panel></sw-card>`}loadingCard(){return d`<sw-card heading=${this.heading}><sw-state-panel compact state="loading"></sw-state-panel></sw-card>`}}C([$()],G.prototype,"rows");C([$()],G.prototype,"error");let ce=null;const et=()=>ce??=me().then(e=>new Map(e.floors.flatMap(t=>(t.sub_areas??[]).flatMap((s,a)=>s.area_ids.map(o=>[o,{sub_area_id:s.sub_area_id,name:s.name,position:a}])))),()=>new Map).finally(()=>setTimeout(()=>ce=null,5e3));class T extends G{constructor(){super(...arguments),this.selected=new Set,this.shown=N,this.busy=!1,this.result="",this.last=null,this.subOf=new Map}setFilter(t){this.f={...this.f,...t},this.shown=N}toggle(t,s,a,o){const r=new Set(this.selected),n=a&&this.last?this.range(o,this.last,t):[t];for(const u of n)s?r.add(u):r.delete(u);this.last=t,this.selected=r}floorOptions(t){return[...new Map(t.filter(s=>s.floor_id).map(s=>[s.floor_id,s.floor_name??s.floor_id])).entries()]}areaOptions(t){const s=this.f.floor,a=[...new Map(t.filter(n=>n.area_id&&(!s||n.floor_id===s)).map(n=>[n.area_id,n])).values()],o=new Set(a.filter(n=>this.subOf.has(n.area_id)).map(n=>n.floor_id)),r=new Map;for(const n of a){const u=o.has(n.floor_id)?`floor:${n.floor_id}`:n.area_id;r.set(u,[...r.get(u)??[],n])}return[...r.values()].flatMap(n=>Ve(n.map(u=>({row:{id:u.area_id,kind:"area",name:u.area_name??u.area_id,depth:0,count:0,dot:null},sub:this.subOf.get(u.area_id)})),"open").map(u=>[u.id,`${u.depth?" ":""}${u.name}`]))}narrowed(t){const s=this.f.area.startsWith(de)?this.f.area.slice(de.length):"";if(!s)return[t,this.f];const a=t.filter(o=>o.area_id&&this.subOf.get(o.area_id)?.sub_area_id===s);return[a.length?a:t,{...this.f,area:""}]}async load(){et().then(t=>this.subOf=t),await super.load()}place(t){return[t.floor_name,t.area_name].filter(Boolean).join(` ${i("‹")} `)||i("ללא שיוך")}async postChunks(t,s,a){let o=0,r=0;for(const n of this.chunk(s)){const u=await Be(t,{entity_ids:n,...a});o+=u.changed,r+=u.refused}return{changed:o,refused:r}}}C([$()],T.prototype,"selected");C([$()],T.prototype,"shown");C([$()],T.prototype,"busy");C([$()],T.prototype,"result");C([$()],T.prototype,"subOf");var tt=Object.defineProperty,st=Object.getOwnPropertyDescriptor,we=(e,t,s,a)=>{for(var o=a>1?void 0:a?st(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&tt(t,s,o),o};const at={ac:i("מיזוג"),heating:i("חימום")};let H=class extends G{constructor(){super(...arguments),this.busyId="",this.heading=i("מיזוג וחימום")}async fetchRows(){return(await ie("devices/climate-kinds")).climate}async choose(e,t){this.busyId=e.entity_id;try{await ee(`devices/entities/${encodeURIComponent(e.entity_id)}/climate-kind`,{kind:t}),this.error="",await this.load()}catch(s){this.error=k(s)}finally{this.busyId=""}}render(){const e=this.heading;return this.rows===null&&this.error?this.errorCard(i("לא ניתן לטעון את התקני האקלים")):this.rows?this.rows.length?d`<sw-card heading=${e} subheading=${i("התקן שאינו יכול לקרר (אין לו מצב קירור, ייבוש או מאוורר) נספר כחימום. אפשר לקבוע ידנית לכל התקן.")} data-climate-kind-admin>
      <table>
        <thead><tr><th>${i("שם")}</th><th>${i("אזור")}</th><th>${i("סוג")}</th></tr></thead>
        <tbody>${this.rows.map(t=>d`<tr data-entity=${t.entity_id}>
            <td>${A(le(t))}<div class="muted tech" ${He} dir="ltr" title=${i("מזהה טכני (להעתקה)")}>${t.entity_id}</div></td>
            <td>${t.area_name??i("ללא שיוך")}</td>
            <td><select data-climate-kind=${t.entity_id} aria-label=${i("סוג {name}",{name:le(t)})} ?disabled=${this.busyId===t.entity_id} @change=${s=>void this.choose(t,s.target.value)}>
              <option value="auto" .selected=${P(this.busyId===t.entity_id,t.set===null,t.entity_id)}>${i("אוטומטי ({type})",{type:at[t.auto]})}</option>
              <option value="ac" .selected=${P(this.busyId===t.entity_id,t.set==="ac",t.entity_id)}>${i("מיזוג")}</option>
              <option value="heating" .selected=${P(this.busyId===t.entity_id,t.set==="heating",t.entity_id)}>${i("חימום")}</option>
            </select></td>
          </tr>`)}</tbody>
      </table>
      ${this.error?d`<div class="err" role="alert">${this.error}</div>`:m}
    </sw-card>`:m:this.loadingCard()}};H.styles=[re,E`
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
  `];we([$()],H.prototype,"busyId",2);H=we([q("devices-climate-kind-admin")],H);const it=["valve","water_heater"],pe=["switch","outlet","light","fan","heater","water_heater","valve"],I={switch:i("מתג"),outlet:i("שקע"),light:i("תאורה"),fan:i("מאוורר"),heater:i("תנור חימום"),water_heater:i("דוד מים"),valve:i("ברז / השקיה")},he={q:"",kind:"",source:"",floor:"",area:""},ot=e=>!!(e.q.trim()||e.kind||e.source||e.floor||e.area);function rt(e,t){const s=t.q.trim().toLocaleLowerCase();return e.filter(a=>!(t.kind&&a.kind!==t.kind||t.source==="manual"&&a.set===null||t.source==="auto"&&a.set!==null||t.floor&&a.floor_id!==t.floor||t.area&&a.area_id!==t.area||s&&![a.name,a.entity_id,a.area_name??"",a.floor_name??""].some(o=>o.toLocaleLowerCase().includes(s))))}function nt(e,t,s){const a=e.filter(r=>t.has(r.entity_id));if(s==="auto")return{ids:a.filter(r=>r.set!==null).map(r=>r.entity_id),skipped:0};const o=a.filter(r=>r.options.includes(s));return{ids:o.filter(r=>r.set!==s).map(r=>r.entity_id),skipped:a.length-o.length}}function lt(e,t,s){const a=t?e.findIndex(r=>r.entity_id===t):-1,o=e.findIndex(r=>r.entity_id===s);return a<0||o<0?[s]:e.slice(Math.min(a,o),Math.max(a,o)+1).map(r=>r.entity_id)}const dt=500;function ct(e,t=dt){const s=[];for(let a=0;a<e.length;a+=t)s.push(e.slice(a,a+t));return s}const pt=e=>e==="auto"?i("אוטומטי"):I[e];function ht(e,t){return e==="auto"?i("להחזיר {n} התקנים לסוג אוטומטי (לפי השם)?",{n:t}):i('לקבוע את הסוג "{type}" ל־{n} התקנים?',{type:I[e],n:t})}function ut(e,t,s){const a=e==="auto"?i("{n} התקנים חזרו לסוג אוטומטי",{n:t}):i('נקבע הסוג "{type}" ל־{n} התקנים',{type:I[e],n:t});return s?`${a}. ${i("{n} לא שונו.",{n:s})}`:`${a}.`}var $t=Object.defineProperty,mt=Object.getOwnPropertyDescriptor,M=(e,t,s,a)=>{for(var o=a>1?void 0:a?mt(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&$t(t,s,o),o};let S=class extends T{constructor(){super(...arguments),this.bubbleSkin=new se(this),this.f={...he},this.bulkKind="water_heater",this.confirm=null,this.busyId="",this.heading=i("סוגי התקנים"),this.sections=["device-types"],this.range=lt,this.chunk=e=>ct(e)}async fetchRows(){return(await ie("devices/device-types")).devices}async chooseOne(e,t){this.busyId=e.entity_id;try{await ee(`devices/entities/${encodeURIComponent(e.entity_id)}/device-type`,{kind:t}),this.result="",await this.load()}catch(s){this.result=k(s),await this.load()}finally{this.busyId=""}}async apply(){const e=this.confirm;if(e){this.busy=!0;try{const{changed:t,refused:s}=await this.postChunks("devices/device-types",e.ids,{kind:e.kind});this.result=ut(e.kind,t,s),this.selected=new Set}catch(t){this.result=k(t)}finally{this.confirm=null,this.busy=!1,await this.load()}}}async setBulkOn(e,t){this.busyId=e.entity_id;try{await ee(`devices/entities/${encodeURIComponent(e.entity_id)}/bulk-on`,{allowed:t}),this.result=""}catch(s){this.result=k(s)}finally{this.busyId="",await this.load()}}bulkOn(e){return!e.set||!it.includes(e.set)?m:d`<label class="bulk-on muted"><sw-toggle controlled size="sm" labelHidden in-label label=${i("לכלול בהדלק הכל")} data-type-bulk-on=${e.entity_id} .checked=${!!e.bulk_on_allowed}
        ?disabled=${this.busyId===e.entity_id||this.busy}
        @change=${t=>void this.setBulkOn(e,be(t))}></sw-toggle>${i("לכלול בהדלק הכל")}</label>`}typeSelect(e){const t=this.busyId===e.entity_id||this.busy;return d`<select data-type-select=${e.entity_id} aria-label=${i("סוג {name}",{name:e.name})} ?disabled=${t}
      @change=${s=>void this.chooseOne(e,s.target.value)}>
      <option value="auto" .selected=${P(t,e.set===null,e.entity_id)}>${i("אוטומטי ({type})",{type:I[e.auto]})}</option>
      ${e.options.map(s=>d`<option value=${s} .selected=${P(t,e.set===s,e.entity_id)}>${I[s]}</option>`)}
    </select>`}render(){const e=this.heading,t=this.rows;if(this.error&&!t)return this.errorCard(i("לא ניתן לטעון את ההתקנים"));if(!t)return this.loadingCard();const s=this.f,a=rt(...this.narrowed(t)),o=a.slice(0,this.shown),r=this.floorOptions(t),n=this.areaOptions(t),u=c=>this.place(c),x=c=>{if(c.set===null)return d`<span class="muted" data-type-source="auto">${i("אוטומטי")}</span>`;const _=c.set_at?ve(new Date(c.set_at)):"";return d`<span class="manual" data-type-source="manual">${i("ידני")}</span>${c.set_by||_?d`<div class="muted">${[c.set_by,_].filter(Boolean).join(" · ")}</div>`:m}`},h=c=>d`<input type="checkbox" data-type-row=${c.entity_id} aria-label=${i("בחר {name}",{name:c.name})} .checked=${this.selected.has(c.entity_id)} @click=${_=>this.toggle(c.entity_id,_.currentTarget.checked,_.shiftKey,a)} />`,y=nt(t,this.selected,this.bulkKind),L=t.filter(c=>c.set!==null).length;return d`<sw-card heading=${e} subheading=${i("הסוג של מתג נקבע לפי השם שלו, למשל 'דוד' או 'ברז'. אפשר לקבוע סוג ידנית - הוא קובע את הסמל ואת הכרטיס בחלון הפעילות.")} data-device-types>
      ${t.length?d`<div class="bar">
              <input type="search" data-type-search placeholder=${i("חיפוש לפי שם, אזור או מזהה…")} aria-label=${i("חיפוש התקנים")} .value=${s.q} @input=${c=>this.setFilter({q:c.target.value})} />
              <select data-type-filter-kind aria-label=${i("סוג")} @change=${c=>this.setFilter({kind:c.target.value})}>
                <option value="" ?selected=${!s.kind}>${i("כל הסוגים")}</option>
                ${pe.map(c=>d`<option value=${c} ?selected=${s.kind===c}>${I[c]}</option>`)}
              </select>
              <select data-type-filter-source aria-label=${i("מקור")} @change=${c=>this.setFilter({source:c.target.value})}>
                <option value="" ?selected=${!s.source}>${i("אוטומטי וידני")}</option>
                <option value="auto" ?selected=${s.source==="auto"}>${i("אוטומטי")}</option>
                <option value="manual" ?selected=${s.source==="manual"}>${i("ידני")} (${v(L)})</option>
              </select>
              <select data-type-floor aria-label=${i("קומה")} @change=${c=>this.setFilter({floor:c.target.value,area:""})}><option value="">${i("כל הקומות")}</option>${r.map(([c,_])=>d`<option value=${c} ?selected=${s.floor===c}>${_}</option>`)}</select>
              <select data-type-area aria-label=${i("אזור")} @change=${c=>this.setFilter({area:c.target.value})}><option value="">${i("כל האזורים")}</option>${n.map(([c,_])=>d`<option value=${c} ?selected=${s.area===c}>${_}</option>`)}</select>
              ${ot(s)?d`<sw-button size="sm" variant="ghost" data-type-reset @click=${()=>this.setFilter({...he})}>${i("נקה סינון")}</sw-button>`:m}
            </div>
            <div class="note" data-type-counts>${a.length===t.length?i("{n} התקנים",{n:v(t.length)}):i("{n} מתוך {total} התקנים",{n:v(a.length),total:v(t.length)})}</div>`:m}
      ${a.length?d`<table>
              <thead><tr><th><span class="muted">${i("בחירה")}</span></th><th>${i("שם")}</th><th>${i("קומה ‹ אזור")}</th><th>${i("סוג")}</th><th>${i("מקור")}</th></tr></thead>
              <tbody>${o.map(c=>d`<tr data-entity=${c.entity_id}><td>${h(c)}</td><td>${A(c.name)}<div class="muted">${c.entity_id}</div></td><td>${u(c)}</td><td>${this.typeSelect(c)}${this.bulkOn(c)}</td><td>${x(c)}</td></tr>`)}</tbody>
            </table>
            <div class="cards">${o.map(c=>d`<div class="card" data-entity=${c.entity_id}>${h(c)}<span>${A(c.name)}</span><span class="sub">${u(c)} · ${x(c)}</span>${this.typeSelect(c)}${this.bulkOn(c)}</div>`)}</div>`:d`<sw-state-panel icon=${t.length?"filter":"sensor"} compact state="empty" heading=${t.length?i("אין התקנים שמתאימים לסינון"):i("אין מתגים")} data-type-empty></sw-state-panel>`}
      ${a.length>this.shown?d`<sw-button size="sm" data-type-more @click=${()=>this.shown+=N}>${i("הצג עוד")} (${v(a.length-this.shown)})</sw-button>`:m}
      ${t.length?d`<div class="actions bulk">
            <span data-type-selected>${i("נבחרו {n}",{n:v(this.selected.size)})}</span>
            <sw-button size="sm" data-type-all ?disabled=${!a.length} @click=${()=>this.selected=new Set([...this.selected,...a.map(c=>c.entity_id)])}>${i("בחר הכול")} (${v(a.length)})</sw-button>
            <sw-button size="sm" variant="ghost" data-type-clear ?disabled=${!this.selected.size} @click=${()=>this.selected=new Set}>${i("נקה בחירה")}</sw-button>
            <select data-type-bulk-kind aria-label=${i("סוג לנבחרים")} @change=${c=>this.bulkKind=c.target.value}>
              ${pe.map(c=>d`<option value=${c} ?selected=${this.bulkKind===c}>${I[c]}</option>`)}
              <option value="auto" ?selected=${this.bulkKind==="auto"}>${i("החזר לאוטומטי")}</option>
            </select>
            <sw-button size="sm" variant="primary" data-type-bulk-apply ?disabled=${!y.ids.length||this.busy} @click=${()=>this.confirm={kind:this.bulkKind,ids:y.ids}}>${i("החל על הנבחרים")}${y.ids.length?` (${v(y.ids.length)})`:""}</sw-button>
            ${y.skipped?d`<span class="muted" data-type-skipped>${i("{n} לא יכולים לקבל את הסוג הזה",{n:v(y.skipped)})}</span>`:m}
          </div>`:m}
      ${this.result?d`<div class="note" role="status" data-type-result>${this.result}</div>`:m}
      ${this.confirm?this.renderConfirm(this.confirm):m}
    </sw-card>`}renderConfirm(e){return d`<sw-dialog open ?locked=${this.busy} data-type-dialog heading=${i("שינוי סוג")} @close=${()=>this.confirm=null}>
      <div data-type-question>${ht(e.kind,e.ids.length)}</div>
      <div class="actions">
        <sw-button data-type-cancel autofocus @click=${()=>this.confirm=null}>${i("ביטול")}</sw-button>
        <sw-button variant="primary" data-type-confirm ?disabled=${this.busy} @click=${()=>void this.apply()}>${pt(e.kind)} (${v(e.ids.length)})</sw-button>
      </div>
    </sw-dialog>`}};S.styles=[fe,re,E`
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
  `,oe];M([$()],S.prototype,"f",2);M([$()],S.prototype,"bulkKind",2);M([$()],S.prototype,"confirm",2);M([$()],S.prototype,"busyId",2);S=M([q("devices-type-admin")],S);const bt=e=>e==="dismiss"?"unprotect":e,K=e=>e.alarm_managed||e.doors_layer||!!e.media_managed,B=e=>e.suggested&&!e.protected;function vt(e){return e.alarm_managed?"alarm":e.doors_layer?"doors":e.media_managed?"media":e.protected?"protected":B(e)?"suggested":"unprotected"}const ft={alarm:b("נשלט ממסך האזעקה"),doors:b("בשכבת הדלתות"),media:b("נשלט ממסך המולטימדיה"),suggested:b("מוצע להגנה"),protected:b("מוגן"),unprotected:b("לא מוגן")},ue={q:"",status:"",category:"",floor:"",area:"",sort:"name"};function wt(e,t){const s=t.q.trim().toLowerCase(),a=e.filter(r=>!(s&&!`${r.name} ${r.area_name??""} ${r.floor_name??""} ${r.entity_id}`.toLowerCase().includes(s)||t.status==="protected"&&!r.protected||t.status==="suggested"&&!B(r)||t.status==="unprotected"&&r.protected||t.category&&r.category!==t.category||t.floor&&r.floor_id!==t.floor||t.area&&r.area_id!==t.area)),o=r=>t.sort==="area"?`${r.floor_name??"￿"} ${r.area_name??"￿"} ${r.name}`:r.name;return a.sort((r,n)=>o(r).localeCompare(o(n),"he"))}const gt=e=>!!(e.q.trim()||e.status||e.category||e.floor||e.area),$e=e=>e.filter(t=>B(t)&&!K(t)).map(t=>t.entity_id);function yt(e,t,s){const a=s?.protected??t.filter(r=>r.protected).length,o=s?.suggested??t.filter(B).length;return`${b("{shown} מתוך {total} מתגים · {protectedN} מוגנים",{shown:e,total:s?.switches??t.length,protectedN:a})}${o?b(" · {suggestedN} מוצעים להגנה",{suggestedN:o}):""}`}function _t(e,t,s){const a=t?e.findIndex(r=>r.entity_id===t):-1,o=e.findIndex(r=>r.entity_id===s);return a<0||o<0?[s]:e.slice(Math.min(a,o),Math.max(a,o)+1).filter(r=>!K(r)).map(r=>r.entity_id)}function U(e,t,s){return t.filter(a=>s.has(a.entity_id)&&!K(a)).filter(a=>e==="protect"?!a.protected:e==="unprotect"?a.protected:B(a)).map(a=>a.entity_id)}const xt=500;function kt(e,t=xt){const s=[];for(let a=0;a<e.length;a+=t)s.push(e.slice(a,a+t));return s}function Ot(e,t,s){return`${e==="protect"||e==="approve"?b("הוגנו {changed} מתגים",{changed:t}):e==="unprotect"?b("הוסרה ההגנה מ־{changed} מתגים",{changed:t}):b("נדחתה ההצעה ל־{changed} מתגים",{changed:t})}${s?b(" · {refused} לא שונו (שליטה ממסך אחר או בשכבת הדלתות, או לא מתג)",{refused:s}):""}`}const It={protect:{heading:b("הגנה על מתגים"),button:b("הגן"),danger:!1},approve:{heading:b("הגנה על המתגים המוצעים"),button:b("הגן"),danger:!1},unprotect:{heading:b("הסרת הגנה"),button:b("הסר הגנה"),danger:!0},dismiss:{heading:b("דחיית הצעה"),button:b("דחה הצעה"),danger:!1}};function St(e,t){return e==="unprotect"?b("{n} מתגים ייכללו ב'כבה הכל' ובפעולות קבוצתיות. להמשיך?",{n:t}):e==="dismiss"?b("לדחות את ההצעה להגן על {n} מתגים? 'כבה הכל' ופעולות קבוצתיות ימשיכו לחול כרגיל.",{n:t}):b("להגן על {n} מתגים? 'כבה הכל' ופעולות קבוצתיות לא יחולו על מתג מוגן.",{n:t})}var zt=Object.defineProperty,Et=Object.getOwnPropertyDescriptor,j=(e,t,s,a)=>{for(var o=a>1?void 0:a?Et(t,s):t,r=e.length-1,n;r>=0;r--)(n=e[r])&&(o=(a?n(t,s,o):n(o))||o);return a&&o&&zt(t,s,o),o};let z=class extends T{constructor(){super(...arguments),this.bubbleSkin=new se(this),this.summary=null,this.categories=[],this.f={...ue},this.confirm=null,this.heading=i("מתגים מוגנים"),this.sections=["protected-switches","bulk-safe"],this.range=_t,this.chunk=e=>kt(e)}async fetchRows(){const e=await ie("devices/bulk-protected");return this.summary=e.summary,this.categories=e.categories??[],e.switches}ask(e,t){t.length&&(this.confirm={action:e,ids:t})}async apply(){const e=this.confirm;if(e){this.busy=!0;try{const{changed:t,refused:s}=await this.postChunks("devices/bulk-protected",e.ids,{action:bt(e.action)});this.result=Ot(e.action,t,s),this.selected=new Set,this.confirm=null,await this.load()}catch(t){this.result=k(t),this.confirm=null,await this.load()}finally{this.busy=!1}}}render(){const e=this.rows,t=this.heading;if(this.error)return this.errorCard(i("לא ניתן לטעון את המתגים"));if(!e)return this.loadingCard();const s=this.f,a=wt(...this.narrowed(e)),o=a.slice(0,this.shown),r=this.floorOptions(e),n=this.areaOptions(e),u=a.filter(l=>!K(l)),x=$e(e).length,h=l=>this.place(l),y=l=>{const f=vt(l);return d`<span class=${f==="protected"?"yes":f==="suggested"?"wait":"no"} data-status=${f}>${ft[f]}</span>`},L=l=>l.source==="auto"?d`<span title=${l.rule??""}>${i("הצעה אוטומטית")}${l.category_label?` · ${l.category_label}`:""}</span>`:l.source==="manual"?i("ידני"):d`<span class="muted">—</span>`,c=l=>l.protected&&l.reviewed?d`<span class="yes" aria-label=${i("אושר")}>✓</span>`:d`<span class="muted">—</span>`,_=l=>{const f=l.reviewed_at??l.marked_at,ge=l.reviewed_at?l.reviewed_by:l.marked_by;return f?[ge,ve(new Date(f))].filter(Boolean).join(" · "):""},ne=l=>d`<input type="checkbox" data-protected-row=${l.entity_id} aria-label=${i("בחר {name}",{name:l.name})} .checked=${this.selected.has(l.entity_id)} ?disabled=${K(l)} @click=${f=>this.toggle(l.entity_id,f.currentTarget.checked,f.shiftKey,a)} />`,Q=l=>U(l,e,this.selected).length;return d`<sw-card heading=${t} subheading=${i("מתגים מוגנים לא נכללים ב'כבה הכל' ובפעולות קבוצתיות. אפשר עדיין להפעיל אותם לבד, בתזמון ובאוטומציה.")} data-protected-switches>
      ${x?d`<div class="strip" role="status" data-protected-strip>
            <span class="grow">${i("{n} מתגים מוצעים להגנה לפי שם או סוג. עד שתאשרו, 'כבה הכל' כולל גם מתג מוצע",{n:v(x)})}</span>
            <sw-button size="sm" data-protected-show @click=${()=>this.setFilter({status:"suggested"})}>${i("הצג")}</sw-button>
            <sw-button size="sm" variant="primary" data-protected-approve-all ?disabled=${this.busy} @click=${()=>this.ask("approve",$e(e))}>${i("הגן על כולם")}</sw-button>
          </div>`:m}
      <div class="bar">
        <input type="search" data-protected-search placeholder=${i("חיפוש לפי שם, אזור או מזהה…")} aria-label=${i("חיפוש מתגים")} .value=${s.q} @input=${l=>this.setFilter({q:l.target.value})} />
        <select data-protected-status aria-label=${i("סטטוס")} @change=${l=>this.setFilter({status:l.target.value})}>
          <option value="" ?selected=${!s.status}>${i("הכל")}</option>
          <option value="protected" ?selected=${s.status==="protected"}>${i("מוגנים")}</option>
          <option value="suggested" ?selected=${s.status==="suggested"}>${i("מוצעים להגנה")}</option>
          <option value="unprotected" ?selected=${s.status==="unprotected"}>${i("לא מוגנים")}</option>
        </select>
        <select data-protected-category aria-label=${i("קטגוריה")} @change=${l=>this.setFilter({category:l.target.value})}><option value="">${i("כל הקטגוריות")}</option>${this.categories.map(l=>d`<option value=${l.id} ?selected=${s.category===l.id}>${l.label}</option>`)}</select>
        <select data-protected-floor aria-label=${i("קומה")} @change=${l=>this.setFilter({floor:l.target.value,area:""})}><option value="">${i("כל הקומות")}</option>${r.map(([l,f])=>d`<option value=${l} ?selected=${s.floor===l}>${f}</option>`)}</select>
        <select data-protected-area aria-label=${i("אזור")} @change=${l=>this.setFilter({area:l.target.value})}><option value="">${i("כל האזורים")}</option>${n.map(([l,f])=>d`<option value=${l} ?selected=${s.area===l}>${f}</option>`)}</select>
        ${gt(s)?d`<sw-button size="sm" variant="ghost" data-protected-reset @click=${()=>{this.f={...ue,sort:s.sort},this.shown=N}}>${i("נקה סינון")}</sw-button>`:m}
      </div>
      <div class="note" data-protected-counts>${yt(a.length,e,this.summary)}</div>
      ${a.length?d`<table>
              <thead><tr>
                <th><span class="muted">${i("בחירה")}</span></th>
                <th aria-sort=${s.sort==="name"?"ascending":"none"}><button type="button" data-protected-sort="name" @click=${()=>this.setFilter({sort:"name"})}>${i("שם")}</button></th>
                <th aria-sort=${s.sort==="area"?"ascending":"none"}><button type="button" data-protected-sort="area" @click=${()=>this.setFilter({sort:"area"})}>${i("קומה ‹ אזור")}</button></th>
                <th>${i("מוגן")}</th><th>${i("מקור")}</th><th>${i("אושר")}</th><th>${i("שונה על ידי")}</th>
              </tr></thead>
              <tbody>${o.map(l=>d`<tr data-entity=${l.entity_id}><td>${ne(l)}</td><td>${A(l.name)}<div class="muted">${l.entity_id}</div></td><td>${h(l)}</td><td>${y(l)}</td><td>${L(l)}</td><td>${c(l)}</td><td class="muted">${_(l)}</td></tr>`)}</tbody>
            </table>
            <div class="cards">${o.map(l=>d`<label class="card" data-entity=${l.entity_id}>${ne(l)}<span>${A(l.name)} · ${y(l)}</span><span class="sub">${h(l)}${l.source?d` · ${L(l)}`:m}</span></label>`)}</div>`:d`<sw-state-panel icon=${e.length?"filter":"power"} compact state="empty" heading=${e.length?i("אין מתגים שמתאימים לסינון"):i("אין מתגים")} data-protected-empty></sw-state-panel>`}
      ${a.length>this.shown?d`<sw-button size="sm" data-protected-more @click=${()=>this.shown+=N}>${i("הצג עוד")} (${v(a.length-this.shown)})</sw-button>`:m}
      <div class="actions bulk">
        <span data-protected-selected>${i("נבחרו {n} מתוך {total}",{n:v(this.selected.size),total:v(e.length)})}</span>
        <sw-button size="sm" data-protected-all ?disabled=${!u.length} @click=${()=>this.selected=new Set([...this.selected,...u.map(l=>l.entity_id)])}>${i("בחר הכול")} (${v(u.length)})</sw-button>
        <sw-button size="sm" variant="ghost" data-protected-clear ?disabled=${!this.selected.size} @click=${()=>this.selected=new Set}>${i("נקה בחירה")}</sw-button>
        <sw-button size="sm" variant="primary" data-protected-do-protect ?disabled=${!Q("protect")} @click=${()=>this.ask("protect",U("protect",e,this.selected))}>${i("הגן")}</sw-button>
        <sw-button size="sm" data-protected-do-dismiss ?disabled=${!Q("dismiss")} @click=${()=>this.ask("dismiss",U("dismiss",e,this.selected))}>${i("דחה הצעה")}</sw-button>
        <sw-button size="sm" data-protected-do-unprotect ?disabled=${!Q("unprotect")} @click=${()=>this.ask("unprotect",U("unprotect",e,this.selected))}>${i("הסר הגנה")}</sw-button>
      </div>
      ${this.result?d`<div class="note" role="status" data-protected-result>${this.result}</div>`:m}
      ${this.confirm===null?m:this.renderConfirm(this.confirm)}
    </sw-card>`}renderConfirm(e){const t=It[e.action];return d`<sw-dialog open ?locked=${this.busy} data-protected-dialog=${e.action} heading=${t.heading} @close=${()=>this.confirm=null}>
      <div data-protected-question>${St(e.action,e.ids.length)}</div>
      ${e.action==="unprotect"?d`<div class="warn">${i("מתג יכול להיות דוד, משאבה או שער - ודאו שבטוח לכבות ולהדליק אותו יחד עם שאר המתגים.")}</div>`:m}
      <div class="actions">
        <sw-button data-protected-cancel autofocus @click=${()=>this.confirm=null}>${i("ביטול")}</sw-button>
        <sw-button variant=${t.danger?"danger":"primary"} data-protected-confirm ?disabled=${this.busy} @click=${()=>void this.apply()}>${t.button} (${v(e.ids.length)})</sw-button>
      </div>
    </sw-dialog>`}};z.styles=[fe,re,E`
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
  `,oe];j([$()],z.prototype,"summary",2);j([$()],z.prototype,"categories",2);j([$()],z.prototype,"f",2);j([$()],z.prototype,"confirm",2);z=j([q("devices-protected-switches")],z);function Ct(e){const t=O(),s=!t||!e.canEdit,a=["devices.style","devices.default_view","devices.density","devices.show_sensors","devices.area_row","devices.floor_row","devices.theme","devices.scheme","devices.glass_scheme","devices.area_design","devices.phone_cameras_first"],o={...e.settings??{},...e.draft}["devices.area_design"]==="sections"?"sections":"tiles",r=a.some(h=>h in e.draft),n=je({...e.settings??{},...e.draft}),u=h=>e.set("devices.style",h),x=(h,y,L)=>d`<button type="button" class="swatch" data-devices-swatch=${h} aria-pressed=${String(n.style===h)} ?disabled=${s} @click=${()=>u(h)}>
    <span class=${`sw-prev ${h}`} aria-hidden="true"><i class="tree"></i><i class="on"></i><i></i><i></i><i class="on"></i></span>
    <span class="cap">${y}<span class="muted">${L}</span></span>
  </button>`;return d`<div class="sections">
    <system-home-screen></system-home-screen>
    <sw-card data-devices-settings heading=${p("חשמל והתקנים")} subheading=${p("המראה של מסכי החשמל וההתקנים לכל המשתמשים במתקן. תצוגה בלבד: כללי הבטיחות של פעולות מרוכזות (חלון אישור, תוקף, בלי מנעולים, אזעקה ושחרור דלתות) אינם הגדרה.")}>
      <div class="row"><span class="lbl">${p("סגנון")}<span class="muted">${p("Arx הוא המראה של שאר המערכת; זכוכית היא הסגנון מהמוקאפ שאושר: משטחים שקופים ומטושטשים, אריחים מעוגלים עם אייקון. שניהם מימין לשמאל.")}</span></span>
        <sw-field class="ctl"><select data-set-devices-style ?disabled=${s} @change=${h=>u(h.target.value==="glass"?"glass":"smplwise")}>
          <option value="smplwise" ?selected=${n.style==="smplwise"}>Arx</option><option value="glass" ?selected=${n.style==="glass"}>${p("זכוכית")}</option>
        </select></sw-field></div>
      <div class="swatches" role="group" aria-label=${p("תצוגה מקדימה של הסגנונות")} data-devices-style-preview>
        ${x("smplwise","Arx",p("לבן, קווים דקים"))}
        ${x("glass",p("זכוכית"),p("שקוף, מעוגל, אייקונים"))}
      </div>
      <devices-theme-picker data-devices-theme-picker .theme=${n.theme} .scheme=${n.scheme} ?disabled=${s} @devices-pick=${h=>e.set(h.detail.key,h.detail.value)}></devices-theme-picker>
      <div class="row" data-glass-scheme-row><span class="lbl">${Z("glassScheme.label")}<span class="muted">${Z("glassScheme.hint")}</span></span>
        <sw-field class="ctl"><select data-set-glass-scheme ?disabled=${s} @change=${h=>e.set("devices.glass_scheme",h.target.value)}>
          ${Ue.map(h=>d`<option value=${h} ?selected=${n.glassScheme===h}>${Z(`glassScheme.${h}`)}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("תצוגת הפתיחה של המבנה")}<span class="muted">${p('מה שמשתמש רואה בפעם הראשונה. מי שבחר בעצמו "כרטיסים" או "אריחים" ממשיך עם הבחירה שלו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-view ?disabled=${s} @change=${h=>e.set("devices.default_view",h.target.value==="tiles"?"tiles":"cards")}>
          <option value="cards" ?selected=${n.defaultView==="cards"}>${p("כרטיסים: עץ המבנה וכרטיסי קומה")}</option><option value="tiles" ?selected=${n.defaultView==="tiles"}>${p("אריחים: אריח לכל אזור")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("כיוון מסך האזור")}<span class="muted">${p('אריחים צפופים: כרטיס לכל סוג התקנים, בעמודות. מקטעים ברצף: קטע אחרי קטע עם הכותרת בצד והחיישנים לצידם. משתמש עם ההרשאה "התאמה אישית של מסכי חשמל והתקנים" יכול לבחור אחרת רק לעצמו.')}</span></span>
        <sw-field class="ctl"><select data-set-devices-area-design ?disabled=${s} @change=${h=>e.set("devices.area_design",h.target.value==="sections"?"sections":"tiles")}>
          <option value="tiles" ?selected=${o==="tiles"}>${p("אריחים צפופים")}</option><option value="sections" ?selected=${o==="sections"}>${p("מקטעים ברצף")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("צפיפות")}<span class="muted">${p("דחוסה: אריחים, שורות ורווחים קטנים יותר, יותר אזורים במסך אחד")}</span></span>
        <sw-field class="ctl"><select data-set-devices-density ?disabled=${s} @change=${h=>e.set("devices.density",h.target.value==="compact"?"compact":"comfortable")}>
          <option value="comfortable" ?selected=${n.density==="comfortable"}>${p("מרווחת")}</option><option value="compact" ?selected=${n.density==="compact"}>${p("דחוסה")}</option>
        </select></sw-field></div>
      <div class="row"><span class="lbl">${p("חיישנים")}<span class="muted">${p("כרטיס החיישנים במסך האזור ומונה החיישנים במסך המבנה")}</span></span>
        <sw-field class="ctl"><select data-set-devices-sensors ?disabled=${s} @change=${h=>e.set("devices.show_sensors",h.target.value==="false"?"false":"true")}>
          <option value="true" ?selected=${n.showSensors}>${p("מוצג")}</option><option value="false" ?selected=${!n.showSensors}>${p("מוסתר")}</option>
        </select></sw-field></div>
      <div class="row" data-phone-cams-first-row><span class="lbl">${p("בטלפון: מצלמות לפני שאר הכרטיסים באזור")}<span class="muted">${p("בסידור האוטומטי של הטלפון כרטיסי המצלמות של אזור באים לפני התאורה ושאר הכרטיסים, כך שבכל עמוד נכנסות יותר מצלמות. כשיש באזור הרבה מצלמות, שאר הכרטיסים מוצגים בעמוד משלהם אחרי המצלמות. פריסת טלפון שסודרה ידנית לא משתנה.")}</span></span>
        <sw-toggle data-set-devices-phone-cams-first ?disabled=${s} .checked=${n.phoneCamsFirst} label=${p("בטלפון: מצלמות לפני שאר הכרטיסים באזור")} labelHidden @change=${h=>e.set("devices.phone_cameras_first",be(h)?"true":"false")}></sw-toggle></div>
      <div data-area-row-setting style="margin-block:12px">
        <div class="lbl" style="margin-block-end:8px"><strong>${p("מה מוצג ליד שם האזור")}</strong><span class="muted">${p("בשורת כל אזור ובכותרת הקומה, שורה אחת בלי גלישה. הסדר קובע: בטלפון מוצגים רק הפריטים שמעל הקו, השאר נאספים ל־+N. כל השאר תמיד בתוך האזור. מי שמוגדרת לו התאמה אישית של המסך יכול לבחור אחרת לעצמו.")}</span></div>
        <area-row-editor style="display:block;max-inline-size:460px" data-area-row-editor-settings .area=${n.areaRow} .floor=${n.floorRow} ?disabled=${s} @area-row-change=${h=>{e.set("devices.area_row",h.detail.area),e.set("devices.floor_row",h.detail.floor)}}></area-row-editor>
      </div>
      <div class="muted" data-devices-layout-next style="margin-block-start:8px">${p('הפריסה עצמה (מיקום וגודל של כרטיסים ואריחים, כותרת, אייקון, גודל טקסט וצבע לפי תפקיד) נערכת במסך המבנה ובמסך האזור, בכפתור "ערוך פריסה".')}</div>
      ${e.canEdit&&t?e.renderSaveRow({tab:"devices",hook:"data-save-devices",disabled:!r||e.busy,onSave:()=>e.save()}):d`<div class="muted" data-devices-readonly>${t?p("שינוי ההגדרות דורש הרשאת מנהל מערכת."):p("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
    </sw-card>
    ${t&&e.canEdit?d`<devices-climate-kind-admin data-section="climate-kind"></devices-climate-kind-admin>`:m}
    ${t&&e.canEdit?d`<devices-type-admin data-section="device-types"></devices-type-admin>`:m}
    ${t&&e.canEdit?d`<devices-protected-switches data-section="protected-switches"></devices-protected-switches>`:m}
  </div>`}Ge.tabViews.devices=Ct;
