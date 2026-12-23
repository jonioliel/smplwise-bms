import{bl as S,cj as j,J as $,bh as O,bj as B,bi as T,bk as L,a as D,n_ as H,f5 as N,z as g,c as A,A as p,b as n,lR as y,u as R,n as q,o as c,q as C}from"./index-UZF2dixE.js";import{l as v}from"./live-43g7JW_s.js";import{n as U}from"./logic-C4yb8Vm-.js";import{a as W,u as x}from"./unit-name-CbKp7hrk.js";import"./sw-logo-art-PLtEZJxU.js";const k=s=>encodeURIComponent(s),K=s=>S(`tenants/messages/compose${j({building_id:s})}`),J=s=>$("tenants/messages/preview",s),Y=(s,e,a)=>$("tenants/messages",{...s,token:e,confirm:a}),F=(s,e=0,a=8)=>S(`tenants/messages${j({building_id:s,offset:e,limit:a})}`),G=s=>S(`tenants/messages/${k(s)}`),I=(s,e)=>$(`tenants/messages/${k(s)}/withdraw`,{revision:e}),Q=s=>$(`tenants/messages/${k(s)}/remind/preview`,{}),V=(s,e,a)=>$(`tenants/messages/${k(s)}/remind`,{revision:e,token:a}),_={title:"הודעות ל{people}",sentList:"הודעות שנשלחו",loadError:"לא ניתן לטעון את הנתונים",retry:"נסה שוב",noBuildings:"אין בניין שמותר לך לשלוח אליו הודעות",noBuildingsHint:"שליחת הודעות דורשת הרשאה על הבניין",building:"בניין",steps:"שלב","step.who":"למי","step.what":"מה","step.preview":"מי יקבל",who:"למי שולחים",chosen:"{n} {units} נבחרו",chosenAll:"כל הבניין",rules:"בחירה מהירה","rule.all":"כולם","rule.owners":"בעלים","rule.tenants":"שוכרים","rule.committee":"הוועד","rule.business":"עסקים","rule.without_app":"בלי אפליקציה",pictureHint:"לחיצה על קומה או על יחידה מצמצמת את הקהל. בלי בחירה ההודעה הולכת לכל הבניין.",floor:"קומה {name}",floorPick:"בחירת כל קומה {name}",clearPick:"ניקוי הבחירה",floorsPage:"קומות {from}–{to} מתוך {n}",floorsUp:"הקומות שמעל",floorsDown:"הקומות שמתחת",noUnits:"עדיין לא הוגדרו {units} בבניין הזה",what:"מה שולחים",templates:"תבניות",subject:"כותרת",body:"תוכן ההודעה",urgent:"דחוף",urgentHint:"וואטסאפ לכל מי שנתן הסכמה, מחוץ לחלק הרגיל",urgentNo:"הודעה דחופה שולחת הנהלת הבניין",channels:"ערוצים",app:"אפליקציית הדיירים",appHint:"כל הודעה מגיעה לאפליקציה ונשמרת שם",always:"תמיד",board:"לוחות ההודעות בבניין",boardHint:"{n} לוחות · מוצג {days} ימים",boardNone:"אין לבניין הזה לוח הודעות",boardOff:"מודול לוח ההודעות כבוי",boardDays:"כמה ימים בלוח",days:"{n} ימים",whatsapp:"וואטסאפ","wa.unpaired_or_urgent":"למי שאין אפליקציה, ולכולם כשדחוף · רק למי שנתן הסכמה","wa.always":"לכל מי שנתן הסכמה","wa.never":"כבוי בהגדרות","wa.unmapped":"לא הוגדר מספר וואטסאפ",preview:"מי יקבל",people:"{people}",inUnits:"ב-{n} {units}",meter:"{app} באפליקציה, {wa} בוואטסאפ, {none} לא יקבלו",inApp:"{n} באפליקציה",byWa:"{n} בוואטסאפ",notReached:"{n} לא יקבלו",waLine:"{n} הודעות בוואטסאפ · {time}",waShare:"במספר המשותף, בחלק של הודעות ל{people}: {pct}%",waUrgent:"דחוף: מחוץ לחלק הרגיל, בתוך התקרה של המספר",waLate:"ייתכן שחלק מהודעות הוואטסאפ ימתינו זמן רב או יידחו בגלל התקרה הכוללת. אחרי השליחה רואים כאן מה נשלח ומה נדחה.",waNoTime:"אי אפשר להעריך זמן כרגע","time.now":"מיד","time.min":"כ-{n} דקות","time.hour":"כ-{n} שעות","time.day":"יותר מיום",onBoard:"גם ב-{n} לוחות בבניין",missTitle:"לא יקבלו:",missPerson:"{name}, {unit}",missMore:"ועוד {n}",siteBoards:"גם ב-{n} לוחות של כל המתחם","why.no_phone":"אין מספר טלפון","why.no_consent":"אין הסכמה לוואטסאפ","why.marketing_consent":"אין הסכמה לפרסום","why.whatsapp_off":"בלי אפליקציה והוואטסאפ כבוי","why.whatsapp_unavailable":"לא הוגדר מספר וואטסאפ","why.whatsapp_pending":"הוואטסאפ של ההודעה עוד בדרך","why.whatsapp_limit":"כבר קיבלו את ההודעה ותזכורת בוואטסאפ",looks:"כך זה נראה באפליקציה",noSubject:"ללא כותרת","from.management":"הנהלת הבניין","from.committee":"הוועד",send:"שליחה ל-{n} {people}",sendConfirm:"כן, לשלוח ל-{n}",cancel:"ביטול",sending:"שולח…",sent:"ההודעה נשלחה ל-{n} {people}",sentDetail:"{app} באפליקציה · {wa} בתור הוואטסאפ",sentBoard:"מוצגת בלוח",newMessage:"הודעה חדשה",changed:"מי שיקבל את ההודעה השתנה. זו התצוגה המעודכנת, יש לשלוח שוב.",nobody:"אין אף אחד בקהל שנבחר",needTitle:"יש לכתוב כותרת",previewError:"לא ניתן לחשב את התצוגה המקדימה",sentEmpty:"עדיין לא נשלחו הודעות לבניין הזה",sentAt:"נשלחה {when}",readOf:"{read}/{n} קראו",withdrawn:"נמשכה",page:"{from}–{to} מתוך {n}",prev:"הקודמות",next:"הבאות",back:"חזרה לרשימה",delivered:"הגיעו לאפליקציה",read:"קראו",receiptsOff:"אישורי קריאה כבויים בהגדרות",receiptsSmall:"בקהל של פחות משלושה אנשים ספירות הקריאה מוסתרות","wa.state.queued":"בתור","wa.state.sent":"נשלחו","wa.state.refused":"נדחו","wa.state.not_sent":"לא נשלחו","wa.state.unknown":"לא ידוע","wa.state.undelivered":"לא נמסרו","wa.state.cancelled":"בוטלו","wa.state.interrupted":"נקטעו",refusedWhy:"סיבות: {why}","wa.why.allowance":"מכסת הוואטסאפ של הדיירים נוצלה","wa.why.recipient_cap":"נשלחו לנמען יותר מדי הודעות","wa.why.share":"חלק הוואטסאפ של הדיירים מלא","wa.why.rate_limited":"קצב השליחה מוגבל","wa.why.deadline":"הזמן לשליחה עבר","wa.why.expired":"ההודעה פגה לפני שנשלחה","wa.why.provider_refused":"שירות הוואטסאפ דחה","wa.why.unknown_outcome":"לא ידוע אם נשלחה","wa.why.queue_full":"תור השליחה מלא","wa.why.stopped":"השליחה הופסקה","wa.why.interrupted":"השליחה נקטעה","wa.why.withdrawn":"ההודעה בוטלה","wa.why.channel_unavailable":"לא הוגדר מספר וואטסאפ","wa.why.channel_down":"חיבור הוואטסאפ לא פעיל","wa.why.no_phone":"אין מספר טלפון","wa.why.no_consent":"אין הסכמה לוואטסאפ","wa.why.marketing_consent":"אין הסכמה לפרסום","wa.why.no_card":"הכרטיס אינו פעיל","wa.why.module_off":"קשרי דיירים כבוי","wa.why.other":"סיבה אחרת",recipients:"מי קיבל","reach.app":"אפליקציה","reach.whatsapp":"וואטסאפ","reach.app_whatsapp":"אפליקציה ווואטסאפ","reach.none":"לא קיבל",readYes:"קרא",readNo:"לא קרא",withdraw:"משיכת ההודעה",withdrawConfirm:"כן, למשוך",withdrawHint:"ההודעה תוסר מהאפליקציה ומהלוח, והודעות וואטסאפ שעוד לא יצאו יבוטלו",remind:"תזכורת למי שלא קרא",remindConfirm:"כן, לשלוח תזכורת ל-{n}",remindLine:"{n} לא קראו · {app} באפליקציה · {wa} בוואטסאפ",remindLeft:"נשארו {n} תזכורות",remindNone:"כולם קראו",remindNobody:"כרגע התזכורת לא תגיע לאף אחד",remindMiss:"לא יקבלו תזכורת: {why}",done:"בוצע"},M=T("en","i18n/tenants-messages","en"),X={he:_,en:M};function t(s,e,a=B(["en"])){return O(X[a][s]??_[s]??s,e)}function b(s,e){return s in _?t(s,e):s}L("i18n/tenants-messages",{he:_,en:M});var Z=Object.defineProperty,ss=Object.getOwnPropertyDescriptor,d=(s,e,a,i)=>{for(var r=i>1?void 0:i?ss(e,a):e,w=s.length-1,o;w>=0;w--)(o=s[w])&&(r=(i?o(e,a,r):o(r))||r);return i&&r&&Z(e,a,r),r};const ts=4,f=8,m=8,es=350,as=[1,3,7,14];function is(s){const e=`wa.why.${s}`,a=b(e);return a===e?t("wa.why.other"):a}function ns(s){return s===null?t("waNoTime"):s<=1?t("time.now"):s<60?t("time.min",{n:s}):s<=1440?t("time.hour",{n:Math.ceil(s/60)}):t("time.day")}function z(s,e,a){const i=new Set;for(const r of s)for(const w of r.units)(e.has(r.id)||a.has(w.id))&&i.add(w.id);return i}let l=class extends D{constructor(){super(...arguments),this.compose=null,this.error="",this.rule="all",this.floorSel=new Set,this.unitSel=new Set,this.floorPage=0,this.subject="",this.body="",this.template="",this.urgent=!1,this.board=!1,this.boardDays=7,this.siteBoards=!1,this.wa=!0,this.step="who",this.preview=null,this.previewKey="",this.previewError="",this.sendState="idle",this.notice="",this.result=null,this.history=!1,this.list=null,this.listTotal=0,this.listOffset=0,this.detail=null,this.recPage=0,this.remind=null,this.act="",this.dialogError="",this.seq=0,this.previewSeq=0,this.timer=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}get kind(){return H()}words(){return{people:N("residents",this.kind),units:W((this.compose?.floors??[]).flatMap(s=>s.units),this.kind)}}async load(s){const e=++this.seq;this.error="";try{const a=await K(s);if(e!==this.seq)return;this.compose=a,this.floorSel=new Set,this.unitSel=new Set,this.floorPage=0,this.board=!!(a.boards&&a.boards.length),this.siteBoards=!1,this.wa=a.whatsapp?a.whatsapp.mode!=="never":!0,a.may_urgent||(this.urgent=!1),this.list=null,this.schedulePreview(!0)}catch(a){e===this.seq&&(this.error=g(a)||t("loadError"))}}input(){const s=this.compose;return s?.building_id?{building_id:s.building_id,audience:{rule:this.rule,floors:[...this.floorSel].sort(),units:[...this.unitSel].sort()},title:this.subject.trim()||t("noSubject"),body:this.body,urgent:this.urgent,board:this.board,whatsapp:this.wa,board_days:this.boardDays,...s.site_boards?.length?{site_boards:this.board&&this.siteBoards}:{}}:null}changed(){(this.sendState==="confirm"||this.sendState==="sent")&&(this.sendState="idle"),this.notice="",this.schedulePreview()}schedulePreview(s=!1){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.runPreview(),s?0:es)}async runPreview(){const s=this.input();if(!s)return;const e=++this.previewSeq,a=JSON.stringify(s);try{const i=await J(s);if(e!==this.previewSeq)return;this.preview=i,this.previewKey=a,this.previewError=""}catch(i){e===this.previewSeq&&(this.previewError=g(i)||t("previewError"))}}fresh(){const s=this.input();return!!s&&!!this.preview&&this.previewKey===JSON.stringify(s)}async send(s){if(this.sendState==="sending")return;const e=this.input(),a=this.preview;if(!(!e||!a||!this.subject.trim()||!this.fresh())){if(a.confirm_needed&&!s){this.sendState="confirm";return}this.sendState="sending";try{this.result=await Y(e,a.token,s),this.sendState="sent",this.list=null}catch(i){if(this.sendState="idle",i instanceof A&&i.status===409&&i.body.code==="tenants_preview_changed"){const r=i.body.details.preview;r&&(this.preview=r,this.previewKey=JSON.stringify(e)),this.notice=t("changed");return}this.notice=g(i)||t("previewError")}}}newMessage(){this.subject="",this.body="",this.template="",this.urgent=!1,this.result=null,this.sendState="idle",this.step="who",this.changed()}applyRule(s){this.rule=s,this.changed()}pickFloor(s){const e=new Set(this.floorSel),a=new Set(this.unitSel);if(e.has(s.id))e.delete(s.id);else{e.add(s.id);for(const i of s.units)a.delete(i.id)}this.floorSel=e,this.unitSel=a,this.changed()}pickUnit(s,e){const a=new Set(this.floorSel),i=new Set(this.unitSel);if(a.has(s.id)){a.delete(s.id);for(const r of s.units)r.id!==e&&i.add(r.id)}else i.has(e)?i.delete(e):i.add(e);this.floorSel=a,this.unitSel=i,this.changed()}chooser(){const s=this.compose;return s.buildings.length<2?p:s.buildings.length<=ts?n`<sw-segmented size="sm" label=${t("building")} value=${s.building_id??""} data-building-chooser
        .options=${s.buildings.map(e=>({value:e.id,label:e.name,attrs:{"data-building":e.id}}))}
        @change=${e=>void this.load(String(e.detail.value))}></sw-segmented>`:n`<sw-field label=${t("building")}><select data-building-chooser .value=${v(s.building_id??"")} @change=${e=>void this.load(e.target.value)}>
      ${s.buildings.map(e=>n`<option value=${e.id} ?selected=${e.id===s.building_id}>${e.name}</option>`)}</select></sw-field>`}picture(){const s=this.compose?.floors??[],e=this.words();if(!s.some(o=>o.units.length))return n`<p class="hint" data-tenants-state="no-units">${t("noUnits",{units:e.units})}</p>`;const a=Math.max(1,Math.ceil(s.length/f)),i=Math.min(this.floorPage,a-1),r=s.slice(i*f,i*f+f),w=z(s,this.floorSel,this.unitSel);return n`<div class="pic" data-picture>
      ${r.map(o=>n`<div class="fl" data-floor=${o.id}>
        <button type="button" class="fno" aria-pressed=${this.floorSel.has(o.id)?"true":"false"} aria-label=${t("floorPick",{name:o.name})} title=${t("floor",{name:o.name})}
          data-floor-pick=${o.id} @click=${()=>this.pickFloor(o)}>${o.name}</button>
        <div class="units">${o.units.map(u=>n`<button type="button" class="cell" ?data-empty=${!u.cards} aria-pressed=${w.has(u.id)?"true":"false"}
          aria-label=${x(u)} title=${x(u)} data-unit=${u.id} @click=${()=>this.pickUnit(o,u.id)}>${u.label}</button>`)}</div>
      </div>`)}
      ${a>1?n`<div class="pg"><button type="button" class="pill" ?disabled=${i===0} @click=${()=>this.floorPage=i-1}>${t("floorsUp")}</button>
        <span>${t("floorsPage",{from:i*f+1,to:Math.min(s.length,(i+1)*f),n:s.length})}</span>
        <button type="button" class="pill" ?disabled=${i>=a-1} @click=${()=>this.floorPage=i+1}>${t("floorsDown")}</button></div>`:p}
    </div>`}who(){const s=this.compose,e=this.words(),a=z(s.floors??[],this.floorSel,this.unitSel).size;return n`<section class="panel" data-step="who" ?data-on=${this.step==="who"} data-tenants-who>
      <h2>${t("who")}<small data-chosen>${a?t("chosen",{n:a,units:e.units}):t("chosenAll")}</small></h2>
      <div class="pills" role="group" aria-label=${t("rules")}>${s.rules.map(i=>n`<button type="button" class="pill" data-rule=${i}
        aria-pressed=${this.rule===i?"true":"false"} @click=${()=>this.applyRule(i)}>${b(`rule.${i}`)}</button>`)}</div>
      ${this.picture()}
      <div class="row"><p class="hint" style="flex:1">${t("pictureHint")}</p>
        ${a?n`<button type="button" class="pill" data-clear @click=${()=>{this.floorSel=new Set,this.unitSel=new Set,this.changed()}}>${t("clearPick")}</button>`:p}</div>
    </section>`}applyTemplate(s){this.template=s.id,this.subject=s.title,this.body=s.body,this.compose?.may_urgent&&(this.urgent=s.urgent),this.changed()}what(){const s=this.compose,e=s.limits,a=s.boards??[],i=s.site_boards??[],r=!!s.notices_on&&(a.length>0||i.length>0),w=s.whatsapp?.mode??"never",o=w!=="never"&&!!s.whatsapp?.mapped,u=s.whatsapp?.mapped?b(`wa.${w}`):t("wa.unmapped");return n`<section class="panel" data-step="what" ?data-on=${this.step==="what"} data-tenants-what>
      <h2>${t("what")}</h2>
      ${s.templates.length?n`<div class="pills" role="group" aria-label=${t("templates")}>${s.templates.map(h=>n`<button type="button" class="pill"
        data-template=${h.id} aria-pressed=${this.template===h.id?"true":"false"} @click=${()=>this.applyTemplate(h)}>${h.label}</button>`)}</div>`:p}
      <sw-field label=${t("subject")}><input class="in" data-subject .value=${v(this.subject)} maxlength=${e.title}
        @input=${h=>{this.subject=h.target.value,this.template="",this.changed()}} /></sw-field>
      <sw-field label=${t("body")}><textarea class="in" data-body .value=${v(this.body)} maxlength=${e.body}
        @input=${h=>{this.body=h.target.value,this.template="",this.changed()}}></textarea></sw-field>
      <div class="well" data-urgent-row><sw-icon name="warning" size="18"></sw-icon><div class="tx"><b>${t("urgent")}</b>
        <small>${s.may_urgent?t("urgentHint"):t("urgentNo")}</small></div>
        <sw-toggle label=${t("urgent")} labelHidden data-urgent .checked=${v(this.urgent)} ?disabled=${!s.may_urgent}
          @change=${y(this.urgent,()=>{this.urgent=!this.urgent,this.changed()})}></sw-toggle></div>
      <div class="well"><sw-icon name="phone" size="18"></sw-icon><div class="tx"><b>${t("app")}</b><small>${t("appHint")}</small></div><span class="tag">${t("always")}</span></div>
      <div class="well" data-board-row><sw-icon name="pin" size="18"></sw-icon><div class="tx"><b>${t("board")}</b>
        <small>${s.notices_on?!a.length&&!i.length?t("boardNone"):t("boardHint",{n:a.length,days:this.boardDays}):t("boardOff")}</small></div>
        <sw-toggle label=${t("board")} labelHidden data-board .checked=${v(this.board&&r)} ?disabled=${!r}
          @change=${y(this.board,()=>{this.board=!this.board,this.changed()})}></sw-toggle></div>
      ${this.board&&r?n`<div class="row"><span class="muted">${t("boardDays")}</span><span class="sp"></span>
        <sw-segmented size="sm" label=${t("boardDays")} value=${String(this.boardDays)} data-board-days
          .options=${as.map(h=>({value:String(h),label:t("days",{n:h})}))}
          @change=${h=>{this.boardDays=Number(h.detail.value),this.changed()}}></sw-segmented></div>`:p}
      ${this.board&&r&&i.length?n`<div class="row" data-site-boards-row title=${i.map(h=>h.name).join(" · ")}>
        <span class="muted">${t("siteBoards",{n:i.length})}</span><span class="sp"></span>
        <sw-toggle label=${t("siteBoards",{n:i.length})} labelHidden data-site-boards .checked=${v(this.siteBoards)}
          @change=${y(this.siteBoards,()=>{this.siteBoards=!this.siteBoards,this.changed()})}></sw-toggle></div>`:p}
      <div class="well" data-wa-row><sw-icon name="share" size="18"></sw-icon><div class="tx"><b>${t("whatsapp")}</b><small>${u}</small></div>
        <sw-toggle label=${t("whatsapp")} labelHidden data-wa .checked=${v(this.wa&&o)} ?disabled=${!o}
          @change=${y(this.wa,()=>{this.wa=!this.wa,this.changed()})}></sw-toggle></div>
    </section>`}missLine(s,e=!1){const a=s.reduce((i,r)=>i+r.n,0);return a?e?n`<div class="miss" data-not-reached=${a} data-not-reached-names><b>${t("missTitle")}</b>
      ${U(s).map(i=>n`<p data-miss-reason=${i.reason}><span>${b(`why.${i.reason}`)} ${i.n}:</span>
        ${i.names.map(r=>t("missPerson",{name:r.name,unit:x(r)})).join(" · ")}${i.more?` ${t("missMore",{n:i.more})}`:""}</p>`)}</div>`:n`<p class="miss" data-not-reached=${a}><b>${t("missTitle")}</b> ${E(s)}</p>`:p}waLine(s){if(!s.count)return p;const e=this.words();return n`<div class="well ${s.late?"warn":""}" data-wa-estimate=${s.minutes??""}><sw-icon name="clock" size="16"></sw-icon><div class="tx">
      <b>${t("waLine",{n:s.count,time:ns(s.minutes)})}</b>
      <small>${s.urgent?t("waUrgent"):t("waShare",{people:e.people,pct:s.share_pct})}</small>
      ${s.late?n`<small data-wa-late>${t("waLate")}</small>`:p}</div></div>`}previewPanel(){const s=this.preview,e=this.words(),a=this.compose,i=b(`from.${a.author??"management"}`);let r;if(this.previewError&&!s)r=n`<p class="err" data-preview-error>${this.previewError}</p>`;else if(!s)r=n`<sw-state-panel state="loading" compact></sw-state-panel>`;else{const o=s.not_reached.reduce((u,h)=>u+h.n,0);r=n`
        <div class="hero" data-recipients=${s.people}><b>${s.people}</b><span><strong>${e.people}</strong>${t("inUnits",{n:s.units,units:e.units})}</span></div>
        <div class="meter" role="img" aria-label=${t("meter",{app:s.in_app,wa:s.by_whatsapp,none:o})}>
          <i style=${`flex:${s.in_app};--c:var(--sw-accent)`}></i><i style=${`flex:${Math.max(0,s.by_whatsapp-rs(s))};--c:var(--sw-success)`}></i><i style=${`flex:${o};--c:var(--sw-text-3)`}></i></div>
        <div class="legend"><span data-in-app=${s.in_app}><i style="--c:var(--sw-accent)"></i>${t("inApp",{n:s.in_app})}</span>
          <span data-by-wa=${s.by_whatsapp}><i style="--c:var(--sw-success)"></i>${t("byWa",{n:s.by_whatsapp})}</span>
          <span data-none=${o}><i class="dash"></i>${t("notReached",{n:o})}</span></div>
        ${this.waLine(s.whatsapp)}
        ${s.on_board?n`<div class="well" data-on-board=${s.on_board}><sw-icon name="pin" size="16"></sw-icon><div class="tx"><b>${t("onBoard",{n:s.on_board})}</b>
          <small>${s.boards.map(u=>u.name).join(" · ")}</small></div></div>`:p}
        ${this.missLine(s.not_reached,!!s.names)}`}const w=!!s&&this.fresh()&&!!this.subject.trim()&&s.people>0;return n`<section class="panel" data-step="preview" ?data-on=${this.step==="preview"} data-tenants-preview aria-live="polite">
      <h2>${t("preview")}</h2>
      ${r}
      <div class="grow"></div>
      <div class="msg" ?data-urgent=${this.urgent}><small>${t("looks")}${this.urgent?` · ${t("urgent")}`:""}</small>
        <b>${this.subject.trim()||t("noSubject")}</b>${this.body?n`<p>${this.body}</p>`:p}<small>${i}</small></div>
      ${this.notice?n`<p class="note" data-notice>${this.notice}</p>`:p}
      ${this.sendArea(w)}
    </section>`}sendArea(s){const e=this.preview,a=this.words();if(this.sendState==="sent"&&this.result){const r=this.result.message;return n`<div class="done" data-sent=${r.id}><b>${t("sent",{n:r.people,people:a.people})}</b>
        <span>${t("sentDetail",{app:r.in_app,wa:r.by_whatsapp})}${r.on_board?` · ${t("sentBoard")}`:""}</span>
        <button type="button" class="pill" data-new @click=${()=>this.newMessage()}>${t("newMessage")}</button></div>`}if(this.sendState==="confirm"&&e)return n`<div class="row"><button type="button" class="pill primary big" style="flex:1" data-send-confirm ?disabled=${!s||this.sendState!=="confirm"} @click=${()=>void this.send(!0)}>
        ${t("sendConfirm",{n:e.people})}</button><button type="button" class="pill big" data-send-cancel @click=${()=>this.sendState="idle"}>${t("cancel")}</button></div>`;const i=this.subject.trim()?e&&!e.people?t("nobody"):"":t("needTitle");return n`${i?n`<p class="hint" data-send-hint>${i}</p>`:p}
      <button type="button" class="pill primary big" data-send ?disabled=${!s||this.sendState==="sending"} @click=${()=>void this.send(!1)}>
        <sw-icon name="share" size="18"></sw-icon>${this.sendState==="sending"?t("sending"):t("send",{n:e?.people??0,people:a.people})}</button>`}async openHistory(s=0){const e=this.compose?.building_id;if(e){this.history=!0,this.detail=null,this.dialogError="";try{const a=await F(e,s,m);this.list=a.messages,this.listTotal=a.total,this.listOffset=a.offset}catch(a){this.dialogError=g(a)||t("loadError")}}}async openDetail(s){this.dialogError="",this.remind=null,this.act="",this.recPage=0;try{this.detail=await G(s)}catch(e){this.dialogError=g(e)||t("loadError")}}async doWithdraw(){const s=this.detail;if(s){this.act="busy";try{this.detail=await I(s.message.id,s.message.revision),this.list=null}catch(e){this.dialogError=g(e)||t("loadError")}this.act=""}}async askRemind(){const s=this.detail;if(s){this.act="busy";try{this.remind=await Q(s.message.id),this.act="remind"}catch(e){this.dialogError=g(e)||t("loadError"),this.act=""}}}async doRemind(){const s=this.detail,e=this.remind;if(!(!s||!e)){this.act="busy";try{this.detail=await V(s.message.id,s.message.revision,e.token),this.remind=null}catch(a){this.dialogError=g(a)||t("loadError")}this.act=""}}histRow(s){const e=P(s.sent_at);return n`<button type="button" class="well" data-history-row=${s.id} @click=${()=>void this.openDetail(s.id)}><div class="tx"><b>${s.title}</b>
      <small>${t("sentAt",{when:e})} · ${t("inApp",{n:s.in_app})} · ${t("byWa",{n:s.by_whatsapp})}</small></div>
      ${s.state==="withdrawn"?n`<span class="tag off">${t("withdrawn")}</span>`:s.read!==null?n`<span class="tag ok">${t("readOf",{read:s.read,n:s.people})}</span>`:p}</button>`}historyBody(){if(this.dialogError&&!this.list&&!this.detail)return n`<p class="err">${this.dialogError}</p>`;if(this.detail)return this.detailBody(this.detail);if(!this.list)return n`<sw-state-panel state="loading" compact></sw-state-panel>`;if(!this.list.length)return n`<p class="hint" data-history-empty>${t("sentEmpty")}</p>`;const s=this.listOffset+1,e=this.listOffset+this.list.length;return n`<div class="hist" data-history-list>${this.list.map(a=>this.histRow(a))}</div>
      ${this.listTotal>m?n`<div class="pg"><button type="button" class="pill" ?disabled=${this.listOffset===0} @click=${()=>void this.openHistory(Math.max(0,this.listOffset-m))}>${t("prev")}</button>
        <span>${t("page",{from:s,to:e,n:this.listTotal})}</span>
        <button type="button" class="pill" ?disabled=${e>=this.listTotal} @click=${()=>void this.openHistory(this.listOffset+m)}>${t("next")}</button></div>`:p}`}detailBody(s){const e=s.message,a=e.whatsapp,i=["sent","queued","refused","not_sent","undelivered","unknown","cancelled","interrupted"].filter(o=>a[o]>0),r=Object.entries(e.whatsapp_refused_why).map(([o,u])=>`${is(o)} (${u})`).join(" · "),w=s.recipients.slice(this.recPage*m,this.recPage*m+m);return n`<div class="hist" data-detail=${e.id}>
      <div class="row"><button type="button" class="pill" data-back @click=${()=>{this.detail=null,this.list||this.openHistory(this.listOffset)}}>${t("back")}</button>
        <span class="sp"></span>${e.state==="withdrawn"?n`<span class="tag off" data-withdrawn>${t("withdrawn")}</span>`:p}</div>
      <div class="msg" ?data-urgent=${e.urgent}><small>${t("sentAt",{when:P(e.sent_at)})} · ${b(`from.${e.author}`)}</small><b>${e.title}</b>${e.body?n`<p>${e.body}</p>`:p}</div>
      <div class="stats">
        <div class="stat"><b>${e.people}</b><small>${this.words().people}</small></div>
        ${s.receipts==="none"?n`<div class="stat" data-receipts-off><small>${t("receiptsOff")}</small></div>`:s.receipts==="small"?n`<div class="stat" data-receipts-small><small>${t("receiptsSmall")}</small></div>`:n`<div class="stat" data-delivered=${e.delivered??0}><b>${e.delivered??0}</b><small>${t("delivered")}</small></div>
            <div class="stat" data-read=${e.read??0}><b>${e.read??0}</b><small>${t("read")}</small></div>`}
        ${i.map(o=>n`<div class="stat" data-wa-state=${o}><b>${a[o]}</b><small>${t("whatsapp")} · ${b(`wa.state.${o}`)}</small></div>`)}
      </div>
      ${r?n`<p class="hint" data-refused-why>${t("refusedWhy",{why:r})}</p>`:p}
      ${s.receipts==="names"&&s.recipients.length?n`<b class="muted">${t("recipients")}</b><ul class="rec" data-recipients-list>
        ${w.map(o=>n`<li data-recipient=${o.card_id}><span>${o.name} · ${x(o)}</span><span class="tag ${o.read_at?"ok":"off"}">${o.read_at?t("readYes"):t("readNo")}</span>
          <span class="muted">${b(`reach.${o.reach}`)}</span></li>`)}</ul>
        ${s.recipients.length>m?n`<div class="pg"><button type="button" class="pill" ?disabled=${this.recPage===0} @click=${()=>this.recPage-=1}>${t("prev")}</button>
          <span>${t("page",{from:this.recPage*m+1,to:Math.min(s.recipients.length,(this.recPage+1)*m),n:s.recipients.length})}</span>
          <button type="button" class="pill" ?disabled=${(this.recPage+1)*m>=s.recipients.length} @click=${()=>this.recPage+=1}>${t("next")}</button></div>`:p}`:p}
      ${this.dialogError?n`<p class="err">${this.dialogError}</p>`:p}
      ${this.actions(s)}
    </div>`}actions(s){if(!s.may_withdraw&&!s.may_remind)return p;const e=this.act==="busy";if(this.act==="withdraw")return n`<p class="hint">${t("withdrawHint")}</p><div class="row"><button type="button" class="pill danger" data-withdraw-confirm ?disabled=${e} @click=${()=>void this.doWithdraw()}>${t("withdrawConfirm")}</button>
        <button type="button" class="pill" @click=${()=>this.act=""}>${t("cancel")}</button></div>`;if(this.act==="remind"&&this.remind){const a=this.remind;if(!a.unread)return n`<p class="hint" data-remind-none>${t("remindNone")}</p>`;const i=a.not_reached.reduce((u,h)=>u+h.n,0),r=Math.max(0,a.people-i),w=i?n`<p class="hint" data-remind-miss=${i}>${t("remindMiss",{why:E(a.not_reached)})}</p>`:p,o=n`<button type="button" class="pill" @click=${()=>{this.act="",this.remind=null}}>${t("cancel")}</button>`;return r?n`<p class="hint" data-remind-line>${t("remindLine",{n:a.unread,app:a.in_app,wa:a.by_whatsapp})} · ${t("remindLeft",{n:a.limit-a.reminders})}</p>
        ${w}<div class="row"><button type="button" class="pill primary" data-remind-confirm ?disabled=${e} @click=${()=>void this.doRemind()}>${t("remindConfirm",{n:r})}</button>
        ${o}</div>`:n`<p class="hint" data-remind-nobody>${t("remindNobody")}</p>${w}<div class="row">${o}</div>`}return n`<div class="row">${s.may_remind?n`<button type="button" class="pill" data-remind ?disabled=${e} @click=${()=>void this.askRemind()}><sw-icon name="bell" size="16"></sw-icon>${t("remind")}</button>`:p}
      <span class="sp"></span>${s.may_withdraw?n`<button type="button" class="pill" data-withdraw ?disabled=${e} @click=${()=>this.act="withdraw"}>${t("withdraw")}</button>`:p}</div>`}render(){if(this.error&&!this.compose)return n`<sw-state-panel state="error" heading=${t("loadError")} hint=${this.error} actionLabel=${t("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.compose)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(!this.compose.buildings.length)return n`<sw-state-panel icon="building" state="empty" heading=${t("noBuildings")} hint=${t("noBuildingsHint")} data-tenants-state="no-buildings"></sw-state-panel>`;const s=["who","what","preview"].map(e=>({value:e,label:t(`step.${e}`),attrs:{"data-step-key":e}}));return n`<div class="top">${this.chooser()}<span class="sp"></span>
        <button type="button" class="pill" data-history @click=${()=>void this.openHistory(0)}><sw-icon name="history" size="16"></sw-icon>${t("sentList")}</button></div>
      <sw-segmented class="steps" block size="sm" label=${t("steps")} .options=${s} value=${this.step} data-steps
        @change=${e=>this.step=e.detail.value}></sw-segmented>
      <div class="cols">${this.who()}${this.what()}${this.previewPanel()}</div>
      ${this.history?n`<sw-dialog open heading=${t("sentList")} data-history-dialog @close=${()=>{this.history=!1,this.detail=null}}>${this.historyBody()}</sw-dialog>`:p}`}};l.styles=q`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .sp { flex: 1; }
    .steps { display: none; margin-block-end: var(--sw-s-3); }
    .cols { display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.15fr) minmax(0, 0.9fr); gap: var(--sw-gap-lg); align-items: stretch; }
    .panel { display: flex; flex-direction: column; gap: var(--sw-s-3); background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border);
      border-radius: var(--sw-r-lg); padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; }
    h2 { display: flex; align-items: baseline; gap: var(--sw-s-2); margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    h2 small { margin-inline-start: auto; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-regular); }
    .hint { margin: 0; color: var(--sw-text-3); font-size: var(--sw-fs-sm); line-height: var(--sw-lh-normal, 1.45); }
    .pills { display: flex; flex-wrap: wrap; gap: var(--sw-s-1h); }
    button.pill { font: inherit; font-size: var(--sw-fs-sm); min-block-size: var(--sw-ctl-h-sm); padding: 0 var(--sw-s-3); border-radius: var(--sw-r-pill);
      border: thin solid var(--sw-border); background: var(--sw-surface); color: var(--sw-text); cursor: pointer; display: inline-flex; align-items: center; gap: var(--sw-s-1);
      touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
    button.pill[aria-pressed='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; }
    button.pill.primary { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; font-weight: var(--sw-fw-semibold); justify-content: center; }
    button.pill.danger { background: var(--sw-danger); color: var(--sw-text-inverse); border-color: transparent; }
    button.pill.big { min-block-size: var(--sw-ctl-h-lg); font-size: var(--sw-fs-base); }
    button.pill[disabled] { opacity: var(--sw-disabled-opacity); cursor: default; }
    button.pill:focus-visible, button.cell:focus-visible, button.fno:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    /* the building picture, multi-choice */
    .pic { display: grid; gap: var(--sw-s-1); }
    .fl { display: grid; grid-template-columns: calc(var(--sw-s-6) * 2) minmax(0, 1fr); gap: var(--sw-s-1); align-items: start; }
    button.fno, button.cell { font: inherit; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; min-block-size: var(--sw-ctl-h-sm);
      border-radius: var(--sw-r-sm); border: thin solid var(--sw-border-strong); background: var(--sw-surface); color: var(--sw-text-2); font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 var(--sw-s-1); }
    button.fno { background: var(--sw-surface-2); border-color: transparent; }
    .units { display: flex; flex-wrap: wrap; gap: var(--sw-s-1); min-inline-size: 0; }
    button.cell { flex: 1 1 var(--sw-s-10); max-inline-size: calc(var(--sw-s-10) * 3); }
    button.cell[data-empty] { border-style: dashed; color: var(--sw-text-3); }
    button.fno[aria-pressed='true'], button.cell[aria-pressed='true'] { background: var(--sw-accent); color: var(--sw-text-inverse); border-color: transparent; border-style: solid; }
    .pg { display: flex; align-items: center; justify-content: space-between; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    /* what */
    sw-field { display: block; }
    input.in, textarea.in { font: inherit; inline-size: 100%; box-sizing: border-box; border: thin solid var(--sw-border-strong); border-radius: var(--sw-r-md);
      background: var(--sw-surface); color: var(--sw-text); padding: var(--sw-s-2) var(--sw-s-3); }
    textarea.in { min-block-size: calc(var(--sw-ctl-h-sm) * 2.6); resize: none; line-height: 1.5; }
    .well { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .well .tx { display: grid; gap: calc(var(--sw-s-1) / 2); flex: 1; min-inline-size: 0; }
    .well b { color: var(--sw-heading); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); }
    .well small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); line-height: 1.4; }
    .well.warn { background: var(--sw-warning-soft, color-mix(in srgb, var(--sw-warning) 14%, var(--sw-surface))); }
    .tag { font-size: var(--sw-fs-xs); padding: calc(var(--sw-s-1) / 2) var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--sw-accent-soft); color: var(--sw-accent-text); white-space: nowrap; }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag.off { background: var(--sw-surface-3); color: var(--sw-text-2); }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
    /* preview */
    .hero { display: flex; align-items: baseline; gap: var(--sw-s-2); }
    .hero b { font-size: calc(var(--sw-fs-4xl) * 1.5); font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; color: var(--sw-heading); }
    .hero span { color: var(--sw-text-2); }
    .hero span strong { display: block; color: var(--sw-heading); font-size: var(--sw-fs-lg); }
    .meter { display: flex; block-size: var(--sw-s-2); border-radius: var(--sw-r-pill); overflow: hidden; background: var(--sw-surface-3); }
    .meter i { display: block; background: var(--c); }
    .legend { display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .legend i { display: inline-block; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: var(--sw-r-pill); background: var(--c); margin-inline-end: var(--sw-s-1); }
    .legend i.dash { background: transparent; border: thin dashed var(--sw-text-3); }
    .miss { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); line-height: 1.5; }
    .miss b { color: var(--sw-text); font-weight: var(--sw-fw-semibold); }
    .miss p { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } /* Q47: one line per reason - the panel never scrolls */
    .miss p span { color: var(--sw-text); }
    .msg { display: grid; gap: var(--sw-s-1); padding: var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .msg[data-urgent] { background: color-mix(in srgb, var(--sw-danger) 12%, var(--sw-surface)); }
    .msg b { color: var(--sw-heading); overflow-wrap: anywhere; }
    .msg p { margin: 0; font-size: var(--sw-fs-sm); line-height: 1.45; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; white-space: pre-line; }
    .msg small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    .grow { flex: 1; }
    .done { display: grid; gap: var(--sw-s-1h); justify-items: center; text-align: center; padding: var(--sw-s-3); border-radius: var(--sw-r-md);
      background: var(--sw-success-soft); color: var(--sw-success-text); }
    .note { margin: 0; padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-warning-soft, var(--sw-surface-2)); color: var(--sw-text); font-size: var(--sw-fs-sm); }
    .err { margin: 0; color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    /* the sent messages dialog */
    .hist { display: grid; gap: var(--sw-s-1h); }
    .hist button.well { font: inherit; text-align: start; border: none; cursor: pointer; inline-size: 100%; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(7rem, 1fr)); gap: var(--sw-s-2); }
    .stat { display: grid; gap: calc(var(--sw-s-1) / 2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .stat b { font-size: var(--sw-fs-lg); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .stat small { color: var(--sw-text-2); font-size: var(--sw-fs-xs); }
    ul.rec { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    ul.rec li { display: flex; gap: var(--sw-s-2); align-items: center; font-size: var(--sw-fs-sm); padding: var(--sw-s-1) var(--sw-s-2); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); }
    ul.rec li span:first-child { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--sw-text); }
    @media (hover: hover) and (pointer: fine) { button.cell:hover, button.fno:hover { box-shadow: 0 0 0 var(--sw-focus-w) var(--sw-border-strong); } }
    @media (pointer: coarse) { button.pill, button.cell, button.fno { min-block-size: var(--sw-touch); } }
    /* tablet and phone: one step at a time (never three squeezed columns, never a scrolling page of panels) */
    @media (max-width: 74.9375em) {
      .steps { display: block; }
      .cols { grid-template-columns: minmax(0, 1fr); }
      .panel:not([data-on]) { display: none; }
    }
  `;d([c()],l.prototype,"compose",2);d([c()],l.prototype,"error",2);d([c()],l.prototype,"rule",2);d([c()],l.prototype,"floorSel",2);d([c()],l.prototype,"unitSel",2);d([c()],l.prototype,"floorPage",2);d([c()],l.prototype,"subject",2);d([c()],l.prototype,"body",2);d([c()],l.prototype,"template",2);d([c()],l.prototype,"urgent",2);d([c()],l.prototype,"board",2);d([c()],l.prototype,"boardDays",2);d([c()],l.prototype,"siteBoards",2);d([c()],l.prototype,"wa",2);d([c()],l.prototype,"step",2);d([c()],l.prototype,"preview",2);d([c()],l.prototype,"previewKey",2);d([c()],l.prototype,"previewError",2);d([c()],l.prototype,"sendState",2);d([c()],l.prototype,"notice",2);d([c()],l.prototype,"result",2);d([c()],l.prototype,"history",2);d([c()],l.prototype,"list",2);d([c()],l.prototype,"listTotal",2);d([c()],l.prototype,"listOffset",2);d([c()],l.prototype,"detail",2);d([c()],l.prototype,"recPage",2);d([c()],l.prototype,"remind",2);d([c()],l.prototype,"act",2);d([c()],l.prototype,"dialogError",2);l=d([C("tenants-messages")],l);function E(s){return s.map(e=>`${b(`why.${e.reason}`)} ${e.n}`).join(" · ")}function rs(s){return Math.max(0,s.in_app+s.by_whatsapp-(s.people-s.not_reached.reduce((e,a)=>e+a.n,0)))}function P(s){if(!s)return"";const e=new Date(s);return Number.isNaN(e.getTime())?s:e.toLocaleString(R(),{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})}export{l as TenantsMessages};
