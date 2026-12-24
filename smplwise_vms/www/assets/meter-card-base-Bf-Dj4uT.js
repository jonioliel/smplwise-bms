import{c as S,E as w,o as h,a as v,K as k,z as x,f4 as n,A as d,b as l,q as E,n as C}from"./index-48_l-fRi.js";import{b as D}from"./bubble-chrome-BPRHOJZg.js";import{e as O}from"./styles-CmA_4F04.js";const $={electricity:1e4,water:1e6};function L(e){return!e||e<=1?null:{amps:Math.round(e*5),kw:Math.min($.electricity,Math.ceil(e*5*3*.23/10-1e-9)*10)}}function b(e,t){const i=/^\s*[1-9]\d{0,2}(,\d{3})+(\.\d+)?\s*$/.test(e)?e.trim().replace(/,/g,""):e.trim();if(!/^\d+([.,]\d+)?$/.test(i))return null;const s=Number(i.replace(",","."));return s>0&&s<=$[t]?s:null}function y(e,t){return t===null||!(e>0)||t<e*10&&t*10>e?null:{more:t>e,times:Math.round(t>e?t/e:e/t)}}async function N(e,t,i,s){try{return await s(e),null}catch(a){if(!(a instanceof S&&a.code==="revision_conflict"))throw a}const r=await t(),o=i(r);return o!=null&&o!==i(e)?o:(await s(r),null)}var _=Object.defineProperty,q=Object.getOwnPropertyDescriptor,u=(e,t,i,s)=>{for(var r=s>1?void 0:s?q(t,i):t,o=e.length-1,a;o>=0;o--)(a=e[o])&&(r=(s?a(t,i,r):a(r))||r);return s&&r&&_(t,i,r),r};const f=e=>e.toLocaleString("en-US",{maximumFractionDigits:6});let c=class extends v{constructor(){super(...arguments),this.bubbleSkin=new k(this),this.medium="electricity",this.value=0,this.ratio=1,this.save=()=>Promise.resolve(),this.typed="",this.asked=null,this.changed=null,this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.typed=String(this.value)}async store(){const e=b(this.typed,this.medium);if(!(e===null||e===this.value||this.busy)){if(y(this.value,e)&&this.asked!==e){this.asked=e;return}this.busy=!0,this.error="",this.changed=null;try{const t=await this.save(e);typeof t=="number"&&t!==e?(this.value=this.changed=t,this.asked=null):this.dispatchEvent(new CustomEvent("saved"))}catch(t){this.error=x(t)}finally{this.busy=!1}}}type(e){this.typed=e,this.asked=null}render(){const e=this.medium==="water",t=e?n("ליטר לשעה"):n("קילוואט"),i=b(this.typed,this.medium),s=y(this.value,i),r=!!s&&this.asked===i,o=!!this.typed.trim()&&i===null,a=e?null:L(this.ratio);return l`<sw-dialog open heading=${e?n("מגבלת ספיקה"):n("מגבלת הספק")} data-limit-dialog @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      <sw-field class="fld" label=${e?n("הספיקה הגבוהה ביותר של המונה"):n("ההספק הגבוה ביותר של המונה")} unit=${t} hint=${`${n("קריאה מעל המגבלה מחכה לקריאה הבאה.")} ${n("שינוי חל מהקריאה הבאה, וימים וחשבונות שעברו לא משתנים.")}`}>
        <input data-limit-value inputmode="decimal" autocomplete="off" class=${o?"err":""} aria-invalid=${o?"true":"false"} .value=${this.typed}
          @input=${g=>this.type(g.target.value)} @keydown=${g=>{g.key==="Enter"&&(g.preventDefault(),g.repeat||this.store())}} /></sw-field>
      ${o?l`<div class="fld"><div class="msg" role="alert" data-limit-bad>${n("מספר גדול מ־0, עד {n}",{n:$[this.medium].toLocaleString("en-US")})}</div></div>`:d}
      ${a&&i!==a.kw?l`<div class="row"><span class="mut">${n("שנאי של {a} אמפר: עד {n} קילוואט",{a:a.amps.toLocaleString("en-US"),n:a.kw.toLocaleString("en-US")})}</span>
            <sw-button size="sm" data-limit-offer @click=${()=>this.type(String(a.kw))}>${n("שימוש בערך")}</sw-button></div>`:d}
      ${s?l`<div class="alert warn" role=${r?"alert":"status"} data-limit-far><div>${s.more?n("גדול פי {x} מהמגבלה עכשיו, {n} {unit}.",{x:f(s.times),n:f(this.value),unit:t}):n("קטן פי {x} מהמגבלה עכשיו, {n} {unit}.",{x:f(s.times),n:f(this.value),unit:t})}
            ${r?l`<b data-limit-ask>${n("לשמור {n} {unit}?",{n:f(i),unit:t})}</b>`:d}</div></div>`:d}
      ${this.changed!==null?l`<div class="alert warn" role="alert" data-limit-changed>${n("המגבלה השתנתה בינתיים ל־{n} {unit}. שמירה תחליף אותה.",{n:f(this.changed),unit:t})}</div>`:d}
      ${this.error?l`<div class="alert err" role="alert" data-limit-error>${this.error}</div>`:d}
      <sw-button slot="footer" variant="primary" data-limit-save ?disabled=${this.busy||i===null||i===this.value} @click=${()=>void this.store()}>${r?n("כן, לשמור"):n("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${n("ביטול")}</sw-button>
    </sw-dialog>`}};c.styles=[O,D];u([w()],c.prototype,"medium",2);u([w({type:Number})],c.prototype,"value",2);u([w({type:Number})],c.prototype,"ratio",2);u([w({attribute:!1})],c.prototype,"save",2);u([h()],c.prototype,"typed",2);u([h()],c.prototype,"asked",2);u([h()],c.prototype,"changed",2);u([h()],c.prototype,"busy",2);u([h()],c.prototype,"error",2);c=u([E("elec-limit-dialog")],c);var I=Object.defineProperty,p=(e,t,i,s)=>{for(var r=void 0,o=e.length-1,a;o>=0;o--)(a=e[o])&&(r=a(t,i,r)||r);return r&&I(t,i,r),r};const M=["hours","days","months"],j=C`
  :host {
    display: contents;
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding: 4px 0 8px;
  }
  .actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .form {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .form .wide {
    grid-column: 1 / -1;
  }
  @media (max-width: 520px) {
    .form {
      grid-template-columns: 1fr;
    }
  }
`;class m extends v{constructor(t){super(),this.bubbleSkin=new k(this),this.meterId="",this.canManage=!1,this.detail=null,this.phase="loading",this.error="",this.chartError=!1,this.dlg="",this.busy=!1,this.actionError="",this.seq=0,this.rseq=0,this.range=t}willUpdate(t){this.detail&&!this.isOn(this.detail)&&(this.dlg=this.actionError=""),t.has("meterId")&&this.meterId&&this.load()}fire(t){this.dispatchEvent(new CustomEvent(t,{bubbles:!0,composed:!0}))}async load(){const t=++this.seq;this.phase="loading",this.beforeLoad?.();try{const i=await this.fetchDetail();if(t!==this.seq)return;this.detail=i,this.phase="ready";const s=this.afterLoad(()=>t===this.seq);s&&await s}catch(i){if(t!==this.seq)return;this.error=x(i),this.phase="error"}}isOn(t){return t.id===this.meterId}show(t){return this.isOn(t)&&(this.detail=t),t}closeDialog(t){this.isOn(t)&&(this.dlg="")}saved(t){this.closeDialog(t),this.fire("changed"),this.refresh()}async refresh(){const t=this.seq,i=++this.rseq,s=this.meterId;try{const r=await this.fetchDetail();if(t!==this.seq||i!==this.rseq||s!==this.meterId)return;this.detail=r}catch{}}async loadSeries(){const t=this.range,i=t==="hours"?"1h":"1d",s=t==="hours"?1:t==="days"?30:365,r=new Date,o=new Date(r.getTime()-s*864e5);try{const a=await this.fetchSeries(t,i,o.toISOString(),r.toISOString());if(t!==this.range)return;a(),this.chartError=!1}catch{this.chartError=!0}}rangeSeg(t,i){return l`<sw-segmented label=${t} value=${this.range} @change=${s=>{this.range=s.detail.value,this.loadSeries()}}
      .options=${M.map(s=>({value:s,label:i(s),attrs:{"data-range":s}}))}></sw-segmented>`}actionsRow(t){return l`<div class="actions">
            <sw-button data-meter-rename @click=${t.onRename}>${t.rename}</sw-button>
            ${t.place?l`<sw-button data-meter-place @click=${t.onPlace}>${t.place}</sw-button>`:d}
            ${t.silent?l`<sw-button data-meter-silent @click=${t.onSilent}>${t.silent}</sw-button>`:d}
            <sw-button data-meter-limit @click=${t.onLimit}>${t.limit}</sw-button>
            ${t.ratio?l`<sw-button data-meter-ratio-fix @click=${t.onRatio}>${t.ratio}</sw-button>`:d}
            <sw-button data-meter-replace @click=${t.onReplace}>${t.replace}</sw-button>
            <sw-button data-meter-pause ?disabled=${t.pauseDisabled} @click=${t.onPause}>${t.pause}</sw-button>
            <span class="sp"></span>
            <sw-button variant="danger" data-meter-remove @click=${t.onRemove}>${t.remove}</sw-button>
          </div>`}render(){const t=this.detail,i=this.texts(),s=t?this.titles(t):{heading:"",subheading:""};return l`
      <sw-drawer ?open=${!this.dlg} modal heading=${s.heading} subheading=${s.subheading} data-meter-drawer @close=${()=>{this.dlg||this.fire("close")}}>
        ${this.phase==="loading"?l`<sw-state-panel state="loading" compact></sw-state-panel>`:d}
        ${this.phase==="error"?l`<sw-state-panel state="error" compact heading=${i.loadError} hint=${this.error} actionLabel=${i.retry} @action=${()=>void this.load()}></sw-state-panel>`:d}
        ${this.phase==="ready"&&t?this.renderBody(t):d}
      </sw-drawer>
      ${this.renderDialogs()}`}}p([w()],m.prototype,"meterId");p([w({type:Boolean})],m.prototype,"canManage");p([h()],m.prototype,"detail");p([h()],m.prototype,"phase");p([h()],m.prototype,"error");p([h()],m.prototype,"range");p([h()],m.prototype,"chartError");p([h()],m.prototype,"dlg");p([h()],m.prototype,"busy");p([h()],m.prototype,"actionError");export{m as M,j as m,N as s};
