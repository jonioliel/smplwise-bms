import{cA as d,j as W,z as be,k as g,a as B,bg as pe,q as L,n7 as ye,bn as ve,b as l,A as y,fG as $e,m as U,bo as xe,bk as ke,bm as Ee,bj as Ce,bl as Se,ae as Z,c as _e,jx as Q,c6 as b,rb as Ae,aX as Te,eJ as Pe,rc as Oe,aL as Re,s as Ie}from"./index-BD0daTe0.js";import{s as Le}from"./settings-CugJAcdC.js";import{b as ze}from"./bubble-chrome-B6R-URaj.js";import{t as m}from"./system-b-DNPPLFTX.js";import"./sw-logo-art-PLtEZJxU.js";var Me=Object.defineProperty,je=Object.getOwnPropertyDescriptor,R=(e,t,n,s)=>{for(var r=s>1?void 0:s?je(t,n):t,a=e.length-1,i;a>=0;a--)(i=e[a])&&(r=(s?i(t,n,r):i(r))||r);return s&&r&&Me(t,n,r),r};const Fe={inline:d("קוד או עיצוב מוטמע (inline)"),eval:"eval",self:d("מהאתר עצמו"),data:"data:",blob:"blob:",none:"—",other:d("אחר")};let _=class extends B{constructor(){super(...arguments),this.canEdit=!1,this.data=null,this.error="",this.busy=!1,this.armed=!1,this.message=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await pe("csp-reports"),this.error=""}catch(e){this.error=L(e)}}async setEnforce(e){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0;try{await ye({"remote.csp_enforce":e?"true":"false"}),this.message=e?d("המדיניות המחמירה נאכפת מעכשיו."):d("המדיניות המחמירה חזרה לדיווח בלבד."),await this.load()}catch(t){this.error=L(t)}finally{this.busy=!1}}async clear(){this.busy=!0;try{await ve("csp-reports",{method:"DELETE"}),this.message=d("הספירה אופסה."),await this.load()}catch(e){this.error=L(e)}finally{this.busy=!1}}render(){const e=this.data;if(!e)return this.error?l`<div class="err" role="alert">${this.error}</div>`:l`<div class="muted">${d("טוען דיווחים…")}</div>`;const t=e.mode==="enforce",n=e.rows.filter(r=>(r.directive==="style-src-elem"||r.directive==="style-src")&&r.blocked==="inline").reduce((r,a)=>r+a.count,0),s=!t&&n>0;return l`
      <div class="mode" data-csp-mode=${e.mode}>
        <sw-badge kind=${t?"live":"partial"} label=${t?d("נאכפת"):d("דיווח בלבד")}></sw-badge>
        <span>${t?d("המדיניות המחמירה (בלי עיצוב מוטמע בתגיות style) נאכפת בגישה מרחוק."):d("המדיניות המחמירה נבדקת בדפדפנים ומדווחת, אבל עדיין לא נאכפת. אחרי שעוברים על הדיווחים אפשר לאכוף.")}</span>
      </div>
      ${e.rows.length?l`<table data-csp-table>
            <thead><tr><th>${d("הנחיה")}</th><th>${d("מה נחסם")}</th><th>${d("סוג")}</th><th>${d("כמות")}</th><th>${d("לאחרונה")}</th></tr></thead>
            <tbody>${e.rows.map(r=>l`<tr>
              <td class="ltr">${r.directive}</td>
              <td class="ltr">${Fe[r.blocked]??r.blocked}</td>
              <td>${r.disposition==="enforce"?d("נחסם"):d("דיווח")}</td>
              <td>${r.count}</td>
              <td>${$e(new Date(r.last_at))}</td>
            </tr>`)}</tbody>
          </table>`:l`<div class="muted" data-csp-empty>${d("אין דיווחים. דפדפנים שולחים דיווח רק כשמשהו בדף חורג מהמדיניות.")}</div>`}
      <div class="muted">${d("נשמרות ספירות בלבד (הנחיה, מקור חסום, סוג) - בלי כתובות דפים, תוכן או משתמשים. דיווחים ממקורות לא מוכרים הם לרוב תוספי דפדפן.")}</div>
      ${this.canEdit&&s?l`<div class="warn" role="note" data-csp-enforce-blocked>${d("אי אפשר לאכוף עדיין: דפדפנים דיווחו על {n} מקרים של עיצוב מוטמע בתגית style, והאכיפה הייתה משאירה את המסכים האלה בלי עיצוב. אחרי תיקון בגרסה הבאה - לאפס את הספירה ולבדוק שוב.",{n})}</div>`:y}
      ${this.canEdit?l`<div class="foot">
            <sw-button size="sm" variant=${this.armed?t?"secondary":"danger":t?"secondary":"primary"} icon="shield" data-csp-enforce ?disabled=${this.busy||s} @click=${()=>void this.setEnforce(!t)}>
              ${this.armed?d("לאשר?"):t?d("חזרה לדיווח בלבד"):d("אכוף את המדיניות המחמירה")}
            </sw-button>
            ${this.armed?l`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${d("ביטול")}</sw-button>`:y}
            <sw-button size="sm" variant="ghost" icon="refresh" ?disabled=${this.busy} @click=${()=>void this.load()}>${d("רענון")}</sw-button>
            <sw-button size="sm" variant="ghost" icon="trash" data-csp-clear ?disabled=${this.busy||!e.rows.length} @click=${()=>void this.clear()}>${d("איפוס הספירה")}</sw-button>
          </div>`:y}
      ${this.message?l`<div class="ok" role="status">${this.message}</div>`:y}
      ${this.error?l`<div class="err" role="alert">${this.error}</div>`:y}
    `}};_.styles=W`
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
  `;R([be({type:Boolean})],_.prototype,"canEdit",2);R([g()],_.prototype,"data",2);R([g()],_.prototype,"error",2);R([g()],_.prototype,"busy",2);R([g()],_.prototype,"armed",2);R([g()],_.prototype,"message",2);_=R([U("sw-csp-reports")],_);const fe="security.app_refresh",ue="security.app_session_exchange",Ne="security.app_refresh_access_minutes",he=15,N={refresh:!1,exchange:!1,accessMinutes:10};function ee(e){const t=e??{},n=t[Ne];return{refresh:t[fe]==="on",exchange:t[ue]==="on",accessMinutes:typeof n=="number"&&Number.isInteger(n)?n:N.accessMinutes}}function De(e,t,n){return t==="refresh"?{...e,refresh:n,exchange:n?e.exchange:!1}:{...e,exchange:n}}function te(e,t,n){return n&&!e[t]}function se(e,t,n){return n&&(t.refresh&&!e.refresh||t.exchange&&!e.exchange)?"remote_on":t.exchange&&!e.exchange&&!t.refresh?"exchange_needs_refresh":t.exchange&&t.accessMinutes>he?"access_too_long":null}function ne(e,t){const n={};return e.refresh!==t.refresh&&(n[fe]=t.refresh?"on":"off"),e.exchange!==t.exchange&&(n[ue]=t.exchange?"on":"off"),n}function re(e,t){const n=[];return e.refresh&&!t.refresh&&n.push("refresh"),e.exchange&&!t.exchange&&n.push("exchange"),n}const We=()=>pe("auth/app/settings"),Be=e=>xe("auth/app/settings",e),G={title:"כניסה מהאפליקציה לנייד",sub:"למנהל מערכת. ההפעלה רק מתוך הרשת המקומית; הכיבוי אפשרי מכל מקום ומנתק מיד.",refresh:"כניסה שמורה באפליקציה",refreshHint:"האפליקציה נשארת מחוברת בלי סיסמה בכל פתיחה. כיבוי מסיים מיד את הכניסה השמורה בכל הטלפונים.",exchange:"חיבור מסך האפליקציה",exchangeHint:"מסך האפליקציה נפתח מחובר בעזרת קוד חד־פעמי, בלי בקשת סיסמה. דורש כניסה שמורה פעילה.",off:"כבוי",on:"פעיל",localOnly:"את ההפעלה עושים רק מתוך הרשת המקומית",needsRefresh:"קודם מפעילים את הכניסה השמורה באפליקציה",accessTooLong:"כשחיבור מסך האפליקציה פעיל, תוקף אסימון הגישה עד {max} דקות (כעת {n}). יש לקצר אותו קודם.",save:"שמור",saved:"ההגדרות נשמרו",savedEnded:"ההגדרות נשמרו · {n} כניסות שמורות הסתיימו",confirmTitle:"לשמור ולנתק?",confirmRefresh:"הכניסה השמורה בכל הטלפונים תסתיים עכשיו. כל משתמש יתבקש להיכנס שוב באפליקציה.",confirmExchange:"מסכי האפליקציה שנפתחו בחיבור הזה ינותקו עכשיו.",confirmGo:"שמור ונתק",cancel:"ביטול",loadError:"הגדרות הכניסה מהאפליקציה לא נטענו",demo:"נתוני הדגמה: ההגדרות נשמרות רק מול השרת."},me=ke("en","i18n/app-signin","en"),Ue={he:G,en:me};function Ge(){return Se(["en"])}function h(e,t,n=Ge()){const s=Ue[n][e]??G[e]??e;return Ce(s,t)}Ee("i18n/app-signin",{he:G,en:me});var He=Object.defineProperty,Ve=Object.getOwnPropertyDescriptor,A=(e,t,n,s)=>{for(var r=s>1?void 0:s?Ve(t,n):t,a=e.length-1,i;a>=0;a--)(i=e[a])&&(r=(s?i(t,n,r):i(r))||r);return s&&r&&He(t,n,r),r};let C=class extends B{constructor(){super(...arguments),this.saved=N,this.draft=N,this.phase=Z()?"loading":"demo",this.busy=!1,this.asking=!1,this.message="",this.error=""}connectedCallback(){super.connectedCallback(),Z()&&this.load()}async load(){try{const e=await We();this.adopt(ee(e.settings))}catch(e){e instanceof _e&&(e.status===403||e.status===404)?this.phase="hidden":(this.phase="error",this.error=`${h("loadError")}: ${L(e)}`)}}adopt(e){this.saved=e,this.draft={...e},this.phase="ready"}set(e,t){this.draft=De(this.draft,e,t),this.message="",this.error=""}ask(){re(this.saved,this.draft).length?this.asking=!0:this.save()}async save(){this.asking=!1;const e=ne(this.saved,this.draft);if(!(!Object.keys(e).length||se(this.saved,this.draft,Q()))){this.busy=!0,this.error="";try{const t=await Be(e);this.adopt(ee(t.settings)),this.message=t.families_ended?h("savedEnded",{n:t.families_ended}):h("saved")}catch(t){this.error=L(t)}finally{this.busy=!1}}}problemText(e){const t=se(this.saved,this.draft,e);return t==="remote_on"?h("localOnly"):t==="exchange_needs_refresh"?h("needsRefresh"):t==="access_too_long"?h("accessTooLong",{max:he,n:this.draft.accessMinutes}):""}row(e,t,n){const s=this.draft[e],r=n||te(this.saved,e,t)||e==="exchange"&&!this.draft.refresh,a=h(e),i=te(this.saved,e,t)?h("localOnly"):e==="exchange"&&!this.draft.refresh?h("needsRefresh"):"";return l`<div class="row" data-app-signin-row=${e}><span class="lbl">${a}<span class="muted">${h(e==="refresh"?"refreshHint":"exchangeHint")}</span>
        ${i?l`<span class="muted note" data-app-signin-note=${e}>${i}</span>`:y}</span>
      <sw-segmented label=${a} data-app-signin=${e} value=${s?"on":"off"} @change=${f=>this.set(e,f.detail.value==="on")}
        .options=${[{value:"off",label:h("off"),disabled:n,attrs:{"data-v":"off"}},{value:"on",label:h("on"),disabled:r,attrs:{"data-v":"on"}}]}></sw-segmented></div>`}render(){if(this.phase==="hidden"||this.phase==="loading")return y;const e=Q(),t=this.phase!=="ready"||this.busy,n=Object.keys(ne(this.saved,this.draft)).length>0,s=n?this.problemText(e):"",r=re(this.saved,this.draft);return l`<sw-card heading=${h("title")} subheading=${h("sub")} data-card="remote.app-signin" data-app-signin-card>
      <div class="set-col">${this.row("refresh",e,t)}${this.row("exchange",e,t)}</div>
      ${this.phase==="ready"?l`<div class="foot sticky" data-app-signin-foot>
            <sw-button variant="primary" size="sm" icon="check" data-app-signin-save ?disabled=${!n||!!s||this.busy} @click=${()=>this.ask()}>${h("save")}</sw-button>
            ${s?l`<span class="err" role="alert" data-app-signin-problem>${s}</span>`:y}
            ${this.message?l`<span class="ok" role="status" data-app-signin-message>${this.message}</span>`:y}
            ${this.error?l`<span class="err" role="alert" data-app-signin-error>${this.error}</span>`:y}
          </div>`:l`<div class="muted" data-app-signin-readonly>${this.phase==="error"?this.error:h("demo")}</div>`}
      <sw-dialog ?open=${this.asking} heading=${h("confirmTitle")} @close=${()=>this.asking=!1} data-app-signin-confirm>
        ${r.includes("refresh")?l`<p data-app-signin-ends="refresh">${h("confirmRefresh")}</p>`:y}
        ${r.includes("exchange")?l`<p data-app-signin-ends="exchange">${h("confirmExchange")}</p>`:y}
        <sw-button slot="footer" @click=${()=>this.asking=!1}>${h("cancel")}</sw-button>
        <sw-button slot="footer" variant="primary" data-app-signin-confirm-go @click=${()=>void this.save()}>${h("confirmGo")}</sw-button>
      </sw-dialog>
    </sw-card>`}};C.styles=[Le,W`
    :host { display: block; }
    .foot { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-block-start: 12px; }
    .ok { color: var(--sw-success-text, var(--sw-text-2)); font-size: var(--sw-fs-sm); }
    .err { color: var(--sw-danger-text, var(--sw-danger)); font-size: var(--sw-fs-sm); }
    .note { color: var(--sw-text-2); font-size: var(--sw-fs-sm); }
  `];A([g()],C.prototype,"saved",2);A([g()],C.prototype,"draft",2);A([g()],C.prototype,"phase",2);A([g()],C.prototype,"busy",2);A([g()],C.prototype,"asking",2);A([g()],C.prototype,"message",2);A([g()],C.prototype,"error",2);C=A([U("system-app-signin")],C);const qe=2e4,Xe=3e3,Ke=500,ae=1e3;function Je(e){const t=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(e);if(!t)return null;const n=t.slice(1).map(Number);return n.every(s=>s>=0&&s<=255)?n:null}function H(e){let t=(e??"").trim().toLowerCase();if(!t)return"unknown";if(t.endsWith(".local"))return"mdns";if(t=t.replace(/^\[|\]$/g,"").replace(/%.*$/,""),t.includes(":")){const a=/^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(t);return a?H(a[1]):"ipv6"}const n=Je(t);if(!n)return"unknown";const[s,r]=n;return s===10||s===127||s===172&&r>=16&&r<=31||s===192&&r===168||s===169&&r===254?"private":s===100&&r>=64&&r<=127?"cgnat":s===0||s>=224?"unknown":"public"}function oe(e){const t=e.trim().replace(/^a=/,"").replace(/^candidate:/,"").split(/\s+/);if(t.length<8||t[6]!=="typ")return null;const n=t[2].toLowerCase(),s=t[7].toLowerCase();return{type:s==="host"||s==="srflx"||s==="prflx"||s==="relay"?s:"unknown",protocol:n==="udp"||n==="tcp"?n:"unknown",cls:H(t[4]),component:Number(t[1])||1}}function Ye(e){return e.split(/\r?\n/).map(t=>t.trim()).filter(t=>t.startsWith("a=candidate:"))}function Ze(e){const t=i=>i.exec(e)?.[1]?.split(".")[0]??"";let n="Unknown",s="";/Edg(A|iOS)?\//.test(e)?(n="Edge",s=t(/Edg(?:A|iOS)?\/([\d.]+)/)):/SamsungBrowser\//.test(e)?(n="Samsung Internet",s=t(/SamsungBrowser\/([\d.]+)/)):/OPR\//.test(e)?(n="Opera",s=t(/OPR\/([\d.]+)/)):/Firefox\/|FxiOS\//.test(e)?(n="Firefox",s=t(/(?:Firefox|FxiOS)\/([\d.]+)/)):/CriOS\//.test(e)?(n="Chrome (iOS)",s=t(/CriOS\/([\d.]+)/)):/Chrome\//.test(e)?(n="Chrome",s=t(/Chrome\/([\d.]+)/)):/Safari\//.test(e)&&/Version\//.test(e)&&(n="Safari",s=t(/Version\/([\d.]+)/));const r=/Android/.test(e)?"Android":/iPhone|iPad|iPod/.test(e)?"iOS":/Windows/.test(e)?"Windows":/Mac OS X|Macintosh/.test(e)?"macOS":/CrOS/.test(e)?"ChromeOS":/Linux/.test(e)?"Linux":"Unknown",a=/Mobi|Android|iPhone|iPad|iPod/.test(e);return{browser:s?`${n} ${s}`:n,os:r,mobile:a}}const Qe=/\b\d{1,3}(?:\.\d{1,3}){3}\b/g,et=/(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}/gi,tt=/\b[\w-]+(?:\.[\w-]+)*\.(?:local|lan|internal|test)\b/gi,st=/\b[A-Za-z0-9_-]{24,}\b/g;function k(e){return String(e??"").replace(Qe,"<addr>").replace(et,t=>/\d|[a-f]{2}/i.test(t)?"<addr>":t).replace(tt,"<host>").replace(st,"<token>").slice(0,160)}function nt(e){const t=[];return e?.forEach(n=>{n&&typeof n=="object"&&t.push(n)}),t}const $=e=>typeof e=="number"&&Number.isFinite(e)?e:null,v=e=>typeof e=="string"?e:"";function rt(e,t){const n=e.filter(i=>i.type==="inbound-rtp"),s=n.find(i=>(v(i.kind)||v(i.mediaType))==="video"),r=n.find(i=>(v(i.kind)||v(i.mediaType))==="audio"),a=s?e.find(i=>i.type==="codec"&&i.id===s.codecId):void 0;return{at:t,bytes:$(s?.bytesReceived)??0,packets:$(s?.packetsReceived),packetsLost:$(s?.packetsLost),frames:$(s?.framesDecoded),width:$(s?.frameWidth),height:$(s?.frameHeight),pli:$(s?.pliCount),nack:$(s?.nackCount),codec:v(a?.mimeType),audioBytes:r?$(r.bytesReceived)??0:null}}const at=e=>e==="host"||e==="srflx"||e==="prflx"||e==="relay"?e:"unknown",ot=e=>e==="udp"||e==="tcp"?e:"unknown";function ie(e){return{type:at(e?.candidateType),protocol:ot(v(e?.protocol).toLowerCase()),cls:H(v(e?.address)||v(e?.ip)),networkType:v(e?.networkType)}}function it(e){const t=e.find(f=>f.type==="transport"&&v(f.selectedCandidatePairId)),n=e.filter(f=>f.type==="candidate-pair"),s=(t?n.find(f=>f.id===t.selectedCandidatePairId):void 0)??n.find(f=>f.selected===!0)??n.find(f=>f.nominated===!0&&f.state==="succeeded");if(!s)return null;const r=e.find(f=>f.type==="local-candidate"&&f.id===s.localCandidateId),a=e.find(f=>f.type==="remote-candidate"&&f.id===s.remoteCandidateId),i=$(s.currentRoundTripTime);return{local:ie(r),remote:ie(a),relayProtocol:v(r?.relayProtocol),rttMs:i==null?null:Math.round(i*1e3)}}function ct(e){const t={states:{},requestsSent:0,responsesReceived:0};for(const n of e){if(n.type!=="candidate-pair")continue;const s=v(n.state)||"unknown";t.states[s]=(t.states[s]??0)+1,t.requestsSent+=$(n.requestsSent)??0,t.responsesReceived+=$(n.responsesReceived)??0}return t}function lt(e){const t=new Set;for(const n of e)n.type==="local-candidate"&&v(n.networkType)&&t.add(v(n.networkType));return[...t].sort()}function dt(e,t,n){return{profile:e,cameraLabel:t,env:n,endReason:"timeout",durationMs:0,ws:{openedAt:null,answerAt:null,closeCode:null,closeAt:null,relayError:""},refusal:null,setupError:"",gathering:{state:"new",completeAt:null},localCandidates:[],remoteCandidates:[],iceErrors:{},timeline:[],samples:[],last:null,firstFrameAt:null,selectedPair:null,checks:null,networkTypes:[],connectedAt:null,droppedAfterConnect:!1,verdict:""}}function ce(e,t){const n=e.find(s=>s.type===t.type&&s.protocol===t.protocol&&s.cls===t.cls);n?n.count+=1:e.push({type:t.type,protocol:t.protocol,cls:t.cls,count:1})}const I=(e,t)=>e.filter(n=>n.type===t).reduce((n,s)=>n+s.count,0),pt=e=>e.some(t=>t.cls==="ipv6"),ft=e=>e.connectedAt!=null||e.timeline.some(t=>t.kind==="conn"&&t.value==="connected"||t.kind==="ice"&&(t.value==="connected"||t.value==="completed")),ut=e=>b("הגעת למכסת הזרמים החיים בחיבור הזה{v} - הבדיקה לא רצה",{v:e>0?` (${e})`:""});function D(e){if(e.refusal?.kind==="cap")return ut(e.refusal.max);if(e.refusal?.kind==="denied")return b("אין הרשאת צפייה במצלמה הזו - הבדיקה לא רצה");if(e.refusal?.kind==="auth")return b("נדרשת הזדהות מחדש - הבדיקה לא רצה");if(e.setupError)return b("WebRTC לא זמין בדפדפן הזה ({setupError})",{setupError:e.setupError});const t=e.last,n=t?.frames??null,s=t?.bytes??0;return e.firstFrameAt!=null||n!=null&&n>0?b("מחובר ומנגן"):e.endReason==="aborted"?b("הבדיקה הופסקה"):e.ws.openedAt==null?b("לא ניתן לפתוח את חיבור השידור לשרת (WebSocket) - רשת, הרשאה או שרת הווידאו"):e.ws.relayError==="upstream_unavailable"?b("שרת הווידאו (go2rtc) אינו זמין"):e.ws.relayError==="access_lost"?b("ההרשאה לצפייה במצלמה הזו הוסרה"):e.ws.answerAt==null?e.ws.relayError?b("שרת הווידאו סירב להצעה ({relayError})",{relayError:e.ws.relayError}):b("שרת הווידאו לא החזיר תשובה להצעת ה־WebRTC (הזרם לא זמין)"):ft(e)?s>0&&n==null?b("מחובר והווידאו מגיע (הדפדפן לא מדווח על פענוח)"):s>0?b("מחובר אך אין פענוח - קודק או פרופיל שהדפדפן לא מפענח"):e.droppedAfterConnect?b("החיבור נותק אחרי שהתחבר, לפני שהגיע וידאו"):b("מחובר אך לא מגיע וידאו (RTP) - הזרם ריק או חסום בנתיב"):e.remoteCandidates.length===0?b("go2rtc לא שלח מועמדי ICE - בעיה בצד השרת"):I(e.localCandidates,"srflx")+I(e.localCandidates,"relay")===0?b("לא נאסף מועמד ציבורי בדפדפן - STUN חסום ברשת הזו, ייתכן שה־UDP כולו חסום"):b("ICE לא התחבר - כנראה UDP חסום ברשת הזו")}const le=e=>`${e.type} ${e.protocol} ${e.cls}${e.count>1?` x${e.count}`:""}`,F=e=>e==null?"-":`${e} ms`;function de(e){return`${e.type} ${e.protocol} ${e.cls}${e.networkType?` (${e.networkType})`:""}`}function ht(e){return["SmplWise video connection test",`browser: ${e.browser} / ${e.os}${e.mobile?" (mobile)":""}`,`channel: ${e.remote?"remote (Arx)":"local (Ingress)"}`,`navigator.connection: type=${e.connectionType||"-"} effective=${e.effectiveType||"-"}`]}function mt(e){const t=[];t.push(`=== ${e.cameraLabel} / ${e.profile} ===`),t.push(`verdict: ${e.verdict||D(e)}`),t.push(`ended: ${e.endReason} after ${e.durationMs} ms`),t.push(`signalling: ws open ${F(e.ws.openedAt)}, answer ${F(e.ws.answerAt)}${e.ws.closeCode!=null?`, ws closed code ${e.ws.closeCode} at ${F(e.ws.closeAt)}`:""}${e.ws.relayError?`, relay error ${k(e.ws.relayError)}`:""}`),e.refusal&&t.push(`refused: ${e.refusal.kind}${e.refusal.max>0?` (max ${e.refusal.max})`:""}`),e.setupError&&t.push(`setup error: ${k(e.setupError)}`);const n=e.localCandidates;t.push(`local ICE: gathering ${e.gathering.state}${e.gathering.completeAt!=null?` (complete at ${e.gathering.completeAt} ms)`:""}`),t.push(`local candidates: host ${I(n,"host")}, srflx ${I(n,"srflx")}, prflx ${I(n,"prflx")}, relay ${I(n,"relay")}; ipv6: ${pt(n)?"yes":"no"}`),n.length&&t.push(`  ${n.map(le).join("; ")}`),e.networkTypes.length&&t.push(`local networks: ${e.networkTypes.join(", ")}`);const s=Object.entries(e.iceErrors);s.length&&t.push(`ICE gathering errors: ${s.map(([r,a])=>`${k(r)} x${a}`).join("; ")}`),t.push(`remote candidates (from go2rtc): ${e.remoteCandidates.reduce((r,a)=>r+a.count,0)}`);for(const r of e.remoteCandidates)t.push(`  ${le(r)}`);if(e.selectedPair){const r=e.selectedPair;t.push(`selected pair: ${de(r.local)} <-> ${de(r.remote)}${r.relayProtocol?`; relay via ${r.relayProtocol}`:""}${r.rttMs!=null?`; rtt ${r.rttMs} ms`:""}`)}else t.push("selected pair: none");e.checks&&t.push(`connectivity checks: pairs ${Object.entries(e.checks.states).map(([r,a])=>`${r} ${a}`).join(", ")||"none"}; STUN requests sent ${e.checks.requestsSent}, answered ${e.checks.responsesReceived}`),t.push("timeline:");for(const r of e.timeline)t.push(`  ${String(r.at).padStart(6)} ms  ${r.kind}: ${k(r.value)}`);t.push("inbound video (about once a second):"),e.samples.length||t.push("  no statistics");for(const r of e.samples){const a=r.width&&r.height?`${r.width}x${r.height}`:"-";t.push(`  ${String(r.at).padStart(6)} ms  bytes ${r.bytes}  packets ${r.packets??"-"}  lost ${r.packetsLost??"-"}  frames ${r.frames??"n/a"}  size ${a}  pli ${r.pli??"-"}  nack ${r.nack??"-"}  codec ${k(r.codec)||"-"}${r.audioBytes!=null?`  audio bytes ${r.audioBytes}`:""}`)}return t.push(`first frame: ${e.firstFrameAt!=null?`${e.firstFrameAt} ms`:"none"}`),t}function gt(e){if(!e.length)return"";const t=ht(e[0].env);for(const n of e)t.push("",...mt(n));return t.join(`
`)}function wt(e){const t=performance.now(),n=()=>Math.round(performance.now()-t),s=dt(e.profile,e.cameraLabel,e.env),r=()=>e.onUpdate?.(s),a=(x,u)=>{s.timeline.push({at:n(),kind:x,value:u}),r()},i=new Set,f=x=>{const u=x.replace(/^a=/,"");if(i.has(u))return;i.add(u);const w=oe(x);w&&ce(s.remoteCandidates,w)};return new Promise(x=>{let u=null,w=null,P=!1,V=0,q=0,X=-ae,M=!1,j=0;const K=async()=>{if(!(!w||M)){M=!0;try{const o=nt(await w.getStats()),p=n(),c=rt(o,p);s.last=c,s.firstFrameAt==null&&c.frames!=null&&c.frames>0&&(s.firstFrameAt=p,a("track",`first frame decoded (${c.width??"?"}x${c.height??"?"})`),!j&&!P&&(j=window.setTimeout(()=>void E("frame"),Xe))),(p-X>=ae||s.firstFrameAt===p&&s.samples[s.samples.length-1]?.at!==p)&&(s.samples.push(c),X=p),s.selectedPair=it(o)??s.selectedPair,s.checks=ct(o),s.networkTypes=lt(o)}catch{}finally{M=!1}r()}},E=async o=>{if(!P){P=!0,s.endReason=o,window.clearInterval(V),window.clearTimeout(q),window.clearTimeout(j),e.signal?.removeEventListener("abort",J),M=!1,await Promise.race([K(),new Promise(p=>window.setTimeout(p,800))]),s.durationMs=n();try{w&&(w.onicegatheringstatechange=w.oniceconnectionstatechange=w.onconnectionstatechange=w.onsignalingstatechange=w.ontrack=w.onicecandidate=w.onicecandidateerror=null),w?.close()}catch{}if(w=null,u){u.onopen=u.onmessage=u.onclose=u.onerror=null;try{u.close()}catch{}u=null}s.verdict=D(s),r(),x(s)}},J=()=>void E("aborted");if(e.signal?.aborted){s.endReason="aborted",s.verdict=D(s),x(s);return}e.signal?.addEventListener("abort",J),q=window.setTimeout(()=>void E("timeout"),e.maxMs??qe);const z=(o,p=0)=>{s.refusal={kind:o,max:p>0?p:0},a("note",`refused: ${o}`),E("refused")},ge=async()=>{if(typeof RTCPeerConnection>"u"){s.setupError="RTCPeerConnection",E("error");return}try{const o=new RTCPeerConnection({iceServers:e.iceServers??Ae});w=o,s.gathering.state=o.iceGatheringState,o.onicegatheringstatechange=()=>{s.gathering.state=o.iceGatheringState,o.iceGatheringState==="complete"&&(s.gathering.completeAt=n()),a("gathering",o.iceGatheringState)},o.oniceconnectionstatechange=()=>{const c=o.iceConnectionState;s.connectedAt!=null&&(c==="disconnected"||c==="failed")&&(s.droppedAfterConnect=!0),a("ice",c)},o.onconnectionstatechange=()=>{const c=o.connectionState;c==="connected"&&s.connectedAt==null&&(s.connectedAt=n()),s.connectedAt!=null&&(c==="disconnected"||c==="failed")&&(s.droppedAfterConnect=!0),a("conn",c),c==="failed"&&E("ice_failed")},o.onsignalingstatechange=()=>a("signaling",o.signalingState),o.ontrack=c=>a("track",`${c.track?.kind??"?"} track`),o.onicecandidate=c=>{if(!c.candidate)return;const O=oe(c.candidate.candidate);O&&ce(s.localCandidates,O),u&&u.readyState===WebSocket.OPEN&&u.send(JSON.stringify({type:"webrtc/candidate",value:c.candidate.candidate})),r()},o.onicecandidateerror=c=>{const O=c,Y=`${O.errorCode??"?"} ${k(O.errorText??"")}`.trim();s.iceErrors[Y]=(s.iceErrors[Y]??0)+1,r()},o.addTransceiver("video",{direction:"recvonly"}),o.addTransceiver("audio",{direction:"recvonly"});const p=await o.createOffer();if(P||(await o.setLocalDescription(p),P))return;u?.send(JSON.stringify({type:"webrtc/offer",value:p.sdp})),a("note","offer sent"),V=window.setInterval(()=>void K(),Ke)}catch(o){if(P)return;s.setupError=k(o?.name||"error"),E("error")}},we=o=>{let p;try{p=JSON.parse(o)}catch{return}if(p.type==="error"){if(p.value==="remote_live_cap")return z("cap",Number(p.max)||0);s.ws.relayError=k(p.value??"error"),a("ws",`relay error ${s.ws.relayError}`),p.value==="access_lost"&&z("denied");return}if(p.type==="webrtc/answer"){s.ws.answerAt=n();const c=p.value??"";Ye(c).forEach(f),a("ws","answer received"),w?.setRemoteDescription({type:"answer",sdp:c}).catch(O=>{s.setupError=`setRemoteDescription ${k(O?.name||"")}`.trim(),E("error")});return}if(p.type==="webrtc/candidate"){const c=p.value??"";f(c),r(),w?.addIceCandidate({candidate:c,sdpMid:"0"}).catch(()=>{})}};try{u=new WebSocket(e.wsUrl)}catch{s.setupError="WebSocket",E("ws_failed");return}u.onopen=()=>{s.ws.openedAt=n(),a("ws","open"),ge()},u.onmessage=o=>{typeof o.data=="string"&&we(o.data)},u.onerror=()=>{},u.onclose=o=>{if(s.ws.closeCode=o.code,s.ws.closeAt=n(),a("ws",`closed code ${o.code}`),!P){if(o.code===4429)return z("cap",s.refusal?.max??0);if(o.code===4403)return z("denied");if(o.code===4401)return z("auth");E(s.ws.openedAt==null?"ws_failed":"ws_closed")}}})}function bt(e=navigator){return{connectionType:k(e.connection?.type??""),effectiveType:k(e.connection?.effectiveType??"")}}var yt=Object.defineProperty,vt=Object.getOwnPropertyDescriptor,T=(e,t,n,s)=>{for(var r=s>1?void 0:s?vt(t,n):t,a=e.length-1,i;a>=0;a--)(i=e[a])&&(r=(s?i(t,n,r):i(r))||r);return s&&r&&yt(t,n,r),r};function $t(){const e=Ze(navigator.userAgent);return{browser:e.browser,os:e.os,mobile:e.mobile,remote:Ie.me?.channel==="remote",...bt()}}let S=class extends B{constructor(){super(...arguments),this.bubbleSkin=new Te(this),this.cameras=null,this.cameraId="",this.choice="sub",this.running=!1,this.reports=[],this.error="",this.copied="",this.abort=null,this.runId=0,this.stop=()=>{this.runId+=1,this.abort?.abort(),this.abort=null}}connectedCallback(){super.connectedCallback(),window.addEventListener("pagehide",this.stop),this.loadCameras()}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("pagehide",this.stop),this.stop()}async loadCameras(){try{const e=await Pe();this.cameras=e.cameras.filter(t=>t.enabled&&t.can_view_live!==!1),!this.cameraId&&this.cameras.length&&(this.cameraId=this.cameras[0].id)}catch(e){this.cameras=[],this.error=L(e)}}cancel(){this.abort?.abort()}async start(){const e=this.cameras?.find(a=>a.id===this.cameraId);if(!e||this.running)return;const t=this.runId+=1,n=new AbortController;this.abort=n,this.running=!0,this.error="",this.copied="",this.reports=[];const s=$t(),r=this.choice==="both"?["sub","main"]:[this.choice];try{for(const a of r){if(n.signal.aborted||t!==this.runId)break;const i=[...this.reports],f=await wt({wsUrl:Oe(e.id,a),profile:a,cameraLabel:`camera channel ${e.channel}`,env:s,signal:n.signal,onUpdate:x=>{t===this.runId&&(this.reports=[...i,x])}});if(t!==this.runId)break;this.reports=[...i,f],a!==r[r.length-1]&&await new Promise(x=>window.setTimeout(x,600))}}finally{t===this.runId&&(this.running=!1,this.abort=null)}}text(){return gt(this.reports)}async copy(){const e=this.text();if(e){try{await navigator.clipboard.writeText(e),this.copied="ok"}catch{this.copied=this.legacyCopy(e)?"ok":"manual"}window.setTimeout(()=>this.copied="",4e3)}}legacyCopy(e){const t=document.createElement("textarea");t.value=e,t.setAttribute("readonly",""),t.style.cssText="position:fixed;inset-block-start:0;inset-inline-start:0;opacity:0",document.body.append(t),t.select();let n=!1;try{n=document.execCommand("copy")}catch{n=!1}return t.remove(),n}render(){if(!Re("system.configure"))return y;const e=this.cameras,t=e!==null&&e.length===0,n=this.text();return l`<sw-card heading=${m("בדיקת חיבור וידאו")} subheading=${m("מראה מה ה־WebRTC של הדפדפן הזה עושה מול שרת הווידאו: מועמדי ICE, מעברי מצב, הזוג שנבחר וסטטיסטיקת RTP, ושורת מסקנה. בלי נגן; הבדיקה סוגרת את החיבור בסיומה. מומלץ להריץ אותה מהטלפון שבו הווידאו לא עובד.")} data-card="remote.video-conn-test" data-conn-test>
      <div class="row"><span class="lbl">${m("מצלמה")}<span class="muted">${t?m("אין מצלמות עם הרשאת צפייה"):m("כל צפייה בבדיקה נספרת במכסת הזרמים החיים של הכניסה")}</span></span>
        <sw-field class="ctl"><select data-conn-camera ?disabled=${this.running||!e?.length} @change=${s=>this.cameraId=s.target.value}>
          ${(e??[]).map(s=>l`<option value=${s.id} ?selected=${s.id===this.cameraId}>${s.alias||s.name}</option>`)}
        </select></sw-field></div>
      <div class="row"><span class="lbl">${m("זרם")}<span class="muted">${m('"שניהם": קודם המשני ואז הראשי, בזה אחר זה')}</span></span>
        <sw-field class="ctl"><select data-conn-profile ?disabled=${this.running} @change=${s=>this.choice=s.target.value}>
          <option value="sub" ?selected=${this.choice==="sub"}>${m("משני (sub)")}</option>
          <option value="main" ?selected=${this.choice==="main"}>${m("ראשי (main)")}</option>
          <option value="both" ?selected=${this.choice==="both"}>${m("שניהם")}</option>
        </select></sw-field></div>
      <div class="acts">
        ${this.running?l`<sw-button size="sm" variant="ghost" icon="close" data-conn-stop @click=${()=>this.cancel()}>${m("עצור")}</sw-button><span class="muted" data-conn-running>${m("בודק…")}</span>`:l`<sw-button size="sm" variant="primary" icon="activity" data-conn-run ?disabled=${!this.cameraId} @click=${()=>void this.start()}>${m("בדוק")}</sw-button>`}
        <sw-button size="sm" icon="list" data-conn-copy ?disabled=${!n} @click=${()=>void this.copy()}>${m("העתק דוח")}</sw-button>
        ${this.copied==="ok"?l`<span class="ok" data-conn-copied>${m("הועתק")}</span>`:y}
        ${this.copied==="manual"?l`<span class="err" data-conn-copy-manual>${m("ההעתקה נחסמה בדפדפן: סמן את הטקסט למטה והעתק ידנית")}</span>`:y}
        ${this.error?l`<span class="err">${this.error}</span>`:y}
      </div>
      ${this.reports.length?l`<div class="verdicts" data-conn-verdicts>${this.reports.map(s=>{const r=s.firstFrameAt!=null;return l`<div class=${r?"good":s.verdict?"bad":""} data-conn-verdict=${s.profile}>${s.profile==="main"?m("ראשי"):m("משני")}: ${s.verdict||m("בודק…")}</div>`})}</div>
          <pre class="report" data-conn-report tabindex="0">${n}</pre>`:y}
    </sw-card>`}};S.styles=[W`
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
  `,ze];T([g()],S.prototype,"cameras",2);T([g()],S.prototype,"cameraId",2);T([g()],S.prototype,"choice",2);T([g()],S.prototype,"running",2);T([g()],S.prototype,"reports",2);T([g()],S.prototype,"error",2);T([g()],S.prototype,"copied",2);S=T([U("system-video-conn-test")],S);
