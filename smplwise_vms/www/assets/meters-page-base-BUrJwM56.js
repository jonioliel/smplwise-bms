import{A as l,a as q,K as X,n as z,E as f,b as n,f4 as r,q as j,o as u,z as N,c as Y,eV as he,hq as ue,ho as me,eZ as pe,J as fe,bl as we,bP as be,m2 as ve,m3 as $e,am as ge}from"./index-48_l-fRi.js";import{f as O}from"./format-Eb6WLxLB.js";import{c as U}from"./confirm-dialog-BwLs60HO.js";import{G as ye,H as ke,d as M,m as F,o as xe,I as _e,J as Se,p as Z,e as Te}from"./doors-D_SDvIpR.js";import{t as c,b as Ce,m as Oe}from"./routes-CewYo9Dz.js";import{m as ze}from"./payments-words-Bjmf5I8X.js";import{w as Me,d as P,M as qe,e as I,a as Ee}from"./elec-format-CPuPrMrj.js";import{B as Q}from"./electricity-billing-BDLrTNTu.js";import{e as Be}from"./styles-CmA_4F04.js";import{b as Le,c as Pe}from"./tenants-crWmd3Fy.js";import"./sw-place-tree-DqyiPf8U.js";import{T as Ae}from"./toast-controller-BPX0Tkjm.js";const Re={"c-ok":"ok","c-warn":"warn","c-err":"bad","c-acc":"info"},je=e=>Re[e]??l;var Ne=Object.defineProperty,De=Object.getOwnPropertyDescriptor,C=(e,t,s,a)=>{for(var i=a>1?void 0:a?De(t,s):t,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(t,s,i):d(i))||i);return a&&i&&Ne(t,s,i),i};class ee extends q{constructor(){super(...arguments),this.skin=new X(this),this.mq=window.matchMedia("(max-width: 767px)"),this.onMq=()=>this.requestUpdate()}static{this.styles=[Be]}get phone(){return this.mq.matches}connectedCallback(){super.connectedCallback(),this.mq.addEventListener("change",this.onMq)}disconnectedCallback(){super.disconnectedCallback(),this.mq.removeEventListener("change",this.onMq)}}const te={draft:"c-mut",issued:"c-acc",sent:"c-warn",paid:"c-ok",void:"c-err"},vt=e=>n`<span class="chip ${te[e]}" data-bill-state=${e}>${Q[e]}</span>`,$t=e=>n`<span class="chip" data-tone=${je(te[e])} data-bill-state=${e}>${Q[e]}</span>`;function gt(e,t,s,a){return n`<div class="card" data-elec-state=${e}>
    <div class="empty ${e==="error"?"err":""}" role=${e==="error"?"alert":"status"}>
      <div class="ic"><sw-icon .name=${t} size="28"></sw-icon></div>
      <h3>${s}</h3>
      ${a?n`<sw-button variant=${a.primary?"primary":"secondary"} @click=${a.run}>${a.label}</sw-button>`:l}
    </div>
  </div>`}function yt(e=6){return n`<div class="card" data-elec-state="loading" aria-busy="true" aria-label=${r("טוען")}>
    ${Array.from({length:e},()=>n`<div class="row" style="padding:10px 0"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}
  </div>`}const g=(e,t,s=e==="ok"?"✓":e==="info"?"i":"!")=>n`<div class="alert ${e}" role=${e==="err"?"alert":"status"}><span class="x" aria-hidden="true">${s}</span><div>${t}</div></div>`;let A="";const kt=e=>{A=e},xt=()=>{const e=A;return A="",e},T=e=>n`<span class="num">${e}</span>`;let y=class extends q{constructor(){super(...arguments),this.open=!1,this.heading="",this.wide=!1,this.locked=!1,this.row=!1}render(){return n`<sw-sheet solid ?open=${this.open} .heading=${this.heading} ?narrow=${!this.wide} ?wide=${this.wide} ?locked=${this.locked} @close=${()=>this.open=!1}>
      <div class="body"><slot></slot></div>
      <div class="act" slot="footer"><slot name="actions"></slot></div>
    </sw-sheet>`}};y.styles=z`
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
  `;C([f({type:Boolean,reflect:!0})],y.prototype,"open",2);C([f()],y.prototype,"heading",2);C([f({type:Boolean,reflect:!0})],y.prototype,"wide",2);C([f({type:Boolean})],y.prototype,"locked",2);C([f({type:Boolean,reflect:!0})],y.prototype,"row",2);y=C([j("elec-dialog")],y);var Ue=Object.defineProperty,Fe=Object.getOwnPropertyDescriptor,v=(e,t,s,a)=>{for(var i=a>1?void 0:a?Fe(t,s):t,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(t,s,i):d(i))||i);return a&&i&&Ue(t,s,i),i};const H=e=>n`${T(O(e.from))} - ${T(O(e.to))}`;let p=class extends ee{constructor(){super(...arguments),this.gaps=[],this.givenUp=[],this.actions=null,this.settles=!1,this.settled=!1,this.asked=null,this.reason="",this.touched=!1,this.busy=!1,this.error=""}async run(e){if(!this.busy){this.busy=!0,this.error="";try{const t=await e();this.asked=null,t&&this.dispatchEvent(new CustomEvent("changed",{detail:t}))}catch(t){this.error=N(t)}finally{this.busy=!1}}}ask(e){[this.asked,this.reason,this.touched,this.error]=[e,"",!1,""]}render(){const e=this.error?g("err",this.error):l;return this.settled?n`${this.renderSettled()}${e}`:n`${this.gaps.map(t=>this.renderGap(t))}${this.asked?l:e}${this.renderDialog(e)}`}renderGap(e){const t={from:O(e.from),to:O(e.to)};return g("warn",n`<span data-billing-gap=${e.from} ?data-cancelled=${e.cancelled}>${e.cancelled?r("הימים {from} - {to} בלי חיוב. בוטל חיוב שכלל ימים מהם.",t):r("פער בחיובים: הימים {from} - {to} נמצאים בין חיובים שהונפקו ואינם כלולים באף חיוב.",t)}</span>
      ${this.actions?n`<div class="row" style="margin-block-start:0.7em">
            <sw-button size="sm" data-gap-draft ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.draft({from:e.from,to:e.to}))}>${r("הכנת טיוטה לימים האלה")}</sw-button>
            ${this.settles?n`<sw-button size="sm" variant="ghost" data-gap-give-up ?disabled=${this.busy} @click=${()=>this.ask({from:e.from,to:e.to})}>${r("אין צורך בחיוב")}</sw-button>`:l}
          </div>`:l}`)}renderDialog(e){const t=!this.reason.trim(),s=this.asked;return n`<elec-dialog heading=${r("ימים בלי חיוב")} ?open=${s!==null} data-dialog="give-up" @close=${()=>this.asked=null}>
      ${s?n`<div>${r("הימים")} ${H(s)} ${r("יישארו בלי חיוב, והאזהרה תיסגר. אפשר להחזיר אותה בכל זמן.")}</div>
            <div class="fld"><label for="gr">${r("למה אין צורך בחיוב")}</label>
              <textarea id="gr" data-reason maxlength="300" class=${t&&this.touched?"err":""} aria-required="true" placeholder=${r("חובה")} .value=${this.reason}
                @input=${a=>{this.reason=a.target.value,this.touched=!0}} @blur=${()=>this.touched=!0}></textarea>
              ${t&&this.touched?n`<div class="msg" role="alert" data-reason-error>${r("צריך לכתוב סיבה")}</div>`:l}</div>
            ${e}`:l}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||t||!s} @click=${()=>s&&void this.run(()=>this.actions.giveUp(s,this.reason.trim()))}>${r("סגירת האזהרה")}</sw-button>
      <sw-button slot="actions" ?disabled=${this.busy} @click=${()=>this.asked=null}>${r("חזרה")}</sw-button>
    </elec-dialog>`}renderSettled(){return this.givenUp.length?n`<div class="card" data-card="given-up"><div class="hd"><b class="h3">${r("ימים בלי חיוב")}</b></div>
      <div class="list">${this.givenUp.map(e=>n`<div class="li" data-given-up=${e.from}><div class="grow"><div class="t1">${H(e)}</div>
          <div class="t2">${e.reason}</div><div class="t2">${e.by?n`${e.by} · `:l}${T(O(e.at))}</div></div>
        ${this.actions&&this.settles?n`<sw-button size="sm" variant="ghost" data-take-back ?disabled=${this.busy} @click=${()=>void this.run(()=>this.actions.takeBack({from:e.from,to:e.to}))}>${r("החזרת האזהרה")}</sw-button>`:l}</div>`)}</div></div>`:l}};p.styles=[...ee.styles,z`
      :host {
        display: contents; /* its alerts and its card stand in the column of the page */
      }
    `];v([f({attribute:!1})],p.prototype,"gaps",2);v([f({attribute:!1})],p.prototype,"givenUp",2);v([f({attribute:!1})],p.prototype,"actions",2);v([f({type:Boolean})],p.prototype,"settles",2);v([f({type:Boolean})],p.prototype,"settled",2);v([u()],p.prototype,"asked",2);v([u()],p.prototype,"reason",2);v([u()],p.prototype,"touched",2);v([u()],p.prototype,"busy",2);v([u()],p.prototype,"error",2);p=v([j("bill-gaps")],p);const Ie=4,se=3,He=2,Ge=2,_=e=>String(Number(e.slice(8,10))),S=e=>qe[Number(e.slice(5,7))-1],G=e=>e.customer.name||e.account_name,K=e=>[...new Set(e)];function R(e){if(e.from.slice(0,4)!==e.to.slice(0,4))return{text:P(e.from,e.to),at:r("ב־{days}",{days:P(e.from,e.to)})};if(e.from.slice(0,7)!==e.to.slice(0,7)){const s={a:_(e.from),ma:S(e.from),b:_(e.to),mb:S(e.to)};return{text:r("{a} ב{ma} עד {b} ב{mb}",s),at:r("מ־{a} ב{ma} עד {b} ב{mb}",s)}}const t=e.from===e.to?r("{a} ב{m}",{a:_(e.from),m:S(e.from)}):r("{a} עד {b} ב{m}",{a:_(e.from),b:_(e.to),m:S(e.from)});return{text:t,at:r("ב־{days}",{days:t})}}function Ke(e,t,s=Ie){const a=K(e.flatMap(o=>o.meters.map(d=>d.name))),i=e.some(o=>o.multiplied)?t==="energy"?r("הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה. אפשר להעביר את היחס להגדרות המונה."):r("הנוסחה מכפילה את המונה, ולכן אי אפשר לדעת אם זה חלק מהצריכה או כולה."):"";if(e.length===1&&a.length===1){const o=e[0];return{lead:r("המונה {meter} כבר חויב {at} אצל {who}, חשבון {no}.",{meter:a[0],at:R(o).at,who:G(o),no:o.number??""}),rows:[],more:"",ratio:i}}return{lead:a.length===1?r("המונה {meter} כבר חויב בימים האלה ב־{n} חשבונות אחרים:",{meter:a[0],n:K(e.map(o=>o.bill_id)).length}):r("הימים האלה כבר חויבו בחשבונות אחרים:"),rows:e.slice(0,s).map(o=>({id:`${o.bill_id}:${o.from}`,who:G(o),number:o.number??"",days:R(o).text,meters:a.length===1?"":o.meters.map(d=>d.name).join(", ")})),more:e.length>s?r("ועוד {n}",{n:e.length-s}):"",ratio:i}}const E=e=>r("{a} ב{m}",{a:_(e),m:S(e)}),ae=(e,t)=>({meter:e.meter.name,day:E(e.day),n:e.amount??"",unit:t,count:e.count,days:R({from:e.day,to:e.last_day}).text}),re=(e,t)=>{const s=Math.round((e.pace??0)/1e3).toLocaleString("en-US");return t==="energy"?r("{n} קילוואט",{n:s}):r("{n} ליטר לשעה",{n:s})},ie=(e,t)=>e.subtracted&&e.kind!=="low_limit"?`${t} ${r("המונה הזה מוחסר בחשבון.")}`:t;function ne(e,t,s){const a=ae(e,t);return e.kind==="low_limit"?r("המגבלה של המונה {meter} כנראה נמוכה מדי: הוא מודד {pace}, הרבה מעליה. אם הצריכה נכונה, כדאי לתקן את המגבלה בהגדרות המונה.",{...a,pace:re(e,s)}):e.kind==="reset"?r("המונה {meter} התחיל מחדש ב־{day}. בקריאה הראשונה אחרי האיפוס נספרו {n} {unit}.",a):e.count>1&&e.amount!==null&&e.kind==="jump"?r("המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול. הקפיצות נספרו בחשבון.",a):e.count>1&&e.kind==="uncounted"?r("המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול. הקפיצות לא נספרו בחשבון.",a):e.kind==="level_down"?e.count>1?r("המונה {meter} ירד {count} פעמים ({days}), {n} {unit} בסך הכול. אם המספרים שלפני כן היו שגויים, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.",a):r("המונה {meter} ירד ב־{day} ב־{n} {unit}. אם המספר שלפני כן היה שגוי, נספרו בו עד {n} {unit} יותר ממה שהוא מדד. אם לא, חסר חלק ממה שהוא מדד.",a):e.kind==="uncounted"?r("המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה לא נספרה בחשבון.",a):e.count>1&&e.kind==="maybe_reset"?r("המונה {meter} הראה {count} פעמים מספר נמוך וחזר לרמה שלו ({days}). אם הוא התאפס אז, חסרים עד {n} {unit} ממה שהוא מדד.",a):e.count>1&&e.kind==="overcounted"?r("המונה {meter} הראה {count} פעמים מספרים שגויים וחזר לרמה שלו ({days}). נספרו בו עד {n} {unit} יותר ממה שהוא מדד.",a):e.kind==="maybe_reset"?r("המונה {meter} הראה ב־{day} מספר נמוך וחזר לרמה שלו. אם הוא התאפס אז, חסרים {n} {unit} ממה שהוא מדד.",a):e.kind==="overcounted"?r("המונה {meter} הראה מספרים שגויים וחזר לרמה שלו ב־{day}. נספרו בו עד {n} {unit} יותר ממה שהוא מדד.",a):e.kind==="offset"?e.count>1?r("המונה {meter} קפץ ב־{day} {count} פעמים, {n} {unit} בסך הכול, ואחרי סוף התקופה חזר לרמה שלו. הקפיצות מקוזזות בחשבון הבא, ולכן אי אפשר להוריד אותן כאן.",a):r("המונה {meter} קפץ ב־{day} ב־{n} {unit}, ואחרי סוף התקופה חזר לרמה שלו. הקפיצה מקוזזת בחשבון הבא, ולכן אי אפשר להוריד אותה כאן.",a):e.kind==="taken_twice"?e.count>1?r("המונה {meter} חזר לרמה שלו {count} פעמים ({days}), וקפיצות שכבר הורדו בחשבון קודם קוזזו שוב. חסרים {n} {unit} ממה שהוא מדד. תיקון של החשבון הקודם מחזיר אותם.",a):r("המונה {meter} חזר לרמה שלו ב־{day}, וקפיצה שכבר הורדה בחשבון קודם קוזזה שוב. חסרים {n} {unit} ממה שהוא מדד. תיקון של החשבון הקודם מחזיר אותם.",a):e.kind==="jump"?e.amount===null?r("המונה {meter} קפץ ב־{day}. הקפיצה נספרה בחשבון.",a):r("המונה {meter} קפץ ב־{day} ב־{n} {unit}. הקפיצה נספרה בחשבון.",a):e.amount===null?r("המונה {meter} שלח ב־{day} קריאה נמוכה מהקודמת. היא עוד לא נספרה.",a):r("המונה {meter} שלח ב־{day} קריאה שגבוהה מהקודמת ב־{n} {unit}. היא עוד לא נספרה.",a)}const Je=e=>r("הימים עד {date} לא נבדקו לקריאות חריגות, כי הקריאות כבר נמחקו.",{date:E(e)});function We(e,t,s){const a=ae(e,t);return e.kind==="low_limit"?r("המונה {meter} מודד {pace}, הרבה מעל המגבלה שלו. זה כבר אושר בחשבון קודם.",{...a,pace:re(e,s)}):e.kind!=="jump"?ne(e,t,s):e.count>1?r("המונה {meter} עלה מהר מהמגבלה שלו {count} פעמים, {n} {unit} בסך הכול. הכול נספר בחשבון, ואין צורך באישור.",a):r("המונה {meter} עלה מהר מהמגבלה שלו ב־{day}, {n} {unit}. זה נספר בחשבון, ואין צורך באישור.",a)}const D=(e,t,s)=>({rows:e.slice(0,t).map(s),more:e.length>t?r("ועוד {n}",{n:e.length-t}):""}),B=e=>e==="energy"?r("קוט״ש"):r("מ״ק"),oe=(e,t)=>ie(e,ne(e,B(t),t)),Ve=(e,t,s=se)=>D(e,s,a=>oe(a,t)),Xe=(e,t)=>D(e,se,s=>{const a={n:s.amount,unit:B(t),jump:s.jump,meter:s.meter.name,day:E(s.day),no:s.bill??""};return s.bill?r("בחשבון {no} הורדה קפיצה של המונה {meter} ב־{day}. מהחשבון הזה יורד החלק שלו, {n} {unit}.",a):r("הורדו {n} {unit}: קפיצה של {jump} במונה {meter} ב־{day}.",a)}),Ye=e=>Me(e.from,e.to)?S(e.to):P(e.from,e.to);function _t(e){switch(e.waits_for){case"billed_days":return r("מחכה לאישור: המונה כבר חויב בימים האלה בחשבון אחר");case"meter_limit":return r("מחכה לאישור: המגבלה של אחד המונים כנראה נמוכה מדי");case"previous_bill":return e.waits_for_period?r("מחכה להנפקת החשבון של {period}",{period:Ye(e.waits_for_period)}):r("מחכה להנפקת החשבון הקודם");default:return r("מחכה לאישור: בתקופה יש קריאה חריגה של מונה")}}const Ze=(e,t)=>D(e,He,s=>ie(s,We(s,B(t),t))),St=e=>!!e?.revision,le=300,Tt=(e,t)=>!!e?.reason_required&&!t.trim();function Ct(e,t,s){return e?.reason_required?n`<div class="fld"><label for="ir">${r("למה מנפיקים בכל זאת")}</label>
    <textarea id="ir" data-issue-reason rows="2" maxlength=${le} aria-required="true" placeholder=${r("חובה, נשמר בהיסטוריה של החשבון")} .value=${t} @input=${a=>s(a.target.value)}></textarea></div>`:l}function Ot(e,t,s){if(!e)return l;const a=e.billed.length&&e.readings.length?Ge:void 0,i=Ke(e.billed,t,a&&e.readings.slice(0,a).some(h=>h.take_off)?1:a),o=Ve(e.readings,t,a&&e.readings.slice(0,a).some(h=>h.kind==="level_down")?1:a),d=Ze(e.small,t),m=Xe(e.removed,t);return n`${e.billed.length?n`<div data-same-days>${g("warn",n`<div>${i.lead}</div>
        ${i.rows.map(h=>n`<div data-same-days-row=${h.id}><b>${h.who}</b> · <span class="num">${h.number}</span> · ${h.days}${h.meters?n` · ${h.meters}`:l}</div>`)}
        ${i.more?n`<div class="mut">${i.more}</div>`:l}${i.ratio?n`<div>${i.ratio}</div>`:l}`)}</div>`:l}${e.readings.length?n`<div data-odd-readings>${g("warn",n`${o.rows.map((h,k)=>n`<div class="row" data-odd-row><span class="grow">${h}</span>${e.readings[k].take_off?n`<sw-button size="sm" data-take-off @click=${()=>s.takeOff(e.readings[k])}>${r("הורדה מהחשבון")}</sw-button>`:l}</div>`)}${o.more?n`<div class="mut">${o.more}</div>`:l}`)}</div>`:l}${e.removed.length?n`<div data-removed>${g("ok",n`${m.rows.map((h,k)=>n`<div class="row" data-removed-row><span class="grow">${h}</span>${e.removed[k].bill?l:n`<sw-button size="sm" data-put-back @click=${()=>s.putBack(e.removed[k])}>${r("החזרה")}</sw-button>`}</div>`)}${m.more?n`<div class="mut">${m.more}</div>`:l}`)}</div>`:l}${e.small.length?n`<div class="mut" data-small-steps>${d.rows.map(h=>n`<div>${h}</div>`)}${d.more?n`<div>${d.more}</div>`:l}</div>`:l}${e.unchecked_until?n`<div class="mut" data-unchecked>${Je(e.unchecked_until)}</div>`:l}`}function zt(e){return e instanceof Y&&e.code==="issue_needs_confirmation"?e.body.details:null}class Mt extends he{constructor(t,s){super(t,s),this.owner=t}hostConnected(){super.hostConnected(),this.off=ue(()=>this.owner.requestUpdate())}hostDisconnected(){super.hostDisconnected(),this.off?.()}row({section:t,label:s,items:a,at:i,panel:o=""}){const d=me(t,[...a]),m=a.find(ce=>ce.id===i),h=m&&!d.includes(m)?[...d,m]:d;if(!h.length)return l;const{variant:k,adaptive:de}=this.props(pe(t));return n`<sw-tabs data-tab-row=${t} style="align-self:flex-start" .items=${h} .active=${i} .variant=${k} ?adaptive=${de} group-label=${s} panel=${o}
      dd-style=${this.ddStyle} dd-size=${this.ddSize} dd-ring=${this.ddRing} dd-panel=${this.ddPanel}></sw-tabs>`}}var Qe=Object.defineProperty,et=Object.getOwnPropertyDescriptor,x=(e,t,s,a)=>{for(var i=a>1?void 0:a?et(t,s):t,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=(a?d(t,s,i):d(i))||i);return a&&i&&Qe(t,s,i),i};const tt=5,L=e=>{const t=new Date(e);return[t.getFullYear(),String(t.getMonth()+1).padStart(2,"0"),String(t.getDate()).padStart(2,"0")].join("-")};let $=class extends q{constructor(){super(...arguments),this.kind="electricity",this.reports=[],this.hiddenOnes=[],this.all=!1,this.busy="",this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){const e=i=>i.filter(o=>o.kind===this.kind),t=i=>(i instanceof Y&&(i.status===403||i.status===404)||(this.error=c("הדיווחים של הדיירים לא נטענו.")),{items:[]});this.error="";const[s,a]=await Promise.all([ye().catch(t),ke().catch(t)]);this.reports=e(s.items),this.hiddenOnes=e(a.items)}async answer(e,t){const s={number:e.number,name:xe(e.customer_name),sum:F(e.total),date:M(L(e.reported_at))};if(!(!(t?await U({heading:c("התשלום התקבל?"),body:c("חשבון {number} של {name}, {sum}, יסומן כשולם בתאריך {date}. הדייר יראה באפליקציה אישור תשלום.",s),confirmLabel:c("סימון כשולם")}):await U({heading:c("התשלום לא התקבל?"),body:c("חשבון {number} של {name}, {sum}, יישאר לתשלום. הדייר יראה שהתשלום לא אושר ויוכל לדווח שוב.",s),confirmLabel:c("לא התקבל")}))||this.busy)){this.busy=e.bill_id,this.error="";try{t?await _e(e,L(e.reported_at)):await Se(e),this.reports=this.reports.filter(i=>i.bill_id!==e.bill_id),this.dispatchEvent(new CustomEvent("resident-bills-changed")),await this.updateComplete,this.renderRoot.querySelector("#rh")?.focus()}catch(i){this.error=N(i)}finally{this.busy=""}}}row(e){const t=[e.means?ze(e.means):"",c("דווח ב־{date}",{date:M(L(e.reported_at))})].filter(Boolean),s=`${e.customer_name}, ${e.number}`;return n`<li data-report=${e.bill_id}><span class="tx"><b><bdi>${e.customer_name}</bdi></b>
      <span class="no"><a class="bit" href=${Ce({id:e.bill_id,utility:e.kind})}><bdi>${e.number}</bdi></a> · <span class="bit">${M(e.period.start)} - ${M(e.period.end)}</span></span>
      <small>${t.map((a,i)=>n`${i?" · ":""}<span class="bit">${a}</span>`)}</small></span>
      <span class="sum"><bdi>${F(e.total)}</bdi></span>
      <span class="acts"><sw-button size="sm" variant="primary" data-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!0)}>${c("התקבל")}</sw-button>
        <sw-button size="sm" data-not-received description=${s} ?disabled=${!!this.busy} @click=${()=>void this.answer(e,!1)}>${c("לא התקבל")}</sw-button></span></li>`}notShown(){if(!this.hiddenOnes.length)return l;const e=this.hiddenOnes.reduce((t,s)=>t+s.bills,0);return n`<details data-hidden-bills><summary>${e===1?c("חשבון אחד לא מוצג לדייר"):c("{n} חשבונות לא מוצגים לדיירים",{n:e})}</summary>
      <p>${c("חשבון מוצג באפליקציה רק כשידוע לאיזו יחידה של הדייר הוא שייך. אם המונה לא משויך, או משויך ליחידה הלא נכונה, תקנו את השיוך והחשבון ייפתח.")}</p>
      <ul>${this.hiddenOnes.map(t=>n`<li data-hidden-row><span class="tx"><b><bdi>${t.customer_name}</bdi></b> · ${c("לקוח {n}",{n:t.customer_number})}
        <small>${t.bills===1?c("חשבון אחד"):c("{n} חשבונות",{n:t.bills})} · ${t.reason==="no_place"?t.meters.length>1?c("למונים אין יחידה"):c("למונה אין יחידה"):c("המונה ביחידה שלא הייתה של הלקוח בימי החשבון")}</small></span>
        <span class="meters">${t.meters.map(s=>n`<a href=${Oe({id:s.id,utility:t.kind==="water"?"water":"power"})}><bdi>${s.name}</bdi></a>`)}</span></li>`)}</ul></details>`}render(){const e=this.all?this.reports:this.reports.slice(0,tt);return n`${this.reports.length||this.error?n`<section data-reports aria-labelledby="rh">
        <h3 id="rh" tabindex="-1">${this.reports.length===1?c("דייר אחד דיווח ששילם"):this.reports.length?c("דיווחי תשלום של דיירים: {n}",{n:this.reports.length}):c("דיווחי תשלום של דיירים")}</h3>
        ${this.error?n`<p class="bad" role="alert">${this.error}</p>`:l}
        ${e.length?n`<ul>${e.map(t=>this.row(t))}</ul>`:l}
        ${this.reports.length>e.length?n`<sw-button class="more" size="sm" variant="ghost" data-more @click=${()=>this.all=!0}>${c("עוד {n}",{n:this.reports.length-e.length})}</sw-button>`:l}
        ${this.error&&!this.reports.length?n`<sw-button class="more" size="sm" @click=${()=>void this.load()}>${c("לנסות שוב")}</sw-button>`:l}</section>`:l}
      ${this.notShown()}`}};$.styles=z`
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
  `;x([f()],$.prototype,"kind",2);x([u()],$.prototype,"reports",2);x([u()],$.prototype,"hiddenOnes",2);x([u()],$.prototype,"all",2);x([u()],$.prototype,"busy",2);x([u()],$.prototype,"error",2);$=x([j("resident-bills-desk")],$);const st=400;class qt{constructor(t,s,a){this.host=t,this.medium=s,this.calls=a,this.line=null,this.gone=null,this.amount="",this.reason="",this.after=null,this.error="",this.busy=!1,this.timer=0,this.asked=0,this.running=Promise.resolve(),t.addController(this)}hostDisconnected(){this.close()}get open(){return!!(this.line??this.gone)}takeOff(t){this.start(t,null,t.take_off??"")}putBack(t){this.start(null,t,"")}start(t,s,a){Object.assign(this,{line:t,gone:s,amount:a,reason:"",after:null,error:""}),this.host.requestUpdate(),this.look()}close(){window.clearTimeout(this.timer),this.asked++,Object.assign(this,{line:null,gone:null}),this.host.requestUpdate()}get change(){const{meter:t,at:s}=this.line??this.gone;return{meter_id:t.id,at:s,amount:this.gone?null:this.amount.trim(),reason:this.reason.trim()}}get wrong(){const t=Number(this.amount.trim()||NaN);return!this.gone&&!(t>0&&t<=Number(this.line?.amount))}look(){const t=++this.asked;this.after=null,!this.wrong&&(this.running=this.running.then(async()=>{if(t!==this.asked)return;const s=await this.calls.preview(this.change).catch(()=>null);t===this.asked&&(this.after=s,this.host.requestUpdate())}))}type(t){this.amount=t,this.asked++,this.after=null,this.error="",window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>this.look(),st),this.host.requestUpdate()}async save(){if(!(this.busy||this.wrong||!this.reason.trim())){window.clearTimeout(this.timer),this.busy=!0,this.error="",this.host.requestUpdate();try{await this.running,await this.calls.save(this.change),this.close()}catch(t){this.error=this.calls.error(t)}finally{this.busy=!1,this.host.requestUpdate()}}}dialog(t){const s=B(this.medium),a=m=>this.medium==="energy"&&m?Ee(m):m??"",i=!!this.gone,o=this.line?.amount??"",d=(m,h)=>n`${T(m)} <span class="mut" aria-hidden="true">←</span> <b data-after>${h===void 0?n`<span class="mut">…</span>`:T(h)}</b>`;return n`<elec-dialog heading=${i?r("החזרת קפיצה לחשבון"):r("הורדת קפיצה מהחשבון")} row ?open=${this.open} data-dialog="jump" @close=${()=>this.close()}>
      ${this.open?n`<div>${i?r("הורדו {n} {unit} בגלל קפיצה של המונה {meter} ב־{day}. אחרי ההחזרה החשבון שוב יחכה לאישור.",{n:a(this.gone?.amount),unit:s,meter:this.gone?.meter.name??"",day:E(this.gone?.day??"")}):oe(this.line,this.medium)}</div>
            ${i?l:n`<sw-field class="fld" label=${r("כמה להוריד")} unit=${s} hint=${r("ההצעה: הקפיצה, פחות מה שהמונה סופר בדרך כלל בזמן הזה. אפשר עד {n}.",{n:a(o)})}><input class="ltr ${this.wrong?"err":""}" aria-invalid=${this.wrong?"true":"false"} data-jump-amount inputmode="decimal" autocomplete="off" .value=${this.amount} @input=${m=>this.type(m.target.value)} /></sw-field>`}
            <div class="fld"><label for="jr">${r("הסיבה")}</label>
              <textarea id="jr" data-jump-reason rows="2" maxlength=${le} aria-required="true" placeholder=${r("חובה, נשמר בהיסטוריה של החשבון")} .value=${this.reason} @input=${m=>{this.reason=m.target.value,this.host.requestUpdate()}}></textarea></div>
            <dl class="kv" data-jump-after aria-live="polite"><dt>${r("צריכה ({unit})",{unit:s})}</dt><dd>${d(a(t.amount),this.after?a(this.after.amount):void 0)}</dd><dt>${r("סה״כ לתשלום")}</dt><dd>${d(I(t.total),this.after?I(this.after.total):void 0)}</dd></dl>
            ${i?l:n`<div data-jump-real>${r("צריכה אמיתית לא מורידים, גם אם היא חריגה: חוזרים ומנפיקים עם סיבה.")}</div>`}
            <div class="mut">${this.line?.partly?r("חלק מהקפיצה נספר בתקופה הסמוכה, והוא יורד שם. הקריאה עצמה נשארת כפי שנמדדה."):r("הקריאה עצמה והגרפים של המונה נשארים כפי שנמדדו.")}</div>
            ${this.error?g("err",this.error):l}`:l}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||this.wrong||!this.reason.trim()} @click=${()=>void this.save()}>${i?r("החזרה לחשבון"):r("הורדה מהחשבון")}</sw-button>
      <sw-button slot="actions" data-cancel @click=${()=>this.close()}>${r("חזרה")}</sw-button>
    </elec-dialog>`}}const at={name:r("שם"),address:r("כתובת"),phone:r("טלפון"),email:r("דוא״ל"),tax_id:r("ת.ז. / ח.פ.")};function Et(e){const t=e.changed_details??[],s=(a,i)=>i?a.field==="name"||a.field==="address"?i:T(i):n`<span class="mut">${r("ריק")}</span>`;return n`${e.account_customer?g("warn",n`<span data-account-customer>${r("הטיוטה על שם {customer}, והחשבון שייך היום ל{now}. לחיוב של {now} מוחקים את הטיוטה ומכינים חדשה.",{customer:e.customer.name??"",now:e.account_customer.name})}</span>`):l}
    ${t.length?g("info",n`<b>${r("פרטי הלקוח השתנו מאז החיוב המקורי")}</b><ul data-changed-details style="margin:0.4em 0 0;padding-inline-start:1.3em">${t.map(a=>n`<li data-field=${a.field}>${at[a.field]}: ${s(a,a.was)}, ${r("ועכשיו")} ${s(a,a.now)}</li>`)}</ul>`):l}`}function Bt(e){const t=e.slice(0,3).map(Z).join(", ");return e.length>3?c("{a} ועוד {n}",{a:t,n:e.length-3}):t}const J=e=>e==="water"?"infra/water/customers":"energy/customers",Lt={buildings:async()=>(await Pe()).buildings,floors:async e=>[...(await Le(e)).floors].sort((t,s)=>s.level-t.level).map(t=>({id:t.id,name:t.name,units:t.units.map(s=>({id:s.id,name:Z({...s,unit_id:s.id,floor_name:t.name}),free:s.state!=="occupied"}))})),preview:Te,number:async e=>(await we(`${J(e)}/next-number`)).customer_number,save:(e,t)=>fe(J(e),t)};var rt=Object.defineProperty,w=(e,t,s,a)=>{for(var i=void 0,o=e.length-1,d;o>=0;o--)(d=e[o])&&(i=d(t,s,i)||i);return i&&rt(t,s,i),i};function W(e,t){try{const s=localStorage.getItem(e);return s?JSON.parse(s):t}catch{return t}}function V(e,t){try{localStorage.setItem(e,JSON.stringify(t))}catch{}}const it=6e4,Pt=z`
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
`,At=z`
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
`;class b extends q{constructor(t){super(),this.cfg=t,this.bubbleSkin=new X(this),this.segments=[],this.params=new URLSearchParams,this.meters=[],this.phase="loading",this.error="",this.q="",this.view="table",this.collapsed=[],this.building="",this.buildingMeta=null,this.toaster=new Ae(this,{ms:5e3}),this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.poller=new be(this),this.view=W(t.viewKey,"table"),this.collapsed=W(t.collapseKey,[]),this.access=t.access()}get notice(){return this.toaster.text}readBuildingFilter(){return null}inBuilding(t,s){return!0}connectedCallback(){super.connectedCallback(),this.stopAccess=this.cfg.onAccess(t=>this.access=t),this.narrowMq=globalThis.matchMedia?.("(max-width: 1099px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow(),this.load(!0),this.poller.every("rows",it,()=>this.load(!1))}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),this.stopAccess?.(),super.disconnectedCallback()}async load(t){t&&(this.phase="loading");try{const s=await this.fetchMeters();this.meters=s;const a=this.readBuildingFilter();this.buildingMeta=a,this.building=ve(a,this.building||$e()),this.phase="ready",this.error="",this.afterLoad&&await this.afterLoad(t,s)}catch(s){(t||this.phase!=="ready")&&(this.error=N(s),this.phase="error")}}get areaFilter(){return this.params.get("area")??""}setParams(t){const s=new URLSearchParams(this.params);for(const[i,o]of Object.entries(t))o?s.set(i,o):s.delete(i);const a={};s.forEach((i,o)=>a[o]=i),ge(this.cfg.route,a)}setView(t){this.view=t,V(this.cfg.viewKey,t)}toggleFloor(t){this.collapsed=this.collapsed.includes(t)?this.collapsed.filter(s=>s!==t):[...this.collapsed,t],V(this.cfg.collapseKey,this.collapsed)}scoped(){const t=this.building;return t?this.meters.filter(s=>this.inBuilding(s,t)):this.meters}visible(){const t=this.q.trim().toLowerCase(),s=this.areaFilter;return this.scoped().filter(a=>(!s||this.inArea(a,s))&&(!t||this.matchesSearch(a,t)))}renderBuildings(){return this.buildingMeta?n`<sw-building-filter class="bf" .filter=${this.buildingMeta} value=${this.building}
      @building-change=${t=>this.building=t.detail.value}></sw-building-filter>`:l}onKey(t,s){(t.key==="Enter"||t.key===" ")&&(t.preventDefault(),this.openMeter(s))}placeRows(){const t=[{id:"all",kind:"all",name:this.texts().allAreas,depth:0,count:this.scoped().length,dot:null}];for(const s of this.areaTree()){const a=!this.collapsed.includes(s.floor_id);if(t.push({id:`floor:${s.floor_id}`,kind:"floor",name:s.name,depth:0,count:s.count,dot:null,open:a}),a)for(const i of s.areas)t.push({id:i.area_id,kind:"area",name:i.name,depth:1,count:i.count,dot:null})}return t}renderTree(){const t=this.texts();return n`<sw-place-tree data-area-tree heading=${t.areas} foldLabel=${t.fold} unfoldLabel=${t.unfold} .rows=${this.placeRows()} .selected=${this.areaFilter||"all"}
      @place-select=${s=>this.setParams({area:s.detail==="all"?null:s.detail})}
      @place-toggle=${s=>this.toggleFloor(s.detail.slice(6))}></sw-place-tree>`}addButton(){return this.access.manage?n`<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>this.openAdd()}>${this.texts().addMeter}</sw-button>`:l}renderHead(){const t=this.texts(),s=this.areaTree();return n`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-meters-search placeholder=${t.search} aria-label=${t.search} .value=${this.q} @input=${a=>this.q=a.target.value} /></label>
      <div class="seg desk-only" role="group" aria-label=${t.view}><button type="button" aria-pressed=${this.view==="cards"?"true":"false"} data-view="cards" @click=${()=>this.setView("cards")}>${t.cards}</button><button type="button" aria-pressed=${this.view==="table"?"true":"false"} data-view="table" @click=${()=>this.setView("table")}>${t.table}</button></div>
      <span class="sp"></span>
      <label class="inp phone-only"><select data-area-select aria-label=${t.area} @change=${a=>this.setParams({area:a.target.value||null})}>
        <option value="" ?selected=${!this.areaFilter}>${t.allAreas}</option>
        ${s.flatMap(a=>a.areas.map(i=>n`<option value=${i.area_id} ?selected=${i.area_id===this.areaFilter}>${i.name}</option>`))}</select></label>
      ${this.addButton()}
    </div>`}render(){if(!this.access.view)return this.renderForbidden();const t=this.params.get("meter")??"",s=t?this.renderCard(t):l;if(this.phase==="loading")return this.frame("loading",n`<div class="card">${Array.from({length:7},()=>this.skeletonRow(n`<div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div>`))}</div>`);if(this.phase==="error"){const o=this.texts();return this.frame("error",n`<sw-state-panel state="error" heading=${o.loadError} hint=${this.error} actionLabel=${o.retry} @action=${()=>void this.load(!0)}></sw-state-panel>`)}if(!this.meters.length)return this.frame("empty",n`${this.renderEmpty(this.addButton())}${this.renderAdd()}`);const a=this.visible(),i=a.length?n`${this.view==="cards"?this.renderCards(a):this.renderTable(a)}${this.renderRows(a)}`:this.renderNoResults();return this.frame("ready",n`
      ${this.renderHead()}
      ${this.renderBuildings()}
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:l}
      ${this.renderTiles()}
      <div class="cols"><div class="card tree-card">${this.renderTree()}</div><div class="mlist">${i}</div></div>
      ${this.renderAdd()}${s}
    `)}}w([f({attribute:!1})],b.prototype,"segments");w([f({attribute:!1})],b.prototype,"params");w([u()],b.prototype,"meters");w([u()],b.prototype,"phase");w([u()],b.prototype,"error");w([u()],b.prototype,"q");w([u()],b.prototype,"view");w([u()],b.prototype,"collapsed");w([u()],b.prototype,"access");w([u()],b.prototype,"building");w([u()],b.prototype,"buildingMeta");w([u()],b.prototype,"narrow");export{ee as E,qt as J,b as M,Mt as T,g as a,zt as b,Et as c,St as d,Ot as e,At as f,vt as g,$t as h,gt as i,yt as j,xt as k,Tt as l,Pt as m,T as n,kt as o,Bt as p,Ct as r,Lt as s,je as t,_t as w};
