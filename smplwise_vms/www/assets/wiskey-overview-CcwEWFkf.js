import{a as q,dc as G,dd as L,m as k,O as v,W as F,de as Y,p as O,df as J,at as P,dg as R,e as X,dh as Z,di as Q,A as g,bS as ee,b as n,dj as te,dk as se,dl as ie,c as _,z as T,dm as ae,dn as ne,g as re,ce as oe,dp as le,dq as de,dr as ce,u as N,d1 as he,d2 as I,ds as ge,dt as ue,du as pe,dv as we,dw as me,dx as fe,n as ve,o as u,q as ye}from"./index-DPJXFNu7.js";import"./sw-chip-BPpbLJDI.js";import{S as $e,c as S,a as be,P as C,s as ke,p as xe,b as _e,d as Te,v as Ee,L as D,g as Le,e as Se,l as Ae}from"./wk-station-picture-DpBs8yqc.js";import{h as ze}from"./access-Bdx7VadP.js";import{t as p,f as B,U as W}from"./wiskey-format-D7WWO-Sq.js";import{T as K,p as Me,r as Fe,l as Oe,t as Pe,f as U,a as j}from"./tts-default-2Sy0i6yq.js";import{t as i}from"./wiskey-DvErwlfp.js";import"./sw-logo-art-PLtEZJxU.js";var Re=Object.defineProperty,Ne=Object.getOwnPropertyDescriptor,h=(e,t,s,a)=>{for(var o=a>1?void 0:a?Ne(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(o=(a?d(t,s,o):d(o))||o);return a&&o&&Re(t,s,o),o};const A=12,Ie=3e4,Ce=6e4,De={offline:i("העמדה אינה מחוברת - אין תמונה עדכנית"),unavailable:i("אין תמונה מהמצלמה כרגע"),no_credentials:i('לא הוגדר חשבון וידאו לעמדה. מגדירים בהגדרות ‹ חיבורים ‹ "מצלמות עמדות WisKey"'),no_host:i("WisKey לא מסר את כתובת העמדה, ולכן אין ממנה תמונה"),no_media:i("שרת המדיה לא הוגדר, ולכן אין תמונות מצלמה"),bridge_too_old:i("רכיב החיבור ישן מדי להצגת מצלמת העמדה - יש לעדכן אותו לגרסה 0.3.1 ומעלה"),needs_admin:i("מצלמת העמדה תוצג אחרי שמנהל יפתח אותה פעם אחת או יפעיל לה שידור חי בהגדרות המצלמות")},Be=4e3,We=500,Ke=7e4;function Ue(e){const t=e instanceof _?Number(e.body?.details?.retry_after_s):NaN;return Number.isFinite(t)&&t>=0?Math.ceil(t*1e3):Ke}const x=500,M={answer:i("מענה"),reject:i("דחייה"),hangUp:i("סיום שיחה")};function z(e){return me(e)!=="unknown"?{tone:"err",text:T(e),unknown:!1}:{tone:"warn",text:e instanceof _&&e.body?.details?.outcome==="unknown"?i("לא ידוע אם הפקודה בוצעה: {message}",{message:e.message}):i("לא ידוע אם הפקודה בוצעה: לא התקבלה תשובה ברורה מהשרת ({error}). בדקו במצלמה או במקום לפני שמנסים שוב.",{error:T(e)}),unknown:!0}}function je(e){const t=e.acknowledged===!0?i("העמדה אישרה קבלה"):i("לא התקבל אישור קבלה מהעמדה"),s=e.observation==="unavailable"||!e.observed_state?i("מצב השיחה אחרי הפקודה לא נקרא"):`${i("מצב שנצפה אחרי הפקודה: {state}",{state:p(e.observed_state)})}${e.observation==="unchanged"?` (${i("לא השתנה")})`:""}`;return`${i("{command} נשלח",{command:M[e.command]??e.command})} · ${t} · ${s}`}const He={connection_lost:i("החיבור לתשתית המערכת נותק"),tts_cancelled:i("בוטלה"),tts_generation_timeout:i("ההקראה לא הוכנה בזמן"),tts_generation_failed:i("מנוע ההקראה נכשל"),tts_audio_too_long:i("ההקראה ארוכה מדי"),tts_playback_failed:i("ההשמעה בעמדה נכשלה"),audio_busy:i("ערוץ השמע של העמדה תפוס")};function Ve(e){switch(e.state){case"started":return i("הכרזה: נשלחה ל־WisKey");case"generating":return i("הכרזה: מכינה את ההקראה…");case"speaking":return i("הכרזה: מושמעת בעמדה…");case"completed":return i("הכרזה: WisKey סיים להשמיע אותה. אין אישור שנשמעה בפועל.");default:return i("הכרזה: נעצרה ({reason})",{reason:He[e.reason??""]??e.reason??i("ללא סיבה")})}}function H(e,t){return e.locks.length>1?fe(e.locks,t.physical_index,s=>i("מנעול {n}",{n:s})):""}const qe={version:"demo",api_version:1,default_zone:{kind:"iana",name:"Asia/Jerusalem"},stations:[{id:"d1",name:"שער ראשי",online:!0,call_state:"ringing",sync_state:"synced",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d2",name:"לובי",online:!0,call_state:"idle",sync_state:"synced",lock_enabled:!0,lock_count:2,locks:[{physical_index:1,name:"כניסה"},{physical_index:2,name:"מחסום"}],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d3",name:"חניון",online:!0,call_state:"idle",sync_state:"pending",lock_enabled:!1,lock_count:0,locks:[],has_camera:!0,camera_entity:null,last_error:null,last_seen:"2026-09-27T08:00:00+03:00",zone:{kind:"iana",name:"Asia/Jerusalem"}},{id:"d4",name:"מחסן",online:!1,call_state:"unavailable",sync_state:"offline",lock_enabled:!0,lock_count:1,locks:[{physical_index:1,name:null}],has_camera:!1,camera_entity:null,last_error:null,last_seen:"2026-09-26T19:02:00+03:00",zone:null}]},V={ha_not_configured:{panel:"stale",heading:i("WisKey אינו מחובר בסביבה הזו"),hint:i("ל־Arx אין כאן גישה לתשתית המערכת, ולכן אין נתוני אינטרקום להצגה. במערכת המותקנת המסך מתחבר לאינטגרציית WisKey (hikvision_intercom) מעצמו.")},connecting:{panel:"loading",heading:i("מתחבר ל־WisKey…"),hint:i("הנתונים יופיעו ברגע שתשתית המערכת תענה.")},ha_unavailable:{panel:"stale",heading:i("תשתית המערכת אינה זמינה כרגע"),hint:i("אין חיבור לתשתית המערכת, ולכן אין נתוני אינטרקום עדכניים. החיבור מתחדש אוטומטית.")},not_installed:{panel:"empty",heading:i("אינטגרציית WisKey אינה מותקנת"),hint:i("תשתית המערכת לא מכירה את הפקודות של WisKey (hikvision_intercom). אחרי התקנה המסך יתחבר אליה מעצמו תוך כמה דקות.")},forbidden:{panel:"forbidden",heading:i("WisKey דחה את הגישה של Arx"),hint:i("המשתמש של המערכת אינו מורשה בהרשאות של WisKey, ולכן אין נתונים להצגה.")},error:{panel:"error",heading:i("WisKey החזיר שגיאה"),hint:i("הבקשה ל־WisKey לא הושלמה. הניסיון יחזור אוטומטית.")}};function Ge(e,t){const s=e==="ready"?"live":e==="connecting"?"unknown":e==="forbidden"?"forbidden":e==="error"?"error":"offline",a=e==="ready"?`${i("מחובר ל־WisKey")}${t?` ${t}`:""}`:e==="connecting"?i("מתחבר"):i("לא מחובר");return{kind:s,label:a}}let c=class extends q{constructor(){super(...arguments),this.feed=null,this.caps=G,this.error="",this.forbidden=!1,this.query="",this.filter="all",this.page=0,this.confirmRelease=null,this.releasing=new Set,this.results={},this.held={},this.callBusy=new Set,this.armed=null,this.holdTimer=0,this.speakFor=null,this.engines=null,this.enginesNote="",this.ttsEngine="",this.ttsLanguage="",this.ttsMessage="",this.ttsBusy=!1,this.ttsError="",this.ttsStatus={},this.ttsFixed=K,this.ttsPreselected="",this.ttsMissingEngine=null,this.ttsMissingLanguage=null,this.enginesAt=0,this.armTimer=0,this.posterBust=Date.now(),this.stills=new $e(()=>this.requestUpdate(),(e,t)=>L(e,t)),this.posterTimer=0,this.mediaMode="off",this.picture=S(k.me?.user?.id),this.liveFailed={},this.liveTimer=0,this.settings=null,this.cameraAccess={},this.stop=null,this.poll=0,this.loading=!1,this.loadAgain=!1,this.onPicture=()=>{this.picture=S(k.me?.user?.id),this.requestUpdate()},this.onPictureToggle=e=>{const t=e.detail;t?.stationId&&this.setPicture(be(this.picture,t.stationId,t.mode))},this.onPictureFailed=e=>{const t=e.detail?.stationId;!t||this.liveFailed[t]||(this.liveFailed={...this.liveFailed,[t]:Date.now()},this.armLiveRetry())}}connectedCallback(){if(super.connectedCallback(),!!v()){if(!F("access.read")){this.forbidden=!0;return}this.load(),this.readMedia(),window.addEventListener(C,this.onPicture),this.picture=S(k.me?.user?.id),this.posterTimer=window.setInterval(()=>{document.hidden||(this.posterBust=Date.now())},Ce),this.stop=Y(e=>{e.type==="intercom_tts"?this.ttsStatus={...this.ttsStatus,[e.status.station_id]:e.status}:e.type!=="heartbeat"&&this.load()},e=>{this.setPolling(!e),e&&this.load()})}}disconnectedCallback(){super.disconnectedCallback(),this.stop?.(),this.stop=null,this.setPolling(!1),window.clearInterval(this.posterTimer),window.clearTimeout(this.armTimer),window.clearTimeout(this.holdTimer),window.removeEventListener(C,this.onPicture),window.clearTimeout(this.liveTimer),this.stills.dispose()}async readMedia(){try{this.settings=await O(),this.mediaMode=J(this.settings)}catch{}}setPicture(e){this.picture=e,this.liveFailed={},ke(k.me?.user?.id,e)}canLive(){return v()&&P("video.live")&&R("go2rtc")}cardPicture(e){if(!e.camera_entity||!v())return null;const t=xe(this.picture,e.id),s=this.mediaMode==="off"||t!=="live"?void 0:_e(e.id);return{...Te(t,{mediaMode:this.mediaMode,canLive:this.canLive(),hasCamera:!0,online:e.online,capsVideo:Q(this.caps,e.id,"video").allowed,video:s===void 0?void 0:Ee(s,Z(this.settings),X(this.settings)),drawer:!1,failedAt:this.liveFailed[e.id]??0,now:Date.now()}),mode:t}}armLiveRetry(){window.clearTimeout(this.liveTimer);const e=Object.values(this.liveFailed);e.length&&(this.liveTimer=window.setTimeout(()=>{const t=Date.now();this.liveFailed=Object.fromEntries(Object.entries(this.liveFailed).filter(([,s])=>t-s<D)),this.armLiveRetry()},Math.max(0,Math.min(...e)+D-Date.now())+50))}renderPictureChoice(e){const t=Le({mediaMode:this.mediaMode,canLive:this.canLive(),cameras:e.filter(o=>o.camera_entity).length});if(t.kind==="hidden")return g;const s=ee().picture,a=t.kind==="off";return n`<span class="picture" data-wiskey-picture-choice=${a?"off":"on"}>
      <sw-segmented
        data-wiskey-picture-all
        label=${s.group}
        ?disabled=${a}
        value=${a?"still":this.picture.all}
        .options=${[{value:"still",label:s.still,icon:n`<sw-icon name="image" size=${15}></sw-icon>`,attrs:{"data-picture":"still"},...a?{title:s.offHint}:{}},{value:"live",label:s.live,icon:n`<sw-icon name="live" size=${15}></sw-icon>`,attrs:{"data-picture":"live"},...a?{title:s.offHint}:{}}]}
        @change=${o=>this.setPicture(Se(this.picture,o.detail.value))}
      ></sw-segmented>
      ${a?n`<span class="why" data-wiskey-picture-off title=${s.offHint}>${s.off}</span>`:g}
    </span>`}setPolling(e){window.clearInterval(this.poll),this.poll=e?window.setInterval(()=>void this.load(),Ie):0}async load(){if(this.loading){this.loadAgain=!0;return}this.loading=!0;try{do{this.loadAgain=!1;try{this.feed=await te(),se().then(e=>this.caps=ie(e)),this.error="",this.dropStaleArm()}catch(e){e instanceof _&&e.status===403?this.forbidden=!0:this.error=T(e)}}while(this.loadAgain)}finally{this.loading=!1}}canAct(){return v()&&P("access.call")}canOpen(e){const t=this.feed?.door_access;return v()&&(t?!!t[e.id]:ze(s=>F(s)))}setResult(e,t,s,a){this.results={...this.results,[e]:a?{tone:t,text:s,door:a}:{tone:t,text:s}}}isHeld(e){return(this.held[e]??0)>Date.now()}hold(e,t){const s=Date.now()+t;this.held={...this.held,[e]:Math.max(this.held[e]??0,s)},window.clearTimeout(this.holdTimer);const a=Math.min(...Object.values(this.held).filter(o=>o>Date.now()));Number.isFinite(a)&&(this.holdTimer=window.setTimeout(()=>this.held={...this.held},a-Date.now()+50))}askRelease(e,t){const s=`${e.id}/${t.physical_index}`;this.releasing.has(s)||this.isHeld(s)||(this.confirmRelease={station:e,lock:t})}async doRelease(){const e=this.confirmRelease;if(!e)return;const t=`${e.station.id}/${e.lock.physical_index}`;if(!(this.releasing.has(t)||this.isHeld(t))){this.releasing=new Set([...this.releasing,t]);try{const s=ae(await ne(e.station.id,e.lock.physical_index)),a=re(new Date,{seconds:!0});this.setResult(e.station.id,s.tone,`${s.text} · ${a}`,s.outcome)}catch(s){const a=z(s);this.setResult(e.station.id,a.tone,a.text,oe(s).outcome),(a.unknown||s instanceof _&&s.code==="intercom_release_in_progress")&&this.hold(t,Ue(s))}finally{const s=new Set(this.releasing);s.delete(t),this.releasing=s,this.confirmRelease===e&&(this.confirmRelease=null)}}}onCall(e,t,s){if(this.callBusy.has(t.id)||this.feed?.state!=="ready"||e.detail>1)return;const a=this.armed;if(a&&a.id===t.id&&a.command===s&&a.callState===t.call_state){if(performance.now()-a.at<We)return;window.clearTimeout(this.armTimer),this.armed=null,this.sendCall(t,s);return}window.clearTimeout(this.armTimer),this.armed={id:t.id,command:s,at:performance.now(),callState:t.call_state},this.armTimer=window.setTimeout(()=>this.armed=null,Be)}dropStaleArm(){const e=this.armed;if(!e)return;const t=this.feed?.overview?.stations.find(s=>s.id===e.id);(this.feed?.state!=="ready"||!t||!t.online||t.call_state!==e.callState)&&(window.clearTimeout(this.armTimer),this.armed=null)}async sendCall(e,t){this.callBusy=new Set([...this.callBusy,e.id]);try{const s=await le(e.id,t);s.call&&this.setResult(e.id,s.call.acknowledged===!0?"ok":"warn",je(s.call))}catch(s){const a=z(s);this.setResult(e.id,a.tone,a.text)}finally{const s=new Set(this.callBusy);s.delete(e.id),this.callBusy=s,this.load()}}openSpeak(e){this.speakFor=e,this.ttsMessage="",this.ttsError="",!this.engines||Date.now()-this.enginesAt>6e4?this.loadEngines():this.applyFixed()}async loadEngines(){this.enginesNote="",this.enginesAt=Date.now();try{const e=await de();e.tts?(this.engines=e.tts,await this.applyFixed(),e.tts.engines.length||(this.enginesNote=i("אין בתשתית המערכת מנוע הקראה (TTS) ש־WisKey יכול להשתמש בו."))):this.enginesNote=e.state==="unsupported"?i("גרסת WisKey המותקנת אינה תומכת בהכרזות."):i("רשימת מנועי ההקראה אינה זמינה כרגע ({reason}).",{reason:e.last_error??e.state})}catch(e){this.enginesNote=T(e)}}async applyFixed(){try{this.ttsFixed=Me(await O())}catch{this.ttsFixed=K}const e=Fe(this.engines,this.ttsFixed);this.ttsEngine=e.engine,this.ttsLanguage=e.language,this.ttsPreselected=e.engine,this.ttsMissingEngine=e.missingEngine,this.ttsMissingLanguage=e.missingLanguage}pickEngine(e){this.ttsEngine=e,this.ttsLanguage=Oe(this.engines,e,this.ttsFixed),this.ttsMissingLanguage=null}async speak(){const e=this.speakFor,t=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ");if(!(!e||this.ttsBusy||!this.ttsEngine||!t||t.length>x)){this.ttsBusy=!0,this.ttsError="";try{const s=await ce(e.id,{engine_id:this.ttsEngine,language:this.ttsLanguage||null,message:t}),a=this.ttsStatus[e.id],o=l=>["started","generating","speaking","completed","closed"].indexOf(l.state);s.tts&&!(a&&a.at>=s.tts.at&&o(a)>o(s.tts))&&(this.ttsStatus={...this.ttsStatus,[e.id]:s.tts}),this.speakFor=null}catch(s){const a=z(s);a.unknown?(this.speakFor=null,this.setResult(e.id,a.tone,a.text)):this.ttsError=a.text}finally{this.ttsBusy=!1}}}render(){return v()?this.forbidden?n`<sw-page heading=${p("wk4_entry_center")}><sw-state-panel data-wiskey-state="no_permission" state="forbidden" heading=${i("אין לך הרשאת צפייה בבקרת הכניסה")} hint=${i("נדרשת ההרשאה צפייה בבקרת כניסה (WisKey). פנה למנהל המערכת.")}></sw-state-panel></sw-page>`:this.feed?this.renderPage(this.feed,!1):n`<sw-page heading=${p("wk4_entry_center")}>${this.error?n`<sw-state-panel data-wiskey-state="load_error" state="error" heading=${i("לא ניתן לטעון את מרכז הכניסה")} hint=${this.error}></sw-state-panel>`:n`<sw-state-panel state="loading"></sw-state-panel>`}</sw-page>`:this.renderPage({state:"ready",configured:!0,fresh:!0,fetched_at:null,last_error:null,overview:qe},!0)}renderPage(e,t){const s=e.overview;this.cameraAccess=e.camera_access??{};const a=`${p("wk4_entry_intro")}${this.canAct()||Object.values(this.feed?.door_access??{}).some(Boolean)?"":` · ${i("צפייה בלבד")}`}${t?` · ${i("נתוני הדגמה")}`:""}`;return n`<sw-page heading=${p("wk4_entry_center")} subheading=${a} wide>
      ${this.renderFeedBadge(e,t)}
      ${s&&e.state!=="ready"?this.renderStaleNote(e):g}
      ${this.error?n`<div class="note err" role="status">${this.error}</div>`:g}
      ${s?this.renderOverview(s):this.renderFeedPanel(e)}
      ${this.confirmRelease?this.renderReleaseConfirm():g}
      ${this.speakFor?this.renderSpeak():g}
    </sw-page>`}renderReleaseConfirm(){const{station:e,lock:t}=this.confirmRelease,s=H(e,t),a=this.releasing.has(`${e.id}/${t.physical_index}`);return n`<sw-dialog open heading=${i("שחרור דלת")} subheading=${s?`${e.name} · ${s}`:e.name} data-wiskey-release-dialog @close=${()=>this.confirmRelease=null}>
      <p>${i("פקודת שחרור תישלח עכשיו לעמדה")} <b>${e.name}</b>${s?n` (${s})`:g}. ${i("המנעול ישתחרר לזמן שמוגדר בעמדה עצמה, וכל מי שנמצא ליד הדלת יוכל להיכנס.")}</p>
      <p class="muted">${i("הפעולה נרשמת ביומן הביקורת של Arx בשמך. תשובת WisKey מאשרת רק שהפקודה התקבלה - לא שהדלת נפתחה בפועל.")}</p>
      <div slot="footer">
        <sw-button variant="ghost" data-wiskey-release-cancel @click=${()=>this.confirmRelease=null}>${i("ביטול")}</sw-button>
        <sw-button variant="danger" icon="unlock" data-wiskey-release-confirm ?disabled=${a} @click=${()=>void this.doRelease()}>${a?i("שולח…"):i("שחרר את הדלת")}</sw-button>
      </div>
    </sw-dialog>`}renderSpeak(){const e=this.speakFor,t=this.engines?.engines.find(d=>d.engine_id===this.ttsEngine),s=t?.supported_languages??[],a=this.ttsMessage.split(/\s+/).filter(Boolean).join(" ").length,o=!!t&&a>0&&a<=x&&!this.ttsBusy,l=Pe().dialog;return n`<sw-dialog open heading=${i("הכרזה בעמדה")} subheading=${e.name} data-wiskey-tts-dialog @close=${()=>this.speakFor=null}>
      <div class="form">
        ${this.ttsMissingEngine?n`<div class="note warn" role="status" data-wiskey-tts-engine-missing>${U(l.missingEngine,{engine:this.ttsMissingEngine})}</div>`:g}
        ${this.ttsMissingLanguage&&this.ttsLanguage?n`<div class="note warn" role="status" data-wiskey-tts-language-missing>${U(l.missingLanguage,{language:j(this.ttsMissingLanguage),auto:j(this.ttsLanguage)})}</div>`:g}
        ${this.engines?.engines.length?n`<sw-field label=${i("מנוע הקראה (תשתית המערכת)")} hint=${this.ttsEngine&&this.ttsPreselected&&this.ttsEngine!==this.ttsPreselected?l.overridden:""}>
                <sw-dropdown block data-wiskey-tts-engine label=${i("מנוע הקראה")} placeholder=${l.pickEngine} .value=${this.ttsEngine}
                  .items=${this.engines.engines.map(d=>({id:d.engine_id,label:d.engine_id===this.ttsFixed.engine?`${d.name} · ${l.fixedTag}`:d.name}))}
                  @change=${d=>this.pickEngine(d.detail.id)}></sw-dropdown>
              </sw-field>
              ${s.length?n`<sw-field label=${i("שפה")}>
                    <sw-dropdown block data-wiskey-tts-language label=${i("שפה")} .value=${this.ttsLanguage}
                      .items=${s.map(d=>({id:d,label:d}))}
                      @change=${d=>this.ttsLanguage=d.detail.id}></sw-dropdown>
                  </sw-field>`:g}
              <sw-field label=${i("ההודעה")} hint=${`${a}/${x}`}>
                <textarea data-wiskey-tts-message rows="3" maxlength=${x} .value=${this.ttsMessage} @input=${d=>this.ttsMessage=d.target.value}></textarea>
              </sw-field>`:n`<div class="muted" data-wiskey-tts-engines-state>${this.enginesNote||i("טוען את מנועי ההקראה…")}</div>`}
        <div class="note info" data-wiskey-tts-external>${i("ההודעה תושמע ברמקול של העמדה {station}. הטקסט נשלח למנוע ההקראה שנבחר בתשתית המערכת - אם זהו שירות ענן, הטקסט יוצא מהמבנה. ההכרזה נרשמת ביומן הביקורת בשמך, בלי הטקסט.",{station:e.name})}</div>
        ${this.ttsError?n`<div class="note err" role="alert" data-wiskey-tts-error>${this.ttsError}</div>`:g}
      </div>
      <div slot="footer">
        <sw-button variant="ghost" @click=${()=>this.speakFor=null}>${i("ביטול")}</sw-button>
        <sw-button variant="primary" icon="volume" data-wiskey-tts-send ?disabled=${!o} @click=${()=>void this.speak()}>${this.ttsBusy?i("שולח…"):i("השמע בעמדה")}</sw-button>
      </div>
    </sw-dialog>`}renderFeedBadge(e,t){if(t)return n`<sw-badge slot="actions" kind="neutral" label=${i("נתוני הדגמה")}></sw-badge>`;const{kind:s,label:a}=Ge(e.state,e.overview?.version);return n`<sw-badge slot="actions" data-wiskey-feed=${e.state} kind=${s} label=${a}></sw-badge>`}renderFeedPanel(e){const t=V[e.state==="ready"?"error":e.state];return n`<sw-state-panel icon="door" data-wiskey-state=${e.state} state=${t.panel} heading=${t.heading} hint=${t.hint}></sw-state-panel>`}renderStaleNote(e){return n`<div class="note stale" role="status" data-wiskey-stale>
      <sw-icon name="offline" size=${16}></sw-icon>
      <span>${V[e.state==="ready"?"error":e.state].heading}. ${i("מוצג המידע האחרון שהתקבל")}${e.fetched_at?n` (<bdi>${B(e.fetched_at,N(),e.overview?.default_zone??W)}</bdi>)`:g} - ${i("ייתכן שאינו עדכני.")}</span>
    </div>`}renderOverview(e){const t=e.stations,s=t.filter(r=>r.call_state==="ringing"&&r.online),a=t.filter(r=>!r.online||!!r.last_error||r.sync_state==="pending"),o=this.query.trim().toLocaleLowerCase(),l=t.filter(r=>r.name.toLocaleLowerCase().includes(o)?this.filter==="all"||this.filter==="online"&&r.online||this.filter==="attention"&&a.includes(r):!1),d=Math.max(1,Math.ceil(l.length/A)),m=Math.min(this.page,d-1),f=l.slice(m*A,(m+1)*A),$=e.default_zone??W;return n`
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
            <span class="count" data-wiskey-count>${he(l.length,p("devices"))}</span>
            ${this.renderPictureChoice(t)}
          </div>
          ${l.length?n`<div class="grid" @picture-toggle=${this.onPictureToggle} @picture-failed=${this.onPictureFailed}>${I(f,r=>r.id,r=>this.renderDoor(r,$))}</div>`:n`<sw-state-panel icon="door" compact state="empty" data-wiskey-empty heading=${t.length?i("לא נמצאו דלתות תואמות"):p("no_stations")}></sw-state-panel>`}
          ${d>1?n`<div class="pager">
                <sw-button size="sm" variant="ghost" ?disabled=${m===0} @click=${()=>this.page=m-1}>${p("wall_previous")}</sw-button>
                <span role="status"><bdi>${m+1} / ${d}</bdi></span>
                <sw-button size="sm" variant="ghost" ?disabled=${m+1>=d} @click=${()=>this.page=m+1}>${p("wall_next")}</sw-button>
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
          <div class="sub">
            <sw-badge kind=${a} ?filled=${s==="ringing"} data-wiskey-door-badge=${s} label=${p(s)}></sw-badge>
            <small>${!e.online&&e.last_seen?n`${p("last_seen")}: <bdi>${B(e.last_seen,N(),t)}</bdi>`:p("access_by_permissions")}</small>
          </div>
        </div>
      </div>
      ${s==="ringing"?n`<div class="ring" role="status"><sw-icon name="bell" size=${14}></sw-icon>${p("ringing")}</div>`:g}
      ${this.renderStill(e)}
      <div class="facts">
        ${this.renderLockFact(e)}
        <span>${i("סנכרון: {state}",{state:p(e.sync_state)})}</span>
        ${e.online&&e.call_state!=="ringing"?n`<span>${i("שיחה: {state}",{state:p(e.call_state)})}</span>`:g}
      </div>
      ${this.canAct()||this.canOpen(e)?this.renderActions(e):g}
    </article>`}renderLockFact(e){const t=Ae(e),s=t.key==="lock_enabled"?t.count>1?`${p("lock_enabled")} · ${t.count}`:p("lock_enabled"):t.key==="camera_only"?p("camera_only"):i("ללא דלת מנוהלת");return n`<span data-wiskey-lock-fact=${t.key}>${s}</span>`}renderStill(e){if(!e.camera_entity)return g;const t=this.stills.bust(e.id,this.posterBust),s=R("go2rtc")?this.cameraAccess[e.id]??"ready":"no_media",a=this.stills.phase(e.id,this.posterBust),o=e.online?s!=="ready"?s:a==="failed"?"unavailable":"image":"offline",l=o==="image"||o==="unavailable"?this.cardPicture(e):null,d=!!l&&l.show!=="none",m=!d||l.show==="still"&&!l.mark,f=o==="image"&&a==="loading";return n`<div class="still ${f?"loading":""}" data-wiskey-camera=${e.id} data-camera-state=${o} data-still-phase=${o==="image"?a:g} data-picture-mode=${l?l.mode:g}>
      ${o==="image"?n`<img
              src=${L(e.id,t)}
              alt=${`${i("מצלמה")} · ${e.name}`}
              decoding="async"
              @load=${()=>this.stills.loaded(e.id,t)}
              @error=${()=>this.stills.failed(e.id,t)}
            />${f?n`<span class="loadword" role="status">${i("טוען תמונה…")}</span>`:m?n`<span class="tag">${i("צילום")}</span>`:g}`:n`<div class="none" role="status">
            <sw-icon name=${o==="offline"?"offline":"camera"} size=${20}></sw-icon>
            <span>${De[o]}</span>
            ${o==="unavailable"?n`<sw-button size="sm" variant="ghost" icon="refresh" data-wiskey-still-retry @click=${()=>this.stills.retryNow(e.id)}>${i("נסה שוב")}</sw-button>`:g}
          </div>`}
      ${d&&o==="image"?n`<wk-station-picture corner="end" .stationId=${e.id} .stationName=${e.name} .poster=${L(e.id,t)} ?on=${l.show==="live"} ?button=${l.button} .mode=${l.mode} .mark=${l.mark}></wk-station-picture>`:g}
    </div>`}renderActions(e){const t=this.feed?.state==="ready",s=e.lock_enabled?e.locks.filter(w=>ge(this.caps,e.id,w.physical_index).allowed):[],a=e.online&&e.call_state==="ringing",o=e.online&&e.call_state==="in_call",l=this.results[e.id],d=this.ttsStatus[e.id],m=d?.state==="closed"?"warn":"ok",f=e.lock_enabled&&e.locks.length&&this.canOpen(e)?ue(this.caps,e.id):"",$=this.canAct()&&pe(this.caps,e.id).allowed,r=this.canOpen(e)?s:[];return we(this.caps,e.id)&&!r.length&&!l&&!d?g:n`<div class="actions" data-wiskey-actions=${e.id}>
      ${f?n`<p class="muted" role="note" data-wiskey-caps-unread=${this.caps.fallback?"fallback":"strict"}>${f}</p>`:g}
      ${(a||o)&&$?n`<div class="row call" role="group" aria-label=${i("שליטה בשיחה")} data-wiskey-call>
            ${(a?["answer","reject"]:["hangUp"]).map(w=>{const y=this.armed?.id===e.id&&this.armed.command===w&&this.armed.callState===e.call_state;return n`<sw-button
                size="sm"
                variant=${w==="answer"?"primary":"danger"}
                icon=${w==="answer"?"check":"close"}
                data-wiskey-call-command=${w}
                data-armed=${y?"true":"false"}
                ?disabled=${!t||this.callBusy.has(e.id)}
                @click=${b=>this.onCall(b,e,w)}
                >${y?i("לחצו שוב ל{action}",{action:M[w]}):M[w]}</sw-button
              >`})}
          </div>`:g}
      <div class="row">
        ${I(r,w=>w.physical_index,w=>{const y=H(e,w),b=`${e.id}/${w.physical_index}`,E=this.isHeld(b);return n`<sw-button
            size="sm"
            icon="unlock"
            data-wiskey-release=${w.physical_index}
            data-held=${E?"true":"false"}
            ?disabled=${!t||!e.online||this.releasing.has(b)||E}
            @click=${()=>this.askRelease(e,w)}
            >${E?i("ממתין לבירור…"):y?i("שחרור {name}",{name:y}):i("שחרור דלת")}</sw-button
          >`})}
        ${e.online&&$?n`<sw-button size="sm" variant="ghost" icon="volume" data-wiskey-speak ?disabled=${!t} @click=${()=>this.openSpeak(e)}>${i("הכרזה")}</sw-button>`:g}
      </div>
      ${l?n`<div class="result ${l.tone}" role="status" data-wiskey-result data-door-outcome=${l.door??g}>${l.text}</div>`:g}
      ${d?n`<div class="result ${m}" role="status" data-wiskey-tts-status=${d.state}>${Ve(d)}</div>`:g}
    </div>`}};c.styles=ve`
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
      /* R5-SECURITY: the station's name is the card's display line - 17/800 in the heading ink. STATION-AKUVOX-NO-ACCOUNT-2780: it has the
         head's whole width (the state badge sits on the small text's line under it, so a wrapped name gets shorter and the card does not
         grow by a line); three lines hold any real name, and the whole name is its tooltip */
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      line-clamp: 3;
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
    .title .sub {
      /* running text, not a flex row: a text that does not fit beside the badge (the last contact of an offline station) starts beside it and
         wraps under it, instead of moving whole to a line of its own and making the card a line taller.
         The badge is 5 px taller than the text line it joined: that much goes into the space under the head, so the card keeps its height */
      margin-block-end: -5px;
    }
    .title .sub sw-badge {
      margin-inline-end: var(--sw-s-2);
      vertical-align: middle;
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
  `;h([u()],c.prototype,"feed",2);h([u()],c.prototype,"caps",2);h([u()],c.prototype,"error",2);h([u()],c.prototype,"forbidden",2);h([u()],c.prototype,"query",2);h([u()],c.prototype,"filter",2);h([u()],c.prototype,"page",2);h([u()],c.prototype,"confirmRelease",2);h([u()],c.prototype,"releasing",2);h([u()],c.prototype,"results",2);h([u()],c.prototype,"held",2);h([u()],c.prototype,"callBusy",2);h([u()],c.prototype,"armed",2);h([u()],c.prototype,"speakFor",2);h([u()],c.prototype,"engines",2);h([u()],c.prototype,"enginesNote",2);h([u()],c.prototype,"ttsEngine",2);h([u()],c.prototype,"ttsLanguage",2);h([u()],c.prototype,"ttsMessage",2);h([u()],c.prototype,"ttsBusy",2);h([u()],c.prototype,"ttsError",2);h([u()],c.prototype,"ttsStatus",2);h([u()],c.prototype,"ttsFixed",2);h([u()],c.prototype,"ttsPreselected",2);h([u()],c.prototype,"ttsMissingEngine",2);h([u()],c.prototype,"ttsMissingLanguage",2);h([u()],c.prototype,"posterBust",2);h([u()],c.prototype,"mediaMode",2);h([u()],c.prototype,"picture",2);h([u()],c.prototype,"liveFailed",2);c=h([ye("wiskey-overview")],c);export{c as WiskeyOverview};
