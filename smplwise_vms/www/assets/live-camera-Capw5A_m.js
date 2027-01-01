import{n as Z,E,o as p,a as ie,N as x,bA as P,z as k,A as l,b as r,q as oe,a$ as Le,b0 as He,b1 as Ue,b2 as Ye,dE as Xe,ap as B,b3 as Ge,jh as Ne,c2 as Qe,c9 as Je,eL as et,eM as tt,ji as Ae,jj as F,sO as st,sP as at,sQ as it,c as q,y as b,T as De,K as ot,ac as rt,as as R,f as we,g as nt,sR as lt,sS as ct,sT as ce,s as U,p as dt,l9 as Q,e as ve,fb as ht,ln as de,qI as ge,lp as pt,sU as be,jX as $e,sV as mt,aq as ye,aj as L,aS as W,sW as ut,lr as ft,bj as wt,bi as vt,sX as gt,jZ as bt,j$ as $t,j_ as yt,sY as xt,jr as kt,sZ as zt,R as _t,f2 as Mt,ec as Et,fu as Y}from"./index-BnthiMMC.js";import{f as St,e as Tt,h as Ct,j as Rt,k as Ot,n as Bt,l as It,m as X,o as Pt}from"./frigate-control-CjwmLfQK.js";import{T as Lt}from"./toast-controller-BPX0Tkjm.js";import"./sw-chip-Dkiferwr.js";import{i as xe,z as ke,Z as Gt,a as ze}from"./sw-zoom-surface-uYHVpsnR.js";import"./sw-player-pop-Dx83xsZU.js";import{d as O,a as _e,b as Nt}from"./catalog-CFpFfbn-.js";import{j as At,k as Dt,l as jt}from"./self-heal-logic-Cp1GMUlK.js";import{g as Wt,h as qt,s as Ft,c as M,r as Kt}from"./camera-source-dialog-BnqUbVo0.js";import{c as Zt,a as Vt,s as Ht,b as Ut,d as Yt,o as Me,w as Xt,e as he,f as Qt,r as Jt,g as es,h as ts,i as ss,j as as}from"./nvr-BzyzSIpm.js";import"./sw-week-grid-PQp_Yl66.js";import{d as is,w as os,x as rs,y as ns}from"./maps-CiQY5ide.js";import{l as Ee}from"./live-CHWCI2eL.js";import{p as ls,s as Se,e as Te,n as cs,r as ds,f as hs,t as ps,g as pe,h as ms,i as us,j as fs,k as ws}from"./cast-logic-Dvus6YhL.js";import{m as vs,a as gs}from"./map-create-Q0fbFtHM.js";import{t as a}from"./live-Ce2eLjnL.js";import{f as bs}from"./frigate-text-CKFh4IHr.js";import{b as $s}from"./bubble-chrome-BfsheCNE.js";import{n as ys,b as xs,c as ks}from"./wall-context-Ck6snhBs.js";import"./sw-timeline-CzfUzrMX.js";import{E as Ce,q as zs,t as _s,o as Ms}from"./events-Cnk7IU3U.js";import{d as G,m as te,w as Es,i as Ss,o as Ts,e as Cs}from"./recordings-BSyfcjDN.js";import{s as Rs}from"./wall-paging-P4Kzk8yn.js";import{W as Os}from"./wall-layout-CDQRebXG.js";import"./sw-logo-art-PLtEZJxU.js";import"./recorder-reboot-logic-DTg2ZQYI.js";import"./devices-BxNdkS9k.js";import"./entity-label-i0goxXrS.js";import"./demo-BqdD0NZO.js";import"./media-KPRejcfV.js";import"./ticket-create-mWfiEhMj.js";import"./automations-glass--CrXBmKY.js";import"./glass-CR_CeTYg.js";import"./map-text-BentlQn6.js";import"./device-activity-logic-BPwd3QDd.js";import"./model-DzDGz4kD.js";import"./text-BFHAgHQf.js";import"./icons-uyl8a7yJ.js";import"./readiness-model-DGhavIGL.js";import"./tickets-Bf2VzB3W.js";import"./tickets-s4-Dk92MIyO.js";import"./drawer-text-B4YwFQ-h.js";import"./org-locations-text-DEKlsd-X.js";import"./location-picker-BcJLexHn.js";import"./sub-area-rows-vK1TrscT.js";import"./wall-filter-Baanlhbn.js";var Bs=Object.defineProperty,Is=Object.getOwnPropertyDescriptor,A=(e,t,s,i)=>{for(var o=i>1?void 0:i?Is(t,s):t,n=e.length-1,d;n>=0;n--)(d=e[n])&&(o=(i?d(t,s,o):d(o))||o);return i&&o&&Bs(t,s,o),o};let I=class extends ie{constructor(){super(...arguments),this.cameraId="",this.recorderId="",this.data=null,this.profiles=null,this.pending=null,this.busy=!1,this.toaster=new Lt(this,{ms:3500}),this.seq=0}get msg(){return this.toaster.visible?{tone:this.toaster.tone,text:this.toaster.text}:null}connectedCallback(){super.connectedCallback(),this.load()}updated(e){e.has("cameraId")&&e.get("cameraId")!==void 0&&this.load()}async load(){const e=++this.seq;if(this.data=null,this.profiles=null,!(!x()||!this.cameraId||!this.recorderId)&&!(!(await St()).has(this.recorderId)||e!==this.seq)){try{const t=await Tt(this.recorderId,this.cameraId);if(e!==this.seq)return;this.data=t.writable.analytics||t.writable.record?t:null}catch{this.data=null;return}try{const t=await Ct(this.recorderId);e===this.seq&&t.can_switch&&t.names.length&&(this.profiles=t)}catch{}}}flash(e,t){this.toaster.show(t,{tone:e})}ask(e){this.pending=e}cancel(){this.pending?.undo?.(),this.pending=null}async apply(e,t){if(!(!this.data&&!this.profiles)){this.busy=!0;try{if(e.group==="profile"){const s=await Rt(this.recorderId,e.to||null,t);this.profiles&&(this.profiles={...this.profiles,active:s.active})}else{const s=await Ot(this.recorderId,this.cameraId,e.feature,e.to,t);if(this.data){const i=o=>o.feature===e.feature?{...o,value:e.to}:o;this.data={...this.data,features:this.data.features.map(i),named:this.data.named?.map(i)}}s.verified?this.flash("ok",P.frigate.control.saved):this.flash("ok",P.frigate.control.unverified)}e.group==="profile"&&this.flash("ok",P.frigate.control.saved)}catch(s){e.undo?.(),this.flash("err",`${P.frigate.control.failed}: ${k(s)}`),this.load()}finally{this.busy=!1,this.pending=null}}}onSwitch(e,t,s){const i=s.currentTarget,o=i.checked,n={group:e,feature:t,to:o,undo:()=>i.checked=!o};Bt(e)?this.ask(n):this.apply(n,!1)}group(e,t,s){const i=this.data,o=It(i,e);return!s||!o.length?l:r`<div data-fcc-group=${e}>
      <h4>${t}</h4>
      <div class="grid">
        ${o.map(n=>r`<div class="row" data-fcc-row=${n.feature}>
          <span>${X(n.feature)}</span>
          <sw-toggle .checked=${n.value===!0} ?disabled=${this.busy} labelHidden label=${X(n.feature)} data-fcc-switch=${n.feature} @change=${d=>this.onSwitch(e,n.feature,d)}></sw-toggle>
        </div>`)}
      </div>
    </div>`}named(){const e=this.data,t=(e.named??[]).filter(i=>i.value!==null);if(!e.writable.analytics||!t.length)return l;const s=P.frigate.control;return r`<div data-fcc-group="named">
      <h4>${s.named}</h4>
      <div class="grid">
        ${t.map(i=>r`<div class="row" data-fcc-row=${i.feature}>
          <span><bdi>${X(i.feature)}</bdi></span>
          <sw-toggle .checked=${i.value===!0} ?disabled=${this.busy} labelHidden label=${X(i.feature)} data-fcc-switch=${i.feature} @change=${o=>this.onSwitch("analytics",i.feature,o)}></sw-toggle>
        </div>`)}
      </div>
    </div>`}dialog(){const e=this.pending;if(!e)return l;const t=P.frigate.control,s=e.group==="profile"?{title:`${t.profile}: ${e.to||t.noProfile}`,text:t.confirmProfile}:Pt(e.group,e.feature,e.to);return r`<sw-dialog open heading=${s.title} data-fcc-confirm @close=${()=>this.cancel()}>
      ${s.text?r`<p class="dialog-text">${s.text}</p>`:l}
      <sw-button slot="footer" data-fcc-cancel @click=${()=>this.cancel()}>${t.cancel}</sw-button>
      <sw-button slot="footer" variant="primary" data-fcc-ok ?disabled=${this.busy} @click=${()=>void this.apply(e,!0)}>${t.confirm}</sw-button>
    </sw-dialog>`}render(){const e=this.data;if(!e&&!this.profiles)return l;const t=P.frigate.control,s=this.profiles;return r`<div class="box" data-frigate-camera-control>
      ${e?this.group("analytics",t.analytics,e.writable.analytics):l}
      ${e?this.named():l}
      ${e?this.group("record",t.record,e.writable.record):l}
      ${s?r`<div class="row" data-fcc-profile>
        <h4>${t.profile}</h4>
        <select aria-label=${t.profile} .value=${s.active??""} ?disabled=${this.busy} @change=${i=>{const o=i.currentTarget,n=s.active??"";this.ask({group:"profile",feature:"profile",to:o.value||null,undo:()=>o.value=n})}}>
          <option value="">${t.noProfile}</option>
          ${s.names.map(i=>r`<option value=${i} ?selected=${i===s.active}>${i}</option>`)}
        </select>
      </div>`:l}
      ${this.msg?r`<div class=${`msg ${this.msg.tone}`} role=${this.msg.tone==="err"?"alert":"status"} data-fcc-msg>${this.msg.text}</div>`:l}
      ${this.dialog()}
    </div>`}};I.styles=Z`
    :host {
      display: block;
    }
    .box {
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2);
      padding: var(--sw-s-3);
      display: grid;
      gap: var(--sw-s-3);
    }
    h4 {
      margin: 0;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      gap: var(--sw-s-2) var(--sw-s-4);
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-2);
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    select {
      font: inherit;
      color: var(--sw-text);
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      padding: var(--sw-s-1) var(--sw-s-2);
      max-inline-size: 100%;
    }
    .msg {
      font-size: var(--sw-fs-xs);
    }
    .msg.ok {
      color: var(--sw-success-text);
    }
    .msg.err {
      color: var(--sw-danger-text);
    }
    .dialog-text {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
    }
  `;A([E({attribute:"camera-id"})],I.prototype,"cameraId",2);A([E({attribute:"recorder-id"})],I.prototype,"recorderId",2);A([p()],I.prototype,"data",2);A([p()],I.prototype,"profiles",2);A([p()],I.prototype,"pending",2);A([p()],I.prototype,"busy",2);I=A([oe("frigate-camera-control")],I);const je="sw.player.keep_awake";function Ps(e=We()){try{return e?.getItem(je)!=="false"}catch{return!0}}function Ls(e,t=We()){try{t?.setItem(je,e?"true":"false")}catch{}}function We(){try{return typeof localStorage>"u"?null:localStorage}catch{return null}}function Gs(e=typeof navigator>"u"?null:navigator){return!!e?.wakeLock&&typeof e.wakeLock.request=="function"}class Ns{constructor(t,s,i=()=>{}){this.nav=t,this.doc=s,this.onChange=i,this.want=!1,this.sentinel=null,this.pending=null,this.attached=!1,this.gone=!1,this.refused=!1,this.onVisibility=()=>{this.sync()}}get supported(){return Gs(this.nav)}get held(){return!!this.sentinel&&!this.sentinel.released}attach(){this.gone=!1,!(this.attached||!this.doc)&&(this.doc.addEventListener("visibilitychange",this.onVisibility),this.attached=!0)}detach(){this.attached&&this.doc&&this.doc.removeEventListener("visibilitychange",this.onVisibility),this.attached=!1,this.gone=!0,this.set(!1)}set(t){return this.want=t&&!this.gone,this.sync()}visible(){return!this.doc||this.doc.visibilityState==="visible"}async sync(){if(this.pending&&await this.pending,this.want&&this.visible()&&this.supported&&!this.held){this.pending=this.acquire(),await this.pending,this.pending=null,(!this.want||!this.visible())&&this.held&&await this.release();return}(!this.want||!this.visible())&&this.held&&await this.release()}async acquire(){try{const t=await this.nav.wakeLock.request("screen");this.sentinel=t,this.refused=!1,t.addEventListener?.("release",()=>{this.sentinel===t&&(this.sentinel=null),this.onChange()})}catch{this.sentinel=null,this.refused=!0}this.onChange()}async release(){const t=this.sentinel;this.sentinel=null;try{await t?.release()}catch{}this.onChange()}}function As(e,t,s){return e?!t||s?"unavailable":"on":"off"}const ue={section:"הפעלה מחדש של המצלמה",button:"הפעל מחדש את המצלמה…",lead:"המצלמה תופעל מחדש דרך ה־NVR. במשך דקה–שתיים אין ממנה וידאו חי ואין הקלטה.",dialogTitle:"הפעלה מחדש של המצלמה",dialogSub:"{name} · ערוץ {channel}",dialogText:"המצלמה תתנתק לדקה–שתיים: אין וידאו חי ואין הקלטה של המצלמה הזו עד שתחזור. שאר המצלמות וה־NVR ממשיכים לעבוד. הפעולה נרשמת ביומן.",confirm:"הפעל מחדש",cancel:"ביטול",sending:"שולח…",done:"פקודת ההפעלה מחדש נשלחה. המצלמה תחזור בעוד דקה–שתיים.",reasonNotSupported:"ה־NVR הזה אינו מאפשר הפעלה מחדש של מצלמה מכאן.",reasonNoPermission:"אין לך הרשאה להפעיל מחדש מצלמות. מנהל המערכת יכול להעניק אותה.",reasonWritesOff:"שינויים ב־NVR כבויים. אפשר להפעיל אותם בהגדרות החיבור של ה־NVR.",reasonCooldown:"המצלמה הופעלה מחדש לפני רגע. אפשר לנסות שוב בעוד {min} דק׳.",errorRateLimited:"יותר מדי הפעלות מחדש ברצף. נסו שוב בעוד כמה דקות.",errorRejected:"ה־NVR דחה את הפקודה. המצלמה לא הופעלה מחדש.",errorUnavailable:"ה־NVR אינו זמין כרגע. המצלמה לא הופעלה מחדש.",errorForbidden:"אין הרשאה לפעולה הזו.",errorGeneric:"הפעולה נכשלה. המצלמה לא הופעלה מחדש.",errorUnknown:"לא ידוע אם המצלמה הופעלה מחדש: הקשר נפסק אחרי שהפקודה נשלחה. בדקו את התמונה לפני לחיצה חוזרת."},qe=He("en","i18n/camera-reboot","en");function Ds(){return Ue(["en"])}const js={he:ue,en:qe};function y(e,t,s=Ds()){const i=js[s][e]??ue[e]??e;return Le(i,t)}Ye("i18n/camera-reboot",{he:ue,en:qe});var Ws=Object.defineProperty,qs=Object.getOwnPropertyDescriptor,V=(e,t,s,i)=>{for(var o=i>1?void 0:i?qs(t,s):t,n=e.length-1,d;n>=0;n--)(d=e[n])&&(o=(i?d(t,s,o):d(o))||o);return i&&o&&Ws(t,s,o),o};let N=class extends ie{constructor(){super(...arguments),this.cameraId="",this.view=null,this.busy=!1,this.error="",this.gen=0}updated(e){e.has("cameraId")&&this.load()}async load(){const e=++this.gen;if(this.view=null,this.error="",!!this.cameraId)try{const t=await At(this.cameraId);e===this.gen&&(this.view=t)}catch{e===this.gen&&(this.view=null)}}async onToggle(e){const t=this.view,s=B(e);if(!t||this.busy||s===!t.excluded)return;const i=this.gen;this.busy=!0,this.error="";try{const o=await Dt(t.camera_id,!s);i===this.gen&&(this.view=o)}catch(o){i===this.gen&&(this.error=k(o))}finally{this.busy=!1}}render(){const e=this.view;if(!e)return l;const t=jt(e),s=Ge("אתחול אוטומטי כשהמצלמה מנותקת");return r`<div class="row" data-self-heal-camera=${e.state} data-excluded=${e.excluded?"true":"false"}>
        <div class="txt">
          <span class="label">${s}</span>
          <span class=${`status ${t.tone}`} data-self-heal-camera-line>${t.text}</span>
        </div>
        ${e.can_edit&&e.supported?r`<sw-toggle size="sm" controlled label=${s} .labelHidden=${!0} data-self-heal-camera-toggle .checked=${!e.excluded} ?disabled=${this.busy}
              @change=${i=>void this.onToggle(i)}></sw-toggle>`:l}
      </div>
      ${this.error?r`<p class="err" role="alert" data-self-heal-camera-error>${this.error}</p>`:l}`}};N.styles=Z`
    ${Xe}
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--sw-s-3);
      margin-block-start: var(--sw-s-2);
      padding-block-start: var(--sw-s-2);
      border-block-start: thin solid var(--sw-border);
    }
    .txt {
      display: grid;
      gap: var(--sw-s-1);
      min-inline-size: 0;
    }
    .label {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    .status {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    .status.warn {
      color: var(--sw-warning-text);
    }
    .status.err {
      color: var(--sw-danger-text, var(--sw-danger));
    }
    .err {
      margin: var(--sw-s-1) 0 0;
      font-size: var(--sw-fs-sm);
      color: var(--sw-danger-text, var(--sw-danger));
    }
  `;V([E({attribute:"camera-id"})],N.prototype,"cameraId",2);V([p()],N.prototype,"view",2);V([p()],N.prototype,"busy",2);V([p()],N.prototype,"error",2);N=V([oe("self-heal-camera")],N);const Fs={not_supported:"reasonNotSupported",no_permission:"reasonNoPermission",writes_off:"reasonWritesOff",cooldown:"reasonCooldown"};function Ks(e,t=!1){if(!e||!e.supported)return{shown:!1,enabled:!1,reason:""};if(e.can_reboot)return{shown:!0,enabled:!t,reason:""};const s=Fs[e.reason??""]??"errorGeneric",i=Math.max(1,Math.ceil((e.cooldown_s||0)/60));return{shown:!0,enabled:!1,reason:y(s,{min:i})}}function Zs(e){const t=typeof e=="object"&&e!==null&&"status"in e?Number(e.status):0,s=typeof e=="object"&&e!==null&&"code"in e?String(e.code??""):"";return e?.body?.details?.outcome==="unknown"||s==="action_outcome_unknown"||e instanceof TypeError?y("errorUnknown"):s==="nvr_writes_off"?y("reasonWritesOff"):s==="camera_reboot_not_supported"||s==="nvr_not_supported"?y("reasonNotSupported"):s==="rate_limited"||t===429?y("errorRateLimited"):s==="nvr_rejected"?y("errorRejected"):s.startsWith("source_")||t===503?y("errorUnavailable"):y(t===403?"errorForbidden":"errorGeneric")}const j="auto",re="none",J="a:",se=e=>`${J}${e}`,Fe=e=>e.startsWith(J)&&e.length>J.length?e.slice(J.length):null;function Ke(e){return e.source!=="manual"?j:e.room?se(e.room.id):re}function Vs(e,t){return t!==j&&t!==re&&!e.choices.some(s=>se(s.id)===t)?!1:t!==Ke(e)?!0:t===j&&e.manual}function Hs(e){return e===j?{clear:!0}:{clear:!1,areaId:e===re?null:Fe(e)}}function Us(e,t){if(t===j){const o=e.automatic;return{...e,manual:!1,source:o?o.source:null,room:o?{id:o.id,name:o.name}:null}}const s=Fe(t),i=s===null?void 0:e.choices.find(o=>o.id===s);return{...e,manual:!0,source:"manual",room:i?{id:i.id,name:i.name}:null}}const Re=e=>e.room?.id||void 0,Oe=e=>(e??"").normalize("NFKC").trim().toLocaleLowerCase();function Ys(e,t){const s=[{id:j,label:t.labels.auto(e.automatic?.name??null)},{id:re,label:t.labels.none}],i=Oe(t.floorName),o=h=>t.here.has(h.id)||!!i&&Oe(h.floor_name)===i,n=e.choices.filter(o);if(n.length){const h=t.floorName||n.find(f=>f.floor_name)?.floor_name||t.labels.noFloor;for(const f of n)s.push({id:se(f.id),label:f.name,group:h})}const d=e.choices.filter(h=>!o(h)),c=[];for(const h of d)c.includes(h.floor_name??null)||c.push(h.floor_name??null);c.sort((h,f)=>+(h===null)-+(f===null));for(const h of c)for(const f of d.filter(w=>(w.floor_name??null)===h))s.push({id:se(f.id),label:f.name,group:h??t.labels.noFloor});return s}var Xs=Object.defineProperty,Qs=Object.getOwnPropertyDescriptor,_=(e,t,s,i)=>{for(var o=i>1?void 0:i?Qs(t,s):t,n=e.length-1,d;n>=0;n--)(d=e[n])&&(o=(i?d(t,s,o):d(o))||o);return i&&o&&Xs(t,s,o),o};const Js={confirmed:pe.confirmed,likely:pe.likely,unknown:pe.unknown,manual:Ge("נקבע ידנית")};let z=class extends ie{constructor(){super(...arguments),this.open=!1,this.cameraId="",this.cameraName="",this.anchor=null,this.profile="sub",this.phone=!1,this.ddPhone="",this.remote=!1,this.data=null,this.loading=!1,this.error="",this.busyKey="",this.confirm=null,this.quality="sub",this.watch=new Ne(this),this.onKey=e=>{e.key!=="Escape"||!this.open||this.mode()!=="sheet"&&!Qe(this,e)||this.close()},this.onDoc=e=>{if(!this.open||this.mode()==="sheet")return;const t=e.composedPath();t.includes(this)||this.anchor&&t.includes(this.anchor)||this.close()}}connectedCallback(){super.connectedCallback(),document.addEventListener("keydown",this.onKey),document.addEventListener("pointerdown",this.onDoc,!0)}disconnectedCallback(){document.removeEventListener("keydown",this.onKey),document.removeEventListener("pointerdown",this.onDoc,!0),Je(this),super.disconnectedCallback()}willUpdate(e){e.has("open")&&this.open&&(this.error="",this.confirm=null,this.quality=this.profile==="main"?"main":"sub",this.load())}updated(e){et(this,this.open&&this.mode()!=="sheet",tt),this.open&&this.mode()==="pop"&&(e.has("open")||e.has("data"))&&this.place()}mode(){const e=ls({phone:this.phone,ddPhone:this.ddPhone});return e==="panel"?"pop":e}async load(){this.loading=!0;try{this.data=await Ae(this.cameraId||void 0)}catch(e){this.data=null,this.error=k(e)}finally{this.loading=!1}}place(){const e=this.renderRoot.querySelector(".panel.pop"),t=this.anchor;if(!e||!t)return;const s=t.getBoundingClientRect(),i=e.offsetHeight,o=e.offsetWidth,d=s.top-8-i>=8?s.top-8-i:Math.min(window.innerHeight-i-8,s.bottom+8);let h=getComputedStyle(this).direction==="rtl"?s.right-o:s.left;h=Math.max(8,Math.min(window.innerWidth-o-8,h)),e.style.top=`${Math.max(8,d)}px`,e.style.left=`${h}px`}close(){this.confirm=null,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}mineOn(e){const t=Se(F.sessions,e);return t&&t.mine?t:null}async pick(e,t=!1,s=!1){if(!Te(e)||this.busyKey||!this.cameraId)return;if(cs(e)&&!s){this.confirm={target:e,permanent:t};return}this.confirm=null,this.busyKey=e.key,this.error="";const i=this.quality==="main"&&e.main_allowed?"main":"sub";try{const o=this.mineOn(e.key),n=o&&o.can.switch&&!t&&o.camera_id!==this.cameraId?await st(o.session_id,{camera_id:this.cameraId,profile:i}):await at({target_key:e.key,camera_id:this.cameraId,profile:i,duration:t?"permanent":"default",client_request_id:it(),confirmed:s||void 0});if(F.put(n.session),n.status==="refused"){this.error=ds(n.error),this.dispatchEvent(new CustomEvent("cast-error",{detail:{message:this.error},bubbles:!0,composed:!0}));return}hs(e.key),this.dispatchEvent(new CustomEvent("cast-started",{detail:{session:n.session},bubbles:!0,composed:!0})),this.close()}catch(o){o instanceof q&&o.body.code==="cast_busy"&&!s?this.confirm={target:e,permanent:t}:(this.error=k(o),this.dispatchEvent(new CustomEvent("cast-error",{detail:{message:this.error},bubbles:!0,composed:!0})),this.load())}finally{this.busyKey=""}}row(e){const t=this.mineOn(e.key),s=!!t&&t.camera_id===this.cameraId,i=!Te(e)||s,o=Se(F.sessions,e.key),n=s?`${b("cast.stateCasting")}: ${this.cameraName||t?.camera_name||""}`:ps(e,o),d=[e.area_name].filter(Boolean).join(" · "),c=e.confidence&&!e.blocked?Js[e.confidence]:"";return r`<div class="row-wrap" data-cast-target=${e.key}>
      <button type="button" class=${`row ${e.state==="casting"?"casting":""}`} aria-disabled=${i?"true":"false"} data-cast-state=${e.state} data-cast-blocked=${e.blocked??""}
        @click=${()=>i?void 0:void this.pick(e)}>
        <span class="ic"><sw-icon name=${e.blocked?"lock":"media"} size=${18}></sw-icon></span>
        <span class="tx"><span class="nm">${e.name}</span><span class=${`ln ${e.state==="playing_music"?"warn":""}`}>${d?`${d} · `:""}${this.busyKey===e.key?b("cast.starting"):n}</span></span>
        ${c?r`<sw-badge kind=${e.confidence==="confirmed"?"live":"neutral"} label=${c}></sw-badge>`:l}
      </button>
      ${e.permanent_allowed&&!i?r`<button type="button" class="perm" data-cast-permanent title=${b("cast.durationPermanent")} aria-label=${`${b("cast.durationPermanent")}: ${e.name}`} @click=${()=>void this.pick(e,!0)}>${b("cast.pillPermanent")}</button>`:l}
      ${s&&t?r`<sw-cast-stop .session=${t} variant="ghost"></sw-cast-stop>`:l}
    </div>`}body(){const e=this.data,t=De("system.configure");if(this.loading&&!e)return r`<div class="state" role="status" data-cast-loading>${b("cast.loading")}</div>`;if(!e)return this.error?r`<div class="err" role="alert" data-cast-error>${this.error}</div>`:r`${l}`;if(!e.ready)return r`<div class="state" role="status" data-cast-notready>${ms(e.reason,t)}</div>`;const s=us(e.targets,fs()),i=e.main_possible;return r`
      <div class="opts" data-cast-quality>
        <span>${b("camera.quality")}</span>
        <sw-segmented label=${b("camera.quality")} value=${this.quality} @change=${o=>this.quality=o.detail.value==="main"?"main":"sub"}
          .options=${[{value:"sub",label:b("cast.profileSub"),attrs:{"data-cast-q":"sub"}},{value:"main",label:b("cast.profileMain"),disabled:!i,title:i?"":b("cast.profileMainNo"),attrs:{"data-cast-q":"main"}}]}></sw-segmented>
      </div>
      ${this.error?r`<div class="err" role="alert" data-cast-error>${this.error}</div>`:l}
      ${this.confirm?r`<div class="ask" role="alertdialog" aria-label=${b("cast.confirmBusy")} data-cast-confirm>
            <span>${this.confirm.target.name}: ${b("cast.confirmBusy")}</span>
            <div class="btns"><button type="button" class="yes" data-cast-confirm-yes @click=${()=>void this.pick(this.confirm.target,this.confirm.permanent,!0)}>${b("cast.confirmBusyYes")}</button>
              <button type="button" class="no" data-cast-confirm-no @click=${()=>this.confirm=null}>${b("actions.cancel")}</button></div>
          </div>`:l}
      <div class="body" data-cast-list>
        ${s.length?s.map(o=>r`<div class="grp" data-cast-group=${o.id}>${o.title}</div>${o.targets.map(n=>this.row(n))}`):r`<div class="state" data-cast-empty>${b("cast.empty")}</div>`}
      </div>
      ${this.remote?r`<div class="note" data-cast-remote-note>${b("cast.remoteNote")}</div>`:l}`}head(e){return r`<header><div><h3>${b("cast.pickerTitle")}</h3>${this.cameraName?r`<div class="sub">${b("cast.pickerFor")} ${this.cameraName}</div>`:l}</div>
      ${e?r`<button type="button" class="x" aria-label=${b("cast.close")} data-cast-close @click=${()=>this.close()}><sw-icon name="close" size=${16}></sw-icon></button>`:l}</header>`}foot(){const e=this.data;return r`<footer><span>${e&&e.ready?`${e.active}/${e.max_sessions}`:""}</span>
      <a class="link" data-cast-mine href="#/multimedia/cast" @click=${t=>{t.preventDefault(),this.close(),location.hash="#/multimedia/cast"}}>${b("cast.mineLink")}</a></footer>`}render(){if(!this.open)return l;const e=this.mode();return this.watch,e==="sheet"?r`<sw-sheet open kind="sheet" @close=${()=>this.close()}>
        <div class="panel sheet" data-cast-picker="sheet" role="region" aria-label=${b("cast.sheetRegion")}>${this.head(!1)}${this.body()}${this.foot()}</div></sw-sheet>`:r`<div class=${`panel ${e}`} data-cast-picker=${e} role="dialog" aria-label=${b("cast.sheetRegion")}>${this.head(!0)}${this.body()}${this.foot()}</div>`}};z.styles=Z`
    :host {
      display: contents;
    }
    .panel {
      box-sizing: border-box;
      background: var(--sw-surface);
      color: var(--sw-text);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
    }
    .panel.pop {
      position: fixed;
      z-index: var(--sw-z-drawer);
      inline-size: min(380px, calc(100vw - 24px));
      max-block-size: min(70vh, 560px);
      /* the anchored picker floats over the page like a menu: opaque, never see-through (owner 2026-10-13) */
      background: var(--sw-menu-surface);
      border-color: var(--sw-menu-border);
    }
    .panel.list {
      inline-size: 100%;
      margin-block-start: 10px;
      max-block-size: 60vh;
    }
    .panel.sheet {
      border: 0;
      box-shadow: none;
      background: transparent;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 14px 6px;
    }
    h3 {
      margin: 0;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
    }
    .sub {
      color: var(--sw-text-2);
      font-size: var(--sw-fs-xs);
    }
    .x {
      all: unset;
      box-sizing: border-box;
      display: grid;
      place-items: center;
      inline-size: 32px;
      block-size: 32px;
      border-radius: 50%;
      cursor: pointer;
      color: var(--sw-text-2);
    }
    .x:hover {
      background: var(--sw-surface-3);
    }
    .x:focus-visible,
    .row:focus-visible,
    .perm:focus-visible,
    .link:focus-visible,
    .yes:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .opts {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 14px 8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    /* CR-CMP2-SEGMENTED-C-2450: the quality choice is sw-segmented; the picker keeps its small pill (2 px track, 24 px key, the
       extra-small regular label also when chosen). DARK-REVIEW-2342: the bare accent read ~2.2:1 on the lifted dark thumb - dark takes
       the accent's text ink, light keeps the accent */
    sw-segmented {
      --sw-seg-pad: 2px;
      --sw-seg-radius: var(--sw-r-pill);
      --sw-seg-btn-radius: var(--sw-r-pill);
      --sw-seg-h: 24px;
      --sw-seg-key-pad: 12px;
      --sw-seg-fs: var(--sw-fs-xs);
      --sw-seg-fw: var(--sw-fw-regular);
      --sw-seg-on-fw: var(--sw-fw-regular);
      --sw-seg-on-fg: var(--sw-seg-key-ink, light-dark(var(--sw-accent, var(--sw-text)), var(--sw-accent-text)));
      /* CR-SEG-MODULE-LOOK-2470: the sw-segmented default is the module look now; this key keeps the old default values it used */
      --sw-seg-on-bg: var(--sw-seg-key, var(--sw-surface));
    }
    .body {
      overflow: auto;
      padding: 0 8px 6px;
    }
    .grp {
      margin: 8px 6px 2px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
    .row-wrap {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .row {
      all: unset;
      box-sizing: border-box;
      flex: 1;
      min-inline-size: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 8px;
      border-radius: var(--sw-r-md);
      cursor: pointer;
      min-block-size: 44px;
    }
    .row:hover:not([aria-disabled='true']) {
      background: var(--sw-surface-3);
    }
    .row[aria-disabled='true'] {
      cursor: default;
      opacity: 0.6;
    }
    .ic {
      flex: none;
      display: grid;
      place-items: center;
      inline-size: 36px;
      block-size: 36px;
      border-radius: 50%;
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .row.casting .ic {
      background: color-mix(in srgb, var(--sw-live) 18%, var(--sw-surface));
      color: var(--sw-live);
    }
    .tx {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
    }
    .nm {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ln {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .ln.warn {
      color: var(--sw-stale);
    }
    .perm {
      all: unset;
      box-sizing: border-box;
      flex: none;
      padding: 4px 10px;
      border-radius: var(--sw-r-pill);
      border: 1px solid var(--sw-border);
      font-size: var(--sw-fs-xs);
      cursor: pointer;
      color: var(--sw-text-2);
    }
    .perm:hover {
      background: var(--sw-surface-3);
    }
    .err,
    .state {
      margin: 4px 14px 8px;
      padding: 8px 10px;
      border-radius: var(--sw-r-md);
      font-size: var(--sw-fs-sm);
    }
    .err {
      background: color-mix(in srgb, var(--sw-danger) 10%, var(--sw-surface));
      color: var(--sw-danger);
    }
    .state {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .ask {
      margin: 6px 8px;
      padding: 10px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2, var(--sw-surface));
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    .ask .btns {
      display: flex;
      gap: 8px;
    }
    .yes,
    .no {
      all: unset;
      box-sizing: border-box;
      padding: 6px 14px;
      border-radius: var(--sw-r-pill);
      cursor: pointer;
      font-size: var(--sw-fs-sm);
      border: 1px solid var(--sw-border);
    }
    .yes {
      background: var(--sw-accent);
      border-color: transparent;
      color: var(--sw-text-inverse);
    }
    footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 14px 12px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .link {
      all: unset;
      cursor: pointer;
      color: var(--sw-accent);
      font-size: var(--sw-fs-xs);
    }
    .note {
      padding: 0 14px 6px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
  `;_([E({type:Boolean,reflect:!0})],z.prototype,"open",2);_([E()],z.prototype,"cameraId",2);_([E()],z.prototype,"cameraName",2);_([E({attribute:!1})],z.prototype,"anchor",2);_([E()],z.prototype,"profile",2);_([E({type:Boolean})],z.prototype,"phone",2);_([E()],z.prototype,"ddPhone",2);_([E({type:Boolean})],z.prototype,"remote",2);_([p()],z.prototype,"data",2);_([p()],z.prototype,"loading",2);_([p()],z.prototype,"error",2);_([p()],z.prototype,"busyKey",2);_([p()],z.prototype,"confirm",2);_([p()],z.prototype,"quality",2);z=_([oe("sw-cast-picker")],z);const ea=[Z`
    /* the detection-zones view (renderZones). Here, not in a <style> element of the template: the remote channel's strict
       CSP (style-src-elem 'self', CR-008 P2) refuses inline style elements; static styles are constructed stylesheets */
    .zones .frame { position: relative; aspect-ratio: 16 / 9; background: var(--sw-video-bg); border-radius: var(--sw-r-sm); overflow: hidden; }
    .zones .frame img { inline-size: 100%; block-size: 100%; object-fit: fill; display: block; }
    .zones .frame svg { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
    /* POLISH4-WP2: the overlays drawn over the video take tokens of the video domain (fixed in both schemes, as the picture is):
       motion cells the timeline's motion tone, a mask the video ink, a field the warning tone, a line the recorded blue */
    .zones .cell { fill: color-mix(in srgb, var(--sw-tl-motion) 28%, transparent); stroke: color-mix(in srgb, var(--sw-tl-motion) 55%, transparent); stroke-width: 1; }
    .zones .mask { fill: color-mix(in srgb, var(--sw-video-bg) 78%, transparent); stroke: var(--sw-video-bg); stroke-width: 3; }
    .zones .field { fill: color-mix(in srgb, var(--sw-warning) 25%, transparent); stroke: var(--sw-warning); stroke-width: 4; }
    .zones .line { fill: none; stroke: var(--sw-recorded); stroke-width: 6; }
    .zones .handle { stroke: var(--sw-on-video); stroke-width: 3; }
    .zones .handle.field { fill: var(--sw-warning); stroke-width: 3; }
    .zones .handle.line { fill: var(--sw-recorded); stroke-width: 3; }
    .zones .line.off { stroke-dasharray: 14 10; opacity: 0.6; }
    .zones .legend { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-block-start: 8px; }
    .video {
      position: relative;
      aspect-ratio: 16 / 9;
      /* owner report: on a wide desktop (design A has no page max-width), a 16:9 box at full page width grows
         taller than the viewport - the controls and settings below need a scroll to even see they exist. Capping
         the height (the width then follows from the ratio) keeps the whole screen reachable without scrolling. */
      max-block-size: min(60dvh, 640px);
      inline-size: 100%;
      margin-inline: auto;
      overflow: hidden;
      background: var(--sw-video-bg);
      color: var(--sw-on-video);
    }
    .video sw-scene,
    .video sw-live-player {
      position: absolute;
      inset: 0;
    }
    .video.off {
      background: var(--sw-surface-3);
      color: var(--sw-text-2);
    }
    .shade {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, color-mix(in srgb, var(--sw-video-scrim) 18%, transparent) 0%, transparent 25%, transparent 65%, color-mix(in srgb, var(--sw-video-scrim) 82%, transparent) 100%);
      pointer-events: none;
    }
    .demo {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 10px;
      font-size: var(--sw-fs-2xs);
      letter-spacing: 0.04em;
      background: var(--sw-video-scrim);
      color: var(--sw-on-video);
      border-radius: var(--sw-r-2xs);
      padding: 2px 7px;
      z-index: 2;
    }
    .stamp {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-end: 10px;
      font-family: var(--sw-font-mono);
      direction: ltr;
      color: var(--sw-on-video);
      text-shadow: 0 1px 2px var(--sw-video-scrim);
    }
    .quality {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-end: 10px;
      color: var(--sw-on-video);
      text-shadow: 0 1px 2px var(--sw-video-scrim);
      direction: ltr;
      z-index: 2;
    }
    /* PLAYER-MINIMAP-2600: the demo's two corner labels are words on the picture, never press targets (a press there is the picture's or
       the mini-map's). While zoomed, the mini-map takes the bottom corner at the page's inline end (sw-zoom-surface, 33 x 18.5625 steps,
       26 on a phone); the label in that corner - the time stamp in a right-to-left page, the quality in a left-to-right one (both are
       direction: ltr, so their own inline sides are the physical ones) - steps up above it instead of lying under or over it. */
    .stamp,
    .quality {
      pointer-events: none;
      transition: inset-block-end 180ms var(--sw-ease-out, ease);
    }
    .video.zoomed:dir(rtl) .stamp,
    .video.zoomed:dir(ltr) .quality {
      inset-block-end: calc(var(--sw-s-2) * 2 + var(--sw-s-1) * 33 * 9 / 16);
    }
    @media (max-width: 37.4375em) {
      .video.zoomed:dir(rtl) .stamp,
      .video.zoomed:dir(ltr) .quality {
        inset-block-end: calc(var(--sw-s-2) * 2 + var(--sw-s-1) * 26 * 9 / 16);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .stamp,
      .quality {
        transition: none;
      }
    }
    .center {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      text-align: center;
      font-size: var(--sw-fs-sm);
    }
    .center > div {
      display: grid;
      justify-items: center;
      gap: 6px;
    }
    /* EVIDENCE-CAMERAS-2412: the "no WebRTC server" link was the browser's default blue on the dark video area */
    .center[data-webrtc-required] a {
      color: inherit;
      font-weight: var(--sw-fw-semibold);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .cast-status {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-block-start: 10px;
      padding: 8px 12px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      background: var(--sw-surface);
      font-size: var(--sw-fs-sm);
    }
    .cast-status[data-cast-status-state='not_confirmed'] {
      border-color: var(--sw-danger);
    }
    .cast-status .who {
      font-weight: var(--sw-fw-medium);
    }
    .cast-status .low {
      color: var(--sw-stale);
    }
    summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    dl {
      display: grid;
      grid-template-columns: auto 1fr;
      margin: 0;
    }
    dd {
      margin: 0;
    }
    /* NOSCROLL-1366-2437: from 1024 px the page takes the screen's height (the frame inside it never scrolls - CAMWALL-REDESIGN-2630).
       CAMWALL-FOLLOWUP-2631: the old two-column stage (.stage / .stage-main / .stage-side / .vbox), the settings accordion's root
       (.acc-root / .acc-body), the fact grid (.grid / .tiles) and the "screen stays on" panel's text (.pop-*) left this sheet - no template
       draws them since the camera screen's step 2 / 4 (source scan of live-camera.ts, the only user of this sheet). */
    @media (min-width: 1024px) {
      sw-page {
        block-size: 100%;
      }
    }
    summary {
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      list-style: none;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    summary .chev {
      flex: none;
      color: var(--sw-text-3);
      transition: transform var(--sw-t-fast) var(--sw-ease);
    }
    details[open] > summary .chev {
      transform: rotate(90deg);
    }
    .acc {
      border-block-start: 1px solid var(--sw-border);
    }
    .acc > summary {
      padding: 10px 2px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      justify-content: space-between;
    }
    .acc > summary .lbl {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .acc-content {
      padding: 0 2px 12px;
    }
    /* R5-LIVE-297 (the HOMEFABLE method on the single camera): the picture is the hero (radius 2xl, the third shadow); the details
       card's facts are WELLS (label over a 15 px bold value) instead of grey label / value text; a camera that is down is a filled
       offline field */
    .video {
      border-radius: var(--sw-r-2xl);
      box-shadow: var(--sw-shadow-3);
    }
    .video.off {
      background: color-mix(in srgb, var(--sw-offline) 40%, var(--sw-surface-3));
      box-shadow: var(--sw-shadow-1);
    }
    .stamp {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
    }
    .quality {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-bold);
    }
    /* each label / value pair is one well row: the two cells share the surface-2 fill and round the row's outer corners */
    dl {
      gap: 5px 0;
      font-size: var(--sw-fs-md);
    }
    dt,
    dd {
      display: flex;
      align-items: center;
      min-block-size: 40px;
      padding: 6px 12px;
      background: var(--sw-surface-2);
    }
    dt {
      color: var(--sw-text-2);
      border-start-start-radius: var(--sw-r-md);
      border-end-start-radius: var(--sw-r-md);
    }
    dd {
      min-inline-size: 0;
      justify-content: flex-end;
      text-align: end;
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      font-variant-numeric: tabular-nums;
      border-start-end-radius: var(--sw-r-md);
      border-end-end-radius: var(--sw-r-md);
    }
    .note {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-2);
    }
    /* R5-LIVE-297 Fable pass: a camera that is down shows a 64 px ring with its reason in 15 px semibold. (The round key deck this
       pass dressed is gone - CAMWALL-REDESIGN-2630 put the keys on the picture, screens/live-camera-frame-css.ts.) */
    .video.off .center {
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
    }
    .video.off .center > div {
      gap: 12px;
      max-inline-size: 36ch;
    }
    .video.off .center sw-icon {
      inline-size: 64px;
      block-size: 64px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: var(--sw-surface);
      box-shadow: var(--sw-shadow-2);
      color: var(--sw-offline-text, var(--sw-text-2));
    }
  `,$s],ta=Z`
  :host {
    display: block;
    --cw-row: calc(var(--sw-s-10) + var(--sw-s-3));
    /* the settings drawer: a little wider than the system default on a large screen (the week grid, the zone editor) */
    --sw-drawer-w: clamp(360px, 30vw, 460px);
    /* a phone: the settings sheet leaves the top of the picture in sight */
    --sw-drawer-sheet-h: auto;
    --sw-drawer-sheet-max-h: 88dvh;
  }
  /* ---- the toolbar row: the keys and the pager are the wall's (screens/cam-toolbar-css.ts, composed before this sheet) ---- */
  /* the phone: the keys share one row under the title; the spacer pushes the settings key and "עוד" to the far end */
  .sp {
    flex: 1;
    min-inline-size: 0;
  }

  /* ---- the frame: as tall as the window allows, never scrolls ---- */
  .cfit {
    position: relative;
    display: flex;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    min-block-size: 0;
    overflow: hidden;
    /* the picture's shadow and the keys' focus ring are drawn inside the clip */
    padding: 2px;
    margin: -2px;
  }
  .cfit > * {
    min-inline-size: 0;
    min-block-size: 0;
  }
  /* decision 13: the settings open in a side drawer; the picture moves aside and stays in sight */
  @media (min-width: 768px) {
    .cfit[data-gear] {
      padding-inline-start: calc(min(var(--sw-drawer-w), 100%) + var(--sw-s-3));
    }
  }
  .cmain {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
  }
  .cstage {
    flex: none;
    display: flex;
    align-items: center;
    justify-content: center;
    min-block-size: 0;
  }
  /* the picture: its size is set in pixels by the frame (16:9, as large as the room allows) */
  .cstage > .video {
    flex: none;
    max-block-size: none;
    aspect-ratio: auto;
    margin: 0;
  }
  .cstate {
    flex: 1;
    display: grid;
    place-items: center;
  }

  /* ---- the keys on the picture (decision 15): snapshot, full screen, floating window, audio, zoom, record ---- */
  .vbar {
    position: absolute;
    inset-block-end: var(--sw-s-3);
    inset-inline: 0;
    margin-inline: auto;
    inline-size: max-content;
    max-inline-size: calc(100% - var(--sw-s-4));
    z-index: 3;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: var(--sw-s-1);
    border-radius: var(--sw-r-pill);
    background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
    color: var(--sw-on-video);
    box-shadow: var(--sw-shadow-2);
    /* the picture's own gestures (pinch, drag) never start on the bar */
    touch-action: manipulation;
  }
  .vbar button,
  .pkeys button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--sw-s-1);
    min-inline-size: var(--sw-s-10);
    block-size: var(--sw-s-10);
    padding: 0 var(--sw-s-2);
    border: 0;
    border-radius: var(--sw-r-pill);
    background: transparent;
    color: inherit;
    font: inherit;
    font-size: var(--sw-fs-sm);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-press) var(--sw-ease-out);
  }
  .vbar button:active:not(:disabled),
  .pkeys button:active:not(:disabled) {
    transform: scale(var(--sw-press-scale, 0.95));
  }
  .vbar button:disabled,
  .pkeys button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  /* a finger (the wall tablet, an iPad): the keys on the picture are 44 px touch targets */
  @media (pointer: coarse) {
    .vbar button {
      min-inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
      block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    }
  }
  .vbar button:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-on-video);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .vbar button[aria-pressed='true'] {
    background: color-mix(in srgb, var(--sw-on-video) 22%, transparent);
  }
  @media (hover: hover) and (pointer: fine) {
    .vbar button:hover:not(:disabled) {
      background: var(--sw-video-hover, color-mix(in srgb, var(--sw-on-video) 16%, transparent));
    }
  }
  .vbar .sep {
    flex: none;
    inline-size: 1px;
    block-size: var(--sw-s-5);
    background: color-mix(in srgb, var(--sw-on-video) 30%, transparent);
    margin-inline: var(--sw-s-1);
  }
  .vbar .zv {
    min-inline-size: calc(var(--sw-s-10) + var(--sw-s-2));
    font-weight: var(--sw-fw-semibold);
  }
  .vbar .rec,
  .pkeys .rec {
    color: var(--sw-danger);
    font-weight: var(--sw-fw-semibold);
  }
  .vbar .rec[data-active] {
    background: var(--sw-danger);
    color: var(--sw-on-video);
  }
  .vbar .rec[data-active] i,
  .pkeys .rec[data-active] i {
    inline-size: var(--sw-s-2);
    block-size: var(--sw-s-2);
    border-radius: 50%;
    background: currentColor;
    animation: cw-rec 1.6s var(--sw-ease) infinite;
  }
  @keyframes cw-rec {
    50% {
      opacity: 0.35;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .vbar .rec[data-active] i,
    .pkeys .rec[data-active] i {
      animation: none;
    }
  }
  /* the phone: the keys are a row under the picture (a thumb reaches them; the picture stays clear) */
  .pkeys {
    flex: none;
    display: flex;
    justify-content: space-between;
    gap: var(--sw-s-1);
    box-sizing: border-box;
    block-size: calc(var(--sw-s-10) + var(--sw-s-3));
    padding: var(--sw-s-1);
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface);
    border: thin solid var(--sw-border);
    box-shadow: var(--sw-shadow-1);
    color: var(--sw-heading);
  }
  .pkeys button {
    flex: 1;
    block-size: 100%;
  }
  .pkeys button:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .pkeys button[aria-pressed='true'] {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  /* previous / next on the picture itself (the phone has no room for the pager in its toolbar) */
  .vnav {
    position: absolute;
    inset-block-start: 50%;
    translate: 0 -50%;
    z-index: 3;
    display: grid;
    place-items: center;
    inline-size: calc(var(--sw-s-10) + var(--sw-s-1));
    block-size: calc(var(--sw-s-10) + var(--sw-s-1));
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--sw-video-bg) 62%, transparent);
    color: var(--sw-on-video);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
  }
  .vnav {
    transition: transform var(--sw-t-press) var(--sw-ease-out);
  }
  .vnav:active {
    transform: scale(var(--sw-press-scale, 0.95));
  }
  @media (prefers-reduced-motion: reduce) {
    .vnav:active,
    .vbar button:active:not(:disabled),
    .pkeys button:active:not(:disabled) {
      transform: none;
    }
  }
  .vnav.prev {
    inset-inline-start: var(--sw-s-2);
  }
  .vnav.next {
    inset-inline-end: var(--sw-s-2);
  }
  .vnav:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-on-video);
    outline-offset: 2px;
  }
  /* what the viewer must know about the picture, on the picture: my cast of this camera, a manual recording that runs, a short note */
  .vtop {
    position: absolute;
    inset-block-start: var(--sw-s-3);
    inset-inline: var(--sw-s-3);
    z-index: 3;
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-2);
    pointer-events: none;
  }
  .vtop > * {
    pointer-events: auto;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    max-inline-size: 100%;
    box-sizing: border-box;
    min-block-size: var(--sw-s-8);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    background: color-mix(in srgb, var(--sw-video-bg) 72%, transparent);
    color: var(--sw-on-video);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
    margin: 0;
    border: 0;
  }
  .vtop .cast-status .low {
    color: var(--sw-warning);
  }

  /* ---- the day timeline (decision 16) ---- */
  .tl {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    block-size: 82px;
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-lg);
    background: var(--sw-surface);
    border: thin solid var(--sw-border);
    box-shadow: var(--sw-shadow-1), inset 0 1px 0 var(--sw-highlight, transparent);
    overflow: hidden;
  }
  .tl sw-timeline {
    flex: 1;
    min-inline-size: 0;
  }
  .tl .now {
    flex: none;
    font-variant-numeric: tabular-nums;
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    font-size: var(--sw-fs-lg);
  }
  .tl .livemark {
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    padding: var(--sw-s-1) var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    border: thin solid var(--sw-border);
    background: var(--sw-surface);
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
  }
  .tl .livemark i {
    inline-size: var(--sw-s-2);
    block-size: var(--sw-s-2);
    border-radius: 50%;
    background: var(--sw-live);
  }
  .tl .livemark[data-off] i {
    background: var(--sw-offline);
  }
  .tl .tlnote {
    flex: 1;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  @media (max-width: 767px) {
    .tl {
      gap: var(--sw-s-2);
      padding-inline: var(--sw-s-2);
    }
    /* a phone: the timeline's own cursor already carries the hour; the room goes to the day */
    .tl .now {
      display: none;
    }
  }

  /* ---- beside the picture: the camera's events (a large screen) and its neighbours ---- */
  sw-card.side {
    flex: none;
    box-sizing: border-box;
    inline-size: 300px;
    overflow: hidden;
  }
  .sidein {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    block-size: 100%;
    min-block-size: 0;
    overflow: hidden;
  }
  .sidehead {
    flex: none;
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--sw-s-2);
    min-block-size: 26px;
  }
  .sidehead h2 {
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading);
    letter-spacing: -0.01em;
    white-space: nowrap;
  }
  .sidehead .hnote {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-2);
    font-variant-numeric: tabular-nums;
  }
  .evlist {
    flex: none;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-1);
  }
  .evrow {
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    box-sizing: border-box;
    block-size: 56px;
    padding: var(--sw-s-1);
    border: 0;
    border-radius: var(--sw-r-md);
    background: transparent;
    font: inherit;
    color: inherit;
    cursor: pointer;
    text-align: start;
    -webkit-tap-highlight-color: transparent;
    transition: background-color var(--sw-t-fast) var(--sw-ease);
  }
  @media (hover: hover) and (pointer: fine) {
    .evrow:hover {
      background: var(--sw-surface-2);
    }
  }
  /* step 4: a pressed row answers at once (a finger has no hover) */
  .evrow:active {
    background: var(--sw-surface-3);
  }
  .evrow:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  .evrow img,
  .evrow .noimg {
    flex: none;
    inline-size: calc(var(--sw-s-10) * 1.8);
    aspect-ratio: 16 / 9;
    object-fit: cover;
    border-radius: var(--sw-r-sm);
    background: var(--sw-surface-3);
  }
  .evrow > span {
    min-inline-size: 0;
    flex: 1;
  }
  .evrow .n {
    display: block;
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .evrow .k {
    display: block;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    font-variant-numeric: tabular-nums;
  }
  .evnone {
    flex: none;
    display: grid;
    align-content: center;
    box-sizing: border-box;
    min-block-size: 56px;
    padding: var(--sw-s-1);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  a.all {
    flex: none;
    display: grid;
    place-items: center;
    box-sizing: border-box;
    min-block-size: var(--sw-s-10);
    padding: 0 var(--sw-s-3);
    border-radius: var(--sw-r-pill);
    border: thin solid var(--sw-border);
    color: var(--sw-accent-text);
    text-decoration: none;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-medium);
  }
  a.all:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  /* decision 17: the place kept for moving the camera - drawn only on a camera that can move, nothing to press until it is approved */
  .ptzpad {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--sw-s-3);
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-2);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    line-height: 1.35;
  }
  .ptzpad .ring {
    flex: none;
    display: grid;
    place-items: center;
    inline-size: var(--sw-s-10);
    block-size: var(--sw-s-10);
    border-radius: 50%;
    border: thin dashed var(--sw-border-strong);
    color: var(--sw-text-3);
  }
  .ptzpad b {
    display: block;
    color: var(--sw-heading);
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
  }
  /* the neighbours: tiles that fill their cells (the wall's tile, no label row) */
  .strip {
    flex: none;
    inline-size: 208px;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    overflow: hidden;
  }
  .cells {
    display: grid;
    gap: var(--sw-s-2);
    grid-template-columns: repeat(var(--c), minmax(0, 1fr));
    grid-template-rows: repeat(var(--r), minmax(0, 1fr));
    min-block-size: 0;
  }
  .strip .cells,
  .cmain > .cells {
    flex: 1;
  }
  .tw {
    position: relative;
    min-inline-size: 0;
    min-block-size: 0;
    border-radius: var(--sw-r-md);
  }
  .tw sw-camera-tile {
    position: absolute;
    inset: 0;
    aspect-ratio: auto;
    inline-size: 100%;
    block-size: 100%;
  }
  .beside-phone {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-2);
    min-block-size: 0;
    overflow: hidden;
  }
  .beside-phone .cells {
    flex: 1;
  }

  /* ---- "עוד" (inside sw-player-pop: a card beside the key, a sheet on a phone) ---- */
  .menu {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-1);
    font-size: var(--sw-fs-sm);
    color: var(--sw-text);
  }
  .mrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-3);
    min-block-size: var(--sw-s-10);
  }
  .mrow > span:first-child {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
    color: var(--sw-heading);
    font-weight: var(--sw-fw-medium);
    white-space: nowrap;
  }
  .mrow[data-awake]:not([data-awake='on']) > span:first-child {
    color: var(--sw-text-2);
  }
  .menu hr {
    border: 0;
    border-block-start: thin solid var(--sw-border);
    margin: var(--sw-s-1) 0;
    inline-size: 100%;
  }
  /* a separator with nothing under it (no technical note to show) is not drawn */
  .menu hr:last-child {
    display: none;
  }
  .menu button.mrow {
    border: 0;
    background: transparent;
    font: inherit;
    color: inherit;
    cursor: pointer;
    padding: 0 var(--sw-s-2);
    margin-inline: calc(var(--sw-s-2) * -1);
    border-radius: var(--sw-r-md);
    text-align: start;
    -webkit-tap-highlight-color: transparent;
  }
  @media (hover: hover) and (pointer: fine) {
    .menu button.mrow:hover {
      background: var(--sw-surface-2);
    }
  }
  .menu button.mrow:active {
    background: var(--sw-surface-3);
  }
  .menu button.mrow:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: var(--sw-focus-offset);
  }
  .menu .note {
    margin: 0;
    padding-block-start: var(--sw-s-1);
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    line-height: 1.45;
  }
  .menu .note + .note {
    padding-block-start: 0;
  }

  /* ---- the settings drawer (decision 13) ---- */
  sw-drawer::part(body) {
    padding-block-start: var(--sw-s-2);
  }
  .facts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--sw-s-2);
    margin: 0 0 var(--sw-s-2);
  }
  .facts > div {
    min-inline-size: 0;
    padding: var(--sw-s-2) var(--sw-s-3);
    border-radius: var(--sw-r-md);
    background: var(--sw-surface-2);
  }
  /* step 4 (the design pass): the older two-column rows' rule (live-camera-css.ts "dt, dd": a 40 px box with its own fill and
     one-sided corners) reached these tiles - in the dark scheme each tile showed two lighter boxes with odd corners */
  .facts dt,
  .facts dd {
    display: block;
    min-block-size: 0;
    background: none;
    border-radius: 0;
    text-align: start;
  }
  .facts dt {
    display: block;
    margin: 0;
    padding: 0;
    color: var(--sw-text-2);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-regular);
  }
  .facts dd {
    margin: 0;
    padding: 0;
    color: var(--sw-heading);
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    overflow-wrap: anywhere;
  }
  .namerow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sw-s-2);
    margin-block-end: var(--sw-s-2);
  }
  .namerow .nm {
    min-inline-size: 0;
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading);
    overflow-wrap: anywhere;
  }
  /* CAMWALL-FOLLOWUP-2631: the camera's room - the word, the room dropdown in the rest of the row; a failed save's reason under it. While
     a choice is being saved the control is dimmed and takes no second press (the new room is already shown). */
  .roomrow {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    column-gap: var(--sw-s-3);
    row-gap: var(--sw-s-1);
    margin-block-end: var(--sw-s-2);
  }
  .roomrow .rl,
  .roomrow .rv {
    color: var(--sw-text-2);
    font-size: var(--sw-fs-sm);
  }
  .roomrow[aria-busy='true'] sw-dropdown {
    opacity: 0.6;
    pointer-events: none;
  }
  .roomrow .rmsg {
    grid-column: 1 / -1;
    color: var(--sw-danger-text);
    font-size: var(--sw-fs-xs);
    line-height: 1.45;
  }
  /* inside the drawer the settings rows are the drawer's own list: no outer card, no outer toggle */
  .dbody {
    display: flex;
    flex-direction: column;
  }
  .dbody > .acc:first-of-type {
    border-block-start: 0;
  }
`,sa=768;function aa(e){return e<sa?"phone":e>=Os?"wide":"laptop"}function K(e,t){const s=Math.max(0,Math.floor(Math.min(e,t*16/9)));return{w:s,h:Math.floor(s*9/16)}}const ae=e=>e.room_id||e.area_id||"";function ia(e,t,s=[]){const i=new Map(s.map((w,g)=>[w,g])),o=(w,g)=>i.get(w.id)??s.length+g,n=e.map((w,g)=>({c:w,i:g})).filter(w=>w.c.id!==t.id).sort((w,g)=>o(w.c,w.i)-o(g.c,g.i)).map(w=>w.c),d=new Set(t.floor_ids??[]),c=ae(t),h=w=>!!c&&ae(w)===c,f=w=>(w.floor_ids??[]).some(g=>d.has(g));return[...n.filter(h),...n.filter(w=>!h(w)&&f(w)),...n.filter(w=>!h(w)&&!f(w))]}function oa(e,t){const s=new Set(t.floor_ids??[]),i=ae(t);return i&&e.some(o=>o.id!==t.id&&ae(o)===i)?"area":e.some(o=>o.id!==t.id&&(o.floor_ids??[]).some(n=>s.has(n)))?"floor":"other"}function D(e,t,s){const i=new Set(t.map(c=>c.id)),o=e?e.ids.filter(c=>i.has(c)):[],n=o.includes(s)?o:t.map(c=>c.id),d=ys(n,s);return d&&d.total>1?d:null}function ra(e,t){return e==="PageDown"?1:e==="PageUp"?-1:e==="ArrowLeft"?t?1:-1:e==="ArrowRight"?t?-1:1:0}const na=new Set(["input","select","textarea","sw-dialog","sw-player-pop","sw-drawer","sw-segmented","sw-timeline","sw-dropdown","sw-cast-picker","video"]),la=new Set(["listbox","radiogroup","slider","tablist","menu","dialog","grid","tree"]);function ca(e){return e.editable||na.has(e.tag.toLowerCase())||!!e.role&&la.has(e.role)}function da(e,t){return e&&e.ids.includes(t)&&/^#\/(live|explore)\//.test(e.href)?{href:e.href.slice(1),label:e.label}:{href:"/live/wall",label:""}}function ha(e,t,s,i=1440){const o=[];for(const n of e){const d=new Date(n.start_at),c=new Date(n.end_at);if(!Number.isFinite(d.getTime())||!Number.isFinite(c.getTime())||c<=d)continue;const h=G(d,s)===t,f=G(c,s)===t;if(!h&&!f&&!(G(d,s)<t&&G(c,s)>t))continue;const w=h?Es(d,c,s):[[0,f?te(c,s):1440]];for(const[g,S]of w){const $=Math.max(0,g),T=Math.min(S,i,1440);T>$&&o.push({startMin:$,endMin:T,kind:n.kind==="continuous"||n.kind==="unknown"?"continuous":"motion"})}}return o.sort((n,d)=>n.startMin-d.startMin)}function pa(e,t,s){const i=[];for(const o of e){const n=new Date(o.occurred_at);if(!Number.isFinite(n.getTime())||G(n,s)!==t)continue;const d=Math.floor(te(n,s));i.push({id:o.id,minute:d,type:o.type,time:`${String(Math.floor(d/60)).padStart(2,"0")}:${String(d%60).padStart(2,"0")}`})}return i.sort((o,n)=>n.minute-o.minute)}function Be(e,t,s,i,o){const n=o==="hour"?Math.floor(Math.max(0,Math.min(1439,s))/60)*60:Math.max(0,s-.25);return{path:"/investigate/playback",params:{camera:e,t:Ss(t,n,i).toISOString()}}}const v={gap:8,timeline:82,phoneKeys:52,eventRow:60,head:34,link:44,tile:88,sideLaptop:208};function ma(e,t,s){const i=Math.max(0,e-32),o=i-v.head-v.link-2*v.gap,n=Math.max(0,Math.floor(o/v.eventRow)),d=Math.min(t,Math.min(6,n)),c=v.head+Math.max(1,d)*v.eventRow+v.link+2*v.gap,h=i-c-v.head-v.gap,f=Math.max(0,Math.min(Math.ceil(s/2),Math.floor((h+v.gap)/(v.tile+v.gap))));return{eventRows:d,tileRows:f}}function Ie(e,t){const s=e-v.head;return Math.max(0,Math.min(t,Math.floor((s+v.gap)/(104+v.gap))))}const ua=220,ee={w:200,h:104};function fa(e,t,s,i){if(i<=0||e<=0)return null;const o=s?v.timeline+v.gap:0,n=K(Math.max(0,e-v.sideLaptop-12),Math.max(0,t-o));if(t-o-n.h<ua)return null;const d=Math.max(2,Math.floor((e+v.gap)/(ee.w+v.gap))),c=K(e,Math.max(0,t-o-v.head-ee.h-3*v.gap)),h=t-o-c.h-v.head-2*v.gap,f=Math.max(0,Math.min(Math.ceil(i/d),Math.floor((h+v.gap)/(ee.h+v.gap))));return f>0?{cols:d,rows:f}:null}const wa=e=>v.head+v.gap+e*ee.h+(e-1)*v.gap+v.gap;function Pe(e,t,s,i){const o=e-t-v.phoneKeys-(s?v.timeline+v.gap:0)-v.head-3*v.gap;return Math.max(0,Math.min(Math.ceil(i/2),Math.floor((o+v.gap)/(96+v.gap))))}var va=Object.defineProperty,ga=Object.getOwnPropertyDescriptor,u=(e,t,s,i)=>{for(var o=i>1?void 0:i?ga(t,s):t,n=e.length-1,d;n>=0;n--)(d=e[n])&&(o=(i?d(t,s,o):d(o))||o);return i&&o&&va(t,s,o),o};const ba=new RegExp("[\\\\/:*?\\x22<>|]+","g"),Ze="#/system/security/cameras",me=()=>Mt()&&Q(Ze);let m=class extends ie{constructor(){super(...arguments),this.bubbleSkin=new ot(this),this.cameraId="cam-1",this.mapTicket=!1,this.cam=null,this.zones=null,this.zonesBusy=!1,this.zonesError="",this.motionEdit=null,this.motionConfirm=!1,this.motionBusy=!1,this.motionMsg="",this.paintValue=null,this.rec=null,this.osd=null,this.sched=null,this.schedError="",this.schedTab="motion",this.schedEdit=null,this.schedBusy=!1,this.schedMsg="",this.schedConfirm=!1,this.smart=null,this.smartEdit=null,this.smartBusy=!1,this.smartMsg="",this.osdMsg="",this.osdOutcome="",this.renameTo=null,this.renameBusy=!1,this.renameMsg="",this.osdBusy=!1,this.recMinutes=10,this.recBusy=!1,this.recMsg="",this.recTimer=0,this.reboot=null,this.rebootOpen=!1,this.rebootBusy=!1,this.rebootMsg="",this.source=null,this.sourceOpen=!1,this.sourceMsg="",this.camGen=0,this.schedWas=null,this.smartWas=null,this.zoneLayers={motion:!0,privacy:!0,intrusion:!0,lines:!0},this.caps=null,this.capsError="",this.cams=[],this.canConfigure=!1,this.settings=null,this.error="",this.loading=!0,this.profile="main",this.transport="auto",this.playerStatus="",this.playerTransport="",this.posterBust=Date.now(),this.castShown=!1,this.castOpen=!1,this.castNote="",this.castWatch=new Ne(this),this.castNoteTimer=0,this.zoomZ=1,this.pipOn=!1,this.wakePref=Ps(),this.wake=new Ns(typeof navigator>"u"?null:navigator,typeof document>"u"?null:document,()=>this.requestUpdate()),this.phone=new rt(this),this.gear=!1,this.menuOpen=!1,this.menuAnchor=null,this.box={w:0,h:0,fw:0},this.floors=[],this.rooms=[],this.roomInfo=null,this.roomBusy=!1,this.roomMsg="",this.roomReading="",this.day=null,this.nowMs=Date.now(),this.muted=!0,this.snapBusy=!1,this.dayTimer=0,this.frameRaf=0,this.zone=Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC",this.onZoom=e=>{this.zoomZ=e.detail.z},this.measureSoon=()=>{cancelAnimationFrame(this.frameRaf),this.frameRaf=requestAnimationFrame(this.measure)},this.measure=()=>{const e=this.renderRoot.querySelector("[data-fit]");if(!e)return;const t=this.phone.matches?16+this.bottomNavReserve():24,s=Math.max(240,Math.floor(window.innerHeight-e.getBoundingClientRect().top-t)),i=e.querySelector("[data-main]"),o=Math.floor((i??e).clientWidth),n=Math.floor(e.clientWidth);(s!==this.box.h||o!==this.box.w||n!==this.box.fw)&&(this.box={w:o,h:s,fw:n})},this.navSeen=0,this.dayDenied={rec:!1,ev:!1},this.recReadAt=0,this.onStepKey=e=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;const t=ra(e.key,this.rtl);if(!t||this.stepBlocked||e.composedPath().some(i=>i instanceof HTMLElement&&ca({tag:i.localName,role:i.getAttribute("role"),editable:i.isContentEditable})))return;const s=this.stepNow();s&&(e.preventDefault(),this.goCamera(t>0?s.next:s.prev))},this.swipeFrom=null,this.swipePointers=0,this.onSwipeStart=e=>{if(e.pointerType==="mouse")return;this.swipePointers+=1;const t=e.composedPath().some(s=>s instanceof HTMLElement&&(s.localName==="button"||s.localName==="a"||s.classList.contains("vbar")||s.classList.contains("vtop")));this.swipeFrom=this.swipePointers===1&&!t&&!this.stepBlocked?{x:e.clientX,y:e.clientY,id:e.pointerId}:null},this.onSwipeEnd=e=>{if(e.pointerType==="mouse")return;this.swipePointers=Math.max(0,this.swipePointers-1);const t=this.swipeFrom;if(this.swipeFrom=null,!t||t.id!==e.pointerId||this.stepBlocked)return;const s=Rs(e.clientX-t.x,e.clientY-t.y,this.rtl),i=s?this.stepNow():null;i&&this.goCamera(s>0?i.next:i.prev)},this.onSwipeCancel=e=>{e.pointerType!=="mouse"&&(this.swipePointers=Math.max(0,this.swipePointers-1),this.swipeFrom=null)}}resetCameraState(){this.camGen++,window.clearTimeout(this.recTimer),window.clearTimeout(this.castNoteTimer),this.mapTicket=!1,this.zones=null,this.zonesBusy=!1,this.zonesError="",this.motionEdit=null,this.motionConfirm=!1,this.motionBusy=!1,this.motionMsg="",this.paintValue=null,this.rec=null,this.recBusy=!1,this.recMsg="",this.osd=null,this.osdBusy=!1,this.osdMsg="",this.osdOutcome="",this.sched=null,this.schedError="",this.schedEdit=null,this.schedBusy=!1,this.schedMsg="",this.schedConfirm=!1,this.smart=null,this.smartEdit=null,this.smartBusy=!1,this.smartMsg="",this.renameTo=null,this.renameBusy=!1,this.renameMsg="",this.reboot=null,this.rebootOpen=!1,this.rebootBusy=!1,this.rebootMsg="",this.source=null,this.sourceOpen=!1,this.sourceMsg="",this.roomInfo=null,this.roomBusy=!1,this.roomMsg="",this.roomReading="",this.caps=null,this.capsError="",this.castShown=!1,this.castOpen=!1,this.castNote="",this.playerStatus="",this.playerTransport="",this.zoomZ=1,this.pipOn=!1,this.menuOpen=!1,this.day=null,this.muted=!0,this.snapBusy=!1,x()&&(this.loading=!0)}draftTarget(e){const t=this.cam;return t&&t.id===e&&e===this.cameraId?t:null}async loadSource(){if(!this.cam||!x()||!De("system.configure")||!Q("#/system/security/nvr")){this.source=null;return}const e=this.camGen;try{const t=await Wt(this.cam.id);e===this.camGen&&(this.source=t)}catch{e===this.camGen&&(this.source=null)}}renderSource(e){if(!this.source)return l;const t=qt(this.source);return r`<div class="note" style="margin-block-start:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-camera-source=${this.source.mode}>
      <span>${Ft(this.source,e)}</span>
      ${t?r`<span data-camera-source-health=${t.tone} style=${t.tone==="bad"?"color:var(--sw-danger-text, var(--sw-danger))":t.tone==="ok"?"color:var(--sw-success-text, var(--sw-success))":""}>${t.text}</span>`:l}
      <sw-button size="sm" variant="ghost" icon="edit" data-camera-source-open @click=${()=>{this.sourceMsg="",this.sourceOpen=!0}}>${M("change")}</sw-button>
      ${this.sourceMsg?r`<span role="status" data-camera-source-msg>${this.sourceMsg}</span>`:l}
    </div>
    <camera-source-dialog mode="edit" .open=${this.sourceOpen} camera-id=${e.id} camera-name=${e.name} @close=${()=>this.sourceOpen=!1}
      @saved=${()=>{this.sourceMsg=M("saved"),this.loadSource(),this.posterBust=Date.now(),this.player?.reconnect()}}></camera-source-dialog>`}async loadSchedules(){if(!this.cam||!x())return;if(!me()){this.sched=null,this.smart=null,this.schedError=a("לוחות הזמנים וחוקי ה־smart של המקליט נקראים עם הרשאת ניהול מקליט.");return}const e=this.camGen,t=this.cam.id;try{const s=await Zt(t);if(e!==this.camGen)return;this.sched=s,this.schedError="",!this.sched.arming[this.schedTab]&&this.schedTab!=="record"&&(this.schedTab=Object.keys(this.sched.arming)[0]??"record")}catch(s){if(e!==this.camGen)return;this.schedError=k(s)}try{const s=await Vt(t);e===this.camGen&&(this.smart=s)}catch{e===this.camGen&&(this.smart=null)}}startSchedEdit(){const e=this.sched;if(!e)return;const t=this.schedTab,s=(t==="record"?e.record?.days:e.arming[t])??Array.from({length:7},()=>[]);this.schedMsg="",this.cam&&(this.schedWas=e,this.schedEdit={camId:this.cam.id,kind:t,days:s.map(i=>i.map(o=>({...o}))),schedule_enabled:e.record?.schedule_enabled??null,enabled:e.record?.enabled})}schedDiff(){const e=this.schedEdit,t=this.sched;if(!e||!t)return 0;const s=(e.kind==="record"?t.record?.days:t.arming[e.kind])??[],i=o=>o.map(n=>n.map(d=>`${d.begin}-${d.end}-${d.mode??""}`).join(",")).join("|");return i(s)===i(e.days)?0:1}async saveSched(){const e=this.schedEdit;if(!e||!this.cam||this.schedBusy)return;const t=this.draftTarget(e.camId);if(!t){this.refuseStaleDraft("sched");return}const s=this.camGen;this.schedBusy=!0,this.schedConfirm=!1;const i=this.schedWas?.record;try{const o=e.kind==="record"?await Ht(t.id,{days:e.days,...e.schedule_enabled!==null&&e.schedule_enabled!==i?.schedule_enabled?{schedule_enabled:e.schedule_enabled??void 0}:{},...i?{was:{days:i.days,schedule_enabled:i.schedule_enabled}}:{}}):await Ut(t.id,e.kind,e.days,this.schedWas?.arming[e.kind]??Array.from({length:7},()=>[]));if(s!==this.camGen)return;this.schedMsg=o.status==="unchanged"?a("המקליט כבר היה במצב הזה — לא נכתב דבר."):a("הלוח נכתב למקליט ונרשם (ניתן להחזרה מרשימת השינויים בהגדרות ‹ חיבורים)."),this.schedEdit=null,await this.loadSchedules()}catch(o){if(s!==this.camGen)return;this.schedMsg=k(o),o instanceof q&&o.code==="changed_meanwhile"&&(this.schedEdit=null,await this.loadSchedules())}finally{s===this.camGen&&(this.schedBusy=!1)}}refuseStaleDraft(e){const t=a("העריכה נפתחה למצלמה אחרת ולכן לא נכתבה למקליט. פתח את העריכה מחדש במצלמה הזו.");e==="motion"?(this.motionEdit=null,this.motionConfirm=!1,this.motionMsg=t):e==="sched"?(this.schedEdit=null,this.schedConfirm=!1,this.schedMsg=t):(this.smartEdit=null,this.smartMsg=t)}renderSchedules(){const e=this.sched;if(this.schedError&&!e)return r`<div class="note">${this.schedError}</div>`;if(!e)return r`<div class="note">${a("קורא לוחות מהמקליט…")}</div>`;const t=[{id:"motion",label:a("זיהוי תנועה"),ok:!!e.arming.motion},{id:"line",label:a("חציית קו"),ok:!!e.arming.line},{id:"field",label:a("פריצה לאזור"),ok:!!e.arming.field},{id:"record",label:a("לוח הקלטה"),ok:!!e.record}],s=this.schedTab,i=this.schedEdit?.kind===s?this.schedEdit:null,o=i?i.days:s==="record"?e.record?.days:e.arming[s],n=[{id:"CMR",label:a("רציף"),color:"var(--sw-recorded)"},{id:"MOTION",label:a("תנועה"),color:"var(--sw-purple)"},{id:"EDR",label:a("אירוע"),color:"var(--sw-warning)"},{id:"ALARM",label:a("אזעקה"),color:"var(--sw-danger)"}],d=s==="record"?e.can.schedule:e.can.events,c=t.find(h=>h.id===s)?.label??"";return r`<div class="note">${a("{n} לוחות בכרטיס הזה, כולל",{n:t.length})} <strong>${a("לוח הקלטה")}</strong> ${a("(מתי הערוץ מקליט בפועל) — לא רק לוחות הזיהוי.")}</div>
      <div class="legend" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-block-end:8px" data-schedules-tabs>
        ${t.map(h=>r`<sw-chip ?selected=${s===h.id} ?disabled=${!h.ok} data-sched-tab=${h.id} title=${h.ok?"":e.unsupported[h.id]??a("לא נתמך בערוץ זה")} @click=${()=>{h.ok&&(this.schedTab=h.id,this.schedEdit=null)}}>${h.label}${h.ok?"":` · ${a("לא זמין")}`}</sw-chip>`)}
        <span class="grow"></span>
        ${d&&!i?r`<sw-button size="sm" icon="edit" data-sched-edit @click=${()=>this.startSchedEdit()}>${a("עריכה")}</sw-button>`:l}
      </div>
      ${o?r`<sw-week-grid data-week-grid .days=${o} .modes=${s==="record"?n:[{id:"on",label:a("פעיל"),color:"var(--sw-accent)"}]} ?editable=${!!i}
            @change=${h=>{this.schedEdit&&(this.schedEdit={...this.schedEdit,days:h.detail.days})}}></sw-week-grid>`:r`<div class="note">${a("הלוח הזה לא נקרא מהמקליט")}${e.unsupported[s]?` (${e.unsupported[s]})`:""}.</div>`}
      ${s==="record"&&e.record?r`<div class="note" style="margin-block-start:6px">${a("ברירת מחדל: {mode}",{mode:e.record.default_mode??"—"})} · ${a("לפני אירוע {n} שנ׳",{n:e.record.pre_record_s??"—"})} · ${a("אחרי {n} שנ׳",{n:e.record.post_record_s??"—"})} · ${a("הקלטה {state}",{state:e.record.enabled?a("פעילה"):a("כבויה")})} · ${a("לוח {state}",{state:e.record.schedule_enabled===!1?a("כבוי (מקליט לפי ברירת המחדל)"):a("פעיל")})}
            ${i?r`<label style="display:inline-flex;gap:4px;align-items:center;margin-inline-start:8px"><sw-toggle size="sm" labelHidden in-label label=${a("לוח פעיל")} data-sched-enabled .checked=${i.schedule_enabled!==!1} @change=${h=>this.schedEdit={...i,schedule_enabled:B(h)}}></sw-toggle> ${a("לוח פעיל")}</label>`:l}</div>`:l}
      ${i?r`<div class="legend" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-block-start:8px" data-sched-editor>
            <span class="note">${s==="record"?a("צבע = מצב הקלטה לשעה זו; תא ריק = אין הקלטה בשעה זו. טעות כאן = שעות בלי הקלטה, לכן יש אישור והחזר."):a("תא צבוע = הזיהוי פעיל בשעה זו; כיבוי כל היום = בלי התראות מהערוץ בזמן הזה.")}</span>
            <span class="grow"></span>
            <sw-button variant="primary" size="sm" icon="check" ?disabled=${this.schedBusy||!this.schedDiff()&&(s!=="record"||i.schedule_enabled===(e.record?.schedule_enabled??null))} data-sched-save @click=${()=>this.schedConfirm=!0}>${a("שמור למקליט")}</sw-button>
            <sw-button size="sm" variant="ghost" icon="close" ?disabled=${this.schedBusy} data-sched-cancel @click=${()=>this.schedEdit=null}>${a("ביטול")}</sw-button>
          </div>`:l}
      ${this.schedConfirm&&i?r`<sw-dialog open heading=${a("כתיבה למקליט: {label}",{label:c})} subheading=${`${this.cam?.name??""} · ${a("ערוץ {n}",{n:e.channel})}`} data-sched-confirm @close=${()=>this.schedConfirm=!1}>
            <div style="font-size:var(--sw-fs-sm);line-height:1.6">
              <div>${a("{n} טווחים בשבוע",{n:i.days.map(h=>h.length).reduce((h,f)=>h+f,0)})}${s==="record"?` · ${a("{cmr} רציף, {motion} תנועה, {edr} אירוע",{cmr:i.days.flat().filter(h=>h.mode==="CMR").length,motion:i.days.flat().filter(h=>h.mode==="MOTION").length,edr:i.days.flat().filter(h=>h.mode==="EDR").length})}`:""}.</div>
              <div style="margin-block-start:6px;color:var(--sw-text-3)">${a("המסמך לפני ואחרי נשמר, השינוי נרשם באודיט וניתן להחזרה בלחיצה.")}</div>
            </div>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.schedBusy} data-sched-confirm-run @click=${()=>this.saveSched()}>${this.schedBusy?a("כותב…"):a("כתוב למקליט")}</sw-button><sw-button variant="ghost" @click=${()=>this.schedConfirm=!1}>${a("ביטול")}</sw-button></div>
          </sw-dialog>`:l}
      ${this.schedMsg?r`<div class="note" data-sched-msg>${this.schedMsg}</div>`:l}`}startSmartEdit(){const e=this.smart;if(!e||!this.cam)return;this.smartWas=e;const t=this.cam.id;this.smartMsg="";const s=e.line?{enabled:e.line.enabled,lines:e.line.lines.map(o=>({...o,points:o.points.map(n=>[...n])}))}:null,i=e.field?{enabled:e.field.enabled,regions:e.field.regions.map(o=>({...o,points:o.points.map(n=>[...n])}))}:null;this.smartEdit={camId:t,line:s,field:i,tool:s?{type:"line",id:s.lines[0]?.id??1}:{type:"field",id:i?.regions[0]?.id??1}}}smartClick(e){const t=this.smartEdit;if(!t)return;const i=e.currentTarget.getBoundingClientRect(),o=Math.round(Math.max(0,Math.min(1e3,(e.clientX-i.left)/i.width*1e3))),n=Math.round(Math.max(0,Math.min(1e3,(e.clientY-i.top)/i.height*1e3)));if(t.tool.type==="line"&&t.line){const d=t.line.lines.map(c=>{if(c.id!==t.tool.id)return c;const f=[...c.points.length>=2&&!(c.points[0][0]===0&&c.points[0][1]===1e3&&c.points[1][0]===0&&c.points[1][1]===1e3)&&c.points.length!==1?[]:c.points.filter(w=>!(w[0]===0&&w[1]===1e3)),[o,n]].slice(-2);return{...c,points:f,enabled:f.length===2?!0:c.enabled}});this.smartEdit={...t,line:{...t.line,lines:d}}}else if(t.tool.type==="field"&&t.field){const d=t.field.regions.map(c=>c.id===t.tool.id&&c.points.length<10?{...c,points:[...c.points,[o,n]]}:c);this.smartEdit={...t,field:{...t.field,regions:d}}}}async saveSmart(){const e=this.smartEdit;if(!e||!this.cam||this.smartBusy)return;const t=this.draftTarget(e.camId);if(!t){this.refuseStaleDraft("smart");return}const s=this.camGen;this.smartBusy=!0;try{const i={};e.line&&(i.line={enabled:e.line.enabled,lines:e.line.lines.filter(c=>c.points.length===2)}),e.field&&(i.field={enabled:e.field.enabled,regions:e.field.regions.filter(c=>c.points.length===0||c.points.length>=4)}),this.smartWas&&(i.was={line:this.smartWas.line,field:this.smartWas.field});const o=await Yt(t.id,i);if(s!==this.camGen)return;const n=Object.values(o).map(c=>c.status),d=Object.values(o).some(c=>c.enable_refused);this.smartMsg=n.every(c=>c==="unchanged")?a("המקליט כבר היה במצב הזה — לא נכתב דבר."):d?a("הצורות והפרמטרים נכתבו למקליט ונרשמו, אבל המקליט סירב להפעיל את הכלל דרך ה־ISAPI (invalidOperation). בקושחה הזו ההפעלה נעשית בממשק המקליט / המצלמה (משאב VCA של המצלמה); אחרי ההפעלה שם התצוגה כאן תתעדכן."):a('הכללים נכתבו למקליט ונרשמו (ניתנים להחזרה). התראות "אדם" / "רכב" מגיעות רק כשהערוץ מודיע ל־Arx (הגדרות ‹ חיבורים ‹ התראות מהמקליט).'),this.smartEdit=null,await Promise.all([this.loadSchedules(),this.loadZones(!0)])}catch(i){if(s!==this.camGen)return;this.smartMsg=k(i),i instanceof q&&i.code==="changed_meanwhile"&&(this.smartEdit=null,await this.loadSchedules())}finally{s===this.camGen&&(this.smartBusy=!1)}}renderSmartOverlay(){const e=this.smartEdit;if(!e)return l;const t=(s,i)=>e.tool.type===s&&e.tool.id===i;return R`
      ${e.field?e.field.regions.filter(s=>s.points.length>=1).map(s=>R`<polygon points=${s.points.map(i=>i.join(",")).join(" ")} class="field" style=${t("field",s.id)?"stroke:var(--sw-on-video);stroke-width:6":""}></polygon>${s.points.map(i=>R`<circle class="handle field" cx=${i[0]} cy=${i[1]} r="9"></circle>`)}`):l}
      ${e.line?e.line.lines.filter(s=>s.points.length>=1&&!(s.points[0][0]===0&&s.points[0][1]===1e3)).map(s=>R`<polyline points=${s.points.map(i=>i.join(",")).join(" ")} class="line ${s.enabled?"":"off"}" style=${t("line",s.id)?"stroke:var(--sw-on-video)":""}></polyline>${s.points.map(i=>R`<circle class="handle line" cx=${i[0]} cy=${i[1]} r="9"></circle>`)}`):l}
    `}renderSmartEditor(){const e=this.smartEdit,t=s=>({any:a("שני הכיוונים"),"left-right":a("משמאל לימין"),"right-left":a("מימין לשמאל")})[s]??s;return r`<div class="legend" data-smart-editor style="display:grid;gap:8px;margin-block-start:8px">
      <div class="note">${a("בחר כלל ולחץ על התמונה כדי לצייר: קו =")} <strong>${a("שתי")}</strong> ${a("לחיצות (התחלה וסוף — לחיצה נוספת מזיזה את הסוף); אזור פריצה =")} <strong>${a("4 עד 10")}</strong> ${a('לחיצות (נקודה לכל פינה), ואז ישר "שמור למקליט" למטה — אין צורך לסגור את הצורה. "אדם" / "רכב" = סינון אזעקות שווא (רק מטרה מסוג זה מפעילה).')}</div>
      ${e.line?r`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-smart-lines>
          <label class="note" style="display:inline-flex;align-items:center;gap:4px"><sw-toggle size="sm" labelHidden in-label label=${a("חציית קו פעילה")} data-smart-line-enabled .checked=${e.line.enabled} @change=${s=>this.smartEdit={...e,line:{...e.line,enabled:B(s)}}}></sw-toggle> ${a("חציית קו פעילה")}</label>
          ${e.line.lines.map(s=>r`<span style="display:inline-flex;gap:6px;align-items:center;border:1px solid var(--sw-border);border-radius:var(--sw-r-sm);padding:4px 8px" data-smart-line=${s.id}>
            <sw-chip ?selected=${e.tool.type==="line"&&e.tool.id===s.id} data-smart-pick-line=${s.id} @click=${()=>this.smartEdit={...e,tool:{type:"line",id:s.id}}}>${a("קו {id}",{id:s.id})}${s.points.length===2&&!(s.points[0][0]===0&&s.points[0][1]===1e3)?"":` · ${a("לא מצויר")}`}</sw-chip>
            <label class="note"><sw-toggle size="sm" labelHidden in-label label=${a("פעיל")} .checked=${s.enabled} @change=${i=>this.smartEdit={...e,line:{...e.line,lines:e.line.lines.map(o=>o.id===s.id?{...o,enabled:B(i)}:o)}}}></sw-toggle> ${a("פעיל")}</label>
            <select class="note" aria-label=${a("כיוון")} .value=${s.direction} @change=${i=>this.smartEdit={...e,line:{...e.line,lines:e.line.lines.map(o=>o.id===s.id?{...o,direction:i.target.value}:o)}}}>${["any","left-right","right-left"].map(i=>r`<option value=${i} ?selected=${i===s.direction}>${t(i)}</option>`)}</select>
            <label class="note">${a("רגישות")} <input type="range" min="1" max="100" .value=${String(s.sensitivity)} @input=${i=>this.smartEdit={...e,line:{...e.line,lines:e.line.lines.map(o=>o.id===s.id?{...o,sensitivity:Number(i.target.value)}:o)}}} /> ${s.sensitivity}</label>
            <label class="note"><input type="checkbox" .checked=${s.human} @change=${i=>this.smartEdit={...e,line:{...e.line,lines:e.line.lines.map(o=>o.id===s.id?{...o,human:i.target.checked}:o)}}} /> ${a("אדם")}</label>
            <label class="note"><input type="checkbox" .checked=${s.vehicle} @change=${i=>this.smartEdit={...e,line:{...e.line,lines:e.line.lines.map(o=>o.id===s.id?{...o,vehicle:i.target.checked}:o)}}} /> ${a("רכב")}</label>
          </span>`)}
        </div>`:l}
      ${e.field?r`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-smart-regions>
          <label class="note" style="display:inline-flex;align-items:center;gap:4px"><sw-toggle size="sm" labelHidden in-label label=${a("פריצה לאזור פעילה")} data-smart-field-enabled .checked=${e.field.enabled} @change=${s=>this.smartEdit={...e,field:{...e.field,enabled:B(s)}}}></sw-toggle> ${a("פריצה לאזור פעילה")}</label>
          ${e.field.regions.map(s=>r`<span style="display:inline-flex;gap:6px;align-items:center;border:1px solid var(--sw-border);border-radius:var(--sw-r-sm);padding:4px 8px" data-smart-region=${s.id}>
            <sw-chip ?selected=${e.tool.type==="field"&&e.tool.id===s.id} data-smart-pick-region=${s.id} @click=${()=>this.smartEdit={...e,tool:{type:"field",id:s.id}}}>${a("אזור {id}",{id:s.id})} · ${a("{n} נק׳",{n:s.points.length})}</sw-chip>
            <sw-button size="sm" variant="ghost" data-smart-region-clear=${s.id} @click=${()=>this.smartEdit={...e,field:{...e.field,regions:e.field.regions.map(i=>i.id===s.id?{...i,points:[]}:i)}}}>${a("נקה")}</sw-button>
            <label class="note">${a("רגישות")} <input type="range" min="1" max="100" .value=${String(s.sensitivity)} @input=${i=>this.smartEdit={...e,field:{...e.field,regions:e.field.regions.map(o=>o.id===s.id?{...o,sensitivity:Number(i.target.value)}:o)}}} /> ${s.sensitivity}</label>
            <label class="note"><input type="checkbox" .checked=${s.human} @change=${i=>this.smartEdit={...e,field:{...e.field,regions:e.field.regions.map(o=>o.id===s.id?{...o,human:i.target.checked}:o)}}} /> ${a("אדם")}</label>
            <label class="note"><input type="checkbox" .checked=${s.vehicle} @change=${i=>this.smartEdit={...e,field:{...e.field,regions:e.field.regions.map(o=>o.id===s.id?{...o,vehicle:i.target.checked}:o)}}} /> ${a("רכב")}</label>
          </span>`)}
        </div>`:l}
      <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
        <span class="grow"></span>
        <sw-button variant="primary" size="sm" icon="check" ?disabled=${this.smartBusy} data-smart-save @click=${()=>this.saveSmart()}>${this.smartBusy?a("כותב…"):a("שמור למקליט")}</sw-button>
        <sw-button size="sm" variant="ghost" icon="close" ?disabled=${this.smartBusy} data-smart-cancel @click=${()=>this.smartEdit=null}>${a("ביטול")}</sw-button>
      </div>
    </div>`}async saveRename(){if(this.renameTo===null||!this.cam||this.renameBusy||this.cam.id!==this.cameraId)return;const e=this.camGen;this.renameBusy=!0,this.renameMsg="";try{const t=await is(this.cam.id,{alias:this.renameTo.trim()});if(e!==this.camGen||!this.cam)return;this.cam={...this.cam,...t},this.cams=this.cams.map(s=>s.id===t.id?{...s,...t}:s),this.renameTo=null,this.loadOsd()}catch(t){e===this.camGen&&(this.renameMsg=k(t))}finally{e===this.camGen&&(this.renameBusy=!1)}}renderRename(){return this.renameTo===null?l:r`<sw-dialog open heading=${a("שינוי שם המצלמה")} subheading=${a("השם במערכת (בקיר, במפה, באירועים). השם במקליט לא משתנה, אלא אם כותבים אותו מסעיף ה־OSD למטה.")} data-rename-dialog @close=${()=>this.renameTo=null}>
      <sw-field label=${a("שם")}><input data-rename-input maxlength="80" .value=${this.renameTo} placeholder=${this.cam?.name_source??""} @input=${e=>this.renameTo=e.target.value} @keydown=${e=>{e.key==="Enter"&&this.saveRename()}} /></sw-field>
      <div class="note">${a("ריק = השם מהמקליט")}${this.cam?.name_source?` („${this.cam.name_source}“)`:""}.</div>
      ${this.renameMsg?r`<div class="note" style="color:var(--sw-danger)">${this.renameMsg}</div>`:l}
      <div slot="footer"><sw-button variant="primary" icon="check" ?disabled=${this.renameBusy} data-rename-save @click=${()=>this.saveRename()}>${a("שמור")}</sw-button><sw-button variant="ghost" @click=${()=>this.renameTo=null}>${a("ביטול")}</sw-button></div>
    </sw-dialog>`}async loadRoom(e=!1){const t=this.cam;if(!t||!x()||!this.canConfigure||!e&&(this.roomInfo?.camera_id===t.id||this.roomReading===t.id))return;const s=this.camGen;this.roomReading=t.id;try{const i=await os(t.id);if(s!==this.camGen)return;this.roomInfo=i,e||(this.roomMsg="")}catch(i){s===this.camGen&&(this.roomMsg=k(i))}finally{s===this.camGen&&(this.roomReading="")}}setListedRoom(e,t){this.cams=this.cams.map(s=>s.id===e?{...s,room_id:t}:s)}async pickRoom(e){const t=this.cam,s=this.roomInfo;if(!t||!s||s.camera_id!==t.id||this.roomBusy||!Vs(s,e)){this.requestUpdate();return}const i=this.camGen,o=this.cams.find(c=>c.id===t.id)?.room_id,n=Us(s,e);this.roomInfo=n,this.setListedRoom(t.id,Re(n)),this.roomBusy=!0,this.roomMsg="";const d=Hs(e);try{const c=d.clear?await rs(t.id):await ns(t.id,d.areaId);if(i!==this.camGen)return;this.roomInfo=c,this.setListedRoom(t.id,Re(c)),this.refreshList(i)}catch(c){if(i!==this.camGen)return;this.roomInfo=s,this.setListedRoom(t.id,o),this.roomMsg=k(c),c instanceof q&&c.body?.code==="area_unknown"&&this.loadRoom(!0)}finally{i===this.camGen&&(this.roomBusy=!1)}}async refreshList(e){try{const t=await we();if(e!==this.camGen)return;this.cams=t.cameras,this.floors=t.floors??[],this.rooms=t.rooms??[]}catch{}}renderRoom(e,t){if(!this.canConfigure)return l;const s=this.roomInfo?.camera_id===e.id?this.roomInfo:null,i=new Set(this.rooms.filter(n=>n.floor_id&&(e.floor_ids??[]).includes(n.floor_id)).map(n=>n.id)),o=s?Ys(s,{floorName:t,here:i,labels:{auto:n=>n?a("אוטומטי ({name})",{name:n}):a("אוטומטי (ללא חדר)"),none:a("ללא חדר"),noFloor:a("ללא קומה")}}):[];return r`<div class="roomrow" data-camera-room aria-busy=${String(this.roomBusy)}>
      <span class="rl" aria-hidden="true">${a("חדר")}</span>
      ${s?r`<sw-dropdown tall block icon="door" label=${a("חדר")} data-camera-room-pick .items=${o} .value=${Ee(Ke(s))}
            @change=${n=>{n.stopPropagation(),this.pickRoom(n.detail.id)}}></sw-dropdown>`:r`<span class="rv" data-camera-room-wait>${this.roomMsg?"—":a("קורא…")}</span>`}
      ${this.roomMsg?r`<div class="rmsg" role="alert" data-camera-room-msg>${this.roomMsg}</div>`:l}
    </div>`}async loadOsd(){if(!this.cam||!x())return;if(!me()){this.osd=null;return}const e=this.camGen;try{const t=await Me(this.cam.id);e===this.camGen&&(this.osd=t)}catch{e===this.camGen&&(this.osd=null)}}async osdAction(e,t){if(this.osdBusy||!this.cam||this.cam.id!==this.cameraId||this.osd?.camera_id!==this.cam.id)return;const s=this.camGen;this.osdBusy=!0,this.osdMsg="",this.osdOutcome="";try{if(await t(),s!==this.camGen)return;this.osdOutcome="ok",this.osdMsg=`${e}: ${a("נכתב למקליט ונרשם.")}`,await this.loadOsd()}catch(i){if(s!==this.camGen)return;const o=!(i instanceof q)||i.body?.details?.outcome==="unknown"||i.body.code.startsWith("http_"),n=await this.rereadOsd(s);if(s!==this.camGen)return;const d=o?a("לא ידוע אם השינוי נכתב למקליט"):k(i);this.osdOutcome=o?"unknown":"refused",this.osdMsg=`${e}: ${d}${n?"":` · ${a("לא ניתן היה לקרוא מחדש את המצב במקליט")}`}`}finally{s===this.camGen&&(this.osdBusy=!1)}}async rereadOsd(e){if(!this.cam)return!1;try{const t=await Me(this.cam.id);return e===this.camGen&&(this.osd=t),!0}catch{return!1}}renderOsd(){const e=this.osd;if(!e||!e.can_write)return l;const t=(e.nvr_name??"")===e.vms_name;return r`<div class="note" style="margin-block-start:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-osd>
      <span>${a("שם במקליט:")} <b data-osd-nvr-name>${e.nvr_name??"—"}</b>${t?` ${a("(זהה לשם ב־Arx)")}`:` · ${a("ב־Arx: {name}",{name:e.vms_name})}`}</span>
      <sw-button size="sm" icon="edit" ?disabled=${this.osdBusy||t} data-osd-write-name @click=${()=>this.osdAction(a("שם הערוץ"),()=>Xt(this.cam.id))}>${a("כתוב את השם מ־Arx למקליט")}</sw-button>
      ${e.channel_name?r`<label style="display:inline-flex;gap:4px;align-items:center"><sw-toggle size="sm" controlled labelHidden in-label label=${a("שם על התמונה")} data-osd-name-enabled .checked=${e.channel_name.enabled} ?disabled=${this.osdBusy} @change=${s=>this.osdAction(a("שם על התמונה"),()=>he(this.cam.id,{name_enabled:B(s)}))}></sw-toggle> ${a("שם על התמונה")}</label>`:l}
      ${e.datetime?r`<label style="display:inline-flex;gap:4px;align-items:center"><sw-toggle size="sm" controlled labelHidden in-label label=${a("חותמת זמן")} data-osd-datetime-enabled .checked=${e.datetime.enabled} ?disabled=${this.osdBusy} @change=${s=>this.osdAction(a("חותמת זמן"),()=>he(this.cam.id,{datetime_enabled:B(s)}))}></sw-toggle> ${a("חותמת זמן")}</label>
        <sw-field><select aria-label=${a("פורמט תאריך")} data-osd-date-style .value=${Ee(e.datetime.date_style)} ?disabled=${this.osdBusy} @change=${s=>this.osdAction(a("פורמט תאריך"),()=>he(this.cam.id,{date_style:s.target.value}))}>${e.date_styles.map(s=>r`<option value=${s} ?selected=${s===e.datetime.date_style}>${s}</option>`)}</select></sw-field>`:l}
      ${this.osdMsg?r`<span data-osd-msg data-osd-outcome=${this.osdOutcome}>${this.osdMsg}</span>`:l}
    </div>`}async loadReboot(){if(!this.cam||!x()||!me()){this.reboot=null;return}const e=this.camGen;try{const t=await Qt(this.cam.id);e===this.camGen&&(this.reboot=t)}catch{e===this.camGen&&(this.reboot=null)}}async runReboot(){if(!this.cam||this.rebootBusy||this.cam.id!==this.cameraId)return;const e=this.camGen;this.rebootBusy=!0,this.rebootMsg="";try{await Jt(this.cam.id),e===this.camGen&&(this.rebootMsg=y("done"))}catch(t){e===this.camGen&&(this.rebootMsg=Zs(t))}finally{e===this.camGen&&(this.rebootBusy=!1,this.rebootOpen=!1,await this.loadReboot())}}renderReboot(){const e=Ks(this.reboot,this.rebootBusy);if(!e.shown||!this.cam)return l;const t=this.cam;return r`<div class="note" style="margin-block-start:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-camera-reboot data-enabled=${e.enabled?"yes":"no"}>
      <span>${y("lead")}</span>
      <sw-button size="sm" variant="danger" icon="refresh" ?disabled=${!e.enabled} title=${e.reason||l} aria-describedby=${e.reason?"camera-reboot-reason":l}
        data-camera-reboot-open @click=${()=>{this.rebootMsg="",this.rebootOpen=!0}}>${this.rebootBusy?y("sending"):y("button")}</sw-button>
      ${e.reason?r`<span class="muted" id="camera-reboot-reason" data-camera-reboot-reason>${e.reason}</span>`:l}
      ${this.rebootMsg?r`<span role="status" data-camera-reboot-msg>${this.rebootMsg}</span>`:l}
    </div>
    ${this.rebootOpen?r`<sw-dialog open heading=${y("dialogTitle")} subheading=${y("dialogSub",{name:t.name,channel:t.channel??"—"})} data-camera-reboot-dialog @close=${()=>this.rebootOpen=!1}>
          <p>${y("dialogText")}</p>
          <div slot="footer"><sw-button variant="danger" ?disabled=${this.rebootBusy} data-camera-reboot-run @click=${()=>void this.runReboot()}>${y("confirm")}</sw-button><sw-button variant="ghost" @click=${()=>this.rebootOpen=!1}>${y("cancel")}</sw-button></div>
        </sw-dialog>`:l}`}async loadRecord(){if(!this.cam||!x()||!Q("#/live"))return;const e=this.camGen;let t;try{t=await es(this.cam.id)}catch{t=null}e===this.camGen&&(this.rec=t,window.clearTimeout(this.recTimer),this.rec?.active&&this.isConnected&&(this.recTimer=window.setTimeout(()=>void this.loadRecord(),15e3)))}async toggleRecord(){if(!this.cam||this.recBusy||this.cam.id!==this.cameraId)return;const e=this.camGen;this.recBusy=!0,this.recMsg="";try{if(this.rec?.active)await ts(this.cam.id),e===this.camGen&&(this.recMsg=a("ההקלטה הידנית נעצרה."));else{const t=await ss(this.cam.id,this.recMinutes);e===this.camGen&&(this.recMsg=a("הקלטה ידנית החלה · תיעצר אוטומטית ב־{time}.",{time:nt(new Date(t.stop_at))}))}e===this.camGen&&await this.loadRecord()}catch(t){e===this.camGen&&(this.recMsg=k(t))}finally{e===this.camGen&&(this.recBusy=!1)}}renderRecord(){const e=this.rec;if(!e||!e.can_write)return l;const t=e.active,s=t?`${Math.floor(t.remaining_s/60)}:${String(t.remaining_s%60).padStart(2,"0")}`:"";return r`<div class="note" style="margin-block-start:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center" data-manual-record data-active=${t?"yes":"no"}>
      ${t?r`<sw-badge kind="live" label=${a("הקלטה ידנית פעילה · נותרו {time}",{time:s})}></sw-badge>
          <sw-button size="sm" variant="danger" icon="close" ?disabled=${this.recBusy} data-record-stop @click=${()=>this.toggleRecord()}>${a("עצור הקלטה")}</sw-button>`:r`<sw-field><select aria-label=${a("משך הקלטה ידנית")} data-record-minutes @change=${i=>this.recMinutes=Number(i.target.value)}>${[5,10,30,60,120].map(i=>r`<option value=${i} ?selected=${i===this.recMinutes}>${a("{n} דק׳",{n:i})}</option>`)}</select></sw-field>
          <sw-button size="sm" variant="primary" icon="live" ?disabled=${this.recBusy||!e.track_id} data-record-start @click=${()=>this.toggleRecord()}>${a("הקלט עכשיו")}</sw-button>
          ${e.track_id?r`<span>${a('הקלטה ידנית במקליט על הזרם הראשי; נעצרת אוטומטית בתום הזמן גם אם המסך נסגר. ההקלטה עצמה מצטרפת להקלטות הרגילות של הערוץ — היא נמצאת לפי הזמן במסך "הקלטות", לא בתגית נפרדת.')}</span>`:r`<span class="warn" data-record-unavailable>${a("אין זרם ראשי זמין למצלמה זו כרגע, אי אפשר להקליט ידנית.")}</span>`}`}
      ${this.recMsg?r`<span data-record-msg>${this.recMsg}</span>`:l}
    </div>`}connectedCallback(){super.connectedCallback(),this.wake.attach(),this.load(),window.addEventListener("resize",this.measureSoon),window.addEventListener("keydown",this.onStepKey),this.frameRo=new ResizeObserver(this.measureSoon),this.dayTimer=window.setInterval(()=>{this.nowMs=Date.now(),this.loadDay()},6e4),this.hasUpdated&&this.rec?.active&&this.loadRecord()}disconnectedCallback(){window.clearTimeout(this.recTimer),window.clearTimeout(this.castNoteTimer),this.recTimer=0,this.castNoteTimer=0,this.wake.detach(),window.removeEventListener("resize",this.measureSoon),window.removeEventListener("keydown",this.onStepKey),this.swipeFrom=null,this.frameRo?.disconnect(),this.frameRo=void 0,cancelAnimationFrame(this.frameRaf),window.clearInterval(this.dayTimer),this.dayTimer=0,super.disconnectedCallback()}willUpdate(e){e.has("cameraId")&&e.get("cameraId")!==void 0&&this.resetCameraState()}updated(e){this.wake.set(this.wakePref&&this.watching()),e.has("cameraId")&&e.get("cameraId")!==void 0&&this.load(),e.has("cam")&&this.cam&&x()&&this.loadSource(),e.has("cam")&&this.cam&&x()&&!this.cam.standalone&&!this.zonesBusy&&(!this.zones||this.zones.camera_id!==this.cam.id)&&(this.loadRecord(),this.loadOsd(),this.loadReboot(),this.loadSchedules(),this.zonesError="",this.loadZones()),e.has("cam")&&this.cam&&x()&&!this.cam.standalone&&(!this.caps||this.caps.camera_id!==this.cam.id)&&this.loadCaps(),e.has("cam")&&this.cam&&this.loadCastTargets(),e.has("cam")&&this.cam&&(!this.day||this.day.camId!==this.cam.id)&&this.loadDay(),(e.has("gear")||e.has("cam")||e.has("canConfigure"))&&this.gear&&this.loadRoom();const t=this.renderRoot.querySelector("sw-page");t&&this.frameRo?.observe(t),this.measureSoon()}async loadZones(e=!1){if(!this.cam)return;const t=this.camGen;this.zonesBusy=!0,this.zonesError="";try{const s=await lt(this.cam.id,e);t===this.camGen&&(this.zones=s)}catch(s){t===this.camGen&&(this.zonesError=k(s))}finally{t===this.camGen&&(this.zonesBusy=!1)}}async loadCaps(e=!1){if(!this.cam)return;const t=this.camGen;this.capsError="";try{const s=await ct(this.cam.id,e);t===this.camGen&&(this.caps=s)}catch(s){t===this.camGen&&(this.capsError=k(s))}}renderCaps(){const e=this.caps;if(this.capsError&&!e)return r`<div class="note" data-caps>${a("יכולות המצלמה לא נקראו מהמקליט: {error}",{error:this.capsError})}</div>`;if(!e)return r`<div class="note" data-caps>${a("קורא יכולות מהמקליט…")}</div>`;const t=e.ptz.state==="supported"?"live":e.ptz.state==="unsupported"?"neutral":"unknown",s=e.ptz.state==="supported"?`${a("PTZ: נתמך")}${e.ptz.preset_count!==null?` · ${e.ptz.preset_count} presets`:""}`:e.ptz.state==="unsupported"?a("PTZ: לא נתמך במצלמה זו"):a("PTZ: לא ידוע"),i=e.audio.state==="available"?"live":e.audio.state==="disabled"?"stale":e.audio.state==="unsupported"?"neutral":"unknown",o=e.audio.state==="available"?`${a("שמע דו־כיווני: ערוץ פעיל")}${e.audio.codec?` (${e.audio.codec})`:""}`:e.audio.state==="disabled"?a("שמע דו־כיווני: ערוץ קיים אך כבוי במכשיר"):e.audio.state==="unsupported"?a("שמע דו־כיווני: אין ערוץ למצלמה זו"):a("שמע דו־כיווני: לא ידוע");return r`<div class="note" style="margin-block-start:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center" data-caps data-ptz=${e.ptz.state} data-audio=${e.audio.state}>
      <sw-badge kind=${t} label=${s} title=${e.ptz.reason??""}></sw-badge>
      <sw-badge kind=${i} label=${o} title=${e.audio.reason??""}></sw-badge>
      <sw-badge kind="neutral" label=${a("זום דיגיטלי: הגדלה בדפדפן בלבד, לא הנעת מצלמה")}></sw-badge>
      ${e.video?.main?r`<sw-badge data-caps-webrtc kind=${e.video.main.webrtc==="ok"?"live":e.video.main.webrtc==="no"?"stale":"unknown"} label=${`${a("זרם ראשי {codec}",{codec:e.video.main.codec??"?"})}: ${e.video.main.webrtc==="ok"?a("מתנגן ב־WebRTC"):e.video.main.webrtc==="no"?a("לא יתנגן ב־WebRTC"):a("WebRTC לא ידוע")}`}></sw-badge>`:l}
      ${e.video?.hint?r`<span data-caps-webrtc-hint>${e.video.hint}.</span>`:l}
      <span>${e.ptz.reason?`${a("PTZ לפי המכשיר: {reason}.",{reason:e.ptz.reason})} `:""}${a("הנעת PTZ, קריאת preset ודיבור הם כתיבה למכשיר ואינם מוצעים בפיילוט ללא אישור מפורש — אין פקד מדומה.")} ${a("נקרא מהמקליט {time}",{time:e.fetched_at.replace("T"," ").replace("Z"," UTC")})}${e.cached?` ${a("(מהמטמון)")}`:""}.</span>
    </div>`}startMotionEdit(){const e=this.zones?.motion;!e||!e.rows||!e.cols||!this.zones||(this.motionMsg="",this.motionEdit={camId:this.zones.camera_id,cells:e.cells.map(t=>[...t]),sensitivity:e.sensitivity??50,enabled:e.enabled})}paintCell(e,t,s=!1){const i=this.motionEdit;if(!i||(s&&(this.paintValue=!i.cells[e][t]),this.paintValue===null)||i.cells[e][t]===this.paintValue)return;const o=i.cells.map(n=>[...n]);o[e][t]=this.paintValue,this.motionEdit={...i,cells:o}}fillMotion(e){const t=this.motionEdit;t&&(this.motionEdit={...t,cells:t.cells.map(s=>s.map(()=>e))})}motionDiff(){const e=this.zones?.motion,t=this.motionEdit;if(!e||!t)return{added:0,removed:0,sensitivity:!1,enabled:!1};let s=0,i=0;return t.cells.forEach((o,n)=>o.forEach((d,c)=>{const h=e.cells[n]?.[c]??!1;d&&!h&&s++,!d&&h&&i++})),{added:s,removed:i,sensitivity:t.sensitivity!==(e.sensitivity??50),enabled:t.enabled!==e.enabled}}async saveMotion(){const e=this.motionEdit;if(!e||!this.cam||this.motionBusy)return;if(!this.draftTarget(e.camId)||this.zones?.camera_id!==e.camId){this.refuseStaleDraft("motion");return}const s=this.camGen,i=this.motionDiff();this.motionBusy=!0;try{const o=await as(e.camId,{...i.added||i.removed?{cells:e.cells}:{},...i.sensitivity?{sensitivity:e.sensitivity}:{},...i.enabled?{enabled:e.enabled}:{}});if(s!==this.camGen)return;this.motionMsg=o.status==="unchanged"?a("המקליט כבר היה במצב הזה, לא נכתב דבר."):a("נכתב למקליט (שינוי {id}). ניתן להחזיר מהגדרות ‹ חיבורים ‹ שינויים אחרונים.",{id:o.id.slice(0,8)}),this.motionEdit=null,this.motionConfirm=!1,await this.loadZones(!0)}catch(o){if(s!==this.camGen)return;this.motionMsg=k(o),this.motionConfirm=!1}finally{s===this.camGen&&(this.motionBusy=!1)}}renderMotionEditor(e){const t=this.motionEdit,s=this.motionDiff(),i=s.added||s.removed||s.sensitivity||s.enabled,o=t.cells.flat().filter(Boolean).length;return r`<div class="legend" data-motion-editor>
      <span class="note">${a("לחץ או גרור על התמונה כדי לסמן תאים שמזהים תנועה")} · ${a("{n} מתוך {total} תאים",{n:o,total:e.rows*e.cols})}</span>
      <sw-button size="sm" variant="ghost" @click=${()=>this.fillMotion(!0)}>${a("בחר הכל")}</sw-button>
      <sw-button size="sm" variant="ghost" @click=${()=>this.fillMotion(!1)}>${a("נקה")}</sw-button>
      <label class="note" style="display:inline-flex;align-items:center;gap:6px">${a("רגישות")} <input type="range" min=${this.zones?.sensitivity_caps?.min??0} max=${this.zones?.sensitivity_caps?.max??100} step=${this.zones?.sensitivity_caps?.step??20} .value=${String(t.sensitivity)} data-motion-sensitivity @input=${n=>this.motionEdit={...t,sensitivity:Number(n.target.value)}} /> <b class="ltr">${t.sensitivity}</b></label>
      <label class="note" style="display:inline-flex;align-items:center;gap:6px"><sw-toggle size="sm" labelHidden in-label label=${a("זיהוי תנועה פעיל")} .checked=${t.enabled} data-motion-enabled @change=${n=>this.motionEdit={...t,enabled:B(n)}}></sw-toggle> ${a("זיהוי תנועה פעיל")}</label>
      <span class="grow"></span>
      <sw-button variant="primary" size="sm" icon="check" ?disabled=${!i||this.motionBusy} data-motion-save @click=${()=>this.motionConfirm=!0}>${a("שמור למקליט")}</sw-button>
      <sw-button size="sm" variant="ghost" icon="close" ?disabled=${this.motionBusy} data-motion-cancel @click=${()=>this.motionEdit=null}>${a("ביטול")}</sw-button>
      ${this.motionConfirm?r`<sw-dialog open heading=${a("כתיבה למקליט: זיהוי תנועה")} subheading=${`${this.cam?.name??""} · ${a("ערוץ {n}",{n:this.zones?.channel??""})}`} data-motion-confirm @close=${()=>this.motionConfirm=!1}>
            <div style="font-size:var(--sw-fs-sm);line-height:1.6">
              <div>${s.added?a("+{n} תאים נוספים לזיהוי",{n:s.added}):""}${s.added&&s.removed?" · ":""}${s.removed?a("−{n} תאים מוסרים",{n:s.removed}):""}${!s.added&&!s.removed?a("הרשת ללא שינוי"):""}</div>
              <!-- MEDIUM-REST-2540 (SCR-27): before -> after with each value isolated and the arrow of the reading direction (was "60 → 40"
                   for 40 -> 60 in Hebrew) -->
              <div>${a("רגישות:")} <span data-motion-change="sensitivity">${s.sensitivity?ce(e.sensitivity??"—",t.sensitivity):a("ללא שינוי")}</span> · ${a("זיהוי:")} <span data-motion-change="enabled">${s.enabled?t.enabled?ce(a("כבוי"),a("פעיל")):ce(a("פעיל"),a("כבוי")):a("ללא שינוי")}</span></div>
              <div style="margin-block-start:6px;color:var(--sw-text-3)">${a("המסמך לפני ואחרי נשמר, השינוי נרשם באודיט וניתן להחזרה. ההקלטות אינן מושפעות; אזור שלא מסומן לא יפעיל הקלטת תנועה.")}</div>
            </div>
            <div slot="footer"><sw-button variant="primary" ?disabled=${this.motionBusy} data-motion-confirm-run @click=${()=>this.saveMotion()}>${this.motionBusy?a("כותב…"):a("כתוב למקליט")}</sw-button><sw-button variant="ghost" @click=${()=>this.motionConfirm=!1}>${a("ביטול")}</sw-button></div>
          </sw-dialog>`:l}
    </div>`}renderZones(e){const t=this.zones;if(this.zonesBusy&&!t)return r`<div class="note">${a("קורא את הגדרות הזיהוי מהמקליט…")}</div>`;if(this.zonesError&&!t)return r`<div class="note">${this.zonesError} <sw-button size="sm" @click=${()=>this.loadZones(!0)}>${a("נסה שוב")}</sw-button></div>`;if(!t)return r`<div class="note">—</div>`;const s=this.zoneLayers,i=t.motion,o=(d,c)=>d.map(([h,f])=>`${h/c.width*1e3},${f/c.height*1e3}`).join(" "),n=d=>d==="human"?a("אדם"):d==="vehicle"?a("רכב"):d;return r`
      <div class="zones" data-zones-loaded>
        <div class="frame">
          <img src=${U(e.id)} alt="" />
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-label=${a("אזורי זיהוי מעל תמונת המצלמה")} style=${this.smartEdit?"cursor:crosshair":""} data-zones-svg @click=${d=>this.smartClick(d)}>
            ${this.motionEdit&&i&&i.rows&&i.cols?this.motionEdit.cells.flatMap((d,c)=>d.map((h,f)=>R`<rect class=${h?"cell":"cell off"} data-motion-cell=${`${c}-${f}`} x=${f*1e3/i.cols} y=${c*1e3/i.rows} width=${1e3/i.cols} height=${1e3/i.rows} style="cursor:crosshair;${h?"":"fill:color-mix(in srgb, var(--sw-on-video) 3%, transparent);stroke:var(--sw-video-line)"}" @pointerdown=${w=>{w.preventDefault(),this.paintCell(c,f,!0)}} @pointerenter=${w=>{w.buttons&1&&this.paintCell(c,f)}} @pointerup=${()=>this.paintValue=null}></rect>`)):l}
            ${!this.motionEdit&&s.motion&&i&&i.rows&&i.cols?i.cells.flatMap((d,c)=>d.map((h,f)=>h?R`<rect x=${f*1e3/i.cols} y=${c*1e3/i.rows} width=${1e3/i.cols} height=${1e3/i.rows} class="cell"></rect>`:l)):l}
            ${s.privacy&&t.privacy_mask?t.privacy_mask.regions.map(d=>R`<polygon points=${o(d.points,t.privacy_mask.normalized)} class="mask"></polygon>`):l}
            ${s.intrusion&&t.intrusion&&!this.smartEdit?t.intrusion.regions.map(d=>R`<polygon points=${o(d.points,t.intrusion.normalized)} class="field"></polygon>`):l}
            ${s.lines&&t.line_crossing&&!this.smartEdit?t.line_crossing.lines.map(d=>R`<polyline points=${o(d.points,t.line_crossing.normalized)} class="line ${d.enabled?"":"off"}"></polyline>`):l}
            ${this.renderSmartOverlay()}
          </svg>
        </div>
        <div class="legend">
          <sw-chip data-zone-layer="motion" ?selected=${s.motion} @click=${()=>this.zoneLayers={...s,motion:!s.motion}}>${a("תנועה")}${i?` · ${i.enabled?a("פעיל"):a("כבוי")} · ${a("{pct}% מהתמונה",{pct:i.coverage_pct})} · ${a("רגישות {n}",{n:i.sensitivity??"?"})}${i.target_types.length?` · ${i.target_types.map(n).join("/")}`:""}`:` · ${a("לא נקרא")}`}</sw-chip>
          <sw-chip data-zone-layer="privacy" ?selected=${s.privacy} @click=${()=>this.zoneLayers={...s,privacy:!s.privacy}}>${a("מסכת פרטיות")}${t.privacy_mask?` · ${t.privacy_mask.enabled?a("פעילה"):a("כבויה")} · ${a("{n} אזורים",{n:t.privacy_mask.regions.length})}`:` · ${a("לא נקרא")}`}</sw-chip>
          <sw-chip data-zone-layer="intrusion" ?selected=${s.intrusion} @click=${()=>this.zoneLayers={...s,intrusion:!s.intrusion}}>${a("חדירה לאזור")}${t.intrusion?` · ${t.intrusion.enabled?a("פעיל"):a("כבוי")} · ${a("{n} אזורים",{n:t.intrusion.regions.length})}`:` · ${a("לא נקרא")}`}</sw-chip>
          <sw-chip data-zone-layer="lines" ?selected=${s.lines} @click=${()=>this.zoneLayers={...s,lines:!s.lines}}>${a("חציית קו")}${t.line_crossing?` · ${t.line_crossing.enabled?a("פעיל"):a("כבוי")} · ${a("{n} קווים",{n:t.line_crossing.lines.length})}`:` · ${a("לא נקרא")}`}</sw-chip>
          <sw-button size="sm" variant="ghost" icon="refresh" ?disabled=${this.zonesBusy} @click=${()=>this.loadZones(!0)}>${a("רענון מהמקליט")}</sw-button>
          ${t.can_edit_motion&&i&&i.rows&&i.cols&&!this.motionEdit?r`<sw-button size="sm" icon="edit" data-motion-edit @click=${()=>this.startMotionEdit()}>${a("עריכת אזורי תנועה")}</sw-button>`:l}
          ${this.smart?.can_write&&(this.smart.line||this.smart.field)&&!this.smartEdit&&!this.motionEdit?r`<sw-button size="sm" icon="edit" data-smart-edit @click=${()=>this.startSmartEdit()}>${a("עריכת כללים חכמים")}</sw-button>`:l}
        </div>
        ${this.motionEdit&&i?this.renderMotionEditor(i):l}
        ${this.smartEdit?this.renderSmartEditor():l}
        ${this.smartMsg?r`<div class="note" data-smart-msg>${this.smartMsg}</div>`:l}
        ${this.motionMsg?r`<div class="note" data-motion-msg>${this.motionMsg}</div>`:l}
        ${Object.keys(t.unsupported).length?r`<div class="note">${a("לא נקרא מהמכשיר:")} ${Object.entries(t.unsupported).map(([d,c])=>`${d} (${c})`).join(", ")}</div>`:l}
        <div class="note" data-zones-note>${a("קריאה בלבד מהמקליט (נקרא {time}{cached}).",{time:t.fetched_at.replace("T"," ").replace("Z"," UTC"),cached:t.cached?a(", מהמטמון"):""})} ${a("אלו פוליגונים בתמונת המצלמה — לא חדרים במפה. שכבת־על בדפדפן אינה מסכת מקליט ואינה מגינה על הקלטות; עריכה או מסכה אמיתית דורשות אישור מפורש, כתיבה מאומתת ובדיקת התוצאה בזרם.")}</div>
      </div>`}async load(){const e=this.camGen;this.loading=!0,this.error="";try{if(x()){const[t,s]=await Promise.all([we(),dt()]);if(e!==this.camGen)return;this.cams=t.cameras,this.floors=t.floors??[],this.rooms=t.rooms??[],this.cam=t.cameras.find(o=>o.id===this.cameraId)??null,this.canConfigure=t.can_sync&&Q(Ze),this.settings=s,this.transport=ve(s);const i=ht();i&&(this.profile=i.defaultProfile)}}catch(t){e===this.camGen&&(this.error=k(t))}finally{e===this.camGen&&(this.loading=!1)}}setTransport(e){const t=de()?.installation??this.settings?.["media.transport_default"]??ge;this.transport=e,pt(e===t?null:e).then(s=>{s&&(this.transport=s.choice)}).catch(()=>this.transport=ve(this.settings))}onPlayer(e){this.playerStatus=e.detail.status,this.playerTransport=e.detail.transport??""}watching(){if(!x()||!this.cam)return!1;const e=be(this.cam,$e());return this.playerStatus==="playing"||e==="still"&&this.cam.can_view_live!==!1&&this.cam.status!=="offline"}zoomTarget(){const e=this.renderRoot.querySelector("sw-live-player");if(e)return{zoomBy:i=>e.zoomBy(i),reset:()=>e.zoomReset()};const t=this.renderRoot.querySelector("sw-camera-tile[data-live-still]");if(t)return{zoomBy:i=>t.zoomBy(i),reset:()=>t.zoomReset()};const s=this.renderRoot.querySelector("sw-zoom-surface[data-demo-zoom]");return s?{zoomBy:i=>s.zoomBy(i),reset:()=>s.reset()}:null}setWake(e){this.wakePref=e,Ls(e)}bottomNavReserve(){if(!this.phone.matches)return 0;const s=(this.getRootNode().elementsFromPoint?.(window.innerWidth/2,window.innerHeight-6)??[]).find(i=>i!==this&&!this.contains(i)&&(i.localName==="nav"||getComputedStyle(i).position==="fixed"));return s?this.navSeen=Math.max(0,window.innerHeight-s.getBoundingClientRect().top):this.gear||(this.navSeen=0),this.navSeen}async loadDay(){const e=this.cam;if(!e||!x()||e.standalone||e.id!==this.cameraId||document.hidden)return;const t=this.camGen,s=this.day&&this.day.camId===e.id?this.day:null,i=mt("#/investigate/playback","#/investigate/playback/sync","#/investigate/floors/f0/history"),o=i&&!this.dayDenied.rec&&(!s||Date.now()-this.recReadAt>=5*6e4),n=i&&!this.dayDenied.ev&&ye("events.read"),d=async w=>{const g=G(new Date,w),[S,$]=await Promise.all([o?Cs(e.id,g).catch(()=>(this.dayDenied.rec=!0,null)):null,n?Ms(e.id,g).catch(()=>(this.dayDenied.ev=!0,null)):null]);return{date:g,rec:S,ev:$}};let c=await d(this.zone);const h=[c.rec?.timezone,c.ev?.timezone].find(Ts)??this.zone;if(h!==this.zone&&(this.zone=h,G(new Date,h)!==c.date&&(c=await d(h))),t!==this.camGen)return;c.rec&&(this.recReadAt=Date.now());const f=s&&s.date===c.date?s:null;this.nowMs=Date.now(),this.day={camId:e.id,date:c.date,tz:h,spans:c.rec?ha(c.rec.segments,c.date,h,te(new Date,h)):f?.spans??[],events:c.ev?pa(c.ev.events,c.date,h):f?.events??[],hasRec:!!c.rec||!!f?.hasRec,hasEvents:!!c.ev||!!f?.hasEvents}}get form(){return this.phone.matches?"phone":aa(window.innerWidth)}originFor(e){const t=xs();return t&&t.ids.includes(e)?t:null}goCamera(e){e&&L(`/live/cameras/${e}`)}stepNow(){return x()?this.cam?D(this.originFor(this.cam.id),this.cams,this.cam.id):null:D(this.originFor(this.cameraId),O,this.cameraId)}get rtl(){return getComputedStyle(this).direction==="rtl"}get stepBlocked(){return this.menuOpen||this.gear||this.castOpen||this.mapTicket||this.renameTo!==null||!!document.fullscreenElement||this.zoomZ>1.01}placeOf(e){return(e.floor_ids??[]).map(t=>this.floors.find(s=>s.id===t)?.name).find(t=>!!t)??""}renderPager(e){return e?r`<div slot="actions" class="pager tb" role="group" aria-label=${a("מעבר בין מצלמות")} data-camera-pager>
      <button type="button" class="pg" data-camera-prev aria-label=${a("המצלמה הקודמת")} title=${a("המצלמה הקודמת")} @click=${()=>this.goCamera(e.prev)}><sw-icon name="chevronBack" size=${18}></sw-icon></button>
      <span class="pgtext" data-camera-count>${a("מצלמה {n} מתוך {total}",{n:e.index,total:e.total})}</span>
      <button type="button" class="pg" data-camera-next aria-label=${a("המצלמה הבאה")} title=${a("המצלמה הבאה")} @click=${()=>this.goCamera(e.next)}><sw-icon name="chevron" size=${18}></sw-icon></button>
    </div>`:l}renderToolbar(e){const t=[{value:"live",label:a("חי"),attrs:{"data-camera-mode-key":"live"}},{value:"rec",label:a("הקלטות"),attrs:{"data-camera-mode-key":"rec"}}],s=this.phone.matches;return r`
      ${e.recordings!==null&&W(Y)?r`<sw-segmented slot="actions" class="tb" size="sm" data-camera-mode label=${a("מצב צפייה")} .options=${t} value="live"
            @change=${i=>{i.detail.value==="rec"&&L("/investigate/playback",e.recordings?{camera:e.recordings}:void 0)}}></sw-segmented>`:l}
      ${s?r`<span slot="actions" class="sp"></span>`:this.renderPager(e.step)}
      ${e.settings?r`<button slot="actions" type="button" class="tbkey" data-camera-settings aria-label=${a("הגדרות מצלמה")} title=${a("הגדרות מצלמה")} aria-haspopup="dialog" aria-expanded=${String(this.gear)} @click=${()=>this.gear=!this.gear}><sw-icon name="system" size=${18}></sw-icon></button>`:l}
      <button slot="actions" type="button" class="tbkey" data-camera-more aria-label=${a("עוד")} title=${a("עוד")} aria-haspopup="dialog" aria-expanded=${String(this.menuOpen)}
        @click=${i=>{this.menuAnchor=i.currentTarget,this.menuOpen=!this.menuOpen}}><sw-icon name="more" size=${18}></sw-icon></button>`}menuGo(e,t,s,i,o=!0){return r`<button type="button" class="mrow" data-camera-menu-item=${s} @click=${()=>{this.menuOpen=!1,i()}}><span><sw-icon name=${e} size=${16}></sw-icon>${t}</span>${o?r`<sw-icon name="chevron" size=${14}></sw-icon>`:l}</button>`}renderMenu(e,t,s){const i=()=>this.menuOpen=!1,o=[{value:"main",label:a("ראשי"),attrs:{"data-quality-key":"main"}},{value:"sub",label:a("משני"),attrs:{"data-quality-key":"sub"}}],n=["auto","webrtc","mse"].map(g=>({value:g,label:g==="auto"?a("אוטומטי"):g==="webrtc"?"WebRTC":"MSE",attrs:{"data-transport-key":g}})),d=t==="still"||t==="player",c=As(this.wakePref,this.wake.supported,this.wake.refused),h=ut(this.transport),f=this.settings?.["media.video_notices"]==="true",w=e.can_view_live!==!1&&e.status!=="offline";return r`<sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${a("עוד")} data-camera-menu @pop-close=${i}>
      ${this.menuOpen?r`<div class="menu">
            <div class="mrow"><span><sw-icon name="aperture" size=${16}></sw-icon>${a("איכות")}</span><sw-segmented size="sm" label=${a("איכות")} data-quality .options=${o} .value=${this.profile} @change=${g=>this.profile=g.detail.value==="sub"?"sub":"main"}></sw-segmented></div>
            <div class="mrow"><span><sw-icon name="signal" size=${16}></sw-icon>${a("תעבורה")}</span><sw-segmented size="sm" label=${a("תעבורה")} data-transport-choice=${this.transport} .options=${n} .value=${this.transport} @change=${g=>this.setTransport(g.detail.value)}></sw-segmented></div>
            ${d?r`<div class="mrow" data-awake=${c}><span><sw-icon name="awake" size=${16}></sw-icon>${c==="on"?a("המסך נשאר דלוק"):a("המסך עלול לכבות")}</span><sw-toggle size="sm" labelHidden label=${a("להשאיר את המסך דלוק בזמן צפייה")} data-awake-switch .checked=${this.wakePref} @change=${g=>this.setWake(B(g))}></sw-toggle></div>`:l}
            <hr />
            ${this.menuGo("refresh",a("רענון תמונה"),"refresh",()=>{this.posterBust=Date.now(),this.player?.reconnect()},!1)}
            ${this.castShown?r`<button type="button" class="mrow" data-cast-button data-camera-menu-item="cast" aria-haspopup="dialog" @click=${()=>{i(),this.castOpen=!0}}><span><sw-icon name="cast" size=${16}></sw-icon>${b("cast.button")}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`:l}
            ${s&&W("#/explore/floors/f0")?this.menuGo("map",a("הצגה במפה"),"map",()=>L(`/explore/floors/${s}`)):l}
            ${vs()?r`<button type="button" class="mrow" data-camera-ticket data-camera-menu-item="ticket" @click=${()=>{i(),this.mapTicket=!0}}><span><sw-icon name="plus" size=${16}></sw-icon>${gs()}</span><sw-icon name="chevron" size=${14}></sw-icon></button>`:l}
            <hr />
            ${d?r`<p class="note" data-awake-note>${this.wake.supported?a("כל עוד הווידאו מנגן, המסך לא יכבה ולא יינעל."):a("הדפדפן הזה לא מאפשר להשאיר את המסך דלוק, ולכן הסימון אפור.")}</p>`:l}
            ${t==="player"&&(this.playerStatus!=="playing"||f)?r`<p class="note" data-player-note>${this.playerStatus==="playing"?a("מנגן דרך {transport}",{transport:this.playerTransport==="webrtc"?"WebRTC":"MSE"}):this.playerStatus==="error"?a("הזרם לא זמין"):this.playerStatus==="ended"?a("הסתיים"):a("מתחבר…")}</p>`:l}
            ${de()?.source==="personal"?r`<p class="note" data-transport-own>${a("ברירת המחדל של המערכת:")} ${ft(de()?.installation??this.settings?.["media.transport_default"]??ge)}</p>`:l}
            ${h&&f?r`<p class="note" data-remote-video-policy>${a("גישה מרחוק:")} ${this.transport==="mse"?a("MSE בלבד"):this.transport==="webrtc"?a("WebRTC בלבד · בלי MSE"):`${a("WebRTC תחילה")} · ${h.mseFallback?a("MSE רק כמוצא אחרון"):a("בלי MSE")}`}</p>`:l}
            ${w&&e.live_kind==="still"?r`<p class="note" data-live-still-note>${Le(bs().live.stillExplain,{n:e.still_refresh_s??10})}</p>`:l}
          </div>`:l}
    </sw-player-pop>`}async saveSnapshot(e){if(!this.snapBusy){this.snapBusy=!0;try{const t=await wt(`cameras/${encodeURIComponent(e.id)}/snapshot.jpg?t=${Date.now()}`),s=new Date().toISOString().slice(0,19).replace(/[:T]/g,"-");vt(t.blob,`${(e.alias||e.name||"camera").replace(ba,"_")}-${s}.jpg`)}catch(t){this.flashCast(k(t))}finally{this.snapBusy=!1}}}toggleAudio(){this.player?.toggleMute(),this.muted=this.player?.muted??!0}renderZoomGroup(e=18){const t=this.zoomZ,s=1/ze;return r`<span role="group" style="display:contents" aria-label=${a("הגדלה")} data-zoom-group>
      <button type="button" data-zoom-out title=${a("הקטן")} aria-label=${a("הקטן")} ?disabled=${!xe({z:t})} @click=${()=>this.zoomTarget()?.zoomBy(s)}><sw-icon name="minus" size=${e}></sw-icon></button>
      <button type="button" class="zv" data-zoom-value title=${a("חזרה לתמונה המלאה")} aria-label=${`${a("חזרה לתמונה המלאה")} (${ke(t)})`} @click=${()=>this.zoomTarget()?.reset()}>${ke(t)}</button>
      <button type="button" data-zoom-in title=${a("הגדל")} aria-label=${a("הגדל")} ?disabled=${t>=Gt-.01} @click=${()=>this.zoomTarget()?.zoomBy(ze)}><sw-icon name="plus" size=${e}></sw-icon></button>
    </span>`}renderPictureKeys(e,t,s){const i=e.can_view_live!==!1&&e.status!=="offline",o=this.playerStatus==="playing",n=t==="still"||t==="player",d=s?20:18,c=this.rec&&this.rec.can_write&&(this.rec.active||this.rec.track_id)?this.rec:null,h=c?.active?`${Math.floor(c.active.remaining_s/60)}:${String(c.active.remaining_s%60).padStart(2,"0")}`:"",f=c?.active?a("עצור הקלטה"):a("הקלט עכשיו ({n} דק׳)",{n:this.recMinutes});return r`<div class=${s?"pkeys":"vbar"} role="toolbar" aria-label=${a("פקדי מצלמה")} data-camera-bar data-player=${o?"playing":this.playerStatus==="error"?"error":"connecting"}>
      <button type="button" data-snapshot title=${a("צילום תמונה")} aria-label=${a("צילום תמונה")} ?disabled=${!i||this.snapBusy} @click=${()=>void this.saveSnapshot(e)}><sw-icon name="image" size=${d}></sw-icon></button>
      <button type="button" data-fullscreen title=${a("מסך מלא")} aria-label=${a("מסך מלא")} ?disabled=${!o} @click=${()=>this.player?.fullscreen()}><sw-icon name="expand" size=${d}></sw-icon></button>
      ${t==="player"&&!s&&(this.player?.canPip||this.pipOn)?r`<button type="button" data-pip-button title=${a("חלון צף")} aria-label=${a("חלון צף")} aria-pressed=${this.pipOn?"true":"false"} @click=${()=>void this.player?.togglePip()}><sw-icon name="pip" size=${d}></sw-icon></button>`:l}
      ${t==="player"&&o?r`<button type="button" data-audio-key title=${this.muted?a("הפעל שמע"):a("השתק")} aria-label=${this.muted?a("הפעל שמע"):a("השתק")} aria-pressed=${this.muted?"false":"true"} @click=${()=>this.toggleAudio()}><sw-icon name=${this.muted?"volumeOff":"volume"} size=${d}></sw-icon></button>`:l}
      ${n?r`${s?l:r`<span class="sep"></span>`}${this.renderZoomGroup(d)}`:l}
      ${c?r`${s?l:r`<span class="sep"></span>`}<button type="button" class="rec" data-record-key ?data-active=${!!c.active} ?disabled=${this.recBusy} title=${f} aria-label=${f}
            @click=${()=>this.toggleRecord()}>${c.active?r`<i></i>${s?h:`${a("עצור")} · ${h}`}`:r`<sw-icon name="target" size=${d}></sw-icon>${s?l:a("הקלט")}`}</button>`:l}
    </div>`}renderTimeline(e){const t=this.day&&this.day.camId===e.id?this.day:null,s=te(new Date(this.nowMs),t?.tz??this.zone),i=e.status==="offline",o=(t?.events??[]).map(n=>({minute:n.minute,kind:zs(n.type),label:`${Ce[n.type]} ${n.time}`}));return r`<div class="tl" data-camera-timeline data-ready=${t?"yes":"no"}>
      <span class="livemark" ?data-off=${i}><i></i>${i?a("מנותקת"):a("חי")}</span>
      <span class="now" dir="ltr" data-camera-now>${`${String(Math.floor(s/60)).padStart(2,"0")}:${String(Math.floor(s%60)).padStart(2,"0")}`}</span>
      ${t&&(t.hasRec||t.hasEvents)?r`<sw-timeline compact .segments=${t.spans} .events=${o} .cursor=${s} .limit=${s} .windowMinutes=${1440} .viewStart=${0} .follow=${!1} title=${W(Y)?a("לחיצה פותחת את ההקלטה של אותה שעה"):l}
            @seek=${n=>{if(!W(Y))return;const d=Be(e.id,t.date,n.detail.minute,t.tz,"hour");L(d.path,d.params)}}></sw-timeline>`:r`<span class="tlnote">${t?a("אין נתוני הקלטה או אירועים ליום הזה."):a("קורא את היום של המצלמה…")}</span>`}
    </div>`}besideTile(e){return r`<div class="tw" data-beside-cam=${e.id}><sw-camera-tile compact noLabel fit="cover" name=${e.name} state=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"} cameraId=${e.id}
      poster=${e.status==="offline"?"":U(e.id)} noDemo title=${e.name} @click=${()=>this.goCamera(e.id)}></sw-camera-tile></div>`}besideHeading(e){return e==="area"?a("באותו אזור"):e==="floor"?a("באותה קומה"):a("מצלמות נוספות")}renderPtzPlace(){return this.caps?.ptz.state!=="supported"?l:r`<div class="ptzpad" data-ptz-place><span class="ring" aria-hidden="true"><sw-icon name="move" size=${18}></sw-icon></span><span><b>${a("הזזת מצלמה")}</b>${a("המצלמה נעה. לוח ההזזה יופעל כאן אחרי אישור ובדיקה.")}</span></div>`}renderSide(e,t,s,i){const o=this.day&&this.day.camId===e.id&&this.day.hasEvents?this.day:null,n=this.caps?.ptz.state==="supported"?64+v.gap:0,d=ma(this.box.h-n,o?o.events.length:0,t.length),c=o?o.events.slice(0,d.eventRows):[],h=o?d.tileRows:Math.max(0,Math.min(Math.ceil(t.length/2),Math.floor((this.box.h-32-v.head-n+v.gap)/(v.tile+v.gap))));return r`<sw-card class="side" data-camera-side style="block-size:${this.box.h}px"><div class="sidein">
      ${o?r`<div class="sidehead"><h2>${a("אירועי המצלמה")}</h2><span class="hnote">${a("היום")}</span></div>
            ${c.length?r`<div class="evlist" data-camera-events>${c.map(f=>r`<button type="button" class="evrow" data-camera-event=${f.id} ?disabled=${!W(Y)} @click=${()=>{const w=Be(e.id,o.date,f.minute,o.tz,"event");L(w.path,w.params)}}>
                  <img alt="" loading="lazy" src=${_s(f.id)} @error=${w=>w.target.style.visibility="hidden"} />
                  <span><span class="n">${Ce[f.type]}</span><span class="k" dir="ltr">${f.time}</span></span>
                </button>`)}</div>`:r`<div class="evnone" data-camera-events-none>${a("אין אירועים היום במצלמה הזאת.")}</div>`}
            <a class="all" data-camera-events-all href=${`#/investigate/events?camera=${encodeURIComponent(e.id)}`}>${a("כל האירועים של המצלמה")}</a>`:l}
      ${this.renderPtzPlace()}
      ${h?r`<div class="sidehead"><h2>${this.besideHeading(s)}</h2><span class="hnote">${i}</span></div>
            <div class="cells" data-camera-beside style="--c:2;--r:${h};flex:none;block-size:${h*(v.tile+v.gap)-v.gap}px">${t.slice(0,h*2).map(f=>this.besideTile(f))}</div>`:l}
    </div></sw-card>`}pictureSize(e,t){const s=K(this.box.w,e),i=e-s.h;if(i<=0||i>s.h*.12||s.w<this.box.w)return{...s,cover:!1};const o=/(\d{3,5})\D+(\d{3,5})/.exec(t?.encoding?.main?.resolution??t?.stream?.resolution??""),n=!!o&&Math.abs(Number(o[1])/Number(o[2])-16/9)<.02;return{w:s.w,h:Math.floor(e),cover:n}}renderState(e){return r`<div class="cfit" data-fit style="block-size:${this.box.h}px"><div class="cstate">${e}</div></div>`}renderApi(){const e=this.cam;if(this.loading)return this.renderState(r`<sw-state-panel state="loading"></sw-state-panel>`);if(this.error)return this.renderState(r`<sw-state-panel state="error" hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`);if(!e)return this.renderState(r`<sw-state-panel state="forbidden" heading=${a("המצלמה לא זמינה")} hint=${a("המצלמה לא נמצאה או שאין לך הרשאת צפייה בה.")}></sw-state-panel>`);const t=be(e,$e()),s=U(e.id,this.posterBust),i=gt(this.profile,e.encoding,this.transport),o=this.form,n=o==="phone",d=this.originFor(e.id),c=D(d,this.cams,e.id),h=this.cams.find(C=>C.id===e.id)??e,f=ia(this.cams,h,d?.ids??[]),w=oa(this.cams,h),g=this.placeOf(e),S=!e.standalone,$=!this.gear&&o==="wide",T=!this.gear&&o==="laptop"?fa(this.box.fw,this.box.h,S,f.length):null,ne=!this.gear&&o==="laptop"&&!T?Ie(this.box.h,f.length):0,fe=(S?v.timeline+v.gap:0)+(n?v.phoneKeys+v.gap:0)+(T?wa(T.rows):0),H=n?{...K(this.box.w,Math.max(120,this.box.h-fe)),cover:!1}:this.pictureSize(this.box.h-fe,e),le=n?Pe(this.box.h,H.h,S,f.length):0;return r`<div class="cfit" data-fit data-form=${o} ?data-gear=${this.gear} style="block-size:${this.box.h}px">
      <div class="cmain" data-main>
        <div class="cstage"><div class="video ${t==="off"?"off":""}" data-camera-picture @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} style="inline-size:${H.w}px;block-size:${H.h}px" @zoom-change=${this.onZoom} @click=${()=>this.muted=this.player?.muted??!0}>
          ${t==="still"?r`<sw-camera-tile data-live-still name=${e.name} state="live" cameraId=${e.id} poster=${U(e.id)} .stillRefresh=${e.still_refresh_s??10} noDemo zoomable arrival="full"></sw-camera-tile>`:t==="webrtc_required"?r`<div class="center" data-webrtc-required><div><sw-icon name="camera" size=${32}></sw-icon><span>${bt}</span> <a href=${$t}>${yt}</a></div></div>`:t==="player"?r`<sw-live-player .cameraId=${e.id} .profile=${this.profile} .mode=${this.transport} .plan=${i.plan} .preferred=${i.preferred} .gop=${i.gop} .encoding=${e.encoding??null} .poster=${s} fit=${H.cover?"cover":"contain"} zoomable no-mute arrival="full" canEconomy @player-status=${this.onPlayer} @player-pip=${C=>this.pipOn=C.detail.active} @player-economy=${()=>this.profile="sub"}></sw-live-player>`:r`<div class="center"><div><sw-icon name="offline" size=${32}></sw-icon><span data-camera-off-reason>${e.recorder_enabled===!1?a("המקליט של המצלמה מושבת"):e.status==="offline"&&e.video_source==="manual"?M("offline"):e.status==="offline"?a("המצלמה מנותקת מהמקליט (לפי הסנכרון האחרון)"):a("אין הרשאת צפייה חיה במצלמה זו")}</span></div></div>`}
          ${this.renderCastStatus(e)}
          ${n&&c?r`<button type="button" class="vnav prev" data-camera-prev aria-label=${a("המצלמה הקודמת")} @click=${()=>this.goCamera(c.prev)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
                <button type="button" class="vnav next" data-camera-next aria-label=${a("המצלמה הבאה")} @click=${()=>this.goCamera(c.next)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:l}
          ${n?l:this.renderPictureKeys(e,t,!1)}
        </div></div>
        ${n?this.renderPictureKeys(e,t,!0):l}
        ${S?this.renderTimeline(e):l}
        ${le?r`<div class="beside-phone"><div class="sidehead"><h2>${this.besideHeading(w)}</h2><span class="hnote">${g}</span></div>
              <div class="cells" data-camera-beside style="--c:2;--r:${le}">${f.slice(0,le*2).map(C=>this.besideTile(C))}</div></div>`:l}
        ${T?r`<div class="beside-phone" data-camera-stacked><div class="sidehead"><h2>${this.besideHeading(w)}</h2><span class="hnote">${g}</span></div>
              <div class="cells" data-camera-beside style="--c:${T.cols};--r:${T.rows}">${f.slice(0,T.rows*T.cols).map(C=>this.besideTile(C))}</div></div>`:l}
      </div>
      ${$?this.renderSide(e,f,w,g):l}
      ${ne?r`<div class="strip" data-camera-strip style="block-size:${this.box.h}px"><div class="sidehead"><h2>${this.besideHeading(w)}</h2><span class="hnote">${g}</span></div>
            <div class="cells" data-camera-beside style="--c:1;--r:${ne}">${f.slice(0,ne).map(C=>this.besideTile(C))}</div></div>`:l}
      ${this.renderDrawer(e,g)}
    </div>
    ${this.renderMenu(e,t,(e.floor_ids??[]).find(C=>this.floors.some(Ve=>Ve.id===C))??"")}
    ${this.renderCastPicker(e)}`}renderCastStatus(e){this.castWatch;const t=F.now,s=F.open().filter(i=>i.mine&&i.camera_id===e.id);return!s.length&&!this.castNote&&!(this.recMsg&&!this.gear)?l:r`<div class="vtop">
      ${s.map(i=>r`<div class="cast-status" data-cast-status data-cast-status-state=${i.state} role="status">
        <sw-icon name="cast" size=${15}></sw-icon>
        <span class="who">${i.state==="not_confirmed"?b("cast.notConfirmed"):i.state==="starting"?`${b("cast.starting2")} · ${i.screen_name}`:`${b("cast.playing")}: ${i.screen_name}`}</span>
        ${i.state==="playing"?r`<span class=${xt(i,t)?"low":""} data-cast-status-left>${kt(i,t)}</span>`:l}
        <sw-cast-stop .session=${i} @cast-stopped=${()=>this.flashCast(b("cast.stopped"))}></sw-cast-stop>
      </div>`)}
      ${this.castNote?r`<div data-cast-note role="status">${this.castNote}</div>`:l}
      ${this.recMsg&&!this.gear?r`<div data-record-note role="status">${this.recMsg}</div>`:l}
    </div>`}renderCastPicker(e){return this.castShown?r`<sw-cast-picker .open=${this.castOpen} .cameraId=${e.id} .cameraName=${e.alias||e.name} .anchor=${this.menuAnchor} .profile=${this.profile}
      .phone=${zt()} .ddPhone=${document.documentElement.getAttribute("data-dd-phone")??""} ?remote=${_t()}
      @close=${()=>this.castOpen=!1} @cast-started=${()=>this.flashCast(b("cast.started"))}></sw-cast-picker>`:l}flashCast(e){this.castNote=e,window.clearTimeout(this.castNoteTimer),this.castNoteTimer=window.setTimeout(()=>this.castNote="",4e3)}async loadCastTargets(){if(!this.cam||!x()||!ye("media.cast")){this.castShown=!1;return}const e=this.camGen;try{const t=await Ae(this.cam.id);e===this.camGen&&(this.castShown=ws({api:!0,hasCast:!0,targets:t.targets.length,ready:t.ready}))}catch{e===this.camGen&&(this.castShown=!1)}}renderDrawer(e,t){const s=e.stream,i=this.renderCaps(),o=this.renderRecord(),n=this.renderOsd(),d=this.renderReboot(),c=this.renderSource(e),h=Kt(e),f=this.phone.matches;return r`<sw-drawer ?open=${this.gear} ?modal=${f} heading=${a("הגדרות מצלמה")} subheading=${e.name} data-camera-drawer @close=${w=>{w.target===w.currentTarget&&(this.gear=!1)}}>
      ${this.gear?r`<div class="dbody" data-camera-settings-body>
        <dl class="facts" data-camera-facts>
          <div><dt>${a("מצב")}</dt><dd>${e.status==="online"?a("פעילה"):e.status==="offline"?a("מנותקת"):a("לא ידוע")}</dd></div>
          <div><dt>${e.standalone?M("section"):a("ערוץ")}</dt><dd>${e.standalone?M("noRecorder"):`${e.channel}${e.recorder_name?` · ${e.recorder_name}`:""}`}</dd></div>
          ${t?r`<div><dt>${a("מיקום")}</dt><dd>${t}</dd></div>`:l}
          <div><dt>${a("זרם ראשי")}</dt><dd>${s?.resolution?`${s.codec?`${s.codec} · `:""}${s.resolution}`:a("לא נבדק")}</dd></div>
        </dl>
        ${this.canConfigure?r`<div class="namerow"><span class="nm">${e.alias||e.name}</span><sw-button size="sm" variant="ghost" icon="edit" data-camera-rename @click=${()=>{this.renameMsg="",this.renameTo=e.alias??e.name??""}}>${a("שנה שם")}</sw-button></div>`:l}
        ${this.renderRoom(e,t)}
        ${this.renderRename()}
        ${this.form==="wide"?l:this.renderPtzPlace()}
        <frigate-camera-control camera-id=${e.id} recorder-id=${e.recorder_id} data-live-frigate-control></frigate-camera-control>
        ${c!==l?r`<details class="acc" data-acc-source ?open=${this.sourceOpen||!!this.sourceMsg||this.source?.health?.state==="failing"}>
              <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${M("section")}</span>${this.source?.mode==="manual"?r`<sw-badge kind=${this.source.health?.state==="failing"?"offline":"neutral"} label=${M("manual")}></sw-badge>`:l}</summary>
              <div class="acc-content">${c}</div>
            </details>`:l}
        ${h.recording?l:r`<div class="note" data-camera-standalone-note>${M("standaloneNote")} ${h.reason}</div>`}
        ${o!==l?r`<details class="acc" data-acc-record ?open=${!!this.rec?.active}>
              <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${a("הקלטה ידנית")}</span>${this.rec?.active?r`<sw-badge kind="live" label=${a("פעילה")}></sw-badge>`:l}</summary>
              <div class="acc-content">${o}</div>
            </details>`:l}
        <details class="acc" data-acc-details>
          <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${a("פרטים")}</span></summary>
          <div class="acc-content">
            <dl>
              <dt>${a("מצב")}</dt><dd><sw-badge kind=${e.status==="online"?"live":e.status==="offline"?"offline":"unknown"}></sw-badge></dd>
              ${e.standalone?r`<dt>${M("section")}</dt><dd>${M("manual")} · ${M("noRecorder")}</dd>`:r`<dt>${a("ערוץ")}</dt><dd>${e.channel} · <span class="ltr">track ${e.main_track??"?"}</span></dd>
              <dt>${a("שם במקליט")}</dt><dd>${e.name_source||"—"}</dd>`}
              <dt>${a("זרם ראשי")}</dt><dd>${s?`${s.resolution??""} · ${s.fps??"?"} fps · ${s.bitrate_kbps??"?"} kbps`:a("לא נבדק")}</dd>
              ${e.standalone?l:r`<dt>${a("זמן מקור")}</dt><dd>${b("videoCopy.sourceTime")}</dd>`}
              <dt>${a("נראתה לאחרונה")}</dt><dd>${e.last_seen_at?e.last_seen_at.replace("T"," ").replace("Z"," UTC"):"—"}</dd>
            </dl>
            ${i}
          </div>
        </details>
        ${n!==l?r`<details class="acc" data-acc-osd>
              <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${a("OSD — כיתוב על התמונה")}</span></summary>
              <div class="acc-content">${n}</div>
            </details>`:l}
        ${h.recording?r`<details class="acc" data-acc-schedules>
          <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${a("לוחות זימון והקלטה — כפי שמוגדר במקליט")}</span></summary>
          <div class="acc-content">
            <div class="note">${a("מתי כל זיהוי פעיל ומתי הערוץ מקליט (רציף / תנועה / אירוע) · עריכה דורשת הרשאה רגישה ונרשמת עם החזר")}</div>
            ${this.renderSchedules()}
          </div>
        </details>
        <details class="acc" data-acc-zones>
          <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${a("אזורי זיהוי ומסכות — כפי שמוגדר במקליט")}</span></summary>
          <div class="acc-content">${this.renderZones(e)}</div>
        </details>`:l}
        ${d!==l?r`<details class="acc" data-acc-reboot ?open=${this.rebootOpen||!!this.rebootMsg}>
              <summary><span class="lbl"><sw-icon class="chev" name="chevron" size=${14}></sw-icon>${y("section")}</span></summary>
              <div class="acc-content">${d}<self-heal-camera camera-id=${e.id}></self-heal-camera></div>
            </details>`:l}
      </div>`:l}
    </sw-drawer>`}renderDemo(){const e=O.find($=>$.id===this.cameraId)??O[0],t=e.state==="live"||e.state==="stale",s=_e[e.id]??"lobby",i=this.form,o=i==="phone",n=[...O.filter($=>$.floor===e.floor&&$.id!==e.id),...O.filter($=>$.floor!==e.floor)],d=D(this.originFor(e.id),O,e.id),c=v.timeline+v.gap+(o?v.phoneKeys+v.gap:0),h=o?K(this.box.w,Math.max(120,this.box.h-c)):this.pictureSize(this.box.h-c,null),f=o?0:Ie(this.box.h,n.length),w=o?Pe(this.box.h,h.h,!0,n.length):0,g=$=>r`<div class="tw" data-beside-cam=${$.id}><sw-camera-tile compact noLabel name=${$.name} state=${$.state} scene=${_e[$.id]??"lobby"} title=${$.name} @click=${()=>this.goCamera($.id)}></sw-camera-tile></div>`,S=r`<div class=${o?"pkeys":"vbar"} role="toolbar" aria-label=${a("פקדי מצלמה")} data-camera-bar data-player=${t?"playing":"error"}>
      ${t?r`${this.renderZoomGroup(o?20:18)}${o?l:r`<span class="sep"></span>`}`:l}
      <button type="button" data-demo-quality="main" aria-pressed=${String(this.profile==="main")} @click=${()=>this.profile="main"}>1440p</button>
      <button type="button" data-demo-quality="sub" aria-pressed=${String(this.profile==="sub")} @click=${()=>this.profile="sub"}>360p</button>
    </div>`;return r`<div class="cfit" data-fit data-form=${i} style="block-size:${this.box.h}px">
      <div class="cmain" data-main>
        <div class="cstage"><div class="video ${t?s:"off"} ${t&&xe({z:this.zoomZ})?"zoomed":""}" data-camera-picture @pointerdown=${this.onSwipeStart} @pointerup=${this.onSwipeEnd} @pointercancel=${this.onSwipeCancel} style="inline-size:${h.w}px;block-size:${h.h}px">
          ${t?r`<sw-zoom-surface data-demo-zoom label=${e.name} @zoom-change=${this.onZoom}><sw-scene kind=${s}></sw-scene><sw-scene slot="map" kind=${s}></sw-scene></sw-zoom-surface><div class="shade"></div><span class="demo">${a("דמו · אין שרת מחובר")}</span>
                <span class="stamp">2026-09-14 10:24:36</span>
                <span class="quality">${this.profile==="main"?"1440p · H.265":"360p · H.264"}</span>`:r`<div class="center"><div>
                <sw-icon name=${e.state==="offline"?"offline":"lock"} size=${32}></sw-icon>
                <span>${e.state==="offline"?a("המצלמה אינה מחוברת למקליט"):a("אין הרשאת צפייה במצלמה זו")}</span>
              </div></div>`}
          ${o&&d?r`<button type="button" class="vnav prev" data-camera-prev aria-label=${a("המצלמה הקודמת")} @click=${()=>this.goCamera(d.prev)}><sw-icon name="chevronBack" size=${20}></sw-icon></button>
                <button type="button" class="vnav next" data-camera-next aria-label=${a("המצלמה הבאה")} @click=${()=>this.goCamera(d.next)}><sw-icon name="chevron" size=${20}></sw-icon></button>`:l}
          ${o?l:S}
        </div></div>
        ${o?S:l}
        <div class="tl" data-camera-timeline data-ready="yes">
          <span class="livemark" ?data-off=${!t}><i></i>${t?a("חי"):a("מנותקת")}</span>
          <span class="now" dir="ltr">10:24</span>
          <sw-timeline compact .segments=${Nt} .events=${[]} .cursor=${624} .limit=${624} .windowMinutes=${1440} .viewStart=${0} .follow=${!1} @seek=${()=>L("/investigate/playback")}></sw-timeline>
        </div>
        ${w?r`<div class="beside-phone"><div class="sidehead"><h2>${a("באותה קומה")}</h2><span class="hnote">${e.floor}</span></div>
              <div class="cells" data-camera-beside style="--c:2;--r:${w}">${n.slice(0,w*2).map(g)}</div></div>`:l}
      </div>
      ${f?r`<div class="strip" data-camera-strip style="block-size:${this.box.h}px"><div class="sidehead"><h2>${a("באותה קומה")}</h2><span class="hnote">${e.floor}</span></div>
            <div class="cells" data-camera-beside style="--c:1;--r:${f}">${n.slice(0,f).map(g)}</div></div>`:l}
    </div>
    <sw-player-pop .open=${this.menuOpen} .anchor=${this.menuAnchor} heading=${a("עוד")} data-camera-menu @pop-close=${()=>this.menuOpen=!1}>
      ${this.menuOpen?r`<div class="menu">
            ${this.menuGo("map",a("הצגה במפה"),"map",()=>L("/explore/floors/f0"))}
            <hr />
            <p class="note">${a("נתוני הדגמה")}${e.ptz?"":` · ${a("PTZ ושמע אינם מוצגים במצלמה זו: היכולת לא אומתה. פקד שלא נתמך מוסתר או מוסבר, לא מדומה.")}`}</p>
          </div>`:l}
    </sw-player-pop>`}render(){const e=x(),t=e?null:O.find(g=>g.id===this.cameraId)??O[0],s=e?this.cam:null,i=e?s?.name??a("מצלמה"):t.name,o=s?this.placeOf(s):"",n=e?s?o||(s.standalone?M("noRecorder"):`${a("ערוץ {n}",{n:s.channel})} · ${s.name_source||""}`):"":`${t.floor} · ${a("נתוני הדגמה")}`,d=e?s?.id??this.cameraId:t.id,c=da(this.originFor(d),d),h=this.phone.matches,f=e?s?D(this.originFor(s.id),this.cams,s.id):null:D(this.originFor(t.id),O,t.id),w=s?s.status:null;return r`
      <sw-page heading=${i} subheading=${n} crumbs=${`${a("מצלמות")} | ${a("שידור חי")}`} backHref=${c.href} wide ?actions-inline=${!h} ?actions-stack=${!h} data-camera-form=${this.form} data-back-label=${c.label||l}>
        ${w&&w!=="online"?r`<sw-badge slot="actions" class="tb" data-camera-status kind=${w==="offline"?"offline":"unknown"}></sw-badge>`:l}
        ${e&&!s?l:this.renderToolbar({recordings:e?s&&!s.standalone?s.id:null:"",step:f,settings:!!s})}
        ${this.mapTicket&&s?r`<ticket-map-create open .element=${{pick:{resource:{type:"camera",id:s.id}},name:s.alias||s.name,floorName:""}} @close=${()=>this.mapTicket=!1}></ticket-map-create>`:l}
        ${e?this.renderApi():this.renderDemo()}
      </sw-page>
    `}};m.styles=[...ea,ks,ta];u([E()],m.prototype,"cameraId",2);u([p()],m.prototype,"mapTicket",2);u([p()],m.prototype,"cam",2);u([p()],m.prototype,"zones",2);u([p()],m.prototype,"zonesBusy",2);u([p()],m.prototype,"zonesError",2);u([p()],m.prototype,"motionEdit",2);u([p()],m.prototype,"motionConfirm",2);u([p()],m.prototype,"motionBusy",2);u([p()],m.prototype,"motionMsg",2);u([p()],m.prototype,"rec",2);u([p()],m.prototype,"osd",2);u([p()],m.prototype,"sched",2);u([p()],m.prototype,"schedError",2);u([p()],m.prototype,"schedTab",2);u([p()],m.prototype,"schedEdit",2);u([p()],m.prototype,"schedBusy",2);u([p()],m.prototype,"schedMsg",2);u([p()],m.prototype,"schedConfirm",2);u([p()],m.prototype,"smart",2);u([p()],m.prototype,"smartEdit",2);u([p()],m.prototype,"smartBusy",2);u([p()],m.prototype,"smartMsg",2);u([p()],m.prototype,"osdMsg",2);u([p()],m.prototype,"osdOutcome",2);u([p()],m.prototype,"renameTo",2);u([p()],m.prototype,"renameBusy",2);u([p()],m.prototype,"renameMsg",2);u([p()],m.prototype,"osdBusy",2);u([p()],m.prototype,"recMinutes",2);u([p()],m.prototype,"recBusy",2);u([p()],m.prototype,"recMsg",2);u([p()],m.prototype,"reboot",2);u([p()],m.prototype,"rebootOpen",2);u([p()],m.prototype,"rebootBusy",2);u([p()],m.prototype,"rebootMsg",2);u([p()],m.prototype,"source",2);u([p()],m.prototype,"sourceOpen",2);u([p()],m.prototype,"sourceMsg",2);u([p()],m.prototype,"zoneLayers",2);u([p()],m.prototype,"caps",2);u([p()],m.prototype,"capsError",2);u([p()],m.prototype,"cams",2);u([p()],m.prototype,"canConfigure",2);u([p()],m.prototype,"settings",2);u([p()],m.prototype,"error",2);u([p()],m.prototype,"loading",2);u([p()],m.prototype,"profile",2);u([p()],m.prototype,"transport",2);u([p()],m.prototype,"playerStatus",2);u([p()],m.prototype,"playerTransport",2);u([p()],m.prototype,"posterBust",2);u([Et("sw-live-player")],m.prototype,"player",2);u([p()],m.prototype,"castShown",2);u([p()],m.prototype,"castOpen",2);u([p()],m.prototype,"castNote",2);u([p()],m.prototype,"zoomZ",2);u([p()],m.prototype,"pipOn",2);u([p()],m.prototype,"wakePref",2);u([p()],m.prototype,"gear",2);u([p()],m.prototype,"menuOpen",2);u([p()],m.prototype,"menuAnchor",2);u([p()],m.prototype,"box",2);u([p()],m.prototype,"floors",2);u([p()],m.prototype,"rooms",2);u([p()],m.prototype,"roomInfo",2);u([p()],m.prototype,"roomBusy",2);u([p()],m.prototype,"roomMsg",2);u([p()],m.prototype,"day",2);u([p()],m.prototype,"nowMs",2);u([p()],m.prototype,"muted",2);u([p()],m.prototype,"snapBusy",2);m=u([oe("live-camera")],m);export{m as LiveCamera};
