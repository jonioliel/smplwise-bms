import{b3 as t,n as f,E as v,o as p,a as b,z as u,cv as g,cw as $,co as x,c as y,cx as _,A as c,b as a,q as k}from"./index-BnthiMMC.js";import{l as z,r as E,a as A,w as S,b as m}from"./remote-BYw4P7fS.js";import"./sw-logo-art-PLtEZJxU.js";var C=Object.defineProperty,O=Object.getOwnPropertyDescriptor,d=(e,s,n,l)=>{for(var i=l>1?void 0:l?O(s,n):s,r=e.length-1,h;r>=0;r--)(h=e[r])&&(i=(l?h(s,n,i):h(i))||i);return l&&i&&C(s,n,i),i};const w={cookie:t("דפדפן"),bearer:t("אפליקציה (אסימון גישה)")};let o=class extends b{constructor(){super(...arguments),this.scope="own",this.compact=!1,this.rows=null,this.error="",this.message="",this.busy=!1,this.armed=!1,this.remote=!1,this.seq=0}connectedCallback(){super.connectedCallback(),this.load()}willUpdate(e){e.has("scope")&&this.hasUpdated&&this.load()}async load(){const e=++this.seq;try{const s=await z(this.scope);if(e!==this.seq)return;this.rows=s.sessions,this.remote=s.channel==="remote",this.error=""}catch(s){if(e!==this.seq)return;this.error=u(s),this.rows=[]}}announce(e,s,n){this.message=e.sessions_ended?s:t("לא נמצאו כניסות פעילות."),this.dispatchEvent(new CustomEvent("remote-sessions-changed",{bubbles:!0,composed:!0,detail:e})),e.current_ended&&this.dispatchEvent(new CustomEvent("remote-signed-out",{bubbles:!0,composed:!0,detail:{...e,everywhere:n}}))}revoke(e){return this.end(s=>E(e.id,s),()=>e.current?t("יצאת מהמכשיר הזה."):t("הכניסה נותקה."),!1,e.current)}async end(e,s,n,l){this.busy=!0,this.message="";let i="";l&&g();try{const r=await e(l?$:0);if(this.announce(r,s(r),n),l&&r.current_ended)return}catch(r){if(l&&(r instanceof x&&r.reason==="timeout"||r instanceof y&&r.status===401)){this.dispatchEvent(new CustomEvent("remote-signed-out",{bubbles:!0,composed:!0,detail:{everywhere:n,unanswered:!0}}));return}i=u(r),this.error=i}this.busy=!1,l&&_(),await this.load(),i&&!this.error&&(this.error=i)}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,await this.end(e=>A(void 0,e),e=>t("נותקו {n} כניסות.",{n:e.sessions_ended}),!0,!!this.rows?.some(e=>e.current))}renderRow(e){const s=this.scope==="all";return a`<li class=${e.current?"cur":""} data-remote-session=${e.id} data-channel=${e.channel}>
      <sw-icon name=${e.channel==="bearer"?"link":"user"} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          ${s?a`<strong>${e.display_name||e.username||e.user_id}</strong>`:c}
          <span>${e.agent||w[e.channel]}</span>
          ${e.current?a`<sw-badge kind="recorded" label=${t("המכשיר הזה")} data-current></sw-badge>`:c}
          ${e.live_streams?a`<sw-badge kind="live" label=${t("{n} זרמים חיים",{n:e.live_streams})}></sw-badge>`:c}
        </div>
        <div class="sub">
          <span class="ltr-iso" data-where>${S(e)}</span>
          ${this.compact?c:a`<span>· ${w[e.channel]}</span><span>· ${t("נכנס {when}",{when:m(e.created_at)})}</span>`}
          <span>· ${t("פעיל {when}",{when:m(e.last_seen_at)})}</span>
        </div>
      </div>
      <sw-button size="sm" variant="ghost" icon="logout" data-revoke ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${e.current?t("יציאה"):t("נתק")}</sw-button>
    </li>`}render(){const e=this.rows;if(e===null)return a`<div class="muted">${t("טוען כניסות…")}</div>`;const s=this.scope==="own";return a`
      ${e.length?a`<ul data-remote-sessions-list>${e.map(n=>this.renderRow(n))}</ul>`:this.error?c:a`<div class="muted" data-remote-sessions-empty>${s?t("אין כניסות פעילות מרחוק."):t("אף משתמש אינו מחובר כרגע מרחוק.")}</div>`}
      ${s&&e.length?a`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-signout-everywhere ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?t("לאשר? כל הכניסות ינותקו"):this.remote?t("התנתק מכל המקומות"):t("נתק את כל הכניסות מרחוק")}
            </sw-button>
            ${this.armed?a`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${t("ביטול")}</sw-button>`:c}
          </div>`:c}
      ${this.message?a`<div class="ok" role="status" data-remote-sessions-message>${this.message}</div>`:c}
      ${this.error?a`<div class="err" role="alert">${this.error}</div>`:c}
    `}};o.styles=f`
    :host {
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: var(--sw-fs-sm);
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    li {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
    }
    li:last-child {
      border-block-end: 0;
    }
    li > sw-icon {
      color: var(--sw-text-3);
      flex-shrink: 0;
    }
    li.cur > sw-icon {
      color: var(--sw-accent);
    }
    .what {
      flex: 1;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .top {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .sub {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      color: var(--sw-text-3);
      font-size: var(--sw-fs-xs);
    }
    .ltr-iso {
      unicode-bidi: isolate;
    }
    .foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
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
    :host([compact]) li {
      padding: 6px 0;
    }
  `;d([v()],o.prototype,"scope",2);d([v({type:Boolean,reflect:!0})],o.prototype,"compact",2);d([p()],o.prototype,"rows",2);d([p()],o.prototype,"error",2);d([p()],o.prototype,"message",2);d([p()],o.prototype,"busy",2);d([p()],o.prototype,"armed",2);d([p()],o.prototype,"remote",2);o=d([k("sw-remote-sessions")],o);export{o as SwRemoteSessions};
