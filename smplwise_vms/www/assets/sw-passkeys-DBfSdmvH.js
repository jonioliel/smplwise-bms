import{n as g,o as c,a as w,c as k,z as v,P as x,x as z,F as _,A as o,b as i,C as y,G as C,q as P}from"./index-Ih1h_j1B.js";import{o as h,r as R,a as N,b as U,c as F,s as O,p as f,d as W}from"./passkey-only-CHF0PlcV.js";import{s as A,p as D}from"./step-up-passkey-DRer1fe6.js";import{l as e}from"./local-identity-3DFe74G8.js";import{c as H}from"./confirm-dialog-CuKPXjhP.js";import{v as L}from"./second-factor-5iOErMdg.js";var S=Object.defineProperty,V=Object.getOwnPropertyDescriptor,p=(s,t,r,n)=>{for(var l=n>1?void 0:n?V(t,r):t,m=s.length-1,u;m>=0;m--)(u=s[m])&&(l=(n?u(t,r,l):u(l))||l);return n&&l&&S(t,r,l),l};function $(s){if(!s)return"";const t=new Date(s);return C(t)}let d=class extends w{constructor(){super(...arguments),this.data=null,this.refused=!1,this.busy=!1,this.label="",this.armed="",this.error="",this.message="",this.renaming="",this.renameValue="",this.need=null,this.code=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){try{this.data=await h()}catch(s){s instanceof k&&(s.status===403||s.status===404||s.status===409)?this.refused=!0:this.error=v(s)}}explain(s){return s instanceof x?e("passkeyWrongHost",{origin:s.rpId}):s instanceof z?e("passkeyCancelled"):s instanceof k&&s.body.code==="reauth_required"?e("passkeyReauth"):v(s)}clearNeed(){this.need=null,this.code=""}cancelRow(){this.armed="",this.renaming="",this.clearNeed()}async run(s,t=!0){this.busy=!0,this.error="",this.message="",t&&this.clearNeed();try{await s()}catch(r){const n=t?A(r):null;n?(this.need={action:n.action??"",methods:Array.isArray(n.methods)?n.methods:[],retry:s},this.code=""):this.error=this.explain(r)}finally{this.busy=!1}}confirmWith(s){const t=this.need;t&&this.run(async()=>{await s(t.action),this.need=null,this.code="",await t.retry()},!1)}confirmCode(s){s.preventDefault();const t=this.code.replace(/\s+/g,"");/^\d{6}$/.test(t)&&this.confirmWith(r=>L(t,r||void 0))}rename(s){const t=this.renameValue.trim();this.run(async()=>{await R(s,t),this.renaming="",this.message=e("passkeyRenamed"),this.data=await h()})}add(s){s.preventDefault(),this.run(async()=>{const t=await N(),r=await _(t.publicKey);await U(r,this.label.trim()||void 0),this.changed(),this.label="",this.message=e("passkeyAdded"),this.data=await h()})}changed(){this.dispatchEvent(new CustomEvent("factors-changed",{bubbles:!0,composed:!0}))}removeOne(s){this.run(async()=>{await F(s),this.changed(),this.armed="",this.message=e("passkeyRemoved"),this.data=await h()})}renderNeed(s){const t=this.need;if(!t)return o;const r=s&&t.methods.includes("passkey"),n=t.methods.includes("totp");return i`<div class="confirm" role="group" aria-label=${e("passkeyConfirmTitle")} data-pk-step-up>
      <span>${e("passkeyConfirmTitle")}</span>
      ${r?i`<span><sw-button size="sm" variant="primary" ?disabled=${this.busy} data-pk-step-up-passkey @click=${()=>this.confirmWith(l=>D(l||void 0))}>${this.busy?e("passkeyWaiting"):e("passkeyConfirmWithPasskey")}</sw-button></span>`:o}
      ${n?i`<form @submit=${l=>this.confirmCode(l)}>
            <input class="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="7" placeholder="000000" aria-label=${e("passkeyConfirmCode")}
              .value=${this.code} ?disabled=${this.busy} data-pk-step-up-code @input=${l=>this.code=l.target.value} />
            <sw-button size="sm" variant=${r?"secondary":"primary"} ?disabled=${this.busy||!/^\d{6}$/.test(this.code.replace(/\s+/g,""))} data-pk-step-up-code-go
              @click=${l=>this.confirmCode(l)}>${e("passkeyConfirmCodeGo")}</sw-button>
          </form>`:o}
      ${!r&&!n?i`<span class="lbl" data-pk-step-up-none>${e("passkeyConfirmNone")}</span>`:o}
      <span><sw-button size="sm" variant="ghost" ?disabled=${this.busy} data-pk-step-up-cancel @click=${()=>{this.need=null,this.code="",this.armed=""}}>${e("cancel")}</sw-button></span>
    </div>`}first(s){const t=s.target,r=t.checked;this.run(async()=>{try{this.data=await O(r)}catch(n){throw t.checked=!r,n}})}async only(s){const t=s.target,r=t.checked;if(r&&!await H({body:f("onlyConfirmOn"),danger:!0})){t.checked=!1;return}this.run(async()=>{try{this.data=await W(r)}catch(n){throw t.checked=!r,n}})}render(){if(this.refused)return o;const s=this.data;if(!s)return this.error?i`<div class="err" role="alert">${this.error}</div>`:o;const t=typeof window<"u"?window.location.origin:"",r=!!s.origin&&t!==s.origin,n=s.user_kind==="user",l=s.credentials.filter(a=>a.usable),m=s.credentials.find(a=>a.id===this.armed),u=!!m&&m.usable&&l.length===1&&!s.totp;return i`
      <h3 data-pk-title>${e("passkeys")}</h3>
      <div class="lbl" data-pk-note>${n?e("passkeyFactorNoteUser"):e("passkeyFactorNote")}</div>
      ${s.available?r?i`<div class="lbl" data-pk-wrong-host>${e("passkeyWrongHost",{origin:s.origin??""})}</div>`:y()?o:i`<div class="lbl" data-pk-unsupported>${e("passkeyUnsupported")}</div>`:i`<div class="lbl" data-pk-unavailable>${e("passkeyUnavailable")}</div>`}
      ${s.credentials.length?i`<ul data-pk-list>
            ${s.credentials.map(a=>i`<li data-pk-item=${a.id}>
              <span>${a.label||e("passkeys")}
                <small>${$(a.created_at)}${a.synced?i` · ${e("passkeySynced")}`:o}${a.last_used_at?i` · ${e("passkeyLastUsed")} ${$(a.last_used_at)}`:o}${a.last_used_at&&a.last_used_addr?i` · <bdi dir="ltr" data-last-used-addr title=${e("passkeyAddrMasked")}>${a.last_used_addr}</bdi>`:o}${a.usable?o:i` · ${e("passkeyNotUsable")}`}</small></span>
              ${this.renaming===a.id?i`<form class="actions" @submit=${b=>{b.preventDefault(),this.rename(a.id)}} data-pk-rename-form>
                    <input type="text" maxlength="40" aria-label=${e("passkeyLabel")} .value=${this.renameValue} ?disabled=${this.busy} data-pk-rename-input
                      @input=${b=>this.renameValue=b.target.value} />
                    <sw-button size="sm" variant="primary" ?disabled=${this.busy} data-pk-rename-save @click=${()=>this.rename(a.id)}>${e("passkeyRenameSave")}</sw-button>
                    <sw-button size="sm" variant="ghost" ?disabled=${this.busy} data-pk-rename-cancel @click=${()=>this.cancelRow()}>${e("cancel")}</sw-button></form>`:this.armed===a.id?i`<span class="actions"><sw-button size="sm" variant="danger" ?disabled=${this.busy} data-pk-remove-confirm @click=${()=>this.removeOne(a.id)}>${e("passkeyRemove")}</sw-button>
                    <sw-button size="sm" variant="ghost" ?disabled=${this.busy} data-pk-remove-cancel @click=${()=>this.cancelRow()}>${e("cancel")}</sw-button></span>`:i`<span class="actions"><sw-button size="sm" variant="ghost" ?disabled=${this.busy} data-pk-rename
                      @click=${()=>{this.renaming=a.id,this.renameValue=a.label??"",this.armed=""}}>${e("passkeyRename")}</sw-button>
                    <sw-button size="sm" variant="secondary" ?disabled=${this.busy} data-pk-remove @click=${()=>{this.armed=a.id,this.renaming=""}}>${e("passkeyRemove")}</sw-button></span>`}
            </li>`)}
          </ul>
          ${m?i`<div class="lbl" data-pk-remove-text>${n?e("passkeyRemoveConfirmUser",{name:m.label??""}):e("passkeyRemoveConfirm",{name:m.label??""})}${u?i`<br /><span data-pk-last-factor>${e("passkeyLastFactor")}</span>`:o}</div>`:o}`:i`<div class="lbl" data-pk-empty>${e("passkeyNone")}</div>`}
      ${s.available&&!r&&y()?i`<form @submit=${a=>this.add(a)} data-pk-add-form>
            <input type="text" maxlength="40" aria-label=${e("passkeyLabel")} placeholder=${e("passkeyLabel")} .value=${this.label}
              @input=${a=>this.label=a.target.value} ?disabled=${this.busy} />
            <sw-button size="sm" variant="primary" ?disabled=${this.busy} data-pk-add @click=${a=>this.add(a)}>${this.busy?e("passkeyWaiting"):e("passkeyAdd")}</sw-button>
          </form>`:o}
      ${s.first_allowed&&s.credentials.some(a=>a.usable)?i`<label class="first"><sw-toggle size="sm" labelHidden in-label label=${e("passkeyFirst")} data-pk-first .checked=${s.first_on} ?disabled=${this.busy} @change=${a=>this.first(a)}></sw-toggle>
            <span>${e("passkeyFirst")}<br /><small>${e("passkeyFirstHelp")}</small></span></label>`:o}
      ${s.first_allowed&&s.credentials.some(a=>a.usable)?i`<label class="first"><sw-toggle size="sm" labelHidden in-label label=${f("onlyLabel")} data-pk-only .checked=${!!s.only_on} ?disabled=${this.busy} @change=${a=>this.only(a)}></sw-toggle>
            <span>${f("onlyLabel")}</span></label>`:o}
      ${this.renderNeed(s.available&&!r&&y())}
      ${this.error?i`<div class="err" role="alert" data-pk-error>${this.error}</div>`:o}
      ${this.message?i`<div class="ok" role="status" data-pk-message>${this.message}</div>`:o}
    `}};d.styles=g`
    :host {
      display: block;
      margin-block-start: 12px;
      padding-block-start: 12px;
      border-block-start: 1px solid var(--sw-border);
    }
    h3 {
      margin: 0 0 6px;
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-text);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    li {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-block-size: 40px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    small,
    .lbl {
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    form {
      display: flex;
      gap: 8px;
      align-items: center;
      flex-wrap: wrap;
      margin-block-start: 8px;
    }
    input[type='text'] {
      flex: 1 1 10em;
      min-inline-size: 0;
      min-block-size: 36px;
      padding: 4px 10px;
      border: 1px solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface);
      color: var(--sw-text);
      font: inherit;
      font-size: var(--sw-fs-sm);
    }
    label.first {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      margin-block-start: 10px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    input:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 1px;
    }
    .err {
      margin: 4px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-danger);
    }
    .ok {
      margin: 4px 0 0;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .actions {
      display: inline-flex;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .confirm {
      margin-block-start: 8px;
      padding: 8px 10px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
      background: var(--sw-surface-2, var(--sw-surface));
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
      color: var(--sw-text);
    }
    .confirm form {
      margin: 0;
    }
    input.code {
      flex: 0 1 9em;
      letter-spacing: 0.2em;
      text-align: center;
      direction: ltr;
    }
  `;p([c()],d.prototype,"data",2);p([c()],d.prototype,"refused",2);p([c()],d.prototype,"busy",2);p([c()],d.prototype,"label",2);p([c()],d.prototype,"armed",2);p([c()],d.prototype,"error",2);p([c()],d.prototype,"message",2);p([c()],d.prototype,"renaming",2);p([c()],d.prototype,"renameValue",2);p([c()],d.prototype,"need",2);p([c()],d.prototype,"code",2);d=p([P("sw-passkeys")],d);
