import{a as P,K as M,hf as z,z as v,b as n,eH as s,A as c,gt as g,hg as O,n as D,E as S,o as m,q as T}from"./index-quW4A4Qy.js";import"./sw-chip-aGInwGg8.js";import"./sw-pager-B3LOY2zA.js";import"./sw-steps-CEhxAO5A.js";import{f as B,c as L,a as j,b as H}from"./settings-tree-BPwM_Tg3.js";import{R as A}from"./row-fit-BTcTaaPV.js";import{p as I,d as F,k as C,i as E,m as K,n as U,a as b,b as q,c as N,e as W,f as Y,g as G,h as V,j as J,l as Q,r as X,o as _,q as Z,s as tt,t as et}from"./meter-card-base-6lVZvFmR.js";import{d as R,f as st}from"./format-DqcCWK5f.js";import{e as at}from"./styles-CcV5v6ks.js";import"./sw-logo-art-PLtEZJxU.js";import"./meters-page-base-BTHstYf_.js";import"./elec-format-BZMQI6J0.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./every-page-BEFDLf7E.js";import"./long-lists-DylBGJgC.js";import"./page-fit-aHPGaKNe.js";import"./load-state-DNbMhxEC.js";import"./load-state-logic-BQY85pC8.js";import"./electricity-billing-Biil0gYz.js";import"./customers-C8fry38y.js";import"./confirm-dialog-CjXj-M4o.js";import"./doors-C3R-mCQi.js";import"./customer-card-CapSpxt2.js";import"./unit-name-D0aZWd44.js";import"./payments-words-qg5Rl06P.js";import"./unit-types-logic-aK723XE8.js";import"./routes-DXdCZrqj.js";import"./seen-dRfXGfiL.js";import"./tenants-S_CBAq5U.js";import"./sw-chip-choice-CwSi9bxu.js";import"./live-CwXAA-nC.js";import"./sw-place-tree-DQeDNvJg.js";import"./sub-area-rows-DuRa2cfb.js";import"./folded-places-RJX7BCR6.js";import"./toast-controller-BPX0Tkjm.js";import"./sw-table-B-Mgn8mU.js";import"./zone-time-Ccu8Spqn.js";import"./electricity-readings-C_ymIUX8.js";import"./fixtures-D0j0Y8YX.js";import"./reading-use-B4eEGDks.js";import"./model-LwOSTYnY.js";import"./customer-form-3Z2ozawu.js";import"./if-defined-BZBrkwZX.js";import"./shared-edit-tLRCOwGK.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./electricity-totals-CNtCCPGK.js";import"./bubble-chrome-E0fhNrC5.js";import"./electricity-control-ZHqAn_N4.js";import"./model-LNuxDiit.js";import"./meter-readings-ZpinyEZG.js";import"./saved-value-DitFW9II.js";import"./way-back-CyGI6OSS.js";var it=Object.defineProperty,nt=Object.getOwnPropertyDescriptor,p=(t,e,i,a)=>{for(var r=a>1?void 0:a?nt(e,i):e,o=t.length-1,h;o>=0;o--)(h=t[o])&&(r=(a?h(e,i,r):h(r))||r);return a&&r&&it(e,i,r),r};let y=null;const x=[s("בחירה"),s("שם ומיקום"),s("בדיקה וחיבור")],rt=[[56,60],[60,108],[54,60]];let d=class extends P{constructor(){super(...arguments),this.bubbleSkin=new M(this),this.taken=[],this.phase="loading",this.error="",this.data=null,this.step=0,this.page=1,this.q="",this.filter="new",this.picked=new Set,this.drafts=new Map,this.approved=0,this.onlyPending=!1,this.checks=null,this.noReadingToo=!1,this.busy=!1,this.actionError="",this.result=null,this.clocksOpen=!1,this.clocksDone=0,this.phone=!1,this.boxH=340,this.groups=[],this.seq=0,this.onMq=()=>{this.phone=!!this.mq?.matches,this.fit.reset()},this.onSize=()=>{this.fit.reset(),this.requestUpdate()},this.fit=new A(this,{box:()=>this.renderRoot.querySelector("[data-connect-list]"),rows:()=>[...this.renderRoot.querySelectorAll("[data-connect-row]")],page:()=>this.page,setPage:t=>this.page=t})}connectedCallback(){super.connectedCallback(),this.mq=globalThis.matchMedia?.("(max-width: 47.9375em)"),this.mq?.addEventListener("change",this.onMq),this.onMq(),window.addEventListener("resize",this.onSize),this.load()}disconnectedCallback(){this.mq?.removeEventListener("change",this.onMq),window.removeEventListener("resize",this.onSize),super.disconnectedCallback()}updated(t){(t.has("step")||t.has("result")||t.has("checks")||t.has("approved")||t.has("clocksOpen")||t.has("clocksDone"))&&this.phase==="ready"&&this.updateComplete.then(()=>z(this.renderRoot.querySelector(".cw")));const e=this.renderRoot.querySelector("[data-connect-list]")?.clientHeight;!e||e===this.boxH||(this.boxH=e,this.fit.reset(),this.requestUpdate())}fire(t){this.dispatchEvent(new CustomEvent(t,{bubbles:!0,composed:!0}))}async load(){this.phase="loading";try{const t=await B();this.data=t,this.groups=I(t),this.drafts=new Map(t.items.map(e=>[e.counter.ref,F(e)])),this.resume(t.items),this.phase="ready"}catch(t){this.error=v(t),this.phase="error"}}resume(t){const e=y;y=null;const i=t.filter(a=>e?.picked.has(a.counter.ref)&&C(a)==="new").map(a=>a.counter.ref);!e||!i.length||(this.picked=new Set(i),this.drafts=new Map([...this.drafts].map(([a,r])=>[a,{...r,...e.drafts.get(a),suggestPlace:r.suggestPlace}])),this.step=1)}get chosen(){return(this.data?.items??[]).filter(t=>this.picked.has(t.counter.ref))}listed(){return(this.data?.items??[]).filter(t=>E(t,this.filter)&&K(t,this.q))}draft(t){return this.drafts.get(t)}setDraft(t,e){this.drafts=new Map(this.drafts).set(t,{...this.draft(t),...e})}errors(){const t=this.data?.items??[],e={electricity:this.taken,water:t.filter(i=>i.medium==="water"&&i.already_name).map(i=>i.already_name)};return U(this.chosen.map(i=>({ref:i.counter.ref,medium:i.medium,name:this.draft(i.counter.ref).name})),e)}go(t){this.step=t,this.page=1,this.onlyPending=!1,this.actionError="",this.fit.reset(),t===2&&this.check()}toggle(t,e){const i=new Set(this.picked);for(const a of t)e?i.add(a):i.delete(a);this.picked=i}approveAll(){const t=new Map(this.drafts);let e=0;for(const i of this.chosen){const a=this.draft(i.counter.ref);b(a)&&(t.set(i.counter.ref,q(a)),e+=1)}this.drafts=t,this.approved=e,this.onlyPending=!1,this.page=1,this.fit.reset()}async check(){const t=++this.seq;this.checks=null,this.actionError="";try{const e=await L(this.items(this.chosen));t===this.seq&&(this.checks=N(e))}catch(e){t===this.seq&&(this.actionError=v(e))}}items(t){const e=this.data,i=new Map((this.checks??[]).map(a=>[a.ref,a]));return t.map(a=>W(a,this.draft(a.counter.ref),e,this.noReadingToo,i.get(a.counter.ref)))}async save(){const t=new Set((this.checks??[]).filter(e=>e.ok).map(e=>e.ref));if(!(!t.size||this.busy)){this.busy=!0,this.actionError="";try{const e=await j(this.items(this.chosen.filter(r=>t.has(r.counter.ref))));this.result=e;const i=new Map(e.items.filter(r=>r.status!=="failed").map(r=>[r.ref,r.meter_id])),a=this.data;this.data={...a,items:a.items.map(r=>i.has(r.counter.ref)?{...r,already_meter_id:i.get(r.counter.ref),already_name:this.draft(r.counter.ref).name.trim()}:r)},this.page=1,this.fit.reset(),e.created&&this.fire("connected")}catch(e){this.actionError=v(e)}finally{this.busy=!1}}}showClocks(t){this.clocksOpen=t,this.clocksDone=0,this.actionError="",this.page=1,this.fit.reset()}async saveClocks(){const t=this.data;if(!(this.busy||!t.clocks.length)){this.busy=!0,this.actionError="";try{this.clocksDone=await H(t.clocks.map(e=>e.meter_id)),this.data={...t,clocks:[]},this.page=1,this.fit.reset(),this.fire("connected")}catch(e){this.actionError=v(e)}finally{this.busy=!1}}}retry(){const t=this.result,e=new Set(t.items.filter(i=>i.status!=="failed").map(i=>i.ref));this.picked=new Set([...this.picked].filter(i=>!e.has(i))),this.result=null,this.go(2)}value(t,e){return t==null?n`<span class="mut">-</span>`:n`<span class="num b">${R(t)}</span> <span class="mut">${e==="m3"?s("מ״ק"):s("קוט״ש")}</span>`}list(t,e,i,a,r=c,o=!1){const h=this.fit.take(Math.max(1,Math.floor(this.boxH/rt[this.step][this.phone?1:0]))),l=Y(e.length,h),f=G(e,this.page,h);return n`<div class="rows ${t}" data-connect-list ?data-ratio=${o}>${e.length?f.map(i):n`<div class="mut" style="margin:auto" data-connect-none>${a}</div>`}</div>
      <div class="foot"><div class="grow mut">${typeof r=="function"?r(f,h):r}</div><sw-pager .page=${Math.min(this.page,l)} .pages=${l} @page-change=${u=>this.page=u.detail.page}></sw-pager></div>`}filterChip(t,e){const i=(this.data?.items??[]).filter(a=>E(a,t)).length;return!i&&t!=="new"?c:n`<sw-chip data-connect-filter=${t} ?selected=${this.filter===t} .count=${i} @click=${()=>{this.filter=t,this.page=1}}>${e}</sw-chip>`}renderChoose(){const t=this.listed(),e=t.filter(a=>C(a)==="new").map(a=>a.counter.ref),i=e.filter(a=>this.picked.has(a)).length;return n`<div class="bar">
        <sw-field type="search" data-connect-search placeholder=${s("חיפוש לפי שם, דגם או אזור")} .value=${this.q} @input=${a=>{this.q=a.target.value,this.page=1}}></sw-field>
        ${this.filterChip("new",s("אפשר לחבר"))}${this.filterChip("doubt",s("כדאי לבדוק"))}${this.filterChip("connected",s("כבר מחוברים"))}${this.filterChip("blocked",s("לא זמינים"))}
      </div>
      ${e.length||this.data?.clocks.length?n`<div class="pick">${e.length?n`<sw-checkbox data-connect-all label=${this.q||this.filter!=="new"?s("לבחור את כל {n} המונים ברשימה",{n:e.length}):s("לבחור את כל {n} המונים",{n:e.length})}
        ?checked=${i===e.length} ?indeterminate=${i>0&&i<e.length} @change=${a=>this.toggle(e,g(a))}></sw-checkbox>`:c}
        ${this.data?.clocks.length?n`<div class="clk" data-connect-clocks><span>${s("מונים קיימים שאפשר להשלים להם שעון קריאה: {n}",{n:this.data.clocks.length})}</span>
          <sw-button size="sm" data-connect-clocks-open @click=${()=>this.showClocks(!0)}>${s("פרטים")}</sw-button></div>`:c}</div>`:c}
      ${this.list("s0",t,a=>this.chooseRow(a),this.q?s("לא נמצא מונה מתאים לחיפוש"):s("אין כאן מונים"),n`<span data-connect-count>${this.picked.size===1?s("נבחר מונה אחד"):this.picked.size?s("נבחרו {n} מונים",{n:this.picked.size}):""}</span>`)}`}renderClocks(){return this.clocksDone?n`<div class="done" data-connect-clocks-done=${this.clocksDone}><div class="alert ok" role="status"><div class="grow">${this.clocksDone===1?s("שעון הקריאה הושלם למונה אחד."):s("שעון הקריאה הושלם ל-{n} מונים.",{n:this.clocksDone})}</div></div></div>`:n`<div class="alert info"><div class="grow">${s("שעון הקריאה אומר מתי המונה נקרא באמת. אחרי ההשלמה, מונה שלא נקרא זמן רב יופיע כלא מדווח, גם אם הערך האחרון שלו עדיין מוצג. קריאות, צריכה וחשבונות לא משתנים.")}</div></div>
      ${this.list("sc",this.data?.clocks??[],t=>this.clockRow(t),s("אין כאן מונים"),this.actionError?n`<span class="msg" role="alert" data-connect-error>${this.actionError}</span>`:c)}`}clockRow(t){const e=t.state_after===t.state?s("בלי שינוי במצב"):s("יופיע כלא מדווח");return n`<div class="r" data-connect-row=${t.meter_id}>
      <div class="two"><div class="t1" title=${t.name}>${t.name}</div><div class="t2">${s("נקרא לאחרונה: {when}",{when:st(t.read_at)})}</div></div>
      <div class="say"><span class="chip ${t.state_after===t.state?"c-mut":"c-warn"}">${e}</span></div>
    </div>`}chooseRow(t){const e=t.counter.ref,i=V(t),a=i?"":J(t),r=Q(t),o=t.already_name??t.name,h=[t.model,t.area_name].filter(Boolean).join(" · ");return n`<label class="r" data-connect-row=${e} ?data-closed=${!!i} title=${o}>
      <sw-checkbox in-label label=${o} labelHidden ?checked=${this.picked.has(e)} ?disabled=${!!i} @change=${l=>this.toggle([e],g(l))}></sw-checkbox>
      <div class="two"><div class="t1">${o}</div>${h?n`<div class="t2">${h}</div>`:c}</div>
      <div class="t2 what" title=${r.full||c}>${r.short}</div>
      <div class="val">${this.value(t.counter.value,t.counter.unit)}</div>
      <div class="say">${i?n`<span class="chip c-mut" title=${i}>${i}</span>`:a?n`<span class="chip c-warn" data-doubt title=${a}>${a}</span>`:c}</div>
    </label>`}renderPlace(){const t=this.chosen,e=t.filter(u=>b(this.draft(u.counter.ref))),i=this.errors(),a=t.filter(u=>i.get(u.counter.ref)||this.ratioBad(u)),r=this.onlyPending&&e.length?e:t,o=(u,$)=>{const w=u.some(k=>a.includes(k))?-1:r.findIndex(k=>a.includes(k));return w<0?c:n`<span style=${O} data-connect-bad-page> · ${s("עמוד {page} ברשימה",{page:Math.floor(w/$)+1})}</span>`},h=e.filter(u=>this.draft(u.counter.ref).suggestMain).length,l=e.length-h,f=[l?l===1?s("מיקום למונה אחד"):s("מיקום ל-{n} מונים",{n:l}):"",h?h===1?s("מונה ראשי אחד"):s("{n} מונים ראשיים",{n:h}):""].filter(Boolean);return n`${e.length?n`<div class="alert info" role="status" data-connect-suggest><div class="grow">${s("הצעה: {what}.",{what:f.join(", ")})}</div>
            ${e.length<t.length?n`<sw-chip data-connect-pending ?selected=${this.onlyPending} @click=${()=>{this.onlyPending=!this.onlyPending,this.page=1}}>${s("רק ההצעות")}</sw-chip>`:c}
            <sw-button size="sm" variant="primary" data-connect-approve @click=${()=>this.approveAll()}>${e.length===1?s("אישור ההצעה"):s("אישור {n} ההצעות",{n:e.length})}</sw-button></div>`:this.approved?n`<div class="alert ok" role="status" data-connect-approved><div class="grow">${s("ההצעות אושרו. אפשר לשנות כל מונה ברשימה.")}</div></div>`:c}
      <elec-place-gap .places=${this.data} back=${s("חזרה לחיבור המונים")} @leave=${()=>y={picked:this.picked,drafts:this.drafts}}></elec-place-gap>
      ${this.list("s1",r,u=>this.placeRow(u,i.get(u.counter.ref)??""),"",a.length?(u,$)=>n`<span class="msg" role=${u.some(w=>a.includes(w))?c:"alert"} data-connect-bad>${a.length===1?s("מונה אחד צריך תיקון: {name}",{name:this.draft(a[0].counter.ref).name||a[0].name}):s("{n} מונים צריכים תיקון",{n:a.length})}${o(u,$)}</span>`:n`${this.phone?"":s("מונה ראשי מודד גם את המונים שאחריו, ולכן לא נספר בסך הכול. מונה בלי יחידה הוא משותף.")}`,t.some(u=>!u.ratio_included&&u.medium==="electricity"))}`}take(t,e){const i=e.currentTarget.closest(".r");this.setDraft(t,q(this.draft(t))),this.updateComplete.then(()=>z(i?.querySelector("select")))}ratioBad(t){return!t.ratio_included&&t.medium==="electricity"&&X(this.draft(t.counter.ref).ratio)==null}placeRow(t,e){const i=t.counter.ref,a=this.draft(i),r=a.suggestPlace?_(a.suggestPlace,this.data):"",o=[a.suggestMain?s("מונה ראשי"):"",r].filter(Boolean).join(" · "),h=!t.ratio_included&&t.medium==="electricity";return n`<div class="r" role="group" aria-label=${t.name} data-connect-row=${i}>
      <div class="two name"><input data-connect-name dir="auto" aria-label=${s("שם המונה")} aria-describedby=${e?`why-${i}`:c} title=${a.name} maxlength="120" autocomplete="off" class=${e?"err":""} aria-invalid=${e?"true":"false"} .value=${a.name}
        @input=${l=>this.setDraft(i,{name:l.target.value})} />${e?n`<div class="msg t2" style="color:var(--sw-danger-text)" title=${e} role="alert" id=${`why-${i}`} data-connect-name-error>${e}</div>`:c}</div>
      <div class="two"><sw-field><select data-connect-place ?disabled=${!this.groups.length} aria-label=${s("מיקום של {name}",{name:a.name})} @change=${l=>this.setDraft(i,{place:l.target.value,suggestPlace:""})}>
        <option value="" ?selected=${!a.place}>${s("בלי מיקום")}</option>
        ${this.groups.map(l=>n`<optgroup label=${l.label}>${l.options.map(f=>n`<option value=${f.key} ?selected=${f.key===a.place}>${f.label}</option>`)}</optgroup>`)}</select></sw-field>
        ${o?n`<div class="hint"><button type="button" class="take" data-connect-take title=${s("הצעה: {what}",{what:o})} @click=${l=>this.take(i,l)}><sw-icon name="check" size="14"></sw-icon><span>${s("הצעה: {what}",{what:o})}</span></button></div>`:c}</div>
      ${h?n`<label class="ratio two"><input data-connect-ratio inputmode="decimal" dir="ltr" placeholder="200/5" class=${this.ratioBad(t)?"err":""} aria-invalid=${this.ratioBad(t)?"true":"false"} .value=${a.ratio} @input=${l=>this.setDraft(i,{ratio:l.target.value})} /><span class="t2">${s("יחס שנאי")}</span></label>`:c}
      <sw-checkbox data-connect-main label=${s("מונה ראשי")} ?checked=${a.main} @change=${l=>this.setDraft(i,{main:g(l),suggestMain:!1})}></sw-checkbox>
    </div>`}renderCheck(){if(this.result)return this.renderResult(this.result);const t=this.checks;if(!t)return this.actionError?n`<sw-state-panel state="error" heading=${s("הבדיקה נכשלה")} hint=${this.actionError} actionLabel=${s("נסה שוב")} @action=${()=>void this.check()}></sw-state-panel>`:n`<div class="rows" aria-busy="true" data-connect-checking>${Array.from({length:6},()=>n`<div class="r" style="grid-template-columns:1fr 8em"><div class="skl" style="inline-size:46%"></div><div class="skl"></div></div>`)}</div>`;const e=t.filter(o=>o.ok).length,i=t.length-e,a=t.filter(o=>[...o.problems,...o.warnings].includes("no_reading")).length,r=this.chosen.filter(o=>b(this.draft(o.counter.ref))).length;return n`<div class="alert ${i?"warn":"ok"}" role="status" data-connect-summary=${`${e}/${t.length}`}><div class="grow">
          ${i?e?s("{ok} מונים מוכנים לחיבור, {held} לא יחוברו עכשיו.",{ok:e,held:i}):s("אף מונה לא מוכן לחיבור."):e===1?s("המונה מוכן לחיבור."):s("כל {n} המונים מוכנים לחיבור.",{n:e})}
          ${r?n` <span data-connect-loose>${r===1?s("הצעת מיקום אחת לא אושרה ולא תישמר."):s("{n} הצעות מיקום לא אושרו ולא יישמרו.",{n:r})}</span>`:c}</div>
        <sw-button size="sm" icon="refresh" data-connect-recheck @click=${()=>void this.check()}>${s("בדיקה חוזרת")}</sw-button></div>
      ${a?n`<sw-checkbox data-connect-silent label=${a===1?s("לחבר גם מונה אחד שאין לו קריאה עכשיו"):s("לחבר גם {n} מונים שאין להם קריאה עכשיו",{n:a})} ?checked=${this.noReadingToo}
        @change=${o=>{this.noReadingToo=g(o),this.check()}}></sw-checkbox>`:c}
      ${this.list("s2",t,o=>this.checkRow(o),"",this.actionError?n`<span class="msg" role="alert" data-connect-error>${this.actionError}</span>`:n`${s("הקריאה שמוצגת כאן היא נקודת ההתחלה של המונה.")}`)}`}checkRow(t){const e=this.draft(t.ref),i=e.place?_(e.place,this.data):"",a=[e.main?s("מונה ראשי"):"",i||(e.main?"":s("בלי מיקום"))].filter(Boolean).join(" · "),r=Z(t);return n`<div class="r" data-connect-row=${t.ref} data-ok=${t.ok?"true":"false"}>
      <div class="two"><div class="t1" title=${e.name}>${e.name}</div><div class="t2">${a}</div></div>
      <div class="val">${this.value(t.value,t.unit)}</div>
      <div class="val pow">${t.power_kw==null?c:n`<span class="num">${R(t.power_kw)}</span> <span class="mut">${s("קילוואט")}</span>`}</div>
      <div class="say">${t.ok&&!r?n`<span class="chip c-ok">${s("מוכן")}</span>`:n`<span class="chip ${t.ok?"c-warn":"c-err"}" title=${r} data-connect-why>${r}</span>`}</div>
    </div>`}renderResult(t){const e=tt(t),i=t.items.filter(r=>e.has(r.ref)),a=(this.checks??[]).filter(r=>!r.ok).length;return n`<div class="done" data-connect-result=${`${t.created}/${t.existing}/${t.failed}`}>
      <div class="alert ${t.failed?"warn":"ok"}" role="status"><div class="grow">
        <b>${t.created===1?s("מונה אחד חובר."):s("{n} מונים חוברו.",{n:t.created})}</b>
        ${t.existing?n` ${t.existing===1?s("מונה אחד כבר היה מחובר."):s("{n} כבר היו מחוברים.",{n:t.existing})}`:c}
        ${t.failed?n` ${t.failed===1?s("מונה אחד לא נשמר."):s("{n} לא נשמרו.",{n:t.failed})}`:c}
        ${a?n` ${a===1?s("מונה אחד לא היה מוכן ונשאר בחוץ."):s("{n} לא היו מוכנים ונשארו בחוץ.",{n:a})}`:c}</div></div>
      ${i.length?this.list("s2",i,r=>n`<div class="r" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)" data-connect-row=${r.ref}><div class="t1">${this.draft(r.ref).name}</div><div class="say"><span class="chip c-err">${et(r.problem)}</span></div></div>`,""):n`<div class="mut">${s("הקריאות נאספות מעכשיו. הצריכה הראשונה תופיע אחרי הקריאה הבאה של כל מונה.")}</div>`}
    </div>`}renderBody(){return this.phase==="loading"?n`<div class="rows" aria-busy="true" data-connect-loading>${Array.from({length:7},()=>n`<div class="r" style="grid-template-columns:1fr 8em"><div class="skl" style="inline-size:42%"></div><div class="skl"></div></div>`)}</div>`:this.phase==="error"?n`<sw-state-panel state="error" heading=${s("לא ניתן לחפש מונים")} hint=${this.error} actionLabel=${s("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`:this.data?.items.length?this.clocksOpen?this.renderClocks():this.step===0?this.renderChoose():this.step===1?this.renderPlace():this.renderCheck():n`<sw-state-panel icon="bolt" state="empty" heading=${s("לא נמצאו מונים")} hint=${s("מונה מופיע כאן אחרי שהמכשיר שלו מחובר ומדווח צריכה. אפשר גם לבחור חיישן ידנית.")} data-connect-empty></sw-state-panel>`}renderFooter(){const t=this.phase==="ready"&&!!this.data?.items.length,e=n`<sw-button slot="footer" variant="ghost" data-connect-manual @click=${()=>this.fire("manual")}>${s("בחירה ידנית")}</sw-button>`,i=n`<sw-button slot="footer" data-connect-cancel @click=${()=>this.fire("close")}>${s("ביטול")}</sw-button>`,a=n`<sw-button slot="footer" data-connect-back ?disabled=${this.busy} @click=${()=>this.go(this.step-1)}>${s("חזרה")}</sw-button>`;if(!t)return n`${e}${i}`;if(this.result){const o=this.result.failed+(this.checks??[]).filter(h=>!h.ok).length;return n`${o?n`<sw-button slot="footer" data-connect-retry @click=${()=>this.retry()}>${o===1?s("ניסיון נוסף למונה שנשאר"):s("ניסיון נוסף ל-{n} שנשארו",{n:o})}</sw-button>`:c}
        <sw-button slot="footer" variant="primary" data-connect-done @click=${()=>this.fire("close")}>${s("סיום")}</sw-button>`}if(this.clocksOpen){const o=this.data?.clocks.length??0;return n`${o?n`<sw-button slot="footer" variant="primary" data-connect-clocks-save ?disabled=${this.busy} @click=${()=>void this.saveClocks()}>${this.busy?s("שומר…"):o===1?s("השלמה למונה אחד"):s("השלמה ל-{n} מונים",{n:o})}</sw-button>`:c}
        <sw-button slot="footer" data-connect-back ?disabled=${this.busy} @click=${()=>this.showClocks(!1)}>${s("חזרה")}</sw-button>`}if(this.step===0)return n`<sw-button slot="footer" variant="primary" data-connect-next ?disabled=${!this.picked.size} @click=${()=>this.go(1)}>${s("המשך")}</sw-button>${e}${i}`;if(this.step===1){const o=this.errors(),h=this.chosen.some(l=>o.get(l.counter.ref)||this.ratioBad(l));return n`<sw-button slot="footer" variant="primary" data-connect-next ?disabled=${h} @click=${()=>this.go(2)}>${s("המשך לבדיקה")}</sw-button>${a}`}const r=(this.checks??[]).filter(o=>o.ok).length;return n`<sw-button slot="footer" variant="primary" data-connect-save ?disabled=${!r||this.busy} @click=${()=>void this.save()}>${this.busy?s("מחבר…"):r===1?s("חיבור המונה"):s("חיבור {n} מונים",{n:r})}</sw-button>${a}`}render(){const t=this.phase==="ready"&&!!this.data?.items.length&&!this.result&&!this.clocksOpen;return n`<sw-dialog open xl heading=${this.clocksOpen?s("השלמת שעון קריאה"):s("חיבור מונים")} subheading=${t&&this.phone?s("שלב {n} מתוך 3: {name}",{n:this.step+1,name:x[this.step]}):""} ?locked=${this.busy} data-connect-dialog @close=${e=>{e.stopPropagation(),this.fire("close")}}>
      <div class="cw" role="group" aria-label=${t?s("שלב {n} מתוך 3: {name}",{n:this.step+1,name:x[this.step]}):this.clocksOpen?s("השלמת שעון קריאה"):s("חיבור מונים")} data-connect-step=${this.clocksOpen?"clocks":this.result?"done":this.step+1}>
        ${t&&!this.phone?n`<sw-steps .steps=${x} .current=${this.step}></sw-steps>`:c}
        ${this.renderBody()}
      </div>
      ${this.renderFooter()}
    </sw-dialog>`}};d.styles=[at,D`
      :host {
        display: contents;
      }
      /* the whole of the dialog's body: what is left of the screen after the dialog's head, foot and margins; the list takes the rest */
      .cw {
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        block-size: min(calc(var(--sw-s-10) * 19), calc(100dvh - var(--sw-s-10) * 4.75));
        min-inline-size: 0;
        outline: 0;
      }
      .pick {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-1) var(--sw-s-4);
      }
      .clk {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        color: var(--sw-text-2);
        text-wrap: balance;
      }
      .bar {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--sw-s-2) var(--sw-s-3);
        min-block-size: var(--elec-key-md);
      }
      .bar sw-field {
        flex: 0 1 calc(var(--sw-s-10) * 6.5);
      }
      .rows {
        flex: 1 1 0;
        min-block-size: 0;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .r {
        flex: none;
        display: grid;
        align-items: center;
        gap: var(--sw-s-1) var(--sw-s-3);
        padding: var(--sw-s-2) var(--sw-s-1);
        border-block-end: thin solid var(--sw-border);
        min-inline-size: 0;
      }
      .r:last-child {
        border-block-end: 0;
      }
      .s0 .r {
        grid-template-columns: auto minmax(0, 1.5fr) minmax(0, 1.1fr) calc(var(--sw-s-10) * 3.75) minmax(0, calc(var(--sw-s-10) * 6.75));
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
        cursor: pointer;
      }
      .s0 .r[data-closed] {
        cursor: default;
      }
      .s1 .r {
        grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) auto;
        min-block-size: calc(var(--sw-s-10) + var(--sw-s-5));
        align-items: start;
        align-content: center;
      }
      /* beside the controls, not beside what is written under them; always the last column, also in a row with no ratio */
      .s1 sw-checkbox {
        grid-column: -2 / -1;
        min-block-size: max(var(--sw-ctl-h-lg), var(--elec-touch));
        align-content: center;
      }
      .s1[data-ratio] .r {
        grid-template-columns: minmax(0, 1.3fr) minmax(0, 1.2fr) calc(var(--sw-s-10) * 3) auto;
      }
      .s2 .r {
        grid-template-columns: minmax(0, 1.5fr) calc(var(--sw-s-10) * 3.75) calc(var(--sw-s-10) * 2.75) minmax(0, 1.2fr);
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
      }
      .sc .r {
        grid-template-columns: minmax(0, 1fr) auto;
        min-block-size: calc(var(--sw-s-8) + var(--sw-s-6));
      }
      .two {
        min-inline-size: 0;
      }
      .t1,
      .t2 {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        /* a Latin name in the Hebrew page is cut at its end, not at its start; whatever its language, it stands at the start of the page */
        unicode-bidi: plaintext;
        text-align: left;
      }
      .cw:dir(rtl) .t1,
      .cw:dir(rtl) .t2 {
        text-align: right;
      }
      .t1 {
        color: var(--sw-heading);
        font-weight: var(--sw-fw-semibold);
      }
      .t2 {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-sm);
      }
      .val {
        text-align: end;
        white-space: nowrap;
      }
      .say {
        display: flex;
        justify-content: flex-end;
        min-inline-size: 0;
      }
      .say .chip {
        display: block;
        min-inline-size: 0;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .say .chip::before {
        display: none;
      }
      .hint {
        display: flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-inline-size: 0;
      }
      .r input,
      .r select {
        min-block-size: max(var(--sw-ctl-h-lg), var(--elec-touch));
      }
      button.take {
        flex: 0 1 auto;
        min-inline-size: 0;
        display: inline-flex;
        align-items: center;
        gap: var(--sw-s-1);
        min-block-size: var(--sw-s-6);
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--sw-accent-text);
        font: inherit;
        font-size: var(--sw-fs-sm);
        font-weight: var(--sw-fw-semibold);
        cursor: pointer;
        touch-action: manipulation;
        transition: transform var(--sw-t-press) var(--sw-ease-out);
      }
      button.take:active {
        transform: scale(var(--sw-press-scale));
      }
      button.take:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      button.take span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .msg {
        color: var(--sw-danger-text);
        font-size: var(--sw-fs-sm);
      }
      .foot {
        display: flex;
        align-items: center;
        gap: var(--sw-s-3);
        min-block-size: var(--sw-ctl-h-md);
      }
      .grow {
        flex: 1;
        min-inline-size: 0;
      }
      .alert {
        align-items: center;
      }
      .done {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: var(--sw-s-3);
        min-block-size: 0;
      }
      @media (max-width: 63.9375em) {
        .s0 .r {
          grid-template-columns: auto minmax(0, 1fr) auto minmax(0, calc(var(--sw-s-10) * 5.75));
        }
        .s0 .what {
          display: none;
        }
        .s2 .r {
          grid-template-columns: minmax(0, 1.4fr) calc(var(--sw-s-10) * 3.25) minmax(0, 1fr);
        }
        .s2 .pow {
          display: none;
        }
      }
      @media (max-width: 47.9375em) {
        .cw {
          gap: var(--sw-s-2);
          block-size: calc(100dvh - var(--sw-s-10) * 4.4);
        }
        .bar sw-field {
          flex: 1 1 100%;
        }
        .s0 .r,
        .s2 .r {
          grid-template-columns: auto minmax(0, 1fr) auto;
          min-block-size: calc(var(--sw-s-10) + var(--sw-s-5));
        }
        .s2 .r {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .s0 .say,
        .s2 .say {
          grid-column: 2 / -1;
          justify-content: flex-start;
        }
        .s2 .say {
          grid-column: 1 / -1;
        }
        .say:empty {
          display: none;
        }
        .s1 .r,
        .s1[data-ratio] .r {
          grid-template-columns: minmax(0, 1fr) auto;
        }
        .s1 .name {
          grid-column: 1 / -1;
        }
        .s1 .ratio {
          grid-column: 1 / 2;
        }
      }
      @media (pointer: coarse) {
        button.take {
          min-block-size: var(--elec-touch);
        }
      }
    `];p([S({attribute:!1})],d.prototype,"taken",2);p([m()],d.prototype,"phase",2);p([m()],d.prototype,"error",2);p([m()],d.prototype,"data",2);p([m()],d.prototype,"step",2);p([m()],d.prototype,"page",2);p([m()],d.prototype,"q",2);p([m()],d.prototype,"filter",2);p([m()],d.prototype,"picked",2);p([m()],d.prototype,"drafts",2);p([m()],d.prototype,"approved",2);p([m()],d.prototype,"onlyPending",2);p([m()],d.prototype,"checks",2);p([m()],d.prototype,"noReadingToo",2);p([m()],d.prototype,"busy",2);p([m()],d.prototype,"actionError",2);p([m()],d.prototype,"result",2);p([m()],d.prototype,"clocksOpen",2);p([m()],d.prototype,"clocksDone",2);p([m()],d.prototype,"phone",2);d=p([T("elec-connect-wizard")],d);export{d as ElecConnectWizard};
