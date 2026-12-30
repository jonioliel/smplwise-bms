import{A as o,a as D,K as pt,n as E,E as g,b as a,eH as i,q as U,o as p,z as Y,c as I,ev as Tt,aS as Ot,ew as Ct,eR as zt,gu as qt,eA as Pt,kS as Q,et as Bt,gt as mt,J as Mt,b4 as St,bw as Et,kl as Lt,km as Rt,aj as Dt}from"./index-quW4A4Qy.js";import"./sw-pager-B3LOY2zA.js";import{f as C,d as At,i as y,e as Z,a as Nt,b as j}from"./elec-format-BZMQI6J0.js";import{b as R,f as jt}from"./format-DqcCWK5f.js";import{b as Ut}from"./day-key-CjpNVc6K.js";import{e as It}from"./every-page-BEFDLf7E.js";import{L as Ft}from"./long-lists-DylBGJgC.js";import{F as Gt}from"./page-fit-aHPGaKNe.js";import{l as Ht}from"./load-state-DNbMhxEC.js";import{B as vt,u as Wt,k as Kt,l as Jt,m as Xt,r as Yt,n as Vt,o as Qt,q as Zt,t as te,v as ee,x as se,y as ae,z as ie,A as re,E as tt,C as ft,D as ne,F as oe,G as le,p as $t,H as et,I as st,J as de,K as ce,L as he}from"./electricity-billing-Biil0gYz.js";import{L as ue,r as pe,v as me}from"./load-state-logic-BQY85pC8.js";import{c as at}from"./confirm-dialog-CjXj-M4o.js";import{N as ve,O as fe,d as N,m as it,o as $e,P as we,Q as be,p as wt,f as ge}from"./doors-C3R-mCQi.js";import{t as u}from"./customer-card-CapSpxt2.js";import{m as ye}from"./payments-words-qg5Rl06P.js";import{j as ke,k as _e,h as xe,b as Te,m as Oe}from"./routes-DXdCZrqj.js";import{s as Ce}from"./seen-dRfXGfiL.js";import{e as ze}from"./styles-CcV5v6ks.js";import{b as qe,c as Pe}from"./tenants-S_CBAq5U.js";import"./sw-chip-choice-CwSi9bxu.js";import{l as G}from"./live-CwXAA-nC.js";import"./sw-place-tree-DQeDNvJg.js";import{S as Be,w as rt}from"./sub-area-rows-DuRa2cfb.js";import{F as Me}from"./folded-places-RJX7BCR6.js";import{T as Se}from"./toast-controller-BPX0Tkjm.js";const Ee={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},Le=e=>Ee[e]??o;var Re=Object.defineProperty,De=Object.getOwnPropertyDescriptor,M=(e,t,s,r)=>{for(var n=r>1?void 0:r?De(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Re(t,s,n),n};class bt extends D{constructor(){super(...arguments),this.skin=new pt(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[ze]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const gt={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},Hs=e=>a`<span class="chip ${gt[e]}" data-bill-state=${e}>${vt[e]}</span>`,Ws=e=>a`<span class="chip" data-tone=${Le(gt[e])} data-bill-state=${e}>${vt[e]}</span>`;function Ks(e,t,s,r){return a`<div class="card" data-elec-state=${e}>
    <div class="empty ${e==="error"?"err":""}" role=${e==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${t} size="28"></sw-icon></div>
      <h3>${s}</h3>
      ${r?a`<sw-button variant=${r.primary?"primary":"secondary"} @click=${r.run}>${r.label}</sw-button>`:o}
    </div>
  </div>`}function Js(e=6){return a`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${i("טוען")}>
    ${Array.from({length:e},()=>a`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const v=(e,t,s=e==="ok"?"✓":e==="info"?"i":"!")=>a`<div class="alert ${e}" role=${e==="err"?"alert":"status"}><span class="x" aria-hidden="true">${s}</span><div>${t}</div></div>`,Xs=e=>a`<div class="alert err" role="alert" ${Ce(e)}><span class="x" aria-hidden="true">!</span><div>${e}</div></div>`;let J="";const Ys=e=>{J=e},Vs=()=>{const e=J;return J="",e},b=e=>a`<span class="num">${e}</span>`;let z=class extends D{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1,this.row=!1,this.tight=!1}render(){return a`<sw-sheet solid ?tall=${this.tight} ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};z.styles=E`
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
    @media (max-width: 1100px) {
      :host([row]) .body {
        gap: 10px;
      }
      :host([row][tight]) .body {
        gap: var(--sw-s-1h);
      }
    }
    @media (max-width: 767px) {
      .act {
        flex-direction: column;
      }
      :host([row]) .act {
        flex-direction: row;
      }
    }
  `;M([g({type:Boolean,reflect:!0})],z.prototype,"open",2);M([g()],z.prototype,"heading",2);M([g({type:Boolean,reflect:!0})],z.prototype,"wide",2);M([g({type:Boolean})],z.prototype,"locked",2);M([g({type:Boolean,reflect:!0})],z.prototype,"row",2);M([g({type:Boolean,reflect:!0})],z.prototype,"tight",2);z=M([U("elec-dialog")],z);var Ae=Object.defineProperty,Ne=Object.getOwnPropertyDescriptor,T=(e,t,s,r)=>{for(var n=r>1?void 0:r?Ne(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Ae(t,s,n),n};const H=3,W=e=>a`${b(R(e.from))} - ${b(R(e.to))}`;let k=class extends bt{constructor(){super(...arguments),this.gaps=[],this.givenUp=[],this.actions=null,this.settles=!1,this.settled=!1,this.asked=null,this.reason="",this.touched=!1,this.busy=!1,this.page=1,this.error=""}async run(e){if(!this.busy){this.busy=!0,this.error="";try{const t=await e();this.asked=null,t&&this.dispatchEvent(new CustomEvent("changed",{detail:t}))}catch(t){this.error=Y(t)}finally{this.busy=!1}}}ask(e){[this.asked,this.reason,this.touched,this.error]=[e,"",!1,""]}render(){const e=this.error?v("err",this.error):o;return this.settled?a`${this.renderSettled()}${e}`:a`${this.renderGaps()}${this.asked?o:e}${this.renderDialog(e)}`}renderGaps(){const e=this.gaps.filter(t=>t.why==="before");return e.length<2?this.gaps.map(t=>this.renderGap(t)):a`${this.renderBefore(e)}${this.gaps.filter(t=>t.why!=="before").map(t=>this.renderGap(t))}`}renderBefore(e){const t=Math.ceil(e.length/H),s=Math.min(this.page,t),r=e.every((n,l)=>!l||Ut(e[l-1].to,1)===n.from);return a`<div data-gaps-before>${v("warn",a`<div>${e.length===1?i("תקופה אחת בלי חשבון. היא הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון."):i("{n} תקופות בלי חשבון. הן הסתיימו לפני שקבוצת המונים נוצרה, והמערכת לא תכין להן חשבון.",{n:e.length})}</div>
      ${e.slice((s-1)*H,s*H).map(n=>a`<div class="row" style="margin-block-start:0.7em"><span class="grow" data-billing-gap=${n.from}>${W(n)}</span>${this.keys(n)}</div>`)}
      ${t>1||r&&this.actions&&this.settles?a`<div class="row" style="margin-block-start:0.7em">
        ${r&&this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-gap-all ?disabled=${this.busy} @click=${()=>this.ask({from:e[0].from,to:e[e.length-1].to})}>${i("אין צורך בחשבון לכולן")}</sw-button>`:o}
        <span class="grow"></span><sw-pager .page=${s} .pages=${t} label=${i("תקופות בלי חשבון")} @page-change=${n=>this.page=n.detail.page}></sw-pager></div>`:o}`)}</div>`}words(e){const t={from:R(e.from),to:R(e.to)};if(e.cancelled)return i("הימים {from} - {to} בלי חשבון. בוטל חשבון שכלל ימים מהם.",t);switch(e.why){case"part":return i("הימים {from} - {to} בלי חשבון. הוכן חשבון רק לחלק מהתקופה, והמערכת לא תכין חשבון לשאר הימים.",t);case"ahead":return i("הימים {from} - {to} לא ייכנסו לחשבון אוטומטי, כי כבר הוכן חשבון לחלק מהתקופה. כשהתקופה תסתיים אפשר יהיה להכין להם טיוטה כאן.",t);case"before":return i("הימים {from} - {to} בלי חשבון. התקופה הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.",t);case"deleted":return i("הימים {from} - {to} בלי חשבון. הטיוטה שלהם נמחקה, והמערכת לא תכין טיוטה חדשה.",t);default:return i("פער בחשבונות: הימים {from} - {to} נמצאים בין חשבונות שהונפקו ואינם כלולים באף חשבון.",t)}}keys(e){if(!this.actions)return o;const t={from:e.from,to:e.to};return a`<sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.draft(t))}>${i("הכנת טיוטה לימים האלה")}</sw-button>
      ${this.settles?a`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${()=>this.ask(t)}>${i("אין צורך בחשבון")}</sw-button>`:o}`}renderGap(e){return v("warn",a`<span data-billing-gap=${e.from} ?data-cancelled=${e.cancelled}>${this.words(e)}</span>
      ${this.actions&&e.why!=="ahead"?a`<div class="row" style="margin-block-start:0.7em">${this.keys(e)}</div>`:o}`)}renderDialog(e){const t=!this.reason.trim(),s=this.asked;return a`<elec-dialog heading=${i("ימים בלי חשבון")} ?open=${s!==null} data-dialog="give-up" @close=${()=>this.asked=null}>
      ${s?a`<div>${i("הימים")} ${W(s)} ${i("יישארו בלי חשבון, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.")}</div>
            <div class="fld"><label for="gr">${i("למה אין צורך בחשבון")}</label>
              <textarea id="gr" data-reason maxlength="300" class=${t&&this.touched?"err":""} aria-required="true" placeholder=${i("חובה")} .value=${this.reason}
                @input=${r=>{this.reason=r.target.value,this.touched=!0}} @blur=${()=>this.touched=!0}></textarea>
              ${t&&this.touched?a`<div class="msg" role="alert" data-reason-error>${i("צריך לכתוב סיבה")}</div>`:o}</div>
            ${e}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||t||!s} @click=${()=>s&&void this.run(()=>this.actions.giveUp(s,this.reason.trim()))}>${i("סגירת האזהרה")}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${()=>this.asked=null}>${i("חזרה")}</sw-button>
    </elec-dialog>`}renderSettled(){return this.givenUp.length?a`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${i("ימים בלי חשבון")}</b></div>
      <div class="list">${this.givenUp.map(e=>a`<div class="li" data-given-up=${e.from}><div class="grow"><div class="t1">${W(e)}</div>
          <div class="t2">${e.reason}</div><div class="t2">${e.by?a`${e.by} · `:o}${b(R(e.at))}</div></div>
        ${this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.takeBack({from:e.from,to:e.to}))}>${i("החזרת האזהרה")}</sw-button>`:o}</div>`)}</div></div>`:o}};k.styles=[...bt.styles,E`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `];T([g({attribute:!1})],k.prototype,"gaps",2);T([g({attribute:!1})],k.prototype,"givenUp",2);T([g({attribute:!1})],k.prototype,"actions",2);T([g({type:Boolean})],k.prototype,"settles",2);T([g({type:Boolean})],k.prototype,"settled",2);T([p()],k.prototype,"asked",2);T([p()],k.prototype,"reason",2);T([p()],k.prototype,"touched",2);T([p()],k.prototype,"busy",2);T([p()],k.prototype,"page",2);T([p()],k.prototype,"error",2);k=T([U("bill-gaps")],k);const Qs=e=>!!e?.revision,yt=300,je=(e,t)=>!!e?.reason_required&&!t.trim();function Zs(e,t,s,r){if(!e?.reason_required)return o;const n=r&&je(e,t);return a`<div class="fld"><label for="ir">${i("למה מנפיקים בכל זאת")}</label>
    <textarea id="ir" data-issue-reason class=${n?"err":""} rows="2" maxlength=${yt} aria-required="true" aria-invalid=${n?"true":"false"} placeholder=${i("חובה, נשמר בהיסטוריה של החשבון")} .value=${t} @input=${l=>s(l.target.value)}></textarea>
    ${n?a`<div class="msg" role="alert" data-issue-reason-error>${i("צריך לכתוב סיבה")}</div>`:o}</div>`}function kt(e,t,s){if(!e?.length)return o;const r=ie(e,t,!!s);return a`<div data-also>${v("warn",a`${r.rows.map((n,l)=>{const d=e[l],c=d.needs==="this"?s?.id:d.bill?.id;return a`<div class="row" data-also-row=${d.needs}><span class="grow">${n}</span>${s&&d.bill&&c?a`<sw-button size="sm" data-correct-also ?disabled=${s.busy} @click=${()=>s.open({id:c,draft:d.correction_id})}>${re(d)}</sw-button>`:o}</div>`})}${r.more?a`<div class="mut">${r.more}</div>`:o}`)}</div>`}const ta=(e,t,s)=>e.also_unchecked?a`<div class="mut" data-also-unchecked>${Wt()}</div>`:kt(e.also,t,s);function ea(e){if(e.failed)return a`<div data-void-unchecked>${v("warn",se())}</div>`;const t=e.payments??[];return t.length?a`<div data-void-payment>${v("warn",a`${t.map(s=>a`<div>${ae(s)}</div>`)}`)}</div>`:o}const nt=e=>!!e.take_off||!!e.stood?.can_take_off,ot=(e,t)=>a`<sw-button size="sm" data-take-off @click=${()=>t.takeOff(e)}>${e.take_off?i("הורדה מהחשבון"):i("הורדה בכל זאת")}</sw-button>`;function Ue(){const e=Tt().manage&&Ot(xe.settings("business"));return a`<div data-pay-missing>${v("warn",a`<div class="row"><span class="grow">${i("הדייר לא יראה איך לשלם, כי פרטי התשלום עוד לא מולאו.")}</span>${e?a`<sw-button size="sm" data-pay-missing-go @click=${()=>ke(_e.settings("business"))}>${i("לפרטי התשלום")}</sw-button>`:o}</div>`)}</div>`}const sa=e=>!!e&&e.pay_missing&&e.billed.length>0&&e.readings.length>0;function aa(e,t,s,r){if(!e)return o;const n=e.payments??[],l=[e.billed,e.readings,n].filter(h=>h.length).length,d=l>2?1:l>1?Xt:void 0,c=Kt(n,d),$=Jt(e.billed,t,d&&e.readings.slice(0,d).some(nt)?1:d),m=Yt(e.readings,t,d&&e.readings.slice(0,d).some(h=>h.kind==="level_down")?1:d),w=Vt(e.small,t),f=e.small.filter(h=>h.kind!=="climbed"),A=Qt(e.small,t),F=Zt(e.removed,t),B=te(e.unbilled_hours,t);return a`${n.length?a`<div data-payments>${v("warn",a`${c.rows.map(h=>a`<div>${h}</div>`)}${c.more?a`<div class="mut">${c.more}</div>`:o}<div>${c.so}</div>`)}</div>`:o}${e.billed.length?a`<div data-same-days>${v("warn",a`<div>${$.lead}</div>
        ${$.rows.map(h=>a`<div data-same-days-row=${h.id}><b><bdi>${h.who}</bdi></b> · <span class="num">${h.number}</span> · ${h.days}${h.meters?a` · <bdi>${h.meters}</bdi>`:o}</div>`)}
        ${$.more?a`<div class="mut">${$.more}</div>`:o}${$.ratio?a`<div>${$.ratio}</div>`:o}`)}</div>`:o}${e.readings.length?a`<div data-odd-readings>${v("warn",a`${m.rows.map((h,O)=>a`<div class="row" data-odd-row><span class="grow">${h}</span>${nt(e.readings[O])?ot(e.readings[O],s):o}</div>`)}${m.more?a`<div class="mut">${m.more}</div>`:o}`)}</div>`:o}${e.removed.length?a`<div data-removed>${v("ok",a`${F.rows.map((h,O)=>a`<div class="row" data-removed-row><span class="grow">${h}</span>${Fe(e.removed[O],s,r)}</div>`)}${F.more?a`<div class="mut">${F.more}</div>`:o}`)}</div>`:o}${A.rows.length?a`<div data-climbed>${v("warn",a`${A.rows.map(h=>a`<div>${h}</div>`)}${A.more?a`<div class="mut">${A.more}</div>`:o}`)}</div>`:o}${e.unbilled_hours.length?a`<div data-unbilled-hours>${v("warn",a`${B.rows.map(h=>a`<div>${h}</div>`)}${B.more?a`<div class="mut">${B.more}</div>`:o}${B.changes.rows.map((h,O)=>Ie(h,B.changes.drafts[O],r))}${B.changes.more?a`<div class="mut">${B.changes.more}</div>`:o}`)}</div>`:o}${kt(e.also,t)}${e.pay_missing?Ue():o}${w.rows.length?a`<div class="mut" data-small-steps>${w.rows.map((h,O)=>f[O].stood?.can_take_off?a`<div class="row" data-odd-row><span class="grow">${h}</span>${ot(f[O],s)}</div>`:a`<div>${h}</div>`)}${w.more?a`<div>${w.more}</div>`:o}</div>`:o}${e.unchecked_until?a`<div class="mut" data-unchecked>${ee(e.unchecked_until)}</div>`:o}`}const Ie=(e,t,s)=>a`<div class="row"><span class="grow" data-unbilled-change>${e}</span>${t?a`<sw-button size="sm" data-open-correction @click=${()=>s(t)}>${i("לטיוטת התיקון")}</sw-button>`:o}</div>`;function Fe(e,t,s){if(!e.bill)return a`<sw-button size="sm" data-put-back @click=${()=>t.putBack(e)}>${i("החזרה")}</sw-button>`;const r=e.decided;return r?a`<sw-button size="sm" data-correct-there @click=${()=>s({id:r.id,draft:r.correction_id})}>${i("תיקון חשבון {no}",{no:r.number})}</sw-button>`:o}function ia(e,t){return e instanceof I&&e.code==="issue_needs_confirmation"?{...e.body.details,also:t?.also??[],pay_missing:t?.pay_missing??!1}:null}const ra=e=>{const t=String(e??"").length;return t>12?"2":t>9?"":o};class na extends Ct{constructor(t,s){super(t,s),this.owner=t}hostConnected(){super.hostConnected(),this.off=zt(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:t,label:s,items:r,at:n,panel:l=""}){const d=qt(t,[...r]),c=r.find(f=>f.id===n),$=c&&!d.includes(c)?[...d,c]:d;if(!$.length)return o;const{variant:m,adaptive:w}=this.props(Pt(t));return a`<sw-tabs data-tab-row=${t} style="align-self:flex-start" .items=${$} .active=${n} .variant=${m} ?adaptive=${w} group-label=${s} panel=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}const _t=()=>window.innerWidth>=1280,Ge=()=>_t()?57:45,He=250;class oa{constructor(t,s,r,n=r){this.host=t,this.ask=s,this.beside=r,this.besideWide=n,this.st="loading",this.filter={state:"",q:"",month:"",customer_id:""},this.typed="",this.page=1,this.shown=null,this.whole=null,this.busy=!1,this.rows=0,this.turn=0,this.typing=0,this.lists=new Ft(t,()=>this.shown&&this.set({})),t.addController(this)}hostDisconnected(){window.clearTimeout(this.typing)}get pages(){return Q(this.shown?.total??0,this.rows)}count(t){return Object.entries(this.whole?.counts??{}).reduce((r,[n,l])=>r+(t===void 0||n===t?l:0),0)}of(t){return t!==this.filter.customer_id&&(this.filter={state:"",q:"",month:"",customer_id:t},this.typed="",this.page=1),this.load()}async load(t=!1){window.clearTimeout(this.typing),this.typed.trim()!==this.filter.q&&(this.filter={...this.filter,q:this.typed.trim()},this.page=1);const s=++this.turn;t||(this.st="loading"),this.busy=!0,this.host.requestUpdate();const{filter:r}=this;let n=this.page===1?this.fits():this.rows;const l=d=>this.ask({...r,limit:d===1?n+1:n,offset:(d-1)*n});try{const d=r.q||r.month||r.customer_id&&r.state,[c,$]=await Promise.all([l(this.page),d?this.ask({customer_id:r.customer_id,limit:1,offset:0}):null]);let m=c,w=this.page;if(s===this.turn&&!m.items.length&&m.total&&(m=await l(w=Q(m.total,n))),s!==this.turn)return;w===1&&m.total===n+1?n+=1:w===1&&(m={...m,items:m.items.slice(0,n)}),Object.assign(this,{shown:m,page:w,rows:n,whole:$??m,st:"ready"})}catch{if(s!==this.turn)return;this.st="error"}this.busy=!1,this.host.requestUpdate()}set(t){this.filter={...this.filter,...t},this.page=1,this.load(!0)}type(t){this.typed=t,window.clearTimeout(this.typing),this.typing=window.setTimeout(()=>this.set({}),He)}go(t){this.page=t,this.load(!0)}all(){const t={...this.filter,q:this.typed.trim()};return It(s=>this.ask({...t,...s}))}fits(){return this.lists.paged?window.matchMedia(Gt).matches?Math.min(100,Math.max(5,Math.floor((window.innerHeight-(_t()?this.besideWide:this.beside))/Ge()))):25:200}}const la=(e,t)=>e.filter.customer_id?a`<div class="row" data-bills-of=${e.filter.customer_id}><b>${t.of(e.whole?.items[0]?.customer.name??"")}</b><a class="btn ghost sm" href=${t.href}>${t.all}</a></div>`:o,da=e=>e.pages>1?a`<sw-pager data-bill-pager style="align-self:flex-end" .page=${e.page} .pages=${e.pages} @page-change=${t=>e.go(t.detail.page)}></sw-pager>`:o,We=["tariff_missing","vat_missing","formula_invalid","formula_negative","formula_negative_gap","tariff_kind_mixed","tariff_definition_invalid","tou_needs_interval_data","period_invalid"],Ke=e=>e==="needs_interval_data"?tt.tou_needs_interval_data:We.includes(e)&&tt[e]||i("הייתה תקלה בהפקה."),Je=e=>e===1?i("בקבוצת מונים אחת החשבון לא הופק"):i("ב־{n} קבוצות מונים החשבון לא הופק",{n:e}),lt=e=>{const t=e.period.from===e.period.to?C(e.period.from):At(e.period.from,e.period.to);return e.periods<2?t:e.periods===2?i("{days} ועוד תקופה אחת",{days:t}):i("{days} ועוד {n} תקופות",{days:t,n:e.periods-1})},Xe=e=>e===1?i("בקבוצת מונים אחת יש ימים בלי חשבון"):i("ב־{n} קבוצות מונים יש ימים בלי חשבון",{n:e});function Ye(e){switch(e){case"part":return i("הוכן חשבון רק לחלק מהתקופה");case"before":return i("התקופה הסתיימה לפני שקבוצת המונים נוצרה");case"deleted":return i("הטיוטה נמחקה");case"cancelled":return i("החשבון בוטל");default:return i("הימים נמצאים בין חשבונות")}}const Ve=e=>e.next_try_at?i("ניסיון הבא: {at}",{at:jt(e.next_try_at)}):"";var Qe=Object.defineProperty,Ze=Object.getOwnPropertyDescriptor,L=(e,t,s,r)=>{for(var n=r>1?void 0:r?Ze(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Qe(t,s,n),n};const dt=5;let P=class extends D{constructor(){super(...arguments),this.read=()=>Promise.resolve({items:[],unbilled:[]}),this.account=()=>"",this.got=ue,this.all=!1,this.allDays=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.got=await pe(()=>this.read(),this.got)}row(e){const t=Ve(e);return a`<li data-not-made=${e.account_id}><span class="who"><a href=${this.account(e.account_id)}><bdi>${e.account_name}</bdi></a>
        <small>${e.customer_name?a`<bdi>${e.customer_name}</bdi> · `:o}${lt(e)}</small></span>
      <span class="why">${Ke(e.reason)}${t?a`<small>${t}</small>`:o}</span></li>`}day(e){return a`<li data-unbilled=${e.account_id}><span class="who"><a href=${this.account(e.account_id)}><bdi>${e.account_name}</bdi></a>
        <small>${e.customer_name?a`<bdi>${e.customer_name}</bdi> · `:o}${lt(e)}</small></span>
      <span class="why">${Ye(e.why)}</span></li>`}renderDays(e){if(!e.length)return o;const t=this.allDays?e:e.slice(0,dt);return a`<details data-days-not-billed><summary>${Xe(e.length)}</summary>
      <p>${i("המערכת לא תכין להם חשבון לבד. בדף של קבוצת המונים אפשר להכין טיוטה, או לציין שאין צורך בחשבון.")}</p>
      <ul>${t.map(s=>this.day(s))}</ul>
      ${e.length>t.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.allDays=!0}>${i("עוד {n}",{n:e.length-t.length})}</sw-button>`:o}</details>`}render(){const e=this.got;if(e.at==="failed"&&e.error instanceof I&&(e.error.status===403||e.error.status===404))return o;if(e.at==="failed")return a`<div class="failed">${Ht({retry:()=>this.load(),heading:i("לא ידוע אם יש חשבונות שלא הופקו"),error:e.error})}</div>`;const{items:t=[],unbilled:s=[]}=me(e)??{},r=this.renderDays(s);if(!t.length)return r;const n=this.all?t:t.slice(0,dt);return a`<details data-bills-not-made><summary>${Je(t.length)}</summary>
      <p>${i("המערכת מנסה שוב לבד. אחרי שהסיבה תוקנה אפשר גם להפיק את החשבון בדף של קבוצת המונים.")}</p>
      <ul>${n.map(l=>this.row(l))}</ul>
      ${t.length>n.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${i("עוד {n}",{n:t.length-n.length})}</sw-button>`:o}</details>${r}`}};P.styles=E`
    :host { display: contents; }
    details, .failed { background: var(--sw-surface); border: thin solid var(--sw-border); border-radius: var(--sw-r-lg); color: var(--sw-text); font-size: var(--sw-fs-md); }
    details { padding: var(--sw-s-1) var(--sw-s-4); }
    summary { cursor: pointer; min-block-size: var(--sw-touch-desktop); display: flex; align-items: center; gap: var(--sw-s-2); font-weight: var(--sw-fw-semibold); color: var(--sw-danger-text); }
    summary::before { content: ''; flex: none; inline-size: .4em; block-size: .4em; border: solid currentColor; border-width: 0 .14em .14em 0; transform: rotate(45deg); }
    details[open] > summary::before { transform: rotate(-135deg); }
    p { margin: var(--sw-s-1) 0 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    ul { list-style: none; margin: var(--sw-s-2) 0 0; padding: 0; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--sw-s-1) var(--sw-s-4); padding-block: var(--sw-s-2); border-block-start: thin solid var(--sw-border); line-height: 1.4; }
    li > * { min-inline-size: 0; overflow-wrap: anywhere; }
    .who { flex: 1 1 14em; }
    .why { flex: 2 1 18em; }
    small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    a { color: var(--sw-accent-text); font-weight: var(--sw-fw-semibold); text-decoration: none; padding-block: var(--sw-s-3); }
    a:hover { text-decoration: underline; }
    .more { margin-block: var(--sw-s-1) var(--sw-s-2); }
  `;L([g({attribute:!1})],P.prototype,"read",2);L([g({attribute:!1})],P.prototype,"account",2);L([p()],P.prototype,"got",2);L([p()],P.prototype,"all",2);L([p()],P.prototype,"allDays",2);P=L([U("bills-not-made")],P);function ts(e){const t=ft(e);return!t||t.way==="none"?"":t.way==="refund"?i("לפי החשבון יש להחזיר {sum}. כדאי לסמן אחרי שהכסף הוחזר.",{sum:y(t.sum)}):i("לפי החשבון יש להשלים {sum}. כדאי לסמן אחרי שההשלמה שולמה.",{sum:y(t.sum)})}function es(e,t){if(!e)return"";const s=ft(t);return s?.way==="add"?i("החשבון הקודם, על סך {paid}, כבר סומן כשולם, ולפי החשבון יש להשלים {sum}. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:y(e),sum:y(s.sum)}):i("החשבון הקודם, על סך {paid}, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:y(e)})}var ss=Object.defineProperty,as=Object.getOwnPropertyDescriptor,S=(e,t,s,r)=>{for(var n=r>1?void 0:r?as(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&ss(t,s,n),n};const is=5,K=e=>{const t=new Date(e);return[t.getFullYear(),String(t.getMonth()+1).padStart(2,"0"),String(t.getDate()).padStart(2,"0")].join("-")};let q=class extends D{constructor(){super(...arguments),this.kind="electricity",this.reports=[],this.hiddenOnes=[],this.all=!1,this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){const e=n=>n.filter(l=>l.kind===this.kind),t=n=>(n instanceof I&&(n.status===403||n.status===404)||(this.error=u("הדיווחים של הדיירים לא נטענו.")),{items:[]});this.error="";const[s,r]=await Promise.all([ve().catch(t),fe().catch(t)]);this.reports=e(s.items),this.hiddenOnes=e(r.items)}async answer(e,t){const s={number:e.number,name:$e(e.customer_name),sum:it(e.left),date:N(K(e.reported_at))};if(!(!(t?await at({heading:u("התשלום התקבל?"),body:[u("חשבון {number} של {name}: יירשם תשלום של {sum} בתאריך {date}, והחשבון יסומן כשולם. הדייר יראה באפליקציה אישור תשלום. אם התקבל סכום אחר, רושמים אותו בעמוד החשבון.",s),es(e.paid_total,e.difference)].filter(Boolean).join(" "),confirmLabel:u("סימון כשולם")}):await at({heading:u("התשלום לא התקבל?"),body:u("חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.",s),confirmLabel:u("לא התקבל")}))||this.busy)){this.busy=e.bill_id,this.error="";try{t?await we(e,K(e.reported_at),`rb-${e.bill_id}-${e.row_version}`):await be(e),this.reports=this.reports.filter(n=>n.bill_id!==e.bill_id),this.dispatchEvent(new CustomEvent("resident-bills-changed")),await this.updateComplete,this.renderRoot.querySelector("#rh")?.focus()}catch(n){this.error=Y(n)}finally{this.busy=""}}}row(e){const t=[e.means?ye(e.means):"",u("דווח ב־{date}",{date:N(K(e.reported_at))})].filter(Boolean),s=`${e.customer_name}, ${e.number}`;return a`<li data-report=${e.bill_id}><span class="tx"><b><bdi>${e.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${Te({id:e.bill_id,utility:e.kind})}><bdi>${e.number}</bdi></a> · <span class="bit">${N(e.period.start)} - ${N(e.period.end)}</span></span>
      <small>${t.map((r,n)=>a`${n?" · ":""}<span class="bit">${r}</span>`)}</small></span>
      <span class="sum"><bdi>${it(e.left)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!0)}>${u("התקבל")}</sw-button>
        <sw-button size="sm" data-not-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!1)}>${u("לא התקבל")}</sw-button></span></li>`}notShown(){if(!this.hiddenOnes.length)return o;const e=this.hiddenOnes.reduce((t,s)=>t+s.bills,0);return a`<details data-hidden-bills><summary>${e===1?u("חשבון אחד לא מוצג לדייר"):u("{n} חשבונות לא מוצגים לדיירים",{n:e})}</summary>
      <p>${u("חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.")}</p>
      <ul>${this.hiddenOnes.map(t=>a`<li data-hidden-row><span class="tx"><b><bdi>${t.customer_name}</bdi></b> · ${u("לקוח {n}",{n:t.customer_number})}
        <small>${t.bills===1?u("חשבון אחד"):u("{n} חשבונות",{n:t.bills})} · ${t.reason==="no_place"?t.meters.length>1?u("למונים אין יחידה"):u("למונה אין יחידה"):u("המונה ביחידה שלא הייתה של הלקוח בימי החשבון")}</small></span>
        <span class="meters">${t.meters.map(s=>a`<a href=${Oe({id:s.id,utility:t.kind==="water"?"water":"power"})}><bdi>${s.name}</bdi></a>`)}</span></li>`)}</ul></details>`}render(){const e=this.all?this.reports:this.reports.slice(0,is);return a`${this.reports.length||this.error?a`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length===1?u("דייר אחד דיווח ששילם"):this.reports.length?u("דיווחי תשלום של דיירים: {n}",{n:this.reports.length}):u("דיווחי תשלום של דיירים")}</h3>
        ${this.error?a`<p class="bad" role="alert">${this.error}</p>`:o}
        ${e.length?a`<ul>${e.map(t=>this.row(t))}</ul>`:o}
        ${this.reports.length>e.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${u("עוד {n}",{n:this.reports.length-e.length})}</sw-button>`:o}
        ${this.error&&!this.reports.length?a`<sw-button class="more" size="sm" @click=${()=>void this.load()}>${u("לנסות שוב")}</sw-button>`:o}</section>`:o}
      ${this.notShown()}`}};q.styles=E`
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
  `;S([g()],q.prototype,"kind",2);S([p()],q.prototype,"reports",2);S([p()],q.prototype,"hiddenOnes",2);S([p()],q.prototype,"all",2);S([p()],q.prototype,"busy",2);S([p()],q.prototype,"error",2);q=S([U("resident-bills-desk")],q);const rs=400;class ca{constructor(t,s,r){this.host=t,this.medium=s,this.calls=r,this.line=null,this.gone=null,this.amount="",this.reason="",this.after=null,this.error="",this.busy=!1,this.timer=0,this.asked=0,this.running=Promise.resolve(),t.addController(this)}hostDisconnected(){this.close()}get open(){return!!(this.line??this.gone)}takeOff(t){this.start(t,null,t.take_off??"")}putBack(t){this.start(null,t,"")}start(t,s,r){Object.assign(this,{line:t,gone:s,amount:r,reason:"",after:null,error:""}),this.host.requestUpdate(),this.look()}close(){window.clearTimeout(this.timer),this.asked++,Object.assign(this,{line:null,gone:null}),this.host.requestUpdate()}get change(){const{meter:t,at:s}=this.line??this.gone;return{meter_id:t.id,at:s,amount:this.gone?null:this.amount.trim(),reason:this.reason.trim()}}get wrong(){const t=Number(this.amount.trim()||NaN);return!this.gone&&!(t>0&&t<=Number(this.line?.amount))}look(){const t=++this.asked;this.after=null,!this.wrong&&(this.running=this.running.then(async()=>{if(t!==this.asked)return;const s=await this.calls.preview(this.change).catch(()=>null);t===this.asked&&(this.after=s,this.host.requestUpdate())}))}type(t){this.amount=t,this.asked++,this.after=null,this.error="",window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>this.look(),rs),this.host.requestUpdate()}async save(){if(!(this.busy||this.wrong||!this.reason.trim())){window.clearTimeout(this.timer),this.busy=!0,this.error="",this.host.requestUpdate();try{await this.running,await this.calls.save(this.change),this.close()}catch(t){this.error=this.calls.error(t)}finally{this.busy=!1,this.host.requestUpdate()}}}dialog(t){const s=ne(this.medium),r=c=>this.medium==="energy"&&c?Nt(c):c??"",n=!!this.gone,l=this.line?.amount??"",d=(c,$)=>a`${b(c)} <span class="mut" aria-hidden="true">${i("←")}</span> <b data-after>${$===void 0?a`<span class="mut">…</span>`:b($)}</b>`;return a`<elec-dialog heading=${n?i("החזרת קפיצה לחשבון"):i("הורדת קפיצה מהחשבון")} row ?open=${this.open} data-dialog="jump" @close=${()=>this.close()}>
      ${this.open?a`<div>${n?i("הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.",{n:r(this.gone?.amount),unit:s,meter:this.gone?.meter.name??"",day:oe(this.gone?.day??"")}):le(this.line,this.medium)}</div>
            ${n?o:a`<sw-field class="fld" label=${i("כמה להוריד")} unit=${s} hint=${this.line?.take_off?i("ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.",{n:r(l)}):i("אין הצעה, כי הכמות קרובה לצריכה הרגילה. אם נבדק שהיא שגויה, אפשר עד {n}.",{n:r(l)})}><input class="ltr ${this.wrong?"err":""}" aria-invalid=${this.wrong?"true":"false"} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${c=>this.type(c.target.value)} /></sw-field>`}
            <div class="fld"><label for="jr">${i("הסיבה")}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${yt} aria-required="true" placeholder=${i("חובה, נשמר בהיסטוריה של החשבון")} .value=${this.reason} @input=${c=>{this.reason=c.target.value,this.host.requestUpdate()}}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${i("צריכה ({unit})",{unit:s})}</dt><dd>${d(r(t.amount),this.after?r(this.after.amount):void 0)}</dd><dt>${i("סה״כ לתשלום")}</dt><dd>${d(Z(t.total),this.after?Z(this.after.total):void 0)}</dd></dl>
            ${n?o:a`<div data-jump-real>${i("צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.")}</div>`}
            <div class="mut">${this.line?.partly?i("חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה."):i("הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.")}</div>
            ${this.error?v("err",this.error):o}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||this.wrong||!this.reason.trim()} @click=${()=>void this.save()}>${n?i("החזרה לחשבון"):i("הורדה מהחשבון")}</sw-button>
      <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("חזרה")}</sw-button>
    </elec-dialog>`}}const ns={name:i("שם"),address:i("כתובת"),phone:i("טלפון"),email:i("דוא״ל"),tax_id:i("ת.ז. / ח.פ.")},ha=e=>e.filter(t=>t.staff_only).map(t=>a`<div data-staff-note>${v("info",a`<b>${i("רק לצוות, לא מופיע בחשבון של הלקוח:")}</b> ${t.text??t.text_he}`)}</div>`);function ua(e){const t=e.changed_details??[],s=(r,n)=>n?r.field==="name"||r.field==="address"?n:b(n):a`<span class="mut">${i("ריק")}</span>`;return a`${e.account_customer?v("warn",a`<span data-account-customer>${i("הטיוטה על שם {customer}, וקבוצת המונים שייכת היום ל{now}. לחשבון על שם {now} מוחקים את הטיוטה ומכינים חדשה.",{customer:e.customer.name??"",now:e.account_customer.name})}</span>`):o}
    ${t.length?v("info",a`<b>${i("פרטי הלקוח השתנו מאז החשבון המקורי")}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${t.map(r=>a`<li data-field=${r.field}>${ns[r.field]}: ${s(r,r.was)}, ${i("ועכשיו")} ${s(r,r.now)}</li>`)}</ul>`):o}`}const pa=e=>e?a`<dt>${i("זכות מתשלום עודף")}</dt><dd data-credit>${b(y(`-${e.total}`))}</dd><dt>${i("לתשלום")}</dt><dd data-credit-to-pay>${b(y(e.to_pay))}</dd>`:o,ma=e=>e.credit_moved?a`<div data-credit-moved>${v("warn",i("מאז שהחשבון הונפק השתנתה הזכות שירדה ממנו. הסכום הנכון הוא זה שבכרטיס התשלומים."))}</div>`:o,X=e=>({date:e,early:!1,refused:""}),os=e=>e instanceof I&&e.body.code.startsWith("bill_day_"),V=(e,t)=>j(e.date)&&!!t&&e.date<t,ls=(e,t)=>j(e.date)&&!e.refused&&(e.early||!V(e,t)),ds=(e,t)=>({at:e.date,...V(e,t)?{before_issue:e.early}:{}}),cs=(e,t,s,r)=>a`<div class="fld"><label for=${e}>${t}</label>
  <input id=${e} type="date" lang=${Bt()} class="ltr ${j(s.date)&&!s.refused?"":"err"}" data-date aria-invalid=${j(s.date)&&!s.refused?"false":"true"} aria-describedby="${e}-why" .value=${s.date} @change=${n=>r(X(n.target.value))} />
  <div class="msg" id="${e}-why" role="alert" data-day-refused ?hidden=${!s.refused}>${s.refused}</div></div>`,hs=(e,t,s)=>V(e,t)?a`<sw-checkbox data-day-early label=${i("התאריך מוקדם מיום ההנפקה, {day}. לרשום אותו בכל זאת",{day:C(t)})} ?checked=${e.early} @change=${r=>s({...e,early:mt(r)})}></sw-checkbox>`:o,ct={refund:i("להחזר"),add:i("להשלמה"),none:i("אין הפרש")},us=i("החשבון הקודם סומן כשולם"),va=i("סה״כ החשבון"),fa=e=>e.part?i("על החשבון הקודם התקבלו"):us,xt=e=>e.way==="none"?ct.none:a`${e.part&&e.way==="add"?i("נשאר לתשלום"):ct[e.way]} ${b(y(e.sum))}`;function $a(e,t,s){const r=s?$t(t):null;return r?a`<dd>${e}, <span data-paid-difference=${r.way}>${xt(r)}</span></dd>`:a`<dd>${e}</dd>${ps(t)}`}function ps(e){const t=$t(e);return t?a`<dt>${i("החשבון הקודם")}</dt><dd data-paid-before>${t.part?a`${i("התקבלו")} ${b(y(t.total))}`:a`${b(y(t.total))}, ${i("סומן כשולם")}`}</dd><dt>${i("ההפרש")}</dt><dd data-paid-difference=${t.way}>${xt(t)}</dd>`:o}function ms(e){const t=ts(e?.difference);return t?a`<div data-mark-difference>${t}</div>`:o}const vs=e=>e.payments?e.payments.next==="out"?i("רישום החזר"):i("רישום תשלום"):i("סימון כשולם");class wa{constructor(t,s){this.host=t,this.calls=s,this.asks="",this.payment=null,this.amount="",this.day=X(""),this.text="",this.tell=!1,this.press="",this.error="",this.busy=!1,this.all=!1,t.addController(this)}hostDisconnected(){this.close()}pay(t){const s=t.payments?et(t.payments):0;this.start("pay",null,s?st(s):"")}start(t,s,r=""){Object.assign(this,{asks:t,payment:s,amount:r,day:X(this.calls.today()),text:"",tell:!1,press:this.calls.id(),error:""}),this.host.requestUpdate()}close(){this.asks="",this.host.requestUpdate()}set(t){Object.assign(this,t),this.host.requestUpdate()}async send(t){if(!this.busy){this.busy=!0,this.error="",this.host.requestUpdate();try{await t(),this.close()}catch(s){os(s)?this.day={...this.day,refused:this.calls.error(s)}:this.error=this.calls.error(s)}finally{this.busy=!1,this.host.requestUpdate()}}}card(t){const s=t.payments;if(!s||!s.items.length&&!t.paid)return o;const r=this.all?s.items:s.items.slice(-3),n=(l,d,c)=>c&&Number(c)?a`<dt>${d}</dt><dd data-payments-sum=${l}>${b(y(c))}</dd>`:o;return a`<div class="card" data-card="payments"><div class="hd"><b class="h3">${i("תשלומים")}</b></div>
      <dl class="kv">${n("received",i("התקבל"),s.received)}${n("credit_in",i("ירדו בזכות"),s.credit_in)}${n("credit_out",i("ירדו מחשבון אחר"),s.credit_out)}${n("left",i("נשאר לתשלום"),s.left)}${n("over",i("לזכות הלקוח"),s.over)}</dl>
      <div class="list">
        ${t.paid&&!s.items.some(l=>!l.cancelled&&l.bill_id===t.id)?a`<div class="row" data-payment="mark"><div class="grow"><div class="b">${b(C(t.paid.at))}</div><div class="mut">${i("סומן כשולם, הסכום לא נרשם")}</div></div>${this.backButton(null,C(t.paid.at))}</div>`:o}
        ${r.length<s.items.length?a`<button type="button" class="btn ghost sm" data-payments-all @click=${()=>this.set({all:!0})}>${i("כל התשלומים ({n})",{n:s.items.length})}</button>`:o}
        ${r.map(l=>this.line(t,l))}
      </div>
      ${t.state==="paid"&&s.next==="out"?a`<sw-button size="sm" data-act="refund" @click=${()=>this.pay(t)}>${i("רישום החזר")}</sw-button>`:o}</div>`}line(t,s){const r=s.cancelled,n=s.credit,l=[n?s.direction==="out"?i("ירדו מחשבון {no}",{no:n.number}):i("זכות מחשבון {no}",{no:n.number}):s.direction==="out"?i("החזר"):"",s.reference,s.by,s.bill_id===t.id?"":i("בחשבון {no}",{no:s.number??""})].filter(Boolean).join(" · ");return a`<div class="row" data-payment=${s.id} ?data-cancelled=${!!r}><div class="grow"><div class="b">${r?a`<s>${b(y(s.amount))}</s>`:b(y(s.amount))} <span class="mut">${b(C(s.on))}</span></div>
        <div class="mut" data-content>${l}</div>${r?a`<div data-payment-reason data-content>${n?i("הזכות חזרה ב-{day}",{day:C(r.at.slice(0,10))}):i("בוטל ב-{day}, {name}. הסיבה: {reason}",{day:C(r.at.slice(0,10)),name:r.by,reason:r.reason})}</div>`:o}</div>
      ${r||n?o:this.backButton(s,`${y(s.amount)}, ${C(s.on)}`)}</div>`}backButton(t,s){return a`<sw-button size="sm" data-payment-cancel description=${i("ביטול התשלום: {what}",{what:s})} @click=${()=>this.start("back",t)}>${i("ביטול")}</sw-button>`}dialogs(t){const s=t.payments,r=this.error?v("err",this.error):o,n=s?.next==="out",l=!!s&&et(s)>0,d=s&&l?de(s,this.amount):null,c=vs(t),$=()=>({...ds(this.day,t.issue_date),reference:this.text.trim(),row_version:t.row_version,...l?{amount:st(he(this.amount)??0),client_request_id:this.press}:{}}),m=this.payment,w=m?.direction==="out"?0:s?.tell_to??0;return a`<elec-dialog heading=${c} ?open=${this.asks==="pay"} data-dialog="paid" @close=${()=>this.close()}>
        ${t.paid_before_moved||s?.items.some(f=>!f.cancelled&&f.bill_id===t.id)?o:ms(t.snapshot.paid_before)}<div class="form">
          ${l?a`<sw-field class="fld" label=${n?i("כמה הוחזר"):i("כמה שולם")} unit="₪"><input class="ltr ${this.amount&&!d?"err":""}" inputmode="decimal" autocomplete="off" data-amount aria-describedby="pay-will" .value=${this.amount} @input=${f=>this.set({amount:f.target.value})} /></sw-field>`:o}
          ${cs("pd",n?i("תאריך ההחזר"):i("תאריך תשלום"),this.day,f=>this.set({day:f}))}
          <div class="fld"><label for="pr">${i("אסמכתה (לא חובה)")}</label><input id="pr" class="ltr" maxlength="100" data-reference placeholder=${i("לא חובה")} .value=${this.text} @input=${f=>this.set({text:f.target.value})} /></div>
        </div>${hs(this.day,t.issue_date,f=>this.set({day:f}))}
        ${l?a`<div id="pay-will" aria-live="polite" data-pay-will>${d?d.more?v("warn",d.text):d.text:i("יש לכתוב סכום גדול מאפס, עד שתי ספרות אחרי הנקודה.")}</div>`:o}${r}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!ls(this.day,t.issue_date)||l&&!d} @click=${()=>void this.send(()=>this.calls.pay($()))}>${d?.more?i("רישום בכל זאת"):i("שמירה")}</sw-button>
        <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("ביטול")}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${i("ביטול תשלום")} ?open=${this.asks==="back"} data-dialog="payment-cancel" @close=${()=>this.close()}>
        <div>${m?i("{sum}, {day}. התשלום יישאר ברשימה כמבוטל, והסכום שנשאר לתשלום יחושב מחדש.",{sum:y(m.amount),day:C(m.on)}):i("החשבון לא יהיה מסומן כשולם.")} ${i("הדייר יראה שאישור התשלום בוטל, בלי הסיבה.")}</div>${m?.returns?.length?a`<div data-returns>${v("warn",a`${ce(m.returns).map(f=>a`<div>${f}</div>`)}`)}</div>`:o}
        <div class="fld"><label for="pcr">${i("סיבת הביטול")}</label><textarea id="pcr" rows="2" maxlength="300" data-reason aria-required="true" placeholder=${i("חובה")} .value=${this.text} @input=${f=>this.set({text:f.target.value})}></textarea></div>
        ${w?a`<sw-checkbox data-tell label=${w===1?i("לשלוח לדייר הודעה שאישור התשלום בוטל"):i("לשלוח ל-{n} דיירים הודעה שאישור התשלום בוטל",{n:w})} ?checked=${this.tell} @change=${f=>this.set({tell:mt(f)})}></sw-checkbox>`:o}${r}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||!this.text.trim()} @click=${()=>void this.send(()=>this.calls.takeBack(m?.id??null,{reason:this.text.trim(),row_version:t.row_version,...this.tell&&w?{tell:!0}:{}}))}>${i("ביטול התשלום")}</sw-button>
        <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("חזרה")}</sw-button>
      </elec-dialog>`}}const ba=e=>e.paid_before_moved?a`<div data-paid-moved>${v("warn",i("מאז שהחשבון הונפק השתנה מה ששולם על החשבון הקודם. הסכום הנכון הוא זה שבכרטיס התשלומים."))}</div>`:o;function ga(e){const t=e.slice(0,3).map(wt).join(", ");return e.length>3?u("{a} ועוד {n}",{a:t,n:e.length-3}):t}const ya=()=>a`<p class="mut wide" style="margin:0" data-notes-hidden>${u("יש הערות. רק מי שמנהל את כל הבניינים של הלקוח רואה אותן.")}</p>`,ht=e=>e==="water"?"infra/water/customers":"energy/customers",ka={buildings:async()=>(await Pe()).buildings,floors:async e=>[...(await qe(e)).floors].sort((t,s)=>s.level-t.level).map(t=>({id:t.id,name:t.name,units:t.units.map(s=>({id:s.id,name:wt({...s,unit_id:s.id,floor_name:t.name}),free:s.state!=="occupied"}))})),preview:ge,number:async e=>(await St(`${ht(e)}/next-number`)).customer_number,save:(e,t)=>Mt(ht(e),t)};function _a(e,t){const s=i("כשהמספר במונה לא השתנה כמה ימים ואז התעדכן בבת אחת"),r=i("הערה על ההשלמה"),n=!t.edit||t.busy;return a`<div class="card" data-card="catch-up"><div class="hd"><b class=${e==="energy"?"h3":o}>${i("חשבון עם השלמה של מונה")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${t.hold?"draft":"send"} ?disabled=${n}
        .options=${[{value:"send",label:i("לשלוח כרגיל"),attrs:{"data-catch-up":"send"}},{value:"draft",label:i("להשאיר טיוטה לבדיקה"),attrs:{"data-catch-up":"draft"}}]}
        @change=${l=>l.detail.value==="draft"!==t.hold&&t.save({hold:!t.hold})}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-always>${i("כמות שלא מתאימה לצריכה הרגילה, השלמה של ימים שלפני כניסת הלקוח, והשלמה שיש לצידה קפיצה נוספת, מחכות לעובד בכל מקרה.")}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${r}</span>
      <sw-chip-choice label=${r} value=${t.tell?"bill":"office"} ?disabled=${n}
        .options=${[{value:"bill",label:i("מופיעה בחשבון של הלקוח"),attrs:{"data-catch-up-note":"bill"}},{value:"office",label:i("רק לצוות"),attrs:{"data-catch-up-note":"office"}}]}
        @change=${l=>l.detail.value==="bill"!==t.tell&&t.save({tell:!t.tell})}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${i("הסכום לא משתנה, והצוות רואה את ההערה בכל מקרה. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.")}</div>
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function xa(e,t){const s=i("הערה שייתכן שהחשבון גבוה מדי");return a`<div class="card" data-card="silent"><div class="hd"><b class=${e==="energy"?"h3":o}>${i("חשבון שמונה שמוחסר בו לא דיווח")}</b></div>
    <div class="mut" data-silent-always>${i("גם כשהקריאה הראשונה של המונה היא אחרי תחילת התקופה. חשבון כזה מחכה לעובד בכל מקרה.")}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${t.tell?"bill":"office"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"bill",label:i("מופיעה בחשבון של הלקוח"),attrs:{"data-silent-note":"bill"}},{value:"office",label:i("רק לצוות"),attrs:{"data-silent-note":"office"}}]}
        @change=${r=>r.detail.value==="bill"!==t.tell&&t.save(!t.tell)}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${i("כשההערה רק לצוות, גם תאריך הדיווח האחרון של המונה לא מופיע אצל הלקוח. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.")}</div>
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-silent-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function Ta(e,t){const s=i("כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון"),r=i("כשמונה נמדד רק בחלק מהתקופה"),{part:n}=t;return a`<div class="card" data-card="climb"><div class="hd"><b class=${e==="energy"?"h3":o}>${e==="energy"?i("חשבון חשמל שיוצא אוטומטית"):i("חשבון שיוצא אוטומטית")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${t.hold?"draft":"send"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"draft",label:i("להשאיר טיוטה לבדיקה"),attrs:{"data-climb":"draft"}},{value:"send",label:i("לשלוח כרגיל"),attrs:{"data-climb":"send"}}]}
        @change=${l=>t.save(l.detail.value==="draft")}></sw-chip-choice></div>
    ${n?a`<div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${r}</span>
      <sw-chip-choice label=${r} value=${n.hold?"draft":"send"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"draft",label:i("להשאיר טיוטה לבדיקה"),attrs:{"data-part":"draft"}},{value:"send",label:i("לשלוח כרגיל"),attrs:{"data-part":"send"}}]}
        @change=${l=>n.save(l.detail.value==="draft")}></sw-chip-choice></div>`:o}
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${i("הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.")}</div>
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}var fs=Object.defineProperty,_=(e,t,s,r)=>{for(var n=void 0,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=d(t,s,n)||n);return n&&fs(t,s,n),n};function $s(e,t){try{const s=localStorage.getItem(e);return s?JSON.parse(s):t}catch{return t}}function ws(e,t){try{localStorage.setItem(e,JSON.stringify(t))}catch{}}const ut=e=>e.areas.map(t=>({row:{id:t.area_id,kind:"area",name:t.name,depth:1,count:t.count,dot:null},sub:t.sub})),bs=6e4,Oa=E`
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
`,Ca=E`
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
  @media (min-width: 900px) and (max-width: 63.9375em) {
    .cols {
      grid-template-columns: calc(var(--sw-s-10) * 4.5) minmax(0, 1fr);
    }
  }
`;class x extends D{constructor(t){super(),this.cfg=t,this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.building="",this.buildingMeta=null,this.toaster=new Se(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.compact=!1,this.onCompact=()=>this.compact=!!this.compactMq?.matches,this.tight=!1,this.onTight=()=>this.tight=!!this.tightMq?.matches,this.poller=new Et(this),this.view=$s(t.viewKey,"table"),this.folded=new Me(this,t.collapseKey),this.access=t.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(t,s){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(t=>this.access=t),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.compactMq=globalThis.matchMedia?.("(max-width: 1365px)"),this.compactMq?.addEventListener("change",this.onCompact),this.onCompact(),this.tightMq=globalThis.matchMedia?.("(max-width: 1023px)"),this.tightMq?.addEventListener("change",this.onTight),this.onTight(),this.load(!0),this.poller.every("rows",bs,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.compactMq?.removeEventListener("change",this.onCompact),this.tightMq?.removeEventListener("change",this.onTight),this.stopAccess?.(),super.disconnectedCallback()}async load(t,s=!1){t&&(this.phase="loading");try{const r=await this.fetchMeters(s);this.meters=r;const n=this.readBuildingFilter();this.buildingMeta=n,this.building=Lt(n,this.building||Rt()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(t,r)}catch(r){(t||this.phase!=="ready")&&(this.error=Y(r),this.phase="error")}}get areaFilter(){const t=this.params.get("area")??"";return t.startsWith(Be)&&!this.meters.some(s=>this.inArea(s,t))?"":t}setParams(t){const s=new URLSearchParams(this.params);for(const[n,l]of Object.entries(t))l?s.set(n,l):s.delete(n);const r={};s.forEach((n,l)=>r[l]=n),Dt(this.cfg.route,r)}setView(t){this.view=t,ws(this.cfg.viewKey,t)}scoped(){const t=this.building;return t?this.meters.filter(s=>this.inBuilding(s,t)):this.meters}visible(){const t=this.q.trim().toLowerCase(),s=this.areaFilter;return this.scoped().filter(r=>(!s||this.inArea(r,s))&&(!t||this.matchesSearch(r,t)))}renderBuildings(){return this.buildingMeta?a`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${t=>this.building=t.detail.value}></sw-building-filter>`:o}onKey(t,s){(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.openMeter(s))}placeRows(){const t=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null},...this.morePlaces()];for(const s of this.areaTree()){const r=!this.folded.ids.has(s.floor_id);t.push({id:`floor:${s.floor_id}`,kind:"floor",name:s.name,depth:0,count:s.count,dot:null,open:r}),r&&t.push(...rt(ut(s),this.folded.ids))}return t}morePlaces(){return[]}moreRows(){return 0}extraAdd(){return o}renderBelow(){return o}renderTree(){const t=this.texts();return a`<sw-place-tree data-area-tree heading=${t.areas} foldLabel=${t.fold} unfoldLabel=${t.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${s=>this.setParams({area:s.detail==="all"?null:s.detail})}
      @place-toggle=${s=>this.folded.toggle(s.detail.startsWith("floor:")?s.detail.slice(6):s.detail)}></sw-place-tree>`}addButton(){return this.access.manage?a`${this.extraAdd()}<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:o}renderHead(){const t=this.texts(),s=this.areaTree(),r=this.areaFilter;return a`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${t.search} aria-label=${t.search} .value=${this.q} @input=${n=>this.q=n.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${t.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${t.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${t.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${t.area} @change=${n=>this.setParams({area:n.target.value||null})}>
        <option value="" .selected=${G(!r)}>${t.allAreas}</option>
        ${this.morePlaces().map(n=>a`<option value=${n.id} .selected=${G(n.id===r)}>${n.name}</option>`)}${s.flatMap(n=>rt(ut(n),"open").map(l=>a`<option value=${l.id} .selected=${G(l.id===r)}>${l.depth>1?" ":""}${l.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const t=this.params.get("meter")??"",s=t?this.renderCard(t):o;if(this.phase==="loading")return this.frame("loading",a`<div class="card">${Array.from({length:7},()=>this.skeletonRow(a`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const l=this.texts();return this.frame("error",a`<sw-state-panel state="error" heading=${l.loadError} hint=${this.error} actionLabel=${l.retry} @action=${()=>void this.load(!0,!0)}></sw-state-panel>`)}if(!this.meters.length&&!this.morePlaces().length)return this.frame("empty",a`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const r=this.visible(),n=!r.length&&!this.moreRows()?this.renderNoResults():a`${this.view==="cards"?this.renderCards(r):this.renderTable(r)}${this.renderRows(r)}`;return this.frame("ready",a`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:o}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${n}</div></div>
      ${this.renderBelow()}
      ${this.renderAdd()}${s}
    `)}}_([g({attribute:!1})],x.prototype,"segments");_([g({attribute:!1})],x.prototype,"params");_([p()],x.prototype,"meters");_([p()],x.prototype,"phase");_([p()],x.prototype,"error");_([p()],x.prototype,"q");_([p()],x.prototype,"view");_([p()],x.prototype,"access");_([p()],x.prototype,"building");_([p()],x.prototype,"buildingMeta");_([p()],x.prototype,"narrow");_([p()],x.prototype,"compact");_([p()],x.prototype,"tight");export{ya as A,oa as B,ka as C,Oa as D,Ca as E,Ta as F,_a as G,xa as H,bt as I,ca as J,Hs as K,Ws as L,x as M,Ks as N,Js as O,wa as P,Vs as Q,Ys as R,Xs as S,na as T,X as U,os as V,cs as W,hs as X,ls as Y,ds as Z,v as a,ia as b,je as c,ta as d,la as e,da as f,va as g,xt as h,pa as i,ba as j,ma as k,ra as l,fa as m,b as n,ua as o,ps as p,Qs as q,sa as r,ha as s,Le as t,$a as u,aa as v,Zs as w,ea as x,vs as y,ga as z};
