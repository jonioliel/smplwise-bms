import{a as M,K as C,fd as e,b as a,A as l,z as w,ff as T,e$ as k,bg as B,n as z,E as h,o as c,q as O}from"./index-DLhdW910.js";import{s as m}from"./seen-BLDY9LdH.js";import{E as F,i as b,l as R,p as W,a as q,b as E,c as x,u as L,d as S}from"./electricity-readings-nvCcLfOD.js";import{b as $,c as f,a as u,f as _}from"./format-DqcCWK5f.js";import{a as y,k as j,r as I}from"./reading-use-CVJdpwLZ.js";import{e as P}from"./styles-DT_xnQxF.js";import"./sw-logo-art-PLtEZJxU.js";import"./fixtures-D0j0Y8YX.js";var A=Object.defineProperty,K=Object.getOwnPropertyDescriptor,n=(t,i,r,o)=>{for(var s=o>1?void 0:o?K(i,r):i,v=t.length-1,g;v>=0;v--)(g=t[v])&&(s=(o?g(i,r,s):g(s))||s);return o&&s&&A(i,r,s),s};const U=[{id:"kWh",label:e("קוט״ש")},{id:"Wh",label:e("וואט־שעה")},{id:"MWh",label:e("מגוואט־שעה")}],D=z`
  .rd {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  h3 {
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
  }
  h4 {
    margin: 4px 0 0;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text-2);
  }
  .li {
    flex-wrap: wrap;
  }
  .li.dis .t1 .num {
    text-decoration: line-through;
  }
  .acts {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cal {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .sug {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  ${B}
`;let p=class extends M{constructor(){super(...arguments),this.bubbleSkin=new C(this),this.log=null,this.canManage=!1,this.error=""}open(t){this.dispatchEvent(new CustomEvent("open-dialog",{detail:t}))}calLine(t){const i=t.calibration;return i.identity?a`<div class="cal" data-calibration="none">${e("ללא כיול: הקריאות כפי שהמונה מדווח")}</div>`:a`<div class="cal" data-calibration=${i.calibration_id??""}>${e("כיול מ-")}<span class="num">${$(i.effective_date)}</span> · ${e("מקדם")} <span class="num">${i.factor}</span>
      · ${e("הפרש")} <span class="num ltr">${f(i.offset_kwh)}</span> ${e("קוט״ש")}</div>`}reading(t){const i=t.deviation_kwh==null?e("אין ערך מערכת לזמן הזה"):a`${e("מהמערכת")} <span class="num ltr">${f(t.deviation_kwh)}</span>`;return a`<div class="li ${t.voided_at?"dis":""}" data-reading=${t.id??""}>
      <div class="grow">
        <div class="t1"><span class="num">${u(t.value_kwh)}</span> ${e("קוט״ש")} · <span class="num">${_(t.read_at)}</span></div>
        <div class="t2 wrap">${i}${t.created_by_name?` · ${t.created_by_name}`:""}${t.note?` · ${t.note}`:""}${t.voided_at?a` · <b>${e("בוטלה")}</b>${t.voided_by_name?` (${t.voided_by_name})`:""}`:""}</div>
      </div>
      <span class="chip nodot ${t.effect==="allocation"?"c-acc":"c-mut"}" data-effect=${t.effect_reason} title=${t.message}>${F[t.effect_reason]}</span>
      ${this.canManage&&t.can_undo&&t.id?a`<sw-button size="sm" variant="ghost" data-reading-undo=${t.id} @click=${()=>this.open({kind:"undo-reading",id:t.id})}>${e("ביטול")}</sw-button>`:l}
    </div>`}calibration(t){return a`<div class="li ${t.voided_at?"dis":""}" data-cal=${t.id??""}>
      <div class="grow">
        <div class="t1">${e("מ-")}<span class="num">${$(t.effective_date)}</span> · ${e("מקדם")} <span class="num">${t.factor}</span> · ${e("הפרש")} <span class="num ltr">${f(t.offset_kwh)}</span></div>
        <div class="t2 wrap">${t.created_by_name??""}${t.note?` · ${t.note}`:""}${t.voided_at?a` · <b>${e("בוטל")}</b>`:""}</div>
      </div>
      ${t.in_force?a`<span class="chip nodot c-acc">${e("בתוקף")}</span>`:l}
      ${this.canManage&&t.can_undo&&t.id?a`<sw-button size="sm" variant="ghost" data-cal-undo=${t.id} @click=${()=>this.open({kind:"undo-calibration",id:t.id})}>${e("ביטול")}</sw-button>`:l}
    </div>`}render(){const t=this.log;return a`<div class="rd" data-readings>
      <div class="row"><h3>${e("קריאות ידניות וכיול")}</h3><span class="sp"></span>
        ${this.canManage&&t?a`<div class="acts"><sw-button size="sm" data-reading-add @click=${()=>this.open({kind:"reading"})}>${e("קריאה ידנית")}</sw-button>
              <sw-button size="sm" data-calibrate @click=${()=>this.open({kind:"calibrate"})}>${e("כיול")}</sw-button></div>`:l}</div>
      ${this.error?a`<div class="alert err" role="alert" data-readings-error>${this.error}</div>`:l}
      ${t?a`${this.calLine(t)}
            ${this.canManage&&t.suggestion?a`<div class="alert info sug" data-suggestion><div>${e("לפי שתי קריאות ההשוואה: מקדם")} <span class="num">${t.suggestion.factor}</span></div><span class="sp"></span>
                  <sw-button size="sm" data-suggestion-apply @click=${()=>this.open({kind:"calibrate",factor:t.suggestion.factor,anchor:t.suggestion.anchor_reading_id})}>${e("כיול לפי ההצעה")}</sw-button></div>`:l}
            ${t.items.length?a`<div class="list" data-reading-list>${t.items.map(i=>this.reading(i))}</div>`:a`<div class="mut" data-reading-empty>${e("אין קריאות ידניות")}</div>`}
            ${t.calibrations.length?a`<h4>${e("כיולים")}</h4><div class="list" data-cal-list>${t.calibrations.map(i=>this.calibration(i))}</div>`:l}`:this.error?l:a`<div class="skl" style="inline-size:60%"></div>`}
    </div>`}};p.styles=[P,D];n([h({attribute:!1})],p.prototype,"log",2);n([h({type:Boolean})],p.prototype,"canManage",2);n([h()],p.prototype,"error",2);p=n([O("elec-meter-readings")],p);let d=class extends M{constructor(){super(...arguments),this.bubbleSkin=new C(this),this.meterId="",this.ratio=1,this.log=null,this.kind="",this.targetId="",this.presetFactor="",this.presetAnchor="",this.presetWhen="",this.when="",this.value="",this.unit="kWh",this.note="",this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.date="",this.mode="anchor",this.anchor="",this.factor="1",this.offset="0",this.reason="",this.timer=0,this.seq=0,this.previewOf="",this.typedKey=t=>`${t.read_at} ${t.value} ${t.unit}`}willUpdate(t){t.has("kind")&&this.kind&&this.reset()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}reset(){if(this.preview=null,this.previewOf="",this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.reason="",this.note="",this.kind==="reading"&&(this.when=b(this.presetWhen?new Date(this.presetWhen):new Date),this.value="",this.unit="kWh"),this.kind==="calibrate"){const t=b(new Date).slice(0,10),i=this.log?.first_calibration_date??"";this.date=i&&i>t?i:t,this.factor=this.presetFactor||"1";const r=this.anchors();this.anchor=this.presetAnchor||r[0]?.id||"",this.mode=r.length?"anchor":"offset",this.offset="0",this.schedule()}}anchors(){return(this.log?.items??[]).filter(t=>!t.voided_at&&t.id&&(t.system_kwh!=null||t.effect==="allocation"))}close(){window.clearTimeout(this.timer),this.dispatchEvent(new CustomEvent("close"))}saved(t){this.dispatchEvent(new CustomEvent("saved",{detail:t}))}readingBody(t){const i={},r=R(this.when);r?Date.parse(r)>Date.now()+3e5&&(i.when=e("זמן הקריאה בעתיד")):i.when=e("צריך לבחור תאריך ושעה");const o=W(this.value);return o==null&&(i.value=e("צריך להזין מספר תקין")),t||(this.fieldErrors=i),Object.keys(i).length||!r||o==null?null:{read_at:r,value:o,unit:this.unit,...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}calibrationBody(t){const i={};/^\d{4}-\d{2}-\d{2}$/.test(this.date)||(i.date=e("צריך לבחור תאריך"));const r=q(this.factor);r==null&&(i.factor=e("מקדם בין 0.5 ל-2"));let o="0";if(this.mode==="offset"){const s=this.offset.trim().replace(",",".");o=/^[-−]?\d+(\.\d+)?$/.test(s)?s.replace("−","-"):null,o==null&&(i.offset=e("צריך להזין מספר תקין"))}else this.anchor||(i.anchor=e("צריך לבחור קריאה"));return t||(this.fieldErrors=i),Object.keys(i).length||r==null?null:{effective_date:this.date,factor:r,...this.mode==="anchor"?{anchor_reading_id:this.anchor}:{offset_kwh:o??"0"},...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.runPreview(),350)}async runPreview(){const t=++this.seq;try{if(this.kind==="reading"){const i=this.readingBody(!0);if(!i)return this.preview=null,void(this.previewError="");const r=await E(this.meterId,i);t===this.seq&&(this.preview=r.reading,this.previewError="",this.previewOf=this.typedKey(i))}else if(this.kind==="calibrate"){const i=this.calibrationBody(!0);if(!i)return this.preview=null,void(this.previewError="");const r=await x(this.meterId,i);t===this.seq&&(this.preview=r.calibration,this.previewError="")}}catch(i){t===this.seq&&(this.preview=null,this.previewError=w(i))}}async lookFirst(){const t=this.readingBody(!0);return!t||this.previewOf===this.typedKey(t)?!1:(window.clearTimeout(this.timer),this.preview=null,await this.runPreview(),y(this.preview?.use))}async save(){if(this.busy)return;const t=this.kind==="reading"?this.readingBody(!1):this.calibrationBody(!1);if(!t)return;let i=!1;this.busy=!0,this.error="";try{if(this.kind==="reading"&&await this.lookFirst())return void(i=!0);const r=this.kind==="reading"?await E(this.meterId,t):await x(this.meterId,t);r.log&&this.saved(r.log),this.close()}catch(r){this.error=w(r);const o=T(r);o.length&&(this.fieldErrors=Object.fromEntries(o.map(s=>[s==="read_at"?"when":s==="effective_date"?"date":s==="offset_kwh"?"offset":s==="anchor_reading_id"?"anchor":s," "])))}finally{this.busy=!1,i&&j(this,"[data-reading-save]")}}async undo(){if(!this.busy){this.busy=!0,this.error="";try{const t=this.kind==="undo-reading"?await L(this.meterId,this.targetId,this.reason.trim()||void 0):await S(this.meterId,this.targetId,this.reason.trim()||void 0);this.saved(t),this.close()}catch(t){this.error=w(t)}finally{this.busy=!1}}}fieldMsg(t){const i=this.fieldErrors[t];return i&&i.trim()?a`<div class="msg" role="alert" data-field-error=${t}>${i}</div>`:l}readingPreview(){const t=this.preview;return this.previewError?a`<div class="alert warn" role="status" data-reading-preview="error">${this.previewError}</div>`:t?a`<div class="pv" data-reading-preview=${t.effect_reason}>
      <dl class="kv">
        ${t.ratio==null?l:a`<dt>${e("אחרי יחס שנאי {ratio}",{ratio:t.ratio})}</dt><dd data-reading-primary><span class="num">${u(t.value_kwh)}</span> ${e("קוט״ש")}</dd>`}
        <dt>${e("המערכת באותו זמן")}</dt><dd>${t.system_kwh==null?e("אין ערך"):a`<span class="num">${u(t.system_kwh)}</span> ${e("קוט״ש")}`}</dd>
        ${t.deviation_kwh==null?l:a`<dt>${e("הפרש")}</dt><dd><span class="num ltr">${f(t.deviation_kwh)}</span> ${e("קוט״ש")}</dd>`}
      </dl>
      <div data-preview-message>${t.message}</div>
    </div>
    ${y(t.use)?a`<div class="alert warn" role="status"><span class="x" aria-hidden="true">!</span>${I(t.use)}</div>`:I(t.use)}`:l}renderReading(){const t=(i,r)=>{this[i]=r,i!=="note"&&(this.fieldErrors={...this.fieldErrors,[i]:""},this.schedule())};return a`<sw-dialog open heading=${e("קריאה ידנית")} data-reading-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="fld"><label for="rw">${e("תאריך ושעה")}</label>
          <div class="inp ${this.fieldErrors.when?"err":""}"><input id="rw" type="datetime-local" lang=${k()} data-reading-when max=${b(new Date)} .value=${this.when} @input=${i=>t("when",i.target.value)} /></div>
          ${this.fieldMsg("when")}</div>
        <div class="fld"><label for="rv">${e("קריאת המונה")}</label>
          <div class="inp ${this.fieldErrors.value?"err":""}"><input id="rv" data-reading-value inputmode="decimal" autocomplete="off" dir="ltr" .value=${this.value} @input=${i=>t("value",i.target.value)} />
            <select data-reading-unit aria-label=${e("יחידה")} @change=${i=>{this.unit=i.target.value,this.schedule()}}>
              ${U.map(i=>a`<option value=${i.id} ?selected=${i.id===this.unit}>${i.label}</option>`)}</select></div>
          ${this.ratio===1?l:a`<div class="hint" data-reading-face>${e("כמו שכתוב על המונה")}</div>`}
          ${this.fieldMsg("value")}</div>
        <div class="fld wide"><label for="rn">${e("הערה (לא חובה)")}</label><div class="inp"><input id="rn" data-reading-note maxlength="500" .value=${this.note} @input=${i=>t("note",i.target.value)} /></div></div>
        <div class="wide">${this.readingPreview()}</div>
        ${this.error?a`<div class="alert err wide" role="alert" data-dialog-error ${m(this.error)}>${this.error}</div>`:l}
      </div>
      <sw-button slot="footer" variant="primary" data-reading-save ?disabled=${this.busy} @click=${()=>void this.save()}>${y(this.preview?.use)?e("הקריאה נכונה, לשמור"):e("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${e("ביטול")}</sw-button>
    </sw-dialog>`}renderCalibrate(){const t=this.anchors(),i=this.preview,r=this.log?.first_calibration_date??"",o=(s,v)=>{this[s]=v,this.fieldErrors={...this.fieldErrors,[s]:""},this.schedule()};return a`<sw-dialog open heading=${e("כיול מונה")} data-calibrate-dialog @close=${s=>{s.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="hint wide">${e("מהתאריך: קריאה פיזית = מקדם × מונה המערכת + הפרש. חשבונות שהופקו לא משתנים.")}</div>
        <div class="fld"><label for="cd">${e("בתוקף מ-")}</label>
          <div class="inp ${this.fieldErrors.date?"err":""}"><input id="cd" type="date" lang=${k()} data-cal-date min=${r} .value=${this.date} @input=${s=>o("date",s.target.value)} /></div>
          ${this.fieldMsg("date")}</div>
        <div class="fld"><label for="cf">${e("מקדם")}</label>
          <div class="inp ${this.fieldErrors.factor?"err":""}"><input id="cf" data-cal-factor inputmode="decimal" dir="ltr" .value=${this.factor} @input=${s=>o("factor",s.target.value)} /></div>
          ${this.fieldMsg("factor")}</div>
        <div class="fld wide"><span class="lbl">${e("הפרש")}</span>
          <sw-segmented label=${e("הפרש")} value=${this.mode} @change=${s=>{this.mode=s.detail.value,this.schedule()}}
            .options=${[{value:"anchor",label:e("לפי קריאה ידנית"),disabled:!t.length,attrs:{"data-cal-mode":"anchor"}},{value:"offset",label:e("הזנה ידנית"),attrs:{"data-cal-mode":"offset"}}]}></sw-segmented></div>
        ${this.mode==="anchor"?a`<div class="fld wide"><label for="ca">${e("קריאה")}</label>
              <div class="inp ${this.fieldErrors.anchor?"err":""}"><select id="ca" data-cal-anchor @change=${s=>o("anchor",s.target.value)}>
                ${t.map(s=>a`<option value=${s.id} ?selected=${s.id===this.anchor}>${_(s.read_at)} · ${u(s.value_kwh)} ${e("קוט״ש")}</option>`)}</select></div>
              ${this.fieldMsg("anchor")}</div>`:a`<div class="fld wide"><label for="co">${e("הפרש (קוט״ש)")}</label>
              <div class="inp ${this.fieldErrors.offset?"err":""}"><input id="co" data-cal-offset inputmode="decimal" dir="ltr" .value=${this.offset} @input=${s=>o("offset",s.target.value)} /></div>
              ${this.fieldMsg("offset")}</div>`}
        <div class="fld wide"><label for="cn">${e("הערה (לא חובה)")}</label><div class="inp"><input id="cn" data-cal-note maxlength="500" .value=${this.note} @input=${s=>this.note=s.target.value} /></div></div>
        ${this.previewError?a`<div class="alert warn wide" role="status" data-cal-preview="error">${this.previewError}</div>`:i?a`<div class="pv wide" data-cal-preview><div>${e("מ-")}<span class="num">${$(i.effective_date)}</span>: ${e("מקדם")} <span class="num">${i.factor}</span>, ${e("הפרש")} <span class="num ltr">${f(i.offset_kwh)}</span> ${e("קוט״ש")}</div></div>`:l}
        ${this.error?a`<div class="alert err wide" role="alert" data-dialog-error ${m(this.error)}>${this.error}</div>`:l}
      </div>
      <sw-button slot="footer" variant="primary" data-cal-save ?disabled=${this.busy} @click=${()=>void this.save()}>${e("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${e("ביטול")}</sw-button>
    </sw-dialog>`}renderUndo(){const t=this.kind==="undo-reading",i=t?this.log?.items.find(s=>s.id===this.targetId):void 0,r=t?void 0:this.log?.calibrations.find(s=>s.id===this.targetId),o=i?a`${e("הקריאה")} <span class="num">${u(i.value_kwh)}</span> ${e("קוט״ש מ-")}<span class="num">${_(i.read_at)}</span>`:r?a`${e("הכיול מ-")}<span class="num">${$(r.effective_date)}</span>`:"";return a`<sw-dialog open heading=${t?e("ביטול קריאה ידנית"):e("ביטול כיול")} data-undo-dialog @close=${s=>{s.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="wide">${o} ${e("תבוטל ותישאר ברשימה כמבוטלת.")}</div>
        <div class="fld wide"><label for="ur">${e("סיבה (לא חובה)")}</label><div class="inp"><input id="ur" data-undo-reason maxlength="300" .value=${this.reason} @input=${s=>this.reason=s.target.value} /></div></div>
        ${this.error?a`<div class="alert err wide" role="alert" data-dialog-error ${m(this.error)}>${this.error}</div>`:l}
      </div>
      <sw-button slot="footer" variant="danger" data-undo-confirm ?disabled=${this.busy} @click=${()=>void this.undo()}>${t?e("ביטול הקריאה"):e("ביטול הכיול")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${e("חזרה")}</sw-button>
    </sw-dialog>`}render(){return this.kind==="reading"?this.renderReading():this.kind==="calibrate"?this.renderCalibrate():this.kind==="undo-reading"||this.kind==="undo-calibration"?this.renderUndo():l}};d.styles=[P,D,z`
      :host {
        display: contents;
      }
      .pv {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
        font-size: var(--sw-fs-sm);
      }
      dl.kv {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 4px 14px;
        margin: 0;
      }
      dl.kv dt {
        color: var(--sw-text-3);
      }
      dl.kv dd {
        margin: 0;
      }
      .form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .form .wide {
        grid-column: 1 / -1;
      }
      .hint {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      @media (max-width: 520px) {
        .form {
          grid-template-columns: 1fr;
        }
      }
    `];n([h()],d.prototype,"meterId",2);n([h({type:Number})],d.prototype,"ratio",2);n([h({attribute:!1})],d.prototype,"log",2);n([h()],d.prototype,"kind",2);n([h()],d.prototype,"targetId",2);n([h()],d.prototype,"presetFactor",2);n([h()],d.prototype,"presetAnchor",2);n([h()],d.prototype,"presetWhen",2);n([c()],d.prototype,"when",2);n([c()],d.prototype,"value",2);n([c()],d.prototype,"unit",2);n([c()],d.prototype,"note",2);n([c()],d.prototype,"preview",2);n([c()],d.prototype,"previewError",2);n([c()],d.prototype,"error",2);n([c()],d.prototype,"fieldErrors",2);n([c()],d.prototype,"busy",2);n([c()],d.prototype,"date",2);n([c()],d.prototype,"mode",2);n([c()],d.prototype,"anchor",2);n([c()],d.prototype,"factor",2);n([c()],d.prototype,"offset",2);n([c()],d.prototype,"reason",2);d=n([O("elec-reading-dialogs")],d);export{p as ElecMeterReadings,d as ElecReadingDialogs};
