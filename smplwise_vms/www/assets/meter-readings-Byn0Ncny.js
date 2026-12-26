import{lj as o,O as J,J as M,bl as H,c as X,a as F,K as L,f4 as i,b as n,A as c,z as R,kt as K,eS as z,bg as Y,n as U,E as p,o as f,q as B}from"./index-DiMLStDS.js";import{s as C}from"./seen-DiuoPfOs.js";import{FIXTURE_NOW as G}from"./fixtures-D0j0Y8YX.js";import{f as D,e as I,g as x,b as W}from"./format-Eb6WLxLB.js";import{e as Z}from"./styles-CrvS1flK.js";const k=e=>`energy/meters/${encodeURIComponent(e)}`,Q={log:e=>H(`${k(e)}/manual-readings`),async addReading(e,t){const a=await M(`${k(e)}/manual-readings`,t);return{reading:a.reading,log:a.log??null}},undoReading:(e,t,a)=>M(`${k(e)}/manual-readings/${encodeURIComponent(t)}/undo`,a?{reason:a}:{}),async addCalibration(e,t){const a=await M(`${k(e)}/calibrations`,t);return{calibration:a.calibration,log:a.log??null}},undoCalibration:(e,t,a)=>M(`${k(e)}/calibrations/${encodeURIComponent(t)}/undo`,a?{reason:a}:{})},V={kWh:1e3,Wh:1,MWh:1e6},T={open_gap:o("הקריאה השלימה את הפער מאז הדיווח האחרון. הצריכה עד הקריאה חולקה לפי זמן."),closed_gap:o("הקריאה חילקה מחדש את הצריכה בפער הדיווח. הסכום הכולל לא השתנה."),head_gap:o("הקריאה נקבעה כקריאת פתיחה לפני הקריאה הראשונה של המונה. הצריכה עד הקריאה הראשונה חולקה לפי זמן."),reported:o("המונה דיווח בזמן הזה. הקריאה נשמרה להשוואה בלבד."),outside_counter:o("הקריאה שונה מערך המונה במערכת. היא נשמרה להשוואה; לתיקון קבוע אפשר להגדיר כיול."),no_counter_data:o("אין במערכת קריאות סביב הזמן הזה. הקריאה נשמרה להשוואה בלבד."),counter_events:o("בזמן הזה היה איפוס או קפיצה במונה. הקריאה נשמרה להשוואה בלבד."),implausible:o("הקריאה גבוהה מהסביר להספק המרבי של המונה. היא נשמרה להשוואה בלבד."),billed:o("התקופה הזו כבר חויבה. הקריאה נשמרה להשוואה בלבד."),replacement_final:o("הקריאה הסופית של המונה שהוחלף. הצריכה מהדיווח האחרון עד ההחלפה נוספה לפי זמן."),replacement_kept:o("הקריאה הסופית של המונה שהוחלף נשמרה להשוואה בלבד. לא נוספה צריכה."),replacement_above_limit:o("הקריאה הסופית של המונה שהוחלף הייתה מעל מה שהמונה יכול למדוד. ההפרש לא נספר."),already_measured:o("הצריכה של הזמן הזה כבר נמדדה ונשמרה במערכת (הקריאות הגולמיות שלו כבר לא נשמרות). הקריאה נשמרת להשוואה בלבד ולא מוסיפה צריכה.")},ge=(e,t="")=>e in T?T[e]:t;function ee(e,t=0){const r={meter_id:e,items:[],calibrations:[],calibration:{factor:"1.0",offset_kwh:0,calibration_id:null,effective_date:null,identity:!0},suggestion:null,billed_until:"2026-09-30T21:00:00Z",first_calibration_date:"2026-10-01",undo_window_hours:24},s=(h,u,v,_,g,y,q={})=>({id:h,read_at:u,value_kwh:v,value_wh:Math.round(v*1e3),typed_value:String(v),typed_unit:"kWh",system_kwh:_,system_exact:_!=null,deviation_kwh:_==null?null:Math.round((v-_)*1e3)/1e3,effect:g,effect_reason:y,message:T[y],note:null,created_at:u,created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null,...q});return e==="m1"&&(r.items=[s("r2","2026-10-01T06:10:00Z",247215.6,245830.1,"record","reported"),s("r1","2026-09-01T06:05:00Z",230981,229712.4,"record","reported",{note:"קריאה בלוח הראשי"})],r.calibrations=[{id:"c1",effective_date:"2026-10-02",effective_from:"2026-10-01T21:00:00Z",factor:"1.0",offset_kwh:1385.5,anchor_reading_id:"r2",note:null,in_force:!0,created_at:"2026-10-01T06:20:00Z",created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null}],r.calibration={factor:"1.0",offset_kwh:1385.5,calibration_id:"c1",effective_date:"2026-10-02",identity:!1},r.suggestion={factor:"1.0073",from_reading_id:"r1",to_reading_id:"r2",anchor_reading_id:"r2"}),e==="m8"&&(r.items=[s("r3","2026-10-04T17:30:00Z",t||18131.4,null,"allocation","open_gap",{created_at:G,can_undo:!0,undo_until:"2026-10-05T18:49:00Z"})]),r}const O=new Map,$=e=>new Promise(t=>setTimeout(()=>t(e),60)),w=e=>JSON.parse(JSON.stringify(e));function m(e,t,a,r={}){throw new X(e,{code:t,user_message:a,retryable:!1,correlation_id:"demo",details:r})}const E=e=>(O.has(e)||O.set(e,ee(e)),O.get(e)),te={log:e=>$(w(E(e))),addReading(e,t){const a=E(e),r=Number(t.value)*V[t.unit]/1e3;if(!Number.isFinite(r)||r<0)return m(422,"validation",o("הערך אינו מספר."),{fields:["value"]});if(Date.parse(t.read_at)>Date.now()+3e5)return m(422,"validation",o("זמן הקריאה בעתיד."),{fields:["read_at"]});const h=a.items.filter(g=>!g.voided_at).filter(g=>g.read_at<t.read_at).sort((g,y)=>g.read_at<y.read_at?1:-1)[0];if(h&&r<h.value_kwh)return m(422,"reading_not_monotonic",o("הקריאה נמוכה מקריאה ידנית קודמת של אותו מונה."),{fields:["value"]});const u=e==="m8"?null:1e3,v=u===null?"open_gap":"reported",_={id:t.dry_run?null:`r${Date.now()}`,read_at:t.read_at,value_kwh:r,value_wh:Math.round(r*1e3),typed_value:t.value,typed_unit:t.unit,system_kwh:u,system_exact:u!=null,deviation_kwh:u==null?null:Math.round((r-u)*1e3)/1e3,effect:u===null?"allocation":"record",effect_reason:v,message:T[v],note:t.note??null,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return t.dry_run?$({reading:_,log:null}):(a.items=[_,...a.items].sort((g,y)=>g.read_at<y.read_at?1:-1),$({reading:w(_),log:w(a)}))},undoReading(e,t,a){const r=E(e),s=r.items.find(h=>h.id===t);return s?s.can_undo?(Object.assign(s,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:a??null,can_undo:!1}),$(w(r))):m(409,"undo_window_passed",o("עבר הזמן שבו אפשר לבטל את הקריאה (24 שעות).")):m(404,"not_found",o("הקריאה לא נמצאה."))},addCalibration(e,t){const a=E(e),r=Number(t.factor);if(!Number.isFinite(r)||r<.5||r>2)return m(422,"validation",o("המקדם חייב להיות בין 0.5 ל-2."),{fields:["factor"]});if(a.first_calibration_date&&t.effective_date<a.first_calibration_date)return m(409,"calibration_billed",o("התקופה הזו כבר חויבה. אפשר לכייל רק מ-{date} והלאה.",{date:a.first_calibration_date.split("-").reverse().join(".")}));const s=a.items.find(v=>v.id===t.anchor_reading_id),h=s&&s.system_kwh!=null?Math.round((s.value_kwh-r*s.system_kwh)*1e3)/1e3:Number(t.offset_kwh??0),u={id:t.dry_run?null:`c${Date.now()}`,effective_date:t.effective_date,effective_from:`${t.effective_date}T00:00:00Z`,factor:String(r),offset_kwh:h,anchor_reading_id:t.anchor_reading_id??null,note:t.note??null,in_force:!1,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return t.dry_run?$({calibration:u,log:null}):(a.calibrations=[u,...a.calibrations],$({calibration:w(u),log:w(a)}))},undoCalibration(e,t,a){const r=E(e),s=r.calibrations.find(h=>h.id===t);return s?(Object.assign(s,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:a??null,can_undo:!1,in_force:!1}),$(w(r))):m(404,"not_found",o("הכיול לא נמצא."))}},S=()=>J()?Q:te,_e=e=>S().log(e),P=(e,t)=>S().addReading(e,t),ie=(e,t,a)=>S().undoReading(e,t,a),j=(e,t)=>S().addCalibration(e,t),ae=(e,t,a)=>S().undoCalibration(e,t,a);function se(e){const t=e.trim().replace(/[\s ]/g,"");let a=t;return/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)?a=t.replace(/,/g,""):/^\d+,\d+$/.test(t)&&!/^\d{4,},\d{3}$/.test(t)&&(a=t.replace(",",".")),/^\d+(\.\d+)?$/.test(a)?a:null}function re(e){const t=e.trim().replace(",",".");if(!/^\d+(\.\d{1,6})?$/.test(t))return null;const a=Number(t);return a>=.5&&a<=2?t:null}function ne(e){if(!e)return null;const t=new Date(e);return Number.isNaN(t.getTime())?null:t.toISOString()}function N(e){const t=a=>String(a).padStart(2,"0");return`${e.getFullYear()}-${t(e.getMonth()+1)}-${t(e.getDate())}T${t(e.getHours())}:${t(e.getMinutes())}`}const oe={open_gap:o("השלימה פער"),closed_gap:o("חילקה פער"),head_gap:o("קריאת פתיחה"),reported:o("להשוואה"),outside_counter:o("להשוואה"),no_counter_data:o("להשוואה"),counter_events:o("להשוואה"),implausible:o("להשוואה"),billed:o("להשוואה"),replacement_final:o("קריאה סופית"),replacement_kept:o("קריאה סופית"),replacement_above_limit:o("קריאה סופית"),already_measured:o("להשוואה")};var de=Object.defineProperty,le=Object.getOwnPropertyDescriptor,d=(e,t,a,r)=>{for(var s=r>1?void 0:r?le(t,a):t,h=e.length-1,u;h>=0;h--)(u=e[h])&&(s=(r?u(t,a,s):u(s))||s);return r&&s&&de(t,a,s),s};const ce=[{id:"kWh",label:i("קוט״ש")},{id:"Wh",label:i("וואט־שעה")},{id:"MWh",label:i("מגוואט־שעה")}],A=U`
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
  ${Y}
`;let b=class extends F{constructor(){super(...arguments),this.bubbleSkin=new L(this),this.log=null,this.canManage=!1,this.error=""}open(e){this.dispatchEvent(new CustomEvent("open-dialog",{detail:e}))}calLine(e){const t=e.calibration;return t.identity?n`<div class="cal" data-calibration="none">${i("ללא כיול: הקריאות כפי שהמונה מדווח")}</div>`:n`<div class="cal" data-calibration=${t.calibration_id??""}>${i("כיול מ-")}<span class="num">${D(t.effective_date)}</span> · ${i("מקדם")} <span class="num">${t.factor}</span>
      · ${i("הפרש")} <span class="num ltr">${I(t.offset_kwh)}</span> ${i("קוט״ש")}</div>`}reading(e){const t=e.deviation_kwh==null?i("אין ערך מערכת לזמן הזה"):n`${i("מהמערכת")} <span class="num ltr">${I(e.deviation_kwh)}</span>`;return n`<div class="li ${e.voided_at?"dis":""}" data-reading=${e.id??""}>
      <div class="grow">
        <div class="t1"><span class="num">${x(e.value_kwh)}</span> ${i("קוט״ש")} · <span class="num">${W(e.read_at)}</span></div>
        <div class="t2 wrap">${t}${e.created_by_name?` · ${e.created_by_name}`:""}${e.note?` · ${e.note}`:""}${e.voided_at?n` · <b>${i("בוטלה")}</b>${e.voided_by_name?` (${e.voided_by_name})`:""}`:""}</div>
      </div>
      <span class="chip nodot ${e.effect==="allocation"?"c-acc":"c-mut"}" data-effect=${e.effect_reason} title=${e.message}>${oe[e.effect_reason]}</span>
      ${this.canManage&&e.can_undo&&e.id?n`<sw-button size="sm" variant="ghost" data-reading-undo=${e.id} @click=${()=>this.open({kind:"undo-reading",id:e.id})}>${i("ביטול")}</sw-button>`:c}
    </div>`}calibration(e){return n`<div class="li ${e.voided_at?"dis":""}" data-cal=${e.id??""}>
      <div class="grow">
        <div class="t1">${i("מ-")}<span class="num">${D(e.effective_date)}</span> · ${i("מקדם")} <span class="num">${e.factor}</span> · ${i("הפרש")} <span class="num ltr">${I(e.offset_kwh)}</span></div>
        <div class="t2 wrap">${e.created_by_name??""}${e.note?` · ${e.note}`:""}${e.voided_at?n` · <b>${i("בוטל")}</b>`:""}</div>
      </div>
      ${e.in_force?n`<span class="chip nodot c-acc">${i("בתוקף")}</span>`:c}
      ${this.canManage&&e.can_undo&&e.id?n`<sw-button size="sm" variant="ghost" data-cal-undo=${e.id} @click=${()=>this.open({kind:"undo-calibration",id:e.id})}>${i("ביטול")}</sw-button>`:c}
    </div>`}render(){const e=this.log;return n`<div class="rd" data-readings>
      <div class="row"><h3>${i("קריאות ידניות וכיול")}</h3><span class="sp"></span>
        ${this.canManage&&e?n`<div class="acts"><sw-button size="sm" data-reading-add @click=${()=>this.open({kind:"reading"})}>${i("קריאה ידנית")}</sw-button>
              <sw-button size="sm" data-calibrate @click=${()=>this.open({kind:"calibrate"})}>${i("כיול")}</sw-button></div>`:c}</div>
      ${this.error?n`<div class="alert err" role="alert" data-readings-error>${this.error}</div>`:c}
      ${e?n`${this.calLine(e)}
            ${this.canManage&&e.suggestion?n`<div class="alert info sug" data-suggestion><div>${i("לפי שתי קריאות ההשוואה: מקדם")} <span class="num">${e.suggestion.factor}</span></div><span class="sp"></span>
                  <sw-button size="sm" data-suggestion-apply @click=${()=>this.open({kind:"calibrate",factor:e.suggestion.factor,anchor:e.suggestion.anchor_reading_id})}>${i("כיול לפי ההצעה")}</sw-button></div>`:c}
            ${e.items.length?n`<div class="list" data-reading-list>${e.items.map(t=>this.reading(t))}</div>`:n`<div class="mut" data-reading-empty>${i("אין קריאות ידניות")}</div>`}
            ${e.calibrations.length?n`<h4>${i("כיולים")}</h4><div class="list" data-cal-list>${e.calibrations.map(t=>this.calibration(t))}</div>`:c}`:this.error?c:n`<div class="skl" style="inline-size:60%"></div>`}
    </div>`}};b.styles=[Z,A];d([p({attribute:!1})],b.prototype,"log",2);d([p({type:Boolean})],b.prototype,"canManage",2);d([p()],b.prototype,"error",2);b=d([B("elec-meter-readings")],b);let l=class extends F{constructor(){super(...arguments),this.bubbleSkin=new L(this),this.meterId="",this.ratio=1,this.log=null,this.kind="",this.targetId="",this.presetFactor="",this.presetAnchor="",this.presetWhen="",this.when="",this.value="",this.unit="kWh",this.note="",this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.date="",this.mode="anchor",this.anchor="",this.factor="1",this.offset="0",this.reason="",this.timer=0,this.seq=0}willUpdate(e){e.has("kind")&&this.kind&&this.reset()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}reset(){if(this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.reason="",this.note="",this.kind==="reading"&&(this.when=N(this.presetWhen?new Date(this.presetWhen):new Date),this.value="",this.unit="kWh"),this.kind==="calibrate"){const e=N(new Date).slice(0,10),t=this.log?.first_calibration_date??"";this.date=t&&t>e?t:e,this.factor=this.presetFactor||"1";const a=this.anchors();this.anchor=this.presetAnchor||a[0]?.id||"",this.mode=a.length?"anchor":"offset",this.offset="0",this.schedule()}}anchors(){return(this.log?.items??[]).filter(e=>!e.voided_at&&e.id&&(e.system_kwh!=null||e.effect==="allocation"))}close(){window.clearTimeout(this.timer),this.dispatchEvent(new CustomEvent("close"))}saved(e){this.dispatchEvent(new CustomEvent("saved",{detail:e}))}readingBody(e){const t={},a=ne(this.when);a?Date.parse(a)>Date.now()+3e5&&(t.when=i("זמן הקריאה בעתיד")):t.when=i("צריך לבחור תאריך ושעה");const r=se(this.value);return r==null&&(t.value=i("צריך להזין מספר תקין")),e||(this.fieldErrors=t),Object.keys(t).length||!a||r==null?null:{read_at:a,value:r,unit:this.unit,...this.note.trim()?{note:this.note.trim()}:{},dry_run:e}}calibrationBody(e){const t={};/^\d{4}-\d{2}-\d{2}$/.test(this.date)||(t.date=i("צריך לבחור תאריך"));const a=re(this.factor);a==null&&(t.factor=i("מקדם בין 0.5 ל-2"));let r="0";if(this.mode==="offset"){const s=this.offset.trim().replace(",",".");r=/^[-−]?\d+(\.\d+)?$/.test(s)?s.replace("−","-"):null,r==null&&(t.offset=i("צריך להזין מספר תקין"))}else this.anchor||(t.anchor=i("צריך לבחור קריאה"));return e||(this.fieldErrors=t),Object.keys(t).length||a==null?null:{effective_date:this.date,factor:a,...this.mode==="anchor"?{anchor_reading_id:this.anchor}:{offset_kwh:r??"0"},...this.note.trim()?{note:this.note.trim()}:{},dry_run:e}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.runPreview(),350)}async runPreview(){const e=++this.seq;try{if(this.kind==="reading"){const t=this.readingBody(!0);if(!t)return this.preview=null,void(this.previewError="");const a=await P(this.meterId,t);e===this.seq&&(this.preview=a.reading,this.previewError="")}else if(this.kind==="calibrate"){const t=this.calibrationBody(!0);if(!t)return this.preview=null,void(this.previewError="");const a=await j(this.meterId,t);e===this.seq&&(this.preview=a.calibration,this.previewError="")}}catch(t){e===this.seq&&(this.preview=null,this.previewError=R(t))}}async save(){if(this.busy)return;const e=this.kind==="reading"?this.readingBody(!1):this.calibrationBody(!1);if(e){this.busy=!0,this.error="";try{const t=this.kind==="reading"?await P(this.meterId,e):await j(this.meterId,e);t.log&&this.saved(t.log),this.close()}catch(t){this.error=R(t);const a=K(t);a.length&&(this.fieldErrors=Object.fromEntries(a.map(r=>[r==="read_at"?"when":r==="effective_date"?"date":r==="offset_kwh"?"offset":r==="anchor_reading_id"?"anchor":r," "])))}finally{this.busy=!1}}}async undo(){if(!this.busy){this.busy=!0,this.error="";try{const e=this.kind==="undo-reading"?await ie(this.meterId,this.targetId,this.reason.trim()||void 0):await ae(this.meterId,this.targetId,this.reason.trim()||void 0);this.saved(e),this.close()}catch(e){this.error=R(e)}finally{this.busy=!1}}}fieldMsg(e){const t=this.fieldErrors[e];return t&&t.trim()?n`<div class="msg" role="alert" data-field-error=${e}>${t}</div>`:c}readingPreview(){const e=this.preview;return this.previewError?n`<div class="alert warn" role="status" data-reading-preview="error">${this.previewError}</div>`:e?n`<div class="pv" data-reading-preview=${e.effect_reason}>
      <dl class="kv">
        ${e.ratio==null?c:n`<dt>${i("אחרי יחס שנאי {ratio}",{ratio:e.ratio})}</dt><dd data-reading-primary><span class="num">${x(e.value_kwh)}</span> ${i("קוט״ש")}</dd>`}
        <dt>${i("המערכת באותו זמן")}</dt><dd>${e.system_kwh==null?i("אין ערך"):n`<span class="num">${x(e.system_kwh)}</span> ${i("קוט״ש")}`}</dd>
        ${e.deviation_kwh==null?c:n`<dt>${i("הפרש")}</dt><dd><span class="num ltr">${I(e.deviation_kwh)}</span> ${i("קוט״ש")}</dd>`}
      </dl>
      <div data-preview-message>${e.message}</div>
    </div>`:c}renderReading(){const e=(t,a)=>{this[t]=a,t!=="note"&&(this.fieldErrors={...this.fieldErrors,[t]:""},this.schedule())};return n`<sw-dialog open heading=${i("קריאה ידנית")} data-reading-dialog @close=${t=>{t.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="fld"><label for="rw">${i("תאריך ושעה")}</label>
          <div class="inp ${this.fieldErrors.when?"err":""}"><input id="rw" type="datetime-local" lang=${z()} data-reading-when max=${N(new Date)} .value=${this.when} @input=${t=>e("when",t.target.value)} /></div>
          ${this.fieldMsg("when")}</div>
        <div class="fld"><label for="rv">${i("קריאת המונה")}</label>
          <div class="inp ${this.fieldErrors.value?"err":""}"><input id="rv" data-reading-value inputmode="decimal" autocomplete="off" dir="ltr" .value=${this.value} @input=${t=>e("value",t.target.value)} />
            <select data-reading-unit aria-label=${i("יחידה")} @change=${t=>{this.unit=t.target.value,this.schedule()}}>
              ${ce.map(t=>n`<option value=${t.id} ?selected=${t.id===this.unit}>${t.label}</option>`)}</select></div>
          ${this.ratio===1?c:n`<div class="hint" data-reading-face>${i("כמו שכתוב על המונה")}</div>`}
          ${this.fieldMsg("value")}</div>
        <div class="fld wide"><label for="rn">${i("הערה (לא חובה)")}</label><div class="inp"><input id="rn" data-reading-note maxlength="500" .value=${this.note} @input=${t=>e("note",t.target.value)} /></div></div>
        <div class="wide">${this.readingPreview()}</div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error ${C(this.error)}>${this.error}</div>`:c}
      </div>
      <sw-button slot="footer" variant="primary" data-reading-save ?disabled=${this.busy} @click=${()=>void this.save()}>${i("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${i("ביטול")}</sw-button>
    </sw-dialog>`}renderCalibrate(){const e=this.anchors(),t=this.preview,a=this.log?.first_calibration_date??"",r=(s,h)=>{this[s]=h,this.fieldErrors={...this.fieldErrors,[s]:""},this.schedule()};return n`<sw-dialog open heading=${i("כיול מונה")} data-calibrate-dialog @close=${s=>{s.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="hint wide">${i("מהתאריך: קריאה פיזית = מקדם × מונה המערכת + הפרש. חשבונות שהופקו לא משתנים.")}</div>
        <div class="fld"><label for="cd">${i("בתוקף מ-")}</label>
          <div class="inp ${this.fieldErrors.date?"err":""}"><input id="cd" type="date" lang=${z()} data-cal-date min=${a} .value=${this.date} @input=${s=>r("date",s.target.value)} /></div>
          ${this.fieldMsg("date")}</div>
        <div class="fld"><label for="cf">${i("מקדם")}</label>
          <div class="inp ${this.fieldErrors.factor?"err":""}"><input id="cf" data-cal-factor inputmode="decimal" dir="ltr" .value=${this.factor} @input=${s=>r("factor",s.target.value)} /></div>
          ${this.fieldMsg("factor")}</div>
        <div class="fld wide"><span class="lbl">${i("הפרש")}</span>
          <sw-segmented label=${i("הפרש")} value=${this.mode} @change=${s=>{this.mode=s.detail.value,this.schedule()}}
            .options=${[{value:"anchor",label:i("לפי קריאה ידנית"),disabled:!e.length,attrs:{"data-cal-mode":"anchor"}},{value:"offset",label:i("הזנה ידנית"),attrs:{"data-cal-mode":"offset"}}]}></sw-segmented></div>
        ${this.mode==="anchor"?n`<div class="fld wide"><label for="ca">${i("קריאה")}</label>
              <div class="inp ${this.fieldErrors.anchor?"err":""}"><select id="ca" data-cal-anchor @change=${s=>r("anchor",s.target.value)}>
                ${e.map(s=>n`<option value=${s.id} ?selected=${s.id===this.anchor}>${W(s.read_at)} · ${x(s.value_kwh)} ${i("קוט״ש")}</option>`)}</select></div>
              ${this.fieldMsg("anchor")}</div>`:n`<div class="fld wide"><label for="co">${i("הפרש (קוט״ש)")}</label>
              <div class="inp ${this.fieldErrors.offset?"err":""}"><input id="co" data-cal-offset inputmode="decimal" dir="ltr" .value=${this.offset} @input=${s=>r("offset",s.target.value)} /></div>
              ${this.fieldMsg("offset")}</div>`}
        <div class="fld wide"><label for="cn">${i("הערה (לא חובה)")}</label><div class="inp"><input id="cn" data-cal-note maxlength="500" .value=${this.note} @input=${s=>this.note=s.target.value} /></div></div>
        ${this.previewError?n`<div class="alert warn wide" role="status" data-cal-preview="error">${this.previewError}</div>`:t?n`<div class="pv wide" data-cal-preview><div>${i("מ-")}<span class="num">${D(t.effective_date)}</span>: ${i("מקדם")} <span class="num">${t.factor}</span>, ${i("הפרש")} <span class="num ltr">${I(t.offset_kwh)}</span> ${i("קוט״ש")}</div></div>`:c}
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error ${C(this.error)}>${this.error}</div>`:c}
      </div>
      <sw-button slot="footer" variant="primary" data-cal-save ?disabled=${this.busy} @click=${()=>void this.save()}>${i("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${i("ביטול")}</sw-button>
    </sw-dialog>`}renderUndo(){const e=this.kind==="undo-reading",t=e?this.log?.items.find(s=>s.id===this.targetId):void 0,a=e?void 0:this.log?.calibrations.find(s=>s.id===this.targetId),r=t?n`${i("הקריאה")} <span class="num">${x(t.value_kwh)}</span> ${i("קוט״ש מ-")}<span class="num">${W(t.read_at)}</span>`:a?n`${i("הכיול מ-")}<span class="num">${D(a.effective_date)}</span>`:"";return n`<sw-dialog open heading=${e?i("ביטול קריאה ידנית"):i("ביטול כיול")} data-undo-dialog @close=${s=>{s.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="wide">${r} ${i("תבוטל ותישאר ברשימה כמבוטלת.")}</div>
        <div class="fld wide"><label for="ur">${i("סיבה (לא חובה)")}</label><div class="inp"><input id="ur" data-undo-reason maxlength="300" .value=${this.reason} @input=${s=>this.reason=s.target.value} /></div></div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error ${C(this.error)}>${this.error}</div>`:c}
      </div>
      <sw-button slot="footer" variant="danger" data-undo-confirm ?disabled=${this.busy} @click=${()=>void this.undo()}>${e?i("ביטול הקריאה"):i("ביטול הכיול")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${i("חזרה")}</sw-button>
    </sw-dialog>`}render(){return this.kind==="reading"?this.renderReading():this.kind==="calibrate"?this.renderCalibrate():this.kind==="undo-reading"||this.kind==="undo-calibration"?this.renderUndo():c}};l.styles=[Z,A,U`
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
    `];d([p()],l.prototype,"meterId",2);d([p({type:Number})],l.prototype,"ratio",2);d([p({attribute:!1})],l.prototype,"log",2);d([p()],l.prototype,"kind",2);d([p()],l.prototype,"targetId",2);d([p()],l.prototype,"presetFactor",2);d([p()],l.prototype,"presetAnchor",2);d([p()],l.prototype,"presetWhen",2);d([f()],l.prototype,"when",2);d([f()],l.prototype,"value",2);d([f()],l.prototype,"unit",2);d([f()],l.prototype,"note",2);d([f()],l.prototype,"preview",2);d([f()],l.prototype,"previewError",2);d([f()],l.prototype,"error",2);d([f()],l.prototype,"fieldErrors",2);d([f()],l.prototype,"busy",2);d([f()],l.prototype,"date",2);d([f()],l.prototype,"mode",2);d([f()],l.prototype,"anchor",2);d([f()],l.prototype,"factor",2);d([f()],l.prototype,"offset",2);d([f()],l.prototype,"reason",2);l=d([B("elec-reading-dialogs")],l);const me=Object.freeze(Object.defineProperty({__proto__:null,get ElecMeterReadings(){return b},get ElecReadingDialogs(){return l}},Symbol.toStringTag,{value:"Module"}));export{P as a,ge as e,_e as g,N as i,me as m,se as p};
