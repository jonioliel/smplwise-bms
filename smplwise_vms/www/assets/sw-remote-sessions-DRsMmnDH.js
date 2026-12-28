import{bl as t,n as v,E as f,o as d,a as b,z as u,A as o,b as r,q as g}from"./index-DXmHMiqE.js";import{l as y,r as $,a as x,w as _,b as m}from"./remote-CgEEpAga.js";import"./sw-logo-art-PLtEZJxU.js";var k=Object.defineProperty,z=Object.getOwnPropertyDescriptor,n=(e,s,i,c)=>{for(var l=c>1?void 0:c?z(s,i):s,h=e.length-1,p;h>=0;h--)(p=e[h])&&(l=(c?p(s,i,l):p(l))||l);return c&&l&&k(s,i,l),l};const w={cookie:t("דפדפן"),bearer:t("אפליקציה (אסימון גישה)")};let a=class extends b{constructor(){super(...arguments),this.scope="own",this.compact=!1,this.rows=null,this.error="",this.message="",this.busy=!1,this.armed=!1,this.remote=!1,this.seq=0}connectedCallback(){super.connectedCallback(),this.load()}willUpdate(e){e.has("scope")&&this.hasUpdated&&this.load()}async load(){const e=++this.seq;try{const s=await y(this.scope);if(e!==this.seq)return;this.rows=s.sessions,this.remote=s.channel==="remote",this.error=""}catch(s){if(e!==this.seq)return;this.error=u(s),this.rows=[]}}announce(e,s,i){this.message=e.sessions_ended?s:t("לא נמצאו כניסות פעילות."),this.dispatchEvent(new CustomEvent("remote-sessions-changed",{bubbles:!0,composed:!0,detail:e})),e.current_ended&&this.dispatchEvent(new CustomEvent("remote-signed-out",{bubbles:!0,composed:!0,detail:{...e,everywhere:i}}))}async revoke(e){this.busy=!0,this.message="";let s="";try{this.announce(await $(e.id),e.current?t("יצאת מהמכשיר הזה."):t("הכניסה נותקה."),!1)}catch(i){s=u(i),this.error=s}finally{this.busy=!1,await this.load(),s&&!this.error&&(this.error=s)}}async revokeAll(){if(!this.armed){this.armed=!0;return}this.armed=!1,this.busy=!0,this.message="";let e="";try{const s=await x();this.announce(s,t("נותקו {n} כניסות.",{n:s.sessions_ended}),!0)}catch(s){e=u(s),this.error=e}finally{this.busy=!1,await this.load(),e&&!this.error&&(this.error=e)}}renderRow(e){const s=this.scope==="all";return r`<li class=${e.current?"cur":""} data-remote-session=${e.id} data-channel=${e.channel}>
      <sw-icon name=${e.channel==="bearer"?"link":"user"} size=${16}></sw-icon>
      <div class="what">
        <div class="top">
          ${s?r`<strong>${e.display_name||e.username||e.user_id}</strong>`:o}
          <span>${e.agent||w[e.channel]}</span>
          ${e.current?r`<sw-badge kind="recorded" label=${t("המכשיר הזה")} data-current></sw-badge>`:o}
          ${e.live_streams?r`<sw-badge kind="live" label=${t("{n} זרמים חיים",{n:e.live_streams})}></sw-badge>`:o}
        </div>
        <div class="sub">
          <span class="ltr-iso" data-where>${_(e)}</span>
          ${this.compact?o:r`<span>· ${w[e.channel]}</span><span>· ${t("נכנס {when}",{when:m(e.created_at)})}</span>`}
          <span>· ${t("פעיל {when}",{when:m(e.last_seen_at)})}</span>
        </div>
      </div>
      <sw-button size="sm" variant="ghost" icon="logout" data-revoke ?disabled=${this.busy} @click=${()=>void this.revoke(e)}>${e.current?t("יציאה"):t("נתק")}</sw-button>
    </li>`}render(){const e=this.rows;if(e===null)return r`<div class="muted">${t("טוען כניסות…")}</div>`;const s=this.scope==="own";return r`
      ${e.length?r`<ul data-remote-sessions-list>${e.map(i=>this.renderRow(i))}</ul>`:this.error?o:r`<div class="muted" data-remote-sessions-empty>${s?t("אין כניסות פעילות מרחוק."):t("אף משתמש אינו מחובר כרגע מרחוק.")}</div>`}
      ${s&&e.length?r`<div class="foot">
            <sw-button size="sm" variant=${this.armed?"danger":"secondary"} icon="logout" data-signout-everywhere ?disabled=${this.busy} @click=${()=>void this.revokeAll()}>
              ${this.armed?t("לאשר? כל הכניסות ינותקו"):this.remote?t("התנתק מכל המקומות"):t("נתק את כל הכניסות מרחוק")}
            </sw-button>
            ${this.armed?r`<sw-button size="sm" variant="ghost" @click=${()=>this.armed=!1}>${t("ביטול")}</sw-button>`:o}
          </div>`:o}
      ${this.message?r`<div class="ok" role="status" data-remote-sessions-message>${this.message}</div>`:o}
      ${this.error?r`<div class="err" role="alert">${this.error}</div>`:o}
    `}};a.styles=v`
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
  `;n([f()],a.prototype,"scope",2);n([f({type:Boolean,reflect:!0})],a.prototype,"compact",2);n([d()],a.prototype,"rows",2);n([d()],a.prototype,"error",2);n([d()],a.prototype,"message",2);n([d()],a.prototype,"busy",2);n([d()],a.prototype,"armed",2);n([d()],a.prototype,"remote",2);a=n([g("sw-remote-sessions")],a);export{a as SwRemoteSessions};
