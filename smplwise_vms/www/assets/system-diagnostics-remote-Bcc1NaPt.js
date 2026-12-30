import"./sw-remote-sessions-SEIKSK5m.js";import{b3 as f,n as G,E as xe,o as v,a as K,b4 as he,z as M,hn as ke,b5 as _e,b as i,A as u,cy as Ce,q as X,b6 as Ee,b0 as Se,b2 as Ae,a$ as Te,b1 as Re,N as F,c as Pe,ji as se,cf as b,qP as Oe,K as Ie,f as ze,qQ as Le,T as U,m as Me,mA as He,mJ as Ne,y as N,ap as Fe,qR as We,B as ae,aj as je}from"./index-quW4A4Qy.js";import{R as De}from"./read-back-eUMdqEI1.js";import{s as Be}from"./settings-CF_N9cGd.js";import{b as Ue}from"./bubble-chrome-E0fhNrC5.js";import{t as w}from"./system-b-WkQLmzW2.js";import{t as r}from"./system-a-I7d_brFW.js";import{a as Ve,b as qe}from"./android-download-D4OJXN5q.js";import{S as Ge}from"./system-diagnostics-CcgqLRi8.js";import"./remote-DO1wPMqa.js";import"./sw-logo-art-PLtEZJxU.js";import"./static-LEgRnv2M.js";import"./ha-bridge-DWmhCklh.js";import"./long-lists-DylBGJgC.js";import"./skins-Clyjii79.js";import"./skin-control-BLX-cGOK.js";import"./toast-controller-BPX0Tkjm.js";import"./edit-conflict-box-BKnNBc8J.js";import"./sw-edit-conflict-ggtdMzc-.js";import"./shared-edit-tLRCOwGK.js";import"./shared-rows-DCTB-7VB.js";import"./live-CwXAA-nC.js";import"./ha-sync-status-BN39UoTg.js";import"./plan-quality-CUSQovUX.js";import"./quality-mode-4GYIfFIj.js";import"./map-lI3Q6nJC.js";var Ke=Object.defineProperty,Xe=Object.getOwnPropertyDescriptor,z=(e,t,a,s)=>{for(var n=s>1?void 0:s?Xe(t,a):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(n=(s?c(t,a,n):c(n))||n);return s&&n&&Ke(t,a,n),n};const Je={inline:f("קוד או עיצוב מוטמע (inline)"),eval:"eval",self:f("מהאתר עצמו"),data:"data:",blob:"blob:",none:"—",other:f("אחר")};let T=class extends K{constructor(){super(...arguments),this.canEdit=!1,this.data=null,this.error="",this.busy=!1,this.armed=!1,this.message="",this.back=new De(this,async()=>{const e=await this.load();return this.error="",e})}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await he("csp-reports"),this.error="",this.back.landed()}catch(e){this.error=M(e)}return this.error}async setEnforce(e){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="",this.error="";try{await ke({"remote.csp_enforce":e?"true":"false"}),await this.back.confirm(()=>this.message=e?f("המדיניות המחמירה נאכפת מעכשיו."):f("המדיניות המחמירה חזרה לדיווח בלבד."),()=>this.data?.mode==="enforce"===e)}catch(t){this.error=M(t)}finally{this.busy=!1}}async clear(){this.busy=!0;try{await _e("csp-reports",{method:"DELETE"}),this.message=f("הספירה אופסה."),await this.load()}catch(e){this.error=M(e)}finally{this.busy=!1}}render(){const e=this.data;if(!e)return this.error?i`<div class="err" role="alert">${this.error}</div>`:i`<div class="muted">${f("טוען דיווחים…")}</div>`;const t=e.mode==="enforce",a=e.rows.filter(n=>(n.directive==="style-src-elem"||n.directive==="style-src")&&n.blocked==="inline").reduce((n,o)=>n+o.count,0),s=!t&&a>0;return i`
      <div class="mode" data-csp-mode=${e.mode}>
        <sw-badge kind=${t?"live":"partial"} label=${t?f("נאכפת"):f("דיווח בלבד")}></sw-badge>
        <span>${t?f("המדיניות המחמירה (בלי עיצוב מוטמע בתגיות style) נאכפת בגישה מרחוק."):f("המדיניות המחמירה נבדקת בדפדפנים ומדווחת, אבל עדיין לא נאכפת. אחרי שעוברים על הדיווחים אפשר לאכוף.")}</span>
      </div>
      ${e.rows.length?i`<table data-csp-table>
            <thead><tr><th>${f("הנחיה")}</th><th>${f("מה נחסם")}</th><th>${f("סוג")}</th><th>${f("כמות")}</th><th>${f("לאחרונה")}</th></tr></thead>
            <tbody>${e.rows.map(n=>i`<tr>
              <td class="ltr">${n.directive}</td>
              <td class="ltr">${Je[n.blocked]??n.blocked}</td>
              <td>${n.disposition==="enforce"?f("נחסם"):f("דיווח")}</td>
              <td>${n.count}</td>
              <td>${Ce(new Date(n.last_at))}</td>
            </tr>`)}</tbody>
          </table>`:i`<div class="muted" data-csp-empty>${f("אין דיווחים. דפדפנים שולחים דיווח רק כשמשהו בדף חורג מהמדיניות.")}</div>`}
      <div class="muted">${f("נשמרות ספירות בלבד (הנחיה, מקור חסום, סוג) - בלי כתובות דפים, תוכן או משתמשים. דיווחים ממקורות לא מוכרים הם לרוב תוספי דפדפן.")}</div>
      ${this.canEdit&&s?i`<div class="warn" role="note" data-csp-enforce-blocked>${f("אי אפשר לאכוף עדיין: דפדפנים דיווחו על {n} מקרים של עיצוב מוטמע בתגית style, והאכיפה הייתה משאירה את המסכים האלה בלי עיצוב. אחרי תיקון בגרסה הבאה - לאפס את הספירה ולבדוק שוב.",{n:a})}</div>`:u}
      ${this.canEdit?i`<div class="foot">
            <sw-button size="sm" variant=${this.armed?t?"secondary":"danger":t?"secondary":"primary"} icon="shield" data-csp-enforce ?disabled=${this.busy||s} @click=${()=>void this.setEnforce(!t)}>
              ${this.armed?f("לאשר?"):t?f("חזרה לדיווח בלבד"):f("אכוף את המדיניות המחמירה")}
            </sw-button>
            ${this.armed?i`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${f("ביטול")}</sw-button>`:u}
            <sw-button size="sm" variant="ghost" icon="refresh" ?disabled=${this.busy} @click=${()=>void this.load()}>${f("רענון")}</sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" data-csp-clear ?disabled=${this.busy||!e.rows.length} @click=${()=>void this.clear()}>${f("איפוס הספירה")}</sw-button>
          </div>`:u}
      ${this.message?i`<div class="ok" role="status">${this.message}</div>`:u}
      ${this.back.note()}
      ${this.error?i`<div class="err" role="alert">${this.error}</div>`:u}
    `}};T.styles=G`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    .mode {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      font-size: var(--sw-fs-xs);
    }
    th,
    td {
      text-align: start;
      padding: 5px 6px;
      border-block-end: 1px solid var(--sw-border);
    }
    th {
      color: var(--sw-text-3);
      font-weight: 500;
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
      text-align: start;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .warn {
      padding: 8px;
      border-radius: var(--sw-r-xs);
      background: var(--sw-warning-soft);
      font-size: var(--sw-fs-xs);
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ok {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
  `;z([xe({type:Boolean})],T.prototype,"canEdit",2);z([v()],T.prototype,"data",2);z([v()],T.prototype,"error",2);z([v()],T.prototype,"busy",2);z([v()],T.prototype,"armed",2);z([v()],T.prototype,"message",2);T=z([X("sw-csp-reports")],T);const ge="security.app_refresh",$e="security.app_session_exchange",Ye="security.app_refresh_access_minutes",we=15,V={refresh:!1,exchange:!1,accessMinutes:10};function ne(e){const t=e??{},a=t[Ye];return{refresh:t[ge]==="on",exchange:t[$e]==="on",accessMinutes:typeof a=="number"&&Number.isInteger(a)?a:V.accessMinutes}}function Qe(e,t,a){return t==="refresh"?{...e,refresh:a,exchange:a?e.exchange:!1}:{...e,exchange:a}}function re(e,t,a){return a&&!e[t]}function oe(e,t,a){return a&&(t.refresh&&!e.refresh||t.exchange&&!e.exchange)?"remote_on":t.exchange&&!e.exchange&&!t.refresh?"exchange_needs_refresh":t.exchange&&t.accessMinutes>we?"access_too_long":null}function ie(e,t){const a={};return e.refresh!==t.refresh&&(a[ge]=t.refresh?"on":"off"),e.exchange!==t.exchange&&(a[$e]=t.exchange?"on":"off"),a}function ce(e,t){const a=[];return e.refresh&&!t.refresh&&a.push("refresh"),e.exchange&&!t.exchange&&a.push("exchange"),a}const Ze=()=>he("auth/app/settings"),et=e=>Ee("auth/app/settings",e),J={title:"כניסה מהאפליקציה לנייד",sub:"למנהל מערכת. ההפעלה רק מתוך הרשת המקומית; הכיבוי אפשרי מכל מקום ומנתק מיד.",refresh:"כניסה שמורה באפליקציה",refreshHint:"האפליקציה נשארת מחוברת בלי סיסמה בכל פתיחה. כיבוי מסיים מיד את הכניסה השמורה בכל הטלפונים.",exchange:"חיבור מסך האפליקציה",exchangeHint:"מסך האפליקציה נפתח מחובר בעזרת קוד חד־פעמי, בלי בקשת סיסמה. דורש כניסה שמורה פעילה.",off:"כבוי",on:"פעיל",localOnly:"את ההפעלה עושים רק מתוך הרשת המקומית",needsRefresh:"קודם מפעילים את הכניסה השמורה באפליקציה",accessTooLong:"כשחיבור מסך האפליקציה פעיל, תוקף אסימון הגישה עד {max} דקות (כעת {n}). יש לקצר אותו קודם.",save:"שמור",saved:"ההגדרות נשמרו",savedEnded:"ההגדרות נשמרו · {n} כניסות שמורות הסתיימו",confirmTitle:"לשמור ולנתק?",confirmRefresh:"הכניסה השמורה בכל הטלפונים תסתיים עכשיו. כל משתמש יתבקש להיכנס שוב באפליקציה.",confirmExchange:"מסכי האפליקציה שנפתחו בחיבור הזה ינותקו עכשיו.",confirmGo:"שמור ונתק",cancel:"ביטול",loadError:"הגדרות הכניסה מהאפליקציה לא נטענו",demo:"נתוני הדגמה: ההגדרות נשמרות רק מול השרת."},ve=Se("en","i18n/app-signin","en"),tt={he:J,en:ve};function st(){return Re(["en"])}function $(e,t,a=st()){const s=tt[a][e]??J[e]??e;return Te(s,t)}Ae("i18n/app-signin",{he:J,en:ve});var at=Object.defineProperty,nt=Object.getOwnPropertyDescriptor,R=(e,t,a,s)=>{for(var n=s>1?void 0:s?nt(t,a):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(n=(s?c(t,a,n):c(n))||n);return s&&n&&at(t,a,n),n};let E=class extends K{constructor(){super(...arguments),this.saved=V,this.draft=V,this.phase=F()?"loading":"demo",this.busy=!1,this.asking=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),F()&&this.load()}async load(){try{const e=await Ze();this.adopt(ne(e.settings))}catch(e){e instanceof Pe&&(e.status===403||e.status===404)?this.phase="hidden":(this.phase="error",this.error=`${$("loadError")}: ${M(e)}`)}}adopt(e){this.saved=e,this.draft={...e},this.phase="ready"}set(e,t){this.draft=Qe(this.draft,e,t),this.message="",this.error=""}ask(){ce(this.saved,this.draft).length?this.asking=!0:this.save()}async save(){this.asking=!1;const e=ie(this.saved,this.draft);if(!(!Object.keys(e).length||oe(this.saved,this.draft,se("app_sign_in")))){this.busy=!0,this.error="";try{const t=await et(e);this.adopt(ne(t.settings)),this.message=t.families_ended?$("savedEnded",{n:t.families_ended}):$("saved")}catch(t){this.error=M(t)}finally{this.busy=!1}}}problemText(e){const t=oe(this.saved,this.draft,e);return t==="remote_on"?$("localOnly"):t==="exchange_needs_refresh"?$("needsRefresh"):t==="access_too_long"?$("accessTooLong",{max:we,n:this.draft.accessMinutes}):""}row(e,t,a){const s=this.draft[e],n=a||re(this.saved,e,t)||e==="exchange"&&!this.draft.refresh,o=$(e),c=re(this.saved,e,t)?$("localOnly"):e==="exchange"&&!this.draft.refresh?$("needsRefresh"):"";return i`<div class="row" data-app-signin-row=${e}><span class="lbl">${o}<span class="muted">${$(e==="refresh"?"refreshHint":"exchangeHint")}</span>
        ${c?i`<span class="muted note" data-app-signin-note=${e}>${c}</span>`:u}</span>
      <sw-segmented label=${o} data-app-signin=${e} value=${s?"on":"off"} @change=${m=>this.set(e,m.detail.value==="on")}
        .options=${[{value:"off",label:$("off"),disabled:a,attrs:{"data-v":"off"}},{value:"on",label:$("on"),disabled:n,attrs:{"data-v":"on"}}]}></sw-segmented></div>`}render(){if(this.phase==="hidden"||this.phase==="loading")return u;const e=se("app_sign_in"),t=this.phase!=="ready"||this.busy,a=Object.keys(ie(this.saved,this.draft)).length>0,s=a?this.problemText(e):"",n=ce(this.saved,this.draft);return i`<sw-card heading=${$("title")} subheading=${$("sub")} data-card="remote.app-signin" data-app-signin-card>
      <div class="set-col">${this.row("refresh",e,t)}${this.row("exchange",e,t)}</div>
      ${this.phase==="ready"?i`<div class="foot sticky" data-app-signin-foot>
            <sw-button variant="primary" size="sm" icon="check" data-app-signin-save ?disabled=${!a||!!s||this.busy} @click=${()=>this.ask()}>${$("save")}</sw-button>
            ${s?i`<span class="err" role="alert" data-app-signin-problem>${s}</span>`:u}
            ${this.message?i`<span class="ok" role="status" data-app-signin-message>${this.message}</span>`:u}
            ${this.error?i`<span class="err" role="alert" data-app-signin-error>${this.error}</span>`:u}
          </div>`:i`<div class="muted" data-app-signin-readonly>${this.phase==="error"?this.error:$("demo")}</div>`}
      <sw-dialog ?open=${this.asking} heading=${$("confirmTitle")} @close=${()=>this.asking=!1} data-app-signin-confirm>
        ${n.includes("refresh")?i`<p data-app-signin-ends="refresh">${$("confirmRefresh")}</p>`:u}
        ${n.includes("exchange")?i`<p data-app-signin-ends="exchange">${$("confirmExchange")}</p>`:u}
        <sw-button slot="footer" @click=${()=>this.asking=!1}>${$("cancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-app-signin-confirm-go @click=${()=>void this.save()}>${$("confirmGo")}</sw-button>
      </sw-dialog>
    </sw-card>`}};E.styles=[Be,G`
    :host { display: block; }
    .foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-start: 12px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  `];R([v()],E.prototype,"saved",2);R([v()],E.prototype,"draft",2);R([v()],E.prototype,"phase",2);R([v()],E.prototype,"busy",2);R([v()],E.prototype,"asking",2);R([v()],E.prototype,"message",2);R([v()],E.prototype,"error",2);E=R([X("system-app-signin")],E);const rt=2e4,ot=3e3,it=500,de=1e3;function ct(e){const t=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(e);if(!t)return null;const a=t.slice(1).map(Number);return a.every(s=>s>=0&&s<=255)?a:null}function Y(e){let t=(e??"").trim().toLowerCase();if(!t)return"unknown";if(t.endsWith(".local"))return"mdns";if(t=t.replace(/^\[|\]$/g,"").replace(/%.*$/,""),t.includes(":")){const o=/^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(t);return o?Y(o[1]):"ipv6"}const a=ct(t);if(!a)return"unknown";const[s,n]=a;return s===10||s===127||s===172&&n>=16&&n<=31||s===192&&n===168||s===169&&n===254?"private":s===100&&n>=64&&n<=127?"cgnat":s===0||s>=224?"unknown":"public"}function le(e){const t=e.trim().replace(/^a=/,"").replace(/^candidate:/,"").split(/\s+/);if(t.length<8||t[6]!=="typ")return null;const a=t[2].toLowerCase(),s=t[7].toLowerCase();return{type:s==="host"||s==="srflx"||s==="prflx"||s==="relay"?s:"unknown",protocol:a==="udp"||a==="tcp"?a:"unknown",cls:Y(t[4]),component:Number(t[1])||1}}function dt(e){return e.split(/\r?\n/).map(t=>t.trim()).filter(t=>t.startsWith("a=candidate:"))}function lt(e){const t=c=>c.exec(e)?.[1]?.split(".")[0]??"";let a="Unknown",s="";/Edg(A|iOS)?\//.test(e)?(a="Edge",s=t(/Edg(?:A|iOS)?\/([\d.]+)/)):/SamsungBrowser\//.test(e)?(a="Samsung Internet",s=t(/SamsungBrowser\/([\d.]+)/)):/OPR\//.test(e)?(a="Opera",s=t(/OPR\/([\d.]+)/)):/Firefox\/|FxiOS\//.test(e)?(a="Firefox",s=t(/(?:Firefox|FxiOS)\/([\d.]+)/)):/CriOS\//.test(e)?(a="Chrome (iOS)",s=t(/CriOS\/([\d.]+)/)):/Chrome\//.test(e)?(a="Chrome",s=t(/Chrome\/([\d.]+)/)):/Safari\//.test(e)&&/Version\//.test(e)&&(a="Safari",s=t(/Version\/([\d.]+)/));const n=/Android/.test(e)?"Android":/iPhone|iPad|iPod/.test(e)?"iOS":/Windows/.test(e)?"Windows":/Mac OS X|Macintosh/.test(e)?"macOS":/CrOS/.test(e)?"ChromeOS":/Linux/.test(e)?"Linux":"Unknown",o=/Mobi|Android|iPhone|iPad|iPod/.test(e);return{browser:s?`${a} ${s}`:a,os:n,mobile:o}}const pt=/\b\d{1,3}(?:\.\d{1,3}){3}\b/g,ut=/(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}/gi,ft=/\b[\w-]+(?:\.[\w-]+)*\.(?:local|lan|internal|test)\b/gi,mt=/\b[A-Za-z0-9_-]{24,}\b/g;function _(e){return String(e??"").replace(pt,"<addr>").replace(ut,t=>/\d|[a-f]{2}/i.test(t)?"<addr>":t).replace(ft,"<host>").replace(mt,"<token>").slice(0,160)}function ht(e){const t=[];return e?.forEach(a=>{a&&typeof a=="object"&&t.push(a)}),t}const k=e=>typeof e=="number"&&Number.isFinite(e)?e:null,x=e=>typeof e=="string"?e:"";function gt(e,t){const a=e.filter(c=>c.type==="inbound-rtp"),s=a.find(c=>(x(c.kind)||x(c.mediaType))==="video"),n=a.find(c=>(x(c.kind)||x(c.mediaType))==="audio"),o=s?e.find(c=>c.type==="codec"&&c.id===s.codecId):void 0;return{at:t,bytes:k(s?.bytesReceived)??0,packets:k(s?.packetsReceived),packetsLost:k(s?.packetsLost),frames:k(s?.framesDecoded),width:k(s?.frameWidth),height:k(s?.frameHeight),pli:k(s?.pliCount),nack:k(s?.nackCount),codec:x(o?.mimeType),audioBytes:n?k(n.bytesReceived)??0:null}}const $t=e=>e==="host"||e==="srflx"||e==="prflx"||e==="relay"?e:"unknown",wt=e=>e==="udp"||e==="tcp"?e:"unknown";function pe(e){return{type:$t(e?.candidateType),protocol:wt(x(e?.protocol).toLowerCase()),cls:Y(x(e?.address)||x(e?.ip)),networkType:x(e?.networkType)}}function vt(e){const t=e.find(m=>m.type==="transport"&&x(m.selectedCandidatePairId)),a=e.filter(m=>m.type==="candidate-pair"),s=(t?a.find(m=>m.id===t.selectedCandidatePairId):void 0)??a.find(m=>m.selected===!0)??a.find(m=>m.nominated===!0&&m.state==="succeeded");if(!s)return null;const n=e.find(m=>m.type==="local-candidate"&&m.id===s.localCandidateId),o=e.find(m=>m.type==="remote-candidate"&&m.id===s.remoteCandidateId),c=k(s.currentRoundTripTime);return{local:pe(n),remote:pe(o),relayProtocol:x(n?.relayProtocol),rttMs:c==null?null:Math.round(c*1e3)}}function bt(e){const t={states:{},requestsSent:0,responsesReceived:0};for(const a of e){if(a.type!=="candidate-pair")continue;const s=x(a.state)||"unknown";t.states[s]=(t.states[s]??0)+1,t.requestsSent+=k(a.requestsSent)??0,t.responsesReceived+=k(a.responsesReceived)??0}return t}function yt(e){const t=new Set;for(const a of e)a.type==="local-candidate"&&x(a.networkType)&&t.add(x(a.networkType));return[...t].sort()}function xt(e,t,a){return{profile:e,cameraLabel:t,env:a,endReason:"timeout",durationMs:0,ws:{openedAt:null,answerAt:null,closeCode:null,closeAt:null,relayError:""},refusal:null,setupError:"",gathering:{state:"new",completeAt:null},localCandidates:[],remoteCandidates:[],iceErrors:{},timeline:[],samples:[],last:null,firstFrameAt:null,selectedPair:null,checks:null,networkTypes:[],connectedAt:null,droppedAfterConnect:!1,verdict:""}}function ue(e,t){const a=e.find(s=>s.type===t.type&&s.protocol===t.protocol&&s.cls===t.cls);a?a.count+=1:e.push({type:t.type,protocol:t.protocol,cls:t.cls,count:1})}const L=(e,t)=>e.filter(a=>a.type===t).reduce((a,s)=>a+s.count,0),kt=e=>e.some(t=>t.cls==="ipv6"),_t=e=>e.connectedAt!=null||e.timeline.some(t=>t.kind==="conn"&&t.value==="connected"||t.kind==="ice"&&(t.value==="connected"||t.value==="completed")),Ct=e=>b("הגעת למכסת הזרמים החיים בחיבור הזה{v} - הבדיקה לא רצה",{v:e>0?` (${e})`:""});function q(e){if(e.refusal?.kind==="cap")return Ct(e.refusal.max);if(e.refusal?.kind==="denied")return b("אין הרשאת צפייה במצלמה הזו - הבדיקה לא רצה");if(e.refusal?.kind==="auth")return b("נדרשת הזדהות מחדש - הבדיקה לא רצה");if(e.setupError)return b("WebRTC לא זמין בדפדפן הזה ({setupError})",{setupError:e.setupError});const t=e.last,a=t?.frames??null,s=t?.bytes??0;return e.firstFrameAt!=null||a!=null&&a>0?b("מחובר ומנגן"):e.endReason==="aborted"?b("הבדיקה הופסקה"):e.ws.openedAt==null?b("לא ניתן לפתוח את חיבור השידור לשרת (WebSocket) - רשת, הרשאה או שרת הווידאו"):e.ws.relayError==="upstream_unavailable"?b("שרת הווידאו (go2rtc) אינו זמין"):e.ws.relayError==="access_lost"?b("ההרשאה לצפייה במצלמה הזו הוסרה"):e.ws.answerAt==null?e.ws.relayError?b("שרת הווידאו סירב להצעה ({relayError})",{relayError:e.ws.relayError}):b("שרת הווידאו לא החזיר תשובה להצעת ה־WebRTC (הזרם לא זמין)"):_t(e)?s>0&&a==null?b("מחובר והווידאו מגיע (הדפדפן לא מדווח על פענוח)"):s>0?b("מחובר אך אין פענוח - קודק או פרופיל שהדפדפן לא מפענח"):e.droppedAfterConnect?b("החיבור נותק אחרי שהתחבר, לפני שהגיע וידאו"):b("מחובר אך לא מגיע וידאו (RTP) - הזרם ריק או חסום בנתיב"):e.remoteCandidates.length===0?b("go2rtc לא שלח מועמדי ICE - בעיה בצד השרת"):L(e.localCandidates,"srflx")+L(e.localCandidates,"relay")===0?b("לא נאסף מועמד ציבורי בדפדפן - STUN חסום ברשת הזו, ייתכן שה־UDP כולו חסום"):b("ICE לא התחבר - כנראה UDP חסום ברשת הזו")}const fe=e=>`${e.type} ${e.protocol} ${e.cls}${e.count>1?` x${e.count}`:""}`,B=e=>e==null?"-":`${e} ms`;function me(e){return`${e.type} ${e.protocol} ${e.cls}${e.networkType?` (${e.networkType})`:""}`}function Et(e){return["SmplWise video connection test",`browser: ${e.browser} / ${e.os}${e.mobile?" (mobile)":""}`,`channel: ${e.remote?"remote (Arx)":"local (Ingress)"}`,`navigator.connection: type=${e.connectionType||"-"} effective=${e.effectiveType||"-"}`]}function St(e){const t=[];t.push(`=== ${e.cameraLabel} / ${e.profile} ===`),t.push(`verdict: ${e.verdict||q(e)}`),t.push(`ended: ${e.endReason} after ${e.durationMs} ms`),t.push(`signalling: ws open ${B(e.ws.openedAt)}, answer ${B(e.ws.answerAt)}${e.ws.closeCode!=null?`, ws closed code ${e.ws.closeCode} at ${B(e.ws.closeAt)}`:""}${e.ws.relayError?`, relay error ${_(e.ws.relayError)}`:""}`),e.refusal&&t.push(`refused: ${e.refusal.kind}${e.refusal.max>0?` (max ${e.refusal.max})`:""}`),e.setupError&&t.push(`setup error: ${_(e.setupError)}`);const a=e.localCandidates;t.push(`local ICE: gathering ${e.gathering.state}${e.gathering.completeAt!=null?` (complete at ${e.gathering.completeAt} ms)`:""}`),t.push(`local candidates: host ${L(a,"host")}, srflx ${L(a,"srflx")}, prflx ${L(a,"prflx")}, relay ${L(a,"relay")}; ipv6: ${kt(a)?"yes":"no"}`),a.length&&t.push(`  ${a.map(fe).join("; ")}`),e.networkTypes.length&&t.push(`local networks: ${e.networkTypes.join(", ")}`);const s=Object.entries(e.iceErrors);s.length&&t.push(`ICE gathering errors: ${s.map(([n,o])=>`${_(n)} x${o}`).join("; ")}`),t.push(`remote candidates (from go2rtc): ${e.remoteCandidates.reduce((n,o)=>n+o.count,0)}`);for(const n of e.remoteCandidates)t.push(`  ${fe(n)}`);if(e.selectedPair){const n=e.selectedPair;t.push(`selected pair: ${me(n.local)} <-> ${me(n.remote)}${n.relayProtocol?`; relay via ${n.relayProtocol}`:""}${n.rttMs!=null?`; rtt ${n.rttMs} ms`:""}`)}else t.push("selected pair: none");e.checks&&t.push(`connectivity checks: pairs ${Object.entries(e.checks.states).map(([n,o])=>`${n} ${o}`).join(", ")||"none"}; STUN requests sent ${e.checks.requestsSent}, answered ${e.checks.responsesReceived}`),t.push("timeline:");for(const n of e.timeline)t.push(`  ${String(n.at).padStart(6)} ms  ${n.kind}: ${_(n.value)}`);t.push("inbound video (about once a second):"),e.samples.length||t.push("  no statistics");for(const n of e.samples){const o=n.width&&n.height?`${n.width}x${n.height}`:"-";t.push(`  ${String(n.at).padStart(6)} ms  bytes ${n.bytes}  packets ${n.packets??"-"}  lost ${n.packetsLost??"-"}  frames ${n.frames??"n/a"}  size ${o}  pli ${n.pli??"-"}  nack ${n.nack??"-"}  codec ${_(n.codec)||"-"}${n.audioBytes!=null?`  audio bytes ${n.audioBytes}`:""}`)}return t.push(`first frame: ${e.firstFrameAt!=null?`${e.firstFrameAt} ms`:"none"}`),t}function At(e){if(!e.length)return"";const t=Et(e[0].env);for(const a of e)t.push("",...St(a));return t.join(`
`)}function Tt(e){const t=performance.now(),a=()=>Math.round(performance.now()-t),s=xt(e.profile,e.cameraLabel,e.env),n=()=>e.onUpdate?.(s),o=(y,d)=>{s.timeline.push({at:a(),kind:y,value:d}),n()},c=new Set,m=y=>{const d=y.replace(/^a=/,"");if(c.has(d))return;c.add(d);const g=le(y);g&&ue(s.remoteCandidates,g)};return new Promise(y=>{let d=null,g=null,A=!1,O=0,W=0,Q=-de,j=!1,D=0;const Z=async()=>{if(!(!g||j)){j=!0;try{const l=ht(await g.getStats()),h=a(),p=gt(l,h);s.last=p,s.firstFrameAt==null&&p.frames!=null&&p.frames>0&&(s.firstFrameAt=h,o("track",`first frame decoded (${p.width??"?"}x${p.height??"?"})`),!D&&!A&&(D=window.setTimeout(()=>void C("frame"),ot))),(h-Q>=de||s.firstFrameAt===h&&s.samples[s.samples.length-1]?.at!==h)&&(s.samples.push(p),Q=h),s.selectedPair=vt(l)??s.selectedPair,s.checks=bt(l),s.networkTypes=yt(l)}catch{}finally{j=!1}n()}},C=async l=>{if(!A){A=!0,s.endReason=l,window.clearInterval(O),window.clearTimeout(W),window.clearTimeout(D),e.signal?.removeEventListener("abort",ee),j=!1,await Promise.race([Z(),new Promise(h=>window.setTimeout(h,800))]),s.durationMs=a();try{g&&(g.onicegatheringstatechange=g.oniceconnectionstatechange=g.onconnectionstatechange=g.onsignalingstatechange=g.ontrack=g.onicecandidate=g.onicecandidateerror=null),g?.close()}catch{}if(g=null,d){d.onopen=d.onmessage=d.onclose=d.onerror=null;try{d.close()}catch{}d=null}s.verdict=q(s),n(),y(s)}},ee=()=>void C("aborted");if(e.signal?.aborted){s.endReason="aborted",s.verdict=q(s),y(s);return}e.signal?.addEventListener("abort",ee),W=window.setTimeout(()=>void C("timeout"),e.maxMs??rt);const H=(l,h=0)=>{s.refusal={kind:l,max:h>0?h:0},o("note",`refused: ${l}`),C("refused")},be=async()=>{if(typeof RTCPeerConnection>"u"){s.setupError="RTCPeerConnection",C("error");return}try{const l=new RTCPeerConnection({iceServers:e.iceServers??Oe});g=l,s.gathering.state=l.iceGatheringState,l.onicegatheringstatechange=()=>{s.gathering.state=l.iceGatheringState,l.iceGatheringState==="complete"&&(s.gathering.completeAt=a()),o("gathering",l.iceGatheringState)},l.oniceconnectionstatechange=()=>{const p=l.iceConnectionState;s.connectedAt!=null&&(p==="disconnected"||p==="failed")&&(s.droppedAfterConnect=!0),o("ice",p)},l.onconnectionstatechange=()=>{const p=l.connectionState;p==="connected"&&s.connectedAt==null&&(s.connectedAt=a()),s.connectedAt!=null&&(p==="disconnected"||p==="failed")&&(s.droppedAfterConnect=!0),o("conn",p),p==="failed"&&C("ice_failed")},l.onsignalingstatechange=()=>o("signaling",l.signalingState),l.ontrack=p=>o("track",`${p.track?.kind??"?"} track`),l.onicecandidate=p=>{if(!p.candidate)return;const I=le(p.candidate.candidate);I&&ue(s.localCandidates,I),d&&d.readyState===WebSocket.OPEN&&d.send(JSON.stringify({type:"webrtc/candidate",value:p.candidate.candidate})),n()},l.onicecandidateerror=p=>{const I=p,te=`${I.errorCode??"?"} ${_(I.errorText??"")}`.trim();s.iceErrors[te]=(s.iceErrors[te]??0)+1,n()},l.addTransceiver("video",{direction:"recvonly"}),l.addTransceiver("audio",{direction:"recvonly"});const h=await l.createOffer();if(A||(await l.setLocalDescription(h),A))return;d?.send(JSON.stringify({type:"webrtc/offer",value:h.sdp})),o("note","offer sent"),O=window.setInterval(()=>void Z(),it)}catch(l){if(A)return;s.setupError=_(l?.name||"error"),C("error")}},ye=l=>{let h;try{h=JSON.parse(l)}catch{return}if(h.type==="error"){if(h.value==="remote_live_cap")return H("cap",Number(h.max)||0);s.ws.relayError=_(h.value??"error"),o("ws",`relay error ${s.ws.relayError}`),h.value==="access_lost"&&H("denied");return}if(h.type==="webrtc/answer"){s.ws.answerAt=a();const p=h.value??"";dt(p).forEach(m),o("ws","answer received"),g?.setRemoteDescription({type:"answer",sdp:p}).catch(I=>{s.setupError=`setRemoteDescription ${_(I?.name||"")}`.trim(),C("error")});return}if(h.type==="webrtc/candidate"){const p=h.value??"";m(p),n(),g?.addIceCandidate({candidate:p,sdpMid:"0"}).catch(()=>{})}};try{d=new WebSocket(e.wsUrl)}catch{s.setupError="WebSocket",C("ws_failed");return}d.onopen=()=>{s.ws.openedAt=a(),o("ws","open"),be()},d.onmessage=l=>{typeof l.data=="string"&&ye(l.data)},d.onerror=()=>{},d.onclose=l=>{if(s.ws.closeCode=l.code,s.ws.closeAt=a(),o("ws",`closed code ${l.code}`),!A){if(l.code===4429)return H("cap",s.refusal?.max??0);if(l.code===4403)return H("denied");if(l.code===4401)return H("auth");C(s.ws.openedAt==null?"ws_failed":"ws_closed")}}})}function Rt(e=navigator){return{connectionType:_(e.connection?.type??""),effectiveType:_(e.connection?.effectiveType??"")}}var Pt=Object.defineProperty,Ot=Object.getOwnPropertyDescriptor,P=(e,t,a,s)=>{for(var n=s>1?void 0:s?Ot(t,a):t,o=e.length-1,c;o>=0;o--)(c=e[o])&&(n=(s?c(t,a,n):c(n))||n);return s&&n&&Pt(t,a,n),n};function It(){const e=lt(navigator.userAgent);return{browser:e.browser,os:e.os,mobile:e.mobile,remote:Me.me?.channel==="remote",...Rt()}}let S=class extends K{constructor(){super(...arguments),this.bubbleSkin=new Ie(this),this.cameras=null,this.cameraId="",this.choice="sub",this.running=!1,this.reports=[],this.error="",this.copied="",this.abort=null,this.runId=0,this.stop=()=>{this.runId+=1,this.abort?.abort(),this.abort=null}}connectedCallback(){super.connectedCallback(),window.addEventListener("pagehide",this.stop),this.loadCameras()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("pagehide",this.stop),this.stop()}async loadCameras(){try{const e=await ze();this.cameras=e.cameras.filter(t=>t.enabled&&t.can_view_live!==!1),!this.cameraId&&this.cameras.length&&(this.cameraId=this.cameras[0].id)}catch(e){this.cameras=[],this.error=M(e)}}cancel(){this.abort?.abort()}async start(){const e=this.cameras?.find(o=>o.id===this.cameraId);if(!e||this.running)return;const t=this.runId+=1,a=new AbortController;this.abort=a,this.running=!0,this.error="",this.copied="",this.reports=[];const s=It(),n=this.choice==="both"?["sub","main"]:[this.choice];try{for(const o of n){if(a.signal.aborted||t!==this.runId)break;const c=[...this.reports],m=await Tt({wsUrl:Le(e.id,o),profile:o,cameraLabel:`camera channel ${e.channel}`,env:s,signal:a.signal,onUpdate:y=>{t===this.runId&&(this.reports=[...c,y])}});if(t!==this.runId)break;this.reports=[...c,m],o!==n[n.length-1]&&await new Promise(y=>window.setTimeout(y,600))}}finally{t===this.runId&&(this.running=!1,this.abort=null)}}text(){return At(this.reports)}async copy(){const e=this.text();if(e){try{await navigator.clipboard.writeText(e),this.copied="ok"}catch{this.copied=this.legacyCopy(e)?"ok":"manual"}window.setTimeout(()=>this.copied="",4e3)}}legacyCopy(e){const t=document.createElement("textarea");t.value=e,t.setAttribute("readonly",""),t.style.cssText="position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0",document.body.append(t),t.select();let a=!1;try{a=document.execCommand("copy")}catch{a=!1}return t.remove(),a}render(){if(!U("system.configure"))return u;const e=this.cameras,t=e!==null&&e.length===0,a=this.text();return i`<sw-card heading=${w("בדיקת חיבור וידאו")} subheading=${w("מראה מה ה־WebRTC של הדפדפן הזה עושה מול שרת הווידאו: מועמדי ICE, מעברי מצב, הזוג שנבחר וסטטיסטיקת RTP, ושורת מסקנה. בלי נגן; הבדיקה סוגרת את החיבור בסיומה. מומלץ להריץ אותה מהטלפון שבו הווידאו לא עובד.")} data-card="remote.video-conn-test" data-conn-test>
      <div class="row"><span class="lbl">${w("מצלמה")}<span class="muted">${t?w("אין מצלמות עם הרשאת צפייה"):w("כל צפייה בבדיקה נספרת במכסת הזרמים החיים של הכניסה")}</span></span>
        <sw-field class="ctl"><select data-conn-camera ?disabled=${this.running||!e?.length} @change=${s=>this.cameraId=s.target.value}>
          ${(e??[]).map(s=>i`<option value=${s.id} ?selected=${s.id===this.cameraId}>${s.alias||s.name}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${w("זרם")}<span class="muted">${w('"שניהם": קודם המשני ואז הראשי, בזה אחר זה')}</span></span>
        <sw-field class="ctl"><select data-conn-profile ?disabled=${this.running} @change=${s=>this.choice=s.target.value}>
          <option value="sub" ?selected=${this.choice==="sub"}>${w("משני (sub)")}</option>
          <option value="main" ?selected=${this.choice==="main"}>${w("ראשי (main)")}</option>
          <option value="both" ?selected=${this.choice==="both"}>${w("שניהם")}</option>
        </select></sw-field></div>
      <div class="acts">
        ${this.running?i`<sw-button size="sm" variant="ghost" icon="close" data-conn-stop @click=${()=>this.cancel()}>${w("עצור")}</sw-button><span class="muted" data-conn-running>${w("בודק…")}</span>`:i`<sw-button size="sm" variant="primary" icon="activity" data-conn-run ?disabled=${!this.cameraId} @click=${()=>void this.start()}>${w("בדוק")}</sw-button>`}
        <sw-button size="sm" icon="list" data-conn-copy ?disabled=${!a} @click=${()=>void this.copy()}>${w("העתק דוח")}</sw-button>
        ${this.copied==="ok"?i`<span class="ok" data-conn-copied>${w("הועתק")}</span>`:u}
        ${this.copied==="manual"?i`<span class="err" data-conn-copy-manual>${w("ההעתקה נחסמה בדפדפן: סמן את הטקסט למטה והעתק ידנית")}</span>`:u}
        ${this.error?i`<span class="err">${this.error}</span>`:u}
      </div>
      ${this.reports.length?i`<div class="verdicts" data-conn-verdicts>${this.reports.map(s=>{const n=s.firstFrameAt!=null;return i`<div class=${n?"good":s.verdict?"bad":""} data-conn-verdict=${s.profile}>${s.profile==="main"?w("ראשי"):w("משני")}: ${s.verdict||w("בודק…")}</div>`})}</div>
          <pre class="report" data-conn-report tabindex="0">${a}</pre>`:u}
    </sw-card>`}};S.styles=[G`
    :host {
      display: block;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 9px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .row .lbl {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .row .ctl {
      inline-size: 220px;
      flex-shrink: 0;
    }
    .muted {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .acts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      align-items: center;
      padding-block-start: 10px;
    }
    .ok {
      color: var(--sw-success-text);
      font-size: var(--sw-fs-xs);
    }
    .err {
      color: var(--sw-danger);
      font-size: var(--sw-fs-xs);
    }
    .verdicts {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding-block-start: 10px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    .verdicts .good {
      color: var(--sw-success-text);
    }
    .verdicts .bad {
      color: var(--sw-danger);
    }
    pre.report {
      margin: 10px 0 0;
      padding: 10px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2, var(--sw-surface));
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      font-size: var(--sw-fs-xs);
      line-height: 1.45;
      direction: ltr;
      text-align: start;
      white-space: pre-wrap;
      word-break: break-word;
      max-block-size: 420px;
      overflow: auto;
      user-select: text;
      -webkit-user-select: text;
    }
    @media (max-width: 600px) {
      .row {
        flex-direction: column;
        align-items: stretch;
      }
      .row .ctl {
        inline-size: auto;
      }
    }
  `,Ue];P([v()],S.prototype,"cameras",2);P([v()],S.prototype,"cameraId",2);P([v()],S.prototype,"choice",2);P([v()],S.prototype,"running",2);P([v()],S.prototype,"reports",2);P([v()],S.prototype,"error",2);P([v()],S.prototype,"copied",2);S=P([X("system-video-conn-test")],S);function zt(e){const t=qe(e);return t?i`<div class="row" role="status" data-android-download-superseded><span class="lbl">${t.unlabelled?r("לכתובת השמורה אין תווית גרסה; מוצעת גרסה {v}",{v:t.version}):r("הכתובת השמורה מציעה גרסה ישנה; מוצעת גרסה {v}",{v:t.version})}</span></div>`:u}function Lt(){return i`<sw-card heading=${N("stepUp.settingsHeading")} subheading=${N("stepUp.settingsSub")} data-card="remote.step-up" data-step-up-settings data-step-up-pointer>
      <div class="row" data-step-up-row="moved"><span class="lbl">${ae("ההגדרות נמצאות במשתמשים והרשאות ‹ אימות דו־שלבי")}</span>
        <sw-button size="sm" data-step-up-open-factor @click=${()=>je("/system/access",{tab:"factor"})}>${ae("פתיחה")}</sw-button></div>
    </sw-card>`}function Mt(e){const t=F(),a=!t||!e.canEdit,n=["remote.policy","remote.admins_default","remote.session","remote.idle_lock_minutes","remote.default_profile","remote.mse_fallback","remote.require_mfa_admin","security.second_factor_policy","remote.max_live_streams","remote.wall_profile","app.android_offer","app.android_url","app.android_version","app.android_sha256"].some(d=>d in e.draft),o=(d,g)=>String(e.value(d)??g),c=(d,g,A)=>i`<sw-field class="ctl"><select data-set-remote=${d} ?disabled=${a} @change=${O=>e.set(d,O.target.value)}>
      ${A.map(([O,W])=>i`<option value=${O} ?selected=${o(d,g)===O}>${W}</option>`)}
    </select></sw-field>`,m=o("remote.session","rolling_90d")==="rolling_90d_idle_lock",y=Ve(e.value("app.android_offer"));return i`<div class="sections" data-remote-settings>
    ${He()?i`<sw-card heading=${r("אפליקציית Android")} subheading=${r("האפליקציה שומרת רשימת שרתים; אפשר לעבור ביניהם בכל רגע.")} data-remote-android-app>
          <div class="row" data-remote-android-switch><span class="lbl">${r("שרתים באפליקציה")}<span class="muted">${r("רשימת השרתים של האפליקציה: מעבר לשרת אחר, הוספה ועריכה")}</span></span><sw-button size="sm" icon="list" data-arx-switch-server @click=${()=>Ne()}>${r("החלף שרת")}</sw-button></div>
        </sw-card>`:u}
    <sw-card heading=${r("גישה מרחוק · SmplWise Arx")} subheading=${r("כניסה דרך https://<שם ה־Home Assistant>/arx עם מסך הכניסה של המערכת (שם משתמש וסיסמה של Home Assistant). הערוץ עצמו מופעל באפשרות ה־add-on remote_access.")}>
      <div class="row"><span class="lbl">${r("מי רשאי להיכנס מרחוק")}<span class="muted">${r("דגל אישי: רק משתמשים שהופעלה להם גישה מרחוק במסך משתמשים והרשאות · כל בעל תפקיד: כל משתמש Home Assistant עם תפקיד כלשהו במערכת")}</span></span>
        ${c("remote.policy","flag",[["flag",r("דגל אישי לכל משתמש")],["any_role",r("כל משתמש עם תפקיד")]])}</div>
      <div class="row" data-remote-admins-default-row><span class="lbl">${r("מנהלים – גישה מרחוק כברירת מחדל")}<span class="muted">${r('מנהל מערכת נכנס מרחוק בלי דגל אישי · חל על "דגל אישי לכל משתמש"')}</span></span>
        ${c("remote.admins_default","true",[["true",r("מופעלת")],["false",r("כבויה")]])}</div>
      <div class="row"><span class="lbl">${r("שמירת הכניסה בדפדפן")}<span class="muted">${r("90 יום מתחדשים: כמו האפליקציה של Home Assistant · עד סגירת הדפדפן: הכניסה נמחקת בסגירה · 90 יום עם נעילה: כניסה חוזרת אחרי זמן ללא פעילות")}</span></span>
        ${c("remote.session","rolling_90d",[["rolling_90d",r("90 יום מתחדשים")],["browser_session",r("עד סגירת הדפדפן")],["rolling_90d_idle_lock",r("90 יום עם נעילה בחוסר פעילות")]])}</div>
      <div class="muted" data-remote-shared-login style="margin-block-start:6px">${r("שימו לב: הכניסה ל־Arx מחברת את אותו דפדפן גם ל־Home Assistant בכתובת")} <span class="ltr">/</span> ${r('של אותו שם מתחם (כדי ש־WisKey ייפתח מחובר). ב"עד סגירת הדפדפן" החיבור ל־Home Assistant קיים רק כל עוד דף Arx פתוח; בנעילה בחוסר פעילות הוא מבוטל כשהנעילה מופעלת ב־Arx, אבל עד שפותחים את Arx שוב, Home Assistant בכתובת')} <span class="ltr">/</span> ${r("עדיין פתוח באותו דפדפן. יציאה מ־Arx מנתקת משניהם.")}</div>
      ${m?i`<div class="row"><span class="lbl">${r("נעילה אחרי (דקות ללא פעילות)")}<span class="muted">${r("5 עד 10080 דקות · ברירת מחדל 720 (12 שעות)")}</span></span>
            <sw-field class="ctl"><input type="number" min="5" max="10080" step="5" data-set-remote="remote.idle_lock_minutes" .value=${o("remote.idle_lock_minutes","720")} ?disabled=${a} @change=${d=>e.set("remote.idle_lock_minutes",Number(d.target.value))} /></sw-field></div>`:u}
      <div class="row"><span class="lbl">${r("אימות דו־שלבי למנהלים")}<span class="muted">${r("כשמופעל: משתמש עם הרשאות ניהול נכנס מרחוק רק אם הפעיל MFA בפרופיל ה־Home Assistant שלו")}</span></span>
        ${c("remote.require_mfa_admin","false",[["false",r("רשות")],["true",r("חובה למנהלים")]])}</div>
      <div class="row" data-second-factor-policy-row><span class="lbl">${N("secondFactor.policyLabel")}</span>
        ${c("security.second_factor_policy","optional",[["optional",N("secondFactor.policyOptional")],["admins",N("secondFactor.policyAdmins")]])}</div>
    </sw-card>
    ${Lt()}
    <sw-card heading=${r("הורדת אפליקציית Android")} subheading=${r("מוצגת במסך הכניסה רק למי שנכנס ממכשיר Android. ריק = האפליקציה החתומה מ־GitHub; כתובת עם גרסה ישנה יותר או בלי תווית גרסה לא תוצג.")} data-card="remote.android-download" data-android-download-settings>
      <div class="row" data-android-offer-row><span class="lbl">${r("הצג הורדת אפליקציה בדף הכניסה")}<span class="muted">${r("כבוי: דף הכניסה לא מציע את האפליקציה")}</span></span>
        <sw-toggle data-set-remote="app.android_offer" ?disabled=${a} .checked=${y} label=${r("הצג הורדת אפליקציה בדף הכניסה")} labelHidden @change=${d=>e.set("app.android_offer",Fe(d)?"true":"false")}></sw-toggle></div>
      <div class="row"><span class="lbl">${r("כתובת הורדה")}<span class="muted">${r("https בלבד")}</span></span>
        <sw-field class="ctl"><input type="url" inputmode="url" maxlength="2000" placeholder="https://" data-ltr data-set-remote="app.android_url" .value=${o("app.android_url","")} ?disabled=${a} @change=${d=>e.set("app.android_url",d.target.value.trim())} /></sw-field></div>
      <div class="row"><span class="lbl">${r("תווית גרסה")}<span class="muted">${r("לא חובה")}</span></span>
        <sw-field class="ctl"><input type="text" maxlength="32" data-ltr data-set-remote="app.android_version" .value=${o("app.android_version","")} ?disabled=${a} @change=${d=>e.set("app.android_version",d.target.value.trim())} /></sw-field></div>
      <div class="row"><span class="lbl">SHA-256<span class="muted">${r("לא חובה · מוצג לאימות הקובץ")}</span></span>
        <sw-field class="ctl"><input type="text" maxlength="64" spellcheck="false" data-ltr data-set-remote="app.android_sha256" .value=${o("app.android_sha256","")} ?disabled=${a} @change=${d=>e.set("app.android_sha256",d.target.value.trim())} /></sw-field></div>
      ${y?zt(e.androidDownload):u}
    </sw-card>
    ${t?i`<sw-card heading=${r("כניסות פעילות מרחוק")} subheading=${e.canEdit?r("כל הכניסות הפעילות של כל המשתמשים: דפדפן או אפליקציה, מאיפה (מדינה או כתובת מוסתרת), מתי. ניתוק סוגר מיד את חיבורי הווידאו והעדכונים שלה, והכניסה הזו לא תוכל לחזור בלי כניסה מחדש."):r("הכניסות הפעילות שלך מרחוק.")} data-card="remote.sessions" data-remote-sessions-card>
          <sw-remote-sessions scope=${e.canEdit?"all":"own"} @remote-signed-out=${d=>void We(d.detail)}></sw-remote-sessions>
        </sw-card>`:u}
    ${t&&U("system.configure")?i`<system-app-signin></system-app-signin>`:u}
    ${t&&e.canEdit?i`<sw-card heading=${r("מדיניות אבטחת תוכן (CSP)")} subheading=${r("מדיניות מחמירה יותר לגישה מרחוק: בלי תגיות עיצוב מוטמעות בדף. היא רצה קודם במצב דיווח בלבד; אחרי שעוברים על הדיווחים כאן אפשר לאכוף אותה.")} data-card="remote.csp" data-csp-card>
          <sw-csp-reports .canEdit=${e.canEdit}></sw-csp-reports>
        </sw-card>`:u}
    <sw-card heading=${r("וידאו מרחוק")} subheading=${r("WebRTC עובר ישירות בין הדפדפן ל־go2rtc; MSE מעביר את הווידאו עצמו דרך המנהרה ולכן הוא רק מוצא אחרון.")}>
      <div class="row"><span class="lbl">${r("זרם ברירת מחדל")}<span class="muted">${r("הזרם שצופה מרוחק מקבל ראשון, ב־WebRTC")}</span></span>
        ${c("remote.default_profile","main",[["main",r("ראשי (main)")],["sub",r("משני (sub)")]])}</div>
      <div class="row" data-remote-wall-profile-row><span class="lbl">${r("איכות בקיר המצלמות מבחוץ")}<span class="muted">${r('הזרם שכל אריח בקיר "כל המצלמות" מנגן מרחוק; אפשר לשנות גם במכשיר עצמו, בקיר.')}<br /><span data-remote-wall-hint>${r("זרם ראשי בקיר דורש חיבור מהיר; במכשיר נייד מוצגות רק המצלמות שעל המסך")}</span></span></span>
        ${c("remote.wall_profile","sub",[["sub",r("רגילה (זרם משני)")],["main",r("גבוהה (זרם ראשי)")]])}</div>
      <div class="row"><span class="lbl">${r("MSE כמוצא אחרון")}<span class="muted">${r("כש־WebRTC לא מתחבר או לא מפענח (לא כשהתעבורה היא WebRTC בלבד). כבוי: אין וידאו דרך המנהרה בכלל")}</span></span>
        ${c("remote.mse_fallback","true",[["true",r("מותר (מוצג לצופה)")],["false",r("אסור")]])}</div>
      <div class="row"><span class="lbl">${r("זרמים חיים לכל כניסה")}<span class="muted">${r("כמה צפיות חיות במקביל מותרות לכל דפדפן או אפליקציה שנכנסו מרחוק (1 עד 128, ברירת מחדל 16); הצפייה הבאה נדחית עם הסבר. המכסה הכללית של המערכת חלה בנוסף")}<br /><span data-remote-cap-hint>${r("מומלץ: 16 לפחות - כמה אריחים בעמוד של הקיר מנגנים וידאו חי")}</span>${e.health?.remote?.live_streams!=null?i` · <span data-remote-live-now>${r("פעילים עכשיו: {live_streams}",{live_streams:e.health.remote.live_streams})}</span>`:u}</span></span>
        <sw-field class="ctl"><input type="number" min="1" max="128" data-ltr data-set-remote="remote.max_live_streams" .value=${o("remote.max_live_streams","16")} ?disabled=${a} @change=${d=>e.set("remote.max_live_streams",Number(d.target.value))} /></sw-field></div>
      ${e.liveCapWarning("remote.max_live_streams")?i`<div class="err" data-remote-live-warning style="margin-block-start:-4px">${e.liveCapWarning("remote.max_live_streams")}</div>`:u}
      ${Ht(e)}
      <div class="muted" data-remote-codec-hint style="margin-block-start:8px">${r("ב־WebRTC מתנגן H.264 ללא B-frames בכל דפדפן, ו־H.265 במכשיר שמפענח אותו (מומלץ Chrome, או Safari במכשירי Apple); במכשיר אחר מוצג זרם חלופי. אם הזרם הראשי של ה־NVR הוא H.264 עם B-frames, הגדירו בו H.264 ללא B-frames או בחרו כאן בזרם המשני.")}</div>
    </sw-card>
    ${t&&U("system.configure")?i`<system-video-conn-test></system-video-conn-test>`:u}
    ${e.canEdit?e.renderSaveRow({tab:"remote",hook:"data-save-remote",disabled:!n||e.busy,onSave:()=>e.save()}):i`<div class="muted">${t?r("שינוי ההגדרות דורש הרשאת מנהל מערכת."):r("נתוני הדגמה: ההגדרות נשמרות רק מול השרת.")}</div>`}
  </div>`}function Ht(e){const t=e.health?.video_codecs,s=i`<a href="#/system/diagnostics?tab=health" data-remote-codec-link @click=${o=>{o.preventDefault(),e.openTab("health")}}>${r("לפירוט בבריאות המערכת")}</a>`;let n;return F()?t?t.checked?n=r("זרם ראשי: {ok} מתוך {checked} מצלמות מתנגנים ב־WebRTC{v}{v2} · זרם משני: {ok2} מתוך {checked}",{ok:t.main.ok,checked:t.checked,v:t.main.no?r(" · {no} לא יתנגנו",{no:t.main.no}):"",v2:t.main.unknown?r(" · {unknown} לא ידוע",{unknown:t.main.unknown}):"",ok2:t.sub.ok}):n=r("קידוד הזרמים טרם נקרא מה־NVR (נקרא בגילוי המצלמות הבא)."):n=r("קידוד הזרמים לא נקרא."):n=r("נתוני הדגמה: קידוד הזרמים נקרא מה־NVR רק מול השרת."),i`<div class="row" data-remote-codec-summary><span class="lbl">${r("קידוד הזרמים ב־NVR")}<span class="muted">${n}</span></span>${F()?s:u}</div>`}Ge.tabViews.remote=Mt;
