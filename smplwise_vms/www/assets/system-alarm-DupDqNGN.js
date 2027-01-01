import{n as k,E as g,o as m,a as P,K as A,N as b,fL as D,fM as C,z as y,dO as T,b as n,A as h,aU as I,c as O,m as R,q as S}from"./index-BnthiMMC.js";import{s as p}from"./saved-value-Bh_QIoqe.js";import{a as N,s as q,c as U,b as j,d as L,p as $,u as H,e as M,f as V,g as W}from"./alarm-CC5Dp4l-.js";import{b as z}from"./bubble-chrome-BfsheCNE.js";import{c as B}from"./confirm-dialog-B0gvD0cK.js";import{t as e}from"./system-a-BarBllek.js";var G=Object.defineProperty,Y=Object.getOwnPropertyDescriptor,l=(s,t,a,i)=>{for(var r=i>1?void 0:i?Y(t,a):t,d=s.length-1,v;d>=0;d--)(v=s[d])&&(r=(i?v(t,a,r):v(r))||r);return i&&r&&G(t,a,r),r};const Z={device:e("אותו device"),zone_id:e("מזהה אזור (unique id)"),entity_id:e("שורש entity id"),unique_id:e("שורש unique id"),name:e("שם"),zone_number:e("מספר אזור"),override:e("שיוך ידני")},E=k`
  :host {
    display: block;
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 16px;
    align-items: center;
    justify-content: space-between;
    padding: 10px 0;
    border-block-end: 1px solid var(--sw-border);
  }
  .row:last-child {
    border-block-end: 0;
  }
  /* R5-SECURITY: the setting's name 14/700 in the heading ink, its note 12.5 */
  .lbl {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading, var(--sw-text));
    min-inline-size: 0;
    flex: 1 1 260px;
  }
  .muted {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-regular);
  }
  .ltr {
    direction: ltr;
    unicode-bidi: isolate;
    font-family: var(--sw-font-mono);
    font-size: var(--sw-fs-xs);
  }
  /* NATIVE-SELECT-A-2480: the selects sit in the shared field (sw-field); the field keeps the select's own place in the line (a table
     cell, a row), the look below stays the screen's */
  sw-field {
    display: inline-flex;
    max-inline-size: 100%;
  }
  select,
  input {
    font: inherit;
    font-size: var(--sw-fs-sm);
    padding: 6px 8px;
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-text);
    max-inline-size: 100%;
  }
  input[type='password'] {
    direction: ltr;
    letter-spacing: 0.2em;
    inline-size: 140px;
  }
  select:focus-visible,
  input:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 1px;
  }
  /* POLISH4-WP7: the saved / error line is the same pill as the rest of the settings (--sw-*-soft ground, -text ink); a bare
     --sw-danger text did not reach contrast on a light card */
  .ok,
  .err {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-block-size: 28px;
    padding: 2px 12px;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    max-inline-size: 100%;
    overflow-wrap: anywhere;
  }
  .ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .err {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  .inline {
    display: flex;
    gap: 6px;
    align-items: center;
    flex-wrap: wrap;
  }
  /* POLISH4-WP7 (D16): the phone layout, shared by the alarm settings and the per-user alarm card. A row stacks its name over its
     control, a control takes the whole line (a select or the code field at its natural width left a ragged edge at 390) and the
     buttons beside the code field stay on that line. */
  @media (max-width: 767px) {
    .row {
      flex-direction: column;
      align-items: stretch;
      gap: var(--sw-s-2);
    }
    .lbl {
      flex-basis: auto;
    }
    .row select,
    .row input {
      inline-size: 100%;
      box-sizing: border-box;
      min-block-size: var(--sw-ctl-h-lg);
    }
    .inline {
      flex-wrap: nowrap;
    }
    .inline input[type='password'] {
      inline-size: auto;
      flex: 1 1 0;
      min-inline-size: 0;
    }
    .inline sw-button {
      flex: none;
    }
  }
`;let w=class extends P{constructor(){super(...arguments),this.bubbleSkin=new A(this),this.canEdit=!1,this.cfg=null,this.error="",this.message="",this.busy=!1,this.codeDraft={}}connectedCallback(){super.connectedCallback(),this.load()}async load(){if(b())try{this.cfg=await D(),C(this.cfg.panels.length),this.error=""}catch(s){this.error=y(s)}}async run(s,t){this.busy=!0,this.message="",this.error="";try{await s(),this.message=t,await this.load()}catch(a){this.error=y(a)}finally{this.busy=!1}}async setting(s,t){await this.run(async()=>{await N({[s]:t}),this.cfg&&(this.cfg={...this.cfg,settings:{...this.cfg.settings,[s.replace("alarm.","")]:s==="alarm.code_mode"?t:t==="true"}}),T()},e("נשמר"))}render(){if(!b())return n`<sw-card heading=${e("אזעקה")}><div class="muted">${e("נתוני הדגמה: הגדרות האזעקה זמינות רק מול השרת.")}</div></sw-card>`;if(this.error&&!this.cfg)return n`<sw-card heading=${e("אזעקה")}><sw-state-panel state="error" heading=${e("לא ניתן לטעון את הגדרות האזעקה")} hint=${this.error}></sw-state-panel></sw-card>`;if(!this.cfg)return n`<sw-card heading=${e("אזעקה")}><sw-state-panel state="loading"></sw-state-panel></sw-card>`;const s=this.cfg,t=!this.canEdit||this.busy,a=s.settings,i=(r,d,v,o,c)=>n`<sw-field><select data-alarm-setting=${c} ?disabled=${t} @change=${f=>void this.setting(r,f.target.value)}>
      <option value="true" .selected=${p(this.busy,d)}>${v}</option><option value="false" .selected=${p(this.busy,!d)}>${o}</option></select></sw-field>`;return n`<div class="panels" data-alarm-settings>
      <sw-card heading=${e("אזעקה · מדיניות")} subheading=${e("מה מותר מחוץ לרשת המקומית (SmplWise Arx), ואיזה קוד מקליד משתמש שחייב קוד. ההרשאות (צפייה, דריכה, נטרול ועקיפה) נקבעות בתפקידים; המדיניות לכל משתמש - במשתמשים והרשאות.")}>
        <div class="row"><span class="lbl">${e("שליטה מרחוק")}<span class="muted">${e("alarm.remote_control - כבוי: אין דריכה, נטרול או עקיפה מחוץ לרשת המקומית.")}</span></span>${i("alarm.remote_control",a.remote_control,e("מותרת"),e("חסומה"),"remote_control")}</div>
        <div class="row"><span class="lbl">${e("נטרול ועקיפה מרחוק")}<span class="muted">${e("alarm.remote_disarm - כבוי: מבחוץ אפשר רק לדרוך ולהחזיר חיישן להגנה.")}</span></span>${i("alarm.remote_disarm",a.remote_disarm,e("מותרים"),e("חסומים"),"remote_disarm")}</div>
        <div class="row"><span class="lbl">${e("ללא קוד גם מרחוק")}<span class="muted">${e('alarm.remote_codeless - פעיל (ברירת מחדל, החלטת בעלים): משתמש "ללא קוד" דורך ומנטרל ללא קוד גם מבחוץ. נעילה ביומטרית קיימת רק באפליקציית האנדרואיד ורק אם הופעלה; בדפדפן אין נעילה כזו. כבוי: מבחוץ כל אחד מקליד קוד.')}</span></span>${i("alarm.remote_codeless",a.remote_codeless,e("פעיל"),e("כבוי"),"remote_codeless")}</div>
        <div class="row"><span class="lbl">${e("הקוד שמקליד משתמש שחייב קוד")}<span class="muted">${e("alarm.code_mode - קוד אישי (ברירת מחדל): לכל משתמש קוד Arx משלו, שמור כ-hash בלבד, והמערכת שולחת ללוח את קוד הלוח השמור; קוד הלוח: המשתמש מקליד את קוד הלוח עצמו.")}</span></span>
          <sw-field><select data-alarm-setting="code_mode" ?disabled=${t} @change=${r=>void this.setting("alarm.code_mode",r.target.value)}>
            <option value="personal_pin" .selected=${p(this.busy,a.code_mode==="personal_pin")}>${e("קוד אישי לכל משתמש")}</option><option value="panel_code" .selected=${p(this.busy,a.code_mode==="panel_code")}>${e("קוד הלוח")}</option></select></sw-field></div>
        ${this.message?n`<div class="ok" role="status">${this.message}</div>`:h}${this.error?n`<div class="err" role="alert">${this.error}</div>`:h}
      </sw-card>
      ${s.fallback_controls?.length||s.not_alarm?.length?n`<sw-card heading=${e("מתגים דמויי עקיפה ללא שיוך למערכת")} subheading=${e("מתגים עם סימן עקיפה (bypass) מאותה אינטגרציה כמו לוח אזעקה, שלא ידוע לאיזו התקנה שלה הם שייכים. הם מוחזקים כחלק מהאזעקה עד שמסמנים אותם 'אינו רכיב אזעקה'.")} data-fallback-controls>
            ${(s.fallback_controls??[]).map(r=>this.renderNotAlarmRow(r,!1,t))}${(s.not_alarm??[]).map(r=>this.renderNotAlarmRow(r,!0,t))}
          </sw-card>`:h}
      ${s.panels.length?s.panels.map(r=>this.renderPanel(r,t)):n`<sw-card heading=${e("לא נמצא לוח אזעקה")}><div class="muted">${e("לא נמצאה ישות alarm_control_panel. חברו את האינטגרציה של מערכת האזעקה ב-Home Assistant (למשל Risco, Visonic, PIMA, Paradox), ואז רעננו.")}</div></sw-card>`}
    </div>`}renderPanel(s,t){const a=s.panel_code,i=this.codeDraft[s.entity_id]??"",r=new Map((this.cfg?.overrides??[]).map(o=>[o.zone_entity_id,o])),d=this.cfg?.candidates.controls??[],v=(this.cfg?.panels??[]).filter(o=>o.config_entry_id===s.config_entry_id&&o.platform===s.platform);return n`<sw-card heading=${`${s.name}`} subheading=${s.integration} data-alarm-settings-panel=${s.entity_id}>
      <div class="row"><span class="lbl">${e("שילוב")}<span class="muted">${e("{v} · ישות",{v:s.integration_note||"—"})} <span class="ltr">${s.entity_id}</span> · config entry <span class="ltr">${s.config_entry_id??"—"}</span> ${e("· מצבי דריכה: {join}{v} · קוד: {v2}{v3}",{join:s.arm_modes.join(", "),v:s.features_reported?"":e(" (לא דווחו)"),v2:s.code_format??e("לא נדרש"),v3:s.code_format?e(" · קוד לדריכה: {v}",{v:s.code_arm_required?e("כן"):e("לא")}):""})}</span></span></div>
      <div class="row"><span class="lbl">${e("קוד הלוח")}<span class="muted">${e("נשמר מוצפן (AES-GCM, מפתח בתיקיית הנתונים של התוסף), לא מוצג ולא יוצא מהמערכת. משמש לשליחה ללוח עבור משתמשים מורשים.{v}",{v:a?.set?e(" מוגדר · {dayTimeText} · {v}",{dayTimeText:I(new Date(a.set_at??""),{seconds:!0}),v:a.set_by??""}):e(" לא מוגדר.")})}</span></span>
        <span class="inline">
          <input type="password" inputmode=${s.code_format==="number"?"numeric":"text"} autocomplete="new-password" maxlength="32" placeholder=${e("קוד חדש")} aria-label=${e("קוד הלוח")} data-panel-code-input ?disabled=${t}
            .value=${i} @input=${o=>this.codeDraft={...this.codeDraft,[s.entity_id]:o.target.value}} />
          <sw-button size="sm" variant="primary" data-panel-code-save ?disabled=${t||!i} @click=${()=>{const o=i;this.codeDraft={...this.codeDraft,[s.entity_id]:""},this.run(()=>q(s.entity_id,o),e("קוד הלוח נשמר"))}}>${e("שמירה")}</sw-button>
          ${a?.set?n`<sw-button size="sm" variant="ghost" data-panel-code-clear ?disabled=${t} @click=${()=>void this.run(()=>U(s.entity_id),e("קוד הלוח נמחק"))}>${e("מחיקה")}</sw-button>`:h}
        </span></div>
      <div class="scroll"><table data-alarm-pairing>
        <thead><tr><th>${e("חיישן")}</th><th>${e("מתג עקיפה")}</th><th>${e("שיוך לפי")}</th><th>${e("לוח")}</th><th></th></tr></thead>
        <tbody>${s.zones.map(o=>this.renderZoneRow(s,o,r.get(o.entity_id),d,v,t))}</tbody>
      </table></div>
      ${s.unpaired_controls.length?n`<div class="row" data-unpaired-controls><span class="lbl">${e("ללא שיוך")}<span class="muted">${e('מתגי עקיפה של המערכת שלא שויכו לחיישן. מתג שאינו חלק מהאזעקה: "אינו רכיב אזעקה" מחזיר אותו להיות מתג רגיל.')}</span></span></div>
            ${s.unpaired_controls.map(o=>this.renderNotAlarmRow(o.entity_id,!1,t))}`:h}
    </sw-card>`}renderNotAlarmRow(s,t,a){return n`<div class="row" data-not-alarm-row=${s}><span class="lbl"><span class="ltr">${s}</span></span>
      <sw-button size="sm" variant="ghost" data-not-alarm=${s} ?disabled=${a}
        @click=${()=>void this.run(()=>j(s,!t),t?e("הסימון בוטל"):e("סומן כאינו רכיב אזעקה"))}>${t?e("החזר לאזעקה"):e("אינו רכיב אזעקה")}</sw-button></div>`}renderZoneRow(s,t,a,i,r,d){const v=t.bypass?.entity_id??"",o=a?.bypass_entity_id===""?"__none":a?.bypass_entity_id?a.bypass_entity_id:"__auto";return n`<tr data-pair-row=${t.entity_id}>
      <td>${t.name}<div class="ltr">${t.entity_id}</div></td>
      <td><sw-field><select data-pair-select ?disabled=${d} @change=${c=>{const f=c.target.value;this.run(async()=>{if(f==="__auto")return L(t.entity_id);const x={bypass_entity_id:f==="__none"?"":f,panel_entity_id:a?.panel_entity_id??null};try{return await $(t.entity_id,x)}catch(_){if(_ instanceof O&&_.body.code==="not_bypass_like"&&await B({body:e("הישות {v} אינה נראית כמו מתג עקיפה. אחרי השיוך היא תופעל רק ממסך האזעקה ותיעלם מפעולות רגילות ומרוכזות. לשייך בכל זאת?",{v:f})}))return $(t.entity_id,{...x,confirm_not_bypass_like:!0});throw _}},e("השיוך נשמר"))}}>
        <option value="__auto" .selected=${p(this.busy,o==="__auto",t.entity_id)}>${e("אוטומטי{v}",{v:v&&o==="__auto"?` (${v})`:""})}</option>
        <option value="__none" .selected=${p(this.busy,o==="__none",t.entity_id)}>${e("ללא עקיפה")}</option>
        ${i.map(c=>n`<option value=${c.entity_id} .selected=${p(this.busy,o===c.entity_id,t.entity_id)}>${c.entity_id}</option>`)}
      </select></sw-field></td>
      <td>${t.bypass?Z[t.bypass.strategy]??t.bypass.strategy:"—"}</td>
      <td>${r.length>1?n`<sw-field><select data-zone-panel ?disabled=${d} @change=${c=>{const f=c.target.value;this.run(()=>$(t.entity_id,{panel_entity_id:f||null,bypass_entity_id:a?.bypass_entity_id??null}),e("השיוך נשמר"))}}><option value="" .selected=${p(this.busy,t.shared,t.entity_id)}>${e("משותף")}</option>${r.map(c=>n`<option value=${c.entity_id} .selected=${p(this.busy,!t.shared&&c.entity_id===s.entity_id,t.entity_id)}>${c.name}</option>`)}</select></sw-field>`:"—"}</td>
      <td><sw-button size="sm" variant="ghost" data-zone-exclude ?disabled=${d} @click=${()=>void this.run(()=>$(t.entity_id,{excluded:!0}),e("החיישן הוצא מהרשימה"))}>${e("הוצא")}</sw-button></td>
    </tr>`}};w.styles=[z,E,k`
      .panels {
        display: grid;
        gap: 14px;
      }
      table {
        inline-size: 100%;
        border-collapse: collapse;
        font-size: var(--sw-fs-sm);
      }
      th,
      td {
        text-align: start;
        padding: 6px 6px;
        border-block-end: 1px solid var(--sw-border);
        vertical-align: middle;
      }
      th {
        color: var(--sw-text-3);
        font-weight: var(--sw-fw-medium);
        font-size: var(--sw-fs-xs);
      }
      .scroll {
        overflow-x: auto;
      }
      /* POLISH4-WP7 (D16): the pairing table keeps a readable width and scrolls sideways inside its own wrapper (never the page) */
      @media (max-width: 767px) {
        .scroll table {
          min-inline-size: 520px;
        }
        .scroll select {
          min-inline-size: 150px;
        }
      }
    `];l([g({type:Boolean})],w.prototype,"canEdit",2);l([m()],w.prototype,"cfg",2);l([m()],w.prototype,"error",2);l([m()],w.prototype,"message",2);l([m()],w.prototype,"busy",2);l([m()],w.prototype,"codeDraft",2);w=l([S("system-alarm-settings")],w);let u=class extends P{constructor(){super(...arguments),this.bubbleSkin=new A(this),this.userId="",this.canEdit=!1,this.pol=null,this.error="",this.message="",this.busy=!1,this.pin="",this.current=""}get self(){return R.me?.user.id===this.userId}willUpdate(s){s.has("userId")&&(this.pol=null,this.message=this.error=this.pin=this.current="")}updated(s){s.has("userId")&&this.userId&&b()&&this.load()}async load(){const s=this.userId;try{const t=await H(s);if(s!==this.userId)return;this.pol=t,this.error=""}catch(t){if(s!==this.userId)return;this.pol=null,this.error=y(t)}}async run(s,t){const a=this.userId;this.busy=!0,this.message="",this.error="";try{if(await s(),a!==this.userId)return;this.message=t,await this.load()}catch(i){a===this.userId&&(this.error=y(i))}finally{this.busy=!1}}render(){if(!b())return h;if(!this.pol)return this.error?n`<div class="err">${this.error}</div>`:h;const s=this.pol,t=!this.canEdit||this.busy,a=(i,r)=>n`<sw-field><select data-alarm-policy=${i} ?disabled=${t} @change=${d=>void this.run(()=>W(this.userId,{[i]:d.target.value,...this.self&&this.current?{current_pin:this.current}:{}}),e("נשמר"))}>
      <option value="code_required" .selected=${p(this.busy,r==="code_required",this.userId)}>${e("חייב קוד")}</option><option value="no_code" .selected=${p(this.busy,r==="no_code",this.userId)}>${e("ללא קוד")}</option></select></sw-field>`;return n`<div data-alarm-user=${this.userId}>
      ${this.self?n`<div class="row"><span class="lbl">${e("הקוד האישי הנוכחי שלך")}<span class="muted">${e("את המדיניות והקוד של עצמך משנים רק עם הקוד הנוכחי - או שמנהל מערכת אחר משנה אותם.")}</span></span>
            <input type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" aria-label=${e("הקוד האישי הנוכחי")} data-user-pin-current .value=${this.current} @input=${i=>this.current=i.target.value} /></div>`:h}
      <div class="row"><span class="lbl">${e("דריכה")}<span class="muted">${e("ללא קוד: לחיצה אחת, והמערכת שולחת את קוד הלוח השמור")}</span></span>${a("arm_policy",s.arm_policy)}</div>
      <div class="row"><span class="lbl">${e("נטרול ועקיפה")}<span class="muted">${e("עקיפת חיישן הולכת לפי מדיניות הנטרול")}</span></span>${a("disarm_policy",s.disarm_policy)}</div>
      <div class="row"><span class="lbl">${e("קוד אישי")}<span class="muted">${e("{v} · 4–8 ספרות, נשמר כ-hash בלבד",{v:s.pin_set?e("מוגדר{v}{v2}",{v:s.pin_set_at?` · ${I(new Date(s.pin_set_at),{seconds:!0})}`:"",v2:s.pin_set_by?` · ${s.pin_set_by}`:""}):e("לא מוגדר")})}</span></span>
        <span class="inline"><input type="password" inputmode="numeric" autocomplete="new-password" maxlength="8" placeholder=${e("קוד חדש")} aria-label=${e("קוד אישי")} data-user-pin ?disabled=${t} .value=${this.pin} @input=${i=>this.pin=i.target.value} />
          <sw-button size="sm" variant="primary" data-user-pin-save ?disabled=${t||!/^\d{4,8}$/.test(this.pin)} @click=${()=>{const i=this.pin;this.pin="",this.run(()=>M(this.userId,i,this.self&&this.current||void 0),e("הקוד האישי נשמר"))}}>${e("שמירה")}</sw-button>
          ${s.pin_set?n`<sw-button size="sm" variant="ghost" data-user-pin-clear ?disabled=${t} @click=${()=>void this.run(()=>V(this.userId),e("הקוד האישי נמחק"))}>${e("מחיקה")}</sw-button>`:h}</span></div>
      ${this.message?n`<div class="ok" role="status">${this.message}</div>`:h}${this.error?n`<div class="err" role="alert">${this.error}</div>`:h}
    </div>`}};u.styles=[z,E];l([g()],u.prototype,"userId",2);l([g({type:Boolean})],u.prototype,"canEdit",2);l([m()],u.prototype,"pol",2);l([m()],u.prototype,"error",2);l([m()],u.prototype,"message",2);l([m()],u.prototype,"busy",2);l([m()],u.prototype,"pin",2);l([m()],u.prototype,"current",2);u=l([S("system-alarm-user")],u);
