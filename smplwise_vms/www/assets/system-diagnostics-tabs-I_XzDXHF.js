import{b9 as X,iP as qe,j as Ce,k as w,a as Ge,aY as Me,oF as te,oG as ae,oH as ie,oI as ne,oJ as re,oK as le,oL as oe,oM as de,oN as ce,oO as he,oP as pe,oQ as ue,oR as we,oS as ve,oT as be,oU as fe,oV as ge,oW as $e,oX as j,oY as Ve,G as T,dU as He,oZ as W,b as o,A as y,n2 as z,dw as E,q as m,o_ as Ye,o$ as Fe,p0 as C,p1 as _,p2 as L,p3 as Je,p4 as ye,p5 as Ze,p6 as me,p7 as Xe,p8 as Qe,p9 as es,pa as ss,pb as xe,pc as ts,pd as G,pe as as,pf as ke,pg as R,ph as is,pi as M,pj as U,pk as ns,pl as K,pm as q,pn as rs,po as ls,pp as os,pq as ds,pr as Se,ps as Le,pt as We,pu as Oe,pv as ze,pw as cs,px as Ee,py as Ie,pz as V,pA as hs,pB as ps,pC as us,pD as ws,pE as vs,pF as bs,pG as fs,m as Be,pH as i,by as Q,b7 as ee,b6 as gs,b8 as $s,pI as De,pJ as _e,pK as Pe,pL as Y,I as ys,pM as ms,pN as xs,cJ as ks,pO as F}from"./index-CYOD_03z.js";import{b as Ne}from"./bubble-chrome-BoN04f_J.js";import{t}from"./system-b-DwWxj_1b.js";import{T as Ss}from"./toast-controller-BPX0Tkjm.js";import{s as Ls}from"./settings-DQcTb7b8.js";import"./sw-logo-art-PLtEZJxU.js";const B={he:{title:"מיקום התפריט הנפתח בכותרת",sub:"במסך רחב (מ־1100 פיקסלים). במסך צר התפריט תמיד בשורה משלו מעל הכותרת. ברירת המחדל: בתחילת שורת הכותרת, לפני הכותרת (כשאין בה מקום לכותרת - בשורה משלו)",inst:"ברירת המחדל של ההתקנה",own:"ההעדפה שלי",follow:"לפי ההתקנה (כרגע: {v})",active:"מה פעיל אצלי עכשיו:",saved:"ברירת המחדל נשמרה",savedOwn:"ההעדפה נשמרה",places:{1:"בשורה משלו מעל הכותרת",2:"בקצה הרחוק של שורת הכותרת",3:"מיד אחרי הכותרת",4:"בתחילת שורת הכותרת, לפני הכותרת"}},en:{title:"Header dropdown placement",sub:"On a wide screen (1100 px and up). On a narrow screen the dropdown always has its own row above the title. Default: start of the title row, before the title (its own row when the title has no room there)",inst:"Installation default",own:"My preference",follow:"Follow the installation (now: {v})",active:"Active for me now:",saved:"Default saved",savedOwn:"Preference saved",places:{1:"Own row above the title",2:"Far end of the title row",3:"Right after the title",4:"Start of the title row, before the title"}}};function J(){let e="he";try{e=document.documentElement.lang||"he"}catch{}return e.toLowerCase().startsWith("en")?B.en:B.he}X("screens/tabs-place-strings",{he:B.he,en:B.en});const N={he:{title:"ניווט בהגדרות בטלפון",options:{tabs:"שורת לשוניות",dropdown:"תפריט נפתח"},saved:"ההעדפה נשמרה"},en:{title:"Settings navigation on phones",options:{tabs:"Tab row",dropdown:"Dropdown"},saved:"Preference saved"},ar:{title:"التنقل في الإعدادات على الهاتف",options:{tabs:"شريط علامات التبويب",dropdown:"قائمة منسدلة"},saved:"تم حفظ التفضيل"},ru:{title:"Навигация по настройкам на телефоне",options:{tabs:"Строка вкладок",dropdown:"Выпадающий список"},saved:"Настройка сохранена"}};function Re(e){let s=e;if(s===void 0)try{s=document.documentElement.lang||"he"}catch{s="he"}const a=s.toLowerCase().slice(0,2);return a==="en"||a==="ar"||a==="ru"?N[a]:N.he}X("screens/settings-nav-strings",{he:N.he,en:N.en});var Ws=Object.defineProperty,Os=Object.getOwnPropertyDescriptor,g=(e,s,a,n)=>{for(var r=n>1?void 0:n?Os(s,a):s,d=e.length-1,u;d>=0;d--)(u=e[d])&&(r=(n?u(s,a,r):u(r))||r);return n&&r&&Ws(s,a,r),r};const Te={"own-group":t("ההעדפה שלי לקבוצה"),own:t("ההעדפה שלי"),"installation-group":t("ברירת המחדל לקבוצה"),installation:t("ברירת המחדל של ההתקנה")},Ae=[{id:"a",label:t("ראשון"),count:4},{id:"b",label:t("שני")},{id:"c",label:t("שלישי")}],Z=[{id:"a",label:t("סלון"),count:6},{id:"b",label:t("מטבח")},{id:"c",label:t("חדר שינה")},{id:"d",label:t("משרד"),alert:!0},{id:"e",label:t("מרפסת")},{id:"f",label:t("חצר")}],zs=[{id:"all",label:t("כל הקומות"),icon:"home",count:14},{id:"d1",label:"",divider:!0},{id:"f0",label:t("קומת קרקע"),icon:"layers",count:6},{id:"f1",label:t("קומה ראשונה"),icon:"layers",count:5},{id:"f2",label:t("גג"),icon:"layers",count:3}];let b=class extends Ge{constructor(){super(...arguments),this.bubbleSkin=new Me(this),this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=ne(),this.szInst=re(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=ve(),this.seInst=be(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=$e(),this.snOwn=j(),this.canEdit=!1,this.busy=!1,this.toaster=new Ss(this,{ms:2500}),this.scope="style",this.error=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=Ve(()=>{this.inst=te(),this.own=ae(),this.ddInst=ie(),this.ddOwn=ne(),this.szInst=re(),this.szOwn=le(),this.ringInst=oe(),this.ringOwn=de(),this.panelInst=ce(),this.panelOwn=he(),this.phInst=pe(),this.phOwn=ue(),this.pkInst=we(),this.pkOwn=ve(),this.seInst=be(),this.seOwn=fe(),this.plInst=ge(),this.plOwn=$e(),this.snOwn=j()}),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){if(T())try{const e=await He();this.canEdit=e.can_edit===!0,W(e.settings)}catch{}}flash(e){this.toaster.show(e)}colhead(e,s=!1,a,n){const r=a??(e==="inst"?t("ברירת המחדל של ההתקנה"):t("ההעדפה שלי")),d=T(),u=e==="own"?o`<span class="who">${n??t("רק אצלי; גוברת על ברירת המחדל")}</span>`:d?this.canEdit?o`<span class="who">${t("לכל המשתמשים, עד שמשתמש בוחר אחרת")}</span>`:o`<span class="who" data-inst-note><sw-icon name="lock" size=${13}></sw-icon>${t("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:o`<span class="who" data-inst-note>${t("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`;return s?o`<legend class="colhead">${r}${u}</legend>`:o`<div class="colhead">${r}${u}</div>`}status(e){return o`<div class="status" aria-live="polite">${this.message&&this.scope===e?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:y}${this.error&&this.scope===e?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:y}</div>`}async saveInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const a=await z({"ui.tabs_mode":e,"ui.tabs_mode_groups":s});E(),W(a.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(a){this.error=m(a),this.resync()}finally{this.busy=!1}}async saveDdInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const a=await z({"ui.dd_style":e,"ui.dd_style_groups":s});E(),W(a.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(a){this.error=m(a)}finally{this.busy=!1}}async saveDdOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await Ye(e,s),this.flash(t("ההעדפה נשמרה"))}catch(a){this.error=m(a)}finally{this.busy=!1}}async saveSizeInstallation(e,s){this.scope="style",this.busy=!0,this.error="";try{const a=await z({"ui.dd_size":e,"ui.dd_size_groups":s});E(),W(a.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(a){this.error=m(a)}finally{this.busy=!1}}async saveSizeOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await Fe(e,s),this.flash(t("ההעדפה נשמרה"))}catch(a){this.error=m(a)}finally{this.busy=!1}}sizeWithGroup(e,s,a){const n={...e},r=q(a);return r?n[s]=r:delete n[s],n}sizeSelects(e,s,a,n,r,d){const u=e==="inst"?t("לפי ברירת המחדל הכללית"):t("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:y}${Oe.map($=>o`<option value=${$} ?selected=${c===$}>${C[$]}</option>`)}`;return o`<fieldset><legend>${t("גודל התפריט הנפתח")}</legend>
        <div class="grp all"><span>${t("לכל הקבוצות")}</span>
          <sw-field><select data-dd-size-global=${e} aria-label=${t("גודל תפריט נפתח: לכל הקבוצות")} ?disabled=${n} @change=${c=>r(c.target.value)}>${h(s,e==="own"?`${u} ${t("(כרגע: {value})",{value:C[this.szInst.size]})}`:null)}</select></sw-field></div>
        ${_.map(c=>o`<div class="grp" data-dd-size-group-row=${c}><span>${L[c]}</span>
            <sw-field><select data-dd-size-group=${`${e}:${c}`} aria-label=${`${L[c]}: ${t("גודל תפריט נפתח")}`} ?disabled=${n} @change=${p=>d(c,p.target.value)}>${h(a[c]??null,u)}</select></sw-field></div>`)}
      </fieldset>`}async saveDialInstallation(e,s,a){this.scope="style",this.busy=!0,this.error="";try{const n=await z({[`ui.dd_${e}`]:s,[`ui.dd_${e}_groups`]:a});E(),W(n.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(n){this.error=m(n)}finally{this.busy=!1}}async saveDialOwn(e,s,a){this.scope="style",this.busy=!0,this.error="";try{e==="ring"?await Je(ye(s),a):await Ze(me(s),a),this.flash(t("ההעדפה נשמרה"))}catch(n){this.error=m(n)}finally{this.busy=!1}}dialWithGroup(e,s,a,n){const r={...e};return n(a)?r[s]=a:delete r[s],r}dialSelects(e,s,a,n,r){const d=e==="ring",u=d?vs:bs,h=f=>d?Se[f]:Le[f],c=d?ye:me,p=d?this.ringInst.ring:this.panelInst.panel,$=s==="inst"?t("לפי ברירת המחדל הכללית"):t("לפי ההתקנה"),l=d?t("עובי הטבעת (סגנון קפסולה)"):t("רוחב התפריט הפתוח (סגנון קפסולה)"),v=(f,I)=>o`${I?o`<option value="" ?selected=${!f}>${I}</option>`:y}${u.map(D=>o`<option value=${D} ?selected=${f===D}>${h(D)}</option>`)}`,S=f=>s==="inst"?c(f)&&void this.saveDialInstallation(e,f,n):void this.saveDialOwn(e,c(f)?f:null,n),A=(f,I)=>{const D=this.dialWithGroup(n,f,I,c);s==="inst"?this.saveDialInstallation(e,a??p,D):this.saveDialOwn(e,a,D)};return o`<fieldset data-dd-dial-fieldset=${e}><legend>${l}</legend>
        ${d?o`<span class="muted">${t("טבעת דקה מאוד (1 או 1.5 פיקסל) נראית רק במסכי רטינה. חל רק על הסגנון קפסולה")}</span>`:o`<span class="muted">${t("חל רק על הסגנון קפסולה")}</span>`}
        <div class="grp all"><span>${t("לכל הקבוצות")}</span>
          <sw-field><select data-dd-dial-global=${`${e}:${s}`} aria-label=${`${l}: ${t("לכל הקבוצות")}`} ?disabled=${r} @change=${f=>S(f.target.value)}>${v(a,s==="own"?`${$} ${t("(כרגע: {value})",{value:h(p)})}`:null)}</select></sw-field></div>
        ${_.map(f=>o`<div class="grp" data-dd-dial-group-row=${`${e}:${f}`}><span>${L[f]}</span>
            <sw-field><select data-dd-dial-group=${`${e}:${s}:${f}`} aria-label=${`${L[f]}: ${l}`} ?disabled=${r} @change=${I=>A(f,I.target.value)}>${v(n[f]??null,$)}</select></sw-field></div>`)}
      </fieldset>`}async savePhoneInstallation(e){this.scope="phone",this.busy=!0,this.error="";try{const s=await z({"ui.dd_phone":e});E(),W(s.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePhoneOwn(e){this.scope="phone",this.busy=!0,this.error="";try{await Xe(e),this.flash(t("ההעדפה נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePickerInstallation(e){this.scope="picker",this.busy=!0,this.error="";try{const s=await z(e);E(),W(s.settings),this.flash(t("ברירת המחדל נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}async savePlaceInstallation(e){this.scope="place",this.busy=!0,this.error="";try{const s=await z({"ui.dd_place":e});E(),W(s.settings),this.flash(J().saved)}catch(s){this.error=m(s),this.resync()}finally{this.busy=!1}}async savePlaceOwn(e){this.scope="place",this.busy=!0,this.error="";try{await Qe(e),this.flash(J().savedOwn)}catch(s){this.error=m(s),this.resync()}finally{this.busy=!1}}async saveSettingsNav(e){this.scope="settings-nav",this.busy=!0,this.error="";try{await es(e),this.snOwn=j(),this.flash(Re().saved)}catch(s){this.error=m(s)}finally{this.busy=!1}}renderSettingsNavCard(){const e=Re(),s=this.snOwn??"tabs";return o`<sw-card heading=${e.title} data-settings-nav-card>
      <fieldset data-settings-nav-own>
        <legend class="sr">${e.title}</legend>
        <div class="tiles">${ss.map(a=>o`<label class="opt"><input type="radio" name="settings-nav-own" value=${a} data-settings-nav=${a} .checked=${s===a} ?disabled=${this.busy} @change=${()=>void this.saveSettingsNav(a)} /><span class="t">${e.options[a]}</span></label>`)}</div>
      </fieldset>
      ${this.status("settings-nav")}
    </sw-card>`}renderPlaceCard(e){const s=J();return o`<sw-card heading=${s.title} subheading=${s.sub} data-dd-place-card>
      <div class="grid">
        <div data-dd-place-installation>
          <fieldset>${this.colhead("inst",!0,s.inst)}
            ${xe.map(a=>o`<label class="opt"><input type="radio" name="dd-place-inst" value=${a} data-dd-place=${`inst:${a}`} .checked=${this.plInst===a} ?disabled=${e} @change=${()=>void this.savePlaceInstallation(a)} /><span class="t">${s.places[a]}</span></label>`)}
          </fieldset>
        </div>
        <div data-dd-place-own>
          <fieldset>${this.colhead("own",!0,s.own)}
            <label class="opt"><input type="radio" name="dd-place-own" value="" data-dd-place="own:follow" .checked=${this.plOwn===null} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(null)} /><span class="t">${s.follow.replace("{v}",s.places[this.plInst])}</span></label>
            ${xe.map(a=>o`<label class="opt"><input type="radio" name="dd-place-own" value=${a} data-dd-place=${`own:${a}`} .checked=${this.plOwn===a} ?disabled=${this.busy} @change=${()=>void this.savePlaceOwn(ts(a))} /><span class="t">${s.places[a]}</span></label>`)}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-place-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${s.active}</strong> ${s.places[this.plOwn??this.plInst]}</span></div>
      ${this.status("place")}
    </sw-card>`}async savePickerOwn(e){this.scope="picker",this.busy=!0,this.error="";try{await e(),this.flash(t("ההעדפה נשמרה"))}catch(s){this.error=m(s)}finally{this.busy=!1}}choiceRadios(e,s,a,n,r,d,u,h){const c=(p,$,l,v)=>e==="picker"?o`<input type="radio" name=${`dd-picker-${s}`} value=${p} data-dd-picker=${$} .checked=${l} ?disabled=${u} @change=${v} />`:o`<input type="radio" name=${`dd-search-${s}`} value=${p} data-dd-search=${$} .checked=${l} ?disabled=${u} @change=${v} />`;return o`${s==="own"?o`<label class="opt">${c("","own:follow",r===null,()=>h(null))}<span class="t">${t("לפי ההתקנה (כרגע: {value})",{value:n[d]})}</span></label>`:y}
    ${a.map(p=>o`<label class="opt">${c(p,`${s}:${p}`,r===p,()=>h(p))}<span class="t">${n[p]}</span></label>`)}`}ddWithGroup(e,s,a){const n={...e},r=K(a);return r?n[s]=r:delete n[s],n}ddSelects(e,s,a,n,r,d){const u=e==="inst"?t("לפי ברירת המחדל הכללית"):t("לפי ההתקנה"),h=(c,p)=>o`${p?o`<option value="" ?selected=${!c}>${p}</option>`:y}${We.map($=>o`<option value=${$} ?selected=${c===$}>${G[$]}</option>`)}`;return o`<fieldset><legend>${t("סגנון התפריט הנפתח")}</legend>
        <div class="grp all"><span>${t("לכל הקבוצות")}</span>
          <sw-field><select data-dd-global=${e} aria-label=${t("סגנון תפריט נפתח: לכל הקבוצות")} ?disabled=${n} @change=${c=>r(c.target.value)}>${h(s,e==="own"?`${u} ${t("(כרגע: {value})",{value:G[this.ddInst.style]})}`:null)}</select></sw-field></div>
      ${_.map(c=>o`<div class="grp" data-dd-group-row=${c}><span>${L[c]}</span>
          <sw-field><select data-dd-group=${`${e}:${c}`} aria-label=${`${L[c]}: ${t("סגנון תפריט נפתח")}`} ?disabled=${n} @change=${p=>d(c,p.target.value)}>${h(a[c]??null,u)}</select></sw-field></div>`)}</fieldset>`}async saveOwn(e,s){this.scope="style",this.busy=!0,this.error="";try{await as(e,s),this.flash(t("ההעדפה נשמרה"))}catch(a){this.error=m(a),this.resync()}finally{this.busy=!1}}async resync(){await this.updateComplete;const e=this.shadowRoot;if(!e)return;const s=(a,n)=>e.querySelectorAll(`input[name="${a}"]`).forEach(r=>r.checked=r.value===n);s("dd-place-inst",this.plInst),s("dd-place-own",this.plOwn??""),s("inst-mode",this.inst.mode),s("own-mode",this.own.mode??""),e.querySelectorAll("select[data-group]").forEach(a=>{const[n,r]=(a.dataset.group??"").split(":");a.value=(n==="inst"?this.inst.groups:this.own.groups)[r]??""})}withGroup(e,s,a){const n={...e},r=fs(a);return r?n[s]=r:delete n[s],n}modeRadios(e,s,a,n,r){return o`${a?o`<label class="opt"><input type="radio" name=${e} value="" data-mode-follow .checked=${s===null} ?disabled=${n} @change=${()=>r(null)} /><span class="t">${a}</span></label>`:y}
    ${ke.map(d=>o`<label class="opt"><input type="radio" name=${e} value=${d} data-mode=${d} .checked=${s===d} ?disabled=${n} @change=${()=>r(d)} /><span class="t">${R[d]}<span class="muted">${is[d]}</span></span></label>`)}`}groupSelects(e,s,a,n){const r=e==="inst"?t("לפי ברירת המחדל הכללית"):t("לפי ההתקנה");return _.map(d=>o`<div class="grp" data-group-row=${d}><span>${L[d]}</span>
        <sw-field><select data-group=${`${e}:${d}`} aria-label=${`${L[d]}: ${t("תצוגת לשוניות")}`} ?disabled=${a} @change=${u=>n(d,u.target.value)}>
          <option value="" ?selected=${!s[d]}>${r}</option>
          ${ke.map(u=>o`<option value=${u} ?selected=${s[d]===u}>${R[u]}</option>`)}
        </select></sw-field></div>`)}render(){const e=T(),s=this.own.mode??this.inst.mode,a=!this.canEdit||this.busy||!e,n=this.busy,r=this.ddOwn.style??this.ddInst.style,d=!this.canEdit||this.busy||!e,u=this.szOwn.size??this.szInst.size,h=this.ringOwn.ring??this.ringInst.ring,c=this.panelOwn.panel??this.panelInst.panel,p=o`<sw-icon name="refresh" size=${15}></sw-icon>`,$=[this.ddOwn.style||Object.keys(this.ddOwn.groups).length?o`<button type="button" class="reset" data-dd-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDdOwn(null,{})}>${p}${t("אפס את ההעדפות שלי")}</button>`:null,this.szOwn.size||Object.keys(this.szOwn.groups).length?o`<button type="button" class="reset" data-dd-size-own-reset ?disabled=${this.busy} @click=${()=>void this.saveSizeOwn(null,{})}>${p}${t("אפס את הגדלים שלי")}</button>`:null,this.ringOwn.ring||Object.keys(this.ringOwn.groups).length?o`<button type="button" class="reset" data-dd-ring-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("ring",null,{})}>${p}${t("אפס את עובי הטבעת שלי")}</button>`:null,this.panelOwn.panel||Object.keys(this.panelOwn.groups).length?o`<button type="button" class="reset" data-dd-panel-own-reset ?disabled=${this.busy} @click=${()=>void this.saveDialOwn("panel",null,{})}>${p}${t("אפס את רוחב התפריט שלי")}</button>`:null].filter(l=>l!==null);return o`<sw-card heading=${t("תצוגת לשוניות")} subheading=${t("לשוניות, משולב או תפריטים נפתחים, לכל הקבוצות או לכל קבוצה בנפרד. הניווט הראשי אינו חלק מזה")} data-tabs-mode>
      <div class="grid">
        <div data-tabs-mode-installation>
          ${this.colhead("inst")}
          <fieldset><legend>${t("לכל הקבוצות")}</legend>
            ${this.modeRadios("inst-mode",this.inst.mode,null,a,l=>l&&void this.saveInstallation(l,this.inst.groups))}
          </fieldset>
          <fieldset><legend>${t("לפי קבוצה")}</legend>${this.groupSelects("inst",this.inst.groups,a,(l,v)=>void this.saveInstallation(this.inst.mode,this.withGroup(this.inst.groups,l,v)))}</fieldset>
        </div>
        <div data-tabs-mode-own>
          ${this.colhead("own")}
          <fieldset><legend>${t("לכל הקבוצות")}</legend>
            ${this.modeRadios("own-mode",this.own.mode,t("לפי ההתקנה (כרגע: {value})",{value:R[this.inst.mode]}),n,l=>void this.saveOwn(l,this.own.groups))}
          </fieldset>
          <fieldset><legend>${t("לפי קבוצה")}</legend>${this.groupSelects("own",this.own.groups,n,(l,v)=>void this.saveOwn(this.own.mode,this.withGroup(this.own.groups,l,v)))}</fieldset>
        </div>
      </div>
      <div class="effective" data-tabs-mode-effective>
        <strong>${t("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const v=ns(l);return o`<li data-effective-group=${l} data-mode=${v.mode} data-source=${v.source}><span>${L[l]}</span><span>${R[v.mode]}<span class="src">${Te[v.source]}</span></span></li>`})}</ul>
        ${this.own.mode||Object.keys(this.own.groups).length?o`<div class="resets"><button type="button" class="reset" data-own-reset ?disabled=${this.busy} @click=${()=>void this.saveOwn(null,{})}><sw-icon name="refresh" size=${15}></sw-icon>${t("אפס את ההעדפות שלי")}</button></div>`:y}
      </div>
      <div class="preview" data-tabs-mode-preview=${s} aria-label=${t("תצוגה מקדימה")}>
        <p class="ph">${t("תצוגה מקדימה: {mode}",{mode:R[s]})}</p>
        <sw-tabs .items=${Ae} active="a" .variant=${s==="dropdown"?"dropdown":"pill"} ?adaptive=${s==="hybrid"} dd-style=${r} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${t("דוגמה: שלוש אפשרויות")} data-preview="3"></sw-tabs>
        <sw-tabs .items=${Z} active="a" .variant=${s==="dropdown"?"dropdown":"pill"} ?adaptive=${s==="hybrid"} dd-style=${r} dd-size=${u} dd-ring=${h} dd-panel=${c} group-label=${t("דוגמה: שש אפשרויות")} data-preview="6"></sw-tabs>
        ${s==="dropdown"?o`<div class="pair" data-preview="pair"><sw-tabs block variant="dropdown" dd-style=${r} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Ae} active="a" group-label=${t("דוגמה: רמה ראשונה")}></sw-tabs><sw-tabs block variant="dropdown" dd-style=${r} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Z} active="a" group-label=${t("דוגמה: רמה שנייה")}></sw-tabs></div>`:y}
      </div>
    </sw-card>
    <sw-card heading=${t("סגנון תפריט נפתח")} subheading=${t("המראה של תפריט נפתח, לכל הקבוצות או לכל קבוצה בנפרד")} data-dd-style-card>
      <div class="grid">
        <div data-dd-style-installation>
          ${this.colhead("inst")}
          ${this.ddSelects("inst",this.ddInst.style,this.ddInst.groups,d,l=>{const v=K(l);v&&this.saveDdInstallation(v,this.ddInst.groups)},(l,v)=>void this.saveDdInstallation(this.ddInst.style,this.ddWithGroup(this.ddInst.groups,l,v)))}
          ${this.sizeSelects("inst",this.szInst.size,this.szInst.groups,d,l=>{const v=q(l);v&&this.saveSizeInstallation(v,this.szInst.groups)},(l,v)=>void this.saveSizeInstallation(this.szInst.size,this.sizeWithGroup(this.szInst.groups,l,v)))}
          ${this.dialSelects("ring","inst",this.ringInst.ring,this.ringInst.groups,d)}
          ${this.dialSelects("panel","inst",this.panelInst.panel,this.panelInst.groups,d)}
        </div>
        <div data-dd-style-own>
          ${this.colhead("own")}
          ${this.ddSelects("own",this.ddOwn.style,this.ddOwn.groups,this.busy,l=>void this.saveDdOwn(K(l),this.ddOwn.groups),(l,v)=>void this.saveDdOwn(this.ddOwn.style,this.ddWithGroup(this.ddOwn.groups,l,v)))}
          ${this.sizeSelects("own",this.szOwn.size,this.szOwn.groups,this.busy,l=>void this.saveSizeOwn(q(l),this.szOwn.groups),(l,v)=>void this.saveSizeOwn(this.szOwn.size,this.sizeWithGroup(this.szOwn.groups,l,v)))}
          ${this.dialSelects("ring","own",this.ringOwn.ring,this.ringOwn.groups,this.busy)}
          ${this.dialSelects("panel","own",this.panelOwn.panel,this.panelOwn.groups,this.busy)}
        </div>
      </div>
      <div class="effective" data-dd-style-effective>
        <strong>${t("מה פעיל אצלי עכשיו")}</strong>
        <ul>${_.map(l=>{const v=rs(l),S=ls(l),A=os(l),f=ds(l);return o`<li data-dd-effective-group=${l} data-dd-style=${v.style} data-dd-size=${S.size} data-dd-size-source=${S.source} data-dd-ring=${A.ring} data-dd-panel=${f.panel} data-source=${v.source}><span>${L[l]}</span><span>${G[v.style]}, ${C[S.size]}${v.style==="capsule"?o`, ${Se[A.ring]}, ${Le[f.panel]}`:y}<span class="src">${Te[v.source]}</span></span></li>`})}</ul>
        ${$.length?o`<div class="resets">${$}</div>`:y}
      </div>
      <p class="ph">${t("כל הסגנונות, בגודל הפעיל")}</p>
      <div class="styles" data-dd-style-previews>${We.map(l=>o`<div data-dd-preview=${l} class=${l===r?"on":""}><span class="cap"><span class="muted">${G[l]}</span>${l===r?o`<span class="badge">${t("הפעיל")}</span>`:y}</span><sw-tabs variant="dropdown" dd-style=${l} dd-size=${u} dd-ring=${h} dd-panel=${c} .items=${Z} active="a" group-label=${t("אבטחה")}></sw-tabs></div>`)}</div>
      <p class="ph">${t("שלושת הגדלים, בסגנון קפסולה")}</p>
      <div class="styles" data-dd-size-previews>${Oe.map(l=>o`<div data-dd-size-preview=${l} class=${l===u?"on":""}><span class="cap"><span class="muted">${C[l]}</span>${l===u?o`<span class="badge">${t("הפעיל")}</span>`:y}</span><sw-tabs variant="dropdown" dd-style="capsule" dd-size=${l} dd-ring=${h} dd-panel=${c} .items=${zs} active="all" group-label=${t("קומה")}></sw-tabs></div>`)}</div>
      <p class="muted wallnote" data-dd-size-wall-note>${t("מסך הקיר במחשב משתמש תמיד בבקרות הקטנות, כדי שכולן ייכנסו בשורה אחת.")}</p>
      ${this.status("style")}
    </sw-card>
    <sw-card heading=${t("תפריט נפתח בטלפון")} subheading=${t("איך נפתחת רשימה של תפריט נפתח במסך צר")} data-dd-phone-card>
      <div class="grid">
        <div data-dd-phone-installation>
          <fieldset>${this.colhead("inst",!0)}
            ${ze.map(l=>o`<label class="opt"><input type="radio" name="dd-phone-inst" value=${l} data-dd-phone=${`inst:${l}`} .checked=${this.phInst===l} ?disabled=${d} @change=${()=>void this.savePhoneInstallation(l)} /><span class="t">${M[l]}</span></label>`)}
          </fieldset>
        </div>
        <div data-dd-phone-own>
          <fieldset>${this.colhead("own",!0)}
            <label class="opt"><input type="radio" name="dd-phone-own" value="" data-dd-phone="own:follow" .checked=${this.phOwn===null} ?disabled=${this.busy} @change=${()=>void this.savePhoneOwn(null)} /><span class="t">${t("לפי ההתקנה (כרגע: {value})",{value:M[this.phInst]})}</span></label>
            ${ze.map(l=>o`<label class="opt"><input type="radio" name="dd-phone-own" value=${l} data-dd-phone=${`own:${l}`} .checked=${this.phOwn===l} ?disabled=${this.busy} @change=${()=>void this.savePhoneOwn(cs(l))} /><span class="t">${M[l]}</span></label>`)}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-phone-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${t("מה פעיל אצלי עכשיו:")}</strong> ${M[this.phOwn??this.phInst]}</span></div>
      ${this.status("phone")}
    </sw-card>
    <sw-card heading=${t("בחירת מצלמות להשוואה")} subheading=${t("מסך ההקלטות והניגון המסונכרן")} data-dd-picker-card>
      <div class="grid">
        <div data-dd-picker-installation>
          <fieldset>${this.colhead("inst",!0)}
            <div class="sub">${t("תצוגה")}</div>
            ${this.choiceRadios("picker","inst",Ee,U,this.pkInst,this.pkInst,d,l=>l&&void this.savePickerInstallation({"ui.dd_picker":l}))}
            <div class="sub">${t("חיפוש ברשימת המצלמות")}</div>
            ${this.choiceRadios("search","inst",Ie,V,this.seInst,this.seInst,d,l=>l&&void this.savePickerInstallation({"ui.dd_search":l}))}
          </fieldset>
        </div>
        <div data-dd-picker-own>
          <fieldset>${this.colhead("own",!0)}
            <div class="sub">${t("תצוגה")}</div>
            ${this.choiceRadios("picker","own",Ee,U,this.pkOwn,this.pkInst,this.busy,l=>void this.savePickerOwn(()=>hs(ps(l))))}
            <div class="sub">${t("חיפוש ברשימת המצלמות")}</div>
            ${this.choiceRadios("search","own",Ie,V,this.seOwn,this.seInst,this.busy,l=>void this.savePickerOwn(()=>us(ws(l))))}
          </fieldset>
        </div>
      </div>
      <div class="effective line" data-dd-picker-effective><sw-icon name="check" size=${16}></sw-icon><span><strong>${t("מה פעיל אצלי עכשיו:")}</strong> ${U[this.pkOwn??this.pkInst]}, ${t("חיפוש {value}",{value:V[this.seOwn??this.seInst]})}</span></div>
      ${this.status("picker")}
    </sw-card>${this.renderPlaceCard(d)}${this.renderSettingsNavCard()}`}};b.styles=[Ce`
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
    ${qe}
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
  `,Ne];g([w()],b.prototype,"inst",2);g([w()],b.prototype,"own",2);g([w()],b.prototype,"ddInst",2);g([w()],b.prototype,"ddOwn",2);g([w()],b.prototype,"szInst",2);g([w()],b.prototype,"szOwn",2);g([w()],b.prototype,"ringInst",2);g([w()],b.prototype,"ringOwn",2);g([w()],b.prototype,"panelInst",2);g([w()],b.prototype,"panelOwn",2);g([w()],b.prototype,"phInst",2);g([w()],b.prototype,"phOwn",2);g([w()],b.prototype,"pkInst",2);g([w()],b.prototype,"pkOwn",2);g([w()],b.prototype,"seInst",2);g([w()],b.prototype,"seOwn",2);g([w()],b.prototype,"plInst",2);g([w()],b.prototype,"plOwn",2);g([w()],b.prototype,"snOwn",2);g([w()],b.prototype,"canEdit",2);g([w()],b.prototype,"busy",2);g([w()],b.prototype,"scope",2);g([w()],b.prototype,"error",2);b=g([Be("system-tabs-mode")],b);const se={areasLabel:i.he.areasLabel,areasWhere:i.he.areasWhere,devicesLabel:i.he.devicesLabel,devicesWhere:i.he.devicesWhere,securityLabel:i.he.securityLabel,securityWhere:i.he.securityWhere,securityLiveLabel:i.he.securityLiveLabel,securityLiveWhere:i.he.securityLiveWhere,securityInvestigateLabel:i.he.securityInvestigateLabel,securityInvestigateWhere:i.he.securityInvestigateWhere,exploreLabel:i.he.exploreLabel,exploreWhere:i.he.exploreWhere,multimediaLabel:i.he.multimediaLabel,multimediaWhere:i.he.multimediaWhere,wiskeyLabel:i.he.wiskeyLabel,wiskeyWhere:i.he.wiskeyWhere,infraLabel:i.he.infraLabel,infraWhere:i.he.infraWhere,infraElectricityLabel:i.he.infraElectricityLabel,infraElectricityWhere:i.he.infraElectricityWhere,infraGeneratorLabel:i.he.infraGeneratorLabel,infraGeneratorWhere:i.he.infraGeneratorWhere,infraWaterLabel:i.he.infraWaterLabel,infraWaterWhere:i.he.infraWaterWhere,ticketsWhere:i.he.ticketsWhere,ticketsSectionLabel:i.he.ticketsSectionLabel,ticketsSectionWhere:i.he.ticketsSectionWhere,ticketsScopesLabel:i.he.ticketsScopesLabel,ticketsScopesWhere:i.he.ticketsScopesWhere,ticketsSingleRowLabel:"שורת המקטעים למי שרואה מקטע אחד",ticketsSingleRowHint:"שורת הדפים של המקטע מוצגת בכל מקרה",ticketsSingleRowHide:"הסתרה (ברירת מחדל)",ticketsSingleRowShow:"הצגה תמיד",systemLabel:i.he.systemLabel,systemWhere:i.he.systemWhere,systemSecurityLabel:i.he.systemSecurityLabel,systemSecurityWhere:i.he.systemSecurityWhere,noteOffered:"לשונית מוצגת רק כשיש במערכת פריטים מסוגה; עד אז היא שומרת את המקום שנקבע לה.",level1Hint:"הסרגל הראשון של כל אזור",level2Hint:"הדפים של לייב, חקירה ותשתיות, ואבטחה בהגדרות"},je=Q(ee("en","i18n/tab-sections","en"),{areasLabel:i.en.areasLabel,areasWhere:i.en.areasWhere,devicesLabel:i.en.devicesLabel,devicesWhere:i.en.devicesWhere,securityLabel:i.en.securityLabel,securityWhere:i.en.securityWhere,securityLiveLabel:i.en.securityLiveLabel,securityLiveWhere:i.en.securityLiveWhere,securityInvestigateLabel:i.en.securityInvestigateLabel,securityInvestigateWhere:i.en.securityInvestigateWhere,exploreLabel:i.en.exploreLabel,exploreWhere:i.en.exploreWhere,multimediaLabel:i.en.multimediaLabel,multimediaWhere:i.en.multimediaWhere,wiskeyLabel:i.en.wiskeyLabel,wiskeyWhere:i.en.wiskeyWhere,infraLabel:i.en.infraLabel,infraWhere:i.en.infraWhere,infraElectricityLabel:i.en.infraElectricityLabel,infraElectricityWhere:i.en.infraElectricityWhere,infraGeneratorLabel:i.en.infraGeneratorLabel,infraGeneratorWhere:i.en.infraGeneratorWhere,infraWaterLabel:i.en.infraWaterLabel,infraWaterWhere:i.en.infraWaterWhere,ticketsWhere:i.en.ticketsWhere,ticketsSectionLabel:i.en.ticketsSectionLabel,ticketsSectionWhere:i.en.ticketsSectionWhere,ticketsScopesLabel:i.en.ticketsScopesLabel,ticketsScopesWhere:i.en.ticketsScopesWhere,systemLabel:i.en.systemLabel,systemWhere:i.en.systemWhere,systemSecurityLabel:i.en.systemSecurityLabel,systemSecurityWhere:i.en.systemSecurityWhere}),Ue=Q(ee("ar","i18n/tab-sections","ar"),{areasLabel:i.ar.areasLabel,areasWhere:i.ar.areasWhere,devicesLabel:i.ar.devicesLabel,devicesWhere:i.ar.devicesWhere,securityLabel:i.ar.securityLabel,securityWhere:i.ar.securityWhere,securityLiveLabel:i.ar.securityLiveLabel,securityLiveWhere:i.ar.securityLiveWhere,securityInvestigateLabel:i.ar.securityInvestigateLabel,securityInvestigateWhere:i.ar.securityInvestigateWhere,exploreLabel:i.ar.exploreLabel,exploreWhere:i.ar.exploreWhere,multimediaLabel:i.ar.multimediaLabel,multimediaWhere:i.ar.multimediaWhere,wiskeyLabel:i.ar.wiskeyLabel,wiskeyWhere:i.ar.wiskeyWhere,infraLabel:i.ar.infraLabel,infraWhere:i.ar.infraWhere,infraElectricityLabel:i.ar.infraElectricityLabel,infraElectricityWhere:i.ar.infraElectricityWhere,infraGeneratorLabel:i.ar.infraGeneratorLabel,infraGeneratorWhere:i.ar.infraGeneratorWhere,infraWaterLabel:i.ar.infraWaterLabel,infraWaterWhere:i.ar.infraWaterWhere,ticketsWhere:i.ar.ticketsWhere,ticketsSectionLabel:i.ar.ticketsSectionLabel,ticketsSectionWhere:i.ar.ticketsSectionWhere,ticketsScopesLabel:i.ar.ticketsScopesLabel,ticketsScopesWhere:i.ar.ticketsScopesWhere,systemLabel:i.ar.systemLabel,systemWhere:i.ar.systemWhere,systemSecurityLabel:i.ar.systemSecurityLabel,systemSecurityWhere:i.ar.systemSecurityWhere}),Ke=Q(ee("ru","i18n/tab-sections","ru"),{areasLabel:i.ru.areasLabel,areasWhere:i.ru.areasWhere,devicesLabel:i.ru.devicesLabel,devicesWhere:i.ru.devicesWhere,securityLabel:i.ru.securityLabel,securityWhere:i.ru.securityWhere,securityLiveLabel:i.ru.securityLiveLabel,securityLiveWhere:i.ru.securityLiveWhere,securityInvestigateLabel:i.ru.securityInvestigateLabel,securityInvestigateWhere:i.ru.securityInvestigateWhere,exploreLabel:i.ru.exploreLabel,exploreWhere:i.ru.exploreWhere,multimediaLabel:i.ru.multimediaLabel,multimediaWhere:i.ru.multimediaWhere,wiskeyLabel:i.ru.wiskeyLabel,wiskeyWhere:i.ru.wiskeyWhere,infraLabel:i.ru.infraLabel,infraWhere:i.ru.infraWhere,infraElectricityLabel:i.ru.infraElectricityLabel,infraElectricityWhere:i.ru.infraElectricityWhere,infraGeneratorLabel:i.ru.infraGeneratorLabel,infraGeneratorWhere:i.ru.infraGeneratorWhere,infraWaterLabel:i.ru.infraWaterLabel,infraWaterWhere:i.ru.infraWaterWhere,ticketsWhere:i.ru.ticketsWhere,ticketsSectionLabel:i.ru.ticketsSectionLabel,ticketsSectionWhere:i.ru.ticketsSectionWhere,ticketsScopesLabel:i.ru.ticketsScopesLabel,ticketsScopesWhere:i.ru.ticketsScopesWhere,systemLabel:i.ru.systemLabel,systemWhere:i.ru.systemWhere,systemSecurityLabel:i.ru.systemSecurityLabel,systemSecurityWhere:i.ru.systemSecurityWhere});function Es(){return $s(["en","ar","ru"])}const Is={he:se,en:je,ar:Ue,ru:Ke},Ds=["ar","ru"];function O(e,s,a=Es()){const n=Is[a][e]??se[e]??e;return gs(n,s)}X("i18n/tab-sections",{he:se,en:je,ar:Ue,ru:Ke},Ds);var _s=Object.defineProperty,Ps=Object.getOwnPropertyDescriptor,k=(e,s,a,n)=>{for(var r=n>1?void 0:n?Ps(s,a):s,d=e.length-1,u;d>=0;d--)(u=e[d])&&(r=(n?u(s,a,r):u(r))||r);return n&&r&&_s(s,a,r),r};const H={pill:t("כמוסבה"),underline:t("פס תחתון"),"underline-compact":t("פס תחתון קומפקטי")},Rs={1:["pill","underline"],2:["underline-compact","underline","pill"]},P={1:"level1",2:"level2"},Ts=[{id:"a",label:t("ראשון")},{id:"b",label:t("שני")},{id:"c",label:t("שלישי")}];let x=class extends Ge{constructor(){super(...arguments),this.bubbleSkin=new Me(this),this.saved={},this.draft={},this.savedStyles={},this.draftStyles={},this.savedSectionRow="hide_single",this.draftSectionRow="hide_single",this.canEdit=!1,this.loaded=!1,this.busy=!1,this.message="",this.error="",this.loadError="",this.announce="",this.dragging=null,this.onWindowMove=e=>{const s=this.dragging,a=s?De.find(r=>r.id===s.section):void 0;if(!s||!a)return;let n=0;for(const r of this.renderRoot.querySelectorAll(`li[data-sec="${s.section}"]`)){if(r.dataset.tab===s.id)continue;const d=r.getBoundingClientRect();e.clientY>d.top+d.height/2&&(n+=1)}n!==this.orderedIds(a).indexOf(s.id)&&this.move(a,s.id,n)},this.onWindowUp=()=>{this.dragging=null,this.stopDrag()}}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){this.stopDrag(),super.disconnectedCallback()}async load(){if(!T()){this.loaded=!0;return}try{const e=await He();this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Pe(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.canEdit=e.can_edit&&ys("system.configure"),this.error="",this.loadError=""}catch(e){this.loadError=m(e)}finally{this.loaded=!0}}orderedIds(e){const s=e.tabs().map(n=>n.id),a=(this.draft[e.id]?.order??[]).filter((n,r,d)=>s.includes(n)&&d.indexOf(n)===r);return[...a,...s.filter(n=>!a.includes(n))]}hiddenSet(e){return new Set((this.draft[e.id]?.hidden??[]).filter(s=>e.tabs().some(a=>a.id===s)))}isLocked(e,s){return(ms[e.id]??[]).includes(s)}commit(e,s,a){const n=e.tabs().map(p=>p.id),r=this.draft[e.id]??{order:[],hidden:[]},d=r.order.filter(p=>!n.includes(p)),u=r.hidden.filter(p=>!n.includes(p)),h=s.every((p,$)=>p===n[$]),c={...this.draft};h&&!a.size&&!d.length&&!u.length&&!r.style?delete c[e.id]:(c[e.id]={order:h&&!d.length?[]:[...s,...d],hidden:[...n.filter(p=>a.has(p)),...u]},r.style&&(c[e.id].style=r.style)),this.draft=c,this.message=""}setSectionStyle(e,s){const a={...this.draft},n=a[e.id]??{order:[],hidden:[]},{style:r,...d}=n;s?a[e.id]={...d,style:s}:d.order.length||d.hidden.length?a[e.id]=d:delete a[e.id],this.draft=a,this.message="",this.announce=s?`${e.label}: ${t("סגנון {style}",{style:H[s]})}`:`${e.label}: ${t("הסגנון לפי ברירת המחדל של הרמה")}`}setLevelStyle(e,s){const a={...this.draftStyles};s===F[P[e]]?delete a[P[e]]:a[P[e]]=s,this.draftStyles=a,this.message="",this.announce=`${t("רמה {n}",{n:e})}: ${t("סגנון {style}",{style:H[s]})}`}label(e,s){return e.tabs().find(a=>a.id===s)?.label??s}move(e,s,a,n=null){const r=this.orderedIds(e),d=r.indexOf(s),u=Math.max(0,Math.min(r.length-1,a));if(d<0||d===u)return;const h=[...r];h.splice(d,1),h.splice(u,0,s),this.commit(e,h,this.hiddenSet(e)),this.announce=t("{name} הועבר למקום {n} מתוך {total}",{name:this.label(e,s),n:u+1,total:h.length}),n&&this.updateComplete.then(()=>{const c=this.renderRoot.querySelector(`li[data-sec="${e.id}"][data-tab="${s}"]`),p=c?.querySelector(n==="handle"?".handle":`.mv[data-move="${n}"]`);(p&&p.getAttribute("aria-disabled")!=="true"?p:c?.querySelector(".handle"))?.focus()})}setVisible(e,s,a){const n=this.hiddenSet(e);a?n.delete(s):n.add(s),this.commit(e,this.orderedIds(e),n),this.announce=`${this.label(e,s)} ${a?t("מוצגת"):t("מוסתרת")}`}resetSection(e){const s={...this.draft};delete s[e.id],this.draft=s,this.message="",this.announce=`${e.label}: ${t("ברירת המחדל שוחזרה")}`}get dirty(){const e=(s,a)=>JSON.stringify([Object.keys(s).sort().map(n=>[n,s[n].order,s[n].hidden,s[n].style??null]),a.level1??null,a.level2??null]);return e(this.draft,this.draftStyles)!==e(this.saved,this.savedStyles)||this.draftSectionRow!==this.savedSectionRow}payload(){const e=this.draftStyles;return e.level1||e.level2?{...this.draft,styles:e}:{...this.draft}}async save(){this.busy=!0,this.error="";try{const e=await z({"ui.tabs":this.payload(),...this.draftSectionRow!==this.savedSectionRow?{"ui.tickets_section_row":this.draftSectionRow}:{}});E(),xs(e.settings),this.saved=_e(e.settings["ui.tabs"]),this.draft=structuredClone(this.saved),this.savedStyles=Pe(e.settings["ui.tabs"]),this.draftStyles={...this.savedStyles},this.savedSectionRow=Y(e.settings["ui.tickets_section_row"]),this.draftSectionRow=this.savedSectionRow,this.message=t("הלשוניות נשמרו"),window.setTimeout(()=>this.message="",2500)}catch(e){this.error=m(e)}finally{this.busy=!1}}discard(){this.draft=structuredClone(this.saved),this.draftStyles={...this.savedStyles},this.draftSectionRow=this.savedSectionRow,this.message="",this.error=""}onPointerDown(e,s,a){e.button!==0||!this.canEdit||(e.preventDefault(),this.dragging={section:s.id,id:a},window.addEventListener("pointermove",this.onWindowMove),window.addEventListener("pointerup",this.onWindowUp),window.addEventListener("pointercancel",this.onWindowUp))}stopDrag(){window.removeEventListener("pointermove",this.onWindowMove),window.removeEventListener("pointerup",this.onWindowUp),window.removeEventListener("pointercancel",this.onWindowUp)}onHandleKey(e,s,a){const n=this.orderedIds(s),r=n.indexOf(a),d=e.key==="ArrowUp"?r-1:e.key==="ArrowDown"?r+1:e.key==="Home"?0:e.key==="End"?n.length-1:null;d===null||!this.canEdit||(e.preventDefault(),this.move(s,a,d,"handle"))}renderStyleDefaults(){const e=(s,a,n)=>{const r=this.draftStyles[P[s]]??F[P[s]];return o`<div class="srow" data-style-level=${s}>
        <span class="lbl">${a}<span class="muted">${n}</span></span>
        <span class="ctl">
          <sw-field><select data-style-default=${s} aria-label=${a} ?disabled=${!this.canEdit} @change=${d=>this.setLevelStyle(s,d.target.value)}>
            ${Rs[s].map(d=>o`<option value=${d} ?selected=${d===r}>${H[d]}${d===F[P[s]]?` ${t("(ברירת מחדל)")}`:""}</option>`)}
          </select></sw-field>
          <sw-tabs class="preview" .items=${Ts} active="a" .variant=${r} data-style-preview=${s}></sw-tabs>
        </span>
      </div>`};return o`<sw-card heading=${t("סגנון סרגל")} subheading=${t("איך נראים סרגלי הלשוניות; אפשר לקבוע סגנון אחר לכל מקטע בכרטיס שלו")} data-tabs-styles>
      ${e(1,t("רמה 1: הסרגל הראשון של האזור"),O("level1Hint"))}
      ${e(2,t("רמה 2: תת־לשוניות"),O("level2Hint"))}
    </sw-card>`}renderSectionRowSetting(){const e=this.draftSectionRow;return o`<div class="srow" data-tickets-section-row>
      <span class="lbl">${O("ticketsSingleRowLabel")}<span class="muted">${O("ticketsSingleRowHint")}</span></span>
      <span class="ctl">
        <sw-field><select data-tickets-section-row-select aria-label=${O("ticketsSingleRowLabel")} ?disabled=${!this.canEdit} @change=${s=>{this.draftSectionRow=Y(s.target.value),this.message=""}}>
          <option value="hide_single" ?selected=${e==="hide_single"}>${O("ticketsSingleRowHide")}</option>
          <option value="always" ?selected=${e==="always"}>${O("ticketsSingleRowShow")}</option>
        </select></sw-field>
      </span>
    </div>`}renderSection(e){const s=this.orderedIds(e),a=this.hiddenSet(e),n=s.filter(h=>!a.has(h)).length,r=s.length,d=!!this.draft[e.id],u=this.draft[e.id]?.style??"";return o`<sw-card heading=${e.label} subheading=${e.where} data-tabs-section=${e.id}>
      ${e.bar===!1?y:o`<div class="srow" data-style-row=${e.id}>
            <span class="lbl">${t("סגנון סרגל")}<span class="muted">${t("רמה {n}",{n:e.level})}</span></span>
            <span class="ctl">
              <sw-field><select data-style-section=${e.id} aria-label=${`${t("סגנון סרגל")}: ${e.label}`} ?disabled=${!this.canEdit} @change=${h=>this.setSectionStyle(e,h.target.value)}>
                <option value="" ?selected=${u===""}>${t("לפי ברירת המחדל של הרמה")}</option>
                ${["pill","underline","underline-compact"].map(h=>o`<option value=${h} ?selected=${u===h}>${H[h]}</option>`)}
              </select></sw-field>
            </span>
          </div>`}
      ${e.id==="tickets"?this.renderSectionRowSetting():y}
      <ol aria-label=${t("הלשוניות של {name} לפי הסדר",{name:e.label})}>
        ${ks(s,h=>h,(h,c)=>{const p=this.label(e,h),$=a.has(h),l=this.isLocked(e,h),v=l||!$&&n<=1;return o`<li data-sec=${e.id} data-tab=${h} class=${`${this.dragging?.id===h&&this.dragging.section===e.id?"dragging":""} ${$?"off":""}`}>
              <button type="button" class="handle" data-drag=${h} ?disabled=${!this.canEdit} aria-label=${t("גרור את {name}",{name:p})} aria-roledescription=${t("ידית גרירה")}
                @pointerdown=${S=>this.onPointerDown(S,e,h)} @keydown=${S=>this.onHandleKey(S,e,h)}><sw-icon name="grip" size=${20}></sw-icon></button>
              <span class="name">${p}${l?o`<sw-icon class="lock" name="lock" size=${13} title=${t("הדרך חזרה לעורך הזה: אי אפשר להסתיר")}></sw-icon>`:y}</span>
              <button type="button" class="mv" data-move="up" aria-label=${t("הזז למעלה: {name}",{name:p})} aria-disabled=${!this.canEdit||c===0?"true":"false"} @click=${()=>this.canEdit&&c>0&&this.move(e,h,c-1,"up")}><sw-icon name="arrowUp" size=${18}></sw-icon></button>
              <button type="button" class="mv" data-move="down" aria-label=${t("הזז למטה: {name}",{name:p})} aria-disabled=${!this.canEdit||c===r-1?"true":"false"} @click=${()=>this.canEdit&&c<r-1&&this.move(e,h,c+1,"down")}><sw-icon name="arrowDown" size=${18}></sw-icon></button>
              <sw-toggle data-visible=${h} .checked=${!$} ?disabled=${!this.canEdit||v} label=${t("הצגת {name}",{name:p})} labelHidden @change=${S=>this.setVisible(e,h,S.detail.checked)}></sw-toggle>
            </li>`})}
      </ol>
      ${e.id==="wiskey"?o`<div class="muted note">${t("רשימת הלשוניות נלקחת מ־WisKey; לשונית שעוד לא נטענה בדפדפן הזה שומרת את ההגדרה שלה.")}</div>`:y}
      ${e.offered?o`<div class="muted note" data-tabs-offered=${e.id}>${O("noteOffered")}</div>`:y}
      <div class="foot">
        <button type="button" class="link" data-tabs-reset=${e.id} ?disabled=${!this.canEdit||!d} @click=${()=>this.resetSection(e)}>${t("אפס לברירת המחדל")}</button>
      </div>
    </sw-card>`}render(){if(!this.loaded)return o`<sw-state-panel state="loading"></sw-state-panel>`;const e=T();return o`<div class="sections" data-tabs-config>
      <p class="intro">${t("בחרו אילו לשוניות מוצגות בכל אזור ובאיזה סדר. השינוי חל על כל המשתמשים והלשונית הראשונה המוצגת היא זו שהאזור נפתח עליה. הסדר של הניווט הראשי הוא ברירת המחדל: כל משתמש יכול לסדר אותו לעצמו. הסתרת לשונית אינה מבטלת הרשאות והכתובת שלה ממשיכה לעבוד למי שמורשה; בכל אזור נשארת לפחות לשונית אחת.")}</p>
      <div class="group" data-tabs-group="display"><h3 class="grouplabel">${t("תצוגה")}</h3><span class="muted"><sw-icon name="check" size=${13}></sw-icon>${t("כל בחירה כאן נשמרת מיד")}</span></div>
      <system-tabs-mode></system-tabs-mode>
      <div class="group" data-tabs-group="sections"><h3 class="grouplabel">${t("הלשוניות של כל אזור")}</h3><span class="muted">${t('השינויים כאן נשמרים בכפתור "שמור" שבתחתית')}</span></div>
      ${this.loadError?o`<sw-state-panel state="error" heading=${t("לא ניתן לטעון את הגדרות הלשוניות")} hint=${this.loadError} actionLabel=${t("נסה שוב")} data-tabs-load-error @action=${()=>void this.load()}></sw-state-panel>`:o`${this.renderStyleDefaults()}
      ${De.filter(s=>!s.available||s.available()).map(s=>this.renderSection(s))}`}
      ${this.loadError?y:o`<div class="savebar">
        ${this.message?o`<span class="msg ok" role="status"><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:y}
        ${this.error?o`<span class="msg err" role="alert"><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:y}
        ${e?this.canEdit?!this.message&&!this.error?o`<span class="dirty">${this.dirty?t("יש שינויים שלא נשמרו."):t("הכול שמור.")}</span>`:y:o`<span class="muted">${t("נדרשת הרשאת מנהל מערכת.")}</span>`:o`<span class="muted">${t("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`}
        <span class="grow"></span>
        <sw-button variant="ghost" data-tabs-discard ?disabled=${!this.dirty||this.busy} @click=${()=>this.discard()}>${t("בטל שינויים")}</sw-button>
        <sw-button variant="primary" icon="check" data-tabs-save ?disabled=${!this.canEdit||!this.dirty||this.busy||!e} @click=${()=>void this.save()}>${t("שמור")}</sw-button>
      </div>`}
      <span class="sr" role="status" aria-live="polite" data-tabs-announce>${this.announce}</span>
    </div>`}};x.styles=[Ls,Ce`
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
  `,Ne];k([w()],x.prototype,"saved",2);k([w()],x.prototype,"draft",2);k([w()],x.prototype,"savedStyles",2);k([w()],x.prototype,"draftStyles",2);k([w()],x.prototype,"savedSectionRow",2);k([w()],x.prototype,"draftSectionRow",2);k([w()],x.prototype,"canEdit",2);k([w()],x.prototype,"loaded",2);k([w()],x.prototype,"busy",2);k([w()],x.prototype,"message",2);k([w()],x.prototype,"error",2);k([w()],x.prototype,"loadError",2);k([w()],x.prototype,"announce",2);k([w()],x.prototype,"dragging",2);x=k([Be("system-tabs-config")],x);
