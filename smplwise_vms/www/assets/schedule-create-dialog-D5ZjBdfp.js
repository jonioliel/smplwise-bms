import{a as P,b9 as I,ba as F,n as U,aj as E,j8 as M,c as Q,A as w,b as o,j9 as j,E as L,o as d}from"./index-BnthiMMC.js";import{e as h,D as C,p as $,P as S,g as K,f as N,h as Y}from"./schedules-tOzLyId7.js";import{i as z,s as B}from"./schedule-unknown-XQdLVwD4.js";import{m as H,a as W,b as J}from"./schedule-edit-logic-l2yY2ig5.js";import{t}from"./automation-D-e9BKIb.js";const m=["sun","mon","tue","wed","thu"],p=(s,e,i)=>({start:s,stop:e,actions:[],...i?{intent:i}:{}});function f(s){return`${s.getFullYear()}-${String(s.getMonth()+1).padStart(2,"0")}-${String(s.getDate()).padStart(2,"0")}`}function k(s,e){return new Date(s.getFullYear(),s.getMonth(),s.getDate()+e)}const O=[{id:"weekly",name:t("שגרה שבועית"),description:t("הדלקה בבוקר וכיבוי בערב, ראשון עד חמישי"),icon:"calendar",build:s=>({...h(s.defaultRepeat),name:t("שגרה שבועית"),weekdays:m,slots:[p("07:30:00","19:00:00",{kind:"on"}),p("19:00:00","00:00:00",{kind:"off"})]})},{id:"sunset",name:t("תאורה בשקיעה"),description:t("נדלקת בשקיעה ונכבית בזריחה, כל יום"),icon:"light",build:s=>({...h(s.defaultRepeat),name:t("תאורה בשקיעה"),slots:[p("sunrise+00:00:00","sunset+00:00:00",{kind:"off"}),p("sunset+00:00:00","00:00:00",{kind:"on"})]})},{id:"season",name:t("תריסים לפי עונה"),description:t("סגירה חלקית ביום, פתיחה בערב. עם תקופת תוקף"),icon:"coverOpen",build:s=>({...h(s.defaultRepeat),name:t("תריסים לפי עונה"),weekdays:m,start_date:f(s.now),end_date:f(k(s.now,120)),slots:[p("10:00:00","18:30:00",{kind:"cover_pos",pos:30}),p("18:30:00","00:00:00",{kind:"cover_pos",pos:100})]})},{id:"ac",name:t("מזגן בשעות משרד"),description:t("קירור 23° בבוקר, כיבוי בסוף היום"),icon:"activity",build:s=>({...h(s.defaultRepeat),name:t("מזגן בשעות משרד"),weekdays:m,slots:[p("07:00:00","18:00:00",{kind:"climate",mode:"cool",temp:23}),p("18:00:00","00:00:00",{kind:"off"})]})},{id:"once",name:t("פעם אחת – מחר"),description:t("הפעלה חד־פעמית מחר בבוקר; נמחק בסיום"),icon:"clock",build:s=>{const e=k(s.now,1);return{...h("single"),name:t("פעם אחת – מחר"),weekdays:[C[e.getDay()]],start_date:f(e),end_date:f(e),slots:[p("08:00:00","09:00:00",{kind:"on"}),p("09:00:00",null,{kind:"off"})]}}},{id:"shabbat_climate",name:t("שבת: קירור / חימום"),description:t("מזגן בשבת ובחג בלבד: קירור בלילה, כיבוי ביום"),icon:"activity",needsSensor:!0,build:s=>({...h(s.defaultRepeat),name:t("שבת – מזגן"),conditions:s.sensor?$("only_holy_days",s.sensor):h().conditions,slots:[p("00:00:00","07:00:00",{kind:"climate",mode:"cool",temp:25}),p("07:00:00","21:00:00",{kind:"off"}),p("21:00:00","00:00:00",{kind:"climate",mode:"cool",temp:25})]})},{id:"motzash",name:t("מוצאי שבת"),description:t("כיבוי או הדלקה בצאת השבת (שקיעה + 40 דקות), רק כשהחג הסתיים"),icon:"history",needsSensor:!0,build:s=>{const e=H(s.sensor??"",40);return{...h(s.defaultRepeat),name:t("מוצאי שבת"),weekdays:e.weekdays,conditions:s.sensor?e.conditions:h().conditions,slots:[p(e.start,null,{kind:"off"})]}}},{id:"blank",name:t("ריק"),description:t("להתחיל מדף חלק"),icon:"plus",build:s=>({...h(s.defaultRepeat),name:"",weekdays:m,slots:[]})}];function le(s){return O.find(e=>e.id===s)??null}function ce(s,e,i){return!e||!i||s.conditions.items.length?s:{...s,conditions:$(e,i)}}const G=[{id:null,label:t("ללא תנאי")},{id:"only_holy_days",label:S.only_holy_days},{id:"not_holy_days",label:S.not_holy_days}],V=[{id:"sunset",label:t("שקיעה"),raw:"sunset+00:00:00",sun:!0},{id:"sunrise",label:t("זריחה"),raw:"sunrise+00:00:00",sun:!0},{id:"0700",label:"07:00",raw:"07:00:00",sun:!1},{id:"1800",label:"18:00",raw:"18:00:00",sun:!1},{id:"2200",label:"22:00",raw:"22:00:00",sun:!1}],X=[{id:"daily",label:t("כל יום"),days:["daily"]},{id:"work",label:t("א׳–ה׳"),days:m},{id:"weekend",label:t("סוף שבוע"),days:["fri","sat"]},{id:"once",label:t("פעם אחת – מחר"),days:"tomorrow",once:!0}];function y(s){if(!s)return[];switch(s.domain){case"light":return[{id:"on",label:t("הדלקה"),intent:{kind:"on"}},{id:"off",label:t("כיבוי"),intent:{kind:"off"}},{id:"level50",label:t("בהירות 50%"),intent:{kind:"level",pct:50}}];case"switch":return[{id:"on",label:t("הדלקה"),intent:{kind:"on"}},{id:"off",label:t("כיבוי"),intent:{kind:"off"}}];case"fan":return[{id:"on",label:t("הפעלה"),intent:{kind:"on"}},{id:"off",label:t("כיבוי"),intent:{kind:"off"}}];case"cover":return[{id:"open",label:t("פתיחה"),intent:{kind:"open"}},{id:"close",label:t("סגירה"),intent:{kind:"close"}},{id:"pos30",label:t("הנמכה ל־30%"),intent:{kind:"cover_pos",pos:30}}];case"climate":return[{id:"cool23",label:t("קירור 23°"),intent:{kind:"climate",mode:"cool",temp:23}},{id:"heat22",label:t("חימום 22°"),intent:{kind:"climate",mode:"heat",temp:22}},{id:"off",label:t("כיבוי"),intent:{kind:"off"}}];default:return[]}}const R=s=>s.entities.length>0&&!!s.action&&!!s.time&&!!s.days;function Z(s){return s.entities.length?`${s.entities.length>3?t("{names} ועוד {n}",{names:s.entities.slice(0,3).map(i=>i.name).join(", "),n:s.entities.length-3}):s.entities.map(i=>i.name).join(` ${t("ו")}`)}: ${s.action?.label??"…"} · ${s.time?.label??"…"} · ${s.days?.label??"…"}`:t("בחרו התקנים כדי להתחיל.")}function D(s,e,i,c=null,n=null){if(!R(s))return null;const a=s.action,u=s.time,b=s.days,v=k(i,1),q=b.days==="tomorrow"?[C[v.getDay()]]:b.days,x=s.entities.map(g=>W(a.intent,g)).filter(g=>!!g);if(!x.length)return null;const A=`${s.entities.length===1?s.entities[0].name:t("{names} ועוד {n}",{names:s.entities[0].name,n:s.entities.length-1})}: ${a.label} · ${u.label}`.slice(0,80),_=h(b.once?"single":e);return{..._,name:A,weekdays:q,start_date:b.once?f(v):null,end_date:b.once?f(v):null,conditions:c&&n?$(c,n):_.conditions,slots:[{start:u.raw,stop:null,actions:x}]}}var ee=Object.defineProperty,l=(s,e,i,c)=>{for(var n=void 0,a=s.length-1,u;a>=0;a--)(u=s[a])&&(n=u(e,i,n)||n);return n&&ee(e,i,n),n};const te="sw.schedules.newdraft",T="-",se={calendar:"calendar",clock:"clock",light:"light",coverOpen:"coverOpen",activity:"activity",plus:"plus",history:"history"};class r extends P{constructor(){super(...arguments),this.open=!1,this.tab="tpl",this.tpl=null,this.preset=null,this.status=null,this.entities=[],this.loading=!1,this.loadError="",this.area="",this.picked=[],this.action=null,this.time=null,this.days=null,this.busy=!1,this.error="",this.note="",this.wasOpen=!1}static{this.styles=U`
    :host {
      display: contents;
    }
    /* AUDIT30-I3 (#11, owner Q9 option a): the dialog is the product's one <sw-dialog> (its scrim, its centred box, its spring, its focus
       trap, Escape and the return of focus), wide. Opaque in every skin: the glass skins' translucent --sw-surface and their blur stop
       at this box (the audit measured the old box as rgba(255,255,255,.64) under a 40 px blur in the glass look). */
    sw-dialog {
      --sw-surface: var(--sw-surface-solid);
      --sw-glass-blur: none;
    }
    .tabs {
      display: flex;
      margin: 0;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-md);
      padding: 3px;
    }
    .tabs button {
      flex: 1;
      border: 0;
      background: none;
      font: inherit;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      min-block-size: 36px;
      padding: 0 10px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-2);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .tabs button:active {
      transform: scale(var(--sw-press-scale));
    }
    .tabs button[aria-selected='true'] {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text));
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
      font-weight: var(--sw-fw-bold);
    }
    /* the tabs, the body and the footer live in sw-dialog's slots; its body scrolls, its footer stays (the actions are always on screen) */
    .cbody {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-block-start: 4px;
    }
    .tpls {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
      gap: 10px;
    }
    .tpl {
      text-align: start;
      border: 1px solid var(--sw-border);
      background: var(--sw-surface);
      border-radius: var(--sw-r-lg);
      padding: 12px 14px;
      font: inherit;
      color: var(--sw-text);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 6px;
      transition: transform var(--sw-t-press) var(--sw-ease), border-color var(--sw-t-hover) var(--sw-ease-color), background var(--sw-t-hover) var(--sw-ease-color), box-shadow var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    @media (hover: hover) and (pointer: fine) {
      .tpl:not(:disabled):hover {
        border-color: var(--sw-border-strong);
        box-shadow: var(--sw-shadow-1);
      }
      .chip:not(:disabled):hover {
        background: var(--sw-hover-wash);
      }
    }
    .tpl:not(:disabled):active,
    .chip:not(:disabled):active {
      transform: scale(var(--sw-press-scale));
    }
    .tpl[aria-pressed='true'] {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      box-shadow: inset 0 0 0 1px var(--sw-accent);
    }
    .tpl:disabled {
      cursor: not-allowed;
      background: var(--sw-surface-2);
    }
    .tpl:disabled .top,
    .tpl:disabled > span:not(.why) {
      opacity: 0.6;
    }
    .tpl .top {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .tile {
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      flex: none;
    }
    .tpl b {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .tpl span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
    .tpl .why {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--sw-warning-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
    }
    .sec {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sec > label,
    .sec > .lbl {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-block-size: 36px;
      padding: 0 14px;
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      border-radius: var(--sw-r-pill);
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), border-color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    /* AUDIT30-I2 (#4, owner Q3 option a): the chosen chip is the Blue Wash pair (was solid accent) */
    .chip[aria-pressed='true'] {
      ${I}
    }
    /* DOMUS-DEFAULT-2439: the check mark of the selected chip (hidden by the other looks of ui.chip_selected) */
    .chip[aria-pressed='true']::before {
      ${F}
    }
    .chip:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .tabs button:focus-visible,
    .tpl:focus-visible,
    .chip:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset, 2px);
    }
    .banner {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-medium);
    }
    .banner sw-icon {
      flex: none;
    }
    .banner.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .banner.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .banner.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .hint {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .loading {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .loading i {
      display: block;
      block-size: 36px;
      border-radius: var(--sw-r-md);
      background: var(--sw-skeleton, var(--sw-surface-3));
    }
    .loading i:nth-child(2) {
      inline-size: 70%;
    }
    .foot {
      flex: 1;
      display: flex;
      justify-content: flex-start;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .foot .full {
      flex: 1 1 100%;
    }
    .foot .sp {
      flex: 1;
    }
    @media (pointer: coarse) {
      .chip,
      .tabs button {
        min-block-size: 44px;
      }
    }
    @media (max-width: 640px) {
      .tpls {
        grid-template-columns: 1fr;
      }
      .foot sw-button {
        flex: 1;
      }
      .foot .sp {
        display: none;
      }
    }
  `}willUpdate(e){e.has("open")&&this.open&&!this.wasOpen&&this.reset(),e.has("open")&&(this.wasOpen=this.open)}updated(e){e.has("open")&&this.open&&requestAnimationFrame(()=>this.renderRoot.querySelector('.tabs [aria-selected="true"]')?.focus({preventScroll:!0}))}onTabKey(e){const i=["tpl","quick"],c=i.indexOf(this.tab);let n=c;if(e.key==="ArrowLeft")n=Math.min(i.length-1,c+1);else if(e.key==="ArrowRight")n=Math.max(0,c-1);else if(e.key==="Home")n=0;else if(e.key==="End")n=i.length-1;else return;e.preventDefault(),this.tab=i[n],this.updateComplete.then(()=>this.renderRoot.querySelector(`[data-create-tab="${i[n]}"]`)?.focus())}async reset(){this.tab="tpl",this.tpl=null,this.preset=null,this.area="",this.picked=[],this.action=null,this.time=null,this.days=null,this.error="",this.note="",this.loadError="",this.loading=!0;try{this.status=await K()}catch{this.status=null}try{this.entities=(await N()).entities}catch(e){this.entities=[],this.loadError=e instanceof Error?e.message:""}this.loading=!1}get sensor(){return this.status?.settings.shabbat_sensor?.entity_id??null}get meta(){return J(this.entities)}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}useTemplate(){if(!this.tpl)return;const e={template:this.tpl};this.preset&&this.sensor&&(e.preset=this.preset),this.close(),E("/devices/schedules/new/edit",e)}get quickEntities(){return this.entities.filter(e=>e.selectable&&!e.sensitive&&y(this.meta.get(e.entity_id)).length>0)}get areas(){const e=this.quickEntities;return[...M(e),...e.some(i=>!i.area_id)?[[T,t("ללא אזור")]]:[]]}get chosen(){const e=this.meta;return this.picked.map(i=>e.get(i)).filter(i=>!!i)}togglePicked(e){this.picked=this.picked.includes(e)?this.picked.filter(n=>n!==e):[...this.picked,e];const i=this.chosen[0],c=y(i);(!i||!c.some(n=>n.id===this.action?.id))&&(this.action=null)}choice(){return{entities:this.chosen,action:this.action,time:this.time,days:this.days}}async quickCreate(){const e=D(this.choice(),this.status?.settings.default_repeat??"repeat",new Date,this.preset,this.sensor);if(e){this.busy=!0,this.error=this.note="";try{const i=await Y(e,{enabled:!0});z(i)?this.unsure():(this.dispatchEvent(new CustomEvent("created",{detail:{id:i.schedule.id},bubbles:!0,composed:!0})),this.close())}catch(i){z(i)?this.unsure():this.error=i instanceof Q?i.message:t("היצירה נכשלה. אפשר לנסות שוב.")}this.busy=!1}}unsure(){this.note=B(),this.dispatchEvent(new CustomEvent("unsure",{bubbles:!0,composed:!0}))}quickEdit(){const e=D(this.choice(),this.status?.settings.default_repeat??"repeat",new Date,this.preset,this.sensor);if(e){try{sessionStorage.setItem(te,JSON.stringify(e))}catch{}this.close(),E("/devices/schedules/new/edit",{draft:"1"})}}renderPresets(){return this.sensor?o`<div class="sec"><span class="lbl" id="preset-lbl">${t("תנאי")}</span><div class="chips" role="group" aria-labelledby="preset-lbl">
      ${G.map(e=>o`<button type="button" class="chip" data-create-preset=${e.id??"none"} aria-pressed=${this.preset===e.id} @click=${()=>this.preset=e.id}>${e.label}</button>`)}
    </div></div>`:this.status?.can.configure?o`<div class="hint" data-preset-hint>${t("בחרו חיישן שבת וחג בהגדרות ‹ תזמונים כדי לקבל תנאים מוכנים.")}</div>`:w}renderTemplates(){return o`<div class="tpls" role="group" aria-label=${t("תבניות")}>
        ${O.map(e=>{const i=!!e.needsSensor&&!this.sensor;return o`<button type="button" class="tpl" data-template=${e.id} aria-pressed=${this.tpl===e.id} ?disabled=${i} title=${i?t("דורש חיישן שבת וחג בהגדרות"):""} @click=${()=>this.tpl=e.id}>
            <span class="top"><span class="tile"><sw-icon name=${se[e.icon]} size="16"></sw-icon></span><b>${e.name}</b></span>
            <span>${e.description}</span>
            ${i?o`<span class="why" data-template-blocked><sw-icon name="lock" size="12"></sw-icon>${t("דורש חיישן שבת וחג בהגדרות")}</span>`:w}
          </button>`})}
      </div>
      ${this.renderPresets()}`}renderTemplatesFooter(){return o`<div class="foot" slot="footer">
      <sw-button variant="primary" data-create-continue ?disabled=${!this.tpl} @click=${()=>this.useTemplate()}>${t("המשך לעורך")}</sw-button>
      <span class="sp"></span>
      <sw-button variant="ghost" @click=${()=>this.close()}>${t("ביטול")}</sw-button>
    </div>`}renderQuick(){const e=this.areas,i=this.quickEntities.filter(a=>(a.area_id||T)===this.area),c=this.chosen[0],n=y(c);return o`<div class="sec"><span class="lbl" id="q-where">1 · ${t("איפה?")}</span>
        <div class="chips" role="group" aria-labelledby="q-where">${e.map(([a,u])=>o`<button type="button" class="chip" data-quick-area=${u} aria-pressed=${this.area===a} @click=${()=>this.area=a}>${u}</button>`)}</div>
        ${this.area?o`<div class="chips" role="group" aria-label=${`${t("התקנים")} · ${e.find(([a])=>a===this.area)?.[1]??""}`}>${i.map(a=>{const u=this.picked.includes(a.entity_id),b=c&&c.domain!==a.domain;return o`<button type="button" class="chip" data-quick-entity=${a.entity_id} aria-pressed=${u} ?disabled=${!u&&!!b} @click=${()=>this.togglePicked(a.entity_id)}>${a.name}</button>`})}</div>`:w}
      </div>
      <div class="sec"><span class="lbl" id="q-what">2 · ${t("מה ומתי?")}</span>
        <div class="chips" role="group" aria-labelledby="q-what">${n.length?n.map(a=>o`<button type="button" class="chip" data-quick-action=${a.id} aria-pressed=${this.action?.id===a.id} @click=${()=>this.action=a}>${a.label}</button>`):o`<span class="hint">${t("בחרו התקן קודם")}</span>`}</div>
        <div class="chips" role="group" aria-label=${t("מתי")}>${V.map(a=>o`<button type="button" class="chip" data-quick-time=${a.id} aria-pressed=${this.time?.id===a.id} @click=${()=>this.time=a}><sw-icon name=${a.sun?"history":"clock"} size="13"></sw-icon>${a.label}</button>`)}</div>
      </div>
      <div class="sec"><span class="lbl" id="q-days">3 · ${t("באילו ימים?")}</span>
        <div class="chips" role="group" aria-labelledby="q-days">${X.map(a=>o`<button type="button" class="chip" data-quick-days=${a.id} aria-pressed=${this.days?.id===a.id} @click=${()=>this.days=a}>${a.label}</button>`)}</div>
      </div>
      ${this.renderPresets()}`}renderQuickFooter(){const e=this.choice(),i=R(e);return o`<div class="foot" slot="footer">
      <div class="banner full ${i?"ok":""}" data-quick-sentence aria-live="polite"><sw-icon name=${i?"check":"info"} size="16"></sw-icon><span>${Z(e)}</span></div>
      ${this.error?o`<div class="banner err full" role="alert" data-create-error><sw-icon name="warning" size="16"></sw-icon>${this.error}</div>`:w}
      ${this.note?o`<div class="banner warn full" role="alert" data-create-note><sw-icon name="warning" size="16"></sw-icon>${this.note}</div>`:w}
      <sw-button variant="primary" icon="plus" data-quick-go ?disabled=${!i||this.busy} @click=${()=>this.quickCreate()}>${this.busy?t("יוצר…"):t("יצירת התזמון")}</sw-button>
      <sw-button data-quick-edit ?disabled=${!i||this.busy} @click=${()=>this.quickEdit()}>${t("פתיחה בעורך")}</sw-button>
      <span class="sp"></span>
      <sw-button variant="ghost" ?disabled=${this.busy} @click=${()=>this.close()}>${t("ביטול")}</sw-button>
    </div>`}render(){if(!this.open)return w;const e=(i,c)=>o`<button type="button" role="tab" id=${`tab-${i}`} aria-controls="create-panel" aria-selected=${this.tab===i} tabindex=${this.tab===i?0:-1} data-create-tab=${i} @click=${()=>this.tab=i} @keydown=${n=>this.onTabKey(n)}>${c}</button>`;return o`<sw-dialog wide .open=${this.open} heading=${t("תזמון חדש")} ?locked=${this.busy} data-create-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
        <div class="tabs" role="tablist" aria-label=${t("דרך היצירה")} @keydown=${j}>
          ${e("tpl",t("מתבנית"))}${e("quick",t("יצירה מהירה (3 הקשות)"))}
        </div>
        <div class="cbody" id="create-panel" role="tabpanel" aria-labelledby=${`tab-${this.tab}`} aria-busy=${this.loading?"true":"false"}>
          ${this.loadError&&this.tab==="quick"?o`<div class="banner err" role="alert"><sw-icon name="warning" size="16"></sw-icon>${this.loadError}</div>`:w}
          ${this.loading&&this.tab==="quick"?o`<div class="loading" role="status" aria-label=${t("טוען…")}><i></i><i></i><i></i></div>`:this.tab==="tpl"?this.renderTemplates():this.renderQuick()}
        </div>
        ${this.tab==="tpl"?this.renderTemplatesFooter():this.renderQuickFooter()}
      </sw-dialog>`}}l([L({type:Boolean,reflect:!0})],r.prototype,"open");l([d()],r.prototype,"tab");l([d()],r.prototype,"tpl");l([d()],r.prototype,"preset");l([d()],r.prototype,"status");l([d()],r.prototype,"entities");l([d()],r.prototype,"loading");l([d()],r.prototype,"loadError");l([d()],r.prototype,"area");l([d()],r.prototype,"picked");l([d()],r.prototype,"action");l([d()],r.prototype,"time");l([d()],r.prototype,"days");l([d()],r.prototype,"busy");l([d()],r.prototype,"error");l([d()],r.prototype,"note");customElements.get("schedule-create-dialog")||customElements.define("schedule-create-dialog",r);export{te as N,O as T,le as t,ce as w};
