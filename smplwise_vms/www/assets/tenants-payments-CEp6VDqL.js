import{n as J,E as P,a as V,b as n,q as X,bm as Z,cl as I,ck as b,J as z,cm as ee,bB as te,bA as se,bC as ae,bj as ie,c as v,z as f,b7 as re,A as d,eT as ne,o as h}from"./index-DTdGzeDi.js";import"./sw-pager-CIJZZ_ZK.js";import{t as s,s as $,r as k,S as le,a as N,m as R,k as C,b as oe,p as de,c as q,d as ce}from"./payments-words-GwSN4xPM.js";import{u as g}from"./unit-name-CdPYSmpL.js";import{c as D}from"./confirm-dialog-2fx3P_eh.js";import{L as pe,p as j}from"./long-lists-BzC9ZtSd.js";import{b as he}from"./tenants-B_vm4SlO.js";import{u as ue}from"./tenants-unit-types-BnDRKpoq.js";import{e as B,i as x,m as L,a as me,r as _,c as fe,v as U,k as S,S as W,p as O,b as F,d as A,f as E,s as ge,g as we,n as ve,h as G,R as $e,M as be,K,C as ye,j as ke}from"./payments-logic-DTlK4S0r.js";import{r as xe}from"./residents-styles-BTJ-qK1P.js";import"./sw-logo-art-PLtEZJxU.js";import"./unit-types-logic-CvlE2MD9.js";var _e=Object.defineProperty,Ee=Object.getOwnPropertyDescriptor,y=(e,t,a,r)=>{for(var l=r>1?void 0:r?Ee(t,a):t,o=e.length-1,i;o>=0;o--)(i=e[o])&&(l=(r?i(t,a,l):i(l))||l);return r&&l&&_e(t,a,l),l};let w=class extends V{constructor(){super(...arguments),this.floors=[],this.name="",this.selected="",this.caption=""}pick(e){this.dispatchEvent(new CustomEvent("unit-pick",{detail:{id:e},bubbles:!0,composed:!0}))}render(){const e=this.floors??[];if(!e.length)return n`<p class="none">${s("לבניין הזה עוד אין קומות בעץ המבנה של האתר.")}</p>`;const t=e.reduce((a,r)=>a+r.units.length,0);return n`<div class="b" role="group" aria-label=${s("תמונת הבניין לפי מצב התשלום")}>
      <div class="cap" title=${this.name}><b>${this.name}</b><small>${this.caption||s("{f} קומות · {u} יחידות",{f:e.length,u:t})}</small></div>
      <div class="roof" aria-hidden="true"></div>
      <div class="fls">
        ${e.map(a=>n`<div class="fl" data-floor=${a.id}>
          <span class="fno" title=${a.name}>${a.level}</span>
          ${a.units.length?a.units.map(r=>{const l=r.state,o=s("{label}: {state}",{label:g(r),state:$(l)});return n`<button type="button" class="u" data-unit=${r.id} data-s=${l} aria-current=${r.id===this.selected?"true":"false"} aria-label=${o} title=${o}
                ?disabled=${l==="none"} @click=${()=>l!=="none"&&this.pick(r.id)}><span>${r.label}</span></button>`}):n`<span class="u" data-s="none" aria-hidden="true"></span>`}
        </div>`)}
      </div>
      <div class="ground" aria-hidden="true">${s("קרקע")}</div>
    </div>`}};w.styles=J`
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
  `;y([P({attribute:!1})],w.prototype,"floors",2);y([P()],w.prototype,"name",2);y([P()],w.prototype,"selected",2);y([P()],w.prototype,"caption",2);w=y([X("tenants-payments-picture")],w);const Y=e=>Z("tenants/charges"+I(e)),Pe=(e,t)=>Z(b`tenants/charges/${e}`+(t?I({period:t}):"")),Ie=e=>z("tenants/charges",e),ze=(e,t,a)=>z(b`tenants/charges/${e}/units/${t}/mark`,a),Te=(e,t)=>z(b`tenants/charges/${e}/close`,{revision:t}),Le=(e,t)=>ee(b`tenants/charges/${e}`+I({revision:t}));async function Se(e,t,a){const r=await te(b`tenants/charges/${e}/export`+I({period:t,lang:a}));se(r.blob,ae(r.headers.get("Content-Disposition"),`payments-${t}.csv`))}const H=e=>z("tenants/charges/preview",e);var Oe=Object.defineProperty,Fe=Object.getOwnPropertyDescriptor,p=(e,t,a,r)=>{for(var l=r>1?void 0:r?Fe(t,a):t,o=e.length-1,i;o>=0;o--)(i=e[o])&&(l=(r?i(t,a,l):i(l))||l);return r&&l&&Oe(t,a,l),l};const Q=6,Ae=5,M=8;let c=class extends V{constructor(){super(...arguments),this.list=null,this.off=!1,this.loadError="",this.buildingId="",this.filter="open",this.listPage=1,this.chargeId="",this.detail=null,this.detailError="",this.unitId="",this.attentionPage=1,this.step="building",this.means="",this.reference="",this.markError="",this.markFields=[],this.busy=!1,this.notice="",this.newOpen=!1,this.form=B(x()),this.formErrors={},this.formRefusal=null,this.formMessage="",this.structure=null,this.types=[],this.newStep="form",this.preview=null,this.previewPage=1,this.requestId="",this.lists=new pe(this,()=>{this.listPage=1,this.attentionPage=1,this.loadList()}),this.noticeTimer=0,this.seq={list:0,detail:0}}connectedCallback(){super.connectedCallback(),this.loadList()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.noticeTimer)}textLang(){return ie(["en"])}money(e,t){return L(t,e.currency,this.textLang())}say(e){this.notice=e,window.clearTimeout(this.noticeTimer),this.noticeTimer=window.setTimeout(()=>this.notice="",6e3)}async loadList(){const e=++this.seq.list;this.loadError="";const t=j(this.lists.paged,Q,100);try{let a=await Y({building_id:this.buildingId||void 0,state:this.filter,offset:this.lists.paged?(this.listPage-1)*t:0,limit:Math.min(t,100)});if(e!==this.seq.list||!this.buildingId&&a.buildings.length&&(this.buildingId=a.buildings[0].id,a.buildings.length>1&&(a=await Y({building_id:this.buildingId,state:this.filter,offset:0,limit:Math.min(t,100)})),e!==this.seq.list))return;this.off=!1,this.list=a,a.charges.some(l=>l.id===this.chargeId)||await this.pickCharge(a.charges[0]?.id??"")}catch(a){if(e!==this.seq.list)return;if(a instanceof v&&a.status===404){if(this.buildingId){this.buildingId="",this.loadList();return}this.off=!0}else this.loadError=f(a)}}async pickCharge(e,t){const a=++this.seq.detail;if(e!==this.chargeId&&(this.unitId="",this.attentionPage=1,this.resetMark()),this.chargeId=e,this.detailError="",!e){this.detail=null;return}t||(this.detail=null);try{const r=await Pe(e,t);if(a!==this.seq.detail)return;this.detail=r,this.unitId&&!r.rows.some(l=>l.unit_id===this.unitId)&&(this.unitId="")}catch(r){a===this.seq.detail&&(this.detailError=f(r))}}async refresh(){await Promise.all([this.loadList(),this.chargeId?this.pickCharge(this.chargeId,this.detail?.period):Promise.resolve()])}pickBuilding(e){this.buildingId=e,this.listPage=1,this.chargeId="",this.detail=null,this.loadList()}pickUnit(e){e!==this.unitId&&this.resetMark(),this.unitId=e,this.step="unit"}resetMark(){this.means="",this.reference="",this.markError="",this.markFields=[]}async mark(e,t){const a=this.detail;if(!(!a||this.busy)){if(this.markError="",this.markFields=[],t==="paid"){const r=[...this.means?[]:["means"],...this.reference.trim()?[]:["reference"]];if(r.length){this.markFields=r,this.markError=s("אישור תשלום צריך אמצעי תשלום ואסמכתה.");return}}this.busy=!0;try{await ze(a.charge.id,e.unit_id,me(e,t,this.means,this.reference));const r=g(e);this.say(t==="paid"?s("התשלום של {unit} סומן כשולם.",{unit:r}):t==="exempt"?s("התשלום של {unit} סומן כפטור.",{unit:r}):s('התשלום של {unit} חזר ל"לא שולם".',{unit:r})),this.resetMark(),await this.refresh()}catch(r){const l=r instanceof v?_(r.status,r.body.code,r.body.details):null;this.markFields=l?.fields??[],this.markError=l?.key==="charge_moved"?s("השורה השתנתה בינתיים. הנתונים נטענו מחדש - נסו שוב."):l?.key==="means_reference"?s("אישור תשלום צריך אמצעי תשלום ואסמכתה."):l?.key==="card_like"?s("האסמכתה נראית כמו מספר כרטיס או חשבון. כתבו מספר קבלה או אסמכתה קצרה."):l?.key==="forbidden"?s("אין לכם הרשאה לסמן תשלומים בבניין הזה."):f(r),l?.key==="charge_moved"&&this.refresh()}finally{this.busy=!1}}}async closeDemand(){const e=this.detail?.charge;if(!(!e||!await D({heading:s("סגירת דרישת התשלום"),body:s('"{title}" תיסגר: היא תרד מהעמוד של הדיירים ולא ייפתחו לה תקופות חדשות. השורות נשמרות לרישום.',{title:e.title}),confirmLabel:s("סגירה"),danger:!0})))try{await Te(e.id,e.revision),this.say(s('הדרישה "{title}" נסגרה.',{title:e.title})),await this.refresh()}catch(a){const r=a instanceof v?_(a.status,a.body.code,a.body.details):null;this.detailError=r?.key==="charge_moved"||r?.key==="charge_closed"?s("הדרישה השתנתה בינתיים. הנתונים נטענו מחדש."):f(a),this.refresh()}}async deleteDemand(){const e=this.detail?.charge;if(!(!e||!this.detail?.can_delete||!await D({heading:s("מחיקת דרישת התשלום"),body:s('"{title}" תימחק עם כל השורות שלה. אף אחד עוד לא שילם, לא דיווח ולא קיבל פטור. לא ניתן לבטל את המחיקה.',{title:e.title}),confirmLabel:s("מחיקה"),danger:!0})))try{await Le(e.id,e.revision),this.say(s('הדרישה "{title}" נמחקה.',{title:e.title})),this.chargeId="",this.detail=null,await this.loadList()}catch(a){const r=a instanceof v?_(a.status,a.body.code,a.body.details):null;this.detailError=r?.key==="has_payments"?s("לדרישה יש כבר תשלום, פטור או דיווח, ולכן אפשר רק לסגור אותה."):r?.key==="charge_moved"?s("הדרישה השתנתה בינתיים. הנתונים נטענו מחדש."):f(a),this.refresh()}}async exportPeriod(){const e=this.detail;if(e)try{await Se(e.charge.id,e.period,this.textLang())}catch(t){this.detailError=f(t)}}async openNew(){if(this.form=B(x()),this.requestId=re(),this.formErrors={},this.formRefusal=null,this.formMessage="",this.newStep="form",this.preview=null,this.newOpen=!0,this.structure?.building_id!==this.buildingId){this.structure=null;try{const[e,t]=await Promise.all([he(this.buildingId),ue()]);this.types=t.types,this.structure=e}catch(e){this.formMessage=f(e)}}}setForm(e){this.form={...this.form,...e};const t=Object.keys(e).map(a=>a==="amount"?"amount_minor":a==="kindAmounts"?"kind_amounts":a==="rate"?"area_rate_minor":a==="scope"||a==="floors"||a==="units"||a==="kinds"?"audience":a);if(t.some(a=>a in this.formErrors)){const a={...this.formErrors};for(const r of t)delete a[r];this.formErrors=a}}newBody(){return{client_request_id:this.requestId,...fe(this.buildingId,this.form)}}formRefused(e){const t=e instanceof v?_(e.status,e.body.code,e.body.details):null;return this.formRefusal=t,this.formMessage=t?.key==="card_like"?s("הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום."):t?.key==="date_window"?s("תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון."):t?.key==="link"?s("הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת."):t?.key==="already_opened"?s("הדרישה כבר נפתחה בניסיון הקודם, עם הפרטים שנשלחו אז. היא נמצאת ברשימה. לדרישה נוספת יש לפתוח טופס חדש."):t?.key==="same_now"?s("בינתיים נפתחה דרישה זהה. כדי לפתוח עוד אחת בכל זאת, לחצו שוב."):t?.key==="split_units"?s("יש יחידות שאי אפשר לחשב להן סכום. הן מסומנות בתצוגה המקדימה."):f(e),t}async previewNew(){const e=U(this.form,x());if(this.formErrors=e,this.formRefusal=null,this.formMessage="",!(Object.keys(e).length||this.busy)){this.busy=!0;try{this.preview=await H(this.newBody()),this.previewPage=1,this.newStep="preview"}catch(t){this.formRefused(t)}finally{this.busy=!1}}}async saveNew(){const e=U(this.form,x());if(this.formErrors=e,this.formRefusal=null,this.formMessage="",Object.keys(e).length){this.newStep="form";return}if(!(this.busy||!this.preview||this.preview.problems>0)){this.busy=!0;try{const t=await Ie({...this.newBody(),same_seen:this.preview.same.map(a=>a.id)});this.newOpen=!1,this.say(s('הדרישה "{title}" נפתחה ל-{n} יחידות.',{title:t.charge.title,n:t.charge.counts.total})),this.filter=this.filter==="closed"?"open":this.filter,this.listPage=1,this.chargeId=t.charge.id,await this.loadList(),await this.pickCharge(t.charge.id)}catch(t){const a=this.formRefused(t);a?.key==="already_opened"&&this.loadList(),a?.key==="split_units"||a?.key==="same_now"?H(this.newBody()).then(r=>{this.preview=r,this.previewPage=1},()=>{}):this.newStep="form"}finally{this.busy=!1}}}kpis(){const e=this.detail;if(!e)return d;const t=S(e.counts),a={late:"var(--sw-danger)",unpaid:"var(--sw-text-3)",reported:"var(--sw-accent)",paid:"var(--sw-success)",exempt:"var(--sw-unknown)"};return n`<div class="kpis" role="group" aria-label=${s("מצב הגבייה")}>
      ${W.map(r=>n`<div class="kpi" data-kpi=${r} style="--c:${a[r]}"><span class="dot"></span><div><b class="num">${t.counts[r]}</b><span class="l">${$(r)}</span></div></div>`)}
      <div class="kpi" data-kpi="collected" style="--c:var(--sw-success)"><span class="dot"></span><div><b class="num">${t.collectedPct}%</b>
        <span class="l" title=${s("{c} מתוך {e}",{c:this.money(e.charge,t.collected),e:this.money(e.charge,t.expected)})}>${s("{c} מתוך {e}",{c:this.money(e.charge,t.collected),e:this.money(e.charge,t.expected)})}</span></div></div>
    </div>`}buildingPicker(){const e=this.list?.buildings??[];if(e.length<2)return d;const t=e.map(a=>({id:a.id,label:a.name}));return n`<sw-dropdown dd-size="sm" label=${s("בניין")} icon="building" .items=${t} .value=${this.buildingId} data-building-picker
      @change=${a=>this.pickBuilding(a.detail.id)}></sw-dropdown>`}chargePicker(){const e=this.list?.charges??[];if(!e.length)return d;const t=e.map(a=>({id:a.id,label:`${a.title} · ${this.priceOf(a)}`}));return n`<sw-dropdown class="charge-picker" block label=${s("דרישת תשלום")} .items=${t} .value=${this.chargeId} data-charge-picker
      @change=${a=>void this.pickCharge(a.detail.id)}></sw-dropdown>`}chargesPanel(){const e=this.list,t=this.lists.paged?Q:Math.max(1,e?.limit??1),a=this.lists.paged?O(e?.total??0,t):1,r=this.canManageBuilding();return n`<section class="panel charges" data-charges>
      <h2><span class="t">${s("דרישות תשלום")}</span><small class="num">${e?String(e.total):""}</small></h2>
      <div class="list scrollable grow" role="list" aria-label=${s("דרישות תשלום")}>
        ${(e?.charges??[]).map(l=>{const o=S(l.counts),i=o.counts.paid+o.counts.exempt;return n`<div role="listitem"><button type="button" class="well" data-charge=${l.id} aria-current=${l.id===this.chargeId?"true":"false"} @click=${()=>void this.pickCharge(l.id)}>
            <div class="tx"><b title=${l.title}>${l.title}</b>
              <small>${k(l.recurrence)} · ${l.recurrence==="monthly"?F(l.period,this.textLang()):s("עד {d}",{d:A(l.due_date)})} · ${s("{n}/{t} הסתיימו",{n:i,t:o.total})}</small>
              <div class="bar-meter" aria-hidden="true"><i style="--p:${o.total?Math.round(i/o.total*100):0}%"></i></div></div>
            <span class="tags">${l.state==="closed"?n`<span class="tag">${s("סגורה")}</span>`:o.counts.reported?n`<span class="tag acc num">${s("{n} לאישור",{n:o.counts.reported})}</span>`:o.counts.late?n`<span class="tag bad num">${s("{n} באיחור",{n:o.counts.late})}</span>`:d}
              <span class="amt num">${this.priceOf(l)}</span></span>
          </button></div>`})}
        ${e&&!e.charges.length?n`<sw-state-panel icon="list" state="empty" compact quiet heading=${this.filter==="closed"?s("אין דרישות סגורות"):s("אין דרישות תשלום")}
          hint=${r?s("פתחו דרישה חדשה - חד-פעמית או חודשית."):s("כשהוועד יפתח דרישה, היא תופיע כאן.")} data-no-charges></sw-state-panel>`:d}
      </div>
      ${a>1?n`<div class="foot"><span></span><sw-pager .page=${this.listPage} .pages=${a}
        @page-change=${l=>{this.listPage=l.detail.page,this.loadList()}}></sw-pager></div>`:d}
    </section>`}picturePanel(){const e=this.detail;if(this.detailError&&!e)return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"}><sw-state-panel state="error" compact heading=${s("הדרישה לא נטענה")} hint=${this.detailError}
        actionLabel=${s("לנסות שוב")} @action=${()=>void this.pickCharge(this.chargeId)}></sw-state-panel></section>`;if(!e)return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-payments-picture="">
        ${this.chargeId?n`<sw-state-panel state="loading" compact></sw-state-panel>`:n`<sw-state-panel icon="building" state="empty" quiet heading=${s("בחרו דרישת תשלום")} hint=${s("תמונת הבניין תראה את מצב התשלום של כל יחידה.")}></sw-state-panel>`}</section>`;const t=e.charge,a=e.periods.map(l=>({id:l,label:F(l,this.textLang())})),r=S(e.counts);return n`<section class="panel" data-step="building" ?data-on=${this.step==="building"} data-payments-picture=${t.id}>
      <h2><span class="t" title=${t.title}>${t.title}</span><small>${this.priceOf(t)} · ${k(t.recurrence)}${t.state==="closed"?` · ${s("סגורה")}`:""}</small><span class="sp"></span>
        ${t.recurrence==="monthly"&&a.length>1?n`<sw-dropdown dd-size="sm" label=${s("תקופה")} .items=${a} .value=${e.period} data-period
          @change=${l=>void this.pickCharge(t.id,l.detail.id)}></sw-dropdown>`:n`<span class="tag" data-period=${e.period}>${F(e.period,this.textLang())}</span>`}</h2>
      ${this.detailError?n`<div class="err" role="alert">${this.detailError}</div>`:d}
      <tenants-payments-picture .floors=${e.floors} name=${t.building_name} selected=${this.unitId}
        caption=${s("{n}/{t} שולמו · עד {d}",{n:r.counts.paid,t:r.total,d:A(e.rows[0]?.due_date??t.due_date)})}
        @unit-pick=${l=>this.pickUnit(l.detail.id)}></tenants-payments-picture>
      <div class="legend" aria-hidden="true">
        ${W.map(l=>n`<span><i class=${l==="exempt"?"ex":""} style="--c:${le[l]}"></i>${$(l)}</span>`)}
      </div>
    </section>`}attention(e){const t=e.rows.filter(o=>o.state==="reported"||o.state==="late").sort((o,i)=>o.state===i.state?0:o.state==="reported"?-1:1),a=j(this.lists.paged,Ae,t.length),r=O(t.length,a),l=Math.min(this.attentionPage,r);return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit="">
      <h2><span class="t">${s("דורש טיפול")}</span><small class="num">${t.length}</small></h2>
      ${t.length?n`<div class="rows scrollable" role="list" aria-label=${s("דורש טיפול")}>
          ${t.slice((l-1)*a,l*a).map(o=>n`<div role="listitem"><button type="button" class="well" data-attention=${o.unit_id} @click=${()=>this.pickUnit(o.unit_id)}>
            <span class="no" title=${o.unit_label}>${o.unit_label}</span>
            <div class="tx"><b title=${g(o)}>${g(o)}</b><small>${o.floor_name}${o.reported_at?` · ${s("דווח ב-{d}",{d:E(o.reported_at)})}`:""}</small></div>
            <span class="tag ${N(o.state)}">${$(o.state)}</span></button></div>`)}
        </div>
        ${r>1?n`<div class="foot"><span></span><sw-pager .page=${l} .pages=${r} @page-change=${o=>this.attentionPage=o.detail.page}></sw-pager></div>`:d}`:n`<sw-state-panel icon="check" state="empty" quiet heading=${s("אין מה לאשר")} hint=${s("אין דיווחים שממתינים לאישור ואין יחידות באיחור. בחרו יחידה בתמונה כדי לראות אותה.")}></sw-state-panel>`}
      <p class="hint" data-mode=${e.mode}>${this.modeText(e.mode)}</p>
    </section>`}priceOf(e){return ge({...e,split:e.split??"same",area_rate_minor:e.area_rate_minor??null},this.textLang(),ce)}modeText(e){return e==="treasurer_only"?s('רק הגזבר מסמן תשלום. לדיירים אין כפתור "שילמתי".'):e==="report_enough"?s('דיווח "שילמתי" של דייר מסמן מיד "שולם".'):s('דיווח "שילמתי" של דייר ממתין לאישור עם אמצעי תשלום ואסמכתה.')}unitPanel(){const e=this.detail;if(!e)return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit=""></section>`;const t=this.unitId?e.rows.find(m=>m.unit_id===this.unitId):void 0;if(!t)return this.attention(e);const a=e.charge,l=e.can_manage?we(t.state):[],o=m=>this.markFields.includes(m),i=ve(t),u=i.length>0&&t.state==="reported";return n`<section class="panel" data-step="unit" ?data-on=${this.step==="unit"} data-payments-unit=${t.unit_id}>
      <h2><button type="button" class="pill mini" data-back aria-label=${s("חזרה לרשימה")} @click=${()=>{this.unitId="",this.resetMark()}}><sw-icon name="list" size="15"></sw-icon></button>
        <span class="t" title=${g(t)}>${g(t)}</span><small>${t.floor_name}</small><span class="sp"></span>
        <span class="tag ${N(t.state)}" data-row-state=${t.state}>${$(t.state)}</span></h2>
      <dl class="facts">
        <dt>${s("סכום")}</dt><dd class="num" data-row-amount>${this.money(a,t.amount_minor??a.amount_minor)}${t.area_centi?` · ${s('{area} מ"ר',{area:G(t.area_centi,this.textLang())})}`:""}</dd>
        <dt>${s("תאריך יעד")}</dt><dd>${A(t.due_date)}</dd>
        ${t.reported_at?n`<dt>${s('דיווח "שילמתי"')}</dt><dd title=${i.join(" · ")}>${E(t.reported_at)}${t.reporters?.length?` · ${t.reporters.map(m=>m.name||s("כרטיס שנמחק")).join(", ")}`:""}${i.length?n`<span class="note-inline" ?data-with-row=${u} data-report-note>${i.join(" · ")}</span>`:d}</dd>`:d}
        ${u?n`<dt data-note-row>${s("הערת הדייר")}</dt><dd data-note-row data-report-note title=${i.join(" · ")}>${i.join(" · ")}</dd>`:d}
        ${t.state==="paid"?n`<dt>${s("אמצעי")}</dt><dd>${t.paid_via==="report"?s("לפי דיווח הדייר"):R(t.means)}</dd>
          ${t.reference?n`<dt>${s("אסמכתה")}</dt><dd title=${t.reference}>${t.reference}</dd>`:d}`:d}
        ${t.decided_at?n`<dt>${s("עודכן")}</dt><dd>${E(t.decided_at)}</dd>`:d}
      </dl>
      ${l.includes("paid")?n`<div class="act" data-approve>
          <sw-segmented block label=${s("אמצעי תשלום")} .options=${be.map(m=>({value:m,label:R(m)}))} .value=${this.means} data-means
            ?data-invalid=${o("means")} @change=${m=>{this.means=m.detail.value,this.markFields=this.markFields.filter(T=>T!=="means")}}></sw-segmented>
          <sw-field label=${s("אסמכתה")} hint=${s("מספר קבלה או אסמכתה קצרה. לא מספר כרטיס או חשבון.")}>
            <input data-reference maxlength=${$e} autocomplete="off" .value=${this.reference} aria-invalid=${o("reference")?"true":"false"}
              @input=${m=>{this.reference=m.target.value,this.markFields=this.markFields.filter(T=>T!=="reference")}} />
          </sw-field>
          <div class="row"><button type="button" class="pill primary" data-mark="paid" ?disabled=${this.busy} @click=${()=>void this.mark(t,"paid")}>
            <sw-icon name="check" size="16"></sw-icon>${t.state==="reported"?s("אישור התשלום"):s("סימון כשולם")}</button></div>
        </div>`:d}
      ${this.markError?n`<div class="err" role="alert" data-mark-error>${this.markError}</div>`:d}
      ${l.length?n`<div class="row wrap">
          ${l.includes("exempt")?n`<button type="button" class="pill" data-mark="exempt" ?disabled=${this.busy} @click=${()=>void this.mark(t,"exempt")}>${s("פטור")}</button>`:d}
          ${l.includes("unpaid")?n`<button type="button" class="pill" data-mark="unpaid" ?disabled=${this.busy} @click=${()=>void this.mark(t,"unpaid")}>${t.state==="reported"?s("דחיית הדיווח"):s('חזרה ל"לא שולם"')}</button>`:d}
        </div>`:n`<p class="hint">${s("צפייה בלבד: סימון תשלומים שמור לגזבר ולמי שקיבל הרשאה לנהל תשלומים.")}</p>`}
      <p class="hint mode-note" ?data-with-marks=${l.length>0}>${this.modeText(e.mode)}</p>
    </section>`}amountFields(e,t){return e.split==="kind"?n`<div class="full" data-kind-amounts><div class="kgrid" role="group" aria-label=${s("סכום לכל סוג יחידה")}>
          ${K.map(a=>n`<sw-field label=${C(a,"one",this.types,this.structure).text}><input data-kind-amount=${a} inputmode="decimal" dir="ltr" .value=${e.kindAmounts[a]}
            @input=${r=>this.setForm({kindAmounts:{...e.kindAmounts,[a]:r.target.value}})} /></sw-field>`)}</div>
        <p class="hint">${s("סוג בלי סכום לא נכלל בדרישה.")}</p>${t("kind_amounts")}</div>`:e.split==="area"?n`<sw-field label=${s('תעריף למ"ר')} hint=${e.currency==="ILS"?s("השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לשקל שלם."):s("השטח של כל יחידה מתוך מבנה הבניין, כפול התעריף, מעוגל לסכום שלם במטבע.")}>
        <input data-f="rate" inputmode="decimal" dir="ltr" .value=${e.rate} @input=${a=>this.setForm({rate:a.target.value})} />${t("area_rate_minor")}</sw-field>`:n`<sw-field label=${s("סכום ליחידה")}><input data-f="amount" inputmode="decimal" dir="ltr" .value=${e.amount} @input=${a=>this.setForm({amount:a.target.value})} />${t("amount_minor")}</sw-field>`}samePart(e){if(!e.length)return d;const t=E(e[0].created_at),a=e.length>1?s("כבר יש בבניין כמה דרישות עם אותה כותרת ואותו סכום. האחרונה נפתחה ב-{day}.",{day:t}):e[0].state==="closed"?s("כבר הייתה בבניין דרישה עם אותה כותרת, אותו סכום ואותו תאריך יעד. היא נפתחה ב-{day} ונסגרה.",{day:t}):e[0].recurrence==="monthly"?s("כבר פתוחה בבניין דרישה חודשית עם אותה כותרת ואותו סכום, מ-{day}. אם תיפתח עוד אחת, דיירים יתבקשו לשלם פעמיים.",{day:t}):s("כבר יש בבניין דרישה עם אותה כותרת, אותו סכום ואותו תאריך יעד. היא נפתחה ב-{day}. אם תיפתח עוד אחת, דיירים יתבקשו לשלם פעמיים.",{day:t});return n`<div class="same" role="status" data-preview-same><sw-icon name="warning" size="16"></sw-icon><span>${a}</span></div>`}previewPart(e){const t=this.textLang(),a=O(e.units.length,M),r=Math.min(this.previewPage,a),l=e.units.slice((r-1)*M,r*M),o=e.units.some(i=>i.problem==="no_area");return n`<div class="pv" data-preview>
      <p class="pv-sum" data-preview-total>${s('{n} יחידות · סה"כ {total}',{n:e.count,total:L(e.total_minor,e.currency,t)})}</p>
      ${this.samePart(e.same)}
      ${e.problems?n`<div class="err" role="alert" data-preview-problems>${s("אי אפשר לחשב סכום ל-{n} יחידות, והן מסומנות ברשימה. הדרישה תיפתח כשלכל יחידה יהיה סכום.",{n:e.problems})}
        ${o?s('את השטח מזינים במסך "מבנה הבניין".'):s("אפשר לתת סכום לסוג שלהן או להוציא אותן מהדרישה.")}</div>`:d}
      <div class="pv-list" role="list" aria-label=${s("הסכום של כל יחידה")} data-preview-list>
        ${l.map(i=>n`<div role="listitem" class="pv-row" data-preview-row=${i.unit_id} data-problem=${i.problem??d}>
          <span class="tx">${g(i)} <small>· ${i.floor_name}${i.unit_type===i.unit_kind?"":` · ${oe(i.unit_kind,this.types)}`}${i.area_centi?` · ${s('{area} מ"ר',{area:G(i.area_centi,t)})}`:""}</small></span>
          <b class="num">${i.amount_minor!==null?L(i.amount_minor,e.currency,t):de(i.problem)}</b></div>`)}
      </div>
      ${a>1?n`<div class="foot"><span></span><sw-pager .page=${r} .pages=${a} @page-change=${i=>this.previewPage=i.detail.page}></sw-pager></div>`:d}
      ${this.formMessage?n`<div class="err" role="alert" data-form-error>${this.formMessage}</div>`:d}
    </div>`}newDialog(){if(!this.newOpen)return d;const e=this.form,t=i=>{const u=this.formErrors[i],m=u==="required"&&i==="kind_amounts"?s("כתבו סכום לסוג אחד לפחות."):u==="required"?s("שדה חובה."):u==="too_long"?s("הטקסט ארוך מדי."):u==="amount"?s("כתבו סכום חיובי, עד שתי ספרות אחרי הנקודה."):u==="date"?s("בחרו תאריך."):u==="audience"?s("בחרו למי הדרישה."):u==="card_like"?s("הטקסט נראה כמו מספר כרטיס או חשבון. אין לרשום כאן פרטי תשלום."):u==="date_window"?s("תאריך התשלום רחוק מדי. בדרישה חודשית: עד חודש אחורה ועד שנה קדימה; בדרישה חד-פעמית: עד שנה לכל כיוון."):u==="link"?s("הקישור לא תקין. כתבו כתובת https מלאה של אתר התשלום, בלי שם משתמש לפני הכתובת."):this.formRefusal?.fields?.includes(i)?this.formMessage:"";return m?n`<span slot="message" class="err" role="alert" data-field-error=${i}>${m}</span>`:d},a=[...this.structure?.floors??[]].sort((i,u)=>u.level-i.level),r=(i,u)=>i.includes(u)?i.filter(m=>m!==u):[...i,u],l=ye.map(i=>({id:i,label:i==="ILS"?s("שקל (₪)"):i==="USD"?s("דולר ($)"):s("אירו (€)")})),o=this.list?.buildings.find(i=>i.id===this.buildingId)?.name??"";return this.newStep==="preview"&&this.preview?n`<sw-dialog open wide heading=${s("תצוגה מקדימה: {title}",{title:e.title.trim()})} subheading=${`${o} · ${q(e.split)}`} @close=${()=>this.newOpen=!1}>
        ${this.previewPart(this.preview)}
        <div class="foot" slot="footer">
          <button type="button" class="pill" data-preview-back @click=${()=>{this.newStep="form",this.formMessage="",this.formRefusal=null}}>${s("חזרה לעריכה")}</button>
          <button type="button" class="pill primary" data-save-charge ?disabled=${this.busy||this.preview.problems>0} @click=${()=>void this.saveNew()}>${s("פתיחת הדרישה")}</button>
        </div>
      </sw-dialog>`:n`<sw-dialog open wide heading=${s("דרישת תשלום חדשה")} subheading=${o} @close=${()=>this.newOpen=!1}>
      <div class="fgrid" data-new-charge>
        <sw-field class="full" label=${s("כותרת")}><input data-f="title" maxlength="100" .value=${e.title} placeholder=${s("למשל: ועד בית ינואר")} @input=${i=>this.setForm({title:i.target.value})} />${t("title")}</sw-field>
        <sw-segmented class="full" block label=${s("הסכום של כל יחידה")} .options=${ke.map(i=>({value:i,label:q(i)}))} .value=${e.split} data-f="split"
          @change=${i=>this.setForm({split:i.detail.value})}></sw-segmented>
        ${this.amountFields(e,t)}
        <sw-dropdown block label=${s("מטבע")} .items=${l} .value=${e.currency} data-f="currency" @change=${i=>this.setForm({currency:i.detail.id})}></sw-dropdown>
        <sw-field label=${e.recurrence==="monthly"?s("תאריך יעד ראשון"):s("תאריך יעד")}><input data-f="due" type="date" lang=${ne()} .value=${e.due_date} @input=${i=>this.setForm({due_date:i.target.value})} />${t("due_date")}</sw-field>
        <sw-segmented block label=${s("חזרה")} .options=${[{value:"once",label:k("once")},{value:"monthly",label:k("monthly")}]} .value=${e.recurrence} data-f="recurrence"
          @change=${i=>this.setForm({recurrence:i.detail.value})}></sw-segmented>
        <sw-segmented class="full" block label=${s("למי")} .options=${[{value:"all",label:s("כל הבניין")},{value:"floors",label:s("קומות")},{value:"units",label:s("יחידות")}]} .value=${e.scope} data-f="scope"
          @change=${i=>this.setForm({scope:i.detail.value})}></sw-segmented>
        ${e.scope==="floors"?n`<div class="full chips" role="group" aria-label=${s("קומות")} data-floors>
          ${a.map(i=>n`<button type="button" class="pill mini" aria-pressed=${e.floors.includes(i.id)?"true":"false"} @click=${()=>this.setForm({floors:r(e.floors,i.id)})}>${i.name}</button>`)}</div>`:d}
        ${e.scope==="units"?n`<div class="full chips" role="group" aria-label=${s("יחידות")} data-units>
          ${a.flatMap(i=>i.units).map(i=>n`<button type="button" class="pill mini" aria-pressed=${e.units.includes(i.id)?"true":"false"} @click=${()=>this.setForm({units:r(e.units,i.id)})}>${g(i)}</button>`)}</div>`:d}
        ${e.scope!=="units"&&e.split!=="kind"&&this.types.length?n`<div class="full chips" role="group" aria-label=${s("סוגי יחידות")} data-kinds>
          ${K.map(i=>{const u=C(i,"many",this.types,this.structure);return n`<button type="button" class="pill mini" data-kind-pick=${i} title=${u.full} aria-pressed=${e.kinds.includes(i)?"true":"false"} @click=${()=>this.setForm({kinds:r(e.kinds,i)})}>${u.text}</button>`})}</div>`:d}
        ${this.formErrors.audience?n`<div class="full">${t("audience")}</div>`:d}
        <sw-field label=${s("למי משלמים")} hint=${s("למשל: גזבר הוועד")}><input data-f="payee" maxlength="140" .value=${e.payee} @input=${i=>this.setForm({payee:i.target.value})} />${t("payee")}</sw-field>
        <sw-field label=${s("קישור לתשלום (רשות)")}><input data-f="link" dir="ltr" inputmode="url" maxlength="220" .value=${e.pay_link} placeholder="https://" @input=${i=>this.setForm({pay_link:i.target.value})} />${t("pay_link")}</sw-field>
        <p class="full hint">${s("אין כאן שדה לכרטיס אשראי, לחשבון בנק או להוראת קבע: התשלום עצמו נעשה מחוץ למערכת, והמערכת עוקבת רק אחרי המצב.")}</p>
        ${this.formMessage&&!this.formRefusal?.fields?.length?n`<div class="full err" role="alert" data-form-error>${this.formMessage}</div>`:d}
      </div>
      <div class="foot" slot="footer">
        <button type="button" class="pill" @click=${()=>this.newOpen=!1}>${s("ביטול")}</button>
        <button type="button" class="pill primary" data-preview-charge ?disabled=${this.busy} @click=${()=>void this.previewNew()}>${s("תצוגה מקדימה")}</button>
      </div>
    </sw-dialog>`}canManageBuilding(){return!!this.list?.buildings.find(e=>e.id===this.buildingId)?.can_manage}render(){if(this.off)return n`<sw-state-panel icon="list" state="empty" heading=${s("מעקב התשלומים לא פעיל")} hint=${s("המודול כבוי, הלשונית כבויה בבניינים, או שאין לכם הרשאה לראות תשלומים.")} data-payments-off></sw-state-panel>`;if(this.loadError)return n`<sw-state-panel state="error" heading=${s("התשלומים לא נטענו")} hint=${this.loadError} actionLabel=${s("לנסות שוב")} @action=${()=>void this.loadList()}></sw-state-panel>`;const e=this.list;if(!e)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!e.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${s("אין בניינים להצגה")} hint=${s("אין בניין שמעקב התשלומים פעיל בו ומותר לכם לראות אותו.")} data-no-buildings></sw-state-panel>`;const t=this.detail,a=this.canManageBuilding();return n`
      <div class="bar">
        <sw-segmented label=${s("הצגה")} .options=${[{value:"open",label:s("פתוחות")},{value:"closed",label:s("סגורות")},{value:"all",label:s("הכול")}]} .value=${this.filter} data-filter
          @change=${r=>{this.filter=r.detail.value,this.listPage=1,this.chargeId="",this.loadList()}}></sw-segmented>
        ${this.buildingPicker()}
        ${this.chargePicker()}
        <span class="sp"></span>
        ${t?n`<button type="button" class="pill" data-export @click=${()=>void this.exportPeriod()}><sw-icon name="download" size="16"></sw-icon><span class="lb">${s("ייצוא")}</span></button>`:d}
        ${t&&t.can_manage&&t.charge.state==="open"?n`<button type="button" class="pill" data-close-charge @click=${()=>void this.closeDemand()}><sw-icon name="lock" size="16"></sw-icon><span class="lb">${s("סגירת הדרישה")}</span></button>`:d}
        ${t&&t.can_delete?n`<button type="button" class="pill danger" data-delete-charge aria-label=${s("מחיקת הדרישה")} title=${s("אפשר למחוק דרישה שאף אחד עוד לא שילם, דיווח או קיבל עליה פטור")} @click=${()=>void this.deleteDemand()}><sw-icon name="trash" size="16"></sw-icon><span class="lb">${s("מחיקה")}</span></button>`:d}
        ${a?n`<button type="button" class="pill primary" data-new-charge-open @click=${()=>void this.openNew()}><sw-icon name="plus" size="16"></sw-icon><span class="lb">${s("דרישה חדשה")}</span></button>`:d}
      </div>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:d}
      ${this.kpis()}
      <sw-segmented class="steps" block label=${s("תצוגה")} .options=${[{value:"building",label:s("הבניין")},{value:"unit",label:s("היחידה")}]} .value=${this.step}
        @change=${r=>this.step=r.detail.value}></sw-segmented>
      <div class="cols">${this.chargesPanel()}${this.picturePanel()}${this.unitPanel()}</div>
      ${this.newDialog()}`}};c.styles=[xe,J`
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
    .same { display: flex; gap: var(--sw-s-2); align-items: flex-start; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .same sw-icon { color: var(--sw-warning-text); flex: none; margin-block-start: var(--sw-s-1); }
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
  `];p([h()],c.prototype,"list",2);p([h()],c.prototype,"off",2);p([h()],c.prototype,"loadError",2);p([h()],c.prototype,"buildingId",2);p([h()],c.prototype,"filter",2);p([h()],c.prototype,"listPage",2);p([h()],c.prototype,"chargeId",2);p([h()],c.prototype,"detail",2);p([h()],c.prototype,"detailError",2);p([h()],c.prototype,"unitId",2);p([h()],c.prototype,"attentionPage",2);p([h()],c.prototype,"step",2);p([h()],c.prototype,"means",2);p([h()],c.prototype,"reference",2);p([h()],c.prototype,"markError",2);p([h()],c.prototype,"markFields",2);p([h()],c.prototype,"busy",2);p([h()],c.prototype,"notice",2);p([h()],c.prototype,"newOpen",2);p([h()],c.prototype,"form",2);p([h()],c.prototype,"formErrors",2);p([h()],c.prototype,"formRefusal",2);p([h()],c.prototype,"formMessage",2);p([h()],c.prototype,"structure",2);p([h()],c.prototype,"types",2);p([h()],c.prototype,"newStep",2);p([h()],c.prototype,"preview",2);p([h()],c.prototype,"previewPage",2);c=p([X("tenants-payments")],c);export{c as TenantsPayments};
