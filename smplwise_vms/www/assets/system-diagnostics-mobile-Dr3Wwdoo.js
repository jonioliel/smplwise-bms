import{n as O,E as z,o as p,a as R,ot as ue,ou as G,c as _,lt as n,z as x,ov as me,ow as ge,ox as be,oy as fe,A as h,b as r,oz as we,oA as $e,bJ as Y,oB as Z,oC as Q,oD as V,oE as ve,u as ye,oF as J,oG as _e,q as L,oH as P,oI as ne,oJ as q,a_ as xe,aW as oe,dQ as I,K as M,ae as ke,N as D,oK as U,i3 as l,oL as C,oM as Se,oN as ze,oO as y,O as X,T as Ee,oP as Pe,oQ as ee,oR as qe,dL as Ce,oS as Ne,aU as se,oT as S,oU as Oe,oV as Re}from"./index-quW4A4Qy.js";import"./sw-table-B-Mgn8mU.js";import{s as te}from"./saved-value-DitFW9II.js";import"./sw-pager-B3LOY2zA.js";import{L as Le,p as Te}from"./long-lists-DylBGJgC.js";import{S as le,p as N}from"./shared-edit-tLRCOwGK.js";import{S as je,r as de}from"./shared-rows-DCTB-7VB.js";import{c as W}from"./edit-conflict-box-BKnNBc8J.js";import{n as Fe,y as ce}from"./edit-words-BD518KC2.js";import{b as K}from"./bubble-chrome-E0fhNrC5.js";import{e as He}from"./settings-CF_N9cGd.js";import{t as d}from"./system-b-WkQLmzW2.js";import{l as Be}from"./zones-DZw1eyMW.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-edit-conflict-ggtdMzc-.js";var Ae=Object.defineProperty,De=Object.getOwnPropertyDescriptor,b=(e,t,s,a)=>{for(var o=a>1?void 0:a?De(t,s):t,i=e.length-1,c;i>=0;i--)(c=e[i])&&(o=(a?c(t,s,o):c(o))||o);return a&&o&&Ae(t,s,o),o};const T={enabled:!1,hold_seconds:60,empty_minutes:10,retention_days:30,home_display:"chip",map_tint:!0,area_line:!1};let m=class extends R{constructor(){super(...arguments),this.editable=!1,this.list=null,this.rooms=[],this.cfg=T,this.hist=null,this.busy=!1,this.message="",this.error="",this.confirmPurge=!1,this.filter="all",this.page=1,this.lists=new Le(this,()=>this.page=1),this.editId="",this.narrow=!1,this.loadFailed="",this.mq=window.matchMedia("(max-width: 700px)"),this.onMq=()=>{this.narrow=this.mq.matches,this.page=1}}connectedCallback(){super.connectedCallback(),this.narrow=this.mq.matches,this.mq.addEventListener("change",this.onMq),this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}async load(){this.loadFailed="";try{const e=await ue();this.list=e.sensors,this.rooms=e.rooms??[],this.cfg={...T,...e.settings},this.cfg.enabled&&(this.hist=await G())}catch(e){e instanceof _&&e.status===403?this.list=[]:(this.list=null,this.loadFailed=x(e)||n.loadFailed)}}retry(){this.loadFailed="",this.load()}async run(e,t=n.saved){if(!this.busy){this.busy=!0,this.error="";try{await e(),this.message=t,setTimeout(()=>this.message="",2500)}catch(s){this.error=x(s)}finally{this.busy=!1}}}patch(e){return this.run(async()=>{this.cfg={...T,...(await me(e)).settings},this.hist=this.cfg.enabled?await G():null})}toggleTag(e,t){if(this.list)return this.run(async()=>{const s=await ge(e,t);this.list=s.sensors,this.rooms=s.rooms??this.rooms})}setRoom(e,t){return this.run(async()=>{const s=await be(e,t||null);this.list=s.sensors})}purge(){return this.confirmPurge=!1,this.run(async()=>{this.hist=await fe()},n.purged)}num(e,t){const s=t.target.valueAsNumber;this.cfg={...this.cfg,[e]:Number.isFinite(s)?s:NaN}}renderMaster(){return r`<sw-card heading=${n.masterLabel} data-building-presence-master>
      <div class="row">
        <sw-toggle controlled label=${n.masterLabel} labelHidden data-building-enabled .checked=${this.cfg.enabled} ?disabled=${!this.editable||this.busy}
          @change=${e=>void this.patch({enabled:e.detail.checked})}></sw-toggle>
        ${this.cfg.enabled?h:r`<b data-building-off-note>${n.masterOffNote}</b>`}
        <span class="muted">${n.masterHint}</span>
        ${this.message?r`<span class="ok" role="status">${this.message}</span>`:h}
        ${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}
      </div>
    </sw-card>`}renderSensors(e){const t=e.filter(i=>i.tagged).length,s=we(e,this.filter),a=Te(this.lists.paged,this.narrow?5:6,s.length),o=$e(s,this.page,a);return r`<sw-card heading=${n.heading} subheading=${t?`${Y(t,n.tagged)} · ${Y(e.length,n.found)}`:n.subheading} data-building-presence-card>
      <div class="bar"><sw-segmented label=${n.filterLabel} value=${this.filter} @change=${i=>{this.filter=i.detail.value,this.page=1}}
        .options=${[["all",n.filterAll],["tagged",n.filterTagged],["untagged",n.filterUntagged]].map(([i,c])=>({value:i,label:c,attrs:{"data-building-filter":i}}))}></sw-segmented></div>
      ${e.length?h:r`<div class="muted">${n.noSensors}</div>`}
      <div class="tbl" data-building-table>${o.items.map(i=>this.renderRow(i))}</div>
      <div class="foot"><span class="muted">${n.tagNote}</span>${o.pages>1?r`<sw-pager .page=${o.page} .pages=${o.pages} @page-change=${i=>this.page=i.detail.page}></sw-pager>`:h}</div>
      ${this.renderEditor(e)}
    </sw-card>`}stateChip(e){const t=e.state==="on"?"on":e.state==="off"?"off":"na";return r`<span class="st" data-st=${t} data-building-state>${n.stateWord(e.state)}</span>`}roomSelect(e,t){return r`<sw-field><select data-building-room=${t} aria-label=${n.roomPick} ?disabled=${this.busy||!this.editable} @change=${s=>void this.setRoom(e.entity_id,s.target.value)}>
      <option value="" .selected=${te(this.busy,!e.placed,e.entity_id)}>${n.ownRoom}</option>
      ${this.rooms.map(s=>r`<option value=${s.area_id} .selected=${te(this.busy,!!e.placed&&e.area_id===s.area_id,e.entity_id)}>${s.name}</option>`)}</select></sw-field>`}renderRow(e){const t=this.editable&&e.tagged;return r`<div class="sensor" data-building-sensor=${e.entity_id} data-tagged=${String(e.tagged)}>
      <label class="ck"><input type="checkbox" aria-label=${e.name} .checked=${e.tagged} ?disabled=${!this.editable||this.busy} @change=${s=>void this.toggleTag(e.entity_id,s.target.checked)} /></label>
      <span class="nm"><b title=${e.name} dir="auto">${e.name}</b><span class="muted">${n.kindWord(e.device_class)}</span></span>
      <span class="rm">${t?this.roomSelect(e,"row"):r`<span class="muted">${e.area_name??n.noRoom}</span>`}</span>
      ${this.stateChip(e)}
      <button type="button" class="more" data-building-more aria-label=${`${n.editTitle}: ${e.name}`} ?disabled=${!t} @click=${()=>this.editId=e.entity_id}><sw-icon name="more" size="18"></sw-icon></button>
    </div>`}renderEditor(e){const t=e.find(s=>s.entity_id===this.editId);return t?r`<sw-drawer modal .open=${!0} heading=${t.name} subheading=${t.area_name??n.noRoom} data-building-editor @close=${()=>this.editId=""}>
      <div class="field">${n.stateNow}<div>${this.stateChip(t)}</div></div>
      <label class="field">${n.roomPick}${this.roomSelect(t,"editor")}</label>
      <div class="priv">${n.tagNote}</div>
      <div slot="footer" class="row">
        <sw-button variant="danger" data-building-untag ?disabled=${this.busy||!this.editable} @click=${()=>{const s=t.entity_id;this.editId="",this.toggleTag(s,!1)}}>${n.removeTag}</sw-button>
        <sw-button @click=${()=>this.editId=""}>${n.close}</sw-button>
      </div>
    </sw-drawer>`:h}renderTimes(){const e=Z(this.cfg);return r`<sw-card heading=${n.timesHeading} data-building-presence-settings>
      <div class="row">
        <label>${n.holdLabel} <sw-field inline><input type="number" data-building-hold min=${Q.min} max=${Q.max} step="1" .value=${String(this.cfg.hold_seconds)} ?disabled=${!this.editable||this.busy} @input=${t=>this.num("hold_seconds",t)} /></sw-field> ${n.holdUnit}</label>
        <label>${n.emptyLabel} <sw-field inline><input type="number" data-building-empty min=${V.min} max=${V.max} step="1" .value=${String(this.cfg.empty_minutes)} ?disabled=${!this.editable||this.busy} @input=${t=>this.num("empty_minutes",t)} /></sw-field> ${n.emptyUnit}</label>
        ${this.editable?r`<sw-button size="sm" data-building-save ?disabled=${this.busy||!!e} @click=${()=>void this.patch({hold_seconds:this.cfg.hold_seconds,empty_minutes:this.cfg.empty_minutes})}>${n.save}</sw-button>`:h}
      </div>
      <div class="row"><span>${n.homeLabel}</span><sw-segmented label=${n.homeLabel} value=${this.cfg.home_display} ?disabled=${!this.editable||this.busy} @change=${t=>void this.patch({home_display:t.detail.value})}
        .options=${[["card",n.homeCard],["chip",n.homeChip],["off",n.homeOff]].map(([t,s])=>({value:t,label:s,attrs:{"data-building-home":t}}))}></sw-segmented></div>
      ${this.cfg.home_display==="card"?this.renderCardOptions():h}
      <div class="row"><sw-toggle controlled label=${n.tintLabel} data-building-tint .checked=${this.cfg.map_tint} ?disabled=${!this.editable||this.busy}
        @change=${t=>void this.patch({map_tint:t.detail.checked})}></sw-toggle><span class="muted">${n.tintHint}</span></div>
      <div class="row"><sw-toggle controlled label=${n.areaSwitchLabel} data-building-area-line .checked=${!!this.cfg.area_line} ?disabled=${!this.editable||this.busy}
        @change=${t=>void this.patch({area_line:t.detail.checked})}></sw-toggle><span class="muted">${n.areaSwitchHint}</span></div>
    </sw-card>`}renderCardOptions(){const e=ve(this.cfg),t=(s,a,o,i)=>r`<div class="row" data-building-card-option=${s}>
        <span>${a}</span>
        <sw-segmented label=${a} value=${o} ?disabled=${!this.editable||this.busy} @change=${c=>void this.patch({[s]:c.detail.value})}
          .options=${_e[s].map(c=>({value:c,label:i[c],attrs:{"data-building-card":`${s}:${c}`}}))}></sw-segmented>
      </div>`;return r`<div class="cardopts" data-building-card-options>
      <div class="room">${n.cardHeading}</div>
      ${t("card_style",n.styleLabel,e.style,{count:n.styleCount,strip:n.styleStrip,floors:n.styleFloors,quiet:n.styleQuiet,off:n.styleOff})}
      ${e.style==="off"?h:r`
        ${t("card_empty_rooms",n.emptyRoomsLabel,e.emptyRooms,{hide:n.emptyHide,show:n.emptyShow})}
        ${t("card_details",n.detailsLabel,e.details,{hover:n.detailsHover,inline:n.detailsInline})}
        ${t("card_all_empty",n.allEmptyLabel,e.allEmpty,{last:n.allEmptyLast,count:n.allEmptyCount})}`}
    </div>`}renderHistory(){const e=this.hist,t=Z(this.cfg)?.field==="retention_days",s=e?.oldest?new Intl.DateTimeFormat(ye(),{day:"2-digit",month:"2-digit"}).format(new Date(e.oldest)):"—";return r`<sw-card heading=${n.historyHeading} data-building-history>
      <div class="row">
        <label>${n.retentionLabel} <sw-field inline><input type="number" data-building-retention min=${J.min} max=${J.max} step="1" .value=${String(this.cfg.retention_days)} ?disabled=${!this.editable||this.busy} @input=${a=>this.num("retention_days",a)} /></sw-field> ${n.retentionUnit}</label>
        ${this.editable?r`<sw-button size="sm" data-building-retention-save ?disabled=${this.busy||t} @click=${()=>void this.patch({retention_days:this.cfg.retention_days})}>${n.save}</sw-button>`:h}
      </div>
      <div class="priv" data-building-privacy>${n.privacy}</div>
      <div class="row muted"><span>${n.rowsKept}: <b data-building-rows>${n.count(e?.rows??0)}</b></span><span>${n.oldest}: <b>${s}</b></span></div>
      ${this.editable?r`<div class="row"><sw-button size="sm" variant="danger" data-building-purge ?disabled=${this.busy||!e?.rows} @click=${()=>this.confirmPurge=!0}>${n.purge}</sw-button></div>`:h}
      ${this.confirmPurge?r`<sw-dialog open heading=${n.purgeTitle} data-building-purge-dialog @close=${()=>this.confirmPurge=!1}>
            <p>${n.purgeBody(e?.rows??0)}</p>
            <div slot="footer"><sw-button variant="danger" data-building-purge-confirm @click=${()=>void this.purge()}>${n.purgeConfirm}</sw-button><sw-button @click=${()=>this.confirmPurge=!1}>${n.cancel}</sw-button></div>
          </sw-dialog>`:h}
    </sw-card>`}render(){return this.loadFailed?r`<sw-state-panel state="error" heading=${n.loadFailed} hint=${this.loadFailed} actionLabel=${n.retry} data-building-load-error @action=${()=>this.retry()}></sw-state-panel>`:this.list===null?this.editable?r`<sw-state-panel state="loading" compact heading=${n.loading} data-building-loading></sw-state-panel>`:h:!this.editable&&!this.cfg.enabled?h:r`${this.renderMaster()}${this.cfg.enabled?r`${this.renderSensors(this.list)}${this.renderTimes()}${this.renderHistory()}`:h}`}};m.styles=O`
    :host {
      display: grid;
      gap: 12px;
    }
    .room {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-sm);
      color: var(--sw-heading, var(--sw-text));
      margin-block: 10px 4px;
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-end: 8px;
    }
    .tbl {
      display: grid;
      gap: 6px;
    }
    .sensor {
      display: grid;
      grid-template-columns: 24px minmax(0, 1.3fr) minmax(0, 1fr) 124px 44px;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-radius-md, 12px);
      background: var(--sw-surface);
      font-size: var(--sw-fs-md);
      min-block-size: 46px;
    }
    .sensor[data-tagged='false'] {
      background: transparent;
    }
    .sensor .nm {
      display: grid;
      min-inline-size: 0;
    }
    .sensor .nm b {
      font-weight: var(--sw-fw-semibold);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .sensor select {
      inline-size: 100%;
      max-inline-size: none;
    }
    .st {
      justify-self: start;
      display: inline-flex;
      align-items: center;
      padding: 2px 10px;
      border-radius: 999px;
      border: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
      white-space: nowrap;
      color: var(--sw-text-2);
      background: var(--sw-surface);
    }
    .st[data-st='on'] {
      color: var(--sw-success-text);
      background: var(--sw-success-soft);
      border-color: transparent;
      font-weight: var(--sw-fw-semibold);
    }
    .st[data-st='na'] {
      border-style: dashed;
      color: var(--sw-text-3);
    }
    .more {
      inline-size: 32px;
      block-size: 32px;
      border-radius: 50%;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      color: var(--sw-text);
      cursor: pointer;
      font-weight: var(--sw-fw-bold);
      line-height: 1;
    }
    .more:disabled {
      opacity: 0.5;
      cursor: default;
    }
    /* PRESENCE-DESIGN-2300: a drawn icon instead of a "···" glyph, pressed feedback, focus ring */
    .more {
      display: inline-grid;
      place-items: center;
      padding: 0;
      touch-action: manipulation;
      -webkit-tap-highlight-color: transparent;
    }
    .more:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    @media (prefers-reduced-motion: no-preference) {
      .more {
        transition: transform 120ms var(--sw-ease-out, ease-out), background-color var(--sw-t-state, 200ms) var(--sw-ease, ease);
      }
      .more:not(:disabled):active {
        transform: scale(0.96);
      }
    }
    /* mobile-native: a finger gets 44 px targets and 16 px inputs (no zoom on focus) */
    @media (pointer: coarse) {
      .more {
        inline-size: 44px;
        block-size: 44px;
      }
      input[type='number'],
      select {
        /* no zoom-in on focus on a phone (needs >= 16px; the xl tier is 17-19px in every skin) */
        font-size: var(--sw-fs-xl);
      }
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
      margin-block-start: 8px;
    }
    .field {
      display: grid;
      gap: 4px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .field select {
      max-inline-size: none;
    }
    @media (max-width: 700px) {
      .sensor {
        grid-template-columns: 24px minmax(0, 1fr) auto 44px;
        grid-template-areas: 'c n s m' '. r r r';
        row-gap: 6px;
      }
      .sensor > .ck {
        grid-area: c;
      }
      .sensor > .nm {
        grid-area: n;
      }
      .sensor > .rm {
        grid-area: r;
      }
      .sensor > .st {
        grid-area: s;
      }
      .sensor > .more {
        grid-area: m;
      }
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
    }
    .row {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding-block: 8px 0;
    }
    .priv {
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-radius-sm, 8px);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    input[type='number'] {
      inline-size: 84px;
    }
    select {
      max-inline-size: 180px;
    }
    /* CR-SEG-MODULE-LOOK-2470 (owner, 20.11): the presence pages draw sw-segmented's own default, the module look (their bordered
       pill track with the plain chosen key went) */
    sw-segmented {
      justify-self: start;
    }
    input[type='checkbox'] {
      accent-color: var(--sw-accent);
      inline-size: 18px;
      block-size: 18px;
    }
    /* mockup: the sensor table is the wide column, the times and the history sit beside it */
    @media (min-width: 1280px) {
      :host {
        grid-template-columns: minmax(0, 1fr) 340px;
        align-items: start;
      }
      [data-building-presence-master] {
        grid-column: 1 / -1;
      }
      [data-building-presence-card] {
        grid-column: 1;
        grid-row: 2 / span 2;
      }
      [data-building-presence-settings] {
        grid-column: 2;
        grid-row: 2;
      }
      [data-building-history] {
        grid-column: 2;
        grid-row: 3;
      }
    }
    /* PRESENCE-COMPACT-2310: the card's options sit as one indented group under "on the home screen" */
    .cardopts {
      display: grid;
      padding-inline-start: 12px;
      border-inline-start: 2px solid var(--sw-border);
      margin-block-start: 6px;
    }
    .cardopts .room {
      margin-block: 2px 0;
    }
    .cardopts .row {
      padding-block-start: 6px;
    }
    .ok {
      color: var(--sw-success-text);
    }
    .err {
      color: var(--sw-danger-text);
    }
  `;b([z({type:Boolean})],m.prototype,"editable",2);b([p()],m.prototype,"list",2);b([p()],m.prototype,"rooms",2);b([p()],m.prototype,"cfg",2);b([p()],m.prototype,"hist",2);b([p()],m.prototype,"busy",2);b([p()],m.prototype,"message",2);b([p()],m.prototype,"error",2);b([p()],m.prototype,"confirmPurge",2);b([p()],m.prototype,"filter",2);b([p()],m.prototype,"page",2);b([p()],m.prototype,"editId",2);b([p()],m.prototype,"narrow",2);b([p()],m.prototype,"loadFailed",2);m=b([L("system-building-presence")],m);const j={enabled:{of:["enabled"]},notice_text:{of:["notice_text"]},sensors_allowed:{of:["sensors_allowed"],list:!0},retention_days:{of:["retention_days"]},wifi_match_mode:{of:["wifi_match_mode"]},value_check:{of:["value_check"]},"required_sensors.enabled":{of:["required_sensors.enabled"]},"required_sensors.sensors":{of:["required_sensors.sensors"],list:!0},"required_sensors.hardware_required":{of:["required_sensors.hardware_required"],list:!0},"required_sensors.apply_to_web":{of:["required_sensors.apply_to_web"]}},E=e=>({enabled:e.enabled,notice_text:e.notice_text,sensors_allowed:e.sensors_allowed,retention_days:e.retention_days,wifi_match_mode:e.wifi_match_mode??"phone",value_check:ne(e.value_check),"required_sensors.enabled":e.required_sensors.enabled,"required_sensors.sensors":e.required_sensors.sensors,"required_sensors.hardware_required":e.required_sensors.hardware_required??[],"required_sensors.apply_to_web":e.required_sensors.apply_to_web}),Ie=(e,t)=>({...e,enabled:t.enabled,notice_text:t.notice_text,sensors_allowed:t.sensors_allowed,retention_days:t.retention_days,wifi_match_mode:t.wifi_match_mode,value_check:t.value_check,required_sensors:{...e.required_sensors,enabled:t["required_sensors.enabled"],sensors:t["required_sensors.sensors"],hardware_required:t["required_sensors.hardware_required"],apply_to_web:t["required_sensors.apply_to_web"]}}),F=Object.fromEntries(Object.keys(P).map(e=>[e,{of:[e]}])),ie=e=>Object.fromEntries(Object.entries(e).map(([t,s])=>[`people.${t}`,s])),H=e=>({sites:e?.sites??[],beacons:e?.beacons??[],wifi_sites:e?.wifi_sites??[]});function B(e,t,s){return e.filter(a=>a.startsWith(`${t}:${s}:`)).map(a=>a.split(":")[2])}function Me(e,t){if(t==="sites"){const i=e;return{id:i.id,name:i.name.trim(),lat:Number(i.lat),lon:Number(i.lon),radius_m:Math.round(Number(i.radius_m))}}if(t==="beacons"){const i=e;return{...i,name:i.name.trim(),uuid:i.uuid.trim().toLowerCase(),major:i.major??null,minor:i.minor??null,floor_id:i.floor_id||null,zone_id:i.zone_id||null}}const{add_ssids:s,...a}=e,o=(s??[]).map(i=>i.trim()).filter(Boolean);return{...a,name:a.name.trim(),floor_id:a.floor_id||null,...o.length?{add_ssids:o}:{}}}function Ue(e){return Object.keys(q).filter(t=>!(Number.isInteger(e[t])&&e[t]>=q[t][0]&&e[t]<=q[t][1]))}var We=Object.defineProperty,Ke=Object.getOwnPropertyDescriptor,g=(e,t,s,a)=>{for(var o=a>1?void 0:a?Ke(t,s):t,i=e.length-1,c;i>=0;i--)(c=e[i])&&(o=(a?c(t,s,o):c(o))||o);return a&&o&&We(t,s,o),o};const A=e=>`${e}_${Math.random().toString(36).slice(2,10)}`,Ge={coords:"pBadCoords",radius:"pBadRadius",uuid:"pBadUuid",site:"pNoSite",zone:"pZoneNoFloor",ssid:"pNoSsid",max:"pMax"},Ye={site:"sites",beacon:"beacons",wifi:"wifi_sites"},ae={immediate:"proxImmediate",near:"proxNear",far:"proxFar"};let f=class extends R{constructor(){super(...arguments),this.bubbleSkin=new M(this),this.settings=null,this.editable=!1,this.form=new je({key:e=>e.id,send:Me},H(null)),this.stale=!1,this.open=null,this.floors=[],this.zones={},this.busy=!1,this.message="",this.error="",this.source=null,this.onFormKey=e=>{e.key==="Escape"&&(e.stopPropagation(),this.open=null)},this.siteName=e=>this.sites.find(t=>t.id===e)?.name||e,this.floorName=e=>e?this.floors.find(t=>t.id===e)?.name??e:""}connectedCallback(){super.connectedCallback(),ke().then(e=>{this.floors=e.sites.flatMap(t=>(t.buildings??[]).flatMap(s=>(s.floors??[]).map(a=>({id:a.id,name:e.sites.length>1||(t.buildings??[]).length>1?`${s.name} · ${a.name}`:a.name}))))}).catch(()=>this.floors=[])}willUpdate(){this.settings!==this.source&&this.read(this.settings)}read(e){this.source=e,this.form.rowsRead(H(e)),this.open&&!this.form.row(`${Ye[this.open.kind]}:${this.open.id}`)&&(this.open=null);for(const t of this.beacons)t.floor_id&&this.ensureZones(t.floor_id)}get sites(){return this.form.rows("sites")}set sites(e){this.edited("sites",e)}get beacons(){return this.form.rows("beacons")}set beacons(e){this.edited("beacons",e)}get wifi(){return this.form.rows("wifi_sites")}set wifi(e){this.edited("wifi_sites",e)}edited(e,t){this.form.setRows(e,t),this.stale=!1,this.requestUpdate()}async ensureZones(e){if(!(!e||this.zones[e]||!D()))try{const t=await Be(e);this.zones={...this.zones,[e]:t.zones.map(s=>({id:s.id,name:s.name||s.id}))}}catch{this.zones={...this.zones,[e]:[]}}}add(e){const t=this.sites[0]?.id??"";e==="site"&&(this.sites=[...this.sites,{id:A("site"),name:"",lat:32.0853,lon:34.7818,radius_m:150}]),e==="beacon"&&(this.beacons=[...this.beacons,{id:A("bcn"),name:"",uuid:"",major:null,minor:null,site_id:t,floor_id:null,zone_id:null}]),e==="wifi"&&(this.wifi=[...this.wifi,{id:A("wifi"),name:"",site_id:t,floor_id:null,ssid_hash_salt:"",ssid_hashes:[],add_ssids:[]}]);const s=e==="site"?this.sites:e==="beacon"?this.beacons:this.wifi;this.open={kind:e,id:s[s.length-1].id},this.message=""}dropItem(e,t){e==="site"&&(this.sites=this.sites.filter(s=>s.id!==t)),e==="beacon"&&(this.beacons=this.beacons.filter(s=>s.id!==t)),e==="wifi"&&(this.wifi=this.wifi.filter(s=>s.id!==t)),this.open?.id===t&&(this.open=null),this.message=""}patchSite(e,t){this.sites=this.sites.map(s=>s.id===e?{...s,...t}:s)}patchBeacon(e,t){this.beacons=this.beacons.map(s=>s.id===e?{...s,...t}:s),t.floor_id&&this.ensureZones(t.floor_id)}patchWifi(e,t){this.wifi=this.wifi.map(s=>s.id===e?{...s,...t}:s)}async save(){if(!this.form.ready||this.busy)return;const[e,t]=[this.form.draft,this.form.body()];this.busy=!0,this.stale=!1,this.error="";try{const{settings:s}=await U(t.changes,t.was);this.form.rowsSaved(e,H(s)),this.open=null,this.adopted(s),this.message=l("saved"),window.setTimeout(()=>this.message="",2500)}catch(s){const a=s instanceof _&&s.code==="changed_meanwhile",o=a||s instanceof _&&s.status===422?await C().catch(()=>null):null;o&&this.adopted(o.settings),o&&a?this.stale=!0:this.error=x(s)}finally{this.busy=!1}}adopted(e){this.read(e),this.dispatchEvent(new CustomEvent("saved",{detail:e}))}meanwhile(){const e=this.form;if(!e.theirs.length&&!e.both.length&&!this.stale)return h;const t={sites:"sitesTitle",beacons:"beaconsTitle",wifi_sites:"wifiTitle"},s=i=>i.slice(0,i.indexOf(":"));return W(e,{label:i=>`${l(t[s(i)])} · ${e.named(i)?.name||"—"}`,value:(i,c)=>{const u=e.row(i,c);if(!u)return Fe();if("radius_m"in u)return`${u.name} · ${Number(u.lat).toFixed(5)}, ${Number(u.lon).toFixed(5)} · ${u.radius_m} m`;const he=[u.name,this.siteName(u.site_id),this.floorName(u.floor_id)],pe="uuid"in u?[this.zones[u.floor_id??""]?.find(k=>k.id===u.zone_id)?.name,u.uuid,[u.major,u.minor].filter(k=>k!==null).join(", ")]:[l("ssidCount",{n:u.ssid_hashes.length+(u.add_ssids??[]).filter(k=>k.trim()).length})];return[...he,...pe].filter(Boolean).join(" · ")},disabled:this.busy,refused:this.stale,chosen:()=>this.requestUpdate()})}row(e,t,s,a,o){const i=!this.editable||this.busy;return r`<li data-presence-place=${`${e}:${t}`}>
      <span class="lbl"><b>${s||"—"}</b><small>${a}</small>${o.length?r`<span class="bad" data-presence-place-problem>${o.map(c=>l(Ge[c]??"pMax")).join(" · ")}</span>`:h}</span>
      ${this.editable?r`<sw-button size="sm" variant="ghost" icon="edit" iconOnly label=${l("edit")} ?disabled=${i} data-presence-edit=${t} @click=${()=>{this.open=this.open?.id===t?null:{kind:e,id:t}}}></sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${l("remove")} ?disabled=${i} data-presence-remove=${t} @click=${()=>this.dropItem(e,t)}></sw-button>`:h}
    </li>`}siteSelect(e,t){return r`<sw-field label=${l("site")}><select .value=${e} data-presence-f="site" @change=${s=>t(s.target.value)}>
      ${this.sites.some(s=>s.id===e)?h:r`<option value="" .selected=${!0}>${l("none")}</option>`}
      ${this.sites.map(s=>r`<option value=${s.id} .selected=${s.id===e}>${s.name||s.id}</option>`)}</select></sw-field>`}floorSelect(e,t){return r`<sw-field label=${l("floor")}><select data-presence-f="floor" @change=${s=>t(s.target.value||null)}>
      <option value="" .selected=${!e}>${l("none")}</option>
      ${this.floors.map(s=>r`<option value=${s.id} .selected=${s.id===e}>${s.name}</option>`)}</select></sw-field>`}done(){return r`<div class="acts"><sw-button size="sm" data-presence-done @click=${()=>{this.open=null}}>${l("done")}</sw-button></div>`}sitesCard(e){return r`<sw-card heading=${l("sitesTitle")} subheading=${l("sitesSub")} data-presence-sites>
      ${this.editable?r`<sw-button slot="actions" size="sm" icon="plus" ?disabled=${this.busy||this.sites.length>=20} data-presence-add="site" @click=${()=>this.add("site")}>${l("add")}</sw-button>`:h}
      ${this.sites.length?r`<ul>${this.sites.map(t=>r`${this.row("site",t.id,t.name,r`<span class="ltr">${Number(t.lat).toFixed(5)}, ${Number(t.lon).toFixed(5)} · ${t.radius_m} m</span>`,B(e,"site",t.id))}
          ${this.open?.kind==="site"&&this.open.id===t.id?r`<form data-presence-form="site" @submit=${s=>s.preventDefault()} @keydown=${this.onFormKey}>
                <sw-field class="wide" label=${l("name")}><input maxlength="80" .value=${t.name} data-presence-f="name" @input=${s=>this.patchSite(t.id,{name:s.target.value})} /></sw-field>
                <sw-field label=${l("lat")}><input type="number" step="0.00001" min="-90" max="90" .value=${String(t.lat)} data-presence-f="lat" @input=${s=>this.patchSite(t.id,{lat:Number(s.target.value)})} /></sw-field>
                <sw-field label=${l("lon")}><input type="number" step="0.00001" min="-180" max="180" .value=${String(t.lon)} data-presence-f="lon" @input=${s=>this.patchSite(t.id,{lon:Number(s.target.value)})} /></sw-field>
                <sw-field label=${l("radius")} hint=${l("rangeHint",{lo:30,hi:5e3})}><input type="number" min="30" max="5000" step="10" .value=${String(t.radius_m)} data-presence-f="radius" @input=${s=>this.patchSite(t.id,{radius_m:Number(s.target.value)})} /></sw-field>
                ${this.done()}</form>`:h}`)}</ul>`:r`<div class="muted">${l("emptySites")}</div>`}
    </sw-card>`}beaconsCard(e){const t=!this.sites.length;return r`<sw-card heading=${l("beaconsTitle")} subheading=${l("beaconsSub")} data-presence-beacons>
      ${this.editable?r`<sw-button slot="actions" size="sm" icon="plus" ?disabled=${this.busy||t||this.beacons.length>=100} data-presence-add="beacon" @click=${()=>this.add("beacon")}>${l("add")}</sw-button>`:h}
      ${t&&this.editable?r`<div class="muted">${l("needSite")}</div>`:h}
      ${this.beacons.length?r`<ul>${this.beacons.map(s=>{const a=s.floor_id?this.zones[s.floor_id]??[]:[],o=a.find(c=>c.id===s.zone_id)?.name??"",i=[this.siteName(s.site_id),this.floorName(s.floor_id),o].filter(Boolean).join(" · ");return r`${this.row("beacon",s.id,s.name||s.uuid,i,B(e,"beacon",s.id))}
          ${this.open?.kind==="beacon"&&this.open.id===s.id?r`<form data-presence-form="beacon" @submit=${c=>c.preventDefault()} @keydown=${this.onFormKey}>
                <sw-field label=${l("name")}><input maxlength="80" .value=${s.name} data-presence-f="name" @input=${c=>this.patchBeacon(s.id,{name:c.target.value})} /></sw-field>
                ${this.siteSelect(s.site_id,c=>this.patchBeacon(s.id,{site_id:c}))}
                <sw-field class="wide" label=${l("uuid")}><input class="ltr" maxlength="36" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" .value=${s.uuid} data-presence-f="uuid" @input=${c=>this.patchBeacon(s.id,{uuid:c.target.value})} /></sw-field>
                <sw-field label=${l("major")}><input type="number" min="0" max="65535" .value=${s.major===null?"":String(s.major)} data-presence-f="major" @input=${c=>{const u=c.target.value;this.patchBeacon(s.id,{major:u===""?null:Number(u)})}} /></sw-field>
                <sw-field label=${l("minor")}><input type="number" min="0" max="65535" .value=${s.minor===null?"":String(s.minor)} data-presence-f="minor" @input=${c=>{const u=c.target.value;this.patchBeacon(s.id,{minor:u===""?null:Number(u)})}} /></sw-field>
                ${this.floorSelect(s.floor_id,c=>this.patchBeacon(s.id,{floor_id:c,zone_id:null}))}
                <sw-field label=${l("zone")}><select ?disabled=${!s.floor_id} data-presence-f="zone" @change=${c=>this.patchBeacon(s.id,{zone_id:c.target.value||null})}>
                  <option value="" .selected=${!s.zone_id}>${l("none")}</option>${a.map(c=>r`<option value=${c.id} .selected=${c.id===s.zone_id}>${c.name}</option>`)}</select></sw-field>
                ${this.done()}</form>`:h}`})}</ul>`:r`<div class="muted">${l("emptyBeacons")}</div>`}
    </sw-card>`}wifiCard(e){const t=!this.sites.length;return r`<sw-card heading=${l("wifiTitle")} subheading=${l("wifiSub")} data-presence-wifi>
      ${this.editable?r`<sw-button slot="actions" size="sm" icon="plus" ?disabled=${this.busy||t||this.wifi.length>=20} data-presence-add="wifi" @click=${()=>this.add("wifi")}>${l("add")}</sw-button>`:h}
      ${t&&this.editable?r`<div class="muted">${l("needSite")}</div>`:h}
      ${this.wifi.length?r`<ul>${this.wifi.map(s=>{const a=(s.add_ssids??[]).filter(i=>i.trim()).length,o=[this.siteName(s.site_id),this.floorName(s.floor_id),l("ssidCount",{n:s.ssid_hashes.length+a})].filter(Boolean).join(" · ");return r`${this.row("wifi",s.id,s.name,o,B(e,"wifi",s.id))}
          ${this.open?.kind==="wifi"&&this.open.id===s.id?r`<form data-presence-form="wifi" @submit=${i=>i.preventDefault()} @keydown=${this.onFormKey}>
                <sw-field class="wide" label=${l("name")}><input maxlength="80" .value=${s.name} data-presence-f="name" @input=${i=>this.patchWifi(s.id,{name:i.target.value})} /></sw-field>
                ${this.siteSelect(s.site_id,i=>this.patchWifi(s.id,{site_id:i}))}
                ${this.floorSelect(s.floor_id,i=>this.patchWifi(s.id,{floor_id:i}))}
                <sw-field class="wide" label=${l("ssids")} hint=${l("ssidsHint")}><textarea class="ltr" autocomplete="off" spellcheck="false" .value=${(s.add_ssids??[]).join(`
`)} data-presence-f="ssids"
                  @input=${i=>this.patchWifi(s.id,{add_ssids:i.target.value.split(`
`).map(c=>c.slice(0,32))})}></textarea></sw-field>
                <div class="acts">${s.ssid_hashes.length?r`<sw-button size="sm" variant="ghost" icon="trash" data-presence-clear-ssids @click=${()=>this.patchWifi(s.id,{ssid_hashes:[]})}>${l("clearSsids")}</sw-button>`:h}
                  <sw-button size="sm" data-presence-done @click=${()=>{this.open=null}}>${l("done")}</sw-button></div></form>`:h}`})}</ul>`:r`<div class="muted">${l("emptyWifi")}</div>`}
    </sw-card>`}render(){const e=Se(this.sites,this.beacons,this.wifi);return r`<div class="cards">${this.sitesCard(e)}${this.beaconsCard(e)}${this.wifiCard(e)}</div>
      ${this.editable?this.meanwhile():h}
      ${this.editable?r`<div class="foot">
            <sw-button variant="primary" size="sm" icon="check" data-presence-places-save ?disabled=${!this.form.ready||this.busy||e.length>0} @click=${()=>void this.save()}>${l("save")}</sw-button>
            ${this.message?r`<span class="ok" role="status" data-presence-places-message>${this.message}</span>`:e.length?r`<span class="err" data-presence-places-state="problems">${e.length===1?d("בעיה אחת מונעת שמירה - היא מסומנת ברשימה"):d("{n} בעיות מונעות שמירה - הסימון ברשימה",{n:e.length})}</span>`:this.form.changed.length?r`<span class="pending" data-presence-places-state="dirty">${d("יש שינויים שלא נשמרו")}</span>`:h}
            ${this.error?r`<span class="err" role="alert" data-presence-places-error>${this.error}</span>`:h}
          </div>`:h}`}};f.styles=[O`
    :host { display: grid; gap: 12px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap: 12px; align-items: start; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-block-end: 1px solid var(--sw-border); }
    li:last-child { border-block-end: 0; }
    .lbl { flex: 1; min-inline-size: 0; display: grid; gap: 2px; }
    .lbl b { font-weight: var(--sw-fw-medium); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lbl small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    ${xe}
    .bad { color: var(--sw-danger-text); font-size: var(--sw-fs-xs); }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); padding: 6px 0; }
    form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 10px; padding: 10px; border-radius: var(--sw-r-md); background: var(--sw-surface-2); margin-block: 6px; }
    form .wide { grid-column: 1 / -1; }
    form .acts { grid-column: 1 / -1; display: flex; gap: 8px; justify-content: flex-end; }
    textarea { min-block-size: 64px; resize: vertical; }
    .foot { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    ${oe}
    ${I}
    /* ACCESS-POLISH-2331: why the save button is (not) available - unsaved edits, or the problems that block it */
    .pending { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    @media (max-width: 480px) { form { grid-template-columns: minmax(0, 1fr); } }
  `,K];g([z({attribute:!1})],f.prototype,"settings",2);g([z({type:Boolean})],f.prototype,"editable",2);g([p()],f.prototype,"stale",2);g([p()],f.prototype,"open",2);g([p()],f.prototype,"floors",2);g([p()],f.prototype,"zones",2);g([p()],f.prototype,"busy",2);g([p()],f.prototype,"message",2);g([p()],f.prototype,"error",2);f=g([L("system-presence-places")],f);let v=class extends R{constructor(){super(...arguments),this.bubbleSkin=new M(this),this.settings=null,this.editable=!1,this.form=new le(F,{...P}),this.stale=!1,this.busy=!1,this.message="",this.error="",this.source=null}willUpdate(){this.settings!==this.source&&this.read(this.settings)}read(e){this.source=e,de(this.form,{...P,...e?.people})}change(e){this.form.set(e),this.stale=!1,this.message="",this.requestUpdate()}async save(){const e=this.form;if(!e.ready||this.busy)return;const[t,s]=[e.draft,e.changed];this.busy=!0,this.stale=!1,this.error="";try{const{settings:a}=await U(ie(N(F,s,t)),ie(N(F,s,e.base)));e.saved(t,{...P,...a.people}),this.adopted(a),this.message=l("saved"),window.setTimeout(()=>this.message="",2500)}catch(a){const o=a instanceof _&&a.code==="changed_meanwhile"?await C().catch(()=>null):null;o?(this.adopted(o.settings),this.stale=!0):this.error=x(a)}finally{this.busy=!1}}adopted(e){this.read(e),this.dispatchEvent(new CustomEvent("saved",{detail:e}))}meanwhile(){const e=this.form;if(!e.theirs.length&&!e.both.length&&!this.stale)return h;const t={stale_minutes:"staleMin",beacon_max_age_minutes:"beaconAge",wifi_max_age_minutes:"wifiAge",min_proximity:"minProximity",refresh_seconds:"refreshSec",show_names:"showNames"};return W(e,{label:a=>l(t[a]),value:(a,o)=>a==="min_proximity"?l(ae[o.min_proximity]):a==="show_names"?ce(o.show_names):String(o[a]),disabled:this.busy,refused:this.stale,chosen:()=>this.requestUpdate()})}num(e,t){const[s,a]=q[e];return r`<sw-field label=${l(t)} hint=${l("rangeHint",{lo:s,hi:a})}><input type="number" min=${s} max=${a} step="1" .value=${String(this.form.draft[e])} ?disabled=${!this.editable||this.busy}
      data-presence-people=${e} @input=${o=>this.change({[e]:Number(o.target.value)})} /></sw-field>`}render(){const e=this.form.draft,t=Ue(e),s=this.settings?.people_opt_out_count??0;return r`<sw-card heading=${l("screenTitle")} subheading=${l("screenSub")} data-presence-screen>
      <div class="grid">
        ${this.num("stale_minutes","staleMin")}${this.num("beacon_max_age_minutes","beaconAge")}${this.num("wifi_max_age_minutes","wifiAge")}
        <sw-field label=${l("minProximity")}><select ?disabled=${!this.editable||this.busy} data-presence-people="min_proximity"
          @change=${a=>this.change({min_proximity:a.target.value})}>
          ${ze.map(a=>r`<option value=${a} .selected=${a===e.min_proximity}>${l(ae[a])}</option>`)}</select></sw-field>
        ${this.num("refresh_seconds","refreshSec")}
        <div class="row"><span class="lbl">${l("showNames")}<span class="muted">${l("showNamesHint")}</span></span>
          <sw-toggle ?checked=${e.show_names} ?disabled=${!this.editable||this.busy} label=${l("showNames")} labelHidden data-presence-people="show_names"
            @change=${a=>this.change({show_names:a.detail.checked})}></sw-toggle></div>
        ${s?r`<div class="row muted" data-presence-optout-count>${l("optOutCount",{n:s})}</div>`:h}
      </div>
      ${this.editable?this.meanwhile():h}
      ${this.editable?r`<div class="foot"><sw-button variant="primary" size="sm" icon="check" data-presence-screen-save ?disabled=${!this.form.ready||this.busy||t.length>0} @click=${()=>void this.save()}>${l("save")}</sw-button>
            ${this.message?r`<span class="ok" role="status">${this.message}</span>`:h}${this.error?r`<span class="err" role="alert">${this.error}</span>`:h}</div>`:h}
    </sw-card>`}};v.styles=[O`
    :host { display: block; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 10px 16px; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 0; grid-column: 1 / -1; border-block-start: 1px solid var(--sw-border); }
    .lbl { display: flex; flex-direction: column; gap: 2px; font-weight: var(--sw-fw-medium); }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-regular); }
    .foot { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-block-start: 10px; }
    .ok { color: var(--sw-live); font-size: var(--sw-fs-sm); }
    ${I}
  `,K];g([z({attribute:!1})],v.prototype,"settings",2);g([z({type:Boolean})],v.prototype,"editable",2);g([p()],v.prototype,"stale",2);g([p()],v.prototype,"busy",2);g([p()],v.prototype,"message",2);g([p()],v.prototype,"error",2);v=g([L("system-presence-screen")],v);var Ze=Object.defineProperty,Qe=Object.getOwnPropertyDescriptor,$=(e,t,s,a)=>{for(var o=a>1?void 0:a?Qe(t,s):t,i=e.length-1,c;i>=0;i--)(c=e[i])&&(o=(a?c(t,s,o):c(o))||o);return a&&o&&Ze(t,s,o),o};const Ve=e=>e==="places"||e==="screen"||e==="building"?e:"general",re={enabled:!1,mode:"continuous",interval_s:60,distance_filter_m:50,notice_text:"",notice_version:1,sensors_allowed:[...y],intervals_s:{},sites:[],beacons:[],wifi_sites:[],wifi_match_mode:"phone",retention_days:30,required_sensors:{enabled:!1,sensors:[],hardware_required:[],apply_to_web:!1,max_stale_hours:48,roles:[],users:[],exempt_users:[]},break_glass:{until:null,reason:"",by:null}};let w=class extends R{constructor(){super(...arguments),this.bubbleSkin=new M(this),this.saved=re,this.form=new le(j,E(re)),this.stale=!1,this.canEdit=!1,this.busy=!1,this.message="",this.error="",this.devices=null,this.glassReason="",this.page=Ve(X().params.get("page"))}connectedCallback(){super.connectedCallback(),D()&&(C().then(e=>{this.read(e.settings),this.canEdit=!0}).catch(e=>{this.canEdit=!1,e instanceof _&&e.status===403||(this.error=x(e))}),Ee("presence.sensors.view")&&Pe().then(e=>this.devices=e.devices).catch(()=>this.devices=[]))}get draft(){return Ie(this.saved,this.form.draft)}read(e){this.saved=e,de(this.form,E(e))}patch(e){this.form.set(E({...this.draft,...e})),this.stale=!1,this.message="",this.requestUpdate()}toggleSensor(e,t){const s=new Set(this.draft.sensors_allowed);t?s.add(e):s.delete(e),this.patch({sensors_allowed:y.filter(a=>s.has(a))})}toggleRequired(e,t){const s=new Set(this.draft.required_sensors.sensors);t?s.add(e):s.delete(e),this.patch({required_sensors:{...this.draft.required_sensors,sensors:y.filter(a=>s.has(a))}})}toggleHardware(e,t){const s=new Set(this.draft.required_sensors.hardware_required??[]);t?s.add(e):s.delete(e),this.patch({required_sensors:{...this.draft.required_sensors,hardware_required:y.filter(a=>s.has(a))}})}async save(){const e=ee(this.draft);if(e){this.error=e;return}const t=this.form;if(!t.ready||this.busy)return;const[s,a]=[t.draft,t.changed];this.busy=!0,this.stale=!1,this.error="";try{const o=await U(N(j,a,s),N(j,a,t.base));this.saved=o.settings,t.saved(s,E(o.settings)),this.message=d("ההגדרות נשמרו"),setTimeout(()=>this.message="",2500)}catch(o){const i=o instanceof _&&o.code==="changed_meanwhile",c=i||o instanceof _&&o.status===422?await C().catch(()=>null):null;c&&this.read(c.settings),c&&i?this.stale=!0:this.error=x(o)}finally{this.busy=!1}}async glass(e){this.busy=!0,this.error="";try{const t=await qe(e,this.glassReason);this.saved={...this.saved,break_glass:t.break_glass},this.glassReason="",this.message=e?d("הדרישה הושעתה"):d("ההשעיה הסתיימה"),setTimeout(()=>this.message="",2500)}catch(t){this.error=x(t)}finally{this.busy=!1}}renderDevices(){if(this.devices===null)return h;const e=a=>a?se(a):"—",t=a=>y.filter(o=>a.status.sensors[o]==="on").map(o=>S[o]).join(", ")||"—",s=[{key:"user",label:d("משתמש"),render:a=>r`<span class="t1">${a.user?.display_name??""}</span>`},{key:"name",label:d("מכשיר"),render:a=>r`${a.name}<span class="t2">${a.platform==="ios"?"iPhone":"Android"} · ${a.app_version??""}</span>`},{key:"sharing",label:d("משתף"),kind:"truncate",cellTitle:t,render:t},{key:"inside",label:d("במבנה"),kind:"status",render:a=>a.presence.inside===null||a.presence.inside===void 0?r`<span class="mut">—</span>`:r`<span class="chip" data-tone=${a.presence.inside?"ok":h}>${a.presence.inside?d("כן"):d("לא")}</span>`},{key:"last",label:d("דיווח אחרון"),kind:"muted",render:a=>r`<span class="num">${e(a.last_event_at??a.last_seen_at)}</span>`},{key:"push",label:d("התראות"),render:a=>a.push.registered?d("רשום"):r`<span class="mut">—</span>`}];return r`<sw-card heading=${d("מכשירים רשומים")} subheading=${this.devices.length?d("{n} מכשירים",{n:this.devices.length}):d("אין מכשירים רשומים")} data-presence-devices>
      ${this.devices.length?r`<sw-table bare static-rows data-presence-table rowKey="device_id" .columns=${s} .rows=${this.devices}
            .rowAttrs=${a=>({"data-presence-device":String(a.device_id)})}></sw-table>`:h}
    </sw-card>`}setPage(e){this.page=e;const t=new URLSearchParams(X().params);t.set("tab","mobile"),e==="general"?t.delete("page"):t.set("page",e),Ce("/system/diagnostics",t)}meanwhile(){const e=this.form;if(!e.theirs.length&&!e.both.length&&!this.stale)return h;const t={enabled:d("שיתוף פעיל"),notice_text:d("הודעה לעובדים"),sensors_allowed:d("חיישנים מאושרים"),retention_days:d("שמירת יומן הדיווחים"),wifi_match_mode:d("התאמת Wi-Fi לאתר"),value_check:l("valueCheck"),"required_sensors.enabled":d("הדרישה פעילה"),"required_sensors.sensors":d("חיישנים נדרשים לשימוש מהאפליקציה"),"required_sensors.hardware_required":d("חומרה שחובה בשרת זה"),"required_sensors.apply_to_web":d("גם בדפדפן")};return W(e,{label:a=>t[a],value:(a,o)=>{const i=o[a];return Array.isArray(i)?i.map(c=>S[c]).join(", "):a==="wifi_match_mode"?i==="server"?d("בשרת (גיבוב)"):d("בטלפון (ברירת מחדל)"):a==="value_check"?l(`valueCheck_${o.value_check}`):typeof i=="boolean"?ce(i):typeof i=="number"?d("{n} ימים",{n:i}):i},disabled:this.busy,refused:this.stale,chosen:()=>this.requestUpdate()})}render(){const e=this.canEdit&&D(),t=r`<sw-segmented data-presence-pages value=${this.page} @change=${s=>this.setPage(s.detail.value)}
      .options=${[{value:"general",label:l("segGeneral"),attrs:{"data-presence-page":"general"}},{value:"places",label:l("segPlaces"),attrs:{"data-presence-page":"places"}},{value:"screen",label:l("segScreen"),attrs:{"data-presence-page":"screen"}},{value:"building",label:n.tab,attrs:{"data-presence-page":"building"}}]}></sw-segmented>`;return this.page==="building"?r`${t}<system-building-presence ?editable=${e}></system-building-presence>`:this.page==="places"?r`${t}<system-presence-places .settings=${this.saved} ?editable=${e} @saved=${s=>this.read(s.detail)}></system-presence-places>`:this.page==="screen"?r`${t}<system-presence-screen .settings=${this.saved} ?editable=${e} @saved=${s=>this.read(s.detail)}></system-presence-screen>`:r`${t}${this.renderGeneral(e)}`}renderGeneral(e){const t=this.draft,s=t.required_sensors,a=Ne(t),o=t.break_glass.until?se(t.break_glass.until):null;return r`<sw-card heading=${d("שיתוף נתונים מהאפליקציה")} subheading=${d("כבוי כברירת מחדל; הטלפונים לא אוספים דבר עד ההפעלה")} data-presence-card>
        <div class="row" data-presence-row="enabled"><span class="lbl">${d("שיתוף פעיל")}<span class="muted">${d("מופעל רק אחרי שההודעה לעובדים נשלחה")}</span></span>
          <sw-toggle ?checked=${t.enabled} ?disabled=${!e||this.busy} label=${d("שיתוף פעיל")} labelHidden data-presence-enabled @change=${i=>this.patch({enabled:i.detail.checked})}></sw-toggle></div>
        <div class="row" data-presence-row="sensors"><span class="lbl">${d("חיישנים מאושרים")}<span class="muted">${d("העובד בוחר באפליקציה מתוך הרשימה הזו בלבד")}</span></span></div>
        <div class="grid" data-presence-sensors>${y.map(i=>r`<label class="chk"><input type="checkbox" data-presence-sensor=${i} .checked=${t.sensors_allowed.includes(i)} ?disabled=${!e||this.busy} @change=${c=>this.toggleSensor(i,c.target.checked)} /> ${S[i]}</label>`)}</div>
        <div class="row" data-presence-row="wifi-mode"><span class="lbl">${d("התאמת Wi-Fi לאתר")}<span class="muted">${d('בטלפון: הטלפון שולח רק "מחובר לרשת אתר"; בשרת: הטלפון שולח גיבוב של שם הרשת והשרת משווה')}</span></span>
          <sw-field><select data-presence-wifi-mode ?disabled=${!e||this.busy} @change=${i=>this.patch({wifi_match_mode:i.target.value})}>
            <option value="phone" .selected=${(t.wifi_match_mode??"phone")==="phone"}>${d("בטלפון (ברירת מחדל)")}</option>
            <option value="server" .selected=${t.wifi_match_mode==="server"}>${d("בשרת (גיבוב)")}</option>
          </select></sw-field></div>
        <div class="row" data-presence-row="value-check"><span class="lbl">${l("valueCheck")}<span class="muted">${l("valueCheckHint")}</span></span>
          <sw-segmented label=${l("valueCheck")} data-presence-value-check value=${ne(t.value_check)} ?disabled=${!e||this.busy} @change=${i=>this.patch({value_check:i.detail.value})}
      .options=${Oe.map(i=>({value:i,label:l(`valueCheck_${i}`),attrs:{"data-v":i}}))}></sw-segmented></div>
        <div class="row" data-presence-row="notice"><span class="lbl">${d("הודעה לעובדים")}<span class="muted">${d("גרסה {n}; שינוי בטקסט מעלה את הגרסה וכל מכשיר מאשר מחדש",{n:t.notice_version})}</span></span></div>
        <textarea data-presence-notice maxlength="8000" placeholder=${d("טקסט ההודעה לעובדים (ניסוח משפטי של בעל המערכת)")} .value=${t.notice_text} ?disabled=${!e||this.busy} @input=${i=>this.patch({notice_text:i.target.value})}></textarea>
        <div class="row" data-presence-row="retention"><span class="lbl">${d("שמירת יומן הדיווחים")}</span>
          <sw-field><select data-presence-retention ?disabled=${!e||this.busy} @change=${i=>this.patch({retention_days:Number(i.target.value)})}>
            ${Re.map(i=>r`<option value=${i} .selected=${t.retention_days===i}>${d("{n} ימים",{n:i})}</option>`)}
          </select></sw-field></div>
      </sw-card>
      <sw-card heading=${d("חיישנים נדרשים לשימוש מהאפליקציה")} subheading=${d("מי שלא הפעיל חיישן נדרש לא ייכנס מהאפליקציה; מנהלי מערכת לעולם לא נחסמים")} data-presence-policy>
        <div class="row" data-presence-row="policy"><span class="lbl">${d("הדרישה פעילה")}<span class="muted">${d("חלה על הפעלות מהאפליקציה בלבד, אלא אם סומן אחרת")}</span></span>
          <sw-toggle ?checked=${s.enabled} ?disabled=${!e||this.busy} label=${d("הדרישה פעילה")} labelHidden data-presence-policy-enabled @change=${i=>this.patch({required_sensors:{...s,enabled:i.detail.checked}})}></sw-toggle></div>
        <div class="grid" data-presence-required>${y.map(i=>r`<label class="chk"><input type="checkbox" data-presence-required-sensor=${i} .checked=${s.sensors.includes(i)} ?disabled=${!e||this.busy||!s.enabled} @change=${c=>this.toggleRequired(i,c.target.checked)} /> ${S[i]}</label>`)}</div>
        <div class="row" data-presence-row="hardware"><span class="lbl">${d("חומרה שחובה בשרת זה")}</span></div>
        <div class="grid" data-presence-hardware>${y.map(i=>r`<label class="chk"><input type="checkbox" data-presence-hardware-sensor=${i} .checked=${(s.hardware_required??[]).includes(i)} ?disabled=${!e||this.busy||!s.enabled} @change=${c=>this.toggleHardware(i,c.target.checked)} /> ${S[i]}</label>`)}</div>
        <div class="row" data-presence-row="web"><span class="lbl">${d("גם בדפדפן")}<span class="muted">${d("משתמש בלי האפליקציה ייחסם גם בדפדפן")}</span></span>
          <sw-toggle ?checked=${s.apply_to_web} ?disabled=${!e||this.busy||!s.enabled} label=${d("גם בדפדפן")} labelHidden data-presence-policy-web @change=${i=>this.patch({required_sensors:{...s,apply_to_web:i.detail.checked}})}></sw-toggle></div>
        ${a&&s.enabled?r`<div class="warn" role="status" data-presence-policy-problem>${a}</div>`:h}
        ${e?r`<div class="row" data-presence-row="glass"><span class="lbl">${d("השעיה זמנית")}<span class="muted">${o?`${d("מושעה עד {time}",{time:o})}${this.saved.break_glass.reason?` · ${this.saved.break_glass.reason}`:""}`:d("פותח את הכניסה לכולם ל־24 שעות, עם סיבה")}</span></span>
              <span class="glass">${o?r`<sw-button size="sm" data-presence-glass-end ?disabled=${this.busy} @click=${()=>void this.glass(0)}>${d("סיים השעיה")}</sw-button>`:r`<input type="text" data-presence-glass-reason placeholder=${d("סיבה")} maxlength="200" .value=${this.glassReason} @input=${i=>this.glassReason=i.target.value} /><sw-button size="sm" data-presence-glass ?disabled=${this.busy||this.glassReason.trim().length<3} @click=${()=>void this.glass(24)}>${d("השעה ל־24 שעות")}</sw-button>`}</span></div>`:h}
        ${e?this.meanwhile():h}
        ${e?r`<div class="foot">
              <sw-button variant="primary" size="sm" icon="check" data-presence-save ?disabled=${!this.form.ready||this.busy||!!ee(this.draft)} @click=${()=>void this.save()}>${d("שמור")}</sw-button>
              ${this.message?r`<span class="ok" role="status" data-presence-message>${this.message}</span>`:h}
              ${this.error?r`<span class="err" role="alert" data-presence-error>${this.error}</span>`:h}
            </div>`:h}
      </sw-card>
      ${this.renderDevices()}`}};w.styles=[O`
    :host {
      display: grid;
      gap: 12px;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    .row:last-of-type {
      border-block-end: 0;
    }
    /* R5-SECURITY: the setting's name 14/700 in the heading ink */
    .lbl {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--sw-text));
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-regular);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
      gap: 6px 16px;
      padding: 8px 0;
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 8px;
      min-height: 36px;
    }
    textarea {
      width: 100%;
      min-height: 120px;
      resize: vertical;
      font: inherit;
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: inherit;
      box-sizing: border-box;
    }
    ${He}
    /* POLISH4-WP8: the message inks are the -text tokens (the live-video dot and the bare state colours were below text contrast) */
    ${oe}
    ${I}
    .warn {
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-sm);
    }
    textarea:focus-visible,
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    @media (pointer: coarse) {
      .chk {
        min-block-size: 44px;
      }
    }
    .glass {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
    }
    .glass input {
      flex: 1 1 200px;
      min-width: 0;
    }
    /* CR-CMP2-TABLES-REST-2470 (owner N10): the registered devices are the shared table inside the card (no second card, never wider
       than the card: the shared sensors line is cut with an ellipsis, its full text the cell's title) */
    sw-table[data-presence-table] {
      --sw-table-min: 0;
      --sw-table-trunc: 220px;
    }
    /* CR-SEG-MODULE-LOOK-2470 (owner, 20.11): the presence pages draw sw-segmented's own default, the module look (their bordered
       pill track with the plain chosen key went) */
    sw-segmented {
      justify-self: start;
    }
    @media (max-width: 767px) {
      .row {
        flex-direction: column;
        align-items: stretch;
      }
      .row > :not(.lbl) {
        align-self: flex-end;
      }
      /* owner Q7: the policy card's save row stays in view on a phone while the long card scrolls under it (settings kit .foot.sticky look) */
      .foot {
        position: sticky;
        inset-block-end: var(--sw-s-2);
        z-index: 3;
        padding: 10px var(--sw-s-2);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-lg);
        background: var(--sw-surface-solid);
        box-shadow: var(--sw-shadow-3);
      }
    }
  `,K];$([p()],w.prototype,"saved",2);$([p()],w.prototype,"stale",2);$([p()],w.prototype,"canEdit",2);$([p()],w.prototype,"busy",2);$([p()],w.prototype,"message",2);$([p()],w.prototype,"error",2);$([p()],w.prototype,"devices",2);$([p()],w.prototype,"glassReason",2);$([p()],w.prototype,"page",2);w=$([L("system-presence")],w);
