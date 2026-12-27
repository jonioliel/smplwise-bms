import{A as o,a as L,K as nt,n as M,E as v,b as a,f5 as n,q as N,o as p,z as H,c as K,eW as vt,fA as wt,hv as bt,e_ as $t,nz as W,J as gt,bm as yt,bQ as kt,md as xt,me as _t,am as Tt}from"./index-BEtvh26t.js";import"./sw-pager-QBDaWZ3y.js";import{f as Ct,c as zt,h as q,d as J,a as Ot}from"./elec-format-Cch3QHol.js";import{f as S,b as qt}from"./format-Eb6WLxLB.js";import{b as Pt}from"./day-key-CjpNVc6K.js";import{e as Mt}from"./every-page-BEFDLf7E.js";import{L as Bt}from"./long-lists-BJYsO1XU.js";import{F as Et}from"./page-fit-Dojw7Shs.js";import{l as St}from"./load-state-CwpdLCmt.js";import{B as ot,u as Lt,i as Dt,j as At,k as Rt,r as Nt,l as jt,m as Ft,n as Ut,o as It,q as Gt,t as Ht,v as Kt,x as Wt,y as Jt,E as Y,z as lt,A as Yt,C as Qt,D as Vt,p as dt}from"./electricity-billing-Cl9hFZhf.js";import{L as Xt,r as Zt,v as te}from"./load-state-logic-BQY85pC8.js";import{c as Q}from"./confirm-dialog-DtBHvZo8.js";import{N as ee,O as se,d as R,m as V,o as ae,P as ie,Q as re,p as ct,f as ne}from"./doors-DGZBF_-U.js";import{t as h}from"./customer-card-Cb6xuvVp.js";import{m as oe}from"./payments-words-4FDukgJJ.js";import{d as le,m as de}from"./routes-Dg1vkbzO.js";import{s as ce}from"./seen-DvYeH5rh.js";import{e as he}from"./styles-CDbVp8FM.js";import{b as pe,c as ue}from"./tenants-umKfRih7.js";import"./sw-chip-choice-RKfRGxg2.js";import"./sw-place-tree-Cl2TGElx.js";import{T as me}from"./toast-controller-BPX0Tkjm.js";const fe={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},ve=t=>fe[t]??o;var we=Object.defineProperty,be=Object.getOwnPropertyDescriptor,B=(t,e,s,i)=>{for(var r=i>1?void 0:i?be(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&we(e,s,r),r};class ht extends L{constructor(){super(...arguments),this.skin=new nt(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[he]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const pt={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},hs=t=>a`<span class="chip ${pt[t]}" data-bill-state=${t}>${ot[t]}</span>`,ps=t=>a`<span class="chip" data-tone=${ve(pt[t])} data-bill-state=${t}>${ot[t]}</span>`;function us(t,e,s,i){return a`<div class="card" data-elec-state=${t}>
    <div class="empty ${t==="error"?"err":""}" role=${t==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${e} size="28"></sw-icon></div>
      <h3>${s}</h3>
      ${i?a`<sw-button variant=${i.primary?"primary":"secondary"} @click=${i.run}>${i.label}</sw-button>`:o}
    </div>
  </div>`}function ms(t=6){return a`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${n("טוען")}>
    ${Array.from({length:t},()=>a`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const f=(t,e,s=t==="ok"?"✓":t==="info"?"i":"!")=>a`<div class="alert ${t}" role=${t==="err"?"alert":"status"}><span class="x" aria-hidden="true">${s}</span><div>${e}</div></div>`,fs=t=>a`<div class="alert err" role="alert" ${ce(t)}><span class="x" aria-hidden="true">!</span><div>${t}</div></div>`;let G="";const vs=t=>{G=t},ws=()=>{const t=G;return G="",t},T=t=>a`<span class="num">${t}</span>`;let C=class extends L{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1,this.row=!1}render(){return a`<sw-sheet solid ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};C.styles=M`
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
  `;B([v({type:Boolean,reflect:!0})],C.prototype,"open",2);B([v()],C.prototype,"heading",2);B([v({type:Boolean,reflect:!0})],C.prototype,"wide",2);B([v({type:Boolean})],C.prototype,"locked",2);B([v({type:Boolean,reflect:!0})],C.prototype,"row",2);C=B([N("elec-dialog")],C);var $e=Object.defineProperty,ge=Object.getOwnPropertyDescriptor,y=(t,e,s,i)=>{for(var r=i>1?void 0:i?ge(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&$e(e,s,r),r};const F=3,U=t=>a`${T(S(t.from))} - ${T(S(t.to))}`;let b=class extends ht{constructor(){super(...arguments),this.gaps=[],this.givenUp=[],this.actions=null,this.settles=!1,this.settled=!1,this.asked=null,this.reason="",this.touched=!1,this.busy=!1,this.page=1,this.error=""}async run(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await t();this.asked=null,e&&this.dispatchEvent(new CustomEvent("changed",{detail:e}))}catch(e){this.error=H(e)}finally{this.busy=!1}}}ask(t){[this.asked,this.reason,this.touched,this.error]=[t,"",!1,""]}render(){const t=this.error?f("err",this.error):o;return this.settled?a`${this.renderSettled()}${t}`:a`${this.renderGaps()}${this.asked?o:t}${this.renderDialog(t)}`}renderGaps(){const t=this.gaps.filter(e=>e.why==="before");return t.length<2?this.gaps.map(e=>this.renderGap(e)):a`${this.renderBefore(t)}${this.gaps.filter(e=>e.why!=="before").map(e=>this.renderGap(e))}`}renderBefore(t){const e=Math.ceil(t.length/F),s=Math.min(this.page,e),i=t.every((r,l)=>!l||Pt(t[l-1].to,1)===r.from);return a`<div data-gaps-before>${f("warn",a`<div>${t.length===1?n("תקופה אחת בלי חשבון. היא הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון."):n("{n} תקופות בלי חשבון. הן הסתיימו לפני שקבוצת המונים נוצרה, והמערכת לא תכין להן חשבון.",{n:t.length})}</div>
      ${t.slice((s-1)*F,s*F).map(r=>a`<div class="row" style="margin-block-start:0.7em"><span class="grow" data-billing-gap=${r.from}>${U(r)}</span>${this.keys(r)}</div>`)}
      ${e>1||i&&this.actions&&this.settles?a`<div class="row" style="margin-block-start:0.7em">
        ${i&&this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-gap-all ?disabled=${this.busy} @click=${()=>this.ask({from:t[0].from,to:t[t.length-1].to})}>${n("אין צורך בחשבון לכולן")}</sw-button>`:o}
        <span class="grow"></span><sw-pager .page=${s} .pages=${e} label=${n("תקופות בלי חשבון")} @page-change=${r=>this.page=r.detail.page}></sw-pager></div>`:o}`)}</div>`}words(t){const e={from:S(t.from),to:S(t.to)};if(t.cancelled)return n("הימים {from} - {to} בלי חשבון. בוטל חשבון שכלל ימים מהם.",e);switch(t.why){case"part":return n("הימים {from} - {to} בלי חשבון. הוכן חשבון רק לחלק מהתקופה, והמערכת לא תכין חשבון לשאר הימים.",e);case"ahead":return n("הימים {from} - {to} לא ייכנסו לחשבון אוטומטי, כי כבר הוכן חשבון לחלק מהתקופה. כשהתקופה תסתיים אפשר יהיה להכין להם טיוטה כאן.",e);case"before":return n("הימים {from} - {to} בלי חשבון. התקופה הסתיימה לפני שקבוצת המונים נוצרה, והמערכת לא תכין לה חשבון.",e);case"deleted":return n("הימים {from} - {to} בלי חשבון. הטיוטה שלהם נמחקה, והמערכת לא תכין טיוטה חדשה.",e);default:return n("פער בחשבונות: הימים {from} - {to} נמצאים בין חשבונות שהונפקו ואינם כלולים באף חשבון.",e)}}keys(t){if(!this.actions)return o;const e={from:t.from,to:t.to};return a`<sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.draft(e))}>${n("הכנת טיוטה לימים האלה")}</sw-button>
      ${this.settles?a`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${()=>this.ask(e)}>${n("אין צורך בחשבון")}</sw-button>`:o}`}renderGap(t){return f("warn",a`<span data-billing-gap=${t.from} ?data-cancelled=${t.cancelled}>${this.words(t)}</span>
      ${this.actions&&t.why!=="ahead"?a`<div class="row" style="margin-block-start:0.7em">${this.keys(t)}</div>`:o}`)}renderDialog(t){const e=!this.reason.trim(),s=this.asked;return a`<elec-dialog heading=${n("ימים בלי חשבון")} ?open=${s!==null} data-dialog="give-up" @close=${()=>this.asked=null}>
      ${s?a`<div>${n("הימים")} ${U(s)} ${n("יישארו בלי חשבון, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.")}</div>
            <div class="fld"><label for="gr">${n("למה אין צורך בחשבון")}</label>
              <textarea id="gr" data-reason maxlength="300" class=${e&&this.touched?"err":""} aria-required="true" placeholder=${n("חובה")} .value=${this.reason}
                @input=${i=>{this.reason=i.target.value,this.touched=!0}} @blur=${()=>this.touched=!0}></textarea>
              ${e&&this.touched?a`<div class="msg" role="alert" data-reason-error>${n("צריך לכתוב סיבה")}</div>`:o}</div>
            ${t}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||e||!s} @click=${()=>s&&void this.run(()=>this.actions.giveUp(s,this.reason.trim()))}>${n("סגירת האזהרה")}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${()=>this.asked=null}>${n("חזרה")}</sw-button>
    </elec-dialog>`}renderSettled(){return this.givenUp.length?a`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${n("ימים בלי חשבון")}</b></div>
      <div class="list">${this.givenUp.map(t=>a`<div class="li" data-given-up=${t.from}><div class="grow"><div class="t1">${U(t)}</div>
          <div class="t2">${t.reason}</div><div class="t2">${t.by?a`${t.by} · `:o}${T(S(t.at))}</div></div>
        ${this.actions&&this.settles?a`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.takeBack({from:t.from,to:t.to}))}>${n("החזרת האזהרה")}</sw-button>`:o}</div>`)}</div></div>`:o}};b.styles=[...ht.styles,M`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `];y([v({attribute:!1})],b.prototype,"gaps",2);y([v({attribute:!1})],b.prototype,"givenUp",2);y([v({attribute:!1})],b.prototype,"actions",2);y([v({type:Boolean})],b.prototype,"settles",2);y([v({type:Boolean})],b.prototype,"settled",2);y([p()],b.prototype,"asked",2);y([p()],b.prototype,"reason",2);y([p()],b.prototype,"touched",2);y([p()],b.prototype,"busy",2);y([p()],b.prototype,"page",2);y([p()],b.prototype,"error",2);b=y([N("bill-gaps")],b);const bs=t=>!!t?.revision,ut=300,$s=(t,e)=>!!t?.reason_required&&!e.trim();function gs(t,e,s){return t?.reason_required?a`<div class="fld"><label for="ir">${n("למה מנפיקים בכל זאת")}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${ut} aria-required="true" placeholder=${n("חובה, נשמר בהיסטוריה של החשבון")} .value=${e} @input=${i=>s(i.target.value)}></textarea></div>`:o}function mt(t,e,s){if(!t?.length)return o;const i=Wt(t,e,!!s);return a`<div data-also>${f("warn",a`${i.rows.map((r,l)=>{const d=t[l],u=d.needs==="this"?s?.id:d.bill?.id;return a`<div class="row" data-also-row=${d.needs}><span class="grow">${r}</span>${s&&d.bill&&u?a`<sw-button size="sm" data-correct-also ?disabled=${s.busy} @click=${()=>s.open({id:u,draft:d.correction_id})}>${Jt(d)}</sw-button>`:o}</div>`})}${i.more?a`<div class="mut">${i.more}</div>`:o}`)}</div>`}const ys=(t,e,s)=>t.also_unchecked?a`<div class="mut" data-also-unchecked>${Lt()}</div>`:mt(t.also,e,s);function ks(t){if(t.failed)return a`<div data-void-unchecked>${f("warn",Ht())}</div>`;const e=t.payments??[];return e.length?a`<div data-void-payment>${f("warn",a`${e.map(s=>a`<div>${Kt(s)}</div>`)}`)}</div>`:o}const X=t=>!!t.take_off||!!t.stood?.can_take_off,Z=(t,e)=>a`<sw-button size="sm" data-take-off @click=${()=>e.takeOff(t)}>${t.take_off?n("הורדה מהחשבון"):n("הורדה בכל זאת")}</sw-button>`;function xs(t,e,s,i){if(!t)return o;const r=t.payments??[],l=[t.billed,t.readings,r].filter(c=>c.length).length,d=l>2?1:l>1?Rt:void 0,u=Dt(r,d),w=At(t.billed,e,d&&t.readings.slice(0,d).some(X)?1:d),m=Nt(t.readings,e,d&&t.readings.slice(0,d).some(c=>c.kind==="level_down")?1:d),k=jt(t.small,e),D=t.small.filter(c=>c.kind!=="climbed"),A=Ft(t.small,e),j=Ut(t.removed,e),O=It(t.unbilled_hours,e);return a`${r.length?a`<div data-payments>${f("warn",a`${u.rows.map(c=>a`<div>${c}</div>`)}${u.more?a`<div class="mut">${u.more}</div>`:o}<div>${u.so}</div>`)}</div>`:o}${t.billed.length?a`<div data-same-days>${f("warn",a`<div>${w.lead}</div>
        ${w.rows.map(c=>a`<div data-same-days-row=${c.id}><b>${c.who}</b> · <span class="num">${c.number}</span> · ${c.days}${c.meters?a` · ${c.meters}`:o}</div>`)}
        ${w.more?a`<div class="mut">${w.more}</div>`:o}${w.ratio?a`<div>${w.ratio}</div>`:o}`)}</div>`:o}${t.readings.length?a`<div data-odd-readings>${f("warn",a`${m.rows.map((c,x)=>a`<div class="row" data-odd-row><span class="grow">${c}</span>${X(t.readings[x])?Z(t.readings[x],s):o}</div>`)}${m.more?a`<div class="mut">${m.more}</div>`:o}`)}</div>`:o}${t.removed.length?a`<div data-removed>${f("ok",a`${j.rows.map((c,x)=>a`<div class="row" data-removed-row><span class="grow">${c}</span>${ke(t.removed[x],s,i)}</div>`)}${j.more?a`<div class="mut">${j.more}</div>`:o}`)}</div>`:o}${A.rows.length?a`<div data-climbed>${f("warn",a`${A.rows.map(c=>a`<div>${c}</div>`)}${A.more?a`<div class="mut">${A.more}</div>`:o}`)}</div>`:o}${t.unbilled_hours.length?a`<div data-unbilled-hours>${f("warn",a`${O.rows.map(c=>a`<div>${c}</div>`)}${O.more?a`<div class="mut">${O.more}</div>`:o}${O.changes.rows.map((c,x)=>ye(c,O.changes.drafts[x],i))}${O.changes.more?a`<div class="mut">${O.changes.more}</div>`:o}`)}</div>`:o}${mt(t.also,e)}${k.rows.length?a`<div class="mut" data-small-steps>${k.rows.map((c,x)=>D[x].stood?.can_take_off?a`<div class="row" data-odd-row><span class="grow">${c}</span>${Z(D[x],s)}</div>`:a`<div>${c}</div>`)}${k.more?a`<div>${k.more}</div>`:o}</div>`:o}${t.unchecked_until?a`<div class="mut" data-unchecked>${Gt(t.unchecked_until)}</div>`:o}`}const ye=(t,e,s)=>a`<div class="row"><span class="grow" data-unbilled-change>${t}</span>${e?a`<sw-button size="sm" data-open-correction @click=${()=>s(e)}>${n("לטיוטת התיקון")}</sw-button>`:o}</div>`;function ke(t,e,s){if(!t.bill)return a`<sw-button size="sm" data-put-back @click=${()=>e.putBack(t)}>${n("החזרה")}</sw-button>`;const i=t.decided;return i?a`<sw-button size="sm" data-correct-there @click=${()=>s({id:i.id,draft:i.correction_id})}>${n("תיקון חשבון {no}",{no:i.number})}</sw-button>`:o}function _s(t,e){return t instanceof K&&t.code==="issue_needs_confirmation"?{...t.body.details,also:e?.also??[]}:null}const Ts=t=>{const e=String(t??"").length;return e>12?"2":e>9?"":o};class Cs extends vt{constructor(e,s){super(e,s),this.owner=e}hostConnected(){super.hostConnected(),this.off=wt(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:e,label:s,items:i,at:r,panel:l=""}){const d=bt(e,[...i]),u=i.find(D=>D.id===r),w=u&&!d.includes(u)?[...d,u]:d;if(!w.length)return o;const{variant:m,adaptive:k}=this.props($t(e));return a`<sw-tabs data-tab-row=${e} style="align-self:flex-start" .items=${w} .active=${r} .variant=${m} ?adaptive=${k} group-label=${s} panel=${l}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}const xe=()=>window.innerWidth>=1280?57:45,_e=250;class zs{constructor(e,s,i){this.host=e,this.ask=s,this.beside=i,this.st="loading",this.filter={state:"",q:"",month:"",customer_id:""},this.typed="",this.page=1,this.shown=null,this.whole=null,this.busy=!1,this.rows=0,this.turn=0,this.typing=0,this.lists=new Bt(e,()=>this.shown&&this.set({})),e.addController(this)}hostDisconnected(){window.clearTimeout(this.typing)}get pages(){return W(this.shown?.total??0,this.rows)}count(e){return Object.entries(this.whole?.counts??{}).reduce((i,[r,l])=>i+(e===void 0||r===e?l:0),0)}of(e){return e!==this.filter.customer_id&&(this.filter={state:"",q:"",month:"",customer_id:e},this.typed="",this.page=1),this.load()}async load(e=!1){window.clearTimeout(this.typing),this.typed.trim()!==this.filter.q&&(this.filter={...this.filter,q:this.typed.trim()},this.page=1);const s=++this.turn;e||(this.st="loading"),this.busy=!0,this.host.requestUpdate();const{filter:i}=this;let r=this.page===1?this.fits():this.rows;const l=d=>this.ask({...i,limit:d===1?r+1:r,offset:(d-1)*r});try{const d=i.q||i.month||i.customer_id&&i.state,[u,w]=await Promise.all([l(this.page),d?this.ask({customer_id:i.customer_id,limit:1,offset:0}):null]);let m=u,k=this.page;if(s===this.turn&&!m.items.length&&m.total&&(m=await l(k=W(m.total,r))),s!==this.turn)return;k===1&&m.total===r+1?r+=1:k===1&&(m={...m,items:m.items.slice(0,r)}),Object.assign(this,{shown:m,page:k,rows:r,whole:w??m,st:"ready"})}catch{if(s!==this.turn)return;this.st="error"}this.busy=!1,this.host.requestUpdate()}set(e){this.filter={...this.filter,...e},this.page=1,this.load(!0)}type(e){this.typed=e,window.clearTimeout(this.typing),this.typing=window.setTimeout(()=>this.set({}),_e)}go(e){this.page=e,this.load(!0)}all(){const e={...this.filter,q:this.typed.trim()};return Mt(s=>this.ask({...e,...s}))}fits(){return this.lists.paged?window.matchMedia(Et).matches?Math.min(100,Math.max(5,Math.floor((window.innerHeight-this.beside)/xe()))):25:200}}const Os=(t,e)=>t.filter.customer_id?a`<div class="row" data-bills-of=${t.filter.customer_id}><b>${e.of(t.whole?.items[0]?.customer.name??"")}</b><a class="btn ghost sm" href=${e.href}>${e.all}</a></div>`:o,qs=t=>t.pages>1?a`<sw-pager data-bill-pager style="align-self:flex-end" .page=${t.page} .pages=${t.pages} @page-change=${e=>t.go(e.detail.page)}></sw-pager>`:o,Te=["tariff_missing","vat_missing","formula_invalid","formula_negative","formula_negative_gap","tariff_kind_mixed","tariff_definition_invalid","tou_needs_interval_data","period_invalid"],Ce=t=>t==="needs_interval_data"?Y.tou_needs_interval_data:Te.includes(t)&&Y[t]||n("הייתה תקלה בהפקה."),ze=t=>t===1?n("בקבוצת מונים אחת החשבון לא הופק"):n("ב־{n} קבוצות מונים החשבון לא הופק",{n:t}),tt=t=>{const e=t.period.from===t.period.to?Ct(t.period.from):zt(t.period.from,t.period.to);return t.periods<2?e:t.periods===2?n("{days} ועוד תקופה אחת",{days:e}):n("{days} ועוד {n} תקופות",{days:e,n:t.periods-1})},Oe=t=>t===1?n("בקבוצת מונים אחת יש ימים בלי חשבון"):n("ב־{n} קבוצות מונים יש ימים בלי חשבון",{n:t});function qe(t){switch(t){case"part":return n("הוכן חשבון רק לחלק מהתקופה");case"before":return n("התקופה הסתיימה לפני שקבוצת המונים נוצרה");case"deleted":return n("הטיוטה נמחקה");case"cancelled":return n("החשבון בוטל");default:return n("הימים נמצאים בין חשבונות")}}const Pe=t=>t.next_try_at?n("ניסיון הבא: {at}",{at:qt(t.next_try_at)}):"";var Me=Object.defineProperty,Be=Object.getOwnPropertyDescriptor,E=(t,e,s,i)=>{for(var r=i>1?void 0:i?Be(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&Me(e,s,r),r};const et=5;let z=class extends L{constructor(){super(...arguments),this.read=()=>Promise.resolve({items:[],unbilled:[]}),this.account=()=>"",this.got=Xt,this.all=!1,this.allDays=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.got=await Zt(()=>this.read(),this.got)}row(t){const e=Pe(t);return a`<li data-not-made=${t.account_id}><span class="who"><a href=${this.account(t.account_id)}><bdi>${t.account_name}</bdi></a>
        <small>${t.customer_name?a`<bdi>${t.customer_name}</bdi> · `:o}${tt(t)}</small></span>
      <span class="why">${Ce(t.reason)}${e?a`<small>${e}</small>`:o}</span></li>`}day(t){return a`<li data-unbilled=${t.account_id}><span class="who"><a href=${this.account(t.account_id)}><bdi>${t.account_name}</bdi></a>
        <small>${t.customer_name?a`<bdi>${t.customer_name}</bdi> · `:o}${tt(t)}</small></span>
      <span class="why">${qe(t.why)}</span></li>`}renderDays(t){if(!t.length)return o;const e=this.allDays?t:t.slice(0,et);return a`<details data-days-not-billed><summary>${Oe(t.length)}</summary>
      <p>${n("המערכת לא תכין להם חשבון לבד. בדף של קבוצת המונים אפשר להכין טיוטה, או לציין שאין צורך בחשבון.")}</p>
      <ul>${e.map(s=>this.day(s))}</ul>
      ${t.length>e.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.allDays=!0}>${n("עוד {n}",{n:t.length-e.length})}</sw-button>`:o}</details>`}render(){const t=this.got;if(t.at==="failed"&&t.error instanceof K&&(t.error.status===403||t.error.status===404))return o;if(t.at==="failed")return a`<div class="failed">${St({retry:()=>this.load(),heading:n("לא ידוע אם יש חשבונות שלא הופקו"),error:t.error})}</div>`;const{items:e=[],unbilled:s=[]}=te(t)??{},i=this.renderDays(s);if(!e.length)return i;const r=this.all?e:e.slice(0,et);return a`<details data-bills-not-made><summary>${ze(e.length)}</summary>
      <p>${n("המערכת מנסה שוב לבד. אחרי שהסיבה תוקנה אפשר גם להפיק את החשבון בדף של קבוצת המונים.")}</p>
      <ul>${r.map(l=>this.row(l))}</ul>
      ${e.length>r.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${n("עוד {n}",{n:e.length-r.length})}</sw-button>`:o}</details>${i}`}};z.styles=M`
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
  `;E([v({attribute:!1})],z.prototype,"read",2);E([v({attribute:!1})],z.prototype,"account",2);E([p()],z.prototype,"got",2);E([p()],z.prototype,"all",2);E([p()],z.prototype,"allDays",2);z=E([N("bills-not-made")],z);function Ee(t){const e=lt(t);return!e||e.way==="none"?"":e.way==="refund"?n("לפי החשבון יש להחזיר {sum}. כדאי לסמן אחרי שהכסף הוחזר.",{sum:q(e.sum)}):n("לפי החשבון יש להשלים {sum}. כדאי לסמן אחרי שההשלמה שולמה.",{sum:q(e.sum)})}function Se(t,e){if(!t)return"";const s=lt(e);return s?.way==="add"?n("החשבון הקודם, על סך {paid}, כבר סומן כשולם, ולפי החשבון יש להשלים {sum}. אם הדייר שילם את מלוא הסכום של החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:q(t),sum:q(s.sum)}):n("החשבון הקודם, על סך {paid}, כבר סומן כשולם. אם הדייר שילם גם את החשבון הזה, כדאי לבדוק כמה להחזיר.",{paid:q(t)})}var Le=Object.defineProperty,De=Object.getOwnPropertyDescriptor,P=(t,e,s,i)=>{for(var r=i>1?void 0:i?De(e,s):e,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=(i?d(e,s,r):d(r))||r);return i&&r&&Le(e,s,r),r};const Ae=5,I=t=>{const e=new Date(t);return[e.getFullYear(),String(e.getMonth()+1).padStart(2,"0"),String(e.getDate()).padStart(2,"0")].join("-")};let _=class extends L{constructor(){super(...arguments),this.kind="electricity",this.reports=[],this.hiddenOnes=[],this.all=!1,this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){const t=r=>r.filter(l=>l.kind===this.kind),e=r=>(r instanceof K&&(r.status===403||r.status===404)||(this.error=h("הדיווחים של הדיירים לא נטענו.")),{items:[]});this.error="";const[s,i]=await Promise.all([ee().catch(e),se().catch(e)]);this.reports=t(s.items),this.hiddenOnes=t(i.items)}async answer(t,e){const s={number:t.number,name:ae(t.customer_name),sum:V(t.total),date:R(I(t.reported_at))};if(!(!(e?await Q({heading:h("התשלום התקבל?"),body:[h("חשבון {number} של {name}, {sum}, יסומן כשולם בתאריך {date}. הדייר יראה באפליקציה אישור תשלום.",s),Se(t.paid_total,t.difference)].filter(Boolean).join(" "),confirmLabel:h("סימון כשולם")}):await Q({heading:h("התשלום לא התקבל?"),body:h("חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.",s),confirmLabel:h("לא התקבל")}))||this.busy)){this.busy=t.bill_id,this.error="";try{e?await ie(t,I(t.reported_at)):await re(t),this.reports=this.reports.filter(r=>r.bill_id!==t.bill_id),this.dispatchEvent(new CustomEvent("resident-bills-changed")),await this.updateComplete,this.renderRoot.querySelector("#rh")?.focus()}catch(r){this.error=H(r)}finally{this.busy=""}}}row(t){const e=[t.means?oe(t.means):"",h("דווח ב־{date}",{date:R(I(t.reported_at))})].filter(Boolean),s=`${t.customer_name}, ${t.number}`;return a`<li data-report=${t.bill_id}><span class="tx"><b><bdi>${t.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${le({id:t.bill_id,utility:t.kind})}><bdi>${t.number}</bdi></a> · <span class="bit">${R(t.period.start)} - ${R(t.period.end)}</span></span>
      <small>${e.map((i,r)=>a`${r?" · ":""}<span class="bit">${i}</span>`)}</small></span>
      <span class="sum"><bdi>${V(t.total)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(t,!0)}>${h("התקבל")}</sw-button>
        <sw-button size="sm" data-not-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(t,!1)}>${h("לא התקבל")}</sw-button></span></li>`}notShown(){if(!this.hiddenOnes.length)return o;const t=this.hiddenOnes.reduce((e,s)=>e+s.bills,0);return a`<details data-hidden-bills><summary>${t===1?h("חשבון אחד לא מוצג לדייר"):h("{n} חשבונות לא מוצגים לדיירים",{n:t})}</summary>
      <p>${h("חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.")}</p>
      <ul>${this.hiddenOnes.map(e=>a`<li data-hidden-row><span class="tx"><b><bdi>${e.customer_name}</bdi></b> · ${h("לקוח {n}",{n:e.customer_number})}
        <small>${e.bills===1?h("חשבון אחד"):h("{n} חשבונות",{n:e.bills})} · ${e.reason==="no_place"?e.meters.length>1?h("למונים אין יחידה"):h("למונה אין יחידה"):h("המונה ביחידה שלא הייתה של הלקוח בימי החשבון")}</small></span>
        <span class="meters">${e.meters.map(s=>a`<a href=${de({id:s.id,utility:e.kind==="water"?"water":"power"})}><bdi>${s.name}</bdi></a>`)}</span></li>`)}</ul></details>`}render(){const t=this.all?this.reports:this.reports.slice(0,Ae);return a`${this.reports.length||this.error?a`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length===1?h("דייר אחד דיווח ששילם"):this.reports.length?h("דיווחי תשלום של דיירים: {n}",{n:this.reports.length}):h("דיווחי תשלום של דיירים")}</h3>
        ${this.error?a`<p class="bad" role="alert">${this.error}</p>`:o}
        ${t.length?a`<ul>${t.map(e=>this.row(e))}</ul>`:o}
        ${this.reports.length>t.length?a`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${h("עוד {n}",{n:this.reports.length-t.length})}</sw-button>`:o}
        ${this.error&&!this.reports.length?a`<sw-button class="more" size="sm" @click=${()=>void this.load()}>${h("לנסות שוב")}</sw-button>`:o}</section>`:o}
      ${this.notShown()}`}};_.styles=M`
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
  `;P([v()],_.prototype,"kind",2);P([p()],_.prototype,"reports",2);P([p()],_.prototype,"hiddenOnes",2);P([p()],_.prototype,"all",2);P([p()],_.prototype,"busy",2);P([p()],_.prototype,"error",2);_=P([N("resident-bills-desk")],_);const Re=400;class Ps{constructor(e,s,i){this.host=e,this.medium=s,this.calls=i,this.line=null,this.gone=null,this.amount="",this.reason="",this.after=null,this.error="",this.busy=!1,this.timer=0,this.asked=0,this.running=Promise.resolve(),e.addController(this)}hostDisconnected(){this.close()}get open(){return!!(this.line??this.gone)}takeOff(e){this.start(e,null,e.take_off??"")}putBack(e){this.start(null,e,"")}start(e,s,i){Object.assign(this,{line:e,gone:s,amount:i,reason:"",after:null,error:""}),this.host.requestUpdate(),this.look()}close(){window.clearTimeout(this.timer),this.asked++,Object.assign(this,{line:null,gone:null}),this.host.requestUpdate()}get change(){const{meter:e,at:s}=this.line??this.gone;return{meter_id:e.id,at:s,amount:this.gone?null:this.amount.trim(),reason:this.reason.trim()}}get wrong(){const e=Number(this.amount.trim()||NaN);return!this.gone&&!(e>0&&e<=Number(this.line?.amount))}look(){const e=++this.asked;this.after=null,!this.wrong&&(this.running=this.running.then(async()=>{if(e!==this.asked)return;const s=await this.calls.preview(this.change).catch(()=>null);e===this.asked&&(this.after=s,this.host.requestUpdate())}))}type(e){this.amount=e,this.asked++,this.after=null,this.error="",window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>this.look(),Re),this.host.requestUpdate()}async save(){if(!(this.busy||this.wrong||!this.reason.trim())){window.clearTimeout(this.timer),this.busy=!0,this.error="",this.host.requestUpdate();try{await this.running,await this.calls.save(this.change),this.close()}catch(e){this.error=this.calls.error(e)}finally{this.busy=!1,this.host.requestUpdate()}}}dialog(e){const s=Yt(this.medium),i=u=>this.medium==="energy"&&u?Ot(u):u??"",r=!!this.gone,l=this.line?.amount??"",d=(u,w)=>a`${T(u)} <span class="mut" aria-hidden="true">←</span> <b data-after>${w===void 0?a`<span class="mut">…</span>`:T(w)}</b>`;return a`<elec-dialog heading=${r?n("החזרת קפיצה לחשבון"):n("הורדת קפיצה מהחשבון")} row ?open=${this.open} data-dialog="jump" @close=${()=>this.close()}>
      ${this.open?a`<div>${r?n("הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.",{n:i(this.gone?.amount),unit:s,meter:this.gone?.meter.name??"",day:Qt(this.gone?.day??"")}):Vt(this.line,this.medium)}</div>
            ${r?o:a`<sw-field class="fld" label=${n("כמה להוריד")} unit=${s} hint=${this.line?.take_off?n("ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.",{n:i(l)}):n("אין הצעה, כי הכמות קרובה לצריכה הרגילה. אם נבדק שהיא שגויה, אפשר עד {n}.",{n:i(l)})}><input class="ltr ${this.wrong?"err":""}" aria-invalid=${this.wrong?"true":"false"} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${u=>this.type(u.target.value)} /></sw-field>`}
            <div class="fld"><label for="jr">${n("הסיבה")}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${ut} aria-required="true" placeholder=${n("חובה, נשמר בהיסטוריה של החשבון")} .value=${this.reason} @input=${u=>{this.reason=u.target.value,this.host.requestUpdate()}}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${n("צריכה ({unit})",{unit:s})}</dt><dd>${d(i(e.amount),this.after?i(this.after.amount):void 0)}</dd><dt>${n("סה״כ לתשלום")}</dt><dd>${d(J(e.total),this.after?J(this.after.total):void 0)}</dd></dl>
            ${r?o:a`<div data-jump-real>${n("צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.")}</div>`}
            <div class="mut">${this.line?.partly?n("חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה."):n("הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.")}</div>
            ${this.error?f("err",this.error):o}`:o}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||this.wrong||!this.reason.trim()} @click=${()=>void this.save()}>${r?n("החזרה לחשבון"):n("הורדה מהחשבון")}</sw-button>
      <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${n("חזרה")}</sw-button>
    </elec-dialog>`}}const Ne={name:n("שם"),address:n("כתובת"),phone:n("טלפון"),email:n("דוא״ל"),tax_id:n("ת.ז. / ח.פ.")},Ms=t=>t.filter(e=>e.staff_only).map(e=>a`<div data-staff-note>${f("info",a`<b>${n("רק לצוות, לא מופיע בחשבון של הלקוח:")}</b> ${e.text??e.text_he}`)}</div>`);function Bs(t){const e=t.changed_details??[],s=(i,r)=>r?i.field==="name"||i.field==="address"?r:T(r):a`<span class="mut">${n("ריק")}</span>`;return a`${t.account_customer?f("warn",a`<span data-account-customer>${n("הטיוטה על שם {customer}, וקבוצת המונים שייכת היום ל{now}. לחשבון על שם {now} מוחקים את הטיוטה ומכינים חדשה.",{customer:t.customer.name??"",now:t.account_customer.name})}</span>`):o}
    ${e.length?f("info",a`<b>${n("פרטי הלקוח השתנו מאז החשבון המקורי")}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${e.map(i=>a`<li data-field=${i.field}>${Ne[i.field]}: ${s(i,i.was)}, ${n("ועכשיו")} ${s(i,i.now)}</li>`)}</ul>`):o}`}const st={refund:n("להחזר"),add:n("להשלמה"),none:n("אין הפרש")},Es=n("החשבון הקודם סומן כשולם"),Ss=n("סה״כ החשבון"),ft=t=>t.way==="none"?st.none:a`${st[t.way]} ${T(q(t.sum))}`;function Ls(t,e,s){const i=s?dt(e):null;return i?a`<dd>${t}, <span data-paid-difference=${i.way}>${ft(i)}</span></dd>`:a`<dd>${t}</dd>${je(e)}`}function je(t){const e=dt(t);return e?a`<dt>${n("החשבון הקודם")}</dt><dd data-paid-before>${T(q(e.total))}, ${n("סומן כשולם")}</dd><dt>${n("ההפרש")}</dt><dd data-paid-difference=${e.way}>${ft(e)}</dd>`:o}function Ds(t){const e=Ee(t?.difference);return e?a`<div data-mark-difference>${e}</div>`:o}function As(t){const e=t.slice(0,3).map(ct).join(", ");return t.length>3?h("{a} ועוד {n}",{a:e,n:t.length-3}):e}const Rs=()=>a`<p class="mut wide" style="margin:0" data-notes-hidden>${h("יש הערות. רק מי שמנהל את כל הבניינים של הלקוח רואה אותן.")}</p>`,at=t=>t==="water"?"infra/water/customers":"energy/customers",Ns={buildings:async()=>(await ue()).buildings,floors:async t=>[...(await pe(t)).floors].sort((e,s)=>s.level-e.level).map(e=>({id:e.id,name:e.name,units:e.units.map(s=>({id:s.id,name:ct({...s,unit_id:s.id,floor_name:e.name}),free:s.state!=="occupied"}))})),preview:ne,number:async t=>(await yt(`${at(t)}/next-number`)).customer_number,save:(t,e)=>gt(at(t),e)};function js(t,e){const s=n("כשהמספר במונה לא השתנה כמה ימים ואז התעדכן בבת אחת"),i=n("הערה על ההשלמה"),r=!e.edit||e.busy;return a`<div class="card" data-card="catch-up"><div class="hd"><b class=${t==="energy"?"h3":o}>${n("חשבון עם השלמה של מונה")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${e.hold?"draft":"send"} ?disabled=${r}
        .options=${[{value:"send",label:n("לשלוח כרגיל"),attrs:{"data-catch-up":"send"}},{value:"draft",label:n("להשאיר טיוטה לבדיקה"),attrs:{"data-catch-up":"draft"}}]}
        @change=${l=>l.detail.value==="draft"!==e.hold&&e.save({hold:!e.hold})}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-always>${n("כמות שלא מתאימה לצריכה הרגילה, השלמה של ימים שלפני כניסת הלקוח, והשלמה שיש לצידה קפיצה נוספת, מחכות לעובד בכל מקרה.")}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${i}</span>
      <sw-chip-choice label=${i} value=${e.tell?"bill":"office"} ?disabled=${r}
        .options=${[{value:"bill",label:n("מופיעה בחשבון של הלקוח"),attrs:{"data-catch-up-note":"bill"}},{value:"office",label:n("רק לצוות"),attrs:{"data-catch-up-note":"office"}}]}
        @change=${l=>l.detail.value==="bill"!==e.tell&&e.save({tell:!e.tell})}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${n("הסכום לא משתנה, והצוות רואה את ההערה בכל מקרה. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.")}</div>
    ${e.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-catch-up-who>${t==="energy"?n("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):n("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function Fs(t,e){const s=n("הערה שייתכן שהחשבון גבוה מדי");return a`<div class="card" data-card="silent"><div class="hd"><b class=${t==="energy"?"h3":o}>${n("חשבון שמונה שמוחסר בו לא דיווח")}</b></div>
    <div class="mut" data-silent-always>${n("גם כשהקריאה הראשונה של המונה היא אחרי תחילת התקופה. חשבון כזה מחכה לעובד בכל מקרה.")}</div>
    <div class="fld" style="margin-block-start:var(--sw-s-3)"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${e.tell?"bill":"office"} ?disabled=${!e.edit||e.busy}
        .options=${[{value:"bill",label:n("מופיעה בחשבון של הלקוח"),attrs:{"data-silent-note":"bill"}},{value:"office",label:n("רק לצוות"),attrs:{"data-silent-note":"office"}}]}
        @change=${i=>i.detail.value==="bill"!==e.tell&&e.save(!e.tell)}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${n("כשההערה רק לצוות, גם תאריך הדיווח האחרון של המונה לא מופיע אצל הלקוח. הבחירה חלה על חשבונות שיונפקו מעכשיו, וכל שינוי נרשם ביומן.")}</div>
    ${e.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-silent-who>${t==="energy"?n("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):n("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}function Us(t,e){const s=n("כשמונה עלה בבת אחת וגם ירד, והעלייה היא יותר מעשירית מהחשבון");return a`<div class="card" data-card="climb"><div class="hd"><b class=${t==="energy"?"h3":o}>${t==="energy"?n("חשבון חשמל שיוצא אוטומטית"):n("חשבון שיוצא אוטומטית")}</b></div>
    <div class="fld"><span class="lbl">${s}</span>
      <sw-chip-choice label=${s} value=${e.hold?"draft":"send"} ?disabled=${!e.edit||e.busy}
        .options=${[{value:"draft",label:n("להשאיר טיוטה לבדיקה"),attrs:{"data-climb":"draft"}},{value:"send",label:n("לשלוח כרגיל"),attrs:{"data-climb":"send"}}]}
        @change=${i=>e.save(i.detail.value==="draft")}></sw-chip-choice></div>
    <div class="mut" style="margin-block-start:var(--sw-s-2)">${n("הסכום לא משתנה, והמשרד רואה את האזהרה בשני המקרים. כל שינוי כאן נרשם ביומן.")}</div>
    ${e.edit?o:a`<div class="mut" style="margin-block-start:var(--sw-s-2)" data-climb-who>${t==="energy"?n("שינוי ההגדרה זמין למי שמנהל את תעריפי החשמל."):n("שינוי ההגדרה זמין למי שמנהל את תעריפי המים.")}</div>`}</div>`}var Fe=Object.defineProperty,$=(t,e,s,i)=>{for(var r=void 0,l=t.length-1,d;l>=0;l--)(d=t[l])&&(r=d(e,s,r)||r);return r&&Fe(e,s,r),r};function it(t,e){try{const s=localStorage.getItem(t);return s?JSON.parse(s):e}catch{return e}}function rt(t,e){try{localStorage.setItem(t,JSON.stringify(e))}catch{}}const Ue=6e4,Is=M`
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
`,Gs=M`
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
`;class g extends L{constructor(e){super(),this.cfg=e,this.bubbleSkin=new nt(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.collapsed=[],this.building="",this.buildingMeta=null,this.toaster=new me(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.compact=!1,this.onCompact=()=>this.compact=!!this.compactMq?.matches,this.tight=!1,this.onTight=()=>this.tight=!!this.tightMq?.matches,this.poller=new kt(this),this.view=it(e.viewKey,"table"),this.collapsed=it(e.collapseKey,[]),this.access=e.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(e,s){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(e=>this.access=e),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.compactMq=globalThis.matchMedia?.("(max-width: 1365px)"),this.compactMq?.addEventListener("change",this.onCompact),this.onCompact(),this.tightMq=globalThis.matchMedia?.("(max-width: 1023px)"),this.tightMq?.addEventListener("change",this.onTight),this.onTight(),this.load(!0),this.poller.every("rows",Ue,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.compactMq?.removeEventListener("change",this.onCompact),this.tightMq?.removeEventListener("change",this.onTight),this.stopAccess?.(),super.disconnectedCallback()}async load(e,s=!1){e&&(this.phase="loading");try{const i=await this.fetchMeters(s);this.meters=i;const r=this.readBuildingFilter();this.buildingMeta=r,this.building=xt(r,this.building||_t()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(e,i)}catch(i){(e||this.phase!=="ready")&&(this.error=H(i),this.phase="error")}}get areaFilter(){return this.params.get("area")??""}setParams(e){const s=new URLSearchParams(this.params);for(const[r,l]of Object.entries(e))l?s.set(r,l):s.delete(r);const i={};s.forEach((r,l)=>i[l]=r),Tt(this.cfg.route,i)}setView(e){this.view=e,rt(this.cfg.viewKey,e)}toggleFloor(e){this.collapsed=this.collapsed.includes(e)?this.collapsed.filter(s=>s!==e):[...this.collapsed,e],rt(this.cfg.collapseKey,this.collapsed)}scoped(){const e=this.building;return e?this.meters.filter(s=>this.inBuilding(s,e)):this.meters}visible(){const e=this.q.trim().toLowerCase(),s=this.areaFilter;return this.scoped().filter(i=>(!s||this.inArea(i,s))&&(!e||this.matchesSearch(i,e)))}renderBuildings(){return this.buildingMeta?a`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${e=>this.building=e.detail.value}></sw-building-filter>`:o}onKey(e,s){(e.key==="Enter"||e.key===" ")&&(e.preventDefault(),this.openMeter(s))}placeRows(){const e=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null},...this.morePlaces()];for(const s of this.areaTree()){const i=!this.collapsed.includes(s.floor_id);if(e.push({id:`floor:${s.floor_id}`,kind:"floor",name:s.name,depth:0,count:s.count,dot:null,open:i}),i)for(const r of s.areas)e.push({id:r.area_id,kind:"area",name:r.name,depth:1,count:r.count,dot:null})}return e}morePlaces(){return[]}moreRows(){return 0}extraAdd(){return o}renderBelow(){return o}renderTree(){const e=this.texts();return a`<sw-place-tree data-area-tree heading=${e.areas} foldLabel=${e.fold} unfoldLabel=${e.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${s=>this.setParams({area:s.detail==="all"?null:s.detail})}
      @place-toggle=${s=>this.toggleFloor(s.detail.slice(6))}></sw-place-tree>`}addButton(){return this.access.manage?a`${this.extraAdd()}<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:o}renderHead(){const e=this.texts(),s=this.areaTree();return a`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${e.search} aria-label=${e.search} .value=${this.q} @input=${i=>this.q=i.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${e.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${e.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${e.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${e.area} @change=${i=>this.setParams({area:i.target.value||null})}>
        <option value="" ?selected=${!this.areaFilter}>${e.allAreas}</option>
        ${this.morePlaces().map(i=>a`<option value=${i.id} ?selected=${i.id===this.areaFilter}>${i.name}</option>`)}${s.flatMap(i=>i.areas.map(r=>a`<option value=${r.area_id} ?selected=${r.area_id===this.areaFilter}>${r.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const e=this.params.get("meter")??"",s=e?this.renderCard(e):o;if(this.phase==="loading")return this.frame("loading",a`<div class="card">${Array.from({length:7},()=>this.skeletonRow(a`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const l=this.texts();return this.frame("error",a`<sw-state-panel state="error" heading=${l.loadError} hint=${this.error} actionLabel=${l.retry} @action=${()=>void this.load(!0,!0)}></sw-state-panel>`)}if(!this.meters.length&&!this.morePlaces().length)return this.frame("empty",a`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const i=this.visible(),r=!i.length&&!this.moreRows()?this.renderNoResults():a`${this.view==="cards"?this.renderCards(i):this.renderTable(i)}${this.renderRows(i)}`;return this.frame("ready",a`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?a`<div class="notice" role="status" data-notice>${this.notice}</div>`:o}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${r}</div></div>
      ${this.renderBelow()}
      ${this.renderAdd()}${s}
    `)}}$([v({attribute:!1})],g.prototype,"segments");$([v({attribute:!1})],g.prototype,"params");$([p()],g.prototype,"meters");$([p()],g.prototype,"phase");$([p()],g.prototype,"error");$([p()],g.prototype,"q");$([p()],g.prototype,"view");$([p()],g.prototype,"collapsed");$([p()],g.prototype,"access");$([p()],g.prototype,"building");$([p()],g.prototype,"buildingMeta");$([p()],g.prototype,"narrow");$([p()],g.prototype,"compact");$([p()],g.prototype,"tight");export{js as A,zs as B,Fs as C,T as D,ht as E,hs as F,ps as G,us as H,ms as I,Ps as J,ws as K,vs as L,g as M,fs as N,Cs as T,f as a,_s as b,ys as c,Os as d,qs as e,Ss as f,ft as g,Bs as h,bs as i,Ls as j,xs as k,Ts as l,Es as m,$s as n,Ds as o,je as p,As as q,gs as r,Ms as s,ve as t,Rs as u,ks as v,Ns as w,Is as x,Gs as y,Us as z};
