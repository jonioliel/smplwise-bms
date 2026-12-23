const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{bl as E,cj as y,bv as C,ci as w,J as b,bm as M,cJ as I,bi as L,a as D,c as N,z as f,nP as u,A as m,b as o,as as F,u as W,n as j,o as l,q as B}from"./index-BaZ-K5CK.js";import{l as $}from"./live-DocOf13g.js";import{s as H,u as J}from"./static-DDP2tE7F.js";import"./sw-pager-DvlVGewz.js";import{s as K}from"./tenants-DaMkaEus.js";import{a as O}from"./tenants-screens-6XkHSLc6.js";import{_ as V}from"./sw-logo-art-PLtEZJxU.js";const G=e=>E("tenants/committee"+(e?y({building_id:e}):"")),U=(e,s,i)=>E("tenants/committee/activity"+y({building_id:e,offset:s,limit:i})),Q=(e,s,i)=>b("tenants/committee/members",{building_id:e,card_id:s,capacity:i}),k=(e,s,i)=>C(w`tenants/committee/members/${e}`,{revision:s,...i}),X=(e,s)=>M(w`tenants/committee/members/${e}`+y({revision:s}),{method:"DELETE"}),Y=(e,s)=>b(w`tenants/committee/devices/${s}/approve`,{member_id:e}),Z=(e,s)=>b(w`tenants/committee/devices/${s}/revoke`,{member_id:e}),ee=(e,s,i)=>b(w`tenants/buildings/${e}/cards/search`,{q:s,status:"current",offset:0,limit:i});function te(e,s,i,n,a){return K(a?{revision:e,buildings:{[s]:{[i]:n}}}:{revision:e,values:{[i]:n}})}const se=["committee","powers","items"],ie=["app","residents","schedules","access"],ae={app:[{kind:"setting",key:"committee.app",heading:"mode"},{kind:"setting",key:"committee.app_devices",heading:"mode"},{kind:"setting",key:"committee.messages",heading:"messages"},{kind:"setting",key:"committee.app_messages_per_day",heading:"messages"},{kind:"setting",key:"committee.app_links",heading:"messages"}],residents:[{kind:"setting",key:"committee.phones",heading:"residents"},{kind:"setting",key:"committee.file",heading:"residents"},{kind:"role",id:"cards",heading:"residents"},{kind:"setting",key:"committee.payments",heading:"payments"},{kind:"role",id:"charges",heading:"payments"}],schedules:[{kind:"setting",key:"committee.schedules",heading:"schedules"},{kind:"setting",key:"committee.schedules_by",heading:"schedules"},{kind:"setting",key:"committee.schedules_devices",heading:"schedules"},{kind:"setting",key:"committee.schedules_per_day",heading:"schedules"},{kind:"setting",key:"committee.undo_hours",heading:"schedules"}],access:[{kind:"door",id:"door_app",heading:"access"},{kind:"door",id:"door_remote",heading:"access"}]};function ne(e){return e?e.locked?"door":e.may_change?"":e.who:"mgmt"}function oe(e){return e.type==="bool"?e.value===!0:e.type==="choice"?e.value!=="off"&&e.value!=="nobody":!0}function re(e){const s=e.filter(i=>!i.locked&&i.type!=="int"&&i.key.startsWith("committee."));return{on:s.filter(oe).length,of:s.length}}function de(e){return e.devices.some(s=>s.committee==="approved")?"approved":e.devices.some(s=>s.committee==="pending")?"pending":e.devices.length?"unapproved":"none"}const ce=e=>e.state==="active"&&e.committee!=="approved";function le(e,s,i){const n=Math.max(1,Math.ceil(e.length/Math.max(1,i))),a=Math.min(Math.max(1,s),n);return{rows:e.slice((a-1)*i,a*i),page:a,pages:n}}function _(e,s){return s?e>=800?{members:3,activity:3}:e>=700?{members:2,activity:3}:{members:2,activity:2}:e>=860?{members:4,activity:5}:{members:3,activity:3}}const x=["chair","treasurer","member"],h=I("msg/tenants-committee",L("en","i18n/msg/tenants-committee","en"));let R="residential";function me(e){R=e}const pe={ועד:()=>h("נציגות"),הוועד:()=>h("הנציגות"),בוועד:()=>h("בנציגות"),לוועד:()=>h("לנציגות"),מהוועד:()=>h("מהנציגות"),שהוועד:()=>h("שהנציגות")},ue=/(^|[^\u0590-\u05FF])(ועד|הוועד|בוועד|לוועד|מהוועד|שהוועד)(?=$|[^\u0590-\u05FF])/g;function he(e){return R==="commercial"?e.replace(ue,(s,i,n)=>i+(pe[n]?.()??n)):e}const t=(e,s)=>he(h(e,s)),g=e=>t(e==="chair"?"יו״ר":e==="treasurer"?"גזבר":"חבר"),ge=e=>t(e==="approved"?"טלפון מאושר":e==="pending"?"טלפון ממתין לאישור":e==="unapproved"?"טלפון לא אושר":"אין טלפון מחובר"),we=e=>t(e==="app"?"בטלפון":e==="residents"?"דיירים":e==="schedules"?"תזמונים":"גישה"),ve=e=>({mode:t("מצב ועד"),messages:t("הודעות"),residents:t("דיירים"),payments:t("תשלומים"),schedules:t("תזמונים"),access:t("גישה")})[e]??e;function be(e,s){return e.kind==="role"?e.id==="cards"?{title:t("הוספה ועדכון של דיירים"),sub:t("לפי תפקיד, לא הגדרה של הבניין")}:{title:t("פתיחת דרישות תשלום"),sub:t("לפי תפקיד, לא הגדרה של הבניין")}:e.kind==="door"?e.id==="door_app"?{title:t("בקשת גישה לדלת עבור דייר"),sub:t("נעול: גישה לדלתות אינה בסמכות הוועד")}:{title:t("פתיחת דלת מרחוק"),sub:t("נעול: אין פתיחת דלת ממצב ועד")}:{"committee.app":{title:t("מצב ועד באפליקציה"),sub:t("כיבוי עוצר מיד את מצב הוועד בבניין. החברות נשמרת")},"committee.app_devices":{title:t("טלפונים במצב ועד"),sub:t("לכל הבניינים")},"committee.messages":{title:t("שליחת הודעות לדיירי הבניין"),sub:t("גם מהמחשב, למי שמחזיק את ההרשאה")},"committee.app_messages_per_day":{title:t("הודעות מהטלפון ביום"),sub:t("לבניין, מכל חברי הוועד יחד")},"committee.app_links":{title:t("קישורים בהודעה מהטלפון"),sub:t("כבוי: הודעה עם כתובת אינטרנט מזוהה לא נשלחת")},"committee.phones":{title:t("מספרי הטלפון של הדיירים"),sub:t("כבוי: שם ו{unit} בלבד",{unit:s})},"committee.file":{title:t("תיק הדייר"),sub:t("כמה מהתיק הוועד רואה")},"committee.payments":{title:t('אישור "שילמתי"'),sub:t("מי בוועד מסמן תשלום כשולם")},"committee.schedules":{title:t("שינוי תזמונים בידי הוועד"),sub:t("רק פריטים שמנהל המערכת חשף")},"committee.schedules_by":{title:t("מי בוועד משנה"),sub:t("כשהשינוי מותר")},"committee.schedules_devices":{title:t("מאילו טלפונים"),sub:t("לכל הבניינים")},"committee.schedules_per_day":{title:t("שינויים לפריט ביום"),sub:t("לכל הבניינים")},"committee.undo_hours":{title:t("חלון הביטול"),sub:t("שעות, לכל הבניינים")}}[e.key]??{title:O(`k.${e.key}`),sub:""}}const z=(e,s)=>O(`c.${e}.${s}`),P=e=>t(e==="door"?"נעול":e==="sys"?"רק מנהל המערכת משנה":"רק חברת הניהול משנה"),fe={"committee.member_added":()=>t("חברות חדשה"),"committee.member_changed":()=>t("שינוי בחברות"),"committee.member_ended":()=>t("החברות הסתיימה"),"committee.device_asked":()=>t("טלפון ביקש מצב ועד"),"committee.device_approved":()=>t("טלפון אושר"),"committee.device_revoked":()=>t("אישור טלפון בוטל"),"committee.message_sent":()=>t("הודעה מהטלפון"),"committee.item_exposed":()=>t("פריט נחשף"),"committee.item_changed":()=>t("גבולות פריט שונו"),"committee.item_withdrawn":()=>t("פריט הוסר"),"committee.item_broken":()=>t("פריט השתנה במקום אחר"),"committee.change_requested":()=>t("בקשת שינוי"),"committee.change_applied":()=>t("שינוי בוצע"),"committee.change_declined":()=>t("שינוי נדחה"),"committee.change_failed":()=>t("שינוי נכשל"),"committee.change_undone":()=>t("שינוי בוטל"),"committee.change_expired":()=>t("בקשת שינוי פגה"),"committee.limited":()=>t("ניסיונות מעבר למגבלה")},$e=e=>(fe[e]??(()=>t("פעולה")))(),T={moved:e=>t("עבר {unit}",{unit:e}),card_removed:()=>t("הכרטיס הוסר"),number_changed:()=>t("המספר השתנה"),member_ended:()=>t("החברות הסתיימה"),device_ended:()=>t("הטלפון נותק")};function ye(e,s){const i=[],n=e.capacity;typeof n=="string"?i.push(g(n)):n&&typeof n=="object"&&"to"in n&&i.push(g(n.to));const a=e.state;a&&typeof a=="object"&&"to"in a&&i.push(a.to==="suspended"?t("הושהתה"):t("חודשה"));const r=e.reason;return typeof r=="string"&&r in T&&i.push(T[r](s)),i.join(" · ")}const ke=e=>e.name||(e.kind==="system"?t("המערכת"):e.kind==="resident"?t("מהטלפון"):t("משתמש שהוסר")),q=new Map;function _e(e){q.set(e.id,e)}function S(e){return[...q.values()].filter(s=>!s.need?.length||s.need.some(i=>e[i])).sort((s,i)=>s.order-i.order||s.id.localeCompare(i.id))}_e({id:"schedules",tag:"tenants-committee-items",order:10,load:()=>V(()=>import("./committee-items-panel-lvdsm6lk.js"),__vite__mapDeps([0]),import.meta.url),need:["expose","approve"]});var xe=Object.defineProperty,ze=Object.getOwnPropertyDescriptor,c=(e,s,i,n)=>{for(var a=n>1?void 0:n?ze(s,i):s,r=e.length-1,p;r>=0;r--)(p=e[r])&&(a=(n?p(s,i,a):p(a))||a);return n&&a&&xe(s,i,a),a};const Pe="#/system/access",Te=6,Se="(max-width: 63.9375em)",Ae=()=>typeof matchMedia=="function"&&matchMedia(Se).matches,A=e=>{const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleString(W(),{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})},v={committee:"member",committee_chair:"chair",committee_treasurer:"treasurer"};let d=class extends D{constructor(){super(...arguments),this.data=null,this.error="",this.forbidden=!1,this.note="",this.busy=!1,this.memberPage=1,this.group="app",this.step="committee",this.rows=_(900,!1),this.activity=null,this.activityTotal=0,this.activityPage=1,this.openId="",this.ending=null,this.adding=!1,this.q="",this.found=null,this.addAs="member",this.panelsLoaded=0,this.seq=0,this.findSeq=0,this.onResize=()=>this.fit()}connectedCallback(){super.connectedCallback(),this.fit(),window.addEventListener("resize",this.onResize),this.load()}disconnectedCallback(){window.removeEventListener("resize",this.onResize),clearTimeout(this.findTimer),super.disconnectedCallback()}fit(){const e=_(window.innerHeight,Ae());(e.members!==this.rows.members||e.activity!==this.rows.activity)&&(this.rows=e,this.activityPage=1,this.data?.building_id&&this.data.can.manage&&this.loadActivity())}get kind(){return this.data?.kind??"residential"}async load(e){const s=++this.seq;this.error="";try{const i=await G(e??this.data?.building_id??void 0);if(s!==this.seq)return;this.data=i,this.loadPanels(i),i.building_id&&i.can.manage&&this.loadActivity()}catch(i){if(s!==this.seq)return;i instanceof N&&i.status===403?this.forbidden=!0:this.error=f(i)||t("לא ניתן לטעון את מסך הוועד")}}loadPanels(e){for(const s of S(e.can))customElements.get(s.tag)||s.load().then(()=>{this.panelsLoaded+=1},()=>{})}async loadActivity(){const e=this.data?.building_id;if(!e)return;const s=this.rows.activity;try{const i=await U(e,(this.activityPage-1)*s,s);if(e!==this.data?.building_id)return;this.activity=i.rows,this.activityTotal=i.total}catch{this.activity=[]}}pickBuilding(e){!this.data||e===this.data.building_id||(this.memberPage=1,this.activityPage=1,this.activity=null,this.load(e))}async run(e,s){this.busy=!0,this.note="";try{await e(),this.note=s}catch(i){this.note=f(i)}finally{this.busy=!1,await this.load()}}member(e){return this.data?.members.find(s=>s.id===e)}memberRow(e){const s=u("unit",this.kind),i=de(e);return o`<li><button class="member" type="button" data-member=${e.id} data-state=${e.state} title=${e.name}
        @click=${()=>{this.note="",this.openId=e.id}}>
      <sw-avatar decorative name=${e.name||"?"} size="32"></sw-avatar>
      <span class="who"><b>${e.name||u("formerResident",this.kind)}</b>
        <span>${s} ${e.unit_label} · <span data-phones=${i}>${ge(i)}</span></span></span>
      ${e.state==="suspended"?o`<span class="tag warn" data-suspended>${t("מושהה")}</span>`:m}
      <span class="tag" data-capacity=${e.capacity}>${g(e.capacity)}</span>
    </button></li>`}committeePanel(e){const s=u("committee",this.kind),i=le(e.members,this.memberPage,this.rows.members),n=Math.max(1,Math.ceil(this.activityTotal/this.rows.activity)),a=u("unit",this.kind);return o`<section class="panel committee" data-committee-members>
      <div class="head"><h2>${s}</h2><span class="count" data-member-count>${e.counts.members===1?t("חבר אחד"):t("{n} חברים",{n:e.counts.members})}${e.counts.suspended?` · ${e.counts.suspended===1?t("אחד מושהה"):t("{n} מושהים",{n:e.counts.suspended})}`:""}</span>
        <span class="grow"></span>
        ${e.can.manage?o`<sw-button size="sm" icon="plus" data-add-member ?disabled=${this.busy} @click=${()=>this.openAdd()}>${t("הוספת חבר")}</sw-button>`:m}</div>
      ${i.rows.length?o`<ul data-member-list>${i.rows.map(r=>this.memberRow(r))}</ul>
        ${i.pages>1?o`<sw-pager data-member-pager .page=${i.page} .pages=${i.pages} @page-change=${r=>this.memberPage=r.detail.page}></sw-pager>`:m}`:o`<sw-state-panel icon="users" state="empty" compact data-committee-state="empty" heading=${t("עדיין אין חברים")}
          hint=${t("תפקיד בכרטיס הוא תווית בלבד. חבר נוסף רק כאן, בידי מנהל.")}></sw-state-panel>`}
      ${e.can.manage?o`<h3>${t("נעשה לאחרונה")}</h3>
      ${this.activity===null?o`<sw-state-panel state="loading" compact></sw-state-panel>`:this.activity.length?o`<ul data-activity>${this.activity.map(r=>{const p=ye(r.detail,a);return o`<li class="act" data-action=${r.action}><b>${$e(r.action)}${r.card?.name?`: ${r.card.name}`:""}${p?` · ${p}`:""}</b>
            <span>${ke(r.actor)} · ${A(r.at)}</span></li>`})}</ul>${n>1?o`<sw-pager data-activity-pager .page=${this.activityPage} .pages=${n}
          @page-change=${r=>{this.activityPage=r.detail.page,this.loadActivity()}}></sw-pager>`:m}`:o`<p class="hint" data-activity-empty>${t("עוד לא נעשה כאן דבר.")}</p>`}`:m}
    </section>`}setting(e){return this.data?.settings.find(s=>s.key===e)}async save(e,s){const i=this.data;!i?.building_id||s===e.value||await this.run(()=>te(i.settings_revision,i.building_id,e.key,s,e.per_building),t("נשמר."))}control(e,s,i){if(s&&e.type!=="bool"){const n=e.type==="choice"?z(e.key,String(e.value)):String(e.value??"");return o`<span class="val" data-setting-value=${e.key} title=${n}>${n}</span>`}return e.type==="bool"?o`<sw-toggle size="sm" controlled label=${i} labelHidden .checked=${$(e.value===!0)} ?disabled=${s||this.busy}
        data-setting-control=${e.key} @change=${n=>void this.save(e,F(n))}></sw-toggle>`:e.type==="choice"?o`<sw-dropdown dd-size="sm" label=${i} data-setting-control=${e.key} .value=${String(e.value)}
        .items=${(e.choices??[]).map(n=>({id:n,label:z(e.key,n)}))}
        @change=${n=>{this.busy||this.save(e,n.detail.id)}}></sw-dropdown>`:o`<input type="number" inputmode="numeric" aria-label=${i} data-setting-control=${e.key} min=${e.min??0} max=${e.max??999}
      ?disabled=${this.busy} .value=${$(String(e.value))} @change=${n=>{const a=n.target,r=Number(a.value);if(!Number.isInteger(r)||e.min!=null&&r<e.min||e.max!=null&&r>e.max){this.note=t("ערך בין {min} ל־{max}",{min:e.min??0,max:e.max??0}),a.value=String(e.value);return}this.save(e,r)}}>`}powerRow(e){const s=u("unit",this.kind),i=be(e,s);if(e.kind==="role")return o`<div class="prow" data-role-row=${e.id}><div class="tx"><b>${i.title}</b><span>${i.sub}</span></div>
        <a href=${Pe} data-roles-link>${t("לתפקידים")}</a></div>`;if(e.kind==="door")return o`<div class="prow" data-lock="door" data-door-row=${e.id}><div class="tx"><b>${i.title}</b><span>${i.sub}</span></div>
        <span class="tag"><sw-icon name="lock" size="12"></sw-icon>${P("door")}</span></div>`;const n=this.setting(e.key);if(!n)return m;const a=ne(n);return o`<div class="prow" data-setting=${n.key} data-lock=${a||m} title=${i.sub}>
      <div class="tx"><b>${i.title}</b>${a?o`<span class="lock" data-lock-who=${a}><sw-icon name="lock" size="12"></sw-icon>${P(a)}</span>`:o`<span>${i.sub}</span>`}</div>
      ${this.control(n,!!a,i.title)}</div>`}powersPanel(e){const s=u("committee",this.kind),i=re(e.settings),n=ae[this.group],a=[];let r="";for(const p of n)p.heading!==r&&(r=p.heading,a.push(o`<h3>${ve(r)}</h3>`)),a.push(this.powerRow(p));return o`<section class="panel powers" data-committee-powers>
      <div class="head"><h2>${t("הרשאות {committee}",{committee:s})}</h2><span class="grow"></span>
        <span class="count" data-powers-on>${t("{on} מתוך {of} פעילות",{on:i.on,of:i.of})}</span></div>
      <sw-segmented size="sm" block label=${t("קבוצה")} value=${this.group} data-power-group
        .options=${ie.map(p=>({value:p,label:we(p),attrs:{"data-group":p}}))}
        @change=${p=>this.group=String(p.detail.value)}></sw-segmented>
      ${a}
    </section>`}itemsPanel(e){const s=u("committee",this.kind),i=S(e.can).filter(n=>customElements.get(n.tag));return o`<section class="panel items" data-committee-items>
      <div class="head"><h2>${t("פריטים לשינוי בידי {committee}",{committee:s})}</h2></div>
      <p class="hint">${t("רק מה שמנהל המערכת חשף כאן, בגבולות שנקבעו. כל שינוי נרשם וניתן לביטול.")}</p>
      ${i.length?i.map(n=>{const a=H(n.tag);return J`<${a} data-committee-panel=${n.id} building-id=${e.building_id??""} .members=${e.members}></${a}>`}):o`<sw-state-panel icon="lock" state="empty" compact data-items-state="empty" heading=${t("אין פריטים חשופים")}
        hint=${t("פריט שמנהל המערכת יחשוף יופיע כאן, עם הגבולות שלו.")}></sw-state-panel>`}
    </section>`}memberDialog(){const e=this.member(this.openId);if(!e||!this.data)return m;const s=this.data.can.manage,i=u("unit",this.kind),n=this.busy||!s;return o`<sw-dialog open heading=${e.name||u("formerResident",this.kind)} subheading=${`${i} ${e.unit_label}`}
        @close=${()=>this.openId=""} data-member-dialog=${e.id}>
      <div class="form">
        <sw-field label=${t("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${t("תפקיד בוועד")} value=${e.capacity} ?disabled=${n} data-capacity-pick
            .options=${x.map(a=>({value:a,label:g(a),attrs:{"data-capacity":a}}))}
            @change=${a=>void this.run(()=>k(e.id,e.revision,{capacity:String(a.detail.value)}),t("התפקיד עודכן."))}></sw-segmented>
        </sw-field>
        ${e.role&&v[e.role]?o`<p class="hint">${t('בכרטיס רשום "{label}". זו תווית בלבד.',{label:g(v[e.role])})}</p>`:m}
        <h3>${t("טלפונים למצב ועד")}</h3>
        ${e.devices.length?o`<ul data-phones-list>${e.devices.map(a=>o`<li class="phone" data-phone=${a.id} data-committee=${a.committee}>
            <span class="who"><b>${a.label||(a.kind==="android"?t("אפליקציה"):t("דפדפן"))}</b>
              <span>${a.state==="pending_approval"?t("ממתין לאישור החיבור"):t("מחובר מ־{date}",{date:A(a.paired_at??"")})}</span></span>
            ${a.committee==="approved"?o`<span class="tag ok">${t("מאושר")}</span>`:a.committee==="pending"?o`<span class="tag warn">${t("ביקש אישור")}</span>`:m}
            ${s&&a.committee!=="none"?o`<sw-button size="sm" variant="ghost" data-revoke ?disabled=${this.busy}
              @click=${()=>void this.run(()=>Z(e.id,a.id),a.committee==="pending"?t("הבקשה נדחתה. הטלפון נשאר מחובר לאפליקציה."):t("האישור בוטל. הטלפון נשאר מחובר לאפליקציה."))}>${a.committee==="pending"?t("לדחות"):t("לבטל אישור")}</sw-button>`:m}
            ${s&&ce(a)?o`<sw-button size="sm" variant="primary" data-approve ?disabled=${this.busy||e.state!=="active"}
              @click=${()=>void this.run(()=>Y(e.id,a.id),t("הטלפון אושר למצב ועד."))}>${t("לאשר")}</sw-button>`:m}
          </li>`)}</ul>`:o`<p class="hint" data-no-phones>${t("אין טלפון מחובר למספר של הכרטיס. אחרי שהחבר יתחבר לאפליקציה, אפשר יהיה לאשר אותו כאן.")}</p>`}
      </div>
      ${s?o`<sw-button slot="footer" variant="danger" data-end ?disabled=${this.busy} @click=${()=>{this.ending=e,this.openId=""}}>${t("לסיים חברות")}</sw-button>
        <sw-button slot="footer" data-suspend ?disabled=${this.busy}
          @click=${()=>void this.run(()=>k(e.id,e.revision,{state:e.state==="active"?"suspended":"active"}),e.state==="active"?t("החברות הושהתה."):t("החברות חודשה."))}>${e.state==="active"?t("להשהות"):t("לחדש")}</sw-button>`:m}
      <sw-button slot="footer" @click=${()=>this.openId=""}>${t("סגירה")}</sw-button>
    </sw-dialog>`}endDialog(){const e=this.ending;return e?o`<sw-dialog open heading=${t("סיום חברות")} @close=${()=>this.ending=null} data-end-dialog>
      <div class="form"><p>${t("החברות של {name} תסתיים, ואישורי הטלפונים שלו יבוטלו. הכרטיס נשאר, והפעולה נרשמת ביומן. אפשר להוסיף אותו שוב אחר כך.",{name:e.name})}</p></div>
      <sw-button slot="footer" @click=${()=>this.ending=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-end-run @click=${()=>{this.ending=null,this.run(()=>X(e.id,e.revision),t("החברות הסתיימה."))}}>${t("לסיים")}</sw-button>
    </sw-dialog>`:m}openAdd(){this.note="",this.adding=!0,this.q="",this.addAs="member",this.found=null,this.find()}queueFind(e){this.q=e,clearTimeout(this.findTimer),this.findTimer=setTimeout(()=>void this.find(),250)}async find(){const e=this.data?.building_id;if(!e)return;const s=++this.findSeq;try{const i=await ee(e,this.q.trim(),Te);s===this.findSeq&&(this.found=i.rows)}catch(i){s===this.findSeq&&(this.found=[],this.note=f(i))}}addDialog(){if(!this.adding||!this.data)return m;const e=this.data,s=u("unit",this.kind),i=new Set(e.members.map(a=>a.card_id)),n=a=>{this.adding=!1,this.run(()=>Q(e.building_id,a.id,this.addAs),t("נוספה חברות: {name}.",{name:a.name}))};return o`<sw-dialog open heading=${t("הוספת חבר")} @close=${()=>this.adding=!1} data-add-dialog>
      <div class="form">
        <sw-field label=${t("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${t("תפקיד בוועד")} value=${this.addAs} data-add-capacity
            .options=${x.map(a=>({value:a,label:g(a),attrs:{"data-capacity":a}}))}
            @change=${a=>this.addAs=String(a.detail.value)}></sw-segmented>
        </sw-field>
        <sw-field label=${t("חיפוש לפי שם או {unit}",{unit:s})}><input type="search" data-add-search autocomplete="off" .value=${$(this.q)}
          @input=${a=>this.queueFind(a.target.value)}></sw-field>
        ${this.found===null?o`<sw-state-panel state="loading" compact></sw-state-panel>`:this.found.length?o`<ul data-add-results>${this.found.map(a=>o`<li class="pick" data-card=${a.id}>
              <span class="who"><b title=${a.name}>${a.name}</b><span>${s} ${a.unit_label}${a.role&&v[a.role]?` · ${t("תווית: {label}",{label:g(v[a.role])})}`:""}</span></span>
              ${i.has(a.id)?o`<span class="tag">${t("כבר חבר")}</span>`:o`<sw-button size="sm" data-add-card ?disabled=${this.busy} @click=${()=>n(a)}>${t("להוסיף")}</sw-button>`}
            </li>`)}</ul>`:o`<p class="hint" data-add-none>${t("לא נמצאו כרטיסים.")}</p>`}
      </div>
      <sw-button slot="footer" @click=${()=>this.adding=!1}>${t("סגירה")}</sw-button>
    </sw-dialog>`}buildingPicker(e){return e.buildings.length<2?m:e.buildings.length<=4?o`<sw-segmented size="sm" label=${t("בניין")} value=${e.building_id??""} data-building-pick
        .options=${e.buildings.map(s=>({value:s.id,label:s.name,attrs:{"data-building":s.id}}))}
        @change=${s=>this.pickBuilding(String(s.detail.value))}></sw-segmented>`:o`<sw-dropdown dd-size="sm" label=${t("בניין")} data-building-pick .value=${e.building_id??""}
      .items=${e.buildings.map(s=>({id:s.id,label:s.name}))}
      @change=${s=>this.pickBuilding(s.detail.id)}></sw-dropdown>`}render(){if(this.forbidden)return o`<sw-state-panel icon="lock" state="empty" forbidden heading=${t("אין לך הרשאה לנהל את הוועד")}></sw-state-panel>`;if(this.error&&!this.data)return o`<sw-state-panel state="error" heading=${t("לא ניתן לטעון את מסך הוועד")} hint=${this.error}
      actionLabel=${t("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;const e=this.data;if(!e)return o`<sw-state-panel state="loading"></sw-state-panel>`;if(me(e.kind),!e.building_id)return o`<sw-state-panel icon="building" state="empty" heading=${t("אין בניין להצגה")}></sw-state-panel>`;const s=u("committee",this.kind),i=n=>n==="committee"?s:t(n==="powers"?"מה מותר":"פריטים");return o`<div class="top">
        ${this.buildingPicker(e)}
        <span class="grow"></span>
        <sw-segmented class="steps" size="sm" label=${t("שלב")} value=${this.step} data-step-pick
          .options=${se.map(n=>({value:n,label:i(n),attrs:{"data-step":n}}))}
          @change=${n=>this.step=String(n.detail.value)}></sw-segmented>
      </div>
      ${this.note?o`<p class="note" role="status" data-committee-note>${this.note}</p>`:m}
      <div class="cols" data-step=${this.step}>
        ${this.committeePanel(e)}${this.powersPanel(e)}${this.itemsPanel(e)}
      </div>${this.memberDialog()}${this.endDialog()}${this.addDialog()}`}};d.styles=j`
    :host { display: block; min-inline-size: 0; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-3); margin-block-end: var(--sw-s-3); }
    .top .grow { flex: 1 1 auto; }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); margin: 0 0 var(--sw-s-2); }
    .cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-gap-lg, var(--sw-s-4)); align-items: start; }
    .panel { background: var(--sw-surface-solid, var(--sw-surface)); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg);
      padding: var(--sw-s-3) var(--sw-s-4); min-inline-size: 0; display: grid; gap: var(--sw-s-2); align-content: start; }
    .head { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    h2 { margin: 0; font-size: var(--sw-fs-lg); color: var(--sw-heading); font-weight: var(--sw-fw-semibold); }
    h3 { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    .count { color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; }
    .head .grow { flex: 1 1 auto; }
    .hint { color: var(--sw-text-3); font-size: var(--sw-fs-sm); margin: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    button.member { all: unset; box-sizing: border-box; inline-size: 100%; display: flex; align-items: center; gap: var(--sw-s-2); cursor: pointer;
      padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    button.member:hover { background: var(--sw-surface-3); }
    button.member:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    .who { flex: 1 1 auto; min-inline-size: 0; display: grid; }
    .who b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .who span { color: var(--sw-text-2); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .tag { display: inline-flex; align-items: center; gap: var(--sw-s-1); padding: 0 var(--sw-s-2); min-block-size: var(--sw-s-5); border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-xs, 0.75rem); font-weight: var(--sw-fw-semibold); white-space: nowrap; background: var(--sw-surface-3); color: var(--sw-text-2); flex: none; }
    .tag[data-capacity='chair'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); }
    .tag[data-capacity='treasurer'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .tag.ok { background: var(--sw-success-soft); color: var(--sw-success-text); }
    .tag.warn { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
    .act { display: grid; gap: 0; padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .act b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .act span { color: var(--sw-text-2); font-size: var(--sw-fs-xs, 0.75rem); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .prow { display: flex; align-items: center; gap: var(--sw-s-3); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    .prow[data-lock='door'] { background: transparent; border: thin dashed var(--sw-border); }
    .prow .tx { flex: 1 1 auto; min-inline-size: 0; display: grid; }
    .prow .tx b { color: var(--sw-heading); font-weight: var(--sw-fw-semibold); font-size: var(--sw-fs-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .prow .tx span { color: var(--sw-text-2); font-size: var(--sw-fs-xs, 0.75rem); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: inline-flex; align-items: center; gap: var(--sw-s-1); }
    .prow .tx span.lock { color: var(--sw-text-3); }
    .prow sw-dropdown { flex: none; max-inline-size: 10rem; min-inline-size: 0; }
    .prow input { flex: none; inline-size: 4.5rem; font-variant-numeric: tabular-nums; }
    .prow .val { flex: none; color: var(--sw-text-2); font-size: var(--sw-fs-sm); white-space: nowrap; max-inline-size: 10rem; overflow: hidden; text-overflow: ellipsis; }
    .prow a { color: var(--sw-accent); font-size: var(--sw-fs-sm); white-space: nowrap; }
    .form { display: grid; gap: var(--sw-s-3); }
    .form p { margin: 0; color: var(--sw-text); overflow-wrap: anywhere; }
    .phone { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .phone .who span { white-space: normal; }
    .pick { display: flex; align-items: center; gap: var(--sw-s-2); padding: var(--sw-s-1) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    input { font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); box-sizing: border-box; min-inline-size: 0; }
    input:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[type='search'] { inline-size: 100%; }
    .steps { display: none; }
    @media (max-width: 63.9375em) {
      .cols { grid-template-columns: minmax(0, 1fr); }
      .cols > section { display: none; }
      .cols[data-step='committee'] > .committee, .cols[data-step='powers'] > .powers, .cols[data-step='items'] > .items { display: grid; }
      .steps { display: inline-flex; }
    }
  `;c([l()],d.prototype,"data",2);c([l()],d.prototype,"error",2);c([l()],d.prototype,"forbidden",2);c([l()],d.prototype,"note",2);c([l()],d.prototype,"busy",2);c([l()],d.prototype,"memberPage",2);c([l()],d.prototype,"group",2);c([l()],d.prototype,"step",2);c([l()],d.prototype,"rows",2);c([l()],d.prototype,"activity",2);c([l()],d.prototype,"activityTotal",2);c([l()],d.prototype,"activityPage",2);c([l()],d.prototype,"openId",2);c([l()],d.prototype,"ending",2);c([l()],d.prototype,"adding",2);c([l()],d.prototype,"q",2);c([l()],d.prototype,"found",2);c([l()],d.prototype,"addAs",2);c([l()],d.prototype,"panelsLoaded",2);d=c([B("tenants-committee")],d);const Le=Object.freeze(Object.defineProperty({__proto__:null,get TenantsCommittee(){return d}},Symbol.toStringTag,{value:"Module"}));export{Le as a,t};
