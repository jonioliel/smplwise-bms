import{bk as X,jN as Ke,n as qe,o as w,a as Me,K as Te,qb as te,qc as ae,qd as ie,qe as re,qf as ne,qg as le,qh as oe,qi as de,qj as ce,qk as he,ql as pe,qm as ue,qn as we,qo as be,qp as ve,qq as fe,qr as ge,qs as ye,qt as N,qu as Ve,O as R,ei as Ge,qv as k,b as o,A as $,iE as z,dW as E,z as m,qw as Ye,qx as Fe,qy as M,qz as _,qA as x,qB as Je,qC as $e,qD as Ze,qE as me,qF as Xe,qG as Qe,qH as es,qI as ss,qJ as Le,qK as ts,qL as T,qM as as,qN as We,qO as A,qP as is,qQ as G,qR as j,qS as rs,qT as U,qU as K,qV as ns,qW as ls,qX as os,qY as ds,qZ as Se,q_ as xe,q$ as ke,r0 as Oe,r1 as ze,r2 as cs,r3 as Ee,r4 as Ie,r5 as V,r6 as hs,r7 as ps,r8 as us,r9 as ws,ra as bs,rb as vs,rc as fs,q as Be,rd as s,bJ as Q,bi as ee,bh as gs,bj as ys,re as De,rf as _e,rg as Pe,rh as Y,W as $s,ri as ms,rj as Ls,d2 as Ws,rk as F}from"./index-48_l-fRi.js";import{b as He}from"./bubble-chrome-BPRHOJZg.js";import{t as a}from"./system-b-B2MJEOi2.js";import{T as Ss}from"./toast-controller-BPX0Tkjm.js";import{s as xs}from"./settings-D31cM2ev.js";import"./sw-logo-art-PLtEZJxU.js";const B={he:{title:"מיקום התפריט הנפתח בכותרת",sub:"במסך רחב (מ־1100 פיקסלים). במסך צר התפריט תמיד בשורה משלו מעל הכותרת. ברירת המחדל: בתחילת שורת הכותרת, לפני הכותרת (כשאין בה מקום לכותרת - בשורה משלו)",inst:"ברירת המחדל של ההתקנה",own:"ההעדפה שלי",follow:"לפי ההתקנה (כרגע: {v})",active:"מה פעיל אצלי עכשיו:",saved:"ברירת המחדל נשמרה",savedOwn:"ההעדפה נשמרה",places:{1:"בשורה משלו מעל הכותרת",2:"בקצה הרחוק של שורת הכותרת",3:"מיד אחרי הכותרת",4:"בתחילת שורת הכותרת, לפני הכותרת"}},en:{title:"Header dropdown placement",sub:"On a wide screen (1100 px and up). On a narrow screen the dropdown always has its own row above the title. Default: start of the title row, before the title (its own row when the title has no room there)",inst:"Installation default",own:"My preference",follow:"Follow the installation (now: {v})",active:"Active for me now:",saved:"Default saved",savedOwn:"Preference saved",places:{1:"Own row above the title",2:"Far end of the title row",3:"Right after the title",4:"Start of the title row, before the title"}}};function J(){let e="he";try{e=document.documentElement.lang||"he"}catch{}return e.toLowerCase().startsWith("en")?B.en:B.he}X("screens/tabs-place-strings",{he:B.he,en:B.en});const H={he:{title:"ניווט בהגדרות בטלפון",options:{tabs:"שורת לשוניות",dropdown:"תפריט נפתח"},saved:"ההעדפה נשמרה"},en:{title:"Settings navigation on phones",options:{tabs:"Tab row",dropdown:"Dropdown"},saved:"Preference saved"},ar:{title:"التنقل في الإعدادات على الهاتف",options:{tabs:"شريط علامات التبويب",dropdown:"قائمة منسدلة"},saved:"تم حفظ التفضيل"},ru:{title:"Навигация по настройкам на телефоне",options:{tabs:"Строка вкладок",dropdown:"Выпадающий список"},saved:"Настройка сохранена"}};function Ae(e){let t=e;if(t===void 0)try{t=document.documentElement.lang||"he"}catch{t="he"}const i=t.toLowerCase().slice(0,2);return i==="en"||i==="ar"||i==="ru"?H[i]:H.he}X("screens/settings-nav-strings",{he:H.he,en:H.en});var ks=Object.defineProperty,Os=Object.getOwnPropertyDescriptor,g=(e,t,i,r)=>{for(var n=r>1?void 0:r?Os(t,i):t,d=e.length-1,u;d>=0;d--)(u=e[d])&&(n=(r?u(t,i,n):u(n))||n);return r&&n&&ks(t,i,n),n};const Ce={"own-group":a("ההעדפה שלי לקבוצה"),own:a("ההעדפה שלי"),"installation-group":a("ברירת המחדל לקבוצה"),installation:a("ברירת המחדל של ההתקנה")},Re=[{id:"a",label:a("ראשון"),count:4},{id:"b",label:a("שני")},{id:"c",label:a("שלישי")}],Z=[{id:"a",label:a("סלון"),count:6},{id:"b",label:a("מטבח")},{id:"c",label:a("חדר שינה")},{id:"d",label:a("משרד"),alert:!0},{id:"e",label:a("מרפסת")},{id:"f",label:a("חצר")}],zs=[{id:"all",label:a("כל הקומות"),icon:"home",count:14},{id:"d1",label:"",divider:!0},{id:"f0",label:a("קומת קרקע"),icon:"layers",count:6},{id:"f1",label:a("קומה ראשונה"),icon:"layers",count:5},{id:"f2",label:a("גג"),icon:"layers",count:3}];let v=class extends Me{constructor(){super(...arguments),this.bubbleSkin=new Te(this),this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=re(),this.szInst=ne(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=be(),this.seInst=ve(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=ye(),this.snOwn=N(),this.canEdit=!1,this.busy=!1,this.toaster=new Ss(this,{ms:2500}),this.scope="style",this.error=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=Ve(()=>{this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=re(),this.szInst=ne(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=be(),this.seInst=ve(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=ye(),this.snOwn=N()}),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){if(R())try{const e=await Ge();this.canEdit=e.can_edit===!0,k(e.settings)}catch{}}flash(e){this.toaster.show(e)}colhead(e,t=!1,i,r){const n=i??(e==="inst"?a("ברירת המחדל של ההתקנה"):a("ההעדפה שלי")),d=R(),u=e==="own"?o`<span class="who">${r??a("רק אצלי; גוברת על ברירת המחדל")}</span>`:d?this.canEdit?o`<span class="who">${a("לכל המשתמשים, עד שמשתמש בוחר אחרת")}</span>`:o`<span class="who" data-inst-note><sw-icon name="lock" size=${13}></sw-icon>${a("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:o`<span class="who" data-inst-note>${a("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`;return t?o`<legend class="colhead">${n}${u}</legend>`:o`<div class="colhead">${n}${u}</div>`}status(e){return o`<div class="status" aria-live="polite">${this.message&&this.scope===e?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:$}${this.error&&this.scope===e?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:$}</div>`}async saveInstallation(e,t){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.tabs_mode":e,"ui.tabs_mode_groups":t});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i),this.resync()}finally{this.busy=!1}}async saveDdInstallation(e,t){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.dd_style":e,"ui.dd_style_groups":t});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveDdOwn(e,t){this.scope="style",this.busy=!0,this.error="";try{await Ye(e,t),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveSizeInstallation(e,t){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.dd_size":e,"ui.dd_size_groups":t});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveSizeOwn(e,t){this.scope="style",this.busy=!0,this.error="";try{await Fe(e,t),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}sizeWithGroup(e,t,i){const r={...e},n=K(i);return n?r[t]=n:delete r[t],r}sizeSelects(e,t,i,r,n,d){const u=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:$}${Oe.map(y=>o`<option value=${y} ?selected=${c===y}>${M[y]}</option>`)}`;return o`<fieldset><legend>${a("גודל התפריט הנפתח")}</legend>
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-size-global=${e} aria-label=${a("גודל תפריט נפתח: לכל הקבוצות")} ?disabled=${r} @change=${c=>n(c.target.value)}>${h(t,e==="own"?`${u} ${a("(כרגע: {value})",{value:M[this.szInst.size]})}`:null)}</select></sw-field></div>
        ${_.map(c=>o`<div class="grp" data-dd-size-group-row=${c}><span>${x[c]}</span>
            <sw-field><select data-dd-size-group=${`${e}:${c}`} aria-label=${`${x[c]}: ${a("גודל תפריט נפתח")}`} ?disabled=${r} @change=${p=>d(c,p.target.value)}>${h(i[c]??null,u)}</select></sw-field></div>`)}
      </fieldset>`}async saveDialInstallation(e,t,i){this.scope="style",this.busy=!0,this.error="";try{const r=await z({[`ui.dd_${e}`]:t,[`ui.dd_${e}_groups`]:i});E(),k(r.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(r){this.error=m(r)}finally{this.busy=!1}}async saveDialOwn(e,t,i){this.scope="style",this.busy=!0,this.error="";try{e==="ring"?await Je($e(t),i):await Ze(me(t),i),this.flash(a("ההעדפה נשמרה"))}catch(r){this.error=m(r)}finally{this.busy=!1}}dialWithGroup(e,t,i,r){const n={...e};return r(i)?n[t]=i:delete n[t],n}dialSelects(e,t,i,r,n){const d=e==="ring",u=d?bs:vs,h=f=>d?Se[f]:xe[f],c=d?$e:me,p=d?this.ringInst.ring:this.panelInst.panel,y=t==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),l=d?a("עובי הטבעת (סגנון קפסולה)"):a("רוחב התפריט הפתוח (סגנון קפסולה)"),b=(f,I)=>o`${I?o`<option value="" ?selected=${!f}>${I}</option>`:$}${u.map(D=>o`<option value=${D} ?selected=${f===D}>${h(D)}</option>`)}`,S=f=>t==="inst"?c(f)&&void this.saveDialInstallation(e,f,r):void this.saveDialOwn(e,c(f)?f:null,r),q=(f,I)=>{const D=this.dialWithGroup(r,f,I,c);t==="inst"?this.saveDialInstallation(e,i??p,D):this.saveDialOwn(e,i,D)};return o`<fieldset data-dd-dial-fieldset=${e}><legend>${l}</legend>
        ${d?o`<span class="muted">${a("טבעת דקה מאוד (1 או 1.5 פיקסל) נראית רק במסכי רטינה. חל רק על הסגנון קפסולה")}</span>`:o`<span class="muted">${a("חל רק על הסגנון קפסולה")}</span>`}
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-dial-global=${`${e}:${t}`} aria-label=${`${l}: ${a("לכל הקבוצות")}`} ?disabled=${n} @change=${f=>S(f.target.value)}>${b(i,t==="own"?`${y} ${a("(כרגע: {value})",{value:h(p)})}`:null)}</select></sw-field></div>
        ${_.map(f=>o`<div class="grp" data-dd-dial-group-row=${`${e}:${f}`}><span>${x[f]}</span>
            <sw-field><select data-dd-dial-group=${`${e}:${t}:${f}`} aria-label=${`${x[f]}: ${l}`} ?disabled=${n} @change=${I=>q(f,I.target.value)}>${b(r[f]??null,y)}</select></sw-field></div>`)}
      </fieldset>`}async savePhoneInstallation(e){this.scope="phone",this.busy=!0,this.error="";try{const t=await z({"ui.dd_phone":e});E(),k(t.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(t){this.error=m(t)}finally{this.busy=!1}}async savePhoneOwn(e){this.scope="phone",this.busy=!0,this.error="";try{await Xe(e),this.flash(a("ההעדפה נשמרה"))}catch(t){this.error=m(t)}finally{this.busy=!1}}async savePickerInstallation(e){this.scope="picker",this.busy=!0,this.error="";try{const t=await z(e);E(),k(t.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(t){this.error=m(t)}finally{this.busy=!1}}async savePlaceInstallation(e){this.scope="place",this.busy=!0,this.error="";try{const t=await z({"ui.dd_place":e});E(),k(t.settings),this.flash(J().saved)}catch(t){this.error=m(t),this.resync()}finally{this.busy=!1}}async savePlaceOwn(e){this.scope="place",this.busy=!0,this.error="";try{await Qe(e),this.flash(J().savedOwn)}catch(t){this.error=m(t),this.resync()}finally{this.busy=!1}}async saveSettingsNav(e){this.scope="settings-nav",this.busy=!0,this.error="";try{await es(e),this.snOwn=N(),this.flash(Ae().saved)}catch(t){this.error=m(t)}finally{this.busy=!1}}renderSettingsNavCard(){const e=Ae(),t=this.snOwn??"tabs";return o`<sw-card heading=${e.title} data-settings-nav-card>
      <fieldset data-settings-nav-own>
        <legend class="sr">${e.title}</legend>
        <div class="tiles">${ss.map(i=>o`<label class="opt"><input type="radio" name="settings-nav-own" value=${i} data-settings-nav=${i} .checked=${t===i} ?disabled=${this.busy} @change=${()=>void this.saveSettingsNav(i)} /><span class="t">${e.options[i]}</span></label>`)}</div>
      </fieldset>
      ${this.status("settings-nav")}
    </sw-card>`}renderPlaceCard(e){const t=J();return o`<sw-card heading=${t.title} subheading=${t.sub} data-dd-place-card>
      <div class="grid">
        <div data-dd-place-installation>
          <fieldset>${this.colhead("inst",!0,t.inst)}
            ${Le.map(i=>o`<label class="opt"><input type="radio" name="dd-place-inst" value=${i} data-dd-place=${`inst:${i}`} .checked=${this.plInst===i} ?disabled=${e} @change=${()=>void this.savePlaceInstallation(i)} /><span class="t">${t.places[i]}</span></label>`)}
          </fieldset>
        </div>
        <div data-dd-place-own>
          <fieldset>${this.colhead("own",!0,t.own)}
            <label class="opt"><input type="radio" name="dd-place-own" value="" data-dd-place="own:follow" .checked=${this.plOwn===null} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(null)} /><span class="t">${t.follow.replace("{v}",t.places[this.plInst])}</span></label>
            ${Le.map(i=>o`<label class="opt"><input type="radio" name="dd-place-own" value=${i} data-dd-place=${`own:${i}`} .checked=${this.plOwn===i} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(ts(i))} /><span class="t">${t.places[i]}</span></label>`)}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-place-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${t.active}</strong> ${t.places[this.plOwn??this.plInst]}</span></div>
      ${this.status("place")}
    </sw-card>`}async savePickerOwn(e){this.scope="picker",this.busy=!0,this.error="";try{await e(),this.flash(a("ההעדפה נשמרה"))}catch(t){this.error=m(t)}finally{this.busy=!1}}choiceRadios(e,t,i,r,n,d,u,h){const c=(p,y,l,b)=>e==="picker"?o`<input type="radio" name=${`dd-picker-${t}`} value=${p} data-dd-picker=${y} .checked=${l} ?disabled=${u} @change=${b} />`:o`<input type="radio" name=${`dd-search-${t}`} value=${p} data-dd-search=${y} .checked=${l} ?disabled=${u} @change=${b} />`;return o`${t==="own"?o`<label class="opt">${c("","own:follow",n===null,()=>h(null))}<span class="t">${a("לפי ההתקנה (כרגע: {value})",{value:r[d]})}</span></label>`:$}
    ${i.map(p=>o`<label class="opt">${c(p,`${t}:${p}`,n===p,()=>h(p))}<span class="t">${r[p]}</span></label>`)}`}ddWithGroup(e,t,i){const r={...e},n=U(i);return n?r[t]=n:delete r[t],r}ddSelects(e,t,i,r,n,d){const u=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:$}${ke.map(y=>o`<option value=${y} ?selected=${c===y}>${T[y]}</option>`)}`;return o`<fieldset><legend>${a("סגנון התפריט הנפתח")}</legend>
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-global=${e} aria-label=${a("סגנון תפריט נפתח: לכל הקבוצות")} ?disabled=${r} @change=${c=>n(c.target.value)}>${h(t,e==="own"?`${u} ${a("(כרגע: {value})",{value:T[this.ddInst.style]})}`:null)}</select></sw-field></div>
      ${_.map(c=>o`<div class="grp" data-dd-group-row=${c}><span>${x[c]}</span>
          <sw-field><select data-dd-group=${`${e}:${c}`} aria-label=${`${x[c]}: ${a("סגנון תפריט נפתח")}`} ?disabled=${r} @change=${p=>d(c,p.target.value)}>${h(i[c]??null,u)}</select></sw-field></div>`)}</fieldset>`}async saveOwn(e,t){this.scope="style",this.busy=!0,this.error="";try{await as(e,t),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i),this.resync()}finally{this.busy=!1}}async resync(){await this.updateComplete;const e=this.shadowRoot;if(!e)return;const t=(i,r)=>e.querySelectorAll(`input[name="${i}"]`).forEach(n=>n.checked=n.value===r);t("dd-place-inst",this.plInst),t("dd-place-own",this.plOwn??""),t("inst-mode",this.inst.mode),t("own-mode",this.own.mode??""),e.querySelectorAll("select[data-group]").forEach(i=>{const[r,n]=(i.dataset.group??"").split(":");i.value=(r==="inst"?this.inst.groups:this.own.groups)[n]??""})}withGroup(e,t,i){const r={...e},n=fs(i);return n?r[t]=n:delete r[t],r}modeRadios(e,t,i,r,n){return o`${i?o`<label class="opt"><input type="radio" name=${e} value="" data-mode-follow .checked=${t===null} ?disabled=${r} @change=${()=>n(null)} /><span class="t">${i}</span></label>`:$}
    ${We.map(d=>o`<label class="opt"><input type="radio" name=${e} value=${d} data-mode=${d} .checked=${t===d} ?disabled=${r} @change=${()=>n(d)} /><span class="t">${A[d]}<span class="muted">${is[d]}</span></span></label>`)}`}groupSelects(e,t,i,r){const n=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה");return _.map(d=>o`<div class="grp" data-group-row=${d}><span>${x[d]}</span>
        <sw-field><select data-group=${`${e}:${d}`} aria-label=${`${x[d]}: ${a("תצוגת לשוניות")}`} ?disabled=${i} @change=${u=>r(d,u.target.value)}>
          <option value="" ?selected=${!t[d]}>${n}</option>
          ${We.map(u=>o`<option value=${u} ?selected=${t[d]===u}>${A[u]}</option>`)}
        </select></sw-field></div>`)}render(){const e=R(),t=this.own.mode??this.inst.mode,i=!this.canEdit||this.busy||!e,r=this.busy,n=this.ddOwn.style??this.ddInst.style,d=!this.canEdit||this.busy||!e,u=this.szOwn.size??this.szInst.size,h=this.ringOwn.ring??this.ringInst.ring,c=this.panelOwn.panel??this.panelInst.panel,p=o`<sw-icon name="refresh" size=${15}></sw-icon>`,y=[this.ddOwn.style||Object.keys(this.ddOwn.groups).length?o`<button type="button" class="reset" data-dd-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDdOwn(null,{})}>${p}${a("אפס את ההעדפות שלי")}</button>`:null,this.szOwn.size||Object.keys(this.szOwn.groups).length?o`<button type="button" class="reset" data-dd-size-own-reset ?disabled=${this.busy} @click=${()=>void this.saveSizeOwn(null,{})}>${p}${a("אפס את הגדלים שלי")}</button>`:null,this.ringOwn.ring||Object.keys(this.ringOwn.groups).length?o`<button type="button" class="reset" data-dd-ring-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("ring",null,{})}>${p}${a("אפס את עובי הטבעת שלי")}</button>`:null,this.panelOwn.panel||Object.keys(this.panelOwn.groups).length?o`<button type="button" class="reset" data-dd-panel-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("panel",null,{})}>${p}${a("אפס את רוחב התפריט שלי")}</button>`:null].filter(l=>l!==null);return o`<sw-card heading=${a("תצוגת לשוניות")} subheading=${a("לשוניות, משולב או תפריטים נפתחים, לכל הקבוצות או לכל קבוצה בנפרד. הניווט הראשי אינו חלק מזה")} data-tabs-mode>
      <div class="grid">
        <div data-tabs-mode-installation>
          ${this.colhead("inst")}
          <fieldset><legend>${a("לכל הקבוצות")}</legend>
            ${this.modeRadios("inst-mode",this.inst.mode,null,i,l=>l&&void this.saveInstallation(l,this.inst.groups))}
          </fieldset>
          <fieldset><legend>${a("לפי קבוצה")}</legend>${this.groupSelects("inst",this.inst.groups,i,(l,b)=>void this.saveInstallation(this.inst.mode,this.withGroup(this.inst.groups,l,b)))}</fieldset>
        </div>
        <div data-tabs-mode-own>
          ${this.colhead("own")}
          <fieldset><legend>${a("לכל הקבוצות")}</legend>
            ${this.modeRadios("own-mode",this.own.mode,a("לפי ההתקנה (כרגע: {value})",{value:A[this.inst.mode]}),r,l=>void this.saveOwn(l,this.own.groups))}
          </fieldset>
          <fieldset><legend>${a("לפי קבוצה")}</legend>${this.groupSelects("own",this.own.groups,r,(l,b)=>void this.saveOwn(this.own.mode,this.withGroup(this.own.groups,l,b)))}</fieldset>
        </div>
      </div>
      <div class="effective" data-tabs-mode-effective>
        <strong>${a("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const b=rs(l);return o`<li data-effective-group=${l} data-mode=${b.mode} data-source=${b.source}><span>${x[l]}</span><span>${A[b.mode]}<span class="src">${Ce[b.source]}</span></span></li>`})}</ul>
        ${this.own.mode||Object.keys(this.own.groups).length?o`<div class="resets"><button type="button" class="reset" data-own-reset ?disabled=${this.busy} @click=${()=>void this.saveOwn(null,{})}><sw-icon name="refresh" size=${15}></sw-icon>${a("אפס את ההעדפות שלי")}</button></div>`:$}
      </div>
      <div class="preview" data-tabs-mode-preview=${t} aria-label=${a("תצוגה מקדימה")}>
        <p class="ph">${a("תצוגה מקדימה: {mode}",{mode:A[t]})}</p>
        <sw-tabs .items=${Re} active="a" .variant=${t==="dropdown"?"dropdown":"pill"} ?adaptive=${t==="hybrid"} dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${a("דוגמה: שלוש אפשרויות")} data-preview="3"></sw-tabs>
        <sw-tabs .items=${Z} active="a" .variant=${t==="dropdown"?"dropdown":"pill"} ?adaptive=${t==="hybrid"} dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${a("דוגמה: שש אפשרויות")} data-preview="6"></sw-tabs>
        ${t==="dropdown"?o`<div class="pair" data-preview="pair"><sw-tabs block variant="dropdown" dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Re} active="a" group-label=${a("דוגמה: רמה ראשונה")}></sw-tabs><sw-tabs block variant="dropdown" dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Z} active="a" group-label=${a("דוגמה: רמה שנייה")}></sw-tabs></div>`:$}
      </div>
    </sw-card>
    <sw-card heading=${a("סגנון תפריט נפתח")} subheading=${a("המראה של תפריט נפתח, לכל הקבוצות או לכל קבוצה בנפרד")} data-dd-style-card>
      <div class="grid">
        <div data-dd-style-installation>
          ${this.colhead("inst")}
          ${this.ddSelects("inst",this.ddInst.style,this.ddInst.groups,d,l=>{const b=U(l);b&&this.saveDdInstallation(b,this.ddInst.groups)},(l,b)=>void this.saveDdInstallation(this.ddInst.style,this.ddWithGroup(this.ddInst.groups,l,b)))}
          ${this.sizeSelects("inst",this.szInst.size,this.szInst.groups,d,l=>{const b=K(l);b&&this.saveSizeInstallation(b,this.szInst.groups)},(l,b)=>void this.saveSizeInstallation(this.szInst.size,this.sizeWithGroup(this.szInst.groups,l,b)))}
          ${this.dialSelects("ring","inst",this.ringInst.ring,this.ringInst.groups,d)}
          ${this.dialSelects("panel","inst",this.panelInst.panel,this.panelInst.groups,d)}
        </div>
        <div data-dd-style-own>
          ${this.colhead("own")}
          ${this.ddSelects("own",this.ddOwn.style,this.ddOwn.groups,this.busy,l=>void this.saveDdOwn(U(l),this.ddOwn.groups),(l,b)=>void this.saveDdOwn(this.ddOwn.style,this.ddWithGroup(this.ddOwn.groups,l,b)))}
          ${this.sizeSelects("own",this.szOwn.size,this.szOwn.groups,this.busy,l=>void this.saveSizeOwn(K(l),this.szOwn.groups),(l,b)=>void this.saveSizeOwn(this.szOwn.size,this.sizeWithGroup(this.szOwn.groups,l,b)))}
          ${this.dialSelects("ring","own",this.ringOwn.ring,this.ringOwn.groups,this.busy)}
          ${this.dialSelects("panel","own",this.panelOwn.panel,this.panelOwn.groups,this.busy)}
        </div>
      </div>
      <div class="effective" data-dd-style-effective>
        <strong>${a("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const b=ns(l),S=ls(l),q=os(l),f=ds(l);return o`<li data-dd-effective-group=${l} data-dd-style=${b.style} data-dd-size=${S.size} data-dd-size-source=${S.source} data-dd-ring=${q.ring} data-dd-panel=${f.panel} data-source=${b.source}><span>${x[l]}</span><span>${T[b.style]}, ${M[S.size]}${b.style==="capsule"?o`, ${Se[q.ring]}, ${xe[f.panel]}`:$}<span class="src">${Ce[b.source]}</span></span></li>`})}</ul>
        ${y.length?o`<div class="resets">${y}</div>`:$}
      </div>
      <p class="ph">${a("כל הסגנונות, בגודל הפעיל")}</p>
      <div class="styles" data-dd-style-previews>${ke.map(l=>o`<div data-dd-preview=${l} class=${l===n?"on":""}><span class="cap"><span class="muted">${T[l]}</span>${l===n?o`<span class="badge">${a("הפעיל")}</span>`:$}</span><sw-tabs variant="dropdown" dd-style=${l} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Z} active="a" group-label=${a("אבטחה")}></sw-tabs></div>`)}</div>
      <p class="ph">${a("שלושת הגדלים, בסגנון קפסולה")}</p>
      <div class="styles" data-dd-size-previews>${Oe.map(l=>o`<div data-dd-size-preview=${l} class=${l===u?"on":""}><span class="cap"><span class="muted">${M[l]}</span>${l===u?o`<span class="badge">${a("הפעיל")}</span>`:$}</span><sw-tabs variant="dropdown" dd-style="capsule" dd-size=${l} dd-ring=${h} dd-panel=${c} .items=${zs} active="all" group-label=${a("קומה")}></sw-tabs></div>`)}</div>
      <p class="muted wallnote" data-dd-size-wall-note>${a("מסך הקיר במחשב משתמש תמיד בבקרות הקטנות, כדי שכולן ייכנסו בשורה אחת.")}</p>
      ${this.status("style")}
    </sw-card>
    <sw-card heading=${a("תפריט נפתח בטלפון")} subheading=${a("איך נפתחת רשימה של תפריט נפתח במסך צר")} data-dd-phone-card>
      <div class="grid">
        <div data-dd-phone-installation>
          <fieldset>${this.colhead("inst",!0)}
            ${ze.map(l=>o`<label class="opt"><input type="radio" name="dd-phone-inst" value=${l} data-dd-phone=${`inst:${l}`} .checked=${this.phInst===l} ?disabled=${d} @change=${()=>void this.savePhoneInstallation(l)} /><span class="t">${G[l]}</span></label>`)}
          </fieldset>
        </div>
        <div data-dd-phone-own>
          <fieldset>${this.colhead("own",!0)}
            <label class="opt"><input type="radio" name="dd-phone-own" value="" data-dd-phone="own:follow" .checked=${this.phOwn===null} ?disabled=${this.busy} @change=${()=>void this.savePhoneOwn(null)} /><span class="t">${a("לפי ההתקנה (כרגע: {value})",{value:G[this.phInst]})}</span></label>
            ${ze.map(l=>o`<label class="opt"><input type="radio" name="dd-phone-own" value=${l} data-dd-phone=${`own:${l}`} .checked=${this.phOwn===l} ?disabled=${this.busy} @change=${()=>void this.savePhoneOwn(cs(l))} /><span class="t">${G[l]}</span></label>`)}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-phone-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${a("מה פעיל אצלי עכשיו:")}</strong> ${G[this.phOwn??this.phInst]}</span></div>
      ${this.status("phone")}
    </sw-card>
    <sw-card heading=${a("בחירת מצלמות להשוואה")} subheading=${a("מסך ההקלטות והניגון המסונכרן")} data-dd-picker-card>
      <div class="grid">
        <div data-dd-picker-installation>
          <fieldset>${this.colhead("inst",!0)}
            <div class="sub">${a("תצוגה")}</div>
            ${this.choiceRadios("picker","inst",Ee,j,this.pkInst,this.pkInst,d,l=>l&&void this.savePickerInstallation({"ui.dd_picker":l}))}
            <div class="sub">${a("חיפוש ברשימת המצלמות")}</div>
            ${this.choiceRadios("search","inst",Ie,V,this.seInst,this.seInst,d,l=>l&&void this.savePickerInstallation({"ui.dd_search":l}))}
          </fieldset>
        </div>
        <div data-dd-picker-own>
          <fieldset>${this.colhead("own",!0)}
            <div class="sub">${a("תצוגה")}</div>
            ${this.choiceRadios("picker","own",Ee,j,this.pkOwn,this.pkInst,this.busy,l=>void this.savePickerOwn(()=>hs(ps(l))))}
            <div class="sub">${a("חיפוש ברשימת המצלמות")}</div>
            ${this.choiceRadios("search","own",Ie,V,this.seOwn,this.seInst,this.busy,l=>void this.savePickerOwn(()=>us(ws(l))))}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-picker-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${a("מה פעיל אצלי עכשיו:")}</strong> ${j[this.pkOwn??this.pkInst]}, ${a("חיפוש {value}",{value:V[this.seOwn??this.seInst]})}</span></div>
      ${this.status("picker")}
    </sw-card>${this.renderPlaceCard(d)}${this.renderSettingsNavCard()}`}};v.styles=[qe`
    /* TABSMODE-POLISH-2331: the display cards follow the settings ladder (R5-SYSTEM-297 / HOMEFABLE): card > owner well > choice.
       The cards of this element are siblings inside ONE host, so the host spaces them itself (they used to touch). */
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-4);
      min-inline-size: 0;
    }
    fieldset {
      margin: 0;
      padding: 0;
      border: 0;
      min-inline-size: 0;
    }
    legend {
      padding: 0;
      margin-block-end: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    /* the two owners side by side, each a well; one column on a phone */
    .grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: var(--sw-s-3);
      margin-block-end: var(--sw-s-3);
    }
    .grid > div {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-4);
      min-inline-size: 0;
      padding: 14px 16px 16px;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
    }
    @media (max-width: 767px) {
      .grid {
        grid-template-columns: minmax(0, 1fr);
      }
      .grid > div {
        padding: 12px;
      }
    }
    /* the owner of a column: whose value it is and who may change it */
    .colhead {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 0;
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.005em;
    }
    legend.colhead {
      margin-block-end: var(--sw-s-3);
    }
    .colhead .who {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-regular);
      color: var(--sw-text-2);
      line-height: 1.45;
      letter-spacing: 0;
    }
    .colhead .who sw-icon {
      flex: none;
      color: var(--sw-text-3);
    }
    /* a choice is a tile on the well: the checked one carries the accent, the rest stay quiet */
    .opt {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      min-block-size: 44px;
      padding: 10px 12px;
      box-sizing: border-box;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font-size: var(--sw-fs-base);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), border-color var(--sw-t-hover) var(--sw-ease-color), background var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .opt + .opt {
      margin-block-start: 6px;
    }
    .opt:has(input:checked) {
      border-color: var(--sw-accent);
      background: var(--sw-accent-soft);
      font-weight: var(--sw-fw-semibold);
    }
    .opt:has(input:focus-visible) {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .opt:active:not(:has(input:disabled)) {
      transform: scale(var(--sw-press-scale));
    }
    .opt:has(input:disabled) {
      cursor: default;
    }
    .opt:has(input:disabled:not(:checked)) {
      opacity: var(--sw-disabled-opacity);
    }
    @media (hover: hover) and (pointer: fine) {
      .opt:hover:not(:has(input:disabled)):not(:has(input:checked)) {
        border-color: var(--sw-border-strong);
        background: color-mix(in srgb, var(--sw-surface) 70%, var(--sw-hover-wash));
      }
    }
    .opt input {
      margin: 2px 0 0;
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
      flex: none;
    }
    .opt .t {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
    }
    .opt .t .muted {
      font-weight: var(--sw-fw-regular);
    }
    /* short choices (the settings navigation) sit side by side on a wide screen */
    .tiles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
      gap: 6px;
    }
    .tiles .opt + .opt {
      margin-block-start: 0;
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.45;
    }
    /* FOLLOWUPS-2610 (review 2600c L8): the size dial's exception - the wall's desktop toolbar keeps its compact controls (one row) */
    .wallnote {
      margin: calc(-1 * var(--sw-s-2)) 0 var(--sw-s-4);
    }
    /* 2.0.2: a sub-heading inside a fieldset with two radio groups (the camera picker card) */
    .sub {
      margin: var(--sw-s-4) 0 var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    legend + .sub {
      margin-block-start: 0;
    }
    /* a value per group: the label at the start, the select at the end; the "all groups" row leads, the groups follow */
    .grp {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      min-block-size: 48px;
      padding-block: 4px;
      font-size: var(--sw-fs-base);
      color: var(--sw-text);
    }
    .grp + .grp {
      border-block-start: 1px solid var(--sw-border);
    }
    .grp.all {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .grp > span {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    /* CR-CMP2-SELECTS-2450 (owner N10): every select sits in sw-field (the shared field: look, focus, hover, disabled, the 44 px phone
       target); the row only places it */
    .grp > sw-field {
      flex: 0 1 240px;
      min-inline-size: 0;
      max-inline-size: 60%;
    }
    sw-field > select {
      text-overflow: ellipsis;
    }
    /* "what is active for me now": a fact list - the group at the start, the value and where it comes from at the end */
    .effective {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      margin-block-end: var(--sw-s-3);
    }
    .effective > strong {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .effective ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .effective li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px var(--sw-s-3);
      min-block-size: 40px;
      padding: 6px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-base);
    }
    .effective li:last-child {
      border-block-end: 0;
    }
    .effective li > span:last-child {
      display: inline-flex;
      align-items: center;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 6px;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
      text-align: end;
    }
    .effective .src {
      display: inline-flex;
      align-items: center;
      min-block-size: 22px;
      padding: 0 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
    }
    /* the one-line summary of a card with one global value */
    .effective.line {
      flex-direction: row;
      align-items: center;
      gap: var(--sw-s-2);
      padding: 10px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-accent-soft);
      color: var(--sw-heading, var(--sw-text));
      font-size: var(--sw-fs-base);
    }
    .effective.line sw-icon {
      flex: none;
      color: var(--sw-accent-text);
    }
    .resets {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .reset {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 40px;
      padding: 0 14px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: transparent;
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .reset:active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
    }
    .reset:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    .reset:disabled {
      opacity: var(--sw-disabled-opacity);
      cursor: default;
    }
    @media (hover: hover) and (pointer: fine) {
      .reset:hover:not(:disabled) {
        background: var(--sw-hover-wash);
      }
    }
    @media (pointer: coarse) {
      .reset,
      sw-field > select {
        min-block-size: 44px;
      }
    }
    /* the live sample of the effective mode */
    .preview {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      padding: 14px 16px;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      min-inline-size: 0;
    }
    .ph {
      margin: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    .styles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr));
      gap: var(--sw-s-2);
      margin-block: var(--sw-s-2) var(--sw-s-4);
    }
    .styles > div {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      min-inline-size: 0;
      padding: 10px 12px 12px;
      border: 1px solid transparent;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
    }
    .styles > div.on {
      border-color: var(--sw-accent);
    }
    .styles .cap {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      min-block-size: 22px;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      min-block-size: 20px;
      padding: 0 8px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
    }
    .pair {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
    }
    /* the saved / error line: a pill with an icon in a reserved slot, so the card does not jump when it appears */
    .status {
      display: flex;
      align-items: center;
      min-block-size: 28px;
    }
    .msg {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 28px;
      padding: 2px 12px;
      border-radius: var(--sw-r-pill);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      max-inline-size: 100%;
      overflow-wrap: anywhere;
    }
    .msg sw-icon {
      flex: none;
    }
    .ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    ${Ke}
    @media (prefers-reduced-motion: reduce) {
      .opt,
      .reset {
        transition-duration: 0ms;
      }
    }
    /* the bubble skin is frozen (unit-bubble-freeze-295): its owner columns keep the flat list, no wells */
    :host([data-skin='bubble']) .grid > div,
    :host([data-skin='bubble']) .preview,
    :host([data-skin='bubble']) .styles > div {
      padding: 0;
      background: transparent;
    }
  `,He];g([w()],v.prototype,"inst",2);g([w()],v.prototype,"own",2);g([w()],v.prototype,"ddInst",2);g([w()],v.prototype,"ddOwn",2);g([w()],v.prototype,"szInst",2);g([w()],v.prototype,"szOwn",2);g([w()],v.prototype,"ringInst",2);g([w()],v.prototype,"ringOwn",2);g([w()],v.prototype,"panelInst",2);g([w()],v.prototype,"panelOwn",2);g([w()],v.prototype,"phInst",2);g([w()],v.prototype,"phOwn",2);g([w()],v.prototype,"pkInst",2);g([w()],v.prototype,"pkOwn",2);g([w()],v.prototype,"seInst",2);g([w()],v.prototype,"seOwn",2);g([w()],v.prototype,"plInst",2);g([w()],v.prototype,"plOwn",2);g([w()],v.prototype,"snOwn",2);g([w()],v.prototype,"canEdit",2);g([w()],v.prototype,"busy",2);g([w()],v.prototype,"scope",2);g([w()],v.prototype,"error",2);v=g([Be("system-tabs-mode")],v);const se={areasLabel:s.he.areasLabel,areasWhere:s.he.areasWhere,devicesLabel:s.he.devicesLabel,devicesWhere:s.he.devicesWhere,securityLabel:s.he.securityLabel,securityWhere:s.he.securityWhere,securityLiveLabel:s.he.securityLiveLabel,securityLiveWhere:s.he.securityLiveWhere,securityInvestigateLabel:s.he.securityInvestigateLabel,securityInvestigateWhere:s.he.securityInvestigateWhere,exploreLabel:s.he.exploreLabel,exploreWhere:s.he.exploreWhere,multimediaLabel:s.he.multimediaLabel,multimediaWhere:s.he.multimediaWhere,wiskeyLabel:s.he.wiskeyLabel,wiskeyWhere:s.he.wiskeyWhere,infraLabel:s.he.infraLabel,infraWhere:s.he.infraWhere,infraElectricityLabel:s.he.infraElectricityLabel,infraElectricityWhere:s.he.infraElectricityWhere,infraControlLabel:s.he.infraControlLabel,infraControlWhere:s.he.infraControlWhere,infraMeterLabel:s.he.infraMeterLabel,infraMeterWhere:s.he.infraMeterWhere,infraGeneratorLabel:s.he.infraGeneratorLabel,infraGeneratorWhere:s.he.infraGeneratorWhere,infraWaterLabel:s.he.infraWaterLabel,infraWaterWhere:s.he.infraWaterWhere,ticketsWhere:s.he.ticketsWhere,ticketsSectionLabel:s.he.ticketsSectionLabel,ticketsSectionWhere:s.he.ticketsSectionWhere,ticketsScopesLabel:s.he.ticketsScopesLabel,ticketsScopesWhere:s.he.ticketsScopesWhere,ticketsSingleRowLabel:"שורת המקטעים למי שרואה מקטע אחד",ticketsSingleRowHint:"שורת הדפים של המקטע מוצגת בכל מקרה",ticketsSingleRowHide:"הסתרה (ברירת מחדל)",ticketsSingleRowShow:"הצגה תמיד",customersCardLabel:s.he.customersCardLabel,customersCardWhere:s.he.customersCardWhere,customersMatchLabel:s.he.customersMatchLabel,customersMatchWhere:s.he.customersMatchWhere,customersPlaceLabel:s.he.customersPlaceLabel,customersPlaceWhere:s.he.customersPlaceWhere,systemLabel:s.he.systemLabel,systemWhere:s.he.systemWhere,systemSecurityLabel:s.he.systemSecurityLabel,systemSecurityWhere:s.he.systemSecurityWhere,infraElectricityAccountLabel:s.he.infraElectricityAccountLabel,infraElectricityAccountWhere:s.he.infraElectricityAccountWhere,infraWaterAccountLabel:s.he.infraWaterAccountLabel,infraWaterAccountWhere:s.he.infraWaterAccountWhere,infraWaterSettingsLabel:s.he.infraWaterSettingsLabel,infraWaterSettingsWhere:s.he.infraWaterSettingsWhere,systemInfraLabel:s.he.systemInfraLabel,systemInfraWhere:s.he.systemInfraWhere,noteOffered:"לשונית מוצגת רק כשיש במערכת פריטים מסוגה; עד אז היא שומרת את המקום שנקבע לה.",level1Hint:"הסרגל הראשון של כל אזור",level2Hint:"הדפים של לייב, חקירה ותשתיות, ואבטחה בהגדרות"},Ne=Q(ee("en","i18n/tab-sections","en"),{areasLabel:s.en.areasLabel,areasWhere:s.en.areasWhere,devicesLabel:s.en.devicesLabel,devicesWhere:s.en.devicesWhere,securityLabel:s.en.securityLabel,securityWhere:s.en.securityWhere,securityLiveLabel:s.en.securityLiveLabel,securityLiveWhere:s.en.securityLiveWhere,securityInvestigateLabel:s.en.securityInvestigateLabel,securityInvestigateWhere:s.en.securityInvestigateWhere,exploreLabel:s.en.exploreLabel,exploreWhere:s.en.exploreWhere,multimediaLabel:s.en.multimediaLabel,multimediaWhere:s.en.multimediaWhere,wiskeyLabel:s.en.wiskeyLabel,wiskeyWhere:s.en.wiskeyWhere,infraLabel:s.en.infraLabel,infraWhere:s.en.infraWhere,infraElectricityLabel:s.en.infraElectricityLabel,infraElectricityWhere:s.en.infraElectricityWhere,infraControlLabel:s.en.infraControlLabel,infraControlWhere:s.en.infraControlWhere,infraMeterLabel:s.en.infraMeterLabel,infraMeterWhere:s.en.infraMeterWhere,infraGeneratorLabel:s.en.infraGeneratorLabel,infraGeneratorWhere:s.en.infraGeneratorWhere,infraWaterLabel:s.en.infraWaterLabel,infraWaterWhere:s.en.infraWaterWhere,ticketsWhere:s.en.ticketsWhere,ticketsSectionLabel:s.en.ticketsSectionLabel,ticketsSectionWhere:s.en.ticketsSectionWhere,ticketsScopesLabel:s.en.ticketsScopesLabel,ticketsScopesWhere:s.en.ticketsScopesWhere,customersCardLabel:s.en.customersCardLabel,customersCardWhere:s.en.customersCardWhere,customersMatchLabel:s.en.customersMatchLabel,customersMatchWhere:s.en.customersMatchWhere,customersPlaceLabel:s.en.customersPlaceLabel,customersPlaceWhere:s.en.customersPlaceWhere,systemLabel:s.en.systemLabel,systemWhere:s.en.systemWhere,systemSecurityLabel:s.en.systemSecurityLabel,systemSecurityWhere:s.en.systemSecurityWhere,infraElectricityAccountLabel:s.en.infraElectricityAccountLabel,infraElectricityAccountWhere:s.en.infraElectricityAccountWhere,infraWaterAccountLabel:s.en.infraWaterAccountLabel,infraWaterAccountWhere:s.en.infraWaterAccountWhere,infraWaterSettingsLabel:s.en.infraWaterSettingsLabel,infraWaterSettingsWhere:s.en.infraWaterSettingsWhere,systemInfraLabel:s.en.systemInfraLabel,systemInfraWhere:s.en.systemInfraWhere}),je=Q(ee("ar","i18n/tab-sections","ar"),{areasLabel:s.ar.areasLabel,areasWhere:s.ar.areasWhere,devicesLabel:s.ar.devicesLabel,devicesWhere:s.ar.devicesWhere,securityLabel:s.ar.securityLabel,securityWhere:s.ar.securityWhere,securityLiveLabel:s.ar.securityLiveLabel,securityLiveWhere:s.ar.securityLiveWhere,securityInvestigateLabel:s.ar.securityInvestigateLabel,securityInvestigateWhere:s.ar.securityInvestigateWhere,exploreLabel:s.ar.exploreLabel,exploreWhere:s.ar.exploreWhere,multimediaLabel:s.ar.multimediaLabel,multimediaWhere:s.ar.multimediaWhere,wiskeyLabel:s.ar.wiskeyLabel,wiskeyWhere:s.ar.wiskeyWhere,infraLabel:s.ar.infraLabel,infraWhere:s.ar.infraWhere,infraElectricityLabel:s.ar.infraElectricityLabel,infraElectricityWhere:s.ar.infraElectricityWhere,infraControlLabel:s.ar.infraControlLabel,infraControlWhere:s.ar.infraControlWhere,infraMeterLabel:s.ar.infraMeterLabel,infraMeterWhere:s.ar.infraMeterWhere,infraGeneratorLabel:s.ar.infraGeneratorLabel,infraGeneratorWhere:s.ar.infraGeneratorWhere,infraWaterLabel:s.ar.infraWaterLabel,infraWaterWhere:s.ar.infraWaterWhere,ticketsWhere:s.ar.ticketsWhere,ticketsSectionLabel:s.ar.ticketsSectionLabel,ticketsSectionWhere:s.ar.ticketsSectionWhere,ticketsScopesLabel:s.ar.ticketsScopesLabel,ticketsScopesWhere:s.ar.ticketsScopesWhere,customersCardLabel:s.ar.customersCardLabel,customersCardWhere:s.ar.customersCardWhere,customersMatchLabel:s.ar.customersMatchLabel,customersMatchWhere:s.ar.customersMatchWhere,customersPlaceLabel:s.ar.customersPlaceLabel,customersPlaceWhere:s.ar.customersPlaceWhere,systemLabel:s.ar.systemLabel,systemWhere:s.ar.systemWhere,systemSecurityLabel:s.ar.systemSecurityLabel,systemSecurityWhere:s.ar.systemSecurityWhere,infraElectricityAccountLabel:s.ar.infraElectricityAccountLabel,infraElectricityAccountWhere:s.ar.infraElectricityAccountWhere,infraWaterAccountLabel:s.ar.infraWaterAccountLabel,infraWaterAccountWhere:s.ar.infraWaterAccountWhere,infraWaterSettingsLabel:s.ar.infraWaterSettingsLabel,infraWaterSettingsWhere:s.ar.infraWaterSettingsWhere,systemInfraLabel:s.ar.systemInfraLabel,systemInfraWhere:s.ar.systemInfraWhere}),Ue=Q(ee("ru","i18n/tab-sections","ru"),{areasLabel:s.ru.areasLabel,areasWhere:s.ru.areasWhere,devicesLabel:s.ru.devicesLabel,devicesWhere:s.ru.devicesWhere,securityLabel:s.ru.securityLabel,securityWhere:s.ru.securityWhere,securityLiveLabel:s.ru.securityLiveLabel,securityLiveWhere:s.ru.securityLiveWhere,securityInvestigateLabel:s.ru.securityInvestigateLabel,securityInvestigateWhere:s.ru.securityInvestigateWhere,exploreLabel:s.ru.exploreLabel,exploreWhere:s.ru.exploreWhere,multimediaLabel:s.ru.multimediaLabel,multimediaWhere:s.ru.multimediaWhere,wiskeyLabel:s.ru.wiskeyLabel,wiskeyWhere:s.ru.wiskeyWhere,infraLabel:s.ru.infraLabel,infraWhere:s.ru.infraWhere,infraElectricityLabel:s.ru.infraElectricityLabel,infraElectricityWhere:s.ru.infraElectricityWhere,infraControlLabel:s.ru.infraControlLabel,infraControlWhere:s.ru.infraControlWhere,infraMeterLabel:s.ru.infraMeterLabel,infraMeterWhere:s.ru.infraMeterWhere,infraGeneratorLabel:s.ru.infraGeneratorLabel,infraGeneratorWhere:s.ru.infraGeneratorWhere,infraWaterLabel:s.ru.infraWaterLabel,infraWaterWhere:s.ru.infraWaterWhere,ticketsWhere:s.ru.ticketsWhere,ticketsSectionLabel:s.ru.ticketsSectionLabel,ticketsSectionWhere:s.ru.ticketsSectionWhere,ticketsScopesLabel:s.ru.ticketsScopesLabel,ticketsScopesWhere:s.ru.ticketsScopesWhere,customersCardLabel:s.ru.customersCardLabel,customersCardWhere:s.ru.customersCardWhere,customersMatchLabel:s.ru.customersMatchLabel,customersMatchWhere:s.ru.customersMatchWhere,customersPlaceLabel:s.ru.customersPlaceLabel,customersPlaceWhere:s.ru.customersPlaceWhere,systemLabel:s.ru.systemLabel,systemWhere:s.ru.systemWhere,systemSecurityLabel:s.ru.systemSecurityLabel,systemSecurityWhere:s.ru.systemSecurityWhere,infraElectricityAccountLabel:s.ru.infraElectricityAccountLabel,infraElectricityAccountWhere:s.ru.infraElectricityAccountWhere,infraWaterAccountLabel:s.ru.infraWaterAccountLabel,infraWaterAccountWhere:s.ru.infraWaterAccountWhere,infraWaterSettingsLabel:s.ru.infraWaterSettingsLabel,infraWaterSettingsWhere:s.ru.infraWaterSettingsWhere,systemInfraLabel:s.ru.systemInfraLabel,systemInfraWhere:s.ru.systemInfraWhere});function Es(){return ys(["en","ar","ru"])}const Is={he:se,en:Ne,ar:je,ru:Ue},Ds=["ar","ru"];function O(e,t,i=Es()){const r=Is[i][e]??se[e]??e;return gs(r,t)}X("i18n/tab-sections",{he:se,en:Ne,ar:je,ru:Ue},Ds);var _s=Object.defineProperty,Ps=Object.getOwnPropertyDescriptor,W=(e,t,i,r)=>{for(var n=r>1?void 0:r?Ps(t,i):t,d=e.length-1,u;d>=0;d--)(u=e[d])&&(n=(r?u(t,i,n):u(n))||n);return r&&n&&_s(t,i,n),n};const C={pill:a("כמוסבה"),underline:a("פס תחתון"),"underline-compact":a("פס תחתון קומפקטי")},As={1:["pill","underline"],2:["underline-compact","underline","pill"]},P={1:"level1",2:"level2"},Cs=[{id:"a",label:a("ראשון")},{id:"b",label:a("שני")},{id:"c",label:a("שלישי")}];let L=class extends Me{constructor(){super(...arguments),this.bubbleSkin=new Te(this),this.saved={},this.draft={},this.savedStyles={},this.draftStyles={},this.savedSectionRow="hide_single",this.draftSectionRow="hide_single",this.canEdit=!1,this.loaded=!1,this.busy=!1,this.message="",this.error="",this.loadError="",this.announce="",this.dragging=null,this.onWindowMove=e=>{const t=this.dragging,i=t?De.find(n=>n.id===t.section):void 0;if(!t||!i)return;let r=0;for(const n of this.renderRoot.querySelectorAll(`li[data-sec="${t.section}"]`)){if(n.dataset.tab===t.id)continue;const d=n.getBoundingClientRect();e.clientY>d.top+d.height/2&&(r+=1)}r!==this.orderedIds(i).indexOf(t.id)&&this.move(i,t.id,r)},this.onWindowUp=()=>{this.dragging=null,this.stopDrag()}}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.stopDrag(),super.disconnectedCallback()}async load(){if(!R()){this.loaded=!0;return}try{const e=await Ge();this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Pe(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.canEdit=e.can_edit&&$s("system.configure"),this.error="",this.loadError=""}catch(e){this.loadError=m(e)}finally{this.loaded=!0}}orderedIds(e){const t=e.tabs().map(r=>r.id),i=(this.draft[e.id]?.order??[]).filter((r,n,d)=>t.includes(r)&&d.indexOf(r)===n);return[...i,...t.filter(r=>!i.includes(r))]}hiddenSet(e){return new Set((this.draft[e.id]?.hidden??[]).filter(t=>e.tabs().some(i=>i.id===t)))}isLocked(e,t){return(ms[e.id]??[]).includes(t)}commit(e,t,i){const r=e.tabs().map(p=>p.id),n=this.draft[e.id]??{order:[],hidden:[]},d=n.order.filter(p=>!r.includes(p)),u=n.hidden.filter(p=>!r.includes(p)),h=t.every((p,y)=>p===r[y]),c={...this.draft};h&&!i.size&&!d.length&&!u.length&&!n.style?delete c[e.id]:(c[e.id]={order:h&&!d.length?[]:[...t,...d],hidden:[...r.filter(p=>i.has(p)),...u]},n.style&&(c[e.id].style=n.style)),this.draft=c,this.message=""}setSectionStyle(e,t){const i={...this.draft},r=i[e.id]??{order:[],hidden:[]},{style:n,...d}=r;t?i[e.id]={...d,style:t}:d.order.length||d.hidden.length?i[e.id]=d:delete i[e.id],this.draft=i,this.message="",this.announce=t?`${e.label}: ${a("סגנון {style}",{style:C[t]})}`:`${e.label}: ${a("הסגנון לפי ברירת המחדל של הרמה")}`}setLevelStyle(e,t){const i={...this.draftStyles};t===F[P[e]]?delete i[P[e]]:i[P[e]]=t,this.draftStyles=i,this.message="",this.announce=`${a("רמה {n}",{n:e})}: ${a("סגנון {style}",{style:C[t]})}`}label(e,t){return e.tabs().find(i=>i.id===t)?.label??t}move(e,t,i,r=null){const n=this.orderedIds(e),d=n.indexOf(t),u=Math.max(0,Math.min(n.length-1,i));if(d<0||d===u)return;const h=[...n];h.splice(d,1),h.splice(u,0,t),this.commit(e,h,this.hiddenSet(e)),this.announce=a("{name} הועבר למקום {n} מתוך {total}",{name:this.label(e,t),n:u+1,total:h.length}),r&&this.updateComplete.then(()=>{const c=this.renderRoot.querySelector(`li[data-sec="${e.id}"][data-tab="${t}"]`),p=c?.querySelector(r==="handle"?".handle":`.mv[data-move="${r}"]`);(p&&p.getAttribute("aria-disabled")!=="true"?p:c?.querySelector(".handle"))?.focus()})}setVisible(e,t,i){const r=this.hiddenSet(e);i?r.delete(t):r.add(t),this.commit(e,this.orderedIds(e),r),this.announce=`${this.label(e,t)} ${i?a("מוצגת"):a("מוסתרת")}`}resetSection(e){const t={...this.draft};delete t[e.id],this.draft=t,this.message="",this.announce=`${e.label}: ${a("ברירת המחדל שוחזרה")}`}get dirty(){const e=(t,i)=>JSON.stringify([Object.keys(t).sort().map(r=>[r,t[r].order,t[r].hidden,t[r].style??null]),i.level1??null,i.level2??null]);return e(this.draft,this.draftStyles)!==e(this.saved,this.savedStyles)||this.draftSectionRow!==this.savedSectionRow}payload(){const e=this.draftStyles;return e.level1||e.level2?{...this.draft,styles:e}:{...this.draft}}async save(){this.busy=!0,this.error="";try{const e=await z({"ui.tabs":this.payload(),...this.draftSectionRow!==this.savedSectionRow?{"ui.tickets_section_row":this.draftSectionRow}:{}});E(),Ls(e.settings),this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Pe(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.message=a("הלשוניות נשמרו"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=m(e)}finally{this.busy=!1}}discard(){this.draft=structuredClone(this.saved),this.draftStyles={...this.savedStyles},this.draftSectionRow=this.savedSectionRow,this.message="",this.error=""}onPointerDown(e,t,i){e.button!==0||!this.canEdit||(e.preventDefault(),this.dragging={section:t.id,id:i},window.addEventListener("pointermove",this.onWindowMove),window.addEventListener("pointerup",this.onWindowUp),window.addEventListener("pointercancel",this.onWindowUp))}stopDrag(){window.removeEventListener("pointermove",this.onWindowMove),window.removeEventListener("pointerup",this.onWindowUp),window.removeEventListener("pointercancel",this.onWindowUp)}onHandleKey(e,t,i){const r=this.orderedIds(t),n=r.indexOf(i),d=e.key==="ArrowUp"?n-1:e.key==="ArrowDown"?n+1:e.key==="Home"?0:e.key==="End"?r.length-1:null;d===null||!this.canEdit||(e.preventDefault(),this.move(t,i,d,"handle"))}renderStyleDefaults(){const e=(t,i,r)=>{const n=this.draftStyles[P[t]]??F[P[t]];return o`<div class="srow" data-style-level=${t}>
        <span class="lbl">${i}<span class="muted">${r}</span></span>
        <span class="ctl">
          <sw-field><select data-style-default=${t} aria-label=${i} ?disabled=${!this.canEdit} @change=${d=>this.setLevelStyle(t,d.target.value)}>
            ${As[t].map(d=>o`<option value=${d} ?selected=${d===n}>${C[d]}${d===F[P[t]]?` ${a("(ברירת מחדל)")}`:""}</option>`)}
          </select></sw-field>
          <sw-tabs class="preview" .items=${Cs} active="a" .variant=${n} data-style-preview=${t}></sw-tabs>
        </span>
      </div>`};return o`<sw-card heading=${a("סגנון סרגל")} subheading=${a("איך נראים סרגלי הלשוניות; אפשר לקבוע סגנון אחר לכל מקטע בכרטיס שלו")} data-tabs-styles>
      ${e(1,a("רמה 1: הסרגל הראשון של האזור"),O("level1Hint"))}
      ${e(2,a("רמה 2: תת־לשוניות"),O("level2Hint"))}
    </sw-card>`}renderSectionRowSetting(){const e=this.draftSectionRow;return o`<div class="srow" data-tickets-section-row>
      <span class="lbl">${O("ticketsSingleRowLabel")}<span class="muted">${O("ticketsSingleRowHint")}</span></span>
      <span class="ctl">
        <sw-field><select data-tickets-section-row-select aria-label=${O("ticketsSingleRowLabel")} ?disabled=${!this.canEdit} @change=${t=>{this.draftSectionRow=Y(t.target.value),this.message=""}}>
          <option value="hide_single" ?selected=${e==="hide_single"}>${O("ticketsSingleRowHide")}</option>
          <option value="always" ?selected=${e==="always"}>${O("ticketsSingleRowShow")}</option>
        </select></sw-field>
      </span>
    </div>`}renderSection(e){const t=this.orderedIds(e),i=this.hiddenSet(e),r=t.filter(h=>!i.has(h)).length,n=t.length,d=!!this.draft[e.id],u=this.draft[e.id]?.style??"";return o`<sw-card heading=${e.label} subheading=${e.where} data-tabs-section=${e.id}>
      ${e.bar===!1?$:o`<div class="srow" data-style-row=${e.id}>
            <span class="lbl">${a("סגנון סרגל")}<span class="muted">${a("רמה {n}",{n:e.level})}</span></span>
            <span class="ctl">
              <sw-field><select data-style-section=${e.id} aria-label=${`${a("סגנון סרגל")}: ${e.label}`} ?disabled=${!this.canEdit} @change=${h=>this.setSectionStyle(e,h.target.value)}>
                <option value="" ?selected=${u===""}>${e.look?`${C[e.look]} ${a("(ברירת מחדל)")}`:a("לפי ברירת המחדל של הרמה")}</option>
                ${["pill","underline","underline-compact"].filter(h=>h!==e.look).map(h=>o`<option value=${h} ?selected=${u===h}>${C[h]}</option>`)}
              </select></sw-field>
            </span>
          </div>`}
      ${e.id==="tickets"?this.renderSectionRowSetting():$}
      <ol aria-label=${a("הלשוניות של {name} לפי הסדר",{name:e.label})}>
        ${Ws(t,h=>h,(h,c)=>{const p=this.label(e,h),y=i.has(h),l=this.isLocked(e,h),b=l||!y&&r<=1;return o`<li data-sec=${e.id} data-tab=${h} class=${`${this.dragging?.id===h&&this.dragging.section===e.id?"dragging":""} ${y?"off":""}`}>
              <button type="button" class="handle" data-drag=${h} ?disabled=${!this.canEdit} aria-label=${a("גרור את {name}",{name:p})} aria-roledescription=${a("ידית גרירה")}
                @pointerdown=${S=>this.onPointerDown(S,e,h)} @keydown=${S=>this.onHandleKey(S,e,h)}><sw-icon name="grip" size=${20}></sw-icon></button>
              <span class="name">${p}${l?o`<sw-icon class="lock" name="lock" size=${13} title=${e.id==="system"?a("הדרך חזרה לעורך הזה: אי אפשר להסתיר"):a("המסך לא עובד בלי הלשונית הזו: אי אפשר להסתיר")}></sw-icon>`:$}</span>
              <button type="button" class="mv" data-move="up" aria-label=${a("הזז למעלה: {name}",{name:p})} aria-disabled=${!this.canEdit||c===0?"true":"false"} @click=${()=>this.canEdit&&c>0&&this.move(e,h,c-1,"up")}><sw-icon name="arrowUp" size=${18}></sw-icon></button>
              <button type="button" class="mv" data-move="down" aria-label=${a("הזז למטה: {name}",{name:p})} aria-disabled=${!this.canEdit||c===n-1?"true":"false"} @click=${()=>this.canEdit&&c<n-1&&this.move(e,h,c+1,"down")}><sw-icon name="arrowDown" size=${18}></sw-icon></button>
              <sw-toggle data-visible=${h} .checked=${!y} ?disabled=${!this.canEdit||b} label=${a("הצגת {name}",{name:p})} labelHidden @change=${S=>this.setVisible(e,h,S.detail.checked)}></sw-toggle>
            </li>`})}
      </ol>
      ${e.id==="wiskey"?o`<div class="muted note">${a("רשימת הלשוניות נלקחת מ־WisKey; לשונית שעוד לא נטענה בדפדפן הזה שומרת את ההגדרה שלה.")}</div>`:$}
      ${e.offered?o`<div class="muted note" data-tabs-offered=${e.id}>${O("noteOffered")}</div>`:$}
      <div class="foot">
        <button type="button" class="link" data-tabs-reset=${e.id} ?disabled=${!this.canEdit||!d} @click=${()=>this.resetSection(e)}>${a("אפס לברירת המחדל")}</button>
      </div>
    </sw-card>`}render(){if(!this.loaded)return o`<sw-state-panel state="loading"></sw-state-panel>`;const e=R();return o`<div class="sections" data-tabs-config>
      <p class="intro">${a("בחרו אילו לשוניות מוצגות בכל אזור ובאיזה סדר. השינוי חל על כל המשתמשים והלשונית הראשונה המוצגת היא זו שהאזור נפתח עליה. הסדר של הניווט הראשי הוא ברירת המחדל: כל משתמש יכול לסדר אותו לעצמו. הסתרת לשונית אינה מבטלת הרשאות והכתובת שלה ממשיכה לעבוד למי שמורשה; בכל אזור נשארת לפחות לשונית אחת.")}</p>
      <div class="group" data-tabs-group="display"><h3 class="grouplabel">${a("תצוגה")}</h3><span class="muted"><sw-icon name="check" size=${13}></sw-icon>${a("כל בחירה כאן נשמרת מיד")}</span></div>
      <system-tabs-mode></system-tabs-mode>
      <div class="group" data-tabs-group="sections"><h3 class="grouplabel">${a("הלשוניות של כל אזור")}</h3><span class="muted">${a('השינויים כאן נשמרים בכפתור "שמור" שבתחתית')}</span></div>
      ${this.loadError?o`<sw-state-panel state="error" heading=${a("לא ניתן לטעון את הגדרות הלשוניות")} hint=${this.loadError} actionLabel=${a("נסה שוב")} data-tabs-load-error @action=${()=>void this.load()}></sw-state-panel>`:o`${this.renderStyleDefaults()}
      ${De.filter(t=>!t.available||t.available()).map(t=>this.renderSection(t))}`}
      ${this.loadError?$:o`<div class="savebar">
        ${this.message?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:$}
        ${this.error?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:$}
        ${e?this.canEdit?!this.message&&!this.error?o`<span class="dirty">${this.dirty?a("יש שינויים שלא נשמרו."):a("הכול שמור.")}</span>`:$:o`<span class="muted">${a("נדרשת הרשאת מנהל מערכת.")}</span>`:o`<span class="muted">${a("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`}
        <span class="grow"></span>
        <sw-button variant="ghost" data-tabs-discard ?disabled=${!this.dirty||this.busy} @click=${()=>this.discard()}>${a("בטל שינויים")}</sw-button>
        <sw-button variant="primary" icon="check" data-tabs-save ?disabled=${!this.canEdit||!this.dirty||this.busy||!e} @click=${()=>void this.save()}>${a("שמור")}</sw-button>
      </div>`}
      <span class="sr" role="status" aria-live="polite" data-tabs-announce>${this.announce}</span>
    </div>`}};L.styles=[xs,qe`
    /* TABSMODE-POLISH-2331: the page reads as two groups - how tabs look (saved at once) and which tabs each area shows (saved
       with the bar below) - each with its group heading and a line that says how it saves */
    .intro {
      margin: 0;
      max-inline-size: 72ch;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.55;
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 2px;
      margin-block-start: var(--sw-s-2);
    }
    .group .grouplabel {
      margin: 0;
    }
    .group .muted {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .note {
      margin-block-start: var(--sw-s-2);
    }
    ol {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    li {
      display: flex;
      align-items: center;
      gap: 6px;
      min-block-size: 48px;
      padding: 2px 6px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease), border-color var(--sw-t-fast) var(--sw-ease);
    }
    li.dragging {
      border-color: var(--sw-accent);
      box-shadow: var(--sw-shadow-2);
      transform: scale(1.01);
      position: relative;
      z-index: 1;
    }
    li.off {
      border-style: dashed;
      background: transparent;
    }
    li.off .name {
      color: var(--sw-text-3);
      text-decoration: line-through;
    }
    @media (hover: hover) and (pointer: fine) {
      li:hover:not(.dragging) {
        border-color: var(--sw-border-strong);
      }
    }
    .handle,
    .mv {
      all: unset;
      display: grid;
      place-items: center;
      inline-size: 40px;
      block-size: 40px;
      border-radius: var(--sw-r-sm);
      color: var(--sw-text-3);
      flex: none;
    }
    .handle {
      cursor: grab;
      touch-action: none;
    }
    .handle:active {
      cursor: grabbing;
    }
    .mv {
      color: var(--sw-text-2);
      cursor: pointer;
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color), color var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .mv:active:not([aria-disabled='true']) {
      transform: scale(var(--sw-press-scale));
    }
    @media (hover: hover) and (pointer: fine) {
      .mv:hover:not([aria-disabled='true']) {
        background: var(--sw-surface-3);
        color: var(--sw-text);
      }
    }
    /* a finger gets the full touch target on the reorder keys (TOUCH_TARGET_PX) */
    @media (pointer: coarse) {
      .handle,
      .mv {
        inline-size: 44px;
        block-size: 44px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      li,
      .mv {
        transition-duration: 0ms;
      }
    }
    .mv[aria-disabled='true'] {
      opacity: 0.3;
      cursor: default;
    }
    .handle:focus-visible,
    .mv:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: -2px;
    }
    .name {
      flex: 1;
      min-inline-size: 0;
      font-weight: var(--sw-fw-medium);
      font-size: var(--sw-fs-md);
      overflow-wrap: anywhere;
    }
    .name .lock {
      color: var(--sw-text-3);
      vertical-align: middle;
      margin-inline-start: 6px;
    }
    /* a setting row of a section card is a well (the settings ladder), like every .row of the settings pages */
    .srow {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: var(--sw-s-3);
      padding: 12px 14px;
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      margin-block-end: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
    }
    .srow .lbl {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
      font-size: var(--sw-fs-base);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    .srow + ol {
      margin-block-start: var(--sw-s-3);
    }
    :host([data-skin='bubble']) .srow {
      padding: 8px 0;
      border-radius: 0;
      background: transparent;
      border-block-end: 1px solid var(--sw-border);
    }
    .srow .ctl {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
      min-inline-size: 0;
      max-inline-size: 100%;
    }
    .srow select {
      min-block-size: 40px;
      max-inline-size: 100%;
      padding: 0 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      cursor: pointer;
    }
    .srow select:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .srow select:disabled {
      opacity: var(--sw-disabled-opacity);
      cursor: default;
    }
    @media (pointer: coarse) {
      .srow select {
        min-block-size: 44px;
      }
    }
    @media (max-width: 767px) {
      .srow {
        flex-direction: column;
        align-items: stretch;
      }
      .srow .ctl {
        align-items: stretch;
      }
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      margin-block-start: 10px;
    }
    .foot .grow {
      flex: 1;
    }
    button.link {
      all: unset;
      box-sizing: border-box;
      min-block-size: 40px;
      padding: 0 4px;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
    }
    button.link:hover {
      text-decoration: underline;
    }
    button.link:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
      border-radius: var(--sw-r-2xs);
    }
    button.link[disabled] {
      opacity: 0.5;
      cursor: default;
      text-decoration: none;
    }
  `,He];W([w()],L.prototype,"saved",2);W([w()],L.prototype,"draft",2);W([w()],L.prototype,"savedStyles",2);W([w()],L.prototype,"draftStyles",2);W([w()],L.prototype,"savedSectionRow",2);W([w()],L.prototype,"draftSectionRow",2);W([w()],L.prototype,"canEdit",2);W([w()],L.prototype,"loaded",2);W([w()],L.prototype,"busy",2);W([w()],L.prototype,"message",2);W([w()],L.prototype,"error",2);W([w()],L.prototype,"loadError",2);W([w()],L.prototype,"announce",2);W([w()],L.prototype,"dragging",2);L=W([Be("system-tabs-config")],L);
