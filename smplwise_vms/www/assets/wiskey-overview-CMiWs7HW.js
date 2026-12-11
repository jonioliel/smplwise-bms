import{a as D,cT as P,G as y,I as z,cU as C,cV as W,cW as I,cX as K,c as k,q as x,ah as U,cY as j,cZ as H,e as q,c0 as J,c_ as V,c$ as Y,p as G,d0 as X,b as r,A as g,u as A,cJ as Z,d1 as Q,d2 as ee,d3 as te,d4 as se,d5 as ae,d6 as ie,j as ne,k as c,m as re}from"./index-CYOD_03z.js";import"./sw-chip-DneE1kbK.js";import{h as oe}from"./access-B6DvLHRp.js";import{t as h,f as L,U as F}from"./wiskey-format-DpH_lK6g.js";import{T as R,p as le,r as de,l as ce,t as he,f as M,a as N}from"./tts-default-DtY2zhIm.js";import{t as s}from"./wiskey-2Nrc8ggI.js";import"./sw-logo-art-PLtEZJxU.js";var ge=Object.defineProperty,pe=Object.getOwnPropertyDescriptor,d=(e,t,a,i)=>{for(var u=i>1?void 0:i?pe(t,a):t,p=e.length-1,l;p>=0;p--)(l=e[p])&&(u=(i?l(t,a,u):l(u))||u);return i&&u&&ge(t,a,u),u};const T=12,ue=3e4,we=6e4,fe={offline:s("העמדה אינה מחוברת - אין תמונה עדכנית"),unavailable:s("אין תמונה מהמצלמה כרגע"),no_credentials:s("לא הוגדרו פרטי גישה למצלמות העמדות (הגדרות ה־Add-on)"),no_host:s("WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה"),no_media:s("שרת המדיה לא הוגדר, ולכן אין תמונות מצלמה")},me=4e3,ve=500,$e=7e4;function ye(e){const t=e instanceof k?Number(e.body?.details?.retry_after_s):NaN;return Number.isFinite(t)&&t>=0?Math.ceil(t*1e3):$e}const b=500,S={answer:s("מענה"),reject:s("דחייה"),hangUp:s("סיום שיחה")};function E(e){return ie(e)!=="unknown"?{tone:"err",text:x(e),unknown:!1}:{tone:"warn",text:e instanceof k&&e.body?.details?.outcome==="unknown"?s("לא ידוע אם הפקודה בוצעה: {message}",{message:e.message}):s("לא ידוע אם הפקודה בוצעה: לא התקבלה תשובה ברורה מהשרת ({error}). בדקו במצלמה או במקום לפני שמנסים שוב.",{error:x(e)}),unknown:!0}}function be(e){const t=e.acknowledged===!0?s("העמדה אישרה קבלה"):s("לא התקבל אישור קבלה מהעמדה"),a=e.observation==="unavailable"||!e.observed_state?s("מצב השיחה אחרי הפקודה לא נקרא"):`${s("מצב שנצפה אחרי הפקודה: {state}",{state:h(e.observed_state)})}${e.observation==="unchanged"?` (${s("לא השתנה")})`:""}`;return`${s("{command} נשלח",{command:S[e.command]??e.command})} · ${t} · ${a}`}const ke={connection_lost:s("החיבור לתשתית המערכת נותק"),tts_cancelled:s("בוטלה"),tts_generation_timeout:s("ההקראה לא הוכנה בזמן"),tts_generation_failed:s("מנוע ההקראה נכשל"),tts_audio_too_long:s("ההקראה ארוכה מדי"),tts_playback_failed:s("ההשמעה בעמדה נכשלה"),audio_busy:s("ערוץ השמע של העמדה תפוס")};function xe(e){switch(e.state){case"started":return s("הכרזה: נשלחה ל־WisKey");case"generating":return s("הכרזה: מכינה את ההקראה…");case"speaking":return s("הכרזה: מושמעת בעמדה…");case"completed":return s("הכרזה: WisKey סיים להשמיע אותה. אין אישור שנשמעה בפועל.");default:return s("הכרזה: נעצרה ({reason})",{reason:ke[e.reason??""]??e.reason??s("ללא סיבה")})}}function O(e,t){return e.locks.length>1?t.name||s("מנעול {n}",{n:t.physical_index}):""}const _e={version:"demo",api_version:1,default_zone:{kind:"iana",name:"Asia/Jerusalem"},stations:[{id:"d1",name:"שער ראשי",online:!0,call_state:"ringing",sync_state:"synced",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d2",name:"לובי",online:!0,call_state:"idle",sync_state:"synced",lock_enabled:!0,lock_count:2,locks:[{physical_index:1,name:"כניסה"},{physical_index:2,name:"מחסום"}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d3",name:"חניון",online:!0,call_state:"idle",sync_state:"pending",lock_enabled:!1,lock_count:0,locks:[],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d4",name:"מחסן",online:!1,call_state:"unavailable",sync_state:"offline",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!1,camera_entity:null,last_error:null,last_seen:"2026-09-26T19:02:00+03:00",zone:null}]},B={ha_not_configured:{panel:"stale",heading:s("WisKey אינו מחובר בסביבה הזו"),hint:s("ל־Arx אין כאן גישה לתשתית המערכת, ולכן אין נתוני אינטרקום להצגה. במערכת המותקנת המסך מתחבר לאינטגרציית WisKey (hikvision_intercom) מעצמו.")},connecting:{panel:"loading",heading:s("מתחבר ל־WisKey…"),hint:s("הנתונים יופיעו ברגע שתשתית המערכת תענה.")},ha_unavailable:{panel:"stale",heading:s("תשתית המערכת אינה זמינה כרגע"),hint:s("אין חיבור לתשתית המערכת, ולכן אין נתוני אינטרקום עדכניים. החיבור מתחדש אוטומטית.")},not_installed:{panel:"empty",heading:s("אינטגרציית WisKey אינה מותקנת"),hint:s("תשתית המערכת לא מכירה את הפקודות של WisKey (hikvision_intercom). אחרי התקנה המסך יתחבר אליה מעצמו תוך כמה דקות.")},forbidden:{panel:"forbidden",heading:s("WisKey דחה את הגישה של Arx"),hint:s("המשתמש של המערכת אינו מורשה בהרשאות של WisKey, ולכן אין נתונים להצגה.")},error:{panel:"error",heading:s("WisKey החזיר שגיאה"),hint:s("הבקשה ל־WisKey לא הושלמה. הניסיון יחזור אוטומטית.")}};function Te(e,t){const a=e==="ready"?"live":e==="connecting"?"unknown":e==="forbidden"?"forbidden":e==="error"?"error":"offline",i=e==="ready"?`${s("מחובר ל־WisKey")}${t?` ${t}`:""}`:e==="connecting"?s("מתחבר"):s("לא מחובר");return{kind:a,label:i}}let o=class extends D{constructor(){super(...arguments),this.feed=null,this.caps=P,this.error="",this.forbidden=!1,this.query="",this.filter="all",this.page=0,this.confirmRelease=null,this.releasing=new Set,this.results={},this.held={},this.callBusy=new Set,this.armed=null,this.holdTimer=0,this.speakFor=null,this.engines=null,this.enginesNote="",this.ttsEngine="",this.ttsLanguage="",this.ttsMessage="",this.ttsBusy=!1,this.ttsError="",this.ttsStatus={},this.ttsFixed=R,this.ttsPreselected="",this.ttsMissingEngine=null,this.ttsMissingLanguage=null,this.enginesAt=0,this.armTimer=0,this.posterBust=Date.now(),this.stillFailed={},this.posterTimer=0,this.cameraAccess={},this.stop=null,this.poll=0,this.loading=!1,this.loadAgain=!1}connectedCallback(){if(super.connectedCallback(),!!y()){if(!z("access.read")){this.forbidden=!0;return}this.load(),this.posterTimer=window.setInterval(()=>{document.hidden||(this.posterBust=Date.now())},we),this.stop=C(e=>{e.type==="intercom_tts"?this.ttsStatus={...this.ttsStatus,[e.status.station_id]:e.status}:e.type!=="heartbeat"&&this.load()},e=>{this.setPolling(!e),e&&this.load()})}}disconnectedCallback(){super.disconnectedCallback(),this.stop?.(),this.stop=null,this.setPolling(!1),window.clearInterval(this.posterTimer),window.clearTimeout(this.armTimer),window.clearTimeout(this.holdTimer)}setPolling(e){window.clearInterval(this.poll),this.poll=e?window.setInterval(()=>void this.load(),ue):0}async load(){if(this.loading){this.loadAgain=!0;return}this.loading=!0;try{do{this.loadAgain=!1;try{this.feed=await W(),I().then(e=>this.caps=K(e)),this.error="",this.dropStaleArm()}catch(e){e instanceof k&&e.status===403?this.forbidden=!0:this.error=x(e)}}while(this.loadAgain)}finally{this.loading=!1}}canAct(){return y()&&U("access.call")}canOpen(e){const t=this.feed?.door_access;return y()&&(t?!!t[e.id]:oe(a=>z(a)))}setResult(e,t,a,i){this.results={...this.results,[e]:i?{tone:t,text:a,door:i}:{tone:t,text:a}}}isHeld(e){return(this.held[e]??0)>Date.now()}hold(e,t){const a=Date.now()+t;this.held={...this.held,[e]:Math.max(this.held[e]??0,a)},window.clearTimeout(this.holdTimer);const i=Math.min(...Object.values(this.held).filter(u=>u>Date.now()));Number.isFinite(i)&&(this.holdTimer=window.setTimeout(()=>this.held={...this.held},i-Date.now()+50))}askRelease(e,t){const a=`${e.id}/${t.physical_index}`;this.releasing.has(a)||this.isHeld(a)||(this.confirmRelease={station:e,lock:t})}async doRelease(){const e=this.confirmRelease;if(!e)return;const t=`${e.station.id}/${e.lock.physical_index}`;if(!(this.releasing.has(t)||this.isHeld(t))){this.releasing=new Set([...this.releasing,t]);try{const a=j(await H(e.station.id,e.lock.physical_index)),i=q(new Date,{seconds:!0});this.setResult(e.station.id,a.tone==="info"?"info":"ok",`${a.text} · ${i}`,a.outcome)}catch(a){const i=E(a);this.setResult(e.station.id,i.tone,i.text,J(a).outcome),(i.unknown||a instanceof k&&a.code==="intercom_release_in_progress")&&this.hold(t,ye(a))}finally{const a=new Set(this.releasing);a.delete(t),this.releasing=a,this.confirmRelease===e&&(this.confirmRelease=null)}}}onCall(e,t,a){if(this.callBusy.has(t.id)||this.feed?.state!=="ready"||e.detail>1)return;const i=this.armed;if(i&&i.id===t.id&&i.command===a&&i.callState===t.call_state){if(performance.now()-i.at<ve)return;window.clearTimeout(this.armTimer),this.armed=null,this.sendCall(t,a);return}window.clearTimeout(this.armTimer),this.armed={id:t.id,command:a,at:performance.now(),callState:t.call_state},this.armTimer=window.setTimeout(()=>this.armed=null,me)}dropStaleArm(){const e=this.armed;if(!e)return;const t=this.feed?.overview?.stations.find(a=>a.id===e.id);(this.feed?.state!=="ready"||!t||!t.online||t.call_state!==e.callState)&&(window.clearTimeout(this.armTimer),this.armed=null)}async sendCall(e,t){this.callBusy=new Set([...this.callBusy,e.id]);try{const a=await V(e.id,t);a.call&&this.setResult(e.id,a.call.acknowledged===!0?"ok":"warn",be(a.call))}catch(a){const i=E(a);this.setResult(e.id,i.tone,i.text)}finally{const a=new Set(this.callBusy);a.delete(e.id),this.callBusy=a,this.load()}}openSpeak(e){this.speakFor=e,this.ttsMessage="",this.ttsError="",!this.engines||Date.now()-this.enginesAt>6e4?this.loadEngines():this.applyFixed()}async loadEngines(){this.enginesNote="",this.enginesAt=Date.now();try{const e=await Y();e.tts?(this.engines=e.tts,await this.applyFixed(),e.tts.engines.length||(this.enginesNote=s("אין בתשתית המערכת מנוע הקראה (TTS) ש־WisKey יכול להשתמש בו."))):this.enginesNote=e.state==="unsupported"?s("גרסת WisKey המותקנת אינה תומכת בהכרזות."):s("רשימת מנועי ההקראה אינה זמינה כרגע ({reason}).",{reason:e.last_error??e.state})}catch(e){this.enginesNote=x(e)}}async applyFixed(){try{this.ttsFixed=le(await G())}catch{this.ttsFixed=R}const e=de(this.engines,this.ttsFixed);this.ttsEngine=e.engine,this.ttsLanguage=e.language,this.ttsPreselected=e.engine,this.ttsMissingEngine=e.missingEngine,this.ttsMissingLanguage=e.missingLanguage}pickEngine(e){this.ttsEngine=e,this.ttsLanguage=ce(this.engines,e,this.ttsFixed),this.ttsMissingLanguage=null}async speak(){const e=this.speakFor,t=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ");if(!(!e||this.ttsBusy||!this.ttsEngine||!t||t.length>b)){this.ttsBusy=!0,this.ttsError="";try{const a=await X(e.id,{engine_id:this.ttsEngine,language:this.ttsLanguage||null,message:t}),i=this.ttsStatus[e.id],u=p=>["started","generating","speaking","completed","closed"].indexOf(p.state);a.tts&&!(i&&i.at>=a.tts.at&&u(i)>u(a.tts))&&(this.ttsStatus={...this.ttsStatus,[e.id]:a.tts}),this.speakFor=null}catch(a){const i=E(a);i.unknown?(this.speakFor=null,this.setResult(e.id,i.tone,i.text)):this.ttsError=i.text}finally{this.ttsBusy=!1}}}render(){return y()?this.forbidden?r`<sw-page heading=${h("wk4_entry_center")}><sw-state-panel data-wiskey-state="no_permission" state="forbidden" heading=${s("אין לך הרשאת צפייה בבקרת הכניסה")} hint=${s("נדרשת ההרשאה צפייה בבקרת כניסה (WisKey). פנה למנהל המערכת.")}></sw-state-panel></sw-page>`:this.feed?this.renderPage(this.feed,!1):r`<sw-page heading=${h("wk4_entry_center")}>${this.error?r`<sw-state-panel data-wiskey-state="load_error" state="error" heading=${s("לא ניתן לטעון את מרכז הכניסה")} hint=${this.error}></sw-state-panel>`:r`<sw-state-panel state="loading"></sw-state-panel>`}</sw-page>`:this.renderPage({state:"ready",configured:!0,fresh:!0,fetched_at:null,last_error:null,overview:_e},!0)}renderPage(e,t){const a=e.overview;this.cameraAccess=e.camera_access??{};const i=`${h("wk4_entry_intro")}${this.canAct()||Object.values(this.feed?.door_access??{}).some(Boolean)?"":` · ${s("צפייה בלבד")}`}${t?` · ${s("נתוני הדגמה")}`:""}`;return r`<sw-page heading=${h("wk4_entry_center")} subheading=${i} wide>
      ${this.renderFeedBadge(e,t)}
      ${a&&e.state!=="ready"?this.renderStaleNote(e):g}
      ${this.error?r`<div class="note err" role="status">${this.error}</div>`:g}
      ${a?this.renderOverview(a):this.renderFeedPanel(e)}
      ${this.confirmRelease?this.renderReleaseConfirm():g}
      ${this.speakFor?this.renderSpeak():g}
    </sw-page>`}renderReleaseConfirm(){const{station:e,lock:t}=this.confirmRelease,a=O(e,t),i=this.releasing.has(`${e.id}/${t.physical_index}`);return r`<sw-dialog open heading=${s("שחרור דלת")} subheading=${a?`${e.name} · ${a}`:e.name} data-wiskey-release-dialog @close=${()=>this.confirmRelease=null}>
      <p>${s("פקודת שחרור תישלח עכשיו לעמדה")} <b>${e.name}</b>${a?r` (${a})`:g}. ${s("המנעול ישתחרר לזמן שמוגדר בעמדה עצמה, וכל מי שנמצא ליד הדלת יוכל להיכנס.")}</p>
      <p class="muted">${s("הפעולה נרשמת ביומן הביקורת של Arx בשמך. תשובת WisKey מאשרת רק שהפקודה התקבלה - לא שהדלת נפתחה בפועל.")}</p>
      <div slot="footer">
        <sw-button variant="ghost" data-wiskey-release-cancel @click=${()=>this.confirmRelease=null}>${s("ביטול")}</sw-button>
        <sw-button variant="danger" icon="unlock" data-wiskey-release-confirm ?disabled=${i} @click=${()=>void this.doRelease()}>${i?s("שולח…"):s("שחרר את הדלת")}</sw-button>
      </div>
    </sw-dialog>`}renderSpeak(){const e=this.speakFor,t=this.engines?.engines.find(l=>l.engine_id===this.ttsEngine),a=t?.supported_languages??[],i=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ").length,u=!!t&&i>0&&i<=b&&!this.ttsBusy,p=he().dialog;return r`<sw-dialog open heading=${s("הכרזה בעמדה")} subheading=${e.name} data-wiskey-tts-dialog @close=${()=>this.speakFor=null}>
      <div class="form">
        ${this.ttsMissingEngine?r`<div class="note warn" role="status" data-wiskey-tts-engine-missing>${M(p.missingEngine,{engine:this.ttsMissingEngine})}</div>`:g}
        ${this.ttsMissingLanguage&&this.ttsLanguage?r`<div class="note warn" role="status" data-wiskey-tts-language-missing>${M(p.missingLanguage,{language:N(this.ttsMissingLanguage),auto:N(this.ttsLanguage)})}</div>`:g}
        ${this.engines?.engines.length?r`<sw-field label=${s("מנוע הקראה (תשתית המערכת)")} hint=${this.ttsEngine&&this.ttsPreselected&&this.ttsEngine!==this.ttsPreselected?p.overridden:""}>
                <sw-dropdown block data-wiskey-tts-engine label=${s("מנוע הקראה")} placeholder=${p.pickEngine} .value=${this.ttsEngine}
                  .items=${this.engines.engines.map(l=>({id:l.engine_id,label:l.engine_id===this.ttsFixed.engine?`${l.name} · ${p.fixedTag}`:l.name}))}
                  @change=${l=>this.pickEngine(l.detail.id)}></sw-dropdown>
              </sw-field>
              ${a.length?r`<sw-field label=${s("שפה")}>
                    <sw-dropdown block data-wiskey-tts-language label=${s("שפה")} .value=${this.ttsLanguage}
                      .items=${a.map(l=>({id:l,label:l}))}
                      @change=${l=>this.ttsLanguage=l.detail.id}></sw-dropdown>
                  </sw-field>`:g}
              <sw-field label=${s("ההודעה")} hint=${`${i}/${b}`}>
                <textarea data-wiskey-tts-message rows="3" maxlength=${b} .value=${this.ttsMessage} @input=${l=>this.ttsMessage=l.target.value}></textarea>
              </sw-field>`:r`<div class="muted" data-wiskey-tts-engines-state>${this.enginesNote||s("טוען את מנועי ההקראה…")}</div>`}
        <div class="note info" data-wiskey-tts-external>${s("ההודעה תושמע ברמקול של העמדה {station}. הטקסט נשלח למנוע ההקראה שנבחר בתשתית המערכת - אם זהו שירות ענן, הטקסט יוצא מהמבנה. ההכרזה נרשמת ביומן הביקורת בשמך, בלי הטקסט.",{station:e.name})}</div>
        ${this.ttsError?r`<div class="note err" role="alert" data-wiskey-tts-error>${this.ttsError}</div>`:g}
      </div>
      <div slot="footer">
        <sw-button variant="ghost" @click=${()=>this.speakFor=null}>${s("ביטול")}</sw-button>
        <sw-button variant="primary" icon="volume" data-wiskey-tts-send ?disabled=${!u} @click=${()=>void this.speak()}>${this.ttsBusy?s("שולח…"):s("השמע בעמדה")}</sw-button>
      </div>
    </sw-dialog>`}renderFeedBadge(e,t){if(t)return r`<sw-badge slot="actions" kind="neutral" label=${s("נתוני הדגמה")}></sw-badge>`;const{kind:a,label:i}=Te(e.state,e.overview?.version);return r`<sw-badge slot="actions" data-wiskey-feed=${e.state} kind=${a} label=${i}></sw-badge>`}renderFeedPanel(e){const t=B[e.state==="ready"?"error":e.state];return r`<sw-state-panel icon="door" data-wiskey-state=${e.state} state=${t.panel} heading=${t.heading} hint=${t.hint}></sw-state-panel>`}renderStaleNote(e){return r`<div class="note stale" role="status" data-wiskey-stale>
      <sw-icon name="offline" size=${16}></sw-icon>
      <span>${B[e.state==="ready"?"error":e.state].heading}. ${s("מוצג המידע האחרון שהתקבל")}${e.fetched_at?r` (<bdi>${L(e.fetched_at,A(),e.overview?.default_zone??F)}</bdi>)`:g} - ${s("ייתכן שאינו עדכני.")}</span>
    </div>`}renderOverview(e){const t=e.stations,a=t.filter(n=>n.call_state==="ringing"&&n.online),i=t.filter(n=>!n.online||!!n.last_error||n.sync_state==="pending"),u=this.query.trim().toLocaleLowerCase(),p=t.filter(n=>n.name.toLocaleLowerCase().includes(u)?this.filter==="all"||this.filter==="online"&&n.online||this.filter==="attention"&&i.includes(n):!1),l=Math.max(1,Math.ceil(p.length/T)),w=Math.min(this.page,l-1),m=p.slice(w*T,(w+1)*T),v=e.default_zone??F;return r`
      <!-- AUDIT30-H (finding 7): the two summary tiles are the shared compact <sw-kpi> (60 px, DESIGN.md "KPI tile"), not the tall cards tile -->
      <div class="stats" data-wiskey-stats aria-label=${s("סיכום")}>
        <sw-kpi layout="compact" icon="door" tone=${t.length&&t.every(n=>n.online)?"live":t.some(n=>!n.online)?"offline":"neutral"} label=${h("online_stations")} value=${`⁦${t.filter(n=>n.online).length} / ${t.length}⁩`}></sw-kpi>
        <sw-kpi layout="compact" icon="bell" tone=${a.length?"stale":"neutral"} label=${h("ringing_now")} value=${String(a.length)}></sw-kpi>
      </div>
      <div class=${i.length?"layout with-side":"layout"}>
        <div class="main">
          <div class="toolbar">
            <label class="search"><sw-icon name="search" size=${16}></sw-icon><input type="search" data-wiskey-search aria-label=${h("wall_search")} placeholder=${h("wall_search")} .value=${this.query} @input=${n=>{this.query=n.target.value,this.page=0}} /></label>
            <div class="filters" role="group" aria-label=${h("wk4_door_filter")}>
              ${["all","online","attention"].map(n=>r`<sw-chip data-wiskey-filter=${n} ?selected=${this.filter===n} aria-pressed=${this.filter===n} @click=${()=>{this.filter=n,this.page=0}}>${h("wk4_filter_"+n)}</sw-chip>`)}
            </div>
            <span class="count" data-wiskey-count>${p.length} ${h("devices")}</span>
          </div>
          ${p.length?r`<div class="grid">${Z(m,n=>n.id,n=>this.renderDoor(n,v))}</div>`:r`<sw-state-panel icon="door" compact state="empty" data-wiskey-empty heading=${t.length?s("לא נמצאו דלתות תואמות"):h("no_stations")}></sw-state-panel>`}
          ${l>1?r`<div class="pager">
                <sw-button size="sm" variant="ghost" ?disabled=${w===0} @click=${()=>this.page=w-1}>${h("wall_previous")}</sw-button>
                <span role="status"><bdi>${w+1} / ${l}</bdi></span>
                <sw-button size="sm" variant="ghost" ?disabled=${w+1>=l} @click=${()=>this.page=w+1}>${h("wall_next")}</sw-button>
              </div>`:g}
        </div>
        ${i.length?r`<aside class="side">
              <sw-card heading=${h("access_attention")} data-wiskey-attention>
                <!-- AUDIT30-H2 (owner/lead: like "מצלצל"): the count is a filled amber field, solid edge, not the dashed stale-data look (i18n-keep: an HTML comment of the template, never shown) -->
                <sw-badge slot="actions" kind="stale" filled data-wiskey-attention-count label=${String(i.length)}></sw-badge>
                ${i.slice(0,5).map(n=>r`<div class="attn"><strong>${n.name}</strong><small>${n.online?n.last_error||h("pending_sync"):h("offline")}</small></div>`)}
              </sw-card>
            </aside>`:g}
      </div>
    `}renderDoor(e,t){const a=e.online?e.call_state==="ringing"?"ringing":"online":"offline",i=a==="offline"?"offline":a==="ringing"?"stale":"live";return r`<article class="door ${a}" data-wiskey-door=${e.id} data-status=${a}>
      <div class="door-head">
        <span class="ic"><sw-icon name=${e.online?"door":"offline"} size=${18}></sw-icon></span>
        <div class="title">
          <b title=${e.name}>${e.name}</b>
          <small>${!e.online&&e.last_seen?r`${h("last_seen")}: <bdi>${L(e.last_seen,A(),t)}</bdi>`:h("access_by_permissions")}</small>
        </div>
        <sw-badge kind=${i} ?filled=${a==="ringing"} data-wiskey-door-badge=${a} label=${h(a)}></sw-badge>
      </div>
      ${a==="ringing"?r`<div class="ring" role="status"><sw-icon name="bell" size=${14}></sw-icon>${h("ringing")}</div>`:g}
      ${this.renderStill(e)}
      <div class="facts">
        <span>${e.lock_enabled?e.lock_count>1?`${h("lock_enabled")} · ${e.lock_count}`:h("lock_enabled"):h("camera_only")}</span>
        <span>${s("סנכרון: {state}",{state:h(e.sync_state)})}</span>
        ${e.online&&e.call_state!=="ringing"?r`<span>${s("שיחה: {state}",{state:h(e.call_state)})}</span>`:g}
      </div>
      ${this.canAct()||this.canOpen(e)?this.renderActions(e):g}
    </article>`}renderStill(e){if(!e.camera_entity)return g;const t=this.posterBust,a=Q("go2rtc")?this.cameraAccess[e.id]??"ready":"no_media",i=e.online?a!=="ready"?a:this.stillFailed[e.id]===t?"unavailable":"image":"offline";return r`<div class="still" data-wiskey-camera=${e.id} data-camera-state=${i}>
      ${i==="image"?r`<img
              src=${ee(e.id,t)}
              alt=${`${s("מצלמה")} · ${e.name}`}
              decoding="async"
              @error=${()=>this.stillFailed={...this.stillFailed,[e.id]:t}}
            /><span class="tag">${s("צילום")}</span>`:r`<div class="none" role="status">
            <sw-icon name=${i==="offline"?"offline":"camera"} size=${20}></sw-icon>
            <span>${fe[i]}</span>
          </div>`}
    </div>`}renderActions(e){const t=this.feed?.state==="ready",a=e.lock_enabled?e.locks.filter(n=>te(this.caps,e.id,n.physical_index).allowed):[],i=e.online&&e.call_state==="ringing",u=e.online&&e.call_state==="in_call",p=this.results[e.id],l=this.ttsStatus[e.id],w=l?.state==="closed"?"warn":"ok",m=e.lock_enabled&&e.locks.length&&this.canOpen(e)?se(this.caps):"",v=this.canAct()&&ae(this.caps,e.id).allowed;return r`<div class="actions" data-wiskey-actions=${e.id}>
      ${m?r`<p class="muted" role="note" data-wiskey-caps-unread=${this.caps.fallback?"fallback":"strict"}>${m}</p>`:g}
      ${(i||u)&&v?r`<div class="row call" role="group" aria-label=${s("שליטה בשיחה")} data-wiskey-call>
            ${(i?["answer","reject"]:["hangUp"]).map(n=>{const f=this.armed?.id===e.id&&this.armed.command===n&&this.armed.callState===e.call_state;return r`<sw-button
                size="sm"
                variant=${n==="answer"?"primary":"danger"}
                icon=${n==="answer"?"check":"close"}
                data-wiskey-call-command=${n}
                data-armed=${f?"true":"false"}
                ?disabled=${!t||this.callBusy.has(e.id)}
                @click=${$=>this.onCall($,e,n)}
                >${f?s("לחצו שוב ל{action}",{action:S[n]}):S[n]}</sw-button
              >`})}
          </div>`:g}
      <div class="row">
        ${(this.canOpen(e)?a:[]).map(n=>{const f=O(e,n),$=`${e.id}/${n.physical_index}`,_=this.isHeld($);return r`<sw-button
            size="sm"
            icon="unlock"
            data-wiskey-release=${n.physical_index}
            data-held=${_?"true":"false"}
            ?disabled=${!t||!e.online||this.releasing.has($)||_}
            @click=${()=>this.askRelease(e,n)}
            >${_?s("ממתין לבירור…"):f?s("שחרור {name}",{name:f}):s("שחרור דלת")}</sw-button
          >`})}
        ${e.online&&v?r`<sw-button size="sm" variant="ghost" icon="volume" data-wiskey-speak ?disabled=${!t} @click=${()=>this.openSpeak(e)}>${s("הכרזה")}</sw-button>`:g}
      </div>
      ${p?r`<div class="result ${p.tone}" role="status" data-wiskey-result data-door-outcome=${p.door??g}>${p.text}</div>`:g}
      ${l?r`<div class="result ${w}" role="status" data-wiskey-tts-status=${l.state}>${xe(l)}</div>`:g}
    </div>`}};o.styles=ne`
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--sw-kpi-compact-col-min, 168px), 240px));
      gap: 12px;
    }
    @media (max-width: 600px) {
      .stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    .layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 14px;
      align-items: start;
    }
    @media (min-width: 1001px) {
      .layout.with-side {
        grid-template-columns: minmax(0, 1fr) 300px;
      }
    }
    .main,
    .side {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
    }
    .search {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding-inline: 10px;
      min-block-size: 34px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
      color: var(--sw-text-3);
      flex: 1 1 220px;
      max-inline-size: 360px;
      transition: border-color var(--sw-t-fast) var(--sw-ease), box-shadow var(--sw-t-fast) var(--sw-ease);
    }
    /* ROUND4-LEFTOVERS-2390 (WP9): the search field states as on the stations screen (WKWATER) - a hover edge only under a
       fine hovering pointer, a focus ring on the field (the input itself has no outline), 44 px on a touch screen */
    @media (hover: hover) and (pointer: fine) {
      .search:hover {
        border-color: var(--sw-text-3);
      }
    }
    .search:focus-within {
      border-color: var(--sw-accent);
      box-shadow: 0 0 0 3px var(--sw-accent-soft);
    }
    @media (pointer: coarse) {
      .search {
        min-block-size: 44px;
      }
    }
    .search input {
      border: 0;
      outline: 0;
      background: transparent;
      font: inherit;
      color: var(--sw-text);
      inline-size: 100%;
    }
    .filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .count {
      margin-inline-start: auto;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-sm);
      font-variant-numeric: tabular-nums;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 12px;
    }
    /* R5-SECURITY: a station card is the hero step of this screen (radius lg, shadow 2); a ringing one is a FILLED warning field,
       an offline one steps down a tone */
    .door {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding: 14px 16px;
      background: var(--sw-surface);
      border: 1px solid transparent;
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-2), inset 0 1px 0 var(--sw-highlight);
      min-inline-size: 0;
      transition: box-shadow var(--sw-t-fast) var(--sw-ease), background var(--sw-t-state) var(--sw-ease);
    }
    .door.ringing {
      border-color: color-mix(in srgb, var(--sw-warning) 55%, transparent);
      background: var(--sw-warning-soft);
      box-shadow: var(--sw-shadow-2), 0 0 0 3px color-mix(in srgb, var(--sw-warning) 30%, transparent);
    }
    .door.offline {
      background: var(--sw-surface-2);
      box-shadow: var(--sw-shadow-1);
    }
    .door-head {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .ic {
      display: grid;
      place-items: center;
      inline-size: 44px;
      block-size: 44px;
      border-radius: var(--sw-r-md);
      background: var(--sw-live-soft);
      color: var(--sw-success);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 28%, transparent);
      flex: none;
    }
    .door.offline .ic {
      background: var(--sw-offline-soft);
      color: var(--sw-offline);
    }
    .door.ringing .ic {
      background: var(--sw-warning-soft);
      color: var(--sw-warning);
    }
    .title {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-inline-size: 0;
    }
    .title b {
      /* R5-SECURITY: the station's name is the card's display line - 17/800 in the heading ink */
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--sw-heading, var(--sw-text));
      line-height: 1.15;
    }
    .title small {
      font-size: var(--sw-fs-sm);
    }
    small,
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ring {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      align-self: flex-start;
      padding: 4px 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-warning);
      /* ROUND4-LEFTOVERS-2390 (WP9): white on the amber fill read 2.2:1 (classic) - the ink for a warning fill */
      color: var(--sw-on-warning);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      box-shadow: var(--sw-shadow-1);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .facts b {
      color: var(--sw-heading, var(--sw-text));
    }
    /* R5-SECURITY: the badges of this screen read as fields - 12.5/700 on 22 px */
    sw-badge {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      line-height: 18px;
      padding-block: 2px;
    }
    .attn strong {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .attn small {
      font-size: var(--sw-fs-sm);
    }
    .still {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      background: var(--sw-surface-3);
    }
    .still img {
      display: block;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .still .tag {
      /* sw-camera-tile's own "צילום" (still) tag */
      position: absolute;
      inset-inline-end: 8px;
      inset-block-start: 8px;
      font-size: var(--sw-fs-2xs);
      letter-spacing: 0.04em;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 1px 6px;
    }
    .still .none {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      block-size: 100%;
      padding: 8px;
      text-align: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .pager {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-variant-numeric: tabular-nums;
    }
    .attn {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-block: 8px;
      border-block-end: 1px solid var(--sw-border);
    }
    .attn:last-child {
      border-block-end: 0;
    }
    .note {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
    }
    .note.stale {
      background: var(--sw-stale-soft);
      color: var(--sw-text);
    }
    .note.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .note.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .note.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
      align-items: flex-start;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--sw-border);
    }
    .actions .row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .result {
      padding: 6px 10px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-xs);
      line-height: 1.4;
    }
    .result.ok {
      background: var(--sw-live-soft);
      color: var(--sw-text);
    }
    .result.info {
      background: var(--sw-surface-2);
      color: var(--sw-text-2);
    }
    .result.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-text);
    }
    .result.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    .form {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    textarea {
      resize: vertical;
      min-block-size: 72px;
    }
  `;d([c()],o.prototype,"feed",2);d([c()],o.prototype,"caps",2);d([c()],o.prototype,"error",2);d([c()],o.prototype,"forbidden",2);d([c()],o.prototype,"query",2);d([c()],o.prototype,"filter",2);d([c()],o.prototype,"page",2);d([c()],o.prototype,"confirmRelease",2);d([c()],o.prototype,"releasing",2);d([c()],o.prototype,"results",2);d([c()],o.prototype,"held",2);d([c()],o.prototype,"callBusy",2);d([c()],o.prototype,"armed",2);d([c()],o.prototype,"speakFor",2);d([c()],o.prototype,"engines",2);d([c()],o.prototype,"enginesNote",2);d([c()],o.prototype,"ttsEngine",2);d([c()],o.prototype,"ttsLanguage",2);d([c()],o.prototype,"ttsMessage",2);d([c()],o.prototype,"ttsBusy",2);d([c()],o.prototype,"ttsError",2);d([c()],o.prototype,"ttsStatus",2);d([c()],o.prototype,"ttsFixed",2);d([c()],o.prototype,"ttsPreselected",2);d([c()],o.prototype,"ttsMissingEngine",2);d([c()],o.prototype,"ttsMissingLanguage",2);d([c()],o.prototype,"posterBust",2);d([c()],o.prototype,"stillFailed",2);o=d([re("wiskey-overview")],o);export{o as WiskeyOverview};
