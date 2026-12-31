import{b3 as e,a as v,m as w,z as m,A as l,b as o,jj as f,jr as g,dD as x,a_ as b,n as $,E as d,o as c,q as y}from"./index-CW9WyD-c.js";import"./recorder-push-apply-CBIvyxx5.js";import{P as _,r as k}from"./recorders-H1P5zGG_.js";import{s as z}from"./system-admin-CruOVBmz.js";import{c as A}from"./architect-request-BG6pU4oH.js";import{m as E}from"./nvr-push-setup-logic-DWMlNxTw.js";import"./sw-logo-art-PLtEZJxU.js";const P=18091,R=30;function S(s){const t=s?.listen_port??P,r=s?.heartbeat_s??R;return[{n:1,title:e("פותחים את פורט הדחיפה במערכת הבית"),text:e("במערכת הבית: הגדרות ‹ תוספים ‹ Arx ‹ תצורה ‹ רשת. ליד {port} מקלידים {port}, שומרים ומפעילים מחדש רק את Arx, לא את כל מערכת הבית.",{port:t})},{n:2,title:e("בוחרים דחיפה ב־Arx"),text:e("במסך המקליט: „אירועים” ‹ „דחיפה מהמכשיר” ושומרים. אחר כך „יעד דחיפת התראות” ‹ „הצג”, ומעתיקים את הכתובת, הפורט והנתיב.")},{n:3,title:e("מגדירים את המקליט"),text:e("במקליט, בעמוד שרת ההתראות (Alarm Server / Alarm Host): מדביקים את הכתובת, הפורט והנתיב, ומפעילים פעימת חיים כל {n} שניות.",{n:r})}]}function O(s){const t=[];return s.port_mapping==="mapped"?t.push({step:1,code:"port_mapped",tone:"ok",text:e("הפורט פתוח במערכת הבית ({port})",{port:s.mapped_port??s.listen_port})}):s.port_mapping==="not_mapped"?t.push({step:1,code:"port_not_mapped",tone:"warn",text:e("הפורט {port} עדיין לא פתוח במערכת הבית",{port:s.listen_port})}):t.push({step:1,code:"port_unknown",tone:"info",text:e("לא ידוע אם הפורט פתוח במערכת הבית")}),t.push(s.listening?{step:1,code:"listening",tone:"ok",text:e("Arx מאזין לדחיפות")}:{step:1,code:"not_listening",tone:"warn",text:e("Arx עוד לא מאזין לדחיפות")}),t.push(s.event_mode==="push"?{step:2,code:"mode_push",tone:"ok",text:e("„אירועים” מוגדר ל„דחיפה מהמכשיר”")}:{step:2,code:"mode_poll",tone:"warn",text:e("„אירועים” עדיין לא מוגדר ל„דחיפה מהמכשיר”")}),s.received&&t.push(s.received.messages?{step:3,code:"received",tone:"ok",text:e("התקבלו {n} הודעות מהמקליט",{n:s.received.messages})}:{step:3,code:"nothing_received",tone:"warn",text:e("עוד לא התקבלה הודעה מהמקליט")}),t}var H=Object.defineProperty,I=Object.getOwnPropertyDescriptor,p=(s,t,r,a)=>{for(var n=a>1?void 0:a?I(t,r):t,h=s.length-1,u;h>=0;h--)(u=s[h])&&(n=(a?u(t,r,n):u(n))||n);return a&&n&&H(t,r,n),n};let i=class extends v{constructor(){super(...arguments),this.recorderId=_,this.open=!1,this.setup=null,this.name="",this.busy=!1,this.error="",this.reveal=!1,this.copied=""}get admin(){return z(w.me)}async load(){this.busy=!0,this.error="";try{this.setup=await k(this.recorderId)}catch(s){this.error=m(s)}finally{this.busy=!1}}async copy(s,t){this.copied=await A(t)?s:""}status(s,t){const r=s.filter(a=>a.step===t);return r.length?o`<div class="st">${r.map(a=>o`<span class=${`chip ${a.tone}`} data-push-help-status=${a.code}><i class="dot" aria-hidden="true"></i>${a.text}</span>`)}</div>`:l}value(s,t,r,a,n=!0){return o`<div class="kv" data-push-help-value=${s}><span class="k">${t}</span><span class="v"><span class=${n?"ltr mono":""}>${r}</span>
      ${s==="path"?o`<button type="button" class="linkbtn" data-push-help-reveal @click=${()=>this.reveal=!this.reveal}>${this.reveal?e("הסתר"):e("הצג")}</button>`:l}
      ${a?o`<button type="button" class="linkbtn" data-push-help-copy=${s} @click=${()=>void this.copy(s,a)}>${this.copied===s?e("הועתק"):e("העתק")}</button>`:l}</span></div>`}values(){const s=this.setup;return s?o`<div class="vals" data-push-help-values>
        ${this.value("host",e("כתובת השרת"),s.host??"—",s.host)}
        ${this.value("port",e("פורט"),String(s.port),String(s.port))}
        ${this.value("path",e("כתובת URL"),this.reveal?s.path:E(s.path),s.path)}
        ${this.value("heartbeat",e("פעימת חיים"),e("{n} שניות",{n:s.heartbeat_s}),null,!1)}
      </div>
      <recorder-push-apply recorder-id=${this.recorderId} .setup=${s} @push-recheck=${()=>void this.load()}
        @push-writes-goto=${()=>this.dispatchEvent(new Event("close"))}></recorder-push-apply>`:this.admin?f("recorder_push_key")?o`<div class="ask" role="note" data-push-help-local-only>${g}</div>`:o`<div class="load">
      <sw-button size="sm" data-push-help-show ?disabled=${this.busy} @click=${()=>void this.load()}>${this.busy?e("קורא…"):e("הצג את הערכים")}</sw-button>
      <span class="hint">${e("כל הצגה נרשמת ביומן הפעולות")}</span>
    </div>`:o`<div class="ask" role="note" data-push-help-ask-admin>${e("הכתובת והנתיב הסודי מוצגים רק למנהל המערכת. פנה למנהל המערכת.")}</div>`}render(){if(!this.open)return l;const s=this.setup,t=s?O(s):[];return o`<sw-dialog open wide heading=${e("איך מגדירים קבלת התראות בדחיפה")} subheading=${this.name||e("המקליט שולח התראות רק כשהוא דוחף אותן ל־Arx")} data-push-help
      data-push-help-admin=${this.admin?"true":"false"} @close=${()=>this.dispatchEvent(new Event("close"))}>
      <ol class="steps">
        ${S(s).map(r=>o`<li data-push-help-step=${r.n}><span class="num" aria-hidden="true">${r.n}</span><div class="sb"><b>${r.title}</b><span class="tx">${r.text}</span>
          ${this.status(t,r.n)}${r.n===3?this.values():l}</div></li>`)}
      </ol>
      ${this.error?o`<p class="err" role="alert" data-push-help-error>${this.error}</p>`:l}
    </sw-dialog>`}};i.styles=$`
    ${x}
    .steps {
      margin: 0;
      padding: 0;
      list-style: none;
      display: grid;
      gap: var(--sw-s-3);
    }
    .steps li {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .num {
      display: inline-grid;
      place-items: center;
      inline-size: var(--sw-s-6);
      block-size: var(--sw-s-6);
      border-radius: 50%;
      background: var(--sw-accent-soft, var(--sw-surface-2));
      color: var(--sw-accent-text, var(--sw-accent));
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .sb {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
    }
    .tx {
      color: var(--sw-text-2);
      line-height: 1.5;
    }
    .st {
      display: flex;
      flex-wrap: wrap;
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
    .vals {
      display: grid;
      padding: var(--sw-s-1) var(--sw-s-2);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
    }
    .kv {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-s-8);
    }
    .k {
      color: var(--sw-text-2);
      flex: none;
    }
    .v {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-1);
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .mono {
      font-family: var(--sw-font-mono, ui-monospace, monospace);
    }
    .linkbtn {
      background: none;
      border: 0;
      padding: var(--sw-s-1);
      min-block-size: var(--sw-s-8);
      color: var(--sw-accent-text, var(--sw-accent));
      font: inherit;
      cursor: pointer;
      flex: none;
    }
    /* REVIEW-2600C L6: "הצג" / "הסתר" and "העתק" sit side by side - 44 px targets for a finger (the phone, a touch tablet) */
    @media (pointer: coarse) {
      .linkbtn {
        min-block-size: var(--sw-check-touch);
      }
    }
    .load {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .ask {
      padding: var(--sw-s-2) calc(var(--sw-s-1) * 2.5);
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-2);
      color: var(--sw-text);
    }
    .err {
      margin: var(--sw-s-2) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
    ${b}
  `;p([d({attribute:"recorder-id"})],i.prototype,"recorderId",2);p([d({type:Boolean,reflect:!0})],i.prototype,"open",2);p([d({attribute:!1})],i.prototype,"setup",2);p([d()],i.prototype,"name",2);p([c()],i.prototype,"busy",2);p([c()],i.prototype,"error",2);p([c()],i.prototype,"reveal",2);p([c()],i.prototype,"copied",2);i=p([y("recorder-push-help")],i);export{i as RecorderPushHelp};
