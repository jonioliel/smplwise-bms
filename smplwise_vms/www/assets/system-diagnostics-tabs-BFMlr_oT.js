import{bk as X,jz as Ve,n as Ce,o as w,a as Te,K as Me,pS as te,pT as ae,pU as ie,pV as re,pW as ne,pX as le,pY as oe,pZ as de,p_ as ce,p$ as he,q0 as pe,q1 as ue,q2 as we,q3 as be,q4 as ve,q5 as fe,q6 as ge,q7 as ye,q8 as N,q9 as Ke,O as R,eh as Ge,qa as k,b as o,A as $,iq as z,dV as E,z as m,qb as Ye,qc as Ze,qd as T,qe as _,qf as x,qg as Fe,qh as $e,qi as Je,qj as me,qk as Xe,ql as Qe,qm as es,qn as ss,qo as Le,qp as ts,qq as M,qr as as,qs as We,qt as q,qu as is,qv as G,qw as j,qx as rs,qy as U,qz as V,qA as ns,qB as ls,qC as os,qD as ds,qE as Se,qF as xe,qG as ke,qH as Oe,qI as ze,qJ as cs,qK as Ee,qL as Ie,qM as K,qN as hs,qO as ps,qP as us,qQ as ws,qR as bs,qS as vs,qT as fs,q as Be,qU as t,bJ as Q,bi as ee,bh as gs,bj as ys,qV as De,qW as _e,qX as Ae,qY as Y,W as $s,qZ as ms,q_ as Ls,d2 as Ws,q$ as Z}from"./index-BaZ-K5CK.js";import{b as He}from"./bubble-chrome-aDJzch-z.js";import{t as a}from"./system-b-CaBhXVDO.js";import{T as Ss}from"./toast-controller-BPX0Tkjm.js";import{s as xs}from"./settings-J98F8Kih.js";import"./sw-logo-art-PLtEZJxU.js";const B={he:{title:"מיקום התפריט הנפתח בכותרת",sub:"במסך רחב (מ־1100 פיקסלים). במסך צר התפריט תמיד בשורה משלו מעל הכותרת. ברירת המחדל: בתחילת שורת הכותרת, לפני הכותרת (כשאין בה מקום לכותרת - בשורה משלו)",inst:"ברירת המחדל של ההתקנה",own:"ההעדפה שלי",follow:"לפי ההתקנה (כרגע: {v})",active:"מה פעיל אצלי עכשיו:",saved:"ברירת המחדל נשמרה",savedOwn:"ההעדפה נשמרה",places:{1:"בשורה משלו מעל הכותרת",2:"בקצה הרחוק של שורת הכותרת",3:"מיד אחרי הכותרת",4:"בתחילת שורת הכותרת, לפני הכותרת"}},en:{title:"Header dropdown placement",sub:"On a wide screen (1100 px and up). On a narrow screen the dropdown always has its own row above the title. Default: start of the title row, before the title (its own row when the title has no room there)",inst:"Installation default",own:"My preference",follow:"Follow the installation (now: {v})",active:"Active for me now:",saved:"Default saved",savedOwn:"Preference saved",places:{1:"Own row above the title",2:"Far end of the title row",3:"Right after the title",4:"Start of the title row, before the title"}}};function F(){let e="he";try{e=document.documentElement.lang||"he"}catch{}return e.toLowerCase().startsWith("en")?B.en:B.he}X("screens/tabs-place-strings",{he:B.he,en:B.en});const H={he:{title:"ניווט בהגדרות בטלפון",options:{tabs:"שורת לשוניות",dropdown:"תפריט נפתח"},saved:"ההעדפה נשמרה"},en:{title:"Settings navigation on phones",options:{tabs:"Tab row",dropdown:"Dropdown"},saved:"Preference saved"},ar:{title:"التنقل في الإعدادات على الهاتف",options:{tabs:"شريط علامات التبويب",dropdown:"قائمة منسدلة"},saved:"تم حفظ التفضيل"},ru:{title:"Навигация по настройкам на телефоне",options:{tabs:"Строка вкладок",dropdown:"Выпадающий список"},saved:"Настройка сохранена"}};function qe(e){let s=e;if(s===void 0)try{s=document.documentElement.lang||"he"}catch{s="he"}const i=s.toLowerCase().slice(0,2);return i==="en"||i==="ar"||i==="ru"?H[i]:H.he}X("screens/settings-nav-strings",{he:H.he,en:H.en});var ks=Object.defineProperty,Os=Object.getOwnPropertyDescriptor,g=(e,s,i,r)=>{for(var n=r>1?void 0:r?Os(s,i):s,d=e.length-1,u;d>=0;d--)(u=e[d])&&(n=(r?u(s,i,n):u(n))||n);return r&&n&&ks(s,i,n),n};const Pe={"own-group":a("ההעדפה שלי לקבוצה"),own:a("ההעדפה שלי"),"installation-group":a("ברירת המחדל לקבוצה"),installation:a("ברירת המחדל של ההתקנה")},Re=[{id:"a",label:a("ראשון"),count:4},{id:"b",label:a("שני")},{id:"c",label:a("שלישי")}],J=[{id:"a",label:a("סלון"),count:6},{id:"b",label:a("מטבח")},{id:"c",label:a("חדר שינה")},{id:"d",label:a("משרד"),alert:!0},{id:"e",label:a("מרפסת")},{id:"f",label:a("חצר")}],zs=[{id:"all",label:a("כל הקומות"),icon:"home",count:14},{id:"d1",label:"",divider:!0},{id:"f0",label:a("קומת קרקע"),icon:"layers",count:6},{id:"f1",label:a("קומה ראשונה"),icon:"layers",count:5},{id:"f2",label:a("גג"),icon:"layers",count:3}];let v=class extends Te{constructor(){super(...arguments),this.bubbleSkin=new Me(this),this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=re(),this.szInst=ne(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=be(),this.seInst=ve(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=ye(),this.snOwn=N(),this.canEdit=!1,this.busy=!1,this.toaster=new Ss(this,{ms:2500}),this.scope="style",this.error=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=Ke(()=>{this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=re(),this.szInst=ne(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=be(),this.seInst=ve(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=ye(),this.snOwn=N()}),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){if(R())try{const e=await Ge();this.canEdit=e.can_edit===!0,k(e.settings)}catch{}}flash(e){this.toaster.show(e)}colhead(e,s=!1,i,r){const n=i??(e==="inst"?a("ברירת המחדל של ההתקנה"):a("ההעדפה שלי")),d=R(),u=e==="own"?o`<span class="who">${r??a("רק אצלי; גוברת על ברירת המחדל")}</span>`:d?this.canEdit?o`<span class="who">${a("לכל המשתמשים, עד שמשתמש בוחר אחרת")}</span>`:o`<span class="who" data-inst-note><sw-icon name="lock" size=${13}></sw-icon>${a("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:o`<span class="who" data-inst-note>${a("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`;return s?o`<legend class="colhead">${n}${u}</legend>`:o`<div class="colhead">${n}${u}</div>`}status(e){return o`<div class="status" aria-live="polite">${this.message&&this.scope===e?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:$}${this.error&&this.scope===e?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:$}</div>`}async saveInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.tabs_mode":e,"ui.tabs_mode_groups":s});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i),this.resync()}finally{this.busy=!1}}async saveDdInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.dd_style":e,"ui.dd_style_groups":s});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveDdOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await Ye(e,s),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveSizeInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const i=await z({"ui.dd_size":e,"ui.dd_size_groups":s});E(),k(i.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}async saveSizeOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await Ze(e,s),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i)}finally{this.busy=!1}}sizeWithGroup(e,s,i){const r={...e},n=V(i);return n?r[s]=n:delete r[s],r}sizeSelects(e,s,i,r,n,d){const u=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:$}${Oe.map(y=>o`<option value=${y} ?selected=${c===y}>${T[y]}</option>`)}`;return o`<fieldset><legend>${a("גודל התפריט הנפתח")}</legend>
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-size-global=${e} aria-label=${a("גודל תפריט נפתח: לכל הקבוצות")} ?disabled=${r} @change=${c=>n(c.target.value)}>${h(s,e==="own"?`${u} ${a("(כרגע: {value})",{value:T[this.szInst.size]})}`:null)}</select></sw-field></div>
        ${_.map(c=>o`<div class="grp" data-dd-size-group-row=${c}><span>${x[c]}</span>
            <sw-field><select data-dd-size-group=${`${e}:${c}`} aria-label=${`${x[c]}: ${a("גודל תפריט נפתח")}`} ?disabled=${r} @change=${p=>d(c,p.target.value)}>${h(i[c]??null,u)}</select></sw-field></div>`)}
      </fieldset>`}async saveDialInstallation(e,s,i){this.scope="style",this.busy=!0,this.error="";try{const r=await z({[`ui.dd_${e}`]:s,[`ui.dd_${e}_groups`]:i});E(),k(r.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(r){this.error=m(r)}finally{this.busy=!1}}async saveDialOwn(e,s,i){this.scope="style",this.busy=!0,this.error="";try{e==="ring"?await Fe($e(s),i):await Je(me(s),i),this.flash(a("ההעדפה נשמרה"))}catch(r){this.error=m(r)}finally{this.busy=!1}}dialWithGroup(e,s,i,r){const n={...e};return r(i)?n[s]=i:delete n[s],n}dialSelects(e,s,i,r,n){const d=e==="ring",u=d?bs:vs,h=f=>d?Se[f]:xe[f],c=d?$e:me,p=d?this.ringInst.ring:this.panelInst.panel,y=s==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),l=d?a("עובי הטבעת (סגנון קפסולה)"):a("רוחב התפריט הפתוח (סגנון קפסולה)"),b=(f,I)=>o`${I?o`<option value="" ?selected=${!f}>${I}</option>`:$}${u.map(D=>o`<option value=${D} ?selected=${f===D}>${h(D)}</option>`)}`,S=f=>s==="inst"?c(f)&&void this.saveDialInstallation(e,f,r):void this.saveDialOwn(e,c(f)?f:null,r),C=(f,I)=>{const D=this.dialWithGroup(r,f,I,c);s==="inst"?this.saveDialInstallation(e,i??p,D):this.saveDialOwn(e,i,D)};return o`<fieldset data-dd-dial-fieldset=${e}><legend>${l}</legend>
        ${d?o`<span class="muted">${a("טבעת דקה מאוד (1 או 1.5 פיקסל) נראית רק במסכי רטינה. חל רק על הסגנון קפסולה")}</span>`:o`<span class="muted">${a("חל רק על הסגנון קפסולה")}</span>`}
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-dial-global=${`${e}:${s}`} aria-label=${`${l}: ${a("לכל הקבוצות")}`} ?disabled=${n} @change=${f=>S(f.target.value)}>${b(i,s==="own"?`${y} ${a("(כרגע: {value})",{value:h(p)})}`:null)}</select></sw-field></div>
        ${_.map(f=>o`<div class="grp" data-dd-dial-group-row=${`${e}:${f}`}><span>${x[f]}</span>
            <sw-field><select data-dd-dial-group=${`${e}:${s}:${f}`} aria-label=${`${x[f]}: ${l}`} ?disabled=${n} @change=${I=>C(f,I.target.value)}>${b(r[f]??null,y)}</select></sw-field></div>`)}
      </fieldset>`}async savePhoneInstallation(e){this.scope="phone",this.busy=!0,this.error="";try{const s=await z({"ui.dd_phone":e});E(),k(s.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePhoneOwn(e){this.scope="phone",this.busy=!0,this.error="";try{await Xe(e),this.flash(a("ההעדפה נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePickerInstallation(e){this.scope="picker",this.busy=!0,this.error="";try{const s=await z(e);E(),k(s.settings),this.flash(a("ברירת המחדל נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePlaceInstallation(e){this.scope="place",this.busy=!0,this.error="";try{const s=await z({"ui.dd_place":e});E(),k(s.settings),this.flash(F().saved)}catch(s){this.error=m(s),this.resync()}finally{this.busy=!1}}async savePlaceOwn(e){this.scope="place",this.busy=!0,this.error="";try{await Qe(e),this.flash(F().savedOwn)}catch(s){this.error=m(s),this.resync()}finally{this.busy=!1}}async saveSettingsNav(e){this.scope="settings-nav",this.busy=!0,this.error="";try{await es(e),this.snOwn=N(),this.flash(qe().saved)}catch(s){this.error=m(s)}finally{this.busy=!1}}renderSettingsNavCard(){const e=qe(),s=this.snOwn??"tabs";return o`<sw-card heading=${e.title} data-settings-nav-card>
      <fieldset data-settings-nav-own>
        <legend class="sr">${e.title}</legend>
        <div class="tiles">${ss.map(i=>o`<label class="opt"><input type="radio" name="settings-nav-own" value=${i} data-settings-nav=${i} .checked=${s===i} ?disabled=${this.busy} @change=${()=>void this.saveSettingsNav(i)} /><span class="t">${e.options[i]}</span></label>`)}</div>
      </fieldset>
      ${this.status("settings-nav")}
    </sw-card>`}renderPlaceCard(e){const s=F();return o`<sw-card heading=${s.title} subheading=${s.sub} data-dd-place-card>
      <div class="grid">
        <div data-dd-place-installation>
          <fieldset>${this.colhead("inst",!0,s.inst)}
            ${Le.map(i=>o`<label class="opt"><input type="radio" name="dd-place-inst" value=${i} data-dd-place=${`inst:${i}`} .checked=${this.plInst===i} ?disabled=${e} @change=${()=>void this.savePlaceInstallation(i)} /><span class="t">${s.places[i]}</span></label>`)}
          </fieldset>
        </div>
        <div data-dd-place-own>
          <fieldset>${this.colhead("own",!0,s.own)}
            <label class="opt"><input type="radio" name="dd-place-own" value="" data-dd-place="own:follow" .checked=${this.plOwn===null} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(null)} /><span class="t">${s.follow.replace("{v}",s.places[this.plInst])}</span></label>
            ${Le.map(i=>o`<label class="opt"><input type="radio" name="dd-place-own" value=${i} data-dd-place=${`own:${i}`} .checked=${this.plOwn===i} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(ts(i))} /><span class="t">${s.places[i]}</span></label>`)}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-place-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${s.active}</strong> ${s.places[this.plOwn??this.plInst]}</span></div>
      ${this.status("place")}
    </sw-card>`}async savePickerOwn(e){this.scope="picker",this.busy=!0,this.error="";try{await e(),this.flash(a("ההעדפה נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}choiceRadios(e,s,i,r,n,d,u,h){const c=(p,y,l,b)=>e==="picker"?o`<input type="radio" name=${`dd-picker-${s}`} value=${p} data-dd-picker=${y} .checked=${l} ?disabled=${u} @change=${b} />`:o`<input type="radio" name=${`dd-search-${s}`} value=${p} data-dd-search=${y} .checked=${l} ?disabled=${u} @change=${b} />`;return o`${s==="own"?o`<label class="opt">${c("","own:follow",n===null,()=>h(null))}<span class="t">${a("לפי ההתקנה (כרגע: {value})",{value:r[d]})}</span></label>`:$}
    ${i.map(p=>o`<label class="opt">${c(p,`${s}:${p}`,n===p,()=>h(p))}<span class="t">${r[p]}</span></label>`)}`}ddWithGroup(e,s,i){const r={...e},n=U(i);return n?r[s]=n:delete r[s],r}ddSelects(e,s,i,r,n,d){const u=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:$}${ke.map(y=>o`<option value=${y} ?selected=${c===y}>${M[y]}</option>`)}`;return o`<fieldset><legend>${a("סגנון התפריט הנפתח")}</legend>
        <div class="grp all"><span>${a("לכל הקבוצות")}</span>
          <sw-field><select data-dd-global=${e} aria-label=${a("סגנון תפריט נפתח: לכל הקבוצות")} ?disabled=${r} @change=${c=>n(c.target.value)}>${h(s,e==="own"?`${u} ${a("(כרגע: {value})",{value:M[this.ddInst.style]})}`:null)}</select></sw-field></div>
      ${_.map(c=>o`<div class="grp" data-dd-group-row=${c}><span>${x[c]}</span>
          <sw-field><select data-dd-group=${`${e}:${c}`} aria-label=${`${x[c]}: ${a("סגנון תפריט נפתח")}`} ?disabled=${r} @change=${p=>d(c,p.target.value)}>${h(i[c]??null,u)}</select></sw-field></div>`)}</fieldset>`}async saveOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await as(e,s),this.flash(a("ההעדפה נשמרה"))}catch(i){this.error=m(i),this.resync()}finally{this.busy=!1}}async resync(){await this.updateComplete;const e=this.shadowRoot;if(!e)return;const s=(i,r)=>e.querySelectorAll(`input[name="${i}"]`).forEach(n=>n.checked=n.value===r);s("dd-place-inst",this.plInst),s("dd-place-own",this.plOwn??""),s("inst-mode",this.inst.mode),s("own-mode",this.own.mode??""),e.querySelectorAll("select[data-group]").forEach(i=>{const[r,n]=(i.dataset.group??"").split(":");i.value=(r==="inst"?this.inst.groups:this.own.groups)[n]??""})}withGroup(e,s,i){const r={...e},n=fs(i);return n?r[s]=n:delete r[s],r}modeRadios(e,s,i,r,n){return o`${i?o`<label class="opt"><input type="radio" name=${e} value="" data-mode-follow .checked=${s===null} ?disabled=${r} @change=${()=>n(null)} /><span class="t">${i}</span></label>`:$}
    ${We.map(d=>o`<label class="opt"><input type="radio" name=${e} value=${d} data-mode=${d} .checked=${s===d} ?disabled=${r} @change=${()=>n(d)} /><span class="t">${q[d]}<span class="muted">${is[d]}</span></span></label>`)}`}groupSelects(e,s,i,r){const n=e==="inst"?a("לפי ברירת המחדל הכללית"):a("לפי ההתקנה");return _.map(d=>o`<div class="grp" data-group-row=${d}><span>${x[d]}</span>
        <sw-field><select data-group=${`${e}:${d}`} aria-label=${`${x[d]}: ${a("תצוגת לשוניות")}`} ?disabled=${i} @change=${u=>r(d,u.target.value)}>
          <option value="" ?selected=${!s[d]}>${n}</option>
          ${We.map(u=>o`<option value=${u} ?selected=${s[d]===u}>${q[u]}</option>`)}
        </select></sw-field></div>`)}render(){const e=R(),s=this.own.mode??this.inst.mode,i=!this.canEdit||this.busy||!e,r=this.busy,n=this.ddOwn.style??this.ddInst.style,d=!this.canEdit||this.busy||!e,u=this.szOwn.size??this.szInst.size,h=this.ringOwn.ring??this.ringInst.ring,c=this.panelOwn.panel??this.panelInst.panel,p=o`<sw-icon name="refresh" size=${15}></sw-icon>`,y=[this.ddOwn.style||Object.keys(this.ddOwn.groups).length?o`<button type="button" class="reset" data-dd-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDdOwn(null,{})}>${p}${a("אפס את ההעדפות שלי")}</button>`:null,this.szOwn.size||Object.keys(this.szOwn.groups).length?o`<button type="button" class="reset" data-dd-size-own-reset ?disabled=${this.busy} @click=${()=>void this.saveSizeOwn(null,{})}>${p}${a("אפס את הגדלים שלי")}</button>`:null,this.ringOwn.ring||Object.keys(this.ringOwn.groups).length?o`<button type="button" class="reset" data-dd-ring-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("ring",null,{})}>${p}${a("אפס את עובי הטבעת שלי")}</button>`:null,this.panelOwn.panel||Object.keys(this.panelOwn.groups).length?o`<button type="button" class="reset" data-dd-panel-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("panel",null,{})}>${p}${a("אפס את רוחב התפריט שלי")}</button>`:null].filter(l=>l!==null);return o`<sw-card heading=${a("תצוגת לשוניות")} subheading=${a("לשוניות, משולב או תפריטים נפתחים, לכל הקבוצות או לכל קבוצה בנפרד. הניווט הראשי אינו חלק מזה")} data-tabs-mode>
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
            ${this.modeRadios("own-mode",this.own.mode,a("לפי ההתקנה (כרגע: {value})",{value:q[this.inst.mode]}),r,l=>void this.saveOwn(l,this.own.groups))}
          </fieldset>
          <fieldset><legend>${a("לפי קבוצה")}</legend>${this.groupSelects("own",this.own.groups,r,(l,b)=>void this.saveOwn(this.own.mode,this.withGroup(this.own.groups,l,b)))}</fieldset>
        </div>
      </div>
      <div class="effective" data-tabs-mode-effective>
        <strong>${a("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const b=rs(l);return o`<li data-effective-group=${l} data-mode=${b.mode} data-source=${b.source}><span>${x[l]}</span><span>${q[b.mode]}<span class="src">${Pe[b.source]}</span></span></li>`})}</ul>
        ${this.own.mode||Object.keys(this.own.groups).length?o`<div class="resets"><button type="button" class="reset" data-own-reset ?disabled=${this.busy} @click=${()=>void this.saveOwn(null,{})}><sw-icon name="refresh" size=${15}></sw-icon>${a("אפס את ההעדפות שלי")}</button></div>`:$}
      </div>
      <div class="preview" data-tabs-mode-preview=${s} aria-label=${a("תצוגה מקדימה")}>
        <p class="ph">${a("תצוגה מקדימה: {mode}",{mode:q[s]})}</p>
        <sw-tabs .items=${Re} active="a" .variant=${s==="dropdown"?"dropdown":"pill"} ?adaptive=${s==="hybrid"} dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${a("דוגמה: שלוש אפשרויות")} data-preview="3"></sw-tabs>
        <sw-tabs .items=${J} active="a" .variant=${s==="dropdown"?"dropdown":"pill"} ?adaptive=${s==="hybrid"} dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${a("דוגמה: שש אפשרויות")} data-preview="6"></sw-tabs>
        ${s==="dropdown"?o`<div class="pair" data-preview="pair"><sw-tabs block variant="dropdown" dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Re} active="a" group-label=${a("דוגמה: רמה ראשונה")}></sw-tabs><sw-tabs block variant="dropdown" dd-style=${n} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${J} active="a" group-label=${a("דוגמה: רמה שנייה")}></sw-tabs></div>`:$}
      </div>
    </sw-card>
    <sw-card heading=${a("סגנון תפריט נפתח")} subheading=${a("המראה של תפריט נפתח, לכל הקבוצות או לכל קבוצה בנפרד")} data-dd-style-card>
      <div class="grid">
        <div data-dd-style-installation>
          ${this.colhead("inst")}
          ${this.ddSelects("inst",this.ddInst.style,this.ddInst.groups,d,l=>{const b=U(l);b&&this.saveDdInstallation(b,this.ddInst.groups)},(l,b)=>void this.saveDdInstallation(this.ddInst.style,this.ddWithGroup(this.ddInst.groups,l,b)))}
          ${this.sizeSelects("inst",this.szInst.size,this.szInst.groups,d,l=>{const b=V(l);b&&this.saveSizeInstallation(b,this.szInst.groups)},(l,b)=>void this.saveSizeInstallation(this.szInst.size,this.sizeWithGroup(this.szInst.groups,l,b)))}
          ${this.dialSelects("ring","inst",this.ringInst.ring,this.ringInst.groups,d)}
          ${this.dialSelects("panel","inst",this.panelInst.panel,this.panelInst.groups,d)}
        </div>
        <div data-dd-style-own>
          ${this.colhead("own")}
          ${this.ddSelects("own",this.ddOwn.style,this.ddOwn.groups,this.busy,l=>void this.saveDdOwn(U(l),this.ddOwn.groups),(l,b)=>void this.saveDdOwn(this.ddOwn.style,this.ddWithGroup(this.ddOwn.groups,l,b)))}
          ${this.sizeSelects("own",this.szOwn.size,this.szOwn.groups,this.busy,l=>void this.saveSizeOwn(V(l),this.szOwn.groups),(l,b)=>void this.saveSizeOwn(this.szOwn.size,this.sizeWithGroup(this.szOwn.groups,l,b)))}
          ${this.dialSelects("ring","own",this.ringOwn.ring,this.ringOwn.groups,this.busy)}
          ${this.dialSelects("panel","own",this.panelOwn.panel,this.panelOwn.groups,this.busy)}
        </div>
      </div>
      <div class="effective" data-dd-style-effective>
        <strong>${a("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const b=ns(l),S=ls(l),C=os(l),f=ds(l);return o`<li data-dd-effective-group=${l} data-dd-style=${b.style} data-dd-size=${S.size} data-dd-size-source=${S.source} data-dd-ring=${C.ring} data-dd-panel=${f.panel} data-source=${b.source}><span>${x[l]}</span><span>${M[b.style]}, ${T[S.size]}${b.style==="capsule"?o`, ${Se[C.ring]}, ${xe[f.panel]}`:$}<span class="src">${Pe[b.source]}</span></span></li>`})}</ul>
        ${y.length?o`<div class="resets">${y}</div>`:$}
      </div>
      <p class="ph">${a("כל הסגנונות, בגודל הפעיל")}</p>
      <div class="styles" data-dd-style-previews>${ke.map(l=>o`<div data-dd-preview=${l} class=${l===n?"on":""}><span class="cap"><span class="muted">${M[l]}</span>${l===n?o`<span class="badge">${a("הפעיל")}</span>`:$}</span><sw-tabs variant="dropdown" dd-style=${l} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${J} active="a" group-label=${a("אבטחה")}></sw-tabs></div>`)}</div>
      <p class="ph">${a("שלושת הגדלים, בסגנון קפסולה")}</p>
      <div class="styles" data-dd-size-previews>${Oe.map(l=>o`<div data-dd-size-preview=${l} class=${l===u?"on":""}><span class="cap"><span class="muted">${T[l]}</span>${l===u?o`<span class="badge">${a("הפעיל")}</span>`:$}</span><sw-tabs variant="dropdown" dd-style="capsule" dd-size=${l} dd-ring=${h} dd-panel=${c} .items=${zs} active="all" group-label=${a("קומה")}></sw-tabs></div>`)}</div>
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
            ${this.choiceRadios("search","inst",Ie,K,this.seInst,this.seInst,d,l=>l&&void this.savePickerInstallation({"ui.dd_search":l}))}
          </fieldset>
        </div>
        <div data-dd-picker-own>
          <fieldset>${this.colhead("own",!0)}
            <div class="sub">${a("תצוגה")}</div>
            ${this.choiceRadios("picker","own",Ee,j,this.pkOwn,this.pkInst,this.busy,l=>void this.savePickerOwn(()=>hs(ps(l))))}
            <div class="sub">${a("חיפוש ברשימת המצלמות")}</div>
            ${this.choiceRadios("search","own",Ie,K,this.seOwn,this.seInst,this.busy,l=>void this.savePickerOwn(()=>us(ws(l))))}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-picker-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${a("מה פעיל אצלי עכשיו:")}</strong> ${j[this.pkOwn??this.pkInst]}, ${a("חיפוש {value}",{value:K[this.seOwn??this.seInst]})}</span></div>
      ${this.status("picker")}
    </sw-card>${this.renderPlaceCard(d)}${this.renderSettingsNavCard()}`}};v.styles=[Ce`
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
    ${Ve}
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
  `,He];g([w()],v.prototype,"inst",2);g([w()],v.prototype,"own",2);g([w()],v.prototype,"ddInst",2);g([w()],v.prototype,"ddOwn",2);g([w()],v.prototype,"szInst",2);g([w()],v.prototype,"szOwn",2);g([w()],v.prototype,"ringInst",2);g([w()],v.prototype,"ringOwn",2);g([w()],v.prototype,"panelInst",2);g([w()],v.prototype,"panelOwn",2);g([w()],v.prototype,"phInst",2);g([w()],v.prototype,"phOwn",2);g([w()],v.prototype,"pkInst",2);g([w()],v.prototype,"pkOwn",2);g([w()],v.prototype,"seInst",2);g([w()],v.prototype,"seOwn",2);g([w()],v.prototype,"plInst",2);g([w()],v.prototype,"plOwn",2);g([w()],v.prototype,"snOwn",2);g([w()],v.prototype,"canEdit",2);g([w()],v.prototype,"busy",2);g([w()],v.prototype,"scope",2);g([w()],v.prototype,"error",2);v=g([Be("system-tabs-mode")],v);const se={areasLabel:t.he.areasLabel,areasWhere:t.he.areasWhere,devicesLabel:t.he.devicesLabel,devicesWhere:t.he.devicesWhere,securityLabel:t.he.securityLabel,securityWhere:t.he.securityWhere,securityLiveLabel:t.he.securityLiveLabel,securityLiveWhere:t.he.securityLiveWhere,securityInvestigateLabel:t.he.securityInvestigateLabel,securityInvestigateWhere:t.he.securityInvestigateWhere,exploreLabel:t.he.exploreLabel,exploreWhere:t.he.exploreWhere,multimediaLabel:t.he.multimediaLabel,multimediaWhere:t.he.multimediaWhere,wiskeyLabel:t.he.wiskeyLabel,wiskeyWhere:t.he.wiskeyWhere,infraLabel:t.he.infraLabel,infraWhere:t.he.infraWhere,infraElectricityLabel:t.he.infraElectricityLabel,infraElectricityWhere:t.he.infraElectricityWhere,infraControlLabel:t.he.infraControlLabel,infraControlWhere:t.he.infraControlWhere,infraMeterLabel:t.he.infraMeterLabel,infraMeterWhere:t.he.infraMeterWhere,infraGeneratorLabel:t.he.infraGeneratorLabel,infraGeneratorWhere:t.he.infraGeneratorWhere,infraWaterLabel:t.he.infraWaterLabel,infraWaterWhere:t.he.infraWaterWhere,ticketsWhere:t.he.ticketsWhere,ticketsSectionLabel:t.he.ticketsSectionLabel,ticketsSectionWhere:t.he.ticketsSectionWhere,ticketsScopesLabel:t.he.ticketsScopesLabel,ticketsScopesWhere:t.he.ticketsScopesWhere,ticketsSingleRowLabel:"שורת המקטעים למי שרואה מקטע אחד",ticketsSingleRowHint:"שורת הדפים של המקטע מוצגת בכל מקרה",ticketsSingleRowHide:"הסתרה (ברירת מחדל)",ticketsSingleRowShow:"הצגה תמיד",systemLabel:t.he.systemLabel,systemWhere:t.he.systemWhere,systemSecurityLabel:t.he.systemSecurityLabel,systemSecurityWhere:t.he.systemSecurityWhere,infraElectricityAccountLabel:t.he.infraElectricityAccountLabel,infraElectricityAccountWhere:t.he.infraElectricityAccountWhere,infraWaterAccountLabel:t.he.infraWaterAccountLabel,infraWaterAccountWhere:t.he.infraWaterAccountWhere,infraWaterSettingsLabel:t.he.infraWaterSettingsLabel,infraWaterSettingsWhere:t.he.infraWaterSettingsWhere,systemInfraLabel:t.he.systemInfraLabel,systemInfraWhere:t.he.systemInfraWhere,noteOffered:"לשונית מוצגת רק כשיש במערכת פריטים מסוגה; עד אז היא שומרת את המקום שנקבע לה.",level1Hint:"הסרגל הראשון של כל אזור",level2Hint:"הדפים של לייב, חקירה ותשתיות, ואבטחה בהגדרות"},Ne=Q(ee("en","i18n/tab-sections","en"),{areasLabel:t.en.areasLabel,areasWhere:t.en.areasWhere,devicesLabel:t.en.devicesLabel,devicesWhere:t.en.devicesWhere,securityLabel:t.en.securityLabel,securityWhere:t.en.securityWhere,securityLiveLabel:t.en.securityLiveLabel,securityLiveWhere:t.en.securityLiveWhere,securityInvestigateLabel:t.en.securityInvestigateLabel,securityInvestigateWhere:t.en.securityInvestigateWhere,exploreLabel:t.en.exploreLabel,exploreWhere:t.en.exploreWhere,multimediaLabel:t.en.multimediaLabel,multimediaWhere:t.en.multimediaWhere,wiskeyLabel:t.en.wiskeyLabel,wiskeyWhere:t.en.wiskeyWhere,infraLabel:t.en.infraLabel,infraWhere:t.en.infraWhere,infraElectricityLabel:t.en.infraElectricityLabel,infraElectricityWhere:t.en.infraElectricityWhere,infraControlLabel:t.en.infraControlLabel,infraControlWhere:t.en.infraControlWhere,infraMeterLabel:t.en.infraMeterLabel,infraMeterWhere:t.en.infraMeterWhere,infraGeneratorLabel:t.en.infraGeneratorLabel,infraGeneratorWhere:t.en.infraGeneratorWhere,infraWaterLabel:t.en.infraWaterLabel,infraWaterWhere:t.en.infraWaterWhere,ticketsWhere:t.en.ticketsWhere,ticketsSectionLabel:t.en.ticketsSectionLabel,ticketsSectionWhere:t.en.ticketsSectionWhere,ticketsScopesLabel:t.en.ticketsScopesLabel,ticketsScopesWhere:t.en.ticketsScopesWhere,systemLabel:t.en.systemLabel,systemWhere:t.en.systemWhere,systemSecurityLabel:t.en.systemSecurityLabel,systemSecurityWhere:t.en.systemSecurityWhere,infraElectricityAccountLabel:t.en.infraElectricityAccountLabel,infraElectricityAccountWhere:t.en.infraElectricityAccountWhere,infraWaterAccountLabel:t.en.infraWaterAccountLabel,infraWaterAccountWhere:t.en.infraWaterAccountWhere,infraWaterSettingsLabel:t.en.infraWaterSettingsLabel,infraWaterSettingsWhere:t.en.infraWaterSettingsWhere,systemInfraLabel:t.en.systemInfraLabel,systemInfraWhere:t.en.systemInfraWhere}),je=Q(ee("ar","i18n/tab-sections","ar"),{areasLabel:t.ar.areasLabel,areasWhere:t.ar.areasWhere,devicesLabel:t.ar.devicesLabel,devicesWhere:t.ar.devicesWhere,securityLabel:t.ar.securityLabel,securityWhere:t.ar.securityWhere,securityLiveLabel:t.ar.securityLiveLabel,securityLiveWhere:t.ar.securityLiveWhere,securityInvestigateLabel:t.ar.securityInvestigateLabel,securityInvestigateWhere:t.ar.securityInvestigateWhere,exploreLabel:t.ar.exploreLabel,exploreWhere:t.ar.exploreWhere,multimediaLabel:t.ar.multimediaLabel,multimediaWhere:t.ar.multimediaWhere,wiskeyLabel:t.ar.wiskeyLabel,wiskeyWhere:t.ar.wiskeyWhere,infraLabel:t.ar.infraLabel,infraWhere:t.ar.infraWhere,infraElectricityLabel:t.ar.infraElectricityLabel,infraElectricityWhere:t.ar.infraElectricityWhere,infraControlLabel:t.ar.infraControlLabel,infraControlWhere:t.ar.infraControlWhere,infraMeterLabel:t.ar.infraMeterLabel,infraMeterWhere:t.ar.infraMeterWhere,infraGeneratorLabel:t.ar.infraGeneratorLabel,infraGeneratorWhere:t.ar.infraGeneratorWhere,infraWaterLabel:t.ar.infraWaterLabel,infraWaterWhere:t.ar.infraWaterWhere,ticketsWhere:t.ar.ticketsWhere,ticketsSectionLabel:t.ar.ticketsSectionLabel,ticketsSectionWhere:t.ar.ticketsSectionWhere,ticketsScopesLabel:t.ar.ticketsScopesLabel,ticketsScopesWhere:t.ar.ticketsScopesWhere,systemLabel:t.ar.systemLabel,systemWhere:t.ar.systemWhere,systemSecurityLabel:t.ar.systemSecurityLabel,systemSecurityWhere:t.ar.systemSecurityWhere,infraElectricityAccountLabel:t.ar.infraElectricityAccountLabel,infraElectricityAccountWhere:t.ar.infraElectricityAccountWhere,infraWaterAccountLabel:t.ar.infraWaterAccountLabel,infraWaterAccountWhere:t.ar.infraWaterAccountWhere,infraWaterSettingsLabel:t.ar.infraWaterSettingsLabel,infraWaterSettingsWhere:t.ar.infraWaterSettingsWhere,systemInfraLabel:t.ar.systemInfraLabel,systemInfraWhere:t.ar.systemInfraWhere}),Ue=Q(ee("ru","i18n/tab-sections","ru"),{areasLabel:t.ru.areasLabel,areasWhere:t.ru.areasWhere,devicesLabel:t.ru.devicesLabel,devicesWhere:t.ru.devicesWhere,securityLabel:t.ru.securityLabel,securityWhere:t.ru.securityWhere,securityLiveLabel:t.ru.securityLiveLabel,securityLiveWhere:t.ru.securityLiveWhere,securityInvestigateLabel:t.ru.securityInvestigateLabel,securityInvestigateWhere:t.ru.securityInvestigateWhere,exploreLabel:t.ru.exploreLabel,exploreWhere:t.ru.exploreWhere,multimediaLabel:t.ru.multimediaLabel,multimediaWhere:t.ru.multimediaWhere,wiskeyLabel:t.ru.wiskeyLabel,wiskeyWhere:t.ru.wiskeyWhere,infraLabel:t.ru.infraLabel,infraWhere:t.ru.infraWhere,infraElectricityLabel:t.ru.infraElectricityLabel,infraElectricityWhere:t.ru.infraElectricityWhere,infraControlLabel:t.ru.infraControlLabel,infraControlWhere:t.ru.infraControlWhere,infraMeterLabel:t.ru.infraMeterLabel,infraMeterWhere:t.ru.infraMeterWhere,infraGeneratorLabel:t.ru.infraGeneratorLabel,infraGeneratorWhere:t.ru.infraGeneratorWhere,infraWaterLabel:t.ru.infraWaterLabel,infraWaterWhere:t.ru.infraWaterWhere,ticketsWhere:t.ru.ticketsWhere,ticketsSectionLabel:t.ru.ticketsSectionLabel,ticketsSectionWhere:t.ru.ticketsSectionWhere,ticketsScopesLabel:t.ru.ticketsScopesLabel,ticketsScopesWhere:t.ru.ticketsScopesWhere,systemLabel:t.ru.systemLabel,systemWhere:t.ru.systemWhere,systemSecurityLabel:t.ru.systemSecurityLabel,systemSecurityWhere:t.ru.systemSecurityWhere,infraElectricityAccountLabel:t.ru.infraElectricityAccountLabel,infraElectricityAccountWhere:t.ru.infraElectricityAccountWhere,infraWaterAccountLabel:t.ru.infraWaterAccountLabel,infraWaterAccountWhere:t.ru.infraWaterAccountWhere,infraWaterSettingsLabel:t.ru.infraWaterSettingsLabel,infraWaterSettingsWhere:t.ru.infraWaterSettingsWhere,systemInfraLabel:t.ru.systemInfraLabel,systemInfraWhere:t.ru.systemInfraWhere});function Es(){return ys(["en","ar","ru"])}const Is={he:se,en:Ne,ar:je,ru:Ue},Ds=["ar","ru"];function O(e,s,i=Es()){const r=Is[i][e]??se[e]??e;return gs(r,s)}X("i18n/tab-sections",{he:se,en:Ne,ar:je,ru:Ue},Ds);var _s=Object.defineProperty,As=Object.getOwnPropertyDescriptor,W=(e,s,i,r)=>{for(var n=r>1?void 0:r?As(s,i):s,d=e.length-1,u;d>=0;d--)(u=e[d])&&(n=(r?u(s,i,n):u(n))||n);return r&&n&&_s(s,i,n),n};const P={pill:a("כמוסבה"),underline:a("פס תחתון"),"underline-compact":a("פס תחתון קומפקטי")},qs={1:["pill","underline"],2:["underline-compact","underline","pill"]},A={1:"level1",2:"level2"},Ps=[{id:"a",label:a("ראשון")},{id:"b",label:a("שני")},{id:"c",label:a("שלישי")}];let L=class extends Te{constructor(){super(...arguments),this.bubbleSkin=new Me(this),this.saved={},this.draft={},this.savedStyles={},this.draftStyles={},this.savedSectionRow="hide_single",this.draftSectionRow="hide_single",this.canEdit=!1,this.loaded=!1,this.busy=!1,this.message="",this.error="",this.loadError="",this.announce="",this.dragging=null,this.onWindowMove=e=>{const s=this.dragging,i=s?De.find(n=>n.id===s.section):void 0;if(!s||!i)return;let r=0;for(const n of this.renderRoot.querySelectorAll(`li[data-sec="${s.section}"]`)){if(n.dataset.tab===s.id)continue;const d=n.getBoundingClientRect();e.clientY>d.top+d.height/2&&(r+=1)}r!==this.orderedIds(i).indexOf(s.id)&&this.move(i,s.id,r)},this.onWindowUp=()=>{this.dragging=null,this.stopDrag()}}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.stopDrag(),super.disconnectedCallback()}async load(){if(!R()){this.loaded=!0;return}try{const e=await Ge();this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Ae(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.canEdit=e.can_edit&&$s("system.configure"),this.error="",this.loadError=""}catch(e){this.loadError=m(e)}finally{this.loaded=!0}}orderedIds(e){const s=e.tabs().map(r=>r.id),i=(this.draft[e.id]?.order??[]).filter((r,n,d)=>s.includes(r)&&d.indexOf(r)===n);return[...i,...s.filter(r=>!i.includes(r))]}hiddenSet(e){return new Set((this.draft[e.id]?.hidden??[]).filter(s=>e.tabs().some(i=>i.id===s)))}isLocked(e,s){return(ms[e.id]??[]).includes(s)}commit(e,s,i){const r=e.tabs().map(p=>p.id),n=this.draft[e.id]??{order:[],hidden:[]},d=n.order.filter(p=>!r.includes(p)),u=n.hidden.filter(p=>!r.includes(p)),h=s.every((p,y)=>p===r[y]),c={...this.draft};h&&!i.size&&!d.length&&!u.length&&!n.style?delete c[e.id]:(c[e.id]={order:h&&!d.length?[]:[...s,...d],hidden:[...r.filter(p=>i.has(p)),...u]},n.style&&(c[e.id].style=n.style)),this.draft=c,this.message=""}setSectionStyle(e,s){const i={...this.draft},r=i[e.id]??{order:[],hidden:[]},{style:n,...d}=r;s?i[e.id]={...d,style:s}:d.order.length||d.hidden.length?i[e.id]=d:delete i[e.id],this.draft=i,this.message="",this.announce=s?`${e.label}: ${a("סגנון {style}",{style:P[s]})}`:`${e.label}: ${a("הסגנון לפי ברירת המחדל של הרמה")}`}setLevelStyle(e,s){const i={...this.draftStyles};s===Z[A[e]]?delete i[A[e]]:i[A[e]]=s,this.draftStyles=i,this.message="",this.announce=`${a("רמה {n}",{n:e})}: ${a("סגנון {style}",{style:P[s]})}`}label(e,s){return e.tabs().find(i=>i.id===s)?.label??s}move(e,s,i,r=null){const n=this.orderedIds(e),d=n.indexOf(s),u=Math.max(0,Math.min(n.length-1,i));if(d<0||d===u)return;const h=[...n];h.splice(d,1),h.splice(u,0,s),this.commit(e,h,this.hiddenSet(e)),this.announce=a("{name} הועבר למקום {n} מתוך {total}",{name:this.label(e,s),n:u+1,total:h.length}),r&&this.updateComplete.then(()=>{const c=this.renderRoot.querySelector(`li[data-sec="${e.id}"][data-tab="${s}"]`),p=c?.querySelector(r==="handle"?".handle":`.mv[data-move="${r}"]`);(p&&p.getAttribute("aria-disabled")!=="true"?p:c?.querySelector(".handle"))?.focus()})}setVisible(e,s,i){const r=this.hiddenSet(e);i?r.delete(s):r.add(s),this.commit(e,this.orderedIds(e),r),this.announce=`${this.label(e,s)} ${i?a("מוצגת"):a("מוסתרת")}`}resetSection(e){const s={...this.draft};delete s[e.id],this.draft=s,this.message="",this.announce=`${e.label}: ${a("ברירת המחדל שוחזרה")}`}get dirty(){const e=(s,i)=>JSON.stringify([Object.keys(s).sort().map(r=>[r,s[r].order,s[r].hidden,s[r].style??null]),i.level1??null,i.level2??null]);return e(this.draft,this.draftStyles)!==e(this.saved,this.savedStyles)||this.draftSectionRow!==this.savedSectionRow}payload(){const e=this.draftStyles;return e.level1||e.level2?{...this.draft,styles:e}:{...this.draft}}async save(){this.busy=!0,this.error="";try{const e=await z({"ui.tabs":this.payload(),...this.draftSectionRow!==this.savedSectionRow?{"ui.tickets_section_row":this.draftSectionRow}:{}});E(),Ls(e.settings),this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Ae(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.message=a("הלשוניות נשמרו"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=m(e)}finally{this.busy=!1}}discard(){this.draft=structuredClone(this.saved),this.draftStyles={...this.savedStyles},this.draftSectionRow=this.savedSectionRow,this.message="",this.error=""}onPointerDown(e,s,i){e.button!==0||!this.canEdit||(e.preventDefault(),this.dragging={section:s.id,id:i},window.addEventListener("pointermove",this.onWindowMove),window.addEventListener("pointerup",this.onWindowUp),window.addEventListener("pointercancel",this.onWindowUp))}stopDrag(){window.removeEventListener("pointermove",this.onWindowMove),window.removeEventListener("pointerup",this.onWindowUp),window.removeEventListener("pointercancel",this.onWindowUp)}onHandleKey(e,s,i){const r=this.orderedIds(s),n=r.indexOf(i),d=e.key==="ArrowUp"?n-1:e.key==="ArrowDown"?n+1:e.key==="Home"?0:e.key==="End"?r.length-1:null;d===null||!this.canEdit||(e.preventDefault(),this.move(s,i,d,"handle"))}renderStyleDefaults(){const e=(s,i,r)=>{const n=this.draftStyles[A[s]]??Z[A[s]];return o`<div class="srow" data-style-level=${s}>
        <span class="lbl">${i}<span class="muted">${r}</span></span>
        <span class="ctl">
          <sw-field><select data-style-default=${s} aria-label=${i} ?disabled=${!this.canEdit} @change=${d=>this.setLevelStyle(s,d.target.value)}>
            ${qs[s].map(d=>o`<option value=${d} ?selected=${d===n}>${P[d]}${d===Z[A[s]]?` ${a("(ברירת מחדל)")}`:""}</option>`)}
          </select></sw-field>
          <sw-tabs class="preview" .items=${Ps} active="a" .variant=${n} data-style-preview=${s}></sw-tabs>
        </span>
      </div>`};return o`<sw-card heading=${a("סגנון סרגל")} subheading=${a("איך נראים סרגלי הלשוניות; אפשר לקבוע סגנון אחר לכל מקטע בכרטיס שלו")} data-tabs-styles>
      ${e(1,a("רמה 1: הסרגל הראשון של האזור"),O("level1Hint"))}
      ${e(2,a("רמה 2: תת־לשוניות"),O("level2Hint"))}
    </sw-card>`}renderSectionRowSetting(){const e=this.draftSectionRow;return o`<div class="srow" data-tickets-section-row>
      <span class="lbl">${O("ticketsSingleRowLabel")}<span class="muted">${O("ticketsSingleRowHint")}</span></span>
      <span class="ctl">
        <sw-field><select data-tickets-section-row-select aria-label=${O("ticketsSingleRowLabel")} ?disabled=${!this.canEdit} @change=${s=>{this.draftSectionRow=Y(s.target.value),this.message=""}}>
          <option value="hide_single" ?selected=${e==="hide_single"}>${O("ticketsSingleRowHide")}</option>
          <option value="always" ?selected=${e==="always"}>${O("ticketsSingleRowShow")}</option>
        </select></sw-field>
      </span>
    </div>`}renderSection(e){const s=this.orderedIds(e),i=this.hiddenSet(e),r=s.filter(h=>!i.has(h)).length,n=s.length,d=!!this.draft[e.id],u=this.draft[e.id]?.style??"";return o`<sw-card heading=${e.label} subheading=${e.where} data-tabs-section=${e.id}>
      ${e.bar===!1?$:o`<div class="srow" data-style-row=${e.id}>
            <span class="lbl">${a("סגנון סרגל")}<span class="muted">${a("רמה {n}",{n:e.level})}</span></span>
            <span class="ctl">
              <sw-field><select data-style-section=${e.id} aria-label=${`${a("סגנון סרגל")}: ${e.label}`} ?disabled=${!this.canEdit} @change=${h=>this.setSectionStyle(e,h.target.value)}>
                <option value="" ?selected=${u===""}>${e.look?`${P[e.look]} ${a("(ברירת מחדל)")}`:a("לפי ברירת המחדל של הרמה")}</option>
                ${["pill","underline","underline-compact"].filter(h=>h!==e.look).map(h=>o`<option value=${h} ?selected=${u===h}>${P[h]}</option>`)}
              </select></sw-field>
            </span>
          </div>`}
      ${e.id==="tickets"?this.renderSectionRowSetting():$}
      <ol aria-label=${a("הלשוניות של {name} לפי הסדר",{name:e.label})}>
        ${Ws(s,h=>h,(h,c)=>{const p=this.label(e,h),y=i.has(h),l=this.isLocked(e,h),b=l||!y&&r<=1;return o`<li data-sec=${e.id} data-tab=${h} class=${`${this.dragging?.id===h&&this.dragging.section===e.id?"dragging":""} ${y?"off":""}`}>
              <button type="button" class="handle" data-drag=${h} ?disabled=${!this.canEdit} aria-label=${a("גרור את {name}",{name:p})} aria-roledescription=${a("ידית גרירה")}
                @pointerdown=${S=>this.onPointerDown(S,e,h)} @keydown=${S=>this.onHandleKey(S,e,h)}><sw-icon name="grip" size=${20}></sw-icon></button>
              <span class="name">${p}${l?o`<sw-icon class="lock" name="lock" size=${13} title=${a("הדרך חזרה לעורך הזה: אי אפשר להסתיר")}></sw-icon>`:$}</span>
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
      ${De.filter(s=>!s.available||s.available()).map(s=>this.renderSection(s))}`}
      ${this.loadError?$:o`<div class="savebar">
        ${this.message?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:$}
        ${this.error?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:$}
        ${e?this.canEdit?!this.message&&!this.error?o`<span class="dirty">${this.dirty?a("יש שינויים שלא נשמרו."):a("הכול שמור.")}</span>`:$:o`<span class="muted">${a("נדרשת הרשאת מנהל מערכת.")}</span>`:o`<span class="muted">${a("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`}
        <span class="grow"></span>
        <sw-button variant="ghost" data-tabs-discard ?disabled=${!this.dirty||this.busy} @click=${()=>this.discard()}>${a("בטל שינויים")}</sw-button>
        <sw-button variant="primary" icon="check" data-tabs-save ?disabled=${!this.canEdit||!this.dirty||this.busy||!e} @click=${()=>void this.save()}>${a("שמור")}</sw-button>
      </div>`}
      <span class="sr" role="status" aria-live="polite" data-tabs-announce>${this.announce}</span>
    </div>`}};L.styles=[xs,Ce`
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
