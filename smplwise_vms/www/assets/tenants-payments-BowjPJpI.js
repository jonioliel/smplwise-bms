import{cx as ee,bb as te,n as J,E as _,a as V,b as n,q as X,be as Z,cc as E,cb as b,J as P,cd as se,bt as ae,bs as ie,bu as re,bc as ne,c as w,z as f,A as d,eB as le,o as u}from"./index-bEJffKqj.js";import"./sw-pager-CShDBd8i.js";import{c as A}from"./confirm-dialog-CGyv08-8.js";import{L as oe,p as C}from"./long-lists-BmlgyRvI.js";import{a as de}from"./tenants-CxSF6KFM.js";import{e as N,i as y,m as z,a as ce,r as k,v as q,c as T,k as L,S as D,p as O,b as S,d as F,f as M,s as pe,g as ue,n as he,h as j,R as me,M as fe,K as B,C as ge,j as we}from"./payments-logic-BXLoNTXY.js";import{r as ve}from"./residents-styles-5yOo0Cqg.js";import"./sw-logo-art-PLtEZJxU.js";const t=ee("msg/tenants-payments",te("en","i18n/msg/tenants-payments","en"));function v(e){switch(e){case"paid":return t("שולם");case"reported":return t("דווח");case"late":return t("באיחור");case"exempt":return t("פטור");case"unpaid":return t("לא שולם");default:return t("לא בדרישה")}}function U(e){switch(e){case"cash":return t("מזומן");case"cheque":return t("צ'ק");case"transfer":return t("העברה בנקאית");case"app":return t("אפליקציית תשלום");case"other":return t("אחר");default:return""}}function x(e){return t(e==="monthly"?"חודשית":"חד-פעמית")}function be(e){switch(e){case"apartment":return t("דירות");case"shop":return t("חנויות");case"office":return t("משרדים");case"storage":return t("מחסנים");case"parking":return t("חניות");case"vacant":return t("פנויות");default:return e}}function K(e){switch(e){case"apartment":return t("דירה");case"shop":return t("חנות");case"office":return t("משרד");case"storage":return t("מחסן");case"parking":return t("חניה");case"vacant":return t("יחידה פנויה");default:return e}}function G(e){return t(e==="kind"?"לפי סוג יחידה":e==="area"?'לפי שטח (מ"ר)':"אותו סכום לכולם")}const $e={byKind:()=>t("לפי סוג יחידה"),perSqm:e=>t('{rate} למ"ר',{rate:e})};function ye(e){switch(e){case"no_amount":return t("אין סכום לסוג הזה");case"no_area":return t("אין שטח");case"zero":return t("אפס אחרי העיגול");case"too_high":return t("גבוה מהמותר");default:return""}}function W(e){return e==="paid"?"ok":e==="reported"?"acc":e==="late"?"bad":""}const ke={late:"color-mix(in srgb, var(--sw-danger) 22%, var(--sw-surface))",unpaid:"var(--sw-surface-3)",reported:"color-mix(in srgb, var(--sw-accent) 26%, var(--sw-surface))",paid:"color-mix(in srgb, var(--sw-success) 30%, var(--sw-surface))",exempt:"transparent"};var xe=Object.defineProperty,_e=Object.getOwnPropertyDescriptor,$=(e,s,a,r)=>{for(var l=r>1?void 0:r?_e(s,a):s,o=e.length-1,i;o>=0;o--)(i=e[o])&&(l=(r?i(s,a,l):i(l))||l);return r&&l&&xe(s,a,l),l};let g=class extends V{constructor(){super(...arguments),this.floors=[],this.name="",this.selected="",this.caption=""}pick(e){this.dispatchEvent(new CustomEvent("unit-pick",{detail:{id:e},bubbles:!0,composed:!0}))}render(){const e=this.floors??[];if(!e.length)return n`<p class="none">${t("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`;const s=e.reduce((a,r)=>a+r.units.length,0);return n`<div class="b" role="group" aria-label=${t("תמונת הבניין לפי מצב התשלום")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${this.caption||t("{f} קומות · {u} יחידות",{f:e.length,u:s})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${e.map(a=>n`<div class="fl" data-floor=${a.id}>
          <span class="fno" title=${a.name}>${a.level}</span>
          ${a.units.length?a.units.map(r=>{const l=r.state,o=t("{label}: {state}",{label:r.label,state:v(l)});return n`<button type="button" class="u" data-unit=${r.id} data-s=${l} aria-current=${r.id===this.selected?"true":"false"} aria-label=${o} title=${o}
                ?disabled=${l==="none"} @click=${()=>l!=="none"&&this.pick(r.id)}><span>${r.label}</span></button>`}):n`<span class="u" data-s="none" aria-hidden="true"></span>`}
        </div>`)}
      </div>
      <div class="ground" aria-hidden="true">${t("קרקע")}</div>
    </div>`}};g.styles=J`
    :host { display: flex; flex-direction: column; min-block-size: 0; min-inline-size: 0; flex: 1; }
    .b { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; }
    .cap { display: flex; align-items: baseline; gap: var(--sw-s-1h); font-size: var(--sw-fs-sm); color: var(--sw-text-2); flex: none; min-inline-size: 0; }
    .cap b { color: var(--sw-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-inline-size: 0; }
    .cap small { white-space: nowrap; }
    .roof { block-size: var(--sw-s-1h); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: var(--sw-r-xs) var(--sw-r-xs) 0 0; background: var(--sw-border-strong); flex: none; }
    .fls { display: flex; flex-direction: column; gap: var(--sw-s-1); flex: 1; min-block-size: 0; justify-content: flex-end; }
    .fl { display: flex; align-items: stretch; gap: var(--sw-s-1); flex: 1 1 0; min-block-size: 0; max-block-size: var(--sw-s-10); }
    .fno { flex: none; inline-size: var(--sw-s-8); display: grid; place-items: center; color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; }
    button { font: inherit; border: 0; padding: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; min-block-size: 0; }
    .u {
      position: relative; flex: 1 1 0; min-inline-size: 0; border-radius: var(--sw-r-sm); background: var(--sw-surface-3); color: var(--sw-text-2);
      font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; display: grid; place-items: center; overflow: hidden; white-space: nowrap;
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
    }
    .u span { overflow: hidden; max-inline-size: 100%; }
    .u:active { transform: scale(0.94); }
    .u:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .u[data-s='paid'] { background: color-mix(in srgb, var(--sw-success) 30%, var(--sw-surface)); color: var(--sw-success-text); }
    .u[data-s='reported'] { background: color-mix(in srgb, var(--sw-accent) 26%, var(--sw-surface)); color: var(--sw-accent-text); }
    .u[data-s='unpaid'] { background: var(--sw-surface-3); color: var(--sw-text); }
    .u[data-s='late'] { background: color-mix(in srgb, var(--sw-danger) 22%, var(--sw-surface)); color: var(--sw-danger-text); }
    .u[data-s='late']::after { content: ''; position: absolute; inset-block-start: 0; inset-inline-end: 0; border-style: solid; border-width: 0 var(--sw-s-2) var(--sw-s-2) 0; border-color: transparent var(--sw-danger) transparent transparent; }
    .u[data-s='exempt'] { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); color: var(--sw-text-3); }
    .u[data-s='none'] { background: var(--sw-surface-2); color: var(--sw-text-3); opacity: 0.5; cursor: default; }
    .u[aria-current='true'] { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-surface), 0 0 0 calc(var(--sw-focus-w) * 2) var(--sw-heading); z-index: 1; }
    .ground { flex: none; display: grid; place-items: center; block-size: var(--sw-s-4); margin-inline-start: calc(var(--sw-s-8) + var(--sw-s-1)); border-radius: 0 0 var(--sw-r-xs) var(--sw-r-xs); background: var(--sw-surface-3); color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .none { margin: auto; color: var(--sw-text-2); font-size: var(--sw-fs-sm); text-align: center; }
    @media (hover: hover) and (pointer: fine) {
      .u:not([data-s='none']):hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); }
    }
  `;$([_({attribute:!1})],g.prototype,"floors",2);$([_()],g.prototype,"name",2);$([_()],g.prototype,"selected",2);$([_()],g.prototype,"caption",2);g=$([X("tenants-payments-picture")],g);const Y=e=>Z("tenants/charges"+E(e)),Ee=(e,s)=>Z(b`tenants/charges/${e}`+(s?E({period:s}):"")),Pe=e=>P("tenants/charges",e),Ie=(e,s,a)=>P(b`tenants/charges/${e}/units/${s}/mark`,a),ze=(e,s)=>P(b`tenants/charges/${e}/close`,{revision:s}),Te=(e,s)=>se(b`tenants/charges/${e}`+E({revision:s}));async function Le(e,s,a){const r=await ae(b`tenants/charges/${e}/export`+E({period:s,lang:a}));ie(r.blob,re(r.headers.get("Content-Disposition"),`payments-${s}.csv`))}const H=e=>P("tenants/charges/preview",e);var Oe=Object.defineProperty,Se=Object.getOwnPropertyDescriptor,p=(e,s,a,r)=>{for(var l=r>1?void 0:r?Se(s,a):s,o=e.length-1,i;o>=0;o--)(i=e[o])&&(l=(r?i(s,a,l):i(l))||l);return r&&l&&Oe(s,a,l),l};const Q=6,Fe=5,R=8;let c=class extends V{constructor(){super(...arguments),this.list=null,this.off=!1,this.loadError="",this.buildingId="",this.filter="open",this.listPage=1,this.chargeId="",this.detail=null,this.detailError="",this.unitId="",this.attentionPage=1,this.step="building",this.means="",this.reference="",this.markError="",this.markFields=[],this.busy=!1,this.notice="",this.newOpen=!1,this.form=N(y()),this.formErrors={},this.formRefusal=null,this.formMessage="",this.structure=null,this.newStep="form",this.preview=null,this.previewPage=1,this.lists=new oe(this,()=>{this.listPage=1,this.attentionPage=1,this.loadList()}),this.noticeTimer=0,this.seq={list:0,detail:0}}connectedCallback(){super.connectedCallback(),this.loadList()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.noticeTimer)}textLang(){return ne(["en"])}money(e,s){return z(s,e.currency,this.textLang())}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}async loadList(){const e=++this.seq.list;this.loadError="";const s=C(this.lists.paged,Q,100);try{let a=await Y({building_id:this.buildingId||void 0,state:this.filter,offset:this.lists.paged?(this.listPage-1)*s:0,limit:Math.min(s,100)});if(e!==this.seq.list||!this.buildingId&&a.buildings.length&&(this.buildingId=a.buildings[0].id,a.buildings.length>1&&(a=await Y({building_id:this.buildingId,state:this.filter,offset:0,limit:Math.min(s,100)})),e!==this.seq.list))return;this.off=!1,this.list=a,a.charges.some(l=>l.id===this.chargeId)||await this.pickCharge(a.charges[0]?.id??"")}catch(a){if(e!==this.seq.list)return;if(a instanceof w&&a.status===404){if(this.buildingId){this.buildingId="",this.loadList();return}this.off=!0}else this.loadError=f(a)}}async pickCharge(e,s){const a=++this.seq.detail;if(e!==this.chargeId&&(this.unitId="",this.attentionPage=1,this.resetMark()),this.chargeId=e,this.detailError="",!e){this.detail=null;return}s||(this.detail=null);try{const r=await Ee(e,s);if(a!==this.seq.detail)return;this.detail=r,this.unitId&&!r.rows.some(l=>l.unit_id===this.unitId)&&(this.unitId="")}catch(r){a===this.seq.detail&&(this.detailError=f(r))}}async refresh(){await Promise.all([this.loadList(),this.chargeId?this.pickCharge(this.chargeId,this.detail?.period):Promise.resolve()])}pickBuilding(e){this.buildingId=e,this.listPage=1,this.chargeId="",this.detail=null,this.loadList()}pickUnit(e){e!==this.unitId&&this.resetMark(),this.unitId=e,this.step="unit"}resetMark(){this.means="",this.reference="",this.markError="",this.markFields=[]}async mark(e,s){const a=this.detail;if(!(!a||this.busy)){if(this.markError="",this.markFields=[],s==="paid"){const r=[...this.means?[]:["means"],...this.reference.trim()?[]:["reference"]];if(r.length){this.markFields=r,this.markError=t("אישור תשלום צריך אמצעי תשלום ואסמכתה.");return}}this.busy=!0;try{await Ie(a.charge.id,e.unit_id,ce(e,s,this.means,this.reference));const r=t("{unit} {label}",{unit:t("יחידה"),label:e.unit_label});this.say(s==="paid"?t("{unit} סומנה כשולמה.",{unit:r}):s==="exempt"?t("{unit} סומנה כפטורה.",{unit:r}):t('{unit} חזרה ל"לא שולם".',{unit:r})),this.resetMark(),await this.refresh()}catch(r){const l=r instanceof w?k(r.status,r.body.code,r.body.details):null;this.markFields=l?.fields??[],this.markError=l?.key==="charge_moved"?t("השורה השתנתה בינתיים. הנתונים נטענו מחדש - נסו שוב."):l?.key==="means_reference"?t("אישור תשלום צריך אמצעי תשלום ואסמכתה."):l?.key==="card_like"?t("האסמכתה נראית כמו מספר כרטיס או חשבון. כתבו מספר קבלה או אסמכתה קצרה."):l?.key==="forbidden"?t("אין לכם הרשאה לסמן תשלומים בבניין הזה."):f(r),l?.key==="charge_moved"&&this.refresh()}finally{this.busy=!1}}}async closeDemand(){const e=this.detail?.charge;if(!(!e||!await A({heading:t("סגירת דרישת התשלום"),body:t('"{title}" תיסגר: היא תרד מהעמוד של הדיירים ולא ייפתחו לה תקופות חדשות. השורות נשמרות לרישום.',{title:e.title}),confirmLabel:t("סגירה"),danger:!0})))try{await ze(e.id,e.revision),this.say(t('הדרישה "{title}" נסגרה.',{title:e.title})),await this.refresh()}catch(a){const r=a instanceof w?k(a.status,a.body.code,a.body.details):null;this.detailError=r?.key==="charge_moved"||r?.key==="charge_closed"?t("הדרישה השתנתה בינתיים. הנתונים נטענו מחדש."):f(a),this.refresh()}}async deleteDemand(){const e=this.detail?.charge;if(!(!e||!this.detail?.can_delete||!await A({heading:t("מחיקת דרישת התשלום"),body:t('"{title}" תימחק עם כל השורות שלה. אף אחד עוד לא שילם, לא דיווח ולא קיבל פטור. לא ניתן לבטל את המחיקה.',{title:e.title}),confirmLabel:t("מחיקה"),danger:!0})))try{await Te(e.id,e.revision),this.say(t('הדרישה "{title}" נמחקה.',{title:e.title})),this.chargeId="",this.detail=null,await this.loadList()}catch(a){const r=a instanceof w?k(a.status,a.body.code,a.body.details):null;this.detailError=r?.key==="has_payments"?t("לדרישה יש כבר תשלום, פטור או דיווח, ולכן אפשר רק לסגור אותה."):r?.key==="charge_moved"?t("הדרישה השתנתה בינתיים. הנתונים נטענו מחדש."):f(a),this.refresh()}}async exportPeriod(){const e=this.detail;if(e)try{await Le(e.charge.id,e.period,this.textLang())}catch(s){this.detailError=f(s)}}async openNew(){if(this.form=N(y()),this.formErrors={},this.formRefusal=null,this.formMessage="",this.newStep="form",this.preview=null,this.newOpen=!0,this.structure?.building_id!==this.buildingId){this.structure=null;try{this.structure=await de(this.buildingId)}catch(e){this.formMessage=f(e)}}}setForm(e){this.form={...this.form,...e};const s=Object.keys(e).map(a=>a==="amount"?"amount_minor":a==="kindAmounts"?"kind_amounts":a==="rate"?"area_rate_minor":a==="scope"||a==="floors"||a==="units"||a==="kinds"?"audience":a);if(s.some(a=>a in this.formErrors)){const a={...this.formErrors};for(const r of s)delete a[r];this.formErrors=a}}formRefused(e){const s=e instanceof w?k(e.status,e.body.code,e.body.details):null;return this.formRefusal=s,this.formMessage=s?.key==="card_like"?t("הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום."):s?.key==="date_window"?t("תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון."):s?.key==="link"?t("הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת."):s?.key==="split_units"?t("יש יחידות שאי אפשר לחשב להן סכום. הן מסומנות בתצוגה המקדימה."):f(e),s}async previewNew(){const e=q(this.form,y());if(this.formErrors=e,this.formRefusal=null,this.formMessage="",!(Object.keys(e).length||this.busy)){this.busy=!0;try{this.preview=await H(T(this.buildingId,this.form)),this.previewPage=1,this.newStep="preview"}catch(s){this.formRefused(s)}finally{this.busy=!1}}}async saveNew(){const e=q(this.form,y());if(this.formErrors=e,this.formRefusal=null,this.formMessage="",Object.keys(e).length){this.newStep="form";return}if(!(this.busy||!this.preview||this.preview.problems>0)){this.busy=!0;try{const s=await Pe(T(this.buildingId,this.form));this.newOpen=!1,this.say(t('הדרישה "{title}" נפתחה ל-{n} יחידות.',{title:s.charge.title,n:s.charge.counts.total})),this.filter=this.filter==="closed"?"open":this.filter,this.listPage=1,this.chargeId=s.charge.id,await this.loadList(),await this.pickCharge(s.charge.id)}catch(s){this.formRefused(s)?.key==="split_units"?H(T(this.buildingId,this.form)).then(a=>{this.preview=a,this.previewPage=1},()=>{}):this.newStep="form"}finally{this.busy=!1}}}kpis(){const e=this.detail;if(!e)return d;const s=L(e.counts),a={late:"var(--sw-danger)",unpaid:"var(--sw-text-3)",reported:"var(--sw-accent)",paid:"var(--sw-success)",exempt:"var(--sw-unknown)"};return n`<div class="kpis" role="group" aria-label=${t("מצב הגבייה")}>
      ${D.map(r=>n`<div class="kpi" data-kpi=${r} style="--c:${a[r]}"><span class="dot"></span><div><b class="num">${s.counts[r]}</b><span class="l">${v(r)}</span></div></div>`)}
      <div class="kpi" data-kpi="collected" style="--c:var(--sw-success)"><span class="dot"></span><div><b class="num">${s.collectedPct}%</b>
        <span class="l" title=${t("{c} מתוך {e}",{c:this.money(e.charge,s.collected),e:this.money(e.charge,s.expected)})}>${t("{c} מתוך {e}",{c:this.money(e.charge,s.collected),e:this.money(e.charge,s.expected)})}</span></div></div>
    </div>`}buildingPicker(){const e=this.list?.buildings??[];if(e.length<2)return d;const s=e.map(a=>({id:a.id,label:a.name}));return n`<sw-dropdown dd-size="sm" label=${t("בניין")} icon="building" .items=${s} .value=${this.buildingId} data-building-picker
      @change=${a=>this.pickBuilding(a.detail.id)}></sw-dropdown>`}chargePicker(){const e=this.list?.charges??[];if(!e.length)return d;const s=e.map(a=>({id:a.id,label:`${a.title} · ${this.priceOf(a)}`}));return n`<sw-dropdown class="charge-picker" block label=${t("דרישת תשלום")} .items=${s} .value=${this.chargeId} data-charge-picker
      @change=${a=>void this.pickCharge(a.detail.id)}></sw-dropdown>`}chargesPanel(){const e=this.list,s=this.lists.paged?Q:Math.max(1,e?.limit??1),a=this.lists.paged?O(e?.total??0,s):1,r=this.canManageBuilding();return n`<section class="panel charges" data-charges>
      <h2><span class="t">${t("דרישות תשלום")}</span><small class="num">${e?String(e.total):""}</small></h2>
      <div class="list scrollable grow" role="list" aria-label=${t("דרישות תשלום")}>
        ${(e?.charges??[]).map(l=>{const o=L(l.counts),i=o.counts.paid+o.counts.exempt;return n`<div role="listitem"><button type="button" class="well" data-charge=${l.id} aria-current=${l.id===this.chargeId?"true":"false"} @click=${()=>void this.pickCharge(l.id)}>
            <div class="tx"><b title=${l.title}>${l.title}</b>
              <small>${x(l.recurrence)} · ${l.recurrence==="monthly"?S(l.period,this.textLang()):t("עד {d}",{d:F(l.due_date)})} · ${t("{n}/{t} הסתיימו",{n:i,t:o.total})}</small>
              <div class="bar-meter" aria-hidden="true"><i style="--p:${o.total?Math.round(i/o.total*100):0}%"></i></div></div>
            <span class="tags">${l.state==="closed"?n`<span class="tag">${t("סגורה")}</span>`:o.counts.reported?n`<span class="tag acc num">${t("{n} לאישור",{n:o.counts.reported})}</span>`:o.counts.late?n`<span class="tag bad num">${t("{n} באיחור",{n:o.counts.late})}</span>`:d}
              <span class="amt num">${this.priceOf(l)}</span></span>
          </button></div>`})}
        ${e&&!e.charges.length?n`<sw-state-panel icon="list" state="empty" compact quiet heading=${this.filter==="closed"?t("אין דרישות סגורות"):t("אין דרישות תשלום")}
          hint=${t(r?"פתחו דרישה חדשה - חד-פעמית או חודשית.":"כשהוועד יפתח דרישה, היא תופיע כאן.")} data-no-charges></sw-state-panel>`:d}
      </div>
      ${a>1?n`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${a}
        @page-change=${l=>{this.listPage=l.detail.page,this.loadList()}}></sw-pager></div>`:d}
    </section>`}picturePanel(){const e=this.detail;if(this.detailError&&!e)return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"}><sw-state-panel state="error" compact heading=${t("הדרישה לא נטענה")} hint=${this.detailError}
        actionLabel=${t("לנסות שוב")} @action=${()=>void this.pickCharge(this.chargeId)}></sw-state-panel></section>`;if(!e)return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-payments-picture="">
        ${this.chargeId?n`<sw-state-panel state="loading" compact></sw-state-panel>`:n`<sw-state-panel icon="building" state="empty" quiet heading=${t("בחרו דרישת תשלום")} hint=${t("תמונת הבניין תראה את מצב התשלום של כל יחידה.")}></sw-state-panel>`}</section>`;const s=e.charge,a=e.periods.map(l=>({id:l,label:S(l,this.textLang())})),r=L(e.counts);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-payments-picture=${s.id}>
      <h2><span class="t" title=${s.title}>${s.title}</span><small>${this.priceOf(s)} · ${x(s.recurrence)}${s.state==="closed"?` · ${t("סגורה")}`:""}</small><span class="sp"></span>
        ${s.recurrence==="monthly"&&a.length>1?n`<sw-dropdown dd-size="sm" label=${t("תקופה")} .items=${a} .value=${e.period} data-period
          @change=${l=>void this.pickCharge(s.id,l.detail.id)}></sw-dropdown>`:n`<span class="tag" data-period=${e.period}>${S(e.period,this.textLang())}</span>`}</h2>
      ${this.detailError?n`<div class="err" role="alert">${this.detailError}</div>`:d}
      <tenants-payments-picture .floors=${e.floors} name=${s.building_name} selected=${this.unitId}
        caption=${t("{n}/{t} שולמו · עד {d}",{n:r.counts.paid,t:r.total,d:F(e.rows[0]?.due_date??s.due_date)})}
        @unit-pick=${l=>this.pickUnit(l.detail.id)}></tenants-payments-picture>
      <div class="legend" aria-hidden="true">
        ${D.map(l=>n`<span><i class=${l==="exempt"?"ex":""} style="--c:${ke[l]}"></i>${v(l)}</span>`)}
      </div>
    </section>`}attention(e){const s=e.rows.filter(o=>o.state==="reported"||o.state==="late").sort((o,i)=>o.state===i.state?0:o.state==="reported"?-1:1),a=C(this.lists.paged,Fe,s.length),r=O(s.length,a),l=Math.min(this.attentionPage,r);return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit="">
      <h2><span class="t">${t("דורש טיפול")}</span><small class="num">${s.length}</small></h2>
      ${s.length?n`<div class="rows scrollable" role="list" aria-label=${t("דורש טיפול")}>
          ${s.slice((l-1)*a,l*a).map(o=>n`<div role="listitem"><button type="button" class="well" data-attention=${o.unit_id} @click=${()=>this.pickUnit(o.unit_id)}>
            <span class="no" title=${o.unit_label}>${o.unit_label}</span>
            <div class="tx"><b>${t("{unit} {label}",{unit:t("יחידה"),label:o.unit_label})}</b><small>${o.floor_name}${o.reported_at?` · ${t("דווח ב-{d}",{d:M(o.reported_at)})}`:""}</small></div>
            <span class="tag ${W(o.state)}">${v(o.state)}</span></button></div>`)}
        </div>
        ${r>1?n`<div class="foot"><span></span><sw-pager .page=${l} .pages=${r} @page-change=${o=>this.attentionPage=o.detail.page}></sw-pager></div>`:d}`:n`<sw-state-panel icon="check" state="empty" quiet heading=${t("אין מה לאשר")} hint=${t("אין דיווחים שממתינים לאישור ואין יחידות באיחור. בחרו יחידה בתמונה כדי לראות אותה.")}></sw-state-panel>`}
      <p class="hint" data-mode=${e.mode}>${this.modeText(e.mode)}</p>
    </section>`}priceOf(e){return pe({...e,split:e.split??"same",area_rate_minor:e.area_rate_minor??null},this.textLang(),$e)}modeText(e){return t(e==="treasurer_only"?'רק הגזבר מסמן תשלום. לדיירים אין כפתור "שילמתי".':e==="report_enough"?'דיווח "שילמתי" של דייר מסמן מיד "שולם".':'דיווח "שילמתי" של דייר ממתין לאישור עם אמצעי תשלום ואסמכתה.')}unitPanel(){const e=this.detail;if(!e)return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit=""></section>`;const s=this.unitId?e.rows.find(m=>m.unit_id===this.unitId):void 0;if(!s)return this.attention(e);const a=e.charge,l=e.can_manage?ue(s.state):[],o=m=>this.markFields.includes(m),i=he(s),h=i.length>0&&s.state==="reported";return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit=${s.unit_id}>
      <h2><button type="button" class="pill mini" data-back aria-label=${t("חזרה לרשימה")} @click=${()=>{this.unitId="",this.resetMark()}}><sw-icon name="list" size="15"></sw-icon></button>
        <span class="t">${t("{unit} {label}",{unit:t("יחידה"),label:s.unit_label})}</span><small>${s.floor_name}</small><span class="sp"></span>
        <span class="tag ${W(s.state)}" data-row-state=${s.state}>${v(s.state)}</span></h2>
      <dl class="facts">
        <dt>${t("סכום")}</dt><dd class="num" data-row-amount>${this.money(a,s.amount_minor??a.amount_minor)}${s.area_centi?` · ${t('{area} מ"ר',{area:j(s.area_centi,this.textLang())})}`:""}</dd>
        <dt>${t("תאריך יעד")}</dt><dd>${F(s.due_date)}</dd>
        ${s.reported_at?n`<dt>${t('דיווח "שילמתי"')}</dt><dd title=${i.join(" · ")}>${M(s.reported_at)}${s.reporters?.length?` · ${s.reporters.map(m=>m.name||t("כרטיס שנמחק")).join(", ")}`:""}${i.length?n`<span class="note-inline" ?data-with-row=${h} data-report-note>${i.join(" · ")}</span>`:d}</dd>`:d}
        ${h?n`<dt data-note-row>${t("הערת הדייר")}</dt><dd data-note-row data-report-note title=${i.join(" · ")}>${i.join(" · ")}</dd>`:d}
        ${s.state==="paid"?n`<dt>${t("אמצעי")}</dt><dd>${s.paid_via==="report"?t("לפי דיווח הדייר"):U(s.means)}</dd>
          ${s.reference?n`<dt>${t("אסמכתה")}</dt><dd title=${s.reference}>${s.reference}</dd>`:d}`:d}
        ${s.decided_at?n`<dt>${t("עודכן")}</dt><dd>${M(s.decided_at)}</dd>`:d}
      </dl>
      ${l.includes("paid")?n`<div class="act" data-approve>
          <sw-segmented block label=${t("אמצעי תשלום")} .options=${fe.map(m=>({value:m,label:U(m)}))} .value=${this.means} data-means
            ?data-invalid=${o("means")} @change=${m=>{this.means=m.detail.value,this.markFields=this.markFields.filter(I=>I!=="means")}}></sw-segmented>
          <sw-field label=${t("אסמכתה")} hint=${t("מספר קבלה או אסמכתה קצרה. לא מספר כרטיס או חשבון.")}>
            <input data-reference maxlength=${me} autocomplete="off" .value=${this.reference} aria-invalid=${o("reference")?"true":"false"}
              @input=${m=>{this.reference=m.target.value,this.markFields=this.markFields.filter(I=>I!=="reference")}} />
          </sw-field>
          <div class="row"><button type="button" class="pill primary" data-mark="paid" ?disabled=${this.busy} @click=${()=>void this.mark(s,"paid")}>
            <sw-icon name="check" size="16"></sw-icon>${s.state==="reported"?t("אישור התשלום"):t("סימון כשולם")}</button></div>
        </div>`:d}
      ${this.markError?n`<div class="err" role="alert" data-mark-error>${this.markError}</div>`:d}
      ${l.length?n`<div class="row wrap">
          ${l.includes("exempt")?n`<button type="button" class="pill" data-mark="exempt" ?disabled=${this.busy} @click=${()=>void this.mark(s,"exempt")}>${t("פטור")}</button>`:d}
          ${l.includes("unpaid")?n`<button type="button" class="pill" data-mark="unpaid" ?disabled=${this.busy} @click=${()=>void this.mark(s,"unpaid")}>${s.state==="reported"?t("דחיית הדיווח"):t('חזרה ל"לא שולם"')}</button>`:d}
        </div>`:n`<p class="hint">${t("צפייה בלבד: סימון תשלומים שמור לגזבר ולמי שקיבל הרשאה לנהל תשלומים.")}</p>`}
      <p class="hint mode-note" ?data-with-marks=${l.length>0}>${this.modeText(e.mode)}</p>
    </section>`}amountFields(e,s){return e.split==="kind"?n`<div class="full" data-kind-amounts><div class="kgrid" role="group" aria-label=${t("סכום לכל סוג יחידה")}>
          ${B.map(a=>n`<sw-field label=${K(a)}><input data-kind-amount=${a} inputmode="decimal" dir="ltr" .value=${e.kindAmounts[a]}
            @input=${r=>this.setForm({kindAmounts:{...e.kindAmounts,[a]:r.target.value}})} /></sw-field>`)}</div>
        <p class="hint">${t("סוג בלי סכום לא נכלל בדרישה.")}</p>${s("kind_amounts")}</div>`:e.split==="area"?n`<sw-field label=${t('תעריף למ"ר')} hint=${e.currency==="ILS"?t("השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לשקל שלם."):t("השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לסכום שלם במטבע.")}>
        <input data-f="rate" inputmode="decimal" dir="ltr" .value=${e.rate} @input=${a=>this.setForm({rate:a.target.value})} />${s("area_rate_minor")}</sw-field>`:n`<sw-field label=${t("סכום ליחידה")}><input data-f="amount" inputmode="decimal" dir="ltr" .value=${e.amount} @input=${a=>this.setForm({amount:a.target.value})} />${s("amount_minor")}</sw-field>`}previewPart(e){const s=this.textLang(),a=O(e.units.length,R),r=Math.min(this.previewPage,a),l=e.units.slice((r-1)*R,r*R),o=e.units.some(i=>i.problem==="no_area");return n`<div class="pv" data-preview>
      <p class="pv-sum" data-preview-total>${t('{n} יחידות · סה"כ {total}',{n:e.count,total:z(e.total_minor,e.currency,s)})}</p>
      ${e.problems?n`<div class="err" role="alert" data-preview-problems>${t("אי אפשר לחשב סכום ל-{n} יחידות, והן מסומנות ברשימה. הדרישה תיפתח כשלכל יחידה יהיה סכום.",{n:e.problems})}
        ${t(o?'את השטח מזינים במסך "מבנה הבניין".':"אפשר לתת סכום לסוג שלהן או להוציא אותן מהדרישה.")}</div>`:d}
      <div class="pv-list" role="list" aria-label=${t("הסכום של כל יחידה")} data-preview-list>
        ${l.map(i=>n`<div role="listitem" class="pv-row" data-preview-row=${i.unit_id} data-problem=${i.problem??d}>
          <span class="tx">${t("{unit} {label}",{unit:t("יחידה"),label:i.unit_label})} <small>· ${i.floor_name} · ${K(i.unit_kind)}${i.area_centi?` · ${t('{area} מ"ר',{area:j(i.area_centi,s)})}`:""}</small></span>
          <b class="num">${i.amount_minor!==null?z(i.amount_minor,e.currency,s):ye(i.problem)}</b></div>`)}
      </div>
      ${a>1?n`<div class="foot"><span></span><sw-pager .page=${r} .pages=${a} @page-change=${i=>this.previewPage=i.detail.page}></sw-pager></div>`:d}
      ${this.formMessage?n`<div class="err" role="alert" data-form-error>${this.formMessage}</div>`:d}
    </div>`}newDialog(){if(!this.newOpen)return d;const e=this.form,s=i=>{const h=this.formErrors[i],m=h==="required"&&i==="kind_amounts"?t("כתבו סכום לסוג אחד לפחות."):h==="required"?t("שדה חובה."):h==="too_long"?t("הטקסט ארוך מדי."):h==="amount"?t("כתבו סכום חיובי, עד שתי ספרות אחרי הנקודה."):h==="date"?t("בחרו תאריך."):h==="audience"?t("בחרו למי הדרישה."):h==="card_like"?t("הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום."):h==="date_window"?t("תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון."):h==="link"?t("הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת."):this.formRefusal?.fields?.includes(i)?this.formMessage:"";return m?n`<span slot="message" class="err" role="alert" data-field-error=${i}>${m}</span>`:d},a=[...this.structure?.floors??[]].sort((i,h)=>h.level-i.level),r=(i,h)=>i.includes(h)?i.filter(m=>m!==h):[...i,h],l=ge.map(i=>({id:i,label:t(i==="ILS"?"שקל (₪)":i==="USD"?"דולר ($)":"אירו (€)")})),o=this.list?.buildings.find(i=>i.id===this.buildingId)?.name??"";return this.newStep==="preview"&&this.preview?n`<sw-dialog open wide heading=${t("תצוגה מקדימה: {title}",{title:e.title.trim()})} subheading=${`${o} · ${G(e.split)}`} @close=${()=>this.newOpen=!1}>
        ${this.previewPart(this.preview)}
        <div class="foot" slot="footer">
          <button type="button" class="pill" data-preview-back @click=${()=>{this.newStep="form",this.formMessage="",this.formRefusal=null}}>${t("חזרה לעריכה")}</button>
          <button type="button" class="pill primary" data-save-charge ?disabled=${this.busy||this.preview.problems>0} @click=${()=>void this.saveNew()}>${t("פתיחת הדרישה")}</button>
        </div>
      </sw-dialog>`:n`<sw-dialog open wide heading=${t("דרישת תשלום חדשה")} subheading=${o} @close=${()=>this.newOpen=!1}>
      <div class="fgrid" data-new-charge>
        <sw-field class="full" label=${t("כותרת")}><input data-f="title" maxlength="100" .value=${e.title} placeholder=${t("למשל: ועד בית ינואר")} @input=${i=>this.setForm({title:i.target.value})} />${s("title")}</sw-field>
        <sw-segmented class="full" block label=${t("הסכום של כל יחידה")} .options=${we.map(i=>({value:i,label:G(i)}))} .value=${e.split} data-f="split"
          @change=${i=>this.setForm({split:i.detail.value})}></sw-segmented>
        ${this.amountFields(e,s)}
        <sw-dropdown block label=${t("מטבע")} .items=${l} .value=${e.currency} data-f="currency" @change=${i=>this.setForm({currency:i.detail.id})}></sw-dropdown>
        <sw-field label=${e.recurrence==="monthly"?t("תאריך יעד ראשון"):t("תאריך יעד")}><input data-f="due" type="date" lang=${le()} .value=${e.due_date} @input=${i=>this.setForm({due_date:i.target.value})} />${s("due_date")}</sw-field>
        <sw-segmented block label=${t("חזרה")} .options=${[{value:"once",label:x("once")},{value:"monthly",label:x("monthly")}]} .value=${e.recurrence} data-f="recurrence"
          @change=${i=>this.setForm({recurrence:i.detail.value})}></sw-segmented>
        <sw-segmented class="full" block label=${t("למי")} .options=${[{value:"all",label:t("כל הבניין")},{value:"floors",label:t("קומות")},{value:"units",label:t("יחידות")}]} .value=${e.scope} data-f="scope"
          @change=${i=>this.setForm({scope:i.detail.value})}></sw-segmented>
        ${e.scope==="floors"?n`<div class="full chips" role="group" aria-label=${t("קומות")} data-floors>
          ${a.map(i=>n`<button type="button" class="pill mini" aria-pressed=${e.floors.includes(i.id)?"true":"false"} @click=${()=>this.setForm({floors:r(e.floors,i.id)})}>${i.name}</button>`)}</div>`:d}
        ${e.scope==="units"?n`<div class="full chips" role="group" aria-label=${t("יחידות")} data-units>
          ${a.flatMap(i=>i.units).map(i=>n`<button type="button" class="pill mini" aria-pressed=${e.units.includes(i.id)?"true":"false"} @click=${()=>this.setForm({units:r(e.units,i.id)})}>${i.label}</button>`)}</div>`:d}
        ${e.scope!=="units"&&e.split!=="kind"?n`<div class="full chips" role="group" aria-label=${t("סוגי יחידות")} data-kinds>
          ${B.map(i=>n`<button type="button" class="pill mini" aria-pressed=${e.kinds.includes(i)?"true":"false"} @click=${()=>this.setForm({kinds:r(e.kinds,i)})}>${be(i)}</button>`)}</div>`:d}
        ${this.formErrors.audience?n`<div class="full">${s("audience")}</div>`:d}
        <sw-field label=${t("למי משלמים")} hint=${t("למשל: גזבר הוועד, דירה 9")}><input data-f="payee" maxlength="140" .value=${e.payee} @input=${i=>this.setForm({payee:i.target.value})} />${s("payee")}</sw-field>
        <sw-field label=${t("קישור לתשלום (רשות)")}><input data-f="link" dir="ltr" inputmode="url" maxlength="220" .value=${e.pay_link} placeholder="https://" @input=${i=>this.setForm({pay_link:i.target.value})} />${s("pay_link")}</sw-field>
        <p class="full hint">${t("אין כאן שדה לכרטיס אשראי, לחשבון בנק או להוראת קבע: התשלום עצמו נעשה מחוץ למערכת, והמערכת עוקבת רק אחרי המצב.")}</p>
        ${this.formMessage&&!this.formRefusal?.fields?.length?n`<div class="full err" role="alert" data-form-error>${this.formMessage}</div>`:d}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.newOpen=!1}>${t("ביטול")}</button>
        <button type="button" class="pill primary" data-preview-charge ?disabled=${this.busy} @click=${()=>void this.previewNew()}>${t("תצוגה מקדימה")}</button>
      </div>
    </sw-dialog>`}canManageBuilding(){return!!this.list?.buildings.find(e=>e.id===this.buildingId)?.can_manage}render(){if(this.off)return n`<sw-state-panel icon="list" state="empty" heading=${t("מעקב התשלומים לא פעיל")} hint=${t("המודול כבוי, הלשונית כבויה בבניינים, או שאין לכם הרשאה לראות תשלומים.")} data-payments-off></sw-state-panel>`;if(this.loadError)return n`<sw-state-panel state="error" heading=${t("התשלומים לא נטענו")} hint=${this.loadError} actionLabel=${t("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const e=this.list;if(!e)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!e.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${t("אין בניינים להצגה")} hint=${t("אין בניין שמעקב התשלומים פעיל בו ומותר לכם לראות אותו.")} data-no-buildings></sw-state-panel>`;const s=this.detail,a=this.canManageBuilding();return n`
      <div class="bar">
        <sw-segmented label=${t("הצגה")} .options=${[{value:"open",label:t("פתוחות")},{value:"closed",label:t("סגורות")},{value:"all",label:t("הכול")}]} .value=${this.filter} data-filter
          @change=${r=>{this.filter=r.detail.value,this.listPage=1,this.chargeId="",this.loadList()}}></sw-segmented>
        ${this.buildingPicker()}
        ${this.chargePicker()}
        <span class="sp"></span>
        ${s?n`<button type="button" class="pill" data-export @click=${()=>void this.exportPeriod()}><sw-icon name="download" size="16"></sw-icon><span class="lb">${t("ייצוא")}</span></button>`:d}
        ${s&&s.can_manage&&s.charge.state==="open"?n`<button type="button" class="pill" data-close-charge @click=${()=>void this.closeDemand()}><sw-icon name="lock" size="16"></sw-icon><span class="lb">${t("סגירת הדרישה")}</span></button>`:d}
        ${s&&s.can_delete?n`<button type="button" class="pill danger" data-delete-charge aria-label=${t("מחיקת הדרישה")} title=${t("אפשר למחוק דרישה שאף אחד עוד לא שילם, דיווח או קיבל עליה פטור")} @click=${()=>void this.deleteDemand()}><sw-icon name="trash" size="16"></sw-icon><span class="lb">${t("מחיקה")}</span></button>`:d}
        ${a?n`<button type="button" class="pill primary" data-new-charge-open @click=${()=>void this.openNew()}><sw-icon name="plus" size="16"></sw-icon><span class="lb">${t("דרישה חדשה")}</span></button>`:d}
      </div>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:d}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${t("תצוגה")} .options=${[{value:"building",label:t("הבניין")},{value:"unit",label:t("היחידה")}]} .value=${this.step}
        @change=${r=>this.step=r.detail.value}></sw-segmented>
      <div class="cols">${this.chargesPanel()}${this.picturePanel()}${this.unitPanel()}</div>
      ${this.newDialog()}`}};c.styles=[ve,J`
    :host { flex: 1 1 0; contain: size; }
    .cols { grid-template-columns: calc(var(--sw-tree-w) * 1.15) minmax(0, 1.25fr) minmax(0, 1fr); }
    /* RELEASE-2690-TRAIN: a demand's title is free text - it gives way with an ellipsis (its whole text is its title), and the period
       picker keeps its width; residents-styles.ts keeps the residents' short headings unshrinkable, which let a long title push the
       picker out of the panel */
    .panel > h2 .t { flex: 0 1 auto; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; }
    .panel > h2 sw-dropdown, .panel > h2 .tag { flex: none; }
    .charge-picker { display: none; }
    .well .amt { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-sm); }
    .bar-meter { block-size: var(--sw-s-1); border-radius: var(--sw-r-pill); background: var(--sw-surface-3); overflow: hidden; margin-block-start: var(--sw-s-1); }
    .bar-meter i { display: block; block-size: 100%; background: var(--sw-success); inline-size: var(--p, 0%); }
    .legend i.ex { background: transparent; outline: var(--sw-focus-w) dashed var(--sw-text-3); outline-offset: calc(var(--sw-focus-w) * -1); }
    .facts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: var(--sw-s-1h) var(--sw-s-3); font-size: var(--sw-fs-sm); margin: 0; flex: none; }
    .facts dt { color: var(--sw-text-2); }
    .facts dd { margin: 0; color: var(--sw-heading); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* Q14: the note on the report's line - its separator is drawn, so the element's text is the note alone */
    .note-inline::before { content: ' · '; }
    .note-inline[data-with-row] { display: none; }
    .act { display: flex; flex-direction: column; gap: var(--sw-s-2); flex: none; padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .act .row { flex-wrap: wrap; }
    .act input { min-inline-size: 0; }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .hint { color: var(--sw-text-2); font-size: var(--sw-fs-sm); flex: none; margin: 0; } /* a <p>: no default margins (the panel's gap spaces it) */
    /* the building's payment mode closes the unit card at the bottom of the panel (it was a spacer element: one more gap) */
    .mode-note { margin-block-start: auto; }
    .notice { flex: none; padding: var(--sw-s-1h) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-success-soft); color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .chips { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); max-block-size: calc(var(--sw-ctl-h-sm) * 4 + var(--sw-s-1h) * 3); overflow-y: auto; }
    .fgrid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: var(--sw-s-3); }
    .fgrid .full { grid-column: 1 / -1; }
    /* TENANTS-EN-LAYOUT-PHONE-2750: a key of the form's segmented controls is never narrower than its label (on the English phone the
       split control cut "The same amount for all" and the audience control "The whole building"): the keys share the track equally
       while every label fits, and a key that does not fit moves to the track's next line (the control's own wrapped look). */
    .fgrid sw-segmented::part(key) { min-inline-size: max-content; }
    .rows { display: flex; flex-direction: column; gap: var(--sw-s-1h); flex: 1; min-block-size: 0; }
    /* TENANTS-PAY-BY-SIZE-2730: the amount of each kind, and the preview of a new demand (paged rows: the list never scrolls) */
    .kgrid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: var(--sw-s-2); } /* TENANTS-UNIT-KIND-PARKING-2740: six kinds */
    .kgrid input { min-inline-size: 0; }
    .pv { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .pv-sum { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .pv-list { display: flex; flex-direction: column; gap: var(--sw-s-1); overflow: hidden; }
    .pv-row { display: grid; grid-template-columns: minmax(0, 1fr) max-content; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1h) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); min-block-size: var(--sw-ctl-h-sm); }
    .pv-row .tx { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pv-row small { color: var(--sw-text-2); }
    .pv-row b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    .pv-row[data-problem] { background: var(--sw-danger-soft); }
    .pv-row[data-problem] b { color: var(--sw-danger-text); }
    sw-state-panel { flex: 1; min-block-size: 0; }
    @media (max-width: 1099px) {
      .cols { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
      /* RELEASE-2690-TRAIN (no scrolling in a control screen): on a tablet or a phone a unit card with the treasurer's decision keeps its
         room for the decision - the building's mode is said in the list of rows that wait (data-mode), and stays on a view-only card */
      .mode-note[data-with-marks] { display: none; }
      .cols > .charges { display: none; }
      .charge-picker { display: block; flex: 1 1 calc(var(--sw-tree-w) * 1.2); min-inline-size: 0; max-inline-size: calc(var(--sw-tree-w) * 1.6); }
      /* TENANTS-ANSWERS-B-2690 Q14: on a tablet the treasurer's decision fills the unit card - the resident's note joins the report's line
         (undone below 900 px; RELEASE-2690-TRAIN: in the existing breakpoints, no new px value - the design-debt ratchet) */
      .facts [data-note-row] { display: none; }
      .note-inline[data-with-row] { display: inline; }
    }
    @media (max-width: 899px) {
      .facts [data-note-row] { display: revert; }
      .note-inline[data-with-row] { display: none; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .fgrid { grid-template-columns: minmax(0, 1fr); }
      .kgrid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .charge-picker { flex-basis: 100%; max-inline-size: none; order: 5; }
    }
  `];p([u()],c.prototype,"list",2);p([u()],c.prototype,"off",2);p([u()],c.prototype,"loadError",2);p([u()],c.prototype,"buildingId",2);p([u()],c.prototype,"filter",2);p([u()],c.prototype,"listPage",2);p([u()],c.prototype,"chargeId",2);p([u()],c.prototype,"detail",2);p([u()],c.prototype,"detailError",2);p([u()],c.prototype,"unitId",2);p([u()],c.prototype,"attentionPage",2);p([u()],c.prototype,"step",2);p([u()],c.prototype,"means",2);p([u()],c.prototype,"reference",2);p([u()],c.prototype,"markError",2);p([u()],c.prototype,"markFields",2);p([u()],c.prototype,"busy",2);p([u()],c.prototype,"notice",2);p([u()],c.prototype,"newOpen",2);p([u()],c.prototype,"form",2);p([u()],c.prototype,"formErrors",2);p([u()],c.prototype,"formRefusal",2);p([u()],c.prototype,"formMessage",2);p([u()],c.prototype,"structure",2);p([u()],c.prototype,"newStep",2);p([u()],c.prototype,"preview",2);p([u()],c.prototype,"previewPage",2);c=p([X("tenants-payments")],c);export{c as TenantsPayments};
