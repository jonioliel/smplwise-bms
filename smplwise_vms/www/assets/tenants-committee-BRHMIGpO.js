const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{bl as O,cj as k,bv as M,ci as w,J as b,bm as I,cJ as L,bi as D,a as N,c as F,z as f,A as l,f5 as g,b as n,as as W,u as j,n as B,o as c,q as H}from"./index-DPJXFNu7.js";import{l as $}from"./live-lIaxqaAU.js";import{s as J,u as K}from"./static-DnWuDqZ5.js";import"./sw-pager-iQBJdKgr.js";import{s as V}from"./tenants-C6QBKV9B.js";import{a as R}from"./tenants-screens-BA7NROgC.js";import{_ as G}from"./sw-logo-art-PLtEZJxU.js";import{u as y}from"./unit-name-Cu8JqFQB.js";const U=e=>O("tenants/committee"+(e?k({building_id:e}):"")),Q=(e,s,a)=>O("tenants/committee/activity"+k({building_id:e,offset:s,limit:a})),X=(e,s,a)=>b("tenants/committee/members",{building_id:e,card_id:s,capacity:a}),_=(e,s,a)=>M(w`tenants/committee/members/${e}`,{revision:s,...a}),Y=(e,s)=>I(w`tenants/committee/members/${e}`+k({revision:s}),{method:"DELETE"}),Z=(e,s)=>b(w`tenants/committee/devices/${s}/approve`,{member_id:e}),ee=(e,s)=>b(w`tenants/committee/devices/${s}/revoke`,{member_id:e}),te=(e,s,a)=>b(w`tenants/buildings/${e}/cards/search`,{q:s,status:"current",offset:0,limit:a});function se(e,s,a,i,o){return V(o?{revision:e,buildings:{[s]:{[a]:i}}}:{revision:e,values:{[a]:i}})}const ie=["committee","powers","items"],ae=["app","residents","schedules","access"],ne={app:[{kind:"setting",key:"committee.app",heading:"mode"},{kind:"setting",key:"committee.app_devices",heading:"mode"},{kind:"setting",key:"committee.messages",heading:"messages"},{kind:"setting",key:"committee.app_messages_per_day",heading:"messages"},{kind:"setting",key:"committee.app_links",heading:"messages"}],residents:[{kind:"setting",key:"committee.phones",heading:"residents"},{kind:"setting",key:"committee.file",heading:"residents"},{kind:"role",id:"cards",heading:"residents"},{kind:"setting",key:"committee.payments",heading:"payments"},{kind:"role",id:"charges",heading:"payments"}],schedules:[{kind:"setting",key:"committee.schedules",heading:"schedules"},{kind:"setting",key:"committee.schedules_by",heading:"schedules"},{kind:"setting",key:"committee.schedules_devices",heading:"schedules"},{kind:"setting",key:"committee.schedules_per_day",heading:"schedules"},{kind:"setting",key:"committee.undo_hours",heading:"schedules"}],access:[{kind:"door",id:"door_app",heading:"access"},{kind:"door",id:"door_remote",heading:"access"}]};function oe(e){return e?e.locked?"door":e.may_change?"":e.who:"mgmt"}function re(e){return e.type==="bool"?e.value===!0:e.type==="choice"?e.value!=="off"&&e.value!=="nobody":!0}function de(e){const s=e.filter(a=>!a.locked&&a.type!=="int"&&a.key.startsWith("committee."));return{on:s.filter(re).length,of:s.length}}function ce(e){return e.devices.some(s=>s.committee==="approved")?"approved":e.devices.some(s=>s.committee==="pending")?"pending":e.devices.length?"unapproved":"none"}const le=e=>e.state==="active"&&e.committee!=="approved";function me(e,s,a){const i=Math.max(1,Math.ceil(e.length/Math.max(1,a))),o=Math.min(Math.max(1,s),i);return{rows:e.slice((o-1)*a,o*a),page:o,pages:i}}function x(e,s){return s?e>=800?{members:3,activity:3}:e>=700?{members:2,activity:3}:{members:2,activity:2}:e>=860?{members:4,activity:5}:{members:3,activity:3}}const z=["chair","treasurer","member"],u=L("msg/tenants-committee",D("en","i18n/msg/tenants-committee","en"));let q="residential";function pe(e){q=e}const ue={ועד:()=>u("נציגות"),הוועד:()=>u("הנציגות"),בוועד:()=>u("בנציגות"),לוועד:()=>u("לנציגות"),מהוועד:()=>u("מהנציגות"),שהוועד:()=>u("שהנציגות")},he=/(^|[^\u0590-\u05FF])(ועד|הוועד|בוועד|לוועד|מהוועד|שהוועד)(?=$|[^\u0590-\u05FF])/g;function ge(e){return q==="commercial"?e.replace(he,(s,a,i)=>a+(ue[i]?.()??i)):e}const t=(e,s)=>ge(u(e,s)),h=e=>t(e==="chair"?"יו״ר":e==="treasurer"?"גזבר":"חבר"),we=e=>t(e==="approved"?"טלפון מאושר":e==="pending"?"טלפון ממתין לאישור":e==="unapproved"?"טלפון לא אושר":"אין טלפון מחובר"),ve=e=>t(e==="app"?"בטלפון":e==="residents"?"דיירים":e==="schedules"?"תזמונים":"גישה"),be=e=>({mode:t("מצב ועד"),messages:t("הודעות"),residents:t("דיירים"),payments:t("תשלומים"),schedules:t("תזמונים"),access:t("גישה")})[e]??e;function fe(e){return e.kind==="role"?e.id==="cards"?{title:t("הוספה ועדכון של דיירים"),sub:t("לפי תפקיד, לא הגדרה של הבניין")}:{title:t("פתיחת דרישות תשלום"),sub:t("לפי תפקיד, לא הגדרה של הבניין")}:e.kind==="door"?e.id==="door_app"?{title:t("בקשת גישה לדלת עבור דייר"),sub:t("נעול: גישה לדלתות אינה בסמכות הוועד")}:{title:t("פתיחת דלת מרחוק"),sub:t("נעול: אין פתיחת דלת ממצב ועד")}:{"committee.app":{title:t("מצב ועד באפליקציה"),sub:t("כיבוי עוצר מיד את מצב הוועד בבניין. החברות נשמרת")},"committee.app_devices":{title:t("טלפונים במצב ועד"),sub:t("לכל הבניינים")},"committee.messages":{title:t("שליחת הודעות לדיירי הבניין"),sub:t("גם מהמחשב, למי שמחזיק את ההרשאה")},"committee.app_messages_per_day":{title:t("הודעות מהטלפון ביום"),sub:t("לבניין, מכל חברי הוועד יחד")},"committee.app_links":{title:t("קישורים בהודעה מהטלפון"),sub:t("כבוי: הודעה עם כתובת אינטרנט מזוהה לא נשלחת")},"committee.phones":{title:t("מספרי הטלפון של הדיירים"),sub:t("כבוי: שם ויחידה בלבד")},"committee.file":{title:t("תיק הדייר"),sub:t("כמה מהתיק הוועד רואה")},"committee.payments":{title:t('אישור "שילמתי"'),sub:t("מי בוועד מסמן תשלום כשולם")},"committee.schedules":{title:t("שינוי תזמונים בידי הוועד"),sub:t("רק פריטים שמנהל המערכת חשף")},"committee.schedules_by":{title:t("מי בוועד משנה"),sub:t("כשהשינוי מותר")},"committee.schedules_devices":{title:t("מאילו טלפונים"),sub:t("לכל הבניינים")},"committee.schedules_per_day":{title:t("שינויים לפריט ביום"),sub:t("לכל הבניינים")},"committee.undo_hours":{title:t("חלון הביטול"),sub:t("שעות, לכל הבניינים")}}[e.key]??{title:R(`k.${e.key}`),sub:""}}const P=(e,s)=>R(`c.${e}.${s}`),T=e=>t(e==="door"?"נעול":e==="sys"?"רק מנהל המערכת משנה":"רק חברת הניהול משנה"),$e={"committee.member_added":()=>t("חברות חדשה"),"committee.member_changed":()=>t("שינוי בחברות"),"committee.member_ended":()=>t("החברות הסתיימה"),"committee.device_asked":()=>t("טלפון ביקש מצב ועד"),"committee.device_approved":()=>t("טלפון אושר"),"committee.device_revoked":()=>t("אישור טלפון בוטל"),"committee.message_sent":()=>t("הודעה מהטלפון"),"committee.item_exposed":()=>t("פריט נחשף"),"committee.item_changed":()=>t("גבולות פריט שונו"),"committee.item_withdrawn":()=>t("פריט הוסר"),"committee.item_broken":()=>t("פריט השתנה במקום אחר"),"committee.change_requested":()=>t("בקשת שינוי"),"committee.change_applied":()=>t("שינוי בוצע"),"committee.change_declined":()=>t("שינוי נדחה"),"committee.change_failed":()=>t("שינוי נכשל"),"committee.change_undone":()=>t("שינוי בוטל"),"committee.change_expired":()=>t("בקשת שינוי פגה"),"committee.limited":()=>t("ניסיונות מעבר למגבלה")},ye=e=>($e[e]??(()=>t("פעולה")))(),S={moved:()=>t("עבר ליחידה אחרת"),card_removed:()=>t("הכרטיס הוסר"),number_changed:()=>t("המספר השתנה"),member_ended:()=>t("החברות הסתיימה"),device_ended:()=>t("הטלפון נותק")};function ke(e){const s=[],a=e.capacity;typeof a=="string"?s.push(h(a)):a&&typeof a=="object"&&"to"in a&&s.push(h(a.to));const i=e.state;i&&typeof i=="object"&&"to"in i&&s.push(i.to==="suspended"?t("הושהתה"):t("חודשה"));const o=e.reason;return typeof o=="string"&&o in S&&s.push(S[o]()),s.join(" · ")}const _e=e=>e.name||(e.kind==="system"?t("המערכת"):e.kind==="resident"?t("מהטלפון"):t("משתמש שהוסר")),C=new Map;function xe(e){C.set(e.id,e)}function A(e){return[...C.values()].filter(s=>!s.need?.length||s.need.some(a=>e[a])).sort((s,a)=>s.order-a.order||s.id.localeCompare(a.id))}xe({id:"schedules",tag:"tenants-committee-items",order:10,load:()=>G(()=>import("./committee-items-panel-C0R1MJxT.js"),__vite__mapDeps([0]),import.meta.url),need:["expose","approve"]});var ze=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,d=(e,s,a,i)=>{for(var o=i>1?void 0:i?Pe(s,a):s,m=e.length-1,p;m>=0;m--)(p=e[m])&&(o=(i?p(s,a,o):p(o))||o);return i&&o&&ze(s,a,o),o};const Te="#/system/access",Se=6,Ae="(max-width: 63.9375em)",Ee=()=>typeof matchMedia=="function"&&matchMedia(Ae).matches,E=e=>{const s=new Date(e);return Number.isNaN(s.getTime())?"":s.toLocaleString(j(),{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})},v={committee:"member",committee_chair:"chair",committee_treasurer:"treasurer"};let r=class extends N{constructor(){super(...arguments),this.data=null,this.error="",this.forbidden=!1,this.note="",this.busy=!1,this.memberPage=1,this.group="app",this.step="committee",this.rows=x(900,!1),this.activity=null,this.activityTotal=0,this.activityPage=1,this.openId="",this.ending=null,this.adding=!1,this.q="",this.found=null,this.addAs="member",this.panelsLoaded=0,this.seq=0,this.findSeq=0,this.onResize=()=>this.fit()}connectedCallback(){super.connectedCallback(),this.fit(),window.addEventListener("resize",this.onResize),this.load()}disconnectedCallback(){window.removeEventListener("resize",this.onResize),clearTimeout(this.findTimer),super.disconnectedCallback()}fit(){const e=x(window.innerHeight,Ee());(e.members!==this.rows.members||e.activity!==this.rows.activity)&&(this.rows=e,this.activityPage=1,this.data?.building_id&&this.data.can.manage&&this.loadActivity())}get kind(){return this.data?.kind??"residential"}async load(e){const s=++this.seq;this.error="";try{const a=await U(e??this.data?.building_id??void 0);if(s!==this.seq)return;this.data=a,this.loadPanels(a),a.building_id&&a.can.manage&&this.loadActivity()}catch(a){if(s!==this.seq)return;a instanceof F&&a.status===403?this.forbidden=!0:this.error=f(a)||t("לא ניתן לטעון את מסך הוועד")}}loadPanels(e){for(const s of A(e.can))customElements.get(s.tag)||s.load().then(()=>{this.panelsLoaded+=1},()=>{})}async loadActivity(){const e=this.data?.building_id;if(!e)return;const s=this.rows.activity;try{const a=await Q(e,(this.activityPage-1)*s,s);if(e!==this.data?.building_id)return;this.activity=a.rows,this.activityTotal=a.total}catch{this.activity=[]}}pickBuilding(e){!this.data||e===this.data.building_id||(this.memberPage=1,this.activityPage=1,this.activity=null,this.load(e))}async run(e,s){this.busy=!0,this.note="";try{await e(),this.note=s}catch(a){this.note=f(a)}finally{this.busy=!1,await this.load()}}member(e){return this.data?.members.find(s=>s.id===e)}memberRow(e){const s=ce(e);return n`<li><button class="member" type="button" data-member=${e.id} data-state=${e.state} title=${e.name}
        @click=${()=>{this.note="",this.openId=e.id}}>
      <sw-avatar decorative name=${e.name||"?"} size="32"></sw-avatar>
      <span class="who"><b>${e.name||g("formerResident",this.kind)}</b>
        <span>${y(e)} · <span data-phones=${s}>${we(s)}</span></span></span>
      ${e.state==="suspended"?n`<span class="tag warn" data-suspended>${t("מושהה")}</span>`:l}
      <span class="tag" data-capacity=${e.capacity}>${h(e.capacity)}</span>
    </button></li>`}committeePanel(e){const s=g("committee",this.kind),a=me(e.members,this.memberPage,this.rows.members),i=Math.max(1,Math.ceil(this.activityTotal/this.rows.activity));return n`<section class="panel committee" data-committee-members>
      <div class="head"><h2>${s}</h2><span class="count" data-member-count>${e.counts.members===1?t("חבר אחד"):t("{n} חברים",{n:e.counts.members})}${e.counts.suspended?` · ${e.counts.suspended===1?t("אחד מושהה"):t("{n} מושהים",{n:e.counts.suspended})}`:""}</span>
        <span class="grow"></span>
        ${e.can.manage?n`<sw-button size="sm" icon="plus" data-add-member ?disabled=${this.busy} @click=${()=>this.openAdd()}>${t("הוספת חבר")}</sw-button>`:l}</div>
      ${a.rows.length?n`<ul data-member-list>${a.rows.map(o=>this.memberRow(o))}</ul>
        ${a.pages>1?n`<sw-pager data-member-pager .page=${a.page} .pages=${a.pages} @page-change=${o=>this.memberPage=o.detail.page}></sw-pager>`:l}`:n`<sw-state-panel icon="users" state="empty" compact data-committee-state="empty" heading=${t("עדיין אין חברים")}
          hint=${t("תפקיד בכרטיס הוא תווית בלבד. חבר נוסף רק כאן, בידי מנהל.")}></sw-state-panel>`}
      ${e.can.manage?n`<h3>${t("נעשה לאחרונה")}</h3>
      ${this.activity===null?n`<sw-state-panel state="loading" compact></sw-state-panel>`:this.activity.length?n`<ul data-activity>${this.activity.map(o=>{const m=ke(o.detail);return n`<li class="act" data-action=${o.action}><b>${ye(o.action)}${o.card?.name?`: ${o.card.name}`:""}${m?` · ${m}`:""}</b>
            <span>${_e(o.actor)} · ${E(o.at)}</span></li>`})}</ul>${i>1?n`<sw-pager data-activity-pager .page=${this.activityPage} .pages=${i}
          @page-change=${o=>{this.activityPage=o.detail.page,this.loadActivity()}}></sw-pager>`:l}`:n`<p class="hint" data-activity-empty>${t("עוד לא נעשה כאן דבר.")}</p>`}`:l}
    </section>`}setting(e){return this.data?.settings.find(s=>s.key===e)}async save(e,s){const a=this.data;!a?.building_id||s===e.value||await this.run(()=>se(a.settings_revision,a.building_id,e.key,s,e.per_building),t("נשמר."))}control(e,s,a){if(s&&e.type!=="bool"){const i=e.type==="choice"?P(e.key,String(e.value)):String(e.value??"");return n`<span class="val" data-setting-value=${e.key} title=${i}>${i}</span>`}return e.type==="bool"?n`<sw-toggle size="sm" controlled label=${a} labelHidden .checked=${$(e.value===!0)} ?disabled=${s||this.busy}
        data-setting-control=${e.key} @change=${i=>void this.save(e,W(i))}></sw-toggle>`:e.type==="choice"?n`<sw-dropdown dd-size="sm" label=${a} data-setting-control=${e.key} .value=${String(e.value)}
        .items=${(e.choices??[]).map(i=>({id:i,label:P(e.key,i)}))}
        @change=${i=>{this.busy||this.save(e,i.detail.id)}}></sw-dropdown>`:n`<input type="number" inputmode="numeric" aria-label=${a} data-setting-control=${e.key} min=${e.min??0} max=${e.max??999}
      ?disabled=${this.busy} .value=${$(String(e.value))} @change=${i=>{const o=i.target,m=Number(o.value);if(!Number.isInteger(m)||e.min!=null&&m<e.min||e.max!=null&&m>e.max){this.note=t("ערך בין {min} ל־{max}",{min:e.min??0,max:e.max??0}),o.value=String(e.value);return}this.save(e,m)}}>`}powerRow(e){const s=fe(e);if(e.kind==="role")return n`<div class="prow" data-role-row=${e.id}><div class="tx"><b>${s.title}</b><span>${s.sub}</span></div>
        <a href=${Te} data-roles-link>${t("לתפקידים")}</a></div>`;if(e.kind==="door")return n`<div class="prow" data-lock="door" data-door-row=${e.id}><div class="tx"><b>${s.title}</b><span>${s.sub}</span></div>
        <span class="tag"><sw-icon name="lock" size="12"></sw-icon>${T("door")}</span></div>`;const a=this.setting(e.key);if(!a)return l;const i=oe(a);return n`<div class="prow" data-setting=${a.key} data-lock=${i||l} title=${s.sub}>
      <div class="tx"><b>${s.title}</b>${i?n`<span class="lock" data-lock-who=${i}><sw-icon name="lock" size="12"></sw-icon>${T(i)}</span>`:n`<span>${s.sub}</span>`}</div>
      ${this.control(a,!!i,s.title)}</div>`}powersPanel(e){const s=g("committee",this.kind),a=de(e.settings),i=ne[this.group],o=[];let m="";for(const p of i)p.heading!==m&&(m=p.heading,o.push(n`<h3>${be(m)}</h3>`)),o.push(this.powerRow(p));return n`<section class="panel powers" data-committee-powers>
      <div class="head"><h2>${t("הרשאות {committee}",{committee:s})}</h2><span class="grow"></span>
        <span class="count" data-powers-on>${t("{on} מתוך {of} פעילות",{on:a.on,of:a.of})}</span></div>
      <sw-segmented size="sm" block label=${t("קבוצה")} value=${this.group} data-power-group
        .options=${ae.map(p=>({value:p,label:ve(p),attrs:{"data-group":p}}))}
        @change=${p=>this.group=String(p.detail.value)}></sw-segmented>
      ${o}
    </section>`}itemsPanel(e){const s=g("committee",this.kind),a=A(e.can).filter(i=>customElements.get(i.tag));return n`<section class="panel items" data-committee-items>
      <div class="head"><h2>${t("פריטים לשינוי בידי {committee}",{committee:s})}</h2></div>
      <p class="hint">${t("רק מה שמנהל המערכת חשף כאן, בגבולות שנקבעו. כל שינוי נרשם וניתן לביטול.")}</p>
      ${a.length?a.map(i=>{const o=J(i.tag);return K`<${o} data-committee-panel=${i.id} building-id=${e.building_id??""} .members=${e.members}></${o}>`}):n`<sw-state-panel icon="lock" state="empty" compact data-items-state="empty" heading=${t("אין פריטים חשופים")}
        hint=${t("פריט שמנהל המערכת יחשוף יופיע כאן, עם הגבולות שלו.")}></sw-state-panel>`}
    </section>`}memberDialog(){const e=this.member(this.openId);if(!e||!this.data)return l;const s=this.data.can.manage,a=this.busy||!s;return n`<sw-dialog open heading=${e.name||g("formerResident",this.kind)} subheading=${y(e)}
        @close=${()=>this.openId=""} data-member-dialog=${e.id}>
      <div class="form">
        <sw-field label=${t("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${t("תפקיד בוועד")} value=${e.capacity} ?disabled=${a} data-capacity-pick
            .options=${z.map(i=>({value:i,label:h(i),attrs:{"data-capacity":i}}))}
            @change=${i=>void this.run(()=>_(e.id,e.revision,{capacity:String(i.detail.value)}),t("התפקיד עודכן."))}></sw-segmented>
        </sw-field>
        ${e.role&&v[e.role]?n`<p class="hint">${t('בכרטיס רשום "{label}". זו תווית בלבד.',{label:h(v[e.role])})}</p>`:l}
        <h3>${t("טלפונים למצב ועד")}</h3>
        ${e.devices.length?n`<ul data-phones-list>${e.devices.map(i=>n`<li class="phone" data-phone=${i.id} data-committee=${i.committee}>
            <span class="who"><b>${i.label||(i.kind==="android"?t("אפליקציה"):t("דפדפן"))}</b>
              <span>${i.state==="pending_approval"?t("ממתין לאישור החיבור"):t("מחובר מ־{date}",{date:E(i.paired_at??"")})}</span></span>
            ${i.committee==="approved"?n`<span class="tag ok">${t("מאושר")}</span>`:i.committee==="pending"?n`<span class="tag warn">${t("ביקש אישור")}</span>`:l}
            ${s&&i.committee!=="none"?n`<sw-button size="sm" variant="ghost" data-revoke ?disabled=${this.busy}
              @click=${()=>void this.run(()=>ee(e.id,i.id),i.committee==="pending"?t("הבקשה נדחתה. הטלפון נשאר מחובר לאפליקציה."):t("האישור בוטל. הטלפון נשאר מחובר לאפליקציה."))}>${i.committee==="pending"?t("לדחות"):t("לבטל אישור")}</sw-button>`:l}
            ${s&&le(i)?n`<sw-button size="sm" variant="primary" data-approve ?disabled=${this.busy||e.state!=="active"}
              @click=${()=>void this.run(()=>Z(e.id,i.id),t("הטלפון אושר למצב ועד."))}>${t("לאשר")}</sw-button>`:l}
          </li>`)}</ul>`:n`<p class="hint" data-no-phones>${t("אין טלפון מחובר למספר של הכרטיס. אחרי שהחבר יתחבר לאפליקציה, אפשר יהיה לאשר אותו כאן.")}</p>`}
      </div>
      ${s?n`<sw-button slot="footer" variant="danger" data-end ?disabled=${this.busy} @click=${()=>{this.ending=e,this.openId=""}}>${t("לסיים חברות")}</sw-button>
        <sw-button slot="footer" data-suspend ?disabled=${this.busy}
          @click=${()=>void this.run(()=>_(e.id,e.revision,{state:e.state==="active"?"suspended":"active"}),e.state==="active"?t("החברות הושהתה."):t("החברות חודשה."))}>${e.state==="active"?t("להשהות"):t("לחדש")}</sw-button>`:l}
      <sw-button slot="footer" @click=${()=>this.openId=""}>${t("סגירה")}</sw-button>
    </sw-dialog>`}endDialog(){const e=this.ending;return e?n`<sw-dialog open heading=${t("סיום חברות")} @close=${()=>this.ending=null} data-end-dialog>
      <div class="form"><p>${t("החברות של {name} תסתיים, ואישורי הטלפונים שלו יבוטלו. הכרטיס נשאר, והפעולה נרשמת ביומן. אפשר להוסיף אותו שוב אחר כך.",{name:e.name})}</p></div>
      <sw-button slot="footer" @click=${()=>this.ending=null}>${t("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-end-run @click=${()=>{this.ending=null,this.run(()=>Y(e.id,e.revision),t("החברות הסתיימה."))}}>${t("לסיים")}</sw-button>
    </sw-dialog>`:l}openAdd(){this.note="",this.adding=!0,this.q="",this.addAs="member",this.found=null,this.find()}queueFind(e){this.q=e,clearTimeout(this.findTimer),this.findTimer=setTimeout(()=>void this.find(),250)}async find(){const e=this.data?.building_id;if(!e)return;const s=++this.findSeq;try{const a=await te(e,this.q.trim(),Se);s===this.findSeq&&(this.found=a.rows)}catch(a){s===this.findSeq&&(this.found=[],this.note=f(a))}}addDialog(){if(!this.adding||!this.data)return l;const e=this.data,s=new Set(e.members.map(i=>i.card_id)),a=i=>{this.adding=!1,this.run(()=>X(e.building_id,i.id,this.addAs),t("נוספה חברות: {name}.",{name:i.name}))};return n`<sw-dialog open heading=${t("הוספת חבר")} @close=${()=>this.adding=!1} data-add-dialog>
      <div class="form">
        <sw-field label=${t("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${t("תפקיד בוועד")} value=${this.addAs} data-add-capacity
            .options=${z.map(i=>({value:i,label:h(i),attrs:{"data-capacity":i}}))}
            @change=${i=>this.addAs=String(i.detail.value)}></sw-segmented>
        </sw-field>
        <sw-field label=${t("חיפוש לפי שם או יחידה")}><input type="search" data-add-search autocomplete="off" .value=${$(this.q)}
          @input=${i=>this.queueFind(i.target.value)}></sw-field>
        ${this.found===null?n`<sw-state-panel state="loading" compact></sw-state-panel>`:this.found.length?n`<ul data-add-results>${this.found.map(i=>n`<li class="pick" data-card=${i.id}>
              <span class="who"><b title=${i.name}>${i.name}</b><span>${y(i)}${i.role&&v[i.role]?` · ${t("תווית: {label}",{label:h(v[i.role])})}`:""}</span></span>
              ${s.has(i.id)?n`<span class="tag">${t("כבר חבר")}</span>`:n`<sw-button size="sm" data-add-card ?disabled=${this.busy} @click=${()=>a(i)}>${t("להוסיף")}</sw-button>`}
            </li>`)}</ul>`:n`<p class="hint" data-add-none>${t("לא נמצאו כרטיסים.")}</p>`}
      </div>
      <sw-button slot="footer" @click=${()=>this.adding=!1}>${t("סגירה")}</sw-button>
    </sw-dialog>`}buildingPicker(e){return e.buildings.length<2?l:e.buildings.length<=4?n`<sw-segmented size="sm" label=${t("בניין")} value=${e.building_id??""} data-building-pick
        .options=${e.buildings.map(s=>({value:s.id,label:s.name,attrs:{"data-building":s.id}}))}
        @change=${s=>this.pickBuilding(String(s.detail.value))}></sw-segmented>`:n`<sw-dropdown dd-size="sm" label=${t("בניין")} data-building-pick .value=${e.building_id??""}
      .items=${e.buildings.map(s=>({id:s.id,label:s.name}))}
      @change=${s=>this.pickBuilding(s.detail.id)}></sw-dropdown>`}render(){if(this.forbidden)return n`<sw-state-panel icon="lock" state="empty" forbidden heading=${t("אין לך הרשאה לנהל את הוועד")}></sw-state-panel>`;if(this.error&&!this.data)return n`<sw-state-panel state="error" heading=${t("לא ניתן לטעון את מסך הוועד")} hint=${this.error}
      actionLabel=${t("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;const e=this.data;if(!e)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(pe(e.kind),!e.building_id)return n`<sw-state-panel icon="building" state="empty" heading=${t("אין בניין להצגה")}></sw-state-panel>`;const s=g("committee",this.kind),a=i=>i==="committee"?s:t(i==="powers"?"מה מותר":"פריטים");return n`<div class="top">
        ${this.buildingPicker(e)}
        <span class="grow"></span>
        <sw-segmented class="steps" size="sm" label=${t("שלב")} value=${this.step} data-step-pick
          .options=${ie.map(i=>({value:i,label:a(i),attrs:{"data-step":i}}))}
          @change=${i=>this.step=String(i.detail.value)}></sw-segmented>
      </div>
      ${this.note?n`<p class="note" role="status" data-committee-note>${this.note}</p>`:l}
      <div class="cols" data-step=${this.step}>
        ${this.committeePanel(e)}${this.powersPanel(e)}${this.itemsPanel(e)}
      </div>${this.memberDialog()}${this.endDialog()}${this.addDialog()}`}};r.styles=B`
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
  `;d([c()],r.prototype,"data",2);d([c()],r.prototype,"error",2);d([c()],r.prototype,"forbidden",2);d([c()],r.prototype,"note",2);d([c()],r.prototype,"busy",2);d([c()],r.prototype,"memberPage",2);d([c()],r.prototype,"group",2);d([c()],r.prototype,"step",2);d([c()],r.prototype,"rows",2);d([c()],r.prototype,"activity",2);d([c()],r.prototype,"activityTotal",2);d([c()],r.prototype,"activityPage",2);d([c()],r.prototype,"openId",2);d([c()],r.prototype,"ending",2);d([c()],r.prototype,"adding",2);d([c()],r.prototype,"q",2);d([c()],r.prototype,"found",2);d([c()],r.prototype,"addAs",2);d([c()],r.prototype,"panelsLoaded",2);r=d([H("tenants-committee")],r);const Ne=Object.freeze(Object.defineProperty({__proto__:null,get TenantsCommittee(){return r}},Symbol.toStringTag,{value:"Module"}));export{Ne as a,t};
