import{A as o,a as R,K as ut,n as S,E as y,b as a,fd as i,q as U,o as p,z as Y,c as F,f1 as _t,aW as xt,f2 as Tt,fn as Ot,hA as zt,f6 as Ct,nu as V,e$ as qt,hz as pt,J as Pt,bm as Mt,bQ as Bt,m8 as St,m9 as Et,am as Lt}from"./index-DXmHMiqE.js";import"./sw-pager-GH6lZrp3.js";import{f as z,d as Dt,i as g,e as X,a as Rt,b as j}from"./elec-format-Cbf0b_a0.js";import{b as D,f as At}from"./format-DqcCWK5f.js";import{b as Nt}from"./day-key-CjpNVc6K.js";import{e as jt}from"./every-page-BEFDLf7E.js";import{L as Ut}from"./long-lists-C2ypCX03.js";import{F as Ft}from"./page-fit-BQmmwW6j.js";import{l as It}from"./load-state-DGkDgJew.js";import{B as mt,u as Gt,k as Ht,l as Kt,m as Wt,r as Jt,n as Yt,o as Qt,q as Vt,t as Xt,v as Zt,x as te,y as ee,z as se,A as ae,E as Z,C as vt,D as ie,F as re,G as ne,p as ft,H as tt,I as et,J as oe,K as le,L as de}from"./electricity-billing-CIFrBeXE.js";import{L as ce,r as he,v as ue}from"./load-state-logic-BQY85pC8.js";import{c as st}from"./confirm-dialog-QIw5neIw.js";import{N as pe,O as me,d as N,m as at,o as ve,P as fe,Q as $e,p as $t,f as we}from"./doors-aATrhqBO.js";import{t as u}from"./customer-card-ClW9lLv1.js";import{m as be}from"./payments-words-B6ca9hvR.js";import{j as ge,k as ye,h as ke,b as _e,m as xe}from"./routes-BQNYgorZ.js";import{s as Te}from"./seen-DDMQm-qB.js";import{e as Oe}from"./styles-BbT6hQme.js";import{b as ze,c as Ce}from"./tenants-QjYzpk5G.js";import"./sw-chip-choice-CZ_4_15s.js";import"./sw-place-tree-D7t0nb7T.js";import{T as qe}from"./toast-controller-BPX0Tkjm.js";const Pe={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},Me=e=>Pe[e]??o;var Be=Object.defineProperty,Se=Object.getOwnPropertyDescriptor,E=(e,t,s,r)=>{for(var n=r>1?void 0:r?Se(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Be(t,s,n),n};class wt extends R{constructor(){super(...arguments),this.skin=new ut(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[Oe]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const bt={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},Ls=e=>a`<span class="chip ${bt[e]}" data-bill-state=${e}>${mt[e]}</span>`,Ds=e=>a`<span class="chip" data-tone=${Me(bt[e])} data-bill-state=${e}>${mt[e]}</span>`;function Rs(e,t,s,r){return a`<div class="card" data-elec-state=${e}>
    <div class="empty ${e==="error"?"err":""}" role=${e==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${t} size="28"></sw-icon></div>
      <h3>${s}</h3>
      ${r?a`<sw-button variant=${r.primary?"primary":"secondary"} @click=${r.run}>${r.label}</sw-button>`:o}
    </div>
  </div>`}function As(e=6){return a`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${i("טוען")}>
    ${Array.from({length:e},()=>a`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const v=(e,t,s=e==="ok"?"✓":e==="info"?"i":"!")=>a`<div class="alert ${e}" role=${e==="err"?"alert":"status"}><span class="x" aria-hidden="true">${s}</span><div>${t}</div></div>`,Ns=e=>a`<div class="alert err" role="alert" ${Te(e)}><span class="x" aria-hidden="true">!</span><div>${e}</div></div>`;let W="";const js=e=>{W=e},Us=()=>{const e=W;return W="",e},b=e=>a`<span class="num">${e}</span>`;let q=class extends R{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1,this.row=!1}render(){return a`<sw-sheet solid ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};q.styles=S`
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
    }
    @media (max-width: 767px) {
      .act {
        flex-direction: column;
      }
      :host([row]) .act {
        flex-direction: row;
      }
    }
  `;E([y({type:Boolean,reflect:!0})],q.prototype,"open",2);E([y()],q.prototype,"heading",2);E([y({type:Boolean,reflect:!0})],q.prototype,"wide",2);E([y({type:Boolean})],q.prototype,"locked",2);E([y({type:Boolean,reflect:!0})],q.prototype,"row",2);q=E([U("elec-dialog")],q);var Ee=Object.defineProperty,Le=Object.getOwnPropertyDescriptor,T=(e,t,s,r)=>{for(var n=r>1?void 0:r?Le(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Ee(t,s,n),n};const G=3,H=e=>a`${b(D(e.from))} - ${b(D(e.to))}`;let k=class extends wt{constructor(){super(...arguments),this.gaps=[],this.givenUp=[],this.actions=null,this.settles=!1,this.settled=!1,this.asked=null,this.reason="",this.touched=!1,this.busy=!1,this.page=1,this.error=""}async run(e){if(!this.busy){this.busy=!0,this.error="";try{const t=await e();this.asked=null,t&&this.dispatchEvent(new CustomEvent("changed",{detail:t}))}catch(t){this.error=Y(t)}finally{this.busy=!1}}}ask(e){[this.asked,this.reason,this.touched,this.error]=[e,"",!1,""]}render(){const e=this.error?v("err",this.error):o;return this.settled?a`${this.renderSettled()}${e}`:a`${this.renderGaps()}${this.asked?o:e}${this.renderDialog(e)}`}renderGaps(){const e=this.gaps.filter(t=>t.why==="before");return e.length<2?this.gaps.map(t=>this.renderGap(t)):a`${this.renderBefore(e)}${this.gaps.filter(t=>t.why!=="before").map(t=>this.renderGap(t))}`}renderBefore(e){const t=Math.ceil(e.length/G),s=Math.min(this.page,t),r=e.every((n,l)=>!l||Nt(e[l-1].to,1)===n.from);return a`<div data-gaps-before>${v("warn",a`<div>${e.length===1?i("תקופה אחת בלי חשבון. היא הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון."):i("{n} תקופות בלי חשבון. הן הסתיימו לפני שקבוצת המונים נוצרה, והמערכת לא תכין להן חשבון.",{n:e.length})}</div>
      ${e.slice((s-1)*G,s*G).map(n=>a`<div class="row" style="margin-block-start:0.7em"><span class="grow" data-billing-gap=${n.from}>${H(n)}</span>${this.keys(n)}</div>`)}
      ${t>1||r&&this.actions&&this.settles?a`<div class="row" style="margin-block-start:0.7em">
        ${r&&this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-gap-all ?disabled=${this.busy} @click=${()=>this.ask({from:e[0].from,to:e[e.length-1].to})}>${i("אין צורך בחשבון לכולן")}</sw-button>`:o}
        <span class="grow"></span><sw-pager .page=${s} .pages=${t} label=${i("תקופות בלי חשבון")} @page-change=${n=>this.page=n.detail.page}></sw-pager></div>`:o}`)}</div>`}words(e){const t={from:D(e.from),to:D(e.to)};if(e.cancelled)return i("הימים {from} - {to} בלי חשבון. בוטל חשבון שכלל ימים מהם.",t);switch(e.why){case"part":return i("הימים {from} - {to} בלי חשבון. הוכן חשבון רק לחלק מהתקופה, והמערכת לא תכין חשבון לשאר הימים.",t);case"ahead":return i("הימים {from} - {to} לא ייכנסו לחשבון אוטומטי, כי כבר הוכן חשבון לחלק מהתקופה. כשהתקופה תסתיים אפשר יהיה להכין להם טיוטה כאן.",t);case"before":return i("הימים {from} - {to} בלי חשבון. התקופה הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.",t);case"deleted":return i("הימים {from} - {to} בלי חשבון. הטיוטה שלהם נמחקה, והמערכת לא תכין טיוטה חדשה.",t);default:return i("פער בחשבונות: הימים {from} - {to} נמצאים בין חשבונות שהונפקו ואינם כלולים באף חשבון.",t)}}keys(e){if(!this.actions)return o;const t={from:e.from,to:e.to};return a`<sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.draft(t))}>${i("הכנת טיוטה לימים האלה")}</sw-button>
      ${this.settles?a`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${()=>this.ask(t)}>${i("אין צורך בחשבון")}</sw-button>`:o}`}renderGap(e){return v("warn",a`<span data-billing-gap=${e.from} ?data-cancelled=${e.cancelled}>${this.words(e)}</span>
      ${this.actions&&e.why!=="ahead"?a`<div class="row" style="margin-block-start:0.7em">${this.keys(e)}</div>`:o}`)}renderDialog(e){const t=!this.reason.trim(),s=this.asked;return a`<elec-dialog heading=${i("ימים בלי חשבון")} ?open=${s!==null} data-dialog="give-up" @close=${()=>this.asked=null}>
      ${s?a`<div>${i("הימים")} ${H(s)} ${i("יישארו בלי חשבון, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.")}</div>
            <div class="fld"><label for="gr">${i("למה אין צורך בחשבון")}</label>
              <textarea id="gr" data-reason maxlength="300" class=${t&&this.touched?"err":""} aria-required="true" placeholder=${i("חובה")} .value=${this.reason}
                @input=${r=>{this.reason=r.target.value,this.touched=!0}} @blur=${()=>this.touched=!0}></textarea>
              ${t&&this.touched?a`<div class="msg" role="alert" data-reason-error>${i("צריך לכתוב סיבה")}</div>`:o}</div>
            ${e}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||t||!s} @click=${()=>s&&void this.run(()=>this.actions.giveUp(s,this.reason.trim()))}>${i("סגירת האזהרה")}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${()=>this.asked=null}>${i("חזרה")}</sw-button>
    </elec-dialog>`}renderSettled(){return this.givenUp.length?a`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${i("ימים בלי חשבון")}</b></div>
      <div class="list">${this.givenUp.map(e=>a`<div class="li" data-given-up=${e.from}><div class="grow"><div class="t1">${H(e)}</div>
          <div class="t2">${e.reason}</div><div class="t2">${e.by?a`${e.by} · `:o}${b(D(e.at))}</div></div>
        ${this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.takeBack({from:e.from,to:e.to}))}>${i("החזרת האזהרה")}</sw-button>`:o}</div>`)}</div></div>`:o}};k.styles=[...wt.styles,S`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `];T([y({attribute:!1})],k.prototype,"gaps",2);T([y({attribute:!1})],k.prototype,"givenUp",2);T([y({attribute:!1})],k.prototype,"actions",2);T([y({type:Boolean})],k.prototype,"settles",2);T([y({type:Boolean})],k.prototype,"settled",2);T([p()],k.prototype,"asked",2);T([p()],k.prototype,"reason",2);T([p()],k.prototype,"touched",2);T([p()],k.prototype,"busy",2);T([p()],k.prototype,"page",2);T([p()],k.prototype,"error",2);k=T([U("bill-gaps")],k);const Fs=e=>!!e?.revision,gt=300,Is=(e,t)=>!!e?.reason_required&&!t.trim();function Gs(e,t,s){return e?.reason_required?a`<div class="fld"><label for="ir">${i("למה מנפיקים בכל זאת")}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${gt} aria-required="true" placeholder=${i("חובה, נשמר בהיסטוריה של החשבון")} .value=${t} @input=${r=>s(r.target.value)}></textarea></div>`:o}function yt(e,t,s){if(!e?.length)return o;const r=se(e,t,!!s);return a`<div data-also>${v("warn",a`${r.rows.map((n,l)=>{const d=e[l],c=d.needs==="this"?s?.id:d.bill?.id;return a`<div class="row" data-also-row=${d.needs}><span class="grow">${n}</span>${s&&d.bill&&c?a`<sw-button size="sm" data-correct-also ?disabled=${s.busy} @click=${()=>s.open({id:c,draft:d.correction_id})}>${ae(d)}</sw-button>`:o}</div>`})}${r.more?a`<div class="mut">${r.more}</div>`:o}`)}</div>`}const Hs=(e,t,s)=>e.also_unchecked?a`<div class="mut" data-also-unchecked>${Gt()}</div>`:yt(e.also,t,s);function Ks(e){if(e.failed)return a`<div data-void-unchecked>${v("warn",te())}</div>`;const t=e.payments??[];return t.length?a`<div data-void-payment>${v("warn",a`${t.map(s=>a`<div>${ee(s)}</div>`)}`)}</div>`:o}const it=e=>!!e.take_off||!!e.stood?.can_take_off,rt=(e,t)=>a`<sw-button size="sm" data-take-off @click=${()=>t.takeOff(e)}>${e.take_off?i("הורדה מהחשבון"):i("הורדה בכל זאת")}</sw-button>`;function De(){const e=_t().manage&&xt(ke.settings("business"));return a`<div data-pay-missing>${v("warn",a`<div class="row"><span class="grow">${i("הדייר לא יראה איך לשלם, כי פרטי התשלום עוד לא מולאו.")}</span>${e?a`<sw-button size="sm" data-pay-missing-go @click=${()=>ge(ye.settings("business"))}>${i("לפרטי התשלום")}</sw-button>`:o}</div>`)}</div>`}function Ws(e,t,s,r){if(!e)return o;const n=e.payments??[],l=[e.billed,e.readings,n].filter(h=>h.length).length,d=l>2?1:l>1?Wt:void 0,c=Ht(n,d),$=Kt(e.billed,t,d&&e.readings.slice(0,d).some(it)?1:d),m=Jt(e.readings,t,d&&e.readings.slice(0,d).some(h=>h.kind==="level_down")?1:d),w=Yt(e.small,t),f=e.small.filter(h=>h.kind!=="climbed"),A=Qt(e.small,t),I=Vt(e.removed,t),M=Xt(e.unbilled_hours,t);return a`${n.length?a`<div data-payments>${v("warn",a`${c.rows.map(h=>a`<div>${h}</div>`)}${c.more?a`<div class="mut">${c.more}</div>`:o}<div>${c.so}</div>`)}</div>`:o}${e.billed.length?a`<div data-same-days>${v("warn",a`<div>${$.lead}</div>
        ${$.rows.map(h=>a`<div data-same-days-row=${h.id}><b><bdi>${h.who}</bdi></b> · <span class="num">${h.number}</span> · ${h.days}${h.meters?a` · <bdi>${h.meters}</bdi>`:o}</div>`)}
        ${$.more?a`<div class="mut">${$.more}</div>`:o}${$.ratio?a`<div>${$.ratio}</div>`:o}`)}</div>`:o}${e.readings.length?a`<div data-odd-readings>${v("warn",a`${m.rows.map((h,O)=>a`<div class="row" data-odd-row><span class="grow">${h}</span>${it(e.readings[O])?rt(e.readings[O],s):o}</div>`)}${m.more?a`<div class="mut">${m.more}</div>`:o}`)}</div>`:o}${e.removed.length?a`<div data-removed>${v("ok",a`${I.rows.map((h,O)=>a`<div class="row" data-removed-row><span class="grow">${h}</span>${Ae(e.removed[O],s,r)}</div>`)}${I.more?a`<div class="mut">${I.more}</div>`:o}`)}</div>`:o}${A.rows.length?a`<div data-climbed>${v("warn",a`${A.rows.map(h=>a`<div>${h}</div>`)}${A.more?a`<div class="mut">${A.more}</div>`:o}`)}</div>`:o}${e.unbilled_hours.length?a`<div data-unbilled-hours>${v("warn",a`${M.rows.map(h=>a`<div>${h}</div>`)}${M.more?a`<div class="mut">${M.more}</div>`:o}${M.changes.rows.map((h,O)=>Re(h,M.changes.drafts[O],r))}${M.changes.more?a`<div class="mut">${M.changes.more}</div>`:o}`)}</div>`:o}${yt(e.also,t)}${e.pay_missing?De():o}${w.rows.length?a`<div class="mut" data-small-steps>${w.rows.map((h,O)=>f[O].stood?.can_take_off?a`<div class="row" data-odd-row><span class="grow">${h}</span>${rt(f[O],s)}</div>`:a`<div>${h}</div>`)}${w.more?a`<div>${w.more}</div>`:o}</div>`:o}${e.unchecked_until?a`<div class="mut" data-unchecked>${Zt(e.unchecked_until)}</div>`:o}`}const Re=(e,t,s)=>a`<div class="row"><span class="grow" data-unbilled-change>${e}</span>${t?a`<sw-button size="sm" data-open-correction @click=${()=>s(t)}>${i("לטיוטת התיקון")}</sw-button>`:o}</div>`;function Ae(e,t,s){if(!e.bill)return a`<sw-button size="sm" data-put-back @click=${()=>t.putBack(e)}>${i("החזרה")}</sw-button>`;const r=e.decided;return r?a`<sw-button size="sm" data-correct-there @click=${()=>s({id:r.id,draft:r.correction_id})}>${i("תיקון חשבון {no}",{no:r.number})}</sw-button>`:o}function Js(e,t){return e instanceof F&&e.code==="issue_needs_confirmation"?{...e.body.details,also:t?.also??[],pay_missing:t?.pay_missing??!1}:null}const Ys=e=>{const t=String(e??"").length;return t>12?"2":t>9?"":o};class Qs extends Tt{constructor(t,s){super(t,s),this.owner=t}hostConnected(){super.hostConnected(),this.off=Ot(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:t,label:s,items:r,at:n,panel:l=""}){const d=zt(t,[...r]),c=r.find(f=>f.id===n),$=c&&!d.includes(c)?[...d,c]:d;if(!$.length)return o;const{variant:m,adaptive:w}=this.props(Ct(t));return a`<sw-tabs data-tab-row=${t} style="align-self:flex-start" .items=${$} .active=${n} .variant=${m} ?adaptive=${w} group-label=${s} panel=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}const Ne=()=>window.innerWidth>=1280?57:45,je=250;class Vs{constructor(t,s,r){this.host=t,this.ask=s,this.beside=r,this.st="loading",this.filter={state:"",q:"",month:"",customer_id:""},this.typed="",this.page=1,this.shown=null,this.whole=null,this.busy=!1,this.rows=0,this.turn=0,this.typing=0,this.lists=new Ut(t,()=>this.shown&&this.set({})),t.addController(this)}hostDisconnected(){window.clearTimeout(this.typing)}get pages(){return V(this.shown?.total??0,this.rows)}count(t){return Object.entries(this.whole?.counts??{}).reduce((r,[n,l])=>r+(t===void 0||n===t?l:0),0)}of(t){return t!==this.filter.customer_id&&(this.filter={state:"",q:"",month:"",customer_id:t},this.typed="",this.page=1),this.load()}async load(t=!1){window.clearTimeout(this.typing),this.typed.trim()!==this.filter.q&&(this.filter={...this.filter,q:this.typed.trim()},this.page=1);const s=++this.turn;t||(this.st="loading"),this.busy=!0,this.host.requestUpdate();const{filter:r}=this;let n=this.page===1?this.fits():this.rows;const l=d=>this.ask({...r,limit:d===1?n+1:n,offset:(d-1)*n});try{const d=r.q||r.month||r.customer_id&&r.state,[c,$]=await Promise.all([l(this.page),d?this.ask({customer_id:r.customer_id,limit:1,offset:0}):null]);let m=c,w=this.page;if(s===this.turn&&!m.items.length&&m.total&&(m=await l(w=V(m.total,n))),s!==this.turn)return;w===1&&m.total===n+1?n+=1:w===1&&(m={...m,items:m.items.slice(0,n)}),Object.assign(this,{shown:m,page:w,rows:n,whole:$??m,st:"ready"})}catch{if(s!==this.turn)return;this.st="error"}this.busy=!1,this.host.requestUpdate()}set(t){this.filter={...this.filter,...t},this.page=1,this.load(!0)}type(t){this.typed=t,window.clearTimeout(this.typing),this.typing=window.setTimeout(()=>this.set({}),je)}go(t){this.page=t,this.load(!0)}all(){const t={...this.filter,q:this.typed.trim()};return jt(s=>this.ask({...t,...s}))}fits(){return this.lists.paged?window.matchMedia(Ft).matches?Math.min(100,Math.max(5,Math.floor((window.innerHeight-this.beside)/Ne()))):25:200}}const Xs=(e,t)=>e.filter.customer_id?a`<div class="row" data-bills-of=${e.filter.customer_id}><b>${t.of(e.whole?.items[0]?.customer.name??"")}</b><a class="btn ghost sm" href=${t.href}>${t.all}</a></div>`:o,Zs=e=>e.pages>1?a`<sw-pager data-bill-pager style="align-self:flex-end" .page=${e.page} .pages=${e.pages} @page-change=${t=>e.go(t.detail.page)}></sw-pager>`:o,Ue=["tariff_missing","vat_missing","formula_invalid","formula_negative","formula_negative_gap","tariff_kind_mixed","tariff_definition_invalid","tou_needs_interval_data","period_invalid"],Fe=e=>e==="needs_interval_data"?Z.tou_needs_interval_data:Ue.includes(e)&&Z[e]||i("הייתה תקלה בהפקה."),Ie=e=>e===1?i("בקבוצת מונים אחת החשבון לא הופק"):i("ב־{n} קבוצות מונים החשבון לא הופק",{n:e}),nt=e=>{const t=e.period.from===e.period.to?z(e.period.from):Dt(e.period.from,e.period.to);return e.periods<2?t:e.periods===2?i("{days} ועוד תקופה אחת",{days:t}):i("{days} ועוד {n} תקופות",{days:t,n:e.periods-1})},Ge=e=>e===1?i("בקבוצת מונים אחת יש ימים בלי חשבון"):i("ב־{n} קבוצות מונים יש ימים בלי חשבון",{n:e});function He(e){switch(e){case"part":return i("הוכן חשבון רק לחלק מהתקופה");case"before":return i("התקופה הסתיימה לפני שקבוצת המונים נוצרה");case"deleted":return i("הטיוטה נמחקה");case"cancelled":return i("החשבון בוטל");default:return i("הימים נמצאים בין חשבונות")}}const Ke=e=>e.next_try_at?i("ניסיון הבא: {at}",{at:At(e.next_try_at)}):"";var We=Object.defineProperty,Je=Object.getOwnPropertyDescriptor,L=(e,t,s,r)=>{for(var n=r>1?void 0:r?Je(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&We(t,s,n),n};const ot=5;let P=class extends R{constructor(){super(...arguments),this.read=()=>Promise.resolve({items:[],unbilled:[]}),this.account=()=>"",this.got=ce,this.all=!1,this.allDays=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.got=await he(()=>this.read(),this.got)}row(e){const t=Ke(e);return a`<li data-not-made=${e.account_id}><span class="who"><a href=${this.account(e.account_id)}><bdi>${e.account_name}</bdi></a>
        <small>${e.customer_name?a`<bdi>${e.customer_name}</bdi> · `:o}${nt(e)}</small></span>
      <span class="why">${Fe(e.reason)}${t?a`<small>${t}</small>`:o}</span></li>`}day(e){return a`<li data-unbilled=${e.account_id}><span class="who"><a href=${this.account(e.account_id)}><bdi>${e.account_name}</bdi></a>
        <small>${e.customer_name?a`<bdi>${e.customer_name}</bdi> · `:o}${nt(e)}</small></span>
      <span class="why">${He(e.why)}</span></li>`}renderDays(e){if(!e.length)return o;const t=this.allDays?e:e.slice(0,ot);return a`<details data-days-not-billed><summary>${Ge(e.length)}</summary>
      <p>${i("המערכת לא תכין להם חשבון לבד. בדף של קבוצת המונים אפשר להכין טיוטה, או לציין שאין צורך בחשבון.")}</p>
      <ul>${t.map(s=>this.day(s))}</ul>
      ${e.length>t.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.allDays=!0}>${i("עוד {n}",{n:e.length-t.length})}</sw-button>`:o}</details>`}render(){const e=this.got;if(e.at==="failed"&&e.error instanceof F&&(e.error.status===403||e.error.status===404))return o;if(e.at==="failed")return a`<div class="failed">${It({retry:()=>this.load(),heading:i("לא ידוע אם יש חשבונות שלא הופקו"),error:e.error})}</div>`;const{items:t=[],unbilled:s=[]}=ue(e)??{},r=this.renderDays(s);if(!t.length)return r;const n=this.all?t:t.slice(0,ot);return a`<details data-bills-not-made><summary>${Ie(t.length)}</summary>
      <p>${i("המערכת מנסה שוב לבד. אחרי שהסיבה תוקנה אפשר גם להפיק את החשבון בדף של קבוצת המונים.")}</p>
      <ul>${n.map(l=>this.row(l))}</ul>
      ${t.length>n.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${i("עוד {n}",{n:t.length-n.length})}</sw-button>`:o}</details>${r}`}};P.styles=S`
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
  `;L([y({attribute:!1})],P.prototype,"read",2);L([y({attribute:!1})],P.prototype,"account",2);L([p()],P.prototype,"got",2);L([p()],P.prototype,"all",2);L([p()],P.prototype,"allDays",2);P=L([U("bills-not-made")],P);function Ye(e){const t=vt(e);return!t||t.way==="none"?"":t.way==="refund"?i("לפי החשבון יש להחזיר {sum}. כדאי לסמן אחרי שהכסף הוחזר.",{sum:g(t.sum)}):i("לפי החשבון יש להשלים {sum}. כדאי לסמן אחרי שההשלמה שולמה.",{sum:g(t.sum)})}function Qe(e,t){if(!e)return"";const s=vt(t);return s?.way==="add"?i("החשבון הקודם, על סך {paid}, כבר סומן כשולם, ולפי החשבון יש להשלים {sum}. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:g(e),sum:g(s.sum)}):i("החשבון הקודם, על סך {paid}, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:g(e)})}var Ve=Object.defineProperty,Xe=Object.getOwnPropertyDescriptor,B=(e,t,s,r)=>{for(var n=r>1?void 0:r?Xe(t,s):t,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=(r?d(t,s,n):d(n))||n);return r&&n&&Ve(t,s,n),n};const Ze=5,K=e=>{const t=new Date(e);return[t.getFullYear(),String(t.getMonth()+1).padStart(2,"0"),String(t.getDate()).padStart(2,"0")].join("-")};let C=class extends R{constructor(){super(...arguments),this.kind="electricity",this.reports=[],this.hiddenOnes=[],this.all=!1,this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){const e=n=>n.filter(l=>l.kind===this.kind),t=n=>(n instanceof F&&(n.status===403||n.status===404)||(this.error=u("הדיווחים של הדיירים לא נטענו.")),{items:[]});this.error="";const[s,r]=await Promise.all([pe().catch(t),me().catch(t)]);this.reports=e(s.items),this.hiddenOnes=e(r.items)}async answer(e,t){const s={number:e.number,name:ve(e.customer_name),sum:at(e.left),date:N(K(e.reported_at))};if(!(!(t?await st({heading:u("התשלום התקבל?"),body:[u("חשבון {number} של {name}: יירשם תשלום של {sum} בתאריך {date}, והחשבון יסומן כשולם. הדייר יראה באפליקציה אישור תשלום. אם התקבל סכום אחר, רושמים אותו בעמוד החשבון.",s),Qe(e.paid_total,e.difference)].filter(Boolean).join(" "),confirmLabel:u("סימון כשולם")}):await st({heading:u("התשלום לא התקבל?"),body:u("חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.",s),confirmLabel:u("לא התקבל")}))||this.busy)){this.busy=e.bill_id,this.error="";try{t?await fe(e,K(e.reported_at),`rb-${e.bill_id}-${e.row_version}`):await $e(e),this.reports=this.reports.filter(n=>n.bill_id!==e.bill_id),this.dispatchEvent(new CustomEvent("resident-bills-changed")),await this.updateComplete,this.renderRoot.querySelector("#rh")?.focus()}catch(n){this.error=Y(n)}finally{this.busy=""}}}row(e){const t=[e.means?be(e.means):"",u("דווח ב־{date}",{date:N(K(e.reported_at))})].filter(Boolean),s=`${e.customer_name}, ${e.number}`;return a`<li data-report=${e.bill_id}><span class="tx"><b><bdi>${e.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${_e({id:e.bill_id,utility:e.kind})}><bdi>${e.number}</bdi></a> · <span class="bit">${N(e.period.start)} - ${N(e.period.end)}</span></span>
      <small>${t.map((r,n)=>a`${n?" · ":""}<span class="bit">${r}</span>`)}</small></span>
      <span class="sum"><bdi>${at(e.left)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!0)}>${u("התקבל")}</sw-button>
        <sw-button size="sm" data-not-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!1)}>${u("לא התקבל")}</sw-button></span></li>`}notShown(){if(!this.hiddenOnes.length)return o;const e=this.hiddenOnes.reduce((t,s)=>t+s.bills,0);return a`<details data-hidden-bills><summary>${e===1?u("חשבון אחד לא מוצג לדייר"):u("{n} חשבונות לא מוצגים לדיירים",{n:e})}</summary>
      <p>${u("חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.")}</p>
      <ul>${this.hiddenOnes.map(t=>a`<li data-hidden-row><span class="tx"><b><bdi>${t.customer_name}</bdi></b> · ${u("לקוח {n}",{n:t.customer_number})}
        <small>${t.bills===1?u("חשבון אחד"):u("{n} חשבונות",{n:t.bills})} · ${t.reason==="no_place"?t.meters.length>1?u("למונים אין יחידה"):u("למונה אין יחידה"):u("המונה ביחידה שלא הייתה של הלקוח בימי החשבון")}</small></span>
        <span class="meters">${t.meters.map(s=>a`<a href=${xe({id:s.id,utility:t.kind==="water"?"water":"power"})}><bdi>${s.name}</bdi></a>`)}</span></li>`)}</ul></details>`}render(){const e=this.all?this.reports:this.reports.slice(0,Ze);return a`${this.reports.length||this.error?a`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length===1?u("דייר אחד דיווח ששילם"):this.reports.length?u("דיווחי תשלום של דיירים: {n}",{n:this.reports.length}):u("דיווחי תשלום של דיירים")}</h3>
        ${this.error?a`<p class="bad" role="alert">${this.error}</p>`:o}
        ${e.length?a`<ul>${e.map(t=>this.row(t))}</ul>`:o}
        ${this.reports.length>e.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${u("עוד {n}",{n:this.reports.length-e.length})}</sw-button>`:o}
        ${this.error&&!this.reports.length?a`<sw-button class="more" size="sm" @click=${()=>void this.load()}>${u("לנסות שוב")}</sw-button>`:o}</section>`:o}
      ${this.notShown()}`}};C.styles=S`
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
  `;B([y()],C.prototype,"kind",2);B([p()],C.prototype,"reports",2);B([p()],C.prototype,"hiddenOnes",2);B([p()],C.prototype,"all",2);B([p()],C.prototype,"busy",2);B([p()],C.prototype,"error",2);C=B([U("resident-bills-desk")],C);const ts=400;class ta{constructor(t,s,r){this.host=t,this.medium=s,this.calls=r,this.line=null,this.gone=null,this.amount="",this.reason="",this.after=null,this.error="",this.busy=!1,this.timer=0,this.asked=0,this.running=Promise.resolve(),t.addController(this)}hostDisconnected(){this.close()}get open(){return!!(this.line??this.gone)}takeOff(t){this.start(t,null,t.take_off??"")}putBack(t){this.start(null,t,"")}start(t,s,r){Object.assign(this,{line:t,gone:s,amount:r,reason:"",after:null,error:""}),this.host.requestUpdate(),this.look()}close(){window.clearTimeout(this.timer),this.asked++,Object.assign(this,{line:null,gone:null}),this.host.requestUpdate()}get change(){const{meter:t,at:s}=this.line??this.gone;return{meter_id:t.id,at:s,amount:this.gone?null:this.amount.trim(),reason:this.reason.trim()}}get wrong(){const t=Number(this.amount.trim()||NaN);return!this.gone&&!(t>0&&t<=Number(this.line?.amount))}look(){const t=++this.asked;this.after=null,!this.wrong&&(this.running=this.running.then(async()=>{if(t!==this.asked)return;const s=await this.calls.preview(this.change).catch(()=>null);t===this.asked&&(this.after=s,this.host.requestUpdate())}))}type(t){this.amount=t,this.asked++,this.after=null,this.error="",window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>this.look(),ts),this.host.requestUpdate()}async save(){if(!(this.busy||this.wrong||!this.reason.trim())){window.clearTimeout(this.timer),this.busy=!0,this.error="",this.host.requestUpdate();try{await this.running,await this.calls.save(this.change),this.close()}catch(t){this.error=this.calls.error(t)}finally{this.busy=!1,this.host.requestUpdate()}}}dialog(t){const s=ie(this.medium),r=c=>this.medium==="energy"&&c?Rt(c):c??"",n=!!this.gone,l=this.line?.amount??"",d=(c,$)=>a`${b(c)} <span class="mut" aria-hidden="true">${i("←")}</span> <b data-after>${$===void 0?a`<span class="mut">…</span>`:b($)}</b>`;return a`<elec-dialog heading=${n?i("החזרת קפיצה לחשבון"):i("הורדת קפיצה מהחשבון")} row ?open=${this.open} data-dialog="jump" @close=${()=>this.close()}>
      ${this.open?a`<div>${n?i("הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.",{n:r(this.gone?.amount),unit:s,meter:this.gone?.meter.name??"",day:re(this.gone?.day??"")}):ne(this.line,this.medium)}</div>
            ${n?o:a`<sw-field class="fld" label=${i("כמה להוריד")} unit=${s} hint=${this.line?.take_off?i("ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.",{n:r(l)}):i("אין הצעה, כי הכמות קרובה לצריכה הרגילה. אם נבדק שהיא שגויה, אפשר עד {n}.",{n:r(l)})}><input class="ltr ${this.wrong?"err":""}" aria-invalid=${this.wrong?"true":"false"} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${c=>this.type(c.target.value)} /></sw-field>`}
            <div class="fld"><label for="jr">${i("הסיבה")}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${gt} aria-required="true" placeholder=${i("חובה, נשמר בהיסטוריה של החשבון")} .value=${this.reason} @input=${c=>{this.reason=c.target.value,this.host.requestUpdate()}}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${i("צריכה ({unit})",{unit:s})}</dt><dd>${d(r(t.amount),this.after?r(this.after.amount):void 0)}</dd><dt>${i("סה״כ לתשלום")}</dt><dd>${d(X(t.total),this.after?X(this.after.total):void 0)}</dd></dl>
            ${n?o:a`<div data-jump-real>${i("צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.")}</div>`}
            <div class="mut">${this.line?.partly?i("חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה."):i("הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.")}</div>
            ${this.error?v("err",this.error):o}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||this.wrong||!this.reason.trim()} @click=${()=>void this.save()}>${n?i("החזרה לחשבון"):i("הורדה מהחשבון")}</sw-button>
      <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("חזרה")}</sw-button>
    </elec-dialog>`}}const es={name:i("שם"),address:i("כתובת"),phone:i("טלפון"),email:i("דוא״ל"),tax_id:i("ת.ז. / ח.פ.")},ea=e=>e.filter(t=>t.staff_only).map(t=>a`<div data-staff-note>${v("info",a`<b>${i("רק לצוות, לא מופיע בחשבון של הלקוח:")}</b> ${t.text??t.text_he}`)}</div>`);function sa(e){const t=e.changed_details??[],s=(r,n)=>n?r.field==="name"||r.field==="address"?n:b(n):a`<span class="mut">${i("ריק")}</span>`;return a`${e.account_customer?v("warn",a`<span data-account-customer>${i("הטיוטה על שם {customer}, וקבוצת המונים שייכת היום ל{now}. לחשבון על שם {now} מוחקים את הטיוטה ומכינים חדשה.",{customer:e.customer.name??"",now:e.account_customer.name})}</span>`):o}
    ${t.length?v("info",a`<b>${i("פרטי הלקוח השתנו מאז החשבון המקורי")}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${t.map(r=>a`<li data-field=${r.field}>${es[r.field]}: ${s(r,r.was)}, ${i("ועכשיו")} ${s(r,r.now)}</li>`)}</ul>`):o}`}const aa=e=>e?a`<dt>${i("זכות מתשלום עודף")}</dt><dd data-credit>${b(g(`-${e.total}`))}</dd><dt>${i("לתשלום")}</dt><dd data-credit-to-pay>${b(g(e.to_pay))}</dd>`:o,ia=e=>e.credit_moved?a`<div data-credit-moved>${v("warn",i("מאז שהחשבון הונפק השתנתה הזכות שירדה ממנו. הסכום הנכון הוא זה שבכרטיס התשלומים."))}</div>`:o,J=e=>({date:e,early:!1,refused:""}),ss=e=>e instanceof F&&e.body.code.startsWith("bill_day_"),Q=(e,t)=>j(e.date)&&!!t&&e.date<t,as=(e,t)=>j(e.date)&&!e.refused&&(e.early||!Q(e,t)),is=(e,t)=>({at:e.date,...Q(e,t)?{before_issue:e.early}:{}}),rs=(e,t,s,r)=>a`<div class="fld"><label for=${e}>${t}</label>
  <input id=${e} type="date" lang=${qt()} class="ltr ${j(s.date)&&!s.refused?"":"err"}" data-date aria-invalid=${j(s.date)&&!s.refused?"false":"true"} aria-describedby="${e}-why" .value=${s.date} @change=${n=>r(J(n.target.value))} />
  <div class="msg" id="${e}-why" role="alert" data-day-refused ?hidden=${!s.refused}>${s.refused}</div></div>`,ns=(e,t,s)=>Q(e,t)?a`<sw-checkbox data-day-early label=${i("התאריך מוקדם מיום ההנפקה, {day}. לרשום אותו בכל זאת",{day:z(t)})} ?checked=${e.early} @change=${r=>s({...e,early:pt(r)})}></sw-checkbox>`:o,lt={refund:i("להחזר"),add:i("להשלמה"),none:i("אין הפרש")},os=i("החשבון הקודם סומן כשולם"),ra=i("סה״כ החשבון"),na=e=>e.part?i("על החשבון הקודם התקבלו"):os,kt=e=>e.way==="none"?lt.none:a`${e.part&&e.way==="add"?i("נשאר לתשלום"):lt[e.way]} ${b(g(e.sum))}`;function oa(e,t,s){const r=s?ft(t):null;return r?a`<dd>${e}, <span data-paid-difference=${r.way}>${kt(r)}</span></dd>`:a`<dd>${e}</dd>${ls(t)}`}function ls(e){const t=ft(e);return t?a`<dt>${i("החשבון הקודם")}</dt><dd data-paid-before>${t.part?a`${i("התקבלו")} ${b(g(t.total))}`:a`${b(g(t.total))}, ${i("סומן כשולם")}`}</dd><dt>${i("ההפרש")}</dt><dd data-paid-difference=${t.way}>${kt(t)}</dd>`:o}function ds(e){const t=Ye(e?.difference);return t?a`<div data-mark-difference>${t}</div>`:o}const cs=e=>e.payments?e.payments.next==="out"?i("רישום החזר"):i("רישום תשלום"):i("סימון כשולם");class la{constructor(t,s){this.host=t,this.calls=s,this.asks="",this.payment=null,this.amount="",this.day=J(""),this.text="",this.tell=!1,this.press="",this.error="",this.busy=!1,this.all=!1,t.addController(this)}hostDisconnected(){this.close()}pay(t){const s=t.payments?tt(t.payments):0;this.start("pay",null,s?et(s):"")}start(t,s,r=""){Object.assign(this,{asks:t,payment:s,amount:r,day:J(this.calls.today()),text:"",tell:!1,press:this.calls.id(),error:""}),this.host.requestUpdate()}close(){this.asks="",this.host.requestUpdate()}set(t){Object.assign(this,t),this.host.requestUpdate()}async send(t){if(!this.busy){this.busy=!0,this.error="",this.host.requestUpdate();try{await t(),this.close()}catch(s){ss(s)?this.day={...this.day,refused:this.calls.error(s)}:this.error=this.calls.error(s)}finally{this.busy=!1,this.host.requestUpdate()}}}card(t){const s=t.payments;if(!s||!s.items.length&&!t.paid)return o;const r=this.all?s.items:s.items.slice(-3),n=(l,d,c)=>c&&Number(c)?a`<dt>${d}</dt><dd data-payments-sum=${l}>${b(g(c))}</dd>`:o;return a`<div class="card" data-card="payments"><div class="hd"><b class="h3">${i("תשלומים")}</b></div>
      <dl class="kv">${n("received",i("התקבל"),s.received)}${n("credit_in",i("ירדו בזכות"),s.credit_in)}${n("credit_out",i("ירדו מחשבון אחר"),s.credit_out)}${n("left",i("נשאר לתשלום"),s.left)}${n("over",i("לזכות הלקוח"),s.over)}</dl>
      <div class="list">
        ${t.paid&&!s.items.some(l=>!l.cancelled&&l.bill_id===t.id)?a`<div class="row" data-payment="mark"><div class="grow"><div class="b">${b(z(t.paid.at))}</div><div class="mut">${i("סומן כשולם, הסכום לא נרשם")}</div></div>${this.backButton(null,z(t.paid.at))}</div>`:o}
        ${r.length<s.items.length?a`<button type="button" class="btn ghost sm" data-payments-all @click=${()=>this.set({all:!0})}>${i("כל התשלומים ({n})",{n:s.items.length})}</button>`:o}
        ${r.map(l=>this.line(t,l))}
      </div>
      ${t.state==="paid"&&s.next==="out"?a`<sw-button size="sm" data-act="refund" @click=${()=>this.pay(t)}>${i("רישום החזר")}</sw-button>`:o}</div>`}line(t,s){const r=s.cancelled,n=s.credit,l=[n?s.direction==="out"?i("ירדו מחשבון {no}",{no:n.number}):i("זכות מחשבון {no}",{no:n.number}):s.direction==="out"?i("החזר"):"",s.reference,s.by,s.bill_id===t.id?"":i("בחשבון {no}",{no:s.number??""})].filter(Boolean).join(" · ");return a`<div class="row" data-payment=${s.id} ?data-cancelled=${!!r}><div class="grow"><div class="b">${r?a`<s>${b(g(s.amount))}</s>`:b(g(s.amount))} <span class="mut">${b(z(s.on))}</span></div>
        <div class="mut" data-content>${l}</div>${r?a`<div data-payment-reason data-content>${n?i("הזכות חזרה ב-{day}",{day:z(r.at.slice(0,10))}):i("בוטל ב-{day}, {name}. הסיבה: {reason}",{day:z(r.at.slice(0,10)),name:r.by,reason:r.reason})}</div>`:o}</div>
      ${r||n?o:this.backButton(s,`${g(s.amount)}, ${z(s.on)}`)}</div>`}backButton(t,s){return a`<sw-button size="sm" data-payment-cancel description=${i("ביטול התשלום: {what}",{what:s})} @click=${()=>this.start("back",t)}>${i("ביטול")}</sw-button>`}dialogs(t){const s=t.payments,r=this.error?v("err",this.error):o,n=s?.next==="out",l=!!s&&tt(s)>0,d=s&&l?oe(s,this.amount):null,c=cs(t),$=()=>({...is(this.day,t.issue_date),reference:this.text.trim(),row_version:t.row_version,...l?{amount:et(de(this.amount)??0),client_request_id:this.press}:{}}),m=this.payment,w=m?.direction==="out"?0:s?.tell_to??0;return a`<elec-dialog heading=${c} ?open=${this.asks==="pay"} data-dialog="paid" @close=${()=>this.close()}>
        ${t.paid_before_moved||s?.items.some(f=>!f.cancelled&&f.bill_id===t.id)?o:ds(t.snapshot.paid_before)}<div class="form">
          ${l?a`<sw-field class="fld" label=${n?i("כמה הוחזר"):i("כמה שולם")} unit="₪"><input class="ltr ${this.amount&&!d?"err":""}" inputmode="decimal" autocomplete="off" data-amount aria-describedby="pay-will" .value=${this.amount} @input=${f=>this.set({amount:f.target.value})} /></sw-field>`:o}
          ${rs("pd",n?i("תאריך ההחזר"):i("תאריך תשלום"),this.day,f=>this.set({day:f}))}
          <div class="fld"><label for="pr">${i("אסמכתה (לא חובה)")}</label><input id="pr" class="ltr" maxlength="100" data-reference placeholder=${i("לא חובה")} .value=${this.text} @input=${f=>this.set({text:f.target.value})} /></div>
        </div>${ns(this.day,t.issue_date,f=>this.set({day:f}))}
        ${l?a`<div id="pay-will" aria-live="polite" data-pay-will>${d?d.more?v("warn",d.text):d.text:i("יש לכתוב סכום גדול מאפס, עד שתי ספרות אחרי הנקודה.")}</div>`:o}${r}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!as(this.day,t.issue_date)||l&&!d} @click=${()=>void this.send(()=>this.calls.pay($()))}>${d?.more?i("רישום בכל זאת"):i("שמירה")}</sw-button>
        <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("ביטול")}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${i("ביטול תשלום")} ?open=${this.asks==="back"} data-dialog="payment-cancel" @close=${()=>this.close()}>
        <div>${m?i("{sum}, {day}. התשלום יישאר ברשימה כמבוטל, והסכום שנשאר לתשלום יחושב מחדש.",{sum:g(m.amount),day:z(m.on)}):i("החשבון לא יהיה מסומן כשולם.")} ${i("הדייר יראה שאישור התשלום בוטל, בלי הסיבה.")}</div>${m?.returns?.length?a`<div data-returns>${v("warn",a`${le(m.returns).map(f=>a`<div>${f}</div>`)}`)}</div>`:o}
        <div class="fld"><label for="pcr">${i("סיבת הביטול")}</label><textarea id="pcr" rows="2" maxlength="300" data-reason aria-required="true" placeholder=${i("חובה")} .value=${this.text} @input=${f=>this.set({text:f.target.value})}></textarea></div>
        ${w?a`<sw-checkbox data-tell label=${w===1?i("לשלוח לדייר הודעה שאישור התשלום בוטל"):i("לשלוח ל-{n} דיירים הודעה שאישור התשלום בוטל",{n:w})} ?checked=${this.tell} @change=${f=>this.set({tell:pt(f)})}></sw-checkbox>`:o}${r}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||!this.text.trim()} @click=${()=>void this.send(()=>this.calls.takeBack(m?.id??null,{reason:this.text.trim(),row_version:t.row_version,...this.tell&&w?{tell:!0}:{}}))}>${i("ביטול התשלום")}</sw-button>
        <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${i("חזרה")}</sw-button>
      </elec-dialog>`}}const da=e=>e.paid_before_moved?a`<div data-paid-moved>${v("warn",i("מאז שהחשבון הונפק השתנה מה ששולם על החשבון הקודם. הסכום הנכון הוא זה שבכרטיס התשלומים."))}</div>`:o;function ca(e){const t=e.slice(0,3).map($t).join(", ");return e.length>3?u("{a} ועוד {n}",{a:t,n:e.length-3}):t}const ha=()=>a`<p class="mut wide" style="margin:0" data-notes-hidden>${u("יש הערות. רק מי שמנהל את כל הבניינים של הלקוח רואה אותן.")}</p>`,dt=e=>e==="water"?"infra/water/customers":"energy/customers",ua={buildings:async()=>(await Ce()).buildings,floors:async e=>[...(await ze(e)).floors].sort((t,s)=>s.level-t.level).map(t=>({id:t.id,name:t.name,units:t.units.map(s=>({id:s.id,name:$t({...s,unit_id:s.id,floor_name:t.name}),free:s.state!=="occupied"}))})),preview:we,number:async e=>(await Mt(`${dt(e)}/next-number`)).customer_number,save:(e,t)=>Pt(dt(e),t)};function pa(e,t){const s=i("כשהמספר במונה לא השתנה כמה ימים ואז התעדכן בבת אחת"),r=i("הערה על ההשלמה"),n=!t.edit||t.busy;return a`<div class="card" data-card="catch-up"><div class="hd"><b class=${e==="energy"?"h3":o}>${i("חשבון עם השלמה של מונה")}</b></div>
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
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function ma(e,t){const s=i("הערה שייתכן שהחשבון גבוה מדי");return a`<div class="card" data-card="silent"><div class="hd"><b class=${e==="energy"?"h3":o}>${i("חשבון שמונה שמוחסר בו לא דיווח")}</b></div>
    <div class="mut" data-silent-always>${i("גם כשהקריאה הראשונה של המונה היא אחרי תחילת התקופה. חשבון כזה מחכה לעובד בכל מקרה.")}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${t.tell?"bill":"office"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"bill",label:i("מופיעה בחשבון של הלקוח"),attrs:{"data-silent-note":"bill"}},{value:"office",label:i("רק לצוות"),attrs:{"data-silent-note":"office"}}]}
        @change=${r=>r.detail.value==="bill"!==t.tell&&t.save(!t.tell)}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${i("כשההערה רק לצוות, גם תאריך הדיווח האחרון של המונה לא מופיע אצל הלקוח. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.")}</div>
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-silent-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function va(e,t){const s=i("כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון"),r=i("כשמונה נמדד רק בחלק מהתקופה"),{part:n}=t;return a`<div class="card" data-card="climb"><div class="hd"><b class=${e==="energy"?"h3":o}>${e==="energy"?i("חשבון חשמל שיוצא אוטומטית"):i("חשבון שיוצא אוטומטית")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${t.hold?"draft":"send"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"draft",label:i("להשאיר טיוטה לבדיקה"),attrs:{"data-climb":"draft"}},{value:"send",label:i("לשלוח כרגיל"),attrs:{"data-climb":"send"}}]}
        @change=${l=>t.save(l.detail.value==="draft")}></sw-chip-choice></div>
    ${n?a`<div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${r}</span>
      <sw-chip-choice label=${r} value=${n.hold?"draft":"send"} ?disabled=${!t.edit||t.busy}
        .options=${[{value:"draft",label:i("להשאיר טיוטה לבדיקה"),attrs:{"data-part":"draft"}},{value:"send",label:i("לשלוח כרגיל"),attrs:{"data-part":"send"}}]}
        @change=${l=>n.save(l.detail.value==="draft")}></sw-chip-choice></div>`:o}
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${i("הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.")}</div>
    ${t.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${e==="energy"?i("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):i("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}var hs=Object.defineProperty,_=(e,t,s,r)=>{for(var n=void 0,l=e.length-1,d;l>=0;l--)(d=e[l])&&(n=d(t,s,n)||n);return n&&hs(t,s,n),n};function ct(e,t){try{const s=localStorage.getItem(e);return s?JSON.parse(s):t}catch{return t}}function ht(e,t){try{localStorage.setItem(e,JSON.stringify(t))}catch{}}const us=6e4,fa=S`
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
`,$a=S`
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
`;class x extends R{constructor(t){super(),this.cfg=t,this.bubbleSkin=new ut(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.collapsed=[],this.building="",this.buildingMeta=null,this.toaster=new qe(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.compact=!1,this.onCompact=()=>this.compact=!!this.compactMq?.matches,this.tight=!1,this.onTight=()=>this.tight=!!this.tightMq?.matches,this.poller=new Bt(this),this.view=ct(t.viewKey,"table"),this.collapsed=ct(t.collapseKey,[]),this.access=t.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(t,s){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(t=>this.access=t),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.compactMq=globalThis.matchMedia?.("(max-width: 1365px)"),this.compactMq?.addEventListener("change",this.onCompact),this.onCompact(),this.tightMq=globalThis.matchMedia?.("(max-width: 1023px)"),this.tightMq?.addEventListener("change",this.onTight),this.onTight(),this.load(!0),this.poller.every("rows",us,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.compactMq?.removeEventListener("change",this.onCompact),this.tightMq?.removeEventListener("change",this.onTight),this.stopAccess?.(),super.disconnectedCallback()}async load(t,s=!1){t&&(this.phase="loading");try{const r=await this.fetchMeters(s);this.meters=r;const n=this.readBuildingFilter();this.buildingMeta=n,this.building=St(n,this.building||Et()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(t,r)}catch(r){(t||this.phase!=="ready")&&(this.error=Y(r),this.phase="error")}}get areaFilter(){return this.params.get("area")??""}setParams(t){const s=new URLSearchParams(this.params);for(const[n,l]of Object.entries(t))l?s.set(n,l):s.delete(n);const r={};s.forEach((n,l)=>r[l]=n),Lt(this.cfg.route,r)}setView(t){this.view=t,ht(this.cfg.viewKey,t)}toggleFloor(t){this.collapsed=this.collapsed.includes(t)?this.collapsed.filter(s=>s!==t):[...this.collapsed,t],ht(this.cfg.collapseKey,this.collapsed)}scoped(){const t=this.building;return t?this.meters.filter(s=>this.inBuilding(s,t)):this.meters}visible(){const t=this.q.trim().toLowerCase(),s=this.areaFilter;return this.scoped().filter(r=>(!s||this.inArea(r,s))&&(!t||this.matchesSearch(r,t)))}renderBuildings(){return this.buildingMeta?a`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${t=>this.building=t.detail.value}></sw-building-filter>`:o}onKey(t,s){(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.openMeter(s))}placeRows(){const t=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null},...this.morePlaces()];for(const s of this.areaTree()){const r=!this.collapsed.includes(s.floor_id);if(t.push({id:`floor:${s.floor_id}`,kind:"floor",name:s.name,depth:0,count:s.count,dot:null,open:r}),r)for(const n of s.areas)t.push({id:n.area_id,kind:"area",name:n.name,depth:1,count:n.count,dot:null})}return t}morePlaces(){return[]}moreRows(){return 0}extraAdd(){return o}renderBelow(){return o}renderTree(){const t=this.texts();return a`<sw-place-tree data-area-tree heading=${t.areas} foldLabel=${t.fold} unfoldLabel=${t.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${s=>this.setParams({area:s.detail==="all"?null:s.detail})}
      @place-toggle=${s=>this.toggleFloor(s.detail.slice(6))}></sw-place-tree>`}addButton(){return this.access.manage?a`${this.extraAdd()}<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:o}renderHead(){const t=this.texts(),s=this.areaTree();return a`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${t.search} aria-label=${t.search} .value=${this.q} @input=${r=>this.q=r.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${t.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${t.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${t.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${t.area} @change=${r=>this.setParams({area:r.target.value||null})}>
        <option value="" ?selected=${!this.areaFilter}>${t.allAreas}</option>
        ${this.morePlaces().map(r=>a`<option value=${r.id} ?selected=${r.id===this.areaFilter}>${r.name}</option>`)}${s.flatMap(r=>r.areas.map(n=>a`<option value=${n.area_id} ?selected=${n.area_id===this.areaFilter}>${n.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const t=this.params.get("meter")??"",s=t?this.renderCard(t):o;if(this.phase==="loading")return this.frame("loading",a`<div class="card">${Array.from({length:7},()=>this.skeletonRow(a`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const l=this.texts();return this.frame("error",a`<sw-state-panel state="error" heading=${l.loadError} hint=${this.error} actionLabel=${l.retry} @action=${()=>void this.load(!0,!0)}></sw-state-panel>`)}if(!this.meters.length&&!this.morePlaces().length)return this.frame("empty",a`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const r=this.visible(),n=!r.length&&!this.moreRows()?this.renderNoResults():a`${this.view==="cards"?this.renderCards(r):this.renderTable(r)}${this.renderRows(r)}`;return this.frame("ready",a`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:o}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${n}</div></div>
      ${this.renderBelow()}
      ${this.renderAdd()}${s}
    `)}}_([y({attribute:!1})],x.prototype,"segments");_([y({attribute:!1})],x.prototype,"params");_([p()],x.prototype,"meters");_([p()],x.prototype,"phase");_([p()],x.prototype,"error");_([p()],x.prototype,"q");_([p()],x.prototype,"view");_([p()],x.prototype,"collapsed");_([p()],x.prototype,"access");_([p()],x.prototype,"building");_([p()],x.prototype,"buildingMeta");_([p()],x.prototype,"narrow");_([p()],x.prototype,"compact");_([p()],x.prototype,"tight");export{ua as A,Vs as B,fa as C,$a as D,va as E,pa as F,ma as G,wt as H,Ls as I,ta as J,Ds as K,Rs as L,x as M,As as N,Us as O,la as P,js as Q,Ns as R,J as S,Qs as T,ss as U,rs as V,ns as W,as as X,is as Y,v as a,Js as b,Hs as c,Xs as d,Zs as e,ra as f,kt as g,aa as h,da as i,ia as j,sa as k,Ys as l,na as m,b as n,Fs as o,ls as p,oa as q,Ws as r,ea as s,Me as t,Gs as u,Is as v,Ks as w,cs as x,ca as y,ha as z};
