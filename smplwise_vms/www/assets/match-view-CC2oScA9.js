import{n as f,o as u,E as m,A as d,b as i,hm as w,hn as b,q as $}from"./index-BK3WaSAh.js";import{r as y}from"./residents-styles-NjixlFka.js";import{t}from"./customer-card-BLVcJoed.js";import{C as g}from"./base-CPlQzstg.js";import{c as x}from"./styles-Dk6mNB7g.js";import{r as v,o as p,d as k}from"./words-BHtRbd8c.js";var z=Object.defineProperty,_=Object.getOwnPropertyDescriptor,h=(s,e,a,r)=>{for(var o=r>1?void 0:r?_(e,a):e,c=s.length-1,n;c>=0;c--)(n=s[c])&&(o=(r?n(e,a,o):n(o))||o);return r&&o&&z(e,a,o),o};const C=s=>s.person?s.sure?"sure":"look":"none";let l=class extends g{constructor(){super(...arguments),this.group="sure",this.off=new Set,this.proposals=[],this.busy=!1,this.problem="",this.chosen="",this.open=!1,this.answered=null}get followed(){return!!this.answered&&!this.proposals.some(s=>this.answered?.ids.includes(s.id))}willUpdate(s){if(s.has("problem")&&this.problem&&(this.answered=null),!this.answered||!this.followed)return;const e=this.rows(this.group);this.chosen=e[Math.min(this.answered.at,e.length-1)]?.id??""}updated(){if(super.updated(),!this.followed)return;this.answered=null;const s=[...this.renderRoot.querySelectorAll("[data-pair] > .well")];(s.find(e=>e.parentElement?.dataset.pair===this.chosen)??s[0]??this.renderRoot.querySelector("#pairs"))?.focus()}rows(s){return this.proposals.filter(e=>C(e)===s)}flip(s){const e=new Set(this.off);e.has(s)?e.delete(s):e.add(s),this.off=e}answer(s,e){this.open=!1,this.answered={ids:s,at:this.rows(this.group).findIndex(a=>s.includes(a.id))},this.say("match-answer",{ids:s,same:e})}card(s,e){this.open=!1,this.say("match-card",{id:s,unit:e})}row(s,e){const a=this.group==="sure";return i`<div class="pair" role="listitem" data-pair=${s.id}>
      ${a?i`<sw-checkbox label=${t("לאשר את {name}",{name:s.customer.name})} .labelHidden=${!0} .checked=${!this.off.has(s.id)} @change=${()=>this.flip(s.id)}></sw-checkbox>`:d}
      <button type="button" class="well" aria-current=${s.id===e?"true":"false"} @click=${()=>{this.chosen=s.id,this.open=this.layout==="phone"}}>
        <span class="tx"><b title=${s.customer.name}>${s.customer.name}</b><small>${t("לקוח {n}",{n:s.customer.number})}</small></span>
        <sw-icon name="link" size="17"></sw-icon>
        <span class="tx">${s.person?i`<b title=${s.person}>${s.person}</b><small>${s.unit}</small>`:i`<b>${t("לא נמצא דייר")}</b><small>${t("אפשר לבחור יחידה")}</small>`}</span>
        <span class="why">${s.reasons.map(r=>i`<span class="tag ${a?"ok":"warn"}">${v(r)}</span>`)}</span>
      </button></div>`}details(s){const e={name:t("שם"),phone:t("טלפון"),email:t("דוא״ל"),tax_id:t("מספר עוסק"),address:t("כתובת")};return i`${s.adds?.length?i`<li data-adds><sw-icon name="plus" size="16"></sw-icon><span>${t("יתווסף ללקוח החשבונות: {fields}.",{fields:s.adds.map(a=>e[a]??a).join(", ")})}</span></li>`:d}
      ${(s.differs??[]).map(a=>i`<li data-differs=${a.field}><sw-icon name="warning" size="16"></sw-icon><span>${t("{field}: אצל לקוח החשבונות {bills}, אצל הדייר {residents}. יישאר {bills}.",{field:e[a.field]??a.field,bills:p(a.bills),residents:p(a.residents)})}</span></li>`)}`}detail(s){return i`<ul class="facts">
        ${s.person?i`<li><sw-icon name="link" size="16"></sw-icon><span>${s.from?t("{customer} ו{person} יהיו לקוח אחד: {unit}, מ־{from}.",{customer:p(s.customer.name),person:p(s.person),unit:p(s.unit),from:k(s.from)}):t("{customer} ו{person} יהיו לקוח אחד: {unit}.",{customer:p(s.customer.name),person:p(s.person),unit:p(s.unit)})}</span></li>
          <li><sw-icon name="list" size="16"></sw-icon><span>${s.bills?t("{n} חשבונות יופיעו בכרטיס הלקוח. שום חשבון לא משתנה.",{n:s.bills}):t("כל החשבונות שלו יופיעו בכרטיס הלקוח. שום חשבון לא משתנה.")}</span></li>
          ${this.details(s)}
          ${s.before?i`<li><sw-icon name="lock" size="16"></sw-icon><span>${t("לפני כן היה שם לקוח אחר: {name}. החשבונות והפניות שלו נשארים בכרטיס נפרד ולא יוצגו לדייר הנוכחי.",{name:p(s.before)})}</span></li>`:d}
          <li><sw-icon name="phone" size="16"></sw-icon><span>${t("הדייר לא רואה חשבונות באפליקציה עד שתפעילו זאת.")}</span></li>`:i`<li><sw-icon name="search" size="16"></sw-icon><span>${t("לא נמצא דייר עם אותו שם, טלפון או יחידה. אפשר לבחור יחידה, או להשאיר את הלקוח בלי יחידה.")}</span></li>`}
      </ul><span class="sp"></span>
      <div class="keys">${s.person?i`<button type="button" class="pill primary" ?disabled=${this.busy} data-same @click=${()=>this.answer([s.id],!0)}><sw-icon name="check" size="16"></sw-icon>${t("אותו לקוח")}</button><button type="button" class="pill" ?disabled=${this.busy} data-other @click=${()=>this.answer([s.id],!1)}>${t("לא אותו לקוח")}</button>`:i`<button type="button" class="pill primary" ?disabled=${this.busy} data-pick-unit @click=${()=>this.card(s.id,!0)}>${t("בחירת יחידה")}</button><button type="button" class="pill" ?disabled=${this.busy} data-no-unit @click=${()=>this.card(s.id,!1)}>${t("בלי יחידה")}</button>`}</div>`}render(){const s=w("customers.match",b),e=s.some(n=>n.id===this.group)?this.group:s[0]?.id??"sure",a=this.rows(e),r=a.filter(n=>!this.off.has(n.id)),o=a.find(n=>n.id===this.chosen)??a[0],c=this.layout==="phone";return i`
      <div class="bar">
        ${this.partTabs("customers.match",t("קבוצה"),s.map(n=>({...n,pill:String(this.rows(n.id).length)})),e,n=>{this.group=n,this.chosen=""},"pairs")}
        ${c?d:i`<span class="muted">${e==="sure"?t("שני פרטים או יותר זהים."):e==="look"?t("רק פרט אחד זהה, או שיש פרט שונה. כדאי להסתכל."):t("לא נמצא אף פרט זהה.")}</span>`}
        <span class="sp"></span>
        ${e==="sure"&&r.length?i`<button type="button" class="pill primary" data-approve-all ?disabled=${this.busy} @click=${()=>this.answer(r.map(n=>n.id),!0)}><sw-icon name="check" size="16"></sw-icon>${t("לאשר {n} מסומנות",{n:r.length})}</button>`:d}
      </div>
      ${this.problem?i`<div class="note-box" role="alert"><sw-icon name="warning" size="16"></sw-icon><span>${this.problem}</span></div>`:d}
      ${a.length?i`<div class="split" id="pairs">
          <section class="panel">${this.list("pairs",a,n=>this.row(n,c?"":o?.id??""))}</section>
          ${!c&&o?i`<section class="panel" data-detail=${o.id}><h2><span class="t">${t("מה יקרה באישור")}</span></h2>${this.detail(o)}</section>`:d}
        </div>
        ${c&&o?i`<sw-dialog .open=${this.open} heading=${t("מה יקרה באישור")} @close=${()=>this.open=!1}>${this.detail(o)}</sw-dialog>`:d}`:i`<section class="panel fill" id="pairs" tabindex="-1">${this.nothingHere("check",this.proposals.length?t("אין מה לאשר בקבוצה הזו."):t("כל הלקוחות כבר מקושרים."))}</section>`}`}};l.styles=[y,x,f`
    .split { flex: 1; min-block-size: 0; display: grid; gap: var(--sw-s-3); grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr); }
    :host([data-layout='mid']) .split { grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); }
    :host([data-layout='phone']) .split { grid-template-columns: minmax(0, 1fr); }
    .pair { display: flex; align-items: center; gap: var(--sw-s-2); }
    .pair .well { flex: 1; display: grid; grid-template-columns: minmax(0, 1fr) var(--sw-s-5) minmax(0, 1fr) minmax(0, 0.9fr); gap: var(--sw-s-3); }
    :host([data-layout='mid']) .pair .well { grid-template-columns: minmax(0, 1fr) var(--sw-s-5) minmax(0, 1fr); }
    :host([data-layout='mid']) .pair .why { display: none; }
    :host([data-layout='phone']) .pair .well { grid-template-columns: minmax(0, 1fr); gap: 0; }
    :host([data-layout='phone']) .pair .well > sw-icon { display: none; }
    :host([data-layout='phone']) .pair .why { margin-block-start: var(--sw-s-1h); }
    :host([data-layout='phone']) .pair .tx + sw-icon + .tx { margin-block-start: var(--sw-s-1h); padding-block-start: var(--sw-s-1h); border-block-start: thin solid var(--sw-border); }
    :host([data-layout='phone']) .bar .primary { flex: 1 1 100%; justify-content: center; }
    .why { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); max-block-size: calc(var(--sw-s-5) * 2 + var(--sw-s-1)); overflow: hidden; }
    .facts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--sw-s-3); }
    .facts li { display: flex; gap: var(--sw-s-2); font-size: var(--sw-fs-base); line-height: 1.45; }
    .facts sw-icon { flex: none; color: var(--sw-text-3); margin-block-start: 0.15em; }
    .keys { display: flex; flex-wrap: wrap; gap: var(--sw-s-2); flex: none; }
    .keys .primary { flex: 1; justify-content: center; }
  `];h([u()],l.prototype,"group",2);h([u()],l.prototype,"off",2);h([m({attribute:!1})],l.prototype,"proposals",2);h([m({type:Boolean})],l.prototype,"busy",2);h([m()],l.prototype,"problem",2);h([m()],l.prototype,"chosen",2);h([u()],l.prototype,"open",2);l=h([$("customer-match-view")],l);
