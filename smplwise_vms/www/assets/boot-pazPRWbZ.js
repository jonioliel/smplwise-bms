const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{_ as Z}from"./sw-logo-art-PLtEZJxU.js";import{n as T,E as f,a as A,t as n,b as o,q as F,I as J,ph as b,o as p,eO as g,pi as q,pj as I,pk as N,pl as W,pm as Q,pn as ee,po as te,pp as se,H as ae,pq as L,pr as oe,ps as C,pt as re,pu as ie,pv as O,pw as ne,x as D,px as le,C as x,A as c,y as _,B as $,py as w,pz as de,iA as ce,pA as pe,pB as he,pC as H,pD as ue,pE as fe,pF as me,pG as E,pH as we,pI as K,pJ as be,pK as ye,pL as ve,pM as ge,pN as xe,pO as ke,pP as $e}from"./index-DMovrgfE.js";import{l as a}from"./local-identity-RGL4XpPV.js";import{l as Ee,f as _e,s as Pe,o as Ce}from"./android-download-D4OJXN5q.js";import"./sw-second-factor-DtprFkZh.js";import"./sw-passkeys-Bo-9ppd2.js";import"./qrcode-CWKHzRGU.js";import"./load-state-B_LoRNa2.js";import"./load-state-logic-BQY85pC8.js";import"./second-factor-VYW9vkEH.js";import"./passkey-only-7E4NNRnV.js";import"./step-up-passkey-CtvqN6Dy.js";import"./confirm-dialog-Bb5HDm6b.js";var Oe=Object.defineProperty,Se=Object.getOwnPropertyDescriptor,X=(e,t,s,r)=>{for(var i=r>1?void 0:r?Se(t,s):t,h=e.length-1,m;h>=0;h--)(m=e[h])&&(i=(r?m(t,s,i):m(i))||i);return r&&i&&Oe(t,s,i),i};let P=class extends A{constructor(){super(...arguments),this.busy=!1}render(){return o`<sw-state-panel state="stale" data-arx-reconnect heading=${n("אין חיבור לשרת")}
      hint=${n("הכניסה שלך נשמרה. מנסה להתחבר שוב…")} actionLabel=${this.busy?n("מנסה להתחבר…"):n("נסה עכשיו")}
      @action=${()=>this.dispatchEvent(new CustomEvent("arx-reconnect-now"))}></sw-state-panel>`}};P.styles=T`
    :host {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      padding: var(--sw-s-4);
      /* an installed app: clear of the notch, the status bar and the home indicator (a browser without env() keeps the line above) */
      padding: max(var(--sw-s-4), env(safe-area-inset-top)) max(var(--sw-s-4), env(safe-area-inset-right))
        max(var(--sw-s-4), env(safe-area-inset-bottom)) max(var(--sw-s-4), env(safe-area-inset-left));
      box-sizing: border-box;
      font-family: var(--sw-font);
      color: var(--sw-text);
      background: var(--sw-bg);
    }
  `;X([f({type:Boolean})],P.prototype,"busy",2);P=X([F("arx-reconnect")],P);async function v(e,t){let s;try{s=await fetch(e,{...t,credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json",...t.headers??{}}})}catch{throw new b("network",a("network"))}const r=await s.json().catch(()=>null);if(!s.ok&&s.status!==202)throw new b(r?.code??`http_${s.status}`,r?.user_message||a("unexpected"),s.status);return{status:s.status,data:r}}async function ze(e,t){const s=await v("api/v1/auth/local/sign-in",{method:"POST",body:JSON.stringify({username:e,password:t})});return s.status===202?{second_factor:"required",...s.data?.methods?{methods:s.data.methods}:{}}:s.data}async function Me(){const e=await v("api/v1/auth/local/sign-in/passkey/options",{method:"POST",body:"{}"}),t=await J(e.data.publicKey);return(await v("api/v1/auth/local/sign-in/passkey",{method:"POST",body:JSON.stringify({credential:t})})).data}async function Le(){const e=await v("api/v1/auth/local/passkey/options",{method:"POST",body:"{}"}),t=await J(e.data.publicKey);return(await v("api/v1/auth/local/passkey",{method:"POST",body:JSON.stringify({credential:t})})).data}async function Ue(e){return(await v("api/v1/auth/local/sign-in/second-factor",{method:"POST",body:JSON.stringify({code:e.replace(/\s+/g,"")})})).data}async function Te(e,t){return(await v("api/v1/auth/local/set-password",{method:"POST",body:JSON.stringify({token:e,password:t})})).data}async function Ae(e){await v("api/v1/auth/local/reset/request",{method:"POST",body:JSON.stringify({username:e})})}async function Fe(e,t,s){return(await v("api/v1/auth/local/reset/confirm",{method:"POST",body:JSON.stringify({username:e,code:t.replace(/[\s-]+/g,""),password:s})})).data}async function Re(e,t,s){await v("api/v1/auth/local/password",{method:"PUT",body:JSON.stringify({current_password:e,new_password:t})})}async function R(){try{const e=await fetch("api/v1/me",{credentials:"same-origin",cache:"no-store"});if(!e.ok)return null;const t=await e.json();return t?.user?.source==="local"?t:null}catch{return null}}function qe(e=window.location.hash){const t=/^#\/welcome\?(?:.*&)?t=([A-Za-z0-9_-]{20,128})(?:&|$)/.exec(e);return t?t[1]:null}function Ie(e=window.location.hash){const t=/^#\/welcome\?(?:.*&)?u=([a-z0-9._-]{1,64})(?:&|$)/.exec(e);return t?t[1]:""}function Ne(){try{window.history.replaceState(null,"",window.location.pathname+window.location.search)}catch{}}var We=Object.defineProperty,De=Object.getOwnPropertyDescriptor,d=(e,t,s,r)=>{for(var i=r>1?void 0:r?De(t,s):t,h=e.length-1,m;h>=0;h--)(m=e[h])&&(i=(r?m(t,s,i):m(i))||i);return r&&i&&We(t,s,i),i};const V="arx.login.mode";function He(){try{return window.localStorage.getItem(V)==="local"?"local":"infra"}catch{return"infra"}}const Be={idle:n("ננעלת לאחר חוסר פעילות. יש להיכנס שוב."),expired:n("הכניסה פגה. יש להיכנס שוב."),logout:n("יצאת מ־SmplWise Arx."),logout_unconfirmed:n("יצאת מ־SmplWise Arx במכשיר הזה. השרת לא אישר את היציאה."),everywhere:n("יצאת מ־SmplWise Arx בכל המכשירים."),everywhere_unknown:n('יצאת מ־SmplWise Arx במכשיר הזה. לא ידוע אם שאר המכשירים נותקו. אחרי כניסה אפשר לבדוק ב"הכניסות שלי".'),revoked:n("הכניסה במכשיר הזה נותקה מרשימת הכניסות מרחוק. יש להיכנס שוב."),unsaved:n("הדפדפן לא הצליח לשמור את הכניסה (ייתכן שהאחסון שלו מלא או חסום). יש להיכנס שוב.")};let l=class extends A{constructor(){super(...arguments),this.notice="",this.noticeKind="info",this.localEnabled=!1,this.initialMode="",this.presetUser="",this.passkeyFirst=!1,this.recoveryReenrol=!1,this.factorMethods=["totp"],this.mode="infra",this.step=O()?"henrol":q()?"factor":"credentials",this.resetUser="",this.busy=!1,this.error="",this.mfaName="",this.recoveryCode=!1,this.passkeyChosen=!1,this.haMethods=I(),this.haPasskeyOrigin=N(),this.enrolOrigin=W(),this.offer=null,this.flow=null}connectedCallback(){super.connectedCallback(),this.stopBrand=Q(()=>this.requestUpdate()),ee(),this.localEnabled&&(this.mode=this.initialMode||He())}disconnectedCallback(){this.stopBrand?.(),super.disconnectedCallback()}setMode(e){if(!this.busy){this.mode=e,this.error="";try{window.localStorage.setItem(V,e)}catch{}this.updateComplete.then(()=>this.usernameEl?.focus())}}signedIn(){this.dispatchEvent(new CustomEvent("arx-signed-in",{bubbles:!0,composed:!0}))}signedInPlatform(){this.dispatchEvent(new CustomEvent("arx-signed-in",{bubbles:!0,composed:!0,detail:{platform:!0}}))}async afterLocal(e){const s=(await R())?.local_identity?.gate??null;if(e||s==="change"){this.step="change";return}if(s==="enrol"){this.step="enrol";return}this.signedIn()}async onLocalCredentials(e,t){await this.run(async()=>{const s=await ze(e,t);if(s.second_factor==="required"){this.factorMethods=s.methods?.length?s.methods:["totp"],this.step="lfactor",await this.updateComplete,this.codeEl?.focus();return}await this.afterLocal(!!s.must_change_password)},!1),this.error&&this.passwordEl&&(this.passwordEl.value="",this.passwordEl.focus())}async onPasskeyFactor(){this.busy||await this.run(async()=>{const e=await Me();await this.afterLocal(!!e.must_change_password)},!1)}async onHaPasskeyFactor(){this.busy||await this.run(async()=>{await te(),this.signedInPlatform()})}async onEnrolPasskey(){this.busy||await this.run(async()=>{await se(),this.signedInPlatform()})}enrolHere(){if(!this.enrolOrigin)return!1;try{const e=new URL(this.enrolOrigin);return e.origin===window.location.origin&&ae(e.hostname,window.location.hostname)}catch{return!1}}async onPasskeySignIn(){this.busy||await this.run(async()=>{const e=await Le();await this.afterLocal(!!e.must_change_password)},!1)}async onChange(e){e.preventDefault();const t=this.currentEl?.value??"",s=this.nextEl?.value??"";if(s!==(this.againEl?.value??"")){this.error=a("mismatch");return}await this.run(async()=>{await Re(t,s),await this.afterLocal(!1)},!1)}openForgot(){this.busy||(this.resetUser=this.usernameEl?.value.trim()??"",this.error="",this.notice="",this.step="forgot",this.updateComplete.then(()=>this.runameEl?.focus()))}async onForgot(e){e.preventDefault();const t=this.runameEl?.value.trim()??this.resetUser;if(!t){this.error=a("fillUsername");return}await this.run(async()=>{await Ae(t),this.resetUser=t,this.step="reset",await this.updateComplete,this.rcodeEl?.focus()},!1)}async onReset(e){e.preventDefault();const t=this.rcodeEl?.value.replace(/[\s-]+/g,"")??"",s=this.nextEl?.value??"";if(!t||!s||!(this.againEl?.value??"")){this.error=a("fillCode");return}if(s!==(this.againEl?.value??"")){this.error=a("mismatch");return}await this.run(async()=>{const r=await Fe(this.resetUser,t,s);this.step="credentials",this.mode="local",this.noticeKind="info";const i=r.must_enrol?a("resetEnrol"):a("resetDone");await this.updateComplete,this.notice=i,this.usernameEl&&(this.usernameEl.value=this.resetUser),this.passwordEl?.focus()},!1),this.error&&this.rcodeEl&&this.step==="reset"&&this.rcodeEl.select()}firstUpdated(){this.usernameEl?.focus(),Ee(navigator.userAgent,L()).then(e=>this.offer=e)}async onCredentials(e){e.preventDefault();const t=this.usernameEl?.value.trim()??"",s=this.passwordEl?.value??"";if(!t||!s){this.error=this.mode==="local"?a("fillBoth"):n("יש למלא שם משתמש וסיסמה.");return}if(this.localEnabled&&this.mode==="local"){await this.onLocalCredentials(t,s);return}await this.run(async()=>{this.flow||(this.flow=(await oe()).flow),await this.handle(await C(this.flow,{username:t,password:s}))})}async onCode(e){e.preventDefault();const t=this.codeEl?.value.replace(/\s+/g,"")??"";if(!t){this.error=n("יש להזין את קוד האימות.");return}if(this.step==="lfactor"){const s=this.recoveryCode;await this.run(async()=>{const r=await Ue(t);if(s&&this.recoveryReenrol&&!r.must_change_password){this.step="enrol";return}await this.afterLocal(!!r.must_change_password)},!1),this.error&&this.codeEl&&(this.codeEl.value="");return}if(this.step==="factor"){const s=this.recoveryCode;await this.run(async()=>{if(await re(t),s&&this.recoveryReenrol){this.step="enrol";return}this.signedInPlatform()});return}await this.run(async()=>this.handle(await C(this.flow,{code:t})))}async handle(e){if(e.kind==="done"){try{await ie(this.flow,e.code)}catch(t){if(t instanceof b&&t.code==="second_factor_required"){this.haMethods=I(),this.haPasskeyOrigin=N(),this.step="factor",this.error="",await this.updateComplete,this.codeEl?.focus();return}if(t instanceof b&&t.code==="second_factor_enrollment_required"&&O()){this.enrolOrigin=W(),this.step="henrol",this.error="",await this.updateComplete,this.renderRoot.querySelector("[data-arx-enrol-passkey-create]")?.focus();return}throw t}this.signedInPlatform();return}if(e.step==="mfa"||e.step==="select_mfa_module"){if(e.step==="select_mfa_module"){await this.handle(await C(this.flow,{}));return}const t=this.step!=="mfa";this.step="mfa",this.mfaName=e.mfaName??"",this.error=t?"":e.error??"",!t&&this.codeEl&&(this.codeEl.value=""),await this.updateComplete,this.codeEl?.focus();return}this.error=e.error??ne("invalid_auth"),this.passwordEl&&(this.passwordEl.value="",this.passwordEl.focus())}async run(e,t=!0){this.busy=!0,this.error="",this.notice="";try{await e()}catch(s){if(this.error=s instanceof b?s.message:s instanceof D?a("passkeyCancelled"):n("שגיאה לא צפויה. נסה שוב."),s instanceof b&&s.code==="code_invalid"&&(this.error=a("resetCodeInvalid")),!t){this.step==="lfactor"&&s instanceof b&&["second_factor_expired","second_factor_locked"].includes(s.code)&&(this.step="credentials");return}if(s instanceof D||this.step==="henrol"&&s instanceof b&&s.code==="second_factor_enrollment_required"&&O())return;(!(s instanceof b)||!["network","ha_unavailable","second_factor_invalid","passkey_not_offered"].includes(s.code))&&this.restart(!1)}finally{this.busy=!1}}restart(e=!0){this.mode!=="local"&&(this.step==="factor"||this.step==="henrol"||q())&&le(),this.flow=null,this.step="credentials",this.recoveryCode=!1,this.passkeyChosen=!1,this.haMethods=["totp"],this.haPasskeyOrigin=null,this.enrolOrigin=null,e&&(this.error="")}haPasskeyHere(){return this.haMethods.includes("passkey")&&!!this.haPasskeyOrigin&&this.haPasskeyOrigin===window.location.origin}haPasskeyOnly(){return this.step==="factor"&&this.haMethods.includes("passkey")&&!this.haMethods.includes("totp")}methods(){if(this.step==="factor")return this.haMethods.includes("passkey")?this.haMethods.includes("totp")?["totp",...x()&&this.haPasskeyHere()?["passkey"]:[],"recovery"]:[]:["totp","recovery"];if(this.step!=="lfactor")return[];const e=this.factorMethods.includes("totp");return[...e?["totp"]:[],...this.factorMethods.includes("passkey")&&x()?["passkey"]:[],...e?["recovery"]:[]]}async chooseMethod(e){this.passkeyChosen=e==="passkey",this.recoveryCode=e==="recovery",this.error="",this.codeEl&&(this.codeEl.value=""),await this.updateComplete,e==="passkey"?this.renderRoot.querySelector("[data-arx-passkey-factor]")?.focus():this.codeEl?.focus()}renderMethods(){const e=this.methods();if(e.length<2)return c;const t=this.passkeyChosen?"passkey":this.recoveryCode?"recovery":"totp",s={totp:e.length>2?$("אפליקציה"):$("קוד מהאפליקציה"),passkey:$("מפתח גישה"),recovery:_("secondFactor.recoveryCodeLabel")};return o`<div class="modes methods n${e.length}" role="group" aria-label=${$("דרך האימות")} data-arx-methods>
      ${e.map(r=>o`<button type="button" class="mode ${r===t?"on":""}" aria-pressed=${r===t?"true":"false"} ?disabled=${this.busy}
        data-arx-method=${r} @click=${()=>void this.chooseMethod(r)}>${s[r]}</button>`)}
    </div>`}renderOffer(){const e=this.offer;if(!e)return c;const t=Ce(navigator.language);return o`<div class="app-download" data-arx-android-download-box>
      <a href=${e.url} rel="noopener noreferrer" download data-arx-android-download>${t.link}</a>
      ${e.version?o`<span data-arx-android-version>${t.version} <bdi>${e.version}</bdi>${e.size?o` <bdi data-arx-android-size>(${_e(e.size)})</bdi>`:c}</span>`:c}
      ${Pe(e)?o`<p class="reinstall" role="note" data-arx-android-reinstall>${t.reinstall}</p>`:c}
      ${e.sha256?o`<details data-arx-android-sha><summary>${t.sha}</summary><code>${e.sha256}</code></details>`:c}
    </div>`}render(){const e=this.notice?Be[this.notice]??this.notice:"";return o`<main class="card" aria-labelledby="arx-title">
      ${(()=>{const t=!!(w().files.light||w().files.dark);return o`<div class="lhead" data-arx-brand>
          <sw-brand kind="company" .h=${46} .maxw=${220} data-arx-company-logo></sw-brand>
          ${t?o`<span class="lsep" aria-hidden="true"></span>`:c}
          <sw-brand kind="product" stacked decorative .h=${t?60:84} data-arx-product-logo></sw-brand>
          <span class="sr">SmplWise Arx</span>
          ${w().wl.enabled&&(w().wl.name||w().wl.contact||w().wl.files.light||w().wl.files.dark)?o`<div class="linst" data-arx-installer>
                <sw-brand kind="installer" .h=${30} .maxw=${180} data-arx-installer-logo></sw-brand>
                ${w().wl.name?o`<b data-arx-installer-name>${w().wl.name}</b>`:c}
                ${w().wl.contact?o`<span data-arx-installer-contact>${w().wl.contact}</span>`:c}
              </div>`:c}
          <small>${n("גישה מרחוק מאובטחת")}</small>
        </div>`})()}
      <div>
        <h1 id="arx-title">${this.step==="credentials"?this.localEnabled?a("signInTitle"):n("כניסה"):this.step==="enrol"?a("enrolTitle"):this.step==="change"?a("changeTitle"):this.step==="forgot"||this.step==="reset"?a("forgotTitle"):n("אימות דו־שלבי")}</h1>
        <p class="sub">${this.step==="forgot"?a("forgotSub"):this.step==="reset"?a("resetSub"):(this.step==="factor"||this.step==="lfactor")&&this.recoveryCode?_("secondFactor.recoveryLoginPrompt"):this.step==="factor"?this.passkeyChosen||this.haPasskeyOnly()?a("passkeyUse"):_("secondFactor.loginPrompt"):this.step==="lfactor"?this.factorMethods.includes("totp")&&!this.passkeyChosen?a("codePrompt"):a("passkeyUse"):this.step==="enrol"?a("enrolSub"):this.step==="henrol"?$("מנהל המערכת דורש אימות דו־שלבי לחשבון הזה. אפשר להוסיף עכשיו מפתח גישה במכשיר הזה, והוא ישמש לאימות בכניסות הבאות."):this.step==="change"?a("changeSub"):this.localEnabled&&this.mode==="local"&&this.step==="credentials"?a("signInSubLocal"):this.step==="mfa"?o`${n("הזן את הקוד מ")}${this.mfaName?o`<bdi>${this.mfaName}</bdi>`:n("אפליקציית האימות")} ${n("שמוגדרת בחשבון שלך.")}`:n("היכנס עם שם המשתמש והסיסמה שלך.")}</p>
      </div>
      ${this.localEnabled&&this.step==="credentials"?o`<div class="modes" role="tablist" data-arx-login-modes>
            <button type="button" role="tab" class="mode ${this.mode==="local"?"on":""}" aria-selected=${this.mode==="local"?"true":"false"} data-arx-mode="local" @click=${()=>this.setMode("local")}>${a("modeLocal")}</button>
            <button type="button" role="tab" class="mode ${this.mode==="infra"?"on":""}" aria-selected=${this.mode==="infra"?"true":"false"} data-arx-mode="infra" @click=${()=>this.setMode("infra")}>${a("modeInfra")}</button>
          </div>`:c}
      ${e&&!this.error?o`<div class="msg ${this.noticeKind==="error"?"error":""}" role="status" data-arx-notice>${e}</div>`:c}
      ${this.error?o`<div class="msg error" role="alert" data-arx-error>${this.error}</div>`:c}
      ${this.step==="enrol"?o`<sw-second-factor data-arx-enrol></sw-second-factor>
            <sw-passkeys data-arx-enrol-passkey></sw-passkeys>
            <button type="button" data-arx-enrol-continue ?disabled=${this.busy} @click=${()=>window.location.reload()}>${a("continue")}</button>`:this.step==="change"?o`<form @submit=${this.onChange} novalidate data-arx-change>
            <label>${a("currentPassword")}<input id="current" class="ltr" type="password" autocomplete="current-password" required ?disabled=${this.busy} /></label>
            <label>${a("newPassword")}<input id="next" class="ltr" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <label>${a("repeatPassword")}<input id="again" class="ltr" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-change-save>${this.busy?a("saving"):a("save")}</button>
          </form>`:this.step==="forgot"?o`<form @submit=${this.onForgot} novalidate data-arx-forgot-form>
            <label>${a("username")}<input id="runame" class="ltr" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" .value=${this.resetUser} required ?disabled=${this.busy} /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-send-code>${this.busy?a("sending"):a("sendCode")}</button>
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${a("back")}</button>
          </form>`:this.step==="reset"?o`<form @submit=${this.onReset} novalidate data-arx-reset-form>
            <label>${a("resetCode")}<input id="rcode" class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="8" required ?disabled=${this.busy} /></label>
            <label>${a("newPassword")}<input id="next" class="ltr" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <label>${a("repeatPassword")}<input id="again" class="ltr" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-reset-save>${this.busy?a("saving"):a("resetSave")}</button>
            <span class="hint" data-arx-no-code>${a("noCodeHint")}</span>
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.step="forgot"} data-arx-resend>${a("resendCode")}</button>
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${a("back")}</button>
          </form>`:this.step==="credentials"?o`<form @submit=${this.onCredentials} novalidate>
            <label>${n("שם משתמש")}<input id="username" class="ltr" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" .value=${this.presetUser} required ?disabled=${this.busy} /></label>
            <label>${n("סיסמה")}<input id="password" class="ltr" name="password" type="password" autocomplete="current-password" required ?disabled=${this.busy} /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-submit>${this.busy?n("מתחבר…"):n("כניסה")}</button>
            ${this.localEnabled&&this.mode==="local"?o`<button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.openForgot()} data-arx-forgot>${a("forgot")}</button>`:c}
            ${this.localEnabled&&this.mode==="local"&&this.passkeyFirst&&x()?o`<span class="hint" aria-hidden="true">${a("passkeyOr")}</span>
                  <button type="button" class="secondary" ?disabled=${this.busy} @click=${()=>void this.onPasskeySignIn()} data-arx-passkey-signin>${this.busy?a("passkeyWaiting"):a("passkeySignIn")}</button>`:c}
          </form>`:this.step==="lfactor"&&!this.factorMethods.includes("totp")||this.step==="lfactor"&&this.passkeyChosen?o`${this.renderMethods()}<div class="passkey-only" data-arx-passkey-only>
            <button type="button" ?disabled=${this.busy||!x()} @click=${()=>void this.onPasskeyFactor()} data-arx-passkey-factor>${this.busy?a("passkeyWaiting"):a("passkeyUse")}</button>
            ${x()?c:o`<span class="hint">${a("passkeyUnsupported")}</span>`}
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${a("back")}</button>
          </div>`:this.step==="henrol"?o`<div class="passkey-only" data-arx-passkey-only data-arx-ha-enrol>
            <button type="button" ?disabled=${this.busy||!x()||!this.enrolHere()} @click=${()=>void this.onEnrolPasskey()} data-arx-enrol-passkey-create>${this.busy?a("passkeyWaiting"):$("הוספת מפתח גישה וכניסה")}</button>
            ${x()?this.enrolHere()?c:o`<span class="hint" data-arx-passkey-wrong-host>${a("passkeyWrongHost",{origin:this.enrolOrigin??""})}</span>`:o`<span class="hint">${a("passkeyUnsupported")}</span>`}
            <span class="hint" data-arx-enrol-other>${$("אפשר גם להפעיל אפליקציית אימות ב״החשבון שלי״ בכניסה מהרשת המקומית.")}</span>
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${a("back")}</button>
          </div>`:this.haPasskeyOnly()||this.step==="factor"&&this.passkeyChosen?o`${this.renderMethods()}<div class="passkey-only" data-arx-passkey-only data-arx-ha-passkey>
            <button type="button" ?disabled=${this.busy||!x()||!this.haPasskeyHere()} @click=${()=>void this.onHaPasskeyFactor()} data-arx-passkey-factor>${this.busy?a("passkeyWaiting"):a("passkeyUse")}</button>
            ${x()?this.haPasskeyHere()?c:o`<span class="hint" data-arx-passkey-wrong-host>${a("passkeyWrongHost",{origin:this.haPasskeyOrigin??""})}</span>`:o`<span class="hint">${a("passkeyUnsupported")}</span>`}
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${a("back")}</button>
          </div>`:o`${this.renderMethods()}<form @submit=${this.onCode} novalidate>
            <label>${this.recoveryCode?_("secondFactor.recoveryCodeLabel"):n("קוד אימות")}<input id="code" class="code" name="code" inputmode=${this.recoveryCode?"text":"numeric"}
              autocomplete="one-time-code" autocapitalize=${this.recoveryCode?"characters":"off"} spellcheck="false" placeholder=${this.recoveryCode?"XXXX-XXXX":""}
              maxlength="12" required ?disabled=${this.busy} data-arx-code /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-verify>${this.busy?n("בודק…"):n("אימות")}</button>
            <button type="button" class="link" ?disabled=${this.busy} @click=${()=>this.restart()}>${n("חזרה לכניסה")}</button>
          </form>`}
      <div class="foot">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /></svg>
        <span>${this.localEnabled&&this.mode==="local"?a("footLocal"):n("הסיסמה נבדקת מול תשתית המערכת ואינה נשמרת ב־Arx; ההרשאות שלך זהות להרשאותיך במערכת.")}</span>
      </div>
      ${this.renderOffer()}
      ${L()?o`<div class="app-servers"><button type="button" class="link" data-arx-switch-server @click=${()=>de()}>${n("החלף שרת")}</button></div>`:c}
    </main>`}};l.styles=T`
    :host {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      /* standalone (installed) iOS/Android: keep the card clear of the notch, status bar and home indicator */
      padding: max(16px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(16px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px));
      overflow: auto;
      box-sizing: border-box;
      font-family: var(--sw-font);
      color: var(--sw-text);
      background:
        radial-gradient(1200px 600px at 85% -10%, color-mix(in srgb, var(--sw-accent) 16%, transparent), transparent 60%),
        radial-gradient(900px 500px at 0% 110%, color-mix(in srgb, var(--sw-accent) 10%, transparent), transparent 60%),
        var(--sw-bg);
    }
    /* R5-SYSTEM-297: the card is the hero of the page - wider, deeper (shadow 3 + the light line), a 26/800 title, 48 px wells for the
       fields and a 48 px primary key; it materialises once (240 ms ease-out, fade + 10 px rise; a cross-fade under reduced motion) */
    .card {
      inline-size: min(420px, 100%);
      box-sizing: border-box;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-2xl, 22px);
      box-shadow: var(--sw-shadow-3), inset 0 1px 0 var(--sw-highlight);
      padding: 32px 28px 24px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      animation: login-in 240ms var(--sw-ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
    }
    @keyframes login-in {
      from {
        opacity: 0;
        transform: translateY(10px) scale(0.985);
      }
      to {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .card {
        animation: login-fade 160ms ease both;
      }
      @keyframes login-fade {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
    }
    /* LOGOS-295 (mockup v3.1): BOTH logos in the card head, centred - the company's on top (when one is set), the SmplWise logo below;
       with no company logo the SmplWise logo alone, larger. The sizes follow the administrator's scale (sw-brand). */
    .lhead {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding-block-end: 4px;
    }
    .lhead .lsep {
      inline-size: 56px;
      block-size: 1px;
      background: var(--sw-border-strong);
    }
    .linst {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      max-inline-size: 100%;
      text-align: center;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .linst b {
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
      overflow-wrap: anywhere;
      unicode-bidi: plaintext;
    }
    .linst span {
      overflow-wrap: anywhere;
      unicode-bidi: plaintext;
    }
    .lhead small {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .sr {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-3xl);
      font-weight: var(--sw-fw-bold);
      color: var(--sw-heading);
      letter-spacing: -0.03em;
      line-height: 1.15;
    }
    .sub {
      margin: 6px 0 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-md);
      line-height: 1.5;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading, var(--sw-text));
    }
    /* a field is a well (surface-2, no resting outline); the accent ring appears on focus */
    input {
      font: inherit;
      font-size: max(16px, var(--sw-fs-lg)); /* no zoom-on-focus on iOS */
      min-block-size: 48px;
      padding: 8px 14px;
      border-radius: var(--sw-r-md);
      border: 1px solid transparent;
      /* loop 2: the well is a real step down from the card (surface-2 pulled toward the border tone), so an empty field reads as a field */
      background: color-mix(in srgb, var(--sw-surface-2, var(--sw-surface)) 76%, var(--sw-border));
      color: var(--sw-text);
      box-sizing: border-box;
      inline-size: 100%;
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-border-strong) 60%, transparent);
      transition: border-color var(--sw-t-hover) var(--sw-ease-color), box-shadow var(--sw-t-hover) var(--sw-ease-color), background var(--sw-t-hover) var(--sw-ease-color);
    }
    input:focus-visible {
      outline: none;
      border-color: var(--sw-accent);
      background: var(--sw-surface);
      /* the same focus as every field of the product (sw-field): the accent outline and a soft halo */
      box-shadow: 0 0 0 3px var(--sw-accent-soft), 0 0 0 1px var(--sw-accent);
    }
    input.ltr {
      direction: ltr;
      text-align: start;
    }
    input.code {
      letter-spacing: 0.4em;
      text-align: center;
      font-size: var(--sw-fs-3xl);
      font-family: var(--sw-font-mono, ui-monospace, monospace);
    }
    button {
      font: inherit;
      min-block-size: 48px;
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-accent);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-weight: var(--sw-fw-bold);
      font-size: var(--sw-fs-lg);
      letter-spacing: -0.005em;
      cursor: pointer;
      box-shadow: var(--sw-shadow-primary);
      transition: background var(--sw-t-hover) var(--sw-ease-color), transform var(--sw-t-press) var(--sw-ease);
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    button:not(.link):active:not(:disabled) {
      transform: scale(var(--sw-press-scale));
      background: var(--sw-accent-hover, var(--sw-accent));
    }
    button:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
    }
    @media (hover: hover) and (pointer: fine) {
      button:hover:not(:disabled) {
        background: var(--sw-accent-hover, var(--sw-accent));
      }
    }
    button:disabled {
      opacity: 0.6;
      cursor: progress;
    }
    button.link {
      background: none;
      border: 0;
      color: var(--sw-accent-text, var(--sw-accent));
      min-block-size: 32px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      align-self: center;
      box-shadow: none;
    }
    .msg {
      border-radius: var(--sw-r-md);
      padding: 12px 14px;
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-medium);
      line-height: 1.5;
      background: var(--sw-accent-soft);
      color: var(--sw-text);
    }
    .msg.error {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--sw-danger) 30%, transparent);
    }
    .foot {
      border-block-start: 1px solid var(--sw-border);
      padding-block-start: 12px;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
      display: flex;
      gap: 8px;
      align-items: flex-start;
    }
    .foot svg {
      flex: none;
      margin-block-start: 1px;
    }
    /* a link-style button never takes the primary buttons' hover fill (a touch leaves :hover behind on phones,
       which turned "החלף שרת" into a blue block with invisible text - seen in the Android app) */
    button.link:hover:not(:disabled) {
      background: none;
      text-decoration: underline;
    }
    .app-download {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      margin-block-start: -8px;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .app-download a {
      color: var(--sw-accent-text, var(--sw-accent));
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-medium);
      min-block-size: 32px;
      display: inline-flex;
      align-items: center;
    }
    .app-download .reinstall {
      margin: 0;
      max-inline-size: 34ch;
      text-align: center;
      color: var(--sw-text-2);
    }
    .app-download details summary {
      cursor: pointer;
    }
    .app-download code {
      direction: ltr;
      display: block;
      word-break: break-all;
      font-family: var(--sw-font-mono, ui-monospace, monospace);
      user-select: all;
    }
    .modes {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px;
      padding: 4px;
      border-radius: var(--sw-r-md);
      background: var(--sw-surface-2, var(--sw-bg));
      border: 1px solid transparent;
    }
    button.mode {
      background: none;
      border: 0;
      color: var(--sw-text-2);
      min-block-size: 40px;
      font-weight: var(--sw-fw-semibold);
      font-size: var(--sw-fs-md);
      box-shadow: none;
    }
    button.mode.on {
      background: var(--sw-seg-key, var(--sw-surface));
      color: var(--sw-seg-key-ink, var(--sw-heading, var(--sw-text)));
      box-shadow: var(--sw-seg-thumb-shadow, var(--sw-shadow-2, none));
    }
    button.mode:hover:not(:disabled):not(.on) {
      background: none;
      color: var(--sw-text);
    }
    .hint {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
      line-height: 1.5;
    }
    .app-servers {
      display: flex;
      justify-content: center;
      margin-block-start: -8px;
    }
    /* USR2 phase 4: the passkey buttons sit under the primary action */
    button.secondary {
      background: var(--sw-surface);
      color: var(--sw-accent-text, var(--sw-accent));
    }
    button.secondary:hover:not(:disabled) {
      /* loop 2: the well is a real step down from the card (surface-2 pulled toward the border tone), so an empty field reads as a field */
      background: color-mix(in srgb, var(--sw-surface-2, var(--sw-surface)) 76%, var(--sw-border));
    }
    /* MFA-SCREENS-2510: the second step's methods chooser - the modes' look (the local / infrastructure switch), up to three keys */
    .modes.methods.n3 {
      grid-template-columns: 1fr 1fr 1fr;
    }
    .modes.methods button.mode {
      font-size: var(--sw-fs-sm);
      padding-inline: var(--sw-s-1);
    }
    .passkey-only {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    form > .hint[aria-hidden] {
      text-align: center;
    }
  `;d([f()],l.prototype,"notice",2);d([f()],l.prototype,"noticeKind",2);d([f({type:Boolean})],l.prototype,"localEnabled",2);d([f()],l.prototype,"initialMode",2);d([f()],l.prototype,"presetUser",2);d([f({type:Boolean})],l.prototype,"passkeyFirst",2);d([f({type:Boolean})],l.prototype,"recoveryReenrol",2);d([p()],l.prototype,"factorMethods",2);d([p()],l.prototype,"mode",2);d([p()],l.prototype,"step",2);d([p()],l.prototype,"resetUser",2);d([p()],l.prototype,"busy",2);d([p()],l.prototype,"error",2);d([p()],l.prototype,"mfaName",2);d([p()],l.prototype,"recoveryCode",2);d([p()],l.prototype,"passkeyChosen",2);d([p()],l.prototype,"haMethods",2);d([p()],l.prototype,"haPasskeyOrigin",2);d([p()],l.prototype,"enrolOrigin",2);d([p()],l.prototype,"offer",2);d([g("#username")],l.prototype,"usernameEl",2);d([g("#password")],l.prototype,"passwordEl",2);d([g("#code")],l.prototype,"codeEl",2);d([g("#current")],l.prototype,"currentEl",2);d([g("#next")],l.prototype,"nextEl",2);d([g("#again")],l.prototype,"againEl",2);d([g("#rcode")],l.prototype,"rcodeEl",2);d([g("#runame")],l.prototype,"runameEl",2);l=d([F("arx-login")],l);var je=Object.defineProperty,Je=Object.getOwnPropertyDescriptor,k=(e,t,s,r)=>{for(var i=r>1?void 0:r?Je(t,s):t,h=e.length-1,m;h>=0;h--)(m=e[h])&&(i=(r?m(t,s,i):m(i))||i);return r&&i&&je(t,s,i),i};let y=class extends A{constructor(){super(...arguments),this.token="",this.enabled=!0,this.minLength=12,this.username="",this.busy=!1,this.error=""}firstUpdated(){Ne(),this.pwEl?.focus()}async onSubmit(e){e.preventDefault();const t=this.pwEl?.value??"";if(t!==(this.againEl?.value??"")){this.error=a("mismatch");return}this.busy=!0,this.error="";try{const s=await Te(this.token,t);this.dispatchEvent(new CustomEvent("arx-password-set",{detail:{mustEnrol:s.must_enrol},bubbles:!0,composed:!0}))}catch(s){this.error=s instanceof b?s.message:a("unexpected")}finally{this.busy=!1}}render(){const e=this.enabled&&!!this.token;return o`<main class="card" aria-labelledby="w-title" data-arx-welcome>
      <h1 id="w-title">${a("welcomeTitle")}</h1>
      <p>${this.enabled?this.token?a("welcomeSub",{min:this.minLength}):a("welcomeNoToken"):a("welcomeOff")}</p>
      ${e&&this.username?o`<p data-arx-welcome-user>${ce("yourUser",{u:this.username})}</p>`:c}
      ${this.error?o`<div class="msg" role="alert" data-arx-welcome-error>${this.error}</div>`:c}
      ${e?o`<form @submit=${this.onSubmit} novalidate>
            ${this.username?o`<input type="text" name="username" autocomplete="username" .value=${this.username} hidden />`:c}
            <label>${a("newPassword")}<input id="pw" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <label>${a("repeatPassword")}<input id="again" type="password" autocomplete="new-password" required ?disabled=${this.busy} /></label>
            <button type="submit" ?disabled=${this.busy} data-arx-welcome-save>${this.busy?a("saving"):a("setPassword")}</button>
          </form>`:c}
    </main>`}};y.styles=T`
    :host {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      padding: max(16px, env(safe-area-inset-top, 0px)) 16px max(16px, env(safe-area-inset-bottom, 0px));
      overflow: auto;
      box-sizing: border-box;
      font-family: var(--sw-font);
      color: var(--sw-text);
      background:
        radial-gradient(1200px 600px at 85% -10%, color-mix(in srgb, var(--sw-accent) 16%, transparent), transparent 60%),
        var(--sw-bg);
    }
    .card {
      inline-size: min(400px, 100%);
      box-sizing: border-box;
      background: var(--sw-surface);
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-lg);
      box-shadow: var(--sw-shadow-3);
      padding: 28px 24px 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    h1 {
      margin: 0;
      font-size: var(--sw-fs-lg);
      font-weight: var(--sw-fw-semibold);
    }
    p {
      margin: 0;
      color: var(--sw-text-2);
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-medium);
      color: var(--sw-text-2);
    }
    input {
      font: inherit;
      font-size: var(--sw-fs-lg);
      min-block-size: 44px;
      padding: 8px 12px;
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-border-strong);
      background: var(--sw-surface);
      color: var(--sw-text);
      box-sizing: border-box;
      inline-size: 100%;
      direction: ltr;
      text-align: start;
    }
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    button {
      font: inherit;
      min-block-size: 44px;
      border-radius: var(--sw-r-md);
      border: 1px solid var(--sw-accent);
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      font-weight: var(--sw-fw-semibold);
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.6;
      cursor: progress;
    }
    .msg {
      border-radius: var(--sw-r-md);
      padding: 10px 12px;
      font-size: var(--sw-fs-sm);
      line-height: 1.5;
      background: var(--sw-danger-soft);
      color: var(--sw-danger);
    }
  `;k([f()],y.prototype,"token",2);k([f({type:Boolean})],y.prototype,"enabled",2);k([f({type:Number})],y.prototype,"minLength",2);k([f()],y.prototype,"username",2);k([p()],y.prototype,"busy",2);k([p()],y.prototype,"error",2);k([g("#pw")],y.prototype,"pwEl",2);k([g("#again")],y.prototype,"againEl",2);y=k([F("arx-welcome")],y);function Ke(){"serviceWorker"in navigator&&navigator.serviceWorker.register("arx-sw.js",{scope:"./"}).catch(()=>{})}let B=!1;async function Xe(e){if(!e?.support_window)return!1;document.documentElement.setAttribute("data-channel","remote"),K(async()=>!1),await Z(()=>import("./arx-support-CZoI87zS.js"),__vite__mapDeps([0]),import.meta.url);const t=document.createElement("arx-support");return t.remoteVideo=e.remote??null,document.body.appendChild(t),!0}async function U(e){B||(B=!0,!(E().local_identity&&await Xe(e===void 0?await R():e))&&(document.documentElement.setAttribute("data-channel","remote"),K(async()=>{const t=await ge();return t==="ended"&&!xe()&&window.location.reload(),t==="retry"?"unreachable":t==="ok"}),be(t=>{ke($e(t)),window.location.reload()}),ye(),ve()))}function Y(e,t,s="",r=""){const i=document.createElement("arx-login");i.notice=e,i.noticeKind=t,i.localEnabled=!!E().local_identity,i.initialMode=s,i.presetUser=r,i.passkeyFirst=!!E().local_passkey_first,i.recoveryReenrol=E().recovery_reenrol===!0,i.addEventListener("arx-signed-in",h=>{i.remove(),we(!1),U(h.detail?.platform?null:void 0)}),document.body.appendChild(i)}function Ve(e){const t=E(),s=document.createElement("arx-welcome");s.token=e,s.enabled=!!t.local_identity,s.minLength=t.local_password_min??12;const r=Ie();s.username=r,s.addEventListener("arx-password-set",i=>{s.remove(),Y(a(i.detail.mustEnrol?"welcomeEnrol":"welcomeDone"),"info","local",r)}),document.body.appendChild(s)}const j=[5e3,1e4,2e4,3e4];let u=null;function S(){u&&(window.clearTimeout(u.timer),window.removeEventListener("online",u.online),u.el.remove(),u=null)}function Ye(){if(!u){const t=document.createElement("arx-reconnect"),s={el:t,timer:0,attempt:0,online:()=>void M()};t.addEventListener("arx-reconnect-now",()=>void M()),window.addEventListener("online",s.online),document.body.appendChild(t),u=s}const e=u;window.clearTimeout(e.timer),e.timer=window.setTimeout(()=>void M(),j[Math.min(e.attempt,j.length-1)]),e.attempt++}let z=!1;async function M(){if(!(z||!u)){z=!0,u.el.busy=!0;try{await G()}finally{z=!1,u&&(u.el.busy=!1)}}}async function G(){let e=H()??"",t="info";try{const s=await ue();if(s==="ok"){S(),await U(null);return}if(s==="retry"){Ye();return}if(fe())await me()&&e==="logout_unconfirmed"&&(e="logout");else if(E().local_identity){const r=await R();if(r&&!r.local_identity?.gate){S(),await U(r);return}}e=H()??e}catch(s){e=s instanceof b?s.message:"",t="error"}S(),Y(e,t)}async function ct(){L(),Ke(),await pe();const e=qe();if(e!==null||window.location.hash.startsWith("#/welcome")){Ve(e??"");return}he(),await G()}export{ct as bootRemote};
