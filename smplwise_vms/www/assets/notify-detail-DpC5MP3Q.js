import{a as w,g$ as k,h0 as f,h1 as m,b as e,h2 as y,A as a,h3 as z,h4 as _,h5 as T,h6 as j,h7 as D,h8 as O,cS as r,h9 as i,ha as C,d0 as h,hb as $,hc as F,hd as u,he as A,hf as I,hg as L,j as M,z as p,k as N,m as P}from"./index-Doxj_Udg.js";import{n as x,s as E}from"./notify-matrix-Cw_FYNZe.js";import"./sw-logo-art-PLtEZJxU.js";var q=Object.defineProperty,B=Object.getOwnPropertyDescriptor,c=(s,t,o,n)=>{for(var l=n>1?void 0:n?B(t,o):t,v=s.length-1,g;v>=0;v--)(g=s[v])&&(l=(n?g(t,o,l):g(l))||l);return n&&l&&q(t,o,l),l};let d=class extends w{constructor(){super(...arguments),this.now=Date.now(),this.tz=void 0,this.areas={},this.esc=null,this.snapshot=null,this.snapFailed=!1}act(s){this.dispatchEvent(new CustomEvent("detail-action",{detail:{id:this.n.id,action:s},bubbles:!0,composed:!0}))}renderWhen(s){const t=k(s.last_at,this.now,this.tz);return s.count>1?e`<b class="n">${f(s.first_at,this.tz)}</b> – <b class="n">${f(s.last_at,this.tz)}</b> · <span class="n">${m(s)}</span>`:e`<b class="n">${f(s.last_at,this.tz)}</b> · ${t}`}renderDigest(s){return y()?e`<section class="glass dcard dg" data-detail-digest>
      <details><summary data-digest-toggle>${s.items.length?x("digestList",{n:s.items.length}):x("digestNone")}</summary>
        <ul>${s.items.map(t=>e`<li><a href=${`#/tickets/${encodeURIComponent(t.ticket_id)}`} data-digest-item=${t.ticket_id}>
          <span class="no">${t.number!=null?`#${t.number}`:""}</span><span class="tt">${t.title}</span>
          <span class="ev">${E(t.event,t.event_label)}</span></a></li>`)}</ul>
        ${s.hidden?e`<div class="more" data-digest-hidden>${x("digestHidden",{n:s.hidden})}</div>`:a}
      </details></section>`:a}renderTimeline(s){const t=z(s,this.esc,this.now,this.tz);return e`<section class="glass dcard" data-detail-timeline>
      <span class="tlh">${_(s)}</span>
      <div class="tl">${t.map(o=>e`<div class="ev ${o.kind}" data-tl=${o.kind}><span class="t">${o.clock||"—"}</span><span class="d"><i></i></span><span class="b"><b>${o.title}</b>${o.sub?e`<small>${o.sub}</small>`:a}</span></div>`)}</div>
    </section>`}render(){const s=this.n;if(!s)return a;const t=T(s,this.now),o=j(s,this.areas),n=D(s,this.tz),l=O(s),v=s.severity==="critical"&&s.state==="open",g=s.state==="open"?e`<span class="tag warn" data-detail-state="open">${r("פתוח")}</span>`:s.state==="acknowledged"?e`<span class="tag ok" data-detail-state="acknowledged">${i("check")}${C(s)}</span>`:e`<span class="tag" data-detail-state="resolved">${i("check")}${r("נפתר")}</span>`,b=s.state==="open"&&(s.can_ack||l);return e`<div class=${h({ndet:!0,[`s-${s.severity}`]:!0})} data-notify-detail=${s.id}>
      <div class=${h({dhead:!0,crit:v})}><span class="ring">${i($(s))}</span>
        <div class="tx"><h4>${s.title}${s.place_name||s.subject.area_id||s.subject.kind==="door"?e` · ${o}`:a}</h4>
          <div class="meta"><span class="sevtag" data-detail-severity=${s.severity}>${F(s.severity)}</span>${g}${s.count>1?e`<span class="tag n">${m(s)}</span>`:a}${s.me.snoozed_until&&t.snooze===!1&&s.state==="open"?e`<span class="tag soon">${i("snooze")}${r("הושתק עד {time}",{time:f(s.me.snoozed_until,this.tz)})}</span>`:a}</div></div></div>
      ${s.has_snapshot&&this.snapshot?e`<div class="snap" data-detail-snapshot><span class="pil">${i("cam")}${u(s,this.areas)}</span>${this.snapFailed?a:e`<img alt="" src=${this.snapshot} @error=${()=>this.snapFailed=!0} />`}<div class="ctr">${i("image")}<span>${r("תמונה מהמצלמה")} · <span class="n">${f(s.last_at,this.tz)}</span></span></div></div>`:a}
      <section class="glass dcard"><div class="kv">
        <span class="k">${r("מה קרה")}</span><span class="v">${s.body}</span>
        <span class="k">${r("איפה")}</span><span class="v">${t.open?e`<button type="button" class="lnk" data-detail-where @click=${()=>this.act("open")}>${i(s.subject.kind==="door"?"door":s.subject.kind==="camera"?"cam":$(s))}${u(s,this.areas)}${i("chevronBack")}</button>`:u(s,this.areas)}</span>
        <span class="k">${r("מתי")}</span><span class="v">${this.renderWhen(s)}</span>
      </div>${n?e`<div class="dline ${n.tone==="ok"?"":n.tone}" data-detail-delivery=${n.tone}>${i(n.tone==="bad"?"warning":n.tone==="held"?"moon":n.tone==="pending"?"clock":"check")}<span>${n.text}</span></div>`:a}</section>
      ${s.digest?this.renderDigest(s.digest):a}
      ${A(s)?this.renderTimeline(s):a}
      <div class="dacts" data-detail-actions>
        <button type="button" class=${h({btn:!0,primary:!0,span2:!b})} data-detail-act="open" @click=${()=>this.act("open")}>${i("open")}${r("פתח")}</button>
        ${t.ack?e`<button type="button" class="btn" data-detail-act="ack" @click=${()=>this.act("ack")}>${i("checkAll")}${r("אישור")}</button>`:a}
        ${t.snooze?e`<button type="button" class=${h({btn:!0,quiet:!0,span2:!b&&!t.snoozeMorning})} data-detail-act="snooze" @click=${()=>this.act("snooze")}>${i("snooze")}${r("השתק לשעה")}</button>`:a}
        ${t.snoozeMorning?e`<button type="button" class="btn quiet" data-detail-act="snooze_morning" @click=${()=>this.act("snooze_morning")}>${i("moon")}${r("עד הבוקר")}</button>`:a}
        ${l?e`<button type="button" class="btn door span2" data-detail-act="door" @click=${()=>this.act("door")}>${i("doorOpen")}${r("פתח דלת")}</button>`:a}
      </div>
    </div>`}};d.styles=[I,L,M`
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
    `];c([p({attribute:!1})],d.prototype,"n",2);c([p({type:Number})],d.prototype,"now",2);c([p()],d.prototype,"tz",2);c([p({attribute:!1})],d.prototype,"areas",2);c([p({attribute:!1})],d.prototype,"esc",2);c([p()],d.prototype,"snapshot",2);c([N()],d.prototype,"snapFailed",2);d=c([P("notify-detail")],d);export{d as NotifyDetail};
