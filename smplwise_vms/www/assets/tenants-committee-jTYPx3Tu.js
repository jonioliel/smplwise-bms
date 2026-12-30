const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{b4 as A,bE as y,bd as R,bD as g,J as v,b5 as q,a as O,c as L,z as f,A as c,eK as h,b as n,ap as M,u as C,n as D,o as l,q as I}from"./index-Ih1h_j1B.js";import{l as b}from"./live-B1oFNbKi.js";import{s as N,u as W}from"./static-iTR8RAYz.js";import"./sw-pager-BJVGqZNw.js";import{s as F}from"./tenants-CwyMaTUB.js";import{t as a,p as B,c as u,d as H,a as j,b as K,e as k,r as V,l as x,h as G,g as J,f as U,w as Q}from"./committee-role-note--TqWLTaV.js";import{_ as X}from"./sw-logo-art-PLtEZJxU.js";import{u as $}from"./unit-name-CNrb6Oen.js";import"./tenants-screens-w1peX6am.js";const Y=e=>A("tenants/committee"+(e?y({building_id:e}):"")),Z=(e,t,i)=>A("tenants/committee/activity"+y({building_id:e,offset:t,limit:i})),ee=(e,t,i)=>v("tenants/committee/members",{building_id:e,card_id:t,capacity:i}),_=(e,t,i)=>R(g`tenants/committee/members/${e}`,{revision:t,...i}),te=(e,t)=>q(g`tenants/committee/members/${e}`+y({revision:t}),{method:"DELETE"}),se=(e,t)=>v(g`tenants/committee/devices/${t}/approve`,{member_id:e}),ie=(e,t)=>v(g`tenants/committee/devices/${t}/revoke`,{member_id:e}),ae=(e,t,i)=>v(g`tenants/buildings/${e}/cards/search`,{q:t,status:"current",offset:0,limit:i});function ne(e,t,i,s,o){return F(o?{revision:e,buildings:{[t]:{[i]:s}}}:{revision:e,values:{[i]:s}})}const oe=["committee","powers","items"],re=["app","residents","schedules","access"],de={app:[{kind:"setting",key:"committee.app",heading:"mode"},{kind:"setting",key:"committee.app_devices",heading:"mode"},{kind:"setting",key:"committee.messages",heading:"messages"},{kind:"setting",key:"committee.app_messages_per_day",heading:"messages"},{kind:"setting",key:"committee.app_links",heading:"messages"}],residents:[{kind:"setting",key:"committee.phones",heading:"residents"},{kind:"setting",key:"committee.file",heading:"residents"},{kind:"role",id:"cards",heading:"residents"},{kind:"setting",key:"committee.payments",heading:"payments"},{kind:"role",id:"charges",heading:"payments"}],schedules:[{kind:"setting",key:"committee.schedules",heading:"schedules"},{kind:"setting",key:"committee.schedules_by",heading:"schedules"},{kind:"setting",key:"committee.schedules_devices",heading:"schedules"},{kind:"setting",key:"committee.schedules_per_day",heading:"schedules"},{kind:"setting",key:"committee.undo_hours",heading:"schedules"}],access:[{kind:"door",id:"door_app",heading:"access"},{kind:"door",id:"door_remote",heading:"access"}]};function le(e){return e?e.locked?"door":e.may_change?"":e.who:"mgmt"}function ce(e){return e.type==="bool"?e.value===!0:e.type==="choice"?e.value!=="off"&&e.value!=="nobody":!0}function me(e){const t=e.filter(i=>!i.locked&&i.type!=="int"&&i.key.startsWith("committee."));return{on:t.filter(ce).length,of:t.length}}function pe(e){return e.devices.some(t=>t.committee==="approved")?"approved":e.devices.some(t=>t.committee==="pending")?"pending":e.devices.length?"unapproved":"none"}const he=e=>e.state==="active"&&e.committee!=="approved";function ue(e,t,i){const s=Math.max(1,Math.ceil(e.length/Math.max(1,i))),o=Math.min(Math.max(1,t),s);return{rows:e.slice((o-1)*i,o*i),page:o,pages:s}}function z(e,t){return t?e>=800?{members:3,activity:3}:e>=700?{members:2,activity:3}:{members:2,activity:2}:e>=860?{members:4,activity:5}:{members:3,activity:3}}const P=["chair","treasurer","member"],E=new Map;function ge(e){E.set(e.id,e)}function T(e){return[...E.values()].filter(t=>!t.need?.length||t.need.some(i=>e[i])).sort((t,i)=>t.order-i.order||t.id.localeCompare(i.id))}ge({id:"schedules",tag:"tenants-committee-items",order:10,load:()=>X(()=>import("./committee-items-panel-BnpJ7sD4.js"),__vite__mapDeps([0]),import.meta.url),need:["expose","approve"]});var we=Object.defineProperty,ve=Object.getOwnPropertyDescriptor,d=(e,t,i,s)=>{for(var o=s>1?void 0:s?ve(t,i):t,m=e.length-1,p;m>=0;m--)(p=e[m])&&(o=(s?p(t,i,o):p(o))||o);return s&&o&&we(t,i,o),o};const fe="#/system/access",be=6,$e="(max-width: 63.9375em)",ye=()=>typeof matchMedia=="function"&&matchMedia($e).matches,S=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleString(C(),{day:"numeric",month:"numeric",hour:"2-digit",minute:"2-digit"})},w={committee:"member",committee_chair:"chair",committee_treasurer:"treasurer"};let r=class extends O{constructor(){super(...arguments),this.data=null,this.error="",this.forbidden=!1,this.note="",this.busy=!1,this.memberPage=1,this.group="app",this.step="committee",this.rows=z(900,!1),this.activity=null,this.activityTotal=0,this.activityPage=1,this.openId="",this.ending=null,this.adding=!1,this.q="",this.found=null,this.addAs="member",this.panelsLoaded=0,this.seq=0,this.findSeq=0,this.onResize=()=>this.fit()}connectedCallback(){super.connectedCallback(),this.fit(),window.addEventListener("resize",this.onResize),this.load()}disconnectedCallback(){window.removeEventListener("resize",this.onResize),clearTimeout(this.findTimer),super.disconnectedCallback()}fit(){const e=z(window.innerHeight,ye());(e.members!==this.rows.members||e.activity!==this.rows.activity)&&(this.rows=e,this.activityPage=1,this.data?.building_id&&this.data.can.manage&&this.loadActivity())}get kind(){return this.data?.kind??"residential"}async load(e){const t=++this.seq;this.error="";try{const i=await Y(e??this.data?.building_id??void 0);if(t!==this.seq)return;this.data=i,this.loadPanels(i),i.building_id&&i.can.manage&&this.loadActivity()}catch(i){if(t!==this.seq)return;i instanceof L&&i.status===403?this.forbidden=!0:this.error=f(i)||a("לא ניתן לטעון את מסך הוועד")}}loadPanels(e){for(const t of T(e.can))customElements.get(t.tag)||t.load().then(()=>{this.panelsLoaded+=1},()=>{})}async loadActivity(){const e=this.data?.building_id;if(!e)return;const t=this.rows.activity;try{const i=await Z(e,(this.activityPage-1)*t,t);if(e!==this.data?.building_id)return;this.activity=i.rows,this.activityTotal=i.total}catch{this.activity=[]}}pickBuilding(e){!this.data||e===this.data.building_id||(this.memberPage=1,this.activityPage=1,this.activity=null,this.load(e))}async run(e,t){this.busy=!0,this.note="";try{await e(),this.note=t}catch(i){this.note=f(i)}finally{this.busy=!1,await this.load()}}member(e){return this.data?.members.find(t=>t.id===e)}memberRow(e){const t=pe(e);return n`<li><button class="member" type="button" data-member=${e.id} data-state=${e.state} title=${e.name}
        @click=${()=>{this.note="",this.openId=e.id}}>
      <sw-avatar decorative name=${e.name||"?"} size="32"></sw-avatar>
      <span class="who"><b>${e.name||h("formerResident",this.kind)}</b>
        <span>${$(e)} · <span data-phones=${t}>${B(t)}</span></span></span>
      ${e.state==="suspended"?n`<span class="tag warn" data-suspended>${a("מושהה")}</span>`:c}
      <span class="tag" data-capacity=${e.capacity}>${u(e.capacity)}</span>
    </button></li>`}committeePanel(e){const t=h("committee",this.kind),i=ue(e.members,this.memberPage,this.rows.members),s=Math.max(1,Math.ceil(this.activityTotal/this.rows.activity));return n`<section class="panel committee" data-committee-members>
      <div class="head"><h2>${t}</h2><span class="count" data-member-count>${e.counts.members===1?a("חבר אחד"):a("{n} חברים",{n:e.counts.members})}${e.counts.suspended?` · ${e.counts.suspended===1?a("אחד מושהה"):a("{n} מושהים",{n:e.counts.suspended})}`:""}</span>
        <span class="grow"></span>
        ${e.can.manage?n`<sw-button size="sm" icon="plus" data-add-member ?disabled=${this.busy} @click=${()=>this.openAdd()}>${a("הוספת חבר")}</sw-button>`:c}</div>
      ${i.rows.length?n`<ul data-member-list>${i.rows.map(o=>this.memberRow(o))}</ul>
        ${i.pages>1?n`<sw-pager data-member-pager .page=${i.page} .pages=${i.pages} @page-change=${o=>this.memberPage=o.detail.page}></sw-pager>`:c}`:n`<sw-state-panel icon="users" state="empty" compact data-committee-state="empty" heading=${a("עדיין אין חברים")}
          hint=${a("תפקיד בכרטיס הוא תווית בלבד. חבר נוסף רק כאן, בידי מנהל.")}></sw-state-panel>`}
      ${e.can.manage?n`<h3>${a("נעשה לאחרונה")}</h3>
      ${this.activity===null?n`<sw-state-panel state="loading" compact></sw-state-panel>`:this.activity.length?n`<ul data-activity>${this.activity.map(o=>{const m=H(o.detail);return n`<li class="act" data-action=${o.action}><b>${j(o.action)}${o.card?.name?`: ${o.card.name}`:""}${m?` · ${m}`:""}</b>
            <span>${K(o.actor)} · ${S(o.at)}</span></li>`})}</ul>${s>1?n`<sw-pager data-activity-pager .page=${this.activityPage} .pages=${s}
          @page-change=${o=>{this.activityPage=o.detail.page,this.loadActivity()}}></sw-pager>`:c}`:n`<p class="hint" data-activity-empty>${a("עוד לא נעשה כאן דבר.")}</p>`}`:c}
    </section>`}setting(e){return this.data?.settings.find(t=>t.key===e)}async save(e,t){const i=this.data;!i?.building_id||t===e.value||await this.run(()=>ne(i.settings_revision,i.building_id,e.key,t,e.per_building),a("נשמר."))}control(e,t,i){if(t&&e.type!=="bool"){const s=e.type==="choice"?k(e.key,String(e.value)):String(e.value??"");return n`<span class="val" data-setting-value=${e.key} title=${s}>${s}</span>`}return e.type==="bool"?n`<sw-toggle size="sm" controlled label=${i} labelHidden .checked=${b(e.value===!0)} ?disabled=${t||this.busy}
        data-setting-control=${e.key} @change=${s=>void this.save(e,M(s))}></sw-toggle>`:e.type==="choice"?n`<sw-dropdown dd-size="sm" label=${i} data-setting-control=${e.key} .value=${String(e.value)}
        .items=${(e.choices??[]).map(s=>({id:s,label:k(e.key,s)}))}
        @change=${s=>{this.busy||this.save(e,s.detail.id)}}></sw-dropdown>`:n`<input type="number" inputmode="numeric" aria-label=${i} data-setting-control=${e.key} min=${e.min??0} max=${e.max??999}
      ?disabled=${this.busy} .value=${b(String(e.value))} @change=${s=>{const o=s.target,m=Number(o.value);if(!Number.isInteger(m)||e.min!=null&&m<e.min||e.max!=null&&m>e.max){this.note=a("ערך בין {min} ל־{max}",{min:e.min??0,max:e.max??0}),o.value=String(e.value);return}this.save(e,m)}}>`}powerRow(e){const t=V(e);if(e.kind==="role")return n`<div class="prow" data-role-row=${e.id}><div class="tx"><b>${t.title}</b><span>${t.sub}</span></div>
        <a href=${fe} data-roles-link>${a("לתפקידים")}</a></div>`;if(e.kind==="door")return n`<div class="prow" data-lock="door" data-door-row=${e.id}><div class="tx"><b>${t.title}</b><span>${t.sub}</span></div>
        <span class="tag"><sw-icon name="lock" size="12"></sw-icon>${x("door")}</span></div>`;const i=this.setting(e.key);if(!i)return c;const s=le(i);return n`<div class="prow" data-setting=${i.key} data-lock=${s||c} title=${t.sub}>
      <div class="tx"><b>${t.title}</b>${s?n`<span class="lock" data-lock-who=${s}><sw-icon name="lock" size="12"></sw-icon>${x(s)}</span>`:n`<span>${t.sub}</span>`}</div>
      ${this.control(i,!!s,t.title)}</div>`}powersPanel(e){const t=h("committee",this.kind),i=me(e.settings),s=de[this.group],o=[];let m="";for(const p of s)p.heading!==m&&(m=p.heading,o.push(n`<h3>${G(m)}</h3>`)),o.push(this.powerRow(p));return n`<section class="panel powers" data-committee-powers>
      <div class="head"><h2>${a("הרשאות {committee}",{committee:t})}</h2><span class="grow"></span>
        <span class="count" data-powers-on>${a("{on} מתוך {of} פעילות",{on:i.on,of:i.of})}</span></div>
      <sw-segmented size="sm" block label=${a("קבוצה")} value=${this.group} data-power-group
        .options=${re.map(p=>({value:p,label:J(p),attrs:{"data-group":p}}))}
        @change=${p=>this.group=String(p.detail.value)}></sw-segmented>
      ${o}
    </section>`}itemsPanel(e){const t=h("committee",this.kind),i=T(e.can).filter(s=>customElements.get(s.tag));return n`<section class="panel items" data-committee-items>
      <div class="head"><h2>${a("פריטים לשינוי בידי {committee}",{committee:t})}</h2></div>
      <p class="hint">${a("רק מה שמנהל המערכת חשף כאן, בגבולות שנקבעו. כל שינוי נרשם וניתן לביטול.")}</p>
      ${i.length?i.map(s=>{const o=N(s.tag);return W`<${o} data-committee-panel=${s.id} building-id=${e.building_id??""} .members=${e.members}></${o}>`}):n`<sw-state-panel icon="lock" state="empty" compact data-items-state="empty" heading=${a("אין פריטים חשופים")}
        hint=${a("פריט שמנהל המערכת יחשוף יופיע כאן, עם הגבולות שלו.")}></sw-state-panel>`}
    </section>`}memberDialog(){const e=this.member(this.openId);if(!e||!this.data)return c;const t=this.data.can.manage,i=this.busy||!t;return n`<sw-dialog open heading=${e.name||h("formerResident",this.kind)} subheading=${$(e)}
        @close=${()=>this.openId=""} data-member-dialog=${e.id}>
      <div class="form">
        <sw-field label=${a("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${a("תפקיד בוועד")} value=${e.capacity} ?disabled=${i} data-capacity-pick
            .options=${P.map(s=>({value:s,label:u(s),attrs:{"data-capacity":s}}))}
            @change=${s=>void this.run(()=>_(e.id,e.revision,{capacity:String(s.detail.value)}),a("התפקיד עודכן."))}></sw-segmented>
        </sw-field>
        ${e.role&&w[e.role]?n`<p class="hint">${a('בכרטיס רשום "{label}". זו תווית בלבד.',{label:u(w[e.role])})}</p>`:c}
        <h3>${a("טלפונים למצב ועד")}</h3>
        ${e.devices.length?n`<ul data-phones-list>${e.devices.map(s=>n`<li class="phone" data-phone=${s.id} data-committee=${s.committee}>
            <span class="who"><b>${s.label||(s.kind==="android"?a("אפליקציה"):a("דפדפן"))}</b>
              <span>${s.state==="pending_approval"?a("ממתין לאישור החיבור"):a("מחובר מ־{date}",{date:S(s.paired_at??"")})}</span></span>
            ${s.committee==="approved"?n`<span class="tag ok">${a("מאושר")}</span>`:s.committee==="pending"?n`<span class="tag warn">${a("ביקש אישור")}</span>`:c}
            ${t&&s.committee!=="none"?n`<sw-button size="sm" variant="ghost" data-revoke ?disabled=${this.busy}
              @click=${()=>void this.run(()=>ie(e.id,s.id),s.committee==="pending"?a("הבקשה נדחתה. הטלפון נשאר מחובר לאפליקציה."):a("האישור בוטל. הטלפון נשאר מחובר לאפליקציה."))}>${s.committee==="pending"?a("לדחות"):a("לבטל אישור")}</sw-button>`:c}
            ${t&&he(s)?n`<sw-button size="sm" variant="primary" data-approve ?disabled=${this.busy||e.state!=="active"}
              @click=${()=>void this.run(()=>se(e.id,s.id),a("הטלפון אושר למצב ועד."))}>${a("לאשר")}</sw-button>`:c}
          </li>`)}</ul>`:n`<p class="hint" data-no-phones>${a("אין טלפון מחובר למספר של הכרטיס. אחרי שהחבר יתחבר לאפליקציה, אפשר יהיה לאשר אותו כאן.")}</p>`}
      </div>
      ${t?n`<sw-button slot="footer" variant="danger" data-end ?disabled=${this.busy} @click=${()=>{this.ending=e,this.openId=""}}>${a("לסיים חברות")}</sw-button>
        <sw-button slot="footer" data-suspend ?disabled=${this.busy}
          @click=${()=>void this.run(()=>_(e.id,e.revision,{state:e.state==="active"?"suspended":"active"}),e.state==="active"?a("החברות הושהתה."):a("החברות חודשה."))}>${e.state==="active"?a("להשהות"):a("לחדש")}</sw-button>`:c}
      <sw-button slot="footer" @click=${()=>this.openId=""}>${a("סגירה")}</sw-button>
    </sw-dialog>`}endDialog(){const e=this.ending;return e?n`<sw-dialog open heading=${a("סיום חברות")} @close=${()=>this.ending=null} data-end-dialog>
      <div class="form"><p>${a("החברות של {name} תסתיים, ואישורי הטלפונים שלו יבוטלו. הכרטיס נשאר, והפעולה נרשמת ביומן. אפשר להוסיף אותו שוב אחר כך.",{name:e.name})}</p>${U(this.kind)}</div>
      <sw-button slot="footer" @click=${()=>this.ending=null}>${a("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-end-run @click=${()=>{this.ending=null,this.run(()=>te(e.id,e.revision),a("החברות הסתיימה."))}}>${a("לסיים")}</sw-button>
    </sw-dialog>`:c}openAdd(){this.note="",this.adding=!0,this.q="",this.addAs="member",this.found=null,this.find()}queueFind(e){this.q=e,clearTimeout(this.findTimer),this.findTimer=setTimeout(()=>void this.find(),250)}async find(){const e=this.data?.building_id;if(!e)return;const t=++this.findSeq;try{const i=await ae(e,this.q.trim(),be);t===this.findSeq&&(this.found=i.rows)}catch(i){t===this.findSeq&&(this.found=[],this.note=f(i))}}addDialog(){if(!this.adding||!this.data)return c;const e=this.data,t=new Set(e.members.map(s=>s.card_id)),i=s=>{this.adding=!1,this.run(()=>ee(e.building_id,s.id,this.addAs),a("נוספה חברות: {name}.",{name:s.name}))};return n`<sw-dialog open heading=${a("הוספת חבר")} @close=${()=>this.adding=!1} data-add-dialog>
      <div class="form">
        <sw-field label=${a("תפקיד בוועד")}>
          <sw-segmented size="sm" label=${a("תפקיד בוועד")} value=${this.addAs} data-add-capacity
            .options=${P.map(s=>({value:s,label:u(s),attrs:{"data-capacity":s}}))}
            @change=${s=>this.addAs=String(s.detail.value)}></sw-segmented>
        </sw-field>
        <sw-field label=${a("חיפוש לפי שם או יחידה")}><input type="search" data-add-search autocomplete="off" .value=${b(this.q)}
          @input=${s=>this.queueFind(s.target.value)}></sw-field>
        ${this.found===null?n`<sw-state-panel state="loading" compact></sw-state-panel>`:this.found.length?n`<ul data-add-results>${this.found.map(s=>n`<li class="pick" data-card=${s.id}>
              <span class="who"><b title=${s.name}>${s.name}</b><span>${$(s)}${s.role&&w[s.role]?` · ${a("תווית: {label}",{label:u(w[s.role])})}`:""}</span></span>
              ${t.has(s.id)?n`<span class="tag">${a("כבר חבר")}</span>`:n`<sw-button size="sm" data-add-card ?disabled=${this.busy} @click=${()=>i(s)}>${a("להוסיף")}</sw-button>`}
            </li>`)}</ul>`:n`<p class="hint" data-add-none>${a("לא נמצאו כרטיסים.")}</p>`}
      </div>
      <sw-button slot="footer" @click=${()=>this.adding=!1}>${a("סגירה")}</sw-button>
    </sw-dialog>`}buildingPicker(e){return e.buildings.length<2?c:e.buildings.length<=4?n`<sw-segmented size="sm" label=${a("בניין")} value=${e.building_id??""} data-building-pick
        .options=${e.buildings.map(t=>({value:t.id,label:t.name,attrs:{"data-building":t.id}}))}
        @change=${t=>this.pickBuilding(String(t.detail.value))}></sw-segmented>`:n`<sw-dropdown dd-size="sm" label=${a("בניין")} data-building-pick .value=${e.building_id??""}
      .items=${e.buildings.map(t=>({id:t.id,label:t.name}))}
      @change=${t=>this.pickBuilding(t.detail.id)}></sw-dropdown>`}render(){if(this.forbidden)return n`<sw-state-panel icon="lock" state="empty" forbidden heading=${a("אין לך הרשאה לנהל את הוועד")}></sw-state-panel>`;if(this.error&&!this.data)return n`<sw-state-panel state="error" heading=${a("לא ניתן לטעון את מסך הוועד")} hint=${this.error}
      actionLabel=${a("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`;const e=this.data;if(!e)return n`<sw-state-panel state="loading"></sw-state-panel>`;if(Q(e.kind),!e.building_id)return n`<sw-state-panel icon="building" state="empty" heading=${a("אין בניין להצגה")}></sw-state-panel>`;const t=h("committee",this.kind),i=s=>s==="committee"?t:s==="powers"?a("מה מותר"):a("פריטים");return n`<div class="top">
        ${this.buildingPicker(e)}
        <span class="grow"></span>
        <sw-segmented class="steps" size="sm" label=${a("שלב")} value=${this.step} data-step-pick
          .options=${oe.map(s=>({value:s,label:i(s),attrs:{"data-step":s}}))}
          @change=${s=>this.step=String(s.detail.value)}></sw-segmented>
      </div>
      ${this.note?n`<p class="note" role="status" data-committee-note>${this.note}</p>`:c}
      <div class="cols" data-step=${this.step}>
        ${this.committeePanel(e)}${this.powersPanel(e)}${this.itemsPanel(e)}
      </div>${this.memberDialog()}${this.endDialog()}${this.addDialog()}`}};r.styles=D`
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
  `;d([l()],r.prototype,"data",2);d([l()],r.prototype,"error",2);d([l()],r.prototype,"forbidden",2);d([l()],r.prototype,"note",2);d([l()],r.prototype,"busy",2);d([l()],r.prototype,"memberPage",2);d([l()],r.prototype,"group",2);d([l()],r.prototype,"step",2);d([l()],r.prototype,"rows",2);d([l()],r.prototype,"activity",2);d([l()],r.prototype,"activityTotal",2);d([l()],r.prototype,"activityPage",2);d([l()],r.prototype,"openId",2);d([l()],r.prototype,"ending",2);d([l()],r.prototype,"adding",2);d([l()],r.prototype,"q",2);d([l()],r.prototype,"found",2);d([l()],r.prototype,"addAs",2);d([l()],r.prototype,"panelsLoaded",2);r=d([I("tenants-committee")],r);export{r as TenantsCommittee};
