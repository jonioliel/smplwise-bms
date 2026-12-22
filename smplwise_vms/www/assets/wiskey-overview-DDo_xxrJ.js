import{a as G,dc as H,dd as E,m as b,O as f,W as A,de as V,p as F,df as q,at as P,dg as O,e as Y,dh as J,di as X,A as g,bS as Z,b as n,dj as Q,dk as ee,dl as te,c as x,z as _,dm as se,dn as ie,g as ae,ce as ne,dp as re,dq as oe,dr as le,u as R,d1 as de,d2 as ce,ds as he,dt as ue,du as ge,dv as pe,n as we,o as u,q as me}from"./index-D4Q_S1Ro.js";import"./sw-chip-Jc3DASXF.js";import{S as fe,c as L,a as ve,P as I,s as $e,p as ye,b as be,d as ke,v as xe,L as N,g as _e,e as Te,l as Ee}from"./wk-station-picture-C1LYKkGQ.js";import{h as Le}from"./access-BesqUsH1.js";import{t as p,f as D,U as C}from"./wiskey-format-BmgAfcjB.js";import{T as B,p as Se,r as ze,l as Me,t as Ae,f as W,a as K}from"./tts-default-CPtZy3l3.js";import{t as i}from"./wiskey-D6qaKcKA.js";import"./sw-logo-art-PLtEZJxU.js";var Fe=Object.defineProperty,Pe=Object.getOwnPropertyDescriptor,h=(e,t,s,a)=>{for(var o=a>1?void 0:a?Pe(t,s):t,d=e.length-1,c;d>=0;d--)(c=e[d])&&(o=(a?c(t,s,o):c(o))||o);return a&&o&&Fe(t,s,o),o};const S=12,Oe=3e4,Re=6e4,Ie={offline:i("העמדה אינה מחוברת - אין תמונה עדכנית"),unavailable:i("אין תמונה מהמצלמה כרגע"),no_credentials:i("לא הוגדרו פרטי גישה למצלמות העמדות (הגדרות ה־Add-on)"),no_host:i("WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה"),no_media:i("שרת המדיה לא הוגדר, ולכן אין תמונות מצלמה"),bridge_too_old:i("רכיב החיבור ישן מדי להצגת מצלמת העמדה - יש לעדכן אותו לגרסה 0.3.1 ומעלה"),needs_admin:i("מצלמת העמדה תוצג אחרי שמנהל יפתח אותה פעם אחת או יפעיל לה שידור חי בהגדרות המצלמות")},Ne=4e3,De=500,Ce=7e4;function Be(e){const t=e instanceof x?Number(e.body?.details?.retry_after_s):NaN;return Number.isFinite(t)&&t>=0?Math.ceil(t*1e3):Ce}const k=500,M={answer:i("מענה"),reject:i("דחייה"),hangUp:i("סיום שיחה")};function z(e){return pe(e)!=="unknown"?{tone:"err",text:_(e),unknown:!1}:{tone:"warn",text:e instanceof x&&e.body?.details?.outcome==="unknown"?i("לא ידוע אם הפקודה בוצעה: {message}",{message:e.message}):i("לא ידוע אם הפקודה בוצעה: לא התקבלה תשובה ברורה מהשרת ({error}). בדקו במצלמה או במקום לפני שמנסים שוב.",{error:_(e)}),unknown:!0}}function We(e){const t=e.acknowledged===!0?i("העמדה אישרה קבלה"):i("לא התקבל אישור קבלה מהעמדה"),s=e.observation==="unavailable"||!e.observed_state?i("מצב השיחה אחרי הפקודה לא נקרא"):`${i("מצב שנצפה אחרי הפקודה: {state}",{state:p(e.observed_state)})}${e.observation==="unchanged"?` (${i("לא השתנה")})`:""}`;return`${i("{command} נשלח",{command:M[e.command]??e.command})} · ${t} · ${s}`}const Ke={connection_lost:i("החיבור לתשתית המערכת נותק"),tts_cancelled:i("בוטלה"),tts_generation_timeout:i("ההקראה לא הוכנה בזמן"),tts_generation_failed:i("מנוע ההקראה נכשל"),tts_audio_too_long:i("ההקראה ארוכה מדי"),tts_playback_failed:i("ההשמעה בעמדה נכשלה"),audio_busy:i("ערוץ השמע של העמדה תפוס")};function Ue(e){switch(e.state){case"started":return i("הכרזה: נשלחה ל־WisKey");case"generating":return i("הכרזה: מכינה את ההקראה…");case"speaking":return i("הכרזה: מושמעת בעמדה…");case"completed":return i("הכרזה: WisKey סיים להשמיע אותה. אין אישור שנשמעה בפועל.");default:return i("הכרזה: נעצרה ({reason})",{reason:Ke[e.reason??""]??e.reason??i("ללא סיבה")})}}function U(e,t){return e.locks.length>1?t.name||i("מנעול {n}",{n:t.physical_index}):""}const je={version:"demo",api_version:1,default_zone:{kind:"iana",name:"Asia/Jerusalem"},stations:[{id:"d1",name:"שער ראשי",online:!0,call_state:"ringing",sync_state:"synced",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d2",name:"לובי",online:!0,call_state:"idle",sync_state:"synced",lock_enabled:!0,lock_count:2,locks:[{physical_index:1,name:"כניסה"},{physical_index:2,name:"מחסום"}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d3",name:"חניון",online:!0,call_state:"idle",sync_state:"pending",lock_enabled:!1,lock_count:0,locks:[],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d4",name:"מחסן",online:!1,call_state:"unavailable",sync_state:"offline",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!1,camera_entity:null,last_error:null,last_seen:"2026-09-26T19:02:00+03:00",zone:null}]},j={ha_not_configured:{panel:"stale",heading:i("WisKey אינו מחובר בסביבה הזו"),hint:i("ל־Arx אין כאן גישה לתשתית המערכת, ולכן אין נתוני אינטרקום להצגה. במערכת המותקנת המסך מתחבר לאינטגרציית WisKey (hikvision_intercom) מעצמו.")},connecting:{panel:"loading",heading:i("מתחבר ל־WisKey…"),hint:i("הנתונים יופיעו ברגע שתשתית המערכת תענה.")},ha_unavailable:{panel:"stale",heading:i("תשתית המערכת אינה זמינה כרגע"),hint:i("אין חיבור לתשתית המערכת, ולכן אין נתוני אינטרקום עדכניים. החיבור מתחדש אוטומטית.")},not_installed:{panel:"empty",heading:i("אינטגרציית WisKey אינה מותקנת"),hint:i("תשתית המערכת לא מכירה את הפקודות של WisKey (hikvision_intercom). אחרי התקנה המסך יתחבר אליה מעצמו תוך כמה דקות.")},forbidden:{panel:"forbidden",heading:i("WisKey דחה את הגישה של Arx"),hint:i("המשתמש של המערכת אינו מורשה בהרשאות של WisKey, ולכן אין נתונים להצגה.")},error:{panel:"error",heading:i("WisKey החזיר שגיאה"),hint:i("הבקשה ל־WisKey לא הושלמה. הניסיון יחזור אוטומטית.")}};function Ge(e,t){const s=e==="ready"?"live":e==="connecting"?"unknown":e==="forbidden"?"forbidden":e==="error"?"error":"offline",a=e==="ready"?`${i("מחובר ל־WisKey")}${t?` ${t}`:""}`:e==="connecting"?i("מתחבר"):i("לא מחובר");return{kind:s,label:a}}let l=class extends G{constructor(){super(...arguments),this.feed=null,this.caps=H,this.error="",this.forbidden=!1,this.query="",this.filter="all",this.page=0,this.confirmRelease=null,this.releasing=new Set,this.results={},this.held={},this.callBusy=new Set,this.armed=null,this.holdTimer=0,this.speakFor=null,this.engines=null,this.enginesNote="",this.ttsEngine="",this.ttsLanguage="",this.ttsMessage="",this.ttsBusy=!1,this.ttsError="",this.ttsStatus={},this.ttsFixed=B,this.ttsPreselected="",this.ttsMissingEngine=null,this.ttsMissingLanguage=null,this.enginesAt=0,this.armTimer=0,this.posterBust=Date.now(),this.stills=new fe(()=>this.requestUpdate(),(e,t)=>E(e,t)),this.posterTimer=0,this.mediaMode="off",this.picture=L(b.me?.user?.id),this.liveFailed={},this.liveTimer=0,this.settings=null,this.cameraAccess={},this.stop=null,this.poll=0,this.loading=!1,this.loadAgain=!1,this.onPicture=()=>{this.picture=L(b.me?.user?.id),this.requestUpdate()},this.onPictureToggle=e=>{const t=e.detail;t?.stationId&&this.setPicture(ve(this.picture,t.stationId,t.mode))},this.onPictureFailed=e=>{const t=e.detail?.stationId;!t||this.liveFailed[t]||(this.liveFailed={...this.liveFailed,[t]:Date.now()},this.armLiveRetry())}}connectedCallback(){if(super.connectedCallback(),!!f()){if(!A("access.read")){this.forbidden=!0;return}this.load(),this.readMedia(),window.addEventListener(I,this.onPicture),this.picture=L(b.me?.user?.id),this.posterTimer=window.setInterval(()=>{document.hidden||(this.posterBust=Date.now())},Re),this.stop=V(e=>{e.type==="intercom_tts"?this.ttsStatus={...this.ttsStatus,[e.status.station_id]:e.status}:e.type!=="heartbeat"&&this.load()},e=>{this.setPolling(!e),e&&this.load()})}}disconnectedCallback(){super.disconnectedCallback(),this.stop?.(),this.stop=null,this.setPolling(!1),window.clearInterval(this.posterTimer),window.clearTimeout(this.armTimer),window.clearTimeout(this.holdTimer),window.removeEventListener(I,this.onPicture),window.clearTimeout(this.liveTimer),this.stills.dispose()}async readMedia(){try{this.settings=await F(),this.mediaMode=q(this.settings)}catch{}}setPicture(e){this.picture=e,this.liveFailed={},$e(b.me?.user?.id,e)}canLive(){return f()&&P("video.live")&&O("go2rtc")}cardPicture(e){if(!e.camera_entity||!f())return null;const t=ye(this.picture,e.id),s=this.mediaMode==="off"||t!=="live"?void 0:be(e.id);return{...ke(t,{mediaMode:this.mediaMode,canLive:this.canLive(),hasCamera:!0,online:e.online,capsVideo:X(this.caps,e.id,"video").allowed,video:s===void 0?void 0:xe(s,J(this.settings),Y(this.settings)),drawer:!1,failedAt:this.liveFailed[e.id]??0,now:Date.now()}),mode:t}}armLiveRetry(){window.clearTimeout(this.liveTimer);const e=Object.values(this.liveFailed);e.length&&(this.liveTimer=window.setTimeout(()=>{const t=Date.now();this.liveFailed=Object.fromEntries(Object.entries(this.liveFailed).filter(([,s])=>t-s<N)),this.armLiveRetry()},Math.max(0,Math.min(...e)+N-Date.now())+50))}renderPictureChoice(e){const t=_e({mediaMode:this.mediaMode,canLive:this.canLive(),cameras:e.filter(o=>o.camera_entity).length});if(t.kind==="hidden")return g;const s=Z().picture,a=t.kind==="off";return n`<span class="picture" data-wiskey-picture-choice=${a?"off":"on"}>
      <sw-segmented
        data-wiskey-picture-all
        label=${s.group}
        ?disabled=${a}
        value=${a?"still":this.picture.all}
        .options=${[{value:"still",label:s.still,icon:n`<sw-icon name="image" size=${15}></sw-icon>`,attrs:{"data-picture":"still"},...a?{title:s.offHint}:{}},{value:"live",label:s.live,icon:n`<sw-icon name="live" size=${15}></sw-icon>`,attrs:{"data-picture":"live"},...a?{title:s.offHint}:{}}]}
        @change=${o=>this.setPicture(Te(this.picture,o.detail.value))}
      ></sw-segmented>
      ${a?n`<span class="why" data-wiskey-picture-off title=${s.offHint}>${s.off}</span>`:g}
    </span>`}setPolling(e){window.clearInterval(this.poll),this.poll=e?window.setInterval(()=>void this.load(),Oe):0}async load(){if(this.loading){this.loadAgain=!0;return}this.loading=!0;try{do{this.loadAgain=!1;try{this.feed=await Q(),ee().then(e=>this.caps=te(e)),this.error="",this.dropStaleArm()}catch(e){e instanceof x&&e.status===403?this.forbidden=!0:this.error=_(e)}}while(this.loadAgain)}finally{this.loading=!1}}canAct(){return f()&&P("access.call")}canOpen(e){const t=this.feed?.door_access;return f()&&(t?!!t[e.id]:Le(s=>A(s)))}setResult(e,t,s,a){this.results={...this.results,[e]:a?{tone:t,text:s,door:a}:{tone:t,text:s}}}isHeld(e){return(this.held[e]??0)>Date.now()}hold(e,t){const s=Date.now()+t;this.held={...this.held,[e]:Math.max(this.held[e]??0,s)},window.clearTimeout(this.holdTimer);const a=Math.min(...Object.values(this.held).filter(o=>o>Date.now()));Number.isFinite(a)&&(this.holdTimer=window.setTimeout(()=>this.held={...this.held},a-Date.now()+50))}askRelease(e,t){const s=`${e.id}/${t.physical_index}`;this.releasing.has(s)||this.isHeld(s)||(this.confirmRelease={station:e,lock:t})}async doRelease(){const e=this.confirmRelease;if(!e)return;const t=`${e.station.id}/${e.lock.physical_index}`;if(!(this.releasing.has(t)||this.isHeld(t))){this.releasing=new Set([...this.releasing,t]);try{const s=se(await ie(e.station.id,e.lock.physical_index)),a=ae(new Date,{seconds:!0});this.setResult(e.station.id,s.tone,`${s.text} · ${a}`,s.outcome)}catch(s){const a=z(s);this.setResult(e.station.id,a.tone,a.text,ne(s).outcome),(a.unknown||s instanceof x&&s.code==="intercom_release_in_progress")&&this.hold(t,Be(s))}finally{const s=new Set(this.releasing);s.delete(t),this.releasing=s,this.confirmRelease===e&&(this.confirmRelease=null)}}}onCall(e,t,s){if(this.callBusy.has(t.id)||this.feed?.state!=="ready"||e.detail>1)return;const a=this.armed;if(a&&a.id===t.id&&a.command===s&&a.callState===t.call_state){if(performance.now()-a.at<De)return;window.clearTimeout(this.armTimer),this.armed=null,this.sendCall(t,s);return}window.clearTimeout(this.armTimer),this.armed={id:t.id,command:s,at:performance.now(),callState:t.call_state},this.armTimer=window.setTimeout(()=>this.armed=null,Ne)}dropStaleArm(){const e=this.armed;if(!e)return;const t=this.feed?.overview?.stations.find(s=>s.id===e.id);(this.feed?.state!=="ready"||!t||!t.online||t.call_state!==e.callState)&&(window.clearTimeout(this.armTimer),this.armed=null)}async sendCall(e,t){this.callBusy=new Set([...this.callBusy,e.id]);try{const s=await re(e.id,t);s.call&&this.setResult(e.id,s.call.acknowledged===!0?"ok":"warn",We(s.call))}catch(s){const a=z(s);this.setResult(e.id,a.tone,a.text)}finally{const s=new Set(this.callBusy);s.delete(e.id),this.callBusy=s,this.load()}}openSpeak(e){this.speakFor=e,this.ttsMessage="",this.ttsError="",!this.engines||Date.now()-this.enginesAt>6e4?this.loadEngines():this.applyFixed()}async loadEngines(){this.enginesNote="",this.enginesAt=Date.now();try{const e=await oe();e.tts?(this.engines=e.tts,await this.applyFixed(),e.tts.engines.length||(this.enginesNote=i("אין בתשתית המערכת מנוע הקראה (TTS) ש־WisKey יכול להשתמש בו."))):this.enginesNote=e.state==="unsupported"?i("גרסת WisKey המותקנת אינה תומכת בהכרזות."):i("רשימת מנועי ההקראה אינה זמינה כרגע ({reason}).",{reason:e.last_error??e.state})}catch(e){this.enginesNote=_(e)}}async applyFixed(){try{this.ttsFixed=Se(await F())}catch{this.ttsFixed=B}const e=ze(this.engines,this.ttsFixed);this.ttsEngine=e.engine,this.ttsLanguage=e.language,this.ttsPreselected=e.engine,this.ttsMissingEngine=e.missingEngine,this.ttsMissingLanguage=e.missingLanguage}pickEngine(e){this.ttsEngine=e,this.ttsLanguage=Me(this.engines,e,this.ttsFixed),this.ttsMissingLanguage=null}async speak(){const e=this.speakFor,t=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ");if(!(!e||this.ttsBusy||!this.ttsEngine||!t||t.length>k)){this.ttsBusy=!0,this.ttsError="";try{const s=await le(e.id,{engine_id:this.ttsEngine,language:this.ttsLanguage||null,message:t}),a=this.ttsStatus[e.id],o=d=>["started","generating","speaking","completed","closed"].indexOf(d.state);s.tts&&!(a&&a.at>=s.tts.at&&o(a)>o(s.tts))&&(this.ttsStatus={...this.ttsStatus,[e.id]:s.tts}),this.speakFor=null}catch(s){const a=z(s);a.unknown?(this.speakFor=null,this.setResult(e.id,a.tone,a.text)):this.ttsError=a.text}finally{this.ttsBusy=!1}}}render(){return f()?this.forbidden?n`<sw-page heading=${p("wk4_entry_center")}><sw-state-panel data-wiskey-state="no_permission" state="forbidden" heading=${i("אין לך הרשאת צפייה בבקרת הכניסה")} hint=${i("נדרשת ההרשאה צפייה בבקרת כניסה (WisKey). פנה למנהל המערכת.")}></sw-state-panel></sw-page>`:this.feed?this.renderPage(this.feed,!1):n`<sw-page heading=${p("wk4_entry_center")}>${this.error?n`<sw-state-panel data-wiskey-state="load_error" state="error" heading=${i("לא ניתן לטעון את מרכז הכניסה")} hint=${this.error}></sw-state-panel>`:n`<sw-state-panel state="loading"></sw-state-panel>`}</sw-page>`:this.renderPage({state:"ready",configured:!0,fresh:!0,fetched_at:null,last_error:null,overview:je},!0)}renderPage(e,t){const s=e.overview;this.cameraAccess=e.camera_access??{};const a=`${p("wk4_entry_intro")}${this.canAct()||Object.values(this.feed?.door_access??{}).some(Boolean)?"":` · ${i("צפייה בלבד")}`}${t?` · ${i("נתוני הדגמה")}`:""}`;return n`<sw-page heading=${p("wk4_entry_center")} subheading=${a} wide>
      ${this.renderFeedBadge(e,t)}
      ${s&&e.state!=="ready"?this.renderStaleNote(e):g}
      ${this.error?n`<div class="note err" role="status">${this.error}</div>`:g}
      ${s?this.renderOverview(s):this.renderFeedPanel(e)}
      ${this.confirmRelease?this.renderReleaseConfirm():g}
      ${this.speakFor?this.renderSpeak():g}
    </sw-page>`}renderReleaseConfirm(){const{station:e,lock:t}=this.confirmRelease,s=U(e,t),a=this.releasing.has(`${e.id}/${t.physical_index}`);return n`<sw-dialog open heading=${i("שחרור דלת")} subheading=${s?`${e.name} · ${s}`:e.name} data-wiskey-release-dialog @close=${()=>this.confirmRelease=null}>
      <p>${i("פקודת שחרור תישלח עכשיו לעמדה")} <b>${e.name}</b>${s?n` (${s})`:g}. ${i("המנעול ישתחרר לזמן שמוגדר בעמדה עצמה, וכל מי שנמצא ליד הדלת יוכל להיכנס.")}</p>
      <p class="muted">${i("הפעולה נרשמת ביומן הביקורת של Arx בשמך. תשובת WisKey מאשרת רק שהפקודה התקבלה - לא שהדלת נפתחה בפועל.")}</p>
      <div slot="footer">
        <sw-button variant="ghost" data-wiskey-release-cancel @click=${()=>this.confirmRelease=null}>${i("ביטול")}</sw-button>
        <sw-button variant="danger" icon="unlock" data-wiskey-release-confirm ?disabled=${a} @click=${()=>void this.doRelease()}>${a?i("שולח…"):i("שחרר את הדלת")}</sw-button>
      </div>
    </sw-dialog>`}renderSpeak(){const e=this.speakFor,t=this.engines?.engines.find(c=>c.engine_id===this.ttsEngine),s=t?.supported_languages??[],a=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ").length,o=!!t&&a>0&&a<=k&&!this.ttsBusy,d=Ae().dialog;return n`<sw-dialog open heading=${i("הכרזה בעמדה")} subheading=${e.name} data-wiskey-tts-dialog @close=${()=>this.speakFor=null}>
      <div class="form">
        ${this.ttsMissingEngine?n`<div class="note warn" role="status" data-wiskey-tts-engine-missing>${W(d.missingEngine,{engine:this.ttsMissingEngine})}</div>`:g}
        ${this.ttsMissingLanguage&&this.ttsLanguage?n`<div class="note warn" role="status" data-wiskey-tts-language-missing>${W(d.missingLanguage,{language:K(this.ttsMissingLanguage),auto:K(this.ttsLanguage)})}</div>`:g}
        ${this.engines?.engines.length?n`<sw-field label=${i("מנוע הקראה (תשתית המערכת)")} hint=${this.ttsEngine&&this.ttsPreselected&&this.ttsEngine!==this.ttsPreselected?d.overridden:""}>
                <sw-dropdown block data-wiskey-tts-engine label=${i("מנוע הקראה")} placeholder=${d.pickEngine} .value=${this.ttsEngine}
                  .items=${this.engines.engines.map(c=>({id:c.engine_id,label:c.engine_id===this.ttsFixed.engine?`${c.name} · ${d.fixedTag}`:c.name}))}
                  @change=${c=>this.pickEngine(c.detail.id)}></sw-dropdown>
              </sw-field>
              ${s.length?n`<sw-field label=${i("שפה")}>
                    <sw-dropdown block data-wiskey-tts-language label=${i("שפה")} .value=${this.ttsLanguage}
                      .items=${s.map(c=>({id:c,label:c}))}
                      @change=${c=>this.ttsLanguage=c.detail.id}></sw-dropdown>
                  </sw-field>`:g}
              <sw-field label=${i("ההודעה")} hint=${`${a}/${k}`}>
                <textarea data-wiskey-tts-message rows="3" maxlength=${k} .value=${this.ttsMessage} @input=${c=>this.ttsMessage=c.target.value}></textarea>
              </sw-field>`:n`<div class="muted" data-wiskey-tts-engines-state>${this.enginesNote||i("טוען את מנועי ההקראה…")}</div>`}
        <div class="note info" data-wiskey-tts-external>${i("ההודעה תושמע ברמקול של העמדה {station}. הטקסט נשלח למנוע ההקראה שנבחר בתשתית המערכת - אם זהו שירות ענן, הטקסט יוצא מהמבנה. ההכרזה נרשמת ביומן הביקורת בשמך, בלי הטקסט.",{station:e.name})}</div>
        ${this.ttsError?n`<div class="note err" role="alert" data-wiskey-tts-error>${this.ttsError}</div>`:g}
      </div>
      <div slot="footer">
        <sw-button variant="ghost" @click=${()=>this.speakFor=null}>${i("ביטול")}</sw-button>
        <sw-button variant="primary" icon="volume" data-wiskey-tts-send ?disabled=${!o} @click=${()=>void this.speak()}>${this.ttsBusy?i("שולח…"):i("השמע בעמדה")}</sw-button>
      </div>
    </sw-dialog>`}renderFeedBadge(e,t){if(t)return n`<sw-badge slot="actions" kind="neutral" label=${i("נתוני הדגמה")}></sw-badge>`;const{kind:s,label:a}=Ge(e.state,e.overview?.version);return n`<sw-badge slot="actions" data-wiskey-feed=${e.state} kind=${s} label=${a}></sw-badge>`}renderFeedPanel(e){const t=j[e.state==="ready"?"error":e.state];return n`<sw-state-panel icon="door" data-wiskey-state=${e.state} state=${t.panel} heading=${t.heading} hint=${t.hint}></sw-state-panel>`}renderStaleNote(e){return n`<div class="note stale" role="status" data-wiskey-stale>
      <sw-icon name="offline" size=${16}></sw-icon>
      <span>${j[e.state==="ready"?"error":e.state].heading}. ${i("מוצג המידע האחרון שהתקבל")}${e.fetched_at?n` (<bdi>${D(e.fetched_at,R(),e.overview?.default_zone??C)}</bdi>)`:g} - ${i("ייתכן שאינו עדכני.")}</span>
    </div>`}renderOverview(e){const t=e.stations,s=t.filter(r=>r.call_state==="ringing"&&r.online),a=t.filter(r=>!r.online||!!r.last_error||r.sync_state==="pending"),o=this.query.trim().toLocaleLowerCase(),d=t.filter(r=>r.name.toLocaleLowerCase().includes(o)?this.filter==="all"||this.filter==="online"&&r.online||this.filter==="attention"&&a.includes(r):!1),c=Math.max(1,Math.ceil(d.length/S)),w=Math.min(this.page,c-1),m=d.slice(w*S,(w+1)*S),$=e.default_zone??C;return n`
      <!-- AUDIT30-H (finding 7): the two summary tiles are the shared compact <sw-kpi> (60 px, DESIGN.md "KPI tile"), not the tall cards tile -->
      <div class="stats" data-wiskey-stats aria-label=${i("סיכום")}>
        <sw-kpi layout="compact" icon="door" tone=${t.length&&t.every(r=>r.online)?"live":t.some(r=>!r.online)?"offline":"neutral"} label=${p("online_stations")} value=${`⁦${t.filter(r=>r.online).length} / ${t.length}⁩`}></sw-kpi>
        <sw-kpi layout="compact" icon="bell" tone=${s.length?"stale":"neutral"} label=${p("ringing_now")} value=${String(s.length)}></sw-kpi>
      </div>
      <div class=${a.length?"layout with-side":"layout"}>
        <div class="main">
          <div class="toolbar">
            <label class="search"><sw-icon name="search" size=${16}></sw-icon><input type="search" data-wiskey-search aria-label=${p("wall_search")} placeholder=${p("wall_search")} .value=${this.query} @input=${r=>{this.query=r.target.value,this.page=0}} /></label>
            <div class="filters" role="group" aria-label=${p("wk4_door_filter")}>
              ${["all","online","attention"].map(r=>n`<sw-chip data-wiskey-filter=${r} ?selected=${this.filter===r} aria-pressed=${this.filter===r} @click=${()=>{this.filter=r,this.page=0}}>${p("wk4_filter_"+r)}</sw-chip>`)}
            </div>
            <span class="count" data-wiskey-count>${de(d.length,p("devices"))}</span>
            ${this.renderPictureChoice(t)}
          </div>
          ${d.length?n`<div class="grid" @picture-toggle=${this.onPictureToggle} @picture-failed=${this.onPictureFailed}>${ce(m,r=>r.id,r=>this.renderDoor(r,$))}</div>`:n`<sw-state-panel icon="door" compact state="empty" data-wiskey-empty heading=${t.length?i("לא נמצאו דלתות תואמות"):p("no_stations")}></sw-state-panel>`}
          ${c>1?n`<div class="pager">
                <sw-button size="sm" variant="ghost" ?disabled=${w===0} @click=${()=>this.page=w-1}>${p("wall_previous")}</sw-button>
                <span role="status"><bdi>${w+1} / ${c}</bdi></span>
                <sw-button size="sm" variant="ghost" ?disabled=${w+1>=c} @click=${()=>this.page=w+1}>${p("wall_next")}</sw-button>
              </div>`:g}
        </div>
        ${a.length?n`<aside class="side">
              <sw-card heading=${p("access_attention")} data-wiskey-attention>
                <!-- AUDIT30-H2 (owner/lead: like "מצלצל"): the count is a filled amber field, solid edge, not the dashed stale-data look (i18n-keep: an HTML comment of the template, never shown) -->
                <sw-badge slot="actions" kind="stale" filled data-wiskey-attention-count label=${String(a.length)}></sw-badge>
                ${a.slice(0,5).map(r=>n`<div class="attn"><strong>${r.name}</strong><small>${r.online?r.last_error||p("pending_sync"):p("offline")}</small></div>`)}
              </sw-card>
            </aside>`:g}
      </div>
    `}renderDoor(e,t){const s=e.online?e.call_state==="ringing"?"ringing":"online":"offline",a=s==="offline"?"offline":s==="ringing"?"stale":"live";return n`<article class="door ${s}" data-wiskey-door=${e.id} data-status=${s}>
      <div class="door-head">
        <span class="ic"><sw-icon name=${e.online?"door":"offline"} size=${18}></sw-icon></span>
        <div class="title">
          <b title=${e.name}>${e.name}</b>
          <small>${!e.online&&e.last_seen?n`${p("last_seen")}: <bdi>${D(e.last_seen,R(),t)}</bdi>`:p("access_by_permissions")}</small>
        </div>
        <sw-badge kind=${a} ?filled=${s==="ringing"} data-wiskey-door-badge=${s} label=${p(s)}></sw-badge>
      </div>
      ${s==="ringing"?n`<div class="ring" role="status"><sw-icon name="bell" size=${14}></sw-icon>${p("ringing")}</div>`:g}
      ${this.renderStill(e)}
      <div class="facts">
        ${this.renderLockFact(e)}
        <span>${i("סנכרון: {state}",{state:p(e.sync_state)})}</span>
        ${e.online&&e.call_state!=="ringing"?n`<span>${i("שיחה: {state}",{state:p(e.call_state)})}</span>`:g}
      </div>
      ${this.canAct()||this.canOpen(e)?this.renderActions(e):g}
    </article>`}renderLockFact(e){const t=Ee(e),s=t.key==="lock_enabled"?t.count>1?`${p("lock_enabled")} · ${t.count}`:p("lock_enabled"):t.key==="camera_only"?p("camera_only"):i("ללא דלת מנוהלת");return n`<span data-wiskey-lock-fact=${t.key}>${s}</span>`}renderStill(e){if(!e.camera_entity)return g;const t=this.stills.bust(e.id,this.posterBust),s=O("go2rtc")?this.cameraAccess[e.id]??"ready":"no_media",a=this.stills.phase(e.id,this.posterBust),o=e.online?s!=="ready"?s:a==="failed"?"unavailable":"image":"offline",d=o==="image"||o==="unavailable"?this.cardPicture(e):null,c=!!d&&d.show!=="none",w=!c||d.show==="still"&&!d.mark,m=o==="image"&&a==="loading";return n`<div class="still ${m?"loading":""}" data-wiskey-camera=${e.id} data-camera-state=${o} data-still-phase=${o==="image"?a:g} data-picture-mode=${d?d.mode:g}>
      ${o==="image"?n`<img
              src=${E(e.id,t)}
              alt=${`${i("מצלמה")} · ${e.name}`}
              decoding="async"
              @load=${()=>this.stills.loaded(e.id,t)}
              @error=${()=>this.stills.failed(e.id,t)}
            />${m?n`<span class="loadword" role="status">${i("טוען תמונה…")}</span>`:w?n`<span class="tag">${i("צילום")}</span>`:g}`:n`<div class="none" role="status">
            <sw-icon name=${o==="offline"?"offline":"camera"} size=${20}></sw-icon>
            <span>${Ie[o]}</span>
            ${o==="unavailable"?n`<sw-button size="sm" variant="ghost" icon="refresh" data-wiskey-still-retry @click=${()=>this.stills.retryNow(e.id)}>${i("נסה שוב")}</sw-button>`:g}
          </div>`}
      ${c&&o==="image"?n`<wk-station-picture corner="end" .stationId=${e.id} .stationName=${e.name} .poster=${E(e.id,t)} ?on=${d.show==="live"} ?button=${d.button} .mode=${d.mode} .mark=${d.mark}></wk-station-picture>`:g}
    </div>`}renderActions(e){const t=this.feed?.state==="ready",s=e.lock_enabled?e.locks.filter(r=>he(this.caps,e.id,r.physical_index).allowed):[],a=e.online&&e.call_state==="ringing",o=e.online&&e.call_state==="in_call",d=this.results[e.id],c=this.ttsStatus[e.id],w=c?.state==="closed"?"warn":"ok",m=e.lock_enabled&&e.locks.length&&this.canOpen(e)?ue(this.caps):"",$=this.canAct()&&ge(this.caps,e.id).allowed;return n`<div class="actions" data-wiskey-actions=${e.id}>
      ${m?n`<p class="muted" role="note" data-wiskey-caps-unread=${this.caps.fallback?"fallback":"strict"}>${m}</p>`:g}
      ${(a||o)&&$?n`<div class="row call" role="group" aria-label=${i("שליטה בשיחה")} data-wiskey-call>
            ${(a?["answer","reject"]:["hangUp"]).map(r=>{const v=this.armed?.id===e.id&&this.armed.command===r&&this.armed.callState===e.call_state;return n`<sw-button
                size="sm"
                variant=${r==="answer"?"primary":"danger"}
                icon=${r==="answer"?"check":"close"}
                data-wiskey-call-command=${r}
                data-armed=${v?"true":"false"}
                ?disabled=${!t||this.callBusy.has(e.id)}
                @click=${y=>this.onCall(y,e,r)}
                >${v?i("לחצו שוב ל{action}",{action:M[r]}):M[r]}</sw-button
              >`})}
          </div>`:g}
      <div class="row">
        ${(this.canOpen(e)?s:[]).map(r=>{const v=U(e,r),y=`${e.id}/${r.physical_index}`,T=this.isHeld(y);return n`<sw-button
            size="sm"
            icon="unlock"
            data-wiskey-release=${r.physical_index}
            data-held=${T?"true":"false"}
            ?disabled=${!t||!e.online||this.releasing.has(y)||T}
            @click=${()=>this.askRelease(e,r)}
            >${T?i("ממתין לבירור…"):v?i("שחרור {name}",{name:v}):i("שחרור דלת")}</sw-button
          >`})}
        ${e.online&&$?n`<sw-button size="sm" variant="ghost" icon="volume" data-wiskey-speak ?disabled=${!t} @click=${()=>this.openSpeak(e)}>${i("הכרזה")}</sw-button>`:g}
      </div>
      ${d?n`<div class="result ${d.tone}" role="status" data-wiskey-result data-door-outcome=${d.door??g}>${d.text}</div>`:g}
      ${c?n`<div class="result ${w}" role="status" data-wiskey-tts-status=${c.state}>${Ue(c)}</div>`:g}
    </div>`}};l.styles=we`
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(var(--sw-kpi-compact-col-min, 168px), 240px));
      gap: var(--sw-s-3);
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
      gap: var(--sw-s-3);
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
      gap: var(--sw-s-1h);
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
      gap: var(--sw-s-1h);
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
      gap: var(--sw-s-3);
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
      /* R5-SECURITY: the station's name is the card's display line - 17/800 in the heading ink. STATION-LIVE-TOGGLE-2770 (owner 21.12:
         the name was cut although there was room): it wraps to a second line before it is cut, and the whole name is its tooltip */
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      overflow: hidden;
      overflow-wrap: anywhere;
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
      gap: var(--sw-s-1h);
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
      /* STATION-LIVE-TOGGLE-2770: the live layer and its key stack inside the picture, never over the toolbar or a drawer */
      isolation: isolate;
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
    /* STATION-LIVE-TOGGLE-2770: the first picture on its way - a calm shimmer and a word, never an empty box with a "צילום" tag */
    .still.loading {
      background: linear-gradient(100deg, var(--sw-surface-3) 30%, var(--sw-surface-2) 50%, var(--sw-surface-3) 70%) 0 0 / 200% 100%;
      animation: ov-shimmer 1.6s linear infinite;
    }
    .still.loading img {
      opacity: 0;
    }
    .still .loadword {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      pointer-events: none;
    }
    @keyframes ov-shimmer {
      to {
        background-position: -200% 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .still.loading {
        animation: none;
      }
    }
    /* STATION-LIVE-TOGGLE-2770: the common picture / live choice at the end of the toolbar, and why it is off */
    .picture {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-inline-size: 0;
    }
    .picture .why {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      white-space: nowrap;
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
      gap: var(--sw-s-1h);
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
      gap: var(--sw-s-2);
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
      gap: var(--sw-s-2);
      padding-block-start: 8px;
      border-block-start: 1px solid var(--sw-border);
    }
    .actions .row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-1h);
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
  `;h([u()],l.prototype,"feed",2);h([u()],l.prototype,"caps",2);h([u()],l.prototype,"error",2);h([u()],l.prototype,"forbidden",2);h([u()],l.prototype,"query",2);h([u()],l.prototype,"filter",2);h([u()],l.prototype,"page",2);h([u()],l.prototype,"confirmRelease",2);h([u()],l.prototype,"releasing",2);h([u()],l.prototype,"results",2);h([u()],l.prototype,"held",2);h([u()],l.prototype,"callBusy",2);h([u()],l.prototype,"armed",2);h([u()],l.prototype,"speakFor",2);h([u()],l.prototype,"engines",2);h([u()],l.prototype,"enginesNote",2);h([u()],l.prototype,"ttsEngine",2);h([u()],l.prototype,"ttsLanguage",2);h([u()],l.prototype,"ttsMessage",2);h([u()],l.prototype,"ttsBusy",2);h([u()],l.prototype,"ttsError",2);h([u()],l.prototype,"ttsStatus",2);h([u()],l.prototype,"ttsFixed",2);h([u()],l.prototype,"ttsPreselected",2);h([u()],l.prototype,"ttsMissingEngine",2);h([u()],l.prototype,"ttsMissingLanguage",2);h([u()],l.prototype,"posterBust",2);h([u()],l.prototype,"mediaMode",2);h([u()],l.prototype,"picture",2);h([u()],l.prototype,"liveFailed",2);l=h([me("wiskey-overview")],l);export{l as WiskeyOverview};
