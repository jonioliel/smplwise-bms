const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as E}from"./sw-logo-art-PLtEZJxU.js";import{n as G,E as V,o as d,a as N,z as g,my as K,c as J,u as X,aQ as _,A as c,b as r,q as P,F_ as Z,dS as ss,F$ as L,G0 as es,G1 as x,G2 as ts,di as M,aw as q,G3 as as,df as j,ah as is,G4 as ns,O as R,G5 as rs,G6 as os,mq as O,mo as ls,ms as ds,mp as cs,G7 as hs,G8 as ps,G9 as B,mc as us,Ga as ms,Gb as gs,Gc as ws,Gd as fs,Ge as bs,az as vs,Gf as U,Gg as $s,Gh as ys,Gi as _s,Gj as ks,iU as W,Gk as xs,mw as zs,mx as Rs}from"./index-D41VHIkH.js";import{c as C}from"./confirm-dialog-D8pRy_oV.js";import{l as Ss,d as H,o as Is,n as Os,R as Es,F as As,s as Ds,e as Fs}from"./mb-safety-DVq0euIo.js";import{t as a}from"./system-b-DAIJ-0O6.js";import{l as S}from"./live-BRyqNN9Q.js";import{t as l}from"./sub-areas-BqDii2Mz.js";import{t as f}from"./media-wAeGkx09.js";var Cs=Object.defineProperty,Ts=Object.getOwnPropertyDescriptor,y=(s,e,t,n)=>{for(var i=n>1?void 0:n?Ts(e,t):e,o=s.length-1,h;o>=0;o--)(h=s[o])&&(i=(n?h(e,t,i):h(i))||i);return n&&i&&Cs(e,t,i),i};const b=(s,e)=>typeof s[e]=="string"?s[e]:"",k=(s,e)=>typeof s[e]=="number"?s[e]:0,A=(s,e=4)=>{const t=Array.isArray(s)?s.filter(n=>typeof n=="string"):[];return t.length>e?`${t.slice(0,e).join(", ")} ${a("ועוד {n}",{n:t.length-e})}`:t.join(", ")};let v=class extends N{constructor(){super(...arguments),this.open=!1,this.report=null,this.ack=!1,this.busy=!1,this.error=""}willUpdate(s){s.has("open")&&this.open&&(this.report=null,this.ack=!1,this.error="",this.load())}async load(){try{this.report=await Ss()}catch(s){this.error=g(s)}}async enable(){const s=this.report;if(!(!s||!H(s,this.ack).canEnable||this.busy)){this.busy=!0,this.error="";try{const e=await K(!0,s.digest);this.dispatchEvent(new CustomEvent("enabled",{detail:e}))}catch(e){e instanceof J&&(e.code==="check_stale"||e.code==="check_blocked")&&(this.ack=!1,await this.load()),this.error=g(e)}finally{this.busy=!1}}}close(){this.dispatchEvent(new CustomEvent("close"))}when(s){const e=new Date(s);return Number.isNaN(e.getTime())?s:e.toLocaleString(X(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}words(s){const e=s.items,t=_(s.count),n=i=>s.count>i.length&&i.length>=4?[...i.slice(0,4),a("ועוד {n}",{n:_(s.count-4)})]:i.slice(0,4);switch(s.code){case"entity_cross_building":return{title:a("{n} התקנים מוצבים במפה של בניין אחד, אבל האזור ממופה לבניין אחר",{n:t}),lines:n(e.map(i=>a("{name}: במפה של {placed}, ממופה ל{building} (אזור {area})",{name:b(i,"name"),placed:b(i,"placed_in"),building:b(i,"building"),area:b(i,"area")})))};case"reach_gain":return{title:a("{n} התקנים יתווספו למי שיש לו הרשאה לבניין",{n:t}),lines:e.map(i=>`${a("{building}: {devices} התקנים",{building:b(i,"name"),devices:_(k(i,"devices"))})}${k(i,"sensitive")?` · ${a("{n} רגישים ({names})",{n:_(k(i,"sensitive")),names:A(i.sensitive_names,2)})}`:""} · ${k(i,"holders")?a("בעלי הרשאה: {names}",{names:A(i.holder_names)}):a("אין בעלי הרשאה לבניין")}`).slice(0,6)};case"single_building":return{title:a("באתר יש בניין אחד. המסך הראשי לא ישתנה, אבל המיפוי ייכנס להרשאות לפי בניין."),lines:[]};case"mapping_empty":return{title:a("שום אזור עוד לא ממופה לבניין, ולכן ההפעלה לא תשנה כלום."),lines:[]};case"unmapped_areas":return{title:a("{n} אזורים עם התקנים לא שייכים לאף בניין",{n:t}),lines:[A(e.map(i=>b(i,"name")),8)]};case"versions_since":return{title:a("{n} גרסאות מיפוי הוחלו מאז ההפעלה האחרונה",{n:t}),lines:n(e.map(i=>a("גרסה {number} · {when} · {by}",{number:_(k(i,"number")),when:this.when(b(i,"created_at")),by:b(i,"by")})))};case"stale_rows":return{title:a("{n} שורות מיפוי מצביעות על קומה או בניין שנמחקו. שורה כזו לא נחשבת.",{n:t}),lines:[]};default:return{title:s.code,lines:[]}}}renderFinding(s){const e=this.words(s),t=s.severity==="blocking"?"warning":s.severity==="warning"?"info":"check",n=s.severity==="blocking"?a("חוסם"):s.severity==="warning"?a("לבדיקה"):a("לידיעה");return r`<div class="f ${s.severity}" data-mb-finding=${s.code} data-severity=${s.severity}>
      <sw-icon name=${t} size=${16}></sw-icon>
      <span><b>${e.title}</b><span class="sev">${n}</span></span>
      ${e.lines.length?r`<ul>${e.lines.map(i=>r`<li>${i}</li>`)}</ul>`:c}
    </div>`}render(){if(!this.open)return c;const s=this.report,e=H(s,this.ack);return r`<sw-dialog open wide heading=${a("בדיקה לפני הפעלת ריבוי בניינים")} subheading=${a("מה ישתנה בהרשאות ובמסך הראשי כשמפעילים")} data-mb-check @close=${t=>{t.stopPropagation(),this.close()}}>
      ${s?r`<p class="lead">${s.reach_mode==="map_and_mapping"?a("אחרי ההפעלה, מי שיש לו הרשאה לבניין יגיע גם להתקנים שהאזור שלהם ממופה לבניין. עברו על הממצאים לפני שמפעילים."):a("ההרשאה לבניין היא לפי מיקום במפה בלבד, ולכן המיפוי לא מוסיף הרשאות. עברו על הממצאים לפני שמפעילים.")}</p>
          <div class="list" data-mb-findings>
            ${s.findings.length?Is(s).map(t=>this.renderFinding(t)):r`<div class="ok" data-mb-clean>${a("לא נמצא שום דבר שדורש בדיקה.")}</div>`}
          </div>
          ${e.blocked?r`<div class="err" role="alert" data-mb-blocked>${a("יש ממצא חוסם. תקנו אותו במפה או במיפוי, ואז בדקו שוב. מנהל מערכת יכול גם להגדיר לדלג על הבדיקה.")}</div>`:r`<sw-toggle class="ack" data-mb-ack .checked=${this.ack} label=${a("עברתי על הממצאים")} @change=${t=>{t.stopPropagation(),this.ack=t.detail.checked}}></sw-toggle>`}`:this.error?c:r`<div class="msg">${a("בודק…")}</div>`}
      ${this.error?r`<div class="err" role="alert">${this.error}</div>`:c}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.close()}>${a("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="building" data-mb-enable ?disabled=${!e.canEnable||this.busy} @click=${()=>void this.enable()}>${a("הפעל ריבוי בניינים")}</sw-button>
    </sw-dialog>`}};v.styles=G`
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
  `;y([V({type:Boolean})],v.prototype,"open",2);y([d()],v.prototype,"report",2);y([d()],v.prototype,"ack",2);y([d()],v.prototype,"busy",2);y([d()],v.prototype,"error",2);v=y([P("mb-enable-check")],v);var Gs=Object.defineProperty,Ns=Object.getOwnPropertyDescriptor,w=(s,e,t,n)=>{for(var i=n>1?void 0:n?Ns(e,t):e,o=s.length-1,h;o>=0;o--)(h=s[o])&&(i=(n?h(e,t,i):h(i))||i);return n&&i&&Gs(e,t,i),i};const Ps=4;function Ls(s,e){const t=e.trim(),n=/^(\d+)\s*[-–]\s*(\d+)$/.exec(t);if(!n)return!t||s.toLocaleLowerCase().includes(t.toLocaleLowerCase());const i=Number(/\d+/.exec(s)?.[0]??NaN),[o,h]=[Number(n[1]),Number(n[2])];return i>=Math.min(o,h)&&i<=Math.max(o,h)}function Ms(s){return(s.find(e=>e.sub_areas.length)??[...s].sort((e,t)=>t.rooms.length-e.rooms.length)[0])?.floor_id??""}let u=class extends N{constructor(){super(...arguments),this.data=null,this.failed="",this.error="",this.busy=!1,this.floorId="",this.show="all",this.picked=new Set,this.q="",this.name="",this.renaming=null,this.phoneTab="subs",this.sheet=!1,this.undo=null,this.lostTo={},this.last="",this.roomsText=s=>s?l("{n} חדרים",{n:s}):l("אין חדרים")}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.failed="";try{const s=await Z(),e=s.floors.filter(n=>n.rooms.length||n.sub_areas.length);this.data={...s,floors:e.map(n=>({...n,rooms:[...n.rooms].sort(ss)}))},e.some(n=>n.floor_id===this.floorId)||(this.floorId=Ms(e)),this.show!=="all"&&this.show!=="none"&&!this.floor?.sub_areas.some(n=>n.sub_area_id===this.show)&&(this.show="all"),this.floor?.sub_areas.length||(this.show="all");const t=new Set(this.floor?.rooms.map(n=>n.area_id));this.picked=new Set([...this.picked].filter(n=>t.has(n)))}catch(s){this.data=null,this.failed=g(s)}}async run(s){if(this.busy)return!1;this.busy=!0,this.error="";let e=!0;try{await s()}catch(t){e=!1,this.error=g(t)}return await this.load(),this.busy=!1,e}get floor(){return this.data?.floors.find(s=>s.floor_id===this.floorId)}get subs(){return this.floor?.sub_areas??[]}subOf(s){return this.subs.find(e=>e.area_ids.includes(s))}roomsIn(s){const e=this.floor?.rooms??[];return s==="all"?e:e.filter(t=>(this.subOf(t.area_id)?.sub_area_id??"none")===s)}listed(){return this.roomsIn(this.show).filter(s=>Ls(s.name,this.q))}choose(s){this.show=s,this.picked=new Set,this.q="",this.renaming=null}chooseFloor(s){s!==this.floorId&&(this.floorId=s,this.choose("all"),this.undo=null,this.error="")}pick(s,e,t){const n=new Set(this.picked),i=this.listed().map($=>$.area_id),[o,h]=[i.indexOf(this.last),i.indexOf(s.area_id)];for(const $ of t&&o>=0?i.slice(Math.min(o,h),Math.max(o,h)+1):[s.area_id])e?n.add($):n.delete($);this.last=s.area_id,this.picked=n}async move(s){const e=[...this.picked],t=e.map(o=>[o,this.subOf(o)?.sub_area_id??null]);if(this.sheet=!1,this.undo=null,!e.length||!await this.run(()=>L(s?.sub_area_id??null,e)))return;const n=e.length,i=s?n===1?l("חדר אחד עבר אל {to}",{to:s.name}):l("{n} חדרים עברו אל {to}",{n,to:s.name}):n===1?l("חדר אחד יצא מתת האזור"):l("{n} חדרים יצאו מתת האזור",{n});this.undo={text:i,from:t},this.picked=new Set,this.q=""}async takeBack(){const s=this.undo?.from??[];this.undo=null,await this.run(async()=>{for(const e of new Set(s.map(([,t])=>t)))await L(e,s.filter(([,t])=>t===e).map(([t])=>t))})}async add(s){s.preventDefault();const e=this.name.trim();e&&await this.run(()=>es(this.floorId,e))&&(this.name="")}async rename(s,e){s.preventDefault();const t=(this.renderRoot.querySelector("[data-rename-name]")?.value??"").trim();t&&(this.subs.find(n=>n.sub_area_id===e)?.name===t||await this.run(()=>x(e,{name:t})))&&(this.renaming=null)}async startRename(s){this.renaming=s,await this.updateComplete,this.renderRoot.querySelector("[data-rename-name]")?.select()}async removeSub(s,e){await C({heading:l("למחוק את {name}?",{name:e}),body:l('החדרים שבו לא נמחקים. הם חוזרים ל"בלי תת אזור".'),confirmLabel:l("מחיקה"),danger:!0})&&(this.undo=null,await this.run(()=>ts(s)))}entry(s,e,t=-1){const n=this.show===s,i=n&&t>=0;return r`<div class=${M({ent:!0,on:n})}><button type="button" class="go" data-show=${s} aria-current=${String(n)} @click=${()=>this.choose(s)}><span class="nm" title=${e}>${q(e)}</span><span class="n">${this.roomsText(this.roomsIn(s).length)}</span></button>
      ${i?this.renaming===s?r`<form class="ren" @submit=${o=>void this.rename(o,s)}><sw-field><input data-rename-name maxlength="60" aria-label=${l("השם החדש")} .value=${e} @keydown=${o=>{o.key==="Escape"&&(this.renaming=null)}} /></sw-field>
            <sw-button size="sm" variant="primary" data-rename-save ?disabled=${this.busy} @click=${o=>void this.rename(o,s)}>${l("שמירה")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.renaming=null}>${l("ביטול")}</sw-button></form>`:r`<div class="tools"><sw-button size="sm" variant="ghost" icon="edit" data-rename ?disabled=${this.busy} @click=${()=>void this.startRename(s)}>${l("שינוי שם")}</sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowUp" iconOnly data-up label=${l("להזיז למעלה")} ?disabled=${this.busy||t===0} @click=${()=>void this.run(()=>x(s,{position:t-1}))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="arrowDown" iconOnly data-down label=${l("להזיז למטה")} ?disabled=${this.busy||t===this.subs.length-1} @click=${()=>void this.run(()=>x(s,{position:t+1}))}></sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" iconOnly data-delete label=${l("למחוק את תת האזור")} ?disabled=${this.busy} @click=${()=>void this.removeSub(s,e)}></sw-button></div>`:c}</div>`}renderFloors(){const s=this.data.floors;return s.length<2?c:s.length<=Ps?r`<sw-segmented data-floors label=${l("קומה")} .value=${this.floorId} .options=${s.map(e=>({value:e.floor_id,label:e.name}))} @change=${e=>this.chooseFloor(e.detail.value)}></sw-segmented>`:this.floorSelect(this.floorId,e=>this.chooseFloor(e),l("קומה"))}floorSelect(s,e,t=""){return r`<sw-field ?data-floors=${!!t} .label=${t}><select aria-label=${l("קומה")} @change=${n=>e(n.target.value)}>${this.data.floors.map(n=>r`<option value=${n.floor_id} .selected=${S(n.floor_id===s)}>${n.name}</option>`)}</select></sw-field>`}renderNotes(){const{detached:s,lost_floors:e,floors:t}=this.data,n=s.map(i=>i.area_name).join(", ");return r`${s.length?r`<div class="note" data-detached><span>${s.length===1?l("חדר אחד כבר לא בקומה שלו, ולכן הוא בלי תת אזור: {names}",{names:n}):l("{n} חדרים כבר לא בקומה שלהם, ולכן הם בלי תת אזור: {names}",{n:s.length,names:n})}</span>
          <sw-button size="sm" data-detached-ok ?disabled=${this.busy} @click=${()=>void this.run(()=>as(s.map(i=>i.area_id)))}>${l("הבנתי")}</sw-button></div>`:c}${(e??[]).flatMap(i=>i.sub_areas).map(i=>{const o=this.lostTo[i.sub_area_id]??this.floorId;return r`<div class="note" data-lost=${i.sub_area_id}><span>${l("הקומה של {name} כבר לא קיימת במערכת הבית. אפשר להעביר אותו לקומה אחרת או למחוק אותו.",{name:i.name})}</span>
          ${t.length?r`${this.floorSelect(o,h=>this.lostTo={...this.lostTo,[i.sub_area_id]:h})}<sw-button size="sm" data-lost-move ?disabled=${this.busy} @click=${()=>void this.run(()=>x(i.sub_area_id,{floor_id:o}))}>${l("העברה")}</sw-button>`:c}
          <sw-button size="sm" variant="ghost" data-lost-delete ?disabled=${this.busy} @click=${()=>void this.removeSub(i.sub_area_id,i.name)}>${l("מחיקה")}</sw-button></div>`})}`}renderRooms(){const s=this.listed(),e=s.length>0&&s.every(i=>this.picked.has(i.area_id)),t=!e&&s.some(i=>this.picked.has(i.area_id)),n=this.show==="all"?l("כל החדרים ב{floor}",{floor:this.floor?.name??""}):this.show==="none"?l("חדרים בלי תת אזור"):this.subs.find(i=>i.sub_area_id===this.show)?.name??"";return r`<sw-card class="c-rooms" heading=${n}>
      <div class="bar"><sw-field><input data-q placeholder=${l("חיפוש, או טווח כמו 12-16")} aria-label=${l("חיפוש חדר או טווח מספרים")} .value=${this.q} @input=${i=>this.q=i.target.value} /></sw-field>
        ${s.length?r`<sw-checkbox data-all label=${l("לבחור את כל הרשימה ({n})",{n:s.length})} .checked=${e} .indeterminate=${t} @change=${()=>this.picked=e?new Set:new Set([...this.picked,...s.map(i=>i.area_id)])}></sw-checkbox>`:c}</div>
      <div class="rooms">${j(s,i=>i.area_id,i=>{const o=this.picked.has(i.area_id);return r`<div class=${M({rm:!0,on:o})} data-room=${i.area_id} @click=${h=>{h.target.closest("sw-checkbox")||this.pick(i,!o,h.shiftKey)}}>
          <sw-checkbox labelHidden label=${i.name} .checked=${o} @change=${()=>this.pick(i,!o,!1)}></sw-checkbox>
          <span class="two"><span class="nm" title=${i.name}>${q(i.name)}</span>${this.show==="all"&&this.subs.length?r`<span class="in">${this.subOf(i.area_id)?.name??l("בלי תת אזור")}</span>`:c}</span></div>`})}</div>
      ${s.length?c:r`<div class="empty">${this.q.trim()?l("אין חדרים שמתאימים לחיפוש."):l("אין כאן חדרים.")}</div>`}
      ${this.renderAct()}
    </sw-card>`}renderAct(){const s=this.picked.size,e=t=>this.busy||this.show===t;return s?r`<div class="act" data-act><b>${s===1?l("נבחר חדר אחד"):l("נבחרו {n} חדרים",{n:s})}</b><sw-button size="sm" variant="ghost" @click=${()=>this.picked=new Set}>${l("ניקוי")}</sw-button>
        ${this.subs.length?r`<span class="sp"></span><span class="to">${l("להעביר אל:")}</span>${this.subs.map(t=>r`<sw-button class="to" size="sm" data-to=${t.sub_area_id} ?disabled=${e(t.sub_area_id)} @click=${()=>void this.move(t)}>${t.name}</sw-button>`)}
              <sw-button class="to" size="sm" variant="ghost" data-to="none" ?disabled=${e("none")} @click=${()=>void this.move(null)}>${l("בלי תת אזור")}</sw-button>
              <sw-button class="ph" variant="primary" data-move ?disabled=${this.busy} @click=${()=>this.sheet=!0}>${l("העברה אל…")}</sw-button>`:r`<span>${l("כדי להעביר חדרים מוסיפים קודם תת אזור.")}</span>`}</div>`:this.undo?r`<div class="act" data-act><span class="done" role="status">${this.undo.text}</span><sw-button size="sm" data-undo ?disabled=${this.busy} @click=${()=>void this.takeBack()}>${l("ביטול ההעברה")}</sw-button></div>`:r`<div class="act" data-act><span>${l("סמנו חדרים כדי להעביר אותם יחד.")} <span class="hint-pc">${l("לסימון רצף: לחיצה על הראשון, ואז Shift ולחיצה על האחרון.")}</span></span></div>`}renderSheet(){const s=e=>{const t=e?.sub_area_id??"none";return r`<button type="button" data-to-sheet=${t} ?disabled=${this.busy||this.show===t} @click=${()=>void this.move(e)}><span class="nm">${e?.name??l("בלי תת אזור")}</span><span class="n">${this.roomsText(this.roomsIn(t).length)}</span></button>`};return r`<sw-sheet ?open=${this.sheet} heading=${l("להעביר {rooms} אל",{rooms:this.roomsText(this.picked.size)})} @close=${()=>this.sheet=!1}><div class="dest">${this.subs.map(e=>s(e))}${s(null)}</div></sw-sheet>`}render(){const s=r`<div class="top"><div class="t"><h2>${l("תתי אזורים בקומה")}</h2><p>${l("מחלקים קומה גדולה לקבוצות של חדרים. החלוקה נראית בעץ המקומות, בסינון וברשימות. במערכת הבית לא משתנה דבר.")}</p></div>${this.data?this.renderFloors():c}</div>`,e=this.error?r`<div class="err" role="alert" data-error>${this.error}</div>`:c;if(this.failed)return r`${s}${e}<div class="err" role="alert"><span>${l("לא הצלחנו לטעון את תתי האזורים.")} ${this.failed}</span><sw-button size="sm" data-retry @click=${()=>void this.load()}>${l("לנסות שוב")}</sw-button></div>`;if(!this.data)return r`${s}<p>${l("טוען…")}</p>`;const t=this.renderNotes();if(!this.floor)return r`${s}${e}${t}<p>${l("אין במערכת הבית קומה שיש בה חדרים.")}</p>`;const n=this.subs;return r`${s}${e}${t}
      <div class="phone"><sw-segmented block label=${l("מה מציגים")} .value=${this.phoneTab} .options=${[{value:"subs",label:l("תתי אזורים · {n}",{n:n.length})},{value:"rooms",label:l("חדרים · {n}",{n:this.floor.rooms.length})}]} @change=${i=>this.phoneTab=i.detail.value}></sw-segmented></div>
      <div class="cols" data-tab=${this.phoneTab}>
        <sw-card class="c-subs" heading=${l("תתי האזורים")}>
          <div class="list">${this.entry("all",l("כל החדרים"))}${n.length?r`<div class="sep"></div>`:c}
            ${j(n,i=>i.sub_area_id,(i,o)=>this.entry(i.sub_area_id,i.name,o))}
            ${n.length?r`<div class="sep"></div>${this.entry("none",l("בלי תת אזור"))}`:r`<div class="empty">${l("הקומה עוד לא מחולקת.")}<br />${l('הוסיפו תת אזור ראשון, למשל "אגף צפון".')}</div>`}</div>
          <form @submit=${i=>void this.add(i)}><sw-field><input data-new-name maxlength="60" placeholder=${l("שם של תת אזור חדש")} aria-label=${l("שם של תת אזור חדש")} .value=${this.name} @input=${i=>this.name=i.target.value} /></sw-field>
            <sw-button icon="plus" data-add ?disabled=${this.busy||!this.name.trim()} @click=${i=>void this.add(i)}>${l("הוספה")}</sw-button></form>
        </sw-card>
        ${this.renderRooms()}
      </div>
      ${this.renderSheet()}`}};u.styles=G`
    :host { display: block; margin-block-start: var(--sw-s-4); }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-3) var(--sw-s-6); margin-block-end: var(--sw-s-4); }
    .top .t { flex: 1 1 24rem; min-inline-size: 0; }
    h2 { margin: 0 0 var(--sw-s-1); font-size: var(--sw-fs-xl); color: var(--sw-heading); line-height: 1.2; }
    p { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); max-inline-size: 70ch; }
    .cols { display: grid; grid-template-columns: minmax(16rem, 19rem) minmax(0, 1fr); gap: var(--sw-s-4); align-items: start; }
    .list { display: grid; grid-template-columns: minmax(0, 1fr); gap: calc(var(--sw-s-1) / 2); }
    .ent { border-radius: var(--sw-r-sm); }
    .ent.on { background: var(--sw-accent-soft); }
    .go { inline-size: 100%; min-block-size: var(--sw-check-touch); display: flex; align-items: center; gap: var(--sw-s-2); padding-inline: var(--sw-s-3); border: 0; border-radius: inherit; background: none; color: var(--sw-text); font: inherit; font-size: var(--sw-fs-sm); text-align: start; cursor: pointer; }
    .on > .go { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); }
    .go:focus-visible, .rm:focus-within, .dest button:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: calc(var(--sw-focus-w) * -1); }
    @media (hover: hover) { .ent:not(.on) > .go:hover { background: var(--sw-hover-wash); } .rm:not(.on):hover { background: var(--sw-surface-3); } }
    .nm { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .n { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    .on .n { color: inherit; }
    .sep { border-block-start: thin solid var(--sw-border); margin-block: var(--sw-s-2); }
    .tools { display: flex; justify-content: flex-end; gap: calc(var(--sw-s-1) / 2); padding: 0 var(--sw-s-2) var(--sw-s-2); }
    form { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); align-items: center; margin-block-start: var(--sw-s-3); }
    form.ren { margin: 0; padding: var(--sw-s-2); }
    form sw-field { flex: 1 1 9rem; min-inline-size: 0; }
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-4); margin-block-end: var(--sw-s-3); }
    .bar sw-field { flex: 0 1 18rem; min-inline-size: 11rem; }
    .rooms { display: grid; grid-template-columns: repeat(auto-fill, minmax(13.5rem, 1fr)); gap: var(--sw-s-2); }
    .rm { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-check-touch); padding-inline: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); cursor: pointer; user-select: none; -webkit-user-select: none; }
    .rm.on { background: var(--sw-accent-soft); }
    .two { flex: 1; min-inline-size: 0; display: grid; padding-block: var(--sw-s-1); line-height: 1.3; }
    .in { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    .act { position: sticky; inset-block-end: 0; z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2); margin-block-start: var(--sw-s-3); padding-block: var(--sw-s-3); min-block-size: 2.5rem; border-block-start: thin solid var(--sw-border); background: var(--sw-surface-solid, var(--sw-surface)); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .act b { color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .act .sp { flex: 1; }
    .act .done { flex: 1; color: var(--sw-text); }
    .empty { padding: var(--sw-s-5) var(--sw-s-2); text-align: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    .note, .err { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); padding: var(--sw-s-3); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .note > span { flex: 1 1 14rem; min-inline-size: 0; }
    .err { color: var(--sw-danger-text); }
    .phone { display: none; }
    .dest { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--sw-s-2); }
    .dest button { display: flex; align-items: center; gap: var(--sw-s-3); min-block-size: 3.25rem; padding-inline: var(--sw-s-4); border: 0; border-radius: var(--sw-r-md); background: var(--sw-surface-2); color: var(--sw-text); font: inherit; font-size: var(--sw-fs-md); text-align: start; cursor: pointer; }
    .dest button:disabled { opacity: 0.55; cursor: default; }
    @media (max-width: 47.5em) {
      .phone { display: block; margin-block-end: var(--sw-s-3); }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols[data-tab='subs'] .c-rooms, .cols[data-tab='rooms'] .c-subs { display: none; }
      .rooms { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .rm { padding-inline: var(--sw-s-2); }
      .act .to, .hint-pc { display: none; }
      .bar sw-field { flex: 1 1 100%; }
    }
    @media (min-width: 47.51em) { .act .ph { display: none; } .act .sp { flex-basis: 100%; } }
  `;w([d()],u.prototype,"data",2);w([d()],u.prototype,"failed",2);w([d()],u.prototype,"error",2);w([d()],u.prototype,"busy",2);w([d()],u.prototype,"floorId",2);w([d()],u.prototype,"show",2);w([d()],u.prototype,"picked",2);w([d()],u.prototype,"q",2);w([d()],u.prototype,"name",2);w([d()],u.prototype,"renaming",2);w([d()],u.prototype,"phoneTab",2);w([d()],u.prototype,"sheet",2);w([d()],u.prototype,"undo",2);w([d()],u.prototype,"lostTo",2);u=w([P("sub-areas-editor")],u);var qs=Object.defineProperty,js=Object.getOwnPropertyDescriptor,m=(s,e,t,n)=>{for(var i=n>1?void 0:n?js(e,t):e,o=s.length-1,h;o>=0;o--)(h=s[o])&&(i=(n?h(e,t,i):h(i))||i);return n&&i&&qs(e,t,i),i};let D=null;function Bs(){return D??=Promise.all([E(()=>import("./mapping-assistant-BfZwd9va.js"),__vite__mapDeps([0]),import.meta.url),E(()=>import("./mapping-decide-B5lk9Nqe.js"),__vite__mapDeps([0]),import.meta.url),E(()=>import("./mapping-rules-aDf0e7Ft.js"),__vite__mapDeps([0]),import.meta.url)]).then(()=>{},s=>{throw D=null,s}),D}const z={floor_inherit:{label:a("אזור בלי סימון בקומה של בניין ברור"),hint:a('למשל "חדר אשפה" בקומה "א · קרקע"'),options:{on:a("לפי הקומה"),off:a("לשאול")}},auto_insert:{label:a("שם חדש עם סימון מוכר, אחרי ההחלה"),hint:a('למשל "ב · חדר אופניים" שנוסף במערכת הבית'),options:{off:a('לחכות ל"אשר"'),on:a("להכניס לבד")}},new_token:{label:a("סימון שאין לו בניין - מה להציע ראשון"),hint:a('למשל "ה · קומה 1" כשאין בניין ה'),options:{new_first:a("בניין חדש"),existing_first:a("בניין קיים"),unassigned_first:a("לא משויך")}}},Us={apply:a("החלה מהאשף"),confirm:a("אישור שמות חדשים"),auto:a("הוכנסו לבד"),restore:a("חזרה לגרסה")};let p=class extends N{constructor(){super(...arguments),this.compact=!1,this.data=null,this.error="",this.forbidden=!1,this.busy=!1,this.assistant=null,this.assistantReady=!1,this.confirmRestore=null,this.floorDialog=null,this.singleFloors=[],this.xs=null,this.message="",this.forceFull=!1,this.checkOpen=!1,this.pendingReach=null}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{const e=(await is()).sites[0];if(!e){this.error=a("אין עדיין אתר. צרו אתר ובניין במפה ‹ אתרים.");return}this.data=await ns(R()?e.id:"site1"),this.singleFloors=(e.buildings??[]).flatMap(t=>t.floors??[]),this.error=""}catch(s){s?.status===403?this.forbidden=!0:this.error=g(s)}}get single(){return!!this.data&&this.data.buildings.length<2&&!this.forceFull}async toggleMulti(){if(!(!this.data||this.busy)){if(!this.data.multi_building&&Os(this.data.review_mode)){this.message="",this.checkOpen=!0;return}this.busy=!0,this.message="";try{const s=await K(!this.data.multi_building);this.data={...this.data,multi_building:s.enabled},this.message=s.enabled?a("תצוגת ריבוי הבניינים פעילה במסך הראשי."):a("תצוגת ריבוי הבניינים כבויה: המסך הראשי מציג בניין אחד, כמו קודם. המיפוי נשמר.")}catch(s){this.error=g(s)}finally{this.busy=!1}}}async setSetting(s,e){if(this.data)try{const t=await rs(this.data.site.id,{[s]:e});this.data={...this.data,settings:t.settings}}catch(t){this.error=g(t)}}async restore(s){if(this.data){this.busy=!0;try{const e=await os(this.data.site.id,s.number);this.confirmRestore=null,this.message=a("נוצרה גרסה {n} עם התוכן של גרסה {from}.",{n:e.version,from:s.number}),await this.load()}catch(e){this.error=g(e)}finally{this.busy=!1}}}bName(s){return!s||s.t==="none"?a("לא משויך"):s.t==="new"?s.name:this.data?.buildings.find(e=>e.id===s.id)?.name??""}computed(){const s=this.data,e=s.buildings.map(o=>({id:o.id,name:o.name,shared:o.is_shared})),t=O(s.mapItems,s.parsed,{buildings:e,settings:s.settings}),n=ls(s.mapItems,s.parsed.spec),i=ds(s.mapItems,t,e,cs(n,s.parsed,e));return{res:t,sum:i,health:hs(s.mapItems,t,s.seen,ps(s.mapItems,t,e,s.ourFloors,s.links,s.parsed.levels))}}render(){if(this.forbidden)return r`<sw-card heading=${a("בניינים ומיפוי")}><div class="msg">${a("רק מי שמנהל את תוכן האתר יכול לראות ולשנות את המיפוי.")}</div></sw-card>`;if(!this.data)return this.error?r`<div class="err" role="alert">${this.error}</div>`:r`<div class="msg">${a("טוען…")}</div>`;const s=this.data,e=this.assistant&&this.assistantReady?r`<mapping-assistant .data=${s} start=${this.assistant.start} ?advancedOpen=${this.assistant.advanced}
          @close=${()=>{this.assistant=null,this.load()}} @applied=${()=>{}}></mapping-assistant>`:c;if(this.single)return r`${this.renderSwitch()}${this.renderSingle()}${this.compact?c:this.renderSubAreas()}${e}${this.renderFloorDialog()}${this.renderCheck()}`;const t=this.computed();return this.compact?r`${this.renderSwitch()}<div class="head" style="margin-block-start:12px"><p>${s.versions.length?a("המיפוי הוחל (גרסה {n}).",{n:s.versions[0].number}):a("עדיין לא מופה: איזה שם במערכת הבית שייך לאיזה בניין אצלנו.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?a("פתח את האשף מחדש"):a("פתח את אשף המיפוי")}</sw-button></div>${e}${this.renderCheck()}`:r`
      <div class="head"><p>${a("איזה שם במערכת הבית שייך לאיזה בניין אצלנו. האשף קורא את כל השמות, מציע, ושואל רק על החריגים. שום דבר לא משתנה במערכת הבית עצמה.")}</p>
        <sw-button variant="primary" icon="play" data-mapping-open @click=${()=>this.assistant={start:"mark",advanced:!1}}>${s.versions.length?a("פתח את האשף מחדש"):a("פתח את אשף המיפוי")}</sw-button>
        <sw-button variant="ghost" icon="filter" data-mapping-advanced @click=${()=>this.assistant={start:"mark",advanced:!0}}>${a("מתקדם")}</sw-button></div>
      ${this.message?r`<div class="msg" role="status" style="margin-block-end:12px">${this.message}</div>`:c}
      ${this.error?r`<div class="err" role="alert" style="margin-block-end:12px">${this.error}</div>`:c}
      <div class="grid">
        <div class="col">${this.renderHealth(t.health)}${this.renderSwitch()}${this.renderBuildings(t.sum)}</div>
        <div class="col">${this.renderVersions()}${this.renderSettings()}</div>
      </div>
      ${this.renderSubAreas()}
      ${e}${this.renderRestoreDialog()}${this.renderReachConfirm()}${this.renderCheck()}`}renderSubAreas(){return R()?r`<sub-areas-editor></sub-areas-editor>`:c}renderReachConfirm(){const s=this.pendingReach;if(!s)return c;const e=s==="map_and_mapping"?a("מי שקיבל הרשאה לבניין ישלוט גם בהתקנים שהאזור שלהם ממופה לבניין, ולא רק בהתקנים שמוצבים במפות הקומות שלו."):a("מי שקיבל הרשאה לבניין ישלוט רק בהתקנים שמוצבים במפות הקומות שלו. התקנים שמגיעים אליו רק דרך המיפוי ייצאו מההרשאה.");return r`<sw-dialog open heading=${a("לשנות את הרשאת הבניין?")} subheading=${B[s]} data-mapping-reach-confirm @close=${()=>this.pendingReach=null}>
      <div class="msg">${e} ${a("חל רק כשריבוי בניינים פעיל.")}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.pendingReach=null}>${a("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-mapping-reach-apply ?disabled=${this.busy} @click=${()=>{this.pendingReach=null,this.setReach(s)}}>${a("שנה")}</sw-button>
    </sw-dialog>`}renderCheck(){return this.checkOpen?r`<mb-enable-check open @close=${()=>this.checkOpen=!1}
      @enabled=${()=>{this.checkOpen=!1,this.data&&(this.data={...this.data,multi_building:!0}),this.message=a("תצוגת ריבוי הבניינים פעילה במסך הראשי.")}}></mb-enable-check>`:c}renderSwitch(){const s=this.data,e=s.multi_building;return r`<sw-card data-mapping-switch><div class="sw">
      <div class="t"><b>${a("הפעל ריבוי בניינים")}</b>
        <span>${e?a('פעיל: המסך הראשי מציג את האתר לפי בניינים, עם מעבר בין בניינים ו"כבה הכל" לכל בניין.'):a("כבוי: המסך הראשי מציג בניין אחד, בדיוק כמו היום. אפשר להכין את המיפוי כבר עכשיו - שום דבר לא משתנה במסך הראשי עד שמפעילים.")}</span>
        ${s.can_toggle?c:r`<span class="muted">${a("רק מי שמנהל את התוכן של כל האתרים יכול להפעיל או לכבות.")}</span>`}
        <span class="state ${e?"on":""}" data-mapping-switch-state=${e?"on":"off"}>${e?a("פעיל"):a("כבוי")}</span></div>
      <sw-toggle .checked=${S(e)} label=${a("ריבוי בניינים")} labelHidden data-mapping-toggle ?disabled=${!s.can_toggle||this.busy} @change=${us(e,()=>void this.toggleMulti())}></sw-toggle>
    </div></sw-card>`}renderHealth(s){return p.healthCard?p.healthCard(this,s):c}get mapping(){return this.data}reload(){return this.load()}showError(s){this.error=s}willUpdate(){!this.assistant||this.assistantReady||Bs().then(()=>this.assistantReady=!0,s=>{this.assistant=null,this.error=g(s)})}openAssistant(s){this.assistant={start:s,advanced:!1}}renderBuildings(s){const e=this.data,t=e.versions.length>0;return r`<sw-card heading=${a("הבניינים")} subheading=${t?a("לפי המיפוי של גרסה {n}",{n:e.versions[0].number}):a("עדיין לא הוחל מיפוי - כך האשף היה קורא את השמות")} data-mapping-buildings>
      <div class="rows">
        ${s.buildings.filter(n=>n.target.t==="b").map(n=>{const i=n.target.t==="b"&&e.buildings.find(o=>o.id===n.target.id)?.is_shared;return r`<div class="row"><span class="g ${i?"sh":""}"><sw-icon name=${i?"sparkle":"building"} size=${16}></sw-icon></span>
            <span class="t"><b>${this.bName(n.target)}</b><span>${a("{n} קומות",{n:n.floors})} · ${a("{n} אזורים",{n:n.areas})}${n.tokens.length?` · ${n.tokens.map(o=>`"${o}"`).join(", ")}`:""}${n.manual?` · ${a("{n} החלטות ידניות",{n:n.manual})}`:""}</span></span></div>`})}
        <div class="row"><span class="g un">?</span><span class="t"><b>${a("לא משויך")}</b><span>${a("{n} קומות",{n:s.unassigned.floors})} · ${a("{n} אזורים",{n:s.unassigned.areas})}${s.open?` · ${a("{n} מחכים להחלטה",{n:s.open})}`:""}</span></span>
          ${s.open?r`<sw-button size="sm" data-mapping-decide @click=${()=>this.assistant={start:"decide",advanced:!1}}>${a("החלט עכשיו")}</sw-button>`:c}</div>
      </div></sw-card>`}renderVersions(){const s=this.data,e=t=>{const n=new Date(t);return Number.isNaN(n.getTime())?t:n.toLocaleString(X(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})};return r`<sw-card heading=${a("גרסאות")} subheading=${a("חזרה לגרסה ישנה יוצרת גרסה חדשה עם התוכן שלה. שום דבר לא נמחק.")} data-mapping-versions>
      ${s.versions.length?r`<div class="rows">${s.versions.slice(0,8).map(t=>r`<div class="row vr ${t.current?"cur":""}" data-mapping-version=${t.number}>
            <span class="k">${t.number}</span>
            <span class="t"><b>${a("גרסה {n}",{n:t.number})}${t.current?` · ${a("נוכחית")}`:""}</b><span>${e(t.created_at)}${t.by?` · ${t.by}`:""} · ${Us[t.kind]}${t.restored_from?` ${t.restored_from}`:""}</span></span>
            ${t.current?r`<span class="pill">${a("פעילה")}</span>`:r`<sw-button size="sm" icon="history" data-mapping-restore=${t.number} @click=${()=>this.confirmRestore=t}>${a("חזרה לגרסה זו")}</sw-button>`}</div>`)}</div>`:r`<div class="msg">${a('אין עדיין גרסאות. כל "החל" באשף יוצר גרסה.')}</div>`}
    </sw-card>`}renderSettings(){const s=this.data,e=t=>r`<div class="set" data-mapping-setting=${t}>
      <span class="l">${z[t].label}</span><span class="h">${z[t].hint}</span>
      <sw-segmented label=${z[t].label} value=${String(s.settings[t])}
        @change=${n=>{const i=U[t].find(o=>String(o)===n.detail.value);i!==void 0&&this.setSetting(t,i)}}
        .options=${U[t].map(n=>({value:String(n),label:z[t].options[n],attrs:{"data-mapping-option":String(n)}}))}></sw-segmented></div>`;return r`<sw-card heading=${a("איך המיפוי מתנהג")} data-mapping-settings>${e("floor_inherit")}${e("auto_insert")}${e("new_token")}${this.renderReach()}${this.renderAreaRule()}${this.renderAreaRuleDoors()}${this.renderReview()}${this.renderFilter()}</sw-card>`}renderReach(){const s=this.data,e=s.building_reach??"map_and_mapping",t=s.can_set_reach===!0&&!this.busy;return r`<div class="set" data-mapping-setting="building_reach">
      <span class="l">${a("הרשאת בניין לפי")}</span>
      <span class="h">${e==="map_and_mapping"?a("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו, וגם בהתקנים שהאזור שלהם ממופה לבניין."):a("מי שקיבל הרשאה לבניין שולט בהתקנים שמוצבים במפות הקומות שלו בלבד.")} ${a("חל רק כשריבוי בניינים פעיל.")}${s.can_set_reach?"":` ${a("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${a("הרשאת בניין לפי")} value=${e} ?disabled=${!t} @change=${n=>{const i=n.detail.value;i!==e&&(this.pendingReach=i)}}
        .options=${ms.map(n=>({value:n,label:B[n],attrs:{"data-mapping-option":n}}))}></sw-segmented></div>`}renderAreaRule(){const s=this.data,e=s.area_rule??"map",t=s.can_set_reach===!0&&!this.busy,n={map:a("הסימון במפה"),area:a("האזור")},i=a("התקן שמסומן בקומה מותרת, והאזור שלו חסום");return r`<div class="set" data-mapping-setting="area_rule">
      <span class="l">${i}</span>
      <span class="h">${e==="map"?a("הסימון במפה קובע: מי שהקומה מותרת לו רואה את ההתקן ומפעיל אותו לפי ההרשאות."):a("האזור קובע: מי שהאזור חסום לו לא רואה את ההתקן, גם כשהוא מסומן בקומה שמותרת לו.")}${s.can_set_reach?"":` ${a("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${i} .value=${S(e)} ?disabled=${!t} @change=${o=>void this.setAreaRule(o.detail.value)}
        .options=${gs.map(o=>({value:o,label:n[o],attrs:{"data-mapping-option":o}}))}></sw-segmented></div>`}renderAreaRuleDoors(){const s=this.data;if((s.area_rule??"map")!=="map"||!s.area_rule_doors||!s.multi_building||s.building_reach==="map")return c;const e=s.area_rule_doors,t=s.can_set_reach===!0&&!this.busy,n={area:a("האזור"),map:a("הסימון במפה")},i=a("פתיחת דלתות ומנעולים כאלה");return r`<div class="set" data-mapping-setting="area_rule_doors">
      <span class="l">${i}</span>
      <span class="h">${e==="area"?a("האזור קובע: דלתות ומנעולים שהאזור החסום סגר למשתמש נשארים סגורים לו."):a("הסימון במפה קובע: מי שהקומה מותרת לו פותח גם דלתות ומנעולים, לפי ההרשאות.")}</span>
      <sw-segmented label=${i} .value=${S(e)} ?disabled=${!t} @change=${o=>void this.setAreaRuleDoors(o.detail.value)}
        .options=${["area","map"].map(o=>({value:o,label:n[o],attrs:{"data-mapping-option":o}}))}></sw-segmented></div>`}async setAreaRuleDoors(s){if(!this.data||this.busy||this.data.area_rule_doors===s)return;if(!await C({heading:a("לשנות מי פותח את הדלתות האלה?"),body:s==="map"?a("דלתות ומנעולים שהאזור החסום סגר ייפתחו למי שהקומה מותרת לו, לפי ההרשאות שלו."):a("דלתות ומנעולים שהאזור החסום סוגר ייסגרו שוב למשתמש, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:a("שנה"),cancelLabel:a("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await ws(s);this.data={...this.data,area_rule_doors:t.mode},this.message=a("ההגדרה נשמרה.")}catch(t){this.error=g(t)}finally{this.busy=!1}}async setAreaRule(s){if(!this.data||this.busy||(this.data.area_rule??"map")===s)return;if(!await C({heading:a("לשנות מה קובע לגבי ההתקנים האלה?"),body:s==="map"?a("מי שהקומה מותרת לו יראה ויפעיל גם התקנים שהאזור שלהם חסום לו, אם הם מסומנים בקומה."):a("התקנים שהאזור שלהם חסום למשתמש ייצאו מההרשאה שלו, גם כשהם מסומנים בקומה שמותרת לו."),confirmLabel:a("שנה"),cancelLabel:a("ביטול")})||!this.data){this.requestUpdate();return}this.busy=!0,this.message="";try{const t=await fs(s);this.data={...this.data,area_rule:t.mode},this.message=a("ההגדרה נשמרה.")}catch(t){this.error=g(t)}finally{this.busy=!1}}renderReview(){const s=this.data,e=s.review_mode??"required",t=s.can_set_review===!0&&!this.busy,n={required:a("חובה"),skip:a("לדלג")};return r`<div class="set" data-mapping-setting="review">
      <span class="l">${a("בדיקה לפני הפעלת ריבוי בניינים")}</span>
      <span class="h">${e==="required"?a("לפני ההפעלה מוצגת בדיקה של המיפוי ושל ההרשאות שישתנו, ורק אחריה אפשר להפעיל."):a("ההפעלה מיידית, בלי בדיקה. תוצאות הבדיקה נרשמות ביומן הפעולות.")}${s.can_set_review?"":` ${a("רק מנהל מערכת יכול לשנות.")}`}</span>
      <sw-segmented label=${a("בדיקה לפני הפעלת ריבוי בניינים")} value=${e} ?disabled=${!t} @change=${i=>void this.setReviewMode(i.detail.value)}
        .options=${Es.map(i=>({value:i,label:n[i],attrs:{"data-mapping-option":i}}))}></sw-segmented></div>`}renderFilter(){const s=this.data,e=s.filter_mode??"on",t=(s.can_set_filter??s.can_toggle)===!0&&!this.busy,n={on:a("מוצג"),off:a("מוסתר")};return r`<div class="set" data-mapping-setting="filter">
      <span class="l">${a("סינון לפי בניין ברשימות")}</span>
      <span class="h">${e==="on"?a("כשריבוי בניינים פועל, מוני החשמל, התזמונים, החדרים המשותפים, חיפוש ההתקנים בעורך התוכנית, החיפוש הכללי, ובממשק הביתי גם לוח ההודעות והחדרים המשותפים, מציעים בחירת בניין. רק תצוגה: זה לא משנה מי רואה מה."):a("הרשימות מוצגות לכל האתר, בלי בחירת בניין.")}</span>
      <sw-segmented label=${a("סינון לפי בניין ברשימות")} value=${e} ?disabled=${!t} @change=${i=>void this.setFilter(i.detail.value)}
        .options=${As.map(i=>({value:i,label:n[i],attrs:{"data-mapping-option":i}}))}></sw-segmented></div>`}async setFilter(s){if(!(!this.data||this.busy||(this.data.filter_mode??"on")===s)){this.busy=!0,this.message="";try{const e=await Ds(s);this.data={...this.data,filter_mode:e.mode},this.message=a("הגדרת הסינון לפי בניין עודכנה.")}catch(e){this.error=g(e)}finally{this.busy=!1}}}async setReviewMode(s){if(!(!this.data||this.busy||(this.data.review_mode??"required")===s)){this.busy=!0,this.message="";try{const e=await Fs(s);this.data={...this.data,review_mode:e.mode},this.message=a("ההגדרה של הבדיקה לפני ההפעלה עודכנה.")}catch(e){this.error=g(e)}finally{this.busy=!1}}}async setReach(s){if(!(!this.data||this.busy||this.data.building_reach===s)){this.busy=!0,this.message="";try{const e=await bs(s);this.data={...this.data,building_reach:e.mode},this.message=a("הרשאת הבניין עודכנה.")}catch(e){this.error=g(e)}finally{this.busy=!1}}}renderRestoreDialog(){const s=this.confirmRestore;return s?r`<sw-dialog open heading=${a("חזרה לגרסה {n}",{n:s.number})} subheading=${a("המיפוי יחזור לשורות של הגרסה הזו")} @close=${()=>this.confirmRestore=null}>
      <div class="msg">${a("תיווצר גרסה חדשה עם התוכן של גרסה {n}. הגרסה הנוכחית נשמרת ואפשר לחזור אליה. בניינים וקומות שנוצרו לא יימחקו, ושום דבר לא משתנה במערכת הבית.",{n:s.number})}</div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.confirmRestore=null}>${a("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="history" data-mapping-restore-confirm ?disabled=${this.busy} @click=${()=>void this.restore(s)}>${a("חזרה לגרסה {n}",{n:s.number})}</sw-button>
    </sw-dialog>`:c}renderSingle(){const s=this.data,e=s.buildings[0];return r`<sw-card heading=${e?e.name:a("בניין אחד")} subheading=${a("באתר יש בניין אחד: כל קומה מקושרת לקומה במערכת הבית בנפרד")} data-mapping-single style="margin-block-start:16px">
      <div class="rows">${this.singleFloors.map(t=>r`<div class="row"><span class="g"><sw-icon name="floor" size=${16}></sw-icon></span>
          <span class="t"><b>${t.name}</b><span>${s.links.floors.filter(n=>n.floor_id===t.id).length?a("מקושרת"):a("לפי המפלס או השם")}</span></span>
          <sw-button size="sm" icon="link" data-mapping-floor-link=${t.id} @click=${()=>void this.openFloor(t)}>${a("קישור למערכת הבית")}</sw-button></div>`)}</div>
      <div class="head" style="margin:14px 0 0"><p>${a("יש לכם כמה בניינים באותה מערכת בית? האשף יזהה אותם לפי השמות וייצור אותם.")}</p>
        <sw-button variant="ghost" icon="play" data-mapping-open @click=${()=>{this.forceFull=!0,this.assistant={start:"mark",advanced:!1}}}>${a("פתח את אשף המיפוי")}</sw-button></div>
    </sw-card>`}async openFloor(s){this.xs=await vs(),this.floorDialog=s}renderFloorDialog(){const s=this.floorDialog;return s?r`<sw-floor-home-link .floor=${s} .floors=${this.singleFloors} .floorNames=${new Map(this.singleFloors.map(e=>[e.id,e.name]))} .tree=${this.xs?.tree??null} .links=${this.xs?.links??null}
      singleBuilding ?demo=${!R()} @close=${()=>this.floorDialog=null}
      @saved=${e=>{this.floorDialog=null,this.xs&&(this.xs={...this.xs,links:e.detail.links}),this.load()}}></sw-floor-home-link>`:c}};p.styles=G`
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
  `;p.healthCard=null;m([V({type:Boolean})],p.prototype,"compact",2);m([d()],p.prototype,"data",2);m([d()],p.prototype,"error",2);m([d()],p.prototype,"forbidden",2);m([d()],p.prototype,"busy",2);m([d()],p.prototype,"assistant",2);m([d()],p.prototype,"assistantReady",2);m([d()],p.prototype,"confirmRestore",2);m([d()],p.prototype,"floorDialog",2);m([d()],p.prototype,"singleFloors",2);m([d()],p.prototype,"xs",2);m([d()],p.prototype,"message",2);m([d()],p.prototype,"forceFull",2);m([d()],p.prototype,"checkOpen",2);m([d()],p.prototype,"pendingReach",2);p=m([P("system-mapping")],p);const I=s=>s.buildings.map(e=>({id:e.id,name:e.name,shared:e.is_shared}));async function Q(s,e,t){const n=O(s.mapItems,s.parsed,{buildings:I(s),settings:s.settings}),i=new Set(e.map(W)),o=xs(zs(s.mapItems,n,I(s),s.ourFloors,s.links,s.parsed.levels),i);return(await Rs(s.site.id,{state:s.parsed,revision:s.revision,plan:{...o,items:[...i]},kind:t,summary:{confirmed:i.size}})).version}function Hs(s,e){const n=O(s.mapItems,s.parsed,{buildings:I(s),settings:s.settings}).get(W(e))?.to;return!n||n.t==="none"?"":n.t==="new"?n.name:s.buildings.find(i=>i.id===n.id)?.name??""}function Vs(s){const e=I(s),t=O(s.mapItems,s.parsed,{buildings:e,settings:s.settings});return _s(s.mapItems,t,s.parsed,e,s.haLabels)}function T(s){return r`<span data-mapping-label-coverage>${$s(Vs(s))}</span>`}let F=!1;async function Ks(s){const e=s.mapping;if(R()||!e||F||e.settings.auto_insert!=="on"||!e.seen)return;const t=ks(e);if(t.ready.length){F=!0;try{await Q(e,t.ready,"auto"),await s.reload()}catch{F=!1}}}function Xs(s){const e=ys(s);return e?r`<div class="health ok" role="status" data-mapping-auto-notice><sw-icon name="sparkle" size=${22}></sw-icon><div class="t"><b>${e}</b><span>${f("לפי הסימונים והכללים השמורים, בגרסה {number}. אפשר לחזור לגרסה קודמת בכל רגע.",{number:s.versions[0].number})}</span></div></div>`:c}function Ws(s,e){const t=s.mapping;return t?t.seen?r`${Xs(t)}${Qs(s,t,e)}`:r`<div class="health ok" data-mapping-health="labels"><sw-icon name="info" size=${22}></sw-icon><div class="t"><b>${f("תוויות ממערכת הבית")}</b>${T(t)}</div></div>`:c}function Qs(s,e,t){if(!t.fresh.length)return r`<div class="health ok" data-mapping-health="ok"><sw-icon name="check" size=${22}></sw-icon><div class="t"><b>${f("המיפוי מעודכן")}</b><span>${f("כל השמות במערכת הבית מוכרים מאז ההחלה האחרונה.")}</span>${T(e)}</div></div>`;e.settings.auto_insert==="on"&&t.ready.length&&Ks(s);const n=t.ready.slice(0,2).map(h=>f('"{name}" ← {where}',{name:h.name,where:Hs(e,h)})).join(", "),i=t.open.slice(0,2).map(h=>`"${h.name}"`).join(", "),o=t.fresh.length;return r`<div class="health" data-mapping-health="fresh"><sw-icon name="warning" size=${22}></sw-icon>
    <div class="t"><b data-mapping-health-count>${o===1?f("{n} שם חדש במערכת הבית",{n:o}):f("{n} שמות חדשים במערכת הבית",{n:o})}</b>
      <span>${t.ready.length?`${f("לפי הסימון: {sample}",{sample:n})}${t.ready.length>2?f(" ועוד {n}",{n:t.ready.length-2}):""}. `:""}${t.open.length?`${i}${t.open.length>2?f(" ועוד {n}",{n:t.open.length-2}):""}${f(" - צריך החלטה.")}`:""}</span>${T(e)}</div>
    ${t.ready.length?r`<sw-button size="sm" variant="primary" icon="check" data-mapping-confirm @click=${async h=>{const $=h.currentTarget;$.disabled=!0;try{await Q(e,t.ready,"confirm"),await s.reload()}catch(Y){$.disabled=!1,Ys(s,Y)}}}>${f("אשר {length}",{length:t.ready.length})}</sw-button>`:c}
    ${t.open.length?r`<sw-button size="sm" data-mapping-health-decide @click=${()=>s.openAssistant("decide")}>${t.open.length===1?f('החלט על "{name}"',{name:t.open[0].name}):f("החלט על {length}",{length:t.open.length})}</sw-button>`:c}
  </div>`}function Ys(s,e){s.showError(g(e))}p.healthCard=Ws;
