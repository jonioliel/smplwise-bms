import{n as W,E as b,o as u,a as I,dq as ss,z as De,p as Me,A as l,b as o,q as N,J as Z,bE as bt,jx as $t,b7 as kt,mi as yt,c as U,bl as be,bi as xt,bk as _t,bj as zt,at as C,Df as is,Dg as as,bV as ns,bU as os,eA as rs,e as Oe,jr as ls,bS as se,js as ds,dw as cs,Dh as hs,eR as Ke,as as us,u as St,bP as ps,O as ie,Di as ws,zj as fs,Dj as ms,Dk as gs,Dl as vs,Dm as bs,t as Ge,d2 as Ot,di as j,bT as $e,ds as Te,dv as Fe,Dn as Tt,dc as Ct,dd as Ce,Do as Pt,pP as Ve,Dp as $s,sH as ks,Dq as ys,m as de,g as xs,dp as _s,dn as zs,L as Ss,de as Os,W as Ye,df as Ts,dl as Cs,dk as Ps,cp as qs,ow as Rs,jq as Ls,dg as ce,Dr as Je,dh as Es,Q as As,dD as Ds}from"./index-BaZ-K5CK.js";import"./sw-table-Cs0ZWY0I.js";import"./sw-place-tree-C7VeH8eY.js";import"./sw-view-switch-D1JlvDKM.js";import"./sw-pager-DvlVGewz.js";import{d as Ms,b as qt,c as Rt,g as Fs,a as Is}from"./access-stations-CKZAO7Le.js";import{T as Ze,p as Ns,r as Hs,l as js,t as Bs,a as he,f as Qe}from"./tts-default-DikSbVWy.js";import{f as Ws,w as O,t as Xe,T as ue,g as et,h as p,i as Lt,j as Us,n as Ks,l as Gs,k as Vs,m as Ys,o as Js,s as Zs,A as Qs,q as Xs,U as ei,r as ne,u as Pe,v as Q,x as ke,y as ye,z as Ie,B as Ne,C as xe,D as Et,E as V,F as qe,N as At,G as Dt,H as ti,I as si,a as ii,J as Mt,K as ai,L as ni,O as Ft,c as oi,Q as tt,R as ri,V as li,W as di,X as ci,Y as hi,Z as ui,_ as pi,p as wi,$ as fi,a0 as mi,a1 as gi,a2 as vi,a3 as bi,a4 as $i,a5 as ki,a6 as yi,a7 as xi,a8 as _i}from"./access-parity-D6W8KTOh.js";import"./wk-talk-button-EfTNGs6_.js";import{s as zi,e as Si,C as Oi}from"./confirm-words-DdDlyDeE.js";import"./wk-deep-links-Bj68R_hU.js";import{c as Se,S as Ti,a as Ci,P as st,s as Pi,p as qi,b as Ri,d as Li,v as Ei,L as it,g as Ai,e as Di}from"./wk-station-picture-hsQ2RHyq.js";import{v as Mi}from"./wiskey-validation-B4XceIdU.js";import{L as Fi}from"./long-lists-CcwqgKim.js";import"./sw-logo-art-PLtEZJxU.js";import"./schedules-logic-Cj6L71PQ.js";import"./wiskey-format-WLYwCUj-.js";import"./wiskey-Bx09k-EX.js";import"./deep-links-BKQWQcmg.js";var Ii=Object.defineProperty,Ni=Object.getOwnPropertyDescriptor,x=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ni(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&Ii(t,s,a),a};const Hi=6e4;let $=class extends I{constructor(){super(...arguments),this.open=!1,this.stations=[],this.places=null,this.scope="scope",this.phrases=[],this.preselect="",this.tts={},this.engines=null,this.enginesNote="",this.engine="",this.language="",this.message="",this.choice="",this.sending=!1,this.result=null,this.locked=!1,this.retryAt=0,this.more=!1,this.sent=[],this.fixed=Ze,this.preselected="",this.missingEngine=null,this.missingLanguage=null,this.loadedEngines=!1,this.enginesAt=0,this.timer=0}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.timer)}willUpdate(e){e.has("open")&&this.open&&this.reset()}updated(e){e.has("open")&&this.open&&(!this.loadedEngines||Date.now()-this.enginesAt>Hi?this.loadEngines():this.applyFixed())}reset(){this.message="",this.result=null,this.locked=!1,this.retryAt=0,this.sending=!1,this.more=!1,this.sent=[],this.choice=this.choices()[0]?.key??""}online(){return this.stations.filter(e=>e.online)}choices(){return Ws(this.online(),this.places,this.scope,this.preselect||void 0)}current(){const e=this.choices();return e.find(t=>t.key===this.choice)??e[0]}async loadEngines(){this.loadedEngines=!0,this.enginesAt=Date.now(),this.enginesNote="";try{const e=await ss();e.tts&&e.tts.engines.length?(this.engines=e.tts,await this.applyFixed()):e.tts?this.enginesNote=O().announceDlg.noEngine:this.enginesNote=e.state==="unsupported"?O().announceDlg.enginesUnsupported:O().announceDlg.noEngine}catch(e){this.enginesNote=De(e),this.loadedEngines=!1}}async applyFixed(){if(!this.engines?.engines.length)return;try{this.fixed=Ns(await Me())}catch{this.fixed=Ze}const e=Hs(this.engines,this.fixed);this.engine=e.engine,this.language=e.language,this.preselected=e.engine,this.missingEngine=e.missingEngine,this.missingLanguage=e.missingLanguage,e.missingEngine&&(this.more=!0)}pickEngine(e){this.engine=e,this.language=js(this.engines,e,this.fixed),this.missingLanguage=null}busySeconds(){return Math.max(0,Math.ceil((this.retryAt-Date.now())/1e3))}startRetryClock(){window.clearInterval(this.timer),this.timer=window.setInterval(()=>{this.busySeconds()<=0?(window.clearInterval(this.timer),this.retryAt=0):this.requestUpdate()},1e3)}ready(){const e=Xe(this.message);return!!this.engine&&e>0&&e<=ue&&!this.sending&&!this.locked&&this.busySeconds()===0&&!!this.current()?.stationIds.length}async send(){const e=this.current(),t=et(this.message);if(!this.ready()||!e)return;const s=O().announceDlg,i=e.stationIds.filter(r=>this.online().some(c=>c.id===r));if(!i.length){this.result={tone:"warn",text:s.noTargets};return}this.sending=!0,this.result=null;let a=[];try{a=await Ms({stationIds:i,engine_id:this.engine,language:this.language||null,message:t})}finally{this.sending=!1}for(const r of a)r.status&&this.dispatchEvent(new CustomEvent("tts-status",{detail:r.status,bubbles:!0,composed:!0}));this.sent=a.filter(r=>r.outcome==="sent").map(r=>r.station_id),this.result=this.summarize(a),a.some(r=>r.outcome==="unknown")&&(this.locked=!0);const n=a.filter(r=>r.code==="audio_busy").map(r=>r.retry_after_s??10);n.length&&!this.locked&&(this.retryAt=Date.now()+Math.min(...n)*1e3,this.startRetryClock())}summarize(e){const t=O().announceDlg,s=e.filter(n=>n.outcome==="sent"),i=e.filter(n=>n.outcome!=="sent"),a=n=>this.stations.find(r=>r.id===n)?.name??n;return i.length?e.some(n=>n.outcome==="unknown")?{tone:"warn",text:s.length?p(t.partial,{ok:s.length,bad:i.length,names:i.map(n=>a(n.station_id)).join(", ")})+" · "+t.unknown:t.unknown}:s.length?{tone:"warn",text:p(t.partial,{ok:s.length,bad:i.length,names:i.map(n=>a(n.station_id)).join(", ")})}:i.every(n=>n.code==="audio_busy")?{tone:"warn",text:t.busy}:{tone:"err",text:i[0].error??t.failed}:{tone:"ok",text:s.length===1?t.sentOne:p(t.sentMany,{n:s.length})}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}progress(){if(this.sent.length!==1)return"";const e=this.tts[this.sent[0]];return e?Lt(e):""}renderResult(){if(!this.result)return l;const e=O().announceDlg,t=this.busySeconds(),s=this.progress()&&this.result.tone==="ok"?this.progress():this.result.text;return o`<div class="result ${this.result.tone}" role="status" data-wk-announce-result data-tone=${this.result.tone}>${s}${t>0?o` · ${p(e.busyIn,{n:t})}`:l}</div>`}render(){const e=O().announceDlg,t=Bs().dialog,s=this.choices(),i=this.current(),a=Xe(this.message),r=this.engines?.engines.find(h=>h.engine_id===this.engine)?.supported_languages??[],c=this.phrases.length?this.phrases:e.phraseList,d=this.result?.tone==="ok"&&this.sent.length>0;return o`<sw-dialog ?open=${this.open} wide ?locked=${this.sending} heading=${e.title} data-wk-announce-dialog @close=${()=>this.close()}>
      <div class="body">
        <div class="fld">
          <label>${e.to}</label>
          <div class="chips" role="group" aria-label=${e.to}>
            ${s.length?s.map(h=>o`<button type="button" class="chip" data-wk-target=${h.key} aria-pressed=${String(h.key===i?.key)} ?disabled=${this.sending} @click=${()=>this.choice=h.key}>
                    ${h.kind==="station"?o`<sw-icon name="door" size=${14}></sw-icon>`:h.kind==="place"?o`<sw-icon name="pin" size=${14}></sw-icon>`:l}<span>${h.label}</span>
                  </button>`):o`<span class="note" data-wk-announce-notargets>${e.noTargets}</span>`}
          </div>
        </div>
        <div class="fld">
          <label for="msg">${e.message}</label>
          <textarea id="msg" data-wk-announce-message rows="3" maxlength=${ue*2} ?disabled=${this.sending||this.locked} .value=${this.message} @input=${h=>this.message=h.target.value}></textarea>
          <span class="cnt ${a>ue?"over":""}" aria-live="polite">${p(e.counter,{n:a,max:ue})}</span>
        </div>
        <div class="fld">
          <label>${e.phrases}</label>
          <div class="chips" role="group" aria-label=${e.phrases}>
            ${c.map(h=>o`<button type="button" class="chip" data-wk-phrase aria-pressed=${String(et(this.message)===h)} ?disabled=${this.sending||this.locked} @click=${()=>this.message=h}><span>${h}</span></button>`)}
          </div>
        </div>
        <div class="prev" data-wk-announce-preview>
          <sw-icon name="volume" size=${15}></sw-icon>
          <span>${p(e.preview,{lang:this.engine||!this.missingEngine?he(this.language||"he"):"—",voice:e.voiceDefault,n:Us(this.message)})}</span>
          <span class="sp"></span>
          <wk-action-button tone="quiet" data-wk-announce-more aria-expanded=${String(this.more)} @click=${()=>this.more=!this.more}>${e.more}</wk-action-button>
        </div>
        ${this.missingEngine?o`<div class="result warn" role="status" data-wk-announce-engine-missing>${Qe(t.missingEngine,{engine:this.missingEngine})}</div>`:l}
        ${this.more?o`<div class="engine" data-wk-announce-engine>
                ${this.missingLanguage&&this.language?o`<div class="result warn" role="status" data-wk-announce-language-missing>${Qe(t.missingLanguage,{language:he(this.missingLanguage),auto:he(this.language)})}</div>`:l}
                ${this.engines?.engines.length?o`<sw-field label=${e.engine}>
                        <sw-dropdown block data-wk-engine label=${e.engine} placeholder=${t.pickEngine} .value=${this.engine}
                          .items=${this.engines.engines.map(h=>({id:h.engine_id,label:h.engine_id===this.fixed.engine?`${h.name} · ${t.fixedTag}`:h.name}))}
                          @change=${h=>this.pickEngine(h.detail.id)}></sw-dropdown>
                      </sw-field>
                      ${r.length?o`<sw-field label=${e.language}>
                            <sw-dropdown block data-wk-language label=${e.language} .value=${this.language}
                              .items=${r.map(h=>({id:h,label:he(h)}))}
                              @change=${h=>this.language=h.detail.id}></sw-dropdown>
                          </sw-field>`:l}`:o`<span class="note">${this.enginesNote||e.enginesLoading}</span>`}
                ${this.engine&&this.preselected&&this.engine!==this.preselected?o`<span class="note" style="grid-column:1/-1" data-wk-announce-override>${t.overridden}</span>`:l}
                <span class="note" style="grid-column:1/-1">${e.external}</span>
              </div>`:!this.engines&&this.enginesNote?o`<div class="result warn" role="status" data-wk-announce-engines-state>${this.enginesNote}</div>`:l}
        ${this.renderResult()}
      </div>
      <div slot="footer">
        <wk-action-button tone="primary" icon="volume" data-wk-announce-send ?disabled=${!this.ready()} ?busy=${this.sending} @click=${()=>void this.send()}>${this.sending?e.sending:d?e.sendAgain:e.send}</wk-action-button>
        <wk-action-button data-wk-announce-close ?disabled=${this.sending} @click=${()=>this.close()}>${d?e.close:e.cancel}</wk-action-button>
      </div>
    </sw-dialog>`}};$.styles=W`
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .fld {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      position: relative;
    }
    .fld > label {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .chip {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop, 44px);
      max-inline-size: 100%;
      padding-inline: var(--sw-s-3h);
      border-radius: var(--sw-r-pill);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      text-align: start;
    }
    .chip:hover {
      background: var(--sw-surface-2);
    }
    .chip[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-medium);
    }
    .chip span {
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .chip:focus-visible,
    textarea:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    textarea {
      box-sizing: border-box;
      inline-size: 100%;
      min-block-size: 88px;
      padding: var(--sw-s-3) var(--sw-s-3) var(--sw-s-5);
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-base);
      line-height: 1.5;
      resize: vertical;
    }
    textarea:disabled {
      opacity: var(--sw-disabled-opacity);
    }
    .cnt {
      position: absolute;
      inset-block-end: var(--sw-s-2);
      inset-inline-end: var(--sw-s-3);
      font-size: var(--sw-fs-2xs);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
      direction: ltr;
      pointer-events: none;
    }
    .cnt.over {
      color: var(--sw-danger-text);
      font-weight: var(--sw-fw-semibold);
    }
    .prev {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
    .prev .sp {
      flex: 1;
    }
    .engine {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: var(--sw-s-3);
    }
    .note {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .engine .result {
      grid-column: 1 / -1;
    }
    .result {
      padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
      line-height: 1.4;
    }
    .result.ok {
      background: var(--sw-success-soft);
      color: var(--sw-success-text);
    }
    .result.warn {
      background: var(--sw-warning-soft);
      color: var(--sw-warning-text);
    }
    .result.err {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
    }
    @media (max-width: 1100px) {
      .chip {
        min-block-size: 44px;
      }
    }
  `;x([b({type:Boolean,reflect:!0})],$.prototype,"open",2);x([b({attribute:!1})],$.prototype,"stations",2);x([b({attribute:!1})],$.prototype,"places",2);x([b()],$.prototype,"scope",2);x([b({attribute:!1})],$.prototype,"phrases",2);x([b()],$.prototype,"preselect",2);x([b({attribute:!1})],$.prototype,"tts",2);x([u()],$.prototype,"engines",2);x([u()],$.prototype,"enginesNote",2);x([u()],$.prototype,"engine",2);x([u()],$.prototype,"language",2);x([u()],$.prototype,"message",2);x([u()],$.prototype,"choice",2);x([u()],$.prototype,"sending",2);x([u()],$.prototype,"result",2);x([u()],$.prototype,"locked",2);x([u()],$.prototype,"retryAt",2);x([u()],$.prototype,"more",2);x([u()],$.prototype,"sent",2);x([u()],$.prototype,"fixed",2);x([u()],$.prototype,"preselected",2);x([u()],$.prototype,"missingEngine",2);x([u()],$.prototype,"missingLanguage",2);$=x([N("wk-announce-dialog")],$);const It=["sync","rescan","health_refresh","clock_refresh"],He=e=>`access-control/stations/${encodeURIComponent(e)}/maintenance`,ji=15e3,Bi=e=>be(He(e)),Wi=e=>be(`${He(e)}/sync-request`),Nt=(e,t)=>Z(`${He(e)}/${t}`,{confirmed:!0,client_request_id:kt(),expires_at:bt($t()+ji)});function Ui(e,t,s){if(e instanceof U){const i=e.body?.details??{},a=String(i.outcome??""),n=a==="refused"?"failed":a==="not_sent"?"not_sent":a==="unknown"?"unknown":[403,404,409,415,422,429].includes(e.status)?"not_sent":"unknown",r=Number(i.retry_after_s);return{station_id:t,action:s,status:n,code:String(i.wiskey_code??e.code??"")||null,retry_after_s:Number.isFinite(r)&&r>=0?r:null,data:null}}return{station_id:t,action:s,status:"unknown",code:"network",retry_after_s:null,data:null}}async function Ht(e,t,s=Nt){try{const i=await s(e,t);return{station_id:e,action:t,status:i.status,code:null,retry_after_s:null,data:i.data??null}}catch(i){return Ui(i,e,t)}}async function Ki(e,t,s=()=>{},i=Nt,a=250,n=r=>new Promise(c=>setTimeout(c,r))){const r=[];for(let c=0;c<e.length;c++){c>0&&a>0&&await n(a);const d=await Ht(e[c],t,i);r.push(d),s(d,c)}return r}function at(e,t,s){return e.filter(i=>t.has(i.id)&&(s==="sync"||i.online)).map(i=>i.id)}function fe(e,t){return e?t.reasons[e]??yt(e):""}function Re(e,t,s){const i=fe(t,s)||s.none;return e==="failed"?p(s.status.failed,{reason:i}):e==="not_sent"?p(s.status.not_sent,{reason:i}):s.status[e]}function Le(e){return e==="acknowledged"||e==="completed"?"ok":e==="failed"?"err":e==="sending"||e==="sent"?"busy":"warn"}function Gi(e){const t={ok:0,failed:0,not_sent:0,unknown:0};for(const s of e)s.status==="acknowledged"||s.status==="completed"?t.ok++:s.status==="failed"?t.failed++:s.status==="not_sent"?t.not_sent++:t.unknown++;return t}function Vi(e){const t=e?.auth_seen??null,s=e?.report?.auth?.last_failure??null;return t?s&&String(s.at??"")>=String(t.at??"")?s:t:s}function Yi(e,t){const s=[],i=e?.report?.auth,a=e?.technical?.event_status?.stream;return(i?.sync_now||e?.technical?.last_error==="authentication_failed")&&s.push(t.authSources.sync),(i?.event_stream_now||a==="authentication_failed")&&s.push(t.authSources.event_stream),i?.event_history_now&&s.push(t.authSources.event_history),s}function Ji(e,t){return e?t.steps[e]??t.steps.other:""}function Zi(e){return e?e.split("-")[0]:""}function Qi(e,t){const s=e?.data?.request_id;if(typeof s=="string")return s;const i=t?.last_runs?.sync;return i&&i.status==="acknowledged"&&typeof i.request_id=="string"?i.request_id:null}function Xi(e,t){const s=t.syncRequest;if(e.state!=="ready")return p(s.unread,{reason:fe(e.reason??e.wiskey_code??e.state,t)||t.none});if(!e.observation)return s.stationUnknown;const i=e.observation.request?.last_result;if(e.match==="running")return s.running;if(e.match==="queued")return s.queued;if(e.match==="finished")return p(s.finished,{state:s.states[i?.state??""]??s.states.unknown});if(e.match==="not_observed")return s.notObserved;const a=e.observation.request;return a?.active_request_id?s.someRunning:a?.pending_request_id?s.someQueued:s.noneQueued}function ea(e,t){return e==="outcome_pending"?t.syncRequest.gatePending:e==="readback_required"?t.syncRequest.gateReadback:""}const jt={title:"תחזוקה",listButton:"תחזוקה",listTitle:"תחזוקת עמדות",refresh:"רענון נתונים",loading:"טוען את מצב העמדה…",unavailable:"מצב העמדה אינו זמין כרגע.",healthHidden:"פרטי הבריאות של העמדה מוצגים רק למי שמורשה לצפות במצב המערכת.",actions:{sync:"סנכרן עכשיו",rescan:"סריקה מחדש",health_refresh:"רענון בריאות",clock_refresh:"בדיקת שעון"},confirm:{sync:{title:"לסנכרן את העמדה עכשיו?",one:"אנשים, כרטיסים והרשאות שממתינים יישלחו לעמדה {name}. הסנכרון נכנס לתור ומתבצע ברקע."},rescan:{title:"לסרוק את העמדה מחדש?",one:"היכולות ורשימת המשתמשים יקראו מחדש מהעמדה {name}. שום דבר לא נכתב לעמדה."},health_refresh:{title:"לרענן את בריאות העמדה?",one:"השעון ונתוני המדיה של העמדה {name} ייקראו מחדש מהמכשיר (עד חצי דקה)."},clock_refresh:{title:"לבדוק את שעון העמדה?",one:"השעון של העמדה {name} ייקרא מחדש. השעה בעמדה לא משתנה."},many:"הפעולה תישלח פעם אחת לכל עמדה מתוך {n} העמדות שנבחרו, אחת אחרי השנייה.",send:"שלח",cancel:"ביטול"},rows:{lastSync:"סנכרון אחרון",lastScan:"קריאה אחרונה מהעמדה",stream:"זרם אירועים",clock:"שעון",lastError:"שגיאה אחרונה",auth:"כשל הזדהות",polls:"כשלי תקשורת רצופים"},stream:{connected:"מחובר",connecting:"מתחבר",disconnected:"מנותק",authentication_failed:"נכשל בהזדהות",unavailable:"לא זמין",stopped:"עצור",unknown:"לא ידוע"},clockOk:"תקין",clockSkew:"סטייה של {n} שניות",clockStatus:{ready:"נמדד",stale:"מדידה ישנה",unavailable:"לא נמדד"},never:"אין עדיין",none:"אין",authNone:"לא נראה מאז שהמערכת עלתה",authLine:"{source} · שלב: {step} · {at}",authObserved:"{source} · נראה ב־{at}",authCount:"{n} כשלים ברשומות האחרונות",authNow:"כרגע: {what}",authCode:"קוד מהמכשיר {code}",authSources:{sync:"סנכרון",event_stream:"זרם האירועים",event_history:"השלמת היסטוריית אירועים",station_sync:"סנכרון העמדה"},steps:{queued:"בתור",identity:"זיהוי העמדה",capabilities:"קריאת יכולות",inventory:"קריאת משתמשים מהעמדה",person_read:"קריאת אדם",reconcile:"התאמה",journal:"רישום",create_person:"הוספת אדם",update_person:"עדכון אדם",delete_person:"מחיקת אדם",create_card:"הוספת כרטיס",update_card:"עדכון כרטיס",delete_card:"מחיקת כרטיס",readback:"אימות",complete:"סיום",other:"שלב אחר"},status:{sending:"שולח…",sent:"נשלח, ממתין לתשובה",acknowledged:"התקבל - הסנכרון בתור",completed:"הושלם",failed:"נכשל: {reason}",not_sent:"לא נשלח: {reason}",unknown:"נשלח, אין תשובה ברורה - ייתכן שבוצע"},lastRun:"פעם אחרונה: {status} · {at}",cooldown:"אפשר שוב בעוד {n} שניות",offlineHint:"העמדה לא מחוברת - אפשר רק לבקש סנכרון.",reasons:{authentication_failed:"העמדה דחתה את פרטי ההתחברות",connection_failed:"אין חיבור לעמדה",device_busy:"העמדה עסוקה",device_unavailable:"העמדה לא זמינה",station_offline:"העמדה לא מחוברת",intercom_station_offline:"העמדה לא מחוברת",intercom_station_read_only:"העמדה מחוברת לקריאה בלבד",station_read_only:"העמדה מחוברת לקריאה בלבד",capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_capabilities_not_read:"היכולות של העמדה עוד לא נקראו",station_unloaded:"העמדה לא טעונה במערכת האינטרקום",station_not_found:"העמדה לא נמצאה",intercom_station_not_found:"העמדה לא נמצאה",manager_closed:"מערכת האינטרקום בעצירה",unauthorized:"מערכת האינטרקום לא אישרה את הפעולה",forbidden:"אין הרשאה לתחזוקת העמדה",confirmation_required:"חסר אישור",expired:"הבקשה פגה לפני שנשלחה",intercom_duplicate_command:"הפקודה כבר נשלחה",station_ops_cooldown:"נשלח לפני רגע",station_ops_rate_limited:"יותר מדי פקודות בזמן קצר",station_ops_busy:"פקודות אחרות עדיין רצות",intercom_busy:"מערכת האינטרקום עסוקה",intercom_rate_limited:"הגבלת קצב",rate_limited:"הגבלת קצב",busy:"מערכת האינטרקום עסוקה",intercom_unavailable:"מערכת האינטרקום לא זמינה",timeout:"לא התקבלה תשובה בזמן",clock_read_failed:"קריאת השעון נכשלה",operation_unsupported:"העמדה לא תומכת בפעולה",capacity_exhausted:"העמדה מלאה",network:"אין חיבור לשרת",station_sync_unsettled:"לסנכרון הקודם אין תוצאה ברורה",contract_mismatch:"התשובה לא תאמה את המוסכם",not_listed:"מערכת האינטרקום לא מציעה את הבדיקה",wiskey_refused:"מערכת האינטרקום סירבה",wiskey_unknown_command:"מערכת האינטרקום לא מכירה את הבדיקה",no_copy:"אין עדיין נתונים ממערכת האינטרקום",commands_unknown:"רשימת היכולות לא ידועה",api_incompatible:"מערכת האינטרקום דורשת גרסה חדשה יותר",storage_or_internal_error:"שגיאה פנימית במערכת האינטרקום"},syncRequest:{check:"בדיקת מצב הסנכרון",requestId:"מזהה בקשה",accepted:"הבקשה נקלטה בתור - זו עדיין לא הוכחה שהעמדה סונכרנה.",queued:"הבקשה ממתינה בתור",running:"הסנכרון של הבקשה רץ עכשיו",finished:"הסנכרון של הבקשה הסתיים לפי מערכת האינטרקום: {state}",notObserved:"הבקשה כבר לא מוצגת (הוחלפה בבקשה חדשה יותר או שהמערכת הופעלה מחדש) - התוצאה לא ידועה",stationUnknown:"מערכת האינטרקום לא מדווחת על העמדה - מצב הסנכרון לא ידוע",someRunning:"סנכרון רץ עכשיו בעמדה",someQueued:"סנכרון ממתין בתור בעמדה",noneQueued:"אין כרגע סנכרון בתור או בריצה",unread:"לא ניתן לקרוא את מצב הסנכרון: {reason}",gatePending:"לבקשת הסנכרון הקודמת עדיין אין תשובה - בדקו את מצב הסנכרון בעוד רגע.",gateReadback:"לבקשת הסנכרון הקודמת אין תוצאה ברורה - סנכרון נוסף יתאפשר אחרי בדיקת מצב הסנכרון.",states:{synced:"סונכרן",pending:"ממתין",syncing:"מסתנכרן",offline:"העמדה לא מחוברת",conflict:"התנגשות",error:"שגיאה",delete_pending:"ממתין למחיקה",cancelled:"בוטל",interrupted:"נקטע",cancelled_before_run:"בוטל לפני שהתחיל",unknown:"לא ידוע"}},bulk:{pickAction:"פעולה",pickStations:"עמדות",all:"בחר הכל",clear:"נקה",selected:"{n} עמדות נבחרו",offline:"לא מחוברת",next:"המשך",back:"חזרה",close:"סגור",running:"שולח {i} מתוך {n}…",summary:"הצליחו: {ok} · נכשלו: {failed} · לא נשלחו: {not_sent} · ללא תשובה: {unknown}",noneSelected:"בחרו לפחות עמדה אחת.",offlineSkipped:"עמדות לא מחוברות לא ייכללו בפעולה הזו."}},Bt=xt("en","i18n/wiskey-station-ops","en");function M(){return zt(["en"])==="en"?Bt:jt}_t("i18n/wiskey-station-ops",{he:jt,en:Bt});var ta=Object.defineProperty,sa=Object.getOwnPropertyDescriptor,D=(e,t,s,i)=>{for(var a=i>1?void 0:i?sa(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&ta(t,s,a),a};let R=class extends I{constructor(){super(...arguments),this.stations=[],this.live=!0,this.open=!1,this.step="pick",this.action="sync",this.chosen=new Set,this.outcomes={},this.index=0,this.busy=!1,this.targets=[]}allowed(){return C("access.stations.manage")&&this.stations.length>0}openDialog(){this.open=!0,this.step="pick",this.outcomes={},this.index=0,this.chosen=new Set(this.stations.map(e=>e.id))}close(){this.busy||(this.open=!1)}toggle(e){const t=new Set(this.chosen);t.has(e)?t.delete(e):t.add(e),this.chosen=t}async send(){this.busy||(this.targets=at(this.stations,this.chosen,this.action),this.targets.length&&(this.step="run",this.busy=!0,this.outcomes=Object.fromEntries(this.targets.map(e=>[e,{station_id:e,action:this.action,status:"sending",code:null,retry_after_s:null,data:null}])),await Ki(this.targets,this.action,(e,t)=>{this.outcomes={...this.outcomes,[e.station_id]:e},this.index=t+1}),this.busy=!1,this.dispatchEvent(new CustomEvent("stations-op",{detail:Object.values(this.outcomes),bubbles:!0,composed:!0}))))}willUpdate(){this.hidden=!this.allowed()}render(){if(!this.allowed())return l;const e=M();return o`<wk-action-button icon="wrench" data-wk-maint-list ?disabled=${!this.live} label=${e.listButton} @click=${()=>this.openDialog()}><span class="lbl">${e.listButton}</span></wk-action-button>
      ${this.open?this.renderDialog():l}`}renderDialog(){const e=M(),t=at(this.stations,this.chosen,this.action),s=this.action!=="sync"&&this.stations.some(i=>this.chosen.has(i.id)&&!i.online);return o`<sw-dialog open ?locked=${this.busy} heading=${this.step==="confirm"?e.confirm[this.action].title:e.listTitle} data-wk-maint-dialog data-step=${this.step}
      @close=${i=>i.target===i.currentTarget&&this.close()}>
      <div class="body">
        ${this.step==="pick"?this.renderPick(s):this.step==="confirm"?o`<p class="sentence" data-wk-maint-many>${e.actions[this.action]} · ${p(e.confirm.many,{n:t.length})}</p>${s?o`<div class="note">${e.bulk.offlineSkipped}</div>`:l}`:this.renderRun()}
      </div>
      <div slot="footer">
        ${this.step==="pick"?o`<wk-action-button data-wk-maint-dialog-cancel @click=${()=>this.close()}>${e.confirm.cancel}</wk-action-button>
              <wk-action-button tone="primary" data-wk-maint-next ?disabled=${!t.length} @click=${()=>this.step="confirm"}>${e.bulk.next}</wk-action-button>`:this.step==="confirm"?o`<wk-action-button data-wk-maint-back @click=${()=>this.step="pick"}>${e.bulk.back}</wk-action-button>
                <wk-action-button tone="primary" icon="wrench" data-wk-maint-send-many ?disabled=${!this.live||!t.length} @click=${()=>void this.send()}>${e.confirm.send}</wk-action-button>`:o`<wk-action-button data-wk-maint-done ?disabled=${this.busy} @click=${()=>this.close()}>${e.bulk.close}</wk-action-button>`}
      </div>
    </sw-dialog>`}renderPick(e){const t=M();return o`<div class="lab">${t.bulk.pickAction}</div>
      <div class="chips" role="radiogroup" aria-label=${t.bulk.pickAction}>
        ${It.map(s=>o`<button type="button" class="chip" role="radio" aria-checked=${String(this.action===s)} aria-pressed=${String(this.action===s)} data-wk-maint-action=${s} @click=${()=>this.action=s}>
            ${t.actions[s]}
          </button>`)}
      </div>
      <div class="tools">
        <span class="lab">${t.bulk.pickStations}</span><span class="sp"></span>
        <span data-wk-maint-count>${p(t.bulk.selected,{n:this.chosen.size})}</span>
        <wk-action-button tone="quiet" data-wk-maint-all @click=${()=>this.chosen=new Set(this.stations.map(s=>s.id))}>${t.bulk.all}</wk-action-button>
        <wk-action-button tone="quiet" data-wk-maint-clear @click=${()=>this.chosen=new Set}>${t.bulk.clear}</wk-action-button>
      </div>
      <div class="list" data-wk-maint-stations>
        ${this.stations.map(s=>{const i=!s.online&&this.action!=="sync";return o`<div class="row" aria-disabled=${String(i)} data-wk-maint-station=${s.id}>
            <label><input type="checkbox" .checked=${this.chosen.has(s.id)} ?disabled=${i} @change=${()=>this.toggle(s.id)} /><span class="nm">${s.name}</span></label>
            ${s.online?l:o`<span class="st">${t.bulk.offline}</span>`}
          </div>`})}
      </div>
      ${this.chosen.size?e?o`<div class="note">${t.bulk.offlineSkipped}</div>`:l:o`<div class="note" role="status">${t.bulk.noneSelected}</div>`}`}renderRun(){const e=M(),t=new Map(this.stations.map(n=>[n.id,n.name])),s=this.targets.map(n=>this.outcomes[n]).filter(Boolean),i=s.filter(n=>n.status!=="sending"),a=Gi(i);return o`<div class="summary" role="status" data-wk-maint-progress>
        ${this.busy?p(e.bulk.running,{i:Math.min(this.index+1,this.targets.length),n:this.targets.length}):p(e.bulk.summary,{...a})}
      </div>
      <div class="list" data-wk-maint-results>
        ${s.map(n=>o`<div class="row" data-wk-maint-row=${n.station_id} data-status=${n.status}>
            <span class="nm">${t.get(n.station_id)??n.station_id}</span>
            <span class="st" data-tone=${Le(n.status)}>${Re(n.status,n.code,e)}</span>
          </div>`)}
      </div>`}};R.styles=W`
    :host {
      display: inline-flex;
    }
    :host([hidden]) {
      display: none;
    }
    .lbl {
      display: inline;
    }
    @media (max-width: 600px) {
      .lbl {
        display: none;
      }
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .lab {
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-3);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: var(--sw-touch-desktop, 44px);
      padding-inline: var(--sw-s-3h, 14px);
      border-radius: var(--sw-r-pill);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
    }
    .chip[aria-pressed='true'] {
      background: var(--sw-accent-soft);
      border-color: var(--sw-accent);
      color: var(--sw-accent-text);
      font-weight: var(--sw-fw-medium);
    }
    .chip:focus-visible,
    .row:focus-within {
      outline: var(--sw-focus-w, 2px) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset, 2px);
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 2px;
      max-block-size: 40vh;
      overflow: auto;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1);
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      min-block-size: 40px;
      padding-inline: var(--sw-s-2);
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-sm);
    }
    .row label {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex: 1 1 auto;
      min-inline-size: 0;
      cursor: pointer;
    }
    .row input {
      inline-size: 18px;
      block-size: 18px;
      accent-color: var(--sw-accent);
    }
    .row .nm {
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row .st {
      flex: none;
      max-inline-size: 60%;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      text-align: end;
      overflow-wrap: anywhere;
    }
    .row .st[data-tone='ok'] {
      color: var(--sw-success-text, var(--sw-text-2));
    }
    .row .st[data-tone='err'] {
      color: var(--sw-danger-text);
    }
    .row .st[data-tone='warn'] {
      color: var(--sw-warning-text);
    }
    .row[aria-disabled='true'] {
      opacity: 0.6;
    }
    .tools {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .tools .sp {
      flex: 1 1 auto;
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .sentence {
      margin: 0;
      font-size: var(--sw-fs-base);
      line-height: 1.5;
    }
    .summary {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
  `;D([b({attribute:!1})],R.prototype,"stations",2);D([b({type:Boolean})],R.prototype,"live",2);D([u()],R.prototype,"open",2);D([u()],R.prototype,"step",2);D([u()],R.prototype,"action",2);D([u()],R.prototype,"chosen",2);D([u()],R.prototype,"outcomes",2);D([u()],R.prototype,"index",2);D([u()],R.prototype,"busy",2);D([u()],R.prototype,"targets",2);R=D([N("wk-stations-maintenance")],R);function ia(e){const t=~e&255,s=t&128,i=t>>4&7,n=((t&15)<<3)+132<<i;return s?132-n:n-132}function aa(e){const t=e^85,s=(t&112)>>4;let i=(t&15)<<4;return s===0?i+=8:s===1?i+=264:i=i+264<<s-1,(t&128)!==0?i:-i}function na(e,t="pcmu"){const s=new Float32Array(e.length),i=t==="pcma"?aa:ia;for(let a=0;a<e.length;a+=1)s[a]=i(e[a]&255)/32768;return s}function oa(e){if(!e.length)return 0;let t=0;for(let s=0;s<e.length;s+=1)t+=e[s]*e[s];return Math.min(1,Math.sqrt(t/e.length)*4)}function ra(e,t){if(t<=0)return e;const s=e*.5**(t/150);return s<.01?0:s}const nt={intercom_listen_busy:"busy",intercom_listen_user_busy:"user_busy",intercom_listen_unsupported:"unsupported",intercom_listen_no_listen:"no_listen",intercom_listen_off:"off",intercom_station_offline:"offline",intercom_listen_unavailable:"unavailable",intercom_unavailable:"unavailable",intercom_station_not_found:"unavailable",forbidden:"forbidden"};function la(e){if(e instanceof U){if(nt[e.code])return nt[e.code];if(e.status===403)return"forbidden";if(e.status===0)return"network"}return e instanceof TypeError?"network":"failed"}function da(e){switch(e){case"ended":case"stopped":return null;case"expired":return"expired";case"access_lost":return"access_lost";case"upstream_closed":case"upstream_unavailable":return"upstream";case"network":return"network";default:return"failed"}}class ca{constructor(t,s){this.stationId=t,this.deps=s,this.phase="idle",this.problem=null,this.outcome=null,this.muted=!1,this.endsAt=0,this.starts=0,this.frames=0,this.level=0,this.levelAt=0,this.gen=0,this.reply=null,this.ws=null,this.sink=null,this.codec="pcmu",this.rate=8e3}secondsLeft(){return this.phase==="listening"?Math.max(0,Math.ceil((this.endsAt-this.deps.now())/1e3)):null}levelNow(){return this.phase==="listening"?ra(this.level,this.deps.now()-this.levelAt):0}async start(){if(this.phase!=="idle")return;this.problem=null;const t=this.deps.sink();if(!t){this.problem="no_audio",this.deps.changed();return}this.sink=t,t.setMuted(this.muted),this.phase="starting";const s=++this.gen;this.deps.changed();let i;try{this.starts+=1,i=await this.deps.start(this.stationId,this.deps.requestId())}catch(n){s===this.gen&&this.fail(la(n));return}if(s!==this.gen){this.deps.stop(i.session).catch(()=>{});return}this.reply=i,this.codec=i.codec,this.rate=i.sample_rate,this.endsAt=this.deps.now()+i.max_seconds*1e3;const a=is(this.deps,i,()=>this.fail("network"));a&&(this.ws=a,a.onmessage=n=>{if(s!==this.gen)return;if(typeof n.data!="string"){this.phase==="listening"&&this.onFrame(n.data);return}let r;try{r=JSON.parse(n.data)}catch{return}r.type==="listen/state"&&r.value==="open"&&this.phase==="starting"?(this.phase="listening",this.levelAt=this.deps.now(),this.deps.changed()):r.type==="listen/closed"&&this.finish(String(r.value??"ended"))},a.onclose=n=>{s===this.gen&&this.finish(as(n.code))},a.onerror=()=>{})}setMuted(t){this.muted=t,this.sink?.setMuted(t),this.deps.changed()}stop(){if(this.phase==="idle")return;const t=this.ws,s=this.reply;t&&t.readyState===1?t.send(JSON.stringify({type:"listen/stop"})):s&&this.deps.stop(s.session).catch(()=>{}),this.finish("ended")}dispose(){this.stop()}onFrame(t){const s=na(new Uint8Array(t),this.codec);this.frames+=1,this.level=oa(s),this.levelAt=this.deps.now(),this.sink?.play(s,this.rate)}teardown(){this.gen+=1;const t=this.ws;if(this.ws=null,t){t.onmessage=null,t.onclose=null,t.onerror=null;try{t.close()}catch{}}this.sink?.close(),this.sink=null,this.reply=null,this.endsAt=0,this.level=0}fail(t){this.teardown(),this.phase="idle",this.problem=t,this.outcome=null,this.deps.changed()}finish(t){this.teardown(),this.phase="idle",this.outcome=t,this.problem=da(t),this.deps.changed()}}const ha=.06,ua=.3;function pa(e,t){const s=Math.max(t,e+ha);return s-e>ua?null:s}function wa(){const e=globalThis.AudioContext??globalThis.webkitAudioContext;if(!e)return null;let t;try{t=new e}catch{return null}t.resume().catch(()=>{});const s=t.createGain();s.connect(t.destination);let i=0;return{play(a,n){const r=pa(t.currentTime,i);if(r===null)return;const c=t.createBuffer(1,a.length,n);c.copyToChannel(a,0);const d=t.createBufferSource();d.buffer=c,d.connect(s),d.start(r),i=r+c.duration},setMuted(a){s.gain.value=a?0:1},close(){t.close().catch(()=>{})}}}var fa=Object.defineProperty,ma=Object.getOwnPropertyDescriptor,X=(e,t,s,i)=>{for(var a=i>1?void 0:i?ma(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&fa(t,s,a),a};let F=class extends I{constructor(){super(...arguments),this.stationId="",this.live=!0,this.deps=null,this.capability=null,this.tick=0,this.session=null,this.timer=0,this.loadedFor=""}realDeps(){const e=this.deps??{};return{start:e.start??((t,s)=>Ys(t,s)),stop:e.stop??(t=>Vs(t)),socket:e.socket??(t=>new WebSocket(Gs(t))),sink:e.sink??(()=>wa()),requestId:e.requestId??(()=>Ks()),now:e.now??(()=>Date.now()),changed:()=>{this.tick+=1,this.syncTimer()}}}ensureSession(){return(!this.session||this.session.stationId!==this.stationId)&&(this.session?.dispose(),this.session=new ca(this.stationId,this.realDeps())),this.session}syncTimer(){const e=this.session?.phase==="listening";e&&!this.timer?this.timer=window.setInterval(()=>this.tick+=1,150):!e&&this.timer&&(window.clearInterval(this.timer),this.timer=0)}willUpdate(e){(e.has("stationId")||e.has("live"))&&this.stationId&&this.live&&!this.deps?.start&&this.loadedFor!==this.stationId&&!this.capability&&(this.loadedFor=this.stationId,Js(this.stationId).then(t=>{this.loadedFor===this.stationId&&(this.capability=t)}).catch(()=>{}))}disconnectedCallback(){super.disconnectedCallback(),this.session?.dispose(),this.session=null,this.timer&&window.clearInterval(this.timer),this.timer=0}get offered(){const e=this.session,t=e!==null&&e.phase!=="idle";return this.live&&(t||!!e?.problem||!!this.capability?.available)}updated(e){super.updated(e),this.toggleAttribute("hidden",!this.offered)}toggle(){const e=this.ensureSession();e.phase==="idle"?e.start():e.stop()}render(){const e=this.session;if(!this.offered)return l;const t=Zs(),s=e?.phase??"idle",i=e?.secondsLeft(),a=Math.round((e?.levelNow()??0)*100),n=s==="starting"?t.starting:s==="listening"?`${t.listening}${i!=null?` · ${ns(t.left,{t:os(i)})}`:""}`:"";return o`
      <div class="row" data-wk-listen>
        <button class="main" type="button" data-wk-listen-toggle aria-pressed=${String(s!=="idle")} @click=${()=>this.toggle()}>
          <sw-icon name=${s==="idle"?"volume":"hangup"} size=${18}></sw-icon>
          ${s==="idle"?t.start:t.stop}
        </button>
        ${s==="listening"?o`<button type="button" data-wk-listen-mute aria-pressed=${String(e.muted)} aria-label=${e.muted?t.unmute:t.mute} @click=${()=>e.setMuted(!e.muted)}>
              ${e.muted?t.unmute:t.mute}
            </button>`:l}
      </div>
      ${s==="listening"?o`<div class="meter ${e.muted?"muted":""}" role="meter" aria-label=${t.level} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${a} data-wk-listen-level>
            <i style=${`inline-size:${a}%`}></i>
          </div>`:l}
      ${n?o`<div class="msg" data-wk-listen-state>${n}${e?.muted?` · ${t.muted}`:""}</div>`:l}
      ${s==="idle"&&e?.problem?o`<div class="msg problem" data-wk-listen-problem role="status">${t.problems[e.problem]}</div>`:l}
      ${s==="idle"&&!e?.problem&&e?.outcome?o`<div class="msg" data-wk-listen-ended>${t.ended}</div>`:l}
    `}};F.styles=W`
    :host {
      display: grid;
      gap: var(--sw-s-2);
      min-inline-size: 0;
    }
    /* nothing offered: no box at all, so the drawer's grid keeps no empty row and no gap for it */
    :host([hidden]) {
      display: none;
    }
    .row {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    button {
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--sw-s-2);
      min-block-size: max(44px, var(--sw-ctl-h, 0px));
      padding-inline: var(--sw-s-4);
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    button.main {
      flex: 1;
    }
    button[aria-pressed='true'] {
      border-color: var(--sw-accent);
    }
    button:focus-visible {
      outline: 2px solid var(--sw-accent);
      outline-offset: 2px;
    }
    .meter {
      block-size: 8px;
      border-radius: 4px;
      background: var(--sw-surface-sunken, var(--sw-border));
      overflow: hidden;
      direction: ltr;
    }
    .meter > i {
      display: block;
      block-size: 100%;
      inline-size: 0;
      background: var(--sw-accent);
    }
    .meter.muted > i {
      opacity: 0.35;
    }
    .msg {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .msg.problem {
      color: var(--sw-warn, var(--sw-text));
    }
  `;X([b()],F.prototype,"stationId",2);X([b({type:Boolean})],F.prototype,"live",2);X([b({attribute:!1})],F.prototype,"deps",2);X([b({attribute:!1})],F.prototype,"capability",2);X([u()],F.prototype,"tick",2);F=X([N("wk-listen-button")],F);var ga=Object.defineProperty,va=Object.getOwnPropertyDescriptor,L=(e,t,s,i)=>{for(var a=i>1?void 0:i?va(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&ga(t,s,a),a};let P=class extends I{constructor(){super(...arguments),this.stationId="",this.stationName="",this.media=null,this.poster="",this.live=!0,this.classicHref="",this.classicLabel="",this.talkHere=!0,this.profile=null,this.choice=Oe(null),this.mutedBefore=null,this.onOuterFloor=e=>{if(this.talkHere)return;e.detail?.stationId===this.stationId&&this.onFloor(e)},this.onFloor=e=>{const t=e.detail.held,s=this.player;!s||this.media?.talk?.duplex==="full"||(t?(this.mutedBefore=s.muted,s.muted=!0):this.mutedBefore!==null&&(s.muted=this.mutedBefore,this.mutedBefore=null))}}connectedCallback(){super.connectedCallback(),window.addEventListener("talk-floor",this.onOuterFloor),Me().then(e=>this.choice=Oe(e)).catch(()=>{})}disconnectedCallback(){window.removeEventListener("talk-floor",this.onOuterFloor),super.disconnectedCallback()}willUpdate(e){if(e.has("media")||e.has("stationId")){const t=this.media?.video?.profiles.map(s=>s.id)??[];(!this.profile||!t.includes(this.profile)||e.has("stationId"))&&(this.profile=ls(this.media?.video??null))}}render(){const e=this.media,t=e?.video,s=se(),i=t?.profiles.find(d=>d.id===this.profile),a=i?t?.paths[i.id]:void 0,n=e?.talk,r=Object.fromEntries((t?.profiles??[]).map(d=>[d.id,d.transports])),c=i?ds(t?.transport?.choice??this.choice,i.id,r,t?.transport?.plans?.[i.id]??null):null;return o`
      ${a&&c?.blocked?o`<div class="frame" data-wk-live-frame data-profile=${i.id} data-wk-live-blocked>
            ${this.poster?o`<img src=${this.poster} alt=${`${s.live.poster} · ${this.stationName}`} decoding="async" />`:l}
            <div class="blocked" role="status"><sw-icon name="offline" size=${18}></sw-icon><span>${s.live.blocked}</span><span class="hint">${s.live.blockedHint}</span></div>
          </div>`:a&&c?o`<div class="frame" data-wk-live-frame data-profile=${i.id} data-transport-plan=${c.plan||c.mode}>
            <sw-live-player .livePath=${a} .profile=${i.id} .mode=${c.mode} .plan=${c.plan} .preferred=${c.plan?i.id:""} .poster=${this.poster} data-wk-live-player aria-label=${`${s.live.label} · ${this.stationName}`}></sw-live-player>
          </div>`:this.poster?o`<div class="frame" data-wk-live-frame data-profile=""><img src=${this.poster} alt=${`${s.live.poster} · ${this.stationName}`} decoding="async" /></div>`:l}
      ${t&&t.profiles.length>1&&a?o`<div class="bar">
            <span class="lbl" id="q">${s.live.quality}</span>
            <sw-segmented label=${s.live.quality} data-wk-quality value=${this.profile??""}
              @change=${d=>{const h=t.profiles.find(f=>f.id===d.detail.value);h&&(this.profile=h.id)}}
              .options=${t.profiles.map(d=>({value:d.id,label:d.id==="main"?s.live.main:s.live.sub,attrs:{"data-profile":d.id}}))}></sw-segmented>
          </div>`:l}
      ${this.talkHere?n?.available?o`<wk-talk-button .stationId=${this.stationId} .talk=${n} .live=${this.live} data-wk-talk="native" @talk-floor=${this.onFloor}></wk-talk-button>`:this.classicHref?o`<wk-action-button tone="dashed" icon="window" block size="lg" href=${this.classicHref} data-wk-talk="classic">${this.classicLabel}</wk-action-button>`:l:l}
      ${e?.state==="ready"?o`<wk-listen-button .stationId=${this.stationId} .live=${this.live}></wk-listen-button>`:l}
    `}};P.styles=W`
    :host {
      display: grid;
      gap: var(--sw-s-3);
      min-inline-size: 0;
    }
    .frame {
      position: relative;
      direction: ltr;
      inline-size: 100%;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-media, var(--sw-r-md));
      overflow: hidden;
      background: var(--sw-video-bg);
    }
    sw-live-player,
    .frame img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
    }
    .frame img {
      object-fit: cover;
    }
    /* VIDEO-TRANSPORT-2400: the viewer's choice allows nothing this station offers - said on the still, never another transport */
    .blocked {
      position: absolute;
      inset: 0;
      display: grid;
      place-content: center;
      justify-items: center;
      gap: var(--sw-s-1);
      padding: var(--sw-s-3);
      text-align: center;
      color: var(--sw-on-video);
      background: var(--sw-video-scrim-strong);
      font-size: var(--sw-fs-sm);
    }
    .blocked .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-on-video-2);
    }
    .bar {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      min-inline-size: 0;
    }
    /* CR-CMP2-SEGMENTED-C-2450: the quality choice is sw-segmented and keeps its bordered row of 44 px keys split by a line (no
       sunken track), the chosen key on the accent wash */
    sw-segmented {
      --sw-seg-border: var(--sw-border-strong);
      --sw-seg-track: var(--sw-surface);
      --sw-seg-radius: var(--sw-r-sm);
      --sw-seg-btn-radius: 0;
      --sw-seg-pad: 0;
      --sw-seg-gap: 0;
      --sw-seg-divider: 1px solid var(--sw-border);
      --sw-seg-h: var(--sw-touch-desktop, 44px);
      --sw-seg-key-min-w: var(--sw-touch-desktop, 44px);
      --sw-seg-key-pad: var(--sw-s-3);
      --sw-seg-fs: var(--sw-fs-sm);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-semibold);
      --sw-seg-on-bg: var(--sw-accent-soft);
      --sw-seg-on-fg: var(--sw-accent-text);
      --sw-seg-on-shadow: none;
    }
    sw-segmented::part(track) {
      overflow: hidden;
    }
    .lbl {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    @media (max-width: 1100px) {
      sw-segmented {
        --sw-seg-h: 44px;
        --sw-seg-key-min-w: 44px;
      }
    }
  `;L([b()],P.prototype,"stationId",2);L([b()],P.prototype,"stationName",2);L([b({attribute:!1})],P.prototype,"media",2);L([b()],P.prototype,"poster",2);L([b({type:Boolean})],P.prototype,"live",2);L([b()],P.prototype,"classicHref",2);L([b()],P.prototype,"classicLabel",2);L([b({type:Boolean})],P.prototype,"talkHere",2);L([u()],P.prototype,"profile",2);L([u()],P.prototype,"choice",2);L([rs("sw-live-player")],P.prototype,"player",2);P=L([N("wk-station-live")],P);const ba=45e3,$a=12e4;function ka(e){const t=e instanceof U?Number(e.body?.details?.retry_after_s):NaN;return Number.isFinite(t)&&t>=0?Math.ceil(t*1e3):ei}function ot(e,t=O()){return cs(e)!=="unknown"?{tone:"err",text:De(e),unknown:!1}:{tone:"warn",text:t.call.unknown,unknown:!0}}function Wt(e){const t=e?.release;return t===null||typeof t!="object"||Array.isArray(t)?"accepted":hs({accepted:!0,...t})}function ya(e,t,s=O()){const i={completed:s.door.completedAt,accepted:s.door.sentAt,received:s.door.receivedAt,relay_not_restored:s.door.notRestoredAt};return p(i[Wt(e)],{at:t})}const xa=e=>{const t=Wt(e);return t==="relay_not_restored"?"warn":t==="received"?"info":"ok"};function _a(e,t=O()){const s={answer:t.call.answer,reject:t.call.reject,hangUp:t.call.hangUp},i=p(t.call.sent,{label:s[e.command]??e.command,ack:e.acknowledged===!0?t.call.ack:t.call.noAck});if(e.observation==="unavailable"||!e.observed_state)return`${i} · ${t.call.stateUnread}`;const a=ne(e.observed_state,t);return`${i} · ${p(e.observation==="unchanged"?t.call.stateUnchanged:t.call.state,{state:a})}`}const za=["started","generating","speaking","completed","closed"],rt=e=>za.indexOf(e.state);class me{constructor(t){this.deps=t,this.confirm=null,this.releasing=new Set,this.held={},this.results={},this.callBusy=new Set,this.armed=null,this.tts={},this.armTimer=0,this.holdTimer=0}dispose(){this.deps.cancel(this.armTimer),this.deps.cancel(this.holdTimer)}static key(t,s){return`${t}/${s}`}isHeld(t){return(this.held[t]??0)>this.deps.now()}setResult(t,s,i){this.results={...this.results,[t]:{tone:s,text:i,at:this.deps.now()}},this.deps.changed()}prune(){const t=this.deps.now(),s=Object.entries(this.results).filter(([,i])=>t-i.at<(i.tone==="warn"?$a:ba));s.length!==Object.keys(this.results).length&&(this.results=Object.fromEntries(s),this.deps.changed())}clearResult(t){if(!(t in this.results))return;const s={...this.results};delete s[t],this.results=s,this.deps.changed()}askRelease(t,s){const i=me.key(t,s);return!this.deps.live()||this.releasing.has(i)||this.isHeld(i)?!1:(this.confirm={stationId:t,lock:s},this.deps.changed(),!0)}cancelRelease(){this.confirm&&(this.confirm=null,this.deps.changed())}async confirmRelease(){const t=this.confirm;if(!t)return;const s=me.key(t.stationId,t.lock);if(!(!this.deps.live()||this.releasing.has(s)||this.isHeld(s))){this.releasing=new Set([...this.releasing,s]),this.deps.changed();try{const i=await this.deps.release(t.stationId,t.lock);this.setResult(t.stationId,xa(i),ya(i,this.deps.stamp()))}catch(i){const a=ot(i);this.setResult(t.stationId,a.tone,a.unknown?O().door.unknown:a.text),(a.unknown||i instanceof U&&i.code==="intercom_release_in_progress")&&this.hold(s,ka(i))}finally{const i=new Set(this.releasing);i.delete(s),this.releasing=i,this.confirm===t&&(this.confirm=null),this.deps.changed()}}}hold(t,s){const i=this.deps.now()+s;this.held={...this.held,[t]:Math.max(this.held[t]??0,i)},this.deps.cancel(this.holdTimer);const a=Object.values(this.held).filter(n=>n>this.deps.now());a.length&&(this.holdTimer=this.deps.after(()=>{this.held={...this.held},this.deps.changed()},Math.min(...a)-this.deps.now()+50)),this.deps.changed()}tapCall(t,s,i=1){const a=this.deps.station(t);if(!a||this.callBusy.has(t)||!this.deps.live()||i>1)return;const n=this.armed;if(n&&n.id===t&&n.command===s&&n.callState===a.call_state){if(this.deps.tick()-n.at<Qs)return;this.deps.cancel(this.armTimer),this.armed=null,this.deps.changed(),this.sendCall(t,s);return}this.deps.cancel(this.armTimer),this.armed={id:t,command:s,at:this.deps.tick(),callState:a.call_state},this.armTimer=this.deps.after(()=>{this.armed=null,this.deps.changed()},Xs),this.deps.changed()}dropStaleArm(){const t=this.armed;if(!t)return;const s=this.deps.station(t.id);(!this.deps.live()||!s||!s.online||s.call_state!==t.callState)&&(this.deps.cancel(this.armTimer),this.armed=null,this.deps.changed())}async sendCall(t,s){this.callBusy=new Set([...this.callBusy,t]),this.deps.changed();try{const i=await this.deps.signal(t,s);i.call&&this.setResult(t,i.call.acknowledged===!0?"ok":"warn",_a(i.call))}catch(i){const a=ot(i);this.setResult(t,a.tone,a.text)}finally{const i=new Set(this.callBusy);i.delete(t),this.callBusy=i,this.deps.changed(),this.deps.refetch()}}noteTts(t){const s=this.tts[t.station_id];s&&s.at>=t.at&&rt(s)>rt(t)||(this.tts={...this.tts,[t.station_id]:t},this.deps.changed())}}const Sa=W`
  :host {
    display: block;
    --wk-hit: var(--sw-touch-desktop, 44px);
  }
  @media (max-width: 1100px) {
    :host {
      --wk-hit: 44px;
    }
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sw-s-2) var(--sw-s-3);
  }
  .search {
    flex: 1 1 220px;
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    max-inline-size: 420px;
    padding-inline: var(--sw-s-3);
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface);
    color: var(--sw-text-3);
  }
  .search:focus-within {
    border-color: var(--sw-accent);
    box-shadow: 0 0 0 3px var(--sw-accent-soft);
  }
  .search input {
    flex: 1;
    min-inline-size: 0;
    min-block-size: var(--wk-hit);
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--sw-text);
    font: inherit;
    font-size: var(--sw-fs-base);
  }
  .lbl {
    min-inline-size: 0;
  }
  .layout {
    display: grid;
    grid-template-columns: var(--wk-tree, 236px) minmax(0, 1fr);
    gap: var(--sw-s-4);
    align-items: start;
  }
  .layout.no-tree {
    grid-template-columns: minmax(0, 1fr);
  }
  .treecol {
    position: sticky;
    inset-block-start: var(--sw-s-3);
  }
  .main {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    min-inline-size: 0;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sw-s-2);
  }
  .chip {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-block-size: var(--wk-hit);
    padding-inline: var(--sw-s-4);
    border: 1px solid transparent;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface);
    color: var(--sw-text);
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    white-space: nowrap;
    cursor: pointer;
    /* R5-SECURITY: a raised key (shadow 1), sinks on pointer-down; the active one a filled accent field */
    box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: background var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  @media (hover: hover) and (pointer: fine) {
    .chip:hover {
      background: var(--sw-surface-2);
    }
  }
  .chip:active,
  .rowmain:active,
  .open:active ~ .scrim {
    transform: scale(var(--sw-press-scale));
  }
  .chip[aria-pressed='true'] {
    background: var(--sw-accent);
    color: var(--sw-text-inverse);
    font-weight: var(--sw-fw-bold);
  }
  .chip.places {
    display: none;
  }
  .chip:focus-visible,
  .rowmain:focus-visible,
  .open:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .strip {
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-md);
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-warning) 40%, transparent);
  }
  /* R5-SECURITY: the badges of the cards, rows and the drawer are fields - 12.5/700 on 22 px */
  sw-badge {
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-bold);
    line-height: 18px;
    padding-block: 2px;
  }
  .strip .dot {
    flex: none;
    inline-size: 9px;
    block-size: 9px;
    border-radius: 50%;
    background: var(--sw-warning);
    animation: wk-blink 1.2s ease-in-out infinite;
  }
  .strip .sp {
    flex: 1;
  }

  /* ---- cards ---- */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
    gap: var(--sw-s-4);
  }
  .card {
    min-inline-size: 0;
  }
  /* the ring is the ONLY layer of the shadow: a skin may set --sw-shadow-N to "none" (Tesla does), and "none" inside a shadow list
     makes the whole declaration invalid - the ring would vanish exactly where the screen needs it */
  .card.ringing {
    box-shadow: 0 0 0 2px var(--sw-warning);
    animation: wk-ring 1.6s ease-in-out infinite;
  }
  .media {
    position: relative;
    /* STATION-LIVE-TOGGLE-2770: the picture's layers (the still, the live picture, the name, the cover button, the card's own key)
       stack inside the picture, never over the toolbar or a drawer */
    isolation: isolate;
    aspect-ratio: 16 / 8;
    overflow: hidden;
    background: var(--sw-surface-3);
  }
  .media img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    display: block;
  }
  .media.off img {
    filter: grayscale(1) brightness(0.7);
  }
  /* STATION-LIVE-TOGGLE-2770: the first picture on its way - a calm shimmer and a word, never an empty box with a "still" tag */
  .media.loading {
    background: linear-gradient(100deg, var(--sw-surface-3) 30%, var(--sw-surface-2) 50%, var(--sw-surface-3) 70%) 0 0 / 200% 100%;
    animation: wk-shimmer 1.6s linear infinite;
  }
  .media.loading img {
    opacity: 0;
  }
  .loadword {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding-block-end: calc(var(--sw-s-8) + var(--sw-s-1));
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
    pointer-events: none;
  }
  @keyframes wk-shimmer {
    to {
      background-position: -200% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .media.loading {
      animation: none;
    }
  }
  /* the card's own picture / live key sits in the bottom end corner: the name keeps clear of it */
  .media.has-key .scrim {
    padding-inline-end: calc(var(--sw-s-10) + var(--sw-s-3));
  }
  /* while live the player's own small status dot sits in the bottom start corner: the name stands above it */
  .media[data-picture-show='live'] .scrim {
    padding-block-end: var(--sw-s-6);
  }
  /* STATION-LIVE-TOGGLE-2770: the common picture / live choice of the toolbar, and why it is off */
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
  .none {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    align-content: center;
    gap: var(--sw-s-1);
    padding-block-end: calc(var(--sw-s-8) + var(--sw-s-1));
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  .open {
    position: absolute;
    inset: 0;
    z-index: 1;
    padding: 0;
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  .scrim {
    position: absolute;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 2;
    display: flex;
    align-items: baseline;
    gap: var(--sw-s-3);
    padding: 26px 14px 10px;
    background: linear-gradient(180deg, transparent, var(--sw-video-scrim-strong));
    color: var(--sw-on-video);
    pointer-events: none;
  }
  .scrim .name {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    /* R5-SECURITY: the station's name is the card's display line - 20/800 */
    font-size: var(--sw-fs-2xl);
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .scrim .place {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-on-video-2);
  }
  .stamp {
    position: absolute;
    z-index: 2;
    inset-block-start: 10px;
    inset-inline-start: 10px;
    padding: 2px 7px;
    border-radius: var(--sw-r-2xs);
    background: var(--sw-video-scrim);
    color: var(--sw-on-video);
    font-family: var(--sw-font-mono);
    font-size: var(--sw-fs-2xs);
    pointer-events: none;
  }
  .stamp bdi {
    direction: ltr;
    unicode-bidi: isolate;
  }
  .callbadge {
    position: absolute;
    z-index: 2;
    inset-block-start: 10px;
    inset-inline-end: 10px;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    padding: var(--sw-s-1) var(--sw-s-3);
    border: 2px solid var(--sw-warning);
    border-radius: var(--sw-r-pill);
    background: var(--sw-on-image-bg);
    color: var(--sw-text);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    box-shadow: var(--sw-shadow-2);
    pointer-events: none;
  }
  .callbadge.in_call,
  .callbadge.ending {
    border-color: var(--sw-accent);
  }
  .callbadge sw-icon,
  .callbadge .ic {
    display: inline-flex;
    color: var(--sw-warning);
  }
  .callbadge.in_call sw-icon,
  .callbadge.in_call .ic,
  .callbadge.ending sw-icon,
  .callbadge.ending .ic {
    color: var(--sw-accent);
  }
  .cb {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    padding: var(--sw-s-3) var(--sw-s-4);
  }
  .hd {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sw-s-3);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  .callrow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sw-s-2);
    min-block-size: var(--wk-hit);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface-2);
  }
  .callrow.ringing {
    background: var(--sw-warning-soft);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-warning) 40%, transparent);
  }
  .callrow.in_call,
  .callrow.ending {
    background: var(--sw-accent-soft);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-accent) 35%, transparent);
  }
  .callrow.big {
    padding-block: var(--sw-s-3);
  }
  .cs {
    flex: 1 1 auto;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-inline-size: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    white-space: nowrap;
  }
  .callrow.big .cs {
    font-size: var(--sw-fs-xl);
    font-weight: 800;
  }
  /* the controls of a call row move together: when the row is narrow they take their own line, side by side */
  .ctl {
    flex: 1 1 auto;
    display: flex;
    justify-content: flex-end;
    gap: var(--sw-s-2);
  }
  .ctl > * {
    flex: 1 1 0;
  }
  .callrow.ringing .cs {
    color: var(--sw-warning-text);
  }
  .callrow.in_call .cs,
  .callrow.ending .cs {
    color: var(--sw-accent-text);
  }
  .cs.muted {
    color: var(--sw-text-3);
    font-weight: var(--sw-fw-regular);
  }
  /* WISKEY-TALK-DIAL-2382 (owner 03.11, Q2): the dial is Arx's talk; the classic panel is a small secondary link under it, at the end */
  .dialnative {
    display: grid;
    gap: var(--sw-s-1);
    min-inline-size: 0;
  }
  .dialnative > wk-action-button {
    justify-self: end;
  }
  /* WISKEY-TALK-DIAL-2382: why the drawer cannot dial from this screen - one sentence that wraps (never cut), the classic panel beside it */
  .cs.dialwhy {
    flex: 1 1 14em;
    white-space: normal;
    font-size: var(--sw-fs-sm);
    line-height: 1.4;
  }
  .dur {
    font-family: var(--sw-font-mono);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-medium);
    color: var(--sw-text-3);
    direction: ltr;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-2);
  }
  .acts .grow {
    flex: 1 1 auto;
  }
  .result {
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-sm);
    font-size: var(--sw-fs-sm);
    line-height: 1.4;
  }
  .result.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  /* review 2630 L3: a release that was only received - neutral, never the success colour */
  .result.info {
    background: var(--sw-surface-2);
    color: var(--sw-text-2);
  }
  .result.warn {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .result.err {
    background: var(--sw-danger-soft);
    color: var(--sw-danger-text);
  }
  /* in the drawer the outcome sticks to the top of the scrolling body, over a solid backing (the soft tones are translucent) */
  .result.sticky {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
    background-color: var(--sw-surface-solid);
    box-shadow: var(--sw-shadow-1);
  }
  .result.sticky.ok {
    background-image: linear-gradient(var(--sw-success-soft), var(--sw-success-soft));
  }
  .result.sticky.warn {
    background-image: linear-gradient(var(--sw-warning-soft), var(--sw-warning-soft));
  }
  .result.sticky.err {
    background-image: linear-gradient(var(--sw-danger-soft), var(--sw-danger-soft));
  }
  .tech {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sw-s-3);
    padding-block-start: var(--sw-s-3);
    border-block-start: 1px solid var(--sw-border);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  .tech .sp {
    flex: 1;
  }
  code,
  .ltr {
    font-family: var(--sw-font-mono);
    direction: ltr;
    unicode-bidi: isolate;
  }

  /* ---- list rows ---- */
  .rows {
    display: flex;
    flex-direction: column;
  }
  /* a row is two groups: the station (opens the drawer) and its side - call pill, "seen", actions, chevron. When the row is
     narrow the side takes its own line below the station, whole, instead of squeezing the station's name away. */
  .row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sw-s-2) var(--sw-s-3);
    padding: var(--sw-s-2) var(--sw-s-3);
    border-block-start: 1px solid var(--sw-border);
  }
  .row:first-child {
    border-block-start: 0;
  }
  .rowside {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sw-s-2) var(--sw-s-3);
    margin-inline-start: auto;
  }
  .rowmain {
    flex: 1 1 220px;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    min-inline-size: min(220px, 100%);
    min-block-size: var(--wk-hit);
    padding: 0;
    border: 0;
    border-radius: var(--sw-r-sm);
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .thumb {
    flex: none;
    inline-size: 64px;
    block-size: 40px;
    border-radius: var(--sw-r-xs);
    overflow: hidden;
    background: var(--sw-surface-3);
    display: grid;
    place-items: center;
    color: var(--sw-text-3);
  }
  .thumb img {
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    display: block;
  }
  .thumb.off img {
    filter: grayscale(1) brightness(0.7);
  }
  .rowtext {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-inline-size: 0;
  }
  .rowtext .t {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    font-weight: var(--sw-fw-bold);
    font-size: var(--sw-fs-md);
    color: var(--sw-heading, var(--sw-text));
  }
  .row[data-status='ringing'] {
    background: var(--sw-warning-soft);
  }
  .rowtext .t b {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .rowtext .s {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sdot {
    flex: none;
    inline-size: 9px;
    block-size: 9px;
    border-radius: 50%;
    background: var(--sw-live);
  }
  .sdot.off {
    background: var(--sw-offline);
  }
  .seen {
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
    white-space: nowrap;
  }
  .rowacts {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
  }
  .pillcall {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    padding: 2px var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    white-space: nowrap;
  }
  .pillcall.in_call,
  .pillcall.ending {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }

  /* ---- the drawer ---- */
  .live {
    position: relative;
    flex: none;
    aspect-ratio: 16 / 9;
    border-radius: var(--sw-r-md);
    overflow: hidden;
    background: var(--sw-surface-3);
  }
  .live img {
    position: absolute;
    inset: 0;
    inline-size: 100%;
    block-size: 100%;
    object-fit: cover;
    filter: saturate(0.7) brightness(0.85);
  }
  .live.off img {
    filter: grayscale(1) brightness(0.6);
  }
  .live .ov {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    align-content: center;
    gap: var(--sw-s-3);
    background: linear-gradient(180deg, transparent, var(--sw-video-scrim));
    color: var(--sw-on-video);
    text-align: center;
  }
  .live .ov .t {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    font-size: var(--sw-fs-base);
    font-weight: var(--sw-fw-semibold);
  }
  .live .none {
    padding-block-end: 0;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-3);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
  }
  /* CR-036 S12 / WXSCH: the quiet ways on from a station - its entry log, the schedules of its doors */
  .evlink {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: var(--sw-s-2);
  }
  .dsec {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    flex: none;
    padding: var(--sw-s-4);
    border: 1px solid transparent;
    border-radius: var(--sw-r-lg);
    background: var(--sw-surface-2);
  }
  /* R5-SECURITY: the drawer's sections are wells; their headings 14.5/700 in the heading ink; the door name 15/700 */
  .dsec h4 {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    margin: 0;
    color: var(--sw-heading, var(--sw-text));
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
  }
  .doorrow {
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    min-block-size: var(--wk-hit);
  }
  .doorrow .dn {
    font-weight: var(--sw-fw-bold);
    font-size: var(--sw-fs-lg);
    color: var(--sw-heading, var(--sw-text));
  }
  .doorrow .ds {
    flex: 1;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-1);
    min-inline-size: 0;
    color: var(--sw-text-3);
    font-size: var(--sw-fs-sm);
  }
  .kv {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--sw-s-2) var(--sw-s-4);
    margin: 0;
    font-size: var(--sw-fs-sm);
  }
  .kv dt {
    color: var(--sw-text-3);
  }
  .kv dd {
    margin: 0;
    min-inline-size: 0;
    overflow-wrap: anywhere;
    font-variant-numeric: tabular-nums;
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text);
  }
  /* STATION-CAPS-2600: the station's capability chips (they wrap; never a scroll) */
  .capchips {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-1) var(--sw-s-2);
    margin-block-start: var(--sw-s-2);
  }
  .toggle {
    display: flex;
    align-items: center;
    gap: var(--sw-s-2);
    min-block-size: var(--wk-hit);
    padding-inline: var(--sw-s-1);
    border: 0;
    border-radius: var(--sw-r-sm);
    background: none;
    color: var(--sw-text-2);
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    text-align: start;
    cursor: pointer;
  }
  .toggle sw-icon {
    transition: transform var(--sw-t-fast) var(--sw-ease);
  }
  .toggle[aria-expanded='true'] sw-icon {
    transform: rotate(180deg);
  }
  .toggle:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .prog {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-1);
    padding-block: var(--sw-s-2);
    border-block-start: 1px solid var(--sw-border);
    font-size: var(--sw-fs-sm);
  }
  .prog:first-of-type {
    border-block-start: 0;
  }
  .prog .ph {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--sw-s-2);
    font-weight: var(--sw-fw-semibold);
  }
  .prog .line {
    color: var(--sw-text-2);
    font-variant-numeric: tabular-nums;
  }
  .muted {
    color: var(--sw-text-3);
  }
  .tbl {
    min-inline-size: 0;
  }
  .sentence {
    margin: 0;
    font-size: var(--sw-fs-md);
    line-height: 1.5;
  }

  /* WKWATER-POLISH-2331: one rhythm between the toolbar and the columns (they touched before) */
  [data-wk-stations] {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
    min-inline-size: 0;
  }
  /* a list row answers the pointer like the cards: a tone step under a fine pointer, the press scale on the station part */
  .rowmain {
    transition: transform var(--sw-t-press) var(--sw-ease-out);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .row {
    transition: background-color var(--sw-t-fast) var(--sw-ease);
  }
  @media (hover: hover) and (pointer: fine) {
    .row:not([data-status='ringing']):hover {
      background: var(--sw-surface-2);
    }
  }
  .card .tech {
    margin-block-start: auto;
  }

  @media (max-width: 1100px) {
    .layout {
      --wk-tree: 208px;
    }
  }
  /* WKWATER-POLISH-2331 (NOSCROLL-297, owner rule: a control screen fits the viewport on a desktop): above 1100 px the screen takes the
     shell's height; the title, the toolbar and the filter chips stay in place and the stations (cards, list or table) scroll inside their
     own box, the places tree inside its column. A short window keeps 240 px for the stations and lets the page scroll below that. On a
     tablet and a phone the page scrolls as before. */
  @media (min-width: 1101px) {
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
    }
    sw-page {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    [data-wk-stations][data-wk-state='ready'] {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    [data-wk-stations][data-wk-state='ready'] > .layout {
      flex: 1 1 auto;
      min-block-size: 240px;
      grid-template-rows: minmax(0, 1fr);
      align-items: stretch;
    }
    .treecol {
      position: static;
      max-block-size: 100%;
      min-block-size: 0;
      overflow-y: auto;
      scrollbar-width: thin;
      align-self: start;
    }
    .main {
      min-block-size: 0;
    }
    .main > .grid,
    .main > .rows-card,
    .main > sw-table {
      flex: 1 1 auto;
      min-block-size: 0;
      overflow-y: auto;
      scrollbar-width: thin;
    }
    /* the ringing card's pulse (5 px) and the cards' shadows stay inside the scrolling box: the box keeps that much room around them */
    /* NOSCROLL-1366-2437: the cards view is paged to what fits (the screen measures whole rows; the pager sits at the end of the chips
       row), so the box no longer scrolls; overflow stays a fallback for a window too short for one row */
    .chips .pager {
      margin-inline-start: auto;
    }
    .main > .grid {
      grid-auto-rows: max-content;
      align-content: start;
      margin: -6px;
      padding: 6px;
    }
  }
  @media (max-width: 767px) {
    .layout {
      grid-template-columns: minmax(0, 1fr);
    }
    .treecol {
      display: none;
    }
    .chip.places {
      display: inline-flex;
    }
    .chips {
      flex-wrap: nowrap;
      overflow-x: auto;
      scrollbar-width: none;
      padding-block-end: 2px;
    }
    .grid {
      grid-template-columns: minmax(0, 1fr);
    }
    .toolbar .lbl {
      display: none;
    }
    .search {
      flex-basis: 160px;
    }
    .seen {
      display: none;
    }
    /* WKWATER-POLISH-2331: on a phone the whole row opens the drawer; its chevron took a line of its own under a row's buttons */
    .rowside > sw-icon {
      display: none;
    }
  }
  @keyframes wk-ring {
    0%,
    100% {
      box-shadow: 0 0 0 2px var(--sw-warning);
    }
    50% {
      box-shadow: 0 0 0 5px color-mix(in srgb, var(--sw-warning) 35%, transparent);
    }
  }
  @keyframes wk-blink {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .card.ringing,
    .strip .dot {
      animation: none;
    }
  }
`,oe=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],K=e=>`access-control/stations/${encodeURIComponent(e)}`,Oa=15e3,re=()=>({confirmed:!0,client_request_id:kt(),expires_at:bt($t()+Oa)}),Ta=e=>be(`${K(e)}/door-tech`),Ca=(e,t)=>be(`${K(e)}/doors/${t}/hold`),Pa=(e,t,s,i)=>Z(`${K(e)}/doors/${t}/hold`,{...re(),revision:s,policy:i}),qa=(e,t,s)=>Z(`${K(e)}/doors/${t}/hold/delete`,{...re(),revision:s}),Ra=(e,t,s,i,a)=>Z(`${K(e)}/doors/${t}/program`,{...re(),revision:s,policy:i,enabled:a}),La=(e,t,s,i)=>Z(`${K(e)}/doors/${t}/program/${i}`,{...re(),revision:s});function Ea(e){return{action:e.action,door:e.door,expected:e.expected,...e.action==="set"?{new_code:e.newCode??""}:{},...e.expected?{current_code:e.currentCode??""}:{},compatibility:!!e.compatibility,confirm_text:e.confirmText}}const Aa=(e,t)=>Z(`${K(e)}/codes/${t.slot}`,{...re(),...Ea(t)});function Da(e,t){if(e instanceof U){const s=e.body?.details??{},i=String(s.outcome??""),a=i==="refused"?"refused":i==="not_sent"?"not_sent":i==="unknown"?"unknown":[403,404,409,415,422,429].includes(e.status)?"not_sent":"unknown",n=Number(s.retry_after_s),r=String(s.wiskey_code??"")||String(s.reason??"")||e.code||"";return{kind:t,status:a,code:r||null,retry_after_s:Number.isFinite(n)&&n>=0?n:null,data:null}}return{kind:t,status:"unknown",code:"network",retry_after_s:null,data:null}}async function ee(e,t){try{const s=await t();return{kind:e,status:s.status,code:s.partial,retry_after_s:null,data:s.data??null}}catch(s){return Da(s,e)}}function Ma(e){if(e.status!=="acknowledged"||!e.data)return;if(e.kind==="hold_delete")return e.data.deleted===!0?null:void 0;if(e.kind!=="hold_save")return;const t=e.data.draft;return t&&typeof t.revision=="number"&&t.policy?t:void 0}function Fa(e){if(!(e.kind!=="code_write"||e.status!=="acknowledged"||!e.data))return typeof e.data.configured=="boolean"?e.data.configured:void 0}function H(e,t){const s=Object.fromEntries(oe.map(i=>[i,(e?.weekly?.[i]??[]).filter(a=>!!a?.start&&!!a?.end).map(a=>({start:a.start,end:a.end}))]));return{timezone:e?.timezone||t,name:e?.name??"",weekly:s,holidays:(e?.holidays??[]).filter(i=>!!i.start&&!!i.end).map(i=>({name:i.name??"",start:i.start,end:i.end,periods:(i.periods??[]).map(a=>({start:a.start,end:a.end}))}))}}const Ia=(e,t="")=>H({timezone:e,name:t,weekly:{},holidays:[]},e),Na=/^(?:[01]\d|2[0-3]):[0-5]\d$/,pe=(e,t=!1)=>Na.test(e)?Number(e.slice(0,2))*60+Number(e.slice(3)):t&&e==="24:00"?1440:null;function lt(e,t){if(e.length>8)return[{field:t,key:"tooMany"}];const s=[];if(e.forEach((a,n)=>{const r=pe(a.start),c=pe(a.end,!0);r===null||c===null?s.push({field:`${t}.${n}`,key:"time"}):r>=c&&s.push({field:`${t}.${n}`,key:"order"})}),s.length)return s;const i=[...e].sort((a,n)=>a.start.localeCompare(n.start));for(let a=1;a<i.length;a++)if((pe(i[a-1].end,!0)??0)>(pe(i[a].start)??0))return[{field:t,key:"overlap"}];return[]}function dt(e){const t=[],s=e.name.trim();(!s||s.length>32)&&t.push({field:"name",key:"name"}),(!e.timezone||e.timezone.length>64)&&t.push({field:"timezone",key:"zone"});for(const n of oe)t.push(...lt(e.weekly[n]??[],`weekly.${n}`));e.holidays.length>64&&t.push({field:"holidays",key:"tooMany"});const i=/^\d{4}-\d{2}-\d{2}$/;e.holidays.forEach((n,r)=>{(!n.name.trim()||n.name.trim().length>32)&&t.push({field:`holidays.${r}.name`,key:"name"}),!i.test(n.start)||!i.test(n.end)?t.push({field:`holidays.${r}`,key:"date"}):n.start>n.end&&t.push({field:`holidays.${r}`,key:"dateOrder"}),t.push(...lt(n.periods,`holidays.${r}.periods`))});const a=e.holidays.filter(n=>i.test(n.start)&&i.test(n.end)).sort((n,r)=>n.start.localeCompare(r.start));for(let n=1;n<a.length;n++)a[n-1].end>=a[n].start&&t.push({field:"holidays",key:"dateOverlap"});return t}function ct(e){const t=s=>[...s].map(i=>({start:i.start,end:i.end})).sort((i,a)=>i.start.localeCompare(a.start));return{timezone:e.timezone,name:e.name.trim(),weekly:Object.fromEntries(oe.map(s=>[s,t(e.weekly[s]??[])])),holidays:e.holidays.map(s=>({name:s.name.trim(),start:s.start,end:s.end,periods:t(s.periods)})).sort((s,i)=>s.start.localeCompare(i.start))}}function ht(e,t){return e?oe.filter(s=>(e.weekly[s]??[]).length).map(s=>`${t.days[s]} ⁦${(e.weekly[s]??[]).map(i=>`${i.start}–${i.end}`).join(", ")}⁩`):[]}const ut=/^\d{4,16}$/;function Ha(e){if(e.action==="set"){if(!ut.test(e.newCode))return"newCode";if(e.newCode!==e.repeatCode)return"repeat"}return e.expected&&!ut.test(e.currentCode)?"currentCode":(e.template!==void 0&&e.slot!==void 0?zi(e.template,e.typed,{slot:e.slot}):e.typed.trim()===e.phrase)?null:"typed"}const ja=(e,t)=>p(e,{slot:t}),Ba=(e,t)=>Si(e,{slot:t});function Wa(e,t){return e?t.reasons[e]??(e.startsWith("schedule_")?t.reasons.schedule_invalid:yt(e)):""}function pt(e,t){const s=Wa(e.code,t);switch(e.status){case"sending":return t.status.sending;case"sent":return t.status.sent;case"acknowledged":return t.status.acknowledged;case"partial":return t.status.partial;case"refused":return p(t.status.refused,{reason:s||t.reasons.unknown_reason});case"not_sent":return s?p(t.status.notSentWhy,{reason:s}):t.status.notSent;default:return s&&e.code!=="network"?p(t.status.unknownWhy,{reason:s}):t.status.unknown}}function wt(e){return e==="acknowledged"?"ok":e==="refused"||e==="not_sent"?"err":e==="sending"||e==="sent"?"busy":"warn"}const Ut={title:"שינויים טכניים",open:"ניהול טכני של הדלתות",heading:"ניהול טכני · {name}",sub:"שינויים בהגדרות הדלתות של העמדה. כל שינוי דורש אישור ונרשם ביומן.",loading:"טוען…",unavailable:"לא ניתן לטעון את הנתונים כרגע.",retry:"נסה שוב",close:"סגירה",notAllowed:"שינויים טכניים בדלתות של העמדה הזו מותרים למנהלי מערכת בלבד.",offline:"העמדה אינה מחוברת: אפשר לשמור לוחות זמנים ולהשהות תוכניות, אבל לא להחיל תוכנית או לשנות קוד.",unsupported:"הגרסה המותקנת של מערכת האינטרקום אינה מציעה את הפעולה הזו.",noDoors:"לעמדה אין דלתות מנוהלות.",tabs:{hold:"לוחות החזקה",codes:"קודים ציבוריים",programs:"תוכניות",history:"יומן"},door:"דלת {n}",days:{Sunday:"א׳",Monday:"ב׳",Tuesday:"ג׳",Wednesday:"ד׳",Thursday:"ה׳",Friday:"ו׳",Saturday:"ש׳"},dayNames:{Sunday:"ראשון",Monday:"שני",Tuesday:"שלישי",Wednesday:"רביעי",Thursday:"חמישי",Friday:"שישי",Saturday:"שבת"},hold:{none:"אין לוח החזקה",draftNote:"לוח החזקה הוא טיוטה: הוא לא פותח את הדלת עד שמחילים אותו כתוכנית.",add:"הוספה",edit:"עריכה",remove:"מחיקה",holidays:"תאריכים מיוחדים: {n}",noHours:"סגור כל השבוע"},editor:{titleNew:"לוח החזקה חדש · {door}",titleEdit:"עריכת לוח החזקה · {door}",name:"שם",zone:"אזור זמן",week:"שעות פתיחה בשבוע",closed:"סגור",addPeriod:"הוספת טווח",removePeriod:"הסרת הטווח",from:"מ־",to:"עד",holidays:"תאריכים מיוחדים",addHoliday:"הוספת תאריך",removeHoliday:"הסרת התאריך",holidayName:"שם",holidayStart:"מתאריך",holidayEnd:"עד תאריך",holidayClosed:"סגור כל היום",holidayOpen:"פתוח בשעות",save:"שמירה",cancel:"ביטול",problems:{name:"יש לתת שם (עד 32 תווים).",time:"שעה לא תקינה (HH:MM, סיום עד 24:00).",order:"שעת ההתחלה חייבת להיות לפני שעת הסיום.",overlap:"טווחי השעות חופפים.",tooMany:"יותר מדי טווחים.",date:"תאריך לא תקין.",dateOrder:"תאריך ההתחלה אחרי תאריך הסיום.",dateOverlap:"התאריכים המיוחדים חופפים.",zone:"אזור הזמן חסר."}},codes:{slot:"קוד {n}",set:"מוגדר",notSet:"לא מוגדר",unknown:"לא ידוע",never:"ערך של קוד אף פעם לא מוצג כאן - רק אם הוא מוגדר.",define:"הגדרה",replace:"החלפה",clear:"ניקוי",formSet:"הגדרת {slot}",formReplace:"החלפת {slot}",formClear:"ניקוי {slot}",door:"הדלת שהקוד פותח",newCode:"קוד חדש (4-16 ספרות)",repeat:"הקוד החדש שוב",current:"הקוד הנוכחי",currentHint:"העמדה מבקשת את הקוד הנוכחי כדי להחליף או לנקות אותו.",compatibility:"מצב תאימות (העמדה אינה מצהירה על תמיכה)",typed:"לאישור, הקלידו: {phrase}",send:"שליחה לעמדה",cancel:"ביטול",load:"קריאת מצב הקודים",problems:{newCode:"קוד חייב להכיל 4-16 ספרות.",repeat:"שני הקודים החדשים אינם זהים.",currentCode:"יש להזין את הקוד הנוכחי (4-16 ספרות).",typed:"הטקסט שהוקלד אינו תואם."},rate:"עד {n} שינויי קוד ב־{m} דקות."},programs:{none:"אין תוכנית",on:"מופעלת",paused:"מושהית",removing:"בהסרה",exec:{idle:"לא מחזיקה כרגע",opening:"שולחת החזקה",held_acknowledged:"החזקה אושרה (המצב הפיזי לא אומת)",restoring:"חוזרת לשליטה רגילה",unknown:"תוצאה לא ידועה"},apply:"החלה מלוח ההחזקה",resume:"הפעלה מחדש",pause:"השהיה",remove:"הסרה",needDraft:"כדי להחיל תוכנית שמרו קודם לוח החזקה לדלת.",pauseFirst:"כדי להחיל לוח חדש יש להשהות קודם את התוכנית."},confirm:{hold_save:{title:"לשמור את לוח ההחזקה?",one:'הלוח "{name}" יישמר כטיוטה ל{door} בעמדה {station}. הדלת לא תיפתח עד שתוחל תוכנית.'},hold_delete:{title:"למחוק את לוח ההחזקה?",one:"לוח ההחזקה של {door} בעמדה {station} יימחק."},program_apply:{title:"להחיל תוכנית החזקה?",one:'מעכשיו {door} בעמדה {station} תוחזק פתוחה אוטומטית בשעות של "{name}". המערכת תפעל לבד לפי הלוח.'},program_pause:{title:"להשהות את התוכנית?",one:"התוכנית של {door} בעמדה {station} תושהה, והדלת תתבקש לחזור לשליטה רגילה."},program_remove:{title:"להסיר את התוכנית?",one:"התוכנית של {door} בעמדה {station} תוסר, והדלת תתבקש לחזור לשליטה רגילה."},send:"אישור ושליחה",cancel:"ביטול"},status:{sending:"שולח…",sent:"נשלח, ממתין לתשובה",acknowledged:"בוצע ואושר",partial:"בוצע חלקית: התוכנית נשמרה, אך לא ברור אם הטיוטה הישנה נמחקה",refused:"WisKey סירב: {reason}",notSent:"לא נשלח",notSentWhy:"לא נשלח: {reason}",unknown:"נשלח, לא התקבלה תשובה ברורה - ייתכן שבוצע. טענו מחדש לפני שמנסים שוב",unknownWhy:"נשלח, לא התקבלה תשובה ברורה ({reason}) - ייתכן שבוצע. טענו מחדש לפני שמנסים שוב"},kinds:{hold_save:"שמירת לוח",hold_delete:"מחיקת לוח",code_write:"קוד ציבורי",program_save:"החלת תוכנית",program_action:"עדכון תוכנית"},historyEmpty:"אין עדיין שינויים טכניים בעמדה הזו.",historyCode:"{action} {slot}",codeActions:{set:"הגדרת",clear:"ניקוי"},programActions:{pause:"השהיה",remove:"הסרה"},reasons:{unauthorized:"אין הרשאה לפקודה הזו",forbidden:"אין הרשאה",reauth_required:"נדרש אימות מחדש לפעולות רגישות",screen_locked:"המסך נעול",approval_required:"נדרש אישור כפול",device_busy:"העמדה עסוקה בפקודה טכנית אחרת",revision_conflict:"הנתונים השתנו מאז שנטענו",hold_pause_before_edit:"יש להשהות את התוכנית קודם",schedule_limit:"הגעתם למספר המרבי של לוחות",operation_unsupported:"העמדה אינה תומכת בפעולה",unmanaged_lock:"הדלת אינה מנוהלת",station_retiring:"העמדה בהוצאה משימוש",station_unloaded:"העמדה נטענה מחדש באמצע הפעולה",invalid_fields:"פרמטרים לא תקינים",schedule_invalid:"לוח הזמנים אינו תקין",confirmation_required:"לא אושר",typed_confirmation_required:"הטקסט לאישור לא הוקלד נכון",expired:"הבקשה פגה לפני שנשלחה",intercom_duplicate_command:"כבר נשלח",intercom_station_offline:"העמדה אינה מחוברת",intercom_station_read_only:"העמדה מחוברת לקריאה בלבד",station_read_only:"העמדה מחוברת לקריאה בלבד",capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_station_not_found:"העמדה לא נמצאה",intercom_lock_unknown:"אין לעמדה דלת כזו",door_tech_invalid:"ערך לא תקין",door_tech_unsupported:"הגרסה המותקנת אינה מציעה את הפעולה",door_tech_cooldown:"נשלח לפני רגע",door_tech_code_rate_limited:"יותר מדי שינויי קוד בזמן קצר",door_tech_rate_limited:"יותר מדי שינויים בזמן קצר",door_tech_busy:"שינוי אחר בעמדה עדיין רץ",door_tech_code_not_set:"הקוד אינו מוגדר",relay_map_unreadable:"לא ניתן היה לקרוא את מיפוי הדלתות",explicit_deny:"ההרשאה נשללה בעמדה הזו",no_binding:"אין הרשאה",wall_account:"חשבון תצוגה",intercom_unavailable:"מערכת האינטרקום אינה זמינה",intercom_busy:"מערכת האינטרקום עסוקה",intercom_rate_limited:"הוגבל קצב",rate_limited:"הוגבל קצב",timeout:"אין תשובה בזמן",action_failed:"כשל לא מפורט",invalid_response:"תשובה לא צפויה",ambiguous_write:"העמדה לא אישרה בבירור",readback_mismatch:"הקריאה החוזרת לא תאמה",network:"אין חיבור לשרת",unknown_reason:"סיבה לא ידועה"}},Kt=xt("en","i18n/wiskey-door-tech","en");function S(){return zt(["en"])==="en"?Kt:Ut}_t("i18n/wiskey-door-tech",{he:Ut,en:Kt});var Ua=Object.defineProperty,Ka=Object.getOwnPropertyDescriptor,T=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ka(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&Ua(t,s,a),a};let _=class extends I{constructor(){super(...arguments),this.station=null,this.live=!0,this.open=!1,this.tab="hold",this.phase="idle",this.view=null,this.programs=null,this.holds={},this.zone="Asia/Jerusalem",this.codes=null,this.codesPhase="idle",this.editing=null,this.codeForm=null,this.pending=null,this.running=null,this.results={},this.queued=null,this.reread=null,this.seq=0,this.loadedFor=""}mayWrite(){return C("system.configure")||C("access.stations.manage")}willUpdate(e){e.has("station")&&this.station&&this.station.id!==this.loadedFor&&(this.loadedFor=this.station.id,this.reset()),this.hidden=!this.station||!this.mayWrite()}reset(){this.seq++,this.open=!1,this.view=null,this.programs=null,this.holds={},this.codes=null,this.codesPhase="idle",this.phase="idle",this.editing=null,this.codeForm=null,this.pending=null,this.running=null,this.results={},this.queued=null,this.reread=null}doors(){return(this.view?.locks??this.station?.locks.map(e=>({door:e.physical_index,name:e.name??null}))??[]).map(e=>e.door)}doorName(e){const t=S();return this.view?.locks.find(i=>i.door===e)?.name?.trim()||p(t.door,{n:e})}async openDialog(){this.open=!0,this.tab="hold",this.queued=null,await this.load()}async load(){const e=this.station;if(!e)return;const t=++this.seq;this.phase="loading";try{const s=await Ta(e.id);if(t!==this.seq)return;if(this.view=s,!s.allowed){this.phase="ready";return}const[i,...a]=await Promise.all([qt(e.id),...s.locks.map(n=>Ca(e.id,n.door))]);if(t!==this.seq)return;this.programs=i.programs,this.zone=i.programs?.timezone||a.find(n=>n.hold?.timezone)?.hold?.timezone||this.zone,this.holds=Object.fromEntries(s.locks.map((n,r)=>[n.door,a[r]?.hold?.draft??null])),this.phase="ready"}catch{t===this.seq&&(this.phase="error")}}async loadCodes(){const e=this.station;if(!e)return;const t=this.seq;this.codesPhase="loading";try{const s=await Rt(e.id);if(t!==this.seq)return;this.codes=s.codes,this.codesPhase=s.codes?"ready":"error"}catch{t===this.seq&&(this.codesPhase="error")}}pick(e){this.tab=e,this.pending=null,this.queued=null,e==="codes"&&this.codesPhase==="idle"&&this.loadCodes()}ask(e){this.pending=e,this.updateComplete.then(()=>{const t=this.renderRoot.querySelector("[data-wk-dt-confirm]");t?.scrollIntoView({block:"nearest"}),t?.querySelector("[data-wk-dt-send]")?.focus()})}async send(){const e=this.pending;!e||this.running||(this.pending=null,await this.execute(e.key,e.kind,e.send))}async execute(e,t,s){const i=this.station?.id;this.running=e,this.results={...this.results,[e]:{kind:t,status:"sending",code:null,retry_after_s:null,data:null}};const a=await s();if(this.station?.id!==i)return;this.running=null,this.results={...this.results,[e]:a},this.applyAnswer(e,a),this.dispatchEvent(new CustomEvent("door-tech-changed",{detail:a,bubbles:!0,composed:!0}));const n=(async()=>{await this.load(),e.startsWith("code:")&&await this.loadCodes()})();this.reread=n,await n,this.reread===n&&(this.reread=null)}applyAnswer(e,t){const s=Number(e.slice(e.indexOf(":")+1));t.kind==="hold_save"&&t.status==="acknowledged"&&(this.editing=null);const i=Ma(t);i!==void 0&&(this.holds={...this.holds,[s]:i});const a=Fa(t);a!==void 0&&this.codes&&(this.codes={...this.codes,slots:this.codes.slots.map(n=>n.slot===s?{...n,configured:a}:n)})}afterRead(e,t){const s=this.reread;if(!s){t();return}const i=this.station?.id;this.queued=e,s.then(()=>{this.queued===e&&(this.queued=null,!(this.station?.id!==i||!this.open||this.running)&&t())})}programOf(e){return this.programs?.programs.find(t=>t.door===e)??null}editHold(e){const t=this.holds[e]??null;t&&t.revision===null||(this.editing={door:e,revision:t?.revision??0,body:t?.policy?H(t.policy,this.zone):Ia(this.zone)})}applyProgram(e){const t=this.programOf(e),s=this.holds[e]??null;s?.policy&&(!t||!t.enabled&&!t.removing)&&this.askProgramSave(e,H(s.policy,this.zone),t?.revision??0)}resumeProgram(e){const t=this.programOf(e);t&&!t.enabled&&!t.removing&&t.policy&&t.revision!==null&&this.askProgramSave(e,H(t.policy,this.zone),t.revision)}programStep(e,t){const s=this.programOf(e);s&&!s.removing&&(t==="remove"||s.enabled)&&this.askProgramAction(s,t)}openCodeForm(e,t){const s=this.codes?.slots.find(i=>i.slot===e);!s||s.configured===null||this.codeForm||t==="clear"&&!s.configured||(this.codeForm={slot:e,action:t,expected:t==="clear"||s.configured===!0,door:this.doors()[0]??1,compatibility:!1})}stationName(){return this.station?.name??""}askHoldSave(){const e=this.editing,t=this.station;if(!e||!t||dt(e.body).length)return;const s=S(),i=ct(e.body),a=e.door,n=e.revision;this.ask({key:`hold:${a}`,kind:"hold_save",title:s.confirm.hold_save.title,sentence:p(s.confirm.hold_save.one,{name:i.name,door:this.doorName(a),station:this.stationName()}),send:()=>ee("hold_save",()=>Pa(t.id,a,n,i))})}askHoldDelete(e){const t=this.station,s=this.holds[e];if(!t||!s||s.revision===null)return;const i=S(),a=s.revision;this.ask({key:`hold:${e}`,kind:"hold_delete",title:i.confirm.hold_delete.title,sentence:p(i.confirm.hold_delete.one,{door:this.doorName(e),station:this.stationName()}),send:()=>ee("hold_delete",()=>qa(t.id,e,a))})}askProgramSave(e,t,s){const i=this.station;if(!i)return;const a=S();this.ask({key:`program:${e}`,kind:"program_save",title:a.confirm.program_apply.title,sentence:p(a.confirm.program_apply.one,{name:t.name,door:this.doorName(e),station:this.stationName()}),send:()=>ee("program_save",()=>Ra(i.id,e,s,ct(t),!0))})}askProgramAction(e,t){const s=this.station;if(!s||e.door===null||e.revision===null)return;const i=S(),a=t==="pause"?i.confirm.program_pause:i.confirm.program_remove,n=e.door,r=e.revision;this.ask({key:`program:${n}`,kind:"program_action",title:a.title,sentence:p(a.one,{door:this.doorName(n),station:this.stationName()}),send:()=>ee("program_action",()=>La(s.id,n,r,t))})}async sendCode(e){e.preventDefault();const t=this.codeForm,s=this.station,i=this.view;if(!t||!s||!i||this.running)return;const a=this.renderRoot,n=f=>a.querySelector(`[data-wk-dt-code-field="${f}"]`)?.value??"",r={action:t.action,expected:t.expected,newCode:n("new"),repeatCode:n("repeat"),currentCode:n("current"),typed:n("typed"),phrase:ja(i.confirm_phrase,t.slot),template:i.confirm_phrase,slot:t.slot},c=Ha(r),d=a.querySelector("[data-wk-dt-code-problem]");if(c){d&&(d.textContent=S().codes.problems[c]);return}const h={slot:t.slot,action:t.action,door:t.door,expected:t.expected,newCode:r.newCode,currentCode:r.currentCode,compatibility:t.compatibility,confirmText:r.typed};a.querySelectorAll("[data-wk-dt-code-field]").forEach(f=>f.value=""),r.newCode=r.repeatCode=r.currentCode="",this.codeForm=null,await this.execute(`code:${t.slot}`,"code_write",()=>ee("code_write",()=>Aa(s.id,h)))}render(){const e=this.station;if(!e||!this.mayWrite())return l;const t=S();return o`<div class="row" data-wk-dt=${e.id}>
        <span class="t"><sw-icon name="wrench" size=${14}></sw-icon>${t.title}</span>
        <wk-action-button icon="door" data-wk-dt-open @click=${()=>void this.openDialog()}>${t.open}</wk-action-button>
      </div>
      ${this.open?this.renderDialog(e):l}`}renderDialog(e){const t=S();return o`<sw-dialog
      open
      xl
      heading=${p(t.heading,{name:e.name})}
      ?locked=${!!this.running}
      data-wk-dt-dialog
      data-wk-dt-state=${this.phase}
      @close=${s=>{s.target===s.currentTarget&&(this.open=!1,this.pending=null,this.editing=null,this.codeForm=null,this.queued=null)}}
    >
      <p class="sub">${t.sub}</p>
      ${this.renderBody()}
      <div slot="footer"><wk-action-button data-wk-dt-close ?disabled=${!!this.running} @click=${()=>this.open=!1}>${t.close}</wk-action-button></div>
    </sw-dialog>`}renderBody(){const e=S();if(this.phase==="loading"&&!this.view)return o`<p class="note" role="status">${e.loading}</p>`;if(this.phase==="error"&&!this.view)return o`<p class="note" role="status" data-wk-dt-error>${e.unavailable} <wk-action-button tone="quiet" @click=${()=>void this.load()}>${e.retry}</wk-action-button></p>`;const t=this.view;if(!t)return l;if(!t.allowed)return o`<p class="note warn" data-wk-dt-not-allowed>${e.notAllowed}</p>`;if(!t.locks.length)return o`<p class="note" data-wk-dt-no-doors>${e.noDoors}</p>`;const s=["hold","programs","codes","history"];return o`${t.online===!1?o`<p class="note warn" data-wk-dt-offline>${e.offline}</p>`:l}
      <div class="tabs" role="tablist" aria-label=${e.title}>
        ${s.map(i=>o`<button type="button" role="tab" aria-selected=${String(this.tab===i)} data-wk-dt-tab=${i} @click=${()=>this.pick(i)}>${e.tabs[i]}</button>`)}
      </div>
      <div role="tabpanel" data-wk-dt-panel=${this.tab}>
        ${this.tab==="hold"?this.renderHold():this.tab==="codes"?this.renderCodes():this.tab==="programs"?this.renderPrograms():this.renderHistory()}
      </div>`}renderConfirm(e){const t=S();return o`<div class="confirm" role="alertdialog" aria-label=${e.title} data-wk-dt-confirm=${e.kind}>
      <h5>${e.title}</h5>
      <p data-wk-dt-sentence>${e.sentence}</p>
      <div class="btns">
        <wk-action-button tone="primary" data-wk-dt-send ?disabled=${!this.live||!!this.running} @click=${()=>void this.send()}>${t.confirm.send}</wk-action-button>
        <wk-action-button data-wk-dt-cancel @click=${()=>this.pending=null}>${t.confirm.cancel}</wk-action-button>
      </div>
    </div>`}confirmAt(e){return this.pending?.key===e?this.renderConfirm(this.pending):l}result(e){const t=this.results[e];return t?o`<span class="line" role="status" data-wk-dt-result=${e} data-status=${t.status} data-tone=${wt(t.status)}>${pt(t,S())}</span>`:l}unsupported(e){return this.view?.commands?.[e]?.available===!1}renderHold(){const e=S();return this.editing?this.renderEditor():o`<p class="note">${e.hold.draftNote}</p>
      ${this.doors().map(t=>{const s=this.holds[t]??null,i=s?.policy?H(s.policy,this.zone):null,a=ht(i,e),n=`hold:${t}`,r=this.running===n;return o`<div class="door" data-wk-dt-hold=${t}>
          <div class="dh">
            <span class="n">${this.doorName(t)}${i?o` · <bdi>${i.name}</bdi>`:l}</span>
            <div class="btns">
              ${this.unsupported("hold_save")?l:o`<wk-action-button icon=${s?"edit":"plus"} data-wk-dt-hold-edit=${t} ?busy=${this.queued===`hold-edit:${t}`} ?disabled=${!this.live||!!this.running||s?.revision===null}
                    @click=${()=>this.afterRead(`hold-edit:${t}`,()=>this.editHold(t))}>${s?e.hold.edit:e.hold.add}</wk-action-button>`}
              ${s&&!this.unsupported("hold_delete")?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-hold-delete=${t} ?busy=${r||this.queued===`hold-delete:${t}`} ?disabled=${!this.live||!!this.running}
                    @click=${()=>this.afterRead(`hold-delete:${t}`,()=>this.askHoldDelete(t))}>${e.hold.remove}</wk-action-button>`:l}
            </div>
          </div>
          ${i?o`<div class="lines">${a.length?a.map(c=>o`<bdi>${c}</bdi>`):o`<span>${e.hold.noHours}</span>`}${i.holidays.length?o`<span>${p(e.hold.holidays,{n:i.holidays.length})}</span>`:l}</div>`:o`<span class="line">${e.hold.none}</span>`}
          ${this.confirmAt(n)} ${this.result(n)}
        </div>`})}`}change(e){if(!this.editing)return;const t=structuredClone(this.editing.body);e(t),this.editing={...this.editing,body:t}}periodInputs(e,t,s,i){const a=S().editor;return o`${e.map((n,r)=>o`<span class="period" data-wk-dt-period=${`${t}.${r}`}>
        <input class="hm" inputmode="numeric" maxlength="5" placeholder="07:00" aria-label=${a.from} .value=${n.start} @input=${c=>s(r,"start",c.target.value)} />
        <span aria-hidden="true">–</span>
        <input class="hm" inputmode="numeric" maxlength="5" placeholder="19:00" aria-label=${a.to} .value=${n.end} @input=${c=>s(r,"end",c.target.value)} />
        <wk-action-button tone="quiet" icon="close" icon-only label=${a.removePeriod} @click=${()=>i(r)}></wk-action-button>
      </span>`)}`}renderEditor(){const e=S(),t=this.editing,s=t.body,i=dt(s),a=r=>i.filter(c=>c.field===r||c.field.startsWith(r+".")),n=r=>r.length?o`<span class="problem">${e.editor.problems[r[0].key]}</span>`:l;return o`<div class="form" data-wk-dt-editor=${t.door}>
      <h5>${p(t.revision?e.editor.titleEdit:e.editor.titleNew,{door:this.doorName(t.door)})}</h5>
      <div class="grid2">
        <label class="f">${e.editor.name}<input data-wk-dt-name maxlength="32" .value=${s.name} aria-invalid=${String(!!a("name").length)} @input=${r=>this.change(c=>c.name=r.target.value)} />${n(a("name"))}</label>
        <label class="f">${e.editor.zone}<input class="ltr" data-wk-dt-zone maxlength="64" .value=${s.timezone} @input=${r=>this.change(c=>c.timezone=r.target.value.trim())} />${n(a("timezone"))}</label>
      </div>
      <div>
        <div class="line">${e.editor.week}</div>
        ${oe.map(r=>{const c=s.weekly[r]??[];return o`<div class="day" data-wk-dt-day=${r}>
            <span class="dn">${e.dayNames[r]}</span>
            <div>
              <div class="periods">
                ${c.length?l:o`<span class="closed">${e.editor.closed}</span>`}
                ${this.periodInputs(c,r,(d,h,f)=>this.change(w=>w.weekly[r][d][h]=f),d=>this.change(h=>h.weekly[r].splice(d,1)))}
                ${c.length<8?o`<wk-action-button tone="quiet" icon="plus" data-wk-dt-add-period=${r} @click=${()=>this.change(d=>d.weekly[r].push(c.length?{start:"",end:""}:{start:"07:00",end:"19:00"}))}>${e.editor.addPeriod}</wk-action-button>`:l}
              </div>
              ${n(a(`weekly.${r}`))}
            </div>
          </div>`})}
      </div>
      <div class="form">
        <div class="line">${e.editor.holidays}</div>
        ${s.holidays.map((r,c)=>o`<div class="holiday" data-wk-dt-holiday=${c}>
            <div class="grid2">
              <label class="f">${e.editor.holidayName}<input maxlength="32" .value=${r.name} @input=${d=>this.change(h=>h.holidays[c].name=d.target.value)} /></label>
              <span></span>
              <label class="f">${e.editor.holidayStart}<input type="date" lang=${Ke()} min="2000-01-01" max="2037-12-31" .value=${r.start} @input=${d=>this.change(h=>h.holidays[c].start=d.target.value)} /></label>
              <label class="f">${e.editor.holidayEnd}<input type="date" lang=${Ke()} min="2000-01-01" max="2037-12-31" .value=${r.end} @input=${d=>this.change(h=>h.holidays[c].end=d.target.value)} /></label>
            </div>
            <div class="periods">
              ${r.periods.length?l:o`<span class="closed">${e.editor.holidayClosed}</span>`}
              ${this.periodInputs(r.periods,`h${c}`,(d,h,f)=>this.change(w=>w.holidays[c].periods[d][h]=f),d=>this.change(h=>h.holidays[c].periods.splice(d,1)))}
              <wk-action-button tone="quiet" icon="plus" @click=${()=>this.change(d=>d.holidays[c].periods.push({start:"08:00",end:"12:00"}))}>${e.editor.addPeriod}</wk-action-button>
              <wk-action-button tone="quiet" icon="trash" @click=${()=>this.change(d=>d.holidays.splice(c,1))}>${e.editor.removeHoliday}</wk-action-button>
            </div>
            ${n(a(`holidays.${c}`))}
          </div>`)}
        ${n(i.filter(r=>r.field==="holidays"))}
        <div class="btns">
          <wk-action-button tone="quiet" icon="plus" data-wk-dt-add-holiday @click=${()=>this.change(r=>r.holidays.push({name:"",start:"",end:"",periods:[]}))}>${e.editor.addHoliday}</wk-action-button>
        </div>
      </div>
      <div class="btns">
        <wk-action-button tone="primary" icon="check" data-wk-dt-save ?busy=${this.queued==="hold-save"} ?disabled=${!this.live||!!this.running||i.length>0} @click=${()=>this.afterRead("hold-save",()=>this.askHoldSave())}>${e.editor.save}</wk-action-button>
        <wk-action-button data-wk-dt-editor-cancel ?disabled=${!!this.running} @click=${()=>(this.editing=null,this.pending=null)}>${e.editor.cancel}</wk-action-button>
      </div>
      ${this.confirmAt(`hold:${t.door}`)} ${this.result(`hold:${t.door}`)}
    </div>`}renderPrograms(){const e=S(),t=this.view?.online!==!1;return o`${this.doors().map(s=>{const i=this.programs?.programs.find(m=>m.door===s)??null,a=this.holds[s]??null,n=a?.policy?H(a.policy,this.zone):null,r=`program:${s}`,c=!this.live||!!this.running,d=!this.unsupported("program_save"),h=!this.unsupported("program_action"),f=!!i&&!i.enabled&&!i.removing,w=i?i.removing?e.programs.removing:i.enabled?e.programs.on:e.programs.paused:e.programs.none,k=i?.execution?.status?e.programs.exec[i.execution.status]:null,z=i?.policy?H(i.policy,this.zone):null;return o`<div class="door" data-wk-dt-program=${s} data-state=${i?i.removing?"removing":i.enabled?"on":"paused":"none"}>
        <div class="dh">
          <span class="n">${this.doorName(s)}${z?.name?o` · <bdi>${z.name}</bdi>`:l}</span>
          <sw-badge kind=${i?i.removing?"stale":i.enabled?"live":"offline":"neutral"} label=${w}></sw-badge>
        </div>
        ${z?o`<div class="lines">${ht(z,e).map(m=>o`<bdi>${m}</bdi>`)}</div>`:l}
        ${k&&i?.enabled?o`<span class="line">${k}</span>`:l}
        <div class="btns">
          ${d&&n&&(!i||f)?o`<wk-action-button tone="primary" icon="play" data-wk-dt-program-apply=${s} ?busy=${this.queued===`program-apply:${s}`} ?disabled=${c||!t} @click=${()=>this.afterRead(`program-apply:${s}`,()=>this.applyProgram(s))}>${e.programs.apply}</wk-action-button>`:l}
          ${d&&f&&z&&i?.revision!==null?o`<wk-action-button icon="play" data-wk-dt-program-resume=${s} ?busy=${this.queued===`program-resume:${s}`} ?disabled=${c||!t} @click=${()=>this.afterRead(`program-resume:${s}`,()=>this.resumeProgram(s))}>${e.programs.resume}</wk-action-button>`:l}
          ${h&&i?.enabled&&!i.removing?o`<wk-action-button icon="pause" data-wk-dt-program-pause=${s} ?busy=${this.queued===`program-pause:${s}`} ?disabled=${c} @click=${()=>this.afterRead(`program-pause:${s}`,()=>this.programStep(s,"pause"))}>${e.programs.pause}</wk-action-button>`:l}
          ${h&&i&&!i.removing?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-program-remove=${s} ?busy=${this.queued===`program-remove:${s}`} ?disabled=${c} @click=${()=>this.afterRead(`program-remove:${s}`,()=>this.programStep(s,"remove"))}>${e.programs.remove}</wk-action-button>`:l}
        </div>
        ${!n&&(!i||f)?o`<span class="line">${e.programs.needDraft}</span>`:l}
        ${n&&i?.enabled?o`<span class="line">${e.programs.pauseFirst}</span>`:l}
        ${this.confirmAt(r)} ${this.result(r)}
      </div>`})}`}renderCodes(){const e=S();if(this.codesPhase==="loading"&&!this.codes)return o`<p class="note" role="status">${e.loading}</p>`;if(this.codesPhase==="error"&&!this.codes)return o`<p class="note" data-wk-dt-codes-error>${e.unavailable} <wk-action-button tone="quiet" @click=${()=>void this.loadCodes()}>${e.retry}</wk-action-button></p>`;const t=this.codes;if(!t)return o`<wk-action-button @click=${()=>void this.loadCodes()}>${e.codes.load}</wk-action-button>`;const s=this.view?.online!==!1,i=!this.unsupported("code_write"),a=this.view?.limits;return o`<p class="note">${e.codes.never}${a?o` ${p(e.codes.rate,{n:a.code_max,m:Math.round(a.code_window_s/60)})}`:l}</p>
      ${this.codeForm?this.renderCodeForm(this.codeForm,t):l}
      ${t.slots.map(n=>{const r=`code:${n.slot}`,c=n.configured===!0?e.codes.set:n.configured===!1?e.codes.notSet:e.codes.unknown,d=!this.live||!!this.running||!s||n.configured===null||!!this.codeForm;return o`<div class="door" data-wk-dt-slot=${n.slot} data-configured=${String(n.configured)}>
          <div class="dh">
            <span class="n">${p(e.codes.slot,{n:n.slot})}</span>
            <sw-badge kind=${n.configured===!0?"live":n.configured===!1?"offline":"unknown"} label=${c}></sw-badge>
          </div>
          ${i?o`<div class="btns">
                <wk-action-button icon="lock" data-wk-dt-code-set=${n.slot} ?busy=${this.queued===`code-set:${n.slot}`} ?disabled=${d}
                  @click=${()=>this.afterRead(`code-set:${n.slot}`,()=>this.openCodeForm(n.slot,"set"))}>${n.configured?e.codes.replace:e.codes.define}</wk-action-button>
                ${n.configured?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-code-clear=${n.slot} ?busy=${this.queued===`code-clear:${n.slot}`} ?disabled=${d}
                      @click=${()=>this.afterRead(`code-clear:${n.slot}`,()=>this.openCodeForm(n.slot,"clear"))}>${e.codes.clear}</wk-action-button>`:l}
              </div>`:l}
          ${this.result(r)}
        </div>`})}`}renderCodeForm(e,t){const s=S(),i=p(s.codes.slot,{n:e.slot}),a=e.action==="clear"?s.codes.formClear:e.expected?s.codes.formReplace:s.codes.formSet,n=Ba(this.view?.confirm_phrase??Oi.door_code.he,e.slot),r=this.doors();return o`<form class="confirm" data-wk-dt-code-form=${e.slot} data-action=${e.action} autocomplete="off" @submit=${c=>void this.sendCode(c)}>
      <h5>${p(a,{slot:i})}</h5>
      ${r.length>1?o`<div class="f"><span>${s.codes.door}</span>
            <sw-dropdown block data-wk-dt-code-door label=${s.codes.door} .value=${String(e.door)}
              .items=${r.map(c=>({id:String(c),label:this.doorName(c)}))}
              @change=${c=>this.codeForm={...e,door:Number(c.detail.id)}}></sw-dropdown></div>`:l}
      ${e.action==="set"?o`<div class="grid2">
            <label class="f">${s.codes.newCode}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="16" data-wk-dt-code-field="new" /></label>
            <label class="f">${s.codes.repeat}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="16" data-wk-dt-code-field="repeat" /></label>
          </div>`:l}
      ${e.expected?o`<label class="f">${s.codes.current}<input type="password" inputmode="numeric" autocomplete="off" maxlength="16" data-wk-dt-code-field="current" /><span class="line">${s.codes.currentHint}</span></label>`:l}
      ${t.capabilities.advertised===!1&&e.action==="set"?o`<label class="check"><sw-toggle size="sm" labelHidden in-label label=${s.codes.compatibility} data-wk-dt-code-compat .checked=${e.compatibility} @change=${c=>this.codeForm={...e,compatibility:us(c)}}></sw-toggle>${s.codes.compatibility}</label>`:l}
      <label class="f">${p(s.codes.typed,{phrase:n})}<input autocomplete="off" maxlength="32" data-wk-dt-code-field="typed" /></label>
      <span class="problem" role="alert" data-wk-dt-code-problem></span>
      <div class="btns">
        <wk-action-button tone="primary" icon="lock" data-wk-dt-code-send ?disabled=${!this.live||!!this.running} @click=${c=>void this.sendCode(c)}>${s.codes.send}</wk-action-button>
        <wk-action-button data-wk-dt-code-cancel @click=${()=>this.codeForm=null}>${s.codes.cancel}</wk-action-button>
      </div>
    </form>`}renderHistory(){const e=S(),t=this.view?.history??[];return t.length?o`<ul class="hist" data-wk-dt-history>
      ${t.map(s=>{const i=s.kind==="code_write"&&s.slot?p(e.historyCode,{action:e.codeActions[s.code_action??"set"],slot:p(e.codes.slot,{n:s.slot})}):`${s.kind==="program_action"&&s.program_action?e.programActions[s.program_action]:e.kinds[s.kind]}${s.door?` · ${this.doorName(s.door)}`:""}`;return o`<li data-wk-dt-history-row=${s.kind} data-status=${s.status}>
          <span>${i}</span>
          <span class="line" data-tone=${wt(s.status)}><bdi>${new Date(s.at).toLocaleString(St(),{dateStyle:"short",timeStyle:"short"})}</bdi> · ${pt(s,e)}</span>
        </li>`})}
    </ul>`:o`<p class="note" data-wk-dt-history-empty>${e.historyEmpty}</p>`}};_.styles=W`
    :host {
      display: block;
    }
    :host([hidden]) {
      display: none;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      padding-block-start: var(--sw-s-2);
      border-block-start: 1px solid var(--sw-border);
    }
    .row .t {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text-2);
    }
    /* the dialog's body is a column that scrolls: its direct children keep their height (a tall tab must not squash the tab bar) */
    .sub,
    .tabs,
    .note,
    [role='tabpanel'] {
      flex-shrink: 0;
    }
    .sub {
      margin: 0 0 var(--sw-s-3);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .tabs {
      display: flex;
      gap: 4px;
      padding: 3px;
      margin-block-end: var(--sw-s-3);
      border-radius: var(--sw-r-pill);
      background: var(--sw-surface-2);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .tabs button {
      flex: 1 0 auto;
      min-block-size: 36px;
      padding: 0 var(--sw-s-3);
      border: 0;
      border-radius: var(--sw-r-pill);
      background: transparent;
      color: var(--sw-text-2);
      font: inherit;
      font-size: var(--sw-fs-sm);
      cursor: pointer;
      white-space: nowrap;
    }
    .tabs button[aria-selected='true'] {
      /* DARK-SEG-ALL-2380: the chosen key reads the segment tokens (a neutral surface key is invisible in the dark scheme) */
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-accent-text, var(--sw-accent)));
      font-weight: var(--sw-fw-semibold);
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-1));
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      margin: 0 0 var(--sw-s-2);
    }
    .note.warn {
      color: var(--sw-warning-text);
    }
    .door {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding: var(--sw-s-3);
      margin-block-end: var(--sw-s-2);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
    }
    .dh {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .dh .n {
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .lines {
      display: flex;
      flex-direction: column;
      gap: 2px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .btns {
      display: flex;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
    }
    .line {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      overflow-wrap: anywhere;
    }
    .line[data-tone='ok'] {
      color: var(--sw-success-text, var(--sw-text-2));
    }
    .line[data-tone='err'] {
      color: var(--sw-danger-text);
    }
    .line[data-tone='warn'] {
      color: var(--sw-warning-text);
    }
    .confirm {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding: var(--sw-s-3);
      margin-block-end: var(--sw-s-3);
      border: 1px solid var(--sw-warning-border, var(--sw-border-strong));
      border-radius: var(--sw-r-md);
      background: var(--sw-warning-bg, var(--sw-surface-2));
    }
    .confirm h5 {
      margin: 0;
      font-size: var(--sw-fs-base);
    }
    .confirm p {
      margin: 0;
      line-height: 1.5;
    }
    form,
    .form {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
    }
    .grid2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2) var(--sw-s-3);
    }
    label.f,
    div.f {
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      min-inline-size: 0;
    }
    input {
      box-sizing: border-box;
      inline-size: 100%;
      min-block-size: var(--sw-ctl-h-md, 36px);
      padding: 4px 8px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    input.hm {
      inline-size: 5.5em;
      direction: ltr;
      text-align: center;
      font-variant-numeric: tabular-nums;
    }
    input[type='password'],
    input.ltr {
      direction: ltr;
      text-align: start;
    }
    input[aria-invalid='true'] {
      border-color: var(--sw-danger);
    }
    .day {
      display: grid;
      grid-template-columns: 4.5em 1fr;
      gap: var(--sw-s-2);
      align-items: start;
      padding-block: 4px;
      border-block-end: 1px dashed var(--sw-border);
    }
    .day .dn {
      padding-block-start: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    .periods {
      display: flex;
      flex-wrap: wrap;
      gap: var(--sw-s-2);
      align-items: center;
    }
    .period {
      display: inline-flex;
      gap: 4px;
      align-items: center;
    }
    .closed {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      padding-block-start: 8px;
    }
    .holiday {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
      padding: var(--sw-s-2);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
    }
    .problem {
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger-text);
    }
    .check {
      display: flex;
      gap: var(--sw-s-2);
      align-items: center;
      font-size: var(--sw-fs-sm);
    }
    .check input {
      inline-size: auto;
      min-block-size: 0;
    }
    ul.hist {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
    }
    ul.hist li {
      display: flex;
      justify-content: space-between;
      gap: var(--sw-s-2);
      flex-wrap: wrap;
      font-size: var(--sw-fs-sm);
      padding-block-end: var(--sw-s-2);
      border-block-end: 1px solid var(--sw-border);
    }
    bdi {
      unicode-bidi: isolate;
    }
    @media (max-width: 520px) {
      .grid2 {
        grid-template-columns: minmax(0, 1fr);
      }
      .day {
        grid-template-columns: minmax(0, 1fr);
      }
      .day .dn {
        padding-block-start: 0;
        font-weight: var(--sw-fw-semibold);
      }
    }
  `;T([b({attribute:!1})],_.prototype,"station",2);T([b({type:Boolean})],_.prototype,"live",2);T([u()],_.prototype,"open",2);T([u()],_.prototype,"tab",2);T([u()],_.prototype,"phase",2);T([u()],_.prototype,"view",2);T([u()],_.prototype,"programs",2);T([u()],_.prototype,"holds",2);T([u()],_.prototype,"zone",2);T([u()],_.prototype,"codes",2);T([u()],_.prototype,"codesPhase",2);T([u()],_.prototype,"editing",2);T([u()],_.prototype,"codeForm",2);T([u()],_.prototype,"pending",2);T([u()],_.prototype,"running",2);T([u()],_.prototype,"results",2);T([u()],_.prototype,"queued",2);_=T([N("wk-door-tech")],_);var Ga=Object.defineProperty,Va=Object.getOwnPropertyDescriptor,E=(e,t,s,i)=>{for(var a=i>1?void 0:i?Va(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&Ga(t,s,a),a};const ft={sync:"refresh",rescan:"search",health_refresh:"activity",clock_refresh:"clock"};let q=class extends I{constructor(){super(...arguments),this.station=null,this.live=!0,this.view=null,this.phase="idle",this.running=null,this.asking=null,this.results={},this.now=Date.now(),this.syncReq=null,this.checking=!1,this.checkFailed=!1,this.loadedFor="",this.loadedAt=Date.now(),this.seq=0,this.timer=0}mayRead(){return C("access.admin.read")||C("access.stations.manage")}connectedCallback(){super.connectedCallback(),this.timer=window.setInterval(()=>{this.now=Date.now()},1e3)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.timer)}willUpdate(e){e.has("station")&&this.station&&this.station.id!==this.loadedFor&&(this.loadedFor=this.station.id,this.view=null,this.results={},this.asking=null,this.syncReq=null,this.checkFailed=!1,this.mayRead()&&this.load()),this.hidden=!this.shown()}shown(){return!!this.station&&this.mayRead()&&(this.phase==="ready"||this.phase==="error"||this.phase==="loading"&&!!this.view)}async load(){const e=this.station?.id;if(!e)return;const t=++this.seq;this.phase="loading";try{const s=await Bi(e);if(t!==this.seq)return;this.view=s,this.loadedAt=Date.now(),this.now=this.loadedAt,this.phase="ready"}catch(s){if(t!==this.seq)return;this.phase=s instanceof U&&(s.status===403||s.status===404)?"hidden":"error"}}async run(e){const t=this.station;if(!t||this.running)return;this.asking=null,this.running=e,this.results={...this.results,[e]:{station_id:t.id,action:e,status:"sending",code:null,retry_after_s:null,data:null}};const s=await Ht(t.id,e);this.station?.id===t.id&&(this.running=null,this.results={...this.results,[e]:s},this.dispatchEvent(new CustomEvent("station-op",{detail:s,bubbles:!0,composed:!0})),await this.load())}async checkSync(){const e=this.station;if(!(!e||this.checking)){this.checking=!0,this.checkFailed=!1;try{const t=await Wi(e.id);if(this.station?.id!==e.id)return;this.syncReq=t}catch{if(this.station?.id!==e.id)return;this.syncReq=null,this.checkFailed=!0}finally{this.station?.id===e.id&&(this.checking=!1)}await this.load()}}renderSyncRequest(e){const t=M(),s=e.sync_mode==="request_id",i=e.sync_gate??null;if(!s&&!i)return l;const a=this.results.sync,n=Qi(a,e),r=a?.status==="acknowledged"&&typeof a.data?.request_id=="string",c=this.syncReq?Xi(this.syncReq,t):this.checkFailed?p(t.syncRequest.unread,{reason:t.reasons.network}):"",d=this.syncReq?.state==="ready"?this.syncReq.match==="not_observed"||!this.syncReq.observation?"warn":"":c?"warn":"";return o`${n?o`<span class="line" data-wk-maint-request-id=${n}>${t.syncRequest.requestId} <code title=${n}>${Zi(n)}</code></span>`:l}
      ${r?o`<span class="line" data-wk-maint-accepted>${t.syncRequest.accepted}</span>`:l}
      ${i?o`<span class="line" role="status" data-tone="warn" data-wk-maint-sync-gate=${i}>${ea(i,t)}</span>`:l}
      <wk-action-button tone="quiet" icon="search" data-wk-maint-sync-check ?busy=${this.checking} ?disabled=${this.checking||!this.live} @click=${()=>void this.checkSync()}
        >${t.syncRequest.check}</wk-action-button
      >
      ${c?o`<span class="line" role="status" data-tone=${d} data-wk-maint-sync-answer=${this.syncReq?.match??this.syncReq?.state??"error"}>${c}</span>`:l}`}cooldownLeft(e){const t=this.view?.actions?.[e]?.cooldown_s??0;return Math.max(0,Math.ceil(t-(this.now-this.loadedAt)/1e3))}render(){const e=this.station;if(!e||!this.shown())return l;const t=M();return o`<div class="wrap" data-wk-maint=${e.id} data-wk-maint-state=${this.phase}>
      <div class="head">
        <h5><sw-icon name="wrench" size=${14}></sw-icon>${t.title}</h5>
        <wk-action-button tone="quiet" icon="refresh" data-wk-maint-reload ?busy=${this.phase==="loading"} ?disabled=${this.phase==="loading"} @click=${()=>void this.load()}>${t.refresh}</wk-action-button>
      </div>
      ${this.phase==="error"&&!this.view?o`<div class="note" role="status" data-wk-maint-error>${t.unavailable}</div>`:l}
      ${this.view?this.renderHealth(e):l} ${this.view?this.renderOps(e):l} ${this.renderConfirm(e)}
    </div>`}renderHealth(e){const t=this.view,s=M();if(t.health_hidden)return o`<div class="note" data-wk-maint-hidden>${s.healthHidden}</div>`;const i=e.zone,a=t.technical,n=t.report?.health??null,r=a?.reconciled_at??t.report?.auth?.last_sync_ok_at??null,c=n?.events?.stream??a?.event_status?.stream??null,d=n?.clock??a?.clock??null,h=d?.skew_seconds,f=n?.access?.last_error??a?.last_error??null,w=Vi(t),k=Yi(t,s),z=t.report?.auth?.retained??0,m=G=>Pe(G,this.now,i,O());return o`<dl class="kv" data-wk-maint-health>
      <dt>${s.rows.lastSync}</dt>
      <dd data-wk-maint-last-sync><bdi>${r?m(r):s.never}</bdi></dd>
      ${a?.scanned_at?o`<dt>${s.rows.lastScan}</dt><dd><bdi>${m(a.scanned_at)}</bdi></dd>`:l}
      ${c?o`<dt>${s.rows.stream}</dt><dd data-wk-maint-stream=${c}>${s.stream[c]??s.stream.unknown}</dd>`:l}
      ${d?o`<dt>${s.rows.clock}</dt><dd data-wk-maint-clock>${h==null?s.clockStatus[d.status??""]??s.clockStatus.unavailable:Math.abs(h)<=2?s.clockOk:p(s.clockSkew,{n:Math.round(h)})}${d.checked_at?o` <span class="sub">· <bdi>${m(d.checked_at)}</bdi></span>`:l}</dd>`:l}
      ${n&&(n.consecutive_poll_failures??0)>0?o`<dt>${s.rows.polls}</dt><dd>${n.consecutive_poll_failures}</dd>`:l}
      <dt>${s.rows.lastError}</dt>
      <dd data-wk-maint-last-error>${f?o`${fe(f,s)}${fe(f,s)!==f?o` <code>${f}</code>`:l}`:o`<span class="sub">${s.none}</span>`}</dd>
      <dt>${s.rows.auth}</dt>
      <dd>
        <div class="auth ${w||k.length?"bad":""}" data-wk-maint-auth=${w?w.source:"none"}>
          ${w?o`<span data-wk-maint-auth-line>${w.step?p(s.authLine,{source:s.authSources[w.source]??w.source,step:Ji(w.step,s),at:w.at?m(w.at):s.never}):p(s.authObserved,{source:s.authSources[w.source]??w.source,at:w.at?m(w.at):s.never})}</span>${w.status_code!==null&&w.status_code!==void 0?o`<span class="sub">${p(s.authCode,{code:`${w.status_code}${w.sub_status?` / ${w.sub_status}`:""}`})}</span>`:l}`:o`<span class="sub">${s.authNone}</span>`}
          ${k.length?o`<span data-wk-maint-auth-now>${p(s.authNow,{what:k.join(" · ")})}</span>`:l}
          ${z>0?o`<span class="sub" data-wk-maint-auth-count>${p(s.authCount,{n:z})}</span>`:l}
        </div>
      </dd>
    </dl>`}renderOps(e){const t=this.view,s=M(),i=It.filter(n=>t.actions?.[n]?.allowed);if(!i.length)return l;const a=t.online??e.online;return o`${a?l:o`<div class="note" data-wk-maint-offline>${s.offlineHint}</div>`}
      <div class="ops" data-wk-maint-ops>
        ${i.map(n=>{const r=t.actions[n].needs_online,c=this.cooldownLeft(n),d=this.running===n,h=n==="sync"&&!!t.sync_gate,f=!this.live||!!this.running||r&&!a||c>0||h,w=this.results[n],k=t.last_runs?.[n]??null,z=w?Re(w.status,w.code,s):c>0?p(s.cooldown,{n:c}):k?p(s.lastRun,{status:Re(k.status,k.code,s),at:Pe(k.at,this.now,e.zone,O())}):"",m=w?Le(w.status):k?Le(k.status):"busy";return o`<div class="op">
            <wk-action-button icon=${ft[n]} data-wk-maint-op=${n} ?busy=${d} ?disabled=${f} @click=${()=>this.asking=n}>${s.actions[n]}</wk-action-button>
            <span class="line" role="status" data-wk-maint-result=${n} data-status=${w?.status??k?.status??""} data-tone=${w||k?m:""}>${z}</span>
            ${n==="sync"?this.renderSyncRequest(t):l}
          </div>`})}
      </div>`}renderConfirm(e){const t=this.asking;if(!t)return l;const s=M(),i=s.confirm[t];return o`<sw-dialog open heading=${i.title} data-wk-maint-confirm=${t} @close=${a=>a.target===a.currentTarget&&(this.asking=null)}>
      <p class="sentence" data-wk-maint-sentence>${p(i.one,{name:e.name})}</p>
      <div slot="footer">
        <wk-action-button data-wk-maint-cancel @click=${()=>this.asking=null}>${s.confirm.cancel}</wk-action-button>
        <wk-action-button tone="primary" icon=${ft[t]} data-wk-maint-send ?disabled=${!this.live} @click=${()=>void this.run(t)}>${s.confirm.send}</wk-action-button>
      </div>
    </sw-dialog>`}};q.styles=W`
    :host {
      display: block;
    }
    :host([hidden]) {
      display: none;
    }
    .wrap {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-3);
      padding-block-start: var(--sw-s-3);
      border-block-start: 1px solid var(--sw-border);
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      min-block-size: 32px;
    }
    h5 {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
      margin: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading, var(--sw-text));
    }
    .kv {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: var(--sw-s-2) var(--sw-s-4);
      margin: 0;
      font-size: var(--sw-fs-sm);
    }
    .kv dt {
      color: var(--sw-text-3);
    }
    .kv dd {
      margin: 0;
      min-inline-size: 0;
      overflow-wrap: anywhere;
      font-variant-numeric: tabular-nums;
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .auth {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .auth.bad {
      color: var(--sw-danger-text);
    }
    .sub {
      font-weight: var(--sw-fw-regular);
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    code {
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      unicode-bidi: isolate;
    }
    .ops {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--sw-s-2);
    }
    .op {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-inline-size: 0;
    }
    .line {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
      min-block-size: 1.2em;
      overflow-wrap: anywhere;
    }
    .line[data-tone='ok'] {
      color: var(--sw-success-text, var(--sw-text-2));
    }
    .line[data-tone='err'] {
      color: var(--sw-danger-text);
    }
    .line[data-tone='warn'] {
      color: var(--sw-warning-text);
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
    }
    .sentence {
      margin: 0;
      font-size: var(--sw-fs-base);
      line-height: 1.5;
    }
    @media (max-width: 420px) {
      .ops {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `;E([b({attribute:!1})],q.prototype,"station",2);E([b({type:Boolean})],q.prototype,"live",2);E([u()],q.prototype,"view",2);E([u()],q.prototype,"phase",2);E([u()],q.prototype,"running",2);E([u()],q.prototype,"asking",2);E([u()],q.prototype,"results",2);E([u()],q.prototype,"now",2);E([u()],q.prototype,"syncReq",2);E([u()],q.prototype,"checking",2);E([u()],q.prototype,"checkFailed",2);q=E([N("wk-station-maintenance")],q);var Ya=Object.defineProperty,Ja=Object.getOwnPropertyDescriptor,le=(e,t,s,i)=>{for(var a=i>1?void 0:i?Ja(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&Ya(t,s,a),a};const Za=8,Qa=3e4,Xa=`
  wk-call-history { display: contents; }
  wk-call-history ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  wk-call-history li { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: var(--sw-s-2, 8px); padding-block: 6px;
    border-block-end: 1px solid var(--sw-border); font-size: var(--sw-fs-sm, 13px); }
  wk-call-history li:last-child { border-block-end: 0; }
  wk-call-history .cw { color: var(--sw-text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
  wk-call-history .cx { min-inline-size: 0; display: grid; }
  wk-call-history .cx span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  wk-call-history .cx small, wk-call-history .cd { color: var(--sw-text-3); }
  wk-call-history .cd { font-variant-numeric: tabular-nums; }
  wk-call-history li[data-tone='warn'] .cx span { color: var(--sw-warning-text); }
  wk-call-history li[data-tone='live'] .cx span { color: var(--sw-success-text); font-weight: var(--sw-fw-semibold, 600); }
  wk-call-history .cm { background: none; border: 0; padding: 6px 0; font: inherit; font-size: var(--sw-fs-sm, 13px); color: var(--sw-accent-text); cursor: pointer; min-block-size: 32px; }
  wk-call-history .cm:focus-visible { outline: var(--sw-focus-w, 2px) solid var(--sw-focus); outline-offset: 2px; }
`;let te;function en(){if(te===void 0)try{te=new CSSStyleSheet,te.replaceSync(Xa)}catch{te=null}return te}function tn(e){const t=en(),s=e;if(!(!t||!("adoptedStyleSheets"in s)||s.adoptedStyleSheets.includes(t)))try{s.adoptedStyleSheets=[...s.adoptedStyleSheets,t]}catch{}}let Y=class extends I{constructor(){super(...arguments),this.stationId="",this.zone="",this.rows=null,this.next=null,this.poll=new ps(this)}createRenderRoot(){return this}allowed(){return ie()&&C("access.read")&&(C("access.events.read")||C("access.call"))}connectedCallback(){super.connectedCallback(),tn(this.getRootNode()),this.style.display="contents",this.poll.every("calls",Qa,()=>this.load(!1))}willUpdate(e){e.has("stationId")&&(this.rows=null,this.next=null,this.load(!1))}async load(e){if(!this.stationId||!this.allowed())return;const t=this.stationId;try{const s=await ws(t,Za,e?this.next:null);if(t!==this.stationId)return;this.rows=e?[...this.rows??[],...s.calls]:s.calls,this.next=s.next}catch{}}when(e){const t=new Date(e),s={day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hour12:!1},i=St();try{return new Intl.DateTimeFormat(i,this.zone?{...s,timeZone:this.zone}:s).format(t)}catch{return new Intl.DateTimeFormat(i,s).format(t)}}render(){if(!this.allowed()||!this.rows?.length)return l;const e=fs(),t=e.log;return o`<section class="dsec" data-wk-dsec="calls" data-call-log="ready">
      <h4><sw-icon name="history" size=${14}></sw-icon>${t.title}</h4>
      <ul>
        ${this.rows.map(s=>{const i=ms(s,e),a=gs(s);return o`<li data-call-row=${s.id} data-outcome=${s.outcome??s.state} data-tone=${i.tone}>
            <span class="cw" dir="ltr">${this.when(s.rang_at)}</span>
            <span class="cx"><span>${i.text}</span>${s.door_opened_at?o`<small data-call-row-door>${vs(t.door,{name:s.door_opened_by_name||""})}</small>`:l}</span>
            <span class="cd" dir="ltr">${a!==null?bs(a):""}</span>
          </li>`})}
      </ul>
      ${this.next?o`<button class="cm" data-call-log-more @click=${()=>void this.load(!0)}>${t.more}</button>`:l}
    </section>`}};le([b({attribute:"station-id"})],Y.prototype,"stationId",2);le([b()],Y.prototype,"zone",2);le([u()],Y.prototype,"rows",2);le([u()],Y.prototype,"next",2);Y=le([N("wk-call-history")],Y);function sn(e,t){return o`<wk-call-history station-id=${e} zone=${t?.kind==="iana"?t.name:""}></wk-call-history>`}function an(e){return!ie()||!C("access.stations.manage")?l:o`<dt>${Ge("בדיקת קבלה")}</dt><dd><a href=${Mi(e)} data-wk-live-validation=${e}>${Ge("הרצת בדיקת קבלה לעמדה")}</a></dd>`}const je=(e,t)=>t.zone??e.defaultZone,A=e=>e.caps??Ct,Gt=(e,t)=>ye(t).filter(s=>Te(A(e),t.id,s.physical_index).allowed);function Ee(e,t,s){return $s(t)?o`<span class="muted" role="note" data-wk-cap-blocked=${s} data-reason=${t.reason??""}>${Pt(e,t)}</span>`:l}const _e=(e,t)=>Fe(A(e),t.id)?{...e,rights:At}:e,Be=(e,t)=>Fe(A(e),t.id),B=(e,t)=>Pe(t.last_seen,e.now,je(e,t),e.text),ge=e=>t=>{t.stopPropagation(),e()},J=(e,t)=>e.stillBust?.(t.id)??e.poster;function We(e,t){return t.camera_entity?Tt(A(e),t.id).allowed?e.media?e.failed[t.id]===J(e,t)?"failed":"image":"none":"nocap":t.has_camera?"none":"nocam"}const ve=(e,t)=>Ce(t.id,J(e,t));function Vt(e,t,s){const i=e.text.still;if(s==="nocap"){const n=Tt(A(e),t.id);return o`<div class="none" role="status" data-wk-cap-blocked="snapshot" data-reason=${n.reason??""} title=${Pt("snapshot",n)}><sw-icon name="camera" size=${20}></sw-icon><span>${i.none}</span></div>`}const a=s==="nocam"?i.none:s==="failed"?i.failed:i.offline;return o`<div class="none" role="status"><sw-icon name=${s==="nocam"?"camera":"offline"} size=${20}></sw-icon><span>${t.online||s==="nocam"?a:i.offline}</span></div>`}function nn(e,t){if(!Ft(t)&&!(t.online&&t.call_state==="ending"))return l;if(!Q(e.policy,e.rights))return l;const s=t.call_state==="ringing";return o`<span class="callbadge ${t.call_state}" data-wk-call-badge=${t.call_state}>${s?o`<sw-icon name="bell" size=${14}></sw-icon>`:o`<span class="ic">${$e("phone",14)}</span>`}${ne(t.call_state,e.text)}</span>`}function on(e,t){const s=e.text,i=We(e,t),a=ke(t.id,e.places),n=J(e,t),r=t.online?`${s.still.tag} · ${Et(n)}`:B(e,t),c=i==="image"&&!!e.stillLoading?.(t.id),d=e.picture?.(t)??null,h=!!d&&d.show!=="none",f=!h||d.show==="still"&&!d.mark;return o`<div class="media ${t.online?"":"off"} ${c?"loading":""} ${d?.button?"has-key":""}" data-wk-still=${t.id} data-still-state=${i} data-picture-mode=${d?d.mode:l} data-picture-show=${d?d.show:l}>
    ${i==="image"?o`<img src=${ve(e,t)} alt=${p(s.still.alt,{name:t.name})} decoding="async" @load=${()=>e.stillLoad?.(t.id,n)} @error=${()=>e.stillError(t.id,n)} />${c?o`<span class="loadword" role="status">${s.still.loading}</span>`:f?o`<span class="stamp"><bdi>${r}</bdi></span>`:l}`:Vt(e,t,i)}
    ${h?o`<wk-station-picture .stationId=${t.id} .stationName=${t.name} .poster=${i==="image"?ve(e,t):""} ?on=${d.show==="live"} ?button=${d.button} .mode=${d.mode} .mark=${d.mark}></wk-station-picture>`:l}
    ${nn(e,t)}
    <button type="button" class="open" data-wk-open=${t.id} aria-label=${t.name} @click=${()=>e.open(t.id)}></button>
    <div class="scrim"><span class="name">${t.name}</span>${a?o`<span class="place">${a}</span>`:l}</div>
  </div>`}function rn(e,t){const s=We(e,t),i=J(e,t);return o`<span class="thumb ${t.online?"":"off"}" data-wk-thumb=${t.id}>${s==="image"?o`<img src=${ve(e,t)} alt="" decoding="async" @load=${()=>e.stillLoad?.(t.id,i)} @error=${()=>e.stillError(t.id,i)} />`:o`<sw-icon name="camera" size=${18}></sw-icon>`}</span>`}function ae(e,t,s,i,a,n){const r=e.actions.armed,c=!!r&&r.id===t.id&&r.command===s&&r.callState===t.call_state;return o`<wk-action-button
    tone=${i}
    icon=${a}
    data-wk-call=${s}
    ?armed=${c}
    ?disabled=${!e.live||e.actions.callBusy.has(t.id)}
    label=${c?p(e.text.call.armedAria,{label:n}):n}
    @click=${d=>{d.stopPropagation(),e.call(t,s,d)}}
    >${c?e.text.call.armed:n}</wk-action-button
  >`}function ln(e,t=!1){const s=e.text.talk;return o`<wk-action-button tone="dashed" icon="window" href=${V()} data-wk-talk="classic" label=${s.hint} ?block=${t} size=${t?"lg":"md"} @click=${i=>i.stopPropagation()}
    >${t?s.classic:s.classicShort}</wk-action-button
  >`}function Yt(e,t,s){if(!j(A(e),t.id,"talk").allowed)return l;const i=e.talkControl?.(t,s);return i!==void 0?i:e.rights.talk?ln(e,s):l}function Jt(e,t,s=!1){const i=e.text,a=t.online?t.call_state:"unavailable";if(a!=="ringing"&&a!=="in_call"&&a!=="ending")return l;if(!Q(e.policy,e.rights))return l;const n=e.clock.seconds(t.id,e.now),r=a==="ringing"?o`<sw-icon name="bell" size=${15}></sw-icon>`:$e("phone",15),c=e.rights.call&&a!=="ending";return o`<div class="callrow ${a} ${s?"big":""}" data-wk-call-row=${t.id} data-call=${a} role="group" aria-label=${i.call.group}>
    <span class="cs">${r}<span>${ne(a,i)}</span>${n!==null?o`<span class="dur" data-wk-call-clock>${qe(n)}</span>`:l}</span>
    ${c?o`<span class="ctl">${a==="ringing"?o`${ae(e,t,"answer","ok","phone",i.call.answer)}${ae(e,t,"reject","danger","close",i.call.reject)}`:o`${s?l:Yt(e,t,!1)}${ae(e,t,"hangUp","danger","hangup",i.call.hangUp)}`}</span>`:l}
  </div>`}function Ue(e,t){if(!e.rights.door)return l;const s=e.text.door;return o`${Gt(e,t).map(i=>{const a=`${t.id}/${i.physical_index}`,n=e.actions.isHeld(a),r=e.actions.releasing.has(a),c=n?"held":r?"sending":"idle",d=n?s.held:r?s.sending:t.locks.length>1?p(s.openNamed,{name:Ie(i,e.text)}):s.open;return o`<wk-action-button
      class="grow"
      icon="unlock"
      data-wk-door=${a}
      data-state=${c}
      ?busy=${r}
      ?disabled=${!e.live||!t.online||r||n}
      @click=${ge(()=>e.door(t,i.physical_index))}
      >${d}</wk-action-button
    >`})}`}function dn(e,t){return!e.rights.announce||!t.online?l:o`<wk-action-button icon="volume" icon-only data-wk-announce-at=${t.id} label=${e.text.announce} ?disabled=${!e.live} @click=${ge(()=>e.announce(t.id))}></wk-action-button>`}function Zt(e,t,s=!1){const i=e.actions.results[t.id];return i?o`<div class="result ${i.tone} ${s?"sticky":""}" role="status" data-wk-result=${t.id} data-tone=${i.tone}>${i.text}</div>`:l}function cn(e,t,s){t.composedPath().some(a=>a instanceof HTMLElement&&a.matches("button, a, wk-action-button, select, input, textarea, summary"))||e.open(s)}function hn(e,t){const s=t.technical;return s?o`<div class="tech" data-wk-tech-row>
    <sw-badge kind=${Ne(t.sync_state)} label=${xe(t.sync_state,e.text)} data-wk-sync=${t.sync_state}></sw-badge>
    <span class="sp"></span>
    ${s.model?o`<code>${s.model}</code>`:l}
  </div>`:l}function un(e,t){const s=_e(e,t),i=s.text,a=Dt(t),n=s.rights.door&&Gt(s,t).length>0||s.rights.announce&&t.online;return o`<sw-card flush interactive class="card ${a==="ringing"?"ringing":""}" data-wk-station=${t.id} data-status=${a} @click=${r=>cn(s,r,t.id)}>
    ${on(s,t)}
    <div class="cb">
      <div class="hd">
        <sw-badge kind=${t.online?"live":"offline"} label=${t.online?i.status.online:i.status.offline}></sw-badge>
        <span>${i.seen.prefix} <b><bdi>${B(s,t)}</bdi></b></span>
      </div>
      ${Jt(s,t)}
      ${n?o`<div class="acts">${Ue(s,t)}${dn(s,t)}</div>`:l}
      ${Zt(s,t)} ${hn(s,t)}
    </div>
  </sw-card>`}function Ae(e,t,s=!1){const i=t.online?t.call_state:"";if(i!=="ringing"&&i!=="in_call"&&i!=="ending")return l;if(!Q(e.policy,e.rights))return l;const a=e.clock.seconds(t.id,e.now),n=`${ne(i,e.text)}${a!==null?` · ${qe(a)}`:""}`;return s?o`<sw-badge kind=${i==="ringing"?"stale":"recorded"} label=${n} data-wk-call-pill=${i}></sw-badge>`:o`<span class="pillcall ${i}" data-wk-call-pill=${i}>${ne(i,e.text)}${a!==null?o` · <span class="dur">${qe(a)}</span>`:l}</span>`}function pn(e,t){const s=_e(e,t),i=s.text,n=[ke(t.id,s.places),t.technical?xe(t.sync_state,i):""].filter(Boolean).join(" · "),r=s.rights.call&&t.online&&t.call_state==="ringing"&&Q(s.policy,s.rights);return o`<div class="row" data-wk-station=${t.id} data-status=${Dt(t)}>
    <button type="button" class="rowmain" data-wk-open=${t.id} @click=${()=>s.open(t.id)}>
      ${rn(s,t)}
      <span class="rowtext"><span class="t"><span class="sdot ${t.online?"":"off"}" aria-hidden="true"></span><b>${t.name}</b></span>${n?o`<span class="s">${n}</span>`:l}</span>
    </button>
    <div class="rowside">
      ${Ae(s,t)}
      <span class="seen">${i.seen.prefix} <bdi>${B(s,t)}</bdi></span>
      <div class="rowacts">
        ${r?ae(s,t,"answer","ok","phone",i.call.answer):l}${Ue(s,t)}
      </div>
      <sw-icon name="chevron" size=${16} aria-hidden="true"></sw-icon>
    </div>
  </div>`}function wn(e,t){return o`<sw-card flush class="rows-card"><div class="rows" data-wk-rows>${Ot(t,s=>s.id,s=>pn(e,s))}</div></sw-card>`}function fn(e,t){return o`<div class="grid" data-wk-grid>${Ot(t,s=>s.id,s=>un(e,s))}</div>`}function mn(e,t){const s=e.text,i=d=>d,a=t.some(d=>d.technical),n=o`<span style="color:var(--sw-text-3)">—</span>`,r=e.table==="compact"||e.table==="none",c=[{key:"name",label:s.table.station,render:d=>o`<wk-action-button tone="quiet" data-wk-open=${i(d).id} @click=${()=>e.open(i(d).id)}>${i(d).name}</wk-action-button>`},{key:"status",label:s.table.status,render:d=>{const h=i(d),f=o`<sw-badge kind=${h.online?"live":"offline"} label=${h.online?s.status.online:s.status.offline}></sw-badge>`;if(!r)return f;const w=Ae(e,h,!0),k=h.online?l:o`<small style="color:var(--sw-text-3);font-size:var(--sw-fs-xs)"><bdi>${B(e,h)}</bdi></small>`;return w===l&&k===l?f:o`<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:var(--sw-s-1)">${f}${w}${k}</span>`}}];return r||c.push({key:"call",label:s.table.call,render:d=>Ae(e,i(d),!0)}),c.push({key:"actions",label:s.table.actions,render:d=>{const h=i(d),f=_e(e,h),w=f.rights.call&&h.online&&h.call_state==="ringing"&&Q(f.policy,f.rights);return o`<span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--sw-s-2);max-inline-size:190px">${w?ae(f,h,"answer","ok","phone",s.call.answer):l}${Ue(f,h)}</span>`}}),r||c.push({key:"place",label:s.table.place,render:d=>o`<span style="display:inline-block;white-space:normal;max-inline-size:130px;vertical-align:middle">${ke(i(d).id,e.places)||"—"}</span>`},{key:"seen",label:s.table.seen,render:d=>o`<bdi>${B(e,i(d))}</bdi>`}),e.table==="full"&&c.push({key:"doors",label:s.table.doors,render:d=>o`<span style="display:inline-block;white-space:normal;max-inline-size:120px;vertical-align:middle">${ye(i(d)).map(h=>Ie(h,s)).join(", ")||"—"}</span>`}),a&&(c.push({key:"sync",label:s.table.sync,render:d=>i(d).technical?o`<sw-badge kind=${Ne(i(d).sync_state)} label=${xe(i(d).sync_state,s)}></sw-badge>`:n}),e.table==="full"&&c.push({key:"model",label:s.table.model,ltr:!0,render:d=>{const h=i(d).technical;return h?.model||h?.firmware?o`<span style="display:inline-block;vertical-align:middle">${h.model?o`<span style="display:block">${h.model}</span>`:l}${h.firmware?o`<span style="display:block;color:var(--sw-text-3)">${h.firmware}</span>`:l}</span>`:n}})),c}function gn(e,t){const s=t.technical;if(!s)return l;const i=e.text,a=s.reconciled_at&&/(Z|[+-]\d\d:\d\d)$/.test(s.reconciled_at)?Mt(Date.parse(s.reconciled_at),e.now,je(e,t)??void 0,i):"",n=s.clock?.skew_seconds,r=n==null?"":Math.abs(n)<=2?i.tech.clockOk:p(i.tech.clockDrift,{n:Math.round(n)}),c=s.event_status?.stream,d=c?c==="connected"?i.tech.streamOk:["disconnected","unavailable","stopped","authentication_failed"].includes(c)?i.tech.streamDown:i.tech.streamUnknown:"";return o`<section class="dsec" data-wk-dsec="technical">
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${i.drawer.technical}</h4>
    <dl class="kv">
      <dt>${i.tech.sync}</dt>
      <dd><sw-badge kind=${Ne(t.sync_state)} label=${xe(t.sync_state,i)}></sw-badge>${a?o` · <bdi>${a}</bdi>`:l}</dd>
      ${s.model?o`<dt>${i.tech.model}</dt><dd><code>${s.model}</code></dd>`:l}
      ${s.firmware?o`<dt>${i.tech.firmware}</dt><dd><code>${s.firmware}</code></dd>`:l}
      <dt>${i.tech.relays}</dt>
      <dd>${p(i.tech.relaysValue,{n:t.locks.length,mode:t.lock_enabled?i.tech.relayOn:i.tech.relayOff})}</dd>
      ${an(t.id)}
      ${r?o`<dt>${i.tech.clock}</dt><dd>${r}</dd>`:l} ${d?o`<dt>${i.tech.stream}</dt><dd>${d}</dd>`:l}
      ${t.errors?o`<dt>${i.tech.lastError}</dt><dd>${t.errors.last_error?o`<code data-wk-last-error>${t.errors.last_error}</code>`:o`<span class="muted">${i.tech.none}</span>`}</dd>`:l}
      ${t.errors?.scan_error?o`<dt>${i.tech.scanError}</dt><dd><code>${t.errors.scan_error}</code></dd>`:l}
    </dl>
    <wk-deep-links place="station"></wk-deep-links>
    ${Be(e,t)?l:o`<wk-station-maintenance .station=${t} ?live=${e.live}></wk-station-maintenance>`}
  </section>`}function Qt(e,t){const s=e.text.prog;if(t.state==="ready")return l;const i=t.state==="unsupported"?s.unsupported:t.state==="busy"?s.busy:t.state==="error"?s.unavailable:s.loading;return o`<div class="muted" role="status" data-wk-fetch=${t.state}>${i}${t.state==="error"||t.state==="busy"?o` · <wk-action-button tone="quiet" @click=${()=>e.retryDetail()}>${e.text.retry}</wk-action-button>`:l}</div>`}function vn(e,t,s){const i=e.text;if(!s||s.programs.state!=="ready")return s?Qt(e,s.programs):o`<div class="muted" role="status" data-wk-fetch="loading">${i.prog.loading}</div>`;const a=ai(s.programs.data,t,i);return a.length?o`${a.map(n=>o`<div class="prog" data-wk-program=${n.door}>
      <div class="ph">
        <span>${n.name}</span>
        ${n.none?o`<sw-badge kind="neutral" label=${i.prog.none}></sw-badge>`:o`<sw-badge kind=${n.removing?"stale":n.enabled?"live":"offline"} label=${n.removing?i.prog.removing:n.enabled?i.prog.on:i.prog.off}></sw-badge>${n.status&&n.enabled&&!n.removing?o`<sw-badge kind="recorded" label=${n.status}></sw-badge>`:l}`}
      </div>
      ${n.hours.map(r=>o`<div class="line">${i.prog.hours}: <bdi>${r}</bdi></div>`)}
      ${n.holidays?o`<div class="line muted">${p(i.prog.holidays,{n:n.holidays})}</div>`:l}
      ${n.error?o`<div class="line"><sw-badge kind="error" label=${i.prog.error}></sw-badge></div>`:l}
      ${!n.none&&n.unreadable?o`<div class="line muted">${i.prog.unknownShape}</div>`:l}
    </div>`)}`:l}function bn(e,t){const s=e.text;if(!t)return l;if(t.codes.state!=="ready")return o`<div class="prog">${Qt(e,t.codes)}</div>`;const i=ni(t.codes.data,s);return o`<div class="prog" data-wk-codes=${i.state}>
    <div class="ph"><span>${s.prog.codes}</span><sw-badge kind=${i.state==="set"?"live":i.state==="unset"?"offline":"unknown"} label=${i.label}></sw-badge></div>
    ${i.slots.length>1?i.slots.map(a=>o`<div class="line">${a.label}: ${a.state==="set"?s.prog.codeConfigured:a.state==="unset"?s.prog.codeNotConfigured:s.prog.codeUnknown}</div>`):l}
  </div>`}function $n(e,t){if(!t.technical||Be(e,t))return l;const s=e.features.door_programs!==!1,i=e.features.public_codes!==!1;if(!s&&!i)return l;const a=e.text,n=e.detail[t.id];return o`<section class="dsec" data-wk-dsec="settings">
    <button type="button" class="toggle" aria-expanded=${String(e.detailOpen)} data-wk-settings-toggle @click=${()=>e.toggleDetail()}>
      <sw-icon name="chevronDown" size=${14}></sw-icon><span>${a.drawer.doorSettings}</span>
    </button>
    ${e.detailOpen?o`${s&&ye(t).length?vn(e,t,n):l}${i?bn(e,n):l}`:l}
    ${e.detailOpen?kn(e,t):l}
  </section>`}function kn(e,t){const s=j(A(e),t.id,"writes_schedules");return s.allowed?o`<wk-door-tech .station=${t} ?live=${e.live} @door-tech-changed=${()=>e.retryDetail()}></wk-door-tech>`:o`<div class="prog">${Ee("schedules",s,"schedules")}</div>`}function yn(e,t){const s=ks().row,i=ys(A(e),t.id);if(i.status==="not_reported")return l;const a=i.checkedAt&&/Z$/.test(i.checkedAt)?Mt(Date.parse(i.checkedAt),e.now,je(e,t)??void 0,e.text):"",n=i.healthSource?p(s.healthFrom,{state:t.online?e.text.status.online:e.text.status.offline,source:i.healthSource}):"";return o`<section class="dsec" data-wk-dsec="caps" data-caps-status=${i.status} data-caps-read-only=${i.readOnly?"true":"false"}>
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${s.title}</h4>
    ${i.status!=="chips"?o`<span class="muted" data-wk-caps-note>${i.note}</span>`:o`<dl class="kv">
            <dt>${s.provider}</dt><dd data-wk-caps-provider><bdi>${i.provider}</bdi></dd>
            <dt>${s.model}</dt><dd data-wk-caps-model><bdi>${i.model}</bdi></dd>
            <dt>${s.firmware}</dt><dd data-wk-caps-firmware><bdi>${i.firmware}</bdi></dd>
            <dt>${s.checked}</dt><dd data-wk-caps-checked><bdi>${a||s.unknown}</bdi></dd>
            ${n?o`<dt>${s.health}</dt><dd data-wk-caps-health=${t.online?"online":"offline"}>${n}</dd>`:l}
            ${i.relays!==null?o`<dt>${s.relays}</dt><dd data-wk-caps-relays>${i.relays}</dd>`:l}
          </dl>
          ${i.readOnly?o`<span class="muted" role="note" data-wk-caps-read-only>${s.readOnly}</span>`:l}
          <div class="capchips" data-wk-caps-chips>${i.chips.map(r=>o`<sw-badge kind=${r.kind==="supported"?"live":r.kind==="unsupported"?"offline":"unknown"} label=${`${r.label} · ${r.state}`} data-wk-cap=${r.cap} data-cap-state=${r.kind}></sw-badge>`)}</div>
          ${i.note?o`<span class="muted" data-wk-caps-stale>${i.note}</span>`:l}`}
  </section>`}function xn(e,t){const s=ti(t.id,Ve.events==="smplwise",C("access.events.read")),i=si(t,Ve.schedules==="smplwise",C("access.stations.read"));return!s&&!i?l:o`<div class="evlink">
    ${s?o`<wk-action-button tone="quiet" icon="history" href=${s} data-wk-station-events=${t.id}>${ii("stationEvents")}</wk-action-button>`:l}
    ${i?o`<wk-action-button tone="quiet" icon="calendar" href=${i} data-wk-station-schedules=${t.id}>${e.text.drawer.schedules}</wk-action-button>`:l}
  </div>`}function _n(e,t){const s=_e(e,t),i=s.text,a=We(s,t),n=ke(t.id,s.places),r=Be(s,t)?[]:ye(t),c=s.rights.call||Q(s.policy,s.rights)&&(t.online?["ringing","in_call","ending"].includes(t.call_state):!1),d=t.online&&["ringing","in_call","ending"].includes(t.call_state),h=s.actions.tts[t.id],f=h?Lt(h,i):"",w=s.liveArea?.(t)??null,k=j(A(s),t.id,"talk"),z=s.rights.call&&t.online&&k.allowed?s.dialControl?.(t,d):void 0;return o`
    ${w??o`<div class="live ${t.online?"":"off"}" data-wk-live data-still-state=${a}>
      ${a==="image"?o`<img src=${ve(s,t)} alt=${p(i.still.alt,{name:t.name})} decoding="async" @load=${()=>s.stillLoad?.(t.id,J(s,t))} @error=${()=>s.stillError(t.id,J(s,t))} />`:Vt(s,t,a)}
      ${a==="image"?o`<span class="stamp"><bdi>${i.drawer.lastStill} · ${t.online?Et(s.poster):B(s,t)}</bdi></span>`:l}
      <div class="ov"><span class="t"><sw-icon name="play" size=${16}></sw-icon>${i.drawer.liveClassic}</span><wk-action-button icon="window" href=${V()} data-wk-classic-link>${i.drawer.openClassic}</wk-action-button></div>
    </div>`}
    <div class="meta">${n?o`<span>${n}</span>`:l}<span>${i.seen.prefix} <bdi>${B(s,t)}</bdi></span></div>
    ${xn(s,t)}
    ${Zt(s,t,!0)}
    ${c?o`<section class="dsec" data-wk-dsec="call">
          <h4>${$e("phone",14)}${i.drawer.call}</h4>
          ${d?o`${Jt(s,t,!0)}${t.call_state==="in_call"?Yt(s,t,!0):l}`:o`<div class="callrow"><span class="cs muted">${i.call.none}</span>${s.rights.call&&t.online&&z===void 0&&k.allowed?o`<wk-action-button tone="dashed" icon="phone" href=${V()} data-wk-dial>${i.call.dial}</wk-action-button>`:l}</div>`}
          ${s.rights.call&&t.online&&!k.allowed?Ee("talk",k,"talk"):l}
          ${z??l}
        </section>`:l}
    ${r.length||s.rights.door?o`<section class="dsec" data-wk-dsec="doors">
          <h4><sw-icon name="door" size=${14}></sw-icon>${i.drawer.doors}</h4>
          ${r.length?r.map(m=>{const ze=s.detail[t.id]?.programs.data?.programs.find(y=>y.door===m.physical_index)?.execution?.status==="held_acknowledged";return o`<div class="doorrow" data-wk-doorrow=${m.physical_index}>
                  <span class="dn">${Ie(m,i)}</span>
                  <span class="ds">${ze?o`<sw-icon name="clock" size=${12}></sw-icon>${i.prog.state.held_acknowledged}`:l}</span>
                  ${s.rights.door&&!Te(A(s),t.id,m.physical_index).allowed?Ee(m.physical_index===2?"relay2":"door",Te(A(s),t.id,m.physical_index),`door-${m.physical_index}`):s.rights.door?o`<wk-action-button
                        icon="unlock"
                        data-wk-door=${`${t.id}/${m.physical_index}`}
                        data-state=${s.actions.isHeld(`${t.id}/${m.physical_index}`)?"held":s.actions.releasing.has(`${t.id}/${m.physical_index}`)?"sending":"idle"}
                        ?busy=${s.actions.releasing.has(`${t.id}/${m.physical_index}`)}
                        ?disabled=${!s.live||!t.online||s.actions.releasing.has(`${t.id}/${m.physical_index}`)||s.actions.isHeld(`${t.id}/${m.physical_index}`)}
                        @click=${ge(()=>s.door(t,m.physical_index))}
                        >${s.actions.isHeld(`${t.id}/${m.physical_index}`)?i.door.held:s.actions.releasing.has(`${t.id}/${m.physical_index}`)?i.door.sending:i.door.open}</wk-action-button
                      >`:l}
                </div>`}):o`<span class="muted">${i.door.none}</span>`}
        </section>`:l}
    ${yn(s,t)}
    ${s.rights.announce?o`<section class="dsec" data-wk-dsec="announce">
          <h4><sw-icon name="volume" size=${14}></sw-icon>${i.drawer.announce}</h4>
          <div class="callrow"><span class="cs muted" data-wk-announce-state>${f||i.drawer.announceHint}</span><wk-action-button icon="volume" data-wk-announce-at=${t.id} ?disabled=${!s.live||!t.online} @click=${ge(()=>s.announce(t.id))}>${i.announce}</wk-action-button></div>
        </section>`:l}
    ${sn(t.id,t.zone)}
    ${gn(s,t)} ${$n(s,t)}
  `}var zn=Object.defineProperty,Sn=Object.getOwnPropertyDescriptor,v=(e,t,s,i)=>{for(var a=i>1?void 0:i?Sn(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(a=(i?r(t,s,a):r(a))||a);return i&&a&&zn(t,s,a),a};const Xt="sw.wiskey.stations.view",es="sw.wiskey.stations.treeCollapsed",mt=3e4;function ts(e){try{return localStorage.getItem(e)}catch{return null}}function gt(e,t){try{localStorage.setItem(e,t)}catch{}}const On=()=>{const e=ts(Xt);return e==="list"||e==="table"?e:"cards"},Tn=()=>{try{const e=JSON.parse(ts(es)??"[]");return new Set(Array.isArray(e)?e.filter(t=>typeof t=="string"):[])}catch{return new Set}},we={kind:"iana",name:"Asia/Jerusalem"},vt=[{id:"d1",name:"שער ראשי",online:!0,call_state:"ringing",sync_state:"synced",lock_enabled:!0,locks:[{physical_index:1,name:null}],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d2",name:"לובי",online:!0,call_state:"idle",sync_state:"synced",lock_enabled:!0,locks:[{physical_index:1,name:"כניסה"},{physical_index:2,name:"מחסום"}],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d3",name:"חניון",online:!0,call_state:"idle",sync_state:"pending",lock_enabled:!1,locks:[],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d4",name:"מחסן",online:!1,call_state:"unavailable",sync_state:"offline",lock_enabled:!0,locks:[{physical_index:1,name:null}],has_camera:!1,camera_entity:null,last_seen:"2026-09-26T19:02:00+03:00",zone:we,technical:null,errors:null}];let g=class extends I{constructor(){super(...arguments),this.feed=null,this.error="",this.forbidden=!1,this.filter="all",this.query="",this.view=On(),this.place="all",this.places=null,this.collapsed=Tn(),this.selected=null,this.sheet=!1,this.announceOpen=!1,this.announceFor="",this.policy=oi,this.features={},this.caps=Ct,this.capsKey="",this.detail={},this.detailOpen=!1,this.now=Date.now(),this.poster=Date.now(),this.failed={},this.picture=Se(de.me?.user?.id),this.liveFailed={},this.liveTimer=0,this.settings=null,this.stills=new Ti(()=>{this.failed=Object.fromEntries(Object.entries(this.stills.recs).filter(([,e])=>e.bad).map(([e,t])=>[e,t.bad])),this.requestUpdate()},(e,t)=>Ce(e,t)),this.table=tt(typeof window>"u"?1440:window.innerWidth),this.mediaMode="off",this.media={},this.mediaAt={},this.cardPage=1,this.perPage=0,this.fitObserver=null,this.fitGrid=null,this.mqd=typeof matchMedia=="function"?matchMedia("(min-width: 1101px)"):null,this.lists=new Fi(this,()=>{this.cardPage=1}),this.clock=new ri,this.actions=new me({release:(e,t)=>zs(e,t),signal:(e,t)=>_s(e,t),station:e=>this.list().find(t=>t.id===e),live:()=>this.isLive(),now:()=>Date.now(),tick:()=>performance.now(),after:(e,t)=>window.setTimeout(e,t),cancel:e=>window.clearTimeout(e),changed:()=>this.requestUpdate(),refetch:()=>void this.load(),stamp:()=>xs(new Date)}),this.stop=null,this.stopRoute=null,this.poll=0,this.tickTimer=0,this.posterTimer=0,this.loading=!1,this.loadAgain=!1,this.placesKey="",this.detailAt={},this.mqc=typeof matchMedia=="function"?matchMedia(`(max-width: ${li}px)`):null,this.mqm=typeof matchMedia=="function"?matchMedia(`(max-width: ${di}px)`):null,this.mqn=typeof matchMedia=="function"?matchMedia(`(max-width: ${ci-1}px)`):null,this.onMedia=()=>{this.table=tt(window.innerWidth)},this.onFitMedia=()=>{this.perPage=0,this.watchFit()},this.onPicture=()=>{this.picture=Se(de.me?.user?.id),this.requestUpdate()},this.onPictureToggle=e=>{const t=e.detail;t?.stationId&&this.setPicture(Ci(this.picture,t.stationId,t.mode))},this.onPictureFailed=e=>{const t=e.detail?.stationId;!t||this.liveFailed[t]||(this.liveFailed={...this.liveFailed,[t]:Date.now()},this.armLiveRetry())}}connectedCallback(){if(super.connectedCallback(),this.mqc?.addEventListener("change",this.onMedia),this.mqm?.addEventListener("change",this.onMedia),this.mqn?.addEventListener("change",this.onMedia),this.mqd?.addEventListener("change",this.onFitMedia),this.stopRoute=Ss(e=>this.onRoute(e)),window.addEventListener(st,this.onPicture),this.picture=Se(de.me?.user?.id),!!ie()){if(!C("access.read")){this.forbidden=!0;return}this.load(),this.readFeatures(),this.posterTimer=window.setInterval(()=>{document.hidden||(this.poster=Date.now())},hi),this.stop=Os(e=>{e.type==="intercom_tts"?this.actions.noteTts(e.status):e.type!=="heartbeat"&&this.load()},e=>{this.setPolling(!e),e&&this.load()}),this.schedule()}}disconnectedCallback(){super.disconnectedCallback(),this.mqc?.removeEventListener("change",this.onMedia),this.mqm?.removeEventListener("change",this.onMedia),this.mqn?.removeEventListener("change",this.onMedia),this.mqd?.removeEventListener("change",this.onFitMedia),window.removeEventListener(st,this.onPicture),window.clearTimeout(this.liveTimer),this.stills.dispose(),this.fitObserver?.disconnect(),this.fitObserver=null,this.fitGrid=null,this.stop?.(),this.stop=null,this.stopRoute?.(),this.stopRoute=null,this.setPolling(!1),window.clearInterval(this.posterTimer),window.clearTimeout(this.tickTimer),this.actions.dispose()}willUpdate(e){(e.has("filter")||e.has("query")||e.has("place"))&&(this.cardPage=1)}updated(e){(e.has("selected")||e.has("detailOpen"))&&this.maybeLoadDetail(),(e.has("selected")||e.has("mediaMode"))&&this.maybeLoadMedia(),this.watchFit()}watchFit(){const e=this.mqd?.matches&&this.effectiveView()==="cards"?this.renderRoot.querySelector(".main > .grid"):null;if(e!==this.fitGrid){if(this.fitObserver?.disconnect(),this.fitGrid=e,!e){this.perPage&&(this.perPage=0);return}typeof ResizeObserver>"u"||(this.fitObserver=new ResizeObserver(()=>requestAnimationFrame(()=>this.measureFit())),this.fitObserver.observe(e))}}measureFit(){const e=this.fitGrid;if(!e||!e.isConnected)return;const t=getComputedStyle(e),s=parseFloat(t.rowGap)||0,i=(parseFloat(t.paddingBlockStart)||0)+(parseFloat(t.paddingBlockEnd)||0),a=Math.max(1,t.gridTemplateColumns.split(" ").filter(Boolean).length),n=[...e.querySelectorAll(":scope > .card")];if(!n.length)return;const r=Math.max(...n.map(h=>h.offsetHeight));if(!r)return;const c=Math.max(1,Math.floor((e.clientHeight-i+s)/(r+s))),d=a*c;d!==this.perPage&&(this.perPage=d)}setPolling(e){window.clearInterval(this.poll),this.poll=e?window.setInterval(()=>void this.load(),ui):0}schedule(){window.clearTimeout(this.tickTimer),this.tickTimer=window.setTimeout(()=>{this.now=Date.now(),this.clock.observe(this.list(),this.now),this.actions.prune(),this.schedule()},this.clock.active?1e3:2e4)}onRoute(e){if(e.mode!=="wiskey")return;const t=e.params.get("station");t&&t!==this.selected?(this.selected=t,this.detailOpen=!1):!t&&this.selected&&(this.selected=null,this.detailOpen=!1)}demo(){return!ie()}list(){return this.demo()?vt:this.feed?.stations??[]}isLive(){return!this.demo()&&this.feed?.state==="ready"&&this.feed.fresh!==!1}rights(){return this.demo()?At:pi(Ye,this.policy,C)}async load(){if(this.loading){this.loadAgain=!0;return}this.loading=!0;try{do{this.loadAgain=!1;try{const e=await Fs();this.feed=e,this.error="",this.forbidden=!1,this.afterLoad(e)}catch(e){e instanceof U&&e.status===403?this.forbidden=!0:this.error=De(e)}}while(this.loadAgain)}finally{this.loading=!1}}afterLoad(e){this.now=Date.now(),this.clock.observe(e.stations??[],this.now),this.actions.dropStaleArm(),this.readPolicy(),this.readCaps(e.stations??[]),this.ensurePlaces(e.stations??[]),this.maybeLoadMedia(),this.schedule()}async readPolicy(){try{const e=await Me();this.settings=e,this.policy=wi(e),this.mediaMode=Ts(e)}catch{}}async readFeatures(){try{const e=await Is();this.features=Object.fromEntries(Object.entries(e.features??{}).map(([t,s])=>[t,s.available]))}catch{}}async readCaps(e){const t=e.map(i=>`${i.id}:${i.technical?.model??""}:${i.technical?.firmware??""}`).sort().join("|"),s=this.capsKey!==""&&t!==this.capsKey;this.capsKey=t,this.caps=Cs(await Ps(s))}async ensurePlaces(e){const t=e.filter(i=>i.camera_entity),s=t.map(i=>`${i.id}:${i.camera_entity}`).sort().join("|");if(s!==this.placesKey){if(this.placesKey=s,!t.length||!C("devices.read")){this.places=null;return}try{const[i,a]=await Promise.all([qs(),Rs(t.map(n=>n.camera_entity))]);if(s!==this.placesKey)return;this.places=fi(e,i,a.entities)}catch{this.places=null}}}maybeLoadDetail(){const e=this.selected;if(!e||!this.detailOpen||this.demo()||!this.list().find(i=>i.id===e)?.technical)return;const s=this.detailAt[e]??0;this.detail[e]&&Date.now()-s<mt||this.loadDetail(e)}async loadDetail(e){this.detailAt={...this.detailAt,[e]:Date.now()};const t={state:"loading",data:null};this.detail={...this.detail,[e]:{programs:t,codes:t}};const s=a=>this.detail={...this.detail,[e]:{...this.detail[e],...a}},i=(a,n)=>a.state==="ready"&&n?{state:"ready",data:n}:a.state==="unsupported"?{state:"unsupported",data:null}:a.last_error==="busy"||a.last_error==="rate_limited"||a.last_error==="timeout"?{state:"busy",data:null}:{state:"error",data:null};if(this.features.door_programs!==!1)try{const a=await qt(e);s({programs:i(a,a.programs)})}catch{s({programs:{state:"error",data:null}})}else s({programs:{state:"unsupported",data:null}});if(this.features.public_codes!==!1)try{const a=await Rt(e);s({codes:i(a,a.codes)})}catch{s({codes:{state:"error",data:null}})}else s({codes:{state:"unsupported",data:null}})}maybeLoadMedia(){const e=this.selected;!e||this.mediaMode==="off"||this.demo()||this.media[e]!==void 0&&Date.now()-(this.mediaAt[e]??0)<mt||(this.mediaAt={...this.mediaAt,[e]:Date.now()},Ls(e).then(t=>this.media={...this.media,[e]:t}).catch(()=>this.media={...this.media,[e]:null}))}posterOf(e){const t=this.stills.bust(e.id,this.poster);return!e.camera_entity||this.demo()||!ce("go2rtc")||this.failed[e.id]===t?"":Ce(e.id,t)}liveArea(e,t){if(this.mediaMode==="off")return null;const s=this.media[e.id];if(!s||s.state!=="ready")return null;const i=!!s.video?.allowed&&Object.keys(s.video.paths).length>0&&j(this.caps,e.id,"video").allowed,a=!!s.talk?.available&&j(this.caps,e.id,"talk").allowed;if(!i&&!a)return null;const n=!t.rights.call,r=n&&t.rights.talk&&!a&&j(this.caps,e.id,"talk").allowed;return o`<wk-station-live
      data-wk-live-native
      .stationId=${e.id}
      .stationName=${e.name}
      .media=${{...s,video:i?s.video:null,talk:a?s.talk:s.talk?{...s.talk,available:!1}:s.talk}}
      .poster=${this.posterOf(e)}
      .live=${t.live&&e.online}
      .talkHere=${n}
      .classicHref=${r?V():""}
      .classicLabel=${t.text.talk.classic}
    ></wk-station-live>`}dialControl(e,t,s){const i=Je(this.mediaMode,this.media[e.id]);if(i.kind==="legacy")return;const a=se().dial;return i.kind==="native"?o`<div class="dialnative">
        <wk-talk-button
          dial
          data-wk-dial="native"
          .stationId=${e.id}
          .talk=${this.media[e.id]?.talk??null}
          .live=${s.live&&e.online}
          .idleLabel=${t?a.talk:a.dial}
        ></wk-talk-button>
        <wk-action-button tone="quiet" icon="window" href=${V()} data-wk-dial-classic="secondary">${a.classic}</wk-action-button>
      </div>`:o`<div class="callrow" data-wk-dial="reason" data-reason=${i.reason}>
      <span class="cs muted dialwhy" data-wk-dial-reason role="status">${a.reasons[i.reason]}</span>
      <wk-action-button tone="dashed" icon="window" href=${V()} data-wk-dial-classic>${a.classic}</wk-action-button>
    </div>`}talkControl(e,t,s){if(this.mediaMode==="video_talk")return t?Je(this.mediaMode,this.media[e.id]).kind!=="legacy"&&s.rights.call?l:this.liveArea(e,s)?l:void 0:!C("access.call")||!e.online?void 0:o`<wk-action-button icon="mic" data-wk-talk="drawer" label=${se().talk.openDrawer} @click=${i=>{i.stopPropagation(),this.open(e.id)}}>${se().talk.openDrawer}</wk-action-button>`}setPicture(e){this.picture=e,this.liveFailed={},Pi(de.me?.user?.id,e)}cardPicture(e){if(!e.camera_entity||this.demo())return null;const t=qi(this.picture,e.id),s=this.mediaMode==="off"||t!=="live"?void 0:Ri(e.id);return{...Li(t,{mediaMode:this.mediaMode,canLive:C("video.live")&&ce("go2rtc"),hasCamera:!0,online:e.online,capsVideo:j(this.caps,e.id,"video").allowed,video:s===void 0?void 0:Ei(s,Es(this.settings),Oe(this.settings)),drawer:this.selected===e.id&&this.mediaMode!=="off",failedAt:this.liveFailed[e.id]??0,now:Date.now()}),mode:t}}armLiveRetry(){window.clearTimeout(this.liveTimer);const e=Object.values(this.liveFailed);e.length&&(this.liveTimer=window.setTimeout(()=>{const t=Date.now();this.liveFailed=Object.fromEntries(Object.entries(this.liveFailed).filter(([,s])=>t-s<it)),this.armLiveRetry()},Math.max(0,Math.min(...e)+it-Date.now())+50))}renderPictureChoice(e){const t=Ai({mediaMode:this.mediaMode,canLive:!this.demo()&&C("video.live")&&ce("go2rtc"),cameras:e.filter(a=>a.camera_entity).length});if(t.kind==="hidden")return l;const s=se().picture,i=t.kind==="off";return o`<span class="picture" data-wk-picture-choice=${i?"off":"on"}>
      <sw-segmented
        data-wk-picture-all
        label=${s.group}
        ?disabled=${i}
        value=${i?"still":this.picture.all}
        .options=${[{value:"still",label:s.still,icon:o`<sw-icon name="image" size=${15}></sw-icon>`,attrs:{"data-picture":"still"},...i?{title:s.offHint}:{}},{value:"live",label:s.live,icon:o`<sw-icon name="live" size=${15}></sw-icon>`,attrs:{"data-picture":"live"},...i?{title:s.offHint}:{}}]}
        @change=${a=>this.setPicture(Di(this.picture,a.detail.value))}
      ></sw-segmented>
      ${i?o`<span class="why" data-wk-picture-off title=${s.offHint}>${s.off}</span>`:l}
    </span>`}open(e){this.selected!==e&&(this.selected=e,this.detailOpen=!1,this.syncRoute(e))}closeDrawer(){this.selected=null,this.detailOpen=!1,this.syncRoute(null)}syncRoute(e){const t=As();if(t.mode!=="wiskey")return;const s=new URLSearchParams(t.params);e?s.set("station",e):s.delete("station"),Ds(t.path,s)}setView(e){this.view=e,gt(Xt,e)}toggleFloor(e){const t=new Set(this.collapsed);t.has(e)?t.delete(e):t.add(e),this.collapsed=t,gt(es,JSON.stringify([...t]))}pickPlace(e){this.place=e,this.sheet=!1}ctx(){const e=this.features,t={text:O(),now:this.now,defaultZone:this.feed?.default_zone??null,live:this.isLive(),rights:this.rights(),policy:this.policy,places:this.places,actions:this.actions,clock:this.clock,table:this.table,media:this.demo()?!1:ce("go2rtc"),poster:this.poster,failed:this.failed,selected:this.selected,detail:this.detail,detailOpen:this.detailOpen,features:e,caps:this.caps,open:s=>this.open(s),door:(s,i)=>void this.actions.askRelease(s.id,i),call:(s,i,a)=>this.actions.tapCall(s.id,i,a.detail),announce:s=>{this.announceFor=s,this.announceOpen=!0},stillError:(s,i)=>this.stills.failed(s,i),stillBust:s=>this.stills.bust(s,this.poster),stillLoading:s=>this.stills.phase(s,this.poster)==="loading",stillLoad:(s,i)=>this.stills.loaded(s,i),picture:s=>this.cardPicture(s),toggleDetail:()=>this.detailOpen=!this.detailOpen,retryDetail:()=>{this.selected&&this.loadDetail(this.selected)}};return this.mediaMode!=="off"&&(t.liveArea=s=>this.liveArea(s,t),t.talkControl=(s,i)=>this.talkControl(s,i,t),t.dialControl=(s,i)=>this.dialControl(s,i,t)),t}render(){const e=O();if(this.forbidden&&ie())return o`<sw-page heading=${e.title}><div data-wk-stations data-wk-state="forbidden"><sw-state-panel state="forbidden" heading=${e.states.forbidden} data-wk-panel="forbidden"></sw-state-panel></div></sw-page>`;if(!this.demo()&&!this.feed)return o`<sw-page heading=${e.title}><div data-wk-stations data-wk-state=${this.error?"error":"loading"}>${this.error?o`<sw-state-panel state="error" heading=${e.states.error} hint=${this.error} actionLabel=${e.retry} data-wk-panel="error" @action=${()=>void this.load()}></sw-state-panel>`:o`<sw-state-panel state="loading" heading=${e.states.loading} data-wk-panel="loading"></sw-state-panel>`}</div></sw-page>`;const t=this.demo()?vt:this.feed.stations;if(t===null){const s=this.feed.state==="ready"?"error":this.feed.state,i=mi(s,e);return o`<sw-page heading=${e.title}>
        ${this.renderFeedBadge()}
        <div data-wk-stations data-wk-state=${`feed:${this.feed.state}`}>
          <sw-state-panel icon="door" state=${i.panel} heading=${i.heading} actionLabel=${i.settings&&Ye("system.configure")?e.states.toSettings:""} data-wk-panel=${`feed:${this.feed.state}`} @action=${()=>window.location.hash="#/system/diagnostics?tab=access-control"}></sw-state-panel>
        </div>
      </sw-page>`}return this.renderReady(t)}renderFeedBadge(){const e=O();if(this.demo())return o`<sw-badge slot="actions" kind="neutral" label=${e.demo} data-wk-feed="demo"></sw-badge>`;const t=this.feed;if(!t)return l;const s=t.state==="ready"&&t.fresh!==!1,i=s?"live":t.state==="connecting"?"unknown":t.state==="forbidden"?"forbidden":t.state==="error"?"error":t.stations?"stale":"offline",a=s?e.feed.live:t.state==="connecting"?e.feed.connecting:t.stations&&t.fetched_at?p(e.feed.stale,{ago:gi(t.fetched_at,this.now,e)||"…"}):e.feed.off;return o`<sw-badge slot="actions" kind=${i} label=${a} data-wk-feed=${s?"live":t.state}></sw-badge>`}effectiveView(){return this.table==="none"&&this.view==="table"?"list":this.view}renderReady(e){const t=O(),s=this.ctx(),i=vi(e,this.places,this.collapsed,t),a=i.length>0,n=a&&i.some(y=>y.id===this.place)?this.place:"all",r=bi(e,this.filter,this.query,n,this.places),c=$i(e),d=this.effectiveView(),h=e.filter(Ft).length,f=e.some(y=>y.online),w=e.length?"ready":"empty",k=i.find(y=>y.id===n)?.name??t.places.all,z=d==="cards"&&this.perPage>0&&this.lists.paged?this.perPage:0,m=z?Math.max(1,Math.ceil(r.length/z)):1,G=Math.min(Math.max(1,this.cardPage),m),ze=z?r.slice((G-1)*z,G*z):r;return o`<sw-page wide heading=${t.title} subheading=${ki(c,t)}>
      ${this.renderFeedBadge()}<wk-deep-links slot="actions" place="stations" mode="menu"></wk-deep-links>
      <div data-wk-stations data-wk-state=${w} data-view=${d} data-live=${String(s.live)} @picture-toggle=${this.onPictureToggle} @picture-failed=${this.onPictureFailed}>
        ${e.length?o`<div class="toolbar">
              <label class="search"><sw-icon name="search" size=${16}></sw-icon><input type="search" data-wk-search aria-label=${t.searchLabel} placeholder=${t.searchLabel} .value=${this.query} @input=${y=>this.query=y.target.value} /></label>
              ${s.rights.announce&&f?o`<wk-action-button icon="volume" data-wk-announce ?disabled=${!s.live} label=${t.announce} @click=${()=>s.announce("")}><span class="lbl">${t.announce}</span></wk-action-button>`:l}
              <wk-stations-maintenance .stations=${e} ?live=${s.live}></wk-stations-maintenance>
              ${d==="cards"?this.renderPictureChoice(e):l}
              <sw-view-switch data-wk-views label=${t.views.label} .value=${d} .options=${[{id:"cards",label:t.views.cards,icon:"grid"},{id:"list",label:t.views.list,icon:"list"},...this.table==="none"?[]:[{id:"table",label:t.views.table,icon:"table"}]]} @change=${y=>this.setView(y.detail)}></sw-view-switch>
            </div>`:l}
        <div class="layout ${a?"":"no-tree"}">
          ${a?o`<aside class="treecol"><sw-card flush><sw-place-tree data-wk-tree .rows=${i} .selected=${n} heading=${t.places.title} foldLabel=${t.places.fold} unfoldLabel=${t.places.unfold} @place-select=${y=>this.pickPlace(y.detail)} @place-toggle=${y=>this.toggleFloor(y.detail)}></sw-place-tree></sw-card></aside>`:l}
          <section class="main">
            ${e.length?o`<div class="chips" role="group" aria-label=${t.filters.label}>
                  ${a?o`<button type="button" class="chip places" data-wk-places-chip @click=${()=>this.sheet=!0}><sw-icon name="pin" size=${14}></sw-icon>${t.places.chip}: ${k}<sw-icon name="chevronDown" size=${12}></sw-icon></button>`:l}
                  ${yi.map(y=>o`<button type="button" class="chip" data-wk-filter=${y} aria-pressed=${String(this.filter===y)} @click=${()=>this.filter=y}>
                      ${y==="in_call"?$e("phone",14):l}${y==="all"?t.filters.all:y==="online"?t.filters.online:y==="attention"?t.filters.attention:t.filters.inCall}
                    </button>`)}
                  ${m>1?o`<sw-pager class="pager" data-wk-pager .page=${G} .pages=${m} @page-change=${y=>this.cardPage=y.detail.page}></sw-pager>`:l}
                </div>`:l}
            ${h&&d==="cards"&&s.rights.call?o`<div class="strip" role="status" data-wk-strip>
                  <span class="dot" aria-hidden="true"></span><span>${h===1?t.strip.one:p(t.strip.many,{n:h})}</span><span class="sp"></span>
                  <wk-action-button tone="quiet" icon="list" data-wk-strip-list @click=${()=>this.setView("list")}>${t.strip.toList}</wk-action-button>
                </div>`:l}
            ${this.renderContent(s,e,r,d,ze)}
          </section>
        </div>
      </div>
      ${this.renderSheet(i,n)} ${this.renderDrawer(s,e)} ${this.selected?l:this.renderDialogs(s,e)}
    </sw-page>`}renderContent(e,t,s,i,a=s){const n=e.text;return t.length?s.length?i==="table"?o`<sw-table class="tbl" dense data-wk-table .columns=${mn(e,t)} .rows=${s} .selected=${this.selected} @row-select=${r=>this.open(r.detail.id)}></sw-table>`:i==="list"?wn(e,s):fn(e,a):o`<sw-state-panel icon="door" compact state="empty" heading=${n.states.emptyFilter} data-wk-panel="empty-filter"></sw-state-panel>`:o`<sw-state-panel icon="door" state="empty" heading=${n.states.empty} data-wk-panel="empty"></sw-state-panel>`}renderSheet(e,t){const s=O();return e.length?o`<sw-drawer modal ?open=${this.sheet} heading=${s.places.sheet} data-wk-places-sheet @close=${i=>i.target===i.currentTarget&&(this.sheet=!1)}>
      <sw-place-tree .rows=${e} .selected=${t} heading=${s.places.title} foldLabel=${s.places.fold} unfoldLabel=${s.places.unfold} @place-select=${i=>this.pickPlace(i.detail)} @place-toggle=${i=>this.toggleFloor(i.detail)}></sw-place-tree>
    </sw-drawer>`:l}renderDrawer(e,t){const s=e.text,i=this.selected,a=i?t.find(r=>r.id===i):void 0,n=a?a.online?"live":"offline":"neutral";return o`<sw-drawer modal ?open=${!!i} heading=${a?.name??s.drawer.notFound} data-wk-drawer data-wk-drawer-station=${i??""} @close=${r=>r.target===r.currentTarget&&this.closeDrawer()}>
      ${i&&a?o`<sw-badge slot="action" kind=${n} label=${a.online?s.status.online:s.status.offline}></sw-badge>`:l}
      ${i?a?_n(e,a):o`<sw-state-panel compact state="forbidden" heading=${s.drawer.notFoundHint} data-wk-panel="scoped"></sw-state-panel>`:l}
      ${i?this.renderDialogs(e,t):l}
    </sw-drawer>`}renderDialogs(e,t){return o`${this.renderConfirm(e,t)}
    <wk-announce-dialog
      ?open=${this.announceOpen}
      .stations=${t.filter(s=>!Fe(this.caps,s.id))}
      .places=${this.places}
      .scope=${this.policy.announceScope}
      .phrases=${xi(this.policy,e.text)}
      .preselect=${this.announceFor}
      .tts=${this.actions.tts}
      @tts-status=${s=>this.actions.noteTts(s.detail)}
      @close=${s=>{s.target===s.currentTarget&&(this.announceOpen=!1)}}
    ></wk-announce-dialog>`}renderConfirm(e,t){const s=this.actions.confirm;if(!s)return l;const i=t.find(h=>h.id===s.stationId);if(!i)return l;const a=e.text,n=i.locks.find(h=>h.physical_index===s.lock)?.name?.trim(),r=_i(i.name),c=n?p(a.door.confirmNamed,{door:n,inPlace:r}):p(a.door.confirmPlain,{inPlace:r}),d=this.actions.releasing.has(`${i.id}/${s.lock}`);return o`<sw-dialog open ?locked=${d} heading=${a.door.confirmTitle} data-wk-release-dialog @close=${h=>h.target===h.currentTarget&&this.actions.cancelRelease()}>
      <p class="sentence" data-wk-release-sentence>${c}</p>
      <div slot="footer">
        <wk-action-button data-wk-release-cancel ?disabled=${d} @click=${()=>this.actions.cancelRelease()}>${a.door.cancel}</wk-action-button>
        <wk-action-button tone="primary" icon="unlock" data-wk-release-confirm ?busy=${d} ?disabled=${d||!e.live} @click=${()=>void this.actions.confirmRelease()}>${d?a.door.sending:a.door.send}</wk-action-button>
      </div>
    </sw-dialog>`}};g.styles=Sa;v([u()],g.prototype,"feed",2);v([u()],g.prototype,"error",2);v([u()],g.prototype,"forbidden",2);v([u()],g.prototype,"filter",2);v([u()],g.prototype,"query",2);v([u()],g.prototype,"view",2);v([u()],g.prototype,"place",2);v([u()],g.prototype,"places",2);v([u()],g.prototype,"collapsed",2);v([u()],g.prototype,"selected",2);v([u()],g.prototype,"sheet",2);v([u()],g.prototype,"announceOpen",2);v([u()],g.prototype,"announceFor",2);v([u()],g.prototype,"policy",2);v([u()],g.prototype,"features",2);v([u()],g.prototype,"caps",2);v([u()],g.prototype,"detail",2);v([u()],g.prototype,"detailOpen",2);v([u()],g.prototype,"now",2);v([u()],g.prototype,"poster",2);v([u()],g.prototype,"failed",2);v([u()],g.prototype,"picture",2);v([u()],g.prototype,"liveFailed",2);v([u()],g.prototype,"table",2);v([u()],g.prototype,"mediaMode",2);v([u()],g.prototype,"media",2);v([u()],g.prototype,"cardPage",2);v([u()],g.prototype,"perPage",2);g=v([N("wiskey-stations")],g);export{g as WiskeyStations};
