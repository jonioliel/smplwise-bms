const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as k}from"./sw-logo-art-PLtEZJxU.js";import{n as P,E as N,o as c,a as T,z as u,ml as L,c as G,u as M,aQ as f,A as d,b as r,q as j,ah as U,FA as V,O as E,FB as K,FC as X,md as _,mb as Q,mf as W,mc as J,FD as Y,FE as Z,FF as A,m1 as ss,FG as es,FH as as,FI as ts,FJ as is,FK as ns,az as rs,FL as I,FM as os,FN as ls,FO as ds,FP as cs,iK as B,FQ as ps,mj as hs,mk as gs}from"./index-DLhdW910.js";import{c as O}from"./confirm-dialog-DPswgjhw.js";import{l as us,d as S,o as ms,n as ws,R as vs,F as fs,s as bs,e as $s}from"./mb-safety-CG0JYJ-7.js";import{t as e}from"./system-b-BGKYl8r9.js";import{l as x}from"./live-CiZpopvV.js";import{t as g}from"./media-D2snDZML.js";var ys=Object.defineProperty,_s=Object.getOwnPropertyDescriptor,v=(s,a,t,n)=>{for(var i=n>1?void 0:n?_s(a,t):a,o=s.length-1,h;o>=0;o--)(h=s[o])&&(i=(n?h(a,t,i):h(i))||i);return n&&i&&ys(a,t,i),i};const m=(s,a)=>typeof s[a]=="string"?s[a]:"",b=(s,a)=>typeof s[a]=="number"?s[a]:0,R=(s,a=4)=>{const t=Array.isArray(s)?s.filter(n=>typeof n=="string"):[];return t.length>a?`${t.slice(0,a).join(", ")} ${e("ועוד {n}",{n:t.length-a})}`:t.join(", ")};let w=class extends T{constructor(){super(...arguments),this.open=!1,this.report=null,this.ack=!1,this.busy=!1,this.error=""}willUpdate(s){s.has("open")&&this.open&&(this.report=null,this.ack=!1,this.error="",this.load())}async load(){try{this.report=await us()}catch(s){this.error=u(s)}}async enable(){const s=this.report;if(!(!s||!S(s,this.ack).canEnable||this.busy)){this.busy=!0,this.error="";try{const a=await L(!0,s.digest);this.dispatchEvent(new CustomEvent("enabled",{detail:a}))}catch(a){a instanceof G&&(a.code==="check_stale"||a.code==="check_blocked")&&(this.ack=!1,await this.load()),this.error=u(a)}finally{this.busy=!1}}}close(){this.dispatchEvent(new CustomEvent("close"))}when(s){const a=new Date(s);return Number.isNaN(a.getTime())?s:a.toLocaleString(M(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}words(s){const a=s.items,t=f(s.count),n=i=>s.count>i.length&&i.length>=4?[...i.slice(0,4),e("ועוד {n}",{n:f(s.count-4)})]:i.slice(0,4);switch(s.code){case"entity_cross_building":return{title:e("{n} התקנים מוצבים במפה של בניין אחד, אבל האזור ממופה לבניין אחר",{n:t}),lines:n(a.map(i=>e("{name}: במפה של {placed}, ממופה ל{building} (אזור {area})",{name:m(i,"name"),placed:m(i,"placed_in"),building:m(i,"building"),area:m(i,"area")})))};case"reach_gain":return{title:e("{n} התקנים יתווספו למי שיש לו הרשאה לבניין",{n:t}),lines:a.map(i=>`${e("{building}: {devices} התקנים",{building:m(i,"name"),devices:f(b(i,"devices"))})}${b(i,"sensitive")?` · ${e("{n} רגישים ({names})",{n:f(b(i,"sensitive")),names:R(i.sensitive_names,2)})}`:""} · ${b(i,"holders")?e("בעלי הרשאה: {names}",{names:R(i.holder_names)}):e("אין בעלי הרשאה לבניין")}`).slice(0,6)};case"single_building":return{title:e("באתר יש בניין אחד. המסך הראשי לא ישתנה, אבל המיפוי ייכנס להרשאות לפי בניין."),lines:[]};case"mapping_empty":return{title:e("שום אזור עוד לא ממופה לבניין, ולכן ההפעלה לא תשנה כלום."),lines:[]};case"unmapped_areas":return{title:e("{n} אזורים עם התקנים לא שייכים לאף בניין",{n:t}),lines:[R(a.map(i=>m(i,"name")),8)]};case"versions_since":return{title:e("{n} גרסאות מיפוי הוחלו מאז ההפעלה האחרונה",{n:t}),lines:n(a.map(i=>e("גרסה {number} · {when} · {by}",{number:f(b(i,"number")),when:this.when(m(i,"created_at")),by:m(i,"by")})))};case"stale_rows":return{title:e("{n} שורות מיפוי מצביעות על קומה או בניין שנמחקו. שורה כזו לא נחשבת.",{n:t}),lines:[]};default:return{title:s.code,lines:[]}}}renderFinding(s){const a=this.words(s),t=s.severity==="blocking"?"warning":s.severity==="warning"?"info":"check",n=s.severity==="blocking"?e("חוסם"):s.severity==="warning"?e("לבדיקה"):e("לידיעה");return r`<div class="f ${s.severity}" data-mb-finding=${s.code} data-severity=${s.severity}>
      <sw-icon name=${t} size=${16}></sw-icon>
      <span><b>${a.title}</b><span class="sev">${n}</span></span>
      ${a.lines.length?r`<ul>${a.lines.map(i=>r`<li>${i}</li>`)}</ul>`:d}
    </div>`}render(){if(!this.open)return d;const s=this.report,a=S(s,this.ack);return r`<sw-dialog open wide heading=${e("בדיקה לפני הפעלת ריבוי בניינים")} subheading=${e("מה ישתנה בהרשאות ובמסך הראשי כשמפעילים")} data-mb-check @close=${t=>{t.stopPropagation(),this.close()}}>
      ${s?r`<p class="lead">${s.reach_mode==="map_and_mapping"?e("אחרי ההפעלה, מי שיש לו הרשאה לבניין יגיע גם להתקנים שהאזור שלהם ממופה לבניין. עברו על הממצאים לפני שמפעילים."):e("ההרשאה לבניין היא לפי מיקום במפה בלבד, ולכן המיפוי לא מוסיף הרשאות. עברו על הממצאים לפני שמפעילים.")}</p>
          <div class="list" data-mb-findings>
            ${s.findings.length?ms(s).map(t=>this.renderFinding(t)):r`<div class="ok" data-mb-clean>${e("לא נמצא שום דבר שדורש בדיקה.")}</div>`}
          </div>
          ${a.blocked?r`<div class="err" role="alert" data-mb-blocked>${e("יש ממצא חוסם. תקנו אותו במפה או במיפוי, ואז בדקו שוב. מנהל מערכת יכול גם להגדיר לדלג על הבדיקה.")}</div>`:r`<sw-toggle class="ack" data-mb-ack .checked=${this.ack} label=${e("עברתי על הממצאים")} @change=${t=>{t.stopPropagation(),this.ack=t.detail.checked}}></sw-toggle>`}`:this.error?d:r`<div class="msg">${e("בודק…")}</div>`}
      ${this.error?r`<div class="err" role="alert">${this.error}</div>`:d}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.close()}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="building" data-mb-enable ?disabled=${!a.canEnable||this.busy} @click=${()=>void this.enable()}>${e("הפעל ריבוי בניינים")}</sw-button>
    </sw-dialog>`}};w.styles=P`
    .lead {
      margin: 0 0 var(--sw-s-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .list {
      display: grid;
      gap: var(--sw-s-2);
    }
    .f {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--sw-s-1) var(--sw-s-3);
      align-items: start;
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      font-size: var(--sw-fs-sm);
    }
    .f.blocking {
      background: var(--sw-danger-soft);
    }
    .f.warning {
      background: var(--sw-warning-soft);
    }
    .f > sw-icon {
      margin-block-start: calc(var(--sw-s-1) / 2);
      color: var(--sw-text-2);
    }
    .f.blocking > sw-icon {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .f.warning > sw-icon {
      color: var(--sw-warning-text);
    }
    .f b {
      color: var(--sw-heading);
    }
    .f .sev {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      margin-inline-start: var(--sw-s-1h);
      color: var(--sw-text-2);
    }
    .f.blocking .sev {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .f ul {
      grid-column: 2;
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: calc(var(--sw-s-1) / 2);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      overflow-wrap: anywhere;
    }
    .ok {
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      font-size: var(--sw-fs-sm);
    }
    .ack {
      display: block;
      margin-block-start: var(--sw-s-3);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .msg {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-size: var(--sw-fs-sm);
      margin-block-start: var(--sw-s-2);
    }
  `;v([N({type:Boolean})],w.prototype,"open",2);v([c()],w.prototype,"report",2);v([c()],w.prototype,"ack",2);v([c()],w.prototype,"busy",2);v([c()],w.prototype,"error",2);w=v([j("mb-enable-check")],w);var ks=Object.defineProperty,xs=Object.getOwnPropertyDescriptor,p=(s,a,t,n)=>{for(var i=n>1?void 0:n?xs(a,t):a,o=s.length-1,h;o>=0;o--)(h=s[o])&&(i=(n?h(a,t,i):h(i))||i);return n&&i&&ks(a,t,i),i};let z=null;function Rs(){return z??=Promise.all([k(()=>import("./mapping-assistant-BW-rWGtV.js"),__vite__mapDeps([0]),import.meta.url),k(()=>import("./mapping-decide-Bm9cNiUV.js"),__vite__mapDeps([0]),import.meta.url),k(()=>import("./mapping-rules-Jaa8-sn3.js"),__vite__mapDeps([0]),import.meta.url)]).then(()=>{},s=>{throw z=null,s}),z}const $={floor_inherit:{label:e("אזור בלי סימון בקומה של בניין ברור"),hint:e('למשל "חדר אשפה" בקומה "א · קרקע"'),options:{on:e("לפי הקומה"),off:e("לשאול")}},auto_insert:{label:e("שם חדש עם סימון מוכר, אחרי ההחלה"),hint:e('למשל "ב · חדר אופניים" שנוסף במערכת הבית'),options:{off:e('לחכות ל"אשר"'),on:e("להכניס לבד")}},new_token:{label:e("סימון שאין לו בניין - מה להציע ראשון"),hint:e('למשל "ה · קומה 1" כשאין בניין ה'),options:{new_first:e("בניין חדש"),existing_first:e("בניין קיים"),unassigned_first:e("לא משויך")}}},zs={apply:e("החלה מהאשף"),confirm:e("אישור שמות חדשים"),auto:e("הוכנסו לבד"),restore:e("חזרה לגרסה")};let l=class extends T{constructor(){super(...arguments),this.compact=!1,this.data=null,this.error="",this.forbidden=!1,this.busy=!1,this.assistant=null,this.assistantReady=!1,this.confirmRestore=null,this.floorDialog=null,this.singleFloors=[],this.xs=null,this.message="",this.forceFull=!1,this.checkOpen=!1,this.pendingReach=null}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const a=(await U()).sites[0];if(!a){this.error=e("אין עדיין אתר. צרו אתר ובניין במפה ‹ אתרים.");return}this.data=await V(E()?a.id:"site1"),this.singleFloors=(a.buildings??[]).flatMap(t=>t.floors??[]),this.error=""}catch(s){s?.status===403?this.forbidden=!0:this.error=u(s)}}get single(){return!!this.data&&this.data.buildings.length<2&&!this.forceFull}async toggleMulti(){if(!(!this.data||this.busy)){if(!this.data.multi_building&&ws(this.data.review_mode)){this.message="",this.checkOpen=!0;return}this.busy=!0,this.message="";try{const s=await L(!this.data.multi_building);this.data={...this.data,multi_building:s.enabled},this.message=s.enabled?e("תצוגת ריבוי הבניינים פעילה במסך הראשי."):e("תצוגת ריבוי הבניינים כבויה: המסך הראשי מציג בניין אחד, כמו קודם. המיפוי נשמר.")}catch(s){this.error=u(s)}finally{this.busy=!1}}}async setSetting(s,a){if(this.data)try{const t=await K(this.data.site.id,{[s]:a});this.data={...this.data,settings:t.settings}}catch(t){this.error=u(t)}}async restore(s){if(this.data){this.busy=!0;try{const a=await X(this.data.site.id,s.number);this.confirmRestore=null,this.message=e("נוצרה גרסה {n} עם התוכן של גרסה {from}.",{n:a.version,from:s.number}),await this.load()}catch(a){this.error=u(a)}finally{this.busy=!1}}}bName(s){return!s||s.t==="none"?e("לא משויך"):s.t==="new"?s.name:this.data?.buildings.find(a=>a.id===s.id)?.name??""}computed(){const s=this.data,a=s.buildings.map(o=>({id:o.id,name:o.name,shared:o.is_shared})),t=_(s.mapItems,s.parsed,{buildings:a,settings:s.settings}),n=Q(s.mapItems,s.parsed.spec),i=W(s.mapItems,t,a,J(n,s.parsed,a));return{res:t,sum:i,health:Y(s.mapItems,t,s.seen,Z(s.mapItems,t,a,s.ourFloors,s.links,s.parsed.levels))}}render(){if(this.forbidden)return r`<sw-card heading=${e("בניינים ומיפוי")}><div class="msg">${e("רק מי שמנהל את תוכן האתר יכול לראות ולשנות את המיפוי.")}</div></sw-card>`;if(!this.data)return this.error?r`<div class="err" role="alert">${this.error}</div>`:r`<div class="msg">${e("טוען…")}</div>`;const s=this.data,a=this.assistant&&this.assistantReady?r`<mapping-assistant .data=${s} start=${this.assistant.start} ?advancedOpen=${this.assistant.advanced}
          @close=${()=>{this.assistant=null,this.load()}} @applied=${()=>{}}></mapping-assistant>`:d;if(this.single)return r`${this.renderSwitch()}${this.renderSingle()}${a}${this.renderFloorDialog()}${this.renderCheck()}`;const t=this.computed();return this.compact?r`${this.renderSwitch()}<div class="head" style="margin-block-start:12px"><p>${s.versions.length?e("המיפוי הוחל (גרסה {n}).",{n:s.versions[0].number}):e("עדיין לא מופה: איזה שם במערכת הבית שייך לאיזה בניין אצלנו.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?e("פתח את האשף מחדש"):e("פתח את אשף המיפוי")}</sw-button></div>${a}${this.renderCheck()}`:r`
      <div class="head"><p>${e("איזה שם במערכת הבית שייך לאיזה בניין אצלנו. האשף קורא את כל השמות, מציע, ושואל רק על החריגים. שום דבר לא משתנה במערכת הבית עצמה.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?e("פתח את האשף מחדש"):e("פתח את אשף המיפוי")}</sw-button>
        <sw-button variant="ghost" icon="filter" data-mapping-advanced @click=${()=>this.assistant={start:"mark",advanced:!0}}>${e("מתקדם")}</sw-button></div>
      ${this.message?r`<div class="msg" role="status" style="margin-block-end:12px">${this.message}</div>`:d}
      ${this.error?r`<div class="err" role="alert" style="margin-block-end:12px">${this.error}</div>`:d}
      <div class="grid">
        <div class="col">${this.renderHealth(t.health)}${this.renderSwitch()}${this.renderBuildings(t.sum)}</div>
        <div class="col">${this.renderVersions()}${this.renderSettings()}</div>
      </div>
      ${a}${this.renderRestoreDialog()}${this.renderReachConfirm()}${this.renderCheck()}`}renderReachConfirm(){const s=this.pendingReach;if(!s)return d;const a=s==="map_and_mapping"?e("מי שקיבל הרשאה לבניין ישלוט גם בהתקנים שהאזור שלהם ממופה לבניין, ולא רק בהתקנים שמוצבים במפות הקומות שלו."):e("מי שקיבל הרשאה לבניין ישלוט רק בהתקנים שמוצבים במפות הקומות שלו. התקנים שמגיעים אליו רק דרך המיפוי ייצאו מההרשאה.");return r`<sw-dialog open heading=${e("לשנות את הרשאת הבניין?")} subheading=${A[s]} data-mapping-reach-confirm @close=${()=>this.pendingReach=null}>
      <div class="msg">${a} ${e("חל רק כשריבוי בניינים פעיל.")}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.pendingReach=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-mapping-reach-apply ?disabled=${this.busy} @click=${()=>{this.pendingReach=null,this.setReach(s)}}>${e("שנה")}</sw-button>
    </sw-dialog>`}renderCheck(){return this.checkOpen?r`<mb-enable-check open @close=${()=>this.checkOpen=!1}
      @enabled=${()=>{this.checkOpen=!1,this.data&&(this.data={...this.data,multi_building:!0}),this.message=e("תצוגת ריבוי הבניינים פעילה במסך הראשי.")}}></mb-enable-check>`:d}renderSwitch(){const s=this.data,a=s.multi_building;return r`<sw-card data-mapping-switch><div class="sw">
      <div class="t"><b>${e("הפעל ריבוי בניינים")}</b>
        <span>${a?e('פעיל: המסך הראשי מציג את האתר לפי בניינים, עם מעבר בין בניינים ו"כבה הכל" לכל בניין.'):e("כבוי: המסך הראשי מציג בניין אחד, בדיוק כמו היום. אפשר להכין את המיפוי כבר עכשיו - שום דבר לא משתנה במסך הראשי עד שמפעילים.")}</span>
        ${s.can_toggle?d:r`<span class="muted">${e("רק מי שמנהל את התוכן של כל האתרים יכול להפעיל או לכבות.")}</span>`}
        <span class="state ${a?"on":""}" data-mapping-switch-state=${a?"on":"off"}>${a?e("פעיל"):e("כבוי")}</span></div>
      <sw-toggle .checked=${x(a)} label=${e("ריבוי בניינים")} labelHidden data-mapping-toggle ?disabled=${!s.can_toggle||this.busy} @change=${ss(a,()=>void this.toggleMulti())}></sw-toggle>
    </div></sw-card>`}renderHealth(s){return l.healthCard?l.healthCard(this,s):d}get mapping(){return this.data}reload(){return this.load()}showError(s){this.error=s}willUpdate(){!this.assistant||this.assistantReady||Rs().then(()=>this.assistantReady=!0,s=>{this.assistant=null,this.error=u(s)})}openAssistant(s){this.assistant={start:s,advanced:!1}}renderBuildings(s){const a=this.data,t=a.versions.length>0;return r`<sw-card heading=${e("הבניינים")} subheading=${t?e("לפי המיפוי של גרסה {n}",{n:a.versions[0].number}):e("עדיין לא הוחל מיפוי - כך האשף היה קורא את השמות")} data-mapping-buildings>
      <div class="rows">
        ${s.buildings.filter(n=>n.target.t==="b").map(n=>{const i=n.target.t==="b"&&a.buildings.find(o=>o.id===n.target.id)?.is_shared;return r`<div class="row"><span class="g ${i?"sh":""}"><sw-icon name=${i?"sparkle":"building"} size=${16}></sw-icon></span>
            <span class="t"><b>${this.bName(n.target)}</b><span>${e("{n} קומות",{n:n.floors})} · ${e("{n} אזורים",{n:n.areas})}${n.tokens.length?` · ${n.tokens.map(o=>`"${o}"`).join(", ")}`:""}${n.manual?` · ${e("{n} החלטות ידניות",{n:n.manual})}`:""}</span></span></div>`})}
        <div class="row"><span class="g un">?</span><span class="t"><b>${e("לא משויך")}</b><span>${e("{n} קומות",{n:s.unassigned.floors})} · ${e("{n} אזורים",{n:s.unassigned.areas})}${s.open?` · ${e("{n} מחכים להחלטה",{n:s.open})}`:""}</span></span>
          ${s.open?r`<sw-button size="sm" data-mapping-decide @click=${()=>this.assistant={start:"decide",advanced:!1}}>${e("החלט עכשיו")}</sw-button>`:d}</div>
      </div></sw-card>`}renderVersions(){const s=this.data,a=t=>{const n=new Date(t);return Number.isNaN(n.getTime())?t:n.toLocaleString(M(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})};return r`<sw-card heading=${e("גרסאות")} subheading=${e("חזרה לגרסה ישנה יוצרת גרסה חדשה עם התוכן שלה. שום דבר לא נמחק.")} data-mapping-versions>
      ${s.versions.length?r`<div class="rows">${s.versions.slice(0,8).map(t=>r`<div class="row vr ${t.current?"cur":""}" data-mapping-version=${t.number}>
            <span class="k">${t.number}</span>
            <span class="t"><b>${e("גרסה {n}",{n:t.number})}${t.current?` · ${e("נוכחית")}`:""}</b><span>${a(t.created_at)}${t.by?` · ${t.by}`:""} · ${zs[t.kind]}${t.restored_from?` ${t.restored_from}`:""}</span></span>
            ${t.current?r`<span class="pill">${e("פעילה")}</span>`:r`<sw-button size="sm" icon="history" data-mapping-restore=${t.number} @click=${()=>this.confirmRestore=t}>${e("חזרה לגרסה זו")}</sw-button>`}</div>`)}</div>`:r`<div class="msg">${e('אין עדיין גרסאות. כל "החל" באשף יוצר גרסה.')}</div>`}
    </sw-card>`}renderSettings(){const s=this.data,a=t=>r`<div class="set" data-mapping-setting=${t}>
      <span class="l">${$[t].label}</span><span class="h">${$[t].hint}</span>
      <sw-segmented label=${$[t].label} value=${String(s.settings[t])}
        @change=${n=>{const i=I[t].find(o=>String(o)===n.detail.value);i!==void 0&&this.setSetting(t,i)}}
        .options=${I[t].map(n=>({value:String(n),label:$[t].options[n],attrs:{"data-mapping-option":String(n)}}))}></sw-segmented></div>`;return r`<sw-card heading=${e("איך המיפוי מתנהג")} data-mapping-settings>${a("floor_inherit")}${a("auto_insert")}${a("new_token")}${this.renderReach()}${this.renderAreaRule()}${this.renderAreaRuleDoors()}${this.renderReview()}${this.renderFilter()}</sw-card>`}renderReach(){const s=this.data,a=s.building_reach??"map_and_mapping",t=s.can_set_reach===!0&&!this.busy;return r`<div class="set" data-mapping-setting="building_reach">
      <span class="l">${e("הרשאת בניין לפי")}</span>
      <span class="h">${a==="map_and_mapping"?e("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו, וגם בהתקנים שהאזור שלהם ממופה לבניין."):e("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו בלבד.")} ${e("חל רק כשריבוי בניינים פעיל.")}${s.can_set_reach?"":` ${e("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${e("הרשאת בניין לפי")} value=${a} ?disabled=${!t} @change=${n=>{const i=n.detail.value;i!==a&&(this.pendingReach=i)}}
        .options=${es.map(n=>({value:n,label:A[n],attrs:{"data-mapping-option":n}}))}></sw-segmented></div>`}renderAreaRule(){const s=this.data,a=s.area_rule??"map",t=s.can_set_reach===!0&&!this.busy,n={map:e("הסימון במפה"),area:e("האזור")},i=e("התקן שמסומן בקומה מותרת, והאזור שלו חסום");return r`<div class="set" data-mapping-setting="area_rule">
      <span class="l">${i}</span>
      <span class="h">${a==="map"?e("הסימון במפה קובע: מי שהקומה מותרת לו רואה את ההתקן ומפעיל אותו לפי ההרשאות."):e("האזור קובע: מי שהאזור חסום לו לא רואה את ההתקן, גם כשהוא מסומן בקומה שמותרת לו.")}${s.can_set_reach?"":` ${e("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${i} .value=${x(a)} ?disabled=${!t} @change=${o=>void this.setAreaRule(o.detail.value)}
        .options=${as.map(o=>({value:o,label:n[o],attrs:{"data-mapping-option":o}}))}></sw-segmented></div>`}renderAreaRuleDoors(){const s=this.data;if((s.area_rule??"map")!=="map"||!s.area_rule_doors||!s.multi_building||s.building_reach==="map")return d;const a=s.area_rule_doors,t=s.can_set_reach===!0&&!this.busy,n={area:e("האזור"),map:e("הסימון במפה")},i=e("פתיחת דלתות ומנעולים כאלה");return r`<div class="set" data-mapping-setting="area_rule_doors">
      <span class="l">${i}</span>
      <span class="h">${a==="area"?e("האזור קובע: דלתות ומנעולים שהאזור החסום סגר למשתמש נשארים סגורים לו."):e("הסימון במפה קובע: מי שהקומה מותרת לו פותח גם דלתות ומנעולים, לפי ההרשאות.")}</span>
      <sw-segmented label=${i} .value=${x(a)} ?disabled=${!t} @change=${o=>void this.setAreaRuleDoors(o.detail.value)}
        .options=${["area","map"].map(o=>({value:o,label:n[o],attrs:{"data-mapping-option":o}}))}></sw-segmented></div>`}async setAreaRuleDoors(s){if(!this.data||this.busy||this.data.area_rule_doors===s)return;if(!await O({heading:e("לשנות מי פותח את הדלתות האלה?"),body:s==="map"?e("דלתות ומנעולים שהאזור החסום סגר ייפתחו למי שהקומה מותרת לו, לפי ההרשאות שלו."):e("דלתות ומנעולים שהאזור החסום סוגר ייסגרו שוב למשתמש, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:e("שנה"),cancelLabel:e("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await ts(s);this.data={...this.data,area_rule_doors:t.mode},this.message=e("ההגדרה נשמרה.")}catch(t){this.error=u(t)}finally{this.busy=!1}}async setAreaRule(s){if(!this.data||this.busy||(this.data.area_rule??"map")===s)return;if(!await O({heading:e("לשנות מה קובע לגבי ההתקנים האלה?"),body:s==="map"?e("מי שהקומה מותרת לו יראה ויפעיל גם התקנים שהאזור שלהם חסום לו, אם הם מסומנים בקומה."):e("התקנים שהאזור שלהם חסום למשתמש ייצאו מההרשאה שלו, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:e("שנה"),cancelLabel:e("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await is(s);this.data={...this.data,area_rule:t.mode},this.message=e("ההגדרה נשמרה.")}catch(t){this.error=u(t)}finally{this.busy=!1}}renderReview(){const s=this.data,a=s.review_mode??"required",t=s.can_set_review===!0&&!this.busy,n={required:e("חובה"),skip:e("לדלג")};return r`<div class="set" data-mapping-setting="review">
      <span class="l">${e("בדיקה לפני הפעלת ריבוי בניינים")}</span>
      <span class="h">${a==="required"?e("לפני ההפעלה מוצגת בדיקה של המיפוי ושל ההרשאות שישתנו, ורק אחריה אפשר להפעיל."):e("ההפעלה מיידית, בלי בדיקה. תוצאות הבדיקה נרשמות ביומן הפעולות.")}${s.can_set_review?"":` ${e("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${e("בדיקה לפני הפעלת ריבוי בניינים")} value=${a} ?disabled=${!t} @change=${i=>void this.setReviewMode(i.detail.value)}
        .options=${vs.map(i=>({value:i,label:n[i],attrs:{"data-mapping-option":i}}))}></sw-segmented></div>`}renderFilter(){const s=this.data,a=s.filter_mode??"on",t=(s.can_set_filter??s.can_toggle)===!0&&!this.busy,n={on:e("מוצג"),off:e("מוסתר")};return r`<div class="set" data-mapping-setting="filter">
      <span class="l">${e("סינון לפי בניין ברשימות")}</span>
      <span class="h">${a==="on"?e("כשריבוי בניינים פועל, מוני החשמל, התזמונים, החדרים המשותפים, חיפוש ההתקנים בעורך התוכנית, החיפוש הכללי, ובממשק הביתי גם לוח ההודעות והחדרים המשותפים, מציעים בחירת בניין. רק תצוגה: זה לא משנה מי רואה מה."):e("הרשימות מוצגות לכל האתר, בלי בחירת בניין.")}</span>
      <sw-segmented label=${e("סינון לפי בניין ברשימות")} value=${a} ?disabled=${!t} @change=${i=>void this.setFilter(i.detail.value)}
        .options=${fs.map(i=>({value:i,label:n[i],attrs:{"data-mapping-option":i}}))}></sw-segmented></div>`}async setFilter(s){if(!(!this.data||this.busy||(this.data.filter_mode??"on")===s)){this.busy=!0,this.message="";try{const a=await bs(s);this.data={...this.data,filter_mode:a.mode},this.message=e("הגדרת הסינון לפי בניין עודכנה.")}catch(a){this.error=u(a)}finally{this.busy=!1}}}async setReviewMode(s){if(!(!this.data||this.busy||(this.data.review_mode??"required")===s)){this.busy=!0,this.message="";try{const a=await $s(s);this.data={...this.data,review_mode:a.mode},this.message=e("ההגדרה של הבדיקה לפני ההפעלה עודכנה.")}catch(a){this.error=u(a)}finally{this.busy=!1}}}async setReach(s){if(!(!this.data||this.busy||this.data.building_reach===s)){this.busy=!0,this.message="";try{const a=await ns(s);this.data={...this.data,building_reach:a.mode},this.message=e("הרשאת הבניין עודכנה.")}catch(a){this.error=u(a)}finally{this.busy=!1}}}renderRestoreDialog(){const s=this.confirmRestore;return s?r`<sw-dialog open heading=${e("חזרה לגרסה {n}",{n:s.number})} subheading=${e("המיפוי יחזור לשורות של הגרסה הזו")} @close=${()=>this.confirmRestore=null}>
      <div class="msg">${e("תיווצר גרסה חדשה עם התוכן של גרסה {n}. הגרסה הנוכחית נשמרת ואפשר לחזור אליה. בניינים וקומות שנוצרו לא יימחקו, ושום דבר לא משתנה במערכת הבית.",{n:s.number})}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.confirmRestore=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="history" data-mapping-restore-confirm ?disabled=${this.busy} @click=${()=>void this.restore(s)}>${e("חזרה לגרסה {n}",{n:s.number})}</sw-button>
    </sw-dialog>`:d}renderSingle(){const s=this.data,a=s.buildings[0];return r`<sw-card heading=${a?a.name:e("בניין אחד")} subheading=${e("באתר יש בניין אחד: כל קומה מקושרת לקומה במערכת הבית בנפרד")} data-mapping-single style="margin-block-start:16px">
      <div class="rows">${this.singleFloors.map(t=>r`<div class="row"><span class="g"><sw-icon name="floor" size=${16}></sw-icon></span>
          <span class="t"><b>${t.name}</b><span>${s.links.floors.filter(n=>n.floor_id===t.id).length?e("מקושרת"):e("לפי המפלס או השם")}</span></span>
          <sw-button size="sm" icon="link" data-mapping-floor-link=${t.id} @click=${()=>void this.openFloor(t)}>${e("קישור למערכת הבית")}</sw-button></div>`)}</div>
      <div class="head" style="margin:14px 0 0"><p>${e("יש לכם כמה בניינים באותה מערכת בית? האשף יזהה אותם לפי השמות וייצור אותם.")}</p>
        <sw-button variant="ghost" icon="play" data-mapping-open @click=${()=>{this.forceFull=!0,this.assistant={start:"mark",advanced:!1}}}>${e("פתח את אשף המיפוי")}</sw-button></div>
    </sw-card>`}async openFloor(s){this.xs=await rs(),this.floorDialog=s}renderFloorDialog(){const s=this.floorDialog;return s?r`<sw-floor-home-link .floor=${s} .floors=${this.singleFloors} .floorNames=${new Map(this.singleFloors.map(a=>[a.id,a.name]))} .tree=${this.xs?.tree??null} .links=${this.xs?.links??null}
      singleBuilding ?demo=${!E()} @close=${()=>this.floorDialog=null}
      @saved=${a=>{this.floorDialog=null,this.xs&&(this.xs={...this.xs,links:a.detail.links}),this.load()}}></sw-floor-home-link>`:d}};l.styles=P`
    :host {
      display: block;
    }
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: var(--sw-gap-lg, 16px);
      align-items: start;
    }
    .col {
      display: grid;
      gap: var(--sw-gap-lg, 16px);
      min-inline-size: 0;
    }
    .head {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      margin-block-end: var(--sw-gap-lg, 16px);
    }
    .head p {
      margin: 0;
      flex: 1 1 320px;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      max-inline-size: 75ch;
    }
    .sw {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .sw .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: grid;
      gap: 4px;
    }
    .sw .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .sw .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .state {
      display: inline-flex;
      gap: 6px;
      align-items: center;
      font-size: var(--sw-fs-xs);
      padding: 2px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      inline-size: fit-content;
    }
    .state.on {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .rows {
      display: grid;
      gap: 6px;
    }
    .row {
      display: flex;
      gap: 12px;
      align-items: center;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
    }
    .row .g {
      flex: none;
      inline-size: 32px;
      block-size: 32px;
      border-radius: var(--sw-r-md);
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      color: var(--sw-heading);
    }
    .row .g.sh {
      background: var(--sw-shared-soft);
      color: var(--sw-shared-text);
    }
    .row .g.un {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-bold);
    }
    .row .t {
      flex: 1 1 auto;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .row .t b {
      color: var(--sw-heading);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .t span {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
      overflow-wrap: anywhere;
    }
    .vr.cur {
      background: var(--sw-accent-soft);
    }
    .k {
      flex: none;
      inline-size: 28px;
      block-size: 28px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      font-size: var(--sw-fs-xs);
    }
    .pill {
      flex: none;
      font-size: var(--sw-fs-xs);
      padding: 2px 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .set {
      display: grid;
      gap: 6px;
      padding-block: 8px;
      border-block-end: 1px solid var(--sw-border);
    }
    .set:last-child {
      border-block-end: 0;
    }
    .set .l {
      font-size: var(--sw-fs-sm);
      color: var(--sw-heading);
      font-weight: var(--sw-fw-medium);
    }
    .set .h {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .msg {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .err {
      color: var(--sw-danger-text, var(--sw-danger));
      font-size: var(--sw-fs-sm);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .health {
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      padding: 12px 14px;
      border-radius: var(--sw-r-lg);
      background: var(--sw-warning-soft);
      color: var(--sw-text);
    }
    .health.ok {
      background: var(--sw-accent-soft);
    }
    .health > sw-icon {
      color: var(--sw-warning-text);
      flex: none;
    }
    .health.ok > sw-icon {
      color: var(--sw-accent-text, var(--sw-accent));
    }
    .health .t {
      flex: 1 1 280px;
      min-inline-size: 0;
      display: grid;
      gap: 2px;
      font-size: var(--sw-fs-sm);
    }
    .health .t b {
      color: var(--sw-heading);
      font-size: var(--sw-fs-md);
    }
    .health .t span {
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    @media (max-width: 1100px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `;l.healthCard=null;p([N({type:Boolean})],l.prototype,"compact",2);p([c()],l.prototype,"data",2);p([c()],l.prototype,"error",2);p([c()],l.prototype,"forbidden",2);p([c()],l.prototype,"busy",2);p([c()],l.prototype,"assistant",2);p([c()],l.prototype,"assistantReady",2);p([c()],l.prototype,"confirmRestore",2);p([c()],l.prototype,"floorDialog",2);p([c()],l.prototype,"singleFloors",2);p([c()],l.prototype,"xs",2);p([c()],l.prototype,"message",2);p([c()],l.prototype,"forceFull",2);p([c()],l.prototype,"checkOpen",2);p([c()],l.prototype,"pendingReach",2);l=p([j("system-mapping")],l);const y=s=>s.buildings.map(a=>({id:a.id,name:a.name,shared:a.is_shared}));async function H(s,a,t){const n=_(s.mapItems,s.parsed,{buildings:y(s),settings:s.settings}),i=new Set(a.map(B)),o=ps(hs(s.mapItems,n,y(s),s.ourFloors,s.links,s.parsed.levels),i);return(await gs(s.site.id,{state:s.parsed,revision:s.revision,plan:{...o,items:[...i]},kind:t,summary:{confirmed:i.size}})).version}function Fs(s,a){const n=_(s.mapItems,s.parsed,{buildings:y(s),settings:s.settings}).get(B(a))?.to;return!n||n.t==="none"?"":n.t==="new"?n.name:s.buildings.find(i=>i.id===n.id)?.name??""}function Es(s){const a=y(s),t=_(s.mapItems,s.parsed,{buildings:a,settings:s.settings});return ds(s.mapItems,t,s.parsed,a,s.haLabels)}function D(s){return r`<span data-mapping-label-coverage>${os(Es(s))}</span>`}let F=!1;async function Ds(s){const a=s.mapping;if(E()||!a||F||a.settings.auto_insert!=="on"||!a.seen)return;const t=cs(a);if(t.ready.length){F=!0;try{await H(a,t.ready,"auto"),await s.reload()}catch{F=!1}}}function Cs(s){const a=ls(s);return a?r`<div class="health ok" role="status" data-mapping-auto-notice><sw-icon name="sparkle" size=${22}></sw-icon><div class="t"><b>${a}</b><span>${g("לפי הסימונים והכללים השמורים, בגרסה {number}. אפשר לחזור לגרסה קודמת בכל רגע.",{number:s.versions[0].number})}</span></div></div>`:d}function As(s,a){const t=s.mapping;return t?t.seen?r`${Cs(t)}${Is(s,t,a)}`:r`<div class="health ok" data-mapping-health="labels"><sw-icon name="info" size=${22}></sw-icon><div class="t"><b>${g("תוויות ממערכת הבית")}</b>${D(t)}</div></div>`:d}function Is(s,a,t){if(!t.fresh.length)return r`<div class="health ok" data-mapping-health="ok"><sw-icon name="check" size=${22}></sw-icon><div class="t"><b>${g("המיפוי מעודכן")}</b><span>${g("כל השמות במערכת הבית מוכרים מאז ההחלה האחרונה.")}</span>${D(a)}</div></div>`;a.settings.auto_insert==="on"&&t.ready.length&&Ds(s);const n=t.ready.slice(0,2).map(h=>g('"{name}" ← {where}',{name:h.name,where:Fs(a,h)})).join(", "),i=t.open.slice(0,2).map(h=>`"${h.name}"`).join(", "),o=t.fresh.length;return r`<div class="health" data-mapping-health="fresh"><sw-icon name="warning" size=${22}></sw-icon>
    <div class="t"><b data-mapping-health-count>${o===1?g("{n} שם חדש במערכת הבית",{n:o}):g("{n} שמות חדשים במערכת הבית",{n:o})}</b>
      <span>${t.ready.length?`${g("לפי הסימון: {sample}",{sample:n})}${t.ready.length>2?g(" ועוד {n}",{n:t.ready.length-2}):""}. `:""}${t.open.length?`${i}${t.open.length>2?g(" ועוד {n}",{n:t.open.length-2}):""}${g(" - צריך החלטה.")}`:""}</span>${D(a)}</div>
    ${t.ready.length?r`<sw-button size="sm" variant="primary" icon="check" data-mapping-confirm @click=${async h=>{const C=h.currentTarget;C.disabled=!0;try{await H(a,t.ready,"confirm"),await s.reload()}catch(q){C.disabled=!1,Os(s,q)}}}>${g("אשר {length}",{length:t.ready.length})}</sw-button>`:d}
    ${t.open.length?r`<sw-button size="sm" data-mapping-health-decide @click=${()=>s.openAssistant("decide")}>${t.open.length===1?g('החלט על "{name}"',{name:t.open[0].name}):g("החלט על {length}",{length:t.open.length})}</sw-button>`:d}
  </div>`}function Os(s,a){s.showError(u(a))}l.healthCard=As;
