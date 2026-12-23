import{cV as r,dy as w,n as f,E as h,o as d,a as v,z as b,m as y,A as p,b as l,q as m}from"./index-BK3WaSAh.js";import{P as g,a as x}from"./recorders-PetIlrD9.js";import{s as _}from"./system-admin-D3-ecle1.js";const k="#/system/setup";function $(e,t=null){const s=e.auto_configure?.reasons??(e.auto_configure?.reason?[e.auto_configure.reason]:[]);return t===!0?s.filter(i=>i!=="writes_off"):t===!1&&!s.includes("writes_off")?["writes_off",...s]:s}function I(e,t){switch(e){case"writes_off":return r("שינויי הגדרות במקליט כבויים. הפעילו את „אפשר שינויי הגדרות ב־NVR” בהגדרות החיבור.");case"host_unknown":return r("כתובת השרת לא זוהתה. הזינו אותה בהגדרות המתקדמות של החיבור.");case"host_unfit":return r("המקליט מקבל רק כתובת IPv4 של עד {n} תווים. הזינו אותה בהגדרות המתקדמות של החיבור.",{n:t.host_max});case"port_not_mapped":return r("פורט הדחיפה {port} עדיין לא פתוח במערכת הבית (שלב 1 ב„איך מגדירים?”).",{port:t.listen_port});case"port_unknown":return r("לא ידוע איזה פורט פתוח במערכת הבית. הזינו אותו בהגדרות המתקדמות של החיבור.");case"path_too_long":return r("הנתיב ארוך מ־{n} תווים ולא ייכנס לשדה של המקליט.",{n:t.path_max})}}function E(e,t=null){if(!e.applied)return[{code:"mismatch",tone:"warn",text:r("המקליט קיבל את הבקשה, אבל הערכים שנקראו ממנו בחזרה שונים. בדקו את עמוד שרת ההתראות במקליט, או הגדירו אותו ידנית.")}];const s=[{code:"applied",tone:"ok",text:r("המקליט הוגדר. ממתין להודעה ראשונה…")}];(t?.event_mode??e.event_mode)!=="push"&&s.push({code:"mode_poll",tone:"warn",text:r("בחרו בעריכת החיבור „אירועים: דחיפה מהמכשיר”, אחרת Arx לא מקבל את הדחיפות.")}),e.auth!=="address"&&!e.readback.path_supported&&s.push({code:"path_not_kept",tone:"warn",text:r("המקליט לא שומר את הנתיב, ולכן Arx לא יזהה את הדחיפות שלו. בחרו בהגדרות המתקדמות של החיבור „אימות דחיפות: לפי כתובת המכשיר”.")});const n=(t?t.received:e.received)?.messages??0;return s.push(n?{code:"received",tone:"ok",text:r("התקבלו {n} הודעות מהמקליט",{n})}:{code:"waiting",tone:"info",text:r("עוד לא התקבלה הודעה מהמקליט")}),s}var z=Object.defineProperty,R=Object.getOwnPropertyDescriptor,c=(e,t,s,i)=>{for(var a=i>1?void 0:i?R(t,s):t,n=e.length-1,u;n>=0;n--)(u=e[n])&&(a=(i?u(t,s,a):u(a))||a);return i&&a&&z(t,s,a),a};function S(e,t){let s=e;for(;s;){const i=s.getRootNode(),a=i.querySelector(`nvr-writes-switch[recorder-id="${CSS.escape(t)}"]`);if(a)return a;s=i instanceof ShadowRoot?i.host:null}return null}let o=class extends v{constructor(){super(...arguments),this.recorderId=g,this.setup=null,this.confirming=!1,this.busy=!1,this.error="",this.result=null,this.resultSetup=null,this.writesOn=null,this.onWrites=e=>{const t=e.detail;t?.recorderId===this.recorderId&&typeof t.enabled=="boolean"&&(this.writesOn=t.enabled)}}connectedCallback(){super.connectedCallback(),window.addEventListener("writes-changed",this.onWrites)}disconnectedCallback(){window.removeEventListener("writes-changed",this.onWrites),super.disconnectedCallback()}willUpdate(e){e.has("recorderId")&&e.get("recorderId")!==void 0&&(this.result=null,this.confirming=!1,this.error="",this.writesOn=null),e.has("setup")&&this.setup&&e.get("setup")!==void 0&&(this.writesOn=null)}async run(){this.busy=!0,this.error="";try{this.result=await x(this.recorderId),this.resultSetup=this.setup,this.dispatchEvent(new CustomEvent("push-applied",{detail:{recorderId:this.recorderId,applied:this.result.applied}}))}catch(e){this.error=b(e)}finally{this.busy=!1,this.confirming=!1}}goWrites(){const e=S(this,this.recorderId);this.dispatchEvent(new Event("push-writes-goto",{bubbles:!0,composed:!0})),e?e.scrollIntoView({block:"nearest"}):window.location.hash=k}render(){const e=this.setup;if(!e||!_(y.me))return p;const t=$(e,this.writesOn),s=this.result,i=s?E(s,this.setup!==this.resultSetup?e:null):[],a=this.busy?"busy":s?s.applied?"applied":"mismatch":this.error?"error":t.length?"blocked":"ready";return l`<div class="apply" data-push-apply=${a}>
      ${this.confirming?l`<div class="confirm" role="group" aria-label=${r("הגדר את המקליט אוטומטית")} data-push-apply-confirm>
            <span class="tx">${r("Arx יכתוב בעמוד שרת ההתראות של המקליט את הכתובת, הפורט, הנתיב ופעימת חיים כל {n} שניות, במקום מה שמוגדר שם עכשיו. הפעולה נרשמת ביומן.",{n:30})}</span>
            <span class="row"><sw-button size="sm" variant="primary" data-push-apply-yes ?disabled=${this.busy} @click=${()=>void this.run()}>${this.busy?r("מגדיר…"):r("הגדר")}</sw-button>
            <sw-button size="sm" variant="ghost" data-push-apply-no ?disabled=${this.busy} @click=${()=>this.confirming=!1}>${r("ביטול")}</sw-button></span>
          </div>`:!s||!s.applied?l`<span class="row"><sw-button size="sm" data-push-apply-run ?disabled=${t.length>0} @click=${()=>{this.error="",this.confirming=!0}}>${r("הגדר את המקליט אוטומטית")}</sw-button></span>`:p}
      ${!this.confirming&&t.length?l`<ul class="why">${t.map(n=>l`<li data-push-apply-why=${n}>${I(n,e)}${n==="writes_off"?l` <button type="button" class="linkbtn" data-push-apply-writes @click=${()=>this.goWrites()}>${r("למתג")}</button>`:p}</li>`)}</ul>`:p}
      ${i.length?l`<div class="st" role="status">${i.map(n=>l`<span class=${`chip ${n.tone}`} data-push-apply-line=${n.code}><i class="dot" aria-hidden="true"></i>${n.text}</span>`)}
        <button type="button" class="linkbtn" data-push-apply-recheck @click=${()=>this.dispatchEvent(new CustomEvent("push-recheck"))}>${r("בדוק שוב")}</button></div>`:p}
      ${this.error?l`<p class="err" role="alert" data-push-apply-error>${this.error}</p>`:p}
    </div>`}};o.styles=f`
    ${w}
    .apply {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .row {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-2);
    }
    .confirm {
      display: grid;
      gap: var(--sw-s-1);
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
    }
    .tx {
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .why {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-xs);
      color: var(--sw-warning-text);
    }
    .st {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--sw-s-1) var(--sw-s-2);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .dot {
      inline-size: var(--sw-s-2);
      block-size: var(--sw-s-2);
      border-radius: 50%;
      background: var(--sw-text-3, var(--sw-text-2));
      flex: none;
    }
    .chip.ok .dot {
      background: var(--sw-success, var(--sw-live));
    }
    .chip.warn {
      color: var(--sw-warning-text);
    }
    .chip.warn .dot {
      background: var(--sw-warning, var(--sw-warning-text));
    }
    .linkbtn {
      background: none;
      border: 0;
      padding: var(--sw-s-1);
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      cursor: pointer;
    }
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .err {
      margin: 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
  `;c([h({attribute:"recorder-id"})],o.prototype,"recorderId",2);c([h({attribute:!1})],o.prototype,"setup",2);c([d()],o.prototype,"confirming",2);c([d()],o.prototype,"busy",2);c([d()],o.prototype,"error",2);c([d()],o.prototype,"result",2);c([d()],o.prototype,"resultSetup",2);c([d()],o.prototype,"writesOn",2);o=c([m("recorder-push-apply")],o);
