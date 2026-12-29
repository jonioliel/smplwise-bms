import"./sw-lang-prefs-YCZCqDay.js";import{n as h,o as p,a as $,oy as O,oz as P,oA as C,oB as L,A as d,cv as n,oC as D,b as r,q as m,t as v,y as o,u as z,oD as E,oE as k,oF as _}from"./index-D41VHIkH.js";import{r as W,s as j,o as S,W as b,a as A,b as N,i as T}from"./wiskey-prefs-CL_ULnk5.js";import"./sw-remote-sessions-DgcddmNP.js";import"./sw-logo-art-PLtEZJxU.js";import"./remote-Be3ihY6G.js";var I=Object.defineProperty,U=Object.getOwnPropertyDescriptor,y=(e,t,a,i)=>{for(var s=i>1?void 0:i?U(t,a):t,l=e.length-1,c;l>=0;l--)(c=e[l])&&(s=(i?c(t,a,s):c(s))||s);return i&&s&&I(t,a,s),s};let u=class extends ${constructor(){super(...arguments),this.policy=O(),this.busy=!1,this.failed=!1}connectedCallback(){super.connectedCallback(),P().then(e=>this.policy=e)}async pick(e){this.busy=!0,this.failed=!1;try{this.policy=await C(L(e.value))}catch{this.failed=!0}finally{this.busy=!1,e.value=this.policy?.personal??""}}render(){const e=this.policy,t=e?.personal??"",a=["auto","webrtc","mse"];return r`
      <div class="row">
        <label for="vid-transport">${n("העברת וידאו חי")}</label>
        <select id="vid-transport" data-my-video-transport ?disabled=${this.busy||!e} @change=${i=>void this.pick(i.target)}>
          <option value="" ?selected=${t===""}>${n("כמו ההגדרה של המערכת ({mode})",{mode:D(e?.installation??"auto")})}</option>
          ${a.map(i=>r`<option value=${i} ?selected=${t===i}>${D(i)}</option>`)}
        </select>
      </div>
      <p class="note" data-my-video-note>${n("חל על כל המסכים ועל כל מכשיר שבו נכנסים בחשבון הזה.")}</p>
      ${e?d:r`<p class="note" data-my-video-unavailable>${n("ההגדרה האישית אינה זמינה כרגע")}</p>`}
      ${this.failed?r`<p class="err" role="alert" data-my-video-error>${n("השמירה נכשלה")}</p>`:d}
    `}};u.styles=h`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 44px;
    }
    label {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    select {
      min-block-size: 32px;
      max-inline-size: 60%;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    select:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .note {
      margin: 2px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      margin: 4px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
  `;y([p()],u.prototype,"policy",2);y([p()],u.prototype,"busy",2);y([p()],u.prototype,"failed",2);u=y([m("sw-video-prefs")],u);var K=Object.defineProperty,R=Object.getOwnPropertyDescriptor,x=(e,t,a,i)=>{for(var s=i>1?void 0:i?R(t,a):t,l=e.length-1,c;l>=0;l--)(c=e[l])&&(s=(i?c(t,a,s):c(s))||s);return i&&s&&K(t,a,s),s};let f=class extends ${constructor(){super(...arguments),this.failed=!1,this.busy=!1}connectedCallback(){super.connectedCallback(),W().then(()=>this.requestUpdate())}async pick(e,t){this.busy=!0,this.failed=!1;try{await j(e,t.value===""?null:t.value)}catch{this.failed=!0}finally{this.busy=!1,t.value=S()[e]??"",this.requestUpdate()}}defaultLabel(e){return e===b?n("ברירת מחדל"):n("ברירת מחדל ({value})",{value:e})}render(){const e=S(),t=T(),a=e.density??"",i=e.wall??"";return r`
      <div class="row">
        <label for="wk-density">${n("כרטיסים בסקירה")}</label>
        <select id="wk-density" data-my-wiskey-density ?disabled=${this.busy} @change=${s=>void this.pick("density",s.target)}>
          <option value="" ?selected=${a===""}>${t.density===b?n("ברירת מחדל (אוטומטי)"):this.defaultLabel(t.density)}</option>
          <option value=${b} ?selected=${a===b}>${n("אוטומטי")}</option>
          ${A.map(s=>r`<option value=${s} ?selected=${a===s}>${s}</option>`)}
        </select>
      </div>
      <div class="row">
        <label for="wk-wall">${n("מצלמות בקיר")}</label>
        <select id="wk-wall" data-my-wiskey-wall ?disabled=${this.busy} @change=${s=>void this.pick("wall",s.target)}>
          <option value="" ?selected=${i===""}>${this.defaultLabel(t.wall)}</option>
          ${N.map(s=>r`<option value=${s} ?selected=${i===s}>${s}</option>`)}
        </select>
      </div>
      <p class="note" data-my-wiskey-note>${n("נקודת פתיחה בכל טעינה. שינוי בתוך WisKey אינו נשמר.")}</p>
      ${this.failed?r`<p class="err" role="alert" data-my-wiskey-error>${n("השמירה נכשלה")}</p>`:d}
    `}};f.styles=h`
    :host {
      display: block;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      min-block-size: 44px;
    }
    label {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    select {
      min-block-size: 32px;
      max-inline-size: 60%;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    select:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .note {
      margin: 2px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .err {
      margin: 4px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
  `;x([p()],f.prototype,"failed",2);x([p()],f.prototype,"busy",2);f=x([m("sw-wiskey-prefs")],f);const V={activity:v("פעילות"),steps:v("צעדים"),altitude:v("גובה"),battery:v("סוללה"),network:v("רשת"),beacon:v("משואה"),app_state:v("מצב האפליקציה"),location:v("מיקום")},q={always:"nativeDevice.authAlways",when_in_use:"nativeDevice.authWhenInUse",denied:"nativeDevice.authDenied",not_determined:"nativeDevice.authNotDetermined"},Y={on:"nativeDevice.sensorOn",off:"nativeDevice.sensorOff",unavailable:"nativeDevice.sensorUnavailable"};function B(e){return V[e]??e}function F(e){const t=Y[e];return t?o(t):e}function H(e){if(e===null)return o("nativeDevice.unknown");const t=q[e];return t?o(t):e}function G(e,t=z()){if(e===null)return o("nativeDevice.never");const a=Date.parse(e);return Number.isNaN(a)?e:new Date(a).toLocaleString(t)}function J(e,t=z()){const a=[{key:"status",label:o("nativeDevice.status"),value:e.registered?o("nativeDevice.registered"):o("nativeDevice.notRegistered")}];if(!e.registered)return a;if(a.push({key:"name",label:o("nativeDevice.name"),value:e.name??o("nativeDevice.unknown")}),a.push({key:"location_auth",label:o("nativeDevice.locationAuth"),value:H(e.location_auth)}),a.push({key:"precise",label:o("nativeDevice.precise"),value:e.precise===null?o("nativeDevice.unknown"):e.precise?o("nativeDevice.yes"):o("nativeDevice.no")}),a.push({key:"last_event_at",label:o("nativeDevice.lastEvent"),value:G(e.last_event_at,t)}),e.sensors)for(const[i,s]of Object.entries(e.sensors))a.push({key:`sensor:${i}`,label:`${o("nativeDevice.sensors")}: ${B(i)}`,value:F(s)});return a}var M=Object.defineProperty,Q=Object.getOwnPropertyDescriptor,g=(e,t,a,i)=>{for(var s=i>1?void 0:i?Q(t,a):t,l=e.length-1,c;l>=0;l--)(c=e[l])&&(s=(i?c(t,a,s):c(s))||s);return i&&s&&M(t,a,s),s};let w=class extends ${constructor(){super(...arguments),this.status=null,this.loading=!0}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.loading=!0,this.status=await E(),this.loading=!1}render(){return this.loading?r`<div class="muted" data-device-loading>${o("nativeDevice.loading")}</div>`:this.status?r`
      <div data-native-device>
        ${J(this.status).map(e=>r`<div class="row" data-device-row=${e.key}><span class="lbl">${e.label}</span><bdi>${e.value}</bdi></div>`)}
        <div class="actions">
          ${k("openLocationSettings")?r`<sw-button size="sm" data-device-open-location @click=${()=>_("openLocationSettings")}>${o("nativeDevice.openLocation")}</sw-button>`:d}
          ${k("openSensorSettings")?r`<sw-button size="sm" data-device-open-sensors @click=${()=>_("openSensorSettings")}>${o("nativeDevice.openSensors")}</sw-button>`:d}
        </div>
      </div>`:d}};w.styles=h`
    :host { display: block; }
    .row { display: flex; justify-content: space-between; gap: var(--sw-space-3, 12px); padding: 6px 0; font-size: var(--sw-text-sm, 13px); }
    .row .lbl { color: var(--sw-text-3); }
    .row bdi { text-align: end; }
    .muted { color: var(--sw-text-3); font-size: var(--sw-text-sm, 13px); }
    .actions { display: flex; gap: var(--sw-space-2, 8px); flex-wrap: wrap; margin-top: var(--sw-space-2, 8px); }
  `;g([p()],w.prototype,"status",2);g([p()],w.prototype,"loading",2);w=g([m("sw-native-device-card")],w);
