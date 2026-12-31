import{n as Z,o as p,E as D,a as ee,c as F,A as l,b as i,ap as Te,kh as ke,N as I,q as te,b9 as Ee,ba as Fe,K as Ce,kK as Le,kL as Oe,cB as n,jv as ie,kM as ne,kN as Ie,O as re,bu as Me,d8 as M,L as Pe,kO as De,dO as Ne,kP as Ae,dL as Be,kQ as le,km as Ve,kn as qe,aj as z,kR as He,kS as Ue,kT as We,kU as je,at as f,dd as U,kV as Ke,kW as Ge,aS as Xe}from"./index-CW9WyD-c.js";import{l as q}from"./live-BFijSsEH.js";import{t as Q}from"./schedules-week-view-BRye1NrU.js";import"./sw-pager-DZYKQs13.js";import{L as Ye,p as Qe}from"./long-lists-CaMVyMwN.js";import{d as h,c as Je,b as Ze}from"./automations-demo-BcZlR-zJ.js";import{a as se}from"./automations-glass-BSPNyuJp.js";import{a as ae}from"./glass-BuqLa6iM.js";import{i as T,s as E}from"./schedule-unknown-C5C0klSp.js";import{DEMO_SUN as B}from"./schedules-mock-D-J4FHA8.js";import{B as oe,E as de,F as et,G as tt,H as J,w as N,I as st,R as at,M as it,J as nt,g as W,K as rt,L as lt,N as ot,O as ce,Q as he,T as dt,U as ct,D as ht,z as pe,V as j,W as ue,X as pt}from"./schedules-DuBbsD1E.js";import{l as ge,c as K,m as me,s as v,r as ut,w as H,a as P,b as gt,d as mt,p as ze,e as bt,f as _,n as V,g as wt,h as R,i as ft,N as A,j as S,k as O,o as G,q as be,t as we,u as vt,v as $t,x as yt,y as xt,z as fe,A as kt,S as zt,B as St,C as _t,D as Rt,E as Tt,F as Et,G as ve,H as Ft,I as Ct,J as Lt,K as Ot}from"./schedules-logic-CslOk8K6.js";import{g as Se,i as _e,b as It}from"./schedule-targets-Cw49r1-_.js";import{S as Re,N as Mt,K as X}from"./editor-guards-CEHbVbIV.js";import{t as d}from"./automation-QBLG-lYZ.js";import"./schedule-create-dialog-3ARksujB.js";import{m as Pt,a as Dt}from"./media-page-ofav9VFF.js";import{v as Nt}from"./automations-JZi0_iz3.js";import{S as At,i as Bt}from"./automations-logic-B6jaeOqE.js";import{b as Vt}from"./bubble-chrome-Cds3oSzW.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-chip-choice-DsKeT8EN.js";import"./schedule-edit-logic-D_ZF12D6.js";import"./devices-BgRJmtmx.js";import"./entity-label-C2RFs_Li.js";import"./confirm-words-hpp482FC.js";import"./memo-CyxK7byc.js";import"./lead-reserve-BFT_4Mzv.js";var qt=Object.defineProperty,Ht=Object.getOwnPropertyDescriptor,$=(e,t,s,a)=>{for(var r=a>1?void 0:a?Ht(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&qt(t,s,r),r};let C=class extends ee{constructor(){super(...arguments),this.dialog=null,this.copyNote=[],this.copyWait=!1,this.copyToken=0,this.close=e=>{e?.stopPropagation(),!this.dialog?.busy&&(this.dialog=null)}}connectedCallback(){super.connectedCallback(),ae(this)}async enable(e,t){if(t&&e.lowering){this.dialog={kind:"lowering",s:e,op:"enable",slot:null,summary:ge(e),needsCode:!1,error:"",busy:!1};return}await this.doEnable(e,t,{})}run(e){const t=e.slots.length===1?0:null;this.dialog={kind:"run",s:e,slot:t,skip:!1,error:"",busy:!1}}askDelete(e){this.dialog={kind:"delete",s:e,error:"",busy:!1}}copy(e){this.dialog={kind:"copy",s:e,name:d("העתק של {name}",{name:e.display_name}),error:"",busy:!1},this.readCopy(e)}async readCopy(e){const t=++this.copyToken,s=e.target,a=r=>{t===this.copyToken&&(this.copyNote=r,this.copyWait=!1)};if(a([]),!!s){this.copyWait=!0;try{const r=await Se(e.id);if(_e(r.saved_by))return a([]);a(K(null,null));const o=await It({places:s.places.map(c=>({kind:c.kind,id:c.id})),kinds:s.kinds.map(c=>c.value),excluded:s.excluded,slots:s.slots,climate:s.climate});a(K(me(r).length,me(o).length))}catch{a(K(null,null))}}}emit(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t,bubbles:!0,composed:!0}))}result(e,t="ok"){this.emit("result",{text:e,tone:t})}async doEnable(e,t,s){try{const a=await oe(e.id,t,s);return this.emit("changed",{schedule:a.schedule}),this.result(t?d('"{name}" הופעל',{name:e.display_name}):d('"{name}" הושבת',{name:e.display_name})),!0}catch(a){return this.emit("changed",{schedule:null}),a instanceof F&&a.code==="schedule_changed"?this.result(d("התזמון שונה במקום אחר. הרשימה עודכנה."),"error"):this.result(v(a),"error"),!1}}async submit(){const e=this.dialog;if(!(!e||e.busy)){this.dialog={...e,busy:!0,error:""};try{if(e.kind==="run"){const t=await de(e.s.id,e.slot,{confirm:!0,skip_conditions:e.skip});this.dialog=null,this.result(t.note),this.emit("changed",{schedule:null})}else if(e.kind==="delete"){const t=await et(e.s.id,e.s.revision);this.dialog=null,this.emit("deleted",{trashId:t.trash_id,name:e.s.display_name,scheduleId:e.s.id})}else if(e.kind==="copy"){const t=await tt(e.s.id,e.name.trim()||d("העתק של {name}",{name:e.s.display_name}));if(T(t)){this.dialog={...e,busy:!1,error:E()},this.emit("changed",{schedule:null});return}this.dialog=null,this.emit("copied",{schedule:t.schedule}),this.result(d("שוכפל"))}}catch(t){const s=t instanceof F&&t.code==="schedule_changed",a=e.kind==="copy"&&T(t);(s||a)&&this.emit("changed",{schedule:null});const r=this.dialog;r&&(this.dialog={...r,busy:!1,error:a?E():s?d("התזמון שונה במקום אחר. הגרסה העדכנית נטענה; בדקו ונסו שוב."):v(t)})}}}async confirmLowering(e){const t=this.dialog;if(!t||t.kind!=="lowering")return;e.stopPropagation();const s=e.detail?.alarm_code??null;this.dialog={...t,busy:!0};try{if(t.op==="enable"){const a=await oe(t.s.id,!0,{confirm_lowering:!0,alarm_code:s});this.dialog=null,this.emit("changed",{schedule:a.schedule}),this.result(d('"{name}" הופעל',{name:t.s.display_name}))}else{const a=await de(t.s.id,t.slot,{confirm:!0,alarm_code:s});this.dialog=null,this.result(a.note),this.emit("changed",{schedule:null})}}catch(a){if(a instanceof F&&(a.code==="code_required"||a.code==="wrong_code")){this.dialog={...t,busy:!1,needsCode:!0},this.result(v(a),"error");return}this.dialog=null,this.emit("changed",{schedule:null}),this.result(v(a),"error")}}buttons(e,t,s,a,r,o={}){return i`<div class="dlgrow"><button type="button" class="btn" data-dialog-cancel @click=${this.close}>${d("ביטול")}</button><button type="button" class=${`btn ${o.danger?"danger":"primary"}`} data-dialog-ok data-run-confirm=${e==="run"?"":l} data-delete-confirm=${e==="delete"?"":l} data-copy-confirm=${e==="copy"?"":l} ?disabled=${!!o.disabled||a.busy} @click=${r}>${a.busy?s:t}</button></div>`}renderRun(e){const t=e.s,s=ut(e.slot===null?void 0:t.slots[e.slot]),a=e.slot!==null;return i`<sw-dialog open heading=${d('להריץ עכשיו את "{name}"?',{name:t.display_name})} data-dialog="run" @close=${this.close}><div class="dlgform">
      ${t.slots.length>1?i`<div class="slots" role="radiogroup" aria-label=${d("משבצת להרצה")}>${t.slots.map(r=>i`<label class="opt"><input type="radio" name="slot" .checked=${e.slot===r.index} @change=${()=>this.dialog={...e,slot:r.index}} data-run-slot=${r.index} /><span><span class="n">${H(r)}</span><small>${P(r,t).map(o=>`${o.label} · ${o.devices.join(", ")}`).join(" | ")}</small></span></label>`)}</div>`:i`<p>${t.slots[0]?`${H(t.slots[0])} · ${P(t.slots[0],t).map(r=>`${r.label} · ${r.devices.join(", ")}`).join(" | ")}`:""}</p>`}
      ${t.target||gt(e.slot===null?void 0:t.slots[e.slot])?i`<p>${d("הפעולה תפעיל התקנים פיזיים מיד.")}</p>`:l}
      ${t.conditions.items.length?i`<label class="check"><sw-toggle size="sm" labelHidden in-label label=${d("להריץ גם אם התנאים אינם מתקיימים")} .checked=${e.skip} @change=${r=>this.dialog={...e,skip:Te(r)}} data-run-skip></sw-toggle>${d("להריץ גם אם התנאים אינם מתקיימים")}</label>`:l}
      ${e.error?i`<div class="err" role="alert" data-actions-error>${e.error}</div>`:l}
      ${this.buttons("run",d("הרץ"),d("מריץ…"),e,()=>s?this.askLoweringForRun(e):void this.submit(),{disabled:!a})}
    </div></sw-dialog>`}askLoweringForRun(e){this.dialog={kind:"lowering",s:e.s,op:"run",slot:e.slot,summary:ge(e.s),needsCode:!1,error:"",busy:!1}}render(){const e=this.dialog;return e?e.kind==="run"?this.renderRun(e):e.kind==="delete"?i`<sw-dialog open heading=${d('למחוק את "{name}"?',{name:e.s.display_name})} data-dialog="delete" @close=${this.close}><div class="dlgform">
        <p>${d("התזמון יישמר בסל המחזור 30 יום וניתן לשחזר אותו.")}</p>
        ${e.error?i`<div class="err" role="alert" data-actions-error>${e.error}</div>`:l}
        ${this.buttons("delete",d("מחיקה"),d("מוחק…"),e,()=>void this.submit(),{danger:!0})}
      </div></sw-dialog>`:e.kind==="copy"?i`<sw-dialog open heading=${d("שכפול")} data-dialog="copy" @close=${this.close}><div class="dlgform">
        <label class="fld">${d("שם העותק")}<input class="inp" type="text" maxlength="80" .value=${q(e.name)} data-copy-name @input=${t=>this.dialog={...e,name:t.target.value}} /></label>
        ${this.copyNote.length?i`<div role="status" data-copy-rights>${this.copyNote.map(t=>i`<p>${t}</p>`)}</div>`:l}
        ${e.error?i`<div class="err" role="alert" data-actions-error>${e.error}</div>`:l}
        ${this.buttons("copy",d("שכפול"),d("משכפל…"),e,()=>void this.submit(),{disabled:!e.name.trim()||this.copyWait})}
      </div></sw-dialog>`:i`<schedule-lowering-dialog .open=${!0} .summary=${e.summary} .needsCode=${e.needsCode} @confirm=${t=>void this.confirmLowering(t)} @close=${this.close}></schedule-lowering-dialog>`:l}};C.styles=[...se,Z`
    :host {
      display: contents;
    }
    /* the confirmations carry the sheet material, as on the automations screen */
    sw-dialog {
      --sw-surface: var(--mm-sheet-surface);
      --sw-glass-blur: var(--mm-sheet-blur);
    }
    .dlgform {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block-start: 4px;
    }
    .dlgrow {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    .slots {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    label.opt {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      min-block-size: 48px;
      padding: 10px 14px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    label.opt:has(input:checked) {
      border-color: color-mix(in srgb, var(--dv-accent) 55%, transparent);
      background: var(--dv-accent-soft);
    }
    label.opt small {
      display: block;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
    }
    label.check {
      display: flex;
      gap: 10px;
      align-items: center;
      min-block-size: 44px;
      font-size: var(--sw-fs-md);
    }
    input[type='radio'] {
      inline-size: 17px;
      block-size: 17px;
      accent-color: var(--dv-accent);
      margin: 2px 0 0;
    }
    p {
      margin: 0;
      font-size: var(--sw-fs-md);
      color: var(--dv-text-2);
    }
    .err {
      color: var(--dv-danger);
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
    }
  `];$([p()],C.prototype,"dialog",2);$([p()],C.prototype,"copyNote",2);$([p()],C.prototype,"copyWait",2);C=$([te("schedule-actions")],C);function Ut(e){const t=e.attribute==="state"&&(e.value==="on"||e.value==="off")?e.match_type==="is"?e.value==="on"?d("פעיל"):d("כבוי"):e.value==="on"?d("לא פעיל"):d("לא כבוי"):`${it[e.match_type]} ${e.value}`;if(!e.readable)return i`<div class="blk locked cond" data-condition-locked><span class="bi">${h("lock")}</span><span class="bt">${e.name}<small>${t}</small></span><span class="chip">${h("lock")}${d("מחוץ להרשאתך")}</span></div>`;const s=ft(e),a=s===null?d("לא זמין כרגע"):s?d("כרגע: מתקיים"):d("כרגע: לא מתקיים");return i`<div class="blk cond"><span class="bi">${h("help")}</span><span class="bt">${e.name}<small>${t}</small></span><span class=${s===!0?"chip ok":"chip"}>${a}</span></div>`}let x=class extends ee{constructor(){super(...arguments),this.open=!1,this.schedule=null,this.status=null,this.missing=!1,this.runs=null,this.note=null,this.conflict=!1,this.targetNow=null,this.targetFailed=!1,this.targetFor="",this.targetTimer=0,this.targetRead=0,this.runsFor="",this.rereads=new Re(async()=>{await Promise.all([this.runsFor?this.loadRuns(this.runsFor):null,this.loadTarget(!0)])}),this.onResult=e=>{e.stopPropagation(),this.note=e.detail},this.onChanged=async e=>{e.stopPropagation();const t=this.schedule?.id;if(e.detail.schedule)this.emit("changed",{schedule:e.detail.schedule});else if(t)try{const s=await J(t);this.schedule&&s.revision!==this.schedule.revision&&(this.conflict=!0),this.emit("changed",{schedule:s})}catch{this.emit("changed",{schedule:null})}t&&this.rereads.run()},this.onDeleted=e=>{e.stopPropagation(),this.emit("deleted",e.detail)},this.onCopied=e=>{e.stopPropagation(),this.emit("copied",e.detail)}}connectedCallback(){super.connectedCallback(),ae(this)}willUpdate(e){if(e.has("schedule")&&this.schedule?.id!==this.runsFor&&(this.runsFor=this.schedule?.id??"",this.runs=null,this.note=null,this.conflict=!1,this.runsFor&&this.loadRuns(this.runsFor)),e.has("schedule")){const t=e.get("schedule");this.schedule&&t?.id===this.schedule.id&&t.revision===this.schedule.revision?this.rereads.run():(this.loadTarget(),this.runsFor&&t?.id===this.runsFor&&this.loadRuns(this.runsFor))}e.has("open")&&!this.open&&(this.note=null,this.conflict=!1)}async loadTarget(e=!1){const t=this.schedule,s=t?.target?`${t.id}|${t.revision}`:"";if(s===this.targetFor&&!e)return;s!==this.targetFor&&(this.targetNow=null),this.targetFor=s;const a=++this.targetRead;if(window.clearTimeout(this.targetTimer),this.targetFailed=!1,!!t?.target){try{const r=await Se(t.id);if(this.targetRead!==a)return;this.targetNow=r}catch{if(this.targetRead!==a)return;this.targetFailed=!0}this.targetNow?.runs[0]?.detail?.open&&(this.targetTimer=window.setTimeout(()=>{this.targetRead===a&&this.isConnected&&this.open&&this.loadTarget(!0)},1e4))}}targetRuns(e){return e.runs.length?e.runs.slice(0,10).map(t=>i`<div class="li" data-target-run><span class="when">${N(t.started_at)}${t.detail?.manual?` · ${d("הרצה ידנית")}`:""}</span><span class="what">${mt(t)}</span></div>`):i`<div class="li"><span class="muted">${d("אין הרצות")}</span></div>`}async loadRuns(e){try{const t=await st({schedule_id:e,limit:10});this.runsFor===e&&(this.runs=t.items)}catch{this.runsFor===e&&(this.runs??=[])}}emit(e,t){this.dispatchEvent(new CustomEvent(e,{detail:t,bubbles:!0,composed:!0}))}get actions(){return this.renderRoot.querySelector("schedule-actions")}disabledWhy(e,t){return e.can[t]?"":e.read_only?.reasons[0]?.message??d("אין הרשאה לפעולה זו.")}renderBody(e){const t=e.upcoming.slice(0,5),s=e.read_only?.reasons??[],a=ze(e);return i`<div class="stack" data-drawer-detail>
      ${s.length?i`<div class="banner info" data-drawer-readonly>${h(e.sensitive?"lock":"eye")}<div>${s[0].message}</div></div>`:l}
      ${this.conflict?i`<div class="banner bad" role="alert" data-drawer-conflict>${h("warning")}<div><b>${d("התזמון שונה במקום אחר")}</b><small>${d("מוצגת הגרסה העדכנית")}</small></div></div>`:l}
      ${e.warnings.map(r=>i`<div class="banner warn" data-drawer-warning>${h("warning")}<div>${r.message}</div></div>`)}
      ${this.note?i`<div class=${`banner ${this.note.tone==="error"?"bad":"info"}`} role="status" data-drawer-status>${h(this.note.tone==="error"?"warning":"check")}<div>${this.note.text}</div></div>`:l}
      <div class="swrow"><span>${d("פעיל")}</span>${e.can.toggle?i`<sw-toggle .checked=${q(e.enabled)} label=${d("פעיל")} labelHidden data-drawer-toggle @change=${ke(e.enabled,()=>void this.actions?.enable(e,!e.enabled))}></sw-toggle>`:i`<span class=${`chip ${e.enabled?"ok":""}`} data-drawer-toggle-state title=${this.disabledWhy(e,"toggle")}>${e.enabled?d("פעיל"):d("מושבת")}</span>`}</div>
      <section class="sect" data-section="when">
        <h4>${h("clock")}${d("מתי")}</h4>
        <sw-schedule-bar .slots=${e.slots} .target=${e.target??null} .sun=${I()?null:B}></sw-schedule-bar>
        <div class="chips">
          <sw-day-chips .days=${e.days}></sw-day-chips>
          ${a?i`<span class="chip info" data-period>${h("calendar")}${a}</span>`:l}
          <schedule-condition-chip .conditions=${e.conditions}></schedule-condition-chip>
          <sw-schedule-markers .sensitive=${e.sensitive} .lowering=${e.lowering}></sw-schedule-markers>
        </div>
      </section>
      ${e.target?i`<section class="sect" data-section="target"><h4>${h("layers")}${d("התקנים")}</h4>
            <schedule-target-section readonly .places=${e.target.places} .kinds=${e.target.kinds} .now=${this.targetNow} ?failed=${this.targetFailed} .by=${this.targetNow?bt(this.targetNow.saved_by,_e(this.targetNow.saved_by)):""}
              @retry=${()=>{this.targetFor="",this.loadTarget()}}></schedule-target-section></section>`:l}
      <section class="sect" data-section="slots">
        <h4>${h("play")}${d("משבצות")} <span class="num">${e.slots.length}</span></h4>
        <div class="stack" style="gap:8px" data-drawer-slots>
          ${e.slots.map(r=>i`<div class=${r.supported?"blk slot":"blk slot bad"} data-slot-row=${r.index}>
              <span class="w">${H(r)}</span>
              <span class="acts">${P(r,e).map(o=>i`<span class="act"><i style=${`--c:${Q(o.tone)}`}></i><span>${o.label}<small>${o.devices.join(", ")}</small></span></span>`)}${_(e)?l:r.unsupported.map(o=>i`<small class="bad-note">${o.message}</small>`)}</span>
            </div>`)}
        </div>
      </section>
      ${e.conditions.items.length?i`<section class="sect" data-section="conditions"><h4>${h("help")}${d("תנאים")}${e.conditions.items.length>1?e.conditions.type==="and"?` · ${d("כולם")}`:` · ${d("אחד מהם")}`:""}</h4>
            <div class="stack" style="gap:8px" data-drawer-conditions>${e.conditions.items.map(r=>Ut(r))}${e.conditions.track?i`<small class="muted">${d("ממשיך לבדוק עד סוף החלון")}</small>`:l}</div></section>`:l}
      <section class="sect" data-section="upcoming">
        <h4>${h("calendar")}${d("ההרצות הבאות")}</h4>
        <div class="stack" style="gap:6px" data-drawer-upcoming>
          ${t.length?t.map(r=>i`<div class="li"><span>${e.slots[r.slot_index]?P(e.slots[r.slot_index],e).map(o=>`${o.label} · ${o.devices.join(", ")}`).join(" | "):""}</span><span>${N(r.at)}${e.conditions.items.length?` · ${d("בתנאי")}`:""}</span></div>`):i`<div class="li"><span class="muted">${V(e)}</span></div>`}
        </div>
      </section>
      <section class="sect" data-section="runs">
        <h4>${h("history")}${d("הרצות אחרונות")}</h4>
        <div class="stack" style="gap:6px" data-drawer-runs>
          ${e.target&&this.targetNow?this.targetRuns(this.targetNow):this.runs===null?i`<div class="li"><span class="muted">${d("טוען…")}</span></div>`:this.runs.length?this.runs.map(r=>i`<div class="li"><span>${N(r.started_at)}${r.via==="run_now"?` · ${d("הרצה ידנית")}`:""}</span><span class="what">${r.detail.not_done?wt(r.detail.not_done):at[r.result]}</span></div>`):i`<div class="li"><span class="muted">${d("אין הרצות")}</span></div>`}
        </div>
      </section>
      ${e.tags.length?i`<div class="chips">${e.tags.map(r=>i`<span class="chip">${h("list")}${r}</span>`)}</div>`:l}
      ${e.owner||e.updated_at?i`<div class="by">${e.owner?d("עודכן על ידי {name}",{name:e.owner.display_name}):d("נוצר מחוץ למערכת")}${e.updated_at?` · ${N(e.updated_at)}`:""}</div>`:l}
    </div>`}footer(e){return i`<div class="foot2" slot="footer">
      <button type="button" class="btn primary" data-drawer-edit ?disabled=${!e.can.edit} title=${this.disabledWhy(e,"edit")} @click=${()=>this.emit("edit",{id:e.id})}>${h("edit")}${d("עריכה")}</button>
      <button type="button" class="btn" data-drawer-run ?disabled=${!e.can.run} title=${this.disabledWhy(e,"run")} @click=${()=>this.actions?.run(e)}>${h("play")}${d("הרץ עכשיו")}</button>
      <button type="button" class="btn quiet" data-drawer-copy ?disabled=${!e.can.copy} title=${this.disabledWhy(e,"copy")} @click=${()=>this.actions?.copy(e)}>${h("copy")}${d("שכפול")}</button>
      <button type="button" class="btn quiet dz" data-drawer-delete ?disabled=${!e.can.delete} title=${this.disabledWhy(e,"delete")} @click=${()=>this.actions?.askDelete(e)}>${h("trash")}${d("מחיקה")}</button>
    </div>`}render(){const e=this.schedule;return i`<sw-drawer modal ?open=${this.open} heading=${e?.display_name??d("תזמון")} subheading=${e?R(e):""} @close=${t=>{t.target===t.currentTarget&&(t.stopPropagation(),this.emit("drawer-close"))}}>
      ${e?i`${this.renderBody(e)}
            <schedule-actions .status=${this.status} @result=${this.onResult} @changed=${this.onChanged} @deleted=${this.onDeleted} @copied=${this.onCopied}></schedule-actions>
            ${this.footer(e)}`:this.missing?i`<div class="statebox" data-drawer-missing>${h("search",30)}<b>${d("התזמון לא נמצא")}</b></div>`:i`<div class="stack" data-drawer-state="loading" aria-busy="true"><span class="skl" style="block-size:52px"></span><span class="skl" style="block-size:96px"></span><span class="skl" style="block-size:52px"></span></div>`}
    </sw-drawer>`}};x.styles=[...se,Z`
    :host {
      display: contents;
    }
    sw-dialog {
      --sw-surface: var(--mm-sheet-surface);
      --sw-glass-blur: var(--mm-sheet-blur);
    }
    /* the drawer's body is a flex column with a limit (the phone's bottom sheet): nothing in it may shrink to nothing */
    .stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
      flex: none;
    }
    .stack > * {
      flex: none;
    }
    /* R5-DEVICES-297: the enable row is the drawer's lead control - a raised key (shadow 1) with a heading-size label */
    .swrow {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 56px;
      padding: 8px 16px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      box-shadow: var(--dv-shadow-1);
      font-size: var(--sw-fs-xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.01em;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      align-items: center;
    }
    /* R5-DEVICES-297: the slot's time is a display figure */
    .slot .w {
      font-weight: 800;
      font-size: var(--sw-fs-xl);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
      flex: none;
      min-inline-size: 96px;
      text-align: end;
    }
    .slot .acts {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
      flex: 1;
    }
    .slot .act {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-inline-size: 0;
    }
    .slot .act i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--c);
      flex: none;
    }
    .slot .act small,
    .slot .bad-note {
      display: block;
      color: var(--dv-text-3);
      font-size: var(--sw-fs-sm);
    }
    .blk.slot.bad {
      border-color: color-mix(in srgb, var(--dv-warning) 40%, transparent);
      background: linear-gradient(var(--dv-warning-soft), var(--dv-warning-soft)), var(--dv-surface);
    }
    /* R5-DEVICES-297: the next-run and last-run rows are wells; the time on them is bold */
    .li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-block-size: 46px;
      padding: 8px 14px;
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      border: 1px solid transparent;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
    }
    .li span:last-child {
      color: var(--dv-text);
      font-weight: var(--sw-fw-bold);
      font-variant-numeric: tabular-nums;
      flex: none;
    }
    /* a run of a schedule on a place says why in a sentence */
    .li .when {
      flex: none;
    }
    .li span.what:last-child {
      flex: 0 1 auto;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .muted {
      color: var(--dv-text-3);
    }
    .by {
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-3);
    }
    .foot2 {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
  `];$([D({type:Boolean})],x.prototype,"open",2);$([D({attribute:!1})],x.prototype,"schedule",2);$([D({attribute:!1})],x.prototype,"status",2);$([D({type:Boolean})],x.prototype,"missing",2);$([p()],x.prototype,"runs",2);$([p()],x.prototype,"note",2);$([p()],x.prototype,"conflict",2);$([p()],x.prototype,"targetNow",2);$([p()],x.prototype,"targetFailed",2);x=$([te("schedule-drawer")],x);const Wt=[Vt,...se,Pt,Z`
    /* PAGING-SETTING-2439 (owner round 32, Q-SYS-4 a: the page itself never moves): with the long lists set to scroll (הגדרות › כללי) the
       screen keeps its box on a desktop - the title, the chips, the toolbar and the upcoming strip stay - and only the list panel (.groups) scrolls */
    @media (min-width: 1024px) {
      :host([data-list-panel]) {
        overflow: hidden;
      }
      :host([data-list-panel]) sw-page.page {
        block-size: 100%;
        min-block-size: 0;
      }
      :host([data-list-panel]) .groups {
        flex: 1 1 auto;
        min-block-size: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
      }
    }
    /* AUDIT30-I3 (owner Q9 option a): dialogs are opaque (was the media sheet surface and its blur) */
    sw-dialog {
      --sw-surface: var(--sw-surface-solid);
      --sw-glass-blur: none;
    }
    /* AUDIT30-I4 (#6, #8): the page frame is the product's <sw-page> (its title, its actions at the end of the title row); the media
       page keeps its padding (.page) and the toolbar below the title. The title row no longer sticks: the floor chips and the toolbar
       are the first rows of the page body. */
    sw-page.page {
      padding-block-start: var(--sw-s-4);
      gap: var(--sw-s-3);
    }
    .dh {
      position: static;
      padding-block-start: 0;
    }
    .dh-row.fl {
      display: flex;
    }
    /* on a desktop the floor chips stay in the title row (sw-page's actions, as before the frame change: the list keeps its rows);
       a long floor list scrolls sideways inside its own strip */
    .dh-row.hdact {
      display: flex;
      align-items: center;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .dh-row.hdact .rooms {
      max-inline-size: 50vw;
    }
    /* AUDIT30-I2 (#4, owner Q3 option a): the chosen floor chip is the Blue Wash pair (the shared media rule paints it --dv-text) */
    .rc[aria-pressed='true'] {
      ${Ee}
    }
    /* DOMUS-DEFAULT-2439: the check mark of the selected chip (hidden by the other looks of ui.chip_selected) */
    .rc[aria-pressed='true']::before {
      ${Fe}
    }
    .dh-det .grow {
      min-inline-size: 0;
    }
    /* POLISH-295: narrow enough that the review chip, the filter, the search and "חדש" stay on the toolbar row at 1440 */
    .search {
      min-inline-size: 150px;
      flex: 1 1 150px;
      max-inline-size: 260px;
    }
    /* POLISH-295: below a wide desktop the filter button is its icon (and its count), so the toolbar stays one row */
    @media (min-width: 768px) and (max-width: 1600px) {
      .foldbtn .lbl {
        display: none;
      }
    }
    .newbtn[disabled] {
      opacity: 0.5;
    }
    .foldbtn small {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-bold);
      color: var(--dv-accent-text);
    }
    .vwrap {
      flex: none;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the view switch is sw-segmented (icon-only keys); its 40 / 44 px keys and the larger icon through the knobs */
    sw-segmented.views {
      --sw-seg-ico-pad: 12px;
      --sw-seg-key-min-w: 40px;
      --sw-seg-icon-size: var(--sw-fs-lg);
    }
    /* the filters behind "סינון": the same chips and dropdown chips as the header */
    .more {
      flex: 1 1 100%;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 10px;
    }
    .more .days {
      display: inline-flex;
      flex-wrap: wrap;
      gap: 4px;
      max-inline-size: 100%;
    }
    /* the bubble skin: the card's selection box and "..." key meet the touch dial on every width (the skin's rule) */
    @media (min-width: 1101px) and (pointer: fine) {
      :host([data-skin='bubble']) .pick,
      :host([data-skin='bubble']) .more-btn {
        inline-size: var(--sw-touch-desktop);
        block-size: var(--sw-touch-desktop);
      }
    }
    .rc.day {
      inline-size: 38px;
      padding-inline: 0;
    }
    .more .sep {
      inline-size: 1px;
      block-size: 22px;
      background: var(--dv-border);
    }
    .dh.compact .more {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }
    .cgrid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 360px), 1fr));
      gap: var(--dv-gap-lg, 16px);
      align-items: stretch;
    }
    /* ---- "today" (the runs still to come today): one quiet glass row ---- */
    .upnext {
      display: flex;
      align-items: center;
      gap: 10px 14px;
      padding: 8px 16px;
      flex-wrap: wrap;
    }
    .upnext::-webkit-scrollbar {
      display: none;
    }
    /* R5-DEVICES-297: "today" is the live object of the list - its word is a heading and the next time a display figure */
    .upnext > b {
      flex: none;
      font-size: var(--sw-fs-lg);
      font-weight: 800;
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.01em;
    }
    .up {
      flex: none;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: var(--sw-fs-md);
      color: var(--dv-text);
      white-space: nowrap;
    }
    .up time {
      font-weight: 800;
      font-size: var(--sw-fs-xl);
      font-variant-numeric: tabular-nums;
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.02em;
    }
    .up .what {
      color: var(--dv-text-2);
    }
    .up i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--c);
      flex: none;
    }
    /* ---- the card: the automation card's shape (sw-automation-card.ts), a schedule's content ---- */
    .acard {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px 18px 14px;
      block-size: 100%;
      background: var(--mm-sheen), var(--dv-surface);
      -webkit-backdrop-filter: var(--dv-surface-blur);
      backdrop-filter: var(--dv-surface-blur);
      border: 1px solid var(--dv-border);
      border-radius: var(--sw-r-2xl);
      box-shadow: var(--dv-shadow-2);
      transition: box-shadow var(--mm-motion) var(--mm-ease), border-color var(--mm-motion);
    }
    /* R5-DEVICES-297: the card is the top step (shadow 2 at rest); hover is for a fine pointer only */
    @media (hover: hover) and (pointer: fine) {
      .acard:hover {
        box-shadow: var(--dv-shadow-3, var(--dv-shadow-2));
      }
    }
    .acard:focus-within {
      border-color: color-mix(in srgb, var(--dv-accent) 55%, transparent);
      box-shadow: var(--dv-shadow-2), 0 0 0 3px var(--dv-accent-soft);
    }
    .acard[data-picked] {
      border-color: var(--dv-accent);
      box-shadow: var(--dv-shadow-2), 0 0 0 3px var(--dv-accent-soft);
    }
    .acard[data-menu] {
      z-index: 20;
    }
    .acard.off .bar,
    .acard.off .meta {
      opacity: 0.55;
    }
    .acard header {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      min-inline-size: 0;
    }
    .ttl {
      flex: 1;
      min-inline-size: 0;
    }
    .acard h3 {
      margin: 0;
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.02em;
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    a.name {
      color: inherit;
      text-decoration: none;
    }
    .acard a.name::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
    }
    a.name:focus-visible {
      outline: none;
    }
    .where {
      display: flex;
      align-items: center;
      gap: 0 8px;
      margin-block-start: 3px;
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
      min-inline-size: 0;
    }
    .where b {
      color: var(--dv-text);
      font-weight: var(--sw-fw-bold);
      white-space: nowrap;
    }
    .where .ic {
      font-size: var(--sw-fs-md);
      color: var(--dv-text-3);
    }
    .where .ar {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ctl,
    .pick,
    .bar,
    .meta,
    .acard footer {
      position: relative;
      z-index: 2;
    }
    .ctl {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: none;
    }
    .pick {
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      margin-block-start: -2px;
      margin-inline-start: -6px;
      border-radius: 50%;
      flex: none;
      cursor: pointer;
    }
    .pick:hover {
      background: var(--dv-surface-3);
    }
    input[type='checkbox'] {
      inline-size: 17px;
      block-size: 17px;
      accent-color: var(--dv-accent);
      margin: 0;
      cursor: pointer;
    }
    .more-btn {
      display: grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      border: 0;
      background: transparent;
      color: var(--dv-text-2);
    }
    .more-btn:hover,
    .more-btn[aria-expanded='true'] {
      background: var(--dv-surface-3);
      color: var(--dv-text);
    }
    .more-btn .ic {
      font-size: var(--sw-fs-2xl);
    }
    .acard .pop {
      background: var(--sw-menu-surface);
      inset-block-start: 52px;
      inset-inline-end: 12px;
      min-inline-size: 190px;
    }
    .acard .pop button {
      flex: none;
    }
    .pop button.dz,
    .pop button.dz .ic {
      color: var(--dv-danger);
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 8px;
      align-items: center;
      min-block-size: 26px;
    }
    .acard footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      margin-block-start: auto;
      font-size: var(--sw-fs-md);
      color: var(--dv-text-2);
    }
    .run {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-variant-numeric: tabular-nums;
      min-inline-size: 0;
    }
    .run b {
      color: var(--sw-heading, var(--dv-text));
      font-weight: 800;
      font-size: var(--sw-fs-lg);
    }
    /* ---- POLISH-295: the rows view (the approved preview): one row per schedule, the whole row opens the drawer ----
       R5-DEVICES-297: the rows are wells (one tone step down, rounded, no hairlines) inside the glass panel; the name is a heading,
       the next-run time a bold figure; a disabled schedule sits a step deeper with quiet ink; the row sinks on pointer-down */
    .rlist {
      padding: 4px;
      overflow: visible;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .lr {
      position: relative;
      display: grid;
      grid-template-columns: 44px minmax(0, 1.6fr) auto minmax(140px, 1.3fr) minmax(130px, 1fr) 44px;
      align-items: center;
      gap: var(--sw-s-3);
      /* loop 2: 56 px rows + 4 px gaps pushed the pager under the fold at 1440x900 (no scrolling in control screens): 52 + 3 keeps
         ten rows and the pager on one screen */
      min-block-size: 52px;
      padding-inline: var(--sw-s-4);
      border-radius: var(--sw-r-md);
      background: var(--dv-surface-2);
      font-size: var(--sw-fs-base);
      transition: background-color var(--mm-motion) var(--mm-ease), transform var(--sw-t-fast, 120ms) var(--sw-ease, ease-out);
    }
    .rlist.picking .lr {
      grid-template-columns: 32px 44px minmax(0, 1.6fr) auto minmax(140px, 1.3fr) minmax(130px, 1fr) 44px;
    }
    .lr[data-picked] {
      background: var(--dv-accent-soft);
    }
    .lr[data-menu] {
      z-index: 20;
    }
    .lr.off {
      background: var(--dv-surface-3);
    }
    .lr:active {
      transform: scale(var(--sw-press-scale, 1));
      background: var(--sw-pressed-wash, var(--dv-surface-3));
    }
    @media (hover: hover) and (pointer: fine) {
      .lr:hover {
        background: var(--dv-surface-3);
      }
      .lr[data-picked]:hover {
        background: var(--dv-accent-soft);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .lr {
        transition-duration: 0.01ms;
      }
    }
    .lr .name {
      display: block;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.01em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .lr .name::after {
      content: '';
      position: absolute;
      inset: 0;
    }
    .lr .name:focus-visible::after {
      outline: var(--sw-focus-w) solid var(--dv-focus);
      outline-offset: -2px;
    }
    .lname {
      min-inline-size: 0;
    }
    .lname .sub {
      display: block;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .lname .sub b {
      color: var(--dv-text);
      font-weight: var(--sw-fw-semibold);
    }
    .lsel,
    .ltog,
    .lops {
      position: relative;
      z-index: 2;
      display: flex;
      align-items: center;
    }
    .lops {
      justify-content: flex-end;
    }
    /* FIX2200: the menu key keeps its touch size (the column is 44 px; a flex item shrank it to 36-40 px, the 2.20.0 bubble guard) */
    .lops .more-btn {
      flex: none;
    }
    .lops .pop {
      background: var(--sw-menu-surface);
      inset-block-start: 42px;
      inset-inline-end: 0;
      min-inline-size: 190px;
    }
    .lsel .pick {
      margin: 0;
    }
    .lr.off .ldays,
    .lr.off .lbar {
      opacity: 0.55;
    }
    .lr.off .name {
      color: var(--dv-text-2);
      font-weight: var(--sw-fw-semibold);
    }
    .lbar {
      min-inline-size: 0;
    }
    .lnext {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-inline-size: 0;
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lnext b {
      color: var(--sw-heading, var(--dv-text));
      font-weight: 800;
      font-size: var(--sw-fs-lg);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .lnext.warn {
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-semibold);
    }
    /* the pager sits close under its page (the groups' 30 px gap is for groups), so a page of rows fits 1440x900 */
    .lfoot {
      display: flex;
      justify-content: flex-end;
      margin-block-start: calc(var(--sw-s-6) * -1);
    }
    /* the review chip beside the state filter (an administrator's; it replaced the banner) */
    .rc.attn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .rc.attn small {
      font-weight: var(--sw-fw-bold);
      color: var(--sw-warning-text);
    }
    .wdot {
      inline-size: 7px;
      block-size: 7px;
      border-radius: 50%;
      background: var(--dv-warning);
      flex: none;
    }
    /* "today" as a 24-hour timeline (LTR like every time bar of the product) */
    .upnext .tl {
      position: relative;
      flex: 1 1 260px;
      min-inline-size: 160px;
      block-size: 30px;
      direction: ltr;
    }
    .upnext .track {
      position: absolute;
      inset-inline: 0;
      inset-block-start: 6px;
      block-size: 6px;
      border-radius: var(--sw-r-2xs);
      background: var(--dv-surface-3);
      overflow: hidden;
    }
    .upnext .past {
      position: absolute;
      inset-block: 0;
      left: 0;
      background: var(--dv-border-strong);
    }
    .upnext .now {
      position: absolute;
      inset-block-start: 1px;
      block-size: 16px;
      inline-size: 2px;
      margin-inline-start: -1px;
      background: var(--dv-accent);
      border-radius: 1px;
    }
    .upnext .hr {
      position: absolute;
      inset-block-start: 15px;
      transform: translateX(-50%);
      font-size: var(--sw-fs-2xs);
      color: var(--dv-text-3);
      font-variant-numeric: tabular-nums;
    }
    .upnext .hr.h0 {
      transform: none;
    }
    .upnext .hr.h24 {
      transform: translateX(-100%);
    }
    .upnext .tdot {
      position: absolute;
      inset-block-start: 9px;
      inline-size: 10px;
      block-size: 10px;
      margin: -5px 0 0 -5px;
      border-radius: 50%;
      background: var(--c);
      box-shadow: 0 0 0 2px var(--dv-surface);
      transition: transform var(--mm-motion) var(--mm-ease);
    }
    .upnext .tdot.nx {
      inline-size: 12px;
      block-size: 12px;
      margin: -6px 0 0 -6px;
    }
    a.up {
      color: inherit;
      text-decoration: none;
      min-block-size: 32px;
    }
    /* FIX2200: the bubble skin's touch dial is the floor of every hit target, the next-run link included (195x32 in the 2.20.0 guard) */
    :host([data-skin='bubble']) a.up {
      min-block-size: var(--sw-touch-desktop);
    }
    /* FIX2200: the pager's keys meet the touch dial in the bubble skin (30x30 in the 2.20.0 guard) */
    :host([data-skin='bubble']) sw-pager {
      --sw-ctl-h-md: var(--sw-touch-desktop);
    }
    @media (pointer: coarse), (max-width: 767px) {
      a.up {
        min-block-size: 44px;
      }
      /* FIX2232B: the pager's keys are 44 px touch targets at a phone width too (30x30 in the 2.23.2 guard since the cards view pages) */
      sw-pager {
        --sw-ctl-h-md: max(44px, var(--sw-touch-desktop, 44px));
        --sw-ctl-h-lg: max(44px, var(--sw-touch-desktop, 44px));
      }
      /* the shared back key of the trash and the review pages (sw-page backHref) is a 44 px target at a phone width too (28x28 in
         the I18N-EN-SWITCH-2438 entry check, layout-schedules-parity) */
      sw-page::part(back) {
        --sw-ctl-h-sm: max(44px, var(--sw-touch-desktop, 44px));
      }
    }
    a.up:focus-visible {
      outline: var(--sw-focus-w) solid var(--dv-focus);
      outline-offset: 2px;
      border-radius: var(--sw-r-xs);
    }
    .upnext .up .nm {
      max-inline-size: 22ch;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media (max-width: 1100px) and (min-width: 768px) {
      .lr {
        grid-template-columns: 44px minmax(0, 1.6fr) auto minmax(130px, 1fr) 44px;
      }
      .rlist.picking .lr {
        grid-template-columns: 32px 44px minmax(0, 1.6fr) auto minmax(130px, 1fr) 44px;
      }
      .lr > .lbar {
        display: none;
      }
    }
    @media (max-width: 767px) {
      .lr {
        grid-template-columns: 44px minmax(0, 1fr) auto 44px;
        gap: var(--sw-s-2);
        padding-inline: var(--sw-s-3);
      }
      .rlist.picking .lr {
        grid-template-columns: 28px 44px minmax(0, 1fr) auto 44px;
      }
      .lr > .ldays,
      .lr > .lbar {
        display: none;
      }
      /* loop 2 (break-ui at 390 px): the next-run column was 38vw and the name was cut to one word ("מאוור..."): the time keeps
         its weight at the base size and the name gets the room */
      .lnext {
        /* R5 fix: 30vw cut the next-run line ("היום 17:00 · ב..."); the earlier 38vw shows it whole again */
        max-inline-size: 38vw;
        font-size: var(--sw-fs-sm);
      }
      .lnext b {
        font-size: var(--sw-fs-base);
      }
      .lr .name {
        font-size: var(--sw-fs-md);
      }
      .upnext .tl {
        flex-basis: 100%;
        order: 2;
      }
    }
    /* ---- the table ---- */
    .tbl {
      overflow: hidden;
      padding: 0;
    }
    .tr {
      display: grid;
      grid-template-columns: 34px minmax(160px, 1.4fr) auto minmax(230px, 1.9fr) minmax(120px, 1fr) 118px 60px 92px;
      gap: 12px;
      align-items: center;
      padding: 10px 16px;
      border-block-end: 1px solid var(--dv-border);
      font-size: var(--sw-fs-base);
    }
    .tr:last-child {
      border-block-end: 0;
    }
    /* R5-DEVICES-297: the table's header is a heading row (bold, heading ink); a name is a heading, a disabled row a deeper well */
    .tr.h {
      background: var(--dv-surface-2);
      color: var(--sw-heading, var(--dv-text));
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-bold);
      padding-block: 10px;
    }
    .tr[data-picked] {
      background: var(--dv-accent-soft);
    }
    .tr.off {
      background: var(--dv-surface-3);
    }
    .tr.off .name,
    .tr.off .slotrows {
      opacity: 0.6;
    }
    .tr .name {
      display: block;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
      color: var(--sw-heading, var(--dv-text));
      letter-spacing: -0.01em;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    @media (hover: hover) and (pointer: fine) {
      .tr .name:hover {
        color: var(--dv-accent-text);
      }
    }
    .tr .sub {
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .slotrows {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
    }
    .sr {
      display: grid;
      grid-template-columns: 92px minmax(0, 1fr);
      gap: 8px;
      align-items: center;
    }
    .sr .w {
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-md);
      color: var(--sw-heading, var(--dv-text));
      direction: ltr;
      text-align: end;
      unicode-bidi: isolate;
    }
    .sr .a {
      display: flex;
      gap: 5px;
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    .ac {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 1px 8px;
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
      background: color-mix(in srgb, var(--c) 16%, transparent);
      color: var(--dv-text);
      max-inline-size: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .linkbtn {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--dv-accent-text);
      background: none;
      border: 0;
      padding: 0;
      text-align: start;
      min-block-size: 28px;
    }
    .ops {
      display: inline-flex;
      gap: 2px;
      justify-content: flex-end;
    }
    /* ---- trash, review: rows of the drawer's block style ---- */
    .rows {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 12px;
      align-items: center;
      padding: 14px 16px;
      border-radius: var(--sw-r-2xl);
    }
    .li .t {
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
    }
    .li .d {
      color: var(--dv-text-2);
      font-size: var(--sw-fs-sm);
    }
    .li .issues {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-block-start: 6px;
    }
    /* an issue is a sentence-long chip: it wraps inside the row on a narrow phone */
    .li .issues .chip {
      white-space: normal;
      block-size: auto;
      min-block-size: 26px;
      padding-block: 3px;
      max-inline-size: 100%;
    }
    .li .lops {
      display: flex;
      gap: 6px;
      align-items: center;
    }
    /* 2026-10-04: an administrator's "fine from our side" - the warning chip gives way to a small muted state */
    .li .issues .iss {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      max-inline-size: 100%;
    }
    .li .issues .chip.acked {
      background: transparent;
      color: var(--dv-text-2);
      border: 1px solid var(--dv-line, var(--sw-border));
      font-weight: var(--sw-fw-medium);
    }
    /* ---- the bulk bar: the edit bar of the glass style, kept at the bottom while scrolling ---- */
    .bulk {
      position: sticky;
      inset-block-end: 14px;
      z-index: 6;
      align-self: center;
      max-inline-size: 100%;
    }
    /* the note is a popover (top layer): a modal drawer or dialog is open while most notes appear, and must not dim them */
    .toast[popover] {
      inset-block-start: auto;
      margin-block: 0;
      padding: 11px 20px 11px 16px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      overflow: visible;
    }
    .toast .btn {
      min-block-size: 28px;
      padding-inline: 12px;
      background: rgba(255, 255, 255, 0.14);
      color: #fff;
      border-color: transparent;
      box-shadow: none;
      margin-inline-start: 6px;
    }
    .dlgform {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-block-start: 4px;
    }
    .dlgform p {
      margin: 0;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-md);
    }
    .dlgrow {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    @media (pointer: coarse), (max-width: 1100px) {
      .pick,
      .more-btn {
        inline-size: 44px;
        block-size: 44px;
      }
      sw-segmented.views {
        --sw-seg-key-min-w: 44px;
      }
      .rc.day {
        inline-size: 44px;
      }
      .linkbtn {
        min-block-size: 44px;
      }
    }
    @media (max-width: 1100px) {
      .tr {
        grid-template-columns: 34px minmax(120px, 1.4fr) minmax(160px, 2fr) minmax(80px, 1fr) 104px 56px 92px;
      }
      .tr > .cdays {
        display: none;
      }
    }
    @media (max-width: 767px) {
      /* the phone: the view switch moves under the search row (the title row keeps the automations screen's height, so the
         segment strip stays in place when switching between the two screens) */
      .dh-row {
        grid-template-areas: 't .' 'r r';
        grid-template-columns: minmax(0, 1fr) var(--sw-float-reserve, 0px);
      }
      .dh-det .vwrap {
        order: 4;
      }
      .dh-det {
        gap: 10px;
      }
      /* CR-CMP2-TABS-2460: the kind strip takes the first line of the phone toolbar (sw-tabs fill="phone" shares it equally) */
      .dh-det sw-tabs.kinds {
        order: 1;
      }
      .dh-det .stf {
        order: 2;
        inline-size: 100%;
        display: none;
        flex-wrap: wrap;
        justify-content: flex-start;
      }
      .dh-det .stf::-webkit-scrollbar {
        display: none;
      }
      .dh-det .stf[data-open] {
        display: inline-flex;
      }
      .dh-det .grow {
        display: none;
      }
      .dh-det .search {
        order: 3;
        flex: 1 1 120px;
        min-inline-size: 0;
      }
      .dh-det .foldbtn,
      .dh-det .newbtn,
      .dh-det .rc.attn {
        order: 3;
      }
      .more {
        order: 5;
      }
      .tr.h {
        display: none;
      }
      .tr {
        grid-template-columns: 34px minmax(0, 1fr) auto;
        grid-template-areas: 'sel name tog' '. slots slots' '. days days' '. cond next';
        row-gap: 8px;
        padding: 12px 14px;
      }
      .tr > .csel {
        grid-area: sel;
      }
      .tr > .cname {
        grid-area: name;
      }
      .tr > .cslots {
        grid-area: slots;
      }
      .tr > .cdays {
        grid-area: days;
        display: block;
      }
      .tr > .ccond {
        grid-area: cond;
      }
      .tr > .cnext {
        grid-area: next;
        text-align: end;
      }
      .tr > .ctog {
        grid-area: tog;
      }
      .tr > .cops {
        display: none;
      }
      .acard {
        padding: 14px 16px 12px;
        border-radius: var(--sw-r-2xl);
      }
      .bulk {
        inset-block-end: calc(var(--sw-bottomnav-h) + 10px);
      }
    }
  `];var jt=Object.defineProperty,Kt=Object.getOwnPropertyDescriptor,g=(e,t,s,a)=>{for(var r=a>1?void 0:a?Kt(t,s):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(r=(a?c(t,s,r):c(r))||r);return a&&r&&jt(t,s,r),r};const Y="sw.schedules.view",$e="sw.schedules.filters",k="/devices/schedules",Gt={rows:"rows",cards:"grid",table:"list",week:"calendar"},Xt={rows:()=>M("rows"),cards:()=>n("כרטיסים"),table:()=>n("טבלה"),week:()=>n("שבוע")},Yt=["rows","cards","table","week"];function ye(e){return Math.min(1,Math.max(0,(e.getHours()*60+e.getMinutes())/1440))}const Qt=new Set(["menuFor","note","busy"]);function xe(e){if(e.target)return Ot(e.target);const t=[...new Set(e.entities.map(s=>s.floor_name).filter(s=>!!s))];return t.length===1?t[0]:""}let u=class extends ee{constructor(){super(...arguments),this.bubbleSkin=new Ce(this),this.kavarnit={schedules:!0,automations:!0},this.autoKinds=null,this.autoCounts=null,this.status=null,this.items=null,this.buildingMeta=null,this.building="",this.failed="",this.noView=!1,this.filters={...A},this.view="rows",this.defaultView="rows",this.perPage=Le.schedules,this.page=1,this.fitRows=null,this.lists=new Ye(this,()=>{this.page=1,this.fitRows=null}),this.selecting=!1,this.filtersOpen=!1,this.selected=new Set,this.sub="",this.detail=null,this.detailMissing=!1,this.drawerUsed=!1,this.trash=null,this.review=null,this.subError="",this.note=null,this.createOpen=!1,this.busy=!1,this.reviewSel=new Set,this.menuFor="",this.compactHeader=!1,this.phone=window.matchMedia("(max-width: 767px)").matches,this.phoneMq=window.matchMedia("(max-width: 767px)"),this.onPhone=()=>this.phone=this.phoneMq.matches,this.offRoute=null,this.offEdit=null,this.offSelect=null,this.stopWs=null,this.lastWritten="",this.rounds=new Re(e=>this.refreshRound(e),(e,t)=>e||t),this.detailReads=new Mt,this.filteredMemo=new X,this.buildingMemo=new X,this.sortedMemo=new X,this.urlTimer=0,this.noteTimer=0,this.bar=null,this.barHeight=0,this.barSize=new ResizeObserver(()=>{this.bar?.offsetHeight!==this.barHeight&&(this.fitRows=null,this.requestUpdate())}),this.resizeFrame=new Oe(()=>{this.fitRows=null,this.requestUpdate()}),this.onResize=this.resizeFrame.schedule,this.onScroll=()=>{const e=this.scrollTop>40;e!==this.compactHeader&&(this.compactHeader=e)},this.onOutside=e=>{if(!this.menuFor)return;const t=this.renderRoot.querySelector(`[data-schedule="${CSS.escape(this.menuFor)}"]`);(!t||!e.composedPath().includes(t))&&(this.menuFor="")},this.onKey=e=>{this.menuFor&&e.key==="Escape"&&(this.menuFor="")},this.onChanged=e=>{const t=e.detail?.schedule;t?(this.items=(this.items??[]).map(s=>s.id===t.id?{...t,raw:void 0,...s.buildings?{buildings:s.buildings}:{}}:s),this.detail?.id===t.id&&(this.detail=t),this.refreshStatusOnly()):this.refresh()},this.onDeleted=e=>{const{trashId:t,name:s,scheduleId:a}=e.detail;this.items=(this.items??[]).filter(r=>r.id!==a),this.sub===a&&this.go(""),this.refreshStatusOnly(),this.say(n('"{name}" נמחק',{name:s}),"ok",{label:n("שחזור"),run:()=>void this.restore(t)})},this.onCopied=e=>{this.refresh(),this.go(e.detail.schedule.id)},this.onResult=e=>{this.say(e.detail.text,e.detail.tone)},this.trashLowering=null,this.purging=null}connectedCallback(){super.connectedCallback(),ae(this),this.phoneMq.addEventListener("change",this.onPhone),window.addEventListener("resize",this.onResize),this.addEventListener("scroll",this.onScroll,{passive:!0}),window.addEventListener("pointerdown",this.onOutside,!0),window.addEventListener("keydown",this.onKey),this.offEdit=ie({id:"schedules-trash",label:n("סל מחזור"),icon:"trash",can:()=>S(this.status).kind==="ready"&&this.sub!=="trash",run:()=>this.go("trash")});const e=ne($e),t=O(ne(Y))??O(Ie(Y)),s=re().params;this.filters=s.toString()?G(s):e?G(be({...A,...e})):{...A},this.view=O(s.get("view"))??t??this.defaultView;const a=!!O(s.get("view"));Me().then(r=>{this.defaultView=r.schedulesView,this.perPage=r.pageSize.schedules,!a&&!t&&(this.view=r.schedulesView)}),this.offSelect=ie({id:"schedules-select",label:M("select"),icon:"check",can:()=>S(this.status).kind==="ready"&&!this.sub&&this.view!=="week"&&!this.selecting,run:()=>this.selecting=!0}),this.filtersOpen=we(this.filters)>0,this.offRoute=Pe(r=>this.onRoute(r)),this.load(),this.loadSegments(),this.stopWs=nt(()=>void this.refresh())}disconnectedCallback(){super.disconnectedCallback(),this.phoneMq.removeEventListener("change",this.onPhone),window.removeEventListener("resize",this.onResize),this.resizeFrame.cancel(),this.barSize.disconnect(),this.bar=null,this.removeEventListener("scroll",this.onScroll),window.removeEventListener("pointerdown",this.onOutside,!0),window.removeEventListener("keydown",this.onKey),this.offRoute?.(),this.offEdit?.(),this.offSelect?.(),this.stopWs?.(),window.clearTimeout(this.urlTimer),window.clearTimeout(this.noteTimer)}willUpdate(){this.toggleAttribute("data-list-panel",!this.lists.paged&&this.view!=="week"&&this.sub!=="trash"&&this.sub!=="review"&&!!this.items?.length)}updated(e){(!e.size||[...e.keys()].some(s=>!Qt.has(s)))&&(Dt(this.renderRoot,this.phone),this.measureFit());const t=this.renderRoot.querySelector(".toast[popover]");if(t)try{t.matches(":popover-open")||t.showPopover()}catch{}}measureFit(){const e=this.renderRoot.querySelector(".dh");e!==this.bar&&(this.bar=e,this.barSize.disconnect(),e&&this.barSize.observe(e)),this.barHeight=e?.offsetHeight??0;const t=this.view==="rows"?"[data-sched-rows]":this.view==="table"?"[data-sched-table]":this.view==="cards"?"[data-sched-grid]":"",s=t&&!this.filters.group&&!this.sub&&this.lists.paged?this.renderRoot.querySelector(t):null,a=De({host:this,list:s,itemSelector:"[data-schedule]",pager:this.renderRoot.querySelector("[data-sched-pager]"),padded:[this.renderRoot.querySelector(".page")]});a!==null&&(this.fitRows===null||a<this.fitRows)&&(this.fitRows=a)}async loadSegments(){if(this.kavarnit.automations)try{await Je();const e=await Ze().status();if(e.available==="feature_disabled")return;this.autoKinds=Nt(e),this.autoCounts={automation:e.counts.automations,script:e.counts.scripts,scene:e.counts.scenes}}catch{this.autoKinds=null}}onRoute(e){if(e.segments[0]!=="devices"||e.segments[1]!=="schedules")return;const t=e.segments[2]??"",s=t==="new"?"":Ne(t),a=e.params.toString();a!==this.lastWritten&&(a||this.lastWritten)&&(this.filters=G(e.params),this.view=O(e.params.get("view"))??this.view,this.lastWritten=a),s!==this.sub&&(this.sub=s,this.menuFor="",this.onSub())}path(e){return e?`${k}/${encodeURIComponent(e)}`:k}params(){return be(this.filters,this.view,this.defaultView)}go(e){const t=this.params();this.lastWritten=t.toString(),Ae(this.path(e),t)}syncUrl(e=0){window.clearTimeout(this.urlTimer),this.urlTimer=window.setTimeout(()=>{const t=this.params();this.lastWritten=t.toString(),Be(this.path(this.sub),t),le($e,this.filters)},e)}href(e){const t=this.params().toString();return`#${this.path(e)}${t?`?${t}`:""}`}async onSub(){const e=this.sub;if(this.subError="",e==="trash")return void this.loadTrash();if(e==="review")return void this.loadReview();if(!e){this.detail=null,this.detailMissing=!1;return}this.drawerUsed=!0,this.detailMissing=!1,this.detail=this.items?.find(s=>s.id===e)??null;const t=this.detailReads.begin();try{const s=await J(e);this.sub===e&&t()&&(this.detail=s)}catch(s){this.sub===e&&s instanceof F&&s.status===404&&(this.detail=null,this.detailMissing=!0)}}demoLoading(){return!I()&&re().params.get("state")==="loading"}async load(){if(!this.demoLoading()){try{this.status=await W()}catch(e){e instanceof F&&e.status===403?this.noView=!0:this.failed=v(e);return}if(S(this.status).kind!=="ready"){this.items=[];return}await this.loadList(),this.sub&&this.onSub()}}async loadList(){try{const e=await rt({limit:500});this.items=e.items,this.buildingMeta=e.building_filter??null,this.building=Ve(this.buildingMeta,this.building||qe()),this.failed="",this.selected=new Set([...this.selected].filter(t=>e.items.some(s=>s.id===t)))}catch(e){this.items===null&&(this.failed=v(e))}}refresh(e=!1){return this.rounds.run(e)}async refreshRound(e){try{this.status=await W(e)}catch{}if(S(this.status).kind==="ready"&&await this.loadList(),this.sub==="trash")await this.loadTrash();else if(this.sub==="review")await this.loadReview();else if(this.sub){const t=this.sub,s=this.detailReads.begin();try{const a=await J(t);this.sub===t&&s()&&(this.detail=a)}catch{}}}async loadTrash(){try{this.trash=(await lt()).items,this.subError=""}catch(e){this.subError=v(e)}}async loadReview(){try{this.review=(await ot()).items,this.subError=""}catch(e){this.subError=v(e)}}say(e,t="ok",s){window.clearTimeout(this.noteTimer),this.note={text:e,tone:t,action:s},this.noteTimer=window.setTimeout(()=>this.note=null,s?1e4:4e3)}get actionsHost(){return this.renderRoot.querySelector("schedule-actions")}async refreshStatusOnly(){try{this.status=await W()}catch{}}async restore(e,t){try{const s=await ce(e);T(s)?this.say(E(),"error"):this.say(n('"{name}" שוחזר',{name:s.schedule.display_name}),"ok",{label:n("פתיחה"),run:()=>this.go(s.schedule.id)}),await this.refresh()}catch(s){if(s instanceof F&&s.code==="lowering_confirmation_required"&&t){this.trashLowering=t;return}this.say(T(s)?E():v(s),"error"),await this.refresh()}}async confirmTrashLowering(e){const t=this.trashLowering;if(t){e.stopPropagation();try{const s=await ce(t.trash_id,{confirm_lowering:!0,alarm_code:e.detail?.alarm_code??null});this.trashLowering=null,T(s)?this.say(E(),"error"):this.say(n('"{name}" שוחזר',{name:s.schedule.display_name}),"ok",{label:n("פתיחה"),run:()=>this.go(s.schedule.id)}),await this.refresh()}catch(s){this.trashLowering=null,this.say(T(s)?E():v(s),"error")}}}setFilter(e,t=0){this.filters={...this.filters,...e},this.page=1,this.syncUrl(t)}clearFilters(){this.filters={...A,sort:this.filters.sort,group:this.filters.group},this.page=1,this.syncUrl()}setView(e){this.view=e,this.page=1,this.fitRows=null,le(Y,e),this.syncUrl()}newSchedule(){customElements.get("schedule-create-dialog")?this.createOpen=!0:z(`${k}/new/edit`)}toggleSel(e,t){const s=new Set(this.selected);t?s.add(e):s.delete(e),this.selected=s}pickedNow(){return vt(this.pageView(this.shownRows(this.scopedItems())).items,this.selected)}pageView(e){const t=this.filters.sort,s=this.sortedMemo.get([e,t],()=>$t(e,t)),a=this.phone?this.perPage.phone:this.perPage.wide,r=Qe(this.lists.paged,this.filters.group?a:He(a,this.fitRows),s.length),o=Ue(this.page,s.length,r);return{items:je(s,o,r),page:o,pages:We(s.length,r)}}shownRows(e){const t=this.filters;return this.filteredMemo.get([e,t],()=>yt(e,t))}async bulk(e){const t=this.pickedNow(),s=xt(t).filter(r=>e==="disable"?r.enabled:!r.enabled).filter(r=>e==="disable"||!r.lowering),a=e==="enable"?t.filter(r=>r.lowering&&!r.enabled).length:0;if(!s.length){this.say(a?n("תזמונים שפותחים או מנטרלים מופעלים אחד־אחד"):n("אין בבחירה תזמונים לשינוי"),"error");return}this.busy=!0;try{const r=await he(e,s.map(y=>y.id)),o=r.results.filter(y=>y.ok).length,c=r.results.length-o,b=e==="enable"?n("הופעלו {n}",{n:o}):n("הושבתו {n}",{n:o});this.say(c?`${b}; ${n("{n} לא שונו",{n:c})}`:`${b}${a?`; ${n("{n} מופעלים אחד־אחד",{n:a})}`:""}`,c?"error":"ok"),this.selected=new Set}catch(r){this.say(v(r),"error")}finally{this.busy=!1,await this.refresh()}}async ack(e,t,s){this.busy=!0;try{await dt(e,t,s),this.say(s?n("האזהרה הוחזרה"):n("סומן כתקין"))}catch(a){this.say(v(a),"error")}finally{this.busy=!1,this.sub!=="review"&&await this.loadReview(),await this.refresh()}}async bulkReview(){const e=(this.review??[]).map(t=>t.schedule).filter(t=>this.reviewSel.has(t.id)&&t.enabled&&t.can.toggle);if(e.length){this.busy=!0;try{const t=await he("disable",e.map(a=>a.id)),s=t.results.filter(a=>a.ok).length;this.say(n("הושבתו {n}",{n:s}),s===t.results.length?"ok":"error"),this.reviewSel=new Set}catch(t){this.say(v(t),"error")}finally{this.busy=!1,await this.refresh()}}}async doPurge(){const e=this.purging;if(e){try{await ct(e.trash_id),this.purging=null,this.say(n('"{name}" נמחק לצמיתות',{name:e.name||n("תזמון ללא שם")}))}catch(t){this.purging=null,this.say(v(t),"error")}await this.loadTrash()}}toggle(e,t){this.actionsHost?.enable(e,t)}menuAct(e,t){this.menuFor="",t==="run"?this.actionsHost?.run(e):t==="edit"?z(`${k}/${e.id}/edit`):t==="copy"?this.actionsHost?.copy(e):this.actionsHost?.askDelete(e)}header(e){const t=this.sub;if(t==="trash"||t==="review")return l;const s=this.scopedItems(),a=fe(s,"floor"),r=this.filters,o=e.kind==="ready"&&this.items!==null,c=!!this.status?.can.manage,b=we(r),y=kt(s),m=e.admin?this.status?.counts.attention??0:0,L=o&&a.length?i`<div class="rooms" role="group" aria-label=${n("קומות")}>
          <button type="button" class="rc" aria-pressed=${String(!r.floor)} data-floor="" @click=${()=>this.setFilter({floor:""})}>${n("הכל")}</button>
          ${a.map(w=>i`<button type="button" class="rc" aria-pressed=${String(r.floor===w.value)} data-floor=${w.value} @click=${()=>this.setFilter({floor:w.value})}>${f(w.label)}</button>`)}
        </div>`:l;return i`${this.phone?l:i`<div class="dh-row hdact" slot="actions">${L}${o&&s.length?i`<div class="vwrap">${this.viewSwitch()}</div>`:l}</div>`}
    <header class="dh" data-sched-header>
      ${this.phone&&L!==l?i`<div class="dh-row fl">${L}</div>`:l}
      ${o?i`<div class="dh-det" data-sched-toolbar>
        ${this.renderSegments()}
        ${this.buildingMeta?i`<sw-building-filter .filter=${this.buildingMeta} value=${this.building}
          @building-change=${w=>{this.building=w.detail.value,this.page=1}}></sw-building-filter>`:l}
        ${s.length?i`<sw-segmented class="stf" radio size="sm" label=${n("סינון לפי מצב")} ?data-open=${this.filtersOpen} value=${r.state} @change=${w=>this.setFilter({state:w.detail.value})}
          .options=${zt.map(w=>({value:w.id,label:w.label,count:String(y[w.id]),attrs:{"data-state-filter":w.id||"all"}}))}></sw-segmented>`:l}
        ${m?i`<button type="button" class="rc attn" data-open-review data-sched-attention @click=${()=>this.go("review")}><i class="wdot" aria-hidden="true"></i>${M("review")}<small>${m}</small></button>`:l}
        ${s.length?i`<button type="button" class="btn foldbtn" data-filters-toggle aria-label=${n("סינון")} title=${n("סינון")} aria-expanded=${String(this.filtersOpen)} @click=${()=>this.filtersOpen=!this.filtersOpen}>${h("filter")}<span class="lbl">${n("סינון")}</span>${b?i`<small>${b}</small>`:l}</button>`:l}
        <span class="grow"></span>
        ${s.length&&this.phone?i`<div class="vwrap">${this.viewSwitch()}</div>`:l}
        ${s.length?i`<label class="search">${h("search")}<span class="sr-only">${n("חיפוש")}</span><input type="search" data-filter="q" placeholder=${this.phone?n("חיפוש"):n("חיפוש תזמון, התקן או תג")} .value=${q(r.q)} @input=${w=>this.setFilter({q:w.target.value},250)} /></label>`:l}
        ${c?i`<button type="button" class="btn primary newbtn" data-new-schedule ?disabled=${e.readOnly} title=${e.readOnly?e.readOnlyText:""} @click=${()=>this.newSchedule()}>${h("plus")}<span class="lbl">${n("חדש")}</span></button>`:l}
        ${s.length&&this.filtersOpen?this.renderMoreFilters(s):l}
      </div>`:l}
    </header>`}viewSwitch(){return i`<sw-segmented class="views" size="sm" labels="none" label=${n("תצוגה")} value=${this.view} @change=${e=>this.setView(e.detail.value)}
      .options=${Yt.map(e=>({value:e,label:Xt[e](),icon:h(Gt[e]),attrs:{"data-view-btn":e}}))}></sw-segmented>`}renderSegments(){const e=this.kavarnit.automations?At.filter(a=>this.autoKinds?this.autoKinds.includes(a.kind):a.id==="automations"):[];if(!e.length)return l;const t=this.status?.counts.visible,s=[{id:"schedules",label:n("תזמונים"),pill:t,attrs:{"data-segment":"schedules"}},...e.map(a=>({id:a.id,label:a.label,pill:this.autoCounts?this.autoCounts[a.kind]:void 0,attrs:{"data-segment":a.id}}))];return i`<sw-tabs controlled variant="pill" fill="phone" class="kinds" group-label=${n("קברניט")} data-kavarnit-segments .items=${s} active="schedules"
      @change=${a=>{a.stopPropagation();const r=e.find(o=>o.id===a.detail.id);r&&z(Bt(r.id))}}></sw-tabs>`}dd(e,t,s,a,r){return i`<sw-dropdown data-filter=${e} .label=${t} .placeholder=${t} .value=${s} .items=${a} @change=${o=>r(o.detail.id)}></sw-dropdown>`}renderMoreFilters(e){const t=this.filters,s=fe(e,"area"),a=St(e),r=_t(e),o=this.status?.settings.shabbat_sensor??null,c=e.some(m=>m.conditions.preset),b=e.some(m=>m.conditions.items.length),y=(m,L)=>[{id:"",label:m},...L.map(w=>({id:w.value,label:w.label}))];return i`<div class="more" data-sched-filters>
      ${s.length>1?this.dd("area",n("כל האזורים"),t.area,y(n("כל האזורים"),s),m=>this.setFilter({area:m})):l}
      <span class="days" role="group" aria-label=${n("ימים")}>${ht.map(m=>i`<button type="button" class="rc day" data-day-filter=${m} aria-pressed=${String(t.day===m)} aria-label=${n("יום {day}",{day:pe[m]})} @click=${()=>this.setFilter({day:t.day===m?"":m})}>${pe[m]}</button>`)}</span>
      ${o||c?i`<button type="button" class="rc" data-chip-preset="only_holy_days" aria-pressed=${String(t.preset==="only_holy_days")} @click=${()=>this.setFilter({preset:t.preset==="only_holy_days"?"":"only_holy_days"})}>${n("רק בשבת ובחג")}</button><button type="button" class="rc" data-chip-preset="not_holy_days" aria-pressed=${String(t.preset==="not_holy_days")} @click=${()=>this.setFilter({preset:t.preset==="not_holy_days"?"":"not_holy_days"})}>${n("לא בשבת ובחג")}</button>`:l}
      ${b?i`<button type="button" class="rc" data-chip-has-cond aria-pressed=${String(t.hasConditions)} @click=${()=>this.setFilter({hasConditions:!t.hasConditions})}>${n("עם תנאי")}</button>`:l}
      ${r.length>1?this.dd("condition",n("כל התנאים"),t.condition,y(n("כל התנאים"),r),m=>this.setFilter({condition:m})):l}
      ${a.length?i`<span class="sep" aria-hidden="true"></span>${a.map(m=>i`<button type="button" class="rc" data-chip-tag=${m.value} aria-pressed=${String(t.tag===m.value)} @click=${()=>this.setFilter({tag:t.tag===m.value?"":m.value})}>${f(m.label)}</button>`)}`:l}
      <span class="sep" aria-hidden="true"></span>
      ${this.dd("group",n("ללא קיבוץ"),t.group,[{id:"",label:n("ללא קיבוץ")},{id:"area",label:n("לפי אזור")},{id:"floor",label:n("לפי קומה")},{id:"tag",label:n("לפי תג")},{id:"state",label:n("לפי מצב")}],m=>this.setFilter({group:m}))}
      ${this.dd("sort",n("מיון: הרצה הבאה"),t.sort,[{id:"next_run",label:n("מיון: הרצה הבאה")},{id:"name",label:n("מיון: שם")},{id:"order",label:n("מיון: סדר ידני")},{id:"updated",label:n("מיון: עודכן לאחרונה")}],m=>this.setFilter({sort:m||"next_run"}))}
      ${Rt(t)?i`<button type="button" class="btn sm quiet" data-clear-filters @click=${()=>this.clearFilters()}>${n("נקה סינון")}</button>`:l}
    </div>`}skeleton(){const e=i`<div class="glass" style="padding:18px;display:flex;flex-direction:column;gap:12px;border-radius:24px"><span class="skl" style="block-size:20px;inline-size:55%"></span><span class="skl" style="block-size:13px;inline-size:35%"></span><span class="skl" style="block-size:28px"></span><span class="skl" style="block-size:14px;inline-size:60%"></span></div>`;return i`<div data-sched-state="loading" aria-busy="true"><div class="cgrid">${Array.from({length:this.phone?3:6},()=>e)}</div></div>`}stateBox(e,t,s,a){return i`<div class="statebox glass" role="status" data-sched-state=${s}><span class="ring">${h(e)}</span><b>${t}</b>${a??l}</div>`}bannerRow(e){const t=e.readOnly&&!!this.status?.can.manage;return!e.stale&&!t?l:i`<div class="stack">
      ${e.stale?i`<div class="banner warn" role="status" data-sched-stale>${h("wifiOff")}<div>${Tt}</div><button type="button" class="btn sm" data-banner-retry @click=${()=>void this.refresh(!0)}>${h("refresh")}${n("נסו שוב")}</button></div>`:l}
      ${t?i`<div class="banner info" role="status" data-sched-readonly>${h("lock")}<div>${e.readOnlyText}</div></div>`:l}
    </div>`}renderUpcoming(e){const t=Et(e,new Date,48);if(!t.length)return l;const s=ye(new Date),a=t[0],r=[0,6,12,18,24];return i`<div class="upnext glass" data-sched-upnext role="group" aria-label=${n("ההרצות הבאות היום")}>
      <b>${n("היום")}</b>
      <div class="tl">
        <span class="track" aria-hidden="true"><span class="past" style=${`inline-size:${(s*100).toFixed(2)}%`}></span></span>
        <span class="now" aria-hidden="true" style=${`left:${(s*100).toFixed(2)}%`}></span>
        ${r.map(o=>i`<span class=${`hr${o===0?" h0":o===24?" h24":""}`} aria-hidden="true" style=${`left:${o/24*100}%`}>${String(o).padStart(2,"0")}</span>`)}
        ${t.map(o=>i`<span class=${`tdot${o===a?" nx":""}`} aria-hidden="true" data-upcoming=${o.scheduleId} style=${`left:${(ye(new Date(o.at))*100).toFixed(2)}%;--c:${Q(o.tone)}`} title=${`${o.time} · ${o.name}${o.conditional?` · ${n("בתנאי")}`:""}`}></span>`)}
      </div>
      <a class="up" href=${this.href(a.scheduleId)} data-upcoming-next=${a.scheduleId}><time class="n">${a.time}</time><span class="nm">${f(a.name)}</span>${a.conditional?i`<span class="what">· ${n("בתנאי")}</span>`:l}</a>
    </div>`}stateChip(e){return e.state==="triggered"?i`<span class="chip ok" data-state-chip="triggered">${j.triggered}</span>`:e.state==="completed"?i`<span class="chip" data-state-chip="completed">${n("הסתיים")}</span>`:e.enabled&&e.state==="unavailable"?i`<span class="chip" data-state-chip="unavailable">${j.unavailable}</span>`:l}switchOf(e){return e.can.toggle?i`<sw-toggle .checked=${q(e.enabled)} label=${`${e.enabled?n("השבתה"):n("הפעלה")} · ${e.display_name}`} labelHidden data-toggle=${e.id} ?disabled=${this.busy} @change=${ke(e.enabled,()=>void this.toggle(e,!e.enabled))}></sw-toggle>`:i`<span class=${`chip ${e.enabled?"ok":""}`} data-card-state>${e.enabled?n("פעיל"):n("מושבת")}</span>`}menu(e){const t=(s,a,r,o,c="")=>o?i`<button type="button" role="menuitem" class=${c} data-card-action=${s} @click=${()=>this.menuAct(e,s)}>${h(a)}${r}</button>`:l;return i`<div class="pop" role="menu" aria-label=${`${n("פעולות")} · ${e.display_name}`}>
      ${t("edit","edit",n("עריכה"),e.can.edit)}
      ${t("run","play",n("הרץ עכשיו"),e.can.run)}
      ${t("copy","copy",n("שכפול"),e.can.copy)}
      ${e.can.delete?i`<hr />`:l}
      ${t("delete","trash",n("מחיקה"),e.can.delete,"dz")}
    </div>`}renderCard(e){const t=ze(e),s=I()?null:B,a=xe(e),r=e.can.edit||e.can.run||e.can.copy||e.can.delete,o=this.menuFor===e.id;return i`<article class=${`acard ${e.enabled?"on":"off"}`} data-schedule=${e.id} data-enabled=${e.enabled} ?data-picked=${this.selected.has(e.id)} ?data-menu=${o} aria-label=${e.display_name}>
      <header>
        <label class="pick" title=${n("בחירה")}><input type="checkbox" data-select=${e.id} aria-label=${n("בחירת {name}",{name:e.display_name})} .checked=${this.selected.has(e.id)} @change=${c=>this.toggleSel(e.id,c.target.checked)} /></label>
        <div class="ttl">
          <h3><a class="name" href=${this.href(e.id)} data-card-open>${f(e.display_name)}</a></h3>
          <div class="where">${h("layers")}${a?i`<b>${f(a)}</b>`:l}<span class="ar">${f(R(e))}</span></div>
        </div>
        <div class="ctl">
          ${this.switchOf(e)}
          ${r?i`<button type="button" class="more-btn" aria-haspopup="menu" aria-expanded=${String(o)} aria-label=${`${n("עוד")} · ${e.display_name}`} data-card-menu @click=${()=>this.menuFor=o?"":e.id}>${h("dots")}</button>`:l}
        </div>
        ${o?this.menu(e):l}
      </header>
      <div class="bar"><sw-schedule-bar .slots=${e.slots} .target=${e.target??null} .sun=${s}></sw-schedule-bar></div>
      <div class="meta">
        <sw-day-chips .days=${e.days} compact></sw-day-chips>
        ${t?i`<span class="chip info" data-period>${h("calendar")}${t}</span>`:l}
        <schedule-condition-chip .conditions=${e.conditions}></schedule-condition-chip>
        <sw-schedule-markers .sensitive=${e.sensitive} .lowering=${e.lowering}></sw-schedule-markers>
        ${e.slots.some(c=>c.actions.some(b=>b.invalid))?i`<span class="chip warn" data-invalid title=${e.slots.flatMap(c=>c.actions).find(c=>c.invalid)?.invalid?.message??""}>${h("warning")}${n("פעולה לא תקפה")}</span>`:l}
        ${e.slots.some(c=>c.actions.some(b=>b.blocked))?i`<span class="chip warn" data-script-blocked title=${e.slots.flatMap(c=>c.actions).find(c=>c.blocked)?.blocked?.message??""}>${h("lock")}${n("סקריפט לא מאושר")}</span>`:l}
        ${_(e)?i`<span class="chip warn" data-place-unknown title=${_(e).message}>${h("warning")}${ve()}</span>`:l}
        ${this.stateChip(e)}
      </div>
      <footer>
        <span class="run" data-card-run><i class=${`dot ${e.enabled&&e.next_run?"ok":""}`}></i>${n("הרצה הבאה")} <b data-next-run>${V(e)}</b></span>
      </footer>
    </article>`}renderRow(e){const t=e.slots.slice(0,3);return i`<div class=${`tr${e.enabled?"":" off"}`} data-schedule=${e.id} data-enabled=${e.enabled} ?data-picked=${this.selected.has(e.id)}>
      <span class="csel"><label class="pick"><input type="checkbox" data-select=${e.id} aria-label=${n("בחירת {name}",{name:e.display_name})} .checked=${this.selected.has(e.id)} @change=${s=>this.toggleSel(e.id,s.target.checked)} /></label></span>
      <span class="cname" style="min-inline-size:0"><a class="name" href=${this.href(e.id)}>${f(e.display_name)}</a><div class="sub">${f(R(e))}${this.alsoTag(e)}</div>${e.sensitive||e.lowering?i`<sw-schedule-markers .sensitive=${e.sensitive} .lowering=${e.lowering}></sw-schedule-markers>`:l}</span>
      <span class="cdays"><sw-day-chips .days=${e.days} compact></sw-day-chips></span>
      <span class="cslots slotrows">${t.map(s=>i`<span class="sr"><span class="w">${H(s)}</span><span class="a">${P(s,e).map(a=>i`<span class="ac" style=${`--c:${Q(a.tone)}`} title=${a.devices.join(", ")}>${a.label}${a.devices.length>1?` · ${a.devices.length}`:""}</span>`)}</span></span>`)}${e.slots.length>t.length?i`<button type="button" class="linkbtn" @click=${()=>this.go(e.id)}>${n("ועוד {n} משבצות",{n:e.slots.length-t.length})}</button>`:l}</span>
      <span class="ccond"><schedule-condition-chip .conditions=${e.conditions} compact></schedule-condition-chip></span>
      <span class="cnext"><b data-next-run>${V(e)}</b></span>
      <span class="ctog">${this.switchOf(e)}</span>
      <span class="cops ops">${e.can.run?i`<button type="button" class="rb sm" aria-label=${`${n("הרץ עכשיו")} · ${e.display_name}`} title=${n("הרץ עכשיו")} data-run=${e.id} @click=${()=>this.actionsHost?.run(e)}>${h("play")}</button>`:l}${e.can.edit?i`<button type="button" class="rb sm" aria-label=${`${n("עריכה")} · ${e.display_name}`} title=${n("עריכה")} data-edit=${e.id} @click=${()=>z(`${k}/${e.id}/edit`)}>${h("edit")}</button>`:l}</span>
    </div>`}renderTable(e){const t=e.length>0&&e.every(s=>this.selected.has(s.id));return i`<div class="tbl glass" data-sched-table>
      <div class="tr h"><span><label class="pick"><input type="checkbox" aria-label=${n("בחירת הכול")} data-select-all .checked=${t} @change=${s=>this.selected=s.target.checked?new Set([...this.selected,...e.map(a=>a.id)]):new Set([...this.selected].filter(a=>!e.some(r=>r.id===a)))} /></label></span><span>${n("שם")}</span><span class="cdays">${n("ימים")}</span><span>${n("משעה")} · ${n("פעולה")}</span><span>${n("תנאי")}</span><span>${n("הרצה הבאה")}</span><span>${n("פעיל")}</span><span></span></div>
      ${U(e,s=>s.id,s=>this.renderRow(s))}
    </div>`}rowIssue(e){return _(e)?ve():e.enabled&&e.state==="unavailable"?j.unavailable:e.slots.some(t=>t.actions.some(s=>s.invalid))?n("פעולה לא תקפה"):e.slots.some(t=>t.actions.some(s=>s.blocked))?n("סקריפט לא מאושר"):""}renderSchedRow(e,t){const s=xe(e),a=e.can.edit||e.can.run||e.can.copy||e.can.delete,r=this.menuFor===e.id,o=this.rowIssue(e),c=I()?null:B;return i`<div class=${`lr${e.enabled?"":" off"}`} role="row" data-schedule=${e.id} data-enabled=${e.enabled} ?data-picked=${this.selected.has(e.id)} ?data-menu=${r}>
      ${t?i`<span class="lsel" role="cell"><label class="pick" title=${n("בחירה")}><input type="checkbox" data-select=${e.id} aria-label=${n("בחירת {name}",{name:e.display_name})} .checked=${this.selected.has(e.id)} @change=${b=>this.toggleSel(e.id,b.target.checked)} /></label></span>`:l}
      <span class="ltog" role="cell">${this.switchOf(e)}</span>
      <span class="lname" role="cell"><a class="name" href=${this.href(e.id)} data-row-open>${f(e.display_name)}</a><span class="sub">${s?i`<b>${f(s)}</b> · `:l}${f(R(e))}${this.alsoTag(e)}</span></span>
      <span class="ldays" role="cell"><sw-day-chips .days=${e.days} compact></sw-day-chips></span>
      <span class="lbar" role="cell"><sw-schedule-bar compact .slots=${e.slots} .target=${e.target??null} .sun=${c}></sw-schedule-bar></span>
      <span class=${`lnext${o?" warn":""}`} role="cell" data-row-next ?data-place-unknown=${!!_(e)} title=${_(e)?.message??o}>${o?i`${h("warning")}${o}`:i`<i class=${`dot ${e.enabled&&e.next_run?"ok":""}`}></i><b data-next-run>${V(e)}</b>`}</span>
      <span class="lops" role="cell">${a?i`<button type="button" class="more-btn" aria-haspopup="menu" aria-expanded=${String(r)} aria-label=${`${n("עוד")} · ${e.display_name}`} data-card-menu @click=${()=>this.menuFor=r?"":e.id}>${h("dots")}</button>`:l}${r?this.menu(e):l}</span>
    </div>`}renderRows(e){const t=this.selecting||this.selected.size>0;return i`<div class=${`rlist glass${t?" picking":""}`} role="table" aria-label=${n("תזמונים")} data-sched-rows>${U(e,s=>s.id,s=>this.renderSchedRow(s,t))}</div>`}renderList(e){if(this.view==="week")return i`<schedules-week-view .schedules=${e} .sun=${I()?null:B} .snap=${this.status?.settings.snap_minutes??15} @open-schedule=${b=>this.go(b.detail.id)}></schedules-week-view>`;const{items:t,page:s,pages:a}=this.pageView(e),r=Ft(t,this.filters.group),o=b=>this.view==="table"?this.renderTable(b):this.view==="rows"?this.renderRows(b):i`<div class="cgrid" data-sched-grid>${U(b,y=>y.id,y=>this.renderCard(y))}</div>`,c=a>1?i`<div class="lfoot" data-sched-pager><sw-pager .page=${s} .pages=${a} @page-change=${b=>{this.page=b.detail.page,this.menuFor=""}}></sw-pager></div>`:l;return this.filters.group?i`<div class="groups">${r.map(b=>i`<section class="fsec group" data-group=${b.key}><header class="sh"><h2>${f(b.label)}</h2></header>${o(b.items)}</section>`)}${c}</div>`:i`<div class="groups"><section class="fsec group" data-group="">${o(r[0]?.items??[])}</section>${c}</div>`}renderBulk(){const e=this.selected.size?this.pickedNow().length:0;if(this.selecting&&!e&&this.view!=="week")return i`<div class="editbar bulk" role="region" aria-label=${M("select")} data-bulk-bar="empty"><span class="t">${h("check")}${n("{n} נבחרו",{n:0})}</span><span class="grow"></span><button type="button" class="btn sm quiet" data-select-done @click=${()=>this.selecting=!1}>${M("selectDone")}</button></div>`;if(!e||this.view==="week")return l;const t=!!this.status?.can.manage&&!!this.status?.writable;return i`<div class="editbar bulk" role="region" aria-label=${n("פעולות על הבחירה")} data-bulk-bar>
      <span class="t">${h("check")}${n("{n} נבחרו",{n:e})}</span>
      <span class="grow"></span>
      ${t?i`<button type="button" class="btn sm" data-bulk-enable ?disabled=${this.busy} @click=${()=>void this.bulk("enable")}>${h("play")}${n("הפעלה")}</button><button type="button" class="btn sm" data-bulk-disable ?disabled=${this.busy} @click=${()=>void this.bulk("disable")}>${h("stop")}${n("השבתה")}</button>`:l}
      <button type="button" class="btn sm quiet" data-bulk-clear @click=${()=>{this.selected=new Set,this.selecting=!1}}>${n("ביטול בחירה")}</button>
    </div>`}renderTrash(){if(this.subError)return this.stateBox("warning",this.subError,"error",i`<button type="button" class="btn sm" data-sched-retry @click=${()=>void this.loadTrash()}>${h("refresh")}${n("נסו שוב")}</button>`);if(this.trash===null)return this.skeleton();if(!this.trash.length)return this.stateBox("trash",n("סל המחזור ריק"),"trash-empty");const e=!!this.status?.can.configure&&!!this.status?.can.manage;return i`<div class="rows" data-sched-trash>${this.trash.map(t=>i`<div class="li glass" data-trash-item=${t.trash_id}>
        <div><div class="t">${f(t.name||n("תזמון ללא שם"))}</div><div class="d">${t.target?R(t):t.entities.map(s=>s.name).join(" · ")}</div><div class="d">${Ct(t.deleted_at)}${t.deleted_by?` · ${t.deleted_by.display_name}`:""} · ${Lt(t.expires_at)}</div></div>
        <div class="lops">${t.sensitive?i`<sw-schedule-markers .sensitive=${!0}></sw-schedule-markers>`:l}
          <button type="button" class="btn sm primary" data-restore=${t.trash_id} ?disabled=${!t.can_restore} title=${t.can_restore?"":n("אין הרשאה לשחזר תזמון זה")} @click=${()=>void this.restore(t.trash_id,t)}>${h("restore")}${n("שחזור")}</button>
          ${e?i`<button type="button" class="rb sm" aria-label=${n("מחיקה לצמיתות")} title=${n("מחיקה לצמיתות")} data-purge=${t.trash_id} @click=${()=>this.purging=t}>${h("trash")}</button>`:l}</div>
      </div>`)}</div>`}renderReview(){if(this.subError)return this.stateBox("warning",this.subError,"error",i`<button type="button" class="btn sm" data-sched-retry @click=${()=>void this.loadReview()}>${h("refresh")}${n("נסו שוב")}</button>`);if(this.review===null)return this.skeleton();if(!this.review.length)return this.stateBox("check",n("אין תזמונים הדורשים בדיקה"),"review-empty");const e=this.reviewSel.size,t=!!this.status?.can.acknowledge;return i`<div class="rows" data-sched-review>${this.review.map(s=>i`<div class="li glass" data-review-item=${s.schedule.id}>
        <div style="display:flex;gap:10px;align-items:flex-start;min-inline-size:0">
          <label class="pick"><input type="checkbox" data-review-select=${s.schedule.id} aria-label=${n("בחירת {name}",{name:s.schedule.display_name})} ?disabled=${!s.schedule.enabled||!s.schedule.can.toggle} .checked=${this.reviewSel.has(s.schedule.id)} @change=${a=>{const r=new Set(this.reviewSel);a.target.checked?r.add(s.schedule.id):r.delete(s.schedule.id),this.reviewSel=r}} /></label>
          <div style="min-inline-size:0"><div class="t"><a class="name" href=${this.href(s.schedule.id)}>${f(s.schedule.display_name)}</a></div><div class="d">${R(s.schedule)}${s.schedule.owner?` · ${s.schedule.owner.display_name}`:""}</div>
          <div class="issues">${s.issues.map(a=>{const r=t&&pt.includes(a);return i`<span class="iss"><span class="chip warn" data-issue=${a}>${ue[a]}</span>${r?i`<button type="button" class="linkbtn" data-ack=${a} ?disabled=${this.busy} @click=${()=>void this.ack(s.schedule.id,a,!1)}>${n("אשר כתקין")}</button>`:l}</span>`})}${(s.acknowledged??[]).map(a=>i`<span class="iss"><span class="chip acked" data-acked=${a.issue} title=${`${ue[a.issue]} · ${a.by?.display_name?n("אושר על ידי {name}",{name:a.by.display_name}):n("אושר")}`}>${h("check")}${n("אושר")}</span>${t?i`<button type="button" class="linkbtn" data-unack=${a.issue} ?disabled=${this.busy} @click=${()=>void this.ack(s.schedule.id,a.issue,!0)}>${n("בטל אישור")}</button>`:l}</span>`)}</div></div>
        </div>
        <div class="lops"><span class=${s.schedule.enabled?"chip ok":"chip"}>${s.schedule.enabled?n("פעיל"):n("מושבת")}</span></div>
      </div>`)}</div>
    ${e?i`<div class="editbar bulk" data-bulk-bar="review"><span class="t">${h("check")}${n("{n} נבחרו",{n:e})}</span><span class="grow"></span><button type="button" class="btn sm" data-review-disable ?disabled=${this.busy} @click=${()=>void this.bulkReview()}>${h("stop")}${n("השבתת הנבחרים")}</button></div>`:l}`}scopedItems(){const e=this.items??[];return this.building?this.buildingMemo.get([e,this.building],()=>Ke(e,this.building)):e}alsoTag(e){const t=Ge(e.buildings,this.building,this.buildingMeta);return t?i` · <span data-also>${t}</span>`:l}renderReady(e){const t=this.scopedItems(),s=this.shownRows(t),a=!!this.status?.can.manage;let r;return(this.items??[]).length?s.length?r=i`${this.view!=="week"?this.renderUpcoming(t):l}${this.renderList(s)}`:r=this.stateBox("search",n("לא נמצאו תזמונים"),"no-match",i`<button type="button" class="btn sm" data-clear-filters @click=${()=>this.clearFilters()}>${n("נקה סינון")}</button>`):r=this.stateBox("calendar",n("אין עדיין תזמונים"),"empty",a&&!e.readOnly?i`<button type="button" class="btn primary" data-new-schedule @click=${()=>this.newSchedule()}>${h("plus")}${n("תזמון חדש")}</button>`:void 0),i`${this.bannerRow(e)}${r}${this.renderBulk()}`}renderBody(e){const t=e.admin&&Xe("#/system/schedules")?i`<button type="button" class="btn sm" data-open-settings @click=${()=>z("/system/schedules")}>${h("settings")}${n("הגדרות התזמונים")}</button>`:void 0;switch(e.kind){case"loading":return this.skeleton();case"error":return this.stateBox("warning",n("לא ניתן לטעון את הרשימה"),"error",i`<button type="button" class="btn sm" data-sched-retry @click=${()=>{this.failed="",this.items=null,this.load()}}>${h("refresh")}${n("נסו שוב")}</button>`);case"no_view":return this.stateBox("lock",n("אין הרשאה לצפות בתזמונים"),"no_permission");case"feature_disabled":return this.stateBox("settings",n("התזמונים כבויים"),"feature_disabled",t);case"missing":return e.admin?this.stateBox("settings",n("רכיב התזמונים אינו מחובר"),"missing_admin",t):this.stateBox("calendar",n("אין תזמונים להצגה"),"missing");default:return this.sub==="trash"?this.renderTrash():this.sub==="review"?this.renderReview():this.renderReady(e)}}render(){const e=this.noView&&!this.status?{...S(null),kind:"no_view"}:S(this.status,!!this.failed&&!this.status),s=e.kind==="ready"&&this.items===null&&!!this.failed?{...e,kind:"error"}:e.kind==="ready"&&this.items===null?{...e,kind:"loading"}:e,a=this.sub,r=a&&a!=="trash"&&a!=="review"?a:"",o=a==="trash"?n("סל מחזור"):a==="review"?n("תזמונים לבדיקה"):n("תזמונים");return i`<sw-page class="page" heading=${o} backHref=${a==="trash"||a==="review"?k:""} data-sched-title data-screen="devices-schedules" data-sched-screen=${s.kind}>
        ${this.header(s)}
        ${this.renderBody(s)}
      </sw-page>
      ${s.kind==="ready"&&this.drawerUsed?i`<schedule-drawer ?open=${!!r} .schedule=${this.detail} .status=${this.status} ?missing=${this.detailMissing} @drawer-close=${()=>this.go("")} @edit=${c=>z(`${k}/${c.detail.id}/edit`)} @changed=${this.onChanged} @deleted=${this.onDeleted} @copied=${this.onCopied}></schedule-drawer>`:l}
      ${s.kind==="ready"&&this.createOpen?i`<schedule-create-dialog .open=${!0} @close=${()=>this.createOpen=!1} @unsure=${()=>void this.refresh()} @created=${c=>{this.createOpen=!1,this.refresh(),this.go(c.detail.id)}}></schedule-create-dialog>`:l}
      ${this.trashLowering?i`<schedule-lowering-dialog .open=${!0} .summary=${{entities:this.trashLowering.entities.filter(c=>c.sensitive).map(c=>c.name),times:[],text:n("השחזור יחזיר תזמון שפותח או מנטרל {names} גם כשאיש אינו נמצא במקום.",{names:this.trashLowering.entities.filter(c=>c.sensitive).map(c=>c.name).join(", ")})}} .needsCode=${!1} @confirm=${c=>void this.confirmTrashLowering(c)} @close=${()=>this.trashLowering=null}></schedule-lowering-dialog>`:l}
      ${this.purging?i`<sw-dialog open heading=${n('למחוק לצמיתות את "{name}"?',{name:this.purging.name||n("תזמון ללא שם")})} data-dialog="purge" @close=${()=>this.purging=null}><div class="dlgform"><p>${n("אי אפשר יהיה לשחזר אותו.")}</p><div class="dlgrow"><button type="button" class="btn" @click=${()=>this.purging=null}>${n("ביטול")}</button><button type="button" class="btn danger" data-purge-confirm @click=${()=>void this.doPurge()}>${n("מחיקה")}</button></div></div></sw-dialog>`:l}
      <schedule-actions .status=${this.status} @changed=${this.onChanged} @deleted=${this.onDeleted} @copied=${this.onCopied} @result=${this.onResult}></schedule-actions>
      ${this.note?i`<div class=${`toast${this.note.tone==="error"?" bad":""}`} popover="manual" role="status" data-sched-note>${h(this.note.tone==="error"?"warning":"check")}${this.note.text}${this.note.action?i`<button type="button" class="btn sm" data-note-action @click=${()=>{const c=this.note?.action;this.note=null,c?.run()}}>${this.note.action.label}</button>`:l}</div>`:l}`}};u.styles=Wt;g([D({attribute:!1})],u.prototype,"kavarnit",2);g([p()],u.prototype,"autoKinds",2);g([p()],u.prototype,"autoCounts",2);g([p()],u.prototype,"status",2);g([p()],u.prototype,"items",2);g([p()],u.prototype,"buildingMeta",2);g([p()],u.prototype,"building",2);g([p()],u.prototype,"failed",2);g([p()],u.prototype,"noView",2);g([p()],u.prototype,"filters",2);g([p()],u.prototype,"view",2);g([p()],u.prototype,"defaultView",2);g([p()],u.prototype,"perPage",2);g([p()],u.prototype,"page",2);g([p()],u.prototype,"fitRows",2);g([p()],u.prototype,"selecting",2);g([p()],u.prototype,"filtersOpen",2);g([p()],u.prototype,"selected",2);g([p()],u.prototype,"sub",2);g([p()],u.prototype,"detail",2);g([p()],u.prototype,"detailMissing",2);g([p()],u.prototype,"drawerUsed",2);g([p()],u.prototype,"trash",2);g([p()],u.prototype,"review",2);g([p()],u.prototype,"subError",2);g([p()],u.prototype,"note",2);g([p()],u.prototype,"createOpen",2);g([p()],u.prototype,"busy",2);g([p()],u.prototype,"reviewSel",2);g([p()],u.prototype,"menuFor",2);g([p()],u.prototype,"compactHeader",2);g([p()],u.prototype,"phone",2);g([p()],u.prototype,"trashLowering",2);g([p()],u.prototype,"purging",2);u=g([te("devices-schedules")],u);export{u as DevicesSchedules};
