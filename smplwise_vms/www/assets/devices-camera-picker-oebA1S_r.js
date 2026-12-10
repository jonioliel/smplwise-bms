import{a as C,hi as _,q as z,hj as L,hk as I,hl as E,A as l,ca as a,b as i,hm as M,c_ as T,ak as $,d4 as P,j as S,z as x,k as f,m as B}from"./index-CSdXvlLn.js";import"./sw-logo-art-PLtEZJxU.js";var O=Object.defineProperty,j=Object.getOwnPropertyDescriptor,u=(e,s,n,c)=>{for(var r=c>1?void 0:c?j(s,n):s,h=e.length-1,m;h>=0;h--)(m=e[h])&&(r=(c?m(s,n,r):m(r))||r);return c&&r&&O(s,n,r),r};const b=e=>e.kind==="nvr"?`nvr:${e.recorder_id}:${e.channel}`:`ha:${e.entity_id}`,N=8;let p=class extends C{constructor(){super(...arguments),this.value=null,this.multi=!1,this.taken=[],this.room=Number.POSITIVE_INFINITY,this.chosen=new Map,this.data=null,this.error="",this.filter="",this.busy="",this.liveError=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.error="",this.data=null;try{this.data=await _()}catch(e){this.error=z(e)}}async toggleLive(e){if(!this.busy){this.busy=e.entity_id,this.liveError="";try{e.live_enabled?await L(e.entity_id):await I(e.entity_id),this.data=await _()}catch(s){this.liveError=z(s)}finally{this.busy=""}}}isTaken(e){return this.taken.some(s=>E(s,e))}press(e,s){if(!this.multi)return this.pick(e,s);if(this.isTaken(e))return;const n=b(e),c=new Map(this.chosen);c.has(n)?c.delete(n):c.set(n,{source:e,name:s}),this.chosen=c}markAll(e){const s=e.filter(r=>!this.isTaken(r.source)),n=new Map(this.chosen),c=s.length>0&&s.every(r=>n.has(b(r.source)));for(const r of s)c?n.delete(b(r.source)):n.set(b(r.source),r);this.chosen=n}markAllButton(e,s){const n=e.filter(r=>!this.isTaken(r.source));if(!n.length)return l;const c=n.every(r=>this.chosen.has(b(r.source)));return i`<button type="button" class="link" data-camera-mark-all=${s} @click=${()=>this.markAll(e)}>${c?a("נקה בחירה"):a("בחר הכל ({n})",{n:n.length})}</button>`}addChosen(){const e=[...this.chosen.values()];!e.length||e.length>this.room||(this.dispatchEvent(new CustomEvent("cameras-picked",{detail:{cameras:e},bubbles:!0,composed:!0})),this.chosen=new Map)}selected(e){return this.multi?this.isTaken(e)||this.chosen.has(b(e)):E(this.value,e)}check(e){return this.multi?i`<span class="chk" aria-hidden="true">${this.selected(e)?i`<sw-icon name="check" size=${12}></sw-icon>`:l}</span>`:l}pick(e,s){this.dispatchEvent(new CustomEvent("camera-picked",{detail:{source:e,name:s},bubbles:!0,composed:!0}))}match(e){const s=this.filter.trim().toLowerCase();return!s||e.toLowerCase().includes(s)}render(){if(this.error)return i`<sw-state-panel compact data-camera-picker-state="error" state="error" heading=${a("לא ניתן לטעון את רשימת המצלמות")} hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;const e=this.data;if(!e)return i`<sw-state-panel compact data-camera-picker-state="loading" state="loading"></sw-state-panel>`;const s=e.ha_cameras.filter(t=>t.mode==="still_only"),n=M(e.recorders,T("nvr")),c=n.reduce((t,o)=>t+o.cameras.length,0)+s.length;if(!c)return i`<sw-state-panel icon="camera" compact data-camera-picker-state="empty" state="empty" heading=${a("אין מצלמות זמינות לך")} hint=${a("מצלמות מופיעות כאן לפי ההרשאות שלך.")}></sw-state-panel>`;const r=n.map(t=>({r:t,cams:t.cameras.filter(o=>this.match(`${o.name} ${o.channel}`))})).filter(t=>t.cams.length),h=s.filter(t=>this.match(`${t.name} ${t.area_name??""}`)),m=c>N?i`<input class="find" type="search" data-camera-find placeholder=${a("חיפוש מצלמה")} aria-label=${a("חיפוש מצלמה")} .value=${this.filter} @input=${t=>this.filter=t.target.value} />`:l,k=i`
      ${r.map(({r:t,cams:o})=>i`<div class="grp" data-camera-group=${t.recorder_id}>
          <h4 class=${this.multi?"hd":""}><span>${$(t.name)}</span>${this.multi?this.markAllButton(o.map(d=>({source:{kind:"nvr",recorder_id:d.recorder_id,channel:d.channel},name:d.name})),t.recorder_id):l}</h4>
          <div role="listbox" aria-multiselectable=${this.multi?"true":l} aria-label=${a("מצלמות {name}",{name:t.name})}>
            ${o.map(d=>{const w={kind:"nvr",recorder_id:d.recorder_id,channel:d.channel},g=this.multi&&this.isTaken(w);return i`<button type="button" class="opt" role="option" data-camera-option=${`nvr:${d.recorder_id}:${d.channel}`} aria-selected=${String(this.selected(w))} aria-disabled=${g?"true":l} ?data-camera-taken=${g} @click=${()=>this.press(w,d.name)}>
                ${this.check(w)}
                <span class="dot ${d.status==="online"?"online":""}" aria-hidden="true"></span>
                <span class="name">${$(d.name)}</span>
                <span class="meta">${g?`${a("כבר באזור")} · `:""}${a("ערוץ {n}",{n:d.channel})}</span>
              </button>`})}
          </div>
        </div>`)}
      ${h.length?i`<div class="grp" data-camera-group="more">
            <h4 class=${this.multi?"hd":""}><span>${a("מצלמות נוספות")}</span>${this.multi?this.markAllButton(h.map(t=>({source:{kind:"ha",entity_id:t.entity_id},name:t.name})),"more"):l}</h4>
            <div role="listbox" aria-multiselectable=${this.multi?"true":l} aria-label=${a("מצלמות נוספות")}>
              ${h.map(t=>{const o={kind:"ha",entity_id:t.entity_id},d=T("ha_cameras_live")&&!!e.ha_live?.ready&&!!e.ha_live.can_configure;return i`<div class="row">
                  <button type="button" class="opt" role="option" data-camera-option=${`ha:${t.entity_id}`} aria-selected=${String(this.selected(o))} aria-disabled=${this.multi&&this.isTaken(o)?"true":l} ?data-camera-taken=${this.multi&&this.isTaken(o)} @click=${()=>this.press(o,t.name)}>
                    ${this.check(o)}
                    <sw-icon name=${t.live_enabled?"camera":"image"} size=${14}></sw-icon>
                    <span class="name">${$(t.name)}</span>
                    <span class="meta">${this.multi&&this.isTaken(o)?`${a("כבר באזור")} · `:""}${t.area_name?`${$(t.area_name)} · `:""}${t.live_enabled?t.live_issue?`${a("שידור חי")} · ${a("לא יתעדכן")}`:a("שידור חי"):a("תמונה בלבד")}</span>
                  </button>
                  ${d&&t.live_issue?i`<button type="button" class="act" data-camera-live-refresh=${t.entity_id} ?disabled=${this.busy===t.entity_id} @click=${()=>void this.toggleLive({...t,live_enabled:!1})}>${a("רענן")}</button>`:l}
                  ${d?i`<button type="button" class="act" data-camera-live-toggle=${t.entity_id} ?disabled=${this.busy===t.entity_id} @click=${()=>void this.toggleLive(t)}>${t.live_enabled?a("בטל שידור חי"):a("הצג בזרם חי")}</button>`:l}
                </div>`})}
            </div>
            ${this.liveError?i`<div class="err" role="alert" data-camera-live-error>${this.liveError}</div>`:l}
          </div>`:l}
      ${!r.length&&!h.length?i`<div class="none" data-camera-no-match>${a("אין מצלמה שמתאימה לחיפוש.")}</div>`:l}
    `;if(!this.multi)return i`${m}${k}`;const A=[...r.flatMap(({cams:t})=>t.map(o=>({source:{kind:"nvr",recorder_id:o.recorder_id,channel:o.channel},name:o.name}))),...h.map(t=>({source:{kind:"ha",entity_id:t.entity_id},name:t.name}))],v=this.chosen.size,y=v>this.room;return i`${m}
      ${r.length+(h.length?1:0)>1?i`<div class="foot" style="margin:0 0 8px">${this.markAllButton(A,"all")}</div>`:l}
      <div class="scroll multi">${k}</div>
      <div class="foot">
        <span data-camera-chosen=${v}>${a("נבחרו {n}",{n:v})}</span>
        ${y?i`<span class="warn" role="alert" data-camera-room>${a("אפשר להוסיף לאזור הזה עוד {n} מצלמות",{n:Math.max(0,this.room)})}</span>`:l}
        <span class="sp"></span>
        <button type="button" class="add" data-camera-add ?disabled=${!v||y} @click=${()=>this.addChosen()}>${v===1?a("הוסף מצלמה"):a("הוסף {n} מצלמות",{n:v})}</button>
      </div>`}};p.styles=S`
    ${P}
    .find {
      inline-size: 100%;
      box-sizing: border-box;
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding: 6px 10px;
      margin-block-end: 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    .grp {
      margin-block-end: 10px;
    }
    .grp h4 {
      margin: 0 0 4px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-3);
    }
    [role='listbox'] {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-block-size: 320px;
      overflow: auto;
    }
    .row {
      display: flex;
      gap: 6px;
      align-items: stretch;
    }
    .row button.opt {
      flex: 1;
      min-inline-size: 0;
      inline-size: auto;
    }
    button.act {
      flex: none;
      font: inherit;
      font-size: var(--sw-fs-xs);
      padding: 0 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text-2);
      cursor: pointer;
    }
    button.act:hover:not(:disabled) {
      background: var(--sw-surface-2);
    }
    button.act:disabled {
      opacity: 0.6;
      cursor: progress;
    }
    button.act:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .err {
      margin-block-start: 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    button.opt {
      display: flex;
      align-items: center;
      gap: 8px;
      inline-size: 100%;
      text-align: start;
      font: inherit;
      font-size: var(--sw-fs-sm);
      padding: 7px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      cursor: pointer;
    }
    button.opt:hover {
      background: var(--sw-surface-2);
    }
    button.opt[aria-selected='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
    }
    button.opt:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .dot {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-offline);
      flex: none;
    }
    .dot.online {
      background: var(--sw-live);
    }
    .name {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .meta {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    .none {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* AREA-CAMS-PAGING-2600: the multi picker - one list for every group (a dialog's list, not a control screen), a check per row,
       "בחר הכל" per recorder, the add button under the list */
    .scroll {
      max-block-size: min(56vh, 520px);
      overflow: auto;
      overscroll-behavior: contain;
    }
    .multi [role='listbox'] {
      max-block-size: none;
      overflow: visible;
    }
    .grp h4.hd {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    button.link {
      font: inherit;
      font-size: var(--sw-fs-xs);
      border: 0;
      padding: 2px 4px;
      background: none;
      color: var(--sw-accent);
      cursor: pointer;
    }
    button.link:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 1px;
    }
    .chk {
      inline-size: 16px;
      block-size: 16px;
      border: 1.5px solid var(--sw-border-strong, var(--sw-border));
      border-radius: var(--sw-r-2xs); /* the radius scale, like the other check boxes (unit-token-lint) */
      display: grid;
      place-items: center;
      flex: none;
      color: var(--sw-text-inverse); /* the app's ink on the accent (design ratchet: no colour literal) */
    }
    button.opt[aria-selected='true'] .chk {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
    }
    button.opt[aria-disabled='true'] {
      opacity: 0.55;
      cursor: default;
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .foot .sp {
      flex: 1;
    }
    .foot .warn {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    button.add {
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      padding: 7px 14px;
      border: 1px solid var(--sw-accent);
      border-radius: var(--sw-r-sm);
      background: var(--sw-accent);
      color: var(--sw-text-inverse); /* the app's ink on the accent (design ratchet: no colour literal) */
      cursor: pointer;
    }
    button.add:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button.add:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
  `;u([x({attribute:!1})],p.prototype,"value",2);u([x({type:Boolean})],p.prototype,"multi",2);u([x({attribute:!1})],p.prototype,"taken",2);u([x({type:Number})],p.prototype,"room",2);u([f()],p.prototype,"chosen",2);u([f()],p.prototype,"data",2);u([f()],p.prototype,"error",2);u([f()],p.prototype,"filter",2);u([f()],p.prototype,"busy",2);u([f()],p.prototype,"liveError",2);p=u([B("devices-camera-picker")],p);export{p as DevicesCameraPicker};
