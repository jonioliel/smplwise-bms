import{a as A,K as I,gg as b,b as n,O as u,W as w,c as f,gh as C,gi as D,ah as L,f as N,z as $,b4 as P,gj as y,gk as F,gl as J,gm as x,gn as V,go as _,A as c,gp as Z,eT as k,as as G,ez as H,gq as M,gr as U,am as z,y as m,bg as q,n as T,E as R,o as d,q as S}from"./index-DTdGzeDi.js";import"./sw-chip-DjqK7IVe.js";import{a as K}from"./announcements-S1m57EA9.js";import{l as W}from"./zones-D7J2TR6a.js";import{E as v}from"./events-CMm4u4Oc.js";import"./ring-mark-BGUzF0l7.js";import"./sw-steps-BGqEqUBQ.js";import{b as O}from"./bubble-chrome-IV5u1w58.js";import{I as j}from"./investigate-r5-css-DaWC5BP0.js";import{t as e}from"./investigate-a3hz8Rg8.js";import"./sw-logo-art-PLtEZJxU.js";import"./area-text-opu3TNGN.js";var Y=Object.defineProperty,Q=Object.getOwnPropertyDescriptor,r=(s,i,l,t)=>{for(var a=t>1?void 0:t?Q(i,l):i,p=s.length-1,h;p>=0;p--)(h=s[p])&&(a=(t?h(i,l,a):h(a))||a);return t&&a&&Y(i,l,a),a};const E={"r-1":{icon:"user",bg:"var(--sw-accent-soft)",fg:"var(--sw-accent-text)"},"r-2":{icon:"move",bg:"var(--sw-surface-3)",fg:"var(--sw-text-2)"},"r-3":{icon:"door",bg:"var(--sw-warning-soft)",fg:"var(--sw-warning-text)"},"r-4":{icon:"offline",bg:"var(--sw-danger-soft)",fg:"var(--sw-danger-text)"}},X=[{id:"person-night",label:e("אדם בלילה"),body:{name:e("אדם בלילה"),description:e("זיהוי אדם בשעות הסגירה"),trigger:{types:["person"],sources:[],severity_min:"info"},window:{days:[],from:"22:00",to:"06:00"},cooldown_s:300,actions:[{kind:"notify",message:e("זוהה אדם בשעות הסגירה")}]}},{id:"camera-offline",label:e("מצלמה מנותקת"),body:{name:e("מצלמה מנותקת"),description:e("התראה כשמצלמה יורדת מהרשת"),trigger:{types:["offline"],sources:[],severity_min:"info"},window:{days:[],from:null,to:null},cooldown_s:1800,actions:[{kind:"notify",message:e("מצלמה מנותקת")}]}},{id:"door-after-hours",label:e("דלת נפתחה אחרי שעות"),body:{name:e("דלת נפתחה אחרי שעות"),description:e("פתיחת דלת מחוץ לשעות הפעילות"),trigger:{types:["door"],sources:["ha"],severity_min:"info"},window:{days:[],from:"20:00",to:"07:00"},cooldown_s:600,actions:[{kind:"notify",message:e("דלת נפתחה מחוץ לשעות הפעילות")}]}}];let o=class extends A{constructor(){super(...arguments),this.bubbleSkin=new I(this),this.initialTab="",this.tab="rules",this.rulesForbidden=!1,this.rules=[],this.alerts=[],this.unacked=0,this.meta={types:[],sources:[],days:[]},this.error="",this.busy=!1,this.loading=!1,this.editing=null,this.dry=null,this.dryBusy=!1,this.tree=null,this.cams=[],this.zones=[],this.confirmDelete=null,this.speakAreas=[],this.tz="Asia/Jerusalem"}connectedCallback(){super.connectedCallback(),this.rulesForbidden=u()&&!w("rules.manage"),(this.initialTab==="alerts"||this.rulesForbidden)&&(this.tab=u()?"alerts":"notif"),u()&&this.load()}async load(){this.loading=!0,this.error="";try{const s=Promise.reject(new f(403,{code:"forbidden",user_message:"",retryable:!1,correlation_id:"",details:{}}));s.catch(()=>{});const[i,l]=await Promise.allSettled([this.rulesForbidden?s:C(),D()]);if(l.status==="rejected")throw l.reason;const t=l.value;if(this.alerts=t.alerts,this.unacked=t.unacked,i.status==="rejected"){if(!(i.reason instanceof f&&i.reason.status===403))throw i.reason;this.rulesForbidden=!0,this.tab="alerts";return}const a=i.value;if(this.rules=a.rules,this.meta={types:a.types,sources:a.sources,days:a.days},!this.tree){const[p,h]=await Promise.all([L(),N()]);this.tree=p,this.cams=h.cameras.filter(B=>B.enabled)}}catch(s){this.error=$(s)}finally{this.loading=!1}}fmt(s){return s?P(new Date(s),{timeZone:this.tz}):"—"}get floors(){return(this.tree?.sites??[]).flatMap(s=>(s.buildings??[]).flatMap(i=>(i.floors??[]).map(l=>({id:l.id,name:`${i.name} · ${l.name}`}))))}async run(s){this.busy=!0,this.error="";try{await s(),await this.load()}catch(i){this.error=$(i),i instanceof f&&i.status===409&&await this.load()}finally{this.busy=!1}}openEditor(s){u()&&w("media.announce")&&K().then(i=>this.speakAreas=i.areas).catch(()=>{}),this.dry=null,this.zones=[],s?(this.editing={id:s.id,revision:s.revision,hidden:s.hidden_cameras??0,body:y(s)},s.scope.floor_ids.length===1&&this.loadZones(s.scope.floor_ids[0])):this.editing={id:null,revision:0,hidden:0,body:F()}}async loadZones(s){try{this.zones=(await W(s)).zones}catch{this.zones=[]}}edit(s){if(!this.editing)return;const i=JSON.parse(JSON.stringify(this.editing.body));s(i),this.editing={...this.editing,body:i}}toggleIn(s,i){const l=s.indexOf(i);l>=0?s.splice(l,1):s.push(i)}async dryRun(){if(this.editing){this.dryBusy=!0,this.error="";try{this.dry=await J(this.editing.body,24,this.editing.id)}catch(s){this.error=$(s)}finally{this.dryBusy=!1}}}save(){const s=this.editing;!s||!s.body.name.trim()||this.run(async()=>{s.id?await x(s.id,{...s.body,revision:s.revision}):await V(s.body),this.editing=null,this.dry=null})}hiddenText(s){return s===1?e("מצלמה נוספת שאינה פתוחה לך"):e("{n} מצלמות נוספות שאינן פתוחות לך",{n:s})}summary(s){const i=s.hidden_cameras??0,l=s.trigger.types.length?s.trigger.types.map(p=>v[p]??p).join(", "):e("כל הסוגים"),t=s.scope.floor_ids.length||s.scope.zone_ids.length||s.scope.camera_ids.length||s.scope.building_ids.length||s.scope.site_ids.length||i?[s.scope.floor_ids.length?e("{n} קומות",{n:s.scope.floor_ids.length}):"",s.scope.zone_ids.length?e("{n} אזורים",{n:s.scope.zone_ids.length}):"",s.scope.camera_ids.length?e("{n} מצלמות",{n:s.scope.camera_ids.length}):"",i?this.hiddenText(i):""].filter(Boolean).join(" · "):e("כל המתקן"),a=s.window.from||s.window.to||s.window.days.length?`${s.window.days.map(p=>_[p]??p).join("")||e("כל יום")} ${s.window.from??"00:00"}–${s.window.to??"24:00"}`:e("תמיד");return`${l} · ${t} · ${a} · ${e("השהיה {n} שנ׳",{n:s.cooldown_s})} · ${s.owner==="ha"?e("בבעלות תשתית המערכת ({id})",{id:s.ha_automation_id??""}):e("התראה במערכת")}`}renderEditor(){const s=this.editing;if(!s)return c;const i=s.body,l=this.dry;return n`<sw-dialog open heading=${s.id?e("עריכת חוק"):e("חוק חדש")} subheading=${e("מפעיל → היקף → חלון זמן → השהיה → התראה במערכת · הרצה יבשה לפני שמירה")} data-rule-dialog @close=${()=>this.editing=null}>
      ${this.error?n`<div class="err">${this.error}</div>`:c}
      ${s.id?c:n`<sw-field label=${e("תבניות (ממלאות את הטופס; אפשר לשנות אחר כך)")}><div class="chips">${X.map(t=>n`<sw-chip data-rule-template=${t.id} @click=${()=>this.edit(a=>Object.assign(a,JSON.parse(JSON.stringify(t.body))))}>${t.label}</sw-chip>`)}</div></sw-field>`}
      <sw-field label=${e("שם")}><input data-rule-name .value=${i.name} @input=${t=>this.edit(a=>a.name=t.target.value)} /></sw-field>
      <sw-field label=${e("סוגי אירועים (ריק = הכל)")}><div class="chips">${this.meta.types.map(t=>n`<sw-chip data-rule-type=${t} ?selected=${i.trigger.types.includes(t)} @click=${()=>this.edit(a=>this.toggleIn(a.trigger.types,t))}>${v[t]??t}</sw-chip>`)}</div></sw-field>
      <sw-field label=${e("מקורות (ריק = הכל)")}><div class="chips">${this.meta.sources.map(t=>n`<sw-chip ?selected=${i.trigger.sources.includes(t)} @click=${()=>this.edit(a=>this.toggleIn(a.trigger.sources,t))}>${Z[t]??t}</sw-chip>`)}</div></sw-field>
      <div class="two">
        <sw-field label=${e("חומרה מינימלית")}><select @change=${t=>this.edit(a=>a.trigger.severity_min=t.target.value)}>${["info","alert","critical"].map(t=>n`<option value=${t} ?selected=${i.trigger.severity_min===t}>${t==="info"?e("מידע"):t==="alert"?e("התראה"):e("קריטי")}</option>`)}</select></sw-field>
        <sw-field label=${e("השהיה בין התראות (שניות)")}><input type="number" min="0" max="86400" data-rule-cooldown .value=${String(i.cooldown_s)} @input=${t=>this.edit(a=>a.cooldown_s=Math.max(0,Number(t.target.value)||0))} /></sw-field>
      </div>
      <sw-field label=${e("היקף: קומות (ריק = כל המתקן)")}><div class="chips">${this.floors.map(t=>n`<sw-chip data-rule-floor=${t.id} ?selected=${i.scope.floor_ids.includes(t.id)} @click=${()=>{this.edit(p=>this.toggleIn(p.scope.floor_ids,t.id));const a=this.editing?.body.scope.floor_ids??[];a.length===1?this.loadZones(a[0]):this.zones=[]}}>${t.name}</sw-chip>`)}</div></sw-field>
      ${this.zones.length?n`<sw-field label=${e("חדרים / אזורים בקומה שנבחרה")}><div class="chips">${this.zones.map(t=>n`<sw-chip ?selected=${i.scope.zone_ids.includes(t.id)} @click=${()=>this.edit(a=>this.toggleIn(a.scope.zone_ids,t.id))}>${t.name}</sw-chip>`)}</div></sw-field>`:c}
      <sw-field label=${e("מצלמות ספציפיות (לא חובה)")}><div class="chips">${this.cams.map(t=>n`<sw-chip ?selected=${i.scope.camera_ids.includes(t.id)} @click=${()=>this.edit(a=>this.toggleIn(a.scope.camera_ids,t.id))}>${t.name}</sw-chip>`)}</div>${s.hidden?n`<div class="hint" data-rule-hidden-cameras>${this.hiddenText(s.hidden)} · ${e("שמירת החוק לא תשנה זאת")}</div>`:c}</sw-field>
      <sw-field label=${e("ימים (ריק = כל יום)")}><div class="chips">${this.meta.days.map(t=>n`<sw-chip ?selected=${i.window.days.includes(t)} @click=${()=>this.edit(a=>this.toggleIn(a.window.days,t))}>${_[t]??t}</sw-chip>`)}</div></sw-field>
      <div class="two">
        <sw-field label=${e("משעה (זמן האתר)")}><input type="time" lang=${k()} data-ltr .value=${i.window.from??""} @change=${t=>this.edit(a=>a.window.from=t.target.value||null)} /></sw-field>
        <sw-field label=${e("עד שעה")}><input type="time" lang=${k()} data-ltr .value=${i.window.to??""} @change=${t=>this.edit(a=>a.window.to=t.target.value||null)} /></sw-field>
      </div>
      <div class="two">
        <sw-field label=${e("פעולה")}><select data-rule-action-kind @change=${t=>this.edit(a=>a.actions=[{...a.actions[0]??{message:""},kind:t.target.value}])}>
          <option value="notify" ?selected=${(i.actions[0]?.kind??"notify")==="notify"}>${e("התראה במערכת")}</option><option value="ha_notify" ?selected=${i.actions[0]?.kind==="ha_notify"}>${e("התראה דרך תשתית המערכת (notify)")}</option>
          ${w("media.announce")||i.actions[0]?.kind==="announce"?n`<option value="announce" ?selected=${i.actions[0]?.kind==="announce"}>${e("הכרזה קולית")}</option>`:c}
        </select></sw-field>
        ${i.actions[0]?.kind==="announce"?n`<sw-field label=${e("חדר להכרזה")}><select data-rule-announce-room @change=${t=>this.edit(a=>a.actions=[{...a.actions[0],scope:"area",ref:t.target.value}])}>
              <option value="" ?selected=${!i.actions[0]?.ref}>—</option>${this.speakAreas.map(t=>n`<option value=${t.area_id} ?selected=${i.actions[0]?.ref===t.area_id}>${[t.floor_name,t.name].filter(Boolean).join(" · ")}</option>`)}</select></sw-field>`:c}
        ${i.actions[0]?.kind==="ha_notify"?n`<sw-field label=${e("שירות notify בתשתית המערכת (למשל mobile_app_phone)")}><input data-ltr data-rule-service placeholder="mobile_app_phone" .value=${i.actions[0]?.service??""} @input=${t=>this.edit(a=>a.actions=[{...a.actions[0],service:t.target.value.trim()}])} /></sw-field>`:c}
      </div>
      <sw-field label=${e("הודעת ההתראה")}><input data-rule-message .value=${i.actions[0]?.message??""} @input=${t=>this.edit(a=>a.actions=[{...a.actions[0]??{kind:"notify"},message:t.target.value}])} /></sw-field>
      ${i.actions[0]?.kind==="ha_notify"?n`<div class="hint">${e('התראה דרך תשתית המערכת דורשת את ההרשאה הרגישה "חוקים: התראה דרך תשתית המערכת" (תפקיד מותאם). ההודעה נשלחת ל־notify.<שירות> עם הכותרת Arx.')}</div>`:c}
      <div class="two">
        <sw-field label=${e("בעלות")}><select @change=${t=>this.edit(a=>a.owner=t.target.value)}><option value="local" ?selected=${i.owner==="local"}>${e("מקומי (המערכת מפעילה)")}</option><option value="ha" ?selected=${i.owner==="ha"}>${e("תשתית המערכת (הפניה בלבד)")}</option></select></sw-field>
        ${i.owner==="ha"?n`<sw-field label=${e("מזהה אוטומציה בתשתית המערכת")}><input .value=${i.ha_automation_id??""} @input=${t=>this.edit(a=>a.ha_automation_id=t.target.value||null)} /></sw-field>`:n`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${e("פעיל")} .checked=${i.enabled} @change=${t=>this.edit(a=>a.enabled=G(t))}></sw-toggle> ${e("פעיל")}</label>`}
      </div>
      <div class="hint">${e("הפעולה היחידה בפיילוט: התראה במערכת. אין פקודות למכשירים ואין webhooks; התראה אינה אירוע ולכן חוק לא יכול להזין את עצמו. חוק בבעלות תשתית המערכת אינו מופעל כאן (בעלים אחד לכל אוטומציה).")}</div>
      <div class="dryhead"><sw-button size="sm" icon="refresh" data-rule-dryrun ?disabled=${this.dryBusy} @click=${()=>this.dryRun()}>${this.dryBusy?e("מריץ…"):e("הרצה יבשה על 24 שעות")}</sw-button>${l?n`<span class="hint" data-dryrun-result>${e("{n} אירועים נבדקו",{n:l.evaluated})} · ${H(l.would_fire.length,e("התראות היו נוצרות"),t=>n`<strong>${t}</strong>`)} · ${e("{n} נחסמו בהשהיה",{n:l.suppressed.length})} · ${e("{n} לא תאמו",{n:l.not_matched})}</span>`:c}</div>
      ${l?n`<div class="dry">${[...l.would_fire.map(t=>({...t,fire:!0})),...l.suppressed.map(t=>({...t,fire:!1}))].sort((t,a)=>t.occurred_at.localeCompare(a.occurred_at)).slice(0,40).map(t=>n`<div class="dryrow" data-dryrun-row data-fire=${t.fire?"true":"false"}><span class="ltr">${this.fmt(t.occurred_at)}</span><span>${v[t.type]??t.type} · ${t.camera_name??"—"}</span><span class="hint">${t.fire?t.reasons.join(" · "):e("נחסם: {reason}",{reason:t.suppressed??""})}</span></div>`)}${l.would_fire.length+l.suppressed.length>40?n`<div class="hint">${e("מוצגות 40 הראשונות")}</div>`:c}<div class="hint">${l.note}</div></div>`:c}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.editing=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="check" data-rule-save ?disabled=${this.busy||!i.name.trim()} @click=${()=>this.save()}>${s.id?e("שמירה"):e("צור חוק")}</sw-button>
    </sw-dialog>`}renderApi(){return this.error&&!this.rules.length&&!this.editing?n`<sw-page heading=${e("התראות וחוקי אוטומציה")}><sw-state-panel state="error" hint=${this.error} actionLabel=${e("נסה שוב")} @action=${()=>this.load()}></sw-state-panel></sw-page>`:n`
      <sw-page heading=${e("התראות וחוקי אוטומציה")} subheading=${e("מפעיל → היקף → חלון זמן → השהיה → התראה במערכת · הרצה יבשה לפני הפעלה · אין פקודות למכשירים")}>
        ${this.rulesForbidden?c:n`<sw-button slot="actions" variant="primary" icon="plus" data-rule-new @click=${()=>this.openEditor()}>${e("חוק חדש")}</sw-button>`}
        <sw-tabs .items=${this.rulesForbidden?[{id:"alerts",label:e("התראות"),count:this.unacked}]:[{id:"rules",label:e("חוקים"),count:this.rules.length},{id:"alerts",label:e("התראות"),count:this.unacked}]} .active=${this.tab} @change=${s=>this.tab=s.detail.id}></sw-tabs>
        ${this.error&&!this.editing?n`<div class="err">${this.error}</div>`:c}
        ${this.tab==="rules"?this.loading&&!this.rules.length?n`<sw-state-panel state="loading"></sw-state-panel>`:this.rules.length?n`<sw-card class="rulecard list"><div class="list">${this.rules.map(s=>n`<div class="rule" data-rule-row data-rule-id=${s.id} style="--bg:var(--sw-accent-soft);--fg:var(--sw-accent-text)">
                    <div class="ic"><sw-icon name=${s.owner==="ha"?"home":"bell"} size=${16}></sw-icon></div>
                    <div class="txt"><b>${s.name}</b><small>${this.summary(s)}</small><small>${e("התראות: {open} פתוחות מתוך {total}",{open:s.alerts.open,total:s.alerts.total})} · ${e("שונה על ידי {user}",{user:s.updated_by_username??s.created_by_username??"—"})} ${this.fmt(s.updated_at)}</small><shift-ring-mark key=${`rule:${s.id}`} name=${s.name}></shift-ring-mark></div>
                    <span class="last">${e("הופעל:")} ${s.last_fired_at?this.fmt(s.last_fired_at):"—"}</span>
                    <sw-toggle controlled ?checked=${s.enabled} ?disabled=${this.busy||s.owner==="ha"} labelHidden label=${e("פעיל")} data-rule-toggle @change=${i=>void this.run(async()=>{await x(s.id,{...y(s),enabled:i.detail.checked,revision:s.revision})})}></sw-toggle>
                    <sw-button size="sm" data-rule-edit @click=${()=>this.openEditor(s)}>${e("עריכה")}</sw-button>
                    <sw-button variant="ghost" size="sm" iconOnly icon="trash" label=${e("מחיקה")} data-rule-delete @click=${()=>this.confirmDelete=s}></sw-button>
                  </div>`)}</div></sw-card>`:n`<sw-state-panel icon="rule" state="empty" heading=${e("אין חוקים עדיין")} hint=${e("חוק בודק אירועים שכבר נשמרו ומייצר התראה במערכת; הרץ הרצה יבשה לפני שמירה.")}></sw-state-panel>`:this.alerts.length?n`<sw-card class="rulecard list"><div class="list">${this.alerts.map(s=>n`<div class="rule" data-alert-row data-acked=${s.acked_at?"true":"false"} style="--bg:${s.acked_at?"var(--sw-offline-soft)":"var(--sw-warning-soft)"};--fg:${s.acked_at?"var(--sw-offline-text)":"var(--sw-warning-text)"}">
                  <div class="ic"><sw-icon name="bell" size=${16}></sw-icon></div>
                  <div class="txt"><b>${s.message||s.rule_name}</b><small>${s.rule_name} · ${s.camera_id?e("מצלמה {id}",{id:s.camera_id}):s.entity_id??""} · <span class="ltr">${this.fmt(s.fired_at)}</span></small><small>${s.reasons.join(" · ")}</small></div>
                  <a href=${`#/investigate/events/${s.event_id}`}><sw-button size="sm" variant="ghost" icon="bell">${e("לאירוע")}</sw-button></a>
                  ${s.acked_at?n`<span class="last">${e("טופל")} · ${s.acked_by_username??""}</span>`:w("events.ack")?n`<sw-button size="sm" icon="check" data-alert-ack ?disabled=${this.busy} @click=${()=>void this.run(async()=>{await M(s.id)})}>${e("סמן כטופל")}</sw-button>`:c}
                </div>`)}</div></sw-card>`:n`<sw-state-panel icon="rule" state="empty" heading=${e("אין התראות")} hint=${e("התראות נוצרות כשאירוע חדש תואם חוק פעיל.")}></sw-state-panel>`}
        ${this.renderEditor()}
        ${this.confirmDelete?n`<sw-dialog open heading=${e("מחיקת חוק")} subheading=${this.confirmDelete.name} @close=${()=>this.confirmDelete=null}>
              <div class="hint">${e("ההתראות של החוק יימחקו יחד איתו; האירועים עצמם נשארים.")}</div>
              <sw-button slot="footer" variant="ghost" @click=${()=>this.confirmDelete=null}>${e("ביטול")}</sw-button>
              <sw-button slot="footer" variant="danger" icon="trash" data-rule-delete-confirm @click=${()=>{const s=this.confirmDelete;this.confirmDelete=null,this.run(async()=>{await U(s.id)})}}>${e("מחק")}</sw-button>
            </sw-dialog>`:c}
      </sw-page>
    `}render(){return u()?this.renderApi():n`
      <sw-page heading=${e("התראות וחוקי אוטומציה")} subheading=${e("מפעיל → היקף → תנאים → פעולה · בדיקה יבשה לפני הפעלה · נתוני הדגמה")}>
        <sw-button slot="actions" variant="primary" icon="plus" @click=${()=>z("/investigate/rules/new")}>${e("חוק חדש")}</sw-button>
        <sw-tabs .items=${[{id:"rules",label:e("חוקים"),count:b.length},{id:"notif",label:e("התראות")},{id:"sched",label:e("לוחות זמנים")},{id:"trig",label:m("videoCopy.triggers")}]} .active=${this.tab} @change=${s=>this.tab=s.detail.id}></sw-tabs>
        ${this.tab==="rules"?n`<sw-card class="rulecard list"><div class="list">
              ${b.map(s=>{const i=E[s.id]??E["r-1"];return n`<div class="rule" ?data-off=${!s.enabled} style="--bg:${i.bg};--fg:${i.fg}">
                  <div class="ic"><sw-icon .name=${i.icon} size=${18}></sw-icon></div>
                  <div class="txt"><b>${s.name}</b><small>${s.trigger} · ${s.scope} · ${s.action}</small></div>
                  <span class="last">${e("הופעל:")} ${s.last}</span>
                  <sw-toggle ?checked=${s.enabled} labelHidden label=${`${e("פעיל")} · ${s.name}`}></sw-toggle>
                  <sw-button size="sm" @click=${()=>z(`/investigate/rules/${s.id}`)}>${e("עריכה")}</sw-button>
                  <sw-button variant="ghost" size="sm" iconOnly icon="more" label=${e("עוד")}></sw-button>
                </div>`})}
            </div></sw-card>`:n`<sw-card><div class="empty">${this.tab==="notif"?e("ערוצי התראה: Push דרך תשתית המערכת, מייל (Beta). ההגדרה מגיעה עם T063."):this.tab==="sched"?m("videoCopy.schedEmpty"):m("videoCopy.triggersEmpty")}</div></sw-card>`}
      </sw-page>
    `}};o.styles=[T`
    .list {
      display: flex;
      flex-direction: column;
      gap: 0;
      max-inline-size: 860px;
    }
    sw-card.rulecard {
      --sw-card-pad: 10px;
      max-inline-size: 860px;
    }
    /* R5-INVESTIGATE-297: a rule is one row - a well inside the hero list card (the sw-card of before put the slotted children in a
       block, so 60 % of a 130 px card was empty and the toggle fell under the text) */
    .rulecard {
      padding: 10px;
    }
    .rule {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 10px 14px;
      min-block-size: 64px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      transition: transform var(--sw-t-press) var(--sw-ease-out), background-color var(--sw-t-fast) var(--sw-ease);
    }
    .rule + .rule {
      margin-block-start: 6px;
    }
    @media (hover: hover) and (pointer: fine) {
      .rule:hover {
        background: var(--sw-surface-3);
      }
    }
    .rule:active {
      transform: scale(var(--sw-press-scale));
    }
    @media (prefers-reduced-motion: reduce) {
      .rule {
        transition: none;
      }
      .rule:active {
        transform: none;
      }
    }
    .rule[data-off] {
      color: var(--sw-text-3);
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 42px;
      block-size: 42px;
      border-radius: 50%;
      background: var(--bg);
      color: var(--fg);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--fg) 22%, transparent);
      flex-shrink: 0;
    }
    .txt {
      flex: 1;
      min-inline-size: 0;
    }
    .txt b {
      display: block;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-lg);
      color: var(--sw-heading);
      line-height: 1.25;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .txt small {
      display: block;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .last {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }
    /* R5-INVESTIGATE-297 loop 2 (break-ui, 390 px): a rule name is what identifies it, so on the phone it wraps to two lines instead
       of "רכב באזור ..." after three words; the detail keeps one line */
    @media (max-width: 767px) {
      .txt b {
        white-space: normal;
        overflow-wrap: anywhere;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
      }
    }
    .empty {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      padding: 24px;
      text-align: center;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-sm);
    }
    .chk {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      align-self: end;
      padding-block-end: 8px;
    }
    .dryhead {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dry {
      display: flex;
      flex-direction: column;
      max-block-size: 220px;
      overflow: auto;
    }
    .dryrow {
      display: grid;
      grid-template-columns: 110px minmax(0, 1fr) minmax(0, 1.4fr);
      gap: 8px;
      padding: 4px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
    }
    .dryrow[data-fire='false'] {
      color: var(--sw-text-3);
    }
    ${q}
    @media (max-width: 767px) {
      .last {
        display: none;
      }
      .two {
        grid-template-columns: 1fr;
      }
    }
  `,O,j];r([R()],o.prototype,"initialTab",2);r([d()],o.prototype,"tab",2);r([d()],o.prototype,"rulesForbidden",2);r([d()],o.prototype,"rules",2);r([d()],o.prototype,"alerts",2);r([d()],o.prototype,"unacked",2);r([d()],o.prototype,"meta",2);r([d()],o.prototype,"error",2);r([d()],o.prototype,"busy",2);r([d()],o.prototype,"loading",2);r([d()],o.prototype,"editing",2);r([d()],o.prototype,"dry",2);r([d()],o.prototype,"dryBusy",2);r([d()],o.prototype,"tree",2);r([d()],o.prototype,"cams",2);r([d()],o.prototype,"zones",2);r([d()],o.prototype,"confirmDelete",2);r([d()],o.prototype,"speakAreas",2);o=r([S("investigate-rules")],o);let g=class extends A{constructor(){super(...arguments),this.bubbleSkin=new I(this),this.ruleId="r-1"}render(){const s=b.find(i=>i.id===this.ruleId)??{name:e("חוק חדש"),trigger:e("זיהוי אדם"),scope:e("חוץ"),action:e("התראה")};return n`
      <sw-page heading=${s.name} subheading=${e("עורך חוק · גרסה 2 · נתוני הדגמה")} crumbs=${`${e("אירועים")} | ${e("חוקים והתראות")}`}>
        <sw-button slot="actions" icon="play">${e("בדיקה יבשה")}</sw-button>
        <sw-button slot="actions" variant="primary" icon="check">${e("שמירה")}</sw-button>
        <sw-steps .steps=${[e("מפעיל"),e("היקף"),e("תנאים"),e("פעולה")]} .current=${1}></sw-steps>
        <div class="layout">
          <div class="stack">
            <sw-card heading=${e("מפעיל")}>
              <div class="two">
                <sw-field label=${e("מקור")}><select><option>${e("אירוע מקליט")}</option><option>${e("שינוי התקן")}</option></select></sw-field>
                <sw-field label=${e("סוג")}><select><option>${s.trigger}</option><option>${e("זיהוי רכב")}</option><option>${e("תנועה")}</option></select></sw-field>
              </div>
            </sw-card>
            <sw-card heading=${e("היקף")}>
              <div class="two">
                <sw-field label=${e("היקף")}><select><option>${s.scope}</option><option>${e("כל האתר")}</option></select></sw-field>
                <sw-field label=${e("לוח זמנים (זמן האתר)")}><input value="22:00–06:00" data-ltr /></sw-field>
              </div>
            </sw-card>
            <sw-card heading=${e("תנאים")}>
              <sw-field label=${e("חלון סמיכות")}><input value=${e("90 שניות")} /></sw-field>
              <div class="hint">${e("״אירועים סמוכים בזמן ובאזור״, לא הוכחה סיבתית. החלון מתחשב באיחור שעון ובזמן קליטה.")}</div>
            </sw-card>
            <sw-card heading=${e("פעולה")}>
              <div class="two">
                <sw-field label=${e("פעולה")}><select><option>${s.action}</option><option>${e("Push דרך תשתית המערכת")}</option><option>${e("פתיחת תצוגת מצלמות")}</option></select></sw-field>
                <sw-field label="Cooldown"><input value=${e("5 דקות")} /></sw-field>
              </div>
              <div class="hint">${e("פתיחת נעילה וניטרול אזעקה אינם מופעלים על סמך תוצאת זיהוי. שליטה אוטומטית מופעלת רק בבחירה מפורשת, לפי רשימת התקנים מאושרים.")}</div>
            </sw-card>
          </div>
          <div class="stack">
            <sw-card heading=${e("בדיקה יבשה על 24 שעות")}>
              <div class="dry" data-fire><span>${e("10:14 · כניסה ראשית")}</span><sw-badge filled kind="live" label=${e("היה מפעיל")}></sw-badge></div>
              <div class="dry"><span>${e("09:42 · חצר")}</span><sw-badge filled kind="unknown" label=${e("מחוץ ללוח הזמנים")}></sw-badge></div>
              <div class="dry" data-fire><span>${e("אתמול 23:10 · לובי")}</span><sw-badge filled kind="live" label=${e("היה מפעיל")}></sw-badge></div>
              <div class="hint" style="margin-block-start:8px">${e("2 הפעלות · 0 כפילויות · מזהה קישור לכל אירוע · מניעת לולאה: פעולה שיצרה אירוע לא מפעילה את אותו חוק.")}</div>
            </sw-card>
          </div>
        </div>
      </sw-page>
    `}};g.styles=[T`
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    /* R5-INVESTIGATE-297: a dry-run hit is a well with a filled verdict */
    .dry {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      padding: 9px 12px;
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
    }
    .dry + .dry {
      margin-block-start: 6px;
    }
    .dry[data-fire] {
      background: var(--sw-success-soft);
    }
    @media (max-width: 1023px) {
      .layout {
        grid-template-columns: 1fr;
      }
    }
  `,O,j];r([R()],g.prototype,"ruleId",2);g=r([S("investigate-rule-editor")],g);export{g as InvestigateRuleEditor,o as InvestigateRules};
