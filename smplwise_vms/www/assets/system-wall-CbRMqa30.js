import{j as C,z as T,k as n,a as L,q as f,A as w,b as l,m as D,aY as j,eU as W,a5 as B,eQ as R,c as U,du as $,eo as S,iP as N}from"./index-B1HuBcjX.js";import"./sw-table-D9Exfjz_.js";import{c as G}from"./confirm-dialog-CzFW6ZfT.js";import{y as q,z as F,A as I,B as H,C as K,D as X,E as J,F as Y,G as Q,H as V,I as E,J as Z,K as ee,W as O,M as x}from"./wall-logic-Bk70_dIL.js";import{t as u}from"./media-BDnZtfvE.js";import{F as A}from"./wall-plan-mode-BAUT4z0S.js";import{R as P}from"./quality-ladder-CHMIe2mE.js";import{b as te}from"./bubble-chrome-yWcwNnL_.js";import{a as se}from"./settings-BP5N_lnI.js";import{t as e}from"./system-b-C3nXBxpA.js";import"./sw-logo-art-PLtEZJxU.js";import"./map-CTG0y__R.js";var ae=Object.defineProperty,ie=Object.getOwnPropertyDescriptor,g=(s,a,t,r)=>{for(var o=r>1?void 0:r?ie(a,t):a,d=s.length-1,p;d>=0;d--)(p=s[d])&&(o=(r?p(a,t,o):p(o))||o);return r&&o&&ae(a,t,o),o};const re=["image/jpeg","image/png","image/webp"];let b=class extends L{constructor(){super(...arguments),this.open=!1,this.sets=[],this.limits={max_files:200,max_bytes:8*1024*1024},this.current="",this.photos=[],this.photosOf="",this.name="",this.busy=!1,this.progress="",this.error="",this.confirmDelete=!1}willUpdate(s){s.has("open")&&this.open&&this.refresh()}async refresh(){try{const s=await q();this.sets=s.sets,this.limits=s.limits,this.sets.some(a=>a.id===this.current)||(this.current=this.sets[0]?.id??""),await this.loadPhotos(),this.error=""}catch(s){this.error=f(s)}}async loadPhotos(){const s=this.current,a=s?(await F(s)).photos:[];s===this.current&&(this.photos=a,this.photosOf=s)}async create(){if(this.name.trim()){this.busy=!0;try{const s=await I(this.name.trim());this.name="",this.current=s.id,await this.refresh()}catch(s){this.error=f(s)}finally{this.busy=!1}}}async upload(s){const a=this.current;if(!s||!a||this.busy)return;const t=this.sets.find(p=>p.id===a)?.name??"";this.busy=!0,this.error="";const r=[...s];let o=0;const d=[];for(const p of r){if(this.progress=u('מעלה {n} מתוך {total} לתיקייה "{set}"',{n:++o,total:r.length,set:t}),!re.includes(p.type)){d.push(u("{name}: רק JPEG, PNG או WebP",{name:p.name}));continue}if(p.size>this.limits.max_bytes){d.push(u("{name}: גדול מ-8MB",{name:p.name}));continue}try{await H(a,p)}catch(k){d.push(`${p.name}: ${f(k)}`)}}this.progress="",this.busy=!1,await this.refresh(),d.length&&(this.error=d.slice(0,3).join(" · "))}async removePhoto(s){const a=this.photosOf;if(!(!a||this.busy)&&await G({heading:u("מחיקת תמונה"),body:u("למחוק את התמונה מהתיקייה? אי אפשר לשחזר אותה."),confirmLabel:u("מחיקה"),danger:!0})&&a===this.photosOf)try{await K(a,s),await this.refresh()}catch(t){this.error=f(t)}}async removeSet(){if(!this.busy){this.busy=!0;try{await X(this.current),this.confirmDelete=!1,this.current="",await this.refresh(),this.dispatchEvent(new CustomEvent("sets-changed",{bubbles:!0,composed:!0}))}catch(s){this.error=f(s)}finally{this.busy=!1}}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){if(!this.open)return w;const s=this.sets.find(a=>a.id===this.current);return l`<sw-dialog open heading=${u("תמונות למסכי קיר")} data-wall-photos-dialog @close=${()=>this.close()}>
      <div class="sets" data-wall-photo-sets>${this.sets.map(a=>l`<button class="set" aria-pressed=${a.id===this.current} data-wall-set=${a.id} ?disabled=${this.busy} @click=${()=>{this.busy||(this.current=a.id,this.confirmDelete=!1,this.loadPhotos().catch(t=>this.error=f(t)))}}>${a.name} · ${a.count}</button>`)}</div>
      <div class="row"><sw-field label=${u("תיקייה חדשה")}><input type="text" maxlength="40" aria-label=${u("שם תיקייה חדשה")} data-wall-new-set .value=${this.name} @input=${a=>this.name=a.target.value} /></sw-field>
        <sw-button size="sm" data-wall-create-set ?disabled=${this.busy||!this.name.trim()} @click=${()=>void this.create()}>${u("הוספה")}</sw-button></div>
      ${s?l`<div class="row"><b>${s.name}</b><span class="muted">${u("{n} מתוך {max}",{n:s.count,max:this.limits.max_files})}${s.used_by.length?u(" · בשימוש: {list}",{list:s.used_by.join(", ")}):""}</span></div>
          <div class="row"><input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label=${u("העלאת תמונות")} data-wall-upload ?disabled=${this.busy} @change=${a=>{const t=a.target;this.upload(t.files).then(()=>t.value="")}} />
            ${this.progress?l`<span class="muted" data-wall-progress>${this.progress}</span>`:w}</div>
          <div class="muted">${u("JPEG, PNG או WebP · עד 8MB לתמונה · התמונות נשמרות בשרת בלבד (בגודל מסך), בלי נתוני מיקום")}</div>
          <div class="grid" data-wall-photo-grid>${(this.photosOf===s.id?this.photos:[]).map(a=>l`<div class="ph" data-wall-photo=${a.id}><img loading="lazy" alt="" src=${J(s.id,a.id)} /><button aria-label=${u("מחיקת תמונה")} data-wall-photo-del=${a.id} ?disabled=${this.busy} @click=${()=>void this.removePhoto(a.id)}>×</button></div>`)}</div>
          ${this.confirmDelete?l`<div class="row"><span class="warn">${u("למחוק את התיקייה וכל התמונות שבה?")}${s.used_by.length?u(" מסגרת התמונות במסכים שמשתמשים בה תכבה."):""}</span><sw-button size="sm" variant="danger" data-wall-set-delete-confirm ?disabled=${this.busy} @click=${()=>void this.removeSet()}>${u("מחיקה")}</sw-button><sw-button size="sm" variant="ghost" @click=${()=>this.confirmDelete=!1}>${u("ביטול")}</sw-button></div>`:l`<sw-button size="sm" variant="ghost" data-wall-set-delete ?disabled=${this.busy} @click=${()=>this.confirmDelete=!0}>${u("מחיקת התיקייה")}</sw-button>`}`:l`<p class="muted" data-wall-photos-empty>${u("אין תיקיות עדיין. הוסיפו תיקייה והעלו אליה תמונות.")}</p>`}
      ${this.error?l`<div class="warn" role="alert" data-wall-photos-error>${this.error}</div>`:w}
      <sw-button slot="footer" variant="primary" @click=${()=>this.close()}>${u("סגירה")}</sw-button>
    </sw-dialog>`}};b.styles=C`
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; margin-block: 10px; }
    .ph { position: relative; aspect-ratio: 4 / 3; border-radius: var(--sw-r-sm); overflow: hidden; background: var(--sw-surface-3); }
    .ph img { inline-size: 100%; block-size: 100%; object-fit: cover; }
    .ph button { position: absolute; inset-block-start: 4px; inset-inline-end: 4px; border: 0; border-radius: 50%; inline-size: 26px; block-size: 26px; background: var(--sw-video-scrim); color: var(--sw-on-video); cursor: pointer; }
    .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-block: 8px; }
    .sets { display: flex; gap: 6px; flex-wrap: wrap; }
    .set { border: 1px solid var(--sw-border); border-radius: var(--sw-r-pill); padding: 4px 12px; background: transparent; color: inherit; font: inherit; cursor: pointer; }
    .set[aria-pressed='true'] { background: var(--sw-accent-soft); color: var(--sw-accent-text); border-color: transparent; }
    .set:disabled, .ph button:disabled { opacity: 0.55; cursor: default; }
    .muted { color: var(--sw-text-3); font-size: var(--sw-fs-xs); }
    .warn { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    input[type='text'] { font: inherit; color: inherit; background: transparent; border: 0; outline: 0; inline-size: 100%; }
  `;g([T({type:Boolean,reflect:!0})],b.prototype,"open",2);g([n()],b.prototype,"sets",2);g([n()],b.prototype,"limits",2);g([n()],b.prototype,"current",2);g([n()],b.prototype,"photos",2);g([n()],b.prototype,"photosOf",2);g([n()],b.prototype,"name",2);g([n()],b.prototype,"busy",2);g([n()],b.prototype,"progress",2);g([n()],b.prototype,"error",2);g([n()],b.prototype,"confirmDelete",2);b=g([D("sw-wall-photo-sets")],b);var le=Object.defineProperty,oe=Object.getOwnPropertyDescriptor,h=(s,a,t,r)=>{for(var o=r>1?void 0:r?oe(a,t):a,d=s.length-1,p;d>=0;d--)(p=s[d])&&(o=(r?p(a,t,o):p(o))||o);return r&&o&&le(a,t,o),o};const ne=[$("א׳"),$("ב׳"),$("ג׳"),$("ד׳"),$("ה׳"),$("ו׳"),$("ש׳")],de=[{id:"clock",label:e("שעון")},{id:"date",label:e("תאריך")},{id:"health",label:e("מצב המערכת")}],ce=[{id:"safety",label:e("בטיחות")},{id:"alerts",label:e("התראות חוקים")},{id:"doors",label:e("דלתות")},{id:"device_faults",label:e("תקלות התקנים")},{id:"security",label:e("אבטחה")}],he=15e3;let c=class extends L{constructor(){super(...arguments),this.bubbleSkin=new j(this),this.profiles=null,this.max=20,this.error="",this.busy=!1,this.adding=!1,this.candidates=[],this.pick="",this.addTitle="",this.addFloor="",this.floors=[],this.cameras=[],this.editing=null,this.saveError="",this.saveStale=!1,this.draft=null,this.foldable="tablet",this.foldableBusy=!1,this.phoneMq=window.matchMedia("(max-width: 767px)"),this.phone=this.phoneMq.matches,this.onPhone=()=>this.phone=this.phoneMq.matches,this.removing=null,this.photoSets=[],this.managingPhotos=!1,this.query="",this.poll=new W(this)}connectedCallback(){super.connectedCallback(),this.phoneMq.addEventListener("change",this.onPhone),this.phone=this.phoneMq.matches,this.load(),this.poll.every("profiles",he,()=>this.load(!0),{when:()=>!this.editing&&!this.adding})}disconnectedCallback(){this.phoneMq.removeEventListener("change",this.onPhone),super.disconnectedCallback()}async load(s=!1){try{const a=await Y();this.profiles=a.profiles,this.max=a.max_profiles,this.foldableBusy||(this.foldable=a.foldable_open==="phone"?"phone":"tablet"),this.error=""}catch(a){(!s||!this.profiles)&&(this.error=f(a))}}async openAdd(){this.adding=!0,this.pick="",this.addTitle="",this.addFloor="";try{const[s,a]=await Promise.all([Q(),B()]);this.candidates=s.users,this.floors=a.sites.flatMap(t=>(t.buildings??[]).flatMap(r=>r.floors??[]))}catch(s){this.error=f(s)}}async submitAdd(){if(!(!this.pick||!this.addTitle.trim())){this.busy=!0;try{const s=await V({user_id:this.pick,title:this.addTitle.trim(),floor_id:this.addFloor||null});this.adding=!1,await this.load(!0),await this.openDrawer(s)}catch(s){this.error=f(s)}finally{this.busy=!1}}}async openDrawer(s){if(!this.cameras.length)try{this.cameras=(await R()).cameras.map(t=>({id:t.id,name:t.alias||t.name}))}catch(t){this.error=f(t)}this.loadPhotoSets(),this.saveError="",this.saveStale=!1,this.editing=s;const a=structuredClone(s.config);a.plan={...A,...a.plan??{}},this.draft={title:s.title,enabled:s.enabled,remote:s.remote_allowed,desktop:s.desktop===!0,config:a}}async loadPhotoSets(){try{this.photoSets=(await q()).sets}catch{this.photoSets=[]}}async save(){if(!(!this.editing||!this.draft)){this.busy=!0;try{await E(this.editing.user_id,{title:this.draft.title.trim()||this.editing.title,enabled:this.draft.enabled,remote_allowed:this.draft.remote,desktop:this.draft.desktop,config:this.draft.config,version:this.editing.version}),this.editing=null,this.draft=null,this.saveError="",await this.load(!0)}catch(s){this.saveError=f(s),this.saveStale=s instanceof U&&s.status===409}finally{this.busy=!1}}}async reloadEditing(){const s=this.editing?.user_id;if(s){this.busy=!0;try{await this.load(!0);const a=this.profiles?.find(t=>t.user_id===s);a?await this.openDrawer(a):this.closeDrawer()}finally{this.busy=!1}}}closeDrawer(){this.editing=null,this.draft=null,this.saveError="",this.saveStale=!1}async setFoldable(s,a){const t=this.foldable;this.foldable=s,this.foldableBusy=!0;try{this.foldable=(await Z({foldable_open:s})).foldable_open,this.error=""}catch(r){this.foldable=t,a&&(a.value=t),this.error=f(r)}finally{this.foldableBusy=!1}}renderGeneral(){return l`<sw-card class="general" data-wall-general>
      <div class="line">
        <span>${e("טלפון מתקפל פתוח")}</span>
        <sw-field><select aria-label=${e("טלפון מתקפל פתוח")} data-wall-foldable ?disabled=${this.foldableBusy} @change=${s=>{const a=s.target;this.setFoldable(a.value==="phone"?"phone":"tablet",a)}}>
          <option value="tablet" ?selected=${this.foldable==="tablet"}>${e("כמו טאבלט (מסך קיר)")}</option>
          <option value="phone" ?selected=${this.foldable==="phone"}>${e("כמו טלפון (המערכת הרגילה)")}</option>
        </select></sw-field>
      </div>
    </sw-card>`}async toggleEnabled(s){try{await E(s.user_id,{enabled:!s.enabled,version:s.version}),await this.load(!0)}catch(a){this.error=f(a)}}async doRemove(){if(this.removing){this.busy=!0;try{await ee(this.removing.user_id),this.removing=null,await this.load(!0)}catch(s){this.error=f(s)}finally{this.busy=!1}}}rel(s){if(!s)return"—";const a=Math.max(0,Math.round((Date.now()-new Date(s).getTime())/6e4));return a<1?$("הרגע"):a<60?$("לפני {n} דק׳",{n:a}):a<1440?$("לפני {n} שע׳",{n:Math.round(a/60)}):$("לפני {n} ימים",{n:Math.round(a/1440)})}statusBadge(s){const a=s.status==="connected"?"live":s.status==="disabled"?"offline":"stale",t=s.status==="connected"&&s.connections>1?`${O.connected} · ${s.connections}`:O[s.status];return l`<sw-badge kind=${a} label=${t}></sw-badge>`}cams(s){const a=s.camera_names;return a.length?`${a.length} · ${a.slice(0,2).join(", ")}`:s.config.scope==="floor"?e("כל הקומה"):"0"}actions(s){return l`<span class="acts">
      <sw-button size="sm" icon="edit" data-wall-edit=${s.user_id} @click=${()=>void this.openDrawer(s)}>${e("עריכה")}</sw-button>
      <sw-button size="sm" variant="ghost" data-wall-toggle=${s.user_id} @click=${()=>void this.toggleEnabled(s)}>${s.enabled?e("השבתה"):e("הפעלה")}</sw-button>
      <sw-button size="sm" variant="ghost" icon="trash" data-wall-remove=${s.user_id} @click=${()=>this.removing=s}>${e("הסרה")}</sw-button>
    </span>`}seen(s){return l`<span class="seen"><span class="num">${this.rel(s.last_seen_at)}</span>${s.last_channel==="remote"?l`<sw-badge kind="neutral" label=${e("מרחוק")}></sw-badge>`:w}</span>`}renderList(){const s=this.profiles??[];if(!s.length)return l`<sw-state-panel icon="grid" data-wall-empty state="empty" heading=${e("אין מסכי קיר")} hint=${e("משתמש מסך קיר הוא משתמש רגיל שמתחבר מטאבלט קבוע ורואה רק את המצלמות שנבחרו.")}
        actionLabel=${this.max>0?e("הוספת משתמש מסך"):""} @action=${()=>void this.openAdd()}></sw-state-panel>`;const a=r=>r.config.cameras.length>x?l`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${e("מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס",{MAX_PER_PAGE:x})}</div>`:w,t=[{key:"title",label:e("משתמש"),render:r=>l`<span class="t1">${r.title}</span><span class="t2"><bdi dir="ltr">${r.username}</bdi></span>`},{key:"status",label:e("מצב"),kind:"status",render:r=>this.statusBadge(r)},{key:"seen",label:e("נראה לאחרונה"),render:r=>l`${this.rel(r.last_seen_at)}${r.last_channel==="remote"?l` <sw-badge kind="neutral" label=${e("מרחוק")}></sw-badge>`:w}`},{key:"cams",label:e("מצלמות"),render:r=>l`${this.cams(r)}${r.config.cameras.length>x?l`<span class="t2" part="warn"><sw-icon name="warning" size=${14}></sw-icon>${e("מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס",{MAX_PER_PAGE:x})}</span>`:w}`},{key:"alerts",label:e("התראות"),render:r=>r.config.alerts.enabled?e("פעילות"):l`<span class="mut">${e("כבויות")}</span>`},{key:"acts",label:e("פעולות"),kind:"actions",render:r=>this.actions(r)}];return this.phone?l`<div class="cards">${s.map(r=>l`<sw-card class="card" data-wall-card=${r.user_id}>
          <div class="row"><span class="who"><b>${r.title}</b><span>${r.username}</span></span>${this.statusBadge(r)}</div>
          <div class="row"><span class="muted">${this.seen(r)}</span><span class="muted num">${e("מצלמות: {cams}",{cams:this.cams(r)})}</span></div>
          ${a(r)}
          ${this.actions(r)}
        </sw-card>`)}</div>`:l`<sw-card flush class="table-card"><sw-table bare static-rows data-wall-table rowKey="user_id" .columns=${t} .rows=${s}
        .rowAttrs=${r=>({"data-wall-row":String(r.user_id)})}></sw-table></sw-card>`}renderAdd(){if(!this.adding)return w;const s=this.query.trim().toLowerCase(),a=this.candidates.filter(t=>!s||`${t.display_name} ${t.username}`.toLowerCase().includes(s));return l`<sw-dialog open heading=${e("הוספת משתמש מסך")} data-wall-add @close=${()=>this.adding=!1}>
      <div class="sec">
        ${this.candidates.length?l`<sw-field label=${e("משתמש")}><input type="search" placeholder=${e("חיפוש")} aria-label=${e("חיפוש משתמש")} .value=${this.query} @input=${t=>this.query=t.target.value} /></sw-field>
              <sw-field label=${e("בחירת משתמש")}><select data-wall-pick size="5" aria-label=${e("משתמש")} @change=${t=>this.pick=t.target.value}>${a.map(t=>l`<option value=${t.id} ?selected=${t.id===this.pick}>${t.display_name} (${t.username})</option>`)}</select></sw-field>`:l`<p class="muted">${e("אין משתמשים פנויים. משתמש נוצר בתשתית המערכת.")}</p>`}
        <sw-field label=${e("כותרת המסך")}><input type="text" maxlength="40" data-wall-title aria-label=${e("כותרת")} .value=${this.addTitle} @input=${t=>this.addTitle=t.target.value} /></sw-field>
        <sw-field label=${e("מקום")}><select data-wall-floor aria-label=${e("מקום")} @change=${t=>this.addFloor=t.target.value}><option value="">${e("מצלמות נבחרות בלבד")}</option>${this.floors.map(t=>l`<option value=${t.id} ?selected=${t.id===this.addFloor}>${e("כל הקומה: {name}",{name:t.name})}</option>`)}</select></sw-field>
      </div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.adding=!1}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-wall-add-submit ?disabled=${this.busy||!this.pick||!a.some(t=>t.id===this.pick)||!this.addTitle.trim()} @click=${()=>void this.submitAdd()}>${e("הוספה")}</sw-button>
    </sw-dialog>`}cfg(){return this.draft.config}moveCam(s,a){const t=[...this.cfg().cameras],r=t.indexOf(s),o=r+a;r<0||o<0||o>=t.length||([t[r],t[o]]=[t[o],t[r]],this.cfg().cameras=t,this.requestUpdate())}toggleCam(s,a){const t=this.cfg();t.cameras=a?[...t.cameras.filter(r=>r!==s),s].slice(0,12):t.cameras.filter(r=>r!==s),this.requestUpdate()}renderWindows(){const s=this.cfg().schedule.windows,a=(t,r)=>{this.cfg().schedule.windows=s.map((o,d)=>d===t?{...o,...r}:o),this.requestUpdate()};return l`${s.map((t,r)=>l`<div class="win" data-wall-window=${r}>
        <span class="days" role="group" aria-label=${e("ימים")}>${ne.map((o,d)=>l`<label><input type="checkbox" aria-label=${e("יום {d}",{d:o})} .checked=${t.days.includes(d)} @change=${p=>a(r,{days:p.target.checked?[...t.days,d].sort():t.days.filter(k=>k!==d)})} /><span aria-hidden="true">${o}</span></label>`)}</span>
        <sw-field><input type="time" lang=${S()} aria-label=${e("משעה")} .value=${t.from} @change=${o=>a(r,{from:o.target.value})} /></sw-field>
        <sw-field><input type="time" lang=${S()} aria-label=${e("עד שעה")} .value=${t.to} @change=${o=>a(r,{to:o.target.value})} /></sw-field>
        <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${e("הסרת חלון הערות")} @click=${()=>{this.cfg().schedule.windows=s.filter((o,d)=>d!==r),this.requestUpdate()}}></sw-button>
      </div>`)}
    <span><sw-button size="sm" icon="plus" data-wall-add-window @click=${()=>{this.cfg().schedule.windows=[...s,{days:[0,1,2,3,4],from:"07:00",to:"20:00"}],this.requestUpdate()}}>${e("הוספת חלון ערות")}</sw-button></span>`}renderDrawer(){const s=this.editing,a=this.draft;if(!s||!a)return w;const t=a.config,r=(i,m,v,y,_="")=>l`<div class="line"><span>${i}</span><sw-field><select aria-label=${i} data-wall-field=${_} @change=${z=>{y(z.target.value),this.requestUpdate()}}>${v.map(([z,M])=>l`<option value=${String(z)} ?selected=${String(z)===String(m)}>${M}</option>`)}</select></sw-field></div>`,o=(i,m,v,y="")=>l`<div class="line"><span>${i}</span><sw-toggle label=${i} labelHidden .checked=${m} data-wall-field=${y} @change=${_=>{v(_.detail.checked),this.requestUpdate()}}></sw-toggle></div>`,d=t.plan??(t.plan={...A}),p=e("כמו בהגדרות המערכת"),k=l`<div class="sec" data-wall-section="map"><h3>${e("מפה")}</h3>
        ${o(e("להציג מפה (במסך לאורך)"),t.show_map,i=>t.show_map=i,"show-map")}
        ${t.show_map&&!s.floor_id?l`<div class="warn" data-wall-map-nofloor>${e("למסך הזה אין קומה, ולכן המפה לא תוצג")}</div>`:w}
        ${t.show_map?l`${r(e("תצוגת התוכנית"),d.mode,[["follow",p],["live",e("תלת־ממד חי")],["stills",e("תמונות מוכנות")]],i=>d.mode=i,"plan-mode")}
              ${r(e("איכות התלת־ממד"),d.quality,[["follow",p],["auto",P.auto],["realistic",P.realistic],["lite",P.lite],["full",P.full],["schematic",P.schematic]],i=>d.quality=i,"plan-quality")}
              ${r(e("מעבר לתמונה מוכנה בלי מגע ובלי שינוי"),d.idle_s,[["follow",p],[0,e("לעולם לא")],[10,e("10 שנ׳")],[30,e("30 שנ׳")],[120,e("2 דקות")],[600,e("10 דקות")]],i=>d.idle_s=i==="follow"?"follow":Number(i),"plan-idle")}`:w}
      </div>`;return l`<sw-drawer open modal heading=${s.title} subheading=${s.username} data-wall-drawer @close=${()=>this.closeDrawer()}>
      <div class="sec" data-wall-section="user"><h3>${e("משתמש")}</h3>
        <sw-field label=${e("כותרת")}><input type="text" maxlength="40" aria-label=${e("כותרת")} data-wall-field="title" .value=${a.title} @input=${i=>{a.title=i.target.value}} /></sw-field>
        ${o(e("פעיל"),a.enabled,i=>a.enabled=i,"enabled")}
        ${o(e("גישה מרחוק"),a.remote,i=>a.remote=i,"remote")}
        ${o(e("מסך קיר גם במחשב"),a.desktop,i=>a.desktop=i,"desktop")}
        ${a.desktop?l`<div class="muted" data-wall-desktop-note>${e("מחשב בלי מגע יציג את מסך הקיר במקום המערכת")}</div>`:w}
        <div class="muted">${e("תפקיד: קיוסק (מפה ווידאו חי בלבד)")}</div>
      </div>
      <div class="sec"><h3>${e("מצלמות ופריסה")}</h3>
        <div class="muted">${t.cameras.length?e("נבחרו {camerasCount} מצלמות (עד 12); המספר הוא הסדר במסך",{camerasCount:t.cameras.length}):e("לא נבחרו מצלמות")}</div>
        <div class="cams">${this.cameras.map(i=>{const m=t.cameras.includes(i.id),v=t.cameras.indexOf(i.id),y=`wc-${i.id}`;return l`<div class=${m?"cam on":"cam"} data-wall-cam=${i.id}>
            <input type="checkbox" id=${y} aria-label=${i.name} .checked=${m} @change=${_=>this.toggleCam(i.id,_.target.checked)} />
            <span class="ord" aria-hidden="true">${m?v+1:""}</span>
            <label for=${y}>${i.name}</label>
            <span class="acts">${m?l`<sw-button size="sm" variant="ghost" icon="arrowUp" iconOnly label=${e("הקדמה: {name}",{name:i.name})} ?disabled=${v===0} @click=${()=>this.moveCam(i.id,-1)}></sw-button><sw-button size="sm" variant="ghost" icon="arrowDown" iconOnly label=${e("דחייה: {name}",{name:i.name})} ?disabled=${v===t.cameras.length-1} @click=${()=>this.moveCam(i.id,1)}></sw-button>`:w}</span>
          </div>`})}</div>
        ${t.cameras.length>x?l`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${e("מעל {MAX_PER_PAGE} זרמים - בדוק שהמקליט עומד בעומס",{MAX_PER_PAGE:x})}</div>`:w}
        ${r(e("פריסה"),t.layout,[["auto",e("אוטומטית")],["tablet-landscape",e("טאבלט לרוחב")],["tablet-portrait",e("טאבלט לאורך")],["single",e("מצלמה אחת")]],i=>t.layout=i,"layout")}
        ${r(e("דפדוף"),t.rotate_s,[[0,e("אוטומטי")],[15,e("15 שנ׳")],[30,e("30 שנ׳")],[60,e("דקה")],[120,e("2 דקות")]],i=>t.rotate_s=Number(i),"rotate")}
        ${r(e("ערכה"),t.theme,[["dark",e("כהה")],["light",e("בהירה")],["follow",e("כמו המערכת")]],i=>t.theme=i,"theme")}
        <div class="line"><span>${e("שורת מצב")}</span><span class="chips" role="group" aria-label=${e("שורת מצב")}>${de.map(i=>l`<label><input type="checkbox" data-wall-strip=${i.id} .checked=${t.strip.includes(i.id)} @change=${m=>{t.strip=m.target.checked?[...t.strip,i.id]:t.strip.filter(v=>v!==i.id),this.requestUpdate()}} /><span>${i.label}</span></label>`)}</span></div>
        <sw-field label=${e("ישויות בשורת המצב (עד 8, מופרדות בפסיק)")}><input type="text" dir="ltr" data-wall-field="entities" .value=${t.state_entities.join(", ")} @change=${i=>{t.state_entities=i.target.value.split(",").map(m=>m.trim()).filter(Boolean).slice(0,8),this.requestUpdate()}} /></sw-field>
      </div>
      ${k}
      <div class="sec" data-wall-section="alerts"><h3>${e("התראות במסך")}</h3>
        ${o(e("להציג התראות"),t.alerts.enabled,i=>t.alerts.enabled=i,"alerts-enabled")}
        <div class="sub">${e("קטגוריות")}</div>
        <span class="chips" role="group" aria-label=${e("קטגוריות")}>${ce.map(i=>l`<label><input type="checkbox" data-wall-alert-cat=${i.id} .checked=${t.alerts.categories.includes(i.id)} @change=${m=>{t.alerts.categories=m.target.checked?[...t.alerts.categories,i.id]:t.alerts.categories.filter(v=>v!==i.id),this.requestUpdate()}} /><span>${i.label}</span></label>`)}</span>
        ${t.alerts.categories.length?w:l`<div class="muted" data-wall-no-cat>${e("לא נבחרה קטגוריה")}</div>`}
        ${r(e("חומרה מינימלית"),t.alerts.min_severity,[["info",e("מידע ומעלה")],["alert",e("התראה ומעלה")],["critical",e("קריטי בלבד")]],i=>t.alerts.min_severity=i,"alerts-min")}
        ${r(e("התראה מתקפלת לשורת המצב אחרי"),t.alerts.takeover_timeout_s,[[60,e("דקה")],[120,e("2 דקות")],[300,e("5 דקות")],[600,e("10 דקות")]],i=>t.alerts.takeover_timeout_s=Number(i),"alerts-timeout")}
        ${o(e("אישור התראה מהמסך (לחיצה ארוכה)"),t.alerts.ack_allowed,i=>t.alerts.ack_allowed=i,"alerts-ack")}
        ${r(e("להעיר מסך ישן בהתראה מחומרה"),t.schedule.wake_on_alert_severity,[["critical",e("קריטית")],["alert",e("התראה ומעלה")]],i=>t.schedule.wake_on_alert_severity=i,"alerts-wake")}
      </div>
      <div class="sec" data-wall-section="frame"><h3>${e("מסגרת תמונות")}</h3>
        ${o(e("מסגרת תמונות כשהמסך במנוחה"),t.frame.enabled,i=>t.frame.enabled=i,"frame-enabled")}
        ${r(e("תיקיית תמונות"),t.frame.folder??"",[["",e("ללא")],...this.photoSets.map(i=>[i.id,`${i.name} (${i.count})`])],i=>t.frame.folder=i||null,"frame-folder")}
        ${t.frame.enabled&&!t.frame.folder?l`<div class="warn"><sw-icon name="warning" size=${14}></sw-icon>${e("בחרו תיקייה כדי להפעיל את המסגרת")}</div>`:w}
        <span><sw-button size="sm" icon="image" data-wall-photos-open @click=${()=>this.managingPhotos=!0}>${e("ניהול התמונות")}</sw-button></span>
        ${r(e("מופיעה אחרי"),t.frame.idle_min,[[5,e("5 דק׳")],[10,e("10 דק׳")],[30,e("30 דק׳")],[60,e("שעה")]],i=>t.frame.idle_min=Number(i),"frame-idle")}
        ${r(e("החלפת תמונה כל"),t.frame.interval_s,[[15,e("15 שנ׳")],[30,e("30 שנ׳")],[60,e("דקה")],[300,e("5 דק׳")]],i=>t.frame.interval_s=Number(i),"frame-interval")}
        ${r(e("התאמה"),t.frame.fit,[["contain",e("כל התמונה")],["cover",e("מילוי המסך")]],i=>t.frame.fit=i,"frame-fit")}
        ${o(e("שעון ותאריך"),t.frame.clock,i=>t.frame.clock=i,"frame-clock")}
        ${o(e("תנועה איטית בתמונה"),t.frame.motion==="slow",i=>t.frame.motion=i?"slow":"none","frame-motion")}
      </div>
      <div class="sec"><h3>${e("שעות והגנה על המסך")}</h3>
        ${o(e("הזזת פיקסלים"),t.burn_in.shift,i=>t.burn_in.shift=i,"shift")}
        ${r(e("עמעום אחרי"),t.burn_in.dim_after_min,[[0,e("לעולם לא")],[10,e("10 דק׳")],[30,e("30 דק׳")],[60,e("שעה")]],i=>t.burn_in.dim_after_min=Number(i),"dim")}
        ${r(e("ערבוב סדר כל"),t.burn_in.shuffle_h,[[0,e("כבוי")],[1,e("שעה")],[6,e("6 שעות")]],i=>t.burn_in.shuffle_h=Number(i),"shuffle")}
        ${r(e("וידאו תקוע - להציג כבוי אחרי"),t.offline.show_last_frame_s,[[30,e("30 שנ׳")],[60,e("דקה")],[120,e("2 דקות")]],i=>t.offline.show_last_frame_s=Number(i),"offline")}
        ${o(e("נוגעים במסך מעירים אותו"),t.schedule.wake_on_touch,i=>t.schedule.wake_on_touch=i,"wake")}
        <div class="sub">${e("חלונות ערות")} <span class="muted">${e("(בלי חלון = תמיד פעיל)")}</span></div>${this.renderWindows()}
      </div>
      ${this.saveError?l`<div class="msg err" role="alert" data-wall-save-error><sw-icon name="warning" size=${13}></sw-icon><span>${this.saveError}</span></div>
          ${this.saveStale?l`<span><sw-button size="sm" icon="refresh" data-wall-save-reload ?disabled=${this.busy} @click=${()=>void this.reloadEditing()}>${e("טעינת הגרסה השמורה (השינויים בחלון הזה יימחקו)")}</sw-button></span>`:w}`:w}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.closeDrawer()}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="primary" data-wall-save ?disabled=${this.busy} @click=${()=>void this.save()}>${e("שמירה")}</sw-button>
    </sw-drawer>`}renderRemove(){const s=this.removing;return s?l`<sw-dialog open heading=${e("להסיר את מסך הקיר?")} data-wall-remove-dialog @close=${()=>this.removing=null}>
      <p class="confirm">${e("הגישה של המשתמש {username} תוסר והמסך יחזור למסך הכניסה.",{username:s.username})}</p>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.removing=null}>${e("ביטול")}</sw-button>
      <sw-button slot="footer" variant="danger" data-wall-remove-confirm ?disabled=${this.busy} @click=${()=>void this.doRemove()}>${e("הסרה")}</sw-button>
    </sw-dialog>`:w}render(){if(this.error&&!this.profiles)return l`<sw-page crumbs=${e("הגדרות")} heading=${e("מסכי קיר")}><sw-state-panel state="error" hint=${this.error} actionLabel=${e("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel></sw-page>`;const s=this.profiles?.length??0,a=s>=this.max;return l`<sw-page crumbs=${e("הגדרות")} heading=${e("מסכי קיר")}>
      <div class="toolbar">
        <sw-button variant="primary" icon="plus" data-wall-add-open ?disabled=${a} @click=${()=>void this.openAdd()}>${e("הוספת משתמש מסך")}</sw-button>
        <sw-button icon="image" data-wall-photos-manage @click=${()=>this.managingPhotos=!0}>${e("תמונות למסכי קיר")}</sw-button>
        <span class="grow"></span>
        ${this.error?l`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:w}
        <span class=${a?"count full":"count"} data-wall-count title=${a?e("הגעתם למספר המסכים המרבי"):""}>${e("{n} / {max} מסכים",{n:s,max:this.max})}</span>
      </div>
      ${this.profiles?this.renderList():l`<sw-state-panel state="loading"></sw-state-panel>`}
      ${this.profiles?this.renderGeneral():w}
      ${this.renderAdd()}${this.renderDrawer()}${this.renderRemove()}
      <sw-wall-photo-sets ?open=${this.managingPhotos} @close=${()=>this.managingPhotos=!1} @sets-changed=${()=>void this.loadPhotoSets()}></sw-wall-photo-sets>
    </sw-page>`}};c.styles=[se,C`
      /* LOOK-POLISH-2331: the settings ladder (page > card > well) on the wall users page - the list sits in a card, the drawer's
         sections are headed groups, every toggle chip is a real keyboard control with its full name, and the hover stays with a
         pointer that hovers. Tokens only. */
      .toolbar { display: flex; gap: var(--sw-s-2) var(--sw-s-3); align-items: center; flex-wrap: wrap; margin-block-end: var(--sw-s-3); }
      .toolbar .grow { flex: 1; }
      .count { display: inline-flex; align-items: center; gap: 6px; min-block-size: 28px; padding: 2px 12px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; }
      .count.full { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
      .msg { display: inline-flex; align-items: center; gap: 6px; min-block-size: 28px; padding: 2px 12px; border-radius: var(--sw-r-pill); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); max-inline-size: 100%; overflow-wrap: anywhere; }
      .msg.err { background: var(--sw-danger-soft); color: var(--sw-danger-text); }
      .msg sw-icon { flex: none; }
      /* the list: CR-CMP2-TABLES-REST-2470 (owner N10) the shared table inside the card - the reading size and 12 / 16 px cells of the old
         list, never wider than the card (the cells wrap as the old ones did; badges, figures and keys stay on one line); the overload
         warning in the warning ink through the warn part */
      sw-table[data-wall-table] { --sw-table-min: 0; --sw-table-fs: var(--sw-fs-base); --sw-table-cell-pad: 12px 16px; }
      sw-table[data-wall-table]::part(cell) { white-space: normal; }
      sw-table[data-wall-table]::part(cell-status), sw-table[data-wall-table]::part(cell-actions) { white-space: nowrap; }
      sw-table[data-wall-table]::part(warn) { display: flex; align-items: center; gap: 6px; color: var(--sw-warning-text); }
      .who { min-inline-size: 0; }
      .who b { display: block; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); overflow-wrap: anywhere; }
      .who span, .muted { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
      .who span { direction: ltr; unicode-bidi: isolate; }
      .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
      .seen { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
      .acts { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
      ${N}
      .cards { display: grid; gap: var(--sw-s-3); }
      .card { display: grid; gap: var(--sw-s-2); }
      .card .row { display: flex; justify-content: space-between; gap: var(--sw-s-2); align-items: center; min-inline-size: 0; }
      .card .acts { justify-content: flex-start; padding-block-start: var(--sw-s-2); border-block-start: 1px solid var(--sw-border); }
      /* the drawer: headed groups divided by a hairline; a setting line wraps its control under the label on a narrow drawer */
      .sec { display: grid; gap: var(--sw-s-2); padding-block: var(--sw-s-4); border-block-start: 1px solid var(--sw-border); }
      .sec:first-child { padding-block-start: 0; border-block-start: 0; }
      .sec h3 { margin: 0 0 2px; font-size: var(--sw-fs-lg); font-weight: var(--sw-fw-bold); color: var(--sw-heading); letter-spacing: -0.005em; }
      .line { display: flex; justify-content: space-between; gap: var(--sw-s-2) var(--sw-s-3); align-items: center; flex-wrap: wrap; min-block-size: 40px; }
      .line > span:first-child { flex: 1 1 160px; min-inline-size: 0; color: var(--sw-text); }
      .line sw-field { flex: 0 1 220px; min-inline-size: 160px; }
      .sub { font-weight: var(--sw-fw-semibold); color: var(--sw-text); padding-block-start: var(--sw-s-1); }
      /* WALL-ANSWERS-2400: the installation-wide row under the list (one setting line in its own card) */
      .general { display: block; margin-block-start: var(--sw-s-3); }
      .cams { display: grid; gap: 4px; }
      .cam { display: grid; grid-template-columns: auto auto 1fr auto; gap: var(--sw-s-2); align-items: center; min-block-size: 40px; padding: 2px 10px; border-radius: var(--sw-r-sm); background: var(--sw-well, var(--sw-surface-2)); }
      .cam.on { background: var(--sw-accent-soft); }
      .cam input { inline-size: 18px; block-size: 18px; margin: 0; accent-color: var(--sw-accent); }
      .cam .ord { min-inline-size: 22px; text-align: center; font-size: var(--sw-fs-xs); font-weight: var(--sw-fw-bold); color: var(--sw-accent-text); font-variant-numeric: tabular-nums; }
      .cam label { min-inline-size: 0; overflow-wrap: anywhere; cursor: pointer; }
      .cam .acts { gap: 2px; }
      .win { display: flex; gap: var(--sw-s-2); align-items: center; flex-wrap: wrap; padding: 8px 10px; border-radius: var(--sw-r-sm); background: var(--sw-well, var(--sw-surface-2)); }
      .win sw-field { inline-size: 120px; }
      /* a toggle chip: the checkbox stays in the tab order (visually hidden), the chip carries its focus ring and its full name */
      .days, .chips { display: flex; gap: 6px; flex-wrap: wrap; }
      .days label, .chips label { position: relative; display: inline-flex; align-items: center; justify-content: center; min-block-size: 36px; border-radius: var(--sw-r-pill); background: var(--sw-surface-3); color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; transition: background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease); }
      .days label { inline-size: 36px; }
      .chips label { padding: 0 14px; }
      .days input, .chips input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
      .days label:has(input:checked), .chips label:has(input:checked) { background: var(--sw-accent-soft); color: var(--sw-accent-text); box-shadow: inset 0 0 0 1px var(--sw-accent); }
      .days label:has(input:focus-visible), .chips label:has(input:focus-visible) { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
      .days label:active, .chips label:active { transform: scale(var(--sw-press-scale)); }
      @media (hover: hover) and (pointer: fine) { .days label:hover:not(:has(input:checked)), .chips label:hover:not(:has(input:checked)) { background: var(--sw-hover-wash); color: var(--sw-text); } }
      @media (prefers-reduced-motion: reduce) { .days label, .chips label, tbody tr { transition-duration: 0ms; } }
      .warn { display: flex; align-items: center; gap: 6px; color: var(--sw-warning-text); font-size: var(--sw-fs-sm); }
      .confirm { margin: 0; line-height: 1.5; }
      input[type='text'], input[type='time'], input[type='search'] { font: inherit; color: inherit; background: transparent; border: 0; outline: 0; inline-size: 100%; }
    `,te];h([n()],c.prototype,"profiles",2);h([n()],c.prototype,"max",2);h([n()],c.prototype,"error",2);h([n()],c.prototype,"busy",2);h([n()],c.prototype,"adding",2);h([n()],c.prototype,"candidates",2);h([n()],c.prototype,"pick",2);h([n()],c.prototype,"addTitle",2);h([n()],c.prototype,"addFloor",2);h([n()],c.prototype,"floors",2);h([n()],c.prototype,"cameras",2);h([n()],c.prototype,"editing",2);h([n()],c.prototype,"saveError",2);h([n()],c.prototype,"saveStale",2);h([n()],c.prototype,"draft",2);h([n()],c.prototype,"foldable",2);h([n()],c.prototype,"foldableBusy",2);h([n()],c.prototype,"phone",2);h([n()],c.prototype,"removing",2);h([n()],c.prototype,"photoSets",2);h([n()],c.prototype,"managingPhotos",2);h([n()],c.prototype,"query",2);c=h([D("system-wall")],c);export{c as SystemWall};
