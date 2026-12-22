import{am as Qs,o as c,q as T,yQ as s,b as n,eS as j,A as d,n as nt,E as y,a as Ot,K as Wt,c as ue,eQ as ht,av as dt,Dt as Xe,z as ct,q_ as Le,Du as Ee,bh as Ss,ew as Xs,dw as Ys,yR as O,O as Js,J as le,bl as ta,ju as ea,Bv as sa,bg as aa,fG as ia,Dv as ra,q$ as na,Dw as la,Dx as oa,Dy as da,Dz as ca,DA as ha,DB as pa,lC as ua,ea as $,eU as Cs,DC as ma,DD as va,n2 as $a,DE as fa,DF as ba,DG as ga,DH as wa,DI as Ye,DJ as ya,DK as _a}from"./index-D4Q_S1Ro.js";import{E as tt,p as u,q as Ae,r as qe,s as f,u as Rt,v as Ie,x as Tt,y as Se,z as S,A as rt,B as it,C as Mt,D as V,F as I,G as me,H as vt,I as C,J as Ce,c as Os,K as k,b as Ps,L as Fe,N as E,O as ka,P as jt,Q as xa,R as zs,S as q,T as Je,U as ts,V as Me,W as Te,X as Ea,Y as Sa,Z as Ca,_ as W,$ as Oa,a0 as Pa,a1 as Vt,a2 as za,a3 as Na,a4 as L,a5 as es,a6 as mt,a7 as Re,a8 as ss,a9 as Da,aa as Ia,ab as Ma,ac as Ta,ad as Ra,ae as ja,af as Ns,ag as Ds,ah as Ba,ai as Oe,aj as La,e as as,w as Aa,g as qa,h as Fa,i as is,j as Va,k as Ka,ak as Ua,al as de,am as oe,an as Wa,ao as Ha,ap as Ga,aq as rs,ar as ns,as as Is,at as Ms,au as Ve,av as ls,aw as Za,f as Kt,ax as ee,ay as ce,d as Ft,m as Qa,M as Xa,a as Ts,l as Ya,n as Ja,o as ti,t as ei,az as os,aA as Pe}from"./meters-page-base-DeUvKery.js";import"./sw-table-CR3aOXUN.js";import{e as wt}from"./styles-BMoZICGX.js";import{c as se}from"./day-key-CpLUamnv.js";import{c as si}from"./confirm-dialog-synmVFML.js";import"./sw-place-tree-DFhKmY1Y.js";import{FIXTURE_NOW as ai}from"./fixtures-Db2whdpa.js";import{b as Rs}from"./bubble-chrome-D3YEXQ3Q.js";const Nt="/infra/electricity",ii="/system/infra",kt=t=>`#${t}`,M={accounts:()=>`${Nt}/accounts`,accountNew:()=>`${Nt}/accounts/new`,account:(t,e="")=>`${Nt}/accounts/${t}${e?`/${e}`:""}`,bills:()=>`${Nt}/bills`,bill:t=>`${Nt}/bills/${t}`,customers:()=>`${Nt}/customers`,customer:t=>`${Nt}/customers/${t}`,settings:t=>`${ii}/${t}`},N={accounts:()=>kt(M.accounts()),accountNew:()=>kt(M.accountNew()),account:(t,e="")=>kt(M.account(t,e)),bills:()=>kt(M.bills()),bill:t=>kt(M.bill(t)),customers:()=>kt(M.customers()),customer:t=>kt(M.customer(t)),settings:t=>kt(M.settings(t))},J=t=>Qs(t);var ri=Object.defineProperty,ni=Object.getOwnPropertyDescriptor,Ht=(t,e,a,r)=>{for(var i=r>1?void 0:r?ni(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&ri(e,a,i),i};const ds="sw.elec.accounts.view";let Bt=class extends tt{constructor(){super(...arguments),this.st="loading",this.rows=[],this.q="",this.view="table",this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.status=t=>t.stale?n`<span class="chip c-warn">${s("מונה לא מדווח")}</span>`:n`<span class="chip c-ok">${s("תקין")}</span>`,this.last=t=>{const e=t.account.last_bill;return e?n`${e.number?u(e.number):s("טיוטה")} ${Ae(e.state)}`:n`<span class="mut">-</span>`},this.statusCell=t=>t.stale?n`<span class="chip" data-tone="warn">${s("מונה לא מדווח")}</span>`:n`<span class="chip" data-tone="ok">${s("תקין")}</span>`,this.lastCell=t=>{const e=t.account.last_bill;return e?n`${e.number?u(e.number):s("טיוטה")} ${qe(e.state)}`:n`<span class="mut">-</span>`}}connectedCallback(){super.connectedCallback(),this.narrowMq=globalThis.matchMedia?.("(max-width: 1100px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow();try{this.view=localStorage.getItem(ds)==="cards"?"cards":"table"}catch{}this.load()}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),super.disconnectedCallback()}async load(){this.st="loading";try{this.rows=await f().listAccounts(),this.st=this.rows.length?"ready":"empty"}catch{this.st="error"}}setView(t){this.view=t;try{localStorage.setItem(ds,t)}catch{}}columns(t){const e=[{key:"name",label:s("חשבון"),render:a=>n`<a class="t1" href=${N.account(a.account.id)} @click=${r=>r.stopPropagation()}>${a.account.name}</a>`},{key:"customer",label:s("לקוח"),render:a=>Rt(a.account)},...this.narrow?[]:[{key:"formula",label:s("נוסחה"),kind:["muted","truncate"],render:a=>a.account.formula.sentence_he,cellTitle:a=>a.account.formula.sentence_he}],{key:"period",label:s("תקופה"),render:a=>Ie(a.account.period_months,a.account.period_anchor_day,a.account.period_anchor_month)},{key:"kwh",label:s("צריכה בתקופה"),kind:"num",render:a=>Tt(a.kwh)}];return t&&e.push({key:"amount",label:s("סכום עד כה"),kind:"num",render:a=>a.amount!==void 0?Se(a.amount):""},{key:"last",label:s("חיוב אחרון"),kind:"status",render:a=>this.lastCell(a)}),e.push({key:"state",label:s("מצב"),kind:"status",render:a=>this.statusCell(a)}),e}render(){const t=j(),e=t.bills;if(!t.view)return n`<div class="page" data-elec="accounts" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לצפות בחשבונות"))}</div>`;const a=this.q.trim(),r=this.rows.filter(o=>!a||o.account.name.includes(a)||!!o.account.customer?.name.includes(a)),i=n`<div class="row">
      <input type="search" data-search aria-label=${s("חיפוש חשבון או לקוח")} placeholder=${s("חיפוש חשבון או לקוח")} .value=${this.q} @input=${o=>this.q=o.target.value} />
      ${this.phone?d:n`<sw-segmented label=${s("תצוגה")} value=${this.view} @change=${o=>this.setView(o.detail.value)}
        .options=${[{value:"cards",label:s("כרטיסים"),attrs:{"data-view":"cards"}},{value:"table",label:s("טבלה"),attrs:{"data-view":"table"}}]}></sw-segmented>`}
      <span class="sp"></span>
      ${t.manage?n`<a class="btn pri ${this.phone?"sm":""}" data-new-account href=${N.accountNew()}>${s("+ חשבון חדש")}</a>`:d}
    </div>`;let l;return this.st==="loading"?l=rt(6):this.st==="error"?l=S("error","warning",s("לא ניתן לטעון את החשבונות"),{label:s("נסה שוב"),run:()=>void this.load()}):this.st==="empty"?l=S("empty","bolt",s("אין חשבונות עדיין"),t.manage?{label:s("+ חשבון חדש"),primary:!0,run:()=>J(M.accountNew())}:void 0):r.length?this.phone?l=n`<div class="list" data-elec-list>${r.map(o=>n`<a class="li" href=${N.account(o.account.id)} data-account-row=${o.account.id}>
        <div class="grow"><div class="t1">${o.account.name}</div><div class="t2">${Rt(o.account)} · ${u(Tt(o.kwh))} ${s("קוט״ש")}${e&&o.amount!==void 0?n` · ${u(Se(o.amount))}`:d}</div></div>${this.status(o)}</a>`)}</div>`:this.view==="cards"?l=n`<div class="grid-cards" data-elec-list>${r.map(o=>n`<div class="card" data-account-row=${o.account.id}>
        <div class="row"><a class="rowlink h3" href=${N.account(o.account.id)}>${o.account.name}</a><span class="sp"></span>${this.status(o)}</div>
        <div class="mut">${Rt(o.account)} · ${Ie(o.account.period_months,o.account.period_anchor_day,o.account.period_anchor_month)}</div>
        <div class="row" style="margin-block-start:10px;align-items:baseline"><span class="big">${u(Tt(o.kwh))}</span><span class="mut">${s("קוט״ש בתקופה")}</span><span class="sp"></span>${e&&o.amount!==void 0?n`<b class="big amt">${u(Se(o.amount))}</b>`:d}</div>
        ${e?n`<div class="mut" style="margin-block-start:6px">${s("חיוב אחרון:")} ${this.last(o)}</div>`:d}</div>`)}</div>`:l=n`<sw-table class="t card flush" data-elec-list no-focus-rows .columns=${this.columns(e)} .rows=${r}
        .rowAttrs=${o=>({"data-account-row":o.account.id})}
        @row-select=${o=>J(M.account(o.detail.row.account.id))}></sw-table>`:l=S("empty","search",s("לא נמצאו חשבונות")),n`<div class="page" data-elec="accounts" data-state=${this.st==="ready"&&!r.length?"empty":this.st}>
      ${this.st==="ready"||this.st==="empty"||this.st==="loading"?i:d}
      ${l}
    </div>`}};Ht([c()],Bt.prototype,"st",2);Ht([c()],Bt.prototype,"rows",2);Ht([c()],Bt.prototype,"q",2);Ht([c()],Bt.prototype,"view",2);Ht([c()],Bt.prototype,"narrow",2);Bt=Ht([T("elec-accounts-list")],Bt);var li=Object.defineProperty,oi=Object.getOwnPropertyDescriptor,bt=(t,e,a,r)=>{for(var i=r>1?void 0:r?oi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&li(e,a,i),i};let lt=class extends Ot{constructor(){super(...arguments),this.account=null,this.open=!1,this.choice="last",this.from="",this.to="",this.busy=!1,this.error="",this.errorBill="",this.existing=[],this.skin=new Wt(this)}willUpdate(t){if(t.has("open")&&this.open&&this.account){this.choice="last",this.error="",this.errorBill="";const e=this.periods();this.from=e.last.from,this.to=e.last.to,f().listBills({account_id:this.account.id}).then(a=>this.existing=a.items).catch(()=>this.existing=[])}}periods(){const t=this.account,e=it(),a=Mt(e,t.period_months,t.period_anchor_day,t.period_anchor_month),r=se(a.from,-1);return{last:{from:Mt(r,t.period_months,t.period_anchor_day,t.period_anchor_month).from,to:r},current:{from:a.from,to:e}}}range(){const t=this.periods();return this.choice==="last"?t.last:this.choice==="current"?t.current:{from:this.from,to:this.to}}rangeError(){return this.choice!=="range"?"":!V(this.from)||!V(this.to)?s("צריך לבחור תאריך התחלה ותאריך סיום"):this.to<this.from?s("תאריך הסיום חייב להיות אחרי תאריך ההתחלה"):""}overlap(){const t=this.range();return this.existing.find(e=>e.state!=="void"&&e.state!=="draft"&&!(t.to<e.period.from||t.from>e.period.to))}close(){this.open=!1,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}async create(){if(!this.account||this.busy)return;this.busy=!0,this.error="",this.errorBill="";const t=this.range(),e=this.choice==="last"?{kind:"last"}:{kind:"range",from:t.from,to:t.to};try{const a=await f().createBill(this.account.id,e);this.close(),J(M.bill(a.id))}catch(a){this.error=I(a),a instanceof ue&&(me(a)==="period_overlap"||me(a)==="draft_exists")&&(this.errorBill=String(a.body.details?.bill_id??""))}finally{this.busy=!1}}render(){const t=this.account;if(!t)return d;const e=this.periods(),a=this.overlap(),r=this.rangeError(),i=(l,o,h)=>n`<label class="li ${this.choice===l?"sel":""}"><input type="radio" name="period" data-period=${l} .checked=${this.choice===l} @change=${()=>{this.choice=l,this.error=""}} /><span class="ind"></span>
      <div class="grow"><div class="t1">${o}</div>${h?n`<div class="t2">${h}</div>`:d}</div></label>`;return n`<elec-dialog heading=${s("הפקת חיוב")} ?open=${this.open} data-bill-create @close=${()=>this.close()}>
      <div class="mut">${t.name}</div>
      <div class="list" role="radiogroup" aria-label=${s("תקופה")}>
        ${i("last",s("התקופה האחרונה"),u(vt(e.last.from,e.last.to)))}
        ${i("current",s("התקופה הנוכחית עד היום"),u(vt(e.current.from,e.current.to)))}
        ${i("range",s("טווח אחר"),d)}
      </div>
      ${this.choice==="range"?n`<div class="form">
            <div class="fld"><label for="bf">${s("מתאריך")}</label><input id="bf" type="date" lang=${ht()} name="from" data-range-from .value=${this.from} @change=${l=>this.from=l.target.value} /></div>
            <div class="fld"><label for="bt">${s("עד תאריך")}</label><input id="bt" type="date" lang=${ht()} name="to" data-range-to .value=${this.to} @change=${l=>this.to=l.target.value} /></div>
          </div>`:d}
      ${r?C("err",r):d}
      ${a?C("err",n`${s("כבר קיים חיוב")} ${u(a.number??"")} ${s("לתקופה הזו. אפשר")} <a class="lnk" href=${N.bill(a.id)}>${s("לתקן אותו")}</a> ${s("במקום ליצור חדש.")}`):d}
      ${this.error&&!a?C("err",n`${this.error}${this.errorBill?n` <a class="lnk" href=${N.bill(this.errorBill)}>${s("לפתיחת החיוב")}</a>`:d}`):d}
      <sw-button variant="primary" slot="actions" data-create ?disabled=${this.busy||!!a||!!r} @click=${()=>void this.create()}>${s("יצירת טיוטה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.close()}>${s("ביטול")}</sw-button>
    </elec-dialog>`}};lt.styles=[wt,nt`:host { display: contents; }`];bt([y({attribute:!1})],lt.prototype,"account",2);bt([y({type:Boolean,reflect:!0})],lt.prototype,"open",2);bt([c()],lt.prototype,"choice",2);bt([c()],lt.prototype,"from",2);bt([c()],lt.prototype,"to",2);bt([c()],lt.prototype,"busy",2);bt([c()],lt.prototype,"error",2);bt([c()],lt.prototype,"errorBill",2);bt([c()],lt.prototype,"existing",2);lt=bt([T("elec-bill-create")],lt);function js(t){if(!t)return[];const e=[],a=t.same_period_last_year,r=!!a&&t.previous.some(i=>i.from===a.from&&i.to===a.to&&i.kwh!==null);a&&a.kwh!==null&&!r&&e.push({key:"ly",label:Ce(a.to),title:s("אותה תקופה אשתקד, {range}",{range:vt(a.from,a.to)}),kwh:Number(a.kwh),kind:"ly",partial:a.status==="partial"});for(const i of t.previous.slice(-12))e.push({key:`p${i.to}`,label:Ce(i.to),title:vt(i.from,i.to),kwh:i.kwh===null?null:Number(i.kwh),kind:"prev",partial:i.status==="partial",lyMark:!!a&&i.from===a.from&&i.to===a.to});return t.current&&e.push({key:"cur",label:Ce(t.current.to),title:s("התקופה הנוכחית, {range}",{range:vt(t.current.from,t.current.to)}),kwh:Number(t.current.kwh),kind:"cur",partial:!1}),e}const di=24;function ci(t,e,a,r,i=4){const l=Math.min(i,a/2,r);return`M${t},${e+r} V${e+l} Q${t},${e} ${t+l},${e} H${t+a-l} Q${t+a},${e} ${t+a},${e+l} V${e+r} Z`}function hi(t){const e=new Set;let a=null;for(const r of t)r.kwh!==null&&((r.kind==="cur"||r.kind==="ly"||r.lyMark)&&e.add(r.key),(!a||r.kwh>a.kwh)&&(a=r));return a&&e.add(a.key),e}const Ke=t=>js(t).some(e=>e.kind!=="cur"&&e.kwh!==null);var pi=Object.defineProperty,ui=Object.getOwnPropertyDescriptor,Pt=(t,e,a,r)=>{for(var i=r>1?void 0:r?ui(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&pi(e,a,i),i};let $t=class extends Ot{constructor(){super(...arguments),this.series=null,this.table="sr",this.print=!1,this.height=200,this.w=640,this.showTable=!1,this.hot=null}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=Math.round(t[0].contentRect.width);e>120&&Math.abs(e-this.w)>2&&(this.w=e)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=js(this.series);if(!Ke(this.series))return d;const e=this.w,a=this.height,r=12,i=18,l=22,o=t.length,h=(e-r*2)/o,v=t.map(w=>w.kwh??0),p=Math.max(...v,1)*1.12,b=Math.min(h*.68,di),m=w=>w/p*(a-i-l),g=a-l,B=Os(),gt=w=>Ps(w,h,e,r,B),At=w=>gt(w)+(h-b)/2,qs=h<30?2:1,Fs=hi(t),Vs=h>=30,We=t.find(w=>w.kind==="cur"),ie=t.find(w=>w.kind==="ly"||w.lyMark),ge=ie&&ie.kwh!==null?g-m(ie.kwh):null,Ks=t.some(w=>w.partial),Us=s("צריכה לפי תקופה: {list}",{list:t.filter(w=>w.kwh!==null).map(w=>`${w.label} ${k(w.kwh)} ${s("קוט״ש")}`).join(", ")}),we=this.hot===null?-1:t.findIndex(w=>w.key===this.hot),zt=we>=0?t[we]:null;return n`
      <svg viewBox="0 0 ${e} ${a}" role="img" aria-label=${Us} data-elec-chart @pointerleave=${()=>this.hot=null}>
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--c-bar2)"></rect><rect width="2.5" height="6" fill="var(--c-bar)" opacity="0.55"></rect></pattern>
        </defs>
        <line class="grid" x1=${r} x2=${e-r} y1=${g} y2=${g}></line>
        ${ge!==null&&We?dt`<line class="lyline" x1=${r} x2=${e-r} y1=${ge} y2=${ge}></line>`:d}
        ${t.map((w,ye)=>{const _e=At(ye),re=_e+b/2,Ws=w.kind==="ly"?s("אשתקד"):w.label,He=ye%qs===0||w.kind!=="prev"?dt`<text x=${re} y=${a-6} text-anchor="middle">${Ws}</text>`:d,Ge=this.hot===w.key,Ze=dt`<rect class="hit" x=${gt(ye)} y=${i-10} width=${h} height=${a-i+10-l+4}></rect>`,ne=()=>this.hot=w.key,Qe=()=>{this.hot===w.key&&(this.hot=null)};if(w.kwh===null)return dt`<g class=${Ge?"band hot":"band"} data-bar="gap" tabindex="0" aria-label=${`${w.title}: ${s("אין נתונים")}`} @pointerenter=${ne} @focus=${ne} @blur=${Qe}>
              ${Ze}<line class="gap" x1=${re-5} x2=${re+5} y1=${g-4} y2=${g-4}></line>${He}</g>`;const ke=Math.max(2,m(w.kwh)),xe=g-ke,Hs=w.lyMark?dt`<rect class="ly" x=${_e-2} y=${xe-2} width=${b+4} height=${ke+2} rx="4"></rect>`:d,Gs=w.kind==="cur"?"bar":w.kind==="ly"?"ly":w.partial?"part":"bar2",Zs=Vs&&Fs.has(w.key)?dt`<text class="v" x=${re} y=${xe-5} text-anchor="middle">${k(w.kwh).replace(/\.00$/,"")}</text>`:d;return dt`<g class=${Ge?"band hot":"band"} data-bar=${w.kind} tabindex="0" aria-label=${`${w.title}: ${k(w.kwh)} ${s("קוט״ש")}${w.partial?` (${s("נתונים חלקיים")})`:""}`} @pointerenter=${ne} @focus=${ne} @blur=${Qe}>
            ${Ze}<path class=${Gs} d=${ci(_e,xe,b,ke)}></path>
            ${Hs}${Zs}${He}</g>`})}
      </svg>
      ${zt?n`<div class="tip" role="tooltip" data-chart-tip style=${`left:${(At(we)+b/2)/e*100}%; inset-block-start:${(zt.kwh===null?g-8:g-Math.max(2,m(zt.kwh)))/a*100}%`}>
            <b>${zt.kwh===null?s("אין נתונים"):`${k(zt.kwh)} ${s("קוט״ש")}`}</b><small>${zt.title}${zt.partial?` · ${s("נתונים חלקיים")}`:""}</small>
          </div>`:d}
      <div class="legend">
        ${We?n`<span><i class="l-cur"></i>${s("התקופה הנוכחית")}</span>`:d}
        <span><i class="l-prev"></i>${s("תקופות קודמות")}</span>
        ${ie?n`<span><i class="l-ly"></i>${s("אותה תקופה אשתקד")}</span>`:d}
        ${Ks?n`<span><i class="l-part"></i>${s("נתונים חלקיים")}</span>`:d}
      </div>
      ${this.renderTable(t)}
    `}renderTable(t){const e=n`<div class=${this.table==="sr"?"sr":"tw"}><table data-elec-chart-table>
      <thead><tr>${t.map(a=>n`<th scope="col" title=${a.title}>${a.kind==="ly"?s("אשתקד"):a.label}</th>`)}</tr></thead>
      <tbody><tr>${t.map(a=>n`<td>${a.kwh===null?"-":k(a.kwh)}</td>`)}</tr></tbody>
    </table></div>`;return this.table==="details"?n`<button type="button" class="tgl" data-chart-table-toggle aria-expanded=${this.showTable} @click=${()=>this.showTable=!this.showTable}>${this.showTable?s("הסתרת טבלת מספרים"):s("טבלת מספרים")}</button>${this.showTable?e:d}`:e}};$t.styles=nt`
    :host {
      display: block;
      position: relative;
      min-inline-size: 0;
      contain: inline-size;
      --c-bar: var(--sw-accent);
      --c-bar2: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
      --c-text: var(--sw-text-3);
      --c-grid: var(--sw-border);
      --c-ly: var(--sw-text-2);
      --c-tip-bg: var(--sw-toast-bg);
      --c-tip-text: var(--sw-toast-text);
    }
    :host([print]) {
      --c-bar: #2767ed;
      --c-bar2: #a9c1f7;
      --c-text: #5b6a85;
      --c-grid: #d5dbe6;
      --c-ly: #1d2433;
      font-family: 'Heebo', Arial, sans-serif;
    }
    svg {
      inline-size: 100%;
      display: block;
      overflow: visible;
    }
    text {
      fill: var(--c-text);
      font-size: var(--sw-fs-xs);
      font-family: inherit;
    }
    text.v {
      font-variant-numeric: tabular-nums;
      fill: var(--sw-text-2);
      font-weight: var(--sw-fw-medium);
    }
    :host([print]) text.v {
      fill: var(--c-ly);
    }
    .bar {
      fill: var(--c-bar);
    }
    .bar2 {
      fill: var(--c-bar2);
    }
    .part {
      fill: url(#hatch);
    }
    .ly {
      fill: none;
      stroke: var(--c-ly);
      stroke-width: 1.6;
      stroke-dasharray: 4 3;
    }
    .grid {
      stroke: var(--c-grid);
      stroke-width: 1;
      shape-rendering: crispEdges;
    }
    .lyline {
      stroke: var(--c-ly);
      stroke-width: 1;
      stroke-dasharray: 2 3;
      opacity: 0.6;
    }
    .gap {
      stroke: var(--c-text);
      stroke-width: 1.5;
    }
    /* the hit area of a band: wider than the mark, invisible; hover and focus light the bar */
    .hit {
      fill: transparent;
      cursor: default;
    }
    g.band:focus {
      outline: none;
    }
    g.band:focus-visible .hit {
      fill: color-mix(in srgb, var(--sw-focus) 10%, transparent);
    }
    g.band.hot .hit {
      fill: color-mix(in srgb, var(--sw-text) 5%, transparent);
    }
    g.band.hot .bar2 {
      fill: color-mix(in srgb, var(--sw-accent) 55%, var(--sw-surface-3));
    }
    .tip {
      position: absolute;
      inset-block-start: 0;
      transform: translate(-50%, -100%) translateY(-6px);
      background: var(--c-tip-bg);
      color: var(--c-tip-text);
      border-radius: var(--sw-r-sm);
      padding: 6px 9px;
      font-size: var(--sw-fs-sm);
      line-height: 1.35;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: var(--sw-shadow-2);
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1px;
    }
    .tip b {
      font-weight: var(--sw-fw-semibold);
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: isolate;
    }
    .tip small {
      font-size: var(--sw-fs-xs);
      opacity: 0.85;
    }
    .legend {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      font-size: var(--sw-fs-sm);
      color: var(--c-text);
      margin-block-start: 6px;
    }
    .legend i {
      display: inline-block;
      inline-size: 12px;
      block-size: 12px;
      border-radius: var(--sw-r-2xs);
      margin-inline-end: 5px;
      vertical-align: -1px;
    }
    .legend .l-cur {
      background: var(--c-bar);
    }
    .legend .l-prev {
      background: var(--c-bar2);
    }
    .legend .l-ly {
      border: 1.6px dashed var(--c-ly);
    }
    .legend .l-part {
      background: repeating-linear-gradient(45deg, var(--c-bar2) 0 3px, transparent 3px 6px);
      border: 1px solid var(--c-bar2);
    }
    .tw {
      overflow-x: auto;
    }
    table {
      border-collapse: collapse;
      inline-size: 100%;
      margin-block-start: 8px;
      font-size: var(--sw-fs-xs);
      color: var(--c-text);
    }
    th,
    td {
      padding: 3px 6px;
      border-block-end: 1px solid var(--c-grid);
      text-align: center;
      font-weight: 500;
    }
    td {
      direction: ltr;
      font-variant-numeric: tabular-nums;
    }
    .sr {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .tgl {
      cursor: pointer;
      font: inherit;
      font-size: var(--sw-fs-sm);
      margin-block-start: 6px;
      color: var(--sw-accent-text);
      background: none;
      border: 0;
      padding: 0 4px;
      min-block-size: var(--elec-touch, 32px);
      display: inline-flex;
      align-items: center;
    }
    @media (max-width: 1100px) {
      :host {
        --elec-touch: 44px;
      }
    }
    @media print {
      .tip {
        display: none;
      }
    }
  `;Pt([y({attribute:!1})],$t.prototype,"series",2);Pt([y()],$t.prototype,"table",2);Pt([y({type:Boolean,reflect:!0})],$t.prototype,"print",2);Pt([y({type:Number})],$t.prototype,"height",2);Pt([c()],$t.prototype,"w",2);Pt([c()],$t.prototype,"showTable",2);Pt([c()],$t.prototype,"hot",2);$t=Pt([T("elec-chart")],$t);const mi=t=>J(M.bill(t.id)),vi=t=>t.stopPropagation();function $i(t){return[{key:"number",label:s("מספר"),render:e=>n`<a data-content class="t1" href=${N.bill(e.id)} @click=${vi}>${e.number?n`<span class="num">${e.number}</span>`:n`<span class="mut">${s("טיוטה")}</span>`}</a>`},...t?[]:[{key:"customer",label:s("לקוח"),render:e=>e.customer.name},{key:"account",label:s("חשבון"),render:e=>e.account_name}],{key:"period",label:s("תקופה"),render:e=>n`<span class="num">${vt(e.period.from,e.period.to)}</span>`},{key:"kwh",label:s("קוט״ש"),kind:"num",render:e=>k(e.kwh)},{key:"total",label:s("סה״כ לתשלום"),kind:"num",render:e=>Fe(e.total)},{key:"state",label:s("מצב"),kind:"status",render:e=>qe(e.state)},{key:"issued",label:s("הונפק"),hideBelow:"tablet",render:e=>n`<span class="num">${e.issue_date?E(e.issue_date):"-"}</span>`}]}function Ue(t,e){return e.phone?n`<div class="list" data-elec-bills>
      ${t.map(a=>n`<a data-content class="li" href=${N.bill(a.id)} data-bill-row=${a.id} data-bill-state=${a.state}>
          <div class="grow"><div class="t1">${a.number?n`<span class="num">${a.number}</span>`:s("טיוטה")} · ${a.account_name}</div><div class="t2">${vt(a.period.from,a.period.to)} · <span class="num">${k(a.kwh)}</span> ${s("קוט״ש")}</div></div>
          <div style="text-align:end"><b class="num">${Fe(a.total)}</b><div style="margin-block-start:4px">${Ae(a.state)}</div></div>
        </a>`)}
    </div>`:n`<sw-table class="t card flush" data-elec-bills no-focus-rows .columns=${$i(!!e.compact)} .rows=${t}
    .rowAttrs=${a=>({"data-bill-row":String(a.id),"data-bill-state":String(a.state)})}
    @row-select=${a=>mi(a.detail.row)}></sw-table>`}var fi=Object.defineProperty,bi=Object.getOwnPropertyDescriptor,et=(t,e,a,r)=>{for(var i=r>1?void 0:r?bi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&fi(e,a,i),i};let Z=class extends tt{constructor(){super(...arguments),this.accountId="",this.tab="status",this.st="loading",this.err="",this.status=null,this.hist=null,this.histMonths=12,this.histSt="loading",this.bills=[],this.billsSt="loading",this.createOpen=!1,this.flash="",this.loaded=""}willUpdate(t){t.has("accountId")&&this.accountId&&this.loaded!==this.accountId&&(this.loaded=this.accountId,this.load()),(t.has("tab")||t.has("accountId"))&&this.accountId&&(this.tab==="history"&&this.loadHistory(),this.tab==="bills"&&this.loadBills())}async load(){this.st="loading";try{this.flash=ka(),this.status=await f().accountStatus(this.accountId),this.st="ready"}catch(t){this.err=I(t),this.st="error"}}async loadHistory(){this.histSt="loading";try{this.hist=await f().accountHistory(this.accountId,this.histMonths),this.histSt=this.hist.rows.some(t=>t.kwh!==null)||Ke(this.hist.comparison)?"ready":"empty"}catch{this.histSt="error"}}async loadBills(){this.billsSt="loading";try{this.bills=(await f().listBills({account_id:this.accountId})).items,this.billsSt=this.bills.length?"ready":"empty"}catch{this.billsSt="error"}}head(t){const a=this.status?.account,r=[["status",s("מצב")],["history",s("היסטוריה")],...t.bills?[["bills",s("חיובים")]]:[]];return n`<div class="row"><a class="btn ghost sm" href=${N.accounts()} data-back>${s("→ חשבונות")}</a></div>
      <div class="row">
        <div><b class="h2" data-account-name>${a?.name??""}</b>
          <div class="mut">${a?n`${t.bills&&a.customer?n`<a data-content class="lnk" href=${N.customer(a.customer.id)}>${a.customer.name}</a>`:Rt(a)} · ${Ie(a.period_months,a.period_anchor_day,a.period_anchor_month)}`:""}</div></div>
        <span class="sp"></span>
        ${t.bills&&a?n`<sw-button variant="primary" data-create-bill @click=${()=>this.createOpen=!0}>${s("הפקת חיוב")}</sw-button>`:d}
        ${t.manage&&a?n`<a class="btn" data-edit-account href=${N.account(a.id,"edit")}>${s("עריכה")}</a>`:d}
      </div>
      <div class="seg" style="align-self:flex-start" role="tablist" aria-label=${s("חלקי החשבון")}>
        ${r.map(([i,l])=>n`<button type="button" role="tab" data-tab=${i} aria-pressed=${this.tab===i} @click=${()=>J(M.account(this.accountId,i==="status"?"":i))}>${l}</button>`)}
      </div>`}render(){const t=j();return t.view?this.tab==="bills"&&!t.bills?n`<div class="page" data-elec="account" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לחיובים"))}</div>`:this.st==="loading"?n`<div class="page" data-elec="account" data-state="loading">${rt(5)}</div>`:this.st==="error"||!this.status?n`<div class="page" data-elec="account" data-state="error"><div class="row"><a class="btn ghost sm" href=${N.accounts()}>${s("→ חשבונות")}</a></div>${S("error","warning",this.err||s("לא ניתן לטעון את החשבון"),{label:s("נסה שוב"),run:()=>void this.load()})}</div>`:n`<div class="page" data-elec="account" data-state="ready" data-tab-now=${this.tab}>
      ${this.head(t)}
      ${this.flash?C("warn",this.flash):d}
      ${this.tab==="status"?this.renderStatus(this.status,t):this.tab==="history"?this.renderHistory(t):this.renderBills()}
      <elec-bill-create .account=${this.status.account} ?open=${this.createOpen} @close=${()=>this.createOpen=!1}></elec-bill-create>
    </div>`:n`<div class="page" data-elec="account" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לצפות בחשבון"))}</div>`}meterColumns(t,e){return[{key:"name",label:s("מונה"),render:a=>n`<b>${a.name}</b>${a.stale?n` <span class="chip" data-tone="warn">${s("לא מדווח")}</span>`:d}`,foot:()=>s("סה״כ לחיוב")},...e?[{key:"start",label:s("קריאה בתחילת התקופה"),kind:"num",render:a=>jt(a.start)},{key:"end",label:s("קריאה נוכחית"),kind:"num",render:a=>jt(a.end)}]:[],{key:"kwh",label:s("צריכה"),kind:"num",render:a=>k(a.kwh)},{key:"factor",label:s("חלק"),kind:"num",render:a=>String(a.factor)},{key:"part",label:s("לחיוב (קוט״ש)"),kind:"num",render:a=>n`<b>${k(a.part)}</b>`,foot:()=>Tt(t.kwh)}]}historyColumns(t,e,a){const r=[{key:"label",label:s("תקופה"),render:i=>u(i.label)},{key:"kwh",label:s("קוט״ש"),kind:"num",render:i=>n`${e(i)}`},{key:"change",label:s("שינוי"),kind:"num",render:i=>a(i)}];return t&&r.push({key:"amount",label:s("סכום"),kind:"num",render:i=>i.amount!==void 0?k(i.amount)+" ₪":""},{key:"bill",label:s("חיוב"),kind:"status",render:i=>i.bill?n`<a data-content class="lnk num" href=${N.bill(i.bill.id)}>${i.bill.number}</a> ${qe(i.bill.state)}`:n`<span class="mut">-</span>`}),r}renderStatus(t,e){const a=t.rows.some(p=>p.start!==null),r=t.customer,i=t.rows,l=t.period,o=l?n`<div class="tile"><div class="k">${s("יום")} ${u(l.day)} ${s("מתוך")} ${u(l.days)}</div><div class="prog" style="margin-block-start:14px" role="progressbar" aria-valuenow=${l.day} aria-valuemin="0" aria-valuemax=${l.days}><i style="inline-size:${Math.round(l.day/l.days*100)}%"></i></div></div>`:n`<div class="tile" data-no-period><div class="k">${s("תקופה")}</div><div class="v mut">${s("אין עדיין תקופה פעילה")}</div></div>`,h=n`${t.error?C("warn",t.error):d}${t.stale?C("warn",n`<b>${t.stale.meter}</b> ${s("לא מדווח")}${t.stale.since?n` ${s("מאז")} ${u(t.stale.since)}`:""}. ${s("הצריכה תיספר כשהמונה יחזור לדווח.")}`):d}
      ${t.notes.map(p=>C("warn",p.text??p.text_he))}
      ${t.gaps.map(p=>C("warn",n`<span data-billing-gap=${p.from}>${s("פער בחיובים: הימים {from} - {to} נמצאים בין חיובים שהונפקו ואינם כלולים באף חיוב.",{from:E(p.from),to:E(p.to)})}</span>`))}
      <div class="tiles" data-elec-tiles>
        <div class="tile"><div class="k">${s("צריכה בתקופה")}</div><div class="v">${u(Tt(t.kwh))}<span class="u">${s("קוט״ש")}</span></div></div>
        ${o}
        <div class="tile"><div class="k">${s("צפי לסוף התקופה")}</div><div class="v">${u(xa(t.forecast_kwh))}<span class="u">${s("קוט״ש")}</span></div></div>
        ${t.amount_so_far!==void 0?n`<div class="tile" data-tile="amount"><div class="k">${s("סכום עד כה")}</div><div class="v">${u(t.amount_so_far)}<span class="u">₪</span></div></div>`:n`<div class="tile"><div class="k">${s("ממוצע ליום")}</div><div class="v">${u(Tt(t.avg_per_day))}<span class="u">${s("קוט״ש")}</span></div></div>`}
      </div>
      <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${s("מונים בנוסחה")}</b><span class="sp"></span><span class="mut">${t.account.formula.sentence_he}</span></div>
        ${this.phone?n`<div class="list">${i.map(p=>n`<div class="li"><div class="grow"><div class="t1">${p.name}${p.factor?n` <span class="mut">(${p.factor})</span>`:d}</div><div class="t2">${a&&p.start!==null?n`${u(k(p.start))} ${s("←")} ${u(jt(p.end))}`:n`${u(k(p.kwh))} ${s("קוט״ש")}`}</div></div><b class="num">${k(p.part)}</b></div>`)}</div>
            <div class="row" style="margin-block-start:10px"><b>${s("סה״כ לחיוב")}</b><span class="sp"></span><b class="num">${Tt(t.kwh)}</b></div>`:n`<sw-table bare static-rows class="t" data-elec-meters .columns=${this.meterColumns(t,a)} .rows=${i}></sw-table>`}
      </div>`,v=n`<div class="card"><div class="hd"><b class="h3">${s("לקוח")}</b><span class="sp"></span>${e.bills&&r?n`<a class="btn ghost sm" href=${N.customer(r.id)}>${s("כרטיס לקוח")}</a>`:d}</div>
        <dl class="kv"><dt>${s("שם")}</dt><dd>${Rt(t.account)}</dd><dt>${s("מספר לקוח")}</dt><dd>${u(t.account.customer?.customer_number??zs)}</dd>${e.bills&&r?.phone?n`<dt>${s("טלפון")}</dt><dd>${u(r.phone)}</dd>`:d}${e.bills&&r?.email?n`<dt>${s("דוא״ל")}</dt><dd>${u(r.email)}</dd>`:d}</dl></div>
      ${t.price&&e.bills?n`<div class="card" data-card="price"><div class="hd"><b class="h3">${s("מחיר")}</b></div><dl class="kv"><dt>${s("תעריף")}</dt><dd>${t.price.tariff}</dd><dt>${s("לפני מע״מ")}</dt><dd>${u(q(t.price.ex_vat)+" ₪")}</dd><dt>${s("כולל מע״מ")}</dt><dd>${u(q(t.price.inc_vat)+" ₪")}</dd><dt>${s("מע״מ")}</dt><dd>${u(t.price.vat+"%")}</dd></dl></div>`:t.account.tariff.kind==="tou"&&e.bills?n`<div class="card" data-card="price" data-kind="tou"><div class="hd"><b class="h3">${s("מחיר")}</b></div><dl class="kv"><dt>${s("תעריף")}</dt><dd>${t.account.tariff.name}</dd><dt>${s("חישוב")}</dt><dd>${s("לפי שעות (תעו״ז)")}</dd></dl></div>`:d}
      <div class="card" data-card="next"><div class="hd"><b class="h3">${s("חיוב הבא")}</b></div>${t.next?this.nextBill(t.next,t.account.auto_mode):n`<div class="mut" data-no-next>${s("אין עדיין תקופה הבאה")}</div>`}</div>`;return n`<div class="cols side-l"><div class="col">${h}</div><div class="col">${v}</div></div>`}nextBill(t,e){return n`<dl class="kv"><dt>${s("תקופה")}</dt><dd>${u(E(t.from))} - ${u(E(t.to))}</dd><dt>${s("מספר צפוי")}</dt><dd>${u(t.number)}</dd>${e!=="off"?n`<dt>${e==="issue"?s("הנפקה אוטומטית"):s("טיוטה אוטומטית")}</dt><dd>${u(E(t.draft_on))}</dd>`:d}</dl>`}renderHistory(t){if(this.histSt==="loading")return rt(5);if(this.histSt==="error")return S("error","warning",s("לא ניתן לטעון את ההיסטוריה"),{label:s("נסה שוב"),run:()=>void this.loadHistory()});const e=this.hist;if(this.histSt==="empty")return S("empty","bolt",s("אין עדיין נתוני עבר לחשבון"));const a=t.bills,r=[...e.rows].reverse(),i=o=>o.kwh===null?n`<span class="mut" data-no-data>${s("אין נתונים")}</span>`:n`${u(k(o.kwh))}${o.status==="partial"?n` <span class="chip c-warn nodot" data-tone="warn" data-nodot data-partial>${s("חלקי")}</span>`:d}`,l=o=>o.change_pct!==null?(o.change_pct>0?"+":"")+o.change_pct.toFixed(1)+"%":"-";return n`<div class="card" data-elec-history><div class="hd"><b class="h3">${s("צריכה לפי תקופה")}</b><span class="sp"></span>
        <sw-segmented label=${s("טווח")} value=${String(this.histMonths)} @change=${o=>this.setMonths(Number(o.detail.value))}
        .options=${[{value:"12",label:s("12 תקופות"),attrs:{"data-months":"12"}},{value:"24",label:s("24 תקופות"),attrs:{"data-months":"24"}}]}></sw-segmented></div>
      <elec-chart .series=${e.comparison} table="details" .height=${this.phone?200:220}></elec-chart></div>
      <div class="card ${this.phone?"":"flush"}">${this.phone?n`<div class="list">${r.map(o=>n`<div class="li" data-history-row data-status=${o.status}><div class="grow"><div class="t1">${u(o.label)}</div><div class="t2">${i(o)}${o.kwh!==null?n` ${s("קוט״ש")}`:""}${o.change_pct!==null?n` · ${u(l(o))}`:d}</div></div>${a&&o.amount!==void 0?n`<b class="num">${k(o.amount)} ₪</b>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-elec-history-table .columns=${this.historyColumns(a,i,l)} .rows=${r}
            .rowAttrs=${o=>({"data-history-row":!0,"data-status":String(o.status)})}></sw-table>`}</div>`}setMonths(t){this.histMonths=t,this.loadHistory()}renderBills(){return this.billsSt==="loading"?rt(4):this.billsSt==="error"?S("error","warning",s("לא ניתן לטעון את החיובים"),{label:s("נסה שוב"),run:()=>void this.loadBills()}):this.billsSt==="empty"?S("empty","bolt",s("אין חיובים לחשבון הזה"),{label:s("הפקת חיוב"),primary:!0,run:()=>this.createOpen=!0}):Ue(this.bills,{phone:this.phone,compact:!0})}};et([y()],Z.prototype,"accountId",2);et([y()],Z.prototype,"tab",2);et([c()],Z.prototype,"st",2);et([c()],Z.prototype,"err",2);et([c()],Z.prototype,"status",2);et([c()],Z.prototype,"hist",2);et([c()],Z.prototype,"histMonths",2);et([c()],Z.prototype,"histSt",2);et([c()],Z.prototype,"bills",2);et([c()],Z.prototype,"billsSt",2);et([c()],Z.prototype,"createOpen",2);et([c()],Z.prototype,"flash",2);Z=et([T("elec-account-page")],Z);var gi=Object.defineProperty,wi=Object.getOwnPropertyDescriptor,st=(t,e,a,r)=>{for(var i=r>1?void 0:r?wi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&gi(e,a,i),i};function yi(t){return[{key:"name",label:s("מונה"),render:e=>e.name,foot:()=>s("צריכת החשבון")},{key:"kwh",label:s("צריכה (קוט״ש)"),kind:"num",render:e=>k(e.kwh),foot:()=>n`<span part=${t.negative?"bad":d} data-formula-result>${k(t.result_kwh??0)}</span>`}]}let H=class extends Ot{constructor(){super(...arguments),this.meters=[],this.tokens=[],this.preset="custom",this.mode="builder",this.text="",this.textIssues=[],this.selected=-1,this.menu=!1,this.mainId="",this.pctVal="30",this.preview=null,this.previewErr="",this.skin=new Wt(this),this.seq=0,this.timer=0,this.lastKey="",this.nameOf=t=>this.meters.find(e=>e.id===t)?.name??t,this.idOf=t=>this.meters.find(e=>e.name.trim()===t.trim())?.id??null,this.lastOf=t=>this.meters.find(e=>e.id===t)?.last_period_kwh??null}willUpdate(t){t.has("meters")&&!this.mainId&&(this.mainId=this.meters[0]?.id??""),t.has("tokens")&&this.tokens.length&&(this.preset=Je(this.tokens,this.meters.map(e=>e.id)))}updated(t){t.has("tokens")&&(this.selected=Math.min(this.selected,this.tokens.length-1),this.mode==="text"&&!this.textIssues.length&&(this.text=ts(this.tokens,this.nameOf)),this.scheduleCheck())}parse(){return Me(this.tokens)}emit(t,e=this.preset){this.preset=e,this.tokens=t,this.selected=-1;const a=Me(t),r={tokens:t,ast:a.ast,valid:!a.issues.length&&!!a.ast,preset:e};this.dispatchEvent(new CustomEvent("change",{detail:r,bubbles:!0,composed:!0}))}edit(t){this.emit(t,Je(t,this.meters.map(e=>e.id)))}scheduleCheck(){window.clearTimeout(this.timer);const t=this.parse(),e=JSON.stringify(t.ast);if(!t.ast||t.issues.length){this.preview=null,this.previewErr="",this.lastKey="";return}if(e===this.lastKey){this.emitChecked();return}this.timer=window.setTimeout(()=>void this.runCheck(t.ast,e),150)}async runCheck(t,e){const a=++this.seq;try{const r=await f().checkFormula(t);if(a!==this.seq)return;this.lastKey=e,this.preview=r,this.previewErr=""}catch(r){if(a!==this.seq)return;this.preview=null,this.previewErr=I(r)}this.emitChecked()}emitChecked(){const t=!!this.preview&&!this.preview.negative&&!this.previewErr;this.dispatchEvent(new CustomEvent("checked",{detail:{ok:t,result:this.preview?.result_kwh??null,negative:this.preview?.negative??!1,error:this.previewErr},bubbles:!0,composed:!0}))}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}applyPreset(t){const e=this.meters.map(r=>r.id);if(t==="custom"){this.preset="custom";return}const a=t==="pct"?Te("pct",[this.mainId||e[0]],{pct:this.pctVal}):Te(t,e,{main:this.mainId});this.emit(a,t)}add(t){const e=[...this.tokens],a=this.selected>=0?this.selected+1:e.length;e.splice(a,0,t),this.edit(e),this.selected=a}addMeter(t){this.menu=!1,this.add({t:"m",id:t})}addOp(t){this.add({t:"op",v:t})}togglePercent(){const t=this.selected>=0?this.selected:this.tokens.length-1,e=this.tokens[t];if(e?.t!=="n")return;const a=[...this.tokens];a[t]={...e,pct:!e.pct},this.edit(a),this.selected=t}backspace(){const t=[...this.tokens],e=this.selected>=0?this.selected:t.length-1;e<0||(t.splice(e,1),this.edit(t),this.selected=Math.min(e-1,t.length-1))}addNumber(t,e){this.add({t:"n",v:t,pct:e})}setMode(t){t!==this.mode&&(t==="text"?(this.text=ts(this.tokens,this.nameOf),this.textIssues=[]):this.textIssues.length&&(this.textIssues=[]),this.mode=t)}onText(t){this.text=t.target.value;const e=Ea(this.text,this.idOf);if(this.textIssues=e.issues,!e.issues.length)this.edit(e.toks);else{const a={tokens:this.tokens,ast:null,valid:!1,preset:this.preset};this.dispatchEvent(new CustomEvent("change",{detail:a,bubbles:!0,composed:!0}))}}tok(t,e,a){const r=`tok ${t.t==="m"?"m":t.t==="op"?"op":"k"} ${a.has(e)?"bad":""} ${this.selected===e?"sel":""}`,i=()=>this.selected=this.selected===e?-1:e;if(t.t==="m"){const l=this.lastOf(t.id);return n`<button type="button" class=${r} data-tok="meter" aria-pressed=${this.selected===e} @click=${i}>${this.nameOf(t.id)}${l!==null?n`<small class="num">${k(l)}</small>`:d}</button>`}return t.t==="op"?n`<button type="button" class=${r} data-tok="op" aria-pressed=${this.selected===e} aria-label=${t.v==="*"?s("כפל"):t.v==="-"?s("מינוס"):t.v==="+"?s("פלוס"):t.v==="/"?s("חילוק"):t.v} @click=${i}>${t.v==="*"?"×":t.v==="-"?"−":t.v==="/"?"÷":t.v}</button>`:n`<button type="button" class=${r} data-tok="num" aria-pressed=${this.selected===e} @click=${i}><span class="num">${t.v}${t.pct?"%":""}</span></button>`}render(){const t=this.parse(),e=new Set(t.issues.map(p=>p.at).filter(p=>p>=0)),a=this.preview,r=!!a?.negative,i=this.mode==="text"&&this.textIssues.length?this.textIssues.map(p=>p.message):t.issues.map(p=>p.message),l=i.length||r||this.previewErr,o=!i.length&&!r&&!this.previewErr&&!!t.ast&&!!a,h=this.tokens.length?Sa(this.tokens,this.nameOf):"",v=t.warnings;return n`<div data-elec="formula-editor" data-formula-state=${l?"error":o?"ok":"pending"} data-preset=${this.preset}>
      <div class="presets" role="group" aria-label=${s("תבנית נוסחה")}>
        ${Ca.map(p=>n`<button type="button" class="preset" data-preset-btn=${p.id} aria-pressed=${this.preset===p.id} @click=${()=>this.applyPreset(p.id)}><b>${p.label}</b><span>${p.hint}</span></button>`)}
      </div>
      ${this.preset==="mainsub"||this.preset==="pct"?n`<div class="row">
            <div class="fld" style="min-inline-size:200px"><label for="main">${this.preset==="pct"?s("מונה"):s("מונה ראשי")}</label>
              <select id="main" data-preset-main @change=${p=>{this.mainId=p.target.value,this.applyPreset(this.preset)}}>
                ${this.meters.map(p=>n`<option value=${p.id} ?selected=${p.id===this.mainId}>${p.name}</option>`)}
              </select></div>
            ${this.preset==="pct"?n`<div class="fld" style="inline-size:120px"><label for="pct">${s("אחוז")}</label><input id="pct" class="ltr" data-preset-pct inputmode="decimal" .value=${this.pctVal} @input=${p=>{this.pctVal=p.target.value,Number(this.pctVal)>0&&this.applyPreset("pct")}} /></div>`:d}
          </div>`:d}
      <div class="row"><b class="h3">${s("הנוסחה")}</b><span class="sp"></span>
        <sw-segmented label=${s("מצב עריכה")} value=${this.mode} @change=${p=>{p.stopPropagation(),this.setMode(p.detail.value)}}
        .options=${[{value:"builder",label:s("בונה"),attrs:{"data-mode":"builder"}},{value:"text",label:s("טקסט"),attrs:{"data-mode":"text"}}]}></sw-segmented>
      </div>
      ${this.mode==="text"?n`<textarea class="code ${this.textIssues.length?"err":""}" data-text aria-label=${s("נוסחה בטקסט")} dir="ltr" spellcheck="false" .value=${this.text} @input=${this.onText}></textarea>
            <div class="mut">${s("שמות מונים בסוגריים מרובעים. פעולות: + − × ( ) ומספרים או אחוזים.")}</div>`:n`<div class="expr ${i.length||r?"err":""}" data-expr>
              ${this.tokens.length?this.tokens.map((p,b)=>this.tok(p,b,e)):n`<span class="mut">${s("הוסיפו מונה או בחרו תבנית")}</span>`}
            </div>
            <div class="pal">
              <button type="button" class="btn" data-add-meter aria-expanded=${this.menu} aria-haspopup="listbox" @click=${()=>this.menu=!this.menu}>${s("+ מונה")} ▾</button>
              ${["+","-","*"].map(p=>n`<button type="button" class="btn" data-op=${p} aria-label=${p==="+"?s("פלוס"):p==="-"?s("מינוס"):s("כפל")} @click=${()=>this.addOp(p)}>${p==="*"?"×":p==="-"?"−":p}</button>`)}
              <button type="button" class="btn" data-op="percent" aria-label=${s("אחוז")} @click=${()=>this.togglePercent()}>%</button>
              <button type="button" class="btn" data-op="(" aria-label=${s("סוגר פותח")} @click=${()=>this.addOp("(")}>(</button>
              <button type="button" class="btn" data-op=")" aria-label=${s("סוגר סוגר")} @click=${()=>this.addOp(")")}>)</button>
              <sw-button data-number-btn @click=${()=>this.dispatchEvent(new CustomEvent("number-request",{bubbles:!0,composed:!0}))}>${s("מספר")}</sw-button>
              <span class="sp"></span>
              <sw-button variant="ghost" data-backspace @click=${()=>this.backspace()}>⌫ ${s("מחיקה")}</sw-button>
            </div>
            ${this.menu?n`<div class="menu" role="listbox" data-meter-menu>${this.meters.map(p=>n`<button type="button" role="option" data-meter-option=${p.id} @click=${()=>this.addMeter(p.id)}><span>${p.name}</span>${p.last_period_kwh!==null?n`<span class="mut num">${k(p.last_period_kwh)}</span>`:d}</button>`)}</div>`:d}`}
      ${h?n`<div class="mut" data-sentence>${h}</div>`:d}
      ${i.map(p=>C("err",p))}
      ${v.map(p=>C("warn",p))}
      ${r&&a?C("err",n`${s("התוצאה שלילית בתקופה האחרונה")} (${u(k(a.result_kwh??0))} ${s("קוט״ש")}). ${s("בדקו את הסימנים בנוסחה.")}`):d}
      ${this.previewErr?C("err",this.previewErr):d}
      ${o?C("ok",s("הנוסחה תקינה")):d}
      ${a&&!i.length?this.renderPreview(a):d}
    </div>`}renderPreview(t){return n`<div class="card soft" data-formula-preview>
      <div class="hd"><b class="h3">${s("בדיקה על {period}",{period:t.period_from?`${E(t.period_from)} - ${E(t.period_to)}`:s("התקופה האחרונה")})}</b></div>
      <sw-table bare static-rows class="t" .columns=${yi(t)} .rows=${t.rows}></sw-table>
    </div>`}};H.styles=[wt,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      textarea.code {
        min-block-size: 76px;
        font-size: var(--sw-fs-lg);
      }
    `];st([y({attribute:!1})],H.prototype,"meters",2);st([y({attribute:!1})],H.prototype,"tokens",2);st([c()],H.prototype,"preset",2);st([c()],H.prototype,"mode",2);st([c()],H.prototype,"text",2);st([c()],H.prototype,"textIssues",2);st([c()],H.prototype,"selected",2);st([c()],H.prototype,"menu",2);st([c()],H.prototype,"mainId",2);st([c()],H.prototype,"pctVal",2);st([c()],H.prototype,"preview",2);st([c()],H.prototype,"previewErr",2);H=st([T("elec-formula-editor")],H);function Y(t){const e=(t.device_name??"").trim(),a=(t.entity_name??"").trim()||t.name;return t.name&&t.name!==a&&t.name!==e?{primary:t.name,secondary:[...new Set([e,a].filter(i=>i&&i!==t.name))].join(" · ")}:{primary:e||a,secondary:e&&a!==e?a:""}}function Bs(t){return[t.name,t.device_name,t.entity_name].filter(Boolean).join(" ").toLowerCase()}const cs=120;function he(t,e){const a=t.trim(),r=a.toLocaleLowerCase(),i=!!a&&e.some(l=>l.trim().toLocaleLowerCase()===r);return a?a.length>cs?{name:a,error:s("השם ארוך מדי (עד {max} תווים)",{max:cs}),duplicate:i}:i?{name:a,error:Ls,duplicate:i}:{name:a,error:"",duplicate:i}:{name:a,error:s("צריך להזין שם למונה"),duplicate:!1}}const Ls=s("קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם"),_i=s("השם החדש יופיע במסמכים חדשים. חשבוניות שכבר הונפקו לא ישתנו.");var ki=Object.defineProperty,xi=Object.getOwnPropertyDescriptor,ot=(t,e,a,r)=>{for(var i=r>1?void 0:r?xi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&ki(e,a,i),i};let Q=class extends Ot{constructor(){super(...arguments),this.bubbleSkin=new Wt(this),this.mode="register",this.multi=!0,this.sensors=!1,this.selected=[],this.meters=null,this.q="",this.area="",this.items=[],this.phase="loading",this.error="",this.rejected=null,this.timer=0,this.seq=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}updated(t){t.has("meters")&&t.get("meters")!==void 0&&this.mode==="choose"&&this.load()}async load(){const t=++this.seq;this.phase="loading";try{const e=this.mode==="choose"?await this.loadChoose():this.fromCandidates(await Xe(this.q,this.area||void 0));if(t!==this.seq)return;this.items=e,this.phase="ready"}catch(e){if(t!==this.seq)return;this.error=ct(e),this.phase="error"}}async loadChoose(){const[t,e]=await Promise.all([this.meters?Promise.resolve(this.meters):Le(),this.sensors?Xe("").catch(()=>[]):Promise.resolve([])]);return[...this.fromMeters(t),...this.fromSensors(e)]}fromCandidates(t){return t.map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.already_added?"added":e.verdict,message:e.already_added?"":Ee(e),sensor:!1}))}fromMeters(t){return t.map(e=>({id:e.id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:`${W(e.reading_kwh)} kWh`,verdict:e.status==="reporting"?"ok":"warn",message:e.status==="stale"?s("המונה לא מדווח כרגע"):e.status==="paused"?s("המונה מושהה"):"",sensor:!1,tag:e.status==="stale"?s("לא מדווח"):e.status==="paused"?s("מושהה"):void 0}))}fromSensors(t){return t.filter(e=>e.verdict!=="ok"&&!e.already_added).map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.verdict==="warn"?"warn":"rejected",message:e.verdict==="warn"?`${Ee(e)} ${s("צריך להוסיף אותו קודם במסך המונים.")}`:Ee(e),sensor:!0}))}listed(){if(this.phase!=="ready")return[];if(this.mode!=="choose")return this.items;const t=this.q.trim().toLowerCase();return this.items.filter(e=>(!this.area||e.area===this.area)&&(!t||Bs({name:e.name,device_name:e.device,entity_name:e.entity}).includes(t)||e.area.toLowerCase().includes(t)))}onSearch(t){this.q=t.target.value,this.mode!=="choose"&&(window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.load(),250))}onArea(t){this.area=t.target.value,this.mode!=="choose"&&this.load()}off(t){return t.sensor||t.verdict==="rejected"||t.verdict==="added"}toggle(t){if(this.off(t)){this.rejected=t.verdict==="added"?null:t;return}this.rejected=null;const e=this.selected.includes(t.id),a=this.multi?e?this.selected.filter(i=>i!==t.id):[...this.selected,t.id]:e?[]:[t.id];this.selected=a;const r={};for(const i of a){const l=this.items.find(o=>o.id===i);l&&(r[i]=Y({name:l.name,device_name:l.device,entity_name:l.entity}).primary)}this.dispatchEvent(new CustomEvent("change",{detail:{selected:a,names:r},bubbles:!0,composed:!0}))}chip(t){return t.verdict==="ok"?n`<span class="chip c-ok" data-verdict="ok">${s("מתאים")}</span>`:t.verdict==="warn"?n`<span class="chip c-warn" data-verdict="warn">${t.tag??s("אזהרה")}</span>`:t.verdict==="added"?n`<span class="chip c-acc" data-verdict="added">${s("נוסף")}</span>`:n`<span class="chip c-err" data-verdict="rejected">${s("לא מתאים")}</span>`}render(){const t=this.mode==="choose",e=[...new Set(this.items.map(r=>r.area).filter(Boolean))],a=this.listed();return n`
      <div class="head">
        <label class="inp">
          <sw-icon name="search" size="16"></sw-icon>
          <input type="search" data-picker-search placeholder=${t?s("חיפוש מונה לפי שם"):s("חיפוש לפי שם")} aria-label=${t?s("חיפוש מונה לפי שם"):s("חיפוש לפי שם")} .value=${this.q} @input=${this.onSearch} />
        </label>
        <label class="inp">
          <select data-picker-area aria-label=${s("אזור")} @change=${this.onArea}>
            <option value="" ?selected=${!this.area}>${s("כל האזורים")}</option>
            ${[...new Set([...e,this.area].filter(Boolean))].map(r=>n`<option value=${r} ?selected=${r===this.area}>${r}</option>`)}
          </select>
        </label>
      </div>
      ${this.rejected?n`<div class="alert err" role="alert" data-picker-reject><span class="x" aria-hidden="true">!</span><div><b>${Y({name:this.rejected.name,device_name:this.rejected.device,entity_name:this.rejected.entity}).primary}</b> ${s("לא נבחר.")} ${this.rejected.message}</div></div>`:d}
      ${this.phase==="loading"?n`<sw-state-panel state="loading" compact></sw-state-panel>`:d}
      ${this.phase==="error"?n`<sw-state-panel state="error" compact heading=${t?s("לא ניתן לטעון את המונים"):s("לא ניתן לטעון את החיישנים")} hint=${this.error} actionLabel=${s("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`:d}
      ${this.phase==="ready"&&!a.length?n`<sw-state-panel icon="bolt" state="empty" compact data-no-match heading=${t?this.items.length?s("לא נמצא מונה בשם הזה"):s("אין מונים עדיין"):s("לא נמצאו חיישנים")}></sw-state-panel>`:d}
      ${a.length?n`<div class="list scroll" role="listbox" aria-multiselectable=${this.multi?"true":"false"} aria-label=${t?s("מונים"):s("חיישנים")} data-picker-list>
            ${a.map(r=>{const i=this.selected.includes(r.id),l=this.off(r),o=Y({name:r.name,device_name:r.device,entity_name:r.entity});return n`<button type="button" class="li pick ${i?"sel":""} ${l?"dis":""} ${this.rejected?.id===r.id?"flag":""}" role="option" aria-selected=${i?"true":"false"} aria-disabled=${l?"true":"false"} data-picker-item=${r.id} data-verdict=${r.verdict} ?data-sensor=${r.sensor} @click=${()=>this.toggle(r)}>
                <span class="check ${i?"on":""} ${l?"dis":""}">${i?n`<sw-icon name="check" size="14"></sw-icon>`:d}</span>
                <span class="grow">
                  <div class="t1" data-picker-name>${o.primary}</div>
                  ${o.secondary?n`<div class="t2 ent" data-picker-entity title=${s("שם הישות")}>${o.secondary}</div>`:d}
                  <div class="t2">${r.area}${r.area&&r.value?" · ":""}<span class="num">${r.value}</span></div>
                  ${r.message&&(r.verdict==="warn"||r.verdict==="rejected")?n`<div class="t2 wrap" style="color:${r.verdict==="warn"?"var(--sw-warning-text)":"var(--sw-danger-text)"}">${r.message}</div>`:d}
                </span>
                ${this.chip(r)}
              </button>`})}
          </div>`:d}
    `}};Q.styles=[wt,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-inline-size: 0;
      }
      .head {
        display: flex;
        gap: 10px;
        align-items: stretch;
      }
      .head .inp:first-child {
        flex: 1;
      }
      .head .inp:last-child {
        flex: 0 1 190px;
      }
      .check {
        flex: none;
        inline-size: 20px;
        block-size: 20px;
        border: 2px solid var(--sw-border-strong);
        border-radius: var(--sw-r-xs);
        display: grid;
        place-items: center;
        color: var(--sw-text-inverse);
      }
      .check.on {
        background: var(--sw-accent);
        border-color: var(--sw-accent);
      }
      .check.dis {
        opacity: 0.4;
      }
      .scroll {
        max-block-size: min(46vh, 420px);
        overflow: auto;
      }
      .li .t2.ent {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .li.pick[aria-disabled='true'] {
        cursor: help;
      }
      .li.pick.flag {
        border-color: var(--sw-danger);
        opacity: 1;
      }
      @media (max-width: 600px) {
        .head {
          flex-direction: column;
        }
        .head .inp:last-child {
          flex: 1;
        }
      }
    `];ot([y()],Q.prototype,"mode",2);ot([y({type:Boolean})],Q.prototype,"multi",2);ot([y({type:Boolean})],Q.prototype,"sensors",2);ot([y({attribute:!1})],Q.prototype,"selected",2);ot([y({attribute:!1})],Q.prototype,"meters",2);ot([c()],Q.prototype,"q",2);ot([c()],Q.prototype,"area",2);ot([c()],Q.prototype,"items",2);ot([c()],Q.prototype,"phase",2);ot([c()],Q.prototype,"error",2);ot([c()],Q.prototype,"rejected",2);Q=ot([T("elec-meter-picker")],Q);var Ei=Object.defineProperty,Si=Object.getOwnPropertyDescriptor,x=(t,e,a,r)=>{for(var i=r>1?void 0:r?Si(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Ei(e,a,i),i};const ze=[s("בחירת מונים"),s("נוסחת החשבון"),s("מחיר ומע״מ"),s("תקופת חיוב"),s("כרטיס לקוח"),s("סיכום והפקה")],Ci=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,hs=()=>({name:"",customer_number:"",tax_id:"",address:"",phone:"",email:"",notes:""});let _=class extends tt{constructor(){super(...arguments),this.accountId="",this.loadSt="loading",this.step=1,this.reached=1,this.meters=[],this.tariffs=[],this.vat=null,this.settings=null,this.customers=[],this.nextNo="",this.meterIds=[],this.tokens=[],this.formulaValid=!1,this.formulaChecked=!1,this.tariffId="",this.tariffOpen=!1,this.tf={name:"",price:"",mode:"ex_vat",from:"",err:{},busy:!1,error:""},this.months=1,this.anchorDay=1,this.anchorMonth=1,this.firstStart="",this.custMode="new",this.custQ="",this.existingId="",this.nc=hs(),this.ncErr={},this.accName="",this.accNameErr="",this.auto="draft",this.afterSave="draft",this.saving=!1,this.saveErr="",this.sampleResult=null,this.numOpen=!1,this.numVal="",this.numPct=!0,this.numErr="",this.account=null,this.createdCustomerId="",this.draftPossible=()=>!!this.lastPeriod(),this.onFormula=t=>{this.tokens=t.detail.tokens,this.formulaValid=t.detail.valid,this.formulaChecked=!1},this.onChecked=t=>{this.formulaChecked=t.detail.ok&&this.formulaValid,this.sampleResult=t.detail.result}}connectedCallback(){super.connectedCallback(),this.init()}get edit(){return!!this.accountId}async init(){this.loadSt="loading";const t=j();try{const e=f(),[a,r,i,l,o,h]=await Promise.all([Oa(),e.listTariffs(),e.getVat(),e.getSettings().catch(()=>null),t.view?e.listCustomers().catch(()=>[]):Promise.resolve([]),e.nextCustomerNumber().catch(()=>"")]);if(this.meters=a,this.tariffs=r,this.vat=i,this.settings=l,this.customers=o,this.nextNo=h,this.nc={...hs(),customer_number:h},this.tf={...this.tf,mode:l?.default_price_mode??"ex_vat",from:it()},this.firstStart=it(),r.length===1&&(this.tariffId=r[0].id),this.edit){const v=await e.getAccount(this.accountId);this.account=v,this.meterIds=v.formula.meter_ids,this.tokens=Pa(v.formula.ast),this.formulaValid=!0,this.tariffId=v.tariff.id,this.months=v.period_months,this.anchorDay=v.period_anchor_day,this.anchorMonth=v.period_anchor_month,this.firstStart=v.first_period_start,this.auto=v.auto_mode,this.accName=v.name,this.existingId=v.customer?.id??"",this.custMode="existing",this.reached=6}this.loadSt="ready"}catch{this.loadSt="error"}}chosen(){return this.meterIds.map(t=>this.meters.find(e=>e.id===t)).filter(t=>!!t)}tariff(){return this.tariffs.find(t=>t.id===this.tariffId)}cust(){if(this.custMode==="existing"){const t=this.customers.find(e=>e.id===this.existingId)??(this.account?{name:Rt(this.account),customer_number:this.account.customer?.customer_number??zs,account_count:1}:null);return t?{name:t.name,number:t.customer_number,count:t.account_count}:{name:"",number:this.nextNo,count:0}}return{name:this.nc.name,number:this.nc.customer_number||this.nextNo,count:0}}canNext(){switch(this.step){case 1:return this.meterIds.length>0;case 2:return this.formulaValid&&this.formulaChecked;case 3:return!!this.tariffId&&!!this.vat?.current;case 4:return V(this.firstStart)&&this.anchorDay>=1&&this.anchorDay<=28;case 5:return!0;default:return!0}}goStep(t){t<1||t>6||t>this.reached||(this.step=t)}next(){this.step===5&&!this.validateStep5()||!this.canNext()||this.step>=6||(this.step===1&&this.enterFormula(),this.step+=1,this.reached=Math.max(this.reached,this.step),this.step===2&&(this.formulaChecked=!1))}enterFormula(){this.tokens.every(e=>e.t!=="m"||this.meterIds.includes(e.id))&&this.tokens.some(e=>e.t==="m")||(this.tokens=Te("sum",this.meterIds),this.formulaValid=!0,this.formulaChecked=!1)}validateStep5(){this.ncErr={},this.accNameErr="";let t=!0;return this.accName.trim()||(this.accNameErr=s("צריך לתת שם לחשבון"),t=!1),this.edit||(this.custMode==="new"?(this.nc.name.trim()||(this.ncErr={...this.ncErr,name:s("צריך לכתוב שם ללקוח")},t=!1),this.nc.email&&!Ci.test(this.nc.email)&&(this.ncErr={...this.ncErr,email:s("כתובת דוא״ל לא תקינה")},t=!1),/^\d{1,9}$/.test(this.nc.customer_number)||(this.ncErr={...this.ncErr,customer_number:s("מספר לקוח הוא ספרות בלבד")},t=!1)):this.existingId||(t=!1)),t}async save(){if(this.saving)return;const t=this.tariff(),e=Me(this.tokens).ast;if(!t||!e)return;this.saving=!0,this.saveErr="";const a=f();try{if(this.edit&&this.account){await a.updateAccount(this.account.id,this.account.revision,{name:this.accName.trim(),formula:{ast:e},tariff_id:this.tariffId,auto_mode:this.auto}),J(M.account(this.account.id));return}let r=this.existingId;if(this.custMode==="new"){if(!this.createdCustomerId)try{const l=await a.createCustomer({name:this.nc.name.trim(),customer_number:this.nc.customer_number,address:this.nc.address,phone:this.nc.phone,email:this.nc.email,tax_id:this.nc.tax_id,notes:this.nc.notes});this.createdCustomerId=l.id}catch(l){const o=Vt(l);this.ncErr=Object.keys(o).length?o:{customer_number:I(l)},!Object.keys(o).length&&!za(l)&&(this.ncErr={name:I(l)}),this.step=5;return}r=this.createdCustomerId}const i=await a.createAccount({name:this.accName.trim(),customer_id:r,formula:{ast:e},tariff_id:this.tariffId,period_months:this.months,period_anchor_day:this.anchorDay,period_anchor_month:this.months===2?this.anchorMonth:1,first_period_start:this.firstStart,auto_mode:this.auto},this.draftPossible()?this.afterSave:"none");i.billError&&Na(s("החשבון נשמר, אבל לא נוצרה טיוטה: {error}",{error:i.billError})),J(M.account(i.account.id))}catch(r){this.saveErr=I(r)}finally{this.saving=!1}}lastPeriod(){const t=it(),e=Mt(t,this.months,this.anchorDay,this.months===2?this.anchorMonth:1),a=se(e.from,-1);return!V(this.firstStart)||a<this.firstStart?null:{from:this.firstStart>Mt(a,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from?this.firstStart:Mt(a,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from,to:a}}renderStep1(){const t=this.chosen();return n`<elec-meter-picker mode="choose" multi sensors .meters=${this.meters} .selected=${this.meterIds} data-meter-picker
        @change=${e=>this.meterIds=e.detail.selected}></elec-meter-picker>
      <div class="row" data-chosen><span class="chip c-acc nodot">${t.length===1?s("נבחרו 1 מונה"):s("נבחרו {n} מונים",{n:t.length})}</span><span class="mut">${t.map(e=>Y(e).primary).join(", ")}</span></div>`}renderStep2(){return n`<elec-formula-editor .meters=${this.chosen()} .tokens=${this.tokens} @change=${this.onFormula} @checked=${this.onChecked} @number-request=${()=>{this.numOpen=!0,this.numErr=""}}></elec-formula-editor>`}confirmNumber(){const t=this.numVal.trim().replace(",",".");if(!/^\d+(\.\d+)?$/.test(t)||Number(t)<=0){this.numErr=s("צריך להקליד מספר גדול מאפס");return}if(this.numPct&&Number(t)>1e3){this.numErr=s("האחוז גדול מדי");return}this.numOpen=!1,this.numErr="",this.renderRoot.querySelector("elec-formula-editor")?.addNumber(t,this.numPct),this.numVal=""}renderNumberDialog(){return n`<elec-dialog heading=${s("הוספת מספר")} ?open=${this.numOpen} data-number-dialog @close=${()=>this.numOpen=!1}>
      <div class="fld"><label for="numv">${s("ערך")}</label>
        <input id="numv" class="ltr ${this.numErr?"err":""}" data-number-input inputmode="decimal" .value=${this.numVal} @input=${t=>{this.numVal=t.target.value,this.numErr=""}} @keydown=${t=>t.key==="Enter"&&this.confirmNumber()} />
        ${this.numErr?n`<div class="msg" role="alert">${this.numErr}</div>`:d}</div>
      <sw-segmented label=${s("סוג")} value=${this.numPct?"pct":"num"} @change=${t=>this.numPct=t.detail.value==="pct"}
        .options=${[{value:"pct",label:s("אחוז"),attrs:{"data-number-kind":"pct"}},{value:"num",label:s("מספר"),attrs:{"data-number-kind":"num"}}]}></sw-segmented>
      <sw-button variant="primary" slot="actions" data-number-ok @click=${()=>this.confirmNumber()}>${s("הוספה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.numOpen=!1}>${s("ביטול")}</sw-button>
    </elec-dialog>`}exOf(t){const e=t.current,a=this.vat?.current?Number(this.vat.current.rate_percent)/100:0,r=e?Number(e.price):0;return e?.price_mode==="inc_vat"?{ex:r/(1+a),inc:r,vat:a}:{ex:r,inc:r*(1+a),vat:a}}renderStep3(){const t=this.tariff(),e=this.vat?.current;return n`${e?d:C("err",n`${s("לא הוגדר שיעור מע״מ.")} <a class="lnk" href=${N.settings("prices")}>${s("הגדרת שיעור מע״מ")}</a>`)}
      ${this.tariffs.length?n`<div class="list" role="radiogroup" aria-label=${s("תעריף")} data-tariff-list>
        ${this.tariffs.map(a=>n`<label class="li ${a.id===this.tariffId?"sel":""}" data-tariff-row=${a.id}><input type="radio" name="tariff" .checked=${a.id===this.tariffId} @change=${()=>this.tariffId=a.id} /><span class="ind"></span>
          <div class="grow"><div class="t1">${a.name}</div><div class="t2">${a.current?.price_mode==="inc_vat"?s("הוזן כולל מע״מ"):s("הוזן לפני מע״מ")} ${s("· בתוקף מ-")}${u(E(a.current?.effective_from??""))}</div></div>${a.kind==="tou"?n`<span class="chip c-acc nodot">${s("לפי שעות")}</span>`:n`<b class="num">${q(a.current?.price??0)} ₪</b>`}</label>`)}</div>
        <div class="row"><sw-button variant="ghost" size="sm" data-new-tariff @click=${()=>this.tariffOpen=!0}>${s("+ תעריף חדש")}</sw-button></div>`:S("empty","bolt",s("אין תעריפים עדיין"),{label:s("+ תעריף חדש"),primary:!0,run:()=>this.tariffOpen=!0})}
      ${t&&e?this.priceCard(t):d}`}priceCard(t){if(t.kind==="tou"){const i=t.current?.definition;return n`<div class="card soft" data-price-card data-kind="tou"><dl class="kv"><dt>${s("תעריף")}</dt><dd>${s("לפי שעות (תעו״ז)")}${i?n`: ${i.bands.map(l=>L("bands",l,t.current?.names_en)).join(" / ")}, ${i.seasons.map(l=>L("seasons",l,t.current?.names_en)).join(" / ")}`:d}</dd>
        <dt>${s("מע״מ")}</dt><dd>${u(es(this.vat?.current?.rate_percent??0))} <span class="mut">${s("(מההגדרות)")}</span></dd></dl>
        <div class="mut" style="margin-block-start:8px">${s("הסכום מחושב לפי שעות הצריכה בפועל, בכל פס ועונה במחיר שלהם.")}</div></div>`}const e=this.exOf(t),a=this.sampleKwh(),r=t.current?.price_mode==="inc_vat"?mt(a*e.inc):mt(mt(a*e.ex)+mt(mt(a*e.ex)*e.vat));return n`<div class="card soft" data-price-card><dl class="kv"><dt>${s("מחיר לקוט״ש לפני מע״מ")}</dt><dd>${u(q(e.ex)+" ₪")}</dd><dt>${s("מע״מ")}</dt><dd>${u(es(this.vat?.current?.rate_percent??0))} <span class="mut">${s("(מההגדרות)")}</span></dd><dt>${s("מחיר לקוט״ש כולל מע״מ")}</dt><dd>${u(q(e.inc)+" ₪")}</dd>
      ${a?n`<dt>${s("לדוגמה,")} ${Re(se(Mt(it(),1,1,1).from,-1))}</dt><dd>${u(k(a))} ${s("קוט״ש =")} ${u(k(r)+" ₪")}</dd>`:d}</dl></div>`}sampleKwh(){return this.sampleResult!==null&&this.sampleResult>0?this.sampleResult:0}periodColumns(t){return[{key:"period",label:s("תקופה"),render:e=>n`<span class="num">${vt(e.from,e.to)}</span>`},{key:"number",label:s("מספר חיוב"),render:e=>n`<span class="num">${ss(e.to,t,"")}</span>`}]}renderStep4(){const t=this.months===2?this.anchorMonth:1,e=V(this.firstStart)?Da(this.firstStart,this.months,this.anchorDay,t,"",3):[],a=this.cust(),r=this.anchorDay<1||this.anchorDay>28;return n`<div class="form">
        <div class="fld"><span class="lbl" id="len">${s("אורך תקופה")}</span><sw-segmented label=${s("אורך תקופה")} ?disabled=${this.edit} value=${String(this.months)} @change=${i=>this.months=Number(i.detail.value)}
        .options=${[{value:"1",label:s("חודשית"),attrs:{"data-months":"1"}},{value:"2",label:s("דו-חודשית"),attrs:{"data-months":"2"}}]}></sw-segmented></div>
        ${this.months===2?n`<sw-field class="fld" label=${s("חודש פתיחת המחזור")}><select id="am" data-anchor-month ?disabled=${this.edit} @change=${i=>this.anchorMonth=Number(i.target.value)}>${Ia.map((i,l)=>n`<option value=${l+1} ?selected=${this.anchorMonth===l+1}>${i}</option>`)}</select></sw-field>`:d}
        <sw-field class="fld" label=${s("יום תחילת תקופה")} unit=${s("בחודש")}><input id="ad" class="ltr ${r?"err":""}" type="number" min="1" max="28" data-anchor-day aria-invalid=${r?"true":"false"} ?disabled=${this.edit} .value=${String(this.anchorDay)} @input=${i=>this.anchorDay=Number(i.target.value)} />
          ${r?n`<div class="msg" role="alert" slot="message">${s("היום חייב להיות בין 1 ל-28")}</div>`:d}</sw-field>
        <sw-field class="fld" label=${s("תחילת החיוב הראשון")}><input id="fs" type="date" lang=${ht()} class="ltr ${V(this.firstStart)?"":"err"}" aria-invalid=${V(this.firstStart)?"false":"true"} data-first-start ?disabled=${this.edit} .value=${this.firstStart} @change=${i=>this.firstStart=i.target.value} />
          ${V(this.firstStart)?d:n`<div class="msg" role="alert" slot="message">${s("צריך לבחור תאריך")}</div>`}</sw-field>
      </div>
      <div class="card flush soft"><div class="hd"><b class="h3">${s("התקופות הבאות")}</b></div>${e.length?n`<sw-table bare static-rows class="t" data-periods .columns=${this.periodColumns(a.number)} .rows=${e}></sw-table>`:n`<div class="mut" style="padding:0 16px 14px">${s("בחרו תאריך התחלה")}</div>`}</div>`}renderStep5(){const t=(i,l,o={})=>{const h=this.ncErr[i];return n`<div class="fld ${o.wide?"wide":""}"><label for="c-${i}">${l}</label>
        ${o.area?n`<textarea id="c-${i}" name=${i} .value=${this.nc[i]} placeholder=${o.ph??""} @input=${v=>this.nc={...this.nc,[i]:v.target.value}}></textarea>`:n`<input id="c-${i}" name=${i} class="${o.ltr?"ltr":""} ${h?"err":""}" aria-invalid=${h?"true":"false"} placeholder=${o.ph??""} .value=${this.nc[i]} @input=${v=>{this.nc={...this.nc,[i]:v.target.value},this.ncErr[i]&&(this.ncErr={...this.ncErr,[i]:""})}} />`}
        ${h?n`<div class="msg" role="alert" data-field-error=${i}>${h}</div>`:d}</div>`},e=this.customers.find(i=>i.id===this.existingId),a=this.custQ.trim(),r=this.customers.filter(i=>!a||i.name.includes(a)||i.customer_number.includes(a));return n`${this.edit?C("info",n`${s("הלקוח של חשבון קיים לא משתנה כאן.")} <b>${this.account?Rt(this.account):""}</b>`):n`<sw-segmented label=${s("לקוח")} style="align-self:flex-start" value=${this.custMode} @change=${i=>this.custMode=i.detail.value}
        .options=${[{value:"new",label:s("לקוח חדש"),attrs:{"data-cust-mode":"new"}},{value:"existing",label:s("לקוח קיים"),attrs:{"data-cust-mode":"existing"}}]}></sw-segmented>`}
      ${this.edit?d:this.custMode==="existing"?n`<input type="search" data-cust-search style="max-inline-size:none" aria-label=${s("חיפוש לקוח")} placeholder=${s("חיפוש לקוח")} .value=${this.custQ} @input=${i=>this.custQ=i.target.value} />
            <div class="list" role="radiogroup" aria-label=${s("לקוח קיים")} data-cust-list>${r.map(i=>n`<label class="li ${i.id===this.existingId?"sel":""}" data-cust-row=${i.id}><input type="radio" name="cust" .checked=${i.id===this.existingId} @change=${()=>this.existingId=i.id} /><span class="ind"></span><div class="grow"><div class="t1">${i.name}</div><div class="t2">${s("מספר לקוח")} ${u(i.customer_number)} · ${Ss(`{n} ${s("חשבונות")}`,{n:i.account_count})}</div></div></label>`)}
              ${r.length?d:n`<div class="mut">${s("לא נמצא לקוח")}</div>`}</div>
            ${e&&e.account_count>0?C("warn",n`${e.account_count===1?s("ללקוח יש כבר 1 חשבון."):s("ללקוח יש כבר {n} חשבונות.",{n:e.account_count})} ${s("חיובים של אותו לקוח שמסתיימים באותו חודש יקבלו סיומת רצה, למשל")} <b class="num">${ss(Mt(it(),1,1,1).to,e.customer_number,"")}/2</b>.`,"i"):d}`:n`<div class="form">${t("name",s("שם הלקוח"),{wide:!0})}${t("customer_number",s("מספר לקוח"),{ltr:!0})}${t("tax_id",s("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:s("לא חובה")})}${t("address",s("כתובת למשלוח החיוב"),{wide:!0})}${t("phone",s("טלפון"),{ltr:!0})}${t("email",s("דוא״ל"),{ltr:!0})}${t("notes",s("הערות"),{wide:!0,ph:s("לא חובה"),area:!0})}</div>`}
      <div class="fld"><label for="an">${s("שם החשבון")}</label><input id="an" name="account_name" data-account-name class="${this.accNameErr?"err":""}" .value=${this.accName} placeholder=${s("למשל: סטודיו אורן - קומה 1")} @input=${i=>{this.accName=i.target.value,this.accNameErr=""}} />
        ${this.accNameErr?n`<div class="msg" role="alert" data-field-error="account_name">${this.accNameErr}</div>`:d}</div>`}renderStep6(){const t=this.tariff(),e=this.cust(),a=this.sampleKwh(),r=t?this.exOf(t):null,i=this.tokens.map(p=>p.t==="m"?this.meters.find(b=>b.id===p.id)?.name??"":p.t==="n"?p.v+(p.pct?"%":""):p.v==="*"?"×":p.v==="-"?"−":p.v).join(" ").replace(/\( /g,"(").replace(/ \)/g,")"),l=this.settings?.payment_terms,o=this.lastPeriod(),h=r&&t?t.current?.price_mode==="inc_vat"?mt(a*r.inc):mt(mt(a*r.ex)+mt(mt(a*r.ex)*r.vat)):0,v=(p,b,m,g,B,gt=!1)=>n`<label class="li ${g?"sel":""} ${gt?"dis":""}"><input type="radio" name=${p} data-opt=${b} .checked=${g} ?disabled=${gt} @change=${B} /><span class="ind"></span><div class="grow t1">${m}</div></label>`;return n`<dl class="kv" data-summary><dt>${s("מונים")}</dt><dd>${this.chosen().map(p=>Y(p).primary).join(", ")}</dd><dt>${s("נוסחה")}</dt><dd>${i}</dd>
        <dt>${s("מחיר")}</dt><dd>${t?n`${t.name}, ${t.kind==="tou"?s("לפי שעות"):u(q(t.current?.price??0)+" ₪")} ${t.current?.price_mode==="inc_vat"?s("כולל מע״מ"):s("לפני מע״מ")}, ${s("מע״מ")} ${u(this.vat?.current?.rate_percent??"")}%`:""}</dd>
        <dt>${s("תקופה")}</dt><dd>${s("{period}, מה-{day} בחודש, החל מ-",{period:this.months===1?s("חודשית"):s("דו-חודשית"),day:this.anchorDay})}${u(E(this.firstStart))}</dd>
        <dt>${s("לקוח")}</dt><dd>${e.name}, ${s("מספר")} ${u(e.number)}</dd><dt>${s("שם החשבון")}</dt><dd>${this.accName}</dd>
        <dt>${s("תנאי תשלום")}</dt><dd data-payment>${l?l.mode==="net_days"?n`${Xs(l.days,s("ימים מיום ההפקה"),u)}`:n`${s("ב-")}${u(l.day_of_month)} ${s("בחודש")}`:"-"} <a class="lnk" href=${N.settings("business")}>${s("שינוי בהגדרות")}</a></dd></dl>
      ${a?n`<div class="card soft"><div class="hd"><b class="h3">${s("לפי הנתונים של התקופה האחרונה")}</b></div><div class="row"><span style="font-size:var(--sw-fs-2xl);font-weight:700">${u(k(a))}</span><span class="mut">${s("קוט״ש")}</span><span class="sp"></span>${t?.kind==="tou"?n`<span class="mut">${s("הסכום לפי שעות הצריכה")}</span>`:n`<span style="font-size:var(--sw-fs-2xl);font-weight:700">${u(k(h)+" ₪")}</span>`}</div></div>`:d}
      <div class="fld"><span class="lbl">${s("יצירה אוטומטית בסוף כל תקופה")}</span><div class="list" role="radiogroup" aria-label=${s("יצירה אוטומטית")}>
        ${["draft","issue","off"].map(p=>v("auto",p,Ma[p],this.auto===p,()=>this.auto=p))}</div>
        ${this.auto==="issue"?C("warn",s("החיוב יונפק ויקבל מספר בלי בדיקה שלך. אפשר לבטל או לתקן אחר כך.")):d}</div>
      ${this.edit?d:n`<div class="fld"><span class="lbl">${s("אחרי השמירה")}</span><div class="list" role="radiogroup" aria-label=${s("אחרי השמירה")}>
        ${v("after","draft",o?s("שמירה והפקת טיוטה ל{period}",{period:this.months===1?Re(o.to):vt(o.from,o.to)}):s("שמירה והפקת טיוטה (אין עדיין תקופה שהסתיימה)"),this.afterSave==="draft"&&!!o,()=>this.afterSave="draft",!o)}
        ${v("after","none",s("שמירה בלבד"),this.afterSave==="none"||!o,()=>this.afterSave="none")}</div></div>`}
      ${this.saveErr?C("err",this.saveErr):d}`}async saveTariff(){const t=this.tf,e={};if(t.name.trim()||(e.name=s("צריך לתת שם לתעריף")),Number(t.price)>0||(e.price=s("המחיר חייב להיות מספר גדול מאפס")),V(t.from)||(e.from=s("צריך לבחור תאריך")),Object.keys(e).length){this.tf={...t,err:e};return}this.tf={...t,busy:!0,error:"",err:{}};try{const a=await f().createTariff({name:t.name.trim(),price:t.price,price_mode:t.mode,effective_from:t.from});this.tariffs=[...this.tariffs,a],this.tariffId=a.id,this.tariffOpen=!1,this.tf={...this.tf,name:"",price:"",busy:!1}}catch(a){this.tf={...this.tf,busy:!1,error:I(a),err:Vt(a)}}}renderTariffDialog(){const t=this.tf,e=(a,r)=>this.tf={...this.tf,[a]:r,err:{...this.tf.err,[a]:""}};return n`<elec-dialog heading=${s("תעריף חדש")} ?open=${this.tariffOpen} data-tariff-dialog @close=${()=>this.tariffOpen=!1}>
      <div class="form">
        <sw-field class="fld wide" label=${s("שם התעריף")}><input id="tn" class="${t.err.name?"err":""}" aria-invalid=${t.err.name?"true":"false"} data-tariff-name .value=${t.name} @input=${a=>e("name",a.target.value)} />${t.err.name?n`<div class="msg" role="alert" slot="message">${t.err.name}</div>`:d}</sw-field>
        <sw-field class="fld" label=${s("מחיר לקוט״ש")} unit="₪"><input id="tp" class="ltr ${t.err.price?"err":""}" aria-invalid=${t.err.price?"true":"false"} data-tariff-price inputmode="decimal" .value=${t.price} @input=${a=>e("price",a.target.value)} />${t.err.price?n`<div class="msg" role="alert" slot="message">${t.err.price}</div>`:d}</sw-field>
        <div class="fld"><span class="lbl">${s("המחיר שהוזן")}</span><sw-segmented label=${s("סוג מחיר")} value=${t.mode} @change=${a=>this.tf={...t,mode:a.detail.value}}
        .options=${[{value:"ex_vat",label:s("לפני מע״מ"),attrs:{"data-tariff-mode":"ex_vat"}},{value:"inc_vat",label:s("כולל מע״מ"),attrs:{"data-tariff-mode":"inc_vat"}}]}></sw-segmented></div>
        <sw-field class="fld" label=${s("בתוקף מתאריך")}><input id="tf" type="date" lang=${ht()} class="ltr ${t.err.from?"err":""}" aria-invalid=${t.err.from?"true":"false"} data-tariff-from .value=${t.from} @change=${a=>e("from",a.target.value)} />${t.err.from?n`<div class="msg" role="alert" slot="message">${t.err.from}</div>`:d}</sw-field>
      </div>
      ${t.error?C("err",t.error):d}
      <sw-button variant="primary" slot="actions" data-tariff-save ?disabled=${t.busy} @click=${()=>void this.saveTariff()}>${s("שמירה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.tariffOpen=!1}>${s("ביטול")}</sw-button>
    </elec-dialog>`}render(){if(!j().manage)return n`<div class="page" data-elec="wizard" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לניהול חשבונות"))}</div>`;if(this.loadSt==="loading")return n`<div class="page" data-elec="wizard" data-state="loading">${rt(5)}</div>`;if(this.loadSt==="error")return n`<div class="page" data-elec="wizard" data-state="error">${S("error","warning",s("לא ניתן לטעון את האשף"),{label:s("נסה שוב"),run:()=>void this.init()})}</div>`;const e=this.step,a=[this.renderStep1,this.renderStep2,this.renderStep3,this.renderStep4,this.renderStep5,this.renderStep6][e-1].call(this),r=this.canNext();return n`<div class="page" data-elec="wizard" data-state="ready" data-step=${e}>
      <div class="row"><a class="btn ghost sm" href=${this.edit?N.account(this.accountId):N.accounts()} data-back>${this.edit?s("→ לחשבון"):s("→ חשבונות")}</a><b class="h2">${this.edit?s("עריכת חשבון"):s("חשבון חדש")}</b></div>
      <div class="wiz">
        <nav class="card steps" aria-label=${s("שלבי האשף")}>${ze.map((i,l)=>n`<button type="button" data-step-btn=${l+1} class="${l+1===e?"on":l+1<e?"done":""}" aria-current=${l+1===e?"step":"false"} ?disabled=${l+1>this.reached} @click=${()=>this.goStep(l+1)}><span class="n">${l+1<e?"✓":l+1}</span>${i}</button>`)}</nav>
        <div class="card col" style="gap:14px">
          <div class="pstep"><b>${s("שלב {n} מתוך 6",{n:e})}</b><span class="mut">${ze[e-1]}</span><div class="bar"><i style="inline-size:${e/6*100}%"></i></div></div>
          <b class="h2 hide-phone" data-step-title>${ze[e-1]}</b>
          ${a}
          <div class="wfoot">${e>1?n`<sw-button data-prev @click=${()=>this.step=e-1}>${s("הקודם")}</sw-button>`:n`<span></span>`}
            ${e<6?n`<sw-button variant="primary" data-next ?disabled=${!r} @click=${()=>this.next()}>${s("הבא")}</sw-button>`:n`<sw-button variant="primary" data-save ?disabled=${this.saving||!this.accName.trim()} @click=${()=>void this.save()}>${this.edit?s("שמירת שינויים"):this.afterSave==="draft"&&this.draftPossible()?s("שמירה והפקת טיוטה"):s("שמירה")}</sw-button>`}</div>
        </div>
      </div>
      ${this.renderTariffDialog()}${this.renderNumberDialog()}
    </div>`}};x([y()],_.prototype,"accountId",2);x([c()],_.prototype,"loadSt",2);x([c()],_.prototype,"step",2);x([c()],_.prototype,"reached",2);x([c()],_.prototype,"meters",2);x([c()],_.prototype,"tariffs",2);x([c()],_.prototype,"vat",2);x([c()],_.prototype,"settings",2);x([c()],_.prototype,"customers",2);x([c()],_.prototype,"nextNo",2);x([c()],_.prototype,"meterIds",2);x([c()],_.prototype,"tokens",2);x([c()],_.prototype,"formulaValid",2);x([c()],_.prototype,"formulaChecked",2);x([c()],_.prototype,"tariffId",2);x([c()],_.prototype,"tariffOpen",2);x([c()],_.prototype,"tf",2);x([c()],_.prototype,"months",2);x([c()],_.prototype,"anchorDay",2);x([c()],_.prototype,"anchorMonth",2);x([c()],_.prototype,"firstStart",2);x([c()],_.prototype,"custMode",2);x([c()],_.prototype,"custQ",2);x([c()],_.prototype,"existingId",2);x([c()],_.prototype,"nc",2);x([c()],_.prototype,"ncErr",2);x([c()],_.prototype,"accName",2);x([c()],_.prototype,"accNameErr",2);x([c()],_.prototype,"auto",2);x([c()],_.prototype,"afterSave",2);x([c()],_.prototype,"saving",2);x([c()],_.prototype,"saveErr",2);x([c()],_.prototype,"sampleResult",2);x([c()],_.prototype,"numOpen",2);x([c()],_.prototype,"numVal",2);x([c()],_.prototype,"numPct",2);x([c()],_.prototype,"numErr",2);_=x([T("elec-account-wizard")],_);var Oi=Object.defineProperty,Pi=Object.getOwnPropertyDescriptor,Gt=(t,e,a,r)=>{for(var i=r>1?void 0:r?Pi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Oi(e,a,i),i};let Lt=class extends tt{constructor(){super(...arguments),this.st="loading",this.all=[],this.filter="",this.month="",this.q=""}connectedCallback(){super.connectedCallback(),j().bills&&this.load()}async load(){this.st="loading";try{this.all=(await f().listBills()).items,this.st=this.all.length?"ready":"empty"}catch{this.st="error"}}render(){if(!j().bills)return n`<div class="page" data-elec="bills" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bills" data-state="loading">${rt(7)}</div>`;if(this.st==="error")return n`<div class="page" data-elec="bills" data-state="error">${S("error","warning",s("לא ניתן לטעון את החיובים"),{label:s("נסה שוב"),run:()=>void this.load()})}</div>`;if(this.st==="empty")return n`<div class="page" data-elec="bills" data-state="empty">${S("empty","bolt",s("אין חיובים עדיין"),{label:s("לחשבונות"),primary:!0,run:()=>J(M.accounts())})}</div>`;const t=i=>this.all.filter(l=>l.state===i).length,e=[...new Set(this.all.map(i=>i.period.to.slice(0,7)))].sort().reverse(),a=this.q.trim(),r=this.all.filter(i=>(!this.filter||i.state===this.filter)&&(!this.month||i.period.to.startsWith(this.month))&&(!a||(i.number??"").includes(a)||i.customer.name.includes(a)||i.account_name.includes(a)));return n`<div class="page" data-elec="bills" data-state=${r.length?"ready":"filtered-empty"}>
      <div class="row">
        <sw-segmented label=${s("סינון לפי מצב")} data-state-filter value=${this.filter} @change=${i=>this.filter=i.detail.value}
          .options=${[{value:"",label:s("הכול"),count:u(this.all.length),attrs:{"data-filter":""}},...Ta.map(i=>({value:i,label:Ra[i],count:u(t(i)),attrs:{"data-filter":i}}))]}></sw-segmented>
        <span class="sp"></span>
        <select data-month aria-label=${s("חודש")} style="inline-size:auto" @change=${i=>this.month=i.target.value}><option value="">${s("כל החודשים")}</option>${e.map(i=>n`<option value=${i} ?selected=${i===this.month}>${Re(`${i}-01`)}</option>`)}</select>
        <input type="search" data-search aria-label=${s("חיפוש מספר או לקוח")} placeholder=${s("חיפוש מספר או לקוח")} .value=${this.q} @input=${i=>this.q=i.target.value} />
      </div>
      ${r.length?Ue(r,{phone:this.phone}):S("empty","search",s("לא נמצאו חיובים"))}
    </div>`}};Gt([c()],Lt.prototype,"st",2);Gt([c()],Lt.prototype,"all",2);Gt([c()],Lt.prototype,"filter",2);Gt([c()],Lt.prototype,"month",2);Gt([c()],Lt.prototype,"q",2);Lt=Gt([T("elec-bills-list")],Lt);var zi=Object.defineProperty,Ni=Object.getOwnPropertyDescriptor,Zt=(t,e,a,r)=>{for(var i=r>1?void 0:r?Ni(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&zi(e,a,i),i};const U=t=>n`<span class="n">${t}</span>`;let Et=class extends Ot{constructor(){super(...arguments),this.snapshot=null,this.watermark="",this.logo="",this.hash="",this.zoom=1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=t[0].contentRect.width-(t[0].contentRect.width<520?16:40),a=Math.max(.3,Math.min(1,e/794));Math.abs(a-this.zoom)>.005&&(this.zoom=a)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=this.snapshot;if(!t)return d;const e=t.business,a=t.totals.total,r=t.bill.due_date??t.bill.expected_due_date,i=t.lines.length>1,l=new Set(t.lines.map(m=>`${m.from}|${m.to}`)).size,o=m=>m==="interpolated"||m==="carried",h=t.meters.filter(m=>o(m.start.kind)||m.end.kind!=="reading"&&m.end.reading_kwh!==null),v=t.history.previous.filter(m=>m.kwh!==null),p=v.length?v[v.length-1].kwh:null,b=this.watermark;return n`<div class="wrap" data-elec-paper>
      <div class="box" style="zoom:${this.zoom}">
        <div class="paper" style="--acc:${e.accent_color||"#2767ed"}">
          ${b?n`<div class="wm ${b==="בוטל"?"void":""}" data-watermark>${b}</div>`:d}
          <div class="ph">
            <div>
              <h1>${t.doc.title_he}</h1>
              <div class="sub">${t.doc.subtitle_he}</div>
              <div style="margin-block-start:12px">
                <b>מספר:</b> ${U(t.bill.number??"-")}${t.bill.replaces?n` <span class="sub">(מחליף את ${U(t.bill.replaces.number)})</span>`:d}<br />
                <b>תאריך הפקה:</b> ${U(E(t.bill.issue_date??"")||"-")}
              </div>
            </div>
            <div class="biz">
              <div class="info">
                <b>${e.name}</b><br />
                <span class="sub">${e.registration_no?n`ח.פ. ${U(e.registration_no)}<br />`:d}${e.address}<br />${e.phone?U(e.phone):d}${e.phone&&e.email?" · ":""}${e.email?U(e.email):d}</span>
              </div>
              <div class="logo">${this.logo?n`<img src=${this.logo} alt="" />`:(e.name||"A").slice(0,2)}</div>
            </div>
          </div>
          <div class="two">
            <div class="bx"><b>לכבוד</b><br />${t.customer.name}<br />${t.customer.address}<br />מספר לקוח: ${U(t.customer.customer_number)}<br />חשבון: ${t.account.name}</div>
            <div class="bx">
              <b>תקופת החיוב</b><br />מתאריך ${U(E(t.period.from))} עד תאריך ${U(E(t.period.to))} (${Ss("{n} ימים",{n:t.period.days})})<br />תעריף: ${t.account.tariff.name}<br />לתשלום עד: ${U(E(r??""))}
            </div>
          </div>
          <div class="big"><span>סה״כ לתשלום</span><b class="n">${k(a)} ₪</b></div>
          <table>
            <thead><tr><th>מונה</th><th class="r">קריאה בתחילת התקופה</th><th class="r">קריאה בסוף התקופה</th><th class="r">צריכה (קוט״ש)</th><th class="r">חלק</th><th class="r">לחיוב (קוט״ש)</th></tr></thead>
            <tbody>
              ${t.meters.map(m=>n`<tr data-meter=${m.meter_id}><td>${m.name}</td><td class="r" data-start-kind=${m.start.kind}>${jt(m.start.reading_kwh)}</td><td class="r">${jt(m.end.reading_kwh)}</td><td class="r">${k(m.consumption_kwh)}</td><td class="r">${ja(Number(m.coefficient))}</td><td class="r">${k(m.contribution_kwh)}</td></tr>`)}
            </tbody>
          </table>
          <div class="note">נוסחת החשבון: ${t.account.formula.sentence_he}</div>
          ${h.map(m=>{const g=m.end.kind!=="reading"&&m.end.reading_kwh!==null,B=o(m.start.kind);return n`<div class="note">${m.name}: ${g?n`קריאת סוף התקופה ב-${U(Ns(m.end.at,t.period.timezone))}`:""}${B&&g?"; ":""}${B?n`קריאת תחילת התקופה לפי ${Ds(m.start.kind)}`:""}.</div>`})}
          <table>
            <thead><tr><th>פירוט</th><th class="r">כמות</th><th class="r">מחיר ליחידה</th><th class="r">סכום (₪)</th></tr></thead>
            <tbody>
              ${t.lines.map(m=>n`<tr data-line=${m.band?.id??"flat"}><td>צריכת חשמל${m.band?` - ${m.band.name_he}${m.season?` (${m.season.name_he})`:""}`:""}${(m.band?l>1:i)?n` (${U(E(m.from))} - ${U(E(m.to))})`:d}</td><td class="r">${k(m.kwh)} קוט״ש</td><td class="r">${q(m.unit_price_ex_vat)} ₪</td><td class="r">${k(m.amount_ex_vat)}</td></tr>`)}
              <tr><td>סה״כ לפני מע״מ</td><td></td><td></td><td class="r">${k(t.totals.amount_ex_vat)}</td></tr>
              <tr><td>מע״מ ${U(t.totals.vat_breakdown[0]?.rate_percent??t.lines[0]?.vat_rate_percent??"")}%</td><td></td><td></td><td class="r">${k(t.totals.vat_amount)}</td></tr>
              <tr class="tot"><td>סה״כ לתשלום</td><td></td><td></td><td class="r">${k(a)} ₪</td></tr>
            </tbody>
          </table>
          <div class="note">
            ${t.totals.price_mode_note_he?n`${t.totals.price_mode_note_he}; המחיר לפני מע״מ מוצג מעוגל ל-4 ספרות. `:d}הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה.${p?n` צריכה בתקופה הקודמת: ${U(k(p))} קוט״ש.`:d}
          </div>
          ${t.notes.map(m=>n`<div class="note" data-note=${m.code}>${m.text_he}</div>`)}
          ${e.footer_note?n`<div class="note"><b>הערות:</b> ${e.footer_note}</div>`:d}
          ${Ke(t.history)?n`<div class="sec">השוואת צריכה</div><elec-chart print .series=${t.history} table="visible" .height=${190}></elec-chart>`:d}
          <div class="spacer"></div>
          <div class="foot"><span>הופק ב-SmplWise Arx</span><span>עמוד 1 מתוך 1</span><span class="n">${this.hash}</span></div>
        </div>
      </div>
    </div>`}};Et.styles=nt`
    ${Ys}
    /* COLOR-LITERAL-B-2480: the print-paper inks this sheet repeats, one value in both schemes (the paper is white whatever the UI) */
    :host { --bp-white: #fff; --bp-ink: #1d2433; --bp-ink-2: #5b6a85; --bp-rule: #e3e7ef; }
    .wrap {
      display: flex;
      justify-content: center;
      background: var(--sw-surface-3);
      border-radius: var(--sw-r-lg);
      padding: 20px;
      overflow: hidden;
    }
    .box {
      flex: none;
    }
    .paper {
      inline-size: 794px;
      min-block-size: 1123px;
      background: var(--bp-white);
      color: var(--bp-ink);
      box-shadow: 0 6px 30px rgba(0, 0, 0, 0.18);
      padding: 56px 52px 40px;
      font-family: 'Heebo', Arial, sans-serif;
      font-size: 13px;
      line-height: 1.5;
      position: relative;
      direction: rtl;
      display: flex;
      flex-direction: column;
      --acc: #2767ed;
      color-scheme: light;
    }
    .ph {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      border-block-end: 3px solid var(--acc);
      padding-block-end: 18px;
    }
    h1 {
      margin: 0;
      font-size: 22px;
      color: var(--bp-ink);
    }
    .sub {
      color: var(--bp-ink-2);
      font-size: 12px;
    }
    .biz {
      display: flex;
      gap: 14px;
      align-items: flex-start;
    }
    .biz .info {
      text-align: end;
    }
    .logo {
      inline-size: 64px;
      block-size: 64px;
      border-radius: 12px;
      background: linear-gradient(135deg, var(--acc), color-mix(in srgb, var(--acc) 60%, var(--bp-white)));
      color: var(--bp-white);
      display: grid;
      place-items: center;
      font-weight: 800;
      font-size: 22px;
      flex: none;
      overflow: hidden;
    }
    .logo img {
      inline-size: 100%;
      block-size: 100%;
      object-fit: contain;
      background: var(--bp-white);
    }
    .two {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-block-start: 18px;
    }
    .bx {
      border: 1px solid #d5dbe6;
      border-radius: 10px;
      padding: 12px 14px;
    }
    .big {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-block-start: 18px;
      background: color-mix(in srgb, var(--acc) 9%, var(--bp-white));
      border-radius: 10px;
      padding: 14px 18px;
    }
    .big b {
      font-size: 26px;
    }
    table {
      inline-size: 100%;
      border-collapse: collapse;
      margin-block-start: 16px;
    }
    th {
      background: #f1f4f9;
      text-align: start;
      padding: 7px 9px;
      font-size: 12px;
      color: var(--bp-ink);
    }
    td {
      border-block-end: 1px solid var(--bp-rule);
      padding: 7px 9px;
    }
    .n {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    td.r,
    th.r {
      text-align: left;
    }
    td.r {
      direction: ltr;
      unicode-bidi: isolate;
      font-variant-numeric: tabular-nums;
    }
    .tot td {
      font-weight: 800;
      font-size: 16px;
      border-block-start: 2px solid var(--bp-ink);
      border-block-end: 0;
    }
    .note {
      margin-block-start: 12px;
      color: var(--bp-ink-2);
      font-size: 11.5px;
    }
    .note b {
      color: var(--bp-ink);
    }
    .sec {
      margin-block-start: 18px;
      font-weight: 700;
      color: var(--bp-ink);
    }
    .foot {
      margin-block-start: auto;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--bp-rule);
      display: flex;
      justify-content: space-between;
      color: #8a94a8;
      font-size: 10.5px;
    }
    .spacer {
      flex: 1;
      min-block-size: 24px;
    }
    .wm {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      pointer-events: none;
      font-size: 130px;
      font-weight: 800;
      color: rgba(39, 103, 237, 0.08);
      transform: rotate(-24deg);
      overflow: hidden;
    }
    .wm.void {
      color: rgba(217, 56, 56, 0.13);
    }
  `;Zt([y({attribute:!1})],Et.prototype,"snapshot",2);Zt([y()],Et.prototype,"watermark",2);Zt([y()],Et.prototype,"logo",2);Zt([y()],Et.prototype,"hash",2);Zt([c()],Et.prototype,"zoom",2);Et=Zt([T("elec-bill-paper")],Et);const Jt=t=>`energy/meters/${encodeURIComponent(t)}`,Di={log:t=>ta(`${Jt(t)}/manual-readings`),async addReading(t,e){const a=await le(`${Jt(t)}/manual-readings`,e);return{reading:a.reading,log:a.log??null}},undoReading:(t,e,a)=>le(`${Jt(t)}/manual-readings/${encodeURIComponent(e)}/undo`,a?{reason:a}:{}),async addCalibration(t,e){const a=await le(`${Jt(t)}/calibrations`,e);return{calibration:a.calibration,log:a.log??null}},undoCalibration:(t,e,a)=>le(`${Jt(t)}/calibrations/${encodeURIComponent(e)}/undo`,a?{reason:a}:{})},Ii={kWh:1e3,Wh:1,MWh:1e6},ve={open_gap:O("הקריאה השלימה את הפער מאז הדיווח האחרון. הצריכה עד הקריאה חולקה לפי זמן."),closed_gap:O("הקריאה חילקה מחדש את הצריכה בפער הדיווח. הסכום הכולל לא השתנה."),head_gap:O("הקריאה נקבעה כקריאת פתיחה לפני הקריאה הראשונה של המונה. הצריכה עד הקריאה הראשונה חולקה לפי זמן."),reported:O("המונה דיווח בזמן הזה. הקריאה נשמרה להשוואה בלבד."),outside_counter:O("הקריאה שונה מערך המונה במערכת. היא נשמרה להשוואה; לתיקון קבוע אפשר להגדיר כיול."),no_counter_data:O("אין במערכת קריאות סביב הזמן הזה. הקריאה נשמרה להשוואה בלבד."),counter_events:O("בזמן הזה היה איפוס או קפיצה במונה. הקריאה נשמרה להשוואה בלבד."),implausible:O("הקריאה גבוהה מהסביר להספק המרבי של המונה. היא נשמרה להשוואה בלבד."),billed:O("התקופה הזו כבר חויבה. הקריאה נשמרה להשוואה בלבד."),replacement_final:O("הקריאה הסופית של המונה שהוחלף. הצריכה מהדיווח האחרון עד ההחלפה נוספה לפי זמן."),replacement_kept:O("הקריאה הסופית של המונה שהוחלף נשמרה להשוואה בלבד. לא נוספה צריכה."),already_measured:O("הצריכה של הזמן הזה כבר נמדדה ונשמרה במערכת (הקריאות הגולמיות שלו כבר לא נשמרות). הקריאה נשמרת להשוואה בלבד ולא מוסיפה צריכה.")},ps=(t,e="")=>t in ve?ve[t]:e;function Mi(t,e=0){const r={meter_id:t,items:[],calibrations:[],calibration:{factor:"1.0",offset_kwh:0,calibration_id:null,effective_date:null,identity:!0},suggestion:null,billed_until:"2026-09-30T21:00:00Z",first_calibration_date:"2026-10-01",undo_window_hours:24},i=(l,o,h,v,p,b,m={})=>({id:l,read_at:o,value_kwh:h,value_wh:Math.round(h*1e3),typed_value:String(h),typed_unit:"kWh",system_kwh:v,system_exact:v!=null,deviation_kwh:v==null?null:Math.round((h-v)*1e3)/1e3,effect:p,effect_reason:b,message:ve[b],note:null,created_at:o,created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null,...m});return t==="m1"&&(r.items=[i("r2","2026-10-01T06:10:00Z",247215.6,245830.1,"record","reported"),i("r1","2026-09-01T06:05:00Z",230981,229712.4,"record","reported",{note:"קריאה בלוח הראשי"})],r.calibrations=[{id:"c1",effective_date:"2026-10-02",effective_from:"2026-10-01T21:00:00Z",factor:"1.0",offset_kwh:1385.5,anchor_reading_id:"r2",note:null,in_force:!0,created_at:"2026-10-01T06:20:00Z",created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null}],r.calibration={factor:"1.0",offset_kwh:1385.5,calibration_id:"c1",effective_date:"2026-10-02",identity:!1},r.suggestion={factor:"1.0073",from_reading_id:"r1",to_reading_id:"r2",anchor_reading_id:"r2"}),t==="m8"&&(r.items=[i("r3","2026-10-04T17:30:00Z",e||18131.4,null,"allocation","open_gap",{created_at:ai,can_undo:!0,undo_until:"2026-10-05T18:49:00Z"})]),r}const Ne=new Map,Dt=t=>new Promise(e=>setTimeout(()=>e(t),60)),It=t=>JSON.parse(JSON.stringify(t));function xt(t,e,a,r={}){throw new ue(t,{code:e,user_message:a,retryable:!1,correlation_id:"demo",details:r})}const te=t=>(Ne.has(t)||Ne.set(t,Mi(t)),Ne.get(t)),Ti={log:t=>Dt(It(te(t))),addReading(t,e){const a=te(t),r=Number(e.value)*Ii[e.unit]/1e3;if(!Number.isFinite(r)||r<0)return xt(422,"validation",O("הערך אינו מספר."),{fields:["value"]});if(Date.parse(e.read_at)>Date.now()+3e5)return xt(422,"validation",O("זמן הקריאה בעתיד."),{fields:["read_at"]});const l=a.items.filter(p=>!p.voided_at).filter(p=>p.read_at<e.read_at).sort((p,b)=>p.read_at<b.read_at?1:-1)[0];if(l&&r<l.value_kwh)return xt(422,"reading_not_monotonic",O("הקריאה נמוכה מקריאה ידנית קודמת של אותו מונה."),{fields:["value"]});const o=t==="m8"?null:1e3,h=t==="m8"?"open_gap":"reported",v={id:e.dry_run?null:`r${Date.now()}`,read_at:e.read_at,value_kwh:r,value_wh:Math.round(r*1e3),typed_value:e.value,typed_unit:e.unit,system_kwh:o,system_exact:o!=null,deviation_kwh:o==null?null:Math.round((r-o)*1e3)/1e3,effect:t==="m8"?"allocation":"record",effect_reason:h,message:ve[h],note:e.note??null,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return e.dry_run?Dt({reading:v,log:null}):(a.items=[v,...a.items].sort((p,b)=>p.read_at<b.read_at?1:-1),Dt({reading:It(v),log:It(a)}))},undoReading(t,e,a){const r=te(t),i=r.items.find(l=>l.id===e);return i?i.can_undo?(Object.assign(i,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:a??null,can_undo:!1}),Dt(It(r))):xt(409,"undo_window_passed",O("עבר הזמן שבו אפשר לבטל את הקריאה (24 שעות).")):xt(404,"not_found",O("הקריאה לא נמצאה."))},addCalibration(t,e){const a=te(t),r=Number(e.factor);if(!Number.isFinite(r)||r<.5||r>2)return xt(422,"validation",O("המקדם חייב להיות בין 0.5 ל-2."),{fields:["factor"]});if(a.first_calibration_date&&e.effective_date<a.first_calibration_date)return xt(409,"calibration_billed",O("התקופה הזו כבר חויבה. אפשר לכייל רק מ-{date} והלאה.",{date:a.first_calibration_date.split("-").reverse().join(".")}));const i=a.items.find(h=>h.id===e.anchor_reading_id),l=i&&i.system_kwh!=null?Math.round((i.value_kwh-r*i.system_kwh)*1e3)/1e3:Number(e.offset_kwh??0),o={id:e.dry_run?null:`c${Date.now()}`,effective_date:e.effective_date,effective_from:`${e.effective_date}T00:00:00Z`,factor:String(r),offset_kwh:l,anchor_reading_id:e.anchor_reading_id??null,note:e.note??null,in_force:!1,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return e.dry_run?Dt({calibration:o,log:null}):(a.calibrations=[o,...a.calibrations],Dt({calibration:It(o),log:It(a)}))},undoCalibration(t,e,a){const r=te(t),i=r.calibrations.find(l=>l.id===e);return i?(Object.assign(i,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:a??null,can_undo:!1,in_force:!1}),Dt(It(r))):xt(404,"not_found",O("הכיול לא נמצא."))}},ae=()=>Js()?Di:Ti,Ri=t=>ae().log(t),$e=(t,e)=>ae().addReading(t,e),ji=(t,e,a)=>ae().undoReading(t,e,a),us=(t,e)=>ae().addCalibration(t,e),Bi=(t,e,a)=>ae().undoCalibration(t,e,a);function pe(t){const e=t.trim().replace(/[\s ]/g,"");let a=e;return/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(e)?a=e.replace(/,/g,""):/^\d+,\d+$/.test(e)&&!/^\d{4,},\d{3}$/.test(e)&&(a=e.replace(",",".")),/^\d+(\.\d+)?$/.test(a)?a:null}function Li(t){const e=t.trim().replace(",",".");if(!/^\d+(\.\d{1,6})?$/.test(e))return null;const a=Number(e);return a>=.5&&a<=2?e:null}function Ai(t){if(!t)return null;const e=new Date(t);return Number.isNaN(e.getTime())?null:e.toISOString()}function De(t){const e=a=>String(a).padStart(2,"0");return`${t.getFullYear()}-${e(t.getMonth()+1)}-${e(t.getDate())}T${e(t.getHours())}:${e(t.getMinutes())}`}const qi={open_gap:O("השלימה פער"),closed_gap:O("חילקה פער"),head_gap:O("קריאת פתיחה"),reported:O("להשוואה"),outside_counter:O("להשוואה"),no_counter_data:O("להשוואה"),counter_events:O("להשוואה"),implausible:O("להשוואה"),billed:O("להשוואה"),replacement_final:O("קריאה סופית"),replacement_kept:O("קריאה סופית"),already_measured:O("להשוואה")};var Fi=Object.defineProperty,Vi=Object.getOwnPropertyDescriptor,F=(t,e,a,r)=>{for(var i=r>1?void 0:r?Vi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Fi(e,a,i),i};const ms={email:s("דוא״ל"),hand:s("מסירה ידנית"),other:s("אחר")};let A=class extends tt{constructor(){super(...arguments),this.billId="",this.st="loading",this.bill=null,this.events=[],this.dlg="",this.busy=!1,this.error="",this.pdfFail=null,this.reason="",this.reasonTouched=!1,this.date="",this.how="email",this.text="",this.openingMeter=null,this.openingInfo="",this.daily=!1,this.loaded="",this.loadSeq=0}willUpdate(t){t.has("billId")&&this.billId&&this.loaded!==this.billId&&(this.loaded=this.billId,this.load())}async load(){const t=++this.loadSeq,e=this.billId;this.st="loading",this.pdfFail=null;try{const[a,r]=await Promise.all([f().getBill(e),f().billEvents(e).catch(()=>[])]);if(t!==this.loadSeq)return;this.bill=a,this.events=r,this.st="ready"}catch(a){if(t!==this.loadSeq)return;this.error=I(a),this.st=me(a)==="forbidden"?"forbidden":"error"}}async refreshEvents(){this.events=await f().billEvents(this.billId).catch(()=>this.events)}open(t){this.dlg=t,this.error="",this.reason="",this.reasonTouched=!1,this.text="",this.date=it(),this.how="email"}close(){this.dlg=""}async act(t,e){if(!this.busy){this.busy=!0,this.error="";try{const a=await t();a&&(this.bill=a),this.close(),await this.refreshEvents(),e?.(a)}catch(a){this.error=I(a)}finally{this.busy=!1}}}issue(){const t=this.bill;this.act(()=>f().issueBill(t),()=>{this.pdf("check")})}async pdf(t){const e=this.bill;this.pdfFail=null;try{const a=await f().fetchPdf(e.id);if(e.state!=="draft"&&e.pdf&&e.pdf.state!=="stored"&&(this.bill=await f().getBill(e.id).catch(()=>this.bill)),t==="check")return;const r=URL.createObjectURL(a);if(t==="view")window.open(r,"_blank","noopener");else{const i=document.createElement("a");i.href=r,i.download=`${e.number??`draft-${e.id}`}.pdf`,i.click()}window.setTimeout(()=>URL.revokeObjectURL(r),3e4)}catch(a){this.pdfFail={code:me(a),text:I(a)}}}btn(t,e){switch(t){case"issue":return n`<sw-button variant="primary" data-act="issue" @click=${()=>this.open("issue")}>${s("הנפקה")}</sw-button>`;case"sent":return n`<sw-button variant=${e.state==="issued"?"primary":"secondary"} data-act="sent" @click=${()=>this.open("sent")}>${s("סימון כנשלח")}</sw-button>`;case"paid":return n`<sw-button variant=${e.state==="sent"?"primary":"secondary"} data-act="paid" @click=${()=>this.open("paid")}>${s("סימון כשולם")}</sw-button>`;case"recalculate":return n`<sw-button data-act="recalculate" ?disabled=${this.busy} @click=${()=>void this.act(()=>f().recalcBill(e))}>${s("חישוב מחדש")}</sw-button>`;case"pdf":return e.state==="draft"?n`<sw-button data-act="pdf" @click=${()=>void this.pdf("view")}>${s("תצוגת PDF")}</sw-button>`:n`<sw-button data-act="pdf" @click=${()=>void this.pdf("download")}>${s("הורדת PDF")}</sw-button>`;case"correct":return n`<sw-button data-act="correct" @click=${()=>this.open("correct")}>${s("תיקון")}</sw-button>`;case"void":return n`<sw-button variant="danger" data-act="void" @click=${()=>this.open("void")}>${s("ביטול")}</sw-button>`;case"delete":return n`<sw-button variant="danger" data-act="delete" @click=${()=>this.open("delete")}>${s("מחיקת טיוטה")}</sw-button>`;default:return d}}render(){if(!j().bills)return n`<div class="page" data-elec="bill" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bill" data-state="loading">${rt(4)}</div>`;if(this.st!=="ready"||!this.bill)return n`<div class="page" data-elec="bill" data-state=${this.st}><div class="row"><a class="btn ghost sm" href=${N.bills()}>${s("→ חיובים")}</a></div>${S(this.st==="forbidden"?"forbidden":"error",this.st==="forbidden"?"lock":"warning",this.error||s("לא ניתן לטעון את החיוב"),this.st==="error"?{label:s("נסה שוב"),run:()=>void this.load()}:void 0)}</div>`;const t=this.bill,e=t.snapshot,a=t.state==="draft"?"טיוטה":t.state==="void"?"בוטל":"",r=n`${t.actions.map(h=>this.btn(h,t))}`,i=t.notes??e.notes,l=t.state==="draft"?i.filter(h=>h.code==="meter_not_reporting"||h.code==="carried_in"):[],o=n`<div class="card"><div class="hd"><b class="h3">${s("פרטים")}</b></div><dl class="kv" data-bill-details>
        <dt>${s("חשבון")}</dt><dd><a data-content class="lnk" href=${N.account(t.account_id)}>${t.account_name}</a></dd><dt>${s("לקוח")}</dt><dd>${t.customer.name}</dd>
        <dt>${s("תקופה")}</dt><dd>${u(E(t.period.from))} - ${u(E(t.period.to))}</dd>
        ${t.issue_date?n`<dt>${s("הונפק")}</dt><dd>${u(E(t.issue_date))}</dd>`:d}${t.due_date?n`<dt>${s("לתשלום עד")}</dt><dd>${u(E(t.due_date))}</dd>`:d}
        ${t.sent?n`<dt>${s("נשלח")}</dt><dd><span class="num" data-sent-at>${E(t.sent.at,e.period.timezone)}</span> · ${ms[t.sent.how]}</dd>`:d}${t.paid?n`<dt>${s("שולם")}</dt><dd><span class="num" data-paid-at>${E(t.paid.at,e.period.timezone)}</span>${t.paid.reference?n` · ${u(t.paid.reference)}`:d}</dd>`:d}
        <dt>${s("מקור")}</dt><dd>${t.origin==="auto"?s("נוצר אוטומטית"):s("נוצר ידנית")}</dd></dl></div>
      ${this.openingCard(t)}
      ${this.touCard(e)}
      <div class="card"><div class="hd"><b class="h3">${s("יומן")}</b></div><div class="list" data-bill-log>${this.events.map(h=>n`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${Ns(h.at,e.period.timezone)}</span><span>${h.text}</span></div>`)}</div></div>`;return n`<div class="page" data-elec="bill" data-state="ready" data-bill-state=${t.state} data-bill-id=${t.id}>
      <div class="row"><a class="btn ghost sm" href=${N.bills()} data-back>${s("→ חיובים")}</a></div>
      <div class="row"><b class="h2 num" data-bill-number>${t.number??s("טיוטה")}</b>${Ae(t.state)}
        ${t.replaces_bill_id&&e.bill.replaces?n`<span class="mut">${s("מחליף את")} <a class="lnk num" href=${N.bill(t.replaces_bill_id)}>${e.bill.replaces.number}</a></span>`:d}
        ${t.replaced_by_bill_id?n`<span class="mut">${s("הוחלף בחיוב")} <a class="lnk" href=${N.bill(t.replaced_by_bill_id)}>${s("המתוקן")}</a></span>`:d}
        <span class="sp"></span>${this.phone?d:r}</div>
      ${this.phone?n`<div class="row" data-actions>${r}</div>`:d}
      ${this.pdfNotice(t)}
      ${t.state==="void"&&t.void?C("err",n`<b>${s("בוטל:")}</b> ${t.void.reason}`):d}
      ${l.map(h=>C("warn",h.text??h.text_he))}
      <div class="cols side-l"><div style="min-inline-size:0"><elec-bill-paper .snapshot=${e} watermark=${a} .hash=${(t.snapshot_sha256??"").slice(0,12).replace(/(.{4})/g,"$1 ").trim()} .logo=${this.logoSrc()}></elec-bill-paper></div><div class="col">${o}</div></div>
      ${this.daily&&e.tou?this.dailyTable(e.tou):d}
      ${this.dialogs(t)}
    </div>`}openingCard(t){const e=t.snapshot.period.start_utc,a=t.snapshot.meters.filter(r=>r.start.kind==="first_reading"||r.start.kind==="none");return t.state!=="draft"||!e||!a.length||!j().manage?d:n`<div class="card" data-card="opening"><div class="hd"><b class="h3">${s("קריאת פתיחה")}</b></div>
      <div class="list">${a.map(r=>n`<div class="row" data-opening-meter=${r.meter_id} style="flex-wrap:nowrap"><div class="grow"><div class="b">${r.name}</div><div class="mut">${r.start.reading_kwh===null?jt(null):n`${u(jt(r.start.reading_kwh))} · ${Ds(r.start.kind)}`}</div></div>
        <sw-button size="sm" data-opening-enter @click=${()=>this.openOpening(r)}>${s("הזנה")}</sw-button></div>`)}</div></div>`}openOpening(t){this.open("opening"),this.openingMeter=t,this.openingInfo=""}async saveOpening(){const t=this.bill,e=this.openingMeter,a=pe(this.text),r=t.snapshot.period.start_utc;if(!(!e||a===null||!r||this.busy)){this.busy=!0,this.error="";try{const i={read_at:r,value:a,unit:"kWh",note:this.reason.trim()||void 0},l=await $e(e.meter_id,{...i,dry_run:!0});if(l.reading.effect!=="allocation"){this.openingInfo=ps(l.reading.effect_reason,l.reading.message);return}const o=await $e(e.meter_id,i);if(o.reading.effect!=="allocation"){this.openingInfo=ps(o.reading.effect_reason,o.reading.message);return}this.bill=await f().recalcBill(t),this.close(),await this.refreshEvents()}catch(i){this.error=I(i)}finally{this.busy=!1}}}touCard(t){const e=t.tou;return e?n`<div class="card" data-card="tou"><div class="hd"><b class="h3">${s("לפי שעות")}</b><span class="sp"></span>
        <button type="button" class="btn ghost sm" data-tou-daily aria-expanded=${this.daily?"true":"false"} @click=${()=>this.daily=!this.daily}>${this.daily?s("הסתרת הפירוט היומי"):s("פירוט יומי")}</button></div>
      <sw-table bare static-rows class="t" data-tou-bands .columns=${this.bandColumns(e)} .rows=${e.by_band}
        .rowAttrs=${a=>({"data-band":a.band.id})}></sw-table>
      ${e.special_days.some(a=>a.kind!=="regular")?n`<div class="mut" style="margin-block-start:8px">${s("ימים מיוחדים:")} ${e.special_days.filter(a=>a.kind!=="regular").map(a=>`${E(a.date)} ${a.name_he}`).join(", ")}</div>`:d}</div>`:d}bandColumns(t){return[{key:"band",label:s("פס"),render:e=>n`<b>${L("bands",e.band,t.names_en)}</b>`},{key:"hours",label:s("שעות"),kind:"num",render:e=>k(e.hours)},{key:"kwh",label:s("קוט״ש"),kind:"num",render:e=>k(e.kwh)},{key:"amount",label:s("לפני מע״מ"),kind:"num",render:e=>`${k(e.amount_ex_vat)} ₪`}]}dailyColumns(t,e){return[{key:"date",label:s("תאריך"),render:a=>n`<span class="num">${E(a.date)}</span>`},{key:"type",label:s("סוג יום"),render:a=>n`${t.names.day_types[a.day_type]!==void 0?L("day_types",{id:a.day_type,name_he:t.names.day_types[a.day_type]},t.names_en):a.day_type}${a.special?n` <span class="chip" data-tone="info" data-nodot>${a.special.name_he}</span>`:d}`},...e.map(a=>({key:`band-${a}`,label:L("bands",{id:a,name_he:t.names.bands[a]},t.names_en),kind:"num",render:r=>{const i=r.bands.find(l=>l.band===a);return i?k(i.kwh):""}})),{key:"total",label:s("סה״כ"),kind:"num",render:a=>n`<b>${k(a.kwh)}</b>`}]}dailyTable(t){const a=Object.keys(t.names.bands).filter(r=>t.daily.some(i=>i.bands.some(l=>l.band===r)));return n`<div class="card flush" data-tou-daily-table><div class="hd"><b class="h3">${s("פירוט יומי לפי שעות (קוט״ש)")}</b><span class="sp"></span><span class="mut">${s("לעיון; כל ערך מעוגל בנפרד")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.dailyColumns(t,a)} .rows=${t.daily}
        .rowAttrs=${r=>({"data-day":String(r.date)})}></sw-table></div>`}pdfNotice(t){const e=t.pdf?.state,a=t.pdf?.error_code||"pdf_render_failed",r=this.pdfFail??(e==="failed"?{code:a,text:Oe[a]??Oe.pdf_render_failed}:e==="unavailable"?{code:"pdf_unavailable",text:Oe.pdf_unavailable}:null);if(!r)return d;const i=Ba.includes(r.code),l=r.code==="pdf_unavailable"?"unavailable":"failed";return n`<div class="alert ${i?"err":"warn"}" role="alert" data-pdf-error data-pdf-state=${l} data-pdf-code=${r.code}><span class="x" aria-hidden="true">!</span><div>${r.text}</div>${i?n`<sw-button size="sm" data-pdf-retry @click=${()=>void this.pdf(t.state==="draft"?"view":"download")}>${s("הפקת PDF מחדש")}</sw-button>`:d}</div>`}logoSrc(){const t=this.bill.snapshot.business.logo;return t?f().logoUrl(t.sha256):""}dialogs(t){const e=this.error?C("err",this.error):d,a=(l=s("ביטול"))=>n`<sw-button slot="actions" @click=${()=>this.close()}>${l}</sw-button>`,r=`${La(t.number??"")}-${t.revision+1}`,i=!this.reason.trim();return n`
      <elec-dialog heading=${s("הנפקת חיוב")} ?open=${this.dlg==="issue"} data-dialog="issue" @close=${()=>this.close()}>
        <div>${s("החיוב יקבל מספר. אחרי ההנפקה אי אפשר לערוך אותו, רק לבטל או לתקן.")}</div>
        <dl class="kv"><dt>${s("חשבון")}</dt><dd>${t.account_name}</dd><dt>${s("תקופה")}</dt><dd>${u(vt(t.period.from,t.period.to))}</dd><dt>${s("סה״כ לתשלום")}</dt><dd>${u(Fe(t.total))}</dd></dl>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>this.issue()}>${s("הנפקה")}</sw-button>${a()}
      </elec-dialog>
      <elec-dialog heading=${s("ביטול חיוב {no}",{no:t.number??""})} ?open=${this.dlg==="void"} data-dialog="void" @close=${()=>this.close()}>
        <div>${s("החיוב יישאר ברשימה במצב בוטל. המספר לא ישמש שוב.")}</div>
        <div class="fld"><label for="vr">${s("סיבת הביטול")}</label>
          <textarea id="vr" data-reason class="${i&&this.reasonTouched?"err":""}" aria-required="true" placeholder=${s("חובה")} .value=${this.reason} @input=${l=>{this.reason=l.target.value,this.reasonTouched=!0}} @blur=${()=>this.reasonTouched=!0}></textarea>
          ${i&&this.reasonTouched?n`<div class="msg" role="alert" data-reason-error>${s("צריך לכתוב סיבה")}</div>`:d}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||i} @click=${()=>void this.act(()=>f().voidBill(t.id,this.reason))}>${s("ביטול החיוב")}</sw-button>${a(s("חזרה"))}
      </elec-dialog>
      <elec-dialog heading=${s("תיקון חיוב")} ?open=${this.dlg==="correct"} data-dialog="correct" @close=${()=>this.close()}>
        <div>${s("תיווצר טיוטה מתוקנת")}${t.number?n` ${s("עם המספר")} <b class="num">${r}</b>`:""}. ${s("כשהיא תונפק, החיוב")} ${u(t.number??"")} ${s("יבוטל אוטומטית.")}</div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{const l=await f().correctBill(t.id);J(M.bill(l.id)),this.billId=l.id})}>${s("יצירת טיוטה מתוקנת")}</sw-button>${a()}
      </elec-dialog>
      <elec-dialog heading=${s("סימון כנשלח")} ?open=${this.dlg==="sent"} data-dialog="sent" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="sd">${s("תאריך משלוח")}</label><input id="sd" type="date" lang=${ht()} class="ltr ${V(this.date)?"":"err"}" data-date .value=${this.date} @change=${l=>this.date=l.target.value} /></div>
          <div class="fld"><span class="lbl">${s("אופן משלוח")}</span><sw-segmented label=${s("אופן משלוח")} value=${this.how} @change=${l=>this.how=l.detail.value}
        .options=${["email","hand","other"].map(l=>({value:l,label:ms[l],attrs:{"data-how":l}}))}></sw-segmented></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!V(this.date)} @click=${()=>void this.act(()=>f().markSent(t.id,{at:this.date,how:this.how,note:"",row_version:t.row_version}))}>${s("שמירה")}</sw-button>${a()}
      </elec-dialog>
      <elec-dialog heading=${s("סימון כשולם")} ?open=${this.dlg==="paid"} data-dialog="paid" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="pd">${s("תאריך תשלום")}</label><input id="pd" type="date" lang=${ht()} class="ltr ${V(this.date)?"":"err"}" data-date .value=${this.date} @change=${l=>this.date=l.target.value} /></div>
          <div class="fld"><label for="pr">${s("אסמכתה (לא חובה)")}</label><input id="pr" class="ltr" data-reference placeholder=${s("לא חובה")} .value=${this.text} @input=${l=>this.text=l.target.value} /></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!V(this.date)} @click=${()=>void this.act(()=>f().markPaid(t.id,{at:this.date,reference:this.text.trim(),row_version:t.row_version}))}>${s("שמירה")}</sw-button>${a()}
      </elec-dialog>
      <elec-dialog heading=${s("קריאת פתיחה - {name}",{name:this.openingMeter?.name??""})} ?open=${this.dlg==="opening"} data-dialog="opening" @close=${()=>this.close()}>
        <div>${s("מה הראה המונה ב-")}${u(E(t.period.from))} ${s("בשעה 00:00. הצריכה מאז ועד הקריאה הראשונה שנקלטה תתווסף לחיוב.")}
          ${s("אם חלק מהזמן הזה כבר נמדד במערכת, תתווסף רק הצריכה שלפני המדידה הראשונה; אם הוא כולו נמדד, לא תתווסף צריכה והקריאה לא תישמר.")}</div>
        <div class="form">
          <div class="fld"><label for="ov">${s("קריאה (קוט״ש)")}</label><input id="ov" class="ltr ${this.text&&pe(this.text)===null?"err":""}" inputmode="decimal" data-opening-value .value=${this.text} @input=${l=>this.text=l.target.value} /></div>
          <div class="fld"><label for="on">${s("הערה (לא חובה)")}</label><input id="on" data-opening-note placeholder=${s("לא חובה")} .value=${this.reason} @input=${l=>this.reason=l.target.value} /></div>
        </div>${this.openingInfo?C("warn",this.openingInfo):d}${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||pe(this.text)===null} @click=${()=>void this.saveOpening()}>${s("שמירה וחישוב מחדש")}</sw-button>${a()}
      </elec-dialog>
      <elec-dialog heading=${s("מחיקת טיוטה")} ?open=${this.dlg==="delete"} data-dialog="delete" @close=${()=>this.close()}>
        <div>${s("הטיוטה תימחק. אפשר ליצור אחרת מעמוד החשבון.")}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{await f().deleteDraft(t),J(M.bills())})}>${s("מחיקה")}</sw-button>${a()}
      </elec-dialog>`}};F([y()],A.prototype,"billId",2);F([c()],A.prototype,"st",2);F([c()],A.prototype,"bill",2);F([c()],A.prototype,"events",2);F([c()],A.prototype,"dlg",2);F([c()],A.prototype,"busy",2);F([c()],A.prototype,"error",2);F([c()],A.prototype,"pdfFail",2);F([c()],A.prototype,"reason",2);F([c()],A.prototype,"reasonTouched",2);F([c()],A.prototype,"date",2);F([c()],A.prototype,"how",2);F([c()],A.prototype,"text",2);F([c()],A.prototype,"openingMeter",2);F([c()],A.prototype,"openingInfo",2);F([c()],A.prototype,"daily",2);A=F([T("elec-bill-page")],A);var Ki=Object.defineProperty,Ui=Object.getOwnPropertyDescriptor,at=(t,e,a,r)=>{for(var i=r>1?void 0:r?Ui(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Ki(e,a,i),i};let G=class extends tt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams,this.st="loading",this.list=[],this.q="",this.card=null,this.cardSt="loading",this.form=as(),this.errs={},this.busy=!1,this.error="",this.confirmDel=!1,this.shown="",this.numSeq=0}connectedCallback(){super.connectedCallback(),j().bills&&this.loadList()}willUpdate(t){if(!t.has("segments"))return;const e=this.segments[0]??"";if(e!==this.shown)if(this.shown=e,this.error="",this.errs={},this.confirmDel=!1,!e)this.card=null;else if(e==="new"){this.card=null,this.cardSt="ready",this.form=as();const a=++this.numSeq;f().nextCustomerNumber().then(r=>this.form=Aa(this.form,r,this.shown==="new"&&a===this.numSeq)).catch(()=>{})}else this.loadCard(e)}async loadList(){this.st="loading";try{this.list=await f().listCustomers(),this.st=this.list.length?"ready":"empty"}catch{this.st="error"}}async loadCard(t){this.cardSt="loading";try{const e=await f().getCustomer(t);this.card=e,this.form=qa(e),this.cardSt="ready"}catch{this.cardSt="error"}}close(){J(M.customers())}validate(){const t={name:s("צריך לכתוב שם ללקוח"),email:s("כתובת דוא״ל לא תקינה"),customer_number:s("מספר לקוח הוא ספרות בלבד")},e={};for(const a of Fa(this.form,{numberRequired:!0}))e[a]=t[a];return this.errs=e,!Object.keys(e).length}async save(){if(!(this.busy||!this.validate())){this.busy=!0,this.error="";try{if(this.card)this.card=await f().updateCustomer(this.card.id,this.card.revision,is(this.form,this.card));else{const t=await f().createCustomer(is(this.form));await this.loadList(),J(M.customer(t.id));return}await this.loadList()}catch(t){const e=Vt(t);Object.keys(e).length?this.errs=e:this.error=I(t)}finally{this.busy=!1}}}async removeCustomer(){if(!(!this.card||this.busy)){this.busy=!0;try{await f().deleteCustomer(this.card.id,this.card.revision),this.confirmDel=!1,await this.loadList(),this.close()}catch(t){this.confirmDel=!1,this.error=I(t)}finally{this.busy=!1}}}field(t,e,a={}){return Va(t,{idPrefix:"f-",label:e,value:this.form[t],error:this.errs[t],readonly:a.ro||!j().manage,wide:a.wide,ltr:a.ltr,area:a.area,placeholder:a.ph??"",onInput:r=>{this.form={...this.form,[t]:r},!a.area&&this.errs[t]&&(this.errs={...this.errs,[t]:""})}})}renderCard(){const t=j(),e=this.card;return n`<sw-sheet open wide solid .heading=${e?s("כרטיס לקוח"):s("לקוח חדש")} data-customer-card @close=${()=>this.close()}>
        <div class="col" style="gap:14px">
        ${this.cardSt==="loading"?rt(4):this.cardSt==="error"?S("error","warning",s("לא ניתן לטעון את הלקוח"),{label:s("נסה שוב"),run:()=>void this.loadCard(this.segments[0])}):n`
          <div class="form">${this.field("name",s("שם הלקוח"),{wide:!0})}${this.field("customer_number",s("מספר לקוח"),{ltr:!0})}${this.field("tax_id",s("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:s("לא חובה")})}
            ${this.field("address",s("כתובת למשלוח החיוב"),{wide:!0})}${this.field("phone",s("טלפון"),{ltr:!0})}${this.field("email",s("דוא״ל"),{ltr:!0})}${this.field("notes",s("הערות"),{wide:!0,ph:s("לא חובה"),area:!0})}</div>
          ${e?n`<b class="h3">${s("חשבונות")}</b>
            <div class="list" data-customer-accounts>${(e.accounts??[]).map(a=>n`<a data-content class="li" href=${N.account(a.id)}><div class="grow"><div class="t1">${a.name}</div></div></a>`)}${e.accounts?.length?d:n`<div class="mut">${s("אין חשבונות ללקוח")}</div>`}</div>
            ${e.bills?.length?n`<b class="h3">${s("חיובים אחרונים")}</b>${Ue(e.bills.slice(0,4),{phone:!0})}`:d}`:d}
          ${this.error?C("err",this.error):d}
          ${t.manage?n`<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${s("שמירה")}</sw-button><span class="sp"></span>${e?n`<sw-button variant="danger" data-delete @click=${()=>this.confirmDel=!0}>${s("מחיקת לקוח")}</sw-button>`:d}</div>`:d}`}
        <elec-dialog heading=${s("מחיקת לקוח")} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${()=>this.confirmDel=!1}>
          <div>${s("הלקוח יימחק. חיובים שהונפקו שומרים עותק של פרטיו.")}</div>
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.removeCustomer()}>${s("מחיקה")}</sw-button>
          <sw-button slot="actions" @click=${()=>this.confirmDel=!1}>${s("ביטול")}</sw-button>
        </elec-dialog>
        </div>
      </sw-sheet>`}render(){const t=j();if(!t.bills)return n`<div class="page" data-elec="customers" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה ללקוחות"))}</div>`;const e=this.list.filter(r=>Ka(r,this.q));let a;return this.st==="loading"?a=rt(5):this.st==="error"?a=S("error","warning",s("לא ניתן לטעון את הלקוחות"),{label:s("נסה שוב"),run:()=>void this.loadList()}):this.st==="empty"?a=S("empty","user",s("אין לקוחות עדיין"),t.manage?{label:s("+ לקוח חדש"),primary:!0,run:()=>J(`${M.customers()}/new`)}:void 0):e.length?a=n`<div class="grid-cards" data-elec-list>${e.map(r=>n`<div class="card" data-customer-row=${r.id}>
        <div class="row" style="flex-wrap:nowrap"><div class="chip c-acc nodot" style="inline-size:36px;block-size:36px;justify-content:center;padding:0" aria-hidden="true">${r.name.slice(0,2)}</div><div style="min-inline-size:0"><a class="rowlink h3" href=${N.customer(r.id)}>${r.name}</a><div class="mut">${s("מספר לקוח")} ${u(r.customer_number)}</div></div></div>
        <dl class="kv" style="margin-block-start:10px"><dt>${s("חשבונות")}</dt><dd>${r.account_count}</dd>${r.phone?n`<dt>${s("טלפון")}</dt><dd>${u(r.phone)}</dd>`:d}${r.email?n`<dt>${s("דוא״ל")}</dt><dd>${u(r.email)}</dd>`:d}</dl></div>`)}</div>`:a=S("empty","search",s("לא נמצאו לקוחות")),n`<div class="page" data-elec="customers" data-state=${this.st}>
      <div class="row"><input type="search" data-search aria-label=${s("חיפוש לקוח")} placeholder=${s("חיפוש לקוח")} .value=${this.q} @input=${r=>this.q=r.target.value} /><span class="sp"></span>
        ${t.manage?n`<a class="btn pri ${this.phone?"sm":""}" data-new-customer href=${`#${M.customers()}/new`}>${s("+ לקוח חדש")}</a>`:d}</div>
      ${a}
      ${this.segments[0]?this.renderCard():d}
    </div>`}};G.styles=[wt];at([y({attribute:!1})],G.prototype,"segments",2);at([y({attribute:!1})],G.prototype,"params",2);at([c()],G.prototype,"st",2);at([c()],G.prototype,"list",2);at([c()],G.prototype,"q",2);at([c()],G.prototype,"card",2);at([c()],G.prototype,"cardSt",2);at([c()],G.prototype,"form",2);at([c()],G.prototype,"errs",2);at([c()],G.prototype,"busy",2);at([c()],G.prototype,"error",2);at([c()],G.prototype,"confirmDel",2);G=at([T("elec-customers-page")],G);var Wi=Object.defineProperty,Hi=Object.getOwnPropertyDescriptor,Qt=(t,e,a,r)=>{for(var i=r>1?void 0:r?Hi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Wi(e,a,i),i};const vs=Array.from({length:97},(t,e)=>Ua(e*15)),$s=/^\d{2}-\d{2}$/;let St=class extends tt{constructor(){super(...arguments),this.definition=null,this.readonly=!1,this.errorPath="",this.priceMode="ex_vat",this.vatRate=null}emit(t){this.definition=t,this.dispatchEvent(new CustomEvent("tou-change",{detail:t,bubbles:!0,composed:!0}))}edit(t){if(!this.definition||this.readonly)return;const e=de(this.definition);t(e),this.emit(e)}bad(t){return this.errorPath&&(this.errorPath===t||this.errorPath.startsWith(t+"[")||this.errorPath.startsWith(t+"."))?"err-on":""}bandName(t){const e=this.definition?.bands.find(a=>a.id===t);return e?L("bands",e):t}prices(t){return n`<div class="card" data-tou-prices>
      <div class="hd"><b class="h3">${s("מחירים לקוט״ש")}</b><span class="sp"></span><span class="hint">${this.priceMode==="inc_vat"?s("המחירים כוללים מע״מ"):s("המחירים לפני מע״מ")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.priceColumns(t)} .rows=${t.bands}
        .rowAttrs=${e=>({"data-tou-band":e.id})}></sw-table>
    </div>`}priceColumns(t){return[{key:"band",label:s("פס"),render:e=>n`<span part="tou-band"><span part="tou-swatch" style="background:${oe(t,e.id)}"></span><b>${L("bands",e)}</b>${e.id===t.default_band?n`<span class="mut">(${s("שאר השעות")})</span>`:d}</span>`},...t.seasons.map(e=>({key:`season-${e.id}`,label:L("seasons",e),render:a=>this.priceCell(t,e,a)}))]}priceCell(t,e,a){const r=t.prices[e.id]?.[a.id]??"";if(!Wa(t,e.id).includes(a.id)&&(r===""||r===null))return n`<span class="mut">-</span>`;const i=this.vatRate,l=Number(r),o=i!==null&&r!==""&&Number.isFinite(l)?this.priceMode==="ex_vat"?l*(1+i):l/(1+i):null,h=o!==null?`${this.priceMode==="ex_vat"?s("כולל מע״מ"):s("לפני מע״מ")} ${q(o)}`:"",v=!!this.bad(`prices.${e.id}.${a.id}`);return n`<sw-field part="field tou-price" unit="₪" hint=${h}><input class="ltr ${v?"err":""}" inputmode="decimal" aria-label=${s("{band} ב{season}",{band:L("bands",a),season:L("seasons",e)})}
      aria-invalid=${v?"true":"false"} data-tou-price=${`${e.id}:${a.id}`} .value=${r??""} ?disabled=${this.readonly}
      @input=${p=>this.edit(b=>{(b.prices[e.id]??={})[a.id]=p.target.value.trim()||null})} /></sw-field>`}dayRow(t,e,a,r,i){const l=t.schedule[e]?.[a]??[],o=t.bands.filter(b=>b.id!==t.default_band),h=i[e]?.[a]??[],v=(b,m)=>(Number(m.slice(0,2))*60+Number(m.slice(3))-(Number(b.slice(0,2))*60+Number(b.slice(3))))/1440*100,p=`schedule.${e}.${a}`;return n`<div class="b">${r}</div>
      <div class="day ${this.bad(p)}" data-tou-day=${`${e}:${a}`}>
        <div class="bar" role="img" aria-label=${`${r}: `+h.map(b=>`${b.from}-${b.to} ${this.bandName(b.band)}`).join(", ")}>${h.map(b=>n`<i style="inline-size:${v(b.from,b.to)}%;background:${oe(t,b.band)}" title=${`${b.from}-${b.to} ${this.bandName(b.band)}`} data-cell=${b.band}></i>`)}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
        ${l.map((b,m)=>n`<div class="rng" data-tou-range=${`${e}:${a}:${m}`}>
          <select aria-label=${s("משעה")} ?disabled=${this.readonly} @change=${g=>this.edit(B=>{B.schedule[e][a][m][0]=g.target.value})}>${vs.slice(0,96).map(g=>n`<option .selected=${g===b[0]} value=${g}>${g}</option>`)}</select>
          <span>${s("עד")}</span>
          <select aria-label=${s("עד שעה")} ?disabled=${this.readonly} @change=${g=>this.edit(B=>{B.schedule[e][a][m][1]=g.target.value})}>${vs.slice(1).map(g=>n`<option .selected=${g===b[1]} value=${g}>${g}</option>`)}</select>
          <select aria-label=${s("פס")} ?disabled=${this.readonly} @change=${g=>this.edit(B=>{B.schedule[e][a][m][2]=g.target.value})}>${t.bands.map(g=>n`<option .selected=${g.id===b[2]} value=${g.id}>${L("bands",g)}</option>`)}</select>
          ${this.readonly?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${s("הסרת טווח")} data-tou-remove @click=${()=>this.edit(g=>{g.schedule[e][a].splice(m,1),g.schedule[e][a].length||delete g.schedule[e][a]})}></sw-button>`}
        </div>`)}
        ${this.readonly||!o.length?d:n`<div><sw-button variant="ghost" size="sm" data-tou-add=${`${e}:${a}`} @click=${()=>this.edit(b=>{((b.schedule[e]??={})[a]??=[]).push(["17:00","22:00",o[0].id])})}>${s("+ טווח שעות")}</sw-button></div>`}
      </div>`}hours(t){const e=Ha(t),a=r=>r.ranges.map(([i,l])=>`${i.split("-").reverse().join(".")}-${l.split("-").reverse().join(".")}`).join(", ");return n`<div class="card" data-tou-hours>
      <div class="hd"><b class="h3">${s("שעות לפי עונה")}</b><span class="sp"></span>
        <span class="legend">${t.bands.map(r=>n`<span><i style="background:${oe(t,r.id)}"></i>${L("bands",r)}</span>`)}</span></div>
      <div class="col">${t.seasons.map(r=>n`<div class="season" data-tou-season=${r.id}>
        <div class="row"><b class="h3">${L("seasons",r)}</b><span class="mut">${u(a(r))}</span></div>
        <div class="dt">${t.day_types.map(i=>this.dayRow(t,r.id,i.id,L("day_types",i),e))}</div>
      </div>`)}</div>
      <div class="hint" style="margin-block-start:8px">${s("כל שעה שאינה בטווח שייכת ל{band}. השעות הן שעון מקומי; טווח שעובר את חצות (22:00 עד 06:00) נספר באותו תאריך.",{band:this.bandName(t.default_band)})}</div>
    </div>`}nameEn(t,e,a,r){const i=r??"",l=Ga(i);return n`<div class="en">
      <input class="ltr ${l&&!this.bad(`${t}[${e}].name_en`)?"":"err"}" dir="ltr" lang="en" maxlength=${rs} aria-label=${s("שם באנגלית")} placeholder=${s("שם באנגלית (רשות)")}
        data-tou-name-en=${`${t}:${a}`} .value=${i} ?disabled=${this.readonly} aria-invalid=${l?"false":"true"}
        @input=${o=>this.setNameEn(t,e,o.target.value)} />
      ${l?d:n`<span class="hint bad" data-tou-name-en-error>${s("שם באנגלית: אותיות לטיניות בלבד, עד {max} תווים.",{max:rs})}</span>`}
    </div>`}setNameEn(t,e,a){this.edit(r=>{const i=r[t][e];i&&(a.trim()?i.name_en=a:delete i.name_en)})}structure(t){const e=this.readonly,a=(r,i,l,o)=>n`<select class="${this.bad(i)?"err":""}" ?disabled=${e} @change=${h=>this.edit(v=>l(v,h.target.value||null))}>
      ${o?n`<option value="" .selected=${r===null}>${s("ללא שינוי")}</option>`:d}${t.day_types.map(h=>n`<option value=${h.id} .selected=${h.id===r}>${L("day_types",h)}</option>`)}</select>`;return n`<details class="card" data-tou-structure ?open=${!!this.errorPath&&/^(seasons|bands|week|holiday|day_types|default_band)/.test(this.errorPath)}>
      <summary>${s("מבנה התעריף: עונות, פסים וימים")}</summary>
      <div class="stru">
        <div class="col">
          <b>${s("עונות")}</b>
          ${t.seasons.map((r,i)=>n`<div class="season ${this.bad(`seasons[${i}]`)}" data-tou-season-def=${r.id}>
            <div class="row"><input aria-label=${s("שם העונה")} .value=${r.name_he} ?disabled=${e} @input=${l=>this.edit(o=>{o.seasons[i].name_he=l.target.value})} />
              ${e||t.seasons.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${s("הסרת העונה")} @click=${()=>this.edit(l=>{const[o]=l.seasons.splice(i,1);delete l.schedule[o.id],delete l.prices[o.id]})}></sw-button>`}</div>
            ${this.nameEn("seasons",i,r.id,r.name_en)}
            ${r.ranges.map((l,o)=>n`<div class="rng"><span class="mut">${s("מ")}</span><input class="md ltr" aria-label=${s("מתאריך (חודש-יום)")} placeholder="MM-DD" .value=${l[0]} ?disabled=${e} @change=${h=>{const v=h.target.value.trim();$s.test(v)&&this.edit(p=>{p.seasons[i].ranges[o][0]=v})}} />
              <span class="mut">${s("עד")}</span><input class="md ltr" aria-label=${s("עד תאריך (חודש-יום)")} placeholder="MM-DD" .value=${l[1]} ?disabled=${e} @change=${h=>{const v=h.target.value.trim();$s.test(v)&&this.edit(p=>{p.seasons[i].ranges[o][1]=v})}} />
              ${e||r.ranges.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${s("הסרת טווח תאריכים")} @click=${()=>this.edit(h=>{h.seasons[i].ranges.splice(o,1)})}></sw-button>`}</div>`)}
            ${e?d:n`<div><sw-button variant="ghost" size="sm" @click=${()=>this.edit(l=>{l.seasons[i].ranges.push(["01-01","01-31"])})}>${s("+ טווח תאריכים")}</sw-button></div>`}
          </div>`)}
          ${e?d:n`<div><sw-button size="sm" data-tou-add-season @click=${()=>this.edit(r=>{const i=ns("season",r.seasons.map(l=>l.id));r.seasons.push({id:i,name_he:"עונה חדשה",ranges:[["01-01","01-31"]]}),r.prices[i]={}})}>${s("+ עונה")}</sw-button></div>`}
          <div class="hint">${s("העונות חייבות לכסות את כל השנה בלי חפיפה. 29 בפברואר שייך לעונה של 28 בפברואר.")}</div>
        </div>
        <div class="col">
          <b>${s("פסי תעריף")}</b>
          ${t.bands.map((r,i)=>n`<div class="row ${this.bad(`bands[${i}]`)}"><span class="sw" style="background:${oe(t,r.id)}"></span>
            <input aria-label=${s("שם הפס")} .value=${r.name_he} data-tou-band-name=${r.id} ?disabled=${e} @input=${l=>this.edit(o=>{o.bands[i].name_he=l.target.value})} />
            ${e||r.id===t.default_band||t.bands.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${s("הסרת הפס")} @click=${()=>this.edit(l=>{l.bands.splice(i,1);for(const o of Object.values(l.schedule))for(const h of Object.keys(o))o[h]=o[h].filter(v=>v[2]!==r.id),o[h].length||delete o[h];for(const o of Object.values(l.prices))delete o[r.id]})}></sw-button>`}</div>
            ${this.nameEn("bands",i,r.id,r.name_en)}`)}
          ${e||t.bands.length>=8?d:n`<div><sw-button size="sm" data-tou-add-band @click=${()=>this.edit(r=>{r.bands.push({id:ns("band",r.bands.map(i=>i.id)),name_he:"פס חדש"})})}>${s("+ פס")}</sw-button></div>`}
          <div class="fld"><label>${s("שאר השעות שייכות ל")}</label><select ?disabled=${e} @change=${r=>this.edit(i=>{i.default_band=r.target.value})}>${t.bands.map(r=>n`<option value=${r.id} .selected=${r.id===t.default_band}>${L("bands",r)}</option>`)}</select></div>
          <b>${s("סוגי ימים")}</b>
          <div class="dt" data-tou-day-types>${t.day_types.map((r,i)=>n`<span class="${this.bad(`day_types[${i}]`)}">${r.name_he}</span>${this.nameEn("day_types",i,r.id,r.name_en)}`)}</div>
          <b>${s("ימים")}</b>
          <div class="dt">${Is.map(r=>n`<span>${Ms[r]}</span>${a(t.week[r],`week.${r}`,(i,l)=>{i.week[r]=l??i.day_types[0].id},!1)}`)}
            <span>${s("חג")}</span>${a(t.holiday,"holiday",(r,i)=>{r.holiday=i},!0)}
            <span>${s("ערב חג")}</span>${a(t.holiday_eve,"holiday_eve",(r,i)=>{r.holiday_eve=i},!0)}</div>
          <div class="hint">${s("יום שמתאים לכמה סוגים (שבת שהיא גם ערב חג) מקבל את הסוג המאוחר ברשימה:")} ${t.day_types.map(r=>L("day_types",r)).join(` ${s("←")} `)}.</div>
        </div>
      </div>
    </details>`}render(){const t=this.definition;return t?n`<div class="tou" data-tou-editor>${this.prices(t)}${this.hours(t)}${this.structure(t)}</div>`:d}};St.styles=[...tt.styles,nt`
      .tou {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      /* CR-FIELD-UNIT-2470: the price grid (sw-table): the band's swatch and name, a price field of one fixed width with the ₪ inside
         its frame; the price cells sit on 8 px so four seasons fit the dialog */
      sw-table.t {
        --sw-table-cell-pad: 8px 10px;
      }
      sw-table.t::part(tou-band) {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px 6px;
      }
      sw-table.t::part(tou-swatch) {
        inline-size: 12px;
        block-size: 12px;
        border-radius: var(--sw-r-2xs);
        border: 1px solid var(--sw-border-strong);
        flex: none;
      }
      sw-table.t::part(tou-price) {
        inline-size: 128px;
        max-inline-size: 100%;
        gap: 4px;
      }
      .hint {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      .sw {
        display: inline-block;
        inline-size: 12px;
        block-size: 12px;
        border-radius: var(--sw-r-2xs);
        vertical-align: -1px;
        margin-inline-end: 6px;
        border: 1px solid var(--sw-border-strong);
      }
      .season {
        border: 1px solid var(--sw-border);
        border-radius: var(--sw-r-md);
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .dt {
        display: grid;
        grid-template-columns: 130px minmax(0, 1fr);
        gap: 6px 12px;
        align-items: start;
      }
      .day {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
      }
      .bar {
        display: flex;
        block-size: 22px;
        border-radius: var(--sw-r-xs);
        overflow: hidden;
        border: 1px solid var(--sw-border-strong);
      }
      .bar i {
        display: block;
        block-size: 100%;
      }
      .ticks {
        display: flex;
        justify-content: space-between;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .rng {
        display: flex;
        gap: 6px;
        align-items: center;
        flex-wrap: wrap;
      }
      .rng select {
        inline-size: auto;
        min-inline-size: 92px;
      }
      .err-on {
        outline: 2px solid var(--sw-danger);
        outline-offset: 2px;
        border-radius: var(--sw-r-sm);
      }
      details > summary {
        cursor: pointer;
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
        min-block-size: var(--elec-touch);
        display: flex;
        align-items: center;
      }
      .stru {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 14px;
        margin-block-start: 10px;
      }
      .stru .md {
        inline-size: 92px;
      }
      .en {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
      }
      .en .hint.bad {
        color: var(--sw-danger-text);
      }
      @media (max-width: 767px) {
        .dt {
          grid-template-columns: minmax(0, 1fr);
        }
        .stru {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `];Qt([y({attribute:!1})],St.prototype,"definition",2);Qt([y({type:Boolean})],St.prototype,"readonly",2);Qt([y()],St.prototype,"errorPath",2);Qt([y()],St.prototype,"priceMode",2);Qt([y({type:Number})],St.prototype,"vatRate",2);St=Qt([T("elec-tou-editor")],St);function fs(t){const e=(t??"").trim(),a=/^(-?)(\d*)(?:\.(\d*))?$/.exec(e);if(!a||!a[2]&&!a[3])return e;const r=(a[2]??"").replace(/^0+(?=\d)/,"")||"0",i=(a[3]??"").replace(/0+$/,""),l=i?`${r}.${i}`:r;return l==="0"?"0":`${a[1]}${l}`}function Gi(t,e){return t.versions.length?t.versions.filter(r=>r.effective_from<=e).sort((r,i)=>r.effective_from<i.effective_from?1:-1)[0]??null:t.current&&t.current.effective_from<=e?t.current:null}const bs=t=>JSON.stringify(t??null);function Zi(t,e,a,r){const i=a??Gi(t,e.from),l=t.kind==="tou";return!i||e.mode!==i.price_mode||(l?bs(r)!==bs(i.definition):fs(e.price)!==fs(i.price))||a!==null&&e.from!==a.effective_from?"version":e.name.trim()!==t.name?"rename":"nothing"}function Qi(t,e){const a=t.slice().sort((h,v)=>h.effective_from<v.effective_from?1:h.effective_from>v.effective_from?-1:0),r=e?a.find(h=>h.id===e.id)??e:null,i=a.filter(h=>!r||h.effective_from>r.effective_from).reverse(),l=r?a.filter(h=>h.effective_from<r.effective_from):[],o=l.map((h,v)=>({...h,until:se((v===0?r:l[v-1]).effective_from,-1)}));return{current:r,scheduled:i,past:o}}const gs=t=>t.used===!1;var Xi=Object.defineProperty,Yi=Object.getOwnPropertyDescriptor,P=(t,e,a,r)=>{for(var i=r>1?void 0:r?Yi(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&Xi(e,a,i),i};const ws=/^\d+(\.\d+)?$/,ys=/^#[0-9a-fA-F]{6}$/,Ji=t=>{const e=[1,3,5].map(a=>parseInt(t.slice(a,a+2),16)/255).map(a=>a<=.03928?a/12.92:((a+.055)/1.055)**2.4);return .2126*e[0]+.7152*e[1]+.0722*e[2]};function _s(t){const e=t.current?.definition;return e?`${e.bands.map(a=>L("bands",a,t.current?.names_en)).join(" / ")} · ${s("{n} עונות",{n:e.seasons.length})}`:s("לפי שעות")}let R=class extends tt{constructor(){super(...arguments),this.st="loading",this.tariffs=[],this.vat=null,this.settings=null,this.tOpen=!1,this.tEdit=null,this.tf={name:"",price:"",mode:"ex_vat",from:""},this.tErr={},this.tVer=null,this.tPlan=null,this.tKind="fixed",this.tDef=null,this.tErrPath="",this.tSource="",this.vOpen=!1,this.vf={rate:"",from:""},this.vErr={},this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{const t=f();[this.tariffs,this.vat,this.settings]=await Promise.all([t.listTariffs(),t.getVat(),t.getSettings().catch(()=>null)]),this.st="ready"}catch(t){this.st=Ve(t)?"forbidden":"error"}}rate(){return this.vat?.current?Number(this.vat.current.rate_percent)/100:0}tariffColumns(){const t=a=>a.current?.price_mode==="inc_vat"?s("כולל מע״מ"):s("לפני מע״מ"),e=a=>this.derived(a.current?.price??"0",a.current?.price_mode??"ex_vat");return[{key:"name",label:s("שם"),render:a=>n`<b>${a.name}</b>${a.kind==="tou"?n` <span class="chip" data-tone="info" data-nodot>${s("לפי שעות")}</span>`:d}`},{key:"price",label:s("מחיר שהוזן"),align:"end",render:a=>a.kind==="tou"?n`<span class="mut">${_s(a)}</span>`:n`<span class="num">${q(a.current?.price??0)} ₪</span>`},{key:"mode",label:s("הוזן"),render:a=>t(a)},{key:"ex",label:s("לפני מע״מ"),kind:"num",render:a=>a.kind==="tou"?"-":`${q(e(a).ex)} ₪`},{key:"inc",label:s("כולל מע״מ"),kind:"num",render:a=>a.kind==="tou"?"-":`${q(e(a).inc)} ₪`},{key:"from",label:s("בתוקף מ"),render:a=>n`<span class="num">${E(a.current?.effective_from??"")}</span>`},{key:"used",label:s("חשבונות"),render:a=>String(a.used_by)}]}derived(t,e){const a=Number(t)||0,r=this.rate();return e==="ex_vat"?{ex:a,vat:a*r,inc:a*(1+r)}:{ex:a/(1+r),vat:a-a/(1+r),inc:a}}openTariff(t){this.tEdit=t,this.tf=t?.current?{name:t.name,price:t.current.price??"",mode:t.current.price_mode,from:it()}:{name:"",price:"",mode:this.settings?.default_price_mode??"ex_vat",from:it()},this.tKind=t?.kind==="tou"?"tou":"fixed",this.tDef=t?.kind==="tou"&&t.current?.definition?de(t.current.definition):null,this.tSource="",this.tErrPath="",this.tErr={},this.tVer=null,this.tPlan=null,this.error="",this.tOpen=!0}async setKind(t){if(!(this.tEdit||this.tKind===t)&&(this.tKind=t,this.tErrPath="",this.error="",t==="tou"&&!this.tDef))try{const e=(await f().touTemplates())[0];this.tDef=de(e?.definition??ls()),this.tSource=e?Za(e.source_he,e.source_en):""}catch(e){this.tDef=ls(),this.error=I(e)}}editVersion(t){this.tEdit&&(this.tVer=t,this.tPlan=null,this.tErr={},this.tErrPath="",this.error="",this.tf={name:this.tEdit.name,price:t.price??"",mode:t.price_mode,from:t.effective_from},t.definition&&(this.tDef=de(t.definition)))}setTf(t){this.tf={...this.tf,...t},this.tPlan=null}planText(t){const e=a=>a.price===null?a.price_mode==="inc_vat"?s("מחירים לפי שעות כולל מע״מ"):s("מחירים לפי שעות לפני מע״מ"):`${q(a.price)} ₪ ${a.price_mode==="inc_vat"?s("כולל מע״מ"):s("לפני מע״מ")}`;return`${e(t.old)} ← ${e(t.new)}. ${t.message_he}`}async saveTariff(){const t=this.tf,e=this.tKind==="tou",a={};if(t.name.trim()||(a.name=s("צריך לתת שם לתעריף")),!e&&(!ws.test(t.price)||Number(t.price)<=0)&&(a.price=s("המחיר חייב להיות מספר גדול מאפס")),V(t.from)||(a.from=s("צריך לבחור תאריך")),this.tErr=a,!(Object.keys(a).length||this.busy||e&&!this.tDef)){this.busy=!0,this.error="",this.tErrPath="";try{const r={name:t.name.trim(),price:e?"":t.price,price_mode:t.mode,effective_from:t.from,definition:e?this.tDef:null};if(this.tEdit){const i=Zi(this.tEdit,t,this.tVer,e?this.tDef:null);if(i==="rename")await f().renameTariff(this.tEdit.id,r.name);else if(i==="version"){const l=await f().correctTariffVersion(this.tEdit.id,r,{replaceId:this.tVer?.id??null,base:this.tVer,confirm:!!this.tPlan});if(!l.applied&&l.plan){this.tPlan=l.plan;return}}}else await f().createTariff(r);this.tPlan=null,this.tOpen=!1,this.tariffs=await f().listTariffs()}catch(r){const i=Vt(r);Object.keys(i).length?this.tErr=i:this.error=I(r);const l=ea(r)[0];l&&(l.field==="definition"||l.field.startsWith("definition."))&&(this.tErrPath=l.field.replace(/^definition\.?/,""))}finally{this.busy=!1}}}async saveVat(){const t={};if((!ws.test(this.vf.rate)||Number(this.vf.rate)>50)&&(t.rate_percent=s("שיעור המע״מ חייב להיות בין 0 ל-50")),V(this.vf.from)||(t.effective_from=s("צריך לבחור תאריך")),this.vErr=t,!(Object.keys(t).length||this.busy)){this.busy=!0,this.error="";try{this.vat=await f().addVat(this.vf.rate,this.vf.from),this.vOpen=!1}catch(e){const a=Vt(e);Object.keys(a).length?this.vErr=a:this.error=I(e)}finally{this.busy=!1}}}async deleteVat(t){if(!(this.busy||!gs(t)||!j().manage||!await si({heading:s("מחיקת שיעור המע״מ"),body:s("למחוק את שיעור המע״מ {r}% מ-{d}? אף חיוב לא השתמש בו.",{r:t.rate_percent,d:E(t.effective_from)}),confirmLabel:s("מחיקה"),danger:!0}))){this.busy=!0,this.error="";try{this.vat=await f().deleteVat(t.id)}catch(a){this.error=I(a);try{this.vat=await f().getVat()}catch{}}finally{this.busy=!1}}}vatDel(t,e){return!e||!gs(t)?d:n`<sw-button variant="ghost" size="sm" data-vat-delete=${t.id} ?disabled=${this.busy} description=${`${s("מחיקת שיעור המע״מ")} ${t.rate_percent}% ${s("מ-")}${E(t.effective_from)}`} @click=${()=>void this.deleteVat(t)}>${s("מחיקה")}</sw-button>`}async setMode(t){if(!(!this.settings||!j().manage||this.settings.default_price_mode===t))try{this.settings=await f().saveSettings(this.settings.revision,{default_price_mode:t}),this.error=""}catch(e){this.error=I(e)}}render(){const t=j();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה למחירים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-prices" data-state="loading">${rt(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה למחירים"))}</div>`;if(this.st==="error")return n`<div class="page" data-elec="settings-prices" data-state="error">${S("error","warning",s("לא ניתן לטעון את המחירים"),{label:s("נסה שוב"),run:()=>void this.load()})}</div>`;const{current:e,scheduled:a,past:r}=Qi(this.vat?.items??[],this.vat?.current),i=t.manage,l=this.derived(this.tf.price,this.tf.mode),o=this.settings?.default_price_mode??"ex_vat";return n`<div class="page" data-elec="settings-prices" data-state="ready">
      ${this.error&&!this.tOpen&&!this.vOpen?C("err",this.error):d}
      ${e?d:C("warn",s("לא הוגדר שיעור מע״מ. בלי שיעור אי אפשר להפיק חיובים."))}
      <div class="cols side-l">
        <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${s("תעריפים")}</b><span class="sp"></span>${i?n`<sw-button variant="primary" size="sm" data-new-tariff @click=${()=>this.openTariff(null)}>${s("+ תעריף")}</sw-button>`:d}</div>
          ${this.tariffs.length?this.phone?n`<div class="list" data-tariffs>${this.tariffs.map(h=>n`<button type="button" class="li" data-tariff-row=${h.id} data-kind=${h.kind} ?disabled=${!i} @click=${()=>i&&this.openTariff(h)}><div class="grow"><div class="t1">${h.name}</div><div class="t2">${h.kind==="tou"?n`${_s(h)} · `:d}${h.current?.price_mode==="inc_vat"?s("הוזן כולל מע״מ"):s("הוזן לפני מע״מ")} · ${s("מ-")}${u(E(h.current?.effective_from??""))}</div></div>${h.kind==="tou"?n`<span class="chip c-acc nodot">${s("לפי שעות")}</span>`:n`<b class="num">${q(h.current?.price??0)} ₪</b>`}</button>`)}</div>`:n`<sw-table bare class="t" data-tariffs ?static-rows=${!i} .columns=${this.tariffColumns()} .rows=${this.tariffs}
                  .rowAttrs=${h=>({"data-tariff-row":String(h.id),"data-kind":String(h.kind)})}
                  @row-select=${i?h=>this.openTariff(h.detail.row):d}></sw-table>`:S("empty","bolt",s("אין תעריפים עדיין"),i?{label:s("+ תעריף"),primary:!0,run:()=>this.openTariff(null)}:void 0)}
        </div>
        <div class="col">
          <div class="card" data-card="vat"><div class="hd"><b class="h3">${s("שיעור מע״מ")}</b><span class="sp"></span>${i?n`<sw-button size="sm" data-new-vat @click=${()=>{this.vf={rate:"",from:it()},this.vErr={},this.error="",this.vOpen=!0}}>${s("+ שיעור חדש")}</sw-button>`:d}</div>
            ${e?n`<div class="row" style="align-items:baseline"><span style="font-size:var(--sw-fs-3xl);font-weight:700" data-vat-rate>${u(e.rate_percent+"%")}</span><span class="mut">${s("מ-")}${u(E(e.effective_from))}</span><span class="sp"></span>${this.vatDel(e,i)}</div>`:n`<div class="mut">${s("לא הוגדר")}</div>`}
            ${a.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-scheduled=${h.id}><span class="num">${h.rate_percent}%</span><span>${s("מ-")}${u(E(h.effective_from))}</span><span class="chip c-acc nodot">${s("מתוכנן")}</span><span class="sp"></span>${this.vatDel(h,i)}</div>`)}
            ${r.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-past=${h.id}><span class="num">${h.rate_percent}%</span><span>${s("עד")} ${u(E(h.until))}</span><span class="sp"></span>${this.vatDel(h,i)}</div>`)}</div>
          <div class="card" data-card="mode"><div class="hd"><b class="h3">${s("ברירת מחדל להזנת מחיר")}</b></div><div class="list" role="radiogroup" aria-label=${s("ברירת מחדל להזנת מחיר")}>
            ${["ex_vat","inc_vat"].map(h=>n`<label class="li ${o===h?"sel":""}"><input type="radio" name="mode" data-default-mode=${h} .checked=${o===h} ?disabled=${!i} @change=${()=>void this.setMode(h)} /><span class="ind"></span><div class="grow t1">${h==="ex_vat"?s("לפני מע״מ"):s("כולל מע״מ")}</div></label>`)}</div></div>
        </div>
      </div>
      <elec-dialog heading=${this.tEdit?s("עריכת תעריף"):s("תעריף חדש")} ?open=${this.tOpen} ?wide=${this.tKind==="tou"} data-dialog="tariff" @close=${()=>this.tOpen=!1}>
        <div class="form">
          <sw-field class="fld wide" label=${s("שם התעריף")}><input id="tn" class="${this.tErr.name?"err":""}" aria-invalid=${this.tErr.name?"true":"false"} data-tariff-name .value=${this.tf.name} @input=${h=>this.setTf({name:h.target.value})} />${this.tErr.name?n`<div class="msg" role="alert" slot="message">${this.tErr.name}</div>`:d}</sw-field>
          ${this.tEdit?d:n`<div class="fld wide"><span class="lbl">${s("סוג התעריף")}</span><sw-segmented label=${s("סוג התעריף")} value=${this.tKind} @change=${h=>void this.setKind(h.detail.value)}
        .options=${[{value:"fixed",label:s("מחיר קבוע"),attrs:{"data-tariff-kind":"fixed"}},{value:"tou",label:s("לפי שעות (תעו״ז)"),attrs:{"data-tariff-kind":"tou"}}]}></sw-segmented></div>`}
          ${this.tKind==="fixed"?n`<sw-field class="fld" label=${s("מחיר לקוט״ש")} unit="₪"><input id="tp" class="ltr ${this.tErr.price?"err":""}" aria-invalid=${this.tErr.price?"true":"false"} data-tariff-price inputmode="decimal" .value=${this.tf.price} @input=${h=>this.setTf({price:h.target.value})} />${this.tErr.price?n`<div class="msg" role="alert" slot="message">${this.tErr.price}</div>`:d}</sw-field>`:d}
          <div class="fld"><span class="lbl">${this.tKind==="tou"?s("המחירים שהוזנו"):s("המחיר שהוזן")}</span><sw-segmented label=${s("סוג מחיר")} value=${this.tf.mode} @change=${h=>this.setTf({mode:h.detail.value})}
        .options=${[{value:"ex_vat",label:s("לפני מע״מ"),attrs:{"data-tariff-mode":"ex_vat"}},{value:"inc_vat",label:s("כולל מע״מ"),attrs:{"data-tariff-mode":"inc_vat"}}]}></sw-segmented></div>
          <sw-field class="fld" label=${s("בתוקף מתאריך")}><input id="tf" type="date" lang=${ht()} class="ltr ${this.tErr.effective_from?"err":""}" aria-invalid=${this.tErr.effective_from?"true":"false"} data-tariff-from .value=${this.tf.from} @change=${h=>this.setTf({from:h.target.value})} />${this.tErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.tErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.tKind==="fixed"&&e?n`<div class="card soft" data-tariff-derived><dl class="kv"><dt>${s("לפני מע״מ")}</dt><dd>${u(q(l.ex)+" ₪")}</dd><dt>${s("מע״מ")} ${u(e.rate_percent+"%")}</dt><dd>${u(q(l.vat)+" ₪")}</dd><dt>${s("כולל מע״מ")}</dt><dd>${u(q(l.inc)+" ₪")}</dd></dl></div>`:d}
        ${this.tKind==="tou"&&this.tSource&&!this.tEdit?C("info",this.tSource):d}
        ${this.tKind==="tou"&&this.tDef?n`<elec-tou-editor .definition=${this.tDef} .priceMode=${this.tf.mode} .vatRate=${e?Number(e.rate_percent)/100:null} .errorPath=${this.tErrPath}
            @tou-change=${h=>{this.tDef=h.detail,this.tPlan=null,this.tErrPath=""}}></elec-tou-editor>`:d}
        ${this.tEdit&&this.tEdit.versions.length?n`<b class="h3">${s("גרסאות")}</b><div class="list" data-tariff-versions>${this.tEdit.versions.map(h=>n`<div class="ver" data-version=${h.id} aria-current=${this.tVer?.id===h.id?"true":"false"}><span class="num">${h.definition?s("לפי שעות"):`${q(h.price??0)} ₪`}</span><span>${h.price_mode==="inc_vat"?s("כולל מע״מ"):s("לפני מע״מ")} · ${s("מ-")}${u(E(h.effective_from))}</span>${j().manage?n`<button type="button" class="btn ghost sm" data-version-edit=${h.id} aria-label=${s("תיקון המחיר")} @click=${()=>this.editVersion(h)}>${s("תיקון")}</button>`:d}</div>`)}</div>`:d}
        ${this.tPlan?C("warn",this.planText(this.tPlan)):d}
        ${this.error?C("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveTariff()}>${this.tPlan?s("אישור והחלפה"):this.tVer?s("שמירת תיקון"):s("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.tOpen=!1}>${s("ביטול")}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${s("שיעור מע״מ חדש")} ?open=${this.vOpen} data-dialog="vat" @close=${()=>this.vOpen=!1}>
        <div class="form">
          <sw-field class="fld" label=${s("שיעור")} unit="%"><input id="vr" class="ltr ${this.vErr.rate_percent?"err":""}" aria-invalid=${this.vErr.rate_percent?"true":"false"} data-vat-input inputmode="decimal" .value=${this.vf.rate} @input=${h=>this.vf={...this.vf,rate:h.target.value}} />${this.vErr.rate_percent?n`<div class="msg" role="alert" slot="message">${this.vErr.rate_percent}</div>`:d}</sw-field>
          <sw-field class="fld" label=${s("בתוקף מתאריך")}><input id="vf" type="date" lang=${ht()} class="ltr ${this.vErr.effective_from?"err":""}" aria-invalid=${this.vErr.effective_from?"true":"false"} data-vat-from .value=${this.vf.from} @change=${h=>this.vf={...this.vf,from:h.target.value}} />${this.vErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.vErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.error?C("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveVat()}>${s("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.vOpen=!1}>${s("ביטול")}</sw-button>
      </elec-dialog>
    </div>`}};P([c()],R.prototype,"st",2);P([c()],R.prototype,"tariffs",2);P([c()],R.prototype,"vat",2);P([c()],R.prototype,"settings",2);P([c()],R.prototype,"tOpen",2);P([c()],R.prototype,"tEdit",2);P([c()],R.prototype,"tf",2);P([c()],R.prototype,"tErr",2);P([c()],R.prototype,"tVer",2);P([c()],R.prototype,"tPlan",2);P([c()],R.prototype,"tKind",2);P([c()],R.prototype,"tDef",2);P([c()],R.prototype,"tErrPath",2);P([c()],R.prototype,"tSource",2);P([c()],R.prototype,"vOpen",2);P([c()],R.prototype,"vf",2);P([c()],R.prototype,"vErr",2);P([c()],R.prototype,"busy",2);P([c()],R.prototype,"error",2);R=P([T("elec-settings-prices")],R);function tr(t,e,a){const r=it();return{schema:"arx.energy.bill_snapshot/1",doc:{title_he:"חשבון צריכת חשמל ודרישת תשלום",subtitle_he:"אינו חשבונית מס",is_tax_invoice:!1},bill:{id:"",number:"2026-09-0001",revision:1,replaces:null,state:"issued",issue_date:r,due_date:e.mode==="net_days"?se(r,e.days):`${r.slice(0,7)}-${String(e.day_of_month).padStart(2,"0")}`,expected_due_date:null,payment_terms:{mode:e.mode,days:e.days,day_of_month:e.day_of_month}},period:{from:"2026-09-01",to:"2026-09-30",days:30},business:{...t,logo:a?{sha256:"x",mime:"image/png"}:null},customer:{id:"c",customer_number:"0001",name:"לקוח לדוגמה",address:"רחוב הדוגמה 12, עיר לדוגמה",phone:"",email:"",tax_id:""},account:{id:"a",name:"חשבון לדוגמה",tariff:{id:"t",name:"תעריף"},formula:{text:"[מונה]",sentence_he:"מונה לדוגמה"}},meters:[{meter_id:"m",name:"מונה לדוגמה",coefficient:"1",start:{at:"2026-09-01T00:00:00Z",reading_kwh:"1000.00",kind:"reading"},end:{at:"2026-09-30T23:59:00Z",reading_kwh:"1776.20",kind:"reading"},consumption_kwh:"776.20",contribution_kwh:"776.20"}],lines:[{from:"2026-09-01",to:"2026-09-30",kwh:"776.20",price_entered:"0.5430",price_mode:"ex_vat",unit_price_ex_vat:"0.5430",amount_ex_vat:"421.48",vat_rate_percent:"18",vat_amount:"75.87",total:"497.35"}],totals:{currency:"ILS",kwh:"776.20",amount_ex_vat:"421.48",vat_amount:"75.87",total:"497.35",vat_breakdown:[{rate_percent:"18",base:"421.48",vat:"75.87"}],price_mode_note_he:null},notes:[],history:{current:null,previous:[],same_period_last_year:null},meta:{software_version:"",computed_at:""}}}let pt=class extends tt{constructor(){super(...arguments),this.st="loading",this.s=null,this.biz={name:"",registration_no:"",address:"",phone:"",email:"",accent_color:"#2767ed",footer_note:""},this.terms={mode:"net_days",days:14,day_of_month:15},this.delay="6",this.errs={},this.busy=!1,this.error="",this.ok=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.apply(await f().getSettings()),this.st="ready"}catch(t){this.st=Ve(t)?"forbidden":"error"}}apply(t){this.s=t,this.biz={...t.business},this.terms={...t.payment_terms},this.delay=String(t.auto.delay_hours)}keepEdits(t){this.s=t}validate(){const t={};return this.biz.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.biz.email)&&(t.email=s("כתובת דוא״ל לא תקינה")),ys.test(this.biz.accent_color)?Ji(this.biz.accent_color)>.6&&(t.accent_color=s("הצבע בהיר מדי להדפסה")):t.accent_color=s("צבע לא תקין"),this.terms.mode==="net_days"&&!(Number.isInteger(this.terms.days)&&this.terms.days>=0&&this.terms.days<=120)&&(t.days=s("מספר הימים חייב להיות בין 0 ל-120")),this.terms.mode==="day_of_month"&&!(Number.isInteger(this.terms.day_of_month)&&this.terms.day_of_month>=1&&this.terms.day_of_month<=31)&&(t.day_of_month=s("היום בחודש חייב להיות בין 1 ל-31")),(!/^\d+$/.test(this.delay)||Number(this.delay)>72)&&(t.delay_hours=s("ההשהיה חייבת להיות בין 0 ל-72 שעות")),this.errs=t,!Object.keys(t).length}async save(){if(!(!this.s||this.busy||!this.validate())){this.busy=!0,this.error="",this.ok=!1;try{this.apply(await f().saveSettings(this.s.revision,{business:this.biz,payment_terms:this.terms,auto:{delay_hours:Number(this.delay)}})),this.ok=!0}catch(t){const e=Vt(t);Object.keys(e).length?this.errs=e:this.error=I(t)}finally{this.busy=!1}}}async logo(t){if(t){if(this.error="",!/^image\/(png|jpeg)$/.test(t.type)||t.size>1024*1024){this.error=s("הלוגו חייב להיות PNG או JPEG עד 1MB.");return}try{await f().uploadLogo(t),this.keepEdits(await f().getSettings())}catch(e){this.error=I(e)}}}async removeLogo(){try{await f().removeLogo(),this.keepEdits(await f().getSettings())}catch(t){this.error=I(t)}}fld(t,e,a={}){const r=this.errs[t];return n`<sw-field class="fld ${a.wide?"wide":""}" label=${e}>
      ${a.area?n`<textarea id="b-${t}" name=${t} .value=${this.biz[t]} @input=${i=>this.biz={...this.biz,[t]:i.target.value}}></textarea>`:n`<input id="b-${t}" name=${t} class="${a.ltr?"ltr":""} ${r?"err":""}" aria-invalid=${r?"true":"false"} .value=${this.biz[t]} @input=${i=>{this.biz={...this.biz,[t]:i.target.value},this.errs={...this.errs,[t]:""}}} />`}
      ${r?n`<div class="msg" role="alert" slot="message" data-field-error=${t}>${r}</div>`:d}</sw-field>`}render(){const t=j();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-business" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-business" data-state="loading">${rt(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-business" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="error"||!this.s)return n`<div class="page" data-elec="settings-business" data-state="error">${S("error","warning",s("לא ניתן לטעון את ההגדרות"),{label:s("נסה שוב"),run:()=>void this.load()})}</div>`;const e=t.manage,a=this.s,r=a.logo?f().logoUrl(a.logo.sha256):"",i=sa("accent","light",8),l=this.terms;return n`<div class="page" data-elec="settings-business" data-state="ready">
      <div class="cols side-l"><div class="card" style="min-inline-size:0"><fieldset style="border:0;margin:0;padding:0;min-inline-size:0" ?disabled=${!e}><div class="form">
        <div class="fld wide"><span class="lbl">${s("לוגו")}</span><div class="row">
          <div class="chip c-mut nodot" style="inline-size:96px;block-size:96px;padding:0;justify-content:center;border-radius:var(--sw-r-lg);overflow:hidden" data-logo>${r?n`<img src=${r} alt=${s("לוגו")} style="max-inline-size:100%;max-block-size:100%" />`:n`<span class="mut">${s("אין לוגו")}</span>`}</div>
          <div><label class="btn" style="cursor:pointer">${a.logo?s("החלפה"):s("העלאת לוגו")}<input type="file" accept="image/png,image/jpeg" data-logo-input style="position:absolute;inline-size:1px;block-size:1px;opacity:0" @change=${o=>void this.logo(o.target.files?.[0])} /></label>
            ${a.logo?n` <sw-button variant="ghost" data-logo-remove @click=${()=>void this.removeLogo()}>${s("הסרה")}</sw-button>`:d}<div class="mut" style="margin-block-start:6px">${s("PNG או JPEG, עד 1MB")}</div></div></div></div>
        ${this.fld("name",s("שם העסק"),{wide:!0})}${this.fld("registration_no",s("ח.פ. / ע.מ."),{ltr:!0})}${this.fld("phone",s("טלפון"),{ltr:!0})}${this.fld("address",s("כתובת"),{wide:!0})}${this.fld("email",s("דוא״ל"),{ltr:!0})}
        <div class="fld"><span class="lbl" id="acc">${s("צבע המותג")}</span><div class="row" role="group" aria-labelledby="acc" data-accent>
          ${i.map(o=>n`<button type="button" class="tok swatch" data-swatch=${o} aria-label=${s("צבע {c}",{c:o})} aria-pressed=${this.biz.accent_color.toLowerCase()===o} style="background:${o};border:2px solid ${this.biz.accent_color.toLowerCase()===o?"var(--sw-text)":"transparent"}" @click=${()=>this.biz={...this.biz,accent_color:o}}></button>`)}
          <input type="color" data-accent-color aria-label=${s("בחירה חופשית של צבע")} .value=${ys.test(this.biz.accent_color)?this.biz.accent_color:"#2767ed"} @input=${o=>this.biz={...this.biz,accent_color:o.target.value}} /></div>
          ${this.errs.accent_color?n`<div class="msg" role="alert" data-field-error="accent_color">${this.errs.accent_color}</div>`:d}</div>
        ${this.fld("footer_note",s("הערה קבועה בתחתית החיוב"),{wide:!0,area:!0})}
        <div class="fld wide"><span class="lbl">${s("מספור חיובים")}</span><div class="row" data-numbering style="padding:8px 12px;border:1px solid var(--sw-border-strong);border-radius:var(--sw-r-sm)"><span class="num">${a.numbering.format}</span><span class="sp"></span><span class="mut">${s("שנה-חודש-מספר לקוח, למשל")} ${u("2026-12-0001")}</span></div></div>
        <div class="fld wide"><span class="lbl" id="pt">${s("תנאי תשלום")}</span><div class="row"><sw-segmented label=${s("תנאי תשלום")} value=${l.mode} @change=${o=>this.terms={...l,mode:o.detail.value}}
        .options=${[{value:"net_days",label:s("ימים מיום ההפקה"),attrs:{"data-terms":"net_days"}},{value:"day_of_month",label:s("יום קבוע בחודש"),attrs:{"data-terms":"day_of_month"}}]}></sw-segmented>
          ${l.mode==="net_days"?n`<sw-field class="terms-n" style="inline-size:132px" unit=${s("ימים")}><input class="ltr ${this.errs.days?"err":""}" data-days type="number" min="0" max="120" aria-label=${s("ימים לתשלום")} aria-invalid=${this.errs.days?"true":"false"} .value=${String(l.days)} @input=${o=>this.terms={...l,days:Number(o.target.value)}} /></sw-field>`:n`<sw-field class="terms-n" style="inline-size:132px" unit=${s("בחודש")}><input class="ltr ${this.errs.day_of_month?"err":""}" data-day-of-month type="number" min="1" max="31" aria-label=${s("יום בחודש")} aria-invalid=${this.errs.day_of_month?"true":"false"} .value=${String(l.day_of_month)} @input=${o=>this.terms={...l,day_of_month:Number(o.target.value)}} /></sw-field>`}</div>
          ${this.errs.days||this.errs.day_of_month?n`<div class="msg" role="alert" data-field-error="terms">${this.errs.days||this.errs.day_of_month}</div>`:d}</div>
        <sw-field class="fld wide delay" style="max-inline-size:340px" label=${s("יצירת טיוטה אוטומטית")} unit=${s("שעות אחרי סוף התקופה")}><input id="dl" class="ltr ${this.errs.delay_hours?"err":""}" aria-invalid=${this.errs.delay_hours?"true":"false"} data-delay type="number" min="0" max="72" .value=${this.delay} @input=${o=>{this.delay=o.target.value,this.errs={...this.errs,delay_hours:""}}} />${this.errs.delay_hours?n`<div class="msg" role="alert" slot="message" data-field-error="delay_hours">${this.errs.delay_hours}</div>`:d}</sw-field>
      </div></fieldset>
      ${this.error?C("err",this.error):d}${this.ok?C("ok",s("ההגדרות נשמרו")):d}
      ${e?n`<div class="row" style="margin-block-start:14px"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${s("שמירה")}</sw-button></div>`:d}</div>
      <div class="card"><div class="hd"><b class="h3">${s("תצוגה מקדימה")}</b></div><div style="overflow:hidden;max-block-size:320px;border-radius:var(--sw-r-sm)" data-preview><elec-bill-paper .snapshot=${tr(this.biz,l,!!a.logo)} .logo=${r} hash=""></elec-bill-paper></div></div></div>
    </div>`}};P([c()],pt.prototype,"st",2);P([c()],pt.prototype,"s",2);P([c()],pt.prototype,"biz",2);P([c()],pt.prototype,"terms",2);P([c()],pt.prototype,"delay",2);P([c()],pt.prototype,"errs",2);P([c()],pt.prototype,"busy",2);P([c()],pt.prototype,"error",2);P([c()],pt.prototype,"ok",2);pt=P([T("elec-settings-business")],pt);var er=Object.defineProperty,sr=Object.getOwnPropertyDescriptor,Xt=(t,e,a,r)=>{for(var i=r>1?void 0:r?sr(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&er(e,a,i),i};let fe=class extends tt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t,e]=this.segments;return t?t==="new"?n`<elec-account-wizard></elec-account-wizard>`:e==="edit"?n`<elec-account-wizard .accountId=${t}></elec-account-wizard>`:n`<elec-account-page .accountId=${t} .tab=${e==="history"||e==="bills"?e:"status"}></elec-account-page>`:n`<elec-accounts-list></elec-accounts-list>`}};Xt([y({attribute:!1})],fe.prototype,"segments",2);Xt([y({attribute:!1})],fe.prototype,"params",2);fe=Xt([T("elec-accounts-page")],fe);let be=class extends tt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t]=this.segments;return t?n`<elec-bill-page .billId=${t}></elec-bill-page>`:n`<elec-bills-list></elec-bills-list>`}};Xt([y({attribute:!1})],be.prototype,"segments",2);Xt([y({attribute:!1})],be.prototype,"params",2);be=Xt([T("elec-bills-page")],be);var ar=Object.defineProperty,ir=Object.getOwnPropertyDescriptor,z=(t,e,a,r)=>{for(var i=r>1?void 0:r?ir(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&ar(e,a,i),i};const rr=[{id:"kWh",label:s("קוט״ש")},{id:"Wh",label:s("וואט־שעה")},{id:"MWh",label:s("מגוואט־שעה")}],As=nt`
  .rd {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  h3 {
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
  }
  h4 {
    margin: 4px 0 0;
    font-size: var(--sw-fs-sm);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-text-2);
  }
  .li {
    flex-wrap: wrap;
  }
  .li.dis .t1 .num {
    text-decoration: line-through;
  }
  .acts {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .cal {
    font-size: var(--sw-fs-sm);
    color: var(--sw-text-2);
  }
  .sug {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  ${aa}
`;let Ut=class extends Ot{constructor(){super(...arguments),this.bubbleSkin=new Wt(this),this.log=null,this.canManage=!1,this.error=""}open(t){this.dispatchEvent(new CustomEvent("open-dialog",{detail:t}))}calLine(t){const e=t.calibration;return e.identity?n`<div class="cal" data-calibration="none">${s("ללא כיול: הקריאות כפי שהמונה מדווח")}</div>`:n`<div class="cal" data-calibration=${e.calibration_id??""}>${s("כיול מ-")}<span class="num">${Kt(e.effective_date)}</span> · ${s("מקדם")} <span class="num">${e.factor}</span>
      · ${s("הפרש")} <span class="num ltr">${ee(e.offset_kwh)}</span> ${s("קוט״ש")}</div>`}reading(t){const e=t.deviation_kwh==null?s("אין ערך מערכת לזמן הזה"):n`${s("מהמערכת")} <span class="num ltr">${ee(t.deviation_kwh)}</span>`;return n`<div class="li ${t.voided_at?"dis":""}" data-reading=${t.id??""}>
      <div class="grow">
        <div class="t1"><span class="num">${ce(t.value_kwh)}</span> ${s("קוט״ש")} · <span class="num">${Ft(t.read_at)}</span></div>
        <div class="t2 wrap">${e}${t.created_by_name?` · ${t.created_by_name}`:""}${t.note?` · ${t.note}`:""}${t.voided_at?n` · <b>${s("בוטלה")}</b>${t.voided_by_name?` (${t.voided_by_name})`:""}`:""}</div>
      </div>
      <span class="chip nodot ${t.effect==="allocation"?"c-acc":"c-mut"}" data-effect=${t.effect_reason} title=${t.message}>${qi[t.effect_reason]}</span>
      ${this.canManage&&t.can_undo&&t.id?n`<sw-button size="sm" variant="ghost" data-reading-undo=${t.id} @click=${()=>this.open({kind:"undo-reading",id:t.id})}>${s("ביטול")}</sw-button>`:d}
    </div>`}calibration(t){return n`<div class="li ${t.voided_at?"dis":""}" data-cal=${t.id??""}>
      <div class="grow">
        <div class="t1">${s("מ-")}<span class="num">${Kt(t.effective_date)}</span> · ${s("מקדם")} <span class="num">${t.factor}</span> · ${s("הפרש")} <span class="num ltr">${ee(t.offset_kwh)}</span></div>
        <div class="t2 wrap">${t.created_by_name??""}${t.note?` · ${t.note}`:""}${t.voided_at?n` · <b>${s("בוטל")}</b>`:""}</div>
      </div>
      ${t.in_force?n`<span class="chip nodot c-acc">${s("בתוקף")}</span>`:d}
      ${this.canManage&&t.can_undo&&t.id?n`<sw-button size="sm" variant="ghost" data-cal-undo=${t.id} @click=${()=>this.open({kind:"undo-calibration",id:t.id})}>${s("ביטול")}</sw-button>`:d}
    </div>`}render(){const t=this.log;return n`<div class="rd" data-readings>
      <div class="row"><h3>${s("קריאות ידניות וכיול")}</h3><span class="sp"></span>
        ${this.canManage&&t?n`<div class="acts"><sw-button size="sm" data-reading-add @click=${()=>this.open({kind:"reading"})}>${s("קריאה ידנית")}</sw-button>
              <sw-button size="sm" data-calibrate @click=${()=>this.open({kind:"calibrate"})}>${s("כיול")}</sw-button></div>`:d}</div>
      ${this.error?n`<div class="alert err" role="alert" data-readings-error>${this.error}</div>`:d}
      ${t?n`${this.calLine(t)}
            ${this.canManage&&t.suggestion?n`<div class="alert info sug" data-suggestion><div>${s("לפי שתי קריאות ההשוואה: מקדם")} <span class="num">${t.suggestion.factor}</span></div><span class="sp"></span>
                  <sw-button size="sm" data-suggestion-apply @click=${()=>this.open({kind:"calibrate",factor:t.suggestion.factor,anchor:t.suggestion.anchor_reading_id})}>${s("כיול לפי ההצעה")}</sw-button></div>`:d}
            ${t.items.length?n`<div class="list" data-reading-list>${t.items.map(e=>this.reading(e))}</div>`:n`<div class="mut" data-reading-empty>${s("אין קריאות ידניות")}</div>`}
            ${t.calibrations.length?n`<h4>${s("כיולים")}</h4><div class="list" data-cal-list>${t.calibrations.map(e=>this.calibration(e))}</div>`:d}`:this.error?d:n`<div class="skl" style="inline-size:60%"></div>`}
    </div>`}};Ut.styles=[wt,As];z([y({attribute:!1})],Ut.prototype,"log",2);z([y({type:Boolean})],Ut.prototype,"canManage",2);z([y()],Ut.prototype,"error",2);Ut=z([T("elec-meter-readings")],Ut);let D=class extends Ot{constructor(){super(...arguments),this.bubbleSkin=new Wt(this),this.meterId="",this.log=null,this.kind="",this.targetId="",this.presetFactor="",this.presetAnchor="",this.when="",this.value="",this.unit="kWh",this.note="",this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.date="",this.mode="anchor",this.anchor="",this.factor="1",this.offset="0",this.reason="",this.timer=0,this.seq=0}willUpdate(t){t.has("kind")&&this.kind&&this.reset()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}reset(){if(this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.reason="",this.note="",this.kind==="reading"&&(this.when=De(new Date),this.value="",this.unit="kWh"),this.kind==="calibrate"){const t=De(new Date).slice(0,10),e=this.log?.first_calibration_date??"";this.date=e&&e>t?e:t,this.factor=this.presetFactor||"1";const a=this.anchors();this.anchor=this.presetAnchor||a[0]?.id||"",this.mode=a.length?"anchor":"offset",this.offset="0",this.schedule()}}anchors(){return(this.log?.items??[]).filter(t=>!t.voided_at&&t.id&&(t.system_kwh!=null||t.effect==="allocation"))}close(){window.clearTimeout(this.timer),this.dispatchEvent(new CustomEvent("close"))}saved(t){this.dispatchEvent(new CustomEvent("saved",{detail:t}))}readingBody(t){const e={},a=Ai(this.when);a?Date.parse(a)>Date.now()+3e5&&(e.when=s("זמן הקריאה בעתיד")):e.when=s("צריך לבחור תאריך ושעה");const r=pe(this.value);return r==null&&(e.value=s("צריך להזין מספר תקין")),t||(this.fieldErrors=e),Object.keys(e).length||!a||r==null?null:{read_at:a,value:r,unit:this.unit,...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}calibrationBody(t){const e={};/^\d{4}-\d{2}-\d{2}$/.test(this.date)||(e.date=s("צריך לבחור תאריך"));const a=Li(this.factor);a==null&&(e.factor=s("מקדם בין 0.5 ל-2"));let r="0";if(this.mode==="offset"){const i=this.offset.trim().replace(",",".");r=/^[-−]?\d+(\.\d+)?$/.test(i)?i.replace("−","-"):null,r==null&&(e.offset=s("צריך להזין מספר תקין"))}else this.anchor||(e.anchor=s("צריך לבחור קריאה"));return t||(this.fieldErrors=e),Object.keys(e).length||a==null?null:{effective_date:this.date,factor:a,...this.mode==="anchor"?{anchor_reading_id:this.anchor}:{offset_kwh:r??"0"},...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.runPreview(),350)}async runPreview(){const t=++this.seq;try{if(this.kind==="reading"){const e=this.readingBody(!0);if(!e)return this.preview=null,void(this.previewError="");const a=await $e(this.meterId,e);t===this.seq&&(this.preview=a.reading,this.previewError="")}else if(this.kind==="calibrate"){const e=this.calibrationBody(!0);if(!e)return this.preview=null,void(this.previewError="");const a=await us(this.meterId,e);t===this.seq&&(this.preview=a.calibration,this.previewError="")}}catch(e){t===this.seq&&(this.preview=null,this.previewError=ct(e))}}async save(){if(this.busy)return;const t=this.kind==="reading"?this.readingBody(!1):this.calibrationBody(!1);if(t){this.busy=!0,this.error="";try{const e=this.kind==="reading"?await $e(this.meterId,t):await us(this.meterId,t);e.log&&this.saved(e.log),this.close()}catch(e){this.error=ct(e);const a=ia(e);a.length&&(this.fieldErrors=Object.fromEntries(a.map(r=>[r==="read_at"?"when":r==="effective_date"?"date":r==="offset_kwh"?"offset":r==="anchor_reading_id"?"anchor":r," "])))}finally{this.busy=!1}}}async undo(){if(!this.busy){this.busy=!0,this.error="";try{const t=this.kind==="undo-reading"?await ji(this.meterId,this.targetId,this.reason.trim()||void 0):await Bi(this.meterId,this.targetId,this.reason.trim()||void 0);this.saved(t),this.close()}catch(t){this.error=ct(t)}finally{this.busy=!1}}}fieldMsg(t){const e=this.fieldErrors[t];return e&&e.trim()?n`<div class="msg" role="alert" data-field-error=${t}>${e}</div>`:d}readingPreview(){const t=this.preview;return this.previewError?n`<div class="alert warn" role="status" data-reading-preview="error">${this.previewError}</div>`:t?n`<div class="pv" data-reading-preview=${t.effect_reason}>
      <dl class="kv">
        <dt>${s("המערכת באותו זמן")}</dt><dd>${t.system_kwh==null?s("אין ערך"):n`<span class="num">${ce(t.system_kwh)}</span> ${s("קוט״ש")}`}</dd>
        ${t.deviation_kwh==null?d:n`<dt>${s("הפרש")}</dt><dd><span class="num ltr">${ee(t.deviation_kwh)}</span> ${s("קוט״ש")}</dd>`}
      </dl>
      <div data-preview-message>${t.message}</div>
    </div>`:d}renderReading(){const t=(e,a)=>{this[e]=a,e!=="note"&&(this.fieldErrors={...this.fieldErrors,[e]:""},this.schedule())};return n`<sw-dialog open heading=${s("קריאה ידנית")} data-reading-dialog @close=${e=>{e.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="fld"><label for="rw">${s("תאריך ושעה")}</label>
          <div class="inp ${this.fieldErrors.when?"err":""}"><input id="rw" type="datetime-local" lang=${ht()} data-reading-when max=${De(new Date)} .value=${this.when} @input=${e=>t("when",e.target.value)} /></div>
          ${this.fieldMsg("when")}</div>
        <div class="fld"><label for="rv">${s("קריאת המונה")}</label>
          <div class="inp ${this.fieldErrors.value?"err":""}"><input id="rv" data-reading-value inputmode="decimal" autocomplete="off" dir="ltr" .value=${this.value} @input=${e=>t("value",e.target.value)} />
            <select data-reading-unit aria-label=${s("יחידה")} @change=${e=>{this.unit=e.target.value,this.schedule()}}>
              ${rr.map(e=>n`<option value=${e.id} ?selected=${e.id===this.unit}>${e.label}</option>`)}</select></div>
          ${this.fieldMsg("value")}</div>
        <div class="fld wide"><label for="rn">${s("הערה (לא חובה)")}</label><div class="inp"><input id="rn" data-reading-note maxlength="500" .value=${this.note} @input=${e=>t("note",e.target.value)} /></div></div>
        <div class="wide">${this.readingPreview()}</div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="primary" data-reading-save ?disabled=${this.busy} @click=${()=>void this.save()}>${s("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${s("ביטול")}</sw-button>
    </sw-dialog>`}renderCalibrate(){const t=this.anchors(),e=this.preview,a=this.log?.first_calibration_date??"",r=(i,l)=>{this[i]=l,this.fieldErrors={...this.fieldErrors,[i]:""},this.schedule()};return n`<sw-dialog open heading=${s("כיול מונה")} data-calibrate-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="hint wide">${s("מהתאריך: קריאה פיזית = מקדם × מונה המערכת + הפרש. חיובים שהופקו לא משתנים.")}</div>
        <div class="fld"><label for="cd">${s("בתוקף מ-")}</label>
          <div class="inp ${this.fieldErrors.date?"err":""}"><input id="cd" type="date" lang=${ht()} data-cal-date min=${a} .value=${this.date} @input=${i=>r("date",i.target.value)} /></div>
          ${this.fieldMsg("date")}</div>
        <div class="fld"><label for="cf">${s("מקדם")}</label>
          <div class="inp ${this.fieldErrors.factor?"err":""}"><input id="cf" data-cal-factor inputmode="decimal" dir="ltr" .value=${this.factor} @input=${i=>r("factor",i.target.value)} /></div>
          ${this.fieldMsg("factor")}</div>
        <div class="fld wide"><span class="lbl">${s("הפרש")}</span>
          <sw-segmented label=${s("הפרש")} value=${this.mode} @change=${i=>{this.mode=i.detail.value,this.schedule()}}
            .options=${[{value:"anchor",label:s("לפי קריאה ידנית"),disabled:!t.length,attrs:{"data-cal-mode":"anchor"}},{value:"offset",label:s("הזנה ידנית"),attrs:{"data-cal-mode":"offset"}}]}></sw-segmented></div>
        ${this.mode==="anchor"?n`<div class="fld wide"><label for="ca">${s("קריאה")}</label>
              <div class="inp ${this.fieldErrors.anchor?"err":""}"><select id="ca" data-cal-anchor @change=${i=>r("anchor",i.target.value)}>
                ${t.map(i=>n`<option value=${i.id} ?selected=${i.id===this.anchor}>${Ft(i.read_at)} · ${ce(i.value_kwh)} ${s("קוט״ש")}</option>`)}</select></div>
              ${this.fieldMsg("anchor")}</div>`:n`<div class="fld wide"><label for="co">${s("הפרש (קוט״ש)")}</label>
              <div class="inp ${this.fieldErrors.offset?"err":""}"><input id="co" data-cal-offset inputmode="decimal" dir="ltr" .value=${this.offset} @input=${i=>r("offset",i.target.value)} /></div>
              ${this.fieldMsg("offset")}</div>`}
        <div class="fld wide"><label for="cn">${s("הערה (לא חובה)")}</label><div class="inp"><input id="cn" data-cal-note maxlength="500" .value=${this.note} @input=${i=>this.note=i.target.value} /></div></div>
        ${this.previewError?n`<div class="alert warn wide" role="status" data-cal-preview="error">${this.previewError}</div>`:e?n`<div class="pv wide" data-cal-preview><div>${s("מ-")}<span class="num">${Kt(e.effective_date)}</span>: ${s("מקדם")} <span class="num">${e.factor}</span>, ${s("הפרש")} <span class="num ltr">${ee(e.offset_kwh)}</span> ${s("קוט״ש")}</div></div>`:d}
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="primary" data-cal-save ?disabled=${this.busy} @click=${()=>void this.save()}>${s("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${s("ביטול")}</sw-button>
    </sw-dialog>`}renderUndo(){const t=this.kind==="undo-reading",e=t?this.log?.items.find(i=>i.id===this.targetId):void 0,a=t?void 0:this.log?.calibrations.find(i=>i.id===this.targetId),r=e?n`${s("הקריאה")} <span class="num">${ce(e.value_kwh)}</span> ${s("קוט״ש מ-")}<span class="num">${Ft(e.read_at)}</span>`:a?n`${s("הכיול מ-")}<span class="num">${Kt(a.effective_date)}</span>`:"";return n`<sw-dialog open heading=${t?s("ביטול קריאה ידנית"):s("ביטול כיול")} data-undo-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="wide">${r} ${s("תבוטל ותישאר ברשימה כמבוטלת.")}</div>
        <div class="fld wide"><label for="ur">${s("סיבה (לא חובה)")}</label><div class="inp"><input id="ur" data-undo-reason maxlength="300" .value=${this.reason} @input=${i=>this.reason=i.target.value} /></div></div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="danger" data-undo-confirm ?disabled=${this.busy} @click=${()=>void this.undo()}>${t?s("ביטול הקריאה"):s("ביטול הכיול")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${s("חזרה")}</sw-button>
    </sw-dialog>`}render(){return this.kind==="reading"?this.renderReading():this.kind==="calibrate"?this.renderCalibrate():this.kind==="undo-reading"||this.kind==="undo-calibration"?this.renderUndo():d}};D.styles=[wt,As,nt`
      :host {
        display: contents;
      }
      .pv {
        display: flex;
        flex-direction: column;
        gap: 6px;
        padding: 10px 12px;
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
        font-size: var(--sw-fs-sm);
      }
      dl.kv {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 4px 14px;
        margin: 0;
      }
      dl.kv dt {
        color: var(--sw-text-3);
      }
      dl.kv dd {
        margin: 0;
      }
      .form {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .form .wide {
        grid-column: 1 / -1;
      }
      .hint {
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
      @media (max-width: 520px) {
        .form {
          grid-template-columns: 1fr;
        }
      }
    `];z([y()],D.prototype,"meterId",2);z([y({attribute:!1})],D.prototype,"log",2);z([y()],D.prototype,"kind",2);z([y()],D.prototype,"targetId",2);z([y()],D.prototype,"presetFactor",2);z([y()],D.prototype,"presetAnchor",2);z([c()],D.prototype,"when",2);z([c()],D.prototype,"value",2);z([c()],D.prototype,"unit",2);z([c()],D.prototype,"note",2);z([c()],D.prototype,"preview",2);z([c()],D.prototype,"previewError",2);z([c()],D.prototype,"error",2);z([c()],D.prototype,"fieldErrors",2);z([c()],D.prototype,"busy",2);z([c()],D.prototype,"date",2);z([c()],D.prototype,"mode",2);z([c()],D.prototype,"anchor",2);z([c()],D.prototype,"factor",2);z([c()],D.prototype,"offset",2);z([c()],D.prototype,"reason",2);D=z([T("elec-reading-dialogs")],D);var nr=Object.defineProperty,lr=Object.getOwnPropertyDescriptor,X=(t,e,a,r)=>{for(var i=r>1?void 0:r?lr(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&nr(e,a,i),i};const je={reporting:s("מדווח"),stale:s("לא מדווח"),paused:s("מושהה")},Be={reporting:"c-ok",stale:"c-warn",paused:"c-mut"},ks={hours:s("24 שעות"),days:s("30 ימים"),months:s("12 חודשים")},or={install:s("התקנה"),reset:s("איפוס"),replace:s("החלפת מונה"),source_change:s("שינוי מקור")};function dr(t,e){if(!t.length)return n`<div class="mut">${s("אין נתונים לתקופה")}</div>`;const l=Math.max(...t.map(m=>m.value),1)*1.15,o=588/t.length,h=Math.min(o*.64,24),v=Math.ceil(t.length/12),p=t.reduce((m,g,B)=>g.value>t[m].value?B:m,0),b=Os();return n`<svg class="chart" viewBox="0 0 ${640} ${170}" role="img" aria-label=${e} data-chart>
    ${dt`<line x1=${26} x2=${614} y1=${148} y2=${148} class="grid" />`}
    ${t.map((m,g)=>{const B=Math.max(m.value>0?2:0,m.value/l*126),gt=Ps(g,o,640,26,b)+(o-h)/2,At=g===t.length-1;return dt`<rect class=${At?"bar hi":"bar"} x=${gt} y=${148-B} width=${h} height=${B} rx="3"><title>${m.label}: ${W(m.value)}</title></rect>
        ${g%v===0||At?dt`<text x=${gt+h/2} y=${164} text-anchor="middle">${m.label}</text>`:d}
        ${At||g===p?dt`<text x=${gt+h/2} y=${143-B} text-anchor="middle" class="val">${Math.round(m.value)}</text>`:d}`})}
  </svg>`}let K=class extends Xa{constructor(){super("days"),this.points=[],this.log=null,this.logError="",this.dlgDetail=null,this.newName="",this.otherNames=[],this.nameError="",this.finalReading="",this.startReading="0",this.note="",this.replaceError="",this.replacePv=null,this.replaceOk=!1}fetchDetail(){return ra(this.meterId)}beforeLoad(){this.log?.meter_id!==this.meterId&&(this.log=null)}afterLoad(){this.loadSeries(),this.loadLog()}async fetchSeries(t,e,a,r){let i=await na(this.meterId,e,a,r);return t==="months"&&(i=cr(i)),()=>{this.points=i}}titles(t){return{heading:Y(t).primary,subheading:Y(t).secondary}}texts(){return{loadError:s("לא ניתן לטעון את המונה"),retry:s("נסה שוב")}}async loadLog(){const t=this.meterId;try{const e=await Ri(t);if(t!==this.meterId)return;this.log=e,this.logError=""}catch(e){t===this.meterId&&(this.logError=ct(e))}}openReadingsDialog(t){this.dlgDetail=t.detail,this.dlg=t.detail.kind}async onReadingsSaved(t){this.log=t.detail,this.fire("changed"),await this.refresh(),this.loadSeries()}label(t){const e=new Date(t.t);return this.range==="hours"?Ts(t.t).slice(0,2):this.range==="months"?`${e.getMonth()+1}/${String(e.getFullYear()).slice(2)}`:String(e.getDate())}async toggleStatus(){const t=this.detail;if(!(!t||this.busy)){this.busy=!0,this.actionError="";try{await(t.status==="paused"?la(t):oa(t)),this.fire("changed"),await this.load()}catch(e){this.actionError=ct(e)}finally{this.busy=!1}}}async confirmRemove(){const t=this.detail;if(!(!t||this.busy)){this.busy=!0,this.actionError="";try{await da(t),this.dlg="",this.fire("changed"),this.fire("close")}catch(e){this.actionError=ct(e)}finally{this.busy=!1}}}openRename(){const t=this.detail;t&&(this.newName=t.name,this.nameError="",this.otherNames=[],this.dlg="rename",this.updateComplete.then(()=>window.setTimeout(()=>{const e=this.renderRoot.querySelector("[data-rename-input]");e?.focus(),e?.select()},80)),Le().then(e=>this.otherNames=e.filter(a=>a.id!==t.id).map(a=>a.name)).catch(()=>{}))}async rename(){const t=this.detail;if(!t||this.busy)return;const e=he(this.newName,this.otherNames);if(e.name&&e.name.toLocaleLowerCase()===t.name.trim().toLocaleLowerCase()&&e.name===t.name)return void(this.dlg="");if(e.error)return void(this.nameError=e.error);this.busy=!0,this.nameError="";try{await ca(t,e.name),this.dlg="",this.fire("changed"),await this.refresh()}catch(a){a instanceof ue&&a.code==="revision_conflict"?(this.nameError=s("מישהו אחר שינה את המונה בינתיים. הנתונים רועננו, בדקו את השם ושמרו שוב."),await this.refresh()):this.nameError=ct(a)}finally{this.busy=!1}}openReplace(){this.finalReading=this.detail?.reading_kwh!=null?String(this.detail.reading_kwh):"",this.startReading="0",this.note="",this.replaceError="",this.replacePv=null,this.replaceOk=!1,this.dlg="replace"}replaceInput(t,e){this[t]=e,t!=="note"&&(this.replacePv=null,this.replaceOk=!1)}async replace(){const t=this.detail,e=Number(this.finalReading),a=Number(this.startReading);if(!(!t||this.busy)){if(this.finalReading.trim()===""||!Number.isFinite(e)||e<0)return void(this.replaceError=s("צריך להזין קריאה סופית תקינה"));if(this.startReading.trim()===""||!Number.isFinite(a)||a<0)return void(this.replaceError=s("צריך להזין קריאת התחלה תקינה"));if(this.replacePv?.needs_confirm&&!this.replaceOk)return void(this.replaceError=s("צריך לאשר שבדקתם את הקריאה הסופית"));this.busy=!0,this.replaceError="";try{if(!this.replacePv){this.replacePv=await ha(t,{final_reading_kwh:e,start_reading_kwh:a});return}this.detail=await pa(t,{final_reading_kwh:e,start_reading_kwh:a,note:this.note.trim()||void 0,confirm:this.replacePv.needs_confirm&&this.replaceOk}),this.dlg="",this.fire("changed")}catch(r){const i=r instanceof ue&&r.code==="replacement_needs_confirm"?r.body.details?.preview:void 0;i&&(this.replacePv=i,this.replaceOk=!1),this.replaceError=ct(r)}finally{this.busy=!1}}}replacePreview(){const t=this.replacePv;if(!t)return d;const e=t.final,a=e?e.effect==="allocation"?s("הקריאה הסופית תוסיף {kwh} קוט״ש למונה הישן, מהדיווח האחרון ({from}) ועד ההחלפה.",{kwh:W(e.added_kwh),from:Ft(e.from)}):e.reason==="below_counter"?s("הקריאה הסופית נמוכה מהקריאה האחרונה במערכת ({kwh} קוט״ש). היא תישמר להשוואה בלבד ולא תתווסף צריכה.",{kwh:W(e.last_reading_kwh)}):s("הקריאה הסופית תישמר להשוואה בלבד ולא תתווסף צריכה (אין קריאה אחרונה ברורה של המונה במערכת)."):s("בלי קריאה סופית לא תתווסף צריכה למונה הישן.");return n`<div class="alert ${t.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${t.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${a}</div>
        ${e?.typical_daily_kwh!=null?n`<div class="mut" data-replace-typical>${s("יום טיפוסי בחודש האחרון: {kwh} קוט״ש. הצפוי לפער הזה: {exp} קוט״ש.",{kwh:W(e.typical_daily_kwh),exp:W(e.expected_kwh)})}</div>`:d}
        ${t.warnings.map(r=>n`<div data-replace-warning=${r.code}><b>${r.code==="outlier"?s("הצריכה שתתווסף גבוהה בהרבה מהשימוש בימים האחרונים. בדקו את הקריאה."):s("המערכת זיהתה איפוס במונה ב-{at} - ייתכן שזו ההחלפה עצמה. קריאה סופית תוסיף את הצריכה פעם שנייה; אפשר להחליף בלי קריאה סופית.",{at:Ft(r.at)})}</b></div>`)}
        ${t.needs_confirm?n`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${s("בדקתי את הקריאה, להחליף בכל זאת")} @change=${r=>{this.replaceOk=ua(r),this.replaceError=""}}></sw-checkbox>`:d}
        ${e?.effect==="allocation"?n`<div class="mut" data-replace-undo>${s("אפשר לבטל את הקריאה הסופית תוך {h} שעות ברשימת הקריאות הידניות, כל עוד לא הופק חיוב.",{h:t.undo_window_hours})}</div>`:d}
      </div>
    </div>`}renderBody(t){const e=this.points.map(a=>({label:this.label(a),value:a.kwh}));return n`<div class="body" data-meter-card=${t.id}>
      <div class="row"><span class="chip ${Be[t.status]}" data-meter-status=${t.status}>${je[t.status]}</span></div>
      <dl class="kv">
        <dt>${s("אזור")}</dt><dd>${t.area_name??"-"}${t.floor_name?` · ${t.floor_name}`:""}</dd>
        <dt>${s("קריאה נוכחית")}</dt><dd><span class="num">${W(t.reading_kwh)}</span> <span class="mut">${s("קוט״ש")}</span></dd>
        <dt>${s("דיווח אחרון")}</dt><dd><span class="num">${Ft(t.last_report_at)}</span></dd>
        <dt>${s("יחידה")}</dt><dd>${s("קוט״ש")} · ${s("מונה מצטבר")}</dd>
        <dt>${s("בחשבונות")}</dt><dd>${t.accounts.length?t.accounts.join(", "):n`<span class="mut">-</span>`}</dd>
      </dl>
      <div class="row"><h3>${s("צריכה")}</h3><span class="sp"></span>
        ${this.rangeSeg(s("טווח"),a=>ks[a])}</div>
      ${this.chartError?n`<div class="alert err" role="alert">${s("לא ניתן לטעון את גרף הצריכה")}</div>`:dr(e,s("גרף צריכה, {range}",{range:ks[this.range]}))}
      <h3>${s("תקופות מונה")}</h3>
      <div class="list" data-epochs>${t.epochs.map(a=>n`<div class="li"><div class="grow"><div class="t1">${or[a.reason]??a.reason} · <span class="num">${Kt(a.started_at)}</span></div>
        <div class="t2 wrap">${s("קריאת התחלה")} <span class="num">${W(a.start_reading_kwh)}</span>${a.ended_at?n` · ${s("עד")} <span class="num">${Kt(a.ended_at)}</span>`:""}${a.note?` · ${a.note}`:""}</div></div>${a.ended_at?d:n`<span class="chip acc nodot">${s("פעיל")}</span>`}</div>`)}</div>
      <elec-meter-readings .log=${this.log} error=${this.logError} ?canManage=${this.canManage} @open-dialog=${a=>this.openReadingsDialog(a)}></elec-meter-readings>
      ${this.actionError?n`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:d}
      ${this.canManage?this.actionsRow({rename:s("שינוי שם"),replace:s("החלפת מונה"),pause:t.status==="paused"?s("חידוש"):s("השהיה"),remove:s("הסרה"),pauseDisabled:this.busy,onRename:()=>this.openRename(),onReplace:()=>this.openReplace(),onPause:()=>void this.toggleStatus(),onRemove:()=>{this.actionError="",this.dlg="remove"}}):d}
    </div>`}renderDialogs(){const t=!!this.replaceError&&!this.finalReading;return n`
      <sw-dialog ?open=${this.dlg==="remove"} heading=${s("הסרת המונה")} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${s("המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.")}</div>
        ${this.actionError&&this.dlg==="remove"?n`<div class="alert err" role="alert">${this.actionError}</div>`:d}
        <sw-button slot="footer" variant="danger" data-meter-remove-confirm ?disabled=${this.busy} @click=${()=>void this.confirmRemove()}>${s("הסרה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${s("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${s("שינוי שם המונה")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        ${(()=>{const e=he(this.newName,this.otherNames);return e.name===this.detail?.name&&(e.duplicate=!1),n`<div class="fld">
            <label for="rn">${s("שם המונה")}</label>
            <div class="inp ${this.nameError?"err":""}"><input id="rn" data-rename-input autocomplete="off" aria-invalid=${this.nameError?"true":"false"} aria-describedby="rn-msg" .value=${this.newName}
              @input=${r=>{this.newName=r.target.value,this.nameError=""}}
              @keydown=${r=>{r.key==="Enter"&&(r.preventDefault(),this.rename())}} /></div>
            <div id="rn-msg">
              ${this.nameError?n`<div class="msg" role="alert" data-rename-error>${this.nameError}</div>`:d}
              ${!this.nameError&&e.duplicate?n`<div class="msg" role="alert" data-rename-dup>${Ls}</div>`:d}
              <div class="mut" data-rename-hint>${_i}</div>
            </div>
          </div>`})()}
        <sw-button slot="footer" variant="primary" data-rename-save ?disabled=${this.busy||he(this.newName,this.otherNames).duplicate&&this.newName.trim()!==this.detail?.name} @click=${()=>void this.rename()}>${s("שמירה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${s("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${s("החלפת מונה")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">
          <sw-field class="fld" label=${s("קריאה סופית של המונה הישן")} unit=${s("קוט״ש")}><input id="fr" class=${t?"err":""} aria-invalid=${t?"true":"false"} data-replace-final inputmode="decimal" .value=${this.finalReading} @input=${e=>this.replaceInput("finalReading",e.target.value)} /></sw-field>
          <sw-field class="fld" label=${s("קריאת התחלה של המונה החדש")} unit=${s("קוט״ש")}><input id="sr" data-replace-start inputmode="decimal" .value=${this.startReading} @input=${e=>this.replaceInput("startReading",e.target.value)} /></sw-field>
          <sw-field class="fld wide" label=${s("הערה (לא חובה)")}><input id="nt" data-replace-note .value=${this.note} @input=${e=>this.replaceInput("note",e.target.value)} /></sw-field>
          ${this.replacePreview()}
          ${this.replaceError?n`<div class="alert err wide" role="alert" data-replace-error>${this.replaceError}</div>`:d}
        </div>
        <sw-button slot="footer" variant="primary" data-replace-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>void this.replace()}>${this.replacePv?s("אישור והחלפה"):s("בדיקה לפני החלפה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${s("ביטול")}</sw-button>
      </sw-dialog>
      ${this.dlg==="reading"||this.dlg==="calibrate"||this.dlg==="undo-reading"||this.dlg==="undo-calibration"?n`<elec-reading-dialogs .meterId=${this.meterId} .log=${this.log} .kind=${this.dlg} .targetId=${this.dlgDetail?.id??""} .presetFactor=${this.dlgDetail?.factor??""}
            .presetAnchor=${this.dlgDetail?.anchor??""} @close=${()=>{this.dlg="",this.dlgDetail=null}} @saved=${e=>void this.onReadingsSaved(e)}></elec-reading-dialogs>`:d}`}};K.styles=[wt,Qa,nt`
      dl.kv {
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 14px;
        margin: 0;
        font-size: var(--sw-fs-sm);
      }
      dl.kv dt {
        color: var(--sw-text-3);
      }
      dl.kv dd {
        margin: 0;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      h3 {
        margin: 0;
        font-size: var(--sw-fs-md);
        font-weight: var(--sw-fw-semibold);
      }
      svg.chart {
        inline-size: 100%;
        block-size: auto;
        display: block;
      }
      svg.chart .grid {
        stroke: var(--sw-border-strong);
      }
      svg.chart .bar {
        fill: color-mix(in srgb, var(--sw-accent) 38%, var(--sw-surface-3));
      }
      svg.chart .bar.hi {
        fill: var(--sw-accent);
      }
      svg.chart text {
        fill: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      svg.chart text.val {
        fill: var(--sw-text-2);
      }
    `];X([c()],K.prototype,"points",2);X([c()],K.prototype,"log",2);X([c()],K.prototype,"logError",2);X([c()],K.prototype,"dlgDetail",2);X([c()],K.prototype,"newName",2);X([c()],K.prototype,"otherNames",2);X([c()],K.prototype,"nameError",2);X([c()],K.prototype,"finalReading",2);X([c()],K.prototype,"startReading",2);X([c()],K.prototype,"note",2);X([c()],K.prototype,"replaceError",2);X([c()],K.prototype,"replacePv",2);X([c()],K.prototype,"replaceOk",2);K=X([T("elec-meter-card")],K);function cr(t){const e=new Map;for(const a of t){const r=new Date(a.t),i=`${r.getFullYear()}-${String(r.getMonth()+1).padStart(2,"0")}-01T00:00:00Z`;e.set(i,(e.get(i)??0)+a.kwh)}return[...e.entries()].map(([a,r])=>({t:a,kwh:Math.round(r*100)/100}))}var hr=Object.defineProperty,pr=Object.getOwnPropertyDescriptor,Yt=(t,e,a,r)=>{for(var i=r>1?void 0:r?pr(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&hr(e,a,i),i};const ur={search:$("חיפוש מונה"),view:$("תצוגה"),cards:$("כרטיסים"),table:$("טבלה"),area:$("אזור"),areas:$("אזורים"),allAreas:$("כל האזורים"),fold:$("כיווץ"),unfold:$("הרחבה"),addMeter:$("הוספת מונה"),loadError:$("לא ניתן לטעון את המונים"),retry:$("נסה שוב")};let Ct=class extends ti{constructor(){super({viewKey:"sw.elec.meters.view",collapseKey:"sw.elec.meters.collapsed",route:"/infra/electricity/meters",access:j,onAccess:Cs}),this.picked=[],this.pickedNames={},this.nameTouched=!1,this.adding=!1,this.addErrors=[]}texts(){return ur}fetchMeters(){return Le()}readBuildingFilter(){return ma()}inBuilding(t,e){return va(t.buildings,e)}alsoTag(t){const e=$a(t.buildings,this.building,this.buildingMeta);return e?n`<span class="mut" data-also> · ${e}</span>`:d}areaTree(){return fa(this.scoped())}inArea(t,e){const a=e.startsWith("floor:")?e.slice(6):"";return a?(t.floor_id??t.floor_name??"_none")===a:t.area_id===e}matchesSearch(t,e){return Bs(t).includes(e)||(t.area_name??"").toLowerCase().includes(e)}flash(t){this.toaster.show(t,{ms:6e3})}openAdd(){this.picked=[],this.pickedNames={},this.nameTouched=!1,this.addErrors=[],this.setParams({add:"1",meter:null})}closeAdd(){this.setParams({add:null})}onPick(t){this.picked=t.detail.selected;const e={};for(const a of this.picked)e[a]=this.pickedNames[a]??t.detail.names?.[a]??"";this.pickedNames=e}nameChecks(){return this.picked.map(t=>{const e=[...this.meters.map(a=>a.name),...this.picked.filter(a=>a!==t).map(a=>this.pickedNames[a]??"")];return{id:t,...he(this.pickedNames[t]??"",e)}})}async confirmAdd(){if(!this.picked.length||this.adding)return;this.nameTouched=!0;const t=this.nameChecks();if(t.some(a=>a.error))return;this.adding=!0,this.addErrors=[];const e=await ba(t.map(a=>({entity_id:a.id,name:a.name})));this.adding=!1,e.added.length&&(await this.load(!1),this.flash(e.added.length===1?$("המונה נוסף"):$("{n} מונים נוספו",{n:e.added.length}))),e.failed.length?(this.addErrors=e.failed.map(a=>a.message),this.picked=e.failed.map(a=>a.entity_id)):(this.picked=[],this.closeAdd())}statusChip(t){return n`<span class="chip ${Be[t.status]}" data-status=${t.status}>${je[t.status]}</span>`}statusCellChip(t){return n`<span class="chip" data-tone=${ei(Be[t.status])} data-status=${t.status}>${je[t.status]}</span>`}staleNote(t){return t.status==="stale"&&t.last_report_at?n` <span class="mut">${$("מ-")}<span class="num">${Ts(t.last_report_at)}</span></span>`:d}openMeter(t){this.setParams({meter:t.id})}renderTiles(){const t=ga(this.scoped());return n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${$("היום")}</div><div class="v"><span class="num">${os(t.today_kwh)}</span><span class="u">${$("קוט״ש")}</span></div></div>
      <div class="tile"><div class="k">${$("מתחילת החודש")}</div><div class="v"><span class="num" data-month>${this.meters.some(e=>e.month_kwh!=null)?os(t.month_kwh):"-"}</span><span class="u">${$("קוט״ש")}</span></div></div>
      <div class="tile"><div class="k">${$("מדווחים")}</div><div class="v"><span class="num" data-count="reporting">${t.reporting}</span><span class="u">${$("מתוך {n}",{n:t.total})}</span></div></div>
      <div class="tile" ?data-warn=${t.stale>0}><div class="k">${$("לא מדווחים")}</div><div class="v" style=${t.stale?"color:var(--sw-warning-text)":""}><span class="num" data-count="stale">${t.stale}</span></div></div>
    </div>`}entityLine(t,e){const a=Y(t).secondary;return a?n`<div class="${e} ent" data-meter-entity title=${$("שם הישות")}>${a}</div>`:d}tableColumns(t){const e=[{key:"name",label:$("שם"),kind:"truncate",cellTitle:a=>[Y(a).primary,Y(a).secondary].filter(Boolean).join(" - "),render:a=>n`<span class="t1">${Y(a).primary}</span>${this.entityLine(a,"t2")}`},{key:"area",label:$("אזור"),render:a=>n`${a.area_name??"-"}${this.narrow?d:n`<span class="mut"> · ${a.floor_name??""}</span>`}${this.alsoTag(a)}`},{key:"reading",label:$("קריאה נוכחית (קוט״ש)"),kind:"num",render:a=>W(a.reading_kwh)},{key:"today",label:$("היום"),kind:"num",render:a=>W(a.today_kwh)},{key:"month",label:$("מתחילת החודש"),kind:"num",render:a=>W(a.month_kwh)},{key:"status",label:$("מצב"),kind:"status",render:a=>n`${this.statusCellChip(a)}${this.staleNote(a)}`}];return t&&!this.narrow&&e.push({key:"accounts",label:$("בחשבונות"),render:a=>a.accounts_count?String(a.accounts_count):n`<span class="mut">-</span>`}),e}renderTable(t){const e=t.some(a=>a.accounts_count!=null);return n`<sw-table class="t card flush scrollx desk-only" data-meters-table .columns=${this.tableColumns(e)} .rows=${t}
      .rowAttrs=${a=>({"data-meter":String(a.id)})} @row-select=${a=>this.openMeter(a.detail.row)}></sw-table>`}renderCards(t){return n`<div class="cards desk-only" data-meters-cards>${t.map(e=>n`<div class="card mcard" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${a=>this.onKey(a,e)}>
      <div class="row"><b>${Y(e).primary}</b><span class="sp"></span>${this.statusChip(e)}</div>
      ${this.entityLine(e,"mut")}
      <div class="mut">${e.area_name??""}${e.floor_name?` · ${e.floor_name}`:""}${this.alsoTag(e)}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${W(e.today_kwh)}</span><span class="mut">${$("קוט״ש היום")}</span><span class="sp"></span><span class="mut num">${W(e.reading_kwh)}</span></div></div>`)}</div>`}renderRows(t){return n`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${t.map(e=>n`<div class="li pick" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${a=>this.onKey(a,e)}>
      <div class="grow"><div class="t1">${Y(e).primary}</div>${this.entityLine(e,"t2")}<div class="t2">${e.area_name??""}${this.alsoTag(e)} · ${$("היום")} <span class="num">${W(e.today_kwh)}</span> ${$("קוט״ש")}</div></div>
      <div style="text-align:end">${this.statusChip(e)}<div class="t2 num" style="margin-block-start:4px">${W(e.reading_kwh)}</div></div></div>`)}</div>`}renderNames(){return n`<div class="names" data-add-names>
      ${this.nameChecks().map((t,e)=>{const a=t.error&&(this.nameTouched||t.duplicate);return n`<div class="fld">
          <label for="mn${e}">${this.picked.length>1?$("שם המונה {n}",{n:e+1}):$("שם המונה")}</label>
          <div class="inp ${a?"err":""}"><input id="mn${e}" data-add-name=${t.id} autocomplete="off" aria-invalid=${a?"true":"false"} .value=${this.pickedNames[t.id]??""}
            @input=${r=>this.pickedNames={...this.pickedNames,[t.id]:r.target.value}} /></div>
          ${a?n`<div class="msg" role="alert" data-add-name-error>${t.error}</div>`:d}
        </div>`})}
    </div>`}renderAdd(){const t=this.params.get("add")==="1"&&this.access.manage;return n`<sw-dialog ?open=${t} wide heading=${$("הוספת מונה")} data-add-dialog @close=${()=>this.closeAdd()}>
      ${t?n`<elec-meter-picker mode="register" multi .selected=${this.picked} @change=${e=>this.onPick(e)}></elec-meter-picker>`:d}
      ${t&&this.picked.length?this.renderNames():d}
      ${this.addErrors.length?n`<div class="errs" data-add-errors>${this.addErrors.map(e=>n`<div class="alert err" role="alert">${e}</div>`)}</div>`:d}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked.length||this.adding||this.nameChecks().some(e=>e.duplicate)} @click=${()=>void this.confirmAdd()}>${$("הוספה")}${this.picked.length>1?` (${this.picked.length})`:""}</sw-button>
      <sw-button slot="footer" data-add-cancel @click=${()=>this.closeAdd()}>${$("ביטול")}</sw-button>
    </sw-dialog>`}frame(t,e){return n`<div data-elec="meters" data-state=${t} aria-busy=${t==="loading"?"true":d} style=${t==="ready"?"display:flex;flex-direction:column;gap:14px":d}>${e}</div>`}renderForbidden(){return n`<sw-state-panel state="forbidden" data-elec="meters" data-state="forbidden"></sw-state-panel>`}skeletonRow(t){return n`<div class="row" style="padding:10px 0">${t}</div>`}renderEmpty(t){return n`<sw-state-panel icon="bolt" state="empty" heading=${$("אין מונים עדיין")}>${t}</sw-state-panel>`}renderNoResults(){return n`<sw-state-panel icon="bolt" state="empty" compact heading=${$("לא נמצאו מונים")} data-no-results></sw-state-panel>`}renderCard(t){return n`<elec-meter-card .meterId=${t} ?canManage=${this.access.manage} @close=${()=>this.setParams({meter:null})} @changed=${()=>void this.load(!1)}></elec-meter-card>`}};Ct.styles=[wt,Ya,nt`
      :host {
        display: flex;
        flex-direction: column;
        gap: 14px;
        min-inline-size: 0;
      }
      .head .inp {
        flex: 0 1 280px;
      }
      .ent {
        font-weight: var(--sw-fw-regular);
        font-size: var(--sw-fs-sm);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        max-inline-size: 100%;
      }
      .phone-only {
        display: none;
      }
      .notice {
        font-size: var(--sw-fs-sm);
        color: var(--sw-success-text, var(--sw-live-text));
      }
      .errs {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-block-start: 8px;
      }
    `,Ja,nt`
      @media (max-width: 899px) {
        .phone-only {
          display: flex;
        }
        .desk-only {
          display: none;
        }
      }
      /* R5 fix: the R5 type (bolder chips and names) made the meters table 8 px wider than its card at 1024 px (classic); the cells
         give 2 px of inline padding a side back so the table fits its card again. The sensor's name line is cut at 320 px. */
      sw-table[data-meters-table] {
        --sw-table-cell-pad: 12px 10px;
        --sw-table-trunc: 320px;
      }
    `,Rs];Yt([c()],Ct.prototype,"picked",2);Yt([c()],Ct.prototype,"pickedNames",2);Yt([c()],Ct.prototype,"nameTouched",2);Yt([c()],Ct.prototype,"adding",2);Yt([c()],Ct.prototype,"addErrors",2);Ct=Yt([T("elec-meters-page")],Ct);var mr=Object.defineProperty,vr=Object.getOwnPropertyDescriptor,yt=(t,e,a,r)=>{for(var i=r>1?void 0:r?vr(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&mr(e,a,i),i};const xs=[{id:"holiday",label:s("חג (כמו שבת)")},{id:"holiday_eve",label:s("ערב חג (כמו שישי)")},{id:"regular",label:s("יום רגיל")}],Es=t=>Ms[Is[new Date(`${t}T12:00:00Z`).getUTCDay()]];let ft=class extends tt{constructor(){super(...arguments),this.st="loading",this.year=Number(it().slice(0,4)),this.data=null,this.busy=!1,this.error="",this.note="",this.add={date:"",kind:"holiday",name:""},this.addErr=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.data=await f().getCalendar(this.year),this.st="ready"}catch(t){this.error=I(t),this.st=Ve(t)?"forbidden":"error"}}setYear(t){this.year=t,this.note="",this.load()}async run(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await t();this.data=e.year===this.year?e:await f().getCalendar(this.year);const a=e.drafts_to_recalculate??0;this.note=a?a===1?s('טיוטה אחת מושפעת מהשינוי. השינוי יופיע אחרי "חישוב מחדש".'):s('{n} טיוטות מושפעות מהשינוי. השינוי יופיע אחרי "חישוב מחדש".',{n:a}):""}catch(e){this.error=I(e)}finally{this.busy=!1}}}setKind(t,e){if(!this.data)return;const a=this.data.revision;this.run(()=>f().setCalendarDay(t.date,e,t.name_he,a))}restore(t){if(!this.data)return;const e=this.data.revision;this.run(()=>f().removeCalendarDay(t.date,e))}addDay(){const t=this.add;if(this.addErr=V(t.date)?"":s("צריך לבחור תאריך"),this.addErr||!this.data)return;const e=this.data.revision;this.run(async()=>{const a=await f().setCalendarDay(t.date,t.kind,t.name,e);return this.add={date:"",kind:"holiday",name:""},Number(t.date.slice(0,4))!==this.year&&(this.year=Number(t.date.slice(0,4))),a})}render(){const t=j();if(!t.view&&!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-calendar" data-state="loading">${rt(5)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${S("forbidden","lock",s("אין הרשאה"))}</div>`;if(this.st==="error"||!this.data)return n`<div class="page" data-elec="settings-calendar" data-state="error">${S("error","warning",s("לא ניתן לטעון את הימים המיוחדים"),{label:s("נסה שוב"),run:()=>void this.load()})}</div>`;const e=this.data,a=t.manage,r=e.days;return n`<div class="page" data-elec="settings-calendar" data-state="ready">
      ${this.error?C("err",this.error):d}
      ${this.note?C("info",this.note):d}
      <div class="card ${this.phone?"":"flush"}">
        <div class="hd"><b class="h3">${s("ימים מיוחדים")}</b>
          <div class="row" role="group" aria-label=${s("שנה")}><sw-button variant="ghost" size="sm" iconOnly icon="chevronBack" label=${s("השנה הקודמת")} data-year-prev @click=${()=>this.setYear(this.year-1)}></sw-button><b class="num" data-year>${this.year}</b><sw-button variant="ghost" size="sm" iconOnly icon="chevron" label=${s("השנה הבאה")} data-year-next @click=${()=>this.setYear(this.year+1)}></sw-button></div>
          <span class="sp"></span>
          <sw-segmented label=${s("מקור החגים")} value=${e.generator} ?disabled=${!a||this.busy}
        @change=${i=>{const l=i.detail.value;e.generator!==l&&this.run(()=>f().setCalendarGenerator(l,e.revision,this.year))}}
        .options=${[{value:"israel",label:s("חגי ישראל מחושבים"),attrs:{"data-generator":"israel"}},{value:"none",label:s("ימים ידניים בלבד"),attrs:{"data-generator":"none"}}]}></sw-segmented>
        </div>
        ${r.length?this.phone?n`<div class="list" data-calendar>${r.map(i=>n`<div class="li" data-day=${i.date} data-kind=${i.kind} style="flex-wrap:wrap"><div class="grow"><div class="t1">${i.name_he||i.kind_he}</div><div class="t2">${u(E(i.date))} · ${s("יום {weekday}",{weekday:Es(i.date)})} · ${i.source==="manual"?s("ידני"):s("מחושב")}</div></div>${this.kindCell(i,a)}
                ${a&&i.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${i.date} ?disabled=${this.busy} @click=${()=>this.restore(i)}>${i.generated?s("החזרה לחישוב"):s("הסרה")}</sw-button>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-calendar .columns=${this.dayColumns(a)} .rows=${r}
                .rowAttrs=${i=>({"data-day":String(i.date),"data-kind":String(i.kind)})}></sw-table>`:n`<div class="mut" style="padding:0 16px 16px" data-calendar-empty>${s("אין ימים מיוחדים בשנה הזו.")}</div>`}
      </div>
      ${a?n`<div class="card" data-calendar-add><div class="hd"><b class="h3">${s("הוספת יום")}</b></div>
        <div class="form">
          <div class="fld"><label for="cd">${s("תאריך")}</label><input id="cd" type="date" lang=${ht()} class="ltr ${this.addErr?"err":""}" data-add-date .value=${this.add.date} @change=${i=>{this.add={...this.add,date:i.target.value},this.addErr=""}} />${this.addErr?n`<div class="msg" role="alert">${this.addErr}</div>`:d}</div>
          <div class="fld"><label for="ck">${s("נחשב")}</label><select id="ck" data-add-kind @change=${i=>this.add={...this.add,kind:i.target.value}}>${xs.map(i=>n`<option value=${i.id} .selected=${i.id===this.add.kind}>${i.label}</option>`)}</select></div>
          <div class="fld wide"><label for="cn">${s("שם (לא חובה)")}</label><input id="cn" data-add-name maxlength="60" .value=${this.add.name} @input=${i=>this.add={...this.add,name:i.target.value}} /></div>
        </div>
        <div class="row" style="margin-block-start:12px"><sw-button variant="primary" data-add-day ?disabled=${this.busy} @click=${()=>this.addDay()}>${s("הוספה")}</sw-button></div></div>`:d}
      <div class="mut">${e.note_he}</div>
    </div>`}dayColumns(t){return[{key:"date",label:s("תאריך"),render:e=>n`<span class="num">${E(e.date)}</span>`},{key:"weekday",label:s("יום"),render:e=>Es(e.date)},{key:"name",label:s("שם"),render:e=>n`<b>${e.name_he||(e.generated?.name_he??"")}</b>`},{key:"kind",label:s("נחשב"),render:e=>this.kindCell(e,t)},{key:"source",label:s("מקור"),kind:"status",render:e=>e.source==="manual"?n`<span class="chip" data-tone="warn" data-nodot>${s("ידני")}</span>`:n`<span class="chip" data-nodot>${s("מחושב")}</span>`},{key:"act",label:"",kind:"actions",render:e=>t&&e.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${e.date} ?disabled=${this.busy} @click=${()=>this.restore(e)}>${e.generated?s("החזרה לחישוב"):s("הסרה")}</sw-button>`:d}]}kindCell(t,e){return e?n`<sw-field part="field"><select aria-label=${s("סוג היום {date}",{date:E(t.date)})} data-kind-select=${t.date} ?disabled=${this.busy} @change=${a=>this.setKind(t,a.target.value)}>${xs.map(a=>n`<option value=${a.id} .selected=${a.id===t.kind}>${a.label}</option>`)}</select></sw-field>`:n`<span>${t.kind_he}</span>`}};yt([c()],ft.prototype,"st",2);yt([c()],ft.prototype,"year",2);yt([c()],ft.prototype,"data",2);yt([c()],ft.prototype,"busy",2);yt([c()],ft.prototype,"error",2);yt([c()],ft.prototype,"note",2);yt([c()],ft.prototype,"add",2);yt([c()],ft.prototype,"addErr",2);ft=yt([T("elec-settings-calendar")],ft);var $r=Object.defineProperty,fr=Object.getOwnPropertyDescriptor,_t=(t,e,a,r)=>{for(var i=r>1?void 0:r?fr(e,a):e,l=t.length-1,o;l>=0;l--)(o=t[l])&&(i=(r?o(e,a,i):o(i))||i);return r&&i&&$r(e,a,i),i};const qt=[{key:"raw_retention_days",label:$("קריאות גולמיות"),usage:"raw_bytes",owner:"system"},{key:"interval_retention_months",label:$("נתוני רבע שעה"),usage:"interval_bytes",owner:"system"},{key:"bill_retention_years",label:$("חיובים וקבצי PDF"),usage:"bill_bytes",owner:"system"},{key:"draft_retention_days",label:$("טיוטות שלא הונפקו"),usage:"draft_bytes",owner:"manage"}],br={ימים:$("ימים"),חודשים:$("חודשים"),שנים:$("שנים")};let ut=class extends Ot{constructor(){super(...arguments),this.bubbleSkin=new Wt(this),this.data=null,this.phase="loading",this.error="",this.values={},this.saving=!1,this.saveError="",this.saved=!1,this.access=j()}connectedCallback(){super.connectedCallback(),this.stop=Cs(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){this.phase="loading";try{const t=await wa();this.data=t,this.values=Object.fromEntries(qt.map(e=>[e.key,String(t[e.key])])),this.phase="ready"}catch(t){this.error=ct(t),this.phase="error"}}editable(t){return!!this.data?.editable[t.key]}problem(t){const e=(this.values[t.key]??"").trim(),a=this.data?.ranges[t.key]??Ye[t.key],r=Number(e);return e===""||!Number.isInteger(r)||r<a.min||r>a.max?$("הערך חייב להיות בין {min} ל-{max}",{min:a.min,max:a.max}):""}changed(){const t={};if(!this.data)return t;for(const e of qt){const a=Number(this.values[e.key]);this.editable(e)&&!this.problem(e)&&a!==this.data[e.key]&&(t[e.key]=a)}return t}async save(){const t=this.changed();if(!(!Object.keys(t).length||this.saving)){this.saving=!0,this.saveError="",this.saved=!1;try{this.data=await ya(t),this.values=Object.fromEntries(qt.map(e=>[e.key,String(this.data[e.key])])),this.saved=!0}catch(e){this.saveError=ct(e)}finally{this.saving=!1}}}render(){if(!this.access.system&&!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="retention" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<div data-elec="retention" data-state="loading" aria-busy="true" class="card">${[0,1,2,3].map(()=>n`<div class="row" style="padding:12px 0"><div class="skl" style="inline-size:36%"></div><span class="sp"></span><div class="skl" style="inline-size:20%"></div></div>`)}</div>`;if(this.phase==="error"||!this.data)return n`<div data-elec="retention" data-state="error"><sw-state-panel state="error" heading=${$("לא ניתן לטעון את ההגדרות")} hint=${this.error} actionLabel=${$("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel></div>`;const t=this.data,e=qt.reduce((i,l)=>i+(t.usage[l.usage]??0),0),a=Object.keys(this.changed()).length>0,r=qt.some(i=>this.editable(i)&&this.problem(i));return n`<div data-elec="retention" data-state="ready" class="card">
      <div class="list">${qt.map(i=>{const l={...Ye[i.key],...t.ranges[i.key]},o=this.editable(i)?this.problem(i):"",h=Number(this.values[i.key]),v=!o&&h!==t[i.key];return n`<div class="rowx" data-retention=${i.key}>
          <div class="grow"><div class="t1">${i.label}</div>
            <div class="t2">${$("{min} עד {max}",{min:l.min,max:l.max})} · ${$("בשימוש")} <span class="num" data-usage>${t.usage[i.usage]==null?"-":Pe(t.usage[i.usage])}</span>${v&&i.key!=="draft_retention_days"?n` · ${$("הערכה לערך החדש")} <span class="num" data-estimate>${Pe(_a(i.key,h,t.meter_count))}</span>`:d}</div></div>
          <sw-field class="fld" unit=${br[l.unit]??l.unit}><input class="ltr ${o?"err":""}" inputmode="numeric" data-retention-input=${i.key} aria-label=${i.label} aria-invalid=${o?"true":"false"} ?disabled=${!this.editable(i)} .value=${this.values[i.key]??""}
            @input=${p=>{this.saved=!1,this.values={...this.values,[i.key]:p.target.value}}} />
            ${o?n`<div class="msg" role="alert" slot="message" data-retention-error=${i.key}>${o}</div>`:d}</sw-field>
        </div>`})}</div>
      ${this.saveError?n`<div class="alert err" role="alert" style="margin-block-start:12px" data-save-error>${this.saveError}</div>`:d}
      <div class="foot"><span class="mut">${$("נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים.")}</span><span class="mut">${$("סה״כ בשימוש")} <span class="num">${Pe(e)}</span></span><span class="sp"></span>
        ${this.saved?n`<span class="ok" role="status" data-saved>${$("נשמר")}</span>`:d}
        <sw-button variant="primary" data-retention-save ?disabled=${!a||r||this.saving} @click=${()=>void this.save()}>${$("שמירה")}</sw-button></div>
    </div>`}};ut.styles=[wt,nt`
      :host {
        display: block;
        max-inline-size: 760px;
      }
      .rowx {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        gap: 10px 16px;
        padding: 12px 14px;
        /* R5-MEDIA-ENERGY-297: an option row is a well (a tone step, no outlined box inside the card) */
        background: var(--sw-surface-2);
        border: 1px solid transparent;
        border-radius: var(--sw-r-md);
      }
      .rowx .grow {
        flex: 1 1 200px;
        min-inline-size: 0;
      }
      .rowx .fld {
        flex: 0 0 170px;
      }
      .rowx .t1 {
        font-weight: var(--sw-fw-bold);
        font-size: var(--sw-fs-md);
        color: var(--sw-heading);
      }
      .rowx .t2 {
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
      .foot {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-block-start: 14px;
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      /* POLISH4-WP8 (owner Q7): on a phone the save row stays in view while the long list of data kinds scrolls under it (the settings
         kit's .foot.sticky look, styles/settings.ts); an option row's number field takes its own line */
      @media (max-width: 767px) {
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: 10px var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
        .rowx .fld {
          flex: 1 1 100%;
        }
      }
    `,Rs];_t([c()],ut.prototype,"data",2);_t([c()],ut.prototype,"phase",2);_t([c()],ut.prototype,"error",2);_t([c()],ut.prototype,"values",2);_t([c()],ut.prototype,"saving",2);_t([c()],ut.prototype,"saveError",2);_t([c()],ut.prototype,"saved",2);_t([c()],ut.prototype,"access",2);ut=_t([T("elec-settings-retention")],ut);
