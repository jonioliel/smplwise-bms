import{A as o,a as P,K as H,n as B,E as w,b as a,f4 as n,q as R,o as u,z as L,c as G,eV as te,ho as se,hm as ae,eZ as ie,J as re,bl as ne,bP as oe,m1 as le,m2 as de,am as ce}from"./index-DiMLStDS.js";import{f as S}from"./format-Eb6WLxLB.js";import{c as M}from"./confirm-dialog-B2LXqbC7.js";import{H as he,I as pe,d as q,m as j,o as ue,J as me,K as we,p as J,e as $e}from"./doors-B4UOxjEF.js";import{t as c}from"./customer-card-DuglNd7C.js";import{m as be}from"./payments-words-DxS-0i1H.js";import{d as ve,m as fe}from"./routes-D8G14UxK.js";import{B as V,g as ge,h as ye,i as ke,j as xe,r as _e,k as ze,l as Ce,m as Te,u as Oe,n as Se,o as Be,q as qe,t as Pe,p as W}from"./electricity-billing-0FtuPBrU.js";import{e as D,a as Ee,h as Y}from"./elec-format-BJK9WjOv.js";import{s as Ae}from"./seen-DiuoPfOs.js";import{e as Re}from"./styles-CrvS1flK.js";import{b as Le,c as Me}from"./tenants-DyW-X6US.js";import"./sw-chip-choice-SOlwADN_.js";import"./sw-place-tree-BlUKXbI9.js";import{T as je}from"./toast-controller-BPX0Tkjm.js";const De={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},Ne=t=>De[t]??o;var Fe=Object.defineProperty,Ue=Object.getOwnPropertyDescriptor,T=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ue(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&Fe(e,s,r),r};class X extends P{constructor(){super(...arguments),this.skin=new H(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[Re]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const Z={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},bt=t=>a`<span class="chip ${Z[t]}" data-bill-state=${t}>${V[t]}</span>`,vt=t=>a`<span class="chip" data-tone=${Ne(Z[t])} data-bill-state=${t}>${V[t]}</span>`;function ft(t,e,s,i){return a`<div class="card" data-elec-state=${t}>
    <div class="empty ${t==="error"?"err":""}" role=${t==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${e} size="28"></sw-icon></div>
      <h3>${s}</h3>
      ${i?a`<sw-button variant=${i.primary?"primary":"secondary"} @click=${i.run}>${i.label}</sw-button>`:o}
    </div>
  </div>`}function gt(t=6){return a`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${n("טוען")}>
    ${Array.from({length:t},()=>a`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const v=(t,e,s=t==="ok"?"✓":t==="info"?"i":"!")=>a`<div class="alert ${t}" role=${t==="err"?"alert":"status"}><span class="x" aria-hidden="true">${s}</span><div>${e}</div></div>`,yt=t=>a`<div class="alert err" role="alert" ${Ae(t)}><span class="x" aria-hidden="true">!</span><div>${t}</div></div>`;let A="";const kt=t=>{A=t},xt=()=>{const t=A;return A="",t},x=t=>a`<span class="num">${t}</span>`;let _=class extends P{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1,this.row=!1}render(){return a`<sw-sheet solid ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};_.styles=B`
    :host {
      display: contents;
    }
    .act {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-inline-size: 0;
    }
    @media (max-width: 767px) {
      .act {
        flex-direction: column;
      }
      :host([row]) .act {
        flex-direction: row;
      }
    }
  `;T([w({type:Boolean,reflect:!0})],_.prototype,"open",2);T([w()],_.prototype,"heading",2);T([w({type:Boolean,reflect:!0})],_.prototype,"wide",2);T([w({type:Boolean})],_.prototype,"locked",2);T([w({type:Boolean,reflect:!0})],_.prototype,"row",2);_=T([R("elec-dialog")],_);var Ie=Object.defineProperty,Ke=Object.getOwnPropertyDescriptor,f=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ke(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&Ie(e,s,r),r};const N=t=>a`${x(S(t.from))} - ${x(S(t.to))}`;let m=class extends X{constructor(){super(...arguments),this.gaps=[],this.givenUp=[],this.actions=null,this.settles=!1,this.settled=!1,this.asked=null,this.reason="",this.touched=!1,this.busy=!1,this.error=""}async run(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await t();this.asked=null,e&&this.dispatchEvent(new CustomEvent("changed",{detail:e}))}catch(e){this.error=L(e)}finally{this.busy=!1}}}ask(t){[this.asked,this.reason,this.touched,this.error]=[t,"",!1,""]}render(){const t=this.error?v("err",this.error):o;return this.settled?a`${this.renderSettled()}${t}`:a`${this.gaps.map(e=>this.renderGap(e))}${this.asked?o:t}${this.renderDialog(t)}`}renderGap(t){const e={from:S(t.from),to:S(t.to)};return v("warn",a`<span data-billing-gap=${t.from} ?data-cancelled=${t.cancelled}>${t.cancelled?n("הימים {from} - {to} בלי חשבון. בוטל חשבון שכלל ימים מהם.",e):n("פער בחשבונות: הימים {from} - {to} נמצאים בין חשבונות שהונפקו ואינם כלולים באף חשבון.",e)}</span>
      ${this.actions?a`<div class="row" style="margin-block-start:0.7em">
            <sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.draft({from:t.from,to:t.to}))}>${n("הכנת טיוטה לימים האלה")}</sw-button>
            ${this.settles?a`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${()=>this.ask({from:t.from,to:t.to})}>${n("אין צורך בחשבון")}</sw-button>`:o}
          </div>`:o}`)}renderDialog(t){const e=!this.reason.trim(),s=this.asked;return a`<elec-dialog heading=${n("ימים בלי חשבון")} ?open=${s!==null} data-dialog="give-up" @close=${()=>this.asked=null}>
      ${s?a`<div>${n("הימים")} ${N(s)} ${n("יישארו בלי חשבון, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.")}</div>
            <div class="fld"><label for="gr">${n("למה אין צורך בחשבון")}</label>
              <textarea id="gr" data-reason maxlength="300" class=${e&&this.touched?"err":""} aria-required="true" placeholder=${n("חובה")} .value=${this.reason}
                @input=${i=>{this.reason=i.target.value,this.touched=!0}} @blur=${()=>this.touched=!0}></textarea>
              ${e&&this.touched?a`<div class="msg" role="alert" data-reason-error>${n("צריך לכתוב סיבה")}</div>`:o}</div>
            ${t}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||e||!s} @click=${()=>s&&void this.run(()=>this.actions.giveUp(s,this.reason.trim()))}>${n("סגירת האזהרה")}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${()=>this.asked=null}>${n("חזרה")}</sw-button>
    </elec-dialog>`}renderSettled(){return this.givenUp.length?a`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${n("ימים בלי חשבון")}</b></div>
      <div class="list">${this.givenUp.map(t=>a`<div class="li" data-given-up=${t.from}><div class="grow"><div class="t1">${N(t)}</div>
          <div class="t2">${t.reason}</div><div class="t2">${t.by?a`${t.by} · `:o}${x(S(t.at))}</div></div>
        ${this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.takeBack({from:t.from,to:t.to}))}>${n("החזרת האזהרה")}</sw-button>`:o}</div>`)}</div></div>`:o}};m.styles=[...X.styles,B`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `];f([w({attribute:!1})],m.prototype,"gaps",2);f([w({attribute:!1})],m.prototype,"givenUp",2);f([w({attribute:!1})],m.prototype,"actions",2);f([w({type:Boolean})],m.prototype,"settles",2);f([w({type:Boolean})],m.prototype,"settled",2);f([u()],m.prototype,"asked",2);f([u()],m.prototype,"reason",2);f([u()],m.prototype,"touched",2);f([u()],m.prototype,"busy",2);f([u()],m.prototype,"error",2);m=f([R("bill-gaps")],m);const _t=t=>!!t?.revision,Q=300,zt=(t,e)=>!!t?.reason_required&&!e.trim();function Ct(t,e,s){return t?.reason_required?a`<div class="fld"><label for="ir">${n("למה מנפיקים בכל זאת")}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${Q} aria-required="true" placeholder=${n("חובה, נשמר בהיסטוריה של החשבון")} .value=${e} @input=${i=>s(i.target.value)}></textarea></div>`:o}function He(t,e,s){if(!t?.length)return o;const i=ge(t,e,!!s);return a`<div data-also>${v("warn",a`${i.rows.map((r,l)=>{const d=t[l],p=d.needs==="this"?s?.id:d.bill?.id;return a`<div class="row" data-also-row=${d.needs}><span class="grow">${r}</span>${s&&d.bill&&p?a`<sw-button size="sm" data-correct-also ?disabled=${s.busy} @click=${()=>s.open({id:p,draft:d.correction_id})}>${ye(d)}</sw-button>`:o}</div>`})}${i.more?a`<div class="mut">${i.more}</div>`:o}`)}</div>`}function Tt(t,e,s,i){if(!t)return o;const r=t.billed.length&&t.readings.length?ke:void 0,l=xe(t.billed,e,r&&t.readings.slice(0,r).some(h=>h.take_off)?1:r),d=_e(t.readings,e,r&&t.readings.slice(0,r).some(h=>h.kind==="level_down")?1:r),p=ze(t.small,e),g=Ce(t.small,e),O=Te(t.removed,e),y=Oe(t.unbilled_hours,e);return a`${t.billed.length?a`<div data-same-days>${v("warn",a`<div>${l.lead}</div>
        ${l.rows.map(h=>a`<div data-same-days-row=${h.id}><b>${h.who}</b> · <span class="num">${h.number}</span> · ${h.days}${h.meters?a` · ${h.meters}`:o}</div>`)}
        ${l.more?a`<div class="mut">${l.more}</div>`:o}${l.ratio?a`<div>${l.ratio}</div>`:o}`)}</div>`:o}${t.readings.length?a`<div data-odd-readings>${v("warn",a`${d.rows.map((h,C)=>a`<div class="row" data-odd-row><span class="grow">${h}</span>${t.readings[C].take_off?a`<sw-button size="sm" data-take-off @click=${()=>s.takeOff(t.readings[C])}>${n("הורדה מהחשבון")}</sw-button>`:o}</div>`)}${d.more?a`<div class="mut">${d.more}</div>`:o}`)}</div>`:o}${t.removed.length?a`<div data-removed>${v("ok",a`${O.rows.map((h,C)=>a`<div class="row" data-removed-row><span class="grow">${h}</span>${Je(t.removed[C],s,i)}</div>`)}${O.more?a`<div class="mut">${O.more}</div>`:o}`)}</div>`:o}${g.rows.length?a`<div data-climbed>${v("warn",a`${g.rows.map(h=>a`<div>${h}</div>`)}${g.more?a`<div class="mut">${g.more}</div>`:o}`)}</div>`:o}${t.unbilled_hours.length?a`<div data-unbilled-hours>${v("warn",a`${y.rows.map(h=>a`<div>${h}</div>`)}${y.more?a`<div class="mut">${y.more}</div>`:o}${y.changes.rows.map((h,C)=>Ge(h,y.changes.drafts[C],i))}${y.changes.more?a`<div class="mut">${y.changes.more}</div>`:o}`)}</div>`:o}${He(t.also,e)}${p.rows.length?a`<div class="mut" data-small-steps>${p.rows.map(h=>a`<div>${h}</div>`)}${p.more?a`<div>${p.more}</div>`:o}</div>`:o}${t.unchecked_until?a`<div class="mut" data-unchecked>${Se(t.unchecked_until)}</div>`:o}`}const Ge=(t,e,s)=>a`<div class="row"><span class="grow" data-unbilled-change>${t}</span>${e?a`<sw-button size="sm" data-open-correction @click=${()=>s(e)}>${n("לטיוטת התיקון")}</sw-button>`:o}</div>`;function Je(t,e,s){if(!t.bill)return a`<sw-button size="sm" data-put-back @click=${()=>e.putBack(t)}>${n("החזרה")}</sw-button>`;const i=t.decided;return i?a`<sw-button size="sm" data-correct-there @click=${()=>s({id:i.id,draft:i.correction_id})}>${n("תיקון חשבון {no}",{no:i.number})}</sw-button>`:o}function Ot(t,e){return t instanceof G&&t.code==="issue_needs_confirmation"?{...t.body.details,also:e?.also??[]}:null}class St extends te{constructor(e,s){super(e,s),this.owner=e}hostConnected(){super.hostConnected(),this.off=se(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:e,label:s,items:i,at:r,panel:l=""}){const d=ae(e,[...i]),p=i.find(h=>h.id===r),g=p&&!d.includes(p)?[...d,p]:d;if(!g.length)return o;const{variant:O,adaptive:y}=this.props(ie(e));return a`<sw-tabs data-tab-row=${e} style="align-self:flex-start" .items=${g} .active=${r} .variant=${O} ?adaptive=${y} group-label=${s} panel=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}var Ve=Object.defineProperty,We=Object.getOwnPropertyDescriptor,z=(t,e,s,i)=>{for(var r=i>1?void 0:i?We(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&Ve(e,s,r),r};const Ye=5,E=t=>{const e=new Date(t);return[e.getFullYear(),String(e.getMonth()+1).padStart(2,"0"),String(e.getDate()).padStart(2,"0")].join("-")};let k=class extends P{constructor(){super(...arguments),this.kind="electricity",this.reports=[],this.hiddenOnes=[],this.all=!1,this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){const t=r=>r.filter(l=>l.kind===this.kind),e=r=>(r instanceof G&&(r.status===403||r.status===404)||(this.error=c("הדיווחים של הדיירים לא נטענו.")),{items:[]});this.error="";const[s,i]=await Promise.all([he().catch(e),pe().catch(e)]);this.reports=t(s.items),this.hiddenOnes=t(i.items)}async answer(t,e){const s={number:t.number,name:ue(t.customer_name),sum:j(t.total),date:q(E(t.reported_at))};if(!(!(e?await M({heading:c("התשלום התקבל?"),body:c("חשבון {number} של {name}, {sum}, יסומן כשולם בתאריך {date}. הדייר יראה באפליקציה אישור תשלום.",s),confirmLabel:c("סימון כשולם")}):await M({heading:c("התשלום לא התקבל?"),body:c("חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.",s),confirmLabel:c("לא התקבל")}))||this.busy)){this.busy=t.bill_id,this.error="";try{e?await me(t,E(t.reported_at)):await we(t),this.reports=this.reports.filter(r=>r.bill_id!==t.bill_id),this.dispatchEvent(new CustomEvent("resident-bills-changed")),await this.updateComplete,this.renderRoot.querySelector("#rh")?.focus()}catch(r){this.error=L(r)}finally{this.busy=""}}}row(t){const e=[t.means?be(t.means):"",c("דווח ב־{date}",{date:q(E(t.reported_at))})].filter(Boolean),s=`${t.customer_name}, ${t.number}`;return a`<li data-report=${t.bill_id}><span class="tx"><b><bdi>${t.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${ve({id:t.bill_id,utility:t.kind})}><bdi>${t.number}</bdi></a> · <span class="bit">${q(t.period.start)} - ${q(t.period.end)}</span></span>
      <small>${e.map((i,r)=>a`${r?" · ":""}<span class="bit">${i}</span>`)}</small></span>
      <span class="sum"><bdi>${j(t.total)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(t,!0)}>${c("התקבל")}</sw-button>
        <sw-button size="sm" data-not-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(t,!1)}>${c("לא התקבל")}</sw-button></span></li>`}notShown(){if(!this.hiddenOnes.length)return o;const t=this.hiddenOnes.reduce((e,s)=>e+s.bills,0);return a`<details data-hidden-bills><summary>${t===1?c("חשבון אחד לא מוצג לדייר"):c("{n} חשבונות לא מוצגים לדיירים",{n:t})}</summary>
      <p>${c("חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.")}</p>
      <ul>${this.hiddenOnes.map(e=>a`<li data-hidden-row><span class="tx"><b><bdi>${e.customer_name}</bdi></b> · ${c("לקוח {n}",{n:e.customer_number})}
        <small>${e.bills===1?c("חשבון אחד"):c("{n} חשבונות",{n:e.bills})} · ${e.reason==="no_place"?e.meters.length>1?c("למונים אין יחידה"):c("למונה אין יחידה"):c("המונה ביחידה שלא הייתה של הלקוח בימי החשבון")}</small></span>
        <span class="meters">${e.meters.map(s=>a`<a href=${fe({id:s.id,utility:e.kind==="water"?"water":"power"})}><bdi>${s.name}</bdi></a>`)}</span></li>`)}</ul></details>`}render(){const t=this.all?this.reports:this.reports.slice(0,Ye);return a`${this.reports.length||this.error?a`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length===1?c("דייר אחד דיווח ששילם"):this.reports.length?c("דיווחי תשלום של דיירים: {n}",{n:this.reports.length}):c("דיווחי תשלום של דיירים")}</h3>
        ${this.error?a`<p class="bad" role="alert">${this.error}</p>`:o}
        ${t.length?a`<ul>${t.map(e=>this.row(e))}</ul>`:o}
        ${this.reports.length>t.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${c("עוד {n}",{n:this.reports.length-t.length})}</sw-button>`:o}
        ${this.error&&!this.reports.length?a`<sw-button class="more" size="sm" @click=${()=>void this.load()}>${c("לנסות שוב")}</sw-button>`:o}</section>`:o}
      ${this.notShown()}`}};k.styles=B`
    :host { display: contents; }
    section, details { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); padding: var(--sw-s-3h) var(--sw-s-4); color: var(--sw-text); font-size: var(--sw-fs-md); }
    section { padding-block-end: var(--sw-s-1); }
    details { padding-block: var(--sw-s-1); }
    h3, summary { margin: 0; font-size: var(--sw-fs-md); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    h3:focus { outline: none; }
    summary { cursor: pointer; min-block-size: var(--sw-touch-desktop); display: flex; align-items: center; gap: var(--sw-s-2); }
    summary::before { content: ''; flex: none; inline-size: .4em; block-size: .4em; border: solid currentColor; border-width: 0 .14em .14em 0; transform: rotate(45deg); }
    details[open] > summary::before { transform: rotate(-135deg); }
    p { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ul { list-style: none; margin: var(--sw-s-2) 0 0; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-2) var(--sw-s-4); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); }
    .tx { flex: 1 1 15em; min-inline-size: 0; overflow-wrap: anywhere; line-height: 1.4; }
    .tx b { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    small, .no { display: block; }
    small { font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .sum { flex: none; font-weight: var(--sw-fw-semibold); font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--sw-heading); }
    .bit { white-space: nowrap; }
    .acts { flex: none; display: flex; gap: var(--sw-s-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .meters { flex: 1 1 12em; display: flex; flex-wrap: wrap; gap: var(--sw-s-1) var(--sw-s-3); min-inline-size: 0; overflow-wrap: anywhere; }
    .bad { color: var(--sw-danger-text); }
    .more { margin-block-start: var(--sw-s-2); }
    /* a finger's height without a taller line */
    .tx a { padding-block: var(--sw-s-3); }
    .meters a { display: inline-flex; align-items: center; min-block-size: var(--sw-touch-desktop); }
  `;z([w()],k.prototype,"kind",2);z([u()],k.prototype,"reports",2);z([u()],k.prototype,"hiddenOnes",2);z([u()],k.prototype,"all",2);z([u()],k.prototype,"busy",2);z([u()],k.prototype,"error",2);k=z([R("resident-bills-desk")],k);const Xe=400;class Bt{constructor(e,s,i){this.host=e,this.medium=s,this.calls=i,this.line=null,this.gone=null,this.amount="",this.reason="",this.after=null,this.error="",this.busy=!1,this.timer=0,this.asked=0,this.running=Promise.resolve(),e.addController(this)}hostDisconnected(){this.close()}get open(){return!!(this.line??this.gone)}takeOff(e){this.start(e,null,e.take_off??"")}putBack(e){this.start(null,e,"")}start(e,s,i){Object.assign(this,{line:e,gone:s,amount:i,reason:"",after:null,error:""}),this.host.requestUpdate(),this.look()}close(){window.clearTimeout(this.timer),this.asked++,Object.assign(this,{line:null,gone:null}),this.host.requestUpdate()}get change(){const{meter:e,at:s}=this.line??this.gone;return{meter_id:e.id,at:s,amount:this.gone?null:this.amount.trim(),reason:this.reason.trim()}}get wrong(){const e=Number(this.amount.trim()||NaN);return!this.gone&&!(e>0&&e<=Number(this.line?.amount))}look(){const e=++this.asked;this.after=null,!this.wrong&&(this.running=this.running.then(async()=>{if(e!==this.asked)return;const s=await this.calls.preview(this.change).catch(()=>null);e===this.asked&&(this.after=s,this.host.requestUpdate())}))}type(e){this.amount=e,this.asked++,this.after=null,this.error="",window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>this.look(),Xe),this.host.requestUpdate()}async save(){if(!(this.busy||this.wrong||!this.reason.trim())){window.clearTimeout(this.timer),this.busy=!0,this.error="",this.host.requestUpdate();try{await this.running,await this.calls.save(this.change),this.close()}catch(e){this.error=this.calls.error(e)}finally{this.busy=!1,this.host.requestUpdate()}}}dialog(e){const s=Be(this.medium),i=p=>this.medium==="energy"&&p?Ee(p):p??"",r=!!this.gone,l=this.line?.amount??"",d=(p,g)=>a`${x(p)} <span class="mut" aria-hidden="true">←</span> <b data-after>${g===void 0?a`<span class="mut">…</span>`:x(g)}</b>`;return a`<elec-dialog heading=${r?n("החזרת קפיצה לחשבון"):n("הורדת קפיצה מהחשבון")} row ?open=${this.open} data-dialog="jump" @close=${()=>this.close()}>
      ${this.open?a`<div>${r?n("הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.",{n:i(this.gone?.amount),unit:s,meter:this.gone?.meter.name??"",day:qe(this.gone?.day??"")}):Pe(this.line,this.medium)}</div>
            ${r?o:a`<sw-field class="fld" label=${n("כמה להוריד")} unit=${s} hint=${n("ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.",{n:i(l)})}><input class="ltr ${this.wrong?"err":""}" aria-invalid=${this.wrong?"true":"false"} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${p=>this.type(p.target.value)} /></sw-field>`}
            <div class="fld"><label for="jr">${n("הסיבה")}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${Q} aria-required="true" placeholder=${n("חובה, נשמר בהיסטוריה של החשבון")} .value=${this.reason} @input=${p=>{this.reason=p.target.value,this.host.requestUpdate()}}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${n("צריכה ({unit})",{unit:s})}</dt><dd>${d(i(e.amount),this.after?i(this.after.amount):void 0)}</dd><dt>${n("סה״כ לתשלום")}</dt><dd>${d(D(e.total),this.after?D(this.after.total):void 0)}</dd></dl>
            ${r?o:a`<div data-jump-real>${n("צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.")}</div>`}
            <div class="mut">${this.line?.partly?n("חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה."):n("הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.")}</div>
            ${this.error?v("err",this.error):o}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||this.wrong||!this.reason.trim()} @click=${()=>void this.save()}>${r?n("החזרה לחשבון"):n("הורדה מהחשבון")}</sw-button>
      <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${n("חזרה")}</sw-button>
    </elec-dialog>`}}const Ze={name:n("שם"),address:n("כתובת"),phone:n("טלפון"),email:n("דוא״ל"),tax_id:n("ת.ז. / ח.פ.")};function qt(t){const e=t.changed_details??[],s=(i,r)=>r?i.field==="name"||i.field==="address"?r:x(r):a`<span class="mut">${n("ריק")}</span>`;return a`${t.account_customer?v("warn",a`<span data-account-customer>${n("הטיוטה על שם {customer}, וקבוצת המונים שייכת היום ל{now}. לחשבון על שם {now} מוחקים את הטיוטה ומכינים חדשה.",{customer:t.customer.name??"",now:t.account_customer.name})}</span>`):o}
    ${e.length?v("info",a`<b>${n("פרטי הלקוח השתנו מאז החשבון המקורי")}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${e.map(i=>a`<li data-field=${i.field}>${Ze[i.field]}: ${s(i,i.was)}, ${n("ועכשיו")} ${s(i,i.now)}</li>`)}</ul>`):o}`}const F={refund:n("להחזר"),add:n("להשלמה"),none:n("אין הפרש")},Pt=n("החשבון הקודם סומן כשולם"),Et=n("סה״כ החשבון"),ee=t=>t.way==="none"?F.none:a`${F[t.way]} ${x(Y(t.sum))}`;function At(t,e,s){const i=s?W(e):null;return i?a`<dd>${t}, <span data-paid-difference=${i.way}>${ee(i)}</span></dd>`:a`<dd>${t}</dd>${Qe(e)}`}function Qe(t){const e=W(t);return e?a`<dt>${n("החשבון הקודם")}</dt><dd data-paid-before>${x(Y(e.total))}, ${n("סומן כשולם")}</dd><dt>${n("ההפרש")}</dt><dd data-paid-difference=${e.way}>${ee(e)}</dd>`:o}function Rt(t){const e=t.slice(0,3).map(J).join(", ");return t.length>3?c("{a} ועוד {n}",{a:e,n:t.length-3}):e}const Lt=()=>a`<p class="mut wide" style="margin:0" data-notes-hidden>${c("יש הערות. רק מי שמנהל את כל הבניינים של הלקוח רואה אותן.")}</p>`,U=t=>t==="water"?"infra/water/customers":"energy/customers",Mt={buildings:async()=>(await Me()).buildings,floors:async t=>[...(await Le(t)).floors].sort((e,s)=>s.level-e.level).map(e=>({id:e.id,name:e.name,units:e.units.map(s=>({id:s.id,name:J({...s,unit_id:s.id,floor_name:e.name}),free:s.state!=="occupied"}))})),preview:$e,number:async t=>(await ne(`${U(t)}/next-number`)).customer_number,save:(t,e)=>re(U(t),e)};function jt(t,e){const s=n("כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון");return a`<div class="card" data-card="climb"><div class="hd"><b class=${t==="energy"?"h3":o}>${t==="energy"?n("חשבון חשמל שיוצא אוטומטית"):n("חשבון שיוצא אוטומטית")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${e.hold?"draft":"send"} ?disabled=${!e.edit||e.busy}
        .options=${[{value:"draft",label:n("להשאיר טיוטה לבדיקה"),attrs:{"data-climb":"draft"}},{value:"send",label:n("לשלוח כרגיל"),attrs:{"data-climb":"send"}}]}
        @change=${i=>e.save(i.detail.value==="draft")}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${n("הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.")}</div>
    ${e.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${t==="energy"?n("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):n("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}var et=Object.defineProperty,$=(t,e,s,i)=>{for(var r=void 0,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=d(e,s,r)||r);return r&&et(e,s,r),r};function I(t,e){try{const s=localStorage.getItem(t);return s?JSON.parse(s):e}catch{return e}}function K(t,e){try{localStorage.setItem(t,JSON.stringify(e))}catch{}}const tt=6e4,Dt=B`
  .cols {
    display: grid;
    grid-template-columns: 240px minmax(0, 1fr);
    gap: 14px;
    align-items: start;
  }
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
    gap: 12px;
  }
  .mcard {
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-align: start;
    font: inherit;
    color: inherit;
    cursor: pointer;
    min-block-size: var(--elec-touch);
  }
  /* R5-MEDIA-ENERGY-297 (WKWATER-POLISH-2331 for water): today's figure is the card's display numeral; the card answers the press */
  .mcard .big {
    font-size: var(--sw-fs-4xl);
    font-weight: 800;
    letter-spacing: -0.03em;
    line-height: 1.05;
    font-variant-numeric: tabular-nums;
    color: var(--sw-heading, var(--sw-text));
  }
  .mcard {
    transition: transform var(--sw-t-press) var(--sw-ease-out), box-shadow var(--sw-t-fast) var(--sw-ease);
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }
  .mcard:active {
    transform: scale(var(--sw-press-scale));
    box-shadow: var(--sw-shadow-1);
  }
  /* RELEASE-2450-TRAIN phase 1: the meters table fits its card at 1024 px (no sideways scroll, owner rule). As table.t's cells did, the
     state cell lets a stale meter's "since" note take a second line under its chip (the chip itself never breaks), and a long column
     title takes two lines; both only when the card is too narrow for one line. */
  sw-table.t[data-meters-table]::part(head),
  sw-table.t[data-meters-table]::part(cell-status) {
    white-space: normal;
  }
`,Nt=B`
  @media (max-width: 899px) {
    .cols {
      grid-template-columns: minmax(0, 1fr);
    }
    .tree-card {
      display: none;
    }
    .head .inp {
      flex: 1 1 200px;
    }
    /* the phone's area select fills the row beside the add button (one tidy row instead of a short select and a shorter button) */
    .head .inp.phone-only {
      flex: 1 1 160px;
    }
  }
  /* NOSCROLL-297 (owner rule: a control screen fits the viewport on a desktop): the tree and the meters list take the height left
     under the head and the tiles; the table (its header row stays in place), the cards and the tree each scroll inside their own
     box, never the page. Below 240 px of room the row keeps that height and the page scrolls (a very short window). */
  @media (min-width: 900px) {
    [data-elec='meters'][data-state='ready'],
    [data-water='meters'][data-state='ready'] {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .cols {
      flex: 1 1 auto;
      min-block-size: 240px;
      grid-template-rows: minmax(0, 1fr);
    }
    .cols > .tree-card {
      max-block-size: 100%;
      box-sizing: border-box;
      overflow-y: auto;
      scrollbar-width: thin;
    }
    .cols > .mlist {
      display: flex;
      flex-direction: column;
      max-block-size: 100%;
      min-block-size: 0;
      min-inline-size: 0;
    }
    .mlist > .scrollx,
    .mlist > .cards {
      min-block-size: 0;
      overflow: auto;
      scrollbar-width: thin;
    }
    /* GATEFIX2240-297: in a box of fixed height the grid shared that height out among its rows (the cards are overflow-clipped, so
       their automatic minimum is 0): at 1024 px the meter cards were squeezed and their reading row spilled below the card, at 1440 px
       they were stretched. Rows keep their content height and start at the top; the box scrolls. */
    .mlist > .cards {
      padding: 2px;
      grid-auto-rows: max-content;
      align-content: start;
    }
    /* CR-CMP2-TABLES-CONSUMPTION-2450: the table is the shared sw-table, the list's scroll box itself; its header row sticks on its own */
  }
`;class b extends P{constructor(e){super(),this.cfg=e,this.bubbleSkin=new H(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.collapsed=[],this.building="",this.buildingMeta=null,this.toaster=new je(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.poller=new oe(this),this.view=I(e.viewKey,"table"),this.collapsed=I(e.collapseKey,[]),this.access=e.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(e,s){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(e=>this.access=e),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.load(!0),this.poller.every("rows",tt,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.stopAccess?.(),super.disconnectedCallback()}async load(e){e&&(this.phase="loading");try{const s=await this.fetchMeters();this.meters=s;const i=this.readBuildingFilter();this.buildingMeta=i,this.building=le(i,this.building||de()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(e,s)}catch(s){(e||this.phase!=="ready")&&(this.error=L(s),this.phase="error")}}get areaFilter(){return this.params.get("area")??""}setParams(e){const s=new URLSearchParams(this.params);for(const[r,l]of Object.entries(e))l?s.set(r,l):s.delete(r);const i={};s.forEach((r,l)=>i[l]=r),ce(this.cfg.route,i)}setView(e){this.view=e,K(this.cfg.viewKey,e)}toggleFloor(e){this.collapsed=this.collapsed.includes(e)?this.collapsed.filter(s=>s!==e):[...this.collapsed,e],K(this.cfg.collapseKey,this.collapsed)}scoped(){const e=this.building;return e?this.meters.filter(s=>this.inBuilding(s,e)):this.meters}visible(){const e=this.q.trim().toLowerCase(),s=this.areaFilter;return this.scoped().filter(i=>(!s||this.inArea(i,s))&&(!e||this.matchesSearch(i,e)))}renderBuildings(){return this.buildingMeta?a`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${e=>this.building=e.detail.value}></sw-building-filter>`:o}onKey(e,s){(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),this.openMeter(s))}placeRows(){const e=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null},...this.morePlaces()];for(const s of this.areaTree()){const i=!this.collapsed.includes(s.floor_id);if(e.push({id:`floor:${s.floor_id}`,kind:"floor",name:s.name,depth:0,count:s.count,dot:null,open:i}),i)for(const r of s.areas)e.push({id:r.area_id,kind:"area",name:r.name,depth:1,count:r.count,dot:null})}return e}morePlaces(){return[]}moreRows(){return 0}extraAdd(){return o}renderTree(){const e=this.texts();return a`<sw-place-tree data-area-tree heading=${e.areas} foldLabel=${e.fold} unfoldLabel=${e.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${s=>this.setParams({area:s.detail==="all"?null:s.detail})}
      @place-toggle=${s=>this.toggleFloor(s.detail.slice(6))}></sw-place-tree>`}addButton(){return this.access.manage?a`${this.extraAdd()}<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:o}renderHead(){const e=this.texts(),s=this.areaTree();return a`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${e.search} aria-label=${e.search} .value=${this.q} @input=${i=>this.q=i.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${e.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${e.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${e.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${e.area} @change=${i=>this.setParams({area:i.target.value||null})}>
        <option value="" ?selected=${!this.areaFilter}>${e.allAreas}</option>
        ${this.morePlaces().map(i=>a`<option value=${i.id} ?selected=${i.id===this.areaFilter}>${i.name}</option>`)}${s.flatMap(i=>i.areas.map(r=>a`<option value=${r.area_id} ?selected=${r.area_id===this.areaFilter}>${r.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const e=this.params.get("meter")??"",s=e?this.renderCard(e):o;if(this.phase==="loading")return this.frame("loading",a`<div class="card">${Array.from({length:7},()=>this.skeletonRow(a`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const l=this.texts();return this.frame("error",a`<sw-state-panel state="error" heading=${l.loadError} hint=${this.error} actionLabel=${l.retry} @action=${()=>void this.load(!0)}></sw-state-panel>`)}if(!this.meters.length&&!this.morePlaces().length)return this.frame("empty",a`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const i=this.visible(),r=!i.length&&!this.moreRows()?this.renderNoResults():a`${this.view==="cards"?this.renderCards(i):this.renderTable(i)}${this.renderRows(i)}`;return this.frame("ready",a`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:o}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${r}</div></div>
      ${this.renderAdd()}${s}
    `)}}$([w({attribute:!1})],b.prototype,"segments");$([w({attribute:!1})],b.prototype,"params");$([u()],b.prototype,"meters");$([u()],b.prototype,"phase");$([u()],b.prototype,"error");$([u()],b.prototype,"q");$([u()],b.prototype,"view");$([u()],b.prototype,"collapsed");$([u()],b.prototype,"access");$([u()],b.prototype,"building");$([u()],b.prototype,"buildingMeta");$([u()],b.prototype,"narrow");export{kt as A,yt as B,X as E,Bt as J,b as M,St as T,He as a,Ot as b,Et as c,ee as d,v as e,qt as f,_t as g,At as h,Tt as i,Rt as j,Dt as k,zt as l,Pt as m,Lt as n,Nt as o,Qe as p,jt as q,Ct as r,Mt as s,Ne as t,x as u,bt as v,vt as w,ft as x,gt as y,xt as z};
