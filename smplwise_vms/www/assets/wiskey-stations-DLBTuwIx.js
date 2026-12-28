import{n as B,E as $,o as h,a as F,dz as os,z as Me,p as Ie,A as l,b as o,db as be,q as N,J,bF as kt,jW as $t,b7 as yt,mE as xt,c as U,bm as ke,bi as _t,bk as zt,bj as St,at as O,DO as rs,DP as ls,bX as ds,bW as cs,eI as hs,e as Oe,jQ as us,bU as se,jR as ps,dF as ws,DQ as fs,e$ as Ke,as as ms,u as Tt,bQ as gs,O as ae,DR as vs,C0 as bs,DS as ks,DT as $s,C3 as ys,DU as xs,t as Ge,ds as j,bV as $e,dB as Ce,dE as Fe,DV as Ot,dl as Ct,dm as Pe,DW as Pt,pK as Ve,DX as _s,t9 as zs,DY as Ss,m as de,g as Ts,dy as Os,dx as Cs,L as Ps,dn as qs,W as Ye,dp as As,dv as Rs,du as Es,cz as Ls,p0 as Ds,jP as Ms,dq as ce,DZ as Qe,dr as Is,Q as Fs,dN as Ns}from"./index-DLhdW910.js";import"./sw-table-CS1IyBJ1.js";import"./sw-place-tree-BCCa_0af.js";import"./sw-view-switch-DI4DGD2H.js";import"./sw-pager-D5ISjEq-.js";import{d as Hs,b as qt,c as At,g as js,a as Ws}from"./access-stations-D8KzCneL.js";import{T as Je,p as Bs,r as Us,l as Ks,t as Gs,a as he,f as Xe}from"./tts-default-D7bkBPKR.js";import{h as Ze,f as Vs,w as C,t as et,T as ue,A as Rt,g as tt,i as w,j as Et,k as Ys,n as Qs,l as Js,m as Xs,o as Zs,q as ea,s as ta,r as sa,U as aa,u as ne,v as qe,x as X,y as ye,z as xe,B as Lt,C as Ne,D as _e,E as Dt,F as V,G as Ae,N as Mt,H as It,I as Ft,J as Nt,K as ia,L as na,a as oa,O as Ht,Q as ra,R as la,V as jt,c as da,W as st,X as ca,Y as ha,Z as ua,_ as pa,$ as wa,a0 as fa,a1 as ma,p as ga,a2 as va,a3 as ba,a4 as ka,a5 as $a,a6 as ya,a7 as xa,a8 as _a,a9 as za,aa as Sa,ab as Ta}from"./access-parity-CBEYKMaI.js";import"./wk-talk-button-BGU-d8IV.js";import{s as Oa,e as Ca,C as Pa}from"./confirm-words-B1FA7ebv.js";import"./wk-deep-links-BE8Fb9QO.js";import{c as Te,S as qa,a as Aa,P as at,s as Ra,p as Ea,b as La,d as Da,v as Ma,L as it,g as Ia,e as Fa}from"./wk-station-picture-cwevOUO9.js";import{v as Na}from"./wiskey-validation-D-snoHyi.js";import{L as Ha}from"./long-lists-R4WARb_e.js";import{a as ja,p as Wa}from"./fit-rows-B4eckIyC.js";import"./sw-logo-art-PLtEZJxU.js";import"./schedules-logic-DcksALGR.js";import"./wiskey-format-DH2JtB2l.js";import"./wiskey-DCUQTi0D.js";import"./deep-links-BrKb3PC3.js";var Ba=Object.defineProperty,Ua=Object.getOwnPropertyDescriptor,y=(e,t,s,a)=>{for(var i=a>1?void 0:a?Ua(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&Ba(t,s,i),i};const Ka=6e4;let v=class extends F{constructor(){super(...arguments),this.open=!1,this.stations=[],this.places=null,this.scope="scope",this.phrases=[],this.preselect="",this.tts={},this.engines=null,this.enginesNote="",this.engine="",this.language="",this.message="",this.choice="",this.held=[],this.asked=null,this.askArmed=!1,this.sending=!1,this.result=null,this.locked=!1,this.retryAt=0,this.more=!1,this.sent=[],this.fixed=Je,this.preselected="",this.missingEngine=null,this.missingLanguage=null,this.loadedEngines=!1,this.enginesAt=0,this.timer=0}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.timer),clearTimeout(this.askTimer)}willUpdate(e){e.has("open")&&this.open?this.reset():this.open&&(e.has("stations")||e.has("places")||e.has("scope"))&&(this.held=Ze(this.held,this.choices()))}updated(e){e.has("open")&&this.open&&(!this.loadedEngines||Date.now()-this.enginesAt>Ka?this.loadEngines():this.applyFixed()),this.open&&!this.sending&&e.get("asked")!==void 0&&this.focusButton(this.asked?"[data-wk-announce-back]":"[data-wk-announce-send]")}reset(){this.message="",this.result=null,this.locked=!1,this.retryAt=0,this.sending=!1,this.more=!1,this.sent=[],this.asked=null,this.held=Ze([],this.choices());const e=this.preselect?`station:${this.preselect}`:this.held[0]?.key;this.choice=this.held.find(t=>t.key===e)?.key??""}online(){return this.stations.filter(e=>e.online)}choices(){return Vs(this.online(),this.places,this.scope,this.preselect||void 0)}current(){return this.held.find(e=>e.key===this.choice)}async loadEngines(){this.loadedEngines=!0,this.enginesAt=Date.now(),this.enginesNote="";try{const e=await os();e.tts&&e.tts.engines.length?(this.engines=e.tts,await this.applyFixed()):e.tts?this.enginesNote=C().announceDlg.noEngine:this.enginesNote=e.state==="unsupported"?C().announceDlg.enginesUnsupported:C().announceDlg.noEngine}catch(e){this.enginesNote=Me(e),this.loadedEngines=!1}}async applyFixed(){if(!this.engines?.engines.length)return;try{this.fixed=Bs(await Ie())}catch{this.fixed=Je}const e=Us(this.engines,this.fixed);this.engine=e.engine,this.language=e.language,this.preselected=e.engine,this.missingEngine=e.missingEngine,this.missingLanguage=e.missingLanguage,e.missingEngine&&(this.more=!0)}pickEngine(e){this.engine=e,this.language=Ks(this.engines,e,this.fixed),this.missingLanguage=null}busySeconds(){return Math.max(0,Math.ceil((this.retryAt-Date.now())/1e3))}startRetryClock(){window.clearInterval(this.timer),this.timer=window.setInterval(()=>{this.busySeconds()<=0?(window.clearInterval(this.timer),this.retryAt=0):this.requestUpdate()},1e3)}ready(){const e=et(this.message);return!!this.engine&&e>0&&e<=ue&&!this.sending&&!this.locked&&this.busySeconds()===0&&this.current()?.gone===!1}press(){const e=this.current();if(!(!this.ready()||!e)){if(e.kind==="station")return void this.send(e.stationIds);this.result=null,this.asked={name:e.name,stationIds:[...e.stationIds]},this.askArmed=!1,clearTimeout(this.askTimer),this.askTimer=setTimeout(()=>{this.askArmed=!0,this.asked&&!this.shadowRoot?.activeElement?.matches("wk-action-button")&&this.focusButton("[data-wk-announce-back]")},Rt)}}confirm(){const e=this.asked?.stationIds;!e||!this.askArmed||(this.asked=null,this.send(e))}async focusButton(e){const t=this.renderRoot.querySelector(e);await t?.updateComplete,t?.renderRoot.querySelector("button")?.focus()}async send(e){const t=tt(this.message);this.sending=!0,this.result=null;let s=[];try{s=await Hs({stationIds:e,engine_id:this.engine,language:this.language||null,message:t})}finally{this.sending=!1}for(const i of s)i.status&&this.dispatchEvent(new CustomEvent("tts-status",{detail:i.status,bubbles:!0,composed:!0}));this.sent=s.filter(i=>i.outcome==="sent").map(i=>i.station_id),this.result=this.summarize(s),s.some(i=>i.outcome==="unknown")&&(this.locked=!0);const a=s.filter(i=>i.code==="audio_busy").map(i=>i.retry_after_s??10);a.length&&!this.locked&&(this.retryAt=Date.now()+Math.min(...a)*1e3,this.startRetryClock())}summarize(e){const t=C().announceDlg,s=e.filter(n=>n.outcome==="sent"),a=e.filter(n=>n.outcome!=="sent"),i=n=>this.stations.find(r=>r.id===n)?.name??n;return a.length?e.some(n=>n.outcome==="unknown")?{tone:"warn",text:s.length?w(t.partial,{ok:s.length,bad:a.length,names:a.map(n=>i(n.station_id)).join(", ")})+" · "+t.unknown:t.unknown}:s.length?{tone:"warn",text:w(t.partial,{ok:s.length,bad:a.length,names:a.map(n=>i(n.station_id)).join(", ")})}:a.every(n=>n.code==="audio_busy")?{tone:"warn",text:t.busy}:{tone:"err",text:a[0].error??t.failed}:{tone:"ok",text:s.length===1?t.sentOne:w(t.sentMany,{n:s.length})}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}progress(){if(this.sent.length!==1)return"";const e=this.tts[this.sent[0]];return e?Et(e):""}renderResult(){if(!this.result)return l;const e=C().announceDlg,t=this.busySeconds(),s=this.progress()&&this.result.tone==="ok"?this.progress():this.result.text;return o`<div class="result ${this.result.tone}" role="status" data-wk-announce-result data-tone=${this.result.tone}>${s}${t>0?o` · ${w(e.busyIn,{n:t})}`:l}</div>`}render(){const e=C().announceDlg,t=Gs().dialog,s=this.current(),a=this.asked,i=this.sending||!!a,n=et(this.message),d=this.engines?.engines.find(p=>p.engine_id===this.engine)?.supported_languages??[],c=this.phrases.length?this.phrases:e.phraseList,u=this.result?.tone==="ok"&&this.sent.length>0;return o`<sw-dialog ?open=${this.open} wide ?locked=${this.sending} heading=${e.title} data-wk-announce-dialog @close=${()=>this.close()}>
      <div class="body">
        <div class="fld">
          <label>${e.to}</label>
          <div class="chips" role="group" aria-label=${e.to}>
            ${this.held.length?be(this.held,p=>p.key,p=>o`<button type="button" class="chip" data-wk-target=${p.key} ?data-gone=${p.gone} aria-pressed=${String(p.key===s?.key)} ?disabled=${i||p.gone} @click=${()=>this.choice=p.key}>
                    ${p.kind==="station"?o`<sw-icon name="door" size=${14}></sw-icon>`:p.kind==="place"?o`<sw-icon name="pin" size=${14}></sw-icon>`:l}<span>${p.label}</span>
                  </button>`):o`<span class="note" data-wk-announce-notargets>${e.noTargets}</span>`}
          </div>
          ${s?.gone?o`<div class="result warn" role="status" data-wk-announce-gone>${w(e.gone,{name:s.name})}</div>`:l}
        </div>
        <div class="fld">
          <label for="msg">${e.message}</label>
          <textarea id="msg" data-wk-announce-message rows="3" maxlength=${ue*2} ?disabled=${i||this.locked} .value=${this.message} @input=${p=>this.message=p.target.value}></textarea>
          <span class="cnt ${n>ue?"over":""}" aria-live="polite">${w(e.counter,{n,max:ue})}</span>
        </div>
        <div class="fld">
          <label>${e.phrases}</label>
          <div class="chips" role="group" aria-label=${e.phrases}>
            ${c.map(p=>o`<button type="button" class="chip" data-wk-phrase aria-pressed=${String(tt(this.message)===p)} ?disabled=${i||this.locked} @click=${()=>this.message=p}><span>${p}</span></button>`)}
          </div>
        </div>
        <div class="prev" data-wk-announce-preview>
          <sw-icon name="volume" size=${15}></sw-icon>
          <span>${w(e.preview,{lang:this.engine||!this.missingEngine?he(this.language||"he"):"—",voice:e.voiceDefault,n:Ys(this.message)})}</span>
          <span class="sp"></span>
          <wk-action-button tone="quiet" data-wk-announce-more aria-expanded=${String(this.more)} ?disabled=${i} @click=${()=>this.more=!this.more}>${e.more}</wk-action-button>
        </div>
        ${this.missingEngine?o`<div class="result warn" role="status" data-wk-announce-engine-missing>${Xe(t.missingEngine,{engine:this.missingEngine})}</div>`:l}
        ${this.more&&!a?o`<div class="engine" data-wk-announce-engine>
                ${this.missingLanguage&&this.language?o`<div class="result warn" role="status" data-wk-announce-language-missing>${Xe(t.missingLanguage,{language:he(this.missingLanguage),auto:he(this.language)})}</div>`:l}
                ${this.engines?.engines.length?o`<sw-field label=${e.engine}>
                        <sw-dropdown block data-wk-engine label=${e.engine} placeholder=${t.pickEngine} .value=${this.engine}
                          .items=${this.engines.engines.map(p=>({id:p.engine_id,label:p.engine_id===this.fixed.engine?`${p.name} · ${t.fixedTag}`:p.name}))}
                          @change=${p=>this.pickEngine(p.detail.id)}></sw-dropdown>
                      </sw-field>
                      ${d.length?o`<sw-field label=${e.language}>
                            <sw-dropdown block data-wk-language label=${e.language} .value=${this.language}
                              .items=${d.map(p=>({id:p,label:he(p)}))}
                              @change=${p=>this.language=p.detail.id}></sw-dropdown>
                          </sw-field>`:l}`:o`<span class="note">${this.enginesNote||e.enginesLoading}</span>`}
                ${this.engine&&this.preselected&&this.engine!==this.preselected?o`<span class="note" style="grid-column:1/-1" data-wk-announce-override>${t.overridden}</span>`:l}
                <span class="note" style="grid-column:1/-1">${e.external}</span>
              </div>`:!this.engines&&this.enginesNote?o`<div class="result warn" role="status" data-wk-announce-engines-state>${this.enginesNote}</div>`:l}
        ${this.renderResult()}
        ${a?o`<div class="ask" role="status" data-wk-announce-confirm>${w(e.confirm,{n:a.stationIds.length,name:a.name})}</div>`:l}
      </div>
      <div slot="footer">
        ${a?o`<wk-action-button tone="primary" icon="volume" data-wk-announce-confirm-send ?disabled=${!this.askArmed} @click=${()=>this.confirm()}>${e.confirmSend}</wk-action-button>
              <wk-action-button data-wk-announce-back @click=${()=>this.asked=null}>${e.back}</wk-action-button>`:o`<wk-action-button tone="primary" icon="volume" data-wk-announce-send ?disabled=${!this.ready()} ?busy=${this.sending} @click=${()=>this.press()}>${this.sending?e.sending:u?e.sendAgain:s?w(e.sendTo,{name:s.label}):e.send}</wk-action-button>
              <wk-action-button data-wk-announce-close ?disabled=${this.sending} @click=${()=>this.close()}>${u?e.close:e.cancel}</wk-action-button>`}
      </div>
    </sw-dialog>`}};v.styles=B`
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
    .chip[data-gone] {
      border-style: dashed;
      background: transparent;
      color: var(--sw-text-3);
      cursor: default;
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
    .ask {
      padding: var(--sw-s-3);
      border-radius: var(--sw-r-sm);
      border: thin solid var(--sw-accent);
      background: var(--sw-accent-soft);
      color: var(--sw-text);
      font-weight: var(--sw-fw-medium);
      line-height: 1.4;
      overflow-wrap: anywhere;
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
  `;y([$({type:Boolean,reflect:!0})],v.prototype,"open",2);y([$({attribute:!1})],v.prototype,"stations",2);y([$({attribute:!1})],v.prototype,"places",2);y([$()],v.prototype,"scope",2);y([$({attribute:!1})],v.prototype,"phrases",2);y([$()],v.prototype,"preselect",2);y([$({attribute:!1})],v.prototype,"tts",2);y([h()],v.prototype,"engines",2);y([h()],v.prototype,"enginesNote",2);y([h()],v.prototype,"engine",2);y([h()],v.prototype,"language",2);y([h()],v.prototype,"message",2);y([h()],v.prototype,"choice",2);y([h()],v.prototype,"held",2);y([h()],v.prototype,"asked",2);y([h()],v.prototype,"askArmed",2);y([h()],v.prototype,"sending",2);y([h()],v.prototype,"result",2);y([h()],v.prototype,"locked",2);y([h()],v.prototype,"retryAt",2);y([h()],v.prototype,"more",2);y([h()],v.prototype,"sent",2);y([h()],v.prototype,"fixed",2);y([h()],v.prototype,"preselected",2);y([h()],v.prototype,"missingEngine",2);y([h()],v.prototype,"missingLanguage",2);v=y([N("wk-announce-dialog")],v);const Wt=["sync","rescan","health_refresh","clock_refresh"],He=e=>`access-control/stations/${encodeURIComponent(e)}/maintenance`,Ga=15e3,Va=e=>ke(He(e)),Ya=e=>ke(`${He(e)}/sync-request`),Bt=(e,t)=>J(`${He(e)}/${t}`,{confirmed:!0,client_request_id:yt(),expires_at:kt($t()+Ga)});function Qa(e,t,s){if(e instanceof U){const a=e.body?.details??{},i=String(a.outcome??""),n=i==="refused"?"failed":i==="not_sent"?"not_sent":i==="unknown"?"unknown":[403,404,409,415,422,429].includes(e.status)?"not_sent":"unknown",r=Number(a.retry_after_s);return{station_id:t,action:s,status:n,code:String(a.wiskey_code??e.code??"")||null,retry_after_s:Number.isFinite(r)&&r>=0?r:null,data:null}}return{station_id:t,action:s,status:"unknown",code:"network",retry_after_s:null,data:null}}async function Ut(e,t,s=Bt){try{const a=await s(e,t);return{station_id:e,action:t,status:a.status,code:null,retry_after_s:null,data:a.data??null}}catch(a){return Qa(a,e,t)}}async function Ja(e,t,s=()=>{},a=Bt,i=250,n=r=>new Promise(d=>setTimeout(d,r))){const r=[];for(let d=0;d<e.length;d++){d>0&&i>0&&await n(i);const c=await Ut(e[d],t,a);r.push(c),s(c,d)}return r}function nt(e,t,s){return e.filter(a=>t.has(a.id)&&(s==="sync"||a.online)).map(a=>a.id)}function fe(e,t){return e?t.reasons[e]??xt(e):""}function Re(e,t,s){const a=fe(t,s)||s.none;return e==="failed"?w(s.status.failed,{reason:a}):e==="not_sent"?w(s.status.not_sent,{reason:a}):s.status[e]}function Ee(e){return e==="acknowledged"||e==="completed"?"ok":e==="failed"?"err":e==="sending"||e==="sent"?"busy":"warn"}function Xa(e){const t={ok:0,failed:0,not_sent:0,unknown:0};for(const s of e)s.status==="acknowledged"||s.status==="completed"?t.ok++:s.status==="failed"?t.failed++:s.status==="not_sent"?t.not_sent++:t.unknown++;return t}function Za(e){const t=e?.auth_seen??null,s=e?.report?.auth?.last_failure??null;return t?s&&String(s.at??"")>=String(t.at??"")?s:t:s}function ei(e,t){const s=[],a=e?.report?.auth,i=e?.technical?.event_status?.stream;return(a?.sync_now||e?.technical?.last_error==="authentication_failed")&&s.push(t.authSources.sync),(a?.event_stream_now||i==="authentication_failed")&&s.push(t.authSources.event_stream),a?.event_history_now&&s.push(t.authSources.event_history),s}function ti(e,t){return e?t.steps[e]??t.steps.other:""}function si(e){return e?e.split("-")[0]:""}function ai(e,t){const s=e?.data?.request_id;if(typeof s=="string")return s;const a=t?.last_runs?.sync;return a&&a.status==="acknowledged"&&typeof a.request_id=="string"?a.request_id:null}function ii(e,t){const s=t.syncRequest;if(e.state!=="ready")return w(s.unread,{reason:fe(e.reason??e.wiskey_code??e.state,t)||t.none});if(!e.observation)return s.stationUnknown;const a=e.observation.request?.last_result;if(e.match==="running")return s.running;if(e.match==="queued")return s.queued;if(e.match==="finished")return w(s.finished,{state:s.states[a?.state??""]??s.states.unknown});if(e.match==="not_observed")return s.notObserved;const i=e.observation.request;return i?.active_request_id?s.someRunning:i?.pending_request_id?s.someQueued:s.noneQueued}function ni(e,t){return e==="outcome_pending"?t.syncRequest.gatePending:e==="readback_required"?t.syncRequest.gateReadback:""}const Kt={title:"תחזוקה",listButton:"תחזוקה",listTitle:"תחזוקת עמדות",refresh:"רענון נתונים",loading:"טוען את מצב העמדה…",unavailable:"מצב העמדה אינו זמין כרגע.",healthHidden:"פרטי הבריאות של העמדה מוצגים רק למי שמורשה לצפות במצב המערכת.",actions:{sync:"סנכרן עכשיו",rescan:"סריקה מחדש",health_refresh:"רענון בריאות",clock_refresh:"בדיקת שעון"},confirm:{sync:{title:"לסנכרן את העמדה עכשיו?",one:"אנשים, כרטיסים והרשאות שממתינים יישלחו לעמדה {name}. הסנכרון נכנס לתור ומתבצע ברקע."},rescan:{title:"לסרוק את העמדה מחדש?",one:"היכולות ורשימת המשתמשים יקראו מחדש מהעמדה {name}. שום דבר לא נכתב לעמדה."},health_refresh:{title:"לרענן את בריאות העמדה?",one:"השעון ונתוני המדיה של העמדה {name} ייקראו מחדש מהמכשיר (עד חצי דקה)."},clock_refresh:{title:"לבדוק את שעון העמדה?",one:"השעון של העמדה {name} ייקרא מחדש. השעה בעמדה לא משתנה."},many:"הפעולה תישלח פעם אחת לכל עמדה מתוך {n} העמדות שנבחרו, אחת אחרי השנייה.",send:"שלח",cancel:"ביטול"},rows:{lastSync:"סנכרון אחרון",lastScan:"קריאה אחרונה מהעמדה",stream:"זרם אירועים",clock:"שעון",lastError:"שגיאה אחרונה",auth:"כשל הזדהות",polls:"כשלי תקשורת רצופים"},stream:{connected:"מחובר",connecting:"מתחבר",disconnected:"מנותק",authentication_failed:"נכשל בהזדהות",unavailable:"לא זמין",stopped:"עצור",unknown:"לא ידוע"},clockOk:"תקין",clockSkew:"סטייה של {n} שניות",clockStatus:{ready:"נמדד",stale:"מדידה ישנה",unavailable:"לא נמדד"},never:"אין עדיין",none:"אין",authNone:"לא נראה מאז שהמערכת עלתה",authLine:"{source} · שלב: {step} · {at}",authObserved:"{source} · נראה ב־{at}",authCount:"{n} כשלים ברשומות האחרונות",authNow:"כרגע: {what}",authCode:"קוד מהמכשיר {code}",authSources:{sync:"סנכרון",event_stream:"זרם האירועים",event_history:"השלמת היסטוריית אירועים",station_sync:"סנכרון העמדה"},steps:{queued:"בתור",identity:"זיהוי העמדה",capabilities:"קריאת יכולות",inventory:"קריאת משתמשים מהעמדה",person_read:"קריאת אדם",reconcile:"התאמה",journal:"רישום",create_person:"הוספת אדם",update_person:"עדכון אדם",delete_person:"מחיקת אדם",create_card:"הוספת כרטיס",update_card:"עדכון כרטיס",delete_card:"מחיקת כרטיס",readback:"אימות",complete:"סיום",other:"שלב אחר"},status:{sending:"שולח…",sent:"נשלח, ממתין לתשובה",acknowledged:"התקבל - הסנכרון בתור",completed:"הושלם",failed:"נכשל: {reason}",not_sent:"לא נשלח: {reason}",unknown:"נשלח, אין תשובה ברורה - ייתכן שבוצע"},lastRun:"פעם אחרונה: {status} · {at}",cooldown:"אפשר שוב בעוד {n} שניות",offlineHint:"העמדה לא מחוברת - אפשר רק לבקש סנכרון.",reasons:{authentication_failed:"העמדה דחתה את פרטי ההתחברות",connection_failed:"אין חיבור לעמדה",device_busy:"העמדה עסוקה",device_unavailable:"העמדה לא זמינה",station_offline:"העמדה לא מחוברת",intercom_station_offline:"העמדה לא מחוברת",intercom_station_read_only:"העמדה מחוברת לקריאה בלבד",station_read_only:"העמדה מחוברת לקריאה בלבד",capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_capabilities_not_read:"היכולות של העמדה עוד לא נקראו",station_unloaded:"העמדה לא טעונה במערכת האינטרקום",station_not_found:"העמדה לא נמצאה",intercom_station_not_found:"העמדה לא נמצאה",manager_closed:"מערכת האינטרקום בעצירה",unauthorized:"מערכת האינטרקום לא אישרה את הפעולה",forbidden:"אין הרשאה לתחזוקת העמדה",confirmation_required:"חסר אישור",expired:"הבקשה פגה לפני שנשלחה",intercom_duplicate_command:"הפקודה כבר נשלחה",station_ops_cooldown:"נשלח לפני רגע",station_ops_rate_limited:"יותר מדי פקודות בזמן קצר",station_ops_busy:"פקודות אחרות עדיין רצות",intercom_busy:"מערכת האינטרקום עסוקה",intercom_rate_limited:"הגבלת קצב",rate_limited:"הגבלת קצב",busy:"מערכת האינטרקום עסוקה",intercom_unavailable:"מערכת האינטרקום לא זמינה",timeout:"לא התקבלה תשובה בזמן",clock_read_failed:"קריאת השעון נכשלה",operation_unsupported:"העמדה לא תומכת בפעולה",capacity_exhausted:"העמדה מלאה",network:"אין חיבור לשרת",station_sync_unsettled:"לסנכרון הקודם אין תוצאה ברורה",contract_mismatch:"התשובה לא תאמה את המוסכם",not_listed:"מערכת האינטרקום לא מציעה את הבדיקה",wiskey_refused:"מערכת האינטרקום סירבה",wiskey_unknown_command:"מערכת האינטרקום לא מכירה את הבדיקה",no_copy:"אין עדיין נתונים ממערכת האינטרקום",commands_unknown:"רשימת היכולות לא ידועה",api_incompatible:"מערכת האינטרקום דורשת גרסה חדשה יותר",storage_or_internal_error:"שגיאה פנימית במערכת האינטרקום"},syncRequest:{check:"בדיקת מצב הסנכרון",requestId:"מזהה בקשה",accepted:"הבקשה נקלטה בתור - זו עדיין לא הוכחה שהעמדה סונכרנה.",queued:"הבקשה ממתינה בתור",running:"הסנכרון של הבקשה רץ עכשיו",finished:"הסנכרון של הבקשה הסתיים לפי מערכת האינטרקום: {state}",notObserved:"הבקשה כבר לא מוצגת (הוחלפה בבקשה חדשה יותר או שהמערכת הופעלה מחדש) - התוצאה לא ידועה",stationUnknown:"מערכת האינטרקום לא מדווחת על העמדה - מצב הסנכרון לא ידוע",someRunning:"סנכרון רץ עכשיו בעמדה",someQueued:"סנכרון ממתין בתור בעמדה",noneQueued:"אין כרגע סנכרון בתור או בריצה",unread:"לא ניתן לקרוא את מצב הסנכרון: {reason}",gatePending:"לבקשת הסנכרון הקודמת עדיין אין תשובה - בדקו את מצב הסנכרון בעוד רגע.",gateReadback:"לבקשת הסנכרון הקודמת אין תוצאה ברורה - סנכרון נוסף יתאפשר אחרי בדיקת מצב הסנכרון.",states:{synced:"סונכרן",pending:"ממתין",syncing:"מסתנכרן",offline:"העמדה לא מחוברת",conflict:"התנגשות",error:"שגיאה",delete_pending:"ממתין למחיקה",cancelled:"בוטל",interrupted:"נקטע",cancelled_before_run:"בוטל לפני שהתחיל",unknown:"לא ידוע"}},bulk:{pickAction:"פעולה",pickStations:"עמדות",all:"בחר הכל",clear:"נקה",selected:"{n} עמדות נבחרו",offline:"לא מחוברת",next:"המשך",back:"חזרה",close:"סגור",running:"שולח {i} מתוך {n}…",summary:"הצליחו: {ok} · נכשלו: {failed} · לא נשלחו: {not_sent} · ללא תשובה: {unknown}",noneSelected:"בחרו לפחות עמדה אחת.",offlineSkipped:"עמדות לא מחוברות לא ייכללו בפעולה הזו."}},Gt=_t("en","i18n/wiskey-station-ops","en");function M(){return St(["en"])==="en"?Gt:Kt}zt("i18n/wiskey-station-ops",{he:Kt,en:Gt});var oi=Object.defineProperty,ri=Object.getOwnPropertyDescriptor,D=(e,t,s,a)=>{for(var i=a>1?void 0:a?ri(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&oi(t,s,i),i};let A=class extends F{constructor(){super(...arguments),this.stations=[],this.live=!0,this.open=!1,this.step="pick",this.action="sync",this.chosen=new Set,this.outcomes={},this.index=0,this.busy=!1,this.targets=[]}allowed(){return O("access.stations.manage")&&this.stations.length>0}openDialog(){this.open=!0,this.step="pick",this.outcomes={},this.index=0,this.chosen=new Set(this.stations.map(e=>e.id))}close(){this.busy||(this.open=!1)}toggle(e){const t=new Set(this.chosen);t.has(e)?t.delete(e):t.add(e),this.chosen=t}async send(){this.busy||(this.targets=nt(this.stations,this.chosen,this.action),this.targets.length&&(this.step="run",this.busy=!0,this.outcomes=Object.fromEntries(this.targets.map(e=>[e,{station_id:e,action:this.action,status:"sending",code:null,retry_after_s:null,data:null}])),await Ja(this.targets,this.action,(e,t)=>{this.outcomes={...this.outcomes,[e.station_id]:e},this.index=t+1}),this.busy=!1,this.dispatchEvent(new CustomEvent("stations-op",{detail:Object.values(this.outcomes),bubbles:!0,composed:!0}))))}willUpdate(){this.hidden=!this.allowed()}render(){if(!this.allowed())return l;const e=M();return o`<wk-action-button icon="wrench" data-wk-maint-list ?disabled=${!this.live} label=${e.listButton} @click=${()=>this.openDialog()}><span class="lbl">${e.listButton}</span></wk-action-button>
      ${this.open?this.renderDialog():l}`}renderDialog(){const e=M(),t=nt(this.stations,this.chosen,this.action),s=this.action!=="sync"&&this.stations.some(a=>this.chosen.has(a.id)&&!a.online);return o`<sw-dialog open ?locked=${this.busy} heading=${this.step==="confirm"?e.confirm[this.action].title:e.listTitle} data-wk-maint-dialog data-step=${this.step}
      @close=${a=>a.target===a.currentTarget&&this.close()}>
      <div class="body">
        ${this.step==="pick"?this.renderPick(s):this.step==="confirm"?o`<p class="sentence" data-wk-maint-many>${e.actions[this.action]} · ${w(e.confirm.many,{n:t.length})}</p>${s?o`<div class="note">${e.bulk.offlineSkipped}</div>`:l}`:this.renderRun()}
      </div>
      <div slot="footer">
        ${this.step==="pick"?o`<wk-action-button data-wk-maint-dialog-cancel @click=${()=>this.close()}>${e.confirm.cancel}</wk-action-button>
              <wk-action-button tone="primary" data-wk-maint-next ?disabled=${!t.length} @click=${()=>this.step="confirm"}>${e.bulk.next}</wk-action-button>`:this.step==="confirm"?o`<wk-action-button data-wk-maint-back @click=${()=>this.step="pick"}>${e.bulk.back}</wk-action-button>
                <wk-action-button tone="primary" icon="wrench" data-wk-maint-send-many ?disabled=${!this.live||!t.length} @click=${()=>void this.send()}>${e.confirm.send}</wk-action-button>`:o`<wk-action-button data-wk-maint-done ?disabled=${this.busy} @click=${()=>this.close()}>${e.bulk.close}</wk-action-button>`}
      </div>
    </sw-dialog>`}renderPick(e){const t=M();return o`<div class="lab">${t.bulk.pickAction}</div>
      <div class="chips" role="radiogroup" aria-label=${t.bulk.pickAction}>
        ${Wt.map(s=>o`<button type="button" class="chip" role="radio" aria-checked=${String(this.action===s)} aria-pressed=${String(this.action===s)} data-wk-maint-action=${s} @click=${()=>this.action=s}>
            ${t.actions[s]}
          </button>`)}
      </div>
      <div class="tools">
        <span class="lab">${t.bulk.pickStations}</span><span class="sp"></span>
        <span data-wk-maint-count>${w(t.bulk.selected,{n:this.chosen.size})}</span>
        <wk-action-button tone="quiet" data-wk-maint-all @click=${()=>this.chosen=new Set(this.stations.map(s=>s.id))}>${t.bulk.all}</wk-action-button>
        <wk-action-button tone="quiet" data-wk-maint-clear @click=${()=>this.chosen=new Set}>${t.bulk.clear}</wk-action-button>
      </div>
      <div class="list" data-wk-maint-stations>
        ${this.stations.map(s=>{const a=!s.online&&this.action!=="sync";return o`<div class="row" aria-disabled=${String(a)} data-wk-maint-station=${s.id}>
            <label><input type="checkbox" .checked=${this.chosen.has(s.id)} ?disabled=${a} @change=${()=>this.toggle(s.id)} /><span class="nm">${s.name}</span></label>
            ${s.online?l:o`<span class="st">${t.bulk.offline}</span>`}
          </div>`})}
      </div>
      ${this.chosen.size?e?o`<div class="note">${t.bulk.offlineSkipped}</div>`:l:o`<div class="note" role="status">${t.bulk.noneSelected}</div>`}`}renderRun(){const e=M(),t=new Map(this.stations.map(n=>[n.id,n.name])),s=this.targets.map(n=>this.outcomes[n]).filter(Boolean),a=s.filter(n=>n.status!=="sending"),i=Xa(a);return o`<div class="summary" role="status" data-wk-maint-progress>
        ${this.busy?w(e.bulk.running,{i:Math.min(this.index+1,this.targets.length),n:this.targets.length}):w(e.bulk.summary,{...i})}
      </div>
      <div class="list" data-wk-maint-results>
        ${s.map(n=>o`<div class="row" data-wk-maint-row=${n.station_id} data-status=${n.status}>
            <span class="nm">${t.get(n.station_id)??n.station_id}</span>
            <span class="st" data-tone=${Ee(n.status)}>${Re(n.status,n.code,e)}</span>
          </div>`)}
      </div>`}};A.styles=B`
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
  `;D([$({attribute:!1})],A.prototype,"stations",2);D([$({type:Boolean})],A.prototype,"live",2);D([h()],A.prototype,"open",2);D([h()],A.prototype,"step",2);D([h()],A.prototype,"action",2);D([h()],A.prototype,"chosen",2);D([h()],A.prototype,"outcomes",2);D([h()],A.prototype,"index",2);D([h()],A.prototype,"busy",2);D([h()],A.prototype,"targets",2);A=D([N("wk-stations-maintenance")],A);function li(e){const t=~e&255,s=t&128,a=t>>4&7,n=((t&15)<<3)+132<<a;return s?132-n:n-132}function di(e){const t=e^85,s=(t&112)>>4;let a=(t&15)<<4;return s===0?a+=8:s===1?a+=264:a=a+264<<s-1,(t&128)!==0?a:-a}function ci(e,t="pcmu"){const s=new Float32Array(e.length),a=t==="pcma"?di:li;for(let i=0;i<e.length;i+=1)s[i]=a(e[i]&255)/32768;return s}function hi(e){if(!e.length)return 0;let t=0;for(let s=0;s<e.length;s+=1)t+=e[s]*e[s];return Math.min(1,Math.sqrt(t/e.length)*4)}function ui(e,t){if(t<=0)return e;const s=e*.5**(t/150);return s<.01?0:s}const ot={intercom_listen_busy:"busy",intercom_listen_user_busy:"user_busy",intercom_listen_unsupported:"unsupported",intercom_listen_no_listen:"no_listen",intercom_listen_off:"off",intercom_station_offline:"offline",intercom_listen_unavailable:"unavailable",intercom_unavailable:"unavailable",intercom_station_not_found:"unavailable",forbidden:"forbidden"};function pi(e){if(e instanceof U){if(ot[e.code])return ot[e.code];if(e.status===403)return"forbidden";if(e.status===0)return"network"}return e instanceof TypeError?"network":"failed"}function wi(e){switch(e){case"ended":case"stopped":return null;case"expired":return"expired";case"access_lost":return"access_lost";case"upstream_closed":case"upstream_unavailable":return"upstream";case"network":return"network";default:return"failed"}}class fi{constructor(t,s){this.stationId=t,this.deps=s,this.phase="idle",this.problem=null,this.outcome=null,this.muted=!1,this.endsAt=0,this.starts=0,this.frames=0,this.level=0,this.levelAt=0,this.gen=0,this.reply=null,this.ws=null,this.sink=null,this.codec="pcmu",this.rate=8e3}secondsLeft(){return this.phase==="listening"?Math.max(0,Math.ceil((this.endsAt-this.deps.now())/1e3)):null}levelNow(){return this.phase==="listening"?ui(this.level,this.deps.now()-this.levelAt):0}async start(){if(this.phase!=="idle")return;this.problem=null;const t=this.deps.sink();if(!t){this.problem="no_audio",this.deps.changed();return}this.sink=t,t.setMuted(this.muted),this.phase="starting";const s=++this.gen;this.deps.changed();let a;try{this.starts+=1,a=await this.deps.start(this.stationId,this.deps.requestId())}catch(n){s===this.gen&&this.fail(pi(n));return}if(s!==this.gen){this.deps.stop(a.session).catch(()=>{});return}this.reply=a,this.codec=a.codec,this.rate=a.sample_rate,this.endsAt=this.deps.now()+a.max_seconds*1e3;const i=rs(this.deps,a,()=>this.fail("network"));i&&(this.ws=i,i.onmessage=n=>{if(s!==this.gen)return;if(typeof n.data!="string"){this.phase==="listening"&&this.onFrame(n.data);return}let r;try{r=JSON.parse(n.data)}catch{return}r.type==="listen/state"&&r.value==="open"&&this.phase==="starting"?(this.phase="listening",this.levelAt=this.deps.now(),this.deps.changed()):r.type==="listen/closed"&&this.finish(String(r.value??"ended"))},i.onclose=n=>{s===this.gen&&this.finish(ls(n.code))},i.onerror=()=>{})}setMuted(t){this.muted=t,this.sink?.setMuted(t),this.deps.changed()}stop(){if(this.phase==="idle")return;const t=this.ws,s=this.reply;t&&t.readyState===1?t.send(JSON.stringify({type:"listen/stop"})):s&&this.deps.stop(s.session).catch(()=>{}),this.finish("ended")}dispose(){this.stop()}onFrame(t){const s=ci(new Uint8Array(t),this.codec);this.frames+=1,this.level=hi(s),this.levelAt=this.deps.now(),this.sink?.play(s,this.rate)}teardown(){this.gen+=1;const t=this.ws;if(this.ws=null,t){t.onmessage=null,t.onclose=null,t.onerror=null;try{t.close()}catch{}}this.sink?.close(),this.sink=null,this.reply=null,this.endsAt=0,this.level=0}fail(t){this.teardown(),this.phase="idle",this.problem=t,this.outcome=null,this.deps.changed()}finish(t){this.teardown(),this.phase="idle",this.outcome=t,this.problem=wi(t),this.deps.changed()}}const mi=.06,gi=.3;function vi(e,t){const s=Math.max(t,e+mi);return s-e>gi?null:s}function bi(){const e=globalThis.AudioContext??globalThis.webkitAudioContext;if(!e)return null;let t;try{t=new e}catch{return null}t.resume().catch(()=>{});const s=t.createGain();s.connect(t.destination);let a=0;return{play(i,n){const r=vi(t.currentTime,a);if(r===null)return;const d=t.createBuffer(1,i.length,n);d.copyToChannel(i,0);const c=t.createBufferSource();c.buffer=d,c.connect(s),c.start(r),a=r+d.duration},setMuted(i){s.gain.value=i?0:1},close(){t.close().catch(()=>{})}}}var ki=Object.defineProperty,$i=Object.getOwnPropertyDescriptor,Z=(e,t,s,a)=>{for(var i=a>1?void 0:a?$i(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&ki(t,s,i),i};let I=class extends F{constructor(){super(...arguments),this.stationId="",this.live=!0,this.deps=null,this.capability=null,this.tick=0,this.session=null,this.timer=0,this.loadedFor=""}realDeps(){const e=this.deps??{};return{start:e.start??((t,s)=>Zs(t,s)),stop:e.stop??(t=>Xs(t)),socket:e.socket??(t=>new WebSocket(Js(t))),sink:e.sink??(()=>bi()),requestId:e.requestId??(()=>Qs()),now:e.now??(()=>Date.now()),changed:()=>{this.tick+=1,this.syncTimer()}}}ensureSession(){return(!this.session||this.session.stationId!==this.stationId)&&(this.session?.dispose(),this.session=new fi(this.stationId,this.realDeps())),this.session}syncTimer(){const e=this.session?.phase==="listening";e&&!this.timer?this.timer=window.setInterval(()=>this.tick+=1,150):!e&&this.timer&&(window.clearInterval(this.timer),this.timer=0)}willUpdate(e){(e.has("stationId")||e.has("live"))&&this.stationId&&this.live&&!this.deps?.start&&this.loadedFor!==this.stationId&&!this.capability&&(this.loadedFor=this.stationId,ea(this.stationId).then(t=>{this.loadedFor===this.stationId&&(this.capability=t)}).catch(()=>{}))}disconnectedCallback(){super.disconnectedCallback(),this.session?.dispose(),this.session=null,this.timer&&window.clearInterval(this.timer),this.timer=0}get offered(){const e=this.session,t=e!==null&&e.phase!=="idle";return this.live&&(t||!!e?.problem||!!this.capability?.available)}updated(e){super.updated(e),this.toggleAttribute("hidden",!this.offered)}toggle(){const e=this.ensureSession();e.phase==="idle"?e.start():e.stop()}render(){const e=this.session;if(!this.offered)return l;const t=ta(),s=e?.phase??"idle",a=e?.secondsLeft(),i=Math.round((e?.levelNow()??0)*100),n=s==="starting"?t.starting:s==="listening"?`${t.listening}${a!=null?` · ${ds(t.left,{t:cs(a)})}`:""}`:"";return o`
      <div class="row" data-wk-listen>
        <button class="main" type="button" data-wk-listen-toggle aria-pressed=${String(s!=="idle")} @click=${()=>this.toggle()}>
          <sw-icon name=${s==="idle"?"volume":"hangup"} size=${18}></sw-icon>
          ${s==="idle"?t.start:t.stop}
        </button>
        ${s==="listening"?o`<button type="button" data-wk-listen-mute aria-pressed=${String(e.muted)} aria-label=${e.muted?t.unmute:t.mute} @click=${()=>e.setMuted(!e.muted)}>
              ${e.muted?t.unmute:t.mute}
            </button>`:l}
      </div>
      ${s==="listening"?o`<div class="meter ${e.muted?"muted":""}" role="meter" aria-label=${t.level} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${i} data-wk-listen-level>
            <i style=${`inline-size:${i}%`}></i>
          </div>`:l}
      ${n?o`<div class="msg" data-wk-listen-state>${n}${e?.muted?` · ${t.muted}`:""}</div>`:l}
      ${s==="idle"&&e?.problem?o`<div class="msg problem" data-wk-listen-problem role="status">${t.problems[e.problem]}</div>`:l}
      ${s==="idle"&&!e?.problem&&e?.outcome?o`<div class="msg" data-wk-listen-ended>${t.ended}</div>`:l}
    `}};I.styles=B`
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
  `;Z([$()],I.prototype,"stationId",2);Z([$({type:Boolean})],I.prototype,"live",2);Z([$({attribute:!1})],I.prototype,"deps",2);Z([$({attribute:!1})],I.prototype,"capability",2);Z([h()],I.prototype,"tick",2);I=Z([N("wk-listen-button")],I);var yi=Object.defineProperty,xi=Object.getOwnPropertyDescriptor,R=(e,t,s,a)=>{for(var i=a>1?void 0:a?xi(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&yi(t,s,i),i};let P=class extends F{constructor(){super(...arguments),this.stationId="",this.stationName="",this.media=null,this.poster="",this.live=!0,this.classicHref="",this.classicLabel="",this.talkHere=!0,this.profile=null,this.choice=Oe(null),this.mutedBefore=null,this.onOuterFloor=e=>{if(this.talkHere)return;e.detail?.stationId===this.stationId&&this.onFloor(e)},this.onFloor=e=>{const t=e.detail.held,s=this.player;!s||this.media?.talk?.duplex==="full"||(t?(this.mutedBefore=s.muted,s.muted=!0):this.mutedBefore!==null&&(s.muted=this.mutedBefore,this.mutedBefore=null))}}connectedCallback(){super.connectedCallback(),window.addEventListener("talk-floor",this.onOuterFloor),Ie().then(e=>this.choice=Oe(e)).catch(()=>{})}disconnectedCallback(){window.removeEventListener("talk-floor",this.onOuterFloor),super.disconnectedCallback()}willUpdate(e){if(e.has("media")||e.has("stationId")){const t=this.media?.video?.profiles.map(s=>s.id)??[];(!this.profile||!t.includes(this.profile)||e.has("stationId"))&&(this.profile=us(this.media?.video??null))}}render(){const e=this.media,t=e?.video,s=se(),a=t?.profiles.find(c=>c.id===this.profile),i=a?t?.paths[a.id]:void 0,n=e?.talk,r=Object.fromEntries((t?.profiles??[]).map(c=>[c.id,c.transports])),d=a?ps(t?.transport?.choice??this.choice,a.id,r,t?.transport?.plans?.[a.id]??null):null;return o`
      ${i&&d?.blocked?o`<div class="frame" data-wk-live-frame data-profile=${a.id} data-wk-live-blocked>
            ${this.poster?o`<img src=${this.poster} alt=${`${s.live.poster} · ${this.stationName}`} decoding="async" />`:l}
            <div class="blocked" role="status"><sw-icon name="offline" size=${18}></sw-icon><span>${s.live.blocked}</span><span class="hint">${s.live.blockedHint}</span></div>
          </div>`:i&&d?o`<div class="frame" data-wk-live-frame data-profile=${a.id} data-transport-plan=${d.plan||d.mode}>
            <sw-live-player .livePath=${i} .profile=${a.id} .mode=${d.mode} .plan=${d.plan} .preferred=${d.plan?a.id:""} .poster=${this.poster} data-wk-live-player aria-label=${`${s.live.label} · ${this.stationName}`}></sw-live-player>
          </div>`:this.poster?o`<div class="frame" data-wk-live-frame data-profile=""><img src=${this.poster} alt=${`${s.live.poster} · ${this.stationName}`} decoding="async" /></div>`:l}
      ${t&&t.profiles.length>1&&i?o`<div class="bar">
            <span class="lbl" id="q">${s.live.quality}</span>
            <sw-segmented label=${s.live.quality} data-wk-quality value=${this.profile??""}
              @change=${c=>{const u=t.profiles.find(p=>p.id===c.detail.value);u&&(this.profile=u.id)}}
              .options=${t.profiles.map(c=>({value:c.id,label:c.id==="main"?s.live.main:s.live.sub,attrs:{"data-profile":c.id}}))}></sw-segmented>
          </div>`:l}
      ${this.talkHere?n?.available?o`<wk-talk-button .stationId=${this.stationId} .stationName=${this.stationName} .talk=${n} .live=${this.live} data-wk-talk="native" @talk-floor=${this.onFloor}></wk-talk-button>`:this.classicHref?o`<wk-action-button tone="dashed" icon="window" block size="lg" href=${this.classicHref} data-wk-talk="classic">${this.classicLabel}</wk-action-button>`:l:l}
      ${e?.state==="ready"?o`<wk-listen-button .stationId=${this.stationId} .live=${this.live}></wk-listen-button>`:l}
    `}};P.styles=B`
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
  `;R([$()],P.prototype,"stationId",2);R([$()],P.prototype,"stationName",2);R([$({attribute:!1})],P.prototype,"media",2);R([$()],P.prototype,"poster",2);R([$({type:Boolean})],P.prototype,"live",2);R([$()],P.prototype,"classicHref",2);R([$()],P.prototype,"classicLabel",2);R([$({type:Boolean})],P.prototype,"talkHere",2);R([h()],P.prototype,"profile",2);R([h()],P.prototype,"choice",2);R([hs("sw-live-player")],P.prototype,"player",2);P=R([N("wk-station-live")],P);const _i=45e3,zi=12e4;function Si(e){const t=e instanceof U?Number(e.body?.details?.retry_after_s):NaN;return Number.isFinite(t)&&t>=0?Math.ceil(t*1e3):aa}function rt(e,t=C()){return ws(e)!=="unknown"?{tone:"err",text:Me(e),unknown:!1}:{tone:"warn",text:t.call.unknown,unknown:!0}}function Vt(e){const t=e?.release;return t===null||typeof t!="object"||Array.isArray(t)?"accepted":fs({accepted:!0,...t})}function Ti(e,t,s=C()){const a={completed:s.door.completedAt,accepted:s.door.sentAt,received:s.door.receivedAt,relay_not_restored:s.door.notRestoredAt};return w(a[Vt(e)],{at:t})}const Oi=e=>{const t=Vt(e);return t==="relay_not_restored"?"warn":t==="received"?"info":"ok"};function Ci(e,t=C()){const s={answer:t.call.answer,reject:t.call.reject,hangUp:t.call.hangUp},a=w(t.call.sent,{label:s[e.command]??e.command,ack:e.acknowledged===!0?t.call.ack:t.call.noAck});if(e.observation==="unavailable"||!e.observed_state)return`${a} · ${t.call.stateUnread}`;const i=ne(e.observed_state,t);return`${a} · ${w(e.observation==="unchanged"?t.call.stateUnchanged:t.call.state,{state:i})}`}const Pi=["started","generating","speaking","completed","closed"],lt=e=>Pi.indexOf(e.state);class me{constructor(t){this.deps=t,this.confirm=null,this.releasing=new Set,this.held={},this.results={},this.callBusy=new Set,this.armed=null,this.tts={},this.armTimer=0,this.holdTimer=0}dispose(){this.deps.cancel(this.armTimer),this.deps.cancel(this.holdTimer)}static key(t,s){return`${t}/${s}`}isHeld(t){return(this.held[t]??0)>this.deps.now()}setResult(t,s,a){this.results={...this.results,[t]:{tone:s,text:a,at:this.deps.now()}},this.deps.changed()}prune(){const t=this.deps.now(),s=Object.entries(this.results).filter(([,a])=>t-a.at<(a.tone==="warn"?zi:_i));s.length!==Object.keys(this.results).length&&(this.results=Object.fromEntries(s),this.deps.changed())}clearResult(t){if(!(t in this.results))return;const s={...this.results};delete s[t],this.results=s,this.deps.changed()}opens(){return(this.deps.opens??this.deps.live)()}askRelease(t,s){const a=me.key(t,s);return!this.opens()||this.releasing.has(a)||this.isHeld(a)?!1:(this.confirm={stationId:t,lock:s},this.deps.changed(),!0)}cancelRelease(){this.confirm&&(this.confirm=null,this.deps.changed())}async confirmRelease(){const t=this.confirm;if(!t)return;const s=me.key(t.stationId,t.lock);if(!(!this.opens()||this.releasing.has(s)||this.isHeld(s))){this.releasing=new Set([...this.releasing,s]),this.deps.changed();try{const a=await this.deps.release(t.stationId,t.lock);this.setResult(t.stationId,Oi(a),Ti(a,this.deps.stamp()))}catch(a){const i=rt(a);this.setResult(t.stationId,i.tone,i.unknown?C().door.unknown:i.text),(i.unknown||a instanceof U&&a.code==="intercom_release_in_progress")&&this.hold(s,Si(a))}finally{const a=new Set(this.releasing);a.delete(s),this.releasing=a,this.confirm===t&&(this.confirm=null),this.deps.changed()}}}hold(t,s){const a=this.deps.now()+s;this.held={...this.held,[t]:Math.max(this.held[t]??0,a)},this.deps.cancel(this.holdTimer);const i=Object.values(this.held).filter(n=>n>this.deps.now());i.length&&(this.holdTimer=this.deps.after(()=>{this.held={...this.held},this.deps.changed()},Math.min(...i)-this.deps.now()+50)),this.deps.changed()}tapCall(t,s,a=1){const i=this.deps.station(t);if(!i||this.callBusy.has(t)||!this.deps.live()||a>1)return;const n=this.armed;if(n&&n.id===t&&n.command===s&&n.callState===i.call_state){if(this.deps.tick()-n.at<Rt)return;this.deps.cancel(this.armTimer),this.armed=null,this.deps.changed(),this.sendCall(t,s);return}this.deps.cancel(this.armTimer),this.armed={id:t,command:s,at:this.deps.tick(),callState:i.call_state},this.armTimer=this.deps.after(()=>{this.armed=null,this.deps.changed()},sa),this.deps.changed()}dropStaleArm(){const t=this.armed;if(!t)return;const s=this.deps.station(t.id);(!this.deps.live()||!s||!s.online||s.call_state!==t.callState)&&(this.deps.cancel(this.armTimer),this.armed=null,this.deps.changed())}async sendCall(t,s){this.callBusy=new Set([...this.callBusy,t]),this.deps.changed();try{const a=await this.deps.signal(t,s);a.call&&this.setResult(t,a.call.acknowledged===!0?"ok":"warn",Ci(a.call))}catch(a){const i=rt(a);this.setResult(t,i.tone,i.text)}finally{const a=new Set(this.callBusy);a.delete(t),this.callBusy=a,this.deps.changed(),this.deps.refetch()}}noteTts(t){const s=this.tts[t.station_id];s&&s.at>=t.at&&lt(s)>lt(t)||(this.tts={...this.tts,[t.station_id]:t},this.deps.changed())}}const qi=B`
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
  /* STATION-SAME-NAME-2810: the building of a station whose name another one has, on a line of its own - a long name does not cut it */
  .scrim .name small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    letter-spacing: 0;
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
  /* DOOR-NAMES-AND-STALE-2800: a card and a row show one line of a name; the station's own page shows it whole */
  sw-drawer[data-wk-drawer]::part(title) {
    white-space: normal;
    overflow-wrap: anywhere;
    /* the letters are taller than the line: room for the last line, without moving what is under it */
    padding-block-end: 0.15em;
    margin-block-end: -0.15em;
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
`,oe=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],K=e=>`access-control/stations/${encodeURIComponent(e)}`,Ai=15e3,re=()=>({confirmed:!0,client_request_id:yt(),expires_at:kt($t()+Ai)}),Ri=e=>ke(`${K(e)}/door-tech`),Ei=(e,t)=>ke(`${K(e)}/doors/${t}/hold`),Li=(e,t,s,a)=>J(`${K(e)}/doors/${t}/hold`,{...re(),revision:s,policy:a}),Di=(e,t,s)=>J(`${K(e)}/doors/${t}/hold/delete`,{...re(),revision:s}),Mi=(e,t,s,a,i)=>J(`${K(e)}/doors/${t}/program`,{...re(),revision:s,policy:a,enabled:i}),Ii=(e,t,s,a)=>J(`${K(e)}/doors/${t}/program/${a}`,{...re(),revision:s});function Fi(e){return{action:e.action,door:e.door,expected:e.expected,...e.action==="set"?{new_code:e.newCode??""}:{},...e.expected?{current_code:e.currentCode??""}:{},compatibility:!!e.compatibility,confirm_text:e.confirmText}}const Ni=(e,t)=>J(`${K(e)}/codes/${t.slot}`,{...re(),...Fi(t)});function Hi(e,t){if(e instanceof U){const s=e.body?.details??{},a=String(s.outcome??""),i=a==="refused"?"refused":a==="not_sent"?"not_sent":a==="unknown"?"unknown":[403,404,409,415,422,429].includes(e.status)?"not_sent":"unknown",n=Number(s.retry_after_s),r=String(s.wiskey_code??"")||String(s.reason??"")||e.code||"";return{kind:t,status:i,code:r||null,retry_after_s:Number.isFinite(n)&&n>=0?n:null,data:null}}return{kind:t,status:"unknown",code:"network",retry_after_s:null,data:null}}async function ee(e,t){try{const s=await t();return{kind:e,status:s.status,code:s.partial,retry_after_s:null,data:s.data??null}}catch(s){return Hi(s,e)}}function ji(e){if(e.status!=="acknowledged"||!e.data)return;if(e.kind==="hold_delete")return e.data.deleted===!0?null:void 0;if(e.kind!=="hold_save")return;const t=e.data.draft;return t&&typeof t.revision=="number"&&t.policy?t:void 0}function Wi(e){if(!(e.kind!=="code_write"||e.status!=="acknowledged"||!e.data))return typeof e.data.configured=="boolean"?e.data.configured:void 0}function H(e,t){const s=Object.fromEntries(oe.map(a=>[a,(e?.weekly?.[a]??[]).filter(i=>!!i?.start&&!!i?.end).map(i=>({start:i.start,end:i.end}))]));return{timezone:e?.timezone||t,name:e?.name??"",weekly:s,holidays:(e?.holidays??[]).filter(a=>!!a.start&&!!a.end).map(a=>({name:a.name??"",start:a.start,end:a.end,periods:(a.periods??[]).map(i=>({start:i.start,end:i.end}))}))}}const Bi=(e,t="")=>H({timezone:e,name:t,weekly:{},holidays:[]},e),Ui=/^(?:[01]\d|2[0-3]):[0-5]\d$/,pe=(e,t=!1)=>Ui.test(e)?Number(e.slice(0,2))*60+Number(e.slice(3)):t&&e==="24:00"?1440:null;function dt(e,t){if(e.length>8)return[{field:t,key:"tooMany"}];const s=[];if(e.forEach((i,n)=>{const r=pe(i.start),d=pe(i.end,!0);r===null||d===null?s.push({field:`${t}.${n}`,key:"time"}):r>=d&&s.push({field:`${t}.${n}`,key:"order"})}),s.length)return s;const a=[...e].sort((i,n)=>i.start.localeCompare(n.start));for(let i=1;i<a.length;i++)if((pe(a[i-1].end,!0)??0)>(pe(a[i].start)??0))return[{field:t,key:"overlap"}];return[]}function ct(e){const t=[],s=e.name.trim();(!s||s.length>32)&&t.push({field:"name",key:"name"}),(!e.timezone||e.timezone.length>64)&&t.push({field:"timezone",key:"zone"});for(const n of oe)t.push(...dt(e.weekly[n]??[],`weekly.${n}`));e.holidays.length>64&&t.push({field:"holidays",key:"tooMany"});const a=/^\d{4}-\d{2}-\d{2}$/;e.holidays.forEach((n,r)=>{(!n.name.trim()||n.name.trim().length>32)&&t.push({field:`holidays.${r}.name`,key:"name"}),!a.test(n.start)||!a.test(n.end)?t.push({field:`holidays.${r}`,key:"date"}):n.start>n.end&&t.push({field:`holidays.${r}`,key:"dateOrder"}),t.push(...dt(n.periods,`holidays.${r}.periods`))});const i=e.holidays.filter(n=>a.test(n.start)&&a.test(n.end)).sort((n,r)=>n.start.localeCompare(r.start));for(let n=1;n<i.length;n++)i[n-1].end>=i[n].start&&t.push({field:"holidays",key:"dateOverlap"});return t}function ht(e){const t=s=>[...s].map(a=>({start:a.start,end:a.end})).sort((a,i)=>a.start.localeCompare(i.start));return{timezone:e.timezone,name:e.name.trim(),weekly:Object.fromEntries(oe.map(s=>[s,t(e.weekly[s]??[])])),holidays:e.holidays.map(s=>({name:s.name.trim(),start:s.start,end:s.end,periods:t(s.periods)})).sort((s,a)=>s.start.localeCompare(a.start))}}function ut(e,t){return e?oe.filter(s=>(e.weekly[s]??[]).length).map(s=>`${t.days[s]} ⁦${(e.weekly[s]??[]).map(a=>`${a.start}–${a.end}`).join(", ")}⁩`):[]}const pt=/^\d{4,16}$/;function Ki(e){if(e.action==="set"){if(!pt.test(e.newCode))return"newCode";if(e.newCode!==e.repeatCode)return"repeat"}return e.expected&&!pt.test(e.currentCode)?"currentCode":(e.template!==void 0&&e.slot!==void 0?Oa(e.template,e.typed,{slot:e.slot}):e.typed.trim()===e.phrase)?null:"typed"}const Gi=(e,t)=>w(e,{slot:t}),Vi=(e,t)=>Ca(e,{slot:t});function Yi(e,t){return e?t.reasons[e]??(e.startsWith("schedule_")?t.reasons.schedule_invalid:xt(e)):""}function wt(e,t){const s=Yi(e.code,t);switch(e.status){case"sending":return t.status.sending;case"sent":return t.status.sent;case"acknowledged":return t.status.acknowledged;case"partial":return t.status.partial;case"refused":return w(t.status.refused,{reason:s||t.reasons.unknown_reason});case"not_sent":return s?w(t.status.notSentWhy,{reason:s}):t.status.notSent;default:return s&&e.code!=="network"?w(t.status.unknownWhy,{reason:s}):t.status.unknown}}function ft(e){return e==="acknowledged"?"ok":e==="refused"||e==="not_sent"?"err":e==="sending"||e==="sent"?"busy":"warn"}const Yt={title:"שינויים טכניים",open:"ניהול טכני של הדלתות",heading:"ניהול טכני · {name}",sub:"שינויים בהגדרות הדלתות של העמדה. כל שינוי דורש אישור ונרשם ביומן.",loading:"טוען…",unavailable:"לא ניתן לטעון את הנתונים כרגע.",retry:"נסה שוב",close:"סגירה",notAllowed:"שינויים טכניים בדלתות של העמדה הזו מותרים למנהלי מערכת בלבד.",offline:"העמדה אינה מחוברת: אפשר לשמור לוחות זמנים ולהשהות תוכניות, אבל לא להחיל תוכנית או לשנות קוד.",unsupported:"הגרסה המותקנת של מערכת האינטרקום אינה מציעה את הפעולה הזו.",noDoors:"לעמדה אין דלתות מנוהלות.",tabs:{hold:"לוחות החזקה",codes:"קודים ציבוריים",programs:"תוכניות",history:"יומן"},door:"מנעול {n}",days:{Sunday:"א׳",Monday:"ב׳",Tuesday:"ג׳",Wednesday:"ד׳",Thursday:"ה׳",Friday:"ו׳",Saturday:"ש׳"},dayNames:{Sunday:"ראשון",Monday:"שני",Tuesday:"שלישי",Wednesday:"רביעי",Thursday:"חמישי",Friday:"שישי",Saturday:"שבת"},hold:{none:"אין לוח החזקה",draftNote:"לוח החזקה הוא טיוטה: הוא לא פותח את הדלת עד שמחילים אותו כתוכנית.",add:"הוספה",edit:"עריכה",remove:"מחיקה",holidays:"תאריכים מיוחדים: {n}",noHours:"סגור כל השבוע"},editor:{titleNew:"לוח החזקה חדש · {door}",titleEdit:"עריכת לוח החזקה · {door}",name:"שם",zone:"אזור זמן",week:"שעות פתיחה בשבוע",closed:"סגור",addPeriod:"הוספת טווח",removePeriod:"הסרת הטווח",from:"מ־",to:"עד",holidays:"תאריכים מיוחדים",addHoliday:"הוספת תאריך",removeHoliday:"הסרת התאריך",holidayName:"שם",holidayStart:"מתאריך",holidayEnd:"עד תאריך",holidayClosed:"סגור כל היום",holidayOpen:"פתוח בשעות",save:"שמירה",cancel:"ביטול",problems:{name:"יש לתת שם (עד 32 תווים).",time:"שעה לא תקינה (HH:MM, סיום עד 24:00).",order:"שעת ההתחלה חייבת להיות לפני שעת הסיום.",overlap:"טווחי השעות חופפים.",tooMany:"יותר מדי טווחים.",date:"תאריך לא תקין.",dateOrder:"תאריך ההתחלה אחרי תאריך הסיום.",dateOverlap:"התאריכים המיוחדים חופפים.",zone:"אזור הזמן חסר."}},codes:{slot:"קוד {n}",set:"מוגדר",notSet:"לא מוגדר",unknown:"לא ידוע",never:"ערך של קוד אף פעם לא מוצג כאן - רק אם הוא מוגדר.",define:"הגדרה",replace:"החלפה",clear:"ניקוי",formSet:"הגדרת {slot}",formReplace:"החלפת {slot}",formClear:"ניקוי {slot}",door:"הדלת שהקוד פותח",newCode:"קוד חדש (4-16 ספרות)",repeat:"הקוד החדש שוב",current:"הקוד הנוכחי",currentHint:"העמדה מבקשת את הקוד הנוכחי כדי להחליף או לנקות אותו.",compatibility:"מצב תאימות (העמדה אינה מצהירה על תמיכה)",typed:"לאישור, הקלידו: {phrase}",send:"שליחה לעמדה",cancel:"ביטול",load:"קריאת מצב הקודים",problems:{newCode:"קוד חייב להכיל 4-16 ספרות.",repeat:"שני הקודים החדשים אינם זהים.",currentCode:"יש להזין את הקוד הנוכחי (4-16 ספרות).",typed:"הטקסט שהוקלד אינו תואם."},rate:"עד {n} שינויי קוד ב־{m} דקות."},programs:{none:"אין תוכנית",on:"מופעלת",paused:"מושהית",removing:"בהסרה",exec:{idle:"לא מחזיקה כרגע",opening:"שולחת החזקה",held_acknowledged:"החזקה אושרה (המצב הפיזי לא אומת)",restoring:"חוזרת לשליטה רגילה",unknown:"תוצאה לא ידועה"},apply:"החלה מלוח ההחזקה",resume:"הפעלה מחדש",pause:"השהיה",remove:"הסרה",needDraft:"כדי להחיל תוכנית שמרו קודם לוח החזקה לדלת.",pauseFirst:"כדי להחיל לוח חדש יש להשהות קודם את התוכנית."},confirm:{hold_save:{title:"לשמור את לוח ההחזקה?",one:'הלוח "{name}" יישמר כטיוטה ל{door} בעמדה {station}. הדלת לא תיפתח עד שתוחל תוכנית.'},hold_delete:{title:"למחוק את לוח ההחזקה?",one:"לוח ההחזקה של {door} בעמדה {station} יימחק."},program_apply:{title:"להחיל תוכנית החזקה?",one:'מעכשיו {door} בעמדה {station} תוחזק פתוחה אוטומטית בשעות של "{name}". המערכת תפעל לבד לפי הלוח.'},program_pause:{title:"להשהות את התוכנית?",one:"התוכנית של {door} בעמדה {station} תושהה, והדלת תתבקש לחזור לשליטה רגילה."},program_remove:{title:"להסיר את התוכנית?",one:"התוכנית של {door} בעמדה {station} תוסר, והדלת תתבקש לחזור לשליטה רגילה."},send:"אישור ושליחה",cancel:"ביטול"},status:{sending:"שולח…",sent:"נשלח, ממתין לתשובה",acknowledged:"בוצע ואושר",partial:"בוצע חלקית: התוכנית נשמרה, אך לא ברור אם הטיוטה הישנה נמחקה",refused:"WisKey סירב: {reason}",notSent:"לא נשלח",notSentWhy:"לא נשלח: {reason}",unknown:"נשלח, לא התקבלה תשובה ברורה - ייתכן שבוצע. טענו מחדש לפני שמנסים שוב",unknownWhy:"נשלח, לא התקבלה תשובה ברורה ({reason}) - ייתכן שבוצע. טענו מחדש לפני שמנסים שוב"},kinds:{hold_save:"שמירת לוח",hold_delete:"מחיקת לוח",code_write:"קוד ציבורי",program_save:"החלת תוכנית",program_action:"עדכון תוכנית"},historyEmpty:"אין עדיין שינויים טכניים בעמדה הזו.",historyCode:"{action} {slot}",codeActions:{set:"הגדרת",clear:"ניקוי"},programActions:{pause:"השהיה",remove:"הסרה"},reasons:{unauthorized:"אין הרשאה לפקודה הזו",forbidden:"אין הרשאה",reauth_required:"נדרש אימות מחדש לפעולות רגישות",screen_locked:"המסך נעול",approval_required:"נדרש אישור כפול",device_busy:"העמדה עסוקה בפקודה טכנית אחרת",revision_conflict:"הנתונים השתנו מאז שנטענו",hold_pause_before_edit:"יש להשהות את התוכנית קודם",schedule_limit:"הגעתם למספר המרבי של לוחות",operation_unsupported:"העמדה אינה תומכת בפעולה",unmanaged_lock:"הדלת אינה מנוהלת",station_retiring:"העמדה בהוצאה משימוש",station_unloaded:"העמדה נטענה מחדש באמצע הפעולה",invalid_fields:"פרמטרים לא תקינים",schedule_invalid:"לוח הזמנים אינו תקין",confirmation_required:"לא אושר",typed_confirmation_required:"הטקסט לאישור לא הוקלד נכון",expired:"הבקשה פגה לפני שנשלחה",intercom_duplicate_command:"כבר נשלח",intercom_station_offline:"העמדה אינה מחוברת",intercom_station_read_only:"העמדה מחוברת לקריאה בלבד",station_read_only:"העמדה מחוברת לקריאה בלבד",capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_capabilities_not_read:"היכולות של העמדה עוד לא נקראו",intercom_station_not_found:"העמדה לא נמצאה",intercom_lock_unknown:"אין לעמדה דלת כזו",door_tech_invalid:"ערך לא תקין",door_tech_unsupported:"הגרסה המותקנת אינה מציעה את הפעולה",door_tech_cooldown:"נשלח לפני רגע",door_tech_code_rate_limited:"יותר מדי שינויי קוד בזמן קצר",door_tech_rate_limited:"יותר מדי שינויים בזמן קצר",door_tech_busy:"שינוי אחר בעמדה עדיין רץ",door_tech_code_not_set:"הקוד אינו מוגדר",relay_map_unreadable:"לא ניתן היה לקרוא את מיפוי הדלתות",explicit_deny:"ההרשאה נשללה בעמדה הזו",no_binding:"אין הרשאה",wall_account:"חשבון תצוגה",intercom_unavailable:"מערכת האינטרקום אינה זמינה",intercom_busy:"מערכת האינטרקום עסוקה",intercom_rate_limited:"הוגבל קצב",rate_limited:"הוגבל קצב",timeout:"אין תשובה בזמן",action_failed:"כשל לא מפורט",invalid_response:"תשובה לא צפויה",ambiguous_write:"העמדה לא אישרה בבירור",readback_mismatch:"הקריאה החוזרת לא תאמה",network:"אין חיבור לשרת",unknown_reason:"סיבה לא ידועה"}},Qt=_t("en","i18n/wiskey-door-tech","en");function S(){return St(["en"])==="en"?Qt:Yt}zt("i18n/wiskey-door-tech",{he:Yt,en:Qt});var Qi=Object.defineProperty,Ji=Object.getOwnPropertyDescriptor,T=(e,t,s,a)=>{for(var i=a>1?void 0:a?Ji(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&Qi(t,s,i),i};let _=class extends F{constructor(){super(...arguments),this.station=null,this.live=!0,this.open=!1,this.tab="hold",this.phase="idle",this.view=null,this.programs=null,this.holds={},this.zone="Asia/Jerusalem",this.codes=null,this.codesPhase="idle",this.editing=null,this.codeForm=null,this.pending=null,this.running=null,this.results={},this.queued=null,this.reread=null,this.seq=0,this.loadedFor=""}mayWrite(){return O("system.configure")||O("access.stations.manage")}willUpdate(e){e.has("station")&&this.station&&this.station.id!==this.loadedFor&&(this.loadedFor=this.station.id,this.reset()),this.hidden=!this.station||!this.mayWrite()}reset(){this.seq++,this.open=!1,this.view=null,this.programs=null,this.holds={},this.codes=null,this.codesPhase="idle",this.phase="idle",this.editing=null,this.codeForm=null,this.pending=null,this.running=null,this.results={},this.queued=null,this.reread=null}doors(){return(this.view?.locks??this.station?.locks.map(e=>({door:e.physical_index,name:e.name??null}))??[]).map(e=>e.door)}doorName(e){const t=S();return this.view?.locks.find(a=>a.door===e)?.name?.trim()||w(t.door,{n:e})}async openDialog(){this.open=!0,this.tab="hold",this.queued=null,await this.load()}async load(){const e=this.station;if(!e)return;const t=++this.seq;this.phase="loading";try{const s=await Ri(e.id);if(t!==this.seq)return;if(this.view=s,!s.allowed){this.phase="ready";return}const[a,...i]=await Promise.all([qt(e.id),...s.locks.map(n=>Ei(e.id,n.door))]);if(t!==this.seq)return;this.programs=a.programs,this.zone=a.programs?.timezone||i.find(n=>n.hold?.timezone)?.hold?.timezone||this.zone,this.holds=Object.fromEntries(s.locks.map((n,r)=>[n.door,i[r]?.hold?.draft??null])),this.phase="ready"}catch{t===this.seq&&(this.phase="error")}}async loadCodes(){const e=this.station;if(!e)return;const t=this.seq;this.codesPhase="loading";try{const s=await At(e.id);if(t!==this.seq)return;this.codes=s.codes,this.codesPhase=s.codes?"ready":"error"}catch{t===this.seq&&(this.codesPhase="error")}}pick(e){this.tab=e,this.pending=null,this.queued=null,e==="codes"&&this.codesPhase==="idle"&&this.loadCodes()}ask(e){this.pending=e,this.updateComplete.then(()=>{const t=this.renderRoot.querySelector("[data-wk-dt-confirm]");t?.scrollIntoView({block:"nearest"}),t?.querySelector("[data-wk-dt-send]")?.focus()})}async send(){const e=this.pending;!e||this.running||(this.pending=null,await this.execute(e.key,e.kind,e.send))}async execute(e,t,s){const a=this.station?.id;this.running=e,this.results={...this.results,[e]:{kind:t,status:"sending",code:null,retry_after_s:null,data:null}};const i=await s();if(this.station?.id!==a)return;this.running=null,this.results={...this.results,[e]:i},this.applyAnswer(e,i),this.dispatchEvent(new CustomEvent("door-tech-changed",{detail:i,bubbles:!0,composed:!0}));const n=(async()=>{await this.load(),e.startsWith("code:")&&await this.loadCodes()})();this.reread=n,await n,this.reread===n&&(this.reread=null)}applyAnswer(e,t){const s=Number(e.slice(e.indexOf(":")+1));t.kind==="hold_save"&&t.status==="acknowledged"&&(this.editing=null);const a=ji(t);a!==void 0&&(this.holds={...this.holds,[s]:a});const i=Wi(t);i!==void 0&&this.codes&&(this.codes={...this.codes,slots:this.codes.slots.map(n=>n.slot===s?{...n,configured:i}:n)})}afterRead(e,t){const s=this.reread;if(!s){t();return}const a=this.station?.id;this.queued=e,s.then(()=>{this.queued===e&&(this.queued=null,!(this.station?.id!==a||!this.open||this.running)&&t())})}programOf(e){return this.programs?.programs.find(t=>t.door===e)??null}editHold(e){const t=this.holds[e]??null;t&&t.revision===null||(this.editing={door:e,revision:t?.revision??0,body:t?.policy?H(t.policy,this.zone):Bi(this.zone)})}applyProgram(e){const t=this.programOf(e),s=this.holds[e]??null;s?.policy&&(!t||!t.enabled&&!t.removing)&&this.askProgramSave(e,H(s.policy,this.zone),t?.revision??0)}resumeProgram(e){const t=this.programOf(e);t&&!t.enabled&&!t.removing&&t.policy&&t.revision!==null&&this.askProgramSave(e,H(t.policy,this.zone),t.revision)}programStep(e,t){const s=this.programOf(e);s&&!s.removing&&(t==="remove"||s.enabled)&&this.askProgramAction(s,t)}openCodeForm(e,t){const s=this.codes?.slots.find(a=>a.slot===e);!s||s.configured===null||this.codeForm||t==="clear"&&!s.configured||(this.codeForm={slot:e,action:t,expected:t==="clear"||s.configured===!0,door:this.doors()[0]??1,compatibility:!1})}stationName(){return this.station?.name??""}askHoldSave(){const e=this.editing,t=this.station;if(!e||!t||ct(e.body).length)return;const s=S(),a=ht(e.body),i=e.door,n=e.revision;this.ask({key:`hold:${i}`,kind:"hold_save",title:s.confirm.hold_save.title,sentence:w(s.confirm.hold_save.one,{name:a.name,door:this.doorName(i),station:this.stationName()}),send:()=>ee("hold_save",()=>Li(t.id,i,n,a))})}askHoldDelete(e){const t=this.station,s=this.holds[e];if(!t||!s||s.revision===null)return;const a=S(),i=s.revision;this.ask({key:`hold:${e}`,kind:"hold_delete",title:a.confirm.hold_delete.title,sentence:w(a.confirm.hold_delete.one,{door:this.doorName(e),station:this.stationName()}),send:()=>ee("hold_delete",()=>Di(t.id,e,i))})}askProgramSave(e,t,s){const a=this.station;if(!a)return;const i=S();this.ask({key:`program:${e}`,kind:"program_save",title:i.confirm.program_apply.title,sentence:w(i.confirm.program_apply.one,{name:t.name,door:this.doorName(e),station:this.stationName()}),send:()=>ee("program_save",()=>Mi(a.id,e,s,ht(t),!0))})}askProgramAction(e,t){const s=this.station;if(!s||e.door===null||e.revision===null)return;const a=S(),i=t==="pause"?a.confirm.program_pause:a.confirm.program_remove,n=e.door,r=e.revision;this.ask({key:`program:${n}`,kind:"program_action",title:i.title,sentence:w(i.one,{door:this.doorName(n),station:this.stationName()}),send:()=>ee("program_action",()=>Ii(s.id,n,r,t))})}async sendCode(e){e.preventDefault();const t=this.codeForm,s=this.station,a=this.view;if(!t||!s||!a||this.running)return;const i=this.renderRoot,n=p=>i.querySelector(`[data-wk-dt-code-field="${p}"]`)?.value??"",r={action:t.action,expected:t.expected,newCode:n("new"),repeatCode:n("repeat"),currentCode:n("current"),typed:n("typed"),phrase:Gi(a.confirm_phrase,t.slot),template:a.confirm_phrase,slot:t.slot},d=Ki(r),c=i.querySelector("[data-wk-dt-code-problem]");if(d){c&&(c.textContent=S().codes.problems[d]);return}const u={slot:t.slot,action:t.action,door:t.door,expected:t.expected,newCode:r.newCode,currentCode:r.currentCode,compatibility:t.compatibility,confirmText:r.typed};i.querySelectorAll("[data-wk-dt-code-field]").forEach(p=>p.value=""),r.newCode=r.repeatCode=r.currentCode="",this.codeForm=null,await this.execute(`code:${t.slot}`,"code_write",()=>ee("code_write",()=>Ni(s.id,u)))}render(){const e=this.station;if(!e||!this.mayWrite())return l;const t=S();return o`<div class="row" data-wk-dt=${e.id}>
        <span class="t"><sw-icon name="wrench" size=${14}></sw-icon>${t.title}</span>
        <wk-action-button icon="door" data-wk-dt-open @click=${()=>void this.openDialog()}>${t.open}</wk-action-button>
      </div>
      ${this.open?this.renderDialog(e):l}`}renderDialog(e){const t=S();return o`<sw-dialog
      open
      xl
      heading=${w(t.heading,{name:e.name})}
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
        ${s.map(a=>o`<button type="button" role="tab" aria-selected=${String(this.tab===a)} data-wk-dt-tab=${a} @click=${()=>this.pick(a)}>${e.tabs[a]}</button>`)}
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
    </div>`}confirmAt(e){return this.pending?.key===e?this.renderConfirm(this.pending):l}result(e){const t=this.results[e];return t?o`<span class="line" role="status" data-wk-dt-result=${e} data-status=${t.status} data-tone=${ft(t.status)}>${wt(t,S())}</span>`:l}unsupported(e){return this.view?.commands?.[e]?.available===!1}renderHold(){const e=S();return this.editing?this.renderEditor():o`<p class="note">${e.hold.draftNote}</p>
      ${this.doors().map(t=>{const s=this.holds[t]??null,a=s?.policy?H(s.policy,this.zone):null,i=ut(a,e),n=`hold:${t}`,r=this.running===n;return o`<div class="door" data-wk-dt-hold=${t}>
          <div class="dh">
            <span class="n">${this.doorName(t)}${a?o` · <bdi>${a.name}</bdi>`:l}</span>
            <div class="btns">
              ${this.unsupported("hold_save")?l:o`<wk-action-button icon=${s?"edit":"plus"} data-wk-dt-hold-edit=${t} ?busy=${this.queued===`hold-edit:${t}`} ?disabled=${!this.live||!!this.running||s?.revision===null}
                    @click=${()=>this.afterRead(`hold-edit:${t}`,()=>this.editHold(t))}>${s?e.hold.edit:e.hold.add}</wk-action-button>`}
              ${s&&!this.unsupported("hold_delete")?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-hold-delete=${t} ?busy=${r||this.queued===`hold-delete:${t}`} ?disabled=${!this.live||!!this.running}
                    @click=${()=>this.afterRead(`hold-delete:${t}`,()=>this.askHoldDelete(t))}>${e.hold.remove}</wk-action-button>`:l}
            </div>
          </div>
          ${a?o`<div class="lines">${i.length?i.map(d=>o`<bdi>${d}</bdi>`):o`<span>${e.hold.noHours}</span>`}${a.holidays.length?o`<span>${w(e.hold.holidays,{n:a.holidays.length})}</span>`:l}</div>`:o`<span class="line">${e.hold.none}</span>`}
          ${this.confirmAt(n)} ${this.result(n)}
        </div>`})}`}change(e){if(!this.editing)return;const t=structuredClone(this.editing.body);e(t),this.editing={...this.editing,body:t}}periodInputs(e,t,s,a){const i=S().editor;return o`${e.map((n,r)=>o`<span class="period" data-wk-dt-period=${`${t}.${r}`}>
        <input class="hm" inputmode="numeric" maxlength="5" placeholder="07:00" aria-label=${i.from} .value=${n.start} @input=${d=>s(r,"start",d.target.value)} />
        <span aria-hidden="true">–</span>
        <input class="hm" inputmode="numeric" maxlength="5" placeholder="19:00" aria-label=${i.to} .value=${n.end} @input=${d=>s(r,"end",d.target.value)} />
        <wk-action-button tone="quiet" icon="close" icon-only label=${i.removePeriod} @click=${()=>a(r)}></wk-action-button>
      </span>`)}`}renderEditor(){const e=S(),t=this.editing,s=t.body,a=ct(s),i=r=>a.filter(d=>d.field===r||d.field.startsWith(r+".")),n=r=>r.length?o`<span class="problem">${e.editor.problems[r[0].key]}</span>`:l;return o`<div class="form" data-wk-dt-editor=${t.door}>
      <h5>${w(t.revision?e.editor.titleEdit:e.editor.titleNew,{door:this.doorName(t.door)})}</h5>
      <div class="grid2">
        <label class="f">${e.editor.name}<input data-wk-dt-name maxlength="32" .value=${s.name} aria-invalid=${String(!!i("name").length)} @input=${r=>this.change(d=>d.name=r.target.value)} />${n(i("name"))}</label>
        <label class="f">${e.editor.zone}<input class="ltr" data-wk-dt-zone maxlength="64" .value=${s.timezone} @input=${r=>this.change(d=>d.timezone=r.target.value.trim())} />${n(i("timezone"))}</label>
      </div>
      <div>
        <div class="line">${e.editor.week}</div>
        ${oe.map(r=>{const d=s.weekly[r]??[];return o`<div class="day" data-wk-dt-day=${r}>
            <span class="dn">${e.dayNames[r]}</span>
            <div>
              <div class="periods">
                ${d.length?l:o`<span class="closed">${e.editor.closed}</span>`}
                ${this.periodInputs(d,r,(c,u,p)=>this.change(f=>f.weekly[r][c][u]=p),c=>this.change(u=>u.weekly[r].splice(c,1)))}
                ${d.length<8?o`<wk-action-button tone="quiet" icon="plus" data-wk-dt-add-period=${r} @click=${()=>this.change(c=>c.weekly[r].push(d.length?{start:"",end:""}:{start:"07:00",end:"19:00"}))}>${e.editor.addPeriod}</wk-action-button>`:l}
              </div>
              ${n(i(`weekly.${r}`))}
            </div>
          </div>`})}
      </div>
      <div class="form">
        <div class="line">${e.editor.holidays}</div>
        ${s.holidays.map((r,d)=>o`<div class="holiday" data-wk-dt-holiday=${d}>
            <div class="grid2">
              <label class="f">${e.editor.holidayName}<input maxlength="32" .value=${r.name} @input=${c=>this.change(u=>u.holidays[d].name=c.target.value)} /></label>
              <span></span>
              <label class="f">${e.editor.holidayStart}<input type="date" lang=${Ke()} min="2000-01-01" max="2037-12-31" .value=${r.start} @input=${c=>this.change(u=>u.holidays[d].start=c.target.value)} /></label>
              <label class="f">${e.editor.holidayEnd}<input type="date" lang=${Ke()} min="2000-01-01" max="2037-12-31" .value=${r.end} @input=${c=>this.change(u=>u.holidays[d].end=c.target.value)} /></label>
            </div>
            <div class="periods">
              ${r.periods.length?l:o`<span class="closed">${e.editor.holidayClosed}</span>`}
              ${this.periodInputs(r.periods,`h${d}`,(c,u,p)=>this.change(f=>f.holidays[d].periods[c][u]=p),c=>this.change(u=>u.holidays[d].periods.splice(c,1)))}
              <wk-action-button tone="quiet" icon="plus" @click=${()=>this.change(c=>c.holidays[d].periods.push({start:"08:00",end:"12:00"}))}>${e.editor.addPeriod}</wk-action-button>
              <wk-action-button tone="quiet" icon="trash" @click=${()=>this.change(c=>c.holidays.splice(d,1))}>${e.editor.removeHoliday}</wk-action-button>
            </div>
            ${n(i(`holidays.${d}`))}
          </div>`)}
        ${n(a.filter(r=>r.field==="holidays"))}
        <div class="btns">
          <wk-action-button tone="quiet" icon="plus" data-wk-dt-add-holiday @click=${()=>this.change(r=>r.holidays.push({name:"",start:"",end:"",periods:[]}))}>${e.editor.addHoliday}</wk-action-button>
        </div>
      </div>
      <div class="btns">
        <wk-action-button tone="primary" icon="check" data-wk-dt-save ?busy=${this.queued==="hold-save"} ?disabled=${!this.live||!!this.running||a.length>0} @click=${()=>this.afterRead("hold-save",()=>this.askHoldSave())}>${e.editor.save}</wk-action-button>
        <wk-action-button data-wk-dt-editor-cancel ?disabled=${!!this.running} @click=${()=>(this.editing=null,this.pending=null)}>${e.editor.cancel}</wk-action-button>
      </div>
      ${this.confirmAt(`hold:${t.door}`)} ${this.result(`hold:${t.door}`)}
    </div>`}renderPrograms(){const e=S(),t=this.view?.online!==!1;return o`${this.doors().map(s=>{const a=this.programs?.programs.find(m=>m.door===s)??null,i=this.holds[s]??null,n=i?.policy?H(i.policy,this.zone):null,r=`program:${s}`,d=!this.live||!!this.running,c=!this.unsupported("program_save"),u=!this.unsupported("program_action"),p=!!a&&!a.enabled&&!a.removing,f=a?a.removing?e.programs.removing:a.enabled?e.programs.on:e.programs.paused:e.programs.none,x=a?.execution?.status?e.programs.exec[a.execution.status]:null,z=a?.policy?H(a.policy,this.zone):null;return o`<div class="door" data-wk-dt-program=${s} data-state=${a?a.removing?"removing":a.enabled?"on":"paused":"none"}>
        <div class="dh">
          <span class="n">${this.doorName(s)}${z?.name?o` · <bdi>${z.name}</bdi>`:l}</span>
          <sw-badge kind=${a?a.removing?"stale":a.enabled?"live":"offline":"neutral"} label=${f}></sw-badge>
        </div>
        ${z?o`<div class="lines">${ut(z,e).map(m=>o`<bdi>${m}</bdi>`)}</div>`:l}
        ${x&&a?.enabled?o`<span class="line">${x}</span>`:l}
        <div class="btns">
          ${c&&n&&(!a||p)?o`<wk-action-button tone="primary" icon="play" data-wk-dt-program-apply=${s} ?busy=${this.queued===`program-apply:${s}`} ?disabled=${d||!t} @click=${()=>this.afterRead(`program-apply:${s}`,()=>this.applyProgram(s))}>${e.programs.apply}</wk-action-button>`:l}
          ${c&&p&&z&&a?.revision!==null?o`<wk-action-button icon="play" data-wk-dt-program-resume=${s} ?busy=${this.queued===`program-resume:${s}`} ?disabled=${d||!t} @click=${()=>this.afterRead(`program-resume:${s}`,()=>this.resumeProgram(s))}>${e.programs.resume}</wk-action-button>`:l}
          ${u&&a?.enabled&&!a.removing?o`<wk-action-button icon="pause" data-wk-dt-program-pause=${s} ?busy=${this.queued===`program-pause:${s}`} ?disabled=${d} @click=${()=>this.afterRead(`program-pause:${s}`,()=>this.programStep(s,"pause"))}>${e.programs.pause}</wk-action-button>`:l}
          ${u&&a&&!a.removing?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-program-remove=${s} ?busy=${this.queued===`program-remove:${s}`} ?disabled=${d} @click=${()=>this.afterRead(`program-remove:${s}`,()=>this.programStep(s,"remove"))}>${e.programs.remove}</wk-action-button>`:l}
        </div>
        ${!n&&(!a||p)?o`<span class="line">${e.programs.needDraft}</span>`:l}
        ${n&&a?.enabled?o`<span class="line">${e.programs.pauseFirst}</span>`:l}
        ${this.confirmAt(r)} ${this.result(r)}
      </div>`})}`}renderCodes(){const e=S();if(this.codesPhase==="loading"&&!this.codes)return o`<p class="note" role="status">${e.loading}</p>`;if(this.codesPhase==="error"&&!this.codes)return o`<p class="note" data-wk-dt-codes-error>${e.unavailable} <wk-action-button tone="quiet" @click=${()=>void this.loadCodes()}>${e.retry}</wk-action-button></p>`;const t=this.codes;if(!t)return o`<wk-action-button @click=${()=>void this.loadCodes()}>${e.codes.load}</wk-action-button>`;const s=this.view?.online!==!1,a=!this.unsupported("code_write"),i=this.view?.limits;return o`<p class="note">${e.codes.never}${i?o` ${w(e.codes.rate,{n:i.code_max,m:Math.round(i.code_window_s/60)})}`:l}</p>
      ${this.codeForm?this.renderCodeForm(this.codeForm,t):l}
      ${t.slots.map(n=>{const r=`code:${n.slot}`,d=n.configured===!0?e.codes.set:n.configured===!1?e.codes.notSet:e.codes.unknown,c=!this.live||!!this.running||!s||n.configured===null||!!this.codeForm;return o`<div class="door" data-wk-dt-slot=${n.slot} data-configured=${String(n.configured)}>
          <div class="dh">
            <span class="n">${w(e.codes.slot,{n:n.slot})}</span>
            <sw-badge kind=${n.configured===!0?"live":n.configured===!1?"offline":"unknown"} label=${d}></sw-badge>
          </div>
          ${a?o`<div class="btns">
                <wk-action-button icon="lock" data-wk-dt-code-set=${n.slot} ?busy=${this.queued===`code-set:${n.slot}`} ?disabled=${c}
                  @click=${()=>this.afterRead(`code-set:${n.slot}`,()=>this.openCodeForm(n.slot,"set"))}>${n.configured?e.codes.replace:e.codes.define}</wk-action-button>
                ${n.configured?o`<wk-action-button tone="danger" icon="trash" data-wk-dt-code-clear=${n.slot} ?busy=${this.queued===`code-clear:${n.slot}`} ?disabled=${c}
                      @click=${()=>this.afterRead(`code-clear:${n.slot}`,()=>this.openCodeForm(n.slot,"clear"))}>${e.codes.clear}</wk-action-button>`:l}
              </div>`:l}
          ${this.result(r)}
        </div>`})}`}renderCodeForm(e,t){const s=S(),a=w(s.codes.slot,{n:e.slot}),i=e.action==="clear"?s.codes.formClear:e.expected?s.codes.formReplace:s.codes.formSet,n=Vi(this.view?.confirm_phrase??Pa.door_code.he,e.slot),r=this.doors();return o`<form class="confirm" data-wk-dt-code-form=${e.slot} data-action=${e.action} autocomplete="off" @submit=${d=>void this.sendCode(d)}>
      <h5>${w(i,{slot:a})}</h5>
      ${r.length>1?o`<div class="f"><span>${s.codes.door}</span>
            <sw-dropdown block data-wk-dt-code-door label=${s.codes.door} .value=${String(e.door)}
              .items=${r.map(d=>({id:String(d),label:this.doorName(d)}))}
              @change=${d=>this.codeForm={...e,door:Number(d.detail.id)}}></sw-dropdown></div>`:l}
      ${e.action==="set"?o`<div class="grid2">
            <label class="f">${s.codes.newCode}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="16" data-wk-dt-code-field="new" /></label>
            <label class="f">${s.codes.repeat}<input type="password" inputmode="numeric" autocomplete="new-password" maxlength="16" data-wk-dt-code-field="repeat" /></label>
          </div>`:l}
      ${e.expected?o`<label class="f">${s.codes.current}<input type="password" inputmode="numeric" autocomplete="off" maxlength="16" data-wk-dt-code-field="current" /><span class="line">${s.codes.currentHint}</span></label>`:l}
      ${t.capabilities.advertised===!1&&e.action==="set"?o`<label class="check"><sw-toggle size="sm" labelHidden in-label label=${s.codes.compatibility} data-wk-dt-code-compat .checked=${e.compatibility} @change=${d=>this.codeForm={...e,compatibility:ms(d)}}></sw-toggle>${s.codes.compatibility}</label>`:l}
      <label class="f">${w(s.codes.typed,{phrase:n})}<input autocomplete="off" maxlength="32" data-wk-dt-code-field="typed" /></label>
      <span class="problem" role="alert" data-wk-dt-code-problem></span>
      <div class="btns">
        <wk-action-button tone="primary" icon="lock" data-wk-dt-code-send ?disabled=${!this.live||!!this.running} @click=${d=>void this.sendCode(d)}>${s.codes.send}</wk-action-button>
        <wk-action-button data-wk-dt-code-cancel @click=${()=>this.codeForm=null}>${s.codes.cancel}</wk-action-button>
      </div>
    </form>`}renderHistory(){const e=S(),t=this.view?.history??[];return t.length?o`<ul class="hist" data-wk-dt-history>
      ${t.map(s=>{const a=s.kind==="code_write"&&s.slot?w(e.historyCode,{action:e.codeActions[s.code_action??"set"],slot:w(e.codes.slot,{n:s.slot})}):`${s.kind==="program_action"&&s.program_action?e.programActions[s.program_action]:e.kinds[s.kind]}${s.door?` · ${this.doorName(s.door)}`:""}`;return o`<li data-wk-dt-history-row=${s.kind} data-status=${s.status}>
          <span>${a}</span>
          <span class="line" data-tone=${ft(s.status)}><bdi>${new Date(s.at).toLocaleString(Tt(),{dateStyle:"short",timeStyle:"short"})}</bdi> · ${wt(s,e)}</span>
        </li>`})}
    </ul>`:o`<p class="note" data-wk-dt-history-empty>${e.historyEmpty}</p>`}};_.styles=B`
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
  `;T([$({attribute:!1})],_.prototype,"station",2);T([$({type:Boolean})],_.prototype,"live",2);T([h()],_.prototype,"open",2);T([h()],_.prototype,"tab",2);T([h()],_.prototype,"phase",2);T([h()],_.prototype,"view",2);T([h()],_.prototype,"programs",2);T([h()],_.prototype,"holds",2);T([h()],_.prototype,"zone",2);T([h()],_.prototype,"codes",2);T([h()],_.prototype,"codesPhase",2);T([h()],_.prototype,"editing",2);T([h()],_.prototype,"codeForm",2);T([h()],_.prototype,"pending",2);T([h()],_.prototype,"running",2);T([h()],_.prototype,"results",2);T([h()],_.prototype,"queued",2);_=T([N("wk-door-tech")],_);var Xi=Object.defineProperty,Zi=Object.getOwnPropertyDescriptor,E=(e,t,s,a)=>{for(var i=a>1?void 0:a?Zi(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&Xi(t,s,i),i};const mt={sync:"refresh",rescan:"search",health_refresh:"activity",clock_refresh:"clock"};let q=class extends F{constructor(){super(...arguments),this.station=null,this.live=!0,this.view=null,this.phase="idle",this.running=null,this.asking=null,this.results={},this.now=Date.now(),this.syncReq=null,this.checking=!1,this.checkFailed=!1,this.loadedFor="",this.loadedAt=Date.now(),this.seq=0,this.timer=0}mayRead(){return O("access.admin.read")||O("access.stations.manage")}connectedCallback(){super.connectedCallback(),this.timer=window.setInterval(()=>{this.now=Date.now()},1e3)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.timer)}willUpdate(e){e.has("station")&&this.station&&this.station.id!==this.loadedFor&&(this.loadedFor=this.station.id,this.view=null,this.results={},this.asking=null,this.syncReq=null,this.checkFailed=!1,this.mayRead()&&this.load()),this.hidden=!this.shown()}shown(){return!!this.station&&this.mayRead()&&(this.phase==="ready"||this.phase==="error"||this.phase==="loading"&&!!this.view)}async load(){const e=this.station?.id;if(!e)return;const t=++this.seq;this.phase="loading";try{const s=await Va(e);if(t!==this.seq)return;this.view=s,this.loadedAt=Date.now(),this.now=this.loadedAt,this.phase="ready"}catch(s){if(t!==this.seq)return;this.phase=s instanceof U&&(s.status===403||s.status===404)?"hidden":"error"}}async run(e){const t=this.station;if(!t||this.running)return;this.asking=null,this.running=e,this.results={...this.results,[e]:{station_id:t.id,action:e,status:"sending",code:null,retry_after_s:null,data:null}};const s=await Ut(t.id,e);this.station?.id===t.id&&(this.running=null,this.results={...this.results,[e]:s},this.dispatchEvent(new CustomEvent("station-op",{detail:s,bubbles:!0,composed:!0})),await this.load())}async checkSync(){const e=this.station;if(!(!e||this.checking)){this.checking=!0,this.checkFailed=!1;try{const t=await Ya(e.id);if(this.station?.id!==e.id)return;this.syncReq=t}catch{if(this.station?.id!==e.id)return;this.syncReq=null,this.checkFailed=!0}finally{this.station?.id===e.id&&(this.checking=!1)}await this.load()}}renderSyncRequest(e){const t=M(),s=e.sync_mode==="request_id",a=e.sync_gate??null;if(!s&&!a)return l;const i=this.results.sync,n=ai(i,e),r=i?.status==="acknowledged"&&typeof i.data?.request_id=="string",d=this.syncReq?ii(this.syncReq,t):this.checkFailed?w(t.syncRequest.unread,{reason:t.reasons.network}):"",c=this.syncReq?.state==="ready"?this.syncReq.match==="not_observed"||!this.syncReq.observation?"warn":"":d?"warn":"";return o`${n?o`<span class="line" data-wk-maint-request-id=${n}>${t.syncRequest.requestId} <code title=${n}>${si(n)}</code></span>`:l}
      ${r?o`<span class="line" data-wk-maint-accepted>${t.syncRequest.accepted}</span>`:l}
      ${a?o`<span class="line" role="status" data-tone="warn" data-wk-maint-sync-gate=${a}>${ni(a,t)}</span>`:l}
      <wk-action-button tone="quiet" icon="search" data-wk-maint-sync-check ?busy=${this.checking} ?disabled=${this.checking||!this.live} @click=${()=>void this.checkSync()}
        >${t.syncRequest.check}</wk-action-button
      >
      ${d?o`<span class="line" role="status" data-tone=${c} data-wk-maint-sync-answer=${this.syncReq?.match??this.syncReq?.state??"error"}>${d}</span>`:l}`}cooldownLeft(e){const t=this.view?.actions?.[e]?.cooldown_s??0;return Math.max(0,Math.ceil(t-(this.now-this.loadedAt)/1e3))}render(){const e=this.station;if(!e||!this.shown())return l;const t=M();return o`<div class="wrap" data-wk-maint=${e.id} data-wk-maint-state=${this.phase}>
      <div class="head">
        <h5><sw-icon name="wrench" size=${14}></sw-icon>${t.title}</h5>
        <wk-action-button tone="quiet" icon="refresh" data-wk-maint-reload ?busy=${this.phase==="loading"} ?disabled=${this.phase==="loading"} @click=${()=>void this.load()}>${t.refresh}</wk-action-button>
      </div>
      ${this.phase==="error"&&!this.view?o`<div class="note" role="status" data-wk-maint-error>${t.unavailable}</div>`:l}
      ${this.view?this.renderHealth(e):l} ${this.view?this.renderOps(e):l} ${this.renderConfirm(e)}
    </div>`}renderHealth(e){const t=this.view,s=M();if(t.health_hidden)return o`<div class="note" data-wk-maint-hidden>${s.healthHidden}</div>`;const a=e.zone,i=t.technical,n=t.report?.health??null,r=i?.reconciled_at??t.report?.auth?.last_sync_ok_at??null,d=n?.events?.stream??i?.event_status?.stream??null,c=n?.clock??i?.clock??null,u=c?.skew_seconds,p=n?.access?.last_error??i?.last_error??null,f=Za(t),x=ei(t,s),z=t.report?.auth?.retained??0,m=G=>qe(G,this.now,a,C());return o`<dl class="kv" data-wk-maint-health>
      <dt>${s.rows.lastSync}</dt>
      <dd data-wk-maint-last-sync><bdi>${r?m(r):s.never}</bdi></dd>
      ${i?.scanned_at?o`<dt>${s.rows.lastScan}</dt><dd><bdi>${m(i.scanned_at)}</bdi></dd>`:l}
      ${d?o`<dt>${s.rows.stream}</dt><dd data-wk-maint-stream=${d}>${s.stream[d]??s.stream.unknown}</dd>`:l}
      ${c?o`<dt>${s.rows.clock}</dt><dd data-wk-maint-clock>${u==null?s.clockStatus[c.status??""]??s.clockStatus.unavailable:Math.abs(u)<=2?s.clockOk:w(s.clockSkew,{n:Math.round(u)})}${c.checked_at?o` <span class="sub">· <bdi>${m(c.checked_at)}</bdi></span>`:l}</dd>`:l}
      ${n&&(n.consecutive_poll_failures??0)>0?o`<dt>${s.rows.polls}</dt><dd>${n.consecutive_poll_failures}</dd>`:l}
      <dt>${s.rows.lastError}</dt>
      <dd data-wk-maint-last-error>${p?o`${fe(p,s)}${fe(p,s)!==p?o` <code>${p}</code>`:l}`:o`<span class="sub">${s.none}</span>`}</dd>
      <dt>${s.rows.auth}</dt>
      <dd>
        <div class="auth ${f||x.length?"bad":""}" data-wk-maint-auth=${f?f.source:"none"}>
          ${f?o`<span data-wk-maint-auth-line>${f.step?w(s.authLine,{source:s.authSources[f.source]??f.source,step:ti(f.step,s),at:f.at?m(f.at):s.never}):w(s.authObserved,{source:s.authSources[f.source]??f.source,at:f.at?m(f.at):s.never})}</span>${f.status_code!==null&&f.status_code!==void 0?o`<span class="sub">${w(s.authCode,{code:`${f.status_code}${f.sub_status?` / ${f.sub_status}`:""}`})}</span>`:l}`:o`<span class="sub">${s.authNone}</span>`}
          ${x.length?o`<span data-wk-maint-auth-now>${w(s.authNow,{what:x.join(" · ")})}</span>`:l}
          ${z>0?o`<span class="sub" data-wk-maint-auth-count>${w(s.authCount,{n:z})}</span>`:l}
        </div>
      </dd>
    </dl>`}renderOps(e){const t=this.view,s=M(),a=Wt.filter(n=>t.actions?.[n]?.allowed);if(!a.length)return l;const i=t.online??e.online;return o`${i?l:o`<div class="note" data-wk-maint-offline>${s.offlineHint}</div>`}
      <div class="ops" data-wk-maint-ops>
        ${a.map(n=>{const r=t.actions[n].needs_online,d=this.cooldownLeft(n),c=this.running===n,u=n==="sync"&&!!t.sync_gate,p=!this.live||!!this.running||r&&!i||d>0||u,f=this.results[n],x=t.last_runs?.[n]??null,z=f?Re(f.status,f.code,s):d>0?w(s.cooldown,{n:d}):x?w(s.lastRun,{status:Re(x.status,x.code,s),at:qe(x.at,this.now,e.zone,C())}):"",m=f?Ee(f.status):x?Ee(x.status):"busy";return o`<div class="op">
            <wk-action-button icon=${mt[n]} data-wk-maint-op=${n} ?busy=${c} ?disabled=${p} @click=${()=>this.asking=n}>${s.actions[n]}</wk-action-button>
            <span class="line" role="status" data-wk-maint-result=${n} data-status=${f?.status??x?.status??""} data-tone=${f||x?m:""}>${z}</span>
            ${n==="sync"?this.renderSyncRequest(t):l}
          </div>`})}
      </div>`}renderConfirm(e){const t=this.asking;if(!t)return l;const s=M(),a=s.confirm[t];return o`<sw-dialog open heading=${a.title} data-wk-maint-confirm=${t} @close=${i=>i.target===i.currentTarget&&(this.asking=null)}>
      <p class="sentence" data-wk-maint-sentence>${w(a.one,{name:e.name})}</p>
      <div slot="footer">
        <wk-action-button data-wk-maint-cancel @click=${()=>this.asking=null}>${s.confirm.cancel}</wk-action-button>
        <wk-action-button tone="primary" icon=${mt[t]} data-wk-maint-send ?disabled=${!this.live} @click=${()=>void this.run(t)}>${s.confirm.send}</wk-action-button>
      </div>
    </sw-dialog>`}};q.styles=B`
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
  `;E([$({attribute:!1})],q.prototype,"station",2);E([$({type:Boolean})],q.prototype,"live",2);E([h()],q.prototype,"view",2);E([h()],q.prototype,"phase",2);E([h()],q.prototype,"running",2);E([h()],q.prototype,"asking",2);E([h()],q.prototype,"results",2);E([h()],q.prototype,"now",2);E([h()],q.prototype,"syncReq",2);E([h()],q.prototype,"checking",2);E([h()],q.prototype,"checkFailed",2);q=E([N("wk-station-maintenance")],q);var en=Object.defineProperty,tn=Object.getOwnPropertyDescriptor,le=(e,t,s,a)=>{for(var i=a>1?void 0:a?tn(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&en(t,s,i),i};const sn=8,an=3e4,nn=`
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
`;let te;function on(){if(te===void 0)try{te=new CSSStyleSheet,te.replaceSync(nn)}catch{te=null}return te}function rn(e){const t=on(),s=e;if(!(!t||!("adoptedStyleSheets"in s)||s.adoptedStyleSheets.includes(t)))try{s.adoptedStyleSheets=[...s.adoptedStyleSheets,t]}catch{}}let Y=class extends F{constructor(){super(...arguments),this.stationId="",this.zone="",this.rows=null,this.next=null,this.poll=new gs(this)}createRenderRoot(){return this}allowed(){return ae()&&O("access.read")&&(O("access.events.read")||O("access.call"))}connectedCallback(){super.connectedCallback(),rn(this.getRootNode()),this.style.display="contents",this.poll.every("calls",an,()=>this.load(!1))}willUpdate(e){e.has("stationId")&&(this.rows=null,this.next=null,this.load(!1))}async load(e){if(!this.stationId||!this.allowed())return;const t=this.stationId;try{const s=await vs(t,sn,e?this.next:null);if(t!==this.stationId)return;this.rows=e?[...this.rows??[],...s.calls]:s.calls,this.next=s.next}catch{}}when(e){const t=new Date(e),s={day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit",hour12:!1},a=Tt();try{return new Intl.DateTimeFormat(a,this.zone?{...s,timeZone:this.zone}:s).format(t)}catch{return new Intl.DateTimeFormat(a,s).format(t)}}render(){if(!this.allowed()||!this.rows?.length)return l;const e=bs(),t=e.log;return o`<section class="dsec" data-wk-dsec="calls" data-call-log="ready">
      <h4><sw-icon name="history" size=${14}></sw-icon>${t.title}</h4>
      <ul>
        ${this.rows.map(s=>{const a=ks(s,e),i=$s(s);return o`<li data-call-row=${s.id} data-outcome=${s.outcome??s.state} data-tone=${a.tone}>
            <span class="cw" dir="ltr">${this.when(s.rang_at)}</span>
            <span class="cx"><span>${a.text}</span>${s.door_opened_at?o`<small data-call-row-door>${ys(t.door,{name:s.door_opened_by_name||""})}</small>`:l}</span>
            <span class="cd" dir="ltr">${i!==null?xs(i):""}</span>
          </li>`})}
      </ul>
      ${this.next?o`<button class="cm" data-call-log-more @click=${()=>void this.load(!0)}>${t.more}</button>`:l}
    </section>`}};le([$({attribute:"station-id"})],Y.prototype,"stationId",2);le([$()],Y.prototype,"zone",2);le([h()],Y.prototype,"rows",2);le([h()],Y.prototype,"next",2);Y=le([N("wk-call-history")],Y);function ln(e,t){return o`<wk-call-history station-id=${e} zone=${t?.kind==="iana"?t.name:""}></wk-call-history>`}function dn(e){return!ae()||!O("access.stations.manage")?l:o`<dt>${Ge("בדיקת קבלה")}</dt><dd><a href=${Na(e)} data-wk-live-validation=${e}>${Ge("הרצת בדיקת קבלה לעמדה")}</a></dd>`}const je=(e,t)=>t.zone??e.defaultZone,L=e=>e.caps??Ct,Jt=(e,t)=>xe(t).filter(s=>Ce(L(e),t.id,s.physical_index).allowed);function Le(e,t,s){return _s(t)?o`<span class="muted" role="note" data-wk-cap-blocked=${s} data-reason=${t.reason??""}>${Pt(e,t)}</span>`:l}const ze=(e,t)=>Fe(L(e),t.id)?{...e,rights:Mt}:e,We=(e,t)=>Fe(L(e),t.id),W=(e,t)=>qe(t.last_seen,e.now,je(e,t),e.text),ge=e=>t=>{t.stopPropagation(),e()},Q=(e,t)=>e.stillBust?.(t.id)??e.poster;function Be(e,t){return t.camera_entity?Ot(L(e),t.id).allowed?e.media?e.failed[t.id]===Q(e,t)?"failed":"image":"none":"nocap":t.has_camera?"none":"nocam"}const ve=(e,t)=>Pe(t.id,Q(e,t));function Xt(e,t,s){const a=e.text.still;if(s==="nocap"){const n=Ot(L(e),t.id);return o`<div class="none" role="status" data-wk-cap-blocked="snapshot" data-reason=${n.reason??""} title=${Pt("snapshot",n)}><sw-icon name="camera" size=${20}></sw-icon><span>${a.none}</span></div>`}const i=s==="nocam"?a.none:s==="failed"?a.failed:a.offline;return o`<div class="none" role="status"><sw-icon name=${s==="nocam"?"camera":"offline"} size=${20}></sw-icon><span>${t.online||s==="nocam"?i:a.offline}</span></div>`}function cn(e,t){if(!jt(t)&&!(t.online&&t.call_state==="ending"))return l;if(!X(e.policy,e.rights))return l;const s=t.call_state==="ringing";return o`<span class="callbadge ${t.call_state}" data-wk-call-badge=${t.call_state}>${s?o`<sw-icon name="bell" size=${14}></sw-icon>`:o`<span class="ic">${$e("phone",14)}</span>`}${ne(t.call_state,e.text)}</span>`}function hn(e,t){const s=e.text,a=Be(e,t),i=ye(t.id,e.places),n=Ft(t.name),r=Q(e,t),d=t.online?`${s.still.tag} · ${Dt(r)}`:W(e,t),c=a==="image"&&!!e.stillLoading?.(t.id),u=e.picture?.(t)??null,p=!!u&&u.show!=="none",f=!p||u.show==="still"&&!u.mark;return o`<div class="media ${t.online?"":"off"} ${c?"loading":""} ${u?.button?"has-key":""}" data-wk-still=${t.id} data-still-state=${a} data-picture-mode=${u?u.mode:l} data-picture-show=${u?u.show:l}>
    ${a==="image"?o`<img src=${ve(e,t)} alt=${w(s.still.alt,{name:t.name})} decoding="async" @load=${()=>e.stillLoad?.(t.id,r)} @error=${()=>e.stillError(t.id,r)} />${c?o`<span class="loadword" role="status">${s.still.loading}</span>`:f?o`<span class="stamp"><bdi>${d}</bdi></span>`:l}`:Xt(e,t,a)}
    ${p?o`<wk-station-picture .stationId=${t.id} .stationName=${t.name} .poster=${a==="image"?ve(e,t):""} ?on=${u.show==="live"} ?button=${u.button} .mode=${u.mode} .mark=${u.mark}></wk-station-picture>`:l}
    ${cn(e,t)}
    <button type="button" class="open" data-wk-open=${t.id} aria-label=${t.name} title=${t.name} @click=${()=>e.open(t.id)}></button>
    <div class="scrim"><span class="name">${n.own}${n.building?o`<small data-wk-building>${n.building}</small>`:l}</span>${i?o`<span class="place">${i}</span>`:l}</div>
  </div>`}function un(e,t){const s=Be(e,t),a=Q(e,t);return o`<span class="thumb ${t.online?"":"off"}" data-wk-thumb=${t.id}>${s==="image"?o`<img src=${ve(e,t)} alt="" decoding="async" @load=${()=>e.stillLoad?.(t.id,a)} @error=${()=>e.stillError(t.id,a)} />`:o`<sw-icon name="camera" size=${18}></sw-icon>`}</span>`}function ie(e,t,s,a,i,n){const r=e.actions.armed,d=!!r&&r.id===t.id&&r.command===s&&r.callState===t.call_state;return o`<wk-action-button
    tone=${a}
    icon=${i}
    data-wk-call=${s}
    ?armed=${d}
    ?disabled=${!e.live||e.actions.callBusy.has(t.id)}
    label=${d?w(e.text.call.armedAria,{label:n}):n}
    @click=${c=>{c.stopPropagation(),e.call(t,s,c)}}
    >${d?e.text.call.armed:n}</wk-action-button
  >`}function pn(e,t=!1){const s=e.text.talk;return o`<wk-action-button tone="dashed" icon="window" href=${V()} data-wk-talk="classic" label=${s.hint} ?block=${t} size=${t?"lg":"md"} @click=${a=>a.stopPropagation()}
    >${t?s.classic:s.classicShort}</wk-action-button
  >`}function Zt(e,t,s){if(!j(L(e),t.id,"talk").allowed)return l;const a=e.talkControl?.(t,s);return a!==void 0?a:e.rights.talk?pn(e,s):l}function es(e,t,s=!1){const a=e.text,i=t.online?t.call_state:"unavailable";if(i!=="ringing"&&i!=="in_call"&&i!=="ending")return l;if(!X(e.policy,e.rights))return l;const n=e.clock.seconds(t.id,e.now),r=i==="ringing"?o`<sw-icon name="bell" size=${15}></sw-icon>`:$e("phone",15),d=e.rights.call&&i!=="ending";return o`<div class="callrow ${i} ${s?"big":""}" data-wk-call-row=${t.id} data-call=${i} role="group" aria-label=${a.call.group}>
    <span class="cs">${r}<span>${ne(i,a)}</span>${n!==null?o`<span class="dur" data-wk-call-clock>${Ae(n)}</span>`:l}</span>
    ${d?o`<span class="ctl">${i==="ringing"?o`${ie(e,t,"answer","ok","phone",a.call.answer)}${ie(e,t,"reject","danger","close",a.call.reject)}`:o`${s?l:Zt(e,t,!1)}${ie(e,t,"hangUp","danger","hangup",a.call.hangUp)}`}</span>`:l}
  </div>`}function Ue(e,t){if(!e.rights.door)return l;const s=e.text.door;return o`${be(Jt(e,t),a=>a.physical_index,a=>{const i=`${t.id}/${a.physical_index}`,n=e.actions.isHeld(i),r=e.actions.releasing.has(i),d=n?"held":r?"sending":"idle",c=n?s.held:r?s.sending:t.locks.length>1?w(s.openNamed,{name:It(t.locks,a.physical_index,e.text)}):s.open;return o`<wk-action-button
      class="grow"
      icon="unlock"
      data-wk-door=${i}
      title=${c}
      data-state=${d}
      ?busy=${r}
      ?disabled=${!e.opens||!t.online||r||n}
      @click=${ge(()=>e.door(t,a.physical_index))}
      >${c}</wk-action-button
    >`})}`}function wn(e,t){return!e.rights.announce||!t.online?l:o`<wk-action-button icon="volume" icon-only data-wk-announce-at=${t.id} label=${e.text.announce} ?disabled=${!e.live} @click=${ge(()=>e.announce(t.id))}></wk-action-button>`}function ts(e,t,s=!1){const a=e.actions.results[t.id];return a?o`<div class="result ${a.tone} ${s?"sticky":""}" role="status" data-wk-result=${t.id} data-tone=${a.tone}>${a.text}</div>`:l}function fn(e,t,s){t.composedPath().some(i=>i instanceof HTMLElement&&i.matches("button, a, wk-action-button, select, input, textarea, summary"))||e.open(s)}function mn(e,t){const s=t.technical;return s?o`<div class="tech" data-wk-tech-row>
    <sw-badge kind=${Ne(t.sync_state)} label=${_e(t.sync_state,e.text)} data-wk-sync=${t.sync_state}></sw-badge>
    <span class="sp"></span>
    ${s.model?o`<code>${s.model}</code>`:l}
  </div>`:l}function gn(e,t){const s=ze(e,t),a=s.text,i=Nt(t),n=s.rights.door&&Jt(s,t).length>0||s.rights.announce&&t.online;return o`<sw-card flush interactive class="card ${i==="ringing"?"ringing":""}" data-wk-station=${t.id} data-status=${i} @click=${r=>fn(s,r,t.id)}>
    ${hn(s,t)}
    <div class="cb">
      <div class="hd">
        <sw-badge kind=${t.online?"live":"offline"} label=${t.online?a.status.online:a.status.offline}></sw-badge>
        <span>${a.seen.prefix} <b><bdi>${W(s,t)}</bdi></b></span>
      </div>
      ${es(s,t)}
      ${n?o`<div class="acts">${Ue(s,t)}${wn(s,t)}</div>`:l}
      ${ts(s,t)} ${mn(s,t)}
    </div>
  </sw-card>`}function De(e,t,s=!1){const a=t.online?t.call_state:"";if(a!=="ringing"&&a!=="in_call"&&a!=="ending")return l;if(!X(e.policy,e.rights))return l;const i=e.clock.seconds(t.id,e.now),n=`${ne(a,e.text)}${i!==null?` · ${Ae(i)}`:""}`;return s?o`<sw-badge kind=${a==="ringing"?"stale":"recorded"} label=${n} data-wk-call-pill=${a}></sw-badge>`:o`<span class="pillcall ${a}" data-wk-call-pill=${a}>${ne(a,e.text)}${i!==null?o` · <span class="dur">${Ae(i)}</span>`:l}</span>`}function vn(e,t){const s=ze(e,t),a=s.text,i=ye(t.id,s.places),n=Ft(t.name),r=[n.building,i,t.technical?_e(t.sync_state,a):""].filter(Boolean).join(" · "),d=s.rights.call&&t.online&&t.call_state==="ringing"&&X(s.policy,s.rights);return o`<div class="row" data-wk-station=${t.id} data-status=${Nt(t)}>
    <button type="button" class="rowmain" data-wk-open=${t.id} title=${t.name} @click=${()=>s.open(t.id)}>
      ${un(s,t)}
      <span class="rowtext"><span class="t"><span class="sdot ${t.online?"":"off"}" aria-hidden="true"></span><b>${n.own}</b></span>${r?o`<span class="s">${r}</span>`:l}</span>
    </button>
    <div class="rowside">
      ${De(s,t)}
      <span class="seen">${a.seen.prefix} <bdi>${W(s,t)}</bdi></span>
      <div class="rowacts">
        ${d?ie(s,t,"answer","ok","phone",a.call.answer):l}${Ue(s,t)}
      </div>
      <sw-icon name="chevron" size=${16} aria-hidden="true"></sw-icon>
    </div>
  </div>`}function bn(e,t){return o`<sw-card flush class="rows-card"><div class="rows" data-wk-rows>${be(t,s=>s.id,s=>vn(e,s))}</div></sw-card>`}function kn(e,t){return o`<div class="grid" data-wk-grid>${be(t,s=>s.id,s=>gn(e,s))}</div>`}function $n(e,t){const s=e.text,a=c=>c,i=t.some(c=>c.technical),n=o`<span style="color:var(--sw-text-3)">—</span>`,r=e.table==="compact"||e.table==="none",d=[{key:"name",label:s.table.station,render:c=>o`<wk-action-button tone="quiet" data-wk-open=${a(c).id} title=${a(c).name} @click=${()=>e.open(a(c).id)}>${a(c).name}</wk-action-button>`},{key:"status",label:s.table.status,render:c=>{const u=a(c),p=o`<sw-badge kind=${u.online?"live":"offline"} label=${u.online?s.status.online:s.status.offline}></sw-badge>`;if(!r)return p;const f=De(e,u,!0),x=u.online?l:o`<small style="color:var(--sw-text-3);font-size:var(--sw-fs-xs)"><bdi>${W(e,u)}</bdi></small>`;return f===l&&x===l?p:o`<span style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:var(--sw-s-1)">${p}${f}${x}</span>`}}];return r||d.push({key:"call",label:s.table.call,render:c=>De(e,a(c),!0)}),d.push({key:"actions",label:s.table.actions,render:c=>{const u=a(c),p=ze(e,u),f=p.rights.call&&u.online&&u.call_state==="ringing"&&X(p.policy,p.rights);return o`<span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--sw-s-2);max-inline-size:190px">${f?ie(p,u,"answer","ok","phone",s.call.answer):l}${Ue(p,u)}</span>`}}),r||d.push({key:"place",label:s.table.place,render:c=>o`<span style="display:inline-block;white-space:normal;max-inline-size:130px;vertical-align:middle">${ye(a(c).id,e.places)||"—"}</span>`},{key:"seen",label:s.table.seen,render:c=>o`<bdi>${W(e,a(c))}</bdi>`}),e.table==="full"&&d.push({key:"doors",label:s.table.doors,render:c=>o`<span style="display:inline-block;white-space:normal;max-inline-size:120px;vertical-align:middle">${xe(a(c)).map(u=>Lt(u,s)).join(", ")||"—"}</span>`}),i&&(d.push({key:"sync",label:s.table.sync,render:c=>a(c).technical?o`<sw-badge kind=${Ne(a(c).sync_state)} label=${_e(a(c).sync_state,s)}></sw-badge>`:n}),e.table==="full"&&d.push({key:"model",label:s.table.model,ltr:!0,render:c=>{const u=a(c).technical;return u?.model||u?.firmware?o`<span style="display:inline-block;vertical-align:middle">${u.model?o`<span style="display:block">${u.model}</span>`:l}${u.firmware?o`<span style="display:block;color:var(--sw-text-3)">${u.firmware}</span>`:l}</span>`:n}})),d}function yn(e,t){const s=t.technical;if(!s)return l;const a=e.text,i=s.reconciled_at&&/(Z|[+-]\d\d:\d\d)$/.test(s.reconciled_at)?Ht(Date.parse(s.reconciled_at),e.now,je(e,t)??void 0,a):"",n=s.clock?.skew_seconds,r=n==null?"":Math.abs(n)<=2?a.tech.clockOk:w(a.tech.clockDrift,{n:Math.round(n)}),d=s.event_status?.stream,c=d?d==="connected"?a.tech.streamOk:["disconnected","unavailable","stopped","authentication_failed"].includes(d)?a.tech.streamDown:a.tech.streamUnknown:"";return o`<section class="dsec" data-wk-dsec="technical">
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${a.drawer.technical}</h4>
    <dl class="kv">
      <dt>${a.tech.sync}</dt>
      <dd><sw-badge kind=${Ne(t.sync_state)} label=${_e(t.sync_state,a)}></sw-badge>${i?o` · <bdi>${i}</bdi>`:l}</dd>
      ${s.model?o`<dt>${a.tech.model}</dt><dd><code>${s.model}</code></dd>`:l}
      ${s.firmware?o`<dt>${a.tech.firmware}</dt><dd><code>${s.firmware}</code></dd>`:l}
      <dt>${a.tech.relays}</dt>
      <dd>${w(a.tech.relaysValue,{n:t.locks.length,mode:t.lock_enabled?a.tech.relayOn:a.tech.relayOff})}</dd>
      ${dn(t.id)}
      ${r?o`<dt>${a.tech.clock}</dt><dd>${r}</dd>`:l} ${c?o`<dt>${a.tech.stream}</dt><dd>${c}</dd>`:l}
      ${t.errors?o`<dt>${a.tech.lastError}</dt><dd>${t.errors.last_error?o`<code data-wk-last-error>${t.errors.last_error}</code>`:o`<span class="muted">${a.tech.none}</span>`}</dd>`:l}
      ${t.errors?.scan_error?o`<dt>${a.tech.scanError}</dt><dd><code>${t.errors.scan_error}</code></dd>`:l}
    </dl>
    <wk-deep-links place="station"></wk-deep-links>
    ${We(e,t)?l:o`<wk-station-maintenance .station=${t} ?live=${e.live}></wk-station-maintenance>`}
  </section>`}function ss(e,t){const s=e.text.prog;if(t.state==="ready")return l;const a=t.state==="unsupported"?s.unsupported:t.state==="busy"?s.busy:t.state==="error"?s.unavailable:s.loading;return o`<div class="muted" role="status" data-wk-fetch=${t.state}>${a}${t.state==="error"||t.state==="busy"?o` · <wk-action-button tone="quiet" @click=${()=>e.retryDetail()}>${e.text.retry}</wk-action-button>`:l}</div>`}function xn(e,t,s){const a=e.text;if(!s||s.programs.state!=="ready")return s?ss(e,s.programs):o`<div class="muted" role="status" data-wk-fetch="loading">${a.prog.loading}</div>`;const i=ra(s.programs.data,t,a);return i.length?o`${i.map(n=>o`<div class="prog" data-wk-program=${n.door}>
      <div class="ph">
        <span>${n.name}</span>
        ${n.none?o`<sw-badge kind="neutral" label=${a.prog.none}></sw-badge>`:o`<sw-badge kind=${n.removing?"stale":n.enabled?"live":"offline"} label=${n.removing?a.prog.removing:n.enabled?a.prog.on:a.prog.off}></sw-badge>${n.status&&n.enabled&&!n.removing?o`<sw-badge kind="recorded" label=${n.status}></sw-badge>`:l}`}
      </div>
      ${n.hours.map(r=>o`<div class="line">${a.prog.hours}: <bdi>${r}</bdi></div>`)}
      ${n.holidays?o`<div class="line muted">${w(a.prog.holidays,{n:n.holidays})}</div>`:l}
      ${n.error?o`<div class="line"><sw-badge kind="error" label=${a.prog.error}></sw-badge></div>`:l}
      ${!n.none&&n.unreadable?o`<div class="line muted">${a.prog.unknownShape}</div>`:l}
    </div>`)}`:l}function _n(e,t){const s=e.text;if(!t)return l;if(t.codes.state!=="ready")return o`<div class="prog">${ss(e,t.codes)}</div>`;const a=la(t.codes.data,s);return o`<div class="prog" data-wk-codes=${a.state}>
    <div class="ph"><span>${s.prog.codes}</span><sw-badge kind=${a.state==="set"?"live":a.state==="unset"?"offline":"unknown"} label=${a.label}></sw-badge></div>
    ${a.slots.length>1?a.slots.map(i=>o`<div class="line">${i.label}: ${i.state==="set"?s.prog.codeConfigured:i.state==="unset"?s.prog.codeNotConfigured:s.prog.codeUnknown}</div>`):l}
  </div>`}function zn(e,t){if(!t.technical||We(e,t))return l;const s=e.features.door_programs!==!1,a=e.features.public_codes!==!1;if(!s&&!a)return l;const i=e.text,n=e.detail[t.id];return o`<section class="dsec" data-wk-dsec="settings">
    <button type="button" class="toggle" aria-expanded=${String(e.detailOpen)} data-wk-settings-toggle @click=${()=>e.toggleDetail()}>
      <sw-icon name="chevronDown" size=${14}></sw-icon><span>${i.drawer.doorSettings}</span>
    </button>
    ${e.detailOpen?o`${s&&xe(t).length?xn(e,t,n):l}${a?_n(e,n):l}`:l}
    ${e.detailOpen?Sn(e,t):l}
  </section>`}function Sn(e,t){const s=j(L(e),t.id,"writes_schedules");return s.allowed?o`<wk-door-tech .station=${t} ?live=${e.live} @door-tech-changed=${()=>e.retryDetail()}></wk-door-tech>`:o`<div class="prog">${Le("schedules",s,"schedules")}</div>`}function Tn(e,t){const s=zs().row,a=Ss(L(e),t.id);if(a.status==="not_reported")return l;const i=a.checkedAt&&/Z$/.test(a.checkedAt)?Ht(Date.parse(a.checkedAt),e.now,je(e,t)??void 0,e.text):"",n=a.healthSource?w(s.healthFrom,{state:t.online?e.text.status.online:e.text.status.offline,source:a.healthSource}):"";return o`<section class="dsec" data-wk-dsec="caps" data-caps-status=${a.status} data-caps-read-only=${a.readOnly?"true":"false"}>
    <h4><sw-icon name="cpu" size=${14}></sw-icon>${s.title}</h4>
    ${a.status!=="chips"?o`<span class="muted" data-wk-caps-note>${a.note}</span>`:o`<dl class="kv">
            <dt>${s.provider}</dt><dd data-wk-caps-provider><bdi>${a.provider}</bdi></dd>
            <dt>${s.model}</dt><dd data-wk-caps-model><bdi>${a.model}</bdi></dd>
            <dt>${s.firmware}</dt><dd data-wk-caps-firmware><bdi>${a.firmware}</bdi></dd>
            <dt>${s.checked}</dt><dd data-wk-caps-checked><bdi>${i||s.unknown}</bdi></dd>
            ${n?o`<dt>${s.health}</dt><dd data-wk-caps-health=${t.online?"online":"offline"}>${n}</dd>`:l}
            ${a.relays!==null?o`<dt>${s.relays}</dt><dd data-wk-caps-relays>${a.relays}</dd>`:l}
          </dl>
          ${a.readOnly?o`<span class="muted" role="note" data-wk-caps-read-only>${s.readOnly}</span>`:l}
          <div class="capchips" data-wk-caps-chips>${a.chips.map(r=>o`<sw-badge kind=${r.kind==="supported"?"live":r.kind==="unsupported"?"offline":"unknown"} label=${`${r.label} · ${r.state}`} data-wk-cap=${r.cap} data-cap-state=${r.kind}></sw-badge>`)}</div>
          ${a.note?o`<span class="muted" data-wk-caps-stale>${a.note}</span>`:l}`}
  </section>`}function On(e,t){const s=ia(t.id,Ve.events==="smplwise",O("access.events.read")),a=na(t,Ve.schedules==="smplwise",O("access.stations.read"));return!s&&!a?l:o`<div class="evlink">
    ${s?o`<wk-action-button tone="quiet" icon="history" href=${s} data-wk-station-events=${t.id}>${oa("stationEvents")}</wk-action-button>`:l}
    ${a?o`<wk-action-button tone="quiet" icon="calendar" href=${a} data-wk-station-schedules=${t.id}>${e.text.drawer.schedules}</wk-action-button>`:l}
  </div>`}function Cn(e,t){const s=ze(e,t),a=s.text,i=Be(s,t),n=ye(t.id,s.places),r=We(s,t)?[]:xe(t),d=s.rights.call||X(s.policy,s.rights)&&(t.online?["ringing","in_call","ending"].includes(t.call_state):!1),c=t.online&&["ringing","in_call","ending"].includes(t.call_state),u=s.actions.tts[t.id],p=u?Et(u,a):"",f=s.liveArea?.(t)??null,x=j(L(s),t.id,"talk"),z=s.rights.call&&t.online&&x.allowed?s.dialControl?.(t,c):void 0;return o`
    ${f??o`<div class="live ${t.online?"":"off"}" data-wk-live data-still-state=${i}>
      ${i==="image"?o`<img src=${ve(s,t)} alt=${w(a.still.alt,{name:t.name})} decoding="async" @load=${()=>s.stillLoad?.(t.id,Q(s,t))} @error=${()=>s.stillError(t.id,Q(s,t))} />`:Xt(s,t,i)}
      ${i==="image"?o`<span class="stamp"><bdi>${a.drawer.lastStill} · ${t.online?Dt(s.poster):W(s,t)}</bdi></span>`:l}
      <div class="ov"><span class="t"><sw-icon name="play" size=${16}></sw-icon>${a.drawer.liveClassic}</span><wk-action-button icon="window" href=${V()} data-wk-classic-link>${a.drawer.openClassic}</wk-action-button></div>
    </div>`}
    <div class="meta">${n?o`<span>${n}</span>`:l}<span>${a.seen.prefix} <bdi>${W(s,t)}</bdi></span></div>
    ${On(s,t)}
    ${ts(s,t,!0)}
    ${d?o`<section class="dsec" data-wk-dsec="call">
          <h4>${$e("phone",14)}${a.drawer.call}</h4>
          ${c?o`${es(s,t,!0)}${t.call_state==="in_call"?Zt(s,t,!0):l}`:o`<div class="callrow"><span class="cs muted">${a.call.none}</span>${s.rights.call&&t.online&&z===void 0&&x.allowed?o`<wk-action-button tone="dashed" icon="phone" href=${V()} data-wk-dial>${a.call.dial}</wk-action-button>`:l}</div>`}
          ${s.rights.call&&t.online&&!x.allowed?Le("talk",x,"talk"):l}
          ${z??l}
        </section>`:l}
    ${r.length||s.rights.door?o`<section class="dsec" data-wk-dsec="doors">
          <h4><sw-icon name="door" size=${14}></sw-icon>${a.drawer.doors}</h4>
          ${r.length?r.map(m=>{const Se=s.detail[t.id]?.programs.data?.programs.find(k=>k.door===m.physical_index)?.execution?.status==="held_acknowledged";return o`<div class="doorrow" data-wk-doorrow=${m.physical_index}>
                  <span class="dn">${Lt(m,a)}</span>
                  <span class="ds">${Se?o`<sw-icon name="clock" size=${12}></sw-icon>${a.prog.state.held_acknowledged}`:l}</span>
                  ${s.rights.door&&!Ce(L(s),t.id,m.physical_index).allowed?Le(m.physical_index===2?"relay2":"door",Ce(L(s),t.id,m.physical_index),`door-${m.physical_index}`):s.rights.door?o`<wk-action-button
                        icon="unlock"
                        data-wk-door=${`${t.id}/${m.physical_index}`}
                        data-state=${s.actions.isHeld(`${t.id}/${m.physical_index}`)?"held":s.actions.releasing.has(`${t.id}/${m.physical_index}`)?"sending":"idle"}
                        ?busy=${s.actions.releasing.has(`${t.id}/${m.physical_index}`)}
                        ?disabled=${!s.opens||!t.online||s.actions.releasing.has(`${t.id}/${m.physical_index}`)||s.actions.isHeld(`${t.id}/${m.physical_index}`)}
                        @click=${ge(()=>s.door(t,m.physical_index))}
                        >${s.actions.isHeld(`${t.id}/${m.physical_index}`)?a.door.held:s.actions.releasing.has(`${t.id}/${m.physical_index}`)?a.door.sending:a.door.open}</wk-action-button
                      >`:l}
                </div>`}):o`<span class="muted">${a.door.none}</span>`}
        </section>`:l}
    ${Tn(s,t)}
    ${s.rights.announce?o`<section class="dsec" data-wk-dsec="announce">
          <h4><sw-icon name="volume" size=${14}></sw-icon>${a.drawer.announce}</h4>
          <div class="callrow"><span class="cs muted" data-wk-announce-state>${p||a.drawer.announceHint}</span><wk-action-button icon="volume" data-wk-announce-at=${t.id} ?disabled=${!s.live||!t.online} @click=${ge(()=>s.announce(t.id))}>${a.announce}</wk-action-button></div>
        </section>`:l}
    ${ln(t.id,t.zone)}
    ${yn(s,t)} ${zn(s,t)}
  `}var Pn=Object.defineProperty,qn=Object.getOwnPropertyDescriptor,b=(e,t,s,a)=>{for(var i=a>1?void 0:a?qn(t,s):t,n=e.length-1,r;n>=0;n--)(r=e[n])&&(i=(a?r(t,s,i):r(i))||i);return a&&i&&Pn(t,s,i),i};const as="sw.wiskey.stations.view",is="sw.wiskey.stations.treeCollapsed",gt=3e4;function ns(e){try{return localStorage.getItem(e)}catch{return null}}function vt(e,t){try{localStorage.setItem(e,t)}catch{}}const An=()=>{const e=ns(as);return e==="list"||e==="table"?e:"cards"},Rn=()=>{try{const e=JSON.parse(ns(is)??"[]");return new Set(Array.isArray(e)?e.filter(t=>typeof t=="string"):[])}catch{return new Set}},we={kind:"iana",name:"Asia/Jerusalem"},bt=[{id:"d1",name:"שער ראשי",online:!0,call_state:"ringing",sync_state:"synced",lock_enabled:!0,locks:[{physical_index:1,name:null}],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d2",name:"לובי",online:!0,call_state:"idle",sync_state:"synced",lock_enabled:!0,locks:[{physical_index:1,name:"כניסה"},{physical_index:2,name:"מחסום"}],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d3",name:"חניון",online:!0,call_state:"idle",sync_state:"pending",lock_enabled:!1,locks:[],has_camera:!0,camera_entity:null,last_seen:"2026-09-27T08:00:00+03:00",zone:we,technical:null,errors:null},{id:"d4",name:"מחסן",online:!1,call_state:"unavailable",sync_state:"offline",lock_enabled:!0,locks:[{physical_index:1,name:null}],has_camera:!1,camera_entity:null,last_seen:"2026-09-26T19:02:00+03:00",zone:we,technical:null,errors:null}];let g=class extends F{constructor(){super(...arguments),this.feed=null,this.error="",this.forbidden=!1,this.filter="all",this.query="",this.view=An(),this.place="all",this.places=null,this.collapsed=Rn(),this.selected=null,this.sheet=!1,this.announceOpen=!1,this.announceFor="",this.policy=da,this.features={},this.caps=Ct,this.capsKey="",this.detail={},this.detailOpen=!1,this.now=Date.now(),this.poster=Date.now(),this.failed={},this.picture=Te(de.me?.user?.id),this.liveFailed={},this.liveTimer=0,this.settings=null,this.stills=new qa(()=>{this.failed=Object.fromEntries(Object.entries(this.stills.recs).filter(([,e])=>e.bad).map(([e,t])=>[e,t.bad])),this.requestUpdate()},(e,t)=>Pe(e,t)),this.table=st(typeof window>"u"?1440:window.innerWidth),this.mediaMode="off",this.media={},this.mediaAt={},this.cardPage=1,this.perPage=0,this.fitObserver=null,this.fitGrid=null,this.cardHeights=new Map,this.cardsWidth=0,this.cardsDrawn="",this.shownIds=[],this.mqd=typeof matchMedia=="function"?matchMedia("(min-width: 1101px)"):null,this.lists=new Ha(this,()=>{this.cardPage=1}),this.clock=new ca,this.actions=new me({release:(e,t)=>Cs(e,t),signal:(e,t)=>Os(e,t),station:e=>this.list().find(t=>t.id===e),live:()=>this.isLive(),opens:()=>this.opens(),now:()=>Date.now(),tick:()=>performance.now(),after:(e,t)=>window.setTimeout(e,t),cancel:e=>window.clearTimeout(e),changed:()=>this.requestUpdate(),refetch:()=>void this.load(),stamp:()=>Ts(new Date)}),this.stop=null,this.stopRoute=null,this.poll=0,this.tickTimer=0,this.posterTimer=0,this.loading=!1,this.loadAgain=!1,this.placesKey="",this.detailAt={},this.mqc=typeof matchMedia=="function"?matchMedia(`(max-width: ${ha}px)`):null,this.mqm=typeof matchMedia=="function"?matchMedia(`(max-width: ${ua}px)`):null,this.mqn=typeof matchMedia=="function"?matchMedia(`(max-width: ${pa-1}px)`):null,this.onMedia=()=>{this.table=st(window.innerWidth)},this.onFitMedia=()=>{this.perPage=0,this.watchFit()},this.onPicture=()=>{this.picture=Te(de.me?.user?.id),this.requestUpdate()},this.onPictureToggle=e=>{const t=e.detail;t?.stationId&&this.setPicture(Aa(this.picture,t.stationId,t.mode))},this.onPictureFailed=e=>{const t=e.detail?.stationId;!t||this.liveFailed[t]||(this.liveFailed={...this.liveFailed,[t]:Date.now()},this.armLiveRetry())}}connectedCallback(){if(super.connectedCallback(),this.mqc?.addEventListener("change",this.onMedia),this.mqm?.addEventListener("change",this.onMedia),this.mqn?.addEventListener("change",this.onMedia),this.mqd?.addEventListener("change",this.onFitMedia),this.stopRoute=Ps(e=>this.onRoute(e)),window.addEventListener(at,this.onPicture),this.picture=Te(de.me?.user?.id),!!ae()){if(!O("access.read")){this.forbidden=!0;return}this.load(),this.readFeatures(),this.posterTimer=window.setInterval(()=>{document.hidden||(this.poster=Date.now())},wa),this.stop=qs(e=>{e.type==="intercom_tts"?this.actions.noteTts(e.status):e.type!=="heartbeat"&&this.load()},e=>{this.setPolling(!e),e&&this.load()}),this.schedule()}}disconnectedCallback(){super.disconnectedCallback(),this.mqc?.removeEventListener("change",this.onMedia),this.mqm?.removeEventListener("change",this.onMedia),this.mqn?.removeEventListener("change",this.onMedia),this.mqd?.removeEventListener("change",this.onFitMedia),window.removeEventListener(at,this.onPicture),window.clearTimeout(this.liveTimer),this.stills.dispose(),this.fitObserver?.disconnect(),this.fitObserver=null,this.fitGrid=null,this.stop?.(),this.stop=null,this.stopRoute?.(),this.stopRoute=null,this.setPolling(!1),window.clearInterval(this.posterTimer),window.clearTimeout(this.tickTimer),this.actions.dispose()}willUpdate(e){(e.has("filter")||e.has("query")||e.has("place"))&&(this.cardPage=1)}updated(e){(e.has("selected")||e.has("detailOpen"))&&this.maybeLoadDetail(),(e.has("selected")||e.has("mediaMode"))&&this.maybeLoadMedia(),this.watchFit();const t=[...this.fitGrid?.children??[]].map(s=>s.dataset.wkStation).join();t&&t!==this.cardsDrawn&&requestAnimationFrame(()=>this.measureFit()),this.cardsDrawn=t}watchFit(){const e=this.mqd?.matches&&this.effectiveView()==="cards"?this.renderRoot.querySelector(".main > .grid"):null;if(e!==this.fitGrid){if(this.fitObserver?.disconnect(),this.fitGrid=e,!e){this.perPage&&(this.perPage=0);return}typeof ResizeObserver>"u"||(this.fitObserver=new ResizeObserver(()=>requestAnimationFrame(()=>this.measureFit())),this.fitObserver.observe(e))}}measureFit(){const e=this.fitGrid;if(!e||!e.isConnected)return;const t=getComputedStyle(e),s=parseFloat(t.rowGap)||0,a=(parseFloat(t.paddingBlockStart)||0)+(parseFloat(t.paddingBlockEnd)||0),i=Math.max(1,t.gridTemplateColumns.split(" ").filter(Boolean).length),n=[...e.querySelectorAll(":scope > .card")];if(!n.length)return;e.offsetWidth!==this.cardsWidth&&this.cardHeights.clear(),this.cardsWidth=e.offsetWidth;for(const d of n)this.cardHeights.set(d.dataset.wkStation??"",d.offsetHeight);const r=ja({height:e.clientHeight-a,gap:s,cols:i},this.shownIds.map(d=>this.cardHeights.get(d)??0));!r||r===this.perPage||(this.perPage&&(this.cardPage=Wa(this.cardPage-1,this.perPage,r)+1),this.perPage=r)}setPolling(e){window.clearInterval(this.poll),this.poll=e?window.setInterval(()=>void this.load(),fa):0}schedule(){window.clearTimeout(this.tickTimer),this.tickTimer=window.setTimeout(()=>{this.now=Date.now(),this.clock.observe(this.list(),this.now),this.actions.prune(),this.schedule()},this.clock.active?1e3:2e4)}onRoute(e){if(e.mode!=="wiskey")return;const t=e.params.get("station");t&&t!==this.selected?(this.selected=t,this.detailOpen=!1):!t&&this.selected&&(this.selected=null,this.detailOpen=!1)}demo(){return!ae()}list(){return this.demo()?bt:this.feed?.stations??[]}isLive(){return!this.demo()&&this.feed?.state==="ready"&&this.feed.fresh!==!1}opens(){return!this.demo()&&this.feed?.state==="ready"&&!!this.feed.stations}rights(){return this.demo()?Mt:ma(Ye,this.policy,O)}async load(){if(this.loading){this.loadAgain=!0;return}this.loading=!0;try{do{this.loadAgain=!1;try{const e=await js();this.feed=e,this.error="",this.forbidden=!1,this.afterLoad(e)}catch(e){e instanceof U&&e.status===403?this.forbidden=!0:this.error=Me(e)}}while(this.loadAgain)}finally{this.loading=!1}}afterLoad(e){this.now=Date.now(),this.clock.observe(e.stations??[],this.now),this.actions.dropStaleArm(),this.readPolicy(),this.readCaps(e.stations??[]),this.ensurePlaces(e.stations??[]),this.maybeLoadMedia(),this.schedule()}async readPolicy(){try{const e=await Ie();this.settings=e,this.policy=ga(e),this.mediaMode=As(e)}catch{}}async readFeatures(){try{const e=await Ws();this.features=Object.fromEntries(Object.entries(e.features??{}).map(([t,s])=>[t,s.available]))}catch{}}async readCaps(e){const t=e.map(a=>`${a.id}:${a.technical?.model??""}:${a.technical?.firmware??""}`).sort().join("|"),s=this.capsKey!==""&&t!==this.capsKey;this.capsKey=t,this.caps=Rs(await Es(s))}async ensurePlaces(e){const t=e.filter(a=>a.camera_entity),s=t.map(a=>`${a.id}:${a.camera_entity}`).sort().join("|");if(s!==this.placesKey){if(this.placesKey=s,!t.length||!O("devices.read")){this.places=null;return}try{const[a,i]=await Promise.all([Ls(),Ds(t.map(n=>n.camera_entity))]);if(s!==this.placesKey)return;this.places=va(e,a,i.entities)}catch{this.places=null}}}maybeLoadDetail(){const e=this.selected;if(!e||!this.detailOpen||this.demo()||!this.list().find(a=>a.id===e)?.technical)return;const s=this.detailAt[e]??0;this.detail[e]&&Date.now()-s<gt||this.loadDetail(e)}async loadDetail(e){this.detailAt={...this.detailAt,[e]:Date.now()};const t={state:"loading",data:null};this.detail={...this.detail,[e]:{programs:t,codes:t}};const s=i=>this.detail={...this.detail,[e]:{...this.detail[e],...i}},a=(i,n)=>i.state==="ready"&&n?{state:"ready",data:n}:i.state==="unsupported"?{state:"unsupported",data:null}:i.last_error==="busy"||i.last_error==="rate_limited"||i.last_error==="timeout"?{state:"busy",data:null}:{state:"error",data:null};if(this.features.door_programs!==!1)try{const i=await qt(e);s({programs:a(i,i.programs)})}catch{s({programs:{state:"error",data:null}})}else s({programs:{state:"unsupported",data:null}});if(this.features.public_codes!==!1)try{const i=await At(e);s({codes:a(i,i.codes)})}catch{s({codes:{state:"error",data:null}})}else s({codes:{state:"unsupported",data:null}})}maybeLoadMedia(){const e=this.selected;!e||this.mediaMode==="off"||this.demo()||this.media[e]!==void 0&&Date.now()-(this.mediaAt[e]??0)<gt||(this.mediaAt={...this.mediaAt,[e]:Date.now()},Ms(e).then(t=>this.media={...this.media,[e]:t}).catch(()=>this.media={...this.media,[e]:null}))}posterOf(e){const t=this.stills.bust(e.id,this.poster);return!e.camera_entity||this.demo()||!ce("go2rtc")||this.failed[e.id]===t?"":Pe(e.id,t)}liveArea(e,t){if(this.mediaMode==="off")return null;const s=this.media[e.id];if(!s||s.state!=="ready")return null;const a=!!s.video?.allowed&&Object.keys(s.video.paths).length>0&&j(this.caps,e.id,"video").allowed,i=!!s.talk?.available&&j(this.caps,e.id,"talk").allowed;if(!a&&!i)return null;const n=!t.rights.call,r=n&&t.rights.talk&&!i&&j(this.caps,e.id,"talk").allowed;return o`<wk-station-live
      data-wk-live-native
      .stationId=${e.id}
      .stationName=${e.name}
      .media=${{...s,video:a?s.video:null,talk:i?s.talk:s.talk?{...s.talk,available:!1}:s.talk}}
      .poster=${this.posterOf(e)}
      .live=${t.live&&e.online}
      .talkHere=${n}
      .classicHref=${r?V():""}
      .classicLabel=${t.text.talk.classic}
    ></wk-station-live>`}dialControl(e,t,s){const a=Qe(this.mediaMode,this.media[e.id]);if(a.kind==="legacy")return;const i=se().dial;return a.kind==="native"?o`<div class="dialnative">
        <wk-talk-button
          dial
          data-wk-dial="native"
          .stationId=${e.id}
          .stationName=${e.name}
          .talk=${this.media[e.id]?.talk??null}
          .live=${s.live&&e.online}
          .idleLabel=${t?i.talk:i.dial}
        ></wk-talk-button>
        <wk-action-button tone="quiet" icon="window" href=${V()} data-wk-dial-classic="secondary">${i.classic}</wk-action-button>
      </div>`:o`<div class="callrow" data-wk-dial="reason" data-reason=${a.reason}>
      <span class="cs muted dialwhy" data-wk-dial-reason role="status">${i.reasons[a.reason]}</span>
      <wk-action-button tone="dashed" icon="window" href=${V()} data-wk-dial-classic>${i.classic}</wk-action-button>
    </div>`}talkControl(e,t,s){if(this.mediaMode==="video_talk")return t?Qe(this.mediaMode,this.media[e.id]).kind!=="legacy"&&s.rights.call?l:this.liveArea(e,s)?l:void 0:!O("access.call")||!e.online?void 0:o`<wk-action-button icon="mic" data-wk-talk="drawer" label=${se().talk.openDrawer} @click=${a=>{a.stopPropagation(),this.open(e.id)}}>${se().talk.openDrawer}</wk-action-button>`}setPicture(e){this.picture=e,this.liveFailed={},Ra(de.me?.user?.id,e)}cardPicture(e){if(!e.camera_entity||this.demo())return null;const t=Ea(this.picture,e.id),s=this.mediaMode==="off"||t!=="live"?void 0:La(e.id);return{...Da(t,{mediaMode:this.mediaMode,canLive:O("video.live")&&ce("go2rtc"),hasCamera:!0,online:e.online,capsVideo:j(this.caps,e.id,"video").allowed,video:s===void 0?void 0:Ma(s,Is(this.settings),Oe(this.settings)),drawer:this.selected===e.id&&this.mediaMode!=="off",failedAt:this.liveFailed[e.id]??0,now:Date.now()}),mode:t}}armLiveRetry(){window.clearTimeout(this.liveTimer);const e=Object.values(this.liveFailed);e.length&&(this.liveTimer=window.setTimeout(()=>{const t=Date.now();this.liveFailed=Object.fromEntries(Object.entries(this.liveFailed).filter(([,s])=>t-s<it)),this.armLiveRetry()},Math.max(0,Math.min(...e)+it-Date.now())+50))}renderPictureChoice(e){const t=Ia({mediaMode:this.mediaMode,canLive:!this.demo()&&O("video.live")&&ce("go2rtc"),cameras:e.filter(i=>i.camera_entity).length});if(t.kind==="hidden")return l;const s=se().picture,a=t.kind==="off";return o`<span class="picture" data-wk-picture-choice=${a?"off":"on"}>
      <sw-segmented
        data-wk-picture-all
        label=${s.group}
        ?disabled=${a}
        value=${a?"still":this.picture.all}
        .options=${[{value:"still",label:s.still,icon:o`<sw-icon name="image" size=${15}></sw-icon>`,attrs:{"data-picture":"still"},...a?{title:s.offHint}:{}},{value:"live",label:s.live,icon:o`<sw-icon name="live" size=${15}></sw-icon>`,attrs:{"data-picture":"live"},...a?{title:s.offHint}:{}}]}
        @change=${i=>this.setPicture(Fa(this.picture,i.detail.value))}
      ></sw-segmented>
      ${a?o`<span class="why" data-wk-picture-off title=${s.offHint}>${s.off}</span>`:l}
    </span>`}open(e){this.selected!==e&&(this.selected=e,this.detailOpen=!1,this.syncRoute(e))}closeDrawer(){this.selected=null,this.detailOpen=!1,this.syncRoute(null)}syncRoute(e){const t=Fs();if(t.mode!=="wiskey")return;const s=new URLSearchParams(t.params);e?s.set("station",e):s.delete("station"),Ns(t.path,s)}setView(e){this.view=e,vt(as,e)}toggleFloor(e){const t=new Set(this.collapsed);t.has(e)?t.delete(e):t.add(e),this.collapsed=t,vt(is,JSON.stringify([...t]))}pickPlace(e){this.place=e,this.sheet=!1}ctx(){const e=this.features,t={text:C(),now:this.now,defaultZone:this.feed?.default_zone??null,live:this.isLive(),opens:this.opens(),rights:this.rights(),policy:this.policy,places:this.places,actions:this.actions,clock:this.clock,table:this.table,media:this.demo()?!1:ce("go2rtc"),poster:this.poster,failed:this.failed,selected:this.selected,detail:this.detail,detailOpen:this.detailOpen,features:e,caps:this.caps,open:s=>this.open(s),door:(s,a)=>void this.actions.askRelease(s.id,a),call:(s,a,i)=>this.actions.tapCall(s.id,a,i.detail),announce:s=>{this.announceFor=s,this.announceOpen=!0},stillError:(s,a)=>this.stills.failed(s,a),stillBust:s=>this.stills.bust(s,this.poster),stillLoading:s=>this.stills.phase(s,this.poster)==="loading",stillLoad:(s,a)=>this.stills.loaded(s,a),picture:s=>this.cardPicture(s),toggleDetail:()=>this.detailOpen=!this.detailOpen,retryDetail:()=>{this.selected&&this.loadDetail(this.selected)}};return this.mediaMode!=="off"&&(t.liveArea=s=>this.liveArea(s,t),t.talkControl=(s,a)=>this.talkControl(s,a,t),t.dialControl=(s,a)=>this.dialControl(s,a,t)),t}render(){const e=C();if(this.forbidden&&ae())return o`<sw-page heading=${e.title}><div data-wk-stations data-wk-state="forbidden"><sw-state-panel state="forbidden" heading=${e.states.forbidden} data-wk-panel="forbidden"></sw-state-panel></div></sw-page>`;if(!this.demo()&&!this.feed)return o`<sw-page heading=${e.title}><div data-wk-stations data-wk-state=${this.error?"error":"loading"}>${this.error?o`<sw-state-panel state="error" heading=${e.states.error} hint=${this.error} actionLabel=${e.retry} data-wk-panel="error" @action=${()=>void this.load()}></sw-state-panel>`:o`<sw-state-panel state="loading" heading=${e.states.loading} data-wk-panel="loading"></sw-state-panel>`}</div></sw-page>`;const t=this.demo()?bt:this.feed.stations;if(t===null){const s=this.feed.state==="ready"?"error":this.feed.state,a=ba(s,e);return o`<sw-page heading=${e.title}>
        ${this.renderFeedBadge()}
        <div data-wk-stations data-wk-state=${`feed:${this.feed.state}`}>
          <sw-state-panel icon="door" state=${a.panel} heading=${a.heading} actionLabel=${a.settings&&Ye("system.configure")?e.states.toSettings:""} data-wk-panel=${`feed:${this.feed.state}`} @action=${()=>window.location.hash="#/system/diagnostics?tab=access-control"}></sw-state-panel>
        </div>
      </sw-page>`}return this.renderReady(t)}renderFeedBadge(){const e=C();if(this.demo())return o`<sw-badge slot="actions" kind="neutral" label=${e.demo} data-wk-feed="demo"></sw-badge>`;const t=this.feed;if(!t)return l;const s=t.state==="ready"&&t.fresh!==!1,a=s?"live":t.state==="connecting"?"unknown":t.state==="forbidden"?"forbidden":t.state==="error"?"error":t.stations?"stale":"offline",i=s?e.feed.live:t.state==="connecting"?e.feed.connecting:t.stations&&t.fetched_at?w(e.feed.stale,{ago:ka(t.fetched_at,this.now,e)||"…"}):e.feed.off;return o`<sw-badge slot="actions" kind=${a} label=${i} data-wk-feed=${s?"live":t.state}></sw-badge>`}effectiveView(){return this.table==="none"&&this.view==="table"?"list":this.view}renderReady(e){const t=C(),s=this.ctx(),a=$a(e,this.places,this.collapsed,t),i=a.length>0,n=i&&a.some(k=>k.id===this.place)?this.place:"all",r=ya(e,this.filter,this.query,n,this.places),d=xa(e),c=this.effectiveView();this.shownIds=r.map(k=>k.id);const u=e.filter(jt).length,p=e.some(k=>k.online),f=e.length?"ready":"empty",x=a.find(k=>k.id===n)?.name??t.places.all,z=c==="cards"&&this.perPage>0&&this.lists.paged?this.perPage:0,m=z?Math.max(1,Math.ceil(r.length/z)):1,G=Math.min(Math.max(1,this.cardPage),m),Se=z?r.slice((G-1)*z,G*z):r;return o`<sw-page wide heading=${t.title} subheading=${_a(d,t)}>
      ${this.renderFeedBadge()}<wk-deep-links slot="actions" place="stations" mode="menu"></wk-deep-links>
      <div data-wk-stations data-wk-state=${f} data-view=${c} data-live=${String(s.live)} @picture-toggle=${this.onPictureToggle} @picture-failed=${this.onPictureFailed}>
        ${e.length?o`<div class="toolbar">
              <label class="search"><sw-icon name="search" size=${16}></sw-icon><input type="search" data-wk-search aria-label=${t.searchLabel} placeholder=${t.searchLabel} .value=${this.query} @input=${k=>this.query=k.target.value} /></label>
              ${s.rights.announce&&p?o`<wk-action-button icon="volume" data-wk-announce ?disabled=${!s.live} label=${t.announce} @click=${()=>s.announce("")}><span class="lbl">${t.announce}</span></wk-action-button>`:l}
              <wk-stations-maintenance .stations=${e} ?live=${s.live}></wk-stations-maintenance>
              ${c==="cards"?this.renderPictureChoice(e):l}
              <sw-view-switch data-wk-views label=${t.views.label} .value=${c} .options=${[{id:"cards",label:t.views.cards,icon:"grid"},{id:"list",label:t.views.list,icon:"list"},...this.table==="none"?[]:[{id:"table",label:t.views.table,icon:"table"}]]} @change=${k=>this.setView(k.detail)}></sw-view-switch>
            </div>`:l}
        <div class="layout ${i?"":"no-tree"}">
          ${i?o`<aside class="treecol"><sw-card flush><sw-place-tree data-wk-tree .rows=${a} .selected=${n} heading=${t.places.title} foldLabel=${t.places.fold} unfoldLabel=${t.places.unfold} @place-select=${k=>this.pickPlace(k.detail)} @place-toggle=${k=>this.toggleFloor(k.detail)}></sw-place-tree></sw-card></aside>`:l}
          <section class="main">
            ${e.length?o`<div class="chips" role="group" aria-label=${t.filters.label}>
                  ${i?o`<button type="button" class="chip places" data-wk-places-chip @click=${()=>this.sheet=!0}><sw-icon name="pin" size=${14}></sw-icon>${t.places.chip}: ${x}<sw-icon name="chevronDown" size=${12}></sw-icon></button>`:l}
                  ${za.map(k=>o`<button type="button" class="chip" data-wk-filter=${k} aria-pressed=${String(this.filter===k)} @click=${()=>this.filter=k}>
                      ${k==="in_call"?$e("phone",14):l}${k==="all"?t.filters.all:k==="online"?t.filters.online:k==="attention"?t.filters.attention:t.filters.inCall}
                    </button>`)}
                  ${m>1?o`<sw-pager class="pager" data-wk-pager .page=${G} .pages=${m} @page-change=${k=>this.cardPage=k.detail.page}></sw-pager>`:l}
                </div>`:l}
            ${u&&c==="cards"&&s.rights.call?o`<div class="strip" role="status" data-wk-strip>
                  <span class="dot" aria-hidden="true"></span><span>${u===1?t.strip.one:w(t.strip.many,{n:u})}</span><span class="sp"></span>
                  <wk-action-button tone="quiet" icon="list" data-wk-strip-list @click=${()=>this.setView("list")}>${t.strip.toList}</wk-action-button>
                </div>`:l}
            ${this.renderContent(s,e,r,c,Se)}
          </section>
        </div>
      </div>
      ${this.renderSheet(a,n)} ${this.renderDrawer(s,e)} ${this.selected?l:this.renderDialogs(s,e)}
    </sw-page>`}renderContent(e,t,s,a,i=s){const n=e.text;return t.length?s.length?a==="table"?o`<sw-table class="tbl" dense data-wk-table .columns=${$n(e,t)} .rows=${s} .selected=${this.selected} @row-select=${r=>this.open(r.detail.id)}></sw-table>`:a==="list"?bn(e,s):kn(e,i):o`<sw-state-panel icon="door" compact state="empty" heading=${n.states.emptyFilter} data-wk-panel="empty-filter"></sw-state-panel>`:o`<sw-state-panel icon="door" state="empty" heading=${n.states.empty} data-wk-panel="empty"></sw-state-panel>`}renderSheet(e,t){const s=C();return e.length?o`<sw-drawer modal ?open=${this.sheet} heading=${s.places.sheet} data-wk-places-sheet @close=${a=>a.target===a.currentTarget&&(this.sheet=!1)}>
      <sw-place-tree .rows=${e} .selected=${t} heading=${s.places.title} foldLabel=${s.places.fold} unfoldLabel=${s.places.unfold} @place-select=${a=>this.pickPlace(a.detail)} @place-toggle=${a=>this.toggleFloor(a.detail)}></sw-place-tree>
    </sw-drawer>`:l}renderDrawer(e,t){const s=e.text,a=this.selected,i=a?t.find(r=>r.id===a):void 0,n=i?i.online?"live":"offline":"neutral";return o`<sw-drawer modal ?open=${!!a} heading=${i?.name??s.drawer.notFound} data-wk-drawer data-wk-drawer-station=${a??""} @close=${r=>r.target===r.currentTarget&&this.closeDrawer()}>
      ${a&&i?o`<sw-badge slot="action" kind=${n} label=${i.online?s.status.online:s.status.offline}></sw-badge>`:l}
      ${a?i?Cn(e,i):o`<sw-state-panel compact state="forbidden" heading=${s.drawer.notFoundHint} data-wk-panel="scoped"></sw-state-panel>`:l}
      ${a?this.renderDialogs(e,t):l}
    </sw-drawer>`}renderDialogs(e,t){return o`${this.renderConfirm(e,t)}
    <wk-announce-dialog
      ?open=${this.announceOpen}
      .stations=${t.filter(s=>!Fe(this.caps,s.id))}
      .places=${this.places}
      .scope=${this.policy.announceScope}
      .phrases=${Sa(this.policy,e.text)}
      .preselect=${this.announceFor}
      .tts=${this.actions.tts}
      @tts-status=${s=>this.actions.noteTts(s.detail)}
      @close=${s=>{s.target===s.currentTarget&&(this.announceOpen=!1)}}
    ></wk-announce-dialog>`}renderConfirm(e,t){const s=this.actions.confirm;if(!s)return l;const a=t.find(u=>u.id===s.stationId);if(!a)return l;const i=e.text,n=It(a.locks,s.lock,i),r=Ta(a.name),d=n?w(i.door.confirmNamed,{door:n,inPlace:r}):w(i.door.confirmPlain,{inPlace:r}),c=this.actions.releasing.has(`${a.id}/${s.lock}`);return o`<sw-dialog open ?locked=${c} heading=${i.door.confirmTitle} data-wk-release-dialog @close=${u=>u.target===u.currentTarget&&this.actions.cancelRelease()}>
      <p class="sentence" data-wk-release-sentence>${d}</p>
      <div slot="footer">
        <wk-action-button data-wk-release-cancel ?disabled=${c} @click=${()=>this.actions.cancelRelease()}>${i.door.cancel}</wk-action-button>
        <wk-action-button tone="primary" icon="unlock" data-wk-release-confirm ?busy=${c} ?disabled=${c||!e.opens} @click=${()=>void this.actions.confirmRelease()}>${c?i.door.sending:i.door.send}</wk-action-button>
      </div>
    </sw-dialog>`}};g.styles=qi;b([h()],g.prototype,"feed",2);b([h()],g.prototype,"error",2);b([h()],g.prototype,"forbidden",2);b([h()],g.prototype,"filter",2);b([h()],g.prototype,"query",2);b([h()],g.prototype,"view",2);b([h()],g.prototype,"place",2);b([h()],g.prototype,"places",2);b([h()],g.prototype,"collapsed",2);b([h()],g.prototype,"selected",2);b([h()],g.prototype,"sheet",2);b([h()],g.prototype,"announceOpen",2);b([h()],g.prototype,"announceFor",2);b([h()],g.prototype,"policy",2);b([h()],g.prototype,"features",2);b([h()],g.prototype,"caps",2);b([h()],g.prototype,"detail",2);b([h()],g.prototype,"detailOpen",2);b([h()],g.prototype,"now",2);b([h()],g.prototype,"poster",2);b([h()],g.prototype,"failed",2);b([h()],g.prototype,"picture",2);b([h()],g.prototype,"liveFailed",2);b([h()],g.prototype,"table",2);b([h()],g.prototype,"mediaMode",2);b([h()],g.prototype,"media",2);b([h()],g.prototype,"cardPage",2);b([h()],g.prototype,"perPage",2);g=b([N("wiskey-stations")],g);export{g as WiskeyStations};
