import{cZ as H,b0 as K,n as q,o as u,a as W,K as G,N as v,e2 as Q,z as x,b4 as U,b6 as Z,hn as B,dO as J,b as o,A as p,q as F,os as X,ot as Y,aN as k,at as _,ap as ss}from"./index-BnthiMMC.js";import{planViewPrefs as C,DEFAULT_VIEW as P,setPlanViewPrefs as A,PERSONAL_DIALS as I,CHOICES as ts,DIAL_HE as z,RANGES as es,snapDial as as,CHOICE_HE as is}from"./plan-view-DgOp_fo4.js";import{b as ns}from"./bubble-chrome-BfsheCNE.js";import{s as M}from"./settings-BDbeaH51.js";import{n as D,K as rs,a as os}from"./wizard-prefs-D3ELJVEA.js";import{T as ls}from"./toast-controller-BPX0Tkjm.js";import{s as N}from"./saved-value-Bh_QIoqe.js";import{z as cs}from"./zones-Nv5jQ2im.js";import{t as l}from"./media-KPRejcfV.js";import{t as c}from"./system-a-BarBllek.js";import{S as ds}from"./system-diagnostics-Bz3-CkR9.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-BUf3OW7p.js";import"./read-back-XM9W5SwR.js";import"./ha-bridge-Bg1nsbR9.js";import"./long-lists-B3Me5_aQ.js";import"./skins-DgxsGiEW.js";import"./skin-control-BLX-cGOK.js";import"./system-b-C12QyTGR.js";import"./edit-conflict-box-Dr7UH9Hw.js";import"./sw-edit-conflict-CGTR9NKQ.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-CHWCI2eL.js";import"./ha-sync-status-BP0ry0fw.js";import"./plan-quality-C7xV7kI4.js";import"./quality-mode-Bn5aTXqc.js";import"./map-61AVcvah.js";const e=H("msg/plan-view-card",K("en","i18n/msg/plan-view-card","en")),R={style:e("אוטומטי: בהיר עם ערכת נושא בהירה, כהה עם כהה"),default_view:e("במה נפתחת התצוגה התלת־ממדית: סכמטי לכולם, ריאליסטי - בחירה אישית בדפדפן הזה"),furniture:e("דגמים: ריהוט מפורט מהספרייה; גאומטרי: צורות פשוטות (קל יותר למחשב)"),textures:e("קבצי חומרים: טקסטורות אמיתיות; גאומטרי: גוון אחיד לכל חומר"),wall_display:e("מסך קיר מציג תלת־ממד חי או תמונות מוכנות (חוסך חום וסוללה)"),time_source:e("לפי שעון האתר השמש זזה עם היום; ידני: בוחרים שעה בסרגל"),mouse_mode:e("איך מסובבים את המבט בסיור: גרירה, נעילת סמן, או אוטומטי לפי המסך"),quality:e("אוטומטי יורד בדרגה כשהמחשב מתקשה; דרגה קבועה נשארת"),kiosk_idle_s:e("אחרי כמה זמן בלי שינוי מסך הקיר עובר לתמונה מוכנה"),eye_m:e("גובה העין בסיור בגובה עין"),dpr_cap:e("כמה פיקסלים לכל נקודת מסך לכל היותר; נמוך יותר = מהיר יותר"),section_cut:e("במבט מלמעלה הקירות נחתכים כדי לראות פנימה"),show_temps:e("טמפרטורת החדר על הרצפה כשיש חיישן"),motion:e("דלתות נפתחות, אור משתנה ותנועת מצלמה"),walk_guard:e("כשהסיור רץ לאט, האיכות יורדת דרגה עד סוף הסיור"),backdrop:e("בתצוגה הריאליסטית: שמיים לפי השעה, או רקע כהה בהדרגה בלי קו אופק (מראה של הדמיה אדריכלית)"),floor_finish:e("בתצוגה הריאליסטית: ממה עשויה רצפת חדרי המגורים - שיש קלקטה מלוטש, קרמיקה יוקרתית, טרוורטין או פרקט עץ (חדרים רטובים, חניה וגינה נשארים כפי שהם)"),floor_reflections:e("בתצוגה הריאליסטית: הרהיטים והחלונות משתקפים בשיש ובקרמיקה המבריקים; כיבוי חוסך מעט עבודה למחשב"),wall_cut:e("במבט מלמעלה: קירות נמוכים מראים את כל החדרים מכל זווית, וראשי הקירות נושאים את סימון מצב החדר"),reflections_auto:e("במכשיר חלש, וכשהתמונה מתחילה להאט, ההשתקפות ברצפה נכבית ראשונה; סימוני מצב החדר לא יורדים אף פעם"),room_marks:e("נוכחות ואזעקה: פס צבע על ראש הקיר ופס דק לאורך הקירות ברצפה, או צביעת הרצפה כמו קודם"),light_mark:e("ביום כמעט לא רואים שהמנורה דולקת: פס ענבר דק על ראש הקיר מסמן חדר עם אור דולק"),alarm_motion:e("חדר באזעקה מסומן באדום. למי שביקש במכשיר שלו פחות תנועה האדום קבוע בכל מקרה"),light_mood:e("אוטומטי: יום, ערב חם ולילה לפי השעה באתר; נעילה שומרת מראה קבוע (מסך קיר, מוקד)")},ps={0:e("לעולם לא"),10:e("10 שניות"),30:e("30 שניות"),120:e("2 דקות"),600:e("10 דקות")},j=[{key:"map.room_pills",group:"labels",he:e("תוויות על המפה"),hint:e("תווית אחת לכל חדר מסכמת מה פתוח, נוכחות, אורות וטמפרטורה; בהתקרבות לחדר כל התקן מופיע לחוד"),options:[["room",e("תווית לכל חדר, התקנים בהתקרבות")],["room_always",e("תווית לכל חדר תמיד")],["device",e("תווית לכל התקן")]]},{key:"map.room_pill_tap",group:"labels",he:e("נגיעה בתווית של חדר"),hint:e("חלון פירוט קטן, וממנו ממשיכים לכרטיס החדר"),options:[["popover",e("חלון פירוט קטן, ממנו לכרטיס")],["card",e("ישר לכרטיס החדר")]]},{key:"map.room_pill_quiet",group:"labels",he:e("חדר שאין בו מה לדווח"),hint:e("הכול סגור וכבוי ואין טמפרטורה"),options:[["name",e("רק שם החדר")],["hide",e("לא להציג כלום")],["bubble",e('תווית "הכול סגור"')]]},{key:"map.room_card_place",group:"labels",he:e("מיקום כרטיס החדר"),hint:e("במחשב ובטאבלט: פאנל בצד והחדר זז למרכז השטח שנשאר; בטלפון הכרטיס הוא תמיד גיליון שעולה מלמטה"),options:[["side",e("פאנל בצד")],["float",e("כרטיס צף בפינה")],["sheet_tablet",e("מחשב: פאנל, טאבלט: גיליון")]]},{key:"map.room_card_confirm",group:"labels",he:e("אישור לפני פעולה בכרטיס החדר"),hint:e("דלתות, שערים ואזעקה דורשים אישור תמיד, כמו בשאר המערכת"),options:[["system",e("דלתות, שערים ואזעקה")],["bulk",e('גם "כבה הכול" וסגירת תריסים')]]},{key:"map.room_card_camera",group:"labels",he:e("המצלמה בכרטיס החדר"),hint:e("וידאו חי מתחיל מיד כשהכרטיס נפתח (בזרם המשני) ונעצר כשהוא נסגר"),options:[["live",e("וידאו חי מיד")],["snapshot",e("תמונה מתעדכנת, וידאו בלחיצה")],["none",e("בלי מצלמה")]]},{key:"map.stack_backdrop",group:"stack",he:e("רקע בתצוגת כל הקומות"),hint:e("לפי מצב בהיר / כהה והשעה, כמו קומה אחת; או נעול למראה בהיר או כהה קבוע"),options:[["theme",e("לפי המצב והשעה")],["light",e("תמיד בהיר")],["dark",e("תמיד כהה")]]},{key:"map.stack_pick",group:"stack",he:e("בחירת קומה בתצוגת כל הקומות"),hint:e("נגיעה ראשונה מגדילה את הקומה ומראה את החדרים שלה, נגיעה שנייה נכנסת"),options:[["two_tap",e("נגיעה מגדילה, שנייה נכנסת")],["one_tap",e("נגיעה אחת נכנסת")]]}];var hs=Object.defineProperty,us=Object.getOwnPropertyDescriptor,g=(s,t,a,n)=>{for(var r=n>1?void 0:n?us(t,a):t,i=s.length-1,d;i>=0;i--)(d=s[i])&&(r=(n?d(t,a,r):d(r))||r);return n&&r&&hs(t,a,r),r};const L="__follow",V=(s,t)=>s==="kiosk_idle_s"?ps[Number(t)]??String(t):is[String(t)]??String(t),E=(s,t)=>s==="eye_m"?e("{n} מ׳",{n:t.toFixed(2)}):`×${t.toFixed(2)}`;let m=class extends W{constructor(){super(...arguments),this.bubbleSkin=new G(this),this.target="own",this.prefs=null,this.draft={},this.siteStored={lat:"",lon:""},this.siteDraft=null,this.canEdit=!v(),this.mapStored={},this.mapDraft={},this.wizard=null,this.wizardErr="",this.busy=!1,this.toaster=new ls(this,{ms:2500}),this.error=""}get message(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{if(this.prefs=await C(!0),v()){const s=await Q();this.canEdit=s.can_edit;const t=s.settings["site.latitude"],a=s.settings["site.longitude"];this.siteStored={lat:t==null?"":String(t),lon:a==null?"":String(a)},this.mapStored=this.mapOf(s.settings)}}catch(s){this.error=x(s)}this.loadWizard()}mapOf(s){const t={};for(const a of j){const n=s[a.key];typeof n=="string"&&a.options.some(([r])=>r===n)&&(t[a.key]=n)}return t}async loadWizard(){if(!v()){this.wizard??=D(null);return}try{const s=await U("me/prefs");this.wizard=D(s.prefs["plan.wizard"])}catch{this.wizard=D(null)}}async setWizard(s){const a={...this.wizard??D(null),...s};if(a.review_min>=a.auto_accept){this.wizardErr=e("הסף התחתון צריך להיות נמוך מהסף העליון.");return}this.wizardErr="",this.busy=!0,this.error="";try{v()&&await Z("me/prefs",{"plan.wizard":a}),this.wizard=a,this.flash(e("ההעדפה נשמרה"))}catch(n){this.error=x(n)}finally{this.busy=!1}}mapValue(s){return this.mapDraft[s.key]??this.mapStored[s.key]??s.options[0][0]}setMap(s,t){const a={...this.mapDraft};t===(this.mapStored[s.key]??s.options[0][0])?delete a[s.key]:a[s.key]=t,this.mapDraft=a,this.toaster.clear()}siteValue(s){return this.draft[s]??this.prefs?.site[s]??P[s]}get dirty(){return Object.keys(this.draft).length>0||Object.keys(this.mapDraft).length>0||!!this.siteDraft&&(this.siteDraft.lat!==this.siteStored.lat||this.siteDraft.lon!==this.siteStored.lon)}flash(s){this.toaster.show(s)}setInst(s,t){const a={...this.draft};t===(this.prefs?.site[s]??P[s])?delete a[s]:a[s]=t,this.draft=a,this.toaster.clear()}async saveInstallation(){const s={};Object.keys(this.draft).length&&(s["plan.view"]={...this.draft});for(const[a,n]of Object.entries(this.mapDraft))s[a]=n;const t=this.siteDraft;if(t){t.lat!==this.siteStored.lat&&(s["site.latitude"]=t.lat),t.lon!==this.siteStored.lon&&(s["site.longitude"]=t.lon);const a=parseFloat(t.lat),n=parseFloat(t.lon);if(t.lat&&(!Number.isFinite(a)||Math.abs(a)>90)||t.lon&&(!Number.isFinite(n)||Math.abs(n)>180)){this.error=e("מיקום האתר: קו רוחב בין -90 ל-90, קו אורך בין -180 ל-180.");return}if(t.lat===""!=(t.lon==="")){this.error=e("מיקום האתר: צריך גם קו רוחב וגם קו אורך (או שניהם ריקים).");return}}if(Object.keys(s).length){this.busy=!0,this.error="";try{if(v()){const a=await B(s);J();const n=a.settings["site.latitude"],r=a.settings["site.longitude"];this.siteStored={lat:n==null?"":String(n),lon:r==null?"":String(r)},this.mapStored=this.mapOf(a.settings),this.prefs=await C(!0)}else{const a=this.prefs??await C();this.prefs={...a,site:{...a.site,...this.draft},effective:{...a.effective,...this.draft,...a.own}},t&&(this.siteStored={...t}),this.mapStored={...this.mapStored,...this.mapDraft}}this.draft={},this.mapDraft={},this.siteDraft=null,this.flash(e("ברירת המחדל נשמרה"))}catch(a){this.error=x(a)}finally{this.busy=!1}}}async setOwn(s,t){this.busy=!0,this.error="";try{this.prefs=await A({[s]:t}),this.flash(e("ההעדפה נשמרה"))}catch(a){this.error=x(a)}finally{this.busy=!1}}async clearOwn(){const s=Object.fromEntries(I.map(t=>[t,null]));this.busy=!0,this.error="";try{this.prefs=await A(s),this.flash(e("ההעדפה נמחקה"))}catch(t){this.error=x(t)}finally{this.busy=!1}}get instDisabled(){return this.busy||!this.canEdit}seg(s,t,a,n,r,i,d,h){const w=[...a?[{value:L,label:e("לפי ההתקנה"),attrs:{"data-view-follow":t}}]:[],...n.map(b=>({value:String(b),label:i(b),attrs:{"data-view-option":`${t}:${b}`}}))],$=r===null?a?L:"":String(r);return o`<sw-segmented label=${s} .options=${w} value=${$} ?disabled=${d}
      @change=${b=>{const O=b.detail.value;if(O===L)h(null);else{const S=n.find(T=>String(T)===O);S!==void 0&&h(S)}}}></sw-segmented>`}choiceRow(s){const t=this.target==="own",a=I.includes(s),n=ts[s],r=s==="default_view"?"schematic":this.siteValue(s),i=t?this.prefs?.own[s]??null:r,d=t?this.busy||!a:this.instDisabled||s==="default_view",h=t&&i===null?`${e("לפי ההתקנה: {value}",{value:V(s,r)})} · ${R[s]}`:R[s];return o`<div class="row" data-view-row=${s}>
      <span class="lbl">${z[s]}<span class="muted">${h}</span></span>
      ${this.seg(z[s],s,t&&a,n,i,w=>V(s,w),d,w=>w===null?void this.setOwn(s,null):t?void this.setOwn(s,w):this.setInst(s,w))}
    </div>`}flagRow(s){const t=this.target==="own",a=this.siteValue(s),n=t?this.prefs?.own[s]??null:a,r=t?this.busy:this.instDisabled,i=h=>e(h?"פעיל":"כבוי"),d=t&&n===null?`${e("לפי ההתקנה: {value}",{value:i(a)})} · ${R[s]}`:R[s];return o`<div class="row" data-view-row=${s}>
      <span class="lbl">${z[s]}<span class="muted">${d}</span></span>
      ${this.seg(z[s],s,t,[!0,!1],n,i,r,h=>h===null?void this.setOwn(s,null):t?void this.setOwn(s,h):this.setInst(s,h))}
    </div>`}rangeRow(s){const t=this.target==="own",[a,n,r]=es[s],i=this.siteValue(s),d=this.prefs?.own[s],h=t&&d===void 0,w=t?d??i:i,$=t?this.busy:this.instDisabled,b=O=>{const S=as(s,Number(O.target.value));t?this.setOwn(s,S):this.setInst(s,S)};return o`<div class="row" data-view-row=${s}>
      <span class="lbl">${z[s]}<span class="muted">${h?e("לפי ההתקנה: {value}",{value:E(s,i)}):E(s,w)} · ${R[s]}</span></span>
      <span class="range">
        ${t?o`<button type="button" data-view-follow=${s} aria-pressed=${h?"true":"false"} ?disabled=${$} @click=${()=>void this.setOwn(s,null)}>${e("לפי ההתקנה")}</button>`:p}
        <input type="range" data-view-range=${s} min=${a} max=${n} step=${r} .value=${String(w)} ?disabled=${$} aria-label=${z[s]} aria-valuetext=${E(s,w)} @input=${t?p:b} @change=${b} />
        <output>${E(s,w)}</output>
      </span>
    </div>`}mapRow(s){const t=this.mapValue(s);return o`<div class="row" data-map-row=${s.key}>
      <span class="lbl">${s.he}<span class="muted">${s.hint}</span></span>
      ${this.seg(s.he,s.key,!1,s.options.map(([a])=>a),t,a=>s.options.find(([n])=>n===a)?.[1]??a,this.instDisabled,a=>a!==null&&this.setMap(s,a))}
    </div>`}wizardRows(){const s=this.wizard??D(null),t=(a,n,r)=>o`<div class="row" data-wizard-row=${a}>
      <span class="lbl">${n}<span class="muted">${r}</span></span>
      <sw-field class="ctl"><input type="number" inputmode="numeric" min="5" max="99" step="1" data-ltr data-wizard-pct=${a} aria-label=${n} .value=${String(s[a])} ?disabled=${this.busy}
        @change=${i=>{const d=i.target,h=Math.round(Number(d.value));Number.isFinite(h)&&h>=5&&h<=99?this.setWizard({[a]:h}):d.value=String(s[a])}} /></sw-field>
    </div>`;return o`${t("auto_accept",e("נכנס בלי בדיקה מעל (%)"),e("פריט שזוהה בביטחון גבוה מזה נכנס לתוכנית לבד"))}
      ${t("review_min",e("לא נכנס בלי אישור מתחת ל־(%)"),e("בין שני הספים הפריט מסומן לבדיקה"))}
      <div class="row" data-wizard-row="unreviewed">
        <span class="lbl">${e("פריט לבדיקה שדילגת עליו")}<span class="muted">${e("נכנס כמו שזוהה, או לא נכנס")}</span></span>
        ${this.seg(e("פריט לבדיקה שדילגת עליו"),"wizard.unreviewed",!1,["as_detected","reject"],s.unreviewed,a=>e(a==="as_detected"?"נכנס כמו שזוהה":"לא נכנס"),this.busy,a=>a&&void this.setWizard({unreviewed:a}))}
      </div>
      <div class="row" data-wizard-row="kit">
        <span class="lbl">${e("ערכת סגנון ראשונה")}<span class="muted">${e("הערכה שמסומנת כשמגיעים לשלב הסגנון; בכל תוכנית אפשר לבחור אחרת")}</span></span>
        ${this.seg(e("ערכת סגנון ראשונה"),"wizard.kit",!1,rs,s.kit,a=>os[a],this.busy,a=>a&&void this.setWizard({kit:a}))}
      </div>
      ${this.wizardErr?o`<div class="row"><span class="msg err" role="alert" data-wizard-error><sw-icon name="warning" size=${13}></sw-icon>${this.wizardErr}</span></div>`:p}`}siteRow(){const s=this.siteDraft??this.siteStored,t=a=>{this.siteDraft={...this.siteDraft??this.siteStored,...a},this.toaster.clear()};return o`<div class="row" data-view-row="site">
      <span class="lbl">${e("מיקום האתר — ידני")}<span class="muted">${e('קו רוחב וקו אורך במעלות, לחישוב מסלול השמש. חל רק כשמקור המיקום הוא "ידני" (הגדרות ‹ כללי ‹ וידאו ומדיה ‹ מיקום האתר לשמש בתלת־ממד); אחרת השמש לפי מיקום הבית')}</span></span>
      <span class="site">
        <sw-field label=${e("קו רוחב")}><input type="text" inputmode="decimal" data-ltr data-site-lat placeholder="32.08" .value=${s.lat} ?disabled=${this.instDisabled} @input=${a=>t({lat:a.target.value.trim()})} /></sw-field>
        <sw-field label=${e("קו אורך")}><input type="text" inputmode="decimal" data-ltr data-site-lon placeholder="34.78" .value=${s.lon} ?disabled=${this.instDisabled} @input=${a=>t({lon:a.target.value.trim()})} /></sw-field>
      </span>
    </div>`}render(){const s=this.target==="own",t=a=>j.filter(n=>n.group===a).map(n=>this.mapRow(n));return o`<sw-card heading=${e("מפה תלת־ממדית")} subheading=${e("תוויות וכרטיס החדר, כל הקומות, מראה, סימוני מצב, שעה ואור, תוכנית מתמונה, סיור ואיכות - לכל ההתקנה ולעצמי")} data-plan-view-card data-settings-map3d>
      <div class="row scope">
        <span class="lbl">${e("למי")}<span class="muted">${e(s?"ההעדפה שלי: כל שינוי נשמר מיד ותקף בכל מכשיר שלי. התוויות, כרטיס החדר והריצוף נקבעים בברירת המחדל של ההתקנה":"ברירת המחדל של ההתקנה: נשמרת בכפתור")}</span></span>
        <sw-segmented label=${e("למי")} value=${this.target} @change=${a=>this.target=a.detail.value}
          .options=${[{value:"own",label:e("ההעדפה שלי"),attrs:{"data-view-target":"own"}},{value:"installation",label:e("ברירת המחדל של ההתקנה"),attrs:{"data-view-target":"installation"}}]}></sw-segmented>
      </div>
      ${s?p:o`<h4 class="sub">${e("תוויות וכרטיס החדר")}</h4>${t("labels")}<h4 class="sub">${e("כל הקומות")}</h4>${t("stack")}`}
      <h4 class="sub">${e("מראה")}</h4>
      ${this.choiceRow("style")}
      ${this.choiceRow("backdrop")}
      ${this.choiceRow("default_view")}
      ${s?p:o`${this.choiceRow("furniture")}${this.choiceRow("textures")}${this.choiceRow("floor_finish")}`}
      ${this.choiceRow("wall_cut")}
      ${this.flagRow("floor_reflections")}
      ${this.flagRow("reflections_auto")}
      ${this.flagRow("section_cut")}
      ${this.flagRow("show_temps")}
      ${this.flagRow("motion")}
      <h4 class="sub">${e("סימוני מצב החדר")}</h4>
      ${this.choiceRow("room_marks")}
      ${this.choiceRow("light_mark")}
      ${this.choiceRow("alarm_motion")}
      <h4 class="sub">${e("שעה ואור")}</h4>
      ${this.choiceRow("time_source")}
      ${this.choiceRow("light_mood")}
      ${s?p:this.siteRow()}
      ${s?o`<h4 class="sub">${e("תוכנית חדשה מתמונה")}</h4>${this.wizardRows()}`:p}
      <h4 class="sub">${e("סיור בגובה עין")}</h4>
      ${this.rangeRow("eye_m")}
      ${this.choiceRow("mouse_mode")}
      ${this.flagRow("walk_guard")}
      <h4 class="sub">${e("איכות ומסכים")}</h4>
      ${this.choiceRow("quality")}
      ${this.rangeRow("dpr_cap")}
      ${s?p:o`${this.choiceRow("wall_display")}${this.choiceRow("kiosk_idle_s")}`}
      <div class="foot">
        ${s?o`<sw-button variant="ghost" size="sm" data-view-clear-own ?disabled=${this.busy||!Object.keys(this.prefs?.own??{}).length} @click=${()=>void this.clearOwn()}>${e("לפי ההתקנה בכל האפשרויות")}</sw-button>`:o`<sw-button variant="primary" size="sm" icon="check" data-view-save ?disabled=${this.instDisabled||!this.dirty} @click=${()=>void this.saveInstallation()}>${e("שמור")}</sw-button>
              <sw-button variant="ghost" size="sm" data-view-reset ?disabled=${this.instDisabled||!this.dirty} @click=${()=>{this.draft={},this.mapDraft={},this.siteDraft=null}}>${e("בטל שינויים")}</sw-button>
              ${this.dirty&&!this.instDisabled?o`<span class="dirty" data-view-dirty>${e("יש שינויים שלא נשמרו")}</span>`:p}
              ${!this.canEdit&&v()?o`<span class="note">${e("שינוי ברירת המחדל דורש הרשאת מנהל מערכת.")}</span>`:p}
              ${v()?p:o`<span class="note">${e("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</span>`}`}
        ${this.message?o`<span class="msg ok" role="status" data-view-message><sw-icon name="check" size=${13}></sw-icon>${this.message}</span>`:p}
        ${this.error?o`<span class="msg err" role="alert" data-view-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:p}
      </div>
    </sw-card>`}};m.styles=[M,q`
    :host {
      display: block;
    }
    .row {
      flex-wrap: wrap;
    }
    .row .lbl {
      min-inline-size: 120px;
      flex: 1 1 200px;
    }
    /* the scope switch heads the card: the one choice that changes what every row below means */
    .row.scope {
      background: transparent;
      padding-inline: 0;
      padding-block: 0 var(--sw-s-3);
      border-block-end: 1px solid var(--sw-border);
      border-radius: 0;
    }
    .row.scope + .sub {
      margin-block-start: var(--sw-s-3);
    }
    /* a sub-heading inside the card: the settings group-label scale, one step down (a heading, not a grey caption) */
    .sub {
      margin: var(--sw-s-4) 0 var(--sw-s-2);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
      letter-spacing: -0.005em;
    }
    /* the settings segment (sw-segmented, CR-CMP2-SELECTS-2450), wrapping instead of clipping (five kiosk choices at 320 px).
       SEG-MODULE-LOOK-2480 (owner Q5 / Q6, 22.11): the module look, 28 px on a desktop like every settings page (the page's own 44 px
       desktop key went); 44 px under a finger (the coarse-pointer rule below) */
    sw-segmented {
      flex: 0 1 auto;
    }
    .dirty {
      font-size: var(--sw-fs-sm);
      color: var(--sw-warning-text);
      font-weight: var(--sw-fw-semibold);
    }
    .range button:focus-visible,
    .range input:focus-visible {
      outline: 2px solid var(--sw-focus);
      outline-offset: 1px;
    }
    .range {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      min-inline-size: 0;
      flex-wrap: wrap;
    }
    .range input[type='range'] {
      flex: 1 1 140px;
      min-inline-size: 120px;
      accent-color: var(--sw-accent);
      block-size: var(--sw-touch-desktop, 44px);
      margin: 0;
    }
    .range output {
      min-inline-size: 64px;
      padding-inline: 16px; /* clear of the pill's rounded corner in the bubble skin */
      text-align: center;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
      direction: ltr;
    }
    .range button {
      all: unset;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      min-block-size: var(--sw-touch-desktop, 44px);
      padding: 0 12px;
      border-radius: var(--sw-r-sm);
      border: 1px solid var(--sw-border-strong);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      cursor: pointer;
      background: var(--sw-surface);
      transition: transform var(--sw-t-press) var(--sw-ease), background var(--sw-t-hover) var(--sw-ease-color);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .range button:active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
    }
    .range button[aria-pressed='true'] {
      border-color: var(--sw-accent);
      color: var(--sw-text-inverse);
      background: var(--sw-accent);
      font-weight: var(--sw-fw-semibold);
    }
    .range button[disabled] {
      cursor: default;
      opacity: 0.6;
    }
    @media (prefers-reduced-motion: reduce) {
      .range button {
        transition-duration: 0ms;
      }
    }
    .site {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      inline-size: 100%;
      max-inline-size: 320px;
    }
    .site input {
      min-block-size: var(--sw-touch-desktop, 44px);
    }
    /* PLAN3D-R32-ANSWERS-2438: the plan wizard's two thresholds (a percent each) on the same 44 px dial */
    input[data-wizard-pct] {
      min-block-size: var(--sw-touch-desktop, 44px);
      inline-size: 96px;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    .foot {
      margin-block-start: var(--sw-s-4);
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    @media (pointer: coarse) {
      sw-segmented {
        --sw-seg-h: 44px;
      }
      .range button {
        min-block-size: 44px;
      }
    }
  `,ns];g([u()],m.prototype,"target",2);g([u()],m.prototype,"prefs",2);g([u()],m.prototype,"draft",2);g([u()],m.prototype,"siteStored",2);g([u()],m.prototype,"siteDraft",2);g([u()],m.prototype,"canEdit",2);g([u()],m.prototype,"mapStored",2);g([u()],m.prototype,"mapDraft",2);g([u()],m.prototype,"wizard",2);g([u()],m.prototype,"wizardErr",2);g([u()],m.prototype,"busy",2);g([u()],m.prototype,"error",2);m=g([F("system-plan-view")],m);var ws=Object.defineProperty,ms=Object.getOwnPropertyDescriptor,y=(s,t,a,n)=>{for(var r=n>1?void 0:n?ms(t,a):t,i=s.length-1,d;i>=0;i--)(d=s[i])&&(r=(n?d(t,a,r):d(r))||r);return n&&r&&ws(t,a,r),r};let f=class extends W{constructor(){super(...arguments),this.table=null,this.error="",this.busy=!1,this.note="",this.filter="all",this.query="",this.selected=new Set}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.error="";try{this.table=await X(),this.selected=new Set([...this.selected].filter(s=>this.table.rows.some(t=>t.zone_id===s&&t.status==="suggested")))}catch(s){this.error=x(s)}}rows(){const s=this.table;if(!s)return[];const t=this.query.trim().toLowerCase();return s.rows.filter(a=>(this.filter==="all"||a.status===this.filter)&&(!t||a.zone_name.toLowerCase().includes(t)||(a.area_name??"").toLowerCase().includes(t)||(a.suggestion?.area_name??"").toLowerCase().includes(t)||a.floor_name.toLowerCase().includes(t)))}toggle(s,t){const a=new Set(this.selected);t?a.add(s):a.delete(s),this.selected=a}async apply(s,t){if(s.length){this.busy=!0,this.error="",this.note="";try{const a=await Y(s);this.table=a,this.selected=new Set,this.note=a.changed?`${t}: ${k(a.changed)}`:l("אין שינוי"),setTimeout(()=>this.note="",3e3)}catch(a){this.error=x(a)}finally{this.busy=!1}}}acceptSelected(){const s=this.table?.rows.filter(t=>this.selected.has(t.zone_id)&&t.suggestion)??[];this.apply(s.map(t=>({zone_id:t.zone_id,area_id:t.suggestion.area_id})),l("חדרים קושרו"))}acceptAll(){const s=this.rows().filter(t=>t.status==="suggested"&&t.suggestion);this.apply(s.map(t=>({zone_id:t.zone_id,area_id:t.suggestion.area_id})),l("חדרים קושרו"))}render(){const s=this.table;if(this.error&&!s)return o`<sw-card heading=${l("קישור חדרים לאזורים")}><sw-state-panel compact state="error" hint=${this.error} data-area-links-error></sw-state-panel></sw-card>`;if(!s)return o`<sw-card heading=${l("קישור חדרים לאזורים")}><sw-state-panel compact state="loading"></sw-state-panel></sw-card>`;const t=this.rows(),a=t.filter(i=>i.status==="suggested"),n=a.filter(i=>this.selected.has(i.zone_id)).length,r=i=>i>=1?l("שם זהה"):i>=.8?l("שם מכיל"):l("מילים משותפות");return o`<sw-card heading=${l("קישור חדרים לאזורים")} subheading=${l("חדר בתוכנית מצביע על אזור בעץ ההתקנים: 'הצג על המפה' מהעץ ומדף האזור, ולחיצה על החדר במפה פותחת את האזור. ההצעות לפי שם; הקישור נשמר כאן בלבד")} data-area-links>
      <div class="counts" data-area-links-counts>
        <span class="count ok">${l("מקושרים")} <b>${k(s.counts.linked)}</b></span><span class="count sug">${l("הצעות")} <b>${k(s.counts.suggested)}</b></span><span class="count">${l("ללא הצעה")} <b>${k(s.counts.none)}</b></span>
        ${s.counts.dangling?o`<span class="count err">${l("קישור לאזור שנמחק")} <b>${k(s.counts.dangling)}</b></span>`:p}
      </div>
      <div class="bar" role="toolbar" aria-label=${l("סינון ואישור הצעות")}>
        <sw-field><select data-area-links-filter aria-label=${l("הצג")} .value=${this.filter} @change=${i=>this.filter=i.target.value}>
          <option value="all">${l("הכול")}</option><option value="suggested">${l("עם הצעה")}</option><option value="linked">${l("מקושרים")}</option><option value="none">${l("ללא הצעה")}</option>
        </select></sw-field>
        <sw-field class="search"><input type="search" placeholder=${l("חיפוש חדר או אזור")} aria-label=${l("חיפוש חדר או אזור")} data-area-links-search .value=${this.query} @input=${i=>this.query=i.target.value} /></sw-field>
        <span class="grow"></span>
        <span class="acts">
          <sw-button size="sm" data-area-links-select-all ?disabled=${!a.length||this.busy} @click=${()=>this.selected=new Set(a.map(i=>i.zone_id))}>${l("בחר הצעות")} (${k(a.length)})</sw-button>
          <sw-button size="sm" data-area-links-accept-all ?disabled=${!a.length||this.busy} @click=${()=>this.acceptAll()}>${l("אשר את כל ההצעות")}</sw-button>
          <sw-button size="sm" variant="primary" icon="check" data-area-links-accept ?disabled=${!n||this.busy} @click=${()=>this.acceptSelected()}>${l("אשר הצעות")}${n?` (${k(n)})`:""}</sw-button>
        </span>
      </div>
      ${t.length?o`<div class="tablewrap"><table data-area-links-table>
            <thead><tr><th scope="col"><span class="sr">${l("בחירה")}</span></th><th scope="col">${l("חדר")}</th><th scope="col">${l("קומה")}</th><th scope="col">${l("אזור")}</th><th scope="col"><span class="sr">${l("פעולה")}</span></th></tr></thead>
            <tbody>
              ${t.map(i=>o`<tr data-area-link-row=${i.zone_id} data-status=${i.status}>
                <td class="pick">${i.status==="suggested"?o`<input type="checkbox" aria-label=${l("אשר הצעה ל{zone_name}",{zone_name:i.zone_name})} .checked=${this.selected.has(i.zone_id)} ?disabled=${this.busy} @change=${d=>this.toggle(i.zone_id,d.target.checked)} />`:p}</td>
                <td class="room">${_(i.zone_name||l("חדר ללא שם"))}<div class="muted">${cs(i.kind)}<span class="phone"> · ${_(i.floor_name)}</span></div></td>
                <td class="floor">${_(i.floor_name)}<div class="muted">${_(i.building_name)}</div></td>
                <td class="area">
                  <select data-area-link-select aria-label=${l("האזור של {name}",{name:i.zone_name||l("החדר")})} ?disabled=${this.busy} @change=${d=>void this.apply([{zone_id:i.zone_id,area_id:d.target.value||null}],l("עודכן"))}>
                    <option value="" .selected=${N(this.busy,!i.area_id,i.zone_id)}>${i.status==="suggested"?l("ללא קישור (יש הצעה)"):l("ללא קישור")}</option>
                    ${s.areas.map(d=>o`<option value=${d.area_id} .selected=${N(this.busy,i.area_id===d.area_id,i.zone_id)}>${_(d.name)}${d.floor_name?` · ${_(d.floor_name)}`:""}</option>`)}
                  </select>
                  ${i.status==="suggested"&&i.suggestion?o`<div class="sugline muted" data-area-link-suggestion><sw-icon name="link" size=${12}></sw-icon>${l("הצעה:")} ${_(i.suggestion.area_name)} · ${r(i.suggestion.score)}</div>`:p}
                  ${i.dangling?o`<div class="gone"><sw-icon name="warning" size=${12}></sw-icon>${l("האזור שהיה מקושר כבר לא קיים")}</div>`:p}
                </td>
                <td class="act">${i.area_id?o`<sw-button size="sm" variant="ghost" data-area-link-clear ?disabled=${this.busy} @click=${()=>void this.apply([{zone_id:i.zone_id,area_id:null}],l("נותקו"))}>${l("נתק")}</sw-button>`:p}</td>
              </tr>`)}
            </tbody>
          </table></div>`:s.rows.length?o`<sw-state-panel icon="filter" compact state="empty" heading=${l("אין חדרים שמתאימים לסינון")} actionLabel=${l("נקה סינון")} @action=${()=>{this.filter="all",this.query=""}} data-area-links-empty></sw-state-panel>`:o`<sw-state-panel icon="link" compact state="empty" heading=${l("אין חדרים בתוכניות")} hint=${l("חדרים נוצרים בעורך התוכנית (זיהוי מהתוכנית או ציור ידני).")} data-area-links-empty></sw-state-panel>`}
      ${this.note||this.error?o`<div class="foot">
            ${this.note?o`<span class="msg ok" role="status" data-area-links-note><sw-icon name="check" size=${13}></sw-icon>${this.note}</span>`:p}
            ${this.error?o`<span class="msg err" role="alert" data-area-links-error><sw-icon name="warning" size=${13}></sw-icon>${this.error}</span>`:p}
          </div>`:p}
    </sw-card>`}};f.styles=[M,q`
    :host {
      display: block;
    }
    .counts {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      margin-block-end: var(--sw-s-3);
    }
    .count {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 26px;
      padding: 1px 10px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
    }
    .count b {
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .count.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .count.sug {
      background: var(--sw-accent-soft);
      color: var(--sw-accent-text);
    }
    .count.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .count.ok b,
    .count.sug b,
    .count.err b {
      color: inherit;
    }
    .bar {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      align-items: center;
      margin-block-end: var(--sw-s-3);
    }
    .bar sw-field {
      flex: 0 1 auto;
    }
    .bar .search {
      flex: 1 1 200px;
      min-inline-size: 0;
    }
    .bar input[type='search'] {
      inline-size: 100%;
      min-inline-size: 160px;
    }
    .bar .grow {
      flex: 1;
    }
    .bar .acts {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      align-items: center;
    }
    .tablewrap {
      border-radius: var(--sw-r-md);
      background: var(--sw-well, var(--sw-surface-2));
      overflow: hidden;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      font-size: var(--sw-fs-sm);
    }
    th,
    td {
      text-align: start;
      padding: 8px 12px;
      border-block-end: 1px solid var(--sw-border);
      vertical-align: middle;
    }
    tbody tr:last-child td {
      border-block-end: 0;
    }
    th {
      color: var(--sw-text-2);
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-xs);
    }
    td.pick {
      inline-size: 44px;
    }
    td.pick input {
      inline-size: 18px;
      block-size: 18px;
      margin: 0;
      accent-color: var(--sw-accent);
      cursor: pointer;
    }
    td.room {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    td.act {
      text-align: end;
      inline-size: 1%;
      white-space: nowrap;
    }
    tr[data-status='suggested'] td {
      background: color-mix(in srgb, var(--sw-accent-soft) 45%, transparent);
    }
    @media (hover: hover) and (pointer: fine) {
      tbody tr:hover td {
        background: var(--sw-hover-wash);
      }
    }
    .muted {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-regular);
    }
    select[data-area-link-select] {
      inline-size: 100%;
      max-inline-size: 260px;
      min-block-size: 36px;
      font: inherit;
      padding: 4px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
    }
    select[data-area-link-select]:focus-visible,
    td.pick input:focus-visible {
      outline: var(--sw-focus-w, 2px) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .sugline {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin-block-start: 4px;
      color: var(--sw-accent-text);
    }
    .gone {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-block-start: 4px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger-text);
    }
    /* the floor moves under the room name on a phone (its column folds away; the data stays) */
    .phone {
      display: none;
    }
    @media (max-width: 767px) {
      .phone {
        display: inline;
      }
      .bar .grow {
        display: none;
      }
      .bar .acts {
        flex: 1 1 100%;
      }
      thead {
        display: none;
      }
      tbody tr {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto;
        grid-template-areas: 'pick room act' 'pick area area';
        gap: 6px var(--sw-s-2);
        align-items: center;
        padding: 10px 12px;
        border-block-end: 1px solid var(--sw-border);
      }
      tbody tr:last-child {
        border-block-end: 0;
      }
      tbody tr[data-status='suggested'] {
        background: color-mix(in srgb, var(--sw-accent-soft) 45%, transparent);
      }
      tbody td {
        padding: 0;
        border: 0;
        background: transparent;
      }
      td.pick {
        grid-area: pick;
        inline-size: auto;
        align-self: start;
        padding-block-start: 2px;
      }
      td.room {
        grid-area: room;
      }
      td.floor {
        display: none;
      }
      td.area {
        grid-area: area;
      }
      td.act {
        grid-area: act;
        inline-size: auto;
      }
      select[data-area-link-select] {
        max-inline-size: none;
        min-block-size: 44px;
      }
    }
  `];y([u()],f.prototype,"table",2);y([u()],f.prototype,"error",2);y([u()],f.prototype,"busy",2);y([u()],f.prototype,"note",2);y([u()],f.prototype,"filter",2);y([u()],f.prototype,"query",2);y([u()],f.prototype,"selected",2);f=y([F("plan-area-links-admin")],f);function gs(s,t){const a=String(s.value("map.default_floor")??""),n=s.floorTree.flatMap(r=>(r.buildings??[]).map(i=>({label:`${r.name} ‹ ${i.name}`,floors:i.floors??[]}))).filter(r=>r.floors.length);return o`<div class="row"><span class="lbl">${c("קומת ברירת מחדל במפה")}<span class="muted">${c('הקומה שנפתחת ראשונה כשנכנסים ללשונית "מפת קומה"; אוטומטי: הקומה הראשונה שהמשתמש רשאי לראות. משתמש שאינו רשאי לראות את הקומה שנבחרה מקבל את הקומה הראשונה שלו')}</span></span>
    <sw-field class="ctl"><select data-set-default-floor ?disabled=${!t||!s.canEdit} @change=${r=>s.set("map.default_floor",r.target.value)}>
      <option value="" ?selected=${a===""}>${c("אוטומטי")}</option>
      ${n.map(r=>o`<optgroup label=${r.label}>${r.floors.map(i=>o`<option value=${i.id} ?selected=${i.id===a}>${i.name}</option>`)}</optgroup>`)}
    </select></sw-field></div>`}function bs(s){const t=v(),a=Object.keys(s.draft).length>0,n=s.value("plan.surfaces")??["devices","area"],r=(i,d,h,w)=>o`<sw-field class="ctl"><select data-set=${h} ?disabled=${!t||!s.canEdit}
      @change=${$=>s.set(i,$.target.value)}>${w.map(([$,b])=>o`<option value=${$} ?selected=${String(s.value(i)??d)===$}>${b}</option>`)}</select></sw-field>`;return o`<div class="sections">
    <sw-card heading=${c("מפה")} subheading=${c("איך מפות הקומה נפתחות ומה מוצג בסרגל המפלסים")} data-settings-map>
      ${gs(s,t)}
      <div class="row"><span class="lbl">${c("תצוגת פתיחה של מפה")}<span class="muted">${c("המפה החיה, המפה ההיסטורית ודף האירוע נפתחים בתצוגה הזו כשלקומה יש מבנה; הכפתור 2D / 3D ממשיך להחליף בכל ביקור")}</span></span>
        ${r("map.default_view","2d","map-default-view",[["2d",c("דו-ממד (2D)")],["3d",c("תלת-ממד (3D)")]])}</div>
      <div class="row"><span class="lbl">${c("מפלסים בפתיחת מפה")}<span class="muted">${c("המפלס שמוצג כברירת מחדל בכל מפה; שבבי המפלסים ממשיכים לאפשר מעבר בין מפלסים")}</span></span>
        ${r("plan.levels","all","map-plan-levels",[["all",c("כל המפלסים יחד")],["default",c("מפלס ברירת המחדל של הקומה")]])}</div>
      <div class="row"><span class="lbl">${c("מפלסים של חלל משותף")}<span class="muted">${c('בעורך של הקומה שמציגה חלל משותף (חלל בגובה כפול שהרצפה שלו בקומה אחרת): להציג בסרגל המפלסים גם את מפלסי הקומה שלו ("מפלס ראשי · קומה -1")')}</span></span>
        ${r("map.shared_levels","show","map-shared-levels",[["show",c("מוצגים")],["hide",c("מוסתרים")]])}</div>
      <div class="row" data-plan-surfaces><span class="lbl">${c("התוכנית החיה מחוץ ללשונית המפה")}<span class="muted">${c("איפה עוד מוצגת תוכנית הקומה עם מצבי החדרים; כל מקום לחוד")}</span></span>
        <span class="ctl" style="display:flex;flex-direction:column;gap:6px">
          ${[["devices",c('תצוגת "תוכנית" במסך חשמל והתקנים (העץ נשאר בצד)')],["area",c('כרטיס "על התוכנית" בדף האזור')]].map(([i,d])=>o`<label class="chk"><sw-toggle size="sm" labelHidden in-label label=${d} data-set-plan-surface=${i} ?disabled=${!t||!s.canEdit} .checked=${n.includes(i)} @change=${h=>s.set("plan.surfaces",ss(h)?[...n.filter(w=>w!==i),i]:n.filter(w=>w!==i))}></sw-toggle> ${d}</label>`)}
        </span></div>
      <div class="row" data-camsuggest-distance><span class="lbl">${c("הצעת מצלמה לאזור: טווח מרבי")}<span class="muted">${c('בעורך התוכנית, כפתור "הצע מצלמה קרובה" באזור מציע רק מצלמות שנמצאות בתוך הטווח הזה מקצה האזור, באחוזים מרוחב התוכנית. ההצעה לא נשמרת עד שלוחצים "קבל"')}</span></span>
        ${r("plan.camsuggest_distance","35","camsuggest-distance",[["10","10%"],["20","20%"],["35","35%"],["50","50%"],["75","75%"],["100","100%"]])}</div>
      <div class="row" data-camsuggest-fov><span class="lbl">${c("הצעת מצלמה לאזור: משקל כיוון הצילום")}<span class="muted">${c('מצלמה עם שדה ראייה ידוע שאינה פונה אל האזור יורדת בדירוג; "מרחק בלבד" מתעלם מהכיוון, "חובה" מסתיר מצלמה שמחטיאה את האזור לגמרי')}</span></span>
        ${r("plan.camsuggest_fov","50","camsuggest-fov",[["0",c("מרחק בלבד")],["25",c("נמוך")],["50",c("בינוני")],["75",c("גבוה")],["100",c("חובה")]])}</div>
      <div class="row" data-camsuggest-count><span class="lbl">${c("הצעת מצלמה לאזור: מספר הצעות")}</span>
        ${r("plan.camsuggest_count","3","camsuggest-count",[["1",c("אחת")],["2",c("שתיים")],["3",c("שלוש")]])}</div>
      <!-- PLAN3D-R32-ANSWERS-2438 (owner round 32): the 3D map's rows (room labels, room card, all floors) moved into the one
           "3D map" card below (system-plan-view), with the look dials and the plan wizard's thresholds -->
      ${s.renderSaveRow({tab:"map",hook:"data-save-map",disabled:!a||s.busy||!t,onSave:()=>s.save()})}
      ${t?p:o`<div class="muted">${c("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
    </sw-card>
    <system-plan-view data-section="plan-view"></system-plan-view>
    ${t&&s.canEdit?o`<plan-area-links-admin data-section="area-links"></plan-area-links-admin>`:p}
  </div>`}ds.tabViews.map=bs;
