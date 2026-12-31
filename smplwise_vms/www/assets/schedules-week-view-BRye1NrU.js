import{n as k,E as c,a as z,A as d,b3 as C,b as n,q as P,ap as G,o as M}from"./index-CW9WyD-c.js";import{L as K,M as Q,O as Z,P as J,Q as ee,R as se,T as te,U as ae,V as ie,W as V,X as ne,Y as re,Z as oe,_ as le,$ as L,a0 as H,a1 as ce,a2 as de,a3 as pe,m as he,a4 as ue,a5 as U,a6 as we,a7 as ve,a8 as me,f as fe,a as ge}from"./schedules-logic-CslOk8K6.js";import{t as h}from"./automation-QBLG-lYZ.js";import{l as q}from"./live-BFijSsEH.js";import"./sw-chip-choice-DsKeT8EN.js";import{t as l,s as be,C as xe,d as Y,e as y}from"./schedule-edit-logic-D_ZF12D6.js";import{$ as I,Y as $e,q as ye,D as X,a2 as ke}from"./schedules-DuBbsD1E.js";var ze=Object.defineProperty,_e=Object.getOwnPropertyDescriptor,v=(e,s,a,t)=>{for(var r=t>1?void 0:t?_e(s,a):s,o=e.length-1,i;o>=0;o--)(i=e[o])&&(r=(t?i(s,a,r):i(r))||r);return t&&r&&ze(s,a,r),r};const F={light:"var(--sw-obj-light)",switch:"var(--sw-live)",climate:"var(--sw-accent)",cover:"var(--sw-circuit-6)",fan:"var(--sw-purple)",alarm:"var(--sw-danger)",lock:"var(--sw-danger)",door:"var(--sw-danger)",script:"var(--sw-circuit-2)",scene:"var(--sw-circuit-4)",helper:"var(--sw-live)",humidifier:"var(--sw-accent)",vacuum:"var(--sw-circuit-5)",siren:"var(--sw-danger)",media:"var(--sw-circuit-3)",number:"var(--sw-circuit-1)",select:"var(--sw-circuit-1)",off:"var(--sw-offline)",other:"var(--sw-unknown)"};function Ae(e){return F[e]}let b=class extends z{constructor(){super(...arguments),this.slots=[],this.sun=null,this.target=null,this.now=!0,this.nowMinutes=null,this.compact=!1}minutesNow(){if(this.nowMinutes!==null)return this.nowMinutes;const e=new Date;return e.getHours()*60+e.getMinutes()}render(){const e=K(this.slots,this.sun,this.target??null),s=this.minutesNow();return n`
      <div class="track" role="img" aria-label=${e.map(a=>a.title).join("; ")||C("ללא משבצות")}>
        ${e.map(a=>n`<i class=${a.point?"seg point":"seg"} style=${`left:${a.from}%;width:${Math.max(a.to-a.from,0)}%;--c:${F[a.tone]}`} title=${a.title} data-slot=${a.index}></i>`)}
        ${this.now?n`<i class="now" style=${`left:${s/1440*100}%`} data-now></i>`:d}
      </div>
      <div class="axis" aria-hidden="true">${[0,6,12,18,24].map(a=>n`<span style=${`left:${a/24*100}%`}>${String(a).padStart(2,"0")}</span>`)}</div>
    `}};b.styles=k`
    :host {
      display: block;
      direction: ltr;
      min-inline-size: 0;
    }
    .track {
      position: relative;
      block-size: 14px;
      border-radius: var(--sw-r-2xs);
      background: var(--sw-surface-3);
      overflow: hidden;
    }
    :host([compact]) .track {
      block-size: 10px;
    }
    .seg {
      position: absolute;
      inset-block: 0;
      background: var(--c);
      border-inline-end: 1px solid var(--sw-surface);
      box-sizing: border-box;
      min-inline-size: 2px;
    }
    .seg.point {
      inset-block: 2px;
      inline-size: 4px;
      min-inline-size: 4px;
      border: 0;
      border-radius: 2px;
    }
    .now {
      position: absolute;
      inset-block: -1px;
      inline-size: 2px;
      margin-inline-start: -1px;
      background: var(--sw-danger);
      border-radius: 1px;
    }
    .axis {
      position: relative;
      block-size: 14px;
      margin-block-start: 3px;
      font-size: var(--sw-fs-2xs);
      line-height: 14px;
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
    }
    :host([compact]) .axis {
      display: none;
    }
    .axis span {
      position: absolute;
      transform: translateX(-50%);
    }
    .axis span:first-child {
      transform: none;
    }
    .axis span:last-child {
      transform: translateX(-100%);
    }
  `;v([c({attribute:!1})],b.prototype,"slots",2);v([c({attribute:!1})],b.prototype,"sun",2);v([c({attribute:!1})],b.prototype,"target",2);v([c({type:Boolean})],b.prototype,"now",2);v([c({type:Number})],b.prototype,"nowMinutes",2);v([c({type:Boolean,reflect:!0})],b.prototype,"compact",2);b=v([P("sw-schedule-bar")],b);let S=class extends z{constructor(){super(...arguments),this.days={tokens:["daily"],kind:"daily",days:[]},this.compact=!1}render(){const e=Q(this.days);return e?n`<span class="w" data-days-word>${e}</span>`:n`${Z(this.days).map(s=>n`<span class=${s.on?"d on":"d"} data-day=${s.id} aria-label=${s.on?C("{day} פעיל",{day:s.short}):C("{day} לא פעיל",{day:s.short})}>${s.short}</span>`)}`}};S.styles=k`
    :host {
      display: inline-flex;
      gap: 3px;
      align-items: center;
    }
    .d {
      display: inline-grid;
      place-items: center;
      inline-size: 22px;
      block-size: 22px;
      border-radius: 50%;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-3);
      background: transparent;
      border: 1px solid var(--sw-border);
      box-sizing: border-box;
    }
    :host([compact]) .d {
      inline-size: 19px;
      block-size: 19px;
      font-size: var(--sw-fs-2xs);
    }
    .d.on {
      background: var(--sw-accent);
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    .w {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-accent-text);
      background: var(--sw-accent-soft);
      padding: 2px 9px;
      border-radius: var(--sw-r-pill);
    }
  `;v([c({attribute:!1})],S.prototype,"days",2);v([c({type:Boolean,reflect:!0})],S.prototype,"compact",2);S=v([P("sw-day-chips")],S);let E=class extends z{constructor(){super(...arguments),this.conditions=null,this.compact=!1}render(){const e=this.conditions;if(!e||!e.items.length)return d;const s=e.summary??C("בתנאי");return n`<span class=${e.preset?"chip preset":"chip"} data-condition-chip=${e.preset??"custom"} title=${s}><sw-icon name=${e.preset?"calendar":"sensor"} size=${12}></sw-icon><span class="txt">${s}</span></span>`}};E.styles=k`
    :host {
      display: inline-flex;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    :host([hidden]) {
      display: none;
    }
    span.chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 2px 9px;
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      line-height: 16px;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      min-inline-size: 0;
    }
    span.chip.preset {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    span.txt {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    :host([compact]) span.chip {
      padding: 1px 7px;
    }
  `;v([c({attribute:!1})],E.prototype,"conditions",2);v([c({type:Boolean,reflect:!0})],E.prototype,"compact",2);E=v([P("schedule-condition-chip")],E);let j=class extends z{constructor(){super(...arguments),this.sensitive=!1,this.lowering=!1}render(){return n`${this.sensitive?n`<span class="m sens" data-marker="sensitive"><sw-icon name="shield" size=${12}></sw-icon>${C("רגיש")}</span>`:d}${this.lowering?n`<span class="m" data-marker="lowering"><sw-icon name="unlock" size=${12}></sw-icon>${C("פותח / מנטרל")}</span>`:d}`}};j.styles=k`
    :host {
      display: inline-flex;
      gap: 5px;
      flex-wrap: wrap;
    }
    span.m {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      line-height: 16px;
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    span.m.sens {
      background: var(--sw-stale-soft);
      color: var(--sw-warning-text);
    }
  `;v([c({type:Boolean})],j.prototype,"sensitive",2);v([c({type:Boolean})],j.prototype,"lowering",2);j=v([P("sw-schedule-markers")],j);var Oe=Object.defineProperty,_=(e,s,a,t)=>{for(var r=void 0,o=e.length-1,i;o>=0;o--)(i=e[o])&&(r=i(s,a,r)||r);return r&&Oe(s,a,r),r};class x extends z{constructor(){super(...arguments),this.open=!1,this.summary={entities:[],kinds:[],times:"",sensitive:!0,lowering:!0},this.needsCode=!1,this.busy=!1,this.error="",this.confirmLabel=h("שמירה"),this.ack=!1,this.code=""}static{this.styles=k`
    :host {
      display: contents;
    }
    .warn {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      padding: 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-md);
      line-height: 1.5;
    }
    .warn.soft {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .warn sw-icon {
      flex: none;
      margin-block-start: 2px;
    }
    label.ack {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      font-size: var(--sw-fs-md);
      cursor: pointer;
    }
    label.ack sw-toggle {
      flex: none;
    }
    .code {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .code label {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    .code input {
      min-block-size: 34px;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      font: inherit;
      direction: ltr;
      text-align: start;
      letter-spacing: 0.2em;
    }
    .code input:focus {
      outline: none;
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    .code small {
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
  `}willUpdate(s){s.has("open")&&this.open&&(this.ack=!1,this.code="")}close(){this.busy||this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}confirm(){!this.ack||this.busy||this.needsCode&&!this.code.trim()||this.dispatchEvent(new CustomEvent("confirm",{detail:{alarm_code:this.needsCode?this.code.trim():null},bubbles:!0,composed:!0}))}sentence(){const s=this.summary;if(s.text)return s.text;const a=s.entities.join(", "),t=Array.isArray(s.times)?s.times.join(", "):s.times??"",r=s.kinds??[];if(s.lowering!==!1){const o=r.length===1?r[0]==="מנטרל"?h("ינטרל"):r[0]==="פותח נעילה"?h("יפתח את נעילת"):h("יפתח"):h("יפתח / ינטרל");return h("התזמון {verb} {who}{when} גם כשאיש אינו נמצא במקום.",{verb:o,who:a,when:t?` ${h("ב־{times}",{times:t})}`:""})}return h("התזמון כולל פעולה רגישה (אזעקה, מנעול, דלת או שער){when} והוא יפעל גם כשאיש אינו נמצא במקום.",{when:t?` ${h("ב־{times}",{times:t})}`:""})}render(){const s=this.summary.lowering!==!1,a=s?h("אני מבין שהפעולה תתבצע אוטומטית, ומאשר."):h("אני מאשר את הפעולה הרגישה.");return n`<sw-dialog ?open=${this.open} heading=${s?h("תזמון שפותח או מנטרל"):h("תזמון של פעולה רגישה")} data-lowering-dialog @close=${this.close}>
      <div class="warn ${s?"":"soft"}" role="alert" data-lowering-warning><sw-icon name="warning" size="20"></sw-icon><div>${this.sentence()}</div></div>
      <label class="ack"><sw-toggle size="sm" labelHidden in-label label=${a} data-lowering-ack .checked=${this.ack} @change=${t=>this.ack=G(t)}></sw-toggle><span>${a}</span></label>
      ${this.needsCode?n`<div class="code"><label for="alarm-code">${h("קוד האזעקה")}</label><input id="alarm-code" type="password" inputmode="numeric" autocomplete="off" data-lowering-code .value=${this.code} @input=${t=>this.code=t.target.value} /><small>${h("הקוד נבדק פעם אחת ואינו נשמר בתזמון.")}</small></div>`:d}
      ${this.error?n`<div class="err" role="alert" data-lowering-error>${this.error}</div>`:d}
      <div slot="footer" style="display:contents">
        <sw-button data-lowering-cancel ?disabled=${this.busy} @click=${this.close}>${h("ביטול")}</sw-button>
        <sw-button variant="primary" data-lowering-ok ?disabled=${!this.ack||this.busy||this.needsCode&&!this.code.trim()} @click=${this.confirm}>${this.busy?h("שולח…"):this.confirmLabel}</sw-button>
      </div>
    </sw-dialog>`}}_([c({type:Boolean,reflect:!0})],x.prototype,"open");_([c({attribute:!1})],x.prototype,"summary");_([c({type:Boolean})],x.prototype,"needsCode");_([c({type:Boolean})],x.prototype,"busy");_([c()],x.prototype,"error");_([c()],x.prototype,"confirmLabel");_([M()],x.prototype,"ack");_([M()],x.prototype,"code");customElements.get("schedule-lowering-dialog")||customElements.define("schedule-lowering-dialog",x);var Ce=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,$=(e,s,a,t)=>{for(var r=t>1?void 0:t?Pe(s,a):s,o=e.length-1,i;o>=0;o--)(i=e[o])&&(r=(t?i(s,a,r):i(r))||r);return t&&r&&Ce(s,a,r),r};let f=class extends z{constructor(){super(...arguments),this.places={places:[],kinds:[]},this.value={places:[],kinds:[],excluded:[]},this.names=[],this.kindNames=[],this.now=null,this.members=!1,this.readOnly=!1,this.openRows=null,this.tree=[]}willUpdate(e){(e.has("places")||e.has("value"))&&(this.tree=J(this.places.places,this.value.kinds)),this.openRows===null&&this.tree.length&&(this.openRows=ee(this.tree,this.value.places))}focusBack(){this.renderRoot.querySelector("[data-members-back]")?.focus()}change(e){this.dispatchEvent(new CustomEvent("target-change",{detail:{value:{...this.value,...e}},bubbles:!0,composed:!0}))}toggleRow(e){const s=this.openRows??[];this.openRows=s.includes(e)?s.filter(a=>a!==e):[...s,e]}row(e,s){const a=se(e,s,this.value.places),t=!!this.openRows?.includes(e.key);return n`<li>
      <div class="row ${e.kind}" style=${`--depth:${s.length}`} data-place=${e.key}>
        <label class=${a==="covered"?"held":""}>
          <sw-checkbox in-label labelHidden label=${e.name} .checked=${q(a==="on"||a==="covered")} .indeterminate=${q(a==="some")} ?disabled=${a==="covered"}
            @change=${()=>this.change({places:te(this.value.places,e,a!=="on")})}></sw-checkbox>
          <span class="t">${e.name}</span>
        </label>
        <span class="cnt">${this.value.kinds.length?ae(e.count):d}</span>
        ${e.children.length?n`<button class="x" type="button" aria-expanded=${t} aria-label=${l("חדרים של {name}",{name:e.name})} @click=${()=>this.toggleRow(e.key)}><sw-icon name="chevron" size="16"></sw-icon></button>`:d}
      </div>
      ${t&&e.children.length?n`<ul>${e.children.map(r=>this.row(r,[...s,e]))}</ul>`:d}
    </li>`}apart(e,s){const a=this.names.find(t=>t.kind===e.kind&&t.id===e.id)?.name??e.id;return n`<div class="dev" data-missing=${s?d:e.id} data-emptied=${s?e.id:d}>
      ${s?n`<span>${a} <small>${ie(e,this.names)}</small></span>`:n`<span class="lost"><sw-icon name="warning" size="14"></sw-icon> ${l("{name}: המקום לא נמצא.",{name:a})}</span>`}
      <sw-button size="sm" description=${a} @click=${()=>this.change({places:this.value.places.filter(t=>t!==e)})}>${l("הסרה")}</sw-button></div>`}closed(e){const s=this.kindNames.find(a=>a.value===e)?.label??e;return n`<div class="dev" data-kind-closed=${e}><span class="lost"><sw-icon name="lock" size="14"></sw-icon> ${l("{name}: הסוג נסגר לתזמונים בהגדרות המערכת.",{name:s})}</span>
      <sw-button size="sm" description=${s} @click=${()=>this.change({kinds:this.value.kinds.filter(a=>a!==e)})}>${l("הסרה")}</sw-button></div>`}renderPlaces(){const{kinds:e}=this.places,s=V(this.value.kinds,e),a=ne(this.value.kinds,e);return n`<h4>${l("מה מפעילים")}</h4>
      <sw-chip-choice multi label=${l("סוגי התקנים")} data-kinds .options=${e.map(t=>({value:t.value,label:t.label,attrs:{"data-kind":t.value}}))} .values=${this.value.kinds}
        @change=${t=>this.change({kinds:t.detail.pressed?[...this.value.kinds,t.detail.value]:this.value.kinds.filter(r=>r!==t.detail.value)})}></sw-chip-choice>
      ${re(this.value.kinds,e).map(t=>this.closed(t))}
      <div class="note" data-joins-note><sw-icon name="info" size="14"></sw-icon><div>
        <p>${s?l("התקן חדש מהסוג הזה ({kinds}) שיתווסף למקום שנבחר יצטרף לתזמון לבד. התקן שיעבור לחדר אחר ייצא.",{kinds:s}):l("בוחרים לפחות סוג אחד.")}
          ${l("מנעולים, דלתות, אזעקה, צופרים והתקנים מוגנים לא מצטרפים אף פעם.")}</p>
        ${a?n`<p data-off-only>${a}</p>`:d}
      </div></div>
      <h4>${l("איפה")}</h4>
      ${oe(this.places.places,this.value.places,this.names).map(t=>this.apart(t,!1))}
      ${le(this.places.places,this.value.places,this.names).map(t=>this.apart(t,!0))}
      ${this.tree.length?n`<ul data-places>${this.tree.map(t=>this.row(t,[]))}</ul>`:n`<p class="none">${l("אין מקומות לבחירה.")}</p>`}`}isOut(e){return this.readOnly?e.excluded:this.value.excluded.includes(e.registry_id)}device(e,s=""){const a=this.isOut(e),t=e.joined_at?new Date(e.joined_at):null;return n`<div class="dev ${a?"out":""}" data-member=${e.entity_id}>
      <span><span class="nm">${e.name}</span> ${s?n`<small>${s}</small>`:d}
        ${t&&!Number.isNaN(t.getTime())?n`<small class="new">${l("הצטרף ב־{date}",{date:`${t.getDate()}.${t.getMonth()+1}`})}</small>`:d}</span>
      ${this.readOnly?a?n`<small>${l("הוחרג")}</small>`:d:n`<sw-button size="sm" data-leave-out description=${e.name}
            @click=${()=>this.change({excluded:a?this.value.excluded.filter(r=>r!==e.registry_id):[...this.value.excluded,e.registry_id]})}>${a?l("החזרה"):l("החרגה")}</sw-button>`}
    </div>`}renderMembers(){const e=this.now,s=e?L(e):[],a=(e?.members??[]).filter(i=>H(i)&&!i.joined_at),t=ce((e?.members??[]).filter(i=>!i.joined_at&&!H(i))),r=i=>i.filter(w=>!this.isOut(w)).length,o=(i,w,p,u="")=>n`<section data-group=${u||i}><h4 class="grp">${i}<span>${w}</span></h4>${p}</section>`;return n`${this.readOnly?d:n`<button class="back" type="button" data-members-back @click=${()=>this.dispatchEvent(new CustomEvent("members-close",{bubbles:!0,composed:!0}))}><sw-icon name="chevronBack" size="16"></sw-icon>${l("חזרה לבחירה")}</button>`}
      ${s.length?o(l("הצטרפו מאז השמירה"),r(s),s.map(i=>this.device(i,i.area_name??"")),"joined"):d}
      ${a.length?o(l("טלוויזיות, מגברים, רמקולים ונגנים"),r(a),n`<p class="loud" data-players-note><sw-icon name="warning" size="14"></sw-icon>${l("ייכבו בכיבוי, ולא נכללים בהדלקה. אפשר להחריג כל אחד.")}</p>${a.map(i=>this.device(i,i.area_name??""))}`,"players"):d}
      ${e?.left_out.length?o(l("לא נכללים"),e.left_out.length,e.left_out.map(i=>n`<div class="dev" data-left-out=${i.entity_id}><span><span class="nm">${i.name}</span> <small>${i.area_name??""}</small></span><small><sw-icon name="lock" size="12"></sw-icon> ${i.reason_label}</small></div>`),"left-out"):d}
      ${t.map(i=>o(i.name||l("ללא חדר"),r(i.members),i.members.map(w=>this.device(w))))}
      ${e&&!e.members.length&&!e.left_out.length?n`<p class="none">${l("אין כרגע מי שנכלל.")}</p>`:d}`}render(){return this.members?this.renderMembers():this.renderPlaces()}};f.styles=k`
    :host {
      display: block;
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    h4 {
      margin: 0 0 var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    .note {
      display: flex;
      gap: var(--sw-s-2);
      margin-block: var(--sw-s-2) var(--sw-s-4);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .note sw-icon {
      flex: none;
    }
    .note p {
      margin: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr auto var(--sw-touch-desktop);
      align-items: center;
      min-block-size: var(--sw-touch-desktop);
      border-block-end: 1px solid var(--sw-border);
      padding-inline-start: calc(var(--depth) * var(--sw-s-5));
    }
    /* the whole line is the target of the box */
    .row label {
      display: grid;
      grid-template-columns: var(--sw-s-5) 1fr;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      min-inline-size: 0;
      cursor: pointer;
    }
    .row label.held {
      cursor: default;
    }
    .t {
      overflow-wrap: anywhere;
    }
    .row.floor .t {
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
    }
    .row.sub_area .t {
      font-weight: var(--sw-fw-semibold);
    }
    .cnt {
      padding-inline-start: var(--sw-s-2);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .x {
      grid-column: 3;
      display: grid;
      place-items: center;
      inline-size: var(--sw-touch-desktop);
      block-size: var(--sw-touch-desktop);
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-text-3);
      cursor: pointer;
    }
    .x sw-icon {
      transition: transform var(--sw-t-hover) var(--sw-ease);
    }
    .x[aria-expanded='true'] sw-icon {
      transform: rotate(-90deg);
    }
    .back {
      display: flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-block-size: var(--sw-touch-desktop);
      padding: 0;
      border: 0;
      background: none;
      color: var(--sw-accent-text);
      font: inherit;
      cursor: pointer;
    }
    .dev {
      display: grid;
      grid-template-columns: 1fr auto;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop);
      border-block-end: 1px solid var(--sw-border);
    }
    .dev > span {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .dev small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .dev small.new {
      color: var(--sw-success-text);
    }
    .dev.out .nm {
      color: var(--sw-text-3);
      text-decoration: line-through;
    }
    .grp {
      display: flex;
      justify-content: space-between;
      margin: var(--sw-s-4) 0 var(--sw-s-1);
    }
    .grp span {
      color: var(--sw-text-3);
      font-weight: var(--sw-fw-regular);
    }
    .lost {
      color: var(--sw-warning-text);
    }
    .loud {
      display: flex;
      gap: var(--sw-s-1);
      margin: 0 0 var(--sw-s-1);
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .none {
      color: var(--sw-text-3);
    }
    @media (prefers-reduced-motion: reduce) {
      .x sw-icon {
        transition: none;
      }
    }
  `;$([c({attribute:!1})],f.prototype,"places",2);$([c({attribute:!1})],f.prototype,"value",2);$([c({attribute:!1})],f.prototype,"names",2);$([c({attribute:!1})],f.prototype,"kindNames",2);$([c({attribute:!1})],f.prototype,"now",2);$([c({type:Boolean})],f.prototype,"members",2);$([c({type:Boolean,attribute:"readonly"})],f.prototype,"readOnly",2);$([M()],f.prototype,"openRows",2);f=$([P("schedule-target-panel")],f);var Se=Object.defineProperty,Ee=Object.getOwnPropertyDescriptor,g=(e,s,a,t)=>{for(var r=t>1?void 0:t?Ee(s,a):s,o=e.length-1,i;o>=0;o--)(i=e[o])&&(r=(t?i(s,a,r):i(r))||r);return t&&r&&Se(s,a,r),r};let m=class extends z{constructor(){super(...arguments),this.places=[],this.kinds=[],this.now=null,this.failed=!1,this.refusal="",this.by="",this.takes=null,this.readOnly=!1,this.shown=!1}fire(e,s){this.dispatchEvent(new CustomEvent(e,{detail:s,bubbles:!0,composed:!0}))}counts(e){const s=V(this.kinds.map(r=>r.value),this.kinds),t=de(e)||`${pe(he(e).length)}.`;return n`<p data-target-now>${t} ${ue(e.left_out)}
        ${e.state==="ready"&&s?l("התקן חדש מהסוג הזה ({kinds}) יצטרף לבד.",{kinds:s}):d}</p>
      ${U(e)?n`<p class="gone" data-target-players><sw-icon name="warning" size="14"></sw-icon> ${U(e)}</p>`:d}
      ${L(e).length?n`<p class="new" data-target-joined>${we(L(e).length)}</p>`:d}`}stateOf(e){return this.now?.places.find(s=>s.kind===e.kind&&s.id===e.id)?.state??e.state??"ready"}people(){return this.takes?n`<p class="gone" role="status" data-target-takes>${ve(this.takes).map(e=>n`<span>${e} </span>`)}</p>`:this.by?n`<p data-target-by>${this.by}</p>`:d}checked(){return this.places.length?this.now?this.counts(this.now):this.refusal?n`<p class="gone" role="alert" data-target-failed>${this.refusal}</p>`:this.failed?n`<p data-target-failed>${l("לא הצלחנו לבדוק מי נכלל עכשיו.")}</p>`:n`<p aria-busy="true">${l("בודקים מי נכלל…")}</p>`:n`<p data-target-none>${l("עוד לא נבחר מקום")}</p>`}render(){const e=this.places.filter(t=>this.stateOf(t)==="gone"),s=this.places.filter(t=>!e.includes(t)),a=!!this.now&&(this.now.members.length>0||this.now.left_out.length>0);return n`${s.length?n`<div class="place" data-target-line><sw-icon name="layers" size="16"></sw-icon>${me(s,this.kinds)}</div>`:d}
      ${!s.length&&e.length?d:this.checked()}
      ${this.people()}
      ${e.map(t=>n`<div class="place gone" data-target-gone=${t.id}><sw-icon name="warning" size="16"></sw-icon>${t.name}</div>
        <p>${t.kind==="floor"?l("הקומה נמחקה, ולכן התזמון לא מפעיל בה דבר."):t.kind==="sub_area"?l("המקום נמחק, ולכן התזמון לא מפעיל בו דבר."):l("החדר נמחק, ולכן התזמון לא מפעיל בו דבר.")}
          ${s.length?l("שאר המקומות ממשיכים כרגיל."):d}</p>`)}
      <div class="btns">
        ${this.readOnly?d:n`<sw-button size="sm" icon="edit" data-open-picker @click=${()=>this.fire("edit")}>${l("שינוי")}</sw-button>`}
        ${this.failed&&!this.now&&!this.refusal?n`<sw-button size="sm" icon="refresh" data-target-retry @click=${()=>this.fire("retry")}>${l("ניסיון נוסף")}</sw-button>`:d}
        ${a?n`<sw-button size="sm" icon="list" data-open-members @click=${()=>this.readOnly?this.shown=!this.shown:this.fire("members")}>${this.shown?l("הסתרת הרשימה"):l("מי נכלל")}</sw-button>`:d}
        ${this.readOnly?d:e.map(t=>n`<sw-button size="sm" icon="trash" data-remove-place=${t.id} @click=${()=>this.fire("remove-place",{place:t})}>${l("הסרת {name}",{name:t.name})}</sw-button>`)}
      </div>
      ${this.readOnly&&this.shown&&a?n`<schedule-target-panel members readonly .now=${this.now}></schedule-target-panel>`:d}`}};m.styles=k`
    :host {
      display: block;
      color: var(--sw-text);
      font-size: var(--sw-fs-sm);
    }
    .place {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-weight: var(--sw-fw-semibold);
      overflow-wrap: anywhere;
    }
    .place sw-icon {
      flex: none;
    }
    p {
      margin: var(--sw-s-1) 0 var(--sw-s-2);
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .new {
      color: var(--sw-success-text);
    }
    .gone {
      color: var(--sw-warning-text);
    }
    .btns {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
  `;g([c({attribute:!1})],m.prototype,"places",2);g([c({attribute:!1})],m.prototype,"kinds",2);g([c({attribute:!1})],m.prototype,"now",2);g([c({type:Boolean})],m.prototype,"failed",2);g([c()],m.prototype,"refusal",2);g([c()],m.prototype,"by",2);g([c({attribute:!1})],m.prototype,"takes",2);g([c({type:Boolean,attribute:"readonly"})],m.prototype,"readOnly",2);g([M()],m.prototype,"shown",2);m=g([P("schedule-target-section")],m);var je=Object.defineProperty,B=(e,s,a,t)=>{for(var r=void 0,o=e.length-1,i;o>=0;o--)(i=e[o])&&(r=i(s,a,r)||r);return r&&je(s,a,r),r};class R extends z{constructor(){super(...arguments),this.schedules=[],this.sun=null,this.snap=15,this.width=0,this.ro=null}static{this.styles=k`
    :host {
      display: block;
      direction: ltr;
      font-size: var(--sw-fs-xs);
      /* POLISH-CONTROL-297: the category colours follow the product's status tokens (a skin, a palette and the dark scheme change them);
         the two that have no status meaning keep a hue of their own */
      --sc-on: var(--sw-success);
      --sc-off: var(--sw-unknown);
      --sc-level: var(--sw-warning);
      --sc-climate: var(--sw-accent);
      --sc-cover: #0d9488;
      --sc-secure: var(--sw-purple);
      --sc-custom: var(--sw-text-2);
      --sc-empty: var(--sw-text-3);
      --label-w: 64px;
      /* the night, the grid lines and the sun lines are tints of the text colour, so they are seen on a dark board too */
      --sc-night: color-mix(in srgb, var(--sw-text) 5%, transparent);
      --sc-gridline: color-mix(in srgb, var(--sw-text) 9%, transparent);
    }
    .head {
      position: relative;
      block-size: 24px;
      margin-inline-end: var(--label-w);
    }
    .hour {
      position: absolute;
      inset-block-end: 2px;
      transform: translateX(-50%);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
    }
    .hour:first-child {
      transform: none;
    }
    .rows {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr var(--label-w);
    }
    /* round 2: the day name one step larger and bold; the track is a tone step without a frame (taste-skill: no outlined boxes) */
    .lbl {
      direction: rtl;
      padding-inline-start: 10px;
      display: flex;
      align-items: center;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      color: var(--sw-text);
    }
    .row.today .lbl {
      color: var(--sw-accent-text);
    }
    .track {
      position: relative;
      background: color-mix(in srgb, var(--sw-text) 4%, transparent);
      border-radius: var(--sw-r-md);
      overflow: hidden;
      min-block-size: 40px;
    }
    .row.today .track {
      background: color-mix(in srgb, var(--sw-accent) 6%, transparent);
    }
    .night {
      position: absolute;
      inset-block: 0;
      background: var(--sc-night);
    }
    .gl {
      position: absolute;
      inset-block: 0;
      inline-size: 1px;
      background: var(--sc-gridline);
    }
    .sunl {
      position: absolute;
      inset-block: 0;
      border-inline-start: 1px dashed color-mix(in srgb, var(--sw-warning) 70%, transparent);
    }
    .nowl {
      position: absolute;
      inset-block: 0;
      border-inline-start: 2px solid var(--sw-danger);
      z-index: 2;
    }
    /* the "now" line carries a small head, so it is told from a schedule's edge */
    .nowl::before {
      content: '';
      position: absolute;
      inset-block-start: -1px;
      inset-inline-start: -4px;
      inline-size: 6px;
      block-size: 6px;
      border-radius: 50%;
      background: var(--sw-danger);
    }
    /* POLISH-CONTROL-297: the pill is one step taller and its text one step larger (it was the 10 px tier); it answers the press and the
       keyboard, hover is for fine pointers only (transform and shadow, token durations - zero under reduced motion) */
    .pill {
      --c: var(--sc-custom);
      position: absolute;
      block-size: 22px;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 0 8px;
      border-radius: var(--sw-r-pill);
      border: 1px solid color-mix(in srgb, var(--c) 45%, transparent);
      background: color-mix(in srgb, var(--c) 11%, var(--sw-surface));
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      line-height: 1;
      cursor: pointer;
      white-space: nowrap;
      direction: rtl;
      z-index: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    .pill:active {
      transform: scale(0.97);
    }
    .pill:focus-visible {
      z-index: 3;
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    @media (hover: hover) and (pointer: fine) {
      .pill:hover {
        z-index: 3;
        box-shadow: var(--sw-shadow-2);
      }
    }
    .pill.cond {
      border-style: dashed;
    }
    /* round 2 (impeccable detector: the 3 px side stripe was a slop tell): the category is a filled dot before the time */
    .pill::before {
      content: '';
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--c);
      flex: none;
    }
    .pill b {
      font-variant-numeric: tabular-nums;
      direction: ltr;
      font-weight: var(--sw-fw-bold);
    }
    .pill.c-on {
      --c: var(--sc-on);
    }
    .pill.c-off {
      --c: var(--sc-off);
    }
    .pill.c-level {
      --c: var(--sc-level);
    }
    .pill.c-climate {
      --c: var(--sc-climate);
    }
    .pill.c-cover {
      --c: var(--sc-cover);
    }
    .pill.c-secure {
      --c: var(--sc-secure);
    }
    .empty {
      padding: 28px 16px;
      text-align: center;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-base);
      direction: rtl;
    }
  `}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(()=>{const s=this.renderRoot.querySelector(".track");s&&Math.abs(s.clientWidth-this.width)>2&&(this.width=s.clientWidth)})}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect(),this.ro=null}firstUpdated(){this.ro?.observe(this);const s=this.renderRoot.querySelector(".track");s&&(this.width=s.clientWidth)}pillsOf(s){const a=this.sun??I,t=[];for(const i of this.schedules){if(!i.enabled)continue;const w=i.days.days;if(!w||!w.includes(s))continue;const p=u=>i.entities.find(O=>O.entity_id===u)?.class??null;i.slots.forEach((u,O)=>{const N=$e(u.start,a),A=i.target?i.target.slots[O]??"off":be({start:u.start.raw,stop:u.stop?.raw??null,actions:u.actions.map(D=>({service:D.service,entity_id:D.entity_id,data:D.data}))},p),T=i.target||fe(i)?ge(u,i):[],W=T.length?`${T[0].label} · ${T[0].devices[0]}`:u.actions[0]?ye(u.actions[0]):"";t.push({id:i.id,key:`${i.id}:${O}`,at:N,text:i.display_name,title:`${Y(N)} · ${i.display_name}${W?` · ${W}`:""} (${xe[A]})${i.conditions.items.length?` · ${h("בתנאי")}`:""}`,cat:A,cond:i.conditions.items.length>0})})}t.sort((i,w)=>i.at-w.at);const r=Math.max(this.width,300),o=[];return t.map(i=>{const w=Math.min(250,74+i.text.length*6.6),p=Math.max(0,Math.min(i.at/1440*r,r-w-2));let u=o.findIndex(O=>O+4<=p);return u<0&&(u=o.length,o.push(0)),o[u]=p+w,{...i,lane:u,w,x:p}})}openSchedule(s){this.dispatchEvent(new CustomEvent("open-schedule",{detail:{id:s},bubbles:!0,composed:!0}))}render(){const s=this.sun??I,a=new Date,t=a.getHours()*60+a.getMinutes(),r=X[a.getDay()];return n`<div data-week-view>
      <div class="head" aria-hidden="true">${Array.from({length:9},(o,i)=>i*3).map(o=>n`<span class="hour" style="left:${y(o*60)}%">${String(o).padStart(2,"0")}</span>`)}</div>
      <div class="rows">
        ${X.map(o=>{const i=this.pillsOf(o),w=i.reduce((p,u)=>Math.max(p,u.lane+1),0);return n`<div class="row ${o===r?"today":""}" data-week-day=${o}>
            <div class="track" style="min-block-size:${Math.max(40,8+w*26)}px">
              <div class="night" style="left:0;width:${y(s.sunrise)}%"></div>
              <div class="night" style="left:${y(s.sunset)}%;width:${100-y(s.sunset)}%"></div>
              ${[3,6,9,12,15,18,21].map(p=>n`<div class="gl" style="left:${y(p*60)}%"></div>`)}
              <div class="sunl" style="left:${y(s.sunrise)}%"></div>
              <div class="sunl" style="left:${y(s.sunset)}%"></div>
              ${o===r?n`<div class="nowl" style="left:${y(t)}%"></div>`:d}
              ${i.map(p=>n`<button type="button" class="pill c-${p.cat} ${p.cond?"cond":""}" style="left:${p.x}px;top:${4+p.lane*26}px;max-inline-size:${p.w}px" title=${p.title} data-week-pill=${p.id} @click=${()=>this.openSchedule(p.id)}><b>${Y(p.at)}</b><span>${p.text}</span></button>`)}
            </div>
            <div class="lbl">${ke[o]}</div>
          </div>`})}
      </div>
      ${this.schedules.some(o=>o.enabled)?d:n`<div class="empty">${h("אין תזמונים פעילים להצגה.")}</div>`}
    </div>`}}B([c({attribute:!1})],R.prototype,"schedules");B([c({attribute:!1})],R.prototype,"sun");B([c({type:Number})],R.prototype,"snap");B([M()],R.prototype,"width");customElements.get("schedules-week-view")||customElements.define("schedules-week-view",R);export{Ae as t};
