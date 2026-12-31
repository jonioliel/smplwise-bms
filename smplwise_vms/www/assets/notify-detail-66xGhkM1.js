import{a as w,gB as k,gC as u,gD as h,b as t,gE as y,A as a,gF as z,gG as _,gH as T,gj as O,gI as j,b3 as o,gJ as i,gK as D,df as f,gL as $,gM as C,gN as F,gO as N,gP as E,n as I,E as p,o as L,q as M}from"./index-CW9WyD-c.js";import{n as b,s as P}from"./notify-matrix-XTAEMJfd.js";import{d as A,s as q,w as m}from"./notify-logic-3fSCQmtF.js";import"./sw-logo-art-PLtEZJxU.js";import"./shared-edit-tLRCOwGK.js";var B=Object.defineProperty,H=Object.getOwnPropertyDescriptor,c=(s,e,r,n)=>{for(var l=n>1?void 0:n?H(e,r):e,v=s.length-1,g;v>=0;v--)(g=s[v])&&(l=(n?g(e,r,l):g(l))||l);return n&&l&&B(e,r,l),l};let d=class extends w{constructor(){super(...arguments),this.now=Date.now(),this.tz=void 0,this.areas={},this.esc=null,this.snapshot=null,this.snapFailed=!1}act(s){this.dispatchEvent(new CustomEvent("detail-action",{detail:{id:this.n.id,action:s},bubbles:!0,composed:!0}))}renderWhen(s){const e=k(s.last_at,this.now,this.tz);return s.count>1?t`<b class="n">${u(s.first_at,this.tz)}</b> – <b class="n">${u(s.last_at,this.tz)}</b> · <span class="n">${h(s)}</span>`:t`<b class="n">${u(s.last_at,this.tz)}</b> · ${e}`}renderDigest(s){return y()?t`<section class="glass dcard dg" data-detail-digest>
      <details><summary data-digest-toggle>${s.items.length?b("digestList",{n:s.items.length}):b("digestNone")}</summary>
        <ul>${s.items.map(e=>t`<li><a href=${`#/tickets/${encodeURIComponent(e.ticket_id)}`} data-digest-item=${e.ticket_id}>
          <span class="no">${e.number!=null?`#${e.number}`:""}</span><span class="tt">${e.title}</span>
          <span class="ev">${P(e.event,e.event_label)}</span></a></li>`)}</ul>
        ${s.hidden?t`<div class="more" data-digest-hidden>${b("digestHidden",{n:s.hidden})}</div>`:a}
      </details></section>`:a}renderTimeline(s){const e=z(s,this.esc,this.now,this.tz);return t`<section class="glass dcard" data-detail-timeline>
      <span class="tlh">${_(s)}</span>
      <div class="tl">${e.map(r=>t`<div class="ev ${r.kind}" data-tl=${r.kind}><span class="t">${r.clock||"—"}</span><span class="d"><i></i></span><span class="b"><b>${r.title}</b>${r.sub?t`<small>${r.sub}</small>`:a}</span></div>`)}</div>
    </section>`}render(){const s=this.n;if(!s)return a;const e=T(s,this.now),r=O(s,this.areas),n=A(s,this.tz),l=j(s),v=s.severity==="critical"&&s.state==="open",g=s.state==="open"?t`<span class="tag warn" data-detail-state="open">${o("פתוח")}</span>`:s.state==="acknowledged"?t`<span class="tag ok" data-detail-state="acknowledged">${i("check")}${D(s)}</span>`:t`<span class="tag" data-detail-state="resolved">${i("check")}${o("נפתר")}</span>`,x=s.state==="open"&&(s.can_ack||l);return t`<div class=${f({ndet:!0,[`s-${s.severity}`]:!0})} data-notify-detail=${s.id}>
      <div class=${f({dhead:!0,crit:v})}><span class="ring">${i($(s))}</span>
        <div class="tx"><h4>${s.title}${s.place_name||s.subject.area_id||s.subject.kind==="door"?t` · ${r}`:a}</h4>
          <div class="meta"><span class="sevtag" data-detail-severity=${s.severity}>${q(s.severity)}</span>${g}${s.count>1?t`<span class="tag n">${h(s)}</span>`:a}${s.me.snoozed_until&&e.snooze===!1&&s.state==="open"?t`<span class="tag soon">${i("snooze")}${o("הושתק עד {time}",{time:u(s.me.snoozed_until,this.tz)})}</span>`:a}</div></div></div>
      ${s.has_snapshot&&this.snapshot?t`<div class="snap" data-detail-snapshot><span class="pil">${i("cam")}${m(s,this.areas)}</span>${this.snapFailed?a:t`<img alt="" src=${this.snapshot} @error=${()=>this.snapFailed=!0} />`}<div class="ctr">${i("image")}<span>${o("תמונה מהמצלמה")} · <span class="n">${u(s.last_at,this.tz)}</span></span></div></div>`:a}
      <section class="glass dcard"><div class="kv">
        <span class="k">${o("מה קרה")}</span><span class="v">${s.body}</span>
        <span class="k">${o("איפה")}</span><span class="v">${e.open?t`<button type="button" class="lnk" data-detail-where @click=${()=>this.act("open")}>${i(s.subject.kind==="door"?"door":s.subject.kind==="camera"?"cam":$(s))}${m(s,this.areas)}${i("chevronBack")}</button>`:m(s,this.areas)}</span>
        <span class="k">${o("מתי")}</span><span class="v">${this.renderWhen(s)}</span>
      </div>${n?t`<div class="dline ${n.tone==="ok"?"":n.tone}" data-detail-delivery=${n.tone}>${i(n.tone==="bad"?"warning":n.tone==="held"?"moon":n.tone==="pending"?"clock":"check")}<span>${n.text}</span></div>`:a}</section>
      ${s.digest?this.renderDigest(s.digest):a}
      ${C(s)?this.renderTimeline(s):a}
      <div class="dacts" data-detail-actions>
        <button type="button" class=${f({btn:!0,primary:!0,span2:!x})} data-detail-act="open" @click=${()=>this.act("open")}>${i("open")}${o("פתח")}</button>
        ${e.ack?t`<button type="button" class="btn" data-detail-act="ack" @click=${()=>this.act("ack")}>${i("checkAll")}${o("אישור")}</button>`:a}
        ${e.snooze?t`<button type="button" class=${f({btn:!0,quiet:!0,span2:!x&&!e.snoozeMorning})} data-detail-act="snooze" @click=${()=>this.act("snooze")}>${i("snooze")}${o("השתק לשעה")}</button>`:a}
        ${e.snoozeMorning?t`<button type="button" class="btn quiet" data-detail-act="snooze_morning" @click=${()=>this.act("snooze_morning")}>${i("moon")}${o("עד הבוקר")}</button>`:a}
        ${l?t`<button type="button" class="btn door span2" data-detail-act="door" @click=${()=>this.act("door")}>${i("doorOpen")}${o("פתח דלת")}</button>`:a}
        ${F(s)?t`<button type="button" class="btn span2" data-detail-act="push_help" aria-haspopup="dialog" @click=${()=>this.act("push_help")}>${i("settings")}${o("איך מגדירים?")}</button>`:a}
      </div>
    </div>`}};d.styles=[N,E,I`
      :host {
        display: flex;
        flex-direction: column;
        flex: 1;
        min-block-size: 0;
      }
      .ndet {
        flex: 1;
        overflow: auto;
        padding: 0 16px 20px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        scrollbar-width: thin;
        --sev: var(--nt-sev-alert);
        --sev-soft: var(--nt-sev-alert-soft);
      }
      .ndet > * {
        flex-shrink: 0;
      }
      /* TKNOTIFMATRIX: the digest's ticket list, folded until asked for */
      .dg summary {
        cursor: pointer;
        min-block-size: 44px;
        display: flex;
        align-items: center;
        font-weight: var(--sw-fw-medium);
      }
      .dg ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .dg a {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        gap: 2px 10px;
        padding: 8px 6px;
        border-radius: var(--sw-r-sm);
        color: var(--dv-text);
        text-decoration: none;
      }
      .dg a:hover {
        background: var(--dv-surface-2);
      }
      .dg .no {
        font-variant-numeric: tabular-nums;
        color: var(--dv-text-2);
      }
      .dg .tt {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .dg .ev,
      .dg .more {
        grid-column: 2;
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .ndet.s-info {
        --sev: var(--nt-sev-info);
        --sev-soft: var(--nt-sev-info-soft);
      }
      .ndet.s-critical {
        --sev: var(--nt-sev-critical);
        --sev-soft: var(--nt-sev-critical-soft);
      }
      .dhead {
        display: flex;
        align-items: flex-start;
        gap: 14px;
        padding: 4px 2px 0;
      }
      .dhead .ring {
        inline-size: 52px;
        block-size: 52px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--sev-soft);
        color: var(--sev);
        font-size: var(--sw-fs-3xl);
        flex: none;
      }
      .dhead.crit .ring {
        box-shadow: 0 0 0 5px var(--nt-sev-critical-soft), 0 10px 26px var(--nt-critical-glow);
      }
      .dhead .tx {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .dhead h4 {
        margin: 0;
        font-size: var(--sw-fs-2xl);
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 1.2;
      }
      .meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 8px;
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-2);
      }
      .meta .sevtag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        block-size: 22px;
        padding-inline: 8px;
        border-radius: 999px;
        background: var(--sev-soft);
        color: var(--sev);
        font-weight: 700;
        font-size: var(--sw-fs-xs);
      }
      .dcard {
        padding: 14px 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        border-radius: var(--sw-r-2xl);
      }
      .kv {
        display: grid;
        grid-template-columns: 80px minmax(0, 1fr);
        gap: 4px 12px;
        align-items: baseline;
        font-size: var(--sw-fs-base);
      }
      .kv .k {
        color: var(--dv-text-3);
        font-size: var(--sw-fs-sm);
        font-weight: 600;
      }
      .kv .v {
        color: var(--dv-text);
        min-inline-size: 0;
      }
      .kv .v b {
        font-weight: 600;
      }
      .kv .v .lnk {
        all: unset;
        cursor: pointer;
        color: var(--dv-accent-text);
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border-radius: var(--sw-r-xs);
        min-block-size: 44px;
      }
      .kv .v .lnk:focus-visible {
        outline: 2px solid var(--dv-focus);
      }
      .kv .v .lnk .ic {
        font-size: var(--sw-fs-md);
      }
      .dline {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: var(--sw-fs-base);
        color: var(--dv-text-2);
        padding: 0 4px;
      }
      .dline .ic {
        font-size: var(--sw-fs-lg);
        color: var(--dv-success);
      }
      .dline.bad {
        color: var(--dv-danger);
        font-weight: 600;
      }
      .dline.bad .ic {
        color: var(--dv-danger);
      }
      .dline.held .ic {
        color: var(--dv-accent);
      }
      .dline.pending .ic {
        color: var(--dv-text-3);
      }
      .snap {
        position: relative;
        block-size: 150px;
        border-radius: var(--sw-r-lg);
        overflow: hidden;
        background: radial-gradient(circle at 70% 30%, color-mix(in srgb, var(--sw-video-bg) 70%, var(--sw-on-video-2)), var(--sw-video-bg) 70%);
        color: var(--sw-on-video);
        display: grid;
        place-items: center;
        border: 1px solid var(--dv-border);
      }
      .snap img {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        block-size: 100%;
        object-fit: cover;
      }
      .snap .ctr {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        font-size: var(--sw-fs-sm);
        color: var(--sw-on-video-2);
      }
      .snap .ctr .ic {
        font-size: 28px;
        stroke-width: 1.5;
      }
      .snap .pil {
        position: absolute;
        z-index: 1;
        inset-block-start: 10px;
        inset-inline-start: 10px;
        block-size: 24px;
        padding: 0 10px;
        border-radius: var(--sw-r-pill);
        background: var(--sw-video-scrim);
        -webkit-backdrop-filter: var(--sw-perf-blur, blur(10px));
        backdrop-filter: var(--sw-perf-blur, blur(10px));
        color: var(--sw-on-video);
        font-size: var(--sw-fs-xs);
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: 1px solid var(--sw-video-line);
      }
      .dacts {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .dacts .span2 {
        grid-column: 1 / -1;
      }
      .tlh {
        font-size: var(--sw-fs-sm);
        color: var(--dv-text-3);
        font-weight: 600;
      }
    `];c([p({attribute:!1})],d.prototype,"n",2);c([p({type:Number})],d.prototype,"now",2);c([p()],d.prototype,"tz",2);c([p({attribute:!1})],d.prototype,"areas",2);c([p({attribute:!1})],d.prototype,"esc",2);c([p()],d.prototype,"snapshot",2);c([L()],d.prototype,"snapFailed",2);d=c([M("notify-detail")],d);export{d as NotifyDetail};
